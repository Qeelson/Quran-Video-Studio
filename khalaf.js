// Khalaf an Hamzah pages drawn from the letter outlines of the Mushaf-Khalaf project
// (github.com/S-Adnan-11/Mushaf-Khalaf; edition pages attributed there to Islamweb).
// The printed lines and recitation colours are kept. Fetched when needed and kept on the phone.
window.QuranKhalaf = (() => {
  const BASE = 'https://raw.githubusercontent.com/S-Adnan-11/Mushaf-Khalaf/69c205a1bdccd0fdda21eb90bd201cbcf4ac3c1d/assets/edition/';
  const CACHE = 'quran-studio-text';
  const pageUrl = n => BASE + 'pages/' + String(n).padStart(3, '0') + '.qpg';
  async function json(url) {
    let store;
    try { store = await caches.open(CACHE); const hit = await store.match(url); if (hit) return await hit.json(); } catch (e) {}
    const response = await fetch(url, { signal: AbortSignal.timeout?.(60000) });
    if (!response.ok) throw new Error('Server replied ' + response.status + '.');
    const copy = response.clone(), data = await response.json();
    try { await store?.put(url, copy); } catch (e) {}
    return data;
  }
  let shapes;
  const glyphs = () => shapes ||= json(BASE + 'glyphs.json').catch(e => { shapes = null; throw e; });
  // Only plain drawing data is allowed into the page.
  const path = d => /^[A-Za-z0-9 ,.+-]*$/.test(d) ? d : '';
  const colour = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#000000';
  async function svg(n) {
    const [shape, page] = await Promise.all([glyphs(), json(pageUrl(n))]);
    const words = page.lines.flatMap(line => line.words.map(word => ({ y: Number(line.y), word })));
    const left = Math.min(...words.map(w => w.word.x)) - 8, right = Math.max(...words.map(w => w.word.x + w.word.w)) + 8;
    const top = Math.min(...words.map(w => w.y + w.word.t)) - 8, bottom = Math.max(...words.map(w => w.y + w.word.b)) + 8;
    const ids = new Map();
    const drawing = words.map(({ y, word }) => word.g.map(([id, x, dy, size, fill]) => {
      if (!ids.has(id)) ids.set(id, 'kh' + ids.size);
      return '<use href="#' + ids.get(id) + '" fill="' + colour(fill) + '" transform="translate(' + (Number(word.x) + Number(x)) + ' ' + (y + Number(dy)) + ') scale(' + size / 1000 + ' ' + -size / 1000 + ')"/>';
    }).join('')).join('');
    const defs = [...ids].map(([id, name]) => '<path id="' + name + '" d="' + path(shape[id]?.d || '') + '"/>').join('');
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + [left, top, right - left, bottom - top].join(' ') + '" role="img" aria-label="Khalaf an Hamzah Mushaf, page ' + n + '"><defs>' + defs + '</defs>' + drawing + '</svg>';
  }
  const savedRequests = async () => {
    const store = await caches.open(CACHE);
    return { store, keys: (await store.keys()).filter(request => request.url.startsWith(BASE + 'pages/')) };
  };
  const saved = async () => { try { return (await savedRequests()).keys.length; } catch (e) { return 0; } };
  async function remove() {
    const { store, keys } = await savedRequests();
    for (const request of keys) await store.delete(request);
    await store.delete(BASE + 'glyphs.json'); shapes = null;
  }
  async function download(progress, stopped) {
    await glyphs();
    let next = 1, done = 0;
    const worker = async () => {
      while (next <= 604 && !stopped()) { await json(pageUrl(next++)); progress(++done); }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    const count = await saved();
    if (!stopped() && count < 604) throw new Error('Only ' + count + ' pages could be kept. Check the free space.');
  }
  // The scanned pictures used before would only take up space now.
  globalThis.caches?.open(CACHE).then(async store => {
    for (const request of await store.keys()) if (/\/khalaf\/\d+\.jpg$/.test(request.url)) await store.delete(request);
  }).catch(() => {});
  return { svg, saved, remove, download };
})();
