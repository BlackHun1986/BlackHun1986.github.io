// 🐹 두더지 잡기: 팔이 닿는 구멍에서 두더지가 뿅! 손으로 콩! 마지막 라운드는 발 구멍도 나와요(발로 콩!).
import { sfx, say } from "../audio.js";
import { floatText } from "../draw.js";

const rand = (a, b) => a + Math.random() * (b - a);
// 구멍 위치: 가이드(몸) 기준. dx: 몸 높이 배수(가운데에서), dy: 머리 꼭대기에서 몸 높이 배수
const HAND_HOLES = [[0, -0.02], [-0.36, 0.08], [0.36, 0.08], [-0.46, 0.33], [0.46, 0.33], [-0.34, 0.56], [0.34, 0.56]];
const FOOT_HOLES = [[-0.3, 0.94], [0.3, 0.94]];

const game = {
  id: "mole",
  title: "두더지 잡기",
  rounds: [
    { name: "손으로 콩", sec: 40, up: 1.7, every: 1.0, max: 2, gold: 0, feet: 0 },
    { name: "더 빨리", sec: 40, up: 1.25, every: 0.8, max: 3, gold: 0.08, feet: 0 },
    { name: "발도 콩", sec: 40, up: 1.2, every: 0.75, max: 3, gold: 0.1, feet: 0.35 },
  ],
  stat: (n) => `🐹 ${n}마리 잡았어요`,
  praise: (t) => (t >= 700 ? "두더지 대장! 🏆" : t >= 350 ? "콩콩 최고! 🌟" : "잘했어요! 💪"),

  holes(ctx) {
    const { W, H, guides, mode } = ctx;
    const out = [];
    const n = mode === 2 ? 2 : 1;
    for (let s = 0; s < n; s++) {
      const g = guides[mode === 2 ? s : 0];
      const r = Math.max(18, Math.min(g.h * 0.075, (mode === 2 ? W / 2 : W) * 0.06));
      const minX = mode === 2 ? (s === 0 ? r + 4 : W / 2 + r + 4) : r + 4;
      const maxX = mode === 2 ? (s === 0 ? W / 2 - r - 4 : W - r - 4) : W - r - 4;
      // 좁은 화면이면 좌우 간격을 비율대로 줄여요 (구멍이 겹치지 않게)
      const sx = Math.min(1, (Math.min(g.cx - minX, maxX - g.cx)) / (0.46 * g.h));
      const mk = ([dx, dy], foot) => ({
        slot: s, foot, r,
        x: Math.max(minX, Math.min(maxX, g.cx + dx * g.h * sx)),
        y: Math.max(r * 1.6 + H * 0.08, Math.min(H - r * 0.6, g.top + dy * g.h)),
      });
      HAND_HOLES.forEach((h) => out.push(mk(h, false)));
      FOOT_HOLES.forEach((h) => out.push(mk(h, true)));
    }
    return out;
  },

  startRound(ctx) {
    this.hs = this.holes(ctx).map((h) => ({ ...h, mole: null }));
    this.spawnT = [0.6, 0.9];
    this.fx = [];
    if (ctx.cfg.feet) say("이번엔 발 구멍에도 두더지가 나와요! 발로 콩!", { force: true });
    else say("두더지가 나오면 손으로 콩!", { force: true });
  },

  update(dt, ctx) {
    const cfg = ctx.cfg;
    const n = ctx.mode === 2 ? 2 : 1;
    for (let s = 0; s < n; s++) {
      this.spawnT[s] -= dt;
      const mine = this.hs.filter((h) => h.slot === s);
      const up = mine.filter((h) => h.mole).length;
      if (this.spawnT[s] <= 0 && up < cfg.max) {
        const useFeet = cfg.feet > 0 && Math.random() < cfg.feet;
        const free = mine.filter((h) => !h.mole && h.foot === useFeet && performance.now() - (h.lastT || 0) > 500);
        if (free.length) {
          const h = free[Math.floor(Math.random() * free.length)];
          const gold = Math.random() < cfg.gold;
          h.mole = { t: 0, up: cfg.up * rand(0.85, 1.15), gold, hit: false, hitT: 0 };
        }
        this.spawnT[s] = cfg.every * (ctx.mode === 2 ? 1.1 : 1) * rand(0.7, 1.3);
      }
    }
    // 손/발 위치
    const P = ctx.players.list;
    const handPts = ctx.players.hitPoints();
    const footPts = [];
    for (let s = 0; s < n; s++) {
      const pl = P[s];
      if (pl.present && pl.pts) for (const i of [27, 28, 31, 32]) if (pl.pts[i].v > 0.4) footPts.push({ x: pl.pts[i].x, y: pl.pts[i].y, slot: s });
      for (const h of pl.ptrHands || []) footPts.push({ x: h.x, y: h.y, slot: s }); // 디버그 포인터는 발 구멍도
    }
    const handR = Math.max(16, ctx.U * 0.05);
    for (const h of this.hs) {
      const m = h.mole;
      if (!m) continue;
      m.t += dt;
      if (m.hit) { m.hitT += dt; if (m.hitT > 0.45) { h.mole = null; h.lastT = performance.now(); } continue; }
      if (m.t > m.up + 0.3) { h.mole = null; h.lastT = performance.now(); continue; }
      const rise = Math.min(1, m.t / 0.15, (m.up + 0.3 - m.t) / 0.15);
      if (rise < 0.5) continue;
      const pts = h.foot ? footPts : handPts;
      const cy = h.y - h.r * 0.7;
      for (const p of pts) {
        const rr = h.r * 1.15 + handR;
        if ((p.x - h.x) ** 2 + (p.y - cy) ** 2 < rr * rr) {
          m.hit = true;
          const val = m.gold ? 30 : h.foot ? 20 : 10;
          ctx.addScore(p.slot, val);
          if (m.gold) sfx.gold(); else sfx.bonk();
          this.fx.push({ text: `+${val}`, x: h.x, y: cy - h.r, t: 0, life: 0.9, color: m.gold ? "#ffd23f" : ctx.style(p.slot).color });
          this.fx.push({ text: "콩!", x: h.x + h.r, y: cy - h.r * 1.6, t: 0, life: 0.5, color: "#fff" });
          break;
        }
      }
    }
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter((f) => f.t < f.life);
  },

  draw(g, ctx) {
    for (const h of this.hs) {
      const active = !h.foot || ctx.cfg.feet > 0;
      if (!active) continue;
      drawHole(g, h);
      if (h.mole) drawMole(g, h, h.mole, ctx.t);
      drawHoleFront(g, h);
      if (h.foot) {
        g.save(); g.font = `${Math.round(h.r * 0.6)}px sans-serif`; g.textAlign = "center";
        g.fillText("🦶", h.x, h.y + h.r * 0.75); g.restore();
      }
    }
    for (const f of this.fx) floatText(g, f, Math.max(24, ctx.H * 0.05));
  },
};

