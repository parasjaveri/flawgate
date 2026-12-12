# Check a revision against the original request

The project review asks the executing assistant to identify what could be lost, test the most likely wrong impression and compare approaches. These instructions run on substantial changes, including redesigns, asset-bound campaigns, migrations and releases. The original request remains available for the model. The hook only emits fixed guidance. It never reads your conversation history.

## Ordinary language in, explicit checks out

Run these examples from a source checkout with Node.js 18 or newer. The agent can handle the commands. The user supplies a correction in plain language.

```sh
node cli/index.mjs run "Keep all four existing photos together immediately after the hero. Check mobile and desktop." --json
node cli/index.mjs project remember "Keep all four existing photos together immediately after the hero. Check mobile and desktop." --project demo --scope home --kind website --id gallery --record demo.json
node cli/index.mjs run "Change the footer." --project demo --scope home --record demo.json --json
```

Use `--baseline` with an agent-generated JSON file when the comparison needs original identities. Supported keys are `items` (asset fingerprints), `controls` (count), `logoHash` and `clauses` (protected condition IDs). Use one requirement per correction. An optional `--objective` and `--audience` give the agent context. Only an explicit `project remember` saves text, in the chosen local file. Keep these files outside public repositories. Project and scope must match. A new entry preserves earlier obligations. Use the same ID and `--supersede` only after an explicit replacement. A different campaign requires a different scope.

The extractor recognizes common English wording for galleries, ownership periods, measurement resolution, artwork, flight constraints and retained conditions. A saved unrecognized correction requires manual evidence. Recognized patterns may miss additional meaning. Compare the full recorded statement too. A conversational model can derive other checks from the original brief. A continuation inherits an explicitly supplied record without granting permission.

## Evidence from an executing host

```sh
node cli/index.mjs project verify --record demo.json --project demo --scope home --file observations.json
node cli/index.mjs project delivery --file delivery.json
```

The host supplies `project`, `scope`, `artifact`, `revision`, optional `surfaces` and `observations`. Each observation names the same artifact and revision, a surface and an evidence source. For placement, provide `visibleOrder` from rendered positions and `gallery` with visible `items`, `groups`, `workingControls`, and `review` booleans for requested human judgments. For deployment packages also supply `packageVerified`. The same observation format supports `years` and `includesRecurring`, `quantity`, `logoHash`, `connections` and `intermediateStops`, or `clauses`. Manual reviews use a `manual` map keyed by the entry source. Tests include representative inputs.

Delivery is a separate evidence summary. Provide `version`, `marker` and `evidence` keyed by stage. Passed stages require matching version and marker, source and observed result. For public delivery, the host must also confirm anonymous access. Checks cover created, implemented, rendered, interactions, regression, packaged, uploaded, installed and public stages. For a local-only task specify a `required` array of applicable stages.

The CLI returns status 2 for failed or unresolved checks and status 1 for invalid input. These checks compare supplied observations. They cannot authenticate a screenshot, infer technical accuracy, install a package, contact a live website or authorize publication. The assistant or test harness must perform those actions separately. Never infer publication from a local preview.

## Check the handoff and the full release

Ask the agent to preserve the buyer’s path in ordinary language. For example, “Let a buyer find a product by sample and test and request a quote on mobile and desktop.” The agent records the instruction with `project remember` and prepares a local plan. The user does not have to write JSON.

For a working example run `node evals/enquiry-demo.mjs` in the source checkout with the browser prerequisites below. It simulates an enquiry using fictional data. All 24 links remain visible even when the mobile form drops the selected product.

Use `project inspect` once with the usual project, scope, artifact, revision and loopback URL. Add this `journey` object to the plan. A gallery is optional. Choose the expected product independently of the search result.

~~~json
{
  "journey": {
    "query": "does clay absorb water", "search": "#search", "choice": "#pick", "form": "#enquiry",
    "fields": {
      "product": {"name":"model", "value":"W17"},
      "sample": {"name":"material", "value":"clay"},
      "test": {"name":"test", "value":"absorption"}
    }
  }
}
~~~

