// Validate the static app files, service-worker cache and Android web asset bundle.
const fs = require('node:fs');
const html = fs.readFileSync('index.html', 'utf8');
const workflow = fs.readFileSync('.github/workflows/android-apk.yml', 'utf8');
const copyLine = workflow.split(String.fromCharCode(10)).find(line => line.includes('cp index.html'));
if (!copyLine) throw new Error('Android asset copy command is missing.');
const copied = new Set(copyLine.trim().split(/\s+/));
const refs = [...html.matchAll(/(?:src|href)=["']\.\/([^"'?#]+)["']/g)]
  .map(match => match[1]).filter(file => !file.startsWith('#'));
const missingHtml = [...new Set(refs.filter(file => !fs.existsSync(file)))];
if (missingHtml.length) throw new Error('Missing local HTML assets: ' + missingHtml.join(', '));
const missingAndroid = [...new Set(refs.filter(file => !copied.has(file) && !file.startsWith('fonts/') && !file.startsWith('assets/')))];
if (missingAndroid.length) throw new Error('HTML assets missing from Android build: ' + missingAndroid.join(', '));
const scripts = [...html.matchAll(/<script src=["']\.\/([^"']+)["']/g)].map(match => match[1]);
const missingScripts = scripts.filter(file => !copied.has(file));
if (missingScripts.length) throw new Error('Scripts missing from Android build: ' + missingScripts.join(', '));
const sw = fs.readFileSync('sw.js', 'utf8');
const coreMatch = sw.match(/const CORE = \[(.*?)\];/s);
if (!coreMatch) throw new Error('Service worker CORE cache list is missing.');
const cached = [...coreMatch[1].matchAll(/['"]\.\/([^'"]+)['"]/g)].map(match => match[1]);
const missingCache = cached.filter(file => !fs.existsSync(file));
if (missingCache.length) throw new Error('Missing service-worker cache assets: ' + missingCache.join(', '));
if (!copied.has('sw.js')) throw new Error('Service worker is missing from the Android build.');
const scriptOrder = ['local-store.js', 'local-renderer.js', 'azkar-data.js', 'hisnul-muslim-data.js', 'azkar-studio.js', 'dua-data.js', 'dua.js', 'dua-studio.js'];
const positions = scriptOrder.map(file => html.indexOf('<script src="./' + file + '"'));
if (positions.some(position => position < 0) || positions.some((position, index) => index > 0 && position <= positions[index - 1])) {
  throw new Error('Shared renderer and Dua data must load before Dua Studio.');
}
const duaStudio = fs.readFileSync('dua-studio.js', 'utf8');
const azkarStudio = fs.readFileSync('azkar-studio.js', 'utf8');
const renderer = fs.readFileSync('local-renderer.js', 'utf8');
const store = fs.readFileSync('local-store.js', 'utf8');
const appJs = fs.readFileSync('app.js', 'utf8');
for (const [name, source] of [['Dua Studio', duaStudio], ['Azkar Studio', azkarStudio]]) {
  if (!source.includes('QuranLocalRenderer.renderSlides') || !source.includes('QuranLocalRenderer.previewSlides')) {
    throw new Error(name + ' is not using the shared preview and export engine.');
  }
  if (source.includes('new MediaRecorder') || source.includes('captureStream(')) {
    throw new Error(name + ' still contains a separate video export implementation.');
  }
}
if (!renderer.includes('async renderSlides') || !renderer.includes('previewSlides(')) {
  throw new Error('Shared video preview/export engine is incomplete.');
}
if (!store.includes('quranstorechange') || !appJs.includes("window.addEventListener('quranstorechange'")) {
  throw new Error('My Projects is not notified when locally saved videos change.');
}
if (!appJs.includes("id='generated-video-library'") && !html.includes('id="generated-video-library"')) {
  throw new Error('My Projects video library container is missing.');
}
if (!appJs.includes("records.filter(x=>x.kind==='export'") ||
    !duaStudio.includes("kind:'export'") || !azkarStudio.includes("kind:'export'")) {
  throw new Error('Quran, Dua and Azkar exports are not all stored in the My Projects library.');
}
if (!renderer.includes('const stream=canvas.captureStream(30)') ||
    !renderer.includes('stream.getTracks().forEach') ||
    duaStudio.includes('new MediaRecorder') || azkarStudio.includes('new MediaRecorder')) {
  throw new Error('Shared recording stream scope or creator engine integration is invalid.');
}
if (!appJs.includes("quran-studio-timings-v2-'+surahSelect.value+'-'+(reciterSelect.value||'unselected')") ||
    !appJs.includes('loadVerseTimingOverrides()') || !renderer.includes('visibleEnd=Number.isFinite(override?.end)?override.end:activeTrack.duration')) {
  throw new Error('Reciter-specific, audio-duration-based subtitle timing is incomplete.');
}
if (!duaStudio.includes("kind:'creator-audio'") || !azkarStudio.includes("kind:'creator-audio'") ||
    !duaStudio.includes('function splitWords') || !azkarStudio.includes('function splitWords') ||
    !duaStudio.includes('getAudioDuration') || !azkarStudio.includes('getAudioDuration') ||
    !azkarStudio.includes('repeatCounter') || !renderer.includes('slide.audioFile')) {
  throw new Error('Per-item audio, text splitting, duration estimation or repeat handling is incomplete.');
}
if (html.includes('id="dua-video-audio"') || html.includes('id="azkar-video-audio"')) {
  throw new Error('Legacy single-track audio inputs remain in the Dua or Azkar creator.');
}
if (!html.includes('dua-video-saved-backgrounds') || !html.includes('azkar-video-saved-backgrounds')) {
  throw new Error('Saved background selectors are missing from a creator.');
}
if (!azkarStudio.includes('repeatCounts') || !azkarStudio.includes('repeatInput') ||
    !renderer.includes('textCanvas') || !renderer.includes('bg.currentTime=0') ||
    !duaStudio.includes("textCanvas:$('dua-video-preview-overlay')") ||
    !azkarStudio.includes("textCanvas:$('azkar-video-preview-overlay')")) {
  throw new Error('Creator preview is not using the same text renderer and background sequence as export.');
}
if (!workflow.includes('ANDROID_KEYSTORE_BASE64') || !workflow.includes('assembleRelease') ||
    !workflow.includes('versionCode') || !workflow.includes('versionName')) {
  throw new Error('Android release signing or monotonically increasing version configuration is missing.');
}
if (!html.includes('stage1.css') || !html.includes('stage1.js') || !workflow.includes('stage1.js') || !sw.includes('./stage1.js') || !sw.includes('./stage1.css')) throw new Error('Stage 1 assets are not wired into web, Android and offline builds.');
if (!html.includes('stage2.css') || !html.includes('stage2.js') || !workflow.includes('stage2.js') || !workflow.includes('stage2.css') || !sw.includes('./stage2.js') || !sw.includes('./stage2.css')) throw new Error('Stage 2 assets are not wired into web, Android and offline builds.');
if (!html.includes('stage3.css') || !html.includes('stage3.js') || !workflow.includes('stage3.js') || !workflow.includes('stage3.css') || !sw.includes('./stage3.js') || !sw.includes('./stage3.css') || !workflow.includes('@capacitor/local-notifications')) throw new Error('Stage 3 assets or Android notifications are not wired into web, Android and offline builds.');
const stage3 = fs.readFileSync('stage3.js', 'utf8');
for (const feature of ['Qibla compass','Friday · Surah Al-Kahf','LocalNotifications','Geolocation','QuranLocalStore.put','stage3-audio','playOffline']) if (!stage3.includes(feature)) throw new Error('Stage 3 feature is missing: ' + feature);
if (!workflow.includes('@capacitor/geolocation')) throw new Error('Android geolocation plugin is missing from the build.');
const stage2 = fs.readFileSync('stage2.js', 'utf8');
for (const feature of ['MEMORISATION MODE','SPACED REVISION','s2-plan-days','s2-pages-read','dueAt','quran:opened']) if (!stage2.toLowerCase().includes(feature.toLowerCase())) throw new Error('Stage 2 feature is missing: ' + feature);
const stage1 = fs.readFileSync('stage1.js', 'utf8');
for (const feature of ['DAILY AYAH','data-s1-tab="juz"','data-s1-tab="saved"','STREAK_KEY','TASBIH_KEY','Explore','60000','quran:profile-updated','textEditionForReciter']) if (!stage1.includes(feature)) throw new Error('Stage 1 feature is missing: ' + feature);
if (stage1.includes("if(e.detail==='reader')markReadingDay()") || stage1.includes("dataset.view==='reader')markReadingDay()")) throw new Error('Reading streak must not be awarded just for opening the reader.');
const reader = fs.readFileSync('reader.js', 'utf8');
if (stage1.includes('Sleep timer') || !html.includes('id="sleep-timer-open"')) throw new Error('There must be one sleep timer, in the player.');
if (!reader.includes("new CustomEvent('quran:ayah-played'")) throw new Error('Reader must report ayah playback progress to the sleep timer.');
if (['off','ayah','surah'].some(mode => !html.includes('data-repeat="' + mode + '"'))) throw new Error('The player must offer ayah and Surah repeat.');
if (!reader.includes("new CustomEvent('quran:profile-updated')")) throw new Error('Bookmark changes must notify the Stage 1 saved-ayah list.');
// A stray closing tag here once pushed every later screen off the page.
const opened = [];
for (const [, closing, tag] of html.matchAll(/<(\/?)(main|section|div|dialog)\b/g)) {
  if (!closing) opened.push(tag);
  else if (opened.pop() !== tag) throw new Error('index.html has a mismatched </' + tag + '>.');
}
if (opened.length) throw new Error('index.html has unclosed tags: ' + opened.join(', '));

