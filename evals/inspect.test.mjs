import test from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdir, mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { prepare, inspect } from '../cli/inspect.mjs';
import { arm, onStop } from '../cli/codex-stop.mjs';
import { configureCodex } from '../cli/codex-hook.mjs';
import { deriveRequirements, verifyRequirements } from '../core/requirements.mjs';

const p={artifact:'home',revision:'a',url:'http://127.0.0.1:8090/',
  selectors:{root:'main',anchor:'.hero',gallery:'.gallery',group:'div',images:'img'}};
const rule=deriveRequirements('Keep four photos together immediately after the hero on mobile and desktop.');
const job=prepare(p,rule,'.');
const rows=()=>['mobile','desktop'].map(surface=>({surface,source:'browser',visibleOrder:['anchor','gallery'],
  gallery:{items:['1','2','3','4'],groups:1}}));

test('local plans require explicit scopes of measurement and refuse remote targets',()=>{
  for(const url of ['https://example.com','file:///tmp','http://127.0.0.1:3000@other.example','http://127.0.0.1:3000/?token=private']) {
    assert.throws(()=>prepare({...p,url},rule,'.'));
  }
  for(const widths of [{mobile:1440},{desktop:390},{},{desktop:9999}]) assert.throws(()=>prepare({...p,widths},rule,'.'));
  assert.throws(()=>prepare({...p,selectors:{}},rule,'.'));
  assert.throws(()=>prepare(p,[],'.'));
  assert.throws(()=>prepare(p,[...rule,{...rule[0],anchor:'footer'}],'.'));
});

test('actual observations decide placement, grouping, and missing evidence',async()=>{
  assert.equal((await inspect(job,rows)).complete,true);
  for(const change of [r=>r.pop(),r=>r[0].gallery.groups=2,r=>r[0].visibleOrder.splice(1,0,'other'),r=>r[0].gallery.items.pop()]){
    const r=rows(); change(r); assert.equal((await inspect(job,()=>r)).complete,false);
  }
  const manual=deriveRequirements('Keep four photos of operators together immediately after the hero.');
  assert.deepEqual((await inspect(prepare(p,manual,'.'),rows)).checks[0].unknown,['operator']);
});

test('an approved route must be visible at every requested width',async()=>{
  const plan=prepare({...p,routes:['/shop/']},rule,'.');
  const sample=rows();
  for (const row of sample) row.visibleRoutes=['/shop/'];
  assert.equal((await inspect(plan,()=>sample)).complete,true);
  sample[0].visibleRoutes=[];
  const result=await inspect(plan,()=>sample);
  assert.equal(result.complete,false);
  assert.equal(verifyRequirements(rule,result.observations,result).complete,false);
  assert.deepEqual(result.checks.find(c=>c.status==='failed').missing,['/shop/']);
});

async function setup(t) {
  const cwd=await mkdtemp(join(tmpdir(),'flawgate stop '));
  const before=process.env.CODEX_HOME;
  process.env.CODEX_HOME=join(cwd,'profile');
  t.after(async()=>{
    if (before===undefined) delete process.env.CODEX_HOME;
    else process.env.CODEX_HOME=before;
    await rm(cwd,{recursive:true,force:true});
  });
  return {hook_event_name:'Stop',session_id:'test',cwd,stop_hook_active:false};
}
const fail=()=>({complete:false,checks:[{issues:['visible order','PRIVATE'],unknown:[]}]});
test('one matching main thread consumes an armed plan and gets one retry only',async t=>{
  const event=await setup(t);
  await arm(job,event.cwd,event.session_id);
  for (const change of [{session_id:'other'},{cwd:tmpdir()},{agent_id:'child'},{hook_event_name:'SubagentStop'}])
    assert.deepEqual(await onStop({...event,...change},fail),{});
  const first=await onStop(event,fail);
  assert.equal(first.decision,'block');
  assert.match(first.reason,/section order/);
  assert.doesNotMatch(first.reason,/PRIVATE/);
  assert.equal((await onStop(event,fail)).decision,undefined);
  assert.deepEqual(await onStop(event,fail),{});
});

test('no armed job, successful result, active retries and broken browsers cannot force continuation',async t=>{
  const event=await setup(t);
  assert.deepEqual(await onStop(event,fail),{});
  const register=()=>arm(job,event.cwd,event.session_id);
  await register();
  assert.match((await onStop(event,()=>({complete:true}))).systemMessage,/verified/);
  await register();
  assert.equal((await onStop({...event,stop_hook_active:true},fail)).decision,undefined);
  await register();
  assert.match((await onStop(event,()=>{throw Error('PRIVATE');})).systemMessage,/incomplete/);
  await register();
  await arm(null,event.cwd,event.session_id);
  assert.deepEqual(await onStop(event,fail),{});
});
test('install, update and remove preserve unrelated Stop handlers',async t=>{
  const {cwd}=await setup(t);
  const config={hooks:{Stop:[{hooks:[{type:'command',command:'existing'}]}]}};
  await mkdir(join(cwd,'.codex'));
  const path=join(cwd,'.codex','hooks.json');
  await writeFile(path,JSON.stringify(config));
  assert.equal((await configureCodex('install',{cwd})).stopRegistered,true);
  assert.equal((await configureCodex('install',{cwd})).changed,false);
  assert.equal(JSON.parse(await readFile(path)).hooks.Stop.length,2);
  await configureCodex('remove',{cwd});
  assert.deepEqual(JSON.parse(await readFile(path)),config);
});
