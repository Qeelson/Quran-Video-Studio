/* Hadith video creator: one whole hadith per video, using the same renderer as the other creators. */
(() => {
  const $ = id => document.getElementById(id);
  const KEY = 'quranStudioHadithVideo', SOURCES = { both: 'Al-Bukhari and Muslim', bukhari: 'Al-Bukhari', muslim: 'Muslim' };
  const media = [];
  let chosen = null, sound = null, preview = null, videoUrl = null, recorder = null, turn = 0;

  const status = (text, error) => { const el = $('hv-status'); el.textContent = text; el.style.color = error ? '#d06a55' : ''; };
  const settings = () => ({ aspect: $('hv-aspect').value, show: $('hv-show').value, style: $('hv-style').value, size: $('hv-size').value, type: $('hv-type').value, id: chosen?.item[0] });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings())); } catch (e) {} };

  /* ---------- choosing the hadith ---------- */
  async function choose(id) {
    const mine = ++turn;
    stopPreview();
    try {
      const { item, text } = await window.QuranHadith.get(id);
      if (mine !== turn) return;
      if (chosen && chosen.item[0] !== id) setSound(null);
      chosen = { item, text };
      $('hv-chosen').textContent = window.QuranHadith.title(item) + ' · ' + SOURCES[item[2]];
      $('hv-results').replaceChildren();
      $('hv-search').value = '';
      save(); still();
    } catch (e) { status('That hadith could not be loaded.', true); }
  }
  async function list() {
    const host = $('hv-results'), query = $('hv-search').value.trim(), topic = $('hv-topic').value;
    if (!query && !topic) return host.replaceChildren();
    try {
      const items = await window.QuranHadith.find(query, topic);
      if (query !== $('hv-search').value.trim() || topic !== $('hv-topic').value) return;
      host.replaceChildren();
      items.slice(0, 20).forEach(item => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'surah-item hadith-row'; b.textContent = window.QuranHadith.title(item);
        b.addEventListener('click', () => choose(item[0]));
        host.append(b);
      });
      const note = document.createElement('p'); note.className = 'hint';
      note.textContent = !items.length ? 'No hadith matches.' : items.length > 20 ? items.length + ' found. Type a word to narrow the list.' : '';
      host.append(note);
    } catch (e) { status('The hadiths could not be loaded.', true); }
  }
  async function fillTopics() {
    const select = $('hv-topic');
    if (select.options.length > 1) return;
    const topics = await window.QuranHadith.topicList();
    if (select.options.length > 1) return;
    select.add(new Option('★ My saved hadiths', 'saved'));
    topics.forEach(topic => select.add(new Option(topic.title, topic.id)));
  }

  /* ---------- screens ---------- */
  function cut(text, pages) {
    const words = String(text).split(/\s+/).filter(Boolean);
    return Array.from({ length: pages }, (_, i) => words.slice(Math.round(i * words.length / pages), Math.round((i + 1) * words.length / pages)).join(' '));
  }
  // The whole hadith, split over as many screens as it needs. Nothing is left out.
  function slides() {
    if (!chosen) return [];
    const show = $('hv-show').value;
    const arabic = show === 'en' ? '' : chosen.text.ar.trim(), english = show === 'ar' ? '' : chosen.text.en.trim();
    const pages = Math.max(1, Math.ceil(arabic.length / 150), Math.ceil(english.length / 190));
    const ar = cut(arabic, pages), en = cut(english, pages);
    const list = ar.map((page, i) => {
      const words = Math.max(page.split(/\s+/).length * .65, en[i].split(/\s+/).length * .38);
      return { arabic: page, english: en[i], title: 'حديث', reference: SOURCES[chosen.item[2]], referenceSize: $('hv-aspect').value === 'portrait' ? .038 : .022, duration: Math.max(4, Math.ceil(words)) };
    });
    if (sound) {
      const total = list.reduce((sum, s) => sum + s.duration, 0);
      list.forEach(s => { s.duration = sound.duration * s.duration / total; });
      list[0].audioFile = sound.file;
    }
    return list;
  }
  const options = () => ({ aspectRatio: $('hv-aspect').value, subtitleStyle: $('hv-style').value, showArabic: $('hv-show').value !== 'en', showEnglish: $('hv-show').value !== 'ar', arabicFontSize: Number($('hv-size').value), arabicFontWeight: 400, arabicFontFamily: 'Amiri, serif', englishFontSize: 18, textColor: '#FFFFFF', textPosition: 55, surahBannerPosition: 'top', surahBannerFontSize: 42, sourceVolume: 0 });
  function still() {
    const portrait = $('hv-aspect').value === 'portrait', canvas = $('hv-overlay'), list = slides();
    $('hv-canvas').dataset.ratio = portrait ? 'portrait' : 'landscape';
    canvas.width = portrait ? 720 : 1280; canvas.height = portrait ? 1280 : 720;
    window.SavedMedia.backdrop($('hv-backdrop'), media[0]);
    const total = Math.round(list.reduce((sum, s) => sum + s.duration, 0));
    $('hv-length').textContent = list.length ? list.length + ' screen' + (list.length > 1 ? 's' : '') + ' · ' + total + ' seconds' : '';
    if (!list.length) return;
    const ctx = canvas.getContext('2d'), first = list[0];
    window.QuranLocalRenderer.drawText(ctx, canvas, { arabic: first.arabic, english: first.english }, { ...options(), surahTitle: first.title });
    source(ctx, canvas, first);
  }
  function source(ctx, canvas, slide) {
    ctx.save(); ctx.fillStyle = '#f1d99f'; ctx.textAlign = 'center';
    ctx.font = '500 ' + Math.round(canvas.width * slide.referenceSize) + 'px sans-serif';
    ctx.fillText(slide.reference, canvas.width / 2, canvas.height * .94, canvas.width * .9);
    ctx.restore();
  }
  function stopPreview() {
    if (!preview) return;
    preview(); preview = null;
    $('hv-preview').textContent = '▶ Preview video';
    still();
  }
  function ready() {
    if (!chosen) return status('Choose a hadith first.', true);
    if (!media.length) return status('Choose a background picture or video first.', true);
    status('');
    return true;
  }
  function startPreview() {
    if (!ready()) return;
    preview = window.QuranLocalRenderer.previewSlides({ slides: slides(), mediaFiles: media, mediaType: $('hv-type').value, canvas: $('hv-canvas'), backdrop: $('hv-backdrop'), textCanvas: $('hv-overlay'), textOptions: options() });
    $('hv-preview').textContent = '■ Stop preview';
  }

  /* ---------- sound ---------- */
  async function setSound(file) {
    stopPreview();
    sound = null;
    if (file) {
      try {
        const context = new (window.AudioContext || window.webkitAudioContext)();
        const buffer = await context.decodeAudioData(await file.arrayBuffer());
        context.close();
        sound = { file, duration: buffer.duration };
      } catch (e) { status('That audio could not be read. Try an MP3, M4A or WAV file.', true); }
    }
    $('hv-sound-note').textContent = sound ? sound.file.name + ' · ' + Math.round(sound.duration) + ' seconds' : 'Silent. Each screen is timed to its length.';
    $('hv-sound-remove').hidden = !sound;
    still();
  }
  async function record() {
    const button = $('hv-record');
    if (recorder) return recorder.stop();
    try {
      stopPreview();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = () => {
        const type = recorder.mimeType.split(';')[0] || 'audio/webm';
        stream.getTracks().forEach(track => track.stop());
        recorder = null; button.textContent = '🎙 Record my voice';
        setSound(new File(chunks, 'My recording', { type }));
      };
      recorder.start();
      button.textContent = '■ Stop recording';
      status('Recording… read the hadith, then tap Stop.');
    } catch (e) { recorder = null; status('The microphone is not available. Allow it for this app, or add an audio file.', true); }
  }

  /* ---------- create and download ---------- */
  async function nativeDownload(blob, name) {
    const plugin = window.Capacitor?.Plugins?.Downloads;
    if (!plugin) throw new Error('Downloads is unavailable in this app build.');
    let saved;
    for (let start = 0; start < blob.size; start += 1048576) {
      const data = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = () => reject(r.error); r.readAsDataURL(blob.slice(start, start + 1048576)); });
      saved = await plugin.saveVideo({ name, mimeType: blob.type.split(';')[0], uri: saved?.uri, data: data.slice(data.lastIndexOf(',') + 1), done: start + 1048576 >= blob.size });
    }
    if (Number(saved?.bytes) !== blob.size) throw new Error('Android could not verify the saved video.');
  }
  async function create() {
    if (recorder) return status('Stop the recording first.', true);
    if (!ready()) return;
    stopPreview();
    const button = $('hv-create');
    button.disabled = true;
    try {
      const result = await window.QuranLocalRenderer.renderSlides({ slides: slides(), mediaFiles: media.slice(), mediaType: $('hv-type').value, options: options(), onProgress: p => status('Making your video… ' + p + '%') });
      const name = 'hadith-video-' + Date.now() + (result.mimeType.startsWith('video/mp4') ? '.mp4' : '.webm');
      await window.QuranLocalStore.put({ id: 'hadith-export-' + Date.now(), kind: 'export', name, type: result.mimeType, updatedAt: Date.now(), blob: result.blob, duration: result.duration, category: 'hadith' });
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      videoUrl = URL.createObjectURL(result.blob);
      const link = document.createElement('a');
      link.className = 'render-download'; link.href = videoUrl; link.download = name; link.textContent = '⬇ Download video';
      link.addEventListener('click', async event => {
        if (!window.Capacitor?.isNativePlatform?.()) return;
        event.preventDefault();
        try { await nativeDownload(result.blob, name); status('Saved to your phone Downloads folder.'); }
        catch (error) { status(error.message, true); }
      });
      $('hv-download').replaceChildren(link);
      status('Video ready. It is also in My Projects.');
    } catch (error) {
      status(error.message || 'The video could not be made.', true);
    } finally { button.disabled = false; }
  }

  /* ---------- wiring ---------- */
  document.addEventListener('quranmediadeleted', event => {
    const kept = media.filter(f => !event.detail.some(d => d.name === f.name && d.size === f.size));
    if (kept.length < media.length) { stopPreview(); media.splice(0, media.length, ...kept); window.SavedMedia.backdrop($('hv-backdrop'), media[0]); }
    backgrounds();
  });
  const backgrounds = () => window.SavedMedia.render($('hv-saved'), media, (files, kind) => {
    stopPreview(); media.splice(0, media.length, ...files); $('hv-type').value = kind;
    $('hv-media-note').textContent = files.length + ' background file(s) selected.';
    save(); still(); backgrounds();
  }).catch(() => {});
  $('hv-media').addEventListener('change', async event => {
    stopPreview();
    const files = [...event.target.files];
    if (!files.length) return;
    const video = files[0].type.startsWith('video/');
    media.splice(0, media.length, ...files.filter(f => f.type.startsWith('video/') === video));
    $('hv-type').value = video ? 'video' : 'image';
    $('hv-media-note').textContent = media.length + ' background file(s) selected.';
    still();
    try { await window.SavedMedia.save(media, video ? 'footage' : 'background-image', 'hadith'); } catch (e) {}
    backgrounds();
  });
  let timer = 0;
  $('hv-search').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(list, 250); });
  $('hv-topic').addEventListener('change', list);
  ['hv-aspect', 'hv-show', 'hv-style', 'hv-size'].forEach(id => $(id).addEventListener('input', () => { stopPreview(); save(); still(); }));
  $('hv-audio').addEventListener('change', event => { if (event.target.files[0]) setSound(event.target.files[0]); event.target.value = ''; });
  $('hv-record').addEventListener('click', record);
  $('hv-sound-remove').addEventListener('click', () => setSound(null));
  $('hv-preview').addEventListener('click', () => preview ? stopPreview() : startPreview());
  $('hv-create').addEventListener('click', create);

  let restored = false;
  document.addEventListener('viewchange', async event => {
    if (event.detail !== 'hadithstudio') { stopPreview(); if (recorder) recorder.stop(); return; }
    backgrounds();
    try {
      await fillTopics();
      if (!restored) {
        restored = true;
        let p = {}; try { p = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
        ['aspect', 'show', 'style', 'size'].forEach(k => { if (p[k]) $('hv-' + k).value = p[k]; });
        if (p.id && !chosen) await choose(p.id);
      }
    } catch (e) {}
    still();
  });
  window.QuranHadithVideo = { open(id) { restored = true; choose(id); window.show('hadithstudio'); } };
})();
