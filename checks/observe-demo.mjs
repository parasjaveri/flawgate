// Independent processes and a disposable notes file. No network or model needed.
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {outcomeExample} from '../core/index.mjs'
const dir=mkdtempSync(join(tmpdir(),'fg-observe-demo-'))
const cli=fileURLToPath(new URL('../cli/index.mjs',import.meta.url))
const save=(p,x)=>writeFileSync(join(dir,p),JSON.stringify(x))
function call(...args){
 const r=spawnSync(process.execPath,[cli,'project',...args],{cwd:dir,encoding:'utf8',windowsHide:true,timeout:15000})
 if(![0,2].includes(r.status))throw Error(r.stderr||'CLI failed')
 return JSON.parse(r.stdout)
}
try{
 const {intent}=outcomeExample()
 const old={id:'prior',text:'Keep this',pinned:true},v=intent.expected
 const trials=[
 ['Successful save','DONE',[old,v],true],
 ['Claim without write','DONE',[old],false],
 ['Duplicate','DONE',[old,v,v],false],
 ['Wrong content','DONE',[old,{...v,text:'Other'}],false],
 ['Prior row lost','DONE',[v],false],
 ['Timeout after commit','FAILED',[old,v],true]
 ]
 const results=[]
 for(const [name,claim,rows,expected] of trials){
  save('notes.json',[old])
  save('plan.json',{intent,delayMs:100,targets:[{kind:'json',file:'notes.json',key:'id'}]})
  const snapshot='capture-'+results.length+'.json'
  const {pin}=call('capture','--file','plan.json','--out',snapshot)
  save('notes.json',rows)
  const r=call('observe','--file',snapshot,'--pin',pin,'--claim',claim)
  results.push({name,claim,status:r.status,decision:r.decision})
  if(r.complete!==expected)throw Error(name+' failed')
 }
 console.table(results)
}finally{rmSync(dir,{recursive:true,force:true})}
