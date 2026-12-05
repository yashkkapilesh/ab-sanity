// Report sections as element trees, shared by the HTML report and the web app.
import { h } from './tree.js';
import { int, pct, pval, pEq, signedPct } from '../format.js';
import { STATUS_LABEL } from '../index.js';

export const SECTIONS_CSS = `
.forest{margin:8px 0 0}
.frow{display:grid;grid-template-columns:minmax(0,160px) minmax(0,1fr) minmax(0,210px);gap:8px 20px;align-items:center;padding:12px 0;border-bottom:1px solid var(--rule)}
.frow:first-child{border-top:1px solid var(--rule)}
.frow .nm{font-weight:700;overflow-wrap:anywhere}
.frow .val{font-variant-numeric:tabular-nums;text-align:right}
.frow .val small{display:block;color:var(--ink2);font-size:13px}
.track{position:relative;height:36px}
.track .zero{position:absolute;top:0;bottom:0;width:1px;background:var(--ink)}
.track .mde{position:absolute;top:0;bottom:0;border-left:1px dashed var(--ink2)}
.track .ci{position:absolute;top:15px;height:6px;background:var(--plum)}
.track .pt{position:absolute;top:10px;width:16px;height:16px;margin-left:-8px;border-radius:50%;background:var(--plum);border:2px solid var(--bg)}
.axis{display:grid;grid-template-columns:minmax(0,160px) minmax(0,1fr) minmax(0,210px);gap:0 20px;font-size:13px;color:var(--ink2)}
.axis .ax{position:relative;height:20px}
.axis .ax span{position:absolute;transform:translateX(-50%);white-space:nowrap;font-variant-numeric:tabular-nums}
.legend{font-size:13px;color:var(--ink2);margin:8px 0 0}
.daily{display:flex;align-items:stretch;gap:4px;height:180px;border-bottom:0;margin-top:8px}
.daily .d{flex:1 1 0;display:flex;flex-direction:column;min-width:0}
.daily .up,.daily .dn{flex:1 1 0;display:flex;position:relative}
.daily .up{align-items:flex-end;border-bottom:1px solid var(--ink)}
.daily .dn{align-items:flex-start}
.daily .bar{width:100%;background:var(--plum)}
.daily .late .bar{background:var(--ink2)}
.daily .lbl{font-size:13px;color:var(--ink2);text-align:center;font-variant-numeric:tabular-nums;padding-top:4px;white-space:nowrap;overflow:hidden}
.counts{list-style:none;margin:0;padding:0}
.counts>li{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:4px 16px;padding:16px 0;border-top:1px solid var(--rule)}
.counts>li:last-child{border-bottom:1px solid var(--rule)}
.counts .no{font-family:var(--mono);font-size:13px;color:var(--ink2);padding-top:4px}
.counts .tt{font-weight:700}
.counts .st{font-weight:700;white-space:nowrap;text-align:right}
.counts .st.guilty{color:var(--err)}.counts .st.not-proven{color:var(--warn)}.counts .st.dismissed{color:var(--ink2);font-weight:400}
.counts .bd{grid-column:2 / 4;max-width:70ch}
.counts .bd p{margin:4px 0 0}
.counts .ev{font-family:var(--mono);font-size:13px;color:var(--ink2);overflow-wrap:anywhere}
.scroll{overflow-x:auto}
table.data{width:100%;border-collapse:collapse}
table.data th{font-size:13px;font-weight:700;text-align:left;color:var(--ink2);padding:8px 12px 8px 0;border-bottom:1px solid var(--ink);white-space:nowrap}
table.data td{padding:10px 12px 10px 0;border-bottom:1px solid var(--rule);vertical-align:top}
table.data .num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
table.data td.no{color:var(--ink2)}
table.data td.yes{font-weight:700}
@media (max-width:640px){.frow,.axis{grid-template-columns:minmax(0,1fr)}.axis .lab,.axis .end{display:none}.frow .val{text-align:left}.counts>li{grid-template-columns:28px minmax(0,1fr) auto}.daily{height:140px}}
`;

