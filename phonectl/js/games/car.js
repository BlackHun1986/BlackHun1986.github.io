// 4. 자동차 운전: 핸드폰을 운전대처럼 잡고 돌려서 운전! 버튼(또는 앞으로 기울이기)이 가속. 둘이면 화면을 반씩 나눠 같은 길을 달려요.
import { TAU, rand, star, roundRect, tag, emoji } from "../draw.js";

function car(g, x, y, s, col, dark, ang, t, spin) {
  g.save(); g.translate(x, y); g.rotate(ang + (spin > 0 ? spin * 9 : 0)); g.scale(s, s);
  g.fillStyle = "rgba(0,0,0,.18)"; roundRect(g, -24, -36, 52, 80, 18); g.fill();
  g.fillStyle = "#333"; for (const [wx, wy] of [[-27, -22], [19, -22], [-27, 16], [19, 16]]) { roundRect(g, wx, wy, 9, 18, 4); g.fill(); }
  g.fillStyle = col; g.strokeStyle = "#fff"; g.lineWidth = 3; roundRect(g, -22, -40, 44, 80, 18); g.fill(); g.stroke();
  g.fillStyle = dark; roundRect(g, -17, -6, 34, 30, 10); g.fill();
  g.fillStyle = "#cdeeff"; roundRect(g, -15, -14, 30, 12, 6); g.fill();
  // 앞 얼굴
  g.fillStyle = "#fff"; g.beginPath(); g.arc(-9, -29, 6, 0, TAU); g.arc(9, -29, 6, 0, TAU); g.fill();
  g.fillStyle = "#3a2c5a"; g.beginPath(); g.arc(-9, -30, 3, 0, TAU); g.arc(9, -30, 3, 0, TAU); g.fill();
  g.strokeStyle = "#3a2c5a"; g.lineWidth = 2; g.beginPath(); g.arc(0, -24, 5, 0.3, Math.PI - 0.3); g.stroke();
  g.fillStyle = "#ffd23f"; g.beginPath(); g.arc(-15, -37, 3.5, 0, TAU); g.arc(15, -37, 3.5, 0, TAU); g.fill();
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
    A.players.forEach((p, i) => st.set(p, { i, dist: 0, v: 0, lx: 0, got: new Set(), spin: 0, slow: 0, flags: 0, grassT: 0, ang: 0 }));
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
          s.ang += (steer * 0.45 - s.ang) * Math.min(1, dt * 8);
          s.lx += steer * v.w * 0.75 * (0.45 + 0.55 * Math.min(1, s.v / (H * 0.8))) * dt;
          s.lx = Math.max(-v.w / 2 + 30, Math.min(v.w / 2 - 30, s.lx));
          const before = s.dist; s.dist += s.v * dt;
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
          g.fillStyle = ri === 2 ? "#a7e08f" : "#8fdc7f"; g.fillRect(v.x0, 0, v.w, H);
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
            g.fillStyle = "#6b6f86"; g.fillRect(c - rw, y, rw * 2, step + 1);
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
          car(g, v.x0 + v.w / 2 + s.lx, cy, Math.min(W, H) / 520, p.color, p.dark, s.ang, time, s.spin);
          if (s.slow <= 0 && s.v > H * 0.9) { g.fillStyle = "rgba(255,255,255,.6)"; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(v.x0 + v.w / 2 + s.lx + rand(-14, 14), cy + 50 + k * 10, 5 - k, 0, TAU); g.fill(); } }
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
