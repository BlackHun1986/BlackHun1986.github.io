// 🦖 공룡 점프: 제자리에서 점프하면 공룡이 바위·통나무를 뛰어넘고, 쭈그리면 새 밑으로 숙여요.
// 시작할 때 1.5초 가만히 서서 기준 자세를 잡아요. 넘을 때마다 점수, 라운드마다 더 빨라져요.
import { sfx, say } from "../audio.js";
import { rr, bubble } from "../draw.js";
import { BodyState } from "../motion.js";
import { PLAYER_STYLE } from "../pose.js";

const rand = (a, b) => a + Math.random() * (b - a);

const game = {
  id: "dino",
  title: "공룡 점프",
  hideHands: true,
  rounds: [
    { name: "천천히", sec: 40, speed: 1.0, bird: 0, gap: [2.4, 3.6] },
    { name: "조금 빨리", sec: 40, speed: 1.25, bird: 0.3, gap: [2.0, 3.0] },
    { name: "아주 빨리", sec: 40, speed: 1.5, bird: 0.4, gap: [1.7, 2.6] },
  ],
  stat: (n) => `🦖 ${n}번 넘었어요`,
  praise: (t) => (t >= 500 ? "점프 대장 공룡! 🏆" : t >= 250 ? "정말 잘 뛰었어요! 🌟" : "잘했어요! 💪"),

  init() {
    if (!this._keys) {
      this._keys = true;
      // 디버그/테스트: 키보드 (스페이스=점프, ↓=숙이기 / W, S = 2P)
      this.keyDown = {};
      window.addEventListener("keydown", (e) => { this.keyDown[e.code] = true; if (e.code === "Space" || e.code === "KeyW") this._kjump = (this._kjump || []).concat(e.code === "Space" ? 0 : 1); });
      window.addEventListener("keyup", (e) => { this.keyDown[e.code] = false; });
    }
  },

  lanes(ctx) {
    const { W, H, mode } = ctx;
    const portrait = H > W;
    const y = portrait ? H * 0.09 : H * 0.11;
    const h = portrait ? H * 0.26 : H * 0.42;
    if (mode === 2 && portrait) return [{ x: W * 0.02, y: H * 0.07, w: W * 0.96, h: H * 0.2 }, { x: W * 0.02, y: H * 0.29, w: W * 0.96, h: H * 0.2 }];
    if (mode === 2) return [{ x: W * 0.015, y, w: W * 0.475, h }, { x: W * 0.51, y, w: W * 0.475, h }];
    return [{ x: W * 0.03, y, w: W * 0.94, h }];
  },

  startRound(ctx) {
    const n = ctx.mode === 2 ? 2 : 1;
    this.calib = true;
    this.calibT = 0;
    this.p = [];
    for (let s = 0; s < n; s++) {
      const body = new BodyState();
      const me = { body, y: 0, vy: 0, duck: false, hitT: 0, obs: [], spawnT: 1.2, dist: 0, cleared: 0, flash: [], jumpQ: false };
      body.onJump = () => { me.jumpQ = true; };
      this.p.push(me);
    }
    this._kjump = [];
    say("가만히 서 있어요! 준비 중이에요.", { force: true });
  },

  update(dt, ctx) {
    const P = ctx.players.list;
    const lanes = this.lanes(ctx);
    const cfg = ctx.cfg;
    // 1) 기준 잡기
    if (this.calib) {
      this.calibT += dt;
      let all = true;
      this.p.forEach((me, s) => {
        if (me.body.base) return;
        const pl = P[s];
        if (pl.present && pl.pts && me.body.calibrate(pl.pts, dt)) return;
        all = false;
      });
      // 사람이 안 보여도(디버그/키보드) 2.5초 뒤엔 시작
      if ((all && this.calibT > 1.2) || this.calibT > 2.5) {
        this.calib = false;
        sfx.go();
        say("점프! 하면 공룡이 뛰어요. 새가 오면 쭈그려요!", { force: true });
      }
      return;
    }
    const kj = this._kjump || [];
    this._kjump = [];
    this.p.forEach((me, s) => {
      const L = lanes[s];
      const dinoH = L.h * 0.3;
      const pl = P[s];
      if (pl.present && pl.pts) me.body.update(pl.pts, dt);
      const kDuck = s === 0 ? this.keyDown && this.keyDown.ArrowDown : this.keyDown && this.keyDown.KeyS;
      if (kj.includes(s)) me.jumpQ = true;
      me.duck = me.body.state === "squat" || !!kDuck;
      // 점프 물리
      const g = dinoH * 9;
      if (me.jumpQ && me.y === 0) { me.vy = Math.sqrt(2 * g * dinoH * 1.55); sfx.select(); }
      me.jumpQ = false;
      if (me.y > 0 || me.vy > 0) {
        me.vy -= g * dt;
        me.y = Math.max(0, me.y + me.vy * dt);
        if (me.y === 0) me.vy = 0;
      }
      me.hitT = Math.max(0, me.hitT - dt);
      // 장애물
      // 속도는 공룡 크기 기준 (좁은 화면에서도 점프 시간에 맞게)
      const speed = dinoH * 3.8 * cfg.speed;
      me.speed = speed;
      me.dist += speed * dt;
      me.spawnT -= dt;
      if (me.spawnT <= 0) {
        const bird = Math.random() < cfg.bird;
        const kind = bird ? "bird" : Math.random() < 0.5 ? "rock" : "log";
        const w = kind === "log" ? dinoH * 0.9 : kind === "rock" ? dinoH * 0.6 : dinoH * 0.7;
        const h = kind === "log" ? dinoH * 0.45 : kind === "rock" ? dinoH * 0.5 : dinoH * 0.45;
        me.obs.push({ kind, x: L.x + L.w + w, w, h, passed: false, flap: 0 });
        me.spawnT = rand(cfg.gap[0], cfg.gap[1]);
      }
      const dx = L.x + L.w * 0.14;
      const ground = L.y + L.h * 0.86;
      const dh = me.duck ? dinoH * 0.55 : dinoH;
      const dw = me.duck ? dinoH * 1.15 : dinoH * 0.85;
      // 부딪힘 판정은 너그럽게 (그림보다 작은 상자)
      const dino = { x1: dx - dw / 2 + dw * 0.25, x2: dx + dw / 2 - dw * 0.25, y1: ground - me.y - dh * 0.85, y2: ground - me.y - dh * 0.05 };
      for (const o of me.obs) {
        o.x -= speed * dt;
        o.flap += dt;
        const oy2 = o.kind === "bird" ? ground - dinoH * 0.62 : ground;
        const oy1 = oy2 - o.h;
        const hit = !o.hit && me.hitT <= 0 && dino.x2 > o.x - o.w * 0.35 && dino.x1 < o.x + o.w * 0.35 && dino.y2 > oy1 + o.h * 0.15 && dino.y1 < oy2;
        if (hit) {
          o.hit = true; me.hitT = 1.2;
          sfx.beep();
          me.flash.push({ text: "쿵!", x: dx, y: ground - dinoH * 1.4, t: 0, color: "#ff6b6b" });
        }
        if (!o.passed && o.x + o.w / 2 < dino.x1) {
          o.passed = true;
          if (!o.hit) {
            const pts = o.kind === "bird" ? 15 : 10;
            me.cleared++;
            ctx.addScore(s, pts);
            sfx.pop(0.6);
            me.flash.push({ text: `+${pts}`, x: dx, y: ground - dinoH * 1.6, t: 0, color: ctx.style(s).color });
          }
        }
      }
      me.obs = me.obs.filter((o) => o.x + o.w > L.x - 10);
      for (const f of me.flash) f.t += dt;
      me.flash = me.flash.filter((f) => f.t < 0.9);
    });
  },

  draw(g, ctx) {
    const lanes = this.lanes(ctx);
    const { H } = ctx;
    this.p.forEach((me, s) => {
      const L = lanes[s];
      const dinoH = L.h * 0.3;
      const ground = L.y + L.h * 0.86;
      const st = ctx.style(s);
      g.save();
      // 하늘/땅
      const grad = g.createLinearGradient(0, L.y, 0, L.y + L.h);
      grad.addColorStop(0, "rgba(140,210,255,.82)");
      grad.addColorStop(0.86, "rgba(200,240,255,.82)");
      grad.addColorStop(0.861, "rgba(150,110,70,.9)");
      grad.addColorStop(1, "rgba(120,85,55,.9)");
      g.fillStyle = grad;
      rr(g, L.x, L.y, L.w, L.h, 18); g.fill();
      g.strokeStyle = ctx.mode === 2 ? st.color : "rgba(255,255,255,.8)"; g.lineWidth = 4; g.stroke();
      g.clip();
      // 움직이는 풀/구름
      g.fillStyle = "rgba(255,255,255,.8)";
      for (let i = 0; i < 3; i++) {
        const cx = L.x + ((i * L.w * 0.4 - me.dist * 0.15) % (L.w * 1.2) + L.w * 1.2) % (L.w * 1.2);
        cloud(g, cx, L.y + L.h * (0.18 + i * 0.08), L.h * 0.06);
      }
      g.fillStyle = "#4caf50";
      for (let i = 0; i < 12; i++) {
        const gx = L.x + ((i * L.w / 10 - me.dist) % L.w + L.w) % L.w;
        g.fillRect(gx, ground - 3, 6, 6);
      }
      // 장애물 + 힌트 화살표
      for (const o of me.obs) {
        const oy2 = o.kind === "bird" ? ground - dinoH * 0.62 : ground;
        drawObstacle(g, o, oy2, dinoH);
        const dist = o.x - (L.x + L.w * 0.14);
        if (!o.passed && dist > 0 && dist < L.w * 0.45) {
          g.font = `${Math.round(dinoH * 0.42)}px sans-serif`; g.textAlign = "center";
          g.fillText(o.kind === "bird" ? "⬇️" : "⬆️", o.x, o.kind === "bird" ? oy2 + dinoH * 0.45 : oy2 - o.h - dinoH * 0.2);
        }
      }
      // 공룡
      const dx = L.x + L.w * 0.14;
      const blink = me.hitT > 0 && Math.floor(me.hitT * 10) % 2 === 0;
      if (!blink) drawDino(g, dx, ground - me.y, dinoH, me.duck, ctx.t, me.y > 0);
      for (const f of me.flash) {
        g.globalAlpha = 1 - f.t / 0.9;
        g.font = `${Math.round(dinoH * 0.45)}px Jua, sans-serif`; g.textAlign = "center";
        g.lineWidth = 5; g.strokeStyle = "rgba(0,0,0,.5)"; g.strokeText(f.text, f.x, f.y - f.t * 40);
        g.fillStyle = f.color; g.fillText(f.text, f.x, f.y - f.t * 40);
        g.globalAlpha = 1;
      }
      // 상태 표시
      g.font = `${Math.round(L.h * 0.09)}px Jua, sans-serif`; g.textAlign = "right"; g.fillStyle = "#2b2240";
      const label = me.body.state === "jump" ? "점프! 🦘" : me.duck ? "쭈그려! 🙇" : "";
      g.fillText(label, L.x + L.w - 12, L.y + L.h * 0.14);
      g.restore();
      if (this.calib) {
        bubble(g, L.x + L.w / 2, L.y + L.h * 0.45, me.body.base ? "좋아요! 👍" : "가만히 서 있어요 🧍", me.body.base ? "#3ddc84" : "#ffc23d", H);
      }
    });
  },
};

