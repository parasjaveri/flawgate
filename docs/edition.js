(() => {
  const menu = document.querySelector('.nav-open');
  function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  }
  menu?.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('click', e => {
    if (menu && !menu.contains(e.target)) setMenu(false);
  });
  const list = document.querySelector('.app-list');
  const tabs = Array.from(list?.querySelectorAll('a') || []);
  const tabPanels = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
  list?.setAttribute('role', 'tablist');
  function choose(active) {
    tabs.forEach((tab, i) => {
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(active === i));
      tab.tabIndex = active === i ? 0 : -1;
      const panel = tabPanels[i];
      tab.setAttribute('aria-controls', panel.id);
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      panel.hidden = i !== active;
    });
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', e => {
      e.preventDefault();
      choose(i);
      if (location.protocol !== 'file:') history.replaceState(null, '', tab.hash);
    });
    tab.addEventListener('keydown', e => {
      const next = { ArrowRight: (i+1)%tabs.length, ArrowLeft: (i+tabs.length-1)%tabs.length, Home:0, End:tabs.length-1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      tabs[next].focus();
      tabs[next].click();
    });
  });
  function resolveLink() {
    const i = tabs.findIndex(tab => tab.hash === location.hash);
    if (i !== -1) choose(i);
    const dest = document.getElementById(location.hash.slice(1));
    const drawer = dest?.closest('details');
    if (drawer) {
      drawer.open = true;
      requestAnimationFrame(() => dest.scrollIntoView());
    } else if (i !== -1) {
      list.scrollIntoView({ block:'nearest' });
    }
  }
  choose(0);
  resolveLink();
  window.addEventListener('hashchange', resolveLink);
  const timers = new WeakMap();
  document.querySelectorAll('.clip').forEach(button => {
    button.addEventListener('click', async () => {
      const node = button.closest('[data-clip]').querySelector('code');
      const status = button.querySelector('[role=status]');
      const text = node.textContent.trim();
      clearTimeout(timers.get(button));
      let ok = false;
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        const range = document.createRange();
        range.selectNodeContents(node);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        try { ok = document.execCommand('copy'); } catch {}
        if (ok) selection.removeAllRanges();
      }
      button.dataset.state = ok ? 'ok' : 'failed';
      status.textContent = ok ? 'Copied' : 'Select and copy';
      timers.set(button, setTimeout(() => {
        delete button.dataset.state;
        status.textContent = 'Copy';
      }, 1900));
    });
  });
  const renewal = document.getElementById('renewal');
  if (renewal) {
    const question = document.getElementById('proposal');
    const row = question.closest('.ask');
    const button = row.querySelector('button');
    function paint() {
      const seats = renewal.querySelector('#paid').valueAsNumber;
      const used = renewal.querySelector('#active').valueAsNumber;
      clearTimeout(timers.get(button));
      delete button.dataset.state;
      button.querySelector('[role=status]').textContent='Copy';
      row.hidden = renewal.querySelector('output').classList.contains('invalid');
      if (row.hidden) return;
      question.textContent = used === seats
        ? 'Could you confirm the renewal price and any changes to our terms?'
        : used === 0 ? 'Could you confirm the cancellation deadline and how we can export our data?'
        : 'Could you quote ' + used + (used === 1 ? ' seat' : ' seats') + ' and confirm the new annual price per seat?';
    }
    renewal.addEventListener('input',()=>queueMicrotask(paint));
    renewal.addEventListener('reset',()=>setTimeout(paint,10));
    paint();
  }
})();

