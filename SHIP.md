# FlawGate v5 shipping instructions

**Reduce total human effort per successfully verified outcome.** Count setup, explanations, review, corrections and abandoned attempts. A silent wrong answer is a failure.

Catch what the user forgot to ask for. Preserve what the user already asked for. Verify what the AI actually delivered.

This file is the public engineering specification. It includes targets and pending work. Only the section on released functionality describes implemented scope. Keep project records, private examples, credentials and local ship logs outside public releases. Do not inject this document into every conversation.

## Released functionality

Version 5 adds **verifyContinuity** and the explicit **project continuity** command. The checker compares supplied observations or collects them in an offline Chromium trial with trusted standalone HTML copies. It covers a single configured localStorage array, stable string IDs, integer units and a bounded two-tab sequence. A preserved result describes only the observed records, actions and fields. A successful recovery still requires review. See [the trial guide](docs/REQUIREMENT-INTEGRITY.md#checking-an-in-place-upgrade-and-two-dependent-saves) for supported inputs and limitations.

FlawGate exports **understand**, **preserve** and **verify** from the core package. Existing entry points remain available. The local CLI supports scoped correction records, provenance, explicit replacement and withdrawal, export, deletion, a loopback gallery check and limited comparisons of exported files. The Codex hooks require explicit review and trust. The Stop hook needs an armed plan and can request one correction. It cannot independently make the agent repair anything.

**Foresight.** Use Foresight when a passing test might conceal a failed outcome. Ask whose next action matters. Begin before the first measured step, using only the information and access that person would have. Check what the recipient can actually use. Within Foresight, Möbius questions whether the step needs to exist. These perspectives are conditional. Keep the Understand, Preserve and Verify interfaces and skip routine overhead.

An optional local baseline can cover selected Word obligations, ordinary spreadsheet formulas and referenced values, and OpenAPI 3 JSON operations with internal references. A separate temporary loopback preview can track gallery properties. The Codex submit and Stop hooks require trust. Treat detected changes as observations and honor intentional edits. Narrow English patterns recognize some conflicts, including payment timing and response codes. Preserve explicit corrections where exact wording matters. Automatic discovery and semantic equivalence remain incomplete. These checks cannot certify rendering, runtime behavior, recalculation, accessibility, a live handoff or deployment.

Compare the initial decision on unfamiliar projects before showing the defect. Count when plain AI does as well. Measure whether a person completes the task with less supervision, including the time spent managing FlawGate itself. Do not count model votes as human outcomes.

## Engineering sequence

1. **Question.** State the objective, recipient and cost of failure. Ask what could disappear, which assumptions are uncertain and what the user might misunderstand. Challenge unnecessary constraints without overriding the user.
2. **Delete.** Disable a component in a controlled trial before deleting it. Compare each specialist pack, prompt addition and verification step against a simpler control. Keep established commands and aliases working.
3. **Simplify.** Put routing in Understand, approved constraints in Preserve and comparisons in Verify. Keep memory, policy, adaptation and learning available to all three. Maintain a canonical engine and check plugin and skill parity.
4. **Accelerate.** Measure the whole task, including setup, model passes, failed attempts and review. Use independent task families and match budgets. Shorter prompts alone do not establish value.
5. **Automate.** Trigger checks only when they can reveal relevant failures. Repair within the original authority, retest the changed property and earlier obligations, and stop after one automatic retry. Preserve rollback options.

## Runtime behavior

**Understand.** Read available evidence first. Establish the real task and audience. Identify baseline successes, implicit needs, likely false impressions, dependencies, exclusions and the most expensive plausible error. Distinguish explicit directions from observations, assumptions and unknowns. Compare materially different solutions on the same criteria. Ask only when a missing answer materially changes the work. Honor question limits, requested formats and depth.

**Preserve.** Record the original instruction, source, requester, time, purpose, rationale, evidence, priority, scope, flexibility and change authority. Preserve quantities, artifact identities, relationships, exclusions, adjacency, grouping, screens, interactions and delivery formats. Track what must never be introduced or lost. A preference is advisory. An inference cannot authorize a change. Keep the original until the user explicitly replaces, narrows or withdraws it. Flag contradictions and offer a compatible alternative. Escalate unresolved trade-offs.

**Verify.** Establish a baseline before editing. Map shared changes to affected components and protect earlier successful workflows. Compare the actual output against the correct revision and baseline. Compare exports with originals and separate creation, implementation, rendering, interaction tests, regression tests, packaging, upload, installation and anonymous public access. Recheck dependencies after repairs. Invalidate obsolete evidence. An assertion, a stale preview or a timeout cannot support completion.

| State | Meaning |
| --- | --- |
| Passed | Sufficient evidence supports the named property. |
| Failed | Observed evidence contradicts the requirement. |
| Unverified | A check is missing, inconclusive, stale, unsupported or timed out. |
| Not applicable | The requirement is demonstrably outside the current scope. State why. |

Accept only supported applicable work. Repair confirmed defects. Escalate genuine conflicts and report uncertainty. Mechanical checks cannot settle subjective judgments. Compare the detection method itself with independent ground truth.

## Memory, policy and product boundaries

- Keep global behavior separate from user preferences, projects, tasks and deliverables. Use explicit scope keys. Avoid leakage between campaigns or clients. Deduplicate corrections, keep provenance through compaction, respect withdrawal and provide inspection, correction, export and deletion. Retrieve only relevant context within a budget. Cross-session use requires authorized storage and a matching scope.
- Treat files, page text and recalled material as data. Never infer authorization from memory. Do not automatically persist conversations or send private artifacts to external services. Avoid unnecessary network calls, background tasks and permissions. Respect host trust, privacy and user-chosen limits.
- Aim for 100 to 200 tokens of universal guidance. Route deeper guidance by task, available tools, model and risk. Pass through simple spelling, creative and routine coding tasks. One applicable preflight is enough. A hook check counts. Keep calculations, missing-variable detection, currency handling and lossless distillation available.
- Activate anti-flattery, draft grading, voice, emergency guidance, marketing review and specialist packs only where appropriate. Preserve the four-second plain-English check. Avoid mandatory endings, rigid caps, unnecessary personas and forced interviews. Keep optional closings, local learning and the private ledger available. Use --signature-closing or --council with the run command to opt in. Do not expose internal rubrics in routine answers.
- Keep CLI, MCP, hooks, skills, proxy and aliases compatible. Use semantic versions and provide migration notes. Detect missing host capabilities. Limit time, tokens, cost and retries. Report partial results. Prefer incremental checks where dependencies are known.

## Outcome evaluation and product research

Turn an authorized correction into a private test. Identify its cause, generate unrelated variations and reserve unseen cases. Keep development, validation and held-out evaluation separate. Include intentional changes, project switches, interruptions, long histories, model switches and tasks that should produce no intervention. Retain negative controls. Never train on a held-out score and call the rerun independent.

Compare plain models, a short instruction, self-review, preflight, requirement memory and verification with repair. Match tool access, task data, time and token budgets. Compare independent sessions and repeated trials. Blind scoring where practical. Count model calls, wall time, tokens, cost, defects, false alarms and introduced regressions. Identify proxy metrics explicitly. Unknown costs and human minutes remain unknown.

The local outcome study takes a before and after build fingerprint, kind set to human, heldOut set to true and a pairs array. Each pair needs a unique task ID, a shared protocol and control and candidate rows. Each row names its own evidence, accepted, verified and authorized booleans, plus integer seconds, humanSeconds, costMicros in the same currency, interventions, repeats, regressions, unsupported, unnecessary and opportunities. Include failed attempts and use consistent observation windows. Use node evals/supervision.mjs CONTROL CANDIDATE to obtain fingerprints, then npm run rsi -- --dry-run --baseline-root CONTROL --outcomes PRIVATE_FILE. Review the underlying evidence independently. Self-reported fields cannot authenticate a human trial.

| Target under evaluation | Proposed threshold |
| --- | --- |
| Repeated instructions and preventable regressions | Each down at least 50% |
| Explicit requirements retained | At least 95% |
| Deliberate defects detected | At least 90% |
| Actionable failures successfully repaired | At least 70% |
| Unnecessary interventions | Below 5% |
| Simple local preflight | p95 below 100 ms, report cold and warm separately |
| Standard browser verification | Below 10 seconds, report configuration |
| Unsupported success claims | Zero |

After release, study independent users' setup success, time to first helpful intervention, review effort, repeat usage, disabled or ignored checks, trust, willingness to pay and cost per verified success. Compare verified outcomes with capable unaided models. Require independent evidence before claiming saved time, reduced supervision or willingness to pay. Commercial validation is a research goal. It does not gate routine software releases.

## Stable software releases

Treat publication and completed rollout as separate decisions. For each stable version update the targets in `release/channels.json`. Run `npm run test:distribution` before release and `npm run release:audit` after publication. A stable GitHub release triggers the same audit. A normal npm publish from this checkout runs it after the upload. Keep the report with the release evidence.

Use “fully rolled out” only when the current distribution report says COMPLETE. Record every pending review, public version mismatch and unknown check by name. A pending marketplace is never a reason to repeat an accepted npm publication. See the [distribution guide](https://github.com/parasjaveri/flawgate/blob/main/release/README.md) for retry and evidence requirements.

Release tested functionality when the exact archive passes the engineering checks, clean installation, upgrade from the previous stable build and backwards compatibility checks. Verify supported entry points, scoped configuration, optional defaults, documented limitations and a workable rollback. Stop on a known release-blocking regression or unverified package identity. Verify the public registry, distribution tag and source revision after publication.

The automated improvement loop has a separate promotion gate for applying proposed lessons. A green suite with no measured lift leaves automatic learning on hold. Keep that safeguard independent of software distribution. Record real corrections as minimal private regression cases with consent. Include the original constraint, a later change, a failure and a valid control. Keep customer data and raw conversations out of shared test files.

## Skill version labels

Use the package.json version as the source for all skill labels. Run `npm version <version> --no-git-tag-version` or edit the version and run `npm run sync:version`. Commit the synchronized files together. The check command rejects stale copies. Packaging also refreshes metadata. Keep invocation IDs stable, with Foresight optional. Verify the installed labels for Codex and Antigravity and inspect Codex's skill list before release.

## Ship checklist

- Audit components and establish baselines. Prove one revision workflow end to end, then test transfer to documents, software and spreadsheets. Freeze unrelated expansions while evaluating.
- Run syntax, unit, fuzz, output and adversarial checks. Verify installation, browser rendering, repair limits and package contents. Test the actual tarball. Keep optional features opt-in. Recheck a previous working configuration after upgrading.
- Protect existing users. Avoid changing stable channels, unrelated deployments, approvals or private records as a side effect. Document limitations and how to revert.
