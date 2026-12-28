/* Azkar and Dua video defaults, and saved backgrounds, on the Video settings screen. */
(() => {
  const view = document.getElementById('settings-view');
  if (!view) return;
  const make = (tag, props = {}, ...children) => { const el = Object.assign(document.createElement(tag), props); el.append(...children); return el; };
  const panel = (eyebrow, title, ...children) => make('div', { className: 'panel preferences-panel' },
    make('span', { className: 'eyebrow', textContent: eyebrow }), make('h3', { textContent: title }), ...children);
  const fields = [['aspect', 'Video format'], ['style', 'Text style'], ['seconds', 'Seconds per item (without audio)'], ['arabic-size', 'Arabic text size'], ['show-translation', 'Show English translation'], ['show-title', 'Show title']];
  const links = [];
  // Each setting mirrors the control in its creator, which already saves it.
  for (const [creator, title] of [['azkar', 'Azkar & Dua video']]) {
    const grid = make('div', { className: 'preferences-grid' });
    for (const [name, text] of fields) {
      const source = document.getElementById(creator + '-video-' + name);
      if (!source) continue;
      const copy = source.cloneNode(true);
      copy.id = 'pref-' + creator + '-' + name;
      const check = copy.type === 'checkbox';
      const push = () => {
        if (check) source.checked = copy.checked; else source.value = copy.value;
        source.dispatchEvent(new Event('input', { bubbles: true }));
        source.dispatchEvent(new Event('change', { bubbles: true }));
      };
      copy.addEventListener('change', push);
      links.push(() => { if (check) copy.checked = source.checked; else copy.value = source.value; });
      grid.append(make('div', { className: 'field-group' }, make('label', { htmlFor: copy.id, textContent: text }), copy));
    }
    view.append(panel('STUDIO DEFAULTS', title, grid));
  }
  const motion = make('input', { type: 'checkbox', id: 'pref-transitions' });
  try { motion.checked = localStorage.getItem('qsTransitions') !== 'off'; } catch (e) { motion.checked = true; }
  motion.addEventListener('change', () => { try { localStorage.setItem('qsTransitions', motion.checked ? 'on' : 'off'); } catch (e) {} });
  view.append(panel('ALL VIDEOS', 'Transitions', make('label', { className: 'setting-row' }, motion, 'Move smoothly between pictures, videos and words')));
  const summary = make('p', { className: 'hint', id: 'saved-media-summary' });
  const clear = make('button', { type: 'button', className: 'secondary', id: 'clear-saved-media', textContent: 'Delete saved backgrounds' });
  view.append(panel('THIS DEVICE', 'Saved backgrounds', summary, clear));
  const backgrounds = async () => (await QuranLocalStore.all()).filter(item => item.kind === 'footage' || item.kind === 'background-image');
  async function count() {
    try {
      const items = await backgrounds(), bytes = items.reduce((sum, item) => sum + (item.blob?.size || 0), 0);
      summary.textContent = items.length + ' saved file(s), ' + (bytes / 1048576).toFixed(1) + ' MB. Your finished videos are not affected.';
      clear.disabled = !items.length;
    } catch (error) { summary.textContent = 'Could not read saved files on this device.'; clear.disabled = true; }
  }
  clear.addEventListener('click', async () => {
    if (!await QuranAsk('Delete all saved backgrounds?', 'This removes every saved background video and image from this device.', 'Delete')) return;
    clear.disabled = true;
    try {
      const items = await backgrounds();
      for (const item of items) await QuranLocalStore.remove(item.id);
      await QuranLocalStore.remove('active-background');
      document.dispatchEvent(new CustomEvent('quranmediadeleted', { detail: items.map(i => ({ name: i.name, size: i.blob?.size })) }));
    }
    finally { count(); }
  });
  document.addEventListener('viewchange', event => { if (event.detail === 'settings') { links.forEach(update => update()); count(); } });
  for (const creator of ['azkar']) {
    const back = document.querySelector('#' + creator + 'studio-view [data-go="studio"]');
    if (back) back.after(make('button', { type: 'button', className: 'secondary', textContent: '⚙ Video settings', onclick: () => show('settings') }));
  }
})();

