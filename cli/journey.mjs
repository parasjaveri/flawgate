import {createHash} from 'node:crypto'
import {execFile} from 'node:child_process'
import {dirname,resolve,extname} from 'node:path'
import {lstat,readFile,realpath} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {readEvidence} from './observe.mjs'
import {canonicalJSON} from '../core/outcome.mjs'

const modes=['desktop','touch','keyboard']
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'}
const text=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=256
const keys=(x,a)=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>a.includes(k))
const subset=(x,a)=>Array.isArray(x)&&x.length>0&&x.every(v=>a.includes(v))&&new Set(x).size===x.length
const check=(ok,why)=>{if(!ok)throw Error(why)}
const script=fileURLToPath(new URL('./journey.py',import.meta.url))
function validate(p){
 check(keys(p,['version','marker','entry','assets','modes','steps','timeoutMs','settleMs','reactionMs'])&&text(p.version)&&text(p.marker)&&text(p.entry)&&p.entry.endsWith('.html')&&Array.isArray(p.assets)&&p.assets.length<=60,'Use a version, marker, local HTML entry and explicit assets.')
 check(subset(p.modes,modes)&&Array.isArray(p.steps)&&p.steps.length>=2&&p.steps.length<=40,'Choose distinct browser modes and 2–40 actions.')
 p.reactionMs??=250
 check(Number.isInteger(p.reactionMs)&&p.reactionMs>=100&&p.reactionMs<=2000,'Invalid reaction time.')
 p.timeoutMs??=2000;p.settleMs??=350
 check(Number.isInteger(p.timeoutMs)&&p.timeoutMs>=300&&p.timeoutMs<=5000&&Number.isInteger(p.settleMs)&&p.settleMs>=100&&p.settleMs<=3000,'Check the wait budgets.')
 for(const s of p.steps){
  const op=s?.do
  check(['type','activate','see','reload','reopen'].includes(op)&&(!Object.hasOwn(s,'only')||subset(s.only,p.modes)),'Unknown step or invalid mode condition.')
  const fields=['do','only']
  if('within' in s){
   fields.push('within')
   check(['activate','type','see'].includes(op)&&keys(s.within,['role','name'])&&['dialog','main','navigation','region','form','article','listitem','group'].includes(s.within.role)&&(!Object.hasOwn(s.within,'name')||text(s.within.name)),'Use one accessible region.')
  }
  if(op==='type'||op==='activate'){
   fields.push('role','name')
   check(text(s.name),'Give a control its exact accessible name.')
   if(op==='type'){fields.push('value');check(text(s.value)&&['textbox','searchbox'].includes(s.role),'Use synthetic textbox data.')}
   else check(['button','link','checkbox','tab','menuitem'].includes(s.role),'Unsupported control role.')
  }else if(op==='see'){fields.push('text');check(text(s.text),'Expect exact visible text.')}
  check(keys(s,fields),'Unexpected step property.')
 }
 for(const mode of p.modes){
  const seq=p.steps.filter(s=>!s.only||s.only.includes(mode))
  check(seq.at(-1)?.do==='see'&&seq.some(s=>s.do==='activate'),'Each mode needs activation and a final visible result.')
 }
}
async function prepare(file){
 const source=await readEvidence(file)
 const generated=source&&Object.hasOwn(source,'challenge')?(await import('./generate.mjs')).bindTasks(source):
  source&&Object.hasOwn(source,'goal')?(await import('./discovery.mjs')).compileTask(source):null
 const plan=generated?.plan??source
 validate(plan)
 const assets={},root=await realpath(dirname(resolve(file)))
 let total=0
 for(const name of [plan.entry,...plan.assets]){
  check(text(name)&&/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)+$/.test(name)&&mime[extname(name)]&&!Object.hasOwn(assets,name),'Use distinct supported files beside the plan.')
  const path=resolve(root,name),s=await lstat(path)
  check(s.isFile()&&s.size<=4194304&&await realpath(path)===path,'Invalid bundle file.')
  const bytes=await readFile(path)
  total+=bytes.length
  check(total<=12582912,'Bundle exceeds 12 MiB.')
  assets[name]=[mime[extname(name)],bytes.toString('base64')]
 }
 const branch=generated?.branch
 const pin=createHash('sha256').update(canonicalJSON(generated?{source,plan,assets,...(branch?{branch}:{})}:{plan,assets})).digest('hex')
 return {plan,assets,pin,branch,...(generated?{task:generated.discovery.candidate,commitment:generated.discovery.commitment}:{})}
}
export async function journeyFingerprint(file){
 const {plan,pin,task,commitment,branch}=await prepare(file)
 return {version:plan.version,marker:plan.marker,modes:plan.modes,steps:plan.steps.length,...(task?{task,commitment,branch,preview:plan.steps}:{}),pin,executed:false}
}
function collect(job){
 return new Promise((ok,no)=>{
  const child=execFile(process.platform==='win32'?'python':'python3',['-I','-B',script],{windowsHide:true,cwd:dirname(script),timeout:120000,encoding:'utf8',maxBuffer:150000},(err,out)=>{
   if(err)return no(Error('Browser unavailable'))
   try{ok(JSON.parse(out))}catch{no(Error('Invalid result'))}
  })
  child.stdin.on('error',()=>{})
  child.stdin.end(JSON.stringify(job))
 })
}
const hold=status=>({complete:false,decision:'HOLD',status,retryAuthorized:false})
export async function verifyJourney({file,pin,version,marker,claim}){
 if(!/^[a-f0-9]{64}$/.test(pin??''))return hold('missing_pin')
 let job
 try{job=await prepare(file)}catch{return hold('invalid_plan_or_bundle')}
 const {plan}=job
 if(job.pin!==pin)return hold('changed_plan_or_bundle')
 if((version!==undefined&&version!==plan.version)||(marker!==undefined&&marker!==plan.marker))return hold('release_mismatch')
 try{
  const runs=await collect(job)
  check(Array.isArray(runs)&&runs.length===plan.modes.length&&runs.every((r,i)=>r.mode===plan.modes[i]&&text(r.status)&&Number.isInteger(r.step)&&r.step>=0&&r.step<=plan.steps.length),'Invalid or incomplete run')
  if(job.branch)check(runs.every(r=>r.status!=='passed'||([0,1].includes(r.selection?.firstRow)&&r.selection.secondRow===1-r.selection.firstRow&&typeof r.selection.reversed==='boolean')),'Missing selection evidence')
  const complete=runs.every(r=>r.status==='passed'&&r.step===plan.steps.length)
  const unchanged=(await prepare(file)).pin===pin
  if(!unchanged)return hold('changed_during_run')
  const failed=runs.filter(r=>r.status!=='passed')
  return {...(job.task?{task:job.task,commitment:job.commitment}:{}),failedModes:failed.map(r=>r.mode),complete,decision:complete?'JOURNEY_OBSERVED':'HOLD',status:complete?'passed':'journey_incomplete',
    basis:'synthetic browser replay on pinned local assets',version:plan.version,marker:plan.marker,pin,
    retryAuthorized:false,assessment:claim==='DONE'?(complete?'supported':'completion_withheld'):'independent',
    runs:runs.map(r=>({...r,action:plan.steps[r.step-1]?.do??'launch'}))}
 }catch{return hold('browser_unavailable_or_incomplete')}
}
export async function gateJourney(result,input,options){
 const journey=await verifyJourney({...options,version:input.version??null,marker:input.marker??null})
 const stage={stage:'user_journey',status:journey.complete?'supported':journey.status}
 const complete=result.complete&&journey.complete
 const stages=[...result.stages,stage],gaps=stages.filter(s=>s.status!=='supported')
 return {...result,stages,gaps,complete,journey,publicSupported:complete&&result.publicSupported,
  decision:complete?'DELIVERY_SUPPORTED':'HOLD',lastSupported:complete?stage.stage:result.lastSupported,
  basis:result.basis+' plus isolated browser replay',retryAuthorized:false}
}


