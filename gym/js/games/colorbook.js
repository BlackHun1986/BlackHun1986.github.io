// 색칠하기 캔버스: 고운 해상도(기기 픽셀) 마스크에 둥근 붓으로 칠하면, 그 자리만 그림 색이 드러나요.
// 바탕(흰 종이 + 연한 색 힌트) → 칠한 곳(색) → 검은 테두리 순서로 그려요. 경계가 매끈하고 칸이 보이지 않아요.
import { PICTURES, shapePath } from "./pictures.js";

const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

export class Colorer {
  constructor(pic) { this.pic = pic; this.S = 0; this.f = 0; this.last = [null, null]; }
  // S: 그림 반지름(CSS px), dpr: 기기 배율
  ensure(S, dpr) {
    if (this.S && Math.abs(S - this.S) < 2 && dpr === this.dpr) return;
    const old = this.mask, oldSize = this.size;
    this.S = S; this.dpr = dpr;
    this.size = Math.ceil(S * 2.25);
    const px = Math.min(1400, Math.round(this.size * dpr));
    this.k = px / this.size; // CSS px → 캔버스 px
    const X = (u) => this.size / 2 + u * S, Y = (v) => this.size / 2 + v * S;
    this.paths = this.pic.r.map((r) => ({ c: r.c, p: shapePath(r.d, X, Y, S) }));
    const lw = Math.max(2.5, S * 0.035);
    // 색칠된 그림
    this.colored = mk(px, px);
    let g = this.colored.getContext("2d"); g.scale(this.k, this.k);
    for (const r of this.paths) {
      const gr = g.createLinearGradient(0, 0, 0, this.size);
      gr.addColorStop(0, r.c); gr.addColorStop(1, r.c);
      g.fillStyle = r.c; g.fill(r.p);
      // 살짝 반짝이(위쪽 밝게)
      g.save(); g.clip(r.p); g.fillStyle = "rgba(255,255,255,.18)"; g.translate(0, -S * 0.06); g.fill(r.p); g.restore();
    }
    // 종이 + 힌트
    this.paper = mk(px, px);
    g = this.paper.getContext("2d"); g.scale(this.k, this.k);
    for (const r of this.paths) { g.fillStyle = "#fffdf7"; g.fill(r.p); }
    g.globalAlpha = 0.16; g.drawImage(this.colored, 0, 0, this.size, this.size); g.globalAlpha = 1;
    // 테두리 + 얼굴 같은 장식
    this.outline = mk(px, px);
    g = this.outline.getContext("2d"); g.scale(this.k, this.k);
    g.strokeStyle = "#3b2a4a"; g.lineWidth = lw; g.lineJoin = "round"; g.lineCap = "round";
    // 위에 그려지는 영역이 아래 테두리를 가려요 (순서대로 지우고 → 테두리)
    for (const r of this.paths) {
      g.save(); g.globalCompositeOperation = "destination-out"; g.fill(r.p); g.restore();
      g.stroke(r.p);
    }
    g.fillStyle = "#3b2a4a";
    for (const [u, v, rad] of this.pic.o || []) { g.beginPath(); g.arc(X(u), Y(v), rad * S, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(X(u) + rad * S * 0.35, Y(v) - rad * S * 0.35, rad * S * 0.35, 0, 7); g.fill(); g.fillStyle = "#3b2a4a"; }
    for (const line of this.pic.l || []) { g.beginPath(); line.forEach(([u, v], i) => (i ? g.lineTo(X(u), Y(v)) : g.moveTo(X(u), Y(v)))); g.stroke(); }
    // 칠한 곳 마스크
    this.mask = mk(px, px);
    this.mg = this.mask.getContext("2d", { willReadFrequently: true });
    if (old) this.mg.drawImage(old, 0, 0, px, px);
    this.mg.setTransform(this.k, 0, 0, this.k, 0, 0);
    this.comp = mk(px, px);
    // 얼마나 칠했나 볼 점들 (그림 안쪽만, 36×36)
    const t = mk(4, 4).getContext("2d");
    this.samples = [];
    const N = 36;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const u = -1.1 + (i + 0.5) * (2.2 / N), v = -1.1 + (j + 0.5) * (2.2 / N);
      if (this.paths.some((r) => t.isPointInPath(r.p, X(u), Y(v)))) this.samples.push({ u, v, on: false });
    }
    this.measure();
  }
  // 붓질: (x,y)는 그림 가운데 기준 CSS px. k: 손 번호(선 이어 그리기용)
  brush(k, x, y, rad) {
    const cx = this.size / 2 + x, cy = this.size / 2 + y;
    const g = this.mg;
    g.fillStyle = "#000"; g.strokeStyle = "#000"; g.lineCap = "round"; g.lineWidth = rad * 2;
    const L = this.last[k];
    if (L && Math.hypot(cx - L[0], cy - L[1]) < this.S * 0.9) { g.beginPath(); g.moveTo(L[0], L[1]); g.lineTo(cx, cy); g.stroke(); }
    g.beginPath(); g.arc(cx, cy, rad, 0, 7); g.fill();
    this.last[k] = [cx, cy];
  }
  lift(k) { this.last[k] = null; }
  fillAll() { this.mg.fillStyle = "#000"; this.mg.fillRect(0, 0, this.size, this.size); this.measure(); }
  measure() {
    const px = this.mask.width;
    const d = this.mg.getImageData(0, 0, px, px).data;
    let on = 0;
    for (const s of this.samples) {
      const x = Math.min(px - 1, Math.round((this.size / 2 + s.u * this.S) * this.k)), y = Math.min(px - 1, Math.round((this.size / 2 + s.v * this.S) * this.k));
      s.on = d[(y * px + x) * 4 + 3] > 100;
      if (s.on) on++;
    }
    this.f = this.samples.length ? on / this.samples.length : 0;
    return this.f;
  }
  draw(g, cx, cy) {
    const x = cx - this.size / 2, y = cy - this.size / 2;
    g.drawImage(this.paper, x, y, this.size, this.size);
    const c = this.comp.getContext("2d");
    c.globalCompositeOperation = "copy"; c.drawImage(this.colored, 0, 0);
    c.globalCompositeOperation = "destination-in"; c.drawImage(this.mask, 0, 0);
    c.globalCompositeOperation = "source-over";
    g.drawImage(this.comp, x, y, this.size, this.size);
    g.drawImage(this.outline, x, y, this.size, this.size);
  }
}

// 그림 순서: 섞어서 (2명이면 서로 다른 순서)
export function shuffledPictures() {
  const a = PICTURES.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
