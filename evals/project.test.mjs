import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runUniversalKernel as run, deriveRequirements as derive, verifyRequirements as verify,
  replayRequirements, assessDelivery, projectContext } from '../core/index.mjs';
import { preSubmit } from '../cli/codex-submit.mjs';
import { runRequest } from '../mcp/protocol.mjs';

const correction = 'Keep all four installation photographs together immediately after the hero. Preserve the operators, machinery and three interactive controls. Verify desktop, mobile and the deployment package.';
const items = ['a','b','c','d'];
const requirements = derive(correction, {items});
const target = { artifact:'zip', revision:'v2' };
function observation(surface) {
  return { ...target, surface, source:'render-'+surface, packageVerified:true,
    visibleOrder:['hero','gallery','ticker'], gallery:{items:[...items], groups:1, workingControls:3,
      review:{operator:true,machinery:true}} };
}
const desktop = observation('desktop');

test('ordinary language binds quantity, order, group, viewport and artifact',()=>{
  const [r]=requirements;
  assert.equal(r.count,4);
  assert.equal(r.position,'immediately_after');
  assert.equal(r.anchor,'hero');
  assert.equal(r.controls,3);
  assert.equal(verify(requirements,[desktop,observation('mobile')],target).complete,true);
  assert.equal(verify(requirements,[desktop],target).complete,false);
});
for (const [failure,mutate] of [
  ['visible order',r=>r.visibleOrder.splice(1,0,'nav')],
  ['visible count',r=>r.gallery.items.splice(1)],
  ['original assets',r=>r.gallery.items[0]='copy'],
  ['grouping',r=>r.gallery.groups=2],
  ['working controls',r=>r.gallery.workingControls=2],
  ['operator',r=>r.gallery.review.operator=false],
  ['package',r=>r.packageVerified=false],
]) test('mobile regression: '+failure,()=>{
  const m=observation('mobile'); mutate(m);
  const result=verify(requirements,[desktop,m],target);
  assert.ok(!result.complete && result.checks[1].issues.includes(failure));
});
test('a different revision or missing manual observation cannot prove a pass',()=>{
  for (const change of [m=>m.revision='v1',m=>m.artifact='preview',m=>delete m.gallery.review]) {
    const m=observation('mobile'); change(m);
    assert.equal(verify(requirements,[desktop,m],target).checks[1].status,'unverified');
  }
});
for(const [text,baseline,ok,bad] of [
  ['Compare five-year ownership costs.',{}, {years:5,includesRecurring:true},{years:1,includesRecurring:false}],
  ['Report measurement resolution in mm.',{}, {quantity:'resolution'},{quantity:'accuracy'}],
  ['Use the approved logo.',{logoHash:'original'}, {logoHash:'original'},{logoHash:'remade'}],
  ['Direct flights only.',{}, {connections:0},{connections:1}],
  ['Nonstop flights only.',{}, {connections:0,intermediateStops:0},{connections:0,intermediateStops:1}],
  ['Shorten the contract while keeping its conditions.',{clauses:['approval','termination']},
    {clauses:['termination','approval']},{clauses:['termination']}],
]) test('preserve meaning: '+text,()=>{
  const checks=derive(text,baseline);
  const inspect=obj=>verify(checks,[{...target,surface:'delivery',source:'inspection',...obj}],target);
  assert.equal(inspect(ok).complete,true);
  assert.equal(inspect(bad).complete,false);
  assert.equal(inspect({}).complete,false);
});

test('edits accumulate within the declared scope until explicit replacement',()=>{
  const original={project:'ACME',scope:'home',id:'photos',source:'request',text:correction,baseline:{items}};
  const history=[original,{...original,text:'Keep photos near the top.'},{...original,scope:'ads',text:'Use the approved logo.'}];
  const replay=()=>replayRequirements(history,'ACME','home');
  assert.equal(replay()[0].position,'immediately_after');
  assert.equal(replay().length,2);
  assert.deepEqual(replayRequirements(history,'other','home'),[]);
  history.push({...original,text:'Keep two photos immediately before the footer.',supersedes:true});
  assert.equal(replay().length,1);
  assert.equal(replay()[0].count,2);
  history.push({...original,withdrawn:true});
  assert.equal(replay().length,0);
});

