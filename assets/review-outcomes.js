/* Local projection only. Keep task details and practice evidence outside model input. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./knowledge-center'));
  else root.ZhiliaoReviewOutcomes=factory(root.ZhiliaoKnowledgeCenter);
})(globalThis,knowledge=>{
  const week=7*86400000;
  function collect(snapshot,owner,now=Date.now()){
    const blocked=new Set([...snapshot.pending.map(e=>e.id),...snapshot.state.conflicts.map(c=>c.event_id)]);
    const tasks=new Map(),excluded=new Set();
    for(const e of snapshot.state.history){
      if(!e.kind.startsWith('task_')||e.owner_id!==owner)continue;
      const p=e.data,key=p.task_id,at=Date.parse(e.occurred_at);
      if(e.conflict||blocked.has(e.id)){excluded.add(key);continue;}
      if(!Number.isFinite(at)||at>now)continue;
      if(e.kind==='task_created'&&p.review===true&&knowledge.getNode(p.knowledge_id)){
        tasks.set(key,{id:p.knowledge_id,created:at,done:null});
      }
      const task=tasks.get(key);
      if(!task)continue;
      if(at<task.created)excluded.add(key);
      if(e.kind==='task_completed')task.done=at;
      if(e.kind==='task_reopened')task.done=null;
    }
    return [...tasks].filter(([key])=>!excluded.has(key)).map(([,task])=>task);
  }
  function score(rows){
    const correct=rows.filter(e=>e.result==='答对').length;
    return {rows,correct,percent:rows.length?Math.round(100*correct/rows.length):null,
      enough:rows.length>=3&&new Set(rows.map(e=>e.exercise_id)).size>=2};
  }
  function build(data,start=0,now=Date.now()){
    const tasks=data.learning?.reviewTasks;
    if(!tasks)return null;
    const cohort=tasks.filter(t=>t.created>=start&&t.created<=now);
    const done=cohort.filter(t=>t.done!=null&&t.done<=now);
    const latest=new Map(),scheduled=new Set();
    for(const t of cohort){
      if(t.done==null||t.done>now)scheduled.add(t.id);
      else if(!latest.has(t.id)||latest.get(t.id)<t.done)latest.set(t.id,t.done);
    }
    const practice=data.practice?.memories,seen=new Set(),groups=new Map();
    for(const e of practice||[]){
      // Reject provisional rows before deduplication so a confirmed retry can still count.
      if(!e||e.kind==='draft'||e.pending||e.validation_status==='answer_unverified'||
        e.exercise_snapshot?.validation_status==='answer_unverified'||!Array.isArray(e.knowledge_ids))continue;
      if(!e.memory_id||seen.has(e.memory_id)||e.source_type!=='practice'||!['答对','判错'].includes(e.result)||
        !Number.isFinite(e.created_at)||e.created_at>now||!e.exercise_id)continue;
      seen.add(e.memory_id);
      for(const id of new Set(e.knowledge_ids)){
        if(!latest.has(id))continue;
        if(!groups.has(id))groups.set(id,[]);
        groups.get(id).push(e);
      }
    }
    const rows=[];
    for(const [id,at] of latest){
      const events=(groups.get(id)||[]).sort((a,b)=>a.created_at-b.created_at);
      const before=score(events.filter(e=>e.created_at>=at-week&&e.created_at<at));
      const after=score(events.filter(e=>e.created_at>at&&e.created_at<=at+week));
      let state='insufficient',label='样本不足',delta=null;
      if(!practice){state='missing';label='作答记录不可用';}
      else if(!after.rows.length){
        state=now>at+week?'expired':'waiting';
        label=state==='waiting'?'等待检验':'七天内无判定记录';
      }else if(before.enough&&after.enough){
        delta=Number((100*(after.correct/after.rows.length-before.correct/before.rows.length)).toFixed(1));
        if(delta>0){state='improved';label='正确率上升';}
        else if(after.correct<after.rows.length){state='reinforce';label='仍需巩固';}
        else{state='steady';label='正确率持平';}
      }
      rows.push({id,name:knowledge.getNode(id).name,at,state,label,delta,
        before:practice?before:null,after:practice?after:null});
    }
    return {total:cohort.length,completed:done.length,scheduled,rows:rows.sort((a,b)=>b.at-a.at)};
  }
  return {collect,build};
});
