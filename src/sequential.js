// Peeking maths: what repeated looks at a fixed-sample test do to the false-positive rate,
// and what a proper group-sequential design would have required. Browser-safe.
//
// Model: K equally spaced looks at a two-sided z-test under the null. The z-statistic at look i
// is B(t_i)/sqrt(t_i) for a Brownian motion B with t_i = i/K. The probability of ever crossing
// a constant boundary |Z| > c is computed by numerical integration of the density of B over the
// continuation region (Armitage, McPherson & Rowe 1969), on a grid with trapezoid weights.
// Verified against the published Armitage and Pocock tables in test/sequential.test.js.
import { normCdf, normInv, normPdf } from './stats.js';

export const MAX_LOOKS = 100;

/** @type {Map<string, number>} */
const cache = new Map();

/**
 * Probability that a two-sided z-test with constant critical value c crosses at any of
 * k equally spaced looks when the null is true.
 * @param {number} k number of looks (1 to MAX_LOOKS)
 * @param {number} c critical |z|
 * @returns {number}
 */
export function crossingProbability(k, c) {
  const looks = Math.max(1, Math.min(MAX_LOOKS, Math.round(k)));
  const key = `${looks}:${c}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  if (looks === 1) return 2 * normCdf(-c);
  const v = 1 / looks; // variance of each increment
  const sd = Math.sqrt(v);
  const step = sd / (looks > 20 ? 14 : 24);
  /** @param {number} i */
  const grid = (i) => {
    const b = c * Math.sqrt(i * v);
    const n = Math.max(8, Math.ceil((2 * b) / step));
    const h = (2 * b) / n;
    const xs = new Float64Array(n + 1);
    for (let j = 0; j <= n; j++) xs[j] = -b + j * h;
    return { xs, h };
  };
  let { xs, h } = grid(1);
  let f = new Float64Array(xs.length);
  for (let j = 0; j < xs.length; j++) f[j] = normPdf(xs[j] / sd) / sd;
  for (let i = 2; i <= looks; i++) {
    const next = grid(i);
    const g = new Float64Array(next.xs.length);
    const w = h;
    for (let a = 0; a < next.xs.length; a++) {
      const y = next.xs[a];
      let s = 0;
      for (let j = 0; j < xs.length; j++) {
        const d = (y - xs[j]) / sd;
        if (d > 9 || d < -9) continue;
        const term = f[j] * Math.exp(-0.5 * d * d);
        s += j === 0 || j === xs.length - 1 ? term / 2 : term;
      }
      g[a] = (s * w) / (sd * Math.sqrt(2 * Math.PI));
    }
    xs = next.xs;
    h = next.h;
    f = g;
  }
  let stay = 0;
  for (let j = 0; j < xs.length; j++) stay += j === 0 || j === xs.length - 1 ? f[j] / 2 : f[j];
  stay *= h;
  const p = Math.min(1, Math.max(0, 1 - stay));
  cache.set(key, p);
  return p;
}

/**
 * The real two-sided false-positive rate when a fixed-alpha test is checked k times
 * and stopped at the first "significant" look.
 * @param {number} k
 * @param {number} [alpha]
 */
export function peekingFalsePositiveRate(k, alpha = 0.05) {
  return crossingProbability(k, normInv(1 - alpha / 2));
}

/**
 * Pocock's constant nominal significance level per look that keeps the overall two-sided
 * false-positive rate at alpha across k equally spaced looks.
 * @param {number} k
 * @param {number} [alpha]
 * @returns {{c: number, nominal: number}}
 */
export function pocockBoundary(k, alpha = 0.05) {
  const looks = Math.max(1, Math.min(MAX_LOOKS, Math.round(k)));
  // Illinois (modified regula falsi) on log crossing probability: converges in a few evaluations.
  let a = normInv(1 - alpha / 2);
  let b = a + 1.5;
  const f = (/** @type {number} */ c) => Math.log(crossingProbability(looks, c)) - Math.log(alpha);
  let fa = f(a);
  let fb = f(b);
  let side = 0;
  let c = b;
  for (let i = 0; i < 30 && Math.abs(b - a) > 1e-7; i++) {
    c = (a * fb - b * fa) / (fb - fa);
    const fc = f(c);
    if (Math.abs(fc) < 1e-9) break;
    if (fc * fb > 0) {
      b = c;
      fb = fc;
      if (side === -1) fa /= 2;
      side = -1;
    } else {
      a = c;
      fa = fc;
      if (side === 1) fb /= 2;
      side = 1;
    }
  }
  return { c, nominal: 2 * normCdf(-c) };
}

/**
 * Lan-DeMets O'Brien-Fleming-type spending function: cumulative two-sided alpha that may be
 * spent by information fraction t.
 * @param {number} t information fraction, 0 < t <= 1
 * @param {number} [alpha]
 */
export function obrienFlemingSpent(t, alpha = 0.05) {
  if (t <= 0) return 0;
  const z = normInv(1 - alpha / 2);
  return Math.min(alpha, 2 - 2 * normCdf(z / Math.sqrt(Math.min(1, t))));
}
