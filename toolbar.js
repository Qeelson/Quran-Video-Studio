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
  panel.id = 'colour-panel'; panel.hidden = true; panel.setAttribute('role', 'group'); panel.setAttribute('aria-label', 'Page colour');
  panel.innerHTML = COLOURS.map(([id, name, fill]) => '<button type="button" data-colour="' + id + '"><i style="background:' + fill + '"></i>' + name + '</button>').join('');
  document.body.append(panel, bar);

  function setColour(id) {
    choice = COLOURS.some(c => c[0] === id) ? id : 'auto';
    // Auto: a cream page by day, a night page after dark.
    document.body.dataset.page = choice !== 'auto' ? choice : document.documentElement.dataset.theme === 'dark' ? 'night' : 'cream';
    panel.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.colour === choice)));
    try { localStorage.setItem(COLOUR_KEY, choice); } catch (e) {}
  }
  document.addEventListener('themechange', () => setColour(choice));

  // Reuse the app's own buttons and links, so each action behaves as it does elsewhere.
  const press = selector => () => $(selector)?.click();
  const send = (name, value) => () => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset[name] = value; b.hidden = true;
    document.body.append(b); b.click(); b.remove();
  };
  const view = name => press('.nav[data-view=' + name + ']');
  const focus = selector => () => { const el = $(selector); if (el) { el.scrollIntoView({ block: 'center' }); el.focus(); } };
  const bookmarks = () => { view('profile')(); setTimeout(() => $('#bookmark-list').scrollIntoView({ block: 'center' }), 100); };
  const azkarSize = by => () => {
    const input = $('#azkar-arabic-size');
    input.value = Number(input.value) + by;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  // [icon (a symbol id or a short text), label, action]
  const home = ['home', 'Home', view('home')];
  const quran = ['quran', 'Quran', view('quran')];
  const listen = ['listen', 'Listen', view('listen')];
  const studio = ['studio', 'Studio', view('studio')];
  const settings = ['settings', 'Settings', send('go', 'appsettings')];
  const marks = ['★', 'Bookmarks', bookmarks];

  function items() {
    const current = document.body.dataset.view || 'home', p = profile();
    switch (current) {
      case 'home': return [quran, listen, ['azkar', 'Azkar', view('azkar')], studio, ['profile', 'Profile', view('profile')]];
      case 'quran': return [home, ['⌕', 'Search', focus('#surah-search')], p.read && ['quran', 'Continue', send('continue', 'read')], marks, listen];
      case 'reader': {
        const listening = document.body.dataset.readerMode === 'listen';
        const mushaf = $('#reader-view').dataset.readingLayout === 'mushaf';
        return [home, ['☰', 'Surahs', send('go', 'quran')],
          ['A−', 'Smaller', press('#text-smaller')], ['A+', 'Larger', press('#text-larger')],
          ['colour', 'Colour', () => { panel.hidden = !panel.hidden; }],
          [mushaf ? 'Aa' : '۝', mushaf ? 'Translation' : 'Mushaf', press('[data-reading-layout=' + (mushaf ? 'translation' : 'mushaf') + ']')],
          listening ? ['quran', 'Read', press('#reader-view button[data-mode=read]')] : ['listen', 'Listen', press('#reader-view button[data-mode=listen]')]];
      }
      case 'listen': {
        const surahsShown = !$('#listen-surah-panel').classList.contains('hidden');
        return [home, surahsShown && ['reciters', 'Reciters', press('#listen-back-reciters')], ['⌕', 'Search', focus(surahsShown ? '#listen-surah-search' : '#listen-reciter-search')],
          p.listen && ['listen', 'Continue', send('continue', 'listen')], quran, settings];
      }
      case 'azkar': return [home, ['☰', 'Categories', press('#azkar-back')], ['⌕', 'Search', focus('#azkar-search')],
        ['A−', 'Smaller', azkarSize(-2)], ['A+', 'Larger', azkarSize(2)], ['♥', 'Favourites', press('#azkar-favourites')]];
      case 'profile': return [home, quran, listen, marks, settings];
      case 'studio': return [home, ['studio', 'Quran video', send('go', 'quranvideo')], ['azkar', 'Azkar video', send('go', 'azkarstudio')], ['projects', 'Projects', send('go', 'projects')]];
      case 'quranvideo': return [home, ['←', 'Studio', view('studio')], ['settings', 'Video settings', send('go', 'settings')],
        ['▶', 'Preview', press('#play-preview')], ['✦', 'Create', press('#auto-create')]];
      case 'azkarstudio': return [home, ['←', 'Studio', view('studio')], ['▶', 'Preview', press('#azkar-video-preview')], ['✦', 'Create', press('#azkar-video-generate')]];
      case 'duastudio': return [home, ['←', 'Studio', view('studio')], ['▶', 'Preview', press('#dua-video-preview')], ['✦', 'Create', press('#dua-video-generate')]];
      case 'settings': case 'editor': return [home, ['←', 'Studio', view('studio')], ['quran', 'Quran video', send('go', 'quranvideo')]];
      default: return [home, quran, listen, studio, ['profile', 'Profile', view('profile')]];
    }
  }

  let actions = [], drawn = '';
  function draw() {
    const list = items().filter(Boolean);
    actions = list.map(item => item[2]);
    const html = list.map(([icon, label], i) => '<button type="button" data-tool="' + i + '">' +
      (document.getElementById('i-' + icon) ? '<svg aria-hidden="true"><use href="#i-' + icon + '"/></svg>' : '<b aria-hidden="true">' + icon + '</b>') +
      '<span>' + label + '</span></button>').join('');
    if (html !== drawn) bar.innerHTML = drawn = html;
    if (document.body.dataset.view !== 'reader') panel.hidden = true;
  }

  bar.addEventListener('click', event => {
    const button = event.target.closest('[data-tool]');
    if (!button) return;
    const run = actions[Number(button.dataset.tool)];
    if (button.textContent.indexOf('Colour') < 0) panel.hidden = true;
    run?.();
    draw();
  });
  panel.addEventListener('click', event => {
    const button = event.target.closest('[data-colour]');
    if (button) { setColour(button.dataset.colour); panel.hidden = true; }
  });

  const watch = new MutationObserver(draw);
  watch.observe(document.body, { attributes: true, attributeFilter: ['data-view', 'data-reader-mode'] });
  watch.observe($('#reader-view'), { attributes: true, attributeFilter: ['data-reading-layout'] });
  watch.observe($('#listen-surah-panel'), { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('viewchange', () => setTimeout(draw, 0));
  let saved = 'auto';
  try {
    const earlier = localStorage.getItem('quranStudioPageColour');
    saved = localStorage.getItem(COLOUR_KEY) || (earlier && earlier !== 'cream' ? earlier : 'auto');
  } catch (e) {}
  setColour(saved);
  draw();
})();
