/* 곤충 탐험대 — Supertonic 3 음성 재생 + 자연 소리 + Web Audio 효과음 */
(() => {
  'use strict';
  let muted = false;
  let currentAudio = null;
  let audioCtx = null;
  window.__audioLog = [];

  function ctx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function stop() {
    if (currentAudio) {
      try { currentAudio.pause(); currentAudio.currentTime = 0; } catch (e) {}
      currentAudio = null;
    }
  }

  function playFile(url, onEnd) {
    stop();
    if (muted) { if (onEnd) onEnd(); return; }
    window.__audioLog.push(url);
    const a = new Audio(url);
    currentAudio = a;
    a.onended = () => { if (currentAudio === a) currentAudio = null; if (onEnd) onEnd(); };
    a.onerror = () => { if (currentAudio === a) currentAudio = null; if (onEnd) onEnd(); };
    a.play().catch(() => { if (onEnd) onEnd(); });
  }

  function playVoice(key, onEnd) {
    playFile('audio/voice/' + key + '.mp3', onEnd);
  }

  function playSfx(id, onEnd) {
    playFile('audio/sfx/' + id + '.mp3', onEnd);
  }

  function playSequence(urls, onDone) {
    let i = 0;
    function next() {
      if (i >= urls.length) { if (onDone) onDone(); return; }
      playFile(urls[i++], next);
    }
    next();
  }

  /* Web Audio 귀여운 효과음 (발견, 정답, 오답, 셔터, 축소/확대 머신) */
  function tone(freq, dur, type = 'sine', vol = 0.14, delay = 0) {
    if (muted) return;
    const c = ctx(); if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g); g.connect(c.destination);
    osc.start(now); osc.stop(now + dur + 0.02);
  }

  function fxTap() { tone(520, 0.08, 'triangle', 0.1); }
  function fxDiscover() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.15, i * 0.08));
  }
  function fxCorrect() {
    [587, 784, 1174].forEach((f, i) => tone(f, 0.16, 'sine', 0.15, i * 0.09));
  }
  function fxWrong() {
    tone(280, 0.15, 'sawtooth', 0.08, 0);
    tone(220, 0.2, 'sawtooth', 0.08, 0.12);
  }
  function fxShutter() {
    tone(900, 0.04, 'square', 0.1, 0);
    tone(1400, 0.06, 'triangle', 0.12, 0.04);
  }
  function fxBeep() { tone(660, 0.09, 'sine', 0.12); }
  function fxShrink() {
    if (muted) return;
    const c = ctx(); if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 1.1);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    osc.connect(g); g.connect(c.destination);
    osc.start(now); osc.stop(now + 1.2);
    [880, 740, 622, 494, 392].forEach((f, i) => tone(f, 0.12, 'triangle', 0.09, i * 0.18));
  }
  function fxGrow() {
    if (muted) return;
    const c = ctx(); if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(1046, now + 1.0);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
    osc.connect(g); g.connect(c.destination);
    osc.start(now); osc.stop(now + 1.1);
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.22, 'sine', 0.14, 0.5 + i * 0.1));
  }

  window.INSECT_AUDIO = {
    isMuted: () => muted,
    setMuted: (v) => { muted = !!v; if (muted) stop(); },
    stop, playVoice, playSfx, playSequence,
    fxTap, fxDiscover, fxCorrect, fxWrong, fxShutter, fxBeep, fxShrink, fxGrow
  };
})();
