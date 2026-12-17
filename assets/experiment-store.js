/* CodeMentor AI 实验解析结果持久化辅助模块
 * 提供 experiments 表 extra_json 字段的序列化 / 反序列化，
 * 以及数据库行 → 完整解析对象的还原。
 * 浏览器端挂到 window.CodeMentorStore，Node 测试环境通过 require 加载。
 */
(function (global) {
  'use strict';

  var EXTRA_KEYS = ['tasks', 'steps', 'common_mistakes'];

  // 从 parsed 对象提取 extra 三项并序列化为 JSON 字符串（写入用）
  function serializeExperimentExtra(parsed) {
    var out = {};
    EXTRA_KEYS.forEach(function (k) {
      var v = parsed && parsed[k];
      out[k] = Array.isArray(v) ? v : [];
    });
    return JSON.stringify(out);
  }

  // 将 extra_json 字符串解析为 {tasks, steps, common_mistakes}（读取用，含异常兜底）
  function parseExperimentExtra(extraJson) {
    var fallback = { tasks: [], steps: [], common_mistakes: [] };
    if (!extraJson) return fallback;
    var obj = null;
    try { obj = JSON.parse(extraJson); } catch (e) { obj = null; }
    if (!obj || typeof obj !== 'object') return fallback;
    var out = {};
    EXTRA_KEYS.forEach(function (k) {
      out[k] = Array.isArray(obj[k]) ? obj[k] : [];
    });
    return out;
  }

  // 将数据库实验行还原为完整 parsed 对象（兼容旧记录：缺 extra_json 时三项为空数组）
  function experimentRowToParsed(row) {
    var extra = parseExperimentExtra(row && row.extra_json);
    var kps = [];
    try { kps = JSON.parse((row && row.knowledge_points) || '[]'); } catch (e) { kps = []; }
    var acc = [];
    try { acc = JSON.parse((row && row.acceptance) || '[]'); } catch (e) { acc = []; }
    return {
      goal: (row && row.goal) || '',
      knowledge_points: Array.isArray(kps) ? kps : [],
      tasks: extra.tasks,
      steps: extra.steps,
      common_mistakes: extra.common_mistakes,
      acceptance: Array.isArray(acc) ? acc : [],
    };
  }

  var api = {
    EXTRA_KEYS: EXTRA_KEYS,
    serializeExperimentExtra: serializeExperimentExtra,
    parseExperimentExtra: parseExperimentExtra,
    experimentRowToParsed: experimentRowToParsed,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.CodeMentorStore = api;
})(typeof window !== 'undefined' ? window : this);
