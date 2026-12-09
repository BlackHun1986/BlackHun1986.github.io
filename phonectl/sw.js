/* 흔들흔들 놀이터 서비스 워커
 * - 화면 파일(html/js/css/json): 네트워크 먼저, 안 되면 캐시
 * - 라이브러리(vendor), 아이콘, 글꼴: 캐시 먼저
 * (핸드폰 연결은 인터넷이 있어야 해요. 캐시는 화면을 빨리 띄우는 용도)
 */
const CACHE = "phonectl-v4";
const SHELL = [
  "./", "./index.html", "./controller.html", "./styles.css", "./controller.css", "./manifest.json",
  "./js/common.js", "./js/host.js", "./js/net.js", "./js/input.js", "./js/audio.js", "./js/draw.js", "./js/controller.js",
  "./js/games/saber.js", "./js/games/water.js", "./js/games/fly.js", "./js/games/car.js",
  "./vendor/peerjs.min.js", "./vendor/qrcode.js",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png",
  "./fonts/Jua.woff",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(SHELL.map(async (u) => {
      try {
        const url = new URL(u, self.registration.scope).href;
        const res = await fetch(url, { cache: "no-cache" });
        if (res.ok) await cache.put(url, res);
      } catch (e) { /* 다음에 다시 */ }
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE && k.startsWith("phonectl-")).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
const isStatic = (p) => /\/(vendor|icons|fonts)\//.test(p);
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  const key = url.origin + url.pathname;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (isStatic(url.pathname)) {
      const hit = await cache.match(key);
      if (hit) return hit;
    }
    try {
      const res = await fetch(req, { cache: "no-cache" });
      if (res.ok) cache.put(key, res.clone());
      return res;
    } catch (e) {
      const hit = (await cache.match(key)) || (url.pathname.endsWith("/") ? await cache.match(key + "index.html") : null);
      if (hit) return hit;
      throw e;
    }
  })());
});
