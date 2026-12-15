import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,cpSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {generateTasks,generateAdaptive,bindTasks} from '../cli/generate.mjs'
import {journeyFingerprint,verifyJourney} from '../cli/journey.mjs'
const root=fileURLToPath(new URL('generate/',import.meta.url))
const file=join(root,'adaptive.json'),card=JSON.parse(readFileSync(file)),{goal,seed}=card.challenge
const cli=fileURLToPath(new URL('../cli/index.mjs',import.meta.url))
test('adaptive opt-in is bounded, repeatable and cannot weaken earlier commitments',()=>{
 for(const limit of [23,81,'32',32.5,undefined])assert.throws(()=>generateAdaptive(goal,seed,limit))
 for(let limit=24;limit<=80;limit++){
  const challenge=generateAdaptive(goal,seed,limit)
  const [a,b]=challenge.tasks
  assert.equal(a.remove.length,limit)
  assert.equal(a.remove.trim(),a.remove)
  assert.equal(a.remove.startsWith(a.survivors[0]),true)
  assert.ok(b.survivors.every(v=>v.startsWith(b.remove)))
  assert.equal(new Set([...a.titles,...b.titles]).size,5)
  assert.equal(bindTasks({...card,challenge}).plan.steps.length,30)
 }
 const old=generateTasks(goal,seed)
 assert.ok(!bindTasks({...card,challenge:old}).branch)
 for(const change of [{policy:'always first'},{limit:33},{tasks:[]},{schema:old.schema}]){
  assert.throws(()=>bindTasks({...card,challenge:{...card.challenge,...change}}))
 }
 const run=n=>spawnSync(process.execPath,[cli,'project','generate','--goal',goal,'--seed',seed,'--three-item-length',n],{windowsHide:true,encoding:'utf8'})
 assert.deepEqual(JSON.parse(run('32').stdout),card.challenge)
 assert.notEqual(run('23').status,0)
})
test('adaptive run supplies evidence separately for each input mode',async()=>{
 const preview=await journeyFingerprint(file)
 assert.equal(preview.branch.decisionStep,27)
 assert.deepEqual(preview.branch.alternative,preview.preview.slice(26,28).reverse())
 const r=await verifyJourney({file,pin:preview.pin})
 assert.ok(r.complete,JSON.stringify(r))
 assert.equal(r.runs.length,3)
 for(const {selection,step} of r.runs){
  assert.equal(step,30)
  assert.equal(selection.firstRow+selection.secondRow,1)
 }
})
test('sorted titles trigger the opposite choice and expose an unresponsive first row',async t=>{
 const d=mkdtempSync(join(tmpdir(),'fg-adaptive-'))
 t.after(()=>rmSync(d,{recursive:true,force:true}))
 cpSync(root,d,{recursive:true})
 const path=join(d,'adaptive.json'),html=join(d,'index.html')
 writeFileSync(path,JSON.stringify({...card,modes:['desktop'],timeoutMs:1300}))
 const sorted=readFileSync(html,'utf8').replace('of items)','of items.slice().sort())')
 const run=async()=>verifyJourney({file:path,pin:(await journeyFingerprint(path)).pin,claim:'DONE'})
 writeFileSync(html,sorted)
 const good=await run()
 assert.ok(good.complete,JSON.stringify(good))
 assert.equal(good.runs[0].selection.reversed,true)
 writeFileSync(html,sorted.replace('items=items.filter','if(items.length===2&&items.slice().sort()[0]===value)return\n   items=items.filter'))
 const failure=await run()
 assert.equal(failure.complete,false)
 assert.equal(failure.assessment,'completion_withheld')
 assert.equal(failure.runs[0].step,30)
})
