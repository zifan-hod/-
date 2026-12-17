/* Small C teaching compiler. Each statement is an independently callable Wasm
   function, so a back edge always returns control to the debugger. */
(function (root, build) {
  const api = build();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CodeMentorDebug = api;
})(globalThis, function () {
  'use strict';
  const operators = new Map([
    ['==', [1, 0x46]], ['!=', [1, 0x47]], ['<', [2, 0x48]], ['>', [2, 0x4a]],
    ['<=', [2, 0x4c]], ['>=', [2, 0x4e]], ['+', [3, 0x6a]], ['-', [3, 0x6b]],
    ['*', [4, 0x6c]], ['/', [4, 0x6d]], ['%', [4, 0x6f]]
  ]);
  function unsigned(n) {
    const bytes = [];
    do {
      const low = n & 127;
      n >>>= 7;
      bytes.push(low | (n ? 128 : 0));
    } while (n);
    return bytes;
  }
  function constant(n) {
    const bytes = [0x41];
    while (true) {
      const low = n & 127;
      n >>= 7;
      if ((n === 0 && !(low & 64)) || (n === -1 && (low & 64))) return [...bytes, low];
      bytes.push(low | 128);
    }
  }
  const load = [0x28, 2, 0], store = [0x36, 2, 0];
  function tokenize(source) {
    if (source.length > 8192) throw Error('源码上限为 8192 个字符。');
    const tokens = [];
    let line = 1;
    const pattern = /\/\/[^\n]*|\s+|[A-Za-z_]\w*|\d+|==|!=|<=|>=|\+\+|--|[\s\S]/g;
    for (const [word] of source.matchAll(pattern)) {
      if (!/^\s|^\/\//.test(word)) tokens.push({word, line});
      line += (word.match(/\n/g) || []).length;
    }
    tokens.push({word: '', line});
    return tokens;
  }
  function parse(source) {
    const tokens = tokenize(source), variables = new Map(), steps = [];
    let pos = 0;
    const current = () => tokens[pos];
    const fail = message => { throw Error('第 ' + current().line + ' 行 · ' + message); };
    function accept(word) {
      if (current().word !== word) return false;
      pos++;
      return true;
    }
    function expect(word) { if (!accept(word)) fail('此处需要 ' + word); }
    function variable(pointer) {
      const slot = variables.get(current().word);
      if (!slot) fail('需要已初始化的变量');
      if (slot.pointer !== pointer) fail(pointer ? '需要 int 指针' : '需要 int 变量');
      pos++;
      return slot;
    }
    function expression(min = 0, depth = 0) {
      if (depth > 64) fail('表达式嵌套过深');
      let code;
      if (accept('(')) {
        code = expression(0, depth + 1);
        expect(')');
      } else if (accept('-')) {
        code = [...constant(0), ...expression(5, depth + 1), 0x6b];
      } else if (accept('*')) {
        code = [...constant(variable(true).address), ...load, ...load];
      } else if (/^\d+$/.test(current().word)) {
        const word = current().word;
        if (!/^(0|[1-9]\d*)$/.test(word) || Number(word) > 2147483647) fail('需要范围内的十进制 int 常量');
        code = constant(Number(word));
        pos++;
      } else {
        code = [...constant(variable(false).address), ...load];
      }
      while (operators.has(current().word)) {
        const [precedence, opcode] = operators.get(current().word);
        if (precedence < min) break;
        pos++;
        code.push(...expression(precedence + 1, depth + 1), opcode);
      }
      return code;
    }
    function block(depth) {
      if (depth > 24) fail('循环嵌套过深');
      expect('{');
      while (current().word !== '}') {
        if (steps.length >= 256) fail('最多支持 256 条语句');
        const line = current().line, index = steps.length;
        const step = {line, code: [], kind: 'statement'};
        steps.push(step);
        if (accept('while')) {
          expect('(');
          const condition = expression();
          expect(')');
          block(depth + 1);
          // The final instruction in the body jumps back to this condition.
          // A separate edge also handles an empty body and nested loops.
          steps.push({line, kind: 'edge', code: constant(index)});
          step.code = [...constant(index + 1), ...constant(steps.length), ...condition, 0x1b];
          continue;
        }
        if (accept('return')) {
          step.kind = 'return';
          step.code = expression();
        } else if (accept('int')) {
          if (depth) fail('请在 main 的最外层声明变量');
          const pointer = accept('*'), name = current().word;
          if (!/^[A-Za-z_]\w*$/.test(name) || /^(int|while|return|main|if|else|for|void)$/.test(name)) fail('需要合法的变量名');
          if (variables.has(name)) fail('重复声明变量 ' + name);
          pos++;
          expect('=');
          let initial;
          if (pointer) {
            expect('&');
            initial = constant(variable(false).address);
          } else initial = expression();
          const address = 16 + variables.size * 4;
          variables.set(name, {name, pointer, address});
          step.declares = name;
          step.code = [...constant(address), ...initial, ...store, ...constant(index + 1)];
        } else {
          const indirect = accept('*');
          const target = variable(indirect);
          expect('=');
          step.code = [...constant(target.address), ...(indirect ? load : []), ...expression(), ...store, ...constant(index + 1)];
        }
        expect(';');
      }
      expect('}');
    }
    expect('int'); expect('main'); expect('('); accept('void'); expect(')');
    block(0);
    if (current().word) fail('仅支持一个 main 函数');
    steps.push({line: tokens[pos - 1].line, kind: 'return', code: constant(0)});
    return {steps, variables: [...variables.values()]};
  }
  function section(id, contents) { return [id, ...unsigned(contents.length), ...contents]; }
  // Decode the exact instructions emitted for one source statement.
  function disassemble(code) {
    const names = new Map([
      [0x1b, 'select'], [0x46,'i32.eq'], [0x47,'i32.ne'], [0x48,'i32.lt_s'],
      [0x4a,'i32.gt_s'], [0x4c,'i32.le_s'], [0x4e,'i32.ge_s'], [0x6a,'i32.add'],
      [0x6b,'i32.sub'], [0x6c,'i32.mul'], [0x6d,'i32.div_s'], [0x6f,'i32.rem_s']
    ]);
    const rows = [];
    for (let i = 0; i < code.length;) {
      const op = code[i++];
      if (op === 0x41) {
        let value = 0, shift = 0, byte;
        do {
          byte = code[i++];
          value |= (byte & 127) << shift;
          shift += 7;
        } while (byte & 128);
        if (shift < 32 && (byte & 64)) value |= -1 << shift;
        rows.push('i32.const ' + value);
      } else if (op === 0x28 || op === 0x36) {
        const alignment = 2 ** code[i++], offset = code[i++];
        rows.push((op === 0x28 ? 'i32.load' : 'i32.store') + ' offset=' + offset + ' align=' + alignment);
      } else rows.push(names.get(op));
    }
    return rows;
  }
  function exported(name, kind, index) {
    return [name.length, ...Array.from(name, c => c.charCodeAt(0)), kind, ...unsigned(index)];
  }
  function compile(source) {
    const {steps, variables} = parse(source);
    const exports = exported('memory', 2, 0), bodies = [];
    steps.forEach((s, i) => {
      exports.push(...exported('s' + i, 0, i));
      const body = [0, ...s.code, 0x0b];
      bodies.push(...unsigned(body.length), ...body);
    });
    const binary = Uint8Array.from([0,97,115,109,1,0,0,0,
      ...section(1, [1,0x60,0,1,0x7f]),
      ...section(3, [...unsigned(steps.length), ...steps.map(() => 0)]),
      ...section(5, [1,1,1,1]),
      ...section(7, [...unsigned(steps.length + 1), ...exports]),
      ...section(10, [...unsigned(steps.length), ...bodies])]);
    const module = new WebAssembly.Module(binary);
    return {steps, variables, binary, start() {
      const instance = new WebAssembly.Instance(module).exports;
      const initialized = new Set();
      let pc = 0, result = null, fault = null;
      function advance() {
        if (pc === null) return;
        const s = steps[pc];
        try {
          const next = instance['s' + pc]();
          if (s.declares) initialized.add(s.declares);
          if (s.kind === 'return') { result = next; pc = null; }
          else {
            pc = next;
            while (steps[pc].kind === 'edge') pc = instance['s' + pc]();
          }
        } catch (e) {
          fault = '第 ' + s.line + ' 行 · ' + e.message;
          pc = null;
        }
      }
      return {advance, get pc() { return pc; }, get result() { return result; },
        get fault() { return fault; }, initialized, memory: instance.memory};
    }};
  }
  return {compile, disassemble};
});
