/* Append-only learning facts -> deterministic personal workspace projection. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./learning-catalog'));else root.ZhiliaoLearningModel=factory(root.ZhiliaoLearningCatalog);})(typeof globalThis==='object'?globalThis:this,catalog=>{
  'use strict';
  const kinds=['study_status','plan_created','plan_updated','task_created','task_rescheduled','task_completed','task_reopened'];
  const statuses=['not_started','in_progress','completed'];
  const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
  function text(value,max=2000){return typeof value==='string'&&value.length<=max;}
  function validate(event,actor){
    if(!event||event.version!==1||!kinds.includes(event.kind)||typeof event.id!=='string'||!/^[a-zA-Z0-9_-]{8,100}$/.test(event.id)||!Number.isSafeInteger(event.clock)||event.clock<1||!Number.isFinite(Date.parse(event.occurred_at))||!event.actor||event.actor.mode!==actor.mode||event.actor.id!==actor.id||event.owner_id!==(actor.mode==='account'?actor.id:null)||event.source!=='user_action')throw Error('学习记录格式或用户归属无效。');
    const p=event.data;if(!p||!text(p.note||''))throw Error('学习备注无效。');
    if(event.kind==='study_status'){
      if(!statuses.includes(p.status)||!catalog.contains(p.course_id,p.knowledge_id))throw Error('课程、知识点或学习状态无效。');
      if(p.started_at!==null&&!Number.isFinite(Date.parse(p.started_at))||p.completed_at!==null&&!Number.isFinite(Date.parse(p.completed_at))||p.status==='in_progress'&&p.started_at!==event.occurred_at||p.status==='completed'&&p.completed_at!==event.occurred_at||p.started_at&&Date.parse(p.started_at)>Date.parse(event.occurred_at))throw Error('学习开始或完成时间无效。');
    }else if(event.kind.startsWith('plan_')){
      if(!text(p.plan_id,100)||!p.plan_id||!text(p.title,120)||!p.title.trim()||!Array.isArray(p.course_ids)||!p.course_ids.length||p.course_ids.some(id=>!catalog.course(id))||!validDate(p.start_date)||!validDate(p.end_date)||p.start_date>p.end_date)throw Error('计划名称、课程或日期无效。');
    }else{
      if(!text(p.task_id,100)||!p.task_id)throw Error('任务标识无效。');
      if(event.kind==='task_created'&&(!text(p.title,160)||!p.title.trim()||!text(p.plan_id,100)||!catalog.contains(p.course_id,p.knowledge_id)||!validDate(p.date)))throw Error('每日任务的课程、知识点、名称或日期无效。');
      if(event.kind==='task_rescheduled'&&!validDate(p.date))throw Error('任务日期无效。');
    }
    const expectedCourse=p.course_id||null,expectedKnowledge=p.knowledge_id?[p.knowledge_id]:[];
    if((event.kind==='study_status'||event.kind==='task_created')&&(event.course_id!==expectedCourse||JSON.stringify(event.knowledge_ids)!==JSON.stringify(expectedKnowledge)))throw Error('学习记录的统一知识关联不一致。');
    return event;
  }
  function project(events,actor){
    const unique=new Map(),conflicts=[];
    for(const row of events){validate(row,actor);if(unique.has(row.id)&&JSON.stringify(unique.get(row.id))!==JSON.stringify(row))throw Error('同一学习记录标识出现不同内容，请停止写入并检查。');unique.set(row.id,row);}
    const ordered=[...unique.values()].sort((a,b)=>a.clock-b.clock||(a.id<b.id?-1:a.id>b.id?1:0)),plans=Object.create(null),tasks=Object.create(null),learning=Object.create(null),history=[];
    const positions=new Map();
    for(const event of ordered){
      const p=event.data;let issue=null;
      const entity=event.kind==='study_status'?'study:'+p.course_id+'|'+p.knowledge_id:event.kind.startsWith('plan_')?'plan:'+p.plan_id:'task:'+p.task_id;
      const position=entity+'|'+event.clock;
      if(positions.has(position))conflicts.push({event_id:event.id,message:'同一对象有并行修改，按记录标识排序呈现；请核对当前状态。'});
      positions.set(position,event.id);
      if(event.kind==='study_status'){
        const key=p.course_id+'|'+p.knowledge_id;
        learning[key]={status:p.status,started_at:p.started_at,completed_at:p.completed_at,last_at:event.occurred_at,note:p.note||'',event_id:event.id};
      }else if(event.kind==='plan_created'){
        if(plans[p.plan_id])issue='计划已存在';else plans[p.plan_id]={...p,created_at:event.occurred_at,last_at:event.occurred_at};
      }else if(event.kind==='plan_updated'){
        if(!plans[p.plan_id])issue='计划不存在';else plans[p.plan_id]={...plans[p.plan_id],...p,last_at:event.occurred_at};
      }else if(event.kind==='task_created'){
        const plan=plans[p.plan_id];if(tasks[p.task_id])issue='任务已存在';else if(!plan||!plan.course_ids.includes(p.course_id)||p.date<plan.start_date||p.date>plan.end_date)issue='任务不在计划课程或日期范围内';else tasks[p.task_id]={...p,completed:false,created_at:event.occurred_at,last_at:event.occurred_at,completion_history:[]};
      }else{
        const task=tasks[p.task_id];
        if(!task)issue='任务不存在';
        else if(event.kind==='task_rescheduled'){const plan=plans[task.plan_id];if(task.completed)issue='已完成任务需先重新打开';else if(p.date<plan.start_date||p.date>plan.end_date)issue='调整日期超出当前计划范围';else{task.date=p.date;task.last_at=event.occurred_at;}}
        else if(event.kind==='task_completed'){if(task.completed)issue='任务已经完成';else{task.completed=true;task.last_at=event.occurred_at;task.completion_history.push({event_id:event.id,occurred_at:event.occurred_at,date:task.date});}}
        else if(event.kind==='task_reopened'){if(!task.completed)issue='任务尚未完成';else{task.completed=false;task.last_at=event.occurred_at;}}
      }
      if(issue)conflicts.push({event_id:event.id,message:issue});history.push({...event,conflict:issue});
    }
    return {plans,tasks,learning,history,conflicts,clock:ordered.reduce((max,e)=>Math.max(max,e.clock),0)};
  }
  function propose(state,kind,data,actor,options){
    const payload={...data};
    if(kind==='study_status'){const previous=state.learning[data.course_id+'|'+data.knowledge_id];payload.started_at=data.status==='in_progress'?options.now:data.status==='completed'&&previous?.status==='in_progress'?previous.started_at:null;payload.completed_at=data.status==='completed'?options.now:null;}
    const task=state.tasks[data.task_id],courseId=data.course_id||task?.course_id||null,knowledgeId=data.knowledge_id||task?.knowledge_id||null;
    const event={version:1,id:options.id,clock:state.clock+1,kind,data:payload,course_id:courseId,knowledge_ids:knowledgeId?[knowledgeId]:[],actor:{...actor},owner_id:actor.mode==='account'?actor.id:null,source:'user_action',occurred_at:options.now};validate(event,actor);
    const next=project(state.history.concat(event),actor);const conflict=next.conflicts.find(c=>c.event_id===event.id);if(conflict)throw Error(conflict.message);return event;
  }
  function courseProgress(state,course){const statuses=course.knowledge_ids.map(id=>state.learning[course.id+'|'+id]?.status||'not_started'),completed=statuses.filter(s=>s==='completed').length,started=statuses.filter(s=>s!=='not_started').length;const dates=course.knowledge_ids.map(id=>state.learning[course.id+'|'+id]?.last_at).filter(Boolean).sort();return {completed,total:statuses.length,percent:statuses.length?Math.round(completed*100/statuses.length):0,status:completed===statuses.length?'completed':started?'in_progress':'not_started',last_at:dates.at(-1)||null};}
  function masteryState(result){if(!result||!Number.isFinite(result.mastery)||!Number.isFinite(result.attemptsCount)||!Number.isFinite(result.effectiveN)||result.attemptsCount<3||result.effectiveN<3)return {status:'unassessed',label:'未评估',score:null};return {status:result.mastery<60?'consolidate':result.mastery>=80&&result.lastTwoCorrect?'proficient':'developing',label:result.mastery<60?'待巩固':result.mastery>=80&&result.lastTwoCorrect?'已较熟练':'正在掌握',score:result.mastery};}
  function dateKey(value){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));}
  function week(state,now){const today=dateKey(now),end=Date.parse(today+'T12:00:00+08:00');return Array.from({length:7},(_,i)=>{const date=dateKey(end-(6-i)*86400000);return {date,count:state.history.filter(e=>!e.conflict&&e.kind==='study_status'&&dateKey(e.occurred_at)===date).length};});}
  return {validate,project,propose,courseProgress,masteryState,dateKey,week,validDate,statuses};
});
