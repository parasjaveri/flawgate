# Independent user journey verification

FlawGate 5.3.0

## What the result means

JOURNEY_OBSERVED means a scripted task reached its specified visible result in every required browser mode on the pinned local bundle. HOLD means the task failed, the bundle changed or a check could not be completed. It does not authorize a retry. DELIVERY_SUPPORTED additionally requires the existing delivery checks to pass. These are task-specific observations. Human comprehension, taste, real devices, live backends, production availability and payment or message receipt require separate evidence.

## Try it

Run from the FlawGate directory with Node 24 or later, Chrome and Python 3.10+ with Playwright installed. The scripts launch headless Chrome with isolated browser contexts. No model, service or login is required.

~~~powershell
$plan = 'checks/journey/plan.json'
$pin = (node cli/index.mjs project journey --file $plan --fingerprint | ConvertFrom-Json).pin
node cli/index.mjs project journey --file $plan --journey-pin $pin --claim DONE
npm run test:journey
~~~

Repeat the first three lines with checks/journey/blocked.json to simulate a mobile obstruction. The expected exit code is 2. A verified run exits 0. Invocation or validation errors can exit 1. Exit 1 or 2 must never be counted as completion.

## Build a plan

Choose a trusted, disposable static bundle. Keep files beside the plan with simple filenames. The plan lists an HTML entry, all additional assets, a version, a marker, browser modes and ordered steps. The example plan reserves a room for a named guest, reopens the app, checks the exact details, cancels, reopens again and verifies the empty state.

- Use activate with role and exact accessible name for a button, checkbox, link, tab or menu item.
- Use type with role textbox or searchbox, an exact name and a synthetic value. The browser must focus the field and preserve what was typed.
- Use see for unique, exact visible text. FlawGate checks visibility, viewport bounds and occlusion at sampled points, then checks the text again after settleMs. A toast alone is a weak criterion. Check identity, quantity, the next action and recovery.
- Use within to distinguish controls inside a dialog, region, navigation, form, article, list item, group or main landmark. For example, add "within": {"role":"dialog"} to a Save step.
- Use reload to refresh the page, or reopen to close the browser context and create a new one with the saved cookies and local storage. Reopen drops session storage. It is not a full device restart and does not restore IndexedDB.
- Use only to restrict a step to a subset of the chosen modes, such as opening a navigation drawer on touch. Every selected mode must include a control activation and end with a visible assertion.

Desktop uses mouse input at 1366 × 900. Touch uses an emulated mobile browser at 390 × 844. Keyboard uses Tab navigation and Enter or Space on desktop. It never directly focuses a control using a script. This is a bounded keyboard reachability check, not an accessibility certification.

Default reaction time is 250 ms before interaction. Visible assertions settle for 350 ms by default. Each action has a default 2-second browser timeout. Plans are limited to 40 steps. The whole subprocess has a 120-second deadline. A missing, ambiguous, disabled or obscured control holds the result. Timeout does not establish a permanent defect.

## Use as a delivery requirement

The caller must review the task and asset list independently of the success claim, retain the fingerprint outside the writer's control and supply matching version and marker values. The pin covers both plan and bundle bytes. Recompute it only after reviewing intentional changes.

~~~powershell
node cli/index.mjs project delivery --file delivery.json --require-journey --journey $plan --journey-pin $pin
~~~

Add --require-observation --observe before.json --pin $observationPin to also require independently captured destination evidence. A successful journey cannot erase a failed stage or failed observation. The browser replay uses a separate copy. Destination verification checks the independently identified operation and does not establish that the replay wrote to production.

The Node entry point flawgate/journey exports journeyFingerprint, verifyJourney and gateJourney. Fingerprinting reads approved assets without launching a browser. No remote MCP endpoint launches a browser. No persistent hooks, privileges or automatic approvals are added.

## Boundaries

Only use trusted local fixtures with synthetic inputs. Browser requests are intercepted for an isolated test origin, service workers are blocked and remote resources and form submission are disabled. This is not a sandbox for malicious code. Networked, authenticated or cross-origin workflows need a separate approved test environment. Exact text, visibility and hit-testing are proxies for whether a person can use the interface. The runner cannot infer whether a first-time user understands a label. A test plan that omits a requirement cannot prove it.

The first practical extension is a recovery task. Give the user a realistic invalid input, require a useful correction message and check that valid fields survive correction. Then compare scripted success with unassisted human task completion.
