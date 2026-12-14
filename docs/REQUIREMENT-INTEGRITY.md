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
npx -y flawgate@5.3.0-dev.1 project follow --url http://127.0.0.1:8080/
npx -y flawgate@5.3.0-dev.1 project following
npx -y flawgate@5.3.0-dev.1 project unfollow
~~~

Follow establishes a baseline on mobile and desktop. Discovery needs one hero with an H1, one adjacent-level gallery or installation section and a stable grouping ancestor. It recognizes conventional hero and gallery names, eligible same-origin navigation links in the hero, and non-submit buttons sharing one controlled output. If discovery cannot establish a unique match, use explicit inspection instead.

For example, tell the agent to keep four photos together immediately after the hero, then ask it to change the footer. On recognized website edits, the submit hook retrieves the scoped reference and arms a check. It records limited structured placement and content constraints, not the raw prompt. A suspected conflict pauses the preview. Resolve it with the user before setting a replacement baseline. The agent must distinguish intentional changes from regressions. Files, claims and constraints outside the local gallery remain separate checks.

The profile stores a local URL, selectors, visible navigation paths, image hashes, control counts, placement and fingerprints of loaded external scripts and stylesheets. Inline CSS, server logic and unvisited dependencies are outside this check. Changed resource fingerprints request a separate regression review of affected pages. They cannot establish which pages actually broke. Only confirmed mechanical mismatches can request one retry. Manual review gaps alone do not restart the turn.

Matching uses the thread and exact real working directory. Follow expires after eight hours. The next matching check removes expired state. Unfollow removes the profile and its pending automatic check without deleting an explicitly armed manual job. New sessions require a new opt-in. No background watcher runs.

## Local project protection

Run from the exact directory containing the exports, using the v4 CLI and Python 3.9 or newer. If the CLI is not on your path, replace `flawgate` with `npx -y flawgate@5.3.0-dev.1` in the commands below. Use a project you control. Preview the scope before recording a baseline.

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

## Checking an in-place upgrade and two dependent saves

Run this on an observation file from a disposable test profile.

~~~sh
flawgate project continuity --file observations.json
~~~

This local comparison reads only the supplied JSON. It checks one journey with existing records and two new additions. The caller collects observations from the real app. Use a copy, offline where possible. Keep the origin and the logical store stable. Do not use an account with real customer data.

Supply first and second as objects containing an opaque, unique string id and an integer value. For money use minor units. Supply events as an array of full snapshots in this order.

1. before captures the old working app with existing records.
2. openFirst and openSecond are two different upgraded views open before either saves.
3. saveFirst captures the first addition, then saveSecond captures the other addition from the second view.
4. restart captures the closed and reopened app. Set cold to true only after the restart.

Each event has stage, origin, store, view, visible and stored. Use stable opaque strings for origin and store. Use a fresh view identity for each document, including the original and the restart. Retain each upgraded document’s identity on its write. Mark reloaded true if a view was reloaded before its write. A reloaded second view cannot test a stale save. The two lists are independently observed arrays of id and value objects. Include every relevant storage key. Compare an unfiltered list. When the UI shows a total, include total on every snapshot in the same units. For an explicit blocking conflict use blocked and recover in place of saveSecond. Record warningVisible and writePrevented as true only after observing both conditions. Capture the recovery before the final restart.

Exit 0 means the supplied evidence supports uninterrupted preservation. Exit 2 covers an observed problem, incomplete proof or a separately reported recovery. Invalid input files fail with an error. The result includes the first failing stage and excludes individual record contents. This comparison cannot authenticate the observations, validate the collector or prove the absence of other races. It does not run the app, approve a release or repair data.

### Start from a sample plan

Run `flawgate project continuity --example` to print a sample plan to standard output. It needs no app files and starts no browser. Inspect trusted test copies and adapt the filenames, selectors, store, field names and integer values. Save the edited JSON as a UTF-8 file alongside the copies. Omit the optional total if none is displayed. A hook can suggest this route, but never prepares a plan or runs a trial on its own. Only run an app when the user has requested and authorized testing.

### A local browser trial

For trusted, self-contained test copies, the trial can collect the observations. It requires Python 3 with Playwright and Chromium. No live profile, site or saved user data is needed. Use only synthetic inputs.

~~~sh
flawgate project continuity --trial stock.json
~~~

For example, place the plan alongside two standalone HTML files.

~~~json
{
  "before":"old.html", "after":"new.html", "store":"supply-list",
  "seed":[{"id":"paper","value":7}],
  "first":{"id":"pens","value":5}, "second":{"id":"clips","value":6},
  "fields":{"id":"sku","value":"qty"},
  "selectors":{
    "id":"#sku", "value":"#count", "add":"#add", "rows":"li",
    "label":".sku", "amount":".qty", "total":"#total"
  }
}
~~~

