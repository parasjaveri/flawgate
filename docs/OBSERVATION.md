# Independent outcome observation

FlawGate 5.3.0

## Try the six-case demo

From the FlawGate directory run `node checks/observe-demo.mjs`. It creates temporary local files and uses separate CLI processes. It needs no model, API key or installation. Use Node 24 or newer. Run `npm run test:integrity` for the combined suite.

## How to integrate

The trusted caller, outside the writing agent, chooses the destination and freezes the intended change. Give the writing agent only the permissions needed for the task. Keep the pin and the original plan outside its control. Use a fresh process to check the actual data.

1. Supply a trusted plan in plan.json. The example below observes an append to an existing JSON array. The object already stored at n41 must be absent before the write. Use a different identifier for each new record.
2. Capture the baseline before dispatch. Record the printed pin separately. Capture uses exclusive creation to avoid replacing a previous manifest.
3. Perform the authorized write in your own application. The observer never writes to that application.
4. Run observe for the effect or delivery for the full verdict. A successful capture alone has no bearing on completion.

~~~json
{
  "intent": {
    "id": "note-041",
    "scope": "demo/notes",
    "action": "append",
    "version": "1",
    "marker": "example-a",
    "request": {"text":"Blue"},
    "expected": {"id":"n41","text":"Blue","pinned":false}
  },
  "targets": [{"kind":"json","file":"notes.json","key":"id"}],
  "delayMs": 500
}
~~~

~~~powershell
$before = node cli/index.mjs project capture --file plan.json --out before.json | ConvertFrom-Json
$pin = $before.pin
# Retain the pin separately. Run the authorized application action here.
node cli/index.mjs project observe --file before.json --pin $pin --claim DONE
node cli/index.mjs project delivery --require-observation --observe before.json --pin $pin --file checks/example-delivery.json
~~~

The last line uses synthetic reported stages for this example. In real use, supply your own delivery evidence and preserve the other required checks. --claim accepts DONE, FAILED or UNKNOWN for diagnostics. The same data yields the same effect decision whichever claim is supplied. Exit 0 supports the requested check, 2 holds completion and 1 indicates an invocation error. Never treat an error as a retry instruction.

## Targets and guarantees

- Pin one to eight targets. Paths are resolved relative to the plan. The capture includes absolute paths, the intended payload and hashes of prior rows. Keep it private. No secrets or private records should be put in public reports.
- For JSON, use a root array or add a path such as ["project","notes"] to select a nested array. The reader checks that array, including the order of existing records. Append requires the new record at the end. Replace needs exactly one existing record with that key and a changed expected value. Other data outside the selected array is outside the comparison.
- For SQLite, use a real table and a trusted local database. For example, use {"kind":"sqlite","file":"notes.db","table":"notes","key":"id","jsonColumn":"body","bindings":{"owner":"scope","operation":"id"}}. This reads the entire table, extracts the stored JSON body and verifies the owner and operation columns on the target. Omit jsonColumn to compare all columns directly. Every record must carry the selected key. Choose a key unique across the selected table. Unbound metadata outside a JSON target body is outside the expected projection. Existing unrelated rows are compared in full, independent of their physical order. No caller-supplied SQL is run.
- Use exact text or safe integers. JSON decimal tokens, duplicate fields, ambiguous inputs, unreadable files and oversized inputs cannot establish success. Local JSON inputs are limited to 8 MiB. Arrays and tables are limited to 10,000 rows. Use small, dedicated datasets for this preview.
- The default second read occurs after a 500 ms pause. Set delayMs from 50 to 60,000. File identity, size and timestamps plus SQLite data_version are monitored between samples. A change can cause a hold even if both reads match. It can be unrelated. Only set allowActivity to true in the trusted plan when two point-in-time observations suffice. Other rows must still match at both reads.
- The observer is local and independent of the writer's claimed response. The pin is a digest, not an authenticated signature. A caller controlling the pin, plan or host can subvert it. This checks state at sampled times and signals intervening activity, without proving authorship, perpetual persistence, every transient event or the user's broader goal. Targets are read sequentially, without a distributed transaction. For a later durability check, reuse the original capture and trusted pin.
- EFFECT_OBSERVED confirms the measured state. HOLD requires reconciliation. The delivery route also requires matching reported intent, outcome and delivery stages. A pure core assessment with requireObservation set cannot replace the local reader. Existing plain checks remain available. The MCP evidence tool has no new filesystem access.
- The local JavaScript subpath flawgate/observe exports captureObservation, observeOutcome and observeDelivery. The trusted caller supplies the capture path and pin separately from any writer-supplied evidence. No new background service, hook or external API is enabled.
