import { setAlphaOption } from './controls.js';
// ab-sanity web app. Imports the exact same engine and section renderers as the CLI.
// Security: no network calls, no HTML-string sinks; every node is built with createElement/textContent.
import { analyze, normalize, parseExperiment } from '../src/index.js';
import { renderHtml, renderCard, badge } from '../src/render/index.js';
import { slipTree, SLIP_CSS } from '../src/render/slip.js';
import { forestTree, dailyTree, resultsTree, countsTree, metricsTree, SECTIONS_CSS } from '../src/render/sections.js';
import { toDom } from '../src/render/tree.js';
import { EXAMPLES } from './examples.js';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
const input = (/** @type {string} */ id) => /** @type {HTMLInputElement} */ ($(id));
const style = document.createElement('style');
style.textContent = SLIP_CSS + SECTIONS_CSS;
document.head.append(style);

/** The loaded raw experiment; the form edits a copy of it. @type {Record<string, any>} */
let base = {};
/** @type {any} */
let report = null;
let lastVerdict = '';

/**
 * @param {string} tag
 * @param {Record<string, string>} [attrs]
 * @param {...(Node|string)} kids
 */
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.append(...kids);
  return n;
}

/** @param {HTMLElement} host @param {any} tree */
function mount(host, tree) {
  host.replaceChildren(...(tree ? [toDom(tree, document)] : []));
}

/** @param {{name?: string, users?: any, conversions?: any, share?: any}} v */
function variantRow(v = {}) {
  const row = el('div', { class: 'vrow' });
  const f = (/** @type {string} */ cls, /** @type {string} */ label, /** @type {any} */ val, /** @type {string} */ type) => {
    const i = el('input', { class: cls, 'aria-label': label, type, value: val === undefined || val === null ? '' : String(val) });
    if (type === 'number') { i.setAttribute('min', '0'); i.setAttribute('inputmode', 'numeric'); }
    return i;
  };
  const rm = el('button', { type: 'button', class: 'rm', 'aria-label': 'Remove this variant' }, '×');
  rm.addEventListener('click', () => { row.remove(); syncRemove(); update(); });
  row.append(f('vn', 'Variant name', v.name, 'text'), f('vu', 'Users', v.users, 'number'), f('vc', 'Conversions', v.conversions, 'number'), f('vs', 'Planned share, percent', v.share, 'number'), rm);
  return row;
}

function syncRemove() {
  const rows = [...$('variants').children];
  rows.forEach((r) => { /** @type {HTMLButtonElement} */ (r.querySelector('.rm')).disabled = rows.length <= 2; });
}

/** @param {number|null|undefined} v @param {number} [mult] */
const show = (v, mult = 1) => (v === null || v === undefined ? '' : String(Math.round(v * mult * 1000) / 1000));

/**
 * Fill the form from a normalised experiment.
 * @param {import('../src/input.js').Experiment} e
 */
function fill(e) {
  input('name').value = e.name;
  input('metric').value = e.metric;
  const total = e.variants.reduce((a, v) => a + /** @type {number} */ (v.share), 0);
  const equal = e.variants.every((v) => v.share === e.variants[0].share);
  $('variants').replaceChildren(...e.variants.map((v) => variantRow({ name: v.name, users: v.users, conversions: v.conversions, share: equal ? '' : Math.round((/** @type {number} */ (v.share) / total) * 1000) / 10 })));
  syncRemove();
  input('mde').value = show(e.mde, 100);
  input('plannedSample').value = show(e.plannedSample);
  input('looks').value = String(e.looks);
  input('plannedLooks').value = String(e.plannedLooks);
  input('metrics').value = String(e.metricsTested);
  input('days').value = show(e.days);
  input('plannedDays').value = show(e.plannedDays);
  setAlphaOption(/** @type {HTMLSelectElement} */ ($('alpha')), e.alpha);
  input('preregistered').checked = e.preregistered;
  input('sequential').checked = Boolean(e.sequential);
  const extras = [];
  if (e.secondary.length) extras.push(`${e.secondary.length} secondary metric${e.secondary.length > 1 ? 's' : ''}`);
  if (e.daily.length) extras.push(`${e.daily.length} days of daily counts`);
  $('fileExtras').textContent = extras.length ? `Also from the file: ${extras.join(' and ')}. They stay in the analysis while you edit.` : '';
}

/** Build the raw experiment from the form. */
function fromForm() {
  const num = (/** @type {string} */ id) => input(id).value.trim();
  const rows = [...$('variants').children].map((r) => ({
    name: /** @type {HTMLInputElement} */ (r.querySelector('.vn')).value,
    users: /** @type {HTMLInputElement} */ (r.querySelector('.vu')).value,
    conversions: /** @type {HTMLInputElement} */ (r.querySelector('.vc')).value,
    planned_share: /** @type {HTMLInputElement} */ (r.querySelector('.vs')).value || undefined,
  }));
  const anyShare = rows.some((r) => r.planned_share !== undefined);
  return {
    ...base,
    name: num('name'), primary_metric: num('metric'),
    variants: rows.map((r) => ({ ...r, planned_share: anyShare ? r.planned_share ?? '0' : undefined })),
    planned_split: undefined,
    mde: num('mde') ? `${num('mde')}%` : undefined,
    planned_sample: num('plannedSample') || undefined,
    interim_looks: num('looks') || 1,
    planned_looks: num('plannedLooks') || 1,
    metrics_tested: num('metrics') || undefined,
    days: num('days') || undefined, start: undefined, end: undefined,
    planned_days: num('plannedDays') || undefined,
    alpha: /** @type {HTMLSelectElement} */ ($('alpha')).value,
    preregistered: input('preregistered').checked,
    sequential: input('sequential').checked ? base.sequential || 'sequential correction' : undefined,
  };
}

