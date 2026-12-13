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

test('RSI reports an unsupported failure without prescribing an unrelated lesson', async () => {
  const { ingestAuditTrace, synthesizeAdversarialMutations, extractBoundedLessonCandidates } = await import('./rsi.mjs');
  const { classifiedFailures: records } = ingestAuditTrace([
    { title: 'The other window silently overwrites prior entries' },
    { title: 'Unknown symptom in an unrelated app' },
  ]);
  assert.deepEqual(records.map(x => x.primarySignature), ['continuity_loss', 'unclassified']);
  assert.equal(extractBoundedLessonCandidates(records).candidates.length, 0);
  assert.deepEqual(synthesizeAdversarialMutations(records, { maxPerSignature: 2 }).map(x => x.expect.reviewCheck), ['continuity', null]);
});

import { verifyContinuity } from '../core/index.mjs';
function journey() {
  const before = [{id:'base',value:50},{id:'credit',value:-5}];
  const first = {id:'one',value:10}, second = {id:'two',value:10};
  const both = [...before,first,second];
  const events = ['before','openFirst','openSecond','saveFirst','saveSecond','restart'].map((stage,i) => {
    const rows=both.slice(0,i < 3 ? 2 : i === 3 ? 3 : 4);
    return { stage, origin:'local', store:'main', view:['original','A','B','A','B','restart'][i],
      cold:i===5, visible:structuredClone(rows), stored:structuredClone(rows),
      total:rows.reduce((n,r)=>n+r.value,0) };
  });
  return {first,second,events};
}

test('continuity requires the stored identity and visible value at every step', () => {
  assert.equal(verifyContinuity(journey()).status,'preserved');
  for (const [change, expected] of [
    [e => e[4].stored.splice(2,1), 'overwritten'],
    [e => e[5].visible.splice(1,1), 'view_mismatch'],
    [e => { e[5].stored[1].id='unknown'; }, 'storage_mismatch'],
    [e => { e[5].total=64; }, 'total_mismatch'],
    [e => { e[3].visible[0].value+=1; e[3].visible[1].value-=1; }, 'view_mismatch'],
    [e => { e[4].stored[2].id='two'; }, 'unverified'],
    [e => { e[4].store='replacement'; }, 'unverified'],
    [e => { e[1].view='B'; }, 'unverified'],
    [e => { e[2].origin='outside'; }, 'unverified'],
    [e => { e[5].cold=false; }, 'unverified'],
    [e => { e[5].view=e[2].view; }, 'unverified'],
    [e => { delete e[0].total; }, 'unverified'],
    [e => { e[4].reloaded=true; }, 'unverified'],
    [e => { e[3].writePrevented=true; }, 'unverified'],
    [e => e.splice(3,1), 'unverified'],
    [e => { delete e[4].stored; }, 'unverified'],
    [e => { delete e[5].total; }, 'unverified'],
  ]) {
    const sample=journey();
    change(sample.events);
    const got=verifyContinuity(sample);
    assert.equal(got.status,expected);
    assert.equal(got.complete,false);
    assert.doesNotMatch(JSON.stringify(got),/credit|unknown|outside/);
  }
});

test('recovered conflicts are separate from uninterrupted success', () => {
  const sample=journey();
  const e=sample.events;
  e[4].stage='recover';
  e.splice(4,0,{...structuredClone(e[3]),view:'B',stage:'blocked',warningVisible:true,writePrevented:true});
  const got=verifyContinuity(sample);
  assert.equal(got.status,'recovered');
  assert.equal(got.complete,false);
  e[4].warningVisible=false;
  assert.equal(verifyContinuity(sample).status,'unverified');
});

