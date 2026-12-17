/* P1b facts and projections. Knowledge identity remains owned by P0. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./knowledge-center'));else root.ZhiliaoPracticeModel=factory(root.ZhiliaoKnowledgeCenter);})(typeof globalThis==='object'?globalThis:this,knowledge=>{
  'use strict';
  const id=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{8,100}$/.test(value);
  const text=(value,max)=>typeof value==='string'&&value.length<=max;
  const stable=value=>Array.isArray(value)?'['+value.map(stable).join(',')+']':value&&typeof value==='object'?'{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+stable(value[k])).join(',')+'}':JSON.stringify(value);
  async function snapshot(exercise){
    if(exercise?.id==null||!text(exercise.question,30000))throw Error('题目内容无效。');
    const links=knowledge.recordKnowledge(exercise,{language:exercise.language||'c'}),value={id:exercise.id,title:String(exercise.title||'未命名练习').slice(0,160),question:exercise.question,difficulty:exercise.difficulty||'medium',language:exercise.language||'c',knowledge_ids:links.ids};
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(stable(value)));return {...value,version:Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join(''),knowledge_issues:links.issues};
  }
  function validate(event,owner){
    if(!event||event.version!==1||!id(event.id)||!['attempt','review_card','draft'].includes(event.kind)||event.owner_id!==owner||!Number.isFinite(Date.parse(event.created_at)))throw Error('练习档案标识、时间或归属无效。');
    if(!Array.isArray(event.knowledge_ids)||event.knowledge_ids.some(key=>!knowledge.getNode(key)))throw Error('练习档案包含无效知识ID。');
    if(event.kind==='attempt'){
      const a=event.attempt;if(!a||a.id!==event.id||a.exercise_id==null||![true,false,null].includes(a.is_correct)||!text(a.user_answer,100000)||!text(a.feedback,80000)||!a.exercise_snapshot||a.exercise_snapshot.id!==a.exercise_id||!/^[a-f0-9]{64}$/.test(a.exercise_snapshot.version)||stable(a.exercise_snapshot.knowledge_ids)!==stable(event.knowledge_ids)||a.score!==null&&(!Number.isFinite(a.score)||a.score<0||a.score>100))throw Error('逐次作答内容无效。');
      if(a.review_of!==null&&typeof a.review_of!=='string')throw Error('复习来源无效。');
    }else if(event.kind==='review_card'){
      if(typeof event.attempt_id!=='string'||!event.card||typeof event.card!=='object'||JSON.stringify(event.card).length>30000)throw Error('复盘记录无效。');
    }else if(!event.draft||event.draft.validation_status!=='answer_unverified'||!text(event.draft.question,12000)||!text(event.draft.correct_answer,12000)||typeof event.source_attempt_id!=='string'||!/^[a-f0-9]{64}$/.test(event.source_question_version)||stable(event.draft.knowledge_ids)!==stable(event.knowledge_ids)||!event.generation||!id(event.generation.id))throw Error('新题草稿无效。');
    if(JSON.stringify(event).length>220000)throw Error('练习记录过大，请缩短答案。');return event;
  }
  function validateDraft(candidate,source){
    if(!candidate||!text(candidate.title,160)||!candidate.title.trim()||!text(candidate.question,12000)||!candidate.question.trim()||!text(candidate.correct_answer,12000)||!candidate.correct_answer.trim()||!text(candidate.explanation,12000)||!['easy','medium','hard'].includes(candidate.difficulty)||candidate.language!==source.language)throw Error('AI草稿格式、答案、语言或难度不符合要求。');
    if(!Array.isArray(candidate.knowledge_ids)||!candidate.knowledge_ids.length||candidate.knowledge_ids.some(k=>!source.knowledge_ids.includes(k))||candidate.knowledge_ids.some(k=>!knowledge.getNode(k)))throw Error('AI草稿知识ID与来源不一致。');
    const normalized=value=>value.replace(/\d+/g,'#').replace(/\s+/g,'').toLowerCase();if(normalized(candidate.question)===normalized(source.question))throw Error('新题与来源题仅有数字或排版变化，请重新生成。');
    if(!Array.isArray(candidate.test_cases)||!candidate.test_cases.length||candidate.test_cases.length>6||candidate.test_cases.some(t=>!text(t.input,3000)||!text(t.expected,3000)))throw Error('AI草稿缺少有效的候选测试样例。');
    return {...candidate,version:1,validation_status:'answer_unverified',validation_note:'结构与知识关联已检查；候选答案和样例尚无可信执行验证，禁止计分或进入正式题库。'};
  }
  function validateReviewCard(value){
    if(!value||!text(value.mistake_summary,1500)||!text(value.review_tip,1500)||['remember_points','understand_points','common_mistakes'].some(key=>!Array.isArray(value[key])||value[key].length>15||value[key].some(item=>!text(item,1500))))throw Error('AI复盘卡格式不完整，请重试。');return value;
  }
  function project(attempts,exercises){
    const byId=new Map(exercises.map(e=>[String(e.id),e])),groups=new Map();
    for(const row of attempts){const key=String(row.exercise_id);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row)}
    return [...groups].map(([key,rows])=>{rows.sort((a,b)=>(Date.parse(a.created_at)||0)-(Date.parse(b.created_at)||0)||String(a.id).localeCompare(String(b.id)));const judged=rows.filter(a=>typeof a.is_correct==='boolean'),last=judged.at(-1),snapshot=rows.at(-1)?.exercise_snapshot,exercise=byId.get(key)||snapshot||{id:key,title:'历史题目（当前目录未收录）',question:'',knowledge_ids:[]};return {exercise,attempts:rows,wrongCount:rows.filter(a=>a.is_correct===false).length,reviewCount:rows.filter(a=>a.review_of).length,latest:rows.at(-1),latestJudged:last||null,needsReview:last?.is_correct===false,knowledge_ids:snapshot?.knowledge_ids||knowledge.recordKnowledge(exercise,{language:exercise.language||'c'}).ids};});
  }
  return {snapshot,validate,validateDraft,validateReviewCard,project,stable};
});
