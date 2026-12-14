// Only request configuration metadata. Never start a model turn or request transcripts.
import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {homedir,userInfo} from 'node:os';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
// The installer supplies the exact list of runtime files and their aggregate digest.
export async function verifyRuntime(dir,command,info) {
  const root=join(dir,'flawgate',info.digest.slice(0,16));
  const script=join(root,'cli','codex-entry.mjs');
  const expected=process.platform==='win32'?'node "'+script+'"':"'"+process.execPath.replaceAll("'", "'\\''")+"' '"+script.replaceAll("'", "'\\''")+"'";
  if(command!==expected)return 'different version';
  const hash=createHash('sha256');
  try{
    for(const name of info.files)hash.update(name).update('\0').update(await readFile(join(root,name))).update('\0');
    return hash.digest('hex')===info.digest?'current':'missing or changed';
  }catch{return 'missing or changed';}
}
const names=['flawgate','flawgate-foresight','flawgate-marketing'];
const events={UserPromptSubmit:'userPromptSubmit',Stop:'stop'};
const key=p=>process.platform==='win32'?resolve(p).toLowerCase():resolve(p);
const same=(a,b)=>!!a && !!b && key(a)===key(b);
// Windows Codex can resolve the OS account even when USERPROFILE is redirected.
// Keep existing installations in place. Use only the redirected profile's own root.
export function codexSkillRoot(home=homedir(),codexHome=process.env.CODEX_HOME) {
  const ordinary=join(home,'.agents','skills');
  if(process.platform!=='win32'||!same(home,homedir())||!same(codexHome,join(home,'.codex')))return ordinary;
  try {
    if(!same(home,userInfo().homedir)&&!names.some(n=>existsSync(join(ordinary,n,'SKILL.md'))))
      return join(codexHome,'skills');
  } catch { /* Fall back to the normal user directory. */ }
  return ordinary;
}
async function read(path) {
  try { return (await readFile(path,'utf8')).replace(/^\uFEFF/,''); }
  catch(e){return e.code==='ENOENT'?null:undefined;}
}

// Shared by the standalone checker and the updater. A malformed configuration
// must not be classified as an installation with no registered hooks.
export function parseHooks(text) {
  const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const config = JSON.parse(text.replace(/^\uFEFF/,''));
  if (!obj(config) || ('hooks' in config && !obj(config.hooks))) {
    throw new Error('Invalid Codex hooks file. No changes made.');
  }
  for (const event of Object.keys(events)) {
    if (!config.hooks || !(event in config.hooks)) continue;
    const groups = config.hooks[event];
    if (!Array.isArray(groups) || groups.some(g => !obj(g) || !Array.isArray(g.hooks) || !g.hooks.every(obj))) {
      throw new Error('Invalid '+event+' groups. No changes made.');
    }
  }
  return config;
}

export function inspectCodex(cwd,ms=12000) {
  return new Promise(resolveResult=>{
    const result={skills:null,hooks:null};
    const child=spawn(process.platform==='win32'?'codex.exe':'codex',['app-server'],
      {cwd,windowsHide:true,stdio:['pipe','pipe','ignore']});
    let ended=false,buffer='',received=0;
    const finish=()=>{
      if(ended)return;
      ended=true;
      clearTimeout(timer);
      child.stdin.end();
      if(child.exitCode===null)child.kill();
      resolveResult(result);
    };
    const timer=setTimeout(()=>{
      result.timedOut=true;
      finish();
    },ms);
    const send=o=>child.stdin.write(JSON.stringify(o)+'\n');
    child.once('error',finish);
    child.once('exit',finish);
    child.stdin.on('error',finish);
    child.stdout.setEncoding('utf8').on('data',chunk=>{
      received+=chunk.length;
      if(received>8_000_000)return finish();
      buffer+=chunk;
      let n;
      while(!ended && (n=buffer.indexOf('\n'))>=0){
        const line=buffer.slice(0,n);
        buffer=buffer.slice(n+1);
        let msg;
        try {msg=JSON.parse(line);} catch {continue;}
        if(msg?.id===1){
          if(!msg.result)return finish();
          send({method:'initialized',params:{}});
          send({id:2,method:'skills/list',params:{cwds:[cwd],forceReload:true}});
          send({id:3,method:'hooks/list',params:{cwds:[cwd]}});
        }else if(msg?.id===2||msg?.id===3){
          const field=msg.id===2?'skills':'hooks';
          const group=msg.result?.data?.[0];
          if(group?.errors?.length || msg.error)result[msg.id===2?'skillErrors':'hookErrors']=true;
          if(Array.isArray(group?.[field])) result[field]=group[field].filter(x=>x&&typeof x==='object');
          result[field+'Done']=true;
          if(result.skillsDone&&result.hooksDone)finish();
        }
      }
    });
    send({id:1,method:'initialize',params:{clientInfo:{name:'flawgate_health',version:'1.0.0'},
      capabilities:{experimentalApi:true}}});
  });
}

