const CACHE = 'quran-studio-shell-v106';
const CORE = ['./', './index.html', './styles.css', './fonts/amoshref-thulth.ttf', './app.js', './preview-engine.js', './quran-data.js', './local-store.js', './local-renderer.js', './manifest.webmanifest', './icon.svg', './theme.css', './reader.js', './stage1.js', './stage1.css', './stage2.js', './stage2.css', './toolbar.js', './mode.js', './noor.css', './khalaf-ayah-extractor.html', './khalaf-ayah-extractor.js', './azkar.js', './azkar-data.js', './hisnul-muslim-data.js', './azkar-studio.js', './dua.js', './dua-data.js', './dua.css', './dua-studio.js', './assets/hero-quran.jpg', './assets/hero-mosque.jpg'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE.map(url => new Request(url, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE && key !== 'quran-studio-text').map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.includes('/api/')) return;
  // Newest version first, so fixes arrive on the next load; the saved copy when offline or slow.
  const fresh = fetch(event.request, { cache: 'no-cache' }).then(response => {
    if (response.ok) { const copy = response.clone(); event.waitUntil(caches.open(CACHE).then(cache => cache.put(event.request, copy))); }
    return response;
  });
  const saved = () => caches.match(event.request);
  const slow = new Promise(resolve => setTimeout(resolve, 4000)).then(saved);
  event.respondWith(Promise.race([fresh, slow.then(copy => copy || fresh)]).catch(() => saved().then(copy => copy || Response.error())));
});
