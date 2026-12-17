/* Local, foreground reminders. No notification permission is requested. */
(()=>{'use strict';const key='zhiliao.reminders.v1',hideKey='zhiliao.companion.hidden.v1';let items=[];try{const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))items=saved}catch(_){}const host=document.createElement('aside');host.className='companion';host.innerHTML='<button class="companion-toggle" aria-expanded="false" aria-label="打开学习提醒"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 12v27M24 32C6 29 7 13 12 8c10 2 12 13 12 24Zm0 0C42 29 41 13 36 8c-10 2-12 13-12 24ZM18 10l-4-5m16 5 4-5"/></svg></button><section class="companion-panel" hidden aria-label="学习提醒"><header><strong>留一点时间给自己</strong><button type="button" data-action="close">关闭</button></header><p>提醒保存在此浏览器，页面打开时生效。</p><div class="reminder-notice" role="status" aria-live="polite"></div><div class="reminder-list"></div><form><label>提醒内容<input name="text" maxlength="120" required></label><label>提醒时间<input name="time" type="datetime-local" required></label><label>重复<select name="repeat"><option value="once">仅一次</option><option value="daily">每天</option><option value="weekly">每周</option></select></label><div><button type="submit">保存提醒</button> <button type="button" data-action="cancel" hidden>取消编辑</button></div></form><p><button type="button" data-page="notes">笔记</button> · <button type="button" data-page="history">学习记录</button></p><button type="button" data-action="hide">隐藏入口</button></section>';document.body.append(host);const toggle=host.querySelector('.companion-toggle'),panel=host.querySelector('.companion-panel'),form=host.querySelector('form'),list=host.querySelector('.reminder-list'),notice=host.querySelector('.reminder-notice'),cancel=host.querySelector('[data-action=cancel]');let editing=null;try{if(localStorage.getItem(hideKey)==='1')host.hidden=true}catch(_){}function save(){try{localStorage.setItem(key,JSON.stringify(items));return true}catch(_){notice.textContent='保存失败，请检查浏览器存储。';return false}}function display(){list.replaceChildren();if(!items.length){list.textContent='还没有提醒。';return}items.forEach(item=>{const row=document.createElement('div'),text=document.createElement('span');row.className='reminder-row';text.textContent=item.text+' · '+new Date(item.time).toLocaleString()+' · '+({once:'仅一次',daily:'每天',weekly:'每周'}[item.repeat]||'仅一次')+(item.enabled?'':' · 已关闭');row.append(text);[['toggle',item.enabled?'关闭':'开启'],['edit','修改'],['delete','删除']].forEach(([action,label])=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.action=action;b.dataset.id=item.id;row.append(b)});list.append(row)})}function reset(){editing=null;form.reset();cancel.hidden=true}toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden))};host.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.page){document.querySelector('#nav [data-page="'+b.dataset.page+'"]')?.click();panel.hidden=true;toggle.setAttribute('aria-expanded','false');return}reload();const action=b.dataset.action,item=items.find(x=>x.id===b.dataset.id);if(action==='close'){panel.hidden=true;toggle.setAttribute('aria-expanded','false')}if(action==='hide'){host.hidden=true;try{localStorage.setItem(hideKey,'1')}catch(_){}}if(action==='cancel')reset();if(action==='edit'&&item){editing=item.id;form.elements.text.value=item.text;const d=new Date(item.time);form.elements.time.value=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);form.elements.repeat.value=item.repeat;cancel.hidden=false;form.elements.text.focus()}if(action==='delete'&&item){const previous=items;items=items.filter(x=>x!==item);if(!save())items=previous;display()}if(action==='toggle'&&item){item.enabled=!item.enabled;if(!save())item.enabled=!item.enabled;display()}});form.addEventListener('submit',e=>{e.preventDefault();const when=new Date(form.elements.time.value).getTime(),text=form.elements.text.value.trim();if(!text||!Number.isFinite(when)){notice.textContent='请填写提醒内容和时间。';return}reload();const old=items.slice(),existing=items.find(x=>x.id===editing);const item={id:editing||crypto.randomUUID(),text,time:when,repeat:form.elements.repeat.value,enabled:existing?.enabled??true};items=existing?items.map(x=>x.id===editing?item:x):[...items,item];if(!save()){items=old;return}notice.textContent='提醒已保存。';reset();display();tick()});
function reload(){
  try{
    const saved=JSON.parse(localStorage.getItem(key)||'[]');
    if(Array.isArray(saved))items=saved;
  }catch(_){}
}
function tick(){
  if(window.ZhiliaoFocus.coordinator())return;
  if(!window.ZhiliaoFocus.foreground()||host.hidden)return;
  reload();
  const now=Date.now(),due=items.filter(item=>item.enabled&&item.time<=now);
  if(!due.length)return;
  for(const item of due){
    if(item.repeat==='once')item.enabled=false;
    else{
      const date=new Date(item.time);
      do{date.setDate(date.getDate()+(item.repeat==='weekly'?7:1))}while(date.getTime()<=now);
      item.time=date.getTime();
    }
  }
  if(!save()){reload();return;}
  notice.textContent=due.map(item=>item.text).join(' · ');
  panel.hidden=false;toggle.setAttribute('aria-expanded','true');display();
}
window.addEventListener('zhiliao:reminders-updated',()=>{reload();display();});
window.addEventListener('storage',e=>{
  if(e.key===key||e.key===null){reload();display();}
  if(e.key===hideKey||e.key===null)host.hidden=localStorage.getItem(hideKey)==='1';
});
window.addEventListener('zhiliao:focus-change',event=>{if(event.detail?.active)tick();});
const restore=document.createElement('button');restore.type='button';restore.className='btn btn-outline';restore.textContent='显示学习提醒入口';restore.onclick=()=>{host.hidden=false;panel.hidden=false;toggle.setAttribute('aria-expanded','true');try{localStorage.removeItem(hideKey)}catch(_){}tick();panel.querySelector('input[name=text]').focus()};document.querySelector('.interface-effects').append(restore);display();tick();setInterval(tick,30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()})})();
