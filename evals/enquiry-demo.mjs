// A synthetic catalogue. All search, selection and handoff stay in this local process.
import {createServer} from 'node:http';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const run=promisify(execFile);
const dir=await mkdtemp(join(tmpdir(),'fg-enquiry-'));
const cli=fileURLToPath(new URL('../cli/index.mjs',import.meta.url));
const scope=['--record','rules.json','--project','demo','--scope','catalogue'];
async function project(cmd,args,exit=0){
  const res=await run(process.execPath,[cli,'project',cmd,...args,...scope],{cwd:dir,timeout:48000})
    .catch(e=>{if(e.code!==exit)throw e;return e;});
  assert.equal(res.code??0,exit);
  return JSON.parse(res.stdout);
}
const paths=Array.from({length:24},(_,i)=>'/p'+i);
let variant, submissions=0;
const server=createServer((req,res)=>{
  if (req.method!=='GET' || req.url!=='/') { submissions++; res.writeHead(405);res.end();return; }
  res.writeHead(200,{'Content-Type':'text/html'});
  res.end(`<!doctype html><title>Sample store</title>
    <nav>${paths.map((p,i)=>'<a href="'+p+'">'+i+'</a> ').join('')}</nav>
    <label>What needs testing? <input type="search" id="search"></label>
    <label id="item" hidden><input type="radio" id="pick" value="${variant==='wrong'?'W31':'W17'}">Water absorption kit</label>
    <form id="enquiry" method="post" action="/do-not-send">
      <input type="hidden" name="model"><input type="hidden" name="material" value="clay">
      <input type="hidden" name="test" value="absorption">
      ${variant==='duplicate'?'<input type="hidden" name="model" value="OLD">':''}
      <button>Send enquiry</button>
    </form>
    <script>
    const input=document.querySelector('#search'), choice=document.querySelector('#pick');
    input.oninput=()=>document.querySelector('#item').hidden=input.value!=='does clay absorb water';
    choice.onchange=()=>{
      document.querySelector('[name=model]').value=('${variant}'==='lost' && innerWidth<600)?'':choice.value;
    };
    </script>`);
});
try {
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const plan={project:'demo',scope:'catalogue',artifact:'preview',revision:'one',routes:paths,
    url:'http://127.0.0.1:'+server.address().port+'/',journey:{
      search:'#search',query:'does clay absorb water',choice:'#pick',form:'#enquiry',
      fields:{product:{name:'model',value:'W17'},sample:{name:'material',value:'clay'},test:{name:'test',value:'absorption'}}}};
  await writeFile(join(dir,'plan.json'),JSON.stringify(plan));
  await project('remember',['Let a buyer find a product by sample and test and request a quote on mobile and desktop.','--kind','website','--id','quote']);
  for (variant of ['wrong','lost','duplicate','fixed']) {
    const result=await project('inspect',['--file','plan.json'],variant==='fixed'?0:2);
    assert.equal(result.decision,variant==='fixed'?'accept':'repair');
    assert.deepEqual(result.observations.map(x=>x.visibleRoutes.length),[24,24]);
    assert.ok(result.observations.every(x=>x.journey.simulated));
    assert.doesNotMatch(JSON.stringify(result),/W17|W31|clay/);
    const failures=result.checks.filter(x=>x.state==='failed');
    if (variant==='lost') assert.deepEqual(failures.map(x=>x.surface),['mobile']);
    console.log(variant,'24 visible routes on both screens',result.decision,failures.map(x=>x.surface+' '+x.issues.join(', ')).join(' / '));
  }
  assert.equal(submissions,0);
  console.log('No submissions or navigation. Recipient delivery remains untested.');
} finally {
  server.close();
  await rm(dir,{recursive:true,force:true});
}
