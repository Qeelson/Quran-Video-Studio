/* Day and night: follows the device unless the person chooses one. */
(() => {
  const KEY = 'quranStudioTheme';
  const dark = window.matchMedia('(prefers-color-scheme: dark)');
  const read = () => { try { return localStorage.getItem(KEY) || 'auto'; } catch (e) { return 'auto'; } };
  let choice = read();
  function apply() {
    const mode = choice === 'auto' ? (dark.matches ? 'dark' : 'light') : choice;
    document.documentElement.dataset.theme = mode;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', mode === 'dark' ? '#141816' : '#f5efe6');
    document.querySelectorAll('[data-theme-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.themeSet === choice)));
    document.querySelectorAll('[data-theme-toggle]').forEach(b => { b.textContent = mode === 'dark' ? '☀' : '☾'; b.setAttribute('aria-label', mode === 'dark' ? 'Switch to day mode' : 'Switch to night mode'); });
    document.dispatchEvent(new Event('themechange'));
  }
  function choose(next) { choice = next; try { localStorage.setItem(KEY, next); } catch (e) {} apply(); }
  apply();
  dark.addEventListener?.('change', apply);
  document.addEventListener('DOMContentLoaded', apply);
  document.addEventListener('click', event => {
    const set = event.target.closest('[data-theme-set]');
    if (set) return choose(set.dataset.themeSet);
    if (event.target.closest('[data-theme-toggle]')) choose(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });
})();
