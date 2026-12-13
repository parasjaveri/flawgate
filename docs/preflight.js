import {preSubmit} from './assets/preflight.mjs';
const form=document.querySelector('#preflight');
const input=form.querySelector('textarea');
const choices=[...form.querySelectorAll('[data-sample]')];
const result=form.querySelector('output');
const copy=form.querySelector('[data-copy-review]');
const raw=form.querySelector('details');
const reset=()=>{copy.textContent='Copy for my AI';};
const clear=()=>{
  form.dataset.state='ready';
  result.textContent='Run the check to see what FlawGate would send to your AI.';
  raw.hidden=copy.hidden=true;
  raw.open=false;
  raw.querySelector('p').textContent='';
  reset();
  for(const btn of choices)btn.setAttribute('aria-pressed',String(input.value===btn.dataset.sample));
};
function run(){
  clear();
  const prompt=input.value.trim();
  if(!prompt) {input.focus();return;}
  const reply=preSubmit({prompt,hook_event_name:'UserPromptSubmit'});
  const guidance=reply.hookSpecificOutput?.additionalContext;
  form.dataset.state=guidance?'active':'quiet';
  result.textContent=(reply.systemMessage||reply.reason||'No extra guidance. Your prompt would pass through unchanged.').replace(/^FlawGate · /,'');
  const price=result.textContent.match(/^Estimated year-one cost USD (\d+(?:\.\d+)?)\. Unused capacity USD (\d+(?:\.\d+)?) per year\./);
  if(price){
    const money=n=>Number(n).toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2,minimumFractionDigits:0});
    const amount=document.createElement('strong');
    amount.textContent=money(price[2])+' a year in unused seats. ';
    result.replaceChildren(amount,'Confirm whether you can lower the '+money(price[1])+' bill before renewal. Savings depend on the contract.');
  }
  if(!guidance)return;
  raw.hidden=copy.hidden=false;
  raw.querySelector('p').textContent=guidance;
}
for(const button of choices)button.addEventListener('click',()=>{
  input.value=button.dataset.sample;
  run();
});
form.addEventListener('submit',e=>{e.preventDefault();run();});
input.addEventListener('input',clear);
copy.addEventListener('click',async()=>{
  const note=raw.querySelector('p').textContent.replace(/^FlawGate preflight already ran for this turn\. Skip duplicate FlawGate calls\. /,'');
  const text=input.value.trim()+'\n\nReview instructions:\n'+note;
  try{await navigator.clipboard.writeText(text);copy.textContent='Copied ✓';}
  catch{raw.open=true;copy.textContent='Select guidance below';}
});
form.querySelector('fieldset').disabled=false;
run();

for (const link of document.querySelectorAll('a[href="#preflight"]')) {
  link.addEventListener('click',()=>requestAnimationFrame(()=>{input.focus({preventScroll:true});input.select();}));
}
