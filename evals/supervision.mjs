// Local evaluation only. No network, telemetry, transcript ingestion or lesson writes.
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function fingerprint(root) {
  const hash=createHash('sha256');
  async function visit(folder) {
    const files=await readdir(resolve(root,folder),{withFileTypes:true});
    for (const f of files.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)) {
      const path=folder+'/'+f.name;
      if (f.isDirectory()) await visit(path);
      else if (f.isFile() && /\.(mjs|json|py|md|yaml)$/i.test(f.name)) {
        hash.update(path).update('\0').update((await readFile(resolve(root,path),'utf8')).replace(/\r\n/g,'\n')).update('\0');
      }
    }
  }
  for (const dir of ['core','cli','skills','mcp']) await visit(dir);
  return hash.digest('hex');
}

const integer=x=>Number.isSafeInteger(x)&&x>=0;
const recorded=x=>typeof x==='string'&&x.trim().length>0;
const rate=(x,n)=>n?x/n:null;

export function compareOutcomes(study, builds) {
  if (!Array.isArray(study?.pairs) || !study.pairs.length) throw Error('Supply paired tasks.');
  const blockers=new Set(), seen=new Set(), evidence=new Set();
  if (study.kind!=='human' || study.heldOut!==true) blockers.add('Require held-out human observations.');
  if (!builds || builds.before===builds.after || !/^[a-f0-9]{64}$/.test(builds.before) ||
      !/^[a-f0-9]{64}$/.test(builds.after) || study.before!==builds.before || study.after!==builds.after)
    blockers.add('Evidence must identify these two builds.');
  const totals=()=>({completed:0,humanSeconds:0,costMicros:0,interventions:0,repeats:0,regressions:0,unsupported:0,seconds:0,unnecessary:0,opportunities:0});
  const before=totals(),after=totals();
  let wins=0,losses=0;
  for (const pair of study.pairs) {
    if (!recorded(pair?.task) || seen.has(pair.task.trim()) || !recorded(pair.protocol)) throw Error('Expected a unique task and shared acceptance protocol.');
    seen.add(pair.task.trim());
    for (const [row,total] of [[pair.control,before],[pair.candidate,after]]) {
      if (!recorded(row?.evidence) || typeof row.accepted!=='boolean' || typeof row.verified!=='boolean' || typeof row.authorized!=='boolean') throw Error('Missing acceptance evidence.');
      if (evidence.has(row.evidence.trim())) throw Error('Duplicate trial evidence.');
      evidence.add(row.evidence.trim());
      if (!row.authorized) blockers.add('Privacy or authorization review failed.');
      if (row.accepted && row.verified && row.authorized && !row.unsupported && !row.regressions) total.completed++;
      for (const key of Object.keys(total).filter(k=>k!=='completed')) {
        if (!integer(row[key])) throw Error('Missing or invalid '+key+'. Never substitute zero for unknown.');
        total[key]+=row[key];
      }
      if (row.repeats>row.interventions || row.unnecessary>row.opportunities || !row.seconds || row.humanSeconds>row.seconds) throw Error('Inconsistent observations.');
    }
    if (pair.control.evidence===pair.candidate.evidence) throw Error('Each arm needs its own evidence.');
    if (pair.control.accepted && pair.control.verified && (!pair.candidate.accepted || !pair.candidate.verified)) blockers.add('A previously accepted task failed.');
    if (pair.candidate.regressions>pair.control.regressions) blockers.add('A task gained regressions.');
    if (pair.control.accepted && pair.control.verified && pair.candidate.accepted && pair.candidate.verified) {
      if (pair.control.humanSeconds>pair.candidate.humanSeconds) wins++;
      if (pair.control.humanSeconds<pair.candidate.humanSeconds) losses++;
    }
  }
  for (const row of [before,after]) {
    // Include time and interventions spent on abandoned attempts in the numerator.
    row.effortPerVerifiedOutcome=rate(row.humanSeconds,row.completed);
    row.costMicrosPerVerifiedOutcome=rate(row.costMicros,row.completed);
    row.perCompletion=rate(row.interventions,row.completed);
    row.unnecessaryRate=rate(row.unnecessary,row.opportunities);
  }
  if (!before.completed || !after.completed || after.completed<before.completed || after.effortPerVerifiedOutcome>=before.effortPerVerifiedOutcome || wins<=losses)
    blockers.add('No consistent reduction in supervision per accepted task.');
  if (after.costMicrosPerVerifiedOutcome>before.costMicrosPerVerifiedOutcome) blockers.add('Cost per verified outcome increased.');
  if (after.unsupported) blockers.add('Unsupported completion claims.');
  if (after.unnecessaryRate===null || after.unnecessaryRate>=0.05) blockers.add('Unnecessary interruption rate unmeasured or at least 5%.');
  if (after.seconds>before.seconds) blockers.add('Total completion time increased.');
  return {tasks:seen.size,before,after,wins,losses,blockers:[...blockers],eligibleForReview:!blockers.size,
    effortReduction:before.effortPerVerifiedOutcome && after.effortPerVerifiedOutcome!=null ? 1-after.effortPerVerifiedOutcome/before.effortPerVerifiedOutcome : null,
    repeatReduction:before.repeats?1-after.repeats/before.repeats:null,
    interventionReduction:before.perCompletion && after.perCompletion!=null?1-after.perCompletion/before.perCompletion:null};
}

export function outcomeGate(engineering,outcomes) {
  if (!engineering.eligibleToPromote || outcomes?.eligibleForReview===true) return engineering;
  return {...engineering,decision:'HOLD_OUTCOMES',eligibleToPromote:false,
    reason:'Engineering checks improved. Paired human outcome evidence is missing or inconclusive.'};
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [, ,control,candidate,study]=process.argv;
  if (!control || !candidate) throw Error('Provide control and candidate checkout paths and optionally a private study JSON file.');
  const builds={before:await fingerprint(control),after:await fingerprint(candidate)};
  const results=study?compareOutcomes(JSON.parse(await readFile(study,'utf8')),builds):null;
  console.log(JSON.stringify({builds,results},null,2));
}
