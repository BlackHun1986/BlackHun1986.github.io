// 👩‍🍳 나는 요리사: 1라운드 야채 썰기(손을 위→아래로 휙!), 2라운드 계란 뒤집기(손을 아래→위로 휙!), 3라운드 가스불 끄기(넘치기 전에 손으로 콕!)
import { sfx, say } from "../audio.js";
import { rr, floatText, bubble } from "../draw.js";
import { HandSpeed, segDist } from "../swipe.js";

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
// 야채: 클수록 느리고 점수 적게, 작을수록 빠르고 점수 많이
const VEG = {
  big: { r: 0.11, sp: 0.34, pts: 10, list: [["🎃", "#ff9f1c"], ["🥬", "#7bd389"], ["🥦", "#2d6a4f"], ["🍆", "#9d4edd"]] },
  mid: { r: 0.088, sp: 0.44, pts: 20, list: [["🥕", "#ff7f11"], ["🥒", "#8ac926"], ["🧅", "#e0b0ff"], ["🫑", "#52b788"]] },
  small: { r: 0.068, sp: 0.55, pts: 30, list: [["🍅", "#ef233c"], ["🌶️", "#d00000"], ["🧄", "#f1e3c8"], ["🍄", "#c9184a"]] },
};
export const CHOP_V = 0.7;  // 아래로 휙: 몸 높이 × 0.7 /초 이상
export const FLIP_V = 0.65; // 위로 휙
const EGG = { perfect: 1.2, good: 2.2, late: 3.2 }; // "뒤집어!" 뒤 몇 초 안에

