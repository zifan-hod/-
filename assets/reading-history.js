/* Reader evidence only. Time intervals are half-open, in epoch milliseconds. */
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./cloud-client'):root.ZhiliaoCloudClient);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ZhiliaoReadingHistory=api;
})(globalThis,client=>{
  'use strict';
  const idle=120000,folder='library-v1/history-v1',uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
  function clock(emit){
    let start=null,last=null,previous=null;
    function update(now,action){
      if(start!==null){
        // Discard unobserved gaps (sleep or a suspended event loop).
        const gap=now<previous||now-previous>15000;
        const end=gap?previous:Math.min(now,last+idle);
        if(gap||action==='pause'||now>=last+idle||end-start>=60000){
          if(end>start)emit(start,end);
          start=gap||action==='pause'||now>=last+idle?null:end;
        }
      }
      if(action==='activity'){last=now;if(start===null)start=now;}
      previous=now;
      return start!==null;
    }
    return update;
  }
  function validate(e,owner){
    if(!owner||e.owner!==owner||e.version!==1||!uuid.test(e.id)||!uuid.test(e.session)||
       !/^[a-f0-9]{64}$/.test(e.book)||!['open','interval','finished','reopen'].includes(e.kind)||
       !Number.isSafeInteger(e.at)||e.at<=0||e.at>8640000000000000||
       (e.kind==='interval'&&(!Number.isSafeInteger(e.start)||e.start<=0||e.start>=e.at||e.at-e.start>idle)))
      throw Error('阅读足迹格式异常，请重新读取。');
    return e;
  }
  function day(t){
    const d=new Date(t);
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  }
  function summary(owner,events,notes,now=Date.now()){
    const timeline=[],books=new Map(),seen=new Set(),ranges=[],days=new Map();
    for(const e of events){
      validate(e,owner);
      if(seen.has(e.id))continue;
      seen.add(e.id);
      if(!books.has(e.book))books.set(e.book,{id:e.book,last:0,opens:0,active:false,finished:false});
      const b=books.get(e.book);
      if(e.kind==='interval'){ranges.push([e.start,e.at]);b.active=true;}
      if(e.kind==='open'){b.opens++;timeline.push(e);}
      if(e.kind==='finished'||e.kind==='reopen'){
        const order=String(e.at).padStart(16,'0')+e.id;
        if(!b.order||order>b.order){b.order=order;b.finished=e.kind==='finished';}
      }
      if(e.kind==='open'||e.kind==='interval')b.last=Math.max(b.last,e.at);
    }
    let total=0,end=0;
    for(const [from,to] of ranges.sort((a,b)=>a[0]-b[0])){
      let t=Math.max(from,end);end=Math.max(end,to);
      while(t<to){
        const d=new Date(t),next=Math.min(to,new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime());
        const key=day(t);days.set(key,(days.get(key)||0)+next-t);total+=next-t;t=next;
      }
    }
    const week=Array.from({length:7},(_,i)=>{
      const d=new Date(now);d.setDate(d.getDate()-6+i);const date=day(d);
      return {date,ms:days.get(date)||0};
    });
    const ids=new Set(),quotes=new Set(),topics=new Set();
    for(const n of notes){
      if(n.owner_id!==owner)throw Error('笔记账号已变化');
      ids.add(n.note_id);if(n.quote.trim())quotes.add(n.note_id);
      n.knowledge_ids.forEach(id=>topics.add(id));
    }
    const recent=[...books.values()].sort((a,b)=>b.last-a.last);
    return {total,days:days.size,byDay:days,timeline:timeline.sort((a,b)=>b.at-a.at),week,recent,active:recent.filter(b=>b.active).length,
      finished:recent.filter(b=>b.finished).length,notes:ids.size,quotes:quotes.size,topics:topics.size};
  }
  function create(cloud,getStorage,namespace){
    const prefix=owner=>'zhiliao.history.v1.'+encodeURIComponent(namespace)+'.'+encodeURIComponent(owner)+'.';
    const path=(owner,name)=>cloud.storage.userPath(owner,folder+(name?'/'+name:''));
    function unwrap(r){if(r.error)throw Error('阅读足迹同步失败');return r.data;}
    async function check(owner){
      if(!owner||unwrap(await cloud.auth.getSession())?.user?.id!==owner)throw Error('请重新确认账号');
    }
    function pending(owner){
      const storage=getStorage(),keys=[],p=prefix(owner);
      for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith(p))keys.push(key);}
      return keys.flatMap(key=>{
        const raw=storage.getItem(key);if(!raw)return [];
        const event=validate(JSON.parse(raw),owner);
        if(key!==p+event.id)throw Error('本机记录标识异常');
        return [event];
      });
    }
    function enqueue(event){
      validate(event,event.owner);
      const storage=getStorage(),key=prefix(event.owner)+event.id,raw=JSON.stringify(event);
      storage.setItem(key,raw);if(storage.getItem(key)!==raw)throw Error('本机保存失败');
    }
    const queues=new Map();
    function sync(owner){
      const job=(queues.get(owner)||Promise.resolve()).catch(()=>{}).then(async()=>{
        for(const e of pending(owner)){
          await check(owner);
          const target=path(owner,e.id+'.json'),raw=JSON.stringify(e);
          try{unwrap(await cloud.storage.upload(target,new Blob([raw],{type:'application/json'}),{upsert:false,contentType:'application/json'}));}
          catch(error){
            await check(owner);
            if(!unwrap(await cloud.storage.exists(target))||await unwrap(await cloud.storage.download(target)).text()!==raw)throw error;
          }
          await check(owner);
          getStorage().removeItem(prefix(owner)+e.id);
        }
      }).finally(()=>{if(queues.get(owner)===job)queues.delete(owner);});
      queues.set(owner,job);return job;
    }
    const index=client.eventIndex(cloud.storage,check);
    function list(owner){
      return index.scan(owner,path(owner),name=>{
        if(!name.endsWith('.json')||!uuid.test(name.slice(0,-5)))throw Error('足迹列表异常');
        return true;
      },async name=>{
        const blob=unwrap(await cloud.storage.download(path(owner,name)));
        if(blob.size>2048)throw Error('足迹文件异常');
        const e=validate(JSON.parse(await blob.text()),owner);
        if(name!==e.id+'.json')throw Error('足迹标识不匹配');
        return e;
      });
    }
    return {reset:index.reset,list,sync,enqueue,pending};
  }
  return {create,clock,summary};
});
