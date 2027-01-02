// Share a verse as a picture, the About popup, and the Android "update available" notice.
(() => {
  const $ = s => document.querySelector(s);

  /* ---------- share a verse as a picture ---------- */
  function wrap(ctx, text, width) {
    const lines = []; let line = '';
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const next = line ? line + ' ' + word : word;
      if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  }
  // Backgrounds: the user's own pictures if they added any, otherwise the five that come with the app.
  const READY = ['quran-night', 'mosque-hall', 'madinah', 'kaaba-lantern', 'kaaba-clouds'].map(n => './assets/share/' + n + '.jpg');
  const KIND = 'share-background', MAX = 10, SHADE = 'qsShareShade', LAST = 'qsShareLast';
  const own = async () => {
    try { return (await QuranLocalStore.all()).filter(r => r.kind === KIND && r.blob).sort((a, b) => a.updatedAt - b.updatedAt); }
    catch (e) { return []; }
  };
  const read = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch (e) {} };
  // Picked at random, never the same picture twice in a row.
  async function background() {
    const mine = await own();
    const choices = mine.length ? mine.map(r => ({ id: r.id, blob: r.blob })) : READY.map(url => ({ id: url, url }));
    const others = choices.filter(c => c.id !== read(LAST)), list = others.length ? others : choices;
    const pick = list[Math.floor(Math.random() * list.length)];
    write(LAST, pick.id);
    try {
      const blob = pick.blob || await (await fetch(pick.url)).blob();
      return await createImageBitmap(blob);
    } catch (e) { return null; }
  }
  // Everything goes on one card: the words shrink to fit a status picture, and past that the card grows taller.
  // Returns null only for something too enormous for a phone to draw.
  async function picture(arabic, english, reference, family) {
    const W = 1080, width = W - 140, room = 1450, TALLEST = 12000;
    await document.fonts?.load('60px ' + family, arabic).catch(() => {});
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    let size = 1.3, top, bottom, ar, en, body;
    const lay = () => {
      ar = Math.round(68 * size) + 'px ' + family; en = Math.round(40 * size) + 'px Poppins, sans-serif';
      ctx.font = ar; top = wrap(ctx, arabic, width);
      ctx.font = en; bottom = wrap(ctx, english, width);
      body = top.length * 136 * size + (bottom.length ? 56 + bottom.length * 62 * size : 0);
    };
    for (lay(); body > room && size > .66; lay()) size -= .05;
    let H = 1920;
    if (body > room) {
      size = .8; lay();
      H = Math.max(1920, Math.round(body) + 560);
      if (H > TALLEST) return null;
    }
    canvas.width = W; canvas.height = H;
    const photo = await background(), shade = read(SHADE) !== 'off', start = (H - body) / 2;
    if (photo) {
      // A tall card repeats the picture downwards, mirrored each time so there is no visible join.
      const scale = Math.max(W / photo.width, 1920 / photo.height), w = photo.width * scale, h = photo.height * scale;
      for (let i = 0; i * h < H; i++) {
        ctx.save();
        ctx.translate((W - w) / 2, i % 2 ? (i + 1) * h : i * h);
        if (i % 2) ctx.scale(1, -1);
        ctx.drawImage(photo, 0, H === 1920 ? (1920 - h) / 2 : 0, w, h);
        ctx.restore();
      }
      if (shade) {
        const edge = 190, from = start - edge, height = body + edge * 2, fade = ctx.createLinearGradient(0, from, 0, from + height);
        fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(edge / height, 'rgba(0,0,0,.6)');
        fade.addColorStop(1 - edge / height, 'rgba(0,0,0,.6)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fade; ctx.fillRect(0, from, W, height);
      }
    } else { ctx.fillStyle = '#0d3b32'; ctx.fillRect(0, 0, W, H); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // Without the shade a strong outline shadow keeps the words readable on bright pictures.
    ctx.shadowColor = 'rgba(0,0,0,.95)'; ctx.shadowBlur = shade ? 10 : 22;
    const line = (text, y) => { ctx.fillText(text, W / 2, y); if (!shade) ctx.fillText(text, W / 2, y); };
    ctx.fillStyle = '#f6d98b'; ctx.font = '600 34px Poppins, sans-serif'; wrap(ctx, reference, width).slice(0, 3).reverse().forEach((text, i) => line(text, Math.max(230, start - 100) - i * 46));
    let y = start + 68 * size;
    ctx.fillStyle = '#ffffff'; ctx.font = ar; ctx.direction = 'rtl';
    for (const text of top) { line(text, y); y += 136 * size; }
    ctx.fillStyle = '#f4f2ea'; ctx.font = en; ctx.direction = 'ltr'; y += 24;
    for (const text of bottom) { line(text, y); y += 62 * size; }
    ctx.fillStyle = '#f6d98b'; ctx.font = '600 30px Poppins, sans-serif'; line('Quran Studio', H - 110);
    return canvas;
  }
  async function send(canvas) {
    const name = 'quran-ayah.jpg', share = window.Capacitor?.Plugins?.Share, files = window.Capacitor?.Plugins?.Filesystem;
    if (share && files) {
      const saved = await files.writeFile({ path: name, data: canvas.toDataURL('image/jpeg', .9).split(',')[1], directory: 'CACHE' });
      return share.share({ files: [saved.uri] });
    }
    const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', .9));
    const file = new File([blob], name, { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob); link.download = name; link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  }
  const cancelled = error => /abort|cancel/i.test(error?.name + ' ' + error?.message);
  async function sendText(text) {
    const native = window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.Share;
    if (native) return native.share({ text });
    if (navigator.share) return navigator.share({ text });
    await navigator.clipboard.writeText(text);
    showSaved('✓ Copied, ready to paste');
  }
  /* ---------- long ones: share all, or a part the person chooses ---------- */
  // Long means the words would have to be noticeably small on a status picture.
  async function isLong(arabic, english, family) {
    await document.fonts?.load('60px ' + family, arabic).catch(() => {});
    const ctx = document.createElement('canvas').getContext('2d'), width = 940;
    ctx.font = '58px ' + family; const top = wrap(ctx, arabic, width);
    ctx.font = '34px Poppins, sans-serif'; const bottom = wrap(ctx, english, width);
    return top.length * 116 + (bottom.length ? 56 + bottom.length * 53 : 0) > 1450;
  }
  // Cut only where the text itself pauses: Quran stop marks and sentence punctuation.
  const pieces = text => text.split(/(?<=[\u06D6-\u06DC.!?;:\u061B\u061F]["'»”’)\]]*)\s+/).filter(piece => /[\p{L}\p{N}]/u.test(piece));
  function makeDialog(label, html) {
    const box = document.createElement('dialog'); box.className = 'sleep-timer-dialog tile-dialog ask-dialog'; box.setAttribute('aria-label', label);
    box.innerHTML = '<div class="sleep-timer-panel"><div class="sleep-timer-heading"><h3>' + label + '</h3></div>' + html + '</div>';
    box.addEventListener('close', () => box.remove());
    document.body.append(box); box.showModal();
    return box;
  }
  const actions = (first, second) => '<div class="ask-actions">' + first + second + '</div>';
  const action = (kind, value, label) => '<button type="button" class="' + kind + '" value="' + value + '">' + label + '</button>';
  function choosePart(words) {
    const box = makeDialog('Choose a part', '<p class="hint">Tap the pieces to share. They stay next to each other, so the meaning is not stitched together.</p><div class="part-list"></div>' + actions(action('primary', 'share', 'Share'), action('secondary', '', 'Cancel')));
    const share = box.querySelector('[value=share]'), list = box.querySelector('.part-list');
    const groups = [['Arabic', words.arabic, 'rtl'], ['English', words.english, 'ltr']].filter(g => g[1]).map(([title, text, dir]) => {
      const heading = document.createElement('h4'); heading.textContent = title; list.append(heading);
      const boxes = pieces(text).map(piece => {
        const label = document.createElement('label'), check = document.createElement('input'), span = document.createElement('span');
        check.type = 'checkbox'; check.value = piece; span.textContent = piece; span.dir = dir;
        label.append(check, span); list.append(label); return check;
      });
      boxes.forEach((check, index) => check.addEventListener('change', () => {
        const on = boxes.map((b, i) => b.checked ? i : -1).filter(i => i >= 0);
        if (check.checked) boxes.forEach((b, i) => { b.checked = i >= on[0] && i <= on[on.length - 1]; });
        else if (on.some(i => i < index)) boxes.forEach((b, i) => { if (i > index) b.checked = false; });
        share.disabled = !list.querySelector('input:checked');
      }));
      return boxes;
    });
    share.disabled = true;
    box.querySelectorAll('.ask-actions button').forEach(b => b.onclick = () => {
      box.close();
      if (b.value !== 'share') return;
      const chosen = text => groups.flat().filter(c => c.checked && text.includes(c.value)).map(c => c.value);
      const [arabic, english] = ['Arabic', 'English'].map(title => {
        const source = words[title.toLowerCase()];
        return source ? chosen(source) : [];
      });
      const partial = (picked, source) => picked.length > 0 && picked.length < pieces(source).length;
      const part = partial(arabic, words.arabic) || partial(english, words.english);
      sharePicture({ ...words, arabic: arabic.join(' '), english: english.join(' '), reference: (part ? 'Part of ' : '') + words.reference, text: undefined });
    });
  }
  async function shareWords(words) {
    words = { family: 'Amiri, serif', ...words };
    const canChoose = pieces(words.arabic).length > 1 || pieces(words.english).length > 1;
    if (!canChoose || !await isLong(words.arabic, words.english, words.family)) return sharePicture(words);
    const box = makeDialog('This one is long', actions(action('primary', 'part', 'Choose a part'), action('secondary', 'all', 'Share all')) + '<div class="ask-actions">' + action('secondary', '', 'Cancel') + '</div>');
    box.querySelectorAll('button').forEach(b => b.onclick = () => {
      box.close();
      if (b.value === 'part') choosePart(words);
      if (b.value === 'all') sharePicture(words);
    });
  }
  // Shares a picture, or the words themselves when they are too enormous for one.
  async function sharePicture({ arabic, english, reference, family = 'Amiri, serif', text }) {
    try {
      const canvas = await picture(arabic, english, reference, family);
      if (canvas) return await send(canvas);
      await sendText(text || [arabic, english, reference].filter(Boolean).join('\n\n'));
    } catch (error) {
      if (!cancelled(error)) showProblem('This could not be shared. Please try again.');
    }
  }
  async function shareVerse(arabic, english, reference) {
    if (!arabic?.textContent.trim()) return;
    await shareWords({ arabic: arabic.textContent.trim(), english: english?.textContent.trim() || '', reference, family: getComputedStyle(arabic).fontFamily || 'Amiri, serif' });
  }
  // Azkar and du'a can also go as text, so the words can be copied.
  window.QuranShareChoice = words => {
    const box = document.createElement('dialog'); box.className = 'sleep-timer-dialog tile-dialog ask-dialog'; box.setAttribute('aria-label', 'Share as');
    box.innerHTML = '<div class="sleep-timer-panel"><div class="sleep-timer-heading"><h3>Share as</h3></div><div class="ask-actions"><button type="button" class="primary" value="picture">Picture</button><button type="button" class="secondary" value="text">Text</button></div><div class="ask-actions"><button type="button" class="secondary" value="">Cancel</button></div></div>';
    box.querySelectorAll('button').forEach(b => b.onclick = () => {
      box.close();
      if (b.value === 'picture') shareWords(words);
      if (b.value === 'text') sendText(words.text).catch(error => { if (!cancelled(error)) showProblem('This could not be shared. Please try again.'); });
    });
    box.addEventListener('close', () => box.remove());
    document.body.append(box); box.showModal();
  };

  /* ---------- Settings: share backgrounds ---------- */
  async function showBackgrounds() {
    const host = $('#share-bg-list'); if (!host) return;
    const mine = await own();
    host.querySelectorAll('img').forEach(img => URL.revokeObjectURL(img.src));
    host.replaceChildren(...mine.map(record => {
      const item = document.createElement('div'), img = document.createElement('img');
      img.src = URL.createObjectURL(record.blob); img.alt = record.name || 'Your background';
      const remove = button('✕', { onclick: async () => { await QuranLocalStore.remove(record.id); showBackgrounds(); } });
      remove.setAttribute('aria-label', 'Remove this background');
      item.append(img, remove); return item;
    }));
    $('#share-bg-add').disabled = mine.length >= MAX;
    $('#share-bg-status').textContent = mine.length
      ? mine.length + ' of ' + MAX + ' added. Sharing uses your pictures.'
      : 'Using the 5 pictures that come with the app. Add your own to use them instead.';
  }
  async function addBackgrounds(files) {
    let room = MAX - (await own()).length, failed = 0, left = 0, order = Date.now();
    for (const file of files) {
      if (room <= 0) { left++; continue; }
      try {
        const bitmap = await createImageBitmap(file), scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas'); canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', .85));
        await QuranLocalStore.put({ id: KIND + '-' + (++order), kind: KIND, name: file.name, blob, updatedAt: order });
        room--;
      } catch (e) { failed++; }
    }
    await showBackgrounds();
    if (failed || left) showProblem((failed ? failed + ' picture(s) could not be opened. ' : '') + (left ? 'Only ' + MAX + ' pictures can be kept, so ' + left + (left === 1 ? ' was left out.' : ' were left out.') : ''));
  }
  $('#share-bg-add')?.addEventListener('click', () => $('#share-bg-files').click());
  $('#share-bg-files')?.addEventListener('change', async event => { const files = [...event.target.files]; event.target.value = ''; await addBackgrounds(files); });
  const shadeBox = $('#share-shade');
  if (shadeBox) { shadeBox.checked = read(SHADE) !== 'off'; shadeBox.addEventListener('change', () => write(SHADE, shadeBox.checked ? 'on' : 'off')); }
  showBackgrounds();
  window.QuranShare = shareVerse;
  const button = (label, extra) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; Object.assign(b, extra); return b;
  };
  function decorate() {
    document.querySelectorAll('#verses article.verse:not(.bismillah) .verse-tools:not([data-shareable])').forEach(tools => {
      if (!tools.querySelector('[data-act="mark"]')) return;
      tools.dataset.shareable = '1';
      const b = button('⤴', { title: 'Share as a picture' });
      b.dataset.share = 'verse'; b.setAttribute('aria-label', 'Share this verse as a picture');
      tools.append(b);
    });
    const reference = $('#s1-daily-reference');
    if (reference && !$('#s1-daily-share')) {
      const b = button('⤴', { id: 's1-daily-share', title: 'Share this ayah' });
      b.setAttribute('aria-label', 'Share this ayah');
      b.dataset.share = 'daily';
      reference.after(b);
    }
  }
  window.addEventListener('click', event => {
    const b = event.target.closest?.('[data-share="verse"], [data-share="daily"]'); if (!b) return;
    event.preventDefault(); event.stopPropagation();
    if (b.dataset.share === 'daily') return shareVerse($('#s1-daily-ar'), $('#s1-daily-en'), $('#s1-daily-reference').textContent);
    const verse = b.closest('.verse'), jump = $('#surah-jump');
    const surah = (jump?.selectedOptions[0]?.textContent || '').replace(/^\d+\.\s*/, '');
    shareVerse(verse.querySelector('.verse-arabic'), verse.querySelector('.verse-english'),
      surah + ' · ' + jump.value + ':' + verse.querySelector('.verse-number').textContent);
  }, true);
  new MutationObserver(decorate).observe($('.main') || document.body, { childList: true, subtree: true });
  decorate();

  /* ---------- About ---------- */
  const grid = $('#app-grid');
  if (grid) {
    const tile = button('', { id: 'about-toggle' });
    tile.innerHTML = '<svg aria-hidden="true"><use href="#i-info"/></svg><span><b>About</b><small>Contact and credits</small></span>';
    grid.append(tile);
    const box = document.createElement('dialog');
    box.id = 'about-dialog'; box.className = 'sleep-timer-dialog tile-dialog'; box.setAttribute('aria-labelledby', 'about-title');
    const link = (url, name) => '<a href="' + url + '" target="_blank" rel="noopener">' + name + '</a>';
    box.innerHTML = '<div class="sleep-timer-panel"><div class="sleep-timer-heading"><div><span class="eyebrow">QURAN STUDIO</span><h3 id="about-title">About</h3></div><button type="button" class="tile-close" aria-label="Close">✕</button></div>' +
      '<p>Read, listen and remember. Questions or corrections are welcome.</p>' +
      '<a class="primary whatsapp-button" href="https://wa.me/2348066826663" target="_blank" rel="noopener">Chat on WhatsApp</a>' +
      '<button type="button" class="secondary" id="share-app">Share this app</button>' +
      '<h4>Your privacy</h4><p>Your bookmarks, progress and settings are saved on your phone. The internet is used to load Quran text, audio, pages and updates.</p>' +
      '<h4>Sources</h4><ul>' +
      '<li>Hadith text and explanations: ' + link('https://hadeethenc.com', 'HadeethEnc.com') + '</li>' +
      '<li>Quran text and translation: ' + link('https://alquran.cloud', 'AlQuran Cloud') + ', ' + link('https://quran.ws', 'quran.ws') + '</li>' +
      '<li>Mushaf pages and fonts: King Fahd Quran Printing Complex, via ' + link('https://github.com/namat4131-lgtm/tarjuman-riwayat', 'tarjuman-riwayat') + ' and ' + link('https://github.com/zonetecde/mushaf-layout', 'mushaf-layout') + '</li>' +
      '<li>Khalaf pages: ' + link('https://github.com/S-Adnan-11/Mushaf-Khalaf', 'Mushaf-Khalaf') + ', pages from Islamweb' + '</li>' +
      '<li>Recitations: ' + link('https://alfurqan.online', 'AlFurqan') + ', ' + link('https://mp3quran.net', 'MP3Quran') + ', ' + link('https://everyayah.com', 'EveryAyah') + ', Internet Archive</li>' +
      '<li>Word timing: ' + link('https://github.com/cpfair/quran-align', 'quran-align') + ' by Collin Fair (' + link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0') + '), ' + link('https://github.com/mwiederrecht/quran-timings', 'quran-timings') + ' (CC BY 4.0)</li>' +
      '<li>Azkar and duas: Hisnul Muslim, ' + link('https://sunnah.com', 'Sunnah.com') + '</li></ul>' +
      '<p class="hint">Recitations and fonts belong to their owners.</p>' +
      '<p class="hint" id="about-version">Website</p></div>';
    document.body.append(box);
    box.querySelector('#share-app').onclick = async event => {
      const url = 'https://qeelson.github.io/Quran-Video-Studio/', text = 'Quran Studio: read, listen and remember. ' + url;
      const native = window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.Share;
      try {
        if (native) await native.share({ text });
        else if (navigator.share) await navigator.share({ text });
        else { await navigator.clipboard.writeText(text); event.target.textContent = 'Link copied'; }
      } catch (e) {}
    };
    // Shown so anyone can say exactly which version and phone software they have.
    const engine = /Chrome\/(\d+)/.exec(navigator.userAgent)?.[1];
    if (window.Capacitor?.isNativePlatform?.()) {
      const android = /Android (\d+)/.exec(navigator.userAgent)?.[1];
      fetch('./build.json').then(r => r.json()).then(info => {
        box.querySelector('#about-version').textContent = 'Version 1.0.' + info.build + (android ? ' · Android ' + android : '') + (engine ? ' · WebView ' + engine : '');
      }).catch(() => {});
    } else if (engine) box.querySelector('#about-version').textContent = 'Website · Browser engine ' + engine;
    tile.onclick = () => box.showModal();
    box.querySelector('.tile-close').onclick = () => box.close();
    box.addEventListener('click', e => { if (e.target === box) box.close(); });
  }

  /* ---------- old phone software ---------- */
  // The app is drawn by Android System WebView. Old copies cannot show some of the design.
  function checkWebView() {
    if (!window.Capacitor?.isNativePlatform?.() || window.CSS?.supports?.('color', 'color-mix(in srgb, red 50%, blue)') && window.CSS.supports('selector(:has(a))')) return;
    if (read('qsWebViewNoted')) return;
    const note = document.createElement('div');
    note.id = 'webview-notice'; note.setAttribute('role', 'status');
    note.innerHTML = '<span><b>Your phone needs an update</b><small>Screens may look wrong. Update “Android System WebView” in the Play Store, then reopen the app.</small></span>';
    const get = document.createElement('a');
    get.href = 'https://play.google.com/store/apps/details?id=com.google.android.webview';
    get.target = '_blank'; get.rel = 'noopener'; get.textContent = 'Update';
    const later = button('Later', {});
    later.onclick = () => { write('qsWebViewNoted', '1'); note.remove(); };
    note.append(get, later); document.body.append(note);
  }
  checkWebView();

  /* ---------- update notice (Android app only; the website updates itself) ---------- */
  const REPO = 'https://github.com/Qeelson/Quran-Video-Studio/';
  // Written by the Android build after each release. It has no daily limit, unlike GitHub's list of
  // releases, which refuses phones that share an internet address with many others.
  const LATEST = 'https://raw.githubusercontent.com/Qeelson/Quran-Video-Studio/app-version/latest.json';
  const RELEASES = 'https://api.github.com/repos/Qeelson/Quran-Video-Studio/releases?per_page=15';
  const json = async url => { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.json(); };
  async function newestRelease() {
    try {
      const info = await json(LATEST);
      if (info.build) return { n: Number(info.build), notes: info.notes || '' };
    } catch (_) {}
    let newest = { n: 0, notes: '' };
    for (const release of await json(RELEASES)) {
      const n = Number(/^android-build-(\d+)$/.exec(release.tag_name)?.[1]);
      if (n > newest.n && release.assets?.some(a => a.name === 'app-release.apk')) newest = { n, notes: release.body || '' };
    }
    return newest;
  }
  let lastCheck = 0;
  // Resolves 'new', 'latest' or 'failed'. "asked" is a tap on Check for update, which ignores Later.
  async function checkForUpdate(asked) {
    if (!window.Capacitor?.isNativePlatform?.()) return;
    lastCheck = Date.now();
    try {
      const mine = (await json('./build.json')).build;
      const newest = await newestRelease();
      if (!newest.n) return 'failed';
      if (newest.n <= mine) return 'latest';
      if (!asked && read('qsUpdateLater') === String(newest.n)) return 'new';
      $('#update-notice')?.remove();
      const note = document.createElement('div');
      note.id = 'update-notice'; note.setAttribute('role', 'status');
      note.innerHTML = '<span><b>Update available</b><small class="update-new" hidden></small><small>Install it over this app. Your data stays.</small></span>';
      const what = note.querySelector('.update-new');
      if (newest.notes) { what.textContent = 'New: ' + newest.notes.slice(0, 140); what.hidden = false; }
      const get = document.createElement('a');
      get.href = REPO + 'releases/download/android-build-' + newest.n + '/app-release.apk';
      get.target = '_blank'; get.rel = 'noopener'; get.textContent = 'Download';
      const later = button('Later', {});
      later.onclick = () => { write('qsUpdateLater', String(newest.n)); note.remove(); };
      note.append(get, later); document.body.append(note);
      return 'new';
    } catch (_) { return 'failed'; } // offline: try again next time
  }
  // Also look when someone comes back to the app, not more than once in ten minutes.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - lastCheck > 600000) checkForUpdate();
  });
  const about = $('#about-version');
  if (about && window.Capacitor?.isNativePlatform?.()) {
    const check = button('Check for update', { className: 'secondary', id: 'update-check' });
    check.onclick = async () => {
      check.disabled = true; check.textContent = 'Checking…';
      const result = await checkForUpdate(true);
      check.disabled = false; check.textContent = 'Check for update';
      if (result === 'new') check.closest('dialog').close();
      else check.textContent = result === 'latest' ? '✓ You have the latest version' : 'Could not check. Tap to try again';
    };
    about.after(check);
  }
  checkForUpdate();
})();

