import { adjustP } from '../stats.js';
import { pval, pEq } from '../format.js';

/** @type {import('./index.js').Charge} */
export default {
  id: 'multiplicity',
  title: 'Metric fishing',
  run({ exp, best, metricTable }) {
    const m = exp.metricsTested;
    const data = { metricsTested: m, preregistered: exp.preregistered };
    if (m <= 1) return { status: 'not-guilty', evidence: 'One metric tested', data, detail: 'Only the primary metric was tested.', fix: '' };
    const sigRaw = metricTable.filter((r) => r.p < exp.alpha).length;
    const sigHolm = metricTable.filter((r) => r.holm < exp.alpha).length;
    const listed = metricTable.length;
    const unlisted = m - listed;
    const primary = metricTable[0];
    const evidence = `${m} metrics, Holm ${pEq(primary.holm)}`;
    const lead = `${m} metrics were looked at${unlisted > 0 ? ` (${unlisted} without p-values, counted as not significant)` : ''}. ${sigRaw} ${sigRaw === 1 ? 'looks significant on its own' : 'look significant on their own'}; ${sigHolm} survive${sigHolm === 1 ? 's' : ''} Holm correction.`;
    if (exp.preregistered) {
      return { status: 'not-guilty', evidence: `Primary pre-registered, ${m} metrics`, data, detail: `${lead} The primary metric was declared before the test, so it is judged on its own (${pEq(best.test.p)}); treat the others as exploratory.`, fix: '' };
    }
    if (best.test.p < exp.alpha && primary.holm >= exp.alpha) {
      return { status: 'guilty', evidence, data, detail: `${lead} Without a pre-registered primary metric, ${exp.metric} has to compete with the rest: its adjusted p is ${pval(primary.holm)} (Holm), ${pval(primary.bonferroni)} (Bonferroni), ${pval(primary.bh)} (Benjamini-Hochberg).`, fix: 'Name one primary metric before the test starts. Report the others as exploratory, with adjusted p-values.' };
    }
    if (best.test.p < exp.alpha) return { status: 'not-guilty', evidence, data, detail: `${lead} ${exp.metric} survives the correction (Holm ${pval(primary.holm)}).`, fix: '' };
    return { status: 'not-proven', evidence, data, detail: `${lead} The primary is not significant; if another metric is being promoted as the win instead, it must survive the correction.`, fix: 'Name one primary metric before the test starts.' };
  },
};
