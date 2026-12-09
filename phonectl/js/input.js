// 플레이어 입력: 핸드폰 센서 값 → 게임에서 쓰는 값 (조준 aimX/aimY, 휘두름 swing, 운전대 steer, 가속 gas, 버튼 눌림)
import { COLORS, wrapDeg } from "./common.js";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class Player {
  constructor(slot, kind) {
    const col = COLORS[slot];
    Object.assign(this, { slot, kind, color: col.c, dark: col.dark, cname: col.name, label: col.label });
    this.conn = null; this.cid = null; this.connected = kind !== "phone"; this.lastAt = performance.now();
    this.o = [0, 0, 0]; this.r = [0, 0, 0]; this.g = [0, 0, 9.8];
    this.lastF = null; this.lastC = null; this.pending = 0; this.held = false;
    this.cal = null; this.calMode = "aim";
    this.range = { x: 30, y: 22 };
    this.aimX = 0; this.aimY = 0; this.tx = 0; this.ty = 0; this.swing = 0; this.steer = 0; this.gas = false; this.tiltGas = false;
    this.total = 0; this.rounds = [0, 0, 0];
    this.sentScore = -1;
  }
  get active() { return this.connected && performance.now() - this.lastAt < 2000; }
  get stale() { return this.kind === "phone" && this.connected && performance.now() - this.lastAt > 2000; }

  // 핸드폰에서 온 패킷 {o:[alpha,beta,gamma], r:[회전속도], g:[중력 포함 가속도], f:버튼 누른 횟수, h:누르고 있음, c:정면 맞추기 횟수}
  feed(m) {
    this.lastAt = performance.now();
    if (Array.isArray(m.o)) this.o = m.o;
    if (Array.isArray(m.r)) this.r = m.r;
    if (Array.isArray(m.g)) this.g = m.g;
    if (typeof m.f === "number") { if (this.lastF != null && m.f > this.lastF) this.pending += Math.min(5, m.f - this.lastF); this.lastF = m.f; }
    if (typeof m.c === "number") { if (this.lastC != null && m.c !== this.lastC) this.calibrate(true); this.lastC = m.c; }
    this.held = !!m.h;
  }
  // 지금 들고 있는 자세를 '정면'으로 (exact=false면 운전대는 가장 가까운 90도로 맞춤)
  calibrate(exact = false) {
    const th = Math.atan2(this.g[1], this.g[0]) * 180 / Math.PI;
    this.cal = { yaw: this.o[0], pitch: this.o[1], theta: exact ? th : Math.round(th / 90) * 90, z: this.g[2] };
    this.aimX = this.aimY = this.tx = this.ty = 0;
    this.calFlash = performance.now();
  }
  takeFire() { const n = this.pending; this.pending = 0; return n; }

  update(dt) {
    if (this.kind === "phone" || this.kind === "tilt") this._fromSensors(dt);
    // 부드럽게 따라가기 (빠른 휘두름은 거의 바로)
    const k = Math.min(1, dt * (this.swing > 200 ? 40 : 18));
    this.aimX += (this.tx - this.aimX) * k;
    this.aimY += (this.ty - this.aimY) * k;
  }
  _fromSensors() {
    if (!this.cal) this.calibrate(false);
    this.tx = clamp(-wrapDeg(this.o[0] - this.cal.yaw) / this.range.x, -1.25, 1.25);
    this.ty = clamp(-(this.o[1] - this.cal.pitch) / this.range.y, -1.25, 1.25);
    this.swing = Math.hypot(this.r[0], this.r[1], this.r[2]);
    const th = Math.atan2(this.g[1], this.g[0]) * 180 / Math.PI;
    const flat = Math.hypot(this.g[0], this.g[1]) < 3; // 핸드폰을 눕히면 운전대 값이 흔들려요
    const raw = flat ? 0 : wrapDeg(th - this.cal.theta) / 40;
    this.steer = clamp(raw, -1, 1);
    this.tiltGas = Math.abs(this.g[2] - this.cal.z) > 3.5;
    this.gas = this.held || this.tiltGas;
  }
  send(msg) { if (this.conn && this.conn.open) { try { this.conn.send(msg); } catch (e) {} } }
  vib(ms) { this.send({ t: "vib", ms }); }
  syncScore(flash) { if (this.total !== this.sentScore) { this.sentScore = this.total; this.send({ t: "score", v: this.total, flash }); } }
}

