/* CodeMentor AI 知识点标准事实卡
 * 职责：为「错误知识学习」的 AI 讲解提供权威事实约束，并在 AI 失败或结论冲突时
 * 直接给出本地标准讲解。纯数据 + 纯函数，不依赖 DOM / 网络 / AI，可被 Node 单测。
 * 浏览器端挂到 window.CodeMentorKbFacts，Node 通过 require 加载。
 *
 * 设计动因：讲解原先只依赖一句 prompt，模型会自由发挥并给出错误数值
 * （曾出现「7/2=1」这类与 C 语言语义相反的结论）。本模块把「讲什么」的事实来源
 * 收回到本地，模型只负责组织语言。
 */
(function (global) {
  'use strict';

  // 全局事实约束：无论命中哪张卡都必须遵守
  var STRICT_RULES = [
    '整数除法结果向零截断：7 / 2 得 3，-7 / 2 得 -3，7 % 2 得 1；要得到小数必须让至少一个操作数为浮点类型。',
    '有符号整型溢出是未定义行为，不得描述为「稳定回绕」；只有无符号整型溢出才按 2 的位宽次方取模回绕。',
    '所有代码示例必须符合 C/C++ 标准、可编译通过，所有数值结论必须正确；不确定时不要给出具体数字。',
    '不得把一个知识点的规则套到另一个知识点上，不得编造标准中没有的结论。',
  ];

  var FACTS = [
    {
      id: 'int_division',
      title: '整数除法与取模',
      keywords: ['除法', '整数除', '取模', '求余', '除零', '求商', 'division'],
      facts: [
        '两个整数相除，结果向零截断，小数部分直接丢弃：7 / 2 得 3，-7 / 2 得 -3。',
        '取模 7 % 2 得 1；负数取模的结果符号与被除数一致，-7 % 2 得 -1。',
        '要得到小数结果，至少一个操作数必须是浮点类型，例如 7.0 / 2 得 3.5。',
        '整数除数为 0 属于未定义行为，程序可能崩溃或得到任意结果，求商前必须先判断除数是否为 0。',
      ],
      example: [
        'int a = 7, b = 2;',
        'int q = a / b;        /* q = 3，小数部分被舍弃，不是 3.5，也不四舍五入 */',
        'double r = a / 2.0;   /* r = 3.5，有浮点操作数 */',
        'if (b != 0) {         /* 除数为 0 前必须判断 */',
        '    q = a / b;',
        '}',
      ].join('\n'),
      pitfalls: [
        '把 7 / 2 的结果写成 3.5 或 1：正确结果是 3。',
        '以为整数除法会四舍五入：它是直接截断。',
        '没有判断除数是否为 0 就直接求商。',
      ],
      forbidden: [/7\s*\/\s*2\s*(?:=|＝|得|等于|是|→|->)\s*1(?![0-9])/, /7\s*\/\s*2\s*(?:=|＝|得|等于|是)\s*3\.5/],
    },
    {
      id: 'int_overflow',
      title: '整型溢出',
      keywords: ['溢出', '超出范围', 'INT_MAX', '范围', 'overflow'],
      facts: [
        '有符号整型溢出是未定义行为，不能依赖它回绕成负数；无符号整型溢出有定义，按 2 的位宽次方取模回绕。',
        '加法前判断：若 b 为正且 a > INT_MAX - b，则 a + b 会溢出。',
        '乘法前判断：若 b 为正且 a > INT_MAX / b，则 a * b 会溢出。',
        '需要更大范围时改用 long long，或先把操作数转换为更宽类型再运算。',
        '必须先判断再运算：先加完再看结果，溢出已经发生，判断无效。',
      ],
      example: [
        '#include <limits.h>',
        '',
        'int a = 100, b = 200;',
        'if (b > 0 && a > INT_MAX - b) {',
        '    /* 会溢出：改用更宽类型或报错 */',
        '    long long sum = (long long)a + b;',
        '} else {',
        '    a = a + b;',
        '}',
      ].join('\n'),
      pitfalls: [
        '写成 if (a < INT_MAX) a = a + 1; 这类「检查」：条件几乎恒成立，起不到防护作用，判断必须针对「加完之后会不会超」。',
        '先执行 a = a + 1; 再判断是否溢出：此时溢出已经发生。',
        '以为有符号溢出会稳定地回绕成负数。',
      ],
      forbidden: [/有符号.{0,6}溢出.{0,8}回绕(?!.{0,6}未定义)/],
    },
    {
      id: 'scanf_input',
      title: 'scanf 输入与取地址',
      keywords: ['scanf', '输入', '取地址', '读入'],
      facts: [
        'scanf 读入普通变量时必须传地址：scanf("%d", &x)；漏掉 & 会写入非法内存，程序可能崩溃。',
        '数组名本身就是首地址，读字符串时不加 &：scanf("%s", buf)。',
        '格式占位符必须与变量类型匹配：int 用 %d，long 用 %ld，long long 用 %lld，float 用 %f，double 用 %lf，char 用 %c，字符串用 %s。',
        'scanf 的返回值是成功读入的项数，应检查是否等于预期项数，不等说明输入格式不匹配。',
        '%s 不限制长度，可能写越界；用 %19s 这类宽度限制配合 char[20]。',
      ],
      example: [
        'int x;',
        'char buf[20];',
        'if (scanf("%d", &x) != 1) {',
        '    /* 输入不匹配，需要处理 */',
        '}',
        'if (scanf("%19s", buf) != 1) {  /* 最多读 19 个字符，留 1 个给结束符 */',
        '    /* 读取失败 */',
        '}',
      ].join('\n'),
      pitfalls: [
        'scanf("%d", x) 漏写 &。',
        'double 变量用 %f 读入，类型不匹配。',
        '用 %s 读入未知长度的输入，造成缓冲区越界。',
      ],
      forbidden: [],
    },
    {
      id: 'format_spec',
      title: '格式占位符与类型匹配',
      keywords: ['格式', '占位符', 'printf', '输出格式', '%d'],
      facts: [
        'printf 中 float 会自动提升为 double，输出用 %f 即可；double 输出也用 %f（可加精度，如 %.2f）。',
        'scanf 中读 double 必须用 %lf；用 %f 会按 float 写入，破坏内存。',
        '类型与占位符不匹配是未定义行为，输出可能是乱码或程序崩溃。',
        'long 用 %ld，long long 用 %lld，size_t 用 %zu，char 用 %c，字符串用 %s。',
      ],
      example: [
        'int i = 42;',
        'long l = 42L;',
        'double d = 3.5;',
        'printf("%d %ld %.2f\\n", i, l, d);',
        'scanf("%lf", &d);   /* double 输入必须用 %lf */',
      ].join('\n'),
      pitfalls: [
        '在 printf 里用 %d 输出 double 或 float。',
        '在 scanf 里用 %f 读 double。',
      ],
      forbidden: [],
    },
    {
      id: 'array_bounds',
      title: '数组下标越界',
      keywords: ['数组', '下标', '越界', '索引'],
      facts: [
        '长度为 n 的数组，合法下标是 0 到 n-1；int a[5] 的合法下标是 0 到 4。',
        '访问 a[5] 属于越界，是未定义行为，可能读到垃圾值，也可能破坏相邻变量。',
        '循环边界写成 i < n，不要写成 i <= n。',
        '越界写不会必然报错，程序可能「看起来正常」，这不代表代码正确。',
      ],
      example: [
        'int a[5];',
        'for (int i = 0; i < 5; i++) {   /* 不是 i <= 5 */',
        '    a[i] = i;',
        '}',
      ].join('\n'),
      pitfalls: [
        '把循环条件写成 i <= n，多访问一个元素。',
        '以为越界只会读到 0：实际结果不可预测。',
      ],
      forbidden: [],
    },
    {
      id: 'uninitialized',
      title: '变量未初始化',
      keywords: ['未初始化', '初始值', '垃圾值', '未赋初值'],
      facts: [
        '局部变量不初始化时其值是不确定的，读取它属于未定义行为。',
        '全局变量和 static 变量会被自动初始化为 0，局部变量不会。',
        '正确做法是声明时直接初始化，或在使用前明确赋值。',
        '累加变量尤其要先置 0，否则结果会混入不确定值。',
      ],
      example: [
        'int sum = 0;   /* 累加前必须置 0 */',
        'int a;         /* 未初始化 */',
        'a = 10;        /* 使用前赋值 */',
        'sum = sum + a;',
      ].join('\n'),
      pitfalls: [
        'int sum; 之后直接 sum += a;，结果混入垃圾值。',
        '以为局部变量会自动变成 0。',
      ],
      forbidden: [],
    },
    {
      id: 'pointer',
      title: '指针与空指针',
      keywords: ['指针', '空指针', '野指针', '解引用', '悬空'],
      facts: [
        '指针未初始化就是野指针，解引用它属于未定义行为。',
        '解引用前判断是否为空：if (p != NULL)。',
        'free 之后原指针变成悬空指针，应立即置 NULL，不再解引用、不重复 free。',
        '指针类型决定解引用时读多少字节，类型不匹配会读错数据。',
      ],
      example: [
        'int *p = NULL;',
        'p = (int *)malloc(sizeof(int));',
        'if (p != NULL) {',
        '    *p = 10;',
        '    free(p);',
        '    p = NULL;      /* 避免悬空指针 */',
        '}',
      ].join('\n'),
      pitfalls: [
        '声明 int *p; 后直接 *p = 1;。',
        'free(p) 之后继续使用 p。',
      ],
      forbidden: [],
    },
    {
      id: 'dynamic_memory',
      title: '动态内存分配',
      keywords: ['malloc', 'free', '动态内存', '内存泄漏', '内存分配'],
      facts: [
        'malloc 可能返回 NULL（内存不足），使用前必须判空。',
        'malloc 的参数是字节数，用 sizeof 计算：malloc(n * sizeof(int))。',
        '申请的内存必须 free，且只能 free 一次；free(NULL) 是安全的。',
        'malloc 不会初始化内存，需要清零时用 calloc。',
      ],
      example: [
        'int *arr = (int *)malloc(10 * sizeof(int));',
        'if (arr == NULL) {',
        '    /* 申请失败，必须处理 */',
        '    return -1;',
        '}',
        '/* 使用 arr */',
        'free(arr);',
        'arr = NULL;',
      ].join('\n'),
      pitfalls: [
        'malloc 之后不判空直接解引用。',
        '申请后忘记 free，造成内存泄漏。',
        '同一块内存 free 两次。',
      ],
      forbidden: [],
    },
    {
      id: 'string',
      title: '字符串与结束符',
      keywords: ['字符串', '结束符', 'strlen', 'strcpy', 'char 数组'],
      facts: [
        'C 字符串以 \\0 结尾，字符数组至少要留一个位置给它：char buf[6] 最多存 5 个字符。',
        'strlen 返回 \\0 之前的字符数，不含结束符；sizeof 返回整个数组的字节数。',
        'strcpy 不检查目标容量，可能越界；改用 strncpy 或 snprintf，并手动补结束符。',
        '字符串字面量不能修改：char *s = "abc"; s[0] = \'x\'; 是未定义行为。',
      ],
      example: [
        'char buf[6] = "hello";   /* 5 个字符 + 结束符，刚好放下 */',
        '/* char buf[5] = "hello"; 放不下结束符，越界 */',
        'printf("%zu\\n", strlen(buf));   /* 5 */',
        'printf("%zu\\n", sizeof(buf));   /* 6 */',
      ].join('\n'),
      pitfalls: [
        'char buf[5] = "hello"; 少算结束符的位置。',
        '修改字符串字面量。',
        '用 strlen 的返回值当作缓冲区总容量。',
      ],
      forbidden: [],
    },
    {
      id: 'undefined_behavior',
      title: '未定义行为概述',
      keywords: ['未定义', 'undefined', 'UB'],
      facts: [
        '未定义行为指 C/C++ 标准没有规定结果的操作，编译器可以给出任何结果：看似正常、崩溃，或不同机器结果不同。',
        '常见类型包括：数组越界、有符号整型溢出、空指针或野指针解引用、读取未初始化变量、修改字符串字面量、整数除零。',
        '未定义行为不等于一定报错；一段代码在某个编译器上跑通，不代表它正确。',
        '排查顺序：先看数组下标与循环边界，再看指针是否判空、内存是否释放，最后看整型范围与除零。',
      ],
      example: [
        'int a[3];',
        'a[3] = 1;              /* 越界写：未定义行为 */',
        '',
        'int x = INT_MAX;',
        'x = x + 1;             /* 有符号溢出：未定义行为 */',
        '',
        'int *p = NULL;',
        '*p = 1;                /* 空指针解引用：未定义行为 */',
      ].join('\n'),
      pitfalls: [
        '用「我这台机器上能跑」证明代码正确。',
        '把未定义行为当成一定会崩溃，因此看到程序没崩就认为没问题。',
      ],
      forbidden: [],
    },
  ];

  // 按知识点文本匹配事实卡：关键词命中即计入，按命中数降序，最多取 limit 张
  function matchFacts(topic, limit) {
    var text = (topic || '').toLowerCase();
    if (!text) return [];
    var max = (typeof limit === 'number' && limit > 0) ? limit : 3;
    var scored = [];
    FACTS.forEach(function (card) {
      var hits = (card.keywords || []).filter(function (kw) {
        return kw && text.indexOf(String(kw).toLowerCase()) >= 0;
      }).length;
      // 卡片标题被直接提到时，视为强命中
      if (text.indexOf(card.title.toLowerCase()) >= 0) hits += 2;
      if (hits > 0) scored.push({ card: card, hits: hits });
    });
    scored.sort(function (a, b) { return b.hits - a.hits; });
    return scored.slice(0, max).map(function (s) { return s.card; });
  }

  // 构造 system prompt：事实约束 + 命中的标准结论
  function buildSystemPrompt(cards) {
    var list = cards || [];
    var lines = [
      '你是 C/C++ 教学老师，面向高校学生讲解知识点。用简洁中文回答，用 markdown。',
      '内容需要包含：错误原因、正确用法、示例代码。',
      '必须遵守以下事实约束，不得与之矛盾：',
    ];
    STRICT_RULES.forEach(function (r) { lines.push('- ' + r); });
    if (list.length) {
      lines.push('');
      lines.push('以下是与本知识点相关的标准结论，只能在此基础上讲解，不得引入与之一致性冲突的数值或结论：');
      list.forEach(function (card) {
        lines.push('【' + card.title + '】');
        card.facts.forEach(function (f) { lines.push('- ' + f); });
      });
    }
    return lines.join('\n');
  }

  // 构造 user prompt
  function buildUserPrompt(topic, cards) {
    var list = cards || [];
    var base = '知识点：' + (topic || '');
    if (list.length) {
      return base + '\n请严格依据上面给出的标准结论讲解，不要自行补充未列出的具体数值。';
    }
    return base + '\n如果不确定某个具体数值或结论，请直接说明「需要查证」，不要编造。';
  }

  // 本地标准讲解（AI 失败或结论冲突时的确定性兜底）
  // 注意：项目内 simpleMarkdown 只支持代码块、行内代码、加粗与换行，
  // 因此这里不使用标题与列表语法，改用加粗行与「·」符号。
  function renderFactText(cards) {
    var list = cards || [];
    if (!list.length) return '';
    var parts = [];
    list.forEach(function (card, idx) {
      if (idx > 0) parts.push('');
      parts.push('**' + card.title + '**');
      parts.push('');
      parts.push('正确结论：');
      card.facts.forEach(function (f) { parts.push('· ' + f); });
      parts.push('');
      parts.push('示例：');
      parts.push('```');
      parts.push(card.example);
      parts.push('```');
      parts.push('');
      parts.push('易错点：');
      card.pitfalls.forEach(function (p) { parts.push('· ' + p); });
    });
    return parts.join('\n');
  }

  // 检查模型输出是否与标准结论冲突（只看卡片声明的硬冲突模式）
  function detectConflict(text, cards) {
    var list = cards || [];
    var body = text || '';
    for (var i = 0; i < list.length; i++) {
      var patterns = list[i].forbidden || [];
      for (var j = 0; j < patterns.length; j++) {
        if (patterns[j].test(body)) return list[i];
      }
    }
    return null;
  }

  var api = {
    STRICT_RULES: STRICT_RULES,
    FACTS: FACTS,
    matchFacts: matchFacts,
    buildSystemPrompt: buildSystemPrompt,
    buildUserPrompt: buildUserPrompt,
    renderFactText: renderFactText,
    detectConflict: detectConflict,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.CodeMentorKbFacts = api;
})(typeof window !== 'undefined' ? window : this);