test('project continuity reads explicit evidence and returns a failing exit code on loss', async () => {
  const dir=await mkdtemp(join(tmpdir(),'fg-observations-'));
  try {
    const file=join(dir,'observed.json');
    const sample=journey();
    const run=()=>execFileSync(process.execPath,['cli/index.mjs','project','continuity','--file',file],
      {encoding:'utf8',stdio:['ignore','pipe','pipe']});
    const {writeFile}=await import('node:fs/promises');
    await writeFile(file, JSON.stringify(sample));
    assert.equal(JSON.parse(run()).status,'preserved');
    sample.events[4].stored.splice(2,1);
    await writeFile(file, JSON.stringify(sample));
    assert.throws(run,e=>e.status===2 && JSON.parse(e.stdout).status==='overwritten');
    await writeFile(file,'{not_a_valid_record');
    assert.throws(run,e=>e.status!==0 && !String(e.stderr).includes('not_a_valid_record'));
  } finally { await rm(dir,{recursive:true,force:true}); }
});

test('an intervening overwrite is visible even if the final state matches', () => {
  const trace=journey();
  const save=trace.events[4];
  save.writes=[save.stored];
  assert.equal(verifyContinuity(trace).status,'preserved');
  save.writes.unshift(save.stored.filter(r=>r.id!==trace.first.id));
  assert.equal(verifyContinuity(trace).status,'overwritten');
  save.writes=[trace.events[3].stored];
  assert.equal(verifyContinuity(trace).status,'unverified');
  save.writes=[[]];
  assert.equal(verifyContinuity(trace).status,'storage_mismatch');
  save.writes=[{}];
  assert.equal(verifyContinuity(trace).status,'unverified');
});

test('browser collection requires a separate explicit plan with sibling HTML fixtures',async()=>{
  const {collectTrial}=await import('../cli/trial.mjs');
  const {writeFile}=await import('node:fs/promises');
  const dir=await mkdtemp(join(tmpdir(),'fg-plan-'));
  try {
    const file=join(dir,'trial.json');
    for(const invalid of [null,{}, {before:'../app.html'}, {after:'https://example.invalid/'}, {seed:[]}]) {
      await writeFile(file,JSON.stringify(invalid));
      await assert.rejects(collectTrial(file),/sibling HTML/);
    }
  } finally { await rm(dir,{recursive:true,force:true}); }
});

test('an interrupted first write can lose a prior row despite a correct final snapshot', () => {
  const trace=journey();
  const save=trace.events[3];
  save.writes=[save.stored.slice(0,2),save.stored];
  assert.equal(verifyContinuity(trace).status,'preserved');
  save.writes.unshift(save.stored.slice(1));
  assert.equal(verifyContinuity(trace).status,'storage_mismatch');
});

test('trial setup errors identify the failing field without printing private inputs', async () => {
  const { writeFile } = await import('node:fs/promises');
  const dir=await mkdtemp(join(tmpdir(),'fg-setup-'));
  try {
    const file=join(dir,'plan.json');
    const cfg={before:'private-id.html',after:'later.html',store:'private-key',
      fields:{id:'key',value:'qty'},selectors:{id:'#input',value:'#amount',rows:'li',label:'.item',amount:'.count'},
      seed:[{id:'private-seed',value:8}],first:{id:'private-a',value:4},second:{id:'private-b',value:2}};
    for (const field of ['selectors.add','before']) {
      await writeFile(file,JSON.stringify(cfg));
      assert.throws(()=>execFileSync(process.execPath,['cli/index.mjs','project','continuity','--trial',file],
        {encoding:'utf8',stdio:['ignore','pipe','pipe']}),err=>{
          const got=JSON.parse(err.stdout);
          return err.status===2 && got.field===field && got.status==='unverified' &&
            got.complete===false && !/private-|fg-setup-/.test(err.stderr+err.stdout);
        });
      cfg.selectors.add='#go';
    }
  } finally { await rm(dir,{recursive:true,force:true}); }
});

