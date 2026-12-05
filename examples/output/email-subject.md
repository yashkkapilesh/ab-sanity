## Too small to tell: this test could only see a +27% lift

**Verdict: inconclusive.** Case AB-7245, Welcome email subject line. Question subject converted 5.90% against 5.49% for Control (+7.5%, p = 0.41) across 12,519 users in 14 days. 1 of 8 charges stand.

| No. | Charge | Evidence | Finding |
| ---: | --- | --- | --- |
| 1 | Sample ratio mismatch | Chi-square 1.28, p = 0.53 | Not guilty |
| 2 | Underpowered | 19% power for +10.0% lift | **Guilty** |
| 3 | Peeking without correction | Read once, at the end | Not guilty |
| 4 | Metric fishing | 3 metrics, Holm p = 1.00 | Not proven |
| 5 | Stopped before planned sample | No planned sample given | No evidence |
| 6 | Shorter than a weekly cycle | 14 days | Not guilty |
| 7 | Novelty effect | No daily data | No evidence |
| 8 | Too good to be true | +7.5% on email click-through | Not guilty |

### Reasons

1. +7.5% with p = 0.41: not significant, and the test was too small to rule out a worthwhile effect.
2. Underpowered: 19% power for +10.0% lift.

### Results

| Variant | Users | Conversions | Rate | Lift | 95% interval | p |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Control (control) | 4,210 | 231 | 5.49% |  |  |  |
| Question subject | 4,187 | 247 | 5.90% | +7.5% | −9.7% to +28.0% | 0.41 |
| First-name subject | 4,122 | 219 | 5.31% | −3.2% | −19.1% to +15.9% | 0.73 |

### Every metric, corrected

| Metric | Raw p | Holm | Bonferroni | BH |
| --- | ---: | ---: | ---: | ---: |
| email click-through | 0.41 | 1.00 | 1.00 | 1.00 |
| email click-through (First-name subject) | 0.73 | 1.00 | 1.00 | 1.00 |

### What would make it pass

- Run to the sample size the plan requires, or accept that only large effects are visible.
- Name one primary metric before the test starts.

[![A/B review: inconclusive, 1 of 8 charges](https://img.shields.io/badge/A%2FB%20review-inconclusive%2C%201%20of%208%20charges-orange)](https://github.com/yashkkapilesh/ab-sanity)

<sub>Generated locally by [ab-sanity](https://github.com/yashkkapilesh/ab-sanity). Deterministic: same counts, same verdict.</sub>
