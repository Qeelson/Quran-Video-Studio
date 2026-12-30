// Every reminder in one place: one popup, one scheduler, one sound choice.
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const KEY = 'quranStudioNotify';
  const read = key => { try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch (_) { return {}; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} };
  const own = () => ({ style: 'both', tone: 'chime', repeat: 20, minutes: 2, before: 0, ayah: false, ayahTime: '07:00', ...read(KEY) });
  const plugin = () => window.Capacitor?.Plugins?.LocalNotifications || null;
  const STYLES = [['both', 'Tone and vibration'], ['tone', 'Tone only'], ['vibrate', 'Vibration only'], ['silent', 'Silent']];
  const TONES = [['chime', 'Soft chime'], ['bell', 'Bell'], ['drops', 'Water drops'], ['rising', 'Rising'], ['marimba', 'Wood taps'], ['harp', 'Harp'], ['pulse', 'Three beeps'], ['dawn', 'Calm dawn']];
  const REPEATS = [0, 10, 20, 30], MINUTES = [1, 2, 3, 5, 10];
  // Android ties a sound to a channel, so each tone has its own. A repeat choice is added to the name.
  const channel = () => {
    const s = own();
    if (s.style === 'silent') return 'qs_silent';
    const base = s.style === 'vibrate' ? 'qs_vibrate' : 'qs_' + s.tone + '_' + s.style;
    return Number(s.repeat) ? base + '_r' + s.repeat + '_' + s.minutes : base;
  };
  const options = (list, chosen, label) => list.map(v => '<option value="' + v + '"' + (Number(chosen) === v ? ' selected' : '') + '>' + label(v) + '</option>').join('');
  const hasTone = style => style === 'both' || style === 'tone';
  const play = () => new Audio('./assets/tones/' + own().tone + '.wav').play().catch(() => {});
  const PRAYER_DAYS = 10, AYAH_DAYS = 10, TEST_ID = 79999;

  // id, key, default time, title, hint, message, weekday (6 = Friday), screen to open
  const TIMED = [
    [73103, 'morning', '06:30', 'Morning Azkar', 'Every morning', 'It is a good time for your morning Azkar.', 0, 'azkar'],
    [73104, 'evening', '17:30', 'Evening Azkar', 'Every evening', 'It is a good time for your evening Azkar.', 0, 'azkar'],
    [73101, 'daily', '20:00', 'Daily Quran reading', 'Every day', 'Take a few moments for your daily Quran reading.', 0, 'quran'],
    [73102, 'friday', '09:00', 'Friday · Surah Al-Kahf', 'Every Friday', 'Make time to read Surah Al-Kahf today.', 6, 'kahf']
  ];

  // Older settings stay where they were, so nobody loses a reminder they had set.
  function get(key) {
    if (key === 'hifz') { const r = read('quranStudioStage2').reminder || {}; return { on: !!r.on, time: r.time || '06:00' }; }
    if (key === 'ayah') { const s = own(); return { on: s.ayah, time: s.ayahTime }; }
    if (key === 'prayer') return { on: !!read('quranStudioStage3').prayer?.notify };
    if (key === 'ramadan') return { on: !!read('quranStudioStage4').ramadan?.remind };
    const saved = read('quranStudioStage3').reminders || {}, row = TIMED.find(r => r[1] === key);
    return { on: !!saved[key], time: saved[key + 'Time'] || row[2] };
  }
  function set(key, on, time) {
    if (key === 'ayah') return write(KEY, { ...own(), ayah: on, ayahTime: time });
    if (key === 'hifz') { const d = read('quranStudioStage2'); write('quranStudioStage2', { ...d, reminder: { on, time } }); }
    else if (key === 'prayer') { const d = read('quranStudioStage3'); write('quranStudioStage3', { ...d, prayer: { method: 'mwl', asr: 1, ...d.prayer, notify: on } }); const box = $('#s3-prayer-notify'); if (box) box.checked = on; }
    else if (key === 'ramadan') { const d = read('quranStudioStage4'); write('quranStudioStage4', { ...d, ramadan: { ...d.ramadan, remind: on } }); const box = $('#s4-remind'); if (box) box.checked = on; }
    else { const d = read('quranStudioStage3'); write('quranStudioStage3', { ...d, reminders: { ...d.reminders, [key]: on, [key + 'Time']: time } }); }
    document.dispatchEvent(new CustomEvent('quran:stage2-updated'));
  }

  const hm = time => { const [hour, minute] = time.split(':').map(Number); return { hour, minute }; };
  const clock = date => date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  async function ayahNotices(time) {
    const list = [], now = new Date();
    for (let i = 0; i < AYAH_DAYS; i++) {
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, hm(time).hour, hm(time).minute);
      if (at <= now) continue;
      const ref = window.QuranDaily?.ref(at); if (!ref) break;
      let body = 'Open to read today’s ayah (' + ref.surah + ':' + ref.ayah + ').';
      try { const text = await window.QuranDaily.english(ref); if (text) body = text + ' (' + ref.surah + ':' + ref.ayah + ')'; } catch (_) {}
      list.push({ id: 77000 + i, title: 'Daily Ayah', body, largeBody: body, go: 'home', schedule: { at } });
    }
    return list;
  }

  async function notices() {
    const list = [], now = new Date();
    TIMED.forEach(([id, key, , title, , body, weekday, go]) => {
      const s = get(key);
      if (s.on) list.push({ id, title, body, go, schedule: { on: { ...(weekday ? { weekday } : {}), ...hm(s.time) } } });
    });
    const hifz = get('hifz');
    if (hifz.on) list.push({ id: 7301, title: 'Time for your Quran', body: 'Your memorisation and revision for today are waiting.', go: 'stage2', schedule: { on: hm(hifz.time) } });
    if (get('prayer').on) {
      const before = Number(own().before) || 0;
      for (let day = 0; day < PRAYER_DAYS; day++) {
        (window.QuranPrayer?.upcoming(day) || []).forEach((p, i) => {
          if (p.name === 'Sunrise' || !p.time) return;
          if (p.time > now) list.push({ id: 74000 + day * 6 + i, title: p.name + ' prayer', body: 'It is time for ' + p.name + ' (' + clock(p.time) + ').', go: 'stage3', schedule: { at: p.time } });
          const early = new Date(p.time - before * 60000);
          if (before && early > now) list.push({ id: 76000 + day * 6 + i, title: p.name + ' in ' + before + ' minutes', body: p.name + ' is at ' + clock(p.time) + '.', go: 'stage3', schedule: { at: early } });
        });
      }
    }
    if (get('ramadan').on) (window.QuranRamadan?.upcoming() || []).forEach(n => list.push({ ...n, go: 'stage4' }));
    const zakat = window.QuranZakat?.notice(); if (zakat) list.push(zakat);
    const ayah = get('ayah');
    if (ayah.on) list.push(...await ayahNotices(ayah.time));
    return list;
  }

  const android = n => ({
    id: n.id, title: n.title, body: n.body, ...(n.largeBody ? { largeBody: n.largeBody } : {}),
    channelId: channel(), extra: { go: n.go }, schedule: { ...n.schedule, allowWhileIdle: true }
  });

  async function allowed(ask) {
    const p = plugin(); if (!p) return false;
    let permission = await p.checkPermissions();
    if (permission.display !== 'granted' && ask) permission = await p.requestPermissions();
    return permission.display === 'granted';
  }

  // Book everything again from the saved choices. Runs one at a time so two changes cannot mix.
  let queue = Promise.resolve();
  function sync(ask) {
    queue = queue.catch(() => {}).then(async () => {
      const p = plugin(); if (!p) return 'web';
      const list = await notices();
      if (list.length && !await allowed(ask)) return 'denied';
      const pending = (await p.getPending()).notifications || [];
      if (pending.length) await p.cancel({ notifications: pending.map(n => ({ id: n.id })) });
      if (list.length) await p.schedule({ notifications: list.map(android) });
      return 'ok';
    });
    return queue;
  }

  /* ---------- the popup ---------- */
  const box = document.createElement('dialog');
  box.className = 'sleep-timer-dialog tile-dialog notify-dialog';
  box.setAttribute('aria-labelledby', 'notify-title');
  const status = message => { const node = box.querySelector('#notify-status'); if (node) node.textContent = message || ''; };

  // One short line each: name, time (only while on) and a switch.
  const row = (key, title, hint, extra) => {
    const s = get(key);
    return '<div class="notify-row' + (s.on ? ' on' : '') + '"><div class="notify-line"><label class="notify-name" for="notify-' + key + '"><b>' + title + '</b><small>' + hint + '</small></label>' +
      (s.time ? '<input type="time" class="notify-time" data-notify-time="' + key + '" value="' + s.time + '" aria-label="' + title + ' time">' : '') +
      '<input type="checkbox" role="switch" class="notify-toggle" id="notify-' + key + '" data-notify="' + key + '"' + (s.on ? ' checked' : '') + '></div>' + (extra || '') + '</div>';
  };
  const group = (title, rows) => '<section class="notify-group"><h4>' + title + '</h4><div class="notify-card">' + rows + '</div></section>';
  function render() {
    const s = own(), place = read('quranStudioStage3').place;
    const early = '<div class="notify-extra"><label class="notify-inline">Early alert<select id="notify-before">' + [0, 5, 10, 15].map(m => '<option value="' + m + '"' + (Number(s.before) === m ? ' selected' : '') + '>' + (m ? m + ' min before' : 'None') + '</option>').join('') + '</select></label></div>';
    const locate = '<div class="notify-extra notify-always"><button type="button" class="secondary" data-go="stage3">Set my location</button></div>';
    const timed = key => { const r = TIMED.find(t => t[1] === key); return row(r[1], r[3], r[4]); };
    box.innerHTML = '<div class="sleep-timer-panel"><div class="sleep-timer-heading"><div><span class="eyebrow">REMINDERS</span><h3 id="notify-title">Notifications</h3></div><button type="button" class="tile-close" aria-label="Close">✕</button></div>' +
      '<div class="notify-body">' +
      (plugin() ? '' : '<p class="notify-note">Reminders arrive in the Android app only. Your choices are saved.</p>') +
      '<div class="notify-sound"><label class="notify-inline">Sound<select id="notify-style">' + STYLES.map(([v, t]) => '<option value="' + v + '"' + (s.style === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label><button type="button" class="secondary" id="notify-test">Test</button></div>' +
      '<div class="notify-sound" id="notify-tone-row"' + (hasTone(s.style) ? '' : ' hidden') + '><label class="notify-inline">Tone<select id="notify-tone">' + TONES.map(([v, t]) => '<option value="' + v + '"' + (s.tone === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label><button type="button" class="secondary" id="notify-play" aria-label="Play tone">▶</button></div>' +
      '<div id="notify-repeat-row"' + (s.style === 'silent' ? ' hidden' : '') + '><div class="notify-sound"><label class="notify-inline">Repeat<select id="notify-repeat">' + options(REPEATS, s.repeat, v => v ? 'Every ' + v + ' seconds' : 'Ring once') + '</select></label></div>' +
      '<div class="notify-sound" id="notify-minutes-row"' + (Number(s.repeat) ? '' : ' hidden') + '><label class="notify-inline">For<select id="notify-minutes">' + options(MINUTES, s.minutes, v => v + (v > 1 ? ' minutes' : ' minute')) + '</select></label></div>' +
      '<p class="notify-note" id="notify-stop"' + (Number(s.repeat) ? '' : ' hidden') + '>Tap Stop on the reminder to end the ringing. It also stops when you open, swipe or look at your notifications.</p></div>' +
      '<p id="notify-status" role="status"></p>' +
      '<div id="notify-exact" hidden><p class="notify-note">Your phone may deliver reminders late.</p><button type="button" class="secondary" id="notify-exact-button">Allow on-time reminders</button></div>' +
      group('Prayer', row('prayer', 'Prayer times', place ? 'All five prayers' : 'Set your location first', early + (place ? '' : locate)) + row('ramadan', 'Ramadan', 'Suhoor and Iftar')) +
      group('Quran', row('ayah', 'Daily Ayah', 'Shows the verse') + timed('daily') + row('hifz', 'Hifz &amp; Plans', 'Memorise and revise') + row('friday', 'Surah Al-Kahf', 'Every Friday')) +
      group('Azkar', timed('morning') + timed('evening')) +
      '</div></div>';
    checkExact();
  }
  async function checkExact() {
    const p = plugin(); if (!p?.checkExactNotificationSetting) return;
    try { const r = await p.checkExactNotificationSetting(); const node = box.querySelector('#notify-exact'); if (node) node.hidden = r.exact_alarm === 'granted'; } catch (_) {}
  }
  async function apply(message) {
    try {
      const result = await sync(true);
      status(result === 'denied' ? 'Allow notifications for this app in your phone settings, then try again.' : result === 'web' ? 'Saved.' : message || 'Saved.');
    } catch (error) { status('Could not set the reminders: ' + error.message); }
  }
  async function test() {
    const style = own().style, p = plugin();
    if (!p) {
      if (hasTone(style)) play();
      if (style === 'both' || style === 'vibrate') navigator.vibrate?.([180, 90, 180]);
      return status('This is a preview. Reminders arrive in the Android app.');
    }
    try {
      if (!await allowed(true)) return status('Allow notifications for this app in your phone settings, then try again.');
      await p.schedule({ notifications: [android({ id: TEST_ID, title: 'Quran Studio', body: 'This is how your reminders will arrive.', go: 'home', schedule: { at: new Date(Date.now() + 3000) } })] });
      status('A test reminder will arrive in a few seconds.');
    } catch (error) { status('Could not send the test: ' + error.message); }
  }

  function open() {
    if (!box.isConnected) document.body.append(box);
    render();
    if (!box.open) box.showModal();
  }
  box.addEventListener('click', async event => {
    if (event.target === box || event.target.closest('.tile-close') || event.target.closest('[data-go]')) return box.close();
    if (event.target.closest('#notify-test')) return test();
    if (event.target.closest('#notify-play')) return play();
    if (event.target.closest('#notify-exact-button')) { try { await plugin().changeExactNotificationSetting(); } catch (_) {} checkExact(); sync(false); }
  });
  box.addEventListener('change', event => {
    const el = event.target;
    if (el.id === 'notify-style') { write(KEY, { ...own(), style: el.value }); box.querySelector('#notify-tone-row').hidden = !hasTone(el.value); box.querySelector('#notify-repeat-row').hidden = el.value === 'silent'; return apply(); }
    if (el.id === 'notify-tone') { write(KEY, { ...own(), tone: el.value }); play(); return apply(); }
    if (el.id === 'notify-repeat') { write(KEY, { ...own(), repeat: Number(el.value) }); box.querySelector('#notify-minutes-row').hidden = box.querySelector('#notify-stop').hidden = !Number(el.value); return apply(); }
    if (el.id === 'notify-minutes') { write(KEY, { ...own(), minutes: Number(el.value) }); return apply(); }
    if (el.id === 'notify-before') { write(KEY, { ...own(), before: Number(el.value) }); return apply(); }
    const key = el.dataset.notify || el.dataset.notifyTime; if (!key) return;
    const toggle = box.querySelector('[data-notify="' + key + '"]'), time = box.querySelector('[data-notify-time="' + key + '"]');
    set(key, toggle.checked, time?.value || get(key).time);
    toggle.closest('.notify-row').classList.toggle('on', toggle.checked);
    apply(toggle.checked ? 'Reminder on.' : 'Reminder off.');
  });
  document.addEventListener('click', event => { if (event.target.closest('[data-open-notifications]')) open(); });

  function openFrom(go) {
    const b = document.createElement('button');
    b.type = 'button'; b.hidden = true;
    if (go === 'kahf') { b.dataset.surah = '18'; b.dataset.ayah = '1'; } else b.dataset.go = go;
    document.body.append(b); b.click(); b.remove();
  }
  function init() {
    const grid = $('#app-grid');
    if (grid && !$('#notify-toggle')) {
      const tile = document.createElement('button');
      tile.type = 'button'; tile.id = 'notify-toggle'; tile.setAttribute('data-open-notifications', '');
      tile.innerHTML = '<svg aria-hidden="true"><use href="#i-bell"/></svg><span><b>Notifications</b><small>Reminders and sound</small></span>';
      grid.append(tile);
    }
    plugin()?.addListener('localNotificationActionPerformed', event => openFrom(event.notification?.extra?.go || 'home'));
    // Prayer times and the Daily Ayah are booked a few days ahead, so refresh them on every start.
    setTimeout(() => sync(false).catch(() => {}), 2500);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(false).catch(() => {}); });
  }
  window.QuranNotify = { open, sync };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
