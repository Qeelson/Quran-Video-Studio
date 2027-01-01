/* The printed Madani Mushaf: the same 604 pages and the same lines on each.
 * Hafs layout and page fonts: github.com/zonetecde/mushaf-layout (Quran.com data, King Fahd Complex fonts).
 * Other riwayat: King Fahd Complex pages, lines and unmodified fonts, via github.com/namat4131-lgtm/tarjuman-riwayat. */
window.QuranMushaf = (() => {
  const FONTS = 'https://raw.githubusercontent.com/zonetecde/mushaf-layout/d826d1b6640483ae02707a050774e6b0665ffce2/fonts/QPC2/';
  const CACHE = 'quran-studio-text';
  // Colour Tajweed: Quran Foundation's fonts for the same Hafs glyphs, page by page.
  const COLOUR = 'https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/';
  const colourOn = () => { try { return localStorage.getItem('quranStudioTajweed') === '1'; } catch (e) { return false; } };
  const setColour = on => { try { localStorage.setItem('quranStudioTajweed', on ? '1' : ''); } catch (e) {} };
  const address = (page, colour) => colour ? COLOUR + 'p' + page + '.woff2' : FONTS + file(page);
  const JUZ = [1,22,42,62,82,102,121,142,162,182,201,222,242,262,282,302,322,342,362,382,402,422,442,462,482,502,522,542,562,582];
  const digits = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const file = page => 'p' + String(page).padStart(3, '0') + '.woff2';
  const EDITIONS = ['hafs', 'warsh', 'qalun', 'shubah', 'duri', 'susi', 'bazzi'];
  let edition = 'hafs', layout = null;
  const layouts = new Map(), loading = new Map(), fonts = new Map();
  // Fetched once, then kept on the phone across app updates.
  async function kept(url) {
    let store;
    try { store = await caches.open(CACHE); const hit = await store.match(url); if (hit) return hit; } catch (e) {}
    const response = await fetch(url, { signal: AbortSignal.timeout?.(60000) });
    if (!response.ok) throw new Error('Could not load the Mushaf.');
    try { await store?.put(url, response.clone()); } catch (e) {}
    return response;
  }
  function use(name) { edition = name; layout = layouts.get(name) || null; }
  function load(name = edition) {
    if (!loading.has(name)) {
      const promise = kept(name === 'hafs' ? './mushaf-layout.json' : './mushaf/' + name + '.json').then(r => r.json())
        .then(data => { layouts.set(name, data); if (name === edition) layout = data; });
      promise.catch(() => loading.delete(name));
      loading.set(name, promise);
    }
    return loading.get(name).then(() => { if (name === edition) layout = layouts.get(name); });
  }
  // Hafs has its own lettering for every page; each other riwayah has one font.
  async function fontData(page, colour) { return (await kept(address(page, colour))).arrayBuffer(); }
  // The Hafs pages saved on this phone, to show and to delete.
  const savedPages = async colour => {
    try { const store = await caches.open(CACHE); return { store, keys: (await store.keys()).filter(request => request.url.startsWith(colour ? COLOUR : FONTS)) }; }
    catch (e) { return { keys: [] }; }
  };
  const saved = async colour => (await savedPages(colour)).keys.length;
  async function remove(colour) {
    const { store, keys } = await savedPages(colour);
    for (const request of keys) await store.delete(request);
    fonts.clear();
    if (colour) return setColour(false);
    try { localStorage.removeItem('quranStudioMushafReady'); } catch (e) {}
  }
  function font(page) {
    const colour = colourOn();
    const family = edition === 'hafs' ? (colour ? 'qpct' : 'qpc') + page : 'qm-' + edition;
    if (!fonts.has(family)) {
      const data = edition === 'hafs' ? fontData(page, colour) : kept('./fonts/mushaf-' + edition + '.ttf').then(r => r.arrayBuffer());
      const promise = data.then(bytes => new FontFace(family, bytes).load()).then(face => { document.fonts.add(face); });
      promise.catch(() => fonts.delete(family));
      fonts.set(family, promise);
    }
    return fonts.get(family);
  }
  const textLines = page => (layout[page - 1] || []).map(line => line.g || (Array.isArray(line[0]) ? line : null)).filter(Boolean);
  function pageOf(surah, ayah) {
    for (let p = 1; p <= layout.length; p++) {
      if (textLines(p).some(line => line.some(g => g[0] === surah && g[1] === Math.max(1, ayah)))) return p;
    }
    return 0;
  }
  // The page holding a verse, as the stretch of each Surah on it, for page repeat.
  async function pageParts(surah, ayah, name = 'hafs') {
    await load(name);
    const pages = layouts.get(name);
    const verses = page => (pages[page] || []).map(line => line.g || (Array.isArray(line[0]) ? line : null)).filter(Boolean).flat();
    for (let p = 0; p < pages.length; p++) {
      const found = verses(p);
      if (!found.some(g => g[0] === surah && g[1] === Math.max(1, ayah))) continue;
      const parts = [];
      for (const [s, a] of found) {
        const part = parts.find(x => x.surah === s);
        if (part) { part.from = Math.min(part.from, a); part.to = Math.max(part.to, a); } else parts.push({ surah: s, from: a, to: a });
      }
      return { page: p + 1, parts };
    }
    return null;
  }
  const has = (page, surah) => textLines(page).some(line => line.some(g => g[0] === surah));
  const firstAyah = (page, surah) => textLines(page).flat().find(g => g[0] === surah)?.[1] || 1;
  const surahsOn = page => [...new Set(textLines(page).flat().map(g => g[0]))];
  // "Allah" is printed in red: the bare letters of the word, whatever its vowel signs.
  const isAllah = word => /^[وفبتا]?(ا?لله|اللهم)$/.test(word.normalize('NFD').replace(/[\u0870-\u0882\u0671]/g, 'ا').replace(/[^\u0621-\u064A]/g, '').replace(/\u0640/g, ''));
  const red = text => text.split(' ').map(w => isAllah(w) ? '<b class="qm-allah">' + w + '</b>' : w).join(' ');
  // A line of another riwayah, split where its verses meet so each can be highlighted.
  function riwayahLine(line) {
    const parts = line.g.map(g => '<i data-s="' + g[0] + '" data-a="' + g[1] + '">' + red(line.t.slice(g[2], g[3])) + '</i>').join('') || red(line.t);
    return '<div class="qm-line qm-text qm-riwayah' + (line.c ? ' qm-centre' : '') + '" style="font-family:qm-' + edition + '"><span>' + parts + '</span></div>';
  }
  function html(page, nameOf) {
    const juz = JUZ.filter(start => start <= page).length;
    const lines = layout[page - 1].map(line => {
      if (line[0] === 'h') return '<div class="qm-line qm-surah"><span>' + nameOf(line[1]) + '</span></div>';
      if (line.g) return riwayahLine(line);
      if (line[0] === 'b') return '<div class="qm-line qm-basmala" data-s="' + line[2] + '" data-a="0"' + (edition === 'hafs' ? '' : ' style="font-family:qm-' + edition + '"') + '>' + line[1] + '</div>';
      const colour = colourOn();
      return '<div class="qm-line qm-text" style="font-family:' + (colour ? 'qpct' : 'qpc') + page + '"><span>' +
        line.map(g => '<i data-s="' + g[0] + '" data-a="' + g[1] + '"' + (g[3] && !colour ? ' class="qm-allah"' : '') + '>' + g[2] + '</i>').join(' ') + '</span></div>';
    }).join('');
    return '<section class="qm-page" data-page="' + page + '" dir="rtl" lang="ar"><div class="qm-frame">' +
      '<header class="qm-head"><span>' + nameOf(surahsOn(page)[0]) + '</span><span>الجزء ' + digits(juz) + '</span></header>' +
      '<div class="qm-body' + (page < 3 ? ' qm-opening' : '') + '">' + lines + '</div>' +
      '<footer class="qm-foot">' + digits(page) + '</footer></div></section>';
  }
  // The same frame for the Khalaf pages, whose lines are drawn by khalaf.js.
  function frame(page, nameOf, surah, lines) {
    const juz = JUZ.filter(start => start <= page).length;
    return '<section class="qm-page" data-page="' + page + '" dir="rtl" lang="ar"><div class="qm-frame">' +
      '<header class="qm-head"><span>' + nameOf(surah || surahsOn(page)[0]) + '</span><span>الجزء ' + digits(juz) + '</span></header>' +
      '<div class="qm-body' + (page < 3 ? ' qm-opening' : '') + '">' + lines + '</div>' +
      '<footer class="qm-foot">' + digits(page) + '</footer></div></section>';
  }
  // The surahs whose title the Khalaf edition prints on this page. It carries a
  // title left at the foot of a Madani page over to the top of the next one.
  function khalafTitles(page) {
    const lines = n => layouts.get('hafs')[n - 1] || [];
    const atFoot = (all, i) => all.slice(i).every(line => line[0] === 'h');
    const here = lines(page).filter((line, i, all) => line[0] === 'h' && !atFoot(all, i));
    const before = page > 1 ? lines(page - 1).filter((line, i, all) => line[0] === 'h' && atFoot(all, i)) : [];
    return [...before, ...here].map(line => line[1]);
  }
  // Size the lettering so the longest line fills the page, as in print.
  function fit(host) {
    const body = host.querySelector('.qm-body');
    if (!body || !body.clientWidth) return;
    // Khalaf rows are drawings that size themselves; only the page height is needed.
    if (body.querySelector('.qm-row')) {
      const size = Math.floor(body.clientWidth * .055);
      body.style.setProperty('--qm-size', size + 'px');
      return fitHeight(host, body, size);
    }
    const spans = [...body.querySelectorAll('.qm-text > span')];
    if (!spans.length) return;
    body.style.setProperty('--qm-size', '40px');
    body.classList.add('qm-measure');
    const widths = spans.map(s => s.getBoundingClientRect().width), widest = Math.max(...widths);
    body.classList.remove('qm-measure');
    if (!widest) return;
    const size = Math.floor(40 * body.clientWidth / widest * 100 * (body.classList.contains('qm-opening') ? .92 : .975)) / 100;
    body.style.setProperty('--qm-size', size + 'px');
    fitHeight(host, body, size);
  }
  // Make the page fill the screen between the reader bar and the player or bottom bar.
  function fitHeight(host, body, size) {
    const view = host.closest('#reader-view'), page = host.querySelector('.qm-page');
    if (!view || !page) return;
    const shown = el => el && el.offsetParent !== null || el && getComputedStyle(el).position === 'fixed' && getComputedStyle(el).display !== 'none';
    const top = view.querySelector('.reader-bar')?.offsetHeight || 0;
    const tops = [view.querySelector('.player'), document.getElementById('toolbar')]
      .filter(shown).map(el => el.getBoundingClientRect().top);
    const height = Math.floor(Math.min(window.innerHeight, ...tops) - top - 6);
    page.classList.remove('qm-fill');
    body.style.removeProperty('--qm-leading');
    if (height < 360) { page.style.removeProperty('height'); return; }
    page.classList.add('qm-fill');
    page.style.height = height + 'px';
    const over = () => body.scrollHeight > body.clientHeight + 1;
    // Tighten the line spacing first, then the lettering, until the whole page fits.
    for (let leading = 1.8; over() && leading >= 1.6; leading -= .1) body.style.setProperty('--qm-leading', leading.toFixed(1));
    for (let next = size - .5; over() && next >= size * .6; next -= .5) body.style.setProperty('--qm-size', next + 'px');
    // A very small screen: let the page grow rather than cut any line.
    if (over()) { page.classList.remove('qm-fill'); page.style.removeProperty('height'); }
  }
  // Fit again when the screen or the reader's controls change.
  const refit = () => requestAnimationFrame(() => {
    const host = document.querySelector('#reader-view .khalaf-frame') || document.getElementById('verses');
    if (host?.querySelector('.qm-page') && host.offsetParent !== null) fit(host);
  });
  window.addEventListener('resize', refit);
  document.addEventListener('viewchange', refit);
  const reader = document.getElementById('reader-view');
  if (reader && window.MutationObserver) new MutationObserver(refit).observe(reader, { attributes: true, attributeFilter: ['class', 'data-mode', 'data-reading-layout'] });
  // Every page font, for reading the whole Mushaf without internet (about 95 MB).
  async function downloadAll(progress, stopped, name = 'hafs', colour = colourOn()) {
    use(name);
    await load();
    if (name !== 'hafs') { await font(1); progress(604, 604); return 604; }
    let next = 1, done = 0;
    const worker = async () => {
      while (next <= 604 && !stopped()) { await fontData(next++, colour); progress(++done, 604); }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    return done;
  }
  // Colour Tajweed words of one verse for the video canvas: the same glyphs the colour Mushaf uses.
  const tajweedVerses = new Map(), tajweedLoading = new Map();
  function loadTajweed(surah, ayah) {
    const key = surah + ':' + ayah;
    if (!tajweedLoading.has(key)) {
      const promise = load('hafs').then(async () => {
        const pages = layouts.get('hafs'), words = [];
        for (let p = 0; p < pages.length; p++) {
          for (const line of pages[p] || []) {
            const runs = line.g || (Array.isArray(line[0]) ? line : []);
            for (const g of runs) if (g[0] === surah && g[1] === ayah) {
              for (const glyph of Array.from(g[2].replace(/\s/g, ''))) words.push({ text: glyph, family: 'qpct' + (p + 1), page: p + 1 });
            }
          }
        }
        if (!words.length) throw new Error('Colour Tajweed is not available for this verse.');
        for (const page of new Set(words.map(w => w.page))) {
          const face = await new FontFace('qpct' + page, await fontData(page, true)).load();
          document.fonts.add(face);
        }
        words[words.length - 1].end = true;
        tajweedVerses.set(key, words);
        return words;
      });
      promise.catch(() => tajweedLoading.delete(key));
      tajweedLoading.set(key, promise);
    }
    return tajweedLoading.get(key);
  }
  const tajweedWords = (surah, ayah) => tajweedVerses.get(surah + ':' + ayah) || null;

  return { frame, khalafTitles, loadTajweed, tajweedWords, use, supports: name => EDITIONS.includes(name), load, font, html, fit, pageOf, pageParts, has, surahsOn, firstAyah, downloadAll, saved, remove, colourOn, setColour, get ready() { return !!layout; } };
})();
