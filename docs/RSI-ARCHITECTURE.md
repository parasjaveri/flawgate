# FlawGate Tiered Gated RSI Architecture

> **Core Engineering Law:** Never let an AI system silently rewrite its own production weights, rules, or routing table. Every improvement must enter through a verifiable failure signature, pass a zero-regression verification gate, beat the baseline on hard adversarial probes, and land via a 1-click human merge.

## 1. The 4-Stage Tiered Gated RSI Flywheel

FlawGate separates **fast bounded adaptation** (scope-isolated lessons capped at `<=140` tokens) from **structural core upgrades** (sandboxed branch code patches) behind one ruthless deterministic + blind-judge gate (`regressions === 0 && adversarial_pass_delta > 0`).

```mermaid
flowchart TD
    S1["Stage 1: Shadow Telemetry & Blind-Judge Ingestion<br/>evals/rsi.mjs :: ingestAuditTrace()"]
    T1["7-Signature Failure Taxonomy<br/>routing_miss | false_ask_first | sycophancy_miss<br/>math_corruption | crisis_hijack | lexical_collision | output_bloat"]
    S2["Stage 2: Adversarial Mutator & Case Synthesizer<br/>evals/rsi.mjs :: synthesizeAdversarialMutations()"]
    E1["Permanent Regression Bank<br/>evals/adversarial-elon.json + Synthesized Mutants"]
    S3A["Stage 3A: Bounded Scoped Lesson Proposer<br/>evals/rsi.mjs :: extractBoundedLessonCandidates()<br/>Strict <=140 tok/scope via core/learn.mjs"]
    S3B["Stage 3B: Sandboxed Branch Code Patch<br/>git checkout -b rsi/cycle-* (main untouched)"]
    S4["Stage 4: Deterministic + Blind-Judge Promotion Gate<br/>evals/rsi-loop.mjs :: check + test + fuzz + output-gate + elon"]
    G{"regressions === 0<br/>AND<br/>adversarial_pass_delta > 0?"}
    REJECT["REJECT_REGRESSION<br/>Block merge & log failure diff"]
    PROMOTE["PROMOTE<br/>Human 1-Click Merge to main<br/>or --apply-lessons to ~/.flawgate/lessons.json"]

    S1 --> T1
    T1 --> S2
    S2 --> E1
    T1 --> S3A
    T1 --> S3B
    E1 --> S4
    S3A --> S4
    S3B --> S4
    S4 --> G
    G -- "No" --> REJECT
    G -- "Yes" --> PROMOTE
```

## 2. Stage-by-Stage Engineering Contract

### Stage 1 — Live Local Shadow Telemetry & Finite Failure Taxonomy (`cli/shadow-log.mjs` + `evals/rsi.mjs`)
- **Zero-cloud on-device capture (`cli/shadow-log.mjs`):** Wired directly into `mcp/stdio.mjs`, every local `preflight` or `grade_draft` call appends structural metadata and anomaly hints (`false_ask_first_short_prompt`, `high_draft_bloat`, `mixed_currency_detected`, `possible_crisis_hijack`, `routing_partial_inputs`) to `~/.flawgate/shadow-log.jsonl`.
  - **Privacy by default:** Raw user prompts are never written unless `FLAWGATE_SHADOW_RAW=1` is explicitly set; opt out completely with `FLAWGATE_NO_SHADOW=1`.
- **Pure zero-dependency classifier (`evals/rsi.mjs`):** Zero `node:fs` imports (runs identically in Node, Cloudflare Workers, and browsers). Ingests either blind-judge audit reports (`judge_report.json`) or local shadow logs (`--ingest-shadow`) via `ingestAuditTrace()`.
- Maps every escaped bug deterministically into 7 finite signatures:
  1. `routing_miss` — Prompt missed its true precision domain pack or hit an unrelated pack.
  2. `false_ask_first` — Creative, comedy, poetry, image-brief, or trivial coding prompt stalled behind a corporate quiz.
  3. `sycophancy_miss` — Subtle social proof, investor excitement, family emotion, or cheque/handshake commitment bypassed `ANTI_SYCOPHANCY`.
  4. `math_corruption` — Mixed-currency raw addition, Indian Lakh/Crore comma truncation, missed pending-OC 5% GST, or dropped frontier `derivedNotes`.
  5. `crisis_hijack` — Metaphorical idioms (`"killing us"`, `"getting dark"`, `"driving churn"`) hijacked crisis/voice mode, pronoun `"us"` mapped to US 911, or non-snow Indian emergencies defaulted to Ski Patrol.
  6. `lexical_collision` — Adjective `"brief"`, poetry `"haiku"`, or casual verb `"quote"` collided with drafting, LLM API cost, or proposal classifiers.
  7. `output_bloat` — Self-penalized corporate slop (`"leverage"`), raw `[VERIFY]` leaks in poised delivery, bullet-list sentence inflation, or forced `CLOSE_TRIAD` on creative/casual prompts.

### Stage 2 — Adversarial Mutator (`synthesizeAdversarialMutations`)
- Every escaped failure spawns deterministic mutation probes (currency swaps `GBP/INR/USD`, Bengaluru/Surat city variants, sonnet/comedy/coding mutants, bullet-list grader checks) so fixes cannot overfit to a single prompt phrasing.
- Permanent adversarial regressions live in `evals/adversarial-elon.json` (72 cases including 14 subscription scenarios and 26 everyday requests).

