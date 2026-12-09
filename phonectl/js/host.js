// 흔들흔들 놀이터: 태블릿(큰 화면) 쪽. 첫 화면(QR, 연결 상태, 놀이 고르기) + 라운드 진행 + 결과
import { COLORS } from "./common.js";
import { Host } from "./net.js";
import { makeLocalPlayers } from "./input.js";
import { sfx, music, say, unlockAudio } from "./audio.js";
import { fx } from "./draw.js";
import saber from "./games/saber.js";
import water from "./games/water.js";
import fly from "./games/fly.js";
import car from "./games/car.js";

const GAMES = [saber, water, fly, car];

const $ = (id) => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const DEBUG = Number(qs.get("debug") || 0);
const RSEC = Number(qs.get("rsec") || 0); // 테스트용: 라운드 길이(초)

const cv = $("cv"), g = cv.getContext("2d");
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
}
window.addEventListener("resize", resize); resize();

// ---------- 플레이어 자리 2개 ----------
const slots = [null, null];
if (DEBUG) makeLocalPlayers(cv, DEBUG).forEach((p) => (slots[p.slot] = p));
const host = new Host(slots, {
  onStatus: showNet,
  onPlayers: renderSlots,
  onJoin: (p, rejoin) => {
    sfx.join();
    if (!rejoin) toast(`${p.label} ${p.cname} 연결됐어요!`);
    p.send(currentMode());
    p.sentScore = -1; p.syncScore();
  },
});

function showNet(state, code, msg) {
  $("code").textContent = code || "····";
  const el = $("netStatus");
  el.classList.toggle("err", state === "error");
  if (state === "ready") { el.textContent = "✅ 연결 준비 완료! QR을 찍어요"; drawQR(code); }
  else if (state === "connecting") { el.textContent = "⏳ 연결 준비 중…"; drawQR(code); }
  else {
    el.textContent = "😢 " + (msg || "연결 서버에 닿지 않아요");
    const b = document.createElement("button"); b.textContent = "다시 시도"; b.onclick = () => host.start(false);
    el.appendChild(b);
  }
}
function controllerURL(code) { return new URL("controller.html?room=" + code, location.href).href; }
let qrFor = null;
function drawQR(code) {
  if (!code || qrFor === code) return;
  qrFor = code;
  try {
    const q = qrcode(0, "M"); q.addData(controllerURL(code)); q.make();
    $("qr").innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  } catch (e) { $("qr").textContent = controllerURL(code); }
}
function renderSlots() {
  slots.forEach((p, i) => {
    const el = $("slot" + i), col = COLORS[i];
    el.style.setProperty("--c", col.c);
    el.classList.toggle("on", !!(p && p.connected));
    el.classList.toggle("stale", !!(p && p.stale));
    if (p && p.connected) {
      const how = p.kind === "phone" ? (p.stale ? "⚠️ 신호 없음" : "📱 연결됨") : p.kind === "keys" ? "⌨️ 키보드(WASD·F)" : p.kind === "tilt" ? "📐 태블릿 기울기" : "🖱️ 마우스·터치";
      el.innerHTML = `${col.label} ${col.name}<small>${how}</small>`;
    } else el.innerHTML = `${col.label} ${col.name}<small>${i === 0 ? "QR을 찍어요" : "둘이 하려면 한 대 더"}</small>`;
  });
}
setInterval(() => { if (!inGame) renderSlots(); }, 1000);

let toastTimer = null;
function toast(text) {
  let el = $("toast");
  if (!el) { el = document.createElement("div"); el.id = "toast"; document.body.appendChild(el); }
  el.textContent = text; el.classList.remove("hidden");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
}

// ---------- 놀이 카드 ----------
const bestKey = (id) => "phonectl-best-" + id;
const getBest = (id) => Number(localStorage.getItem(bestKey(id)) || 0);
function renderCards() {
  $("cards").innerHTML = "";
  for (const gm of GAMES) {
    const b = document.createElement("button");
    b.className = "card";
    const best = getBest(gm.id);
    b.innerHTML = `<span class="emoji">${gm.emoji}</span><span class="name">${gm.name}</span><span class="desc">${gm.desc}</span>${best ? `<span class="best">🏆 ${best}</span>` : ""}`;
    b.addEventListener("click", () => startGame(gm));
    $("cards").appendChild(b);
  }
}

