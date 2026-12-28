/* Stage 3: Qibla, reading reminders and offline recitation downloads. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const STORE_KEY = 'quranStudioStage3';
  const KAABA = { lat: 21.4225, lon: 39.8262 };
  const NOTIFY_IDS = [73101, 73102, 73103, 73104];
  // id, setting, default time, title, label, message, weekday (6 = Friday)
  const REMINDERS = [
    [73101, 'daily', '20:00', 'Daily Quran reading', 'A gentle daily reminder to read.', 'Take a few moments for your daily Quran reading.'],
    [73103, 'morning', '06:30', 'Morning Azkar', 'Remember Allah as the day begins.', 'It is a good time for your morning Azkar.'],
    [73104, 'evening', '17:30', 'Evening Azkar', 'Remember Allah as the day ends.', 'It is a good time for your evening Azkar.'],
    [73102, 'friday', '09:00', 'Friday · Surah Al-Kahf', 'A weekly reminder every Friday.', 'Make time to read Surah Al-Kahf today.', 6]
  ];
  let location = null, bearing = null, heading = null, orientationHandler = null;
  let downloadCancelled = false;
  const read = () => { try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch (_) { return {}; } };
  const save = value => { try { localStorage.setItem(STORE_KEY, JSON.stringify({ ...read(), ...value })); } catch (_) {} };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const radians = degrees => degrees * Math.PI / 180;
  const degrees = radiansValue => radiansValue * 180 / Math.PI;
  function qiblaBearing(lat, lon) {
    const p1 = radians(lat), p2 = radians(KAABA.lat), dl = radians(KAABA.lon - lon);
    const y = Math.sin(dl), x = Math.cos(p1) * Math.tan(p2) - Math.sin(p1) * Math.cos(dl);
    return (degrees(Math.atan2(y, x)) + 360) % 360;
  }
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
  // Android delivers reminders with the app closed, so the coming days are booked in advance.
  async function schedulePrayers() {
    const settings = prayerSettings(), place = read().place, plugin = nativeNotifications();
    const status = message => say('#s3-prayer-status', message);
    if (!plugin) { if (settings.notify) status('Prayer notifications need the Android app.'); return; }
    try {
      await plugin.cancel({ notifications: Array.from({ length: PRAYER_DAYS * 6 }, (_, i) => ({ id: PRAYER_IDS + i })) });
      if (!settings.notify) { status('Prayer notifications are off.'); return; }
      if (!place) throw new Error('Set your location first.');
      let permission = await plugin.checkPermissions();
      if (permission.display !== 'granted') permission = await plugin.requestPermissions();
      if (permission.display !== 'granted') throw new Error('Notification permission was not granted.');
      const notifications = [], now = new Date();
      for (let day = 0; day < PRAYER_DAYS; day++) {
        prayerTimes(new Date(now.getFullYear(), now.getMonth(), now.getDate() + day), place, settings.method, settings.asr).forEach((p, i) => {
          if (p.name !== 'Sunrise' && p.time > now) notifications.push({ id: PRAYER_IDS + day * 6 + i, title: p.name + ' prayer', body: 'It is time for ' + p.name + ' (' + clock(p.time) + ').', schedule: { at: p.time, allowWhileIdle: true } });
        });
      }
      await plugin.schedule({ notifications });
      status('Notifications are set for the next ' + PRAYER_DAYS + ' days. Open the app now and then to keep them going. Your phone may deliver them a few minutes late.');
    } catch (error) { status('Could not set prayer notifications: ' + error.message); }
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
    save({ prayer: { method: $('#s3-method').value, asr: Number($('#s3-asr').value), notify: $('#s3-prayer-notify').checked } });
    renderPrayers();
    schedulePrayers();
  }

  function setStatus(message, error = false) {
    const host = $('#s3-qibla-status');
    if (host) { host.textContent = message; host.dataset.error = String(error); }
  }
  function stopCompass() {
    if (orientationHandler) window.removeEventListener('deviceorientationabsolute', orientationHandler, true);
    if (orientationHandler) window.removeEventListener('deviceorientation', orientationHandler, true);
    orientationHandler = null;
  }
  function renderCompass() {
    const dial = $('#s3-compass-needle');
    const readout = $('#s3-heading');
    if (dial && bearing !== null) dial.style.transform = 'rotate(' + (bearing - (heading ?? 0)) + 'deg)';
    if (readout) readout.textContent = heading === null ? 'Compass not available' : 'Phone heading ' + Math.round(heading) + '°';
  }
  async function startCompass() {
    setStatus('Requesting your location…');
    try {
      const position = await getPosition();
      location = { lat: position.coords.latitude, lon: position.coords.longitude };
      bearing = qiblaBearing(location.lat, location.lon);
      $('#s3-bearing').textContent = Math.round(bearing) + '° from true north';
      $('#s3-location').textContent = 'Location accuracy: about ' + Math.round(position.coords.accuracy) + ' metres';
      renderCompass();
      try {
        if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
          const permission = await DeviceOrientationEvent.requestPermission();
          if (permission !== 'granted') throw new Error('Compass permission was not granted.');
        }
        stopCompass();
        orientationHandler = event => {
          const value = Number.isFinite(event.webkitCompassHeading) ? event.webkitCompassHeading :
            (event.absolute && Number.isFinite(event.alpha) ? (360 - event.alpha + (screen.orientation?.angle || 0)) % 360 : null);
          if (value !== null) { heading = (value + 360) % 360; renderCompass(); }
        };
        window.addEventListener('deviceorientationabsolute', orientationHandler, true);
        window.addEventListener('deviceorientation', orientationHandler, true);
        setStatus('Qibla direction calculated. Hold your phone flat and calibrate the compass if needed.');
      } catch (error) {
        setStatus('Qibla bearing is ready, but compass access is unavailable: ' + error.message, true);
      }
    } catch (error) { setStatus('Could not get your location: ' + error.message, true); }
  }
  function nativeNotifications() { return window.Capacitor?.Plugins?.LocalNotifications || null; }
  async function saveReminders() {
    const settings = {};
    REMINDERS.forEach(([, key, fallback]) => {
      settings[key] = $('#s3-' + key + '-enabled').checked;
      settings[key + 'Time'] = $('#s3-' + key + '-time').value || fallback;
    });
    save({ reminders: settings });
    const plugin = nativeNotifications();
    const status = $('#s3-reminder-status');
    if (!plugin) {
      if (status) status.textContent = 'Scheduled reminders require the Android app. These preferences are saved on this device.';
      return;
    }
    try {
      let permission = await plugin.checkPermissions();
      if (permission.display !== 'granted') permission = await plugin.requestPermissions();
      if (permission.display !== 'granted') throw new Error('Notification permission was not granted.');
      await plugin.cancel({ notifications: NOTIFY_IDS.map(id => ({ id })) });
      const notifications = REMINDERS.filter(([, key]) => settings[key]).map(([id, key, , title, , body, weekday]) => {
        const [hour, minute] = settings[key + 'Time'].split(':').map(Number);
        return { id, title, body, schedule: { on: { ...(weekday ? { weekday } : {}), hour, minute }, allowWhileIdle: true } };
      });
      if (notifications.length) await plugin.schedule({ notifications });
      if (status) status.textContent = 'Reminder schedule saved on Android.';
    } catch (error) {
      if (status) status.textContent = 'Could not schedule reminders: ' + error.message;
    }
  }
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
  async function saveSurah(surah, reciter, progress) {
    await saveText(surah, reciter);
    if (packs()[reciter]?.[surah]) return;
    const pack = await QuranData.recitation(surah, reciter);
    const tracks = [...(pack.bismillah ? [pack.bismillah] : []), ...(pack.ayahs || [])];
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
    async downloaded(reciter) { return new Set(Object.keys(packs()[reciter] || {}).map(Number)); },
    saved: reciter => Object.keys(packs()[reciter] || {}).length,
    has: (reciter, surah) => !!packs()[reciter]?.[surah]
  };

  let downloading = false;
  // A message with a percentage in it also gets a loading bar, wherever it is shown.
  window.QuranBar = (node, message) => {
    if (!node) return;
    const percent = /(\d+)%/.exec(message || '');
    node.textContent = message || '';
    node.classList.toggle('dl-bar', !!percent);
    if (percent) node.style.setProperty('--p', percent[1]);
  };
  const say = (selector, message) => QuranBar($(selector), message);
  async function download(wholeQuran, chosen, agreed, number) {
    if (downloading) return;
    const reciter = chosen || $('#s3-reciter').value || profileReciter();
    const report = message => say('#s3-download-progress', message);
    if (wholeQuran && !agreed && !await QuranAsk('Download the whole Quran by ' + reciterTitle(reciter) + '?', 'This can use about 0.5–1.5 GB of storage and data. Wi-Fi is best.', 'Download')) return;
    if (downloading) return;
    downloading = true; downloadCancelled = false;
    $('#s3-download').disabled = $('#s3-download-all').disabled = $('#s3-download-mushaf').disabled = true;
    let lock = null, finished = 0, list = [], ok = false;
    try {
      try { await navigator.storage?.persist?.(); } catch (_) {}
      try { lock = await navigator.wakeLock?.request('screen'); } catch (_) {}
      list = wholeQuran ? (await QuranData.surahsForReciter(reciter)).map(s => Number(s.number)) : [Number(number || $('#s3-surah').value || 1)];
      if (!list.length) throw new Error('This reciter has no Surahs to download.');
      // The whole Quran counts longer Surahs for more, and keeps the last 5% for the Mushaf pages.
      const surahs = wholeQuran ? await QuranData.surahsForReciter(reciter) : [];
      const weight = surah => Number(surahs.find(s => Number(s.number) === surah)?.numberOfAyahs) || 1;
      const total = list.reduce((sum, surah) => sum + weight(surah), 0);
      let before = 0;
      for (const surah of list) {
        if (downloadCancelled) break;
        const title = wholeQuran ? 'Surah ' + surah + ' (' + (finished + 1) + ' of ' + list.length + ')' : 'Surah ' + surah;
        const show = percent => report('Downloading ' + (wholeQuran ? Math.floor((before + weight(surah) * percent / 100) / total * 95) : percent) + '% · ' + title);
        show(0);
        await saveSurah(surah, reciter, show);
        if (!wholeQuran) show(100);
        before += weight(surah);
        finished++;
        if (wholeQuran) await renderDownloads();
      }
      if (wholeQuran && !downloadCancelled) await window.QuranMushaf?.downloadAll((done, total) => report('Downloading ' + (95 + Math.floor(done / total * 5)) + '% · Mushaf pages'), () => downloadCancelled, QuranData.textEditionForReciter(reciter) || 'hafs');
      report(downloadCancelled ? 'Stopped. ' + finished + ' Surah(s) are ready. Tap download again to continue.'
        : finished + ' Surah(s) ready to play without internet.');
      ok = !downloadCancelled;
    } catch (error) {
      report(downloadCancelled ? 'Stopped. ' + finished + ' Surah(s) are ready. Tap download again to continue.'
        : 'Download paused after ' + finished + ' Surah(s): ' + error.message + ' Check your connection and free space, then tap download again to continue.');
    } finally {
      downloading = false;
      document.dispatchEvent(new CustomEvent('quran:download-progress', { detail: null }));
      try { await lock?.release(); } catch (_) {}
      $('#s3-download').disabled = $('#s3-download-all').disabled = $('#s3-download-mushaf').disabled = false;
      await renderDownloads();
    }
    return ok;
  }
  // The pages and their text, without any audio, for reading with no internet.
  async function downloadMushaf(chosen, agreed) {
    if (downloading) return;
    const reciter = chosen || $('#s3-reciter').value || profileReciter();
    const report = message => say('#s3-download-progress', message);
    const edition = QuranData.textEditionForReciter(reciter);
    if (!edition) return report('There is no Mushaf to download for this reciter\'s riwayah yet.');
    if (!agreed && !await QuranAsk('Download the Mushaf for reading without internet?', (edition === 'hafs' ? 'This uses about 100 MB.' : 'This uses a few MB.') + ' Wi-Fi is best.', 'Download')) return;
    if (downloading) return;
    downloading = true; downloadCancelled = false;
    const buttons = ['#s3-download', '#s3-download-all', '#s3-download-mushaf'].map(id => $(id));
    buttons.forEach(button => button.disabled = true);
    let lock = null, ok = false;
    try {
      try { await navigator.storage?.persist?.(); } catch (_) {}
      try { lock = await navigator.wakeLock?.request('screen'); } catch (_) {}
      for (let surah = 1; surah <= 114 && !downloadCancelled; surah++) {
        report('Downloading ' + Math.floor((surah - 1) / 114 * 20) + '% · Mushaf text');
        await saveText(surah, reciter);
      }
      if (!downloadCancelled) await window.QuranMushaf.downloadAll((done, total) => report('Downloading ' + (20 + Math.floor(done / total * 80)) + '% · Mushaf pages'), () => downloadCancelled, edition);
      report(downloadCancelled ? 'Stopped. Tap Download Mushaf only again to continue.' : 'The Mushaf is ready to read without internet.');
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
  async function estimate(reciter) {
    try {
      const signal = () => AbortSignal.timeout?.(15000);
      const bytesOf = async url => {
        const response = await fetch(url, { method: 'HEAD', signal: signal() });
        const length = Number(response.headers.get('content-length'));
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
          bytes += await bytesOf(tracks[0].audioUrl);
          letters += text.reduce((sum, verse) => sum + count(verse), 0);
        } else {
          const sample = tracks.filter((_, i) => i % 6 === 0);
          const sizes = await Promise.all(sample.map(t => bytesOf(t.audioUrl)));
          bytes += sizes.reduce((sum, n) => sum + n, 0);
          letters += sample.reduce((sum, t) => sum + count(text.find(v => Number(v.numberInSurah) === Number(t.numberInSurah))), 0);
        }
      }
      return letters ? Math.round(bytes / letters * 330000 * available.length / 114) : null;
    } catch (_) { return null; }
  }
  window.QuranDownloads = {
    mushaf: reciter => downloadMushaf(reciter, true),
    audio: reciter => download(true, reciter, true),
    estimate, reciter: profileReciter,
    surah: (reciter, number) => download(false, reciter, true, number),
    remove: (reciter, what) => deleteDownload(reciter + '|' + what),
    busy: () => downloading,
    stop: () => { downloadCancelled = true; }
  };

  async function renderDownloads() {
    const host = $('#s3-download-list');
    if (!host) return;
    const open = new Set([...host.querySelectorAll('details[open]')].map(d => d.dataset.reciter));
    const groups = Object.entries(packs()).filter(([, surahs]) => Object.keys(surahs).length);
    if (!groups.length) { host.innerHTML = '<p class="s3-empty">Nothing downloaded yet.</p>'; return; }
    let names = [];
    try { names = await cachedJson('surahs', () => QuranData.surahs()); } catch (_) {}
    const title = n => names.find(s => Number(s.number) === Number(n))?.englishName || 'Surah ' + n;
    host.innerHTML = groups.map(([reciter, surahs]) => {
      const numbers = Object.keys(surahs).map(Number).sort((a, b) => a - b);
      const size = numbers.reduce((sum, n) => sum + (surahs[n].size || 0), 0);
      return '<details class="s3-reciter-group" data-reciter="' + esc(reciter) + '"' + (open.has(reciter) || groups.length === 1 ? ' open' : '') + '><summary><b>' + esc(reciterTitle(reciter)) + '</b><small>' + numbers.length + ' of 114 Surahs · ' + (size / 1048576).toFixed(1) + ' MB</small></summary>' +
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
    const tabs = [['prayer', 'Prayer times'], ['qibla', 'Qibla'], ['reminders', 'Reminders'], ['offline', 'Offline Quran']];
    host.innerHTML = '<div class="s3-hero"><span class="eyebrow">PHONE FEATURES</span><h2>Make Quran Studio part of your daily routine</h2><p>Prayer times, Qibla, reminders and the Quran without internet.</p></div>' +
      '<div class="s3-tabs" role="tablist">' + tabs.map(([id, name], i) => '<button type="button" data-s3-tab="' + id + '" aria-pressed="' + (i === 0) + '">' + name + '</button>').join('') + '</div>' +
      '<section class="s3-panel" id="s3-prayer-panel"><div class="s3-section-head"><div><span class="eyebrow">NEXT PRAYER</span><h3 id="s3-next-prayer">Set your location</h3><p id="s3-prayer-place">Times are worked out on your phone.</p></div></div><div id="s3-prayer-list"></div><button type="button" class="primary" id="s3-locate">Use my location</button><label class="s3-setting"><span><b>Notify me at prayer times</b><small>Android app only.</small></span><input type="checkbox" id="s3-prayer-notify" ' + (prayer.notify ? 'checked' : '') + '></label><div class="s3-download-controls"><label>Calculation method<select id="s3-method">' + Object.entries(METHODS).map(([id, m]) => '<option value="' + id + '">' + esc(m.name) + '</option>').join('') + '</select></label><label>Asr time<select id="s3-asr"><option value="1">Shafiʿi, Maliki, Hanbali</option><option value="2">Hanafi</option></select></label></div><p class="s3-status" id="s3-prayer-status" aria-live="polite">Please compare with your local mosque’s timetable.</p></section>' +
      '<section class="s3-panel hidden" id="s3-qibla-panel"><div class="s3-section-head"><div><span class="eyebrow">DIRECTION OF THE KAABA</span><h3>Qibla compass</h3><p>Allow location and compass access, then hold your phone flat.</p></div></div><div class="s3-compass-wrap"><div class="s3-compass"><span class="s3-north">N</span><span class="s3-east">E</span><span class="s3-south">S</span><span class="s3-west">W</span><div class="s3-needle" id="s3-compass-needle"><span>▲</span></div></div><div><b id="s3-bearing">Not calculated</b><small id="s3-heading">Compass not active</small><small id="s3-location">Your location stays on this phone.</small></div></div><button type="button" class="primary" id="s3-find-qibla">Find Qibla direction</button><p class="s3-status" id="s3-qibla-status" aria-live="polite">Tap the button to start the compass.</p></section>' +
      '<section class="s3-panel hidden" id="s3-reminders-panel"><div class="s3-section-head"><div><span class="eyebrow">BUILD A CONSISTENT HABIT</span><h3>Reminders</h3><p>Choose when Quran Studio should remind you.</p></div></div>' +
      REMINDERS.map(([, key, fallback, title, hint]) => '<label class="s3-setting"><span><b>' + title + '</b><small>' + hint + '</small></span><input type="checkbox" id="s3-' + key + '-enabled" ' + (reminder[key] ? 'checked' : '') + '></label><label class="s3-time">Time<input type="time" id="s3-' + key + '-time" value="' + esc(reminder[key + 'Time'] || fallback) + '"></label>').join('') +
      '<button type="button" class="primary" id="s3-save-reminders">Save reminders</button><p class="s3-status" id="s3-reminder-status" aria-live="polite">On Android, reminders can be delivered when the app is closed.</p></section>' +
      '<section class="s3-panel hidden" id="s3-offline-panel"><div class="s3-section-head"><div><span class="eyebrow">LISTEN WITHOUT INTERNET</span><h3>Download the Quran</h3><p>Downloaded Surahs play in Listen with verses, translation, repeat and sleep timer.</p></div></div><div class="s3-download-controls"><label>Reciter<select id="s3-reciter"></select></label><label>Surah<select id="s3-surah"></select></label></div><div class="s3-actions"><button type="button" class="primary" id="s3-download">Download Surah</button><button type="button" class="primary" id="s3-download-all">Download whole Quran</button><button type="button" class="secondary" id="s3-download-mushaf">Download Mushaf only</button><button type="button" class="secondary" id="s3-cancel-download">Stop download</button></div><p class="s3-status" id="s3-download-progress" aria-live="polite">Keep the app open while downloading.</p><h4>On this phone</h4><div id="s3-download-list"><p class="s3-empty">Loading downloads…</p></div></section>';
    $('#s3-method').value = prayer.method;
    $('#s3-asr').value = String(prayer.asr);
    ['#s3-method', '#s3-asr', '#s3-prayer-notify'].forEach(id => $(id).addEventListener('change', changePrayerSettings));
    const surahSelect = $('#s3-surah');
    cachedJson('surahs', () => QuranData.surahs()).then(list => { if (surahSelect) surahSelect.innerHTML = list.map(item => '<option value="' + item.number + '">' + item.number + '. ' + esc(item.englishName) + '</option>').join(''); }).catch(() => {});
    $('#s3-reciter').innerHTML = reciters.map(item => '<option value="' + esc(item.id) + '">' + esc(item.name) + '</option>').join('');
    $('#s3-reciter').value = reciters.some(r => r.id === selected) ? selected : (reciters[0]?.id || '');
    host.addEventListener('click', onClick);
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
    if (event.target.closest('#s3-find-qibla')) return startCompass();
    if (event.target.closest('#s3-save-reminders')) return saveReminders();
    if (event.target.closest('#s3-locate')) return locatePrayers();
    if (event.target.closest('#s3-download')) return download(false);
    if (event.target.closest('#s3-download-all')) return download(true);
    if (event.target.closest('#s3-download-mushaf')) return downloadMushaf();
    if (event.target.closest('#s3-cancel-download')) { downloadCancelled = true; return; }
    const play = event.target.closest('[data-s3-play]');
    if (play) return playOffline(play.dataset.s3Play);
    const remove = event.target.closest('[data-s3-delete]');
    if (remove) return deleteDownload(remove.dataset.s3Delete);
  }
  function hostTab(tab) {
    ['prayer','qibla','reminders','offline'].forEach(name => {
      $('#s3-' + name + '-panel')?.classList.toggle('hidden', name !== tab);
      $('[data-s3-tab="' + name + '"]')?.setAttribute('aria-pressed', String(name === tab));
    });
  }
  function init() {
    if ($('#stage3-view')) return;
    const section = document.createElement('section');
    section.id = 'stage3-view'; section.className = 'hidden s3-view';
    const main = document.querySelector('.main'), footer = main.querySelector(':scope > footer');
    if (footer) footer.before(section); else main.append(section);
    render();
    document.addEventListener('viewchange', event => {
      if (event.detail === 'stage3') { renderPrayers(); renderDownloads().catch(() => {}); }
      else stopCompass();
    });
    setInterval(() => { if (document.body.dataset.view === 'stage3') renderPrayers(); }, 30000);
    if (prayerSettings().notify) schedulePrayers();
  }
  window.QuranPrayer = { times: prayerTimes };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();