const game = {
  id: "chef",
  title: "나는 요리사",
  rounds: [
    { name: "야채 썰기", sec: 40, kind: "chop" },
    { name: "계란 뒤집기", sec: 40, kind: "egg" },
    { name: "가스불 끄기", sec: 40, kind: "fire" },
  ],
  stat: (n, r) => (r === 0 ? `🔪 ${n}개 썰었어요` : r === 1 ? `🍳 ${n}번 뒤집었어요` : `🔥 ${n}번 불을 껐어요`),
  praise: (t) => (t >= 900 ? "최고의 요리사! 👑" : t >= 450 ? "요리 솜씨 짱! 🌟" : "맛있게 잘했어요! 💪"),

  zone(ctx, s) {
    const { W, mode } = ctx;
    const gd = ctx.guides[mode === 2 ? s : 0];
    const x0 = mode === 2 ? s * W / 2 : 0, x1 = mode === 2 ? x0 + W / 2 : W;
    return { gd, x0, x1, h: gd.h };
  },

  startRound(ctx) {
    const n = ctx.mode === 2 ? 2 : 1;
    this.kind = ctx.cfg.kind;
    this.ctx = ctx;
    this.speed = new HandSpeed();
    this.T = 0;
    this.p = [];
    for (let s = 0; s < n; s++) {
      const me = { fx: [], pieces: [], drops: [], veg: [], spawnT: 0.8, pans: [], pots: [], boilT: 1.5, okT: 0, cueGap: 0 };
      this.p.push(me);
      if (this.kind === "egg") me.pans = [0, 1].map((i) => ({ side: i, phase: "cook", t: 0, len: i === 0 ? rand(1.2, 2) : rand(3, 4.2), flipT: 0, cueT: 0, res: null }));
      if (this.kind === "fire") me.pots = this.potSpots(ctx, s).map((q) => ({ ...q, phase: "calm", p: 0, t: 0, len: 4 }));
    }
    say(this.kind === "chop" ? "야채가 지나가면 손을 위에서 아래로 휙! 썰어요. 고양이는 썰면 안 돼요!"
      : this.kind === "egg" ? "뒤집어! 하면 그쪽 손을 아래에서 위로 휙! 계란을 뒤집어요."
      : "보글보글 넘치기 전에 손으로 냄비를 콕! 불을 꺼요.", { force: true });
  },

  // ---------- 위치 ----------
  lanes(ctx, s) {
    const { gd, x0, x1, h } = this.zone(ctx, s);
    const a = Math.max(x0 + 6, gd.cx - h * 0.85), b = Math.min(x1 - 6, gd.cx + h * 0.85);
    return { a, b, ys: [0.2, 0.36, 0.52].map((f) => gd.top + h * f), h };
  },
  panSpots(ctx, s) {
    const { gd, x0, x1, h } = this.zone(ctx, s);
    const r = Math.min(h * 0.13, (x1 - x0) * 0.13);
    const dx = Math.min(h * 0.38, (x1 - x0) / 2 - r * 1.6);
    return [-1, 1].map((sg) => ({ x: gd.cx + sg * dx, y: gd.top + h * 0.52, r }));
  },
  potSpots(ctx, s) {
    const { gd, x0, x1, h } = this.zone(ctx, s);
    const spots = ctx.mode === 2 ? [[-0.4, 0.14], [0.4, 0.14], [-0.42, 0.5], [0.42, 0.5]] : [[-0.44, 0.08], [0.44, 0.08], [-0.52, 0.34], [0.52, 0.34], [-0.38, 0.6], [0.38, 0.6]];
    const r = Math.max(18, Math.min(h * 0.085, (x1 - x0) * 0.075));
    const sx = Math.min(1, Math.min(gd.cx - x0 - r * 1.4, x1 - gd.cx - r * 1.4) / (0.52 * h));
    return spots.map(([dx, dy]) => ({ x: gd.cx + dx * h * sx, y: Math.max(ctx.H * 0.14 + r, gd.top + dy * h), r }));
  },

  // ---------- 진행 ----------
  update(dt, ctx) {
    this.ctx = ctx;
    this.T += dt;
    const n = this.p.length;
    const hands = this.speed.update(ctx.players, n, performance.now());
    const prog = Math.min(1, this.T / ctx.cfg.sec);
    this.p.forEach((me, s) => {
      const H = hands[s] || [];
      const { h } = this.zone(ctx, s);
      const handR = Math.max(14, ctx.U * 0.045);
      if (this.kind === "chop") this.updChop(dt, ctx, s, me, H, h, handR, prog);
      else if (this.kind === "egg") this.updEgg(dt, ctx, s, me, H, h);
      else this.updFire(dt, ctx, s, me, H, h, handR, prog);
      for (const f of me.fx) f.t += dt;
      me.fx = me.fx.filter((f) => f.t < f.life);
      for (const q of me.pieces) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += h * 2.4 * dt; q.rot += q.vr * dt; }
      me.pieces = me.pieces.filter((q) => q.t < 1.0);
      for (const d of me.drops) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += h * 2 * dt; }
      me.drops = me.drops.filter((d) => d.t < 0.6);
    });
  },

  updChop(dt, ctx, s, me, H, h, handR, prog) {
    const L = this.lanes(ctx, s);
    me.spawnT -= dt;
    const maxN = ctx.mode === 2 ? 3 : 4;
    if (me.spawnT <= 0 && me.veg.length < maxN) {
      const cat = Math.random() < 0.08;
      const tier = pick(prog < 0.3 ? ["big", "big", "mid"] : prog < 0.65 ? ["big", "mid", "mid", "small"] : ["mid", "small", "small", "big"]);
      const T = VEG[tier];
      const [e, juice] = cat ? ["🐱", "#fff"] : pick(T.list);
      const dir = Math.random() < 0.5 ? 1 : -1;
      const lane = Math.floor(Math.random() * 3);
      const r = (cat ? 0.1 : T.r) * h;
      me.veg.push({ e, juice, cat, tier, r, pts: T.pts, dir, x: dir > 0 ? L.a - r : L.b + r, lane, y: L.ys[lane], ph: Math.random() * 6,
        v: (cat ? 0.3 : T.sp) * h * (1 + prog * 0.35) * rand(0.9, 1.1) });
      me.spawnT = (ctx.mode === 2 ? 1.5 : 1.15) * (1 - prog * 0.35) * rand(0.8, 1.2);
    }
    const thr = CHOP_V * h;
    for (const v of me.veg) {
      v.x += v.dir * v.v * dt; v.ph += dt * 5;
      v.y = L.ys[v.lane] + Math.sin(v.ph) * h * 0.012;
      if (v.cut) continue;
      for (const q of H) {
        if (q.vy < thr || Math.abs(q.vx) > q.vy * 1.6) continue;
        if (segDist(q.px, q.py, q.x, q.y, v.x, v.y) < v.r + handR) { this.slice(ctx, s, me, v, h); break; }
      }
    }
    me.veg = me.veg.filter((v) => !v.cut && (v.dir > 0 ? v.x < L.b + v.r * 1.5 : v.x > L.a - v.r * 1.5));
  },
  slice(ctx, s, me, v, h) {
    v.cut = true;
    if (v.cat) {
      ctx.addScore(s, -10, 0);
      sfx.oops();
      me.pieces.push({ e: "🙀", x: v.x, y: v.y, vx: v.dir * h * 0.6, vy: -h * 1.2, rot: 0, vr: 4, size: v.r * 2, half: 0, t: 0 });
      me.fx.push({ text: "앗! 야옹이는 안 돼요 -10", x: v.x, y: v.y - v.r * 1.5, t: 0, life: 1.3, color: "#ff6b6b" });
      if (ctx.mode === 1) say("앗! 고양이는 썰면 안 돼요!", { force: true });
      return;
    }
    ctx.addScore(s, v.pts, 1);
    sfx.chop();
    for (const side of [-1, 1]) me.pieces.push({ e: v.e, x: v.x, y: v.y, vx: side * h * 0.35, vy: -h * 0.45, rot: 0, vr: side * 3.5, size: v.r * 2, half: side, t: 0 });
    for (let i = 0; i < 10; i++) { const a = rand(0, Math.PI * 2), sp = rand(0.3, 0.9) * h; me.drops.push({ x: v.x, y: v.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - h * 0.3, c: v.juice, r: rand(0.008, 0.016) * h, t: 0 }); }
    me.fx.push({ text: `+${v.pts}`, x: v.x, y: v.y - v.r, t: 0, life: 0.8, color: ctx.style(s).color });
    me.fx.push({ text: "싹둑!", x: v.x + v.r, y: v.y - v.r * 1.8, t: 0, life: 0.5, color: "#fff" });
  },

  updEgg(dt, ctx, s, me, H, h) {
    const spots = this.panSpots(ctx, s);
    const thr = FLIP_V * h;
    me.cueGap -= dt;
    me.okT -= dt;
    me.pans.forEach((pan, i) => {
      const sp = spots[i];
      pan.t += dt;
      if (pan.phase === "cook" && pan.t >= pan.len && (me.cueGap <= 0 || pan.t > pan.len + 1.5)) {
        pan.phase = "cue"; pan.t = 0; me.cueGap = 0.9;
        sfx.warn();
        say(ctx.mode === 1 ? (i === 0 ? "왼쪽 뒤집어!" : "오른쪽 뒤집어!") : "뒤집어!", { force: true });
      } else if (pan.phase === "cue" && pan.t > EGG.late) {
        pan.phase = "burnt"; pan.t = 0; sfx.oops();
        me.fx.push({ text: "앗, 탔어요! 🔥", x: sp.x, y: sp.y - sp.r * 1.6, t: 0, life: 1.2, color: "#ff6b6b" });
      } else if (pan.phase === "flip" && pan.t > 0.7) { pan.phase = "done"; pan.t = 0; }
      else if ((pan.phase === "done" && pan.t > 0.9) || (pan.phase === "burnt" && pan.t > 1.3)) {
        pan.phase = "cook"; pan.t = 0; pan.len = rand(1.6, 3.4) * (1 - Math.min(0.35, this.T / 120)); sfx.sizzle();
      }
    });
    // 위로 휙! → 그쪽(가까운) 프라이팬
    for (const q of H) {
      if (q.vy > -thr || Math.abs(q.vx) > -q.vy * 1.6) continue;
      let best = -1, bd = 1e9;
      spots.forEach((sp, i) => { const d = Math.abs(q.x - sp.x); if (d < bd) { bd = d; best = i; } });
      const sp = spots[best], pan = me.pans[best];
      if (bd > sp.r * 2.6 || q.y < sp.y - h * 0.65 || q.y > sp.y + h * 0.4) continue;
      if (pan.phase === "cue") {
        const t = pan.t;
        const [label, pts] = t < EGG.perfect ? ["완벽해요! ✨", 30] : t < EGG.good ? ["좋아요! 👍", 20] : ["조금 늦었어요", 10];
        pan.phase = "flip"; pan.t = 0; pan.res = label;
        ctx.addScore(s, pts, 1);
        sfx.flip();
        me.fx.push({ text: `+${pts}`, x: sp.x, y: sp.y - sp.r * 1.2, t: 0, life: 0.9, color: ctx.style(s).color });
        me.fx.push({ text: label, x: sp.x, y: sp.y - sp.r * 2.1, t: 0, life: 1.0, color: pts === 30 ? "#ffd23f" : "#fff" });
      } else if (pan.phase === "cook" && me.okT <= 0) {
        me.okT = 1.2;
        me.fx.push({ text: "아직이에요!", x: sp.x, y: sp.y - sp.r * 1.6, t: 0, life: 0.8, color: "#bfe9ff" });
      }
    }
  },

  updFire(dt, ctx, s, me, H, h, handR, prog) {
    const spots = this.potSpots(ctx, s);
    me.pots.forEach((pt, i) => Object.assign(pt, spots[i]));
    me.boilT -= dt;
    const boiling = me.pots.filter((p) => p.phase === "boil").length;
    const maxB = prog < 0.3 ? 1 : prog < 0.65 ? 2 : 3;
    if (me.boilT <= 0 && boiling < maxB) {
      const calm = me.pots.filter((p) => p.phase === "calm" && p.t > 0.6);
      if (calm.length) {
        const pt = pick(calm);
        pt.phase = "boil"; pt.p = 0; pt.t = 0; pt.len = (4.2 - prog * 1.6) * rand(0.9, 1.1);
        if (!this._saidBoil) { this._saidBoil = true; } else if (Math.random() < 0.3 && ctx.mode === 1) say("보글보글!", {});
      }
      me.boilT = (1.7 - prog * 0.8) * (ctx.mode === 2 ? 1.15 : 1) * rand(0.8, 1.2);
    }
    for (const pt of me.pots) {
      pt.t += dt;
      if (pt.phase === "boil") {
        pt.p = Math.min(1, pt.t / pt.len);
        if (pt.p > 0.6 && Math.floor(pt.t * 4) !== Math.floor((pt.t - dt) * 4)) sfx.warn();
        const touch = H.some((q) => Math.hypot(q.x - pt.x, q.y - pt.y) < pt.r * 1.35 + handR);
        if (touch) {
          const pts = pt.p < 0.4 ? 30 : pt.p < 0.75 ? 20 : 10;
          ctx.addScore(s, pts, 1);
          sfx.fireOff();
          pt.phase = "off"; pt.t = 0;
          me.fx.push({ text: `+${pts}`, x: pt.x, y: pt.y - pt.r * 1.4, t: 0, life: 0.9, color: ctx.style(s).color });
          me.fx.push({ text: pts === 30 ? "빨라요! ⚡" : "휴~ 껐다!", x: pt.x, y: pt.y - pt.r * 2.3, t: 0, life: 0.9, color: "#fff" });
        } else if (pt.p >= 1) {
          pt.phase = "over"; pt.t = 0;
          ctx.addScore(s, -10, 0);
          sfx.oops();
          me.fx.push({ text: "넘쳤어요! -10", x: pt.x, y: pt.y - pt.r * 1.8, t: 0, life: 1.2, color: "#ff6b6b" });
        }
      } else if ((pt.phase === "off" && pt.t > 0.8) || (pt.phase === "over" && pt.t > 1.8)) { pt.phase = "calm"; pt.t = 0; pt.p = 0; }
    }
  },

  // ---------- 그리기 ----------
  draw(g, ctx) {
    this.ctx = ctx;
    const { W, H } = ctx;
    this.p.forEach((me, s) => {
      const { h } = this.zone(ctx, s);
      if (this.kind === "chop") this.drawChop(g, ctx, s, me, h);
      else if (this.kind === "egg") this.drawEgg(g, ctx, s, me, h);
      else this.drawFire(g, ctx, s, me, h);
      for (const d of me.drops) { g.globalAlpha = Math.max(0, 1 - d.t / 0.6); g.fillStyle = d.c; g.beginPath(); g.arc(d.x, d.y, d.r, 0, 7); g.fill(); }
      g.globalAlpha = 1;
      for (const q of me.pieces) {
        g.save(); g.globalAlpha = Math.max(0, 1 - q.t); g.translate(q.x, q.y); g.rotate(q.rot);
        g.font = `${Math.round(q.size)}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
        if (q.half) { g.beginPath(); g.rect(q.half < 0 ? -q.size : 0, -q.size, q.size, q.size * 2); g.clip(); g.translate(q.half * q.size * 0.08, 0); }
        g.fillText(q.e, 0, 0);
        g.restore();
      }
      for (const f of me.fx) floatText(g, { ...f, x: Math.max(W * 0.1, Math.min(W * 0.9, f.x)) }, Math.max(20, Math.min(H * 0.045, (ctx.mode === 2 ? W / 2 : W) * 0.06)));
    });
  },

  drawChop(g, ctx, s, me, h) {
    const L = this.lanes(ctx, s);
    g.save();
    // 도마(나무) 컨베이어 줄 3개
    for (const y of L.ys) {
      const bh = h * 0.13;
      g.fillStyle = "rgba(205,150,95,.55)"; rr(g, L.a, y - bh / 2, L.b - L.a, bh, bh * 0.4); g.fill();
      g.strokeStyle = "rgba(120,80,40,.6)"; g.lineWidth = 3; g.stroke();
      g.strokeStyle = "rgba(255,255,255,.25)"; g.setLineDash([h * 0.05, h * 0.05]); g.lineDashOffset = -this.T * h * 0.4;
      g.beginPath(); g.moveTo(L.a + 8, y + bh * 0.35); g.lineTo(L.b - 8, y + bh * 0.35); g.stroke(); g.setLineDash([]);
    }
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const v of me.veg) {
      g.font = `${Math.round(v.r * 2)}px sans-serif`;
      g.save(); g.translate(v.x, v.y); g.rotate(Math.sin(v.ph) * 0.12);
      if (v.cat) { g.fillStyle = "rgba(255,107,107,.35)"; g.beginPath(); g.arc(0, 0, v.r * 1.1, 0, 7); g.fill(); }
      g.fillText(v.e, 0, 0); g.restore();
      if (v.cat) { g.font = `${Math.round(v.r * 0.6)}px Jua, sans-serif`; g.fillStyle = "#fff"; g.fillText("🚫🔪", v.x, v.y - v.r * 1.25); }
    }
    g.restore();
    this.title(g, ctx, s, "🔪 위에서 아래로 휙!");
  },

  stove(g, pts, pad) {
    // 가스레인지 판 (스테인리스)
    const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y), r = pts[0].r;
    const x1 = Math.min(...xs) - r * pad, x2 = Math.max(...xs) + r * pad, y1 = Math.min(...ys) - r * 1.3, y2 = Math.max(...ys) + r * 1.5;
    g.save();
    const gr = g.createLinearGradient(0, y1, 0, y2); gr.addColorStop(0, "rgba(190,200,215,.32)"); gr.addColorStop(1, "rgba(120,130,150,.32)");
    g.fillStyle = gr; rr(g, x1, y1, x2 - x1, y2 - y1, r * 0.4); g.fill();
    g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 3; g.stroke();
    g.restore();
  },

  drawEgg(g, ctx, s, me, h) {
    const spots = this.panSpots(ctx, s);
    this.stove(g, spots, 2.0);
    me.pans.forEach((pan, i) => {
      const sp = spots[i];
      const { x, y, r } = sp;
      g.save();
      // 가스레인지 불꽃
      for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI - Math.PI; g.fillStyle = k % 2 ? "#4cc9f0" : "#3a86ff"; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.7, y + r * 0.95, r * 0.08, r * (0.18 + Math.sin(this.T * 20 + k) * 0.04), 0, 0, 7); g.fill(); }
      // 손잡이 (바깥쪽)
      const sg = i === 0 ? -1 : 1;
      g.fillStyle = "#5a3e2b"; rr(g, x + sg * r * 0.9 - (sg < 0 ? r * 0.9 : 0), y - r * 0.12, r * 0.9, r * 0.24, r * 0.1); g.fill();
      // 프라이팬
      g.fillStyle = "#2b2d42"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.fillStyle = "#4a4e69"; g.beginPath(); g.arc(x, y, r * 0.84, 0, 7); g.fill();
      // 뒤집어! 타이머 링
      if (pan.phase === "cue") {
        const f = Math.min(1, pan.t / EGG.late);
        const col = pan.t < EGG.perfect ? "#7CFC9A" : pan.t < EGG.good ? "#ffd23f" : "#ff6b6b";
        g.lineWidth = Math.max(6, r * 0.12); g.strokeStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.arc(x, y, r * 1.18, 0, 7); g.stroke();
        g.strokeStyle = col; g.beginPath(); g.arc(x, y, r * 1.18, -Math.PI / 2, -Math.PI / 2 + (1 - f) * Math.PI * 2); g.stroke();
      }
      // 계란
      let lift = 0, sy = 1, cooked = pan.phase === "done" || pan.phase === "flip";
      if (pan.phase === "flip") { const k = Math.min(1, pan.t / 0.7); lift = Math.sin(k * Math.PI) * r * 1.6; sy = Math.cos(k * Math.PI * 2); cooked = k > 0.5; }
      const shake = pan.phase === "cue" ? Math.sin(this.T * 30) * r * 0.03 : 0;
      g.translate(x + shake, y - lift); g.scale(1, Math.abs(sy) < 0.08 ? 0.08 : Math.abs(sy));
      const burnt = pan.phase === "burnt";
      g.fillStyle = burnt ? "#3d2b1f" : cooked ? "#fff3d6" : "#ffffff";
      g.beginPath(); g.ellipse(0, 0, r * 0.62, r * 0.52, 0.2, 0, 7); g.fill();
      if (!burnt) {
        g.fillStyle = cooked ? "#f4a261" : "#ffbe0b"; g.beginPath(); g.arc(r * 0.05, -r * 0.03, r * 0.22, 0, 7); g.fill();
        if (pan.phase === "cue" || cooked) { g.fillStyle = "#3b2a4a"; for (const ex of [-0.07, 0.15]) { g.beginPath(); g.arc(r * ex, -r * 0.07, r * 0.03, 0, 7); g.fill(); } g.strokeStyle = "#3b2a4a"; g.lineWidth = 2; g.beginPath(); g.arc(r * 0.05, r * 0.0, r * 0.07, 0.2, Math.PI - 0.2); g.stroke(); }
      } else { g.font = `${Math.round(r * 0.6)}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("💨", 0, -r * 0.2); }
      g.restore();
      if (pan.phase === "cue") {
        const blink = Math.sin(this.T * 12) > -0.3;
        if (blink) bubble(g, x, y - r * 1.65, `뒤집어! ${i === 0 ? "⬅️" : "➡️"}`, "#ffd23f", ctx.H);
        // 아래→위 화살표
        g.save(); g.font = `${Math.round(r * 0.7)}px sans-serif`; g.textAlign = "center"; g.globalAlpha = 0.85;
        g.fillText("⬆️", x + sg * r * 1.55, y + Math.sin(this.T * 8) * r * 0.15); g.restore();
      }
    });
    this.title(g, ctx, s, "🍳 뒤집어! 하면 아래에서 위로 휙!");
  },

  drawFire(g, ctx, s, me, h) {
    if (me.pots.length) this.stove(g, me.pots, 1.8);
    for (const pt of me.pots) {
      const { x, y, r } = pt;
      const boil = pt.phase === "boil", over = pt.phase === "over", off = pt.phase === "off";
      const sh = boil ? Math.sin(this.T * (20 + pt.p * 30)) * r * 0.06 * pt.p : 0;
      g.save();
      // 화구
      g.fillStyle = "rgba(30,30,40,.8)"; g.beginPath(); g.ellipse(x, y + r * 0.95, r * 1.15, r * 0.32, 0, 0, 7); g.fill();
      // 불꽃 (꺼지면 없음)
      if (!off) {
        const big = boil ? 1 + pt.p * 0.8 : over ? 1.6 : 0.6;
        for (let k = 0; k < 6; k++) {
          const fx = x + (k - 2.5) * r * 0.32, fh = r * 0.32 * big * (0.8 + Math.sin(this.T * 18 + k * 1.7) * 0.2);
          g.fillStyle = boil || over ? "#ff7b00" : "#4cc9f0";
          g.beginPath(); g.moveTo(fx - r * 0.11, y + r * 0.92); g.quadraticCurveTo(fx, y + r * 0.92 - fh * 1.6, fx + r * 0.11, y + r * 0.92); g.fill();
        }
      }
      // 냄비
      g.translate(sh, 0);
      g.fillStyle = "#d62828"; rr(g, x - r, y - r * 0.55, r * 2, r * 1.35, r * 0.25); g.fill();
      g.fillStyle = "#9d0208"; rr(g, x - r * 1.25, y - r * 0.4, r * 0.3, r * 0.18, r * 0.08); g.fill(); rr(g, x + r * 0.95, y - r * 0.4, r * 0.3, r * 0.18, r * 0.08); g.fill();
      g.fillStyle = "#fff"; g.globalAlpha = 0.25; rr(g, x - r * 0.8, y - r * 0.4, r * 0.25, r * 0.9, r * 0.1); g.fill(); g.globalAlpha = 1;
      // 뚜껑 (끓으면 덜컹)
      const lid = boil ? Math.abs(Math.sin(this.T * (8 + pt.p * 16))) * r * 0.18 * pt.p : 0;
      g.fillStyle = "#adb5bd"; g.beginPath(); g.ellipse(x, y - r * 0.6 - lid, r * 1.02, r * 0.2, 0, 0, 7); g.fill();
      g.fillStyle = "#495057"; g.beginPath(); g.arc(x, y - r * 0.8 - lid, r * 0.12, 0, 7); g.fill();
      // 거품 / 넘침
      if (boil || over) {
        const n = over ? 8 : Math.round(2 + pt.p * 6);
        g.fillStyle = "rgba(255,255,255,.9)";
        for (let k = 0; k < n; k++) {
          const ph = (this.T * (1 + pt.p) + k * 0.37) % 1;
          g.globalAlpha = 1 - ph;
          g.beginPath(); g.arc(x + Math.sin(k * 2.3 + this.T * 3) * r * 0.7, y - r * 0.8 - ph * r * (1 + pt.p), r * (0.08 + 0.06 * ((k * 7) % 3) / 2), 0, 7); g.fill();
        }
        g.globalAlpha = 1;
        if (over || pt.p > 0.8) {
          const k = over ? 1 : (pt.p - 0.8) / 0.2;
          g.fillStyle = "#fffbe6";
          for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(x + sx * r * 0.85, y - r * 0.2 + k * r * 0.5, r * 0.2, r * 0.45 * k + r * 0.1, 0, 0, 7); g.fill(); }
          g.beginPath(); g.ellipse(x, y - r * 0.7, r * 1.05, r * 0.28, 0, 0, 7); g.fill();
        }
      }
      if (off) { g.font = `${Math.round(r * 0.7)}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.globalAlpha = 1 - pt.t / 0.8; g.fillText("💨", x, y - r * 1.3 - pt.t * r); }
      g.restore();
      if (boil && pt.p > 0.55) {
        g.save(); g.fillStyle = "#ff3b3b"; g.beginPath(); g.arc(x + r * 0.95, y - r * 1.05, r * 0.32, 0, 7); g.fill();
        g.fillStyle = "#fff"; g.font = `${Math.round(r * 0.45)}px Jua, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("!", x + r * 0.95, y - r * 1.03); g.restore();
      }
    }
    this.title(g, ctx, s, "🔥 넘치기 전에 냄비를 콕!");
  },

  title(g, ctx, s, text) {
    const { W, H } = ctx;
    const z = this.zone(ctx, s);
    if (ctx.mode === 2 && s === 1) return; // 둘이 할 땐 한 번만
    g.save();
    g.font = `${Math.round(Math.max(16, Math.min(H * 0.042, W * 0.045)))}px Jua, sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 6; g.strokeStyle = "rgba(0,0,0,.5)";
    const y = H - Math.max(22, H * 0.05);
    g.strokeText(text, W / 2, y); g.fillStyle = "#fff"; g.fillText(text, W / 2, y);
    g.restore();
  },
};

export default game;
