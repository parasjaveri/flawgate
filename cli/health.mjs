import {spawnSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {runtimeSource} from './codex-hook.mjs';
import {ENGINE_VERSION as version} from '../core/engine.mjs';
import {checkSetup,describe} from './doctor.mjs';

async function manifest(){
  const {digest,sources}=await runtimeSource();
  return {version,digest,files:sources.map(([name])=>name)};
}

export async function portableDoctor(){
  const code=await readFile(new URL('./doctor.mjs',import.meta.url),'utf8');
  const body=code+'\nconst report = await checkSetup('+JSON.stringify(await manifest())+
    ");\nconsole.log(process.argv.includes('--json')?JSON.stringify(report):describe(report));\n";
  return '// FlawGate local doctor '+createHash('sha256').update(body).digest('hex')+'\n'+body;
}
export async function diagnose(opts={}){
  return checkSetup(await manifest(),{...opts,local:opts.test?localTests():undefined});
}
export function localTests() {
  // Execute only this package's entry point. Never run a command from hooks.json.
  function run(event) {
    const p=spawnSync(process.execPath,[fileURLToPath(new URL('./codex-entry.mjs',import.meta.url))],
      {input:JSON.stringify(event),encoding:'utf8',windowsHide:true,timeout:3000});
    try{return p.status===0?JSON.parse(p.stdout):null;}catch{return null;}
  }
  const submit=prompt=>run({hook_event_name:'UserPromptSubmit',prompt});
  const quiet=r=>JSON.stringify(r)==='{}';
  const check=submit('fg? FlawGate test');
  return {routineQuiet:quiet(submit('What is 2 + 2?')),
    decisionGuidance:!!submit('Should I sign a 3-year non-refundable vendor contract for $42,000 today?')?.hookSpecificOutput?.additionalContext,
    manualCheck:check?.decision==='block'&&check.reason?.includes(version)===true,
    idleStopQuiet:quiet(run({hook_event_name:'Stop'}))};
}

export async function healthCLI(cmd,flags){
  const result=await diagnose({test:cmd==='test'});
  console.log(flags.json?JSON.stringify(result,null,2):describe(result));
  if(result.local&&Object.values(result.local).includes(false))process.exitCode=1;
}
