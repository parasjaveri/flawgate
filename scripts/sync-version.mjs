// Generate the metadata distributed as plain files. No work during a user prompt.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const labels = {
  'flawgate': 'FlawGate',
  'flawgate-marketing': 'FlawGate Marketing',
  'flawgate-foresight': 'FlawGate Foresight',
};
const release = /\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?/;

export async function syncVersion(dir = root, check = false) {
  const read = async file => (await readFile(join(dir, file), 'utf8')).replaceAll('\r\n', '\n');
  const { version } = JSON.parse(await read('package.json'));
  if (!version || version.match(release)?.[0] !== version) throw Error('Invalid package version.');
  const changes = new Map();
  async function set(file, text) {
    if (text !== await read(file)) changes.set(file, text);
  }
  const update = (text, prefix) => text.replace(new RegExp('(' + prefix + ')' + release.source, 'gm'),
    (_, start) => start + version);

  for (const [id, title] of Object.entries(labels)) {
    const base = 'skills/' + id;
    const md = update(update(await read(base + '/SKILL.md'), title + ' v'), 'flawgate@');
    const yaml = (await read(base + '/agents/openai.yaml')).replace(/^  display_name: .*$/m,
      '  display_name: "' + title + ' v' + version + '"');
    if (!md.includes('\nname: ' + id + '\n') || !md.split('\n---\n')[0].includes(title + ' v' + version)
        || !yaml.includes('  display_name: "' + title + ' v' + version + '"'))
      throw Error('Missing skill metadata for ' + id);
    const copies = id === 'flawgate-foresight' ? [base] : [base, 'plugin/' + base];
    for (const folder of copies) {
      await set(folder + '/SKILL.md', md);
      await set(folder + '/agents/openai.yaml', yaml);
    }
  }
  for (const file of ['README.md','docs/REQUIREMENT-INTEGRITY.md','docs/CODEX-HOOK.md'])
    await set(file, update(await read(file), '^# FlawGate |npx -y flawgate@|/flawgate/(?:blob|tree)/v'));
  await set('core/engine.mjs', update(await read('core/engine.mjs'), "export const ENGINE_VERSION = '"));
  await set('core/rates.mjs', update(await read('core/rates.mjs'), "^  version: '"));
  for (const file of ['server.json','plugin/plugin.json','extension/manifest.json']) {
    let text = await read(file);
    if (file === 'extension/manifest.json') {
      text = update(text, '"version_name": "').replace(/"version": "[^"]+"/,
        '"version": "' + version.split(/[-+]/)[0] + '"');
    } else {
      text = update(text, '"version": "');
      if (file === 'plugin/plugin.json') text = update(text, '"displayName": "FlawGate v');
    }
    await set(file, text);
  }
  if (check && changes.size) throw Error('Run npm run sync:version to update ' + [...changes.keys()].join(', '));
  for (const [file, text] of changes) await writeFile(join(dir, file), text);
  return [...changes.keys()];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await syncVersion(root, process.argv.includes('--check'));
