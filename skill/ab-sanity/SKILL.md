---
name: ab-sanity
description: Review an A/B test result like a stats reviewer. Use when someone asks "can we ship this test?", "is this A/B result significant?", "did we peek?", "is our split broken / SRM?", "is the test underpowered?", or pastes experiment counts (users and conversions per variant). Runs the deterministic ab-sanity CLI, then explains the verdict in plain words.
---

# ab-sanity: would this A/B test survive a stats reviewer?

The numbers and the verdict come from the CLI, never from you. Your job is to gather the inputs,
run it, and explain the result.

## 1. Gather the inputs

Ask only for what is missing:

- Users and conversions per variant (control first). Required.
- Planned split (default equal), the smallest lift worth shipping (MDE), planned total sample.
- How many times the result was checked, and how many checks the plan allowed.
- How many metrics were looked at, and whether the primary metric was declared in advance.
- Start and end dates (or days run) and planned days. Daily counts, if they have them.

## 2. Run the CLI

```bash
npx ab-sanity --control 58503/2412 --treatment 58480/2556 --mde 5% \
  --planned-sample 305000 --looks 9 --metrics 7 --days 9 --planned-days 21
# or, from a file (JSON or CSV, see examples/ in the repo):
npx ab-sanity experiment.json --format md
```

Use `--format json` if you need fields. Exit code 2 means bad input: read the message and fix it.

## 3. Write the commentary

- Lead with the verdict (ship, don't ship, inconclusive) and the headline exactly as printed.
- Explain each guilty charge in one plain sentence, using the CLI's numbers only.
- Give the one or two next steps from "What would make it pass".
- Never recompute or override a statistic. If you disagree, say why, separately.
- Talk about the test design, never blame people.

## Fallback if the CLI is not available

Say that the deterministic checker could not be run. You may give qualitative guidance (check
the split, the sample against the plan, the number of looks and metrics, the duration), but do
not present numbers you computed yourself as the tool's result. Suggest `npx ab-sanity demo`.
