/* Explore, Daily Ayah, Juz and Saved tabs, Tasbih counter and the reading streak. */
(() => {
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (e) { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} };
  const go = name => document.querySelector('.nav[data-view=' + name + ']')?.click();
  const openView = name => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.go = name; b.hidden = true;
    document.body.append(b); b.click(); b.remove();
  };

  /* ---------- reading streak ---------- */
  const DAYS = 'quranStudioDays';
  const dayKey = date => date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
  const daysAgo = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
  function streak() {
    const days = new Set(read(DAYS, []));
    // Today not read yet: yesterday's run is still alive.
    let n = days.has(dayKey(daysAgo(0))) ? 0 : 1, count = 0;
    while (days.has(dayKey(daysAgo(n)))) { count++; n++; }
    return count;
  }
  function renderStreak() {
    const host = $('#home-streak');
    if (!host) return;
    const days = new Set(read(DAYS, [])), count = streak(), today = days.has(dayKey(daysAgo(0)));
    const week = [6, 5, 4, 3, 2, 1, 0].map(n => {
      const d = daysAgo(n), done = days.has(dayKey(d));
      return '<li class="' + (done ? 'done' : '') + '" aria-label="' + d.toLocaleDateString('en', { weekday: 'long' }) + (done ? ': read' : ': not read') + '"><i></i>' + d.toLocaleDateString('en', { weekday: 'narrow' }) + '</li>';
    }).join('');
    host.innerHTML = '<div><b>🔥 ' + count + '-day streak</b><small>' + (today ? 'You read today.' : count ? 'Read today to keep it going.' : 'Open a Surah to start.') + '</small></div><ul>' + week + '</ul>';
  }
  document.addEventListener('quranread', () => {
    const days = read(DAYS, []), today = dayKey(new Date());
    if (days.includes(today)) return;
    write(DAYS, [...days, today].slice(-400));
    renderStreak();
  });

  /* ---------- Daily Ayah ---------- */
  // Hand-picked verses, by Hafs numbering. The text itself is loaded from the same source as the reader.
  const DAILY = [[94, 6], [2, 152], [2, 186], [13, 28], [65, 3], [39, 53], [3, 139], [2, 286], [14, 7], [29, 69], [93, 5], [40, 60], [3, 159], [8, 46], [16, 97], [20, 114], [25, 74], [49, 13], [57, 4], [50, 16], [3, 8], [2, 45], [11, 88], [17, 80], [21, 87], [28, 24], [3, 173], [12, 87], [64, 11], [73, 8], [33, 41]];
  let ayah = null, daily = null, player = null, playing = false, asked = 0;
  const hafsReciter = () => {
    const chosen = window.QuranReader?.reciter() || 'abu-bakr-shatri';
    return QuranData.textEditionForReciter(chosen) === 'hafs' ? chosen : 'abu-bakr-shatri';
  };
  function stopAyah() {
    asked++; playing = false;
    if (player) { player.pause(); player = null; }
    const b = $('#daily-play');
    if (b) { b.textContent = '▶ Play'; b.disabled = false; }
  }
  function paintDaily() {
    const host = $('#home-daily');
    if (!host || !daily) return;
    if (!ayah) {
      host.innerHTML = '<span class="eyebrow">DAILY AYAH</span><p class="hint">Could not load today’s verse. Check your connection.</p><button type="button" class="secondary" id="daily-retry">Try again</button>';
      return;
    }
    const saved = window.QuranReader?.isMarked(daily[0], daily[1], 'hafs');
    host.innerHTML = '<span class="eyebrow">DAILY AYAH</span><p class="daily-arabic" dir="rtl" lang="ar">' + esc(ayah.arabic) + '</p><p class="daily-english">' + esc(ayah.english) + '</p>' +
      '<small>' + esc(ayah.name) + ' ' + daily[0] + ':' + daily[1] + '</small><div class="daily-actions"><button type="button" class="primary" id="daily-play">▶ Play</button>' +
      '<button type="button" class="secondary" id="daily-mark" aria-pressed="' + !!saved + '">' + (saved ? '★ Saved' : '☆ Save') + '</button>' +
      '<button type="button" class="secondary" data-surah="' + daily[0] + '" data-ayah="' + daily[1] + '">Read</button></div><small id="daily-status" role="status"></small>';
  }
  async function renderDaily() {
    const today = Math.floor(daysAgo(0).getTime() / 86400000), pick = DAILY[today % DAILY.length];
    if (ayah && daily === pick) return paintDaily();
    daily = pick; ayah = null; stopAyah();
    const host = $('#home-daily');
    if (host) host.innerHTML = '<span class="eyebrow">DAILY AYAH</span><p class="hint">Loading today’s verse…</p>';
    try {
      const [verses, list] = await Promise.all([QuranData.verses(pick[0], 'abu-bakr-shatri'), QuranData.surahs()]);
      const verse = verses.find(v => Number(v.numberInSurah) === pick[1]);
      if (!verse) throw new Error('missing verse');
      // Verse 1 may still carry the Bismillah; the card shows the verse alone.
      ayah = { arabic: verse.arabic, english: verse.english, name: list.find(s => Number(s.number) === pick[0])?.englishName || 'Surah ' + pick[0] };
    } catch (e) { console.warn('Daily Ayah', e); }
    if (daily === pick) paintDaily();
  }
  async function playAyah() {
    if (playing) return stopAyah();
    stopAyah();
    window.QuranReader?.pause();
    const mine = ++asked, button = $('#daily-play'), note = $('#daily-status');
    // Created during the tap, so phones allow the sound.
    const audio = player = new Audio();
    playing = true; button.textContent = '■ Stop'; note.textContent = 'Loading…';
    try {
      const result = await QuranData.recitation(daily[0], hafsReciter());
      const track = result.ayahs.find(t => Number(t.numberInSurah) === daily[1]);
      if (!track) throw new Error('No audio for this verse.');
      if (mine !== asked) return;
      const start = Number.isFinite(track.segmentStartMs) ? track.segmentStartMs / 1000 : 0;
      const end = Number.isFinite(track.segmentEndMs) ? track.segmentEndMs / 1000 : Infinity;
      audio.src = track.audioUrl + (end < Infinity ? '#t=' + start + ',' + end : '');
      audio.addEventListener('timeupdate', () => { if (audio === player && audio.currentTime >= end) stopAyah(); });
      audio.addEventListener('ended', () => { if (audio === player) stopAyah(); });
      await audio.play();
      if (mine === asked) note.textContent = '';
    } catch (e) {
      if (mine !== asked) return;
      stopAyah(); note.textContent = 'Could not play the audio. Check your connection.';
    }
  }

  /* ---------- Surah, Juz and Saved tabs ---------- */
  // Where each of the 30 Juz begins (Hafs numbering).
  const JUZ = [[1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148], [5, 82], [6, 111], [7, 88], [8, 41], [9, 93], [11, 6], [12, 53], [15, 1], [17, 1], [18, 75], [21, 1], [23, 1], [25, 21], [27, 56], [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1]];
  let tab = 'surah';
  async function renderJuz() {
    const host = $('#juz-list');
    let list = [];
    try { list = await QuranData.surahs(); } catch (e) {}
    host.innerHTML = JUZ.map(([s, a], i) => {
      const info = list.find(item => Number(item.number) === s);
      return '<button type="button" class="surah-item" data-surah="' + s + '" data-ayah="' + a + '"><span class="verse-number">' + (i + 1) + '</span><span class="surah-item-name"><b>Juz ' + (i + 1) + '</b><small>Starts at ' + esc(info?.englishName || 'Surah ' + s) + ' ' + s + ':' + a + '</small></span><span class="surah-item-arabic" dir="rtl">' + esc(info?.name || '') + '</span></button>';
    }).join('');
  }
  async function renderSaved() {
    const host = $('#saved-list'), marks = read('quranStudioProfile', {}).bookmarks || [];
    let list = [];
    try { list = await QuranData.surahs(); } catch (e) {}
    host.innerHTML = marks.map(m => '<button type="button" class="surah-item" data-surah="' + m.surah + '" data-ayah="' + m.ayah + '" data-text-edition="' + esc(m.textEdition || 'hafs') + '" data-reciter-id="' + esc(m.reciterId || '') + '"><span class="verse-number">★</span><span class="surah-item-name"><b>' +
      esc(list.find(s => Number(s.number) === Number(m.surah))?.englishName || 'Surah ' + m.surah) + '</b><small>Verse ' + m.ayah + '</small></span></button>').join('') || '<p class="reader-note">Tap ☆ beside a verse, or Save on the Daily Ayah, to keep it here.</p>';
  }
  function showTab(name) {
    tab = name;
    document.querySelectorAll('[data-quran-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.quranTab === name)));
    $('#surah-search').classList.toggle('hidden', name !== 'surah');
    $('#surah-list').classList.toggle('hidden', name !== 'surah');
    $('#juz-list').classList.toggle('hidden', name !== 'juz');
    $('#saved-list').classList.toggle('hidden', name !== 'saved');
    if (name === 'juz') renderJuz();
    if (name === 'saved') renderSaved();
  }

  /* ---------- Tasbih ---------- */
  const TASBIH = 'quranStudioTasbih';
  const PHRASES = [['SubhanAllah', 'سُبْحَانَ اللَّهِ'], ['Alhamdulillah', 'الْحَمْدُ لِلَّهِ'], ['Allahu akbar', 'اللَّهُ أَكْبَرُ'], ['La ilaha illallah', 'لَا إِلَٰهَ إِلَّا اللَّهُ'], ['Astaghfirullah', 'أَسْتَغْفِرُ اللَّهَ'], ['SubhanAllahi wa bihamdihi', 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ']];
  const tasbih = Object.assign({ phrase: 0, target: 33, counts: {} }, read(TASBIH, {}));
  function renderTasbih() {
    const count = tasbih.counts[tasbih.phrase] || 0, target = Number(tasbih.target);
    $('#tasbih-phrase').value = String(tasbih.phrase);
    $('#tasbih-target').value = String(target);
    $('#tasbih-arabic').textContent = PHRASES[tasbih.phrase][1];
    $('#tasbih-count').textContent = count;
    $('#tasbih-of').textContent = target ? '/ ' + target : '';
    $('#tasbih-note').textContent = target && count && count % target === 0 ? 'Target reached ✓' : target && count > target ? 'Round ' + (Math.floor(count / target) + 1) : '';
    $('#tasbih-tap').style.setProperty('--done', target && count ? ((count % target || target) / target * 100) + '%' : '0%');
    write(TASBIH, tasbih);
  }
  $('#tasbih-phrase').innerHTML = PHRASES.map((p, i) => '<option value="' + i + '">' + p[0] + '</option>').join('');
  if (!PHRASES[tasbih.phrase]) tasbih.phrase = 0;
  $('#tasbih-phrase').addEventListener('change', e => { tasbih.phrase = Number(e.target.value); renderTasbih(); });
  $('#tasbih-target').addEventListener('change', e => { tasbih.target = Number(e.target.value); renderTasbih(); });
  $('#tasbih-tap').addEventListener('click', () => {
    const count = tasbih.counts[tasbih.phrase] = (tasbih.counts[tasbih.phrase] || 0) + 1;
    navigator.vibrate?.(tasbih.target && count % tasbih.target === 0 ? [80, 60, 80] : 15);
    renderTasbih();
  });
  $('#tasbih-reset').addEventListener('click', () => { tasbih.counts[tasbih.phrase] = 0; renderTasbih(); });
  const box = $('#tasbih');
  box.open = read('quranStudioTasbihOpen', false);
  box.addEventListener('toggle', () => write('quranStudioTasbihOpen', box.open));

  /* ---------- Explore ---------- */
  const reveal = selector => setTimeout(() => $(selector)?.scrollIntoView({ block: 'start' }), 80);
  const TOOLS = {
    daily: () => { go('home'); reveal('#home-daily'); },
    juz: () => { go('quran'); showTab('juz'); },
    saved: () => { go('quran'); showTab('saved'); },
    tasbih: () => { go('azkar'); box.open = true; reveal('#tasbih'); },
    sleep: () => go('listen'),
    azkar: () => go('azkar'),
    dua: () => go('dua'),
    quranvideo: () => openView('quranvideo'),
    azkarstudio: () => openView('azkarstudio'),
    duastudio: () => openView('duastudio')
  };

  document.addEventListener('click', event => {
    const target = event.target.closest('[data-tool-open],[data-quran-tab],#daily-play,#daily-mark,#daily-retry');
    if (!target) return;
    if (target.dataset.toolOpen) return TOOLS[target.dataset.toolOpen]?.();
    if (target.dataset.quranTab) return showTab(target.dataset.quranTab);
    if (target.id === 'daily-play') return playAyah();
    if (target.id === 'daily-retry') { daily = null; return renderDaily(); }
    window.QuranReader?.toggleMark(daily[0], daily[1], hafsReciter());
    paintDaily();
  });
  const refresh = view => {
    if (view !== 'home') stopAyah();
    if (view === 'home') { renderStreak(); renderDaily(); }
    if (view === 'quran') showTab(tab);
    if (view === 'azkar') renderTasbih();
  };
  document.addEventListener('viewchange', e => refresh(e.detail));
  renderTasbih();
  refresh(document.body.dataset.view);
})();
