/* A presentation-only view of the existing fifth-floor projections. */
(()=>{
  'use strict';
  function el(tag,cls,text){
    const n=document.createElement(tag);n.className=cls;
    if(text!=null)n.textContent=text;
    return n;
  }
  function trends(model){
    const panel=el('section','archive-trend'),head=el('div','archive-heading');
    const tools=el('div','archive-filters'),metric=el('select',''),month=el('b','');
    const prev=el('button','','‹'),next=el('button','','›'),body=el('div','trend-body');
    metric.setAttribute('aria-label','趋势指标');
    for(const [key,name] of Object.entries({learning:'学习状态更新',practice:'作答次数',books:'活跃阅读'}))
      metric.add(new Option(name,key));
    let offset=0,data,done;
    prev.type=next.type='button';
    prev.setAttribute('aria-label','上个月');next.setAttribute('aria-label','下个月');
    tools.append(metric,prev,month,next);head.append(el('h3','','学习趋势'),tools);panel.append(head,body);
    function draw(){
      const key=metric.value,now=new Date(),series=model.monthSeries(data[key],offset,now);
      const first=new Date(now.getFullYear(),now.getMonth()+offset,1);
      month.textContent=first.getFullYear()+' / '+String(first.getMonth()+1).padStart(2,'0');
      next.disabled=offset===0;
      body.replaceChildren();
      if(!series){body.append(el('small','',done.has(key)?'此项记录暂不可用，请查看档案明细。':'读取中…'));return;}
      const {days,skip,active,peak,total}=series;
      const fmt=n=>key==='books'?(n>0&&n<60000?'不足 1 分钟':Math.floor(n/60000)+' 分钟'):n+' 次';
      const chart=el('div','trend-chart'),grid=el('div','trend-grid'),readout=el('small','');
      readout.setAttribute('aria-live','polite');
      chart.append(el('strong','',active+' 个活跃日 · '+fmt(total)));
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 420 140');svg.setAttribute('aria-hidden','true');
      function shape(tag,attrs){
        const node=document.createElementNS(svg.namespaceURI,tag);
        for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
        svg.append(node);return node;
      }
      for(const y of [12,62,112])shape('line',{x1:10,x2:410,y1:y,y2:y,stroke:'#889a8840'});
      const dots=[],cells=[];
      for(const name of '一二三四五六日')grid.append(el('span','',name));
      days.forEach(({key:date,value},i)=>{
        const x=10+400*i/(days.length-1),y=112-100*value/(peak||1);
        if([0,7,14,21,days.length-1].includes(i))
          shape('text',{x,y:135,'text-anchor':'middle',fill:'currentColor','font-size':12}).textContent=i+1;
        const cell=el('button','',i+1);cell.type='button';
        if(!i)cell.style.gridColumnStart=skip+1;
        grid.append(cell);
        if(value===null){cell.disabled=true;return;}
        cell.dataset.level=value?Math.ceil(value/peak*4):0;
        cell.title=date+' · '+fmt(value);cell.setAttribute('aria-label',cell.title);
        cells.push(cell);dots.push([x,y]);
      });
      shape('polyline',{points:dots.join(' '),stroke:'currentColor','stroke-width':2,fill:'none'});
      const marker=shape('circle',{r:5,fill:'#b5843e'});
      cells.forEach((cell,i)=>{
        const [cx,cy]=dots[i];
        shape('circle',{cx,cy,r:2.2,fill:'currentColor'});
        function select(){
          cells.forEach(c=>c.setAttribute('aria-pressed',String(c===cell)));
          marker.setAttribute('cx',cx);marker.setAttribute('cy',cy);readout.textContent=cell.title;
        }
        cell.onclick=cell.onfocus=select;
        if(i===cells.length-1)select();
      });
      chart.append(svg,readout,el('small','',peak?'颜色越深，当日活动量越高。选择日期查看数值。':'本月暂无此类活动。'));
      body.append(chart,grid);
    }
    prev.onclick=()=>{offset--;draw()};next.onclick=()=>{if(offset<0)offset++;draw()};metric.onchange=draw;
    return {panel,update(s,d){data=s;done=d;draw()}};
  }
  function mount(box,model,valid,context){
    const root=el('div','archive-visual'),charts=el('div','archive-ratios'),courses=el('div','archive-courses');
    const journal=el('section','archive-journal'),top=el('div','archive-heading');
    const filters=el('div','archive-filters'),day=el('input',''),type=el('select',''),reset=el('button','','全部日期');
    const stream=el('div','archive-stream'),more=el('button','archive-more','查看更多'),hint=el('small','');
    const names={learning:'学习',practice:'练习',books:'阅读',notes:'笔记'};
    day.type='date';day.setAttribute('aria-label','筛选成长日期');
    type.setAttribute('aria-label','筛选活动类型');type.add(new Option('全部活动',''));
    for(const [k,label] of Object.entries(names))type.add(new Option(label,k));
    more.type=reset.type='button';filters.append(type,day,reset);
    top.append(el('h3','','成长时间轴'),filters);journal.append(top,hint,stream,more);
    const trend=trends(model);const brain=window.ZhiliaoBrain(model,context,valid);root.append(charts,courses,trend.panel,brain.panel,journal);box.append(root,el('h3','archive-detail-title','档案明细'));
    let events=[],limit=8,loading=true,missing=[];
    function draw(){
      const visible=events.filter(e=>(!type.value||e.key===type.value)&&(!day.value||day.value===e.day));
      const unavailable=missing.filter(k=>!type.value||type.value===k).map(k=>names[k]);
      hint.textContent=loading?'正在汇总…':(unavailable.length?unavailable.join('、')+' 暂不可用。':'')+'按本机时间排列，同一笔记只显示最近版本。';
      stream.replaceChildren();reset.disabled=!day.value;
      if(!visible.length&&!loading)stream.append(el('p','',unavailable.length?'当前可读取的记录中没有匹配活动。':'所选范围内暂无活动。'));
      let last;
      for(const e of visible.slice(0,limit)){
        if(last!==e.day){last=e.day;stream.append(el('h4','',e.day.replaceAll('-',' / ')));}
        const row=el('div','archive-event '+e.key);
        const time=el('time','',new Date(e.at).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false}));
        time.dateTime=new Date(e.at).toISOString();
        const body=el('div','');body.append(el('b','',e.label),el('span','',e.detail));
        if(e.link&&window.parent!==window&&window.parent.ZhiliaoPortal?.openReadingNote){
          const jump=el('button','','返回原文 ↗');jump.type='button';
          jump.onclick=async()=>{
            if(!valid())return;
            jump.disabled=true;
            try{await window.parent.ZhiliaoPortal.openReadingNote(e.link.book,e.link.event)}
            catch(_){jump.textContent='重试打开原文'}
            finally{jump.disabled=false}
          };
          body.append(jump);
        }
        row.append(time,body);stream.append(row);
      }
      more.hidden=visible.length<=limit;
    }
    type.onchange=day.onchange=()=>{limit=8;draw()};
    reset.onclick=()=>{day.value='';day.onchange()};
    more.onclick=()=>{limit+=12;draw()};
    return {dispose:brain.dispose,locate:brain.locate,update(data,done){
      trend.update(data,done);
      if(done.size===5)brain.update(data);
      charts.replaceChildren();
      for(const m of model.ratios(data)){
        const fig=el('figure','ratio-'+m.source),ring=el('div','archive-ring',m.percent==null?'—':m.percent+'%');
        const caption=el('figcaption','',m.label);
        const detail=!done.has(m.source)?'读取中…':!data[m.source]?'暂不可用':m.percent==null?m.empty:m.n+' / '+m.d+' · '+m.unit;
        ring.style.setProperty('--ratio',(m.percent??0)+'%');
        if(m.percent==null)ring.classList.add('unknown');
        fig.append(ring,caption,el('small','',detail));charts.append(fig);
      }
      courses.replaceChildren();
      if(data.learning?.courses.length){
        courses.append(el('h3','','分课程进度'),el('small','','总进度按已开始课程的目录项计算，同一知识点在不同课程中分别计入。'));
        for(const c of data.learning.courses){
          const row=el('div','course-meter'),bar=el('progress','');
          bar.max=c.total;bar.value=c.completed;bar.setAttribute('aria-label',c.name+'完成进度');
          row.append(el('span','',c.name),bar,el('b','',c.percent+'% · '+c.completed+'/'+c.total));courses.append(row);
        }
      }
      loading=done.size<5;missing=Object.keys(names).filter(k=>done.has(k)&&!data[k]);
      events=Object.values(data).flatMap(v=>v.activity||[]).sort((a,b)=>b.at-a.at);
      draw();
    }};
  }
  window.ZhiliaoArchiveVisuals={mount};
})();
