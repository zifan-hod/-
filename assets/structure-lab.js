/* Rendering only: does not read or replace the user's C source. */
(() => {
  'use strict';
  const {hanoiTrace,structureTrace}=window.CodeMentorStructures;
  const root=document.getElementById('zhiliao-hanoi');
  const el=id=>root.querySelector('#zh-'+id);
  let kind='hanoi',size=3,index=0,events=[],timer=null;
  const code=['void h(int n, char from, char aux, char to) {','  if (n == 0) return;','  h(n - 1, from, to, aux);','  move(from, to);','  h(n - 1, aux, from, to);','}'];
  function stop(){if(timer!==null)clearInterval(timer);timer=null;el('play').textContent='自动播放';}
  function render(){
    const e=events[index];el('size-label').hidden=kind!=='hanoi';
    el('event').textContent=e.text;el('count').textContent=index+' / '+(events.length-1);
    el('prev').disabled=index===0;el('next').disabled=index===events.length-1;el('play').disabled=index===events.length-1;
    if(kind==='hanoi'){
      el('scene').innerHTML='<div class="zh-layout"><section aria-label="汉诺塔盘子位置"><h3>盘子位置</h3><div class="zh-towers">'+['A','B','C'].map(p=>'<div class="zh-tower"><div class="zh-rod">'+e.pegs[p].map((d,j)=>'<div class="zh-disk '+(e.moved===d?'zh-moved':'')+'" style="width:'+(28+d/(size+1)*66)+'%;bottom:'+(j*30)+'px" aria-label="'+p+' 柱盘 '+d+'">'+d+'</div>').join('')+'</div><div class="zh-tower-label">'+p+'</div></div>').join('')+'</div><div class="zh-status text-small"><span>移动 '+e.moves+' / '+(2**size-1)+'</span><span>盘号越大，盘子越大</span></div></section><section aria-label="递归调用栈"><h3>调用栈 · 栈顶在上</h3><div class="zh-frames">'+(e.frames.length?[...e.frames].reverse().map((f,i)=>'<div class="zh-frame '+(i===0?'zh-top':'')+'"><code>h('+f.n+', '+f.from+', '+f.aux+', '+f.to+')</code><small>'+ (i===0?'栈顶 · ':'暂停 · ')+f.phase+'</small></div>').join(''):'<div class="zh-empty">栈为空</div>')+'</div><div class="text-small">深度 '+e.frames.length+' · 后进入的调用先返回</div></section></div>';
      el('code').innerHTML='<h3>递归伪代码 · 高亮当前事件</h3><pre class="zh-codeblock">'+code.map((s,i)=>'<span class="zh-code-line '+(e.line===i+1?'zh-active':'')+'" data-line="'+(i+1)+'">'+s+'</span>').join('')+'</pre>';
    }else{
      const stack=kind==='stack';
      el('scene').innerHTML='<h3>'+(stack?'栈 · 顶部入，顶部出':'队列 · 左侧出队，右侧入队')+'</h3><div class="'+(stack?'zh-stackbox':'zh-queuebox')+'">'+(e.items.length?e.items.map((v,i)=>'<div class="zh-item">'+v+((stack&&i===e.items.length-1)?' · 栈顶':(!stack&&i===0)?' · 队头':(!stack&&i===e.items.length-1)?' · 队尾':'')+'</div>').join(''):'<div class="zh-empty">空</div>')+'</div><div class="zh-status"><span>元素数量 '+e.items.length+'</span><span>本步取出：'+(e.output===null?'—':e.output)+'</span></div>';
      const ops=stack?['push(10)','push(20)','pop()','push(30)','pop()','pop()']:['enqueue(10)','enqueue(20)','dequeue()','enqueue(30)','dequeue()','dequeue()'];
      el('code').innerHTML='<h3>操作序列</h3><pre class="zh-codeblock">'+ops.map((s,i)=>'<span class="zh-code-line '+(index===i+1?'zh-active':'')+'" data-line="'+(i+1)+'">'+s+'</span>').join('')+'</pre>';
    }
  }
  function rebuild(){stop();events=kind==='hanoi'?hanoiTrace(size):structureTrace(kind);index=Math.max(0,Math.min(index,events.length-1));el('kind').value=kind;el('size').value=String(size);render();}
  el('kind').addEventListener('change',()=>{kind=el('kind').value;index=0;rebuild();});
  el('size').addEventListener('change',()=>{size=Number(el('size').value);index=0;rebuild();});
  el('prev').addEventListener('click',()=>{stop();index=Math.max(0,index-1);render();});
  el('next').addEventListener('click',()=>{stop();index=Math.min(events.length-1,index+1);render();});
  el('play').addEventListener('click',()=>{if(timer!==null){stop();return;}el('play').textContent='暂停';timer=setInterval(()=>{index=Math.min(events.length-1,index+1);render();if(index===events.length-1){stop();}},1000);});
  el('restart').addEventListener('click',()=>{stop();index=0;render();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  window.addEventListener('zhiliao:pause',stop);
  document.getElementById('copyHanoiReference').addEventListener('click', async () => {
    const status = document.getElementById('copyHanoiStatus');
    try {
      await navigator.clipboard.writeText(document.getElementById('hanoiReferenceCode').textContent);
      status.textContent = ' 已复制完整 C 代码；请使用完整 C 编译器运行。';
    } catch (_) {
      status.textContent = ' 无法自动复制，请手动选中下面的代码复制。';
    }
  });
  rebuild();
})();
