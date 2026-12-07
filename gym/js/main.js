// 우리집체육관: 첫 화면(게임 고르기) + 카메라/모델 준비 + 그리기 반복.
import { unlockAudio } from "./audio.js";
import { startCamera, stopCamera, CAMERA_MESSAGES } from "./camera.js";
import { PoseTracker, Players, makeMapper, BONES } from "./pose.js";
import { Session } from "./session.js";
import { makePose, tiltPose } from "./fakepose.js";
import { guideLayout } from "./guide.js";
import { setLayer, clearLayer, bindButton, setHud, setPrompt } from "./ui.js";
import balloon from "./games/balloon.js";
import mimic from "./games/mimic.js";
import dino from "./games/dino.js";
import mole from "./games/mole.js";
import freeze from "./games/freeze.js";
import count from "./games/count.js";
import paint from "./games/paint.js";
import chef from "./games/chef.js";
import volley from "./games/volley.js";
import aerobic from "./games/aerobic.js";

const GAMES = { balloon, mimic, dino, mole, freeze, count, paint, chef, volley, aerobic };
// 새 게임: games/xxx.js 를 만들고 여기와 index.html 카드, sw.js 목록에 추가해요.

const params = new URLSearchParams(location.search);
const DEBUG = params.get("debug") === "1";
const NOCAM = params.get("nocam") === "1";

const video = document.getElementById("cam");
const canvas = document.getElementById("fx");
const g = canvas.getContext("2d");
const hub = document.getElementById("hub");
const stage = document.getElementById("stage");
const dbgEl = document.getElementById("debug");

const tracker = new PoseTracker();
const players = new Players();
let cameraOn = false;
let modelPromise = null;
let W = 0, H = 0, DPR = 1;

const session = new Session({
  players, debug: DEBUG, params,
  onExit: () => showHub(),
});

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  DPR = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = W + "px";
  canvas.style.height = H + "px";
}
window.addEventListener("resize", resize);
resize();

function showHub() {
  if (cameraOn) { stopCamera(video); cameraOn = false; }
  document.body.classList.remove("playing");
  hub.classList.remove("hidden");
  clearLayer();
  setHud(null);
  setPrompt(null);
}

function loadModel() {
  if (!modelPromise) {
    modelPromise = tracker.load(2, params.get("delegate") === "CPU" ? ["CPU"] : ["GPU", "CPU"]).catch((e) => { modelPromise = null; throw e; });
  }
  return modelPromise;
}

async function enterGame(id) {
  unlockAudio();
  hub.classList.add("hidden");
  document.body.classList.add("playing");
  setLayer(`<div class="panel loading"><div class="spin">🎈</div><div class="ptitle">준비하고 있어요…</div>
    <div class="sub-line">카메라를 켜고 몸 인식을 준비해요<br><small>카메라 화면은 이 기기 안에서만 쓰고, 어디에도 보내지 않아요</small></div></div>`);
  try { document.documentElement.requestFullscreen && !document.fullscreenElement && (await document.documentElement.requestFullscreen().catch(() => {})); } catch (e) { /* ignore */ }
  try { screen.orientation && screen.orientation.lock && screen.orientation.lock("landscape").catch(() => {}); } catch (e) { /* ignore */ }

  const camP = NOCAM ? Promise.resolve({ ok: false, code: "skipped" }) : startCamera(video);
  const modelP = loadModel().then(() => ({ ok: true }), (err) => ({ ok: false, err }));
  const cam = await camP;
  if (!cam.ok && !(DEBUG && (NOCAM || cam.code))) {
    showCameraError(cam.code, id);
    return;
  }
  cameraOn = cam.ok;
  const model = await modelP;
  if (!model.ok && cameraOn) {
    console.warn("pose model failed", model.err);
    showModelError(id);
    return;
  }
  session.begin(GAMES[id]);
}

