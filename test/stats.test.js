// Distribution and test functions against published reference values (R, scipy, textbooks).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as s from '../src/stats.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const rel = (a, b, tol, msg) => assert.ok(Math.abs(a - b) / Math.abs(b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('normal CDF matches reference values', () => {
  close(s.normCdf(0), 0.5, 1e-15);
  close(s.normCdf(1.96), 0.9750021048517795, 1e-14);
  close(s.normCdf(-1), 0.15865525393145707, 1e-14);
  rel(s.normCdf(-3), 0.0013498980316301, 1e-12);
});

test('normal tail stays accurate far out (no cancellation)', () => {
  rel(s.normCdf(-8), 6.22096057427178e-16, 1e-9);
  rel(s.normSf(10), 7.619853024160527e-24, 1e-9);
});

test('inverse normal matches reference quantiles', () => {
  close(s.normInv(0.975), 1.959963984540054, 1e-12);
  close(s.normInv(0.8), 0.8416212335729143, 1e-12);
  close(s.normInv(0.5), 0, 1e-15);
  close(s.normInv(1e-10), -6.361340902404056, 1e-9);
  close(s.normInv(0.999), 3.090232306167813, 1e-11);
});

test('inverse normal round-trips the CDF', () => {
  for (const p of [1e-6, 0.01, 0.2, 0.5, 0.77, 0.99, 1 - 1e-6]) close(s.normCdf(s.normInv(p)), p, 1e-13 + p * 1e-12);
});

test('inverse normal handles the ends', () => {
  assert.equal(s.normInv(0), -Infinity);
  assert.equal(s.normInv(1), Infinity);
  assert.ok(Number.isNaN(s.normInv(1.5)));
});

test('log gamma matches known values', () => {
  close(s.lnGamma(0.5), Math.log(Math.sqrt(Math.PI)), 1e-13);
  close(s.lnGamma(10), Math.log(362880), 1e-12);
  close(s.lnGamma(1), 0, 1e-14);
});

test('chi-square tail matches the critical-value tables', () => {
  close(s.chi2Sf(3.841458820694124, 1), 0.05, 1e-13);
  close(s.chi2Sf(5.991464547107979, 2), 0.05, 1e-13);
  close(s.chi2Sf(10.827566170662733, 1), 0.001, 1e-14);
  close(s.chi2Sf(20, 10), 0.02925268807696113, 1e-13);
  close(s.chi2Cdf(1, 3), 0.19874804309879915, 1e-13);
  assert.equal(s.chi2Sf(0, 2), 1);
});

test('chi-square goodness of fit (SRM) against a hand computation', () => {
  const t = s.chiSquareGof([51320, 48710], [50, 50]);
  const e = 50015;
  close(t.chi2, ((51320 - e) ** 2 + (48710 - e) ** 2) / e, 1e-9);
  assert.equal(t.df, 1);
  assert.ok(t.p < 1e-15);
});

test('two-proportion z-test equals R prop.test without continuity correction', () => {
  // prop.test(c(200,250), c(1000,1000), correct=FALSE): X-squared = 7.1685, p-value = 0.00742
  const t = s.twoPropTest(200, 1000, 250, 1000);
  close(t.z ** 2, 7.168458781362, 1e-9);
  close(t.p, 0.007419649, 1e-8);
  close(t.lift, 0.25, 1e-12);
  assert.ok(t.ciLo > 0 && t.ciHi > t.ciLo);
});

test('lift interval contains the lift and is asymmetric (log scale)', () => {
  const t = s.twoPropTest(400, 10000, 460, 10000);
  assert.ok(t.liftLo < t.lift && t.lift < t.liftHi);
  assert.ok(t.liftHi - t.lift > t.lift - t.liftLo);
});

test('sample size matches R power.prop.test', () => {
  // power.prop.test(p1=.10, p2=.12, power=.8): n = 3840.847
  close(s.sampleSizePerArm(0.1, 0.12), 3840.847, 0.01);
  close(s.powerTwoProp(0.1, 0.12, 3840.847, 3840.847), 0.8, 2e-4);
});

test('power equals alpha with no effect and grows with n', () => {
  close(s.powerTwoProp(0.1, 0.1, 1000, 1000), 0.05, 1e-12);
  assert.ok(s.powerTwoProp(0.1, 0.11, 20000, 20000) > s.powerTwoProp(0.1, 0.11, 5000, 5000));
});

test('minimum detectable lift inverts the power function', () => {
  const m = s.minimumDetectableLift(0.1, 3841, 3841);
  close(m, 0.2, 1e-3);
});

test('p-value adjustments match R p.adjust', () => {
  const p = [0.01, 0.02, 0.03, 0.04, 0.05];
  assert.deepEqual(s.adjustP(p, 'bonferroni').map((x) => +x.toFixed(10)), [0.05, 0.1, 0.15, 0.2, 0.25]);
  assert.deepEqual(s.adjustP(p, 'holm').map((x) => +x.toFixed(10)), [0.05, 0.08, 0.09, 0.09, 0.09]);
  assert.deepEqual(s.adjustP(p, 'bh').map((x) => +x.toFixed(10)), [0.05, 0.05, 0.05, 0.05, 0.05]);
  // p.adjust(c(0.01,0.04,0.03,0.005), "BH") = 0.02 0.04 0.04 0.02
  assert.deepEqual(s.adjustP([0.01, 0.04, 0.03, 0.005], 'bh').map((x) => +x.toFixed(10)), [0.02, 0.04, 0.04, 0.02]);
});

test('adjustments keep the input order and cap at 1', () => {
  const a = s.adjustP([0.9, 0.001, 0.5], 'holm');
  close(a[1], 0.003, 1e-12);
  assert.equal(a[0], 1);
  assert.throws(() => s.adjustP([0.1], /** @type {any} */ ('nope')));
});
