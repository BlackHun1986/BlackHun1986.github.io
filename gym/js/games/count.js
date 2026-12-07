// 🙌 점프·만세 세기: 1라운드 만세 세기, 2라운드 점프 세기, 3라운드 화면이 말하는 대로 번갈아(점프!/만세!).
// 목표 개수를 채우면 보너스. 시작할 때 1~2초 가만히 서서 기준 자세를 잡아요(점프 판정용).
import { sfx, say } from "../audio.js";
import { rr, floatText } from "../draw.js";
import { BodyState } from "../motion.js";
import { drawSkeleton } from "../fakepose.js";

const NUM = ["", "하나", "둘", "셋", "넷", "다섯", "여섯", "일곱", "여덟", "아홉", "열", "열하나", "열둘", "열셋", "열넷", "열다섯", "열여섯", "열일곱", "열여덟", "열아홉", "스물"];
const CUE = { jump: { text: "점프!", emoji: "🦘" }, manse: { text: "만세!", emoji: "🙌" } };

const game = {
  id: "count",
  title: "점프·만세 세기",
  hideHands: true,
  rounds: [
    { name: "만세 세기", sec: 30, kind: "manse", goal: 15, pts: 10 },
    { name: "점프 세기", sec: 30, kind: "jump", goal: 15, pts: 15 },
    { name: "번갈아 하기", sec: 35, kind: "mix", goal: 12, pts: 20 },
  ],
  bonus: 50,
  stat: (n) => `🔢 ${n}번 했어요`,
  praise: (t) => (t >= 700 ? "운동 대장! 🏆" : t >= 350 ? "힘이 넘쳐요! 🌟" : "잘했어요! 💪"),

  init() {
    if (!this._keys) {
      this._keys = true;
      // 디버그/테스트 키: Space=점프, M=만세 (1P) / W=점프, E=만세 (2P)
      window.addEventListener("keydown", (e) => {
        const m = { Space: [0, "jump"], KeyM: [0, "manse"], KeyW: [1, "jump"], KeyE: [1, "manse"] }[e.code];
        if (m && this.p && this.p[m[0]] && !this.calib) this._act(m[0], m[1]);
      });
    }
  },

  startRound(ctx) {
    const n = ctx.mode === 2 ? 2 : 1;
    this.ctx = ctx;
    this.calib = true; this.calibT = 0;
    this.p = [];
    for (let s = 0; s < n; s++) {
      const body = new BodyState();
      const me = { body, n: 0, goal: false, fx: [], cue: "jump", cueT: 0, miss: 0, pulse: 0 };
      body.onLand = () => this._act(s, "jump");
      body.onManse = () => this._act(s, "manse");
      this.p.push(me);
    }
    if (ctx.cfg.kind === "mix") this.p.forEach((me) => { me.cue = Math.random() < 0.5 ? "jump" : "manse"; });
    say("가만히 서 있어요! 준비 중이에요.", { force: true });
  },

  _act(s, kind) {
    const ctx = this.ctx;
    if (!ctx || this.calib) return;
    const cfg = ctx.cfg;
    const me = this.p[s];
    if (!me) return;
    const want = cfg.kind === "mix" ? me.cue : cfg.kind;
    if (kind !== want) return; // 다른 동작은 세지 않아요 (감점 없음)
    me.n++; me.pulse = 1;
    this._addScore(s, cfg.pts, 1);
    me.fx.push({ text: `+${cfg.pts}`, t: 0, life: 0.9, color: ctx.style(s).color });
    sfx.count(me.n);
    if (ctx.mode === 1) say(me.n <= 20 ? NUM[me.n] : String(me.n), { force: true });
    if (!me.goal && me.n >= cfg.goal) {
      me.goal = true;
      this._addScore(s, this.bonus, 0);
      me.fx.push({ text: `목표 달성! +${this.bonus}`, t: 0, life: 1.6, color: "#ffd23f", big: true });
      sfx.gold();
    }
    if (cfg.kind === "mix") {
      // 다음 동작: 대체로 바뀌지만 가끔 같은 것도
      me.cue = Math.random() < 0.7 ? (me.cue === "jump" ? "manse" : "jump") : me.cue;
      me.cueT = 0;
    }
  },
  _addScore(s, pts, c) { if (this._sessAdd) this._sessAdd(s, pts, c); },

  update(dt, ctx) {
    this.ctx = ctx;
    this._sessAdd = ctx.addScore;
    const P = ctx.players.list;
    if (this.calib) {
      this.calibT += dt;
      let all = true;
      this.p.forEach((me, s) => {
        if (me.body.base) return;
        const pl = P[s];
        if (pl.present && pl.pts && me.body.calibrate(pl.pts, dt)) return;
        all = false;
      });
      if ((all && this.calibT > 1.2) || this.calibT > 2.5) {
        this.calib = false;
        sfx.go();
        const k = ctx.cfg.kind;
        say(k === "manse" ? "만세를 몇 번 할 수 있을까? 시작!" : k === "jump" ? "제자리 점프! 몇 번 할 수 있을까? 시작!" : "화면이 말하는 대로! 점프! 만세!", { force: true });
      }
      return;
    }
    this.p.forEach((me, s) => {
      const pl = P[s];
      if (pl.present && pl.pts) me.body.update(pl.pts, dt); else me.body.prev = null;
      me.cueT += dt;
      me.pulse = Math.max(0, me.pulse - dt * 3);
      for (const f of me.fx) f.t += dt;
      me.fx = me.fx.filter((f) => f.t < f.life);
    });
  },

  panel(ctx, s) {
    const { W, H, mode } = ctx;
    const portrait = H > W;
    if (mode === 2 && portrait) return { x: s === 0 ? W * 0.25 : W * 0.75, y: H * 0.2, size: Math.min(W * 0.26, H * 0.15) };
    if (mode === 2) return { x: s === 0 ? W * 0.1 : W * 0.9, y: H * 0.55, size: Math.min(W * 0.15, H * 0.24) }; // 바깥쪽 가장자리 (몸 안 가리게)
    return portrait ? { x: W * 0.5, y: H * 0.2, size: Math.min(W * 0.3, H * 0.15) } : { x: W * 0.18, y: H * 0.48, size: Math.min(W * 0.16, H * 0.3) };
  },

  draw(g, ctx) {
    const { W, H } = ctx;
    const cfg = ctx.cfg;
    this.p.forEach((me, s) => {
      const pl = ctx.players.list[s];
      const st = ctx.style(s);
      const gd = ctx.guides[ctx.mode === 2 ? s : 0];
      if (pl.present && pl.pts) drawSkeleton(g, pl.pts, st.color, Math.max(6, gd.h * 0.025));
      const pn = this.panel(ctx, s);
      const R = pn.size * 0.5;
      g.save();
      // 목표 원 (진행도)
      g.lineWidth = Math.max(8, R * 0.14);
      g.strokeStyle = "rgba(0,0,0,.35)";
      g.beginPath(); g.arc(pn.x, pn.y, R, 0, 7); g.stroke();
      const prog = Math.min(1, me.n / cfg.goal);
      g.strokeStyle = me.goal ? "#ffd23f" : st.color;
      g.beginPath(); g.arc(pn.x, pn.y, R, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); g.stroke();
      g.fillStyle = "rgba(20,20,50,.55)";
      g.beginPath(); g.arc(pn.x, pn.y, R - g.lineWidth / 2, 0, 7); g.fill();
      g.textAlign = "center"; g.textBaseline = "middle";
      const sc = 1 + me.pulse * 0.25;
      g.font = `${Math.round(R * 0.9 * sc)}px Jua, sans-serif`;
      g.fillStyle = "#fff"; g.fillText(String(me.n), pn.x, pn.y + R * 0.05);
      g.font = `${Math.round(R * 0.24)}px Jua, sans-serif`;
      g.fillStyle = "#ffe9a8"; g.fillText(`목표 ${cfg.goal}`, pn.x, pn.y + R * 0.62);
      // 무슨 동작?
      const kind = this.calib ? null : cfg.kind === "mix" ? me.cue : cfg.kind;
      const label = this.calib ? "가만히 서 있어요" : `${CUE[kind].emoji} ${CUE[kind].text}`;
      const fs = Math.round(cfg.kind === "mix" && !this.calib ? R * 0.55 : R * 0.4);
      g.font = `${fs}px Jua, sans-serif`;
      g.lineWidth = 6; g.strokeStyle = "rgba(0,0,0,.45)";
      const ly = pn.y - R - fs * 0.9;
      const wob = cfg.kind === "mix" && !this.calib ? Math.sin(me.cueT * 10) * 0.06 * Math.max(0, 1 - me.cueT) : 0;
      g.translate(pn.x, ly); g.rotate(wob);
      g.strokeText(label, 0, 0); g.fillStyle = this.calib ? "#bfe9ff" : "#ffe066"; g.fillText(label, 0, 0);
      g.restore();
      for (const f of me.fx) floatText(g, { ...f, x: pn.x, y: pn.y + R + 20 }, f.big ? Math.max(24, R * 0.28) : Math.max(22, R * 0.3));
    });
  },
};

export default game;
