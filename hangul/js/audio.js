/* 한글 놀이터 v2 — 고품질 ko-KR-SunHiNeural 음성 재생 + Web Audio 효과음 */
window.HANGUL_AUDIO = (() => {
  let muted = localStorage.getItem('hangul_v2_muted') === '1';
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
    localStorage.setItem('hangul_v2_muted', muted ? '1' : '0');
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

  function play(key) {
    if (muted || !key) return Promise.resolve();
    stop();
    const myToken = seqToken;
    return new Promise(resolve => {
      const url = 'audio/' + encodeURIComponent(key) + '.mp3';
      const a = new Audio(url);
      currentAudio = a;
      const done = () => {
        if (currentAudio === a) currentAudio = null;
        resolve();
      };
      a.addEventListener('ended', done, { once: true });
      a.addEventListener('error', () => {
        done();
      }, { once: true });
      a.play().catch(() => {
        if (myToken === seqToken) done();
      });
    });
  }

  async function playSequence(keys, gapMs = 140) {
    if (muted || !keys || !keys.length) return;
    stop();
    const myToken = seqToken;
    for (let i = 0; i < keys.length; i++) {
      if (myToken !== seqToken || muted) return;
      const key = keys[i];
      if (!key) continue;
      await new Promise(resolve => {
        const a = new Audio('audio/' + encodeURIComponent(key) + '.mp3');
        currentAudio = a;
        const done = () => {
          if (currentAudio === a) currentAudio = null;
          resolve();
        };
        a.addEventListener('ended', done, { once: true });
        a.addEventListener('error', done, { once: true });
        a.play().catch(done);
      });
      if (i < keys.length - 1 && gapMs > 0) {
        await new Promise(r => setTimeout(r, gapMs));
      }
    }
  }

  function playPraise() {
    const list = ['fx_good1', 'fx_good2', 'fx_good3'];
    return play(list[Math.floor(Math.random() * list.length)]);
  }

  // Synthesized cute sound effects (zero external files, zero latency!)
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
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    };

    if (type === 'tap') {
      tone(520, 0, 0.07, 'triangle', 0.11, 680);
    } else if (type === 'pop') {
      tone(340, 0, 0.09, 'sine', 0.18, 860);
      tone(740, 0.04, 0.08, 'triangle', 0.10, 1100);
    } else if (type === 'couple') {
      tone(380, 0, 0.08, 'triangle', 0.14, 520);
      tone(580, 0.09, 0.14, 'sine', 0.16, 780);
    } else if (type === 'correct') {
      tone(523.25, 0, 0.12, 'sine', 0.15);
      tone(659.25, 0.10, 0.12, 'sine', 0.15);
      tone(783.99, 0.20, 0.22, 'sine', 0.16);
    } else if (type === 'fanfare') {
      tone(523.25, 0, 0.11, 'triangle', 0.15);
      tone(659.25, 0.10, 0.11, 'triangle', 0.15);
      tone(783.99, 0.20, 0.11, 'triangle', 0.15);
      tone(1046.5, 0.30, 0.32, 'sine', 0.18);
    } else if (type === 'wrong') {
      tone(280, 0, 0.14, 'triangle', 0.12, 220);
    } else if (type === 'flip') {
      tone(420, 0, 0.06, 'sine', 0.09, 600);
    }
  }

  return { isMuted, toggleMute, stop, play, playSequence, playPraise, sfx };
})();
