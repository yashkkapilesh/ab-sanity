// Terminal output: 80 columns, aligned columns, one bold line for the finding.
// Colour is opt-in; user-derived text is stripped of control characters.
import { STATUS_LABEL } from '../index.js';
import { ascii, int, pct, pval, signedPct } from '../format.js';

const WIDTH = 78;

/** @param {boolean} on */
export function palette(on) {
  const w = (/** @type {string|number} */ a, /** @type {number} */ b) => (/** @type {string} */ s) => (on ? `\u001b[${a}m${s}\u001b[${b}m` : String(s));
  return { bold: w(1, 22), dim: w(2, 22), red: w(31, 39), yellow: w(33, 39), green: w(32, 39), plum: w('38;5;132', 39) };
}

/** @param {unknown} s */
export function clean(s) {
  // eslint-disable-next-line no-control-regex
  return ascii(String(s ?? '').replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g, ''));
}

/** @param {string} s @param {number} n */
function cut(s, n) {
  return s.length > n ? `${s.slice(0, n - 3).trimEnd()}...` : s;
}

/** @param {string} s @param {number} n */
const pad = (s, n) => (s.length >= n ? s : s + ' '.repeat(n - s.length));
/** @param {string} s @param {number} n */
const lpad = (s, n) => (s.length >= n ? s : ' '.repeat(n - s.length) + s);

/**
 * @param {string} text
 * @param {number} width
 */
export function wrapText(text, width) {
  const words = clean(text).split(/\s+/).filter(Boolean);
  /** @type {string[]} */
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= width) cur += ` ${w}`;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * Render the terminal report.
 * @param {import('../index.js').Report} r
 * @param {{color?: boolean}} [opts]
 */
export function renderTerminal(r, opts = {}) {
  const c = palette(Boolean(opts.color));
  const e = r.experiment;
  const out = [];
  out.push(`${c.bold('ab-sanity')}  Case ${clean(r.caseNumber)}${r.file ? `  ${clean(r.file)}` : ''}`);
  out.push('');
  const vcol = r.verdict === 'ship' ? c.green : r.verdict === 'dont-ship' ? c.red : c.plum;
  out.push(`${c.bold(clean(r.headline))}`);
  for (const l of wrapText(r.context, WIDTH)) out.push(l);
  out.push('');
  const fig = [
    ['Lift', `${signedPct(r.primary.lift)}  (95% interval ${signedPct(r.primary.liftLo)} to ${signedPct(r.primary.liftHi)})`],
    ['p-value', `${pval(r.primary.p)}  (before any correction)`],
    ['Users', `${int(r.total)}${e.days ? ` over ${e.days} days` : ''}`],
    ['Charges', `${r.guilty} of ${r.counts.length} stand`],
  ];
  for (const [k, v] of fig) out.push(`  ${pad(k, 10)}${k === 'Lift' ? c.plum(c.bold(clean(v.split('  ')[0]))) + '  ' + clean(v.split('  ').slice(1).join('  ')) : clean(v)}`);
  out.push('');
  out.push(`  ${pad('No.', 4)}${pad('Charge', 31)}${pad('Evidence', 32)}Finding`);
  for (const ct of r.counts) {
    const st = STATUS_LABEL[ct.status].toLowerCase();
    const col = ct.status === 'guilty' ? c.red : ct.status === 'not-proven' ? c.yellow : ct.status === 'dismissed' ? c.dim : (/** @type {string} */ s) => s;
    out.push(`  ${pad(String(ct.count), 4)}${pad(cut(clean(ct.title), 30), 31)}${pad(cut(clean(ct.evidence), 31), 32)}${col(st)}`);
  }
  out.push('');
  out.push(`${c.bold('Verdict')}  ${vcol(c.bold(r.verdictLabel.toLowerCase()))}`);
  r.reasons.forEach((x, i) => {
    const lines = wrapText(x, WIDTH - 5);
    lines.forEach((l, j) => out.push(`  ${j ? '   ' : `${i + 1}. `}${l}`));
  });
  if (r.metrics.length > 1) {
    out.push('');
    out.push(c.bold('Every metric, corrected'));
    out.push(`  ${pad('Metric', 34)}${lpad('Raw p', 9)}${lpad('Holm', 9)}${lpad('BH', 9)}  Survives`);
    for (const m of r.metrics) out.push(`  ${pad(cut(clean(m.name), 32), 34)}${lpad(pval(m.p), 9)}${lpad(pval(m.holm), 9)}${lpad(pval(m.bh), 9)}  ${m.holm < e.alpha ? 'yes' : 'no'}`);
  }
  if (r.fixes.length) {
    out.push('');
    out.push(c.bold('What would make it pass'));
    for (const f of r.fixes) wrapText(f, WIDTH - 4).forEach((l, j) => out.push(`  ${j ? '  ' : '- '}${l}`));
  }
  out.push('');
  out.push(c.dim(`alpha ${e.alpha}, power target ${pct(e.power, 0)}. Deterministic: same counts, same verdict.`));
  return out.join('\n');
}
