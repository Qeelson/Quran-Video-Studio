/* Home, Quran reader, listening and profile. Everything personal stays on this device. */
(() => {
  const $ = s => document.querySelector(s);
  const KEY = 'quranStudioProfile', TEXT_CACHE = 'quran-studio-text';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  function profile() {
    try { return { bookmarks: [], ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
    catch (e) { return { bookmarks: [] }; }
  }
  function save(changes) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...profile(), ...changes }));
      if (changes.reciter) {
        QuranData.rememberReciter(changes.reciter);
        // The player's list must show the reciter that is actually playing.
        const list = document.querySelector('#listen-reciter');
        if (list) list.value = changes.reciter;
      }
      document.dispatchEvent(new CustomEvent('quran:profile-updated'));
    } catch (e) { console.warn('Could not save profile', e); }
  }

  // The Quran text does not change, so anything opened once is kept for offline reading.
  async function cached(key, load) {
    const url = './quran-text/' + key;
    let store;
    try { store = await caches.open(TEXT_CACHE); const hit = await store.match(url); if (hit) return await hit.json(); } catch (e) {}
    const data = await load();
    try { await store?.put(url, new Response(JSON.stringify(data))); } catch (e) {}
    return data;
  }
  let surahList = [];
  async function surahs() {
    if (!surahList.length) surahList = await cached('surahs', () => QuranData.surahs());
    return surahList;
  }
  const info = n => surahList.find(s => Number(s.number) === Number(n));
  const nameOf = n => info(n)?.englishName || 'Surah ' + n;

  const label = ayah => ayah ? 'Verse ' + ayah : 'Bismillah';

  /* ---------- reader state ---------- */
  let surah = 0, verses = [], mode = 'read', current = 0, loading = 0, mushafPageIndex = 0;
  let loadedTextEdition = '', loadedReciterId = '';
  let tracks = [], tracksKey = '', wantPlay = false, repeatMode = 'off', lastSaved = 0, pendingSeek = 0;
  let sleepTimer = null;
  // Page repeat: the page being repeated, which Surah of it is playing and how many rounds are left.
  let pageRun = null, pageTimes = 3, switchingPart = false;

  const reciterId = () => profile().reciter || readStudioReciter() || 'abu-bakr-shatri';
  function readStudioReciter() {
    try { return JSON.parse(localStorage.getItem('quranStudioPreferences') || '{}').reciter || ''; } catch (e) { return ''; }
  }
  const reciterName = () => QuranData.availableReciters.find(r => r.id === reciterId())?.name || 'Reciter';

  function fillReciters() {
    const select = $('#listen-reciter');
    select.innerHTML = QuranData.availableReciters.map(r => '<option value="' + esc(r.id) + '" data-full="' + esc(r.name) + '">' + esc(r.name.replace(/\s*\[[^\]]*\]/, '')) + '</option>').join('');
    select.value = reciterId();
  }

  // Khalaf an Hamzah has no digital text, so its Mushaf pages are drawn by khalaf.js.
  // Surah starting pages follow the 604-page Madani layout.
  const SURAH_PAGES = [1,2,50,77,106,128,151,177,187,208,221,235,249,255,262,267,282,293,305,312,322,332,342,350,359,367,377,385,396,404,411,415,418,428,434,440,446,453,458,467,477,483,489,496,499,502,507,511,515,518,520,523,526,528,531,534,537,542,545,549,551,553,554,556,558,560,562,564,566,568,570,572,574,575,577,578,580,582,583,585,586,587,587,589,590,591,591,592,593,594,595,595,596,596,597,597,598,598,599,599,600,600,601,601,601,602,602,602,603,603,603,604,604,604];
  // The first verse on each of the 604 pages (King Fahd Complex Hafs layout, which Khalaf's verse
  // numbering matches), so the Khalaf pages can turn with the recitation.
  const PAGE_STARTS = '1:1 2:1 2:6 2:17 2:25 2:30 2:38 2:49 2:58 2:62 2:70 2:77 2:84 2:89 2:94 2:102 2:106 2:113 2:120 2:127 2:135 2:142 2:146 2:154 2:164 2:170 2:177 2:182 2:187 2:191 2:197 2:203 2:211 2:216 2:220 2:225 2:231 2:234 2:238 2:246 2:249 2:253 2:257 2:260 2:265 2:270 2:275 2:282 2:283 3:1 3:10 3:16 3:23 3:30 3:38 3:46 3:53 3:62 3:71 3:78 3:84 3:92 3:101 3:109 3:116 3:122 3:133 3:141 3:149 3:154 3:158 3:166 3:174 3:181 3:187 3:195 4:1 4:7 4:12 4:15 4:20 4:24 4:27 4:34 4:38 4:45 4:52 4:60 4:66 4:75 4:80 4:87 4:92 4:95 4:102 4:106 4:114 4:122 4:128 4:135 4:141 4:148 4:155 4:163 4:171 4:176 5:3 5:6 5:10 5:14 5:18 5:24 5:32 5:37 5:42 5:46 5:51 5:58 5:65 5:71 5:78 5:84 5:91 5:96 5:104 5:109 5:114 6:1 6:9 6:19 6:28 6:36 6:45 6:53 6:60 6:69 6:74 6:82 6:91 6:95 6:102 6:111 6:119 6:125 6:131 6:138 6:143 6:147 6:152 6:158 7:1 7:12 7:23 7:31 7:38 7:44 7:52 7:58 7:68 7:74 7:82 7:88 7:96 7:105 7:121 7:131 7:138 7:144 7:150 7:156 7:160 7:164 7:171 7:179 7:188 7:196 8:1 8:9 8:17 8:26 8:34 8:41 8:46 8:53 8:62 8:70 9:1 9:7 9:14 9:21 9:27 9:32 9:37 9:41 9:48 9:55 9:62 9:69 9:73 9:80 9:87 9:94 9:100 9:107 9:112 9:118 9:123 10:1 10:7 10:15 10:21 10:26 10:34 10:43 10:54 10:62 10:71 10:79 10:89 10:98 10:107 11:6 11:13 11:20 11:29 11:38 11:46 11:54 11:63 11:72 11:82 11:89 11:98 11:109 11:118 12:5 12:15 12:23 12:31 12:38 12:44 12:53 12:64 12:70 12:79 12:87 12:96 12:104 13:1 13:6 13:14 13:19 13:29 13:35 13:43 14:6 14:11 14:19 14:25 14:34 14:43 15:1 15:16 15:32 15:52 15:71 15:91 16:7 16:15 16:27 16:35 16:43 16:55 16:65 16:73 16:80 16:88 16:94 16:103 16:111 16:119 17:1 17:8 17:18 17:28 17:39 17:50 17:59 17:67 17:76 17:87 17:97 17:105 18:5 18:16 18:21 18:28 18:35 18:46 18:54 18:62 18:75 18:84 18:98 19:1 19:12 19:26 19:39 19:52 19:65 19:77 19:96 20:13 20:38 20:52 20:65 20:77 20:88 20:99 20:114 20:126 21:1 21:11 21:25 21:36 21:45 21:58 21:73 21:82 21:91 21:102 22:1 22:6 22:16 22:24 22:31 22:39 22:47 22:56 22:65 22:73 23:1 23:18 23:28 23:43 23:60 23:75 23:90 23:105 24:1 24:11 24:21 24:28 24:32 24:37 24:44 24:54 24:59 24:62 25:3 25:12 25:21 25:33 25:44 25:56 25:68 26:1 26:20 26:40 26:61 26:84 26:112 26:137 26:160 26:184 26:207 27:1 27:14 27:23 27:36 27:45 27:56 27:64 27:77 27:89 28:6 28:14 28:22 28:29 28:36 28:44 28:51 28:60 28:71 28:78 28:85 29:7 29:15 29:24 29:31 29:39 29:46 29:53 29:64 30:6 30:16 30:25 30:33 30:42 30:51 31:1 31:12 31:20 31:29 32:1 32:12 32:21 33:1 33:7 33:16 33:23 33:31 33:36 33:44 33:51 33:55 33:63 34:1 34:8 34:15 34:23 34:32 34:40 34:49 35:4 35:12 35:19 35:31 35:39 35:45 36:13 36:28 36:41 36:55 36:71 37:1 37:25 37:52 37:77 37:103 37:127 37:154 38:1 38:17 38:27 38:43 38:62 38:84 39:6 39:11 39:22 39:32 39:41 39:48 39:57 39:68 39:75 40:8 40:17 40:26 40:34 40:41 40:50 40:59 40:67 40:78 41:1 41:12 41:21 41:30 41:39 41:47 42:1 42:11 42:16 42:23 42:32 42:45 42:52 43:11 43:23 43:34 43:48 43:61 43:74 44:1 44:19 44:40 45:1 45:14 45:23 45:33 46:6 46:15 46:21 46:29 47:1 47:12 47:20 47:30 48:1 48:10 48:16 48:24 48:29 49:5 49:12 50:1 50:16 50:36 51:7 51:31 51:52 52:15 52:32 53:1 53:27 53:45 54:7 54:28 54:50 55:19 55:42 55:70 56:17 56:51 56:77 57:4 57:12 57:19 57:25 58:1 58:7 58:12 58:22 59:4 59:10 59:17 60:1 60:6 60:12 61:6 62:1 62:9 63:5 64:1 64:10 65:1 65:6 66:1 66:8 67:1 67:13 67:27 68:17 68:43 69:9 69:36 70:11 70:41 71:11 72:1 72:14 73:1 73:20 74:19 74:48 75:20 76:6 76:26 77:20 78:1 78:31 79:17 80:1 80:41 82:1 83:5 83:34 84:25 86:1 87:11 88:23 89:23 90:19 92:10 94:3 96:13 98:6 100:6 103:1 106:1 109:1 112:1'.split(' ').map(v => v.split(':').map(Number));
  function pageOfVerse(number, ayah) {
    let low = 0, high = 603;
    while (low < high) {
      const mid = (low + high + 1) >> 1, [s, a] = PAGE_STARTS[mid];
      if (s < number || (s === number && a <= ayah)) low = mid; else high = mid - 1;
    }
    return low + 1;
  }
  let khalafFollow = null;
  /* ---------- full screen for every Mushaf page: tap to enter or leave, pinch to enlarge ---------- */
  let pageZoom = 1, pinch = null;
  const zoomed = () => document.querySelector('#reader-view .khalaf-frame, #verses .qm-page');
  function setZoom(value) {
    pageZoom = Math.min(3, Math.max(1, value));
    const page = zoomed();
    if (page) page.style.zoom = pageZoom === 1 ? '' : pageZoom;
  }
  function fullPage(on) {
    if (document.body.classList.contains('page-full') === on) return;
    setZoom(1);
    document.body.classList.toggle('page-full', on);
    window.dispatchEvent(new Event('resize'));
  }
  window.QuranFullPage = fullPage;
  const view = $('#reader-view');
  view?.addEventListener('click', event => {
    // A tap on a word still chooses that verse; anywhere else on the page changes the screen.
    if (!event.target.closest('.khalaf-frame, .qm-page') || event.target.closest('.qm-page [data-s], button')) return;
    fullPage(!document.body.classList.contains('page-full'));
  });
  view?.addEventListener('click', event => { if (event.target.closest('#page-full-toggle')) fullPage(!document.body.classList.contains('page-full')); });
  const spread = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  view?.addEventListener('touchstart', e => { pinch = e.touches.length === 2 && document.body.classList.contains('page-full') ? { from: spread(e), zoom: pageZoom } : null; }, { passive: true });
  view?.addEventListener('touchmove', e => { if (pinch && e.touches.length === 2) { e.preventDefault(); setZoom(pinch.zoom * spread(e) / pinch.from); } }, { passive: false });
  view?.addEventListener('touchend', e => { if (e.touches.length < 2) pinch = null; }, { passive: true });
  document.addEventListener('viewchange', event => { if (event.detail !== 'reader') fullPage(false); });
  // A corner button too, since words fill most of a page. It shows only when a Mushaf page does.
  if (view) {
    const button = document.createElement('button');
    button.type = 'button'; button.id = 'page-full-toggle'; button.textContent = '\u26f6';
    button.setAttribute('aria-label', 'Full screen');
    view.append(button);
  }
  function khalafPages(host, number) {
    host.innerHTML = '<div class="khalaf-pages"><div class="khalaf-frame"></div><p class="reader-note" role="status"></p></div>';
    const frame = host.querySelector('.khalaf-frame'), note = host.querySelector('p');
    let page = 0, x = null, y = 0, reciting = '';
    const shade = () => frame.querySelectorAll('.kh-verse').forEach(r => r.classList.toggle('active', r.dataset.v === reciting));
    const show = n => {
      n = Math.min(604, Math.max(1, Number(n) || 1));
      if (n === page) return;
      page = n; note.textContent = 'Loading page ' + n + '…';
      window.QuranKhalaf.html(n, arabicName).then(drawing => { if (n === page) { frame.innerHTML = drawing; note.textContent = ''; window.QuranMushaf.fit(frame); shade(); } })
        .catch(() => { if (n === page) { frame.innerHTML = ''; note.textContent = 'This page could not be loaded. Check your connection and try another page.'; } });
    };
    frame.addEventListener('touchstart', e => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
    frame.addEventListener('touchend', e => {
      if (x === null || pageZoom > 1) return;
      const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y; x = null;
      // As in a printed Mushaf, swiping right turns to the next page.
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(page + (dx > 0 ? 1 : -1));
    });
    show(SURAH_PAGES[number - 1]);
    // A page turned by hand stays until the recitation itself reaches another page.
    let heard = pageOfVerse(number, 1);
    khalafFollow = (surahNumber, ayah) => {
      if (!frame.isConnected || surahNumber !== number) return;
      reciting = surahNumber + ':' + ayah; shade();
      const next = pageOfVerse(number, ayah || 1);
      if (next !== heard) { heard = next; show(next); }
    };
  }
  async function open(number, ayah, newMode, stay) {
    if (newMode === 'read' && mode === 'listen' && wantPlay) pause();
    mode = newMode || mode;
    number = Number(number) || 1;
    if (number !== surah) { mark = null; markStart = null; setTimeout(renderPartBar); }
    if (!stay) show('reader');
    applyReaderSettings();
    const token = ++loading;
    const selectedTextEdition = QuranData.textEditionForReciter(reciterId()) || 'unsupported:' + reciterId();
    if (number !== surah || loadedTextEdition !== selectedTextEdition || loadedReciterId !== reciterId()) {
      stop();
      surah = 0; verses = []; loadedTextEdition = '', loadedReciterId = '';
      $('#riwayah-mushaf-fallback')?.classList.add('hidden');
      $('#verses').innerHTML = '<p class="reader-note">Loading the selected riwayah text…</p>';
      try {
        await surahs();
        const list = await cached('surah-pages-' + selectedTextEdition + '-' + number, () => QuranData.verses(number, reciterId()));
        if (token !== loading) return;
        surah = number; loadedTextEdition = selectedTextEdition; loadedReciterId = reciterId(); verses = QuranData.splitBismillah(list, number);
        // The Bismillah stands on its own as "verse 0".
        if (QuranData.hasBismillah(number)) verses = [{ numberInSurah: 0, ...QuranData.BISMILLAH }, ...verses];
      } catch (e) {
        if (token !== loading) return;
        const kept = e.code === 'UNSUPPORTED_RIWAYAH_TEXT' || wholeReciter() ? null : await window.QuranOffline?.recitation(number, reciterId()).catch(() => null);
        if (token !== loading) return;
        if (kept || (e.code !== 'UNSUPPORTED_RIWAYAH_TEXT' && wholeReciter() && window.QuranOffline?.has(reciterId(), number))) {
          surah = number; loadedTextEdition = selectedTextEdition; loadedReciterId = reciterId();
          verses = kept ? [...(kept.bismillah ? [{ numberInSurah: 0, arabic: '', english: '', audioOnly: true }] : []),
            ...kept.ayahs.map(t => ({ numberInSurah: t.numberInSurah, arabic: '', english: '', audioOnly: true }))]
            : [{ numberInSurah: 1, arabic: '', english: '', audioOnly: true, whole: true }];
          setTimeout(() => status('The text is not saved on this phone yet. The audio plays; connect to the internet once to get the text.'), 0);
        } else if (e.code === 'UNSUPPORTED_RIWAYAH_TEXT') {
          const fallback = $('#riwayah-mushaf-fallback');
          if (fallback) {
            fallback.classList.remove('hidden');
            if (e.mushafUrl) khalafPages(fallback, number);
            else fallback.innerHTML = '<div class="riwayah-mushaf-fallback"><b>No digital text for this riwayah yet</b><p>Hafs text is not shown in its place. You can still listen, and follow along in a printed Mushaf.</p></div>';
            $('#retry-surah')?.addEventListener('click', () => open(number, ayah));
          }
          try {
            const audioOnly = wholeReciter() ? { ayahs: [{ numberInSurah: 1, whole: true }] } : await window.QuranOffline?.recitation(number, reciterId()).catch(() => null) || await QuranData.recitation(number, reciterId());
            if (token !== loading) return;
            surah = number; loadedTextEdition = selectedTextEdition; loadedReciterId = reciterId();
            verses = [
              ...(audioOnly.bismillah ? [{numberInSurah:0,arabic:'',english:'',audioOnly:true}] : []),
              ...(audioOnly.ayahs || []).map(track => ({numberInSurah:Number(track.numberInSurah),arabic:'',english:'',audioOnly:true,whole:track.whole}))
            ];
            if (!verses.length) throw new Error('No timed audio segments are available for this Surah.');
          } catch (audioError) {
            $('#verses').innerHTML = '<p class="reader-note">This recitation does not have usable timed audio segments for this Surah. The printed Mushaf link remains available above.</p>';
            $('#retry-surah')?.addEventListener('click', () => open(number, ayah));
            return;
          }
        } else {
          const others = navigator.onLine === false && !window.QuranOffline?.has(reciterId(), number)
            ? QuranData.availableReciters.filter(r => window.QuranOffline?.has(r.id, number)).map(r => r.name) : [];
          $('#verses').innerHTML = '<p class="reader-note">' + (navigator.onLine === false
            ? 'This Surah is not downloaded for ' + esc(reciterName()) + '.' + (others.length ? ' It is downloaded for ' + esc(others.join(', ')) + '. Choose that reciter.' : ' Connect to the internet to read or download it.')
            : 'Could not load the selected riwayah text. Check your connection and try again.') + ' <button class="secondary" id="retry-surah">Try again</button></p>';
          $('#retry-surah')?.addEventListener('click', () => open(number, ayah));
          return;
        }
      }
      await useTiming(number, token);
      if (token !== loading) return;
      renderVerses();
    }
    const saved = profile()[mode === 'listen' ? 'listen' : 'read'];
    const target = ayah || (saved && saved.surah === surah ? saved.ayah : 1);
    // Starting at verse 1 starts with the Bismillah.
    select(target <= 1 ? (verses[0]?.numberInSurah === 0 && verses[0].audioOnly === false ? 1 : 0) : Math.max(0, verses.findIndex(v => v.numberInSurah === target)), true);
    pendingSeek = mode === 'listen' && profile().listen?.surah === surah && profile().listen?.ayah === verses[current]?.numberInSurah ? profile().listen.time || 0 : 0;
    remember();
    document.dispatchEvent(new CustomEvent('quran:opened',{detail:{surah,ayah:verses[current]?.numberInSurah,mode}}));
  }

  // Verses run on as they do in a printed Mushaf, split at the Madani page breaks when they are known.
  const arabicNumber = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  function mushafPages() {
    const pages = [];
    verses.forEach((v, i) => {
      const page = v.numberInSurah ? v.page || 0 : verses[i + 1]?.page || 0;
      let sheet = pages[pages.length - 1];
      if (!sheet || sheet.page !== page) pages.push(sheet = { page, juz: v.juz || verses[i + 1]?.juz, items: [] });
      sheet.items.push({ v, i });
    });
    const name = esc(info(surah)?.name || '');
    const pageMarkup = pages.map((sheet, n) => {
      let title = '', text = '';
      sheet.items.forEach(({ v, i }) => {
        if (!v.numberInSurah) title += '<div class="verse bismillah" data-index="' + i + '"><p class="verse-arabic" dir="rtl" lang="ar">' + esc(v.arabic) + '</p></div>';
        else text += '<span class="verse" data-index="' + i + '"><span class="verse-arabic">' + esc(v.arabic) + '</span>\u00a0<span class="ayah-end" aria-label="Ayah ' + v.numberInSurah + '">' + arabicNumber(v.numberInSurah) + '</span></span> ';
      });
      const firstIndex = sheet.items[0]?.i ?? 0, lastIndex = sheet.items[sheet.items.length - 1]?.i ?? firstIndex;
      return '<section class="mushaf-page" data-page-index="' + n + '" data-first-index="' + firstIndex + '" data-last-index="' + lastIndex + '" dir="rtl" lang="ar"><div class="mushaf-frame">' +
        '<header class="mushaf-head"><span>' + name + '</span><span>' + (sheet.juz ? 'الجزء ' + arabicNumber(sheet.juz) : '') + '</span></header>' +
        (n === 0 ? '<h3 class="mushaf-surah">' + name + '</h3>' : '') + title +
        '<p class="mushaf-text">' + text + '</p>' +
        (sheet.page ? '<footer class="mushaf-foot">' + arabicNumber(sheet.page) + '</footer>' : '') +
        '</div></section>';
    }).join('');
    return '<div class="mushaf-book" aria-label="Mushaf pages">' +
      '<div class="mushaf-pages">' + pageMarkup + '</div>' +
      '<p class="mushaf-swipe-hint">Swipe right for the next page, left for the previous page.</p></div>';
  }

  function renderMushafPager(selectFirst = false) {
    const book = $('#verses .mushaf-book');
    if (!book) return;
    const pages = [...book.querySelectorAll('.mushaf-page')];
    if (!pages.length) return;
    mushafPageIndex = Math.max(0, Math.min(pages.length - 1, mushafPageIndex));
    pages.forEach((page, index) => {
      const active = index === mushafPageIndex;
      page.hidden = !active;
      page.setAttribute('aria-hidden', String(!active));
    });
    const page = pages[mushafPageIndex];
    const label = book.querySelector('[data-mushaf-page-label]');
    if (label) {
      const number = page.querySelector('.mushaf-foot')?.textContent || String(mushafPageIndex + 1);
      label.textContent = 'Page ' + number;
    }
    const previous = book.querySelector('[data-mushaf-page="-1"]');
    const next = book.querySelector('[data-mushaf-page="1"]');
    if (previous) previous.disabled = mushafPageIndex === 0 && surah === 1;
    if (next) next.disabled = mushafPageIndex === pages.length - 1 && surah === 114;
    if (selectFirst) {
      const first = Number(page.dataset.firstIndex);
      if (Number.isInteger(first)) select(first, false);
    }
  }

  function changeMushafPage(delta) {
    if (qmActive()) return qmTurnPage(delta);
    const pages = [...document.querySelectorAll('#verses .mushaf-page')];
    if (!pages.length) return;
    const nextIndex = mushafPageIndex + delta;
    if (nextIndex < 0) {
      if (surah > 1) open(surah - 1, Number(info(surah - 1)?.numberOfAyahs) || 1, mode);
      return;
    }
    if (nextIndex >= pages.length) {
      if (surah < 114) open(surah + 1, 1, mode);
      return;
    }
    mushafPageIndex = nextIndex;
    renderMushafPager(true);
  }

  function renderVerses() {
    if (loadedTextEdition.startsWith('unsupported:')) {
      $('#surah-jump').innerHTML = surahList.map(s => '<option value="' + s.number + '">' + s.number + '. ' + esc(s.englishName) + '</option>').join('');
      $('#surah-jump').value = surah;
      $('#verses').innerHTML = '';
      return;
    }
    const marks = profile().bookmarks, currentTextEdition = QuranData.textEditionForReciter(reciterId()) || 'unsupported';
    const prefs = profile(), readingLayout = prefs.readingLayout === 'mushaf' || (!prefs.readingLayout && prefs.translation === false) ? 'mushaf' : 'translation';
    $('#surah-jump').innerHTML = surahList.map(s => '<option value="' + s.number + '">' + s.number + '. ' + esc(s.englishName) + '</option>').join('');
    $('#surah-jump').value = surah;
    const nextButton = surah < 114 ? '<button type="button" class="secondary next-surah" id="next-surah">Next Surah →</button>' : '';
    qmPage = 0;
    $('#reader-view').classList.toggle('tajweed', currentTextEdition === 'hafs' && !!window.QuranMushaf?.colourOn());
    // Every riwayah with a verified text has its printed page.
    if (readingLayout === 'mushaf' && window.QuranMushaf?.supports(currentTextEdition) && (QuranMushaf.use(currentTextEdition), true)) $('#verses').innerHTML = '<div class="qm-host"><p class="qm-wait">Opening the Mushaf…</p></div>';
    else if (readingLayout === 'mushaf') { mushafPageIndex = 0; $('#verses').innerHTML = mushafPages(); renderMushafPager(); }
    else $('#verses').innerHTML = verses.map((v, i) => {
      if (v.whole) return '<article class="verse" data-index="' + i + '"><p class="reader-note">Press play to hear the whole Surah. This recording has no verse-by-verse timing.</p></article>';
      if (!v.numberInSurah) return '<article class="verse bismillah" data-index="' + i + '"><div class="verse-tools">' + (v.audioOnly === false ? '' : '<button type="button" data-act="play" aria-label="Play from the Bismillah">▶</button>') + '</div><p class="verse-arabic" dir="rtl" lang="ar">' + esc(v.arabic) + '</p>' + (readingLayout === 'translation' ? '<p class="verse-english">' + esc(v.english) + '</p>' : '') + '</article>';
      const marked = marks.some(m => m.surah === surah && m.ayah === v.numberInSurah && (m.textEdition || 'hafs') === currentTextEdition);
      return '<article class="verse" data-index="' + i + '">' +
        '<div class="verse-tools"><span class="verse-number">' + v.numberInSurah + '</span>' +
        '<button type="button" data-act="play" aria-label="Play from verse ' + v.numberInSurah + '">▶</button>' +
        '<button type="button" data-act="mark" aria-pressed="' + marked + '" aria-label="Bookmark verse ' + v.numberInSurah + '">' + (marked ? '★' : '☆') + '</button></div>' +
        '<p class="verse-arabic" dir="rtl" lang="ar">' + esc(v.arabic) + '</p>' +
        '<p class="verse-english">' + esc(v.english) + '</p></article>';
    }).join('') + nextButton;
    $('#next-surah')?.addEventListener('click', () => open(surah + 1, 1));
    if (readingLayout === 'translation' && $('#reader-view').classList.contains('tajweed')) paintTajweed();
  }

  let qmPage = 0, qmTurn = 0;
  const qmActive = () => !!$('#verses .qm-host');
  const arabicName = n => info(n)?.name || nameOf(n);
  function follow(element, block) {
    const box = element.getBoundingClientRect(), player = $('.player')?.getBoundingClientRect();
    const bottom = player && player.height && player.top > innerHeight / 3 ? player.top : innerHeight - 80;
    if (box.top < 70 || box.bottom > bottom) element.scrollIntoView({ block });
  }
  function qmMark(scroll) {
    const ayah = Number(verses[current]?.numberInSurah);
    let first = null;
    document.querySelectorAll('#verses .qm-page [data-s]').forEach(el => {
      const on = Number(el.dataset.s) === surah && Number(el.dataset.a) === ayah;
      el.classList.toggle('active', on);
      if (on) first = first || el;
    });
    if (scroll && mode === 'listen' && first) follow(first, 'center');
  }
  async function qmShow(page, scroll) {
    const host = $('#verses .qm-host'), turn = ++qmTurn;
    if (!host) return;
    qmPage = page;
    try {
      await QuranMushaf.font(page);
    } catch (e) {
      if (turn !== qmTurn) return;
      qmPage = 0;
      host.innerHTML = '<p class="qm-wait">Connect to the internet once to load this Mushaf page. <button type="button" class="secondary" data-qm-retry>Try again</button></p>';
      return;
    }
    if (turn !== qmTurn || !host.isConnected) return;
    host.innerHTML = QuranMushaf.html(page, arabicName) + '<p class="mushaf-swipe-hint">Swipe right for the next page, left for the previous page.</p>';
    QuranMushaf.fit(host);
    qmMark(scroll);
    [page + 1, page - 1].forEach(n => { if (n >= 1 && n <= 604) QuranMushaf.font(n).catch(() => {}); });
  }
  async function qmSelect(scroll) {
    try { await QuranMushaf.load(); }
    catch (e) { const host = $('#verses .qm-host'); if (host) host.innerHTML = '<p class="qm-wait">Could not open the Mushaf. <button type="button" class="secondary" data-qm-retry>Try again</button></p>'; return; }
    const page = QuranMushaf.pageOf(surah, Number(verses[current]?.numberInSurah) || 1);
    if (!page) return;
    if (page !== qmPage || !$('#verses .qm-page')) qmShow(page, scroll);
    else qmMark(scroll);
  }
  // The printed pages run through the whole Quran, so a page can hold several Surahs.
  function qmTurnPage(delta) {
    const page = qmPage + delta;
    if (!qmPage || page < 1 || page > 604) return;
    window.scrollTo(0, 0); $('.main').scrollTop = 0;
    if (QuranMushaf.has(page, surah)) {
      const ayah = QuranMushaf.firstAyah(page, surah);
      const index = ayah === 1 ? 0 : verses.findIndex(v => v.numberInSurah === ayah);
      select(Math.max(0, index), false);
      if (!wantPlay) { silence(); pendingSeek = 0; remember(0); }
    } else {
      const found = QuranMushaf.surahsOn(page), next = delta > 0 ? found[0] : found[found.length - 1];
      open(next, QuranMushaf.firstAyah(page, next), mode);
    }
  }
  // The printed page has no room for a star on each ayah, so a tapped ayah offers one.
  const qmSave = document.createElement('button');
  qmSave.type = 'button'; qmSave.id = 'qm-save'; qmSave.hidden = true;
  document.body.append(qmSave);
  function offerSave(word, number, ayah) {
    const textEdition = QuranData.textEditionForReciter(reciterId()) || 'unsupported';
    const same = m => m.surah === number && m.ayah === ayah && (m.textEdition || 'hafs') === textEdition;
    const draw = () => { qmSave.textContent = (profile().bookmarks.some(same) ? '★ Saved ' : '☆ Save ') + number + ':' + ayah; };
    qmSave.onclick = () => {
      const marks = profile().bookmarks, without = marks.filter(m => !same(m));
      save({ bookmarks: without.length === marks.length ? [{ surah: number, ayah, textEdition, reciterId: reciterId() }, ...without] : without });
      draw();
    };
    draw();
    const box = word.getBoundingClientRect();
    qmSave.hidden = false;
    const half = qmSave.offsetWidth / 2;
    qmSave.style.left = Math.min(innerWidth - half - 8, Math.max(half + 8, box.left + box.width / 2)) + 'px';
    qmSave.style.top = (box.top > 90 ? box.top - qmSave.offsetHeight - 6 : box.bottom + 6) + 'px';
  }
  const hideSave = () => { qmSave.hidden = true; };
  document.addEventListener('pointerdown', event => { if (event.target !== qmSave) hideSave(); }, true);
  document.addEventListener('viewchange', hideSave);
  addEventListener('scroll', hideSave, true);
  function qmTap(word) {
    const number = Number(word.dataset.s), ayah = Number(word.dataset.a);
    if (ayah) offerSave(word, number, ayah);
    if (number !== surah) return open(number, ayah || 1, mode);
    const index = verses.findIndex(v => v.numberInSurah === ayah);
    if (index < 0) return;
    if (wantPlay) return play(index);
    silence(); pendingSeek = 0; select(index, false); remember(0);
  }
  if (window.ResizeObserver) {
    let width = 0;
    new ResizeObserver(entries => {
      const next = Math.round(entries[0].contentRect.width);
      if (next && next !== width) { width = next; if (qmActive()) window.QuranMushaf.fit($('#verses')); }
    }).observe($('#verses'));
  }

  function select(index, scroll) {
    current = Math.max(0, Math.min(verses.length - 1, index));
    if (qmActive()) qmSelect(scroll);
    else if ($('#reader-view')?.dataset.readingLayout === 'mushaf') {
      const pageForVerse = [...document.querySelectorAll('#verses .mushaf-page')].find(page =>
        current >= Number(page.dataset.firstIndex) && current <= Number(page.dataset.lastIndex));
      if (pageForVerse) {
        mushafPageIndex = Number(pageForVerse.dataset.pageIndex);
        renderMushafPager();
      }
    }
    document.querySelectorAll('.verse').forEach((el, i) => el.classList.toggle('active', Number(el.dataset.index) === current));
    const v = verses[current];
    if (!v) return;
    khalafFollow?.(surah, Number(v.numberInSurah));
    renderPartBar();
    $('#now-arabic').textContent = info(surah)?.name || '';
    $('#now-title').textContent = nameOf(surah);
    const textEdition = QuranData.textEditionForReciter(reciterId());
    const textLabels = {hafs:'Hafs',shubah:'Shuʿbah',warsh:'Warsh',qalun:'Qalun',duri:'Al-Duri',susi:'Al-Susi',bazzi:'Al-Bazzi'};
    $('#now-detail').textContent = (v.numberInSurah ? 'Verse ' + v.numberInSurah + ' of ' + verses[verses.length - 1].numberInSurah : 'Bismillah') + ' · ' + reciterName() + (textEdition ? ' · ' + (textLabels[textEdition]||textEdition) + ' text' : ' · printed Mushaf');
    const note = $('#riwayah-text-note');
    if (note) note.textContent = textEdition
      ? 'Arabic text and waqf signs are loaded from the ' + (textLabels[textEdition]||textEdition) + ' edition. Saktah is a brief pause without breathing; its positions can vary by transmission route. Check route-specific saktah with a qualified teacher and the matching printed Mushaf.'
      : 'No verified digital text is available for this riwayah in the app. Hafs text is not substituted; use the printed Mushaf shown below.';
    $('#player-surah').textContent = nameOf(surah);
    $('#player-verse').textContent = label(v.numberInSurah);
    if (scroll && !v.audioOnly) requestAnimationFrame(() => {
      if (qmActive()) { if (current === 0) window.scrollTo(0, 0); } // the page scrolls itself
      else if (current === 0) { $('.main').scrollTop = 0; window.scrollTo(0, 0); }
      else {
        const active = document.querySelector('.verse.active');
        if (active) mode === 'read' ? active.scrollIntoView({ block: 'start' }) : follow(active, 'center');
      }
      touched = false;
    });
  }

  function remember(time = pendingSeek) {
    const v = verses[current];
    if (!v) return;
    const place = { surah, ayah: v.numberInSurah, at: Date.now(), textEdition: QuranData.textEditionForReciter(reciterId()) || 'unsupported', reciterId: reciterId() };
    if (mode === 'listen') save({ listen: { ...place, time }, last: 'listen' });
    else save({ read: place, last: 'read' });
  }

  /* ---------- audio ---------- */
  // Like the video preview: the verses are downloaded and decoded first, then played
  // back to back on one audio clock, so there is nothing to wait for between them.
  const FIRST_BATCH = 10, AHEAD_SECONDS = 90, BREATH = .25, LONG_SURAH = 50, HEAD_START = 30;
  let ctx = null, timeline = [], nextIndex = 0, filling = false, run = 0, monitor = 0;
  const buffers = new Map();
  const nativePlayback = window.Capacitor?.Plugins?.QuranPlayback;
  let nativeListenersReady = false, nativeStarted = false;
  async function prepareNativePlayback() {
    if (!nativePlayback || nativeListenersReady) return;
    nativeListenersReady = true;
    try {
      await nativePlayback.addListener('play', () => toggle());
      await nativePlayback.addListener('pause', () => pause());
      await nativePlayback.requestNotificationPermission();
    } catch (e) { console.warn('Android playback notification setup failed', e); }
  }
  function updateNativePlayback(playing, start = false) {
    if (!nativePlayback) return;
    const title = nameOf(surah) + ' · ' + label(verses[current]?.numberInSurah);
    const payload = { title, artist: reciterName(), playing };
    const action = start || !nativeStarted ? 'start' : 'update';
    nativePlayback[action](payload).then(() => { nativeStarted = true; }).catch(e => console.warn('Android media notification failed', e));
  }
  function stopNativePlayback() {
    if (!nativePlayback || !nativeStarted) return;
    nativeStarted = false;
    nativePlayback.stop().catch(e => console.warn('Could not stop Android media notification', e));
  }

  // Where the voice starts and ends inside a verse, so the silent edges can be skipped.
  function voiceBounds(buffer) {
    const data = buffer.getChannelData(0), size = Math.round(buffer.sampleRate * .02), levels = [];
    let loudest = 0;
    for (let i = 0; i < data.length; i += size) {
      let peak = 0;
      for (let j = i; j < Math.min(data.length, i + size); j++) peak = Math.max(peak, Math.abs(data[j]));
      levels.push(peak); loudest = Math.max(loudest, peak);
    }
    const quiet = Math.min(.045, loudest * .08);
    const first = levels.findIndex(v => v > quiet);
    if (first < 0) return { start: 0, end: buffer.duration };
    let last = levels.length - 1;
    while (levels[last] <= quiet) last--;
    return { start: Math.max(0, first * .02 - .02), end: Math.min(buffer.duration, (last + 1) * .02 + .12) };
  }
  /* ---------- what has been played stays on the phone ---------- */
  // Apart from downloads: the oldest played audio makes room when the chosen limit is reached.
  const HEARD = 'quran-studio-heard', HEARD_INDEX = 'quranStudioHeard';
  const heardLimit = () => { const mb = profile().heardLimit; return (mb === undefined ? 1024 : Number(mb)) * 1048576; };
  const heardList = () => { try { return JSON.parse(localStorage.getItem(HEARD_INDEX)) || {}; } catch (e) { return {}; } };
  const writeHeard = list => { try { localStorage.setItem(HEARD_INDEX, JSON.stringify(list)); } catch (e) {} };
  async function heardBlob(url) {
    try {
      const hit = await (await caches.open(HEARD)).match(url);
      if (!hit) return null;
      const list = heardList();
      if (list[url]) { list[url][1] = Date.now(); writeHeard(list); }
      return hit.blob();
    } catch (e) { return null; }
  }
  let heardQueue = Promise.resolve();
  function keepHeard(url, blob) {
    heardQueue = heardQueue.then(async () => {
      if (!heardLimit() || !blob.size || blob.size > heardLimit()) return;
      const store = await caches.open(HEARD);
      await store.put(url, new Response(blob, { headers: { 'content-type': blob.type || 'audio/mpeg' } }));
      const list = heardList(); list[url] = [blob.size, Date.now()];
      await trimHeard(store, list);
    }).catch(() => {});
    return heardQueue;
  }
  async function trimHeard(store, list) {
    let total = Object.values(list).reduce((sum, item) => sum + item[0], 0);
    for (const [url, item] of Object.entries(list).sort((a, b) => a[1][1] - b[1][1])) {
      if (total <= heardLimit()) break;
      await store.delete(url); delete list[url]; total -= item[0];
    }
    writeHeard(list);
  }
  window.QuranHeard = {
    limit: () => heardLimit() / 1048576,
    used: () => Object.values(heardList()).reduce((sum, item) => sum + item[0], 0),
    async setLimit(mb) { save({ heardLimit: mb }); await trimHeard(await caches.open(HEARD), heardList()); },
    async clear() { await caches.delete(HEARD); writeHeard({}); }
  };
  async function downloadAudio(url) {
    const response = await fetch(url, { mode: 'cors', cache: 'force-cache', signal: AbortSignal.timeout?.(60000) });
    if (!response.ok) throw new Error('No audio.');
    const blob = await response.blob();
    keepHeard(url, blob);
    return blob;
  }
  // Surahs whose single file would not load: they use the ayah files instead.
  const noSurahFile = new Set();
  // The downloaded files of the Surah being played, so a slow connection cannot interrupt it.
  const files = new Map();
  let filesKey = '';
  function audioFile(url) {
    if (!files.has(url)) {
      const promise = url.startsWith('offline:')
        ? QuranOffline.response(url).then(response => { if (!response.ok) throw new Error('No audio.'); return response.blob(); })
        : heardBlob(url).then(blob => blob || downloadAudio(url));
      promise.catch(() => files.delete(url));
      files.set(url, promise);
    }
    return files.get(url);
  }
  // A short Surah is fetched whole before it starts; a long one starts after a good head start
  // and the rest keeps coming in the background.
  async function fetchSurah(from, mine) {
    const key = filesKey, urls = [...new Set(verses.slice(from).map(v => tracks.find(t => t.numberInSurah === v.numberInSurah)?.audioUrl).filter(Boolean))];
    if (urls.every(url => url.startsWith('offline:'))) return;
    const first = urls.length > LONG_SURAH ? HEAD_START : urls.length;
    let cursor = 0, done = 0;
    await new Promise(ready => {
      const worker = async () => {
        while (cursor < urls.length && key === filesKey) {
          await audioFile(urls[cursor++]).catch(() => {});
          if (++done <= first && mine === run) status('Loading the Surah ' + Math.round(done / first * 100) + '%');
          if (done >= first || mine !== run) ready();
        }
        ready();
      };
      for (let i = 0; i < 4; i++) worker();
    });
  }
  function loadVerse(index) {
    const track = tracks.find(t => t.numberInSurah === verses[index]?.numberInSurah);
    if (!track) return Promise.reject(new Error('This reciter has no audio for this verse.'));
    const id = track.audioUrl;
    if (!buffers.has(id)) {
      const promise = (async () => {
        for (const url of [track.audioUrl, ...(track.audioSecondary || [])]) {
          try {
            const buffer = await ctx.decodeAudioData(await (await audioFile(url)).arrayBuffer());
            return { buffer, ...voiceBounds(buffer) };
          } catch (e) { console.warn('Could not load verse audio', url, e); }
        }
        buffers.delete(id);
        throw new Error('Could not load the recitation. Check your connection or try another reciter.');
      })();
      buffers.set(id, promise);
      // Decoded sound is large, so only the most recent verses stay in memory.
      for (const key of buffers.keys()) { if (buffers.size <= 40) break; buffers.delete(key); }
    }
    return buffers.get(id).then(data=>{
      if(Number.isFinite(track.segmentStartMs)&&Number.isFinite(track.segmentEndMs)){
        const start=track.segmentStartMs/1000,end=track.segmentEndMs/1000;
        if(start<0||end<=start||end>data.buffer.duration+.25)throw new Error('Invalid verse timing data for verse '+track.numberInSurah+'.');
        return {buffer:data.buffer,start,end,segment:true};
      }
      return data;
    });
  }

  function status(message) { $('#player-status').textContent = message || ''; }
  function renderSleepTimer() {
    const summary = $('#sleep-timer-summary');
    const state = $('.sleep-timer-state');
    if (!summary) return;
    $('#sleep-timer-open')?.setAttribute('aria-pressed', String(!!sleepTimer));
    if (!sleepTimer) {
      summary.textContent = '';
      state?.classList.add('hidden');
      return;
    }
    state?.classList.remove('hidden');
    summary.textContent = sleepTimer.type === 'time'
      ? 'Stops in ' + Math.ceil(Math.max(0, sleepTimer.remainingMs - (sleepTimer.interval ? Date.now() - sleepTimer.startedAt : 0)) / 60000) + ' min'
      : sleepTimer.count + ' / ' + sleepTimer.targetAyahs + ' ayahs';
  }
  function clearSleepTimer() {
    if (sleepTimer?.interval) clearInterval(sleepTimer.interval);
    sleepTimer = null;
    renderSleepTimer();
  }
  function pauseSleepTimer() {
    if (!sleepTimer || sleepTimer.type !== 'time' || !sleepTimer.interval) return;
    sleepTimer.remainingMs = Math.max(0, sleepTimer.remainingMs - (Date.now() - sleepTimer.startedAt));
    clearInterval(sleepTimer.interval);
    sleepTimer.interval = null;
    renderSleepTimer();
  }
  function runSleepTimer() {
    if (!sleepTimer || !wantPlay) return;
    if (sleepTimer.type === 'ayah') return;
    if (sleepTimer.interval) clearInterval(sleepTimer.interval);
    sleepTimer.startedAt = Date.now();
    sleepTimer.interval = setInterval(() => {
      if (!sleepTimer) return;
      const left = sleepTimer.remainingMs - (Date.now() - sleepTimer.startedAt);
      if (left <= 0) {
        clearSleepTimer();
        stop();
        status('Sleep timer finished.');
      } else renderSleepTimer();
    }, 500);
  }
  function startSleepTimer(type, amount) {
    clearSleepTimer();
    if (type === 'time') {
      sleepTimer = { type, remainingMs: amount * 60000, startedAt: 0, interval: null };
      if (wantPlay) runSleepTimer();
    } else {
      const currentAyah = Number(verses[current]?.numberInSurah) || 0;
      sleepTimer = { type, targetAyahs: amount, count: currentAyah ? 1 : 0,
        seen: new Set(currentAyah ? [surah + ':' + currentAyah] : []) };
    }
    renderSleepTimer();
    $('#sleep-timer-dialog')?.close();
    $('#repeat-menu')?.close();
    status('');
  }
  function recordSleepAyah(detail) {
    if (!sleepTimer || sleepTimer.type !== 'ayah' || !detail) return;
    const key = Number(detail.surah) + ':' + Number(detail.ayah);
    if (!detail.ayah || sleepTimer.seen.has(key)) return;
    sleepTimer.seen.add(key);
    sleepTimer.count++;
    // Stop as the next ayah begins, so the last one counted is heard in full.
    if (sleepTimer.count > sleepTimer.targetAyahs) {
      clearSleepTimer();
      stop();
      status('Ayah count reached. Recitation stopped.');
    } else renderSleepTimer();
  }
  function updatePlayButton() {
    $('#player-play').textContent = wantPlay ? '❚❚' : '▶';
    $('#player-play').setAttribute('aria-label', wantPlay ? 'Pause' : 'Play');
    document.body.classList.toggle('is-playing', wantPlay);
  }
  // Some riwayat have only one recording per Surah: it plays as it is, without verse highlighting.
  let whole = null;
  const wholeItem = () => { const item = QuranData.availableReciters.find(x => x.id === reciterId()); return item?.source === 'mp3quran-surah' ? item : null; };
  // With verse timing, a one-file Surah plays verse by verse like any other recitation.
  let timed = null;
  const wholeReciter = () => timed?.key === surah + ':' + reciterId() ? null : wholeItem();
  async function useTiming(number, token) {
    timed = null;
    if (!wholeItem()) return;
    const pack = await QuranData.studioRecitation(number, reciterId()).catch(() => null);
    if (token !== loading || !pack || pack.partial) return;
    const heard = pack.ayahs.map(t => Number(t.numberInSurah));
    const written = verses.filter(v => !v.audioOnly && Number(v.numberInSurah) > 0).map(v => Number(v.numberInSurah));
    // Verse numbering that differs from the text keeps the Surah playing as one piece.
    if (written.length && written.join() !== heard.join()) return;
    if (!written.length) verses = [...(pack.bismillah ? [{ numberInSurah: 0 }] : []), ...pack.ayahs]
      .map(t => ({ numberInSurah: Number(t.numberInSurah), arabic: '', english: '', audioOnly: true }));
    timed = { key: number + ':' + reciterId(), pack };
  }
  async function playWhole(time) {
    const url = wholeReciter().server + String(surah).padStart(3, '0') + '.mp3';
    mode = 'listen'; applyReaderSettings();
    silence();
    whole = whole || new Audio();
    if (whole.dataset.src !== url || whole.ended) {
      const mine = run, saved = await window.QuranOffline?.wholeUrl(surah, reciterId()).catch(() => null);
      if (mine !== run) return;
      whole.src = saved || url; whole.dataset.src = url; if (time) whole.currentTime = time;
    }
    whole.onplaying = () => status('Playing the whole Surah. This recording has no verse highlighting.');
    whole.ontimeupdate = () => { if (wantPlay && Date.now() - lastSaved > 2000) { lastSaved = Date.now(); remember(whole.currentTime); } };
    whole.onended = () => {
      if (activeMark()) return markDone();
      if (repeatMode === 'page') { wantPlay = false; updatePlayButton(); return; }
      if (repeatMode === 'off') finishSurah(); else { whole.currentTime = 0; whole.play(); }
    };
    clearInterval(monitor);
    monitor = setInterval(() => {
      const part = activeMark();
      if (part && wantPlay && !whole.paused && !whole.seeking && whole.currentTime >= part.end - EARLY_MS / 1000) markDone();
    }, 30);
    whole.onerror = () => { if (!wantPlay) return; wantPlay = false; updatePlayButton(); status('This Surah could not be loaded from this reciter. Check your connection or choose another.'); };
    wantPlay = true; runSleepTimer(); updatePlayButton(); status('Preparing recitation…');
    remember(time);
    try { await whole.play(); } catch (e) { if (e.name !== 'AbortError') whole.onerror(); }
  }
  // Plain streaming, for audio the gapless player cannot use: whole-Surah files with verse
  // timing (too long to decode on a phone) and servers that only allow direct playback.
  // Without internet, say what is really wrong: not saved, or saved but unreadable.
  function audioTrouble(otherwise) {
    const offline = window.QuranOffline;
    if (navigator.onLine !== false || !offline) return otherwise;
    if (offline.has(reciterId(), surah)) return 'The saved audio of this Surah by ' + reciterName() + ' could not be played. Send a screenshot of this message.';
    const count = offline.saved(reciterId());
    const others = QuranData.availableReciters.filter(r => r.id !== reciterId() && offline.has(r.id, surah)).map(r => r.name);
    return 'This Surah is not saved on this phone for ' + reciterName() + ' (' + count + ' of 114 Surahs saved).' + (others.length ? ' It is saved for ' + others.join(', ') + '.' : ' Download it while connected.');
  }
  let plainKey = '', surahFileKey = '';
  const EARLY_MS = 120;
  async function playPlain(index, time = 0) {
    silence();
    const mine = run, track = tracks.find(t => t.numberInSurah === verses[index]?.numberInSurah);
    if (!track) { wantPlay = false; updatePlayButton(); status('This reciter has no audio for this verse.'); return; }
    whole = whole || new Audio();
    const timed = Number.isFinite(track.segmentStartMs);
    const urls = [track.audioUrl, ...(track.audioSecondary || [])];
    const failed = async () => {
      if (mine !== run) return;
      // The single file of the Surah would not load: carry on with the ayah files.
      if (surahFileKey && surahFileKey === tracksKey) { noSurahFile.add(surahFileKey); surahFileKey = ''; tracksKey = ''; return play(index); }
      wantPlay = false; updatePlayButton();
      const message = audioTrouble('This reciter’s audio could not be loaded. Check your connection or choose another reciter.');
      const found = window.QuranOffline?.has(reciterId(), surah) ? await window.QuranOffline.check(surah, reciterId()) : '';
      if (mine === run) status(message + (found ? ' (Found: ' + found + (whole?.error ? ', error ' + whole.error.code : '') + ')' : ''));
    };
    const load = async n => {
      let url = urls[n];
      if (url.startsWith('offline:')) url = URL.createObjectURL(await (await QuranOffline.response(url)).blob());
      else if (whole.dataset.src !== urls[n] || whole.ended || whole.error) {
        let blob = await heardBlob(url);
        // A short Surah is fetched once and kept. A long one starts at once and is kept afterwards.
        if (!blob && heardLimit() && verses.length <= LONG_SURAH) { status('Loading the Surah…'); blob = await downloadAudio(url).catch(() => null); }
        if (blob) url = URL.createObjectURL(blob);
      }
      if (mine !== run) return;
      if (whole.dataset.src !== urls[n] || whole.ended || whole.error) { whole.src = url; whole.dataset.src = urls[n]; }
      const start = timed ? track.segmentStartMs / 1000 : 0;
      const resume = time > start && (!timed || time < track.segmentEndMs / 1000) ? time : start;
      if (timed || resume) whole.currentTime = resume;
      try { await whole.play(); }
      catch (e) {
        if (mine !== run || e.name === 'AbortError') return;
        if (e.name === 'NotAllowedError') { wantPlay = false; updatePlayButton(); status('Tap play to continue.'); return; }
        if (urls[n + 1]) return load(n + 1);
        failed();
      }
    };
    const heard = i => document.dispatchEvent(new CustomEvent('quran:ayah-played', { detail: { surah, ayah: Number(verses[i]?.numberInSurah) || 0 } }));
    const ended = () => {
      if (mine !== run) return;
      const played = urls[0];
      if (heardLimit() && !played.startsWith('offline:') && navigator.onLine !== false) heardBlob(played).then(blob => blob || downloadAudio(played)).catch(() => {});
      if (repeatMode === 'ayah') { whole.currentTime = timed ? track.segmentStartMs / 1000 : 0; whole.play(); return; }
      if (repeatMode === 'page' && (timed || index >= pageEnd())) return pagePartDone();
      if (!timed && index + 1 < verses.length) return playPlain(index + 1);
      if (repeatMode === 'surah') return playPlain(0);
      finishSurah();
    };
    // Repeating turns back just before the mark, so the next verse is never heard.
    const turnBack = (playing, now) => {
      if (!playing || whole.seeking) return false;
      const due = now >= playing.segmentEndMs - Math.min(EARLY_MS, (playing.segmentEndMs - playing.segmentStartMs) / 4);
      if (!due) return false;
      if (repeatMode === 'ayah') { whole.currentTime = playing.segmentStartMs / 1000; return true; }
      if (repeatMode === 'page' && current >= pageEnd()) { pagePartDone(); return true; }
      return false;
    };
    // The audio element reports its position only a few times a second, which is too late here.
    if (timed) monitor = setInterval(() => {
      if (mine === run && wantPlay && !whole.paused && (repeatMode === 'ayah' || repeatMode === 'page'))
        turnBack(tracks.find(t => t.numberInSurah === verses[current]?.numberInSurah), whole.currentTime * 1000);
    }, 30);
    whole.onplaying = () => status('');
    whole.onerror = failed;
    whole.onended = ended;
    whole.ontimeupdate = () => {
      if (mine !== run || !wantPlay) return;
      if (timed) {
        const now = whole.currentTime * 1000;
        const playing = tracks.find(t => t.numberInSurah === verses[current]?.numberInSurah);
        if (turnBack(playing, now)) return;
        const found = tracks.find(t => now >= t.segmentStartMs && now < t.segmentEndMs);
        const i = found ? verses.findIndex(v => v.numberInSurah === found.numberInSurah) : -1;
        if (i >= 0 && i !== current) { select(i, true); setMediaSession(); heard(i); }
      }
      if (Date.now() - lastSaved > 2000) { lastSaved = Date.now(); remember(whole.currentTime); }
    };
    mode = 'listen'; wantPlay = true; runSleepTimer(); select(index, true); updatePlayButton(); status('Preparing recitation…');
    remember(time); setMediaSession(); heard(index);
    await load(0).catch(failed);
  }
  function silence() {
    whole?.pause();
    run++; clearInterval(monitor);
    timeline.forEach(item => { try { item.source.stop(); } catch (e) {} });
    timeline = []; filling = false;
  }
  function stop() { if (!switchingPart) { pauseSleepTimer(); clearSleepTimer(); } silence(); wantPlay = false; buffers.clear(); tracksKey = ''; status(''); updatePlayButton(); stopNativePlayback(); }
  function pause() {
    if (!wantPlay) return;
    const item = playingItem();
    wantPlay = false;
    // Still loading: drop it. Already playing: freeze the clock, keeping everything loaded.
    if (item) { ctx.suspend(); if (mode === 'listen') remember(positionIn(item)); }
    else { if (whole && !whole.paused) { pendingSeek = whole.currentTime; if (mode === 'listen') remember(pendingSeek); } silence(); }
    status(''); pauseSleepTimer(); updatePlayButton(); updateNativePlayback(false);
  }
  function playingItem() {
    if (!ctx) return null;
    let found = null;
    for (const item of timeline) if (item.when <= ctx.currentTime + .05) found = item;
    return found || timeline[0] || null;
  }
  const positionIn = item => Math.min(item.end, item.offset + Math.max(0, ctx.currentTime - item.when));

  function schedule(index, data, from) {
    const offset = from && from < data.end - .2 ? Math.max(data.start, from) : data.start;
    const previous = timeline[timeline.length - 1];
    const when = Math.max(ctx.currentTime + .08, previous ? previous.until : 0);
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = data.buffer; source.connect(gain); gain.connect(ctx.destination);
    // Parts of one continuous recording run straight on. Separate verses get a short breath, in
    // which the echo dies away gently: never cut off, and never underneath the next verse.
    const voice = data.end - offset, pause = data.segment ? 0 : BREATH;
    const length = Math.max(.05, Math.min(voice + pause, data.buffer.duration - offset));
    const fade = Math.min(data.segment ? .015 : pause + .08, length / 3);
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(1, when + .015);
    gain.gain.setValueAtTime(1, when + length - fade);
    gain.gain.linearRampToValueAtTime(0, when + length);
    source.start(when,offset,length);
    const until=when+voice+pause;
    timeline.push({ index, source, when, offset, end:data.end, until, over:until });
  }
  const firstIndex = () => verses.length > 1 && verses[0].numberInSurah === 0 && !tracks.some(t => t.numberInSurah === 0) && tracks.length ? 1 : 0;
  const following = index => repeatMode === 'page' && index >= pageEnd() ? verses.length : repeatMode === 'ayah' ? index : repeatMode === 'surah' && index + 1 >= verses.length ? firstIndex() : index + 1;
  async function fill() {
    if (filling) return;
    filling = true;
    const mine = run;
    try {
      while (mine === run && (repeatMode === 'surah' || nextIndex < verses.length) && (!timeline.length || timeline[timeline.length - 1].until - ctx.currentTime < AHEAD_SECONDS) && timeline.length < 30) {
        const index = nextIndex, data = await loadVerse(index);
        if (mine !== run || index !== nextIndex) break;
        schedule(index, data);
        nextIndex = following(index);
      }
    } catch (e) {
      if (mine === run && ctx.currentTime >= (timeline[timeline.length - 1]?.until || 0)) { silence(); wantPlay = false; updatePlayButton(); status(e.message); }
    }
    if (mine === run) filling = false;
  }
  function tick() {
    if (!wantPlay || !timeline.length) return;
    const item = playingItem();
    if (item.index !== current) {
      select(item.index, true); remember(0); setMediaSession(); updateNativePlayback(true);
      if(mode==='listen')document.dispatchEvent(new CustomEvent('quran:ayah-played',{detail:{surah,ayah:Number(verses[item.index]?.numberInSurah)||0}}));
    }
    if (!wantPlay || !timeline.length) return; // the sleep timer may have just stopped it
    while (timeline.length > 1 && timeline[0] !== item && timeline[0].over < ctx.currentTime) timeline.shift();
    if (Date.now() - lastSaved > 2000) { lastSaved = Date.now(); remember(positionIn(item)); }
    const last = timeline[timeline.length - 1];
    if (repeatMode !== 'surah' && nextIndex >= verses.length && ctx.currentTime >= last.over) return repeatMode === 'page' ? pagePartDone() : finishSurah();
    status(ctx.currentTime > last.over ? 'Loading the next verses…' : '');
    fill();
  }
  // Each riwayah has its own page layout. Khalaf and Al-Kisai are numbered and paged like Hafs.
  const pageEdition = () => {
    const edition = QuranData.textEditionForReciter(reciterId());
    if (edition) return window.QuranMushaf?.supports(edition) ? edition : null;
    return QuranData.availableReciters.find(r => r.id === reciterId())?.riwayahCodes?.some(code => /khalaf|kisai/.test(code)) ? 'hafs' : null;
  };
  // Whole-Surah recordings have no verse timing, so the reader marks the page by ear.
  const canRepeatPage = () => !!wholeReciter() || !!(window.QuranMushaf?.pageParts && pageEdition());

  const MARKS_KEY = 'quranStudioPageMarks';
  let mark = null, markStart = null, markLeft = Infinity;
  const markKey = () => reciterId() + '|' + surah;
  const marksStore = () => { try { return JSON.parse(localStorage.getItem(MARKS_KEY)) || {}; } catch (e) { return {}; } };
  function saveMarks(list) {
    const all = marksStore(); all[markKey()] = list;
    try { localStorage.setItem(MARKS_KEY, JSON.stringify(all)); } catch (e) {}
  }
  const clockOf = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const activeMark = () => repeatMode === 'page' && mark?.key === markKey() ? mark : null;
  function renderPartBar() {
    const bar = $('#part-bar');
    if (!bar) return;
    const shown = repeatMode === 'page' && !!wholeReciter();
    bar.hidden = !shown;
    if (!shown) return;
    const list = marksStore()[markKey()] || [], active = activeMark();
    const page = bar.querySelector('input')?.value;
    bar.innerHTML = '<p>' + (active ? 'Repeating page ' + active.page + (pageTimes ? ' \u00b7 ' + (pageTimes - markLeft + 1) + ' of ' + pageTimes : ' until you stop')
      : markStart === null || markStart.key !== markKey() ? 'Play, then tap Start where your page begins.' : 'Started at ' + clockOf(markStart.at) + '. Tap End where it finishes.') + '</p>' +
      '<div class="part-mark"><label>Page<input type="number" min="1" max="604" value="' + (Number(page) || SURAH_PAGES[surah - 1] || 1) + '"></label>' +
      '<button type="button" class="secondary" data-part="start">Start</button><button type="button" class="secondary" data-part="end">End</button></div>' +
      list.map((m, i) => '<span class="part-saved"><button type="button" class="secondary" data-part-play="' + i + '" aria-pressed="' + (!!active && active.start === m.start) + '">Page ' + m.page + ' \u00b7 ' + clockOf(m.start) + '\u2013' + clockOf(m.end) + '</button><button type="button" class="secondary" data-part-delete="' + i + '" aria-label="Delete page ' + m.page + '">\u2715</button></span>').join('');
  }
  const partNote = text => { $('#part-bar p').textContent = text; };
  async function playMark(saved) {
    mark = { ...saved, key: markKey() }; markLeft = pageTimes || Infinity; markStart = null;
    showRepeatMenu(false);
    if (!wantPlay) await play(0, saved.start);
    if (whole) whole.currentTime = saved.start;
    renderPartBar();
  }
  // Sends a marked page back to its start, or finishes after the chosen number of times.
  function markDone() {
    if (--markLeft <= 0) {
      pause(); setRepeat('off'); status('Page repeat finished.');
      return;
    }
    whole.currentTime = mark.start;
    if (whole.paused) whole.play();
    renderPartBar();
  }
  const part = () => pageRun?.parts[pageRun.at];
  const indexOfAyah = ayah => verses.findIndex(v => Number(v.numberInSurah) === ayah);
  const pageEnd = () => { const i = part()?.surah === surah ? indexOfAyah(part().to) : -1; return i < 0 ? verses.length - 1 : i; };
  function pageNote() {
    if (repeatMode !== 'page' || !pageRun) return;
    $('#repeat-state').textContent = 'Repeating page ' + pageRun.page + (pageTimes ? ' · ' + (pageTimes - pageRun.left + 1) + ' of ' + pageTimes : ' until you stop');
  }
  // Makes sure the page being repeated is the one that holds this verse.
  async function findPage(index) {
    const ayah = Math.max(1, Number(verses[index]?.numberInSurah) || 1);
    let at = pageRun ? pageRun.parts.findIndex(x => x.surah === surah && ayah >= x.from && ayah <= x.to) : -1;
    if (at < 0) {
      const found = await QuranMushaf.pageParts(surah, ayah, pageEdition()).catch(() => null);
      if (!found) { status('Page repeat is not ready. Check your connection and try again.'); return false; }
      pageRun = { ...found, left: pageTimes || Infinity };
      at = found.parts.findIndex(x => x.surah === surah);
    }
    pageRun.at = at;
    pageNote();
    return true;
  }
  // Opens the Surah of this part of the page and plays or shows its first verse there.
  async function startPart(playing) {
    const { surah: number, from } = part();
    if (number !== surah) {
      switchingPart = true;
      try { await open(number, from, 'listen', document.body.dataset.view !== 'reader'); }
      finally { switchingPart = false; }
      if (surah !== number) return;
    }
    // From the first verse of a Surah, its Bismillah comes too.
    const index = from === 1 ? (tracksKey === surah + ':' + reciterId() ? firstIndex() : 0) : indexOfAyah(from);
    if (index < 0) return;
    pendingSeek = 0;
    if (playing) return play(index);
    silence(); select(index, true); remember(0);
  }
  function pagePartDone() {
    silence();
    if (!pageRun) return;
    if (++pageRun.at >= pageRun.parts.length) {
      pageRun.at = 0;
      if (--pageRun.left <= 0) {
        wantPlay = false; updatePlayButton(); stopNativePlayback(); setRepeat('off'); status('Page repeat finished.');
        return;
      }
    }
    pageNote();
    return startPart(true);
  }
  async function neighbour(by) {
    const held = (await QuranData.surahsForReciter(reciterId())).map(s => Number(s.number));
    return by > 0 ? held.find(n => n > surah) : held.reverse().find(n => n < surah);
  }
  async function finishSurah() {
    silence();
    if (sleepTimer?.type === 'ayah' && sleepTimer.count >= sleepTimer.targetAyahs) { clearSleepTimer(); stop(); status('Ayah count reached. Recitation stopped.'); return; }
    if (surah >= 114 || profile().autoNext === false) { wantPlay = false; updatePlayButton(); stopNativePlayback(); return; }
    // A partial recording goes on to the next Surah it actually holds.
    const next = wholeItem() ? await neighbour(1) : surah + 1;
    if (!next) { wantPlay = false; updatePlayButton(); stopNativePlayback(); return; }
    await open(next, 1, 'listen', document.body.dataset.view !== 'reader');
    if (surah === next) play(0);
    else { wantPlay = false; updatePlayButton(); stopNativePlayback(); }
  }

  async function play(index, time = 0) {
    if (!verses.length) return;
    window.AyahPlayer?.stop();
    if (wholeReciter()) return playWhole(time);
    mode = 'listen'; applyReaderSettings();
    if (repeatMode === 'page' && !await findPage(index)) setRepeat('off');
    await prepareNativePlayback();
    silence();
    // Must happen during the tap, or phones keep the sound blocked.
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume();
    wantPlay = true; runSleepTimer(); select(index, true);
    updatePlayButton(); status('Preparing recitation…');
    const mine = run, key = surah + ':' + reciterId();
    try {
      if (tracksKey !== key) {
        // A downloaded Surah plays from the phone, with everything the online player does.
        const result = (timed?.key === key ? timed.pack : await window.QuranOffline?.recitation(surah, reciterId()).catch(() => null))
          || (!noSurahFile.has(key) && await QuranData.surahFile(surah, reciterId()))
          || await QuranData.recitation(surah, reciterId());
        if (mine !== run) return;
        surahFileKey = result.surahFile ? key : '';
        const expected = verses.filter(v => Number(v.numberInSurah) > 0).map(v => Number(v.numberInSurah));
        const actual = (result.ayahs || []).map(v => Number(v.numberInSurah));
        if (expected.length !== actual.length || expected.some((number, index) => number !== actual[index])) {
          throw new Error('This audio uses different ayah numbering or incomplete coverage from the selected riwayah text. Playback is stopped to prevent incorrect text and audio alignment.');
        }
        if (verses[0]?.numberInSurah === 0) {
          verses[0].audioOnly = !!result.bismillah;
          if (!result.bismillah && current === 0 && verses.length > 1) current = 1;
          renderVerses(); select(current, true);
        }
        tracks = result.bismillah ? [result.bismillah, ...result.ayahs] : result.ayahs; tracksKey = key; buffers.clear();
      }
      if (plainKey === reciterId() || tracks.some(t => Number.isFinite(t.segmentStartMs))) return playPlain(current, time);
      if (filesKey !== key) { files.clear(); filesKey = key; }
      if (repeatMode !== 'ayah' && repeatMode !== 'page') await fetchSurah(current, mine);
      if (mine !== run) return;
      const batch = [];
      for (let i = current; batch.length < FIRST_BATCH && i < verses.length; i++) { batch.push(i); if (repeatMode === 'ayah' || repeatMode === 'page' && i >= pageEnd()) break; }
      let done = 0, cursor = 0;
      const worker = async () => {
        while (cursor < batch.length && mine === run) {
          await loadVerse(batch[cursor++]);
          if (mine === run) status('Preparing recitation ' + Math.round(++done / batch.length * 100) + '%');
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
      if (mine !== run) return;
      for (const i of batch) {
        const data = await loadVerse(i);
        if (mine !== run) return;
        schedule(i, data, i === batch[0] ? time : 0);
      }
      nextIndex = following(batch[batch.length - 1]);
    } catch (e) {
      if (mine !== run) return;
      // The audio is known but could not be processed: stream it directly instead.
      if (tracksKey === key) { plainKey = reciterId(); return playPlain(current, time); }
      silence(); wantPlay = false; updatePlayButton();
      status(audioTrouble(e.message || 'Could not load the recitation. Check your internet connection.'));
      return;
    }
    status(''); pendingSeek = 0;
    remember(time);
    setMediaSession();
    updateNativePlayback(true, true);
    monitor = setInterval(tick, 150);
    if(mode==='listen')document.dispatchEvent(new CustomEvent('quran:ayah-played',{detail:{surah,ayah:Number(verses[index]?.numberInSurah)||0}}));
  }
  // Drop what is queued after the current verse, for example when repeat is switched.
  function requeue() {
    const item = playingItem();
    if (!item) return;
    timeline.filter(t => t.when > item.when).forEach(t => { try { t.source.stop(); } catch (e) {} });
    timeline = timeline.filter(t => t.when <= item.when);
    run++; filling = false;
    nextIndex = following(item.index);
    if (wantPlay) fill();
  }
  function setMediaSession() {
    if (!verses[current]) return;
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: nameOf(surah) + ' · ' + label(verses[current].numberInSurah), artist: reciterName(), album: 'Quran Studio' });
      const set = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch (e) {} };
      set('play', toggle); set('pause', pause); set('nexttrack', () => step(1)); set('previoustrack', () => step(-1));
    }
  }
  function toggle() {
    if (wantPlay) return pause();
    mode = 'listen'; applyReaderSettings();
    const item = playingItem();
    if (item && tracksKey === surah + ':' + reciterId() && item.index === current) {
      wantPlay = true; ctx.resume(); runSleepTimer(); updatePlayButton(); updateNativePlayback(true); clearInterval(monitor); monitor = setInterval(tick, 150);
    } else play(current, pendingSeek);
  }
  function step(by) {
    // Without verse timing the arrows move between Surahs.
    if (wholeReciter()) {
      const resume = wantPlay;
      neighbour(by).then(next => next && open(next, 1, 'listen').then(() => { if (resume && surah === next) play(0); }));
      return;
    }
    const next = current + by;
    if (next < 0 || next >= verses.length) return;
    if (wantPlay) play(next);
    else { silence(); pendingSeek = 0; select(next, true); remember(0); }
  }

  // Start a downloaded Surah from the Offline Quran list.
  window.QuranReader = {
    async playDownloaded(number, reciter) {
      // Must happen during the tap, or phones keep the sound blocked.
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      ctx.resume();
      save({ reciter });
      fillReciters();
      await open(number, 1, 'listen');
      if (surah === Number(number)) await play(0);
    }
  };

  /* ---------- reader settings ---------- */
  function applyReaderSettings() {
    const p = profile(), view = $('#reader-view');
    const textEdition = QuranData.textEditionForReciter(reciterId()) || 'unsupported';
    document.body.dataset.textEdition = textEdition;
    view.style.setProperty('--quran-riwayah-font', '"Quran ' + textEdition + '", Amiri, serif');
    view.dataset.mode = mode;
    const readingLayout = p.readingLayout === 'mushaf' || (!p.readingLayout && p.translation === false) ? 'mushaf' : 'translation';
    view.dataset.readingLayout = readingLayout;
    view.dataset.translation = readingLayout === 'translation' ? 'on' : 'off';
    document.querySelectorAll('[data-reading-layout]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.readingLayout === readingLayout)));
    view.dataset.verses = mode === 'listen' && p.showVerses === false ? 'off' : 'on';
    view.style.setProperty('--reading-size', (p.textSize || 30) + 'px');
    $('#toggle-verses').checked = p.showVerses !== false;
    document.body.dataset.readerMode = mode;
    if (document.body.dataset.view === 'reader') highlightNav();
  }
  function highlightNav() {
    const view = document.body.dataset.view;
    const nav = view === 'reader' ? (mode === 'listen' ? 'listen' : 'quran') : ['settings', 'quranvideo', 'azkarstudio', 'editor', 'media'].includes(view) ? 'studio' : view;
    document.querySelectorAll('.nav').forEach(n => n.classList.toggle('active', n.dataset.view === nav));
    document.querySelectorAll('button[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  }

  // Follow the reading position while the person scrolls.
  let scrollTimer, touched = false;
  ['touchstart', 'wheel', 'keydown', 'mousedown'].forEach(t => window.addEventListener(t, () => { touched = true; }, { passive: true }));
  document.addEventListener('scroll', () => {
    if (!touched || mode !== 'read' || document.body.dataset.view !== 'reader') return;
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      const line = $('.reader-bar').getBoundingClientRect().bottom + 20;
      const items = [...document.querySelectorAll('.verse')];
      const index = items.findIndex(el => el.getBoundingClientRect().bottom > line + 40);
      if (index >= 0 && mode === 'read' && document.body.dataset.view === 'reader') { select(index, false); remember(); }
    }, 250);
  }, { capture: true, passive: true });

  /* ---------- surah list, home, profile ---------- */
  // Search text in English or Arabic, ignoring vowel marks, spelling forms and punctuation.
  const searchable = v => String(v || '').normalize('NFKD').toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, '').replace(/ٱ/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[^a-z0-9\u0621-\u064A]/g, '');
  const surahMatches = (s, q) => !q || String(s.number) === q || searchable(s.englishName + ' ' + s.englishNameTranslation).includes(q) || searchable(s.name).includes(q);

  async function renderList() {
    const host = $('#surah-list');
    if (!surahList.length) host.innerHTML = '<p class="reader-note">Loading Surahs…</p>';
    try { await surahs(); } catch (e) {
      host.innerHTML = '<p class="reader-note">Could not load the Surah list. Check your internet connection and open Quran again.</p>'; return;
    }
    const q = searchable($('#surah-search').value);
    host.innerHTML = surahList.filter(s => surahMatches(s, q))
      .map(s => '<button type="button" class="surah-item" data-surah="' + s.number + '"><span class="verse-number">' + s.number + '</span><span class="surah-item-name"><b>' + esc(s.englishName) +
        '</b><small>' + esc(s.englishNameTranslation) + (s.numberOfAyahs ? ' · ' + s.numberOfAyahs + ' verses' : '') + '</small></span><span class="surah-item-arabic" dir="rtl">' + esc(s.name) + '</span></button>').join('') ||
      '<p class="reader-note">No Surah matches that search.</p>';
  }

  function studioSession() {
    try { return JSON.parse(localStorage.getItem('quranStudioSession') || 'null'); } catch (e) { return null; }
  }
  // How far through the Surah the person stopped.
  function progress(place) {
    const total = place && info(place.surah)?.numberOfAyahs;
    return total ? '<span class="continue-progress" aria-hidden="true"><u style="width:' + Math.min(100, Math.round(100 * place.ayah / total)) + '%"></u></span>' : '';
  }
  function continueCards(onHome) {
    const p = profile(), studio = studioSession(), cards = [];
    if (p.read && !onHome) cards.push({ go: 'read', icon: 'quran', title: 'Continue reading', text: nameOf(p.read.surah) + ' · ' + label(p.read.ayah), at: p.read.at });
    if (p.listen && !onHome) cards.push({ go: 'listen', icon: 'listen', title: 'Continue listening', text: nameOf(p.listen.surah) + ' · ' + label(p.listen.ayah), at: p.listen.at });
    if (studio) cards.push({ go: 'studio', icon: 'studio', title: 'Continue your video', text: nameOf(studio.surah) + ' · from verse ' + studio.start + (Number(studio.end) ? ' to ' + studio.end : ''), at: studio.at });
    return cards.sort((a, b) => b.at - a.at).map(c => '<button type="button" class="continue-card" data-continue="' + c.go + '"><svg><use href="#i-' + c.icon + '"/></svg><span><b>' + c.title + '</b><small>' + esc(c.text) + '</small></span><i>→</i>' + progress(c.go === 'studio' ? null : p[c.go]) + '</button>').join('');
  }
  function renderCards() {
    const cards = continueCards(), { read, listen } = profile();
    // Home has one card for both: reading always, listening once there is a place to return to.
    $('#home-continue').innerHTML = '<div class="empty-continue"><b>' + (read ? esc(nameOf(read.surah)) + ' · ' + label(read.ayah) : 'Begin with Al-Fatihah') + '</b><button type="button" class="secondary" ' + (read ? 'data-continue="read"' : 'data-surah="1"') + '>Continue reading</button>' +
      (listen ? '<button type="button" class="secondary home-listen" data-continue="listen" aria-label="Continue listening: ' + esc(nameOf(listen.surah) + ' · ' + label(listen.ayah)) + '">▶ Continue listening</button>' : '') + '</div>';
    // A video left unfinished waits at the top of Studio, and the Home tile names it.
    const video = studioSession();
    $('#studio-continue').innerHTML = continueCards(true);
    $('#profile-studio-note').textContent = video ? 'Continue ' + nameOf(video.surah) + ' · ' + video.start + (Number(video.end) ? '–' + video.end : '') : 'Make a video';
    $('#profile-continue').innerHTML = cards || '<p class="reader-note">Nothing yet.</p>';
  }
  function renderProfile() {
    const p = profile();
    if (document.activeElement !== $('#profile-name')) $('#profile-name').value = p.name || '';
    $('#profile-photo').innerHTML = p.photo ? '<img src="' + esc(p.photo) + '" alt="">' : '<svg><use href="#i-profile"/></svg>';
    $('#home-greeting').textContent = p.name ? 'Assalamu alaikum, ' + p.name : 'Assalamu alaikum';
    $('#bookmark-list').innerHTML = p.bookmarks.map(m => '<button type="button" class="continue-card" data-surah="' + m.surah + '" data-ayah="' + m.ayah + '" data-text-edition="' + esc(m.textEdition || 'hafs') + '" data-reciter-id="' + esc(m.reciterId || '') + '"><span class="verse-number">★</span><span><b>' + esc(nameOf(m.surah)) + '</b><small>Verse ' + m.ayah + ' · ' + esc(m.textEdition || 'hafs') + '</small></span><i>→</i></button>').join('') ||
      '<p class="reader-note">Tap ☆ beside a verse to keep it here.</p>';
  }
  async function refresh() {
    renderProfile(); renderCards();
    try { await surahs(); renderProfile(); renderCards(); } catch (e) {}
  }

  let listenSelectedReciter = '';
  const renderListenReciters = () => window.QuranReciters.render();
  async function renderListenSurahs(reciter) {
    const item = QuranData.availableReciters.find(r => r.id === String(reciter));
    if (!item) return renderListenReciters();
    listenSelectedReciter = item.id;
    save({ reciter: item.id });
    $('#listen-reciter-grid').classList.add('hidden');
    $('#listen-reciter-search').classList.add('hidden');
    if ($('#rc-tools')) $('#rc-tools').hidden = true;
    window.QuranReciters.page(item.id);
    $('#listen-surah-panel').classList.remove('hidden');
    const about = window.QuranReciters.describe(item);
    $('#listen-selected-name').textContent = about.name;
    let kind = $('#listen-selected-recitation');
    if (!kind) { kind = Object.assign(document.createElement('p'), { id: 'listen-selected-recitation', className: 'rc-recitation' }); $('#listen-selected-name').after(kind); }
    kind.textContent = about.recitation;
    const host = $('#listen-surah-list');
    host.innerHTML = '<p class="reader-note">Checking available Surahs…</p>';
    try {
      const list = await QuranData.surahsForReciter(item.id);
      const offline = await window.QuranOffline?.downloaded(item.id).catch(() => null) || new Set();
      if (listenSelectedReciter !== item.id) return;
      $('#listen-availability-note').textContent = list.length + ' Surah' + (list.length === 1 ? '' : 's') + ' available for this recitation.';
      const render = () => {
        const q = searchable($('#listen-surah-search').value);
        host.innerHTML = list.filter(s => surahMatches(s, q))
          .map(s => '<div class="rc-surah"><button type="button" class="surah-item" data-listen-surah="' + s.number + '" data-listen-edition="' + esc(item.id) + '"><span class="verse-number">' + s.number + '</span><span class="surah-item-name"><b>' + esc(s.englishName) + '</b><small>' + esc(s.englishNameTranslation) + (s.numberOfAyahs ? ' · ' + s.numberOfAyahs + ' verses' : '') + (offline.has(Number(s.number)) ? ' · ✓ Offline' : '') + '</small></span><span class="surah-item-arabic" dir="rtl">' + esc(s.name) + '</span></button><button type="button" class="rc-download" data-rc-download="' + s.number + '"></button></div>').join('') ||
          '<p class="reader-note">No available Surahs match your search.</p>';
        host.querySelectorAll('[data-rc-download]').forEach(window.QuranReciters.mark);
      };
      $('#listen-surah-search').value = '';
      $('#listen-surah-search').oninput = render;
      render();
    } catch (error) {
      host.innerHTML = '<p class="reader-note">Could not check this reciter’s available Surahs. Please check your connection and try again.</p>';
    }
  }
  function go(view) {
    if (view === 'listen') {
      if (wantPlay) pause();
      show('listen'); renderListenReciters();
    } else if (view === 'listen-surahs' || (view === 'quran' && mode === 'listen' && surah)) {
      show('listen'); renderListenSurahs(reciterId());
    } else show(view);
  }
  function resume(kind) {
    if (kind === 'studio') return show('quranvideo');
    const place = profile()[kind];
    if (kind === 'read') pause();
    if (kind === 'listen' && wantPlay && surah === place.surah) return show('reader');
    open(place.surah, place.ayah, kind === 'listen' ? 'listen' : 'read');
  }

  /* ---------- app settings ---------- */
  function renderSettings() {
    const p = profile();
    $('#app-reciter').innerHTML = $('#listen-reciter').innerHTML;
    $('#app-reciter').value = reciterId();
    $('#app-textsize').value = p.textSize || 30;
    $('#app-textsize-out').textContent = $('#app-textsize').value;
    $('#app-translation').checked = p.readingLayout ? p.readingLayout === 'translation' : p.translation !== false;
    $('#app-verses').checked = p.showVerses !== false;
    $('#app-autonext').checked = p.autoNext !== false;
    $('#app-awake').checked = !!p.keepAwake;
  }
  function changed(changes, message) {
    save(changes); applyReaderSettings(); highlightNav(); renderSettings();
    $('#app-settings-status').textContent = '✓ ' + message + ' saved';
  }
  $('#app-reciter').addEventListener('change', e => {
    stop(); $('#listen-reciter').value = e.target.value; changed({ reciter: e.target.value }, 'Reciter');
  });
  $('#app-textsize').addEventListener('input', e => changed({ textSize: Number(e.target.value) }, 'Text size'));
  $('#app-translation').addEventListener('change', e => changed({ translation: e.target.checked, readingLayout: e.target.checked ? 'translation' : 'mushaf' }, 'Reading layout'));
  $('#app-verses').addEventListener('change', e => changed({ showVerses: e.target.checked }, 'Show verses'));
  // The screen stays on while the Quran is open, if asked for in Settings.
  let screenLock = null;
  async function holdScreen() {
    const wanted = !!profile().keepAwake && document.body.dataset.view === 'reader' && document.visibilityState === 'visible';
    try {
      if (wanted && !screenLock) { screenLock = await navigator.wakeLock?.request('screen'); screenLock?.addEventListener('release', () => { screenLock = null; }); }
      else if (!wanted && screenLock) { const lock = screenLock; screenLock = null; await lock.release(); }
    } catch (e) {}
  }
  document.addEventListener('viewchange', () => setTimeout(holdScreen));
  document.addEventListener('visibilitychange', holdScreen);
  $('#app-awake').addEventListener('change', e => { save({ keepAwake: e.target.checked }); $('#app-settings-status').textContent = 'Saved.'; });
  $('#app-autonext').addEventListener('change', e => changed({ autoNext: e.target.checked }, 'Next Surah'));
  $('#clear-history').onclick = async () => {
    if (!await QuranAsk('Forget where you stopped reading and listening?', '', 'Forget')) return;
    stop(); try { localStorage.removeItem('quranStudioSession'); } catch (e) {}
    changed({ read: null, listen: null }, 'History cleared,');
  };
  $('#clear-bookmarks').onclick = async () => {
    if (!await QuranAsk('Remove all your bookmarks?', '', 'Remove')) return;
    changed({ bookmarks: [] }, 'Bookmarks removed,');
    if (surah) renderVerses();
  };

  /* ---------- events ---------- */
  document.addEventListener('click', event => {
    const reciterCard = event.target.closest('[data-listen-reciter]');
    if (reciterCard) return renderListenSurahs(reciterCard.dataset.listenReciter);
    const listenSurah = event.target.closest('[data-listen-surah]');
    if (listenSurah) {
      const selected = listenSurah.dataset.listenEdition;
      save({ reciter: selected });
      listenSelectedReciter = selected;
      return open(Number(listenSurah.dataset.listenSurah), 1, 'listen');
    }
    const word = event.target.closest('.qm-page [data-s]');
    if (word) return qmTap(word);
    if (event.target.closest('[data-qm-retry]')) return qmSelect(true);
    const pageControl = event.target.closest('[data-mushaf-page]');
    if (pageControl) return changeMushafPage(Number(pageControl.dataset.mushafPage));
    const t = event.target.closest('[data-go],[data-continue],[data-surah],[data-act],button[data-mode]');
    if (!t) return;
    if (t.dataset.go) return go(t.dataset.go);
    if (t.dataset.continue) return resume(t.dataset.continue);
    if (t.dataset.surah) {
      return open(t.dataset.surah, Number(t.dataset.ayah) || 0, t.dataset.ayah ? 'read' : (mode === 'listen' && wantPlay ? 'listen' : 'read'));
    }
    if (t.dataset.mode) {
      if (t.dataset.mode === 'read') pause();
      mode = t.dataset.mode; applyReaderSettings(); select(current, true); remember(mode === 'listen' ? 0 : undefined); return;
    }
    const index = Number(t.closest('.verse').dataset.index);
    if (t.dataset.act === 'play') return play(verses[index].numberInSurah === 1 && verses[0].numberInSurah === 0 && verses[0].audioOnly !== false ? 0 : index);
    const ayah = verses[index].numberInSurah, marks = profile().bookmarks;
    const textEdition = QuranData.textEditionForReciter(reciterId()) || 'unsupported';
    const without = marks.filter(m => !(m.surah === surah && m.ayah === ayah && (m.textEdition || 'hafs') === textEdition));
    const added = without.length === marks.length;
    save({ bookmarks: added ? [{ surah, ayah, textEdition, reciterId: reciterId() }, ...without] : without });
    t.textContent = added ? '★' : '☆'; t.setAttribute('aria-pressed', String(added));
  });
  const mushafTouchHost = $('#verses');
  let mushafTouchStart = null;
  mushafTouchHost.addEventListener('touchstart', event => {
    if ($('#reader-view')?.dataset.readingLayout !== 'mushaf' || event.touches.length !== 1) return;
    const touch = event.touches[0];
    mushafTouchStart = { x: touch.clientX, y: touch.clientY };
  }, { passive: true });
  mushafTouchHost.addEventListener('touchend', event => {
    if (!mushafTouchStart || $('#reader-view')?.dataset.readingLayout !== 'mushaf') { mushafTouchStart = null; return; }
    const touch = event.changedTouches[0], dx = touch.clientX - mushafTouchStart.x, dy = touch.clientY - mushafTouchStart.y;
    mushafTouchStart = null;
    // Only a clearly sideways swipe turns the page, so scrolling down a long page never does.
    if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    changeMushafPage(dx > 0 ? 1 : -1); // Like a printed Mushaf: swipe right for the next page.
  }, { passive: true });

  /* ---------- riwayah beside the Quran search ---------- */
  // The text follows the reciter, so choosing a riwayah moves to a reciter of it, remembering the one left behind.
  const READING = [['hafs', 'Hafs'], ['tajweed', 'Hafs \u00b7 colour Tajweed'], ['warsh', 'Warsh'], ['qalun', 'Qalun'], ['shubah', 'Shu\u2019bah'], ['duri', 'Al-Duri (Abu Amr)'], ['susi', 'Al-Susi'], ['bazzi', 'Al-Bazzi'], ['khalaf', 'Khalaf']];
  const LAST_KEY = 'quranStudioRiwayahReciter';
  const readingOf = id => QuranData.textEditionForReciter(id) ||
    (QuranData.availableReciters.find(r => r.id === id)?.riwayahCodes?.includes('khalaf_an_hamzah') ? 'khalaf' : '');
  function showReading() {
    const label = $('#reading-riwayah-name'), select = $('#reading-riwayah');
    let value = readingOf(reciterId());
    if (value === 'hafs' && window.QuranMushaf?.colourOn()) value = 'tajweed';
    select.value = value;
    label.textContent = value === 'tajweed' ? 'Tajweed' : (READING.find(r => r[0] === value)?.[1].split(' (')[0] || 'Riwayah');
  }
  function chooseReading(value) {
    const riwayah = value === 'tajweed' ? 'hafs' : value, current = reciterId(), was = readingOf(current);
    let last = {};
    try { last = JSON.parse(localStorage.getItem(LAST_KEY)) || {}; } catch (e) {}
    if (was) last[was] = current;
    let next = was === riwayah ? current : last[riwayah];
    if (!next || readingOf(next) !== riwayah) {
      const choices = QuranData.availableReciters.filter(r => readingOf(r.id) === riwayah);
      next = (choices.find(r => r.source !== 'mp3quran-surah') || choices[0])?.id;
    }
    if (!next) { showReading(); return status('No reciter for this riwayah is available right now.'); }
    try { localStorage.setItem(LAST_KEY, JSON.stringify(last)); } catch (e) {}
    if (riwayah === 'hafs') window.QuranMushaf?.setColour(value === 'tajweed');
    save({ reciter: next });
    if (next !== current) stop();
    else if (document.body.dataset.view === 'reader') redraw();
    showReading();
  }
  function redraw() { renderVerses(); select(current, false); }
  window.QuranTajweed = {
    available: () => readingOf(reciterId()) === 'hafs' && !!window.QuranMushaf,
    on: () => !!window.QuranMushaf?.colourOn(),
    set(on) { QuranMushaf.setColour(on); showReading(); redraw(); }
  };
  // In the translation layout the Arabic of each verse is swapped for the colour lettering as it
  // comes into view. The plain text stays if the colour font cannot be loaded.
  let tajweedWatch = null;
  function paintTajweed() {
    tajweedWatch?.disconnect();
    const paint = async block => {
      const v = verses[Number(block.dataset.index)], line = block.querySelector('p.verse-arabic'), number = surah;
      if (!v || !line) return;
      const bismillah = !v.numberInSurah;
      let words;
      try { words = await QuranMushaf.loadTajweed(bismillah ? 1 : number, bismillah ? 1 : v.numberInSurah); }
      catch (e) { return status('Colour Tajweed could not be loaded. Connect to the internet and try again.'); }
      if (!line.isConnected) return;
      line.classList.add('tajweed-text');
      line.innerHTML = (bismillah ? words.filter(w => !w.end) : words).map(w => '<span style="font-family:' + w.family + '">' + w.text + '</span>').join(' ');
    };
    const blocks = document.querySelectorAll('#verses article.verse');
    if (!('IntersectionObserver' in window)) return blocks.forEach(paint);
    tajweedWatch = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      tajweedWatch.unobserve(entry.target); paint(entry.target);
    }), { rootMargin: '600px' });
    blocks.forEach(block => tajweedWatch.observe(block));
  }
  const searchRow = document.createElement('div');
  searchRow.className = 'reading-tools';
  searchRow.innerHTML = '<label class="rc-riwayah"><span id="reading-riwayah-name" aria-hidden="true">Riwayah</span><select id="reading-riwayah" aria-label="Riwayah to read">' +
    READING.map(([id, name]) => '<option value="' + id + '">' + name + '</option>').join('') + '</select></label>';
  $('#surah-search').before(searchRow);
  searchRow.prepend($('#surah-search'));
  $('#reading-riwayah').onchange = event => chooseReading(event.target.value);
  document.addEventListener('viewchange', showReading);
  showReading();

  $('#surah-search').addEventListener('input', renderList);
  $('#surah-jump').addEventListener('change', e => open(e.target.value, 1));
  document.querySelectorAll('[data-reading-layout]').forEach(button => button.addEventListener('click', () => {
    const readingLayout = button.dataset.readingLayout === 'mushaf' ? 'mushaf' : 'translation';
    save({ readingLayout });
    applyReaderSettings();
    if (loadedTextEdition.startsWith('unsupported:')) renderVerses();
    else renderVerses();
    select(current, false);
  }));
  $('#toggle-verses').addEventListener('change', e => { save({ showVerses: e.target.checked }); applyReaderSettings(); if (e.target.checked) select(current, true); });
  const resize = by => { save({ textSize: Math.max(22, Math.min(56, (profile().textSize || 30) + by)) }); applyReaderSettings(); };
  $('#text-smaller').onclick = () => resize(-3);
  $('#text-larger').onclick = () => resize(3);
  $('#player-play').onclick = toggle;
  const sleepTimerDialog = $('#sleep-timer-dialog');
  const sleepTimerTrigger = $('#sleep-timer-open');
  function closeSleepTimerPanel() {
    if (sleepTimerDialog?.open) sleepTimerDialog.close();
  }
  sleepTimerTrigger.onclick = () => {
    if (sleepTimerDialog.open) closeSleepTimerPanel();
    else {
      $('#sleep-timer-error').textContent = '';
      sleepTimerDialog.showModal();
      sleepTimerTrigger.setAttribute('aria-expanded', 'true');
    }
  };
  sleepTimerDialog.addEventListener('click', event => {
    if (event.target === sleepTimerDialog) closeSleepTimerPanel();
  });
  $('#sleep-timer-off').onclick = () => { clearSleepTimer(); $('#sleep-timer-dialog').close(); status('Sleep timer turned off.'); };
  document.querySelectorAll('[data-sleep-minutes]').forEach(button => button.addEventListener('click', () => startSleepTimer('time', Number(button.dataset.sleepMinutes))));
  $('#sleep-timer-start-time').onclick = () => {
    const minutes = Number($('#sleep-timer-custom-minutes').value);
    if (!Number.isFinite(minutes) || minutes <= 0) { $('#sleep-timer-error').textContent = 'Enter a time greater than zero.'; return; }
    startSleepTimer('time', minutes);
  };
  $('#sleep-timer-start-ayahs').onclick = () => {
    const count = Number($('#sleep-timer-custom-ayahs').value);
    if (!Number.isSafeInteger(count) || count <= 0) { $('#sleep-timer-error').textContent = 'Enter a whole ayah count greater than zero.'; return; }
    startSleepTimer('ayah', count);
  };
  sleepTimerDialog.addEventListener('close', () => {
    sleepTimerTrigger.setAttribute('aria-expanded', 'false');
    $('#sleep-timer-error').textContent = '';
  });
  document.addEventListener('quran:ayah-played', event => recordSleepAyah(event.detail));
  $('#player-prev').onclick = () => step(-1);
  $('#player-next').onclick = () => step(1);
  const REPEAT = { off: ['🔁', 'Repeat off', ''], ayah: ['🔂', 'Repeating this ayah', 'Repeating this ayah'], surah: ['🔁', 'Repeating this Surah', 'Repeating this Surah'], page: ['🔁', 'Repeating this page', 'Repeating this page'] };
  function showRepeatMenu(open) {
    const menu = $('#repeat-menu');
    if (open && !menu.open) menu.showModal();
    if (!open && menu.open) menu.close();
    $('[data-repeat="page"]').hidden = !canRepeatPage();
    $('#repeat-times').hidden = !open || repeatMode !== 'page';
    renderPartBar();
    $('#player-repeat').setAttribute('aria-expanded', String(open));
  }
  function setRepeat(choice, quiet) {
    if (!REPEAT[choice]) return;
    const changed = choice !== repeatMode, button = $('#player-repeat'), [icon, name, note] = REPEAT[choice];
    repeatMode = choice;
    button.innerHTML = '<svg class="ui-icon" aria-hidden="true"><use href="#i-' + (choice === 'ayah' ? 'repeat-one' : 'repeat') + '"/></svg>'; button.setAttribute('aria-label', name); button.setAttribute('aria-pressed', String(choice !== 'off'));
    $('#repeat-state').textContent = note;
    document.querySelectorAll('[data-repeat]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.repeat === choice)));
    $('#repeat-times').hidden = true;
    if (choice !== 'page') { pageRun = null; mark = null; markStart = null; }
    renderPartBar();
    if (!changed || quiet) return;
    // Repeating a Surah starts again from its first ayah.
    if (choice === 'surah') { if (wantPlay) play(firstIndex()); else { silence(); pendingSeek = 0; select(firstIndex(), true); remember(0); } return; }
    requeue();
  }
  // Page repeat starts again from the top of the page being read.
  async function repeatPage(times) {
    pageTimes = times; pageRun = null;
    const playing = wantPlay;
    setRepeat('page');
    showRepeatMenu(false);
    if (wholeReciter()) { mark = null; markStart = null; renderPartBar(); showRepeatMenu(true); return; }
    if (await findPage(current)) { pageRun.at = 0; pageNote(); await startPart(playing); }
    else setRepeat('off');
  }
  $('#player-repeat').onclick = () => showRepeatMenu(true);
  // The repeat chosen in Settings applies from the start.
  function defaultRepeat(choice) { setRepeat(choice === 'ayah' || choice === 'surah' ? choice : 'off', true); if (wantPlay) requeue(); }
  defaultRepeat(profile().defaultRepeat);
  window.QuranSettings = {
    repeat: () => profile().defaultRepeat || 'off',
    setRepeat(choice) { save({ defaultRepeat: choice }); defaultRepeat(choice); },
    riwayat: () => READING.filter(r => r[0] !== 'tajweed'),
    riwayah: () => readingOf(reciterId()),
    setRiwayah(value) { chooseReading(value === 'hafs' && window.QuranMushaf?.colourOn() ? 'tajweed' : value); renderSettings(); }
  };
  $('#part-bar').addEventListener('click', event => {
    const list = marksStore()[markKey()] || [];
    const saved = event.target.closest('[data-part-play]'), removed = event.target.closest('[data-part-delete]');
    if (saved) return playMark(list[Number(saved.dataset.partPlay)]);
    if (removed) {
      const [gone] = list.splice(Number(removed.dataset.partDelete), 1);
      if (mark?.start === gone.start) mark = null;
      saveMarks(list); return renderPartBar();
    }
    const which = event.target.closest('[data-part]')?.dataset.part;
    if (!which) return;
    if (!whole || !Number.isFinite(whole.currentTime) || !wantPlay) return partNote('Press play first, then tap Start.');
    if (which === 'start') { mark = null; markStart = { key: markKey(), at: whole.currentTime }; return renderPartBar(); }
    if (markStart?.key !== markKey() || whole.currentTime - markStart.at < 2) return partNote('Tap Start at the beginning of the page first.');
    const made = { page: Math.min(604, Math.max(1, Number($('#part-bar input').value) || 1)), start: markStart.at, end: whole.currentTime };
    list.push(made); saveMarks(list);
    playMark(made);
  });
  $('#repeat-menu').addEventListener('close', () => $('#player-repeat').setAttribute('aria-expanded', 'false'));
  $('#repeat-menu').addEventListener('click', event => {
    if (event.target === $('#repeat-menu')) return showRepeatMenu(false);
    const times = event.target.closest('[data-times]');
    if (times) return repeatPage(Number(times.dataset.times));
    const button = event.target.closest('[data-repeat]');
    if (!button) return;
    if (button.dataset.repeat === 'page') { $('#repeat-times').hidden = false; return; }
    setRepeat(button.dataset.repeat); showRepeatMenu(false);
  });
  document.addEventListener('quran:inline-play', () => { if (wantPlay) pause(); });
  document.addEventListener('quran:repeat-mode', event => setRepeat(event.detail?.mode));
  $('#listen-reciter').addEventListener('change', async e => {
    const selected = e.target.value, playing = wantPlay;
    save({ reciter: selected });
    if (repeatMode === 'page' && !canRepeatPage()) setRepeat('off');
    mark = null; markStart = null; renderPartBar();
    silence(); buffers.clear(); tracksKey = ''; pendingSeek = 0;
    try {
      const available = await QuranData.surahsForReciter(selected);
      if (!available.some(item => Number(item.number) === surah)) {
        listenSelectedReciter = selected;
        show('listen'); renderListenSurahs(selected);
        return;
      }
    } catch (error) { status('Could not verify this reciter’s Surah coverage.'); }
    const targetAyah = verses[current]?.numberInSurah || 1;
    await open(surah, targetAyah, mode);
    if (playing && verses.length) play(current);
  });
  $('#profile-name').addEventListener('input', e => { save({ name: e.target.value.trim().slice(0, 40) }); renderProfile(); });
  $('#profile-file').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement('canvas'), side = Math.min(img.width, img.height);
      c.width = c.height = 160;
      c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 160, 160);
      URL.revokeObjectURL(url); save({ photo: c.toDataURL('image/jpeg', .85) }); renderProfile();
    };
    img.src = url;
  });
  document.addEventListener('listen', () => go('listen'));
  document.addEventListener('viewchange', e => {
    const view = e.detail;
    if (view !== 'reader' && mode !== 'listen') pause();
    if (view === 'appsettings') renderSettings();
    highlightNav();
    if (view === 'home' || view === 'profile' || view === 'studio') refresh();
    if (view === 'quran') renderList();
    if (view !== 'reader') { $('.main').scrollTop = 0; window.scrollTo(0, 0); }
  });
  // Studio sounds and the reader should never play on top of each other.
  $('#studio-view').addEventListener('click', e => { if (e.target.closest('#play-preview,#play-recitation,#auto-create')) pause(); }, true);
  window.addEventListener('pagehide', () => { const item = playingItem(); if (mode === 'listen' && item) remember(positionIn(item)); });

  fillReciters();
  QuranData.loadReciters().then(() => {
    fillReciters();
    if (document.body.dataset.view === 'listen' && !$('#listen-reciter-grid').classList.contains('hidden')) renderListenReciters();
  });
  $('#listen-back-reciters')?.addEventListener('click', renderListenReciters);
  $('#listen-reciter-search')?.addEventListener('input', renderListenReciters);
  show('home');
})();
