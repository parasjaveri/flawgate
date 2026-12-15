import {open,readFile,lstat,rename,unlink,link} from 'node:fs/promises'
import {resolve} from 'node:path'
import {randomUUID,createHash} from 'node:crypto'
import {canonicalJSON} from '../core/outcome.mjs'
const digest=x=>createHash('sha256').update(canonicalJSON(x)).digest('hex')
const read=async path=>{
 try{
  const info=await lstat(path)
  if(!info.isFile()||info.nlink!==1)throw Error('Use a regular, unlinked project record.')
  return await readFile(path,'utf8')
 }catch(e){if(e.code==='ENOENT')return null;throw e}
}
// Cooperating local writers share the same exclusive lock. Never steal an old lock.
export async function recordWrite(file,fn){
 const path=resolve(file), lock=path+'.flawgate-lock'
 let fd
 for(let n=0;!fd;n++){
  try{fd=await open(lock,'wx',0o600)}
  catch(e){
   if(e.code!=='EEXIST')throw e
   if(n>=160)throw Error('Record busy or interrupted. Reconcile the record and lock before retrying.')
   await new Promise(r=>setTimeout(r,25))
  }
 }
 try{
  await fd.writeFile(String(process.pid))
  const original=await read(path)
  const commit=async data=>{
   const temp=path+'.'+randomUUID()+'.tmp', expected=JSON.stringify(data,null,2)+'\n'
   const out=await open(temp,'wx',0o600)
   try{
    try{await out.writeFile(expected);await out.sync()}finally{await out.close()}
    if(await read(path)!==original)throw Error('Record changed outside FlawGate. Reload before saving.')
    if(original===null){await link(temp,path);await unlink(temp)}
    else await rename(temp,path)
    if(await read(path)!==expected)throw Error('Unknown outcome after save. Reconcile the record before retrying.')
   }finally{await unlink(temp).catch(()=>{})}
  }
  return await fn(commit,original===null?undefined:JSON.parse(original.replace(/^\uFEFF/,'')))
 }finally{await fd.close();await unlink(lock)}
}
export function bindOperation(data,flags,text,baseline){
 const {project,scope,id,operation_id:op}=flags
 if(op===undefined)return null
 if(typeof op!=='string'||!/^[\w.-]{1,128}$/.test(op))throw Error('Use a stable operation ID of 1–128 letters, digits, dots, underscores or hyphens.')
 const token=digest([project,scope,op])
 const request=digest({project,scope,id,text,baseline,...Object.fromEntries(['kind','audience','objective','priority','basis','evidence','rationale','flexibility','withdraw','supersede'].filter(k=>Object.hasOwn(flags,k)).map(k=>[k,flags[k]]))})
 const matches=data.entries.filter(e=>e.execution?.token===token)
 if(data.retiredOperations?.includes(token))throw Error('Operation retired. A retry cannot restore a forgotten correction.')
 if(matches.length>1)throw Error('Duplicate operation evidence. Reconcile before writing.')
 if(!matches.length)return {token,request}
 const e=matches[0]
 if(e.execution.request!==request)throw Error('Operation conflict. The same ID was used with different input.')
 const latest=data.entries.filter(x=>x.scope===scope&&x.project===project&&x.id===id).at(-1)
 const {execution,...entry}=e
 const section=data.scopes[scope],correction=section.corrections.filter(c=>c.id===id).at(-1)
 if(latest!==e||!correction||digest({entry,correction})!==execution.effect||
    ['audience','objective'].some(k=>flags[k]!==undefined&&section[k]!==flags[k]))
   throw Error('The recorded effect has changed or was superseded. Review the current state.')
 return {replayed:true}
}
export function attachOperation(entry,correction,operation){
 entry.execution={...operation,effect:digest(JSON.parse(JSON.stringify({entry,correction})))}
}
