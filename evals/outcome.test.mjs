import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveRequirements as derive, verifyRequirements as verify, preserve, assessDelivery, runUniversalKernel } from '../core/index.mjs';
import { prepare, inspect } from '../cli/inspect.mjs';
import { readFile } from 'node:fs/promises';

const request='Let a first-time buyer find a product by sample and test and request a quote on mobile and desktop.';
const target={artifact:'preview',revision:'r2'};
const observation=(surface,journey)=>({...target,surface,source:'local preview',journey});
const trial={fromNeed:true,matched:true,selected:true,carried:{product:true,sample:true,test:true}};
const check=(requirements,rows)=>verify(requirements,rows,target);
const rows=()=>['mobile','desktop'].map(surface=>observation(surface,structuredClone(trial)));

test('a buyer needs a useful search result, a usable selection and the details in the form',()=>{
  const rules=derive(request);
  assert.deepEqual(rules.map(r=>r.id),['journey']);
  assert.equal(check(rules,rows()).complete,true);
  for (const defect of [j=>j.fromNeed=false,j=>j.matched=false,j=>j.selected=false,
    j=>j.carried.product=false,j=>j.carried.test=false,j=>j.carried.sample=false]){
    const sample=rows();
    defect(sample[0].journey);
    sample[0].visibleRoutes=Array.from({length:24},(_,i)=>'/item/'+i);
    assert.equal(check(rules,sample).decision,'repair');
  }
  assert.equal(check(rules,rows().slice(1)).decision,'escalate');
  const unknown=rows();delete unknown[1].journey.carried;
  assert.equal(check(rules,unknown).decision,'escalate');
  for (const prompt of ['Quote a famous line from a play.', 'Write a friendly reminder for a customer.', 'Explain what a quote form is.'])
    assert.deepEqual(derive(prompt),[]);
});

test('a prepared form cannot prove receipt and a local simulation cannot certify delivery',()=>{
  const rules=derive(request+' Verify that sales receives the enquiry.');
  const sample=rows();
  assert.equal(check(rules,sample).decision,'escalate');
  for(const row of sample)row.journey.receipt={source:'controlled inbox',received:true,matched:true};
  assert.equal(check(rules,sample).complete,true);
  sample[0].journey.simulated=true;
  assert.equal(check(rules,sample).complete,false);
  delete sample[0].journey.simulated;
  sample[0].journey.receipt.simulated=true;
  assert.equal(check(rules,sample).decision,'escalate');
  delete sample[0].journey.receipt.simulated;
  sample[0].journey.receipt.matched=false;
  assert.equal(check(rules,sample).decision,'repair');
});

test('a journey inspection needs no gallery, keeps private values out of the answer and rejects weak plans',async()=>{
  const raw={...target,url:'http://127.0.0.1:8031/',journey:{query:'blue ceramic',search:'#search',choice:'#choice',form:'#form',
    fields:{product:{name:'sku',value:'sample-id'},sample:{name:'material',value:'clay'},test:{name:'purpose',value:'water'}}}};
  const rules=derive(request);
  const job=prepare(raw,rules,'.');
  const result=await inspect(job,rows);
  assert.equal(result.complete,true);
  assert.doesNotMatch(JSON.stringify(result),/sample-id|ceramic/);
  for(const patch of [{query:''},{query:'sample-id'}, {fields:{}},{fields:{product:raw.journey.fields.product}},{choice:'text=pick >> button'}])
    assert.throws(()=>prepare({...raw,journey:{...raw.journey,...patch}},rules,'.'));
  assert.throws(()=>prepare({...raw,journey:undefined},rules,'.'));
});