The plain filename fields identify sibling HTML files up to 1 MiB. The 32 KiB plan describes the same inputs and record list in both versions. Use one simple ID, class or tag selector per element. Label and amount resolve inside each row. By default the amount and optional total must be integer text. For a blocking conflict, supply both warning and retry selectors. Use one to twelve seed entries, followed by two additions. All IDs must be distinct. Supply a localStorage key storing one JSON array of objects, with the specified string ID and integer value fields.

The opt-in command loads the supplied code in temporary offline Chromium at the same intercepted URL. It seeds the old app, restarts, upgrades in place, opens two documents, writes once from each and restarts again. The other document observes storage changes during each save. A reported temporary loss can indicate an unsafe window even if the app restores the final amount. For manual traces you can provide a writes array of intermediate stored snapshots on either save or on the conflict steps. Omit it if unavailable.

Only test copies you trust. The test executes their JavaScript. It checks local updates with short observation windows and an optional progress indicator. Unsupported selectors, additional resources, browser errors or incomplete fixtures can stop the trial. It cannot detect every race, ensure long-term durability or verify every data store. It does not use model calls or change your hook settings.

If a trial cannot locate a required input, the result identifies the stage, the corresponding field in the plan and what to check. For example, an unverified saveFirst with selectors.value means the upgraded app needs a visible, editable value input matching the configured selector. Compare the old and new input names. An unverified run leaves the preservation question open. A view_mismatch after the upgrade means the recorded storage and visible rows differ. Verify the list and field mappings before diagnosing data loss.

### When the upgrade changes a control

Keep selectors for the original app. Add an optional afterSelectors object at the top level for just the changed controls. If the upgraded amount input now has the ID minutes, add this property to the plan.

~~~json
"afterSelectors": { "value": "#minutes" }
~~~

The first app still uses the original input. The upgraded views and the final restart use the new input. The override supports the same simple selectors for inputs, actions and displayed records. It cannot change the expected data, the storage key or the schema. Unknown roles stop the trial before loading either app.

### If saving takes time

If the app has a progress indicator that is visible while loading or saving, add a busy selector such as "#pending" under selectors. Use afterSelectors.busy if only the upgrade has that indicator. It must match one element that stays in the document and becomes hidden when the operation finishes.

After a load, save or recovery attempt, the trial observes the indicator for up to two additional seconds. It never submits the same record again while waiting. A missing, ambiguous or persistently visible indicator leaves the test unverified. Without a configured signal the short observation windows still apply. This test cannot detect a late write that the app does not signal or one that starts after the trial closes.

### When the app shows cents as a decimal

For an app that stores integer cents and accepts and displays decimal amounts, add the following property to the trial plan.

~~~json
"amountFormat": "decimal2"
~~~

Use integer minor units for every plan value. For example, 810 enters 8.10 in the UI, requires the stored integer 810 and checks the displayed amount as 8.10. Totals use the same conversion. This mode requires a dot and exactly two digits after it. The trial rejects currency symbols, thousands separators and extra precision. It cannot read a storage field containing a decimal amount or a string. Omitting the property retains the original integer format.

### Can a stale tab bring a removed record back?

The usual test adds two records. In a separate trial you can instead remove one seeded record in the first view before adding from the already open second view. Use only trusted, disposable copies and synthetic data. Replace first with the following property, using an exact seed ID.

~~~json
"first": { "remove": "paper" }
~~~

Set afterSelectors.remove to a simple selector for the single remove button inside that row. The checker clicks it once. It cannot handle a confirmation flow or infer row identity from partial labels. The second action must remain an addition with a new ID. A remove selector without a removal or a mixed first action makes the plan invalid.

Manual observations use the same first object and stage sequence. The saveFirst event must show the target gone and every other prior record intact. The reappeared status means a later observed storage state included that ID again. An incorrect display with intact storage is reported as view_mismatch. Recovery through an explicit conflict has its own result. A passing trial covers only the selected sequence, never all possible edits.

### Read the scope of a result

A preserved or recovered result includes checked.edits in order and checked.displayedTotal. A pair of additions does not exercise removal. If the display has no total selector, the result explicitly says the displayed total was unchecked. A recovered result still requires intervention.

The browser plan accepts only its documented keys. The fields mapping and each addition or seed row use id and value. The removal form of first uses only remove. Unknown keys stop the trial before either HTML file is loaded. Check the named section against the supported keys. If the intended action is unsupported, test it separately and keep the gap open. A passing result covers only the two named edits and mapped fields. Extra application data such as due dates or categories is outside this check.

### Short edits with an explicitly selected software record

