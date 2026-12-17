/* Read-only projection. No raw answers, quotes, note text or credentials in the result. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./learning-model'),require('./learning-catalog'),require('./knowledge-center'),require('./learning-data'),require('./reading-history'));
  else root.ZhiliaoArchiveModel=factory(root.ZhiliaoLearningModel,root.ZhiliaoLearningCatalog,root.ZhiliaoKnowledgeCenter,root.CodeMentorLearningData,root.ZhiliaoReadingHistory);
})(globalThis,(study,catalog,knowledge,data,reading)=>{
  'use strict';
  function date(value){
    const d=new Date(value);
    if(value==null||!Number.isFinite(d.getTime()))return null;
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  }
  function counts(rows,field){
    const days=new Map();
    for(const row of rows){
      const key=date(row[field]);
      if(key)days.set(key,(days.get(key)||0)+1);
    }
    return days;
  }
  function learning(snapshot){
    const {state,pending}=snapshot,started=new Set(),completed=new Set(),courses=[];
    for(const course of catalog.courses()){
      const p=study.courseProgress(state,course);
      if(p.status==='not_started')continue;
      courses.push({name:course.name,...p});
      for(const id of course.knowledge_ids){
        const status=state.learning[course.id+'|'+id]?.status;
        if(status==='in_progress'||status==='completed')started.add(id);
        if(status==='completed')completed.add(id);
      }
    }
    const tasks=Object.values(state.tasks);
    return {courses,startedIds:[...started],completedIds:[...completed],started:started.size,completed:completed.size,tasks:tasks.length,
      done:tasks.filter(t=>t.completed).length,pending:pending.length,conflicts:state.conflicts.length,
      byDay:counts(state.history.filter(e=>e.kind==='study_status'&&!e.conflict),'occurred_at')};
  }
  function practice(rows){
    const attempts=rows.filter(a=>a.kind!=='draft'&&a.validation_status!=='answer_unverified');
    return {...data.metrics(attempts),self:attempts.filter(a=>a.source==='bank_self_check'||a.submission_source==='bank_self_check').length,
      legacy:attempts.filter(a=>a.record_source?.endsWith('_legacy')).length,
      byDay:counts(attempts,'created_at')};
  }
  function assessment(scores){
    const nodes=knowledge.list().map(n=>({id:n.id,name:n.name,...study.masteryState(scores[n.id])}));
    return {nodes,assessed:nodes.filter(n=>n.status!=='unassessed').length};
  }
  function books(owner,events,pending){
    const {byDay,total,active,days,finished}=reading.summary(owner,events,[]);
    return {byDay,total,active,days,finished,pending:pending.length};
  }
  function notes(owner,rows){
    const {notes,quotes,topics}=reading.summary(owner,[],rows);
    return {notes,quotes,topics};
  }
  // A missing source stays unknown for every period. Date keys follow the reading calendar.
  function periods(sources,unit){
    const prefix={day:10,month:7,year:4}[unit],keys=['learning','practice','books'];
    const rows=new Map();
    function bucket(key){
      if(!rows.has(key))rows.set(key,Object.fromEntries(keys.map(k=>[k,sources[k]?0:null])));
      return rows.get(key);
    }
    for(const k of keys)for(const [day,n] of sources[k]?.byDay||[]){
      let key=day.slice(0,prefix);
      if(unit==='week'){
        const d=new Date(day+'T12:00:00');d.setDate(d.getDate()-(d.getDay()+6)%7);key=date(d);
      }
      bucket(key)[k]+=n;
    }
    return [...rows].sort(([a],[b])=>b.localeCompare(a));
  }
  function ratios({learning:l,practice:p,assessment:a}){
    function metric(source,label,n,d,empty,unit){
      return {source,label,n,d,unit,empty,percent:d>0?Math.round(n*100/d):null};
    }
    const sum=field=>l?.courses.reduce((n,c)=>n+c[field],0);
    return [
      metric('learning','课程进度',sum('completed'),sum('total'),'暂无课程','已开始课程的知识点'),
      metric('learning','任务完成率',l?.done,l?.tasks,'暂无任务','已完成任务'),
      metric('practice','参考正确率',p?.correct,p?.judged,'未评估','已判定作答中答对'),
      metric('assessment','评估覆盖率',a?.assessed,a?.nodes.length,'未评估','可评估知识点')
    ];
  }
  function activity(key,input){
    const out=[];
    function add(value,label,detail,link,kind,result){
      const at=new Date(value).getTime();
      if(value!=null&&Number.isFinite(at))out.push({key,at,day:date(at),label,detail,link,kind,result});
    }
    if(key==='learning'){
      const labels={plan_created:'创建计划',plan_updated:'调整计划',task_created:'新增任务',task_completed:'完成任务',task_reopened:'重新开启任务',task_rescheduled:'调整任务日期'};
      for(const e of input.history){
        if(e.conflict)continue;
        const d=e.data||{};
        if(e.kind==='study_status'){
          const status={not_started:'重置学习状态',in_progress:'开始学习',completed:'标记完成'}[d.status];
          if(status)add(e.occurred_at,status,knowledge.getNode(d.knowledge_id)?.name||'知识点学习',null,e.kind);
        }else if(labels[e.kind])add(e.occurred_at,labels[e.kind],d.title||input.tasks[d.task_id]?.title||input.plans[d.plan_id]?.title||'');
      }
    }else if(key==='practice'){
      for(const row of input){
        if(row.kind==='draft'||row.validation_status==='answer_unverified')continue;
        const result=row.is_correct===true?'答对':row.is_correct===false?'判错':'未判定';
        add(row.created_at,row.review_of?'复习作答':'练习作答',[row.exercise_snapshot?.title,result].filter(Boolean).join(' · '),null,'attempt',typeof row.is_correct==='boolean'?row.is_correct:null);
      }
    }else if(key==='books'){
      const seen=new Set(),opens=new Map(),names={open:'打开书籍',finished:'标记读完',reopen:'恢复阅读'};
      for(const e of input){
        if(!names[e.kind]||seen.has(e.id))continue;
        seen.add(e.id);
        if(e.kind==='open'){
          const day=date(e.at),group=opens.get(day)||{at:0,count:0,books:new Set()};
          group.books.add(e.book);group.count++;group.at=Math.max(group.at,e.at);opens.set(day,group);
        }else add(e.at,names[e.kind],'人文阅读');
      }
      for(const g of opens.values())add(g.at,'当天阅读','打开 '+g.books.size+' 本书，共 '+g.count+' 次');
    }else if(key==='notes'){
      const latest=new Map();
      for(const n of input)if(!latest.has(n.note_id)||n.updated_at>latest.get(n.note_id).updated_at)latest.set(n.note_id,n);
      for(const n of latest.values())add(n.updated_at,n.previous_event_id?'更新笔记':'新增笔记',
        n.knowledge_ids.map(id=>knowledge.getNode(id)?.name).filter(Boolean).join('、')||'阅读笔记',
        {book:n.book_id,event:n.event_id});
    }
    return out;
  }
  function monthSeries(source,offset=0,now=new Date()){
    if(!source?.byDay)return null;
    const start=new Date(now.getFullYear(),now.getMonth()+offset,1,12);
    const end=new Date(start.getFullYear(),start.getMonth()+1,0,12);
    const days=[];
    for(let i=1;i<=end.getDate();i++){
      const key=date(new Date(start.getFullYear(),start.getMonth(),i,12));
      days.push({key,value:key>date(now)?null:(source.byDay.get(key)??0)});
    }
    return {days,skip:(start.getDay()+6)%7,active:days.filter(d=>d.value>0).length,
      peak:Math.max(...days.map(d=>d.value??0)),total:days.reduce((a,d)=>a+(d.value??0),0)};
  }
  function brain({learning,assessment}){
    const scores=new Map(assessment?.nodes.map(n=>[n.id,n]));
    const started=new Set(learning?.startedIds),finished=new Set(learning?.completedIds);
    return knowledge.list().map(({id,name,domain,description})=>{
      const evaluation=scores.get(id);
      const studyLabel=!learning?'学习记录不可用':finished.has(id)?'已标记完成':started.has(id)?'学习中':'暂无学习记录';
      const state=!evaluation?'unknown':evaluation.status!=='unassessed'?evaluation.status:
        !learning?'unknown':started.has(id)?'studied':'empty';
      return {id,name,domain,description,state,studyLabel,level:evaluation?.label??'评估不可用',studied:started.has(id)};
    });
  }
  return {brain,domains:knowledge.getCatalog().domains,monthSeries,learning,practice,assessment,books,notes,periods,ratios,activity};
});