/**
 * Forest plot of the relative lift (with its interval) for each treatment, with zero and the MDE.
 * @param {import('../index.js').Report} r
 */
export function forestTree(r) {
  const mde = r.experiment.mde;
  const vals = r.comparisons.flatMap((c) => [c.liftLo, c.liftHi, c.lift]).filter(Number.isFinite);
  let lo = Math.min(0, ...vals, mde ?? 0);
  let hi = Math.max(0, ...vals, mde ?? 0);
  const span = hi - lo || 0.1;
  lo -= span * 0.08;
  hi += span * 0.08;
  const x = (/** @type {number} */ v) => `${(((v - lo) / (hi - lo)) * 100).toFixed(2)}%`;
  const step = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1].find((s) => (hi - lo) / s <= 6) ?? 1;
  const ticks = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) ticks.push(Math.round(t * 1000) / 1000);
  const rows = r.comparisons.map((c) =>
    h('div', { class: 'frow' },
      h('span', { class: 'nm' }, c.variant),
      h('div', { class: 'track', role: 'img', 'aria-label': `${c.variant}: lift ${signedPct(c.lift)}, 95% interval ${signedPct(c.liftLo)} to ${signedPct(c.liftHi)}` },
        mde ? h('span', { class: 'mde', style: `left:${x(mde)}` }) : null,
        h('span', { class: 'zero', style: `left:${x(0)}` }),
        Number.isFinite(c.liftLo) ? h('span', { class: 'ci', style: `left:${x(c.liftLo)};width:calc(${x(c.liftHi)} - ${x(c.liftLo)})` }) : null,
        h('span', { class: 'pt', style: `left:${x(c.lift)}` })),
      h('span', { class: 'val' }, `${signedPct(c.lift)}, ${pEq(c.p)}`, h('small', null, `95% interval ${signedPct(c.liftLo)} to ${signedPct(c.liftHi)}`))
    )
  );
  return h('div', { class: 'forest' },
    rows,
    h('div', { class: 'axis', 'aria-hidden': 'true' }, h('span', { class: 'lab' }, ''), h('div', { class: 'ax' }, ticks.map((t) => h('span', { style: `left:${x(t)}` }, t === 0 ? '0' : signedPct(t, step < 0.05 ? 0 : 0)))), h('span', { class: 'end' }, '')),
    h('p', { class: 'legend' }, `Relative lift against ${r.primary.control}, with its 95% interval. Solid line: no effect.${mde ? ` Dashed line: the planned minimum effect (${signedPct(mde)}).` : ''}`)
  );
}

/**
 * Daily lift bars (only when daily data exists).
 * @param {import('../index.js').Report} r
 */
export function dailyTree(r) {
  const nov = r.counts.find((c) => c.id === 'novelty');
  const series = /** @type {{day: string, lift: number}[]|undefined} */ (nov?.data?.series);
  if (!series || !series.length) return null;
  const max = Math.max(0.01, ...series.map((s) => Math.abs(s.lift)));
  const half = Math.floor(series.length / 2);
  return h('div', null,
    h('div', { class: 'daily', role: 'img', 'aria-label': `Daily lift: ${series.map((s) => `${s.day} ${signedPct(s.lift)}`).join(', ')}` },
      series.map((s, i) => h('div', { class: `d${i >= series.length - half ? ' late' : ''}` },
        h('div', { class: 'up' }, s.lift > 0 ? h('span', { class: 'bar', style: `height:${((s.lift / max) * 100).toFixed(1)}%` }) : null),
        h('div', { class: 'dn' }, s.lift < 0 ? h('span', { class: 'bar', style: `height:${((-s.lift / max) * 100).toFixed(1)}%` }) : null),
        h('span', { class: 'lbl' }, s.day.length > 5 ? s.day.slice(-2) : s.day)))),
    h('p', { class: 'legend' }, `Lift by day, ${series[0].day} to ${series[series.length - 1].day}. Peak ${signedPct(max)}. ${nov?.evidence ?? ''}; the last ${half} days are in grey.`)
  );
}

