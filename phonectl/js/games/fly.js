// 3. 하늘 날기: 핸드폰을 앞뒤로 기울여 비행기를 위아래로! 고리를 통과하고 별을 모아요. 심술 구름은 피해요.
import { TAU, rand, star, whiteCloud, grumpyCloud, tag } from "../draw.js";

// 옆에서 본 프로펠러 비행기 (앞은 +x): 몸통 그라데이션·날개·꼬리날개·회전 프로펠러·조종석·헬멧 조종사
const PPAL = {
  "#ff5d73": { hi: "#ffa3b0", mid: "#ff5a72", lo: "#c2283f" },
  "#3fa2ff": { hi: "#9fd2ff", mid: "#3d9dfb", lo: "#1c5fb0" },
};
function pshade(col) { return PPAL[col] || { hi: col, mid: col, lo: "#333" }; }
function bodyPath(g) {
  g.beginPath();
  g.moveTo(-58, -2);
  g.bezierCurveTo(-50, -20, -20, -26, 14, -24);
  g.bezierCurveTo(36, -22, 52, -14, 58, -2);
  g.bezierCurveTo(52, 12, 36, 20, 10, 21);
  g.bezierCurveTo(-20, 22, -48, 16, -58, 4);
  g.closePath();
}
function plane(g, x, y, s, col, dark, tilt, t, wob, o = {}) {
  const pal = pshade(col), boost = !!o.boost;
  g.save(); g.translate(x, y);
  // contrail (비행운)
  g.restore();
  g.save(); g.translate(x, y); g.rotate(tilt + (wob > 0 ? Math.sin(wob * 40) * 0.35 : 0)); g.scale(s, s);

  // 뒤쪽 날개 (먼 쪽, 어둡게)
  g.fillStyle = pal.lo; g.beginPath(); g.moveTo(6, -6); g.lineTo(-16, -30); g.lineTo(-28, -30); g.lineTo(-18, -4); g.closePath(); g.fill();
  // 꼬리 수직 날개
  const tg = g.createLinearGradient(0, -44, 0, -4);
  tg.addColorStop(0, pal.hi); tg.addColorStop(1, pal.mid);
  g.fillStyle = tg; g.beginPath(); g.moveTo(-44, -8); g.quadraticCurveTo(-60, -30, -62, -44); g.quadraticCurveTo(-50, -44, -40, -32); g.lineTo(-28, -12); g.closePath(); g.fill();
  g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 2; g.stroke();
  g.fillStyle = "#fff"; g.beginPath(); g.moveTo(-52, -28); g.lineTo(-57, -38); g.lineTo(-50, -38); g.lineTo(-46, -29); g.closePath(); g.fill();
  // 수평 꼬리 날개
  g.fillStyle = "#f4f6fb"; g.beginPath(); g.ellipse(-50, -2, 16, 5, -0.1, 0, TAU); g.fill(); g.strokeStyle = "#c9cfda"; g.lineWidth = 1.5; g.stroke();

  // 몸통
  const bg = g.createLinearGradient(0, -26, 0, 22);
  bg.addColorStop(0, pal.hi); bg.addColorStop(0.45, pal.mid); bg.addColorStop(1, pal.lo);
  g.fillStyle = bg; bodyPath(g); g.fill();
  g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 2.5; g.stroke();
  g.save(); bodyPath(g); g.clip();
  // 옆 줄무늬
  g.fillStyle = "rgba(255,255,255,.92)"; g.beginPath(); g.moveTo(-60, 4); g.quadraticCurveTo(0, 9, 60, 2); g.lineTo(60, 8); g.quadraticCurveTo(0, 15, -60, 10); g.closePath(); g.fill();
  // 윗면 광택
  g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.ellipse(-8, -17, 30, 4, -0.05, 0, TAU); g.fill();
  g.restore();

  // 조종석 (캐노피) + 조종사
  g.save();
  g.beginPath(); g.moveTo(-6, -20); g.quadraticCurveTo(2, -40, 18, -38); g.quadraticCurveTo(30, -36, 32, -21); g.closePath();
  const cg = g.createLinearGradient(0, -40, 0, -20);
  cg.addColorStop(0, "rgba(225,246,255,.95)"); cg.addColorStop(1, "rgba(110,180,235,.9)");
  g.fillStyle = cg; g.fill();
  g.save(); g.clip();
  // 헬멧
  const hg = g.createRadialGradient(11, -30, 2, 13, -28, 11);
  hg.addColorStop(0, "#fff"); hg.addColorStop(0.55, col); hg.addColorStop(1, pal.lo);
  g.fillStyle = hg; g.beginPath(); g.arc(13, -28, 10, 0, TAU); g.fill();
  g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(11, -39, 3.5, 12);
  // 고글
  g.fillStyle = "#1b2a4a"; g.beginPath(); g.ellipse(19, -28, 5.5, 3.6, 0.1, 0, TAU); g.fill();
  g.fillStyle = "rgba(170,225,255,.85)"; g.beginPath(); g.ellipse(20, -29, 2.2, 1.2, 0, 0, TAU); g.fill();
  // 목도리
  g.fillStyle = "#fff"; g.beginPath(); g.moveTo(2, -20); g.quadraticCurveTo(10, -16, 22, -20); g.lineTo(20, -16); g.quadraticCurveTo(10, -12, 3, -16); g.fill();
  g.restore();
  g.strokeStyle = "#e8eef8"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-6, -20); g.quadraticCurveTo(2, -40, 18, -38); g.quadraticCurveTo(30, -36, 32, -21); g.stroke();
  g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(2, -33); g.lineTo(5, -24); g.stroke();
  g.restore();

  // 앞쪽 날개 (가까운 쪽)
  const wg = g.createLinearGradient(0, 4, 0, 34);
  wg.addColorStop(0, "#ffffff"); wg.addColorStop(1, "#cfd8e8");
  g.fillStyle = wg; g.strokeStyle = "rgba(90,100,130,.5)"; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(16, 6); g.quadraticCurveTo(6, 30, -8, 36); g.lineTo(-22, 36); g.quadraticCurveTo(-14, 22, -12, 8); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = col; g.beginPath(); g.moveTo(-8, 31); g.lineTo(-10, 36); g.lineTo(-21, 36); g.lineTo(-18, 31); g.closePath(); g.fill();

  // 엔진 카울 + 프로펠러
  g.fillStyle = "#ffd23f"; g.beginPath(); g.ellipse(58, 0, 7, 9, 0, 0, TAU); g.fill(); g.strokeStyle = "#e0a800"; g.lineWidth = 1.5; g.stroke();
  const spin = (t * (boost ? 70 : 42)) % TAU;
  const ph = Math.cos(spin); // 날이 앞뒤로 도는 느낌
  g.save(); g.translate(63, 0);
  g.fillStyle = "rgba(255,255,255,.28)"; g.beginPath(); g.ellipse(0, 0, 6, 32, 0, 0, TAU); g.fill(); // 회전 원반
  for (const dir of [1, -1]) {
    g.save(); g.scale(1, dir * Math.abs(ph) * 0.9 + 0.1);
    const bgd = g.createLinearGradient(0, 0, 0, 30);
    bgd.addColorStop(0, "#5a5f72"); bgd.addColorStop(1, "#2e3140");
    g.fillStyle = bgd; g.beginPath(); g.ellipse(0, 16, 3.2, 16, 0, 0, TAU); g.fill();
    g.restore();
  }
  g.fillStyle = "#ffcf3a"; g.beginPath(); g.arc(0, 0, 4.5, 0, TAU); g.fill();
  g.restore();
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
    const baseX = (i) => A.W * (A.players.length === 1 ? 0.24 : i === 0 ? 0.15 : 0.4);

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
          if (Math.random() < 0.9) trails.push({ x: px - 64 * Math.min(W, H) / 440, y: py + rand(-2, 2) + 6, t: 0, col: s.boost > 0 ? "#fff3c4" : "#fff", r: s.boost > 0 ? 6 : 4.5, life: 1.4, pid: p.slot });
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
        for (const t of trails) { t.t += dt; t.x -= speed * dt * 0.9; t.y += Math.sin(t.t * 3) * 4 * dt; }
        for (let i = trails.length - 1; i >= 0; i--) if (trails[i].t > 1.4) trails.splice(i, 1);
      },
      draw(g) {
        const { W, H } = A;
        const skies = [["#6cc6ff", "#d6f1ff"], ["#7fb2ff", "#e3ecff"], ["#ff8a6b", "#ffd38a"]];
        const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, skies[ri][0]); gr.addColorStop(1, skies[ri][1]);
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        if (ri === 2) { g.fillStyle = "rgba(255,240,180,.9)"; g.beginPath(); g.arc(W * 0.78, H * 0.72, 70, 0, TAU); g.fill(); }
        for (let i = 0; i < 5; i++) whiteCloud(g, ((i * 260 - scroll * 0.25) % (W + 300) + W + 300) % (W + 300) - 150, H * (0.15 + (i % 3) * 0.2), 30 + (i % 2) * 14, 0.55);
        // 먼 산 (느리게 흐름)
        g.fillStyle = ri === 2 ? "rgba(190,110,120,.55)" : "rgba(150,190,235,.55)";
        g.beginPath(); g.moveTo(0, H);
        for (let x = 0; x <= W + 30; x += 30) g.lineTo(x, H * 0.78 - Math.abs(Math.sin((x + scroll * 0.25) / 260)) * H * 0.12 - Math.sin((x + scroll * 0.25) / 90) * 10);
        g.lineTo(W, H); g.closePath(); g.fill();
        // 언덕 두 겹
        g.fillStyle = ri === 2 ? "#d98a62" : "#a6e694";
        g.beginPath(); g.moveTo(0, H);
        for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, H * 0.86 - Math.sin((x + scroll * 0.45) / 170) * H * 0.05);
        g.lineTo(W, H); g.closePath(); g.fill();
        g.fillStyle = ri === 2 ? "#c9775a" : "#7fd36f";
        g.beginPath(); g.moveTo(0, H);
        for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, H * 0.93 - Math.sin((x + scroll * 0.7) / 140) * H * 0.035 - Math.sin((x + scroll * 0.7) / 57) * 6);
        g.lineTo(W, H); g.closePath(); g.fill();
        // 비행운 (contrail): 가늘게 이어지는 흰 줄
        for (let i = 1; i < trails.length; i++) {
          const a = trails[i - 1], b = trails[i];
          if (b.pid !== a.pid || Math.abs(b.x - a.x) > 80) continue;
          const k = 1 - b.t / 1.4;
          g.strokeStyle = b.col; g.globalAlpha = k * 0.7; g.lineWidth = 3 + b.t * 9; g.lineCap = "round";
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        }
        g.globalAlpha = 1;
        for (const t of trails) { g.globalAlpha = (1 - t.t / 1.4) * 0.75; g.fillStyle = t.col; g.beginPath(); g.arc(t.x, t.y, t.r * (1 + t.t), 0, TAU); g.fill(); }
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
          plane(g, px, s.y, Math.min(W, H) / 440, p.color, p.dark, Math.max(-0.5, Math.min(0.5, s.vy / 900)), time, s.wob, { boost: s.boost > 0 });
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
