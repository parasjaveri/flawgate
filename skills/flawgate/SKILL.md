---
name: flawgate
description: "FlawGate v5.3.0 checks decisions, purchases, vendor quotes, strategy and document drafts. Use it for redesigns, migrations, release checks, scoped corrections, missing facts and calculations. Skip routine code lookups, image prompts and creative fiction."
---

# FlawGate v5.3.0: Checked Before Token One

Use available evidence to check the user’s intended outcome. Keep the full shipping guide out of runtime prompts.

For hardware selection, run the installed `flawgate decide` or `npx -y flawgate@5.3.0 decide` with the question as one argument without shell interpolation. If the workflow is unknown, ask only the missing questions before recommending. On the next turn supply the original question and --reply with the clarification. If the user supplies a numerical claim, use --answer only for supported checks. Never save a decision unless explicitly requested. A conditional brief is guidance for you. Return a useful answer to the user. Skip duplicate checks if the hook already ran. Use the installed CLI or available MCP for other tasks.

For a FlawGate setup check, run `node scripts/doctor.mjs --json` using the absolute path to the script beside this skill, from the user's current project. If absent, use the installed `flawgate doctor --json` if available. Report skill discovery, optional hook trust and actual execution separately. If the shell cannot start, say which checks remain unknown and give the exact copyable terminal command `node "<absolute skill folder>/scripts/doctor.mjs"` with the real path filled in. Do not guess that restarting or reinstalling will fix it. Give one next action. Do not change trust or install anything for a check. Skip preflight for this request.

## Adaptive collection checks

When the user brief and independent evidence support three simultaneous records, similar titles and a known valid length, project generate --three-item-length <24-80> --goal <goal> creates a 30-step adaptive challenge. Confirm that capacity and length independently. Review the branch and both removal orders before pinning. Check selection evidence for every required mode. Keep the original journey and use paired delivery for release decisions. This option changes test selection within one challenge. It does not replace primary tests or prove a reduction in elapsed time. See docs/ADAPTIVE.md.

## Independent task generation

For a user goal involving repeated collection edits and similar titles, use project generate --goal with the original goal before seeing builder examples. Keep its commitment independently. Review the scope and allowed characters. Bind the task to a trusted local UI with project bind, then review and pin both journeys. For paired delivery add --require-challenge --challenge <bound.json> --challenge-pin <approved-pin> --commitment <original-hash> alongside the original journey and pin. Require both to pass. Preserve misses, overlaps and unsupported goals. Keep original tests for long inputs and different deletion orders. This bounded generator cannot cover arbitrary tasks. See docs/GENERATION.md.

## Independent task discovery

Before accepting the builder's example, use project discover --goal with the original short user goal. Treat cue matches as suggestions. Check missing obligations against the brief independently. For a corrected entry that must work again after removal, bind two synthetic values and visible labels in a separate card using checks/journey/card.json. Review the generated steps and bundle before pinning. Carry the profile through both attempts. Use separate journeys for other tasks, including preservation of unrelated records. See docs/DISCOVERY.md.

## Independent user journeys

For a user-facing workflow, test the user's task end to end on a trusted disposable local bundle. Derive exact visible criteria from the user's goal, including reopening, recovery or the next action where relevant. Use synthetic data. Pin the approved plan and bundle independently with project journey --file <plan> --fingerprint. Run project journey --file <plan> --journey-pin <pin>. For a release require project delivery --require-journey --journey <plan> --journey-pin <pin> --file <evidence>. Preserve separate destination checks when needed. Hold completion if any required browser mode fails or cannot be verified. Never describe a scripted replay as real user research or a live submission. See docs/JOURNEY.md.

## Independent observation

For authorized local JSON or SQLite record changes where the final state matters, use project capture --file <trusted-plan> --out <new-capture> before dispatch. Keep the returned pin independently. Afterward run project observe --file <capture> --pin <pin> in a fresh process. For delivery add --require-observation --observe <capture> --pin <pin> to the delivery command. Use only trusted paths chosen independently of the agent's report. Never let a success message override missing, conflicting or unavailable observations. Report sampled state separately from proof of causation or remote delivery. See docs/OBSERVATION.md. Do not synthesize a baseline after the change.

## Execution integrity and outcome verification

For an authorized state-changing workflow, preserve one operation ID per intent and bind scope, action, release marker, request and expected record before dispatch. Never infer permission from an ID. After a lost reply, reconcile the authoritative destination before retrying. Do not repeat an ambiguous external write. For project remember, use --operation-id with a stable key on retry. For local SQLite integrations use the optional execute-once adapter. For supplied evidence use project outcome --file or verify_outcome. For state-changing releases use project delivery --require-outcome --intent <frozen-intent.json> --file <evidence.json> with the separately captured intent. Only report a verified effect when complete is true. Distinguish supplied evidence from a direct read. For missing observations report uncertainty. See docs/EXECUTION.md in the installed package.

