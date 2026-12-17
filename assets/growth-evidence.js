/* Period facts stay separate from current assessment and navigation references. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./knowledge-center'),require('./review-evidence'));
  else root.ZhiliaoGrowthEvidence=factory(root.ZhiliaoKnowledgeCenter,root.ZhiliaoReviewEvidence);
})(globalThis,(knowledge,review)=>{
  const day=t=>{
    const d=new Date(t);
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  };
  function bounds(period,now){
    const d=new Date(now);d.setHours(0,0,0,0);
    if(period==='week')d.setDate(d.getDate()-(d.getDay()+6)%7);
    if(period==='month')d.setDate(1);
    return period==='all'?0:d.getTime();
  }
  function build(data,period,now=Date.now()){
    const start=bounds(period,now),since=day(start),today=day(now);
    const inside=t=>t>=start&&t<=now;
    const topics=new Map(),all=new Map();
    // Use the same event identity and missing-source rules for both periods.
    for(const source of Object.values(data))for(const e of source?.memories??[]){
      if(e?.memory_id&&Number.isFinite(e.created_at)&&e.created_at<=now)all.set(e.memory_id,e);
    }
    const events=[...all.values()].filter(e=>inside(e.created_at)).sort((a,b)=>a.created_at-b.created_at);
    const known=events.filter(e=>e.knowledge_id);
    const levels=new Map(data.assessment?.nodes.map(n=>[n.id,n.label]));
    for(const e of known)for(const id of e.knowledge_ids){
      const node=knowledge.getNode(id);if(!node)continue;
      if(!topics.has(id))topics.set(id,{id,name:node.name,level:levels.get(id)||'评估不可用',wrong:0,correct:0,studies:0,notes:0});
      const t=topics.get(id);t.last=e.created_at;
      if(e.source_type==='learning')t.studies++;
      if(e.source_type==='notes'){t.notes++;t.note=e}
      if(e.source_type==='practice'){
        t.exercise=e;
        if(e.result==='判错'){t.wrong++;t.lastWrong=e}
        if(e.result==='答对')t.correct++;
      }
    }
    const {topics:signals,shared}=review.summarize(events);
    for(const t of topics.values()){
      t.signal=signals.get(t.id);
      t.prerequisites=knowledge.prerequisites(t.id).map(id=>knowledge.getNode(id)).filter(Boolean).map(n=>({id:n.id,name:n.name}));
    }
    const ranked=[...topics.values()].sort((a,b)=>
      (b.signal?.priority||0)-(a.signal?.priority||0)||
      (b.signal?.pending||0)-(a.signal?.pending||0)||
      (b.signal?.lastWrong||0)-(a.signal?.lastWrong||0)||b.last-a.last);
    const common=[...shared].filter(([,ids])=>ids.size>=2).map(([id,ids])=>({
      id,name:knowledge.getNode(id).name,targets:[...ids].map(key=>topics.get(key).name)
    })).sort((a,b)=>b.targets.length-a.targets.length);
    const count=(source,predicate)=>data[source]?events.filter(e=>e.source_type===source&&predicate(e)).length:null;
    const practice=data.practice?.activity?.filter(a=>inside(a.at))??null;
    const correct=practice?.filter(a=>a.result===true).length??null;
    const wrong=practice?.filter(a=>a.result===false).length??null;
    const reading=data.books?[...data.books.byDay].filter(([date])=>date>=since&&date<=today):null;
    const facts={
      period,studyUpdates:data.learning?.activity.filter(a=>inside(a.at)&&a.kind==='study_status').length??null,
      completions:count('learning',e=>e.memory_type==='课程学习'),
      tasks:count('learning',e=>e.memory_type==='任务完成'),
      attempts:practice?.length??null,correct,wrong,unknown:practice?practice.length-correct-wrong:null,
      accuracy:correct+wrong?Math.round(100*correct/(correct+wrong)):null,
      readingSeconds:reading?Math.floor(reading.reduce((sum,[,ms])=>sum+ms,0)/1000):null,
      readingDays:reading?.filter(([,ms])=>ms>0).length??null,
      noteVersions:count('notes',()=>true),linked:known.length,topics:ranked.length,
      currentAssessmentAvailable:!!data.assessment
    };
    const previousStart=new Date(start);
    if(period==='month')previousStart.setMonth(previousStart.getMonth()-1);
    else previousStart.setDate(previousStart.getDate()-(period==='week'?7:1));
    const previous=period==='all'?null:{
      label:{today:'昨日',week:'上周',month:'上月'}[period],
      count:[...all.values()].filter(e=>e.knowledge_id&&e.created_at>=previousStart.getTime()&&e.created_at<start).length
    };
    const available=!!(facts.studyUpdates||facts.tasks||facts.attempts||facts.noteVersions||facts.readingSeconds||known.length);
    return {facts,available,ranked,previous,common,firstDay:period==='all'?null:since,lastDay:today,dates:period==='all'?'全部已读取记录 · 截至 '+today:since+' — '+today};
  }
  return {build};
});
