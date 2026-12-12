import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readdir, readFile, writeFile, rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { runFlawGateInit } from '../cli/init.mjs';
import { changeIntent } from '../core/constraints.mjs';
import { deriveRequirements, preserve, verifyRequirements } from '../core/requirements.mjs';
import { preSubmit } from '../cli/codex-submit.mjs';
import { isRoutine } from '../cli/codex-entry.mjs';

async function temp(t) {
  const root=await mkdtemp(join(tmpdir(),'fg-review-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  return root;
}

test('Codex includes Foresight without requiring a separate skill invocation or hook',async t=>{
  const root=await temp(t);
  const args={homeDir:root,cwd:root,target:'codex'};
  const regular=await runFlawGateInit(args);
  assert.equal(regular.actions.filter(a=>a.filePath.includes('flawgate-foresight')).length,3);
  const rules=await readFile(join(root,'AGENTS.md'),'utf8');
  assert.doesNotMatch(rules,/\$flawgate-foresight|\/flawgate-foresight/i);
  assert.match(rules,/Skip routine tasks/);
  const opt=await runFlawGateInit({...args,foresight:true});
  assert.deepEqual(opt.actions,regular.actions);
  assert.equal(await readFile(join(root,'AGENTS.md'),'utf8'),rules);
  assert(!regular.actions.some(a=>a.filePath.includes('hooks.json')));
  for (const file of ['SKILL.md','assets/logo.svg','agents/openai.yaml']) {
    const source=await readFile(join('skills','flawgate-foresight',file));
    for(const dir of [join(root,'.agents/skills'),'plugin/skills'])
      assert.deepEqual(await readFile(join(dir,'flawgate-foresight',file)),source);
  }
});

test('Antigravity keeps its default and can still request Foresight explicitly',async t=>{
  const root=await temp(t);
  const args={homeDir:root,cwd:root,target:'antigravity'};
  const regular=await runFlawGateInit(args);
  assert(!regular.actions.some(a=>a.filePath.includes('flawgate-foresight')));
  const opt=await runFlawGateInit({...args,foresight:true});
  assert.equal(opt.actions.length-regular.actions.length,3);
  assert.deepEqual(await readFile(join(root,'.gemini/config/skills/flawgate-foresight/SKILL.md')),
    await readFile('skills/flawgate-foresight/SKILL.md'));
});

test('fast path has no lost guidance on repository prompts',async()=>{
  const inputs=['Write an email','Help','Please ask me a question','Please back me up','Only if approved',
    'Keep all original formulas','Improve the website','fg? hello','Keep HTTP 204 for this endpoint.',
    'Keep net 30', 'Please compare 10 seats SaaS renewal at $12 a month','Translate my attached report'];
  for (const file of ['cases','adversarial','adversarial-elon']) {
    const data=JSON.parse(await readFile('evals/'+file+'.json','utf8'));
    for(const row of data) if(row.prompt || row.baselinePrompt) inputs.push(row.prompt || row.baselinePrompt);
  }
  for(const prompt of inputs.filter(isRoutine))
    assert.deepEqual(preSubmit({hook_event_name:'UserPromptSubmit',prompt}),{},prompt);
});

test('preserve precise terms and recognize conflicting revisions of one obligation',()=>{
  for(const [first,second,key,observed] of [
    ['Keep payment due within 30 days.','Keep net 45','days',{paymentDays:30}],
    ['Keep HTTP 204 on this endpoint.','The endpoint must return 201.','statusCode',{statusCode:204}],
    ['Compare five-year ownership costs','Compare 3 year TCO','years',{years:5,includesRecurring:true}]
  ]) {
    const entries=[first,second].map((text,i)=>({project:'a',scope:'b',id:'one',text,source:'user'+i}));
    const target={artifact:'draft',revision:'2'};
    const rows=[{...target,surface:'delivery',source:'comparison',...observed}];
    const verify=()=>verifyRequirements(preserve(entries,'a','b').requirements,rows,target);
    assert.deepEqual(verify().conflictFields,[key]);
    assert.equal(verify().decision,'escalate');
    entries[1].supersedes=true;
    assert.equal(verify().decision,'repair');
    entries[1].withdrawn=true;
    assert.equal(preserve(entries,'a','b').requirements.length,0);
  }
  for (const txt of ['Why pay in 10 days?','Keep payment at 30 business days','Don’t keep net 30'])
    assert.equal(deriveRequirements(txt).length,0);
  assert.equal(changeIntent('Explain formulas.'),null);
  assert.equal(changeIntent('Edit the other project workbook.'),null);
  assert.deepEqual(changeIntent('Replace formulas with static values in the workbook.').conflicts,['sheet']);
  assert.deepEqual(changeIntent('Do not remove the formulas from the workbook.').conflicts,[]);
});

test('local project comparison crosses sessions but never leaks paths or replaces an unauthorized baseline',async t=>{
  const root=await temp(t);
  const cwd=join(root,'project'), home=join(root,'profile'), other=join(root,'other');
  await mkdir(cwd); await mkdir(other);
  const env={...process.env,CODEX_HOME:home};
  const run=(args,input)=>JSON.parse(execFileSync(process.execPath,args,{cwd,env,input:JSON.stringify(input),encoding:'utf8'}));
  const cli=(...args)=>run([resolve('cli/index.mjs'),...args]);
  const memory=(...args)=>cli('project',...args);
  const file=join(cwd,'PRIVATE_FILENAME.json');
  const save=type=>writeFile(file,JSON.stringify({openapi:'3.1.0',paths:Object.fromEntries(['/first','/second'].map(k=>
    [k,{get:{responses:{200:{content:{'application/json':{schema:{$ref:'#/components/schemas/S'}}}}}}}])),
    components:{schemas:{S:{properties:{description:{type}}}}}}));
  await save('string');
  assert.equal(memory('protect','--dry-run').protected,false);
  assert.deepEqual(await readdir(root).then(a=>a.sort()),['other','project']);
  assert.equal(memory('protect').observed.api,2);
  assert.throws(()=>memory('protect'));
  cli('codex','install','--user','--json');
  const command=JSON.parse(await readFile(join(home,'hooks.json'),'utf8')).hooks.Stop[0].hooks[0].command;
  const path=command.match(/["']([^"']+codex-entry\.mjs)["']$/)[1];
  const event=(session,prompt,folder=cwd,active=false)=>run([path],{cwd:folder,session_id:session,turn_id:'t',stop_hook_active:active,
    hook_event_name:prompt?'UserPromptSubmit':'Stop',prompt});
  assert.match(JSON.stringify(event('s1','Keep the API unchanged PRIVATE_TEXT.')),/armed/);
  assert.match(JSON.stringify(event('s1')),/within scope/);
  assert.equal(event('s2','Polish the API docs.',other).systemMessage,undefined);
  assert.deepEqual(event('s2','Spell calendar.'),{});
  assert.match(JSON.stringify(event('s2','Polish the API docs.')),/prior preservation/);
  await save('integer');
  const result=event('s2');
  assert.equal(result.decision,'block');
  assert.doesNotMatch(JSON.stringify(result),/PRIVATE/);
  assert.equal(event('s2',undefined,cwd,true).decision,undefined);
  assert.deepEqual(event('s2'),{});
  const dir=join(home,'flawgate/projects');
  assert.doesNotMatch(await readFile(join(dir,(await readdir(dir))[0]),'utf8'),/PRIVATE|first|second|integer/);
  assert.match(JSON.stringify(event('s3','Remove an API endpoint.')),/resolve its scope/i);
  assert.deepEqual(event('s3'),{});
  event('s4','Polish the API docs.');
  memory('unprotect');
  assert.match(JSON.stringify(event('s4')),/incomplete/);
  assert.deepEqual(await readdir(dir),[]);
});

test('office inputs propagate, unsupported formulas stay open, and a scoped correction survives a session change',async t=>{
  const root=await temp(t), cwd=join(root,'workbook'), home=join(root,'home');
  await mkdir(cwd);
  const py=process.platform==='win32'?'python':'python3';
  const script=resolve('evals/exports42.py');
  const fixtures=execFileSync(py,['-I','-B',script],{encoding:'utf8'});
  assert.equal(JSON.parse(fixtures).passed,true);
  execFileSync(py,['-I','-B',script,join(cwd,'example.docx')]);
  const env={...process.env,CODEX_HOME:home};
  const cli=(...args)=>JSON.parse(execFileSync(process.execPath,[resolve('cli/index.mjs'),'project',...args],{cwd,env,encoding:'utf8'}));
  const submit=(session_id,prompt)=>JSON.parse(execFileSync(process.execPath,[resolve('cli/codex-entry.mjs')],{
    cwd,env,encoding:'utf8',input:JSON.stringify({hook_event_name:'UserPromptSubmit',session_id,prompt,turn_id:session_id,cwd})}));
  cli('protect','--days','1');
  assert.match(JSON.stringify(submit('start','Keep payment due in 30 days.')),/armed/);
  assert.equal(cli('memory').paymentDays,30);
  assert.match(JSON.stringify(submit('next','Polish the agreement.')),/30 days/);
  assert.match(JSON.stringify(submit('later','Keep payment due in 45 days.')),/resolve its scope/i);
  assert.equal(cli('memory').paymentDays,30);
  const folder=join(home,'flawgate/projects');
  const path=join(folder,(await readdir(folder))[0]);
  await writeFile(path,JSON.stringify({...JSON.parse(await readFile(path,'utf8')),expires:1}));
  assert.doesNotMatch(JSON.stringify(submit('again','Polish the agreement.')),/30 days/);
  assert.equal(cli('memory').protected,false);
  assert.deepEqual(await readdir(folder),[]);
});
