// 몸 움직임 판별 (공용): 점프 / 쭈그리기 / 만세 / 움직임 양.
// 시작할 때 서 있는 자세를 기준(baseline)으로 저장하고, 가만히 서 있을 땐 기준을 천천히 따라가요
// (아이가 앞뒤로 조금 움직여도 괜찮게).

export class BodyState {
  constructor() { this.reset(); }
  reset() {
    this.base = null;     // { hipY, shY, bodyH, thigh }
    this.state = "stand"; // stand | jump | squat
    this.peak = 0;
    this.jumps = 0;
    this.manse = 0;
    this.armsUp = false;
    this.calibT = 0;
    this.samples = [];
    this.energy = 0;      // 움직임 양 (몸 높이/초, 부드럽게)
    this.prev = null;
    this.onJump = null;   // 점프 시작 순간 콜백
    this.onLand = null;   // 착지(점프 1회 완료) 콜백
    this.onManse = null;
  }
  static measure(P) {
    const vis = (i) => P[i] && P[i].v > 0.4;
    if (!vis(11) || !vis(12) || !vis(23) || !vis(24)) return null;
    const hipY = (P[23].y + P[24].y) / 2;
    const shY = (P[11].y + P[12].y) / 2;
    const torso = hipY - shY;
    const kneeOk = vis(25) && vis(26);
    const kneeY = kneeOk ? (P[25].y + P[26].y) / 2 : null;
    return { hipY, shY, torso, kneeY, noseY: P[0].y };
  }
  // 기준 잡기: 서 있는 동안 여러 번 불러요. 충분하면 true
  calibrate(P, dt) {
    const m = BodyState.measure(P);
    if (!m) return false;
    this.samples.push(m);
    this.calibT += dt;
    if (this.calibT < 1.0 || this.samples.length < 5) return false;
    // 중간값 (잠깐 움직인 순간은 무시)
    const med = (arr) => { const a = arr.slice().sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
    const avg = (k) => med(this.samples.map((s) => s[k]));
    const kn = this.samples.filter((s) => s.kneeY != null);
    this.base = {
      hipY: avg("hipY"), shY: avg("shY"), torso: avg("torso"),
      thigh: kn.length ? med(kn.map((s) => s.kneeY - s.hipY)) : avg("torso") * 0.8,
    };
    return true;
  }
  update(P, dt) {
    if (!P) return this.state;
    // 움직임 양: 주요 관절 이동 거리 / 몸통 길이 / 초
    const key = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
    const m = BodyState.measure(P);
    if (this.prev && m && dt > 0) {
      let d = 0, n = 0;
      for (const i of key) {
        if (P[i].v < 0.4 || this.prev[i].v < 0.4) continue;
        d += Math.hypot(P[i].x - this.prev[i].x, P[i].y - this.prev[i].y); n++;
      }
      if (n) {
        const sp = d / n / Math.max(30, m.torso) / dt;
        this.energy += (sp - this.energy) * Math.min(1, dt * 5);
      }
    }
    this.prev = P.map((q) => ({ x: q.x, y: q.y, v: q.v }));
    // 만세: 두 손목이 코보다 위
    if (P[15].v > 0.4 && P[16].v > 0.4 && m) {
      const up = P[15].y < m.noseY && P[16].y < m.noseY;
      const down = P[15].y > m.shY && P[16].y > m.shY;
      if (up && !this.armsUp) { this.armsUp = true; this.manse++; if (this.onManse) this.onManse(); }
      else if (down && this.armsUp) this.armsUp = false;
    }
    if (!this.base || !m) return this.state;
    const T = this.base.torso || m.torso;
    const rise = (this.base.hipY - m.hipY) / T;      // 엉덩이가 올라간 정도
    const shRise = (this.base.shY - m.shY) / T;
    const drop = (m.hipY - this.base.hipY) / T;       // 엉덩이가 내려간 정도
    const thighNow = m.kneeY != null ? m.kneeY - m.hipY : null;
    const comp = thighNow != null ? thighNow / this.base.thigh : 1; // 허벅지가 짧아 보임 = 쭈그림
    this.dbg = { rise: +rise.toFixed(2), sh: +shRise.toFixed(2), drop: +drop.toFixed(2), comp: +comp.toFixed(2) };
    const prevState = this.state;
    this.stateT = (this.stateT || 0) + dt;
    if (this.state !== "jump" && rise > 0.16 && shRise > 0.12) {
      this.state = "jump"; this.peak = rise; this.stateT = 0;
      if (this.onJump) this.onJump();
    } else if (this.state === "jump") {
      this.peak = Math.max(this.peak, rise);
      // 착지: 많이 내려왔거나, 1.2초 넘게 '점프'면 착지로 봐요
      if (this.stateT > 1.2) {
        // 1.2초 넘게 떠 있을 순 없어요 → 기준이 잘못 잡힌 것. 지금 자세를 새 기준으로 (점프로 세지 않음)
        this.state = "stand"; this.stateT = 0;
        this.base.hipY = m.hipY; this.base.shY = m.shY; this.base.torso = m.torso;
        if (thighNow != null) this.base.thigh = thighNow;
      } else if (rise < Math.max(0.07, this.peak * 0.3)) { this.state = "stand"; this.stateT = 0; this.jumps++; if (this.onLand) this.onLand(); }
    } else if (drop > 0.28 || comp < 0.55) {
      this.state = "squat";
    } else if (this.state === "squat" && drop < 0.15 && comp > 0.7) {
      this.state = "stand";
    } else if (this.state !== "squat") {
      this.state = "stand";
    }
    // 기준 천천히 따라가기 (가만히 서 있을 때만)
    if (this.state === "stand" && prevState === "stand" && Math.abs(rise) < 0.25 && this.energy < 0.6) {
      const a = Math.min(1, dt * 0.8);
      this.base.hipY += (m.hipY - this.base.hipY) * a;
      this.base.shY += (m.shY - this.base.shY) * a;
      this.base.torso += (m.torso - this.base.torso) * a;
      if (thighNow != null) this.base.thigh += (thighNow - this.base.thigh) * a;
    }
    return this.state;
  }
}
