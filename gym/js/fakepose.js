// 막대 인형 자세 만들기 (화면 좌표, 33개 관절점).
// - 나처럼 해봐라: 포즈 카드 그림 + 목표 자세
// - 디버그/테스트: 카메라 없이 가짜 사람 자세를 넣어 게임 로직 확인 (__gym.fake)
// 각도: 0 = 아래, +90 = 화면 오른쪽, -90 = 화면 왼쪽, ±180 = 위.
// 화면 왼쪽 팔/다리 = 사람의 왼쪽 관절(11,13,15,23,25,27) (거울 화면이므로).

const rad = (d) => (d * Math.PI) / 180;
const dir = (a) => ({ x: Math.sin(rad(a)), y: Math.cos(rad(a)) });

export const STAND = { sl: [0, 0], sr: [0, 0], ll: [-6, -3], lr: [6, 3] };

// spec: { sl:[윗팔,아랫팔], sr:[..], ll:[허벅지,종아리], lr:[..] }, place: { cx, footY, h, jump }
export function makePose(spec, { cx, footY, h, jump = 0 }) {
  const s = { ...STAND };
  for (const k of ["sl", "sr", "ll", "lr"]) if (spec && spec[k]) s[k] = spec[k];
  const L = {
    sh: 0.105 * h, hip: 0.065 * h, ua: 0.15 * h, fa: 0.14 * h, hand: 0.045 * h,
    th: 0.235 * h, sn: 0.235 * h, torso: 0.31 * h, neck: 0.12 * h,
  };
  const legY = (th, sn) => L.th * dir(th).y + L.sn * dir(sn).y;
  const hipDrop = Math.max(legY(s.ll[0], s.ll[1]), legY(s.lr[0], s.lr[1]));
  const hipY = footY - hipDrop - jump;
  const hipL = { x: cx - L.hip, y: hipY };
  const hipR = { x: cx + L.hip, y: hipY };
  const shY = hipY - L.torso;
  const shL = { x: cx - L.sh, y: shY };
  const shR = { x: cx + L.sh, y: shY };
  const nose = { x: cx, y: shY - L.neck };
  const pts = new Array(33);
  const put = (i, p) => (pts[i] = { x: p.x, y: p.y, v: 1 });
  const add = (p, a, len) => ({ x: p.x + dir(a).x * len, y: p.y + dir(a).y * len });
  put(0, nose);
  for (const [i, dx, dy] of [[1, -0.02, -0.02], [2, -0.03, -0.02], [3, -0.04, -0.02], [4, 0.02, -0.02], [5, 0.03, -0.02], [6, 0.04, -0.02], [7, -0.06, -0.01], [8, 0.06, -0.01], [9, -0.015, 0.02], [10, 0.015, 0.02]]) put(i, { x: nose.x + dx * h, y: nose.y + dy * h });
  put(11, shL); put(12, shR);
  const arm = (sh, [ua, fa], ie, iw, ip, ii, it) => {
    const e = add(sh, ua, L.ua);
    const w = add(e, fa, L.fa);
    put(ie, e); put(iw, w);
    put(ip, add(w, fa - 12, L.hand)); put(ii, add(w, fa + 12, L.hand)); put(it, add(w, fa + 30, L.hand * 0.7));
  };
  arm(shL, s.sl, 13, 15, 17, 19, 21);
  arm(shR, s.sr, 14, 16, 18, 20, 22);
  put(23, hipL); put(24, hipR);
  const leg = (hp, [th, sn], ik, ia, ihl, ift, side) => {
    const k = add(hp, th, L.th);
    const a = add(k, sn, L.sn);
    put(ik, k); put(ia, a);
    put(ihl, { x: a.x - side * 0.01 * h, y: a.y + 0.015 * h }); put(ift, { x: a.x + side * 0.04 * h, y: a.y + 0.02 * h });
  };
  leg(hipL, s.ll, 25, 27, 29, 31, -1);
  leg(hipR, s.lr, 26, 28, 30, 32, 1);
  return pts;
}

