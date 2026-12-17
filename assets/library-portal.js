(() => {
  'use strict';
  if(window.ZhiliaoPortalFileEntry)return;
  const routes=window.ZhiliaoPortalRoutes,$=id=>document.getElementById(id);
  const model=$('buildingFrame'),workspace=$('workspaceFrame'),reading=$('readingFrame');
  const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
  let state=routes.route(null),generation=0,shown=null,buildingAPI=null,workspaceAPI=null;
  const loads=new Map();
  function memoryMode(value){
    document.body.classList.toggle('memory-focus',!!value&&shown==='workspace'&&state.floor===5&&state.view==='history');
  }
  function readerMode(value){document.body.classList.toggle('reading-focus',!!value&&shown==='reading'&&state.view==='reading');}
  function address(path){const url=new URL(path,location.href);for(const key of ['sharecode','env']){const value=new URL(location.href).searchParams.get(key);if(value)url.searchParams.set(key,value)}return url.href;}
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function waitFor(check,timeout=45000){const start=Date.now();while(true){const result=check();if(result)return result;if(Date.now()-start>=timeout)throw Error('空间加载超时，请重试或独立打开。');await delay(70)}}
  function load(frame,url,ready){
    if(loads.has(frame))return loads.get(frame);
    const task=(async()=>{
      const previousDocument=frame.contentDocument;
      if(url)frame.src=address(url);
      // Business readiness is authoritative; analytics and other remote assets
      // must not hold a usable page behind the iframe's window.load event.
      await waitFor(()=>{
        try{const href=frame.contentWindow.location.href,doc=frame.contentDocument;return doc&&(!url||doc!==previousDocument)&&doc.readyState!=='loading'&&href!=='about:blank'}
        catch(_){throw Error('当前入口无法访问楼层页面，请通过本地服务打开知了。')}
      });
      await ready(frame.contentWindow);
      return frame.contentWindow;
    })();loads.set(frame,task);task.catch(()=>{if(loads.get(frame)===task)loads.delete(frame)});return task;
  }
  async function getBuilding(){
    if(!buildingAPI) buildingAPI=window.createFolio?.($('folioArt'),routes.floors) || {overview(){},pause(){},select(){},highlight(){}};
    return buildingAPI;
  }
  $('beginStudy').onclick=()=>navigate(buildingAPI?.current || 1);
  function getWorkspace(view){return load(workspace,'index.html?portal=embedded&v=chapters-1#/'+view,async win=>{
    await waitFor(()=>{if(win.ZhiliaoWorkspace?.failed())throw Error(win.ZhiliaoWorkspace.failureMessage());return win.ZhiliaoWorkspace?.ready()});workspaceAPI=win.ZhiliaoWorkspace;
  });}
  function getReading(){return load(reading,'library.html?v=chapters-1',async win=>{
    await waitFor(()=>win.ZhiliaoLibrary?.ready());
  });}
  function tools(open){
    $('floorTools').classList.toggle('expanded',open);
    $('toolsToggle').setAttribute('aria-expanded',String(open));
  }
  $('toolsToggle').onclick=()=>tools(!$('floorTools').classList.contains('expanded'));
  document.addEventListener('click',e=>{if(!e.target.closest('#toolsToggle'))tools(false)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('floorTools').classList.contains('expanded')){tools(false);$('toolsToggle').focus()}});
  window.addEventListener('blur',()=>tools(false));
  function paint(next){
    tools(false);
    for(const a of $('floorLinks').querySelectorAll('a')){if(Number(a.dataset.floor)===next.floor)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
    $('portal').classList.toggle('in-floor',!!next.floor);
    if(!next.floor){document.title='知了 · 数字图书馆';return;}
    const floor=routes.floors[next.floor-1];$('floorNumber').textContent='0'+next.floor+' / '+floor.purpose;
    $('floorTitle').textContent=floor.name;document.title=floor.name+' · 知了';
    $('floorViews').replaceChildren(...floor.views.map(([value,label])=>new Option(label,value)));
    if(['notes','settings'].includes(next.view))$('floorViews').add(new Option(next.view==='notes'?'公共笔记':'设置与账号',next.view));
    $('floorViews').value=next.view;
    $('floorContext').textContent=next.floor===4?'个人电子书保存到账号私有云空间；支持 PDF、EPUB 文本与 TXT。原交互书架保留在阅读页入口。':next.floor===5?'个人档案汇总学习、练习与阅读记录。知识评估仅供参考。':'保留现有学习业务与数据来源；未完成的能力以原页面状态为准。';
  }
  async function navigate(floor,view,options={}){
    const next=routes.route(floor,view),same=routes.hash(next)===routes.hash(state);
    if(same&&!options.force&&$('loadError').hidden&&(!next.floor||!$('floorHost').hidden))return;
    if(shown==='reading'&&next.view!=='reading'&&reading.contentWindow.ZhiliaoLibrary&&!(await reading.contentWindow.ZhiliaoLibrary.canLeave())){history.replaceState(null,'',routes.hash(state));return;}
    // Retain the existing notes guard before leaving the whole workspace.
    if(shown==='workspace'&&(!next.floor||next.view==='reading')&&workspaceAPI&&!workspaceAPI.canLeave()){
      history.replaceState(null,'',routes.hash(state));return;
    }
    // Workspace navigation checks its own existing guard, once, before committing host state.
    if(next.floor&&next.view!=='reading'&&workspaceAPI&&!workspaceAPI.navigate(next.view)){
      history.replaceState(null,'',routes.hash(state));return;
    }
    if(shown==='reading')reading.contentWindow.ZhiliaoLibrary?.setReadingActive?.(false);
    if(document.body.classList.contains('memory-focus')){
      workspace.contentWindow.dispatchEvent(new Event('zhiliao:leave-memory'));
      memoryMode(false);
    }
    readerMode(false);
    const internal=shown==='workspace'&&next.floor===state.floor&&next.view!=='reading'&&!$('floorHost').inert;
    const token=++generation;
    state=next;
    if(!options.fromHistory)history.pushState(null,'',routes.hash(next));
    paint(next);$('loadError').hidden=true;
    if(internal){$('sceneStatus').hidden=true;return;}
    $('sceneStatus').hidden=false;
    $('sceneStatus').textContent=next.floor?'0'+next.floor+'　/　'+routes.floors[next.floor-1].name:'返回图书馆首页';
    const host=$('floorHost');host.classList.add('is-loading');host.inert=true;
    // Keep the existing scene and business documents mounted, not recreated on every switch.
    buildingAPI?.pause(false);model.inert=false;model.parentElement.classList.remove('is-covered');
    workspaceAPI?.setActive(false);
    try{
      if(!next.floor){
        await getBuilding();if(token!==generation)return;buildingAPI.overview();
        await delay(reduced()?0:220);if(token!==generation)return;
        host.hidden=true;workspace.hidden=true;reading.hidden=true;shown=null;
        await delay(reduced()?0:420);if(token!==generation)return;
        $('sceneStatus').hidden=true;
        return;
      }
      const scene=getBuilding().then(async()=>{if(token===generation){buildingAPI.select(next.floor);if(!reduced())await delay(320)}}).catch(()=>{});
      if(next.view==='reading')await getReading();else {await getWorkspace(next.view);if(token!==generation)return;if(!workspaceAPI.navigate(next.view))throw Error('页面切换已取消，请返回原空间继续保存笔记。');}
      if(token!==generation)return;
      await Promise.race([scene,delay(1600)]);if(token!==generation)return;
      workspace.hidden=next.view==='reading';reading.hidden=next.view!=='reading';
      shown=next.view==='reading'?'reading':'workspace';
      host.hidden=false;
      // Resize observers in the original shelf see its real, visible dimensions.
      (shown==='reading'?reading:workspace).contentWindow.dispatchEvent(new Event('resize'));
      if(shown==='workspace')workspaceAPI.setActive(true);
      if(shown==='reading'){reading.contentWindow.ZhiliaoLibrary.setReadingActive?.(true);reading.contentWindow.ZhiliaoLibrary.refreshSession();}
      if(shown==='reading')readerMode(reading.contentWindow.ZhiliaoLibrary.isReading());
      await new Promise(requestAnimationFrame);if(token!==generation)return;
      host.classList.remove('is-loading');host.inert=false;model.inert=true;model.parentElement.classList.add('is-covered');
      setTimeout(()=>{if(token===generation||model.inert)buildingAPI?.pause(true)},reduced()?0:400);
      $('sceneStatus').hidden=true;
      // A workspace action may already have focused its destination during the transition.
      const active=shown==='workspace'&&workspace.contentDocument?.activeElement;
      const destination=active&&active.closest('[data-portal-focus]');
      const keepFocus=document.activeElement===workspace&&destination&&destination.dataset.portalFocus===next.view&&
        !destination.closest('[hidden],[inert]')&&destination.getClientRects().length>0;
      if(!keepFocus)$('floorTitle').focus({preventScroll:true});
    }catch(error){
      if(token!==generation)return;
      host.hidden=true;$('errorText').textContent=error.message;$('loadError').hidden=false;$('sceneStatus').hidden=true;
      $('standalone').href=address(!next.floor?'portal.html':next.view==='reading'?'library.html':'index.html#/'+next.view);
    }
  }
  window.ZhiliaoPortal={navigate,memoryMode,hover(floor){$('floorLinks').querySelectorAll('a').forEach(a=>a.classList.toggle('is-hovered',Number(a.dataset.floor)===floor))},
    floorName:floor=>routes.floors[floor-1]?.name||'',
    workspaceChanged(view){if(shown==='workspace'){const next=routes.fromWorkspace(view,state.floor);if(routes.hash(next)!==routes.hash(state))navigate(next.floor,next.view)}},
    getState:()=>({...state}),getBuilding,
    async openReadingNote(book,event){
      await navigate(4,'reading');
      if(shown==='reading'&&state.floor===4&&$('loadError').hidden)
        await reading.contentWindow.ZhiliaoLibrary.openNote(book,event);
    },
    async requestLogin(){await navigate(5,'settings');if(shown==='workspace')workspaceAPI.requestLogin()},
    authChanged(){reading.contentWindow?.ZhiliaoLibrary?.refreshSession()},readerMode
  };
  $('floorLinks').replaceChildren(...routes.floors.map(floor=>{
    const a=document.createElement('a');a.className='floor-link';a.href=routes.hash(routes.route(floor.id));a.dataset.floor=floor.id;
    a.setAttribute('aria-label','第'+floor.id+'层，'+floor.name+'，'+floor.purpose);
    a.innerHTML='<span class="floor-index">0'+floor.id+'</span><span class="floor-copy"><strong>'+floor.name+'</strong><small>'+floor.purpose+'</small></span><span class="short-name">'+['学习','题库','图谱','阅读','我的'][floor.id-1]+'</span>';
    a.onclick=event=>{event.preventDefault();navigate(floor.id)};
    a.onmouseenter=()=>buildingAPI?.highlight(floor.id);a.onmouseleave=()=>buildingAPI?.highlight(state.floor);
    a.onfocus=a.onmouseenter;a.onblur=a.onmouseleave;
    return a;
  }));
  let collapsed=matchMedia('(max-width:600px)').matches;
  function collapse(){ $('directory').classList.toggle('is-collapsed',collapsed);$('portal').classList.toggle('directory-collapsed',collapsed);$('directoryToggle').setAttribute('aria-expanded',String(!collapsed));$('directoryToggle').textContent=collapsed?'+':'−';$('directoryToggle').setAttribute('aria-label',collapsed?'展开楼层目录':'收起楼层目录');}
  collapse();$('directoryToggle').onclick=()=>{collapsed=!collapsed;collapse()};
  for(const id of ['overview','returnOverview'])$(id).onclick=()=>navigate(null);
  document.querySelector('.portal-brand').onclick=event=>{event.preventDefault();navigate(null)};
  $('floorViews').onchange=()=>navigate(state.floor,$('floorViews').value);
  $('notes').onclick=()=>navigate(state.floor||4,'notes');$('settings').onclick=()=>navigate(state.floor||5,'settings');
  $('account').onclick=async()=>{await navigate(state.floor||5,'settings');if(shown==='workspace')workspaceAPI.account()};
  $('retry').onclick=()=>{const frame=!state.floor?model:state.view==='reading'?reading:workspace;loads.delete(frame);if(frame===model){buildingAPI?.overview()}else if(frame===workspace)workspaceAPI=null;navigate(state.floor,state.view,{force:true,fromHistory:true})};
  $('dismissError').onclick=()=>{$('loadError').hidden=true;};
  // Open in this tab: the failed host and its GPU scene are actually released.
  $('standalone').onclick=()=>{++generation;$('loadError').hidden=true;buildingAPI?.pause(true);};
  window.addEventListener('hashchange',()=>{const next=routes.parse(location.hash);navigate(next.floor,next.view,{fromHistory:true})});
  document.addEventListener('visibilitychange',()=>buildingAPI?.pause(document.hidden||!!state.floor&&$('buildingHost').classList.contains('is-covered')));
  const initial=routes.parse(location.hash);navigate(initial.floor,initial.view,{force:true,fromHistory:true});
})();
