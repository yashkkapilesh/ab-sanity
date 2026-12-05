import { enhanceHtml } from './presentation.js';
// Self-contained HTML report. No scripts, no external resources, strict CSP, embedded fonts.
// All user-derived text is escaped (via the element tree or esc()).
import { esc } from './escape.js';
import { h, toHtml } from './tree.js';
import { slipTree, SLIP_CSS } from './slip.js';
import { forestTree, dailyTree, resultsTree, countsTree, metricsTree, SECTIONS_CSS } from './sections.js';
import { renderCard } from './card.js';
import { badge } from './badge.js';
import { TOOL, REPO, FAMILY, SANS, MONO, fontFaceCss } from './theme.js';
import { int, pct, pval, signedPct } from '../format.js';

export const CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:";

export const BASE_CSS = `
:root{--bg:#fff;--ink:#111;--ink2:#555;--rule:#e4e4e4;--plum:#6d2e46;--field:#6d2e46;--on:#fff;--on-soft:rgba(255,255,255,.82);--on-rule:rgba(255,255,255,.3);--err:#b3261e;--warn:#8a5a00;--sans:${SANS};--mono:${MONO};color-scheme:light}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#121212;--ink:#f2f2f2;--ink2:#ababab;--rule:#2e2e2e;--plum:#c98aa3;--field:#4e1f31;--slip-shadow:#2a0f1a;--err:#ff8a80;--warn:#f0b54a;color-scheme:dark}}
:root[data-theme=dark]{--bg:#121212;--ink:#f2f2f2;--ink2:#ababab;--rule:#2e2e2e;--plum:#c98aa3;--field:#4e1f31;--slip-shadow:#2a0f1a;--err:#ff8a80;--warn:#f0b54a;color-scheme:dark}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 var(--sans);font-kerning:normal}
.wrap{width:min(1120px,calc(100% - 2 * max(5vw,16px)));margin-inline:auto}
.wrap>*{min-width:0}
code{font-family:var(--mono);font-size:13px}
.band{background:var(--field);color:var(--on)}
.band .wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,560px);gap:48px;padding:40px 0 56px;align-items:start}
.band .wrap>*{min-width:0}
.top{display:flex;gap:4px 16px;flex-wrap:wrap;align-items:baseline;font-size:13px;color:var(--on-soft)}
.mark{font-weight:900;font-size:24px;letter-spacing:-.02em;color:var(--on)}
.top .file{font-family:var(--mono);overflow-wrap:anywhere}
h1{font-size:clamp(34px,4.4vw,52px);font-weight:800;line-height:1.05;letter-spacing:-.02em;margin:32px 0 16px;overflow-wrap:break-word}
.lede{margin:0;max-width:60ch;color:var(--on-soft)}
.figures{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 32px;margin:32px 0 0}
.fig{border-top:1px solid var(--on-rule);padding:14px 0 18px;display:flex;flex-direction:column}.fig dd{order:-1}
.fig dd{margin:0;font-size:44px;font-weight:800;line-height:1;letter-spacing:-.02em}
.fig dt{font-size:13px;margin-top:8px;color:var(--on-soft)}
.fig.hero{grid-column:1 / -1}
.fig.hero dd{font-size:clamp(72px,8vw,104px);font-weight:900;letter-spacing:-.04em}
main{padding:48px 0 16px}
h2{font-size:24px;font-weight:700;line-height:1.2;letter-spacing:-.01em;margin:0 0 8px}
section{margin:0 0 56px}
.intro{color:var(--ink2);margin:0 0 16px;max-width:70ch}
.split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:48px}
.reasons{margin:0;padding-left:20px;max-width:70ch}.reasons li{margin:0 0 8px}
.card{border:1px solid var(--rule)}.card svg{display:block;width:100%;height:auto}
.badge{display:block;padding:12px 16px;border:1px solid var(--rule);overflow-x:auto;white-space:pre}
footer{border-top:1px solid var(--rule);margin-top:24px}
.lockup{display:flex;flex-wrap:wrap;gap:4px 16px;padding:20px 0 8px;font-size:13px;color:var(--ink2)}
.lockup b{color:var(--ink);font-weight:700}
.priv{font-size:13px;color:var(--ink2);margin:0;padding:0 0 32px;max-width:90ch}
@media (max-width:960px){.band .wrap{grid-template-columns:minmax(0,1fr)}.slip{max-width:none}.split{grid-template-columns:minmax(0,1fr)}}
@media (max-width:560px){.band .wrap{padding:24px 0 40px;gap:32px}h1{margin-top:24px}.fig dd{font-size:32px}.figures{gap:0 20px}}
@media print{.band{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
`;

