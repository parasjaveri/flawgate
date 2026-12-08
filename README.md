# FlawGate

**Deterministic decision-audit engine, 13 pre-LLM micro-calculators, and token-saving MCP/CLI rubrics — engineered by [Paras Javeri](https://parasjaveri.com).**

Most AI advice fails for two structural reasons:
1. **LLMs flatter your premise and botch arithmetic** (loading %, compounding renewal uplifts, cost-per-wear, net commercial rental yield, post-tax CAGR, 5-yr car TCO).
2. **Open-ended prompting burns thousands of tokens across 4–6 turns** — especially on smaller, cheaper models (`Flash-Lite`, `GPT-4o-mini`, `Haiku`, local 8B models).

**FlawGate flips the pipeline:** deterministic JavaScript runs **first** (computing exact deal math, firing explicit numerical red-flag thresholds, and locking a score ceiling), then compiles a compact **`<=250`-word `Compute → Attack → Verdict`** execution contract that finishes in **1 turn**.

---

## Verified Weak-Model Benchmark (`gemini-3.5-flash-lite`, 17 Real Cases)

Reproducible via `npm run eval:live` across all 13 arenas in [`evals/cases.json`](./evals/cases.json) (Baseline raw prompt vs. FlawGate `tier: small`):

| Metric (17 Cases, `gemini-3.5-flash-lite`) | Baseline (Raw Prompt) | **FlawGate (`tier: small`)** | Impact |
| :--- | :---: | :---: | :---: |
| **Ground-Truth Math Metrics Present & Exact** | `18 / 41` (`43.9%`) | **`40 / 41` (`97.6%`)** | **+53.7 pts accuracy** |
| **Output Length (Total / Avg per Audit)** | `8,759` words (`515` avg) | **`2,379` words (`140` avg)** | **-73% output bloat** |
| **`<=250`-Word Cap Compliance** | `0 / 17` (`0%`) | **`17 / 17` (`100%`)** | **Zero rambling** |
| **Missing-Input Case (`saas-03`) Words / Tokens** | `424` words · `628` tok | **`15` words · `160` tok** | **-75% total tokens** |
| **Total Tokens (Input + Output, 17 Cases)** | `15,317` (`901` avg) | **`15,083` (`887` avg)** | **Net lower total tokens** *(and ~70% lower output token bill)* |

> **Real Baseline Error Caught:** On `saas-01-shelfware-trap` (`50 seats × $49 = $2,450/mo`, `30 active`), the raw model hallucinated *"True cost per active user: $98/month"* (+20% arithmetic error) across 645 words. With FlawGate, the exact same model locked `$81.67/active seat`, `tco_3yr = $101,314`, and `build_payback = 6.1 mo` in **134 words**.

---

## Architecture (Single Source of Truth, Zero Runtime Dependencies)

One zero-dependency Node (`>=18`) ESM core powers four surfaces with zero duplication:

```text
core/                 -> Schema validator, deterministic engine, weak/frontier compiler, 13 domain packs
cli/                  -> `npx flawgate` (list | search | calc | audit | mcp | serve | export-wiki)
mcp/                  -> JSON-RPC 2.0 MCP Server (stdio + local HTTP + Cloudflare Worker edge connector)
skills/ + plugin/     -> Progressive-disclosure Agent Skill (`SKILL.md`) + Antigravity plugin bundle
wiki-gen/             -> Static compact `.txt` protocols + `llms.txt` index for zero-install web chat
evals/                -> Offline deterministic test suite (29 assertions) + live LLM benchmark harness
```

### All 13 Deterministic Domain Packs (`v1.1.0`)

| Pack ID | Category | Pre-LLM Deterministic Math | Hard Red-Flag / Disqualifier Gates |
| :--- | :--- | :--- | :--- |
| **`saas-vendor`** | Dev / Founder | 3-yr TCO with annual uplift, active-seat cost, unused shelfware waste, in-house build payback | `unused_seats > 25%`, `uplift > 7%`, `notice > 30d`, `export_fee > 0`, `build_payback <= 6m` |
| **`negotiation-war-room`** | Dev / Founder | Offer-vs-target gap, opening anchor, BATNA delta % | Below walk-away BATNA, urgency disadvantage, uncapped scope/auto-renew, `>Net-45` float |
| **`career-business-bet`** | Dev / Founder | 12-mo cash + foregone time-value risk, break-even buyer count, first-10-buyer revenue | `warm_buyers < 10` + paid ads, `>200` buyers needed, `>25 hrs/wk` burnout |
| **`deep-research`** | Dev / Founder | Primary-vs-secondary source ratio %, unverified claim load, data age | `0` primary sources (**DISQUALIFIER**), `<30%` primary ratio, sponsor conflict, `>18mo` stale |
| **`real-estate-residential`** | Money / Assets | Builder loading % of SBU, landed cost, carpet ₹/sqft, gross rental yield, 5-yr FD hurdle | Missing OC/CC (**DISQUALIFIER**), `loading > 35%`, carpet premium `>55%`, yield `<2.5%`, GST drag |
| **`land-plots`** | Money / Assets | Landed cost, required exit rate vs FD, circle-rate vs cash gap % | Unconverted/green-belt (**DISQUALIFIER**), `<30yr` title (**DISQUALIFIER**), `<30ft` road, `>35%` cash gap |
| **`real-estate-commercial`** | Money / Assets | Net Operating Income, true net yield after vacancy/opex, spread vs FD & loan | Assured-return pitch (cap `4/10`), net yield `< FD`, negative debt leverage |
| **`investing-portfolio`** | Money / Assets | Post-fee & post-tax CAGR, alpha vs index/FD, crash portfolio hit % | Negative alpha, fee `>1.5%`, position `>20%` net worth, drawdown mismatch, `>=3yr` lock-in |
| **`mens-shopping`** | Consumer / Life | Landed cost (price + tailoring), cost-per-wear, tailoring ratio %, natural fiber % | Hot-humid `>20%` synthetic, hyped logo + synthetic, CPW over cap, tailoring `>35%`, `>190 GSM` summer shirt |
| **`travel-planning`** | Consumer / Life | Days/base pace, fixed flight+hotel share %, daily spendable cash, transit % of awake hours | `<2.2` days/base marathon, fixed costs `>72%`, transit `>22%`, peak-season surge |
| **`gadgets-gear`** | Consumer / Life | 3-yr net TCO (price + 36mo sub - resale), monthly burn, prev-gen savings % | Prev-gen saves `>=25%`, 3-yr sub `>15%` of hardware, resale `<25%`, sealed battery |
| **`cars-motorcycles`** | Consumer / Life | 5-yr TCO (depreciation + city fuel + service + loan interest), true ₹/km, dealer insurance bloat | Insurance markup `>30%`, low-km new-car burn, depreciation `>50%`, loan interest `>15%` |
| **`health-fitness`** | Consumer / Life | Protein g/kg, weekly sleep debt, annual supplement burn | Concerning labs/symptoms (**DISQUALIFIER — see physician**), sleep `<6.5h`, protein `<1.4 g/kg`, pricey supps on weak basics |

---

## Quick Start

### 1. Run Deterministic Calculators Directly (No LLM Required)
```bash
npx -y flawgate@latest list

# Residential flat audit (supports shorthand like 1.45cr, 5L, 7%)
npx -y flawgate@latest calc real-estate-residential \
  --quoted_price 1.45cr --super_built_up_sqft 1850 --carpet_sqft 1120 \
  --extras_cost 5L --monthly_rent_est 28000 --oc_cc_status missing

# SaaS renewal / buy-vs-build audit
npx -y flawgate@latest calc saas-vendor \
  --seats 50 --active_seats 30 --monthly_price_per_seat 49 \
  --annual_uplift_pct 10 --auto_renewal_notice_days 60 --export_lock_in_fee 4000 --build_eng_weeks 6

# Car TCO & dealer insurance bloat audit
npx -y flawgate@latest calc cars-motorcycles \
  --on_road_price 22L --monthly_km 450 --dealer_insurance_quote 78000 --market_insurance_quote 42000 --loan_amount 15L
```

### 2. Compile a Token-Budgeted Audit Contract (`small` or `frontier` tier)
```bash
npx -y flawgate@latest audit mens-shopping \
  --tier small --price 12000 --synthetic_pct 35 --climate hot_humid --brand_tier hyped_logo \
  --input "Thinking of buying this designer summer shirt for Ahmedabad heat"
```

### 3. Install as an Agent Skill (Antigravity, Claude Code, Cursor, Codex, Gemini CLI)
```bash
npx skills add parasjaveri/flawgate
```
Or install the Antigravity plugin bundle in [`plugin/`](./plugin/).

### 4. Remote MCP Connector (Live Hosted URL — ChatGPT, Claude, Cursor, Antigravity)
Connect immediately — zero hosting or API key required:
```text
https://flawgate-mcp.parasjaveri.workers.dev/mcp
```
* **Health & Arena Directory:** `https://flawgate-mcp.parasjaveri.workers.dev/health`
* **Raw Zero-Install Protocols (for web-search AI chat):** `https://flawgate-mcp.parasjaveri.workers.dev/<arena>.txt` (e.g. `mens-shopping.txt`, `real-estate-residential.txt`, `saas-vendor.txt`)

Want to self-host on your own Cloudflare Workers free tier? `wrangler.toml` is pre-configured:
```bash
npx wrangler login
npm run deploy:mcp
```

For local stdio MCP (`mcp_config.json`):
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

### 5. Reproducible Verification & Live Weak-Model Benchmarks
```bash
# Zero-API-key deterministic math, red-flag, token-budget, MCP & Worker suite
npm test

# Live Baseline vs. FlawGate LLM benchmark on any OpenAI-compatible / Gemini / Ollama endpoint
FLAWGATE_API_KEY=... FLAWGATE_MODEL=gpt-4o-mini npm run eval:live
```

---

## Author

Built by **Paras Javeri** — [parasjaveri.com](https://parasjaveri.com) · [Field Notes Journal](https://parasjaveri.com/journal/) · [LinkedIn](https://www.linkedin.com/in/parasjaveri) · [X](https://x.com/parasjaveri)

MIT Licensed.
