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
    paintBars(mode);
  }
  // In the Android app, the notification bar and the bottom strip take the app's own colours.
  function paintBars(mode) {
    const bars = window.Capacitor?.Plugins?.QuranSystemBars;
    if (!bars || !document.body) return;
    const style = getComputedStyle(document.documentElement);
    const top = style.getPropertyValue('--bg').trim();
    const toolbar = document.getElementById('toolbar');
    const bottom = toolbar && toolbar.getClientRects().length ? style.getPropertyValue('--card').trim() : top;
    bars.paint({ top, bottom, dark: mode === 'dark' }).catch(() => {});
  }
  window.addEventListener('load', () => {
    paintBars(document.documentElement.dataset.theme);
    // The bottom bar comes and goes between screens.
    new MutationObserver(() => requestAnimationFrame(() => paintBars(document.documentElement.dataset.theme)))
      .observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  });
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
