// Pure checks on supplied observations. No filesystem, network or tool dispatch.
const fields=['id','scope','action','version','marker']
const text=x=>typeof x==='string'&&x.length>0&&x.length<=512&&x.trim()===x
const has=(o,k)=>Object.hasOwn(o,k)
function canonical(v,d=0,b={left:50000}){
 if(d>32||--b.left<0)throw Error('Evidence too large')
 if(v===null||typeof v==='boolean'||typeof v==='string'||Number.isSafeInteger(v))return v
 if(!v||typeof v!=='object'||Object.getOwnPropertySymbols(v).length)throw Error('Unsupported JSON value')
 if(Array.isArray(v)){
  if(v.length>50000||Object.keys(v).length!==v.length)throw Error('Sparse or decorated array')
  return Array.from(v,x=>canonical(x,d+1,b))
 }
 if(![Object.prototype,null].includes(Object.getPrototypeOf(v)))throw Error('Expected plain JSON')
 const keys=Object.keys(v)
 if(keys.length!==Object.getOwnPropertyNames(v).length)throw Error('Hidden data')
 return Object.fromEntries(keys.sort().map(k=>[k,canonical(v[k],d+1,b)]))
}
export function canonicalJSON(value){return JSON.stringify(canonical(value))}
export function checkIntent(x){
 if(!x||!fields.every(k=>has(x,k)&&text(x[k]))||!has(x,'request')||!has(x,'expected')||
    x.expected===null||typeof x.expected!=='object'||Array.isArray(x.expected)||!Object.keys(x.expected).length)
   throw Error('Supply id, scope, action, version, marker, request and a nonempty expected record')
 return canonicalJSON(x)
}
const result=(status,next)=>({complete:status==='verified',status,next,basis:'caller-supplied destination evidence',retryAuthorized:false})
export function verifyOutcome(trace,policy={}){
 try{
  const {intent,attempts,observation:r}=trace||{}
  const plan=checkIntent(intent)
  if((has(policy,'intent')&&checkIntent(policy.intent)!==plan)||fields.some(k=>has(policy,k)&&policy[k]!==intent[k]))
    return result('conflict','The reported intent does not match the independent caller policy.')
  if(!Array.isArray(attempts)||!attempts.length||attempts.length>100)return result('unknown','Supply the ordered attempts.')
  for(const [i,a] of attempts.entries()){
   if(checkIntent(a.intent)!==plan)return result('conflict','Operation or payload changed. Stop and reconcile the original ID.')
   if(!['ack','lost','rejected'].includes(a.reply))return result('unknown','Supply an explicit reply state.')
   if(a.reply==='rejected')return result('rejected','Check the rejection and reconcile any reported effect.')
   if(i<attempts.length-1&&a.reply==='ack')return result('conflict','An acknowledged request was dispatched again. Review the retry.')
  }
  if(!r||!text(r.source)||r.complete!==true||r.fresh!==true||r.stale===true||r.timedOut===true||
     r.afterAttempt!==attempts.length||!Array.isArray(r.effects))
    return result('unknown','Read the authoritative destination after the last attempt. Do not blindly retry.')
  if(!fields.every(k=>has(r,k)&&r[k]===intent[k]))return result('mismatch','Check the operation, target, action and release identity.')
  if(!r.effects.length)return result('missing','No effect observed. Reconcile pending work before retrying.')
  if(r.effects.length!==1)return result('duplicate','Multiple effects reported. Stop further writes and reconcile.')
  const e=r.effects[0]
  if(!text(e?.receipt)||!has(e,'value'))return result('unknown','Supply a destination receipt and the recorded value.')
  if(canonicalJSON(e.value)!==canonicalJSON(intent.expected))return result('mismatch','The observed record differs from the intended record.')
  return result('verified','One matching effect reported. Reuse the existing result.')
 }catch{return result('unknown','Supply complete plain JSON evidence. Use safe integer units or exact strings for amounts and identifiers.')}
}
export function outcomeExample(){
 const identity={id:'note-041',scope:'demo/notes',action:'append',version:'1',marker:'example-a'}
 const intent={...identity,request:{text:'Blue'},expected:{id:'n41',text:'Blue',pinned:false}}
 return JSON.parse(JSON.stringify({intent,attempts:[{intent,reply:'lost'}],observation:{...identity,
  source:'demo:notes',fresh:true,complete:true,afterAttempt:1,effects:[{receipt:'row-41',value:intent.expected}]}}))
}
