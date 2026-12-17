/* Only the top document displays reminders. The workspace still owns the clock and editor. */
(()=>{
  'use strict';
  if(parent!==window||window.ZhiliaoReminders||!window.ZhiliaoCareCore)return;
  const core=window.ZhiliaoCareCore,prefs=window.ZhiliaoQuiet,personal='zhiliao.reminders.v1',care='zhiliao.care.v1';
  const $=id=>document.getElementById(id);
  const card=document.createElement('aside');
  card.className='zh-notice';card.hidden=true;card.setAttribute('aria-label','知了提醒');
  card.innerHTML='<div role="status"><small></small><p></p></div><footer></footer><button class="quiet-shortcut" type="button"></button>';
  const shortcut=card.querySelector('.quiet-shortcut');
  shortcut.onclick=()=>{try{prefs.pause('hour');}catch{title.textContent='暂停未保存，请重试';}};
  document.body.append(card);
  const title=card.querySelector('small'),text=card.querySelector('p'),actions=card.querySelector('footer');
  const watched=new WeakSet(),drag=new Set();
  let quietUntil=0,current=null,release=null,requesting=false,away=false;
  function observe(doc){
    if(!doc||watched.has(doc))return;
    watched.add(doc);
    const quiet=ms=>{quietUntil=Math.max(quietUntil,performance.now()+ms);};
    for(const type of ['input','compositionupdate','keydown','wheel','pointerdown','pointerup','pointercancel']){
      doc.addEventListener(type,e=>{
        if(!e.isTrusted)return;
        if(type==='pointerup'||type==='pointercancel')drag.delete(e.pointerId);
        if(card.contains(e.target)||type==='keydown'&&['Tab','Shift'].includes(e.key))return;
        if(type==='pointerdown')drag.add(e.pointerId);
        quiet(type==='input'||type==='compositionupdate'||type==='keydown'?3500:900);
        if(!card.hidden)hide();
      },{capture:true,passive:true});
    }
    doc.defaultView.addEventListener('blur',()=>drag.clear());
    doc.defaultView.addEventListener('pagehide',()=>drag.clear());
  }
  function ready(){
    if(away||document.hidden||!document.hasFocus()||document.body.classList.contains('memory-focus')||
      $('loadError')&&!$('loadError').hidden)return false;
    const host=$('floorHost');
    if(host&&host.inert&&(!host.hidden||window.ZhiliaoPortal?.getState().floor))return false;
    const frame=host&&(host.hidden?$('buildingFrame'):$('readingFrame').hidden?$('workspaceFrame'):$('readingFrame'));
    const doc=frame?frame.contentDocument:document;
    if(!doc)return false;
    card.classList.toggle('night',!!doc.querySelector('#reader.night:not([hidden])'));
    card.classList.toggle('reading',frame?.id==='readingFrame');
    observe(doc);
    const debug=doc.getElementById('debugWorkspace');
    if(debug)observe(debug.contentDocument);
    // Leave the reduced visual viewport to the keyboard and the active editor.
    const viewport=window.visualViewport;
    if(viewport&&innerHeight-viewport.height>120&&
      (doc.activeElement?.matches('input,textarea,[contenteditable]')||doc.activeElement===debug))return false;
    if(doc.querySelector('dialog[open],.companion:not([hidden]) .companion-panel:not([hidden])'))return false;
    return !drag.size&&performance.now()>=quietUntil;
  }
  function read(){
    const settings=prefs.read();
    if(prefs.quiet(settings))return null;
    if(localStorage.getItem('zhiliao.companion.hidden.v1')==='1')return null;
    const now=Date.now(),items=JSON.parse(localStorage.getItem(personal)||'[]');
    const due=Array.isArray(items)?items.filter(i=>i?.enabled&&typeof i.text==='string'&&Number.isFinite(i.time)&&i.time<=now&&!(i.deferUntil>now)):[];
    if(settings.personal&&due.length)return {key:JSON.stringify(due),items,due};
    const state=core.normalize(JSON.parse(localStorage.getItem(care)||'null'));
    if(state.enabled&&state.pending&&state.elapsed>=state.snoozeUntil)
      return {key:'care:'+state.pending+':'+state.lastMessage,state};
    const workspace=$('workspaceFrame')?.contentWindow||window;
    const study=workspace.ZhiliaoStudyReminders?.next();
    return study?{key:study.id,study}:null;
  }
  function hide(){
    if(current){title.textContent='';text.textContent='';actions.replaceChildren();shortcut.textContent='';}
    card.hidden=true;current=null;
    if(release){release();release=null;}
  }
  let opening=false;
  async function handle(action){
    if(opening)return;
    try{
      const notice=read();
      if(!notice||notice.key!==current||document.hidden||away){hide();return;}
      if(notice.study){
        opening=true;
        if(!await notice.study.handle(action)){hide();return;}
      }else if(notice.due){
        const now=Date.now();
        for(const item of notice.due){
          if(action==='later'){item.deferUntil=now+300000;continue;}
          delete item.deferUntil;
          if(item.repeat==='once')item.enabled=false;
          else{
            const d=new Date(item.time);
            do{d.setDate(d.getDate()+(item.repeat==='weekly'?7:1));}while(d.getTime()<=now);
            item.time=d.getTime();
          }
        }
        localStorage.setItem(personal,JSON.stringify(notice.items));
        window.dispatchEvent(new Event('zhiliao:reminders-updated'));
      }else localStorage.setItem(care,JSON.stringify(core.action(notice.state,action)));
      quietUntil=performance.now()+1500;hide();
    }catch{title.textContent='未能保存，请重试';}finally{opening=false;}
  }
  function show(notice){
    if(current===notice.key)return;
    current=notice.key;
    const scheduled=!!notice.due;
    title.textContent=notice.study?notice.study.title:scheduled?'知了 · 学习提醒'+(notice.due.length>1?' × '+notice.due.length:''):'知了 · 专注 '+notice.state.pending+' 分钟';
    text.textContent=notice.study?notice.study.body:scheduled?notice.due.map(i=>i.text).join('\n'):
      ['看看远处，给眼睛一点休息时间。','停一停，喝点水。','起来活动一下，换个舒服的姿势。'][Math.abs(notice.state.lastMessage)%3];
    actions.replaceChildren();
    const options=notice.study?[...notice.study.options,['later','5 分钟后提醒'],['dismiss','今天不再提醒']]:scheduled?[['dismiss','知道了'],['later','5 分钟后提醒']]:
      [['rest','休息好了'],['later','再专注 5 分钟'],['dismiss','知道了'],['disable','关闭自动提醒']];
    for(const [key,label] of options){
      const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.notice=key;
      b.onclick=()=>handle(key);actions.append(b);
    }
    shortcut.textContent='暂停全部提醒 1 小时';
    card.hidden=false;
  }
  function refresh(){
    try{
      if(!ready()){hide();return;}
      const notice=read();
      if(!notice){hide();return;}
      if(release||!navigator.locks){show(notice);return;}
      if(requesting)return;
      requesting=true;
      navigator.locks.request('zhiliao.notice.v1',{ifAvailable:true},lock=>{
        if(!lock||!ready())return;
        const latest=read();if(!latest)return;
        show(latest);
        return new Promise(resolve=>{release=resolve;});
      }).catch(hide).finally(()=>{requesting=false;});
    }catch{hide();}
  }
  observe(document);
  window.ZhiliaoReminders={refresh};
  window.addEventListener('pagehide',()=>{away=true;hide();});
  window.addEventListener('pageshow',()=>{away=false;refresh();});
  window.addEventListener('blur',()=>{if(!document.hasFocus())hide();});
  window.addEventListener('focus',refresh);
  window.addEventListener('zhiliao:quiet',refresh);
  window.addEventListener('storage',e=>{if(!e.key||[personal,care,prefs.key,'zhiliao.companion.hidden.v1'].includes(e.key))refresh();});
  document.addEventListener('visibilitychange',refresh);
  setInterval(refresh,1000);
})();
