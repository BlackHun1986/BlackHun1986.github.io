// 몸 동작 인식 (MediaPipe Pose Landmarker, 기기 안에서만 동작).
// - PoseTracker: 모델을 불러오고 영상 한 장면마다 사람(최대 2명) 관절점을 찾아요.
// - Players: 관절점을 화면 좌표(거울처럼 좌우 반전)로 바꾸고, 1P/2P 자리를 정하고, 손 위치를 계산해요.
// 다른 게임(예: 나처럼 해봐라)도 Players.list[i].pts 를 그대로 쓰면 돼요.

const LOCAL = {
  bundle: new URL("../vendor/mediapipe/vision_bundle.mjs", import.meta.url).href,
  wasm: new URL("../vendor/mediapipe/wasm", import.meta.url).href.replace(/\/$/, ""),
  model: new URL("../models/pose_landmarker_lite.task", import.meta.url).href,
};
const CDN = {
  bundle: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/vision_bundle.mjs",
  wasm: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm",
  model: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task",
};

// 관절 번호 (MediaPipe 33점)
export const LM = {
  nose: 0, lShoulder: 11, rShoulder: 12, lElbow: 13, rElbow: 14, lWrist: 15, rWrist: 16,
  lPinky: 17, rPinky: 18, lIndex: 19, rIndex: 20, lHip: 23, rHip: 24, lKnee: 25, rKnee: 26, lAnkle: 27, rAnkle: 28,
};
export const BONES = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28], [15, 19], [16, 20], [0, 11], [0, 12],
];

export class PoseTracker {
  constructor() {
    this.landmarker = null;
    this.delegate = "";
    this.source = "";
    this.lastVideoTime = -1;
    this.lastResult = null;
    this.detectFps = 0;
    this._fpsN = 0;
    this._fpsT = performance.now();
  }

  async load(numPoses = 2, delegates = ["GPU", "CPU"]) {
    let lastErr = null;
    for (const src of [LOCAL, CDN]) {
      let vision;
      try {
        vision = await import(src.bundle);
      } catch (e) { lastErr = e; continue; }
      const { FilesetResolver, PoseLandmarker } = vision;
      let fileset;
      try {
        fileset = await FilesetResolver.forVisionTasks(src.wasm);
      } catch (e) { lastErr = e; continue; }
      for (const delegate of delegates) {
        try {
          this.landmarker = await PoseLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: src.model, delegate },
            runningMode: "VIDEO",
            numPoses,
            minPoseDetectionConfidence: 0.5,
            minPosePresenceConfidence: 0.5,
            minTrackingConfidence: 0.5,
            outputSegmentationMasks: false,
          });
          this.delegate = delegate;
          this.source = src === LOCAL ? "local" : "cdn";
          return true;
        } catch (e) { lastErr = e; }
      }
    }
    throw lastErr || new Error("pose model load failed");
  }

  // 새 영상 장면이 있을 때만 인식. 결과: [[{x,y,z,visibility}...33], ...]
  detect(video, now) {
    if (!this.landmarker || !video || video.readyState < 2 || !video.videoWidth) return null;
    if (video.currentTime === this.lastVideoTime) return null;
    this.lastVideoTime = video.currentTime;
    let res;
    try {
      res = this.landmarker.detectForVideo(video, now);
    } catch (e) {
      return null;
    }
    this._fpsN++;
    if (now - this._fpsT > 1000) {
      this.detectFps = Math.round((this._fpsN * 1000) / (now - this._fpsT));
      this._fpsN = 0;
      this._fpsT = now;
    }
    this.lastResult = (res && res.landmarks) || [];
    return this.lastResult;
  }
}

// 영상(object-fit: cover, 좌우 반전)의 정규화 좌표 → 화면 좌표
export function makeMapper(video, W, H) {
  const vw = video.videoWidth || 1280;
  const vh = video.videoHeight || 720;
  const s = Math.max(W / vw, H / vh);
  const ox = (W - vw * s) / 2;
  const oy = (H - vh * s) / 2;
  return (lm) => ({ x: ox + (1 - lm.x) * vw * s, y: oy + lm.y * vh * s });
}

function mapPose(raw, map) {
  // 일부 버전은 visibility를 주지 않아요 → 그럴 땐 1로 봐요.
  const hasVis = raw.some((p) => typeof p.visibility === "number" && p.visibility > 0);
  return raw.map((p) => {
    const q = map(p);
    q.v = hasVis ? p.visibility : 1;
    return q;
  });
}

function shoulderMidX(pts) {
  return (pts[11].x + pts[12].x) / 2;
}

export const PLAYER_STYLE = [
  { color: "#3DA5FF", name: "파랑", emoji: "🐶" },
  { color: "#FF5C8A", name: "분홍", emoji: "🐱" },
];
export const SOLO_STYLE = { color: "#FFC83D", name: "", emoji: "⭐" };

export class Players {
  constructor() {
    this.mode = 1; // 1: 혼자, 2: 둘이 (점수/색)
    this.track = 1; // 1: 가운데 한 명만 따라감, 2: 왼쪽/오른쪽 두 명 따라감
    this.list = [this._blank(0), this._blank(1)];
    this.W = 1;
    this.H = 1;
    this.debugPointer = null; // 디버그: 마우스/터치가 손 역할
    this.fake = [null, null]; // 디버그/테스트: 가짜 자세(화면 좌표 33점) — 카메라 대신 사용
  }
  _blank(slot) {
    return { slot, present: false, lastSeen: -1e9, pts: null, hands: [], hitPts: [] };
  }
  style(slot) {
    return this.mode === 1 ? SOLO_STYLE : PLAYER_STYLE[slot];
  }
  setMode(m, track = m) {
    this.mode = m;
    this.track = track;
  }

