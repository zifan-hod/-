/* Foreground-only, locally stored care reminders. */
(()=>{'use strict';const core=window.ZhiliaoCareCore,host=document.querySelector('.companion');if(!core||!host)return;
const key='zhiliao.care.v1', panel=host.querySelector('.companion-panel'),toggle=host.querySelector('.companion-toggle');let state;try{state=core.normalize(JSON.parse(localStorage.getItem(key)||'null'))}catch(_){state=core.fresh()}
const box=document.createElement('section');box.className='care-controls';box.innerHTML='<strong>专注与休息</strong><p class="care-status" role="status"></p><label><input type="checkbox" data-care="enabled"> 开启自动关怀</label><label><input type="checkbox" data-care="30"> 30 分钟提醒</label><label><input type="checkbox" data-care="60"> 60 分钟提醒</label><p>仅在工作区前台计时，60 秒无操作自动暂停。</p>';panel.insertBefore(box,panel.children[1]);
const card=document.createElement('section');card.className='care-card';card.hidden=true;card.setAttribute('role','status');card.innerHTML='<div class="care-title">知了 · <strong></strong></div><p></p><div class="care-actions"><button type="button" data-care-action="rest">休息好了</button><button type="button" data-care-action="later">5 分钟后提醒</button><button type="button" data-care-action="dismiss">知道了</button><button type="button" data-care-action="disable">关闭自动提醒</button></div>';host.append(card);
const messages=[['给眼睛一点休息','看看远处，换换视线。'],['停一停，喝点水','给自己一点短暂的休息时间。'],['起来活动一下','换个姿势，舒服一些再继续。']];
const runtime=window.ZhiliaoFocus;
let stored=JSON.stringify(state),dirty=false,lastWrite=performance.now();
function sync(){
  try{
    const raw=localStorage.getItem(key);
    if(raw===stored)return;
    state=core.normalize(JSON.parse(raw||'null'));stored=raw;dirty=false;
  }catch(_){}
}
function save(){
  try{
    const raw=JSON.stringify(state);
    localStorage.setItem(key,raw);stored=raw;dirty=false;lastWrite=performance.now();
  }catch(_){}
}
function render(){
  box.querySelector('[data-care=enabled]').checked=state.enabled;
  for(const n of [30,60])box.querySelector('[data-care="'+n+'"]').checked=state.intervals.includes(n);
  const next=state.intervals.filter(n=>!state.fired.includes(n)).sort((a,b)=>a-b)[0];
  const wait=Math.ceil((state.snoozeUntil-state.elapsed)/60000);
  let label='本轮提醒已完成';
  if(!state.enabled)label='自动提醒已关闭';
  else if(state.pending)label=wait>0?'约 '+wait+' 分钟后再次提醒':'已有提醒';
  else if(next)label='距离下次提醒约 '+Math.max(0,Math.ceil((next*60000-state.elapsed)/60000))+' 分钟';
  else if(!state.intervals.length)label='尚未选择提醒时间';
  const text='本轮有效使用 '+Math.floor(state.elapsed/60000)+' 分钟 · '+label;
  const status=box.querySelector('.care-status');
  if(status.textContent!==text)status.textContent=text;
  const show=!runtime.coordinator()&&runtime.foreground()&&panel.hidden&&state.enabled&&state.pending&&wait<=0;
  if(show){
    const msg=messages[Math.abs(state.lastMessage)%messages.length]||messages[0];
    if(card.querySelector('strong').textContent!==msg[0]){
      card.querySelector('strong').textContent=msg[0];card.querySelector('p').textContent=msg[1];
    }
  }
  card.hidden=!show;
}
box.addEventListener('change',e=>{sync();const target=e.target;if(target.dataset.care==='enabled'){state.enabled=target.checked;if(!state.enabled){state.pending=0;state.snoozeUntil=0}}else{const n=Number(target.dataset.care);if(n){state.intervals=state.intervals.filter(x=>x!==n);if(target.checked)state.intervals.push(n);else{state.fired=state.fired.filter(x=>x!==n);if(state.pending===n){state.pending=0;state.snoozeUntil=0}}}}save();render()});
card.addEventListener('click',e=>{const a=e.target.closest('[data-care-action]')?.dataset.careAction;if(!a)return;sync();if(!state.pending||state.elapsed<state.snoozeUntil)return;state=core.action(state,a);save();render()});

function tick(){
  const delta=runtime.take();
  if(!runtime.foreground()){card.hidden=true;return;}
  sync();
  if(delta>0&&state.enabled){
    const old=state.pending;
    state=core.advance(state,delta);dirty=true;
    if(!old&&state.pending){
      state.lastMessage=(state.lastMessage+1)%messages.length;
      save();
    }
  }
  if(dirty&&(!delta||performance.now()-lastWrite>=5000))save();
  render();
}
window.addEventListener('storage',e=>{if(e.key===key||e.key===null){sync();render();}});
window.addEventListener('zhiliao:focus-change',()=>{sync();if(dirty)save();render();});
new MutationObserver(render).observe(panel,{attributes:true,attributeFilter:['hidden']});
setInterval(tick,1000);render();
})();
