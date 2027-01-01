/* Stage 3: Qibla, reading reminders and offline recitation downloads. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const STORE_KEY = 'quranStudioStage3';
  const NOTIFY_IDS = [73101, 73102, 73103, 73104];
  // id, setting, default time, title, label, message, weekday (6 = Friday)
  const REMINDERS = [
    [73101, 'daily', '20:00', 'Daily Quran reading', 'A gentle daily reminder to read.', 'Take a few moments for your daily Quran reading.'],
    [73103, 'morning', '06:30', 'Morning Azkar', 'Remember Allah as the day begins.', 'It is a good time for your morning Azkar.'],
    [73104, 'evening', '17:30', 'Evening Azkar', 'Remember Allah as the day ends.', 'It is a good time for your evening Azkar.'],
    [73102, 'friday', '09:00', 'Friday · Surah Al-Kahf', 'A weekly reminder every Friday.', 'Make time to read Surah Al-Kahf today.', 6]
  ];
  
  let downloadCancelled = false;
  const read = () => { try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch (_) { return {}; } };
  const save = value => { try { localStorage.setItem(STORE_KEY, JSON.stringify({ ...read(), ...value })); } catch (_) {} };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const radians = degrees => degrees * Math.PI / 180;
  const degrees = radiansValue => radiansValue * 180 / Math.PI;
  /* ---------- prayer times, worked out on the phone ---------- */
  const PRAYERS = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  const METHODS = {
    mwl: { name: 'Muslim World League', fajr: 18, isha: 17 },
    egypt: { name: 'Egyptian General Authority', fajr: 19.5, isha: 17.5 },
    karachi: { name: 'University of Islamic Sciences, Karachi', fajr: 18, isha: 18 },
    makkah: { name: 'Umm al-Qura, Makkah', fajr: 18.5, ishaMinutes: 90 },
    isna: { name: 'ISNA (North America)', fajr: 15, isha: 15 }
  };
  const PRAYER_IDS = 74000, PRAYER_DAYS = 10;
  const sin = d => Math.sin(radians(d)), cos = d => Math.cos(radians(d)), tan = d => Math.tan(radians(d));
  const wrap = (value, size) => value - size * Math.floor(value / size);
  function sun(julian) {
    const d = julian - 2451545;
    const g = wrap(357.529 + .98560028 * d, 360), q = wrap(280.459 + .98564736 * d, 360);
    const l = wrap(q + 1.915 * sin(g) + .02 * sin(2 * g), 360), e = 23.439 - .00000036 * d;
    const ascension = degrees(Math.atan2(cos(e) * sin(l), cos(l))) / 15;
    return { declination: degrees(Math.asin(sin(e) * sin(l))), equation: q / 15 - wrap(ascension, 24) };
  }
  function prayerTimes(date, place, method, asrFactor) {
    const zone = -new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12).getTimezoneOffset() / 60;
    const julian = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000 + 2440587.5 - place.lon / 360;
    const noon = hour => wrap(12 - sun(julian + hour / 24).equation, 24);
    // Hour at which the sun stands `angle` degrees below the horizon (negative: above it).
    const at = (angle, hour, before) => {
      const { declination } = sun(julian + hour / 24);
      const value = (-sin(angle) - sin(declination) * sin(place.lat)) / (cos(declination) * cos(place.lat));
      if (Math.abs(value) > 1) return NaN;
      return noon(hour) + (before ? -1 : 1) * degrees(Math.acos(value)) / 15;
    };
    const rule = METHODS[method] || METHODS.mwl;
    const sunrise = at(.833, 6, true), sunset = at(.833, 18, false);
    const asrAngle = -degrees(Math.atan(1 / (asrFactor + tan(Math.abs(place.lat - sun(julian + 13 / 24).declination)))));
    let fajr = at(rule.fajr, 5, true), isha = rule.ishaMinutes ? sunset + rule.ishaMinutes / 60 : at(rule.isha, 19, false);
    // Far north or south, twilight may never end: share out the night by the angle instead.
    const night = 24 - sunset + sunrise;
    if (!(sunrise - fajr <= night * rule.fajr / 60)) fajr = sunrise - night * rule.fajr / 60;
    if (!rule.ishaMinutes && !(isha - sunset <= night * rule.isha / 60)) isha = sunset + night * rule.isha / 60;
    const hours = [fajr, sunrise, noon(12), at(asrAngle, 15, false), sunset, isha];
    const midnight = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    return hours.map((hour, i) => {
      if (!Number.isFinite(hour)) return { name: PRAYERS[i], time: null };
      const local = new Date(midnight + Math.round((hour + zone - place.lon / 15) * 60) * 60000);
      return { name: PRAYERS[i], time: new Date(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), local.getUTCHours(), local.getUTCMinutes()) };
    });
  }
  const prayerSettings = () => ({ method: 'mwl', asr: 1, notify: false, ...read().prayer });
  const clock = time => time ? time.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '—';
  function renderPrayers() {
    const host = $('#s3-prayer-list');
    if (!host) return;
    const place = read().place, settings = prayerSettings(), now = new Date();
    if (!place) { host.innerHTML = '<p class="s3-empty">Tap “Use my location” once. Prayer times then work without internet.</p>'; say('#s3-next-prayer', 'Set your location'); return; }
    const today = prayerTimes(now, place, settings.method, settings.asr);
    let next = today.find(p => p.name !== 'Sunrise' && p.time > now);
    if (!next) next = prayerTimes(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), place, settings.method, settings.asr)[0];
    const minutes = Math.max(1, Math.round((next.time - now) / 60000));
    say('#s3-next-prayer', next.name + ' in ' + (minutes >= 60 ? Math.floor(minutes / 60) + ' h ' : '') + (minutes % 60) + ' min');
    host.innerHTML = today.map(p => '<div class="s3-prayer' + (p.name === next.name ? ' next' : '') + '"><span>' + p.name + '</span><b>' + clock(p.time) + '</b></div>').join('');
    say('#s3-prayer-place', 'For ' + place.lat.toFixed(2) + ', ' + place.lon.toFixed(2) + ' · ' + now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }));
  }
  // Booking the reminders is done in one place (notify.js).
  async function schedulePrayers() {
    const settings = prayerSettings(), status = message => say('#s3-prayer-status', message);
    if (!nativeNotifications()) { if (settings.notify) status('Prayer notifications need the Android app.'); return; }
    try {
      const result = await window.QuranNotify?.sync(true);
      status(result === 'denied' ? 'Notification permission was not granted.' : settings.notify ? 'Prayer notifications are on. Open the app now and then to keep them going.' : 'Prayer notifications are off.');
    } catch (error) { status('Could not set prayer notifications: ' + error.message); }
  }
  function upcomingPrayers(day) {
    const place = read().place, settings = prayerSettings(), now = new Date();
    return place ? prayerTimes(new Date(now.getFullYear(), now.getMonth(), now.getDate() + day), place, settings.method, settings.asr) : [];
  }
  async function getPosition() {
    const nativeGeo = window.Capacitor?.Plugins?.Geolocation;
    let position;
    if (nativeGeo) {
      let permission = await nativeGeo.checkPermissions();
      if (permission.location !== 'granted' && permission.coarseLocation !== 'granted') permission = await nativeGeo.requestPermissions();
      if (permission.location !== 'granted' && permission.coarseLocation !== 'granted') throw new Error('Location permission was not granted.');
      position = await nativeGeo.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 });
    } else {
      if (!navigator.geolocation) throw new Error('Location is not supported by this browser.');
      position = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }));
    }
    // Kept on the phone so prayer times and Qibla work later without asking again.
    save({ place: { lat: position.coords.latitude, lon: position.coords.longitude } });
    return position;
  }
  async function locatePrayers() {
    say('#s3-prayer-status', 'Finding your location…');
    try { await getPosition(); say('#s3-prayer-status', 'Location saved.'); renderPrayers(); await schedulePrayers(); }
    catch (error) { say('#s3-prayer-status', 'Could not get your location: ' + error.message); }
  }
  function changePrayerSettings() {
    save({ prayer: { method: $('#s3-method').value, asr: Number($('#s3-asr').value), notify: !!prayerSettings().notify } });
    renderPrayers();
    schedulePrayers();
  }

  function nativeNotifications() { return window.Capacitor?.Plugins?.LocalNotifications || null; }
  /* ---------- offline Quran: audio and text kept on this device ---------- */
  const PACKS_KEY = 'quranStudioOfflinePacks', RECITERS_KEY = 'quranStudioOfflineReciters', TEXT_CACHE = 'quran-studio-text';
  const audioKey = (reciter, surah, ayah) => 'stage3-audio-' + reciter + '-' + surah + '-' + ayah;
  const readJson = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (_) { return fallback; } };
  const writeJson = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const profileReciter = () => readJson('quranStudioProfile', {}).reciter || 'abu-bakr-shatri';
  const reciterTitle = id => QuranData.availableReciters.find(r => r.id === id)?.name || id;
  // One entry per downloaded Surah, written only when every verse of it has been saved.
  const packs = () => readJson(PACKS_KEY, {});

  async function cachedJson(key, load) {
    const url = './quran-text/' + key;
    let store;
    try { store = await caches.open(TEXT_CACHE); const hit = await store.match(url); if (hit) return await hit.json(); } catch (_) {}
    const data = await load();
    try { await store?.put(url, new Response(JSON.stringify(data))); } catch (_) {}
    return data;
  }
  async function saveText(surah, reciter) {
    const edition = QuranData.textEditionForReciter(reciter);
    await cachedJson('surahs', () => QuranData.surahs());
    // Some riwayat have no verified digital text; their audio still downloads.
    if (edition) await cachedJson('surah-pages-' + edition + '-' + surah, () => QuranData.verses(surah, reciter));
  }
  // A download whose text did not arrive cannot be opened offline, so it is fetched when there is internet.
  let repairing = false;
  async function repairDownloads() {
    if (repairing || downloading || navigator.onLine === false || !window.caches) return;
    repairing = true;
    try {
      const store = await caches.open(TEXT_CACHE), pages = new Set();
      for (const [reciter, surahs] of Object.entries(packs())) {
        const edition = QuranData.textEditionForReciter(reciter);
        if (!edition) continue;
        if (Object.keys(surahs).length === 114) pages.add(edition);
        let failed = 0;
        for (const surah of Object.keys(surahs)) {
          if (await store.match('./quran-text/surah-pages-' + edition + '-' + surah)) continue;
          try { await saveText(Number(surah), reciter); failed = 0; }
          catch (_) { if (++failed >= 3) return; } // The connection is gone; try again next time.
          await wait(300);
        }
      }
      // Someone who downloaded the whole Quran expects its Mushaf pages too.
      for (const edition of pages) await window.QuranMushaf?.downloadAll(() => {}, () => downloading, edition).catch(() => {});
    } finally { repairing = false; }
  }
  window.addEventListener('online', () => repairDownloads().catch(() => {}));
  const isWhole = id => QuranData.availableReciters.find(r => r.id === id)?.source === 'mp3quran-surah';
  // Some servers refuse the web request but not the phone's own downloader.
  async function nativeBlob(url) {
    const fs = window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.Filesystem;
    if (!fs?.downloadFile) return null;
    const path = 'download-' + Date.now() + '-' + Math.floor(Math.random() * 1e6);
    const saved = await fs.downloadFile({ url, path, directory: 'CACHE' });
    try {
      const response = await fetch(window.Capacitor.convertFileSrc(saved.path || (await fs.getUri({ path, directory: 'CACHE' })).uri));
      return response.ok ? await response.blob() : null;
    } finally { fs.deleteFile({ path, directory: 'CACHE' }).catch(() => {}); }
  }
  // The scanned Khalaf Mushaf: 604 pictures, kept in the same store as the other Mushaf pages.
  const KHALAF_PAGE = n => 'https://archive.org/download/ALAJRE_KHOLFHAMZA/KHOLF_HAMZA-' + n + '.jpg';
  const khalafKey = n => './khalaf/' + n + '.jpg';
  const isKhalaf = id => !!QuranData.availableReciters.find(r => r.id === id)?.riwayahCodes?.includes('khalaf_an_hamzah');
  async function khalafSaved() {
    try {
      const store = await caches.open(TEXT_CACHE);
      return (await store.keys()).filter(request => request.url.includes('/khalaf/')).length;
    } catch (_) { return 0; }
  }
  async function khalafPage(n) {
    try { const hit = await (await caches.open(TEXT_CACHE)).match(khalafKey(n)); if (hit) return URL.createObjectURL(await hit.blob()); } catch (_) {}
    return KHALAF_PAGE(n);
  }
  async function downloadKhalaf() {
    if (downloading) return;
    if (!await QuranAsk('Download the Khalaf Mushaf pages?', '604 pictures, for reading without internet. The size may be large, so use Wi-Fi. No audio is included.', 'Download')) return;
    if (downloading) return;
    downloading = true; downloadCancelled = false;
    const buttons = downloadButtons(); buttons.forEach(button => button.disabled = true);
    const report = message => say('#s3-download-progress', message);
    let lock = null, saved = 0, bytes = 0;
    try {
      try { await navigator.storage?.persist?.(); } catch (_) {}
      try { lock = await navigator.wakeLock?.request('screen'); } catch (_) {}
      const store = await caches.open(TEXT_CACHE);
      let next = 1;
      const worker = async () => {
        while (next <= 604 && !downloadCancelled) {
          const n = next++;
          let hit = await store.match(khalafKey(n));
          if (!hit) {
            let blob = null;
            try { const response = await fetch(KHALAF_PAGE(n), { signal: AbortSignal.timeout?.(60000) }); if (response.ok) blob = await response.blob(); } catch (_) {}
            blob ||= await nativeBlob(KHALAF_PAGE(n));
            if (!blob?.size) throw new Error('Page ' + n + ' could not be downloaded.');
            await store.put(khalafKey(n), new Response(blob, { headers: { 'Content-Type': 'image/jpeg', 'X-Size': String(blob.size) } }));
            hit = await store.match(khalafKey(n));
          }
          bytes += Number(hit.headers.get('X-Size')) || 0; saved++;
          report('Downloading ' + Math.floor(saved / 604 * 100) + '% · Khalaf Mushaf page ' + saved + ' of 604 · ' + (bytes / 1048576).toFixed(0) + ' MB so far');
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      report(downloadCancelled ? 'Stopped at ' + saved + ' of 604 Khalaf pages. Tap download again to continue.' : 'All 604 Khalaf Mushaf pages are ready to read without internet.');
    } catch (error) {
      report('Download paused at ' + saved + ' of 604 Khalaf pages: ' + error.message + ' Check your connection and free space, then tap download again to continue.');
    } finally {
      downloading = false;
      try { await lock?.release(); } catch (_) {}
      buttons.forEach(button => button.disabled = false);
      await renderDownloads();
    }
  }
  const downloadButtons = () => ['#s3-download', '#s3-download-all'].map(id => $(id)).concat($('#s3-get-mushaf')).filter(Boolean);

  async function fetchAudio(track, part = () => {}) {
    let failure;
    for (const url of [track.audioUrl, ...(track.audioSecondary || []), track.audioUrl]) {
      if (downloadCancelled) throw new Error('Stopped.');
      try {
        const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout?.(120000) });
        if (!response.ok) { failure = new Error('Server replied ' + response.status + '.'); continue; }
        const blob = await readBlob(response, part);
        if (blob.size) return blob;
        failure = new Error('The file was empty.');
      } catch (error) { failure = error; }
      try { const blob = !downloadCancelled && await nativeBlob(url); if (blob?.size) return blob; } catch (_) {}
    }
    throw failure;
  }
  // Reads the file in pieces where the server says how big it is, so progress can move inside one long file.
  async function readBlob(response, part) {
    const length = Number(response.headers.get('content-length'));
    if (!length || !response.body?.getReader) return response.blob();
    const reader = response.body.getReader(), chunks = [];
    for (let got = 0;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (downloadCancelled) { reader.cancel().catch(() => {}); throw new Error('Stopped.'); }
      chunks.push(value); got += value.length; part(Math.min(1, got / length));
    }
    return new Blob(chunks, { type: response.headers.get('content-type') || 'audio/mpeg' });
  }
  // Smaller audio: the same reciter at a lower bitrate, where the build found one.
  const SIZE_KEY = 'quranStudioAudioSize';
  let smallList;
  const smallAudio = async reciter => (await (smallList ||= QuranData.bundled('small-audio.json')))?.[reciter] || null;
  const wantsSmall = () => { try { return localStorage.getItem(SIZE_KEY) === 'small'; } catch (_) { return false; } };
  const chooseSize = value => { try { localStorage.setItem(SIZE_KEY, value); } catch (_) {} };
  async function sized(tracks, surah, reciter) {
    const small = wantsSmall() && await smallAudio(reciter);
    if (!small) return tracks;
    const pad = n => String(n).padStart(3, '0');
    return tracks.map(track => {
      const ayah = Number(track.numberInSurah);
      return { ...track, audioUrl: 'https://everyayah.com/data/' + small.folder + '/' + (ayah ? pad(surah) + pad(ayah) : '001001') + '.mp3',
        audioSecondary: [track.audioUrl, ...(track.audioSecondary || [])] };
    });
  }
  async function saveSurah(surah, reciter, progress) {
    await saveText(surah, reciter);
    await QuranData.keepTiming(surah, reciter).catch(() => {});
    if (packs()[reciter]?.[surah]) return;
    // A whole-Surah recording is one file, with no verse timing.
    const pack = isWhole(reciter) ? { ayahs: [{ numberInSurah: 1, audioUrl: QuranData.availableReciters.find(r => r.id === reciter).server + String(surah).padStart(3, '0') + '.mp3' }] }
      : await QuranData.recitation(surah, reciter);
    const tracks = await sized([...(pack.bismillah ? [pack.bismillah] : []), ...(pack.ayahs || [])], surah, reciter);
    if (!tracks.length) throw new Error('No audio is available for this Surah.');
    // Verses that share one long recording are saved against a single copy of it.
    const holders = new Map(), jobs = [], index = [];
    let size = 0, done = 0, cursor = 0;
    for (const track of tracks) {
      const id = audioKey(reciter, surah, Number(track.numberInSurah));
      const holder = holders.get(track.audioUrl);
      if (!holder) holders.set(track.audioUrl, id);
      jobs.push({ track, id, holder });
    }
    // The percentage counts real files: verses that share a recording add nothing of their own.
    const files = jobs.filter(job => !job.holder).length || 1, parts = new Map();
    let fetched = 0;
    const announce = () => {
      const percent = Math.min(99, Math.floor((fetched + [...parts.values()].reduce((a, b) => a + b, 0)) / files * 100));
      progress(percent);
      document.dispatchEvent(new CustomEvent('quran:download-progress', { detail: { reciter, surah, percent } }));
    };
    announce();
    const worker = async () => {
      while (cursor < jobs.length) {
        const { track, id, holder } = jobs[cursor++], ayah = Number(track.numberInSurah);
        const existing = await QuranLocalStore.get(id);
        let blob = existing?.blob || null;
        if (!holder && !blob) blob = await fetchAudio(track, share => { parts.set(id, share); announce(); });
        if (!holder) { parts.delete(id); fetched++; announce(); }
        const startMs = track.segmentStartMs ?? null, endMs = track.segmentEndMs ?? null;
        await QuranLocalStore.put({ id, kind: 'stage3-audio', reciter, surah, ayah, name: 'Surah ' + surah + ' · Ayah ' + ayah, mimeType: blob?.type || 'audio/mpeg', size: blob?.size || 0, updatedAt: Date.now(), blob, source: holder || null, startMs, endMs }, { silent: true });
        size += blob?.size || 0;
        index.push({ ayah, key: holder || id, startMs, endMs });
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    const all = packs();
    (all[reciter] ||= {})[surah] = { size, tracks: index.sort((a, b) => a.ayah - b.ayah) };
    writeJson(PACKS_KEY, all);
    const meta = QuranData.availableReciters.find(r => r.id === reciter);
    if (meta) writeJson(RECITERS_KEY, [...readJson(RECITERS_KEY, []).filter(r => r.id !== reciter), meta]);
  }

  // What the listening screen uses: the same shape as an online recitation.
  window.QuranOffline = {
    khalafPage,
    async wholeUrl(surah, reciter) {
      const key = packs()[reciter]?.[surah]?.tracks?.[0]?.key;
      const item = key && await QuranLocalStore.get(key);
      return item?.blob ? URL.createObjectURL(item.blob) : null;
    },
    async recitation(surah, reciter) {
      const saved = packs()[reciter]?.[surah];
      if (!saved) return null;
      const tracks = saved.tracks.map(t => ({ numberInSurah: t.ayah, audioUrl: 'offline:' + t.key, audioSecondary: [], ...(t.startMs === null ? {} : { segmentStartMs: t.startMs, segmentEndMs: t.endMs }) }));
      return { surahNumber: surah, bismillah: tracks.find(t => t.numberInSurah === 0) || null, ayahs: tracks.filter(t => t.numberInSurah > 0) };
    },
    async response(url) {
      const item = await QuranLocalStore.get(url.slice('offline:'.length));
      return item?.blob ? new Response(item.blob) : new Response(null, { status: 404 });
    },
    // What is really in the saved file of a Surah, for the message when it will not play.
    async check(surah, reciter) {
      try {
        const track = packs()[reciter]?.[surah]?.tracks?.[0];
        const item = track && await QuranLocalStore.get(track.key);
        if (!item) return 'no saved file';
        if (!item.blob?.size) return 'the saved file is empty';
        const head = new Uint8Array(await item.blob.slice(0, 4).arrayBuffer());
        const text = String.fromCharCode(...head);
        const audio = text.startsWith('ID3') || (head[0] === 255 && (head[1] & 224) === 224);
        return (audio ? 'audio file' : 'not an audio file, starts ' + Array.from(head, n => n.toString(16).padStart(2, '0')).join(' ')) +
          ', ' + Math.round(item.blob.size / 1024) + ' KB, ' + (item.blob.type || 'no type');
      } catch (error) { return 'the saved file cannot be read (' + (error.name || error.message) + ')'; }
    },
    async downloaded(reciter) { return new Set(Object.keys(packs()[reciter] || {}).map(Number)); },
    saved: reciter => Object.keys(packs()[reciter] || {}).length,
    has: (reciter, surah) => !!packs()[reciter]?.[surah]
  };

  let downloading = false;
  // A Surah is listed only while its audio is really on the phone, so it can be downloaded again.
  let lost = 0;
  async function dropMissing() {
    if (downloading) return;
    const have = new Set(await QuranLocalStore.keys()), all = packs();
    let missing = 0;
    for (const [reciter, surahs] of Object.entries(all)) {
      for (const [surah, pack] of Object.entries(surahs)) {
        if (pack.tracks?.length && pack.tracks.every(track => have.has(track.key))) continue;
        delete surahs[surah]; missing++;
      }
      if (!Object.keys(surahs).length) delete all[reciter];
    }
    if (missing && !downloading) { lost += missing; writeJson(PACKS_KEY, all); }
  }

  /* ---------- the whole Quran, downloaded by Android so it continues with the app closed ---------- */
  const downloader = () => window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.QuranDownloader;
  const JOB = 'stage3-job';
  const fileName = key => key.replace(/[^A-Za-z0-9._-]/g, '_');
  const wait = ms => new Promise(done => setTimeout(done, ms));
  const jobFiles = plans => plans.flatMap(plan => plan.files);
  const keepJob = job => QuranLocalStore.put(job, { silent: true });
  async function planSurah(surah, reciter) {
    await saveText(surah, reciter).catch(() => wait(1500).then(() => saveText(surah, reciter))).catch(() => {}); // repairDownloads fetches what still failed.
    await QuranData.keepTiming(surah, reciter).catch(() => {});
    const pack = isWhole(reciter) ? { ayahs: [{ numberInSurah: 1, audioUrl: QuranData.availableReciters.find(r => r.id === reciter).server + String(surah).padStart(3, '0') + '.mp3' }] }
      : await QuranData.recitation(surah, reciter);
    const tracks = await sized([...(pack.bismillah ? [pack.bismillah] : []), ...(pack.ayahs || [])], surah, reciter);
    if (!tracks.length) throw new Error('No audio is available for this Surah.');
    const holders = new Map(), files = [], index = [];
    for (const track of tracks) {
      const ayah = Number(track.numberInSurah);
      let key = holders.get(track.audioUrl);
      if (!key) {
        key = audioKey(reciter, surah, ayah);
        holders.set(track.audioUrl, key);
        files.push({ name: fileName(key), key, ayah, urls: [track.audioUrl, ...(track.audioSecondary || [])] });
      }
      index.push({ ayah, key, startMs: track.segmentStartMs ?? null, endMs: track.segmentEndMs ?? null });
    }
    return { surah, files, index };
  }
  // Moves a finished Surah from the download folder into the app's own store.
  async function importSurah(plan, reciter, dir) {
    let size = 0;
    for (const track of plan.index) {
      const file = plan.files.find(f => f.key === track.key), own = audioKey(reciter, plan.surah, track.ayah) === track.key;
      let blob = null;
      if (own) {
        const response = await fetch(window.Capacitor.convertFileSrc(dir + '/' + file.name));
        if (!response.ok) throw new Error('A downloaded file could not be read.');
        blob = await response.blob();
        size += blob.size;
      }
      await QuranLocalStore.put({ id: audioKey(reciter, plan.surah, track.ayah), kind: 'stage3-audio', reciter, surah: plan.surah, ayah: track.ayah, name: 'Surah ' + plan.surah + ' \u00b7 Ayah ' + track.ayah, mimeType: blob?.type || 'audio/mpeg', size: blob?.size || 0, updatedAt: Date.now(), blob, source: own ? null : track.key, startMs: track.startMs, endMs: track.endMs }, { silent: true });
    }
    const all = packs();
    (all[reciter] ||= {})[plan.surah] = { size, tracks: plan.index.slice().sort((a, b) => a.ayah - b.ayah) };
    writeJson(PACKS_KEY, all);
    const meta = QuranData.availableReciters.find(r => r.id === reciter);
    if (meta) writeJson(RECITERS_KEY, [...readJson(RECITERS_KEY, []).filter(r => r.id !== reciter), meta]);
  }
  // Follows the download while the app is open, and finishes it off after the app was closed.
  async function watchJob() {
    const report = message => say('#s3-download-progress', message), android = downloader();
    downloading = true;
    downloadButtons().forEach(button => button.disabled = true);
    let ok = false, restarted = false;
    try {
      for (;;) {
        const job = await QuranLocalStore.get(JOB);
        if (!job || downloadCancelled) { report('Download stopped.'); break; }
        const state = await android.status(), have = new Set(state.have);
        for (const plan of job.surahs.slice()) {
          if (downloadCancelled || !plan.files.every(file => have.has(file.name))) continue;
          await importSurah(plan, job.reciter, state.dir);
          job.surahs = job.surahs.filter(other => other.surah !== plan.surah);
          job.ready++;
          await keepJob(job);
          await android.remove({ names: plan.files.map(file => file.name) });
          plan.files.forEach(file => have.delete(file.name));
          await renderDownloads();
        }
        if (downloadCancelled) continue;
        if (!job.surahs.length) {
          const missed = job.skipped.length;
          report(job.ready + ' Surah(s) by ' + reciterTitle(job.reciter) + ' ready to play without internet.' + (missed ? ' ' + missed + ' could not be downloaded; tap Download all Surahs again for them.' : ''));
          await QuranLocalStore.remove(JOB);
          ok = !missed;
          repairDownloads().catch(() => {});
          break;
        }
        const left = jobFiles(job.surahs).filter(file => !have.has(file.name)).length;
        if (!state.running && left) {
          // Android may stop the service; it is started once more for what is left.
          if (state.failed || restarted) {
            report('Some files could not be downloaded. Check your connection, then tap Download all Surahs again.');
            await QuranLocalStore.remove(JOB);
            break;
          }
          restarted = true;
          await android.start({ files: jobFiles(job.surahs) });
        }
        report('Downloading ' + Math.floor((job.total - left) / job.total * 100) + '% \u00b7 ' + reciterTitle(job.reciter) + '. You can close the app.');
        await wait(1500);
      }
    } catch (error) {
      report('Download paused: ' + error.message + ' Open the app again to continue.');
    } finally {
      downloading = false;
      downloadButtons().forEach(button => button.disabled = false);
      document.dispatchEvent(new CustomEvent('quran:download-progress', { detail: null }));
      await renderDownloads().catch(() => {});
    }
    return ok;
  }
  async function startJob(reciter, list, report) {
    const plans = [], skipped = [];
    let ready = 0;
    for (const [at, surah] of list.entries()) {
      if (downloadCancelled) return false;
      if (packs()[reciter]?.[surah]) { ready++; continue; }
      report('Preparing ' + Math.floor(at / list.length * 100) + '% \u00b7 keep the app open for a moment');
      let plan = null;
      for (let attempt = 0; attempt < 3 && !plan && !downloadCancelled; attempt++) {
        plan = await planSurah(surah, reciter).catch(() => null);
        if (!plan) await wait(1500);
      }
      if (plan) plans.push(plan); else skipped.push(surah);
      if (skipped.length >= 5 && !plans.length) break;
    }
    if (downloadCancelled) return false;
    if (!plans.length) {
      report(skipped.length ? 'Could not reach the recitation server. Check your connection and try again.' : 'All these Surahs are already downloaded.');
      return !skipped.length;
    }
    await keepJob({ id: JOB, kind: 'stage3-job', reciter, surahs: plans, skipped, ready, total: jobFiles(plans).length });
    try { await window.Capacitor.Plugins.LocalNotifications?.requestPermissions(); } catch (_) {}
    await downloader().start({ files: jobFiles(plans) });
    window.QuranMushaf?.downloadAll(() => {}, () => downloadCancelled, QuranData.textEditionForReciter(reciter) || 'hafs').catch(() => {});
    return watchJob();
  }
  function stopDownload() {
    downloadCancelled = true;
    const android = downloader();
    if (android) android.cancel().then(() => QuranLocalStore.remove(JOB)).catch(() => {});
  }
  async function resumeJob() {
    if (!downloader() || downloading) return;
    if (!await QuranLocalStore.get(JOB)) {
      // Files left behind by a download that failed only take up space.
      const state = await downloader().status();
      if (!state.running && state.have?.length && !downloading) await downloader().remove({ names: state.have });
      return;
    }
    downloadCancelled = false;
    await watchJob();
  }
  // A message with a percentage in it also gets a loading bar, wherever it is shown.
  window.QuranBar = (node, message) => {
    if (!node) return;
    const percent = /(\d+)%/.exec(message || '');
    node.textContent = message || '';
    node.classList.toggle('dl-bar', !!percent);
    if (percent) node.style.setProperty('--p', percent[1]);
  };
  const say = (selector, message) => QuranBar($(selector), message);
  const gigabytes = bytes => bytes >= 1e9 ? (bytes / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(bytes / 1e6)) + ' MB';
  let asking = false;
  // Shows the size before anything is downloaded, with the smaller choice where there is one.
  async function confirmWhole(reciter, agreed) {
    const small = await smallAudio(reciter);
    if (agreed && !small) return true;
    if (asking) return false;
    asking = true;
    try {
      say('#s3-download-progress', 'Working out the size…');
      const bytes = await estimate(reciter, true);
      say('#s3-download-progress', '');
      const title = 'Download the whole Quran by ' + reciterTitle(reciter) + '?';
      if (!small) return await QuranAsk(title, (bytes ? 'This uses about ' + gigabytes(bytes) + ' of storage and data.' : 'This can use about 0.5–2 GB of storage and data.') + ' Wi-Fi is best.', 'Download');
      const choice = await askSize(title, bytes, small.ratio);
      if (choice) { chooseSize(choice); describeDownloads(); }
      return !!choice;
    } finally { asking = false; }
  }
  function askSize(title, bytes, ratio) {
    return new Promise(resolve => {
      const box = document.createElement('dialog');
      box.className = 'sleep-timer-dialog tile-dialog ask-dialog';
      box.setAttribute('aria-label', title);
      const about = value => bytes ? ' · about ' + gigabytes(value) : '';
      box.innerHTML = '<div class="sleep-timer-panel"><div class="sleep-timer-heading"><h3></h3></div><p>Choose the audio size. Wi-Fi is best.</p><div class="ask-actions" style="flex-direction:column">'
        + '<button type="button" class="primary" value="small">Smaller size' + about(bytes * ratio) + '</button>'
        + '<button type="button" class="secondary" value="high">High quality' + about(bytes) + '</button>'
        + '<button type="button" class="secondary" value="">Cancel</button></div></div>';
      box.querySelector('h3').textContent = title;
      box.querySelectorAll('button').forEach(button => button.onclick = () => box.close(button.value));
      box.addEventListener('close', () => { box.remove(); resolve(box.returnValue); });
      document.body.append(box); box.showModal();
    });
  }
  async function download(wholeQuran, chosen, agreed, number) {
    if (downloading) return;
    const reciter = chosen || $('#s3-reciter').value || profileReciter();
    const report = message => say('#s3-download-progress', message);
    if (wholeQuran && !await confirmWhole(reciter, agreed)) return;
    if (downloading) return;
    downloading = true; downloadCancelled = false;
    downloadButtons().forEach(button => button.disabled = true);
    let lock = null, finished = 0, list = [], ok = false;
    const skipped = [];
    try {
      try { await navigator.storage?.persist?.(); } catch (_) {}
      try { lock = await navigator.wakeLock?.request('screen'); } catch (_) {}
      const named = await cachedJson('surahs', () => QuranData.surahs()).catch(() => []);
      const surahName = n => n + (named.find(s => Number(s.number) === n) ? ' ' + named.find(s => Number(s.number) === n).englishName : '');
      list = wholeQuran ? (await QuranData.surahsForReciter(reciter)).map(s => Number(s.number)) : [Number(number || $('#s3-surah').value || 1)];
      if (!list.length) throw new Error('This reciter has no Surahs to download.');
      if (wholeQuran && downloader()) return await startJob(reciter, list, report);
      // The whole Quran counts longer Surahs for more, and keeps the last 5% for the Mushaf pages.
      const surahs = wholeQuran ? await QuranData.surahsForReciter(reciter) : [];
      const weight = surah => Number(surahs.find(s => Number(s.number) === surah)?.numberOfAyahs) || 1;
      const total = list.reduce((sum, surah) => sum + weight(surah), 0);
      let before = 0;
      for (const surah of list) {
        if (downloadCancelled) break;
        const title = 'audio of Surah ' + surahName(surah) + (wholeQuran ? ' (' + (finished + 1) + ' of ' + list.length + ')' : '') + ' · ' + reciterTitle(reciter);
        const show = percent => report('Downloading ' + (wholeQuran ? Math.floor((before + weight(surah) * percent / 100) / total * 95) : percent) + '% · ' + title);
        show(0);
        try {
          await saveSurah(surah, reciter, show).catch(error => { if (downloadCancelled) throw error; return saveSurah(surah, reciter, show); });
          finished++;
        } catch (error) {
          // One Surah that fails is left for later; several in a row mean the connection is gone.
          skipped.push(surah);
          if (!wholeQuran || downloadCancelled || (skipped.length >= 5 && !finished)) throw error;
        }
        if (!wholeQuran) show(100);
        before += weight(surah);
        if (wholeQuran) await renderDownloads();
      }
      if (wholeQuran && !downloadCancelled) await window.QuranMushaf?.downloadAll((done, total) => report('Downloading ' + (95 + Math.floor(done / total * 5)) + '% · ' + riwayahName(reciter) + ' Mushaf pages'), () => downloadCancelled, QuranData.textEditionForReciter(reciter) || 'hafs');
      report(downloadCancelled ? 'Stopped. ' + finished + ' Surah(s) are ready. Tap download again to continue.'
        : (wholeQuran ? finished + ' Surah(s)' : 'Surah ' + surahName(list[0])) + ' by ' + reciterTitle(reciter) + ' ready to play without internet.' + (skipped.length ? ' ' + skipped.length + ' could not be downloaded; tap download again for them.' : ''));
      ok = !downloadCancelled && !skipped.length;
    } catch (error) {
      report(downloadCancelled ? 'Stopped. ' + finished + ' Surah(s) are ready. Tap download again to continue.'
        : 'Download paused after ' + finished + ' Surah(s): ' + error.message + ' Check your connection and free space, then tap download again to continue.');
    } finally {
      downloading = false;
      document.dispatchEvent(new CustomEvent('quran:download-progress', { detail: null }));
      try { await lock?.release(); } catch (_) {}
      downloadButtons().forEach(button => button.disabled = false);
      await renderDownloads();
    }
    return ok;
  }
  // The pages and their text, without any audio, for reading with no internet.
  async function downloadMushaf(chosen, agreed, colour) {
    if (downloading) return;
    const reciter = chosen || $('#s3-reciter').value || profileReciter();
    const report = message => say('#s3-download-progress', message);
    const riwayah = riwayahName(reciter);
    const edition = QuranData.textEditionForReciter(reciter);
    if (!edition) return report('There is no Mushaf to download for this reciter\'s riwayah yet.');
    if (!agreed && !await QuranAsk('Download the Mushaf for reading without internet?', (colour ? 'This is a large download, over 100 MB.' : edition === 'hafs' ? 'This uses about 100 MB.' : 'This uses a few MB.') + ' Wi-Fi is best.', 'Download')) return;
    if (downloading) return;
    downloading = true; downloadCancelled = false;
    const buttons = downloadButtons();
    buttons.forEach(button => button.disabled = true);
    let lock = null, ok = false;
    try {
      try { await navigator.storage?.persist?.(); } catch (_) {}
      try { lock = await navigator.wakeLock?.request('screen'); } catch (_) {}
      for (let surah = 1; surah <= 114 && !downloadCancelled; surah++) {
        report('Downloading ' + Math.floor((surah - 1) / 114 * 20) + '% · ' + riwayah + ' Mushaf text, Surah ' + surah + ' of 114');
        await saveText(surah, reciter);
      }
      if (!downloadCancelled) await window.QuranMushaf.downloadAll((done, total) => report('Downloading ' + (20 + Math.floor(done / total * 80)) + '% · ' + riwayah + ' Mushaf pages'), () => downloadCancelled, edition, colour);
      report(downloadCancelled ? 'Stopped. Tap Download Mushaf only again to continue.' : 'The ' + riwayah + ' Mushaf is ready to read without internet. No audio was downloaded.');
      if (!downloadCancelled) { ok = true; try { localStorage.setItem('quranStudioMushafReady', '1'); } catch (_) {} }
    } catch (error) {
      report('Download paused: ' + error.message + ' Check your connection and free space, then tap again to continue.');
    } finally {
      downloading = false;
      try { await lock?.release(); } catch (_) {}
      buttons.forEach(button => button.disabled = false);
    }
    return ok;
  }

  // Audio size, measured from a few Surahs and scaled by the number of letters in the Quran.
  async function estimate(reciter, high) {
    try {
      const signal = () => AbortSignal.timeout?.(15000);
      const bytesOf = async (url, other) => {
        const response = await fetch(url, { method: 'HEAD', signal: signal() });
        const length = Number(response.headers.get('content-length'));
        if ((!response.ok || !length) && other) return bytesOf(other);
        if (!response.ok || !length) throw new Error('No size.');
        return length;
      };
      const available = (await QuranData.surahsForReciter(reciter)).map(s => Number(s.number));
      const preferred = [36, 55, 67].filter(n => available.includes(n));
      let bytes = 0, letters = 0;
      for (const surah of (preferred.length ? preferred : available.slice(-3))) {
        const pack = await QuranData.recitation(surah, reciter);
        const text = await QuranData.verses(surah, 'abu-bakr-shatri');
        const count = verse => String(verse?.arabic || '').replace(/[^\u0621-\u064A\u0671]/g, '').length;
        const tracks = pack.ayahs || [];
        if (new Set(tracks.map(t => t.audioUrl)).size < tracks.length) {
          // One long recording for the Surah.
          bytes += await bytesOf(tracks[0].audioUrl, tracks[0].audioSecondary?.[0]);
          letters += text.reduce((sum, verse) => sum + count(verse), 0);
        } else {
          const sample = tracks.filter((_, i) => i % 6 === 0);
          const sizes = await Promise.all(sample.map(t => bytesOf(t.audioUrl, t.audioSecondary?.[0])));
          bytes += sizes.reduce((sum, n) => sum + n, 0);
          letters += sample.reduce((sum, t) => sum + count(text.find(v => Number(v.numberInSurah) === Number(t.numberInSurah))), 0);
        }
      }
      const full = letters ? Math.round(bytes / letters * 330000 * available.length / 114) : null;
      const small = !high && wantsSmall() && await smallAudio(reciter);
      return full && small ? Math.round(full * small.ratio) : full;
    } catch (_) { return null; }
  }
  window.QuranDownloads = {
    mushaf: reciter => downloadMushaf(reciter, true),
    audio: reciter => download(true, reciter, true),
    estimate, reciter: profileReciter,
    surah: (reciter, number) => download(false, reciter, true, number),
    remove: (reciter, what) => deleteDownload(reciter + '|' + what),
    busy: () => downloading,
    stop: stopDownload
  };

  const riwayahName = id => {
    const item = QuranData.availableReciters.find(r => r.id === id), edition = QuranData.textEditionForReciter(id);
    if (isKhalaf(id)) return 'Khalaf';
    return { hafs: 'Hafs', warsh: 'Warsh', qalun: 'Qalun', shubah: 'Shu\u2019bah', duri: 'Al-Duri', susi: 'Al-Susi', bazzi: 'Al-Bazzi' }[edition] || item?.name?.match(/\[(.*?)\]/)?.[1] || 'this riwayah';
  };
  // A Mushaf belongs to a riwayah, not to a reciter.
  const MUSHAFS = [['hafs', 'Hafs'], ['tajweed', 'Hafs \u00b7 colour Tajweed'], ['warsh', 'Warsh'], ['qalun', 'Qalun'], ['shubah', 'Shu\u2019bah'], ['duri', 'Al-Duri'], ['susi', 'Al-Susi'], ['bazzi', 'Al-Bazzi'], ['khalaf', 'Khalaf']];
  const reciterFor = riwayah => QuranData.availableReciters.find(r => riwayah === 'khalaf' ? isKhalaf(r.id) : QuranData.textEditionForReciter(r.id) === riwayah)?.id;
  function downloadChosenMushaf(riwayah) {
    if (riwayah === 'khalaf') return downloadKhalaf().then(renderMushafs);
    const colour = riwayah === 'tajweed';
    const reciter = reciterFor(colour ? 'hafs' : riwayah);
    // The Mushaf just downloaded is the one shown from now on.
    const show = ok => { if (ok && (colour || riwayah === 'hafs')) window.QuranMushaf.setColour(colour); return renderMushafs(); };
    return reciter ? downloadMushaf(reciter, true, colour).then(show) : say('#s3-download-progress', 'This Mushaf is not available right now. Connect to the internet and try again.');
  }
  // Only what the app does not carry: a button for the pop-up, and a row for each one downloaded.
  async function mushafStates() {
    const native = !!window.Capacitor?.isNativePlatform?.();
    const hafs = await window.QuranMushaf?.saved(false) || 0, tajweed = await window.QuranMushaf?.saved(true) || 0, khalaf = await khalafSaved();
    const pages = { hafs, tajweed, khalaf };
    return MUSHAFS.filter(([id]) => id in pages || !native).map(([id, name]) => ({ id, name, pages: pages[id] || 0,
      size: id === 'hafs' ? 'About 100 MB' : id === 'tajweed' ? 'Over 100 MB' : id === 'khalaf' ? '604 pictures, large' : 'A few MB' }));
  }
  async function renderMushafs() {
    const host = $('#s3-mushaf-list');
    if (!host) return;
    const states = await mushafStates();
    const button = (attribute, id, label) => '<button type="button" class="secondary" ' + attribute + '="' + id + '">' + label + '</button>';
    const rows = states.filter(state => state.pages).map(({ id, name, pages }) =>
      '<div class="s3-download-row"><div><b>' + name + '</b><small>' + (pages >= 604 ? 'Downloaded' : pages + ' of 604 pages') + '</small></div><div class="s3-actions">' + button('data-s3-mushaf-delete', id, 'Delete') + '</div></div>').join('');
    host.innerHTML = (states.some(state => state.pages < 604) ? '<div class="s3-actions"><button type="button" class="primary" id="s3-get-mushaf">Download Mushaf</button></div>' : '') + rows;
  }
  async function pickMushaf() {
    if (downloading) return;
    const states = (await mushafStates()).filter(state => state.pages < 604);
    const box = document.createElement('dialog');
    box.className = 'sleep-timer-dialog tile-dialog ask-dialog';
    box.setAttribute('aria-label', 'Download Mushaf');
    box.innerHTML = '<div class="sleep-timer-panel"><div class="sleep-timer-heading"><h3>Download Mushaf</h3></div><p>Choose what to download. Wi-Fi is best.</p><div class="ask-actions" style="flex-direction:column">'
      + states.map(s => '<label style="display:flex;gap:10px;align-items:center;text-align:left"><input type="checkbox" value="' + s.id + '" style="width:auto"><span><b>' + s.name + '</b><br><small>' + (s.pages ? s.pages + ' of 604 saved' : s.size) + '</small></span></label>').join('')
      + '<button type="button" class="primary" value="go" disabled>Download</button><button type="button" class="secondary" value="">Cancel</button></div></div>';
    const checked = () => [...box.querySelectorAll('input:checked')].map(input => input.value);
    let picked = [];
    box.onchange = () => { box.querySelector('[value="go"]').disabled = !checked().length; };
    box.querySelectorAll('button').forEach(button => button.onclick = () => { if (button.value) picked = checked(); box.close(); });
    box.addEventListener('close', async () => {
      box.remove();
      for (const id of picked) { await downloadChosenMushaf(id); if (downloadCancelled) break; }
    });
    document.body.append(box); box.showModal();
  }
  async function deleteMushaf(id) {
    if (!await QuranAsk('Delete these Mushaf pages?', 'You can download them again later.', 'Delete')) return;
    if (id === 'hafs' || id === 'tajweed') await window.QuranMushaf.remove(id === 'tajweed');
    else { const store = await caches.open(TEXT_CACHE); for (const request of await store.keys()) if (request.url.includes('/khalaf/')) await store.delete(request); }
    await renderDownloads();
  }
  // What each button will save for the reciter and Surah chosen.
  function describeDownloads() {
    const reciter = $('#s3-reciter')?.value, host = $('#s3-download-what');
    if (!host || !reciter) return;
    const khalaf = isKhalaf(reciter), edition = QuranData.textEditionForReciter(reciter), name = riwayahName(reciter);
    const surah = $('#s3-surah').selectedOptions[0]?.textContent || 'the chosen Surah';
    const lines = [['Download Surah', 'Audio' + (edition ? ' and text' : ' only') + ' of ' + surah + '.'],
      ['Download all Surahs', 'Audio' + (edition ? ', text and ' + name + ' Mushaf pages' : ' only') + ' for every Surah this reciter has.' + (downloader() ? ' It continues if you close the app.' : ' Keep this page open.')]];
    host.innerHTML = '<p><b>' + esc(reciterTitle(reciter)) + '</b> \u00b7 ' + esc(name) + '</p><ul>' + lines.map(([a, b]) => '<li><b>' + a + ':</b> ' + esc(b) + '</li>').join('') + '</ul>';
    smallAudio(reciter).then(small => {
      if (!small || $('#s3-reciter').value !== reciter || host.querySelector('#s3-size')) return;
      host.insertAdjacentHTML('beforeend', '<div class="s3-download-controls"><label>Audio size<select id="s3-size"><option value="high">High quality</option><option value="small">Smaller size (about ' + Math.round((1 - small.ratio) * 100) + '% less)</option></select></label></div>');
      const select = host.querySelector('#s3-size');
      select.value = wantsSmall() ? 'small' : 'high';
      select.onchange = () => chooseSize(select.value);
    });
  }
  async function renderDownloads() {
    const host = $('#s3-download-list');
    if (!host) return;
    const open = new Set([...host.querySelectorAll('details[open]')].map(d => d.dataset.reciter));
    await dropMissing().catch(() => {});
    const notice = lost ? '<p class="s3-empty">' + lost + ' saved Surah(s) had no audio left on this phone, so they were taken off the list. Download them again.</p>' : '';
    const groups = Object.entries(packs()).filter(([, surahs]) => Object.keys(surahs).length);
    await renderMushafs();
    if (!groups.length) { host.innerHTML = notice || '<p class="s3-empty">Nothing downloaded yet.</p>'; return; }
    let names = [];
    try { names = await cachedJson('surahs', () => QuranData.surahs()); } catch (_) {}
    const title = n => names.find(s => Number(s.number) === Number(n))?.englishName || 'Surah ' + n;
    host.innerHTML = notice + groups.map(([reciter, surahs]) => {
      const numbers = Object.keys(surahs).map(Number).sort((a, b) => a - b);
      const size = numbers.reduce((sum, n) => sum + (surahs[n].size || 0), 0);
      return '<details class="s3-reciter-group" data-reciter="' + esc(reciter) + '"' + (open.has(reciter) || groups.length === 1 ? ' open' : '') + '><summary><b>' + esc(reciterTitle(reciter)) + '</b><small>' + 'Audio · ' + numbers.length + ' of 114 Surahs · ' + (size / 1048576).toFixed(1) + ' MB</small></summary>' +
        numbers.map(n => '<div class="s3-download-row"><div><b>' + n + '. ' + esc(title(n)) + '</b></div><div class="s3-actions"><button type="button" class="secondary" data-s3-play="' + esc(reciter + '|' + n) + '">▶ Play</button><button type="button" class="secondary" data-s3-delete="' + esc(reciter + '|' + n) + '">Delete</button></div></div>').join('') +
        '<button type="button" class="secondary" data-s3-delete="' + esc(reciter + '|all') + '">Delete all by this reciter</button></details>';
    }).join('');
  }
  async function playOffline(key) {
    const [reciter, surah] = key.split('|');
    await window.QuranReader.playDownloaded(Number(surah), reciter);
  }
  async function deleteDownload(key) {
    const [reciter, surah] = key.split('|');
    if (surah === 'all' && !await QuranAsk('Delete every downloaded Surah by ' + reciterTitle(reciter) + '?', '', 'Delete')) return;
    const all = packs();
    const numbers = surah === 'all' ? Object.keys(all[reciter] || {}) : [surah];
    for (const n of numbers) {
      for (const track of all[reciter]?.[n]?.tracks || []) await QuranLocalStore.remove(audioKey(reciter, n, track.ayah));
      delete all[reciter]?.[n];
      writeJson(PACKS_KEY, all);
    }
    await renderDownloads();
  }
  // Surahs saved by the earlier version become playable in Listen once all their verses are there.
  async function adoptOldDownloads() {
    if (localStorage.getItem(PACKS_KEY)) return;
    const items = (await QuranLocalStore.all()).filter(item => item.kind === 'stage3-audio');
    if (!items.length) return;
    let list;
    try { list = await cachedJson('surahs', () => QuranData.surahs()); } catch (_) { return; }
    const all = {}, groups = new Map();
    items.forEach(item => { const key = item.reciter + '|' + item.surah; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(item); });
    for (const [key, tracks] of groups) {
      const [reciter, surah] = key.split('|');
      const verses = tracks.filter(t => t.ayah > 0).map(t => t.ayah).sort((a, b) => a - b);
      const total = list.find(s => Number(s.number) === Number(surah))?.numberOfAyahs;
      if (verses.length !== total || verses.some((n, i) => n !== i + 1)) continue;
      (all[reciter] ||= {})[surah] = { size: tracks.reduce((sum, t) => sum + (t.size || 0), 0), tracks: tracks.sort((a, b) => a.ayah - b.ayah).map(t => ({ ayah: t.ayah, key: t.source || t.id, startMs: t.startMs, endMs: t.endMs })) };
      try { await saveText(Number(surah), reciter); } catch (_) {}
    }
    writeJson(PACKS_KEY, all);
  }

  function render() {
    const host = $('#stage3-view');
    if (!host) return;
    const reminder = read().reminders || {}, prayer = prayerSettings();
    const reciters = QuranData.availableReciters || [];
    const selected = reciters.some(r => r.id === profileReciter()) ? profileReciter() : 'abu-bakr-shatri';
    const tabs = [['prayer', 'Prayer times'], ['qibla', 'Qibla']];
    host.innerHTML = '<div class="s3-hero"><span class="eyebrow">PRAYER &amp; QIBLA</span><h2>Prayer times and Qibla</h2><p>Worked out on your phone from your location.</p></div>' +
      '<div class="s3-tabs" role="tablist">' + tabs.map(([id, name], i) => '<button type="button" data-s3-tab="' + id + '" aria-pressed="' + (i === 0) + '">' + name + '</button>').join('') + '</div>' +
      '<section class="s3-panel" id="s3-prayer-panel"><div class="s3-section-head"><div><span class="eyebrow">NEXT PRAYER</span><h3 id="s3-next-prayer">Set your location</h3><p id="s3-prayer-place">Times are worked out on your phone.</p></div></div><div id="s3-prayer-list"></div><button type="button" class="primary" id="s3-locate">Use my location</button><button type="button" class="secondary" data-open-notifications>Prayer reminders</button><div class="s3-download-controls"><label>Calculation method<select id="s3-method">' + Object.entries(METHODS).map(([id, m]) => '<option value="' + id + '">' + esc(m.name) + '</option>').join('') + '</select></label><label>Asr time<select id="s3-asr"><option value="1">Shafiʿi, Maliki, Hanbali</option><option value="2">Hanafi</option></select></label></div><p class="s3-status" id="s3-prayer-status" aria-live="polite">Please compare with your local mosque’s timetable.</p></section>' +
      '<section class="s3-panel hidden" id="s3-qibla-panel"><div class="s3-section-head"><div><span class="eyebrow">DIRECTION OF THE KAABA</span><h3>Qibla compass</h3><p>Allow location, then hold your phone flat.</p></div></div>' + window.QuranQibla.markup() + '</section>';
    $('#downloads-view').innerHTML = '<section class="s3-panel" id="s3-offline-panel"><div class="s3-section-head"><div><span class="eyebrow">LISTEN WITHOUT INTERNET</span><h3>Download the Quran</h3><p>Downloaded Surahs play in Listen with verses, translation, repeat and sleep timer.</p></div></div><div class="s3-download-controls"><label>Reciter<select id="s3-reciter"></select></label><label>Surah<select id="s3-surah"></select></label></div><div id="s3-download-what"></div><div class="s3-actions"><button type="button" class="primary" id="s3-download">Download Surah</button><button type="button" class="primary" id="s3-download-all">Download all Surahs</button><button type="button" class="secondary" id="s3-cancel-download">Stop download</button></div><h4>Mushaf to read</h4><div id="s3-mushaf-list"></div><p class="s3-status" id="s3-download-progress" aria-live="polite">Keep the app open while downloading.</p><h4>On this phone</h4><div id="s3-download-list"><p class="s3-empty">Loading downloads…</p></div></section>';
    $('#s3-method').value = prayer.method;
    $('#s3-asr').value = String(prayer.asr);
    ['#s3-method', '#s3-asr'].forEach(id => $(id).addEventListener('change', changePrayerSettings));
    const surahSelect = $('#s3-surah');
    cachedJson('surahs', () => QuranData.surahs()).then(list => { if (surahSelect) surahSelect.innerHTML = list.map(item => '<option value="' + item.number + '">' + item.number + '. ' + esc(item.englishName) + '</option>').join(''); }).catch(() => {});
    $('#s3-reciter').innerHTML = reciters.map(item => '<option value="' + esc(item.id) + '">' + esc(item.name) + '</option>').join('');
    $('#s3-reciter').value = reciters.some(r => r.id === selected) ? selected : (reciters[0]?.id || '');
    ['#s3-reciter', '#s3-surah'].forEach(id => $(id).addEventListener('change', describeDownloads));
    cachedJson('surahs', () => QuranData.surahs()).then(() => setTimeout(describeDownloads, 0)).catch(() => {});
    describeDownloads();
    host.addEventListener('click', onClick);
    $('#downloads-view').addEventListener('click', onClick);
    renderPrayers();
    adoptOldDownloads().then(renderDownloads).catch(() => {});
  }
  async function onClick(event) {
    const tab = event.target.closest('[data-s3-tab]');
    if (tab) {
      const selected = tab.dataset.s3Tab;
      hostTab(selected);
      return;
    }
    if (event.target.closest('#s3-find-qibla')) return window.QuranQibla.start(getPosition);
    if (event.target.closest('#s3-locate')) return locatePrayers();
    if (event.target.closest('#s3-download')) return download(false);
    if (event.target.closest('#s3-download-all')) return download(true);
    const mushaf = event.target.closest('[data-s3-mushaf]');
    if (mushaf) return downloadChosenMushaf(mushaf.dataset.s3Mushaf);
    if (event.target.closest('#s3-get-mushaf')) return pickMushaf();
    const mushafDelete = event.target.closest('[data-s3-mushaf-delete]');
    if (mushafDelete) return deleteMushaf(mushafDelete.dataset.s3MushafDelete);
    if (event.target.closest('#s3-cancel-download')) return stopDownload();
    const play = event.target.closest('[data-s3-play]');
    if (play) return playOffline(play.dataset.s3Play);
    const remove = event.target.closest('[data-s3-delete]');
    if (remove) return deleteDownload(remove.dataset.s3Delete);
  }
  function hostTab(tab) {
    ['prayer','qibla'].forEach(name => {
      $('#s3-' + name + '-panel')?.classList.toggle('hidden', name !== tab);
      $('[data-s3-tab="' + name + '"]')?.setAttribute('aria-pressed', String(name === tab));
    });
  }
  function init() {
    if ($('#stage3-view')) return;
    const section = document.createElement('section');
    section.id = 'stage3-view'; section.className = 'hidden s3-view';
    const main = document.querySelector('.main'), footer = main.querySelector(':scope > footer');
    const downloads = document.createElement('section');
    downloads.id = 'downloads-view'; downloads.className = 'hidden s3-view';
    if (footer) footer.before(section, downloads); else main.append(section, downloads);
    render();
    resumeJob().catch(() => {}).then(renderDownloads).then(repairDownloads).catch(() => {});
    document.addEventListener('viewchange', event => {
      if (event.detail === 'stage3') renderPrayers();
      else window.QuranQibla.stop();
      if (event.detail === 'downloads') renderDownloads().catch(() => {});
    });
    setInterval(() => { if (document.body.dataset.view === 'stage3') renderPrayers(); }, 30000);
  }
  window.QuranPrayer = { times: prayerTimes, upcoming: upcomingPrayers };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();