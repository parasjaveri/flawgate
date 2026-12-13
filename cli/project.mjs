import { readFile, writeFile, lstat } from 'node:fs/promises';
import { projectContext, projectGuidance, deriveRequirements, replayRequirements, verifyRequirements, preserve, assessDelivery, verifyContinuity } from '../core/index.mjs';

const load = async p => JSON.parse((await readFile(p,'utf8')).replace(/^\uFEFF/,''));
const valid = s => typeof s==='string' && /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(s) && !Object.hasOwn(Object.prototype,s);

export async function readRecord({record,project,scope}) {
  const data = await load(record);
  if (!valid(project) || !valid(scope) || !projectContext(data,project,scope)) throw new Error('Project or scope does not match the record.');
  return { projectRecord:data, projectId:project, projectScope:scope };
}

export async function projectCLI([action,...parts], flags) {
  const {project,scope,id,kind,record,file}=flags;
  if (action === 'continuity') {
    if (flags.example !== undefined) {
      const doubleClick=flags.example === 'double-click';
      if ((!doubleClick && flags.example !== true) || flags.trial !== undefined || file !== undefined || parts.length)
        throw new Error('Use --example alone or --example double-click to print a trial plan.');
      // No file reads, browser or fixture code in this branch.
      return console.log(JSON.stringify({
        before:'old.html', after:'new.html', store:'records',
        ...(doubleClick ? {secondGesture:'doubleClick'} : {}),
        seed:[{id:'paper',value:7},{id:'clips',value:2}],
        first:{id:'pens',value:3}, second:{id:'folders',value:5},
        fields:{id:'name',value:'value'}, amountFormat:'integer',
        selectors:{id:'#name',value:'#value',add:'#add',rows:'li',label:'.name',amount:'.value',total:'#total'}
      },null,2));
    }
    if (flags.trial !== undefined) {
      if (typeof flags.trial !== 'string' || file !== undefined)
        throw new Error('Choose either --trial with a local plan or --file with observations.');
      const { collectTrial, TrialIssue } = await import('./trial.mjs');
      try {
        const trace = await collectTrial(flags.trial);
        return report(trialReport(trace));
      } catch (error) {
        if (error instanceof TrialIssue) return report(error.result);
        throw error;
      }
    }
    if (typeof file !== 'string') throw new Error('Supply --file with a local observation trace.');
    const entry = await lstat(file);
    if (!entry.isFile() || entry.size > 8 * 1024 * 1024)
      throw new Error('Expected a regular observation file up to 8 MiB.');
    let observations;
    const { parseTrialJSON } = await import('./trial.mjs');
    try {
      const bytes=await readFile(file);
      if (bytes.length>8*1024*1024) throw Error();
      observations=parseTrialJSON(bytes);
    } catch { throw new Error('Could not read the observation JSON. Use UTF-8 or UTF-16 with a byte order mark.'); }
    return report(verifyContinuity(observations));
  }
  if (['protect','memory','check','unprotect'].includes(action)) {
    const result=await (await import('./guard.mjs')).projectMemory(action,flags);
    if (action==='check') return report(result);
    return console.log(JSON.stringify(result,null,2));
  }
  if (['follow','following','unfollow'].includes(action))
    return console.log(JSON.stringify(await (await import('./follow.mjs')).follow(action,flags.url),null,2));
  if (action==='compare') {
    const {execFileSync}=await import('node:child_process');
    const {fileURLToPath}=await import('node:url');
    const {resolve,dirname}=await import('node:path');
    const script=fileURLToPath(new URL('./artifact.py',import.meta.url));
    const unavailable={decision:'escalate',state:'unverified',reason:'Comparison unavailable. Check Python and the selected exports.'};
    let result=unavailable;
    try {
      result=JSON.parse(execFileSync(process.platform==='win32'?'python':'python3',
        ['-I',script,resolve(flags.before),resolve(flags.after)],{timeout:10000,windowsHide:true,cwd:dirname(script),encoding:'utf8',stdio:['ignore','pipe','pipe']}));
    } catch { /* Missing dependencies and timeouts cannot verify the result. */ }
    return report({...result,complete:result.state==='passed'});
  }
  if (action==='disarm') return console.log(JSON.stringify(await (await import('./codex-stop.mjs')).arm(null)));
  if (action==='delivery') return report(assessDelivery(await load(file)));
  if (![project,scope].every(valid) || typeof record!=='string') throw new Error('Specify --record, --project and --scope.');
  if (action==='show' || action==='export' || action==='forget') {
    const {projectRecord:data}=await readRecord(flags);
    const scoped=data.entries.filter(e=>e.project===project && e.scope===scope);
    if (action==='show') return console.log(JSON.stringify(preserve(scoped,project,scope),null,2));
    if (action==='export') {
      if (!flags.dry_run) await writeFile(file, JSON.stringify({project,scopes:{[scope]:data.scopes[scope]},entries:scoped},null,2),{flag:'wx',mode:0o600});
      return console.log(JSON.stringify({count:scoped.length,dryRun:!!flags.dry_run}));
    }
    if (!valid(id)) throw Error('Specify the exact --id to forget.');
    if (!(await lstat(record)).isFile()) throw Error('Specify a regular file.');
    data.entries=data.entries.filter(e=>e.scope!==scope || e.id!==id || e.project!==project);
    data.scopes[scope].corrections=(data.scopes[scope].corrections||[]).filter(x=>x.id!==id);
    if (!flags.dry_run) await writeFile(record,JSON.stringify(data,null,2)+'\n',{mode:0o600});
    return console.log(JSON.stringify({removed:scoped.filter(e=>e.id===id).length,dryRun:!!flags.dry_run}));
  }
  if (action==='inspect' || action==='arm') {
    const {projectRecord}=await readRecord(flags);
    const raw=await load(file);
    if (raw.project!==project || raw.scope!==scope) throw Error('Inspection scope mismatch.');
    const {dirname,resolve}=await import('node:path');
    const {prepare,inspect}=await import('./inspect.mjs');
    const job=prepare(raw,replayRequirements(projectRecord.entries,project,scope),dirname(resolve(file)));
    if (action==='arm' && job.plan.journey) throw Error('Use project inspect for a one-time form simulation.');
    if (action==='arm') return console.log(JSON.stringify(await (await import('./codex-stop.mjs')).arm(job)));
    return report({...await inspect(job),project,scope});
  }
  if (action==='verify') {
    const {projectRecord}=await readRecord(flags);
    const payload=await load(file);
    if (payload.project!==project || payload.scope!==scope) throw new Error('Evidence scope mismatch.');
    return report(verifyRequirements(replayRequirements(projectRecord.entries,project,scope),payload.observations,payload));
  }
  if (action!=='remember' || !valid(id) || !projectGuidance(kind)) throw new Error('Use remember with --kind and --id.');
  const text=parts.join(' ').trim();
  if (!text || text.length>2000) throw new Error('Supply one correction up to 2000 characters.');
  const existing=await lstat(record).catch(e=>{ if (e.code!=='ENOENT') throw e; });
  if (existing && !existing.isFile()) throw new Error('Use a regular file for the project record.');
  const data=await load(record).catch(e=>{
    if (e.code!=='ENOENT') throw e;
    return {project, scopes:{},entries:[]};
  });
  if (data.project!==project || !Array.isArray(data.entries) || !data.scopes || Array.isArray(data.scopes)) throw new Error('Invalid project record.');
  const section=data.scopes[scope] ??= { kind, corrections:[] };
  if (section.kind!==kind) throw new Error('Use a separate scope for a different deliverable.');
  for (const k of ['objective','audience']) if ((flags.basis??'explicit')==='explicit' && typeof flags[k]==='string' && flags[k].length<=180) section[k]=flags[k];
  const baseline=flags.baseline ? await load(flags.baseline) : {};
  const basis=flags.basis ?? 'explicit';
  if (!['explicit','observed','inferred','unknown'].includes(basis)) throw Error('Invalid source basis.');
  const priority=flags.priority??'required';
  if (!['required','preference','optional'].includes(priority)) throw Error('Invalid priority.');
  if ((flags.supersede || flags.withdraw) && (basis!=='explicit' || priority!=='required')) throw Error('Only a user instruction can replace or withdraw a requirement.');
  if (flags.supersede && flags.withdraw) throw Error('Choose replace or withdraw.');
  if ((flags.supersede || flags.withdraw) && !preserve(data.entries,project,scope).requirements.some(e=>e.provenance.id===id))
    throw Error('No matching explicit requirement.');
  for (const name of ['rationale','flexibility','objective','evidence']) {
    if (flags[name]!==undefined && (typeof flags[name]!=='string' || flags[name].length>180)) throw Error('Use at most 180 characters for '+name+'.');
  }
  const previous=data.entries.filter(e=>e.project===project && e.scope===scope && e.id===id).at(-1);
  if (previous && previous.text===text && previous.basis===basis && previous.priority===priority && previous.rationale===flags.rationale &&
      previous.flexibility===flags.flexibility && previous.objective===section.objective && previous.evidence===flags.evidence &&
      !flags.withdraw && !previous.withdrawn && !flags.supersede && !flags.audience && JSON.stringify(previous.baseline)===JSON.stringify(baseline))
    return console.log(JSON.stringify({project,scope,id,duplicate:true}));
  const source=(basis==='explicit'?'user correction ':basis+' note ')+(1+Math.max(0,...data.entries.map(e=>Number(String(e.source).match(/\d+$/)?.[0])||0)));
  const requirements=basis==='explicit' && priority==='required' && !flags.withdraw ? deriveRequirements(text,baseline) : [];
  if (!requirements.length && flags.supersede) throw new Error('Unrecognized replacement. Previous checks retained.');
  if (text.length>180 && !requirements.length) throw new Error('Shorten this manual rule to 180 characters.');
  section.corrections.push({ id,priority, text:text.length<=180 ? text : 'See the full requirement in '+source+'.', basis, source, withdrawn:Boolean(flags.withdraw),
    test:requirements[0]?.check || 'Manually inspect the final deliverable against this correction.' });
  data.entries.push({project,scope,id,text,baseline,source,basis,objective:flags.objective ?? section.objective,
    recordedAt:new Date().toISOString(),priority,evidence:flags.evidence,rationale:flags.rationale,flexibility:flags.flexibility,withdrawn:Boolean(flags.withdraw),supersedes:flags.supersede===true});
  if (!flags.dry_run) await writeFile(record,JSON.stringify(data,null,2)+'\n',{mode:0o600,flag:existing?'w':'wx'});
  console.log(JSON.stringify({project,scope,id,basis,requirements,manualReview:basis==="explicit" && priority==="required" && !flags.withdraw && !requirements.length,dryRun:Boolean(flags.dry_run)},null,2));
}

export function trialReport(trace) {
  const basis='disposable offline Chromium trial';
  const result=verifyContinuity(trace);
  // A confirmed overwrite remains more specific than a changed detail.
  if (result.checked && trace.fieldChange) {
    return { basis, status:'field_mismatch', stage:trace.fieldChange, complete:false,
      reason:'A saved field outside the ID and amount changed or disappeared. Check for a deliberate conversion before replacing the original.' };
  }
  if (result.checked && trace.displayChange) {
    return {basis, status:'display_mismatch', stage:trace.displayChange, complete:false,
      reason:'The stored detail remains, but its original text was not found beside the same record. Check for hidden, reformatted or reassigned text.'};
  }
  if (result.checked && trace.displayCompared) result.checked.displayedDetails=true;
  if (result.checked && trace.extraFieldsCompared) result.checked.storedDetails=true;
  return { ...result, basis };
}

function report(result) {
  console.log(JSON.stringify(result,null,2));
  if (!result.complete) process.exitCode=2;
}
