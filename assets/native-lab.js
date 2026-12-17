/* Local MSVC workflow. Compiler output is rendered as text, never as markup. */
(() => {
  'use strict';
  const get = id => document.getElementById('native' + id);
  const endpoint = 'http://127.0.0.1:8766/api/native';
  let files = [{name:'main.c', content:document.getElementById('hanoiReferenceCode').textContent}];
  let current = 0, token = '', jobId = '', busy = false;
  let traceEvents = [], threadEvents = [], traceTruncated = false;
  function status(text) { get('Status').textContent = text; }
  function invalidate() { jobId = ''; get('Run').disabled = true; traceEvents=[];threadEvents=[];get('TracePanel').hidden=true; }
  function controls(locked) {
    busy = locked;
    for (const id of ['Connect','Build','Import','Folder','Files','Editor','Assembly','Trace','Example','Name','Add','Input','Thread','Seek']) get(id).disabled = locked;
    get('Run').disabled = locked || !jobId;
  }
  function showFiles() {
    get('Files').replaceChildren(...files.map((file,i)=>{
      const option = document.createElement('option');
      option.value = i; option.textContent = file.name; return option;
    }));
    get('Files').value = String(current);
    get('Editor').value = files[current].content;
    get('FileCount').textContent = files.length + ' 个文件';
  }
  async function request(path, payload) {
    const response = await fetch(endpoint + path, {
      method: payload ? 'POST' : 'GET', credentials:'omit',
      headers: payload ? {'Content-Type':'application/json','X-Zhiliao-Token':token} : {},
      ...(payload ? {body:JSON.stringify(payload)} : {}),
      signal:AbortSignal.timeout(180000)
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || ('HTTP ' + response.status));
    return result;
  }
  async function connect() {
    if (!['127.0.0.1','localhost'].includes(location.hostname)) {
      throw Error('此原生编译服务仅供本机预览使用，线上服务尚未接入。');
    }
    const result = await request('/capabilities'); token = result.token;
    status('已连接 ' + result.compiler + ' · 可选 x86 真实函数轨迹；尚无原生逐行调试引擎。');
  }
  get('Connect').onclick = async () => {
    controls(true);
    try { await connect(); }
    catch (_) { status('未连接本地服务。请在项目根目录运行 python server/native_compiler.py，再点击连接。'); }
    finally { controls(false); }
  };
  get('Files').onchange = () => { current=Number(get('Files').value); showFiles(); };
  get('Editor').oninput = () => { files[current].content=get('Editor').value; invalidate(); };
  get('Assembly').onchange = invalidate;
  get('Trace').onchange = invalidate;
  get('Add').onclick = () => {
    const name=get('Name').value.trim();
    if(!/^[A-Za-z0-9_/-]+\.(c|cpp|cc|cxx|h|hpp|hh|hxx)$/i.test(name) || name.split('/').some(p=>!p || p==='..')) {
      status('填写相对文件名，例如 src/main.cpp 或 include/math.h。'); return;
    }
    if(files.some(f=>f.name.toLowerCase()===name.toLowerCase())) { status('文件名已存在。'); return; }
    if(files.length>=100){status('最多 100 个文件。');return;}
    files.push({name,content:''});current=files.length-1;invalidate();showFiles();get('Name').value='';
  };
  async function importFiles(input) {
    const selected=Array.from(input.files || []); if(!selected.length)return;
    const supported=selected.filter(f=>/\.(c|cpp|cc|cxx|h|hpp|hh|hxx)$/i.test(f.name));
    if(!supported.length || supported.length>100 || supported.reduce((n,f)=>n+f.size,0)>4*1024*1024) {
      status('请选择最多 100 个、合计不超过 4 MiB 的 C/C++ 源码或头文件。');input.value='';return;
    }
    if (!confirm('导入会替换此原生项目编辑区的文件。尚未保存的内容可先复制保留。是否继续？')) {input.value='';return;}
    controls(true);
    try {
      const next=await Promise.all(supported.map(async file=>({name:file.webkitRelativePath || file.name,content:await file.text()})));
      if(input===get('Folder')) next.forEach(f=>{f.name=f.name.split('/').slice(1).join('/');});
      if(new Set(next.map(f=>f.name.toLowerCase())).size!==next.length) throw Error('存在重复文件名，请按目录导入。');
      files=next;current=0;invalidate();showFiles();get('Log').textContent='';get('Asm').replaceChildren();
      status('已导入 '+files.length+' 个文件；未执行编译或运行。'+(selected.length>supported.length?' 非源码文件未导入。':''));
    } catch(error) { status(error.message); }
    finally {controls(false);input.value='';}
  }
  get('Import').onchange=()=>importFiles(get('Import'));
  get('Folder').onchange=()=>importFiles(get('Folder'));
  get('Example').onclick=()=>{
    if(!confirm('用完整汉诺塔 C 示例替换原生项目编辑区？'))return;
    files=[{name:'main.c',content:document.getElementById('hanoiReferenceCode').textContent}];current=0;invalidate();showFiles();status('已载入完整汉诺塔示例，可以真实编译。');
  };
  get('Build').onclick=async()=>{
    invalidate();controls(true);get('Log').textContent='';get('Output').textContent='';get('Asm').replaceChildren();
    status('正在调用本机编译器……');
    try {
      if(!token) await connect();
      const result=await request('/build',{files,assembly:get('Assembly').checked,trace:get('Trace').checked});
      get('Log').textContent=result.logs.map(l=>'['+l.file+']\n'+l.stdout+l.stderr+(l.stopped?'\n已停止：'+l.stopped:'')).join('\n');
      for(const item of result.assemblies){
        const details=document.createElement('details'),summary=document.createElement('summary'),pre=document.createElement('pre');
        summary.textContent=item.file+' · '+result.target+' 汇编（含源码）';pre.textContent=item.text;details.append(summary,pre);get('Asm').append(details);
      }
      jobId=result.ok?result.jobId:'';
      status(result.ok?'编译和链接成功 · '+result.target+'。点击“运行已编译程序”执行；没有自动运行。':'编译或链接失败，请查看真实编译器诊断。');
    }catch(error){token='';status('编译未完成：'+error.message+'。请确认本地服务已启动。');}
    finally {controls(false);}
  };
  get('Run').onclick=async()=>{
    if(!jobId || busy)return;
    controls(true);status('正在本机运行，最多 5 秒……');
    try {
      const result=await request('/run',{jobId,stdin:get('Input').value});
      get('Output').textContent=result.stdout+(result.stderr?'\n[stderr]\n'+result.stderr:'');
      status('运行结束 · 退出码 '+result.exitCode+(result.stopped?' · 已停止：'+result.stopped:''));
      traceEvents=result.trace||[];traceTruncated=!!result.traceTruncated||!!result.stopped||result.exitCode!==0;
      get('TracePanel').hidden=!traceEvents.length;
      get('Thread').replaceChildren(...[...new Set(traceEvents.map(e=>e.thread))].map(t=>{
        const option=document.createElement('option');option.value=t;option.textContent='线程 '+t;return option;
      }));
      selectThread();
    }catch(error){status('运行未完成：'+error.message);}
    finally{controls(false);}
  };
  function selectThread(){
    threadEvents=traceEvents.filter(e=>String(e.thread)===get('Thread').value);
    get('Seek').max=threadEvents.length;get('Seek').value=0;renderTrace();
  }
  function renderTrace(){
    const position=Number(get('Seek').value),stack=[];
    let mismatch=false;
    for(const event of threadEvents.slice(0,position)){
      if(event.event==='enter')stack.push(event);
      else if(stack.length&&stack[stack.length-1].address===event.address)stack.pop();
      else {mismatch=true;break;}
    }
    get('TracePosition').textContent='调用事件 '+position+' / '+threadEvents.length;
    const event=threadEvents[position-1];
    get('TraceEvent').textContent=(event?(event.event==='enter'?'进入 ':'返回 ')+event.function:'尚未回放')+
      (mismatch?' · 返回记录不匹配，停止重建，不推测后续栈。':traceTruncated?' · 本次轨迹可能不完整。':'');
    const frames=stack.slice(-256).reverse().map((item,i)=>{
      const li=document.createElement('li');li.textContent=(i===0?'栈顶 · ':'')+item.function+' · 模块偏移 '+item.address;return li;
    });
    if(!frames.length){const li=document.createElement('li');li.textContent='栈为空';frames.push(li);}
    get('Frames').replaceChildren(...frames);
    get('Prev').disabled=position===0;get('Next').disabled=position===threadEvents.length;
  }
  get('Thread').onchange=selectThread;get('Seek').oninput=renderTrace;
  get('Prev').onclick=()=>{get('Seek').value=Math.max(0,Number(get('Seek').value)-1);renderTrace();};
  get('Next').onclick=()=>{get('Seek').value=Math.min(threadEvents.length,Number(get('Seek').value)+1);renderTrace();};
  showFiles();
})();
