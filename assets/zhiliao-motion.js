/* Presentation-only viewport reveals. Does not intercept navigation or alter app state. */
(function () {
  'use strict';
  document.querySelector('.editorial-link')?.addEventListener('click', event => {
    event.preventDefault();
    document.getElementById('learning-path')?.scrollIntoView({behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start'});
  });
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('reveal-once');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.08 });
  document.querySelectorAll('.dashboard-path, .dashboard-recent, .dashboard-evidence').forEach(el => observer.observe(el));
})();
