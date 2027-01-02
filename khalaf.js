// Khalaf an Hamzah pages drawn from the letter outlines of the Mushaf-Khalaf project
// (github.com/S-Adnan-11/Mushaf-Khalaf; edition pages attributed there to Islamweb).
// The pages and recitation colours are kept; the words are set as
// fifteen lines to fill the same frame as the other Mushafs. Fetched when needed and kept on the phone.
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
  // The letter pairs that frame a surah title, and the two drawings of the basmala.
  const TITLE = [['1c87ad9113dbeb7e-193', '1c87ad9113dbeb7e-194'], ['bbe688e060cbbfb3-155', 'bbe688e060cbbfb3-156']];
  const BASMALA = ['d99297961820831a-198,d99297961820831a-199,d99297961820831a-200', 'c96cef53e720fe11-72,c96cef53e720fe11-73,c96cef53e720fe11-74'];
  // Where the seven lines of the two opening pages begin and end, in word groups.
  const OPENING = { 1: [9, 14, 19, 25, 30, 37, 40, 43], 2: [10, 11, 21, 28, 36, 44, 49, 52] };
  const SPACE = 4;
  const inked = words => words.reduce((sum, word) => sum + word.w, 0);
  const natural = words => inked(words) + SPACE * (words.length - 1);
  // Share the words between a number of lines so the lines come out as even as possible.
  function share(words, count) {
    count = Math.max(1, Math.min(count, words.length));
    const aim = (inked(words) + SPACE * (words.length - count)) / count;
    const memo = new Map();
    const best = (from, left) => {
      const key = from * 100 + left;
      if (memo.has(key)) return memo.get(key);
      let found = { cost: Infinity, ends: [] };
      if (left === 1) found = { cost: (natural(words.slice(from)) - aim) ** 2, ends: [words.length] };
      else {
        let width = -SPACE;
        for (let end = from + 1; end <= words.length - left + 1; end++) {
          width += words[end - 1].w + SPACE;
          const rest = best(end, left - 1), cost = (width - aim) ** 2 + rest.cost;
          if (cost < found.cost) found = { cost, ends: [end, ...rest.ends] };
          if (width > aim * 1.8) break;
        }
      }
      memo.set(key, found);
      return found;
    };
    let from = 0;
    return best(0, count).ends.map(end => words.slice(from, from = end));
  }
  // The page as a list of titles and lines of words, fifteen lines as in print.
  function arrange(n, page, titles) {
    if (OPENING[n]) {
      const all = page.lines.flatMap(line => line.words), cuts = OPENING[n];
      return [{ title: n }, ...cuts.slice(0, -1).map((from, i) => ({ words: all.slice(from, cuts[i + 1]), centre: true }))];
    }
    const blocks = [];
    let skip = false, title = 0;
    for (const line of page.lines) {
      // The line under a title only carries the verse count.
      if (skip) { skip = false; continue; }
      const ids = line.words.flatMap(word => word.g.map(g => g[0]));
      if (TITLE.some(pair => pair.every(id => ids.includes(id)))) { blocks.push({ title: titles[title++] }); skip = true; }
      else if (line.words.length === 1 && BASMALA.includes(ids.join(','))) blocks.push({ words: line.words, centre: true });
      else if (blocks.at(-1)?.text) blocks.at(-1).words.push(...line.words);
      else blocks.push({ text: true, words: [...line.words] });
    }
    // Lines left for the words once titles and basmalas have theirs.
    const text = blocks.filter(b => b.text), total = text.reduce((sum, b) => sum + natural(b.words), 0);
    const free = 15 - (blocks.length - text.length);
    let left = free;
    const lines = new Map(text.map((b, i) => {
      const count = i === text.length - 1 ? left : Math.max(1, Math.min(left - (text.length - 1 - i), Math.round(free * natural(b.words) / total)));
      left -= count;
      return [b, count];
    }));
    return blocks.flatMap(b => b.text ? share(b.words, lines.get(b)).map(words => ({ words })) : [b]);
  }
  async function html(n, nameOf) {
    const [shape, page] = await Promise.all([glyphs(), json(pageUrl(n)), window.QuranMushaf.load('hafs')]);
    const rows = arrange(n, page, window.QuranMushaf.khalafTitles(n));
    const words = rows.flatMap(row => row.words || []);
    const top = Math.min(...words.map(w => w.t)) - 3, height = Math.max(...words.map(w => w.b)) + 3 - top;
    const width = Math.max(...rows.filter(row => row.words).map(row => natural(row.words)));
    const ids = new Map();
    const draw = (word, left) => word.g.map(([id, x, dy, size, fill]) => {
      if (!ids.has(id)) ids.set(id, 'kh' + ids.size);
      const ink = colour(fill) === '#000000' ? 'currentColor' : colour(fill);
      return '<use href="#' + ids.get(id) + '" fill="' + ink + '" transform="translate(' + (left + Number(x)) + ' ' + Number(dy) + ') scale(' + size / 1000 + ' ' + -size / 1000 + ')"/>';
    }).join('');
    const lines = rows.map(row => {
      if (row.title) return '<div class="qm-line qm-surah"><span>' + nameOf(row.title) + '</span></div>';
      let gap = row.words.length > 1 ? (width - inked(row.words)) / (row.words.length - 1) : 0;
      const centre = row.centre || row.words.length < 2 || gap > 16;
      if (centre) gap = SPACE;
      let right = centre ? (width + natural(row.words)) / 2 : width;
      const drawing = row.words.map(word => { right -= word.w; const out = draw(word, right); right -= gap; return out; }).join('');
      return '<svg class="qm-row" viewBox="0 ' + top + ' ' + width + ' ' + height + '">' + drawing + '</svg>';
    }).join('');
    const defs = [...ids].map(([id, name]) => '<path id="' + name + '" d="' + path(shape[id]?.d || '') + '"/>').join('');
    return window.QuranMushaf.frame(n, nameOf, rows[0].title,
      '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' + defs + '</defs></svg>' + lines);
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
    await Promise.all([glyphs(), window.QuranMushaf.load('hafs')]);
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
  return { html, saved, remove, download };
})();