// ---------- 속도 고르기: 느리게(45%) / 보통(70%) / 빠르게(100%) ----------
const SPEEDS = [
  { id: "slow", name: "느리게", emoji: "🐢", v: 0.45, desc: "처음 하는 아이" },
  { id: "normal", name: "보통", emoji: "🚶", v: 0.7, desc: "조금 빨라요" },
  { id: "fast", name: "빠르게", emoji: "🚀", v: 1.0, desc: "지금 속도" },
];
let speedId = "slow";
try { const s = localStorage.getItem("phonectl-speed"); if (SPEEDS.some((x) => x.id === s)) speedId = s; } catch (e) {}
const curSpeed = () => SPEEDS.find((x) => x.id === speedId) || SPEEDS[0];
function renderSpeed() {
  const box = $("speed"); if (!box) return;
  box.innerHTML = `<span class="slabel">속도</span>` + SPEEDS.map((x) => `<button class="sbtn${x.id === speedId ? " on" : ""}" data-s="${x.id}"><span>${x.emoji}</span>${x.name}</button>`).join("");
  box.querySelectorAll(".sbtn").forEach((b) => b.addEventListener("click", () => {
    speedId = b.dataset.s; try { localStorage.setItem("phonectl-speed", speedId); } catch (e) {}
    unlockAudio(); sfx.select(); renderSpeed();
  }));
}
renderSpeed();
renderCards(); renderSlots();

let curGame = null;
function currentMode() {
  if (curGame) return { t: "mode", icon: curGame.emoji, title: curGame.name, hint: curGame.hold, btn: curGame.btn };
  return { t: "mode", icon: "🎮", title: "태블릿에서 놀이를 골라요", hint: "핸드폰은 손에 꼭 쥐고 있어요", btn: "누르기!" };
}
function broadcast(m) { slots.forEach((p) => p && p.send(m)); }

// ---------- 게임 진행 ----------
let inGame = false, players = [], round = 0, phase = "", phaseT = 0, inst = null, roundSecs = 30;
const ov = $("ov");

