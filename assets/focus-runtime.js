/* Workspace availability and active intervals. Never writes reading history. */
(()=>{
  'use strict';
  if(window.ZhiliaoFocus)return;
  const embedded=parent!==window&&new URLSearchParams(location.search).get('portal')==='embedded';
  let active=!embedded,away=false,last=null,until=0;
  const visible=()=>active&&!away&&document.visibilityState==='visible';
  const foreground=()=>visible()&&document.hasFocus();
  let pendingPress=null;
  function reset(){
    pendingPress=null;last=null;until=0;
    window.dispatchEvent(new CustomEvent('zhiliao:focus-change',{detail:{active:foreground()}}));
  }
  function record(now){
    pendingPress=null;
    if(last===null||now>=until||now-last>5000)last=now;
    until=now+60000;
  }
  function activity(event){
    if(!event.isTrusted||!visible())return;
    const now=performance.now();
    if(document.hasFocus()){record(now);return;}
    // The browser may focus an iframe only after dispatching pointerdown.
    if(event.type!=='pointerdown'&&event.type!=='touchstart')return;
    const press=pendingPress={at:now};
    setTimeout(()=>{
      if(pendingPress!==press)return;
      pendingPress=null;
      if(foreground()&&performance.now()-press.at<=500)record(press.at);
    },0);
  }
  function take(){
    if(!foreground()||last===null){last=null;return 0;}
    const now=performance.now(),start=last;
    last=now>=until?null:now;
    return now-start>5000?0:Math.max(0,Math.min(now,until)-start);
  }
  function observe(doc){
    for(const type of ['pointerdown','keydown','wheel','touchstart','input']){
      doc.addEventListener(type,activity,{capture:true,passive:true});
    }
  }
  observe(document);
  const debug=document.getElementById('debugWorkspace');
  debug?.addEventListener('load',()=>{if(debug.contentDocument)observe(debug.contentDocument);});
  document.addEventListener('visibilitychange',reset);
  window.addEventListener('pagehide',()=>{away=true;reset();});
  window.addEventListener('pageshow',()=>{away=false;reset();});
  window.addEventListener('blur',reset);
  window.addEventListener('focus',()=>{
    const press=pendingPress;
    reset();
    if(press&&foreground()&&performance.now()-press.at<=500)record(press.at);
  });
  function coordinator(){
    try{return (embedded?parent:window).ZhiliaoReminders;}catch{return null;}
  }
  window.ZhiliaoFocus={foreground,take,coordinator,setActive(value){
    if(active!==!!value){active=!!value;reset();}
  }};
})();
