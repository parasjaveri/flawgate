# FlawGate

**Deterministic decision-audit engine, pre-LLM micro-calculators, and token-saving MCP/CLI rubrics — engineered by [Paras Javeri](https://parasjaveri.com).**

Most AI advice fails for two structural reasons:
1. **LLMs flatter your premise and botch arithmetic** (loading %, compounding renewal uplifts, cost-per-wear, rental yield vs. risk-free hurdles).
2. **Open-ended prompting burns thousands of tokens across 4–6 turns** — especially on smaller, cheaper models (`Flash-Lite`, `GPT-4o-mini`, `Haiku`, local 8B models).

**FlawGate flips the pipeline:** deterministic JavaScript runs **first** (computing exact deal math, firing explicit numerical red-flag thresholds, and locking a score ceiling), then compiles a compact **`<=250`-word `Compute → Attack → Verdict`** execution contract that finishes in **1 turn**.

---

## Architecture (Single Source of Truth, Zero Runtime Dependencies)

One zero-dependency Node (`>=18`) ESM core powers four surfaces with zero duplication:

```text
core/                 -> Schema validator, deterministic engine, weak/frontier compiler, domain packs
cli/                  -> `npx flawgate` (list | search | calc | audit | mcp | serve | export-wiki)
mcp/                  -> JSON-RPC 2.0 MCP Server (stdio + local HTTP + Cloudflare Worker edge connector)
skills/ + plugin/     -> Progressive-disclosure Agent Skill (`SKILL.md`) + Antigravity plugin bundle
wiki-gen/             -> Static ~200-token `.txt` protocols + `llms.txt` index for zero-install web chat
evals/                -> Offline deterministic test suite + reproducible live LLM benchmark harness
```

### Flagship v1 Packs
| Pack ID | Category | Deterministic Pre-LLM Math | Hard Red-Flag Thresholds |
| :--- | :--- | :--- | :--- |
| **`saas-vendor`** | Dev / Founder | 3-yr TCO with annual uplift, active-seat cost, unused shelfware waste, in-house build payback months | `unused_seat_pct > 25%` (`-2`), `annual_uplift_pct > 7%` (`-2.5`), `auto_renewal_notice > 30d` (`-1.5`), `export_lock_in_fee > 0` (`-2`), `build_payback <= 6m` (`-1.5`) |
| **`real-estate-residential`** | Money / Assets | Builder loading % of SBU, all-in landed cost, true carpet ₹/sqft, gross rental yield %, 5-yr FD hurdle | `oc_cc_status == missing` (**DISQUALIFIER**, cap `3/10`), `loading_pct > 35%` (`-3`), `carpet_rate_premium > 55%` (`-2`), `gross_yield < 2.5%` (`-1.5`), under-construction GST drag (`-1.5`) |
| **`mens-shopping`** | Consumer / Life | Landed cost (price + tailoring), exact cost-per-wear, tailoring ratio %, natural fiber % | `hot_humid && synthetic > 20%` (`-3`), `hyped_logo && synthetic > 15%` (`-2.5`), `cpw > cap` (`-2`), `tailoring_ratio > 35%` (`-1.5`), `summer shirt > 190 GSM` (`-1.5`) |

---

## Quick Start

### 1. Run Deterministic Calculators Directly (No LLM Required)
```bash
# SaaS renewal / buy-vs-build audit
npx -y flawgate@latest calc saas-vendor \
  --seats 50 --active_seats 30 --monthly_price_per_seat 49 \
  --annual_uplift_pct 10 --auto_renewal_notice_days 60 \
  --export_lock_in_fee 4000 --build_eng_weeks 6

# Residential flat audit (supports shorthand like 1.45cr, 5L, 7%)
npx -y flawgate@latest calc real-estate-residential \
  --quoted_price 1.45cr --super_built_up_sqft 1850 --carpet_sqft 1120 \
  --extras_cost 5L --monthly_rent_est 28000 --oc_cc_status missing

# Men's wardrobe value-per-wear audit
npx -y flawgate@latest calc mens-shopping \
  --price 12000 --tailoring_cost 1000 --synthetic_pct 35 \
  --fabric_gsm 210 --climate hot_humid --brand_tier hyped_logo
```

### 2. Compile a Token-Budgeted Audit Prompt (`small` or `frontier` tier)
```bash
npx -y flawgate@latest audit mens-shopping \
  --tier small \
  --price 12000 --synthetic_pct 35 --climate hot_humid --brand_tier hyped_logo \
  --input "Thinking of buying this designer summer shirt for Ahmedabad heat"
```

### 3. Install as an Agent Skill (Antigravity, Claude Code, Cursor, Codex, Gemini CLI)
```bash
npx skills add parasjaveri/flawgate
```
Or install the Antigravity plugin bundle in [`plugin/`](./plugin/).

### 4. Connect via MCP (Local Stdio or Remote Cloudflare Worker)
**Local stdio MCP (`mcp_config.json`):**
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
**Deploy free Remote Streamable HTTP MCP Connector on Cloudflare Workers:**
```bash
npx wrangler deploy mcp/worker.mjs --name flawgate-mcp --compatibility-date 2026-01-01
```
Then connect `https://<your-worker>.workers.dev/mcp` in ChatGPT Connectors, Claude Remote MCP, Cursor, or Antigravity.

### 5. Zero-Install Web Chat Invocation (Static `.txt` Protocols)
```bash
npm run wiki:build
```
Generates ~200-token `.txt` protocols (`saas-vendor.txt`, `real-estate-residential.txt`, `mens-shopping.txt`) plus `index.html` and an `llms.txt` block for `parasjaveri.com/flawgate/`.

---

## Reproducible Verification & Benchmarks

```bash
# Offline deterministic math, red-flag threshold, token-budget & MCP protocol test suite (0 API keys)
npm test

# Live Baseline vs. FlawGate LLM benchmark on any OpenAI-compatible / Gemini / Ollama endpoint
FLAWGATE_API_KEY=... FLAWGATE_MODEL=gpt-4o-mini npm run eval:live
```

---

## Author

Built by **Paras Javeri** — [parasjaveri.com](https://parasjaveri.com) · [Field Notes Journal](https://parasjaveri.com/journal/) · [LinkedIn](https://www.linkedin.com/in/parasjaveri) · [X](https://x.com/parasjaveri)

MIT Licensed.
