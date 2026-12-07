/* 우리집체육관 서비스 워커
 * - 화면 파일(html/js/css/json): 네트워크 먼저, 안 되면 캐시
 * - 몸 인식 모델/엔진, 아이콘, 글꼴: 캐시 먼저 (크고 잘 안 바뀜)
 */
const CACHE = "home-gym-v11";
const SHELL = [
  "./", "./index.html", "./styles.css", "./manifest.json",
  "./js/main.js", "./js/audio.js", "./js/camera.js", "./js/pose.js", "./js/guide.js", "./js/ui.js", "./js/session.js",
  "./js/games/balloon.js", "./js/games/mimic.js", "./js/fakepose.js", "./js/draw.js", "./js/motion.js", "./js/games/dino.js", "./js/games/mole.js", "./js/games/freeze.js", "./js/games/count.js", "./js/games/paint.js", "./js/games/pictures.js", "./js/games/colorbook.js", "./js/swipe.js", "./js/games/chef.js", "./js/games/volley.js", "./js/games/aerobic.js",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png",
  "./fonts/Jua.woff",
];
const HEAVY = [
  "./vendor/mediapipe/vision_bundle.mjs",
  "./vendor/mediapipe/wasm/vision_wasm_internal.js",
  "./vendor/mediapipe/wasm/vision_wasm_internal.wasm",
  "./models/pose_landmarker_lite.task",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(SHELL.concat(HEAVY).map(async (u) => {
      try {
        const res = await fetch(new URL(u, self.registration.scope), { cache: "no-cache" });
        if (res.ok) await cache.put(new URL(u, self.registration.scope).href, res);
      } catch (e) { /* 다음에 다시 */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE && k.startsWith("home-gym-")).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

function isHeavy(p) {
  return /\/(vendor|models|icons|fonts)\//.test(p);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  const key = url.origin + url.pathname; // ?v= 같은 쿼리는 무시하고 저장

  if (isHeavy(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(key);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(key, res.clone());
      return res;
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req, { cache: "no-cache" });
      if (res.ok) cache.put(key, res.clone());
      return res;
    } catch (e) {
      const hit = (await cache.match(key)) || (req.mode === "navigate" ? await cache.match(new URL("./", self.registration.scope).href) : null);
      if (hit) return hit;
      throw e;
    }
  })());
});
