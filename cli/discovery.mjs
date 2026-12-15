// Advisory cues only. A reviewer must independently bind the goal to a supported task.
const cues=[
 ['correction',/\b(correct|typo|fix|mistake|edit)\b/i,'Replace a mistaken draft before submitting. Check the corrected value.'],
 ['return',/\b(reopen|restart|later|return|persist|saved)\b/i,'Close the session and locate the exact saved item again.'],
 ['removal',/\b(cancel|remove|delete|unsave)\b/i,'Remove the selected item and reopen to check the empty state.'],
 ['reuse',/\b(another|again|repeat|second)\b/i,'Try a different value in the same profile after removal.'],
 ['coexistence',/\b(other records|keep both|preserve|multiple|unrelated|sibling)\b/i,'Keep a second record present and prove it survives the first removal.'],
 ['retry',/\b(retry|duplicate|twice|lost reply)\b/i,'Reconcile the destination after a lost reply and check the record count.'],
 ['search',/\b(find|search|filter|rank|trends?)\b/i,'Try a near match, a zero-result query and clearing the filter. Check the restored ranking.']
]
export function discoverTasks(goal){
 if(typeof goal!=='string'||!goal.trim()||goal.length>4000)throw Error('Supply a short user goal.')
 const tasks=cues.flatMap(([id,re,task])=>{
  const match=goal.match(re)
  return match?[{id,cue:match[0],task}]:[]
 })
 const missing=cues.slice(0,4).filter(([id])=>!tasks.some(t=>t.id===id)).map(([id])=>id)
 const extra=tasks.slice().filter(t=>cues.findIndex(([id])=>id===t.id)>=4).map(t=>t.id)
 return {executed:false,reviewRequired:true,tasks,missing,extra,
  candidate:missing.length||extra.length||/\b(no|never|not|without|avoid|cannot|don.t)\b/i.test(goal)?null:'repeat-after-removal'}
}
const exact=(obj,fields)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).every(k=>fields.includes(k))
const valid=x=>typeof x==='string'&&x.length>0&&x.trim()===x&&x.length<=200
export function compileTask(card){
 if(!exact(card,['goal','labels','values','version','marker','entry','assets','modes','timeoutMs','reactionMs','settleMs']))throw Error('Use an independent goal card without supplied steps.')
 const {goal,labels:l,values,...plan}=card
 const discovery=discoverTasks(goal)
 if(!discovery.candidate)throw Error('Unsupported or ambiguous task. Review the goal and use a separate journey.')
 const fields=['field','create','receipt','list','item','detail','remove','empty']
 if(!exact(l,fields)||!fields.every(k=>valid(l[k])&&l[k].split('{value}').length===(['item','detail'].includes(k)?2:1))||l.empty===l.receipt)throw Error('Provide exact labels and one {value} in both item and detail.')
 if(!Array.isArray(values)||values.length!==2||!values.every(v=>valid(v)&&/^[\p{L}\p{N} -]{1,40}$/u.test(v))||new Set(values.flatMap(v=>[v,v+'x']).map(v=>v.normalize('NFKC').toLowerCase())).size!==4)throw Error('Choose two distinct synthetic values and avoid draft collisions.')
 const click=name=>({do:'activate',role:'button',name})
 const see=text=>({do:'see',text})
 const type=value=>({do:'type',role:'textbox',name:l.field,value})
 const steps=values.flatMap(v=>[
  type(v+'x'),type(v),click(l.create),see(l.receipt),{do:'reopen'},click(l.list),
  click(l.item.replace('{value}',v)),see(l.detail.replace('{value}',v)),
  click(l.remove),see(l.empty),{do:'reopen'},click(l.list),see(l.empty)
 ])
 return {plan:{...plan,steps},discovery}
}
