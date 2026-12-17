/* Immutable, account-private reading notes. Each edit retains its parent. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./knowledge-center'),require('./cloud-client'));
  else root.ZhiliaoReadingNotes=factory(root.ZhiliaoKnowledgeCenter,root.ZhiliaoCloudClient);
})(globalThis,(center,client)=>{
  'use strict';
  const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
  const bookId=/^[a-f0-9]{64}$/;
  const dir='library-v1/notes-v1';
  function validate(n,owner){
    if(!owner||n.owner_id!==owner||n.version!==1||!uuid.test(n.event_id)||!uuid.test(n.note_id)||
       !bookId.test(n.book_id)||!['txt','pdf','epub'].includes(n.extension)||
       typeof n.title!=='string'||n.title.length>180||!Number.isInteger(n.locator)||n.locator<0||
       n.locator>100000||!Number.isFinite(n.scroll)||n.scroll<0||n.scroll>1||
       typeof n.quote!=='string'||typeof n.thought!=='string'||n.quote.length>2000||n.thought.length>4000||
       !(n.quote+n.thought).trim()||!Array.isArray(n.knowledge_ids)||n.knowledge_ids.length>84||
       !Number.isFinite(Date.parse(n.updated_at))||!Number.isFinite(Date.parse(n.created_at))||
       (n.previous_event_id===null?n.note_id!==n.event_id:!uuid.test(n.previous_event_id)||n.previous_event_id===n.event_id))
      throw Error('笔记格式或账号不匹配');
    const link=center.bind('reading_note',{id:n.note_id,knowledge_ids:n.knowledge_ids});
    if(link.issues.length||JSON.stringify(link.knowledge_ids)!==JSON.stringify(n.knowledge_ids))throw Error('知识关联无效');
    return n;
  }
  function draft(book,point,fields,previous=null){
    const id=crypto.randomUUID(),now=new Date().toISOString();
    if(previous&&(previous.owner_id!==book.owner||previous.book_id!==book.id))throw Error('笔记来源不匹配');
    return validate({version:1,event_id:id,note_id:previous?.note_id||id,previous_event_id:previous?.event_id||null,
      owner_id:book.owner,book_id:book.id,title:book.title,extension:book.extension,
      locator:previous?.locator??point.locator,scroll:previous?.scroll??point.scroll,
      quote:fields.quote.trim(),thought:fields.thought.trim(),knowledge_ids:[...new Set(fields.knowledge_ids)],
      created_at:previous?.created_at||now,updated_at:now},book.owner);
  }
  function heads(events){
    const all=new Map(events.map(n=>[n.event_id,n])),parents=new Set();
    for(const n of events){
      if(!n.previous_event_id)continue;
      const parent=all.get(n.previous_event_id);
      if(!parent||parent.note_id!==n.note_id||parent.book_id!==n.book_id)throw Error('笔记版本不完整，请重试');
      parents.add(parent.event_id);
    }
    return events.filter(n=>!parents.has(n.event_id)).sort((a,b)=>b.updated_at.localeCompare(a.updated_at));
  }
  function create(cloud){
    function unwrap(result){if(result.error)throw Error('云端笔记请求失败');return result.data;}
    async function owner(){
      const id=unwrap(await cloud.auth.getSession())?.user?.id;
      if(!id)throw Error('登录后可查看个人阅读笔记');
      return id;
    }
    async function check(id){if(await owner()!==id)throw Error('账号已切换，请重新打开');}
    const path=(id,name)=>cloud.storage.userPath(id,dir+(name?'/'+name:''));
    async function read(id,name){
      const blob=unwrap(await cloud.storage.download(path(id,name)));
      if(blob.size>65536)throw Error('笔记过大');
      const note=validate(JSON.parse(await blob.text()),id);
      if(name!==note.book_id+'-'+note.event_id+'.json')throw Error('笔记标识不匹配');
      await check(id);
      return note;
    }
    const index=client.eventIndex(cloud.storage,check,512);
    async function list(id,book,onHistory){
      const events=await index.scan(id,path(id),name=>{
        if(book&&!name.startsWith(book+'-'))return false;
        if(!/^[a-f0-9]{64}-[a-f0-9-]{36}\.json$/.test(name))throw Error('笔记列表异常');
        return true;
      },name=>read(id,name));
      if(onHistory)onHistory(events); return heads(events);
    }
    async function save(n){
      const id=await owner();validate(n,id);
      const name=n.book_id+'-'+n.event_id+'.json',body=JSON.stringify(n);
      try{
        unwrap(await cloud.storage.upload(path(id,name),new Blob([body],{type:'application/json'}),{upsert:false,contentType:'application/json'}));
      }catch(error){
        await check(id);
        if(!unwrap(await cloud.storage.exists(path(id,name)))||JSON.stringify(await read(id,name))!==body)throw error;
      }
      await check(id);return n;
    }
    return {reset:index.reset,owner,list,save,async get(book,event){
      if(!bookId.test(book)||!uuid.test(event))throw Error('笔记链接无效');
      return read(await owner(),book+'-'+event+'.json');
    }};
  }
  return {create,draft,heads};
});
