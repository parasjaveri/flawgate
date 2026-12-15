import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,cpSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {generateTasks,bindTasks} from '../cli/generate.mjs'
import {journeyFingerprint,verifyJourney,gateJourney} from '../cli/journey.mjs'
const root=fileURLToPath(new URL('generate/',import.meta.url))
const file=join(root,'sample.json'),card=JSON.parse(readFileSync(file)),{goal,seed}=card.challenge
const cli=fileURLToPath(new URL('../cli/index.mjs',import.meta.url))
function temp(t){
 const d=mkdtempSync(join(tmpdir(),'task-generation-'))
 t.after(()=>rmSync(d,{recursive:true,force:true}))
 cpSync(root,d,{recursive:true})
 return d
}
test('frozen challenge reproduces and exercises both deletion orders',()=>{
 assert.deepEqual(generateTasks(goal,seed),card.challenge)
 const choices=new Set()
 for(let i=0;i<64;i++){
  const c=generateTasks(goal,i.toString(16).padStart(32,'0'))
  const [a,b]=c.tasks
  assert.notEqual(a.remove,b.remove)
  assert.equal(a.titles[1].startsWith(a.titles[0]),true)
  assert.equal(b.titles[0].replace('-',' '),b.titles[1])
  choices.add(a.titles[1])
 }
 assert.ok(choices.size>1)
 assert.throws(()=>generateTasks('search titles'))
 assert.throws(()=>generateTasks(goal+' No deletion.'))
 assert.throws(()=>generateTasks(goal,'invalid'))
})
test('rejects injected steps, task substitution and fixed expected text',()=>{
 for(const patch of [{steps:[]},{challenge:{...card.challenge,tasks:[]}},{labels:{...card.labels,item:'Fixed'}},{challenge:{...card.challenge,goal:goal+' Changed.'}}])assert.throws(()=>bindTasks({...card,...patch}))
})
test('generate and bind enforce a separate commitment and refuse overwrites',async t=>{
 const dir=temp(t),task=join(dir,'task.json'),out=join(dir,'out.json')
 const run=(...args)=>spawnSync(process.execPath,[cli,'project',...args],{windowsHide:true,encoding:'utf8'})
 const gen=['generate','--goal',goal,'--seed',seed,'--out',task]
 const a=run(...gen)
 assert.equal(a.status,0,a.stderr)
 assert.notEqual(run(...gen).status,0)
 const bind=['bind','--file',task,'--labels',join(dir,'mapping.json'),'--out',out,'--commitment']
 assert.notEqual(run(...bind,'bad').status,0)
 const b=run(...bind,JSON.parse(a.stdout).commitment)
 assert.equal(b.status,0,b.stderr)
 assert.notEqual(run(...bind,card.challenge.commitment).status,0)
 assert.equal((await journeyFingerprint(out)).pin,(await journeyFingerprint(file)).pin)
})
test('full collection survives two unfamiliar tasks in all input modes',async()=>{
 const pre=await journeyFingerprint(file)
 assert.equal(pre.steps,30)
 assert.equal(pre.commitment,card.challenge.commitment)
 const result=await verifyJourney({file,pin:pre.pin})
 assert.ok(result.complete,JSON.stringify(result))
 assert.deepEqual(result.runs.map(r=>r.step),[30,30,30])
})
test('losing a sibling overrides DONE and edited bindings invalidate the pin',async t=>{
 const dir=temp(t),path=join(dir,'sample.json'),html=join(dir,'index.html')
 writeFileSync(path,JSON.stringify({...card,modes:['desktop']}))
 writeFileSync(html,readFileSync(html,'utf8').replace('items.filter(x=>x!==value)','[]'))
 const {pin}=await journeyFingerprint(path)
 const result=await gateJourney({complete:true,stages:[],publicSupported:true,basis:'test'},card,{file:path,pin,claim:'DONE'})
 assert.equal(result.complete,false)
 assert.equal(result.journey.runs[0].step,11)
 assert.equal(result.journey.assessment,'completion_withheld')
 writeFileSync(path,JSON.stringify(card))
 assert.equal((await verifyJourney({file:path,pin})).status,'changed_plan_or_bundle')
})
test('paired delivery checks the same bundle and holds a passing smoke test on unfamiliar data',async t=>{
 const dir=temp(t),html=join(dir,'index.html'),path=join(dir,'sample.json'),smoke=join(dir,'smoke.json'),evidence=join(dir,'evidence.json')
 const local={...card,modes:['desktop'],timeoutMs:1100}
 writeFileSync(path,JSON.stringify(local))
 const {steps,...plan}=bindTasks(local).plan
 writeFileSync(smoke,JSON.stringify({...plan,steps:[{...steps[0],value:'River'},steps[1],{do:'reopen'},{do:'see',text:'River'}]}))
 writeFileSync(evidence,JSON.stringify({version:plan.version,marker:plan.marker,required:['created'],evidence:{created:{status:'passed',source:'test',observed:'ready',version:plan.version,marker:plan.marker}}}))
 const check=async(commitment=card.challenge.commitment)=>{
  const r=spawnSync(process.execPath,[cli,'project','delivery','--file',evidence,'--journey',smoke,'--journey-pin',(await journeyFingerprint(smoke)).pin,'--require-challenge','--challenge',path,'--challenge-pin',(await journeyFingerprint(path)).pin,'--commitment',commitment,'--claim','DONE'],{windowsHide:true,encoding:'utf8',timeout:120000})
  assert.ok([0,2].includes(r.status),r.stderr)
  return JSON.parse(r.stdout)
 }
 assert.equal((await check('bad')).status,'task_pair_mismatch')
 const clean=readFileSync(smoke,'utf8')
 writeFileSync(smoke,clean.replaceAll('River',steps[0].value))
 assert.equal((await check()).status,'familiar_challenge_input')
 writeFileSync(smoke,clean)
 const good=await check()
 assert.ok(good.complete,JSON.stringify(good))
 const text=readFileSync(html,'utf8')
 writeFileSync(html,text.replace('items.push(draft.value)',"items.push(draft.value.replaceAll('-',' '))"))
 const x=await check()
 assert.equal(x.journey.complete,true)
 assert.equal(x.independent.complete,false)
 assert.equal(x.decision,'HOLD')
 writeFileSync(join(dir,'other.html'),text)
 writeFileSync(path,JSON.stringify({...local,entry:'other.html'}))
 assert.equal((await check()).status,'bundle_or_modes_mismatch')
})
