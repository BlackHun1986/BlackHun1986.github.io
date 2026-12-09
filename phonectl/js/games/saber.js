// 1. 광선검 베기: 핸드폰을 휘두르면 화면 속 빛의 칼이 따라 움직여요. 과일·풍선을 싹둑! 심술 구름은 피해요.
import { TAU, rand, pick, emoji, balloon, grumpyCloud, star, whiteCloud, tag } from "../draw.js";

const FRUITS = [
  { ch: "🍉", pts: 10, r: 1.15 }, { ch: "🍎", pts: 10, r: 1 }, { ch: "🍊", pts: 10, r: 1 }, { ch: "🍌", pts: 10, r: 1 },
  { ch: "🍍", pts: 10, r: 1.1 }, { ch: "🍐", pts: 10, r: 1 }, { ch: "🍓", pts: 15, r: 0.8 }, { ch: "🍒", pts: 15, r: 0.8 }, { ch: "🥝", pts: 10, r: 0.95 },
];
const BALLOON_COLS = ["#ff5d73", "#ffb63d", "#7be37b", "#3fa2ff", "#b98cff", "#ff8fd8"];
const SKIES = [["#7fd3ff", "#c9f0ff"], ["#8f9dff", "#ffd0e8"], ["#ff9f7a", "#ffe08a"]];

