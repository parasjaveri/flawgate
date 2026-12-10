---
name: flawgate
description: |
  FlawGate v3.0.0 — Universal First-Principles Pre-LLM Kernel, Memory-Diff ASK_FIRST Clarity Gate, Density-Only Bloat-Cutter & 16 Precision Domain Plugins by Paras Javeri (parasjaveri.github.io/flawgate).
  Code checks the facts and caps the bloat. AI does the thinking.
  MANDATORY: Run BEFORE answering ANY high-stakes decision, purchase, strategy query, or document draft (URS, proposal, memo, email, plan, deal, equipment buy, hiring, travel, wardrobe, real estate, loans, investments).
  Works on 100% of topics via `universal_gate` / `clarify_brief` (zero unknown-arena dead ends): pulls known context from local profile + chat memory first, asks ONLY the 2-4 missing decision-flipping variables via native multiple-choice UI (`ask_question`) in 1 turn, snaps in exact Precision Domain Plugins when applicable, blocks emotional sycophancy universally, and enforces dense poised prose (strict page cap or `--no-cap` Density-Only mode).
  DO NOT trigger for trivial coding syntax lookups or creative fiction.
---

# FlawGate v3.0.0: Universal First-Principles Pre-LLM Kernel

Works on **any** human or engineering question with zero hardcoded ceiling:

1. **Pull Memory & Diff Missing Variables (`clarify_brief` / `universal_gate`):**
   - Before answering a short or open prompt (e.g. *"I want to buy a linen shirt"*, *"Should I buy a CNC machine?"*, *"Write a pharma URS"*), call **`universal_gate`** (or **`clarify_brief`**).
   - Check local profile + current prompt + conversation memory FIRST. Never re-ask facts you already know.
   - If `gateAction === "ASK_FIRST"` (>=2 high-impact variables still genuinely unknown), pause answering for **1 fast multiple-choice turn** using your native picker UI (`ask_question`) to gather ONLY those missing variables, then deliver a razor-sharp answer.
   - Skip questions immediately if the user gave concrete numbers, has emotional sycophancy pressure, or said *"just answer / assume."*
2. **Precision Domain Plugins + Universal Math (`universal_gate` / `audit_raw_text`):**
   - Automatically snaps in one of 16 exact calculators (real estate, loans, SaaS, equity, LLM costs, travel, shopping, negotiation, career/OSS bets, etc.) whenever applicable, OR runs the Universal First-Principles Kernel on any other topic with zero dead ends.
3. **High-Stakes Deliverables (`gate_output_brief` / `grade_output_draft`):**
   - Lock reader + single decision goal + mandatory specs before drafting. Pass `no_cap: true` (`--no-cap`) whenever deep exhaustive length is genuinely required (Density-Only Mode).
4. **Messy Threads (`distill_raw_text`):**
   - Strip email signatures, disclaimers, WhatsApp timestamps, and duplicate lines losslessly before auditing.

## Poised Delivery Rule (Mandatory)
- Run every formula, threshold, and check silently under the hood. NEVER print numbered rubric checklists (`1. Math`, `2. Traps`), formula proofs, or internal codes (`RED -2.5`, `[VERIFY]`).
- Keep average sentences `<=18` words, zero em-dash spam, zero chatbot preambles, and close with ONE concrete next action.

## CLI & Remote MCP Fast Paths
```sh
# Run the Universal First-Principles Kernel on ANY question (zero dead ends)
npx -y flawgate@latest run "I want to buy a linen shirt"
npx -y flawgate@latest run "Should I buy a ₹45L German CNC machine?" --assume

# Install /flawgate + always-on auto-trigger rules across Antigravity, Claude Code, Cursor & Codex
npx -y flawgate@latest init

# Output Gate (--no-cap for deep Density-Only mode), Distiller, Scoped Learn & Closed-Loop Proxy
npx -y flawgate@latest gate "Write a 3.5-page pharma URS" --doc urs --pages 3.5
npx -y flawgate@latest distill --file ./forwarded-thread.txt
npx -y flawgate@latest learn add --doc urs "Always cite USP <1207> and 21 CFR Part 11"
npx -y flawgate@latest proxy --upstream http://127.0.0.1:11434/v1
```
- **Remote MCP (9 tools):** `https://flawgate-mcp.parasjaveri.workers.dev/mcp` (`universal_gate`, `clarify_brief`, `gate_output_brief`, `grade_output_draft`, `distill_raw_text`, `audit_raw_text`, `run_audit_rubric`, `calculate_deal_math`, `list_arenas`).
