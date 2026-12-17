/* Read-only knowledge presentation. Source: existing registry and mastery engine. */
(function (root) {
  'use strict';
  function buildMap(registry,category='lang.c') {
    const nodes = registry.filter(n => n.id.startsWith(category+'.'));
    const byId = new Map(nodes.map(n => [n.id, n]));
    const levels = new Map();
    function depth(id, visiting = new Set()) {
      if (levels.has(id)) return levels.get(id);
      if (visiting.has(id)) throw new Error('知识先修关系存在循环');
      visiting.add(id);
      const parents = byId.get(id).prerequisites;
      if (parents.some(p => !byId.has(p))) throw new Error('知识先修节点缺失');
      const level = parents.length ? Math.max(...parents.map(p => depth(p, new Set(visiting)))) + 1 : 0;
      levels.set(id, level); return level;
    }
    const counts = new Map();
    const positioned = nodes.map(n => {
      const level = depth(n.id), row = counts.get(level) || 0;
      counts.set(level, row + 1);
      return { ...n, x: 24 + level * 226, y: 24 + row * 100, level };
    });
    return { nodes: positioned, edges: nodes.flatMap(n => n.prerequisites.map(from => ({ from, to: n.id }))), width: 24 + (Math.max(...levels.values()) + 1) * 226, height: 24 + Math.max(...counts.values()) * 100 };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { buildMap }; return; }
  const map = document.getElementById('knowledgeMap');
  if (!map) return;
  const center=root.ZhiliaoKnowledgeCenter;
  const catalog=center.getCatalog(), nodes=center.list();
  const groups=new Map(catalog.curricula.map(c=>[c.category_id,buildMap(nodes,c.category_id)]));
  const data={nodes:[...groups.values()].flatMap(g=>g.nodes),edges:[...groups.values()].flatMap(g=>g.edges)};
  let records=null;
  const courseFor=id=>root.ZhiliaoLearningCatalog?.courses().find(c=>c.knowledge_ids.includes(id));
  map.dataset.knowledgeSchema=center.schemaVersion;
  const byId = new Map(data.nodes.map(n => [n.id,n]));
  let evidence = {}, evidenceLoaded = false, selected = null, origin = null, openingRect = null, trail = [];
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const assessment=id=>root.ZhiliaoLearningModel?.masteryState(evidence[id]);
  function describe(n){
    const course=courseFor(n.id),result=assessment(n.id);
    const study=course ? root.ZhiliaoLearningWorkspace?.topicStatus(course.id,n.id)||'学习记录未读取' : '暂未开课';
    return study+' · '+(evidenceLoaded ? result.label+(result.score===null?'':' '+result.score+' 分') : '评估未读取');
  }
  function el(tag,cls,text) { const e=document.createElement(tag); if(cls)e.className=cls; if(text)e.textContent=text; return e; }
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('aria-hidden','true');map.append(svg);
  const paths=[];
  data.edges.forEach(edge=>{
    const a=byId.get(edge.from),b=byId.get(edge.to),path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',`M ${a.x+190} ${a.y+34} C ${a.x+210} ${a.y+34}, ${b.x-20} ${b.y+34}, ${b.x} ${b.y+34}`);
    path.style.animationDelay=(b.level*130)+'ms';svg.append(path);paths.push({path,...edge});
  });
  const buttons=new Map();
  data.nodes.forEach(n=>{
    const button=el('button','knowledge-node');button.type='button';button.dataset.knowledgeId=n.id;button.style.left=n.x+'px';button.style.top=n.y+'px';button.style.animationDelay=(n.level*130+70)+'ms';
    button.append(el('span','node-name',n.name),el('span','node-state',describe(n)));button.setAttribute('aria-haspopup','dialog');button.addEventListener('click',()=>open(n.id,button));map.append(button);buttons.set(n.id,button);
  });
  const dialog=el('dialog','knowledge-detail');dialog.setAttribute('aria-labelledby','nodeDetailTitle');
  const close=el('button','detail-close','关闭 ×');close.type='button';
  const detail=el('div','detail-content');dialog.append(close,detail);document.body.append(dialog);
  function relation(title,ids) {
    const section=el('section','node-relations');section.append(el('h3','',title));
    if(!ids.length)section.append(el('p','muted','这条学习路径暂未列出更多关联。'));
    ids.forEach(id=>{const b=el('button','relation-link',byId.get(id).name+' →');b.type='button';b.addEventListener('click',()=>{ trail.push(selected); open(id,origin); });section.append(b);});return section;
  }
  function highlight(id) {
    const relatives=new Set([id,...center.related(id),...byId.get(id).prerequisites,...data.edges.filter(e=>e.from===id).map(e=>e.to)]);
    buttons.forEach((b,key)=>{b.classList.toggle('is-selected',key===id);b.classList.toggle('is-related',relatives.has(key));b.classList.toggle('is-muted',!relatives.has(key));});
    paths.forEach(e=>e.path.classList.toggle('is-connected',e.from===id||e.to===id));
  }
  root.addEventListener('zhiliao:archive-topic',({detail:id})=>{
    const n=byId.get(id),button=buttons.get(id);
    if(!n||!button)return;
    reset();category.value=n.category_id;filter();open(id,button);
  });
  function open(id,source) {
    const alreadyOpen=dialog.open;selected=id;
    if(!alreadyOpen){trail=[];origin=source;openingRect=source.getBoundingClientRect();}
    const n=byId.get(id);detail.replaceChildren();
    if(trail.length){const back=el('button','relation-link','← 返回 '+byId.get(trail[trail.length-1]).name);back.type='button';back.addEventListener('click',()=>open(trail.pop(),origin));detail.append(back);}
    const course=courseFor(id);
    const intro=n.description||(course&&root.ZhiliaoLearningCatalog.lesson(course.id,id)?.introduction);
    detail.append(el('span','section-label','知识详情 / '+catalog.curricula.find(c=>c.category_id===n.category_id).name),Object.assign(el('h2','',n.name),{id:'nodeDetailTitle'}),el('p','detail-evidence',describe(n)),el('p','node-description',intro||'目录已收录此知识点，学习内容尚待补充。'));
    detail.append(el('div','graph-summary'));renderSummary();
    readingLinks(id);
    if(id==='lang.c.variables'){
      detail.append(el('h3','','从声明到运算'),el('p','node-description','变量是程序中具有类型和名称的对象。声明时确定类型，初始化提供初值；表达式读取变量的当前值进行运算。'),el('pre','node-facts','int a = 7;       // 声明并初始化整数 a\nint b = 2;       // 声明并初始化整数 b\nint q = a / b;   // 两个整数相除，q 的值是 3\ndouble r = a / 2.0; // 含浮点数，r 的值是 3.5'),el('p','muted','试着把 2.0 改成 2：表达式先执行整数除法，即使结果赋给 double，也仍然是 3.0。'));
    }
    const next=center.successors(id);
    if(n.prerequisites.length)detail.append(relation('先理解这些',n.prerequisites));
    if(next.length)detail.append(relation('接着可以学习',next));
    if(!next.length&&!n.prerequisites.length)detail.append(el('p','muted','尚未收录先修关系。'));
    if(center.related(id).length)detail.append(relation('相关知识 · 非先修',center.related(id)));
    const facts=n.category_id==='lang.c'?root.CodeMentorKbFacts.matchFacts(n.name):[];
    facts.forEach(fact=>{ detail.append(el('h3','',fact.title)); const list=el('ul','fact-list'); (fact.facts||[]).forEach(text=>list.append(el('li','',text))); detail.append(list); if(fact.example)detail.append(el('pre','node-facts',Array.isArray(fact.example)?fact.example.join('\n'):fact.example)); });
    const action=el('a','btn detail-debug','在调试工作区观察 →');action.href='#/debug';action.addEventListener('click',()=>finishClose(false));detail.append(action);
    detail.append(el('p','muted','沿着先修关系探索。掌握状态只随实际练习评估更新。'));
    highlight(id);
    if(!alreadyOpen){dialog.showModal();document.body.classList.add('detail-open');const r=dialog.getBoundingClientRect();if(!reduced())dialog.animate([{transform:`translate(${openingRect.x+openingRect.width/2-r.x-r.width/2}px,${openingRect.y+openingRect.height/2-r.y-r.height/2}px) scale(.35)`,opacity:.15},{transform:'none',opacity:1}],{duration:420,easing:'cubic-bezier(.22,.7,.2,1)'});close.focus();}else{detail.scrollTop=0;dialog.scrollTop=0;if(!reduced())detail.animate([{opacity:.3,transform:'translateX(12px)'},{opacity:1,transform:'none'}],{duration:220});close.focus();}
  }
  let closing=false;
  function finishClose(restore=true){dialog.close();document.body.classList.remove('detail-open');closing=false;if(restore&&origin?.isConnected)origin.focus();}
  async function dismiss(){if(closing)return;closing=true;if(!reduced()&&origin?.isConnected){const to=origin.getBoundingClientRect(),r=dialog.getBoundingClientRect();await dialog.animate([{transform:'none',opacity:1},{transform:`translate(${to.x+to.width/2-r.x-r.width/2}px,${to.y+to.height/2-r.y-r.height/2}px) scale(.35)`,opacity:0}],{duration:240,easing:'ease-in'}).finished.catch(()=>{});}finishClose();}
  close.addEventListener('click',dismiss);dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss();});dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();}});
  root.addEventListener('hashchange',()=>{if(dialog.open)finishClose(false);});
  root.addEventListener('popstate',()=>{if(dialog.open)finishClose(false);});
  root.addEventListener('zhiliao:mastery',event=>{
    if(event.detail===null)records=null;
    const previous=evidence;evidence={...center.canonicalMastery(event.detail),...records?.subjects};evidenceLoaded=event.detail!==null;
    buttons.forEach((b,id)=>{const key=id,mastered=assessment(id)?.status==='proficient';b.classList.toggle('is-mastered',mastered);b.querySelector('.node-state').textContent=describe(byId.get(id));if(previous[key]&&previous[key].status!=='mastered'&&mastered&&!reduced())b.animate([{boxShadow:'0 0 0 0 #819b8366'},{boxShadow:'0 0 0 16px #819b8300'}],{duration:650});});
  });
  function readingLinks(id){
    const box=el('section','graph-reading'),load=el('button','relation-link','查看关联阅读笔记');
    const result=el('div');result.setAttribute('role','status');
    load.type='button';box.append(load,result);detail.append(box);
    load.onclick=async()=>{
      load.disabled=true;result.textContent='正在读取个人笔记…';
      try{
        const store=root.ZhiliaoReadingNotes.create(root.ZhiliaoCloudClient.get(root.CLOUD_CONFIG));
        const owner=await store.owner();
        const rows=(await store.list(owner)).filter(n=>n.knowledge_ids.includes(id));
        if(!box.isConnected||!dialog.open)return;
        result.textContent=rows.length?'':'暂未关联阅读笔记。';
        for(const n of rows){
          const link=el('button','relation-link','返回原文 · '+n.title+' →');
          link.type='button';
          link.onclick=async()=>{
            try{
              if(await store.owner()!==owner||!box.isConnected)throw Error();
              finishClose(false);
              if(root.parent!==root&&root.parent.ZhiliaoPortal?.openReadingNote)
                await root.parent.ZhiliaoPortal.openReadingNote(n.book_id,n.event_id);
              else{
                const url=new URL('library.html',location.href),env=new URL(location.href).searchParams.get('env');
                if(env)url.searchParams.set('env',env);
                url.hash='note='+n.book_id+'-'+n.event_id;location.assign(url);
              }
            }catch(_){result.textContent='请确认账号后重新读取。';}
          };
          if(n.quote)result.append(el('blockquote','node-description',n.quote));
          if(n.thought)result.append(el('p','node-description',n.thought));
          result.append(link);
        }
      }catch(_){result.textContent='未能读取笔记，请确认已登录后重试。';}
      finally{load.disabled=false;}
    };
  }
  function clearReading(){if(dialog.open)finishClose(false);detail.querySelector('.graph-reading')?.remove();}
  root.addEventListener('checklist-account-change',clearReading);
  root.addEventListener('storage',e=>{if(!e.key||e.key.startsWith('workbuddy-cloud.session.'))clearReading();});
  function renderSummary(){
    const box=detail.querySelector('.graph-summary');
    if(!box)return;
    detail.querySelector('.detail-evidence').textContent=describe(byId.get(selected));
    box.replaceChildren();
    function link(label,event,value){
      const button=el('button','relation-link',label);button.type='button';
      button.onclick=()=>{finishClose(false);root.dispatchEvent(new CustomEvent(event,{detail:value}));};
      box.append(button);
    }
    const course=courseFor(selected);
    if(course&&root.ZhiliaoLearningWorkspace?.getActor())link('继续学习 · '+course.name,'zhiliao:graph-study',selected);
    if(!records){box.append(el('p','muted','练习记录暂未读取'));return;}
    const stats=records.stats[selected];
    box.append(el('p','node-description',stats?'已作答 '+stats.total+' 次 · 错误 '+stats.wrong+' 次 · 待判定 '+stats.undetermined+' 次':'暂无关联作答'));
    const matches=records.questions.filter(q=>q.ids.includes(selected));
    for(const q of matches)link('练习 · '+q.title,'zhiliao:graph-practice',Number(q.id));
    if(!matches.length)box.append(el('p','muted','当前题库暂无对应题目'));
  }
  root.addEventListener('zhiliao:graph-data',event=>{records=event.detail;});
  root.addEventListener('zhiliao:mastery',()=>{renderSummary();filter();});
  root.addEventListener('zhiliao:study-state',()=>{
    buttons.forEach((b,id)=>b.querySelector('.node-state').textContent=describe(byId.get(id)));
    renderSummary();
  });
  function replay(){map.classList.remove('is-growing');void map.offsetWidth;map.classList.add('is-growing');}
  document.getElementById('graphReplay').addEventListener('click',replay);
  const view=el('button','btn btn-outline','卡片列表');view.type='button';view.setAttribute('aria-pressed','false');document.getElementById('graphReplay').after(view);
  const tools=el('div','graph-tools'),category=el('select'),search=el('input'),weak=el('button','btn btn-outline','只看待巩固');
  category.setAttribute('aria-label','知识分类');
  category.add(new Option('全部知识',''));
  for(const domain of catalog.domains){
    const group=el('optgroup');group.label=domain.name;
    for(const c of catalog.curricula.filter(c=>c.domain===domain.id))group.append(new Option(c.name,c.category_id));
    category.append(group);
  }
  category.value='lang.c';
  search.type='search';search.placeholder='搜索全部知识点';search.setAttribute('aria-label',search.placeholder);
  weak.type='button';weak.setAttribute('aria-pressed','false');
  const zoom=el('input');zoom.type='range';zoom.min=70;zoom.max=140;zoom.value=100;zoom.setAttribute('aria-label','缩放关系图');
  const retry=el('button','btn btn-outline','记录读取失败 · 重试');
  retry.type='button';retry.hidden=true;
  retry.onclick=()=>document.getElementById('dashboardReload').click();
  root.addEventListener('zhiliao:graph-error',()=>{retry.hidden=false;});
  root.addEventListener('zhiliao:mastery',()=>{retry.hidden=true;});
  tools.append(category,search,weak,zoom,retry);
  const viewport=map.parentElement;
  let drag=null;
  viewport.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='mouse'||event.button!==0||event.target.closest('button'))return;
    drag={x:event.clientX+viewport.scrollLeft,y:event.clientY+viewport.scrollTop};
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener('pointermove',event=>{
    if(drag)viewport.scrollTo(drag.x-event.clientX,drag.y-event.clientY);
  });
  viewport.addEventListener('lostpointercapture',()=>{drag=null;});
  map.parentElement.before(tools);
  let list=matchMedia('(max-width:600px)').matches;
  function filter(){
    const term=search.value.trim().toLowerCase(),onlyWeak=weak.getAttribute('aria-pressed')==='true';
    const group=groups.get(category.value),forced=!!term||onlyWeak||!group;
    const noEdges=group&&!group.edges.length&&!forced;
    const showList=list||forced||noEdges;
    view.hidden=!!noEdges;
    document.getElementById('graphReplay').hidden=showList;
    map.classList.toggle('is-list',showList);
    view.textContent=forced?'返回分类图':list?'关系图':'卡片列表';
    view.setAttribute('aria-pressed',String(showList));
    zoom.hidden=showList;
    map.style.zoom=showList?1:Number(zoom.value)/100;
    if(group){
      map.style.width=group.width+'px';map.style.height=group.height+'px';
      svg.setAttribute('viewBox','0 0 '+group.width+' '+group.height);
    }
    let count=0;
    for(const [id,b] of buttons){
      const n=byId.get(id);
      b.hidden=!!(forced ? (term&&![n.name,id,...n.aliases.map(a=>a.value)].some(s=>s.toLowerCase().includes(term)))||
        (onlyWeak&&assessment(id)?.status!=='consolidate') : n.category_id!==category.value);
      if(!b.hidden)count++;
    }
    for(const e of paths)e.path.style.display=byId.get(e.from).category_id===category.value?'':'none';
    document.getElementById('graphStatus').textContent=onlyWeak&&!evidenceLoaded?'评估暂不可用，无法筛选待巩固知识。':
      (forced?'全库筛选 · ':'')+count+' / '+nodes.length+' 个知识点'+(noEdges?' · 本分类尚未收录先修关系':showList?'':' · '+group.edges.length+' 条先修关系');
  }
  function reset(){search.value='';weak.setAttribute('aria-pressed','false');map.parentElement.scrollTo(0,0);buttons.forEach(b=>b.classList.remove('is-muted','is-selected','is-related'));paths.forEach(e=>e.path.classList.remove('is-connected'));}
  category.onchange=()=>{reset();filter();};
  view.onclick=()=>{if(search.value.trim()||!category.value||weak.getAttribute('aria-pressed')==='true'){
    reset();category.value=category.value||'lang.c';list=false;
  }else list=!list;filter();};
  weak.onclick=()=>{weak.setAttribute('aria-pressed',String(weak.getAttribute('aria-pressed')!=='true'));filter();};
  search.oninput=zoom.oninput=filter;
  filter();
  const page=document.getElementById('page-knowledge');new MutationObserver(()=>{if(page.classList.contains('active'))replay();}).observe(page,{attributes:true,attributeFilter:['class']});
  if(page.classList.contains('active'))replay();
  /* Embed the existing debugger without duplicating its compiler or resetting its editor. */
  const frame=document.getElementById('debugWorkspace');
  function syncTheme(){if(frame.contentDocument?.documentElement)frame.contentDocument.documentElement.dataset.theme=document.documentElement.dataset.theme;}
  document.addEventListener('click',event=>{
    const link=event.target.closest('[data-debug-example]');if(!link)return;
    if(!frame.getAttribute('src')) frame.dataset.src='debug-lab.html?embedded=1&example=loop';
    else { const doc=frame.contentDocument; const select=doc?.getElementById('example'); if(select&&confirm('载入循环案例会替换 C 子集编辑区的代码，是否继续？')){select.value='loop';doc.getElementById('loadExample').click();} }
  });
  const debugPage=document.getElementById('page-debug');
  new MutationObserver(()=>{if(!debugPage.classList.contains('active'))frame.contentWindow?.dispatchEvent(new Event('zhiliao:pause'));}).observe(debugPage,{attributes:true,attributeFilter:['class']});
  let resize;
  frame.addEventListener('load',()=>{
    const doc=frame.contentDocument;if(!doc?.querySelector('main'))return;
    doc.documentElement.classList.add('embedded-lab');syncTheme();
    resize?.disconnect();resize=new ResizeObserver(()=>{if(!document.getElementById('page-debug').classList.contains('active'))return;const height=Math.ceil(doc.querySelector('main').getBoundingClientRect().height)+24;if(height>100)frame.style.height=height+'px';});resize.observe(doc.querySelector('main'));
  });
  new MutationObserver(syncTheme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
})(typeof window!=='undefined'?window:globalThis);
