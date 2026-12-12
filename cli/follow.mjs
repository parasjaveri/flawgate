// Opt-in local preview. Keep normalized constraints, never conversation text or DOM content.
import { readFile, writeFile, unlink, lstat, mkdir, realpath, rename } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { homedir } from 'node:os';
import { prepare, collect } from './inspect.mjs';
import { arm } from './codex-stop.mjs';
import { deriveRequirements } from '../core/requirements.mjs';

const sha=s=>createHash('sha256').update(s).digest('hex');
async function location(cwd,session){
  if (!session) throw Error('Start inside a Codex thread.');
  const key=sha((await realpath(cwd))+'\0'+session);
  return resolve(process.env.CODEX_HOME||resolve(homedir(),'.codex'),'flawgate','previews',key+'.json');
}
async function save(path,data) {
  for (const dir of [dirname(dirname(path)),dirname(path)]) {
    await mkdir(dir,{recursive:true,mode:0o700});
    if ((await lstat(dir)).isSymbolicLink()) throw Error('Unsafe preview path.');
  }
  const tmp=path+'.'+randomUUID();
  await writeFile(tmp,JSON.stringify(data),{flag:'wx',mode:0o600});
  await rename(tmp,path);
}
async function load(path) {
  try {return JSON.parse(await readFile(path,'utf8'));}
  catch(e){if(e.code==='ENOENT') return null;throw e;}
}
const compact=job=>({following:true,expires:new Date(job.expires).toISOString(),images:job.baseline.items.length,
  routes:job.plan.routes.length,controls:job.baseline.controls,position:job.rule?.position||null,needsReview:!!job.paused});

export async function follow(action,url,cwd=process.cwd(),session=process.env.CODEX_THREAD_ID,observe=collect) {
  const path=await location(cwd,session);
  if (action==='unfollow') {
    await unlink(path).catch(e=>{if(e.code!=='ENOENT')throw e;});
    await arm(null,cwd,session,true);
    return {following:false};
  }
  const state=await load(path);
  if (state && state.expires<=Date.now()) {
    await unlink(path);
    await arm(null,cwd,session,true);
  }
  if (action==='following') return state && state.expires>Date.now()?compact(state):{following:false};
  if (state && state.expires>Date.now()) throw Error('Already following a preview. Review the baseline before replacing it with unfollow and follow.');
  const parsed=new URL(url);
  if (parsed.hostname!=='127.0.0.1' || parsed.protocol!=='http:' || !parsed.port || parsed.username || parsed.password || parsed.search || parsed.hash)
    throw Error('Use a trusted read-only HTTP preview on 127.0.0.1 and an explicit port.');
  const widths={mobile:390,desktop:1440};
  const rows=await observe({url:parsed.href,widths,selectors:{},routes:[],discover:true,track:true});
  const first=rows[0],items=first?.gallery?.items,controls=first?.gallery?.workingControls;
  if (rows.length!==2 || !Array.isArray(items) || !items.length || items.length>30 || new Set(items).size!==items.length ||
      rows.some(r=>!r.gallery?.items || r.gallery.groups!==1 || r.gallery.workingControls!==controls ||
        JSON.stringify(r.selectors)!==JSON.stringify(first.selectors) || r.gallery.items.length!==items.length ||
        !items.every(id=>r.gallery.items.includes(id)) || !r.assets)) throw Error('Could not establish one consistent gallery baseline.');
  const routes=first.visibleRoutes.filter(route=>rows.every(r=>r.visibleRoutes.includes(route)));
  const baseline={items,controls};
  const plan=prepare({url:parsed.href,artifact:'preview',revision:'local',widths,selectors:first.selectors,routes},
    [{id:'gallery',anchor:'hero'}],cwd).plan;
  const job={plan:{...plan,track:true},baseline,dependencies:Object.fromEntries(rows.map(r=>[r.surface,r.assets])),
    expires:Date.now()+8*3600000,rule:null};
  await save(path,job);
  return compact(job);
}

