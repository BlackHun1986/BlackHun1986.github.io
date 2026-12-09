// 💃 신난다 에어로빅: 신나는 음악에 맞춰 선생님 동작을 따라 해요! 카드가 오른쪽에서 슬라이드해서 와요 → 왼쪽 선 위에 왔을 때(박자)에 동작!
// 동작: 만세, 팔 벌리기, 옆으로 스텝(왼/오), 무릎 올리기(왼/오), 팔 벌려 뛰기, 박수, 허리 옆으로 굽히기(왼/오)
import { sfx, say, synth } from "../audio.js";
import { rr, floatText } from "../draw.js";
import { makePose, drawFigure, drawSkeleton, tiltPose } from "../fakepose.js";

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 동작 표: spec = 막대 인형 각도 (0=아래, 90=화면 오른쪽, -90=화면 왼쪽), off = 몸을 옆으로 (키 × off), tilt = 상체 기울기(도), jump = 점프 높이(키 ×)
// "왼쪽" = 화면 왼쪽 (거울을 보는 것처럼)
export const MOVES = {
  manse: { name: "만세!", say: "만세!", spec: { sl: [-170, -175], sr: [170, 175] }, grp: "up" },
  out: { name: "팔 벌려!", say: "팔 벌려요!", spec: { sl: [-90, -90], sr: [90, 90] } },
  stepL: { name: "왼쪽 스텝", say: "왼쪽으로 스텝!", spec: { sl: [-30, -60], sr: [30, 60], ll: [-14, -6], lr: [0, 0] }, off: -0.2, arrow: "⬅️" },
  stepR: { name: "오른쪽 스텝", say: "오른쪽으로 스텝!", spec: { sl: [-30, -60], sr: [30, 60], ll: [0, 0], lr: [14, 6] }, off: 0.2, arrow: "➡️" },
  kneeL: { name: "왼쪽 무릎", say: "왼쪽 무릎 올려요!", spec: { sl: [-40, -20], sr: [40, 20], ll: [-80, -5], lr: [3, 2] }, arrow: "⬆️" },
  kneeR: { name: "오른쪽 무릎", say: "오른쪽 무릎 올려요!", spec: { sl: [-40, -20], sr: [40, 20], ll: [-3, -2], lr: [80, 5] }, arrow: "⬆️" },
  jack: { name: "벌려 뛰기", say: "점프! 팔 벌려 뛰기!", spec: { sl: [-170, -175], sr: [170, 175], ll: [-26, -20], lr: [26, 20] }, jump: 0.05, grp: "up" },
  clap: { name: "박수!", say: "짝짝 박수!", spec: { sl: [-150, 120], sr: [150, -120] }, grp: "up", clapOpen: { sl: [-150, -170], sr: [150, 170] } },
  bendL: { name: "왼쪽 기울기", say: "왼쪽으로 기울여요!", spec: { sl: [-120, -150], sr: [60, 30] }, tilt: -20, arrow: "↙️" },
  bendR: { name: "오른쪽 기울기", say: "오른쪽으로 기울여요!", spec: { sl: [-60, -30], sr: [120, 150] }, tilt: 20, arrow: "↘️" },
};
const ALL = Object.keys(MOVES);
const SIMPLE = ["manse", "out", "stepL", "stepR"];
const MID = ["manse", "out", "stepL", "stepR", "kneeL", "kneeR", "clap", "bendL", "bendR"];