// ---------- 디버그용: 핸드폰 없이 마우스/터치, 키보드, 태블릿 기울기 ----------
export function makeLocalPlayers(canvas, mode) {
  const list = [];
  const p0 = new Player(0, "mouse");
  let tiltSeen = false;
  const pt = { x: 0, y: 0, px: 0, py: 0, t: 0, down: false };
  const keys = new Set();
  const toAim = (e) => {
    const r = canvas.getBoundingClientRect();
    pt.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pt.y = ((e.clientY - r.top) / r.height) * 2 - 1;
  };
  window.addEventListener("pointermove", (e) => toAim(e));
  window.addEventListener("pointerdown", (e) => { if (e.target.closest("button, a")) return; toAim(e); pt.down = true; p0.pending++; });
  window.addEventListener("pointerup", () => { pt.down = false; });
  window.addEventListener("keydown", (e) => {
    if (keys.has(e.code)) return; keys.add(e.code);
    if (e.code === "Space") p0.pending++;
    if (e.code === "KeyF" && list[1]) list[1].pending++;
    if (e.code === "KeyC") p0.calibrate(true);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("deviceorientation", (e) => {
    if (e.beta == null || (!e.beta && !e.gamma)) return;
    tiltSeen = true; p0.kind = "tilt"; p0.o = [e.alpha || 0, e.beta, e.gamma];
  });
  window.addEventListener("devicemotion", (e) => {
    const g = e.accelerationIncludingGravity, r = e.rotationRate;
    if (g && g.x != null) p0.g = [g.x, g.y, g.z];
    if (r) p0.r = [r.alpha || 0, r.beta || 0, r.gamma || 0];
  });
  const baseUpdate = Player.prototype.update;
  p0.update = function (dt) {
    if (tiltSeen) { this.held = pt.down || keys.has("Space"); return baseUpdate.call(this, dt); }
    const ax = (keys.has("ArrowRight") ? 1 : 0) - (keys.has("ArrowLeft") ? 1 : 0);
    const ay = (keys.has("ArrowDown") ? 1 : 0) - (keys.has("ArrowUp") ? 1 : 0);
    if (ax || ay) { pt.x = clamp(pt.x + ax * dt * 1.6, -1.2, 1.2); pt.y = clamp(pt.y + ay * dt * 1.6, -1.2, 1.2); }
    const now = performance.now(), sdt = Math.max(0.001, (now - (pt.t || now)) / 1000 || 0.016);
    const sp = Math.hypot(pt.x - pt.px, pt.y - pt.py) / sdt; // 화면 폭 단위/초
    pt.px = pt.x; pt.py = pt.y; pt.t = now;
    this.swing = this.swing * 0.6 + Math.min(1500, sp * 220) * 0.4;
    this.tx = pt.x; this.ty = pt.y;
    this.held = pt.down || keys.has("Space") || keys.has("ArrowUp");
    this.steer = ax ? ax : clamp(pt.x * 1.3, -1, 1);
    this.gas = this.held;
    baseUpdate.call(this, dt);
  };
  list.push(p0);
  if (mode >= 2) {
    const p1 = new Player(1, "keys");
    const k = { x: 0, y: 0 };
    p1.update = function (dt) {
      const ax = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
      const ay = (keys.has("KeyS") ? 1 : 0) - (keys.has("KeyW") ? 1 : 0);
      k.x = clamp(k.x + ax * dt * 1.6, -1.2, 1.2); k.y = clamp(k.y + ay * dt * 1.6, -1.2, 1.2);
      this.tx = k.x; this.ty = k.y; this.swing = ax || ay ? 500 : 0;
      this.held = keys.has("KeyF"); this.steer = ax; this.gas = this.held || keys.has("KeyW");
      baseUpdate.call(this, dt);
    };
    list.push(p1);
  }
  return list;
}
