/* Private object storage adapter. Uses the inspected WorkBuddy SDK contract;
   no new tables, public bucket, credentials, or provider changes. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ZhiliaoLibraryStorage=api;})(typeof window==='object'?window:this,()=>{
  'use strict';
  const extensions=['pdf','epub','txt'],validId=id=>/^[a-f0-9]{64}$/.test(id);
  function unwrap(result){if(result.error){const e=Error(result.error.message||'云端请求失败');e.status=result.error.status||result.error.statusCode;e.kind=result.error.kind;e.code=result.error.code;throw e;}return result.data;}
  // A storage/network failure does not erase a successfully identified account.
  function failure(error,authenticated=false){
    const loginRequired=error.code==='AUTH_REQUIRED'||error.status===401||error.kind==='unauthenticated';
    const denied=error.status===403||error.kind==='permission-denied';
    const network=error instanceof TypeError||error.kind==='network'||/failed to fetch|networkerror|network request failed/i.test(error.message||'');
    return {loginRequired,accountText:loginRequired?'登录账号后使用个人云端书架':authenticated?'账号已登录 · 云端书架暂不可用':'账号状态暂未确认',
      message:loginRequired?'登录会话未就绪或已失效，请登录后重新读取书架。':denied?'当前账号的云存储访问被拒绝，请核验私有文件权限后重试。':network?(authenticated?'账号已登录，但书架未能连接云存储。':'暂时无法确认账号或连接云存储。')+' 请检查网络及云端跨域配置，恢复后点击刷新；无需反复登录。':(error.message||'云端读取失败')+'。请点击刷新重试；已有云端书籍不会被清除。'};
  }
  function create(cloud){
    async function user(){const session=unwrap(await cloud.auth.getSession());if(!session?.user?.id){const error=Error('请先登录账号，再打开云端书架。');error.code='AUTH_REQUIRED';throw error;}return session.user;}
    async function check(owner){const current=await user();if(current.id!==owner)throw Error('账号已切换，请重新读取书架。');return current;}
    function path(owner,relative){return cloud.storage.userPath(owner,'library-v1/'+relative);}
    async function json(owner,relative){const blob=unwrap(await cloud.storage.download(path(owner,relative)));if(blob.size>65536)throw Error('书籍信息文件过大。');return JSON.parse(await blob.text());}
    async function put(owner,relative,value,upsert=false){await check(owner);return unwrap(await cloud.storage.upload(path(owner,relative),new Blob([JSON.stringify(value)],{type:'application/json'}),{upsert,contentType:'application/json'}));}
    async function list(){
      const owner=(await user()).id,entries=[];
      for(let offset=0;;offset+=100){const page=unwrap(await cloud.storage.list(path(owner,'books'),{limit:100,offset,sortBy:{column:'name',order:'asc'}}));if(!Array.isArray(page))throw Error('云端书架返回格式异常。');entries.push(...page);if(page.length<100)break;if(entries.length>=10000)throw Error('书架条目过多，请联系维护者分批读取。');}
      const books=[],warnings=[];
      // Bound metadata requests; a damaged book must not erase other books.
      for(let i=0;i<entries.length;i+=5)await Promise.all(entries.slice(i,i+5).map(async entry=>{
        const id=String(entry.name||'').replace(/\.json$/,'');if(!validId(id)||entry.name!==id+'.json')return;
        try{const book=await json(owner,'books/'+entry.name);if(!extensions.includes(book.extension)||book.id!==id)throw Error('信息无效');books.push({...book,title:String(book.title||'未命名').slice(0,180),owner});}catch(error){warnings.push('一本书的信息未能读取：'+error.message);}
      }));
      await check(owner);return {owner,books,warnings};
    }
    // Per-book immutable streams. The newest observed revision, not a device clock,
    // determines the next revision. Concurrent siblings tie-break by UUID.
    function coordinates(value){
      const {locator,scroll=0}=value;
      if(!Number.isInteger(locator)||locator<0||locator>100000||!Number.isFinite(scroll)||scroll<0||scroll>1)
        throw Error('阅读位置格式异常。');
      return {locator,scroll};
    }
    const folder=(book,kind)=>'reading-v2/'+book.id+'/'+kind;
    async function latest(book,kind){
      if(!validId(book.id)||!extensions.includes(book.extension))throw Error('书籍标识无效。');
      await check(book.owner);
      const dir=folder(book,kind);
      const rows=unwrap(await cloud.storage.list(path(book.owner,dir),{offset:0,limit:2,sortBy:{column:'name',order:'desc'}}));
      await check(book.owner);
      if(!Array.isArray(rows))throw Error('阅读记录列表异常。');
      if(!rows.length)return null;
      const name=rows[0].name;
      if(!/^\d{12}-[0-9a-f-]{36}\.json$/.test(name)||rows.length>1&&rows[1].name>name)
        throw Error('阅读记录排序或名称异常，请刷新重试。');
      const entry=await json(book.owner,dir+'/'+name);
      await check(book.owner);
      if(entry.version!==2||entry.book_id!==book.id||entry.owner!==book.owner||
         entry.kind!==kind||entry.extension!==book.extension||entry.key!==name||!Number.isFinite(Date.parse(entry.updated_at)))
        throw Error('阅读记录与当前书籍不匹配。');
      coordinates(entry);
      return entry;
    }
    async function append(book,kind,value,expected){
      const point=coordinates(value),prev=await latest(book,kind);
      if(kind==='progress'&&prev&&prev.locator===point.locator&&prev.scroll===point.scroll)return prev;
      if(kind==='progress'&&expected!==undefined&&(prev?.key??null)!==expected){
        if(!prev||expected&&prev.key<expected)throw Error('尚未读到已确认的版本，请稍后重试。');
        throw Object.assign(Error('云端位置已更新，请选择阅读位置。'),{remote:prev});
      }
      const revision=prev?Number(prev.key.slice(0,12))+1:1;
      if(revision>999999999999)throw Error('阅读记录数量超过上限。');
      const key=String(revision).padStart(12,'0')+'-'+crypto.randomUUID()+'.json';
      const entry={version:2,key,kind,owner:book.owner,book_id:book.id,extension:book.extension,
        ...point,updated_at:new Date().toISOString()};
      const relative=folder(book,kind)+'/'+key;
      try{await put(book.owner,relative,entry,false);}
      catch(error){
        await check(book.owner);
        if(!unwrap(await cloud.storage.exists(path(book.owner,relative))))throw error;
        if(JSON.stringify(await json(book.owner,relative))!==JSON.stringify(entry))throw error;
      }
      await check(book.owner);
      return entry;
    }
    return {user,list,
      async upload(file,details){
        const owner=(await user()).id;if(!extensions.includes(details.extension)||!validId(details.id))throw Error('文件信息无效。');
        const existing=unwrap(await cloud.storage.exists(path(owner,'books/'+details.id+'.json')));
        if(existing){const book=await json(owner,'books/'+details.id+'.json');await check(owner);return {...book,owner};}
        const filePath=path(owner,'files/'+details.id+'.'+details.extension);
        // Immutable content-addressed file: retry may safely finish metadata
        // after a lost connection; other devices cannot create duplicates.
        await check(owner);if(!unwrap(await cloud.storage.exists(filePath)))unwrap(await cloud.storage.upload(filePath,file,{upsert:false,contentType:details.extension==='pdf'?'application/pdf':details.extension==='epub'?'application/epub+zip':'text/plain'}));
        const book={version:1,id:details.id,title:details.title,extension:details.extension,size:file.size,createdAt:new Date().toISOString()};
        await put(owner,'books/'+book.id+'.json',book,false);await check(owner);return {...book,owner};
      },
      async file(book){await check(book.owner);if(!validId(book.id)||!extensions.includes(book.extension))throw Error('书籍标识无效。');const blob=unwrap(await cloud.storage.download(path(book.owner,'files/'+book.id+'.'+book.extension)));await check(book.owner);return blob;},
      async progress(book,withKey=false){
        const event=await latest(book,'progress');
        if(event)return withKey?{...coordinates(event),key:event.key}:coordinates(event);
        const relative='progress/'+book.id+'.json';
        const exists=unwrap(await cloud.storage.exists(path(book.owner,relative)));
        if(typeof exists!=='boolean')throw Error('旧进度状态未确认。');
        const value=exists?await json(book.owner,relative):{locator:0,scroll:0};
        await check(book.owner);
        return withKey?{...coordinates(value),key:null}:coordinates(value);
      },
      save:(book,value,expected)=>append(book,'progress',value,expected),
      bookmark:book=>latest(book,'bookmark'),
      saveBookmark:(book,value)=>append(book,'bookmark',value)
    };
  }
  return {create,failure};
});
