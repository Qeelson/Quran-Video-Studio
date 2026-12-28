const CACHE = 'quran-studio-shell-v181';
const CORE = ['./', './index.html', './assets/icons/icon-192.png', './styles.css', './fonts/amoshref-thulth.ttf', './fonts/mushaf-hafs.ttf', './app.js', './extras.js', './assets/share/mountains.jpg', './assets/share/desert.jpg', './assets/share/night.jpg', './assets/share/sea.jpg', './assets/share/mosque.jpg', './back.js', './share-about.js', './hijri.js', './hadith.js', './hadith-studio.js', './hadith.css', './data/hadith/index.json', './data/seventy.json', './media-picker.js', './ayah-player.js', './recorded-audio.js', './library.js', './dua.css', './studio-settings.js', './preview-engine.js', './quran-data.js', './ui-select.js', './studio-access.js', './local-store.js', './split.js', './reciters.js', './timing-editor.js', './local-renderer.js', './manifest.webmanifest', './icon.svg', './theme.css', './reader.js', './mushaf.js', './mushaf.css', './mushaf-layout.json', './fonts/qpc-basmala.ttf', './stage1.js', './stage1.css', './stage2.js', './stage2.css', './stage3.js', './stage3.css', './stage4.js', './stage4.css', './toolbar.js', './backup.js', './welcome.js', './mode.js', './noor.css', './khalaf-ayah-extractor.html', './khalaf-ayah-extractor.js', './azkar.js', './azkar-data.js', './hisnul-muslim-data.js', './azkar-studio.js', './dua-data.js', './assets/hero-quran.jpg', './assets/hero-mosque.jpg'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE.map(url => new Request(url, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE && key !== 'quran-studio-text').map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.includes('/api/')) return;
  // Always prefer the live page/assets. Use the cache only when the network is unavailable.
  event.respondWith(
    fetch(event.request, { cache: 'no-cache' }).then(response => {
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then(cache => cache.put(event.request, copy)));
      }
      return response;
    }).catch(() => caches.match(event.request).then(copy => copy || Response.error()))
  );
});
