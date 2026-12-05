import { int, pct } from '../format.js';

/** @type {import('./index.js').Charge} */
export default {
  id: 'early-stop',
  title: 'Stopped before planned sample',
  run({ exp, best, total }) {
    if (exp.plannedSample === null) return { status: 'dismissed', evidence: 'No planned sample given', data: {}, detail: 'Add planned_sample to check whether the test ran to plan.', fix: '' };
    const share = total / exp.plannedSample;
    const data = { share, plannedSample: exp.plannedSample };
    const evidence = `${int(total)} of ${int(exp.plannedSample)} users (${pct(share, 0)})`;
    if (share >= 0.98) return { status: 'not-guilty', evidence, data, detail: 'The test reached its planned sample.', fix: '' };
    if (best.test.p < exp.alpha) return { status: 'guilty', evidence, data, detail: `Stopped at ${pct(share, 0)} of the planned sample with a significant result. Early stops on a good-looking day systematically overstate the effect.`, fix: `Run to ${int(exp.plannedSample)} users, or plan early stopping with a sequential boundary.` };
    return { status: 'not-proven', evidence, data, detail: `Only ${pct(share, 0)} of the planned sample so far; a flat result here is not yet evidence of no effect.`, fix: `Keep it running to ${int(exp.plannedSample)} users.` };
  },
};
