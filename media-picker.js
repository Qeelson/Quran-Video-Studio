/* One library of saved backgrounds, shared by Quran, Dua and Azkar videos. */
window.SavedMedia = (() => {
  const all = async () => (await QuranLocalStore.all()).filter(item => (item.kind === 'footage' || item.kind === 'background-image') && item.blob);
  const same = (a, b) => a.kind === b.kind && a.name === b.name && a.blob?.size === b.size;
  const renders = new WeakMap();
  // Save new uploads once, even if another creator already holds the same file.
  async function save(files, kind, creator) {
    const saved = await all();
    for (const file of files) {
      if (saved.some(item => same(item, { kind, name: file.name, size: file.size }))) continue;
      await QuranLocalStore.put({ id: creator + '-background-' + kind + '-' + file.name + '-' + file.size + '-' + file.lastModified, kind, name: file.name, type: file.type, updatedAt: Date.now(), lastModified: file.lastModified, blob: file, creator });
    }
  }
  // Thumbnails of every saved video and picture. Tapping selects; videos and pictures are not mixed.
  async function render(host, selected, onChange) {
    const turn = (renders.get(host) || 0) + 1;
    renders.set(host, turn);
    const items = (await all()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    if (renders.get(host) !== turn) return;
    host.querySelectorAll('[src^="blob:"]').forEach(node => URL.revokeObjectURL(node.src));
    host.replaceChildren();
    host.className = 'saved-media-grid';
    if (!items.length) { host.textContent = 'Nothing saved yet. Files you add in any video creator appear here.'; return; }
    for (const item of items) {
      const video = item.kind === 'footage';
      const tile = document.createElement('button');
      tile.type = 'button'; tile.title = item.name; tile.className = 'saved-media-tile';
      tile.setAttribute('aria-label', (video ? 'Video ' : 'Picture ') + item.name);
      tile.setAttribute('aria-pressed', String(selected.some(file => file.name === item.name && file.size === item.blob.size)));
      const thumb = document.createElement(video ? 'video' : 'img');
      if (video) { thumb.muted = true; thumb.playsInline = true; thumb.preload = 'metadata'; }
      thumb.src = URL.createObjectURL(item.blob) + (video ? '#t=0.1' : '');
      const badge = document.createElement('span'); badge.textContent = video ? '▶ Video' : 'Picture';
      tile.append(thumb, badge);
      tile.addEventListener('click', () => {
        const file = new File([item.blob], item.name, { type: item.type || (video ? 'video/mp4' : 'image/jpeg'), lastModified: item.lastModified || item.updatedAt });
        const kept = selected.filter(other => other.type.startsWith('video/') === video);
        const at = kept.findIndex(other => other.name === file.name && other.size === file.size);
        if (at < 0) kept.push(file); else kept.splice(at, 1);
        onChange(kept, video ? 'video' : 'image');
      });
      host.append(tile);
    }
  }
  // Show the first chosen background behind the still preview.
  function backdrop(host, file) {
    if (!host || host.savedFile === file) return;
    host.savedFile = file;
    if (host.savedUrl) URL.revokeObjectURL(host.savedUrl);
    host.savedUrl = file ? URL.createObjectURL(file) : null;
    host.querySelector('[data-still]')?.remove();
    if (!file) return;
    const video = file.type.startsWith('video/');
    const node = document.createElement(video ? 'video' : 'img');
    node.dataset.still = '';
    node.style.cssText = 'width:100%;height:100%;object-fit:cover';
    if (video) { node.muted = true; node.playsInline = true; node.preload = 'metadata'; }
    node.src = host.savedUrl + (video ? '#t=0.1' : '');
    host.append(node);
  }
  return { save, render, backdrop };
})();