function showCameraError(code, id) {
  const m = CAMERA_MESSAGES[code] || CAMERA_MESSAGES.other;
  const el = setLayer(`<div class="panel error"><div class="spin">📷</div><div class="ptitle">${m.title}</div>
    <div class="sub-line">${m.body}</div>
    <div class="final-btns"><button class="pbtn big" id="retry">다시 시도</button><button class="pbtn big" id="home">🏠 처음으로</button></div></div>`);
  bindButton(el.querySelector("#retry"), () => enterGame(id));
  bindButton(el.querySelector("#home"), () => showHub());
}
function showModelError(id) {
  const el = setLayer(`<div class="panel error"><div class="spin">🤖</div><div class="ptitle">몸 인식을 준비하지 못했어요</div>
    <div class="sub-line">인터넷 연결을 확인하고 다시 시도해 주세요.</div>
    <div class="final-btns"><button class="pbtn big" id="retry">다시 시도</button><button class="pbtn big" id="home">🏠 처음으로</button></div></div>`);
  bindButton(el.querySelector("#retry"), () => { stopCamera(video); cameraOn = false; enterGame(id); });
  bindButton(el.querySelector("#home"), () => showHub());
}

hub.querySelectorAll(".card.play").forEach((c) => c.addEventListener("click", () => enterGame(c.dataset.game)));

// 디버그: 마우스/터치가 손 역할
if (DEBUG) {
  dbgEl.classList.remove("hidden");
  const setPtr = (e) => { players.debugPointer = { x: e.clientX, y: e.clientY }; };
  window.addEventListener("pointermove", setPtr);
  window.addEventListener("pointerdown", setPtr);
  window.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") players.debugPointer = null; });
}

// 테스트용 훅
window.__gym = {
  session, players, tracker,
  state: () => ({
    stage: session.stage, mode: players.mode, round: session.round, timeLeft: session.timeLeft,
    scores: session.scores, pops: session.pops, cameraOn, delegate: tracker.delegate, source: tracker.source,
    present: players.list.map((p) => p.present), detectFps: tracker.detectFps,
    balloons: (balloon.balloons || []).map((b) => ({ x: b.x, y: b.y, r: b.r, type: b.type, slot: b.slot })),
  }),
  pass: (on = true) => { session.forceAlign = on; },
  loadModel,
  spawn: (opts) => balloon.spawn(session._ctx(), opts),
  pointer: (x, y) => { players.debugPointer = x == null ? null : { x, y }; },
  // 가짜 자세: spec = { sl:[윗팔,아랫팔], sr, ll, lr, jump }, null 이면 끄기. 위치는 가이드에 맞춰요.
  fake: (slot, spec, opts = {}) => {
    if (!spec) { players.fake[slot] = null; return; }
    const W = innerWidth, H = innerHeight;
    const mode = opts.mode || (players.track === 2 ? 2 : 1);
    const gd = guideLayout(mode, W, H)[mode === 2 ? slot : 0];
    const place = { cx: opts.cx ?? gd.cx, footY: gd.top + gd.h * 0.97, h: gd.h * (opts.scale || 0.95), jump: spec.jump || 0 };
    players.fake[slot] = makePose(spec, place);
  },
  fakeFn: (slot, fn) => { players.fake[slot] = fn; },
  makePose, tiltPose, guideLayout,
  game: () => session.game,
};

let last = performance.now();
let fps = 0, fN = 0, fT = last;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  fN++;
  if (now - fT > 1000) { fps = Math.round((fN * 1000) / (now - fT)); fN = 0; fT = now; }

  let raw = null;
  if (cameraOn && tracker.landmarker) raw = tracker.detect(video, now);
  players.update(raw, makeMapper(video, W, H), W, H, now);

  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (session.stage !== "idle") session.frame(dt, g);

  if (DEBUG) {
    for (const pl of players.list) {
      if (!pl.present || !pl.pts) continue;
      g.strokeStyle = "rgba(0,255,200,.8)";
      g.lineWidth = 2;
      for (const [a, b] of BONES) {
        g.beginPath(); g.moveTo(pl.pts[a].x, pl.pts[a].y); g.lineTo(pl.pts[b].x, pl.pts[b].y); g.stroke();
      }
      g.fillStyle = "#0fc";
      for (const p of pl.pts) { g.beginPath(); g.arc(p.x, p.y, 3, 0, 7); g.fill(); }
    }
    dbgEl.textContent = `fps ${fps} | 인식 ${tracker.detectFps}/s | ${tracker.delegate || "-"} ${tracker.source || ""} | 사람 ${raw ? raw.length : "-"} | ${session.stage} | 카메라 ${cameraOn ? "on" : "off"} ${video.videoWidth}x${video.videoHeight}`;
  }
}
requestAnimationFrame(loop);

// 첫 화면에서 미리 모델을 받아 두기 (카메라는 누를 때만 켜요)
if (!NOCAM) setTimeout(() => loadModel().catch(() => {}), 800);
