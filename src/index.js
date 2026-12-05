// ab-sanity engine: would your A/B test survive a stats reviewer? Pure, deterministic, browser-safe.
import { twoPropTest, adjustP } from './stats.js';
import { CHARGES } from './charges/index.js';
import { parseExperiment, normalize, InputError } from './input.js';
import { int, pct, pEq, signedPct } from './format.js';

export const VERSION = '0.1.0';
export { CHARGES, parseExperiment, normalize, InputError };

/**
 * @typedef {'ship'|'dont-ship'|'inconclusive'} Verdict
 * @typedef {import('./charges/index.js').Finding & {id: string, title: string, count: number}} Count
 * @typedef {ReturnType<typeof analyze>} Report
 */

export const VERDICT_LABEL = { ship: 'Ship', 'dont-ship': "Don't ship", inconclusive: 'Inconclusive' };
export const STATUS_LABEL = { guilty: 'Guilty', 'not-guilty': 'Not guilty', 'not-proven': 'Not proven', dismissed: 'No evidence' };

/**
 * Deterministic case number from the experiment: its id, or a short hash of the counts.
 * @param {import('./input.js').Experiment} exp
 */
export function caseNumber(exp) {
  if (exp.id) return exp.id;
  let h = 2166136261;
  const s = `${exp.name}|${exp.variants.map((v) => `${v.users}/${v.conversions}`).join('|')}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return `AB-${String(h % 10000).padStart(4, '0')}`;
}

/**
 * Analyse an experiment and return the full report object.
 * @param {import('./input.js').Experiment} exp
 * @param {{file?: string}} [opts]
 */
export function analyze(exp, opts = {}) {
  const [control, ...treatments] = exp.variants;
  const total = exp.variants.reduce((a, v) => a + v.users, 0);
  const comparisons = treatments.map((variant) => ({ variant, test: twoPropTest(control.conversions, control.users, variant.conversions, variant.users, exp.alpha) }));
  // With several treatments, the claimed winner is the one with the smallest p-value; the others count as extra comparisons.
  const best = [...comparisons].sort((a, b) => a.test.p - b.test.p)[0];
  const extraArms = comparisons.length - 1;

  const listed = [
    { name: exp.metric, p: best.test.p, listed: true },
    ...comparisons.filter((c) => c !== best).map((c) => ({ name: `${exp.metric} (${c.variant.name})`, p: c.test.p, listed: true })),
    ...exp.secondary.map((m) => ({ name: m.name, p: m.p ?? twoPropTest(/** @type {any} */ (m.control).conversions, /** @type {any} */ (m.control).users, /** @type {any} */ (m.treatment).conversions, /** @type {any} */ (m.treatment).users, exp.alpha).p, listed: true })),
  ];
  const familySize = Math.max(exp.metricsTested + extraArms, listed.length);
  const ps = [...listed.map((r) => r.p), ...Array(familySize - listed.length).fill(1)];
  const holm = adjustP(ps, 'holm');
  const bonf = adjustP(ps, 'bonferroni');
  const bh = adjustP(ps, 'bh');
  const metricTable = listed.map((r, i) => ({ ...r, holm: holm[i], bonferroni: bonf[i], bh: bh[i] }));
  const ctxExp = { ...exp, metricsTested: familySize };

  /** @type {Count[]} */
  const counts = CHARGES.map((c, i) => ({ id: c.id, title: c.title, count: i + 1, ...c.run({ exp: ctxExp, control, best, total, metricTable }) }));
  const guilty = counts.filter((c) => c.status === 'guilty');
  const of = (/** @type {string} */ id) => /** @type {Count} */ (counts.find((c) => c.id === id));

  const sig = best.test.p < exp.alpha;
  const up = best.test.diff > 0;
  const powered = of('power').status === 'not-guilty';
  /** @type {Verdict} */
  let verdict;
  /** @type {string[]} */
  const reasons = [];
  let headline;
  const liftTxt = signedPct(best.test.lift);
  if (of('srm').status === 'guilty') {
    verdict = 'dont-ship';
    headline = `Don't trust this test: the traffic split is broken`;
    reasons.push(`Sample ratio mismatch (${of('srm').evidence}). Assignment or logging is broken, so the ${liftTxt} lift cannot be trusted either way.`);
  } else if (sig && !up && !guilty.some((g) => ['multiplicity', 'peeking'].includes(g.id))) {
    verdict = 'dont-ship';
    headline = `Don't ship: ${best.variant.name} lowers ${exp.metric} by ${signedPct(best.test.lift).replace(/^−/, '')}`;
    reasons.push(`${best.variant.name} converted worse than ${control.name} (${liftTxt}, ${pEq(best.test.p)}).`);
  } else if (sig && up && guilty.length === 0) {
    verdict = 'ship';
    headline = `Ship it: the ${liftTxt} lift holds up under review`;
    reasons.push(`${best.variant.name} beat ${control.name} by ${liftTxt} (${pEq(best.test.p)}), and none of the ${counts.length} charges stand.`);
  } else if (sig) {
    verdict = 'inconclusive';
    const order = ['peeking', 'multiplicity', 'novelty', 'early-stop', 'power', 'duration'];
    const first = [...guilty].sort((a, b) => (order.indexOf(a.id) + 99) % 99 - (order.indexOf(b.id) + 99) % 99)[0];
    const why = { peeking: 'peeking', multiplicity: 'metric fishing', 'early-stop': 'an early stop', duration: 'a short run', novelty: 'a fading novelty effect', power: 'an underpowered test' }[first.id] ?? first.title.toLowerCase();
    headline = `The ${liftTxt} lift does not survive ${why}`;
    reasons.push(`The raw result looks significant (${liftTxt}, ${pEq(best.test.p)}), but ${guilty.length} of ${counts.length} charges stand against it.`);
  } else if (powered) {
    verdict = 'dont-ship';
    headline = `Don't ship: no ${signedPct(/** @type {number} */ (exp.mde))} lift to be found`;
    reasons.push(`The test had enough users to detect a ${signedPct(/** @type {number} */ (exp.mde))} lift and found ${liftTxt} (${pEq(best.test.p)}). The change does not move ${exp.metric} by the amount that was worth shipping.`);
  } else {
    verdict = 'inconclusive';
    const mdl = of('power').data.mdl;
    headline = Number.isFinite(mdl) ? `Too small to tell: this test could only see a ${signedPct(mdl, 0)} lift` : 'Too small to tell anything yet';
    reasons.push(`${liftTxt} with ${pEq(best.test.p)}: not significant, and the test was too small to rule out a worthwhile effect.`);
  }
  for (const g of guilty) if (!(verdict === 'dont-ship' && g.id === 'srm')) reasons.push(`${g.title}: ${g.evidence}.`);
  if (of('twyman').status === 'not-proven') reasons.push(`Too good to be true: ${of('twyman').evidence}. Verify the logging.`);

  const fixes = counts.filter((c) => c.fix && c.status !== 'not-guilty').map((c) => c.fix);
  const context = `${best.variant.name} converted ${pct(best.test.p2, 2)} against ${pct(best.test.p1, 2)} for ${control.name} (${liftTxt}, ${pEq(best.test.p)}) across ${int(total)} users${exp.days ? ` in ${exp.days} days` : ''}. ${guilty.length === 0 ? 'No charges stand.' : `${guilty.length} of ${counts.length} charges stand.`}`;

  return {
    tool: 'ab-sanity',
    version: VERSION,
    file: opts.file ?? null,
    caseNumber: caseNumber(exp),
    experiment: exp,
    verdict,
    verdictLabel: VERDICT_LABEL[verdict],
    headline,
    context,
    reasons,
    fixes,
    primary: { control: control.name, treatment: best.variant.name, ...best.test },
    comparisons: comparisons.map((c) => ({ variant: c.variant.name, ...c.test })),
    total,
    metrics: metricTable,
    counts,
    guilty: guilty.length,
  };
}

/**
 * Parse text (JSON or CSV) and analyse it.
 * @param {string} text
 * @param {string} [file]
 */
export function check(text, file) {
  return analyze(parseExperiment(text, file), { file });
}