function startGame(gm) {
  unlockAudio();
  players = slots.filter((p) => p && p.connected);
  if (!players.length) { toast("📱 핸드폰으로 QR을 먼저 찍어요"); sfx.oops(); return; }
  sfx.select();
  curGame = gm; inGame = true; round = 0;
  players.forEach((p) => { p.total = 0; p.rounds = [0, 0, 0]; p.sentScore = -1; p.syncScore(); if (gm.range) p.range = { ...gm.range }; });
  broadcast(currentMode());
  $("hub").classList.add("hidden"); $("hud").classList.remove("hidden");
  renderChips();
  try { document.documentElement.requestFullscreen && !document.fullscreenElement && document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {}
  beginRound();
}
function api() {
  return {
    W, H, players, round, phase, t: phaseT, secs: roundSecs, cfg: curGame.rounds[round], sfx, fx, speed: curSpeed().v, speedId: curSpeed().id,
    score: (p, pts, x, y, label) => addScore(p, pts, x, y, label),
    vib: (p, ms) => p.vib(ms),
  };
}
let A = null; // 현재 라운드의 api 객체 (매 프레임 W/H/phase 갱신)
function beginRound() {
  const cfg = curGame.rounds[round];
  roundSecs = RSEC || cfg.secs || 30;
  A = api();
  inst = curGame.create(A);
  setPhase("intro");
  ov.innerHTML = `<div class="intro"><div class="rn">${round + 1}라운드 / 3</div><div class="em">${cfg.emoji || curGame.emoji}</div><h2>${cfg.title}</h2><p>${cfg.hint}</p><p class="hold">📱 ${curGame.hold}</p><p class="hold">⏱️ 속도: ${curSpeed().emoji} ${curSpeed().name}</p></div>`;
  ov.classList.remove("hidden");
  $("roundTag").textContent = `${round + 1}라운드 · ${cfg.title}`;
  $("timer").firstElementChild.style.transform = "scaleX(1)";
  say(`${round + 1}라운드! ${cfg.title}. ${cfg.say || cfg.hint}`);
}
function setPhase(ph) { phase = ph; phaseT = 0; }
let lastCount = -1;
function tickSession(dt) {
  phaseT += dt;
  if (phase === "intro" && phaseT > (RSEC ? 1.2 : 3.4)) { setPhase("count"); lastCount = -1; }
  if (phase === "count") {
    const n = 3 - Math.floor(phaseT / 0.8);
    if (n !== lastCount && n >= 1) {
      lastCount = n; sfx.beep();
      ov.innerHTML = `<div class="count">${n}</div><div class="count-tip">${curGame.calTip}</div>`;
    }
    if (phaseT >= 2.4) {
      // 지금 자세를 '정면'으로 맞춰요 (운전대는 가장 가까운 가로/세로로)
      players.forEach((p) => p.calibrate(curGame.cal !== "wheel"));
      sfx.go(); ov.innerHTML = `<div class="count go">시작!</div>`;
      setTimeout(() => { if (phase === "play") ov.innerHTML = ""; }, 700);
      setPhase("play"); music.start(curGame.song, curGame.bpm || 120);
    }
  }
  if (phase === "play") {
    $("timer").firstElementChild.style.transform = `scaleX(${Math.max(0, 1 - phaseT / roundSecs)})`;
    if (phaseT >= roundSecs) {
      music.stop(); sfx.whistle();
      setPhase("roundEnd");
      inst.end && inst.end();
      ov.innerHTML = `<div><div class="intro" style="margin-bottom:14px;padding:8px 30px"><h2 style="margin:0">그만! ${round + 1}라운드 끝</h2></div><div class="rres">${players.map((p) => `<div class="rbox" style="--c:${p.color}">${p.label} ${p.cname}<b>${p.rounds[round]}점</b></div>`).join("")}</div></div>`;
      broadcast({ t: "vib", ms: 200 });
    }
  }
  if (phase === "roundEnd" && phaseT > 3) {
    round++;
    if (round < 3) beginRound(); else showFinal();
  }
}
function addScore(p, pts, x, y, label) {
  if (phase !== "play") return;
  const before = p.rounds[round];
  p.rounds[round] = Math.max(0, before + pts);
  p.total = p.rounds.reduce((a, b) => a + b, 0);
  const real = p.rounds[round] - before;
  if (x != null) fx.pop(x, y, label || (pts >= 0 ? `+${pts}` : `${real || pts}`), pts >= 0 ? p.color : "#7a7a9a", pts >= 20 ? 1.3 : 1);
  p.syncScore(pts > 0);
  const chip = document.querySelector(`.chip[data-s="${p.slot}"]`);
  if (chip) { chip.querySelector("b").textContent = p.total; chip.classList.remove("bump"); void chip.offsetWidth; chip.classList.add("bump"); }
}
function renderChips() {
  $("chips").classList.toggle("one", players.length === 1);
  $("chips").innerHTML = players.map((p) => `<div class="chip" data-s="${p.slot}" style="--c:${p.color}"><small>${p.label}</small><b>${p.total}</b>점</div>`).join("");
}
function showFinal() {
  setPhase("final"); inst = null;
  sfx.fanfare();
  const best0 = getBest(curGame.id);
  const top = Math.max(...players.map((p) => p.total));
  const isNew = top > best0 && top > 0;
  if (isNew) localStorage.setItem(bestKey(curGame.id), String(top));
  let verdict = "";
  if (players.length === 2) {
    const [a, b] = players;
    verdict = a.total === b.total ? "🤝 비겼어요! 둘 다 최고!" : `🎉 ${(a.total > b.total ? a : b).label} ${(a.total > b.total ? a : b).cname} 승리!`;
  } else verdict = top >= 300 ? "🌟 대단해요!" : top >= 120 ? "😄 정말 잘했어요!" : "👍 잘했어요! 한 번 더?";
  const cards = players.map((p) => {
    const crown = players.length === 2 && p.total === top && players[0].total !== players[1].total ? `<span class="crown">👑</span>` : "";
    return `<div class="pcard" style="--c:${p.color};--d:${p.dark}">${crown}<div class="nm">${p.label} ${p.cname}</div><div class="tot">${p.total}점</div><div class="rs">${p.rounds.map((r, i) => `<span>${i + 1}R ${r}</span>`).join("")}</div></div>`;
  }).join("");
  ov.innerHTML = `<div class="final"><h2>${curGame.emoji} ${curGame.name} 결과</h2><div class="row">${cards}</div><div class="verdict">${verdict}</div>
    <div class="best ${isNew ? "new" : ""}">${isNew ? `🏆 새 최고 기록! ${top}점` : `🏆 최고 기록 ${Math.max(best0, top)}점`}</div>
    <div class="btns"><button id="again">🔁 다시 하기</button><button id="back" class="alt">🎮 다른 놀이</button></div></div>`;
  say(verdict.replace(/[^\p{L}\p{N}\s!]/gu, ""));
  players.forEach((p) => p.vib([80, 60, 80]));
  $("again").onclick = () => startGame(curGame);
  $("back").onclick = backToHub;
}
function backToHub() {
  music.stop();
  inGame = false; inst = null; curGame = null; phase = "";
  ov.innerHTML = ""; ov.classList.add("hidden");
  $("hud").classList.add("hidden"); $("hub").classList.remove("hidden");
  broadcast(currentMode());
  renderCards(); renderSlots();
}
$("quit").addEventListener("click", backToHub);

// ---------- 그리기 루프 ----------
let last = performance.now(), frame = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; frame++;
  slots.forEach((p) => p && p.update(dt));
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (inGame && inst) {
    tickSession(dt);
    if (inst) {
      Object.assign(A, { W, H, phase, t: phaseT, secs: roundSecs });
      inst.update(dt, A);
      inst.draw(g, A);
    }
    fx.update(dt); fx.draw(g);
    if (frame % 15 === 0) players.forEach((p) => {
      const c = document.querySelector(`.chip[data-s="${p.slot}"]`); if (c) c.classList.toggle("stale", p.stale);
    });
  } else if (!inGame) {
    g.clearRect(0, 0, W, H);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

host.start(false);
window.__pc = { slots, host, get phase() { return phase; }, get round() { return round; }, get game() { return curGame && curGame.id; }, startGame: (id) => startGame(GAMES.find((x) => x.id === id)), players: () => players };