// A seamless 18-second cycle. The surface, edge light and fine fibres move together.
(() => {
  const field = document.querySelector('.tide:has(> canvas)');
  if (!field) return;
  const canvas = field.querySelector('canvas');
  const g = canvas.getContext('2d',{alpha:false});
  if (!g) return;
  const button = field.querySelector('.motion-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduced.matches, visible = true, phase = 0, previous = 0, frame = 0;
  const tau=2*Math.PI, {sin,cos}=Math;
  canvas.width=1080;
  canvas.height=680;
  const layer=document.createElement('canvas');
  layer.width=540;
  layer.height=340;
  const ctx=layer.getContext('2d');
  const paper=g.createLinearGradient(45,20,895,735);
  ['#adbfff','#e8f0ff','#f8faff','#eaedff','#d1dbff'].forEach((color,i)=>paper.addColorStop(i/4,color));
  function glow(x,y,w,h,col,opacity) {
    g.save();
    g.translate(x,y);
    g.scale(w,h);
    const grad=g.createRadialGradient(0,0,0,0,0,1);
    grad.addColorStop(0,'rgba('+col+','+opacity+')');
    grad.addColorStop(1,'rgba('+col+',0)');
    g.fillStyle=grad;
    g.fillRect(-1,-1,2,2);
    g.restore();
  }
  function fabric(t,back) {
    const p=t+(back?2.65:0),a=sin(p),b=cos(p),c=sin(p*2+.7);
    const stroke=(q,u)=>{
      q.beginPath();
      q.moveTo(-45,305+165*a+u*170);
      q.bezierCurveTo(176+54*b,202+148*a+u*83,192+85*b,15+72*c+u*108,412,168+116*b+u*35);
      q.bezierCurveTo(635,310+168*b-u*42,820+65*c,660+110*a-u*256,1150,200+148*c-u*278);
    };
    ctx.clearRect(0,0,540,340);
    ctx.save();
    ctx.scale(.5,.5);
    ctx.lineWidth=11;
    for(let i=0;i<=86;i++){
      const v=i/86;
      stroke(ctx,v);
      const light=Math.exp(-((v-.14)**2)*69);
      const blue=Math.exp(-((v-.53)**2)*12);
      ctx.strokeStyle='rgba('+Math.round(160+92*light-49*blue)+','+Math.round(184+70*light-30*blue)+',255,'+((.007+.049*blue+.086*light)*Math.sin(Math.PI*v)**.52)+')';
      ctx.stroke();
    }
    ctx.restore();
    g.save();
    g.globalAlpha=back?.69:.92;
    g.filter='blur(14px)';
    g.drawImage(layer,-3,-3,1086,686);
    g.restore();
    g.save();
    g.lineWidth=.8;
    for(let i=0;i<49;i++){
      const v=i/49;
      stroke(g,v*.31);
      g.strokeStyle='rgba(255,255,255,'+(.034+.15*Math.pow(sin(17*i+2*p),8))*sin(Math.PI*v)+')';
      g.stroke();
    }
    g.restore();
  }
  function paint(t) {
    g.fillStyle=paper;
    g.fillRect(0,0,1080,680);
    glow(1010+100*sin(t),90+105*cos(t),510,450,'97,102,247',.8);
    glow(28+108*cos(t),380+119*sin(t),450,385,'109,195,255',.65);
    glow(280+88*cos(t),33,390,300,'255,255,255',.67);
    g.save();
    g.translate(1080,680);
    g.rotate(Math.PI);
    fabric(t,true);
    g.restore();
    fabric(t,false);
    glow(535,293,406,351,'248,250,255',.94);
    glow(456+127*sin(t),36,364,250,'255,255,255',.54);
  }
  function tick(now) {
    if(!previous || now-previous>=39) {
      if(previous) phase=(phase+Math.min(80,now-previous)*tau/18000)%tau;
      previous=now;
      paint(phase);
    }
    frame=requestAnimationFrame(tick);
  }
  function update() {
    cancelAnimationFrame(frame);
    previous=0;
    button.hidden=false;
    const label=paused?'Play background animation':'Pause background animation';
    button.setAttribute('aria-label',label);
    button.title=label;
    button.dataset.paused=String(paused);
    if(!paused&&visible&&!document.hidden)frame=requestAnimationFrame(tick);
  }
  button.addEventListener('click',()=>{paused=!paused;update()});
  reduced.addEventListener('change',e=>{paused=e.matches;update()});
  document.addEventListener('visibilitychange',update);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update()}).observe(field);
  }
  paint(0);
  update();
})();

;

// A manual example. The published browser test is separate from the visitor's actions.
(() => {
  for (const button of document.querySelectorAll('[data-fg-copy]')) {
    button.addEventListener('click', async () => {
      const code = button.parentNode.querySelector('code');
      const label = button.textContent;
      try {
        await navigator.clipboard.writeText(code.textContent);
        button.textContent = 'Copied';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(code);
        const selected = window.getSelection();
        selected.removeAllRanges();
        selected.addRange(range);
        button.textContent = 'Selected • copy manually';
      }
      setTimeout(() => { button.textContent = label; }, 1800);
    });
  }
  const box = document.querySelector('.fg-live-demo');
  if (!box) return;
  const get = selector => box.querySelector(selector);
  const small = matchMedia('(max-width:760px)');
  const track = get('.fg-track');
  const toggle = get('.fg-desktop');
  const fault = get('[data-fault]');
  const back = get('[data-back]'), next = get('[data-next]');
  const status = get('.fg-status'), counter = get('.fg-state');
  const position = () => Math.round(track.scrollLeft / track.clientWidth);
  const phone = () => small.matches || box.classList.contains('phone');
  const broken = () => box.classList.contains('broken');
  function render() {
    const n = position(), end = n >= (broken() ? 2 : 3);
    const available = Array.from(track.children).every(img => img.complete && img.naturalWidth);
    counter.textContent = !available ? 'Loading photos' : phone() ? 'Photo ' + (n+1) + ' of 4' : '4 in a row';
    back.disabled = n <= 0;
    next.disabled = end;
    toggle.textContent = phone() ? 'Desktop view' : 'Phone view';
    fault.textContent = broken() ? 'Restore photo 4' : 'Try a broken swipe';
    status.textContent = !phone() ? 'All four are here. Can you reach the last one on a phone?' :
      broken() && end ? 'Stuck at 3. The fourth image is in the page but out of reach.' :
      end ? 'You reached all four. Swipe back to the first.' :
      (small.matches ? 'Swipe left' : 'Use the arrows') + ' to find the hills in photo 4.';
  }
  function reset() { track.scrollLeft = 0; render(); }
  function move(delta) { track.scrollBy({left:delta*track.clientWidth,behavior:'instant'}); }
  back.addEventListener('click',()=>move(-1));
  next.addEventListener('click',()=>move(1));
  track.addEventListener('scroll',render,{passive:true});
  track.addEventListener('keydown', event => {
    if (phone() && ['ArrowLeft','ArrowRight'].includes(event.key)) {
      event.preventDefault(); move(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  toggle.addEventListener('click',()=>{
    box.classList.remove('broken');
    box.classList.toggle('phone');
    reset();
  });
  fault.addEventListener('click',()=>{
    const wasBroken=broken();
    if (!small.matches) box.classList.add('phone');
    box.classList.toggle('broken');
    if (wasBroken) { render(); } else reset();
  });
  small.addEventListener('change',()=>{ box.classList.remove('phone','broken'); reset(); });
  for (const img of track.children) {
    img.addEventListener('load',render);
    img.addEventListener('error',()=>{ counter.textContent='Photo unavailable'; });
  }
  render();
})();
