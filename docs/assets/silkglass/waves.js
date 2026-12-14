/*! Adapted from Silkglass 1.6.1 src/motion.js · MIT · Copyright (c) 2026 Paras Javeri */
(() => {
  const canvas = document.querySelector('#silk-waves');
  const context = canvas?.getContext('2d');
  if (!context) return;
  const button = document.querySelector('#motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const colours = {
    ink:['#11131a','#333640','#0c0d11'],
    cobalt:['#1333b9','#5c95ed','#0a35b2'],
    ember:['#f94510','#fcac68','#d81f38'],
    iris:['#5d21bd','#b25be5','#4135d6']
  };
  const night={
    ink:['#fff3df','#c4b3a9','#fff8ed'],
    cobalt:['#6b98ff','#cceaff','#8fb2ff'],
    ember:['#ffc795','#ff9860','#ffdbb7'],
    iris:['#b7a1ff','#ffbeef','#bfb4ff']
  };
  let time=0, last=0, frame, visible=true, paused=false, w, h;
  function paint() {
    if(!w || !h)return;
    const g=context, {sin,cos,PI}=Math;
    g.clearRect(0,0,w,h);
    const mobile=w<720;
    const gradient=g.createLinearGradient(0,0,w,0);
    const palette=document.documentElement.dataset.scheme==='dark'?night:colours;
    (palette[document.body.dataset.tone || 'cobalt']||palette.ink).forEach((colour,i)=>gradient.addColorStop(i/2,colour));
    g.strokeStyle=gradient;
    const lines=Math.round(Math.min(w*.11+45,200));
    const base=mobile?.62:.67;
    for(let layer=0;layer<2;layer++){
      const t=time+layer*2.1, amplitude=mobile?.55:1;
      const l=.17+.036*sin(t*.7),m=.52+.08*cos(t*.81),r=.82+.05*sin(.9*t);
      const rise=(mobile?.06:.24)*cos(t*.6+layer);
      const tail=(mobile?.09:.31)*sin(t*.7+1.2);
      for(let j=0;j<lines;j++){
        const u=j/(lines-1),v=u-.5;
        const light=sin(u*PI);
        const y1=base+.055*sin(t+1)+v*.16*cos(t+.3)+.07*layer;
        const y2=base+.06+.049*cos(t*.85)+v*.194*sin(t-.8)+.04*layer;
        const y3=base+.015+.08*sin(t*.75+1.8)-v*.12*cos(t)+.05*layer;
        const bend=(.23*v+.089*sin(t+u*PI*.73))*amplitude;
        const fold=(.15*cos(t+.8)-.38*v)*amplitude;
        const end=(.13*cos(t+.4)+.22*v)*amplitude;
        g.beginPath();
        g.moveTo(-.08*w,h*(base-rise-v*.48*amplitude-.17));
        g.bezierCurveTo(.02*w,h*(base-rise+v*.36*amplitude),w*(l-.07),h*(y1-bend),w*l,h*y1);
        g.bezierCurveTo(w*(l+.07),h*(y1+bend),w*(m-.137),h*(y2-fold),w*m,h*y2);
        g.bezierCurveTo(w*(m+.137),h*(y2+fold),w*(r-.08),h*(y3-end),w*r,h*y3);
        g.bezierCurveTo(w*(r+.08),h*(y3+end),w*.98,h*(base-tail-v*.55*amplitude),w*1.08,h*(base-.20-tail+v*.35*amplitude));
        g.lineWidth=layer?.84:.72;
        g.globalAlpha=(layer?.07:.26)*(.07+.93*light)*(.78+.22*cos(9*u+t));
        g.stroke();
      }
    }
    g.globalAlpha=1;
    g.globalCompositeOperation='destination-in';
    const mask=g.createLinearGradient(0,0,0,h);
    mask.addColorStop(.08,'transparent');
    mask.addColorStop(.68,'black');
    mask.addColorStop(.9,'black');
    mask.addColorStop(1,'transparent');
    g.fillStyle=mask;g.fillRect(0,0,w,h);
    g.save();
    g.scale(w,h);
    const quiet=g.createRadialGradient(.5,.48,.05,.5,.48,.49);
    quiet.addColorStop(0,'transparent');quiet.addColorStop(.56,'#0000001a');quiet.addColorStop(.97,'black');
    g.fillStyle=quiet;g.fillRect(0,0,1,1);
    g.restore();
    g.globalCompositeOperation='source-over';
  }
  function tick(now){
    if(now-last>=1000/30){
      if(last)time+=Math.min(now-last,100)*.00032;
      paint();last=now;
    }
    frame=requestAnimationFrame(tick);
  }
  function refresh(){
    if(!button)return;
    cancelAnimationFrame(frame);
    button.hidden=reduced.matches;
    button.setAttribute('aria-pressed',String(paused));
    button.setAttribute('aria-label',paused?'Resume animation':'Pause animation');
    last=0;
    if(!paused && visible && !document.hidden && !reduced.matches)frame=requestAnimationFrame(tick);
  }
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    const s=Math.min(devicePixelRatio||1,2,2200/w,1800/h);
    canvas.width=Math.round(w*s);canvas.height=Math.round(h*s);
    context.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    paint();
  }
  const change = new MutationObserver(paint);
  change.observe(document.body, {attributes:true, attributeFilter:['data-tone']});
  resize();
  document.addEventListener('silkglass-scheme',paint);
  if ('ResizeObserver' in window)new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize',resize);
  if(!button)return;
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;refresh();
  }).observe(canvas);
  window.addEventListener('pagehide', () => cancelAnimationFrame(frame));
  window.addEventListener('pageshow', refresh);
  button.addEventListener('click',()=>{paused=!paused;refresh()});
  reduced.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  refresh();
})();
