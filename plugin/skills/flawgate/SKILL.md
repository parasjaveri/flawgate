---
name: flawgate
description: |
  Code checks the facts and caps the bloat. AI does the thinking. Pre-LLM Output Gate, Density-Only Bloat-Cutter, Lossless Input Distiller & 16-Arena Reality Check (v2.3.0) by Paras Javeri (parasjaveri.github.io/flawgate).
  MANDATORY: Run BEFORE drafting high-stakes documents (URS / technical specs, client proposals/RFQs, executive memos, action plans, high-stakes emails) AND BEFORE giving advice on SaaS/vendor contracts, startup job offers & equity, LLM API costs, negotiations, career/startup/OSS bets, deep research, real estate, home loans/EMIs, land, commercial property, investing, men's wardrobe, travel planning, gadgets, cars/bikes, or health/fitness.
  Supports pre-generation gating (`gate_output_brief` with optional `no_cap: true` Density-Only mode), deterministic 0-10 draft bloat grading (`grade_output_draft`), lossless email/WhatsApp wrapper distillation (`distill_raw_text`), and messy raw-text decision audits (`audit_raw_text`).
  DO NOT trigger for casual coding syntax questions, creative fiction, or general trivia.
---

# FlawGate v2.3.0: Code Checks the Facts and Caps the Bloat. AI Does the Thinking.

Run deterministic deal math, lossless input distillation, and bloat/tolerance gates **silently before token 1** across every model tier (free, local, or flagship high-thinking):

- **High-Stakes Deliverables (`gate_output_brief` / `grade_output_draft`):**
  - Before drafting a URS, proposal, memo, plan, or high-stakes email, call **`gate_output_brief`** (`{ brief, doc_type?, target_pages?, max_words?, no_cap?, audience?, decision_goal? }`). Set `no_cap: true` when deep exhaustive length is genuinely required (Density-Only Mode: drops arbitrary page caps while keeping every anti-bloat and tolerance rule strict).
  - To grade or compress an existing draft, call **`grade_output_draft`** (`{ draft_text, doc_type?, target_pages?, no_cap? }`) and apply the exact compression fixes.
- **Messy Forwarded Emails / WhatsApp Chats (`distill_raw_text`):**
  - Before auditing long forwarded threads, call **`distill_raw_text`** to strip signatures, disclaimers, timestamps, and duplicates while preserving 100% of numbers, negations, and risk clauses.
- **Concrete Quote / Contract / Deal (`audit_raw_text`, `<=250w`):** Lead directly with the honest call and rating, separate verifiable facts from emotional preference, weave only decision-moving numbers into crisp prose, and close with one concrete next action.
- **Open-Ended Planning (`discovery_360`, `<=320w`):** Open with a crisp 2-sentence reality read, lay out three contrasting directions (Iconic, Hidden-Gem, Wildcard) with clean bold lead-ins, weave 1-2 grounded asymmetric moves tailored to optional local `user_profile`, and close with one concrete action now.
- **Specific Day / Locked Route (`execute_plan`, `<=380w`):** Skip A/B/C brainstorming. Flow directly through budget check, practical risks, an hour-by-hour timeline (+1 swap), and 2 grounded local moves.

## Poised Delivery Rule (Mandatory)
- **Invisible Engine:** Run every formula, bloat check, and penalty threshold silently under the hood. NEVER print numbered rubric checklists (`1. Math`, `2. Gaps`), formula proofs, robotic headings (`Math & Traps`, `Luck Surface`, `Fork Questions`), or internal codes (`RED -2.5`, `YELLOW -1.5`, `[VERIFY]`).
- **Crisp Prose:** Keep average sentences `<=18` words, zero em-dash spam, zero chatbot preambles, and zero invented dates, tolerances, or fares.

## CLI & Remote MCP Fast Paths
```sh
# Install /flawgate slash command + always-on rules across Antigravity, Claude Code, Cursor & Codex
npx -y flawgate@latest init

# Pre-generation Output Gate (add --no-cap for deep Density-Only mode)
npx -y flawgate@latest gate "Write a 3.5-page pharma URS for a leak detector" --doc urs --pages 3.5

# Grade/trim any draft or distill a messy email/WhatsApp thread
npx -y flawgate@latest trim --file ./bloated-urs.md --pages 3.5
npx -y flawgate@latest distill --file ./forwarded-thread.txt

# Zero-click closed-loop OpenAI proxy (Ollama / LM Studio / Groq / Cursor)
npx -y flawgate@latest proxy --upstream http://127.0.0.1:11434/v1

# Save scoped local lessons (~/.flawgate/lessons.json)
npx -y flawgate@latest learn add --doc urs "Always cite USP <1207> and 21 CFR Part 11"
```
- **Remote MCP (7 tools):** `https://flawgate-mcp.parasjaveri.workers.dev/mcp` (`gate_output_brief`, `grade_output_draft`, `distill_raw_text`, `audit_raw_text`, `run_audit_rubric`, `calculate_deal_math`, `list_arenas`).
