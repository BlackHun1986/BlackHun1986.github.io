// 시작 가이드: 몸 모양 실루엣을 그리고, 사람이 그 안에 잘 들어왔는지 확인해요.
// 1P: 가운데 실루엣 1개, 2P: 왼쪽/오른쪽 실루엣 2개 (둘이 할 땐 조금 더 뒤로).

export function guideLayout(mode, W, H) {
  const portrait = H > W * 1.05;
  if (mode === 2) {
    const h = Math.min(H * (portrait ? 0.46 : 0.7), W * 0.78); // 두 실루엣이 겹치지 않게
    const top = portrait ? H * 0.3 : H * 0.17;
    return [
      { cx: W * 0.27, top, h },
      { cx: W * 0.73, top, h },
    ];
  }
  const h = H * (portrait ? 0.6 : 0.8);
  const top = portrait ? H * 0.22 : H * 0.11;
  return [{ cx: W / 2, top, h }];
}

// 게임 크기 기준값: 플레이어 몸 크기에 맞춰 풍선 크기/속도를 정해요.
export function unitFor(mode, W, H) {
  return guideLayout(mode, W, H)[0].h / 0.8;
}

let off = null;
let offCtx = null;
function figurePath(c, g, widthBoost = 0) {
  const { cx, top, h } = g;
  const y = (f) => top + f * h;
  const x = (f) => cx + f * h;
  c.lineCap = "round";
  c.lineJoin = "round";
  // 머리
  c.beginPath();
  c.arc(cx, y(0.075), 0.072 * h + widthBoost / 2, 0, Math.PI * 2);
  c.fill();
  // 몸통
  c.lineWidth = 0.06 * h + widthBoost;
  c.beginPath();
  c.moveTo(x(-0.125), y(0.2));
  c.lineTo(x(0.125), y(0.2));
  c.lineTo(x(0.09), y(0.52));
  c.lineTo(x(-0.09), y(0.52));
  c.closePath();
  c.fill();
  c.stroke();
  // 목
  c.lineWidth = 0.06 * h + widthBoost;
  c.beginPath(); c.moveTo(cx, y(0.12)); c.lineTo(cx, y(0.2)); c.stroke();
  // 팔 (살짝 벌린 자세)
  c.lineWidth = 0.055 * h + widthBoost;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(x(s * 0.13), y(0.21));
    c.lineTo(x(s * 0.2), y(0.36));
    c.lineTo(x(s * 0.25), y(0.5));
    c.stroke();
    c.beginPath(); c.arc(x(s * 0.255), y(0.52), 0.035 * h + widthBoost / 2, 0, Math.PI * 2); c.fill();
  }
  // 다리
  c.lineWidth = 0.07 * h + widthBoost;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(x(s * 0.06), y(0.52));
    c.lineTo(x(s * 0.075), y(0.75));
    c.lineTo(x(s * 0.085), y(0.96));
    c.lineTo(x(s * 0.13), y(0.97));
    c.stroke();
  }
}

// 실루엣 그리기: 반투명 안쪽 + 굵은 점선 느낌 외곽선
export function drawGuide(ctx, g, W, H, color, t) {
  if (!off || off.width !== ctx.canvas.width || off.height !== ctx.canvas.height) {
    off = document.createElement("canvas");
    off.width = ctx.canvas.width;
    off.height = ctx.canvas.height;
    offCtx = off.getContext("2d");
  }
  const dpr = ctx.canvas.width / W;
  const c = offCtx;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, off.width, off.height);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const o = Math.max(5, g.h * 0.016);
  c.globalCompositeOperation = "source-over";
  c.fillStyle = color;
  c.strokeStyle = color;
  figurePath(c, g, o * 2);
  c.globalCompositeOperation = "destination-out";
  c.fillStyle = "#000";
  c.strokeStyle = "#000";
  figurePath(c, g, 0);
  c.globalCompositeOperation = "source-over";
  c.globalAlpha = 0.16 + 0.06 * Math.sin(t * 4);
  c.fillStyle = color;
  c.strokeStyle = color;
  figurePath(c, g, 0);
  c.globalAlpha = 1;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.shadowColor = color;
  ctx.shadowBlur = 18 * dpr;
  ctx.drawImage(off, 0, 0);
  ctx.restore();
}

