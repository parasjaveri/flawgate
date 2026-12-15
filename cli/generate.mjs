import {createHash,randomBytes} from 'node:crypto'
import {canonicalJSON} from '../core/outcome.mjs'

const digest=x=>createHash('sha256').update(canonicalJSON(x)).digest('hex')
const requireThat=(ok,msg)=>{if(!ok)throw Error(msg)}
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>keys.includes(k))
const families=['Café','Élan','Rosé','Forêt','Opéra','Musée','Thé','Jardín']
const endings=['East','Hill','South','Park','West','Bay','Lake','North']

// Deliberately accepts no application, builder examples, reports, or UI vocabulary.
export function generateTasks(goal,seed=randomBytes(16).toString('hex')){
 requireThat(typeof goal==='string'&&goal.trim()&&goal.length<=2000&&typeof seed==='string'&&/^[0-9a-f]{32}$/.test(seed),'Supply a short goal and an optional 32-character lowercase hex seed.')
 const requirements=[/\b(save|create|add)\b/i,/\b(multiple|two|both)\b/i,/\b(reopen|restart)\b/i,/\b(delete|remove)\b/i,/\b(either|any)\b/i,/\b(preserve|retain|keep)\b/i,/\b(repeat|again)\b/i,/\b(similar|prefix|overlap)\b/i,/\b(spaces?|whitespace)\b/i,/\b(hyphens?|dashes)\b/i]
 requireThat(requirements.every(re=>re.test(goal))&&!/\b(no|never|without|not|avoid|cannot|don.t|forbidden|unsupported|except|only|exclude|disallow|ignore)\b/i.test(goal),'Unsupported goal. Review collection operations, allowed titles and exclusions. Use a separate journey for other goals.')
 const accented=/\b(accented|accents|diacritics)\b/i.test(goal)
 const words=accented?families:families.map(s=>s.normalize('NFD').replace(/\p{M}/gu,''))
 const bytes=Buffer.from(digest({goal,seed}),'hex')
 const pick=(i,j)=>words[(bytes[0]+i)%8]+j+endings[(bytes[1]+i)%8]
 const short=words[bytes[0]%8]
 const first=bytes[2]%2
 const tasks=[
  {relation:'shared prefix',titles:[short,pick(0,' ')],remove:first},
  {relation:'separator contrast',titles:[pick(1,'-'),pick(1,' ')],remove:1-first}
 ].map(t=>({...t,survivor:t.titles[1-t.remove]}))
 const spec={schema:'collection-v1',goal,seed,tasks}
 return {...spec,commitment:digest(spec),executed:false,reviewRequired:true}
}

// Explicit opt-in. The caller has confirmed three concurrent records and a
// supported single-title length. The seed and both possible orders are pinned.
export function generateAdaptive(goal,seed,limit){
 requireThat(Number.isInteger(limit)&&limit>=24&&limit<=80,'Review capacity for three items and supply a supported length from 24 to 80.')
 const base=generateTasks(goal,seed)
 const [prefix,contrast]=base.tasks
 const [short,stem]=prefix.titles
 const long=(stem+' Lakeside Archive Volume'.repeat(4)).slice(0,limit)
 const edge=long.endsWith(' ')?long.slice(0,-1)+'s':long
 const root=contrast.titles[0].split('-')[0]
 const tasks=[
  {titles:[short,edge],remove:edge,survivors:[short]},
  {titles:[contrast.titles[0],root,contrast.titles[1]],remove:root,survivors:contrast.titles}
 ]
 const policy='Remove the opposite visible row first when clearing the last pair. Break equal heights from left to right.'
 const spec={schema:'adaptive-collection-v1',goal,seed:base.seed,limit,tasks,policy}
 return {...spec,commitment:digest(spec),executed:false,reviewRequired:true}
}

export function bindTasks(source){
 requireThat(exact(source,['challenge','labels','version','marker','entry','assets','modes','timeoutMs','reactionMs','settleMs']),'Unexpected binding field.')
 const {challenge,labels,...plan}=source
 const adaptive=challenge?.schema==='adaptive-collection-v1'
 const original=adaptive?generateAdaptive(challenge.goal,challenge.seed,challenge.limit):generateTasks(challenge?.goal,challenge?.seed)
 requireThat(digest(challenge)===digest(original),'Task selection changed. Regenerate from the approved goal and seed.')
 const fields=['field','add','item','remove','one','two','empty']
 requireThat(exact(labels,fields)&&fields.every(k=>{
  const s=labels[k]
  return typeof s==='string'&&s.length>0&&s.length<=180&&s.trim()===s&&s.split('{value}').length===(['item','remove'].includes(k)?2:1)
 })&&new Set([labels.one,labels.two,labels.empty]).size===3,'Supply exact labels, distinct visible counts and value templates.')
 const click=name=>({do:'activate',role:'button',name})
 const see=text=>({do:'see',text})
 const item=v=>see(labels.item.replace('{value}',v))
 const remove=v=>click(labels.remove.replace('{value}',v))
 const reopen=()=>({do:'reopen'})
 if(adaptive){
  const [pair,triple]=original.tasks
  const add=value=>[{do:'type',role:'textbox',name:labels.field,value},click(labels.add)]
  const [left,right]=triple.survivors
  const steps=[
   ...pair.titles.flatMap(add),reopen(),...pair.titles.map(item),remove(pair.remove),reopen(),
   see(labels.one),item(pair.survivors[0]),remove(pair.survivors[0]),reopen(),see(labels.empty),
   ...triple.titles.flatMap(add),reopen(),remove(triple.remove),reopen(),see(labels.two),
   item(left),item(right),remove(left),remove(right),reopen(),see(labels.empty)
  ]
  return {plan:{...plan,steps},discovery:{candidate:original.schema,commitment:original.commitment},
   branch:{policy:original.policy,decisionStep:27,alternative:[remove(right),remove(left)]}}
 }
 const steps=original.tasks.flatMap(({titles:[a,b],remove:index,survivor})=>[
  ...[a,b].flatMap(value=>[{do:'type',role:'textbox',name:labels.field,value},click(labels.add)]),
  reopen(),see(labels.two),item(a),item(b),remove([a,b][index]),reopen(),
  see(labels.one),item(survivor),remove(survivor),reopen(),see(labels.empty)
 ])
 return {plan:{...plan,steps},discovery:{candidate:original.schema,commitment:original.commitment}}
}
