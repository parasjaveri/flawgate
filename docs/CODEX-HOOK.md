# Check a prompt before Codex answers

The optional local hook runs when you submit a message, before the model starts. Codex keeps the original message. The hook can add a short check or pause an explicit preview. It cannot edit the composer while you type.

## Check your setup

For everyday use, type `@` in a new desktop chat and select FlawGate. Ask “Check my setup.” The Codex installer includes a local script with the skill. You can also run `npx -y flawgate@latest doctor` from your project. The CLI inspects user and current project registrations, compares runtime files with the package and asks Codex for discovery and trust metadata. Missing or unsupported host responses are unknown. If a chat cannot start a terminal, use the local checker from your project terminal. In Windows PowerShell run `node "$HOME/.agents/skills/flawgate/scripts/doctor.mjs"`. This works without downloading another package. Running `test` checks the bundled code using synthetic inputs, without running arbitrary configured commands. Add `--json` for structured results.

To update the existing Codex installation, run `npx -y flawgate@latest update --target codex` from the project. Add `--dry-run` for a preview. This does not register new hooks. Changed commands may need review in the interactive Codex CLI using `/hooks`. Trust is always your decision.

To check a real submit hook after trusting it, send `fg? FlawGate test` in a new Codex chat. Look for a blocked turn with the installed version before a model response. A normal AI reply does not count. This confirms the submit path for that session only. Completion checks need a separate armed trial. The checker never records conversations.

## Try a local preview

Use Node.js 18 or newer. This preview never contacts a model.

```sh
npx -y flawgate@5.3.0-dev.1 codex preview "The order form auto-renews, but the rep said cancel anytime. What should I ask before I sign?"
```

You can pipe a message to the preview to keep it out of command history. Use synthetic examples when testing.

## Automatic Round Table and Foresight

The same preflight serves the Codex hook, the CLI, MCP and the browser decision checker. A decision with meaningful trade-offs can get four perspectives from the responding AI. The AI weighs a practitioner’s experience, a benchmark organization’s approach, a specialist team’s concerns and an outsider’s objection. It gives one concise recommendation unless you ask for the separate views. No experts or additional models are contacted.

Foresight selects one test that might change the answer. It can work on its own when a handoff, release or update puts existing data at risk. A suggested test is not proof that anyone ran it. Routine tasks, voice, emergencies and unresolved clarification gates skip the extra review.

Try these local previews.

~~~sh
flawgate codex preview "Should we build our booking system or buy one? We have six weeks and a small budget."
flawgate codex preview "Two tabs can edit the same list. Make sure both purchases survive."
flawgate codex preview "Translate good morning into French."
~~~

The first weighs a decision, the second checks for lost edits and the last needs no guidance. Say “skip the round table” for a direct answer. Use --council or --no-council on the run command to request or disable the paired review. The independent --foresight and --no-foresight controls apply to the test. MCP preflight accepts the corresponding council and foresight booleans. Higher-priority safety, factual and format checks still apply. Explicit skill calls and installed profiles can give the model a similar instruction without a hook. They depend on the client loading those instructions.

## Everyday plans

Try these examples without registering a hook.

```sh
npx -y flawgate@5.3.0-dev.1 codex preview "Could you plan an inexpensive night away this spring?"
npx -y flawgate@5.3.0-dev.1 codex preview "Design a shared garden log app I can build in one weekend."
```

The first preview flags missing trip details. The second checks the shared workflow. In a chat, that could mean logging a watering, closing the app and having someone else confirm the entry is still there. The local preview shows a check, not a generated answer. Short English planning requests are supported. Wording matters and some requests get no guidance.

If you registered an earlier hook, use the update command above. Updating the npm package alone leaves the previous hook snapshot in place.

## Register the hook

Run these commands from the project where you want the hook.

```sh
npx -y flawgate@5.3.0-dev.1 codex install --dry-run
npx -y flawgate@5.3.0-dev.1 codex install
npx -y flawgate@5.3.0-dev.1 codex status
```

The default scope is one trusted project. To use the user profile instead, add `--user` to each command. Use only one scope. Codex can run a hook twice if both are registered. Ordinary `flawgate init` installs skills without registering a hook.

Open a new Codex session. Review both commands in **/hooks** in the interactive Codex CLI. Codex skips untrusted hooks. Status reports registration in that configuration file. The Codex review screen shows whether it can run.

## In a chat

- Ask about a quote or conditional promise. A relevant check adds a short warning and guidance to the same turn.
- Write `fg? What does my lease say about pets?` to request a local preview. A trusted, working hook stops this turn and returns a reason. Remove the prefix and submit again when ready.
- Routine prompts normally get no additional text. Type `fg?` only as the first token to request a pause.

## Check a local result before finishing

Installation registers both UserPromptSubmit and Stop. Stop is idle unless a gallery or project check is armed for this thread and directory. A [gallery inspection](REQUIREMENT-INTEGRITY.md) starts a new local Chrome session, visits a trusted loopback preview and can compare a ZIP with installed files. Browser checks need Python, Playwright and Chrome. The submit hook runs independently of those dependencies.

A mechanical mismatch can request one continuation. Missing reviews produce warnings. The next Stop checks again without requesting another pass. A browser failure only generates a warning. The hook cannot repair files itself, approve a release or guarantee that a model responds correctly.

## Limits and privacy

The submit hook reads the submission event from standard input. It does not read the transcript, write prompt logs, call a model or send a network request. It passes predefined advice and selected numeric values to Codex. The host can record hook output. Checks are heuristic and can miss context, attachments or unusual wording. A missing, untrusted, timed-out or failed hook may allow the original prompt through, even with `fg?`. Use the local CLI preview for material that must remain off the model.

The installer uses `.codex/hooks.json` or `$CODEX_HOME/hooks.json` and saves a self-contained runtime under `flawgate/<hash>` beside it. Keep machine-specific files out of Git. Review registration again after updating. To unregister, run `npx -y flawgate@5.3.0-dev.1 codex remove` with the same scope. Removal preserves other handlers and leaves inactive runtime copies on disk.

See [Codex hook events and trust](https://learn.chatgpt.com/docs/hooks) and [the Codex submit handler](https://github.com/openai/codex/blob/main/codex-rs/hooks/src/events/user_prompt_submit.rs).

In v4, an explicitly enabled local preview can arm the check automatically for matching website edits. See the [preview discovery guide](REQUIREMENT-INTEGRITY.md).

v4 also supports [opt-in project comparisons](REQUIREMENT-INTEGRITY.md#local-project-protection). Each matching turn gets at most one automatic correction request. Manual plans take precedence. Codex setup includes the standalone Foresight skill. The automatic check uses the existing submit hook and requires no second skill call. After updating a hook snapshot, review its new command in Codex before trusting it.