Use only a trusted, disposable local page without side effects. The adapter fills one text or search input, checks a visible native radio option and compares the matching form fields exactly once each. It does not submit, follow links or check an inbox. Use synthetic inputs. A result filter with no visible match stays unverified. Provide independent human review for relevance, discoverability, crops and visual quality. Automatic arming is disabled for this plan.

For other interfaces, the host can supply `journey` with booleans `fromNeed`, `matched`, `selected` and `carried` keyed by product and any requested sample or test. If the requirement explicitly asks for receipt, a simulated row is insufficient. Supply a real, authorized observation with `journey.receipt` containing an independent `source`, `received` and `matched`. Verification cannot grant permission to send.

For multiple approved logos, supply distinct `logoHashes` in both baseline and observations. Supply `placementVerified` when placement is protected. For numeric measurement resolution, include `quantity`, numeric `value`, `unit` and `technicalSource`. Verification compares the reported values without unit conversion.

To check a deployment across several pages or clients, add a list of unique `publicTargets` to the delivery file. Supply one observation per target in `evidence.public.targets`, each with its `target` and the same required fields as the public stage. Missing, duplicated, stale or mismatched evidence prevents a public pass. This comparison does not fetch live pages.

## Collect observations in a local browser

For a trusted, read-only local preview, the executing agent prepares the plan below from actual markup and the approved baseline. This optional adapter uses Python 3.10+, Python Playwright with WebSocket routing and installed Google Chrome. The regular Node CLI has no additional dependencies. Use the same Python installation available to the hook. The collector runs in isolated Python mode, so packages installed only in a user site directory may be unavailable.

Run the integration demo from a checkout. It creates its own local site, uses a temporary Codex profile and simulates Stop events. It never changes your actual hook settings.

~~~sh
python -I -m pip install "playwright>=1.48"
node evals/inspect-demo.mjs
~~~

Use python3 on macOS or Linux. Here is an example plan for the demo project record above. Replace selectors, URL, routes and revision to match the actual project. Store it in a private file such as plan.json.

~~~json
{
  "project": "demo", "scope": "home", "artifact": "preview", "revision": "1",
  "url": "http://127.0.0.1:8080/",
  "widths": {"mobile": 390, "desktop": 1440},
  "routes": ["/catalog/"],
  "selectors": {
    "root": "main", "anchor": ".hero", "gallery": ".installations",
    "group": ".photos", "images": ".photos img",
    "controls": "button[data-point]", "output": ".point-title"
  }
}
~~~

~~~sh
node cli/index.mjs project inspect --project demo --scope home --record demo.json --file plan.json
node cli/index.mjs project arm --project demo --scope home --record demo.json --file plan.json
node cli/index.mjs project disarm
~~~

Choose inspect for immediate feedback or arm for one automatic check. Arm from the chat's working directory, inside a Codex thread with a trusted Stop hook. Registration alone cannot establish trust. Disarm cancels an unused check. A new arm replaces the previous plan for that thread and folder. Plans live under CODEX_HOME/flawgate/pending or the default Codex home. The stored copy includes selectors, paths, reference fingerprints and derived tests. It excludes the raw conversation. A plan expires after one hour and is removed on consumption, explicit disarm or the next matching Stop after expiration. Re-arm for each new revision. Only a failed or incomplete inspection can request a single retry. Hook errors are warnings. Do not claim a pass without observed results.

The gallery check supports one gallery and one anchor. The two sections must be direct children of root. CSS selectors identify the sections, images and grouping ancestor. The optional controls must be local type=button elements inside the gallery with aria-pressed state and a distinct visible output for each choice. Omit controls and output when unused. Optional routes are exact same-origin pathnames. Each requires a visible labelled link fully on screen with a clickable centre before any scrolling. The inspector uses 900-pixel height and reduced motion. The gallery check does not follow links or certify visual quality. Form simulation requires the separate journey plan above.

