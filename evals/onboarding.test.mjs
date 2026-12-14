import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,readdir,unlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {runFlawGateInit} from '../cli/init.mjs';
import {configureCodex} from '../cli/codex-hook.mjs';
import {diagnose,localTests} from '../cli/health.mjs';
import {ENGINE_VERSION as version} from '../core/engine.mjs';
import {update} from '../cli/upgrade.mjs';
const names=['flawgate','flawgate-foresight','flawgate-marketing'];
const read=f=>readFile(f,'utf8');
async function fixture(t,install=true){
  const root=await mkdtemp(join(tmpdir(),'FlawGate onboarding '));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const home=join(root,'home'),cwd=join(root,'project'),codexHome=join(home,'.codex');
  const opts={homeDir:home,home,cwd,codexHome,target:'codex'};
  if(install)await runFlawGateInit(opts);
  const skill=(name='flawgate',file='SKILL.md')=>join(home,'.agents','skills',name,file);
  const host=async()=>({skills:names.map(name=>({name,path:skill(name),enabled:true,interface:{displayName:name+' v'+version}})),hooks:[]});
  return {root,home,cwd,opts,skill,host};
}
test('a fresh install is usable without hooks, and doctor works without a Codex executable',async t=>{
  const {opts,host,skill,home,cwd}=await fixture(t);
  const r=await diagnose({...opts,inspect:host});
  assert.ok(r.ready);assert.equal(r.automation,'not registered');
  const p=spawnSync(process.execPath,[skill('flawgate','scripts/doctor.mjs'),'--json'],{
    cwd,env:{...process.env,HOME:home,USERPROFILE:home,CODEX_HOME:opts.codexHome,PATH:join(home,'absent')},encoding:'utf8'});
  assert.equal(p.status,0,p.stderr);
  const offline=JSON.parse(p.stdout);
  assert.ok(offline.skills.every(s=>s.discovery==='unknown'&&s.disk==='current'));
  assert.equal(offline.ready,false);
});
test('update does not create editors, hook scopes or instructions in an empty folder',async t=>{
  const {root,opts}=await fixture(t,false);
  assert.equal((await update({...opts,target:'all'})).found,0);
  assert.deepEqual(await readdir(root),[]);
});
test('upgrade preserves custom paragraphs and branding, creates one backup, second update writes nothing',async t=>{
  const {opts,cwd,skill,home}=await fixture(t);
  const file=skill('flawgate-marketing');
  const custom='## Private note\n\nRemember my customer.\n\n';
  const original=(await read(file)).replaceAll(version,'5.1.0').replace('## Launch and learn',custom+'## Launch and learn');
  await writeFile(file,original);
  await unlink(skill('flawgate','scripts/doctor.mjs'));
  const rules=join(cwd,'AGENTS.md');
  await writeFile(rules,'My rules only.\n');
  const dry=await update({...opts,dryRun:true});
  assert.equal(dry.changed,2);
  assert.equal(await read(file),original);
  assert.deepEqual(await readdir(home),['.agents']);
  const applied=await update(opts);
  assert.equal(await read(file),original.replaceAll('5.1.0',version));
  assert.equal(await read(rules),'My rules only.\n');
  assert.equal(await read(join(applied.backup,'0-SKILL.md')),original);
  assert.equal((await update(opts)).changed,0);
  await runFlawGateInit(opts);
  assert.ok((await read(file)).includes(custom));
});
test('ambiguous edits abort the upgrade before any skill is written',async t=>{
  const {opts,skill}=await fixture(t);
  const first=(await read(skill())).replaceAll(version,'5.1.0');
  await writeFile(skill(),first);
  const last=skill('flawgate-foresight');
  await writeFile(last,'Custom replacement');
  await assert.rejects(update(opts),/Cannot merge/);
  await assert.rejects(runFlawGateInit(opts),/Cannot merge/);
  assert.equal(await read(skill()),first);
  assert.equal(await read(last),'Custom replacement');
});
test('older installer cannot silently downgrade future files',async t=>{
  const {opts,skill}=await fixture(t);
  await writeFile(skill(),(await read(skill())).replaceAll(version,'91.0.0'));
  await assert.rejects(update(opts),/Cannot merge/);
});
test('preserve custom group settings, other commands and a deliberately absent Stop hook',async t=>{
  const {opts,cwd}=await fixture(t);
  const {path,command}=await configureCodex('install',{cwd});
  const data=JSON.parse(await read(path));
  delete data.hooks.Stop;
  const group=data.hooks.UserPromptSubmit[0];
  group.matcher='custom';group.hooks[0].timeout=7;
  group.hooks[0].command=command.replace(/[a-f0-9]{16}([\\/]cli)/,'123456789abcdef0$1');
  group.hooks.push({type:'command',command:'unrelated'});
  await writeFile(path,JSON.stringify(data));
  assert.equal((await update(opts)).hooksChanged,1);
  group.hooks[0].command=command;
  assert.deepEqual(JSON.parse(await read(path)),data);
  assert.equal((await update(opts)).changed,0);
});
test('registered, disabled, untrusted, modified, unavailable and trusted remain distinct from execution',async t=>{
  const {opts,cwd,host}=await fixture(t);
  const {path,command}=await configureCodex('install',{cwd});
  for(const state of ['untrusted','modified','disabled','unknown','trusted']){
    const inspect=async()=>({...await host(),hooks:state==='unknown'?null:['userPromptSubmit','stop'].map(eventName=>({
      eventName,command,sourcePath:path,enabled:state!=='disabled',trustStatus:state}))});
    const r=await diagnose({...opts,inspect});
    assert.equal(r.execution,'unverified');
    assert.equal(r.review,['untrusted','modified'].includes(state));
    assert.ok(r.hooks.every(h=>h.status===state&&h.runtime==='current'));
    assert.equal(r.automation==='eligible',state==='trusted');
  }
});
test('a damaged runtime cannot get a positive automation result',async t=>{
  const {opts,cwd,host}=await fixture(t);
  const {command}=await configureCodex('install',{cwd});
  const script=command.match(/["']([^"']+codex-entry\.mjs)["']$/)[1];
  await writeFile(script,'throw Error("must never run")');
  const r=await diagnose({...opts,inspect:host});
  assert.equal(r.automation,'repair required');
  await assert.rejects(update(opts),/Runtime missing or changed/);
});
test('invalid hook JSON cannot hide under a successful registration',async t=>{
  const {opts,host}=await fixture(t);
  await mkdir(opts.codexHome);
  await writeFile(join(opts.codexHome,'hooks.json'),'{');
  const r=await diagnose({...opts,inspect:host});
  assert.equal(r.automation,'unknown');
  await assert.rejects(update(opts));
});
test('duplicate, disabled and unavailable skills never appear ready',async t=>{
  const {opts,host}=await fixture(t);
  const {skills}=await host();
  for(const list of [[],[...skills,skills[0]],skills.map(x=>({...x,enabled:false})),null]){
    assert.equal((await diagnose({...opts,inspect:async()=>({skills:list})})).ready,false);
  }
});
test('synthetic check exercises the local dispatch, including the explicit activation preview',()=>{
  assert.deepEqual(localTests(),{routineQuiet:true,decisionGuidance:true,manualCheck:true,idleStopQuiet:true});
});

test('human update command prints a usable summary even with no Codex CLI',async t=>{
  const {home,cwd,opts}=await fixture(t);
  const run=spawnSync(process.execPath,[fileURLToPath(new URL('../cli/index.mjs',import.meta.url)),'update','--target','codex'],{
    cwd,env:{...process.env,HOME:home,USERPROFILE:home,CODEX_HOME:opts.codexHome,PATH:join(home,'absent')},encoding:'utf8'});
  assert.equal(run.status,0,run.stderr);
  assert.match(run.stdout,/Already up to date/);
  assert.match(run.stdout,/no local registration found/);
  assert.match(run.stdout,/Codex discovery unavailable/);
});
