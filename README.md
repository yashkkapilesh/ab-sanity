# ab-sanity

ab-sanity checks an A/B test result the way a stats reviewer would, and tells you whether to
ship. It is for PMs, growth teams and analysts who read experiment dashboards and want to know
if the win is real before they announce it.

[![CI](https://github.com/yashkkapilesh/ab-sanity/actions/workflows/ci.yml/badge.svg)](https://github.com/yashkkapilesh/ab-sanity/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
[![A/B review: inconclusive, 5 of 8 charges](https://img.shields.io/badge/A%2FB%20review-inconclusive%2C%205%20of%208%20charges-orange)](https://github.com/yashkkapilesh/ab-sanity)

![Share card: the +6.0% lift does not survive peeking, with the verdict slip stamped inconclusive](examples/output/checkout-peeking.svg)

![The HTML report: the finding, the key figures and the verdict slip with eight charges](docs/report.png)

## What's New

- **v0.1.0 (2026-12-05)**: first release. CLI, web app, HTML report, SVG share card, badge,
  GitHub Action, Agent Skill, optional BYOK commentary. See the [CHANGELOG](CHANGELOG.md).

## Why

A dashboard says "+6% conversion, p = 0.04, ship it". A reviewer then asks the awkward
questions: did the traffic split come out as planned? How many times did you look? How many
metrics did you check before this one turned green? Did you stop early? Does the lift last?

ab-sanity asks all of them, from the counts and the plan, and returns a court verdict slip:
each check is a charge, marked guilty, not guilty or not proven, and the verdict is stamped at
the foot: **ship**, **don't ship** or **inconclusive**, with the reasons and what would make it pass.

## Quickstart

```bash
npx ab-sanity demo                                   # keyless demo on the bundled examples
npx ab-sanity --control 50000/2000 --treatment 50000/2300 --mde 5% --days 14
npx ab-sanity experiment.json --out-dir report       # HTML, Markdown, JSON, SVG card, badge
npx ab-sanity web                                    # the web app on http://127.0.0.1:8790/web/
```

From source:

```bash
git clone https://github.com/yashkkapilesh/ab-sanity && cd ab-sanity
node bin/ab-sanity.js demo          # Node 20+, zero dependencies, nothing to install
npm test
```

## Sample output

Real output of `ab-sanity examples/checkout-peeking.json` (excerpt; full run in
[examples/output/checkout-peeking.txt](examples/output/checkout-peeking.txt)):

```text
ab-sanity  Case EXP-0142  examples/checkout-peeking.json

The +6.0% lift does not survive peeking
One page converted 4.37% against 4.12% for Control (+6.0%, p = 0.036) across
116,983 users in 9 days. 5 of 8 charges stand.

  Lift      +6.0%  (95% interval +0.4% to +11.9%)
  p-value   0.036  (before any correction)
  Users     116,983 over 9 days
  Charges   5 of 8 stand

  No. Charge                         Evidence                        Finding
  1   Sample ratio mismatch          Chi-square 0.00, p = 0.95       not guilty
  2   Underpowered                   42% power for +5.0% lift        guilty
  3   Peeking without correction     9 looks: 19% false positives    guilty
  4   Metric fishing                 7 metrics, Holm p = 0.21        guilty
  5   Stopped before planned sample  116,983 of 305,000 users (38%)  guilty
  6   Shorter than a weekly cycle    9 days of 21 planned            not proven
  7   Novelty effect                 +11.2% early, +0.6% late        guilty
  8   Too good to be true            +6.0% on checkout conversion    not guilty

Verdict  inconclusive
  1. The raw result looks significant (+6.0%, p = 0.036), but 5 of 8 charges
     stand against it.
  2. Underpowered: 42% power for +5.0% lift.
  3. Peeking without correction: 9 looks: 19% false positives.
  4. Metric fishing: 7 metrics, Holm p = 0.21.
  5. Stopped before planned sample: 116,983 of 305,000 users (38%).
  6. Novelty effect: +11.2% early, +0.6% late.
```

The other bundled cases: a [clean win](examples/output/onboarding-clean.html) (ship), a
[broken traffic split](examples/output/pricing-srm.html) (don't ship) and an
[email test too small to tell](examples/output/email-subject.html) (inconclusive, three
variants, from CSV). Each has the HTML report, [Markdown](examples/output/checkout-peeking.md),
[JSON](examples/output/checkout-peeking.json), SVG card and badge.

## The web app

![The web app: the case form on the left, the live verdict slip on the right](docs/web-app.png)

`ab-sanity web` serves a static page on 127.0.0.1 that runs the same engine in your browser.
It opens with an example loaded; edit any count and the slip updates as you type. Open or drop
a JSON or CSV file, then download the HTML report, the share card (SVG or PNG), JSON or the
badge. Nothing is uploaded.

## Input

Flags for quick checks, or a file. JSON carries everything:

```json
{
  "id": "EXP-0142",
  "name": "One-page checkout",
  "primary_metric": "checkout conversion",
  "variants": [
    { "name": "Control", "users": 58503, "conversions": 2412 },
    { "name": "One page", "users": 58480, "conversions": 2556 }
  ],
  "planned_split": [50, 50],
  "alpha": 0.05, "power": 0.8, "mde": 0.05,
  "planned_sample": 305000, "planned_days": 21,
  "start": "2026-11-02", "end": "2026-11-10",
  "interim_looks": 9, "planned_looks": 1, "sequential": null,
  "metrics_tested": 7, "preregistered": false,
  "secondary_metrics": [{ "name": "Payment errors", "p": 0.012 }],
  "daily": [{ "date": "2026-11-02", "control": { "users": 6470, "conversions": 272 }, "treatment": { "users": 6746, "conversions": 323 } }]
}
```

Only `variants` is required (control first; two or more arms). Rates accept `0.05`, `5` or
`"5%"`. Secondary metrics can be p-values or counts. A CSV has one row per variant
(`variant,users,conversions[,planned_share]`) with optional `# key: value` settings lines; see
[examples/email-subject.csv](examples/email-subject.csv). Flags override the file.

## How the checks work

All arithmetic, no model. The distributions are implemented from scratch and tested against
published values (R's `prop.test`, `power.prop.test` and `p.adjust`, chi-square tables,
Armitage et al. 1969, Pocock 1977).

| No. | Charge | Guilty when | Not proven when |
|---:|---|---|---|
| 1 | Sample ratio mismatch | Chi-square goodness of fit against the planned split gives p < 0.001 | |
| 2 | Underpowered | Power for the planned MDE is under 50%, or an arm has fewer than 10 conversions | Power 50% to target, or no MDE given (reports the smallest detectable lift) |
| 3 | Peeking without correction | More looks than planned, no sequential method, and p sits between the Pocock bar and alpha | Extra looks but the result is not significant anyway |
| 4 | Metric fishing | Primary not pre-registered and it fails Holm correction across all metrics looked at | Primary not significant |
| 5 | Stopped before planned sample | Under 98% of the planned sample with a significant result | Under plan, not significant |
| 6 | Shorter than a weekly cycle | Fewer than 7 days | Shorter than planned, or not whole weeks |
| 7 | Novelty effect | First-half lift significant, second half under half of it with an interval covering zero | Lift shrinks by more than half |
| 8 | Too good to be true | Never | Relative lift above 20% (Twyman's law) |

A charge is marked *no evidence* when the input lacks what it needs (dates, daily counts, a
planned sample).

| Verdict | Rule |
|---|---|
| Don't ship | Sample ratio mismatch; or a significant drop; or a well-powered test that found nothing |
| Ship | Significant lift and no charge stands |
| Inconclusive | Significant lift with any charge standing; or not significant and underpowered |

The statistics: two-sided two-proportion z-test (pooled standard error), lift interval by the
delta method on the log ratio, power without continuity correction, the real false-positive rate
of repeated looks by numerical integration of the Brownian-motion boundary-crossing problem,
Pocock's constant boundary and Lan-DeMets O'Brien-Fleming spending. With several treatments,
the claimed winner is the one with the smallest p-value and the other arms count as extra comparisons.

## CLI

```text
ab-sanity <experiment.json|variants.csv|-> [options]
ab-sanity --control USERS/CONV --treatment USERS/CONV [--treatment ...] [options]
ab-sanity demo | charges | web [--port 8790]

  --split 50/50  --alpha 0.05  --power 0.8  --mde 5%  --planned-sample N
  --metrics N  --preregistered  --looks N  --planned-looks N  --sequential METHOD
  --days N  --planned-days N  --name TEXT  --metric TEXT
  -f text|json|md|html|svg  -o FILE  --out-dir DIR  --card FILE.svg  --badge
  --fail-on inconclusive|dont-ship  --llm [anthropic|openai|ollama]  --show-prompt  -q
```

Exit codes: `0` ok, `1` the verdict hit `--fail-on`, `2` usage or input error.

## GitHub Action

```yaml
- uses: yashkkapilesh/ab-sanity@v0.1.0   # pin to a commit SHA in production
  with:
    file: experiments/checkout.json
    fail-on: dont-ship
```

The Markdown report goes to the job summary, all formats to `ab-sanity-report/`, and the
verdict to the `verdict` output. Full example: [examples/github-workflow.yml](examples/github-workflow.yml).

## Use it from your AI agent

The [Agent Skill](skill/ab-sanity/SKILL.md) tells the agent to run the deterministic CLI and
then explain the verdict, without inventing numbers.

| Harness | Install |
|---|---|
| Claude Code | `cp -r skill/ab-sanity ~/.claude/skills/` |
| Codex CLI | reference `skill/ab-sanity/SKILL.md` from your `AGENTS.md` |
| Cursor | add `skill/ab-sanity/SKILL.md` as a project rule (`.cursor/rules/ab-sanity.md`) |
| Gemini CLI | reference `skill/ab-sanity/SKILL.md` from your `GEMINI.md` |

Then ask: *"Can we ship the checkout test? Control 58,503 users and 2,412 orders, treatment
58,480 and 2,556. We checked it daily for 9 days."*

## Why not Optimizely / Statsig / an online calculator / a chatbot?

Experimentation platforms do this well for tests that run inside them, with their own
sequential engines. Most teams still read some results from a spreadsheet, a BI tool or a
vendor that only shows a p-value. Online significance calculators answer one question (is the
z-test significant?) and ignore the plan: the split, the looks, the metrics, the duration. A
chatbot will happily recompute a p-value differently each time. ab-sanity is a free, local,
deterministic second opinion that takes the counts and the plan and checks the whole story,
with an artifact you can paste into the launch thread.

## Privacy

- Runs entirely on your machine. No login, no telemetry, no network calls by default.
- The HTML report is self-contained, has no JavaScript and loads nothing remote. The web app
  makes no network requests.
- `--llm` is opt-in. It sends **only the computed summary**: experiment name, hypothesis,
  metric name, the verdict, the charges with their evidence and the reasons. Never the daily
  rows. It says where it is sending first; `--show-prompt` prints the exact text. It cannot
  change the verdict. Keys come from environment variables and are never stored.

## Configuration

| Setting | How |
|---|---|
| Significance level, power target | `alpha`, `power` in the file, or `--alpha`, `--power` |
| Smallest lift worth shipping | `mde` / `--mde` (relative) |
| Twyman threshold | `twyman_threshold` (default 20%) |
| Sequential method used | `sequential` / `--sequential obrien-fleming` clears the peeking charge |
| LLM provider | `ANTHROPIC_API_KEY` (default model `claude-sonnet-5-5`), or `OPENAI_API_KEY` + `OPENAI_BASE_URL` + `OPENAI_MODEL`, or `OLLAMA_HOST` + `OLLAMA_MODEL`; `--llm-model` overrides |

## Roadmap

- Continuous metrics (revenue per user) with Welch's t-test and ratio metrics with the delta method
- CUPED variance reduction note when pre-period data is given
- Always-valid (mSPRT) p-values as an accepted sequential method
- Import adapters for Statsig, GrowthBook and Optimizely result exports
- Segment checks (Simpson's paradox across platforms)

## Contributing

New charges are small, well-tested PRs: see [CONTRIBUTING.md](CONTRIBUTING.md), the
[Code of Conduct](CODE_OF_CONDUCT.md) and [SECURITY.md](SECURITY.md). To record a terminal demo,
run `vhs docs/demo.tape` ([vhs](https://github.com/charmbracelet/vhs)).

## Part of the PM tools family

Free, local-first, deterministic tools for product people:

- [momtest-lint](https://github.com/yashkkapilesh/momtest-lint): grades the interviewer, not the interview: a deterministic Interviewer Score for customer-interview transcripts
- [contradiction-miner](https://github.com/yashkkapilesh/contradiction-miner): research synthesis that surfaces disagreement (tensions backed by verified quotes) instead of averaging it away
- [pulse](https://github.com/yashkkapilesh/pulse): what the internet said about your product in the last 30 days, as a weekly digest
- [churn-autopsy](https://github.com/yashkkapilesh/churn-autopsy): a cause-of-death certificate and coroner's report for every customer you lost
- [interview-copilot](https://github.com/yashkkapilesh/interview-copilot): a quiet Chrome side-panel co-pilot for live interviews, with a coverage heatmap
- [prdroast](https://github.com/yashkkapilesh/prdroast): roast my PRD: a deterministic 12-dimension critic with a shareable score card
- [reqlint](https://github.com/yashkkapilesh/reqlint): ESLint for requirements: 25 EARS/INCOSE rules, SARIF, GitHub Action and VS Code extension
- [spec-bridge](https://github.com/yashkkapilesh/spec-bridge): compiles a PRD into GitHub Spec Kit / OpenSpec specs with EARS criteria and a gap report
- [receipts](https://github.com/yashkkapilesh/receipts): an evidence-graded PRD: every claim tagged Evidence / Assumption / Opinion and linked to its source
- [edge-oracle](https://github.com/yashkkapilesh/edge-oracle): the unhappy-path generator: turns a user story into a ranked edge-case matrix and Gherkin
- [spec-drift](https://github.com/yashkkapilesh/spec-drift): did we build what we specified? Maps a PR's diff to the spec's requirements
- [trace-graph](https://github.com/yashkkapilesh/trace-graph): "why does this feature exist?" Traceability from quote to requirement to ticket to release
- [rice-calibrate](https://github.com/yashkkapilesh/rice-calibrate): a forecasting score for PMs: how well calibrated are your RICE estimates?
- [hippo-detector](https://github.com/yashkkapilesh/hippo-detector): roadmap provenance: tags each item by where it came from
- [premortem](https://github.com/yashkkapilesh/premortem): a red-team panel of five personas that attacks a proposal before you bet on it
- [roadmap-timemachine](https://github.com/yashkkapilesh/roadmap-timemachine): churn analytics for roadmaps: what changed, what slipped, what never moved
- [statusd](https://github.com/yashkkapilesh/statusd): cross-tool status diffs, written once for execs, engineering and sales
- [decision-ledger](https://github.com/yashkkapilesh/decision-ledger): product decision records detected in Slack and docs, indexed and searchable
- [meeting-receipt](https://github.com/yashkkapilesh/meeting-receipt): the cost and outcome of every meeting, from your calendar
- [alignment-radar](https://github.com/yashkkapilesh/alignment-radar): a misalignment heatmap: do we actually agree on the goal?
- [exec-lens](https://github.com/yashkkapilesh/exec-lens): any doc rewritten as an exec brief, a sales FAQ and a risk view
- [ab-sanity](https://github.com/yashkkapilesh/ab-sanity): **this repo**
- [track-audit](https://github.com/yashkkapilesh/track-audit): tracking plan against the code: missing, unplanned and renamed events
- [metric-tree](https://github.com/yashkkapilesh/metric-tree): north-star decomposition down to the events you actually log
- [launch-gate](https://github.com/yashkkapilesh/launch-gate): launch readiness checks in CI, go or no-go
- [post-launch-review](https://github.com/yashkkapilesh/post-launch-review): an open post-launch evaluation: keep, iterate or kill
- [screen2process](https://github.com/yashkkapilesh/screen2process): as-is processes, SOPs and BPMN from screen recordings and click logs
- [uat-runner](https://github.com/yashkkapilesh/uat-runner): from acceptance criteria to a recorded UAT run with an evidence pack
- [rules-archaeologist](https://github.com/yashkkapilesh/rules-archaeologist): business rules dug out of legacy code, with file:line traceability
- [change-impact](https://github.com/yashkkapilesh/change-impact): BRD diff and impact analysis across stories, tests and APIs
- [pm-wrapped](https://github.com/yashkkapilesh/pm-wrapped): your year in product, as eight story cards
- [pm-bench](https://github.com/yashkkapilesh/pm-bench): an open benchmark of LLMs on PM work
- [product-sense-daily](https://github.com/yashkkapilesh/product-sense-daily): a daily product-sense puzzle
- [pm-interview-gym](https://github.com/yashkkapilesh/pm-interview-gym): mock PM interviews with rubric scoring
- [product-md](https://github.com/yashkkapilesh/product-md): product.md and a Product Context MCP server, the anchor standard for this family

If ab-sanity stopped a false win from shipping, a star helps other teams find it.

## License

[MIT](LICENSE) © 2026 yashkkapilesh

The HTML report, share card and web app embed two fonts under the SIL Open Font License 1.1:
Schibsted Grotesk and JetBrains Mono. Their licences ship next to the font files in
[src/assets/fonts/](src/assets/fonts/).