For original assets supply SHA-256 hashes in the baseline when saving the requirement. For packages add a package object containing zip, installed and sha256. Paths are relative to the plan. The installed directory contains the archive's top-level entries. The check compares the expected archive hash, every listed file on disk and the gallery image bytes received by Chrome. It does not rule out unrelated extra files, prove which server rendered the HTML or verify public deployment.

The adapter uses a fresh profile and limits routed HTTP requests to GET and HEAD on the selected loopback origin. Use a trusted local test site with no side effects. Never point controls at actions that change data. The agent should independently review crops, content, claims, and anything outside these patterns. A missing review remains open even if the asset bytes match.

## V4 records

Keep records private. Use project show, export or forget with the record, project and scope. Export takes a new file path. Forget takes an exact requirement ID and removes its history from this record. Delete separate exports independently. Disarm pending checks before changing scope or removing the record. Use --withdraw to retain a history of a user withdrawal. Never assign approval to an inference. Use --basis inferred, observed or unknown for suggestions, --priority preference or optional for nonbinding ideas, and --rationale, --objective, --evidence and --flexibility to preserve context. Use --supersede only for a user-authorized replacement.

The three core functions are understand(query, options), preserve(entries, project, scope) and verify(requirements, observations, target). The CLI can compare local exports with project compare --before A --after B. Python reads the selected files without running formulas or macros. This is a structural check only. Review the exact limitations in [SHIP.md](../SHIP.md).

## Automatic local gallery discovery

Run inside the working directory of a Codex thread with both v4 hooks installed and explicitly trusted. Start with a read-only local preview you control. Preview discovery can click gallery buttons, so use a test environment without write actions. No record file or selectors are required for this workflow.

~~~sh
npx -y flawgate@4.0.4 project follow --url http://127.0.0.1:8080/
npx -y flawgate@4.0.4 project following
npx -y flawgate@4.0.4 project unfollow
~~~

Follow establishes a baseline on mobile and desktop. Discovery needs one hero with an H1, one adjacent-level gallery or installation section and a stable grouping ancestor. It recognizes conventional hero and gallery names, eligible same-origin navigation links in the hero, and non-submit buttons sharing one controlled output. If discovery cannot establish a unique match, use explicit inspection instead.

For example, tell the agent to keep four photos together immediately after the hero, then ask it to change the footer. On recognized website edits, the submit hook retrieves the scoped reference and arms a check. It records limited structured placement and content constraints, not the raw prompt. A suspected conflict pauses the preview. Resolve it with the user before setting a replacement baseline. The agent must distinguish intentional changes from regressions. Files, claims and constraints outside the local gallery remain separate checks.

The profile stores a local URL, selectors, visible navigation paths, image hashes, control counts, placement and fingerprints of loaded external scripts and stylesheets. Inline CSS, server logic and unvisited dependencies are outside this check. Changed resource fingerprints request a separate regression review of affected pages. They cannot establish which pages actually broke. Only confirmed mechanical mismatches can request one retry. Manual review gaps alone do not restart the turn.

Matching uses the thread and exact real working directory. Follow expires after eight hours. The next matching check removes expired state. Unfollow removes the profile and its pending automatic check without deleting an explicitly armed manual job. New sessions require a new opt-in. No background watcher runs.

## Local project protection

Run from the exact directory containing the exports, using the v4 CLI and Python 3.9 or newer. If the CLI is not on your path, replace `flawgate` with `npx -y flawgate@4.0.4` in the commands below. Use a project you control. Preview the scope before recording a baseline.

~~~sh
flawgate project protect --dry-run
flawgate project protect --days 30
flawgate project memory
flawgate project check
flawgate project check --details
flawgate project memory --file new-summary.json
flawgate project unprotect
~~~