test('stale, duplicated and missing pages prevent a mixed deployment being declared public',()=>{
  const ok={version:'2',marker:'build2',observed:'seen',source:'browser',anonymous:true,status:'passed'};
  const spec={...ok,publicTargets:['/','/search','/order'],evidence:{}};
  for(const {stage} of assessDelivery(spec).stages)spec.evidence[stage]={...ok};
  const page=spec.evidence.public;
  assert.equal(assessDelivery(spec).publicSupported,false);
  page.targets=spec.publicTargets.map(target=>({...ok,target}));
  assert.equal(assessDelivery(spec).publicSupported,true);
  for(const diff of [{version:'1'},{marker:'old'},{stale:true},{timedOut:true},{anonymous:false},{source:''},{observed:''},{status:'failed'},{target:'/search'}]){
    const copy=structuredClone(spec);Object.assign(copy.evidence.public.targets[2],diff);
    const out=assessDelivery(copy);
    assert.equal(out.publicSupported,false);
    assert.equal(out.lastSupported,'installed');
    assert.ok(out.stages.at(-1).targets.some(t=>t.target==='/order' && t.status!=='supported'));
  }
  const unspecified=structuredClone(spec);
  delete unspecified.publicTargets;
  assert.equal(assessDelivery(unspecified).publicSupported,false);
  spec.evidence.rendered.stale=true;
  assert.equal(assessDelivery(spec).complete,false);
  assert.throws(()=>assessDelivery({...spec,publicTargets:['/','/']}));
});

test('requested artwork variants require distinct original marks and placement evidence',()=>{
  const rules=derive('Keep both approved logos in place on mobile and desktop.',{logoHashes:['one','two']});
  const exports=rows().map(r=>({...r,logoHashes:['one','two'],placementVerified:true}));
  assert.equal(check(rules,exports).complete,true);
  exports[0].logoHashes=['one','one'];
  assert.equal(check(rules,exports).decision,'repair');
  exports[0].logoHashes=['one','two']; delete exports[0].placementVerified;
  assert.equal(check(rules,exports).decision,'escalate');
  assert.equal(check(derive('Use both approved logos.',{logoHash:'one'}),[{...exports[1],surface:'delivery',logoHash:'one'}]).complete,false);
});

test('a numeric resolution cannot be verified from a label, mismatched unit or unsupported source',()=>{
  const rules=derive('Preserve the measurement resolution of 0.01 mm.');
  const item={...observation('delivery'),quantity:'resolution',value:0.01,unit:'mm',technicalSource:'approved data sheet'};
  assert.equal(check(rules,[item]).complete,true);
  for (const change of [{value:1},{unit:'µm'},{quantity:'accuracy'}]) assert.equal(check(rules,[{...item,...change}]).decision,'repair');
  assert.equal(check(rules,[{...item,technicalSource:''}]).decision,'escalate');
});

test('a later exclusion cannot erase an earlier requirement or certify the omitted clause',()=>{
  const text='Keep all four original photos together immediately after the hero. Do not change the footer.';
  const items=['a','b','c','d'];
  const history=[{project:'p',scope:'page',source:'turn 1',id:'site',text,baseline:{items}}];
  const rules=preserve(history,'p','page').requirements;
  assert.deepEqual(rules.map(r=>r.id),['gallery','manual']);
  const observed={...observation('delivery'),visibleOrder:['hero','gallery'],gallery:{items,groups:1}};
  assert.equal(check(rules,[observed]).decision,'escalate');
  observed.manual={'turn 1':true};assert.equal(check(rules,[observed]).complete,true);
  observed.visibleOrder=['hero','ticker','gallery'];
  assert.equal(check(rules,[observed]).decision,'repair');
  assert.equal(derive('Do not keep the gallery directly below the hero.').length,0);
});

test('Foresight retains the five field checks and distinguishes setup from first use',async()=>{
  const source=await readFile('skills/flawgate-foresight/SKILL.md','utf8');
  for (const text of [/newcomer/i,/receipt|receives/i,/older|stale/i,/alternative explanation/i,/silent failure/i,/setup/i,/first action/i,/visible result/i,/authorization/i])assert.match(source,text);
  assert.match(source,/picker/i);
  assert.ok(source.split(/\s+/).length<350);
  assert.equal(runUniversalKernel('Spell blueberry.').projectReview,undefined);
});