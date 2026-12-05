// Distributions and tests, implemented from scratch (no dependencies). Browser-safe.
// Accuracy targets: normal CDF and chi-square tail to ~1e-14 relative in the tails we use,
// verified in test/stats.test.js against published reference values.

const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
  1.5056327351493116e-7,
];

/**
 * Natural log of the gamma function (Lanczos approximation, g = 7).
 * @param {number} x x > 0
 * @returns {number}
 */
export function lnGamma(x) {
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lnGamma(1 - x);
  const z = x - 1;
  let a = LANCZOS[0];
  const t = z + 7.5;
  for (let i = 1; i < 9; i++) a += LANCZOS[i] / (z + i);
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
}

/**
 * Regularized incomplete gamma functions P(a, x) and Q(a, x) = 1 - P(a, x).
 * Series for x < a + 1, Lentz continued fraction otherwise (so the small one is accurate).
 * @param {number} a
 * @param {number} x
 * @returns {{p: number, q: number}}
 */
export function gammaInc(a, x) {
  if (!(a > 0) || x < 0 || Number.isNaN(x)) return { p: NaN, q: NaN };
  if (x === 0) return { p: 0, q: 1 };
  if (x === Infinity) return { p: 1, q: 0 };
  const lnPre = -x + a * Math.log(x) - lnGamma(a);
  if (x < a + 1) {
    let ap = a;
    let del = 1 / a;
    let sum = del;
    for (let n = 0; n < 10000; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-16) break;
    }
    const p = Math.min(1, sum * Math.exp(lnPre));
    return { p, q: 1 - p };
  }
  const tiny = 1e-300;
  let b = x + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 10000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-16) break;
  }
  const q = Math.min(1, Math.exp(lnPre) * h);
  return { p: 1 - q, q };
}

/**
 * Complementary error function, via Q(1/2, x^2). Accurate deep into the tail.
 * @param {number} x
 */
export function erfc(x) {
  if (Number.isNaN(x)) return NaN;
  if (x === 0) return 1;
  const q = gammaInc(0.5, x * x).q;
  return x > 0 ? q : 2 - q;
}

/**
 * Standard normal CDF.
 * @param {number} x
 */
export function normCdf(x) {
  return 0.5 * erfc(-x / Math.SQRT2);
}

/**
 * Standard normal upper tail, 1 - CDF, without cancellation.
 * @param {number} x
 */
export function normSf(x) {
  return 0.5 * erfc(x / Math.SQRT2);
}

/**
 * Standard normal density.
 * @param {number} x
 */
export function normPdf(x) {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

/**
 * Inverse standard normal CDF (Acklam's rational approximation plus one Halley step).
 * @param {number} p 0 < p < 1
 */
export function normInv(p) {
  if (!(p > 0 && p < 1)) {
    if (p === 0) return -Infinity;
    if (p === 1) return Infinity;
    return NaN;
  }
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  let x;
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p));
    x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (p <= 1 - lo) {
    const q = p - 0.5;
    const r = q * q;
    x = ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  } else {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  // Halley refinement against the accurate CDF (use the smaller tail to avoid cancellation).
  const e = p < 0.5 ? normCdf(x) - p : 1 - p - normSf(x);
  const u = e * Math.sqrt(2 * Math.PI) * Math.exp((x * x) / 2);
  return x - u / (1 + (x * u) / 2);
}

/**
 * Chi-square upper tail probability P(X >= x) with df degrees of freedom.
 * @param {number} x
 * @param {number} df
 */
export function chi2Sf(x, df) {
  if (x <= 0) return 1;
  return gammaInc(df / 2, x / 2).q;
}

/**
 * Chi-square CDF.
 * @param {number} x
 * @param {number} df
 */
export function chi2Cdf(x, df) {
  if (x <= 0) return 0;
  return gammaInc(df / 2, x / 2).p;
}

/**
 * Chi-square goodness-of-fit test of observed counts against expected shares.
 * @param {number[]} observed
 * @param {number[]} shares expected shares (any positive scale; normalised)
 * @returns {{chi2: number, df: number, p: number, expected: number[]}}
 */
export function chiSquareGof(observed, shares) {
  const n = observed.reduce((a, b) => a + b, 0);
  const s = shares.reduce((a, b) => a + b, 0);
  const expected = shares.map((w) => (n * w) / s);
  let chi2 = 0;
  for (let i = 0; i < observed.length; i++) chi2 += (observed[i] - expected[i]) ** 2 / expected[i];
  const df = observed.length - 1;
  return { chi2, df, p: chi2Sf(chi2, df), expected };
}

/**
 * Two-proportion z-test (pooled standard error for the test, unpooled for the interval)
 * plus a delta-method interval for the relative lift.
 * @param {number} x1 conversions, control
 * @param {number} n1 users, control
 * @param {number} x2 conversions, treatment
 * @param {number} n2 users, treatment
 * @param {number} [alpha]
 */
