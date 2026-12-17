/* Ephemeral review plan. Only the allowlisted summary leaves the archive. */
window.ZhiliaoGrowthCoach=(()=>{
  const methods={
    recall:['主动回忆','先合上资料，用自己的话解释概念，再打开课程补上遗漏。','能否说清适用条件，并给出一个反例？'],
    compare:['对照复盘','先独立重做判错题，再对照原思路，标出首次出现分歧的步骤。','换一组边界输入，能否说明每一步的预期结果？'],
    transfer:['迁移练习','改变原题的一个条件，先预测结果，再验证原来的方法能否继续使用。','哪些条件一旦改变，就需要换一种解法？'],
    annotate:['回看笔记','先凭记忆写下关键观点，再返回原文，对照摘录补充自己的解释。','能否用一个具体场景解释这段笔记？'],
    connect:['梳理先修关系','打开知识图谱，选择一项前置知识，说明它在当前问题中起什么作用。','如果缺少这个前提，哪一步无法继续？'],
    review:['整理练习','选一道做过的题，复述题意，列出输入、输出和边界条件，再独立求解。','能否不看原解法，解释为什么这样做？'],
    reading:['阅读回顾','从这段时间读过的内容中选一个观点，写下支持它的依据和自己的疑问。','回到原文后，哪些细节改变了你的理解？']
  };
  const el=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n};
  const route=()=>window.CodeMentorModel?.isCustom()?'自带模型':'平台模型';
  function plan(f,ranked){
    const choices=ranked.slice(0,8).map(t=>{
      const options=['recall'];
      if(t.wrong)options.push('compare');
      if(t.correct)options.push('transfer');
      if(t.notes)options.push('annotate');
      if(t.prerequisites.length)options.push('connect');
      return {topic:t,options};
    });
    if(!choices.length){
      const options=[];
      if(f.attempts)options.push('review');
      if(f.readingSeconds||f.noteVersions)options.push('reading');
      if(f.studyUpdates||f.tasks)options.push('recall');
      if(options.length)choices.push({options});
    }
    // Never spread the internal topic object, which includes navigation references.
    const summary={
      周期:{today:'今日',week:'本周',month:'本月',all:'已读取的全部阶段'}[f.period],
      学习更新:f.studyUpdates,标记完成:f.completions,任务完成:f.tasks,
      作答:f.attempts,答对:f.correct,判错:f.wrong,未判定:f.unknown,
      活跃阅读秒:f.readingSeconds,笔记保存:f.noteVersions,关联记忆:f.linked,
      当前评估来源完整:f.currentAssessmentAvailable,
      候选:choices.map(({topic:t,options},i)=>({
        序号:i+1,名称:t?.name||'本期整体',可选方法:options,
        学习与任务完成:t?.studies,关联答对:t?.correct,关联判错:t?.wrong,笔记保存:t?.notes
      }))
    };
    return {choices,payload:JSON.stringify(summary,null,2)};
  }
  function validate(answer,choices){
    if(!answer||Object.keys(answer).length!==1||!Array.isArray(answer.steps)||!answer.steps.length||answer.steps.length>3)throw Error();
    const used=new Set();
    return answer.steps.map(step=>{
      if(!step||Object.keys(step).length!==2||!Number.isInteger(step.index)||typeof step.method!=='string')throw Error();
      const choice=choices[step.index-1];
      if(!choice?.options.includes(step.method)||used.has(step.index))throw Error();
      used.add(step.index);
      return {topic:choice.topic,method:step.method};
    });
  }
  function mount({body,f,ranked,valid,check,analyze,reveal}){
    const {choices,payload}=plan(f,ranked);
    if(!choices.length)return;
    const box=el('section'),preview=el('details'),summary=el('summary','预览发送内容'),confirm=el('button','确认发送并生成建议');
    const notice=el('p'),status=el('p'),out=el('ol');
    let busy=false,channel;
    box.className='growth-analysis';confirm.type='button';confirm.className='growth-primary';
    status.setAttribute('role','status');
    function describe(){
      channel=route();
      notice.textContent='将发送至'+channel+'，可能消耗模型额度。下方为全部学习摘要，null 表示未取得数据。';
    }
    preview.ontoggle=()=>{if(preview.open&&!busy)describe()};
    preview.append(summary,notice,el('pre',payload),confirm);
    box.append(el('h4','AI 复习建议'),el('p','按本期记录推荐复习顺序和方法。只发送汇总数字和最多八个候选知识点，不发送正文、答案、代码或账号标识。'),preview,status,out);
    body.append(box);
    confirm.onclick=async()=>{
      if(!preview.open||busy||!valid())return;
      busy=true;confirm.disabled=true;out.replaceChildren();status.textContent='正在确认账号…';
      let timer;
      try{
        await check();
        if(!valid())return;
        if(!preview.open){status.textContent='未发送。';return}
        if(channel!==route()){describe();status.textContent='模型选择已变化，请重新确认。';return}
        status.textContent='正在整理复习顺序…';
        const result=await Promise.race([analyze(payload),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('slow')),60000)})]);
        if(!valid())return;
        await check();if(!valid())return;
        const steps=validate(result,choices);
        for(const {topic:t,method} of steps){
          const [name,action,question]=methods[method];
          const li=el('li');
          li.append(el('strong',(t?t.name+' · ':'')+name));
          if(t)li.append(el('small','本期关联判错 '+t.wrong+' 次、答对 '+t.correct+' 次，学习与任务完成 '+t.studies+' 次，笔记保存 '+t.notes+' 次。'));
          li.append(el('p',action),el('p','自查　'+question));
          if(t){const jump=el('button','查看依据与复习入口');jump.type='button';jump.onclick=()=>{if(valid())reveal(t)};li.append(jump)}
          out.append(li);
        }
        preview.open=false;confirm.textContent='确认重新发送';
        status.textContent='AI 选择了复习重点与方法。数据和自查提示来自本地报告，本次建议仅在当前页面保留。';
      }catch(error){
        if(!valid())return;
        out.replaceChildren();
        status.textContent=error?.message==='slow'?'等待超时，原请求可能仍在处理。再次发送可能重复消耗额度。':'未能确认建议，请检查账号和模型设置后重试。基础报告仍可查看。';
        confirm.textContent='确认重试';
      }finally{clearTimeout(timer);busy=false;confirm.disabled=false}
    };
  }
  return {mount};
})();
