// Command-line interface. Node-only.
import { readFileSync, writeFileSync, statSync, mkdirSync } from 'node:fs';
import { dirname, resolve, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyze, normalize, parseExperiment, InputError, VERSION, CHARGES } from '../index.js';
import { parseCounts } from '../input.js';
import { renderTerminal, renderMarkdown, renderHtml, renderCard, badge, badgeEndpoint } from '../render/index.js';
import { detectProvider, describeTarget, commentary, buildPrompt } from './llm.js';
import { serve } from './serve.js';

export const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export const HELP = `ab-sanity ${VERSION}: would your A/B test survive a stats reviewer?

Usage
  ab-sanity <experiment.json|variants.csv> [options]   Review an experiment (use - for stdin)
  ab-sanity --control 50000/2100 --treatment 49800/2240 [options]
                                    Review counts given as users/conversions
  ab-sanity demo                    Keyless demo on the bundled examples
  ab-sanity charges                 List the checks (the charge sheet)
  ab-sanity web [--port 8790]       Serve the static web app on 127.0.0.1

Counts and plan (flags override the file)
  --control <users/conv>            control arm
  --treatment <users/conv>          treatment arm (repeat for A/B/n)
  --split <50/50>                   planned split (default: equal)
  --alpha <0.05>  --power <0.8>     significance level and power target
  --mde <5%>                        smallest relative lift worth shipping
  --planned-sample <n>              total users the plan called for
  --metrics <n>                     metrics looked at, primary included
  --preregistered                   the primary metric was declared in advance
  --looks <n>  --planned-looks <n>  times the result was checked / planned
  --sequential <method>             looks were corrected (e.g. obrien-fleming)
  --days <n>  --planned-days <n>    test duration / planned duration
  --name <text>  --metric <text>    experiment and primary metric names

Output
  -f, --format <fmt>                text (default) | json | md | html | svg
  -o, --out <file>                  write the report to a file
      --out-dir <dir>               write .txt .md .json .html .svg and badge files
      --card <file.svg>             write the 1200x630 share card
      --badge                       print a shields.io badge snippet
      --fail-on <level>             exit 1 on: inconclusive (also don't ship) | dont-ship
      --llm [provider]              add LLM commentary: anthropic | openai | ollama
                                    (sends only the computed summary; never changes the verdict)
      --llm-model <name>            override the provider's default model
      --show-prompt                 print exactly what --llm would send, and exit
      --no-color                    disable colours (NO_COLOR is respected)
  -q, --quiet                       print only "verdict  case  name"
  -h, --help  -v, --version

Exit codes: 0 ok, 1 verdict hit --fail-on, 2 usage or input error
Docs: https://github.com/yashkkapilesh/ab-sanity`;

const VALUE = new Map([
  ['-f', 'format'], ['--format', 'format'], ['-o', 'out'], ['--out', 'out'], ['--out-dir', 'outDir'], ['--card', 'card'],
  ['--fail-on', 'failOn'], ['--llm-model', 'llmModel'], ['--port', 'port'], ['--control', 'control'], ['--split', 'split'],
  ['--alpha', 'alpha'], ['--power', 'power'], ['--mde', 'mde'], ['--planned-sample', 'plannedSample'], ['--metrics', 'metrics'],
  ['--looks', 'looks'], ['--planned-looks', 'plannedLooks'], ['--sequential', 'sequential'], ['--days', 'days'],
  ['--planned-days', 'plannedDays'], ['--name', 'name'], ['--metric', 'metric'],
]);
const BOOL = new Map([
  ['--badge', 'badge'], ['--no-color', 'noColor'], ['-q', 'quiet'], ['--quiet', 'quiet'], ['-h', 'help'], ['--help', 'help'],
  ['-v', 'version'], ['--version', 'version'], ['--preregistered', 'preregistered'], ['--show-prompt', 'showPrompt'],
]);

export class UsageError extends Error {}

/**
 * @param {string[]} argv
 */
export function parseArgs(argv) {
  /** @type {Record<string, any>} */
  const opts = { treatment: [] };
  /** @type {string[]} */
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i];
    let inline;
    if (a.startsWith('--') && a.includes('=')) {
      inline = a.slice(a.indexOf('=') + 1);
      a = a.slice(0, a.indexOf('='));
    }
    if (a === '--treatment') {
      const v = inline ?? argv[++i];
      if (v === undefined) throw new UsageError('--treatment needs a value');
      opts.treatment.push(v);
    } else if (VALUE.has(a)) {
      const v = inline ?? argv[++i];
      if (v === undefined) throw new UsageError(`${a} needs a value`);
      opts[/** @type {string} */ (VALUE.get(a))] = v;
    } else if (BOOL.has(a)) opts[/** @type {string} */ (BOOL.get(a))] = true;
    else if (a === '--llm') {
      const next = inline ?? argv[i + 1];
      if (next !== undefined && ['anthropic', 'openai', 'ollama'].includes(next)) {
        opts.llm = next;
        if (inline === undefined) i++;
      } else opts.llm = true;
    } else if (a.startsWith('-') && a !== '-') throw new UsageError(`Unknown option ${a}. See ab-sanity --help.`);
    else pos.push(a);
  }
  return { opts, pos };
}

