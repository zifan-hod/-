(() => {
  'use strict';
  const find = id => document.getElementById(id);
  const picker = find('pathLanguage');
  const search = find('guideSearch');
  const stage = find('guideStage');
  const scope = find('guideScope');
  const matches = find('guideMatches');
  const records = [];
  const tasks = [];
  const prefix = 'codementor.study.v1.';
  const topics = {
    c: ['入门 基础 数组 指针', '入门 基础 条件 循环', '进阶 项目 文件 指针'],
    cpp: ['入门 基础 编译 函数 引用 容器', '进阶 递归 数据结构', '基础 项目 输入 输出 程序设计'],
    python: ['基础 进阶 字典 列表 异常', '入门 基础 函数 变量 循环', '进阶 项目 文件 自动化'],
    java: ['入门 基础 JDK 类 集合', '入门 基础 方法', '基础 进阶 项目 对象 集合'],
    javascript: ['入门 基础 DOM 事件 HTML', '进阶 项目 DOM 事件', '基础 进阶 函数 数据结构']
  };
  let revision = 0;
  let account;
  let known = new Map();
  let notice = '进度保存在此浏览器';
  const reload = find('checklistReload');
  const loginPrompt = find('checklistLoginPrompt');
  async function restore() {
    const version = ++revision;
    account = window.studyChecklistAccount;
    known = new Map();
    loginPrompt.hidden = true;
    reload.disabled = !!account;
    for (const {box, key} of tasks) {
      box.disabled = !!account;
      box.checked = false;
      if (!account) {
        try { box.checked = localStorage.getItem(key) === '1'; } catch {}
      }
    }
    notice = account ? '正在读取账号进度' : '游客进度保存在此浏览器';
    progress();
    if (!account) return;
    try {
      const rows = await account.read();
      if (version !== revision) return;
      known = new Map(rows.map(row => [row.task_key, row.completed]));
      for (const {box, key} of tasks) {
        box.checked = known.get(key) === true;
        box.disabled = false;
      }
      notice = '已读取账号进度';
    } catch {
      if (version !== revision) return;
      notice = '账号进度读取失败，请检查网络或重新登录后重试';
    }
    reload.disabled = false;
    progress();
  }
  function track(node, group, id) {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    const key = prefix + group + '.' + id;
    try { box.checked = localStorage.getItem(key) === '1'; } catch {}
    label.append(box, ' ', ...Array.from(node.childNodes));
    node.append(label);
    tasks.push({box, group, key});
    box.addEventListener('change', async () => {
      if (account) {
        const version = revision;
        const desired = box.checked;
        tasks.forEach(task => { task.box.disabled = true; });
        reload.disabled = true;
        notice = '正在保存账号进度';
        progress();
        try {
          await account.save(key, desired, known.has(key));
          if (version !== revision) return;
          known.set(key, desired);
          tasks.forEach(task => { task.box.disabled = false; });
          notice = '已保存到账号';
        } catch {
          if (version !== revision) return;
          box.checked = known.get(key) === true;
          notice = '保存未确认，请重新读取账号进度后再试';
        }
        reload.disabled = false;
        progress();
        return;
      }
      try {
        if (box.checked) localStorage.setItem(key, '1');
        else localStorage.removeItem(key);
        progress();
      } catch { progress('存储不可用，本次更改仅在当前页面有效'); }
    });
  }
  function progress(note = notice) {
    const count = group => {
      const items = tasks.filter(t => t.group === group);
      return items.filter(t => t.box.checked).length + '/' + items.length;
    };
    find('guideProgress').textContent = '已完成 · 当前语言阶段 ' + count(picker.value || 'c') + '，进阶项目 ' + count('systems') + '。' + note + '。';
    for (const route of document.querySelectorAll('[data-topic-route]')) {
      route.hidden = route.dataset.topicRoute !== picker.value;
      const boxes = Array.from(route.querySelectorAll('input[type="checkbox"]'));
      const done = boxes.filter(box => box.checked).length;
      const bar = route.querySelector('progress');
      bar.value = done;
      route.querySelector('.topic-count').textContent = Math.round(done * 100 / boxes.length) + '% · 自评学习完成 ' + done + ' / ' + boxes.length + ' 个知识点';
      boxes.forEach(box => {
        box.nextElementSibling.textContent = box.checked ? '已完成' : '待学习';
      });
    }
  }
  const practiceIds = {
    cpp: {2:'lc-412', 4:'lc-344', 5:'lc-704'},
    python: {1:'lc-242', 3:'lc-509', 5:'lc-217'},
    java: {2:'lc-412', 3:'lc-509', 7:'lc-1'},
    javascript: {1:'lc-412', 2:'lc-509', 3:'lc-217'}
  };
  for (const route of document.querySelectorAll('[data-topic-route]')) {
    const language = route.dataset.topicRoute;
    const bar = document.createElement('progress');
    const nodes = route.querySelectorAll('li');
    bar.max = nodes.length;
    bar.setAttribute('aria-label', '知识点自评进度');
    route.querySelector('.topic-count').before(bar);
    const tutorial = document.querySelector('[data-guide="' + language + '"] ul a');
    nodes.forEach((li, index) => {
      const [title, exercise] = li.textContent.split('·');
      const heading = document.createElement('strong');
      heading.textContent = (index + 1) + '. ' + title;
      const detail = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = '动手练习';
      const prompt = document.createElement('p');
      prompt.textContent = exercise + '。先独立实现，再用两组不同的数据检查结果。';
      const link = tutorial.cloneNode(true);
      link.textContent = '查看配套教程 ↗';
      detail.append(summary, prompt, link);
      const bank = window.CodeMentorQuestionBank;
      const question = bank?.questions.find(q => q.id === practiceIds[language][index] && q.languages.includes(language));
      const url = question && bank.validateUrl(question.url);
      if (url) {
        const problem = link.cloneNode(false);
        problem.href = url;
        problem.textContent = question.title + ' ↗';
        detail.append(' · ', problem);
      }
      const description = document.createElement('p');
      description.textContent = exercise;
      const state = document.createElement('div');
      const status = document.createElement('span');
      state.append(status);
      track(state, 'topics-' + language, title);
      state.querySelector('input').setAttribute('aria-label', '自评学习完成：' + title);
      li.replaceChildren(heading, description, state, detail);
    });
  }
  for (const guide of document.querySelectorAll('[data-guide]')) {
    const group = guide.dataset.guide;
    guide.querySelectorAll('ol li').forEach((li, i) => track(li, group, ['first-program','collections','structure','project'][i]));
    guide.querySelectorAll('ul li').forEach((li, i) => {
      records.push({group, link:li.querySelector('a'), description:li.textContent, tags:topics[group][i]});
    });
  }
  for (const heading of document.querySelectorAll('.systems-guide h4')) {
    const description = heading.nextElementSibling;
    records.push({group:'systems', link:description.nextElementSibling, description:heading.textContent + ' ' + description.textContent, tags:'进阶 项目'});
    track(heading, 'systems', heading.textContent);
  }
  function filter() {
    const query = search.value.trim().toLowerCase();
    const active = Boolean(query || stage.value || scope.value);
    matches.hidden = !active;
    document.querySelectorAll('[data-guide] ul, [data-guide] h3:last-of-type').forEach(node => { node.hidden = active; });
    if (!active) return;
    const list = matches.querySelector('ul');
    list.replaceChildren();
    for (const record of records) {
      if (!scope.value && record.group !== (picker.value || 'c')) continue;
      if (!record.tags.includes(stage.value)) continue;
      const lang = record.group === 'systems' ? '进阶项目' : Array.from(picker.options).find(o => o.value === record.group)?.text || record.group;
      const content = [lang, record.description, record.link.textContent, record.tags].join(' ').toLowerCase();
      if (!query.split(/\s+/).every(word => content.includes(word))) continue;
      const li = document.createElement('li');
      li.append(lang + ' · ', record.link.cloneNode(true));
      list.append(li);
    }
    matches.querySelector('p').textContent = list.children.length ? '匹配资源 ' + list.children.length + ' 项' : '没有匹配资源，可更换关键词或扩大资源范围。';
  }
  search.addEventListener('input', filter);
  scope.addEventListener('change', filter);
  stage.addEventListener('change', filter);
  picker.addEventListener('change', () => { progress(); filter(); });
  window.addEventListener('storage', event => {
    if (account || event.storageArea !== localStorage) return;
    for (const task of tasks) {
      if (event.key === null || event.key === task.key) task.box.checked = localStorage.getItem(task.key) === '1';
    }
    progress();
  });
  reload.addEventListener('click', () => {
    if (!account) { loginPrompt.hidden = false; return; }
    restore();
  });
  find('checklistGoLogin').addEventListener('click', () => find('topLoginBtn').click());
  window.addEventListener('checklist-account-change', restore);
  window.addEventListener('focus', () => { if (account && !reload.disabled) restore(); });
  restore();
})();