function update() {
  for (const i of document.querySelectorAll('input[aria-invalid]')) i.removeAttribute('aria-invalid');
  let r;
  try {
    r = analyze(normalize(fromForm()));
  } catch (e) {
    const msg = /** @type {Error} */ (e).message;
    $('error').textContent = `${msg}. The verdict below is from the last valid input.`;
    $('error').hidden = false;
    const m = /Variant (\d+) (users|conversions)/.exec(msg);
    if (m) $('variants').children[Number(m[1]) - 1]?.querySelector(m[2] === 'users' ? '.vu' : '.vc')?.setAttribute('aria-invalid', 'true');
    return;
  }
  $('error').hidden = true;
  report = r;
  $('headline').textContent = r.headline;
  $('context').textContent = r.context;
  mount($('slipHost'), slipTree(r));
  if (r.verdict !== lastVerdict) $('slipHost').querySelector('.stamp')?.classList.add('fresh');
  lastVerdict = r.verdict;
  $('verdictTitle').textContent = `Verdict: ${r.verdictLabel.toLowerCase()}`;
  $('reasons').replaceChildren(...r.reasons.map((/** @type {string} */ x) => el('li', {}, x)));
  mount($('forest'), forestTree(r));
  mount($('results'), resultsTree(r));
  const daily = dailyTree(r);
  $('dailySec').hidden = !daily;
  mount($('daily'), daily);
  mount($('counts'), countsTree(r));
  mount($('metricsT'), metricsTree(r));
  document.title = `ab-sanity: ${r.verdictLabel}, ${r.experiment.name}`;
}

/**
 * @param {string} text
 * @param {string} name
 * @param {string} label
 */
function load(text, name, label) {
  try {
    const e = parseExperiment(text, name);
    base = /\.json$/i.test(name) || text.trim().startsWith('{') ? JSON.parse(text) : {};
    if (!('daily' in base)) base.daily = e.daily;
    base.sequential = e.sequential;
    fill(e);
    $('source').textContent = label;
    update();
  } catch (err) {
    $('error').textContent = `Could not read ${name}: ${/** @type {Error} */ (err).message}`;
    $('error').hidden = false;
  }
}

/** @param {string} key */
function loadExample(key) {
  for (const c of document.querySelectorAll('.chip')) c.setAttribute('aria-pressed', String(c.getAttribute('data-example') === key));
  const ex = EXAMPLES[key];
  load(ex.text, ex.file, `Example: ${ex.label}. Edit any field, or open your own file.`);
}

/** @param {File} f */
async function loadFile(f) {
  if (f.size > MAX_FILE_BYTES) { toast(`${f.name} is larger than 5 MB.`); return; }
  for (const c of document.querySelectorAll('.chip')) c.setAttribute('aria-pressed', 'false');
  load(await f.text(), f.name, `Your file: ${f.name}`);
}

/** @param {string} msg */
function toast(msg) {
  $('toast').textContent = msg;
}

/** @param {Blob} blob @param {string} name */
function download(blob, name) {
  const u = URL.createObjectURL(blob);
  const a = el('a', { href: u, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
  toast(`Saved ${name}.`);
}

const stem = () => (report?.experiment.name || 'experiment').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'experiment';

$('form').addEventListener('input', update);
$('form').addEventListener('submit', (e) => e.preventDefault());
$('addVariant').addEventListener('click', () => {
  if ($('variants').children.length >= 12) return;
  $('variants').append(variantRow({ name: `Variant ${String.fromCharCode(64 + $('variants').children.length + 1)}` }));
  syncRemove();
  /** @type {HTMLInputElement} */ ($('variants').lastElementChild?.querySelector('.vu'))?.focus();
});
for (const c of document.querySelectorAll('.chip')) c.addEventListener('click', () => loadExample(/** @type {string} */ (c.getAttribute('data-example'))));
input('file').addEventListener('change', () => { const f = input('file').files?.[0]; if (f) loadFile(f); input('file').value = ''; });
document.addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('dragging'); });
document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
document.addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('dragging');
  const f = e.dataTransfer?.files?.[0];
  if (f) loadFile(f);
});
$('dlHtml').addEventListener('click', () => report && download(new Blob([renderHtml(report)], { type: 'text/html' }), `${stem()}.html`));
$('dlSvg').addEventListener('click', () => report && download(new Blob([renderCard(report)], { type: 'image/svg+xml' }), `${stem()}-card.svg`));
$('dlJson').addEventListener('click', () => report && download(new Blob([`${JSON.stringify(report, null, 2)}\n`], { type: 'application/json' }), `${stem()}.json`));
$('dlPng').addEventListener('click', () => {
  if (!report) return;
  const img = new Image();
  const u = URL.createObjectURL(new Blob([renderCard(report)], { type: 'image/svg+xml' }));
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 2400;
    canvas.height = 1260;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, 2400, 1260);
    URL.revokeObjectURL(u);
    canvas.toBlob((b) => b && download(b, `${stem()}-card.png`), 'image/png');
  };
  img.src = u;
});
$('copyBadge').addEventListener('click', async () => {
  if (!report) return;
  try {
    await navigator.clipboard.writeText(badge(report).markdown);
    toast('Badge Markdown copied.');
  } catch {
    toast(badge(report).markdown);
  }
});
loadExample('checkout-peeking');
