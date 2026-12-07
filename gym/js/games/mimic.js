// 🧍 나처럼 해봐라: 포즈 카드의 인형처럼 몸을 만들어요. 관절 방향·각도를 비교해 닮은 정도(%)와 별로 점수.
// 둘이: "같이 따라하기"(둘 다 같은 포즈) / "대장 따라하기"(한 명이 포즈 → 다른 한 명이 따라하기, 번갈아).
import { sfx, say } from "../audio.js";
import { rr, bubble } from "../draw.js";
import { makePose, similarity, specFromPose, drawFigure, drawSkeleton, legsActive } from "../fakepose.js";
import { PLAYER_STYLE } from "../pose.js";

// 각도: 0 아래, +90 화면 오른쪽, -90 화면 왼쪽, ±180 위 (거울 화면 기준)
export const POSES = {
  easy: [
    { name: "만세!", sl: [-160, -170], sr: [160, 170] },
    { name: "비행기", sl: [-90, -90], sr: [90, 90] },
    { name: "한 팔 번쩍", sl: [0, 0], sr: [170, 175] },
    { name: "반대 팔 번쩍", sl: [-170, -175], sr: [0, 0] },
    { name: "허리에 손", sl: [-35, 65], sr: [35, -65] },
  ],
  mid: [
    { name: "튼튼 근육맨", sl: [-95, -175], sr: [95, 175] },
    { name: "별 모양", sl: [-130, -130], sr: [130, 130], ll: [-25, -25], lr: [25, 25] },
    { name: "로봇", sl: [-90, 0], sr: [90, 180] },
    { name: "기마 자세", sl: [-35, 65], sr: [35, -65], ll: [-40, -5], lr: [40, 5] },
    { name: "한 팔은 위, 한 팔은 옆", sl: [-90, -90], sr: [165, 170] },
  ],
  hard: [
    { name: "플라밍고", sl: [-90, -90], sr: [90, 90], ll: [-6, -3], lr: [50, 50] },
    { name: "머리 위에 하트", sl: [-150, 120], sr: [150, -120] },
    { name: "번개", sl: [-130, -130], sr: [50, 50], ll: [-30, -30], lr: [6, 3] },
    { name: "피겨 스케이터", sl: [-120, -160], sr: [60, 40], lr: [6, 3], ll: [-45, -45] },
    { name: "슈퍼맨", sl: [-160, -165], sr: [35, -65], ll: [-20, -20], lr: [20, 20] },
  ],
};

const rand = (a, b) => a + Math.random() * (b - a);
function pick(list, n) {
  const a = list.slice().sort(() => Math.random() - 0.5);
  return a.slice(0, n);
}

const SHOW = 1.3, JUDGE = 1.6, LEAD = 3.5;

