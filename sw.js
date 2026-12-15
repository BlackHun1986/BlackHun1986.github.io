/* 우리 아이 앱 런처 서비스 워커.
 * - 루트 범위로 예전 스티커 SW(chamjal-*)를 교체합니다.
 * - 하위 앱(/sticker/, /space/, /dino/, /trike/ 등) 요청은 가로채지 않습니다.
 * - 런처 파일만 네트워크 우선으로 받고, 하위 앱 파일은 캐시하지 않습니다.
 */
const CACHE = "kids-launcher-v10";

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
    // navigate()를 waitUntil 안에서 await 하면, 그 이동을 이 워커가
    // 다시 받아 활성화가 끝나지 못하고 서로 기다릴 수 있습니다.
    // 활성화가 끝난 뒤에 루트 탭만 한 번 다시 엽니다.
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        try {
          const path = new URL(client.url).pathname;
          if (path === "/" || path === "/index.html") client.navigate("/");
        } catch (err) { /* ignore */ }
      }
    });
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
      // 주소만 다시 요청해서, 이 워커의 fetch 핸들러로 재진입하지 않게 합니다.
      const res = await fetch(url.href, { cache: "no-store", credentials: "same-origin" });
      if (res.ok) {
        const cache = await caches.open(CACHE);
        cache.put(url.href, res.clone());
      }
      return res;
    } catch (err) {
      const cached = (await caches.match(event.request)) || (await caches.match(url.href)) || (await caches.match("./index.html"));
      if (cached) return cached;
      throw err;
    }
  })());
});
