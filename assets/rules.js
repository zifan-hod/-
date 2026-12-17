/* CodeMentor AI 本地规则诊断引擎
 * 借鉴 CodeCoach 的 C 语言轻量规则分析思路，用 JavaScript 重写。
 * 不依赖大模型，对常见 C 语言错误做确定性静态扫描。
 */
(function (global) {
  'use strict';

  function analyzeCCode(code) {
    var issues = [];
    var lines = (code || '').split('\n');
    var full = lines.join('\n');
    var declaredUninit = {};
    var initialized = {};

    for (var i = 0; i < lines.length; i++) {
      var idx = i + 1;
      var compact = lines[i].trim();
      if (!compact) continue;

      // 1. scanf 缺 & 地址符
      var scanfMatch = compact.match(/scanf\s*\(([^;]+)\)/);
      if (scanfMatch) {
        var content = scanfMatch[1];
        var fmtMatch = content.match(/"([^"]*)"/);
        var fmtCount = fmtMatch ? _countFormatSpecifiers(fmtMatch[1]) : 0;
        var rest = content.replace(/"[^"]*"/, '');
        var args = rest.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
        if (fmtCount !== args.length) {
          issues.push(_issue(idx, 'scanf 格式符数量为 ' + fmtCount + '，但参数数量为 ' + args.length + '。', 'high', '输入输出'));
        }
        var missingAddr = args.filter(function (a) { return /^[A-Za-z_]\w*$/.test(a); });
        args.forEach(function (a) { initialized[a.replace(/^&/, '')] = true; });
        if (missingAddr.length) {
          issues.push(_issue(idx, 'scanf 读取变量 ' + missingAddr.join('、') + ' 时疑似缺少 &（取地址符）。', 'high', '输入输出'));
        }
      }

      // 2. 条件判断中赋值 = 误写为 ==
      if (/if\s*\([^=()]+=[^=]/.test(compact) || /while\s*\([^=()]+=[^=]/.test(compact)) {
        issues.push(_issue(idx, '条件判断中疑似使用赋值符号 =，可能应为 ==。', 'high', '运算符与表达式'));
      }

      // 3. 数组越界风险（<= 且访问数组）
      if (/for\s*\([^;]+;[^;]*<=\s*[A-Za-z_0-9]\w*/.test(compact) && /\w+\s*\[\s*\w+\s*\]/.test(compact)) {
        issues.push(_issue(idx, '循环条件使用 <= 且访问数组下标，可能越界。', 'medium', '数组'));
      }

      // 4. for 循环缺少更新表达式
      var forMatch = compact.match(/for\s*\(([^)]*)\)/);
      if (forMatch) {
        var parts = forMatch[1].split(';');
        if (parts.length === 3 && !parts[2].trim()) {
          issues.push(_issue(idx, 'for 循环缺少更新表达式，循环变量可能不会变化。', 'medium', '控制流'));
        }
      }

      // 5. 死循环风险
      if ((/while\s*\(\s*(1|true)\s*\)/.test(compact) || /for\s*\(\s*;\s*;\s*\)/.test(compact)) && compact.indexOf('break') < 0) {
        issues.push(_issue(idx, '循环条件恒为真且当前行无 break，可能导致死循环。', 'medium', '控制流'));
      }

      // 6. 二分查找边界
      if (/left\s*=\s*mid/.test(compact) || /\bl\s*=\s*mid\b/.test(compact)) {
        issues.push(_issue(idx, '二分查找中 left = mid 可能导致区间不缩小。', 'medium', '控制流'));
      }

      // 7. 未初始化变量
      var declRe = /\bint\s+([A-Za-z_]\w*)\s*(?=[,;])/g;
      var dm;
      while ((dm = declRe.exec(compact))) {
        // 排除函数参数声明：若 int 之前最近的括号是 (，说明位于参数列表内，参数由调用者传入，不算未初始化
        var before = compact.slice(0, dm.index);
        var lastParen = Math.max(before.lastIndexOf('('), before.lastIndexOf(')'));
        if (lastParen >= 0 && before.charAt(lastParen) === '(') continue;
        declaredUninit[dm[1]] = idx;
      }
      var initRe = /\b(int|long|double|float|char)\s+([A-Za-z_]\w*)\s*=/g;
      var im;
      while ((im = initRe.exec(compact))) {
        initialized[im[2]] = true;
      }
      for (var name in declaredUninit) {
        if (initialized[name]) continue;
        var useRe = new RegExp('\\b(printf|return)\\b[^;]*\\b' + name + '\\b');
        if (useRe.test(compact)) {
          issues.push(_issue(idx, '变量 ' + name + ' 声明后可能未初始化就被使用。', 'medium', '变量与数据类型'));
          initialized[name] = true;
        }
      }

      // 8. 指针解引用前未判空（malloc 后）
      if (/=\s*\(\s*\w+\s*\*?\s*\)\s*malloc\s*\(/.test(compact) && compact.indexOf('NULL') < 0 && compact.indexOf('if') < 0) {
        issues.push(_issue(idx, 'malloc 分配内存后未检查是否为 NULL。', 'high', '动态内存'));
      }

      // 9. 内存泄漏（malloc 后无 free）
      if (/malloc\s*\(/.test(compact)) {
        if (!/free\s*\(/.test(full)) {
          issues.push(_issue(idx, '使用 malloc 分配内存，但代码中未找到 free 释放，可能导致内存泄漏。', 'medium', '动态内存'));
        }
      }
    }

    // 10. 递归缺终止条件
    issues = issues.concat(_detectRecursionNoBaseCase(full));
    // 11. 字符串缺结束符
    issues = issues.concat(_detectStringNoTerminator(full));

    return issues;
  }

  function _issue(line, message, severity, knowledgePoint) {
    return { line: line, message: message, severity: severity, local: true, knowledge_point: knowledgePoint || '' };
  }

  function _countFormatSpecifiers(fmt) {
    var m = fmt.match(/%(?!%)(?:\*?)(?:\d+)?(?:hh|h|ll|l|L)?[diuoxXfFeEgGaAcspn]/g);
    return m ? m.length : 0;
  }

  function _detectRecursionNoBaseCase(code) {
    var issues = [];
    var re = /\b(?:int|void|long|double|float|char)\s+([A-Za-z_]\w*)\s*\([^)]*\)\s*\{/g;
    var m;
    while ((m = re.exec(code))) {
      var name = m[1];
      // 从函数体的 { 之后开始切片，排除函数声明本身，避免误判声明为递归调用
      var braceIdx = code.indexOf('{', m.index);
      if (braceIdx < 0) continue;
      var body = code.slice(braceIdx + 1);
      var selfCall = new RegExp('\\b' + name + '\\s*\\(');
      if (selfCall.test(body) && !/\bif\s*\(/.test(body)) {
        var line = code.slice(0, m.index).split('\n').length;
        issues.push(_issue(line, '函数 ' + name + ' 疑似递归调用自己，但没有明显的 if 终止条件。', 'medium', '函数'));
      }
    }
    return issues;
  }

  function _detectStringNoTerminator(code) {
    var issues = [];
    var re = /\bchar\s+([A-Za-z_]\w*)\s*\[\s*\d+\s*\]\s*(?:;|,)/g;
    var m;
    while ((m = re.exec(code))) {
      var name = m[1];
      var usedAsString = new RegExp('printf\\s*\\(\\s*"%s"\\s*,\\s*' + name + '\\s*\\)');
      var hasTerm = code.indexOf('\\0') >= 0;
      if (usedAsString.test(code) && !hasTerm) {
        var line = code.slice(0, m.index).split('\n').length;
        issues.push(_issue(line, '字符数组 ' + name + ' 按字符串输出，但未看到字符串结束符 \\0。', 'medium', '字符串'));
      }
    }
    return issues;
  }

  global.CodeMentorRules = { analyzeCCode: analyzeCCode };
})(typeof window !== 'undefined' ? window : this);
