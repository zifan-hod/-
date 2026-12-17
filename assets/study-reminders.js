/* Only confirmed projections enter the reminder queue. No task titles are persisted here. */
(()=>{
  const model=window.ZhiliaoLearningModel;
  let revision=0,scope='',tasks=[],waiting=null,cache=null;
  function refresh(){window.ZhiliaoFocus?.coordinator()?.refresh();}
  function clear(){
    revision++;scope='';tasks=[];waiting=null;cache=null;refresh();
  }
  async function update(snapshot){
    clear();
    const token=revision,{actor,state,pending}=snapshot;
    if(!crypto.subtle||pending.length)return;
    const conflicts=new Set(state.conflicts.map(c=>c.event_id));
    const blocked=new Set(state.history.filter(e=>conflicts.has(e.id)||e.conflict).map(e=>e.data.task_id));
    const bytes=new TextEncoder().encode(JSON.stringify([actor.mode,actor.id]));
    let hash;
    try{hash=await crypto.subtle.digest('SHA-256',bytes);}catch{return;}
    if(token!==revision)return;
    scope=Array.from(new Uint8Array(hash).slice(0,16),n=>n.toString(16).padStart(2,'0')).join('');
    tasks=Object.values(state.tasks).filter(t=>!t.completed&&!blocked.has(t.task_id))
      .map(t=>({day:t.date,review:t.review===true,at:Date.parse(t.created_at)})).sort((a,b)=>a.day.localeCompare(b.day));
    refresh();
  }
  function archive(owner,data,reveal){
    waiting=null;
    const actor=window.ZhiliaoLearningWorkspace?.getActor();
    if(actor&&data?.practice&&data.learning&&(owner==null?actor.mode==='guest':actor.mode==='account'&&actor.id===owner)){
      const rows=window.ZhiliaoReviewOutcomes.build(data)?.rows||[];
      const deadlines=rows.filter(r=>r.state==='waiting').map(r=>r.at+7*86400000);
      if(deadlines.length)waiting={deadlines,reveal};
    }
    refresh();
  }
  function next(){
    if(!scope||document.getElementById('app')?.style.display!=='flex')return null;
    const now=Date.now(),day=cache&&now>=cache.start&&now<cache.end?cache.day:model.dateKey(now);
    if(!cache||cache.day!==day||cache.until<=now){
      const available=tasks.filter(t=>t.at<=now&&t.day<=day);
      const start=Date.parse(day+'T00:00:00+08:00');
      cache={day,start,end:start+86400000,until:tasks.reduce((n,t)=>t.at>now?Math.min(n,t.at):n,Infinity),
        today:available.filter(t=>t.day===day),late:available.filter(t=>t.day<day)};
    }
    const {today,late}=cache;
    const group=today.length?today:late;
    const count=waiting?.deadlines.filter(end=>now<=end).length||0;
    const settings=window.ZhiliaoQuiet.read();
    for(const kind of ['tasks','waiting']){
      if(!settings[kind])continue;
      if(kind==='tasks'?!group.length:!count)continue;
      const key='zhiliao.notice.v1.'+scope+'.'+kind;
      let saved;
      try{saved=JSON.parse(localStorage.getItem(key)||'null');}catch{continue;}
      if(saved?.day===day&&(saved.closed||saved.until>now))continue;
      const options=[];
      let title,body;
      if(kind==='tasks'){
        title='知了 · 学习计划';
        const summary=(list,name)=>name+' '+list.length+' 项未完成，其中复习 '+list.filter(t=>t.review).length+' 项';
        body=[today.length&&summary(today,'今天'),late.length&&summary(late,'已过期')].filter(Boolean).join('\n');
        if(today.length)options.push(['today','查看今日计划']);
        if(late.length)options.push(['late','查看最早逾期日']);
      }else{
        title='知了 · 复习跟踪';body=count+' 个知识点完成复习后还没有已判定的练习。';
        options.push(['review','查看复习依据']);
      }
      const id=JSON.stringify([key,day,body,late[0]?.day]);
      return {id,title,body,options,async handle(action){
        if(next()?.id!==id)return false;
        if(action==='review'){
          if(!waiting?.reveal())return false;
        }else if(action==='today'||action==='late'){
          const portal=parent!==window&&parent.ZhiliaoPortal;
          if(portal)await portal.navigate(1,'dashboard');
          else document.querySelector('#nav [data-page="dashboard"]').click();
          if(next()?.id!==id||!document.querySelector('#page-dashboard.active')||
            (portal&&portal.getState().view!=='dashboard'))return false;
          window.ZhiliaoLearningWorkspace.showDay(action==='today'?day:late[0].day);
        }
        localStorage.setItem(key,JSON.stringify({day,closed:action!=='later',until:Date.now()+300000}));
        return true;
      }};
    }
    return null;
  }
  window.ZhiliaoStudyReminders={clear,update,archive,next};
})();
