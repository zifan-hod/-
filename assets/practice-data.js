/* Immutable P1b records + read-only legacy SQL compatibility. No double write. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./practice-model'),require('./learning-data'));else root.ZhiliaoPracticeData=factory(root.ZhiliaoPracticeModel,root.CodeMentorLearningData);})(typeof globalThis==='object'?globalThis:this,(model,legacy)=>{
  'use strict';const prefix='zhiliao.practice.v1.';
  const unwrap=result=>{if(!result||result.error)throw Error(result?.error?.message||'练习记录读取失败。');return result.data};
  function create(cloud,storage,namespace='practice-v1'){
    const scope=owner=>owner==null?'guest':encodeURIComponent(owner),outKey=(owner,id)=>prefix+'outbox.'+scope(owner)+'.'+id;
    async function check(owner){const session=unwrap(await cloud.auth.getSession());if((session?.user?.id||null)!==owner)throw Error('账号已变化，请重新读取练习档案。');}
    function scan(start){const rows=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith(start))rows.push(JSON.parse(storage.getItem(key)))}return rows;}
    function save(key,value){const json=JSON.stringify(value),old=storage.getItem(key);if(old!==null&&old!==json)throw Error('请求标识冲突，未覆盖原记录。');storage.setItem(key,json);if(storage.getItem(key)!==json)throw Error('本机保存未确认。');}
    const path=(owner,id)=>cloud.storage.userPath(owner,namespace+'/events/'+id+'.json');
    function pending(owner){return scan(prefix+'outbox.'+scope(owner)+'.').map(e=>model.validate(e,owner));}
    async function events(owner){
      if(owner==null)return scan(prefix+'events.guest.').map(e=>model.validate(e,null));
      if(!cloud.storage?.userPath)return [];
      const base=cloud.storage.userPath(owner,namespace+'/events'),entries=[];
      for(let offset=0;;offset+=100){const page=unwrap(await cloud.storage.list(base,{limit:100,offset,sortBy:{column:'name',order:'asc'}}));if(!Array.isArray(page))throw Error('练习目录格式异常。');entries.push(...page);if(page.length<100)break;if(entries.length>=20000)throw Error('练习历史较多，尚未确认完整读取。');}
      const result=[];for(let i=0;i<entries.length;i+=5)result.push(...await Promise.all(entries.slice(i,i+5).map(async entry=>{
        if(!/^[A-Za-z0-9_-]{8,100}\.json$/.test(entry.name))throw Error('练习档案中存在未知文件。');const blob=unwrap(await cloud.storage.download(base+'/'+entry.name));if(blob.size>256000)throw Error('练习档案文件异常。');const e=model.validate(JSON.parse(await blob.text()),owner);if(e.id+'.json'!==entry.name)throw Error('练习文件标识不一致。');return e;
      })));return result;
    }
    const inflight=new Map();
    async function load(owner){const key=scope(owner);if(inflight.has(key))return inflight.get(key);const task=loadFresh(owner).finally(()=>{if(inflight.get(key)===task)inflight.delete(key)});inflight.set(key,task);return task}
    async function loadFresh(owner){
      await check(owner);const [old,records]=await Promise.all([owner==null?Promise.resolve(legacy.rows(legacy.readGuest(storage))):legacy.read(()=>cloud.database.from('exercise_attempts').select('*').order('created_at',{ascending:false})).then(legacy.rows),events(owner)]);await check(owner);
      if(owner&&old.some(row=>row.owner_id!=null&&row.owner_id!==owner))throw Error('旧作答记录归属异常，未展示其他账号数据。');
      const rows=old.map(row=>({...row,id:owner==null?row.id:'legacy:'+row.id,legacy_id:row.id,record_source:owner==null?'guest_legacy':'database_legacy'})),ids=new Set(rows.map(a=>String(a.id)));
      for(const event of records.filter(e=>e.kind==='attempt'))if(!ids.has(event.id)){rows.push({...event.attempt,created_at:event.created_at,knowledge_ids:event.knowledge_ids,record_source:'private_event',event_id:event.id});ids.add(event.id)}
      for(const event of records.filter(e=>e.kind==='review_card').sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at))){const row=rows.find(a=>String(a.id)===event.attempt_id);if(row)row.review_card=JSON.stringify(event.card)}
      rows.sort((a,b)=>(Date.parse(b.created_at)||0)-(Date.parse(a.created_at)||0));return {owner,attempts:rows,events:records,drafts:records.filter(e=>e.kind==='draft'),pending:pending(owner),storageAvailable:!!cloud.storage?.userPath};
    }
    async function commit(event){
      const owner=event.owner_id;model.validate(event,owner);const key=outKey(owner,event.id);save(key,event);await check(owner);
      if(owner==null){
        if(event.kind==='attempt'){
          const exists=storage.getItem(legacy.GUEST_PREFIX+event.id);if(exists!==null){const stored=JSON.parse(exists);if(stored.request_id!==event.id||stored.user_answer!==event.attempt.user_answer||stored.feedback!==event.attempt.feedback||String(stored.exercise_id)!==String(event.attempt.exercise_id))throw Error('游客请求内容冲突。');}
          else legacy.appendGuest(storage,{...event.attempt,request_id:event.id,created_at:event.created_at,knowledge_ids:event.knowledge_ids});
        }else save(prefix+'events.guest.'+event.id,event);
      }else{
        if(!cloud.storage?.upload)throw Error('账号练习档案存储接口不可用，请保留待重试记录。');
        const target=path(owner,event.id);try{unwrap(await cloud.storage.upload(target,new Blob([JSON.stringify(event)],{type:'application/json'}),{upsert:false,contentType:'application/json'}))}
        catch(original){await check(owner);if(!unwrap(await cloud.storage.exists(target)))throw original;const existing=JSON.parse(await unwrap(await cloud.storage.download(target)).text());if(model.stable(existing)!==model.stable(event))throw Error('云端同请求内容不同，已停止覆盖。');}
      }
      await check(owner);storage.removeItem(key);inflight.delete(scope(owner));return event;
    }
    async function append(owner,{id,exercise,answer,result,started_at,review_of=null,source='practice_submission'}){
      const snap=await model.snapshot(exercise),created_at=new Date().toISOString(),attempt={id,request_id:id,exercise_id:exercise.id,exercise_snapshot:snap,user_answer:answer,is_correct:[true,false].includes(result.is_correct)?result.is_correct:null,correctness:result.correctness||'undetermined',score:Number.isFinite(result.score)?result.score:null,grade:result.grade||'',error_reason:result.error_reason||'',suggestion:result.suggestion||'',feedback:JSON.stringify(result),review_of,started_at:started_at||null,created_at,source,submission_source:source};
      return commit({version:1,kind:'attempt',id,owner_id:owner,created_at,knowledge_ids:snap.knowledge_ids,attempt});
    }
    async function auxiliary(owner,kind,data){return commit({...data,version:1,id:crypto.randomUUID(),kind,owner_id:owner,created_at:new Date().toISOString(),knowledge_ids:data.knowledge_ids||[]});}
    async function retry(owner){await check(owner);for(const event of pending(owner))await commit(event);return load(owner)}
    return {load,append,commit,auxiliary,retry,check,pending};
  }
  const stores=new WeakMap();function get(cloud){if(!stores.has(cloud))stores.set(cloud,create(cloud,globalThis.localStorage));return stores.get(cloud)}
  return {create,get,prefix};
});
