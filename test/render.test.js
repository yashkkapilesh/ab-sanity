// Renderers: escaping, CSP, card geometry and text fitting.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, normalize, analyze } from '../src/index.js';
import { renderHtml, renderCard, renderTerminal, renderMarkdown, badge } from '../src/render/index.js';
import { textWidth, fitText, ellipsize } from '../src/render/theme.js';
import { h, toHtml } from '../src/render/tree.js';
import { pval, signedPct, int } from '../src/format.js';

const r = check(readFileSync(new URL('../examples/checkout-peeking.json', import.meta.url), 'utf8'));
const evil = analyze(normalize({ name: '<script>alert(1)</script> & "x"', primary_metric: '<img src=x onerror=1>', variants: [{ name: '<b>A</b>', users: 1000, conversions: 50 }, { name: 'B|`*', users: 1000, conversions: 60 }] }));

test('HTML report has a strict CSP and no scripts', () => {
  const html = renderHtml(r);
  assert.match(html, /default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:/);
  assert.ok(!/<script/i.test(html));
  assert.ok(!/https?:\/\/(?!img\.shields\.io|github\.com|www\.w3\.org)/.test(html.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '')));
});

test('HTML and SVG escape user text', () => {
  for (const out of [renderHtml(evil), renderCard(evil)]) {
    assert.ok(!out.includes('<script>alert'));
    assert.ok(!out.includes('<img src=x'));
    assert.ok(!out.includes('<b>A</b>'));
  }
});

test('the report shows the finding, slip and stamp', () => {
  const html = renderHtml(r);
  assert.ok(html.includes('The +6.0% lift does not survive peeking'));
  assert.ok(html.includes('Case No. EXP-0142'));
  assert.match(html, /class="stamp inconclusive"/);
});

test('the card renders at full size with an embedded font', () => {
  const svg = renderCard(r);
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="1200" height="630" viewBox="0 0 1200 630"/);
  assert.match(svg, /@font-face/);
  assert.ok(!/<image|href=/.test(svg));
});

test('card headline stays inside its column', () => {
  const long = analyze(normalize({ name: 'x'.repeat(200), variants: [{ users: 1000, conversions: 50 }, { users: 1000, conversions: 60 }] }));
  const svg = renderCard(long);
  assert.ok(svg.includes('…'));
});

test('text fitting shrinks then truncates', () => {
  const f = fitText('Short', { maxWidth: 500, maxSize: 54, minSize: 36, maxLines: 2 });
  assert.equal(f.size, 54);
  const g = fitText('word '.repeat(80), { maxWidth: 300, maxSize: 54, minSize: 36, maxLines: 2 });
  assert.equal(g.truncated, true);
  assert.ok(g.lines.every((l) => textWidth(l, g.size, 800) <= 300.5));
  assert.ok(textWidth(ellipsize('abcdefghijklmnop', 60, 20), 20) <= 60);
});

test('terminal output fits 80 columns and strips escape codes', () => {
  for (const out of [renderTerminal(r), renderTerminal(evil)]) for (const line of out.split('\n')) assert.ok(line.length <= 80, line);
  assert.ok(!renderTerminal(analyze(normalize({ name: 'x\u001b[2J', variants: [{ users: 10, conversions: 1 }, { users: 10, conversions: 2 }] }))).includes('\u001b'));
});

test('terminal colour is opt-in', () => {
  assert.ok(!renderTerminal(r).includes('\u001b['));
  assert.ok(renderTerminal(r, { color: true }).includes('\u001b['));
});

test('markdown escapes HTML and table syntax', () => {
  const md = renderMarkdown(evil);
  assert.ok(!md.includes('<script>'));
  assert.ok(md.includes('B\\|\\`\\*'));
});

test('badge colour follows the verdict', () => {
  assert.equal(badge(r).color, 'orange');
  assert.match(badge(r).url, /^https:\/\/img\.shields\.io\/badge\/A%2FB%20review-inconclusive/);
});

test('element tree escapes attributes and text', () => {
  assert.equal(toHtml(h('a', { title: '"><x' }, '<y>')), '<a title="&quot;&gt;&lt;x">&lt;y&gt;</a>');
});

test('number formats', () => {
  assert.equal(pval(0.00001), '< 0.0001');
  assert.equal(pval(0.0372), '0.037');
  assert.equal(pval(0.41), '0.41');
  assert.equal(signedPct(-0.021), '−2.1%');
  assert.equal(int(1234567), '1,234,567');
});
