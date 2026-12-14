// Local evidence is advisory. No free-form text from disk reaches a model.
import { createHash, randomBytes } from 'node:crypto';
import { homedir } from 'node:os';
import { resolve, join } from 'node:path';
import { mkdir, lstat, readFile, writeFile, rename, unlink, realpath, stat } from 'node:fs/promises';
import { deflateRawSync, inflateRawSync } from 'node:zlib';

const hints = Object.freeze({
  persistence:'Reopen the saved data and compare records and totals.',
  concurrent:'Test two open writers and retain both edits after reopening.',
  recovery:'Reject a failed save visibly. Keep the draft and retry exactly once.',
  export:'Check the downloaded data against the latest saved records, including duplicates.',
  access:'Verify permitted access and check that private data stays scoped.',
  layout:'Check keyboard navigation, narrow screens and a long label.',
  compatibility:'Load old data before the upgrade and test rollback on a copy.',
  delivery:'Verify the packaged revision independently before claiming delivery.'
});
const rules = {
  persistence:/\b(save|storage|records?|persist\w*|data|expenses?)\b/i,
  concurrent:/\b(tabs?|shared|concurrent|writers?|multiuser|sync)\b/i,
  recovery:/\b(retry|interrupted|quota|storage|save|offline)\b/i,
  export:/\b(import|export|backup|download|csv|json)\b/i,
  access:/\b(permissions?|accounts?|privacy|sharing|access)\b/i,
  layout:/\b(design|redesign|layout|mobile|interface|accessibility)\b/i,
  compatibility:/\b(migrat\w*|upgrad\w*|legacy|backward\w*|rollback)\b/i,
  delivery:/\b(publish|release|ship|deployment|push)\b/i
};
const hash = b => createHash('sha256').update(b).digest('hex');
const magic = Buffer.from('FGM1');
const day = 86400000;
const limit = 256;
const missing = e => { if(e.code!=='ENOENT') throw e; return null; };
function ensure(ok){ if(!ok) throw Error('Invalid test memory or options. Check the scope, kind, digest and retention.'); }
const validHash = x=>typeof x==='string' && /^[a-f0-9]{64}$/.test(x);
const known = x=>typeof x==='string' && Object.hasOwn(hints,x);
const fields=['artifact','suite','environment','input'];
export function fingerprint(context) {
  ensure(context && fields.every(k=>validHash(context[k])));
  return hash(JSON.stringify(fields.map(k=>context[k])));
}
async function address(cwd,create){
  const dir=await realpath(cwd);
  const info=await stat(dir,{bigint:true});
  ensure(info.isDirectory());
  const id=hash(JSON.stringify([dir,String(info.dev),String(info.ino),String(info.birthtimeNs)]));
  let base=resolve(process.env.CODEX_HOME || join(homedir(),'.codex'));
  for(const seg of ['flawgate','test-memory']){
    base=join(base,seg);
    if(create) await mkdir(base,{recursive:true,mode:0o700});
    const meta=await lstat(base).catch(missing);
    if(meta) ensure(meta.isDirectory() && !meta.isSymbolicLink());
  }
  return {id,file:join(base,id+'.fgm')};
}
function validRow(r) {
  return r && known(r.kind) && validHash(r.test) && validHash(r.id) &&
    (r.previous===null || validHash(r.previous)) && Number.isSafeInteger(r.at) &&
    Number.isSafeInteger(r.until) && r.until>r.at && r.until-r.at<=365*day &&
    (r.state==='protect' ? r.context===null : ['pass','fail','unknown'].includes(r.state) &&
     r.key===fingerprint(r.context)) &&
    r.id===hash(JSON.stringify([r.kind,r.test,r.state,r.key,r.at,r.until,r.previous]));
}
async function read(loc) {
  const meta=await lstat(loc.file).catch(missing);
  if(!meta)return [];
  ensure(meta.isFile() && meta.size<=512000 && meta.nlink===1);
  const data=await readFile(loc.file);
  ensure(data.subarray(0,4).equals(magic) && hash(data.subarray(36))===data.subarray(4,36).toString('hex'));
  const store=JSON.parse(inflateRawSync(data.subarray(36),{maxOutputLength:512000}));
  ensure(store.project===loc.id && Array.isArray(store.rows) && store.rows.length<=limit && store.rows.every(validRow));
  return store.rows;
}
async function save(loc,rows){
  if(!rows.length){await unlink(loc.file).catch(missing);return;}
  const data=deflateRawSync(JSON.stringify({project:loc.id,rows}));
  const tmp=loc.file+'.'+randomBytes(12).toString('hex');
  await writeFile(tmp,Buffer.concat([magic,Buffer.from(hash(data),'hex'),data]),{mode:0o600,flag:'wx'});
  try {await rename(tmp,loc.file);} finally {await unlink(tmp).catch(missing);}
}
function latest(rows,now){
  const map=new Map();
  for(const r of rows)map.set(r.test,r);
  return [...map.values()].filter(r=>r.until>now);
}
function describe(r){
  return {kind:r.kind,state:r.state,id:r.id,previous:r.previous,at:r.at,until:r.until,lookup:r.key,advice:hints[r.kind]};
}
function testID(kind,name='default',protect=false){
  ensure(known(kind) && typeof name==='string' && /^[\w.-]{1,64}$/.test(name));
  return hash([kind,name,protect?'policy':'test'].join('/'));
}
export async function evidence(action,opts={},cwd=process.cwd()){
  const mutates=['record','protect','forget','clear'].includes(action);
  const allowed={
    record:['kind','name','days','state',...fields], protect:['kind','name','days'],
    lookup:['kind','name',...fields], forget:['kind','name'], clear:['confirm'], summary:[], history:['kind','name']
  };
  ensure(Object.hasOwn(allowed,action) && Object.keys(opts).every(k=>allowed[action].includes(k)));
  if(action==='clear')ensure(opts.confirm==='this-project');
  const loc=await address(cwd,mutates);
  const lock=loc.file+'.lock';
  if(mutates)await writeFile(lock,'',{flag:'wx',mode:0o600});
  try {
    let rows=await read(loc);
    const now=Date.now();
    const current=latest(rows,now);
    if(action==='summary')return {active:current.map(describe),project:loc.id,advisory:true};
    if(action==='clear'){await save(loc,[]);return {removed:rows.length};}
    const test=testID(opts.kind,opts.name,action==='protect');
    const old=current.find(r=>r.test===test);
    if(action==='history')return rows.filter(r=>r.test===test && r.until>now).map(describe);
    if(action==='lookup'){
      const key=fingerprint(opts);
      const hit=old?.key===key && old.state!=='unknown';
      return {hit,prior:hit?describe(old):null,freshVerificationRequired:true};
    }
    if(action==='forget'){
      const ids=new Set([test,testID(opts.kind,opts.name,true)]);
      const kept=rows.filter(r=>!ids.has(r.test));
      await save(loc,kept);
      return {removed:rows.length-kept.length};
    }
    const days=Number(opts.days??(action==='protect'?30:7));
    ensure(typeof opts.days!=='boolean' && Number.isInteger(days) && days>=1 && days<=365);
    const state=action==='protect'?'protect':opts.state;
    ensure(action==='protect'||['pass','fail','unknown'].includes(state));
    const context=action==='protect'?null:Object.fromEntries(fields.map(k=>[k,opts[k]]));
    const key=context?fingerprint(context):null;
    const r={kind:opts.kind,state,test,context,key,at:now,until:now+day*days,previous:old?.id??null};
    r.id=hash(JSON.stringify([r.kind,r.test,r.state,r.key,r.at,r.until,r.previous]));
    ensure(validRow(r));
    // Drop the whole expired chain. A shorter-lived correction never revives an older result.
    const active=new Set(current.map(x=>x.test));
    rows=rows.filter(x=>active.has(x.test)&&x.until>now);
    rows.push(r);
    if(rows.length>limit){
      const heads=new Set(latest(rows,now).map(x=>x.id));
      const drop=rows.findIndex(x=>!heads.has(x.id));
      if(drop===-1)throw Error('Memory full. Forget an obsolete test first.');
      rows.splice(drop,1);
    }
    await save(loc,rows);
    return describe(r);
  } finally { if(mutates)await unlink(lock).catch(missing); }
}
export async function recall(prompt,cwd) {
  if(typeof prompt!=='string'||prompt.length>4000||!cwd||
     !/\b(add|fix|build|change|ship|check|review|update|redesign|upgrade|migrate|publish|improve|push|test|implement)\b/i.test(prompt) ||
     /^(translate|explain|what is|summarize|define|write a poem)\b/i.test(prompt.trim()))return '';
  const kinds=Object.keys(rules).filter(k=>rules[k].test(prompt));
  if(!kinds.length)return '';
  const rows=latest(await read(await address(cwd,false)),Date.now());
  const priority={fail:0,protect:1,unknown:2};
  const release=kinds.includes('delivery');
  const relevant=rows.filter(r=>(release||kinds.includes(r.kind))&&r.state!=='pass')
      .sort((a,b)=>priority[a.state]-priority[b.state] || b.at-a.at);
  const notes=[...new Set(relevant.map(r=>hints[r.kind]))].slice(0,2);
  return notes.length?'Local project checks, advisory only. '+notes.join(' '):'';
}
// Callers supply observations for one deterministic development test at a time.
// Unknowns and missing evidence must be run. Validation never uses a cached answer.
export async function runCheck({phase,kind,name,context,cwd,execute}){
  ensure(['development','validation','release'].includes(phase) && typeof execute==='function');
  const query={kind,name,...Object.fromEntries(fields.map(k=>[k,context[k]]))};
  const prior=await evidence('lookup',query,cwd);
  if (phase==='development' && prior.hit)
    return {state:prior.prior.state,cached:true,observed:false,id:prior.prior.id};
  let state='unknown';
  try {
    const verdict=await execute();
    if(verdict===true)state='pass';
    else if(verdict===false)state='fail';
  } catch(error) {
    await evidence('record',{...query,state},cwd);
    throw error;
  }
  const recorded=await evidence('record',{...query,state},cwd);
  return {state,cached:false,observed:state!=='unknown',id:recorded.id};
}
export async function evidenceCLI(args,flags){
  if(args.length!==1)throw Error('Choose a test-memory operation.');
  console.log(JSON.stringify(await evidence(args[0],flags)));
}
