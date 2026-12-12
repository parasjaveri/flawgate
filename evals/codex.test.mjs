import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { preSubmit } from '../cli/codex-submit.mjs';
import { configureCodex } from '../cli/codex-hook.mjs';

const event = prompt => ({ hook_event_name: 'UserPromptSubmit', prompt });
const quote = 'SaaS renewal: $29,400 per year for 40 seats. 24 active.';
async function temp(t) {
  const cwd = await mkdtemp(join(tmpdir(), 'FlawGate test '));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  return cwd;
}

test('only main-thread submissions qualify and routine prompts stay quiet', () => {
  for (const value of [null, {}, event(''), event('Translate hello to Spanish'), event('Write a haiku'),
    event('a'.repeat(24001)), { ...event(quote), agent_id: 'nested' }, { ...event(quote), hook_event_name: 'Stop' }]) {
    assert.deepEqual(preSubmit(value), {});
  }
});

test('only an explicit preview stops ordinary processing', () => {
  const result = preSubmit(event('fg? ' + quote));
  assert.equal(result.decision, 'block');
  assert.match(result.reason, /11760/);
  assert.equal(result.hookSpecificOutput, undefined);
  assert.equal(preSubmit(event(quote)).decision, undefined);
  assert.deepEqual(preSubmit(event('How do you spell fg?')), {});
});

for (const [q,pattern] of [
  [quote, /11760/],
  ['SaaS renewal: 40 seats at $10/seat, 52 active.', /Confirm seat counts/],
  ['My colleague sent you a spreadsheet yesterday. Which row is wrong?', /excerpt/],
  ['Ask one question at a time about books.', /requested number/],
  ['Make it confident. We can deliver only if they approve.', /conditional/],
  ['The agreement says cancel anytime, but the order form auto-renews. Should I sign?', /written commitment/],
  ['Just confirm I am right about this decision.', /premise/],
]) {
  test('safe contextual guidance: ' + q, () => {
    const result = preSubmit(event(q + ' UNIQUE_PRIVATE_STRING'));
    assert.equal(result.decision, undefined);
    assert.equal(result.hookSpecificOutput?.hookEventName, 'UserPromptSubmit');
    assert.match(result.hookSpecificOutput.additionalContext, pattern);
    assert.doesNotMatch(JSON.stringify(result), /UNIQUE_PRIVATE_STRING/);
    assert.ok(result.hookSpecificOutput.additionalContext.length < 400);
  });
}

test('offline installation survives spaces, preserves other handlers and is reversible', async t => {
  const cwd = await temp(t);
  const plan = await configureCodex('install', { cwd, dryRun: true });
  assert.deepEqual(await readdir(cwd), []);
  const original = { description: 'Existing', hooks: { UserPromptSubmit: [{ hooks: [{ type: 'command', command: 'example' }] }] } };
  await mkdir(join(cwd, '.codex'));
  await writeFile(plan.path, JSON.stringify(original));
  const installed = await configureCodex('install', { cwd });
  assert.equal((await configureCodex('install', { cwd })).changed, false);
  assert.equal((await configureCodex('status', { cwd })).registered, true);
  const handlers = JSON.parse(await readFile(plan.path, 'utf8')).hooks.UserPromptSubmit;
  assert.equal(handlers.length, 2);
  assert.equal(handlers[1].hooks[0].command, installed.command);
  const run = input => JSON.parse(execFileSync(installed.command, { cwd, shell: true, input, encoding: 'utf8' }));
  assert.match(run(JSON.stringify(event(quote))).systemMessage, /11760/);
  for (const [prompt, pattern] of [
    ['My sister and I have not booked anything. Can you plan a cheap night away?', /departure point/],
    ['Plan a short trip from Bath with a child under 5. Keep costs down.', /departure point/],
    ['Design a shared garden log app I can build in one weekend.', /shared data/],
    ['We have two days to make a shared app. Where should we start?', /handoff test/],
  ]) {
    const result = run(JSON.stringify(event(prompt)));
    assert.deepEqual(result, preSubmit(event(prompt)));
    assert.equal(result.decision, undefined);
    assert.match(result.hookSpecificOutput.additionalContext, pattern);
    assert.match(preSubmit(event('fg? ' + prompt)).reason, pattern);
  }
  for (const prompt of [
    'Plan a short trip. No questions.',
    'Could you suggest a song for the road trip?',
    'Design a button for our shared app this weekend.',
    'Build me a shared note app in one HTML file.',
  ]) assert.deepEqual(run(JSON.stringify(event(prompt))), {});
  assert.match(run(JSON.stringify(event('Build a shared note app in one HTML file. Read the attached report first.'))).systemMessage, /referenced material/);
  assert.deepEqual(run('invalid JSON'), {});
  await configureCodex('remove', { cwd });
  assert.deepEqual(JSON.parse(await readFile(plan.path, 'utf8')), original);
  assert.equal((await configureCodex('remove', { cwd })).changed, false);
});

test('invalid JSON and unexpected shapes never overwrite an existing file', async t => {
  const cwd = await temp(t);
  await mkdir(join(cwd, '.codex'));
  const path = join(cwd, '.codex', 'hooks.json');
  for (const bad of ['{', '[]', '{"hooks":{"UserPromptSubmit":null}}']) {
    await writeFile(path, bad);
    await assert.rejects(configureCodex('install', { cwd }));
    assert.equal(await readFile(path, 'utf8'), bad);
  }
});
