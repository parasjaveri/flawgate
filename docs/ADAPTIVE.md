# Adaptive collection verification

When a collection supports three persistent records and the product accepts the chosen title length, a reviewer can use this optional 30-step challenge. Confirm the full user goal and constraints independently. Keep the two-record generator for smaller collections and retain the primary journey for release decisions.

## How it works

1. Save two titles with a common prefix. One reaches an explicitly supported length. Reopen, verify both titles and measure which visible row the longer title occupies. Delete that title. Reopen and verify the exact shorter survivor and count. Clear it and confirm empty after reopening.
2. Add three titles. The middle insertion is the common prefix. Its two neighbors differ by a space versus a hyphen. Reopen, delete the prefix and check the count and both survivors after reopening.
3. When clearing the remaining pair, start with the opposite visual row from the first two-record deletion. This challenges controls that work on just one row. Reopen and verify empty.

The plan commits to both branches before execution. Only the order of the last two removal buttons changes. The runner compares document coordinates of visible title text, top to bottom then left to right. Identical coordinates, missing rows and an incomplete selection trace cannot pass. Each mode chooses separately. A run reports zero-based firstRow, secondRow and whether the fallback order was used. A trace records the selected order at decision time. It cannot guarantee stable positions during a later animation.

## Try the example

From the package root, use the trusted disposable sample with the [local Chrome setup](JOURNEY.md).

```powershell
$file = 'checks/generate/adaptive.json'
$review = node cli/index.mjs project journey --file $file --fingerprint | ConvertFrom-Json
$review.preview | Format-Table
$review.branch | ConvertTo-Json -Depth 5
```

Review the full plan, alternate buttons, app files and goal before using the approved pin.

```powershell
node cli/index.mjs project journey --file $file --journey-pin $review.pin
```

To create a private challenge, follow [generation and paired delivery](GENERATION.md) and add --three-item-length 32 to project generate. This flag explicitly confirms three simultaneous records and support for a title of the chosen length. Use a reviewed integer from 24 through 80. The command defaults to the existing two-record generator when omitted. Do not force a match on an unsupported goal.

## What the action budget measures

The cap covers 30 scripted steps per mode. Each type, activation, visible assertion or reopen counts once. Position measurements, waits and internal keyboard actions are outside that count. The 60-step comparator runs two separate 30-step journeys. Paired delivery still runs the primary journey in addition to the challenge.

This design trades some intermediate observations for coverage of three records. In particular it skips the initial two-record count, the full three-record listing before deletion and the count between the last two removals. Keep those checks when required. The tests do not establish human usability or elapsed-time savings.
