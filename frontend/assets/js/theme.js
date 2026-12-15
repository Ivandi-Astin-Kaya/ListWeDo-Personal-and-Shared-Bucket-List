function updateThemeLabel(m){
  var b = document.getElementById('theme');
  if (!b) return;
  var label = typeof t === 'function' ? t(m === 'dark' ? 'theme_light' : 'theme_dark') : (m === 'dark' ? 'Light' : 'Dark');
  var icon = m === 'dark'
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path></svg>'
    : '<svg viewBox="3 1 22 22" aria-hidden="true"><path d="M20.2 15.5A8.5 8.5 0 0 1 8.5 3.8 8.5 8.5 0 1 0 20.2 15.5Z"></path><path d="m17.5 3 .5 1.5 1.5.5-1.5.5-.5 1.5L17 5.5 15.5 5 17 4.5 17.5 3Z"></path></svg>';
  b.innerHTML = icon;
  b.setAttribute('aria-label', label);
  b.setAttribute('title', label);
  b.setAttribute('aria-pressed', m === 'dark' ? 'true' : 'false');
}
function applyTheme(m){
  document.documentElement.setAttribute('data-theme', m);
  try { localStorage.setItem('lwd_theme', m); } catch (e) {}
  updateThemeLabel(m);
  return m;
}
function toggleTheme(){ return applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'); }
function initTheme(){
  var m = null; try { m = localStorage.getItem('lwd_theme'); } catch (e) {}
  if (!m) m = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  applyTheme(m);
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('langchange', function () {
    updateThemeLabel(document.documentElement.getAttribute('data-theme') || 'light');
  });
}
