// 🎨 몸으로 그림 그리기: 손이 붓이에요!
// 1라운드 점 잇기(번호 순서대로 손으로 콕), 2라운드 색칠하기(모양 안을 손으로 쓱쓱), 3라운드 자유 그리기(두 손 무지개 붓).
// 마지막에 내 그림을 보여 주고 저장할 수 있어요.
import { sfx, say } from "../audio.js";
import { rr, floatText } from "../draw.js";

const RAINBOW = ["#ff595e", "#ff924c", "#ffca3a", "#8ac926", "#1982c4", "#6a4c93", "#ff6fb5"];
// 점 잇기 모양 (u,v: -1..1, 순서대로 이어요. 마지막 점은 처음 점으로 돌아와요)
const star = [0, 2, 4, 1, 3].map((i) => { const a = -Math.PI / 2 + i * (Math.PI * 2 / 5); return [Math.cos(a) * 0.95, Math.sin(a) * 0.95 + 0.08]; });
const DOTS = [
  { name: "세모", emoji: "🔺", pts: [[0, -0.85], [0.85, 0.75], [-0.85, 0.75]] },
  { name: "네모", emoji: "🟦", pts: [[-0.75, -0.7], [0.75, -0.7], [0.75, 0.75], [-0.75, 0.75]] },
  { name: "집", emoji: "🏠", pts: [[-0.7, 0.8], [-0.7, -0.1], [0, -0.9], [0.7, -0.1], [0.7, 0.8]] },
  { name: "별", emoji: "⭐", pts: star },
  { name: "하트", emoji: "❤️", pts: [[0, 0.85], [-0.9, -0.05], [-0.5, -0.8], [0, -0.35], [0.5, -0.8], [0.9, -0.05]] },
];
// 색칠하기 모양 (다각형)
const heartPoly = Array.from({ length: 40 }, (_, i) => { const t = (i / 40) * Math.PI * 2; return [16 * Math.sin(t) ** 3 / 17, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 - 0.05]; });
const circlePoly = Array.from({ length: 36 }, (_, i) => { const t = (i / 36) * Math.PI * 2; return [Math.cos(t) * 0.85, Math.sin(t) * 0.85]; });
const fishPoly = [[-0.95, 0], [-0.55, -0.55], [0.1, -0.6], [0.5, -0.25], [0.95, -0.7], [0.85, 0], [0.95, 0.7], [0.5, 0.25], [0.1, 0.6], [-0.55, 0.55]];
const PAINT = [
  { name: "하트", emoji: "❤️", poly: heartPoly },
  { name: "해님", emoji: "☀️", poly: circlePoly },
  { name: "물고기", emoji: "🐟", poly: fishPoly },
];
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const GRID = 12;

