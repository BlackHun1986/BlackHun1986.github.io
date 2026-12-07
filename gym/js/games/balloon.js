// 🎈 풍선 터뜨리기: 위에서 좌우로 흔들리며 떨어지는 풍선을 손으로 터뜨려요.
// 작고 빠른 풍선일수록 점수가 높아요. 라운드마다 더 많이, 더 빨리, 더 작게.
import { sfx } from "../audio.js";

// 크기 r, 떨어지는 속도 vy는 U(플레이어 몸 크기 기준값) 배수
export const TYPES = {
  big:   { r: 0.105, vy: 0.17, pts: 10, size: 0 },
  mid:   { r: 0.082, vy: 0.23, pts: 20, size: 0.35 },
  small: { r: 0.064, vy: 0.31, pts: 30, size: 0.7 },
  tiny:  { r: 0.05,  vy: 0.39, pts: 50, size: 1 },
  gold:  { r: 0.07,  vy: 0.28, pts: 100, size: 0.8 },
};

export const ROUNDS = [
  { sec: 40, every: 1.25, speed: 1.0,  mix: { big: 55, mid: 35, small: 10, tiny: 0 },  gold: 0,    max: 7 },
  { sec: 40, every: 1.0,  speed: 1.2,  mix: { big: 30, mid: 40, small: 25, tiny: 5 },  gold: 0.03, max: 8 },
  { sec: 40, every: 0.8,  speed: 1.4,  mix: { big: 20, mid: 35, small: 30, tiny: 15 }, gold: 0.05, max: 10 },
];

const PALETTE = ["#ff5d6c", "#4fa8ff", "#47d16b", "#ffb534", "#b46cff", "#ff7fd0", "#38d6d0"];
const rand = (a, b) => a + Math.random() * (b - a);

function pickType(cfg) {
  if (Math.random() < cfg.gold) return "gold";
  const m = cfg.mix;
  let x = Math.random() * (m.big + m.mid + m.small + m.tiny);
  for (const k of ["big", "mid", "small", "tiny"]) { if ((x -= m[k]) < 0) return k; }
  return "big";
}

