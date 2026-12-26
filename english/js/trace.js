/* 무지개 알파벳 따라 쓰기 캔버스 */
window.PHONICS_TRACE = (() => {
  const COLORS = [
    { id: 'rainbow', label: '무지개', swatch: 'linear-gradient(135deg,#FF6B6B,#FFD93D,#6BCB77,#4D96FF,#B388EB)' },
    { id: '#FF6B6B', label: '빨강', swatch: '#FF6B6B' },
    { id: '#FF9F43', label: '주황', swatch: '#FF9F43' },
    { id: '#4A90E2', label: '파랑', swatch: '#4A90E2' },
    { id: '#43B581', label: '초록', swatch: '#43B581' },
    { id: '#9B6BFF', label: '보라', swatch: '#9B6BFF' }
  ];

  function create(container, opts) {
    let currentChar = opts.char || 'a';
    let colorMode = 'rainbow';
    let drawing = false;
    let hue = 0;
    let strokes = 0;
    let totalDist = 0;
    let lastPt = null;
    let rewarded = false;

    container.innerHTML = `
      <div class="trace-canvas-wrap">
        <canvas class="trace-canvas" width="520" height="360"></canvas>
      </div>
      <div class="trace-palette">
        ${COLORS.map((c, idx) => `
          <button type="button" class="swatch-btn ${idx === 0 ? 'active' : ''}" data-color="${c.id}" aria-label="${c.label} 색연필" style="background:${c.swatch}"></button>
        `).join('')}
        <button type="button" class="pill-btn small-btn clear-trace-btn">🧹 지우기</button>
        <button type="button" class="pill-btn small-btn primary-btn done-trace-btn">⭐ 다 썼어요!</button>
      </div>
    `;

    const canvas = container.querySelector('.trace-canvas');
    const ctx = canvas.getContext('2d');

    function drawGuide() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Warm ruled handwriting guide lines (sky, grass, ground)
      ctx.save();
      ctx.fillStyle = '#FFFDF7';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#D7E8F7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(24, 72); ctx.lineTo(canvas.width - 24, 72);
      ctx.moveTo(24, 288); ctx.lineTo(canvas.width - 24, 288);
      ctx.stroke();

      ctx.setLineDash([10, 10]);
      ctx.strokeStyle = '#F2C9A0';
      ctx.beginPath();
      ctx.moveTo(24, 180); ctx.lineTo(canvas.width - 24, 180);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ghost guide letter in Fredoka (single-story lowercase 'a'!)
      ctx.font = '700 230px "Fredoka", "Nunito", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(74, 144, 226, 0.13)';
      ctx.fillText(currentChar, canvas.width / 2, canvas.height / 2 + 10);
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = 'rgba(74, 144, 226, 0.35)';
      ctx.strokeText(currentChar, canvas.width / 2, canvas.height / 2 + 10);
      ctx.restore();
    }

    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return {
        x: ((clientX - rect.left) / rect.width) * canvas.width,
        y: ((clientY - rect.top) / rect.height) * canvas.height
      };
    }

    function startDraw(e) {
      e.preventDefault();
      drawing = true;
      lastPt = getPos(e);
      strokes++;
    }

    function moveDraw(e) {
      if (!drawing) return;
      e.preventDefault();
      const pt = getPos(e);
      const dx = pt.x - lastPt.x;
      const dy = pt.y - lastPt.y;
      totalDist += Math.hypot(dx, dy);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 18;
      if (colorMode === 'rainbow') {
        hue = (hue + 5) % 360;
        ctx.strokeStyle = `hsl(${hue}, 88%, 58%)`;
      } else {
        ctx.strokeStyle = colorMode;
      }
      ctx.beginPath();
      ctx.moveTo(lastPt.x, lastPt.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      ctx.restore();
      lastPt = pt;
    }

    function endDraw() {
      drawing = false;
      lastPt = null;
    }

    canvas.addEventListener('pointerdown', startDraw);
    canvas.addEventListener('pointermove', moveDraw);
    window.addEventListener('pointerup', endDraw);
    canvas.addEventListener('touchstart', startDraw, { passive: false });
    canvas.addEventListener('touchmove', moveDraw, { passive: false });
    canvas.addEventListener('touchend', endDraw);

    container.querySelectorAll('.swatch-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.swatch-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        colorMode = btn.dataset.color;
        window.PHONICS_AUDIO.sfx('tap');
      });
    });

    container.querySelector('.clear-trace-btn').addEventListener('click', () => {
      strokes = 0; totalDist = 0; rewarded = false;
      drawGuide();
      window.PHONICS_AUDIO.sfx('tap');
    });

    container.querySelector('.done-trace-btn').addEventListener('click', () => {
      if (totalDist < 60) {
        if (opts.onNeedMore) opts.onNeedMore();
        return;
      }
      if (!rewarded) {
        rewarded = true;
        if (opts.onComplete) opts.onComplete(currentChar);
      } else if (opts.onComplete) {
        opts.onComplete(currentChar, true);
      }
    });

    drawGuide();
    return {
      setChar(ch) {
        currentChar = ch;
        strokes = 0; totalDist = 0; rewarded = false;
        drawGuide();
      }
    };
  }

  return { create };
})();
