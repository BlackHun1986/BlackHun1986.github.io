/* 우리 아이 앱 런처 서비스 워커.
 * - 루트 범위로 예전 스티커 SW(chamjal-*)를 교체합니다.
 * - 하위 앱(/sticker/, /space/, /dino/, /trike/ 등) 요청은 가로채지 않습니다.
 * - 런처 파일만 네트워크 우선으로 받고, 하위 앱 파일은 캐시하지 않습니다.
 */
const CACHE = "kids-launcher-v1";

const LAUNCHER_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./apps.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./fonts/Jua.woff",
  "./fonts/GothicA1-Regular.woff",
  "./fonts/GothicA1-Bold.woff"
];

function isLauncherPath(pathname) {
  if (pathname === "/" || pathname === "") return true;
  return /^(?:\/(?:index\.html|manifest\.json|apps\.json|sw\.js)|\/icons\/|\/fonts\/)/.test(pathname);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(LAUNCHER_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const stale = keys.filter((k) =>
      k !== CACHE && (k.startsWith("kids-launcher-") || k.startsWith("chamjal-"))
    );
    await Promise.all(stale.map((k) => caches.delete(k)));
    await self.clients.claim();
    // 예전에 루트에 설치된 스티커 앱이 캐시된 채로 남아 있으면,
    // 한 번 다시 열어 런처가 보이게 합니다.
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    await Promise.all(windows.map((client) => {
      try {
        const path = new URL(client.url).pathname;
        if (path === "/" || path === "/index.html") {
          return client.navigate("/");
        }
      } catch (err) { /* ignore */ }
      return null;
    }));
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  // 하위 앱과 아직 모르는 최상위 폴더는 절대 가로채거나 캐시하지 않습니다.
  if (!isLauncherPath(url.pathname)) return;

  event.respondWith((async () => {
    try {
      const res = await fetch(event.request, { cache: "no-store" });
      if (res.ok) {
        const copy = res.clone();
        const cache = await caches.open(CACHE);
        cache.put(event.request, copy);
      }
      return res;
    } catch (err) {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      if (event.request.mode === "navigate") {
        const fallback = await caches.match("./index.html");
        if (fallback) return fallback;
      }
      throw err;
    }
  })());
});
