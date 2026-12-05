const CACHE = "hidden-game-v14";
const SHELL = ["./", "./index.html", "./styles.css", "./app.js", "./data.js", "./manifest.json", "./fonts/Jua.woff",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"];

function isShell(request, url) {
  if (request.mode === "navigate") return true;
  const d = request.destination;
  if (d === "document" || d === "script" || d === "style" || d === "manifest") return true;
  return /\.(html|js|css|json)$/.test(url.pathname) || /\/hidden\/?$/.test(url.pathname);
}
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
  caches.open(CACHE).then((cache) => Promise.all(SHELL.map(async (u) => {
    try { const res = await fetch(new URL(u, self.registration.scope), { cache: "no-store" }); if (res.ok) await cache.put(u, res); } catch (e) { }
  }))).catch(() => { });
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE && k.startsWith("hidden-")).map((k) => caches.delete(k)));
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
  // 그림은 한 번 본 것만 저장해 둬요(처음 열 때 가볍게).
  event.respondWith((async () => {
    const cached = await caches.match(event.request);
    if (cached) return cached;
    try {
      const res = await fetch(event.request);
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(event.request, copy)); }
      return res;
    } catch (e) { return Response.error(); }
  })());
});