const game = {
  id: "mimic",
  title: "나처럼 해봐라",
  unit: "점",
  variants2: [
    { id: "same", label: "같이 따라하기", emoji: "👯" },
    { id: "leader", label: "대장 따라하기", emoji: "👑" },
  ],
  rounds: [
    { name: "쉬운 포즈", level: "easy", n: 4, win: 6.5, sec: 999 },
    { name: "보통 포즈", level: "mid", n: 4, win: 6, sec: 999 },
    { name: "어려운 포즈", level: "hard", n: 4, win: 6, sec: 999 },
  ],
  stat: (n) => `⭐ 별 ${n}개`,
  praise: (t) => (t >= 900 ? "따라하기 왕! 🏆" : t >= 600 ? "정말 똑같아요! 🌟" : "잘했어요! 💪"),

  startRound(ctx) {
    const cfg = ctx.cfg;
    this.leader = ctx.mode === 2 && ctx.variant === "leader";
    this.turns = [];
    if (this.leader) {
      // 4번: 대장이 번갈아 (라운드마다 시작하는 사람도 바꿔요)
      for (let i = 0; i < 4; i++) this.turns.push({ lead: (i + ctx.round) % 2 });
    } else {
      for (const p of pick(POSES[cfg.level], cfg.n)) this.turns.push({ pose: p });
    }
    this.i = -1;
    this.sim = [0, 0];
    this.best = [0, 0];
    this.result = null;
    this.flash = 0;
    this.nextTurn(ctx);
  },

  nextTurn(ctx) {
    this.i++;
    if (this.i >= this.turns.length) { this.done = true; return; }
    this.done = false;
    const turn = this.turns[this.i];
    this.sim = [0, 0];
    this.best = [0, 0];
    this.okT = 0;
    if (this.leader) {
      this.phase = "lead";
      this.phaseT = LEAD;
      const st = PLAYER_STYLE[turn.lead];
      say(`${st.name} 친구가 대장! 멋진 포즈를 만들어요! 하나, 둘, 셋!`, { force: true });
    } else {
      this.phase = "show";
      this.phaseT = SHOW;
      say(turn.pose.name, { force: true });
      sfx.select();
    }
  },

  active(ctx) {
    // 점수를 받는 사람들
    if (ctx.mode === 1) return [0];
    if (this.leader) return [1 - this.turns[this.i].lead];
    return [0, 1];
  },

  update(dt, ctx) {
    if (this.done) return;
    this.phaseT -= dt;
    this.flash = Math.max(0, this.flash - dt * 2);
    const turn = this.turns[this.i];
    const P = ctx.players.list;
    if (this.phase === "lead") {
      const sec = Math.ceil(this.phaseT);
      if (sec !== this.lastSec && sec <= 3 && sec > 0) { sfx.beep(); this.lastSec = sec; }
      if (this.phaseT <= 0) {
        const lp = P[turn.lead];
        if (lp.present && lp.pts) turn.pose = { name: `${PLAYER_STYLE[turn.lead].emoji} 대장 포즈`, ...specFromPose(lp.pts) };
        else turn.pose = { ...POSES.easy[Math.floor(Math.random() * POSES.easy.length)] };
        sfx.go();
        this.flash = 1;
        this.phase = "show";
        this.phaseT = SHOW;
        say(`${PLAYER_STYLE[1 - turn.lead].name} 친구, 따라 해 봐요!`, { force: true });
      }
      return;
    }
    if (this.phase === "show") {
      if (this.phaseT <= 0) { this.phase = "copy"; this.phaseT = ctx.cfg.win; this.lastSec = 99; }
      return;
    }
    if (this.phase === "copy") {
      const act = this.active(ctx);
      let allOk = true;
      for (const s of act) {
        const pl = P[s];
        let v = 0;
        if (pl.present && pl.pts) v = similarity(pl.pts, this.target(ctx, s), { legs: legsActive(turn.pose) });
        this.sim[s] += (v - this.sim[s]) * Math.min(1, dt * 6);
        // 시작하자마자 0.5초는 기록하지 않아요(카드 보는 시간)
        if (this.phaseT < ctx.cfg.win - 0.5) this.best[s] = Math.max(this.best[s], this.sim[s]);
        if (this.sim[s] < 0.9) allOk = false;
      }
      this.okT = allOk ? this.okT + dt : 0;
      const sec = Math.ceil(this.phaseT);
      if (sec !== this.lastSec && sec <= 3 && sec > 0) { sfx.tick(); this.lastSec = sec; }
      if (this.phaseT <= 0 || this.okT > 0.7) this.judge(ctx);
      return;
    }
    if (this.phase === "judge") {
      if (this.phaseT <= 0) this.nextTurn(ctx);
    }
  },

  target(ctx, slot) {
    // 비교용 목표 자세 (위치/크기는 상관없음: 각도만 비교)
    const t = this.turns[this.i];
    return makePose(t.pose, { cx: 0, footY: 0, h: 100 });
  },

  judge(ctx) {
    this.phase = "judge";
    this.phaseT = JUDGE;
    this.result = {};
    let bestStars = 0;
    for (const s of this.active(ctx)) {
      const b = Math.max(this.best[s], this.sim[s]);
      const pct = Math.round(b * 100);
      const stars = b >= 0.85 ? 3 : b >= 0.7 ? 2 : b >= 0.5 ? 1 : 0;
      this.result[s] = { pct, stars };
      ctx.addScore(s, pct, stars);
      bestStars = Math.max(bestStars, stars);
    }
    if (bestStars >= 3) { sfx.gold(); say("와! 똑같아요! 별 세 개!", { force: true }); }
    else if (bestStars >= 2) { sfx.fanfare(); say("멋져요! 별 두 개!", { force: true }); }
    else if (bestStars >= 1) { sfx.ready(); say("좋아요! 별 하나!", { force: true }); }
    else { sfx.beep(); say("괜찮아요, 다음 포즈!", { force: true }); }
  },

  endRound() { return this.done; },

  timeInfo(ctx) {
    const n = this.turns.length;
    const label = `${this.leader ? "차례" : "포즈"} ${Math.min(n, this.i + 1)}/${n}`;
    if (this.phase === "copy") return { left: this.phaseT, total: ctx.cfg.win, label };
    if (this.phase === "lead") return { left: this.phaseT, total: LEAD, label };
    return { left: 0, total: 1, label };
  },

  cardBox(ctx) {
    const { W, H, mode } = ctx;
    const portrait = H > W;
    if (portrait) return { x: W * 0.04, y: H * 0.075, w: W * 0.36, h: H * 0.2 };
    if (mode === 2) { const w = Math.min(W * 0.2, H * 0.4); return { x: W / 2 - w / 2, y: H * 0.13, w, h: H * 0.56 }; }
    const w = Math.min(W * 0.24, H * 0.45);
    return { x: W * 0.035, y: H * 0.14, w, h: H * 0.66 };
  },

  draw(g, ctx) {
    if (this.done || this.i < 0) return;
    const { W, H } = ctx;
    const turn = this.turns[this.i];
    const P = ctx.players.list;
    const n = ctx.mode === 2 ? 2 : 1;
    // 플레이어 몸(굵은 선) + 몸 위에 목표 자세 그림자
    for (let s = 0; s < n; s++) {
      const pl = P[s];
      if (!pl.present || !pl.pts) continue;
      const st = ctx.style(s);
      drawSkeleton(g, pl.pts, st.color, Math.max(6, H * 0.014));
      if (turn.pose && this.phase !== "lead" && this.active(ctx).includes(s)) {
        const q = pl.pts;
        const foot = Math.max(q[27].y, q[28].y);
        const bodyH = (foot - q[0].y) * 1.12;
        const ghost = makePose(turn.pose, { cx: (q[23].x + q[24].x) / 2, footY: foot, h: bodyH > 50 ? bodyH : H * 0.7 });
        g.save(); g.globalAlpha = 0.33; drawFigure(g, ghost, "#ffffff", { face: false }); g.restore();
      }
    }
    // 대장 차례: 대장 쪽에 왕관 + 카운트다운
    if (this.phase === "lead") {
      const L = turn.lead;
      const st = PLAYER_STYLE[L];
      const pl = P[L];
      const x = pl.present && pl.pts ? (pl.pts[11].x + pl.pts[12].x) / 2 : ctx.guides[L].cx;
      g.save();
      g.font = `${Math.round(H * 0.09)}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("👑", x, H * 0.12);
      bubble(g, W / 2, H * 0.88, `${st.emoji} ${st.name} 대장! 포즈를 만들어요`, st.color, H);
      g.font = `${Math.round(H * 0.25)}px Jua, sans-serif`;
      g.lineWidth = 10; g.strokeStyle = "rgba(0,0,0,.4)";
      const c = String(Math.max(1, Math.ceil(this.phaseT)));
      g.strokeText(c, W / 2, H * 0.48); g.fillStyle = "#fff"; g.fillText(c, W / 2, H * 0.48);
      g.restore();
      return;
    }
    if (this.flash > 0) { g.save(); g.fillStyle = `rgba(255,255,255,${this.flash * 0.6})`; g.fillRect(0, 0, W, H); g.restore(); }
    // 포즈 카드
    const b = this.cardBox(ctx);
    const pop = this.phase === "show" ? Math.min(1, (SHOW - this.phaseT) / 0.3) : 1;
    g.save();
    g.translate(b.x + b.w / 2, b.y + b.h / 2);
    g.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
    g.translate(-(b.x + b.w / 2), -(b.y + b.h / 2));
    g.fillStyle = "rgba(255,255,255,.93)";
    g.strokeStyle = "#ffb13d"; g.lineWidth = 6;
    rr(g, b.x, b.y, b.w, b.h, 22); g.fill(); g.stroke();
    const fig = makePose(turn.pose, { cx: b.x + b.w / 2, footY: b.y + b.h * 0.86, h: b.h * 0.6 });
    drawFigure(g, fig, "#ff7a3d");
    g.fillStyle = "#3a2c5a"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `${Math.round(Math.min(b.w * 0.13, H * 0.045))}px Jua, sans-serif`;
    g.fillText(turn.pose.name, b.x + b.w / 2, b.y + b.h * 0.94);
    // 남은 시간 링
    if (this.phase === "copy") {
      const p = this.phaseT / ctx.cfg.win;
      g.strokeStyle = p < 0.3 ? "#ff6b6b" : "#3ddc84"; g.lineWidth = 8; g.lineCap = "round";
      g.beginPath(); g.arc(b.x + b.w - 8, b.y + 8, 22, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); g.stroke();
    }
    g.restore();
    // 닮은 정도 막대 + 결과
    for (const s of this.active(ctx)) {
      const st = ctx.style(s);
      const mx = ctx.mode === 2 ? (s === 0 ? 18 : W - 18 - 46) : W - 18 - 46;
      const my = H * 0.2, mh = H * 0.6, mw = 46;
      const v = this.phase === "judge" ? (this.result[s] ? this.result[s].pct / 100 : 0) : this.sim[s];
      g.save();
      g.fillStyle = "rgba(20,24,50,.6)"; rr(g, mx, my, mw, mh, 16); g.fill();
      g.fillStyle = v >= 0.85 ? "#3ddc84" : v >= 0.7 ? "#b6f36b" : v >= 0.5 ? "#ffc23d" : "#ff6b6b";
      rr(g, mx + 5, my + 5 + (mh - 10) * (1 - v), mw - 10, (mh - 10) * v, 12); g.fill();
      g.strokeStyle = st.color; g.lineWidth = 4; rr(g, mx, my, mw, mh, 16); g.stroke();
      // 별 기준선
      g.fillStyle = "#fff"; g.font = `${Math.round(H * 0.03)}px sans-serif`; g.textAlign = "center";
      for (const [th, lab] of [[0.5, "⭐"], [0.7, "⭐"], [0.85, "⭐"]]) g.fillText(lab, mx + mw / 2, my + (mh) * (1 - th) + 4);
      g.font = `${Math.round(H * 0.045)}px Jua, sans-serif`; g.fillStyle = "#fff";
      g.lineWidth = 5; g.strokeStyle = "rgba(0,0,0,.5)";
      g.strokeText(`${Math.round(v * 100)}%`, mx + mw / 2, my + mh + H * 0.05);
      g.fillText(`${Math.round(v * 100)}%`, mx + mw / 2, my + mh + H * 0.05);
      g.restore();
      if (this.phase === "judge" && this.result[s]) {
        const r = this.result[s];
        const pl = P[s];
        const cx = ctx.mode === 2 ? ctx.guides[s].cx : W / 2;
        const t = 1 - this.phaseT / JUDGE;
        g.save();
        g.textAlign = "center"; g.textBaseline = "middle";
        g.font = `${Math.round(H * 0.11 * Math.min(1, 0.5 + t * 3))}px Jua, sans-serif`;
        g.lineWidth = 8; g.strokeStyle = "rgba(0,0,0,.5)";
        g.strokeText(`${r.pct}%`, cx, H * 0.34); g.fillStyle = st.color === "#FFC83D" ? "#ffd23f" : st.color; g.fillText(`${r.pct}%`, cx, H * 0.34);
        g.font = `${Math.round(H * 0.08)}px sans-serif`;
        g.fillText("⭐".repeat(r.stars) + "☆".repeat(3 - r.stars), cx, H * 0.47);
        g.restore();
      }
    }
    if (this.phase === "copy" && this.leader) {
      const f = 1 - turn.lead;
      bubble(g, W / 2, H * 0.92, `${PLAYER_STYLE[f].emoji} ${PLAYER_STYLE[f].name} 친구, 따라 해요!`, PLAYER_STYLE[f].color, H);
    }
  },
};

export default game;
