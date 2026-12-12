import { test } from 'node:test';
import assert from 'node:assert/strict';
import { understand, preserve, verify } from '../core/index.mjs';
import { compareOutcomes, outcomeGate } from './supervision.mjs';
import { preSubmit } from '../cli/codex-submit.mjs';
import { execFileSync } from 'node:child_process';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const entry={project:'lab',scope:'home',source:'turn 1',id:'photos',basis:'explicit',
  text:'Keep four photos together immediately after the hero because buyers need proof.'};
const project=arr=>preserve(arr,'lab','home');
const target={artifact:'home',revision:'two'};
const row={...target,surface:'delivery',source:'inspection',gallery:{items:['1','2','3','4'],groups:1},visibleOrder:['hero','gallery']};
test('explicit corrections win over suggestions, duplicate reminders and other scopes',()=>{
  const r=project([entry,entry,{...entry,scope:'advert',text:'Keep five photos.'},
    {...entry,basis:'inferred',supersedes:true,text:'Keep one photo.'},
    {...entry,priority:'optional',withdrawn:true}]);
  assert.equal(r.requirements.length,1);
  assert.equal(r.requirements[0].provenance.rationale,'buyers need proof.');
  assert.equal(r.suggestions.length,2);
  assert.equal(verify(r.requirements,[row],target).decision,'accept');
  const changed={...entry,source:'turn 4',text:'Keep two photos together.'};
  assert.equal(verify(project([entry,changed]).requirements,[row],target).decision,'escalate');
  assert.equal(verify(project([entry,{...changed,supersedes:true}]).requirements,[row],target).decision,'repair');
  assert.equal(project([entry,{...entry,withdrawn:true}]).requirements.length,0);
});
test('evidence cannot pass when stale, asserted, timed out or excluded',()=>{
  const req=project([entry]).requirements;
  for (const change of [{evidenceKind:'assertion'},{stale:true},{timedOut:true},{revision:'old'},{source:''}]) {
    assert.equal(verify(req,[{...row,...change}],target).checks[0].state,'unverified');
  }
  const excluded=verify([{...req[0],excludedBy:'user',applicable:false,reason:'Omitted on request'}],[row],target);
  assert.equal(excluded.checks[0].state,'not_applicable');
  assert.equal(excluded.complete,false);
  assert.equal(verify(req,[row],target).checks[0].state,'passed');
});
test('long histories keep scoped obligations out of unrelated prompts and respect the prompt budget',()=>{
  const entries=Array.from({length:55},(_,i)=>({...entry,id:'r'+i,source:'turn '+i}));
  const opts={projectRecord:{project:'lab',scopes:{home:{kind:'website'}},entries},projectId:'lab',projectScope:'home',requirementChars:400};
  const res=understand('Change the footer.',opts);
  assert.equal(res.requirements.length,55);
  assert.match(res.prompt,/Additional active criteria/);
  assert.doesNotMatch(understand('Write a haiku about rain.',opts).prompt,/buyers need proof/);
});
test('default prompts shed unnecessary personas and endings while retaining user opt-ins',()=>{
  const q='How should we organize our engineering roadmap?';
  assert.doesNotMatch(understand(q).prompt,/ROUND_TABLE_4|CLOSE_TRIAD/);
  assert.match(understand(q,{council:true}).prompt,/ROUND_TABLE_4/);
  assert.doesNotMatch(understand('40 seats at $10/month, 30 active, renew?',{tier:'frontier'}).prompt,/Sign off quietly|CLOSE_TRIAD/);
  for(const prompt of ['Fix the spelling of accomodate','Write a haiku','What is 2+2?', 'How to center a div in CSS?'])
    assert.deepEqual(preSubmit({hook_event_name:'UserPromptSubmit',prompt}),{});
});
const builds={before:'a'.repeat(64),after:'b'.repeat(64)};
const observed={seconds:200,humanSeconds:100,accepted:true,verified:true,authorized:true,
  interventions:2,repeats:1,regressions:0,unsupported:0,unnecessary:0,opportunities:4,costMicros:400};
function study() {
  return {...builds,kind:'human',heldOut:true,pairs:[{task:'a',protocol:'shared test plan',
    control:{...observed,evidence:'before'},candidate:{...observed,humanSeconds:40,evidence:'after'}}]};
}
test('total human effort includes failed attempts. Silence and regressions do not win',()=>{
  const valid=compareOutcomes(study(),builds);
  assert.equal(valid.effortReduction,0.6);
  assert.equal(valid.eligibleForReview,true);
  for (const changes of [{verified:false},{unsupported:1},{regressions:1},{costMicros:500},{authorized:false},
    {unnecessary:1},{interventions:0,repeats:0,humanSeconds:110}]) {
    const s=study(); Object.assign(s.pairs[0].candidate,changes);
    assert.equal(compareOutcomes(s,builds).eligibleForReview,false);
  }
  const s=study();
  s.pairs.push({...s.pairs[0],task:'b',control:{...observed,accepted:false,evidence:'one'},
    candidate:{...observed,humanSeconds:90,accepted:false,evidence:'two'}});
  assert.equal(compareOutcomes(s,builds).after.effortPerVerifiedOutcome,130);
  s.pairs[1].task='a';
  assert.throws(()=>compareOutcomes(s,builds));
});
test('RSI cannot promote on engineering tests alone, synthetic data or a mismatched build',()=>{
  const gate={eligibleToPromote:true};
  assert.equal(outcomeGate(gate,null).eligibleToPromote,false);
  for(const change of [{kind:'scripted'},{after:'c'.repeat(64)},{heldOut:false}])
    assert.equal(outcomeGate(gate,compareOutcomes({...study(),...change},builds)).eligibleToPromote,false);
});
test('local records support inspect, export, deduplication, explicit withdrawal and deletion',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'requirements-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const record=join(dir,'private.json'),file=join(dir,'export.json');
  const run=(...args)=>JSON.parse(execFileSync(process.execPath,['cli/index.mjs','project',...args,'--project','lab',
    '--scope','home','--record',record,'--id','photos','--kind','website'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
  run('remember',entry.text);
  assert.equal(run('remember',entry.text).duplicate,true);
  assert.throws(()=>run('remember','Keep two photos','--supersede','--basis','inferred'));
  assert.equal(run('show').requirements.length,1);
  run('export','--file',file);
  assert.equal(JSON.parse(await readFile(file)).entries.length,1);
  run('remember','Omit the gallery','--withdraw');
  assert.equal(run('show').requirements.length,0);
  assert.equal(run('forget').removed,2);
});

test('a negative instruction cannot be interpreted as an affirmative obligation',()=>{
  const saved=project([{...entry,text:'Never put the photos immediately after the hero.'}]);
  assert.equal(saved.requirements[0].id,'manual');
  assert.equal(verify(saved.requirements,[row],target).complete,false);
});
test('a repeated correction appears only once in the active requirements',()=>{
  const projectRecord={project:'lab',scopes:{home:{kind:'website'}},entries:[entry]};
  const result=understand(entry.text,{projectRecord,projectId:'lab',projectScope:'home'});
  assert.equal(result.requirements.length,1);
});
