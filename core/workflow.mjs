// Shared by the terminal and the in-browser decision example. No network or storage.
import {selection} from './selection.mjs';

export const laptop = 'Which MacBook should I buy for my workflow?';
export const scenarios = {
  cloud:'Only cloud AI replies are slow.',
  local:'Local builds take too long.',
  memory:'My apps freeze when I multitask.',
  replace:'I need a replacement regardless.'
};
const paths = {
  cloud:['Keep your current Mac for now.','A faster chip may leave the wait unchanged. Time one request until the first response, then time how long your app takes to display it.'],
  local:['Benchmark a build before you upgrade.','Run the same clean build twice while plugged in. If the CPU stays busy and memory pressure is low, compare that build on the Mac you’re considering.'],
  memory:['Check memory before paying for a faster chip.','Open your usual apps together. If memory pressure stays high and swap grows as they freeze, compare a configuration with more memory.']
};
export function workflow(previous={}, message='') {
  const s=message.trim();
  const initial=selection(laptop,{},{}).question;
  let issue=Object.hasOwn(paths,previous.issue)?previous.issue:null;
  let replace=previous.replace===true;
  if (/^(?:reset|start over|forget|new (?:project|client|topic))\b/i.test(s)) return workflow();
  if (/\b(?:no longer need|do not need|don['’]t need) (?:a )?replacement/i.test(s)) replace=false;
  else if (/\b(?:need a replacement|must (?:buy|replace)|broken beyond repair|have to replace)\b/i.test(s)) replace=true;
  const slow=/\b(?:slow(?:er)?|lag\w*|stalls?|wait\w*|latency|take[s]? (?:too long|forever)|freez\w*|hangs?|bottleneck)\b/i;
  const found=new Set();
  for(const clause of s.split(/[.!?;,]|\b(?:but|while|and)\b/i)){
    if (/\b(?:not|isn['’]t|aren['’]t|never|no longer|fine|fast|smooth)\b/i.test(clause)) continue;
    if (/\b(?:memory pressure|swap|out of ram)\b/i.test(clause) || slow.test(clause) && /\b(?:apps|multitask\w*|tabs|memory|ram)\b/i.test(clause)) found.add('memory');
    if (!slow.test(clause)) continue;
    if (/\b(?:cloud|api|remote|chatgpt|online)\b/i.test(clause)) found.add('cloud');
    if (/\b(?:local|compil\w*|builds?|xcode|render\w*)\b/i.test(clause)) found.add('local');
  }
  if(found.size) issue=found.size===1?[...found][0]:null;
  else if(s && /\b(?:actually|incorrect|wrong|not|no longer|isn['’]t|aren['’]t)\b/i.test(s) && !/replacement/i.test(s)) issue=null;
  const state={issue,replace};
  if(!issue && !replace) return {state,title:s?'Where do you notice the delay?':initial,
    detail:s?'Try one example, such as “My local builds are slow.” I can compare cloud delays, local builds and memory pressure.':'',ask:true};
  if (s && !found.size && !/replacement|must (?:buy|replace)|have to replace|broken beyond repair/i.test(s))
    return {state,ask:true,title:'I couldn’t place that reply.',detail:'Choose a workload below, or start over to clear this example.'};
  const [title,detail]=paths[issue]||['',''];
  return {state,ask:false,title:replace?'Choose for the work you run locally.':title,
    detail:replace ? (issue==='cloud'?'Keep cloud latency out of the upgrade budget. ':detail+' ')+
      'Compare the least expensive configurations that support your apps and displays. Check current local prices before buying.' : detail};
}
