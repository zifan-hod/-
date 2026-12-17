/* CodeMentor AI 针对性练习推荐引擎
 * 职责：根据代码诊断命中的知识点，从练习题库中匹配具有明确知识关联的练习题，
 * 并生成推荐原因。与 app.js 解耦，可被 Node 单测。
 * 浏览器端挂到 window.CodeMentorRecommend，Node 通过 require 加载。
 */
(function (global) {
  'use strict';

  // 难度标签与样式类映射（与 app.js refreshPractice 保持一致）
  var DIFF_LABEL = { easy: '基础', medium: '进阶', hard: '综合' };

  function diffLabel(diff) {
    return DIFF_LABEL[diff] || '未分级';
  }

  // 知识点是否匹配：双向包含，兼容「数组」↔「数组与循环」这类粗细粒度差异
  function kpMatch(exerciseKp, hitKp) {
    var a = (exerciseKp || '').trim();
    var b = (hitKp || '').trim();
    if (!a || !b) return false;
    return a.indexOf(b) >= 0 || b.indexOf(a) >= 0;
  }

  // 从命中知识点列表匹配练习题（去重，保留原顺序）
  // @param exercises 题库数组，每项含 knowledge_point
  // @param hitKps    命中的知识点数组（去重后）
  // @param limit     最多返回条数
  function matchExercises(exercises, hitKps, limit) {
    var kps = (hitKps || []).filter(Boolean);
    var pool = (exercises || []);
    var out = [];
    var seen = {};
    kps.forEach(function (hit) {
      pool.forEach(function (e) {
        if (seen[e.id]) return;
        if (kpMatch(e.knowledge_point, hit)) {
          seen[e.id] = true;
          out.push(e);
        }
      });
    });
    return (typeof limit === 'number' && limit > 0) ? out.slice(0, limit) : out;
  }

  // 生成推荐原因：说明「为何推荐这道题」以及「对应哪次诊断命中的知识点」
  // @param exercise  题目对象
  // @param hitKps    命中的知识点数组
  function recommendReason(exercise, hitKps) {
    var kps = (hitKps || []).filter(Boolean);
    var matched = kps.filter(function (hit) { return kpMatch(exercise.knowledge_point, hit); });
    var kp = matched[0] || exercise.knowledge_point || '相关知识点';
    return '你本次代码命中了「' + kp + '」相关问题，推荐这道题巩固对应技能。';
  }

  // 将一道题目 + 命中的知识点组装为「推荐卡片」所需的数据结构
  // 返回字段：id/title/description/knowledge_point/difficulty/diffLabel/reason
  function buildRecommendation(exercise, hitKps) {
    exercise = exercise || {};
    return {
      id: exercise.id,
      title: exercise.title || '',
      description: exercise.description || '',
      knowledge_point: exercise.knowledge_point || '',
      difficulty: exercise.difficulty || 'easy',
      diffLabel: diffLabel(exercise.difficulty),
      reason: recommendReason(exercise, hitKps),
    };
  }

  // 无匹配知识点时的兜底说明（不随机推荐、不伪造关联）
  function noMatchMessage(hitKps) {
    var kps = (hitKps || []).filter(Boolean);
    if (kps.length) {
      return '当前知识点' + (kps.length > 1 ? '（' + kps.join('、') + '）' : '「' + kps[0] + '」') + '暂无匹配练习。你可以到「针对性练习」页浏览全部题目，或继续完成其他基础练习。';
    }
    return '本次诊断未识别出明确的知识点，暂无针对性练习可推荐。你可以到「针对性练习」页自选题目巩固。';
  }

  var api = {
    DIFF_LABEL: DIFF_LABEL,
    diffLabel: diffLabel,
    kpMatch: kpMatch,
    matchExercises: matchExercises,
    recommendReason: recommendReason,
    buildRecommendation: buildRecommendation,
    noMatchMessage: noMatchMessage,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.CodeMentorRecommend = api;
})(typeof window !== 'undefined' ? window : this);