When using run, supply the existing --record, --project and --scope together to use an opted-in record. On an edit such as “Make it look better”, the selected active requirements remain in the local acceptance criteria. Other explicit corrections under the same ID remain active until a supported replacement, withdrawal or removal. Use project show to inspect the full active set. Advisory notes are omitted for these short visual edits.

Keep this local prompt private. It can contain user-provided acceptance criteria. Static review guidance uses fixed text. A normal submission hook without a record cannot recover this context. The feature does not collect chat history, scan for project records or execute a browser check.

When a correction names a control or feature, describe the actual edit target. A word like “button” in an unrelated sentence cannot reliably identify a software task. The matching rules are deliberately limited. If a request is ambiguous, check the selected scope and active requirements with project show. Omit the record when working on a different task.

### When the active list exceeds the prompt allowance

The acceptance array uses up to 1,800 UTF-16 units by default. A manual rule appears once in this array when its text and statement are identical. The original record and the full requirements in JSON and compact responses retain both fields. Current instructions take priority, followed by the last and first active saved rows when they fit. Next, up to three middle rows can take priority when their statements share distinctive words with the edit. The comparison ignores case and accent marks and gives rarer words more weight. It uses only active rules from the selected scope. Other rows fill the remaining space from the end. The match can miss paraphrases and can favor a wrong meaning of the same word. Review the full record before delivery. Included rows keep their recorded order.

A partial array is a prompt preview. Check the omitted count and inspect the full requirements field or use project show with the same record, project and scope. For omitted criteria from the current request, check the original request. Never claim a review covered an unseen rule. The first saved rule is not necessarily the most important one.

## A review request followed by background evidence

If you explicitly request the Round Table or Foresight and ask a consequential question with alternatives, a short sentence describing the issue can follow. For example, “Use the round table of experts. Should we release the product now or wait? Our design changes hid the buttons.” The word “design” describes what changed. It does not ask for button artwork.

This exception covers a narrow English sentence pattern. Other phrasing can stay quiet. Commands to create or edit a deliverable, output restrictions and opt-outs retain their existing priority. A review supplies perspectives and a suggested check to the same assistant. It cannot verify the outcome by itself.

For a vendor choice, the word “vendor” alone no longer triggers questions about software seat counts when a decision review applies. A software or pricing signal can still route the question to the purchase checks. Explicit plugin selection takes precedence.

## Ordinary choices with hard limits

For a general choice, the automatic Round Table and Foresight review asks which assumption could change the decision and how to test it cheaply. The assistant should give one answer without claiming an outside consultation. The wording is shorter when the existing quantity parser finds no monetary amount, percentage, duration or recognized unit. It can miss quantities written in words. Requests with a detected quantity keep the earlier full wording. Explicit panel requests and dedicated checks for releases, migration and shared data keep their own guidance.

A job start date can be a scheduling issue. A request about a start or joining date alone does not call for an equity calculation. Pay, equity and explicit selection can still trigger the specialist route. These routing checks cannot establish that a later answer respected every limit.

## Trying an accidental double-click

On a trusted offline trial copy, set the top-level field `"secondGesture": "doubleClick"` to try adding one entry twice rapidly. Omit the field to keep the original single click. The original app and the first upgraded view keep their existing actions. The second upgraded view fills its fields once, then double-clicks Add. Any conflict retry is still a single click.

Two browser pointer presses must reach the same control, including a child inside it. A disabled button can receive a second press without submitting again. A moving target that misses the second press leaves the test unverified. A successful result includes `checked.secondGesture`. For manual evidence include the same top-level field and set `pressesOnAdd` on the saveSecond or blocked event to the measured count. Leave this information absent when no double-click was attempted.

The duplicate status means storage contained multiple copies of the second ID and value during its save, recovery or restart. The other open view may observe a temporary duplicate that has disappeared by the time the save finishes. A separate extra ID can instead cause a storage mismatch. Duplicate display rows alone do not prove a duplicate save. The test covers this mouse gesture in a disposable browser. It cannot establish behavior on a touch device, after a network retry or on an actual payment system.

## A warning can show the earlier list

Some apps wait for a person to choose Refresh and retry before showing the other tab's changes. At the blocked step only, the list and displayed total may still match the opening state of the second view. The current stored records must remain intact. Report the visible warning and a prevented save, including an observed empty writes array. The retry must produce an observed write in the same document. Its display, storage and total must agree with the expected records and survive a cold restart.

A successful recovery reports recovered, checked.staleAtWarning set to true and exit 2. This is a separate outcome requiring intervention. Any other stale display remains a mismatch. Missing observations leave a check unverified.

## Starting a repeated-click check

Run the following command to print a JSON example. It reads no app files and starts no browser.

~~~sh
flawgate project continuity --example double-click
~~~