export default {
  id: "saber", name: "광선검 베기", emoji: "🍉", desc: "휙! 휘둘러서 과일을 싹둑",
  hold: "핸드폰을 화면 쪽으로 들고 휙휙 휘둘러요", btn: "✨ 큰 칼!",
  cal: "aim", calTip: "📱 핸드폰으로 화면 가운데를 가리켜요", range: { x: 32, y: 24 }, song: "bright", bpm: 128,
  rounds: [
    { title: "과일 베기", emoji: "🍎", hint: "날아오는 과일을 휙! 베어요", say: "과일이 날아오면 핸드폰을 휙 휘둘러요", secs: 35, rate: 1.0, balloons: 0, clouds: 0, gold: 0, speed: 1 },
    { title: "풍선과 심술 구름", emoji: "🎈", hint: "풍선도 베어요. 심술 구름은 피해요!", say: "풍선도 베어요. 심술 구름은 피해요", secs: 35, rate: 1.1, balloons: 0.3, clouds: 0.08, gold: 0, speed: 1.05 },
    { title: "황금 별!", emoji: "⚡", hint: "반짝 황금 별은 30점!", say: "반짝 황금 별은 30점이에요", secs: 35, rate: 1.22, balloons: 0.22, clouds: 0.1, gold: 0.08, speed: 1.1 },
  ],
  create(A) {
    const cfg = A.cfg, ri = A.round, two = A.players.length > 1;
    const k = A.speed || 1, sizeUp = k < 0.6 ? 1.2 : k < 0.9 ? 1.1 : 1; // 속도 고르기
    const items = [], halves = [], rain = [];
    let spawnT = 0.3, time = 0, shake = 0;
    const blades = new Map();
    for (const p of A.players) blades.set(p, { trail: [], lx: null, ly: null, combo: 0, lastHit: -9, big: 0, bigCool: 0, swT: 0 });

    function spawn() {
      const { W, H } = A;
      const u = Math.random();
      const base = Math.min(W, H) * 0.085;
      let kind = "fruit";
      if (u < cfg.clouds) kind = "cloud";
      else if (u < cfg.clouds + cfg.gold) kind = "gold";
      else if (u < cfg.clouds + cfg.gold + cfg.balloons) kind = "balloon";
      const it = { kind, t: 0, rot: rand(-0.5, 0.5), vr: rand(-2, 2), dead: false };
      if (kind === "balloon") {
        Object.assign(it, { x: rand(W * 0.12, W * 0.88), y: H + base * 1.5, vx: rand(-20, 20), vy: -rand(H * 0.2, H * 0.3) * cfg.speed * k, r: base * rand(0.85, 1.1) * sizeUp, col: pick(BALLOON_COLS), g: 0, pts: 10 });
      } else {
        const G = H * 1.05 * cfg.speed * cfg.speed * k * k; // 느릴수록 천천히 떠올랐다 떨어짐 (높이 그대로)
        const x = rand(W * 0.15, W * 0.85), peak = rand(H * 0.16, H * 0.45);
        const vy = -Math.sqrt(2 * G * (H + base - peak));
        const flight = (-vy / G) * 2;
        const tx = rand(W * 0.25, W * 0.75);
        Object.assign(it, { x, y: H + base, vx: (tx - x) / flight, vy, g: G });
        if (kind === "fruit") { const f = pick(FRUITS); Object.assign(it, { ch: f.ch, pts: f.pts, r: base * f.r * sizeUp }); }
        else if (kind === "gold") Object.assign(it, { pts: 30, r: base * 0.95 * sizeUp });
        else Object.assign(it, { r: base * 1.15, vr: 0, rot: 0 });
      }
      items.push(it);
    }
    function segHit(ax, ay, bx, by, cx, cy, r) {
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      let t = ((cx - ax) * dx + (cy - ay) * dy) / l2; t = Math.max(0, Math.min(1, t));
      const px = ax + dx * t - cx, py = ay + dy * t - cy;
      return px * px + py * py < r * r;
    }
    function cut(it, p, ang) {
      it.dead = true;
      const bl = blades.get(p);
      const comboOk = time - bl.lastHit < 0.4;
      bl.combo = comboOk ? bl.combo + 1 : 1; bl.lastHit = time;
      if (it.kind === "cloud") {
        bl.combo = 0;
        A.sfx.thunder(); A.vib(p, 300); shake = 0.35;
        A.score(p, -10, it.x, it.y, "앗! -10");
        A.fx.burst(it.x, it.y, ["#7d86a8", "#97a0c2", "#c9cfe6"], 20, 260, 10);
        for (let i = 0; i < 18; i++) rain.push({ x: it.x + rand(-it.r, it.r), y: it.y + rand(0, it.r * 0.5), vy: rand(300, 500), t: 0 });
        return;
      }
      let pts = it.pts;
      if (bl.combo > 1) pts += 5 * (bl.combo - 1);
      A.score(p, pts, it.x, it.y - it.r * 0.6, bl.combo > 1 ? `콤보 x${bl.combo} +${pts}` : null);
      A.vib(p, it.kind === "gold" ? 80 : 25);
      if (it.kind === "balloon") { A.sfx.pop(); A.fx.burst(it.x, it.y, it.col, 18, 280, 8); return; }
      if (it.kind === "gold") { A.sfx.gold(); A.fx.burst(it.x, it.y, ["#ffd23f", "#fff", "#ffe98a"], 26, 320, 8); }
      else { A.sfx.slice(); A.fx.burst(it.x, it.y, ["#fff", p.color], 10, 220, 6); }
      // 두 조각으로 갈라져 날아가요
      const nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2);
      for (const s of [-1, 1]) halves.push({ ...it, kind: it.kind, side: s, ang, x: it.x, y: it.y, vx: it.vx * 0.4 + nx * s * 140, vy: Math.min(it.vy || 0, 0) * 0.3 + ny * s * 140 - 80, g: A.H * 1.2, vr: s * 3, t: 0 });
    }

    return {
      update(dt) {
        const { W, H } = A;
        time += dt; shake = Math.max(0, shake - dt);
        if (A.phase === "play") {
          spawnT -= dt;
          if (spawnT <= 0) {
            spawn(); if (two && Math.random() < 0.45) spawn();
            spawnT = rand(0.7, 1.25) / cfg.rate / k;
          }
        }
        for (const it of items) {
          it.t += dt; it.x += it.vx * dt; it.y += it.vy * dt; it.vy += it.g * dt; it.rot += it.vr * dt;
          if (it.kind === "balloon") it.x += Math.sin(it.t * 2.2) * 30 * dt;
          if (it.y > H + it.r * 3 && it.vy > 0) it.dead = true;
          if (it.y < -it.r * 3) it.dead = true;
        }
        for (const h of halves) { h.t += dt; h.x += h.vx * dt; h.y += h.vy * dt; h.vy += h.g * dt; h.rot += h.vr * dt; }
        for (const d of rain) { d.t += dt; d.y += d.vy * dt; }
        // 칼
        for (const p of A.players) {
          const bl = blades.get(p);
          const x = W / 2 + Math.max(-1.05, Math.min(1.05, p.aimX)) * W * 0.5, y = H / 2 + Math.max(-1.05, Math.min(1.05, p.aimY)) * H * 0.5;
          bl.big = Math.max(0, bl.big - dt); bl.bigCool = Math.max(0, bl.bigCool - dt); bl.swT = Math.max(0, bl.swT - dt);
          if (p.takeFire() && bl.bigCool <= 0) { bl.big = 1.6; bl.bigCool = 3.5; A.sfx.star(); A.vib(p, 60); }
          if (bl.lx != null) {
            const dist = Math.hypot(x - bl.lx, y - bl.ly), speed = dist / Math.max(dt, 0.001);
            const active = speed > 520 || (p.swing > 160 && speed > 140);
            if (active && bl.swT <= 0) { A.sfx.swoosh(); bl.swT = 0.28; }
            if (active && A.phase === "play") {
              const ang = Math.atan2(y - bl.ly, x - bl.lx), w = bl.big > 0 ? 46 : 16;
              for (const it of items) if (!it.dead && segHit(bl.lx, bl.ly, x, y, it.x, it.y, it.r * 0.9 + w)) cut(it, p, ang);
            }
          }
          bl.trail.push({ x, y, t: time });
          while (bl.trail.length && time - bl.trail[0].t > 0.2) bl.trail.shift();
          bl.lx = x; bl.ly = y;
        }
        for (let i = items.length - 1; i >= 0; i--) if (items[i].dead) items.splice(i, 1);
        for (let i = halves.length - 1; i >= 0; i--) if (halves[i].y > H + 200 || halves[i].t > 3) halves.splice(i, 1);
        for (let i = rain.length - 1; i >= 0; i--) if (rain[i].t > 1.2) rain.splice(i, 1);
      },
      draw(g) {
        const { W, H } = A;
        g.save();
        if (shake > 0) g.translate(rand(-8, 8) * shake * 3, rand(-8, 8) * shake * 3);
        // 하늘 + 언덕
        const sky = SKIES[ri % 3];
        const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, sky[0]); gr.addColorStop(1, sky[1]);
        g.fillStyle = gr; g.fillRect(-20, -20, W + 40, H + 40);
        whiteCloud(g, (W * 0.2 + time * 12) % (W + 200) - 100, H * 0.2, 46, 0.7);
        whiteCloud(g, (W * 0.75 + time * 8) % (W + 200) - 100, H * 0.12, 34, 0.6);
        g.fillStyle = ri === 2 ? "#e9a35b" : "#8fdc7f";
        g.beginPath(); g.moveTo(0, H); g.quadraticCurveTo(W * 0.25, H * 0.72, W * 0.5, H * 0.86); g.quadraticCurveTo(W * 0.78, H * 0.98, W, H * 0.78); g.lineTo(W, H); g.fill();
        g.fillStyle = ri === 2 ? "#d98a45" : "#6cc86a";
        g.beginPath(); g.moveTo(0, H * 0.92); g.quadraticCurveTo(W * 0.4, H * 0.82, W, H * 0.95); g.lineTo(W, H); g.lineTo(0, H); g.fill();
        // 물건들
        for (const it of items) {
          if (it.kind === "fruit") emoji(g, it.ch, it.x, it.y, it.r * 2, it.rot);
          else if (it.kind === "balloon") balloon(g, it.x, it.y, it.r, it.col, it.t);
          else if (it.kind === "gold") { g.save(); g.globalAlpha = 0.35; g.fillStyle = "#fff6a8"; g.beginPath(); g.arc(it.x, it.y, it.r * (1.3 + 0.1 * Math.sin(time * 10)), 0, TAU); g.fill(); g.restore(); star(g, it.x, it.y, it.r, "#ffd23f", it.rot); }
          else grumpyCloud(g, it.x, it.y, it.r, time);
        }
        for (const h of halves) {
          g.save(); g.translate(h.x, h.y); g.rotate(h.ang);
          g.beginPath(); g.rect(-h.r * 2, h.side > 0 ? 0 : -h.r * 2, h.r * 4, h.r * 2); g.clip();
          g.rotate(-h.ang + h.rot);
          if (h.kind === "gold") star(g, 0, 0, h.r, "#ffd23f", 0); else emoji(g, h.ch, 0, 0, h.r * 2, 0);
          g.restore();
        }
        g.strokeStyle = "#6fb6ff"; g.lineWidth = 3;
        for (const d of rain) { g.globalAlpha = 1 - d.t / 1.2; g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(d.x - 3, d.y + 14); g.stroke(); }
        g.globalAlpha = 1;
        // 빛의 칼 자국
        for (const p of A.players) {
          const bl = blades.get(p), tr = bl.trail;
          const wBase = bl.big > 0 ? 44 : 20;
          if (tr.length > 1) {
            g.lineCap = "round"; g.lineJoin = "round";
            for (let i = 1; i < tr.length; i++) {
              const k = i / tr.length;
              g.globalAlpha = 0.25 + 0.5 * k; g.strokeStyle = p.color; g.lineWidth = wBase * k * 1.8;
              g.beginPath(); g.moveTo(tr[i - 1].x, tr[i - 1].y); g.lineTo(tr[i].x, tr[i].y); g.stroke();
            }
            g.globalAlpha = 1;
            for (let i = 1; i < tr.length; i++) {
              const k = i / tr.length;
              g.strokeStyle = "#fff"; g.lineWidth = wBase * 0.45 * k;
              g.beginPath(); g.moveTo(tr[i - 1].x, tr[i - 1].y); g.lineTo(tr[i].x, tr[i].y); g.stroke();
            }
          }
          const h = tr[tr.length - 1];
          if (h) {
            g.fillStyle = p.color; g.globalAlpha = 0.35; g.beginPath(); g.arc(h.x, h.y, wBase * 1.3, 0, TAU); g.fill(); g.globalAlpha = 1;
            g.fillStyle = "#fff"; g.beginPath(); g.arc(h.x, h.y, wBase * 0.55, 0, TAU); g.fill();
            g.lineWidth = 4; g.strokeStyle = p.color; g.stroke();
            if (A.phase !== "play" || A.players.length > 1) tag(g, h.x, h.y - wBase - 22, p.label, p.color);
          }
        }
        g.restore();
      },
    };
  },
};