export async function checkSetup(info,{cwd=process.cwd(),home=homedir(),
  codexHome=process.env.CODEX_HOME||join(home,'.codex'),inspect=inspectCodex,local}={}) {
  const {version}=info;
  const host=await Promise.resolve().then(()=>inspect(cwd)).catch(()=>({}));
  const skills=[];
  for(const name of names){
    const dir=join(codexSkillRoot(home,codexHome),name);
    const file=join(dir,'SKILL.md');
    const [doc,label]=await Promise.all([read(file),read(join(dir,'agents','openai.yaml'))]);
    const installed=doc?.split(/\r?\n---\r?\n/)[0].match(/FlawGate(?: Marketing| Foresight)? v(\d+\.\d+\.\d+(?:-[\w.-]+)?)/)?.[1];
    const matches=host.skills?.filter(s=>s.name===name);
    const s=matches?.find(x=>same(x.path,file));
    const discovery=!matches?'unknown':matches.filter(x=>x===s||x.enabled!==false).length>1?'duplicate':!s?matches.length?'other copy':'not found':
      s.enabled===false?'disabled':s.enabled!==true?'unknown':
      installed && s.interface?.displayName?.endsWith(' v'+installed)?'enabled':'check label';
    const disk=doc===null?'missing':!installed?'unreadable':installed!==version?'different version':
      label?.includes(' v'+version+'"')?'current':'check label';
    skills.push({name,version:installed||null,disk,discovery,
      ...(matches?{exactPathEnabled:s?.enabled===true,additionalCopies:matches.filter(x=>x!==s).length}:{})});
  }
  const hooks=[],warnings=[];
  if(host.timedOut)warnings.push('Codex took too long to respond. Retry the check in a moment.');
  if(host.hookErrors)warnings.push('Codex could not load all hook settings. Review the errors in /hooks.');

  const paths=new Map();
  for(const [scope,dir] of [['user',codexHome],['project',join(cwd,'.codex')]]){
    const path=join(dir,'hooks.json');
    if(paths.has(key(path)))continue;
    paths.set(key(path),true);
    const text=await read(path);
    if(text===null)continue;
    try {
      const config=parseHooks(text);
      let runtimeState;
      for(const [event,eventName] of Object.entries(events)){
        for(const group of config.hooks?.[event]??[]) for(const hook of group.hooks??[]){
          if(hook?.type!=='command'||!/[\\/]flawgate[\\/][a-f0-9]{16}[\\/]cli[\\/]codex-(?:entry|submit)\.mjs["']$/.test(hook.command))continue;
          const found=host.hooks?.find(x=>x.eventName===eventName && x.command===hook.command && same(x.sourcePath,path));
          const status=!host.hooks?'unknown':!found?'not loaded':found.enabled===false?'disabled':
            found.enabled!==true?'unknown':found.trustStatus||'unknown';
          const runtime=runtimeState?.command===hook.command?runtimeState.runtime:await verifyRuntime(dir,hook.command,info);
          runtimeState={command:hook.command,runtime};
          hooks.push({event,scope,status,runtime});
        }
      }
    } catch {warnings.push('Cannot check '+scope+' hooks.json.');}
  }
  for(const h of host.hooks||[]){
    if(typeof h.command==='string' && /[\\/]flawgate[\\/][a-f0-9]{16}[\\/]cli[\\/]codex-(entry|submit)\.mjs/.test(h.command) &&
        (!h.sourcePath||!paths.has(key(h.sourcePath)))) {
      hooks.push({event:h.eventName,scope:'other',status:h.enabled===false?'disabled':h.trustStatus||'unknown',runtime:'unknown'});
    }
  }
  const review=hooks.some(h=>['untrusted','modified'].includes(h.status));
  const automation=warnings.length?'unknown':!hooks.length?(host.hooks?'not registered':'unknown'):
    hooks.some(h=>h.runtime==='missing or changed')?'repair required':review?'needs review':
    hooks.some(h=>h.status==='unknown')?'unknown':
    hooks.length!==2||new Set(hooks.map(h=>h.event)).size!==2?'check registration':
    hooks.every(h=>['trusted','managed'].includes(h.status)&&h.runtime==='current')?'eligible':'check configuration';
  if(host.skillErrors)warnings.push('Codex reported skill loading errors. Check the skill list.');
  const ready=!host.skillErrors&&skills.every(s=>s.disk==='current'&&s.discovery==='enabled');
  return {version,skills,ready,hooks,automation,review,execution:'unverified',local,warnings};
}

export function describe(r) {
  const lines=['FlawGate '+r.version+' · Codex'];
  for(const s of r.skills)lines.push(s.name+'  '+(s.version||s.disk)+'  '+s.discovery+(s.disk==='check label'?' (check label)':''));
  if(r.ready)lines.push('In a new chat type @ and choose FlawGate. Skills need no hook approval.');
  else if(r.skills.every(s=>s.disk==='missing'))lines.push('Install with npx -y flawgate@latest init --target codex');
  else if(r.skills.some(s=>s.disk!=='current'))lines.push('Run npx -y flawgate@latest update --target codex. For missing skills, run init --target codex.');
  else if(r.skills.some(s=>s.discovery==='unknown'))lines.push('Codex discovery unavailable. Check @ in a new chat or run doctor with Codex CLI on PATH.');
  else lines.push('Check the skill list in a new Codex session for disabled, duplicate or stale entries.');
  lines.push('Optional automation · '+(r.automation==='unknown'&&!r.hooks.length&&!r.warnings.length?'no local registration found':r.automation));
  for(const h of r.hooks)lines.push(h.scope+' '+h.event+'  '+h.status+'  · runtime '+h.runtime);
  lines.push(...r.warnings);
  if(r.hooks.some(h=>h.runtime==='different version'))lines.push('Run npx -y flawgate@latest update --target codex before reviewing changes.');
  if(r.automation==='repair required')lines.push('A runtime file is missing or changed. Inspect the installation before approving.');
  else if(r.review)lines.push('Codex skips untrusted commands. Open /hooks in the interactive Codex CLI and review only commands you trust.');
  if(r.automation==='unknown'&&!r.warnings.length)lines.push('Host trust unavailable. No automatic execution was confirmed.');
  if(r.local){
    for(const [k,v] of Object.entries(r.local))lines.push((v?'PASS ':'FAIL ')+k);
    lines.push('Local tests use synthetic input. Actual chat execution remains unverified.');
  }
  if(r.automation==='eligible')lines.push('In Codex send “fg? FlawGate test”. Look for a blocked turn with a FlawGate version before any model reply.');
  if(!r.local&&r.hooks.length)lines.push('Chat execution has not been verified.');
  return lines.join('\n');
}
