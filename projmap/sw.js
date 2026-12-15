/* 예전 빔 영역 맞추기(/projmap/) 서비스 워커 — 이제 스스로 해제하고 캐시를 지워요.
 * 앱은 https://blackhun1986.github.io/hun-tools/projmap/ 으로 옮겨졌어요. */
self.addEventListener("install", (event) => { self.skipWaiting(); });
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("projmap-")).map((k) => caches.delete(k)));
    } catch (e) {}
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: "window" });
    for (const c of clients) { try { c.navigate(c.url); } catch (e) {} }
  })());
});
self.addEventListener("fetch", (event) => {
  // 캐시를 쓰지 않고 네트워크에서 새 페이지(이동 페이지)를 받아요.
  if (event.request.mode === "navigate") event.respondWith(fetch(event.request, { cache: "no-store" }));
});
