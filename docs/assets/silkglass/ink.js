/*! Silkglass Ink · MIT · Copyright (c) 2026 Paras Javeri */
(function(root){
  'use strict';
  function mount(el,{duration=700}={}){
    const before=el.style.position;
    if(getComputedStyle(el).position==='static')el.style.position='relative';
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('viewBox','0 0 400 40');svg.setAttribute('preserveAspectRatio','none');
    svg.style.cssText='position:absolute;left:-2%;bottom:-.24em;width:104%;height:.33em;overflow:visible;pointer-events:none;fill:none;stroke:var(--ink-color,currentColor);stroke-width:4;stroke-linecap:round;stroke-linejoin:round';
    path.setAttribute('pathLength','1');
    svg.append(path);el.append(svg);
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    let draw;
    function curve(t=.5){
      const y=10+16*t;
      path.setAttribute('d','M6 32 Q '+(110+t*140)+' -4 394 '+y+' Q 320 '+(y-1)+' 264 '+(y+11));
    }
    function replay(){
      draw?.cancel();
      if(!motion.matches&&duration>0)draw=path.animate([{strokeDasharray:'1',strokeDashoffset:1},{strokeDasharray:'1',strokeDashoffset:0}],{duration,easing:'cubic-bezier(.35,0,.14,1)'});
    }
    function move(e){
      if(motion.matches)return;
      const box=el.getBoundingClientRect();
      curve(Math.max(0,Math.min(1,(e.clientX-box.left)/box.width)));
    }
    function reset(){curve()}
    el.addEventListener('pointermove',move);el.addEventListener('pointerleave',reset);
    curve();replay();
    return {replay,destroy(){
      draw?.cancel();svg.remove();el.style.position=before;
      el.removeEventListener('pointermove',move);el.removeEventListener('pointerleave',reset);
    }};
  }
  root.SilkglassInk={mount};
})(globalThis);
