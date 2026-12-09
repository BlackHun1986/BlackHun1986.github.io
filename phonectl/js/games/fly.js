// 3. 하늘 날기: 핸드폰을 앞뒤로 기울여 비행기를 위아래로! 고리를 통과하고 별을 모아요. 심술 구름은 피해요.
import { TAU, rand, star, whiteCloud, grumpyCloud, tag } from "../draw.js";

function plane(g, x, y, s, col, dark, tilt, t, wob) {
  g.save(); g.translate(x, y); g.rotate(tilt + (wob > 0 ? Math.sin(wob * 40) * 0.35 : 0)); g.scale(s, s);
  // 꼬리
  g.fillStyle = dark; g.beginPath(); g.moveTo(-46, -4); g.lineTo(-62, -30); g.lineTo(-48, -30); g.lineTo(-30, -6); g.fill();
  // 몸통
  g.fillStyle = col; g.strokeStyle = "#fff"; g.lineWidth = 3;
  g.beginPath(); g.ellipse(0, 0, 54, 20, 0, 0, TAU); g.fill(); g.stroke();
  // 날개
  g.fillStyle = "#fff"; g.beginPath(); g.ellipse(-4, 8, 22, 8, -0.25, 0, TAU); g.fill();
  g.fillStyle = dark; g.beginPath(); g.ellipse(-6, 10, 18, 5, -0.25, 0, TAU); g.fill();
  // 창문 + 얼굴
  g.fillStyle = "#dff4ff"; g.beginPath(); g.arc(16, -6, 11, 0, TAU); g.fill();
  g.fillStyle = "#3a2c5a"; g.beginPath(); g.arc(13, -7, 2, 0, TAU); g.arc(20, -7, 2, 0, TAU); g.fill();
  g.strokeStyle = "#3a2c5a"; g.lineWidth = 1.6; g.beginPath(); g.arc(16.5, -4, 3.5, 0.2, Math.PI - 0.2); g.stroke();
  // 프로펠러
  g.fillStyle = "#ffd23f"; g.beginPath(); g.arc(55, 0, 6, 0, TAU); g.fill();
  g.fillStyle = "rgba(80,80,100,.55)"; const ph = Math.abs(Math.sin(t * 40));
  g.beginPath(); g.ellipse(58, 0, 3, 26 * ph + 4, 0, 0, TAU); g.fill();
  g.restore();
}

