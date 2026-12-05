// Charges, verdicts and input parsing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze, normalize, parseExperiment, check, InputError, CHARGES } from '../src/index.js';

const ex = (f) => readFileSync(new URL(`../examples/${f}`, import.meta.url), 'utf8');
const base = (o = {}) => ({ name: 'T', variants: [{ name: 'A', users: 50000, conversions: 2000 }, { name: 'B', users: 50000, conversions: 2000 }], ...o });
const run = (o) => analyze(normalize(base(o)));
const status = (r, id) => r.counts.find((c) => c.id === id).status;

test('there are eight charges with unique ids', () => {
  assert.equal(CHARGES.length, 8);
  assert.equal(new Set(CHARGES.map((c) => c.id)).size, 8);
});

test('SRM is guilty for a broken split and forces a do-not-ship verdict', () => {
  const r = run({ variants: [{ users: 51320, conversions: 1488 }, { users: 48710, conversions: 1559 }] });
  assert.equal(status(r, 'srm'), 'guilty');
  assert.equal(r.verdict, 'dont-ship');
  assert.match(r.headline, /split is broken/);
});

test('SRM respects an unequal planned split', () => {
  const r = run({ variants: [{ users: 90000, conversions: 900 }, { users: 10000, conversions: 100 }], planned_split: [90, 10] });
  assert.equal(status(r, 'srm'), 'not-guilty');
});

test('a clean, powered, significant win ships', () => {
  const r = check(ex('onboarding-clean.json'));
  assert.equal(r.verdict, 'ship');
  assert.equal(r.guilty, 0);
});

test('the peeked winner is inconclusive with peeking among the charges', () => {
  const r = check(ex('checkout-peeking.json'));
  assert.equal(r.verdict, 'inconclusive');
  for (const id of ['peeking', 'multiplicity', 'early-stop', 'novelty', 'power']) assert.equal(status(r, id), 'guilty', id);
  assert.match(r.headline, /does not survive peeking/);
});

test('a small flat test is inconclusive and says what it could detect', () => {
  const r = check(ex('email-subject.csv'), 'email-subject.csv');
  assert.equal(r.verdict, 'inconclusive');
  assert.match(r.headline, /Too small to tell/);
  assert.equal(r.experiment.variants.length, 3);
});

test('a well-powered flat test is a do-not-ship', () => {
  const r = run({ variants: [{ users: 400000, conversions: 16000 }, { users: 400000, conversions: 16050 }], mde: 0.05 });
  assert.equal(status(r, 'power'), 'not-guilty');
  assert.equal(r.verdict, 'dont-ship');
});

test('a significant drop is a do-not-ship', () => {
  const r = run({ variants: [{ users: 50000, conversions: 2400 }, { users: 50000, conversions: 2000 }], mde: 0.05, days: 14 });
  assert.equal(r.verdict, 'dont-ship');
  assert.match(r.headline, /lowers/);
});

test('peeking with a sequential correction is not guilty', () => {
  const r = run({ variants: [{ users: 50000, conversions: 2000 }, { users: 50000, conversions: 2150 }], interim_looks: 5, sequential: 'obrien-fleming' });
  assert.equal(status(r, 'peeking'), 'not-guilty');
});

test('a result that clears the Pocock bar survives peeking', () => {
  const r = run({ variants: [{ users: 50000, conversions: 2000 }, { users: 50000, conversions: 2400 }], interim_looks: 5 });
  assert.equal(status(r, 'peeking'), 'not-guilty');
});

test('metric fishing: pre-registration protects the primary', () => {
  const v = [{ users: 50000, conversions: 2000 }, { users: 50000, conversions: 2150 }];
  assert.equal(status(run({ variants: v, metrics_tested: 10 }), 'multiplicity'), 'guilty');
  assert.equal(status(run({ variants: v, metrics_tested: 10, preregistered: true }), 'multiplicity'), 'not-guilty');
});

test('secondary metrics given as counts are tested', () => {
  const r = run({ secondary_metrics: [{ name: 'AOV', control: { users: 1000, conversions: 100 }, treatment: { users: 1000, conversions: 150 } }] });
  assert.ok(r.metrics[1].p < 0.01);
});

test('duration: under a week is guilty, whole weeks are fine', () => {
  assert.equal(status(run({ days: 5 }), 'duration'), 'guilty');
  assert.equal(status(run({ days: 10 }), 'duration'), 'not-proven');
  assert.equal(status(run({ days: 14 }), 'duration'), 'not-guilty');
  assert.equal(status(run({}), 'duration'), 'dismissed');
});

test('dates give the duration inclusively', () => {
  assert.equal(normalize(base({ start: '2026-11-02', end: '2026-11-15' })).days, 14);
});

test('early stop is dismissed without a planned sample', () => {
  assert.equal(status(run({}), 'early-stop'), 'dismissed');
});

test("Twyman's law flags implausible lifts but never convicts", () => {
  const r = run({ variants: [{ users: 50000, conversions: 1000 }, { users: 50000, conversions: 1500 }] });
  assert.equal(status(r, 'twyman'), 'not-proven');
});

test('too few conversions convicts the power charge', () => {
  const r = run({ variants: [{ users: 300, conversions: 4 }, { users: 300, conversions: 9 }] });
  assert.equal(status(r, 'power'), 'guilty');
});

test('A/B/n counts the extra arms as comparisons', () => {
  const r = run({ variants: [{ users: 30000, conversions: 1200 }, { users: 30000, conversions: 1260 }, { users: 30000, conversions: 1290 }] });
  assert.equal(r.comparisons.length, 2);
  assert.equal(r.primary.treatment, 'Variant C');
  assert.equal(r.metrics.length, 2);
});

test('analysis is deterministic', () => {
  assert.deepEqual(check(ex('checkout-peeking.json')), check(ex('checkout-peeking.json')));
});

test('case numbers are stable and derived when no id is given', () => {
  const a = run({});
  assert.match(a.caseNumber, /^AB-\d{4}$/);
  assert.equal(a.caseNumber, run({}).caseNumber);
});

test('input validation rejects bad data with plain messages', () => {
  assert.throws(() => normalize({ variants: [{ users: 10, conversions: 1 }] }), InputError);
  assert.throws(() => normalize(base({ variants: [{ users: 10, conversions: 20 }, { users: 10, conversions: 1 }] })), /exceed users/);
  assert.throws(() => normalize(base({ alpha: 'abc' })), /number/);
  assert.throws(() => normalize(base({ planned_split: [50] })), /planned_split/);
  assert.throws(() => parseExperiment('{bad'), /Invalid JSON/);
  assert.throws(() => parseExperiment(''), /empty/);
});

test('rates accept 5, 5% and 0.05', () => {
  for (const v of [5, '5%', 0.05]) assert.equal(normalize(base({ mde: v })).mde, 0.05);
});

test('CSV parsing reads settings comments and quoted names', () => {
  const e = parseExperiment('# alpha: 0.01\nvariant,users,conversions\n"Control, old",100,10\nNew,100,12\n', 'x.csv');
  assert.equal(e.alpha, 0.01);
  assert.equal(e.variants[0].name, 'Control, old');
});

test('control characters are stripped from names', () => {
  const e = normalize(base({ name: 'A\u001b[31mB' }));
  assert.ok(!e.name.includes('\u001b'));
});
