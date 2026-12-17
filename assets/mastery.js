/* CodeMentor AI 学习路径掌握度引擎
 * 职责（纯函数，无 DOM/无数据库/无 AI，可独立单测）：
 *   - 统一知识点 ID 映射（诊断/题库/学习路径/快照共用）
 *   - 计算 mastery（掌握度）与 confidence（置信度），二者分离
 *   - 判定知识点状态（未学习/初学/掌握/进阶中/薄弱/未掌握）
 *   - 识别薄弱知识点
 *   - 检查先修关系（仅影响建议，不清零后置掌握度）
 * 浏览器端挂 window.CodeMentorMastery，Node 通过 require 加载。
 */
(function (global) {
  'use strict';

  // ===== 统一知识点 ID 映射 =====
  // id -> { name: 标准中文名, aliases: 题库/诊断可能出现的别名 }
  var center = typeof module !== 'undefined' && module.exports ? require('./knowledge-center') : global.ZhiliaoKnowledgeCenter;
  if (!center) throw new Error('掌握度模块需要统一知识中心。');
  // Legacy keys remain a compatibility view, generated from the shared registry.
  // Scores and persisted snapshot keys are intentionally unchanged in P0.
  var KP_MAP = Object.create(null), PREREQUISITES = Object.create(null);
  center.list({priority:'core'}).forEach(function(node){
    var legacy = center.legacyId(node.id);
    KP_MAP[legacy]={name:node.name,aliases:[node.name].concat(node.aliases.filter(function(a){return a.type==='display_alias';}).map(function(a){return a.value;}))};
    PREREQUISITES[legacy]=node.prerequisites.map(center.legacyId);
  });

  var DIAG_WINDOW_MS = 30 * 24 * 3600 * 1000; // 诊断扣分时间窗口：30 天
  var DIAG_HIT_PENALTY = 5;                    // 每次命中扣 5 分
  var DIAG_MAX_PENALTY = 15;                   // 扣分上限 15 分
  var MASTERY_THRESHOLD = 80;                  // 掌握线
  var CONFIDENCE_FULL = 3;                     // 有效证据量达到 3 视为置信度满分

  // ===== 知识点 ID 归一化 =====
  // 输入中文名或 id，返回标准 id；无法识别返回 null
  function normalizeKp(name) {
    var n = (name || '').trim();
    if (!n) return null;
    var canonical = center.canonicalId(n, {language:'c'});
    if (canonical && center.legacyId(canonical)) return center.legacyId(canonical);
    if (KP_MAP[n]) return n; // 直接是 id
    var ids = Object.keys(KP_MAP);
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      var map = KP_MAP[id];
      if (map.name === n) return id;
      for (var j = 0; j < map.aliases.length; j++) {
        if (map.aliases[j] === n) return id;
      }
    }
    // 双向包含兜底（兼容"printf 函数的使用"→函数 等）
    for (var k = 0; k < ids.length; k++) {
      var id2 = ids[k];
      var nm = KP_MAP[id2].name;
      if (nm.indexOf(n) >= 0 || n.indexOf(nm) >= 0) return id2;
    }
    return null;
  }

  function getName(id) {
    return KP_MAP[id] ? KP_MAP[id].name : (id || '');
  }

  function getPrerequisites(id) {
    return PREREQUISITES[id] || [];
  }

  // ===== 评分记录筛选与降级 =====
  // completed：is_correct 为布尔（非 null）的记录（partial/error 时 is_correct=null，被排除）
  function isCompleted(a) {
    return !!(a && (a.is_correct === true || a.is_correct === false));
  }

  // 证据权重：完整评分=1，旧记录（score 为 NULL）降级为 0.5
  function evidenceWeight(a) {
    return (a.score !== null && a.score !== undefined && !isNaN(a.score)) ? 1 : 0.5;
  }

  // 取评分（兼容旧记录 score=NULL → is_correct 映射 100/0）
  function getScore(a) {
    if (a.score !== null && a.score !== undefined && !isNaN(a.score)) return a.score;
    if (a.is_correct === true) return 100;
    if (a.is_correct === false) return 0;
    return null;
  }

  // ===== 时间加权平均得分 S（最近 N 次，N≤3）=====
  // 权重 [1,2,3] 对应 [最早,中间,最近]，S = Σ(wi*si)/Σ(wi)
  function timeWeightedScore(completedSortedDesc) {
    var n = Math.min(3, completedSortedDesc.length);
    var recent = completedSortedDesc.slice(0, n);      // 最近在前
    var scores = recent.map(getScore).reverse();        // 转为 [最早 ... 最近]
    var weights = [];
    for (var i = 0; i < n; i++) weights.push(i + 1);    // [1,2,3]
    var sumW = 0, sumWS = 0;
    for (var j = 0; j < n; j++) {
      var s = scores[j];
      if (s === null || s === undefined || isNaN(s)) continue;
      sumW += weights[j];
      sumWS += s * weights[j];
    }
    return sumW === 0 ? null : (sumWS / sumW);
  }

  // ===== 正确率 A（最近 N 次，N≤3，换算百分制）=====
  function accuracy(completedSortedDesc) {
    var n = Math.min(3, completedSortedDesc.length);
    var recent = completedSortedDesc.slice(0, n);
    var correct = recent.filter(function (a) { return a.is_correct === true; }).length;
    return (correct / n) * 100;
  }

  // ===== 诊断扣分 P（最近 30 天，同次诊断同知识点只算一次，上限 15）=====
  function diagnosisPenalty(kpId, diagnoses, now) {
    var cutoff = now - DIAG_WINDOW_MS;
    var hits = 0;
    (diagnoses || []).forEach(function (d) {
      var t = d && d.created_at ? new Date(d.created_at).getTime() : NaN;
      if (isNaN(t) || t < cutoff) return; // 超过窗口
      var kps = d.knowledge_points || [];
      var hitThisDiag = false;
      for (var i = 0; i < kps.length; i++) {
        if (normalizeKp(kps[i]) === kpId) { hitThisDiag = true; break; }
      }
      if (hitThisDiag) hits++;
    });
    return Math.min(DIAG_MAX_PENALTY, hits * DIAG_HIT_PENALTY);
  }

  // ===== 状态判定 =====
  function judgeStatus(mastery, attemptsCount, lastTwoCorrect) {
    if (attemptsCount === 0) return 'unlearned';       // 未学习
    if (attemptsCount === 1) return 'beginner';        // 初学（单次不判掌握）
    if (lastTwoCorrect && mastery >= MASTERY_THRESHOLD) return 'mastered'; // 掌握
    if (mastery >= 60) return 'progressing';           // 进阶中
    if (mastery >= 40) return 'weak';                  // 薄弱
    return 'not_mastered';                             // 未掌握
  }

  // ===== 计算单个知识点 =====
  // @param kpId      知识点 id
  // @param attempts  该知识点相关作答记录 [{score,is_correct,created_at}]
  // @param diagnoses 诊断记录 [{knowledge_points:[],created_at}]
  // @param now       当前时间戳（毫秒）
  function computeMastery(kpId, attempts, diagnoses, now) {
    now = now || Date.now();
    var base = {
      id: kpId, name: getName(kpId), mastery: null, confidence: 0,
      status: 'unlearned', effectiveN: 0, attemptsCount: 0,
      lastTwoCorrect: false, prerequisiteNote: [],
    };
    var completed = (attempts || []).filter(isCompleted);
    if (!completed.length) return base;

    // 按时间降序（最近在前）
    completed.sort(function (a, b) {
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    });

    var S = timeWeightedScore(completed);
    var A = accuracy(completed);
    var P = diagnosisPenalty(kpId, diagnoses, now);

    var mastery = null;
    if (S !== null) {
      mastery = Math.max(0, Math.round(S * 0.8 + A * 0.2 - P));
    } else {
      // 全部 score 无效（理论不会发生，因为 getScore 有兜底），回退用正确率
      mastery = Math.max(0, Math.round(A - P));
    }

    var effectiveN = 0;
    completed.forEach(function (a) { effectiveN += evidenceWeight(a); });
    effectiveN = Math.round(effectiveN * 100) / 100;
    var confidence = Math.min(1, effectiveN / CONFIDENCE_FULL);
    var attemptsCount = completed.length;
    var lastTwoCorrect = attemptsCount >= 2 && completed[0].is_correct === true && completed[1].is_correct === true;
    var status = judgeStatus(mastery, attemptsCount, lastTwoCorrect);

    base.mastery = mastery;
    base.confidence = confidence;
    base.status = status;
    base.effectiveN = effectiveN;
    base.attemptsCount = attemptsCount;
    base.lastTwoCorrect = lastTwoCorrect;
    return base;
  }

  // ===== 先修关系建议（不清零后置 mastery，仅给出建议文案）=====
  function computePrerequisiteNote(kpId, allResults) {
    var prereqs = getPrerequisites(kpId);
    var unmet = prereqs.filter(function (pid) {
      var r = allResults[pid];
      return !r || r.status !== 'mastered';
    });
    return unmet.map(function (pid) { return '建议先巩固：' + getName(pid); });
  }

  // ===== 计算全部知识点 =====
  // @param attemptsByKp { kpId: [attempts] }
  function computeAll(attemptsByKp, diagnoses, now) {
    now = now || Date.now();
    var results = {};
    Object.keys(KP_MAP).forEach(function (id) {
      results[id] = computeMastery(id, (attemptsByKp && attemptsByKp[id]) || [], diagnoses, now);
    });
    // 补齐先修建议
    Object.keys(KP_MAP).forEach(function (id) {
      results[id].prerequisiteNote = computePrerequisiteNote(id, results);
    });
    return results;
  }

  // ===== 识别薄弱知识点（有作答记录且 mastery<60）=====
  function weakNodes(results) {
    results = results || {};
    return Object.keys(results).filter(function (id) {
      var r = results[id];
      return (r.status === 'weak' || r.status === 'not_mastered');
    });
  }

  // ===== 快照序列化（用稳定 ID 作 key）=====
  function serializeSnapshot(results, algorithmVersion) {
    results = results || {};
    var nodes = {};
    Object.keys(results).forEach(function (id) {
      var r = results[id];
      nodes[id] = {
        name: r.name,
        mastery: r.mastery,
        confidence: r.confidence,
        status: r.status,
      };
    });
    return { version: 1, algorithm_version: algorithmVersion || 'v1', nodes: nodes };
  }

  // 快照是否"明显变化"（任一节点 mastery 差≥5 或 confidence 差≥阈值 或 status 变化）
  function isSnapshotChanged(prev, next) {
    if (!prev || !prev.nodes) return true;
    var prevNodes = prev.nodes || {};
    var nextNodes = next.nodes || {};
    var ids = Object.keys(nextNodes);
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      var p = prevNodes[id];
      var n = nextNodes[id];
      if (!p) return true; // 新节点
      if ((n.mastery === null) !== (p.mastery === null)) return true;
      if (n.mastery !== null && p.mastery !== null && Math.abs(n.mastery - p.mastery) >= 5) return true;
      if (n.confidence !== p.confidence && Math.abs(n.confidence - p.confidence) >= (1 / CONFIDENCE_FULL)) return true;
      if (n.status !== p.status) return true;
    }
    return false;
  }

  var api = {
    KP_MAP: KP_MAP,
    PREREQUISITES: PREREQUISITES,
    DIAG_WINDOW_MS: DIAG_WINDOW_MS,
    DIAG_MAX_PENALTY: DIAG_MAX_PENALTY,
    MASTERY_THRESHOLD: MASTERY_THRESHOLD,
    normalizeKp: normalizeKp,
    getName: getName,
    getPrerequisites: getPrerequisites,
    isCompleted: isCompleted,
    evidenceWeight: evidenceWeight,
    getScore: getScore,
    timeWeightedScore: timeWeightedScore,
    accuracy: accuracy,
    diagnosisPenalty: diagnosisPenalty,
    judgeStatus: judgeStatus,
    computeMastery: computeMastery,
    computeAll: computeAll,
    weakNodes: weakNodes,
    serializeSnapshot: serializeSnapshot,
    isSnapshotChanged: isSnapshotChanged,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.CodeMentorMastery = api;
})(typeof window !== 'undefined' ? window : this);
