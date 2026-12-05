## The +6.0% lift does not survive peeking

**Verdict: inconclusive.** Case EXP-0142, One-page checkout. One page converted 4.37% against 4.12% for Control (+6.0%, p = 0.036) across 116,983 users in 9 days. 5 of 8 charges stand.

| No. | Charge | Evidence | Finding |
| ---: | --- | --- | --- |
| 1 | Sample ratio mismatch | Chi-square 0.00, p = 0.95 | Not guilty |
| 2 | Underpowered | 42% power for +5.0% lift | **Guilty** |
| 3 | Peeking without correction | 9 looks: 19% false positives | **Guilty** |
| 4 | Metric fishing | 7 metrics, Holm p = 0.21 | **Guilty** |
| 5 | Stopped before planned sample | 116,983 of 305,000 users (38%) | **Guilty** |
| 6 | Shorter than a weekly cycle | 9 days of 21 planned | Not proven |
| 7 | Novelty effect | +11.2% early, +0.6% late | **Guilty** |
| 8 | Too good to be true | +6.0% on checkout conversion | Not guilty |

### Reasons

1. The raw result looks significant (+6.0%, p = 0.036), but 5 of 8 charges stand against it.
2. Underpowered: 42% power for +5.0% lift.
3. Peeking without correction: 9 looks: 19% false positives.
4. Metric fishing: 7 metrics, Holm p = 0.21.
5. Stopped before planned sample: 116,983 of 305,000 users (38%).
6. Novelty effect: +11.2% early, +0.6% late.

### Results

| Variant | Users | Conversions | Rate | Lift | 95% interval | p |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Control (control) | 58,503 | 2,412 | 4.12% |  |  |  |
| One page | 58,480 | 2,556 | 4.37% | +6.0% | +0.4% to +11.9% | 0.036 |

### Every metric, corrected

| Metric | Raw p | Holm | Bonferroni | BH |
| --- | ---: | ---: | ---: | ---: |
| checkout conversion | 0.036 | 0.21 | 0.25 | 0.12 |
| Average order value | 0.41 | 1.00 | 1.00 | 0.57 |
| Payment errors | 0.012 | 0.084 | 0.084 | 0.084 |
| Add-on attach rate | 0.27 | 1.00 | 1.00 | 0.47 |
| Support contacts | 0.64 | 1.00 | 1.00 | 0.75 |
| Returning buyers | 0.090 | 0.45 | 0.63 | 0.21 |

### What would make it pass

- Run to the sample size the plan requires, or accept that only large effects are visible.
- Pre-register the number of looks and use a sequential boundary, or wait for the planned sample and read once.
- Name one primary metric before the test starts. Report the others as exploratory, with adjusted p-values.
- Run to 305,000 users, or plan early stopping with a sequential boundary.
- Run the planned 21 days.
- Keep running until the daily lift settles, or compare new and returning users separately.

[![A/B review: inconclusive, 5 of 8 charges](https://img.shields.io/badge/A%2FB%20review-inconclusive%2C%205%20of%208%20charges-orange)](https://github.com/yashkkapilesh/ab-sanity)

<sub>Generated locally by [ab-sanity](https://github.com/yashkkapilesh/ab-sanity). Deterministic: same counts, same verdict.</sub>
