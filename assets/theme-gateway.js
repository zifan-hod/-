/* Theme entrance uses the existing navigation handlers; no learning state is written. */
(()=>{
  'use strict';
  const message=document.getElementById('gatewayMessage');
  const initial=message.textContent;
  let navigating=false;
  document.querySelectorAll('.gateway-portal').forEach(link=>{
    const show=()=>{message.textContent=link.dataset.message;};
    const reset=()=>{message.textContent=initial;};
    link.addEventListener('pointerenter',show);link.addEventListener('focus',show);
    link.addEventListener('pointerleave',reset);link.addEventListener('blur',reset);
  });
  document.querySelectorAll('[data-space]').forEach(link=>link.addEventListener('click',async event=>{
    if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const target=document.querySelector('#nav [data-page="'+link.dataset.space+'"]');if(!target)return;
    event.preventDefault();if(navigating)return;navigating=true;
    let veil;
    try{
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        veil=document.createElement('div');veil.className='gateway-transition';veil.setAttribute('aria-hidden','true');
        const title=document.createElement('strong');title.textContent={knowledge:'让好奇继续。',debug:'让理解发生。',notes:'让思考留下。'}[link.dataset.space];
        const sub=document.createElement('span');sub.textContent='ZHILIAO / '+link.dataset.space.toUpperCase();veil.append(title,sub);document.body.append(veil);
        await veil.animate([{opacity:0,transform:'translateY(24px)'},{opacity:1,transform:'none'}],{duration:230,easing:'ease-out',fill:'forwards'}).finished;
      }
      target.click();
      document.querySelector('.page.active h1')?.setAttribute('tabindex','-1');
      document.querySelector('.page.active h1')?.focus({preventScroll:true});
      if(veil)await veil.animate([{opacity:1},{opacity:0}],{duration:270,easing:'ease-in',fill:'forwards'}).finished;
    }finally{veil?.remove();navigating=false;}
  }));
})();