console.log('Static assets, Android bundle, shared creator preview/export, local projects, reciter timing, per-item audio, repeats, Android release configuration and Stage 1 experience passed.');
const stage2Updated = fs.readFileSync('stage2.js','utf8');
for (const feature of ['Hide words','Reveal answer','repeat-ayah','repeat-surah','quran:repeat-mode','Your memorisation list','s2-plan-days','s2-pages-read']) if (!stage2Updated.includes(feature)) throw new Error('Stage 2 feature is missing: '+feature);
const readerUpdated = fs.readFileSync('reader.js','utf8');
if (!readerUpdated.includes("repeatMode === 'surah'") || !readerUpdated.includes("repeatMode === 'ayah'") || !readerUpdated.includes("quran:repeat-mode")) throw new Error('Ayah and Surah repeat modes are not wired into the reader.');
if (!html.includes('data-go="stage2"')) throw new Error('Stage 2 home shortcut is missing.');
for (const feature of ['s2-surah-select','s2-ayah-select','QuranData.verses(selectionSurah,reciter)','practiceAyah','loadSelectedAyah','selectedAyah={surah:selectionSurah','dueAt<=Date.now()']) {
  if (!stage2Updated.includes(feature)) throw new Error('Stage 2 Hifz/Murajaah flow is incomplete: ' + feature);
}
if (!stage2Updated.includes('match(/\\d+/)')) throw new Error('Stage 2 must correctly read ayah numbers in Mushaf view.');
if (!stage2Updated.includes('const item=data.hifz.find(x=>x.key===key(current.surah,current.ayah,current.textEdition))')) throw new Error('Stage 2 review status must update the saved Hifz record, not a detached copy.');
if (!stage2Updated.includes('selectionLoadToken')) throw new Error('Stage 2 ayah selector must ignore stale asynchronous text loads.');
if (!fs.readFileSync('stage2.css','utf8').includes('.s2-ayah-picker')) throw new Error('Stage 2 Surah and ayah selector styling is missing.');

