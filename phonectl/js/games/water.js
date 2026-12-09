// 2. 물방울 쏘기: 핸드폰으로 화면을 가리켜 조준하고, 버튼을 톡! 물방울을 쏴서 풍선·오리·별을 맞혀요.
import { TAU, rand, pick, balloon, star, whiteCloud, reticle, roundRect } from "../draw.js";

const BALLOON_COLS = ["#ff5d73", "#ffb63d", "#7be37b", "#3fa2ff", "#b98cff", "#ff8fd8"];

function duck(g, x, y, s, flip, wet, t) {
  g.save(); g.translate(x, y); g.scale(flip ? -s : s, s);
  g.rotate(wet > 0 ? Math.sin(wet * 30) * 0.4 : Math.sin(t * 3) * 0.06);
  g.fillStyle = "#ffd23f"; g.strokeStyle = "#e0a800"; g.lineWidth = 2;
  g.beginPath(); g.ellipse(0, 0, 34, 22, 0, 0, TAU); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(-30, -6); g.quadraticCurveTo(-46, -20, -34, 6); g.fill();
  g.beginPath(); g.arc(20, -24, 17, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = "#ff8a3d"; g.beginPath(); g.ellipse(39, -21, 10, 5, 0.1, 0, TAU); g.fill();
  g.fillStyle = "#3a2c5a"; g.beginPath(); g.arc(25, -28, 3.4, 0, TAU); g.fill();
  g.fillStyle = "#ff9fb0"; g.beginPath(); g.arc(18, -18, 4, 0, TAU); g.fill();
  g.fillStyle = "#f2b900"; g.beginPath(); g.ellipse(-4, 0, 15, 9, -0.3, 0, TAU); g.fill();
  if (wet > 0) { g.fillStyle = "#6fc3ff"; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-20 + i * 14, -48 - (i % 2) * 8, 4, 0, TAU); g.fill(); } }
  g.restore();
}