export function twoPropTest(x1, n1, x2, n2, alpha = 0.05) {
  const p1 = x1 / n1;
  const p2 = x2 / n2;
  const pool = (x1 + x2) / (n1 + n2);
  const se0 = Math.sqrt(pool * (1 - pool) * (1 / n1 + 1 / n2));
  const diff = p2 - p1;
  const z = se0 > 0 ? diff / se0 : 0;
  const p = se0 > 0 ? erfc(Math.abs(z) / Math.SQRT2) : 1;
  const zc = normInv(1 - alpha / 2);
  const se1 = Math.sqrt((p1 * (1 - p1)) / n1 + (p2 * (1 - p2)) / n2);
  const lift = p1 > 0 ? diff / p1 : NaN;
  let liftLo = NaN;
  let liftHi = NaN;
  if (x1 > 0 && x2 > 0) {
    const seLog = Math.sqrt((1 - p1) / x1 + (1 - p2) / x2);
    const lr = Math.log(p2 / p1);
    liftLo = Math.exp(lr - zc * seLog) - 1;
    liftHi = Math.exp(lr + zc * seLog) - 1;
  }
  return { p1, p2, diff, z, p, ciLo: diff - zc * se1, ciHi: diff + zc * se1, lift, liftLo, liftHi, se0, se1 };
}

/**
 * Power of a two-sided two-proportion z-test (normal approximation, no continuity correction).
 * @param {number} p1 baseline rate
 * @param {number} p2 alternative rate
 * @param {number} n1 users, control
 * @param {number} n2 users, treatment
 * @param {number} [alpha]
 */
export function powerTwoProp(p1, p2, n1, n2, alpha = 0.05) {
  const d = Math.abs(p2 - p1);
  if (d === 0) return alpha;
  const pbar = (p1 * n1 + p2 * n2) / (n1 + n2);
  const se0 = Math.sqrt(pbar * (1 - pbar) * (1 / n1 + 1 / n2));
  const se1 = Math.sqrt((p1 * (1 - p1)) / n1 + (p2 * (1 - p2)) / n2);
  const zc = normInv(1 - alpha / 2);
  return normCdf((d - zc * se0) / se1) + normCdf((-d - zc * se0) / se1);
}

/**
 * Users per arm for a two-sided two-proportion test with equal arms (Fleiss, no continuity correction).
 * @param {number} p1 baseline rate
 * @param {number} p2 alternative rate
 * @param {number} [alpha]
 * @param {number} [power]
 */
export function sampleSizePerArm(p1, p2, alpha = 0.05, power = 0.8) {
  const za = normInv(1 - alpha / 2);
  const zb = normInv(power);
  const pbar = (p1 + p2) / 2;
  const num = za * Math.sqrt(2 * pbar * (1 - pbar)) + zb * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2));
  return (num * num) / ((p2 - p1) ** 2);
}

/**
 * Smallest relative lift detectable with the given power at these sample sizes (bisection).
 * @param {number} p1 baseline rate
 * @param {number} n1
 * @param {number} n2
 * @param {number} [alpha]
 * @param {number} [power]
 * @returns {number} relative lift, e.g. 0.05 for +5%
 */
export function minimumDetectableLift(p1, n1, n2, alpha = 0.05, power = 0.8) {
  if (!(p1 > 0 && p1 < 1)) return NaN;
  let lo = 0;
  let hi = Math.min(10, (1 - 1e-9) / p1 - 1);
  if (powerTwoProp(p1, p1 * (1 + hi), n1, n2, alpha) < power) return NaN;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (powerTwoProp(p1, p1 * (1 + mid), n1, n2, alpha) >= power) hi = mid;
    else lo = mid;
  }
  return hi;
}

/**
 * Adjusted p-values, as R's p.adjust: "bonferroni", "holm" (step-down) and "BH" (step-up FDR).
 * @param {number[]} ps
 * @param {'bonferroni'|'holm'|'bh'} method
 * @returns {number[]} adjusted p-values in the original order
 */
export function adjustP(ps, method) {
  const m = ps.length;
  if (method === 'bonferroni') return ps.map((p) => Math.min(1, p * m));
  const order = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const out = new Array(m);
  if (method === 'holm') {
    let run = 0;
    order.forEach(([p, i], k) => {
      run = Math.max(run, Math.min(1, (m - k) * p));
      out[i] = run;
    });
    return out;
  }
  if (method === 'bh') {
    let run = 1;
    for (let k = m - 1; k >= 0; k--) {
      const [p, i] = order[k];
      run = Math.min(run, Math.min(1, (p * m) / (k + 1)));
      out[i] = run;
    }
    return out;
  }
  throw new Error(`Unknown adjustment method ${method}`);
}
