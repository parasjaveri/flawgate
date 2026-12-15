# Execution integrity and outcome verification

FlawGate 5.3.0

The CLI, JavaScript library and local MCP protocol now check whether an intended change occurred exactly once in the reported destination. Keep the original intent outside the agent producing the evidence. The strongest check needs a reader you trust.

## Run locally

From this directory's parent, use Node 24 or newer for all checks. No API keys or package installation are needed.

~~~powershell
node --test checks/integrity.test.mjs
node cli/index.mjs project outcome --example
node cli/index.mjs project outcome --file checks/example-outcome.json
node cli/index.mjs project delivery --require-outcome --intent checks/example-intent.json --file checks/example-delivery.json
~~~

The supplied examples are synthetic. CLI status 0 means the requested check passed, 2 means incomplete evidence or a mismatch and 1 means the command could not run. Check the JSON complete flag too. An unverified operation never authorizes another write.

## Protect a correction against retries

~~~powershell
node cli/index.mjs project remember "Keep title Blue" --record demo-notes.json --project demo --scope home --kind software --id title --audience beginners --operation-id demo-edit-001
~~~

Use a disposable folder or a new record for this example. The first call saves a correction. Repeating the same call reuses the matching effect. A changed request under the same key fails. Issue a new ID for a deliberate new action. Retain the operation ID before dispatch. The key is scoped to this project and scope within this record. A forgotten keyed correction leaves a hashed retired ID in the project record to prevent resurrection by a late retry. Old records without IDs cannot retroactively prove an operation.

Cooperating remember and forget writers use an exclusive adjacent lock, a synced temporary file, replacement and an exact readback. An interrupted writer can leave a lock. Inspect its PID, the record and any adjacent temporary output before clearing an orphaned lock. Do not bypass active writers. External editors, hard-linked files, network filesystems and restoration of older backups can defeat local assumptions. Use a normal local file. No claim is made about power-loss durability.

## Check destination evidence

Freeze the intent before starting. Include a unique id, scope including the target owner, action, version, marker, request and expected record. Include immutable record identity and protected fields in expected. Record each attempt with the original intent and reply of ack, lost or rejected. Source the final observation from a separate destination query covering every effect of this operation after the last attempt. Provide all identity fields, source, fresh, complete, afterAttempt, and effects. Each effect contains a receipt and the exact value in the agreed projection. Preserve array order, false, zero and nested fields. Use safe integer units or exact strings. Never round an ID or monetary input before capture.

The project delivery command accepts --intent to pin a separate trusted intent. --require-outcome prevents a submitted file from skipping verification. --operation-id and --scope can independently constrain the identity. The input may also set requireOutcome or supply outcome. Ordinary delivery calls without an outcome requirement retain stage-only semantics. Existing delivery failures still block completion. The local MCP tool verify_outcome validates the trace as supplied. No MCP tool writes a database or fetches remote evidence.

For direct callers use verifyOutcome(trace, {intent: frozenIntent}) or assessDelivery(evidence, {requireOutcome:true, intent:frozenIntent}) from core/index.mjs. Only one observed effect that matches the plan can pass. A lost reply can still be reconciled. Absence, rejection, stale or incomplete reads, changed payloads and duplicates block success. The evidence checker cannot authenticate a caller, detect fabricated observations, discover rows the reader omitted or prove the independent capture of an intent.

## SQLite adapter

Import executeOnce from ./cli/execute-once.mjs or the package subpath flawgate/execute-once. See checks/integrity.test.mjs for a complete runnable example. The adapter needs Node with node:sqlite. Use only trusted synchronous callbacks. write(db, intent) performs one local mutation and returns its stable receipt string. read(db, intent) must return every matching destination row as {receipt, value}, including duplicates. Scope the query to the correct operation and owner. Do not filter out incorrect values, return the expected object instead of reading, or limit the query to one row.

Callbacks must not issue transaction control statements, close the database, mutate the receipt table, call outside services or schedule asynchronous work. A new write and receipt share a transaction. The adapter checks before commit and again through a reopened database. Replays check both the receipt and the current state. Do not remove receipts while retries remain possible. The returned trace describes the current readback, not a complete historical log of attempts. Preserve your own dispatch history.

For email, payments, publishing and other external effects, use the provider's idempotency support and authoritative readback. If the outcome is ambiguous, reconcile before proceeding. A local receipt cannot make a remote service transactional. The local package does not intercept arbitrary AI calls, modify hook trust, grant authority, or publish a release.
