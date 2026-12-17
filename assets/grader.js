/* CodeMentor AI 练习评分引擎
 * 按题目（知识点 + 难度）配置评分维度与权重，明确区分：
 *   - 客观维度：本地规则可确定性检查（语法错误、关键元素覆盖、结构完整性）
 *   - AI 维度：语义与逻辑判断（逻辑正确性、边界处理、算法合理性）
 *   - 不可判断：明确标注，不计分
 * AI 失败时返回 partial 状态，不把客观分伪装成完整成绩，也不因此误判对错。
 * 浏览器端挂 window.CodeMentorGrader，Node 通过 require 加载。
 */
(function (global) {
  'use strict';

  // 复用本地规则引擎（浏览器由 rules.js 先行加载；Node 环境 require）
  var CodeMentorRules = global.CodeMentorRules;
  if (!CodeMentorRules && typeof require !== 'undefined') {
    try { CodeMentorRules = require('./rules.js').CodeMentorRules; } catch (e) { CodeMentorRules = null; }
  }

  var PASS_THRESHOLD = 60; // 等级分档及格线（仅用于 gradeFromScore，不用于正确性判定）

  // 等级分档（由 score 推导）
  function gradeFromScore(score) {
    if (score === null || score === undefined || isNaN(score)) return null;
    if (score >= 90) return '优秀';
    if (score >= 75) return '良好';
    if (score >= PASS_THRESHOLD) return '及格';
    return '需加强';
  }

  // ===== 正确性判定（与分数彻底分离）=====
  // correctness 枚举：correct / partially_correct / incorrect / undetermined
  var CORRECTNESS_VALUES = ['correct', 'partially_correct', 'incorrect', 'undetermined'];

  // correctness → is_correct 映射（正确性独立于分数）
  var CORRECTNESS_TO_IS_CORRECT = {
    'correct': true,
    'partially_correct': false,
    'incorrect': false,
    'undetermined': null,
  };

  function normalizeCorrectness(c) {
    return (CORRECTNESS_VALUES.indexOf(c) >= 0) ? c : 'undetermined';
  }

  function isCorrectFromCorrectness(correctness) {
    return CORRECTNESS_TO_IS_CORRECT[normalizeCorrectness(correctness)];
  }

  // 每个知识点需要覆盖的「关键元素」及检测正则
  var ELEMENT_CHECKS = {
    '数组与循环': [
      { name: '数组声明', re: /\[\s*\d*\s*\]/ },
      { name: '循环结构', re: /\b(for|while)\s*\(/ },
    ],
    '指针': [
      { name: '指针或取地址', re: /(\*\s*\w|\w\s*\[\s*\]|\b&\w)/ },
    ],
    '字符串': [
      { name: '字符数组', re: /\bchar\s+\w+\s*\[/ },
      { name: '字符串结束符', re: /\\0/ },
    ],
    '动态内存': [
      { name: '内存分配', re: /\b(malloc|calloc|realloc)\s*\(/ },
      { name: '内存释放', re: /\bfree\s*\(/ },
    ],
    '变量与数据类型': [
      { name: '变量声明', re: /\b(int|float|double|char|long)\s+\w+/ },
      { name: '变量初始化', re: /\b(int|float|double|char|long)\s+\w+\s*=/ },
    ],
    '运算符与表达式': [
      { name: '比较运算符', re: /(==|!=|<=|>=|<|>)/ },
      { name: '算术表达式', re: /[+\-*\/%]\s*\w/ },
    ],
    '输入输出': [
      { name: '输入函数', re: /\b(scanf|getchar|gets)\s*\(/ },
      { name: '输出函数', re: /\b(printf|putchar|puts)\s*\(/ },
    ],
    '控制流': [
      { name: '循环或条件', re: /\b(for|while|if|switch)\b/ },
      { name: '终止或更新', re: /(\+\+|\-\-|break|return)/ },
    ],
    '函数': [
      { name: '函数定义', re: /\b(int|void|float|double|char|long)\s+\w+\s*\([^)]*\)\s*\{/ },
      { name: '返回语句', re: /\breturn\b/ },
    ],
    '结构体': [
      { name: '结构体定义', re: /\bstruct\s+\w+/ },
      { name: '成员访问', re: /(\.|->)\s*\w/ },
    ],
  };

  // 按难度配置客观/AI 权重（easy 客观为主、hard AI 为主）
  var DIFFICULTY_WEIGHTS = {
    easy: { objective: 0.7, ai: 0.3 },
    medium: { objective: 0.5, ai: 0.5 },
    hard: { objective: 0.3, ai: 0.7 },
  };

  // 客观评分三个子维度及权重
  var OBJ_DIMS = [
    { key: 'syntax', label: '语法正确性', weight: 0.5 },
    { key: 'elements', label: '关键元素覆盖', weight: 0.3 },
    { key: 'structure', label: '代码结构完整性', weight: 0.2 },
  ];

  // 无法可靠自动判断的维度（明确标注，不计分）
  function uncheckedDims() {
    return ['代码风格与命名规范', '性能优化程度', '复杂算法正确性'];
  }

  // 知识点匹配：双向包含，兼容「数组」↔「数组与循环」
  function kpMatch(kp, key) {
    var a = (kp || '').trim(); var b = (key || '').trim();
    if (!a || !b) return false;
    return a.indexOf(b) >= 0 || b.indexOf(a) >= 0;
  }

  // 找到题目知识点对应的关键元素检查项
  function elementsFor(knowledgePoint) {
    var kp = (knowledgePoint || '').trim();
    if (kp) {
      var keys = Object.keys(ELEMENT_CHECKS);
      for (var i = 0; i < keys.length; i++) {
        if (kpMatch(kp, keys[i])) return ELEMENT_CHECKS[keys[i]];
      }
    }
    return []; // 未知知识点不做元素覆盖检查
  }

  // 结构完整性得分（0-100）
  function structureScore(code) {
    var c = (code || '').trim();
    if (!c) return 0;
    var s = 100;
    if (!/\bmain\s*\(/.test(c)) s -= 50; // 缺 main 函数
    if (!/\breturn\b/.test(c)) s -= 20;  // 缺 return
    return Math.max(0, s);
  }

  // 客观评分：返回 { score, syntaxIssues, missingElements, unchecked }
  function scoreObjective(code, knowledgePoint) {
    var c = (code || '').trim();
    if (!c) {
      return { score: 0, syntaxIssues: ['代码为空'], missingElements: [], unchecked: uncheckedDims() };
    }

    // 1. 语法正确性：复用本地规则引擎，统计 high 级错误
    var syntaxIssues = [];
    var syntaxScore = 100;
    if (CodeMentorRules && CodeMentorRules.analyzeCCode) {
      var issues = CodeMentorRules.analyzeCCode(c);
      var highs = issues.filter(function (it) { return it.severity === 'high'; });
      syntaxIssues = highs.map(function (it) { return it.message; });
      syntaxScore = Math.max(0, 100 - highs.length * 25);
    }

    // 2. 关键元素覆盖（按知识点）
    var checks = elementsFor(knowledgePoint);
    var missingElements = [];
    var elementScore = 100;
    if (checks.length) {
      var missed = 0;
      checks.forEach(function (ch) {
        if (!ch.re.test(c)) { missed++; missingElements.push(ch.name); }
      });
      elementScore = Math.max(0, 100 - missed * (100 / checks.length));
    }

    // 3. 结构完整性
    var structScore = structureScore(c);

    // 客观分 = 三子维度加权
    var score = 0;
    OBJ_DIMS.forEach(function (d) {
      if (d.key === 'syntax') score += syntaxScore * d.weight;
      else if (d.key === 'elements') score += elementScore * d.weight;
      else score += structScore * d.weight;
    });
    score = Math.round(score);

    return {
      score: score,
      syntaxScore: syntaxScore,
      elementScore: elementScore,
      structureScore: structScore,
      syntaxIssues: syntaxIssues,
      missingElements: missingElements,
      unchecked: uncheckedDims(),
    };
  }

  // 组合客观分 + AI 语义分，得到最终评估结果（full 状态）
  // @param objectiveScore 客观分 0-100
  // @param aiScore       AI 语义分 0-100（可为 null 表示 AI 未给分）
  // @param difficulty    easy/medium/hard
  // @param correctness   正确性独立判定（correct/partially_correct/incorrect/undetermined）
  function combineScore(objectiveScore, aiScore, difficulty, correctness) {
    var w = DIFFICULTY_WEIGHTS[difficulty] || DIFFICULTY_WEIGHTS.medium;
    if (aiScore === null || aiScore === undefined || isNaN(aiScore)) {
      // AI 未给分 → partial（仅客观分），正确性无法判断
      return buildResult({
        status: 'partial',
        score: objectiveScore,
        grade: gradeFromScore(objectiveScore),
        correctness: 'undetermined',
        objectiveScore: objectiveScore,
        aiScore: null,
      });
    }
    var score = Math.round(objectiveScore * w.objective + aiScore * w.ai);
    var corr = normalizeCorrectness(correctness);
    return buildResult({
      status: 'full',
      score: score,
      grade: gradeFromScore(score),
      correctness: corr,
      objectiveScore: objectiveScore,
      aiScore: aiScore,
    });
  }

  // 统一构造评估结果对象（score→grade 推导；is_correct 由 correctness 独立推导）
  function buildResult(o) {
    var score = o.score;
    var correctness = normalizeCorrectness(o.correctness);
    return {
      status: o.status,               // full | partial | error
      is_correct: isCorrectFromCorrectness(correctness), // 由 correctness 唯一推导
      correctness: correctness,       // 独立正确性判定
      score: score,                   // 0-100 或 null（保留，不因判错清零）
      grade: o.grade,                 // 由 score 推导（保留）
      error_reason: o.error_reason || '',
      suggestion: o.suggestion || '',
      feedback: o.feedback || '',
      objectiveScore: o.objectiveScore,
      aiScore: o.aiScore,
      unchecked: o.unchecked || uncheckedDims(),
    };
  }

  // AI 完全失败时的结果（error 状态，不伪装、不误判）
  function buildErrorResult(message) {
    return buildResult({
      status: 'error',
      correctness: 'undetermined',
      score: null,
      grade: null,
      error_reason: message || '评估失败',
      suggestion: '',
      feedback: '评估失败，请重新尝试。',
    });
  }

  // 统一 error_reason / suggestion 与 correctness 的语义一致性：
  //   - correct：不保留错误结论（即使 AI 矛盾返回 error_reason）
  //   - undetermined：不伪装确定错误，保留 AI 说法但不加本地疑似兜底
  //   - partially_correct / incorrect：保留错误原因，AI 缺失时用本地疑似问题兜底
  function reconcileFeedback(correctness, aiErrorReason, aiSuggestion, localSyntaxIssues, localMissingElements) {
    var corr = normalizeCorrectness(correctness);
    var err = (aiErrorReason || '').trim();
    var sug = (aiSuggestion || '').trim();
    if (corr === 'correct') {
      return { error_reason: '', suggestion: sug };
    }
    if (corr === 'undetermined') {
      return { error_reason: err, suggestion: sug };
    }
    // partially_correct / incorrect
    if (!err && localSyntaxIssues && localSyntaxIssues.length) {
      err = '疑似问题：' + localSyntaxIssues.join('；');
    }
    if (!sug && localMissingElements && localMissingElements.length) {
      sug = '建议补充：' + localMissingElements.join('、');
    }
    return { error_reason: err, suggestion: sug };
  }

  var api = {
    PASS_THRESHOLD: PASS_THRESHOLD,
    gradeFromScore: gradeFromScore,
    CORRECTNESS_VALUES: CORRECTNESS_VALUES,
    normalizeCorrectness: normalizeCorrectness,
    isCorrectFromCorrectness: isCorrectFromCorrectness,
    reconcileFeedback: reconcileFeedback,
    ELEMENT_CHECKS: ELEMENT_CHECKS,
    DIFFICULTY_WEIGHTS: DIFFICULTY_WEIGHTS,
    OBJ_DIMS: OBJ_DIMS,
    kpMatch: kpMatch,
    elementsFor: elementsFor,
    structureScore: structureScore,
    scoreObjective: scoreObjective,
    combineScore: combineScore,
    buildResult: buildResult,
    buildErrorResult: buildErrorResult,
    uncheckedDims: uncheckedDims,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.CodeMentorGrader = api;
})(typeof window !== 'undefined' ? window : this);
