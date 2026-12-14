// Playwright and Chrome are optional. This test opens only the bundled site on loopback.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';
import {deriveRequirements} from '../core/requirements.mjs';
import {prepare,inspect} from '../cli/inspect.mjs';

const files=new Map();
const items=[];
for (const name of ['examples.html','renewal.js','edition.js','edition.css','summit.css','launch.css','architecture.css',...Array.from({length:4},(_,i)=>'assets/swipe-'+(i+1)+'.webp')]){
  const data=await readFile(new URL('../docs/'+name,import.meta.url));
  files.set('/'+name,data);
  if(name.endsWith('.webp'))items.push(createHash('sha256').update(data).digest('hex'));
}
let mode='';
const server=createServer((req,res)=>{
  const path=req.url.split('?')[0];
  if(!files.has(path)){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',({'js':'text/javascript','css':'text/css','html':'text/html','webp':'image/webp'})[path.split('.').pop()]);
  if(path!=='/examples.html')return res.end(files.get(path));
  let html=files.get(path).toString();
  if(mode==='unreachable')html=html.replace('class="fg-live-demo"','class="fg-live-demo broken"');
  if(mode==='duplicate')html=html.replace('assets/swipe-4.webp','assets/swipe-2.webp');
  if(mode==='wrapped')html=html.replace('</head>','<style>.fg-live-demo .fg-track{grid-template-columns:repeat(2,1fr)}</style></head>');
  if(mode==='locked')html=html.replace('</head>','<style>.fg-track{touch-action:pan-y}</style></head>');
  res.end(html);
});
try {
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const url='http://127.0.0.1:'+server.address().port+'/examples.html';
  const rules=deriveRequirements('On desktop I’d want all four photos next to each other. On my phone I’d want one and a swipe. Can you get it to swipe through and check that all four are still there?',{items});
  const selectors={root:'.tide-inner:has(#swipe)',gallery:'#swipe',anchor:'.situation',group:'.fg-track',images:'img'};
  for(const [scenario,widths,expected] of [
    ['unreachable',{mobile:390,desktop:1440},'mobile swipe'],
    ['locked',{mobile:390,desktop:1440},'mobile swipe'],
    ['duplicate',{mobile:390,desktop:1440},'original assets'],
    ['wrapped',{mobile:390,desktop:1440},'desktop photo row'],
    ['fixed',{mobile:320,desktop:1024}],['fixed',{mobile:390,desktop:1440}],['fixed',{mobile:430,desktop:1280}]]){
    mode=scenario;
    const result=await inspect(prepare({url,artifact:'preview',revision:mode,selectors,widths},rules,'.'));
    const mobile=result.observations.find(r=>r.surface==='mobile').gallery;
    const desktop=result.observations.find(r=>r.surface==='desktop').gallery;
    const sw=mobile.swipe;
    const trace=ids=>ids?.map(id=>items.indexOf(id)+1).join('-');
    console.log(JSON.stringify({scenario,widths,decision:result.decision,desktopRow:desktop.singleRow,forward:trace(sw?.forward),
      backward:trace(sw?.backward),issues:result.checks.flatMap(c=>c.issues),unknown:result.checks.flatMap(c=>c.unknown)}));
    if(expected){
      assert.equal(result.decision,'repair');
      assert(result.checks.some(c=>c.issues.includes(expected)));
      if(mode==='unreachable')assert.equal(mobile.items.length,4);
    }else{
      assert.equal(result.decision,'accept');
      assert.deepEqual(sw.forward,items);
      assert.deepEqual(sw.backward,[...items].reverse());
    }
  }
} finally { server.close(); }
