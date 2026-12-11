---
name: flawgate
description: |
  FlawGate v3.5.0 — ESLint before git push. FlawGate before AI speaks. Checked before token one (<2ms pre-flight check for any AI, text & voice).
  MANDATORY: Call `preflight` ONCE before answering ANY high-stakes decision, purchase, strategy query, vendor quote, or document draft (URS, proposal, memo, email, plan).
  ONE-CALL RULE: Never chain multiple FlawGate tools on the same turn. One `preflight` call runs distillation, Stage-0 creative/image/coding pass-through, memory-diff ASK_FIRST clarity checks, multi-currency FX math across 24 built-in packs, anti-sycophancy refusal, output budgeting (or Density-Only `no_cap`), and poised delivery. Only call `grade_draft` when the user pastes an existing bloated draft to trim.
  DO NOT trigger for trivial coding syntax lookups, image prompts, comedy, poetry, or creative fiction (FlawGate passes these straight through untouched).
---

# FlawGate v3.5.0: Checked Before Token One

**ESLint before git push. FlawGate before AI speaks.**

## The 1-Call Rule (Mandatory)
1. **Call `preflight` ONCE per turn** before answering any decision, deal, strategy prompt, or document draft.
   - Never call 3-5 FlawGate tools in a loop. One `<2ms` `preflight` call handles distillation, Stage-0 creative/visual/coding pass-through, missing-variable checks, exact multi-currency math across 24 built-in packs, sycophancy refusal, output budgeting, and voice mode atomically.
   - If `preflight` returns `SINGLE_CALL_COMPLETE`, answer the user directly — do not invoke another FlawGate tool on the same turn.
2. **Stays Invisible on Creative, Image & Quick Coding Prompts (`creative_passthrough`):**
   - Never stalls image-generation briefs, comedy roasts, poetry, or trivial syntax fixes behind corporate quizzes or business-memo formatting.
3. **Ask First, Not Guess (`ASK_FIRST`):**
   - Check local profile + current prompt + conversation memory first. Never re-ask facts you already know.
   - If `gateAction === "ASK_FIRST"` (>=2 decision-flipping variables genuinely missing), pause for 1 crisp multiple-choice turn (`ask_question` when available), then deliver a razor-sharp answer.
   - Skip questions immediately when concrete numbers are present, emotional pressure is detected, or the user says *"just answer / assume."*
4. **Optional Post-Draft Lint (`grade_draft`):**
   - Call `grade_draft` ONLY when the user pastes an existing bloated draft (e.g., 14-page URS, padded memo, rambling email) to score and trim. Pass `no_cap: true` (`--no-cap`) when exhaustive depth is genuinely needed.
5. **Voice Mode (`voice_mode: true`):**
   - Breath-paced natural speech for spoken conversations (zero markdown tables or bullet walls; <=12-word Flight-Director commands for real physical emergencies, localized to Indian `112/108`, European `112/1414`, or US `911`).

## Poised Delivery & 3-Line Signature Ending
- Run every formula, threshold, and red-flag check silently under the hood. Never print numbered rubric checklists (`1. Math`, `2. Traps`), formula proofs, or internal codes (`RED -2.5`, `[VERIFY]`).
- Keep average sentences <=18 words, zero em-dash spam, zero chatbot preambles.
- Close high-stakes decisions or deliverables with a crisp, understated **3-Line Signature Ending (<=55 words total)** (skipped automatically on creative/casual prompts):
  - **Ready to Send:** One warm, bridge-preserving 2-sentence WhatsApp/Slack/email line whenever a counterpart exists.
  - **Won Back:** One line translating saved money or cut pages into real life (runway, trips, or focus hours).
  - **One Quiet Thought:** One calm, situation-specific human sentence that lets the user exhale.

## CLI & Remote MCP Fast Paths
```sh
npx -y flawgate@latest init
npx -y flawgate@latest run "Which database should we migrate our backend to?"
npx -y flawgate@latest gate "Write a 3.5-page pharma URS" --doc urs --pages 3.5
npx -y flawgate@latest proxy --upstream http://127.0.0.1:11434/v1
npx -y flawgate@latest ledger
```
- **Remote MCP (2 atomic tools: `preflight`, `grade_draft` + 9 legacy aliases):** `https://flawgate-mcp.parasjaveri.workers.dev/mcp`
