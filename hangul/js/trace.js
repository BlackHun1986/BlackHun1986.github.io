/* 손가락 획순 따라 쓰기 캔버스 엔진 */
(function (global) {
  class TraceBoard {
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.onComplete = opts.onComplete || (() => {});
      this.text = "ㄱ";
      this.strokes = [];
      this.userPaths = [];
      this.currentPath = null;
      this.drawing = false;
      this.completed = false;
      this.demoAnim = null;
      this.targetMask = null;
      this.maskSize = 120;

      this._bindEvents();
      this.resize();
    }

    _bindEvents() {
      const c = this.canvas;
      c.style.touchAction = "none";
      c.addEventListener("pointerdown", (e) => this._down(e));
      c.addEventListener("pointermove", (e) => this._move(e));
      window.addEventListener("pointerup", () => this._up());
      window.addEventListener("pointercancel", () => this._up());
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(220, Math.round(rect.width || 320));
      const h = Math.max(220, Math.round(rect.height || 320));
      this.w = w;
      this.h = h;
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.render();
    }

    setTarget(text) {
      this.stopDemo();
      this.text = text;
      this.strokes = (global.HangulData && global.HangulData.STROKE_MAP[text]) || [];
      this.userPaths = [];
      this.currentPath = null;
      this.completed = false;
      this._buildTargetMask();
      this.render();
    }

    clear() {
      this.stopDemo();
      this.userPaths = [];
      this.currentPath = null;
      this.completed = false;
      this.render();
    }

    _buildTargetMask() {
      const sz = this.maskSize;
      const off = document.createElement("canvas");
      off.width = sz;
      off.height = sz;
      const ox = off.getContext("2d");
      ox.clearRect(0, 0, sz, sz);
      ox.fillStyle = "#000";
      ox.textAlign = "center";
      ox.textBaseline = "middle";
      const len = this.text.replace(/\s/g, "").length;
      const fs = len === 1 ? 92 : len === 2 ? 54 : len === 3 ? 38 : 30;
      ox.font = `bold ${fs}px 'Jua', 'GothicA1', sans-serif`;
      ox.fillText(this.text, sz / 2, sz / 2 + 3);
      const data = ox.getImageData(0, 0, sz, sz).data;
      const pts = [];
      for (let y = 2; y < sz - 2; y += 3) {
        for (let x = 2; x < sz - 2; x += 3) {
          if (data[(y * sz + x) * 4 + 3] > 60) {
            pts.push([x / sz, y / sz]);
          }
        }
      }
      this.targetMask = pts;
    }

    _pos(e) {
      const rect = this.canvas.getBoundingClientRect();
      return [
        (e.clientX - rect.left) / Math.max(1, rect.width),
        (e.clientY - rect.top) / Math.max(1, rect.height)
      ];
    }

    _down(e) {
      if (this.completed) return;
      this.stopDemo();
      e.preventDefault();
      try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
      this.drawing = true;
      this.currentPath = [this._pos(e)];
      this.userPaths.push(this.currentPath);
      this.render();
    }

    _move(e) {
      if (!this.drawing || !this.currentPath) return;
      e.preventDefault();
      const pt = this._pos(e);
      const last = this.currentPath[this.currentPath.length - 1];
      const dx = pt[0] - last[0], dy = pt[1] - last[1];
      if (dx * dx + dy * dy > 0.00008) {
        this.currentPath.push(pt);
        this.render();
      }
    }

    _up() {
      if (!this.drawing) return;
      this.drawing = false;
      this.currentPath = null;
      this._checkCoverage();
    }

    _checkCoverage() {
      if (this.completed || !this.targetMask || this.targetMask.length === 0) return;
      // 사용자 획을 정규화 좌표계에서 넉넉한 반경(0.085)으로 커버리지 계산
      const userPts = [];
      for (const path of this.userPaths) {
        for (let i = 0; i < path.length; i++) {
          userPts.push(path[i]);
          if (i > 0) {
            const a = path[i - 1], b = path[i];
            const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
            const steps = Math.ceil(dist / 0.02);
            for (let s = 1; s < steps; s++) {
              const t = s / steps;
              userPts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
            }
          }
        }
      }
      if (userPts.length < 10) return;
      const r2 = 0.125 * 0.125;
      let hit = 0;
      for (const tp of this.targetMask) {
        for (let j = 0; j < userPts.length; j++) {
          const dx = tp[0] - userPts[j][0];
          const dy = tp[1] - userPts[j][1];
          if (dx * dx + dy * dy <= r2) { hit++; break; }
        }
      }
      const ratio = hit / this.targetMask.length;
      if (ratio >= 0.45) {
        this.completed = true;
        this.render();
        this.onComplete();
      }
    }

    playDemo() {
      this.stopDemo();
      if (!this.strokes || this.strokes.length === 0) {
        // 획순 데이터가 없는 긴 글자는 부드럽게 펄스 하이라이트
        let t = 0;
        const step = () => {
          t += 0.04;
          this.render(null, Math.sin(t * Math.PI));
          if (t < 1.5) this.demoAnim = requestAnimationFrame(step);
          else { this.demoAnim = null; this.render(); }
        };
        this.demoAnim = requestAnimationFrame(step);
        return;
      }
      let sIdx = 0, segIdx = 0, segT = 0;
      const step = () => {
        const st = this.strokes[sIdx];
        const a = st[segIdx], b = st[segIdx + 1];
        const px = a[0] + (b[0] - a[0]) * segT;
        const py = a[1] + (b[1] - a[1]) * segT;
        this.render({ strokeIdx: sIdx, x: px / 100, y: py / 100 });
        segT += 0.045;
        if (segT >= 1) {
          segT = 0;
          segIdx++;
          if (segIdx >= st.length - 1) {
            segIdx = 0;
            sIdx++;
            if (sIdx >= this.strokes.length) {
              this.demoAnim = null;
              setTimeout(() => this.render(), 280);
              return;
            }
          }
        }
        this.demoAnim = requestAnimationFrame(step);
      };
      this.demoAnim = requestAnimationFrame(step);
    }

    stopDemo() {
      if (this.demoAnim) {
        cancelAnimationFrame(this.demoAnim);
        this.demoAnim = null;
      }
    }

    render(demoDot = null, pulse = 0) {
      const ctx = this.ctx;
      const w = this.w, h = this.h;
      ctx.clearRect(0, 0, w, h);

      // 1. 원고지/공책 점선 가이드
      ctx.save();
      ctx.strokeStyle = "#F0DEC8";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(w / 2, 12); ctx.lineTo(w / 2, h - 12);
      ctx.moveTo(12, h / 2); ctx.lineTo(w - 12, h / 2);
      ctx.stroke();
      ctx.restore();

      // 2. 큰 가이드 글자
      const len = this.text.replace(/\s/g, "").length;
      const fs = Math.round(Math.min(w, h) * (len === 1 ? 0.76 : len === 2 ? 0.45 : len === 3 ? 0.32 : 0.25));
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `bold ${fs}px 'Jua', 'GothicA1', sans-serif`;
      ctx.fillStyle = this.completed
        ? "rgba(72, 199, 142, 0.25)"
        : pulse > 0
          ? `rgba(255, 140, 90, ${0.18 + pulse * 0.22})`
          : "rgba(218, 198, 178, 0.42)";
      ctx.fillText(this.text, w / 2, h / 2 + 6);
      ctx.restore();

      // 3. 획순 점선 화살표 & 번호 (획순 데이터 있는 글자)
      if (this.strokes.length > 0 && !this.completed) {
        const colors = ["#FF7A59", "#3B9EFF", "#34B88E", "#A774F9", "#F59E0B", "#EC4899"];
        this.strokes.forEach((st, idx) => {
          const col = colors[idx % colors.length];
          ctx.save();
          ctx.strokeStyle = col;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          st.forEach((pt, i) => {
            const x = (pt[0] / 100) * w, y = (pt[1] / 100) * h;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          });
          ctx.stroke();

          // 끝점 화살표
          const p1 = st[st.length - 2], p2 = st[st.length - 1];
          const x1 = (p1[0] / 100) * w, y1 = (p1[1] / 100) * h;
          const x2 = (p2[0] / 100) * w, y2 = (p2[1] / 100) * h;
          const ang = Math.atan2(y2 - y1, x2 - x1);
          ctx.setLineDash([]);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2 - 11 * Math.cos(ang - 0.5), y2 - 11 * Math.sin(ang - 0.5));
          ctx.lineTo(x2 - 11 * Math.cos(ang + 0.5), y2 - 11 * Math.sin(ang + 0.5));
          ctx.closePath();
          ctx.fill();

          // 시작점 번호 동그라미
          const sx = (st[0][0] / 100) * w, sy = (st[0][1] / 100) * h;
          ctx.globalAlpha = 0.95;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(sx, sy, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#FFF";
          ctx.font = "bold 12px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(idx + 1), sx, sy + 0.5);
          ctx.restore();
        });
      }

      // 4. 사용자가 그린 획
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = Math.max(14, Math.round(Math.min(w, h) * 0.062));
      ctx.strokeStyle = this.completed ? "#38B28E" : "#FF6B4A";
      for (const path of this.userPaths) {
        if (path.length === 0) continue;
        ctx.beginPath();
        ctx.moveTo(path[0][0] * w, path[0][1] * h);
        if (path.length === 1) {
          ctx.lineTo(path[0][0] * w + 0.1, path[0][1] * h + 0.1);
        } else {
          for (let i = 1; i < path.length; i++) {
            ctx.lineTo(path[i][0] * w, path[i][1] * h);
          }
        }
        ctx.stroke();
      }
      ctx.restore();

      // 5. 데모 점
      if (demoDot) {
        ctx.save();
        ctx.fillStyle = "#FF5733";
        ctx.shadowColor = "rgba(255, 87, 51, 0.55)";
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(demoDot.x * w, demoDot.y * h, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFF";
        ctx.beginPath();
        ctx.arc(demoDot.x * w, demoDot.y * h, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  global.TraceBoard = TraceBoard;
})(window);
