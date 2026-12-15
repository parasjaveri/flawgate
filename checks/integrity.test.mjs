import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {assessDelivery,verifyOutcome,outcomeExample} from '../core/index.mjs'
import {executeOnce} from '../cli/execute-once.mjs'
import {handleMcpMessage} from '../mcp/protocol.mjs'
const cli=fileURLToPath(new URL('../cli/index.mjs',import.meta.url))
const run=(...args)=>promisify(execFile)(process.execPath,[cli,'project',...args],{windowsHide:true,timeout:20000})
function temp(t){const p=mkdtempSync(join(tmpdir(),'fg-check-'));t.after(()=>rmSync(p,{recursive:true,force:true}));return join(p,'record')}
test('pure evidence gate fails closed',()=>{
 for(const change of [
  r=>r.effects.push(r.effects[0]),r=>r.effects.splice(0),r=>r.scope='other',
  r=>delete r.effects[0].value.pinned,r=>r.afterAttempt=0,r=>r.fresh=false,
  r=>r.effects[0].value.id='other',r=>r.effects[0].value.extra=0,r=>r.effects[0].receipt='',
  r=>r.timedOut=true,r=>r.complete=false]){
  const x=outcomeExample();change(x.observation);assert.equal(verifyOutcome(x).complete,false)
 }
 const x=outcomeExample()
 assert.equal(verifyOutcome(x).complete,true)
 assert.equal(verifyOutcome(x).retryAuthorized,false)
 const d={required:['created'],version:'1',marker:'example-a',evidence:{created:{status:'passed',version:'1',marker:'example-a',observed:'ok',source:'test'}}}
 assert.equal(assessDelivery(d).complete,true)
 assert.equal(assessDelivery({...d,requireOutcome:true}).complete,false)
 assert.equal(assessDelivery({...d,outcome:x}).complete,true)
})
test('MCP tool and CLI agree on failed observations',async t=>{
 const file=temp(t),o=outcomeExample();o.observation.effects=[]
 writeFileSync(file,JSON.stringify(o))
 const m=handleMcpMessage({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'verify_outcome',arguments:o}})
 assert.equal(m.result.structuredContent.status,'missing')
 await assert.rejects(run('outcome','--file',file),e=>e.code===2&&JSON.parse(e.stdout).status==='missing')
 const {stdout}=await run('outcome','--example')
 assert.equal(verifyOutcome(JSON.parse(stdout)).complete,true)
})
test('parallel processes preserve distinct edits and replay the same intent once',async t=>{
 const file=temp(t),send=i=>run('remember','Keep note '+i,'--record',file,'--project','demo','--scope','main','--id','note'+i,'--kind','software','--audience','team','--operation-id','op'+i)
 const read=()=>JSON.parse(readFileSync(file))
 const results=await Promise.all([1,2,3,1,2,3,1,1,4,5,6,7].map(send))
 assert.equal(results.filter(x=>JSON.parse(x.stdout).replayed).length,5)
 assert.deepEqual(read().entries.map(e=>e.id).sort(),Array.from({length:7},(_,i)=>'note'+(i+1)))
 assert.equal(read().scopes.main.corrections.length,7)
 assert.equal(existsSync(file+'.flawgate-lock'),false)
})
test('legacy record, rejected reuse, forgotten intent, dry-run and invalid record',async t=>{
 const file=temp(t),opts=['--project','demo','--scope','main','--record',file,'--id','note']
 const send=(s,...extra)=>run('remember',s,...opts,'--kind','software',...extra)
 await send('Keep Blue','--dry-run');assert.equal(existsSync(file),false)
 await send('Keep Blue')
 await send('Keep Red','--operation-id','123')
 await assert.rejects(send('Keep Green','--operation-id','123'))
 await run('forget',...opts)
 await assert.rejects(send('Keep Red','--operation-id','123'))
 assert.equal(JSON.parse(readFileSync(file)).entries.length,0)
 writeFileSync(file,'null')
 await assert.rejects(send('Keep Blue'));assert.equal(readFileSync(file,'utf8'),'null')
})
async function notes(t){
 const {DatabaseSync}=await import('node:sqlite')
 const file=temp(t),db=new DatabaseSync(file)
 db.exec('CREATE TABLE notes(seq INTEGER PRIMARY KEY, op TEXT, payload TEXT)')
 db.close()
 const query=sql=>{const db=new DatabaseSync(file);try{return db.prepare(sql).all()}finally{db.close()}}
 const write=(db,x)=>String(db.prepare('INSERT INTO notes(op,payload) VALUES (?,?)').run(x.id,JSON.stringify(x.expected)).lastInsertRowid)
 const read=(db,x)=>db.prepare('SELECT seq,payload FROM notes WHERE op=?').all(x.id).map(r=>({receipt:String(r.seq),value:JSON.parse(r.payload)}))
 return {file,intent:outcomeExample().intent,write,read,query}
}
test('SQLite retry, drift and changed request',async t=>{
 const a=await notes(t)
 const first=await executeOnce(a)
 assert.equal(first.complete,true,JSON.stringify(first))
 assert.equal(verifyOutcome(first.trace).complete,true)
 const retry=await executeOnce(a)
 assert.equal(retry.replayed,true);assert.equal(retry.receipt,first.receipt)
 assert.equal(a.query('SELECT * FROM notes').length,1)
 assert.equal((await executeOnce({...a,intent:{...a.intent,request:'changed'}})).status,'conflict')
 a.query("UPDATE notes SET payload='{}'")
 assert.equal((await executeOnce(a)).status,'mismatch')
 assert.equal(a.query('SELECT * FROM notes').length,1)
})
test('rollback on failed, wrong and duplicate mutations',async t=>{
 const a=await notes(t)
 for(const write of [(d,x)=>{a.write(d,x);throw Error()},(d,x)=>a.write(d,{...x,expected:{wrong:true}}),(d,x)=>{a.write(d,x);return a.write(d,x)}]){
  const result=await executeOnce({...a,write})
  assert.equal(result.complete,false)
  assert.equal(a.query('SELECT * FROM notes').length,0)
 }
 assert.equal((await executeOnce(a)).complete,true)
})
test('no blind repair when receipts disappear or post-commit reads fail',async t=>{
 const a=await notes(t)
 let calls=0
 const result=await executeOnce({...a,read:(db,x)=>{if(++calls===3)throw Error('unavailable');return a.read(db,x)}})
 assert.equal(result.complete,false)
 assert.equal(a.query('SELECT * FROM notes').length,1)
 assert.equal((await executeOnce(a)).replayed,true)
 a.query('DELETE FROM flawgate_receipts_v1')
 assert.equal((await executeOnce(a)).status,'untracked')
 assert.equal(a.query('SELECT * FROM notes').length,1)
})
test('independent policy blocks altered intent and omitted evidence even with reported success',async t=>{
 const file=temp(t),intent=file+'.intent'
 const o=outcomeExample()
 const d={required:['created'],version:'1',marker:'example-a',evidence:{created:{status:'passed',version:'1',marker:'example-a',observed:'ok',source:'test'}}}
 writeFileSync(intent,JSON.stringify(o.intent))
 writeFileSync(file,JSON.stringify({...d,requireOutcome:false}))
 const blocked=(...flags)=>assert.rejects(run('delivery','--file',file,...flags),e=>e.code===2&&!JSON.parse(e.stdout).complete)
 await blocked('--require-outcome')
 writeFileSync(file,JSON.stringify({...d,outcome:o}))
 assert.equal(JSON.parse((await run('delivery','--file',file,'--intent',intent)).stdout).complete,true)
 await blocked('--require-outcome','--scope','other')
 o.intent.expected.text=o.attempts[0].intent.expected.text=o.observation.effects[0].value.text='substituted'
 writeFileSync(file,JSON.stringify({...d,outcome:o}))
 await blocked('--intent',intent)
})
test('identical audience is preserved once without explicit token',async t=>{
 const file=temp(t)
 for(let i=0;i<2;i++)await run('remember','Keep Blue','--record',file,'--project','demo','--scope','home','--kind','software','--id','title','--audience','beginners')
 assert.equal(JSON.parse(readFileSync(file)).entries.length,1)
})
