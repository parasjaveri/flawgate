import { verifyContinuity } from './assets/continuity.mjs';

const card = document.querySelector('#expense-demo');
if (card) {
  const old = [{id:'Milk',value:810},{id:'Rice',value:1425}];
  const first = {id:'Peas',value:315};
  const second = {id:'Oats',value:420};
  const all = [...old,first,second];
  const missing = [...old,second];
  const money = cents => (cents/100).toFixed(2);
  const sum = rows => rows.reduce((total,row)=>total+row.value,0);
  function sample(mode) {
    const step = (stage,view,stored,visible=stored) => ({
      origin:'demo',store:'groceries',stage,view,stored,visible,total:sum(visible)
    });
    const saved = mode==='lost' ? missing : all;
    return {first,second,events:[
      step('before','original',old),step('openFirst','A',old),step('openSecond','B',old),
      step('saveFirst','A',[...old,first]),step('saveSecond','B',saved),
      {...step('restart','reopened',saved,mode==='hidden'?missing:saved),cold:true}
    ]};
  }
  const messages = {
    overwritten:['Peas disappeared on the second save.','Tab B saved an old list over the newer one.'],
    view_mismatch:['Peas is still saved, but hidden.','All four entries are in storage. Check the list after reopening.'],
    preserved:['Both saves survived the restart.','The four entries, amounts and displayed total match.']
  };
  const field = name=>card.querySelector('[data-output="'+name+'"]');
  const buttons = card.querySelectorAll('[data-mode]');
  const download = card.querySelector('[download]');
  function show(mode) {
    const trace = sample(mode);
    const report = verifyContinuity(trace);
    const last = trace.events.at(-1);
    const [title,why] = messages[report.status] || ['Review the evidence',report.reason];
    card.dataset.verdict=report.status;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.mode===mode));
    field('saved').textContent=money(sum(last.stored));
    field('shown').textContent=money(last.total);
    field('verdict').textContent=title;
    field('why').textContent=why;
    field('status').textContent=report.status+' / '+report.stage;
    download.href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(trace,null,2));
  }
  for (const button of buttons) button.addEventListener('click',()=>show(button.dataset.mode));
  show('lost');
  card.querySelector('.five-switch').hidden=false;
  download.hidden=false;
}