const stage4 = fs.readFileSync('stage4.js', 'utf8');
for (const feature of ['Ramadan Companion','Suhoor ends','Iftar','Taraweeh completed','s4-fasted','s4-prayer','Quran pages read today','Study Circles','create-circle','export-circle','import-circle','Reading goal','not live-synchronised']) {
  if (!stage4.toLowerCase().includes(feature.toLowerCase())) throw new Error('Stage 4 feature is missing: ' + feature);
}
if (!html.includes('data-view="stage4"') || !html.includes('data-go="stage4"')) throw new Error('Stage 4 navigation and home shortcut are missing.');
if (!html.includes('./stage4.css') || !html.includes('./stage4.js')) throw new Error('Stage 4 assets are not wired into the app.');
if (!workflow.includes('stage4.js') || !workflow.includes('stage4.css')) throw new Error('Stage 4 assets are missing from the Android build.');


// Stage 5: final integration checks across the complete six-stage roadmap.
const coreReader = fs.readFileSync('reader.js', 'utf8');
const coreData = fs.readFileSync('quran-data.js', 'utf8');
const localStore = fs.readFileSync('local-store.js', 'utf8');
for (const file of ['app.js','quran-data.js','reader.js','local-store.js','stage1.js','stage2.js','stage3.js','stage4.js']) {
  if (!fs.existsSync(file)) throw new Error('Stage 5 core integration file is missing: ' + file);
}
for (const view of ['stage2','stage3','stage4']) {
  if (!html.includes('data-view="' + view + '"') || !appJs.includes(view + ':')) {
    throw new Error('Stage 5 navigation or view title is missing for ' + view + '.');
  }
  if (!html.includes('data-go="' + view + '"')) throw new Error('Stage 5 home shortcut is missing for ' + view + '.');
  if (!sw.includes('./' + view + '.js') || !sw.includes('./' + view + '.css')) {
    throw new Error('Stage 5 offline cache is missing ' + view + ' assets.');
  }
  if (!workflow.includes(view + '.js') || !workflow.includes(view + '.css')) {
    throw new Error('Stage 5 Android bundle is missing ' + view + ' assets.');
  }
}
if (!appJs.includes("document.dispatchEvent(new CustomEvent('viewchange'")) {
  throw new Error('Stage 5 view navigation does not publish view changes.');
}
if (!coreReader.includes("quran:repeat-mode") || !coreReader.includes("repeatMode === 'ayah'") || !coreReader.includes("repeatMode === 'surah'")) {
  throw new Error('Stage 5 Quran reader repeat controls are not integrated.');
}
for (const method of ['async function put','async function all','async function remove']) {
  if (!localStore.includes(method)) throw new Error('Stage 5 local storage is missing ' + method + '.');
}
if (!coreData.includes('async function recitation') || !coreData.includes('audioUrl')) {
  throw new Error('Stage 5 recitation data is not available to online and offline audio features.');
}
if (!html.includes('data-repeat="ayah"') || !html.includes('data-repeat="surah"')) {
  throw new Error('Stage 5 player must expose both Repeat Ayah and Repeat Surah.');
}
if (html.includes('data-view="prayer-times"') || html.includes('data-view="tafsir"') ||
    html.includes('id="playback-speed"')) {
  throw new Error('Stage 5 must not reintroduce deferred Prayer Times, Tafsir or playback speed.');
}
console.log('Stage 5 cross-stage integration checks passed for core Quran reading, Stages 1–4, navigation, repeat modes, local storage, Android assets and offline cache.');


