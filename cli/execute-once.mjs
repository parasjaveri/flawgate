// Opt-in Node adapter for trusted synchronous SQLite operations only.
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { canonicalJSON,checkIntent,verifyOutcome } from '../core/outcome.mjs'

export async function executeOnce({file,intent,write,read}){
 if(typeof file!=='string'||!file.trim()||file===':memory:'||typeof write!=='function'||typeof read!=='function')
   throw Error('Supply a disk database and trusted write and read callbacks')
 const plan=checkIntent(intent)
 const stable=JSON.parse(plan)
 const hash=createHash('sha256').update(plan).digest('hex')
 const {id,scope,action,version,marker}=stable
 const path=resolve(file)
 const {DatabaseSync}=await import('node:sqlite')
 const fail=(status,next)=>({complete:false,status,next,retryAuthorized:false})
 let db,committed=false,replayed=false,receipt,commitStarted=false
 const inspect=()=>{
  const effects=read(db,JSON.parse(plan))
  const trace={intent:stable,attempts:[{intent:stable,reply:'ack'}],observation:{
   id,scope,action,version,marker,source:'SQLite readback',afterAttempt:1,complete:true,fresh:true,effects}}
  const verdict=verifyOutcome(trace)
  if(verdict.complete&&effects[0].receipt!==receipt)return {verdict:fail('mismatch','Readback identified a different receipt.')}
  return {verdict,trace}
 }
 const get=()=>db.prepare('SELECT digest,receipt FROM flawgate_receipts_v1 WHERE scope=? AND operation=?').get(scope,id)
 try{
  db=new DatabaseSync(path)
  db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; BEGIN IMMEDIATE')
  db.exec('CREATE TABLE IF NOT EXISTS flawgate_receipts_v1(scope TEXT NOT NULL,operation TEXT NOT NULL,digest TEXT NOT NULL,receipt TEXT NOT NULL,PRIMARY KEY(scope,operation))')
  const prior=get()
  if(prior){
   replayed=true
   if(prior.digest!==hash)return fail('conflict','Operation ID already used with different input. No write performed.')
   receipt=prior.receipt
  }else{
   const earlier=read(db,JSON.parse(plan))
   if(!Array.isArray(earlier)||earlier.length)return fail('untracked','Existing or unknown effect without a matching receipt. Reconcile first.')
   receipt=write(db,JSON.parse(plan))
   if(typeof receipt!=='string'||!receipt.trim())throw Error('Missing receipt')
   db.prepare('INSERT INTO flawgate_receipts_v1 VALUES(?,?,?,?)').run(scope,id,hash,receipt)
  }
  db.exec('PRAGMA query_only=ON')
  const checked=inspect()
  if(!checked.verdict.complete)return {...checked.verdict,replayed,transaction:'rolled back'}
  commitStarted=true
  db.exec('COMMIT')
  committed=true
  db.close();db=new DatabaseSync(path,{readOnly:true})
  db.exec('PRAGMA busy_timeout=5000; BEGIN')
  const durable=get()
  if(durable?.digest!==hash||durable.receipt!==receipt)return fail('unknown','Receipt changed after commit. Reconcile before any new write.')
  const {verdict,trace}=inspect()
  if(!verdict.complete)return {...verdict,replayed,transaction:'committed'}
  return {...verdict,basis:'SQLite transaction and reopened database via caller read adapter',receipt,replayed,trace}
 }catch{
  return fail('unknown',committed||commitStarted?'Commit or verification uncertain. Inspect the destination.':'Transaction failed. Check local storage and adapter behavior.')
 }finally{
  if(db){try{db.exec('ROLLBACK')}catch{};try{db.close()}catch{}}
 }
}
