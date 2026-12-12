import {examples, review} from './foresight.mjs';

export function mountForesight(copy) {
  const el = name => document.getElementById('fs-'+name);
  const form = el('form'), source = el('request'), draft = el('reply');
  const result = el('result'), findings = el('findings');
  const element = (tag, text, cls) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  let questions = '';
  let demo = false;
  let phrase = '';
  const selected = ()=>source.value.slice(source.selectionStart,source.selectionEnd).trim();
  function updatePin() {
    const words = selected();
    const tooLong = words.length>100;
    el('pin-row').hidden = !source.value.trim() || demo;
    el('pin-hint').textContent = phrase ? 'Keep “'+phrase+'”' : tooLong ? 'Choose up to 100 characters.' :
      words ? '' : 'Select a phrase above to keep its exact wording.';
    el('pin').hidden = !phrase && (!words || tooLong);
    el('pin').textContent = phrase ? 'Remove' : 'Keep selected words';
  }
  source.addEventListener('select',updatePin);
  source.addEventListener('selectionchange',updatePin);
  el('pin').addEventListener('click',()=>{
    const words=selected();
    if (!phrase && (!words || words.length>100)) return;
    phrase = phrase ? '' : words;
    source.setSelectionRange(source.selectionEnd,source.selectionEnd);
    invalidate();
    draft.focus();
    if (draft.value.trim()) run();
  });
  function invalidate() {
    questions = '';
    if (!source.value.includes(phrase) || demo) phrase='';
    updatePin();
    el('feedback').textContent = '';
    el('error').hidden = true;
    source.removeAttribute('aria-invalid');
    draft.removeAttribute('aria-invalid');
    result.hidden = true;
    findings.replaceChildren();
    el('action').textContent = draft.value.trim() ? 'Compare reply' : 'Find what to ask';
    el('demo').hidden = !demo && Boolean(source.value || draft.value);
    el('help').hidden = Boolean(source.value && draft.value);
    document.getElementById('foresight').classList.remove('reviewed');
  }
  function run() {
    invalidate();
    let report;
    try {
      report = review(source.value,draft.value,phrase);
    } catch(error) {
      const field = !source.value.trim() || source.value.length >= draft.value.length ? source : draft;
      field.setAttribute('aria-invalid','true');
      el('error').textContent = error.message;
      el('error').hidden = false;
      field.focus();
      return;
    }
    const {items,compared,checked=[]} = report;
    const count = items.length;
    const heading = count ? (count === 1 ? '1 thing to check' : count+' things to check') :
      (compared ? 'No specific difference flagged' : 'No specific question found');
    el('heading').textContent = heading;
    if (!count) findings.append(element('p',compared ?
      (checked.length ? 'Compared '+checked.join(', ')+'. Review the rest of the reply before sending.' :
        'No supported terms stood out. Select important words in the request to check them exactly.') :
      'Add a reply to compare, or try Decision for a single offer or question.','fs-empty'));
    for (const item of items) {
      const card = element('article','','fs-finding');
      card.append(element('h4',item.title));
      if (item.to) {
        const labels = element('dl','','fs-contrast');
        for (const [name,value] of [['Request',item.from],['Reply',item.to]]) {
          const row = document.createElement('div');
          row.append(element('dt',name),element('dd',value));
          labels.append(row);
        }
        card.append(labels);
      }
      card.append(element('p',item.question,'fs-question'));
      findings.append(card);
    }
    questions = items.map(item=>item.question).join('\n');
    el('copy').hidden = !count;
    el('copy').textContent = count === 1 ? 'Copy question' : 'Copy '+count+' questions';
    el('help').hidden = true;
    result.hidden = false;
    document.getElementById('foresight').classList.add('reviewed');
    el('heading').focus({preventScroll:true});
    result.scrollIntoView({block:'nearest'});
  }
  form.addEventListener('input',()=>{ demo=false; invalidate(); });
  form.addEventListener('submit',e=>{ e.preventDefault(); run(); });
  form.addEventListener('keydown',e=>{
    if (!e.isComposing && (e.ctrlKey || e.metaKey) && e.key==='Enter') {
      e.preventDefault();
      run();
    }
  });
  el('clear').addEventListener('click',()=>{
    source.value = draft.value = '';
    demo=false;
    invalidate();
    source.focus();
  });
  el('demo').addEventListener('click',e=>{
    const key=e.target.closest('button[data-eg]')?.dataset.eg;
    if (!Object.hasOwn(examples,key)) return;
    [source.value,draft.value]=examples[key];
    demo=true;
    run();
  });
  el('edit').addEventListener('click',()=>{ draft.focus(); draft.select(); });
  el('copy').addEventListener('click',async()=>{
    const text = questions;
    if (!text) return;
    const ok = await copy(text);
    if (text === questions) el('feedback').textContent = ok ?
      'Copied. Nothing was sent.' : 'Clipboard unavailable. Select the question and copy it manually.';
  });

  return function accept(field, text) {
    if (field==='request') phrase='';
    if ((field==='request' && source.value.trim()) || demo) {
      source.value = '';
      draft.value = '';
    }
    demo=false;
    if (field==='request') {
      source.value=text;
      if (draft.value.trim()) run();
      else { invalidate(); draft.focus(); }
    } else {
      draft.value=text;
      run();
    }
  };
}