function drawHole(g, h) {
  g.save();
  g.fillStyle = "rgba(120,80,40,.85)";
  g.beginPath(); g.ellipse(h.x, h.y, h.r * 1.3, h.r * 0.45, 0, 0, 7); g.fill();
  g.fillStyle = "#2b1a0e";
  g.beginPath(); g.ellipse(h.x, h.y, h.r * 1.05, h.r * 0.32, 0, 0, 7); g.fill();
  g.restore();
}
function drawHoleFront(g, h) {
  g.save();
  g.fillStyle = "rgba(150,100,50,.95)";
  g.beginPath(); g.ellipse(h.x, h.y + h.r * 0.12, h.r * 1.3, h.r * 0.3, 0, 0, Math.PI); g.fill();
  g.restore();
}
function drawMole(g, h, m, t) {
  const rise = m.hit ? Math.max(0, 1 - m.hitT / 0.45) : Math.max(0, Math.min(1, m.t / 0.15, (m.up + 0.3 - m.t) / 0.15));
  const r = h.r * 0.9;
  const cy = h.y - r * 0.9 * rise + r * 0.3;
  g.save();
  // 구멍 위만 보이게
  g.beginPath(); g.rect(h.x - h.r * 2, h.y - h.r * 3, h.r * 4, h.r * 3); g.clip();
  const body = m.gold ? "#f2c230" : "#9a6a43";
  g.fillStyle = body;
  g.beginPath(); g.ellipse(h.x, cy, r, r * 1.05, 0, 0, 7); g.fill();
  g.fillStyle = m.gold ? "#fff1b0" : "#d9b08c";
  g.beginPath(); g.ellipse(h.x, cy + r * 0.35, r * 0.55, r * 0.45, 0, 0, 7); g.fill();
  // 눈
  g.fillStyle = "#2b2240";
  if (m.hit) {
    g.strokeStyle = "#2b2240"; g.lineWidth = Math.max(2, r * 0.08);
    for (const sx of [-1, 1]) { const ex = h.x + sx * r * 0.35, ey = cy - r * 0.25; g.beginPath(); g.moveTo(ex - r * 0.12, ey - r * 0.12); g.lineTo(ex + r * 0.12, ey + r * 0.12); g.moveTo(ex + r * 0.12, ey - r * 0.12); g.lineTo(ex - r * 0.12, ey + r * 0.12); g.stroke(); }
  } else {
    for (const sx of [-1, 1]) { g.beginPath(); g.arc(h.x + sx * r * 0.35, cy - r * 0.25, r * 0.1, 0, 7); g.fill(); }
  }
  g.fillStyle = "#ff7aa0";
  g.beginPath(); g.ellipse(h.x, cy + r * 0.05, r * 0.16, r * 0.11, 0, 0, 7); g.fill();
  g.fillStyle = "#fff";
  g.fillRect(h.x - r * 0.1, cy + r * 0.18, r * 0.09, r * 0.14); g.fillRect(h.x + r * 0.01, cy + r * 0.18, r * 0.09, r * 0.14);
  if (m.gold) { g.font = `${Math.round(r * 0.6)}px sans-serif`; g.textAlign = "center"; g.fillText("👑", h.x, cy - r * 0.95); }
  g.restore();
  if (m.hit) {
    g.save(); g.font = `${Math.round(r * 0.5)}px sans-serif`; g.textAlign = "center";
    for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; g.fillText("⭐", h.x + Math.cos(a) * r * 0.9, cy - r * 1.1 + Math.sin(a) * r * 0.3); }
    g.restore();
  }
}

export default game;
