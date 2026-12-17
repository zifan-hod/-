/* A file origin cannot coordinate the portal's independent documents. */
(() => {
  if (location.protocol !== 'file:') return;
  window.ZhiliaoPortalFileEntry = true;
  const target = new URL('http://127.0.0.1:8765/portal.html');
  target.search = location.search;
  target.hash = location.hash;
  location.replace(target.href);
})();
