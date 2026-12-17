/* The drawer owns only its draft. The reader owns book navigation and the session. */
window.mountReadingNotes=function({book,point,jump,client}){
  const $=id=>document.getElementById(id),panel=$('readingNotes'),form=$('noteEditor');
  const center=window.ZhiliaoKnowledgeCenter,topics=center.list(),model=window.ZhiliaoReadingNotes;
  const text=message=>$('noteMessage').textContent=message;
  let epoch=0,request=0,items=[],pending=null,previous=null,anchor=null,busy=false,dirty=false;
  const tags=new Set();
  const label=id=>center.getNode(id).name+' · '+center.getNode(id).category_id;
  function button(title,action){
    const b=document.createElement('button');b.type='button';b.textContent=title;b.onclick=action;return b;
  }
  function choices(){
    const input=$('noteTopic'),query=input.value.trim().toLowerCase();
    $('noteTags').replaceChildren(...[...tags].map(id=>button(label(id)+' ×',()=>{tags.delete(id);dirty=true;$('noteCancel').hidden=false;choices()})));
    $('noteOptions').replaceChildren();
    if(!query)return;
    for(const n of topics.filter(n=>!tags.has(n.id)&&[n.name,n.id].some(s=>s.toLowerCase().includes(query))).slice(0,8)){
      $('noteOptions').append(button('+ '+label(n.id),()=>{tags.add(n.id);dirty=true;$('noteCancel').hidden=false;input.value='';choices()}));
    }
  }
  function reset(){
    previous=pending=anchor=null;tags.clear();dirty=false;form.reset();choices();
    $('noteSubmit').textContent='保存笔记';$('noteCancel').hidden=true;
  }
  function allow(){return !busy&&(!dirty||confirm('当前笔记还未保存，放弃这份草稿吗？'));}
  function render(){
    const list=$('noteList'),query=$('noteSearch').value.trim().toLowerCase();
    list.replaceChildren();
    const counts=new Map();
    for(const item of items)counts.set(item.note_id,(counts.get(item.note_id)||0)+1);
    for(const n of items){
      if(![n.thought,n.quote,...n.knowledge_ids.map(label)].join(' ').toLowerCase().includes(query))continue;
      const card=document.createElement('article');
      const add=(tag,s)=>{if(s){const el=document.createElement(tag);el.textContent=s;card.append(el);}};
      add('small',new Date(n.updated_at).toLocaleString()+(counts.get(n.note_id)>1?' · 并行版本':''));
      add('blockquote',n.quote);add('p',n.thought);add('small',n.knowledge_ids.map(label).join(' / '));
      card.append(button('返回原文',()=>{panel.close();jump(n)}),button('编辑',()=>{
        if(!allow())return;reset();previous=n;anchor=n;
        $('noteQuote').value=n.quote;$('noteThought').value=n.thought;
        n.knowledge_ids.forEach(id=>tags.add(id));choices();
        $('noteSubmit').textContent='保存修改';$('noteCancel').hidden=false;$('noteThought').focus();
      }));
      list.append(card);
    }
    if(!list.children.length)list.textContent=query?'没有匹配的笔记。':'这本书还没有笔记。';
  }
  async function reload(){
    const token=++request,b=book();$('noteList').textContent='正在读取…';
    try{
      const rows=await client().list(b.owner,b.id);
      if(token!==request)return;
      items=rows;render();
    }catch(_){if(token===request)$('noteList').replaceChildren(button('笔记读取失败 · 重试',reload));}
  }
  let selection='';
  document.addEventListener('selectionchange',()=>{
    if(panel.open)return;
    const range=window.getSelection();
    selection=range?.rangeCount&&$('readingText').contains(range.anchorNode)&&$('readingText').contains(range.focusNode)?range.toString().trim():'';
  });
  $('openReadingNotes').onpointerdown=e=>{if(selection)e.preventDefault();};
  $('openReadingNotes').onclick=()=>{
    if(!book())return;
    if(!dirty&&!previous){
      anchor=point();
      if(selection){
        $('noteQuote').value=selection.slice(0,2000);dirty=true;$('noteCancel').hidden=false;
        text(selection.length>2000?'已摘录前 2000 字，可调整后保存。':'已带入选中文字。');
      }
    }
    selection='';panel.showModal();reload();
  };
  $('closeReadingNotes').onclick=()=>panel.close();
  $('noteSearch').oninput=render;$('noteTopic').oninput=choices;
  form.oninput=e=>{if(e.target.id!=='noteTopic'){dirty=true;$('noteCancel').hidden=false;}};
  $('noteTopic').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('noteOptions').firstChild?.click();}};
  $('noteCancel').onclick=()=>{if(allow()){reset();text('')}};
  form.onsubmit=async e=>{
    e.preventDefault();if(busy||!book())return;
    const fields={quote:$('noteQuote').value,thought:$('noteThought').value,knowledge_ids:[...tags]};
    if($('noteTopic').value.trim())return text('请选中知识点或清空搜索框。');
    if(!fields.quote.trim()&&!fields.thought.trim())return text('请先填写摘录或思考。');
    dirty=true;const token=epoch;
    try{
      const signature=JSON.stringify(fields);
      if(pending?.signature!==signature)pending={signature,event:model.draft(book(),anchor||point(),fields,previous)};
      busy=true;$('noteFields').disabled=true;text('正在保存…');
      await client().save(pending.event);
      if(token!==epoch)return;
      reset();text('已保存到账号私有空间。');reload();
    }catch(_){if(token===epoch){text('未确认保存。草稿保留在当前页面，请重试。');$('noteSubmit').textContent='重试保存';}}
    finally{if(token===epoch){busy=false;$('noteFields').disabled=false;}}
  };
  return {allow,dirty:()=>dirty||busy,clear(){
    ++epoch;++request;busy=false;$('noteFields').disabled=false;panel.close();reset();items=[];selection='';
    $('noteSearch').value='';$('noteList').replaceChildren();text('');
  }};
};