/**
 * @typedef {{stdout: (s: string) => void, stderr: (s: string) => void, env: Record<string, string|undefined>, isTTY: boolean, readStdin?: () => Promise<string>}} IO
 */

/**
 * Read a file with a size cap.
 * @param {string} path
 */
export function readText(path) {
  const st = statSync(path);
  if (!st.isFile()) throw new InputError(`${path} is not a file`);
  if (st.size > MAX_FILE_BYTES) throw new InputError(`${path} is larger than 5 MB`);
  return readFileSync(path, 'utf8');
}

/**
 * Merge flags over a raw experiment object.
 * @param {Record<string, any>} raw
 * @param {Record<string, any>} o
 */
export function applyFlags(raw, o) {
  const r = { ...raw };
  if (o.control || o.treatment.length) {
    if (!o.control || !o.treatment.length) throw new UsageError('Give both --control and at least one --treatment');
    r.variants = [{ name: 'Control', ...parseCounts(o.control, '--control') }, ...o.treatment.map((/** @type {string} */ t, /** @type {number} */ i) => ({ name: o.treatment.length > 1 ? `Treatment ${String.fromCharCode(65 + i)}` : 'Treatment', ...parseCounts(t, '--treatment') }))];
  }
  if (o.split) r.planned_split = String(o.split).split(/[/:,]/).map((x) => x.trim());
  const map = { alpha: 'alpha', power: 'power', mde: 'mde', plannedSample: 'planned_sample', metrics: 'metrics_tested', looks: 'interim_looks', plannedLooks: 'planned_looks', sequential: 'sequential', days: 'days', plannedDays: 'planned_days', name: 'name', metric: 'primary_metric' };
  for (const [k, v] of Object.entries(map)) if (o[k] !== undefined) r[v] = o[k];
  if (o.preregistered) r.preregistered = true;
  return r;
}

/**
 * Write all formats for a report into a directory.
 * @param {import('../index.js').Report} r
 * @param {string} dir
 * @param {string} stem
 * @param {string} [comm]
 */
