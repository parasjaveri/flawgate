import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, writeFile, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { runFlawGateInit, ALWAYS_ON_RULE_BODY } from '../cli/init.mjs';

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'flawgate-init-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return { root, cwd: join(root, 'project'), homeDir: join(root, 'home') };
}

const names = ['flawgate', 'flawgate-marketing'];
const skillFiles = root => names.flatMap(n => ['SKILL.md', 'assets/logo.svg', 'agents/openai.yaml'].map(f => root + n + '/' + f));
const paths = {
  codex: [...skillFiles('home/.agents/skills/'), 'project/AGENTS.md'],
  antigravity: skillFiles('home/.gemini/config/skills/'),
  claude: [...names.map(n => 'home/.claude/commands/' + n + '.md'), 'home/.claude/CLAUDE.md'],
  cursor: [...names.map(n => 'project/.cursor/commands/' + n + '.md'), 'project/.cursor/rules/flawgate.mdc'],
  windsurf: [...names.map(n => 'project/.windsurf/workflows/' + n + '.md'), 'project/AGENTS.md'],
};
paths.all = [...new Set(Object.values(paths).flat())];

for (const [target, expected] of Object.entries(paths)) {
  test('init ' + target + ' previews and installs only the expected files', async t => {
    const opts = { ...await fixture(t), target };
    const plan = await runFlawGateInit({ ...opts, dryRun: true });
    assert.deepEqual(await readdir(opts.root), []);
    const result = await runFlawGateInit(opts);
    assert.deepEqual(plan.actions.map(a => ({ ...a, dryRun: false })), result.actions);
    const actual = result.actions.map(a => relative(opts.root, a.filePath).split(sep).join('/'));
    assert.deepEqual(actual.sort(), [...expected].sort());
    for (const { filePath, bytes } of result.actions) {
      const text = await readFile(filePath, 'utf8');
      assert.equal(Buffer.byteLength(text), bytes);
      assert.ok(bytes > 0);
      if (filePath.endsWith('SKILL.md')) {
        const name = filePath.split(sep).at(-2);
        assert.ok(text.startsWith('---\nname: ' + name + '\ndescription:'));
        assert.equal(text, await readFile(new URL('../skills/' + name + '/SKILL.md', import.meta.url), 'utf8'));
      }
    }
  });
}

test('upgrade replaces stale rules once and preserves user text across reinstalls', async t => {
  const opts = await fixture(t);
  const files = [join(opts.cwd, 'AGENTS.md'), join(opts.homeDir, '.claude', 'CLAUDE.md')];
  await mkdir(opts.cwd);
  await mkdir(join(opts.homeDir, '.claude'), { recursive: true });
  for (const file of files) {
    await writeFile(file, 'before\n<!-- FLAWGATE:START -->old<!-- FLAWGATE:END -->\nafter');
  }
  await runFlawGateInit(opts);
  await runFlawGateInit(opts);
  for (const file of files) {
    assert.equal(await readFile(file, 'utf8'), 'before\n' + ALWAYS_ON_RULE_BODY + '\nafter');
  }
});

test('typos cannot report a successful setup', async t => {
  const opts = await fixture(t);
  await assert.rejects(runFlawGateInit({ ...opts, target: 'codx' }), /Unknown init target/);
  assert.deepEqual(await readdir(opts.root), []);
});

test('brand assets match the website in every distribution', async () => {
  const load = async f => (await readFile(new URL('../' + f, import.meta.url), 'utf8')).trim();
  const source = await load('docs/assets/mark.svg');
  for (const path of ['extension/icons/icon.svg', 'plugin/assets/logo.svg',
    ...names.flatMap(n => ['skills/', 'plugin/skills/'].map(d => d + n + '/assets/logo.svg'))]) {
    assert.equal(await load(path), source, path);
  }
});

test('Cursor upgrades keep user rules and customized front matter across repeated installs', async t => {
  const opts = { ...await fixture(t), target:'cursor' };
  const dir = join(opts.cwd,'.cursor','rules');
  await mkdir(dir,{recursive:true});
  const file = join(dir,'flawgate.mdc');
  const metadata = '---\r\ndescription: Team review\r\nalwaysApply: false\r\n---\r\n';
  const prefix = metadata + 'Before the generated rule.\r\n';
  const suffix = '\r\nAfter the generated rule.\r\n';
  const original = prefix + '<!-- FLAWGATE:START -->old<!-- FLAWGATE:END -->' + suffix;
  await writeFile(file,original);
  await runFlawGateInit({...opts,dryRun:true});
  assert.equal(await readFile(file,'utf8'),original);
  await runFlawGateInit(opts);
  await runFlawGateInit(opts);
  assert.equal(await readFile(file,'utf8'),prefix+ALWAYS_ON_RULE_BODY+suffix);
});

test('Cursor refreshes its own version without losing a local addition', async t => {
  const opts = { ...await fixture(t), target:'cursor' };
  const file = join(opts.cwd,'.cursor','rules','flawgate.mdc');
  await runFlawGateInit(opts);
  const original = await readFile(file,'utf8');
  for (const old of ['3.7.0','4.0.0-rc.2']) {
    await writeFile(file,original.replace(/FlawGate v\S+ Always-On/, 'FlawGate v'+old+' Always-On')+'My note\n');
    await runFlawGateInit(opts);
    assert.equal(await readFile(file,'utf8'),original+'My note\n');
  }
});