### Stage 3 — Sandboxed Dual-Track Proposal
- **Tier 1 (Fast, Reversible, Bounded Lessons):** `extractBoundedLessonCandidates()` produces strictly scope-isolated lessons (`arena:<id>` or `doc:<type>`), verified against `core/learn.mjs` so each scope stays `<=140` tokens with zero cross-arena contamination. Persisted only when explicitly requested via `--apply-lessons`.
- **Tier 2 (Structural Deterministic Code):** Code fixes to `core/parser.mjs`, `core/kernel.mjs`, `core/engine.mjs`, `core/packs/*`, and `core/output-gate.mjs` are proposed on an isolated `rsi/cycle-*` branch (`--propose-branch`) — never modifying `main` automatically.

### Stage 4 — Deterministic + Blind-Judge Promotion Gate (`evals/rsi-loop.mjs`)
Every cycle executes all 5 deterministic offline verification suites before computing `evaluatePromotionGate()`:

```bash
# Run full 5-gate RSI verification dry-run
npm run test:elon

# Ingest live local shadow telemetry (~/.flawgate/shadow-log.jsonl) & run all 5 gates
node evals/rsi-loop.mjs --ingest-shadow --dry-run

# Ingest a blind-judge report, synthesize mutants, extract <=140-tok lesson candidates, and run all gates
node evals/rsi-loop.mjs --ingest path/to/judge_report.json --dry-run

# Persist verified bounded lessons ONLY after 0 regressions + positive lift
node evals/rsi-loop.mjs --ingest path/to/judge_report.json --baseline-root ../trusted-previous-release --apply-lessons

# Prepare sandboxed branch workflow (never mutates main)
node evals/rsi-loop.mjs --ingest path/to/judge_report.json --dry-run --propose-branch
```

### Replay the previous release

Run both engines against the same fixed and generated cases. Use a trusted local checkout because the runner imports its JavaScript. The comparison records the IDs of fixes, regressions and cases that still fail.

~~~sh
node evals/rsi-loop.mjs --baseline-root ../trusted-previous-release --dry-run --json
~~~

Without a baseline, the runner can verify the current build, but cannot claim a gain or write lessons. Ingested failures select new probes. A failure count cannot establish how the earlier engine performed. A single lost case blocks promotion even when the overall pass count increases. The command runs offline and does not call an independent model judge. Review any proposed lessons separately before enabling them.

**Hard Promotion Invariant:**
- `regressions === 0` across all 5 offline verification suites: `npm run check` (all ESM modules), `npm test` (full unit, CLI, marketing, proxy & Worker suite), `npm run test:fuzz` (54 parser & distiller checks), `npm run eval:gate:offline` (10 deliverable benchmarks), and `evals/adversarial-elon.json` (72 fixed adversarial probes).
- `adversarial_pass_delta > 0` required for `PROMOTE`.
- Any failure triggers `REJECT_REGRESSION` with non-zero exit code.

---

## 3. Finding #0 Runbook: Upgrading Antigravity Local MCP (v2.2.1 -> v3.5.1)

### Root Cause
Blind-judge forensics confirmed a 3-way schema drift:
- **Antigravity local cached MCP** (`C:\Users\paras\.gemini\antigravity\mcp\flawgate\`): stuck on **v2.2.1** (6 legacy tools, 16 arenas; missing `preflight`, `grade_draft`, and all 8 frontier packs).
- **Installed Agent Skill** (`C:\Users\paras\.gemini\config\skills\flawgate\SKILL.md`): mandates **v3.5.1** 1-call `preflight` and `grade_draft`.
- **Source Repository** (`c:\Users\paras\Desktop\Codes\_external-projects\flawgate`): **v3.5.1** (2 atomic tools `preflight`/`grade_draft` + 9 backward-compatible legacy aliases + 24 packs).

### Exact Upgrade Steps (Local Stdio or Remote Cloudflare Worker)

1. **Point Antigravity's MCP server config (`mcp_config.json`) directly at local v3.5.1 `mcp/stdio.mjs`** (zero network latency, always tracks local repo):
   ```json
   {
     "mcpServers": {
       "flawgate": {
         "command": "node",
         "args": [
           "c:\\Users\\paras\\Desktop\\Codes\\_external-projects\\flawgate\\mcp\\stdio.mjs"
         ]
       }
     }
   }
   ```
   *(Or for remote Streamable HTTP, deploy the latest worker with `npm run deploy:mcp` and point Antigravity at `https://flawgate-mcp.parasjaveri.workers.dev/mcp`.)*

2. **Flush stale v2.2.1 cached tool schemas** in `C:\Users\paras\.gemini\antigravity\mcp\flawgate\` and reload MCP servers in Antigravity so tool discovery re-queries `tools/list`.

3. **Verify v3.5.1 atomic schema registration** from PowerShell:
   ```powershell
   $init = '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}'
   $list = '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'
   "$init`n$list" | node "c:\Users\paras\Desktop\Codes\_external-projects\flawgate\mcp\stdio.mjs"
   ```
   Confirm:
   - `serverInfo.version === "3.5.1"`
   - `tools` returns exactly `["preflight", "grade_draft"]` (with all 9 legacy v2 tool names still honored transparently inside `tools/call`).

4. **Sync `SKILL.md` version label** (`C:\Users\paras\.gemini\config\skills\flawgate\SKILL.md`) to `v3.5.1` once the MCP server is reloaded so skill instructions, MCP schemas, and core engine stay 100% locked in version parity.
