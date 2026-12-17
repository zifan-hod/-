(() => {
  'use strict';
  const el = id => document.getElementById('note' + id);
  const prefix = 'codementor.notes.v1.';
  let owner, db, selected, dirty = false, generation = 0, rows = [];
  const account = () => el('Space').value === 'account';
  const status = message => { el('Status').textContent = message; };
  const locked = value => {
    for (const id of ['Editor','New','Refresh','Space']) el(id).disabled = value;
    el('List').querySelectorAll('button').forEach(btn => { btn.disabled = value; });
  };
  function edit(row) {
    selected = row;
    el('List').querySelectorAll('button').forEach(b => b.setAttribute('aria-current', String(b.dataset.noteId === row?.id)));
    el('Title').value = row?.title || '';
    el('Body').value = row?.body || '';
    dirty = false;
  }
  function discard() { return !dirty || confirm('放弃尚未保存的修改？'); }
  function render() {
    const term = el('Search').value.trim().toLowerCase();
    const visible = rows.filter(r => (r.title + '\n' + r.body).toLowerCase().includes(term));
    document.getElementById('noteCount').textContent = ' · ' + rows.length;
    el('List').replaceChildren(...visible.map(row => {
      const button = document.createElement('button');
      button.className = 'btn btn-outline'; button.dataset.noteId = row.id; button.setAttribute('aria-current', String(row.id === selected?.id));
      button.textContent = row.title;
      button.onclick = () => { if (discard()) { edit(row); status('已打开笔记'); } };
      return button;
    }));
    if (!visible.length) el('List').textContent = term ? '没有匹配的笔记' : '还没有笔记，点击“新建笔记”开始记录。';
  }
  async function load() {
    const gen = ++generation;
    locked(true);
    status('正在读取笔记…');
    try {
      let next;
      if (account()) {
        const res = await db.from('study_notes').select('id,title,body,version').eq('owner_id', owner);
        if (res.error || !Array.isArray(res.data)) throw Error();
        next = res.data;
      } else {
        next = Object.keys(localStorage).filter(k => k.startsWith(prefix)).map(k => JSON.parse(localStorage.getItem(k)));
      }
      if (gen !== generation) return;
      rows = next;
      render();
      status(account() ? '已读取账号笔记' : '本机笔记保存在此浏览器，清除浏览器数据可能导致丢失。');
    } catch {
      if (gen === generation) status('读取失败，请刷新重试。');
    } finally { if (gen === generation) locked(false); }
  }
  async function save() {
    const title = el('Title').value.trim(), body = el('Body').value;
    if (!title) { status('请先填写标题'); el('Title').focus(); return; }
    const gen = generation;
    const row = {id:selected?.id || crypto.randomUUID(), title, body, version:(selected?.version || 0) + 1};
    locked(true);
    try {
      if (account()) {
        const table = db.from('study_notes');
        const query = selected ? table.update({title,body,version:row.version}).eq('owner_id',owner).eq('id',row.id).eq('version',selected.version)
          : table.insert({...row,owner_id:owner});
        const res = await query.select('id,version');
        if (res.error || res.data?.[0]?.id !== row.id || res.data[0].version !== row.version) throw Error();
      } else {
        const saved = JSON.parse(localStorage.getItem(prefix + row.id));
        if ((saved?.version || 0) !== row.version - 1) throw Error();
        localStorage.setItem(prefix + row.id, JSON.stringify(row));
      }
      if (gen !== generation) return;
      rows = [row, ...rows.filter(other => other.id !== row.id)];
      edit(row); render(); status(account() ? '已保存到账号' : '已保存到本机');
    } catch {
      if (gen === generation) status('保存未确认。正文仍在编辑框中，可先导出 Markdown，再刷新列表核对最新版本。');
    } finally { if (gen === generation) locked(false); }
  }
  function filename() { return (el('Title').value.trim().replace(/[<>:"/\\|?*#^\x00-\x1f]/g,'_').replace(/[. ]+$/,'') || '学习笔记'); }
  el('Download').onclick = () => {
    const link = document.createElement('a');
    const url = URL.createObjectURL(new Blob([el('Body').value],{type:'text/markdown;charset=utf-8'}));
    link.href = url; link.download = filename() + '.md'; link.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  };
  el('Obsidian').onclick = () => {
    const vault = el('Vault').value.trim();
    const uri = 'obsidian://new?name=' + encodeURIComponent(filename()) + '&content=' + encodeURIComponent(el('Body').value) +
      (vault ? '&vault=' + encodeURIComponent(vault) : '');
    if (uri.length > 7500) { status('这条笔记较长，请导出 .md 后放入 Obsidian 库。'); return; }
    location.href = uri;
  };
  for (const id of ['Title','Body']) el(id).oninput = () => { dirty = true; status('尚未保存'); };
  window.addEventListener('beforeunload', event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } });
  el('Space').onchange = () => {
    if (!discard()) { el('Space').value = account() ? 'local' : 'account'; return; }
    rows = []; render(); edit(null); load();
  };
  el('Refresh').onclick = load;
  el('Search').oninput = render;
  el('New').onclick = () => { if (discard()) { edit(null); el('Title').focus(); status('新笔记'); } };
  el('Save').onclick = save;
  window.CodeMentorNotes = {canLeave: discard, draft(title, body) { if (!discard()) return false; edit(null); el('Title').value=title; el('Body').value=body; dirty=true; status('已生成草稿，请检查后保存'); el('Title').focus(); }, session(id, database) {
    if (owner !== id && account()) {
      el('Space').value = 'local'; edit(null); rows = []; render(); load();
    }
    owner = id; db = database;
    const option = el('Space').options[1];
    option.disabled = !id;
    option.textContent = id ? '账号笔记' : '账号笔记（登录后使用）';
  }};
  load();
})();
