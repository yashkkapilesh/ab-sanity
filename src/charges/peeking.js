import { peekingFalsePositiveRate, pocockBoundary, obrienFlemingSpent, MAX_LOOKS } from '../sequential.js';
import { pct, pval, pEq } from '../format.js';

/** @type {import('./index.js').Charge} */
export default {
  id: 'peeking',
  title: 'Peeking without correction',
  run({ exp, best }) {
    const extra = exp.looks - exp.plannedLooks;
    if (extra <= 0) return { status: 'not-guilty', evidence: exp.looks === 1 ? 'Read once, at the end' : `${exp.looks} looks, all planned`, data: { looks: exp.looks }, detail: 'The result was read as often as the plan said.', fix: '' };
    if (exp.sequential) return { status: 'not-guilty', evidence: `${exp.looks} looks, ${exp.sequential}`, data: { looks: exp.looks }, detail: `Interim looks were made with a sequential method (${exp.sequential}), which keeps the false-positive rate at ${pct(exp.alpha, 0)}.`, fix: '' };
    const k = Math.min(exp.looks, MAX_LOOKS);
    const fpr = peekingFalsePositiveRate(k, exp.alpha);
    const poc = pocockBoundary(k, exp.alpha);
    const obf = obrienFlemingSpent(1 / k, exp.alpha);
    const data = { looks: exp.looks, falsePositiveRate: fpr, pocockNominal: poc.nominal, obfFirstLook: obf };
    const evidence = `${exp.looks} looks: ${pct(fpr, 0)} false positives`;
    const base = `Checking ${exp.looks} times and stopping when it looked good turns a ${pct(exp.alpha, 0)} false-positive rate into ${pct(fpr, 1)}. To keep ${pct(exp.alpha, 0)} across ${k} looks, each look needed p < ${pval(poc.nominal)} (Pocock); with O'Brien-Fleming spending the first look could spend only ${pval(obf)}.`;
    if (best.test.p < poc.nominal) return { status: 'not-guilty', evidence, data, detail: `${base} The primary result (${pEq(best.test.p)}) clears even the corrected bar.`, fix: 'Next time, plan the looks with a sequential design.' };
    if (best.test.p < exp.alpha) return { status: 'guilty', evidence, data, detail: `${base} The primary result (${pEq(best.test.p)}) does not clear it.`, fix: 'Pre-register the number of looks and use a sequential boundary, or wait for the planned sample and read once.' };
    return { status: 'not-proven', evidence, data, detail: `${base} The primary result is not significant anyway, but a test stopped because it "looked flat" carries the same bias.`, fix: 'Decide the stopping rule before the test starts.' };
  },
};
