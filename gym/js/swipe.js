// 손 속도 추적 (공용): 손마다 최근 위치 기록 → 속도(px/초). 아래로 휙(썰기), 위로 휙(뒤집기) 판정에 써요.
// 손 = 손목에서 팔꿈치 반대쪽으로 조금 더 나간 점. 디버그 마우스/터치 끌기도 손 하나로 쳐요.
export class HandSpeed {
  constructor() { this.hist = new Map(); }
  // 반환: slot → [{k, x, y, px, py, vx, vy}]
  update(players, nSlots, now) {
    const out = [];
    for (let s = 0; s < nSlots; s++) {
      const pl = players.list[s];
      const hands = [];
      if (pl.present && pl.pts) {
        const P = pl.pts;
        for (const [k, w, e] of [[0, 15, 13], [1, 16, 14]]) {
          if (P[w].v < 0.3) continue;
          const x = P[w].x + (P[w].x - P[e].x) * 0.3, y = P[w].y + (P[w].y - P[e].y) * 0.3;
          hands.push({ k, x, y });
        }
      }
      (pl.ptrHands || []).forEach((h, i) => hands.push({ k: 2 + i, x: h.x, y: h.y }));
      const res = [];
      for (const h of hands) {
        const key = s * 10 + h.k;
        let H = this.hist.get(key);
        if (!H || now - H[H.length - 1].t > 300) H = [];
        H.push({ t: now, x: h.x, y: h.y });
        while (H.length > 2 && now - H[0].t > 300) H.shift();
        this.hist.set(key, H);
        // 최근 0.12초쯤 사이 속도
        let o = H[0];
        for (const q of H) if (now - q.t >= 120) o = q;
        const dt = Math.max(16, now - o.t) / 1000;
        const prev = H.length > 1 ? H[H.length - 2] : H[0];
        res.push({ k: h.k, x: h.x, y: h.y, px: prev.x, py: prev.y, vx: (h.x - o.x) / dt, vy: (h.y - o.y) / dt });
      }
      // 안 보이는 손 기록은 지워요
      for (const key of [...this.hist.keys()]) if (Math.floor(key / 10) === s && !hands.some((h) => s * 10 + h.k === key)) this.hist.delete(key);
      out.push(res);
    }
    return out;
  }
}
// 점 c에서 선분 a-b까지 거리
export function segDist(ax, ay, bx, by, cx, cy) {
  const dx = bx - ax, dy = by - ay;
  const L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / L)) : 0;
  return Math.hypot(ax + dx * t - cx, ay + dy * t - cy);
}
