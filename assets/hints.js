/* CodeMentor AI 分层提示模板
 * 为每个知识点提供三层递进提示：
 *   第一层 = 思路提示（方向引导，不给答案）
 *   第二层 = 知识提示（解释原理）
 *   第三层 = 具体提示（指出关键位置/改法，不给完整代码）
 * 作为 AI 生成失败时的可靠降级，并保证三层内容有明确的递进关系。
 * 浏览器端挂 window.CodeMentorHints，Node 通过 require 加载。
 */
(function (global) {
  'use strict';

  // 三层提示的固定标签
  var LEVEL_LABELS = ['第一层 · 思路提示', '第二层 · 知识提示', '第三层 · 具体提示'];

  // 每个知识点的三层提示（按知识点精确 key）
  var HINTS = {
    '数组与循环': [
      '先检查循环中数组下标是否始终落在合法范围内，特别留意循环条件的边界写法。',
      '大小为 N 的数组，有效下标是 0 到 N-1。当循环条件写成 i <= N 时，最后一次迭代会访问 arr[N]，这就是越界。',
      '重点检查循环的终止条件那一行：把 <= 改成 <，并确认循环体内每次对 arr[i] 的访问都落在 0 ~ N-1 内；若循环变量还在别处被使用，注意循环结束后它的取值。'
    ],
    '指针': [
      '先确认指针是否指向了有效的内存，以及在解引用之前是否做了初始化或判空。',
      '指针保存的是地址，解引用（*p）会访问该地址处的内容。未初始化或悬空的指针被解引用是危险的；函数默认按值传参，修改形参不会影响调用处的实参。',
      '检查指针的赋值来源和函数参数声明：若要修改调用处的变量，需要按地址传递（如 int* p）并在函数内用 *p 访问；若涉及 malloc，确认使用前判断了返回值是否为 NULL。'
    ],
    '字符串': [
      '检查字符数组是否被当作字符串使用，以及末尾是否补上了结束符。',
      'C 语言字符串以 \'\\0\' 作为结束标志。用 "%s" 输出字符数组时，数组内必须存在 \'\\0\'，否则 printf 会一直读到数组边界之外。',
      '检查字符数组的声明长度是否足够容纳字符串再加一个 \'\\0\'，以及拼接或赋值之后是否手动补上了结束符。'
    ],
    '动态内存': [
      '检查 malloc/calloc 之后是否判断了返回值，以及不再使用时是否释放了内存。',
      'malloc 失败时返回 NULL，未判空就使用会导致程序崩溃；每一次 malloc 都应有一个配对的 free，否则会造成内存泄漏。',
      '在 malloc 那一行之后补一个判空分支；再找到所有 malloc 调用点，确认每一条执行路径最终都有对应的 free。'
    ],
    '变量与数据类型': [
      '检查变量在使用之前是否已经被赋值，以及它的类型是否和用途匹配。',
      '局部变量声明后如果不初始化，其值是未定义的，不能直接参与运算；整型和浮点混用还可能带来精度丢失或截断。',
      '定位到出问题的变量，看它的声明行和第一次被使用的位置，确认中间有没有赋值；必要时在声明时就给它一个初值。'
    ],
    '运算符与表达式': [
      '检查条件判断里的符号，是否把比较运算符写成了赋值符号。',
      '单个 = 是赋值，== 才是比较。在 if / while 的条件里误用 =，会让条件恒为真或恒为假。',
      '检查 if / while 的条件表达式，把误写的单个 = 改成 ==；同时留意运算符优先级，必要时加括号把意图表达清楚。'
    ],
    '输入输出': [
      '检查 scanf 的实参是否传入了变量的地址。',
      'scanf 需要把读到的值写入变量，所以必须传地址（在变量前加 &）。少了 & 会导致程序崩溃或读到错误的数据。',
      '定位 scanf 那一行，确认每个要读入的变量前面都加了 &；再核对格式串里的占位符数量和实参数量是否一致。'
    ],
    '控制流': [
      '检查循环的退出条件，以及循环变量是否在每次迭代中发生变化。',
      'for 循环由初始化、条件、更新三部分组成，缺了更新表达式循环变量就不会变，可能导致死循环。',
      '检查 for 括号里三个部分是否齐全，确认更新表达式存在且方向正确（递增或递减），让循环能逐步趋向终止。'
    ],
    '函数': [
      '检查函数是否在所有路径上都返回了值，以及递归是否设置了终止条件。',
      '有返回值的函数，每一条执行路径都要 return；递归函数必须有 base case（终止条件），否则会无限递归下去。',
      '定位函数的 return 路径，补齐缺失的返回值；如果是递归，确认有一个明确的 if 终止分支。'
    ],
    '结构体': [
      '检查结构体定义是否完整，以及访问成员的方式是否正确。',
      '结构体用 struct 名字 定义，访问成员用 .，通过指针访问则用 ->。',
      '检查结构体声明末尾是否漏了分号，以及成员访问用的是 . 还是 ->，是否和变量类型（值 / 指针）匹配。'
    ]
  };

  // 未匹配到知识点时的通用三层提示
  var GENERIC = [
    '先复述题目要求，明确输入、处理和输出分别是什么。',
    '回顾本题涉及的知识点，确认你对相关概念的理解是否正确。',
    '把你的代码分成几段，逐段对照题目要求，找出与预期不符的那一段重点排查。'
  ];

  // 知识点匹配：双向包含，兼容「数组」↔「数组与循环」这类粗细粒度差异
  function kpMatch(exerciseKp, key) {
    var a = (exerciseKp || '').trim();
    var b = (key || '').trim();
    if (!a || !b) return false;
    return a.indexOf(b) >= 0 || b.indexOf(a) >= 0;
  }

  // 根据题目知识点返回三层提示（找不到返回通用三层）
  function getHints(knowledgePoint) {
    var kp = (knowledgePoint || '').trim();
    if (kp) {
      var keys = Object.keys(HINTS);
      for (var i = 0; i < keys.length; i++) {
        if (kpMatch(kp, keys[i])) return HINTS[keys[i]];
      }
    }
    return GENERIC;
  }

  // 返回指定层级（1/2/3）的提示文本
  function getHintText(knowledgePoint, level) {
    var hints = getHints(knowledgePoint);
    var idx = (level >= 1 && level <= 3) ? (level - 1) : 0;
    return hints[idx] || GENERIC[0];
  }

  // 返回指定层级的标签
  function getLevelLabel(level) {
    var idx = (level >= 1 && level <= 3) ? (level - 1) : 0;
    return LEVEL_LABELS[idx];
  }

  var api = {
    LEVEL_LABELS: LEVEL_LABELS,
    HINTS: HINTS,
    GENERIC: GENERIC,
    kpMatch: kpMatch,
    getHints: getHints,
    getHintText: getHintText,
    getLevelLabel: getLevelLabel,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.CodeMentorHints = api;
})(typeof window !== 'undefined' ? window : this);
