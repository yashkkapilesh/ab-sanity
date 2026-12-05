# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.1.x | Yes |
| < 0.1 | No |

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub: **Security > Report a vulnerability** on https://github.com/yashkkapilesh/ab-sanity (private vulnerability reporting). Do not open a public issue.

We aim to acknowledge reports within **3 business days**, give an initial assessment within **7 days**, and ship a fix for confirmed high-severity issues within **30 days**. We will credit you in the release notes unless you prefer otherwise.

## Scope

In scope: the CLI, the statistics engine, all renderers (HTML, SVG, Markdown, JSON, terminal), the web app in `web/`, the local server (`ab-sanity web`), the GitHub Action, and the optional LLM client.

Out of scope: vulnerabilities in third-party LLM providers, and issues that require an attacker to already control your machine or your workflow files.

## Threat model (local-first)

- **Input files are untrusted.** Files are capped at 5 MB, parsed with `JSON.parse` or a small CSV reader, validated field by field (numbers, ranges, counts), and never executed. No `eval`, no dynamic code, no shell.
- **Output is escaped.** Every user-derived string is escaped in HTML and SVG; the HTML report ships with `default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:` and no scripts. Terminal output strips control characters. Markdown output escapes HTML and table syntax.
- **Web app.** Static files only, strict CSP, no network requests (`connect-src 'none'`), no third-party code, DOM built with `createElement`/`textContent` only. `ab-sanity web` binds to 127.0.0.1, serves only `web/` and `src/`, and rejects path traversal.
- **Network.** None by default. `--llm` is opt-in, sends only the computed summary (never raw rows or daily data), says where it is sending before it sends, requires HTTPS for remote providers (plain HTTP only for localhost) and times out after 60 s. `--show-prompt` prints exactly what would be sent. API keys are read from environment variables only and never written anywhere.
- **GitHub Action.** Needs only `contents: read`. Inputs are passed via environment variables, not interpolated into the script.
