(() => {
  'use strict';
  const $=id=>document.getElementById(id),formats=window.ZhiliaoLibraryFormats;
  const emptyDescription=$('libraryEmpty').querySelector('p').textContent;
  let store,owner=null,books=[],selected=null,content=null,objectURL=null,position={locator:0,scroll:0},epoch=0,renderEpoch=0,dirty=false,saveTimer=null,pendingFiles=[],saving=Promise.resolve();
  const status=(message,error=false)=>{$('libraryStatus').textContent=message;$('libraryStatus').classList.toggle('is-error',error)};
  let bookmark=null,notes;
  const footprints=window.mountReadingHistory({account:()=>owner,books:()=>books,notes:()=>notes,open:openBook});
  function jump(n){
    if(!selected||n.book_id!==selected.id||n.owner_id!==selected.owner)return;
    if(selected.extension==='pdf'){$('pdfPage').value=String(n.locator);$('locatePage').click();}
    else return chapter(n.locator,n.scroll,false);
  }
  const drawer=window.mountReadingNotes({book:()=>selected,client:()=>notes,jump,
    point:()=>selected.extension==='pdf'?{locator:Math.max(1,Math.min(100000,Math.floor(Number($('pdfPage').value)||1))),scroll:0}:{...position}});
  async function openNote(bookId,eventId){
    await connecting;
    if(!notes||!await leave())return;
    if(selected)clearReader();
    try{
      const n=await notes.get(bookId,eventId);
      if(owner!==n.owner_id||!books.some(b=>b.id===bookId))await refresh();
      const b=books.find(b=>b.id===bookId&&b.owner===n.owner_id);
      if(!b)throw Error();
      await openBook(b,n);
    }catch(_){status('笔记或原书暂时无法读取，请确认账号后重试。',true);}
  }
  function panel(show,contents=false){
    $('readerEntries').hidden=!contents;
    $('readingPanel').classList.toggle('contents',contents);
    $('readerContents').setAttribute('aria-expanded',String(show&&contents));
    $('readingPanel').hidden=!show;
    $('readerTools').setAttribute('aria-expanded',String(show&&!contents));
  }
  function fold(value){
    panel(false);
    $('readerBar').hidden=value;
    $('restoreReader').hidden=!value;
  }
  new MutationObserver(()=>{
    $('saveState').classList.toggle('saved',$('saveState').textContent==='阅读位置已保存到云端');
  }).observe($('saveState'),{childList:true});
  $('readerTools').onclick=()=>panel($('readerTools').getAttribute('aria-expanded')!=='true');
  let pdfFile=null,outlineJob=null,pageCount=0;
  async function loadOutline(file){
    const lib=await import('./pdfjs-6.5.438/pdf.min.js');
    if(file!==pdfFile)return;
    lib.GlobalWorkerOptions.workerSrc=new URL('assets/pdfjs-6.5.438/pdf.worker.min.js',document.baseURI).href;
    const data=await file.arrayBuffer();
    if(file!==pdfFile)return;
    const task=lib.getDocument({data,isEvalSupported:false,useWorkerFetch:false});
    try{
      const doc=await task.promise;
      if(file!==pdfFile)return;
      pageCount=doc.numPages;
      for(const id of ['jumpPdf','pdfPage'])$(id).max=String(pageCount);
      const stack=(await doc.getOutline()||[]).map(item=>({item,depth:0})).reverse();
      const fragment=document.createDocumentFragment();
      let valid=0;
      while(stack.length){
        if(file!==pdfFile)return;
        const {item,depth}=stack.pop();
        for(let i=item.items.length-1;i>=0;i--)stack.push({item:item.items[i],depth:depth+1});
        const link=document.createElement('button');
        link.type='button';link.textContent=item.title||'未命名章节';
        link.style.paddingLeft=10+Math.min(depth,5)*12+'px';
        link.disabled=true;
        try{
          const dest=typeof item.dest==='string'?await doc.getDestination(item.dest):item.dest;
          if(Array.isArray(dest)&&dest[0]!=null){
            const n=1+(Number.isInteger(dest[0])?dest[0]:await doc.getPageIndex(dest[0]));
            if(Number.isInteger(n)&&n>=1&&n<=pageCount){
              link.disabled=false;link.dataset.page=String(n);
              link.onclick=()=>goPage(n);valid++;
              const page=document.createElement('small');page.textContent=n;link.append(page);
            }
          }
        }catch(_){/* Unresolved or external destinations are not followed. */}
        fragment.append(link);
      }
      if(file!==pdfFile)return;
      $('pdfOutline').replaceChildren(fragment);
      $('outlineStatus').textContent='共 '+pageCount+' 页 · '+(valid?'点击目录跳转':'没有可跳转的内置目录，请输入页码。');
    }finally{await task.destroy();}
  }
  $('readerContents').onclick=()=>{
    if(!$('readerEntries').hidden){panel(false);return;}
    if(!pdfFile)return;
    panel(true,true);
    $('jumpPdf').value=$('pdfPage').value;
    if(outlineJob)return;
    const file=pdfFile;
    $('outlineStatus').textContent='正在读取 PDF 目录…';
    outlineJob=loadOutline(file).catch(()=>{
      if(file!==pdfFile)return;
      outlineJob=null;$('outlineStatus').textContent='目录读取失败，可以输入页码或重新打开目录。';
    });
  };
  function goPage(n,mark=true){
    if(!pdfFile)return;
    if(!Number.isInteger(n)||n<1||n>(pageCount||100000)){
      const input=$('readerEntries').hidden?$('pdfPage'):$('jumpPdf');
      input.setCustomValidity('请填写有效页码'+(pageCount?'（1 至 '+pageCount+'）':''));
      input.reportValidity();input.setCustomValidity('');return;
    }
    // The native viewer can ignore a fragment-only navigation. Give the
    // existing private Blob a fresh URL, without another cloud download.
    const old=objectURL;
    objectURL=URL.createObjectURL(pdfFile);
    $('pdfViewer').src=objectURL+'#page='+n;
    URL.revokeObjectURL(old);
    $('pdfPage').value=String(n);position={locator:n,scroll:0};if(mark&&!progressUnavailable)changed();panel(false);
  }
  $('jumpPdfButton').onclick=()=>goPage($('jumpPdf').valueAsNumber);
  $('jumpPdf').onkeydown=e=>{if(e.key==='Enter')$('jumpPdfButton').click()};
  $('foldReader').onclick=()=>{fold(true);$('restoreReader').focus()};
  $('restoreReader').onclick=()=>{fold(false);$('readerTools').focus()};
  document.addEventListener('pointerdown',e=>{if(!$('readerDock').contains(e.target))panel(false)});
  $('pdfViewer').addEventListener('focus',()=>panel(false));
  $('openReadingNotes').addEventListener('click',()=>panel(false));
  $('pdfPage').addEventListener('keydown',e=>{if(e.key==='Enter')$('locatePage').click()});
  function readerMode(value){fold(false);document.body.classList.toggle('reader-open',value);document.querySelector('.library-shell').inert=value;try{if(window.parent!==window)window.parent.ZhiliaoPortal?.readerMode(value)}catch(_){};}
  const bookmarkKey=book=>'zhiliao.reader.bookmark.v1.'+encodeURIComponent(book.owner)+'.'+book.id;
  let opening=0,bookmarkRun=0,savingCount=0,restoring=false,lastSave=0,progressUnavailable=false;
  function showMark(value,label){
    bookmark=value;$('gotoBookmark').disabled=!value;
    const place=!value?'':selected.extension==='pdf'?'第 '+Math.max(1,value.locator)+' 页':content.chapters[value.locator]?.title;
    $('bookmarkStatus').textContent=label+(place?' · '+place:'');
  }
  async function loadBookmark(book){
    const run=++bookmarkRun;
    showMark(null,'正在读取书签…');
    let local=null,invalid=false;
    try{
      const raw=localStorage.getItem(bookmarkKey(book));
      if(raw){
        const v=JSON.parse(raw);
        if(v.version!==1||v.owner!==book.owner||v.book_id!==book.id||v.extension!==book.extension||
          !Number.isInteger(v.locator)||v.locator<0||v.locator>100000||!Number.isFinite(v.scroll)||v.scroll<0||v.scroll>1)throw Error();
        local=v;showMark(v,'本机书签');
      }
    }catch(_){invalid=true;}
    try{
      const remote=await store.bookmark(book);
      if(run!==bookmarkRun||selected!==book)return;
      if(local?.pending)showMark(local,'本机书签未同步 · 点击重试');
      else if(remote)showMark(remote,local?.key===remote.key?'本机书签 · 已同步':'云端书签');
      else if(!local)showMark(null,invalid?'本机书签读取异常，原记录已保留。':'保存书签后可在其他设备返回此处。');
    }catch(_){if(run===bookmarkRun&&selected===book)showMark(local,local?'本机书签 · 云端读取失败':'云端书签读取失败，可重新打开重试');}
    if(run===bookmarkRun&&selected===book)$('retryBookmark').hidden=!local?.pending;
  }
  function importEnabled(value){$('showHistory').disabled=!value;$('bookFiles').disabled=!value;document.querySelector('.import-button').classList.toggle('is-disabled',!value);}
  let revision=null,remote=null,checking=null,active=true,syncTimer;
  function offer(point){
    remote=point;clearTimeout(saveTimer);
    $('syncChoice').hidden=!point;
    if(!point){$('syncDetail').textContent='';return;}
    const place=selected.extension==='pdf'?'第 '+point.locator+' 页':(content.chapters[point.locator]?.title||'章节')+' · '+Math.round(point.scroll*100)+'%';
    $('syncDetail').textContent='云端位置已更新 · '+place+(dirty?'。前往将放弃本机未保存的位置。':'');
  }
  async function checkProgress(manual=false){
    if(!selected||!active||document.hidden)return;
    if(manual)clearTimeout(syncTimer);
    if(savingCount||restoring){
      if(manual)$('saveState').textContent='正在处理当前位置，请稍后再检查。';
      return;
    }
    // A manual request supersedes an unfinished background read, including
    // an offline request whose response has not arrived yet.
    if(checking&&!manual)return;
    if(manual)$('saveState').textContent='正在核对云端进度…';
    const book=selected,token=epoch,base=revision,run={};
    checking=run;
    try{
      const point=await store.progress(book,true);
      if(checking!==run||token!==epoch||book!==selected||base!==revision||savingCount)return;
      if(base&&(!point.key||point.key<base))throw Error();
      const recovering=progressUnavailable;
      progressUnavailable=false;$('saveProgress').disabled=false;
      if((point.key!==base||recovering)&&(point.locator!==position.locator||Math.abs(point.scroll-position.scroll)>.00001)){
        offer(point);$('saveState').textContent='';return;
      }
      revision=point.key;offer(null);
      if(manual||recovering||$('saveState').textContent.startsWith('暂时无法核对'))
        $('saveState').textContent=dirty?'已核对云端进度，本机位置待保存':'已核对云端进度';
    }catch(_){
      if(manual&&checking===run&&selected===book)$('saveState').textContent='暂时无法核对云端位置，请稍后重试。';
    }finally{if(checking===run)checking=null;}
  }
  function scheduleCheck(){
    clearTimeout(syncTimer);
    if(selected&&active&&!document.hidden)syncTimer=setTimeout(()=>checkProgress(),350);
  }
  $('checkProgress').onclick=()=>checkProgress(true);
  $('keepPosition').onclick=()=>{
    if(!remote||savingCount)return;
    revision=remote.key;offer(null);$('retrySave').hidden=true;
    if(dirty)changed();else $('saveState').textContent='已保留当前位置，云端记录未变更';
  };
  $('takePosition').onclick=async()=>{
    if(!remote||savingCount)return;
    const point=remote,book=selected;
    clearTimeout(saveTimer);
    if(book.extension==='pdf')goPage(point.locator,false);
    else if(!await chapter(point.locator,point.scroll,false))return;
    if(book!==selected||remote!==point)return;
    revision=point.key;dirty=false;offer(null);panel(false);
    $('retrySave').hidden=true;$('saveState').textContent='已恢复云端进度';
  };
  function clearReader(){clearTimeout(syncTimer);checking=null;revision=null;offer(null);pdfFile=null;outlineJob=null;pageCount=0;$('pdfOutline').replaceChildren();$('outlineStatus').textContent='';$('jumpPdf').max=$('pdfPage').max='100000';footprints.stop();drawer.clear();++bookmarkRun;restoring=false;lastSave=0;progressUnavailable=false;saving=Promise.resolve();savingCount=0;$('saveBookmark').disabled=false;$('retryBookmark').hidden=true;clearTimeout(saveTimer);++renderEpoch;if(objectURL)URL.revokeObjectURL(objectURL);objectURL=null;selected=null;content=null;bookmark=null;dirty=false;$('reader').hidden=true;readerMode(false);$('readingText').textContent='';$('pdfViewer').removeAttribute('src');$('saveState').textContent='';$('retrySave').hidden=true;}
  function resetIndex(){
    $('bookSearch').value='';$('bookFormat').value='';$('bookOrder').value='recent';$('matchCount').textContent='';
  }
  function invalidate(){resetIndex();++epoch;footprints.reset();clearReader();owner=null;books=[];pendingFiles=[];$('retryUpload').hidden=true;$('bookGrid').replaceChildren();$('bookCount').textContent='';importEnabled(false);}
  function render(){
    if(!owner)return;
    const query=$('bookSearch').value.trim().toLowerCase(),format=$('bookFormat').value;
    const visible=books.filter(book=>(!format||book.extension===format)&&book.title.toLowerCase().includes(query));
    if($('bookOrder').value==='title')visible.sort((a,b)=>a.title.localeCompare(b.title,'zh-CN',{numeric:true}));
    $('matchCount').textContent=query||format?'找到 '+visible.length+' 本':'';
    $('bookGrid').replaceChildren(...visible.map(book=>{
      const card=document.createElement('article');card.className='book-card';
      const button=document.createElement('button');button.type='button';button.className='book-cover';button.dataset.bookId=book.id;button.style.setProperty('--cover',['#4c6452','#8c7958','#676d64','#876c5b','#657a72'][parseInt(book.id.slice(0,2),16)%5]);button.setAttribute('aria-label','阅读 '+book.title);
      const edition=document.createElement('small');edition.textContent='知了  ·  藏书';const title=document.createElement('strong');title.textContent=book.title;const format=document.createElement('small');format.textContent=book.extension.toUpperCase()+' / 云端私藏';button.append(edition,title,format);button.onclick=()=>openBook(book);
      const note=document.createElement('p');note.textContent=(book.size<104858?Math.ceil(book.size/1024)+' KB':(book.size/1048576).toFixed(1)+' MB')+' · '+new Date(book.createdAt).toLocaleDateString();card.append(button,note);return card;
    }));
    $('bookCount').textContent=books.length?'· '+books.length+' 本':'';
    $('libraryEmpty').hidden=!!visible.length;
    $('libraryEmpty').querySelector('h2').textContent=query||format?'没有匹配的书。':'给自己留一处阅读的地方。';
    $('libraryEmpty').querySelector('p').textContent=query||format?'试试其他书名，或切换为全部格式。':emptyDescription;
  }
  async function refresh(){
    if(!store){await connect();return;}const token=++epoch;let authenticated=false;importEnabled(false);$('refresh').disabled=true;$('login').hidden=true;$('libraryEmpty').hidden=true;status('正在读取云端书架…');
    try{
      const current=await store.user();if(token!==epoch)return;authenticated=true;if(owner!==current.id){resetIndex();footprints.reset();clearReader();books=[];$('bookGrid').replaceChildren();}owner=current.id;footprints.retry(owner);
      const result=await store.list();if(token!==epoch)return;books=result.books.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));$('accountState').textContent='个人私有空间 · 登录账号后跨设备读取';$('login').hidden=true;render();importEnabled(true);status(result.warnings.length?result.warnings.join('；'):'书籍已从当前账号的私有云空间读取。阅读位置请以阅读器内的保存状态为准。',!!result.warnings.length);
    }catch(error){if(token!==epoch)return;const state=window.ZhiliaoLibraryStorage.failure(error,authenticated);invalidate();$('libraryEmpty').hidden=!state.loginRequired;if(state.loginRequired){$('libraryEmpty').querySelector('h2').textContent='登录，打开自己的阅读空间。';$('libraryEmpty').querySelector('p').textContent='自己的书，自己的阅读节奏。登录后即可查看藏书和继续阅读。';}$('accountState').textContent=state.accountText;$('login').hidden=!state.loginRequired;status(state.message,!state.loginRequired);}
    finally{$('refresh').disabled=false;}
  }
  async function importFiles(){
    if(!owner||!pendingFiles.length)return;importEnabled(false);$('retryUpload').hidden=true;
    const token=epoch;
    try{
      while(pendingFiles.length){const file=pendingFiles[0];status('正在校验并上传「'+file.name+'」…');const details=await formats.describe(file);if(token!==epoch)return;await store.upload(file,details);if(token!==epoch)return;pendingFiles.shift();}
      await refresh();status('导入完成，书籍已保存到账号私有云空间。');
    }catch(error){if(token!==epoch)return;status('导入未完成：'+error.message+'。可重试，已经上传成功的书籍会保留。',true);$('retryUpload').hidden=false;}
    finally{if(owner)importEnabled(true);$('bookFiles').value='';}
  }
  async function persist(){
    clearTimeout(saveTimer);
    if(remote){if(dirty)throw Error('请选择阅读位置');return;}
    if(!selected||!dirty)return saving;
    const book=selected,value={...position},token=epoch;
    if(progressUnavailable)throw Error('请先重新读取云端进度。');
    savingCount++;lastSave=Date.now();
    dirty=false;$('saveState').textContent='正在保存阅读位置…';
    const job=saving.catch(()=>{}).then(()=>{
      if(selected!==book||token!==epoch||remote)throw Error('当前进度需要重新确认');
      return store.save(book,value,revision);
    }).then(entry=>{
      if(token===epoch&&selected===book)revision=entry.key;
      if(token===epoch&&selected===book&&saving===job&&!dirty){$('saveState').textContent='阅读位置已保存到云端';$('retrySave').hidden=true;}}).catch(error=>{
      if(token===epoch&&selected===book&&error.remote)offer(error.remote);
      if(token===epoch&&selected===book&&saving===job){dirty=true;$('saveState').textContent='尚未保存：'+error.message;$('retrySave').hidden=false;}throw error;}).finally(()=>{if(selected===book)savingCount--;});
    saving=job;
    return saving;
  }
  function changed(){if(!selected||progressUnavailable)return;dirty=true;$('saveState').textContent='阅读位置待保存';clearTimeout(saveTimer);saveTimer=setTimeout(()=>persist().catch(()=>{}),Math.max(3500,lastSave+30000-Date.now()));}
  async function chapter(index,scroll=0,mark=true){
    if(!content||!selected)return;index=Math.max(0,Math.min(content.chapters.length-1,index));const token=++renderEpoch;
    restoring=true;$('readingText').textContent='正在打开章节…';
    try{const text=await content.chapter(index);if(token!==renderEpoch||!selected)return;$('readingText').textContent=text;position={locator:index,scroll};$('chapterSelect').value=String(index);$('prevChapter').disabled=index===0;$('nextChapter').disabled=index===content.chapters.length-1;
      // Apply the locator before a user can scroll or save the new chapter.
      const viewport=$('readingScroll');
      viewport.scrollTop=scroll*Math.max(0,viewport.scrollHeight-viewport.clientHeight);
      restoring=false;
      if(mark)changed();return true;
    }catch(error){if(token===renderEpoch){$('readingText').textContent='无法读取这一章：'+error.message;$('saveState').textContent='可选择其他章节或返回书架重试';}}
  }
  async function openBook(book,note=null){
    const token=epoch,request=++opening;status('正在下载并打开「'+book.title+'」…');
    try{
      const [blob,progress]=await Promise.all([store.file(book),store.progress(book,true).catch(()=>null)]);
      if(token!==epoch||request!==opening)return;
      if((await store.user()).id!==book.owner)throw Error('请重新确认账号。');
      const opened=await formats.open(blob,book.extension);if(token!==epoch||request!==opening)return;
      clearReader();selected=book;content=opened;revision=progress?.key??null;position=note?{locator:note.locator,scroll:note.scroll}:progress||{locator:0,scroll:0};progressUnavailable=!progress;
      $('saveProgress').disabled=!progress;
      if(!progress){$('saveState').textContent='进度读取失败，已暂停自动保存。请在书签与进度中检查云端进度。';}$('readingTitle').title=$('readingTitle').textContent=book.title;$('reader').hidden=false;readerMode(true);
      const pdf=opened.kind==='pdf';$('readerContents').hidden=!pdf;$('pdfViewer').hidden=!pdf;$('readingScroll').hidden=pdf;$('pdfPageLabel').hidden=!pdf;$('fontControl').hidden=pdf;
      for(const id of ['chapterSelect','prevChapter','nextChapter'])$(id).hidden=pdf;
      if(pdf){pdfFile=new Blob([blob],{type:'application/pdf'});objectURL=URL.createObjectURL(pdfFile);$('pdfPage').value=String(Math.max(1,position.locator||1));$('pdfViewer').src=objectURL+'#page='+$('pdfPage').value;$('readerHint').textContent='翻页后，请按 PDF 工具栏显示的页码填写，再保存进度、书签或笔记。页码不会自动跟随滚动。';}
      else{$('chapterSelect').replaceChildren(...opened.chapters.map((item,i)=>new Option(item.title,String(i))));$('readerHint').textContent=book.extension==='epub'?'EPUB 以轻量文本模式阅读；不运行书内脚本，不加载外部资源，图文排版请使用 PDF。':'阅读位置会尝试自动保存，请以保存提示为准。';if(!await chapter(position.locator,position.scroll,false))return;}
      if(selected!==book||token!==epoch)return;footprints.start(book);loadBookmark(book);$('readingTitle').focus();status('已打开「'+book.title+'」。');
    }catch(error){if(token===epoch&&request===opening)status('打开失败：'+error.message+'。请刷新后重试。',true);}
  }
  async function leave(){if(!selected)return true;if(!drawer.allow())return false;try{await persist();return true;}catch(_){return confirm('阅读位置尚未保存。仍然离开吗？书籍文件会继续保留在云端。');}}
  $('bookFormat').onchange=$('bookOrder').onchange=render;
  $('paperMode').onclick=()=>{
    const night=$('reader').classList.toggle('night');
    $('paperMode').setAttribute('aria-pressed',String(night));
  };
  $('bookFiles').onchange=()=>{pendingFiles=Array.from($('bookFiles').files);importFiles()};$('retryUpload').onclick=importFiles;$('bookSearch').oninput=render;$('refresh').onclick=refresh;
  $('login').onclick=()=>{try{if(window.parent!==window&&window.parent.ZhiliaoPortal?.requestLogin){window.parent.ZhiliaoPortal.requestLogin().catch(error=>status('登录页面未能打开：'+error.message,true));return;}}catch(_){}const url=new URL('index.html',location.href);const env=new URLSearchParams(location.search).get('env');if(env)url.searchParams.set('env',env);url.searchParams.set('auth','login');url.hash='/settings';location.href=url.href;};
  $('closeReader').onclick=async()=>{if(await leave())clearReader()};$('saveProgress').onclick=()=>{
    if(!selected||progressUnavailable)return;
    if(selected.extension==='pdf'){
      const page=$('pdfPage').valueAsNumber;
      if(!$('pdfPage').value||!$('pdfPage').reportValidity())return;
      position={locator:page,scroll:0};
    }
    else if(!restoring){
      const viewport=$('readingScroll');
      position.scroll=Math.max(0,Math.min(1,viewport.scrollTop/Math.max(1,viewport.scrollHeight-viewport.clientHeight)));
    }
    dirty=true;persist().catch(()=>{});
  };$('retrySave').onclick=()=>persist().catch(()=>{});
  async function saveMark(retry){
    if(!selected)return;
    const book=selected,run=++bookmarkRun;
    const value=retry?bookmark:{version:1,owner:book.owner,book_id:book.id,extension:book.extension,
      locator:book.extension==='pdf'?Math.max(1,Math.min(100000,Math.floor(Number($('pdfPage').value)||1))):position.locator,
      scroll:book.extension==='pdf'?0:Math.max(0,Math.min(1,position.scroll)),updated_at:new Date().toISOString(),pending:true};
    if(!value)return;
    const live=()=>run===bookmarkRun&&selected===book;
    $('saveBookmark').disabled=true;$('retryBookmark').hidden=true;
    let local=false;
    try{
      if((await store.user()).id!==book.owner)throw Error('账号已切换');
      if(!live())return;
      const key=bookmarkKey(book);
      try{const raw=JSON.stringify(value);localStorage.setItem(key,raw);local=localStorage.getItem(key)===raw;}catch(_){}
      showMark(value,local?'本机书签 · 正在同步':'正在同步书签');
      const remote=await store.saveBookmark(book,value);
      if(!live())return;
      try{
        if(local&&localStorage.getItem(key)===JSON.stringify(value))localStorage.setItem(key,JSON.stringify({...remote,version:1}));
      }catch(_){local=false;}
      showMark(remote,local?'本机书签 · 已保存到云端':'书签已保存到云端');
    }catch(error){
      if(!live())return;
      showMark(value,local?'本机书签已保存，云端同步失败':'书签未保存，请重试');
      $('retryBookmark').hidden=false;
    }finally{if(live())$('saveBookmark').disabled=false;}
  }
  $('saveBookmark').onclick=()=>saveMark(false);
  $('retryBookmark').onclick=()=>saveMark(true);
  $('gotoBookmark').onclick=()=>{if(!selected||!bookmark)return;if(selected.extension==='pdf'){$('pdfPage').value=String(Math.max(1,bookmark.locator));$('locatePage').click()}else chapter(bookmark.locator,bookmark.scroll,true);};
  document.addEventListener('keydown',event=>{if(!$('readingNotes').open&&event.key==='Escape'&&!$('reader').hidden){event.preventDefault();
    if(!$('readingPanel').hidden){panel(false);$('readerTools').focus();return;}
    if($('readerBar').hidden){$('restoreReader').click();return;}
    $('closeReader').click()}});
  $('prevChapter').onclick=()=>chapter(position.locator-1);$('nextChapter').onclick=()=>chapter(position.locator+1);$('chapterSelect').onchange=()=>chapter(Number($('chapterSelect').value));
  $('locatePage').onclick=()=>goPage($('pdfPage').valueAsNumber);
  $('fontSize').oninput=()=>{$('readingText').style.fontSize=$('fontSize').value+'px'};
  $('readingScroll').onscroll=()=>{if(restoring||!selected||content?.kind!=='text')return;const scroll=$('readingScroll');const fraction=Math.min(1,Math.max(0,scroll.scrollTop/Math.max(1,scroll.scrollHeight-scroll.clientHeight)));
    if(Math.abs(position.scroll-fraction)*Math.max(1,scroll.scrollHeight-scroll.clientHeight)<1)return;
    position.scroll=fraction;changed();};
  window.addEventListener('beforeunload',event=>{if(dirty||savingCount||drawer.dirty()){event.preventDefault();event.returnValue='';}});
  window.addEventListener('storage',event=>{
    if(event.key&&!event.key.startsWith('workbuddy-cloud.session.'))return;
    let next=null;try{next=event.newValue?JSON.parse(event.newValue)?.user?.id:null;}catch(_){}
    // Token renewal for the same account must not close an open book.
    if(next===owner)return;invalidate();refresh();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)persist().catch(()=>{});else window.ZhiliaoLibrary?.refreshSession();});
  window.addEventListener('focus',()=>window.ZhiliaoLibrary?.refreshSession());
  window.addEventListener('offline',()=>{checking=null;clearTimeout(syncTimer);});
  window.addEventListener('online',scheduleCheck);
  window.ZhiliaoLibrary={setReadingActive(value){active=value;footprints.active(value);if(value)scheduleCheck();},openNote,ready:()=>true,isReading:()=>!$('reader').hidden,canLeave:leave,async refreshSession(){try{const user=await store.user();if(user.id!==owner){invalidate();await refresh();}else scheduleCheck();}catch(_){invalidate();await refresh();}}};
  let connecting;
  function connect(){
    if(connecting)return connecting;
    connecting=(async()=>{try{
      if(!window.WorkBuddyCloud)await new Promise((resolve,reject)=>{const script=document.createElement('script');const timer=setTimeout(()=>{script.remove();reject(Error('云服务组件加载超时，请检查网络后点击刷新。'));},12000);script.src='https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-cloud-sdk@dev/lib/index.global.js';script.onload=()=>{clearTimeout(timer);resolve()};script.onerror=()=>{clearTimeout(timer);script.remove();reject(Error('云服务组件未加载，请点击刷新重试。'))};document.head.append(script);});
      footprints.attach(window.ZhiliaoCloudClient.get(window.CLOUD_CONFIG));
      notes=window.ZhiliaoReadingNotes.create(window.ZhiliaoCloudClient.get(window.CLOUD_CONFIG));
      store=window.ZhiliaoLibraryStorage.create(window.ZhiliaoCloudClient.get(window.CLOUD_CONFIG));await refresh();
    }catch(error){status(error.message,true);importEnabled(false);$('accountState').textContent='暂时无法连接云端';}finally{connecting=null;}})();return connecting;
  }
  connect().then(()=>{
    const match=location.hash.match(/^#note=([a-f0-9]{64})-([a-f0-9-]{36})$/);
    if(match)openNote(match[1],match[2]);
  });
})();