function drawDino(g, x, gy, h, duck, t, air) {
  g.save();
  g.translate(x, gy);
  if (duck) g.scale(1.25, 0.6);
  g.scale(-1, 1); // 이모지 공룡이 오른쪽을 보게
  g.font = `${Math.round(h * 1.05)}px sans-serif`;
  g.textAlign = "center"; g.textBaseline = "bottom";
  const bob = air ? 0 : Math.abs(Math.sin(t * 12)) * h * 0.05;
  g.fillText("🦖", 0, -bob + h * 0.08);
  g.restore();
}
function drawObstacle(g, o, gy, dinoH) {
  g.save();
  if (o.kind === "rock") {
    g.font = `${Math.round(o.h * 1.5)}px sans-serif`; g.textAlign = "center"; g.textBaseline = "bottom";
    g.fillText("🪨", o.x, gy + o.h * 0.15);
  } else if (o.kind === "log") {
    g.fillStyle = "#8d5a2b"; g.strokeStyle = "#5d3a1a"; g.lineWidth = 3;
    rr(g, o.x - o.w / 2, gy - o.h, o.w, o.h, o.h / 2); g.fill(); g.stroke();
    g.fillStyle = "#c58b4f"; g.beginPath(); g.ellipse(o.x + o.w / 2 - o.h / 2, gy - o.h / 2, o.h * 0.32, o.h * 0.45, 0, 0, 7); g.fill();
  } else {
    g.font = `${Math.round(o.h * 1.6)}px sans-serif`; g.textAlign = "center"; g.textBaseline = "bottom";
    g.translate(o.x, gy + Math.sin(o.flap * 8) * dinoH * 0.05);
    g.fillText("🐦", 0, o.h * 0.2);
  }
  g.restore();
}
function cloud(g, x, y, r) {
  g.beginPath(); g.arc(x, y, r, 0, 7); g.arc(x + r, y - r * 0.4, r * 1.1, 0, 7); g.arc(x + r * 2, y, r, 0, 7); g.fill();
}
export default game;
