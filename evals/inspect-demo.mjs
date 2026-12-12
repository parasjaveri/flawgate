// Optional real-browser integration test. Use a throwaway Codex profile and a loopback site.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const cwd=await mkdtemp(join(tmpdir(),'flawgate browser '));
const env={...process.env,CODEX_HOME:join(cwd,'profile'),CODEX_THREAD_ID:'integration'};
const cli=fileURLToPath(new URL('../cli/index.mjs',import.meta.url));
const run=(args,input='',expected=0)=>new Promise((resolve,reject)=>{
  const child=execFile(process.execPath,args,{env,cwd,timeout:60000},(err,out,stderr)=>{
    if ((err?.code||0)!==expected) return reject(Error(stderr+out));
    try { resolve(JSON.parse(out)); } catch(e){reject(e);}
  });
  child.stdin.end(input);
});
const svg=i=>'<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50"><text y="23">'+i+'</text></svg>';
const ids=[1,2,3,4];
let defect='';
const server=createServer((req,res)=>{
  if (req.url!=='/') {
    res.setHeader('Content-Type','image/svg+xml');
    return res.end(svg(req.url.slice(1)));
  }
  res.setHeader('Content-Type','text/html');
  res.end('<main><section id="hero">'+(defect==='links'?'Hero':'<a href="/catalog/">Equipment</a>')+'</section>'+
    (defect==='order'?'<aside>Ticker</aside>':'')+
    '<section id="gallery"><div class="photos">'+ids.map(i=>'<img src="/'+i+'"'+(defect==='count'&&i>1?' hidden':'')+'>').join('')+
    '</div><button type="button" onclick="this.setAttribute(&quot;aria-pressed&quot;,&quot;true&quot;);document.querySelector(&quot;output&quot;).innerText=&quot;Expanded&quot;">Show</button><output>Closed</output></section></main>');
});
try {
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const file=(name,value)=>writeFile(join(cwd,name),JSON.stringify(value));
  const plan={project:'demo',scope:'home',artifact:'preview',revision:'one',routes:['/catalog/'],url:'http://127.0.0.1:'+server.address().port+'/',
    selectors:{root:'main',gallery:'#gallery',anchor:'#hero',group:'.photos',images:'img',controls:'button',output:'output'}};
  await file('plan.json',plan);
  await file('base.json',{items:ids.map(i=>createHash('sha256').update(svg(i)).digest('hex'))});
  const scope=['--project','demo','--scope','home','--record','record.json'];
  await run([cli,'project','remember','Keep all four original photos together immediately after the hero with one interactive control on mobile and desktop.',
    '--kind','website','--id','photos','--baseline','base.json',...scope]);
  const install=await run([cli,'codex','install','--user','--json']);
  const command=JSON.parse(await readFile(install.path)).hooks.Stop[0].hooks[0].command;
  const entry=command.match(/["']([^"']+codex-entry\.mjs)["']$/)[1];
  const stop=(retry=false)=>run([entry],JSON.stringify({hook_event_name:'Stop',cwd,session_id:env.CODEX_THREAD_ID,stop_hook_active:retry}));
  const arm=()=>run([cli,'project','arm',...scope,'--file','plan.json']);
  assert.deepEqual(await stop(),{});
  for(const [mode,pattern] of [['order',/section order/],['count',/photo count/],['links',/first-screen links/]]) {
    defect=mode;
    await arm();
    const first=await stop();
    assert.equal(first.decision,'block',JSON.stringify(first));
    assert.match(first.reason,pattern);
    defect='';
    const next=await stop(true);
    assert.match(next.systemMessage,/verified/);
    assert.deepEqual(await stop(),{});
    console.log(mode,'detected, one retry requested, repaired page verified, no pending check');
  }
} finally {
  server.close();
  await rm(cwd,{recursive:true,force:true});
}
