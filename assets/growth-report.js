/* All counts and navigation targets come from the archive, never from generated text. */
window.ZhiliaoGrowthReport=function({valid,owner,openMemory,check,analyze,locate}){
  const el=(tag,text='',cls='')=>{
    const n=document.createElement(tag);n.textContent=text;n.className=cls;
    if(tag==='button')n.type='button';
    return n;
  };
  const panel=el('section','','growth-report'),head=el('div','','growth-head');
  const period=el('select'),body=el('div');
  period.setAttribute('aria-label','成长报告周期');
  for(const [v,label] of Object.entries({today:'今日',week:'本周',month:'本月',all:'阶段汇总'}))period.add(new Option(label,v));
  period.value='week';head.append(el('h3','学习成长报告'),period);panel.append(head,body);
  let revision=0;
  const fmt=(n,unit='次')=>n==null?'—':n+' '+unit;
  function drawOutcomes(firstDay){
    const result=window.ZhiliaoReviewOutcomes?.build(snapshot,firstDay?Date.parse(firstDay+'T00:00:00'):0);
    const block=el('section','','review-outcomes');
    body.append(block);block.append(el('h4','复习跟踪'));
    if(!result){block.append(el('p','复习任务暂不可用，请重新读取档案。'));return;}
    const {total,completed,rows}=result;
    if(!total){block.append(el('p','本期没有新建的复习任务。添加每日任务时可勾选“复习任务”。'));return;}
    function bar(title,percent,fraction){
      const line=el('div','','outcome-bar'),track=el('span'),fill=el('span');
      fill.style.width=(percent??0)+'%';track.append(fill);track.setAttribute('aria-hidden','true');
      line.append(el('span',title),track,el('strong',percent==null?'—':percent+'% · '+fraction));
      return line;
    }
    block.append(bar('任务完成',Math.round(100*completed/total),completed+'/'+total),
      el('small','按本期新建的复习任务统计，未标记用途的旧任务不纳入。尚未完成 '+(total-completed)+' 项。'));
    if(!rows.length)return;
    block.append(el('p','按知识点取最近一次仍有效的完成时间，前后各 7 天，含跨周期记录，最长统计到现在。仅比较已判定作答，前后各需至少 3 次、覆盖 2 道题。题目难度可能不同，变化仅供参考。'));
    if(snapshot.practice)block.append(el('small','共 '+rows.length+' 个知识点 · 等待检验 '+rows.filter(r=>r.state==='waiting').length+' 个 · 已有后续判定 '+rows.filter(r=>r.after.rows.length).length+' 个'));
    const stamp=at=>new Date(at).toLocaleString('zh-CN');
    for(const r of rows){
      const item=el('article'),change=r.delta==null||r.delta===0?'':' · '+(r.delta>0?'+':'')+r.delta+' 个百分点';
      item.dataset.outcome=r.state;
      item.append(el('strong',r.name+' · '+r.label+change),el('small','完成于 '+stamp(r.at)));
      block.append(item);
      if(!r.after)continue;
      const details=el('details');details.append(el('summary','查看作答依据'));
      const sides=[['完成前',r.before],['完成后',r.after]];
      for(const [name,score] of sides){
        item.append(bar(name,score.percent,score.correct+'/'+score.rows.length));
      }
      details.ontoggle=()=>{
        if(!details.open||details.children.length>1)return;
        for(const [name,score] of sides)for(const e of score.rows)
          details.append(el('small',name+' · '+stamp(e.created_at)+' · 题号 '+e.exercise_id+' · '+e.result));
      };
      if(r.before.rows.length+r.after.rows.length)item.append(details);
    }
  }
  function draw(){
    const turn=++revision;
    const {facts:f,ranked,dates,available,previous,common,firstDay,lastDay}=ZhiliaoGrowthEvidence.build(snapshot,period.value);
    const grid=el('div','','growth-facts');
    function fact(name,value,sub){
      const col=el('div');col.append(el('small',name),el('strong',value),el('small',sub));grid.append(col);
    }
    fact('学习状态更新',fmt(f.studyUpdates),'标记完成 '+fmt(f.completions)+' · 完成任务 '+fmt(f.tasks));
    fact('作答',fmt(f.attempts),'答对 '+fmt(f.correct,'')+' · 判错 '+fmt(f.wrong,'')+' · 未判定 '+fmt(f.unknown,''));
    fact('参考正确率',f.accuracy==null?'—':f.accuracy+'%',f.attempts==null?'作答记录不可用':f.accuracy==null?'暂无已判定作答':'仅按已判定作答计算');
    fact('活跃阅读',f.readingSeconds==null?'—':f.readingSeconds>0&&f.readingSeconds<60?'不足 1 分钟':fmt(Math.floor(f.readingSeconds/60),'分钟'),
      '阅读 '+fmt(f.readingDays,'天')+' · 笔记保存 '+fmt(f.noteVersions));
    body.replaceChildren(el('small',dates+' · 按本机日期汇总已读取记录'),grid);
    const absent=Object.entries({learning:'学习',practice:'作答',books:'阅读',notes:'笔记'}).filter(([k])=>!snapshot[k]).map(([,v])=>v);
    if(absent.length)body.append(el('p',absent.join('、')+'未纳入完整统计。'+(!owner?'登录后可查看账号私有记录。':'请重新读取档案。')));
    if(!f.currentAssessmentAvailable)body.append(el('p','掌握评估来源不完整，暂不判断掌握等级。'));
    drawOutcomes(firstDay);
    if(!available){body.append(el('p',absent.length?'当前可用来源中暂无其他活动。':'本期暂无可供分析的学习、练习或阅读活动。'));return}
    body.append(el('p','已关联 '+f.linked+' 段记忆，涉及 '+f.topics+' 个知识点。多标签记录按事件计一次，笔记更新保留各次保存。'));
    if(previous&&!absent.length)body.append(el('small',previous.label+'完整周期内已读取的关联记忆为 '+previous.count+' 段。本期统计截至当前，未折算增长率。'));
    if(common.length){
      const pre=el('details'),title=el('summary','共同先修 · '+common.length+' 个');
      pre.className='growth-common';pre.append(title,el('p','这些知识点是多个待复习主题的直接先修。关系来自知识中心，不能据此确定错误原因。'));
      for(const c of common){
        const link=el('button','回顾 '+c.name);
        link.onclick=async()=>{
          try{await check();if(valid()&&turn===revision)openMemory({knowledge_id:c.id})}
          catch{link.textContent='请重新确认账号'}
        };
        pre.append(el('p',c.targets.join('、')+' 的共同基础'),link);
      }
      body.append(pre);
    }
    const list=el('ol','','growth-topics'),more=el('button','查看更多知识点');
    let index=0;
    function append(){
      const end=Math.min(index+4,ranked.length);
      for(;index<end;index++){
        const t=ranked[index],li=el('li'),actions=el('div','','growth-actions');
        li.append(el('strong',t.name),el('small','学习与任务完成 '+t.studies+' 次 · 关联作答答对 '+t.correct+' 次、判错 '+t.wrong+' 次 · 笔记保存 '+t.notes+' 次'));
        if(f.currentAssessmentAvailable)li.append(el('small','当前档案等级 · '+t.level+'（与报告周期分开计算）'));
        const signal=t.signal;
        if(signal?.wrong){
          const tag=el('span',signal.pending?signal.label:'相关题目最近已答对','review-band');
          tag.dataset.priority=String(signal.priority);
          li.prepend(tag);
          const stamp=at=>new Date(at).toLocaleDateString('zh-CN');
          li.append(el('small','本期最近判错 '+stamp(signal.lastWrong)+' · 仍需回看 '+signal.pending+' 题或版本'+
            (signal.reviews?' · 可追溯复习 '+signal.reviews+' 次，最近 '+stamp(signal.lastReview):' · 本期未确认关联复习')));
          if(signal.unversioned)li.append(el('small','部分历史题没有版本信息，按同一题号归组，无法确认题面是否变化。'));
          const tags=[...signal.tags].map(([name,n])=>name+' × '+n);
          li.append(el('small',tags.length?'已有评语线索 · '+tags.join('、')+'。仅供核对。':'评语未提供可明确归类的线索。'));
        }
        const suggestion=signal?.wrong&&!signal.pending?'关联题目后来已答对，可以尝试换一个条件重新解释解法。':signal?.priority===3?'先找出复习时仍出错的步骤，再回顾相关先修内容。':t.wrong>=2?'多次判错，建议对照题目复盘解法，再独立重做。':t.wrong?'回顾这次判错，核对题意与边界条件。':t.notes?'合上笔记，用自己的话解释这个概念，再对照原文。':'尝试独立举例，检查能否解释关键步骤。';
        li.append(el('p',suggestion));
        function action(text,fn){
          const b=el('button',text);b.onclick=async()=>{
            if(!valid()||turn!==revision)return;
            try{await check();if(valid()&&turn===revision)await fn()}
            catch{if(valid()&&turn===revision)b.textContent='请确认账号后重试'}
          };actions.append(b);
        }
        action('复习课程',()=>openMemory({knowledge_id:t.id}));
        if(window.ZhiliaoLearningCatalog?.courses().some(c=>c.knowledge_ids.includes(t.id))){
          action('安排复习',()=>openMemory({schedule:true,knowledge_id:t.id}));
        }else li.append(el('small','尚无对应课程，可先查看图谱。'));
        if(locate)action('在记忆中定位',()=>locate(t.id,firstDay,lastDay));
        action('查看图谱',()=>openMemory({graph:true,knowledge_id:t.id}));
        if(t.wrong&&t.prerequisites.length){
          const pre=t.prerequisites[0];
          action('回顾先修 · '+pre.name,()=>openMemory({knowledge_id:pre.id}));
        }
        if(t.exercise)action(t.lastWrong?'回看判错题':'查看练习',()=>openMemory(signal?.target||t.lastWrong||t.exercise));
        if(t.note&&parent!==window&&parent.ZhiliaoPortal?.openReadingNote)
          action('返回笔记原文',()=>parent.ZhiliaoPortal.openReadingNote(t.note.book,t.note.source_id));
        li.append(actions);list.append(li);
      }
      more.hidden=index>=ranked.length;
    }
    if(analyze)window.ZhiliaoGrowthCoach?.mount({
      body,f,ranked,analyze,check,valid:()=>valid()&&revision===turn&&body.isConnected,
      reveal(t){
        const pos=ranked.indexOf(t);
        if(pos<0)return;
        while(index<=pos)append();
        const item=list.children[pos];
        item.tabIndex=-1;item.focus({preventScroll:true});item.scrollIntoView({block:'center'});
      }
    });
    if(ranked.length){
      body.append(el('h4','复习线索'),el('small','本期优先展示复习时再次判错、同题多次判错、最近仍判错的内容。未判定结果不覆盖上次判定。多知识点题会出现在每个相关知识点下，单题结果不能确定错误原因。'),list,more);
      more.onclick=append;append();
    }else body.append(el('p','本期没有可定位到知识点的记忆，暂不做针对性判断。'));

  }
  let snapshot;
  period.disabled=true;body.append(el('small','正在整理本期记录…'));
  period.onchange=draw;
  return {panel,update(data){snapshot=data;period.disabled=false;draw()},revealWaiting(){
    if(!valid()||!snapshot)return false;
    period.value='all';draw();
    const row=body.querySelector('[data-outcome="waiting"]');
    if(!row)return false;
    row.tabIndex=-1;row.focus();row.scrollIntoView({block:'center'});return true;
  }};
};