// ---------- 동작 인식 (몸 크기 = 몸통 길이 T 기준) ----------
function sense(P, me, dt) {
  const vis = (...a) => a.every((i) => P[i] && P[i].v > 0.4);
  const f = {};
  for (const k of ALL) f[k] = false;
  if (!vis(11, 12, 23, 24)) return f;
  const shY = (P[11].y + P[12].y) / 2, hipY = (P[23].y + P[24].y) / 2;
  const hipX = (P[23].x + P[24].x) / 2, shX = (P[11].x + P[12].x) / 2;
  const T = hipY - shY;
  if (T < 20) return f;
  const noseY = P[0].y;
  // 옆으로 스텝: 엉덩이 가운데가 기준에서 얼마나 옮겨 갔나 (기준은 천천히 따라와요)
  if (me.baseX == null) me.baseX = hipX;
  const shift = (hipX - me.baseX) / T;
  me.baseX += (hipX - me.baseX) * Math.min(1, dt * 0.35);
  f.stepL = shift < -0.3; f.stepR = shift > 0.3;
  const wr = vis(15, 16);
  if (wr) {
    const armsUp = P[15].y < noseY && P[16].y < noseY;
    f.manse = armsUp;
    const dx = Math.abs(P[15].x - P[16].x);
    f.clap = dx < 0.5 * T && P[15].y < shY + 0.3 * T && P[16].y < shY + 0.3 * T;
    f.out = P[15].x < P[11].x - 0.65 * T && P[16].x > P[12].x + 0.65 * T && Math.abs(P[15].y - shY) < 0.6 * T && Math.abs(P[16].y - shY) < 0.6 * T;
    if (armsUp && vis(27, 28)) f.jack = Math.abs(P[27].x - P[28].x) > 0.95 * T;
  }
  if (vis(25, 26)) {
    const kl = P[25].y - P[23].y < 0.5 * T, kr = P[26].y - P[24].y < 0.5 * T;
    f.kneeL = kl && !kr; f.kneeR = kr && !kl;
  }
  const tilt = (Math.atan2(shX - hipX, T) * 180) / Math.PI;
  f.bendR = tilt > 14; f.bendL = tilt < -14;
  me.tilt = tilt;
  return f;
}

// ---------- 음악 (직접 만든 곡: 도-라-파-솔 반복, 박자가 또렷해요) ----------
const MEL = [
  72, 0, 76, 74, 72, 0, 67, 0,
  69, 0, 72, 69, 67, 0, 64, 0,
  69, 0, 72, 69, 72, 0, 76, 74,
  74, 0, 71, 74, 79, 0, 74, 0,
];
const ROOT = [48, 45, 41, 43];
const mf = (m) => 440 * 2 ** ((m - 69) / 12);

