import { parseHooks } from './doctor.mjs';
import { mkdir, readFile, writeFile, lstat, rename, readdir } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { preSubmit } from './codex-submit.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const statusMessage = 'FlawGate · Checking this prompt locally';
const stopMessage = 'FlawGate · Checking armed local requirements';
export const owns = h => h?.type === 'command' && [statusMessage,stopMessage].includes(h.statusMessage) &&
  /[\\/]flawgate[\\/][a-f0-9]{16}[\\/]cli[\\/]codex-(?:submit|entry)\.mjs["']$/.test(h.command);

// Only the runtime folder and the legacy entry name may change automatically.
export function sameLauncher(current,next) {
  const normalize = value => value.replace(/([\\/]flawgate[\\/])[a-f0-9]{16}([\\/]cli[\\/]codex-)(?:submit|entry)(\.mjs["']$)/,'$1*$2entry$3');
  return normalize(current) === normalize(next);
}

async function safePath(p) {
  const stat = await lstat(p).catch(e => { if (e.code !== 'ENOENT') throw e; });
  if (stat?.isSymbolicLink()) throw new Error('Refusing to write through a symbolic link: ' + p);
  return stat;
}

export async function runtimeSource() {
  // npx caches are disposable. Keep a content-addressed local copy of just the runtime.
  const files = ['cli/test-memory.mjs','cli/guard.mjs','cli/discover.py','cli/artifact.py','cli/follow.mjs','cli/codex-entry.mjs','cli/codex-submit.mjs','cli/codex-stop.mjs','cli/inspect.mjs','cli/inspect.py'];
  async function walk(folder) {
    for (const entry of await readdir(join(root, folder), { withFileTypes: true })) {
      const file = folder + '/' + entry.name;
      if (entry.isDirectory()) await walk(file);
      else if (entry.isFile() && /\.(mjs|json)$/.test(file)) files.push(file);
    }
  }
  await walk('core');
  const hash = createHash('sha256');
  const sources = [];
  for (const name of files.sort()) {
    const bytes = await readFile(join(root, name));
    hash.update(name).update('\0').update(bytes).update('\0');
    sources.push([name, bytes]);
  }
  return {sources, digest:hash.digest('hex')};
}

export async function snapshot(dir,dryRun,verify=false) {
  const {sources,digest}=await runtimeSource();
  const dest = join(dir, 'flawgate', digest.slice(0,16));
  const script = join(dest, 'cli', 'codex-entry.mjs');
  if (/[\r\n]/.test(script) || (process.platform === 'win32' && /["%!\x60$]/.test(script))) {
    throw new Error('Use a project path without shell expansion characters.');
  }
  if (!dryRun || verify) {
    await safePath(dirname(dest));
    await safePath(dest);
    for (const [name, bytes] of sources) {
      let parent = dest;
      for (const part of name.split('/').slice(0, -1)) {
        parent = join(parent, part);
        await safePath(parent);
      }
      if (!verify) await mkdir(parent, { recursive: true });
      const path = join(dest, name);
      if (await safePath(path)) {
        if (!(await readFile(path)).equals(bytes)) throw new Error('Local FlawGate snapshot changed. Review ' + path);
      } else if (verify) throw new Error("Missing local runtime file.");
      else await writeFile(path, bytes, { flag: 'wx' });
    }
  }
  return process.platform === 'win32' ? 'node "' + script + '"' :
    "'" + process.execPath.replaceAll("'", "'\\''") + "' '" + script.replaceAll("'", "'\\''") + "'";
}

export async function configureCodex(action, { cwd = process.cwd(), dryRun = false, user = false } = {}) {
  if (!['install','remove','status'].includes(action)) throw new Error('Choose install, status, preview or remove.');
  const dir = user ? resolve(process.env.CODEX_HOME || join(homedir(), '.codex')) : resolve(cwd, '.codex');
  const path = join(dir, 'hooks.json');
  await safePath(dir);
  const stat = await safePath(path);
  const raw = stat ? await readFile(path, 'utf8') : '';
  const config = stat ? parseHooks(raw) : {};
  const events=['UserPromptSubmit','Stop'];
  const registered={};
  config.hooks ??= {};
  for (const event of events) {
    const groups=event in config.hooks ? config.hooks[event] : [];
    registered[event]=groups.some(g=>g.hooks.some(owns));
  }
  const result={path,action,dryRun,registered:registered.UserPromptSubmit,stopRegistered:registered.Stop,changed:false};
  if (action==='status' || (action==='remove' && !Object.values(registered).some(Boolean))) return result;
  const standard=await snapshot(dir,true);
  for (const event of events) {
    const customized=(config.hooks[event]||[]).some(group=>group.hooks.some(h=>owns(h)&&!sameLauncher(h.command,standard)));
    if(customized)throw new Error('Kept a custom FlawGate launcher. Review '+path+' before changing hooks.');
  }
  if (action==='install') result.command=dryRun?standard:await snapshot(dir,false);
  for (const event of events) {
    if (!registered[event] && action==='remove') continue;
    const remaining=(config.hooks[event] || []).flatMap(g => {
      if (!g.hooks.some(owns)) return [g];
      const hooks = g.hooks.filter(h => !owns(h));
      return hooks.length ? [{ ...g, hooks }] : [];
    });
    if (action==='install') {
      const stop=event==='Stop';
      remaining.push({hooks:[{type:'command',command:result.command,timeout:stop?55:3,statusMessage:stop?stopMessage:statusMessage}]});
    }
    if (remaining.length) config.hooks[event]=remaining;
    else delete config.hooks[event];
  }
  result.stopRegistered=action==='install';
  const next = JSON.stringify(config, null, 2) + '\n';
  result.changed = next !== raw;
  result.registered = action === 'install';
  if (result.changed && !dryRun) {
    const tmp = path + '.' + randomUUID();
    await writeFile(tmp, next, { flag: 'wx', mode: stat?.mode ?? 0o600 });
    if ((stat && await readFile(path, 'utf8') !== raw) || (!stat && await safePath(path))) {
      throw new Error('Hooks changed during setup. Review before retrying.');
    }
    await rename(tmp, path);
  }
  return result;
}

export async function codexCLI(args, flags) {
  const [action = 'status', ...rest] = args;
  if (action === 'preview') {
    let prompt = rest.join(' ');
    if (!prompt && !process.stdin.isTTY) {
      process.stdin.setEncoding('utf8');
      for await (const chunk of process.stdin) {
        prompt += chunk;
        if (prompt.length > 24000) throw new Error('Preview supports up to 24,000 characters.');
      }
    }
    if (!prompt.trim()) throw new Error('Supply a quoted message or pipe it to codex preview.');
    const output = preSubmit({ hook_event_name: 'UserPromptSubmit', prompt });
    console.log(flags.json ? JSON.stringify(output) : output.systemMessage || output.reason || 'FlawGate · No extra guidance.');
    return;
  }
  const r = await configureCodex(action, { dryRun: Boolean(flags.dry_run), user: Boolean(flags.user) });
  if (flags.json) return console.log(JSON.stringify(r, null, 2));
  console.log((r.dryRun ? 'Preview · ' : '') + r.path);
  console.log(r.registered || r.stopRegistered ? 'Registered only. Run flawgate doctor to check trust. In Codex CLI, open /hooks to review.' : 'No FlawGate hook registered in this file.');
}
