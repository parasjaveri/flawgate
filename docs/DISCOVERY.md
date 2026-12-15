# Independent task discovery

Start with the user's own request and an independent reviewer. Keep the builder's test script, completion claim and preferred sample data out of task selection. Capture the original goal before seeing the implementation. Identify indispensable outcomes and exclusions. Observe accessible labels separately on a trusted disposable copy. Supply synthetic examples only. Review every generated expectation before retaining a pin.

## Try the included example

From the FlawGate directory in PowerShell, run

```powershell
node cli/index.mjs project discover --goal "Correct the guest name, reopen, cancel, then book again."
$file = "checks/journey/card.json"
$review = node cli/index.mjs project journey --file $file --fingerprint | ConvertFrom-Json
$review.preview | Format-Table
```

After checking the preview and local assets, keep the returned pin separately. Use the reviewed value for the run.

```powershell
node cli/index.mjs project journey --file $file --journey-pin $review.pin --claim DONE
```

For release checks, supply the card to project delivery with --require-journey --journey <card> --journey-pin <reviewed-pin> --file <release-evidence>. Keep destination checks for actual writes. A generated card follows the existing [journey controls](JOURNEY.md). The pin covers the goal, labels, examples, generated actions, modes, time budgets and bundled assets. Edited inputs require review. Older explicit plans keep their original pins.

## Scope and limits

Discovery matches English cues for corrections, returns, removals, reuse, coexistence, retries and search. Each suggestion shows its triggering word. Missing cues describe gaps for the supported template. Extra cues suggest separate checks. Unknown wording can be missed. Review the full original brief even when a template matches. Discovery never launches a browser and cannot certify intent or the independence of a reviewer.

The executable template assumes one empty collection, one textbox, buttons, persistent storage and a form available after opening the empty list. Use [the sample card](../checks/journey/card.json) for the exact fields. Choose two valid values whose draft forms with a trailing x are editable. The item and detail labels must each include {value} once. Reviewers choose labels and expected text. The compiler chooses all 26 steps. It corrects a draft, saves, reopens, selects the exact item, checks details, removes it and verifies the empty state after reopening. It repeats with the second value in the same logical profile. Reopening carries cookies and local storage. Modes remain isolated. An empty message alone cannot prove permanent deletion or preservation of siblings. Use separate checks for both.
