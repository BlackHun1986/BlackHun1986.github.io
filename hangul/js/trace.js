/* 한글 놀이터 v2 — 크레파스 따라 쓰기 (6색 크레파스 + 무지개 반짝이 펜 + 움직이는 획순 가이드) */
window.HANGUL_TRACE = (() => {
  const CRAYONS = [
    { id: 'red', name: '빨강', color: '#FF595E' },
    { id: 'orange', name: '주황', color: '#FF924C' },
    { id: 'yellow', name: '노랑', color: '#FFCA3A' },
    { id: 'green', name: '초록', color: '#52B788' },
    { id: 'blue', name: '파랑', color: '#3A86FF' },
    { id: 'purple', name: '보라', color: '#9B5DE5' },
    { id: 'rainbow', name: '무지개', color: 'rainbow' },
  ];

  function create(container, options) {
    const { text, strokes, postcard = false, onComplete } = options;
    let selectedColor = CRAYONS[0].color;
    let drawing = false;
    let lastPt = null;
    let drawnLen = 0;
    let completed = false;
    let hue = 0;
    let animId = null;
    let animStart = performance.now();

    container.innerHTML = `
      <div class="trace-stage ${postcard ? 'is-postcard' : ''}">
        ${postcard ? '<div class="postcard-stamp">💌 보리 곰 우체국</div>' : ''}
        <div class="trace-canvas-wrap">
          <canvas class="trace-guide-canvas" width="420" height="420"></canvas>
          <canvas class="trace-draw-canvas" width="420" height="420"></canvas>
          <canvas class="trace-anim-canvas" width="420" height="420"></canvas>
        </div>
        <div class="trace-meter-row">
          <div class="trace-meter"><div class="trace-meter-fill" style="width:0%"></div></div>
          <span class="trace-meter-txt">0%</span>
        </div>
        <div class="crayon-palette" role="group" aria-label="크레파스 색상 선택">
          ${CRAYONS.map((c, idx) => `
            <button type="button" class="crayon-btn ${idx === 0 ? 'active' : ''} ${c.color === 'rainbow' ? 'is-rainbow' : ''}"
              data-color="${c.color}" title="${c.name}" aria-label="${c.name} 크레파스"
              style="${c.color !== 'rainbow' ? '--crayon:' + c.color : ''}">
              <span>${c.color === 'rainbow' ? '✨' : ''}</span>
            </button>
          `).join('')}
        </div>
        <div class="trace-actions">
          <button type="button" class="pill-btn act-soft" data-act="replay">✨ 획순 다시 보기</button>
          <button type="button" class="pill-btn act-soft" data-act="clear">🧽 지우기</button>
          <button type="button" class="pill-btn act-primary" data-act="done">⭐ 다 썼어요!</button>
        </div>
      </div>
    `;

    const guideCanvas = container.querySelector('.trace-guide-canvas');
    const drawCanvas = container.querySelector('.trace-draw-canvas');
    const animCanvas = container.querySelector('.trace-anim-canvas');
    const gCtx = guideCanvas.getContext('2d');
    const dCtx = drawCanvas.getContext('2d');
    const aCtx = animCanvas.getContext('2d');
    const meterFill = container.querySelector('.trace-meter-fill');
    const meterTxt = container.querySelector('.trace-meter-txt');

    const W = 420, H = 420;
    const strokeList = strokes || [];

    // Estimate target length to compute progress nicely
    let targetLen = 280;
    if (strokeList.length > 0) {
      let sum = 0;
      for (const s of strokeList) {
        for (let i = 1; i < s.length; i++) {
          const dx = (s[i][0] - s[i - 1][0]) * W;
          const dy = (s[i][1] - s[i - 1][1]) * H;
          sum += Math.hypot(dx, dy);
        }
      }
      targetLen = Math.max(160, sum * 0.85);
    } else {
      targetLen = Math.max(220, text.length * 170);
    }

    function drawGuide() {
      gCtx.clearRect(0, 0, W, H);
      // Soft notebook crosshairs
      gCtx.save();
      gCtx.strokeStyle = 'rgba(220, 190, 155, 0.45)';
      gCtx.lineWidth = 2;
      gCtx.setLineDash([8, 8]);
      gCtx.beginPath();
      gCtx.moveTo(W / 2, 16); gCtx.lineTo(W / 2, H - 16);
      gCtx.moveTo(16, H / 2); gCtx.lineTo(W - 16, H / 2);
      gCtx.stroke();
      gCtx.restore();

      // Big pale watermark letter(s)
      gCtx.save();
      const fontSize = text.length === 1 ? 265 : text.length === 2 ? 155 : 112;
      gCtx.font = `700 ${fontSize}px 'Jua', 'Gowun Dodum', sans-serif`;
      gCtx.textAlign = 'center';
      gCtx.textBaseline = 'middle';
      gCtx.fillStyle = 'rgba(180, 150, 120, 0.22)';
      gCtx.fillText(text, W / 2, H / 2 + 12);
      gCtx.strokeStyle = 'rgba(255, 140, 90, 0.25)';
      gCtx.lineWidth = 3;
      gCtx.setLineDash([7, 7]);
      gCtx.strokeText(text, W / 2, H / 2 + 12);
      gCtx.restore();

      // Numbered stroke paths when available
      if (strokeList.length > 0) {
        strokeList.forEach((pts, idx) => {
          gCtx.save();
          gCtx.strokeStyle = 'rgba(255, 140, 90, 0.42)';
          gCtx.lineWidth = 6;
          gCtx.lineCap = 'round';
          gCtx.lineJoin = 'round';
          gCtx.setLineDash([10, 10]);
          gCtx.beginPath();
          pts.forEach(([x, y], i) => {
            if (i === 0) gCtx.moveTo(x * W, y * H);
            else gCtx.lineTo(x * W, y * H);
          });
          gCtx.stroke();
          gCtx.restore();

          // Start number badge
          const [sx, sy] = pts[0];
          gCtx.save();
          gCtx.fillStyle = '#FF7B54';
          gCtx.beginPath();
          gCtx.arc(sx * W, sy * H, 15, 0, Math.PI * 2);
          gCtx.fill();
          gCtx.strokeStyle = '#FFF';
          gCtx.lineWidth = 3;
          gCtx.stroke();
          gCtx.fillStyle = '#FFF';
          gCtx.font = 'bold 15px sans-serif';
          gCtx.textAlign = 'center';
          gCtx.textBaseline = 'middle';
          gCtx.fillText(String(idx + 1), sx * W, sy * H + 1);
          gCtx.restore();
        });
      }
    }

    // Animated moving glowing guide dot along strokes
    function renderAnim(now) {
      aCtx.clearRect(0, 0, W, H);
      if (strokeList.length > 0 && !completed) {
        const elapsed = (now - animStart) / 1000;
        const perStroke = 1.35;
        const totalDur = strokeList.length * perStroke;
        const tCycle = elapsed % totalDur;
        const sIdx = Math.min(strokeList.length - 1, Math.floor(tCycle / perStroke));
        const localT = (tCycle - sIdx * perStroke) / perStroke;
        const pts = strokeList[sIdx];
        // Interpolate along polyline
        let segLens = [], totalS = 0;
        for (let i = 1; i < pts.length; i++) {
          const l = Math.hypot((pts[i][0] - pts[i - 1][0]) * W, (pts[i][1] - pts[i - 1][1]) * H);
          segLens.push(l);
          totalS += l;
        }
        let target = Math.min(1, localT * 1.15) * totalS;
        let gx = pts[0][0] * W, gy = pts[0][1] * H;
        for (let i = 0; i < segLens.length; i++) {
          if (target <= segLens[i] || i === segLens.length - 1) {
            const frac = segLens[i] > 0 ? Math.min(1, target / segLens[i]) : 1;
            gx = (pts[i][0] + (pts[i + 1][0] - pts[i][0]) * frac) * W;
            gy = (pts[i][1] + (pts[i + 1][1] - pts[i][1]) * frac) * H;
            break;
          }
          target -= segLens[i];
        }
        aCtx.save();
        aCtx.fillStyle = 'rgba(255, 196, 58, 0.35)';
        aCtx.beginPath();
        aCtx.arc(gx, gy, 22, 0, Math.PI * 2);
        aCtx.fill();
        aCtx.fillStyle = '#FF7B54';
        aCtx.beginPath();
        aCtx.arc(gx, gy, 10, 0, Math.PI * 2);
        aCtx.fill();
        aCtx.strokeStyle = '#FFF';
        aCtx.lineWidth = 3;
        aCtx.stroke();
        aCtx.restore();
      }
      animId = requestAnimationFrame(renderAnim);
    }

    function getPos(e) {
      const rect = drawCanvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return {
        x: ((clientX - rect.left) / rect.width) * W,
        y: ((clientY - rect.top) / rect.height) * H,
      };
    }

    function drawSparkle(x, y, col) {
      dCtx.save();
      dCtx.fillStyle = col;
      dCtx.beginPath();
      const r = 4 + Math.random() * 4;
      dCtx.arc(x + (Math.random() - 0.5) * 24, y + (Math.random() - 0.5) * 24, r, 0, Math.PI * 2);
      dCtx.fill();
      dCtx.restore();
    }

    function updateProgress() {
      const pct = Math.min(100, Math.round((drawnLen / targetLen) * 100));
      meterFill.style.width = pct + '%';
      meterTxt.textContent = pct + '%';
      if (pct >= 100 && !completed) {
        completed = true;
        if (onComplete) onComplete();
      }
    }

    function startDraw(e) {
      e.preventDefault();
      drawing = true;
      lastPt = getPos(e);
      dCtx.save();
      dCtx.fillStyle = selectedColor === 'rainbow' ? `hsl(${hue}, 90%, 58%)` : selectedColor;
      dCtx.beginPath();
      dCtx.arc(lastPt.x, lastPt.y, 12, 0, Math.PI * 2);
      dCtx.fill();
      dCtx.restore();
    }

    function moveDraw(e) {
      if (!drawing) return;
      e.preventDefault();
      const pt = getPos(e);
      const dist = Math.hypot(pt.x - lastPt.x, pt.y - lastPt.y);
      if (dist < 1.5) return;

      dCtx.save();
      dCtx.lineCap = 'round';
      dCtx.lineJoin = 'round';
      dCtx.lineWidth = 24;
      if (selectedColor === 'rainbow') {
        hue = (hue + dist * 0.8) % 360;
        const col = `hsl(${hue}, 90%, 56%)`;
        dCtx.strokeStyle = col;
        if (Math.random() < 0.35) drawSparkle(pt.x, pt.y, `hsl(${(hue + 40) % 360}, 95%, 72%)`);
      } else {
        dCtx.strokeStyle = selectedColor;
      }
      dCtx.beginPath();
      dCtx.moveTo(lastPt.x, lastPt.y);
      dCtx.lineTo(pt.x, pt.y);
      dCtx.stroke();
      dCtx.restore();

      drawnLen += dist;
      lastPt = pt;
      updateProgress();
    }

    function endDraw() {
      drawing = false;
      lastPt = null;
    }

    drawCanvas.addEventListener('pointerdown', startDraw);
    drawCanvas.addEventListener('pointermove', moveDraw);
    window.addEventListener('pointerup', endDraw);

    container.querySelectorAll('.crayon-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        HANGUL_AUDIO.sfx('tap');
        container.querySelectorAll('.crayon-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedColor = btn.dataset.color;
      });
    });

    container.querySelector('[data-act="clear"]').addEventListener('click', () => {
      HANGUL_AUDIO.sfx('tap');
      dCtx.clearRect(0, 0, W, H);
      drawnLen = 0;
      completed = false;
      updateProgress();
    });

    container.querySelector('[data-act="replay"]').addEventListener('click', () => {
      HANGUL_AUDIO.sfx('tap');
      animStart = performance.now();
    });

    container.querySelector('[data-act="done"]').addEventListener('click', () => {
      if (drawnLen < 25) {
        HANGUL_AUDIO.sfx('wrong');
        HANGUL_AUDIO.play('fx_trace');
        return;
      }
      if (!completed) {
        completed = true;
        meterFill.style.width = '100%';
        meterTxt.textContent = '100%';
        if (onComplete) onComplete();
      } else {
        if (onComplete) onComplete();
      }
    });

    drawGuide();
    animId = requestAnimationFrame(renderAnim);

    return {
      destroy() {
        if (animId) cancelAnimationFrame(animId);
        window.removeEventListener('pointerup', endDraw);
      }
    };
  }

  return { create };
})();
