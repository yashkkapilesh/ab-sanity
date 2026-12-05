# Changelog

## Unreleased

- Improve report navigation, keyboard focus, mobile controls, and print behavior while retaining the tool-specific visual system.
- Fix an input, browser-state, or disclosure issue covered by a regression check.

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-05

### Added

- Statistics engine written from scratch: normal and chi-square distributions, two-proportion
  z-test with delta-method lift interval, power, sample size and minimum detectable lift,
  Holm, Bonferroni and Benjamini-Hochberg adjustments, peeking inflation by numerical
  integration, Pocock boundaries and O'Brien-Fleming spending. All tested against published values.
- Eight charges: sample ratio mismatch, underpowered, peeking without correction, metric
  fishing, stopped before planned sample, shorter than a weekly cycle, novelty effect,
  too good to be true.
- Verdict: ship, don't ship or inconclusive, with reasons and fixes.
- Inputs: experiment JSON, variants CSV, or flags (`--control 50000/2100 --treatment ...`). A/B/n supported.
- Outputs: terminal, Markdown, JSON, self-contained HTML report (light and dark), 1200x630 SVG
  share card (the verdict slip), shields.io badge.
- Static web app (`ab-sanity web`) using the same engine, with downloads.
- GitHub Action with a `fail-on` gate, Agent Skill, optional BYOK LLM commentary.

[0.1.0]: https://github.com/yashkkapilesh/ab-sanity/releases/tag/v0.1.0
