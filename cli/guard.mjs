// A local, opt-in, exact-directory baseline. No transcripts, extracted strings or path lists on disk.
import { randomBytes, createHash, randomUUID } from 'node:crypto';
import { lstat, stat, realpath, mkdir, readFile, writeFile, rename, unlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { descriptions } from '../core/constraints.mjs';

const hash=x=>createHash('sha256').update(x).digest('hex');
const missing=e=>{if (e.code!=='ENOENT') throw e;return null;};
const incomplete={state:'unverified',complete:false,decision:'escalate'};
const kinds=Object.keys(descriptions);
async function address(cwd) {
  const root=await realpath(cwd);
  const stats=await stat(root,{bigint:true});
  const identity=hash([root,stats.dev,stats.ino,stats.birthtimeNs].join('\0'));
  const dir=resolve(process.env.CODEX_HOME || resolve(homedir(),'.codex'),'flawgate','projects');
  const path=resolve(dir,hash(root)+'.json');
  for (const folder of [dirname(dir),dir,path]) {
    if ((await lstat(folder).catch(missing))?.isSymbolicLink()) throw Error('Unsafe memory location.');
  }
  return {root,path,identity};
}

async function read(loc) {
  const text=await readFile(loc.path,'utf8').catch(missing);
  if (text===null) return null;
  const x=JSON.parse(text);
  if (x.version!==1 || !/^[0-9a-f]{64}$/.test(x.key) || !Number.isFinite(x.expires) ||
      !x.rows || !Array.isArray(x.rules) || x.rules.some(k=>!kinds.includes(k)) ||
      (x.paymentDays!=null && (!Number.isInteger(x.paymentDays) || x.paymentDays<0 || x.paymentDays>999)))
    throw Error('Invalid memory. Review before removing.');
  if (!Object.keys(x.rows).length || Object.values(x.rows).some(r=>!kinds.includes(r.kind) ||
      (!r.unverified && !Object.keys(r.facts||{}).length))) throw Error('Empty or invalid project memory.');
  if (x.expires<=Date.now()) return null;
  if (x.identity!==loc.identity) throw Error('Directory identity changed. Review and remove the old memory first.');
  return x;
}

async function locked(loc,fn) {
  const lock=loc.path+'.lock';
  await mkdir(dirname(loc.path),{recursive:true,mode:0o700});
  await writeFile(lock,'',{flag:'wx',mode:0o600});
  try {return await fn();} finally {await unlink(lock);}
}
async function save(loc,x) {
  const tmp=loc.path+'.'+randomUUID();
  try {
    await writeFile(tmp,JSON.stringify(x),{flag:'wx',mode:0o600});
    await rename(tmp,loc.path);
  } finally {await unlink(tmp).catch(missing);}
}

function scan(root,key,details=false) {
  const script=fileURLToPath(new URL('./discover.py',import.meta.url));
  try {
    const data=JSON.parse(execFileSync(process.platform==='win32'?'python':'python3',['-I','-B',script],{
      timeout:10000,windowsHide:true,cwd:dirname(script),encoding:'utf8',maxBuffer:8*1024*1024,
      input:JSON.stringify({root,key,details}),stdio:['pipe','pipe','pipe']}));
    if (data.rows && !data.incomplete) return data;
  } catch { /* Missing Python or a timeout cannot produce a pass. */ }
  throw Error('Local discovery incomplete. Check Python 3.9+, project size and readable files.');
}

function summary(x) {
  if (!x) return {protected:false};
  const rows=Object.values(x.rows);
  return {protected:true,revision:x.revision,expires:new Date(x.expires).toISOString(),rules:x.rules,paymentDays:x.paymentDays,
    files:rows.length,unsupported:x.unsupported,observed:Object.fromEntries(kinds.map(k=>[k,rows.filter(r=>r.kind===k)
      .reduce((n,r)=>n+Object.keys(r.facts||{}).length,0)]))};
}

function compare(x,loc,scope,details) {
  const current=scan(loc.root,x.key,details);
  const checks=[];
  for (const [id,base] of Object.entries(x.rows)) {
    if (!scope.includes(base.kind)) continue;
    const row=current.rows[id];
    const mismatch=Object.keys(base.facts||{}).filter(k=>base.facts[k]!==row?.facts?.[k]);
    const state=base.unverified || row?.unverified?'unverified':!row || mismatch.length?'failed':'passed';
    const entry={kind:base.kind,state,affected:state==='failed'?mismatch.length:0,missing:!row};
    if (details) {
      entry.file=row?.file;
      entry.changed=mismatch.map(k=>row?.labels?.[k]||'missing property').slice(0,20);
    }
    checks.push(entry);
  }
  const failed=checks.some(r=>r.state==='failed');
  const extra=Object.keys(current.rows).filter(k=>!x.rows[k] && scope.includes(current.rows[k].kind)).length;
  const complete=extra===0 && checks.length>0 && checks.every(r=>r.state==='passed');
  return {complete,state:complete?'passed':failed?'failed':'unverified',checks,
    decision:complete?'accept':failed?'review':'escalate',revision:x.revision,
    outsideBaseline:extra};
}

export async function projectMemory(action,flags={},cwd=process.cwd()) {
  const loc=await address(cwd);
  if (action==='unprotect') {
    if (!flags.dry_run) await locked(loc,()=>unlink(loc.path).catch(missing));
    return {removed:!flags.dry_run,dryRun:!!flags.dry_run};
  }
  const old=await read(loc);
  if (!old && !flags.dry_run && await lstat(loc.path).catch(missing)) {
    await locked(loc,async()=>{ if (!await read(loc)) await unlink(loc.path).catch(missing); });
  }
  if (action==='memory') {
    if (flags.file && old && !flags.dry_run)
      await writeFile(flags.file,JSON.stringify(summary(old),null,2),{mode:0o600,flag:'wx'});
    return summary(old);
  }
  if (action==='check') {
    try {return old?compare(old,loc,kinds,!!flags.details):{...incomplete,protected:false};}
    catch {return incomplete;}
  }
  if (action!=='protect') throw Error('Unknown memory operation.');
  if (old) throw Error('Review current project memory before running unprotect and capturing a new baseline.');
  const days=Number(flags.days??30);
  if (!Number.isInteger(days)||days<1||days>365 || flags.days===true) throw Error('Choose 1 to 365 days.');
  const key=randomBytes(32).toString('hex');
  const data=scan(loc.root,key);
  if (!Object.values(data.rows).some(r=>r.facts)) throw Error('No supported baseline found.');
  const x={version:1,revision:randomUUID(),identity:loc.identity,key,expires:Date.now()+days*86400000,rules:[],...data};
  if (!flags.dry_run) await locked(loc,async()=>{
    if (await read(loc)) throw Error('Project memory changed. Review it first.');
    await save(loc,x);
  });
  return {...summary(x),protected:!flags.dry_run,dryRun:!!flags.dry_run};
}

function context(out,note) {
  const before=out.hookSpecificOutput?.additionalContext || 'Use the current instructions. No extra preflight needed.';
  return {...out,systemMessage:'FlawGate · '+note,hookSpecificOutput:{hookEventName:'UserPromptSubmit',additionalContext:before+' '+note}};
}

export async function guardTurn(event,out,intent,arm) {
  if (out.decision || event.agent_id || !event.turn_id || !event.session_id || !intent) return out;
  const loc=await address(event.cwd);
  const x=await read(loc);
  if (!x) return out;
  const scope=intent.kinds.filter(k=>Object.values(x.rows).some(r=>r.kind===k));
  if (!scope.length) return out;
  const singleDocument=scope.includes('document') && Object.values(x.rows).filter(r=>r.kind==='document').length===1;
  const collision=singleDocument && x.paymentDays!=null && intent.days!=null && x.paymentDays!==intent.days;
  if (collision || scope.some(k=>intent.conflicts.includes(k))) {
    await arm(null,event.cwd,event.session_id,true);
    return context(out,'A requested change may revise protected properties. Resolve its scope against the original direction. Do not replace the baseline automatically. Run project check to review differences.');
  }
  const add=intent.captured.filter(k=>scope.includes(k)&&!x.rules.includes(k));
  const saveDays=singleDocument && intent.captured.includes('document') && intent.days!=null && x.paymentDays==null;
  if (add.length || saveDays) await locked(loc,async()=>{
    const fresh=await read(loc);
    if (fresh?.revision!==x.revision) throw Error('Stale memory.');
    if (saveDays) {
      if (fresh.paymentDays!=null && fresh.paymentDays!==intent.days) throw Error('Conflicting update.');
      fresh.paymentDays=intent.days;
    }
    fresh.rules=[...new Set([...fresh.rules,...add])];
    await save(loc,fresh);
  });
  const armed=await arm({auto:true,guard:true,turn:event.turn_id,scope,revision:x.revision},event.cwd,event.session_id);
  if (!armed.armed) return context(out,'Manual inspection takes priority. Review file changes separately.');
  const hints=scope.map(k=>descriptions[k]).filter(t=>!out.hookSpecificOutput?.additionalContext?.includes(t));
  if (scope.some(k=>x.rules.includes(k))) hints.push('A prior preservation request applies to this file type. Check its exact scope.');
  if (singleDocument && x.paymentDays!=null)
    hints.push('Previously requested payment term: '+x.paymentDays+' days. Confirm the applicable wording manually.');
  return context(out,[...hints,'Local comparison armed. Observed properties are advisory. Honor explicit changes.'].join(' '));
}

export async function checkTurn(job,cwd) {
  const loc=await address(cwd);
  const x=await read(loc);
  if (!x || x.revision!==job.revision || !job.scope?.every(k=>kinds.includes(k))) return incomplete;
  const result=compare(x,loc,job.scope,false);
  return (await read(loc))?.revision===job.revision?result:incomplete;
}
