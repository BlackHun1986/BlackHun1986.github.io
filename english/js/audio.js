/* 영어 파닉스 놀이터 — 검증된 영어 파닉스 음성(Supertonic 3 F1 + en-US-JennyNeural) + Web Audio 효과음 */
window.PHONICS_AUDIO = (() => {
  let muted = localStorage.getItem('eng_phonics_muted') === '1';
  let currentAudio = null;
  let audioCtx = null;
  let seqToken = 0;

  function getCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function isMuted() { return muted; }
  function toggleMute() {
    muted = !muted;
    localStorage.setItem('eng_phonics_muted', muted ? '1' : '0');
    if (muted) stop();
    return muted;
  }

  function stop() {
    seqToken++;
    if (currentAudio) {
      try { currentAudio.pause(); currentAudio.currentTime = 0; } catch (_) {}
      currentAudio = null;
    }
  }

  function playKey(key) {
    if (muted || !key) return Promise.resolve();
    stop();
    const myToken = seqToken;
    return playOne(key, myToken);
  }

  function playOne(key, token) {
    return new Promise(resolve => {
      if (muted || token !== seqToken) return resolve();
      const url = 'audio/' + encodeURIComponent(key) + '.mp3';
      const a = new Audio(url);
      currentAudio = a;
      const done = () => {
        if (currentAudio === a) currentAudio = null;
        resolve();
      };
      a.addEventListener('ended', done, { once: true });
      a.addEventListener('error', done, { once: true });
      a.play().catch(done);
    });
  }

  function playPhoneme(ph) {
    return playKey('p_' + String(ph).toLowerCase());
  }
  function playLetter(ch) {
    return playKey('l_' + String(ch).toLowerCase());
  }
  function playWord(word) {
    return playKey('w_' + String(word).toLowerCase());
  }
  function playKo(id) {
    return playKey('ko_' + id);
  }
  function playPraise() {
    const list = ['good1', 'good2', 'good3'];
    return playKo(list[Math.floor(Math.random() * list.length)]);
  }

  async function playSequence(keys, gapMs = 200, onStep = null) {
    if (muted || !keys || !keys.length) return;
    stop();
    const myToken = seqToken;
    for (let i = 0; i < keys.length; i++) {
      if (myToken !== seqToken || muted) return;
      if (onStep) onStep(i, keys[i]);
      await playOne(keys[i], myToken);
      if (i < keys.length - 1 && gapMs > 0) {
        await new Promise(r => setTimeout(r, gapMs));
      }
    }
    if (onStep && myToken === seqToken) onStep(-1, null);
  }

  function sfx(type) {
    if (muted) return;
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const tone = (freq, start, dur, wave = 'sine', gain = 0.13, endFreq = null) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + start);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + start + dur);
      g.gain.setValueAtTime(0.001, now + start);
      g.gain.linearRampToValueAtTime(gain, now + start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    };
    if (type === 'tap') {
      tone(520, 0, 0.07, 'triangle', 0.10, 680);
    } else if (type === 'pop') {
      tone(360, 0, 0.09, 'sine', 0.16, 860);
    } else if (type === 'slide') {
      tone(320, 0, 0.22, 'triangle', 0.12, 760);
    } else if (type === 'correct') {
      tone(523.25, 0, 0.11, 'sine', 0.14);
      tone(659.25, 0.09, 0.11, 'sine', 0.14);
      tone(783.99, 0.18, 0.20, 'sine', 0.15);
    } else if (type === 'retry') {
      tone(320, 0, 0.12, 'triangle', 0.10, 250);
    } else if (type === 'fanfare') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        tone(f, idx * 0.09, idx === 3 ? 0.34 : 0.12, 'sine', 0.15);
      });
    }
  }

  return { isMuted, toggleMute, stop, playKey, playPhoneme, playLetter, playWord, playKo, playPraise, playSequence, sfx };
})();
