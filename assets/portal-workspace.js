/* Active only in the portal iframe. Existing app routing and leave guards remain authoritative. */
function mountZhiliaoWorkspace() {
  'use strict';
  if(new URLSearchParams(location.search).get('auth')==='login'){
    // Standalone reader login entry: open login only for a guest; never toggle logout.
    let observer;
    const open=()=>{if(document.getElementById('app').style.display!=='flex')return false;
      if(document.getElementById('topLoginBtn').style.display!=='none')document.getElementById('topLoginBtn').click();
      const url=new URL(location.href);url.searchParams.delete('auth');history.replaceState(null,'',url.href);observer?.disconnect();return true;};
    if(!open()){observer=new MutationObserver(open);observer.observe(document.getElementById('app'),{attributes:true,attributeFilter:['style']});}
  }
  if(window.parent===window||new URLSearchParams(location.search).get('portal')!=='embedded')return;
  const css=document.createElement('style');
  css.textContent='.bridge-bar,.sidebar,.sidebar-mask,.topbar{display:none!important}#app{padding-top:0!important}.main{margin-left:0!important;width:100%!important}.content{padding:18px!important}.companion{z-index:60}';
  css.textContent+=`
    #page-debug{margin:0!important}
    #debugWorkspace{box-sizing:border-box;max-width:100%}
    .toast{top:auto;bottom:14px;max-width:calc(100% - 32px);width:max-content;font-size:12px;padding:9px 14px}
    @media(max-width:600px),(max-height:480px){.content{padding:12px!important}.toast{left:12px;transform:none;max-width:calc(100% - 96px)}}
  `;
  document.head.append(css);
  // The host owns session navigation in embedded mode. Updating the child URL
  // must not add a second joint-history entry for every host floor change.
  const replaceState=history.replaceState.bind(history);
  history.pushState=(...args)=>replaceState(...args);
  let suppress=false;
  const active=()=>document.querySelector('#nav [aria-current="page"]')?.dataset.page;
  const notify=()=>{if(!suppress&&active())window.parent.ZhiliaoPortal?.workspaceChanged(active())};
  window.addEventListener('checklist-account-change',()=>window.parent.ZhiliaoPortal?.authChanged());
  new MutationObserver(notify).observe(document.getElementById('nav'),{subtree:true,attributes:true,attributeFilter:['aria-current']});
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[href]');
    if(!link)return;
    const url=new URL(link.href,location.href);
    if(url.origin!==location.origin)return;
    if(/\/(?:portal|zhiliao-prototype)\.html$/.test(url.pathname)){
      event.preventDefault();window.parent.ZhiliaoPortal?.navigate(null);
    }
  });
  window.ZhiliaoWorkspace={
    ready:()=>document.getElementById('app').style.display==='flex'||(document.getElementById('loginPage').style.display==='flex'&&!document.getElementById('loginErr').textContent.includes('初始化失败')),
    failed:()=>document.getElementById('loginErr').textContent.includes('初始化失败'),
    failureMessage:()=>document.getElementById('loginErr').textContent||'学习服务初始化失败，请检查网络后重试。',
    navigate(page){
      const button=document.querySelector('#nav [data-page="'+page+'"]');if(!button)return false;
      suppress=true;try{button.click();return active()===page;}finally{queueMicrotask(()=>{suppress=false})}
    },
    canLeave:()=>active()!=='notes'||!window.CodeMentorNotes||window.CodeMentorNotes.canLeave(),
    account(){document.getElementById('logoutBtn').click()},
    requestLogin(){if(document.getElementById('topLoginBtn').style.display!=='none')document.getElementById('topLoginBtn').click()},
    setActive(value){
      window.ZhiliaoFocus?.setActive(value);
      if(!value)document.getElementById('debugWorkspace')?.contentWindow?.dispatchEvent(new Event('zhiliao:pause'));
    },
    current:active
  };
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountZhiliaoWorkspace,{once:true});
else mountZhiliaoWorkspace();
