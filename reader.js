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
    try { localStorage.setItem(KEY, JSON.stringify({ ...profile(), ...changes })); } catch (e) { console.warn('Could not save profile', e); }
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

  /* ---------- reader state ---------- */
  let surah = 0, verses = [], mode = 'read', current = 0, loading = 0;
  // Two players take turns: while one recites, the other already holds the next verse.
  let audio = new Audio(), spare = new Audio();
  const players = [audio, spare];
  players.forEach(p => { p.preload = 'auto'; });
  let clip = null, prepared = null, prepareRun = 0, monitor = 0;
  const clips = new Map();
  let tracks = [], tracksKey = '', sources = [], wantPlay = false, repeat = false, lastSaved = 0, pendingSeek = 0;

  const reciterId = () => profile().reciter || readStudioReciter() || 'abu-bakr-shatri';
  function readStudioReciter() {
    try { return JSON.parse(localStorage.getItem('quranStudioPreferences') || '{}').reciter || ''; } catch (e) { return ''; }
  }
  const reciterName = () => QuranData.availableReciters.find(r => r.id === reciterId())?.name || 'Reciter';

  function fillReciters() {
    const select = $('#listen-reciter');
    select.innerHTML = QuranData.availableReciters.map(r => '<option value="' + esc(r.id) + '">' + esc(r.name) + '</option>').join('');
    if (!QuranData.availableReciters.some(r => r.id === reciterId()) && select.options.length) save({ reciter: select.options[0].value });
    select.value = reciterId();
  }

  async function open(number, ayah, newMode) {
    mode = newMode || mode;
    number = Number(number) || 1;
    show('reader');
    applyReaderSettings();
    const token = ++loading;
    if (number !== surah) {
      stop();
      surah = 0; verses = [];
      $('#verses').innerHTML = '<p class="reader-note">Loading verses…</p>';
      try {
        await surahs();
        const list = await cached('surah-' + number, () => QuranData.verses(number));
        if (token !== loading) return;
        surah = number; verses = list;
      } catch (e) {
        if (token !== loading) return;
        $('#verses').innerHTML = '<p class="reader-note">Could not load this Surah. Check your internet connection. <button class="secondary" id="retry-surah">Try again</button></p>';
        $('#retry-surah').onclick = () => open(number, ayah);
        return;
      }
      renderVerses();
    }
    const saved = profile()[mode === 'listen' ? 'listen' : 'read'];
    const target = ayah || (saved && saved.surah === surah ? saved.ayah : 1);
    select(Math.max(0, verses.findIndex(v => v.numberInSurah === target)), true);
    pendingSeek = mode === 'listen' && profile().listen?.surah === surah && profile().listen?.ayah === verses[current]?.numberInSurah ? profile().listen.time || 0 : 0;
    remember();
  }

  function renderVerses() {
    const marks = profile().bookmarks;
    $('#surah-jump').innerHTML = surahList.map(s => '<option value="' + s.number + '">' + s.number + '. ' + esc(s.englishName) + '</option>').join('');
    $('#surah-jump').value = surah;
    $('#verses').innerHTML = verses.map((v, i) => {
      const marked = marks.some(m => m.surah === surah && m.ayah === v.numberInSurah);
      return '<article class="verse" data-index="' + i + '"><div class="verse-tools"><span class="verse-number">' + v.numberInSurah + '</span>' +
        '<button type="button" data-act="play" aria-label="Play from verse ' + v.numberInSurah + '">▶</button>' +
        '<button type="button" data-act="mark" aria-pressed="' + marked + '" aria-label="Bookmark verse ' + v.numberInSurah + '">' + (marked ? '★' : '☆') + '</button></div>' +
        '<p class="verse-arabic" dir="rtl" lang="ar">' + esc(v.arabic) + '</p><p class="verse-english">' + esc(v.english) + '</p></article>';
    }).join('') + (surah < 114 ? '<button type="button" class="secondary next-surah" id="next-surah">Next Surah →</button>' : '');
    $('#next-surah')?.addEventListener('click', () => open(surah + 1, 1));
  }

  function select(index, scroll) {
    current = Math.max(0, Math.min(verses.length - 1, index));
    document.querySelectorAll('.verse').forEach((el, i) => el.classList.toggle('active', i === current));
    const v = verses[current];
    if (!v) return;
    $('#now-arabic').textContent = info(surah)?.name || '';
    $('#now-title').textContent = nameOf(surah);
    $('#now-detail').textContent = 'Verse ' + v.numberInSurah + ' of ' + verses.length + ' · ' + reciterName();
    $('#player-title').textContent = nameOf(surah) + ' · Verse ' + v.numberInSurah;
    if (scroll) requestAnimationFrame(() => {
      if (current === 0) { $('.main').scrollTop = 0; window.scrollTo(0, 0); }
      else document.querySelector('.verse.active')?.scrollIntoView({ block: mode === 'read' ? 'start' : 'center' });
      touched = false;
    });
  }

  function remember(time = pendingSeek) {
    const v = verses[current];
    if (!v) return;
    const place = { surah, ayah: v.numberInSurah, at: Date.now() };
    if (mode === 'listen') save({ listen: { ...place, time }, last: 'listen' });
    else save({ read: place, last: 'read' });
  }

  /* ---------- audio ---------- */
  // Where the voice starts and ends inside a file, so the silent edges can be skipped.
  async function voiceBounds(buffer) {
    const Context = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const decoded = await new Context(1, 1, 44100).decodeAudioData(buffer);
    const data = decoded.getChannelData(0), rate = decoded.sampleRate, size = Math.round(rate * .02);
    const levels = [];
    for (let i = 0; i < data.length; i += size) {
      let peak = 0;
      for (let j = i; j < Math.min(data.length, i + size); j++) peak = Math.max(peak, Math.abs(data[j]));
      levels.push(peak);
    }
    const quiet = Math.min(.045, Math.max(...levels) * .08);
    const first = levels.findIndex(v => v > quiet);
    if (first < 0) return { start: 0, end: null };
    let last = levels.length - 1;
    while (levels[last] <= quiet) last--;
    // Leave a small margin so no letter is ever clipped.
    return { start: Math.max(0, first * .02 - .02), end: Math.min(decoded.duration, (last + 1) * .02) };
  }
  function loadClip(track) {
    const id = track.audioUrl;
    if (clips.has(id)) return clips.get(id).promise;
    const entry = {};
    entry.promise = (async () => {
      for (const url of [track.audioUrl, ...(track.audioSecondary || [])]) {
        try {
          const response = await fetch(url, { signal: AbortSignal.timeout?.(20000) });
          if (!response.ok) continue;
          const blob = await response.blob();
          let bounds = { start: 0, end: null };
          try { bounds = await voiceBounds(await blob.arrayBuffer()); } catch (e) {}
          return entry.value = { src: URL.createObjectURL(blob), ...bounds };
        } catch (e) {}
      }
      clips.delete(id);
      return null;
    })();
    clips.set(id, entry);
    // Keep only the verses around the current one in memory.
    for (const [key, old] of clips) {
      if (clips.size <= 8) break;
      if (old.value && players.some(p => p.src === old.value.src)) continue;
      if (old.value) URL.revokeObjectURL(old.value.src);
      clips.delete(key);
    }
    return entry.promise;
  }
  function forgetNext() { prepareRun++; prepared = null; spare.pause(); spare.removeAttribute('src'); }
  async function prepareNext() {
    forgetNext();
    const run = prepareRun, index = repeat ? current : current + 1;
    if (index >= verses.length) return prepareNextSurah();
    const track = tracks.find(t => t.numberInSurah === verses[index]?.numberInSurah);
    if (!track) return;
    const ready = await loadClip(track);
    if (run !== prepareRun || !ready) return;
    spare.src = ready.src;
    spare.addEventListener('loadedmetadata', () => { if (run === prepareRun && ready.start) spare.currentTime = ready.start; }, { once: true });
    spare.load();
    prepared = { index, clip: ready, run };
    // Have the verse after that downloading too, for slow connections.
    const later = tracks.find(t => t.numberInSurah === verses[index + 1]?.numberInSurah);
    if (later && !repeat) loadClip(later);
  }
  async function prepareNextSurah() {
    if (surah >= 114) return;
    const number = surah + 1;
    try {
      await cached('surah-' + number, () => QuranData.verses(number));
      const next = await QuranData.recitation(number, reciterId());
      if (next.ayahs[0]) await loadClip(next.ayahs[0]);
    } catch (e) {}
  }
  // Switch to the waiting player the moment the voice finishes.
  function handOver() {
    if (!wantPlay || !prepared || prepared.index >= verses.length || spare.readyState < 2) return false;
    const { index, clip: ready } = prepared, old = audio;
    audio = spare; spare = old; clip = ready; prepared = null; prepareRun++;
    sources = [];
    audio.play().catch(() => { if (wantPlay) play(index); });
    select(index, true);
    remember(0);
    setMediaSession();
    // Let the echo of the last verse fade out before reusing its player.
    const run = prepareRun;
    setTimeout(() => { if (wantPlay && run === prepareRun) prepareNext(); }, 800);
    return true;
  }
  function watch() {
    clearInterval(monitor);
    monitor = setInterval(() => {
      if (!wantPlay || audio.paused) return;
      // A player needs about a tenth of a second to start, so call the next one that early.
      if (clip?.end && audio.currentTime >= clip.end - .1) handOver();
    }, 25);
  }
  function status(message) { $('#player-status').textContent = message || ''; }
  function updatePlayButton() {
    const playing = !audio.paused || wantPlay;
    $('#player-play').textContent = playing ? '❚❚' : '▶';
    $('#player-play').setAttribute('aria-label', playing ? 'Pause' : 'Play');
    document.body.classList.toggle('is-playing', playing);
  }
  function stop() { wantPlay = false; audio.pause(); audio.removeAttribute('src'); forgetNext(); clearInterval(monitor); tracksKey = ''; status(''); updatePlayButton(); }
  function pause() { wantPlay = false; audio.pause(); spare.pause(); clearInterval(monitor); if (verses.length && mode === 'listen') remember(audio.currentTime || pendingSeek); updatePlayButton(); }

  async function play(index, time = 0) {
    if (!verses.length) return;
    mode = 'listen'; applyReaderSettings();
    wantPlay = true; select(index, true); updatePlayButton(); status('Loading audio…');
    const key = surah + ':' + reciterId(), token = loading;
    try {
      if (tracksKey !== key) {
        const result = await QuranData.recitation(surah, reciterId());
        if (token !== loading || key !== surah + ':' + reciterId() || !wantPlay) return;
        tracks = result.ayahs; tracksKey = key;
      }
    } catch (e) { wantPlay = false; updatePlayButton(); status('Could not load the recitation. Check your internet connection.'); return; }
    const track = tracks.find(t => t.numberInSurah === verses[current].numberInSurah);
    if (!track) { wantPlay = false; updatePlayButton(); status('This reciter has no audio for this verse.'); return; }
    const ready = clips.get(track.audioUrl)?.value;
    sources = ready ? [ready.src, track.audioUrl] : [track.audioUrl, ...(track.audioSecondary || [])];
    clip = ready || null;
    pendingSeek = time || ready?.start || 0;
    forgetNext();
    startSource();
    watch();
    // Measure this verse (if new) and get the next one waiting.
    loadClip(track).then(value => { if (value && verses[index] && tracksKey === key && current === index) clip = value; });
    prepareNext();
    remember(time);
    setMediaSession();
  }
  function startSource() {
    audio.src = sources.shift();
    const seek = pendingSeek;
    if (seek) audio.addEventListener('loadedmetadata', () => { if (seek < audio.duration) audio.currentTime = seek; }, { once: true });
    audio.play().catch(e => {
      if (e.name === 'NotAllowedError') { wantPlay = false; status('Tap play to start.'); updatePlayButton(); }
    });
  }
  players.forEach(player => {
    const on = (type, handler) => player.addEventListener(type, event => { if (player === audio) handler(event); });
    on('playing', () => { status(''); pendingSeek = 0; updatePlayButton(); });
    on('pause', () => { if (!audio.ended) updatePlayButton(); });
    on('error', () => {
      if (!wantPlay || !audio.getAttribute('src')) return;
      if (sources.length) return startSource();
      wantPlay = false; updatePlayButton(); status('Could not load this verse’s audio. Check your connection or try another reciter.');
    });
    on('timeupdate', () => {
      if (audio.currentTime > 0 && Date.now() - lastSaved > 2000) { lastSaved = Date.now(); remember(audio.currentTime); }
    });
    on('ended', async () => {
      if (!wantPlay) return updatePlayButton();
      if (handOver()) return;
      if (repeat) return play(current);
      if (current < verses.length - 1) return play(current + 1);
      if (surah < 114) {
        const onReader = document.body.dataset.view === 'reader', from = document.body.dataset.view;
        await open(surah + 1, 1, 'listen');
        if (!onReader) show(from);
        return play(0);
      }
      wantPlay = false; updatePlayButton();
    });
  });
  function setMediaSession() {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: nameOf(surah) + ' · Verse ' + verses[current].numberInSurah, artist: reciterName(), album: 'Quran Studio' });
    const set = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch (e) {} };
    set('play', toggle); set('pause', pause); set('nexttrack', () => step(1)); set('previoustrack', () => step(-1));
  }
  function toggle() {
    if (wantPlay) return pause();
    if (audio.getAttribute('src') && tracksKey === surah + ':' + reciterId() && !audio.ended && !audio.error) {
      wantPlay = true; updatePlayButton(); watch(); if (!prepared) prepareNext(); audio.play().catch(() => { wantPlay = false; updatePlayButton(); });
    } else play(current, pendingSeek);
  }
  function step(by) {
    const next = current + by;
    if (next < 0 || next >= verses.length) return;
    if (wantPlay) play(next);
    else { audio.removeAttribute('src'); forgetNext(); pendingSeek = 0; select(next, true); remember(0); }
  }

  /* ---------- reader settings ---------- */
  function applyReaderSettings() {
    const p = profile(), view = $('#reader-view');
    view.dataset.mode = mode;
    view.dataset.translation = p.translation === false ? 'off' : 'on';
    view.dataset.verses = mode === 'listen' && p.showVerses === false ? 'off' : 'on';
    view.style.setProperty('--reading-size', (p.textSize || 30) + 'px');
    $('#toggle-translation').checked = p.translation !== false;
    $('#toggle-verses').checked = p.showVerses !== false;
    document.body.dataset.readerMode = mode;
    if (document.body.dataset.view === 'reader') highlightNav();
  }
  function highlightNav() {
    const view = document.body.dataset.view;
    const nav = view === 'reader' ? (mode === 'listen' ? 'listen' : 'quran') : view;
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
  async function renderList() {
    const host = $('#surah-list');
    if (!surahList.length) host.innerHTML = '<p class="reader-note">Loading Surahs…</p>';
    try { await surahs(); } catch (e) {
      host.innerHTML = '<p class="reader-note">Could not load the Surah list. Check your internet connection and open Quran again.</p>'; return;
    }
    const plain = v => String(v).toLowerCase().replace(/[^a-z0-9]/g, '');
    const q = plain($('#surah-search').value);
    host.innerHTML = surahList.filter(s => !q || plain(s.number + s.englishName + s.englishNameTranslation).includes(q) || String(s.number) === q)
      .map(s => '<button type="button" class="surah-item" data-surah="' + s.number + '"><span class="verse-number">' + s.number + '</span><span class="surah-item-name"><b>' + esc(s.englishName) +
        '</b><small>' + esc(s.englishNameTranslation) + (s.numberOfAyahs ? ' · ' + s.numberOfAyahs + ' verses' : '') + '</small></span><span class="surah-item-arabic" dir="rtl">' + esc(s.name) + '</span></button>').join('') ||
      '<p class="reader-note">No Surah matches that search.</p>';
  }

  function studioSession() {
    try { return JSON.parse(localStorage.getItem('quranStudioSession') || 'null'); } catch (e) { return null; }
  }
  function continueCards() {
    const p = profile(), studio = studioSession(), cards = [];
    if (p.read) cards.push({ go: 'read', icon: 'quran', title: 'Continue reading', text: nameOf(p.read.surah) + ' · Verse ' + p.read.ayah, at: p.read.at });
    if (p.listen) cards.push({ go: 'listen', icon: 'listen', title: 'Continue listening', text: nameOf(p.listen.surah) + ' · Verse ' + p.listen.ayah, at: p.listen.at });
    if (studio) cards.push({ go: 'studio', icon: 'studio', title: 'Continue your video', text: nameOf(studio.surah) + ' · from verse ' + studio.start + (Number(studio.end) ? ' to ' + studio.end : ''), at: studio.at });
    return cards.sort((a, b) => b.at - a.at).map(c => '<button type="button" class="continue-card" data-continue="' + c.go + '"><svg><use href="#i-' + c.icon + '"/></svg><span><b>' + c.title + '</b><small>' + esc(c.text) + '</small></span><i>→</i></button>').join('');
  }
  function renderCards() {
    const cards = continueCards();
    $('#home-continue').innerHTML = cards || '<p class="reader-note">Start reading or listening, and your place will be kept here.</p>';
    $('#profile-continue').innerHTML = cards || '<p class="reader-note">Nothing yet.</p>';
  }
  function renderProfile() {
    const p = profile();
    if (document.activeElement !== $('#profile-name')) $('#profile-name').value = p.name || '';
    $('#profile-photo').innerHTML = p.photo ? '<img src="' + esc(p.photo) + '" alt="">' : '<svg><use href="#i-profile"/></svg>';
    $('#home-greeting').textContent = p.name ? 'Assalamu alaikum, ' + p.name : 'Assalamu alaikum';
    $('#bookmark-list').innerHTML = p.bookmarks.map(m => '<button type="button" class="continue-card" data-surah="' + m.surah + '" data-ayah="' + m.ayah + '"><span class="verse-number">★</span><span><b>' + esc(nameOf(m.surah)) + '</b><small>Verse ' + m.ayah + '</small></span><i>→</i></button>').join('') ||
      '<p class="reader-note">Tap ☆ beside a verse to keep it here.</p>';
  }
  async function refresh() {
    renderProfile(); renderCards();
    try { await surahs(); renderProfile(); renderCards(); } catch (e) {}
  }

  function go(view) {
    if (view === 'listen') {
      const last = profile().listen;
      if (mode === 'listen' && surah) { show('reader'); applyReaderSettings(); select(current, true); }
      else open(last?.surah || surah || 1, last?.ayah, 'listen');
    } else show(view);
  }
  function resume(kind) {
    if (kind === 'studio') return show('studio');
    const place = profile()[kind];
    if (kind === 'read') pause();
    if (kind === 'listen' && wantPlay && surah === place.surah) return go('listen');
    open(place.surah, place.ayah, kind === 'listen' ? 'listen' : 'read');
  }

  /* ---------- events ---------- */
  document.addEventListener('click', event => {
    const t = event.target.closest('[data-go],[data-continue],[data-surah],[data-act],button[data-mode]');
    if (!t) return;
    if (t.dataset.go) return go(t.dataset.go);
    if (t.dataset.continue) return resume(t.dataset.continue);
    if (t.dataset.surah) return open(t.dataset.surah, Number(t.dataset.ayah) || 0, t.dataset.ayah ? 'read' : (mode === 'listen' && wantPlay ? 'listen' : 'read'));
    if (t.dataset.mode) {
      if (t.dataset.mode === 'read') pause();
      mode = t.dataset.mode; applyReaderSettings(); select(current, true); remember(mode === 'listen' ? 0 : undefined); return;
    }
    const index = Number(t.closest('.verse').dataset.index);
    if (t.dataset.act === 'play') return play(index);
    const ayah = verses[index].numberInSurah, marks = profile().bookmarks;
    const without = marks.filter(m => !(m.surah === surah && m.ayah === ayah));
    const added = without.length === marks.length;
    save({ bookmarks: added ? [{ surah, ayah }, ...without] : without });
    t.textContent = added ? '★' : '☆'; t.setAttribute('aria-pressed', String(added));
  });
  $('#surah-search').addEventListener('input', renderList);
  $('#surah-jump').addEventListener('change', e => open(e.target.value, 1));
  $('#toggle-translation').addEventListener('change', e => { save({ translation: e.target.checked }); applyReaderSettings(); });
  $('#toggle-verses').addEventListener('change', e => { save({ showVerses: e.target.checked }); applyReaderSettings(); if (e.target.checked) select(current, true); });
  const resize = by => { save({ textSize: Math.max(22, Math.min(56, (profile().textSize || 30) + by)) }); applyReaderSettings(); };
  $('#text-smaller').onclick = () => resize(-3);
  $('#text-larger').onclick = () => resize(3);
  $('#player-play').onclick = toggle;
  $('#player-prev').onclick = () => step(-1);
  $('#player-next').onclick = () => step(1);
  $('#player-repeat').onclick = e => { repeat = !repeat; e.currentTarget.setAttribute('aria-pressed', String(repeat)); if (wantPlay) prepareNext(); };
  $('#listen-reciter').addEventListener('change', e => {
    const playing = wantPlay;
    save({ reciter: e.target.value });
    audio.pause(); audio.removeAttribute('src'); forgetNext(); tracksKey = ''; pendingSeek = 0;
    select(current, false);
    if (playing) play(current);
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
    if (['studio', 'settings', 'projects', 'reciters'].includes(view)) pause();
    highlightNav();
    if (view === 'home' || view === 'profile') refresh();
    if (view === 'quran') renderList();
    if (view !== 'reader') { $('.main').scrollTop = 0; window.scrollTo(0, 0); }
  });
  // Studio sounds and the reader should never play on top of each other.
  $('#studio-view').addEventListener('click', e => { if (e.target.closest('#play-preview,#play-recitation,#auto-create')) pause(); }, true);
  window.addEventListener('pagehide', () => { if (mode === 'listen' && wantPlay) remember(audio.currentTime); });

  fillReciters();
  QuranData.loadReciters().then(fillReciters);
  show('home');
})();
