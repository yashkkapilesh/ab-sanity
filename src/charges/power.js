import { powerTwoProp, minimumDetectableLift } from '../stats.js';
import { pct, signedPct } from '../format.js';

/** @type {import('./index.js').Charge} */
export default {
  id: 'power',
  title: 'Underpowered',
  run({ exp, control, best }) {
    const p1 = control.conversions / control.users;
    const mdl = minimumDetectableLift(p1, control.users, best.variant.users, exp.alpha, exp.power);
    const minConv = Math.min(...exp.variants.map((v) => Math.min(v.conversions, v.users - v.conversions)));
    const data = { mdl, minConv, power: /** @type {number|null} */ (null) };
    const canSee = Number.isFinite(mdl) ? `With this sample you could reliably detect a lift of ${signedPct(mdl)} or more.` : 'This sample is too small to reliably detect any plausible lift.';
    if (minConv < 10) {
      return { status: 'guilty', evidence: `${minConv} events in the smallest cell`, data, detail: `Fewer than 10 conversions (or non-conversions) in one arm: the normal approximation behind the z-test does not hold. ${canSee}`, fix: 'Keep the test running until every arm has at least a few hundred conversions.' };
    }
    if (exp.mde === null) {
      return { status: 'not-proven', evidence: `Detects ${Number.isFinite(mdl) ? signedPct(mdl) : 'nothing'} at ${pct(exp.power, 0)} power`, data, detail: `No planned minimum detectable effect was given, so power cannot be judged against the plan. ${canSee}`, fix: 'Write down the smallest lift worth shipping before the test starts and size the sample for it.' };
    }
    const pw = powerTwoProp(p1, p1 * (1 + exp.mde), control.users, best.variant.users, exp.alpha);
    data.power = pw;
    const evidence = `${pct(pw, 0)} power for ${signedPct(exp.mde)} lift`;
    if (pw < exp.power && best.test.p < exp.alpha && best.test.liftLo >= exp.mde) return { status: 'not-guilty', evidence, data, detail: `Power for the planned ${signedPct(exp.mde)} lift was only ${pct(pw, 0)}, but the effect turned out larger: even the low end of its interval (${signedPct(best.test.liftLo)}) clears the planned lift.`, fix: '' };
    if (pw >= exp.power) return { status: 'not-guilty', evidence, data, detail: `Enough users to detect the planned ${signedPct(exp.mde)} lift with ${pct(pw, 0)} probability. ${canSee}`, fix: '' };
    const status = pw < 0.5 ? 'guilty' : 'not-proven';
    return { status, evidence, data, detail: `Only a ${pct(pw, 0)} chance of detecting the planned ${signedPct(exp.mde)} lift (target ${pct(exp.power, 0)}). A flat result means little, and a significant one is likely to overstate the effect. ${canSee}`, fix: 'Run to the sample size the plan requires, or accept that only large effects are visible.' };
  },
};
