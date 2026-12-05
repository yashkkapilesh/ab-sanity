// Input parsing and validation: experiment JSON, a variants CSV, or flags. Browser-safe.
// Every input is untrusted: sizes are capped, numbers are validated, nothing is evaluated.

export const MAX_INPUT_CHARS = 2_000_000;
export const MAX_VARIANTS = 12;
export const MAX_METRICS = 200;
export const MAX_DAYS = 400;

export class InputError extends Error {}

/**
 * @typedef {{name: string, users: number, conversions: number, share: number|null}} Variant
 * @typedef {{name: string, p: number|null, control?: {users: number, conversions: number}, treatment?: {users: number, conversions: number}}} Metric
 * @typedef {{day: string, control: {users: number, conversions: number}, treatment: {users: number, conversions: number}}} Day
 * @typedef {{
 *   name: string, id: string|null, metric: string, hypothesis: string,
 *   variants: Variant[], alpha: number, power: number, mde: number|null,
 *   plannedSample: number|null, metricsTested: number, preregistered: boolean,
 *   secondary: Metric[], looks: number, plannedLooks: number, sequential: string|null,
 *   days: number|null, plannedDays: number|null, start: string|null, end: string|null, daily: Day[],
 *   twymanThreshold: number,
 * }} Experiment
 */

/**
 * @param {unknown} v
 * @param {string} what
 * @param {{min?: number, max?: number, int?: boolean, optional?: boolean}} [o]
 * @returns {number|null}
 */
function num(v, what, o = {}) {
  if (v === undefined || v === null || v === '') {
    if (o.optional) return null;
    throw new InputError(`${what} is required`);
  }
  const n = typeof v === 'number' ? v : Number(String(v).replace(/[,_\s]/g, '').replace(/%$/, ''));
  if (!Number.isFinite(n)) throw new InputError(`${what} must be a number (got ${String(v).slice(0, 40)})`);
  if (o.int && !Number.isInteger(n)) throw new InputError(`${what} must be a whole number`);
  if (o.min !== undefined && n < o.min) throw new InputError(`${what} must be at least ${o.min}`);
  if (o.max !== undefined && n > o.max) throw new InputError(`${what} must be at most ${o.max}`);
  return n;
}

/**
 * Accept 0.05, "5%" or 5 (meaning 5%) for rates given as percentages.
 * @param {unknown} v
 * @param {string} what
 * @param {boolean} [optional]
 */
function rate(v, what, optional = true) {
  if (v === undefined || v === null || v === '') return optional ? null : num(v, what);
  const pct = typeof v === 'string' && v.trim().endsWith('%');
  let n = /** @type {number} */ (num(v, what, { min: 0 }));
  if (pct || n >= 1) n /= 100;
  if (n <= 0 || n >= 1) throw new InputError(`${what} must be between 0 and 100%`);
  return n;
}

