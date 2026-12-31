// Packs the Quran text, English and Mushaf page fonts into the Android app, so
// reading works from the first opening with no internet. Runs in the APK build:
//   node scripts/bundle-offline.mjs www
// It stops the build if anything essential is missing.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const out = process.argv[2] || 'www';
const text = path.join(out, 'quran-bundle'), fonts = path.join(out, 'mushaf-fonts');
fs.mkdirSync(path.join(text, 'pages'), { recursive: true });
fs.mkdirSync(fonts, { recursive: true });
const API = 'https://api.alquran.cloud/v1';
const wait = ms => new Promise(r => setTimeout(r, ms));
const realFetch = globalThis.fetch;

async function retry(url, options = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await realFetch(url, { ...options, cache: undefined, signal: AbortSignal.timeout(60000) });
      if (response.status === 429 || response.status >= 500) throw new Error('HTTP ' + response.status);
      return response;
    } catch (error) {
      if (attempt >= 6) throw new Error(url + ': ' + error.message);
      await wait(2000 * attempt);
    }
  }
}
async function json(url) {
  const response = await retry(url);
  if (!response.ok) throw new Error(url + ': HTTP ' + response.status);
  return response.json();
}
async function pool(items, size, work) {
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => { while (next < items.length) await work(items[next++]); }));
}
const save = (name, data) => fs.writeFileSync(path.join(text, name), JSON.stringify(data));
const numbers = Array.from({ length: 114 }, (_, i) => i + 1);

// ---- Surah list, Arabic and English ----
const list = (await json(API + '/surah')).data;
const [arabic, english] = (await Promise.all(['quran-uthmani', 'en.sahih'].map(edition => json(API + '/quran/' + edition)))).map(r => r.data.surahs);
const count = surahs => surahs.reduce((sum, s) => sum + s.ayahs.length, 0);
if (list.length !== 114 || arabic.length !== 114 || english.length !== 114 || count(arabic) !== 6236 || count(english) !== 6236)
  throw new Error('The Quran text is incomplete.');
save('surahs.json', list);
arabic.forEach(s => save('ar-' + s.number + '.json', s));
english.forEach(s => save('en-' + s.number + '.json', s));

// ---- The verses of every riwayah, made by the app's own code ----
const local = url => {
  const match = url.match(/\/surah\/(\d+)(?:\/(quran-uthmani|en\.sahih))?$/);
  if (match) return (match[2] === 'en.sahih' ? english : arabic)[match[1] - 1];
  return url === API + '/surah' ? list : null;
};
const context = {
  console, setTimeout, clearTimeout, AbortSignal, URL, Response,
  navigator: { onLine: true },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  document: { addEventListener() {}, dispatchEvent() {} },
  CustomEvent: class {},
  fetch: async (url, options) => {
    url = String(url);
    const data = url.startsWith(API) && local(url);
    return data ? new Response(JSON.stringify({ code: 200, data })) : retry(url, options);
  }
};
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync('quran-data.js', 'utf8'), context);
const data = context.QuranData;
for (const edition of ['hafs', 'warsh', 'qalun', 'shubah', 'duri', 'susi', 'bazzi']) {
  const reciter = edition === 'hafs' ? 'abu-bakr-shatri' : data.availableReciters.find(r => data.textEditionForReciter(r.id) === edition)?.id;
  if (!reciter) { console.log('No reciter for ' + edition + ': its text is not bundled.'); continue; }
  try {
    await pool(numbers, 4, async surah => {
      const verses = await data.verses(surah, reciter);
      if (!verses.length || verses.some(v => !v.arabic)) throw new Error('Empty verses in Surah ' + surah);
      // The backup source must not stand in for the verified text.
      if (verses[0].textEdition !== edition) throw new Error('Wrong edition in Surah ' + surah);
      save('pages/' + edition + '-' + surah + '.json', verses);
    });
    console.log('Bundled ' + edition + ' text.');
  } catch (error) {
    if (edition === 'hafs') throw error;
    console.log('::warning::' + edition + ' text was not bundled: ' + error.message);
  }
}

// ---- Smaller audio, listed only where it really exists ----
const small = {
  'mishary-alafasy': 'Alafasy_64kbps', 'everyayah-sudais': 'Abdurrahmaan_As-Sudais_64kbps', 'abu-bakr-shatri': 'Abu_Bakr_Ash-Shaatree_64kbps',
  husary: 'Husary_64kbps', 'abdul-basit-murattal': 'Abdul_Basit_Murattal_64kbps', 'hani-rifai': 'Hani_Rifai_64kbps',
  'mohammad-tablaway': 'Mohammad_al_Tablaway_64kbps', 'saood-ash-shuraym': 'Saood_ash-Shuraym_64kbps'
};
// Some servers leave the length off a HEAD reply, so the file itself is the fallback.
const length = async url => {
  const head = await retry(url, { method: 'HEAD', headers: { 'accept-encoding': 'identity' } });
  if (head.ok && Number(head.headers.get('content-length'))) return Number(head.headers.get('content-length'));
  const response = await retry(url);
  if (!response.ok) { console.log('  ' + response.status + ' ' + url); return 0; }
  return (await response.arrayBuffer()).byteLength;
};
const found = {};
for (const [id, folder] of Object.entries(small)) {
  try {
    const tracks = (await data.recitation(2, id)).ayahs.filter(a => [1, 50, 150, 255].includes(a.numberInSurah));
    let high = 0, low = 0;
    for (const track of tracks) {
      // Some mirrors miss files; the app then uses the second address, so it is measured too.
      const big = await length(track.audioUrl) || (track.audioSecondary[0] ? await length(track.audioSecondary[0]) : 0);
      const little = await length('https://everyayah.com/data/' + folder + '/002' + String(track.numberInSurah).padStart(3, '0') + '.mp3');
      if (!big || !little) throw new Error('not available');
      high += big; low += little;
    }
    const ratio = low / high;
    console.log(id + ': smaller audio is ' + Math.round(ratio * 100) + '% of the standard size.');
    if (ratio < 0.85) found[id] = { folder, ratio: Math.round(ratio * 100) / 100 };
  } catch (error) { console.log(id + ': no smaller audio (' + error.message + ').'); }
}
save('small-audio.json', found);

// ---- The 604 Hafs Mushaf page fonts ----
const source = fs.readFileSync('mushaf.js', 'utf8').match(/const FONTS = '([^']+)'/)[1];
await pool(Array.from({ length: 604 }, (_, i) => 'p' + String(i + 1).padStart(3, '0') + '.woff2'), 8, async name => {
  const response = await retry(source + name);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!response.ok || bytes.subarray(0, 4).toString() !== 'wOF2') throw new Error('Mushaf font ' + name + ' could not be downloaded.');
  fs.writeFileSync(path.join(fonts, name), bytes);
});
const size = dir => fs.readdirSync(dir, { withFileTypes: true }).reduce((sum, e) => sum + (e.isDirectory() ? size(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0);
console.log('Offline bundle: text ' + (size(text) / 1e6).toFixed(1) + ' MB, Mushaf pages ' + (size(fonts) / 1e6).toFixed(1) + ' MB.');
