/* First-floor workspace. Existing app routing, AI and legacy storage remain
   authoritative; only new learning facts use the P1a event store. */
(() => {
  'use strict';
  const page=document.getElementById('page-dashboard');if(!page)return;
  const catalog=window.ZhiliaoLearningCatalog,model=window.ZhiliaoLearningModel,knowledge=window.ZhiliaoKnowledgeCenter;
  const legacy=document.createElement('details');legacy.className='learning-legacy';legacy.id='learningLegacy';
  const summary=document.createElement('summary');summary.textContent='原学习资料、路径自评与实验入口（自评不计入知识掌握）';legacy.append(summary);
  for(const child of Array.from(page.children))legacy.append(child);
  const host=document.createElement('section');host.id='learningWorkspace';host.className='learning-workspace';host.innerHTML=`
    <header class="study-heading"><p class="study-eyebrow">01 / A PLACE TO LEARN</p><h1>让每一次理解，有迹可循。</h1><p>从一个知识点开始，把计划变成真正发生的学习。</p></header>
    <div class="study-sync"><span id="studyScope">正在读取个人学习空间…</span><button id="studyReload" type="button">重新读取</button><button id="studyRetry" type="button" hidden>重试待确认操作</button></div>
    <p id="studyMessage" role="status" aria-live="polite"></p>
    <section id="studyOverview"><div class="study-section-title"><h2>我的课程</h2><label>学科 <select id="studySubject"><option value="">全部学科</option></select></label></div><div id="studyCourses" class="study-course-list"></div><p class="study-footnote">学习完成与练习评估分开呈现。短课提供概念介绍与动手检查。JavaScript 与系统导读仍在下方原资料区；原自评记录原样保留，新学习历史从本次操作开始。</p>
    <div class="study-planning"><section><div class="study-section-title"><h2>学习计划</h2><span>修改计划不会删除已发生的记录</span></div>
    <form id="studyPlanForm"><input id="studyPlanId" type="hidden"><label for="studyPlanTitle">计划名称</label><input id="studyPlanTitle" maxlength="120" required placeholder="例如：本周理解数据与内存"><fieldset><legend>选择课程</legend><div id="studyPlanCourses" class="study-checks"></div></fieldset><div class="study-fields"><label>开始日期<input id="studyPlanStart" type="date" required></label><label>结束日期<input id="studyPlanEnd" type="date" required></label></div><div class="study-actions"><button type="submit" data-study-write>保存计划</button><button id="studyPlanCancel" type="button">清空编辑</button></div></form><div id="studyPlans" class="study-plan-list"></div></section>
    <section><div class="study-section-title"><h2>每日任务</h2><label>查看日期<input id="studyDay" type="date"></label></div><p id="studyDayProgress" class="study-footnote"></p><div id="studyTasks" class="study-task-list"></div>
    <details class="study-task-create"><summary>＋ 添加学习任务</summary><form id="studyTaskForm"><label>所属计划<select id="studyTaskPlan" required></select></label><label>课程<select id="studyTaskCourse" required></select></label><label>知识点<select id="studyTaskKnowledge" required></select></label><label>任务内容<input id="studyTaskTitle" maxlength="160" required placeholder="写一个小例子，再记录自己的理解"></label><label>计划日期<input id="studyTaskDate" type="date" required></label><button type="submit" data-study-write>添加任务</button></form></details>
    <details><summary>历史任务与完成记录</summary><div id="studyTaskHistory"></div></details></section></div>
    <section class="study-week"><div class="study-section-title"><h2>近七日学习足迹</h2><span>统计真实学习状态操作次数，不推算学习时长</span></div><div id="studyWeek" class="study-week-bars"></div></section>
    <section><div class="study-section-title"><h2>最近学习记录</h2><span>每次操作独立保存</span></div><ol id="studyRecent" class="study-history"></ol></section></section>
    <section id="studyTopic" hidden><button id="studyBack" type="button">← 返回课程与计划</button><p id="studyCourseName" class="study-eyebrow"></p><div class="study-section-title"><h2 id="studyTopicTitle" tabindex="-1"></h2><select id="studyTopicPicker" aria-label="切换知识点"></select></div>
    <div class="study-topic-status"><div><small>学习状态 · 由你的操作记录</small><strong id="studyLearningState"></strong></div><div><small>知识掌握 · 依据练习证据</small><strong id="studyMasteryState"></strong><span id="studyMasteryHint"></span></div></div>
    <article id="studyContent" class="study-content"></article><section><h3>学习资料</h3><ul id="studyResources"></ul></section><section><h3>前置知识与关联</h3><div id="studyRelations"></div></section><section><h3>本次学习</h3><p class="study-footnote">标记学习完成不会改变掌握度。没有先点“开始学习”时，直接完成不会补造开始时间。</p><label>学习备注<textarea id="studyNote" maxlength="2000" rows="3" placeholder="用自己的话记下理解或困惑"></textarea></label><div class="study-actions"><button id="studyStart" type="button" data-study-write>开始 / 再次学习</button><button id="studyComplete" type="button" data-study-write>标记学习完成</button><button id="studyReset" type="button" data-study-write>标记未开始</button></div></section><section><h3>相关任务</h3><div id="studyRelatedTasks"></div></section><section><h3>这个知识点的学习历史</h3><ol id="studyTopicHistory" class="study-history"></ol></section></section>`;
  page.append(host,legacy);page.classList.add('has-learning-workspace');
  const $=id=>document.getElementById(id),labels={not_started:'未开始',in_progress:'学习中',completed:'已完成'};
  let store,snapshot=null,epoch=0,busy=false,selected=null,assessment={},assessmentMessage='尚未读取练习证据',drafts=new Map(),refreshTimer;
  const today=()=>model.dateKey(Date.now()),uid=()=>crypto.randomUUID(),displayTime=value=>value?new Date(value).toLocaleString('zh-CN'):'尚无记录';
  const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;return node;};
  function message(text,error=false){$('studyMessage').textContent=text;$('studyMessage').classList.toggle('is-error',error);}
  function controls(){const disabled=busy||!snapshot||!!snapshot.pending.length;host.querySelectorAll('[data-study-write]').forEach(b=>b.disabled=disabled);$('studyRetry').hidden=!snapshot?.pending.length;$('studyRetry').disabled=busy;$('studyReload').disabled=busy;}
  function selectOptions(select,options){const previous=select.value;select.replaceChildren(...options.map(([id,name])=>new Option(name,id)));if(options.some(([id])=>id===previous))select.value=previous;}
  function resetForms(){for(const form of [$('studyPlanForm'),$('studyTaskForm')])form.reset();$('studyPlanId').value='';$('studyPlanStart').value=today();$('studyPlanEnd').value=today();$('studyTaskDate').value=today();}
  function clearPrivateView(){
    window.ZhiliaoStudyReminders?.clear();
    closeReview();
    snapshot=null;window.dispatchEvent(new Event('zhiliao:study-state'));selected=null;assessment={};drafts.clear();resetForms();
    for(const id of ['studyCourses','studyRecent','studyTasks','studyPlans','studyTaskHistory','studyWeek','studyRelatedTasks','studyTopicHistory','studyContent','studyResources','studyRelations','studyTaskPlan','studyTaskCourse','studyTaskKnowledge'])$(id).replaceChildren();
    $('studyDayProgress').textContent='';$('studyNote').value='';$('studyTopic').hidden=true;$('studyOverview').hidden=false;controls();
  }
  async function refresh(){
    window.ZhiliaoStudyReminders?.clear();
    const token=++epoch;busy=true;controls();message('正在读取学习记录…');
    try{
      if(!store){if(!window.WorkBuddyCloud)throw Error('云服务组件尚未加载，暂时不能确认当前账号。');store=window.ZhiliaoLearningStore.create({shared:true,cloud:window.ZhiliaoCloudClient.get(window.CLOUD_CONFIG),storage:localStorage});}
      const next=await store.load();if(token!==epoch)return;
      const changed=snapshot?.actor.id!==next.actor.id||snapshot?.actor.mode!==next.actor.mode;
      if(changed){closeReview();drafts.clear();selected=null;assessment={};assessmentMessage='尚未读取练习证据';resetForms();}
      snapshot=next;$('studyScope').textContent=next.actor.mode==='account'?'账号学习空间 · 私有云文件保存':'本机游客学习空间 · 不自动导入账号';render();
      message(next.pending.length?'有 '+next.pending.length+' 条操作待确认。请先重试，确认前不计为新进度。':next.state.conflicts.length?'发现并行修改冲突，历史已保留；请检查相关任务后重新调整。':'已读取 '+next.events.length+' 条学习与计划记录。旧路径自评保留在下方，不会自动转成有时间戳的历史。',!!next.state.conflicts.length);
      readAssessment(token);
    }catch(error){if(token!==epoch)return;clearPrivateView();$('studyScope').textContent='学习记录未能读取';message(error.message+' 请重新读取；不会把读取失败当作空记录。',true);}
    finally{if(token===epoch){busy=false;controls();}}
  }
  async function readAssessment(token=epoch){
    if(!snapshot||token!==epoch)return;const actor={...snapshot.actor};
    try{
      let attempts=[],exercises=[],diagnoses=[];
      if(actor.mode==='guest'){
        const result=window.CodeMentorLearningData.readGuest(localStorage);if(result.status!=='success')throw Error('本机练习记录未能读取');attempts=result.data;
        const cloud=window.ZhiliaoCloudClient.get(window.CLOUD_CONFIG);if(cloud.database){const response=await cloud.database.from('exercises').select('id,knowledge_point');if(response.error||!Array.isArray(response.data))throw Error('题目知识关联读取失败');exercises=response.data;}
      }else{
        const cloud=window.ZhiliaoCloudClient.get(window.CLOUD_CONFIG);
        const responses=await Promise.all([window.ZhiliaoPracticeData.get(cloud).load(actor.id).then(records=>({data:records.attempts,error:null})),cloud.database.from('exercises').select('id,knowledge_point'),cloud.database.from('diagnoses').select('id,knowledge_points,created_at')]);
        if(responses.some(r=>r.error||!Array.isArray(r.data)))throw Error('练习证据未能完整读取');[attempts,exercises,diagnoses]=responses.map(r=>r.data);
      }
      await store.check(actor);if(token!==epoch)return;const input=window.CodeMentorLearningData.masteryInput(attempts,diagnoses,exercises,window.CodeMentorMastery);const now=Date.now();
      assessment={...knowledge.canonicalMastery(window.CodeMentorMastery.computeAll(input.grouped,input.diagnoses,now)),
        ...window.CodeMentorLearningData.subjectAssessments(input,window.CodeMentorMastery,now)};
      assessmentMessage='需要足够的有效练习，并结合评分与最近表现评估。';
    }catch(_){if(token!==epoch)return;assessment={};assessmentMessage='练习证据暂不可用；学习记录仍独立保存，不补造掌握度。';}
    if(token===epoch)renderTopic();
  }
  async function execute(kind,data){
    if(busy||!snapshot||snapshot.pending.length){message('请先读取记录，或重试待确认操作。',true);return false;}
    const token=epoch,actor={...snapshot.actor};busy=true;controls();
    try{
      const event=model.propose(snapshot.state,kind,data,actor,{id:uid(),now:new Date().toISOString()});await store.commit(event,actor);if(token!==epoch)return false;
      const next=await store.load();if(token!==epoch)return false;snapshot=next;render();message(actor.mode==='account'?'已确认保存到账号私有云空间。':'已保存在当前浏览器。');return true;
    }catch(error){if(token===epoch){window.ZhiliaoStudyReminders?.clear();try{snapshot.pending=store.pending(actor);}catch(_){}message('保存未确认：'+error.message+'。已发生的历史不会被覆盖。',true);}return false;}
    finally{if(token===epoch){busy=false;controls();}}
  }
  function openTopic(courseId,id){if(!snapshot)return;selected={courseId,id};renderTopic();$('studyTopic').hidden=false;$('studyOverview').hidden=true;$('studyTopicTitle').focus();host.scrollIntoView({block:'start',behavior:'smooth'});}
  for(const domain of knowledge.getCatalog().domains)$('studySubject').add(new Option(domain.name,domain.id));
  function filterCourses(){
    for(const row of $('studyCourses').children){
      row.hidden=!!$('studySubject').value&&row.dataset.domain!==$('studySubject').value;
    }
  }
  $('studySubject').onchange=filterCourses;
  function render(){
    if(snapshot)window.ZhiliaoStudyReminders?.update(snapshot);
    window.dispatchEvent(new Event('zhiliao:study-state'));
    if(!snapshot)return;const state=snapshot.state;
    $('studyCourses').replaceChildren(...catalog.courses().map(course=>{
      const row=el('article','study-course-row');row.dataset.courseId=course.id;row.dataset.domain=course.domain;const main=el('div');main.append(el('small','study-eyebrow',course.subject),el('h3','',course.name),el('p','',course.description));
      const progress=model.courseProgress(state,course),side=el('div','study-course-progress');side.append(el('strong','',progress.completed+' / '+progress.total),el('span','',labels[progress.status]+' · 学习完成 '+progress.percent+'%'));const bar=el('progress');bar.max=progress.total;bar.value=progress.completed;bar.setAttribute('aria-label',course.name+'学习完成进度');side.append(bar,el('small','',progress.last_at?'最近学习 '+displayTime(progress.last_at):'尚无学习记录'));
      const button=el('button','',progress.status==='not_started'?'进入课程':'继续学习');button.type='button';button.dataset.openCourse=course.id;button.onclick=()=>openTopic(course.id,course.knowledge_ids.find(id=>state.learning[course.id+'|'+id]?.status!=='completed')||course.knowledge_ids[0]);row.append(main,side,button);return row;
    }));
    filterCourses();
    if(!$('studyPlanCourses').children.length)for(const course of catalog.courses()){const label=el('label'),box=el('input');box.type='checkbox';box.value=course.id;box.name='studyPlanCourse';label.append(box,document.createTextNode(course.name));$('studyPlanCourses').append(label);}
    $('studyPlans').replaceChildren(...Object.values(state.plans).map(plan=>{const item=el('article','study-plan');item.append(el('strong','',plan.title),el('p','',plan.start_date+' — '+plan.end_date+' · '+plan.course_ids.map(id=>catalog.course(id).name).join('、')));const edit=el('button','','调整计划');edit.type='button';edit.onclick=()=>{$('studyPlanId').value=plan.plan_id;$('studyPlanTitle').value=plan.title;$('studyPlanStart').value=plan.start_date;$('studyPlanEnd').value=plan.end_date;host.querySelectorAll('[name=studyPlanCourse]').forEach(box=>box.checked=plan.course_ids.includes(box.value));$('studyPlanTitle').focus();};item.append(edit);return item;}));
    selectOptions($('studyTaskPlan'),Object.values(state.plans).map(p=>[p.plan_id,p.title]));taskCourseOptions();renderTasks();renderReview();
    $('studyWeek').replaceChildren(...model.week(state,Date.now()).map(day=>{const item=el('div','study-day-bar');item.append(el('span','',day.count+' 次'));const bar=el('i');bar.style.height=Math.max(2,Math.min(100,day.count*12))+'px';item.append(bar,el('small','',day.date.slice(5)));return item;}));
    renderHistory($('studyRecent'),state.history.filter(e=>e.kind==='study_status').slice().reverse().slice(0,16));renderTopic();controls();
  }
  function taskCourseOptions(){const plan=snapshot?.state.plans[$('studyTaskPlan').value];selectOptions($('studyTaskCourse'),(plan?.course_ids||[]).map(id=>[id,catalog.course(id).name]));taskKnowledgeOptions();}
  function taskKnowledgeOptions(){const course=catalog.course($('studyTaskCourse').value);selectOptions($('studyTaskKnowledge'),(course?.knowledge_ids||[]).map(id=>[id,knowledge.getNode(id).name]));}
  function taskRow(task){
    const row=el('article','study-task');row.dataset.taskId=task.task_id;const text=el('div');text.append(el('strong','',task.title),el('p','',catalog.course(task.course_id).name+' / '+knowledge.getNode(task.knowledge_id).name),el('small','',task.completed?'已完成 · '+displayTime(task.last_at):'待完成 · '+task.date));
    if(task.review===true)text.prepend(el('small','study-eyebrow','复习任务'));
    const button=el('button','',task.completed?'重新打开':'完成任务');button.type='button';button.dataset.studyWrite='';button.onclick=()=>execute(task.completed?'task_reopened':'task_completed',{task_id:task.task_id});row.append(text,button);
    if(!task.completed){const label=el('label','','调整日期'),date=el('input');date.type='date';date.value=task.date;date.setAttribute('aria-label','调整 '+task.title+' 的日期');const save=el('button','','保存日期');save.type='button';save.dataset.studyWrite='';save.onclick=()=>execute('task_rescheduled',{task_id:task.task_id,date:date.value});label.append(date,save);row.append(label);}
    return row;
  }
  function renderTasks(){if(!snapshot)return;const all=Object.values(snapshot.state.tasks),day=$('studyDay').value||today(),tasks=all.filter(task=>task.date===day);$('studyTasks').replaceChildren(...(tasks.length?tasks.map(taskRow):[el('p','study-footnote','这一天尚无计划任务。')]));$('studyDayProgress').textContent='当前日期任务完成 '+tasks.filter(t=>t.completed).length+' / '+tasks.length+'。完成任务不自动改变知识掌握状态。';$('studyTaskHistory').replaceChildren(...snapshot.state.history.filter(e=>e.kind.startsWith('task_')).slice().reverse().slice(0,40).map(event=>el('p','study-footnote',displayTime(event.occurred_at)+' · '+({task_created:'创建任务',task_completed:'完成任务',task_reopened:'重新打开任务',task_rescheduled:'调整日期'}[event.kind])+' · '+(snapshot.state.tasks[event.data.task_id]?.title||event.data.task_id)+(event.kind==='task_rescheduled'?' → '+event.data.date:'')+(event.conflict?' · 冲突未应用：'+event.conflict:''))));controls();}
  function renderHistory(container,events){container.replaceChildren(...(events.length?events.map(event=>{const item=el('li');item.append(el('time','',displayTime(event.occurred_at)),el('strong','',catalog.course(event.data.course_id).name+' / '+knowledge.getNode(event.data.knowledge_id).name+' · '+labels[event.data.status]),el('p','',event.data.note||'用户主动更新学习状态'));if(event.data.status==='completed')item.append(el('small','',event.data.started_at?'本次开始：'+displayTime(event.data.started_at):'直接标记完成；未补记开始时间'));return item;}):[el('li','study-footnote','还没有学习操作记录。')]));}
  function renderTopic(){
    if(!selected||!snapshot)return;const {courseId,id}=selected,course=catalog.course(courseId),lesson=catalog.lesson(courseId,id);if(!lesson)return;
    $('studyCourseName').textContent=course.name;$('studyTopicTitle').textContent=lesson.name;selectOptions($('studyTopicPicker'),course.knowledge_ids.map(key=>[key,knowledge.getNode(key).name+' · '+labels[snapshot.state.learning[courseId+'|'+key]?.status||'not_started']]));$('studyTopicPicker').value=id;
    const state=snapshot.state.learning[courseId+'|'+id];$('studyLearningState').textContent=labels[state?.status||'not_started'];const evaluated=model.masteryState(assessment[id]);$('studyMasteryState').textContent=evaluated.label;$('studyMasteryHint').textContent=evaluated.score===null?assessmentMessage:'现有练习评估 '+evaluated.score+' / 100；不由学习完成率推导。';
    $('studyContent').replaceChildren(el('p','study-lead',lesson.introduction),...lesson.paragraphs.map(text=>el('p','',text)),el('h3','','动手检查'),el('p','',lesson.task));
    const resources=[];for(const link of document.querySelectorAll('[data-guide="'+course.language+'"] ul a')){const url=new URL(link.href);if(url.protocol==='https:'){const item=el('li'),anchor=el('a','',link.textContent);anchor.href=url.href;anchor.target='_blank';anchor.rel='noopener noreferrer';item.append(anchor);resources.push(item);}}if(!resources.length)resources.push(el('li','study-footnote','本节提供概念介绍和动手检查，暂无外部资料。'));
    $('studyResources').replaceChildren(...resources);
    $('studyRelations').replaceChildren(...[...lesson.prerequisites.map(key=>['前置',key]),...lesson.related.map(key=>['关联',key])].map(([kind,key])=>{const node=knowledge.getNode(key),item=el('p','study-footnote',kind+' · '+node.name);const target=catalog.courses().find(c=>c.knowledge_ids.includes(key));if(target){const button=el('button','','查看学习内容');button.type='button';button.onclick=()=>openTopic(target.id,key);item.append(button);}else item.append(document.createTextNode('（当前课程尚未收录，保留知识关联）'));return item;}));if(!$('studyRelations').children.length)$('studyRelations').append(el('p','study-footnote','现有目录未列出强制前置；可以从当前内容开始。'));
    $('studyNote').value=drafts.get(courseId+'|'+id)||'';$('studyRelatedTasks').replaceChildren(...Object.values(snapshot.state.tasks).filter(task=>task.course_id===courseId&&task.knowledge_id===id).map(taskRow));if(!$('studyRelatedTasks').children.length)$('studyRelatedTasks').append(el('p','study-footnote','尚未给这个知识点安排任务，可返回计划区添加。'));
    renderHistory($('studyTopicHistory'),snapshot.state.history.filter(e=>e.kind==='study_status'&&e.data.course_id===courseId&&e.data.knowledge_id===id).slice().reverse());controls();
  }
  $('studyPlanForm').onsubmit=async event=>{event.preventDefault();const id=$('studyPlanId').value;const saved=await execute(id?'plan_updated':'plan_created',{plan_id:id||uid(),title:$('studyPlanTitle').value.trim(),course_ids:Array.from(host.querySelectorAll('[name=studyPlanCourse]:checked')).map(b=>b.value),start_date:$('studyPlanStart').value,end_date:$('studyPlanEnd').value});if(saved){$('studyPlanId').value='';$('studyPlanTitle').value='';}};
  $('studyPlanCancel').onclick=resetForms;$('studyTaskPlan').onchange=taskCourseOptions;$('studyTaskCourse').onchange=taskKnowledgeOptions;
  const reviewFlag=el('input'),reviewLabel=el('label','study-actions');
  reviewFlag.type='checkbox';reviewFlag.id='studyReviewTask';reviewFlag.style.width='auto';
  reviewLabel.append(reviewFlag,document.createTextNode('复习任务 · 在个人空间对比完成前后的练习'));
  $('studyTaskForm').querySelector('button[type=submit]').before(reviewLabel);
  $('studyTaskForm').onsubmit=async event=>{
    event.preventDefault();
    const task={task_id:uid(),plan_id:$('studyTaskPlan').value,course_id:$('studyTaskCourse').value,
      knowledge_id:$('studyTaskKnowledge').value,title:$('studyTaskTitle').value.trim(),date:$('studyTaskDate').value};
    if(reviewFlag.checked)task.review=true;
    if(await execute('task_created',task)){
      taskEdited=false;$('studyTaskTitle').value='';reviewFlag.checked=false;
    }
  };
  $('studyDay').value=today();$('studyDay').onchange=renderTasks;$('studyReload').onclick=refresh;
  $('studyRetry').onclick=async()=>{if(!snapshot||busy)return;const token=epoch;busy=true;controls();try{const next=await store.retry(snapshot.actor);if(token!==epoch)return;snapshot=next;render();message('待确认操作已核对完成。');}catch(error){if(token===epoch)message('重试未完成：'+error.message,true);}finally{if(token===epoch){busy=false;controls();}}};
  $('studyBack').onclick=()=>{$('studyTopic').hidden=true;$('studyOverview').hidden=false;host.scrollIntoView({block:'start'});};$('studyTopicPicker').onchange=()=>openTopic(selected.courseId,$('studyTopicPicker').value);$('studyNote').oninput=()=>{if(selected)drafts.set(selected.courseId+'|'+selected.id,$('studyNote').value)};
  for(const [button,status] of [['studyStart','in_progress'],['studyComplete','completed'],['studyReset','not_started']])$(button).onclick=async()=>{if(!selected)return;const key=selected.courseId+'|'+selected.id;if(await execute('study_status',{course_id:selected.courseId,knowledge_id:selected.id,status,note:$('studyNote').value.trim()})){drafts.delete(key);$('studyNote').value='';}};
  function scheduleRefresh(){clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>{if(busy)scheduleRefresh();else refresh();},70);}
  function invalidateAccount(){++epoch;busy=false;clearPrivateView();$('studyScope').textContent='正在确认当前账号…';scheduleRefresh();}
  window.addEventListener('checklist-account-change',invalidateAccount);
  window.addEventListener('storage',event=>{if(!event.key||event.key.startsWith('workbuddy-cloud.session.'))invalidateAccount();else if(event.key.startsWith(window.ZhiliaoLearningStore.prefix))scheduleRefresh();});
  window.addEventListener('zhiliao:mastery',()=>{if(snapshot)readAssessment(epoch)});
  let taskEdited=false;
  $('studyTaskForm').addEventListener('input',()=>{taskEdited=true;});
  $('studyTaskForm').addEventListener('reset',()=>{taskEdited=false;});
  const review=el('section','study-plan');
  review.dataset.portalFocus='dashboard';
  review.hidden=true;review.tabIndex=-1;review.setAttribute('aria-label','安排复习');
  host.querySelector('.study-planning').before(review);
  let reviewId=null;
  function closeReview(){reviewId=null;review.hidden=true;review.replaceChildren();}
  function prepareReview(id,owner){
    closeReview();
    if(!snapshot||(owner===null?snapshot.actor.mode!=='guest':snapshot.actor.mode!=='account'||snapshot.actor.id!==owner)){
      message('请重新读取学习记录，确认账号后再从成长报告安排复习。',true);
      $('studyReload').focus();return;
    }
    if(!catalog.courses().some(c=>c.knowledge_ids.includes(id)))return;
    selected=null;$('studyTopic').hidden=true;$('studyOverview').hidden=false;
    reviewId=id;renderReview();review.focus();review.scrollIntoView({block:'center'});
  }
  function renderReview(){
    if(!reviewId||!snapshot)return;
    const id=reviewId,name=knowledge.getNode(id).name,day=today(),state=snapshot.state;
    const courses=catalog.courses().filter(c=>c.knowledge_ids.includes(id));
    const actions=el('div','study-actions'),hint=el('p','study-footnote');
    hint.setAttribute('role','status');
    review.hidden=false;review.replaceChildren(el('h3','','安排复习 · '+name),hint,actions);
    function button(label,click){
      const b=el('button','',label);b.type='button';b.onclick=click;actions.append(b);
    }
    const pending=Object.values(state.tasks).filter(t=>!t.completed&&t.knowledge_id===id);
    for(const date of new Set(pending.map(t=>t.date))){
      button('查看待办 · '+date,()=>{$('studyDay').value=date;renderTasks();$('studyDay').focus();});
    }
    let choices=0;
    for(const plan of Object.values(state.plans)){
      if(plan.end_date<day)continue;
      for(const course of courses){
        if(!plan.course_ids.includes(course.id))continue;
        choices++;
        const date=plan.start_date>day?plan.start_date:day;
        button('预填 · '+plan.title+' / '+course.name+' · '+date,()=>{
          if(busy||snapshot.pending.length){hint.textContent='请等待读取完成或先重试待确认操作。';return;}
          if($('studyTaskTitle').value||taskEdited){
            hint.textContent='已有任务草稿，请先保存，或确认替换。';
            if(!window.confirm('用此次复习替换尚未保存的任务草稿？')){
            host.querySelector('.study-task-create').open=true;$('studyTaskTitle').focus();return;
            }
          }
          $('studyTaskPlan').value=plan.plan_id;taskCourseOptions();
          $('studyTaskCourse').value=course.id;taskKnowledgeOptions();
          $('studyTaskKnowledge').value=id;$('studyTaskDate').value=date;
          reviewFlag.checked=true;
          $('studyTaskTitle').value='复习「'+name+'」，用自己的话解释并举例';
          host.querySelector('.study-task-create').open=true;
          closeReview();$('studyTaskTitle').focus();
        });
      }
    }
    hint.textContent=(pending.length?'已有 '+pending.length+' 条待办，可先查看。':'')+
      (choices?'选择计划预填任务，核对日期后点击“添加任务”保存。':'请先创建或调整计划，包含以下课程之一并将结束日期设为今天或之后。'+courses.map(c=>c.name).join('、'));
    button('前往学习计划',()=>$('studyPlanTitle').focus());
    button('取消安排',()=>{closeReview();$('studyDay').focus();});
  }
  window.ZhiliaoLearningWorkspace={refresh,prepareReview,
    showDay(day){
      if(!snapshot||!model.validDate(day))return;
      selected=null;$('studyTopic').hidden=true;$('studyOverview').hidden=false;
      $('studyDay').value=day;renderTasks();$('studyDay').focus();$('studyDay').scrollIntoView({block:'center'});
    },
    topicStatus:(course,id)=>snapshot ? labels[snapshot.state.learning[course+'|'+id]?.status||'not_started'] : null,
    visitTopic(id){
      const course=catalog.courses().find(c=>c.knowledge_ids.includes(id));
      if(!course||!snapshot)return;
      openTopic(course.id,id);
    },getConfirmedEvents:()=>snapshot?JSON.parse(JSON.stringify(snapshot.events)):[],getActor:()=>snapshot?{...snapshot.actor}:null};
  function revealLegacy(){if(location.hash==='#learning-path'||location.hash==='#learningLegacy')legacy.open=true;}
  window.addEventListener('hashchange',revealLegacy);revealLegacy();
  resetForms();controls();refresh();
})();
