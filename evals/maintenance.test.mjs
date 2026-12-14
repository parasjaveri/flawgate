import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,rm,readdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runFlawGateInit} from '../cli/init.mjs';
import {installPlans,update} from '../cli/upgrade.mjs';
import {configureCodex} from '../cli/codex-hook.mjs';
import {checkSetup} from '../cli/doctor.mjs';
const cli=fileURLToPath(new URL('../cli/index.mjs',import.meta.url));
const read=f=>readFile(f,'utf8');
async function fixture(t){
  const root=await mkdtemp(join(tmpdir(),'fg-maintenance-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const homeDir=join(root,'home'),cwd=join(root,'project'),codexHome=join(homeDir,'.codex');
  await mkdir(homeDir);
  await mkdir(cwd);
  const opts={homeDir,cwd,codexHome,target:'codex'};
  const run=(...args)=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8',cwd,
    env:{...process.env,HOME:homeDir,USERPROFILE:homeDir,CODEX_HOME:codexHome}});
  return {opts,run};
}
test('human profile show on a nonempty profile stays independent of init',async t=>{
  const {run}=await fixture(t);
  assert.equal(run('profile','set','--home-city','Pune').status,0);
  const p=run('profile','show');
  assert.equal(p.status,0,p.stderr);
  assert.match(p.stdout,/Pune/);
  assert.doesNotMatch(p.stdout,/installed|check my setup/);
});
test('Codex-only init gives a short first action and machine output stays JSON',async t=>{
  const {run}=await fixture(t);
  const p=run('init','--target','codex');
  assert.equal(p.status,0,p.stderr);
  assert.match(p.stdout,/@FlawGate check my setup/);
  assert.doesNotMatch(p.stdout,/Gemini Gem|paste ONCE/);
  assert.equal(JSON.parse(run('init','--target','codex','--json').stdout).ok,true);
});
test('stale plan cannot undo a concurrent edit outside the managed block',async t=>{
  const {opts}=await fixture(t);
  await runFlawGateInit(opts);
  const file=join(opts.cwd,'AGENTS.md');
  const plans=await runFlawGateInit({...opts,planOnly:true});
  const expected='Just added by the user\n'+await read(file);
  await writeFile(file,expected);
  await assert.rejects(installPlans(plans,{...opts,init:true}),/changed/i);
  assert.equal(await read(file),expected);
});
test('partial rule marker anywhere prevents earlier installer writes',async t=>{
  const {opts}=await fixture(t);
  const file=join(opts.cwd,'AGENTS.md');
  await writeFile(file,'<!-- FLAWGATE:START -->my edits');
  await assert.rejects(runFlawGateInit(opts),/Cannot merge/);
  assert.deepEqual(await readdir(opts.homeDir),[]);
});
test('custom launchers keep their complete command including flags',async t=>{
  const {opts}=await fixture(t);
  const {path}=await configureCodex('install',{cwd:opts.cwd});
  const data=JSON.parse(await read(path));
  const hook=data.hooks.UserPromptSubmit[0].hooks[0];
  const originalCommand=hook.command;
  const prefix=process.platform==='win32'?'node ':"'"+process.execPath.replaceAll("'","'\\''")+"' ";
  assert.ok(originalCommand.startsWith(prefix));
  hook.command=prefix+'--no-warnings '+originalCommand.slice(prefix.length);
  assert.notEqual(hook.command,originalCommand);
  const original=JSON.stringify(data);
  await writeFile(path,original);
  await assert.rejects(update(opts),/custom|merge/i);
  for(const action of ['install','remove'])await assert.rejects(configureCodex(action,{cwd:opts.cwd}),/custom/i);
  assert.equal(await read(path),original);
});
test('Codex configuration errors cannot look like a clean absence of hooks',async t=>{
  const {opts}=await fixture(t);
  const result=await checkSetup({version:'5.2.0'},{...opts,home:opts.homeDir,inspect:async()=>({skills:[],hooks:[],hookErrors:true})});
  assert.equal(result.automation,'unknown');
  assert.ok(result.warnings.length);
});
test('a valid JSON file with invalid hook structure is reported and never rewritten',async t=>{
  const {opts}=await fixture(t);
  await mkdir(opts.codexHome);
  const file=join(opts.codexHome,'hooks.json');
  await writeFile(file,'{"hooks":[]}');
  const result=await checkSetup({version:'5.2.0'},{...opts,home:opts.homeDir,inspect:async()=>({skills:[],hooks:[]})});
  assert.equal(result.automation,'unknown');
  await assert.rejects(update(opts),/invalid/i);
  assert.equal(await read(file),'{"hooks":[]}');
});

test('a partial host response cannot make missing trust look like a clean result',async t=>{
  const {opts}=await fixture(t);
  const result=await checkSetup({version:'5.2.0'},{...opts,home:opts.homeDir,inspect:async()=>({skills:[],hooks:null,timedOut:true})});
  assert.equal(result.automation,'unknown');
  assert.ok(result.warnings.some(w=>w.includes('too long')));
});
