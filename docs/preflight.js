import {preSubmit} from './assets/preflight.mjs?v=buyer1';
const form=document.querySelector('#preflight');
const input=form.querySelector('textarea');
const choices=[...form.querySelectorAll('[data-sample]')];
const result=form.querySelector('output');
const copy=form.querySelector('[data-copy-review]');
const raw=form.querySelector('details');
const draftTools=form.querySelector('.draft-tools');
const restore=form.querySelector('[data-draft]');
const next=form.querySelector('[data-next]');
const handoff=form.querySelector('.handoff');
const message=handoff.querySelector('p');
const manual=handoff.querySelector('pre');
const sample=()=>choices.some(btn=>input.value.trim()===btn.dataset.sample);
let draft='', revision=0;
function reset(){
  revision++;
  copy.disabled=false;
  copy.textContent='Copy for my AI';
  handoff.hidden=manual.hidden=true;
  message.textContent=manual.textContent='';
  draftTools.hidden=!draft;
  restore.hidden=draft===input.value;
  next.textContent=draft && sample()?'Return to my draft':sample()?'Try my own prompt':'Edit and check again';
}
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
  if(!guidance){
    handoff.hidden=false;
    message.textContent='Use your original prompt as it is. Try a decision or an app edit to see when FlawGate adds a check.';
  }else{
    raw.hidden=copy.hidden=false;
    raw.querySelector('p').textContent=guidance;
  }
}
// Keep the example in sync on handoff. If the visitor edited the text or
// selected another case, leave their work and the restore buffer intact.
const example = document.querySelector('#sample-text');
const quote = choices[0];
document.querySelector('.try-link')?.addEventListener('click', () => {
  if (!document.querySelector('#people') || !example || input.value !== quote.dataset.sample) return;
  quote.dataset.sample = example.textContent;
  input.value = quote.dataset.sample;
  run();
});
function editDraft(){
  if(sample())input.value=draft;
  clear();
  input.focus();
  input.setSelectionRange(input.value.length,input.value.length);
}
restore.addEventListener('click',editDraft);
next.addEventListener('click',editDraft);
form.querySelector('[data-clear]').addEventListener('click',()=>{
  draft='';
  if(sample())run();
  else{
    input.value='';
    clear();
    input.focus();
  }
});
for(const button of choices)button.addEventListener('click',()=>{
  input.value=button.dataset.sample;
  run();
});
form.addEventListener('submit',e=>{e.preventDefault();run();});
input.addEventListener('input',()=>{
  draft=sample()?'':input.value;
  clear();
});
copy.addEventListener('click',async()=>{
  const note=raw.querySelector('p').textContent.replace(/^FlawGate preflight already ran for this turn\. Skip duplicate FlawGate calls\. /,'');
  const text=input.value.trim()+'\n\nReview instructions:\n'+note;
  const attempt=++revision;
  copy.disabled=true;
  try{
    await navigator.clipboard.writeText(text);
    if(attempt!==revision)return;
    copy.textContent='Copied ✓';
    manual.hidden=true;
    manual.textContent='';
    message.textContent='Paste into your AI chat, then compare the answer with your original request.';
  }catch{
    if(attempt!==revision)return;
    copy.textContent='Retry copy';
    message.textContent='Clipboard unavailable. Copy the full text below and paste it into your AI chat.';
    manual.textContent=text;
    manual.hidden=handoff.hidden=false;
    manual.focus();
    const range=document.createRange();
    range.selectNodeContents(manual);
    const selection=window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }finally{
    if(attempt===revision)copy.disabled=handoff.hidden=false;
  }
});
form.querySelector('fieldset').disabled=false;
if (new URLSearchParams(location.search).get('example') === 'renewal') run();
else choices[2].click();

for(const link of document.querySelectorAll('a[href="#preflight"]')){
  link.addEventListener('click',()=>requestAnimationFrame(()=>{
    if (![link, form, document.body, input].includes(document.activeElement)) return;
    input.focus({preventScroll:true});
    if(sample())input.select();
  }));
}
