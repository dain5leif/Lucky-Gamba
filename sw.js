// Lucky Gamba offline support. Network first, so new uploads show up; cache when offline.
const CACHE = 'lucky-gamba-v1';
const CORE = ['./', 'manifest.json', 'icon-192.png', 'icon-512.png'];
const SDK = ['app', 'auth', 'firestore'].map(n => `https://www.gstatic.com/firebasejs/10.12.2/firebase-${n}-compat.js`);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(CORE);
    await Promise.allSettled(['favicon.svg', ...SDK].map(u => c.add(u)));
  }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('lucky-gamba-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || req.headers.has('range')) return;
  // Only this site's files and the Firebase scripts; never sign-in or database traffic.
  if (url.origin !== location.origin && !SDK.includes(req.url)) return;
  if (url.pathname.startsWith('/__/')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = req.mode === 'navigate' && url.href.startsWith(registration.scope) && /\/(index\.html)?$/.test(url.pathname) ? './' : req;
    try {
      const res = await fetch(req, url.origin === location.origin ? { cache: 'no-cache' } : undefined);
      if (res.status === 200 || res.type === 'opaque') e.waitUntil(cache.put(key, res.clone()).catch(() => {}));
      return res;
    } catch (err) {
      const hit = await cache.match(key);
      if (hit) return hit;
      throw err;
    }
  })());
});
