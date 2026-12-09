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
  whistle() { tone(2200, 0, 0.18, "square", 0.07, 2000); tone(2200, 0.22, 0.4, "square", 0.07, 1900); },
  count(n) { const f = 523 * 2 ** (((n - 1) % 12) / 12); tone(f, 0, 0.14, "triangle", 0.2); tone(f * 1.5, 0.06, 0.14, "sine", 0.12); },
  chop() { noise(0, 0.09, 3200, 0.45); tone(260, 0, 0.09, "square", 0.08, 90); tone(1200, 0.02, 0.06, "sine", 0.06); },
  flip() { tone(380, 0, 0.28, "sine", 0.16, 950); noise(0.25, 0.35, 5000, 0.12); },
  sizzle() { noise(0, 0.3, 6000, 0.1); },
  fireOff() { noise(0, 0.25, 900, 0.25); tone(700, 0.05, 0.12, "triangle", 0.15); tone(1050, 0.15, 0.18, "triangle", 0.15); },
  warn() { tone(880, 0, 0.08, "square", 0.06); },
  oops() { tone(300, 0, 0.25, "sawtooth", 0.08, 150); },
  bump() { tone(300, 0, 0.14, "sine", 0.22, 120); noise(0, 0.05, 1200, 0.2); tone(700, 0.04, 0.1, "triangle", 0.1); },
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

// 신나는 반복 음악 (얼음땡 등): music.start(bpm), music.stop(). 화면이 숨겨지면 자동으로 쉬어요.
const MELODY = [72, 76, 79, 76, 77, 81, 79, 0, 76, 79, 84, 79, 77, 74, 72, 0,
  74, 77, 81, 77, 76, 79, 76, 72, 74, 77, 79, 74, 72, 76, 72, 0];
const BASS = [48, 48, 53, 53, 55, 55, 48, 48];
export const music = {
  on: false, bpm: 120, step: 0, next: 0, timer: null,
  start(bpm = 120) {
    if (!ac) return;
    this.bpm = bpm;
    if (this.on) return;
    this.on = true; this.step = 0; this.next = ac.currentTime + 0.05;
    this.timer = setInterval(() => this._tick(), 30);
  },
  stop() {
    this.on = false;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  },
  _tick() {
    if (!ac || !this.on) return;
    if (document.hidden) { this.next = ac.currentTime + 0.05; return; }
    const spb = 60 / this.bpm / 2; // 8분음표
    while (this.next < ac.currentTime + 0.12) {
      const st = this.next - ac.currentTime;
      const m = MELODY[this.step % MELODY.length];
      if (m) tone(440 * 2 ** ((m - 69) / 12), st, spb * 0.9, "triangle", 0.12);
      if (this.step % 2 === 0) tone(440 * 2 ** ((BASS[(this.step / 2) % BASS.length] - 69) / 12), st, spb * 1.6, "sine", 0.16);
      if (this.step % 4 === 2) noise(st, 0.05, 6000, 0.12);
      this.step++; this.next += spb;
    }
  },
};

// 게임이 직접 음악을 짤 때 쓰는 소리 도구 (start = 지금부터 몇 초 뒤)
export const synth = {
  tone: (f, start, dur, type, vol, end) => tone(f, start, dur, type, vol, end),
  // 박수 소리: 밴드패스 노이즈를 짧게 여러 번 (손뼉 여러 개가 살짝 어긋나는 느낌), 빠르게 사라져요
  clap: (start = 0, vol = 0.3) => {
    if (!ac || !noiseBuf) return;
    for (const [d, v, f] of [[0, 1, 1500], [0.011, 0.7, 1900], [0.024, 0.5, 1200], [0.04, 0.3, 1600]]) {
      const t = ac.currentTime + start + d;
      const src = ac.createBufferSource(); src.buffer = noiseBuf;
      const bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f; bp.Q.value = 1.4;
      const hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 700;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * v), t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      src.connect(bp).connect(hp).connect(g).connect(ac.destination);
      src.start(t); src.stop(t + 0.13);
    }
  },
  noise: (start, dur, freq, vol) => noise(start, dur, freq, vol),
};
