// 핸드폰 컨트롤러: 기울기·회전 센서 값을 태블릿으로 초당 약 60번 보내요 (PeerJS / WebRTC)
import { PEER_PREFIX, PEER_OPTS, COLORS } from "./common.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
let room = (params.get("room") || "").replace(/\D/g, "").slice(0, 4);
let cid = params.get("cid") || localStorage.getItem("phonectl-cid");
if (!cid) { cid = Math.random().toString(36).slice(2, 10); try { localStorage.setItem("phonectl-cid", cid); } catch (e) {} }

const S = { o: [0, 0, 0], r: [0, 0, 0], g: [0, 0, 0], gotO: false, gotM: false, fire: 0, held: 0, cal: 0, seq: 0 };
let peer = null, conn = null, openTimer = null, sendTimer = null, wakeLock = null, retryCount = 0, started = false, mySlot = -1;

function show(id) {
  for (const s of ["join", "start", "wait", "err", "pad"]) $(s).classList.toggle("hidden", s !== id);
}
function net(text) { $("net").textContent = text; }

// ---------- 센서 ----------
function onOri(e) {
  if (e.beta == null && e.gamma == null) return;
  S.o[0] = e.alpha == null ? S.o[0] : e.alpha;
  S.o[1] = e.beta || 0; S.o[2] = e.gamma || 0; S.gotO = true;
}
function onMot(e) {
  const r = e.rotationRate, g = e.accelerationIncludingGravity;
  if (r) { S.r[0] = r.alpha || 0; S.r[1] = r.beta || 0; S.r[2] = r.gamma || 0; }
  if (g && g.x != null) { S.g[0] = g.x; S.g[1] = g.y; S.g[2] = g.z; S.gotM = true; }
}
async function askSensors() {
  const asks = [];
  try { if (window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === "function") asks.push(DeviceMotionEvent.requestPermission()); } catch (e) {}
  try { if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function") asks.push(DeviceOrientationEvent.requestPermission()); } catch (e) {}
  let ok = true;
  try { const res = await Promise.all(asks); ok = res.every((r) => r === "granted"); } catch (e) { ok = false; }
  window.addEventListener("deviceorientation", onOri);
  window.addEventListener("devicemotion", onMot);
  return ok;
}
const r1 = (v) => Math.round(v * 10) / 10;
function sendState() {
  if (!conn || !conn.open) return;
  S.seq++;
  if (S.seq % 30 === 1) $("sensor").textContent = S.gotO || S.gotM ? "센서 ✓" : "센서 기다리는 중…";
  try {
    conn.send({ t: "s", o: S.o.map(r1), r: S.r.map(r1), g: S.g.map((v) => Math.round(v * 100) / 100), f: S.fire, h: S.held, c: S.cal, n: S.seq });
  } catch (e) { /* 다음 번에 */ }
}

// ---------- 화면 꺼짐 막기 ----------
async function keepAwake() {
  try { if ("wakeLock" in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => { wakeLock = null; }); } } catch (e) {}
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && started) keepAwake(); });

function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

