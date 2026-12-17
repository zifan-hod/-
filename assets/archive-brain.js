/* The previous snapshot contains only IDs, scoped to this workspace session. */
(()=>{
  let previous=null;
  window.ZhiliaoBrain=function(model,{owner,openMemory},valid){
    if(previous?.owner!==owner)previous=null;
    const el=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n};
    const panel=el('section'),header=el('div'),filter=el('select'),layout=el('div'),map=el('div'),info=el('div');
    panel.className='knowledge-brain';header.className='archive-heading archive-filters';
    filter.setAttribute('aria-label','知识领域');filter.add(new Option('全部领域',''));
    for(const d of model.domains)filter.add(new Option(d.name,d.id));
    header.append(el('h3','知识记忆'),filter);
    layout.className='memory-layout';map.className='memory-space';info.setAttribute('aria-live','polite');
    const stats=el('small','正在核对学习和阅读记录…'),details=el('aside'),tools=el('div'),range=el('input'),dates=el('div');
    tools.className='memory-tools';dates.className='memory-tools';
    layout.append(map,details);panel.append(header,stats,layout,tools,dates,range);
    let scene,locate,cleanup=()=>{};
    function update(data){
      if(scene||!valid())return;
      const nodes=model.brain(data),byId=new Map(nodes.map(n=>[n.id,n])),buttons=[];
      const events=Object.values(data).flatMap(s=>s?.memories||[]).filter(e=>e.owner_id===owner).sort((a,b)=>a.created_at-b.created_at||a.memory_id.localeCompare(b.memory_id));
      const linked=events.filter(e=>e.knowledge_id);
      const missing=['learning','practice',...(owner?['notes','books']:[])].filter(k=>!data[k]);
      let fresh=new Set(previous?linked.filter(e=>!previous.ids.has(e.memory_id)).map(e=>e.memory_id):[]);
      if(!missing.length)previous={owner,ids:new Set(linked.map(e=>e.memory_id))};
      const picker=el('div'),choice=el('select'),prev=el('button','‹'),next=el('button','›');
      picker.className='brain-picker';choice.setAttribute('aria-label','按名称选择知识点');
      prev.setAttribute('aria-label','上一个知识点');next.setAttribute('aria-label','下一个知识点');
      picker.append(prev,choice,next);details.append(picker,info);
      const period=el('select'),from=el('input'),to=el('input'),reset=el('button','恢复全景'),focus=el('button','聚焦'),reduce=el('input'),label=el('label','减少动画');
      period.setAttribute('aria-label','记忆范围');
      for(const v of [0,7,30,90,-1])period.add(new Option(v<0?'自定义':v?'近 '+v+' 天':'全部时间',v));
      from.type=to.type='date';from.setAttribute('aria-label','起始日');to.setAttribute('aria-label','截止日');
      reduce.type='checkbox';reduce.checked=matchMedia('(prefers-reduced-motion: reduce)').matches;label.prepend(reduce);
      range.type='range';range.setAttribute('aria-label','按发生顺序回放记忆');range.className='memory-range';
      const stamp=el('span'),guide=el('small','拖动旋转 · 滚轮或双指缩放 · 双击聚焦　薄荷绿为学习，金色为作答，浅蓝为阅读。微光底点代表知识目录。');
      tools.append(period,focus,reset,label,stamp);dates.append(from,to);panel.append(guide);
      const enter=el('button','进入记忆空间'),dialog=el('dialog'),play=el('button','播放成长'),speed=el('select');
      const single=el('input'),scope=el('label','只看所选知识点'),cursor=el('small');
      enter.className='memory-enter';header.append(enter);dialog.className='memory-theatre';
      dialog.setAttribute('aria-label','我的知识记忆');panel.append(dialog);
      speed.setAttribute('aria-label','回放速度');
      for(const rate of [1,2,4])speed.add(new Option(rate+'×',rate));
      single.type='checkbox';scope.prepend(single);play.className='memory-play';
      tools.insertBefore(play,stamp);tools.insertBefore(speed,stamp);tools.insertBefore(scope,stamp);
      cursor.className='memory-cursor';range.after(cursor);
      let timer=null,tracks=[],focusId=null;
      function pause(){
        clearTimeout(timer);timer=null;
        play.textContent=Number(range.value)>0&&Number(range.value)<filtered.length?'继续回放':'播放成长';
      }
      function schedule(){
        timer=setTimeout(()=>{
          if(!valid()||document.hidden||!panel.isConnected||!timer)return pause();
          const index=Number(range.value),event=filtered[index];
          if(!event)return pause();
          range.value=index+1;fresh=new Set([event.memory_id]);limit=6;
          selected=focusId||event.knowledge_ids.find(k=>domain.has(k));
          replay(event);
          if(index+1>=filtered.length)pause();else schedule();
        },1400/Number(speed.value));
      }
      play.onclick=()=>{
        if(timer!==null)return pause();
        if(!filtered.length)return;
        if(Number(range.value)>=filtered.length){range.value=0;replay()}
        if(!focusId)scene.focus();
        play.textContent='暂停';schedule();
      };
      speed.onchange=()=>{if(timer!==null){clearTimeout(timer);schedule()}};
      function immersive(on){
        if(dialog.open===on)return;
        pause();
        if(on){
          tracks=[...panel.children].filter(n=>n!==dialog);
          panel.style.minHeight=panel.offsetHeight+'px';
          dialog.append(...tracks);dialog.showModal();
        }else{
          dialog.close();panel.prepend(...tracks);panel.style.minHeight='';tracks=[];
        }
        if(parent!==window)parent.ZhiliaoPortal?.memoryMode?.(on);
        enter.textContent=on?'退出空间':'进入记忆空间';
        enter.focus({preventScroll:true});
      }
      const leave=()=>{pause();immersive(false)};
      window.addEventListener('pagehide',leave);
      enter.onclick=()=>immersive(!dialog.open);
      dialog.oncancel=e=>{e.preventDefault();leave()};
      const background=()=>{if(document.hidden)pause()};
      const observer=new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)pause()});
      observer.observe(map);
      window.addEventListener('zhiliao:leave-memory',leave);
      document.addEventListener('visibilitychange',background);
      cleanup=()=>{
        observer.disconnect();window.removeEventListener('pagehide',leave);window.removeEventListener('zhiliao:leave-memory',leave);
        document.removeEventListener('visibilitychange',background);leave();
      };
      const highlight=el('select'),reviewHint=el('small');
      const outcomes=window.ZhiliaoReviewOutcomes?.build(data);
      const outcomeById=new Map(outcomes?.rows.map(row=>[row.id,row]));
      const outcomeModes={scheduled:'已安排未完成',waiting:'等待检验',improved:'正确率上升',reinforce:'仍需巩固',insufficient:'样本不足'};
      highlight.setAttribute('aria-label','记忆重点');
      for(const [id,name] of Object.entries({none:'不突出重点',pending:'待复习',repeat:'反复判错',pre:'先修知识',recent:'最近七天',assessed:'已有评估'}))
        highlight.add(new Option(name,id));
      const extras=el('details'),summary=el('summary','显示选项'),settings=el('div');
      extras.className='memory-options';settings.className='memory-tools';
      settings.append(focus,reset,label,scope);extras.append(summary,settings,guide);
      tools.insertBefore(highlight,stamp);tools.after(extras);
      stats.className='memory-summary';
      const counts=el('details'),caption=el('summary','记录明细');
      counts.className='memory-counts';stats.before(counts);counts.append(caption,stats);
      guide.className='memory-guide';
      details.className='memory-inspector';
      const quick=el('small');quick.className='memory-quick';counts.before(quick);
      range.before(reviewHint);reviewHint.hidden=true;
      for(const [value,label] of Object.entries(outcomeModes))highlight.add(new Option(label,value));
      let signals=new Map();
      const date=t=>new Date(t).toLocaleString('zh-CN',{hour12:false});
      const day=t=>{const d=new Date(t);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
      from.max=to.max=to.value=day(Date.now());from.value=day(linked[0]?.created_at||Date.now());
      let active=[],domain,filtered=[],shown=[],selected,limit=6;
      function inspect(id,m){
        pause();
        if(focusId&&id!==focusId){selected=id;refresh();return}
        select(id,m);
      }
      function select(id,m){
        const n=byId.get(id);if(!n||!domain.has(id))return;
        if(selected!==id)limit=6;
        selected=id;choice.value=id;prev.disabled=choice.selectedIndex===0;next.disabled=choice.selectedIndex===active.length-1;
        for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.topic===id));
        scene.select(id,m);
        const history=shown.filter(e=>e.knowledge_ids.includes(id));
        const historical=period.value!=='0'||shown.length!==filtered.length;
        info.replaceChildren(el('small',model.domains.find(d=>d.id===n.domain)?.name+' · '+history.length+' 段记忆'));
        if(!historical)info.append(el('strong',(n.studyLabel==='暂无学习记录'&&history.length?'暂无课程学习记录':n.studyLabel)+' · '+n.level));
        else info.append(el('small','回放仅展示当时的学习事件'));
        if(!historical&&Object.hasOwn(outcomeModes,highlight.value)){
          if(outcomes?.scheduled.has(id))info.append(el('small','有尚未完成的复习任务'));
          const row=outcomeById.get(id);
          if(row)info.append(el('small','最近一次复习完成于 '+date(row.at)+' · '+row.label));
        }
        const evidence=signals.get(id);
        if(evidence?.wrong){
          info.append(el('small',evidence.label+' · 当前范围内关联判错 '+evidence.wrong+' 次 · 已确认复习 '+evidence.reviews+' 次'));
          if(evidence.target){
            const retry=el('button','查看待复习题');retry.type='button';
            retry.onclick=()=>{if(valid()){leave();openMemory(evidence.target)}};
            info.append(retry);
          }
        }
        if(m){
          info.append(el('p',m.memory_type+' · '+date(m.created_at)),el('small',m.knowledge_ids.map(k=>byId.get(k).name).join(' / ')+(m.result?' · '+m.result:'')));
          const link=el('button',m.book?'返回原文':m.exercise_id?'查看练习':'查看课程');
          link.onclick=async()=>{
            if(!valid())return;
            leave();
            try{
              if(m.book)await window.parent.ZhiliaoPortal.openReadingNote(m.book,m.source_id);
              else openMemory(m);
            }catch{link.textContent='打开失败，请重试'}
          };
          info.append(link);
          if(m.exercise_id&&m.result==='判错'){
            const wrong=el('button','查看错题库');wrong.onclick=()=>{if(valid()){leave();window.parent.ZhiliaoPortal?.navigate(2,'bank')}};info.append(wrong);
          }
        }else info.append(el('p',n.description));
        const seen=focusId?new Set([focusId]):new Set(shown.flatMap(e=>e.knowledge_ids));
        const connections=ZhiliaoMemory.edges.filter(([a,b])=>(a===id||b===id)&&seen.has(a)&&seen.has(b));
        for(const [a,b,type] of connections){
          const other=id===a?b:a;
          if(!domain.has(other))continue;
          const jump=el('button',(type==='关联'?'关联':id===a?'后续':'先修')+' · '+byId.get(other).name);
          jump.onclick=()=>inspect(other);info.append(jump);
        }
        if(!history.length&&historical)info.append(el('small','当前范围暂无可追溯记忆'));
        for(const e of history.slice(0,limit)){
          const button=el('button',date(e.created_at)+' · '+e.memory_type+(e.result?' · '+e.result:''));
          button.className='memory-entry';button.onclick=()=>inspect(id,e);info.append(button);
        }
        if(history.length>limit){const more=el('button','更多记录');more.onclick=()=>{limit+=12;select(id,m)};info.append(more)}
      }
      scene=window.ZhiliaoMemoryScene(map,nodes,buttons,inspect,reduce);
      nodes.forEach(n=>{
        const b=el('button');b.dataset.topic=n.id;b.setAttribute('aria-label',n.name);b.tabIndex=-1;
        b.onclick=()=>inspect(n.id);map.append(b);buttons.push(b);
      });
      choice.onchange=()=>inspect(choice.value);prev.onclick=()=>inspect(active[choice.selectedIndex-1]?.id);next.onclick=()=>inspect(active[choice.selectedIndex+1]?.id);
      focus.onclick=()=>scene.focus(selected);reset.onclick=()=>scene.focus();reduce.onchange=scene.draw;
      function replay(event){
        shown=filtered.slice(0,Number(range.value));
        const historical=period.value!=='0'||shown.length!==filtered.length;
        buttons.forEach((b,i)=>{b.className=!historical&&nodes[i].studied?'studied':''});
        const summary=window.ZhiliaoReviewEvidence.summarize(shown);
        signals=summary.topics;
        const marked=new Set(),mode=highlight.value;
        const cutoffDay=new Date(shown.at(-1)?.created_at||Date.now());
        if(shown.length===filtered.length)cutoffDay.setTime(period.value==='-1'&&to.value?Date.parse(to.value+'T12:00:00'):Date.now());
        cutoffDay.setHours(0,0,0,0);cutoffDay.setDate(cutoffDay.getDate()-6);
        if(mode==='recent')for(const e of shown){
          if(e.created_at>=cutoffDay.getTime())for(const key of e.knowledge_ids)if(domain.has(key))marked.add(key);
        }
        for(const n of active){
          const signal=signals.get(n.id);
          if(!historical&&Object.hasOwn(outcomeModes,mode)&&
            (mode==='scheduled'?outcomes?.scheduled.has(n.id):outcomeById.get(n.id)?.state===mode))marked.add(n.id);
          if((mode==='pending'&&signal?.pending)||(mode==='repeat'&&signal?.repeat)||
             (mode==='pre'&&summary.shared.has(n.id))||
             (mode==='assessed'&&!historical&&['consolidate','developing','proficient'].includes(n.state)))marked.add(n.id);
        }
        const outcomeMode=Object.hasOwn(outcomeModes,mode);
        const unavailable=(outcomeMode&&(historical||!outcomes||(mode!=='scheduled'&&!data.practice)))||
          (mode==='assessed'&&(historical||!data.assessment))||
          (['pending','repeat','pre'].includes(mode)&&!data.practice);
        reviewHint.hidden=mode==='none';
        reviewHint.textContent=mode==='none'?'':unavailable?(historical&&mode==='assessed'?'历史回放不展示当前评估。':'此项来源不可用。'):
          '铜色标记 '+marked.size+' 个知识点 · '+(mode==='pre'?'待复习主题的直接先修，不代表该知识点有错误。':mode==='recent'?'以当前回放时间为截止日。':'仅突出显示，不改变记忆总数。');
        if(outcomeMode&&historical)reviewHint.textContent='请切回全部时间并回到最新位置，查看当前复习情况。';
        else if(outcomeMode&&!unavailable)reviewHint.textContent='铜色标记 '+marked.size+' 个知识点 · 按全部已读取任务统计，练习对比取最近一次有效完成。';
        scene.mark(unavailable?new Set():marked);
        scene.set(shown,focusId?new Set([focusId]):domain,fresh,timer===null?1200:1150/Number(speed.value));fresh=new Set();
        const fields=new Set(shown.flatMap(e=>e.knowledge_ids.filter(k=>focusId?k===focusId:domain.has(k)).map(k=>byId.get(k).domain)));
        quick.textContent=(shown.length?shown.length+' 段记忆 · '+fields.size+' 个领域':'暂无关联记忆')+
          (missing.length?' · 部分来源不可用':'')+(!historical&&!focusId&&!data.assessment?' · 评估来源不完整':'');
        stamp.textContent=shown.length+' / '+filtered.length+' 段';
        const cutoff=shown.length?' · 最近 '+date(shown.at(-1).created_at):' · 尚无关联记忆';
        stats.textContent=shown.length+' 个粒子 · '+fields.size+' 个领域'+cutoff+(missing.length?' · 部分来源不可用':'')+(shown.length>2400?' · 画布展示最近 2400 个':'');
        if(!historical&&!focusId)stats.textContent+=' · '+(data.learning?'已学 '+active.filter(n=>n.studied).length+' / '+active.length:'学习记录不可用')+' · '+(data.assessment?'已评估 '+active.filter(n=>!['empty','unknown','studied'].includes(n.state)).length+' / '+active.length:'评估来源不完整')+' · '+(events.length-linked.length)+' 条待关联（全部）';
        const latest=shown.at(-1);
        cursor.textContent=latest?date(latest.created_at)+'　'+latest.memory_type+' · '+byId.get(focusId||latest.knowledge_ids.find(k=>domain.has(k))).name:filtered.length?'起点 · 尚未回放':'当前范围暂无可回放记忆';
        range.setAttribute('aria-valuetext',stamp.textContent+' '+cursor.textContent);
        select(selected,event);
        if(event)details.scrollTop=0;
      }
      function refresh(){
        pause();limit=6;
        active=nodes.filter(n=>!filter.value||n.domain===filter.value);domain=new Set(active.map(n=>n.id));
        choice.replaceChildren(...active.map(n=>new Option(n.name,n.id)));
        buttons.forEach((b,i)=>b.disabled=!domain.has(nodes[i].id));
        const days=Number(period.value),today=new Date();dates.hidden=days!==-1;
        const begin=days<0?Date.parse(from.value+'T00:00:00'):days?new Date(today.getFullYear(),today.getMonth(),today.getDate()-days+1).getTime():0;
        const end=days<0?Date.parse(to.value+'T23:59:59.999'):Date.now();
        filtered=(!dates.hidden&&to.value>to.max)?[]:ZhiliaoMemory.windowed(linked,begin,end,domain);
        if(!domain.has(selected))selected=(days===0&&active.find(n=>n.studied)||active[0]).id;
        focusId=single.checked?selected:null;
        if(focusId)filtered=filtered.filter(e=>e.knowledge_ids.includes(focusId));
        play.disabled=!filtered.length;play.textContent='播放成长';
        range.min=0;range.max=filtered.length;range.value=filtered.length;range.disabled=!filtered.length;
        if(focusId)scene.focus(focusId);
        replay();
        if(!(begin<=end)||!dates.hidden&&to.value>to.max)quick.textContent=stats.textContent='请选择有效的起止日期。';
      }
      highlight.onchange=()=>{pause();replay()};
      locate=(id,first,last)=>{
        if(!valid()||!byId.has(id))return;
        pause();single.checked=false;filter.value='';selected=id;
        period.value=first?'-1':'0';
        if(first){from.value=first;to.value=last;to.max=last}
        highlight.value='pending';refresh();scene.focus(id);
        panel.scrollIntoView({block:'center',behavior:reduce.checked?'instant':'smooth'});
        choice.focus({preventScroll:true});
      };
      filter.onchange=()=>{selected=null;refresh()};
      single.onchange=()=>{if(!single.checked)scene.focus();refresh()};
      period.onchange=from.onchange=to.onchange=refresh;
      range.oninput=()=>{pause();replay()};refresh();
      for(const b of panel.querySelectorAll('button'))b.type='button';
    }
    return {panel,update,locate:(...args)=>locate?.(...args),dispose:()=>{cleanup();scene?.dispose()}};
  };
})();
