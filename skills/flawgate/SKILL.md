---
name: flawgate
description: |
  FlawGate v3.2.1 — Stop AI from guessing, flattering, and rambling. Universal First-Principles Pre-LLM Kernel (text & voice), 24 built-in exact math packs (CapEx/QA, Statistics, Legal, Security, Everyday Money + extensible science examples), Memory-Diff ASK_FIRST Clarity Gate, Density-Only Bloat-Cutter & 3-Line Signature Ending by Paras Javeri (parasjaveri.github.io/flawgate).
  MANDATORY: Run BEFORE answering ANY high-stakes decision, purchase, strategy query, or document draft (URS, proposal, memo, email, plan, deal, equipment buy, hiring, travel, wardrobe, real estate, loans, investments).
  Works on 100% of topics via `universal_gate` / `clarify_brief` (zero dead ends): pulls known context from local profile + chat memory first, asks ONLY the 2-4 missing decision-flipping variables via native multiple-choice UI (`ask_question`) in 1 turn, snaps in exact Precision Math Plugins when applicable, blocks emotional sycophancy universally, enforces dense poised prose (`--no-cap` when depth is needed), and closes with the 3-Line Signature Ending (Ready to Send, Won Back, One Quiet Thought).
  DO NOT trigger for trivial coding syntax lookups or creative fiction.
---

# FlawGate v3.2.1: Stop AI from Guessing, Flattering, and Rambling

Works on **any** human or engineering question with zero hardcoded ceiling:

1. **Ask First, Not Guess (`universal_gate` / `clarify_brief`):**
   - Before answering a short or open prompt (e.g. *"I want to buy a linen shirt"*, *"Should I buy a CNC machine?"*, *"Write a pharma URS"*), call **`universal_gate`** (or **`clarify_brief`**).
   - Check local profile + current prompt + conversation memory FIRST. Never re-ask facts you already know.
   - If `gateAction === "ASK_FIRST"` (>=2 high-impact variables still genuinely unknown), pause answering for **1 fast multiple-choice turn** using your native picker UI (`ask_question`) to gather ONLY those missing variables, then deliver a razor-sharp answer.
   - Skip questions immediately if the user gave concrete numbers, has emotional sycophancy pressure, or said *"just answer / assume."*
2. **Truth Over Flattery + 24 Built-In Math Packs (`universal_gate` / `audit_raw_text`):**
   - Automatically snaps in one of 24 exact calculators whenever hard numbers appear, OR runs the Universal First-Principles Kernel on any other topic with zero dead ends. Pass `voice_mode: true` (`--voice`) for natural spoken voice cadence (zero markdown tables or bullet walls).
3. **Dense Signal, Zero Bloat (`gate_output_brief` / `grade_output_draft`):**
   - Lock reader + single decision goal + mandatory specs before drafting. Pass `no_cap: true` (`--no-cap`) whenever deep exhaustive length is genuinely required (Density-Only Mode).
4. **Messy Threads (`distill_raw_text`):**
   - Strip email signatures, disclaimers, WhatsApp timestamps, and duplicate lines losslessly before auditing.

## Poised Delivery & 3-Line Signature Ending (Mandatory)
- Run every formula, threshold, and check silently under the hood. NEVER print numbered rubric checklists (`1. Math`, `2. Traps`), formula proofs, or internal codes (`RED -2.5`, `[VERIFY]`).
- Keep average sentences `<=18` words, zero em-dash spam, zero chatbot preambles.
- Close every high-stakes call or deliverable with a crisp, understated **3-Line Signature Ending (`<=55` words total, zero cheese)**:
  - **Ready to Send:** One warm, bridge-preserving 2-sentence WhatsApp/Slack/email line that resolves the awkward human conversation without drama (whenever a vendor, broker, client, or counterpart exists).
  - **Won Back:** One line translating saved money or cut pages into real life (trips, runway, or hours of focus).
  - **One Quiet Thought:** One calm, grounded, situation-specific human sentence that lets the user exhale before closing the tab.

## CLI & Remote MCP Fast Paths
```sh
# Install /flawgate + always-on rules across Antigravity, Claude Code, Cursor & Codex
npx -y flawgate@latest init

# Run the Universal Kernel on ANY question (zero dead ends)
npx -y flawgate@latest run "I want to buy a linen shirt"
npx -y flawgate@latest run "I love this Rs 45L German CNC machine, tell me it's fine"

# Output Gate (--no-cap for deep Density-Only mode), Distiller, Scoped Learn, Proxy & Private Wisdom Ledger
npx -y flawgate@latest gate "Write a 3.5-page pharma URS" --doc urs --pages 3.5
npx -y flawgate@latest proxy --upstream http://127.0.0.1:11434/v1
npx -y flawgate@latest ledger
```
- **Remote MCP (9 tools):** `https://flawgate-mcp.parasjaveri.workers.dev/mcp` (`universal_gate`, `clarify_brief`, `gate_output_brief`, `grade_output_draft`, `distill_raw_text`, `audit_raw_text`, `run_audit_rubric`, `calculate_deal_math`, `list_arenas`).
