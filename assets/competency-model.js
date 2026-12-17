/* Evidence processing; the caller supplies identity and trust verification. */
(function (global) {
  'use strict';
  function fail(field, message) { return { ok: false, data: null, errors: [{ code: 'E_INVALID_INPUT', field: field, message: message }] }; }
  function buildEvidence(inputs, kg, options) {
    if (!Array.isArray(inputs) || !kg || typeof kg.getNode !== 'function' || !options || typeof options.evidenceKey !== 'function' || typeof options.verifyEvidence !== 'function') return fail(null, '缺少证据输入、知识图谱或验证依赖');
    var evidence = [], history = [], dropped = [];
    inputs.forEach(function (row) {
      var reason = null, key = null;
      if (!row || typeof row !== 'object') reason = 'E_INVALID_RECORD';
      else if (!row.question_id || typeof row.question_id !== 'string') reason = 'E_NOT_FOUND';
      else if (!row.question_version || typeof row.question_version !== 'string') reason = 'E_VERSION_UNCONFIRMED';
      else if (!row.kp_id || !kg.getNode(row.kp_id)) reason = 'E_UNMATCHED_KP';
      else if (row.completed !== true || !['correct', 'partially_correct', 'incorrect'].includes(row.correctness) || (row.score !== null && (!Number.isFinite(row.score) || row.score < 0 || row.score > 100)) || !Number.isFinite(row.occurred_at) || !['assessment', 'training'].includes(row.source_type) || row.is_duplicate === true || row.is_test === true) reason = 'E_INVALID_RECORD';
      else if (!row.scoring_provenance || !['trusted_local', 'trusted_server'].includes(row.scoring_provenance.result_source) || row.scoring_provenance.question_id !== row.question_id || row.scoring_provenance.question_version !== row.question_version || options.verifyEvidence(row) !== true) reason = 'E_UNTRUSTED_SOURCE';
      else { key = options.evidenceKey(row); if (typeof key !== 'string' || !key) reason = 'E_INVALID_RECORD'; }
      var record = Object.assign({}, row || {}, { valid: !reason, invalid_reason: reason, evidence_key: key });
      history.push(record);
      if (reason) dropped.push({ row: row, reason_code: reason }); else evidence.push(record);
    });
    return { ok: true, data: { evidence: evidence, history: history, dropped: dropped, summary: { input_count: inputs.length, valid_count: evidence.length, dropped_count: dropped.length } }, errors: [] };
  }
  function dedupeEvidence(evidence, history) {
    var groups = new Map(), unique = Object.create(null), ties = [];
    evidence.forEach(function (e) { if (!groups.has(e.evidence_key)) groups.set(e.evidence_key, []); groups.get(e.evidence_key).push(e); });
    groups.forEach(function (records, key) {
      var latest = Math.max.apply(null, records.map(function (e) { return e.occurred_at; }));
      var candidates = records.filter(function (e) { return e.occurred_at === latest; });
      if (candidates.some(function (e) { return e.source_type === 'assessment'; })) candidates = candidates.filter(function (e) { return e.source_type === 'assessment'; });
      if (candidates.length > 1 && candidates.every(function (e) { return Number.isSafeInteger(e.sequence); })) {
        var seq = Math.max.apply(null, candidates.map(function (e) { return e.sequence; }));
        candidates = candidates.filter(function (e) { return e.sequence === seq; });
      }
      function content(e) { return JSON.stringify([e.question_id, e.question_version, e.kp_id, e.question_type, e.difficulty, e.correctness, e.score, e.scoring_provenance]); }
      if (candidates.every(function (e) { return content(e) === content(candidates[0]); })) unique[key] = candidates[0];
      else ties.push({ evidence_key: key, candidates: candidates });
    });
    return { unique: unique, unresolved_ties: ties, history: history || evidence };
  }
  function computeKpAbility(kpId, dedupe) {
    var current = Object.create(null), types = new Set(), difficulties = new Set(), dist = { correct: 0, partially_correct: 0, incorrect: 0, undetermined: 0 };
    Object.keys(dedupe.unique).forEach(function (key) { var e = dedupe.unique[key]; if (e.kp_id !== kpId) return; current[key] = e; dist[e.correctness]++; if (e.question_type) types.add(e.question_type); if (e.difficulty) difficulties.add(e.difficulty); });
    var ties = dedupe.unresolved_ties.filter(function (t) { return t.candidates.some(function (e) { return e.kp_id === kpId; }); });
    var attempts = dedupe.history.filter(function (e) { return e.kp_id === kpId; }).length, count = Object.keys(current).length;
    return { kp_id: kpId, attempt_count: attempts, evidence_count: count + ties.length, resolvable_evidence_count: count, current_evidence: current, unresolved_ties: ties, correctness_dist: dist, coverage: { types: Array.from(types).sort(), difficulties: Array.from(difficulties).sort(), missing: [] }, evidence_status: attempts === 0 ? 'unlearned' : count < 3 ? 'insufficient_evidence' : 'sufficient_evidence', ability_level: null };
  }
  function computeProfile(dedupe, kg, options) {
    if (!dedupe || !dedupe.unique || !Array.isArray(dedupe.history) || !Array.isArray(dedupe.unresolved_ties) || !kg || typeof kg.listAll !== 'function' || !options || !Number.isFinite(options.now) || typeof options.algorithm_version !== 'string' || !options.algorithm_version || typeof options.knowledge_schema_version !== 'string' || !options.knowledge_schema_version) return fail(null, '画像输入或版本无效');
    var domains = {}, scope = [], coverage = [];
    kg.listAll({ inScope: true }).forEach(function (node) {
      if (!domains[node.domain]) domains[node.domain] = { domain: node.domain, kp_abilities: Object.create(null), summary: { covered: 0, insufficient: [], sufficient: [] } };
      var domain = domains[node.domain], ability = computeKpAbility(node.id, dedupe);
      domain.kp_abilities[node.id] = ability;
      scope.push(node.id);
      if (ability.resolvable_evidence_count) { coverage.push(node.id); domain.summary.covered++; }
      if (ability.evidence_status === 'insufficient_evidence') domain.summary.insufficient.push(node.id);
      if (ability.evidence_status === 'sufficient_evidence') domain.summary.sufficient.push(node.id);
    });
    return { ok: true, data: { domains: domains, knowledge_scope: scope.sort(), evidence_coverage: coverage.sort(), generated_at: options.now, algorithm_version: options.algorithm_version, knowledge_schema_version: options.knowledge_schema_version }, errors: [] };
  }
  var api = { buildEvidence: buildEvidence, dedupeEvidence: dedupeEvidence, computeKpAbility: computeKpAbility, computeProfile: computeProfile };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.CodeMentorCompetencyModel = api;
}(typeof globalThis !== 'undefined' ? globalThis : this));
