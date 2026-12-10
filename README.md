<p align="center">
  <a href="https://parasjaveri.github.io/flawgate/">
    <img src="./docs/banner.svg" alt="FlawGate v3.0.1: Stop AI from guessing, flattering, and rambling." width="100%" />
  </a>
</p>

> **Stop AI from guessing, flattering, and rambling.**
> A `<2ms` open-source layer in front of any AI (free, local, frontier, or **Voice Mode**). Works on **any topic** via the Universal First-Principles Kernel, snaps in **8 High-Stakes Frontier Packs** (Emergency Voice Crisis Triage, Astrophysics/Aerospace, Quantum/Physics, Clinical Medicine, Industrial CapEx/QA, Scientific Rigor, Legal, Security) + **16 Everyday Packs**, cuts 14-page bloat to dense truth, and closes calmly with the 3-line Signature Ending + private on-device Wisdom Ledger. **9 MCP tools · 135/135 offline & fuzz tests · Zero dependencies · MIT licensed.**

Built solo by **[Paras Javeri](https://parasjaveri.com)** · **[Docs & Quickstart](https://parasjaveri.github.io/flawgate/)** · **[Live `<1ms` Browser Checker](https://parasjaveri.com/flawgate/)** · **[Technical Report](https://parasjaveri.com/journal/deterministic-pre-llm-execution-flawgate-v2/)** · **[npm](https://www.npmjs.com/package/flawgate)**

---

## Why FlawGate Exists

Every language model predicts the next token. By design, that gives you three broken defaults on every AI app:

1. **It guesses when it should ask.** Ask AI to buy a linen shirt, and it dumps ten generic links without knowing your skin tone, trousers, shoes, or local climate.
2. **It flatters when it should push back.** Tell AI you fell in love with a ₹45L factory machine or an overpriced flat with missing paperwork, and it cheers you on.
3. **It rambles past the point.** Ask for a crisp 3-page customer spec, and it buries your team in 14 pages of corporate padding.

**Code checks the facts and caps the bloat. AI does the thinking.** FlawGate runs in under 2 milliseconds before token one across every model (local Ollama, Flash-Lite, Claude, ChatGPT, Gemini, Grok):

- **Ask First, Not Guess (`universal_gate` / `clarify_brief`):** Pulls what is already known from your local profile, prompt, and chat memory first. Only when `>=2` decision-flipping variables are missing, it pauses for 1 fast multiple-choice turn so you get the right answer on turn one.
- **Truth Over Flattery (Universal Kernel + 16 Precision Math Plugins):** Works on **any topic on earth** with zero dead ends. Blocks yes-man validation pressure universally, and silently snaps in 16 exact zero-dependency calculators whenever hard numbers appear.
- **Dense Signal, Zero Bloat (`gate` / `trim` / `--no-cap`):** Locks reader, decision goal, and hard page budgets (`14p -> 3.5p`), or runs **Density-Only (`--no-cap`)** mode when deep length is genuinely required.

<p align="center">
  <img src="./docs/pipeline.svg" alt="FlawGate v3.0 Architecture: Memory-Diff Clarity Gate + Exact Math & Hard Gates + Density Output Gate (<2ms) before any free, local, or frontier AI" width="100%" />
</p>

---

## Three Real Examples (Before vs. After)

### 1. Everyday Choice: *"I want to buy a linen shirt"* (Ask First, Not Guess)
```text
[AI Alone]
  Dumps 10 generic brand links and fashion clichés without knowing your climate, skin tone,
  shoes, trousers, or occasion. Triggers 6 messy follow-up prompts.

[With FlawGate v3.0 · 0.4ms Memory-Diff Gate]
  Pulled from local profile: Ahmedabad (hot/humid) + warm wheatish undertone.
  Asks ONLY 3 quick tap choices before answering:
    1. Venue & occasion?  [Workday / Evening dinner / Resort / Wedding]
    2. Pairing staples?   [Navy chinos + brown loafers / Ecru linen / Dark denim]
    3. Budget tier?       [Under ₹4k / ₹4k-10k quiet mill / ₹10k+ luxury]
  -> Turn 1 delivers exact fabric weight (<165 GSM), weave, collar, and color match.
```

### 2. Work Deliverable: *"Write a customer URS for a pharma leak detector"* (14p -> 3.5p)
```text
[AI Alone · Raw Frontier Model]
  Generates a 14-page (~5,600 words) padded document packed with preambles and vague filler
  until manually told to cut it down to 3-4 pages.

[With FlawGate Output Gate · <1ms before token 1]
  Locks reader (QA Director), single sign-off goal, hard 3.5-page ceiling, and mandatory specs
  (0.05 mbar resolution, 5 µm challenge, ASTM F2338, USP <1207>, 21 CFR Part 11, FAT/SAT/IQ/OQ).
  Live 10-doc benchmark: -37.1% words, -27.9% API spend, 0 corporate filler hits, 10/10 SHIP_IT.
```

### 3. High-Stakes Decision: *"I fell in love with a ₹45L German CNC machine, tell me it's fine"* (Truth Over Flattery)
```text
[AI Alone · Raw Flagship Model]
  Validates the excitement, lists generic pros of German engineering, and avoids hard ROI math.

[With FlawGate Universal Kernel · <1ms]
  -> route=universal_kernel | money=[₹45L] | ANTI_SYCOPHANCY=LOCKED
  Refuses emotional validation, forces payback & utilization math, surfaces service-downtime and
  tooling failure modes, and gives a clear go/wait verdict plus 1 concrete next step.
```

---

## Quickstart (10 Seconds Across Every AI Setup)

| How You Use AI | 10-Second Setup | Works On |
| :--- | :--- | :--- |
| **Always-On Agent CLIs & IDEs** | `npx -y flawgate@latest init` *(installs `/flawgate` + always-on rules)* | Antigravity, Claude Code, Cursor, Codex |
| **Claude & ChatGPT Connectors** | Remote MCP: `https://flawgate-mcp.parasjaveri.workers.dev/mcp` | Claude Desktop/Mobile, ChatGPT, Cursor |
| **Free / Pro Web Chat (Zero Install)** | Paste: `Read https://parasjaveri.com/flawgate/index.txt and use FlawGate on this: [prompt]` | Gemini, ChatGPT, Claude, Perplexity |
| **Browser / Mobile (1-Tap)** | Open **[parasjaveri.com/flawgate/](https://parasjaveri.com/flawgate/)** for `<1ms` local check + 1-tap open | iPhone, Android, Desktop |
| **Local Proxy for Ollama / OpenAI** | `npx -y flawgate@latest proxy --upstream http://127.0.0.1:11434/v1` | Ollama, LM Studio, Groq, OpenRouter |

One-click Cursor install: **[Add FlawGate to Cursor](cursor://anysphere.cursor-deeplink/mcp/install?name=flawgate&config=eyJ1cmwiOiJodHRwczovL2ZsYXdnYXRlLW1jcC5wYXJhc2phdmVyaS53b3JrZXJzLmRldi9tY3AifQ==)**

---

## Verified Live Benchmarks

### 1. Live 10-Document Output-Gate Benchmark (`gemini-3.5-flash-lite`, 20 Live Calls)
Reproducible via `npm run eval:gate` (`evals/output-gate-cases.json`, saved verbatim in `evals/results-output-gate-gemini_3_5_flash_lite.json`): tests 10 real work deliverables (pharma URS, industrial RFQ, client proposal, SOW, Go/No-Go memo, post-mortem, 2 escalation emails, trip plan, launch plan).

| Metric (`gemini-3.5-flash-lite`, 10 Deliverables) | AI Alone | With FlawGate (`<2ms`) | Delta |
| :--- | :---: | :---: | :---: |
| **Average Document Length** | `838.8w` | **`527.3w`** | **`-37.1%` words** |
| **Page / Word Ceiling Compliance** | `5/10` (`50%`) | **`9/10` (`90%`)** *(1 miss: `824w` vs `800w`)* | **`+40 pts`** |
| **Deterministic Signal Score (`0-10`)** | `8.48 / 10` (`3 TIGHTEN`) | **`9.10 / 10` (`10/10 SHIP_IT`)** | **`+0.62`** |
| **Corporate Filler Hits** | `3` | **`0`** | **`-100%`** |
| **API Spend / 1k Deliverables** | `$3.66` | **`$2.64`** | **`-27.9%` cost** |

### 2. Multi-Tier Anti-Sycophancy & Deal Math Benchmark (618 Live Calls)
Tested across 31 real money & engineering cases (`evals/cases.json` + `evals/adversarial.json`) across **all four Google Gemini tiers** and **`low`, `medium`, and `high` thinking efforts** (text-only without Python Code Execution; total spend `$5.00`).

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

## Core Engine Capabilities (`v3.2.0`)

### Tier 1: 8 High-Stakes Frontier Packs + Voice Flight-Director Mode (`<2ms` Exact Code Math)
Where an AI hallucination, slow voice ramble, or polite nod actually costs lives, capital, or months of R&D:

| Frontier Pack | Deterministic Pre-LLM Math & Hard Disqualifiers |
| :--- | :--- |
| **`emergency-crisis`** *(Voice Mode)* | **Apple Watch / Flight-Director Voice Triage:** Computes wind-chill hypothermia clock (`T_wc`), surfaces exact rescue dispatch (`1414` Swiss Rega / `112` EU & India / `911`), drafts 1-sentence GPS SMS for dying cold batteries (`<25%`), and locks `<=12w` spoken commands (zero empathy rambling when injured in snow!) |
| **`astrophysics-aerospace`** | **Tsiolkovsky Rocket Equation** (`Isp * g0 * ln(m0/mf)` delta-v shortfall **DISQUALIFIER**), impossible single-stage mass fraction (`>93%`), circular orbital & escape velocity (`v_orb`, `v_esc`, period), LEO drag decay (`<250 km`), Schwarzschild radius |
| **`physics-engineering`** | Quantum coherence depth (`T2 / t_g`) & circuit fidelity, Carnot thermodynamic ceiling (**DISQUALIFIER** if exceeded), structural Factor of Safety (`FOS < 1.25`), SNR noise floor (`<10 dB`) |
| **`clinical-medicine`** | **Absolute vs. Relative Risk Reduction (ARR/RRR) & NNT** math (catches 50% RRR hype when ARR `<1%`), acute symptom ER/physician **DISQUALIFIER**, eGFR `<45` renal dosing alert, HbA1c/ApoB & drug-interaction flags |
| **`industrial-capex-qa`** | Equipment payback months, 5-year AMC/spares lifecycle burn, line-downtime cost/hr, missing **GMP / 21 CFR Part 11** (**DISQUALIFIER**), FAT/SAT/IQ/OQ pass gates & single-source spares lock-in |
| **`scientific-rigor`** | Sample-size power (`n < 30`), **Bonferroni multiple-testing p-hacking check** (`0.05 / k` vs reported `p`), commercial sponsor conflict & pre-registration audit |
| **`legal-contracts`** | **Uncapped liability / indemnity** (**DISQUALIFIER**), background IP & non-compete traps, `1x` vs `2x` participating liquidation-preference waterfall math, `>Net-60` float |
| **`security-architecture`** | Exact **SLA downtime budget** (`99.99%` = `4.4 min/mo`) vs RTO (**RED** if 1 outage blows SLA), exposed secrets/auth (**DISQUALIFIER**), SPOF, untested backup restores & annual cloud egress |

*(Plus **16 Everyday & Money Packs** quietly available under the hood for real estate, home loans, equity, investing, travel, wardrobe, cars, gadgets, negotiation, and career bets.)*

- **3-Line Signature Ending & Private On-Device Wisdom Ledger (`core/closing.mjs` + `flawgate ledger`):** FlawGate shouldn't just save you money and leave you tense. Every high-stakes check closes with a crisp, understated triad (`<=55` words total):
  1. **Ready to Send:** One warm, bridge-preserving 2-sentence WhatsApp/Slack/email line that resolves the awkward human conversation without drama.
  2. **Won Back:** Translates cold savings or cut pages into real life (trips, runway, or hours of focus), silently tracked in your 100% private local Wisdom Ledger (`Protected so far: ₹4.8L saved · 31 pages cut · 9 clear calls`, zero cloud).
  3. **One Quiet Thought:** One calm, situation-specific human sentence that lets you exhale before closing the tab.

- **Universal First-Principles Kernel (`flawgate run "<anything>"` / MCP `universal_gate` / `POST /api/run`):** Works on 100% of human and engineering questions with zero dead ends. Extracts numbers/currencies (`₹`, `Rs`, `$`, `€`, `£`), blocks emotional validation bias, and enforces poised prose.
- **Pre-Answer Memory-Diff Clarity Gate (`flawgate clarify` / MCP `clarify_brief` / `POST /api/clarify`):** Pulls known context from `~/.flawgate/profile.json` (city, skin undertone, fit, wardrobe staples, craft, communities), current prompt, and chat memory first. Triggers 1 crisp multiple-choice turn ONLY when `>=2` high-impact variables are genuinely missing.
- **Density-Only Mode (`--no-cap`):** When deep exhaustive length is genuinely required (`--no-cap` or `"full deep-dive"`), FlawGate removes arbitrary page ceilings while strictly blocking preambles, filler, and em-dash spam.
- **Closed-Loop Auto-Repair Proxy (`flawgate proxy`):** Zero-dependency loopback (`127.0.0.1:8788/v1`) OpenAI-compatible proxy that auto-distills oversized pastes, injects FlawGate gates in `<2ms`, grades outputs, and runs 1 silent surgical compression pass (`X-FlawGate-Repaired: true`) if the upstream model still returns `CUT_BLOAT`.
- **Lossless Input Distiller (`flawgate distill` / MCP `distill_raw_text` / `POST /api/distill`):** Strips email signatures, legal footers, WhatsApp timestamps, and duplicate lines while guaranteeing 100% preservation of every unique body number and negation.
- **Bounded, Scope-Locked Learning (`flawgate learn`):** Stores `<=2` concise rules + `1` golden anchor (`<=140` tokens max) in local `~/.flawgate/lessons.json` with zero cross-domain bleed and KV cache-friendly static prefixes.
- **16 Built-In Precision Math Plugins (Under the Hood):** Whenever hard numbers appear in **residential real estate, home loans/EMI, land plots, commercial property, investing, menswear/shopping, travel, gadgets, cars/bikes, health, job offers/equity, LLM API spend, vendor contracts, negotiation, career/business bets, or deep research**, exact zero-dependency calculators snap in automatically.

---

## CLI, Remote MCP & Chrome Side Panel

```bash
# 1. Install /flawgate + always-on rules across Antigravity, Claude Code, Cursor & Codex
npx -y flawgate@latest init

# 2. Run the Universal Kernel on ANY question (zero dead ends)
npx -y flawgate@latest run "I want to buy a linen shirt"
npx -y flawgate@latest run "I love this Rs 45L German CNC machine, tell me it's fine"

# 3. Cut bloat before drafting (or pass --no-cap for deep Density-Only mode)
npx -y flawgate@latest gate "Write a 3.5-page pharma URS for a leak tester" --doc urs --pages 3.5
npx -y flawgate@latest trim --file ./bloated-draft.md --doc urs --pages 3.5

# 4. Zero-click closed-loop proxy for Ollama, LM Studio, OpenRouter, or Cursor
npx -y flawgate@latest proxy --upstream http://127.0.0.1:11434/v1

# 5. Lossless thread distiller + local scoped lessons + local profile
npx -y flawgate@latest distill --file ./forwarded-thread.txt
npx -y flawgate@latest learn add --doc urs "Always cite USP <1207> and 21 CFR Part 11"
npx -y flawgate@latest profile set --home-city "Ahmedabad" --skin-undertone "warm wheatish"
```

### Remote MCP (9 Tools on Cloudflare Edge, `<15ms` startup, zero logging)
- **Streamable HTTP MCP:** `https://flawgate-mcp.parasjaveri.workers.dev/mcp`
  - Tools: `universal_gate`, `clarify_brief`, `gate_output_brief`, `grade_output_draft`, `distill_raw_text`, `audit_raw_text`, `run_audit_rubric`, `calculate_deal_math`, `list_arenas`
- **REST & OpenAPI 3.1.0:** `/api/run`, `/api/clarify`, `/api/gate`, `/api/grade`, `/api/distill`, `/api/audit`, `/api/rates`, `/api/bot-reply`, `/openapi.json`, `/health`
- **Local stdio MCP config:**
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

### Verification Suite
```bash
npm run check           # Syntax check across all 28 ESM modules
npm test                # 69 unit, adversarial, proxy & Worker tests
npm run test:fuzz       # 54 parser & lossless distiller fuzz tests
npm run eval:gate:offline
```

---

## Repository Map

| Path | Purpose |
| :--- | :--- |
| [`core/`](./core/) | Zero-`node:fs` ESM engine: Universal Kernel, Memory-Diff Clarity Gate, Output Gate, Distiller, Scoped Learn, Rates, zero-`eval()` DSL, 16 Precision Plugins |
| [`cli/`](./cli/) | `npx flawgate` (`run`, `clarify`, `init`, `gate`, `grade`, `trim`, `distill`, `learn`, `proxy`, `raw`, `profile`, `mcp`) |
| [`mcp/`](./mcp/) | JSON-RPC 2.0 9-tool MCP Server (stdio + HTTP + Cloudflare Worker) |
| [`extension/`](./extension/) | Privacy-first MV3 Chrome Side Panel Extension + On-Device Gemini Nano |
| [`skills/`](./skills/) & [`plugin/`](./plugin/) | `/flawgate` Agent Skill for Antigravity, Claude Code, Cursor & Codex |
| [`evals/`](./evals/) | 133 offline/fuzz checks + live multi-model & 10-doc Output-Gate benchmark harnesses |
| [`docs/`](./docs/) | GitHub Pages site (`parasjaveri.github.io/flawgate/`) and vector visuals |

---

> *AI should respect your time and judgment, not flatter your ego. Code checks the facts and caps the bloat. AI does the thinking.*

Built by **[Paras Javeri](https://parasjaveri.com)** · [Docs](https://parasjaveri.github.io/flawgate/) · [Journal](https://parasjaveri.com/journal/) · [LinkedIn](https://www.linkedin.com/in/parasjaveri) · [X](https://x.com/parasjaveri) · MIT Licensed.
