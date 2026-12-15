import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,cpSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {discoverTasks,compileTask} from '../cli/discovery.mjs'
import {journeyFingerprint,verifyJourney,gateJourney} from '../cli/journey.mjs'
const folder=fileURLToPath(new URL('journey/',import.meta.url))
const file=join(folder,'card.json'),card=JSON.parse(readFileSync(file))
test('goal cues are advisory and scope gaps remain open',()=>{
 const x=discoverTasks('Search for trends and retry after a lost reply')
 assert.deepEqual(x.extra,['retry','search'])
 assert.equal(x.executed,false)
 assert.equal(x.candidate,null)
 for(const goal of ['Search',card.goal+' Preserve unrelated records.','Never '+card.goal]){
  assert.throws(()=>compileTask({...card,goal}))
 }
})
test('no injected steps, fixed identity or ambiguous values',()=>{
 for(const patch of [{steps:[]},{values:['Lei','LEI']},{values:['Ana','Anax']},{labels:{...card.labels,detail:'Mira'}}])
  assert.throws(()=>compileTask({...card,...patch}))
 const {preview,steps}=compileTask(card).plan
 assert.equal(steps.length,26)
 assert.ok(steps[20].text.includes('Lea'))
})
test('two corrected reservations survive return and cancellation in three modes',async()=>{
 const {pin}=await journeyFingerprint(file)
 const x=await verifyJourney({file,pin})
 assert.equal(x.complete,true,JSON.stringify(x))
 assert.deepEqual(x.runs.map(r=>r.step),[26,26,26])
})
test('fixed guest passes first cycle but blocks delivery on second, goal edits invalidate approval',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'discovery-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 cpSync(folder,dir,{recursive:true})
 const html=join(dir,'index.html'),file=join(dir,'card.json')
 writeFileSync(html,readFileSync(html,'utf8').replace("row.guest+' · Cedar · 10:30'","'Mira · Cedar · 10:30'"))
 const local={...card,modes:['desktop']}
 writeFileSync(file,JSON.stringify(local))
 const {pin}=await journeyFingerprint(file)
 const r=await gateJourney({complete:true,stages:[],publicSupported:true,basis:'fixture'},local,{file,pin,claim:'DONE'})
 assert.equal(r.complete,false)
 assert.equal(r.journey.runs[0].step,21)
 assert.equal(r.journey.assessment,'completion_withheld')
 writeFileSync(file,JSON.stringify({...local,goal:card.goal+' Please.'}))
 assert.equal((await verifyJourney({file,pin})).status,'changed_plan_or_bundle')
})
