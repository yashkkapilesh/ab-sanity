import { signedPct } from '../format.js';

/** @type {import('./index.js').Charge} */
export default {
  id: 'twyman',
  title: 'Too good to be true',
  run({ exp, best }) {
    const lift = best.test.lift;
    const evidence = `${signedPct(lift)} on ${exp.metric}`;
    const data = { lift, threshold: exp.twymanThreshold };
    if (Number.isFinite(lift) && Math.abs(lift) > exp.twymanThreshold) {
      return { status: 'not-proven', evidence, data, detail: `Twyman's law: a ${signedPct(lift)} change is larger than most real product changes produce (threshold ${signedPct(exp.twymanThreshold, 0)}). Usually it means a logging or targeting bug.`, fix: 'Check the instrumentation and a few raw sessions before celebrating.' };
    }
    return { status: 'not-guilty', evidence, data, detail: 'The size of the effect is plausible.', fix: '' };
  },
};
