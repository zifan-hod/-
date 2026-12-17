/* Browser-wide display preferences. Source reminders and the focus clock are independent. */
(function(root){
  const key='zhiliao.quiet.v1';
  const valid=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  function normalize(raw){
    const start=valid(raw?.start)?raw.start:'22:30',end=valid(raw?.end)?raw.end:'08:00';
    return {start,end,daily:raw?.daily===true&&start!==end,until:Number.isFinite(raw?.until)?raw.until:0,
      personal:raw?.personal!==false,tasks:raw?.tasks!==false,waiting:raw?.waiting!==false};
  }
  function quiet(p,now=new Date()){
    const t=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
    return p.until>now.getTime()||p.daily&&(p.start<p.end?t>=p.start&&t<p.end:t>=p.start||t<p.end);
  }
  function read(){return normalize(JSON.parse(localStorage.getItem(key)||'null'));}
  function save(p){
    localStorage.setItem(key,JSON.stringify(normalize(p)));
    root.dispatchEvent(new Event('zhiliao:quiet'));
  }
  function pause(duration){
    const until=new Date();
    if(duration==='today')until.setHours(24,0,0,0);
    else until.setTime(duration?Date.now()+3600000:0);
    save({...read(),until:until.getTime()});
  }
  if(typeof module==='object'&&module.exports){module.exports={normalize,quiet};return;}
  root.ZhiliaoQuiet={key,read,quiet,pause};
  document.addEventListener('DOMContentLoaded',()=>{
    const panel=document.querySelector('.companion-panel');
    if(!panel)return;
    if(parent!==root&&new URLSearchParams(location.search).get('portal')==='embedded'){
      const host=parent.document.getElementById('workspaceFrame');
      const companion=panel.closest('.companion');
      const syncPanel=()=>host?.classList.toggle('reminder-editor-open',!panel.hidden&&!companion.hidden);
      new MutationObserver(syncPanel).observe(companion,{attributes:true,subtree:true,attributeFilter:['hidden']});
      root.addEventListener('pagehide',()=>host?.classList.remove('reminder-editor-open'));
      syncPanel();
    }
    const box=document.createElement('details');
    box.className='quiet-settings';
    box.innerHTML='<summary>免打扰与提醒设置</summary><p role="status"></p>'+
      '<div class="quiet-actions"><button data-pause="hour">暂停 1 小时</button><button data-pause="today">今天暂停</button><button data-pause="resume">结束暂停</button></div>'+
      '<label><input type="checkbox" name="daily"> 每天定时免打扰</label>'+
      '<div class="quiet-hours"><label>开始<input type="time" name="start"></label><label>结束<input type="time" name="end"></label></div>'+
      '<small>按本机时间，可跨午夜。静默期间继续计时，保留未处理提醒。</small>'+
      '<label><input type="checkbox" name="personal"> 个人定时提醒</label>'+
      '<label><input type="checkbox" name="tasks"> 今日与逾期任务</label>'+
      '<label><input type="checkbox" name="waiting"> 复习后等待检验</label>'+
      '<small>设置对本浏览器生效。专注提醒在上方单独设置。</small>';
    (panel.querySelector('.care-controls')||panel.querySelector('header')).after(box);
    const status=box.querySelector('p'),field=name=>box.querySelector('[name="'+name+'"]');
    function render(statusOnly=false){
      try{
        const p=read();
        if(statusOnly!==true){
          for(const name of ['daily','personal','tasks','waiting'])field(name).checked=p[name];
          for(const name of ['start','end'])field(name).value=p[name];
        }
        const paused=p.until>Date.now();
        box.querySelector('[data-pause=resume]').disabled=!paused;
        status.textContent=paused?'暂停至 '+new Date(p.until).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):
          quiet(p)?'定时免打扰中，'+p.end+' 结束':'当前未开启免打扰';
      }catch{status.textContent='无法读取本机设置。';}
    }
    function failed(){render();status.textContent='设置未保存，请检查浏览器存储。';}
    box.onchange=e=>{
      try{
        const input=e.target,p=read();
        if(input.type==='time'&&!valid(input.value)){render();return;}
        p[input.name]=input.type==='time'?input.value:input.checked;
        if(p.daily&&p.start===p.end){render();status.textContent='开始与结束时间不能相同。';return;}
        save(p);
      }catch{failed();}
    };
    box.onclick=e=>{
      const mode=e.target.dataset.pause;
      if(mode)try{pause(mode==='resume'?null:mode);}catch{failed();}
    };
    box.ontoggle=render;
    root.addEventListener('storage',e=>{if(!e.key||e.key===key)render();});
    root.addEventListener('zhiliao:quiet',render);
    setInterval(()=>{if(box.open&&!panel.hidden)render(true);},30000);
    render();
  });
})(globalThis);
