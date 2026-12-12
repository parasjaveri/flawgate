import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile, lstat, realpath } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { homedir } from 'node:os';
import { inspect } from './inspect.mjs';

async function slot(cwd,session) {
  if (!session) throw Error('Run project arm inside a Codex session. Use project inspect elsewhere.');
  const folder=await realpath(cwd);
  const key=createHash('sha256').update(folder).update('\0').update(session).digest('hex');
  return resolve(process.env.CODEX_HOME || resolve(homedir(),'.codex'),'flawgate','pending',key+'.json');
}

export async function arm(job, cwd=process.cwd(), session=process.env.CODEX_THREAD_ID,onlyAuto=false) {
  const path=await slot(cwd,session);
  if (onlyAuto || job?.auto) {
    const existing=await readFile(path,'utf8').then(JSON.parse).catch(e=>{if (e.code!=='ENOENT') throw e;});
    if (existing && !existing.job?.auto && existing.expires>Date.now()) return {armed:false,manual:true};
  }
  if (!job) {
    await unlink(path).catch(e=>{if(e.code!=='ENOENT')throw e;});
    return {armed:false};
  }
  for (const dir of [dirname(dirname(path)),dirname(path)]) {
    await mkdir(dir,{recursive:true,mode:0o700});
    if ((await lstat(dir)).isSymbolicLink()) throw Error('Unsafe checks directory.');
  }
  const expires=Date.now()+3600000;
  const tmp=path+'.'+randomUUID();
  await writeFile(tmp,JSON.stringify({job,expires}),{flag:'wx',mode:0o600});
  await rename(tmp,path);
  return {armed:true,expires:new Date(expires).toISOString(),requires:'Trusted FlawGate Stop hook in this session'};
}

const labels=new Map([
  ['mobile swipe','mobile swipe'],['desktop photo row','desktop photo row'],
  ['visible order','section order'],['grouping','gallery grouping'],['visible count','photo count'],
  ['original assets','original photos'],['working controls','working controls'],['package','package comparison'],['visible links','first-screen links']
]);
const unavailable='FlawGate could not inspect the local result. Report verification as incomplete.';
export async function onStop(event, run=inspect) {
  if (event?.hook_event_name!=='Stop' || event.agent_id || !event.session_id || !event.cwd) return {};
  const path=await slot(event.cwd,event.session_id);
  const claimed=path+'.'+randomUUID();
  try { await rename(path,claimed); }
  catch(e) { return e.code==='ENOENT'?{}:{systemMessage:unavailable}; }
  try {
    const {job,expires,retry}=JSON.parse(await readFile(claimed,'utf8'));
    if (!(expires>Date.now())) return {systemMessage:'FlawGate check expired. Verification is incomplete.'};
    if (job.turn && ((!retry && job.turn!==event.turn_id) || (retry && !event.stop_hook_active && job.turn!==event.turn_id))) return {};
    if (job.guard) {
      const result=await (await import('./guard.mjs')).checkTurn(job,event.cwd);
      if (result.complete) return {systemMessage:'FlawGate compared the protected structural properties. No differences found within scope.'};
      if (result.state!=='failed') return {systemMessage:unavailable};
      const issues=[...new Set(result.checks.filter(c=>c.state==='failed').map(c=>c.kind))];
      const note='Protected properties differ in '+issues.join(', ')+'. Review project check --details locally. Honor intentional changes. Report any unverified items.';
      if (event.stop_hook_active!==false || retry) return {systemMessage:note};
      await writeFile(path,JSON.stringify({job,expires,retry:true}),{flag:'wx',mode:0o600});
      return {decision:'block',reason:note+' Fix only confirmed regressions within existing authorization. Recheck once. Never replace the baseline automatically.'};
    }
    const result=await run(job);
    if (result.complete) return {systemMessage:'FlawGate verified the configured local gallery checks.'};
    if (result.conflictFields?.length) return {systemMessage:'FlawGate found conflicting requirements. Resolve their scope and obtain user direction before changing them.'};
    const issues=new Set(result.checks.flatMap(c=>c.issues).map(x=>labels.get(x)||'requirement'));
    const unknown=result.checks.flatMap(c=>c.unknown);
    const manual=unknown.length>0;
    const visual=unknown.some(key=>['operator','machinery','technical'].includes(key));
    const observed=job.auto?'Baseline differences are observations. Respect authorized changes and never infer approval. ':'';
    const shared=unknown.includes('shared resources');
    const message=observed+(shared?'Shared page scripts or styles changed. Recheck other pages using them. ':'')+(issues.size?'FlawGate found a mismatch in '+[...issues].join(', ')+'. ':'')+
      (manual?'FlawGate still needs evidence for one or more requirements. ':'')+
      (visual?'Review the requested photo content and any technical claims separately.':'');
    if (event.stop_hook_active!==false || retry || !issues.size) return {systemMessage:message.trim()};
    // Only the same thread can consume the recheck. Never echo page content into a continuation.
    await writeFile(path,JSON.stringify({job,expires,retry:true}),{flag:'wx',mode:0o600});
    return {decision:'block',reason:message.trim()+' Review the current deliverable once. Fix confirmed defects within the original scope. Report any unresolved checks. No new permission is granted.'};
  } catch { return {systemMessage:unavailable}; }
  finally { await unlink(claimed).catch(()=>{}); }
}
