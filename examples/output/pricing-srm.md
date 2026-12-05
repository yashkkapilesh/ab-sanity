## Don't trust this test: the traffic split is broken

**Verdict: don't ship.** Case EXP-0151, Annual plan price test. Monthly framing converted 3.20% against 2.90% for Control (+10.4%, p = 0.006) across 100,030 users in 14 days. 1 of 8 charges stand.

| No. | Charge | Evidence | Finding |
| ---: | --- | --- | --- |
| 1 | Sample ratio mismatch | Chi-square 68.10, p &lt; 0.0001 | **Guilty** |
| 2 | Underpowered | 57% power for +8.0% lift | Not proven |
| 3 | Peeking without correction | Read once, at the end | Not guilty |
| 4 | Metric fishing | Primary pre-registered, 3 metrics | Not guilty |
| 5 | Stopped before planned sample | 100,030 of 100,000 users (100%) | Not guilty |
| 6 | Shorter than a weekly cycle | 14 days | Not guilty |
| 7 | Novelty effect | No daily data | No evidence |
| 8 | Too good to be true | +10.4% on paid conversion | Not guilty |

### Reasons

1. Sample ratio mismatch (Chi-square 68.10, p &lt; 0.0001). Assignment or logging is broken, so the +10.4% lift cannot be trusted either way.

### Results

| Variant | Users | Conversions | Rate | Lift | 95% interval | p |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Control (control) | 51,320 | 1,488 | 2.90% |  |  |  |
| Monthly framing | 48,710 | 1,559 | 3.20% | +10.4% | +2.9% to +18.4% | 0.006 |

### Every metric, corrected

| Metric | Raw p | Holm | Bonferroni | BH |
| --- | ---: | ---: | ---: | ---: |
| paid conversion | 0.006 | 0.017 | 0.017 | 0.017 |
| Refund requests | 0.38 | 0.76 | 1.00 | 0.52 |
| Plan downgrades | 0.52 | 0.76 | 1.00 | 0.52 |

### What would make it pass

- Find the cause before reading results: redirects, bot filtering, a crash in one arm, late-firing exposure events. Then rerun.
- Run to the sample size the plan requires, or accept that only large effects are visible.

[![A/B review: don't ship, 1 of 8 charges](https://img.shields.io/badge/A%2FB%20review-don't%20ship%2C%201%20of%208%20charges-red)](https://github.com/yashkkapilesh/ab-sanity)

<sub>Generated locally by [ab-sanity](https://github.com/yashkkapilesh/ab-sanity). Deterministic: same counts, same verdict.</sub>