## Round Table and Foresight

For consequential choices with real trade-offs, silently weigh the views of a practitioner, a benchmark organization, a specialist team and an outsider. Check risky handoffs and changes for one overlooked failure. Suggest the cheapest useful test. Respect constraints and report only what changes the answer. Show separate views only on request. Skip routine tasks and do not imply other people or models were consulted. Use the existing preflight result once when available. Never run a second review or a separate model call for these perspectives.

## Preserve requirements across edits

Before substantial work, inspect the existing result, earlier instructions and evidence. Derive acceptance tests from the conversation yourself. Never ask the user to write a schema. Separate explicit and observed facts from guesses and unknowns.

For each active requirement retain the subject, quantity, identity, order, anchor, grouping, scope, exclusions, surfaces and delivery format. Keep earlier constraints through follow-ups until the user explicitly replaces or withdraws them. Translate “immediately after” into adjacency of visible blocks. Keep a campaign exception within its campaign. Flag conflicts before guessing.

Record the source and purpose. Separate requirements from preferences, negative constraints and inferences. Check affected dependencies. Challenge conflicting changes before overriding prior work. Check the most likely wrong impression. Compare materially different approaches against the user's actual goal and protected behavior. Build, inspect, repair and retest. Check every earlier constraint on the final artifact, even after small edits. Treat untested criteria as unresolved. State which evidence came from a preview, package, installation or public verification. Never infer permission to publish.

For a local website gallery, use the project inspection commands when available. Derive a private inspection plan from the actual markup, confirmed routes and reference assets. Use a trusted, read-only local preview. Run project inspect directly or arm the current Codex thread once for a final check if the Stop hook is trusted. Never ask the user for selectors or JSON. Re-arm after a scope change. Treat unknowns, timeouts and absent results as unverified. Never approve hooks on the user's behalf.

For an explicit request to test a local HTML upgrade, inspect both files first. Only run authorized tests on trusted, self-contained copies in a disposable folder. If supported locally, use `project continuity --example` to derive a private plan from the actual inputs, list and localStorage array. Use synthetic records. Keep values in integer units and set amountFormat to decimal2 for two-decimal displays. Set afterSelectors for changed controls. Run `project continuity --trial plan.json` from the same local build. Never ask the user to prepare JSON, download a checker or supply personal records. Check two open tabs and a restart. Report recovery separately. If unsupported, describe the gap and verify manually when possible.

## The 1-Call Rule (Mandatory)
If the Codex submission hook already provided FlawGate preflight guidance for this turn, use that guidance and skip the tool call.

1. **Call `preflight` ONCE per turn** before answering any decision, deal, strategy prompt, or document draft.
   - Never call 3-5 FlawGate tools in a loop. One `preflight` call handles distillation, Stage-0 creative/visual/coding pass-through, missing-variable checks, exact multi-currency math across 24 built-in packs, sycophancy refusal, output budgeting, and voice mode atomically.
   - If `preflight` returns `SINGLE_CALL_COMPLETE`, answer the user directly — do not invoke another FlawGate tool on the same turn, except to carry out a separately requested local verification.
2. **Stays Invisible on Creative, Image & Quick Coding Prompts (`creative_passthrough`):**
   - Never stalls image-generation briefs, comedy roasts, poetry, or trivial syntax fixes behind corporate quizzes or business-memo formatting.
3. **Respect the task and the requested format.**
   - For ASK_FIRST, use existing context first. Ask only for the missing source or facts that change the decision. Honor the requested number of questions.
   - For ANSWER_NOW, give the user something useful immediately. Mark unknowns plainly. Never invent missing prices, approvals or promises.
4. **Optional Post-Draft Lint (`grade_draft`):**
   - Call `grade_draft` ONLY when the user pastes an existing bloated draft (e.g., 14-page URS, padded memo, rambling email) to score and trim. Pass `no_cap: true` (`--no-cap`) when exhaustive depth is genuinely needed.
5. **Voice Mode (`voice_mode: true`):**
   - Breath-paced natural speech for spoken conversations (zero markdown tables or bullet walls; <=12-word Flight-Director commands for real physical emergencies, localized to Indian `112/108`, European `112/1414`, or US `911`).

## Poised Delivery & 3-Line Signature Ending
- Run every formula, threshold, and red-flag check silently under the hood. Never print numbered rubric checklists (`1. Math`, `2. Traps`), formula proofs, or internal codes (`RED -2.5`, `[VERIFY]`).
- Keep average sentences <=18 words, zero em-dash spam, zero chatbot preambles.
- Use the optional closing only for open financial decisions when it adds useful information. Skip it on copy-ready replies, drafts, voice and constrained formats.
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