/* My media: everything the Studio has saved on this device, to look through and delete. */
(() => {
  const host = document.getElementById('media-groups');
  if (!host) return;
  const button = document.getElementById('media-delete'), summary = document.getElementById('media-summary');
  const GROUPS = [['footage', 'Background videos'], ['background-image', 'Background pictures'], ['export', 'Finished videos']];
  const selected = new Set();
  const size = bytes => bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
  let shown = [], turn = 0;
  const update = () => {
    button.disabled = !selected.size;
    button.textContent = selected.size ? 'Delete selected (' + selected.size + ')' : 'Delete selected';
    host.querySelectorAll('.saved-media-tile').forEach(tile => tile.setAttribute('aria-pressed', String(selected.has(tile.dataset.id))));
  };
  async function draw() {
    const mine = ++turn;
    const records = (await QuranLocalStore.all()).filter(r => r.blob && GROUPS.some(g => g[0] === r.kind));
    if (mine !== turn) return;
    shown = records;
    [...selected].forEach(id => { if (!records.some(r => r.id === id)) selected.delete(id); });
    host.querySelectorAll('[src^="blob:"]').forEach(node => URL.revokeObjectURL(node.src));
    host.replaceChildren();
    summary.textContent = records.length
      ? records.length + ' file(s), ' + size(records.reduce((sum, r) => sum + r.blob.size, 0)) + '. Tap to select.'
      : 'Nothing saved yet. Videos and pictures you use or make in the Studio appear here.';
    button.hidden = !records.length;
    for (const [kind, title] of GROUPS) {
      const items = records.filter(r => r.kind === kind).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      if (!items.length) continue;
      const panel = document.createElement('div'), heading = document.createElement('h3'), all = document.createElement('button'), grid = document.createElement('div');
      panel.className = 'panel media-group'; heading.textContent = title + ' (' + items.length + ')';
      all.type = 'button'; all.className = 'secondary'; all.textContent = 'Select all';
      all.onclick = () => {
        const every = items.every(i => selected.has(i.id));
        items.forEach(i => every ? selected.delete(i.id) : selected.add(i.id)); update();
      };
      grid.className = 'saved-media-grid';
      for (const item of items) {
        const video = kind !== 'background-image';
        const tile = document.createElement('button'), thumb = document.createElement(video ? 'video' : 'img'), badge = document.createElement('span');
        tile.type = 'button'; tile.className = 'saved-media-tile'; tile.dataset.id = item.id; tile.title = item.name || title;
        tile.setAttribute('aria-label', item.name || title);
        if (video) { thumb.muted = true; thumb.playsInline = true; thumb.preload = 'metadata'; }
        thumb.src = URL.createObjectURL(item.blob) + (video ? '#t=0.1' : '');
        badge.textContent = size(item.blob.size);
        tile.append(thumb, badge);
        tile.onclick = () => { if (!selected.delete(item.id)) selected.add(item.id); update(); };
        grid.append(tile);
      }
      panel.append(heading, all, grid); host.append(panel);
    }
    update();
  }
  button.addEventListener('click', async () => {
    const items = shown.filter(r => selected.has(r.id));
    if (!items.length) return;
    if (!await QuranAsk('Delete ' + items.length + ' file(s)?', 'They will be removed from the app for good. This cannot be undone.', 'Delete')) return;
    button.disabled = true;
    try {
      for (const item of items) await QuranLocalStore.remove(item.id);
      // An old spare copy of the last background could otherwise come back.
      if (items.some(i => i.kind === 'footage')) await QuranLocalStore.remove('active-background');
      document.dispatchEvent(new CustomEvent('quranmediadeleted', { detail: items.filter(i => i.kind !== 'export').map(i => ({ name: i.name, size: i.blob.size })) }));
    } catch (error) { showProblem('Some files could not be deleted. Please try again.'); }
    selected.clear(); await draw();
  });
  document.addEventListener('viewchange', event => { if (event.detail === 'media') { selected.clear(); draw(); } });
})();
