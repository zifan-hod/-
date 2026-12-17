/* Account-private immutable events and isolated guest events. No new tables.
   The outbox is a retry copy, never counted as a confirmed cloud record. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./learning-model'));else root.ZhiliaoLearningStore=factory(root.ZhiliaoLearningModel);})(typeof globalThis==='object'?globalThis:this,model=>{
  'use strict';
  const prefix='zhiliao.learning.v1.';
  function stable(value){if(Array.isArray(value))return '['+value.map(stable).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+stable(value[key])).join(',')+'}';return JSON.stringify(value);}
  function result(value){if(value.error){const error=Error(value.error.message||'云端请求失败');error.status=value.error.status||value.error.statusCode;throw error;}return value.data;}
  // One shared pool per SDK instance; only immutable, listed events qualify.
  let pools=new WeakMap();
  function clearShared(){pools=new WeakMap();}
  if(typeof window!=='undefined'){
    window.addEventListener('checklist-account-change',clearShared);
    window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith('workbuddy-cloud.session.'))clearShared()});
  }
  function create({cloud,storage,shared=false,uuid=()=>crypto.randomUUID()}){
    let actor=null;
    const scope=a=>a.mode+'.'+encodeURIComponent(a.id)+'.';
    function scan(start){const rows=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith(start)){const value=JSON.parse(storage.getItem(key));rows.push(value);}}return rows;}
    function save(key,value){const json=JSON.stringify(value);if(storage.getItem(key)!==null&&storage.getItem(key)!==json)throw Error('记录标识冲突，原学习记录未被覆盖。');storage.setItem(key,json);if(storage.getItem(key)!==json)throw Error('本机保存未确认。');}
    async function identity(){
      const session=result(await cloud.auth.getSession());
      if(session?.user?.id)return {mode:'account',id:session.user.id};
      let id=storage.getItem(prefix+'guest-id');if(!id){id=uuid();storage.setItem(prefix+'guest-id',id);}return {mode:'guest',id};
    }
    async function check(expected){const current=await identity();if(!expected||current.mode!==expected.mode||current.id!==expected.id)throw Error('账号已变化，请重新读取学习中心。');}
    const eventPath=(who,id)=>cloud.storage.userPath(who.id,'learning-v1/events/'+id+'.json');
    function pending(who){return scan(prefix+'outbox.'+scope(who)).map(event=>model.validate(event,who));}
    async function load(){
      const who=await identity();let events=[];
      if(shared&&pools.get(cloud)?.owner!==who.id)pools.delete(cloud);
      if(who.mode==='guest')events=scan(prefix+'events.'+scope(who));
      else{
        if(!cloud.storage?.userPath)throw Error('当前云存储接口不可用，学习记录尚未读取。');
        const base=cloud.storage.userPath(who.id,'learning-v1/events');const entries=[];
        for(let offset=0;;offset+=100){const page=result(await cloud.storage.list(base,{limit:100,offset,sortBy:{column:'name',order:'asc'}}));if(!Array.isArray(page))throw Error('云端记录列表格式异常。');entries.push(...page);if(page.length<100)break;if(entries.length>=20000)throw Error('学习历史较多，需要分批读取；当前不显示不完整统计。');}
        await check(who);
        const pool=shared?(pools.get(cloud)||{owner:who.id,files:new Map()}):null;
        if(pool)pools.set(cloud,pool);
        const listed=new Set(entries.map(e=>e.name));
        if(pool)for(const name of pool.files.keys())if(!listed.has(name))pool.files.delete(name);
        async function fetchEvent(name){
          const blob=result(await cloud.storage.download(base+'/'+name));
          if(blob.size>65536)throw Error('学习记录文件异常。');
          const event=JSON.parse(await blob.text());
          model.validate(event,who);
          if(name!==event.id+'.json')throw Error('学习记录标识不一致。');
          return event;
        }
        async function readEntry(entry){
          const name=entry.name;
          if(!/^[a-zA-Z0-9_-]{8,100}\.json$/.test(name))throw Error('云端学习目录包含无法识别的记录。');
          if(!pool)return fetchEvent(name);
          const stamp=JSON.stringify([entry.id,entry.updated_at,entry.updatedAt,entry.etag,entry.size]);
          let item=pool.files.get(name);
          if(!item||item.stamp!==stamp){
            item={stamp,task:fetchEvent(name)};
            if(pool.files.size<512||pool.files.has(name))pool.files.set(name,item);
          }
          try{return structuredClone(await item.task);}
          catch(error){if(pool.files.get(name)===item)pool.files.delete(name);throw error;}
        }
        for(let i=0;i<entries.length;i+=5){
          if(i)await check(who);
          events.push(...await Promise.all(entries.slice(i,i+5).map(readEntry)));
        }
      }
      await check(who);const state=model.project(events,who);actor=who;return {actor:{...who},events,state,pending:pending(who)};
    }
    async function commit(event,who=actor){
      model.validate(event,who);await check(who);
      const outKey=prefix+'outbox.'+scope(who)+event.id;save(outKey,event);
      if(who.mode==='guest')save(prefix+'events.'+scope(who)+event.id,event);
      else{
        const path=eventPath(who,event.id),body=new Blob([JSON.stringify(event)],{type:'application/json'});
        try{result(await cloud.storage.upload(path,body,{upsert:false,contentType:'application/json'}));}
        catch(original){
          await check(who);
          if(!result(await cloud.storage.exists(path)))throw original;
          const existing=result(await cloud.storage.download(path));
          if(stable(JSON.parse(await existing.text()))!==stable(event))throw Error('云端同ID记录内容不同，已停止覆盖。');
        }
      }
      await check(who);storage.removeItem(outKey);return event;
    }
    async function retry(who=actor){await check(who);for(const event of pending(who))await commit(event,who);return load();}
    return {load,commit,retry,identity,pending,check};
  }
  return {create,stable,prefix,clearShared};
});
