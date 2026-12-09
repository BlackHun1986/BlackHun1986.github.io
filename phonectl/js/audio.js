// 효과음·음악은 모두 WebAudio로 즉석에서 만들어요 (파일 없음)
let ac = null, noiseBuf = null, master = null;

export function unlockAudio() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
    }
    if (ac.state === "suspended") ac.resume();
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.4, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
  } catch (e) { ac = null; }
}

function tone(freq, start, dur, type = "sine", vol = 0.2, endFreq = null) {
  if (!ac) return;
  const t = ac.currentTime + start;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise(start, dur, freq, vol = 0.3, endMul = 0.3) {
  if (!ac || !noiseBuf) return;
  const t = ac.currentTime + start;
  const s = ac.createBufferSource(); s.buffer = noiseBuf;
  const f = ac.createBiquadFilter(); f.type = "bandpass";
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(freq * endMul, t + dur);
  f.Q.value = 0.8;
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t); s.stop(t + dur + 0.02);
}
const mid = (m) => 440 * 2 ** ((m - 69) / 12);

export const sfx = {
  slice() { noise(0, 0.14, 5000, 0.35, 0.2); tone(900, 0, 0.1, "triangle", 0.1, 1800); },
  swoosh() { noise(0, 0.12, 1800, 0.12, 2.5); },
  pop() { noise(0, 0.08, 2500, 0.4); tone(700, 0, 0.12, "sine", 0.18, 1400); },
  splash() { noise(0, 0.25, 1400, 0.35, 0.4); tone(500, 0.02, 0.15, "sine", 0.12, 260); },
  squirt() { noise(0, 0.1, 3000, 0.15, 0.6); tone(1200, 0, 0.06, "sine", 0.05, 700); },
  quack() { tone(520, 0, 0.12, "sawtooth", 0.08, 380); tone(480, 0.13, 0.12, "sawtooth", 0.08, 360); },
  star() { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, i * 0.05, 0.18, "sine", 0.14)); },
  coin() { tone(988, 0, 0.08, "square", 0.07); tone(1319, 0.07, 0.2, "square", 0.07); },
  ring() { tone(784, 0, 0.12, "triangle", 0.16); tone(1175, 0.08, 0.25, "triangle", 0.16); },
  gold() { noise(0, 0.12, 4000, 0.3); [988, 1319, 1568, 1976].forEach((f, i) => tone(f, i * 0.07, 0.25, "sine", 0.16)); },
  thunder() { noise(0, 0.5, 400, 0.5, 0.5); tone(160, 0, 0.4, "sawtooth", 0.08, 70); },
  bump() { tone(300, 0, 0.14, "sine", 0.22, 120); noise(0, 0.06, 1200, 0.2); },
  boost() { tone(300, 0, 0.35, "sawtooth", 0.06, 900); noise(0, 0.3, 2000, 0.12, 2); },
  honk() { tone(440, 0, 0.18, "square", 0.07); tone(554, 0, 0.18, "square", 0.05); },
  oops() { tone(330, 0, 0.25, "sawtooth", 0.07, 160); },
  beep() { tone(660, 0, 0.16, "square", 0.07); },
  go() { tone(990, 0, 0.35, "square", 0.08); tone(1320, 0.05, 0.3, "sine", 0.1); },
  join() { tone(523, 0, 0.12, "triangle", 0.2); tone(784, 0.1, 0.12, "triangle", 0.2); tone(1047, 0.2, 0.22, "triangle", 0.2); },
  select() { tone(523, 0, 0.1, "triangle", 0.2); tone(784, 0.08, 0.18, "triangle", 0.2); },
  whistle() { tone(2200, 0, 0.18, "square", 0.06, 2000); tone(2200, 0.22, 0.4, "square", 0.06, 1900); },
  fanfare() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3, "triangle", 0.18)); tone(1047, 0.5, 0.6, "sine", 0.15); },
};

// 한국어 음성 안내 (기기에 있는 목소리)
let koVoice = null, lastSayAt = 0;
function pickVoice() { try { koVoice = speechSynthesis.getVoices().find((v) => /ko/i.test(v.lang)) || null; } catch (e) {} }
if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
export function say(text) {
  if (!("speechSynthesis" in window)) return;
  lastSayAt = performance.now();
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ko-KR"; if (koVoice) u.voice = koVoice; u.rate = 1.0; u.pitch = 1.25;
    speechSynthesis.speak(u);
  } catch (e) {}
}

// 반복 음악: 게임마다 다른 노래 (MIDI 번호, 0은 쉼)
const SONGS = {
  bright: { mel: [72, 76, 79, 76, 77, 81, 79, 0, 76, 79, 84, 79, 77, 74, 72, 0, 74, 77, 81, 77, 76, 79, 76, 72, 74, 77, 79, 74, 72, 76, 72, 0], bass: [48, 48, 53, 53, 55, 55, 48, 48] },
  bouncy: { mel: [67, 0, 72, 74, 76, 0, 74, 72, 69, 0, 72, 0, 67, 69, 72, 0, 65, 0, 69, 72, 74, 72, 69, 65, 67, 0, 71, 74, 79, 0, 0, 0], bass: [48, 55, 45, 52, 41, 48, 43, 50] },
  sky: { mel: [76, 0, 79, 0, 81, 79, 76, 0, 74, 0, 76, 79, 76, 0, 72, 0, 77, 0, 81, 0, 84, 81, 77, 0, 79, 0, 76, 74, 72, 0, 0, 0], bass: [48, 48, 45, 45, 41, 41, 43, 43] },
  drive: { mel: [72, 72, 79, 79, 81, 79, 76, 0, 77, 77, 76, 76, 74, 76, 72, 0, 72, 74, 76, 77, 79, 0, 79, 0, 81, 79, 77, 74, 72, 0, 0, 0], bass: [36, 36, 43, 43, 41, 41, 43, 43] },
};
export const music = {
  on: false, bpm: 120, step: 0, next: 0, timer: null, song: SONGS.bright,
  start(name = "bright", bpm = 120) {
    if (!ac) return;
    this.song = SONGS[name] || SONGS.bright; this.bpm = bpm;
    if (this.on) return;
    this.on = true; this.step = 0; this.next = ac.currentTime + 0.05;
    this.timer = setInterval(() => this._tick(), 30);
  },
  stop() { this.on = false; if (this.timer) { clearInterval(this.timer); this.timer = null; } },
  _tick() {
    if (!ac || !this.on) return;
    if (document.hidden) { this.next = ac.currentTime + 0.05; return; }
    const spb = 60 / this.bpm / 2;
    while (this.next < ac.currentTime + 0.12) {
      const st = this.next - ac.currentTime, { mel, bass } = this.song;
      const m = mel[this.step % mel.length];
      if (m) tone(mid(m), st, spb * 0.9, "triangle", 0.09);
      if (this.step % 2 === 0) tone(mid(bass[(this.step / 2) % bass.length]), st, spb * 1.6, "sine", 0.13);
      if (this.step % 4 === 2) noise(st, 0.05, 6000, 0.08);
      this.step++; this.next += spb;
    }
  },
};
