/* Private practice annotations never leave the current archive. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./knowledge-center'));
  else root.ZhiliaoReviewEvidence=factory(root.ZhiliaoKnowledgeCenter);
})(globalThis,k=>{
  const knownIds=new Set(k.list().map(node=>node.id));
  const categories=[
    ['边界条件',/越界|边界条件|下标超出|off.by.one/i],
    ['内存与指针',/空指针|野指针|悬空指针|内存泄漏|重复释放|释放后使用/],
    ['语法',/语法错误|缺少分号|括号不匹配|syntax error/i],
    ['控制逻辑',/死循环|条件写反|逻辑错误|循环条件错误/],
    ['算法与复杂度',/算法错误|时间复杂度过高|超时|递归终止条件/],
    ['概念辨析',/概念混淆|混淆了|概念错误/]
  ];
  function classify(reason){
    if(typeof reason!=='string')return null;
    const hits=new Set();
    for(const part of reason.slice(0,1200).split(/[。；;，,！\n]/)){
      if(/并非|不是|不属于|未发现|没有|不存在|无明显|不涉及|尚未|可能|无法判断|排除|避免|无需|未出现|^无/.test(part))continue;
      for(const [name,re] of categories)if(re.test(part))hits.add(name);
    }
    return hits.size===1?[...hits][0]:null;
  }
  function annotate(events,rows,owner){
    const index=new Map();
    for(const a of rows){
      if(a.owner_id!=null&&a.owner_id!==owner||owner&&a.record_source!=='private_event'&&a.owner_id!==owner)continue;
      if(a.kind==='draft'||a.pending||a.validation_status==='answer_unverified'||a.exercise_snapshot?.validation_status==='answer_unverified')continue;
      const id=String(a.client_request_id||a.request_id||a.event_id||a.id);
      if(!index.has(id))index.set(id,a);
    }
    return events.map(e=>{
      const a=index.get(e.source_id);
      if(!a||e.owner_id!==owner||Number(a.exercise_id)!==e.exercise_id||new Date(a.created_at).getTime()!==e.created_at)return e;
      return {...e,attemptKey:String(a.id??e.source_id),reviewOf:a.review_of||null,
        questionVersion:a.exercise_snapshot?.version||null,
        category:e.result==='判错'?classify(a.error_reason):null};
    });
  }
  function summarize(events){
    const topics=new Map(),byAttempt=new Map(),seen=new Set();
    for(const e of events){
      if(e.source_type!=='practice'||!e.exercise_id||seen.has(e.memory_id))continue;
      seen.add(e.memory_id);
      const key=JSON.stringify([e.owner_id,e.exercise_id,e.questionVersion||null]);
      const parent=e.reviewOf&&byAttempt.get(e.reviewOf);
      const verified=!!(parent&&parent.key===key&&parent.event.result==='判错'&&parent.event.created_at<e.created_at);
      byAttempt.set(e.attemptKey||e.source_id,{key,event:e});
      for(const id of e.knowledge_ids){
        if(!knownIds.has(id))continue;
        if(!topics.has(id))topics.set(id,{id,wrong:0,reviews:0,groups:new Map(),tags:new Map()});
        const t=topics.get(id);
        if(!t.groups.has(key))t.groups.set(key,{wrong:0});
        const group=t.groups.get(key);
        const review=verified&&parent.event.knowledge_ids.includes(id);
        if(review){t.reviews++;t.lastReview=e.created_at}
        if(!['答对','判错'].includes(e.result))continue;
        if(e.result==='判错'){
          group.wrong++;t.wrong++;t.lastWrong=e.created_at;
          if(!e.questionVersion)t.unversioned=true;
          if(e.category)t.tags.set(e.category,(t.tags.get(e.category)||0)+1);
        }
        group.latest=e;group.review=review;
      }
    }
    const shared=new Map();
    for(const t of topics.values()){
      const pending=[...t.groups.values()].filter(g=>g.latest?.result==='判错')
        .sort((a,b)=>Number(b.review)-Number(a.review)||b.wrong-a.wrong||b.latest.created_at-a.latest.created_at);
      t.pending=pending.length;t.target=pending[0]?.latest;
      t.repeat=pending.some(g=>g.wrong>=2);
      t.priority=pending.some(g=>g.review)?3:t.repeat?2:t.pending?1:0;
      t.label=['最近判定已答对','建议回看','同题多次判错','复习时再次判错'][t.priority];
      if(t.pending)for(const pre of k.prerequisites(t.id)){
        if(!shared.has(pre))shared.set(pre,new Set());
        shared.get(pre).add(t.id);
      }
    }
    return {topics,shared};
  }
  return {annotate,summarize};
});
