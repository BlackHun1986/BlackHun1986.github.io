// 수학 놀이터 — html/js/css는 Network-First(새 버전 바로 반영), 그림·소리·글꼴은 Cache-First
const CACHE = 'math-v2-20261226';
const CORE = ['./', './index.html', './css/style.css', './js/problems.js', './js/audio.js', './js/app.js', './manifest.json',
  './img/hero.webp', './img/mascot_hi.webp', './img/mascot_cheer.webp', './img/mascot_think.webp', './img/mascot_star.webp',
  './img/op_add.webp', './img/op_sub.webp', './img/op_mul.webp', './img/op_div.webp', './img/plate.webp', './img/cookie.webp', './img/basket.webp'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('math-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const fresh = req.mode === 'navigate' || /\.(html|js|css|json)$/.test(url.pathname) || url.pathname.endsWith('/');
  if (fresh) {
    e.respondWith(
      fetch(req).then(res => {
        if (res && res.status === 200) { const clone = res.clone(); caches.open(CACHE).then(c => c.put(req, clone)); }
        return res;
      }).catch(() => caches.match(req).then(c => c || caches.match('./index.html')))
    );
  } else {
    e.respondWith(
      caches.match(req).then(cached => cached || fetch(req).then(res => {
        if (res && res.status === 200 && res.type === 'basic') { const clone = res.clone(); caches.open(CACHE).then(c => c.put(req, clone)); }
        return res;
      }))
    );
  }
});
