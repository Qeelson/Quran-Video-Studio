/* Stage 3: Qibla, reading reminders and offline recitation downloads. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const STORE_KEY = 'quranStudioStage3';
  const KAABA = { lat: 21.4225, lon: 39.8262 };
  const NOTIFY_IDS = [73101, 73102];
  let location = null, bearing = null, heading = null, orientationHandler = null;
  let playing = null, downloadCancelled = false;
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
    const nativeGeo = window.Capacitor?.Plugins?.Geolocation || null;
    if (!nativeGeo && !navigator.geolocation) { setStatus('Location is not supported by this browser.', true); return; }
    setStatus('Requesting your location…');
    try {
      let position;
      if (nativeGeo) {
        let permission = await nativeGeo.checkPermissions();
        if (permission.location !== 'granted' && permission.coarseLocation !== 'granted') permission = await nativeGeo.requestPermissions();
        if (permission.location !== 'granted' && permission.coarseLocation !== 'granted') throw new Error('Location permission was not granted.');
        position = await nativeGeo.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 });
      } else {
        position = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }));
      }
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
    const daily = $('#s3-daily-enabled').checked, friday = $('#s3-friday-enabled').checked;
    const dailyTime = $('#s3-daily-time').value || '20:00', fridayTime = $('#s3-friday-time').value || '09:00';
    const settings = { daily, friday, dailyTime, fridayTime };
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
      const notifications = [];
      if (daily) {
        const [hour, minute] = dailyTime.split(':').map(Number);
        notifications.push({ id: NOTIFY_IDS[0], title: 'Your daily Quran reading', body: 'Take a few moments for your daily Quran reading.', schedule: { on: { hour, minute } } });
      }
      if (friday) {
        const [hour, minute] = fridayTime.split(':').map(Number);
        notifications.push({ id: NOTIFY_IDS[1], title: 'Surah Al-Kahf', body: 'Make time to read Surah Al-Kahf today.', schedule: { on: { weekday: 6, hour, minute } } });
      }
      if (notifications.length) await plugin.schedule({ notifications });
      if (status) status.textContent = 'Reminder schedule saved on Android.';
    } catch (error) {
      if (status) status.textContent = 'Could not schedule reminders: ' + error.message;
    }
  }
  function selectedReciter() {
    const profile = (() => { try { return JSON.parse(localStorage.getItem('quranStudioProfile') || '{}'); } catch (_) { return {}; } })();
    return $('#s3-reciter')?.value || profile.reciter || 'abu-bakr-shatri';
  }
  function audioKey(reciter, surah, ayah) { return 'stage3-audio-' + reciter + '-' + surah + '-' + ayah; }
  async function downloadSurah() {
    const surah = Number($('#s3-surah')?.value || 1), reciter = selectedReciter();
    const button = $('#s3-download');
    button.disabled = true; downloadCancelled = false;
    $('#s3-download-progress').textContent = 'Preparing recitation…';
    try {
      const pack = await QuranData.recitation(surah, reciter);
      const tracks = [...(pack.bismillah ? [pack.bismillah] : []), ...(pack.ayahs || [])];
      if (!tracks.length) throw new Error('No audio tracks are available for this Surah and reciter.');
      let savedCount = 0;
      const holders = new Map();
      for (const track of tracks) {
        if (downloadCancelled) break;
        const ayah = Number(track.numberInSurah);
        const id = audioKey(reciter, surah, ayah);
        let source = holders.get(track.audioUrl), blob = null;
        if (!source) {
          const response = await fetch(track.audioUrl, { cache: 'no-store' });
          if (!response.ok) throw new Error('Audio download failed for ayah ' + ayah + ' (' + response.status + ').');
          blob = await response.blob();
          if (!blob.size) throw new Error('The audio file for ayah ' + ayah + ' was empty.');
        }
        await QuranLocalStore.put({ id, kind: 'stage3-audio', reciter, surah, ayah, name: 'Surah ' + surah + ' · Ayah ' + ayah, mimeType: blob?.type || 'audio/mpeg', size: blob?.size || 0, updatedAt: Date.now(), blob, source: source || null, startMs: track.segmentStartMs ?? null, endMs: track.segmentEndMs ?? null });
        if (!source) holders.set(track.audioUrl, id);
        savedCount++;
        $('#s3-download-progress').textContent = 'Downloaded ' + savedCount + ' of ' + tracks.length + ' ayahs…';
      }
      $('#s3-download-progress').textContent = downloadCancelled ? 'Download stopped. ' + savedCount + ' ayahs saved.' : 'Surah downloaded: ' + savedCount + ' audio files saved offline.';
      await renderDownloads();
    } catch (error) {
      $('#s3-download-progress').textContent = 'Download incomplete: ' + error.message + ' Any completed ayahs remain saved.';
    } finally { button.disabled = false; }
  }
  async function renderDownloads() {
    const host = $('#s3-download-list');
    if (!host || !window.QuranLocalStore) return;
    const items = (await QuranLocalStore.all()).filter(item => item.kind === 'stage3-audio')
      .sort((a,b) => a.surah - b.surah || a.ayah - b.ayah || a.reciter.localeCompare(b.reciter));
    if (!items.length) { host.innerHTML = '<p class="s3-empty">No recitations downloaded yet.</p>'; return; }
    const groups = new Map();
    items.forEach(item => { const key = item.reciter + ':' + item.surah; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(item); });
    host.innerHTML = [...groups.entries()].map(([key, tracks]) => {
      const [reciter, surah] = key.split(':');
      const size = tracks.reduce((sum, item) => sum + (item.size || 0), 0);
      return '<article class="s3-download-row"><div><b>Surah ' + esc(surah) + '</b><small>' + tracks.length + ' ayahs · ' + (size / 1048576).toFixed(1) + ' MB · ' + esc(QuranData.availableReciters.find(r => r.id === reciter)?.name || reciter) + '</small></div><div class="s3-actions"><button type="button" class="secondary" data-s3-play="' + esc(key) + '">Play offline</button><button type="button" class="secondary" data-s3-delete="' + esc(key) + '">Delete</button></div></article>';
    }).join('');
  }
  function stopOfflinePlayback() {
    if (playing?.audio) { playing.audio.pause(); playing.audio.onended = null; playing.audio.ontimeupdate = null; playing.audio.onloadedmetadata = null; playing.audio.onerror = null; playing.audio.src = ''; }
    if (playing?.url) URL.revokeObjectURL(playing.url);
    playing = null;
    const status = $('#s3-play-status'); if (status) status.textContent = 'Offline playback stopped.';
  }
  async function playOffline(key) {
    stopOfflinePlayback();
    const [reciter, surah] = key.split(':');
    const tracks = (await QuranLocalStore.all()).filter(item => item.kind === 'stage3-audio' && item.reciter === reciter && Number(item.surah) === Number(surah)).sort((a,b) => a.ayah - b.ayah);
    if (!tracks.length) return;
    const blobs = new Map(tracks.filter(item => item.blob).map(item => [item.id, item.blob]));
    const audio = new Audio();
    playing = { tracks, index: 0, audio, url: null, source: null };
    const say = message => { const node = $('#s3-play-status'); if (node) node.textContent = message; };
    const next = () => {
      if (!playing || playing.audio !== audio) return;
      if (playing.index >= playing.tracks.length) { stopOfflinePlayback(); say('Surah playback finished.'); return; }
      const item = playing.tracks[playing.index++];
      const source = item.blob ? item.id : item.source;
      const start = Number.isFinite(item.startMs) ? item.startMs / 1000 : 0;
      const end = Number.isFinite(item.endMs) ? item.endMs / 1000 : null;
      let finished = false;
      const advance = () => { if (finished) return; finished = true; next(); };
      audio.onended = advance;
      audio.ontimeupdate = () => { if (end !== null && audio.currentTime >= end) advance(); };
      audio.onerror = () => say('Could not play saved audio for ayah ' + item.ayah + '.');
      const begin = () => {
        audio.currentTime = start;
        say('Playing Surah ' + item.surah + ', ayah ' + item.ayah + ' offline.');
        audio.play().catch(error => say('Playback needs a tap to start: ' + error.message));
      };
      if (playing.source === source) { begin(); return; }
      const blob = blobs.get(source);
      if (!blob) { say('The saved audio for ayah ' + item.ayah + ' is missing. Delete and download this Surah again.'); return; }
      if (playing.url) URL.revokeObjectURL(playing.url);
      playing.url = URL.createObjectURL(blob);
      playing.source = source;
      audio.onloadedmetadata = begin;
      audio.src = playing.url;
    };
    next();
  }
  async function deleteDownload(key) {
    const [reciter, surah] = key.split(':');
    const items = (await QuranLocalStore.all()).filter(item => item.kind === 'stage3-audio' && item.reciter === reciter && Number(item.surah) === Number(surah));
    items.forEach(item => { if (playing?.tracks.some(track => track.id === item.id)) stopOfflinePlayback(); });
    for (const item of items) await QuranLocalStore.remove(item.id);
    await renderDownloads();
  }
  function render() {
    const host = $('#stage3-view');
    if (!host) return;
    const reminder = read().reminders || {};
    const reciters = QuranData.availableReciters || [];
    const profile = (() => { try { return JSON.parse(localStorage.getItem('quranStudioProfile') || '{}'); } catch (_) { return {}; } })();
    const selected = reciters.some(r => r.id === profile.reciter) ? profile.reciter : 'abu-bakr-shatri';
    host.innerHTML = '<div class="s3-hero"><span class="eyebrow">PHONE FEATURES</span><h2>Make Quran Studio part of your daily routine</h2><p>Find the Qibla, set reading reminders and keep recitations available offline.</p></div>' +
      '<div class="s3-tabs" role="tablist"><button type="button" data-s3-tab="qibla" aria-pressed="true">Qibla</button><button type="button" data-s3-tab="reminders" aria-pressed="false">Reminders</button><button type="button" data-s3-tab="offline" aria-pressed="false">Offline audio</button></div>' +
      '<section class="s3-panel" id="s3-qibla-panel"><div class="s3-section-head"><div><span class="eyebrow">DIRECTION OF THE KAABA</span><h3>Qibla compass</h3><p>Allow location and compass access, then hold your phone flat.</p></div></div><div class="s3-compass-wrap"><div class="s3-compass"><span class="s3-north">N</span><span class="s3-east">E</span><span class="s3-south">S</span><span class="s3-west">W</span><div class="s3-needle" id="s3-compass-needle"><span>▲</span></div></div><div><b id="s3-bearing">Not calculated</b><small id="s3-heading">Compass not active</small><small id="s3-location">Your location is used only to calculate the direction.</small></div></div><button type="button" class="primary" id="s3-find-qibla">Find Qibla direction</button><p class="s3-status" id="s3-qibla-status" aria-live="polite">Your location is not requested until you tap the button.</p></section>' +
      '<section class="s3-panel hidden" id="s3-reminders-panel"><div class="s3-section-head"><div><span class="eyebrow">BUILD A CONSISTENT HABIT</span><h3>Reading reminders</h3><p>Choose when Quran Studio should remind you.</p></div></div><label class="s3-setting"><span><b>Daily Quran reading</b><small>A gentle daily reminder to read.</small></span><input type="checkbox" id="s3-daily-enabled" ' + (reminder.daily ? 'checked' : '') + '></label><label class="s3-time">Daily reminder time<input type="time" id="s3-daily-time" value="' + esc(reminder.dailyTime || '20:00') + '"></label><label class="s3-setting"><span><b>Friday · Surah Al-Kahf</b><small>A weekly reminder every Friday.</small></span><input type="checkbox" id="s3-friday-enabled" ' + (reminder.friday ? 'checked' : '') + '></label><label class="s3-time">Friday reminder time<input type="time" id="s3-friday-time" value="' + esc(reminder.fridayTime || '09:00') + '"></label><button type="button" class="primary" id="s3-save-reminders">Save reminders</button><p class="s3-status" id="s3-reminder-status" aria-live="polite">On Android, reminders can be delivered when the app is closed.</p></section>' +
      '<section class="s3-panel hidden" id="s3-offline-panel"><div class="s3-section-head"><div><span class="eyebrow">LISTEN WITHOUT INTERNET</span><h3>Download recitations</h3><p>Download one Surah at a time. Audio is stored on this device.</p></div></div><div class="s3-download-controls"><label>Surah<select id="s3-surah"></select></label><label>Reciter<select id="s3-reciter"></select></label></div><div class="s3-actions"><button type="button" class="primary" id="s3-download">Download Surah</button><button type="button" class="secondary" id="s3-cancel-download">Stop download</button></div><p class="s3-status" id="s3-download-progress" aria-live="polite">Choose a Surah and reciter to begin.</p><p class="s3-status" id="s3-play-status" aria-live="polite"></p><h4>Saved recitations</h4><div id="s3-download-list"><p class="s3-empty">Loading downloads…</p></div></section>';
    const surahSelect = $('#s3-surah');
    QuranData.surahs().then(list => { if (surahSelect) surahSelect.innerHTML = list.map(item => '<option value="' + item.number + '">' + item.number + '. ' + esc(item.englishName) + '</option>').join(''); }).catch(() => {});
    $('#s3-reciter').innerHTML = reciters.map(item => '<option value="' + esc(item.id) + '">' + esc(item.name) + '</option>').join('');
    $('#s3-reciter').value = reciters.some(r => r.id === selected) ? selected : (reciters[0]?.id || '');
    host.addEventListener('click', onClick);
    renderDownloads().catch(() => {});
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
    if (event.target.closest('#s3-download')) return downloadSurah();
    if (event.target.closest('#s3-cancel-download')) { downloadCancelled = true; return; }
    const play = event.target.closest('[data-s3-play]');
    if (play) return playOffline(play.dataset.s3Play);
    const remove = event.target.closest('[data-s3-delete]');
    if (remove) return deleteDownload(remove.dataset.s3Delete);
  }
  function hostTab(tab) {
    ['qibla','reminders','offline'].forEach(name => {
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
      if (event.detail === 'stage3') { renderDownloads().catch(() => {}); }
      else stopCompass();
    });
    window.addEventListener('quranstorechange', () => { if (document.body.dataset.view === 'stage3') renderDownloads().catch(() => {}); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();