// ---------- 자세 비교 (나처럼 해봐라) ----------
const SEGS = [
  // [이름, 시작, 끝, 가중치]
  ["sl.ua", 11, 13, 1.3], ["sl.fa", 13, 15, 1.0], ["sr.ua", 12, 14, 1.3], ["sr.fa", 14, 16, 1.0],
  ["ll.th", 23, 25, 0.8], ["ll.sn", 25, 27, 0.6], ["lr.th", 24, 26, 0.8], ["lr.sn", 26, 28, 0.6],
];
const JOINTS = [
  // 관절 안쪽 각도: [가운데, 한쪽, 다른쪽, 가중치]  (어깨, 팔꿈치, 엉덩이, 무릎)
  [11, 23, 13, 1.0], [12, 24, 14, 1.0], [13, 11, 15, 0.8], [14, 12, 16, 0.8],
  [23, 11, 25, 0.6], [24, 12, 26, 0.6], [25, 23, 27, 0.5], [26, 24, 28, 0.5],
];
function segAngle(P, a, b) {
  return (Math.atan2(P[b].x - P[a].x, P[b].y - P[a].y) * 180) / Math.PI;
}
function jointAngle(P, c, a, b) {
  const v1 = { x: P[a].x - P[c].x, y: P[a].y - P[c].y };
  const v2 = { x: P[b].x - P[c].x, y: P[b].y - P[c].y };
  const d = Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y) || 1;
  return (Math.acos(Math.max(-1, Math.min(1, (v1.x * v2.x + v1.y * v2.y) / d))) * 180) / Math.PI;
}
const circDiff = (a, b) => { let d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
const part = (diff, full = 15, zero = 75) => Math.max(0, Math.min(1, 1 - (diff - full) / (zero - full)));

// 0~1 닮은 정도. 방향(70%) + 관절 각도(30%). 다리가 안 보이면 다리는 빼고 계산.
export function similarity(P, T, { legs = true } = {}) {
  if (!P || !T) return 0;
  const lw = legs ? 1 : 0.2; // 다리가 그냥 서 있는 포즈면 다리 비중을 낮춰요 (팔이 중요)
  const vis = (i) => P[i].v > 0.45;
  let ws = 0, s = 0;
  for (const [, a, b, w0] of SEGS) {
    const w = a >= 23 ? w0 * lw : w0;
    if (!vis(a) || !vis(b)) { if (a < 23) { ws += w; } continue; } // 팔이 안 보이면 0점 처리, 다리는 생략
    ws += w;
    s += w * part(circDiff(segAngle(P, a, b), segAngle(T, a, b)));
  }
  const dirScore = ws ? s / ws : 0;
  ws = 0; s = 0;
  for (const [c, a, b, w0] of JOINTS) {
    const w = c >= 23 ? w0 * lw : w0;
    if (!vis(c) || !vis(a) || !vis(b)) continue;
    ws += w;
    s += w * part(Math.abs(jointAngle(P, c, a, b) - jointAngle(T, c, a, b)), 15, 70);
  }
  const jointScore = ws ? s / ws : dirScore;
  return dirScore * 0.7 + jointScore * 0.3;
}

// 실제 사람 관절점 → 자세 spec (대장 따라하기에서 대장 포즈 저장)
// 다리가 기본 서 있기와 다른 포즈인지
export function legsActive(spec) {
  const d = (a, b) => Math.abs(a - b);
  const ll = spec.ll || STAND.ll, lr = spec.lr || STAND.lr;
  return d(ll[0], STAND.ll[0]) > 12 || d(ll[1], STAND.ll[1]) > 12 || d(lr[0], STAND.lr[0]) > 12 || d(lr[1], STAND.lr[1]) > 12;
}

export function specFromPose(P) {
  const a = (i, j) => Math.round(segAngle(P, i, j));
  const legOk = P[25].v > 0.45 && P[26].v > 0.45 && P[27].v > 0.45 && P[28].v > 0.45;
  return {
    sl: [a(11, 13), a(13, 15)], sr: [a(12, 14), a(14, 16)],
    ll: legOk ? [a(23, 25), a(25, 27)] : STAND.ll, lr: legOk ? [a(24, 26), a(26, 28)] : STAND.lr,
  };
}

// 귀여운 막대 인형 그리기 (포즈 카드)
export function drawFigure(g, P, color = "#ff8a3d", { face = true, glow = false } = {}) {
  const h = Math.hypot(P[0].x - (P[27].x + P[28].x) / 2, P[0].y - (P[27].y + P[28].y) / 2) || 100;
  const lw = Math.max(5, h * 0.075);
  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";
  if (glow) { g.shadowColor = color; g.shadowBlur = 14; }
  g.strokeStyle = color;
  g.lineWidth = lw;
  const line = (...ids) => { g.beginPath(); g.moveTo(P[ids[0]].x, P[ids[0]].y); for (const i of ids.slice(1)) g.lineTo(P[i].x, P[i].y); g.stroke(); };
  const neck = { x: (P[11].x + P[12].x) / 2, y: (P[11].y + P[12].y) / 2 };
  const hipM = { x: (P[23].x + P[24].x) / 2, y: (P[23].y + P[24].y) / 2 };
  g.beginPath(); g.moveTo(neck.x, neck.y); g.lineTo(hipM.x, hipM.y); g.stroke();
  line(11, 12); line(23, 24);
  line(11, 13, 15); line(12, 14, 16); line(23, 25, 27); line(24, 26, 28);
  // 손발 동그라미
  g.fillStyle = color;
  for (const i of [15, 16, 27, 28]) { g.beginPath(); g.arc(P[i].x, P[i].y, lw * 0.75, 0, 7); g.fill(); }
  // 머리
  const hr = h * 0.11;
  const hc = { x: P[0].x, y: P[0].y - hr * 0.2 };
  g.beginPath(); g.arc(hc.x, hc.y, hr, 0, 7); g.fill();
  g.shadowBlur = 0;
  if (face) {
    g.fillStyle = "#fff";
    g.beginPath(); g.arc(hc.x - hr * 0.35, hc.y - hr * 0.1, hr * 0.18, 0, 7); g.arc(hc.x + hr * 0.35, hc.y - hr * 0.1, hr * 0.18, 0, 7); g.fill();
    g.fillStyle = "#2b2240";
    g.beginPath(); g.arc(hc.x - hr * 0.35, hc.y - hr * 0.08, hr * 0.09, 0, 7); g.arc(hc.x + hr * 0.35, hc.y - hr * 0.08, hr * 0.09, 0, 7); g.fill();
    g.strokeStyle = "#2b2240"; g.lineWidth = Math.max(2, hr * 0.1);
    g.beginPath(); g.arc(hc.x, hc.y + hr * 0.2, hr * 0.3, 0.2, Math.PI - 0.2); g.stroke();
    g.fillStyle = "rgba(255,120,150,.6)";
    g.beginPath(); g.arc(hc.x - hr * 0.6, hc.y + hr * 0.25, hr * 0.13, 0, 7); g.arc(hc.x + hr * 0.6, hc.y + hr * 0.25, hr * 0.13, 0, 7); g.fill();
  }
  g.restore();
}

// 사람 관절점을 굵은 선으로 (플레이어 자신 보기)
export function drawSkeleton(g, P, color, width = 8) {
  g.save();
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = "round"; g.globalAlpha = 0.75;
  for (const [a, b] of [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]]) {
    if (P[a].v < 0.4 || P[b].v < 0.4) continue;
    g.beginPath(); g.moveTo(P[a].x, P[a].y); g.lineTo(P[b].x, P[b].y); g.stroke();
  }
  g.restore();
}

// 상체(0~22번 점)를 엉덩이 가운데 기준으로 기울이기. deg > 0 이면 어깨가 화면 오른쪽으로 (허리 옆으로 굽히기 흉내)
export function tiltPose(P, deg) {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const hx = (P[23].x + P[24].x) / 2, hy = (P[23].y + P[24].y) / 2;
  for (let i = 0; i <= 22; i++) {
    const dx = P[i].x - hx, dy = P[i].y - hy;
    P[i] = { ...P[i], x: hx + dx * c - dy * s, y: hy + dx * s + dy * c };
  }
  return P;
}