const game = {
  id: "paint",
  title: "몸으로 그림 그리기",
  rounds: [
    { name: "점 잇기", sec: 45, kind: "dots" },
    { name: "색칠하기", sec: 45, kind: "paint" },
    { name: "자유 그리기", sec: 35, kind: "free" },
  ],
  stat: (n, r) => (r === 0 ? `⭐ 점 ${n}개 이었어요` : r === 1 ? `🎨 ${n}칸 칠했어요` : `🌈 멋진 그림!`),
  praise: (t) => (t >= 600 ? "꼬마 화가! 🏆" : t >= 300 ? "정말 예뻐요! 🌟" : "잘했어요! 💪"),

  // 손이 닿는 그림판: 가이드(몸) 둘레, 가슴 높이 중심
  box(ctx, s) {
    const { W, H, mode } = ctx;
    const g = ctx.guides[mode === 2 ? s : 0];
    const half = mode === 2 ? W / 2 : W;
    const x0 = mode === 2 ? s * half : 0;
    const rx = Math.min(g.h * 0.42, half * 0.42);
    const ry = Math.min(g.h * 0.32, rx * 1.0);
    const cy = Math.max(H * 0.12 + ry, g.top + g.h * 0.28);
    return { cx: Math.max(x0 + rx + 8, Math.min(x0 + half - rx - 8, g.cx)), cy, rx, ry };
  },

  startRound(ctx) {
    const n = ctx.mode === 2 ? 2 : 1;
    const kind = ctx.cfg.kind;
    this.kind = kind;
    if (ctx.round === 0) this.art = null;
    this.p = [];
    for (let s = 0; s < n; s++) {
      const me = { fx: [], shape: 0, next: 0, done: 0, doneT: 0, cells: null, strokes: [], cur: [null, null], ink: 0, inkPts: 0 };
      this.p.push(me);
      if (kind === "paint") this._makeCells(me);
    }
    say(kind === "dots" ? "손으로 번호 순서대로 콕콕! 점을 이어요." : kind === "paint" ? "손으로 쓱쓱! 모양 안을 색칠해요." : "두 손이 무지개 붓이에요! 마음껏 그려요!", { force: true });
  },
  leavePlay() {
    if (this.kind === "free" && this.ctx) this.art = this._snapshot(this.ctx);
  },

  _makeCells(me) {
    const sh = PAINT[me.shape % PAINT.length];
    me.cells = [];
    for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) {
      const u = -1 + (i + 0.5) * (2 / GRID), v = -1 + (j + 0.5) * (2 / GRID);
      if (inPoly(u, v, sh.poly)) me.cells.push({ u, v, on: false, c: RAINBOW[(i + j) % RAINBOW.length] });
    }
  },

  update(dt, ctx) {
    this.ctx = ctx;
    const hands = ctx.players.allHands();
    const handR = Math.max(16, ctx.U * 0.05);
    this.p.forEach((me, s) => {
      const B = this.box(ctx, s);
      const mine = hands.filter((h) => h.slot === s);
      const toU = (h) => ({ u: (h.x - B.cx) / B.rx, v: (h.y - B.cy) / B.ry });
      if (me.doneT > 0) { me.doneT -= dt; if (me.doneT <= 0) this._nextShape(me, ctx); }
      else if (this.kind === "dots") {
        const sh = DOTS[me.shape % DOTS.length];
        const total = sh.pts.length + 1; // 마지막: 처음 점으로 돌아오기
        const k = me.next % sh.pts.length;
        const [u, v] = sh.pts[k];
        const dx = B.cx + u * B.rx, dy = B.cy + v * B.ry;
        const rr2 = (Math.max(20, B.rx * 0.13) + handR) ** 2;
        if (mine.some((h) => (h.x - dx) ** 2 + (h.y - dy) ** 2 < rr2)) {
          me.next++;
          ctx.addScore(s, 10, 1);
          sfx.count(me.next);
          me.fx.push({ text: "+10", x: dx, y: dy - 20, t: 0, life: 0.8, color: ctx.style(s).color });
          if (me.next >= total) {
            ctx.addScore(s, 50, 0);
            me.done++; me.doneT = 1.4;
            sfx.gold();
            me.fx.push({ text: `${sh.emoji} ${sh.name} 완성! +50`, x: B.cx, y: B.cy, t: 0, life: 1.4, color: "#ffd23f" });
            if (ctx.mode === 1) say(`${sh.name} 완성!`, { force: true });
          }
        }
      } else if (this.kind === "paint") {
        const br = (Math.max(18, B.rx * 0.16) + handR * 0.5);
        let got = 0;
        for (const h of mine) {
          for (const c of me.cells) {
            if (c.on) continue;
            const cx = B.cx + c.u * B.rx, cy = B.cy + c.v * B.ry;
            if ((h.x - cx) ** 2 + (h.y - cy) ** 2 < br * br) { c.on = true; got++; }
          }
        }
        if (got) {
          ctx.addScore(s, got * 2, got);
          if (Math.random() < 0.5) sfx.tick();
        }
        const on = me.cells.filter((c) => c.on).length;
        me.pct = on / me.cells.length;
        if (me.pct >= 0.9) {
          const sh = PAINT[me.shape % PAINT.length];
          for (const c of me.cells) c.on = true;
          ctx.addScore(s, 50, 0);
          me.done++; me.doneT = 1.4;
          sfx.gold();
          me.fx.push({ text: `${sh.emoji} ${sh.name} 다 칠했어요! +50`, x: B.cx, y: B.cy, t: 0, life: 1.4, color: "#ffd23f" });
          if (ctx.mode === 1) say(`${sh.name} 다 칠했어요!`, { force: true });
        }
      } else {
        // 자유 그리기: 손마다 선. 손이 갑자기 멀리 튀면 새 선
        const pl = ctx.players.list[s];
        const hs = (pl.present ? pl.hands : []).concat(pl.ptrHands || []);
        for (let k = 0; k < 2; k++) {
          const h = hs[k];
          if (!h) { me.cur[k] = null; continue; }
          let st = me.cur[k];
          const last = st && st.pts[st.pts.length - 1];
          const d = last ? Math.hypot(h.x - last.x, h.y - last.y) : 0;
          if (!st || d > B.rx * 0.6) {
            st = me.cur[k] = { c0: (me.strokes.length * 2 + k) % RAINBOW.length, pts: [{ x: h.x, y: h.y }] };
            me.strokes.push(st);
          } else if (d > 3) {
            st.pts.push({ x: h.x, y: h.y });
            me.ink += d;
            // 그린 길이만큼 점수 (몸 높이의 1/10마다 1점, 한 라운드 최대 200점)
            const unit = Math.max(20, B.rx * 0.25);
            while (me.ink >= unit && me.inkPts < 200) { me.ink -= unit; me.inkPts++; ctx.addScore(s, 1, 0); }
          }
        }
      }
      for (const f of me.fx) f.t += dt;
      me.fx = me.fx.filter((f) => f.t < f.life);
    });
  },

  _dots(me) { return DOTS[me.shape % DOTS.length].pts; },
  _nextShape(me, ctx) {
    me.shape++; me.next = 0;
    if (this.kind === "paint") this._makeCells(me);
  },

  draw(g, ctx) {
    this.ctx = ctx;
    this.p.forEach((me, s) => {
      const B = this.box(ctx, s);
      const st = ctx.style(s);
      const X = (u) => B.cx + u * B.rx, Y = (v) => B.cy + v * B.ry;
      g.save();
      // 그림판 바탕
      g.fillStyle = "rgba(255,255,255,.13)";
      rr(g, B.cx - B.rx * 1.15, B.cy - B.ry * 1.2, B.rx * 2.3, B.ry * 2.4, 24); g.fill();
      if (this.kind === "dots") {
        const sh = DOTS[me.shape % DOTS.length];
        const n = sh.pts.length;
        const P = sh.pts.map(([u, v]) => [X(u), Y(v)]);
        const r = Math.max(20, B.rx * 0.13);
        // 이어진 선
        g.lineCap = "round"; g.lineJoin = "round";
        if (me.doneT > 0) {
          g.fillStyle = st.color + "88";
          g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
        }
        g.strokeStyle = st.color; g.lineWidth = Math.max(8, r * 0.45);
        g.beginPath();
        for (let i = 0; i < Math.min(me.next, n + 1); i++) { const [x, y] = P[i % n]; i ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.stroke();
        // 다음 점까지 점선
        if (me.next > 0 && me.next <= n && me.doneT <= 0) {
          const [ax, ay] = P[(me.next - 1) % n], [bx, by] = P[me.next % n];
          g.setLineDash([10, 12]); g.lineWidth = 4; g.strokeStyle = "rgba(255,255,255,.6)";
          g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.setLineDash([]);
        }
        // 점들
        P.forEach(([x, y], i) => {
          const isNext = me.doneT <= 0 && (me.next % n) === i && me.next <= n;
          const doneDot = i < me.next;
          const rad = r * (isNext ? 1 + Math.sin(ctx.t * 8) * 0.12 : 0.8);
          g.fillStyle = isNext ? "#ffd23f" : doneDot ? st.color : "rgba(255,255,255,.85)";
          g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
          if (isNext) { g.strokeStyle = "#fff"; g.lineWidth = 4; g.stroke(); }
          g.fillStyle = "#2b2240"; g.font = `${Math.round(rad * 1.1)}px Jua, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
          g.fillText(String(i + 1), x, y + 1);
        });
        this._label(g, ctx, B, `${sh.emoji} ${sh.name} 잇기`);
      } else if (this.kind === "paint") {
        const sh = PAINT[me.shape % PAINT.length];
        const cw = (2 / GRID) * B.rx, ch = (2 / GRID) * B.ry;
        for (const c of me.cells) {
          if (!c.on) continue;
          g.fillStyle = c.c;
          g.fillRect(X(c.u) - cw / 2 - 0.5, Y(c.v) - ch / 2 - 0.5, cw + 1, ch + 1);
        }
        g.strokeStyle = "#fff"; g.lineWidth = 5; g.setLineDash([12, 8]);
        g.beginPath(); sh.poly.forEach(([u, v], i) => (i ? g.lineTo(X(u), Y(v)) : g.moveTo(X(u), Y(v)))); g.closePath(); g.stroke();
        g.setLineDash([]);
        this._label(g, ctx, B, `${sh.emoji} ${sh.name} ${Math.round((me.pct || 0) * 100)}%`);
      } else {
        this._strokes(g, me, Math.max(10, B.rx * 0.08));
        this._label(g, ctx, B, "🌈 마음껏 그려요!");
      }
      g.restore();
      for (const f of me.fx) floatText(g, f, Math.max(22, ctx.H * 0.045));
    });
  },

  _strokes(g, me, w) {
    g.save(); g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = w;
    for (const st of me.strokes) {
      for (let i = 1; i < st.pts.length; i++) {
        g.strokeStyle = RAINBOW[(st.c0 + Math.floor(i / 6)) % RAINBOW.length];
        g.beginPath(); g.moveTo(st.pts[i - 1].x, st.pts[i - 1].y); g.lineTo(st.pts[i].x, st.pts[i].y); g.stroke();
      }
      if (st.pts.length === 1) { g.fillStyle = RAINBOW[st.c0]; g.beginPath(); g.arc(st.pts[0].x, st.pts[0].y, w / 2, 0, 7); g.fill(); }
    }
    g.restore();
  },

  _label(g, ctx, B, text) {
    g.save();
    g.font = `${Math.round(Math.max(18, Math.min(ctx.H * 0.05, B.rx * 0.2)))}px Jua, sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 6; g.strokeStyle = "rgba(0,0,0,.45)";
    const y = B.cy + B.ry * 1.2 + Math.max(16, ctx.H * 0.035);
    g.strokeText(text, B.cx, y); g.fillStyle = "#fff"; g.fillText(text, B.cx, y);
    g.restore();
  },

  // 자유 그림을 흰 종이에 그려서 저장용 이미지로
  _snapshot(ctx) {
    try {
      const pts = this.p.flatMap((me) => me.strokes.flatMap((st) => st.pts));
      if (!pts.length) return null;
      const w0 = Math.max(10, this.box(ctx, 0).rx * 0.08);
      // 그린 부분만 잘라서 (여백 조금)
      const pad = w0 * 3;
      let x1 = Math.min(...pts.map((q) => q.x)) - pad, x2 = Math.max(...pts.map((q) => q.x)) + pad;
      let y1 = Math.min(...pts.map((q) => q.y)) - pad, y2 = Math.max(...pts.map((q) => q.y)) + pad * 1.6;
      const bw = Math.max(x2 - x1, (y2 - y1) * 1.2), bh = Math.max(y2 - y1, bw / 1.8);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      x1 = mx - bw / 2; y1 = my - bh / 2;
      const c = document.createElement("canvas");
      const sc = Math.min(2, 720 / bw);
      c.width = Math.round(bw * sc); c.height = Math.round(bh * sc);
      const g = c.getContext("2d");
      g.fillStyle = "#fffdf5"; g.fillRect(0, 0, c.width, c.height);
      g.setTransform(sc, 0, 0, sc, -x1 * sc, -y1 * sc);
      this.p.forEach((me, s) => this._strokes(g, me, Math.max(10, this.box(ctx, s).rx * 0.08)));
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.font = `${Math.round(c.height * 0.06)}px Jua, sans-serif`; g.fillStyle = "#8a7aa8"; g.textAlign = "right";
      g.fillText(`우리집체육관 · ${new Date().toLocaleDateString("ko-KR")}`, c.width - 12, c.height - 12);
      return c.toDataURL("image/png");
    } catch (e) { return null; }
  },

  finalExtra() {
    if (!this.art) return "";
    return `<div class="art"><img src="${this.art}" alt="내 그림"><a class="pbtn" download="우리집체육관-그림.png" href="${this.art}">📷 그림 저장</a></div>`;
  },
};

export default game;
