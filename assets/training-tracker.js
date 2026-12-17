/* Immutable training session transitions; persistence and trust are external. */
(function (global) {
  'use strict';
  function error(code, field, message) { return { ok: false, data: null, errors: [{ code: code, field: field, message: message }] }; }
  function ok(data) { return { ok: true, data: data, errors: [] }; }
  function validId(value) { return typeof value === 'string' && value.trim().length > 0; }
  function time(options, minimum) { return options && Number.isFinite(options.now) && options.now >= minimum; }
  function newId(factory) { if (typeof factory !== 'function') return null; var value = factory(); return validId(value) ? value : null; }
  function startSession(ref, kg, options) {
    if (!ref || !validId(ref.question_id) || !validId(ref.question_version) || !validId(ref.kp_id) || !kg || typeof kg.getNode !== 'function' || !time(options, 0)) return error('E_INVALID_INPUT', null, '会话参数无效');
    if (!kg.getNode(ref.kp_id)) return error('E_UNKNOWN_KP', 'kp_id', '知识点不存在');
    var sessionId = newId(options.idFactory), eventId = newId(options.idFactory);
    if (!sessionId || !eventId || sessionId === eventId) return error('E_INVALID_INPUT', 'idFactory', '未生成有效且不同的标识');
    return ok({ session_id: sessionId, exercise_ref: Object.assign({}, ref), started_at: options.now, state: 'active', hints_used: 0, answer_viewed: false, submit_count: 0, behaviors: [{ event_id: eventId, session_id: sessionId, type: 'start', occurred_at: options.now, sequence: 1 }] });
  }
  function validateSession(session) {
    var errors = [];
    if (!session || !validId(session.session_id) || !session.exercise_ref || !Array.isArray(session.behaviors) || !session.behaviors.length || !Number.isFinite(session.started_at) || !['active', 'completed', 'abandoned'].includes(session.state)) errors.push({ code: 'E_INVALID_INPUT', field: 'session', message: '会话结构无效' });
    else {
      var ids = new Set(), submits = 0, hints = 0, viewed = false;
      session.behaviors.forEach(function (event, index) {
        if (!event || !validId(event.event_id) || ids.has(event.event_id) || event.session_id !== session.session_id || event.sequence !== index + 1 || !Number.isFinite(event.occurred_at) || (index && (!session.behaviors[index - 1] || event.occurred_at < session.behaviors[index - 1].occurred_at)) || (index === 0 ? event.type !== 'start' || event.occurred_at !== session.started_at : !['hint_used', 'answer_viewed', 'submit', 'abandon'].includes(event.type)) || (event.type === 'abandon' && index !== session.behaviors.length - 1)) errors.push({ code: 'E_INVALID_INPUT', field: 'behaviors', message: '行为序列无效' });
        if (event) { ids.add(event.event_id); if (event.type === 'submit') submits++; if (event.type === 'hint_used') hints++; if (event.type === 'answer_viewed') viewed = true; }
      });
      var last = session.behaviors[session.behaviors.length - 1];
      if (session.submit_count !== submits || session.hints_used !== hints || session.answer_viewed !== viewed || ((session.state === 'abandoned') !== !!(last && last.type === 'abandon'))) errors.push({ code: 'E_INVALID_INPUT', field: 'session', message: '会话统计与行为不一致' });
    }
    return { valid: !errors.length, errors: errors };
  }
  function recordBehavior(session, type, meta, options) {
    if (!validateSession(session).valid) return error('E_INVALID_INPUT', 'session', '会话无效');
    if (session.state !== 'active') return error('E_STATE_TRANSITION', 'state', '会话已结束');
    if (!['hint_used', 'answer_viewed', 'submit', 'abandon'].includes(type) || !time(options, session.behaviors[session.behaviors.length - 1].occurred_at)) return error('E_INVALID_INPUT', 'type', '行为或时间无效');
    var id = newId(options.idFactory);
    if (!id || session.behaviors.some(function (event) { return event.event_id === id; })) return error('E_INVALID_INPUT', 'idFactory', '事件标识无效或重复');
    var event = { event_id: id, session_id: session.session_id, type: type, occurred_at: options.now, sequence: session.behaviors.length + 1 };
    var next = Object.assign({}, session, { behaviors: session.behaviors.concat([event]), hints_used: session.hints_used + (type === 'hint_used' ? 1 : 0), answer_viewed: session.answer_viewed || type === 'answer_viewed', submit_count: session.submit_count + (type === 'submit' ? 1 : 0), state: type === 'abandon' ? 'abandoned' : 'active' });
    var record = type === 'abandon' ? Object.assign({}, session.exercise_ref, { session_id: session.session_id, started_at: session.started_at, abandoned_at: options.now, duration_ms: options.now - session.started_at, behaviors: next.behaviors, hints_used: next.hints_used, answer_viewed: next.answer_viewed, submit_count: next.submit_count }) : null;
    return ok({ session: next, record: record });
  }
  function completeSession(session, grading, options) {
    if (!validateSession(session).valid) return error('E_INVALID_INPUT', 'session', '会话无效');
    if (session.state !== 'active') return error('E_STATE_TRANSITION', 'state', '会话已结束');
    if (!session.submit_count) return error('E_STATE_TRANSITION', 'submit_count', '尚未提交');
    if (!time(options, session.behaviors[session.behaviors.length - 1].occurred_at) || !grading) return error('E_INVALID_INPUT', null, '评分或时间无效');
    if (grading.question_id !== session.exercise_ref.question_id) return error('E_INVALID_INPUT', 'question_id', '评分题目不匹配');
    if (grading.question_version !== session.exercise_ref.question_version) return error('E_VERSION_CONFLICT', 'question_version', '评分版本不匹配');
    var latest = session.behaviors.filter(function (event) { return event.type === 'submit'; }).slice(-1)[0];
    if (grading.submit_event_id !== latest.event_id) return error('E_INVALID_INPUT', 'submit_event_id', '评分不属于最后一次提交');
    if (!['correct', 'partially_correct', 'incorrect', 'undetermined'].includes(grading.correctness) || (grading.score !== null && (!Number.isFinite(grading.score) || grading.score < 0 || grading.score > 100))) return error('E_INVALID_INPUT', 'grading', '评分格式无效');
    if (!grading.scoring_provenance || !['trusted_local', 'trusted_server'].includes(grading.scoring_provenance.result_source) || typeof options.verifyGrading !== 'function' || options.verifyGrading(grading, session) !== true) return error('E_UNTRUSTED_SOURCE', 'scoring_provenance', '评分未通过可信侧校验');
    var next = Object.assign({}, session, { state: 'completed' });
    return ok({ session: next, record: Object.assign({}, session.exercise_ref, { session_id: session.session_id, submit_event_id: latest.event_id, independent: session.hints_used === 0 && !session.answer_viewed, hints_used: session.hints_used, answer_viewed: session.answer_viewed, submit_count: session.submit_count, correctness: grading.correctness, score: grading.score, scoring_provenance: Object.assign({}, grading.scoring_provenance), started_at: session.started_at, completed_at: options.now, duration_ms: options.now - session.started_at }) });
  }
  var api = { startSession: startSession, recordBehavior: recordBehavior, completeSession: completeSession, validateSession: validateSession };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.CodeMentorTrainingTracker = api;
}(typeof globalThis !== 'undefined' ? globalThis : this));
