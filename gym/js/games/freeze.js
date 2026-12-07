// 🧊 얼음땡(멈춰!): 음악이 나오면 신나게 춤! 음악이 멈추고 "멈춰!" 하면 얼음처럼 가만히.
// 춤추는 동안 움직인 만큼 점수, 얼음을 끝까지 지키면 큰 점수. 마지막 라운드는 "만세 얼음"도 나와요.
import { sfx, say, music } from "../audio.js";
import { rr, bubble, floatText } from "../draw.js";
import { BodyState } from "../motion.js";
import { drawSkeleton } from "../fakepose.js";

const rand = (a, b) => a + Math.random() * (b - a);
export const DANCE_THR = 0.45; // 이만큼 움직이면 '춤추는 중'
export const GRACE = 0.6;      // "멈춰!" 하고 멈출 때까지 봐주는 시간(초)

const game = {
  id: "freeze",
  title: "얼음땡",
  hideHands: true,
  rounds: [
    { name: "천천히 얼음", sec: 40, bpm: 108, dance: [5, 8], freeze: 3, thr: 0.42, move: 0.45, pts: 30, manse: 0 },
    { name: "빨리 얼음", sec: 40, bpm: 124, dance: [4, 6.5], freeze: 3.5, thr: 0.36, move: 0.4, pts: 40, manse: 0 },
    { name: "만세 얼음", sec: 40, bpm: 140, dance: [3, 5.5], freeze: 4, thr: 0.32, move: 0.35, pts: 50, manse: 0.5 },
  ],
  stat: (n) => `🧊 얼음 ${n}번 성공`,
  praise: (t) => (t >= 450 ? "얼음땡 대장! 🏆" : t >= 250 ? "멈추기 최고! 🌟" : "잘했어요! 💪"),

  startRound(ctx) {
    const n = ctx.mode === 2 ? 2 : 1;
    this.p = [];
    for (let s = 0; s < n; s++) this.p.push({ body: new BodyState(), acc: 0, danceT: 0, moved: 0, fail: false, res: null, resT: 0, fx: [] });
    this.phase = "dance";
    this.phaseT = 0;
    this.phaseLen = rand(...ctx.cfg.dance);
    this.manseFreeze = false;
    this.freezes = 0;
    music.start(ctx.cfg.bpm);
    say("음악이 나오면 춤춰요! 멈춰! 하면 얼음!", { force: true });
  },
  leavePlay() { music.stop(); },

  _startFreeze(ctx) {
    this.phase = "freeze"; this.phaseT = 0; this.phaseLen = ctx.cfg.freeze;
    this.manseFreeze = Math.random() < ctx.cfg.manse;
    this.freezes++;
    music.stop();
    sfx.whistle();
    for (const me of this.p) { me.moved = 0; me.fail = false; me.res = null; }
    say(this.manseFreeze ? "만세 하고 멈춰!" : "멈춰!", { force: true });
  },
  _endFreeze(ctx) {
    const cfg = ctx.cfg;
    this.p.forEach((me, s) => {
      const pl = ctx.players.list[s];
      if (me.fail) return;
      if (!pl.present) { me.res = { ok: false, text: "어디 갔어요? 👀" }; me.resT = 0; return; }
      let pts = cfg.pts, text = "얼음 성공! 🧊";
      if (this.manseFreeze) { if (me.body.armsUp) { pts += 20; text = "만세 얼음! 🙌"; } else text = "얼음 성공! (만세는 다음에)"; }
      ctx.addScore(s, pts, 1);
      me.res = { ok: true, text, pts }; me.resT = 0;
      me.fx.push({ text: `+${pts}`, t: 0, life: 1.1, color: ctx.style(s).color });
    });
    if (this.p.some((m) => m.res && m.res.ok)) sfx.gold();
    this.phase = "dance"; this.phaseT = 0;
    this.phaseLen = rand(...cfg.dance);
    if (ctx.timeLeft > 2) { music.start(cfg.bpm); say("땡! 춤춰요!", { force: true }); }
  },

  update(dt, ctx) {
    const cfg = ctx.cfg;
    this.phaseT += dt;
    const P = ctx.players.list;
    this.p.forEach((me, s) => {
      const pl = P[s];
      if (pl.present && pl.pts) me.body.update(pl.pts, dt); else me.body.prev = null;
      const e = pl.present ? me.body.energy : 0;
      me.e = e;
      if (this.phase === "dance") {
        if (e > DANCE_THR) {
          me.danceT += dt;
          me.acc += dt * 5; // 춤추면 1초에 5점
          if (me.acc >= 5) { ctx.addScore(s, 5, 0); me.acc -= 5; me.fx.push({ text: "+5", t: 0, life: 0.8, color: ctx.style(s).color }); }
        }
      } else if (this.phase === "freeze" && !me.fail && this.phaseT > GRACE) {
        if (e > cfg.thr) me.moved += dt; else me.moved = Math.max(0, me.moved - dt * 0.5);
        if (me.moved > cfg.move) { me.fail = true; me.res = { ok: false, text: "움직였어요! 😆" }; me.resT = 0; sfx.bonk(); }
      }
      if (me.res) me.resT += dt;
      for (const f of me.fx) f.t += dt;
      me.fx = me.fx.filter((f) => f.t < f.life);
    });
    if (this.phase === "dance") {
      // 마지막 얼음은 라운드 안에 끝나게
      if (this.phaseT >= this.phaseLen || ctx.timeLeft < cfg.freeze + 0.6) { if (ctx.timeLeft > cfg.freeze + 0.2) this._startFreeze(ctx); }
    } else if (this.phase === "freeze" && this.phaseT >= this.phaseLen) this._endFreeze(ctx);
  },

  draw(g, ctx) {
    const { W, H } = ctx;
    if (ctx.paused) music.stop(); else if (this.phase === "dance" && !music.on && ctx.timeLeft > 2) music.start(ctx.cfg.bpm);
    const frz = this.phase === "freeze";
    // 배경 효과
    g.save();
    if (frz) {
      g.fillStyle = "rgba(120,200,255,.22)"; g.fillRect(0, 0, W, H);
      g.font = `${Math.round(H * 0.06)}px sans-serif`; g.textAlign = "center"; g.globalAlpha = 0.6;
      for (let i = 0; i < 10; i++) g.fillText("❄️", ((i * 0.137 + 0.05) % 1) * W, ((i * 0.31 + ctx.t * 0.05) % 1) * H);
    } else {
      g.font = `${Math.round(H * 0.06)}px sans-serif`; g.textAlign = "center"; g.globalAlpha = 0.5;
      for (let i = 0; i < 8; i++) g.fillText(i % 2 ? "🎵" : "🎶", ((i * 0.173 + 0.07) % 1) * W, H - ((i * 0.29 + ctx.t * 0.12) % 1) * H);
    }
    g.restore();
    // 큰 글자
    const big = frz ? (this.manseFreeze ? "🙌 만세 하고 멈춰!" : "🧊 멈춰!") : "🕺 춤춰요!";
    const portrait = H > W;
    g.save();
    g.font = `${Math.round(Math.min(H * 0.1, W * 0.08))}px Jua, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    g.lineWidth = 8; g.strokeStyle = "rgba(0,0,0,.45)";
    const side = ctx.mode === 1 && !portrait; // 혼자 + 가로: 몸을 가리지 않게 왼쪽에
    const bx = side ? W * 0.19 : W / 2;
    const by = portrait ? H * 0.12 : side ? H * 0.32 : H * 0.17;
    if (side) g.font = `${Math.round(Math.min(H * 0.09, W * 0.05))}px Jua, sans-serif`;
    g.strokeText(big, bx, by); g.fillStyle = frz ? "#bfe9ff" : "#ffe066"; g.fillText(big, bx, by);
    if (frz) {
      const left = Math.max(0, this.phaseLen - this.phaseT);
      g.font = `${Math.round(Math.min(H * 0.06, W * 0.05))}px Jua, sans-serif`;
      g.strokeText(`${Math.ceil(left)}`, bx, by + H * 0.09); g.fillStyle = "#fff"; g.fillText(`${Math.ceil(left)}`, bx, by + H * 0.09);
    }
    g.restore();
    // 사람마다: 뼈대, 움직임 막대, 결과
    this.p.forEach((me, s) => {
      const pl = ctx.players.list[s];
      const st = ctx.style(s);
      const gd = ctx.guides[ctx.mode === 2 ? s : 0];
      if (pl.present && pl.pts) {
        drawSkeleton(g, pl.pts, frz ? (me.fail ? "#ff6b6b" : "#9be7ff") : st.color, Math.max(6, gd.h * 0.025));
      }
      // 얼음 상자
      if (frz && !me.fail && pl.present && pl.pts) {
        const xs = pl.pts.filter((q) => q.v > 0.4).map((q) => q.x), ys = pl.pts.filter((q) => q.v > 0.4).map((q) => q.y);
        if (xs.length) {
          const pad = gd.h * 0.05;
          g.save(); g.fillStyle = "rgba(170,230,255,.22)"; g.strokeStyle = "rgba(220,245,255,.9)"; g.lineWidth = 4;
          rr(g, Math.min(...xs) - pad, Math.min(...ys) - pad * 1.5, Math.max(...xs) - Math.min(...xs) + pad * 2, Math.max(...ys) - Math.min(...ys) + pad * 2.5, 18);
          g.fill(); g.stroke(); g.restore();
        }
      }
      // 움직임 막대 (가이드 옆)
      const bh = gd.h * 0.6, bw = Math.max(14, gd.h * 0.045);
      const bx = ctx.mode === 2 ? (s === 0 ? 10 : W - 10 - bw) : Math.min(W - bw - 10, gd.cx + gd.h * 0.42);
      const byy = gd.top + gd.h * 0.2;
      const lvl = Math.min(1, (me.e || 0) / 1.2);
      g.save();
      g.fillStyle = "rgba(0,0,0,.35)"; rr(g, bx, byy, bw, bh, bw / 2); g.fill();
      g.fillStyle = frz ? (me.e > ctx.cfg.thr ? "#ff6b6b" : "#9be7ff") : (me.e > DANCE_THR ? "#7CFC9A" : "#ffe066");
      rr(g, bx, byy + bh * (1 - lvl), bw, bh * lvl, bw / 2); g.fill();
      // 기준선
      const thr = frz ? ctx.cfg.thr : DANCE_THR;
      g.fillStyle = "#fff"; g.fillRect(bx - 4, byy + bh * (1 - thr / 1.2) - 1.5, bw + 8, 3);
      g.font = `${Math.round(bw * 1.3)}px sans-serif`; g.textAlign = "center";
      g.fillText(frz ? "🧊" : "🕺", bx + bw / 2, byy - bw * 0.6);
      g.restore();
      const headY = pl.present && pl.pts ? pl.pts[0].y - gd.h * 0.13 : gd.top;
      const hx = pl.present && pl.pts ? pl.pts[0].x : gd.cx;
      if (me.res && me.resT < 2.2) bubble(g, hx, Math.max(H * 0.25, headY), me.res.text, me.res.ok ? "#4cc9f0" : "#ff6b6b", H);
      for (const f of me.fx) floatText(g, { ...f, x: hx + gd.h * 0.2, y: Math.max(H * 0.3, headY + gd.h * 0.1) }, Math.max(22, H * 0.045));
    });
  },
};

export default game;