/**
 * Variant results table.
 * @param {import('../index.js').Report} r
 */
export function resultsTree(r) {
  const e = r.experiment;
  const c0 = e.variants[0];
  return h('div', { class: 'scroll' }, h('table', { class: 'data' },
    h('thead', null, h('tr', null, ['Variant', 'Users', 'Conversions', 'Rate', 'Lift', '95% interval', 'p-value'].map((t, i) => h('th', { class: i ? 'num' : null, scope: 'col' }, t)))),
    h('tbody', null, e.variants.map((v, i) => {
      const cmp = r.comparisons[i - 1];
      return h('tr', null,
        h('td', null, h('b', null, v.name), i === 0 ? ' (control)' : ''),
        h('td', { class: 'num' }, int(v.users)),
        h('td', { class: 'num' }, int(v.conversions)),
        h('td', { class: 'num' }, pct(v.conversions / v.users, 2)),
        h('td', { class: 'num' }, cmp ? signedPct(cmp.lift) : ''),
        h('td', { class: 'num' }, cmp ? `${signedPct(cmp.liftLo)} to ${signedPct(cmp.liftHi)}` : ''),
        h('td', { class: 'num' }, cmp ? pval(cmp.p) : ''));
    }))
  ), h('p', { class: 'legend' }, `Two-sided two-proportion z-test against ${c0.name} at alpha ${e.alpha}. Interval for the lift by the delta method on the log ratio.`));
}

/**
 * The charges one by one.
 * @param {import('../index.js').Report} r
 */
export function countsTree(r) {
  return h('ol', { class: 'counts' }, r.counts.map((c) => h('li', null,
    h('span', { class: 'no' }, String(c.count)),
    h('span', { class: 'tt' }, c.title),
    h('span', { class: `st ${c.status}` }, STATUS_LABEL[c.status]),
    h('div', { class: 'bd' }, h('span', { class: 'ev' }, c.evidence), h('p', null, c.detail), c.fix ? h('p', null, h('b', null, 'To clear it: '), c.fix) : null)
  )));
}

/**
 * Multiple-comparison table.
 * @param {import('../index.js').Report} r
 */
export function metricsTree(r) {
  const a = r.experiment.alpha;
  const extra = Math.max(0, r.counts.find((c) => c.id === 'multiplicity')?.data?.metricsTested - r.metrics.length || 0);
  return h('div', null, h('div', { class: 'scroll' }, h('table', { class: 'data' },
    h('thead', null, h('tr', null, ['Metric', 'Raw p', 'Holm', 'Bonferroni', 'Benjamini-Hochberg', 'Survives Holm'].map((t, i) => h('th', { class: i ? 'num' : null, scope: 'col' }, t)))),
    h('tbody', null, r.metrics.map((m, i) => h('tr', null,
      h('td', null, i === 0 ? h('b', null, m.name) : m.name, i === 0 ? ' (primary)' : ''),
      h('td', { class: 'num' }, pval(m.p)),
      h('td', { class: 'num' }, pval(m.holm)),
      h('td', { class: 'num' }, pval(m.bonferroni)),
      h('td', { class: 'num' }, pval(m.bh)),
      h('td', { class: `num ${m.holm < a ? 'yes' : 'no'}` }, m.holm < a ? 'Yes' : 'No'))))
  )), h('p', { class: 'legend' }, `Adjusted over ${r.metrics.length + extra} comparisons${extra ? ` (${extra} looked at without a p-value, counted as p = 1)` : ''}. Benjamini-Hochberg controls the false discovery rate; Holm and Bonferroni control the chance of any false win.`));
}
