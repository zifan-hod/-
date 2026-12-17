/* API credentials stay in this browser tab for the current session. */
(function (root) {
  'use strict';
  const storageKey = 'zhiliao.model.session.v1';
  let config = null;
  try {
    const saved = JSON.parse(root.sessionStorage?.getItem(storageKey) || 'null');
    if (saved) config = validate(saved.endpoint, saved.model, saved.key);
  } catch (_) { config = null; }
  function validate(endpoint, model, key) {
    let url;
    try { url = new URL(endpoint.trim()); } catch (_) { throw new Error('请输入有效的 HTTPS 接口地址。'); }
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw new Error('接口地址必须使用 HTTPS，且不能包含账号、查询参数或片段。');
    if (!model.trim() || !key.trim()) throw new Error('请填写模型 ID 和 API 密钥。');
    return { endpoint: url.href, model: model.trim(), key: key.trim() };
  }
  async function request(selected, system, user, onDelta) {
    let response;
    try {
      response = await fetch(selected.endpoint, {
        method: 'POST', redirect: 'error', credentials: 'omit',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + selected.key },
        body: JSON.stringify({ model: selected.model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], stream: false })
      });
    } catch (_) { throw new Error('连接失败：请检查接口地址、网络和服务商的浏览器跨域支持。'); }
    if (!response.ok) throw new Error('服务商返回 HTTP ' + response.status + '。请检查密钥、模型 ID 和服务额度。');
    let data;
    try { data = await response.json(); } catch (_) { throw new Error('服务商返回的数据不是有效 JSON。'); }
    const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (typeof content !== 'string' || !content) throw new Error('服务商未返回可用的文本回复。');
    if (onDelta) onDelta(content);
    return content;
  }
  const api = { isCustom: () => !!config, call: (system, user, onDelta) => {
    if (!config) throw new Error('请先应用自带 API 设置。');
    return request(config, system, user, onDelta);
  }, validate, request };
  root.CodeMentorModel = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (!root.document) return;
  root.document.addEventListener('DOMContentLoaded', () => {
    const get = id => root.document.getElementById(id);
    const mode = get('modelMode'), fields = get('customModelFields'), status = get('modelStatus');
    if (config) {
      mode.value = 'custom'; fields.hidden = false;
      get('modelEndpoint').value = config.endpoint;
      get('modelId').value = config.model;
      get('modelKey').value = config.key;
      status.textContent = '已恢复当前标签页的自带 API 设置。';
    }
    function selected() { return validate(get('modelEndpoint').value, get('modelId').value, get('modelKey').value); }
    mode.addEventListener('change', () => { fields.hidden = mode.value !== 'custom'; });
    get('modelSettingsForm').addEventListener('submit', e => {
      e.preventDefault();
      try {
        if (mode.value === 'platform') { config = null; get('modelKey').value = ''; try { root.sessionStorage.removeItem(storageKey); } catch (_) {} status.textContent = '当前使用平台默认模型。'; }
        else { config = selected(); try { root.sessionStorage.setItem(storageKey, JSON.stringify(config)); status.textContent = '已应用自带 API，刷新当前标签页后仍可使用。'; } catch (_) { status.textContent = '已应用自带 API，但浏览器存储不可用，刷新后需重新填写。'; } }
      } catch (err) { status.textContent = err.message; }
    });
    get('modelTest').addEventListener('click', async () => {
      if (mode.value !== 'custom') { status.textContent = '请选择自带 API 后测试连接。'; return; }
      const button = get('modelTest');
      try {
        const candidate = selected(); button.disabled = true; status.textContent = '正在发送测试请求，可能产生少量费用……';
        await request(candidate, '你是一个助手。', '请回复 OK。');
        status.textContent = '连接成功。点击“应用设置”后用于 AI 功能。';
      } catch (err) { status.textContent = err.message; }
      finally { button.disabled = false; }
    });
  });
})(typeof window !== 'undefined' ? window : globalThis);
