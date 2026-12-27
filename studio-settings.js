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
    try { for (const item of await backgrounds()) await QuranLocalStore.remove(item.id); }
    finally { count(); }
  });
  document.addEventListener('viewchange', event => { if (event.detail === 'settings') { links.forEach(update => update()); count(); } });
  for (const creator of ['azkar']) {
    const back = document.querySelector('#' + creator + 'studio-view [data-go="studio"]');
    if (back) back.after(make('button', { type: 'button', className: 'secondary', textContent: '⚙ Video settings', onclick: () => show('settings') }));
  }
})();
