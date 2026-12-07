// 그리기 도우미 (공용)
export function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export function bubble(g, x, y, text, color, H) {
  g.save();
  const CW = g.canvas.width / (g.getTransform().a || 1);
  let fs = Math.round(Math.min(H * 0.045, CW * 0.055));
  g.font = `${fs}px Jua, sans-serif`;
  const maxW = CW * 0.94;
  let w = g.measureText(text).width + 40;
  if (w > maxW) { fs = Math.floor(fs * (maxW - 40) / (w - 40)); g.font = `${fs}px Jua, sans-serif`; w = maxW; }
  x = Math.max(w / 2 + 4, Math.min(CW - w / 2 - 4, x)); // 화면 밖으로 안 나가게
  g.fillStyle = color; const bh = Math.min(H * 0.08, fs * 1.9); rr(g, x - w / 2, y - bh / 2, w, bh, bh / 2); g.fill();
  g.fillStyle = "#2b2240"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, x, y + 1);
  g.restore();
}
export function floatText(g, f, size) {
  // f: { text, x, y, t, life, color }
  g.save();
  g.globalAlpha = Math.max(0, 1 - f.t / f.life);
  g.font = `${Math.round(size)}px Jua, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineWidth = 5; g.strokeStyle = "rgba(0,0,0,.5)";
  const y = f.y - f.t * 50;
  g.strokeText(f.text, f.x, y); g.fillStyle = f.color; g.fillText(f.text, f.x, y);
  g.restore();
}
export function emoji(g, ch, x, y, size, { flip = false, base = "middle" } = {}) {
  g.save();
  g.translate(x, y);
  if (flip) g.scale(-1, 1);
  g.font = `${Math.round(size)}px sans-serif`; g.textAlign = "center"; g.textBaseline = base;
  g.fillText(ch, 0, 0);
  g.restore();
}
