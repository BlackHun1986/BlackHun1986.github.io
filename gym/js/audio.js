// 효과음 (WebAudio 합성) + 한국어 음성 안내. 모든 게임이 같이 써요.
let ac = null;
let noiseBuf = null;

export function unlockAudio() {
  try {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === "suspended") ac.resume();
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
  } catch (e) { ac = null; }
}

function tone(freq, start, dur, type = "sine", vol = 0.25, endFreq = null) {
  if (!ac) return;
  const t = ac.currentTime + start;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(start, dur, freq, vol = 0.4) {
  if (!ac || !noiseBuf) return;
  const t = ac.currentTime + start;
  const s = ac.createBufferSource();
  s.buffer = noiseBuf;
  const f = ac.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(freq * 0.3, t + dur);
  f.Q.value = 0.8;
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(ac.destination);
  s.start(t);
  s.stop(t + dur + 0.02);
}

export const sfx = {
  // size: 0(큰 풍선) ~ 1(아주 작은 풍선)
  pop(size = 0.5) {
    noise(0, 0.14, 2200 + size * 2500, 0.5);
    tone(700 + size * 600, 0, 0.12, "triangle", 0.18, 160);
  },
  gold() {
    noise(0, 0.12, 4000, 0.35);
    [988, 1319, 1568, 1976].forEach((f, i) => tone(f, i * 0.07, 0.25, "sine", 0.18));
  },
  beep() { tone(660, 0, 0.18, "square", 0.08); },
  go() { tone(990, 0, 0.35, "square", 0.09); tone(1320, 0.05, 0.3, "sine", 0.1); },
  ready() { tone(784, 0, 0.15, "sine", 0.2); tone(1047, 0.13, 0.25, "sine", 0.2); },
  select() { tone(523, 0, 0.1, "triangle", 0.2); tone(784, 0.08, 0.18, "triangle", 0.2); },
  bonk() { tone(420, 0, 0.12, "square", 0.12, 140); noise(0, 0.06, 1500, 0.25); tone(880, 0.05, 0.12, "sine", 0.12); },
  tick() { tone(1200, 0, 0.05, "sine", 0.05); },
  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3, "triangle", 0.18));
    tone(1047, 0.5, 0.6, "sine", 0.15);
  },
};

// 한국어 음성 안내 (읽기 어려운 아이를 위해). 같은 말은 너무 자주 반복하지 않아요.
let lastSay = "";
let lastSayAt = 0;
let koVoice = null;
function pickVoice() {
  try {
    const vs = speechSynthesis.getVoices();
    koVoice = vs.find((v) => /ko[-_]KR/i.test(v.lang)) || vs.find((v) => /^ko/i.test(v.lang)) || null;
  } catch (e) { /* ignore */ }
}
if ("speechSynthesis" in window) {
  pickVoice();
  speechSynthesis.onvoiceschanged = pickVoice;
}

export function say(text, { force = false, gap = 3500 } = {}) {
  if (!("speechSynthesis" in window)) return;
  const now = performance.now();
  if (!force && text === lastSay && now - lastSayAt < gap * 2) return;
  if (!force && now - lastSayAt < gap) return;
  lastSay = text;
  lastSayAt = now;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ko-KR";
    if (koVoice) u.voice = koVoice;
    u.rate = 1.0;
    u.pitch = 1.25;
    speechSynthesis.speak(u);
  } catch (e) { /* ignore */ }
}
