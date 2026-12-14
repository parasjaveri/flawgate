// Opt-in per-folder notes. Callers explicitly choose every record name.
import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readFile,realpath,rename,unlink,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {deliver} from '../core/delivery.mjs';

export async function remember(query,flags,{cwd=process.cwd(),home=homedir(),now=Date.now()}={}) {
  const actions=['remember','resume','forget','inspect_memory'].filter(k=>flags[k]!==undefined);
  if(actions.length!==1) throw Error('Choose one memory operation.');
  const op=actions[0],name=flags[op];
  if(typeof name!=='string'||!/^[a-z0-9_-]{1,48}$/i.test(name)) throw Error('Use a short alphanumeric decision name.');
  const key=createHash('sha256').update(await realpath(cwd)).update('\0').update(name).digest('hex');
  const dir=join(home,'.flawgate','decisions'),file=join(dir,key+'.json');
  async function remove(){await unlink(file).catch(e=>{if(e.code!=='ENOENT')throw e;});}
  if(op==='forget'){await remove();return {action:'forgotten',text:'Local record removed.'};}
  let saved;
  try{saved=JSON.parse(await readFile(file,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e;}
  if(saved && (!Number.isSafeInteger(saved.expires)||saved.expires<=now)){await remove();saved=null;}
  if(op==='remember'){
    if(saved)throw Error('Name already in use. Resume or forget it first.');
    if(!query || flags.reply!==undefined || deliver(query).action!=='clarify')throw Error('Start with an open selection question only.');
    saved={query,replies:[],expires:now+7*86400000};
  }else{
    if(!saved)throw Error('No unexpired decision in this folder with that name.');
    if(op==='inspect_memory')return {action:'inspect',text:JSON.stringify(saved)};
    if(query)throw Error('Use --reply to update this decision.');
    if(flags.reply!==undefined){
      const s=flags.reply;
      if(typeof s!=='string'||!s.trim()||s.length>1000)throw Error('Reply must contain 1 to 1000 characters.');
      if(/^(?:new (?:project|client|topic)|start over|forget)\b/i.test(s.trim()))throw Error('Start a separate decision for a new subject.');
      saved.replies.push(s);
    }
  }
  const reply=saved.replies.join('\nUpdate (prefer the latest correction): ')||undefined;
  const result=deliver(saved.query,{reply});
  if(op==='remember'||flags.reply!==undefined){
    await mkdir(dir,{recursive:true,mode:0o700});
    const tmp=join(dir,randomUUID()+'.tmp');
    try{
      await writeFile(tmp,JSON.stringify(saved),{flag:'wx',mode:0o600});
      await rename(tmp,file);
    }finally{await unlink(tmp).catch(()=>{});}
  }
  return {...result,expires:new Date(saved.expires).toISOString()};
}
