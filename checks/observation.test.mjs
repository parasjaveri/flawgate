import test from 'node:test'
import assert from 'node:assert/strict'
import {writeFileSync,readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {DatabaseSync} from 'node:sqlite'
import {captureObservation,observeOutcome,observeDelivery} from '../cli/observe.mjs'
import {outcomeExample,assessDelivery} from '../core/index.mjs'
const save=(p,x)=>writeFileSync(p,JSON.stringify(x))
const old={id:'n1',text:'old'}
function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'fg-observe-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const file=join(dir,'plan.json'),manifest=join(dir,'capture.json'),store=join(dir,'notes.json')
 const intent=outcomeExample().intent
 const plan={intent,targets:[{kind:'json',file:'notes.json',key:'id'}],delayMs:55}
 save(file,plan);save(store,[old])
 return {plan,file,manifest,store,value:intent.expected,async capture(){
  save(file,plan);const {pin}=await captureObservation({file,out:manifest})
  return {manifest,pin}
 }}
}
const cli=fileURLToPath(new URL('../cli/index.mjs',import.meta.url))
function run(...args){
 const r=spawnSync(process.execPath,[cli,'project',...args],{windowsHide:true,encoding:'utf8',timeout:10000})
 assert.ok([0,2].includes(r.status),r.stderr)
 const v=JSON.parse(r.stdout)
 if('complete' in v)assert.equal(v.complete,r.status===0)
 return v
}
test('writer cannot supply observation evidence to bypass the local reader',t=>{
 const f=fixture(t)
 const {pin}=run('capture','--file',f.file,'--out',f.manifest)
 const claim=fileURLToPath(new URL('example-delivery.json',import.meta.url))
 const args=['delivery','--require-observation','--file',claim]
 assert.equal(run(...args).complete,false)
 const verify=()=>run(...args,'--observe',f.manifest,'--pin',pin)
 assert.equal(verify().observation.status,'missing')
 save(f.store,[old,f.value])
 assert.equal(verify().complete,true)
 assert.equal(run('observe','--file',f.manifest,'--pin',pin,'--claim','FAILED').assessment,'effect_found')
 save(f.store,[old,f.value,f.value])
 assert.equal(verify().observation.status,'duplicate')
 assert.equal(assessDelivery(JSON.parse(readFileSync(claim)),{requireObservation:true}).complete,false)
})
test('target or pin substitution fails closed',async t=>{
 const f=fixture(t),spec=await f.capture()
 assert.equal((await observeOutcome({...spec,pin:'a'.repeat(64)})).complete,false)
 const doc=JSON.parse(readFileSync(f.manifest));doc.plan.targets[0].file=f.file;save(f.manifest,doc)
 assert.equal((await observeOutcome(spec)).status,'invalid_capture')
})
test('prior matching record cannot be presented as a new append',async t=>{
 const f=fixture(t);save(f.store,[old,f.value]);await assert.rejects(f.capture())
})
test('replacement preserves position and nested sibling fields in the array',async t=>{
 const f=fixture(t);f.plan.intent.action='replace';f.plan.targets[0].path=['notes']
 save(f.store,{notes:[old,{...f.value,text:'prior'}]})
 const spec=await f.capture()
 save(f.store,{notes:[f.value,old]})
 assert.equal((await observeOutcome(spec)).status,'wrong_position')
 save(f.store,{notes:[old,f.value]})
 assert.equal((await observeOutcome(spec)).complete,true)
})
test('duplicate JSON keys, unsafe precision and malformed data never certify a write',async t=>{
 const f=fixture(t),spec=await f.capture()
 for(const s of ['{"id":"n41","text":"wrong","text":"Blue","pinned":false}','{"id":"n41","text":"Blue","pinned":false,"extra":9007199254740993}','{']){
  writeFileSync(f.store,'['+JSON.stringify(old)+','+s+']')
  assert.equal((await observeOutcome(spec)).status,'unavailable')
 }
})
test('a correct first read cannot mask a later reversal',async t=>{
 const f=fixture(t),spec=await f.capture();save(f.store,[old,f.value])
 const result=await observeOutcome({...spec,claim:'DONE',onSample:i=>{if(!i)save(f.store,[old])}})
 assert.equal(result.status,'unstable');assert.equal(result.decision,'HOLD')
 assert.deepEqual(result.samples.map(x=>x.checks[0].status),['matched','missing'])
})
test('SQLite reads committed effects through fresh connections, including duplicate rows',async t=>{
 const f=fixture(t),path=f.store+'.db'
 const db=new DatabaseSync(path)
 t.after(()=>{try{db.close()}catch{}})
 db.exec('CREATE TABLE notes(owner TEXT,operation TEXT,body TEXT)')
 f.plan.targets=[{kind:'sqlite',file:'notes.json.db',table:'notes',key:'id',jsonColumn:'body',bindings:{owner:'scope',operation:'id'}}]
 const spec=await f.capture()
 const insert=()=>db.prepare('INSERT INTO notes VALUES(?,?,?)').run(f.plan.intent.scope,f.plan.intent.id,JSON.stringify(f.value))
 db.exec('BEGIN');insert()
 assert.equal((await observeOutcome(spec)).status,'missing')
 db.exec('COMMIT')
 assert.equal((await observeOutcome(spec)).complete,true)
 insert();assert.equal((await observeOutcome(spec)).status,'duplicate');db.close()
})
test('independent outcome does not excuse a failed release stage',async t=>{
 const f=fixture(t),spec=await f.capture()
 save(f.store,[old,f.value])
 const v=await observeDelivery({version:'1',marker:'example-a',required:['created'],outcome:outcomeExample()},spec)
 assert.equal(v.observation.complete,true);assert.equal(v.decision,'HOLD')
})
test('a corrupted secondary destination blocks completion',async t=>{
 const f=fixture(t),other=f.store+'.other'
 save(other,[old])
 f.plan.targets.push({...f.plan.targets[0],file:other})
 const spec=await f.capture();save(f.store,[old,f.value]);save(other,[{...old,text:'changed'},f.value])
 assert.equal((await observeOutcome(spec)).status,'collateral_change')
})

test('matching reads cannot mask a commit followed by a restoration in WAL mode',async t=>{
 const f=fixture(t),path=f.store+'.sqlite'
 const db=new DatabaseSync(path)
 try{
  db.exec('PRAGMA journal_mode=WAL; CREATE TABLE notes(body TEXT)')
  f.plan.targets=[{kind:'sqlite',file:path,key:'id',table:'notes',jsonColumn:'body'}]
  const spec=await f.capture()
  const insert=()=>db.prepare('INSERT INTO notes VALUES(?)').run(JSON.stringify(f.value))
  insert()
  const v=await observeOutcome({...spec,onSample:i=>{if(!i){db.exec('DELETE FROM notes');insert()}}})
  assert.deepEqual(v.samples.map(x=>x.checks[0].status),['matched','matched'])
  assert.equal(v.status,'activity_detected')
  assert.equal(v.complete,false)
 }finally{db.close()}
})
test('separately pinned snapshots-only mode skips activity but still checks both samples',async t=>{
 const f=fixture(t);f.plan.allowActivity=true
 const spec=await f.capture();save(f.store,[old,f.value])
 const v=await observeOutcome({...spec,onSample:()=>save(f.store,[old,f.value])})
 assert.equal(v.quietRequired,false)
 assert.equal(v.complete,true)
})