// Android/WebView responsive compatibility regression checks.
const androidHtml = fs.readFileSync('index.html','utf8');
const androidCss = fs.readFileSync('styles.css','utf8');
const androidWorkflow = fs.readFileSync('.github/workflows/android-apk.yml','utf8');
if (!androidHtml.includes('viewport-fit=cover') || !androidHtml.includes('interactive-widget=resizes-content')) {
  throw new Error('Mobile viewport and display-cutout configuration is missing.');
}
for (const token of ['safe-area-inset-top','safe-area-inset-bottom','pointer:coarse','min-height:48px','orientation:landscape','100dvh']) {
  if (!androidCss.includes(token)) throw new Error('Android responsive compatibility rule is missing: '+token);
}
if (!androidWorkflow.includes('@capacitor/android@^7')) {
  throw new Error('Android Capacitor platform build is missing.');
}
console.log('Android viewport, safe-area, touch-target and responsive-layout checks passed.');


// Native Android system bars must not overlay the Quran reader toolbar.
if (!workflow.includes('WindowCompat.setDecorFitsSystemWindows(getWindow(), true)') ||
    !workflow.includes('setStatusBarColor(Color.rgb(8, 26, 20))') ||
    !workflow.includes('setNavigationBarColor(Color.rgb(8, 26, 20))')) {
  throw new Error('Android native status/navigation bar insets are not configured.');
}
const readerTheme = fs.readFileSync('theme.css','utf8');
for (const token of ['safe-area-inset-top','reader-options .secondary','min-height:46px','#reader-view .reader-bar']) {
  if (!readerTheme.includes(token)) throw new Error('Reader toolbar safe-area/touch target rule missing: '+token);
}
console.log('Android native system-bar insets and Quran reader touch-target checks passed.');


