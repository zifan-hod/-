/* Initial assessment selection. Only validated, versioned internal questions are eligible. */
(function (global) {
  'use strict';
  var DOMAINS = ['lang', 'ds', 'sys', 'db', 'eng'];
  var MAX_QUESTIONS = 30, MAX_PER_KP = 2;
  var TYPES = ['single_choice', 'multiple_choice', 'true_false', 'code_reading', 'code_fill', 'code_writing', 'scenario'];
  function fail(code, field, message) { return { ok: false, data: null, errors: [{ code: code, field: field, message: message }] }; }
  function selectInitial(bank, kg, options) {
    if (!Array.isArray(bank) || !kg || typeof kg.getNode !== 'function' || !options || typeof options.random !== 'function') return fail('E_INVALID_INPUT', null, '题库、知识图谱或随机函数无效');
    var limit = options.max_questions === undefined ? MAX_QUESTIONS : options.max_questions;
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_QUESTIONS) return fail('E_INVALID_INPUT', 'max_questions', '初始测评题数必须在 1 到 30 之间');
    var pools = Object.create(null), seen = new Set(), rejected = 0;
    DOMAINS.forEach(function (d) { pools[d] = []; });
    for (var i = 0; i < bank.length; i++) {
      var q = bank[i], node = q && kg.getNode(q.kp_id);
      if (!q || typeof q.question_id !== 'string' || !q.question_id.trim() || typeof q.question_version !== 'string' || !q.question_version.trim() || !node || node.status !== 'active' || !['core', 'P0'].includes(node.priority) || !DOMAINS.includes(node.domain) || q.source !== 'internal' || !TYPES.includes(q.question_type) || !['L1', 'L2', 'L3'].includes(q.difficulty) || seen.has(q.question_id)) { rejected++; continue; }
      seen.add(q.question_id);
      var value = options.random();
      if (!Number.isFinite(value) || value < 0 || value >= 1) return fail('E_INVALID_INPUT', 'random', '随机函数须返回 [0,1) 范围内的数值');
      pools[node.domain].push({ question: q, node: node, random: value });
    }
    if (!seen.size) return fail('E_EMPTY', 'bank', '没有可用于测评的站内题目');
    DOMAINS.forEach(function (domain) {
      pools[domain].sort(function (a, b) { var p = (a.node.priority === 'core' ? 0 : 1) - (b.node.priority === 'core' ? 0 : 1); return p || a.random - b.random || a.question.question_id.localeCompare(b.question.question_id); });
    });
    var selected = [], counts = Object.create(null), coverage = { by_domain: Object.create(null), by_kp: Object.create(null) }, shortages = [];
    DOMAINS.forEach(function (d) { coverage.by_domain[d] = 0; });
    function take(domain) {
      var pool = pools[domain], index = pool.findIndex(function (entry) { return (counts[entry.node.id] || 0) < MAX_PER_KP; });
      if (index < 0) return false;
      var entry = pool.splice(index, 1)[0], item = entry.question;
      counts[entry.node.id] = (counts[entry.node.id] || 0) + 1;
      coverage.by_kp[entry.node.id] = counts[entry.node.id]; coverage.by_domain[domain]++;
      selected.push({ question_id: item.question_id, question_version: item.question_version, kp_id: item.kp_id, question_type: item.question_type, difficulty: item.difficulty });
      return true;
    }
    DOMAINS.forEach(function (domain) {
      if (!pools[domain].length) shortages.push({ scope: 'domain', domain: domain, kp_id: null, required_count: 1, available_count: 0, shortage_count: 1, reason: 'no_available_questions' });
      else if (selected.length < limit) take(domain);
      else shortages.push({ scope: 'domain', domain: domain, kp_id: null, required_count: 1, available_count: pools[domain].length, shortage_count: 1, reason: 'question_limit' });
    });
    var progressed = true;
    while (selected.length < limit && progressed) {
      progressed = false;
      DOMAINS.forEach(function (domain) { if (selected.length < limit && take(domain)) progressed = true; });
    }
    return { ok: true, data: { stage: 'initial', questions: selected, coverage: coverage, shortages: shortages, within_limit: true, rejected_count: rejected }, errors: [] };
  }
  var api = { selectInitial: selectInitial, MAX_INITIAL_QUESTIONS: MAX_QUESTIONS, PER_KP_MAX_QUESTIONS: MAX_PER_KP };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.CodeMentorAssessment = api;
}(typeof globalThis !== 'undefined' ? globalThis : this));
