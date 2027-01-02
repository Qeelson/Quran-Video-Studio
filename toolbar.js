/* The bottom bar shows what the current screen needs, instead of the same menu everywhere. */
(() => {
  const $ = s => document.querySelector(s);
  const COLOURS = [['auto', 'Auto', 'linear-gradient(90deg,#fbf5e4 50%,#0c1310 50%)'], ['cream', 'Cream', '#fbf5e4'], ['white', 'White', '#ffffff'], ['green', 'Green', '#e8f3e6'], ['sepia', 'Sepia', '#f1e2c4'], ['night', 'Night', '#0c1310']];
  const COLOUR_KEY = 'quranStudioPageColour2';
  let choice = 'auto';
  const profile = () => { try { return JSON.parse(localStorage.getItem('quranStudioProfile') || '{}'); } catch (e) { return {}; } };

  const bar = document.createElement('nav');
  bar.id = 'toolbar'; bar.setAttribute('aria-label', 'Screen actions');
  const panel = document.createElement('div');
  panel.id = 'colour-panel'; panel.hidden = true; panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', 'Display');
  panel.innerHTML = '<div class="display-row" data-for="layout"><button type="button" data-press="[data-reading-layout=mushaf]">Mushaf</button><button type="button" data-press="[data-reading-layout=translation]">Translation</button></div>' +
    '<div class="display-row" data-for="tajweed"><button type="button" data-tajweed="0">Plain text</button><button type="button" data-tajweed="1">Colour Tajweed</button></div>' +
    '<div class="display-row" data-for="size"><button type="button" data-size="-1">A− Smaller</button><button type="button" data-size="1">A+ Larger</button></div>' +
    '<div class="display-row" data-for="colour">' + COLOURS.map(([id, name, fill]) => '<button type="button" data-colour="' + id + '"><i style="background:' + fill + '"></i>' + name + '</button>').join('') + '</div>';
  document.body.append(panel, bar);

  function setColour(id) {
    choice = COLOURS.some(c => c[0] === id) ? id : 'auto';
    // Auto: a cream page by day, a night page after dark.
    document.body.dataset.page = choice !== 'auto' ? choice : document.documentElement.dataset.theme === 'dark' ? 'night' : 'cream';
    panel.querySelectorAll('[data-colour]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.colour === choice)));
    try { localStorage.setItem(COLOUR_KEY, choice); } catch (e) {}
  }
  document.addEventListener('themechange', () => setColour(choice));
  window.QuranPageColour = { list: COLOURS.map(([id, name]) => [id, name]), get: () => choice, set: setColour };

  // Reuse the app's own buttons and links, so each action behaves as it does elsewhere.
  const press = selector => () => $(selector)?.click();
  const send = (name, value) => () => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset[name] = value; b.hidden = true;
    document.body.append(b); b.click(); b.remove();
  };
  const view = name => press('.nav[data-view=' + name + ']');
  const focus = selector => () => { const el = $(selector); if (el) { el.scrollIntoView({ block: 'center' }); el.focus(); } };
  const azkarSize = by => () => {
    const input = $('#azkar-arabic-size');
    input.value = Number(input.value) + by;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  // [icon (a symbol id or a short text), label, action, is this the current screen]
  const tab = (icon, label, name) => [icon, label, view(name), document.body.dataset.view === name];
  const home = ['home', 'Home', view('home')];
  const offline = send('go', 'downloads');
  const display = ['display', 'Display', () => {
    panel.hidden = !panel.hidden;
    const reader = document.body.dataset.view === 'reader';
    panel.querySelector('[data-for=layout]').hidden = !reader;
    panel.querySelector('[data-for=colour]').hidden = !reader;
    const tajweed = window.QuranTajweed, offered = reader && !!tajweed?.available();
    panel.querySelector('[data-for=tajweed]').hidden = !offered;
    if (offered) panel.querySelectorAll('[data-tajweed]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.tajweed === '1') === tajweed.on())));
  }];
  const main = () => [tab('home', 'Home', 'home'), tab('quran', 'Quran', 'quran'), tab('listen', 'Listen', 'listen'),
    ['dua', 'Du’a', view('azkar'), document.body.dataset.view === 'azkar'], tab('profile', 'Profile', 'profile')];

  function items() {
    const current = document.body.dataset.view || 'home', p = profile();
    switch (current) {
      case 'quran': return [home, p.read && ['quran', 'Continue', send('continue', 'read')], ['download', 'Downloads', offline]];
      case 'listen': {
        const surahsShown = !$('#listen-surah-panel').classList.contains('hidden');
        return [home, surahsShown && ['mic', 'Reciters', press('#listen-back-reciters')],
          p.listen && ['listen', 'Continue', send('continue', 'listen')]];
      }
      case 'reader': {
        const listening = document.body.dataset.readerMode === 'listen';
        const surahs = ['surahs', 'Surahs', send('go', 'quran')];
        return listening
          ? [home, surahs, ['download', 'Download', offline], display]
          : [home, surahs, display];
      }
      case 'azkar': return [home, ['surahs', 'Categories', press('#azkar-back')], display];
      case 'hadith': return [home, ['surahs', 'Topics', () => window.QuranHadith?.topics()], ['bookmark', 'Saved', () => window.QuranHadith?.saved()], ['search', 'Search', () => window.QuranHadith?.search()]];
      case 'quranvideo': return [home, ['settings', 'Settings', send('go', 'settings')], ['play', 'Preview', press('#play-preview')], ['create', 'Create', press('#auto-create')]];
      case 'hadithstudio': return [home, ['studio', 'Studio', send('go', 'studio')], ['play', 'Preview', press('#hv-preview')], ['create', 'Create', press('#hv-create')]];
      case 'azkarstudio': return [home, ['play', 'Preview', press('#azkar-video-preview')], ['create', 'Create', press('#azkar-video-generate')]];
      case 'studio': return [home, ['studio', 'Quran video', send('go', 'quranvideo')], ['dua', 'Azkar & Dua', send('go', 'azkarstudio')], ['surahs', 'Hadith', send('go', 'hadithstudio')], ['projects', 'Projects', send('go', 'projects')]];
      case 'settings': case 'editor': return [home, ['studio', 'Quran video', send('go', 'quranvideo')]];
      default: return main();
    }
  }

  let actions = [], drawn = '';
  function draw() {
    const list = items().filter(Boolean);
    actions = list.map(item => item[2]);
    const html = list.map(([icon, label, , on], i) => '<button type="button" data-tool="' + i + '"' + (on ? ' aria-current="page"' : '') + '>' +
      (document.getElementById('i-' + icon) ? '<svg aria-hidden="true"><use href="#i-' + icon + '"/></svg>' : '<b aria-hidden="true">' + icon + '</b>') +
      '<span>' + label + '</span></button>').join('');
    if (html !== drawn) bar.innerHTML = drawn = html;
    if (!['reader', 'azkar'].includes(document.body.dataset.view)) panel.hidden = true;
  }

  bar.addEventListener('click', event => {
    const button = event.target.closest('[data-tool]');
    if (!button) return;
    const run = actions[Number(button.dataset.tool)];
    if (button.textContent !== 'Display') panel.hidden = true;
    run?.();
    draw();
  });
  panel.addEventListener('click', event => {
    const layout = event.target.closest('[data-press]');
    if (layout) { press(layout.dataset.press)(); draw(); }
    const size = event.target.closest('[data-size]');
    if (size) {
      const by = Number(size.dataset.size);
      if (document.body.dataset.view === 'azkar') azkarSize(by * 2)(); else press(by < 0 ? '#text-smaller' : '#text-larger')();
    }
    const colouring = event.target.closest('[data-tajweed]');
    if (colouring) { window.QuranTajweed.set(colouring.dataset.tajweed === '1'); panel.hidden = true; }
    const button = event.target.closest('[data-colour]');
    if (button) { setColour(button.dataset.colour); panel.hidden = true; }
  });

  // A small player stays on other screens while a recitation is on.
  const mini = document.createElement('div');
  mini.id = 'mini-player'; mini.hidden = true;
  mini.innerHTML = '<button type="button" data-mini="open"><b></b><small>Now reciting</small></button><button type="button" data-mini="play" aria-label="Play or pause">❚❚</button><button type="button" data-mini="close" aria-label="Close player">✕</button>';
  document.body.append(mini);
  let started = false;
  function drawMini() {
    const playing = document.body.classList.contains('is-playing');
    if (playing) started = true;
    mini.hidden = !started || document.body.dataset.view === 'reader';
    mini.querySelector('b').textContent = ($('#player-surah').textContent + ' · ' + $('#player-verse').textContent).trim();
    mini.querySelector('[data-mini=play]').textContent = playing ? '❚❚' : '▶';
    document.body.classList.toggle('has-mini', !mini.hidden);
  }
  mini.addEventListener('click', event => {
    const what = event.target.closest('[data-mini]')?.dataset.mini;
    if (what === 'open') window.show('reader');
    if (what === 'play') press('#player-play')();
    if (what === 'close') { if (document.body.classList.contains('is-playing')) press('#player-play')(); started = false; drawMini(); }
  });
  new MutationObserver(drawMini).observe(document.body, { attributes: true, attributeFilter: ['data-view', 'class'] });

  // A tap anywhere else closes Display, and does only that. (pointerdown, so the panel's own
  // buttons, which press other controls in code, do not close it.)
  let closing = false;
  document.addEventListener('pointerdown', event => {
    closing = !panel.hidden && !panel.contains(event.target) && !bar.contains(event.target);
    if (closing) panel.hidden = true;
  }, true);

  // Tap the page while reading to hide the bar, and tap again to bring it back.
  $('#reader-view').addEventListener('click', event => {
    if (document.body.dataset.readerMode === 'listen' || event.target.closest('button, a, input, select, label, .player, .reader-bar')) return;
    if (String(window.getSelection?.() || '')) return;
    if (closing) { closing = false; return; }
    panel.hidden = true;
    document.body.classList.toggle('bar-hidden');
  });

  const watch = new MutationObserver(draw);
  watch.observe(document.body, { attributes: true, attributeFilter: ['data-view', 'data-reader-mode'] });
  watch.observe($('#reader-view'), { attributes: true, attributeFilter: ['data-reading-layout'] });
  watch.observe($('#listen-surah-panel'), { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('viewchange', () => { panel.hidden = true; setTimeout(draw, 0); });
  let saved = 'auto';
  try {
    const earlier = localStorage.getItem('quranStudioPageColour');
    saved = localStorage.getItem(COLOUR_KEY) || (earlier && earlier !== 'cream' ? earlier : 'auto');
  } catch (e) {}
  setColour(saved);
  draw();
})();
