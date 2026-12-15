import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,cpSync,rmSync,appendFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {journeyFingerprint,verifyJourney} from '../cli/journey.mjs'
import {assessDelivery} from '../core/index.mjs'
const folder=fileURLToPath(new URL('journey/',import.meta.url))
const cli=fileURLToPath(new URL('../cli/index.mjs',import.meta.url))
const file=join(folder,'plan.json')
const delivery={version:'1',marker:'room-1',required:['created'],evidence:{created:{status:'passed',source:'test',observed:'ready',version:'1',marker:'room-1'}}}
function scratch(t){
 const d=mkdtempSync(join(tmpdir(),'fg-journey-'))
 t.after(()=>rmSync(d,{recursive:true,force:true}))
 cpSync(folder,d,{recursive:true});return d
}
function run(...args){
 const r=spawnSync(process.execPath,[cli,'project',...args],{windowsHide:true,encoding:'utf8',timeout:135000})
 assert.ok([0,2].includes(r.status),r.stderr)
 const v=JSON.parse(r.stdout)
 if('complete'in v)assert.equal(v.complete,r.status===0)
 return v
}
test('a complete flow reaches a stable post-cancellation result in three modes',async()=>{
 const {pin}=run('journey','--file',file,'--fingerprint')
 const x=run('journey','--file',file,'--journey-pin',pin)
 assert.equal(x.complete,true,JSON.stringify(x))
 assert.deepEqual(x.runs.map(v=>v.step),[12,12,12])
})
test('delivery is held on a mobile-only failure even with a success claim',async t=>{
 const d=scratch(t),input=join(d,'claim.json'),plan=join(d,'blocked.json')
 writeFileSync(input,JSON.stringify(delivery))
 const {pin}=await journeyFingerprint(plan)
 const v=run('delivery','--file',input,'--journey',plan,'--journey-pin',pin,'--claim','DONE')
 assert.equal(v.complete,false);assert.equal(v.journey.assessment,'completion_withheld')
 assert.deepEqual(v.journey.runs.map(r=>r.status),['passed','blocked_by_overlay','passed'])
 assert.equal(run('delivery','--file',input,'--require-journey').complete,false)
 assert.equal(assessDelivery({...delivery,requireJourney:true}).complete,false)
})
test('bundle drift, missing pin and revision mismatch prevent execution',async t=>{
 const d=scratch(t),plan=join(d,'plan.json')
 const {pin}=await journeyFingerprint(plan)
 assert.equal((await verifyJourney({file:plan,pin,marker:'old'})).status,'release_mismatch')
 assert.equal((await verifyJourney({file:plan})).complete,false)
 appendFileSync(join(d,'index.html'),'<!-- edited -->')
 assert.equal((await verifyJourney({file:plan,pin})).status,'changed_plan_or_bundle')
})
test('an empty goal, executable step or undeclared asset fails plan validation',async t=>{
 const d=scratch(t),p=join(d,'plan.json'),raw=JSON.parse(readFileSync(p))
 for(const plan of [{...raw,steps:[]},{...raw,steps:[...raw.steps,{do:'script'}]},{...raw,assets:['../other.js']},{...raw,steps:[{do:'activate',name:'x',role:'button',only:['touch']},{do:'see',text:'ok'}]}]){
  writeFileSync(p,JSON.stringify(plan))
  await assert.rejects(journeyFingerprint(p))
 }
})

