# Independent task generation

Generate test data before looking at a builder's implementation or passing examples. Keep the task commitment outside the builder's control. An independent reviewer checks that the operations and data are allowed, maps visible labels on a disposable local copy, and approves the journey pins. Use a fresh task file for a new trial. Preserve failed trials.

## Supported scope

The first generator targets initially empty, persistent title collections. It recognizes English cues for saving two items, reopening, removing either, preserving the other, clearing and repeating. Similar titles, spaces and hyphens must be allowed. Accents are generated when requested. Do not add requirements to make a goal match. A keyword match cannot establish that all constraints are covered. For unsupported tasks use a separately reviewed [journey](JOURNEY.md).

The generator receives the goal and a random seed. It chooses a shared-prefix pair and a hyphen-versus-space pair, alternates which item is removed first and computes the expected survivor. Each cycle saves both titles, reopens, checks count and titles, deletes one, reopens to check the count and exact survivor, deletes the survivor and reopens to check empty. The second cycle retains the profile. The seed reproduces a small finite vocabulary. The hash provides integrity when stored independently. It cannot prove who wrote the goal, prevent cherry-picking or detect prior exposure outside the supplied journey.

## Run locally

Use Node and the Chrome and Python Playwright setup from JOURNEY.md. From the package root, the following PowerShell example creates fresh files in a temporary folder.

```powershell
$dir = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
New-Item -ItemType Directory $dir | Out-Null
$goal = 'Save multiple distinct titles, reopen, remove either one, preserve the other exactly, then clear and repeat. Similar titles, spaces, hyphens and accented letters are supported.'
$task = node cli/index.mjs project generate --goal $goal --out "$dir/task.json" | ConvertFrom-Json
$task.tasks
$seal = $task.commitment
```

Retain the original seal independently, then inspect the accessible labels. The example uses [mapping.json](../checks/generate/mapping.json). Provide plain labels, with one {value} placeholder each for visible item text and the accessible remove button. Copy only trusted static assets.

```powershell
Copy-Item checks/generate/index.html $dir
node cli/index.mjs project bind --file "$dir/task.json" --commitment $seal --labels checks/generate/mapping.json --out "$dir/bound.json"
$preview = node cli/index.mjs project journey --file "$dir/bound.json" --fingerprint | ConvertFrom-Json
$preview.preview | Format-Table
```

After checking the preview, bundle and scope, retain the approved pin. The following runs just the independent task.

```powershell
node cli/index.mjs project journey --file "$dir/bound.json" --journey-pin $preview.pin
```

For paired delivery, provide the separately approved original plan, pin and release evidence. The following command assumes those files and values are supplied by the reviewer.

```powershell
node cli/index.mjs project delivery --file $evidence --journey $originalPlan --journey-pin $originalPin --require-challenge --challenge "$dir/bound.json" --challenge-pin $preview.pin --commitment $seal
```

The paired check requires different pins, the same entry, identical asset bytes, matching release markers and versions, and all primary modes in the challenge. A generated title matching any typed primary value after Unicode compatibility normalization and lowercasing causes a hold. Review overlaps and record them before selecting additional cases. A failure, missing evidence or changed file blocks completion. Keep independent destination checks where writes matter. A visible count alone cannot prove storage integrity. This opt-in check does not run on every prompt.