export default {
  id: "fly", name: "하늘 날기", emoji: "✈️", desc: "기울여서 슝! 고리를 통과해요",
  hold: "핸드폰을 앞뒤로 기울여서 위아래로!", btn: "🚀 부스터!",
  cal: "aim", calTip: "📱 핸드폰을 편하게 들고 가만히 있어요", range: { x: 30, y: 20 }, song: "sky", bpm: 112,
  rounds: [
    { title: "구름 위 산책", emoji: "☁️", hint: "고리를 쏙! 통과하면 20점", say: "핸드폰을 앞뒤로 기울여서 고리를 통과해요", secs: 40, speed: 1, clouds: 0, move: 0 },
    { title: "심술 구름 피하기", emoji: "🌩️", hint: "심술 구름에 부딪히면 앗!", say: "심술 구름은 피해서 날아요", secs: 40, speed: 1.05, clouds: 0.35, move: 0 },
    { title: "노을 비행", emoji: "🌅", hint: "움직이는 고리! 부스터로 더 빨리", say: "고리가 움직여요. 버튼을 누르면 부스터!", secs: 40, speed: 1.1, clouds: 0.3, move: 1 },
  ],
  create(A) {
    const cfg = A.cfg, ri = A.round;
    const k = A.speed || 1, ringUp = 1.35 * (k < 0.6 ? 1.15 : 1); // 고리는 더 넓게
    const items = [], trails = [];
    let spawnT = 0.5, time = 0, scroll = 0;
    const st = new Map();
    A.players.forEach((p, i) => st.set(p, { i, y: A.H * (0.4 + i * 0.2), vy: 0, boost: 0, wob: 0, inv: 0, x: 0 }));
    const baseX = (i) => A.W * (A.players.length === 1 ? 0.22 : i === 0 ? 0.18 : 0.3);

    function spawn() {
      const { W, H } = A;
      const ry = rand(H * 0.24, H * 0.76), rh = H * 0.15 * ringUp;
      items.push({ kind: "ring", x: W + 60, y: ry, y0: ry, rh, passed: new Set(), ph: rand(0, 6) });
      // 고리로 이어지는 별 길
      const n = 3, prevY = items.length > 1 ? (items.filter((i) => i.kind === "ring").slice(-2)[0] || {}).y0 || ry : ry;
      for (let k = 1; k <= n; k++) items.push({ kind: "star", x: W + 60 - k * W * 0.08, y: ry + (prevY - ry) * (k / (n + 1)), r: 18 });
      if (Math.random() < cfg.clouds) {
        let cy = rand(H * 0.18, H * 0.82); if (Math.abs(cy - ry) < H * 0.22) cy = ry + (cy < ry ? -1 : 1) * H * 0.3;
        cy = Math.max(H * 0.15, Math.min(H * 0.85, cy));
        items.push({ kind: "cloud", x: W + 60 + W * 0.17, y: cy, r: Math.min(W, H) * 0.09, hit: new Set() });
      }
    }
    return {
      update(dt) {
        const { W, H } = A;
        time += dt;
        const speed = W * 0.24 * cfg.speed * k;
        if (A.phase === "play") {
          scroll += speed * dt;
          spawnT -= dt;
          if (spawnT <= 0) { spawn(); spawnT = 2.1 / cfg.speed / k; }
          for (const it of items) {
            it.x -= speed * dt;
            if (it.kind === "ring" && cfg.move) it.y = it.y0 + Math.sin(time * 1.6 * k + it.ph) * H * 0.12;
          }
        } else scroll += speed * dt * 0.4;
        for (const p of A.players) {
          const s = st.get(p);
          const ty = Math.max(H * 0.17, Math.min(H * 0.88, H / 2 + p.aimY * H * 0.48));
          s.vy = (ty - s.y) * 6; s.y += s.vy * dt;
          s.wob = Math.max(0, s.wob - dt); s.inv = Math.max(0, s.inv - dt);
          if (p.takeFire() || p.held) { if (s.boost <= 0) A.sfx.boost(); s.boost = 0.5; }
          s.boost = Math.max(0, s.boost - dt);
          s.x += ((s.boost > 0 ? W * 0.14 : 0) - s.x) * Math.min(1, dt * 3);
          const px = baseX(s.i) + s.x, py = s.y;
          if (Math.random() < 0.6) trails.push({ x: px - 50, y: py + rand(-4, 4), t: 0, col: s.boost > 0 ? "#ffd23f" : "#fff", r: s.boost > 0 ? 9 : 6 });
          if (A.phase !== "play") continue;
          for (const it of items) {
            if (it.kind === "ring" && !it.passed.has(p) && it.x < px && it.x > px - speed * dt - 40) {
              it.passed.add(p);
              if (Math.abs(py - it.y) < it.rh * 0.8) {
                A.score(p, s.boost > 0 ? 25 : 20, it.x, it.y - it.rh, s.boost > 0 ? "부스터 +25" : null);
                A.sfx.ring(); A.vib(p, 50); A.fx.burst(it.x, it.y, [p.color, "#fff", "#ffd23f"], 18, 260, 7);
                it.got = (it.got || 0) + 1; it.flash = 0.5;
              }
            } else if (it.kind === "star" && !it.dead && Math.hypot(it.x - px, it.y - py) < 46) {
              it.dead = true; A.score(p, 10, it.x, it.y - 20, null); A.sfx.coin(); A.vib(p, 20); A.fx.sparkle(it.x, it.y, 10);
            } else if (it.kind === "cloud" && !it.hit.has(p) && s.inv <= 0 && Math.hypot(it.x - px, it.y - py) < it.r * 0.95) {
              it.hit.add(p); s.wob = 0.6; s.inv = 1.2;
              A.score(p, -5, px, py - 40, "앗! -5"); A.sfx.thunder(); A.vib(p, 250);
            }
          }
        }
        for (const it of items) if (it.flash) it.flash = Math.max(0, it.flash - dt);
        for (let i = items.length - 1; i >= 0; i--) if (items[i].dead || items[i].x < -120) items.splice(i, 1);
        for (const t of trails) { t.t += dt; t.x -= speed * dt * 0.9; }
        for (let i = trails.length - 1; i >= 0; i--) if (trails[i].t > 0.6) trails.splice(i, 1);
      },
      draw(g) {
        const { W, H } = A;
        const skies = [["#6cc6ff", "#d6f1ff"], ["#7fb2ff", "#e3ecff"], ["#ff8a6b", "#ffd38a"]];
        const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, skies[ri][0]); gr.addColorStop(1, skies[ri][1]);
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        if (ri === 2) { g.fillStyle = "rgba(255,240,180,.9)"; g.beginPath(); g.arc(W * 0.78, H * 0.72, 70, 0, TAU); g.fill(); }
        for (let i = 0; i < 5; i++) whiteCloud(g, ((i * 260 - scroll * 0.25) % (W + 300) + W + 300) % (W + 300) - 150, H * (0.15 + (i % 3) * 0.2), 30 + (i % 2) * 14, 0.55);
        // 언덕
        g.fillStyle = ri === 2 ? "#c9775a" : "#8fdc7f";
        g.beginPath(); g.moveTo(0, H);
        for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, H * 0.9 - Math.sin((x + scroll * 0.6) / 140) * H * 0.04 - Math.sin((x + scroll * 0.6) / 57) * 8);
        g.lineTo(W, H); g.fill();
        for (const t of trails) { g.globalAlpha = (1 - t.t / 0.6) * 0.8; g.fillStyle = t.col; g.beginPath(); g.arc(t.x, t.y, t.r * (1 + t.t), 0, TAU); g.fill(); }
        g.globalAlpha = 1;
        // 고리 뒤쪽 반
        const ringCol = (it) => (it.flash ? "#ffd23f" : ri === 2 ? "#ff5d9e" : "#ff8a3d");
        for (const it of items) if (it.kind === "ring") {
          g.lineWidth = 14; g.strokeStyle = "rgba(0,0,0,.15)"; g.beginPath(); g.ellipse(it.x, it.y, it.rh * 0.32, it.rh, 0, Math.PI / 2, Math.PI * 1.5); g.stroke();
          g.lineWidth = 12; g.strokeStyle = ringCol(it); g.beginPath(); g.ellipse(it.x, it.y, it.rh * 0.32, it.rh, 0, Math.PI / 2, Math.PI * 1.5); g.stroke();
        }
        for (const it of items) {
          if (it.kind === "star") star(g, it.x, it.y, it.r, "#ffd23f", Math.sin(time * 3 + it.x) * 0.3);
          else if (it.kind === "cloud") grumpyCloud(g, it.x, it.y, it.r, time);
        }
        for (const p of A.players) {
          const s = st.get(p), px = baseX(s.i) + s.x;
          if (s.inv > 0 && Math.floor(time * 12) % 2) g.globalAlpha = 0.5;
          plane(g, px, s.y, Math.min(W, H) / 560, p.color, p.dark, Math.max(-0.5, Math.min(0.5, s.vy / 900)), time, s.wob);
          g.globalAlpha = 1;
          if (A.players.length > 1 || A.phase !== "play") tag(g, px, s.y - 46, p.label, p.color);
        }
        // 고리 앞쪽 반 (비행기가 고리 속을 지나가는 느낌)
        for (const it of items) if (it.kind === "ring") {
          g.lineWidth = 12; g.strokeStyle = ringCol(it); g.beginPath(); g.ellipse(it.x, it.y, it.rh * 0.32, it.rh, 0, -Math.PI / 2, Math.PI / 2); g.stroke();
          g.lineWidth = 4; g.strokeStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.ellipse(it.x - 2, it.y, it.rh * 0.26, it.rh * 0.9, 0, -Math.PI / 2.4, Math.PI / 6); g.stroke();
        }
      },
    };
  },
};
