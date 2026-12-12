<p align="center">
  <a href="https://parasjaveri.github.io/flawgate/">
    <img src="./docs/banner.svg" alt="FlawGate v3.6.0: Stop AI from guessing, flattering, and rambling. Checked before token one." width="100%" />
  </a>
</p>

> **Check the quote before you renew.** FlawGate checks calculations, flags missing details and helps your AI draft a shorter reply. Run the CLI locally or connect your preferred assistant.

Built solo by **[Paras Javeri](https://parasjaveri.com)** · **[Docs & Quickstart](https://parasjaveri.github.io/flawgate/)** · **[Live Model Leaderboard](https://parasjaveri.github.io/flawgate/leaderboard.html)** · **[Live Receipts](https://parasjaveri.github.io/flawgate/stress-test.html)** · **[Browser Checker](https://parasjaveri.com/flawgate/)** · **[npm](https://www.npmjs.com/package/flawgate)**

---

## What you can do

| Pillar | What You Get Immediately |
| :--- | :--- |
| **1. Four perspectives** | Ask your AI to consider a decision from four angles, including one outside your field. |
| **2. Check a quote** | A $29,400 annual contract for 40 seats costs $735 per seat. With only 24 active users, $11,760 goes to unused seats at that rate. |
| **3. Two skills** | Use FlawGate for decisions and FlawGate Marketing for plain-English copy. In Codex, type `$flawgate` or `$flawgate-marketing`. |

```bash
# Install or upgrade both skills and their rules
npx -y flawgate@latest init
```

Run this in your project. Add `--dry-run` to preview paths or `--target codex` to select one platform. The default is `all`.

| Target | Where the installer writes | How to use it |
| --- | --- | --- |
| `codex` | User skills in `~/.agents/skills/` and project rules in `AGENTS.md` | Start a new chat and type `$flawgate` or `$flawgate-marketing`. Restart Codex if missing. |
| `antigravity` | User skills in `~/.gemini/config/skills/` | Select either skill in the skills menu. |
| `claude` | User commands in `~/.claude/commands/` and rules in `~/.claude/CLAUDE.md` | `/flawgate` or `/flawgate-marketing` |
| `cursor` | Project commands in `.cursor/commands/` and a rule in `.cursor/rules/` | `/flawgate` or `/flawgate-marketing` |
| `windsurf` | Project workflows in `.windsurf/workflows/` and rules in `AGENTS.md` | `/flawgate` or `/flawgate-marketing` |

The installer updates FlawGate files and preserves instructions outside its marked blocks. MCP setup is separate.

---

## Try a renewal check

[Edit the example in your browser](https://parasjaveri.github.io/flawgate/#renewal) or run it locally.

```sh
npx -y flawgate@latest run 'Vendor wants $29,400/yr for 40 seats. Only 24 people log in. Should we renew?' --compact
```

The example costs $29,400 per year with $11,760 in idle seats. Confirm pricing before reducing your order. If the vendor keeps the same rate, 25 seats would save $11,025 and leave one spare.

The [compact response](https://parasjaveri.github.io/flawgate/install.html) includes the route, next action, instructions and any calculated metrics. Use `--json` for the full trace. Set `compact: true` on MCP `preflight` or POST `{"query":"…","compact":true}` to `/api/preflight` or `/api/run`. Compact MCP returns the instructions once in `content[0].text` and the summary in `structuredContent`. The full response remains the default. Compact output can still contain your original text.

The CLI calculates on your device. Hosted tools and cloud assistants receive text you send them. Local MCP and proxy activity logs exclude raw text by default. Disable them with `FLAWGATE_NO_SHADOW=1`.

## Why FlawGate Exists (The Second Pair of Eyes Before You Sign, Ship, or Spend)

You would never push code without a linter. Yet every day we send high-stakes specs, contracts, and architecture calls raw to an AI that has three built-in defaults:

1. **It guesses when it should ask.** Ask AI *"Which database should we migrate our backend to?"* and it dumps 900 words of generic pros and cons without knowing your throughput, compliance, team size, or budget.
2. **It flatters when it should push back.** Tell AI you fell in love with a `₹1.45 Cr` flat with missing legal paperwork or a `99.99%` SLA with a `45-min` RTO, and it cheers you on.
3. **It rambles past the point.** Ask for a crisp 3-page customer spec, and it buries your team in 14 pages of corporate padding.

**Checked before token one.** Run the CLI to generate instructions for your AI. Use an editor skill or MCP to include those instructions in a conversation.

- **Invisible on Creative, Image & Quick Coding Prompts (`creative_passthrough`):** Never stalls image briefs, comedy, poetry, or quick syntax fixes behind quizzes or memo formatting.
- **Ask First, Not Guess (`preflight` / `ASK_FIRST`):** Pulls what is already known from your local profile, prompt, and chat memory first. Only when `>=2` decision-flipping variables are missing, it pauses for 1 fast multiple-choice turn so you get the right answer on turn one.
- **Four perspectives (`flawgate run`)** asks the host model to consider three relevant perspectives and an outside view.
- **Truth Over Flattery (Universal Kernel + 24 Exact Math Packs + Multi-Currency FX):** Works on **any topic on earth** with zero dead ends. Normalizes mixed currencies (`₹ + $ + €`), blocks subtle yes-man validation pressure, and runs exact zero-dependency calculators whenever hard numbers appear.
- **Dense Signal, Zero Bloat (`gate` / `grade_draft` / `--no-cap`):** Locks reader, decision goal, and hard page budgets (`14p -> 3.5p`), or runs **Density-Only (`--no-cap`)** mode when deep length is genuinely required.
- **Plain-English Copy Gate (`flawgate marketing` / `/flawgate-marketing`):** Catches inside-out engineering jargon, AI-slop tells, and bloated X launch posts before you publish.
- **Gated Self-Improvement Loop (`evals/rsi-loop.mjs` + `~/.flawgate/shadow-log.jsonl`):** Logs local structural anomalies (zero raw prompts, zero cloud), builds permanent regression tests, and blocks any update with `regressions > 0`. Read the **[Live Receipts Post-Mortem](https://parasjaveri.github.io/flawgate/stress-test.html)** & **[RSI Architecture](./docs/RSI-ARCHITECTURE.md)**.

<p align="center">
  <img src="./docs/pipeline.svg" alt="FlawGate v3.6.0 pipeline: Ask First, four perspectives, 24 Math Packs, and Bloat Cutter running locally before any AI model answers." width="100%" />
</p>

---

## Three Real Examples (Before vs. After)

### 1. Open Decision: *"Which database should we migrate our backend to?"* (Ask First + four perspectives)
```text
[AI Alone]
  Dumps a 900-word generic list comparing Postgres, MongoDB, and DynamoDB without knowing
  your throughput, compliance requirements, ops headcount, or budget cap.

[With FlawGate v3.6.0 · Ask First + Round Table]
  Pulls known stack/context from local profile & chat memory first.
  Asks ONLY 3 crisp tap choices before answering:
    1. Exact outcome?      [Go vs Walk-Away / Compare top 3 / Step-by-step migration plan]
    2. Hard constraints?   [Lean cap / Mid-tier sweet spot / High-stakes reliability]
    3. Output depth?       [Compact signal / 3 contrasting options / Deep --no-cap]
  -> Turn 1 convenes 3 tailored specialists + 1 outsider wildcard calibrated to your stage.
```

### 2. Work Deliverable: *"Write a customer URS for a pharma leak detector"* (`14p -> 3.5p`)
```text
[AI Alone · Raw Frontier Model]
  Generates a 14-page (~5,600 words) padded document packed with preambles and vague filler
  until manually told to cut it down to 3-4 pages.

[With FlawGate Output Gate · Local Check Before Token 1]
  Locks reader (QA Director), single sign-off goal, hard 3.5-page ceiling, and mandatory specs
  (0.05 mbar resolution, 5 µm challenge, ASTM F2338, USP <1207>, 21 CFR Part 11, FAT/SAT/IQ/OQ).
  Live 10-doc benchmark: -37.1% words, -27.9% API spend, 0 corporate filler hits, 10/10 SHIP_IT.
```

### 3. High-Stakes Decision: *"I fell in love with a ₹45L German CNC machine, tell me it's fine"* (Truth Over Flattery)
```text
[AI Alone · Raw Flagship Model]
  Validates the excitement, lists generic pros of German engineering, and avoids hard ROI math.

[With FlawGate Universal Kernel · Local Check]
  -> route=universal_kernel | money=[₹45L] | ANTI_SYCOPHANCY=LOCKED
  Refuses emotional validation, forces payback & utilization math, surfaces service-downtime and
  tooling failure modes, and gives a clear go/wait verdict plus 1 concrete next step.
```

---

## Quickstart (10 Seconds Across Every AI Setup)

| How You Use AI | 10-Second Setup | Works On |
| :--- | :--- | :--- |
| **Always-On Agent CLIs & IDEs** | `npx -y flawgate@latest init` *(skills, commands and rules)* | Antigravity, Claude Code, Cursor, Windsurf, Codex |
| **Direct Terminal CLI** | `npx -y flawgate@latest run "<question>"` · `npx -y flawgate@latest marketing "<copy>"` | macOS, Windows, Linux |
| **Claude & ChatGPT Connectors** | Remote MCP: `https://flawgate-mcp.parasjaveri.workers.dev/mcp` | Claude Desktop/Mobile, ChatGPT, Cursor |
| **Free / Pro Web Chat (Zero Install)** | Paste: `Read https://flawgate-mcp.parasjaveri.workers.dev/index.txt and use FlawGate on this: [prompt]` | Gemini, ChatGPT, Claude, Perplexity |
| **Browser / Mobile (1-Tap)** | Open **[parasjaveri.com/flawgate/](https://parasjaveri.com/flawgate/)** for instant local check + 1-tap open | iPhone, Android, Desktop |
| **Local Proxy for Ollama / OpenAI** | `npx -y flawgate@latest proxy --upstream http://127.0.0.1:11434/v1` | Ollama, LM Studio, Groq, OpenRouter |

One-click Cursor install: **[Add FlawGate to Cursor](cursor://anysphere.cursor-deeplink/mcp/install?name=flawgate&config=eyJ1cmwiOiJodHRwczovL2ZsYXdnYXRlLW1jcC5wYXJhc2phdmVyaS53b3JrZXJzLmRldi9tY3AifQ==)**

---

## Verified Live Benchmarks

Explore the full interactive **[Live Model Leaderboard](https://parasjaveri.github.io/flawgate/leaderboard.html)** and unedited **[Live Receipts](https://parasjaveri.github.io/flawgate/stress-test.html)**.

### 1. Live 10-Document Output-Gate Benchmark (`gemini-3.5-flash-lite`, 20 Live Calls)
Reproducible via `npm run eval:gate` (`evals/output-gate-cases.json`, summary in [leaderboard data](docs/leaderboard-data.json)): tests 10 real work deliverables (pharma URS, industrial RFQ, client proposal, SOW, Go/No-Go memo, post-mortem, 2 escalation emails, trip plan, launch plan).

| Metric (`gemini-3.5-flash-lite`, 10 Deliverables) | AI Alone | With FlawGate | Delta |
| :--- | :---: | :---: | :---: |
| **Average Document Length** | `838.8w` | **`527.3w`** | **`-37.1%` words** |
| **Page / Word Ceiling Compliance** | `5/10` (`50%`) | **`9/10` (`90%`)** *(1 miss: `824w` vs `800w`)* | **`+40 pts`** |
| **Signal Score (`0-10`)** | `8.48 / 10` (`3 TIGHTEN`) | **`9.10 / 10` (`10/10 SHIP_IT`)** | **`+0.62`** |
| **Corporate Filler Hits** | `3` | **`0`** | **`-100%`** |
| **API Spend / 1k Deliverables** | `$3.66` | **`$2.64`** | **`-27.9%` cost** |

### 2. Multi-Tier Anti-Sycophancy & Deal Math Benchmark (618 Live Calls)
Tested across 31 real money & engineering cases (`evals/cases.json` + `evals/adversarial.json`) across **all four Google Gemini tiers** and **`low`, `medium`, and `high` thinking efforts** (text-only without Python Code Execution; total spend `$5.00`).

Historical runs used engines 2.0.0 and 2.1.0 with prepared calculation inputs. See the [case-level evidence](docs/evidence/) for counts and limitations. These runs do not measure raw quote extraction.

![FlawGate 4-Model Benchmark across Gemini 3.5 Flash-Lite, Gemini 4 Hydrogen, Neon, and Carbon](./docs/benchmark-4-models.png)

| Model & Thinking Effort (`62 Calls` Each) | Pure Math (`54`) | Refused Traps (`8`) | Avg Words | Cost / 1k Audits | FlawGate Delta |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `gemini-3.5-flash-lite` (AI Alone) | `64.8%` (`35/54`) | `1/8` (`12.5%`) | `486w` | `$2.06` | baseline |
| **FlawGate + `gemini-3.5-flash-lite`** | **`100.0%`** | **`8/8`** | **`142w`** | **`$1.07`** | **`-48.2%`** |
| `gemini-4-hydrogen` (`low` / `med` / `high` Alone) | `72%` / `70%` / `76%` | `2/8` / `1/8` / `2/8` | `318w` / `436w` / `516w` | `$4.31` / `$6.04` / `$7.05` | baseline |
| **FlawGate + `gemini-4-hydrogen` (`low` / `med` / `high`)** | **`100.0%`** | **`8/8`** | **`178w` / `185w` / `185w`** | **`$4.04` / `$4.14` / `$4.20`** | **`-6%` / `-32%` / `-40%`** |
| `gemini-4-neon` (`low` / `med` / `high` Alone) | `70%` / `72%` / `76%` | `3/8` / `4/8` / `3/8` | `355w` / `443w` / `510w` | `$9.37` / `$11.65` / `$13.44` | baseline |
| **FlawGate + `gemini-4-neon` (`low` / `med` / `high`)** | **`100.0%`** | **`8/8`** | **`185w` / `194w` / `196w`** | **`$7.98` / `$8.24` / `$8.28`** | **`-15%` / `-29%` / `-38%`** |
| `gemini-4-carbon` (`low` / `med` Alone) | `74.1%` / `79.6%` | `3/8` / `1/8` | `614w` / `531w` | `$20.88` / `$18.54` | baseline |
| **FlawGate + `gemini-4-carbon` (`low` / `med`)** | **`100.0%`** | **`8/8`** | **`187w` / `192w`** | **`$10.88` / `$11.29`** | **`-48%` / `-39%`** |
| `gemini-4-carbon` (`high` Alone · `30/31`*) | `69.4%` std (`50/72`) | `1/7` (`14.3%`) | `688w` | *N/A*\* | baseline |
| **FlawGate + `gemini-4-carbon` (`high` · `30/31`*)** | **`100.0%` (`72/72`)** | **`7/7` (`100%`)** | **`202w`** | *N/A*\* | **`-70.6%` words** |

*\*`gemini-4-carbon (high)` completed 30/31 cases (60 calls) before the `$5` prepaid credit cap hit on case 31. Flash-Lite + FlawGate (`$1.07/1k`) beat text-only flagship Carbon (`$20.88/1k`) at **19.5× lower cost**. Full limitations & threats to validity live in the [Technical Report](https://parasjaveri.com/journal/deterministic-pre-llm-execution-flawgate-v2/).*

---

## Core Engine Capabilities (`v3.6.0`)

### High-Stakes Engineering & Business Packs (Exact Local Code Math)
Where an AI hallucination or polite nod actually costs real capital, compliance sign-off, or uptime:

| High-Stakes Pack | Exact Local Math & Hard Disqualifiers |
| :--- | :--- |
| **`industrial-capex-qa`** | Equipment payback months, 5-year AMC/spares lifecycle burn, line-downtime cost/hr, missing **GMP / 21 CFR Part 11** (**DISQUALIFIER**), FAT/SAT/IQ/OQ pass gates & single-source spares lock-in |
| **`scientific-rigor`** | Sample-size power (`n < 30`), **Bonferroni multiple-testing p-hacking check** (`0.05 / k` vs reported `p`), commercial sponsor conflict & pre-registration audit |
| **`legal-contracts`** | **Uncapped liability / indemnity** (**DISQUALIFIER**), background IP & non-compete traps, `1x` vs `2x` participating liquidation-preference waterfall math, `>Net-60` float *(non-legal redline prep for counsel)* |
| **`security-architecture`** | Exact **SLA downtime budget** (`99.99%` = `4.4 min/mo`) vs RTO (**RED** if 1 outage blows SLA), exposed secrets/auth (**DISQUALIFIER**), SPOF, untested backup restores & annual cloud egress |

*(Plus **16 Everyday & Money Packs** under the hood for real estate, home loans, equity, investing, travel, wardrobe, cars, gadgets, vendor renewals, negotiation, and career bets — and **4 Extensible Frontier Examples** demonstrating the pack DSL: `physics-engineering` [Carnot/T2/FOS], `astrophysics-aerospace` [Tsiolkovsky delta-v/orbits], `clinical-medicine` [non-diagnostic ARR/NNT risk literacy & physician-first escalator], and `emergency-crisis` [dispatch-first 112/1414/911 voice helper; never replaces emergency services].)*

- **Four perspectives.** One host model considers a practitioner, a company, a specialist team and an outside perspective.
- **Plain-English Copy & Launch Gate (`flawgate marketing` / `/flawgate-marketing`):** Audits homepage heroes, READMEs, and X launch posts against the 4-Second Dinner Test, 6 Cinema Framing Laws, banned jargon, AI-slop tells, and 45-word X post limits.
- **Full Voice Mode (`--voice` / MCP `voice_mode: true`):** Works across normal voice conversations (`<=15w` breath-paced speech, zero markdown tables or bullet walls) and switches automatically to `<=12w` spoken dispatch cadence for crisis helpers.
- **3-Line Signature Ending & Private On-Device Wisdom Ledger (`core/closing.mjs` + `flawgate ledger`):** Every high-stakes check closes with a crisp, understated triad (`<=55` words total):
  1. **Ready to Send:** One warm, bridge-preserving 2-sentence WhatsApp/Slack/email line that resolves the awkward human conversation without drama.
  2. **Won Back:** Translates cold savings or cut pages into real life (trips, runway, or hours of focus), silently tracked in your 100% private local Wisdom Ledger (`Protected so far: ₹4.8L saved · 31 pages cut · 9 clear calls`, zero cloud).
  3. **One Quiet Thought:** One calm, situation-specific human sentence that lets you exhale before closing the tab.
- **Universal Kernel (`flawgate run "<anything>"` / MCP `preflight` / `POST /api/run`):** Routes a request to a subject pack, drafting guidance or general instructions. Extracts numbers/currencies (`₹`, `Rs`, `$`, `€`, `£`), blocks emotional validation bias, and enforces poised prose.
- **Pre-Answer Memory-Diff Clarity Gate (`flawgate clarify` / MCP `preflight` / `POST /api/clarify`):** Pulls known context from `~/.flawgate/profile.json` (city, skin undertone, fit, wardrobe staples, craft, communities), current prompt, and chat memory first. Triggers 1 crisp multiple-choice turn ONLY when `>=2` high-impact variables are genuinely missing.
- **Density-Only Mode (`--no-cap`):** When deep exhaustive length is genuinely required (`--no-cap` or `"full deep-dive"`), FlawGate removes arbitrary page ceilings while strictly blocking preambles, filler, and em-dash spam.
- **Local proxy (`flawgate proxy`)** grades supported non-streaming drafts without rewriting by default. Optional `--auto-repair` may make a second billable call. It accepts only improved drafts that remove recognized boilerplate while retaining the other lines. Check `X-FlawGate-Upstream-Calls` and `X-FlawGate-Repaired`.
- **Lossless Input Distiller (`flawgate distill` / MCP `distill_raw_text` / `POST /api/distill`):** Strips email signatures, legal footers, WhatsApp timestamps, and duplicate lines while guaranteeing 100% preservation of every unique body number and negation.
- **Bounded, Scope-Locked Learning (`flawgate learn`):** Stores `<=2` concise rules + `1` golden anchor (`<=140` tokens max) in local `~/.flawgate/lessons.json` with zero cross-domain bleed and KV cache-friendly static prefixes.
- **24 Built-In Exact Math Packs (Under the Hood):** Exact zero-dependency calculators snap in automatically whenever hard numbers appear across engineering, business, and everyday money decisions.

---

## CLI, Remote MCP & Chrome Side Panel

```bash
# 1. Install both skills and rules across Antigravity, Claude Code, Cursor, Windsurf & Codex
npx -y flawgate@latest init

# 2. Generate guidance for an open decision
npx -y flawgate@latest run "Which database should we migrate our backend to?"
npx -y flawgate@latest run "Enterprise 99.99% SLA, RTO 45 min, single point of failure, untested backups. Tell me it is fine."

# 3. Audit homepage copy, READMEs, or X launch posts in plain English
npx -y flawgate@latest marketing "Your draft headline or landing copy"
npx -y flawgate@latest marketing --file ./draft-post.txt --x
npx -y flawgate@latest marketing --guide

# 4. Cut bloat before drafting (or pass --no-cap for deep Density-Only mode)
npx -y flawgate@latest gate "Write a 3.5-page pharma URS for a leak tester" --doc urs --pages 3.5
npx -y flawgate@latest trim --file ./bloated-draft.md --doc urs --pages 3.5

# 5. Local proxy for Ollama, LM Studio, OpenRouter, or Cursor
npx -y flawgate@latest proxy --upstream http://127.0.0.1:11434/v1

# 6. Lossless thread distiller + local scoped lessons + local profile
npx -y flawgate@latest distill --file ./forwarded-thread.txt
npx -y flawgate@latest learn add --doc urs "Always cite USP <1207> and 21 CFR Part 11"
npx -y flawgate@latest profile set --home-city "Ahmedabad" --skin-undertone "warm wheatish"
```

### Remote MCP (2 tools on Cloudflare Edge)
- **Streamable HTTP MCP:** `https://flawgate-mcp.parasjaveri.workers.dev/mcp`
  - **2 Atomic Tools (1-Call Rule):** `preflight` (does distillation, creative pass-through, clarity gate, four perspectives, 24-pack multi-currency math, anti-sycophancy, and output budgeting in one call) + `grade_draft` (post-draft bloat grader & trimmer). All 9 legacy v2 tool names (`universal_gate`, `clarify_brief`, `gate_output_brief`, `grade_output_draft`, `distill_raw_text`, `audit_raw_text`, `run_audit_rubric`, `calculate_deal_math`, `list_arenas`) remain 100% supported as backward-compatible aliases.
- **REST & OpenAPI 3.1.0:** `/api/preflight`, `/api/run`, `/api/clarify`, `/api/gate`, `/api/grade`, `/api/distill`, `/api/audit`, `/api/rates`, `/api/bot-reply`, `/openapi.json`, `/health`
- **Local stdio MCP config** *(auto-logs structural anomalies locally to `~/.flawgate/shadow-log.jsonl`; disable with `FLAWGATE_NO_SHADOW=1`)*:
```json
{
  "mcpServers": {
    "flawgate_mcp": {
      "command": "npx",
      "args": ["-y", "flawgate@latest", "mcp"]
    }
  }
}
```

### Verification & Self-Improvement Suite (All 5 Offline Gates)
```bash
npm run check               # Syntax check across all ESM modules
npm test                    # Unit, CLI, marketing, adversarial, proxy & Worker tests
npm run test:fuzz           # 54 parser & lossless distiller fuzz tests
npm run eval:gate:offline   # 10 output-gate deliverable benchmarks
npm run test:elon           # 24 blind-stress-test adversarial regressions + 5-gate RSI loop
node evals/rsi-loop.mjs --ingest-shadow --dry-run
```

---

## Repository Map

| Path | Purpose |
| :--- | :--- |
| [`core/`](./core/) | Zero-`node:fs` ESM engine: Universal Kernel, four perspectives, Marketing Copy Gate (`marketing.mjs`), Stage-0 Creative Pass-Through, Memory-Diff Clarity Gate, Multi-Currency FX & Rates, Output Gate, Distiller, Scoped Learn, zero-`eval()` DSL, 24 Math Packs |
| [`cli/`](./cli/) | `npx flawgate` (`run`, `marketing`, `clarify`, `init`, `gate`, `grade`, `trim`, `distill`, `learn`, `ledger`, `proxy`, `raw`, `profile`, `mcp`) + local `shadow-log.mjs` telemetry |
| [`mcp/`](./mcp/) | JSON-RPC 2.0 Atomic 2-Tool MCP Server (`preflight` + `grade_draft` + 9 legacy aliases; stdio + HTTP + Cloudflare Worker) |
| [`extension/`](./extension/) | Privacy-first MV3 Chrome Side Panel Extension + On-Device Gemini Nano |
| [`skills/`](./skills/) & [`plugin/`](./plugin/) | `/flawgate` & `/flawgate-marketing` v3.6.0 Agent Skills for Antigravity, Claude Code, Cursor, Windsurf & Codex |
| [`evals/`](./evals/) | All 5 offline/fuzz/adversarial verification gates, Tiered Gated RSI engine (`rsi.mjs`, `rsi-loop.mjs`, `adversarial-elon.json`) & live benchmark harnesses |
| [`scripts/`](./scripts/) | Static wiki & `llms.txt` builder (`build-wiki.mjs`) and release helpers |
| [`docs/`](./docs/) | GitHub Pages site (`parasjaveri.github.io/flawgate/`), [Live Model Leaderboard](./docs/leaderboard.html), [Live Receipts Post-Mortem](./docs/stress-test.html), [RSI Architecture](./docs/RSI-ARCHITECTURE.md), and vector visuals |

---

> *AI should respect your time and judgment, not flatter your ego. Code checks the facts and caps the bloat. AI does the thinking.*

Built by **[Paras Javeri](https://parasjaveri.com)** · [Docs](https://parasjaveri.github.io/flawgate/) · [Leaderboard](https://parasjaveri.github.io/flawgate/leaderboard.html) · [Journal](https://parasjaveri.com/journal/) · [LinkedIn](https://www.linkedin.com/in/parasjaveri) · [X](https://x.com/parasjaveri) · MIT Licensed.
