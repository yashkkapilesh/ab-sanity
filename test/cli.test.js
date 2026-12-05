// CLI behaviour, exit codes, outputs and the local server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { main, parseArgs } from '../src/node/cli.js';
import { createWebServer } from '../src/node/serve.js';
import { buildPrompt, commentary } from '../src/node/llm.js';
import { check } from '../src/index.js';

async function cli(args, env = {}) {
  const out = [];
  const err = [];
  const code = await main(args, { stdout: (s) => out.push(s), stderr: (s) => err.push(s), env: { NO_COLOR: '1', ...env }, isTTY: false });
  return { code, out: out.join('\n'), err: err.join('\n') };
}

test('help and version', async () => {
  assert.match((await cli(['--help'])).out, /would your A\/B test survive/);
  assert.equal((await cli(['-v'])).out, '0.1.0');
});

test('demo runs keyless', async () => {
  const r = await cli(['demo']);
  assert.equal(r.code, 0);
  assert.match(r.out, /does not survive peeking/);
});

test('counts from flags', async () => {
  const r = await cli(['--control', '50000/2000', '--treatment', '50000/2300', '--mde', '5%', '--days', '14', '-q']);
  assert.equal(r.code, 0);
  assert.match(r.out, /^ship/);
});

test('--fail-on gates CI', async () => {
  assert.equal((await cli(['examples/checkout-peeking.json', '--fail-on', 'inconclusive', '-q'])).code, 1);
  assert.equal((await cli(['examples/checkout-peeking.json', '--fail-on', 'dont-ship', '-q'])).code, 0);
  assert.equal((await cli(['examples/pricing-srm.json', '--fail-on', 'dont-ship', '-q'])).code, 1);
});

test('flags override the file', async () => {
  const r = await cli(['examples/checkout-peeking.json', '--looks', '1', '-f', 'json']);
  assert.equal(JSON.parse(r.out).counts.find((c) => c.id === 'peeking').status, 'not-guilty');
});

test('usage and input errors exit 2', async () => {
  assert.equal((await cli(['--bogus'])).code, 2);
  assert.equal((await cli(['missing.json'])).code, 2);
  assert.equal((await cli(['--control', '1/2'])).code, 2);
  assert.equal((await cli(['--control', 'abc', '--treatment', '1/1'])).code, 2);
});

test('--out-dir writes every format', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'abs-'));
  const r = await cli(['examples/onboarding-clean.json', '--out-dir', dir]);
  assert.equal(r.code, 0);
  for (const ext of ['txt', 'md', 'json', 'html', 'svg', 'badge.md', 'badge.json']) assert.ok(existsSync(join(dir, `onboarding-clean.${ext}`)), ext);
  assert.match(readFileSync(join(dir, 'onboarding-clean.svg'), 'utf8'), /width="1200"/);
});

test('parseArgs collects repeated treatments and --llm provider', () => {
  const { opts } = parseArgs(['--treatment', '1/1', '--treatment', '2/1', '--llm', 'ollama']);
  assert.deepEqual(opts.treatment, ['1/1', '2/1']);
  assert.equal(opts.llm, 'ollama');
});

test('the LLM prompt carries only the computed summary', () => {
  const r = check(readFileSync('examples/checkout-peeking.json', 'utf8'));
  const p = buildPrompt(r);
  assert.match(p, /Verdict: Inconclusive/);
  assert.ok(!p.includes('2026-11-03'), 'daily rows are not sent');
});

test('LLM commentary uses a recorded response, never the network', async () => {
  const r = check(readFileSync('examples/checkout-peeking.json', 'utf8'));
  let seen;
  const fetchImpl = async (url, init) => { seen = { url: String(url), body: JSON.parse(init.body) }; return { ok: true, json: async () => ({ content: [{ type: 'text', text: 'Wait for the full sample.' }] }) }; };
  const text = await commentary(r, { provider: 'anthropic', env: { ANTHROPIC_API_KEY: 'test' }, fetchImpl: /** @type {any} */ (fetchImpl) });
  assert.equal(text, 'Wait for the full sample.');
  assert.match(seen.url, /^https:\/\/api\.anthropic\.com/);
});

test('--llm without a key is a usage error', async () => {
  assert.equal((await cli(['examples/checkout-peeking.json', '--llm'])).code, 2);
});

test('web server serves the app and refuses traversal', async () => {
  const srv = createWebServer(process.cwd());
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const port = /** @type {any} */ (srv.address()).port;
  try {
    const ok = await fetch(`http://127.0.0.1:${port}/web/`);
    assert.equal(ok.status, 200);
    assert.match(ok.headers.get('content-security-policy') ?? '', /default-src 'self'/);
    assert.equal((await fetch(`http://127.0.0.1:${port}/web/..%2Fpackage.json`)).status, 404);
    assert.equal((await fetch(`http://127.0.0.1:${port}/package.json`)).status, 404);
  } finally {
    srv.close();
  }
});
