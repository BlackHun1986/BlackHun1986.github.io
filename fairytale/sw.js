const CACHE = "fairytale-v2";
const SHELL = ["./", "./index.html", "./styles.css", "./app.js", "./manifest.json", "./fonts/Jua.woff", "./stories/index.json",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"];

function isShell(request, url) {
  if (request.mode === "navigate") return true;
  const d = request.destination;
  if (d === "document" || d === "script" || d === "style" || d === "manifest") return true;
  return /\.(html|js|css|json)$/.test(url.pathname) || /\/fairytale\/?$/.test(url.pathname);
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
    await Promise.all(keys.filter((k) => k !== CACHE && k.startsWith("fairytale-")).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.headers.has("range")) return; // 소리 파일 부분 요청은 브라우저에 맡겨요
  if (isShell(event.request, url)) {
    // HTML/JS/CSS/책 목록은 항상 네트워크 먼저: 새 책이 바로 보여요.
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
  // 그림·소리는 한 번 본 것만 저장해 둬요(파일 이름에 내용 해시가 있어 바뀌면 새로 받아요).
  event.respondWith((async () => {
    const cached = await caches.match(event.request);
    if (cached) return cached;
    try {
      const res = await fetch(event.request);
      if (res.ok && res.status === 200) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(event.request, copy)); }
      return res;
    } catch (e) { return Response.error(); }
  })());
});
