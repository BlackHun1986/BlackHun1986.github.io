/* 수학 놀이터 — Supertonic 3 (엄마 목소리 F1) 음성 재생 + Web Audio 효과음 (직접 합성) */
window.MATH_AUDIO = (() => {
  let muted = false;
  try { muted = localStorage.getItem('math_v1_muted') === '1'; } catch (_) {}
  let currentAudio = null;
  let audioCtx = null;
  let seqToken = 0;

  function getCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  function isMuted() { return muted; }
  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('math_v1_muted', muted ? '1' : '0'); } catch (_) {}
    if (muted) stop();
    return muted;
  }
  function stop() {
    seqToken++;
    if (currentAudio) { try { currentAudio.pause(); currentAudio.currentTime = 0; } catch (_) {} currentAudio = null; }
  }
  function playOne(key, token) {
    return new Promise(resolve => {
      const a = new Audio('audio/' + encodeURIComponent(key) + '.mp3');
      currentAudio = a;
      let doneFlag = false;
      const done = () => { if (doneFlag) return; doneFlag = true; if (currentAudio === a) currentAudio = null; resolve(); };
      a.addEventListener('ended', done, { once: true });
      a.addEventListener('error', done, { once: true });
      a.play().catch(done);
      setTimeout(() => { if (token !== seqToken) done(); }, 15000);
    });
  }
  async function playSequence(keys, gapMs = 90) {
    if (muted || !keys || !keys.length) return;
    stop();
    const myToken = seqToken;
    for (let i = 0; i < keys.length; i++) {
      if (myToken !== seqToken || muted) return;
      if (!keys[i]) continue;
      await playOne(keys[i], myToken);
      if (i < keys.length - 1 && gapMs > 0) await new Promise(r => setTimeout(r, gapMs));
    }
  }
  function play(key) { return playSequence([key]); }
  function playPraise() {
    const list = ['good1', 'good2', 'good3', 'good4'];
    return play(list[Math.floor(Math.random() * list.length)]);
  }

  function sfx(type) {
    if (muted) return;
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const tone = (freq, start, dur, wave = 'sine', gain = 0.14, endFreq = null) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + start);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + start + dur);
      g.gain.setValueAtTime(0.001, now + start);
      g.gain.linearRampToValueAtTime(gain, now + start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now + start); osc.stop(now + start + dur + 0.02);
    };
    if (type === 'tap') tone(520, 0, 0.07, 'triangle', 0.11, 680);
    else if (type === 'count') { const n = arguments[1] || 1; tone(440 + n * 40, 0, 0.12, 'sine', 0.16, 520 + n * 40); }
    else if (type === 'pop') { tone(340, 0, 0.09, 'sine', 0.18, 860); tone(740, 0.04, 0.08, 'triangle', 0.10, 1100); }
    else if (type === 'hop') tone(600, 0, 0.1, 'sine', 0.13, 900);
    else if (type === 'drop') { tone(700, 0, 0.08, 'triangle', 0.12, 420); }
    else if (type === 'correct') { tone(523.25, 0, 0.12, 'sine', 0.15); tone(659.25, 0.10, 0.12, 'sine', 0.15); tone(783.99, 0.20, 0.22, 'sine', 0.16); }
    else if (type === 'star') { tone(1318, 0, 0.18, 'sine', 0.12); tone(1760, 0.08, 0.25, 'sine', 0.1); }
    else if (type === 'fanfare') { tone(523.25, 0, 0.11, 'triangle', 0.15); tone(659.25, 0.10, 0.11, 'triangle', 0.15); tone(783.99, 0.20, 0.11, 'triangle', 0.15); tone(1046.5, 0.30, 0.32, 'sine', 0.18); }
    else if (type === 'wrong') tone(300, 0, 0.16, 'triangle', 0.10, 240);
    else if (type === 'key') tone(660, 0, 0.05, 'sine', 0.08, 720);
  }
  return { isMuted, toggleMute, stop, play, playSequence, playPraise, sfx, unlock: getCtx };
})();
