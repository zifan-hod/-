/* Shared appearance preference; synchronous initial application avoids a theme flash. */
(function () {
  'use strict';
  const key = 'codementor.appearance.v1';
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  let preference = 'system';
  try { const saved = localStorage.getItem(key); if (['light', 'dark', 'system'].includes(saved)) preference = saved; } catch (_) {}
  function apply() {
    const mode = preference === 'system' ? (media.matches ? 'dark' : 'light') : preference;
    document.documentElement.dataset.theme = mode;
    document.documentElement.style.colorScheme = mode;
    document.querySelectorAll('input[name="theme"]').forEach(input => { input.checked = input.value === preference; });
  }
  function set(value) {
    if (!['light', 'dark', 'system'].includes(value)) return;
    preference = value;
    try { localStorage.setItem(key, value); } catch (_) {}
    apply();
  }
  apply();
  if (media.addEventListener) media.addEventListener('change', () => { if (preference === 'system') apply(); });
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    document.querySelectorAll('input[name="theme"]').forEach(input => input.addEventListener('change', () => set(input.value)));
  });
})();
