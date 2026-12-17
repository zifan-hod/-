/* Project confirmed archive rows only. No owner, answer or text is written to storage. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./knowledge-center'));
  else root.ZhiliaoMemory=factory(root.ZhiliaoKnowledgeCenter);
})(globalThis,k=>{
  const ids=new Set(k.list().map(n=>n.id));
  const edges=k.relations().map(({from,to})=>[from,to,'关联']);
  for(const n of k.list())for(const id of k.prerequisites(n.id))edges.push([id,n.id,'先修']);
  function collect(owner,source,rows){
    const out=new Map();
    function add(id,time,keys,type,meta={}){
      const at=typeof time==='number'?time:Date.parse(time);
      if(!id||!Number.isFinite(at)||at<=0||at>Date.now()||typeof id==='number'&&!Number.isSafeInteger(id))return;
      const list=[...new Set((Array.isArray(keys)?keys:[]).filter(x=>ids.has(x)))];
      const uid=JSON.stringify([owner,source,String(id)]);
      if(!out.has(uid))out.set(uid,{memory_id:uid,owner_id:owner,source_type:source,source_id:String(id),
        created_at:at,knowledge_ids:list,knowledge_id:list[0]||null,memory_type:type,evidence_status:owner?'confirmed':'local',...meta});
    }
    if(source==='learning'){
      const ignored=new Set([...rows.pending.map(e=>e.id),...rows.state.conflicts.map(c=>c.event_id)]);
      for(const e of rows.state.history){
        if(e.owner_id!==owner||e.conflict||ignored.has(e.id))continue;
        const task=e.kind==='task_completed';
        if(!task&&!(e.kind==='study_status'&&e.data.status==='completed'))continue;
        const target=task?rows.state.tasks[e.data.task_id]:e.data;
        if(!target)continue;
        add(e.id,e.occurred_at,[target.knowledge_id],task?'任务完成':'课程学习',{course_id:target.course_id});
      }
    }else for(const e of rows){
      if(source==='practice'){
        // private_event is already scoped and validated by practice-data.load(owner).
        if(e.owner_id!=null&&e.owner_id!==owner||owner&&e.record_source!=='private_event'&&e.owner_id!==owner)continue;
        if(e.kind==='draft'||e.validation_status==='answer_unverified'||e.exercise_snapshot?.validation_status==='answer_unverified'||e.pending||e.exercise_id==null)continue;
        if(e.record_source==='database_legacy'&&e.legacy_id==null)continue;
        const key=e.client_request_id||e.request_id||e.event_id||e.id;
        const question=Number(e.exercise_id);
        if(!Number.isSafeInteger(question)||question<1)continue;
        add(key,e.created_at,e.knowledge_ids??e.exercise_snapshot?.knowledge_ids,e.review_of?'错题复习':'练习作答',
          {exercise_id:question,result:e.is_correct===false?'判错':e.is_correct===true?'答对':'未判定'});
      }else if(source==='notes'&&owner&&e.owner_id===owner){
        add(e.event_id,e.updated_at,e.knowledge_ids,e.previous_event_id?'更新笔记':'阅读笔记',{book:e.book_id});
      }else if(source==='books'&&owner&&e.owner===owner&&e.kind==='interval'&&e.at>e.start){
        add(e.id,e.at,e.knowledge_ids,'活跃阅读');
      }
    }
    return [...out.values()];
  }
  function windowed(events,from,to,domain){
    return events.filter(e=>e.created_at>=from&&e.created_at<=to&&e.knowledge_ids.some(id=>domain.has(id)));
  }
  return {collect,edges,windowed};
});
