/* Knowledge graph engine. Registry is injected by the caller. */
(function (global) {
  'use strict';
  function normalize(value) { return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').normalize('NFKC').toLowerCase() : ''; }
  function createGraph(input) {
    if (!Array.isArray(input)) throw new TypeError('Registry must be an array');
    var nodes = JSON.parse(JSON.stringify(input)), byId = Object.create(null);
    nodes.forEach(function (node) {
      if (!node || typeof node.id !== 'string' || !node.id || byId[node.id]) throw new TypeError('Invalid or duplicate ID');
      node.aliases = node.aliases || []; node.prerequisites = node.prerequisites || [];
      byId[node.id] = node;
    });
    function copy(value) { return JSON.parse(JSON.stringify(value)); }
    function getNode(id) { return byId[id] ? copy(byId[id]) : null; }
    function listAll(filter) {
      filter = filter || {};
      return copy(nodes.filter(function (n) {
        return (!filter.domain || n.domain === filter.domain) && (!filter.status || n.status === filter.status) && (!filter.priority || n.priority === filter.priority) && (!filter.inScope || (n.status === 'active' && (n.priority === 'core' || n.priority === 'P0')));
      }));
    }
    function validateGraph() {
      var state = Object.create(null), stack = [], cycles = [], errors = [];
      function visit(id) {
        if (state[id] === 1) { cycles.push(stack.slice(stack.indexOf(id)).concat(id)); return; }
        if (state[id] === 2) return;
        state[id] = 1; stack.push(id);
        byId[id].prerequisites.forEach(function (p) { if (!byId[p]) errors.push({ code: 'E_UNKNOWN_KP', field: 'prerequisites', message: p }); else visit(p); });
        stack.pop(); state[id] = 2;
      }
      Object.keys(byId).forEach(visit);
      if (cycles.length) errors.push({ code: 'E_CYCLE', field: 'prerequisites', message: '先修关系存在环' });
      return { valid: !errors.length, cycles: cycles, errors: errors };
    }
    function direct(id) { return byId[id] ? byId[id].prerequisites.slice() : []; }
    function all(id) {
      if (!byId[id] || !validateGraph().valid) return [];
      var seen = new Set(), result = [];
      function visit(key) { direct(key).forEach(function (p) { if (!seen.has(p)) { seen.add(p); visit(p); result.push(p); } }); }
      visit(id); return result;
    }
    function normalizeKp(input, context) {
      var key = normalize(input), ctx = context || {};
      if (!key) return { status: 'unmatched', input: input, context: ctx };
      var idMatch = nodes.find(function (n) { return normalize(n.id) === key; });
      if (idMatch) return { status: 'matched', id: idMatch.id, matchedVia: 'id', node: copy(idMatch) };
      function candidates(type) {
        return nodes.filter(function (n) {
          if (ctx.domain && n.domain !== ctx.domain) return false;
          var language = n.domain === 'lang' ? n.category : null;
          return n.aliases.some(function (a) { return a.type === type && normalize(a.value) === key && (!ctx.language || !a.language || a.language === ctx.language); }) || (type === 'display_alias' && normalize(n.name) === key && (!ctx.language || !language || language === ctx.language));
        });
      }
      for (var i = 0; i < 2; i++) {
        var type = i ? 'display_alias' : 'legacy_id', found = candidates(type);
        if (found.length === 1) return { status: 'matched', id: found[0].id, matchedVia: type, node: copy(found[0]) };
        if (found.length > 1) return { status: 'ambiguous', candidates: found.map(function (n) { return { id: n.id, name: n.name, domain: n.domain }; }), input: input, context: ctx };
        if (type === 'legacy_id' && nodes.some(function (n) { return n.aliases.some(function (a) { return a.type === 'legacy_id' && normalize(a.value) === key; }); })) return { status: 'unmatched', input: input, context: ctx };
      }
      return { status: 'unmatched', input: input, context: ctx };
    }
    function searchKp(query, options) {
      var q = normalize(query), opts = options || {};
      if (!q) return [];
      return listAll({ domain: opts.domain }).filter(function (n) { return (!opts.language || n.category === opts.language || n.domain !== 'lang') && [n.id, n.name].concat(n.aliases.map(function (a) { return a.value; })).some(function (s) { return normalize(s).includes(q); }); }).slice(0, opts.limit === undefined ? 20 : Math.max(0, opts.limit));
    }
    return { getNode: getNode, listAll: listAll, getDirectPrerequisites: direct, getPrerequisites: direct, getAllPrerequisites: all, validateGraph: validateGraph, normalizeKp: normalizeKp, searchKp: searchKp, getAliases: function (id) { return byId[id] ? copy(byId[id].aliases) : []; } };
  }
  var api = { createGraph: createGraph };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.CodeMentorKnowledgeGraph = api;
}(typeof globalThis !== 'undefined' ? globalThis : this));