  update(rawPoses, map, W, H, now) {
    this.W = W;
    this.H = H;
    if (rawPoses) {
      const persons = rawPoses.map((r) => mapPose(r, map)).filter((p) => p[11].v > 0.3 || p[12].v > 0.3);
      const assigned = [null, null];
      if (this.track === 1) {
        // 화면 가운데에 가장 가까운(그리고 큰) 사람이 주인공
        let best = null;
        let bestScore = -1e9;
        for (const p of persons) {
          const size = Math.abs(p[11].x - p[12].x) + Math.abs(p[0].y - (p[23].y + p[24].y) / 2);
          const score = size - Math.abs(shoulderMidX(p) - W / 2) * 0.8;
          if (score > bestScore) { bestScore = score; best = p; }
        }
        assigned[0] = best;
      } else {
        // 화면 왼쪽 사람 = 1P(파랑), 오른쪽 사람 = 2P(분홍)
        const sorted = persons.slice().sort((a, b) => shoulderMidX(a) - shoulderMidX(b));
        if (sorted.length >= 2) { assigned[0] = sorted[0]; assigned[1] = sorted[sorted.length - 1]; }
        else if (sorted.length === 1) assigned[shoulderMidX(sorted[0]) < W / 2 ? 0 : 1] = sorted[0];
      }
      for (let s = 0; s < 2; s++) {
        const pl = this.list[s];
        const p = assigned[s];
        if (!p) { pl.present = false; continue; }
        if (!pl.pts || now - pl.lastSeen > 400) pl.pts = p;
        else {
          // 부드럽게 (손은 빠르게 따라가도록 비교적 높은 값)
          const a = 0.65;
          pl.pts = p.map((q, i) => ({ x: pl.pts[i].x + (q.x - pl.pts[i].x) * a, y: pl.pts[i].y + (q.y - pl.pts[i].y) * a, v: q.v }));
        }
        pl.present = true;
        pl.lastSeen = now;
        this._hands(pl);
      }
    }
    // 가짜 자세 (테스트용)
    for (let s = 0; s < 2; s++) {
      const f = this.fake[s];
      if (!f) continue;
      const pl = this.list[s];
      pl.pts = typeof f === "function" ? f(now) : f;
      pl.present = true;
      pl.lastSeen = now;
      this._hands(pl);
    }
    for (const pl of this.list) if (now - pl.lastSeen > 600) pl.present = false;
    // 디버그 포인터를 손으로 추가
    for (const pl of this.list) pl.ptrHands = [];
    if (this.debugPointer) {
      const s = this.track === 2 && this.debugPointer.x > W / 2 ? 1 : 0;
      this.list[s].ptrHands = [{ x: this.debugPointer.x, y: this.debugPointer.y }];
    }
  }

  _hands(pl) {
    const P = pl.pts;
    pl.hands = [];
    pl.hitPts = [];
    // 손을 "들었다" = 손이 가슴 위쪽에 있음 (손 버튼은 든 손만 반응 → 가만히 서 있을 때 잘못 눌리지 않게)
    const shY = (P[11].y + P[12].y) / 2;
    const hipY = (P[23].y + P[24].y) / 2;
    const raiseLine = shY + Math.max(20, (hipY - shY) * 0.3);
    for (const [w, e, idx, pk] of [[15, 13, 19, 17], [16, 14, 20, 18]]) {
      const W_ = P[w];
      if (W_.v < 0.3) continue;
      let hx, hy;
      if (P[idx].v > 0.3 && P[pk].v > 0.3) {
        // 손바닥 가운데 + 조금 더 손끝 쪽
        const mx = (P[idx].x + P[pk].x) / 2;
        const my = (P[idx].y + P[pk].y) / 2;
        hx = mx + (mx - W_.x) * 0.4;
        hy = my + (my - W_.y) * 0.4;
      } else {
        hx = W_.x + (W_.x - P[e].x) * 0.3;
        hy = W_.y + (W_.y - P[e].y) * 0.3;
      }
      pl.hands.push({ x: hx, y: hy, raised: Math.min(hy, W_.y) < raiseLine });
      pl.hitPts.push({ x: hx, y: hy }, { x: W_.x, y: W_.y });
    }
  }

  // 손 위치들: [{x,y,slot}]  (게임/손 버튼이 사용)
  allHands(raisedOnly = false) {
    const out = [];
    const n = this.track === 2 ? 2 : 1;
    for (let s = 0; s < n; s++) {
      const pl = this.list[s];
      if (pl.present) for (const h of pl.hands) if (!raisedOnly || h.raised) out.push({ x: h.x, y: h.y, slot: s });
      for (const h of pl.ptrHands || []) out.push({ x: h.x, y: h.y, slot: s });
    }
    return out;
  }
  hitPoints() {
    const out = [];
    const n = this.track === 2 ? 2 : 1;
    for (let s = 0; s < n; s++) {
      const pl = this.list[s];
      if (pl.present) for (const h of pl.hitPts) out.push({ x: h.x, y: h.y, slot: s });
      for (const h of pl.ptrHands || []) out.push({ x: h.x, y: h.y, slot: s });
    }
    return out;
  }
}
