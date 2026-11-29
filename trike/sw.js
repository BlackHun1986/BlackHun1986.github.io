const CACHE = "trike-travel-v4";
const ASSETS = [
  "./", "./index.html", "./styles.css", "./app.js", "./data.js", "./manifest.json",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png",
  "./fonts/Jua.woff", "./audio/lines.json",
  "./assets/chars/hero.webp", "./assets/chars/korea.webp", "./assets/chars/parasaur.webp", "./assets/chars/stego.webp",
  "./assets/chars/babyrex.webp", "./assets/chars/brachio.webp", "./assets/chars/ptera.webp", "./assets/chars/ankylo.webp",
  "./assets/chars/pachy.webp", "./assets/chars/plesio.webp", "./assets/chars/proto.webp", "./assets/chars/maia.webp",
  "./assets/chars/ovi.webp", "./assets/chars/spino.webp", "./assets/chars/edmonto.webp",
  "./assets/bg/beach.webp", "./assets/bg/field.webp", "./assets/bg/forest.webp", "./assets/bg/lake.webp", "./assets/bg/volcano.webp"
];

function isShell(request, url) {
  if (request.mode === "navigate") return true;
  const dest = request.destination;
  if (dest === "document" || dest === "script" || dest === "style" || dest === "manifest") return true;
  const p = url.pathname;
  return /\.(html|js|css|json)$/.test(p) || /\/trike\/?$/.test(p);
}

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
  caches.open(CACHE).then((cache) => Promise.all(ASSETS.map(async (u) => {
    try {
      const res = await fetch(new URL(u, self.registration.scope), { cache: "no-store" });
      if (res.ok) await cache.put(u, res);
    } catch (e) { }
  }))).catch(() => { });
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE && k.startsWith("trike-")).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (isShell(event.request, url)) {
    // HTML/JS/CSS는 항상 네트워크 먼저: 새로고침 한 번이면 새 버전이 떠요.
    event.respondWith((async () => {
      try {
        const res = await fetch(event.request, { cache: "no-store" });
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(event.request, copy)); }
        return res;
      } catch (e) {
        return (await caches.match(event.request, { ignoreSearch: true })) || (await caches.match("./index.html"));
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const cached = await caches.match(event.request);
    if (cached) {
      event.waitUntil(fetch(event.request).then((res) => {
        if (res.ok) return caches.open(CACHE).then((c) => c.put(event.request, res));
      }).catch(() => { }));
      return cached;
    }
    try {
      const res = await fetch(event.request);
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(event.request, copy)); }
      return res;
    } catch (e) { return cached || Response.error(); }
  })());
});
