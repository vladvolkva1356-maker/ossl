/* Service worker: всё приложение и словари кладутся в кэш, поэтому работает без интернета.
   После изменения файлов увеличь VERSION — телефон скачает обновление при следующем запуске. */
const VERSION = 'v4';
const CACHE = 'uchu-' + VERSION;
const FILES = [
  './', 'index.html', 'styles.css', 'app.js', 'features.js', 'manifest.json',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'data/en_words.json', 'data/pl_words.json', 'data/en_sentences.json', 'data/pl_sentences.json',
  'data/en_lessons.json', 'data/pl_lessons.json',
  ...['registers', 'false_friends', 'dialogs', 'stories', 'pron'].flatMap((n) => [`data/en_${n}.json`, `data/pl_${n}.json`]),
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Сначала отдаём из кэша (быстро и офлайн), а в фоне обновляем кэш из сети.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const fresh = fetch(req).then((res) => {
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => null);
      if (cached) { e.waitUntil(fresh); return cached; }
      const res = await fresh;
      return res || (req.mode === 'navigate' ? cache.match('index.html') : Response.error());
    })
  );
});
