import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { verifyRequirements } from '../core/requirements.mjs';

const script = fileURLToPath(new URL('./inspect.py',import.meta.url));
const text = x => typeof x==='string' && x.trim() && x.length<=256;
const valid = x => text(x) && /^[a-zA-Z0-9_-]+$/.test(x);

// Only synthetic data from an explicit one-shot plan. Never arm or infer a form action.
function journeyPlan(raw,requirements) {
  const tests=requirements.filter(r=>r.id==='journey');
  if (!tests.length && raw===undefined) return;
  if (!tests.length || !text(raw?.query) || !['search','choice','form'].every(key=>
      text(raw[key]) && !raw[key].includes('>>'))) throw Error('Provide a local search, radio choice and form for the buyer check.');
  const fields={}, names=new Set();
  for (const key of new Set(tests.flatMap(r=>r.fields))) {
    const pair=raw.fields?.[key];
    if (!valid(pair?.name) || names.has(pair.name) || !text(pair.value)) throw Error('Supply distinct expected form fields for the selection.');
    fields[key]={name:pair.name,value:pair.value};
    names.add(pair.name);
  }
  if (raw.query.toLowerCase().includes(fields.product.value.toLowerCase()))
    throw Error('Start with a need, without the expected product ID.');
  return {query:raw.query,search:raw.search,choice:raw.choice,form:raw.form,fields};
}

// Freeze the plan before arming. A repository file by itself cannot trigger a browser.
export function prepare(raw, requirements, base) {
  if (!valid(raw?.artifact) || !text(raw.revision)) throw Error('Specify artifact and revision.');
  const url = new URL(raw.url);
  if (url.protocol!=='http:' || url.hostname!=='127.0.0.1' || !url.port || url.username || url.password || url.search || url.hash)
    throw Error('Use an HTTP preview on 127.0.0.1 with an explicit port, without credentials, query or fragment.');
  const widths=raw.widths ?? {mobile:390,desktop:1440};
  const sizes=Object.entries(widths);
  if (Array.isArray(widths) || !sizes.length || sizes.length>6 || sizes.some(([key,n])=>!valid(key) ||
    !Number.isInteger(n) || n<240 || n>3840 || (key==='mobile' && n>600) || (key==='desktop' && n<960)))
    throw Error('Use one to six named viewport widths. Mobile must be <=600 and desktop >=960.');
  const gallery=requirements.filter(x=>x.id==='gallery');
  const anchors=new Set(gallery.map(x=>x.anchor).filter(Boolean));
  const journey=journeyPlan(raw.journey,requirements);
  if ((!gallery.length && !journey) || anchors.size>1 || anchors.has('gallery')) throw Error('Inspect one gallery with a single anchor at a time.');
  const selectors={};
  const keys=gallery.length ? ['root','gallery','anchor','images','group','controls','output'] : [];
  for(const key of keys) {
    const v=raw.selectors?.[key];
    if (!v && ['controls','output'].includes(key) && !raw.selectors?.controls && !gallery.some(r=>r.controls!=null)) continue;
    if (!text(v) || v.includes('>>')) throw Error('Provide simple CSS for '+key+'.');
    selectors[key]=v;
  }
  let zip;
  if (raw.package) {
    if (!gallery.length) throw Error('Package comparison requires a gallery.');
    const {zip:file,installed,sha256}=raw.package;
    if (!text(file) || !text(installed) || !/^[a-f0-9]{64}$/.test(sha256)) throw Error('Supply ZIP, installed root and expected SHA-256.');
    zip={zip:resolve(base,file),installed:resolve(base,installed),sha256};
  }
  const routes=raw.routes ?? [];
  if (!Array.isArray(routes) || routes.length>24 || routes.some(x=>!text(x) || !/^\/(?!\/)[a-z0-9_./~-]*$/i.test(x)))
    throw Error('Routes must be exact local paths without parameters.');
  const layout={mobileSwipe:gallery.some(r=>r.mobileSwipe),desktopRow:gallery.some(r=>r.desktopRow)};
  const plan={...layout,url:url.href,selectors,journey,widths,package:zip,routes:[...new Set(routes)]};
  return {artifact:raw.artifact,revision:raw.revision,plan,anchor:[...anchors][0] || 'anchor',
    requirements:requirements.map(({statement,text,source,provenance,...r})=>provenance?{...r,provenance:{id:provenance.id}}:r)};
}

export function collect(plan) {
  return new Promise((resolve,reject)=>{
    const child=execFile(process.platform==='win32'?'python':'python3',['-I',script],
      {cwd:dirname(script),windowsHide:true,timeout:45000,maxBuffer:512000,encoding:'utf8'},(err,out)=>{
        if (err) return reject(Error(err.code==='ENOENT'?'Install Python 3 for local inspection.':'Browser inspection failed or timed out.'));
        try {
          const rows=JSON.parse(out);
          if (rows.error==='dependency') throw Error('Install Python Playwright and Chrome for local inspection.');
          if (!Array.isArray(rows)) throw Error('Inspection unavailable. Check the local preview, selectors, Chrome and package paths.');
          resolve(rows);
        } catch(e) { reject(e); }
      });
    child.stdin.on('error',()=>{});
    child.stdin.end(JSON.stringify(plan));
  });
}

export async function inspect(job, observe=collect) {
  const {artifact,revision,requirements,anchor,plan}=job;
  const rows=await observe(plan);
  const observations=rows.map(row=>({...row,artifact,revision,
    visibleOrder:row.visibleOrder?.map(x=>x==='anchor'?anchor:x==='gallery'?'gallery':'#other')}));
  const surfaces=Object.keys(plan.widths);
  const routes=plan.routes;
  const result=verifyRequirements(requirements,observations,{artifact,revision,surfaces,routes});
  if (job.dependencies) {
    const changed=observations.some(row=>{
      const prev=job.dependencies[row.surface];
      return !prev || !row.assets || Object.keys({...prev,...row.assets}).some(k=>prev[k]!==row.assets[k]);
    });
    if (changed) {
      result.checks.push({id:'dependencies',state:'unverified',status:'unverified',issues:[],unknown:['shared resources']});
      result.complete=false;
      if (result.decision==='accept') result.decision='escalate';
    }
  }
  return {...result,basis:'local browser and optional package comparison',surfaces,routes,observations};
}
