// 🏐 비치 발리볼: 공이 천천히 날아와요. 손으로 톡! 치면 그물 너머로 넘어가요.
// 혼자: 오른쪽 귀여운 게(🦀)와 주고받기 (연속으로 받아칠수록 콤보 보너스). 둘이: 가운데 그물 사이로 서로 주고받고, 상대가 못 받으면 점수.
import { sfx, say } from "../audio.js";
import { rr, floatText, bubble } from "../draw.js";
import { HandSpeed, segDist } from "../swipe.js";

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const game = {
  id: "volley",
  title: "비치 발리볼",
  rounds: [
    { name: "살살 주고받기", sec: 40, g: 1.35, miss: 0.2, balls: 1 },
    { name: "조금 빨리", sec: 40, g: 1.7, miss: 0.25, balls: 1 },
    { name: "공 두 개!", sec: 40, g: 1.5, miss: 0.25, balls: 2 },
  ],
  stat: (n) => `🏐 ${n}번 성공`,
  praise: (t) => (t >= 500 ? "발리볼 대장! 🏆" : t >= 250 ? "공 솜씨 최고! 🌟" : "잘했어요! 💪"),

  // ---------- 경기장 ----------
  court(ctx) {
    const { W, H, mode } = ctx;
    const portrait = H > W;
    const ground = H * 0.9;
    const netX = mode === 2 ? W / 2 : W * (portrait ? 0.8 : 0.78);
    const netH = H * 0.26;
    const gd = ctx.guides[0];
    return { W, H, ground, netX, netTop: ground - netH, netH, h: gd.h, ballR: Math.max(16, gd.h * 0.095), reachY: (g) => g.top + g.h * 0.25, handMax: (g) => g.top + g.h * 0.46,
      cpuX: netX + (W - netX) * 0.55, cpuReachY: ground - H * 0.25 };
  },

  startRound(ctx) {
    this.ctx = ctx;
    this.C = this.court(ctx);
    this.speed = new HandSpeed();
    this.T = 0;
    this.combo = 0; this.bestCombo = 0;
    this.fx = [];
    this.cpu = { jump: 0, sad: 0 };
    this.balls = [];
    this.hist = [];
    for (let i = 0; i < ctx.cfg.balls; i++) this.balls.push({ x: 0, y: 0, vx: 0, vy: 0, rot: 0, state: "wait", waitT: 0.6 + i * 2.0, cool: 0, cpuWill: true, g: 0 });
    say(ctx.mode === 1 ? "공이 오면 손으로 톡! 쳐서 게한테 보내요!" : "공이 오면 손으로 톡! 상대 쪽으로 보내요. 못 받으면 상대가 점수!", { force: true });
  },

  // 시작점(x0,y0)에서 가장 높은 곳(A만큼 위)까지 올라갔다가 (x1,y1)에 내려오는 포물선
  aim(b, x1, y1, A) {
    const C = this.C;
    const g = b.g;
    const ya = Math.min(b.y - 12, Math.max(C.H * 0.17, Math.min(b.y, y1) - A));
    b.vy = -Math.sqrt(2 * g * (b.y - ya));
    const tUp = -b.vy / g, tDown = Math.sqrt(2 * Math.max(1, y1 - ya) / g);
    b.vx = (x1 - b.x) / (tUp + tDown);
  },

  serve(ctx, b) {
    const C = this.C, h = C.h;
    b.g = ctx.cfg.g * h;
    b.state = "fly"; b.cool = 0.3;
    if (ctx.mode === 1) {
      const gd = ctx.guides[0];
      b.x = C.cpuX; b.y = C.cpuReachY;
      const x1 = clamp(gd.cx + rand(-0.32, 0.32) * h, C.ballR * 2, C.netX - C.ballR * 3);
      this.aim(b, x1, C.reachY(gd), h * 0.42);
      b.cpuWill = Math.random() > ctx.cfg.miss;
      this.cpu.jump = 0.3;
    } else {
      const s = Math.random() < 0.5 ? 0 : 1, gd = ctx.guides[s];
      b.x = C.netX + (s === 0 ? C.ballR * 3 : -C.ballR * 3) * -1; b.y = C.netTop - C.ballR * 3;
      const x1 = clamp(gd.cx + rand(-0.3, 0.3) * h, s === 0 ? C.ballR * 2 : C.netX + C.ballR * 3, s === 0 ? C.netX - C.ballR * 3 : C.W - C.ballR * 2);
      this.aim(b, x1, C.reachY(gd), h * 0.3);
    }
  },

  update(dt, ctx) {
    this.ctx = ctx;
    const C = this.C = this.court(ctx);
    this.T += dt;
    const n = ctx.mode === 2 ? 2 : 1;
    const hands = this.speed.update(ctx.players, n, performance.now());
    const handR = Math.max(16, ctx.U * 0.05);
    const h = C.h;
    this.cpu.jump = Math.max(0, this.cpu.jump - dt); this.cpu.sad = Math.max(0, this.cpu.sad - dt);
    for (const b of this.balls) {
      if (b.state === "wait" || b.state === "down") {
        b.waitT -= dt;
        if (b.waitT <= 0) this.serve(ctx, b);
        continue;
      }
      b.cool -= dt;
      b.vy += b.g * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.rot += b.vx * dt / C.ballR * 0.8;
      // 그물에 걸리면 톡 떨어져요 (거의 안 일어남)
      if (Math.abs(b.x - C.netX) < C.ballR * 0.5 && b.y > C.netTop && b.y < C.ground) { b.vx = -b.vx * 0.4; b.x += Math.sign(b.vx) * C.ballR * 0.6; }
      // 벽
      if (b.x < C.ballR) { b.x = C.ballR; b.vx = Math.abs(b.vx) * 0.5; }
      if (b.x > C.W - C.ballR) { b.x = C.W - C.ballR; b.vx = -Math.abs(b.vx) * 0.5; }
      // 손으로 치기
      if (b.cool <= 0) {
        const slot = ctx.mode === 2 ? (b.x < C.netX ? 0 : 1) : 0;
        const onMySide = ctx.mode === 2 || b.x < C.netX - C.ballR;
        if (onMySide) for (const q of hands[slot] || []) {
          if (q.y > C.handMax(ctx.guides[ctx.mode === 2 ? slot : 0])) continue; // 손을 내리고 있으면 안 쳐져요 (손을 들어요!)
          if (segDist(q.px, q.py, q.x, q.y, b.x, b.y) < C.ballR + handR) { this.hit(ctx, b, slot, q); break; }
        }
      }
      // 게(CPU) 받아치기
      if (ctx.mode === 1 && b.state === "fly" && b.x > C.netX && b.vy > 0 && b.y >= C.cpuReachY && b.cool <= 0 && b.cpuWill) {
        const gd = ctx.guides[0];
        b.y = C.cpuReachY; b.cool = 0.25; this.cpu.jump = 0.35;
        const x1 = clamp(gd.cx + rand(-0.36, 0.36) * h, C.ballR * 2, C.netX - C.ballR * 3);
        this.aim(b, x1, C.reachY(gd), h * rand(0.36, 0.5));
        sfx.bump();
        this.fx.push({ text: "🦀 톡!", x: C.cpuX, y: C.cpuReachY - C.ballR * 2, t: 0, life: 0.6, color: "#fff" });
      }
      // 바닥
      if (b.y >= C.ground - C.ballR) { b.y = C.ground - C.ballR; this.land(ctx, b); }
    }
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter((f) => f.t < f.life);
  },

  hit(ctx, b, slot, q) {
    const C = this.C, h = C.h;
    b.cool = 0.35;
    const up = clamp(-q.vy / h, 0, 2.5); // 위로 휙 칠수록 높이 떠요
    b.state = "fly";
    sfx.bump();
    if (ctx.mode === 1) {
      b.cpuWill = Math.random() > ctx.cfg.miss;
      const x1 = C.cpuX + rand(-0.3, 0.3) * (C.W - C.netX) * 0.8;
      this.aim(b, x1, C.cpuReachY, h * (0.36 + up * 0.08));
      this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo);
      const bonus = Math.min(30, (this.combo - 1) * 5);
      const pts = 10 + bonus;
      ctx.addScore(0, pts, 1);
      this.fx.push({ text: `+${pts}`, x: b.x, y: b.y - C.ballR * 1.6, t: 0, life: 0.8, color: ctx.style(0).color });
      if (this.combo >= 3) this.fx.push({ text: `콤보 ${this.combo}!`, x: b.x, y: b.y - C.ballR * 3, t: 0, life: 0.9, color: "#ffd23f" });
      if (this.combo === 5 || this.combo === 10) say(`${this.combo}번 연속! 대단해요!`, { force: true });
    } else {
      const oth = ctx.guides[1 - slot];
      const dir = clamp(q.vx / h * 0.25, -0.35, 0.35) * (slot === 0 ? 1 : 1); // 손이 움직인 쪽으로 살짝
      const x1 = clamp(oth.cx + dir * h + rand(-0.15, 0.15) * h, slot === 0 ? C.netX + C.ballR * 3 : C.ballR * 2, slot === 0 ? C.W - C.ballR * 2 : C.netX - C.ballR * 3);
      this.aim(b, x1, C.reachY(oth), h * (0.3 + up * 0.07));
      this.fx.push({ text: "톡!", x: b.x, y: b.y - C.ballR * 1.6, t: 0, life: 0.5, color: ctx.style(slot).color });
    }
  },

  land(ctx, b) {
    const C = this.C;
    b.state = "down"; b.waitT = 1.1;
    b.vx = b.vy = 0;
    if (ctx.mode === 1) {
      if (b.x < C.netX) {
        this.combo = 0; sfx.oops();
        this.fx.push({ text: "앗! 다시 해요", x: b.x, y: C.ground - C.ballR * 3, t: 0, life: 1.0, color: "#ff6b6b" });
      } else {
        ctx.addScore(0, 20, 0);
        this.cpu.sad = 1.2; sfx.gold();
        this.fx.push({ text: "게가 놓쳤어요! +20", x: b.x, y: C.ground - C.ballR * 3, t: 0, life: 1.2, color: "#ffd23f" });
      }
    } else {
      const scorer = b.x < C.netX ? 1 : 0;
      ctx.addScore(scorer, 10, 1);
      sfx.gold();
      this.fx.push({ text: "+10 점수!", x: b.x, y: C.ground - C.ballR * 3, t: 0, life: 1.1, color: ctx.style(scorer).color });
    }
  },

  // ---------- 그리기 ----------
  draw(g, ctx) {
    const C = this.C = this.court(ctx);
    const { W, H } = C;
    g.save();
    // 하늘빛 + 바다 + 모래
    g.fillStyle = "rgba(120,200,255,.18)"; g.fillRect(0, 0, W, C.ground);
    g.fillStyle = "rgba(40,150,220,.35)"; g.fillRect(0, C.ground - H * 0.1, W, H * 0.06);
    const sand = g.createLinearGradient(0, C.ground, 0, H); sand.addColorStop(0, "rgba(247,220,150,.95)"); sand.addColorStop(1, "rgba(230,190,110,.95)");
    g.fillStyle = sand; g.fillRect(0, C.ground - H * 0.04, W, H - C.ground + H * 0.04);
    g.font = `${Math.round(H * 0.09)}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("☀️", H > W ? W * 0.5 : W * 0.1, H > W ? H * 0.2 : H * 0.1);
    g.font = `${Math.round(H * 0.06)}px sans-serif`;
    g.fillText("🌴", W * 0.05, C.ground - H * 0.02); if (ctx.mode === 1) g.fillText("🐚", C.netX - W * 0.08, C.ground + H * 0.04);
    // 그물
    const nx = C.netX, nt = C.netTop;
    g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 2;
    for (let i = 1; i < 6; i++) { const y = nt + (C.ground - nt) * (i / 6); g.beginPath(); g.moveTo(nx - 6, y); g.lineTo(nx + 6, y); g.stroke(); }
    g.fillStyle = "rgba(255,255,255,.2)"; g.fillRect(nx - 6, nt, 12, C.ground - nt);
    g.fillStyle = "#fff"; rr(g, nx - 5, nt - 8, 10, C.ground - nt + 10, 4); g.fill();
    g.fillStyle = "#ff595e"; g.fillRect(nx - 5, nt - 8, 10, 10);
    // 게
    if (ctx.mode === 1) {
      const jy = Math.sin(Math.min(1, this.cpu.jump / 0.35) * Math.PI) * C.H * 0.06 * (this.cpu.jump > 0 ? 1 : 0);
      g.font = `${Math.round(Math.min(H * 0.17, (W - C.netX) * 0.7))}px sans-serif`;
      g.fillText("🦀", C.cpuX, C.ground - H * 0.07 - jy);
      if (this.cpu.sad > 0) { g.font = `${Math.round(H * 0.07)}px sans-serif`; g.fillText("😢", C.cpuX, C.ground - H * 0.22); }
    } else {
      // 점수 위치 표시
      g.font = `${Math.round(H * 0.06)}px sans-serif`;
      ctx.guides.forEach((gd, s) => g.fillText(ctx.style(s).emoji, gd.cx, C.ground + H * 0.04));
    }
    // 공
    for (const b of this.balls) {
      if (b.state === "wait") continue;
      const r = C.ballR;
      // 그림자
      g.fillStyle = "rgba(0,0,0,.18)"; g.beginPath(); g.ellipse(b.x, C.ground - H * 0.01, r * (0.6 + 0.4 * (b.y / C.ground)), r * 0.2, 0, 0, 7); g.fill();
      g.save(); g.translate(b.x, b.y); g.rotate(b.rot);
      const cols = ["#ff595e", "#ffffff", "#ffca3a", "#ffffff", "#4cc9f0", "#ffffff"];
      g.beginPath(); g.arc(0, 0, r, 0, 7); g.clip();
      for (let i = 0; i < 6; i++) { g.fillStyle = cols[i]; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r * 1.2, (i * Math.PI) / 3, ((i + 1) * Math.PI) / 3); g.closePath(); g.fill(); }
      g.restore();
      g.strokeStyle = "#3b2a4a"; g.lineWidth = 3; g.beginPath(); g.arc(b.x, b.y, r, 0, 7); g.stroke();
      g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.ellipse(b.x - r * 0.35, b.y - r * 0.4, r * 0.18, r * 0.1, -0.6, 0, 7); g.fill();
    }
    g.restore();
    if (ctx.mode === 1 && this.combo >= 2) bubble(g, W / 2, H * 0.14, `🔥 콤보 ${this.combo}`, "#ffd23f", H);
    for (const f of this.fx) floatText(g, { ...f, x: clamp(f.x, W * 0.12, W * 0.88) }, Math.max(20, Math.min(H * 0.05, W * 0.06)));
  },

  finalExtra() { return ""; },
};

export default game;