const game = {
  id: "aerobic",
  title: "신난다 에어로빅",
  rounds: [
    { name: "천천히 쉬운 동작", sec: 42, bpm: 100, ivl: 4, pool: SIMPLE, wide: 0.65 },
    { name: "조금 빨리, 동작 더", sec: 44, bpm: 104, ivl: 4, pool: MID, wide: 0.65 },
    { name: "신나게 섞어서!", sec: 46, bpm: 108, ivl: 4, pool: ALL, wide: 0.5 },
  ],
  MOVES,
  PERFECT: 0.2, GREAT: 0.4, PRE: 0.4, SUSTAIN: 0.1,
  stat: (n) => `💃 ${n}개 성공`,
  praise: (t) => (t >= 600 ? "에어로빅 대장! 🏆" : t >= 300 ? "춤 솜씨 최고! 🌟" : "신나게 잘했어요! 💪"),

  init() {
    if (this._k) return;
    this._k = true;
    // 디버그/테스트: 숫자 1~9,0 = 동작 (Shift = 2P)
    const keys = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0"];
    window.addEventListener("keydown", (e) => {
      const i = keys.indexOf(e.code);
      if (i < 0 || !this.p) return;
      const me = this.p[e.shiftKey ? 1 : 0];
      if (me) me.forced = { move: ALL[i], t: 0.6 };
    });
  },

  startRound(ctx) {
    const cfg = ctx.cfg;
    const n = ctx.mode === 2 ? 2 : 1;
    this.ctx = ctx;
    this.T = 0;
    this.spb = 60 / cfg.bpm;
    this.nextStep = 0;
    this.fx = []; this.confetti = [];
    this.p = [];
    for (let s = 0; s < n; s++) this.p.push({ f: {}, baseX: null, combo: 0, best: 0, energy: 30, boom: 0, forced: null, flash: 0, tilt: 0 });
    // 동작 순서: 같은 동작이 연달아 나오지 않고, 팔 올리는 동작끼리도 연달아 안 나와요
    this.events = [];
    let beat = 6, prev = null;
    const endT = cfg.sec - 1.2;
    while (beat * this.spb <= endT) {
      let m, tries = 0;
      do { m = pick(cfg.pool); tries++; } while (prev && tries < 30 && (m === prev || (MOVES[m].grp === "up" && MOVES[prev].grp === "up")));
      this.events.push({ move: m, beat, tb: beat * this.spb, r: Array.from({ length: n }, () => ({ start: null, done: false })), said: false, res: [], spec0: null });
      prev = m; beat += cfg.ivl;
    }
    this.good = Math.min(0.65, cfg.ivl * this.spb * 0.5);
    this.demo = { sl: [0, 0], sr: [0, 0], ll: [-6, -3], lr: [6, 3], off: 0, tilt: 0, jump: 0 };
    say("음악에 맞춰 선생님을 따라 해요! 카드가 선에 오면 동작!", { force: true });
  },

  // ---------- 진행 ----------
  update(dt, ctx) {
    const cfg = ctx.cfg;
    this.ctx = ctx;
    this.T += dt;
    const T = this.T;
    // 음악 예약 (게임 시계에 맞춰서)
    const stepDur = this.spb / 2;
    while (this.nextStep * stepDur < T + 0.2) {
      const st = this.nextStep, off = st * stepDur - T;
      this.nextStep++;
      if (off < -0.06) continue;
      const o = Math.max(0, off), bar = Math.floor(st / 8) % 4, k = st % 8;
      const m = MEL[st % 32];
      if (m) synth.tone(mf(m), o, stepDur * 0.9, "triangle", 0.11);
      if (k % 2 === 0) {
        synth.tone(mf(ROOT[bar]), o, stepDur * 1.7, "sine", 0.17);
        synth.tone(150, o, 0.16, "sine", 0.3, 45); // 쿵
      } else synth.noise(o, 0.03, 9000, 0.07);  // 챙
      // 짝! 박수 소리 (매 박자) — 동작 카드가 선에 닿는 박자는 조금 더 크게
      if (k % 2 === 0) {
        const beat = st / 2;
        const card = this.events && this.events.some((ev) => Math.abs(ev.beat - beat) < 0.01);
        synth.clap(o, card ? 0.42 : 0.26);
      }
      if (st / 2 < 4 && k % 2 === 0) { /* 카운트인 */ }
    }
    // 카운트인 + 음성 예고
    const bp = T / this.spb;
    if (bp >= 0 && bp < 4.0 && Math.floor(bp) !== Math.floor(bp - dt / this.spb) && ctx.mode >= 1) this.fx.push({ text: String(Math.floor(bp) + 1), x: ctx.W / 2, y: ctx.H * 0.45, t: 0, life: this.spb * 0.9, color: "#fff", big: true });
    for (const ev of this.events) {
    }
    // 사람 움직임 읽기 + 판정
    this.p.forEach((me, s) => {
      const pl = ctx.players.list[s];
      me.f = pl.present && pl.pts ? sense(pl.pts, me, dt) : {};
      if (me.forced) { me.forced.t -= dt; me.f = { ...me.f, [me.forced.move]: true }; if (me.forced.t <= 0) me.forced = null; }
      me.flash = Math.max(0, me.flash - dt * 2.5);
      me.boom = Math.max(0, me.boom - dt);
    });
    for (const ev of this.events) {
      if (T < ev.tb - this.PRE || T > ev.tb + this.good + 0.2) continue;
      this.p.forEach((me, s) => {
        const r = ev.r[s];
        if (r.done) return;
        if (T > ev.tb + this.good) { this.judge(ctx, s, ev, "M"); return; }
        if (me.f[ev.move]) {
          if (r.start == null) r.start = T;
          else if (T - r.start >= this.SUSTAIN) {
            const err = r.start - ev.tb;
            this.judge(ctx, s, ev, err <= this.PERFECT ? "P" : err <= this.GREAT ? "G" : "o");
          }
        } else r.start = null;
      });
    }
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter((f) => f.t < f.life);
    for (const c of this.confetti) { c.t += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vy += ctx.H * 0.9 * dt; }
    this.confetti = this.confetti.filter((c) => c.t < 1.2);
    // 선생님 동작 (곧 올 동작을 미리 보여 줘요)
    const next = this.events.find((e) => e.tb + 0.3 > T);
    const D = this.demo, tgt = this.demoTarget(next ? next.move : null, bp);
    const k = Math.min(1, dt * 12);
    for (const key of ["sl", "sr", "ll", "lr"]) D[key] = [D[key][0] + (tgt[key][0] - D[key][0]) * k, D[key][1] + (tgt[key][1] - D[key][1]) * k];
    for (const key of ["off", "tilt", "jump"]) D[key] += (tgt[key] - D[key]) * k;
  },

  demoTarget(move, bp) {
    const base = { sl: [-12, -6], sr: [12, 6], ll: [-6, -3], lr: [6, 3], off: 0, tilt: 0, jump: 0 };
    const frac = bp - Math.floor(bp);
    if (!move) return { ...base, sl: [-25, -50 - 10 * Math.sin(bp * 3.14)], sr: [25, 50 + 10 * Math.sin(bp * 3.14)], jump: 0.012 * Math.abs(Math.sin(Math.PI * frac)) };
    const m = MOVES[move];
    const sp = move === "clap" && Math.floor(bp * 2) % 2 === 0 ? { ...m.spec, ...m.clapOpen } : m.spec;
    return { sl: sp.sl || base.sl, sr: sp.sr || base.sr, ll: sp.ll || base.ll, lr: sp.lr || base.lr, off: m.off || 0, tilt: m.tilt || 0,
      jump: (m.jump || 0) * Math.abs(Math.sin(Math.PI * frac * (move === "jack" ? 1 : 1))) + 0.012 * Math.abs(Math.sin(Math.PI * frac)) };
  },

  judge(ctx, s, ev, kind) {
    const r = ev.r[s], me = this.p[s];
    r.done = true; ev.res[s] = kind;
    const gd = ctx.guides[ctx.mode === 2 ? s : 0];
    const x = gd.cx, y = gd.top + gd.h * 0.14;
    const st = ctx.style(s);
    if (kind === "M") {
      me.combo = 0; me.energy = Math.max(0, me.energy - 10);
      this.fx.push({ text: "아깝다! 😅", x, y, t: 0, life: 0.8, color: "#bfc4e8" });
      ctx.addScore(s, 0, 0);
      return;
    }
    const base = kind === "P" ? 30 : kind === "G" ? 20 : 10;
    me.combo++; me.best = Math.max(me.best, me.combo);
    const bonus = Math.min(20, (me.combo - 1) * 2);
    const pts = base + bonus;
    ctx.addScore(s, pts, 1);
    me.energy = Math.min(100, me.energy + (kind === "P" ? 12 : kind === "G" ? 8 : 5));
    me.flash = 1;
    const label = kind === "P" ? "완벽해요! ✨" : kind === "G" ? "멋져요! 🌟" : "좋아요! 👍";
    this.fx.push({ text: label, x, y, t: 0, life: 0.9, color: kind === "P" ? "#ffd23f" : kind === "G" ? "#7CFC9A" : "#fff", big: kind === "P" });
    this.fx.push({ text: `+${pts}`, x: x + gd.h * 0.2, y: y + gd.h * 0.12, t: 0, life: 0.9, color: st.color });
    if (me.combo >= 3 && me.combo % 3 === 0) this.fx.push({ text: `콤보 ${me.combo}!`, x, y: y - gd.h * 0.1, t: 0, life: 1.0, color: "#ff9f1c" });
    if (kind === "P") sfx.count(me.combo); else sfx.select();
    const n = kind === "P" ? 14 : 7;
    for (let i = 0; i < n; i++) this.confetti.push({ x, y: y + gd.h * 0.1, vx: rand(-1, 1) * gd.h * 0.5, vy: -rand(0.3, 0.9) * gd.h, c: pick(["#ff595e", "#ffca3a", "#8ac926", "#4cc9f0", "#ff70a6", "#c77dff"]), r: rand(3, 7), t: 0 });
    if (me.energy >= 100) {
      me.energy = 40; me.boom = 1.5;
      ctx.addScore(s, 50, 0);
      sfx.gold();
      this.fx.push({ text: "에너지 폭발! +50 🔥", x, y: y - gd.h * 0.2, t: 0, life: 1.6, color: "#ff6b3d", big: true });
      if (ctx.mode === 1) say("에너지 폭발! 신난다!", { force: true });
    }
  },

  // ---------- 그리기 ----------
  layout(ctx) {
    const { W, H, mode } = ctx;
    const portrait = H > W;
    const ph = portrait ? H * 0.13 : H * 0.2;
    const tl = { ph, y0: H - ph - H * 0.012, hitX: W * (portrait ? 0.17 : 0.15), pps: W * (portrait ? 0.2 : 0.15) };
    let ins;
    if (mode === 1) ins = portrait ? { x: W * 0.82, top: H * 0.095, h: H * 0.16 } : { x: W * 0.115, top: H * 0.15, h: H * 0.4 };
    else ins = portrait ? { x: W / 2, top: H * 0.095, h: H * 0.17 } : { x: W / 2, top: H * 0.13, h: H * 0.3 };
    return { tl, ins };
  },

  draw(g, ctx) {
    const { W, H } = ctx;
    const T = this.T, bp = T / this.spb, frac = bp - Math.floor(bp);
    const L = this.layout(ctx), tl = L.tl;
    g.save();
    // 반짝 박자 배경
    const hue = [290, 200, 330][ctx.round] || 290;
    g.fillStyle = `hsla(${hue},80%,60%,${0.1 + 0.12 * Math.pow(1 - frac, 3)})`; g.fillRect(0, 0, W, H);
    g.restore();
    // 사람
    this.p.forEach((me, s) => {
      const pl = ctx.players.list[s];
      if (pl.present && pl.pts) drawSkeleton(g, pl.pts, ctx.style(s).color, Math.max(6, ctx.guides[ctx.mode === 2 ? s : 0].h * 0.022));
    });
    this.drawInstructor(g, ctx, L.ins, frac);
    this.drawTimeline(g, ctx, tl, frac);
    this.drawEnergy(g, ctx);
    for (const c of this.confetti) { g.globalAlpha = Math.max(0, 1 - c.t / 1.2); g.fillStyle = c.c; g.fillRect(c.x, c.y, c.r * 1.4, c.r); }
    g.globalAlpha = 1;
    for (const f of this.fx) floatText(g, { ...f, x: clamp(f.x, W * 0.14, W * 0.86) }, f.big ? Math.max(26, Math.min(H * 0.07, W * 0.08)) : Math.max(20, Math.min(H * 0.05, W * 0.06)));
  },

  poseFor(spec, off, tilt, jump, cx, top, h) {
    const P = makePose(spec, { cx: cx + off * h, footY: top + h * 0.97, h: h * 0.95, jump: jump * h });
    return tilt ? tiltPose(P, tilt) : P;
  },

  drawInstructor(g, ctx, I, frac) {
    const D = this.demo;
    const P = this.poseFor(D, D.off, D.tilt, D.jump, I.x, I.top, I.h);
    g.save();
    // 무대
    g.fillStyle = "rgba(0,0,0,.28)"; rr(g, I.x - I.h * 0.62, I.top - I.h * 0.04, I.h * 1.24, I.h * 1.12, I.h * 0.12); g.fill();
    g.fillStyle = "rgba(255,255,255,.2)"; g.beginPath(); g.ellipse(I.x, I.top + I.h * 1.02, I.h * 0.45, I.h * 0.06, 0, 0, 7); g.fill();
    drawFigure(g, P, "#ff8a3d", { face: true, glow: true });
    // 머리띠
    const hd = P[0];
    g.strokeStyle = "#ff3b8d"; g.lineWidth = Math.max(4, I.h * 0.03); g.lineCap = "round";
    g.beginPath(); g.moveTo(hd.x - I.h * 0.075, hd.y - I.h * 0.035); g.quadraticCurveTo(hd.x, hd.y - I.h * 0.075, hd.x + I.h * 0.075, hd.y - I.h * 0.035); g.stroke();
    g.font = `${Math.round(Math.max(14, I.h * 0.13))}px Jua, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "#fff"; g.fillText("선생님", I.x, I.top + I.h * 1.17);
    g.restore();
  },

  drawTimeline(g, ctx, tl, frac) {
    const { W, H } = ctx;
    const T = this.T;
    const ivlPx = tl.pps * ctx.cfg.ivl * this.spb;
    const cw = Math.min(tl.ph * 0.86, ivlPx * 0.92), ch = tl.ph * 0.94;
    g.save();
    g.fillStyle = "rgba(20,10,50,.5)"; rr(g, 6, tl.y0, W - 12, tl.ph, 16); g.fill();
    // 박자 선
    const pulse = 1 + 0.12 * Math.pow(1 - frac, 2);
    g.fillStyle = `rgba(255,230,100,${0.25 + 0.3 * Math.pow(1 - frac, 2)})`; rr(g, tl.hitX - cw * 0.58 * pulse, tl.y0 + 3, cw * 1.16 * pulse, tl.ph - 6, 14); g.fill();
    g.strokeStyle = "#ffe066"; g.lineWidth = 3; rr(g, tl.hitX - cw * 0.58, tl.y0 + 3, cw * 1.16, tl.ph - 6, 14); g.stroke();
    for (const ev of this.events) {
      const dtb = ev.tb - T;
      if (dtb < -0.8 || dtb > (W - tl.hitX) / tl.pps + 0.3) continue;
      const x = tl.hitX + dtb * tl.pps;
      const done = ev.r.every((r) => r.done);
      const anyOk = ev.res.some((r) => r && r !== "M"), allMiss = done && !anyOk;
      const m = MOVES[ev.move];
      g.save();
      g.globalAlpha = clamp(1 - Math.max(0, -dtb - 0.2) / 0.6, 0, 1) * clamp((W - x) / (cw * 0.7), 0, 1) * (done ? 0.8 : 1);
      g.fillStyle = done ? (allMiss ? "rgba(190,195,230,.9)" : "rgba(255,246,190,.97)") : "rgba(255,255,255,.95)";
      rr(g, x - cw / 2, tl.y0 + (tl.ph - ch) / 2, cw, ch, 12); g.fill();
      g.strokeStyle = done ? (allMiss ? "#8d92b8" : "#ffb703") : "#ff70a6"; g.lineWidth = 3; g.stroke();
      // 작은 막대 인형
      const fh = ch * 0.66, fx = x, ft = tl.y0 + (tl.ph - ch) / 2 + ch * 0.04;
      const P = this.poseFor(m.spec, m.off ? Math.sign(m.off) * 0.18 : 0, m.tilt || 0, 0, fx, ft, fh);
      drawFigure(g, P, done && !allMiss ? "#ffb703" : "#7a5af8", { face: true });
      let fs = Math.round(Math.max(10, Math.min(ch * 0.17, cw * 0.19)));
      g.font = `${fs}px Jua, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
      const tw = g.measureText(m.name).width;
      if (tw > cw * 0.92) { fs = Math.max(8, Math.floor(fs * cw * 0.92 / tw)); g.font = `${fs}px Jua, sans-serif`; }
      g.fillStyle = "#2b2240"; g.fillText(m.name, x, tl.y0 + (tl.ph - ch) / 2 + ch * 0.86);
      if (m.arrow) { g.font = `${Math.round(ch * 0.2)}px sans-serif`; g.fillText(m.arrow, x + cw * 0.3, ft + ch * 0.12); }
      if (done) { g.font = `${Math.round(ch * 0.3)}px sans-serif`; g.fillText(allMiss ? "💦" : "✨", x - cw * 0.28, ft + ch * 0.12); }
      g.restore();
    }
    g.restore();
  },

  drawEnergy(g, ctx) {
    const { W, H } = ctx;
    this.p.forEach((me, s) => {
      const gd = ctx.guides[ctx.mode === 2 ? s : 0];
      const bw = Math.max(14, H * 0.03), bh = H * 0.34;
      const bx = ctx.mode === 2 ? (s === 0 ? 8 : W - 8 - bw) : 8;
      const by = H * 0.3;
      g.save();
      g.fillStyle = "rgba(0,0,0,.4)"; rr(g, bx, by, bw, bh, bw / 2); g.fill();
      const lv = me.energy / 100;
      const gr = g.createLinearGradient(0, by + bh, 0, by);
      gr.addColorStop(0, "#4cc9f0"); gr.addColorStop(0.6, "#ffd23f"); gr.addColorStop(1, "#ff595e");
      g.fillStyle = me.boom > 0 ? (Math.floor(me.boom * 10) % 2 ? "#fff" : "#ff595e") : gr;
      rr(g, bx, by + bh * (1 - lv), bw, bh * lv, bw / 2); g.fill();
      g.font = `${Math.round(bw * 1.2)}px sans-serif`; g.textAlign = "center"; g.fillText("⚡", bx + bw / 2, by - bw * 0.4);
      if (me.combo >= 2) { g.font = `${Math.round(Math.max(13, bw * 0.9))}px Jua, sans-serif`; g.fillStyle = "#ffd23f"; g.strokeStyle = "rgba(0,0,0,.5)"; g.lineWidth = 4; g.strokeText(`x${me.combo}`, bx + bw / 2, by + bh + bw * 0.9); g.fillText(`x${me.combo}`, bx + bw / 2, by + bh + bw * 0.9); }
      g.restore();
    });
  },
};

export default game;