// The parts of Settings that change choices made on other screens, and the fuller About.
(() => {
  const $ = s => document.querySelector(s);
  const options = (select, list) => { select.innerHTML = ''; list.forEach(([value, label]) => select.add(new Option(label, value))); };
  async function fill() {
    const colours = window.QuranPageColour, quran = window.QuranSettings, prayer = window.QuranPrayerSettings;
    if (colours) { options($('#app-page-colour'), colours.list); $('#app-page-colour').value = colours.get(); }
    if (quran) { options($('#app-riwayah'), quran.riwayat()); $('#app-riwayah').value = quran.riwayah(); $('#app-repeat').value = quran.repeat(); }
    const tajweed = window.QuranTajweed;
    if (tajweed) { $('#app-tajweed').checked = tajweed.on(); $('#app-tajweed').disabled = !tajweed.available(); }
    if (prayer) {
      const now = prayer.get();
      options($('#app-method'), prayer.methods()); $('#app-method').value = now.method; $('#app-asr').value = String(now.asr);
      $('#app-adjust').innerHTML = prayer.names().map((name, i) => '<label class="setting-row">' + name + '<input type="number" min="-30" max="30" data-adjust="' + i + '" value="' + (Number(now.adjust?.[i]) || 0) + '"></label>').join('');
    }
    const heard = window.QuranHeard;
    if (heard) { $('#app-heard').value = String(heard.limit()); $('#app-heard-used').textContent = 'Using ' + Math.round(heard.used() / 1048576) + ' MB now.'; }
    const used = (await navigator.storage?.estimate?.().catch(() => null))?.usage;
    $('#app-storage').textContent = used ? 'Storage used by the app: ' + (used < 1048576 ? 'less than 1' : 'about ' + Math.round(used / 1048576)) + ' MB. Remove downloads under Downloads.' : '';
  }
  document.addEventListener('viewchange', event => { if (event.detail === 'appsettings') fill(); });
  const saved = () => { $('#app-settings-status').textContent = 'Saved.'; };
  $('#appsettings-view').addEventListener('change', event => {
    const el = event.target;
    if (el.id === 'app-page-colour') window.QuranPageColour.set(el.value);
    else if (el.id === 'app-riwayah') { window.QuranSettings.setRiwayah(el.value); fill(); }
    else if (el.id === 'app-tajweed') window.QuranTajweed.set(el.checked);
    else if (el.id === 'app-repeat') window.QuranSettings.setRepeat(el.value);
    else if (el.id === 'app-heard') window.QuranHeard.setLimit(Number(el.value)).then(fill);
    else if (el.id === 'app-method') window.QuranPrayerSettings.set({ method: el.value });
    else if (el.id === 'app-asr') window.QuranPrayerSettings.set({ asr: Number(el.value) });
    else if (el.dataset.adjust !== undefined) {
      const adjust = [0, 1, 2, 3, 4, 5].map(i => Math.max(-30, Math.min(30, Math.round(Number($('[data-adjust="' + i + '"]')?.value) || 0))));
      window.QuranPrayerSettings.set({ adjust });
    } else return;
    saved();
  });
  $('#app-heard-clear').addEventListener('click', () => window.QuranHeard.clear().then(() => { fill(); saved(); }));
  $('#app-backup').addEventListener('click', () => $('#backup-toggle')?.click());

  const box = $('#about-dialog'), privacy = box && [...box.querySelectorAll('h4')].find(h => h.textContent === 'Your privacy');
  if (!privacy) return;
  privacy.nextElementSibling.remove(); privacy.remove();
  const section = (title, items) => '<details><summary>' + title + '</summary><ul>' + items.map(i => '<li>' + i + '</li>').join('') + '</ul></details>';
  box.querySelector('#share-app').insertAdjacentHTML('afterend',
    section('What\u2019s in the app', ['Quran: read in several riwayat, with translation and colour Tajweed', 'Listen: many reciters, repeat and sleep timer', 'Azkar &amp; Dua with a counter', 'Hadith', 'Prayer times and Qibla', 'Hifz and reading plans', 'Zakat calculator', 'Studio: make Quran videos (by invitation)']) +
    section('How to use', ['<b>Download:</b> open Listen, tap Downloads, choose a reciter.', '<b>Read offline:</b> under Downloads, also download the Mushaf.', '<b>Reminders:</b> Profile, then Notifications. Use Test to hear one.', '<b>Make a video:</b> open Studio, choose the reciter and verses, preview, then generate.']) +
    section('Common problems', ['<b>Audio will not play offline:</b> connect and download the Surah again.', '<b>Reminders do not ring:</b> allow notifications and set the app\u2019s battery use to Unrestricted.', '<b>App will not install:</b> allow installs from your browser and pause any app blocker.', '<b>Screens look wrong:</b> update Android System WebView in the Play Store.']) +
    section('What\u2019s new', ['Plain or colour Tajweed under Display', 'Gentler joins between ayahs', 'Azkar carries on where you stopped today', 'More choices in Settings']) +
    section('Privacy', ['Bookmarks, progress and settings are saved on your phone.', 'Your location is used only for prayer times and Qibla, and is worked out on your phone.', 'The internet is used to load Quran text, audio, pages and updates from the sources below.']) +
    section('Terms of use', ['The app is free to use. Studio is by invitation.', 'Recitations, fonts and texts belong to their owners. Respect their terms when you share videos.', 'Please check prayer times with your local mosque, and ask a scholar about Zakat or religious rulings.']) +
    '<button type="button" class="secondary" id="report-problem">Report a problem</button>');
  box.querySelector('#report-problem').onclick = () => {
    const text = 'Assalamu alaikum. I have a problem in Quran Studio:\n\n\n(' + (box.querySelector('#about-version')?.textContent || '') + ')';
    window.open('https://wa.me/2348066826663?text=' + encodeURIComponent(text), '_blank', 'noopener');
  };
})();
