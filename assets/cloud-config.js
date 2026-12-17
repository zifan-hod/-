/* 云环境配置：默认生产，测试时用 URL 参数切换
 *
 * 用法：
 *   正常访问            → 连生产（编程教学助手）
 *   ?env=sandbox       → 连沙箱（客观题评分沙箱），页面右上角会显示环境标识
 *   ?env=prod          → 强制连生产
 *
 * 设计原则：
 *   1. 默认值就是生产，任何人不带参数访问，行为与改动前完全一致。
 *   2. 不写 localStorage。环境只由当次 URL 决定，避免测试者切到沙箱后
 *      忘了切回来，导致真实用户被静默连到测试库。
 *   3. app.js 在拿不到 window.CLOUD_CONFIG 时会回退到自带的硬编码生产配置，
 *      所以本文件加载失败也不会把线上打挂。
 */
(function () {
  'use strict';

  var PROFILES = {
    prod: {
      label: '生产环境',
      endpoint: '',
      oauthRelayBaseUrl: '',
      publishableKey: '',
    },
    sandbox: {
      label: '沙箱环境',
      endpoint: '',
      oauthRelayBaseUrl: '',
      publishableKey: '',
    },
  };

  var DEFAULT_ENV = 'prod';

  function resolveEnv() {
    try {
      var name = new URLSearchParams(location.search).get('env');
      if (name && Object.prototype.hasOwnProperty.call(PROFILES, name)) return name;
    } catch (e) {
      /* URLSearchParams 不可用时按默认处理 */
    }
    return DEFAULT_ENV;
  }

  var env = resolveEnv();
  var profile = PROFILES[env];

  window.CLOUD_ENV = env;
  window.CLOUD_PROFILES = PROFILES;
  window.CLOUD_CONFIG = {
    endpoint: profile.endpoint,
    oauthRelayBaseUrl: profile.oauthRelayBaseUrl,
    publishableKey: profile.publishableKey,
  };

  // 非生产环境在页面右上角挂一个常驻标识，避免把测试库当成线上
  if (env !== DEFAULT_ENV) {
    function mountBadge() {
      if (document.getElementById('cloudEnvBadge')) return;
      var host = profile.endpoint.replace(/^https?:\/\//, '');
      var el = document.createElement('div');
      el.id = 'cloudEnvBadge';
      el.textContent = profile.label + ' · ' + host;
      el.style.cssText = [
        'position:fixed', 'top:0', 'right:0', 'z-index:99999',
        'padding:4px 10px', 'font-size:12px', 'line-height:1.6',
        'font-family:system-ui,-apple-system,sans-serif',
        'color:#fff', 'background:#b45309',
        'border-bottom-left-radius:6px', 'pointer-events:none',
      ].join(';');
      document.body.appendChild(el);
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mountBadge);
    } else {
      mountBadge();
    }
  }
})();
