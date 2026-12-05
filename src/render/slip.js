// The signature object: a court verdict slip. Case number, the charges (one per check) with
// guilty / not guilty / not proven boxes, and the verdict stamped at the foot. Used by the
// HTML report and the web app (same tree, same CSS).
import { h } from './tree.js';
import { int } from '../format.js';

export const SLIP_CSS = `
.slip{background:#fbf8f3;color:#111;position:relative;padding:24px 28px 20px;box-shadow:10px 10px 0 var(--slip-shadow,#4e1f31);font-size:16px;line-height:1.4;max-width:640px}
.slip *{min-width:0}
.slip-court{display:flex;justify-content:space-between;align-items:baseline;gap:4px 16px;flex-wrap:wrap;font-size:13px;color:#555;border-bottom:3px double #111;padding-bottom:10px}
.slip-court b{color:#111;font-weight:700}
.slip-no{font-family:var(--mono);font-size:13px;color:#111}
.slip-parties{font-size:24px;font-weight:800;letter-spacing:-.01em;line-height:1.15;margin:14px 0 2px;overflow-wrap:break-word}
.slip-parties span{font-weight:400;color:#555}
.slip-meta{font-size:13px;color:#555;margin:0 0 12px}
.slip table{width:100%;border-collapse:collapse}
.slip th{font-size:13px;font-weight:400;color:#555;text-align:center;padding:6px 2px;border-bottom:1px solid #111;line-height:1.15;vertical-align:bottom}
.slip th.l{text-align:left}
.slip td{border-bottom:1px solid #d9d4cc;padding:6px 2px;vertical-align:middle}
.slip td.n{font-family:var(--mono);font-size:13px;color:#555;width:28px;vertical-align:top;padding-top:8px}
.slip td.c b{display:block;font-weight:700;line-height:1.25}
.slip td.c span{display:block;font-family:var(--mono);font-size:13px;color:#555;margin-top:2px;overflow-wrap:anywhere}
.slip tr.dismissed td.c b{font-weight:400;color:#555;text-decoration:line-through;text-decoration-thickness:1px}
.slip td.x{width:64px;text-align:center}
.box{display:inline-block;width:22px;height:22px;border:1.5px solid #111;position:relative;vertical-align:middle}
.box.on::before,.box.on::after{content:"";position:absolute;left:50%;top:50%;width:26px;height:3px;background:var(--mark,#111);border-radius:2px}
.box.on::before{transform:translate(-50%,-50%) rotate(45deg)}.box.on::after{transform:translate(-50%,-50%) rotate(-45deg)}
.box.on.guilty{--mark:#b3261e}.box.on.not-proven{--mark:#8a5a00}
.slip-foot{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-top:16px}
.slip-sign{font-size:13px;color:#555;border-top:1px solid #111;padding-top:6px;min-width:180px}
.slip-sign b{display:block;color:#111;font-weight:700;font-size:16px}
.slip-verdict{font-size:13px;color:#555;text-align:right}
.stamp{display:inline-block;margin-top:6px;color:var(--stamp);border:5px double var(--stamp);border-radius:6px;padding:6px 18px 8px;font-size:36px;font-weight:900;letter-spacing:-.01em;line-height:1;transform:rotate(-6deg);transform-origin:right bottom;white-space:nowrap;background:rgba(251,248,243,.6)}
.stamp.ship{--stamp:#1d7a46}.stamp.dont-ship{--stamp:#b3261e}.stamp.inconclusive{--stamp:#6d2e46}
@media (max-width:560px){.slip{padding:20px 16px 18px;box-shadow:6px 6px 0 var(--slip-shadow,#4e1f31)}.slip td.x{width:40px}.slip th{font-size:12px}.box{width:20px;height:20px}.stamp{font-size:30px;padding:4px 12px 6px}.slip-parties{font-size:20px}}
`;

const COLS = [['guilty', 'Guilty'], ['not-guilty', 'Not guilty'], ['not-proven', 'Not proven']];

/**
 * The verdict slip as an element tree.
 * @param {import('../index.js').Report} r
 */
export function slipTree(r) {
  const e = r.experiment;
  const arms = e.variants.map((v) => `${v.name} ${int(v.users)}`).join(', ');
  const when = e.start && e.end ? ` ${e.start} to ${e.end}.` : e.days ? ` ${e.days} days.` : '';
  const rows = r.counts.map((c) =>
    h('tr', { class: c.status },
      h('td', { class: 'n' }, String(c.count)),
      h('td', { class: 'c' }, h('b', null, c.title), h('span', null, c.evidence)),
      COLS.map(([k, label]) => h('td', { class: 'x' }, h('span', { class: `box${c.status === k ? ` on ${k}` : ''}`, role: 'img', 'aria-label': c.status === k ? `${label}: marked` : `${label}: not marked` })))
    )
  );
  return h('article', { class: 'slip', 'aria-label': `Verdict slip, case ${r.caseNumber}` },
    h('div', { class: 'slip-court' }, h('span', null, h('b', null, 'Court of statistical review'), ', A/B division'), h('span', { class: 'slip-no' }, `Case No. ${r.caseNumber}`)),
    h('h2', { class: 'slip-parties' }, h('span', null, 'The people v. '), e.name),
    h('p', { class: 'slip-meta' }, `Primary metric: ${e.metric}. ${arms} users.${when}`),
    h('table', null,
      h('thead', null, h('tr', null, h('th', { class: 'l', scope: 'col' }, 'No.'), h('th', { class: 'l', scope: 'col' }, 'Charge and evidence'), COLS.map(([, l]) => h('th', { scope: 'col' }, l)))),
      h('tbody', null, rows)
    ),
    h('div', { class: 'slip-foot' },
      h('div', { class: 'slip-sign' }, h('b', null, 'ab-sanity'), `Deterministic reviewer, v${r.version}`),
      h('div', { class: 'slip-verdict' }, 'Verdict of the court', h('br'), h('span', { class: `stamp ${r.verdict}` }, r.verdictLabel))
    )
  );
}
