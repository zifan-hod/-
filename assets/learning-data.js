/* Shared phase-1 data semantics. No SDK, AI configuration or database schema changes. */
(function (root) {
  'use strict';
  const LEGACY_KEY = 'codementor.guest-practice.v1';
  const GUEST_PREFIX = 'codementor.guest-practice.v2.';
  const knowledgeCenter = typeof module !== 'undefined' && module.exports ? require('./knowledge-center') : root.ZhiliaoKnowledgeCenter;
  function array(value) {
    if (Array.isArray(value)) return value;
    try { const parsed = JSON.parse(value || '[]'); return Array.isArray(parsed) ? parsed : []; }
    catch (_) { return []; }
  }
  function diagnoses(rows) {
    return rows.map(row => ({ ...row, knowledge_points: array(row.knowledge_points).filter(k => typeof k === 'string' && k.trim()) }));
  }
  function masteryInput(attempts, diags, exercises, mastery) {
    const index = new Map(exercises.map(ex => [String(ex.id), ex]));
    const grouped = Object.create(null);
    attempts.forEach(a => {
      const ex = index.get(String(a.exercise_id));
      const ids = Object.prototype.hasOwnProperty.call(a,'knowledge_ids') ? [...new Set(knowledgeCenter.recordKnowledge(a).ids.map(id=>knowledgeCenter.legacyId(id)).filter(Boolean))] : [ex && mastery.normalizeKp(ex.knowledge_point)].filter(Boolean);
      for (const id of ids) (grouped[id] || (grouped[id] = [])).push(a);
    });
    return { grouped, diagnoses: diagnoses(diags), knowledge: knowledgeCenter.projectLearning({attempts,diagnoses:diags,exercises},{language:'c'}) };
  }
  // Extend the read-only view. Keep legacy C snapshots and their denominators unchanged.
  function subjectAssessments(input, mastery, now) {
    const results = {};
    for (const [id, rows] of Object.entries(input.knowledge.byKnowledge)) {
      if (knowledgeCenter.legacyId(id)) continue;
      const node = knowledgeCenter.getNode(id);
      if (!node) continue;
      // Legacy diagnosis tags are scoped to C and cannot penalize another subject.
      results[id] = {...mastery.computeMastery(id, rows, [], now), name: node.name};
    }
    return results;
  }
  function metrics(attempts) {
    const correct = attempts.filter(a => a.is_correct === true).length;
    const wrong = attempts.filter(a => a.is_correct === false).length;
    const judged = correct + wrong;
    return { total: attempts.length, correct, wrong, judged, undetermined: attempts.length - judged,
      accuracy: judged ? Math.round(correct * 100 / judged) : null };
  }
  function latestByExercise(attempts) {
    const latest = Object.create(null);
    attempts.forEach(a => {
      const key = String(a.exercise_id), prev = latest[key];
      const time = Date.parse(a.created_at), old = prev && Date.parse(prev.created_at);
      // Undetermined latest submissions remain pending; they must not become a pass.
      if (!prev || (Number.isFinite(time) && (!Number.isFinite(old) || time > old ||
          (time === old && (a.client_sequence || 0) >= (prev.client_sequence || 0))))) latest[key] = a;
    });
    return latest;
  }
  function tasks(exercises, attempts) {
    const latest = latestByExercise(attempts);
    return exercises.map(ex => {
      const last = latest[String(ex.id)];
      return { exercise: ex, latest: last || null, status: !last ? 'unattempted' :
        last.is_correct === true ? 'passed' : last.is_correct === false ? 'retry' : 'pending' };
    });
  }
  function readError(message) {
    const error = new Error(message || '记录读取失败，请稍后重试。');
    error.code = 'LEARNING_READ_FAILED';
    return error;
  }
  async function read(query) {
    try {
      const result = await query();
      if (!result || result.error || !Array.isArray(result.data)) throw readError();
      // SDK pagination limits are unverified: do not label returned rows as all history.
      return { status: 'success', data: result.data, completeness: 'returned', error: null };
    } catch (_) {
      return { status: 'error', data: null, completeness: 'unknown', error: readError() };
    }
  }
  function rows(result) { if (result.status !== 'success') throw result.error; return result.data; }
  function readGuest(storage) {
    try {
      const raw = storage.getItem(LEGACY_KEY);
      const legacy = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(legacy)) throw readError();
      const valid = a => a && typeof a === 'object' && a.exercise_id != null &&
        (a.is_correct === true || a.is_correct === false || a.is_correct === null);
      if (!legacy.every(valid)) throw readError();
      const records = legacy.map((a, i) => ({ ...a, id: 'legacy:' + i, legacy_latest: true }));
      // One key per submission avoids read-modify-write loss between browser tabs.
      Object.keys(storage).filter(key => key.startsWith(GUEST_PREFIX)).sort().forEach(key => {
        const row = JSON.parse(storage.getItem(key));
        if (!valid(row) || typeof row.id !== 'string' || key !== GUEST_PREFIX + row.id) throw readError();
        records.push(row);
      });
      records.sort((a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0) ||
        (b.client_sequence || 0) - (a.client_sequence || 0));
      return { status: 'success', data: records, completeness: 'local', error: null,
        legacyCount: legacy.length };
    } catch (_) {
      return { status: 'error', data: null, completeness: 'unknown', error: readError('本机练习记录读取失败，请保留浏览器数据后重试。') };
    }
  }
  function appendGuest(storage, record) {
    const existing = rows(readGuest(storage));
    if (!record.id || storage.getItem(GUEST_PREFIX + record.id) !== null) throw new Error('作答记录标识重复，尚未保存。');
    const saved = { ...record, schema_version: 2, source: 'guest_practice',
      client_sequence: 1 + existing.reduce((max, a) => Math.max(max, a.client_sequence || 0), 0) };
    const json = JSON.stringify(saved);
    storage.setItem(GUEST_PREFIX + saved.id, json);
    if (storage.getItem(GUEST_PREFIX + saved.id) !== json) throw new Error('本机保存未确认。');
    return saved;
  }
  const api = { subjectAssessments, array, diagnoses, masteryInput, metrics, latestByExercise, tasks, read, rows, readError,
    knowledgeLinks: (sources,context) => knowledgeCenter.projectLearning(sources,context),
    readGuest, appendGuest, LEGACY_KEY, GUEST_PREFIX };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CodeMentorLearningData = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
