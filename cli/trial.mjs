// Explicit local trial on two supplied standalone HTML fixtures. Never called
// by hooks. Pass only the synthetic plan and file contents to a fresh browser.
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { lstat, readFile } from 'node:fs/promises';

const script = fileURLToPath(new URL('./continuity.py', import.meta.url));
const small = x => typeof x === 'string' && x.trim().length > 0 && x.length <= 128;
const selector = x => small(x) && /^[.#]?[a-zA-Z][\w-]*$/.test(x);
const row = r => small(r?.id) && Number.isSafeInteger(r?.value);
// Windows PowerShell can redirect a printed plan as marked UTF-16.
// Decode only supported JSON encodings, never silently replace broken IDs.
export function parseTrialJSON(bytes) {
  const encoding = bytes[0]===0xff && bytes[1]===0xfe ? 'utf-16le' :
    bytes[0]===0xfe && bytes[1]===0xff ? 'utf-16be' : 'utf-8';
  return JSON.parse(new TextDecoder(encoding,{fatal:true}).decode(bytes));
}
async function readLocal(path, limit, json = false) {
  const entry = await lstat(path);
  if (!entry.isFile() || entry.size > limit) throw Error('Supply a regular local file within the size limit.');
  const bytes = await readFile(path);
  if (bytes.length > limit) throw Error('File exceeds the size limit.');
  return json ? parseTrialJSON(bytes) : bytes.toString('utf8').replace(/^\uFEFF/, '');
}

// These messages contain only fixed field names and actions. Filesystem and
// browser exceptions can include paths, document contents and record values.
export class TrialIssue extends Error {
  constructor(field, message, stage='plan') {
    super(message);
    this.result = {status:'unverified', complete:false, stage, field, reason:message,
      basis:'local trial setup'};
  }
}

// A misspelled optional selector can silently remove a requested check.
// Keep the error actionable without returning a caller-supplied key or value.
function knownKeys(obj, allowed, field) {
  if (obj && Object.keys(obj).some(key=>!allowed.includes(key)))
    throw new TrialIssue(field,'Unsupported plan field. Check spelling and scope. Allowed keys here are ' + allowed.join(', ') + '.');
}

async function fixture(path, cfg, field) {
  try { return await readLocal(join(dirname(path),cfg[field]), 1048576); }
  catch { throw new TrialIssue(field, 'Check that the named HTML file is readable, beside the plan and at most 1 MiB.'); }
}

export async function collectTrial(path) {
  let cfg;
  try { cfg = await readLocal(path, 32768, true); }
  catch { throw new TrialIssue('plan','Supply a local trial JSON file up to 32 KiB in UTF-8 or UTF-16 with a byte order mark.'); }
  for (const key of ['before','after']) {
    const name=cfg?.[key];
    if (!small(name) || !/^[a-z0-9][a-z0-9_.-]*\.html$/i.test(name))
      throw new TrialIssue(key,'Use simple sibling HTML filenames without folders.');
  }
  knownKeys(cfg,['before','after','store','fields','selectors','afterSelectors','seed','first','second','amountFormat','secondGesture'],'plan');
  knownKeys(cfg.fields,['id','value'],'fields');
  if (cfg.before.toLowerCase() === cfg.after.toLowerCase())
    throw new TrialIssue('after','Choose a different HTML file for the upgraded app.');
  if (!small(cfg.store)) throw new TrialIssue('store','Name the localStorage key that holds the records.');
  for (const key of ['id','value']) {
    if (!small(cfg.fields?.[key]) || (key==='value' && cfg.fields.id===cfg.fields.value))
      throw new TrialIssue('fields.'+key,'Supply distinct storage field names for the ID and integer value.');
  }
  if (cfg.amountFormat !== undefined && !['integer','decimal2'].includes(cfg.amountFormat))
    throw new TrialIssue('amountFormat','Use integer or decimal2. Keep plan and storage values in integer units.');
  if (cfg.secondGesture !== undefined && cfg.secondGesture !== 'doubleClick')
    throw new TrialIssue('secondGesture','Omit this option for one click or use doubleClick on the second addition.');
  const s=cfg.selectors;
  const required=['id','value','add','rows','label','amount'];
  const roles=[...required,'total','warning','retry','busy','remove'];
  knownKeys(s,roles,'selectors');
  for (const key of roles) {
    if ((required.includes(key) || s?.[key] !== undefined) && !selector(s?.[key]))
      throw new TrialIssue('selectors.'+key,'Use a single ID, class or tag selector for this element.');
  }
  if (!!s.warning !== !!s.retry)
    throw new TrialIssue(s.warning?'selectors.retry':'selectors.warning','Provide both a conflict warning and a retry control.');
  if (cfg.afterSelectors !== undefined) {
    const changes=cfg.afterSelectors;
    if (!changes || typeof changes !== 'object' || Array.isArray(changes) ||
        Object.keys(changes).some(key=>!roles.includes(key)))
      throw new TrialIssue('afterSelectors','Use only the supported input, action or list selector roles.');
    for (const key of Object.keys(changes)) {
      if (!selector(changes[key]))
        throw new TrialIssue('afterSelectors.'+key,'Use a single ID, class or tag selector for the upgraded app.');
    }
    const next={...s,...changes};
    if (!!next.warning !== !!next.retry)
      throw new TrialIssue('afterSelectors','Provide both the warning and retry selectors for the upgraded app.');
  }
  if (!Array.isArray(cfg.seed) || cfg.seed.length < 1 || cfg.seed.length > 12)
    throw new TrialIssue('seed','Supply between one and twelve original test records.');
  const ids=new Set();
  const removing=cfg.first?.remove !== undefined;
  const edits=removing ? [] : [['first',cfg.first]];
  for (const [field,r] of [...cfg.seed.map(r=>['seed',r]),...edits,['second',cfg.second]]) {
    if (r?.remove !== undefined)
      throw new TrialIssue(field,'Only the first edit can request a removal.');
    knownKeys(r,['id','value'],field);
    if (!row(r) || ids.has(r.id))
      throw new TrialIssue(field,'Use a distinct synthetic string ID and an integer value for each test record.');
    ids.add(r.id);
  }
  if (removing) {
    if (Object.keys(cfg.first).length !== 1 || !cfg.seed.some(r=>r.id===cfg.first.remove))
      throw new TrialIssue('first','For a removal supply only remove with one exact seed ID.');
    if (!(cfg.afterSelectors?.remove || s.remove))
      throw new TrialIssue('selectors.remove','Name one remove button within the upgraded row.');
  } else if (cfg.afterSelectors?.remove || s.remove) {
    throw new TrialIssue('first','Use a remove selector only with an explicit first removal.');
  }
  const before = await fixture(path,cfg,'before');
  const after = await fixture(path,cfg,'after');
  return new Promise((resolve,reject)=>{
    const child=execFile(process.platform==='win32'?'python':'python3',['-I',script],
      {cwd:dirname(script),windowsHide:true,timeout:60000,maxBuffer:1048576,encoding:'utf8'},(err,out)=>{
        if (err) return reject(Error('Local trial unavailable. Check Python, Playwright and Chromium.'));
        let data;
        try { data=JSON.parse(out); } catch { return reject(Error('Could not read trial observations.')); }
        if (data?.error==='trial')
          return reject(new TrialIssue(data.field,data.reason,data.stage));
        if (data?.error==='dependency') return reject(Error('Install Python Playwright and its Chromium browser.'));
        if (!Array.isArray(data?.events)) return reject(Error('Incomplete trial. Check the fixtures, seed, offline operation and selectors.'));
        resolve(data);
      });
    child.stdin.on('error',()=>{});
    child.stdin.end(JSON.stringify({config:cfg,before,after}));
  });
}
