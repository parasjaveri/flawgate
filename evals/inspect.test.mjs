import test from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdir, mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { prepare, inspect } from '../cli/inspect.mjs';
import { follow, capture } from '../cli/follow.mjs';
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

async function tracked(t) {
  const stop={...await setup(t),turn_id:'first'};
  const prompt={...stop,hook_event_name:'UserPromptSubmit',prompt:'Keep four photos immediately after the hero.'};
  const source=()=>rows().map(r=>({...r,selectors:p.selectors,visibleRoutes:['/buy/'],assets:{sheet:'baseline'}}));
  const act=(action,observe=source)=>follow(action,p.url,stop.cwd,stop.session_id,observe);
  return {stop,prompt,source,act};
}
test('preview discovery requires opt-in, one scope, matching mobile and desktop evidence',async t=>{
  const {stop,prompt,act,source}=await tracked(t);
  assert.deepEqual(await capture(prompt,{}),{});
  await assert.rejects(act('follow',()=>[source()[0]]));
  await assert.rejects(follow('follow','https://example.com',stop.cwd,stop.session_id,source));
  const state=await act('follow');
  assert.equal(state.images,4);
  await assert.rejects(act('follow'));
  assert.deepEqual(await capture({...prompt,session_id:'other'},{}),{});
  for(const text of ['Write a poem','Update the campaign photos','How do I change CSS?','Keep the gallery for another project.'])
    assert.deepEqual(await capture({...prompt,prompt:text},{}),{});
  await act('unfollow');
});
test('follow-up remembers the anchor and flags both a visible regression and a shared dependency change',async t=>{
  const {stop,prompt,act,source}=await tracked(t);
  await act('follow');
  const initial=await capture({...prompt,prompt:prompt.prompt+' PRIVATE_STRING'},{});
  assert.doesNotMatch(JSON.stringify(initial),/PRIVATE_STRING/);
  const result=await onStop(stop,job=>inspect(job,source));
  assert.match(result.systemMessage,/verified the configured/);
  const later=await capture({...prompt,prompt:'Update the homepage footer.'},{});
  assert.match(later.hookSpecificOutput.additionalContext,/immediately after the hero/);
  const broken=source(); broken[0].visibleOrder.splice(1,0,'other');
  assert.equal((await onStop(stop,job=>inspect(job,()=>broken))).decision,'block');
  const changed=source(); changed[1].assets.sheet='new';
  const retry=await onStop({...stop,stop_hook_active:true},job=>inspect(job,()=>changed));
  assert.match(retry.systemMessage,/Shared page/);
  assert.equal(retry.decision,undefined);
  await act('unfollow');
});
test('ambiguous changes suspend rechecks and manual jobs take precedence',async t=>{
  const {stop,prompt,act}=await tracked(t);
  await act('follow'); await capture(prompt,{});
  await capture({...prompt,prompt:'Keep two photos instead.'},{});
  assert.equal((await act('following')).needsReview,true);
  assert.deepEqual(await onStop(stop,fail),{});
  await act('unfollow'); await act('follow');
  await arm(job,stop.cwd,stop.session_id);
  assert.match((await capture(prompt,{})).hookSpecificOutput.additionalContext,/manual inspection/);
  await act('unfollow');
  assert.equal((await onStop(stop,fail)).decision,'block');
});

test('a desktop row and one swipeable phone photo require distinct forward and reverse journeys',async()=>{
  const rules=deriveRequirements('On desktop I’d want all four photos next to each other. On my phone I’d want one and a swipe.',{items:['1','2','3','4']});
  const job=prepare(p,rules,'.');
  assert.equal(job.plan.mobileSwipe,true);
  assert.equal(job.plan.desktopRow,true);
  const result=await inspect(job,rows);
  assert.equal(result.complete,false);
  assert.equal(result.decision,'escalate');
  const observed=rows();
  observed[1].gallery.singleRow=true;
  const path=observed[0].gallery.swipe={forward:['1','2','3','4'],backward:['4','3','2','1']};
  const run=()=>inspect(job,()=>observed);
  assert.equal((await run()).complete,true);
  path.backward[1]='2';
  assert.equal((await run()).decision,'repair');
  path.backward[1]='3';
  path.forward[3]='2';
  assert.equal((await run()).decision,'repair');
  path.forward[3]='4';
  observed[1].gallery.singleRow=false;
  assert.equal((await run()).decision,'repair');
  assert.equal(prepare(p,rule,'.').plan.mobileSwipe,false);
});
test('opted-in preview keeps swipe and desktop row requirements after another edit',async t=>{
  const {stop,prompt,act}=await tracked(t);
  await act('follow');
  await capture({...prompt,prompt:'Keep all four photos side by side on desktop and swipe through them on mobile.'},{});
  await capture({...prompt,prompt:'Update the homepage footer.'},{});
  await onStop(stop,async job=>{
    assert.equal(job.plan.mobileSwipe,true);
    assert.equal(job.plan.desktopRow,true);
    return {complete:true};
  });
  await act('unfollow');
});