/** Footer lockup + privacy note, identical across the family. */
export function footerHtml() {
  return `<footer class="wrap"><div class="lockup"><b>${TOOL}</b><span>${FAMILY}</span><span>${REPO}</span></div>
<p class="priv">Generated locally by a deterministic reviewer: the same counts always get the same verdict. Nothing in this report was sent anywhere.</p></footer>`;
}

/**
 * Key figures for the band.
 * @param {import('../index.js').Report} r
 */
export function figures(r) {
  const pw = r.counts.find((c) => c.id === 'power')?.data;
  return [
    { k: 'hero', v: signedPct(r.primary.lift), l: `lift in ${r.experiment.metric}, ${r.primary.treatment} against ${r.primary.control}` },
    { k: '', v: pval(r.primary.p), l: 'p-value, before any correction' },
    { k: '', v: `${r.guilty} of ${r.counts.length}`, l: 'charges that stand' },
    { k: '', v: pw?.power != null ? pct(pw.power, 0) : Number.isFinite(pw?.mdl) ? signedPct(pw.mdl, 0) : 'n/a', l: pw?.power != null ? `power for the planned ${signedPct(/** @type {number} */ (r.experiment.mde))} lift` : 'smallest lift this sample can see' },
    { k: '', v: int(r.total), l: `users${r.experiment.days ? ` over ${r.experiment.days} days` : ''}` },
  ];
}

/**
 * Render a full HTML report.
 * @param {import('../index.js').Report} r
 * @param {{commentary?: string}} [opts]
 */
function raw_renderHtml(r, opts = {}) {
  const b = badge(r);
  const band = h('header', { class: 'band' }, h('div', { class: 'wrap' },
    h('div', null,
      h('div', { class: 'top' }, h('span', { class: 'mark' }, TOOL), h('span', null, `Case ${r.caseNumber}`), r.file ? h('span', { class: 'file' }, r.file) : null),
      h('h1', null, r.headline),
      h('p', { class: 'lede' }, r.context),
      h('dl', { class: 'figures' }, figures(r).slice(0, 5).map((f) => h('div', { class: `fig ${f.k}` }, h('dt', null, f.l), h('dd', null, f.v))))),
    slipTree(r)));
  const daily = dailyTree(r);
  const main = h('main', { class: 'wrap' },
    h('section', null, h('h2', null, `Verdict: ${r.verdictLabel.toLowerCase()}`), h('p', { class: 'intro' }, 'The reasons, in the order a reviewer would raise them.'), h('ol', { class: 'reasons' }, r.reasons.map((x) => h('li', null, x)))),
    h('section', null, h('h2', null, 'The evidence'), h('p', { class: 'intro' }, r.experiment.hypothesis || `Primary metric: ${r.experiment.metric}.`), forestTree(r), h('div', { style: 'height:24px' }), resultsTree(r)),
    daily ? h('section', null, h('h2', null, 'Does the lift last?'), h('p', { class: 'intro' }, 'Relative lift per day. A lift that is strong early and fades is users reacting to something new.'), daily) : null,
    h('section', null, h('h2', null, 'The charges, one by one'), h('p', { class: 'intro' }, 'Guilty means a reviewer would reject the result on this count. Not proven means it needs a closer look. No evidence means the input did not include what the check needs.'), countsTree(r)),
    h('section', null, h('h2', null, 'Every metric, corrected'), h('p', { class: 'intro' }, 'Look at enough metrics and one will be significant by chance. These are the p-values after correcting for how many were looked at.'), metricsTree(r)),
    r.fixes.length ? h('section', null, h('h2', null, 'What would make it pass'), h('ol', { class: 'reasons' }, r.fixes.map((f) => h('li', null, f)))) : null,
    opts.commentary ? h('section', null, h('h2', null, 'Reviewer commentary'), h('p', { class: 'intro' }, 'Optional. Written by a language model from the numbers above; it does not change the verdict.'), h('p', { style: 'max-width:70ch;white-space:pre-line' }, opts.commentary)) : null,
  );
  const extra = `<section><h2>Share card</h2><div class="card">${renderCard(r).replace(/<style>[\s\S]*?<\/style>/, '')}</div></section>
<section><h2>README badge</h2><code class="badge">${esc(b.markdown)}</code></section>`;
  const mainHtml = toHtml(main).replace(/<\/main>$/, `${extra}</main>`);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta name="color-scheme" content="light dark">
<title>${esc(`${TOOL}: ${r.experiment.name} (${r.verdictLabel})`)}</title>
<style>${fontFaceCss({ mono: true })}${BASE_CSS}${SLIP_CSS}${SECTIONS_CSS}</style>
</head>
<body>
${toHtml(band)}
${mainHtml}
${footerHtml()}
</body>
</html>
`;
}

export function renderHtml(...args) { return enhanceHtml(raw_renderHtml(...args)); }
