// 4. 자동차 운전: 핸드폰을 운전대처럼 잡고 돌려서 운전! 버튼(또는 앞으로 기울이기)이 가속. 둘이면 화면을 반씩 나눠 같은 길을 달려요.
import { TAU, rand, star, roundRect, tag, emoji } from "../draw.js";

// 위에서 본 레이싱카 (앞은 -y). 색 그라데이션·광택·휠 림·창문·스포일러·줄무늬·헬멧 쓴 운전자
const PAL = {
  "#ff5d73": { hi: "#ff9aa8", mid: "#ff4f68", lo: "#c2283f" },
  "#3fa2ff": { hi: "#95ccff", mid: "#3a9bfa", lo: "#1c5fb0" },
};
function shade(col) { return PAL[col] || { hi: col, mid: col, lo: "#333" }; }

function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function wheel(g, x, y, turn, spinA) {
  g.save(); g.translate(x, y); g.rotate(turn);
  rr(g, -8, -14, 16, 28, 6); g.fillStyle = "#23232d"; g.fill();
  g.fillStyle = "#3c3c4a"; for (let k = -11; k <= 11; k += 5) { const yy = k + (spinA % 5); if (yy > -12 && yy < 12) g.fillRect(-8, yy, 16, 1.8); }
  g.fillStyle = "#d5dae4"; rr(g, -4.2, -8.5, 8.4, 17, 3.5); g.fill();
  g.fillStyle = "#7d8698"; g.beginPath(); g.arc(0, 0, 2.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(255,255,255,.75)"; g.fillRect(-2.6, -7, 1.5, 6);
  g.restore();
}
function car(g, x, y, s, col, dark, ang, t, spin, o = {}) {
  const pal = shade(col), pcol = o.pcol || col;
  const boost = !!o.boost, wheelT = o.wheelT || 0, steer = o.steer || 0;
  const tilt = Math.max(-0.12, Math.min(0.12, steer * 0.1)); // 돌 때 살짝 기욺
  g.save(); g.translate(x, y);
  // 그림자
  g.save(); g.translate(7, 9); g.rotate(ang); g.fillStyle = "rgba(0,0,0,.22)"; rr(g, -24, -50, 48, 100, 22); g.fill(); g.restore();
  g.rotate(ang + (spin > 0 ? spin * 9 : 0)); g.scale(s * (1 - Math.abs(tilt) * 0.06), s);

  // 부스터 불꽃 (뒤)
  if (boost && !spin) {
    const fl = 16 + Math.sin(t * 40) * 6;
    for (const ex of [-9, 9]) {
      const fg = g.createLinearGradient(0, 46, 0, 50 + fl + 14);
      fg.addColorStop(0, "rgba(255,255,200,.95)"); fg.addColorStop(0.4, "rgba(255,170,40,.9)"); fg.addColorStop(1, "rgba(255,60,40,0)");
      g.fillStyle = fg; g.beginPath(); g.moveTo(ex - 4, 46); g.quadraticCurveTo(ex, 54 + fl, ex + 1, 58 + fl + 10); g.quadraticCurveTo(ex + 3, 52 + fl, ex + 4, 46); g.closePath(); g.fill();
    }
  }
  // 바퀴
  wheel(g, -27, -24, steer * 0.4, wheelT); wheel(g, 27, -24, steer * 0.4, wheelT); wheel(g, -27, 25, 0, wheelT); wheel(g, 27, 25, 0, wheelT);
  // 스포일러
  const sg = g.createLinearGradient(0, 38, 0, 52);
  sg.addColorStop(0, "#4a4a58"); sg.addColorStop(1, "#20202a");
  g.fillStyle = sg; rr(g, -31, 39, 62, 11, 4); g.fill();
  g.fillStyle = pcol; g.fillRect(-30, 40, 60, 2.5);
  g.fillStyle = "#2b2b36"; g.fillRect(-18, 34, 5, 8); g.fillRect(13, 34, 5, 8);
  // 몸통
  const bg = g.createLinearGradient(-26, 0, 26, 0);
  bg.addColorStop(0, pal.lo); bg.addColorStop(0.25, pal.mid); bg.addColorStop(0.5, pal.hi); bg.addColorStop(0.78, pal.mid); bg.addColorStop(1, pal.lo);
  g.fillStyle = bg;
  g.beginPath();
  g.moveTo(0, -52);
  g.bezierCurveTo(15, -52, 21, -44, 22, -30);   // 코
  g.lineTo(24, -6); g.bezierCurveTo(28, 6, 27, 26, 24, 40);
  g.quadraticCurveTo(23, 46, 16, 46); g.lineTo(-16, 46); g.quadraticCurveTo(-23, 46, -24, 40);
  g.bezierCurveTo(-27, 26, -28, 6, -24, -6);
  g.lineTo(-22, -30); g.bezierCurveTo(-21, -44, -15, -52, 0, -52);
  g.closePath(); g.fill();
  g.lineWidth = 2.5; g.strokeStyle = "rgba(255,255,255,.85)"; g.stroke();
  // 사이드 포드
  g.fillStyle = "rgba(0,0,0,.12)"; rr(g, -30, -4, 7, 30, 3); g.fill(); rr(g, 23, -4, 7, 30, 3); g.fill();
  g.fillStyle = pal.mid; rr(g, -29, -5, 6, 28, 3); g.fill(); rr(g, 23, -5, 6, 28, 3); g.fill();
  // 줄무늬 2줄
  g.save(); g.clip();
  g.fillStyle = "rgba(255,255,255,.92)"; g.fillRect(-7, -56, 5, 106); g.fillRect(2, -56, 5, 106);
  g.restore();
  // 광택
  g.fillStyle = "rgba(255,255,255,.28)";
  g.beginPath(); g.ellipse(-12, -30, 4, 12, -0.25, 0, Math.PI * 2); g.fill();
  // 앞 날개 (프론트 윙)
  g.fillStyle = sg; rr(g, -29, -54, 58, 7, 3); g.fill();
  g.fillStyle = pcol; g.fillRect(-28, -53.5, 56, 2);
  // 헤드라이트
  for (const hx of [-13, 13]) { g.fillStyle = "#fff6b0"; g.beginPath(); g.ellipse(hx, -43, 4.5, 3, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(hx - 1, -43.8, 1.4, 0, Math.PI * 2); g.fill(); }
  // 조종석 + 운전자
  g.fillStyle = "#1d1d28"; rr(g, -14, -20, 28, 40, 12); g.fill();
  // 헬멧
  const hg = g.createRadialGradient(-3, 2, 2, 0, 6, 13);
  hg.addColorStop(0, "#fff"); hg.addColorStop(0.6, pcol); hg.addColorStop(1, pal.lo);
  g.fillStyle = hg; g.beginPath(); g.arc(0, 6, 12, 0, Math.PI * 2); g.fill();
  g.lineWidth = 1.5; g.strokeStyle = "rgba(255,255,255,.8)"; g.stroke();
  g.fillStyle = "rgba(255,255,255,.95)"; g.fillRect(-2.5, -6, 5, 24); // 헬멧 줄
  // 바이저 (앞쪽)
  g.fillStyle = "#1b2a4a"; g.beginPath(); g.ellipse(0, -1, 8.5, 4.5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(160,220,255,.8)"; g.beginPath(); g.ellipse(-2.5, -2, 3, 1.5, -0.2, 0, Math.PI * 2); g.fill();
  // 앞유리
  const wg = g.createLinearGradient(-12, -22, 12, -8);
  wg.addColorStop(0, "rgba(210,240,255,.95)"); wg.addColorStop(0.5, "rgba(120,190,240,.85)"); wg.addColorStop(1, "rgba(60,120,200,.9)");
  g.fillStyle = wg; g.beginPath(); g.moveTo(-12, -9); g.lineTo(-9, -22); g.quadraticCurveTo(0, -26, 9, -22); g.lineTo(12, -9); g.quadraticCurveTo(0, -13, -12, -9); g.closePath(); g.fill();
  g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-6, -20); g.lineTo(-8, -11); g.stroke();
  // 번호
  if (o.label) {
    g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 32, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = pal.lo; g.font = "9px Jua, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(o.label, 0, 32.5);
  }
  g.restore();
}
function cone(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = "#ff8a3d"; g.beginPath(); g.moveTo(0, -24); g.lineTo(16, 16); g.lineTo(-16, 16); g.closePath(); g.fill();
  g.fillStyle = "#fff"; g.fillRect(-9, -4, 18, 6);
  g.fillStyle = "#e06a1f"; roundRect(g, -20, 14, 40, 8, 3); g.fill();
  g.restore();
}

export default {
  id: "car", name: "자동차 운전", emoji: "🚗", desc: "운전대처럼 돌려서 부릉부릉!",
  hold: "운전대처럼 가로로 잡고 돌려요. 버튼 꾹 = 부릉!", btn: "🚗 꾹! 부릉",
  cal: "wheel", calTip: "📱 핸드폰을 운전대처럼 가로로 잡아요", song: "drive", bpm: 132,
  rounds: [
    { title: "쭉 뻗은 길", emoji: "🛣️", hint: "동전을 모아요! 버튼을 꾹 누르면 부릉!", say: "핸드폰을 운전대처럼 잡고 돌려요. 버튼을 꾹 누르면 빨리 가요", secs: 40, curve: 0.35, cones: 0, puddles: 0, stars: 0, vmax: 1 },
    { title: "꼬불꼬불 길", emoji: "🌀", hint: "꼬깔은 피해요! 깃발을 지나면 20점", say: "꼬불꼬불 길이에요. 꼬깔은 피해요", secs: 40, curve: 0.75, cones: 0.35, puddles: 0.2, stars: 0, vmax: 1.04 },
    { title: "무지개 길", emoji: "🌈", hint: "반짝 별은 30점! 신나게 달려요", say: "무지개 길이에요. 별은 30점!", secs: 40, curve: 0.95, cones: 0.45, puddles: 0.15, stars: 0.35, vmax: 1.08 },
  ],
  create(A) {
    const cfg = A.cfg, ri = A.round, n = A.players.length;
    const k = A.speed || 1, steerK = A.speedId === "slow" ? 0.6 : A.speedId === "normal" ? 0.78 : 1;
    const seed = Math.random() * 1000;
    // 둘 다 같은 길·같은 물건 (공평한 경주)
    const track = [];
    const H0 = A.H;
    for (let d = H0 * 1.2; d < 200000; d += rand(H0 * 0.22, H0 * 0.4)) {
      const u = Math.random();
      if (u < cfg.cones * 0.25) track.push({ d, off: rand(-0.7, 0.7), kind: "cone" });
      else if (u < (cfg.cones + cfg.puddles) * 0.25) track.push({ d, off: rand(-0.6, 0.6), kind: "puddle" });
      else if (u < (cfg.cones + cfg.puddles) * 0.25 + cfg.stars * 0.25) track.push({ d, off: rand(-0.6, 0.6), kind: "star" });
      else { const o = rand(-0.6, 0.6); for (let k = 0; k < 3; k++) track.push({ d: d + k * 46, off: o, kind: "coin" }); }
    }
    const FLAG = H0 * 3.2;
    const st = new Map();
    A.players.forEach((p, i) => st.set(p, { i, dist: 0, v: 0, lx: 0, got: new Set(), spin: 0, slow: 0, flags: 0, grassT: 0, ang: 0, puffs: [], puffT: 0, steerNow: 0 }));
    let time = 0;
    const view = (i) => (n === 1 ? { x0: 0, w: A.W } : { x0: i * A.W / 2, w: A.W / 2 });
    const roadW = (v) => Math.min(v.w * 0.34, 210);
    const center = (v, d) => v.x0 + v.w / 2 + Math.sin((d + seed) / 900) * v.w * 0.18 * cfg.curve + Math.sin((d + seed) / 370) * v.w * 0.06 * cfg.curve;
    const carY = () => A.H * 0.76;

    return {
      update(dt) {
        const { H } = A;
        time += dt;
        for (const p of A.players) {
          const s = st.get(p), v = view(s.i), rw = roadW(v);
          p.takeFire();
          const play = A.phase === "play";
          const vmin = H * 0.42 * cfg.vmax * k, vmax = H * 1.15 * cfg.vmax * k;
          const roadC = center(v, s.dist);
          const off = Math.abs(v.x0 + v.w / 2 + s.lx - roadC) > rw + 6;
          let target = play ? (p.gas ? vmax : vmin) : 0;
          if (off) target = Math.min(target, H * 0.35 * k);
          if (s.slow > 0) target *= 0.35;
          s.v += (target - s.v) * Math.min(1, dt * (target > s.v ? 1.6 : 3));
          s.spin = Math.max(0, s.spin - dt); s.slow = Math.max(0, s.slow - dt);
          const steer = s.spin > 0 ? 0 : p.steer * steerK;
          s.steerNow += (steer - s.steerNow) * Math.min(1, dt * 10);
          s.ang += (steer * 0.45 - s.ang) * Math.min(1, dt * 8);
          s.lx += steer * v.w * 0.75 * (0.45 + 0.55 * Math.min(1, s.v / (H * 0.8))) * dt;
          s.lx = Math.max(-v.w / 2 + 30, Math.min(v.w / 2 - 30, s.lx));
          const before = s.dist; s.dist += s.v * dt; s.wheelT = (s.wheelT || 0) + s.v * dt * 0.08;
          s.puffT -= dt;
          if (play && s.v > 10 && s.puffT <= 0) {
            s.puffT = p.gas ? 0.06 : 0.16;
            const v2 = view(s.i), bx = v2.x0 + v2.w / 2 + s.lx;
            for (const ex of [-8, 8]) s.puffs.push({ x: bx + ex + rand(-2, 2), y: carY() + 50, t: 0, c: p.gas ? "#ffcf8a" : "#e8e8ee" });
          }
          for (const d of s.puffs) { d.t += dt; d.y += s.v * dt; }
          s.puffs = s.puffs.filter((d) => d.t < 0.7);
          if (!play) continue;
          if (off) { s.grassT -= dt; if (s.grassT <= 0) { s.grassT = 0.35; p.vib(25); } }
          // 깃발
          if (Math.floor(s.dist / FLAG) > Math.floor(before / FLAG)) {
            s.flags++; A.score(p, 20, v.x0 + v.w / 2 + s.lx, carY() - 70, "🏁 +20"); A.sfx.ring(); A.vib(p, 60);
          }
          const cx = v.x0 + v.w / 2 + s.lx;
          for (let k = 0; k < track.length; k++) {
            const it = track[k];
            if (it.d < s.dist - 60) continue; if (it.d > s.dist + 60) break;
            if (s.got.has(k)) continue;
            const ix = center(v, it.d) + it.off * rw;
            if (Math.abs(ix - cx) < 40 && Math.abs(it.d - s.dist) < 44) {
              s.got.add(k);
              if (it.kind === "coin") { A.score(p, 10, ix, carY() - 50, null); A.sfx.coin(); A.vib(p, 20); A.fx.sparkle(ix, carY() - 30, 6); }
              else if (it.kind === "star") { A.score(p, 30, ix, carY() - 50, null); A.sfx.star(); A.vib(p, 70); A.fx.burst(ix, carY() - 30, ["#ffd23f", "#fff", "#ff8fd8", "#7be37b"], 18, 260, 7); }
              else if (it.kind === "cone") { s.spin = 0.7; s.slow = 0.9; A.sfx.bump(); A.vib(p, 220); A.fx.pop(ix, carY() - 60, "앗! 꼬깔", "#ff8a3d", 0.9); }
              else { s.slow = 0.5; A.sfx.splash(); A.vib(p, 80); A.fx.burst(ix, carY(), ["#6fc3ff", "#bfe6ff"], 12, 200, 6); }
            }
          }
        }
      },
      draw(g) {
        const { W, H } = A, cy = carY();
        const lead = n > 1 && A.players[0].total !== A.players[1].total ? (A.players[0].total > A.players[1].total ? A.players[0] : A.players[1]) : null;
        for (const p of A.players) {
          const s = st.get(p), v = view(s.i), rw = roadW(v);
          g.save(); g.beginPath(); g.rect(v.x0, 0, v.w, H); g.clip();
          // 줄무늬 잔디
          const grassA = ri === 2 ? "#aee694" : "#93df82", grassB = ri === 2 ? "#a0dd86" : "#86d676";
          for (let k = Math.floor((s.dist - H) / 110) - 1; k < (s.dist + H) / 110 + 1; k++) {
            const y = cy - (k * 110 - s.dist);
            g.fillStyle = ((k % 2) + 2) % 2 ? grassA : grassB; g.fillRect(v.x0, y - 110, v.w, 111);
          }
          // 풀밭 장식 (꽃·나무)
          for (let k = Math.floor((s.dist - H) / 140); k < (s.dist + H) / 140; k++) {
            const d = k * 140, y = cy - (d - s.dist); if (y < -40 || y > H + 40) continue;
            const side = k % 2 ? 1 : -1, c = center(v, d), x = c + side * (rw + 40 + ((k * 53) % 60));
            if (x < v.x0 - 30 || x > v.x0 + v.w + 30) continue;
            if (k % 3 === 0) emoji(g, "🌳", x, y, 42); else { g.fillStyle = ["#ff8fd8", "#fff", "#ffd23f"][k % 3]; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); }
          }
          // 길
          const step = 6, rainbow = ["#ff5d73", "#ffb63d", "#ffe14d", "#7be37b", "#3fa2ff", "#b98cff"];
          for (let y = -step; y < H + step; y += step) {
            const d = s.dist + (cy - y), c = center(v, d);
            g.fillStyle = ri === 2 ? rainbow[Math.floor(d / 40) % 6 < 0 ? 0 : Math.floor(d / 40) % 6] : Math.floor(d / 40) % 2 ? "#ff5d73" : "#fff";
            g.fillRect(c - rw - 10, y, 10, step + 1); g.fillRect(c + rw, y, 10, step + 1);
            const rg = g.createLinearGradient(c - rw, 0, c + rw, 0);
            rg.addColorStop(0, "#5d6178"); rg.addColorStop(0.5, "#747992"); rg.addColorStop(1, "#5d6178");
            g.fillStyle = rg; g.fillRect(c - rw, y, rw * 2, step + 1);
            if (Math.floor(d / 50) % 2) { g.fillStyle = "#fff"; g.fillRect(c - 3, y, 6, step + 1); }
          }
          // 깃발 아치
          for (let k = Math.floor(s.dist / FLAG); k <= Math.floor((s.dist + H) / FLAG) + 1; k++) {
            const d = k * FLAG, y = cy - (d - s.dist); if (y < -60 || y > H + 20 || k === 0) continue;
            const c = center(v, d);
            g.fillStyle = "#fff"; g.fillRect(c - rw, y - 4, rw * 2, 8);
            for (let x = c - rw; x < c + rw; x += 16) { g.fillStyle = Math.floor((x - c) / 16) % 2 ? "#3a2c5a" : "#fff"; g.fillRect(x, y - 4, 8, 4); g.fillRect(x + 8, y, 8, 4); }
            emoji(g, "🏁", c - rw - 4, y - 18, 30); emoji(g, "🏁", c + rw + 4, y - 18, 30);
          }
          // 물건
          for (let k = 0; k < track.length; k++) {
            const it = track[k]; if (it.d < s.dist - H * 0.4) continue; if (it.d > s.dist + H) break;
            if (s.got.has(k) && it.kind !== "puddle") continue;
            const y = cy - (it.d - s.dist), x = center(v, it.d) + it.off * rw;
            if (it.kind === "coin") {
              const sq = Math.abs(Math.cos(time * 5 + k));
              g.fillStyle = "#ffd23f"; g.strokeStyle = "#e0a800"; g.lineWidth = 3;
              g.beginPath(); g.ellipse(x, y, 15 * sq + 3, 15, 0, 0, TAU); g.fill(); g.stroke();
            } else if (it.kind === "star") star(g, x, y, 22, "#ffd23f", time * 2);
            else if (it.kind === "cone") cone(g, x, y, 1);
            else { g.fillStyle = "rgba(90,170,255,.75)"; g.beginPath(); g.ellipse(x, y, 34, 18, 0, 0, TAU); g.fill(); }
          }
          const cx0 = v.x0 + v.w / 2 + s.lx, boost = p.gas && A.phase === "play" && s.slow <= 0;
          // 속도선 (가속 중)
          if (boost) {
            g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 3; g.lineCap = "round";
            for (let k = 0; k < 5; k++) {
              const lx = cx0 + (k - 2) * 22 + ((k * 37) % 9), ly = ((time * 900 + k * 130) % (H * 0.5));
              const yy = cy + 60 + ly * 0.6; if (yy > H) continue;
              g.beginPath(); g.moveTo(lx, yy); g.lineTo(lx, yy + 26 + (k % 2) * 14); g.stroke();
            }
          }
          // 배기 연기
          for (const d of s.puffs) { g.globalAlpha = Math.max(0, 1 - d.t / 0.7) * 0.6; g.fillStyle = d.c; g.beginPath(); g.arc(d.x, d.y, 4 + d.t * 16, 0, TAU); g.fill(); }
          g.globalAlpha = 1;
          car(g, cx0, cy, Math.min(W, H) / 440, p.color, p.dark, s.ang, time, s.spin, { boost, steer: s.steerNow || 0, wheelT: s.wheelT || 0, label: p.label.replace("P", "") });
          if (lead === p) emoji(g, "👑", v.x0 + v.w / 2 + s.lx, cy - 62, 32);
          else if (n > 1 || A.phase !== "play") tag(g, v.x0 + v.w / 2 + s.lx, cy - 62, p.label, p.color);
          // 운전대 표시 (얼마나 돌렸는지)
          const wx = v.x0 + v.w - 52, wy = H - 52;
          g.save(); g.translate(wx, wy); g.rotate(p.steer * 0.9);
          g.strokeStyle = "#fff"; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.stroke();
          g.strokeStyle = p.color; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.stroke();
          g.beginPath(); g.moveTo(-30, 0); g.lineTo(30, 0); g.moveTo(0, 0); g.lineTo(0, 30); g.stroke();
          g.restore();
          if (p.gas && A.phase === "play") tag(g, wx, wy - 48, "부릉!", p.color, 15);
          g.restore();
        }
        if (n > 1) { g.fillStyle = "#fff"; g.fillRect(W / 2 - 3, 0, 6, H); }
      },
    };
  },
};
