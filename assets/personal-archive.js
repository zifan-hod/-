/* Fifth floor. Only aggregate projections live beyond each read. */
(()=>{
  'use strict';
  const model=window.ZhiliaoArchiveModel,box=document.getElementById('personalArchive');
  const labels={learning:'课程与任务',practice:'练习记录',assessment:'知识评估',books:'阅读足迹',notes:'阅读笔记'};
  let dispose,version=0,stores,projection={},unit='day';
  const el=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;return node};
  function duration(ms){
    if(!ms)return '0 分钟';
    if(ms<60000)return '不足 1 分钟';
    const minutes=Math.floor(ms/60000);
    return (minutes>=60?Math.floor(minutes/60)+' 小时 ':'')+minutes%60+' 分钟';
  }
  function clear(reset=false){
    window.ZhiliaoStudyReminders?.archive();
    dispose?.();dispose=null;version++;projection={};box.replaceChildren();
    for(const k of ['shell','first','settled'])box.setAttribute('data-'+k+'-ms','');
    if(reset){stores?.history?.reset();stores?.notes?.reset();stores=null;unit='day';}
  }
  function periods(){
    const root=box.querySelector('.archive-periods');if(!root)return;
    const rows=model.periods(projection,unit),table=el('table',''),head=table.createTHead().insertRow();
    for(const label of [unit==='week'?'周一开始':'日期','学习状态更新','作答','活跃阅读'])head.append(el('th',label));
    const body=table.createTBody();
    for(const [key,r] of rows.slice(0,12)){
      const row=body.insertRow();
      for(const value of [key,r.learning,r.practice,r.books==null?null:duration(r.books)])row.insertCell().textContent=value??'—';
    }
    root.replaceChildren(rows.length?table:el('p','已读到的记录中暂无可按日期汇总的活动。'));
  }
  function show(row,key,v){
    const text=el('div',''),line=t=>text.append(el('small',t));
    const details=(label,items)=>{
      if(!items.length)return;
      const d=el('details','');d.append(el('summary',label));
      for(const item of items)d.append(el('p',item));text.append(d);
    };
    if(key==='learning'){
      text.append(el('strong','已开始 '+v.courses.length+' 门课程 · 学过 '+v.started+' 个知识点 · 标记完成 '+v.completed+' 个'));
      line('任务完成 '+v.done+' / '+v.tasks+' · 跨课程按知识 ID 去重，任一课程完成即计入。');
      details('查看课程进度',v.courses.map(c=>c.name+'　'+c.completed+' / '+c.total));
      if(v.conflicts)line('有 '+v.conflicts+' 条学习记录冲突，请在学习中心核对。');
    }else if(key==='practice'){
      text.append(el('strong',v.total+' 次作答 · '+v.wrong+' 次判错 · '+v.undetermined+' 次未确定'));
      line('参考正确率 '+(v.judged?v.accuracy+'%（'+v.correct+' / '+v.judged+'）':'未评估')+' · 本地自检 '+v.self+' 次，旧记录 '+v.legacy+' 次。仅统计有判定的结果，含参考评价，不作为正式成绩。');
    }else if(key==='assessment'){
      text.append(el('strong',v.assessed+' / '+v.nodes.length+' 个知识点有足够评估依据'));
      line('至少 3 次作答且有效样本量达到 3 才给出参考等级。学习完成和阅读不直接计分。');
      details('查看参考等级',v.nodes.filter(n=>n.status!=='unassessed').map(n=>n.name+'　'+n.label));
    }else if(key==='books'){
      text.append(el('strong',duration(v.total)+' · '+v.days+' 天'));
      line('活跃阅读 '+v.active+' 本 · 标记读完 '+v.finished+' 本。仅统计可追踪区间，重叠时段只算一次。');
    }else{
      text.append(el('strong',v.notes+' 条笔记 · '+v.quotes+' 条含摘录'));
      line('关联 '+v.topics+' 个知识点 · 同一笔记的多个版本只计一次。');
    }
    if(v.pending)line('本机有 '+v.pending+' 条待同步，请回原页面确认。');
    row.replaceChildren(text);
  }
  async function load({analyzeGrowth,openMemory,cloud,owner,attempts,scores,current,missing=[],started=Date.now()}){
    clear();
    const run=version,valid=()=>run===version&&current();
    const rows={},completed=new Set();
    const elapsed=()=>Math.round((window.performance?.now()??Date.now())-started);
    box.setAttribute('data-shell-ms',elapsed());
    box.setAttribute('data-first-ms','');
    box.setAttribute('data-settled-ms','');
    function settled(key,success){
      if(!valid())return;
      if(success&&!box.getAttribute('data-first-ms'))box.setAttribute('data-first-ms',elapsed());
      if(completed.has(key))return;
      completed.add(key);
      visuals?.update(projection,completed);
      if(completed.size===5){
        box.setAttribute('data-settled-ms',elapsed());
        report?.update(projection);
        if(report)window.ZhiliaoStudyReminders?.archive(owner,projection,()=>valid()&&report.revealWaiting());
      }
    }
    box.append(el('h2',owner?'个人学习档案':'本机学习档案'),el('p',owner?'按本次读取到的记录汇总，尚未确认覆盖全部历史。':'仅汇总当前浏览器的游客记录，登录后可查看账号档案。'));
    const visuals=window.ZhiliaoArchiveVisuals?.mount(box,model,valid,{owner,openMemory});dispose=visuals?.dispose;
    const list=el('dl','');box.append(list);
    for(const [key,label] of Object.entries(labels)){
      const row=el('dd','读取中…');rows[key]=row;
      list.append(el('dt',label),row);
    }
    const details=el('details',''),select=el('select',''),area=el('div','');
    area.className='archive-periods';select.setAttribute('aria-label','统计周期');
    for(const [value,label] of Object.entries({day:'按日',week:'按周',month:'按月',year:'按年'}))select.add(new Option(label,value));
    select.value=unit;select.onchange=()=>{unit=select.value;periods()};
    details.append(el('summary','按时间查看活动'),select,el('small','按本机日期，最近 12 个有记录的周期。— 表示数据不可用。'),area);box.append(details);
    const check=async()=>{
      const session=await cloud.auth.getSession();
      if(session.error||(session.data?.user?.id??null)!==owner)throw Error('identity');
    };
    const report=window.ZhiliaoGrowthReport?.({valid,owner,openMemory,check,analyze:analyzeGrowth,locate:visuals?.locate});
    if(report){
      const journal=box.querySelector('.archive-journal');
      if(journal)journal.before(report.panel);else list.before(report.panel);
    }
    const memory=(kind,rows)=>window.ZhiliaoMemory.collect(owner,kind,rows);
    async function source(key,read){
      try{
        const value=await read();
        if(!valid())return;
        await check();
        if(!valid())return;
        projection[key]=value;show(rows[key],key,value);settled(key,true);
      }catch(_){if(valid())rows[key].textContent='未能确认，请重新读取记录。';}
      if(valid()){settled(key,false);periods();}
    }
    try{
      await check();if(!valid())return;
      if(stores&&(stores.owner!==owner||stores.cloud!==cloud)){stores.history?.reset();stores.notes?.reset();stores=null;}
      if(owner&&!stores)stores={owner,cloud};
    }catch(_){if(valid())box.replaceChildren(el('p','档案身份未确认，请重新登录或刷新。'));return;}
    source('learning',async()=>{
      const snapshot=await window.ZhiliaoLearningStore.create({shared:true,cloud,storage:localStorage}).load();
      if(owner?snapshot.actor.mode!=='account'||snapshot.actor.id!==owner:snapshot.actor.mode!=='guest')throw Error();
      return {...model.learning(snapshot),memories:memory("learning",snapshot),activity:model.activity('learning',snapshot.state),
        reviewTasks:window.ZhiliaoReviewOutcomes?.collect(snapshot,owner)};
    });
    if(attempts)source('practice',()=>({...model.practice(attempts),memories:window.ZhiliaoReviewEvidence.annotate(memory("practice",attempts),attempts,owner),activity:model.activity('practice',attempts)}));
    else {rows.practice.textContent='作答记录未能确认，请重新读取。';settled('practice',false);}
    if(scores)source('assessment',()=>model.assessment(scores));
    else {rows.assessment.textContent='评估来源不完整'+(missing.length?' · '+missing.join('、'):'')+'，暂不计算。';settled('assessment',false);}
    if(!owner){settled('books',false);settled('notes',false);rows.notes.textContent=rows.books.textContent='登录后查看账号私有记录。';return;}
    source('books',async()=>{
      const history=stores.history??=window.ZhiliaoReadingHistory.create(cloud,()=>localStorage,window.CLOUD_CONFIG.endpoint);
      const events=await history.list(owner);
      return {...model.books(owner,events,history.pending(owner)),memories:memory("books",events),activity:model.activity('books',events)};
    });
    source('notes',async()=>{
      const notes=stores.notes??=window.ZhiliaoReadingNotes.create(cloud);
      let memories=[];const records=await notes.list(owner,null,events=>{memories=memory("notes",events)});
      return {...model.notes(owner,records),memories,activity:model.activity('notes',records)};
    });
  }
  window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith('workbuddy-cloud.session.'))clear(true)});
  window.ZhiliaoArchive={load,clear};
})();
