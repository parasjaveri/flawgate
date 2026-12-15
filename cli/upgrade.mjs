import {readFile,writeFile,lstat,mkdir,rename,unlink,chmod} from 'node:fs/promises';
import {dirname,join,basename,resolve} from 'node:path';
import {homedir} from 'node:os';
import {legacy} from './legacy.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {ENGINE_VERSION as version} from '../core/engine.mjs';
import {runFlawGateInit} from './init.mjs';
import {parseHooks} from './doctor.mjs';
import {owns,snapshot,sameLauncher} from './codex-hook.mjs';

const start='<!-- FLAWGATE:START -->',end='<!-- FLAWGATE:END -->';
const conflict=p=>new Error('Kept your edits in '+p+'. Cannot merge safely. Compare with the bundled file before retrying.');
async function existing(path){
  try{
    const stat=await lstat(path);
    if(!stat.isFile()||stat.isSymbolicLink())throw conflict(path);
    const bytes=await readFile(path);
    const text=bytes.toString('utf8');
    if(!bytes.equals(Buffer.from(text)))throw conflict(path);
    return text;
  }catch(e){if(e.code==='ENOENT')return null;throw e;}
}

// Only replace known original lines. Extra paragraphs, headings and private notes
// stay in their original positions. Stop before writing if a template line changed.
export function mergeTemplate(old,content,file) {
  if(old===content)return old;
  const bom=old.startsWith('\uFEFF')?'\uFEFF':'';
  const eol=old.includes('\r\n')?'\r\n':'\n';
  const current=old.slice(bom.length).replaceAll('\r\n','\n');
  const target=content.replaceAll('\r\n','\n');
  if(current===target)return old;
  const hash=createHash('sha256').update(current.replace(/4\.0\.[0-6]\b/g,'4.0.x')).digest('hex');
  if(legacy.has(hash)||hash==='a2f706f1e6c152a4ed655c09c4b3e45ce4efc898ff95683295c96591161fa502')return bom+target.replaceAll('\n',eol);
  const match=current.match(/(?:FlawGate Always-On Layer \(|FlawGate(?: Marketing| Foresight)? )v(\d+\.\d+\.\d+(?:-[\w.-]+)?)(?![\d.-])/);
  if(!match||!['5.0.0','5.1.0','5.2.0','5.2.1-preview.1','5.2.1','5.2.2',version].includes(match[1]))throw conflict(file);
  const prior=match[1];
  const lines=current.split('\n');
  const expected=target.split('\n');
  let cursor=0;
  for(let i=0;i<expected.length;i++){
    const line=expected[i];
    if(!line)continue;
    if(line==='## Adaptive collection checks' && prior!==version){
      const stop=expected.indexOf('## Round Table and Foresight',i)
      if(stop<0)throw conflict(file)
      const anchor=lines.indexOf(expected[stop],cursor)
      if(anchor<0)throw conflict(file)
      if(!lines.includes(line)){
        const extra=expected.slice(i,stop).map(v=>v.replaceAll(version,prior))
        if(extra.some(v=>v.startsWith('## ')&&lines.includes(v)))throw conflict(file)
        lines.splice(anchor,0,...extra)
      }
    }
    if(line.startsWith('For a shared link or QR code,') && !lines.some(s=>s.startsWith('For a shared link or QR code,'))) {
      lines.splice(cursor,0,'',line);
    }
    if(line.startsWith('For a FlawGate setup check,')){
      // Recognize the exact earlier 5.2 preview, leaving edited instructions alone.
      const preview=lines.findIndex(s=>createHash('sha256').update(s).digest('hex')==='e16ecc7a89c36d051676ac42f6e8624a01b268329f457102162814b1d78ca2ef');
      if(preview>=0)lines[preview]=line;
      if(!lines.some(s=>s.startsWith('For a FlawGate setup check,')))lines.splice(cursor,0,'',line);
    }
    if(prior==='5.0.0'&&line==='## Lead with the product and the first action'){
      const until=expected.indexOf('## Show what the customer would otherwise discover too late',i);
      if(until<0)throw conflict(file);
      const from=lines.includes(line)?expected.indexOf('## From first impression to repeat use',i):i;
      if(!lines.includes(expected[from])){
        const anchor=lines.indexOf(expected[until],cursor);
        if(anchor<0||from<0)throw conflict(file);
        lines.splice(anchor,0,...expected.slice(from,until).map(v=>v.replaceAll(version,prior)));
      }
    }
    let before=line.replaceAll(version,prior);
    // Recognise the exact earlier marketing byline without overwriting custom descriptions.
    if(line.startsWith('description: "FlawGate Marketing v') && !lines.includes(before)){
      const previous=before.slice(0,-1)+' By Paras Javeri."';
      if(lines.includes(previous))before=previous;
    }
    if(line.startsWith('For hardware selection, run') && !lines.includes(before)){
      const prev=lines.find(v=>createHash('sha256').update(v).digest('hex')==='339efa284ce6e73d0408ee93a0573278439bb1bf2a6906b861147cd3707eac7b');
      before=prev??"Use the connected FlawGate MCP tools when available. Without MCP, use the installed FlawGate CLI or `npx -y flawgate@VERSION` with the run or grade command. Pass the user's text as a single argument without shell interpolation. Choose one route per request.".replace('VERSION',prior);
    }
    if(line.startsWith('Before a pitch or demo,') && expected[i+2]?.startsWith('Can a newcomer explain')){
      const pos=lines.findIndex(v=>createHash('sha256').update(v).digest('hex')==='ebfec57043ef3b050d97b834d26f62690ba04f90b122cb6d1b25e23f7be9b42f');
      if(pos>=cursor)lines.splice(pos,1,line,'',expected[i+2]);
    }
    if(prior==='5.0.0'&&line.startsWith('description: "FlawGate Marketing v'))
      before='description: "FlawGate Marketing v5.0.0 reviews positioning, first use and plain-English copy for homepages, READMEs, pitches, social cards and launch posts. By Paras Javeri."';
    if(prior==='5.0.0'&&line.includes('Position a product, improve conversion'))
      before='  short_description: "Make product copy clearer for first-time readers."';
    const idx=lines.indexOf(before,cursor);
    if(idx<0)throw conflict(file);
    lines[idx]=line;
    cursor=idx+1;
  }
  return bom+lines.join(eol);
}

async function hookPlan(dir) {
  const filePath=join(dir,'hooks.json');
  const before=await existing(filePath);
  if(before===null)return;
  const config=parseHooks(before);
  const command=await snapshot(dir,true);
  let count=0,changed=false;
  for(const event of ['UserPromptSubmit','Stop']){
    for(const group of config.hooks?.[event]||[])for(const h of group.hooks||[]){
      if(!owns(h))continue;
      count++;
      // Leave matchers, custom timeouts, scopes and disabled choices alone.
      if(h.command!==command){
        if(!sameLauncher(h.command,command))throw conflict(filePath);
        h.command=command;
        changed=true;
      }
    }
  }
  if(!count)return;
  if(!changed){
    try{await snapshot(dir,true,true);return {filePath,kind:'codex-hook',before,content:before};}
    catch{throw new Error('Runtime missing or changed in '+dir+'. Inspect it before running codex install again.');}
  }
  return {filePath,kind:'codex-hook',before,content:JSON.stringify(config,null,2)+'\n',dir};
}

async function replace(path,from,to){
  const tmp=path+'.'+randomUUID()+'.tmp';
  await mkdir(dirname(path),{recursive:true});
  if(from===null)return writeFile(path,to,{flag:'wx',mode:0o600});
  try{
    await writeFile(tmp,to,{flag:'wx',mode:0o600});
    await chmod(tmp,(await lstat(path)).mode&0o777);
    if(await existing(path)!==from)throw new Error('File changed since preview: '+path);
    await rename(tmp,path);
  }finally{await unlink(tmp).catch(()=>{});}
}

export async function installPlans(plans,{homeDir=homedir(),dryRun=false,init=false,hookDirs=[]}={}){
  const included=[];
  for(const plan of plans){
    const {filePath,kind}=plan;
    const before=await existing(filePath);
    if(plan.base!==undefined&&plan.base!==before)throw new Error('File changed during setup. Retry with the latest edits: '+filePath);
    if(!init&&before===null){
      if(kind!=='codex-doctor'||!await existing(join(dirname(dirname(filePath)),'SKILL.md')))continue;
    }
    let content=plan.content;
    if(before!==null){
      if(kind.endsWith('always-on-rule')){
        if(!init&&!before.includes(start)&&!before.includes(end))continue;
        if(before.includes(start)||before.includes(end)){
          if(before.split(start).length!==2||before.split(end).length!==2||before.indexOf(start)>before.indexOf(end))throw conflict(filePath);
          const oldBlock=before.slice(before.indexOf(start),before.indexOf(end)+end.length);
          const fresh=content.slice(content.indexOf(start),content.indexOf(end)+end.length);
          if(!init||oldBlock.includes('## FlawGate Always-On Layer (v')){
            const merged=mergeTemplate(oldBlock,fresh,filePath);
            content=content.replace(fresh,()=>merged);
          }
        }
      }else if(kind==='codex-doctor'){
        const body=before.slice(before.indexOf('\n')+1);
        if(before.split('\n')[0]!=='// FlawGate local doctor '+createHash('sha256').update(body).digest('hex'))throw conflict(filePath);
      }else content=mergeTemplate(before,content,filePath);
    }
    included.push({filePath,kind,before,content});
    plan.content=content;
  }
  for(const dir of new Set(hookDirs)){
    const plan=await hookPlan(dir);
    if(plan)included.push(plan);
  }
  const changes=included.filter(x=>x.content!==x.before);
  const result={version,dryRun,found:included.length,changed:changes.length,
    hooksChanged:changes.filter(x=>x.dir).length,files:changes.map(x=>x.filePath)};
  if(!changes.length||dryRun)return result;
  const prior=changes.filter(x=>x.before!==null);
  if(prior.length){
    const backup=join(homeDir,'.flawgate','backups',Date.now()+'-'+randomUUID());
    await mkdir(backup,{recursive:true,mode:0o700});
    result.backup=backup;
    const index=[];
    for(const [i,x] of prior.entries()){
      const name=i+'-'+basename(x.filePath);
      await writeFile(join(backup,name),x.before,{flag:'wx',mode:0o600});
      index.push({name,path:x.filePath});
    }
    await writeFile(join(backup,'index.json'),JSON.stringify(index,null,2),{flag:'wx',mode:0o600});
  }
  for(const x of changes)if(x.dir)await snapshot(x.dir,false);
  const applied=[];
  try{
    for(const x of changes){
      await replace(x.filePath,x.before,x.content);
      applied.push(x);
      if(await existing(x.filePath)!==x.content)throw new Error('Could not verify '+x.filePath);
    }
  }catch(e){
    const check=[];
    for(const x of applied.reverse()){
      try{
        if(await existing(x.filePath)!==x.content){check.push(x.filePath);continue;}
        if(x.before===null)await unlink(x.filePath);
        else await replace(x.filePath,x.content,x.before);
      }catch{check.push(x.filePath);}
    }
    throw new Error(e.message+(check.length?' Check these files manually: '+check.join(', '):' Earlier changes rolled back.')+
      (result.backup?' Backup: '+result.backup:''));
  }
  return result;
}

export async function update({target='all',dryRun=false,cwd=process.cwd(),homeDir=homedir(),
  codexHome=process.env.CODEX_HOME||join(homeDir,'.codex')}={}){
  if(typeof target!=='string'||!target.trim())throw new Error('Choose an update target.');
  target=target.trim().toLowerCase();
  const plans=await runFlawGateInit({target,cwd,homeDir,dryRun:true,planOnly:true,
    foresight:['all','antigravity'].includes(target)});
  const hookDirs=['codex','all'].includes(target)?[resolve(codexHome),join(cwd,'.codex')]:[];
  return installPlans(plans,{homeDir,dryRun,hookDirs});
}
export async function updateCLI(flags){
  const result=await update({target:flags.target,dryRun:!!flags.dry_run});
  if(!result.dryRun&&result.found&&['all','codex'].includes((flags.target??'all').trim().toLowerCase())){
    const {diagnose}=await import('./health.mjs');
    result.codex=await diagnose();
  }
  if(flags.json)return console.log(JSON.stringify(result,null,2));
  console.log('FlawGate '+version+' · '+(result.dryRun?'preview':'update'));
  if(!result.found)return console.log('No existing FlawGate files here. For Codex run npx -y flawgate@latest init --target codex.');
  console.log(result.changed?result.changed+(result.changed===1?' file ':' files ')+(result.dryRun?'would change':'updated')+'.':'Already up to date.');
  if(result.dryRun)for(const file of result.files)console.log(file);
  if(result.backup)console.log('Backup: '+result.backup);
  if(result.hooksChanged)console.log('Optional hook commands change. Codex may require review in /hooks.');
  if(result.codex){
    const {describe}=await import('./doctor.mjs');
    console.log(describe(result.codex));
  }
}
