/* Official SDK client, reused within this document.
   Only normalize headers on SDK-generated Storage requests; no REST protocol,
   credential copying, global fetch override, or non-Storage request changes. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ZhiliaoCloudClient=api;})(typeof globalThis==='object'?globalThis:this,()=>{
  'use strict';
  function storageTransport(config,send){
    const endpoint=new URL(config.endpoint),base=endpoint.pathname.replace(/\/$/,'')+'/.cloud/storage/';
    return (input,init)=>{
      const url=new URL(typeof input==='string'||input instanceof URL?String(input):input.url);
      if(url.origin!==endpoint.origin||!url.pathname.startsWith(base))return send(input,init);
      const headers=new Headers(init?.headers||(typeof Request!=='undefined'&&input instanceof Request?input.headers:undefined));
      headers.delete('x-client-info');
      // Verified against this service: omitted false preserves create-only 409.
      // Never strip true: it expresses a business overwrite, not telemetry.
      if(headers.get('x-upsert')==='false')headers.delete('x-upsert');
      return send(input,{...init,headers});
    };
  }
  // Only for append-only JSON event directories. A listing is always authoritative.
  const rawLists=new WeakMap();
  function eventIndex(storage,check,capacity=25000){
    let current,cache=new Map(),generation=0;
    function reset(){current=null;cache.clear();generation++;}
    async function scan(owner,prefix,accept,read){
      if(current!==owner){reset();current=owner;}
      const token=generation,seen=new Set(),cursors=new Set(),events=[];
      const base=prefix.replace(/\/$/,'')+'/',sortBy={column:'name',order:'asc'};
      const list=rawLists.get(storage)||storage.list.bind(storage);
      async function guard(){
        await check(owner);
        if(token!==generation)throw Error('阅读账号已变化');
      }
      let cursor,offset=0;
      for(;;){
        await guard();
        const result=cursor?await storage.listPage({prefix,limit:100,cursor,sortBy,with_delimiter:false}):
          await list(prefix,{limit:100,offset,sortBy});
        if(result.error)throw result.error;
        const page=result.data,array=Array.isArray(page),rows=array?page:page?.objects;
        if(!Array.isArray(rows)||(array?!!cursor:offset!==0||!Array.isArray(page.folders)||page.folders.length||typeof page.hasNext!=='boolean'))
          throw Error('无法确认完整阅读目录');
        const missing=[];
        for(const row of rows){
          const key=row?.name,name=typeof key==='string'&&key.startsWith(base)?key.slice(base.length):key;
          if(typeof name!=='string'||name.includes('/')||seen.has(name))throw Error('阅读目录发生变化，请重试');
          seen.add(name);
          if(!accept(name))continue;
          const stamp=JSON.stringify([row.id,row.updated_at,row.updatedAt,row.etag,row.size]);
          const hit=cache.get(name);
          const slot=events.length;events.push(null);
          if(hit?.stamp===stamp)events[slot]=structuredClone(hit.value);
          else missing.push({name,stamp,slot});
        }
        for(let i=0;i<missing.length;i+=5){
          await guard();
          const batch=await Promise.all(missing.slice(i,i+5).map(async item=>({...item,value:await read(item.name)})));
          await guard();
          for(const item of batch){
            events[item.slot]=item.value;
            if(cache.size>=capacity&&!cache.has(item.name))continue;
            cache.set(item.name,{stamp:item.stamp,value:structuredClone(item.value)});
          }
        }
        if(array){if(rows.length<100)break;offset+=rows.length;continue;}
        if(!page.hasNext)break;
        cursor=page.nextCursor;
        if(!storage.listPage||typeof cursor!=='string'||!cursor||cursors.has(cursor))throw Error('阅读目录分页异常');
        cursors.add(cursor);
      }
      await guard();
      for(const name of cache.keys())if(!seen.has(name))cache.delete(name);
      return events;
    }
    return {scan,reset};
  }
  function createProvider(sdk,send){
    const cache=new Map();
    return {get(config){
      const key=JSON.stringify([config.endpoint,config.oauthRelayBaseUrl||'',config.publishableKey]);
      if(cache.has(key))return cache.get(key);
      const cloud=sdk.createWorkBuddyCloud({...config,fetch:storageTransport(config,send)});
      // SDK HEAD returns an error for a missing object on this platform. Only
      // 404 means absent; auth, quota and network errors must still propagate.
      if(cloud.storage?.exists){const exists=cloud.storage.exists.bind(cloud.storage);cloud.storage.exists=async path=>{
        const result=await exists(path);return Number(result.error?.status||result.error?.statusCode)===404?{data:false,error:null}:result;
      };}
      if(cloud.storage?.list){const list=cloud.storage.list.bind(cloud.storage),listPage=cloud.storage.listPage?.bind(cloud.storage);
        rawLists.set(cloud.storage,list);
        cloud.storage.list=async(prefix,options={})=>{
          const result=await list(prefix,options);if(result.error||Array.isArray(result.data))return result;
          // This gateway returns cursor envelopes and ignores offset. Never
          // present its first page as a complete offset-list response.
          const rows=[],seen=new Set();let page=result.data;
          while(true){
            if(!page||!Array.isArray(page.objects)||!Array.isArray(page.folders)||typeof page.hasNext!=='boolean')return {data:null,error:{message:'云端Storage列表格式不受支持，请保留数据并联系维护者。'}};
            rows.push(...page.objects);if(rows.length>20000)return {data:null,error:{message:'云端目录过大，当前不能确认完整列表。'}};
            if(!page.hasNext)break;
            if(!listPage||typeof page.nextCursor!=='string'||!page.nextCursor||seen.has(page.nextCursor))return {data:null,error:{message:'云端列表缺少有效分页游标，未显示不完整结果。'}};
            seen.add(page.nextCursor);const next=await listPage({prefix,limit:options.limit||100,cursor:page.nextCursor,sortBy:options.sortBy,with_delimiter:false});if(next.error)return next;page=next.data;
          }
          const base=String(prefix).replace(/\/$/,'')+'/';
          if(rows.some(row=>typeof row.name!=='string'||/^(users|shared)\//.test(row.name)&&!row.name.startsWith(base)))return {data:null,error:{message:'云端目录包含不属于当前前缀的对象。'}};
          const normalized=rows.map(row=>({...row,name:row.name.startsWith(base)?row.name.slice(base.length):row.name}));
          const offset=options.offset||0;return {data:normalized.slice(offset,offset+(options.limit||100)),error:null};
        };
      }
      cache.set(key,cloud);return cloud;
    }};
  }
  let provider;
  function get(config){
    if(!globalThis.WorkBuddyCloud)throw Error('云服务SDK尚未加载。');
    if(!provider)provider=createProvider(globalThis.WorkBuddyCloud,globalThis.fetch.bind(globalThis));
    return provider.get(config);
  }
  return {get,createProvider,storageTransport,eventIndex};
});
