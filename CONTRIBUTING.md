# Contributing to ab-sanity

Thanks for helping. ab-sanity is small on purpose: zero runtime dependencies, plain ESM with
JSDoc types, no build step.

## Setup

```bash
git clone https://github.com/yashkkapilesh/ab-sanity && cd ab-sanity
npm test          # node --test, about half a second
npm run lint      # syntax check plus project rules (no HTML-string DOM sinks, no eval)
npm run demo      # keyless demo
npm run web       # the web app on http://127.0.0.1:8790/web/
node scripts/build-examples.js   # regenerate examples/output and web/examples.js
```

Node 20 or newer. The engine in `src/` (outside `src/node/`) must stay browser-safe because the
web app imports it directly.

## Layout

| Path | What |
|---|---|
| `src/stats.js` | Distributions and tests (normal, chi-square, z-test, power, adjustments) |
| `src/sequential.js` | Peeking inflation, Pocock boundaries, O'Brien-Fleming spending |
| `src/input.js` | JSON / CSV / flag parsing and validation |
| `src/charges/` | One module per check (the charge sheet) |
| `src/index.js` | `analyze()`: runs the charges and decides the verdict |
| `src/render/` | Terminal, Markdown, HTML report, SVG card, badge, and the shared slip |
| `src/node/` | CLI, local server, optional LLM client |
| `web/` | Static web app |

## Adding a charge

1. Create `src/charges/my-check.js` exporting `{ id, title, run(ctx) }`. `run` gets the
   normalised experiment, the control, the claimed winner with its z-test, the total users and
   the corrected metric table, and returns
   `{ status: 'guilty'|'not-guilty'|'not-proven'|'dismissed', evidence, detail, fix, data }`.
   Use `dismissed` when the input lacks what the check needs. Keep `evidence` under about 30
   characters so it fits the terminal and the slip.
2. Append it to `CHARGES` in `src/charges/index.js`.
3. Add tests for each status in `test/engine.test.js`. Statistics must be tested against a
   published reference value (R, scipy, a paper's table).
4. If the verdict logic should treat it specially, update `analyze()` in `src/index.js`.
5. Run `node scripts/build-examples.js`, check the outputs, and add a row to the README table.

New input fields go in `normalize()` in `src/input.js`, with validation and a test.

## Recording the demo

`vhs docs/demo.tape` writes `docs/demo.gif` ([vhs](https://github.com/charmbracelet/vhs)).

## Conduct

See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Security issues: [SECURITY.md](SECURITY.md).
