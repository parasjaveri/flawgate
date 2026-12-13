const picker=document.querySelector('#editor');
const buttons=[...picker.querySelectorAll('[aria-controls]')];
for(const button of buttons){
  button.addEventListener('click',()=>{
    const panel=document.getElementById(button.getAttribute('aria-controls'));
    const action=document.getElementById('setup-action');
    action.href=panel.querySelector('a').href;
    action.textContent='Use FlawGate in '+button.textContent+' →';
    picker.querySelector('.editor-head strong').textContent='Use '+panel.querySelector('.editor-call span').textContent+' today';
    for(const item of buttons){
      item.setAttribute('aria-pressed',String(item===button));
      document.getElementById(item.getAttribute('aria-controls')).hidden=item!==button;
    }
  });
}
