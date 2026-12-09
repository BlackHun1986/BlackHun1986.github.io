// 그림 도우미: 별, 풍선, 구름(심술 구름), 조준점, 점수 팝업·반짝이 효과
export const TAU = Math.PI * 2;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function star(g, x, y, r, fill = "#ffd23f", rot = 0, stroke = "#fff") {
  g.save(); g.translate(x, y); g.rotate(rot); g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.48 : r;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath(); g.fillStyle = fill; g.fill();
  if (stroke) { g.lineWidth = Math.max(2, r * 0.1); g.strokeStyle = stroke; g.lineJoin = "round"; g.stroke(); }
  // 귀여운 눈
  g.fillStyle = "#4a3500";
  g.beginPath(); g.arc(-r * 0.18, -r * 0.05, r * 0.07, 0, TAU); g.arc(r * 0.18, -r * 0.05, r * 0.07, 0, TAU); g.fill();
  g.restore();
}
export function balloon(g, x, y, r, col, t = 0) {
  g.save(); g.translate(x, y);
  g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, r * 1.15); g.quadraticCurveTo(r * 0.3 * Math.sin(t * 3), r * 1.8, 0, r * 2.4); g.stroke();
  g.fillStyle = col;
  g.beginPath(); g.ellipse(0, 0, r, r * 1.15, 0, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(-r * 0.15, r * 1.25); g.lineTo(r * 0.15, r * 1.25); g.lineTo(0, r * 1.08); g.fill();
  g.fillStyle = "rgba(255,255,255,.45)";
  g.beginPath(); g.ellipse(-r * 0.38, -r * 0.45, r * 0.18, r * 0.3, -0.5, 0, TAU); g.fill();
  g.restore();
}
export function cloudShape(g, x, y, r, col) {
  g.fillStyle = col; g.beginPath();
  g.arc(x - r * 0.6, y + r * 0.1, r * 0.55, 0, TAU);
  g.arc(x, y - r * 0.2, r * 0.7, 0, TAU);
  g.arc(x + r * 0.62, y + r * 0.08, r * 0.52, 0, TAU);
  g.rect(x - r * 0.9, y, r * 1.8, r * 0.55);
  g.fill();
}
// 심술 구름 (폭탄 대신): 찡그린 얼굴 + 작은 번개
export function grumpyCloud(g, x, y, r, t = 0) {
  g.save();
  const wob = Math.sin(t * 8) * r * 0.03;
  cloudShape(g, x, y + wob, r, "#7d86a8");
  cloudShape(g, x, y - r * 0.06 + wob, r * 0.92, "#97a0c2");
  g.fillStyle = "#2b2f45"; g.strokeStyle = "#2b2f45"; g.lineWidth = Math.max(2, r * 0.07); g.lineCap = "round";
  g.beginPath(); g.moveTo(x - r * 0.42, y - r * 0.28); g.lineTo(x - r * 0.12, y - r * 0.16); g.moveTo(x + r * 0.42, y - r * 0.28); g.lineTo(x + r * 0.12, y - r * 0.16); g.stroke();
  g.beginPath(); g.arc(x - r * 0.25, y - r * 0.02, r * 0.08, 0, TAU); g.arc(x + r * 0.25, y - r * 0.02, r * 0.08, 0, TAU); g.fill();
  g.beginPath(); g.arc(x, y + r * 0.32, r * 0.2, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
  // 번개
  g.fillStyle = "#ffd23f";
  g.beginPath(); g.moveTo(x + r * 0.1, y + r * 0.55); g.lineTo(x - r * 0.12, y + r * 0.95); g.lineTo(x + r * 0.04, y + r * 0.92); g.lineTo(x - r * 0.06, y + r * 1.25); g.lineTo(x + r * 0.24, y + r * 0.82); g.lineTo(x + r * 0.06, y + r * 0.85); g.closePath(); g.fill();
  g.restore();
}
export function whiteCloud(g, x, y, r, a = 0.9) {
  g.save(); g.globalAlpha = a; cloudShape(g, x, y, r, "#fff"); g.restore();
}
// 조준점: 플레이어 색 고리 + 라벨
export function reticle(g, x, y, col, label, t = 0, r = 34) {
  g.save();
  g.lineWidth = 7; g.strokeStyle = "#fff";
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
  g.lineWidth = 4; g.strokeStyle = col;
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + t * 1.5;
    g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55); g.lineTo(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3);
    g.lineWidth = 7; g.strokeStyle = "#fff"; g.stroke(); g.lineWidth = 4; g.strokeStyle = col; g.stroke();
  }
  g.fillStyle = col; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill();
  if (label) { tag(g, x, y - r - 22, label, col); }
  g.restore();
}
export function tag(g, x, y, text, col, size = 18) {
  g.save();
  g.font = `${size}px Jua, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  const w = g.measureText(text).width + 16;
  g.fillStyle = col; roundRect(g, x - w / 2, y - size * 0.75, w, size * 1.5, size * 0.6); g.fill();
  g.fillStyle = "#fff"; g.fillText(text, x, y + 1);
  g.restore();
}
export function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export function emoji(g, ch, x, y, size, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(ch, 0, size * 0.05);
  g.restore();
}

// 점수 팝업 + 반짝이 조각
export const fx = {
  pops: [], parts: [],
  pop(x, y, text, col, scale = 1) { this.pops.push({ x, y, text, col, t: 0, scale }); },
  burst(x, y, col, n = 14, speed = 260, size = 7) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, s = speed * (0.4 + Math.random() * 0.8);
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, t: 0, life: 0.5 + Math.random() * 0.4, col: Array.isArray(col) ? pick(col) : col, r: size * (0.6 + Math.random() * 0.8) });
    }
  },
  sparkle(x, y, n = 8) { this.burst(x, y, ["#fff", "#ffd23f", "#ffe98a"], n, 200, 5); },
  clear() { this.pops.length = 0; this.parts.length = 0; },
  update(dt) {
    for (const p of this.pops) { p.t += dt; p.y -= 60 * dt; }
    this.pops = this.pops.filter((p) => p.t < 1);
    for (const p of this.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; }
    this.parts = this.parts.filter((p) => p.t < p.life);
    if (this.parts.length > 400) this.parts.splice(0, this.parts.length - 400);
  },
  draw(g) {
    for (const p of this.parts) {
      g.globalAlpha = Math.max(0, 1 - p.t / p.life); g.fillStyle = p.col;
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const p of this.pops) {
      const s = p.scale * (p.t < 0.15 ? 0.6 + p.t / 0.15 * 0.6 : 1.2 - Math.min(0.2, (p.t - 0.15)));
      g.globalAlpha = Math.max(0, 1 - Math.max(0, p.t - 0.6) / 0.4);
      g.font = `${Math.round(40 * s)}px Jua, sans-serif`;
      g.lineWidth = 7; g.strokeStyle = "#fff"; g.strokeText(p.text, p.x, p.y);
      g.fillStyle = p.col; g.fillText(p.text, p.x, p.y);
    }
    g.globalAlpha = 1;
  },
};