export function writeAll(r, dir, stem, comm) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${stem}.txt`), `${renderTerminal(r)}\n`);
  writeFileSync(join(dir, `${stem}.md`), renderMarkdown(r, { commentary: comm }));
  writeFileSync(join(dir, `${stem}.json`), `${JSON.stringify(toJson(r, comm), null, 2)}\n`);
  writeFileSync(join(dir, `${stem}.html`), renderHtml(r, { commentary: comm }));
  writeFileSync(join(dir, `${stem}.svg`), renderCard(r));
  writeFileSync(join(dir, `${stem}.badge.md`), `${badge(r).markdown}\n`);
  writeFileSync(join(dir, `${stem}.badge.json`), `${JSON.stringify(badgeEndpoint(r))}\n`);
}

/**
 * JSON output (stable key order, rounded floats).
 * @param {import('../index.js').Report} r
 * @param {string} [comm]
 */
export function toJson(r, comm) {
  const round = (/** @type {any} */ v) => JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === 'number' && !Number.isInteger(x) ? Number(x.toPrecision(6)) : x)));
  return round({ ...r, badge: badge(r), commentary: comm ?? null });
}

/**
 * @param {string[]} argv
 * @param {IO} io
 * @returns {Promise<number>}
 */
export async function main(argv, io) {
  let parsed;
  try {
    parsed = parseArgs(argv);
  } catch (e) {
    io.stderr(`ab-sanity: ${/** @type {Error} */ (e).message}`);
    return 2;
  }
  const { opts, pos } = parsed;
  if (opts.help) { io.stdout(HELP); return 0; }
  if (opts.version) { io.stdout(VERSION); return 0; }
  const color = !opts.noColor && !('NO_COLOR' in io.env) && (io.isTTY || Boolean(io.env.FORCE_COLOR && io.env.FORCE_COLOR !== '0')) && !opts.out;
  try {
    if (pos[0] === 'charges') {
      CHARGES.forEach((c, i) => io.stdout(`${String(i + 1).padStart(2)}  ${c.id.padEnd(14)}${c.title}`));
      return 0;
    }
    if (pos[0] === 'web') {
      const port = opts.port ? Number(opts.port) : 8790;
      if (!Number.isInteger(port) || port < 0 || port > 65535) throw new UsageError('--port must be 0-65535');
      const s = await serve(PKG_ROOT, port);
      io.stdout(`ab-sanity web app: ${s.url}  (127.0.0.1 only; Ctrl+C to stop)`);
      return await new Promise(() => {});
    }
    if (pos[0] === 'demo') {
      const file = join(PKG_ROOT, 'examples', 'checkout-peeking.json');
      const r = analyze(parseExperiment(readText(file), file), { file: 'examples/checkout-peeking.json' });
      io.stdout(renderTerminal(r, { color }));
      io.stdout('');
      io.stdout('Other bundled cases:');
      for (const f of ['onboarding-clean.json', 'pricing-srm.json', 'email-subject.csv']) {
        const x = analyze(parseExperiment(readText(join(PKG_ROOT, 'examples', f)), f));
        io.stdout(`  ${x.verdictLabel.padEnd(13)}${f.padEnd(24)}${x.headline}`);
      }
      io.stdout('');
      io.stdout('Try: ab-sanity examples/checkout-peeking.json --out-dir report   (no key, no network)');
      return 0;
    }
    let raw = {};
    let file;
    if (pos.length > 1) throw new UsageError('Review one experiment at a time');
    if (pos[0]) {
      file = pos[0];
      const text = file === '-' ? await (io.readStdin ?? (async () => ''))() : readText(file);
      const exp = parseExperiment(text, file);
      raw = { ...exp, __normalized: true };
    } else if (!opts.control) {
      io.stderr(HELP);
      return 2;
    }
    const merged = /** @type {any} */ (raw).__normalized ? denormalize(/** @type {any} */ (raw)) : raw;
    const exp = normalize(applyFlags(merged, opts));
    const r = analyze(exp, { file: file && file !== '-' ? file : undefined });

    let comm;
    if (opts.showPrompt) { io.stdout(buildPrompt(r)); return 0; }
    if (opts.llm) {
      const provider = detectProvider(io.env, opts.llm);
      if (!provider) throw new UsageError('--llm needs ANTHROPIC_API_KEY, OPENAI_API_KEY or OLLAMA_HOST');
      const t = describeTarget(provider, io.env, opts.llmModel);
      io.stderr(`ab-sanity: sending the computed summary (${buildPrompt(r).length} characters, no raw data) to ${t.host} (${t.model}). Use --show-prompt to see it.`);
      try {
        comm = await commentary(r, { provider, model: opts.llmModel, env: io.env });
      } catch (e) {
        io.stderr(`ab-sanity: LLM commentary skipped: ${/** @type {Error} */ (e).message}`);
      }
    }

    if (opts.outDir) {
      const stem = file && file !== '-' ? basename(file).replace(/\.[^.]+$/, '') : 'experiment';
      writeAll(r, opts.outDir, stem, comm);
      io.stderr(`ab-sanity: wrote ${stem}.{txt,md,json,html,svg} to ${opts.outDir}`);
    }
    if (opts.card) writeFileSync(opts.card, renderCard(r));
    const format = opts.format ?? 'text';
    if (!['text', 'json', 'md', 'markdown', 'html', 'svg'].includes(format)) throw new UsageError(`--format must be text, json, md, html or svg (got ${format})`);
    let out;
    if (opts.quiet) out = `${r.verdict}  ${r.caseNumber}  ${r.experiment.name}`;
    else if (format === 'json') out = JSON.stringify(toJson(r, comm), null, 2);
    else if (format === 'md' || format === 'markdown') out = renderMarkdown(r, { commentary: comm });
    else if (format === 'html') out = renderHtml(r, { commentary: comm });
    else if (format === 'svg') out = renderCard(r);
    else out = renderTerminal(r, { color }) + (comm ? `\n\nReviewer commentary (LLM, optional)\n${comm}` : '');
    if (opts.out) writeFileSync(opts.out, out.endsWith('\n') ? out : `${out}\n`);
    else if (!opts.outDir || opts.format || opts.quiet) io.stdout(out);
    if (opts.badge) io.stdout(badge(r).markdown);

    if (opts.failOn) {
      if (!['inconclusive', 'dont-ship'].includes(opts.failOn)) throw new UsageError('--fail-on must be inconclusive or dont-ship');
      if (r.verdict === 'dont-ship' || (opts.failOn === 'inconclusive' && r.verdict === 'inconclusive')) return 1;
    }
    return 0;
  } catch (e) {
    if (e instanceof UsageError || e instanceof InputError || /** @type {any} */ (e)?.code === 'ENOENT') {
      io.stderr(`ab-sanity: ${/** @type {Error} */ (e).message}`);
      return 2;
    }
    throw e;
  }
}

/**
 * Turn a normalised experiment back into the raw shape so flags can be merged and re-validated.
 * @param {import('../input.js').Experiment} e
 */
export function denormalize(e) {
  return {
    name: e.name, id: e.id, primary_metric: e.metric, hypothesis: e.hypothesis,
    variants: e.variants.map((v) => ({ name: v.name, users: v.users, conversions: v.conversions, planned_share: v.share })),
    alpha: e.alpha, power: e.power, mde: e.mde, planned_sample: e.plannedSample, metrics_tested: e.metricsTested,
    preregistered: e.preregistered, secondary_metrics: e.secondary.map((m) => (m.p === null ? { name: m.name, control: m.control, treatment: m.treatment } : { name: m.name, p: m.p })),
    interim_looks: e.looks, planned_looks: e.plannedLooks, sequential: e.sequential, days: e.days, planned_days: e.plannedDays,
    start: e.start, end: e.end, daily: e.daily, twyman_threshold: e.twymanThreshold,
  };
}
