import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, readFile, writeFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { evidence, recall, runCheck } from '../cli/test-memory.mjs';
const ctx={artifact:'a'.repeat(64),suite:'b'.repeat(64),input:'c'.repeat(64),environment:'d'.repeat(64)};
const keys={kind:'export',name:'confidentialSource'};
test('release recalls relevant failures but never reuses a cached verdict',t=>run(t,async({dir,hook})=>{
  let calls=0;
  const task={...keys,context:ctx,cwd:dir,phase:'development',execute:async()=>++calls!==1};
  assert.equal((await runCheck(task)).state,'fail');
  assert.equal((await runCheck(task)).observed,false);
  assert.equal(calls,1);
  assert.match(JSON.stringify(hook('Review before I push this change.')),/downloaded data/);
  for(const phase of ['validation','release'])assert.equal((await runCheck({...task,phase})).cached,false);
  assert.equal(calls,3);
  await assert.rejects(runCheck({...task,phase:'release',execute:async()=>{throw Error('test stopped');}}));
  assert.equal((await runCheck(task)).cached,false);
  assert.equal(calls,4);
}));
function run(t,f){return (async()=>{
  const tmp=await mkdtemp(join(tmpdir(),'fgtm-'));
  const old=process.env.CODEX_HOME;
  process.env.CODEX_HOME=join(tmp,'codex');
  const dir=join(tmp,'one');await mkdir(dir);
  t.after(async()=>{ if(old===undefined)delete process.env.CODEX_HOME;else process.env.CODEX_HOME=old;await rm(tmp,{recursive:true,force:true}); });
  const call=(a,p={})=>evidence(a,p,dir);
  const hook=prompt=>JSON.parse(execFileSync(process.execPath,[resolve('cli/codex-entry.mjs')],{cwd:dir,encoding:'utf8',input:JSON.stringify({hook_event_name:'UserPromptSubmit',prompt,cwd:dir,session_id:'temp',turn_id:'test'})}));
  return f({call,tmp,dir,hook});
})();}
test('fresh projects and routine requests stay quiet',t=>run(t,async({call,dir,hook})=>{
  assert.equal((await call('summary')).active.length,0);
  assert.deepEqual(hook('Translate good morning into French.'),{});
  assert.equal(await recall('Add JSON export',dir),'');
}));
test('only an exact match can reuse prior observations',t=>run(t,async({call,dir,tmp})=>{
  const r=await call('record',{...keys,...ctx,state:'fail'});
  const query={...keys,...ctx};
  assert.equal((await call('lookup',query)).prior.id,r.id);
  for(const k in ctx)assert.equal((await call('lookup',{...query,[k]:'f'.repeat(64)})).hit,false);
  assert.equal((await evidence('lookup',query,tmp)).hit,false);
  assert.equal((await call('lookup',query)).freshVerificationRequired,true);
  assert.equal(await recall('Add keyboard support',dir),'');
}));
test('a pass replaces a failure, an unknown prevents reuse and protected checks remain separate',t=>run(t,async({call,dir})=>{
  const q={...keys,...ctx};
  const prev=await call('record',{...q,state:'fail'});
  assert.match(await recall('Fix backup',dir),/downloaded/);
  assert.equal((await call('record',{...q,state:'pass'})).previous,prev.id);
  assert.equal(await recall('Fix backup',dir),'');
  await call('protect',keys);
  assert.match(await recall('Fix backup',dir),/downloaded/);
  await call('record',{...q,state:'unknown'});
  assert.equal((await call('lookup',q)).hit,false);
  assert.equal((await call('history',keys)).length,3);
  assert.equal((await call('forget',keys)).removed,4);
  assert.equal((await call('summary')).active.length,0);
}));
test('hook limits hints and never includes the raw prompt or test name',t=>run(t,async({call,hook})=>{
  const prompt='Fix the JSON export for the offline storage upgrade secretMarker.';
  const prior=hook(prompt);
  await call('protect',keys);
  await call('protect',{kind:'compatibility'});
  await call('record',{kind:'recovery',...ctx,state:'fail'});
  const after=hook(prompt);
  assert.notDeepEqual(prior,after);
  const text=after.hookSpecificOutput.additionalContext.split('Local project checks, advisory only. ')[1];
  assert.match(text,/failed save/);
  assert.ok(text.length<=180);
  assert.doesNotMatch(JSON.stringify(after),/secretMarker|confidentialSource/);
  assert.deepEqual(hook('Translate good morning into French.'),{});
  const root=join(process.env.CODEX_HOME,'flawgate','test-memory');
  const file=join(root,(await readdir(root))[0]);
  const buf=await readFile(file);
  assert.equal(buf.subarray(0,4).toString(),'FGM1');
  buf[buf.length-1]^=1;await writeFile(file,buf);
  await assert.rejects(call('summary'));
  assert.deepEqual(hook(prompt),prior);
}));
test('expiry does not revive obsolete facts',t=>run(t,async({call,dir})=>{
  const old=Date.now;
  try{
    await call('record',{...keys,...ctx,state:'fail',days:30});
    await call('record',{...keys,...ctx,state:'pass',days:1});
    Date.now=()=>old()+2*86400000;
    assert.equal(await recall('Fix export',dir),'');
    assert.equal((await call('lookup',{...keys,...ctx})).hit,false);
    await call('protect',{kind:'access'});
    assert.equal((await call('history',keys)).length,0);
  }finally{Date.now=old;}
}));
test('invalid input, races and destructive actions fail closed',t=>run(t,async({call})=>{
  for(const p of [{kind:'toString'},{kind:'export',name:'invalid name'},{...keys,days:0},{...keys,text:'secret'}])await assert.rejects(call('protect',p));
  await assert.rejects(call('record',{...keys,state:'pass'}));
  await call('protect',keys);
  await assert.rejects(call('clear'));
  const dir=join(process.env.CODEX_HOME,'flawgate','test-memory');
  await writeFile(join(dir,(await readdir(dir))[0]+'.lock'),'busy');
  await assert.rejects(call('forget',keys));
  assert.equal((await call('summary')).active.length,1);
}));
test('CLI crosses processes and can delete its own scoped cache',t=>run(t,async({dir})=>{
  const cli=(...args)=>JSON.parse(execFileSync(process.execPath,[resolve('cli/index.mjs'),'test-memory',...args],{cwd:dir,encoding:'utf8'}));
  cli('protect','--kind','layout');
  assert.equal(cli('summary').active[0].state,'protect');
  assert.equal(cli('clear','--confirm','this-project').removed,1);
  assert.equal(cli('summary').active.length,0);
}));
