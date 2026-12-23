/* Bidirectional Real-Time Shared Mini-Chalkboard */
(function (global) {
  'use strict';

  class SharedCanvas {
    constructor(canvas, onEmit) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.onEmit = onEmit;
      this.color = '#FF6B6B';
      this.size = 6;
      this.isEraser = false;
      this.drawing = false;
      this.lastPt = null;
      this.strokes = []; // keep normalized strokes so resize redraws cleanly

      this._bindEvents();
      this.resize();
    }

    setColor(color) {
      this.color = color;
      this.isEraser = false;
    }

    setEraser(on) {
      this.isEraser = !!on;
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
        this.canvas.width = targetW;
        this.canvas.height = targetH;
        this.redrawAll();
      }
    }

    _getNormPt(e) {
      const rect = this.canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return {
        x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
        y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height))
      };
    }

    _drawSeg(seg) {
      const w = this.canvas.width;
      const h = this.canvas.height;
      const ctx = this.ctx;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (seg.eraser) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = Math.max(18, Math.min(w, h) * 0.06);
        ctx.strokeStyle = 'rgba(0,0,0,1)';
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineWidth = Math.max(5, Math.min(w, h) * 0.016);
        ctx.strokeStyle = seg.color || '#FF6B6B';
      }
      ctx.beginPath();
      ctx.moveTo(seg.x1 * w, seg.y1 * h);
      ctx.lineTo(seg.x2 * w, seg.y2 * h);
      ctx.stroke();
      ctx.restore();
    }

    redrawAll() {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      for (const seg of this.strokes) this._drawSeg(seg);
    }

    applyRemote(msg) {
      if (msg.action === 'clear') {
        this.strokes = [];
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      } else if (msg.action === 'seg') {
        this.resize();
        this.strokes.push(msg.seg);
        if (this.strokes.length > 2500) this.strokes.shift();
        this._drawSeg(msg.seg);
      }
    }

    clear(emit) {
      this.strokes = [];
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      if (emit && this.onEmit) this.onEmit({ action: 'clear' });
    }

    _bindEvents() {
      const start = (e) => {
        if (e.cancelable) e.preventDefault();
        this.resize();
        this.drawing = true;
        this.lastPt = this._getNormPt(e);
      };
      const move = (e) => {
        if (!this.drawing) return;
        if (e.cancelable) e.preventDefault();
        const pt = this._getNormPt(e);
        const seg = {
          x1: this.lastPt.x,
          y1: this.lastPt.y,
          x2: pt.x,
          y2: pt.y,
          color: this.color,
          eraser: this.isEraser
        };
        this.lastPt = pt;
        this.strokes.push(seg);
        this._drawSeg(seg);
        if (this.onEmit) this.onEmit({ action: 'seg', seg });
      };
      const end = () => {
        this.drawing = false;
        this.lastPt = null;
      };

      this.canvas.addEventListener('mousedown', start);
      window.addEventListener('mousemove', move);
      window.addEventListener('mouseup', end);

      this.canvas.addEventListener('touchstart', start, { passive: false });
      this.canvas.addEventListener('touchmove', move, { passive: false });
      this.canvas.addEventListener('touchend', end);
      this.canvas.addEventListener('touchcancel', end);
    }
  }

  global.HomeCamDraw = { SharedCanvas };
})(window);