The output includes secondGesture set to doubleClick. As with the ordinary example, adapt the filenames, selectors, storage key, synthetic entries and units before using the trial option on trusted local copies. Asking how to check a double-click authorizes an explanation only. The optional hint requires an explicit test question about an offline HTML upgrade and a repeated save or addition. A test may observe a duplicate even if it is gone after restart.

An instruction question can start with “How do I test” or follow the app description. In either position the assistant should explain the check without attempting it. A question about writing a JavaScript handler or displaying a button is still a coding question. These are narrow English patterns. When the assistant lacks enough context, the printable CLI example remains available directly.

## Saving a printed plan in Windows PowerShell

From a disposable folder containing trusted copies of the sample apps, choose an unused filename. The first line writes only the JSON template. The second line launches a trial, so use it only after confirming that the plan matches both files and that testing is authorized.

~~~powershell
flawgate project continuity --example double-click > supper-check.json
flawgate project continuity --trial supper-check.json
~~~

The continuity commands accept JSON in UTF-8 with or without a byte order mark, or UTF-16 with a little-endian or big-endian mark. The limits are 32 KiB for plans and 8 MiB for observation files, counted in bytes before decoding. The checker rejects malformed encodings because replacing broken text could hide a change of record ID. This support concerns JSON supplied to the continuity checker. Use UTF-8 for the HTML fixtures.

## When the numbers match but a note disappears

An explicit offline browser trial now checks other stored fields on the same records, including fields absent from the visible list. No extra plan setting is needed. The baseline is the old app's cold restart for original rows and the first saved snapshot for each addition. The checker compares later snapshots and captured intermediate writes by the configured ID. New top-level keys and changes in object key order are allowed. Existing nested values and array order must match. A deliberate conversion, including a changed timestamp, can trigger review.

If the row and total checks otherwise pass, a changed or missing detail reports field_mismatch and exits with code 2. Inspect the conversion on a trusted copy. This does not prove deletion. A separate whole-row error keeps its own diagnosis. Successful reports include checked.storedDetails when there were additional fields to compare. Names and values of those fields stay inside the disposable Python process. The checker neither collects the user's real records nor verifies display or editing of additional fields. This check covers the sampled synthetic records only. No fields are inferred from an exported screenshot or a saved observation file.

## Comparing extra fields in supplied observations

With project continuity --file, include any additional properties to compare directly on the stored rows and on every row of reported intermediate writes. Use synthetic values. For example, a stored row could be {"id":"book","value":3,"loan":{"due":"Friday","renewed":false}}. The visible row only needs id and value. Compare the same fields at each step. A missing property can mean missing evidence, so review any field_mismatch before drawing conclusions. Saving a result with only id and value provides no evidence about notes.

The check uses the first stored snapshot for each ID, respects permitted removals, allows added top-level fields and ignores object key order. Array order, nulls, booleans and strings matter. For extra properties in saved JSON observations, use safe integers and at most 16 nested levels. Represent exact fractions as strings or use integer minor units. The reader works on parsed JSON. Avoid duplicate keys. The report includes checked.storedDetails only if at least one extra field was covered. The input file remains the caller's responsibility. Keep private data out of it.

## A correct list can still lose the information someone needs

A browser trial looks for extra top-level stored strings that originally appear as standalone text or after a label ending in a colon and space on the matching row. For example, the desk for collecting a book must remain beside the same reader. The check starts at the cold original snapshot for existing rows and at the first saved snapshot for additions. It ignores previously undisplayed fields, controls, the configured ID and the amount. It normalizes whitespace and treats the original and redesigned rows alike. It compares both the full text and the text after the first colon and space. For example, Cook: Jo must never match Cook: Jo Ann. A successful comparison adds checked.displayedDetails. Without this flag, do not assume that the checker compared extra displayed text.

A display_mismatch with exit 2 calls for reviewing the redesigned row. The original text could be reformatted, behind a disclosure or on a different record. An actual stored-field mismatch takes priority. This is a DOM text check in the supplied synthetic trial. It cannot prove readability, clipping, contrast, accessibility, editability or availability on another device.

## Visible details in a saved observation file

To compare the text someone could see, supply the same extra string fields directly on each visible row. For example, {"id":"reader-1","value":3,"collection":"Counter A"}. Keep the field name stable and record the observed text separately from storage. The checker compares nonempty strings first observed with that ID, collapsing whitespace. Changes in list order are allowed. A changed value, including an observed empty string, reports display_mismatch. An omitted field or a later non-string value leaves the result unverified. Capture all steps. Prioritize storage problems before interpreting the display.

Only supply text that should remain stable. An intentional change in wording merits review. A successful result sets checked.displayedDetails only if an extra string was compared. With no extra visible text, the prior ID and value checks still run.
