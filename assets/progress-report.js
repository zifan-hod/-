/* Pure comparison of profile versions and knowledge coverage. */
(function (global) {
  'use strict';

  function failure(message) {
    return { ok: false, data: null, errors: [{ code: 'E_NOT_COMPARABLE', field: null, message: message }] };
  }

  function validProfile(profile) {
    return profile && typeof profile.algorithm_version === 'string' && profile.algorithm_version.length > 0 &&
      typeof profile.knowledge_schema_version === 'string' && profile.knowledge_schema_version.length > 0 &&
      Array.isArray(profile.knowledge_scope) && Array.isArray(profile.evidence_coverage) &&
      profile.knowledge_scope.every(function (id) { return typeof id === 'string' && id.length > 0; }) &&
      profile.evidence_coverage.every(function (id) { return typeof id === 'string' && profile.knowledge_scope.indexOf(id) !== -1; });
  }

  function computeDelta(current, previous) {
    if (!validProfile(current) || !validProfile(previous)) return failure('画像缺少有效版本或覆盖范围');
    var data = { comparison_status: 'comparable', comparable_kps: [], new_coverage: [], improved: [], declined: [], stable: [] };
    if (current.algorithm_version !== previous.algorithm_version || current.knowledge_schema_version !== previous.knowledge_schema_version) {
      data.comparison_status = 'not_comparable';
      return { ok: true, data: data, errors: [] };
    }
    var scope = new Set(current.knowledge_scope);
    var oldScope = new Set(previous.knowledge_scope);
    var coverage = new Set(current.evidence_coverage);
    var oldCoverage = new Set(previous.evidence_coverage);
    if (scope.size !== oldScope.size || Array.from(scope).some(function (id) { return !oldScope.has(id); })) data.comparison_status = 'partial';
    data.comparable_kps = Array.from(coverage).filter(function (id) { return oldCoverage.has(id) && oldScope.has(id); }).sort();
    data.new_coverage = Array.from(coverage).filter(function (id) { return !oldCoverage.has(id); }).sort();
    return { ok: true, data: data, errors: [] };
  }

  function describeEvidence(profile) {
    var domains = profile.domains || {};
    var summary = { evidence_count: 0, resolvable_evidence_count: 0, question_types: [], difficulties: [], uncovered_kps: [], insufficient_evidence_kps: [] };
    var types = new Set(), difficulties = new Set(), abilities = {};
    Object.keys(domains).forEach(function (domain) {
      var entries = domains[domain] && domains[domain].kp_abilities || {};
      Object.keys(entries).forEach(function (id) { abilities[id] = entries[id]; });
    });
    Array.from(new Set(profile.knowledge_scope)).sort().forEach(function (id) {
      var ability = abilities[id];
      if (!ability || !profile.evidence_coverage.includes(id)) summary.uncovered_kps.push(id);
      if (!ability) return;
      summary.evidence_count += ability.evidence_count || 0;
      summary.resolvable_evidence_count += ability.resolvable_evidence_count || 0;
      if (ability.evidence_status === 'insufficient_evidence') summary.insufficient_evidence_kps.push(id);
      var coverage = ability.coverage || {};
      (coverage.types || []).forEach(function (item) { types.add(item); });
      (coverage.difficulties || []).forEach(function (item) { difficulties.add(item); });
    });
    summary.question_types = Array.from(types).sort();
    summary.difficulties = Array.from(difficulties).sort();
    return summary;
  }

  function buildReport(profile, snapshots, kg, options) {
    if (!validProfile(profile) || !Array.isArray(snapshots) || !options || !Number.isFinite(options.now)) {
      return { ok: false, data: null, errors: [{ code: 'E_INVALID_INPUT', field: null, message: '画像、快照或生成时间无效' }] };
    }
    if (!profile.knowledge_scope.length) return { ok: false, data: null, errors: [{ code: 'E_INSUFFICIENT_DATA', field: 'knowledge_scope', message: '画像范围为空' }] };
    var delta = null, notes = ['能力变化算法尚未确定，暂不计算能力升降。'];
    if (snapshots.length) {
      var snapshot = snapshots[0];
      if (!snapshot || !snapshot.profile || snapshot.algorithm_version !== snapshot.profile.algorithm_version || snapshot.knowledge_schema_version !== snapshot.profile.knowledge_schema_version) return failure('快照版本元数据缺失或不一致');
      var comparison = computeDelta(profile, snapshot.profile);
      if (!comparison.ok) return comparison;
      delta = comparison.data;
    } else notes.push('暂无历史画像，无法进行阶段比较。');
    return { ok: true, data: { generated_at: options.now, comparison_status: delta ? delta.comparison_status : null, delta: delta, evidence: describeEvidence(profile), notes: notes }, errors: [] };
  }

  function renderText(report) {
    var labels = { comparable: '可比较', partial: '部分可比较', not_comparable: '不可比较' };
    var lines = ['成长报告', '比较状态：' + (labels[report.comparison_status] || '暂无历史画像'), '可确定的有效证据题目：' + report.evidence.resolvable_evidence_count + ' 道', '未覆盖知识点：' + report.evidence.uncovered_kps.length + ' 个'];
    if (report.delta && report.delta.new_coverage.length) lines.push('新增覆盖：' + report.delta.new_coverage.join('、'));
    return lines.concat(report.notes).join('\n');
  }

  var api = { computeDelta: computeDelta, describeEvidence: describeEvidence, buildReport: buildReport, renderText: renderText };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.CodeMentorProgressReport = api;
}(typeof globalThis !== 'undefined' ? globalThis : this));