test('scoped corrections survive short continuations without transferring permission',()=>{
  const r={id:'hero',source:'user',text:'Retain the old title.',test:'Compare the title.',basis:'explicit'};
  const data={project:'demo',scopes:{page:{kind:'website',corrections:[r,{...r,text:'Protect the quote form.'}]}}};
  assert.equal(projectContext(data,'demo','page').corrections.length,1);
  const opts={projectRecord:data,projectId:'demo',projectScope:'page'};
  assert.match(run('do it',opts).prompt,/Protect the quote form/);
  assert.doesNotMatch(run('do it',{...opts,projectScope:'ad'}).prompt,/quote form/);
  assert.doesNotMatch(run('Write a haiku',opts).prompt,/quote form/);
});

test('substantial changes reach the agent via MCP, kernel and Codex without invented facts',()=>{
  const q='Redesign the entire website, including a hero image.';
  const result=runRequest({query:q,compact:true});
  assert.equal(result.projectKind,'website');
  for(const word of ['baseline','wrongly','different approaches','retest','authorization'])assert.ok(result.prompt.includes(word));
  assert.doesNotMatch(result.prompt,/exampleclient|three machines/i);
  const hook=preSubmit({hook_event_name:'UserPromptSubmit',prompt:q+' PRIVATE_INPUT'});
  assert.match(hook.hookSpecificOutput.additionalContext,/baseline/);
  assert.doesNotMatch(JSON.stringify(hook),/PRIVATE_INPUT/);
  assert.equal(run('Design a hero image for a book').route,'creative_passthrough');
  assert.equal(run('Create a single-product poster using the original logo.').projectReview.kind,'campaign');
  assert.equal(run('Migrate the backend to a new database.').projectReview.kind,'software');
  assert.equal(run('Deploy the WordPress theme.').projectReview.kind,'release');
  assert.equal(run('Redesign the presentation.').projectReview.kind,'document');
  assert.equal(run('Should we migrate our entire backend to serverless?').projectReview,undefined);
});

test('a preview is not an installation and a stale package cannot support a public release',()=>{
  const good={source:'local report',observed:'version and marker visible',status:'passed',version:'2',marker:'unique2',anonymous:true};
  const input={version:'2',marker:'unique2',evidence:{}};
  const before=assessDelivery(input);
  for(const {stage} of before.stages)input.evidence[stage]={...good};
  assert.equal(assessDelivery(input).publicSupported,true);
  for (const [stage,change] of [['packaged',{version:'1'}],['uploaded',{status:'blocked'}],['public',{anonymous:false}],['interactions',{status:'failed'}],['installed',{marker:'cached'}]]) {
    const copy=structuredClone(input);
    Object.assign(copy.evidence[stage],change);
    assert.equal(assessDelivery(copy).publicSupported,false);
  }
});

test('a later unrelated layout edit cannot drop an earlier placement rule or weaken its text',()=>{
  const projectRecord={project:'site',scopes:{landing:{kind:'website'}},entries:[
    {project:'site',scope:'landing',id:'photos',text:correction,source:'request',baseline:{items}},
  ]};
  const options={projectRecord,projectId:'site',projectScope:'landing'};
  for (const change of ['Change only the footer type.', 'Make it better.', 'Deploy the WordPress theme.']) {
    const out=run(change,options);
    assert.equal(out.requirements[0].position,'immediately_after');
    assert.equal(out.requirements[0].statement,correction);
  }
  assert.equal(run('Write a haiku about trees.',options).requirements,undefined);
});
test('unparsed corrections stay open for manual inspection',()=>{
  const list=replayRequirements([{project:'p',scope:'s',id:'fix',text:'Keep the previous tone',source:'turn 5'}],'p','s');
  assert.equal(verify(list,[{...target,surface:'delivery',source:'draft'}],target).complete,false);
});
