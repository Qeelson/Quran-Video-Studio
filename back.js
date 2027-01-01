// Back closes what is open, then returns to the previous screen, then Home.
// On Home it takes two presses to leave the app.
(() => {
  const $ = s => document.querySelector(s);
  const shown = el => !!el && el.getClientRects().length > 0;
  const stack = [], scrolls = {};
  let current = document.body.dataset.view || 'home', returning = false, leaveUntil = 0, y = 0;

  window.addEventListener('scroll', () => { y = window.scrollY; scrolls[current] = y; }, { passive: true });
  new MutationObserver(() => {
    const view = document.body.dataset.view || 'home';
    if (view === current) return;
    document.body.classList.remove('bar-hidden');
    if (view === 'home') stack.length = 0;
    else if (!returning) { if (stack[stack.length - 1] !== current) stack.push(current); }
    if (stack.length > 30) stack.shift();
    current = view; returning = false;
    if (!(view in scrolls)) scrolls[view] = 0;
  }).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });

  function open(view) {
    const at = scrolls[view] || 0;
    returning = true;
    if (view === 'reader') window.show('reader');
    else {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.go = view; b.hidden = true;
      document.body.append(b); b.click(); b.remove();
    }
    // Lists can fill in after the screen appears, so try again shortly.
    [0, 250].forEach(wait => setTimeout(() => window.scrollTo(0, at), wait));
  }

  // One step back. False means there is nowhere left to go.
  function back() {
    if (document.body.classList.contains('page-full') && !document.querySelector('dialog[open], .ui-sheet')) { window.QuranFullPage(false); return true; }
    const sheet = $('.ui-sheet .ui-sheet-close');
    if (sheet) { sheet.click(); return true; }
    const dialogs = document.querySelectorAll('dialog[open]');
    if (dialogs.length) { dialogs[dialogs.length - 1].close(); return true; }
    const panel = $('#colour-panel');
    if (panel && !panel.hidden) { panel.hidden = true; return true; }
    for (const s of ['#s2-lesson-close', '#azkar-back', '#hadith-back', '#listen-back-reciters']) {
      if (shown($(s)) || (s === '#azkar-back' && document.body.classList.contains('azkar-counting'))) { $(s).click(); return true; }
    }
    if (shown($('#editor-view'))) { open('quranvideo'); window.show('quranvideo'); return true; }
    const previous = stack.pop();
    if (previous && previous !== current) { open(previous); return true; }
    if (current !== 'home') { open('home'); return true; }
    return false;
  }

  function hint() {
    let note = $('#exit-hint');
    if (!note) {
      note = document.createElement('div');
      note.id = 'exit-hint'; note.setAttribute('role', 'status');
      document.body.append(note);
    }
    note.textContent = 'Press back again to exit';
    note.hidden = false;
    setTimeout(() => { note.hidden = true; }, 2000);
  }

  const app = window.Capacitor?.Plugins?.App;
  if (app) {
    app.addListener('backButton', () => {
      if (back()) return;
      if (Date.now() < leaveUntil) return app.exitApp();
      leaveUntil = Date.now() + 2000; hint();
    });
  } else if (!window.Capacitor?.isNativePlatform?.()) {
    // Website: keep one spare history entry, so Back reaches the app before leaving the page.
    const guard = () => { if (!history.state?.qsBack) history.pushState({ qsBack: 1 }, ''); };
    window.addEventListener('pointerdown', guard, true);
    window.addEventListener('keydown', guard, true);
    window.addEventListener('popstate', () => {
      if (history.state?.qsBack) return;
      if (back()) guard(); else hint();
    });
  }
  window.QuranBack = back;
})();

// The Mushaf download list opens in a pop-up on the Downloads screen.
(() => {
  function popup() {
    const list = document.querySelector('#s3-mushaf-list');
    if (!list || document.querySelector('#s3-mushaf-dialog')) return;
    const opener = document.createElement('button');
    opener.type = 'button'; opener.className = 'secondary'; opener.textContent = 'Download Mushaf';
    const box = document.createElement('dialog');
    box.id = 's3-mushaf-dialog'; box.className = 'sleep-timer-dialog tile-dialog';
    box.setAttribute('aria-label', 'Mushaf to read');
    box.innerHTML = '<div class="sleep-timer-panel" style="max-height:70vh;overflow-y:auto"><div class="sleep-timer-heading"><h3>Mushaf to read</h3></div><button type="button" class="secondary" data-close>Close</button></div>';
    list.before(opener, box);
    box.querySelector('[data-close]').before(list);
    opener.onclick = () => box.showModal();
    // Close on Download, so the progress on the screen behind can be seen.
    box.addEventListener('click', event => {
      if (event.target.closest('[data-close], [data-s3-mushaf]')) box.close();
    });
    // The old heading would repeat what the button says.
    if (opener.previousElementSibling?.tagName === 'H4') opener.previousElementSibling.remove();
  }
  document.addEventListener('viewchange', () => setTimeout(popup));
  window.addEventListener('load', popup);
})();
