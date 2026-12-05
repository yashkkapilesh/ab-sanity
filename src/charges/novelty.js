import { twoPropTest } from '../stats.js';
import { signedPct } from '../format.js';

/**
 * Pool a run of days.
 * @param {import('../input.js').Day[]} days
 */
function pool(days) {
  const s = { cu: 0, cx: 0, tu: 0, tx: 0 };
  for (const d of days) { s.cu += d.control.users; s.cx += d.control.conversions; s.tu += d.treatment.users; s.tx += d.treatment.conversions; }
  return s;
}

/** @type {import('./index.js').Charge} */
export default {
  id: 'novelty',
  title: 'Novelty effect',
  run({ exp }) {
    if (exp.daily.length < 4) return { status: 'dismissed', evidence: 'No daily data', data: {}, detail: 'Add daily counts to check whether the lift fades over time.', fix: '' };
    const half = Math.floor(exp.daily.length / 2);
    const a = pool(exp.daily.slice(0, half));
    const b = pool(exp.daily.slice(exp.daily.length - half));
    const first = twoPropTest(a.cx, a.cu, a.tx, a.tu, exp.alpha);
    const second = twoPropTest(b.cx, b.cu, b.tx, b.tu, exp.alpha);
    const series = exp.daily.map((d) => {
      const pc = d.control.conversions / d.control.users;
      const pt = d.treatment.conversions / d.treatment.users;
      return { day: d.day, lift: pc > 0 ? pt / pc - 1 : 0 };
    });
    const data = { firstLift: first.lift, secondLift: second.lift, secondLo: second.liftLo, secondHi: second.liftHi, series };
    const evidence = `${signedPct(first.lift)} early, ${signedPct(second.lift)} late`;
    const fading = Math.abs(first.lift) > 0 && Math.sign(second.lift) === Math.sign(first.lift) ? Math.abs(second.lift) < Math.abs(first.lift) / 2 : Math.abs(first.lift) > 0.01;
    if (first.p < exp.alpha && fading && second.liftLo <= 0 && second.liftHi >= 0) {
      return { status: 'guilty', evidence, data, detail: `The lift was ${signedPct(first.lift)} in the first ${half} days and ${signedPct(second.lift)} in the last ${half} (interval ${signedPct(second.liftLo)} to ${signedPct(second.liftHi)}). Users reacted to something new; the lasting effect may be near zero.`, fix: 'Keep running until the daily lift settles, or compare new and returning users separately.' };
    }
    if (fading && Math.abs(first.lift) > 0.02) return { status: 'not-proven', evidence, data, detail: `The lift shrank from ${signedPct(first.lift)} to ${signedPct(second.lift)} between the two halves.`, fix: 'Watch the daily lift for another week.' };
    return { status: 'not-guilty', evidence, data, detail: 'The lift holds between the first and second half of the test.', fix: '' };
  },
};