/** @param {unknown} v @param {number} max */
function str(v, max = 200) {
  return String(v ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

/** @param {any} c @param {string} what */
function counts(c, what) {
  if (!c || typeof c !== 'object') throw new InputError(`${what} needs users and conversions`);
  const users = /** @type {number} */ (num(c.users ?? c.n ?? c.visitors, `${what} users`, { min: 1, int: true }));
  const conversions = /** @type {number} */ (num(c.conversions ?? c.x ?? c.converted, `${what} conversions`, { min: 0, int: true }));
  if (conversions > users) throw new InputError(`${what}: conversions (${conversions}) exceed users (${users})`);
  return { users, conversions };
}

/** @param {unknown} v */
function dayCount(v) {
  return num(v, 'days', { min: 0, max: 3650, optional: true });
}

/** @param {string|null} a @param {string|null} b */
function daysBetween(a, b) {
  if (!a || !b) return null;
  const s = Date.parse(`${a}T00:00:00Z`);
  const e = Date.parse(`${b}T00:00:00Z`);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return null;
  return Math.round((e - s) / 86_400_000) + 1;
}

/**
 * Validate and normalise a raw experiment object (from JSON or flags).
 * @param {any} raw
 * @returns {Experiment}
 */
export function normalize(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new InputError('Expected an experiment object');
  const vs = raw.variants;
  if (!Array.isArray(vs) || vs.length < 2) throw new InputError('Need at least two variants (control first), each with users and conversions');
  if (vs.length > MAX_VARIANTS) throw new InputError(`At most ${MAX_VARIANTS} variants`);
  const split = Array.isArray(raw.planned_split ?? raw.split) ? (raw.planned_split ?? raw.split) : null;
  if (split && split.length !== vs.length) throw new InputError(`planned_split has ${split.length} entries for ${vs.length} variants`);
  /** @type {Variant[]} */
  const variants = vs.map((v, i) => {
    const c = counts(v, `Variant ${i + 1}`);
    const shareRaw = split ? split[i] : v.planned_share ?? v.share ?? null;
    const share = shareRaw === null || shareRaw === undefined ? null : /** @type {number} */ (num(shareRaw, `Variant ${i + 1} planned share`, { min: 0 }));
    if (share === 0) throw new InputError(`Variant ${i + 1} planned share must be above 0`);
    return { name: str(v.name, 60) || (i === 0 ? 'Control' : `Variant ${String.fromCharCode(65 + i)}`), ...c, share };
  });
  if (variants.some((v) => v.share === null) && variants.some((v) => v.share !== null)) throw new InputError('Give a planned share for every variant, or for none (equal split)');
  if (variants.every((v) => v.share === null)) variants.forEach((v) => { v.share = 1; });

  const alpha = rate(raw.alpha, 'alpha') ?? 0.05;
  const power = rate(raw.power, 'power') ?? 0.8;
  const mde = rate(raw.mde ?? raw.minimum_detectable_effect, 'mde');
  const secondaryRaw = Array.isArray(raw.secondary_metrics ?? raw.metrics) ? (raw.secondary_metrics ?? raw.metrics) : [];
  if (secondaryRaw.length > MAX_METRICS) throw new InputError(`At most ${MAX_METRICS} secondary metrics`);
  /** @type {Metric[]} */
  const secondary = secondaryRaw.map((m, i) => {
    const name = str(m?.name, 80) || `Metric ${i + 2}`;
    if (m && m.control && m.treatment) return { name, p: null, control: counts(m.control, name), treatment: counts(m.treatment, name) };
    return { name, p: /** @type {number} */ (num(m?.p ?? m?.p_value, `${name} p-value`, { min: 0, max: 1 })) };
  });
  const metricsTested = /** @type {number} */ (num(raw.metrics_tested ?? raw.metrics_looked_at, 'metrics_tested', { min: 1, max: 10_000, int: true, optional: true }) ?? 1 + secondary.length);
  if (metricsTested < 1 + secondary.length) throw new InputError(`metrics_tested (${metricsTested}) is smaller than the metrics listed (${1 + secondary.length})`);

  const dailyRaw = Array.isArray(raw.daily) ? raw.daily : [];
  if (dailyRaw.length > MAX_DAYS) throw new InputError(`At most ${MAX_DAYS} daily rows`);
  /** @type {Day[]} */
  const daily = dailyRaw.map((d, i) => ({
    day: str(d?.date ?? d?.day ?? i + 1, 20),
    control: counts(d?.control ?? { users: d?.control_users, conversions: d?.control_conversions }, `Day ${i + 1} control`),
    treatment: counts(d?.treatment ?? { users: d?.treatment_users, conversions: d?.treatment_conversions }, `Day ${i + 1} treatment`),
  }));
  const start = raw.start ? str(raw.start, 10) : null;
  const end = raw.end ? str(raw.end, 10) : null;
  const days = dayCount(raw.days ?? raw.duration_days) ?? daysBetween(start, end) ?? (daily.length || null);
  const seq = raw.sequential ? str(raw.sequential, 40).toLowerCase() : null;

  return {
    name: str(raw.name, 120) || 'Untitled experiment',
    id: raw.id ? str(raw.id, 40) : null,
    metric: str(raw.primary_metric ?? raw.metric, 80) || 'conversion',
    hypothesis: str(raw.hypothesis, 400),
    variants,
    alpha,
    power,
    mde,
    plannedSample: num(raw.planned_sample ?? raw.planned_users, 'planned_sample', { min: 1, optional: true }),
    metricsTested,
    preregistered: raw.preregistered === true || raw.preregistered === 'true',
    secondary,
    looks: /** @type {number} */ (num(raw.interim_looks ?? raw.looks, 'interim_looks', { min: 1, max: 10_000, int: true, optional: true }) ?? 1),
    plannedLooks: /** @type {number} */ (num(raw.planned_looks, 'planned_looks', { min: 1, max: 10_000, int: true, optional: true }) ?? 1),
    sequential: seq && !['none', 'no', 'false'].includes(seq) ? seq : null,
    days,
    plannedDays: dayCount(raw.planned_days),
    start,
    end,
    daily,
    twymanThreshold: rate(raw.twyman_threshold, 'twyman_threshold') ?? 0.2,
  };
}

/**
 * Split one CSV line (RFC 4180 quotes).
 * @param {string} line
 */
function csvLine(line) {
  /** @type {string[]} */
  const out = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

/**
 * Parse a variants CSV: variant,users,conversions[,planned_share]. Control is the first row.
 * Lines starting with "#" may carry settings: "# alpha: 0.05", "# interim_looks: 3".
 * @param {string} text
 */
export function parseCsv(text) {
  /** @type {Record<string, any>} */
  const raw = { variants: [] };
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  /** @type {string[]|null} */
  let head = null;
  for (const line of lines) {
    const m = /^#\s*([a-z_]+)\s*[:=]\s*(.+)$/i.exec(line.trim());
    if (m) { raw[m[1].toLowerCase()] = m[2].trim(); continue; }
    if (line.trim().startsWith('#')) continue;
    const cells = csvLine(line);
    if (!head) { head = cells.map((c) => c.toLowerCase().replace(/[^a-z_]/g, '')); continue; }
    /** @type {Record<string, string>} */
    const row = {};
    head.forEach((h, i) => { row[h] = cells[i] ?? ''; });
    raw.variants.push({
      name: row.variant ?? row.name ?? row.arm,
      users: row.users ?? row.visitors ?? row.n,
      conversions: row.conversions ?? row.converted ?? row.x,
      planned_share: row.planned_share || row.share || undefined,
    });
  }
  if (!head) throw new InputError('CSV needs a header row: variant,users,conversions[,planned_share]');
  return raw;
}

/**
 * Parse text as JSON or CSV and normalise.
 * @param {string} text
 * @param {string} [name] file name, used to pick the format
 */
export function parseExperiment(text, name = '') {
  if (text.length > MAX_INPUT_CHARS) throw new InputError(`Input is larger than ${MAX_INPUT_CHARS} characters`);
  const t = text.replace(/^﻿/, '').trim();
  if (!t) throw new InputError('Input is empty');
  if (/\.json$/i.test(name) || t.startsWith('{')) {
    let raw;
    try { raw = JSON.parse(t); } catch (e) { throw new InputError(`Invalid JSON: ${/** @type {Error} */ (e).message}`); }
    return normalize(raw);
  }
  return normalize(parseCsv(t));
}

/**
 * Parse "users/conversions" (or "conversions of users") from a flag.
 * @param {string} s
 * @param {string} what
 */
export function parseCounts(s, what) {
  const m = /^\s*([\d,_]+)\s*(?:\/|:)\s*([\d,_]+)\s*$/.exec(String(s));
  if (!m) throw new InputError(`${what} must look like users/conversions, e.g. 50000/2100`);
  return { users: m[1], conversions: m[2] };
}
