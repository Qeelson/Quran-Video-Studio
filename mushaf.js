/* The printed Madani Mushaf (Hafs): the same 604 pages and the same 15 lines on each.
 * Line layout and page fonts: github.com/zonetecde/mushaf-layout (Quran.com data, King Fahd Complex fonts). */
window.QuranMushaf = (() => {
  const FONTS = 'https://raw.githubusercontent.com/zonetecde/mushaf-layout/d826d1b6640483ae02707a050774e6b0665ffce2/fonts/QPC2/';
  const CACHE = 'quran-studio-text';
  const JUZ = [1,22,42,62,82,102,121,142,162,182,201,222,242,262,282,302,322,342,362,382,402,422,442,462,482,502,522,542,562,582];
  const digits = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const file = page => 'p' + String(page).padStart(3, '0') + '.woff2';
  let layout = null, loading = null;
  const fonts = new Map();
  function load() {
    loading ||= fetch('./mushaf-layout.json').then(r => { if (!r.ok) throw new Error('Mushaf layout unavailable.'); return r.json(); })
      .then(data => (layout = data)).catch(error => { loading = null; throw error; });
    return loading;
  }
  // Each page has its own lettering. It is fetched once and then kept for offline reading.
  async function fontData(page) {
    const url = FONTS + file(page);
    let store;
    try { store = await caches.open(CACHE); const hit = await store.match(url); if (hit) return await hit.arrayBuffer(); } catch (e) {}
    const response = await fetch(url, { signal: AbortSignal.timeout?.(30000) });
    if (!response.ok) throw new Error('Could not load page ' + page + '.');
    try { await store?.put(url, response.clone()); } catch (e) {}
    return response.arrayBuffer();
  }
  function font(page) {
    if (!fonts.has(page)) {
      const promise = fontData(page).then(data => new FontFace('qpc' + page, data).load()).then(face => { document.fonts.add(face); });
      promise.catch(() => fonts.delete(page));
      fonts.set(page, promise);
    }
    return fonts.get(page);
  }
  const textLines = page => (layout[page - 1] || []).filter(line => Array.isArray(line[0]));
  function pageOf(surah, ayah) {
    for (let p = 1; p <= layout.length; p++) {
      if (textLines(p).some(line => line.some(g => g[0] === surah && g[1] === Math.max(1, ayah)))) return p;
    }
    return 0;
  }
  const has = (page, surah) => textLines(page).some(line => line.some(g => g[0] === surah));
  const firstAyah = (page, surah) => textLines(page).flat().find(g => g[0] === surah)?.[1] || 1;
  const surahsOn = page => [...new Set(textLines(page).flat().map(g => g[0]))];
  function html(page, nameOf) {
    const juz = JUZ.filter(start => start <= page).length;
    const lines = layout[page - 1].map(line => {
      if (line[0] === 'h') return '<div class="qm-line qm-surah"><span>' + nameOf(line[1]) + '</span></div>';
      if (line[0] === 'b') return '<div class="qm-line qm-basmala" data-s="' + line[2] + '" data-a="0">' + line[1] + '</div>';
      return '<div class="qm-line qm-text" style="font-family:qpc' + page + '"><span>' +
        line.map(g => '<i data-s="' + g[0] + '" data-a="' + g[1] + '"' + (g[3] ? ' class="qm-allah"' : '') + '>' + g[2] + '</i>').join(' ') + '</span></div>';
    }).join('');
    return '<section class="qm-page" data-page="' + page + '" dir="rtl" lang="ar"><div class="qm-frame">' +
      '<header class="qm-head"><span>' + nameOf(surahsOn(page)[0]) + '</span><span>الجزء ' + digits(juz) + '</span></header>' +
      '<div class="qm-body' + (page < 3 ? ' qm-opening' : '') + '">' + lines + '</div>' +
      '<footer class="qm-foot">' + digits(page) + '</footer></div></section>';
  }
  // Size the lettering so the longest line fills the page, as in print.
  function fit(host) {
    const body = host.querySelector('.qm-body');
    if (!body || !body.clientWidth) return;
    const spans = [...body.querySelectorAll('.qm-text > span')];
    if (!spans.length) return;
    body.style.setProperty('--qm-size', '40px');
    const widths = spans.map(s => s.getBoundingClientRect().width), widest = Math.max(...widths);
    if (!widest) return;
    const size = Math.floor(40 * body.clientWidth / widest * 100 * (body.classList.contains('qm-opening') ? .92 : .99)) / 100;
    body.style.setProperty('--qm-size', size + 'px');
  }
  // Every page font, for reading the whole Mushaf without internet (about 95 MB).
  async function downloadAll(progress, stopped) {
    await load();
    let next = 1, done = 0;
    const worker = async () => {
      while (next <= 604 && !stopped()) { await fontData(next++); progress(++done, 604); }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    return done;
  }
  return { load, font, html, fit, pageOf, has, surahsOn, firstAyah, downloadAll, get ready() { return !!layout; } };
})();
