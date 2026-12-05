// The charge sheet. Each charge is one check a stats reviewer would make. Add a charge by writing
// a module like the ones below and appending it to CHARGES (see CONTRIBUTING.md).
import srm from './srm.js';
import power from './power.js';
import peeking from './peeking.js';
import multiplicity from './multiplicity.js';
import earlyStop from './early-stop.js';
import duration from './duration.js';
import novelty from './novelty.js';
import twyman from './twyman.js';

/**
 * @typedef {'guilty'|'not-guilty'|'not-proven'|'dismissed'} Status
 * @typedef {{status: Status, evidence: string, detail: string, fix: string, data: Record<string, any>}} Finding
 * @typedef {{
 *   exp: import('../input.js').Experiment,
 *   control: import('../input.js').Variant,
 *   best: {variant: import('../input.js').Variant, test: ReturnType<typeof import('../stats.js').twoPropTest>},
 *   total: number,
 *   metricTable: {name: string, p: number, holm: number, bonferroni: number, bh: number, listed: boolean}[],
 * }} Context
 * @typedef {{id: string, title: string, run: (ctx: Context) => Finding}} Charge
 */

/** @type {Charge[]} */
export const CHARGES = [srm, power, peeking, multiplicity, earlyStop, duration, novelty, twyman];