The preview reads supported exports without writing memory. Protect records the observed properties once. Check compares the current files with that baseline and returns exit code 2 on mismatches or missing evidence. Details can print local paths, operations or cell labels. Keep those private. A new file is outside the old baseline. Review the difference before accepting any replacement. For an authorized reset, remove the old baseline and protect again. No automatic update accepts a difference. The original two-file compare command remains available for stricter paragraph comparisons.

With both local Codex hooks trusted, a relevant edit can trigger a comparison at Stop, including in a later session in the same folder. English phrasing such as “Keep all formulas in the workbook” or “Keep payment at 30 days” records a preservation topic or a bounded payment term. A later change to a conflicting term calls for review. The hook never decides who can authorize a change. File comparisons use the protected baseline, so check that any new term actually appears before accepting it. Unknown phrasings, indirect requests, mixed tasks and same-folder client switches can need manual review. Use different folders for unrelated clients. Explicit scoped records remain available for precise wording, multiple obligations, replacement and withdrawal.

### What is measured

- DOCX checks exact normalized paragraphs with recognizable English obligations in the main body, headers, footers and notes. It also checks selected header and footer attachments. This heuristic can miss clauses, flag harmless paraphrases and cannot judge legal equivalence or page visibility.
- XLSX compares ordinary formulas and referenced inputs through bounded A1 dependencies, including ranges and quoted sheet names. Changes to input values can be intentional. Results are never recalculated. Named ranges, dynamic references, external workbooks, shared formulas and cycles may require manual review.
- OpenAPI 3.0 and 3.1 JSON checks operations, parameters, request and response structures and local references. Descriptive text is generally ignored. This is a structural difference check. It cannot establish compatibility, full schema semantics, runtime status or server behavior. External references are never fetched.
- Skipped hidden, dependency, build and linked paths stay outside scope. Large or ambiguous projects may require a narrower directory. Limits include 10,000 entries, 12 folder levels, 128 candidate exports, 25 MB per file, 50 MB total input and 10 seconds per scan. Unsupported tracked properties remain unverified. A project without supported observations cannot be protected.

### Privacy and lifecycle

Storage is under CODEX_HOME/flawgate/projects or the default .codex equivalent. It contains a folder identity digest, local key, keyed path and property digests, file classes, counts, expiry, revision, preservation categories and a recognized payment-day count for one document. It stores no raw prompt, file text or file names. This is local data minimization, not encryption. Anyone with profile access could test guesses against the digests. Protect access to the profile. The summary export excludes keys and digests. The scan launches isolated Python from the bundled script directory and does not execute document code or contact a server.

Use 1 to 365 days, default 30. Expired memory is ignored and cleaned up on the next non-preview memory command in that folder. No background process runs. Unprotect deletes the active baseline. A pending check holds only the scope, turn and revision until consumed or expired and cannot verify a deleted baseline. Delete separate summary exports or explicit record files independently. Use project disarm to remove the current thread's pending check.

## Test a responsive gallery

This source-only test needs Node.js 18+, Python 3 with Playwright and an installed Chrome browser. Run it from a trusted checkout of main.

~~~sh
node evals/swipe-demo.mjs
~~~

The fixture serves the four landscape images and demo locally. It checks an unreachable fourth photo, blocked gestures, a duplicate and a wrapped desktop row. The corrected gallery must show four photos together on desktop and advance one at a time on mobile. Chrome emulates touch at 320, 390 and 430 CSS pixels. Physical phones and Safari remain untested.

For project inspection supply original image hashes in the baseline and a gallery group in the plan. Record the complete instruction, for example “Keep all four original photos together immediately after the hero. On desktop put them side by side. On my phone show one at a time and swipe through them.” Keep mobile and desktop widths enabled. Use a trusted local preview without side effects.

The test compares loaded image bytes. Use ordinary image elements with distinct files, one group, one fully exposed image at each mobile stop, a leftward swipe to advance and a rightward swipe to return. It checks 2–12 slides. Customized crops, responsive encodings, virtualized slides, looping clones and overlays may require manual review. Standard gallery checks keep their old behavior unless requested.