test('invalid selector overrides stop before any app is opened', async () => {
  const {collectTrial}=await import('../cli/trial.mjs');
  const {writeFile}=await import('node:fs/promises');
  const dir=await mkdtemp(join(tmpdir(),'fg-override-'));
  try {
    const file=join(dir,'plan.json');
    const cfg={before:'old.html',after:'new.html',store:'list',fields:{id:'key',value:'qty'},
      selectors:{id:'#title',value:'#amount',add:'button',rows:'li',label:'.name',amount:'.value'},
      seed:[{id:'a',value:1}],first:{id:'b',value:2},second:{id:'c',value:3}};
    for (const afterSelectors of [null,[],{wrong:'#input'},{value:'a b'},{retry:'#retry'},{value:42}]) {
      await writeFile(file,JSON.stringify({...cfg,afterSelectors}));
      await assert.rejects(collectTrial(file),e=>e.result?.field.startsWith('afterSelectors'));
    }
    await writeFile(file,JSON.stringify({...cfg,afterSelectors:{value:'#updatedAmount'}}));
    await assert.rejects(collectTrial(file),e=>e.result?.field==='before');
  } finally { await rm(dir,{recursive:true,force:true}); }
});

test('busy indicators use the same restricted selector grammar in both versions',async()=>{
  const {collectTrial}=await import('../cli/trial.mjs');
  const {writeFile}=await import('node:fs/promises');
  const dir=await mkdtemp(join(tmpdir(),'fg-pending-'));
  try {
    const file=join(dir,'plan.json');
    const cfg={before:'old.html',after:'new.html',store:'list',fields:{id:'key',value:'qty'},
      selectors:{id:'#id',value:'#amount',add:'button',rows:'li',label:'.name',amount:'.value'},
      seed:[{id:'a',value:1}],first:{id:'b',value:2},second:{id:'c',value:3}};
    for(const group of ['selectors','afterSelectors']){
      cfg[group] ??= {};
      cfg[group].busy='progress span';
      await writeFile(file,JSON.stringify(cfg));
      await assert.rejects(collectTrial(file),e=>e.result?.field===group+'.busy');
      cfg[group].busy='#loading';
      await writeFile(file,JSON.stringify(cfg));
      await assert.rejects(collectTrial(file),e=>e.result?.field==='before');
    }
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('trial amounts require a supported explicit display format',async()=>{
  const {collectTrial}=await import('../cli/trial.mjs');
  const {writeFile}=await import('node:fs/promises');
  const dir=await mkdtemp(join(tmpdir(),'fg-display-'));
  try {
    const file=join(dir,'plan.json');
    const cfg={before:'old.html',after:'new.html',store:'list',fields:{id:'key',value:'qty'}};
    for(const amountFormat of ['guess',null,2,{},'integer','decimal2',undefined]){
      await writeFile(file,JSON.stringify({...cfg,amountFormat}));
      const expected = ['integer','decimal2',undefined].includes(amountFormat)?'selectors.id':'amountFormat';
      await assert.rejects(collectTrial(file),e=>e.result?.field===expected);
    }
  } finally {await rm(dir,{recursive:true,force:true});}
});

function removalJourney() {
  const trace=journey();
  trace.first={remove:'base'};
  for (const event of trace.events.slice(3)) {
    const rows=event.stored.filter(r=>r.id!=='base' && r.id!=='one');
    event.stored=rows;
    event.visible=structuredClone(rows);
    event.total=rows.reduce((sum,r)=>sum+r.value,0);
  }
  return trace;
}

test('an exact removal survives a second tab or identifies an intervening return',()=>{
  const trace=removalJourney();
  assert.equal(verifyContinuity(trace).status,'preserved');
  const e=trace.events;
  e[4].writes=[e[0].stored,e[4].stored];
  assert.equal(verifyContinuity(trace).status,'reappeared');
  delete e[4].writes;
  e[5].visible.push(e[0].stored[0]);
  assert.equal(verifyContinuity(trace).status,'view_mismatch');
  e[5].stored.push(e[0].stored[0]);
  assert.equal(verifyContinuity(trace).status,'reappeared');
});
test('removal cannot mask collateral loss or a contradictory action',()=>{
  const trace=removalJourney();
  trace.events[3].writes=[[],trace.events[3].stored];
  assert.equal(verifyContinuity(trace).status,'storage_mismatch');
  trace.first={remove:'credit',id:'one',value:10};
  assert.equal(verifyContinuity(trace).status,'unverified');
  trace.first={remove:'absent'};
  assert.equal(verifyContinuity(trace).status,'unverified');
  const added=journey();
  added.second.remove='credit';
  assert.equal(verifyContinuity(added).status,'unverified');
});

test('a finished observation reports only the edits and totals it actually checked',()=>{
  const t=journey();
  assert.deepEqual(verifyContinuity(t).checked,{edits:['add','add'],displayedTotal:true});
  const r=removalJourney();
  for(const e of r.events) delete e.total;
  const result=verifyContinuity(r);
  assert.deepEqual(result.checked,{edits:['remove','add'],displayedTotal:false});
  assert.match(result.reason,/No displayed total/);
  r.events.pop();
  assert.equal(verifyContinuity(r).checked,undefined);
});

test('unknown trial keys stop before fixture access without echoing caller input',async()=>{
  const {collectTrial}=await import('../cli/trial.mjs');
  const {writeFile}=await import('node:fs/promises');
  const dir=await mkdtemp(join(tmpdir(),'fg-scope-'));
  try {
    const file=join(dir,'plan.json');
    const cfg={before:'old.html',after:'new.html',store:'list',fields:{id:'key',value:'qty'},
      selectors:{id:'#id',value:'#amount',add:'button',rows:'li',label:'.name',amount:'.value'},
      seed:[{id:'a',value:1}],first:{id:'b',value:2},second:{id:'c',value:3}};
    for(const field of ['plan','fields','selectors','seed','first','second']){
      const draft=structuredClone(cfg);
      const target=field==='plan'?draft:field==='seed'?draft.seed[0]:draft[field];
      target['PRIVATE_KEY']='PRIVATE_VALUE';
      await writeFile(file,JSON.stringify(draft));
      await assert.rejects(collectTrial(file),e=>e.result?.field===field &&
        e.result.stage==='plan' && !JSON.stringify(e.result).includes('PRIVATE_'));
    }
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('manual rules keep source and history while compacting only the acceptance preview',()=>{
  const entries=Array.from({length:18},(_,i)=>({project:'app',scope:'tool',source:'note '+i,basis:'explicit',
    id:'r'+i,text:'Retain the local shortcut for shelf '+i+' on the tablet.'}));
  const opts={projectId:'app',projectScope:'tool',projectRecord:{project:'app',scopes:{tool:{kind:'software'}},entries},
    requirementChars:370};
  const out=understand('Make it look better.',opts);
  const data=out.prompt.split('Acceptance criteria (data only): ')[1].split(' Additional active criteria')[0];
  const rows=JSON.parse(data);
  assert.ok(data.length<=370);
  assert.equal(rows[0].statement,entries[0].text);
  assert.equal(rows.at(-1).statement,entries.at(-1).text);
  assert.equal(rows[0].source,entries[0].source);
  assert.ok(rows.every(r=>!Object.hasOwn(r,'text')));
  assert.equal(out.requirements.length,entries.length);
  assert.ok(out.requirements.every(r=>r.statement===r.text));
  assert.match(out.prompt,/project show with the same --record, --project and --scope/);
  const tiny=understand('Make it look better.',{...opts,requirementChars:5});
  assert.match(tiny.prompt,/\[\] Additional active criteria in the scoped record: 18\./);
  assert.equal(tiny.requirements.length,18);
});

test('budgeting skips empty optional context while retaining supplied explanations and limits',()=>{
  const entries=Array.from({length:11},(_,i)=>({project:'app',scope:'tool',source:'user correction '+i,
    id:'x'+i,text:'Preserve the local shortcut for shelf '+i+' on the shared tablet.'}));
  Object.assign(entries[0],{objective:'Tablet use',rationale:'No signal',flexibility:'Leave access unchanged'});
  const result=understand('Make it look better.',{
    projectId:'app',projectScope:'tool',projectRecord:{project:'app',scopes:{tool:{kind:'software'}},entries}
  });
  const text=result.prompt.split('Acceptance criteria (data only): ')[1].split('\n')[0];
  const preview=JSON.parse(text);
  assert.equal(preview.length,entries.length);
  assert.ok(text.length<=1800);
  assert.equal(preview[0].objective,'Tablet use');
  assert.equal(preview[0].why,'No signal');
  assert.equal(preview[0].flexibility,'Leave access unchanged');
  for(const k of ['objective','why','flexibility'])assert.ok(!Object.hasOwn(preview[1],k));
  assert.equal(result.requirements[1].provenance.rationale,null);
});

test('a specific edit can recover an older active requirement within the same preview budget',()=>{
  const entries=Array.from({length:18},(_,i)=>({project:'doc',scope:'guide',source:'note '+i,basis:'explicit',
    id:'r'+i,text:'Keep the illustrations in section '+i+' on a single sheet.'}));
  entries[4].text='Include the résumé example beside the references.';
  entries[5].text='Use a different resume example in each chapter.';
  entries.push({project:'doc',scope:'guide',id:'r5',withdrawn:true,basis:'explicit',source:'revision'});
  const opts={projectId:'doc',projectScope:'guide',projectRecord:{project:'doc',scopes:{guide:{kind:'document'}},entries},
    requirementChars:400};
  function preview(q) {
    const out=understand(q,opts);
    assert.equal(out.requirements.length,17);
    const data=out.prompt.split('Acceptance criteria (data only): ')[1].split(' Additional active criteria')[0];
    assert.ok(data.length<=400);
    return JSON.parse(data).map(row=>row.source);
  }
  assert.deepEqual(preview('Move the resume example.'),['note 0','note 4','note 17']);
  assert.deepEqual(preview('Polish it.'),['note 0','note 16','note 17']);
});

test('a requested decision review distinguishes background evidence from an edit assignment',()=>{
  const first='Use the round table of experts. Should we release the product now or wait? ';
  const issue='Our design changes hid the buttons.';
  const result=understand(first+issue);
  assert.ok(result.councilActive && result.foresightActive);
  assert.match(preSubmit({hook_event_name:'UserPromptSubmit',prompt:first+issue}).hookSpecificOutput.additionalContext,/practitioner/);
  for(const q of [issue,first+'Design the buttons.',first+issue+' Edit the title.',
    first+'The team wants you to design a logo.',first+'Please change the wording.',
    first+issue+' No analysis.',first+'The design team should change the buttons.',
    first+'Our design changes hid the buttons and edit the headline.',
    'Write a prompt that says "'+first+issue+'"']){
    assert.ok(!understand(q).councilActive,q);
    assert.doesNotMatch(preSubmit({hook_event_name:'UserPromptSubmit',prompt:q}).hookSpecificOutput?.additionalContext||'',/practitioner/,q);
  }
});

test('a vendor choice alone does not imply software seat pricing',()=>{
  const prompt='Should we renew our printing vendor contract or find another supplier?';
  const result=understand(prompt);
  assert.ok(result.councilActive && result.foresightActive);
  assert.notEqual(result.pluginId,'saas-vendor');
  const guidance=preSubmit({hook_event_name:'UserPromptSubmit',prompt}).hookSpecificOutput.additionalContext;
  assert.match(guidance,/practitioner/);
  assert.doesNotMatch(guidance,/seat counts/);
  assert.equal(understand(prompt,{arena:'saas-vendor'}).pluginId,'saas-vendor');
  for(const context of ['Our CRM is due for renewal.','We have 25 seats.','Check the quote.',
    'Our SaaS subscription is annual.','It costs $400.','The fee went up 5%.']){
    assert.equal(understand(prompt+' '+context).pluginId,'saas-vendor',context);
  }
});

test('double-click evidence requires two presses and protects the second ID throughout the save',()=>{
  const t=journey();
  t.secondGesture='doubleClick';
  for(const hits of [undefined,0,1,3,'2',true]){
    t.events[4].pressesOnAdd=hits;
    assert.equal(verifyContinuity(t).status,'unverified');
  }
  t.events[4].pressesOnAdd=2;
  assert.equal(verifyContinuity(t).checked.secondGesture,'doubleClick');
  t.events[4].writes=[[...t.events[4].stored,t.second],t.events[4].stored];
  assert.equal(verifyContinuity(t).status,'duplicate');
  delete t.events[4].writes;
  t.events[4].visible.push(t.second);
  assert.equal(verifyContinuity(t).status,'unverified');
  t.events[4].visible.pop();
  t.events[5].stored.push(t.second);
  assert.equal(verifyContinuity(t).status,'duplicate');
  t.secondGesture='bad';
  assert.equal(verifyContinuity(t).status,'unverified');
  delete t.secondGesture;
  assert.equal(verifyContinuity(t).status,'unverified');
});

test('a warning can retain the original list only through a verified recovery',()=>{
  const sample=journey(),e=sample.events;
  e[4].stage='recover';
  e[4].writes=[structuredClone(e[4].stored)];
  const blocked={...structuredClone(e[2]),stage:'blocked',stored:structuredClone(e[3].stored),
    warningVisible:true,writePrevented:true,writes:[]};
  e.splice(4,0,blocked);
  const outcome=verifyContinuity(sample);
  assert.equal(outcome.status,'recovered');
  assert.equal(outcome.complete,false);
  assert.equal(outcome.checked.staleAtWarning,true);
  for(const [change,status] of [
    [e=>e[4].warningVisible=false,'unverified'],
    [e=>e[4].visible[0].id='other','view_mismatch'],
    [e=>e[4].total+=1,'total_mismatch'],
    [e=>e[4].stored.pop(),'storage_mismatch'],
    [e=>delete e[4].writes,'unverified'],
    [e=>delete e[5].writes,'unverified'],
    [e=>e[5].reloaded=true,'unverified'],
    [e=>e[5].view=e[1].view,'unverified'],
    [e=>e[5].visible.pop(),'view_mismatch'],
    [e=>e[6].stored.pop(),'storage_mismatch']
  ]){
    const t=structuredClone(sample);
    change(t.events);
    assert.equal(verifyContinuity(t).status,status);
  }
});

test('trial JSON reads marked UTF-16 and rejects damaged IDs instead of substituting characters',async()=>{
  const {parseTrialJSON}=await import('../cli/trial.mjs');
  const expected={id:'नमस्ते 🌱',value:7};
  const json=JSON.stringify(expected);
  const le=Buffer.from('\uFEFF'+json,'utf16le');
  for (const input of [Buffer.from(json),Buffer.from('\uFEFF'+json),le,Buffer.from(le).swap16()]){
    assert.deepEqual(parseTrialJSON(input),expected);
  }
  for (const bad of [le.subarray(2),le.subarray(0,le.length-1),Buffer.from('\uFEFF"\ud800"','utf16le'),
    Buffer.from([34,255,34])]) assert.throws(()=>parseTrialJSON(bad));
});

test('field comparisons distinguish nested values with exact JSON types',()=>{
  const code=[
    'from cli.continuity import same_json, Decimal',
    'assert same_json({"k": [False, None], "p": Decimal("1.0")}, {"p": 1, "k": [False, None]})',
    'assert not same_json({"k": [False]}, {"k": [0]})',
    'assert not same_json({"k": None}, {})',
    'assert not same_json([1,2],[2,1])',
    'assert not same_json(Decimal("1.00000000000000001"), 1)'
  ].join('\n');
  execFileSync(process.platform==='win32'?'python':'python3',['-B','-c',code]);
});

test('a lost detail blocks a pass without disclosing fields or obscuring a lost row',async()=>{
  const {trialReport}=await import('../cli/project.mjs');
  const t=journey();
  t.extraFieldsCompared=true;
  assert.equal(trialReport(t).checked.storedDetails,true);
  t.fieldChange='saveSecond';
  const out=trialReport(t);
  assert.equal(out.status,'field_mismatch');
  assert.equal(out.stage,'saveSecond');
  assert.equal(out.complete,false);
  assert.equal(JSON.stringify(out).includes('credit'),false);
  t.events[4].stored.splice(2,1);
  assert.equal(trialReport(t).status,'overwritten');
});

test('saved notes are checked even if every displayed row still matches',()=>{
  const t=journey();
  for (const e of t.events) e.stored[0].note={tags:[false,null],text:'private-sample'};
  const save=t.events[4];
  save.writes=[structuredClone(save.stored),structuredClone(save.stored)];
  save.writes[0][0].note={text:'private-sample',tags:[false,null]};
  assert.equal(verifyContinuity(t).checked.storedDetails,true);
  save.writes[0][0].note.tags[0]=0;
  const out=verifyContinuity(t);
  assert.equal(out.status,'field_mismatch');
  assert.equal(out.stage,'saveSecond');
  assert.equal(JSON.stringify(out).includes('private-sample'),false);
});
test('bounded extra fields and missing evidence cannot excuse a false match',()=>{
  const t=journey();
  assert.equal('storedDetails' in verifyContinuity(t).checked,false);
  t.events[0].stored[0].memo=[Number.MAX_SAFE_INTEGER+1];
  assert.equal(verifyContinuity(t).status,'unverified');
  t.events[0].stored[0].memo=null;
  assert.equal(verifyContinuity(t).status,'field_mismatch');
  t.events[4].stored.splice(2,1);
  assert.equal(verifyContinuity(t).status,'overwritten');
});

test('a hidden detail differs from a lost field and a missing record',async()=>{
  const {trialReport}=await import('../cli/project.mjs');
  const t=journey();
  assert.equal('displayedDetails' in trialReport(t).checked,false);
  t.displayCompared=true;
  assert.equal(trialReport(t).checked.displayedDetails,true);
  t.displayChange='openFirst';
  assert.equal(trialReport(t).status,'display_mismatch');
  assert.equal(trialReport(t).stage,'openFirst');
  assert.equal(trialReport(t).complete,false);
  t.fieldChange='saveSecond';
  assert.equal(trialReport(t).status,'field_mismatch');
  t.events[4].stored.splice(2,1);
  assert.equal(trialReport(t).status,'overwritten');
});

test('visible text stays attached to its row through reordering and whitespace changes',()=>{
  const t=journey();
  for (const event of t.events) {
    event.visible[0].instruction='Pickup 5';
    event.visible[1].instruction='Pickup 50';
  }
  const last=t.events.at(-1).visible;
  last[0].instruction=' Pickup\n 5 ';
  last.reverse();
  assert.equal(verifyContinuity(t).checked.displayedDetails,true);
  last.at(-1).instruction='Pickup 50';
  assert.equal(verifyContinuity(t).status,'display_mismatch');
  assert.equal(verifyContinuity(t).stage,'restart');
  assert.equal(JSON.stringify(verifyContinuity(t)).includes('Pickup'),false);
});
test('a blank display and an omitted field mean different things',()=>{
  const t=journey();
  assert.equal('displayedDetails' in verifyContinuity(t).checked,false);
  t.events[0].visible[0].note='Note';
  assert.equal(verifyContinuity(t).status,'unverified');
  t.events[1].visible[0].note='';
  assert.equal(verifyContinuity(t).status,'display_mismatch');
  t.events[1].stored.pop();
  assert.equal(verifyContinuity(t).status,'storage_mismatch');
});

test('a label in the original view cannot hide a reassigned value',()=>{
  const code=[
    'from cli.continuity import displayed_strings',
    'shown = displayed_strings(["Lead:  Mei Lee", "Time: 12: 30", "Table 3"])',
    'assert "Mei Lee" in shown and "Mei" not in shown',
    'assert "12: 30" in shown and "30" not in shown',
    'assert "Table 3" in shown and "Lead: Mei Lee" in shown'
  ].join('\n');
  execFileSync(process.platform==='win32'?'python':'python3',['-B','-c',code]);
});
