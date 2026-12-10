# Security Policy

FlawGate is designed with a minimal attack surface: **zero runtime dependencies**, **zero `node:fs` imports inside `core/`**, **zero cloud prompt storage**, and a **zero-`eval()` recursive-descent DSL** for community packs.

## Supported Versions

| Version | Supported |
| :--- | :---: |
| `2.1.x` | Yes |
| `< 2.1.0` | Upgrade to latest |

## Security Boundaries by Design

1. **Zero-`eval()` Expression DSL (`core/dsl.mjs`):** Community `*.flawgate.json` packs execute inside a strict hand-written recursive-descent parser that explicitly blocks `__proto__`, `constructor`, `prototype`, `eval`, `Function`, and arbitrary property traversal.
2. **Stateless Edge Worker (`mcp/worker.mjs`):** The hosted Cloudflare Worker (`flawgate-mcp.parasjaveri.workers.dev`) executes deterministically in memory and never persists, logs, or forwards user prompts, deal numbers, or `user_profile` fields.
3. **Browser & Chrome Extension (`extension/`):** Uses `activeTab` strictly on explicit user click with zero background page scraping, zero third-party analytics, and zero `innerHTML` injection.

## Reporting a Vulnerability

If you discover a security flaw in the DSL parser, raw text extractor, Chrome extension, or MCP server:

- **Do not open a public issue** for exploitable vulnerabilities.
- Use GitHub's **Private Vulnerability Reporting** under the **Security** tab of `parasjaveri/flawgate`, or email `parasjaveri51@gmail.com` with reproduction steps.
- Expect an initial acknowledgement within 48 hours and a verified patch + regression test in `evals/run.mjs`.