// Both plans are pinned separately. The entry and bytes must describe one release.
export async function gatePair(result,input,primary,challenge){
 const reject=status=>({...result,...hold(status),publicSupported:false,
  stages:[...result.stages,{stage:'independent_task',status}],
  gaps:[...(result.gaps??[]),{stage:'independent_task',status}]})
 if(!primary?.file||!challenge?.file||typeof challenge.commitment!=='string')return reject('task_pair_required')
 try{
  const [a,b]=await Promise.all([prepare(primary.file),prepare(challenge.file)])
  if(a.pin!==primary.pin||b.pin!==challenge.pin||!b.commitment||b.commitment!==challenge.commitment||a.pin===b.pin)
   return reject('task_pair_mismatch')
  if(a.plan.entry!==b.plan.entry||canonicalJSON(a.assets)!==canonicalJSON(b.assets)||
   !a.plan.modes.every(m=>b.plan.modes.includes(m)))return reject('bundle_or_modes_mismatch')
  const inputs=plan=>plan.steps.filter(s=>s.do==='type').map(s=>s.value.normalize('NFKC').toLowerCase())
  const familiar=new Set(inputs(a.plan))
  // Require every generated input to be new to the supplied primary journey.
  if(inputs(b.plan).some(value=>familiar.has(value)))return reject('familiar_challenge_input')
  const baseline=await gateJourney(result,input,primary)
  const independent=await verifyJourney({...challenge,version:input.version??null,marker:input.marker??null})
  if((await prepare(primary.file)).pin!==a.pin||(await prepare(challenge.file)).pin!==b.pin)
   return reject('pair_changed_during_run')
  const complete=baseline.complete&&independent.complete
  const stage={stage:'independent_task',status:independent.complete?'supported':independent.status}
  const stages=[...baseline.stages,stage]
  return {...baseline,independent,stages,gaps:stages.filter(s=>s.status!=='supported'),complete,
   publicSupported:complete&&baseline.publicSupported,decision:complete?'DELIVERY_SUPPORTED':'HOLD',
   lastSupported:complete?stage.stage:baseline.lastSupported,basis:baseline.basis+' plus committed collection tasks'}
 }catch{return reject('unverified_pair')}
}