// ---------- 연결 ----------
function fail(msg) {
  clearTimeout(openTimer);
  $("errTxt").textContent = msg;
  net("🔴 끊김");
  show("err");
}
function cleanup() {
  clearTimeout(openTimer);
  try { conn && conn.close(); } catch (e) {}
  try { peer && peer.destroy(); } catch (e) {}
  conn = null; peer = null;
}
function connect() {
  cleanup();
  show("wait"); $("waitTxt").textContent = "태블릿과 연결하는 중…"; net("🟡 연결 중");
  if (typeof Peer === "undefined") return fail("연결 프로그램을 불러오지 못했어요");
  openTimer = setTimeout(() => fail("연결이 너무 오래 걸려요"), 15000);
  peer = new Peer(undefined, PEER_OPTS);
  peer.on("open", () => {
    const c = peer.connect(PEER_PREFIX + room, { serialization: "json", reliable: true, metadata: { cid } });
    conn = c;
    c.on("open", () => {
      clearTimeout(openTimer); retryCount = 0;
      c.send({ t: "hello", cid, ua: navigator.userAgent.slice(0, 80) });
      net("🟢 연결됨");
      show("pad");
    });
    c.on("data", onData);
    c.on("close", () => { if (conn === c) lost(); });
    c.on("error", () => { if (conn === c) lost(); });
  });
  peer.on("error", (e) => {
    const t = e && e.type;
    if (t === "peer-unavailable") fail(`방 ${room}을(를) 찾을 수 없어요. 태블릿 화면의 번호를 확인해 주세요`);
    else if (t === "network" || t === "server-error" || t === "socket-error" || t === "socket-closed") fail("인터넷 연결이 안 돼요");
    else if (t === "browser-incompatible") fail("이 브라우저는 연결을 못 해요. 크롬이나 사파리로 열어 주세요");
    else fail("연결이 안 돼요");
  });
  peer.on("disconnected", () => { try { peer.reconnect(); } catch (e) {} });
}
function lost() {
  if (!started) return;
  conn = null;
  if (retryCount < 3) {
    retryCount++;
    show("wait"); $("waitTxt").textContent = "연결이 끊겼어요. 다시 연결하는 중…"; net("🟡 다시 연결");
    setTimeout(connect, 1200);
  } else fail("연결이 끊겼어요");
}

function onData(m) {
  if (!m || typeof m !== "object") return;
  if (m.t === "welcome") {
    mySlot = m.slot;
    const col = COLORS[m.slot] || COLORS[0];
    document.body.classList.remove("p0", "p1"); document.body.classList.add("p" + m.slot);
    $("who").textContent = `${col.label} ${col.name} ${m.slot === 0 ? "🔴" : "🔵"}`;
    buzz([60, 60, 60]);
  } else if (m.t === "full") {
    started = false; fail("벌써 두 명이 연결돼 있어요");
  } else if (m.t === "mode") {
    $("modeIcon").textContent = m.icon || "🎮";
    $("modeTitle").textContent = m.title || "";
    $("modeHint").textContent = m.hint || "";
    $("actionTxt").textContent = m.btn || "누르기!";
  } else if (m.t === "vib") {
    buzz(m.ms || 40);
  } else if (m.t === "score") {
    $("score").textContent = m.v;
    if (m.flash) { const b = $("scoreBox"); b.classList.remove("flash"); void b.offsetWidth; b.classList.add("flash"); }
  }
}

// ---------- 버튼 ----------
const act = $("action");
function down(e) { e.preventDefault(); if (!S.held) { S.held = 1; S.fire++; act.classList.add("down"); buzz(15); sendState(); } }
function up(e) { if (e) e.preventDefault(); if (S.held) { S.held = 0; act.classList.remove("down"); sendState(); } }
act.addEventListener("pointerdown", down);
act.addEventListener("pointerup", up);
act.addEventListener("pointercancel", up);
act.addEventListener("pointerleave", up);
act.addEventListener("contextmenu", (e) => e.preventDefault());
$("calBtn").addEventListener("click", () => { S.cal++; buzz(30); sendState(); $("calBtn").textContent = "🎯 맞췄어요!"; setTimeout(() => ($("calBtn").textContent = "🎯 정면 맞추기"), 1200); });
$("retryBtn").addEventListener("click", () => { retryCount = 0; started = true; connect(); });
$("joinBtn").addEventListener("click", () => {
  const v = $("code").value.replace(/\D/g, "");
  if (v.length !== 4) { $("code").focus(); return; }
  room = v; history.replaceState(null, "", "?room=" + room); $("roomTxt").textContent = room; show("start");
});
$("startBtn").addEventListener("click", async () => {
  const ok = await askSensors();
  started = true;
  keepAwake();
  if (!sendTimer) sendTimer = setInterval(sendState, 16);
  connect();
  if (!ok) $("sensor").textContent = "⚠️ 센서 허용이 안 됐어요";
  setTimeout(() => { if (!S.gotO && !S.gotM) $("sensor").textContent = "⚠️ 센서가 안 잡혀요"; }, 2500);
});

if (room.length === 4) { $("roomTxt").textContent = room; show("start"); }
else show("join");
