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
  // Every verse ends in a circle drawn from this pair of ornaments around its number.
  // Glyphs to the left of a circle, on the same line, belong to the next verse.
  const circles = word => word.g.filter(g => g[0] === '1c87ad9113dbeb7e-167').map(open => {
    const close = word.g.filter(g => g[0] === '1c87ad9113dbeb7e-168').sort((a, b) => Math.abs(a[1] - open[1]) - Math.abs(b[1] - open[1]))[0];
    return Math.min(open[1], close ? close[1] : open[1]);
  }).sort((a, b) => b - a);
  // How many verses come before each page (counted from the circles), and the verses in each surah.
  const BEFORE = [0,7,12,23,31,36,44,55,64,68,76,83,90,95,100,108,112,119,126,133,141,148,152,160,170,176,183,188,193,197,203,209,217,222,226,231,237,240,244,252,255,259,263,266,271,276,281,288,289,293,302,308,315,322,330,338,345,354,363,370,376,384,393,401,408,414,425,433,441,446,450,458,466,473,479,487,493,499,504,507,512,516,519,526,530,537,544,552,558,567,572,579,584,587,594,598,606,614,620,627,633,640,647,655,663,668,671,674,678,682,686,692,700,705,710,714,719,726,733,739,745,751,758,764,772,777,782,789,797,807,816,824,833,841,848,857,862,870,879,883,890,899,907,913,920,926,931,935,940,946,954,965,976,984,991,997,1005,1011,1021,1027,1035,1041,1049,1058,1074,1084,1091,1097,1103,1109,1113,1117,1124,1132,1141,1149,1160,1168,1176,1185,1193,1200,1205,1212,1221,1229,1235,1241,1248,1255,1261,1266,1271,1275,1282,1289,1296,1303,1307,1314,1321,1328,1334,1341,1346,1352,1357,1364,1370,1378,1384,1389,1397,1406,1417,1425,1434,1442,1452,1461,1470,1478,1485,1492,1501,1510,1518,1526,1535,1544,1554,1561,1570,1581,1590,1600,1610,1618,1626,1633,1639,1648,1659,1665,1674,1682,1691,1699,1707,1712,1720,1725,1735,1741,1749,1755,1760,1768,1774,1783,1792,1802,1817,1833,1853,1872,1892,1907,1915,1927,1935,1943,1955,1965,1973,1980,1988,1994,2003,2011,2019,2029,2036,2046,2061,2067,2078,2087,2095,2104,2115,2125,2133,2144,2155,2160,2167,2174,2185,2193,2201,2214,2223,2237,2250,2261,2275,2288,2301,2314,2326,2345,2360,2385,2399,2412,2424,2435,2446,2461,2473,2483,2493,2507,2518,2527,2540,2555,2564,2573,2584,2595,2600,2610,2618,2625,2633,2641,2650,2659,2667,2673,2690,2700,2715,2732,2747,2762,2777,2791,2801,2811,2818,2822,2827,2834,2844,2849,2852,2857,2866,2875,2887,2898,2910,2922,2932,2951,2971,2992,3015,3043,3068,3091,3115,3138,3159,3172,3181,3194,3203,3214,3222,3235,3247,3257,3265,3273,3280,3287,3295,3302,3311,3322,3329,3336,3346,3354,3363,3370,3378,3385,3392,3403,3414,3424,3433,3441,3450,3459,3469,3480,3488,3497,3503,3514,3523,3533,3539,3548,3555,3563,3568,3576,3583,3587,3595,3606,3613,3620,3628,3637,3645,3654,3663,3671,3678,3690,3698,3704,3717,3732,3745,3759,3775,3788,3812,3839,3864,3890,3914,3941,3970,3986,3996,4012,4031,4053,4063,4068,4079,4089,4098,4105,4114,4125,4133,4140,4149,4158,4166,4173,4182,4191,4199,4210,4218,4229,4238,4247,4256,4264,4272,4282,4287,4294,4303,4316,4323,4335,4347,4358,4372,4385,4398,4414,4432,4453,4473,4485,4495,4505,4515,4524,4530,4538,4545,4556,4564,4574,4583,4592,4598,4606,4611,4616,4623,4630,4645,4665,4681,4705,4726,4749,4766,4784,4807,4828,4852,4873,4895,4917,4941,4968,4995,5029,5055,5078,5086,5093,5099,5104,5110,5115,5125,5129,5135,5142,5150,5155,5161,5168,5177,5185,5192,5199,5208,5217,5222,5229,5236,5241,5253,5267,5286,5313,5331,5357,5385,5414,5429,5447,5460,5475,5494,5512,5542,5570,5595,5616,5641,5672,5702,5727,5758,5800,5829,5854,5884,5909,5931,5963,5993,6016,6043,6079,6098,6125,6138,6157,6176,6193,6207,6221];
  const LENGTHS = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
  const verseAt = index => {
    let surah = 1;
    while (index >= LENGTHS[surah - 1]) index -= LENGTHS[surah++ - 1];
    return { surah, ayah: index + 1 };
  };
  async function html(n, nameOf) {
    const [shape, page] = await Promise.all([glyphs(), json(pageUrl(n)), window.QuranMushaf.load('hafs')]);
    const rows = arrange(n, page, window.QuranMushaf.khalafTitles(n));
    const words = rows.flatMap(row => row.words || []);
    const top = Math.min(...words.map(w => w.t)) - 3, height = Math.max(...words.map(w => w.b)) + 3 - top;
    const width = Math.max(...rows.filter(row => row.words).map(row => natural(row.words)));
    const ids = new Map();
    // The verse being read, counted on from the first verse of the page.
    let { surah, ayah } = verseAt(BEFORE[n - 1]);
    const draw = (word, left, spans, counted) => {
    const ends = counted ? circles(word) : [];
    // Where each verse lies on this line, to shade the one being recited.
    let edge = left + word.w;
    const spread = (from, to, verse) => {
      const key = surah + ':' + verse, span = spans.get(key);
      spans.set(key, span ? [Math.min(span[0], from), Math.max(span[1], to)] : [from, to]);
    };
    if (counted) {
      ends.forEach((at, i) => { spread(left + at, edge, ayah + i); edge = left + at; });
      if (edge - left > 1 || !ends.length) spread(left, edge, ayah + ends.length);
      ayah += ends.length;
    }
    return word.g.map(([id, x, dy, size, fill]) => {
      if (!ids.has(id)) ids.set(id, 'kh' + ids.size);
      const ink = colour(fill) === '#000000' ? 'currentColor' : colour(fill);
      return '<use href="#' + ids.get(id) + '" fill="' + ink + '" transform="translate(' + (left + Number(x)) + ' ' + Number(dy) + ') scale(' + size / 1000 + ' ' + -size / 1000 + ')"/>';
    }).join('');
    };
    const lines = rows.map(row => {
      if (row.title) { surah = row.title; ayah = 1; return '<div class="qm-line qm-surah"><span>' + nameOf(row.title) + '</span></div>'; }
      let gap = row.words.length > 1 ? (width - inked(row.words)) / (row.words.length - 1) : 0;
      const centre = row.centre || row.words.length < 2 || gap > 16;
      if (centre) gap = SPACE;
      let right = centre ? (width + natural(row.words)) / 2 : width;
      // A Basmala above a surah is not one of its numbered verses.
      const spans = new Map(), counted = !(row.words.length === 1 && BASMALA.includes(row.words[0].g.map(g => g[0]).join(',')));
      const drawing = row.words.map(word => { right -= word.w; const out = draw(word, right, spans, counted); right -= gap; return out; }).join('');
      const shades = [...spans].map(([verse, [from, to]]) => '<rect class="kh-verse" data-v="' + verse + '" x="' + (from - 2) + '" y="' + top + '" width="' + (to - from + 4) + '" height="' + height + '" rx="3"/>').join('');
      return '<svg class="qm-row" viewBox="0 ' + top + ' ' + width + ' ' + height + '">' + shades + drawing + '</svg>';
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
