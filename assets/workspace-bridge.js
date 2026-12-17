(()=>{
  'use strict';
  const root=document.querySelector('.bridge-bar'),nav=document.querySelector('#nav');
  if(!root||!nav)return;
  const search=root.querySelector('#bridgeSearch'),toggle=root.querySelector('.bridge-search-toggle'),query=root.querySelector('#bridgeQuery'),results=root.querySelector('#bridgeResults'),groups=[...root.querySelectorAll('details')];
  const pages=Array.from(nav.querySelectorAll('[data-page]')).map(b=>({id:b.dataset.page,label:b.querySelector('.nav-label').textContent}));
  function closeSearch(){search.hidden=true;toggle.setAttribute('aria-expanded','false');query.value='';results.replaceChildren()}
  function closeMenus(){groups.forEach(d=>d.open=false)}
  function go(id){nav.querySelector('[data-page="'+id+'"]')?.click();closeMenus();closeSearch()}
  root.querySelector('.bridge-account').addEventListener('click',()=>document.getElementById('logoutBtn').click());
  root.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)go(b.dataset.go)});
  toggle.addEventListener('click',()=>{if(!search.hidden){closeSearch();return}closeMenus();search.hidden=false;toggle.setAttribute('aria-expanded','true');query.focus()});
  root.querySelector('#bridgeSearchClose').addEventListener('click',()=>{closeSearch();toggle.focus()});
  query.addEventListener('input',()=>{results.replaceChildren();const value=query.value.trim();if(!value)return;const found=pages.filter(p=>p.label.includes(value));if(!found.length){const p=document.createElement('p');p.className='search-empty';p.textContent='没有找到相关页面';const hint=document.createElement('span');hint.textContent='试试其他关键词，或检查输入内容。';p.append(hint);results.append(p);return}found.forEach(p=>{const b=document.createElement('button');b.type='button';b.dataset.go=p.id;b.textContent=p.label;results.append(b)})});
  groups.forEach(d=>d.addEventListener('toggle',()=>{if(d.open){closeSearch();groups.forEach(other=>{if(other!==d)other.open=false})}}));
  document.addEventListener('click',e=>{if(!search.hidden&&!search.contains(e.target)&&e.target!==toggle)closeSearch();if(!root.contains(e.target))closeMenus()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){const wasOpen=!search.hidden;closeSearch();closeMenus();if(wasOpen)toggle.focus()}});
  function sync(){const active=nav.querySelector('[aria-current="page"]')?.dataset.page;root.querySelectorAll('[data-go]').forEach(b=>{if(b.dataset.go===active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')})}
  new MutationObserver(sync).observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-current']});sync();
})();
