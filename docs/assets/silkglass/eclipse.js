/*! Silkglass Eclipse · MIT · Copyright (c) 2026 Paras Javeri */
(function(root){
  'use strict';
  const style="/* One glass surface, scaled by the width of its button. */\n.sg-eclipse{--sg-w:108px;position:relative;isolation:isolate;display:inline-block;flex:none;vertical-align:middle;box-sizing:border-box;appearance:none;margin:0;border:0;padding:0;width:var(--sg-w);height:calc(var(--sg-w)*.43);border-radius:100vmax;cursor:pointer;color:#241c16;touch-action:manipulation;-webkit-tap-highlight-color:transparent;background:transparent;box-shadow:0 .085em .24em #1c100d1f,inset .02em .045em .1em #fff,inset -.04em -.06em .09em #fff9,inset .025em .05em .15em #35281e47;backdrop-filter:blur(calc(var(--sg-w)*.046)) saturate(.83);-webkit-backdrop-filter:blur(calc(var(--sg-w)*.046)) saturate(.83);font-size:calc(var(--sg-w)*.075);line-height:1;transition:background-color .65s,box-shadow .66s,color .55s}\n.sg-eclipse:focus-visible{outline:3px solid #5086ff;outline-offset:5px}\n.sg-eclipse::before,.sg-eclipse .sg-lens::before{z-index:1;content:\"\";position:absolute;inset:0;padding:max(1px,.045em);border-radius:inherit;background:linear-gradient(147deg,#fffc 4%,white 14%,#57463f5e 32%,#fff8 48%,#24191355 63%,white 81%,#efdbc582);-webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none}\n.sg-eclipse .sg-lens{position:absolute;z-index:2;top:5%;left:3.3%;width:47%;height:90%;display:grid;place-items:center;border-radius:inherit;background:radial-gradient(ellipse at 55% 80%,#fff2e182,transparent 70%),linear-gradient(153deg,#fff8,#b3a69c3a 27%,#96897f47 47%,#fff8 82%,#44383142);box-shadow:.23em .29em .49em -.115em #190d064d,.04em .05em .09em #33211359,inset .04em .09em .13em #fff,inset .09em .14em .19em #3f291e70,inset -.07em -.09em .135em #fff9ed,inset -.105em -.135em .28em #41200d61;transform:translateX(0);overflow:hidden;pointer-events:none}\n.sg-eclipse .sg-lens::before{z-index:1;background:linear-gradient(145deg,#fff 7%,#ffffffe6 15%,#56463730 41%,#ede7dc24 65%,white 85%,#ffdabf)}\n.sg-eclipse::after{position:absolute;inset:0;border-radius:inherit;content:\"\";background:linear-gradient(150deg,#f9e5ca25,#08070960 54%,#bb9b8230),radial-gradient(ellipse at 10% 100%,#b8a28e70,#171516ac 53%,#39363638);opacity:var(--night,0);pointer-events:none;z-index:-1}\n.sg-eclipse .sg-lens::after{content:\"\";position:absolute;inset:-10% -29%;background:linear-gradient(151deg,#fff9 4%,transparent 35% 58%,#fff9ea29 59%,#fff7e24d 69%,#fff4 71%,transparent 86%);transform:translateX(var(--glint,0%))}\n.sg-eclipse .sg-symbol{position:absolute;z-index:1;width:10.2%;height:auto;stroke:currentColor;stroke-width:1.55;fill:none;stroke-linecap:round;stroke-linejoin:round;top:50%;transform:translate(-50%,-50%);opacity:.78;pointer-events:none}\n.sg-eclipse .sg-day{left:26.8%}.sg-eclipse .sg-night{left:73.2%}\n.sg-eclipse .sg-lens canvas{position:absolute;inset:0;margin:auto;z-index:2;width:67%;height:auto;aspect-ratio:1;max-width:none;pointer-events:none}\n.sg-eclipse[aria-checked=true]{color:#fffbf3;box-shadow:0 .08em .45em #0602027d,inset .02em .045em .13em #fff5,inset -.03em -.05em .125em #fff5,inset .025em .05em .15em #000b}\n.sg-eclipse[aria-checked=true] .sg-lens{background:radial-gradient(ellipse at 56% 80%,#ffecd122,transparent 74%),linear-gradient(158deg,#f3e4d461,#3e3a393e 25%,#0807095e 47%,#211d1a55 80%,#facfa844);box-shadow:.14em .2em .44em -.08em #0009,.03em .05em .11em #0008,inset .045em .09em .123em #fff9,inset .11em .16em .16em #110d0b99,inset -.06em -.07em .145em #fff5e3d1,inset -.11em -.15em .27em #5540326b}\n.sg-eclipse[aria-checked=true] .sg-lens{transform:translateX(98.72%)}\n.sg-eclipse .sg-sky{position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:-1;background:linear-gradient(154deg,#ffffff4f,#b2a29235 49%,#fff9ee72),radial-gradient(ellipse at 65% 100%,#fff8e8,#c9c2bd80 65%,#ede7e080);opacity:calc(1 - var(--night,0))}\n.sg-eclipse[aria-checked=true] .sg-night,.sg-eclipse[aria-checked=false] .sg-day{opacity:0}\n.sg-eclipse:hover .sg-lens{filter:brightness(1.06)}\n.sg-eclipse{touch-action:pan-y pinch-zoom;user-select:none;-webkit-user-select:none;cursor:grab}\n.sg-eclipse[data-dragging]{cursor:grabbing}\n.sg-eclipse[hidden]{display:none}\n.sg-eclipse .sg-lens::after,.sg-eclipse .sg-lens::before,.sg-eclipse::before{opacity:var(--sg-glass,1)}\n.sg-eclipse .sg-lens{background-color:rgb(255 245 230 / calc((1 - var(--sg-glass,1)) * .9))}\n.sg-eclipse[aria-checked=true] .sg-lens{background-color:rgb(32 29 28 / calc(1 - var(--sg-glass,1)))}\n@media(prefers-reduced-motion:reduce){.sg-eclipse{transition:none}}\n@media(forced-colors:active){.sg-eclipse,.sg-eclipse .sg-lens{outline:1px solid ButtonText}.sg-eclipse .sg-symbol{opacity:1!important}.sg-eclipse canvas{display:none}}";
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>(x=clamp(x),x*x*(3-2*x));
  // Draw the eclipse at a fixed resolution. Only the moving glyph is rasterized.
  function paint(g,t){
    const {PI,cos,sin}=Math;
    const night=ease((t-.50)/.35),eclipse=ease((t-.12)/.31)*(1-ease((t-.55)/.27));
    const rays=1-ease((t-.13)/.28);
    g.clearRect(0,0,320,320);
    g.save();g.translate(160,160);
    function disk(r,color,x=0,y=0){
      g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,2*PI);g.fill();
    }
    function halo(x,y,r,a,b){
      const light=g.createRadialGradient(x,y,0,x,y,r);
      light.addColorStop(0,a);light.addColorStop(1,b);disk(r,light,x,y);
    }
    let r=35+30*ease(t/.44)-3*night;
    if(rays>0){
      g.save();g.rotate((1-rays)*.55);
      g.lineCap='round';g.lineWidth=8.7*rays+.2;
      g.strokeStyle='#2b241f';g.globalAlpha=rays;
      for(let n=0;n<8;n++){
        g.rotate(PI/4);g.beginPath();g.moveTo(0,52+6*rays);g.lineTo(0,60+15*rays);g.stroke();
      }
      g.restore();
    }
    if(eclipse){
      g.globalAlpha=eclipse;
      halo(0,0,148,'#ffc45cc7','#ffb14700');
      g.shadowBlur=14;g.shadowColor='#ffd17d';disk(r+3.3,'#ffe8b4');g.shadowBlur=0;
      g.globalAlpha=1;
    }
    const sun=g.createLinearGradient(-40,-50,36,50);
    sun.addColorStop(0,'#55493f');sun.addColorStop(.48,'#2c2420');sun.addColorStop(1,'#100d0c');
    disk(r,sun);g.globalAlpha=eclipse;disk(r,'#110f11');g.globalAlpha=night;disk(r,'#fffaf2');g.globalAlpha=1;
    if(night){
      g.globalCompositeOperation='destination-out';
      disk(55*night,'black',41-3*night,-41+3*night);
      g.globalCompositeOperation='source-over';
    }
    if(eclipse){
      const a=-3.05+5.1*ease((t-.17)/.56);
      g.globalAlpha=eclipse;
      const x=cos(a)*(r+1),y=sin(a)*(r+1);
      halo(x,y,44,'#ffe6a9cc','#ffd38a00');halo(x,y,13,'#fffdf0','#ffd37500');disk(3.8,'white',x,y);
    }
    g.restore();
  }
  function mount(el,{dark=false,width,duration=1180,glass=1,onChange=()=>{},onFrame=()=>{}}={}){
    const originalNodes=[...el.childNodes];
    const hadClass=el.classList.contains('sg-eclipse');
    const attrs=['type','role','aria-label','aria-checked','title','hidden','data-dragging'].map(k=>[k,el.getAttribute(k)]);
    const styles=['--sg-w','--sg-glass','--night'].map(k=>[k,el.style.getPropertyValue(k),el.style.getPropertyPriority(k)]);
    if(!document.getElementById('sg-eclipse-style')){
      const sheet=document.createElement('style');sheet.id='sg-eclipse-style';sheet.textContent=style;document.head.append(sheet);
    }
    el.classList.add('sg-eclipse');el.type='button';el.setAttribute('role','switch');el.setAttribute('aria-label','Dark mode');
    el.innerHTML='<svg aria-hidden="true" viewBox="0 0 28 28" class="sg-symbol sg-day"><circle cx="14" cy="14" r="5.8"/><path d="M14 2v2.6M14 23.4V26M2 14h2.6m18.8 0H26M5.5 5.5l1.8 1.8m13.4 13.4 1.8 1.8M5.5 22.5l1.8-1.8M20.7 7.3l1.8-1.8"/></svg><svg aria-hidden="true" viewBox="0 0 28 28" class="sg-symbol sg-night"><path d="M15 2a8.8 8.8 0 0 0 11 11A12 12 0 1 1 15 2Z"/></svg><span aria-hidden="true" class="sg-lens"><canvas width="320" height="320"></canvas></span>';
    const lens=el.lastElementChild,g=lens.firstChild.getContext('2d'),day=el.firstElementChild,moon=day.nextElementSibling;
    const sky=document.createElement('span');sky.className='sg-sky';sky.setAttribute('aria-hidden','true');el.prepend(sky);
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const events=new AbortController(),listen=(name,fn)=>el.addEventListener(name,fn,{signal:events.signal});
    let current=+dark,frame=0,drag,swallow=false;
    if(Number.isFinite(width))el.style.setProperty('--sg-w',Math.max(48,width)+'px');
    el.style.setProperty('--sg-glass',clamp(glass));
    function show(t){
      current=t;
      const k=clamp(t),middle=Math.sin(k*Math.PI);
      lens.style.transform='translateX('+(98.72*t)+'%) scale('+(1+.042*middle)+','+(1-.044*middle)+')';
      lens.style.setProperty('--glint',(-16+31*k)+'%');
      day.style.opacity=.77*ease((k-.56)/.31);
      moon.style.opacity=.77*(1-ease((k-.13)/.31));
      el.style.setProperty('--night',ease((k-.17)/.58));
      paint(g,k);onFrame(k);
    }
    function set(value,animate=true){
      if(events.signal.aborted)return;
      if(drag?.active){swallow=true;drag=null;el.removeAttribute('data-dragging')}
      dark=!!value;
      cancelAnimationFrame(frame);
      el.setAttribute('aria-checked',String(dark));el.title=dark?'Switch to light mode':'Switch to dark mode';
      const from=current,to=+dark;
      if(reduce.matches||!animate||duration<=0||Math.abs(to-from)<.005){show(to);return}
      const start=performance.now(),length=duration*Math.max(.24,Math.abs(to-from));
      function tick(now){
        const p=clamp((now-start)/length);
        // Two accelerations leave time for the gold rim at the midpoint.
        const k=.46*ease(p/.46)+.10*ease((p-.26)/.48)+.44*ease((p-.55)/.4)+.012*Math.sin(clamp((p-.84)/.16)*Math.PI);
        show(from+(to-from)*k);
        if(p<1&&!reduce.matches)frame=requestAnimationFrame(tick);else show(to);
      }
      frame=requestAnimationFrame(tick);
    }
    listen('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary||drag)return;
      swallow=false;
      drag={id:e.pointerId,x:e.clientX,last:e.clientX,at:e.timeStamp,speed:0,travel:el.getBoundingClientRect().width*.464};
      el.setPointerCapture(e.pointerId);
    });
    listen('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const dx=e.clientX-drag.x;
      if(!drag.active){
        if(Math.abs(dx)<3)return;
        drag.active=true;drag.start=current;cancelAnimationFrame(frame);
        el.setAttribute('data-dragging','');
      }
      const t=clamp(drag.start+dx/drag.travel);
      drag.speed=(e.clientX-drag.last)/Math.max(8,e.timeStamp-drag.at)/drag.travel;
      drag.at=e.timeStamp;drag.last=e.clientX;
      // A soft detent lets the ring stay visible while the pointer is still.
      const delta=t-.5;
      show(.5+delta*ease((Math.abs(delta)-.035)/.095));
    });
    function finish(e){
      if(!drag||e.pointerId!==drag.id)return;
      const d=drag;drag=null;
      el.removeAttribute('data-dragging');
      if(!d.active)return;
      swallow=true;
      const velocity=e.timeStamp-d.at<80?d.speed:0;
      const projected=current+Math.max(-.22,Math.min(.22,velocity*85));
      const next=e.type==='pointerup'?projected>=.5:dark;
      const changed=next!==dark;
      set(next);
      if(changed)onChange(dark);
    }
    for(const name of ['pointerup','pointercancel','lostpointercapture'])listen(name,finish);
    listen('click',e=>{
      if(swallow&&e.detail){swallow=false;e.preventDefault();return}
      set(!dark);onChange(dark);
    });
    set(dark,false);el.hidden=false;
    function destroy(){
      if(events.signal.aborted)return;
      cancelAnimationFrame(frame);events.abort();
      if(drag&&el.hasPointerCapture(drag.id))el.releasePointerCapture(drag.id);
      el.replaceChildren(...originalNodes);el.classList.toggle('sg-eclipse',hadClass);
      for(const [name,value] of attrs){
        if(value===null)el.removeAttribute(name);else el.setAttribute(name,value);
      }
      for(const [name,value,priority] of styles)el.style.setProperty(name,value,priority);
    }
    return {set,destroy,get dark(){return dark}};
  }
  // Reflect the current choice in the page, even if storage is unavailable.
  function page(el,{mode='system',key='',onChange=()=>{},onFrame=()=>{},...options}={}){
    const os=matchMedia('(prefers-color-scheme: dark)');
    const html=document.documentElement;
    const valid=value=>value==='dark'||value==='light';
    if(key)try{const saved=localStorage.getItem(key);if(valid(saved))mode=saved}catch{}
    let current;
    function apply(dark){
      if(current===dark)return;
      current=dark;
      html.dataset.scheme=dark?'dark':'light';
      const meta=document.querySelector('meta[name=theme-color]');
      if(meta)meta.content=dark?'#111114':'#ffffff';
      document.dispatchEvent(new CustomEvent('silkglass-scheme',{detail:dark}));
    }
    const active=()=>valid(mode)?mode==='dark':os.matches;
    const control=mount(el,{...options,dark:active(),onFrame:t=>{apply(t>=.45);onFrame(t)},onChange(dark){
      mode=dark?'dark':'light';
      if(key)try{localStorage.setItem(key,mode)}catch{}
      onChange(mode);
      if(el.id==='appearance'&&window!==parent)parent.postMessage({type:'silkglass-appearance',mode},'*');
    }});
    function set(next,animate=true){mode=next;control.set(active(),animate)}
    function preview(e){
      if(e.source===parent&&e.data?.type==='silkglass-preview'&&valid(e.data.mode))set(e.data.mode);
    }
    if(el.id==='appearance'&&window!==parent&&location.href==='about:srcdoc')addEventListener('message',preview);
    function follow(){if(!valid(mode))set('system',false)}
    os.addEventListener('change',follow);
    function destroy(){control.destroy();os.removeEventListener('change',follow);removeEventListener('message',preview)}
    return {set,destroy,get mode(){return mode}};
  }
  root.SilkglassEclipse={mount,page};
})(globalThis);
