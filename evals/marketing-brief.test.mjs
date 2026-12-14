import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {reviewBrief} from '../core/marketing-brief.mjs';
import {auditMarketingCopy} from '../core/marketing.mjs';
import {mergeTemplate} from '../cli/upgrade.mjs';
import {ENGINE_VERSION} from '../core/engine.mjs';
const sample=()=>JSON.parse(readFileSync('core/marketing-example.json','utf8'));
const run=(...args)=>spawnSync(process.execPath,['cli/index.mjs','marketing',...args],{encoding:'utf8'});
test('sample is usable and never certifies publication',()=>{
  const result=reviewBrief(JSON.parse(run('--brief','example').stdout));
  assert.equal(result.status,'REVIEW');
  assert.match(result.scope,/Does not authenticate/);
  assert.equal(run('--brief','core/marketing-example.json','--json').status,0);
});
test('style cannot authorize a campaign',()=>{
  const review=auditMarketingCopy('Your AI just got better. Try it today.');
  assert.notEqual(review.verdict,'SHIP_IT');
  assert.equal(review.publication,'unverified');
  assert.doesNotMatch(run('Check whether all four photos survived the edit.').stdout,/Ready to ship/);
});
for(const [id,change] of [
  ['proof.revision',b=>b.copy+=' Guaranteed savings!'],
  ['path.firstResult',b=>b.path.firstResult='Login prompt'],
  ['audience',b=>b.audience=' '],
  ['copy.claim',b=>b.copy=b.copy.replace(b.claim,'Save $1,800.')],
  ['proof.scope',b=>b.proof.outcome='Downloads'],
  ['proof.source',b=>b.proof.source=null],
  ['proof.label',b=>b.copy=b.copy.replace('Demo','Try')],
  ['invite.setup',b=>b.copy=b.copy.replace(b.setup,'')],
  ['invite.firstResult',b=>b.copy=b.copy.replace(b.firstResult,'')],
  ['path',b=>b.path.fresh=false],
  ['path',b=>b.path.result='Link opened'],
  ['invite',b=>b.invite='false'],
])test('catch '+id+' '+change,()=>{
  const b=sample();change(b);
  assert.ok(reviewBrief(b).issues.some(i=>i.id===id));
});
function catalogue(){
  const audience='Lab buyers',problem='Find a tester by sample',outcome='Selected model on the enquiry preview';
  const arm={audience,problem,outcome,window:'7 days',users:20,completed:8,harmed:1};
  return {audience,problem,outcome,alternative:'Brand list',consequence:'Incorrect quotation',invite:false,
    claim:'Choose by sample.',action:'Preview a quote.',copy:'Choose by sample. Preview a quote.',
    path:{fresh:true,action:'Preview a quote.',result:outcome,record:'Synthetic fixture, run 1'},
    proof:{reviewedCopy:'Choose by sample. Preview a quote.',kind:'observed',source:'Synthetic fixture',claim:'Choose by sample.',outcome,observation:'Model present'},
    comparison:{window:'7 days',guardrail:'Wrong product',baseline:{...arm,method:'Brand list'},
      candidate:{...arm,method:'Sample finder',completed:10}}};
}
test('matched outcomes, descriptive differences only',()=>{
 const r=reviewBrief(catalogue());assert.equal(r.ok,true);assert.equal(r.comparison.completionPoints,10);
});
for(const [key,value,id] of [['harmed',2,'harm'],['completed',8,'noGain'],['completed',4,'noGain'],
 ['users',0,'data'],['completed',21,'data'],['harmed',null,'data'],['window','1 day','window'],
 ['outcome','Click','outcome'],['audience','Returning buyers','audience']]){
 test('hold '+key+' '+value,()=>{
  const b=catalogue();b.comparison.candidate[key]=value;
  assert.ok(reviewBrief(b).issues.some(i=>i.id==='comparison.'+id));
 });
}
test('upgrade adds decision instructions once and preserves local additions',()=>{
 const p='skills/flawgate-marketing/SKILL.md',s=readFileSync(p,'utf8');
 const prior=s.replace(/## Work from the decision[\s\S]*?(?=## Lead with the product)/,'').replaceAll(ENGINE_VERSION,'5.2.1')+'\nMy house style\n';
 const merged=mergeTemplate(prior,s,p);
 assert.match(merged,/My house style/);
 assert.equal(merged.split('## Work from the decision').length,2);
 assert.equal(mergeTemplate(merged,s,p),merged);
});