const game = {
  id: "balloon",
  title: "풍선 터뜨리기",
  rounds: ROUNDS,
  balloons: [],
  fx: [],
  spawnT: 0,
  nextSlot: 0,

  startRound(ctx) {
    this.balloons = [];
    this.fx = [];
    this.spawnT = 0.6;
    this.nextSlot = 0;
  },

  // 풍선이 내려올 수 있는 가로 범위: 플레이어 팔이 닿는 곳 안쪽
  zone(slot, ctx) {
    const { W, players, guides, mode } = ctx;
    const g = guides[mode === 2 ? slot : 0];
    const pl = players.list[mode === 2 ? slot : 0];
    let cx = g.cx;
    if (pl.present && pl.pts) {
      const sx = (pl.pts[11].x + pl.pts[12].x) / 2;
      cx = cx + Math.max(-g.h * 0.25, Math.min(g.h * 0.25, sx - cx)); // 너무 멀리 따라가지 않게
    }
    const half = g.h * 0.42;
    let lo = cx - half;
    let hi = cx + half;
    const minX = mode === 2 ? (slot === 0 ? 8 : W / 2 + 4) : 8;
    const maxX = mode === 2 ? (slot === 0 ? W / 2 - 4 : W - 8) : W - 8;
    lo = Math.max(minX, lo);
    hi = Math.min(maxX, hi);
    return [lo, hi];
  },

  spawn(ctx, forced) {
    const { U, cfg, mode } = ctx;
    const slot = mode !== 2 ? 0 : forced && forced.x != null ? (forced.x > ctx.W / 2 ? 1 : 0) : this.nextSlot++ % 2;
    const type = forced && forced.type ? forced.type : pickType(cfg);
    const T = TYPES[type];
    const r = T.r * U;
    const [lo, hi] = this.zone(slot, ctx);
    const x = forced && forced.x != null ? forced.x : rand(lo + r, Math.max(lo + r + 1, hi - r));
    const b = {
      type, r, x, y: forced && forced.y != null ? forced.y : -r * 1.3,
      vy: T.vy * U * cfg.speed * rand(0.9, 1.1),
      vx: 0, tvx: 0, tick: 0, lo, hi, slot,
      wob: rand(0, Math.PI * 2),
      color: type === "gold" ? "#ffd23f" : PALETTE[Math.floor(Math.random() * PALETTE.length)],
      pts: T.pts, size: T.size,
    };
    this.balloons.push(b);
    return b;
  },

  update(dt, ctx) {
    const { H, U, cfg, mode } = ctx;
    const maxN = cfg.max * (mode === 2 ? 1.6 : 1);
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      if (this.balloons.length < maxN) this.spawn(ctx);
      this.spawnT = cfg.every * (mode === 2 ? 0.62 : 1) * rand(0.75, 1.25);
    }
    const lat = 0.2 * U * cfg.speed;
    for (const b of this.balloons) {
      // 랜덤 틱: 일정하지 않은 간격으로 좌우 방향/세기를 새로 정해요
      b.tick -= dt;
      if (b.tick <= 0) {
        b.tvx = rand(-1, 1) * lat;
        b.tick = rand(0.3, 0.9);
      }
      b.vx += (b.tvx - b.vx) * Math.min(1, dt * 3.5);
      b.wob += dt * 3;
      b.x += b.vx * dt + Math.cos(b.wob) * U * 0.03 * dt;
      b.y += b.vy * dt;
      if (b.x < b.lo + b.r) { b.x = b.lo + b.r; b.tvx = Math.abs(b.tvx); b.vx = Math.abs(b.vx); }
      if (b.x > b.hi - b.r) { b.x = b.hi - b.r; b.tvx = -Math.abs(b.tvx); b.vx = -Math.abs(b.vx); }
    }
    // 손에 닿았는지
    const hits = ctx.players.hitPoints();
    const handR = Math.max(16, U * 0.05);
    for (const b of this.balloons) {
      if (b.dead || b.y < -b.r * 0.5) continue;
      for (const h of hits) {
        const dx = h.x - b.x;
        const dy = h.y - b.y;
        const rr = b.r * 1.08 + handR;
        if (dx * dx + dy * dy < rr * rr) { this.pop(b, h.slot, ctx); break; }
      }
    }
    this.balloons = this.balloons.filter((b) => !b.dead && b.y - b.r * 2.5 < H);
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter((f) => f.t < f.life);
  },

  pop(b, slot, ctx) {
    b.dead = true;
    ctx.addScore(slot, b.pts);
    if (b.type === "gold") sfx.gold(); else sfx.pop(b.size);
    const st = ctx.style(slot);
    const shards = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + rand(-0.2, 0.2);
      const s = rand(0.6, 1.2) * b.r * 4;
      shards.push({ vx: Math.cos(a) * s, vy: Math.sin(a) * s, rot: rand(0, 6) });
    }
    this.fx.push({ kind: "pop", x: b.x, y: b.y, r: b.r, color: b.color, shards, t: 0, life: 0.6 });
    this.fx.push({ kind: "pts", x: b.x, y: b.y, text: `+${b.pts}`, color: st.color, gold: b.type === "gold", t: 0, life: 1.0, size: Math.max(26, b.r * 0.9) });
  },

  draw(g, ctx) {
    for (const b of this.balloons) drawBalloon(g, b, ctx.t);
    for (const f of this.fx) {
      const p = f.t / f.life;
      if (f.kind === "pop") {
        g.save();
        g.globalAlpha = 1 - p;
        g.strokeStyle = "#fff";
        g.lineWidth = 4;
        g.beginPath();
        g.arc(f.x, f.y, f.r * (1 + p * 1.2), 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = f.color;
        for (const s of f.shards) {
          const x = f.x + s.vx * f.t;
          const y = f.y + s.vy * f.t + 300 * f.t * f.t;
          g.save();
          g.translate(x, y);
          g.rotate(s.rot + f.t * 8);
          g.fillRect(-f.r * 0.14, -f.r * 0.07, f.r * 0.28, f.r * 0.14);
          g.restore();
        }
        g.restore();
      } else {
        g.save();
        g.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
        const y = f.y - p * 70;
        const sz = f.size * (f.gold ? 1.4 : 1) * (p < 0.15 ? 0.6 + p * 2.7 : 1);
        g.font = `${Math.round(sz)}px Jua, sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.lineWidth = 6;
        g.strokeStyle = "rgba(0,0,0,.55)";
        g.strokeText(f.text, f.x, y);
        g.fillStyle = f.gold ? "#ffd23f" : f.color;
        g.fillText(f.text, f.x, y);
        g.restore();
      }
    }
  },
};

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

function drawBalloon(g, b, t) {
  const { x, y, r } = b;
  const rx = r;
  const ry = r * 1.18;
  // 줄
  g.save();
  g.strokeStyle = "rgba(255,255,255,.8)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x, y + ry + r * 0.12);
  const sw = Math.sin(t * 4 + b.wob) * r * 0.25;
  g.bezierCurveTo(x + sw, y + ry + r * 0.6, x - sw, y + ry + r * 1.0, x + sw * 0.5, y + ry + r * 1.5);
  g.stroke();
  // 몸통
  const grad = g.createRadialGradient(x - rx * 0.35, y - ry * 0.4, r * 0.1, x, y, ry * 1.1);
  grad.addColorStop(0, shade(b.color, 90));
  grad.addColorStop(0.45, b.color);
  grad.addColorStop(1, shade(b.color, -60));
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
  // 매듭
  g.fillStyle = shade(b.color, -40);
  g.beginPath();
  g.moveTo(x - r * 0.14, y + ry + r * 0.14);
  g.lineTo(x + r * 0.14, y + ry + r * 0.14);
  g.lineTo(x, y + ry - r * 0.04);
  g.closePath();
  g.fill();
  // 반짝
  g.fillStyle = "rgba(255,255,255,.55)";
  g.beginPath();
  g.ellipse(x - rx * 0.38, y - ry * 0.42, rx * 0.16, ry * 0.24, -0.5, 0, Math.PI * 2);
  g.fill();
  if (b.type === "gold") {
    g.font = `${Math.round(r * 0.9)}px sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#fff";
    g.fillText("★", x, y + r * 0.05);
    g.strokeStyle = `rgba(255,240,150,${0.5 + 0.5 * Math.sin(t * 10)})`;
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(x, y, rx * 1.18, ry * 1.15, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}

export default game;
