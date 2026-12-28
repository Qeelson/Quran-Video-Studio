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
  async function picture(arabic, english, reference, family) {
    const W = 1080, width = W - 180, ar = '56px ' + family, en = '34px Poppins, sans-serif';
    await document.fonts?.load(ar, arabic).catch(() => {});
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    ctx.font = ar; const top = wrap(ctx, arabic, width);
    ctx.font = en; const bottom = wrap(ctx, english, width);
    // A long verse makes a taller picture, never smaller lettering.
    const body = top.length * 112 + (bottom.length ? 60 + bottom.length * 52 : 0);
    const H = Math.max(1350, body + 420);
    canvas.width = W; canvas.height = H;
    ctx.fillStyle = '#f5efe4'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#0d5c63'; ctx.lineWidth = 4; ctx.strokeRect(36, 36, W - 72, H - 72);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0d5c63'; ctx.font = '600 34px Poppins, sans-serif';
    ctx.fillText(reference, W / 2, 130);
    let y = (H - body) / 2 + 56;
    ctx.fillStyle = '#1d1b16'; ctx.font = ar; ctx.direction = 'rtl';
    for (const line of top) { ctx.fillText(line, W / 2, y); y += 112; }
    ctx.fillStyle = '#4d483e'; ctx.font = en; ctx.direction = 'ltr'; y += 40;
    for (const line of bottom) { ctx.fillText(line, W / 2, y); y += 52; }
    ctx.fillStyle = '#8a5a12'; ctx.font = '600 30px Poppins, sans-serif';
    ctx.fillText('Quran Studio', W / 2, H - 100);
    return canvas;
  }
  async function send(canvas) {
    const name = 'quran-ayah.png', share = window.Capacitor?.Plugins?.Share, files = window.Capacitor?.Plugins?.Filesystem;
    if (share && files) {
      const saved = await files.writeFile({ path: name, data: canvas.toDataURL('image/png').split(',')[1], directory: 'CACHE' });
      return share.share({ files: [saved.uri] });
    }
    const blob = await new Promise(done => canvas.toBlob(done, 'image/png'));
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob); link.download = name; link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  }
  async function shareVerse(arabic, english, reference) {
    if (!arabic?.textContent.trim()) return;
    try {
      await send(await picture(arabic.textContent.trim(), english?.textContent.trim() || '', reference, getComputedStyle(arabic).fontFamily));
    } catch (error) {
      if (!/abort|cancel/i.test(error?.name + ' ' + error?.message)) showProblem('The picture could not be shared. Please try again.');
    }
  }
  window.QuranShare = shareVerse;
  window.QuranSendPicture = send;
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
  const grid = $('#profile-view .quick-grid');
  if (grid) {
    const tile = button('', { id: 'about-toggle' });
    tile.innerHTML = '<svg aria-hidden="true"><use href="#i-info"/></svg><span><b>About</b><small>Contact and credits</small></span>';
    grid.append(tile);
    const box = document.createElement('dialog');
    box.id = 'about-dialog'; box.className = 'sleep-timer-dialog tile-dialog'; box.setAttribute('aria-labelledby', 'about-title');
    const link = (url, name) => '<a href="' + url + '" target="_blank" rel="noopener">' + name + '</a>';
    box.innerHTML = '<div class="sleep-timer-panel"><div class="sleep-timer-heading"><div><span class="eyebrow">QURAN STUDIO</span><h3 id="about-title">About</h3></div><button type="button" class="tile-close" aria-label="Close">✕</button></div>' +
      '<p>Read, listen and remember. Questions or corrections are welcome.</p>' +
      '<p>' + link('https://wa.me/2348066826663', 'WhatsApp +234 806 682 6663') + '</p>' +
      '<h4>Sources</h4><ul>' +
      '<li>Hadith text and explanations: ' + link('https://hadeethenc.com', 'HadeethEnc.com') + '</li>' +
      '<li>Quran text and translation: ' + link('https://alquran.cloud', 'AlQuran Cloud') + ', ' + link('https://quran.ws', 'quran.ws') + '</li>' +
      '<li>Mushaf pages and fonts: King Fahd Quran Printing Complex, via ' + link('https://github.com/namat4131-lgtm/tarjuman-riwayat', 'tarjuman-riwayat') + ' and ' + link('https://github.com/zonetecde/mushaf-layout', 'mushaf-layout') + '</li>' +
      '<li>Khalaf pages: ' + link('https://archive.org/details/ALAJRE_KHOLFHAMZA', 'Internet Archive scan') + '</li>' +
      '<li>Recitations: ' + link('https://alfurqan.online', 'AlFurqan') + ', ' + link('https://mp3quran.net', 'MP3Quran') + ', ' + link('https://everyayah.com', 'EveryAyah') + ', Internet Archive</li>' +
      '<li>Azkar and duas: Hisnul Muslim, ' + link('https://sunnah.com', 'Sunnah.com') + '</li></ul>' +
      '<p class="hint">Recitations and fonts belong to their owners.</p></div>';
    document.body.append(box);
    tile.onclick = () => box.showModal();
    box.querySelector('.tile-close').onclick = () => box.close();
    box.addEventListener('click', e => { if (e.target === box) box.close(); });
  }

  /* ---------- update notice (Android app only; the website updates itself) ---------- */
  async function checkForUpdate() {
    if (!window.Capacitor?.isNativePlatform?.()) return;
    try {
      const mine = (await (await fetch('./build.json', { cache: 'no-store' })).json()).build;
      const releases = await (await fetch('https://api.github.com/repos/Qeelson/Quran-Video-Studio/releases?per_page=15')).json();
      let newest = null;
      for (const release of releases) {
        const n = Number(/^android-build-(\d+)$/.exec(release.tag_name)?.[1]);
        const apk = release.assets?.find(a => a.name === 'app-release.apk');
        if (apk && n > (newest?.n || mine)) newest = { n, url: apk.browser_download_url };
      }
      if (!newest || localStorage.getItem('qsUpdateLater') === String(newest.n) || $('#update-notice')) return;
      const note = document.createElement('div');
      note.id = 'update-notice'; note.setAttribute('role', 'status');
      note.innerHTML = '<span><b>Update available</b><small>Install it over this app. Your data stays.</small></span>';
      const get = document.createElement('a');
      get.href = newest.url; get.target = '_blank'; get.rel = 'noopener'; get.textContent = 'Download';
      const later = button('Later', {});
      later.onclick = () => { localStorage.setItem('qsUpdateLater', String(newest.n)); note.remove(); };
      note.append(get, later); document.body.append(note);
    } catch (_) {} // offline or rate limited: try again next time
  }
  checkForUpdate();
})();