export default {
  id: "water", name: "물방울 쏘기", emoji: "💦", desc: "조준하고 톡! 물방울 발사",
  hold: "핸드폰으로 화면을 가리키고 버튼을 톡!", btn: "💦 발사!",
  cal: "aim", calTip: "📱 핸드폰으로 화면 가운데를 가리켜요", range: { x: 26, y: 18 }, song: "bouncy", bpm: 116,
  rounds: [
    { title: "풍선 맞히기", emoji: "🎈", hint: "둥실둥실 풍선에 물방울을 쏴요", say: "핸드폰으로 풍선을 가리키고 버튼을 눌러요", secs: 35, balloons: 1, ducks: 0, stars: 0, rate: 1, speed: 1 },
    { title: "오리 연못", emoji: "🦆", hint: "헤엄치는 오리는 15점!", say: "헤엄치는 오리를 맞히면 15점이에요", secs: 35, balloons: 0.45, ducks: 0.55, stars: 0, rate: 1.07, speed: 1.05 },
    { title: "반짝 별 사냥", emoji: "⭐", hint: "날쌘 별은 25점!", say: "반짝 별은 25점이에요. 빨리 맞혀요", secs: 35, balloons: 0.35, ducks: 0.3, stars: 0.35, rate: 1.15, speed: 1.1 },
  ],
  create(A) {
    const cfg = A.cfg, ri = A.round;
    const k = A.speed || 1, sizeUp = 1.25 * (k < 0.6 ? 1.1 : 1); // 표적은 조금 크게
    const targets = [], shots = [], splashes = [];
    let spawnT = 0.2, time = 0;
    const guns = new Map();
    A.players.forEach((p, i) => guns.set(p, { hold: 0, i }));
    const pondY = () => A.H * 0.76;

    function spawn() {
      const { W, H } = A, base = Math.min(W, H) * 0.075;
      const u = Math.random() * (cfg.balloons + cfg.ducks + cfg.stars);
      if (u < cfg.balloons) {
        targets.push({ kind: "balloon", x: rand(W * 0.08, W * 0.92), y: H + base * 2, vx: 0, vy: -rand(H * 0.11, H * 0.17) * cfg.speed * k, r: base * rand(0.9, 1.15) * sizeUp, col: pick(BALLOON_COLS), t: rand(0, 6), pts: 10 });
      } else if (u < cfg.balloons + cfg.ducks) {
        const dir = Math.random() < 0.5 ? 1 : -1, lane = Math.random() < 0.5 ? 0 : 1;
        targets.push({ kind: "duck", x: dir > 0 ? -60 : W + 60, y: pondY() + 30 + lane * H * 0.1, vx: dir * rand(W * 0.1, W * 0.15) * cfg.speed * k, vy: 0, r: base * 0.95 * sizeUp, s: base / 36 * sizeUp, t: rand(0, 6), pts: 15, wet: 0, hit: false });
      } else {
        const dir = Math.random() < 0.5 ? 1 : -1;
        targets.push({ kind: "star", x: dir > 0 ? -40 : W + 40, y: rand(H * 0.18, H * 0.55), y0: 0, vx: dir * rand(W * 0.16, W * 0.22) * cfg.speed * k, vy: 0, r: base * 0.7 * sizeUp, t: rand(0, 6), pts: 25, amp: rand(30, 70) });
      }
    }
    function gunPos(p) {
      const { W, H } = A, n = A.players.length, i = guns.get(p).i;
      return { x: n === 1 ? W / 2 : W * (i === 0 ? 0.22 : 0.78), y: H - 8 };
    }
    function aimPos(p) {
      const cx = Math.max(-1.05, Math.min(1.05, p.aimX)), cy = Math.max(-1.05, Math.min(1.05, p.aimY));
      return { x: A.W / 2 + cx * A.W * 0.5, y: A.H / 2 + cy * A.H * 0.5 };
    }
    function fire(p) {
      const a = aimPos(p), gp = gunPos(p);
      shots.push({ p, x0: gp.x, y0: gp.y - 30, x1: a.x, y1: a.y, t: 0, dur: 0.2 });
      A.sfx.squirt();
    }
    function land(s) {
      let best = null, bd = 1e9;
      for (const t of targets) {
        if (t.dead || (t.kind === "duck" && t.hit)) continue;
        const d = Math.hypot(t.x - s.x1, (t.kind === "duck" ? t.y - t.r * 0.5 : t.y) - s.y1);
        if (d < t.r + 24 && d < bd) { bd = d; best = t; }
      }
      if (!best) { splashes.push({ x: s.x1, y: s.y1, t: 0, col: s.p.color, big: false }); return; }
      const p = s.p;
      A.score(p, best.pts, best.x, best.y - best.r, null);
      A.vib(p, best.kind === "star" ? 70 : 35);
      if (best.kind === "balloon") { best.dead = true; A.sfx.pop(); A.fx.burst(best.x, best.y, [best.col, "#bfe6ff"], 18, 280, 8); }
      else if (best.kind === "duck") { best.hit = true; best.wet = 1; best.vx *= 2.2; A.sfx.quack(); A.fx.burst(best.x, best.y - best.r, ["#6fc3ff", "#bfe6ff", "#fff"], 14, 220, 6); }
      else { best.dead = true; A.sfx.star(); A.fx.burst(best.x, best.y, ["#ffd23f", "#fff", "#ffe98a"], 22, 300, 7); }
      A.sfx.splash();
      splashes.push({ x: s.x1, y: s.y1, t: 0, col: p.color, big: true });
    }

    return {
      update(dt) {
        const { W, H } = A;
        time += dt;
        if (A.phase === "play") {
          spawnT -= dt;
          const cap = 7 + A.players.length * 3;
          if (spawnT <= 0 && targets.length < cap) { spawn(); spawnT = rand(0.55, 1.0) / cfg.rate / (A.players.length > 1 ? 1.35 : 1) / k; }
        }
        for (const t of targets) {
          t.t += dt; t.x += t.vx * dt; t.y += t.vy * dt;
          if (t.kind === "balloon") t.x += Math.sin(t.t * 1.6) * 24 * dt;
          if (t.kind === "star") t.y += Math.cos(t.t * 3 * k) * t.amp * dt * 3 * k;
          if (t.wet > 0) t.wet = Math.max(0, t.wet - dt * 1.2);
          if (t.y < -t.r * 3 || t.x < -120 || t.x > W + 120) t.dead = true;
        }
        for (const p of A.players) {
          const gun = guns.get(p);
          const n = p.takeFire();
          if (A.phase !== "play") continue;
          if (n) { fire(p); gun.hold = 0.32; }
          else if (p.held) { gun.hold -= dt; if (gun.hold <= 0) { fire(p); gun.hold = 0.26; } } // 꾹 누르면 연사
        }
        for (const s of shots) { s.t += dt; if (s.t >= s.dur && !s.done) { s.done = true; land(s); } }
        for (const sp of splashes) sp.t += dt;
        for (let i = targets.length - 1; i >= 0; i--) if (targets[i].dead) targets.splice(i, 1);
        for (let i = shots.length - 1; i >= 0; i--) if (shots[i].done) shots.splice(i, 1);
        for (let i = splashes.length - 1; i >= 0; i--) if (splashes[i].t > 0.5) splashes.splice(i, 1);
      },
      draw(g) {
        const { W, H } = A, py = pondY();
        const skies = [["#8ad8ff", "#e4f7ff"], ["#9be3c9", "#eafff4"], ["#5a5fc4", "#b69cff"]];
        const gr = g.createLinearGradient(0, 0, 0, py); gr.addColorStop(0, skies[ri][0]); gr.addColorStop(1, skies[ri][1]);
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        if (ri === 2) { g.fillStyle = "rgba(255,255,255,.7)"; for (let i = 0; i < 30; i++) { g.beginPath(); g.arc((i * 137) % W, (i * 89) % (py * 0.8), 1.5 + (i % 3), 0, TAU); g.fill(); } }
        whiteCloud(g, (W * 0.15 + time * 10) % (W + 200) - 100, H * 0.16, 40, ri === 2 ? 0.25 : 0.8);
        whiteCloud(g, (W * 0.7 + time * 6) % (W + 200) - 100, H * 0.1, 30, ri === 2 ? 0.2 : 0.7);
        // 풀밭 + 연못
        g.fillStyle = "#7fd36f"; g.fillRect(0, py - 18, W, H);
        g.fillStyle = "#4fb3ff"; roundRect(g, -20, py, W + 40, H - py + 40, 40); g.fill();
        g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 3;
        for (let i = 0; i < 9; i++) { const x = ((i * 157 + time * 30) % (W + 100)) - 50, y = py + 22 + (i % 3) * (H - py) * 0.28; g.beginPath(); g.arc(x, y, 14, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
        // 연꽃잎
        g.fillStyle = "#3fae5a"; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(W * (0.15 + i * 0.35), H - 14, 34, 12, 0, 0.2, TAU - 0.2); g.lineTo(W * (0.15 + i * 0.35), H - 14); g.fill(); }
        for (const t of targets) {
          if (t.kind === "balloon") balloon(g, t.x, t.y, t.r, t.col, t.t);
          else if (t.kind === "duck") duck(g, t.x, t.y - t.r * 0.3, t.s, t.vx < 0, t.wet, t.t);
          else { g.save(); g.globalAlpha = 0.3; g.fillStyle = "#fff7b0"; g.beginPath(); g.arc(t.x, t.y, t.r * 1.5, 0, TAU); g.fill(); g.restore(); star(g, t.x, t.y, t.r, "#ffd23f", Math.sin(t.t * 4) * 0.3); }
        }
        // 물방울
        for (const s of shots) {
          const k = Math.min(1, s.t / s.dur), x = s.x0 + (s.x1 - s.x0) * k, y = s.y0 + (s.y1 - s.y0) * k - Math.sin(k * Math.PI) * 60;
          g.fillStyle = "rgba(120,200,255,.9)"; g.strokeStyle = "#fff"; g.lineWidth = 3;
          g.beginPath(); g.arc(x, y, 13 - k * 3, 0, TAU); g.fill(); g.stroke();
          g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.arc(x - 4, y - 4, 4, 0, TAU); g.fill();
        }
        for (const sp of splashes) {
          const k = sp.t / 0.5;
          g.globalAlpha = 1 - k; g.strokeStyle = sp.big ? "#fff" : "#bfe6ff"; g.lineWidth = sp.big ? 6 : 4;
          g.beginPath(); g.arc(sp.x, sp.y, (sp.big ? 20 : 10) + k * (sp.big ? 50 : 26), 0, TAU); g.stroke();
          g.globalAlpha = 1;
        }
        // 물총 + 조준점
        for (const p of A.players) {
          const gp = gunPos(p), a = aimPos(p), ang = Math.atan2(a.y - gp.y, a.x - gp.x);
          g.save(); g.translate(gp.x, gp.y); g.rotate(ang);
          g.fillStyle = p.color; g.strokeStyle = "#fff"; g.lineWidth = 4;
          roundRect(g, 0, -14, 70, 28, 14); g.fill(); g.stroke();
          g.restore();
          g.fillStyle = p.color; g.strokeStyle = "#fff"; g.lineWidth = 5;
          g.beginPath(); g.arc(gp.x, gp.y, 40, Math.PI, 0); g.fill(); g.stroke();
          g.fillStyle = "#fff"; g.font = "22px Jua, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(p.label, gp.x, gp.y - 18);
          reticle(g, a.x, a.y, p.color, A.players.length > 1 || A.phase !== "play" ? p.label : null, time, 32);
        }
      },
    };
  },
};