import { revise } from './codex-entry.mjs';
const topic=/\b(?:website|homepage|site|page|gallery|hero|photos?|photographs?|footer|header|layout|navigation|ticker|design|css|stylesheet|typography)\b/i;
const excluded=/\b(?:poster|advertisement|campaign|another (?:project|site)|different (?:project|site)|email|contract|draft|blog post|proposal|slides?|logo for|hypothetical|example)\b/i;
const pause='FlawGate paused automatic preview checks. The revision may conflict with a recorded constraint. Resolve its scope before changing the baseline.';
function context(output,note) {
  const before=output?.hookSpecificOutput?.additionalContext;
  // For an ordinary scoped layout edit, use observed properties in place of the
  // generic design checklist. Retain any unrelated preflight concerns.
  const prefix=!before?'FlawGate preflight already ran. Respect the current scope.':before.includes('Verify the original items, count') || before.includes('Inspect the old first screen')?
    'FlawGate preflight already ran. Do not repeat it.':before;
  return {...output,systemMessage:'FlawGate · Local preview review',hookSpecificOutput:{hookEventName:'UserPromptSubmit',additionalContext:prefix+' '+note}};
}
export async function capture(event,output) {
  const {session_id:session,cwd,prompt,turn_id:turn}=event;
  if (!session || !cwd || !turn || event.agent_id || output.decision || typeof prompt!=='string' || prompt.length>3000 ||
    !revise.test(prompt.trim()) || !topic.test(prompt) || excluded.test(prompt) || prompt.includes('?')) return output;
  const path=await location(cwd,session);
  const job=await load(path);
  if (!job) return output;
  if (job.expires<=Date.now()) {await unlink(path);await arm(null,cwd,session,true);return output;}
  if (job.paused) return context(output,pause);
  const [candidate]=deriveRequirements(prompt).filter(r=>r.id==='gallery');
  const previous=job.rule;
  if (previous?.position && !['before','after','immediately_after','immediately_before'].includes(previous.position))
    throw Error('Unrecognized placement rule.');
  const conflict=candidate && ((candidate.anchor && candidate.anchor!=='hero') ||
    (candidate.count && candidate.count!==job.baseline.items.length) ||
    (candidate.controls!=null && candidate.controls!==job.baseline.controls) ||
    (candidate.position && previous?.position && candidate.position!==previous.position) ||
    candidate.packageRequired);
  if (conflict || /\b(?:remove|drop|hide|replace|exclude|reorder|withdraw|instead|except|never|not|don't|no longer|only one)\b/i.test(prompt)) {
    job.paused=true;
    await save(path,job);
    await arm(null,cwd,session,true);
    return context(output,pause);
  }
  if (candidate) {
    // Only allow known vocabulary and validated quantities into the hook context.
    job.rule={mobileSwipe:!!(candidate.mobileSwipe||previous?.mobileSwipe),
      desktopRow:!!(candidate.desktopRow||previous?.desktopRow),position:candidate.position||previous?.position||null,
      preserve:[...new Set([...(previous?.preserve||[]),...candidate.preserve])]};
    await save(path,job);
  }
  const rule={id:'gallery',subject:'gallery',anchor:'hero',original:true,items:job.baseline.items,
    mobileSwipe:!!job.rule?.mobileSwipe,desktopRow:!!job.rule?.desktopRow,count:job.baseline.items.length,together:true,controls:job.baseline.controls,position:job.rule?.position,
    preserve:job.rule?.preserve||[],surfaces:['mobile','desktop']};
  const check={auto:true,anchor:'hero',artifact:'local-preview',revision:sha(turn),turn,plan:{...job.plan,desktopRow:rule.desktopRow,mobileSwipe:rule.mobileSwipe},dependencies:job.dependencies,requirements:[rule]};
  const armed=await arm(check,cwd,session);
  if (!armed.armed) return context(output,'A manual inspection is already armed. Its scope takes priority.');
  const where=rule.position?' '+rule.position.replaceAll('_',' ')+' the hero':'';
  return context(output,'The opted-in local preview has '+rule.count+' reference photos, '+job.plan.routes.length+
    ' visible navigation paths and '+(rule.controls||0)+' measured controls. Recheck the gallery'+where+
    '. '+(rule.desktopRow?'Check one desktop row. ':'')+(rule.mobileSwipe?'Swipe through each mobile photo and back. ':'')+'Baseline observations are advisory. The final local inspection is armed. Report unknowns.');
}
