(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const examples = {
    pointer: 'int main() {\n    int value = 255;\n    int *p = &value;\n    *p = *p + 1;\n    return value;\n}',
    loop: 'int main() {\n    int i = 1;\n    int sum = 0;\n    while (1) {\n        sum = sum + i;\n        i = i + 1;\n    }\n    return sum;\n}'
  };
  const editor = get('source'), stops = new Set();
  let program, session;
  const hex = (n, digits) => n.toString(16).toUpperCase().padStart(digits, '0');
  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }
  function invalidate() {
    get('compilerHelp').hidden = true;
    program = session = null;
    stops.clear();
    get('slots').replaceChildren();
    get('listing').replaceChildren();
    get('artifact').textContent = '编译后可查看当前源码生成的模块字节。';
    get('status').textContent = '等待编译';
    get('instructions').textContent = '等待编译';
    for (const id of ['step','run','reset']) get(id).disabled = true;
  }
  function makeListing() {
    const lines = new Set(program.steps.filter(s => s.kind !== 'edge').map(s => s.line));
    get('listing').replaceChildren(...editor.value.split('\n').map((text,i) => {
      const line = i + 1, row = element('li', ''), button = element('button', String(line));
      button.disabled = !lines.has(line);
      button.setAttribute('aria-label','第 ' + line + ' 行断点');
      button.setAttribute('aria-pressed','false');
      button.onclick = () => {
        if (stops.has(line)) stops.delete(line);
        else stops.add(line);
        button.setAttribute('aria-pressed', String(stops.has(line)));
        button.textContent = (stops.has(line) ? '● ' : '') + line;
      };
      row.append(button, element('code', text));
      return row;
    }));
  }
  function render(before, notice = '') {
    const done = session.pc === null;
    const current = done ? null : program.steps[session.pc].line;
    get('instructions').textContent = done ? '执行结束' :
      CodeMentorDebug.disassemble(program.steps[session.pc].code).join('\n');
    Array.from(get('listing').children).forEach((row,i) => {
      if (i + 1 === current) row.setAttribute('aria-current','step');
      else row.removeAttribute('aria-current');
    });
    const view = new DataView(session.memory.buffer);
    get('slots').replaceChildren(...program.variables.map(slot => {
      const row = element('tr', ''), ready = session.initialized.has(slot.name);
      const n = view.getInt32(slot.address, true);
      const target = slot.pointer && program.variables.find(v => v.address === n);
      const value = slot.pointer && ready ? '0x' + hex(n,4) + (target ? ' → ' + target.name : '') : String(n);
      row.append(element('td', (slot.pointer ? 'int *' : 'int ') + slot.name),
        element('td', '0x' + hex(slot.address,4)), element('td', ready ? value : '尚未声明'));
      const cell = element('td','');
      for (let i = 0; i < 4; i++) {
        const addr = slot.address + i, byte = view.getUint8(addr);
        cell.append(element(before && before[addr] !== byte ? 'mark' : 'span', hex(byte,2)), ' ');
      }
      row.append(cell);
      return row;
    }));
    get('step').disabled = get('run').disabled = done;
    get('reset').disabled = false;
    get('status').textContent = session.fault ? '运行中止 · ' + session.fault :
      done ? '执行结束 · main 返回 ' + session.result : notice + '即将执行第 ' + current + ' 行';
  }
  function execute(continuous) {
    if (!session || session.pc === null) return;
    const before = new Uint8Array(session.memory.buffer).slice(0, 16 + 4 * program.variables.length);
    let count = 0, notice = '';
    do {
      session.advance();
      count++;
      if (session.pc === null || !continuous) break;
      if (stops.has(program.steps[session.pc].line)) { notice = '断点暂停 · '; break; }
      if (count === 1000) { notice = '已执行 1000 步，自动暂停 · '; break; }
    } while (true);
    render(before, notice);
  }
  editor.oninput = invalidate;
  get('loadExample').onclick = () => { const next = examples[get('example').value]; if (editor.value.trim() && editor.value !== next && !confirm('载入示例会替换当前代码，是否继续？')) return; editor.value = next; invalidate(); };
  get('compile').onclick = () => {
    invalidate();
    try {
      program = CodeMentorDebug.compile(editor.value);
      session = program.start();
      makeListing();
      const details = element('details','');
      details.append(element('summary','WebAssembly 模块 · ' + program.binary.length + ' 字节'),
        element('pre', Array.from(program.binary, byte => hex(byte,2)).join(' ').match(/.{1,48}/g).join('\n')));
      get('artifact').replaceChildren(details);
      render(null, '编译成功 · ');
    } catch (err) {
      invalidate();
      get('status').textContent = '编译失败 · ' + err.message;
      if (/\b(?:void\s+h|h\s*\(|move\s*\()/.test(editor.value)) get('compilerHelp').hidden = false;
    }
  };
  get('step').onclick = () => execute(false);
  get('run').onclick = () => execute(true);
  get('reset').onclick = () => { session = program.start(); render(null); };
  const initialExample = new URLSearchParams(location.search).get('example') === 'loop' ? 'loop' : 'pointer';
  get('example').value = initialExample;
  editor.value = examples[initialExample];
})();
