'use strict';
window.mountReadingHistory=function({account,books,notes,open}){

  const model=window.ZhiliaoReadingHistory,$=id=>document.getElementById(id);
  const dialog=$('readingHistory'),message=$('historyMessage'),body=$('historyBody');
  let store,session=null,update,timer,version=0,visible=true;
  function el(tag,text){const item=document.createElement(tag);item.textContent=text;return item;}
  function duration(ms){
    if(!ms)return '0 分钟';
    if(ms<1000)return '不足 1 秒';
    if(ms<60000)return Math.floor(ms/1000)+' 秒';
    return (ms>=3600000?Math.floor(ms/3600000)+' 小时 ':'')+Math.floor(ms/60000)%60+' 分钟';
  }
  function warn(owner,text){
    if(owner!==account())return;
    $('historyWarning').textContent=text;$('historyWarning').hidden=!text;
    if(session?.owner===owner&&text)$('readingClock').textContent=text;
  }
  function record(kind,at,start){
    const {owner,book,id}=session;
    try{
      store.enqueue({version:1,id:crypto.randomUUID(),session:id,book,owner,kind,at,start});
      store.sync(owner).then(()=>warn(owner,''),()=>warn(owner,'阅读足迹待同步，请在书架重试'));
    }catch(_){warn(owner,'本机无法保存阅读足迹');}
  }
  function foreground(){
    return visible&&!document.hidden&&!$('reader').hidden&&!$('readingNotes').open&&
      document.hasFocus()&&(!window.frameElement||window.frameElement.getClientRects().length>0);
  }
  function tick(action){
    if(!session)return;
    const running=update(Date.now(),foreground()?action:'pause');
    $('readingClock').textContent=running?'阅读计时中':'计时暂停 · 操作正文后继续';
  }
  function stop(){
    if(session)tick('pause');
    clearInterval(timer);session=null;$('readingClock').textContent='';
  }
  function start(book){
    stop();
    session={owner:book.owner,book:book.id,id:crypto.randomUUID()};
    update=model.clock((start,end)=>record('interval',end,start));
    record('open',Date.now());tick('pause');
    timer=setInterval(()=>tick('tick'),5000);
  }
  for(const type of ['pointerdown','wheel','touchmove','keydown','change']){
    document.addEventListener(type,event=>{
      if(!session||!event.isTrusted)return;
      if(event.target.closest?.('#readingScroll,#chapterSelect,#prevChapter,#nextChapter,#locatePage,#gotoBookmark')||
        type==='keydown'&&['ArrowDown','ArrowUp','PageDown','PageUp',' '].includes(event.key))tick('activity');
    },{capture:true,passive:true});
  }
  $('readingClock').onclick=()=>tick('activity');
  document.addEventListener('visibilitychange',()=>{if(document.hidden)tick('pause');});
  window.addEventListener('blur',()=>tick('pause'));
  window.addEventListener('pagehide',()=>tick('pause'));
  $('openReadingNotes').addEventListener('click',()=>tick('pause'));
  function calendar(days){
    const section=el('details',''),grid=el('div',''),filter=el('select','');
    filter.setAttribute('aria-label','阅读月份');grid.className='footprint-calendar';
    const totals=el('p',''),periods=new Map();
    for(const [date,ms] of days)for(const key of [date.slice(0,4),date.slice(0,7)]){
      const period=periods.get(key)||{ms:0,count:0};
      period.ms+=ms;period.count++;periods.set(key,period);
    }
    const months=[...new Set([...days.keys()].map(key=>key.slice(0,7)))].sort().reverse();
    for(const month of months)filter.add(new Option(month,month));
    function draw(){
      const [year,month]=filter.value.split('-').map(Number);
      const m=periods.get(filter.value),y=periods.get(String(year));
      totals.textContent='本月 '+m.count+' 天 · '+duration(m.ms)+'　'+year+' 年累计 '+y.count+' 天 · '+duration(y.ms);
      grid.replaceChildren();
      for(const weekday of '一二三四五六日')grid.append(el('small',weekday));
      const count=new Date(year,month,0).getDate();
      for(let d=1;d<=count;d++){
        const key=filter.value+'-'+String(d).padStart(2,'0'),ms=days.get(key);
        const cell=el('span',d);
        if(d===1)cell.style.gridColumnStart=(new Date(year,month-1,1).getDay()+6)%7+1;
        if(ms){cell.className='active-day';cell.append(el('small',ms<60000?'<1分':Math.floor(ms/60000)+'分'));}
        cell.title=key+' · '+duration(ms||0);grid.append(cell);
      }
    }
    section.append(el('summary','阅读日历 · 有活动的月份'));
    if(months.length){filter.onchange=draw;section.append(filter,totals,grid);draw();}
    else section.append(el('p','有阅读活动后，这里会标出对应日期。'));
    return section;
  }
  function render(data,owner){
    const fragment=document.createDocumentFragment(),metrics=el('dl','');
    for(const [name,value] of [['活跃阅读',duration(data.total)],['阅读天数',data.days],['读过的书',data.active],['标记读完',data.finished],
      ['笔记',data.notes],['含摘录的笔记',data.quotes],['关联知识点',data.topics]]){
      const cell=el('div','');cell.append(el('dt',name),el('dd',value));metrics.append(cell);
    }
    fragment.append(metrics,el('h3','近七天'));
    const chart=el('div','');chart.className='footprint-week';
    const peak=Math.max(1,...data.week.map(d=>d.ms));
    for(const d of data.week){
      const row=el('div',''),bar=el('i','');
      bar.style.width=d.ms/peak*100+'%';
      const track=el('span','');track.append(bar);
      row.append(el('time',d.date.slice(5)),track,el('span',duration(d.ms)));chart.append(row);
    }
    fragment.append(chart,calendar(data.byDay),el('h3','最近阅读'));
    if(!data.recent.length)fragment.append(el('p','还没有打开记录。打开一本书后，它会出现在这里。'));
    const byId=new Map(books().map(b=>[b.id,b]));
    for(const b of data.recent){
      const row=el('article',''),book=byId.get(b.id),info=el('div','');
      info.append(el('strong',book?.title||'书籍暂不可用'),el('small',(b.last?new Date(b.last).toLocaleString():'')+
        ' · 打开 '+b.opens+' 次 · '+(b.finished?'已读完':b.active?'阅读中':'已打开')));
      row.append(info);
      if(book){
        const resume=el('button','继续阅读'),mark=el('button',b.finished?'撤销读完':'标记读完');
        resume.onclick=()=>{if(owner!==account())return;dialog.close();open(book);};
        mark.onclick=async()=>{
          if(owner!==account()||!confirm((b.finished?'撤销读完标记':'确认已读完')+'《'+book.title+'》？'))return;
          try{
            store.enqueue({version:1,id:crypto.randomUUID(),owner,session:crypto.randomUUID(),book:b.id,
              kind:b.finished?'reopen':'finished',at:Date.now()});
            await load();
          }catch(_){message.textContent='无法保存标记，请检查本机存储。';}
        };
        row.append(resume,mark);
      }
      fragment.append(row);
    }
    if(data.timeline.length){
      const log=el('details',''),more=el('button','查看更多'),list=el('ol','');
      log.append(el('summary','打开记录 · '+data.timeline.length+' 次'),list,more);
      let cursor=0;
      function page(){
        for(const event of data.timeline.slice(cursor,cursor+20)){
          list.append(el('li',new Date(event.at).toLocaleString()+' · '+(byId.get(event.book)?.title||'书籍暂不可用')));
        }
        cursor+=20;more.hidden=cursor>=data.timeline.length;
      }
      more.onclick=page;page();fragment.append(log);
    }
    body.replaceChildren(fragment);
  }
  async function load(){
    const owner=account(),run=++version;
    body.replaceChildren();message.textContent='正在核对账号阅读足迹…';
    if(!owner||!store){message.textContent='请先登录并读取书架。';return;}
    try{
      await store.sync(owner);
      if(run!==version||owner!==account())return;
      warn(owner,'');
      const [events,entries]=await Promise.all([store.list(owner),notes().list(owner)]);
      if(run!==version||owner!==account())return;
      render(model.summary(owner,events,entries),owner);
      message.textContent='按本机日期汇总，重叠时段只计算一次。';
    }catch(_){
      if(run===version&&account()===owner)message.textContent='数据未能完整确认，请重试。未同步记录仍保存在本机。';
    }
  }
  $('showHistory').onclick=()=>{dialog.showModal();load();};
  $('refreshHistory').onclick=load;
  $('closeHistory').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{version++;body.replaceChildren();});
  return {start,stop,active(value){visible=value;if(!value)tick('pause');},
    attach(cloud){store=model.create(cloud,()=>localStorage,window.CLOUD_CONFIG.endpoint);},
    reset(){stop();store?.reset();notes()?.reset();version++;dialog.close();body.replaceChildren();message.textContent='';$('historyWarning').hidden=true;},
    retry(owner){store.sync(owner).then(()=>warn(owner,''),()=>warn(owner,'阅读足迹待同步，请打开阅读足迹重试'));}};
};