// 큰 화살표 (왼쪽/오른쪽으로 움직이라는 표시)
export function drawArrow(ctx, x, y, dir, size, color, t) {
  const bob = Math.sin(t * 8) * size * 0.15 * dir;
  ctx.save();
  ctx.translate(x + bob, y);
  ctx.scale(dir, 1);
  ctx.fillStyle = color;
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = Math.max(3, size * 0.08);
  ctx.beginPath();
  ctx.moveTo(size * 0.6, 0);
  ctx.lineTo(0, -size * 0.55);
  ctx.lineTo(0, -size * 0.22);
  ctx.lineTo(-size * 0.6, -size * 0.22);
  ctx.lineTo(-size * 0.6, size * 0.22);
  ctx.lineTo(0, size * 0.22);
  ctx.lineTo(0, size * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export const HINTS = {
  none: { icon: "🙋", text: "실루엣 안으로 들어와요", speak: "화면 속 사람 모양 안으로 들어와 볼까요?", color: "#ff6b6b" },
  back: { icon: "👣", text: "뒤로 한 걸음!", speak: "뒤로 한 걸음 가 볼까요?", color: "#ffb03b" },
  forward: { icon: "🚶", text: "앞으로 한 걸음!", speak: "앞으로 한 걸음 와 볼까요?", color: "#ffb03b" },
  left: { icon: "⬅️", text: "이쪽으로 조금!", speak: "화살표 쪽으로 조금 가 볼까요?", color: "#ffb03b" },
  right: { icon: "➡️", text: "이쪽으로 조금!", speak: "화살표 쪽으로 조금 가 볼까요?", color: "#ffb03b" },
  arms: { icon: "🙌", text: "두 손이 보이게!", speak: "두 손이 보이게 해 볼까요?", color: "#ffb03b" },
  ok: { icon: "👍", text: "좋아요! 그대로!", speak: "좋아요, 그대로 있어요!", color: "#3ddc84" },
};

// 한 사람이 가이드 g 안에 잘 들어왔는지 확인 → "ok" 또는 힌트 이름
export function checkAlign(pl, g, W, H) {
  if (!pl || !pl.present || !pl.pts) return "none";
  const P = pl.pts;
  const on = (i, m = 0.01) => P[i].v > 0.5 && P[i].x > -W * m && P[i].x < W * (1 + m) && P[i].y > -H * m && P[i].y < H * (1 + m);
  if (!on(0) || !on(11) || !on(12)) {
    // 몸의 일부만 보임: 아주 가까이 있거나 화면 밖
    if (P[11].v > 0.5 && P[12].v > 0.5 && Math.abs(P[11].x - P[12].x) > g.h * 0.4) return "back";
    return "none";
  }
  const sx = (P[11].x + P[12].x) / 2;
  const sy = (P[11].y + P[12].y) / 2;
  const headTop = P[0].y - Math.max(0, sy - P[0].y) * 0.75;
  if (headTop < -H * 0.02) return "back";
  const hipsOn = on(23) && on(24);
  const kneeOn = on(25, 0.02) || on(26, 0.02);
  if (!hipsOn || !kneeOn) {
    // 무릎이 안 보이면 너무 가까워요
    return "back";
  }
  const hipY = (P[23].y + P[24].y) / 2;
  const kneeY = Math.max(on(25, 0.02) ? P[25].y : -1e9, on(26, 0.02) ? P[26].y : -1e9);
  const ankOn = on(27, 0.03) || on(28, 0.03);
  const feetY = ankOn
    ? Math.max(on(27, 0.03) ? P[27].y : -1e9, on(28, 0.03) ? P[28].y : -1e9)
    : kneeY + (kneeY - hipY) * 0.95;
  const bodyH = feetY - headTop;
  const ratio = bodyH / g.h;
  if (ratio > 1.22) return "back";
  if (ratio < 0.68) return "forward";
  const dx = (sx - g.cx) / g.h;
  if (dx > 0.16) return "left"; // 화면 왼쪽으로 가야 함 (거울 화면 기준)
  if (dx < -0.16) return "right";
  if (!(on(15, 0.02) && on(16, 0.02))) return "arms";
  return "ok";
}
