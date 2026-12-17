/* Reference rules only: client results are not trusted evidence. */
(function (global) {
  'use strict';
  function grade(type, answer, selected) {
    if (!['single_choice', 'multiple_choice', 'true_false'].includes(type) || !Array.isArray(answer) || !Array.isArray(selected)) return { ok: false, error: 'E_INVALID_INPUT' };
    function valid(values) { return values.every(function (v) { return typeof v === 'string' && v.length > 0 && v === v.trim(); }) && new Set(values).size === values.length; }
    if (!answer.length || !valid(answer) || !valid(selected) || (type !== 'multiple_choice' && (answer.length !== 1 || selected.length > 1))) return { ok: false, error: 'E_INVALID_INPUT' };
    if (!selected.length) return { ok: true, data: { correctness: 'undetermined', score: null, submitted: false } };
    var expected = new Set(answer), wrong = selected.some(function (item) { return !expected.has(item); });
    var correct = !wrong && selected.length === expected.size;
    var score = wrong ? 0 : Math.round(100 * selected.length / expected.size);
    return { ok: true, data: { correctness: correct ? 'correct' : wrong ? 'incorrect' : 'partially_correct', score: score, submitted: true } };
  }
  var api = { grade: grade };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.CodeMentorObjectiveGrading = api;
}(typeof globalThis !== 'undefined' ? globalThis : this));
