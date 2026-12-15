// Trusted local observer. No destination is selected by the submitted completion claim.
import {createHash} from 'node:crypto'
import {lstat,open,realpath,readFile} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {checkIntent,canonicalJSON} from '../core/outcome.mjs'
import {assessDelivery} from '../core/project.mjs'
const hash=s=>createHash('sha256').update(s).digest('hex')
const fingerprint=x=>hash(canonicalJSON(x))
const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const requireValid=(ok,message='Invalid observation plan.')=>{if(!ok)throw Error(message)}
const validKeys=(x,keys)=>isObject(x)&&Object.keys(x).every(k=>keys.includes(k))
const identifier=x=>typeof x==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,62}$/.test(x)
const token=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)
const fail=(status,next)=>({complete:false,status,next,retryAuthorized:false})
const limit=8*1024*1024

// JSON.parse silently accepts duplicate keys and rounded numbers. Reject both.
function parse(s){
 const v=JSON.parse(s),stack=[]
 for(const m of s.matchAll(/"(?:\\.|[^"\\])*"|[{}\[\]]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g)){
  const t=m[0]
  if(t==='{'||t==='['){stack.push(new Set());requireValid(stack.length<=32)}
  else if(t==='}'||t===']')stack.pop()
  else if(t[0]==='"'){
   let offset=m.index+t.length
   while(offset<s.length&&/\s/.test(s[offset]))offset++
   if(s[offset]===':'){
    const k=JSON.parse(t),keys=stack.at(-1)
    requireValid(keys&&!keys.has(k),'Duplicate JSON field.');keys.add(k)
   }
  }else requireValid(/^-?(0|[1-9]\d*)$/.test(t)&&Number.isSafeInteger(Number(t)),'Use exact strings or safe integers.')
 }
 canonicalJSON(v)
 return v
}
async function regular(file){
 const info=await lstat(file)
 requireValid(info.isFile()&&!info.isSymbolicLink(),'Use a regular local file.')
 return info
}
export async function readEvidence(file){
 const info=await regular(file)
 requireValid(info.size<=limit)
 const bytes=await readFile(file)
 requireValid(bytes.length<=limit)
 return parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
}
function validateTarget(t){
 requireValid(validKeys(t,['kind','file','table','jsonColumn','bindings','key','path'])&&typeof t.file==='string'&&!!t.file.trim())
 requireValid(identifier(t.key))
 if(t.kind==='json'){
  requireValid(!('table'in t||'jsonColumn'in t||'bindings'in t))
  if('path'in t)requireValid(Array.isArray(t.path)&&t.path.every(identifier))
 }else{
  requireValid(t.kind==='sqlite'&&identifier(t.table)&&!('path'in t))
  if('jsonColumn'in t)requireValid(identifier(t.jsonColumn))
  if('bindings'in t)requireValid(isObject(t.bindings)&&Object.keys(t.bindings).every(identifier)&&Object.values(t.bindings).every(v=>['scope','id','action','marker','version'].includes(v)))
 }
}
async function snapshot(t){
 await regular(t.file)
 requireValid(await realpath(t.file)===t.file,'Destination path changed.')
 if(t.kind==='json'){
  let data=await readEvidence(t.file)
  for(const k of t.path||[]){requireValid(isObject(data)&&Object.hasOwn(data,k));data=data[k]}
  requireValid(Array.isArray(data)&&data.length<=10000&&data.every(isObject))
  return data.map(raw=>({raw,value:raw}))
 }
 const {DatabaseSync}=await import('node:sqlite')
 const db=new DatabaseSync(t.file,{readOnly:true,allowExtension:false})
 try{
  db.exec('PRAGMA query_only=ON; PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=1500; BEGIN')
  const schema=db.prepare("SELECT sql FROM sqlite_schema WHERE type='table' AND name=?").get(t.table)
  requireValid(schema&&/^CREATE TABLE\b/i.test(schema.sql),'Expected a physical table.')
  const fields=db.prepare('SELECT name FROM pragma_table_info(?)').all(t.table).map(x=>x.name)
  for(const k of [...Object.keys(t.bindings||{}),...(t.jsonColumn?[t.jsonColumn]:[t.key])])requireValid(fields.includes(k))
  const rows=db.prepare('SELECT * FROM "'+t.table+'" LIMIT 10001').all()
  requireValid(rows.length<=10000)
  return rows.map(raw=>{
   const value=t.jsonColumn?parse(raw[t.jsonColumn]):raw
   requireValid(isObject(value))
   return {raw,value}
  })
 }finally{db.close()}
}
function partition(t,rows,intent){
 const key=intent.expected[t.key]
 requireValid(typeof key==='string'&&key.trim().length>0||Number.isSafeInteger(key))
 const prior=[],matches=[]
 for(const row of rows){
  const k=row.value[t.key]
  requireValid(Object.hasOwn(row.value,t.key)&&(typeof k==='string'||Number.isSafeInteger(k)))
  if(k===key)matches.push(row)
  else prior.push(fingerprint(row.raw))
 }
 // Only SQLite permits different physical row order.
 if(t.kind==='sqlite')prior.sort()
 return {matches,prior:hash(JSON.stringify(prior))}
}
function validatePlan(p){
 requireValid(validKeys(p,['intent','targets','delayMs','allowActivity'])&&Array.isArray(p.targets)&&p.targets.length>=1&&p.targets.length<=8)
 if('allowActivity'in p)requireValid(typeof p.allowActivity==='boolean')
 checkIntent(p.intent)
 requireValid(['append','replace'].includes(p.intent.action),'Use append or replace.')
 requireValid(Number.isInteger(p.delayMs)&&p.delayMs>=50&&p.delayMs<=60000)
 p.targets.forEach(validateTarget)
}
export async function captureObservation({file,out}){
 const p=await readEvidence(file)
 p.delayMs??=500
 validatePlan(p)
 const used=new Set(),before=[]
 for(const t of p.targets){
  const f=resolve(dirname(file),t.file)
  await regular(f);t.file=await realpath(f)
  const location=JSON.stringify([t.file,t.table,t.path||[]])
  requireValid(!used.has(location),'Repeated destination.');used.add(location)
  const rows=await snapshot(t),{matches,prior}=partition(t,rows,p.intent)
  requireValid(matches.length===(p.intent.action==='append'?0:1),'Target already exists or replacement is ambiguous.')
  if(matches.length)requireValid(Object.entries(t.bindings||{}).every(([k,v])=>matches[0].raw[k]===p.intent[v]),'Replacement scope or operation differs.')
  if(matches.length)requireValid(fingerprint(matches[0].value)!==fingerprint(p.intent.expected),'Target already has the requested value.')
  before.push({prior,position:matches.length?rows.indexOf(matches[0]):rows.length})
 }
 const manifest={format:1,captured:new Date().toISOString(),plan:p,before}
 const pin=fingerprint(manifest)
 const fd=await open(out,'wx',0o600)
 try{await fd.writeFile(JSON.stringify(manifest,null,2)+'\n');await fd.sync()}finally{await fd.close()}
 return {captured:true,pin,targets:before.length,delayMs:p.delayMs,next:'Retain this pin separately before dispatch. Capture is not proof of completion.'}
}
async function inspect(t,b,intent){
 const rows=await snapshot(t),{matches,prior}=partition(t,rows,intent)
 if(matches.length>1)return 'duplicate'
 if(!matches.length)return 'missing'
 const {value,raw}=matches[0]
 if(Object.entries(t.bindings||{}).some(([k,v])=>raw[k]!==intent[v]))return 'wrong_identity'
 if(fingerprint(value)!==fingerprint(intent.expected))return 'wrong_value'
 if(prior!==b.prior)return 'collateral_change'
 if(t.kind==='json'&&rows.indexOf(matches[0])!==b.position)return 'wrong_position'
 return 'matched'
}
// The writer's status is diagnostic only. A negative observation never implies safe retry.
export async function observeOutcome(options){
 const verdict=await sampleDestination(options)
 const claim=options.claim
 let assessment='no_claim'
 if(claim!==undefined){
  requireValid(['DONE','FAILED','UNKNOWN'].includes(claim),'Claim must be DONE, FAILED or UNKNOWN.')
  assessment=verdict.complete?(claim==='DONE'?'supported':'effect_found'):
    (claim==='DONE'?'completion_withheld':'unconfirmed')
 }
 return {...verdict,decision:verdict.complete?'EFFECT_OBSERVED':'HOLD',assessment}
}
async function watch(t){
 const stamp=async()=>{
  const s=await lstat(t.file,{bigint:true})
  requireValid(s.isFile())
  return [s.dev,s.ino,s.size,s.mtimeNs,s.ctimeNs].join('/')
 }
 const start=await stamp()
 let db,version
 try{
  if(t.kind==='sqlite'){
   const {DatabaseSync}=await import('node:sqlite')
   db=new DatabaseSync(t.file,{readOnly:true,allowExtension:false})
   version=db.prepare('PRAGMA data_version').get().data_version
  }
  return {close:()=>db?.close(),changed:async()=>start!==await stamp()||Boolean(db&&db.prepare('PRAGMA data_version').get().data_version!==version)}
 }catch(e){db?.close();throw e}
}
async function sampleDestination({manifest,pin,onSample}){
 let m
 try{
  requireValid(token(pin));m=await readEvidence(manifest)
  requireValid(m.format===1&&fingerprint(m)===pin)
  validatePlan(m.plan)
  requireValid(m.before.length===m.plan.targets.length)
 }catch{return fail('invalid_capture','Use the original capture and its independently retained pin.')}
 const {targets,intent,delayMs}=m.plan,samples=[]
 const watches=[],activity=[]
 try{
 if(!m.plan.allowActivity)for(const t of targets){
  try{watches.push(await watch(t))}catch{watches.push(null)}
 }
 for(let round=0;round<2;round++){
  if(round)await wait(delayMs)
  const checks=[]
  for(const [i,t] of targets.entries()){
   let status
   try{status=await inspect(t,m.before[i],intent)}catch{status='unavailable'}
   checks.push({target:i+1,kind:t.kind,status})
  }
  samples.push({at:new Date().toISOString(),checks})
  if(onSample)await onSample(round,structuredClone(checks))
 }
 for(const [i,w] of watches.entries()){
  try{if(await w.changed())activity.push({target:i+1,status:'activity_detected'})}
  catch{activity.push({target:i+1,status:'unavailable'})}
 }
 }finally{for(const w of watches)w?.close()}
 const failed=samples.flatMap(s=>s.checks).find(r=>r.status!=='matched')
 const changed=samples[1].checks.some((c,i)=>c.status!==samples[0].checks[i].status)
 const status=changed?'unstable':failed?.status??activity[0]?.status??'observed'
 return {complete:!failed&&!activity.length,status,activity,quietRequired:!m.plan.allowActivity,basis:'two local destination reads',retryAuthorized:false,
   pin,captured:m.captured,intentDigest:fingerprint(intent),samples,
   next:status==='activity_detected'?'Destination activity detected. Recheck after writes stop. Activity may be unrelated.':(failed||activity.length)?'Reconcile both samples and all destinations. No automatic retry.':'The expected state matched at both observations.'}
}
export async function observeDelivery(input,options,policy={}){
 const observation=await observeOutcome(options)
 const result=assessDelivery({...input,requireObservation:false},{...policy,requireObservation:false,requireOutcome:true})
 if(observation.complete&&(!result.outcome?.complete||fingerprint(input.outcome.intent)!==observation.intentDigest)){
  Object.assign(observation,fail('claim_conflict','Review the reported operation and the frozen intent.'),{decision:'HOLD',assessment:'completion_withheld'})
 }
 const stage={stage:'independent_observation',status:observation.complete?'supported':observation.status}
 result.stages.push(stage)
 if(!observation.complete){result.complete=false;result.publicSupported=false;result.gaps.push(stage)}
 else if(result.complete)result.lastSupported=stage.stage
 return {...result,decision:result.complete?'DELIVERY_SUPPORTED':'HOLD',retryAuthorized:false,basis:'reported delivery plus local destination checks',observation}
}
