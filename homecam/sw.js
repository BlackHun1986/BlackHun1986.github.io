const CACHE = 'homecam-v4-20261223-video';
const CORE = [
  './',
  './index.html',
  './css/style.css',
  './js/qr.js',
  './js/sound.js',
  './js/draw.js',
  './js/rtc.js',
  './js/app.js',
  './manifest.json',
  './img/home_window.webp',
  './img/mascot_bear.webp',
  './img/avatar_dad.webp',
  './img/avatar_mom.webp',
  './img/avatar_grandma.webp',
  './img/avatar_grandpa.webp'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network-First for navigations and app shell JS/CSS/HTML so phones get updates immediately.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  const dest = e.request.destination;
  const path = url.pathname;
  const isShell =
    e.request.mode === 'navigate' ||
    dest === 'document' ||
    dest === 'script' ||
    dest === 'style' ||
    /\/(index\.html)?$/.test(path) ||
    path.endsWith('.js') ||
    path.endsWith('.css') ||
    path.endsWith('sw.js') ||
    path.endsWith('manifest.json');

  if (isShell) {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const clone = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, clone));
          }
          return res;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }

  // images/icons: cache-first
  e.respondWith(
    caches.match(e.request).then((cached) =>
      cached ||
      fetch(e.request).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, clone));
        }
        return res;
      })
    )
  );
});
