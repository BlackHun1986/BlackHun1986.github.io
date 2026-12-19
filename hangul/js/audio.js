/* Supertonic 3 (F1) 엄마 목소리 MP3 재생기 + Web Speech API fallback + Web Audio 효과음 */
(function (global) {
  let muted = false;
  let currentAudio = null;
  let audioCtx = null;

  function getCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freqs, dur = 0.14, type = "sine", vol = 0.12) {
    if (muted) return;
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, now + i * 0.08);
      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(vol, now + i * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + dur + 0.02);
    });
  }

  function stopVoice() {
    if (currentAudio) {
      try { currentAudio.pause(); currentAudio.currentTime = 0; } catch (e) {}
      currentAudio = null;
    }
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
  }

  function speakFallback(text) {
    if (muted || !text || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "ko-KR";
      u.rate = 0.85;
      u.pitch = 1.08;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  function playKey(key, fallbackText = "") {
    if (muted) return Promise.resolve();
    stopVoice();
    if (!key) {
      speakFallback(fallbackText);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const a = new Audio("audio/" + encodeURIComponent(key) + ".mp3");
      currentAudio = a;
      a.onended = () => { if (currentAudio === a) currentAudio = null; resolve(); };
      a.onerror = () => {
        if (currentAudio === a) currentAudio = null;
        if (fallbackText) speakFallback(fallbackText);
        resolve();
      };
      a.play().catch(() => {
        if (currentAudio === a) currentAudio = null;
        if (fallbackText) speakFallback(fallbackText);
        resolve();
      });
    });
  }

  const PRAISE_KEYS = ["fx_good1", "fx_good2", "fx_good3"];

  global.HangulAudio = {
    isMuted() { return muted; },
    setMuted(v) { muted = !!v; if (muted) stopVoice(); },
    toggleMute() { this.setMuted(!muted); return muted; },
    stop: stopVoice,
    playKey,
    playSyllable(ch) {
      // 미리 생성된 대표 음절/모음/받침 글자 키가 있으면 MP3 재생, 없으면 TTS fallback
      const directVowel = { "아":"v_a","야":"v_ya","어":"v_eo","여":"v_yeo","오":"v_o","요":"v_yo","우":"v_u","유":"v_yu","으":"v_eu","이":"v_i",
        "애":"v_ae","얘":"v_yae","에":"v_e","예":"v_ye","와":"v_wa","왜":"v_wae","외":"v_oe","워":"v_wo","웨":"v_we","위":"v_wi","의":"v_ui" };
      const preSyl = new Set(["가","나","다","라","마","바","사","자","차","카","타","파","하","고","노","도","로","모","보","소","구","누","두","무","부","수","기","니","미","비"]);
      const preWord = new Set(["곰","별","달","집","꽃","공","빵","손","눈","발","산","강","물","불","책","떡","닭","흙"]);
      if (directVowel[ch]) return playKey(directVowel[ch], ch);
      if (preSyl.has(ch)) return playKey("syl_" + ch, ch);
      if (preWord.has(ch)) return playKey("w_" + ch, ch);
      speakFallback(ch);
      return Promise.resolve();
    },
    playPraise() {
      this.fxSuccess();
      const k = PRAISE_KEYS[Math.floor(Math.random() * PRAISE_KEYS.length)];
      setTimeout(() => playKey(k, "참 잘했어요!"), 220);
    },
    playRetry() {
      this.fxOops();
      setTimeout(() => playKey("fx_retry", "다시 한 번 해 볼까?"), 160);
    },
    fxPop()     { playTone([523.25, 659.25], 0.11, "sine", 0.11); },
    fxClick()   { playTone([440], 0.07, "triangle", 0.08); },
    fxSuccess() { playTone([523.25, 659.25, 783.99, 1046.5], 0.16, "triangle", 0.13); },
    fxOops()    { playTone([330, 262], 0.14, "sine", 0.09); }
  };
})(window);
