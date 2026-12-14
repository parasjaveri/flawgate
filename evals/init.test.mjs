import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, writeFile, rm, mkdir, cp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { syncVersion } from '../scripts/sync-version.mjs';
import { runFlawGateInit, ALWAYS_ON_RULE_BODY } from '../cli/init.mjs';

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'flawgate-init-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return { root, cwd: join(root, 'project'), homeDir: join(root, 'home') };
}

const names = ['flawgate', 'flawgate-marketing'];
const codexNames = [...names, 'flawgate-foresight'];
const skillFiles = (root, skills = names) => skills.flatMap(n => ['SKILL.md', 'assets/logo.svg', 'agents/openai.yaml'].map(f => root + n + '/' + f));
const paths = {
  codex: [...skillFiles('home/.agents/skills/', codexNames), 'home/.agents/skills/flawgate/scripts/doctor.mjs', 'project/AGENTS.md'],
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
    ...codexNames.flatMap(n => ['skills/', 'plugin/skills/'].map(d => d + n + '/assets/logo.svg'))]) {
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

const expectedLabels = {
  flawgate: 'FlawGate',
  'flawgate-foresight': 'FlawGate Foresight',
  'flawgate-marketing': 'FlawGate Marketing',
};
const metadata = async (folder, name, version) => {
  const source = await readFile(join(folder, name, 'SKILL.md'), 'utf8');
  const yaml = await readFile(join(folder, name, 'agents/openai.yaml'), 'utf8');
  const label = expectedLabels[name] + ' v' + version;
  assert.equal(yaml.match(/^  display_name: "([^"]+)"\r?$/m)?.[1], label);
  const manifest = source.split(/\r?\n---\r?\n/)[0];
  assert.equal(manifest.match(/^name: ([\w-]+)\r?$/m)?.[1], name);
  assert.ok(manifest.includes(label));
  assert.ok(source.includes('# ' + label));
};

test('installed labels show the package version and invocation names stay stable', async t => {
  const opts = await fixture(t);
  const { version } = JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
  await runFlawGateInit({...opts,foresight:true});
  for (const path of ['.agents/skills','.gemini/config/skills']) {
    for (const name of Object.keys(expectedLabels)) await metadata(join(opts.homeDir,path),name,version);
  }
  for (const name of codexNames) await metadata('plugin/skills',name,version);
  for (const dir of [join(opts.cwd,'.cursor/commands'),join(opts.cwd,'.windsurf/workflows'),join(opts.homeDir,'.claude/commands')]) {
    for (const name of names) {
      const content=await readFile(join(dir,name+'.md'),'utf8');
      assert.ok(content.split('\n---\n')[0].includes(expectedLabels[name]+' v'+version));
    }
  }
});

test('a future version propagates to standalone and plugin labels and stale releases fail checks',async t=>{
  const {root}=await fixture(t);
  for (const file of ['skills','plugin/skills','README.md','core/engine.mjs','core/rates.mjs','plugin/plugin.json',
    'docs/REQUIREMENT-INTEGRITY.md','docs/CODEX-HOOK.md','server.json','extension/manifest.json'])
    await cp(file,join(root,file),{recursive:true});
  for(const version of ['9.8.7-rc.12','9.8.7']){
    await writeFile(join(root,'package.json'),JSON.stringify({version}));
    await assert.rejects(syncVersion(root,true),/sync:version/);
    await syncVersion(root);
    assert.deepEqual(await syncVersion(root,true),[]);
    const readme=await readFile(join(root,'README.md'),'utf8');
    assert.ok(readme.includes('npx -y flawgate@'+version+' init'));
    assert.ok(readme.includes('`flawgate@3.7.0`'), 'Keep the v3 rollback example pinned.');
    for(const name of Object.keys(expectedLabels)) await metadata(join(root,'skills'),name,version);
    for(const name of codexNames) await metadata(join(root,'plugin/skills'),name,version);
    assert.equal(JSON.parse(await readFile(join(root,'extension/manifest.json'),'utf8')).version,'9.8.7');
    assert.equal(JSON.parse(await readFile(join(root,'plugin/plugin.json'),'utf8')).version,version);
  }
});

test('first-use examples cover the proposal, and the separate renewal still computes correctly', async () => {
  const {runUniversalKernel} = await import('../core/index.mjs');
  const readme = await readFile('README.md', 'utf8');
  const first = readme.match(/^\$flawgate (.*40 seats.*)$/m)?.[1];
  const terminal = readme.match(/flawgate@latest run "([^"]*40 seats[^"]*)"/)?.[1];
  assert.ok(first && terminal);
  const opening = readme.match(/^> (I’m buying .*48,000.*)$/m)?.[1];
  assert.ok(opening);
  const home = await readFile('docs/index.html', 'utf8');
  assert.ok(home.includes(opening));
  assert.doesNotMatch(home, /40 seats|11,760|29,400/);
  for (const module of ['commitments', 'foresight']) {
    const file = module + '.mjs';
    assert.deepEqual(await readFile('docs/assets/' + file), await readFile('extension/' + file));
  }
  const {review} = await import('../docs/assets/foresight.mjs');
  const before = home.match(/id="request"[^>]*>([^<]*)</)[1];
  const after = home.match(/id="draft"[^>]*>([^<]*)</)[1];
  assert.match(home, /#challenge-deal/);
  assert.equal(before, 'I’m free after 6 pm.');
  assert.equal(after, 'See you at 6 pm!');
  assert.equal(review(before, after).items[0].title, 'Deadline wording changed');
  assert.deepEqual(review(before, 'What time after 6 pm works for you?').items, []);
  const request = 'Please deliver by Friday.';
  assert.equal(review(request, 'We will ship by Friday.').items[0].title, 'Arrival date unconfirmed');
  assert.deepEqual(review(request, 'We will deliver by Friday.').items, []);
  for (const file of ['docs/install.html', 'docs/examples.html']) {
    const html = await readFile(file, 'utf8');
    const prompts = [...html.matchAll(/<strong>[$@/]flawgate<\/strong> ([^<]*)<\/code>/g)];
    const desktop=html.match(/<section class="app-panel" id="use-codex"[\s\S]*?<\/section>/)?.[0];
    assert.match(desktop,/desktop[\s\S]*<code>@<\/code>.*CLI or IDE.*\$flawgate/);
    assert.match(desktop,/FlawGate Foresight is included/);
    assert.match(html,/flawgate@latest init --target codex<\/code>/);
    assert.equal(desktop.match(/data-clip><code>([^<]*)<\/code>/)?.[1],opening,file);
    assert.equal(prompts.length, 5, file);
    for (const [,sample] of prompts) assert.equal(sample, opening, file);
  }
  for (const input of [first, terminal]) {
    const answer = runUniversalKernel(input);
    assert.equal(answer.pluginId, 'saas-vendor');
    const {inputs,metrics} = answer.evaluation;
    assert.equal(inputs.seats - inputs.active_seats, 16);
    assert.equal(metrics.annual_unused_seat_waste, 11760);
  }
});

test('challenge results depend on the actual draft, including rewrites and empty lines', async () => {
  const {cases, assess} = await import('../docs/assets/challenges.mjs');
  const expected = {
    deal: [[1, 2, 4], [3, 5]],
    trip: [[0, 2, 5], [1, 4]],
    launch: [[0, 2, 5], [1, 3]]
  };
  for (const [id, {rows}] of Object.entries(cases)) {
    assert.equal(rows.length, 6);
    for (const v of [0, 1, 2]) {
      const results = assess(id, rows.map(row => row[v]));
      const flagged = results.flatMap((r, i) => r.items.length ? [i] : []);
      assert.deepEqual(flagged, v ? expected[id][v - 1] : [], id);
    }
  }
  const texts = cases.deal.rows.map(row => row[1]);
  const terms = assess('deal', texts)[1];
  assert.match(terms.note, /24,000 more upfront/);
  assert.equal(terms.items.length, 2);
  texts[1] = 'Deposit $16,000. Final payment $32,000.';
  const revised = assess('deal',texts)[1];
  assert.equal(revised.note, '');
  assert.equal(revised.items[0].to, '$16,000');
  texts[1] = '  ';
  assert.equal(assess('deal',texts)[1].empty, true);
});
