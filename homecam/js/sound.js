/* Gentle Storybook Chime Synthesizer (Web Audio API) */
(function (global) {
  'use strict';

  let ctx = null;

  function ensureCtx() {
    if (!ctx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playNote(freq, startOffset, duration, gainPeak, type) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + startOffset;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak || 0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const Sound = {
    unlock() {
      ensureCtx();
    },
    // Warm "딩동댕" doorbell chime when parent starts talking / video call
    playCallChime() {
      playNote(523.25, 0.00, 0.28, 0.15, 'triangle'); // C5
      playNote(659.25, 0.14, 0.28, 0.15, 'triangle'); // E5
      playNote(783.99, 0.28, 0.45, 0.16, 'sine');     // G5
      playNote(1046.5, 0.30, 0.50, 0.08, 'sine');     // C6 shimmer
    },
    // Soft bubble pop for stickers
    playStickerPop() {
      playNote(587.33, 0.00, 0.11, 0.12, 'sine');
      playNote(880.00, 0.06, 0.16, 0.11, 'sine');
    },
    // Soft shutter click for snapshot
    playShutter() {
      playNote(1200, 0.00, 0.05, 0.10, 'triangle');
      playNote(700, 0.04, 0.07, 0.08, 'sine');
    },
    // Gentle descending chime when call returns to standby
    playByeChime() {
      playNote(659.25, 0.00, 0.20, 0.10, 'sine');
      playNote(523.25, 0.15, 0.32, 0.10, 'sine');
    }
  };

  global.HomeCamSound = Sound;
})(window);