// Exercise the shared saved-media duplicate check against an existing local library.
const vm = require('node:vm');
async function verifySavedMediaDuplicates() {
  const records = [];
  const sandbox = {
    window: {},
    WeakMap,
    URL,
    QuranLocalStore: {
      all: async () => records,
      put: async record => { records.push(record); }
    }
  };
  vm.runInNewContext(fs.readFileSync('media-picker.js','utf8'), sandbox);
  const file = (name, size) => ({ name, size, type:'image/jpeg', lastModified:1 });
  await sandbox.window.SavedMedia.save([file('first.jpg',100)],'background-image','dua');
  await sandbox.window.SavedMedia.save([file('first.jpg',100)],'background-image','azkar');
  if (records.length !== 1) throw new Error('Shared saved-media library stored a duplicate file twice.');
  await sandbox.window.SavedMedia.save([file('second.jpg',200)],'background-image','azkar');
  if (records.length !== 2) throw new Error('Shared saved-media library failed to store a new file after an existing item.');
  console.log('Shared saved-media duplicate and subsequent upload checks passed.');
}
verifySavedMediaDuplicates().catch(error => { console.error(error); process.exitCode = 1; });


const mushafReader = fs.readFileSync('reader.js','utf8');
const mushafStyles = fs.readFileSync('styles.css','utf8');
for (const feature of ['data-mushaf-page','renderMushafPager','changeMushafPage','touchstart','touchend','data-first-index','data-last-index']) {
  if (!mushafReader.includes(feature)) throw new Error('Mushaf page turning is missing: '+feature);
}
if (!mushafReader.includes("'<div class=\"mushaf-pages\">' + pageMarkup + '</div>'")) {
  throw new Error('Mushaf page markup is not inserted into the page container.');
}
if (!mushafStyles.includes('.mushaf-page-controls') || !mushafStyles.includes('.mushaf-swipe-hint')) {
  throw new Error('Mushaf page navigation styling is missing.');
}
console.log('Mushaf page controls, page grouping and touch navigation checks passed.');

// The reciter data must load: a startup error here leaves the whole app empty.
globalThis.window=globalThis.window||{};
globalThis.localStorage=globalThis.localStorage||{getItem:()=>null,setItem(){}};
require('./quran-data.js');
if(!window.QuranData.availableReciters.some(r=>r.name.includes('Khalaf')))throw new Error('Khalaf reciters missing');
