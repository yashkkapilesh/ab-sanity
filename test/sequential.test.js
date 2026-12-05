// Peeking maths against the published tables (Armitage, McPherson & Rowe 1969; Pocock 1977).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { peekingFalsePositiveRate, pocockBoundary, obrienFlemingSpent, crossingProbability } from '../src/sequential.js';

const close = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test('one look is just alpha', () => {
  close(peekingFalsePositiveRate(1), 0.05, 1e-12);
});

test('repeated looks inflate false positives as in Armitage et al.', () => {
  const table = { 2: 0.083, 3: 0.107, 4: 0.126, 5: 0.142, 10: 0.193, 20: 0.248 };
  for (const [k, v] of Object.entries(table)) close(peekingFalsePositiveRate(Number(k)), v, 0.0015);
});

test('many looks match the long-run values', () => {
  close(peekingFalsePositiveRate(50), 0.32, 0.002);
  close(peekingFalsePositiveRate(100), 0.374, 0.002);
});

test('Pocock boundaries match the published constants', () => {
  const table = { 2: 2.178, 3: 2.289, 4: 2.361, 5: 2.413, 10: 2.555 };
  for (const [k, c] of Object.entries(table)) close(pocockBoundary(Number(k)).c, c, 0.002);
  close(pocockBoundary(5).nominal, 0.0158, 0.0002);
});

test('the Pocock boundary restores the overall alpha', () => {
  const b = pocockBoundary(6);
  close(crossingProbability(6, b.c), 0.05, 1e-4);
});

test("O'Brien-Fleming spending matches the closed form", () => {
  close(obrienFlemingSpent(0.5), 0.005575, 2e-6);
  close(obrienFlemingSpent(1), 0.05, 1e-12);
  assert.equal(obrienFlemingSpent(0), 0);
});
