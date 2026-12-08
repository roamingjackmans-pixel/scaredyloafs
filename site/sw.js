// Scaredy Loafs service worker (vite.config.ts fills in the cache name and the file list at build time).
// Every built file is precached on install, so the game plays offline once it has loaded once. Pages are served
// from the cache first and refreshed in the background; a new deploy has a new cache name and replaces the old one.
const CACHE = "scaredyloafs-1.0.39 (7304ac4)";
const FILES = ["./","manifest.webmanifest","icon-192.png","icon-512.png","icon-maskable.png","flash.json","config.json","assets/index-C1lB3lJW.js","assets/debug-KmG38Wvg.js","assets/flashMode-CHV9tS0K.js","assets/index-FSezCTUy.css"];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => Promise.all(FILES.map((f) => cache.add(new Request(f, { cache: 'reload' })).catch(() => {}))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('scaredyloafs-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // the account API is never cached, and config.json comes from the network when it can
  if (url.pathname.includes('/games/shoallhell/')) return;
  if (url.pathname.endsWith('/config.json')) {
    event.respondWith(fetch(req).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  // ?flash= runs and other query strings share the cached page
  const key = req.mode === 'navigate' ? new Request(new URL('./', self.registration.scope).href) : req;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(key, { ignoreSearch: req.mode === 'navigate' });
      const fresh = fetch(req)
        .then((res) => {
          if (res.ok && (req.mode === 'navigate' || FILES.some((f) => url.pathname.endsWith(f.replace('./', ''))))) cache.put(key, res.clone());
          return res;
        })
        .catch(() => hit);
      return hit || fresh;
    }),
  );
});
