import { chiSquareGof } from '../stats.js';
import { int, pEq, pct } from '../format.js';

/** @type {import('./index.js').Charge} */
export default {
  id: 'srm',
  title: 'Sample ratio mismatch',
  run({ exp }) {
    const t = chiSquareGof(exp.variants.map((v) => v.users), exp.variants.map((v) => /** @type {number} */ (v.share)));
    const total = exp.variants.reduce((a, v) => a + v.users, 0);
    const worst = exp.variants
      .map((v, i) => ({ v, off: v.users / t.expected[i] - 1 }))
      .sort((a, b) => Math.abs(b.off) - Math.abs(a.off))[0];
    const evidence = `Chi-square ${t.chi2.toFixed(2)}, ${pEq(t.p)}`;
    const data = { chi2: t.chi2, df: t.df, p: t.p, expected: t.expected, total };
    if (t.p < 0.001) {
      return {
        status: 'guilty', evidence, data,
        detail: `${worst.v.name} got ${int(worst.v.users)} users where the planned split expects ${int(t.expected[exp.variants.indexOf(worst.v)])} (${worst.off > 0 ? '+' : '−'}${pct(Math.abs(worst.off))}). A gap that large happens by chance less than once in a thousand runs, so assignment or logging is broken and every other number is suspect.`,
        fix: 'Find the cause before reading results: redirects, bot filtering, a crash in one arm, late-firing exposure events. Then rerun.',
      };
    }
    return {
      status: 'not-guilty', evidence, data,
      detail: `${int(total)} users split close enough to plan (largest gap ${pct(Math.abs(worst.off))} in ${worst.v.name}).`,
      fix: '',
    };
  },
};
