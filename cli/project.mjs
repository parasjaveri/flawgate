import {recordWrite,bindOperation,attachOperation} from './record-integrity.mjs';
import { readFile, writeFile, lstat } from 'node:fs/promises';
import { verifyOutcome, outcomeExample, projectContext, projectGuidance, deriveRequirements, replayRequirements, verifyRequirements, preserve, assessDelivery, verifyContinuity } from '../core/index.mjs';

const load = async p => JSON.parse((await readFile(p,'utf8')).replace(/^\uFEFF/,''));
const valid = s => typeof s==='string' && /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(s) && !Object.hasOwn(Object.prototype,s);

export async function readRecord({record,project,scope}) {
  const data = await load(record);
  if (!valid(project) || !valid(scope) || !projectContext(data,project,scope)) throw new Error('Project or scope does not match the record.');
  return { projectRecord:data, projectId:project, projectScope:scope };
}

export async function projectCLI(args,flags){
  if(['remember','forget'].includes(args[0]) && !flags.dry_run && typeof flags.record==='string')
    return recordWrite(flags.record,(commit,snapshot)=>runProject(args,flags,commit,snapshot))
  return runProject(args,flags)
}
async function runProject([action,...parts], flags,commit,snapshot) {
  const {project,scope,id,kind,record,file}=flags;
  if(action==='bind'){
    const {labels,out,commitment}=flags
    if(parts.length||[file,labels,out,commitment].some(s=>typeof s!=='string')||!out.endsWith('.json')||
       Object.keys(flags).some(k=>!['file','labels','out','commitment'].includes(k)))throw Error('Use --file, --labels, --commitment and a new JSON --out path.')
    const {readEvidence}=await import('./observe.mjs')
    const {bindTasks}=await import('./generate.mjs')
    const challenge=await readEvidence(file)
    if(challenge?.commitment!==commitment)throw Error('Mismatch with independent task commitment.')
    const binding=await readEvidence(labels)
    if(!binding||Object.hasOwn(binding,'challenge'))throw Error('Do not supply a challenge through UI labels.')
    const card={...binding,challenge}
    const {plan}=bindTasks(card)
    await writeFile(out,JSON.stringify(card,null,2),{flag:'wx',mode:0o600})
    return console.log(JSON.stringify({executed:false,reviewRequired:true,steps:plan.steps.length,commitment},null,2))
  }
  if(action==='generate'){
    if(parts.length||typeof flags.goal!=='string'||Object.keys(flags).some(k=>!['goal','seed','out','three_item_length'].includes(k)))throw Error('Use project generate --goal with a quoted goal and optional --seed and --out.')
    const {generateTasks,generateAdaptive}=await import('./generate.mjs')
    const challenge=flags.three_item_length===undefined?generateTasks(flags.goal,flags.seed):
      generateAdaptive(flags.goal,flags.seed,/^[0-9]{2}$/.test(flags.three_item_length)?Number(flags.three_item_length):NaN)
    const json=JSON.stringify(challenge,null,2)
    if(flags.out!==undefined){
      if(typeof flags.out!=='string'||!flags.out.endsWith('.json'))throw Error('Choose a new JSON file.')
      await writeFile(flags.out,json,{flag:'wx',mode:0o600})
    }
    return console.log(json)
  }
  if(action==='discover'){
    if(parts.length||typeof flags.goal!=='string'||Object.keys(flags).some(k=>k!=='goal'))throw Error('Use project discover --goal with one quoted user goal.')
    const {discoverTasks}=await import('./discovery.mjs')
    return console.log(JSON.stringify(discoverTasks(flags.goal),null,2))
  }
  if(action==='journey'){
    if(parts.length||typeof file!=='string')throw Error('Use --file with a trusted local journey.')
    const {journeyFingerprint,verifyJourney}=await import('./journey.mjs')
    if(flags.fingerprint===true&&flags.journey_pin===undefined)return console.log(JSON.stringify(await journeyFingerprint(file),null,2))
    if(flags.fingerprint!==undefined)throw Error('Use fingerprint or a pinned run separately.')
    return report(await verifyJourney({file,pin:flags.journey_pin,claim:flags.claim}))
  }
  if(action==='capture'||action==='observe'){
    const {captureObservation,observeOutcome}=await import('./observe.mjs')
    if(parts.length||typeof file!=='string')throw Error('Supply --file with a trusted local plan or capture.')
    if(action==='capture'){
      if(typeof flags.out!=='string')throw Error('Provide a new capture file using --out.')
      return console.log(JSON.stringify(await captureObservation({file,out:flags.out}),null,2))
    }
    return report(await observeOutcome({manifest:file,pin:flags.pin,claim:flags.claim}))
  }
  if(action==='outcome'){
    if(!parts.length && flags.example===true && !file)return console.log(JSON.stringify(outcomeExample(),null,2))
    if(parts.length || typeof file!=='string' || flags.example!==undefined)throw Error('Use project outcome --example or --file <trace.json>')
    const entry=await lstat(file); if(!entry.isFile()||entry.size>8388608)throw Error('Expected a regular file up to 8 MiB.')
    return report(verifyOutcome((await import('./trial.mjs')).parseTrialJSON(await readFile(file))))
  }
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
  if (action==='delivery') {
    const independent=flags.require_observation!==undefined||flags.observe!==undefined||flags.pin!==undefined
    const paired=flags.challenge!==undefined||flags.challenge_pin!==undefined||flags.commitment!==undefined||flags.require_challenge!==undefined
    const trip=paired||flags.journey!==undefined||flags.journey_pin!==undefined||flags.require_journey!==undefined
    const input=independent||trip?await (await import('./observe.mjs')).readEvidence(file):await load(file)
    if(trip&&(typeof flags.journey!=='string'||typeof flags.journey_pin!=='string'))return report({complete:false,status:'journey_required',decision:'HOLD',retryAuthorized:false})
    if(trip)delete input.requireJourney
    const finish=async result=>{
      if(!trip)return report(result)
      const {gateJourney,gatePair}=await import('./journey.mjs')
      const primary={file:flags.journey,pin:flags.journey_pin,claim:flags.claim}
      if(paired)return report(await gatePair(result,input,primary,{file:flags.challenge,pin:flags.challenge_pin,commitment:flags.commitment,claim:flags.claim}))
      return report(await gateJourney(result,input,primary))
    }
    const policy={}
    if(flags.require_outcome!==undefined||flags.operation_id!==undefined||scope!==undefined)policy.requireOutcome=true
    if(flags.operation_id!==undefined)policy.id=flags.operation_id
    if(scope!==undefined)policy.scope=scope
    if(flags.intent!==undefined)policy.intent=await load(flags.intent)
    if(independent){
      if(typeof flags.observe!=='string'||typeof flags.pin!=='string')return report({complete:false,status:'observation_required',retryAuthorized:false})
      const {observeDelivery}=await import('./observe.mjs')
      return finish(await observeDelivery(input,{manifest:flags.observe,pin:flags.pin,claim:flags.claim},policy))
    }
    return finish(assessDelivery(input,policy))
  }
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
    const retired=scoped.filter(e=>e.id===id&&e.execution?.token).map(e=>e.execution.token)
    if(retired.length)data.retiredOperations=[...new Set([...(data.retiredOperations||[]),...retired])]
    data.entries=data.entries.filter(e=>e.scope!==scope || e.id!==id || e.project!==project);
    data.scopes[scope].corrections=(data.scopes[scope].corrections||[]).filter(x=>x.id!==id);
    if (!flags.dry_run) await commit(data);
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
  const data=commit ? (snapshot===undefined ? {project,scopes:{},entries:[]} : snapshot) : await load(record).catch(e=>{
    if (e.code!=='ENOENT') throw e;
    return {project, scopes:{},entries:[]};
  });
  if (!data || data.project!==project || !Array.isArray(data.entries) || !data.scopes || Array.isArray(data.scopes)) throw new Error('Invalid project record.');
  const baseline=flags.baseline ? await load(flags.baseline) : {};
  if(flags.operation_id!==undefined && flags.audience!==undefined && (typeof flags.audience!=='string'||flags.audience.length>180))throw Error('Use at most 180 characters for audience.')
  if(flags.operation_id!==undefined && (flags.audience!==undefined || flags.objective!==undefined) && (flags.basis??'explicit')!=='explicit')throw Error('Audience and objective require explicit input for operation tracking.')
  const operation=bindOperation(data,flags,text,baseline)
  if(operation?.replayed)return console.log(JSON.stringify({project,scope,id,duplicate:true,replayed:true,complete:true}))
  const section=data.scopes[scope] ??= { kind, corrections:[] };
  if (section.kind!==kind) throw new Error('Use a separate scope for a different deliverable.');
  const sameAudience=flags.audience===undefined || flags.audience===section.audience
  for (const k of ['objective','audience']) if ((flags.basis??'explicit')==='explicit' && typeof flags[k]==='string' && flags[k].length<=180) section[k]=flags[k];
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
  if (!operation && previous && previous.text===text && previous.basis===basis && previous.priority===priority && previous.rationale===flags.rationale &&
      previous.flexibility===flags.flexibility && previous.objective===section.objective && previous.evidence===flags.evidence &&
      !flags.withdraw && !previous.withdrawn && !flags.supersede && sameAudience && JSON.stringify(previous.baseline)===JSON.stringify(baseline))
    return console.log(JSON.stringify({project,scope,id,duplicate:true}));
  const source=(basis==='explicit'?'user correction ':basis+' note ')+(1+Math.max(0,...data.entries.map(e=>Number(String(e.source).match(/\d+$/)?.[0])||0)));
  const requirements=basis==='explicit' && priority==='required' && !flags.withdraw ? deriveRequirements(text,baseline) : [];
  if (!requirements.length && flags.supersede) throw new Error('Unrecognized replacement. Previous checks retained.');
  if (text.length>180 && !requirements.length) throw new Error('Shorten this manual rule to 180 characters.');
  section.corrections.push({ id,priority, text:text.length<=180 ? text : 'See the full requirement in '+source+'.', basis, source, withdrawn:Boolean(flags.withdraw),
    test:requirements[0]?.check || 'Manually inspect the final deliverable against this correction.' });
  data.entries.push({project,scope,id,text,baseline,source,basis,objective:flags.objective ?? section.objective,
    recordedAt:new Date().toISOString(),priority,evidence:flags.evidence,rationale:flags.rationale,flexibility:flags.flexibility,withdrawn:Boolean(flags.withdraw),supersedes:flags.supersede===true});
  if(operation)attachOperation(data.entries.at(-1),section.corrections.at(-1),operation)
  if (!flags.dry_run) await commit(data);
  console.log(JSON.stringify({...(operation?{complete:!flags.dry_run,replayed:false}:{}),project,scope,id,basis,requirements,manualReview:basis==="explicit" && priority==="required" && !flags.withdraw && !requirements.length,dryRun:Boolean(flags.dry_run)},null,2));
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
