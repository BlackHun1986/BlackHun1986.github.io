(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const SC = window.SCENES || [];
  const IW = 1280, IH = 720;
  // 단계 정보는 data.js(window.LEVELS, raw/build5.py가 raw/levels.json에서 만듦)에서 와요. 새 묶음(10판)이 추가되면 단계가 늘어나요.
  const COLORS = ['linear-gradient(160deg,#7ed957,#3fae3a)', 'linear-gradient(160deg,#5cc8ff,#2a8fe0)', 'linear-gradient(160deg,#ffcd3c,#f29a12)', 'linear-gradient(160deg,#ff8a5c,#e8552f)', 'linear-gradient(160deg,#c78bff,#8a4fe0)', 'linear-gradient(160deg,#ff7eb6,#e0458a)', 'linear-gradient(160deg,#4fd6c4,#1f9e8f)'];
  const maxLv = SC.reduce((a, s) => Math.max(a, s.level), 0);
  const LV = [];
  for (let n = 1; n <= maxLv; n++) {
    const d = (window.LEVELS || []).find(l => l.n === n) || {};
    LV.push({ n, name: d.name || (n + '단계 탐정'), color: d.color || COLORS[(n - 1) % COLORS.length], hint: d.hint || Math.min(800 + 250 * (n - 1), 2500), hints: d.hints || (n <= 3 ? 3 : 2) });
  }
  // v10(2026-12-05): 그림을 전부 새로 바꿨어요(판 id n01..). 예전 기록(s01.. 판)은 지워요.
  const KEY = 'hidden-game-v10';
  ['hidden-game-v1', 'hidden-game-v2', 'hidden-game-v3', 'hidden-game-v4', 'hidden-game-v5'].forEach(k => { try { localStorage.removeItem(k); } catch (e) { } });
  let save = { done: {}, stars: {}, open: 1, muted: false };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && s.done) save = Object.assign(save, s);
  } catch (e) { }
  save.open = Math.min(save.open || 1, Math.max(1, SC.reduce((a, s) => Math.max(a, s.level), 0)));
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { } };

  const levelScenes = (n) => SC.filter(s => s.level === n);
  const sceneIdx = (sid) => SC.findIndex(s => s.id === sid);
  const isDone = (sid) => !!save.done[sid];
  const sceneUnlocked = (i) => i === 0 || isDone(SC[i - 1].id) || (SC[i].level !== SC[i - 1].level && SC[i].level <= (save.open || 1));
  const levelDoneCount = (n) => levelScenes(n).filter(s => isDone(s.id)).length;
  const levelUnlocked = (n) => n <= (save.open || 1) || levelDoneCount(n - 1) === levelScenes(n - 1).length;
  const starsOf = (sid) => save.stars[sid] || 0;
  const levelStars = (n) => levelScenes(n).reduce((a, s) => a + starsOf(s.id), 0);

  /* ---------- 소리 ---------- */
  let actx = null;
  function ac() {
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } }
    if (actx && actx.state === 'suspended') actx.resume().catch(() => { });
    return actx;
  }
  function tone(freq, t0, dur, vol, type) {
    const a = ac(); if (!a || save.muted) return;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    const t = a.currentTime + t0;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  const sndFound = () => { [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.07, 0.35, 0.22, 'triangle')); };
  const sndWrong = () => { tone(330, 0, 0.12, 0.06, 'sine'); };
  const sndHint = () => { [660, 880].forEach((f, i) => tone(f, i * 0.12, 0.4, 0.12, 'sine')); };
  const sndWin = () => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.12, 0.45, 0.2, 'triangle')); };

  function stripForSpeech(text) {
    return String(text)
      .replace(/\uFE0F/g, '').replace(/\u200D/g, '')
      .replace(/\p{Extended_Pictographic}/gu, '')
      .replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '').replace(/[\u{1F3FB}-\u{1F3FF}]/gu, '')
      .replace(/[\u20E3\uFE0E]/g, '').replace(/[\u{E0020}-\u{E007F}]/gu, '').replace(/[\uFE00-\uFE0F]/g, '')
      .replace(/[\u2190-\u21FF\u2300-\u23FF\u2600-\u27BF\u2B00-\u2BFF\u25A0-\u25FF]/g, '')
      .replace(/[▶◀✕✓★☆●○■□♥♡]/g, '')
      .replace(/[()\[\]{}"“”]/g, ' ').replace(/['‘’]/g, '').replace(/~/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  const synth = window.speechSynthesis;
  let voice = null;
  const pickVoice = () => { if (!synth) return null; const v = synth.getVoices(); return v.find(x => x.lang === 'ko-KR') || v.find(x => /^ko/i.test(x.lang)) || null; };
  if (synth) { voice = pickVoice(); try { synth.addEventListener('voiceschanged', () => { voice = pickVoice(); }); } catch (e) { } }
  const stopSpeak = () => { if (synth) { try { synth.cancel(); } catch (e) { } } };
  window.__spoken = [];
  function speak(text) {
    const t = stripForSpeech(text);
    window.__spoken.push(t);
    if (!synth || save.muted || !t) return;
    stopSpeak();
    try { const u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; if (voice) u.voice = voice; u.rate = 0.95; u.pitch = 1.15; synth.speak(u); } catch (e) { }
  }
  // 받침에 따라 을/를, 이/가
  const jong = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0; };
  const eul = (w) => w + (jong(w) ? '을' : '를');

  function setSoundIcon() { $('soundIcon').textContent = $('soundIcon2').textContent = save.muted ? '🔇' : '🔊'; }
  $('btnSound2').addEventListener('click', () => $('btnSound').click());
  $('btnSound').addEventListener('click', () => { save.muted = !save.muted; persist(); setSoundIcon(); if (save.muted) stopSpeak(); else speak('소리를 켰어요!'); });
  setSoundIcon();

  /* ---------- 화면 전환 ---------- */
  function show(id) { ['levels', 'scenes', 'play'].forEach(s => $(s).classList.toggle('hidden', s !== id)); }

  function renderLevels() {
    const box = $('levelList'); box.innerHTML = '';
    LV.forEach(l => {
      const b = document.createElement('button');
      const total = levelScenes(l.n).length, cnt = levelDoneCount(l.n), un = levelUnlocked(l.n);
      b.className = 'level' + (un ? '' : ' locked') + (cnt === total ? ' done' : '');
      b.style.background = l.color;
      b.dataset.level = l.n;
      b.setAttribute('aria-label', l.n + '단계 ' + l.name + (un ? '' : ' 잠김'));
      b.innerHTML = `<div class="num">${l.n}</div><div class="dots">${'🔍'.repeat(Math.min(l.n, 5))}</div><div class="lname">${l.name}</div><div class="stars">⭐ ${levelStars(l.n)}/${total * 3}</div>` + (un ? '' : '<div class="lock">🔒</div>');
      b.addEventListener('click', () => {
        ac();
        if (!un) { speak((l.n - 1) + '단계를 다 하면 열려요!'); b.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 300 }); return; }
        openLevel(l.n);
      });
      box.appendChild(b);
    });
    box.classList.toggle('many', LV.length > 5);
    box.classList.toggle('few', LV.length < 3);
    // 단계가 많으면(새 묶음 추가) 지금 할 차례인 단계가 보이게 스크롤
    const curN = LV.filter(l => levelUnlocked(l.n)).pop();
    const el = curN && box.querySelector(`[data-level="${curN.n}"]`);
    if (el && LV.length > 5) requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest', inline: 'center' }));
  }
  let curLevel = 1;
  function openLevel(n) {
    curLevel = n;
    $('scenesTitle').textContent = n + '단계 · ' + LV[n - 1].name;
    const g = $('sceneGrid'); g.innerHTML = '';
    let nextMarked = false;
    levelScenes(n).forEach((s, k) => {
      const i = sceneIdx(s.id), un = sceneUnlocked(i), dn = isDone(s.id);
      const b = document.createElement('button');
      b.className = 'stile' + (un ? '' : ' locked');
      if (un && !dn && !nextMarked) { b.classList.add('next'); nextMarked = true; }
      b.dataset.scene = s.id;
      b.setAttribute('aria-label', (k + 1) + '번 ' + s.title + (un ? '' : ' 잠김'));
      b.innerHTML = `<img src="assets/thumb/${s.img || s.id}.webp" alt="" loading="lazy"><span class="n">${k + 1}</span><span class="t">${s.emoji} ${s.title}</span>` + (dn ? `<span class="s">${'⭐'.repeat(Math.max(1, starsOf(s.id)))}</span>` : '') + (un ? '' : '<span class="lock">🔒</span>');
      b.addEventListener('click', () => { ac(); if (!un) { speak('앞의 그림을 먼저 찾아요!'); return; } startScene(s.id); });
      g.appendChild(b);
    });
    show('scenes');
  }
  $('backLevels').addEventListener('click', () => { renderLevels(); show('levels'); });
  $('backScenes').addEventListener('click', () => { stopSpeak(); clearTimeout(hintTimer); openLevel(curLevel); });

  /* ---------- 놀이 ---------- */
  let cur = null, hintsLeft = 0, hintsUsed = 0, found = new Set(), boardRect = { w: 1, h: 1 }, hintTimer = 0, hintBusy = false, ending = false;
  const imgCache = {};
  const srcOf = (sid) => { const s = SC[sceneIdx(sid)]; return 'assets/scenes/' + ((s && s.img) || sid) + '.webp'; };
  function preload(sid) { if (!sid || imgCache[sid]) return; const im = new Image(); im.src = srcOf(sid); imgCache[sid] = im; }

  function startScene(sid) {
    cur = SC[sceneIdx(sid)]; curLevel = cur.level; found = new Set(); ending = false; hintBusy = false; clearTimeout(hintTimer);
    hintsLeft = LV[cur.level - 1].hints; hintsUsed = 0; updHint(); boardRect = { w: 1, h: 1 };
    $('fx').innerHTML = '';
    const k = levelScenes(cur.level).indexOf(cur) + 1;
    $('playLabel').innerHTML = `${cur.level}단계<br>${k}번`;
    $('foundN').textContent = '0'; $('totalN').textContent = cur.objs.length;
    const tray = $('tray'); tray.innerHTML = '';
    cur.objs.forEach(o => {
      const d = document.createElement('div'); d.className = 'ti'; d.dataset.obj = o.id;
      d.innerHTML = `<img src="assets/icon/${o.id}.webp" alt="" draggable="false">`;
      d.addEventListener('click', () => { if (!found.has(o.id)) speak('이 그림, 어디 있을까?'); else speak('이미 찾았어요!'); });
      tray.appendChild(d);
    });
    const img = $('sceneImg');
    $('loading').classList.remove('hidden');
    img.onload = () => { $('loading').classList.add('hidden'); const nx = SC[sceneIdx(sid) + 1]; if (nx) setTimeout(() => preload(nx.id), 800); };
    img.onerror = () => { $('loading').textContent = '그림을 못 불러왔어요. 다시 눌러 주세요.'; };
    img.src = srcOf(sid);
    show('play'); layout();
    setTimeout(() => speak(cur.title + '에서 ' + cur.objs.length + '개를 찾아봐요!'), 250);
  }

  // 실제로 보이는 높이(브라우저 아래 메뉴·내비 막대 제외)를 CSS 변수로
  function setAppH() {
    const vv = window.visualViewport;
    const h = Math.round(vv ? Math.min(vv.height, window.innerHeight || vv.height) : window.innerHeight);
    if (h > 0) document.documentElement.style.setProperty('--app-h', h + 'px');
  }
  setAppH();
  function layout() {
    setAppH();
    const play = $('play');
    const vw = window.innerWidth, vh = (window.visualViewport ? window.visualViewport.height : window.innerHeight);
    const portrait = vh > vw * 1.05;
    play.classList.toggle('portrait', portrait);
    if (play.classList.contains('hidden')) return;
    const st = $('stage').getBoundingClientRect();
    let padX = portrait ? 6 : 78, padTop = portrait ? 76 : 8, padBot = portrait ? 6 : 8;
    let aw = st.width - padX * 2, ah = st.height - padTop - padBot;
    // 그림(pan) 크기: 가로 화면은 통째로, 세로 화면(폰)은 높이를 채워 크게 보고 옆으로 밀어서 봐요(그림 폭은 보이는 폭의 최대 3배)
    let w, h;
    if (portrait) { h = Math.min(ah, aw * 3 * IH / IW); w = h * IW / IH; }
    else { w = aw; h = w * IH / IW; if (h > ah) { h = ah; w = h * IW / IH; } }
    const bw = Math.min(w, aw), b = $('board'), pan = $('pan');
    b.style.width = bw + 'px'; b.style.height = h + 'px';
    b.style.left = (st.width - bw) / 2 + 'px';
    b.style.top = padTop + (ah - h) / 2 + 'px';
    pan.style.width = w + 'px'; pan.style.height = h + 'px';
    const sc = $('scroller'), prevW = boardRect.w;
    if (Math.abs(prevW - w) > 1) sc.scrollLeft = Math.max(0, (w - bw) / 2);
    boardRect = { w, h };
  }
  window.addEventListener('resize', layout);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => { setAppH(); setTimeout(layout, 250); setTimeout(layout, 700); });
  window.addEventListener('pageshow', layout);

  function hitTest(nx, ny) {
    // 그림 속 물건의 상자 안을 눌러야 해요. 작은 물건은 화면에서 최소 44px(반폭 22px)까지 넓혀 줘요.
    const k = IH / boardRect.h, minH = 22 * k, tol = 6 * k;
    const px = nx * IW, py = ny * IH;
    let best = null, bd = 1e9;
    // 먼저 실제 물건 상자 안을 누른 것을 우선(작은 물건끼리 넓힌 상자가 겹쳐도 맞는 물건이 잡히게)
    cur.objs.forEach(o => {
      if (found.has(o.id)) return;
      const d = Math.max(Math.abs(px - o.x * IW) / (o.w * IW / 2), Math.abs(py - o.y * IH) / (o.h * IH / 2));
      if (d <= 1 && d < bd) { bd = d; best = o; }
    });
    if (best) return best;
    cur.objs.forEach(o => {
      if (found.has(o.id)) return;
      const hx = Math.max(o.w * IW / 2 + tol, minH), hy = Math.max(o.h * IH / 2 + tol, minH);
      const dx = Math.abs(px - o.x * IW) / hx, dy = Math.abs(py - o.y * IH) / hy;
      if (dx <= 1 && dy <= 1) { const d = Math.max(dx, dy); if (d < bd) { bd = d; best = o; } }
    });
    return best;
  }

  let lastWrong = 0;
  // click: 세로 화면에서 그림을 옆으로 미는 동작은 누름으로 치지 않아요
  $('scroller').addEventListener('click', (e) => {
    if (!cur || ending) return;
    ac();
    const r = $('pan').getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    const o = hitTest(px / r.width, py / r.height);
    if (o) foundObj(o);
    else {
      const dot = document.createElement('div'); dot.className = 'tapdot'; dot.style.left = px + 'px'; dot.style.top = py + 'px';
      $('fx').appendChild(dot); setTimeout(() => dot.remove(), 520);
      const now = Date.now();
      if (now - lastWrong > 450) { lastWrong = now; sndWrong(); const b = $('board'); b.classList.remove('wiggle'); void b.offsetWidth; b.classList.add('wiggle'); }
    }
  });

  function foundObj(o) {
    found.add(o.id);
    const fx = $('fx');
    const cx = o.x * boardRect.w, cy = o.y * boardRect.h;
    const size = Math.max(o.w * boardRect.w, o.h * boardRect.h) * 1.15 + 16;
    const ring = document.createElement('div'); ring.className = 'found-ring';
    ring.style.left = cx + 'px'; ring.style.top = cy + 'px'; ring.style.width = ring.style.height = size + 'px';
    ring.dataset.obj = o.id; fx.appendChild(ring);
    ['✨', '⭐', '✨', '💛', '✨', '⭐'].forEach((s, i) => {
      const sp = document.createElement('div'); sp.className = 'spark'; sp.textContent = s;
      const a = i / 6 * Math.PI * 2, R = size * 0.7;
      sp.style.left = cx + 'px'; sp.style.top = cy + 'px';
      sp.style.setProperty('--dx', Math.cos(a) * R + 'px'); sp.style.setProperty('--dy', Math.sin(a) * R + 'px');
      fx.appendChild(sp); setTimeout(() => sp.remove(), 950);
    });
    const ti = document.querySelector(`.ti[data-obj="${o.id}"]`);
    // 찾은 카드는 흐리게 + ✓ 표시하고 줄 맨 뒤로 보내요(남은 카드가 앞에 보이게)
    if (ti) { ti.classList.add('got', 'pop'); setTimeout(() => { if (ti.parentNode) ti.parentNode.appendChild(ti); $('tray').scrollTo({ left: 0, behavior: 'smooth' }); }, 750); }
    $('foundN').textContent = found.size;
    const ctr = $('counter'); ctr.classList.remove('bump'); void ctr.offsetWidth; ctr.classList.add('bump');
    sndFound();
    if (found.size === cur.objs.length) { ending = true; speak('찾았다!'); setTimeout(complete, 1300); }
    else speak('찾았다!');
  }

  $('btnHint').addEventListener('click', () => {
    if (!cur || ending || hintBusy) return;
    ac();
    if (hintsLeft <= 0) { speak('힌트를 다 썼어요. 눈을 크게 뜨고 찾아봐요!'); return; }
    hintsLeft--; hintsUsed++; updHint();
    const left = cur.objs.filter(o => !found.has(o.id));
    if (!left.length) return;
    hintBusy = true; $('btnHint').classList.add('wait');
    const o = left[Math.floor(Math.random() * left.length)];
    speak('음… 이 그림을 찾아볼까?');
    const delay = LV[cur.level - 1].hint;
    hintTimer = setTimeout(() => {
      if (!cur || found.has(o.id)) { hintBusy = false; updHint(); return; }
      // 단계가 높을수록 넓은 영역만 알려 줘요
      const base = Math.max(o.w * boardRect.w, o.h * boardRect.h);
      const grow = Math.min(1.5 + 0.35 * (cur.level - 1), 3.2);
      const R = Math.max(base * grow, 90);
      const off = (R - base) * 0.35, a = Math.random() * Math.PI * 2;
      const g = document.createElement('div'); g.className = 'hintglow';
      g.style.width = g.style.height = R + 'px';
      g.style.left = (o.x * boardRect.w + Math.cos(a) * off) + 'px'; g.style.top = (o.y * boardRect.h + Math.sin(a) * off) + 'px';
      g.dataset.obj = o.id;
      const scr = $('scroller'); if (scr.scrollWidth > scr.clientWidth + 2) scr.scrollTo({ left: Math.max(0, o.x * boardRect.w - scr.clientWidth / 2), behavior: 'smooth' });
      const ti = document.querySelector(`.ti[data-obj="${o.id}"]`); if (ti) { ti.classList.add('hinted'); ti.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); setTimeout(() => ti.classList.remove('hinted'), 2700); }
      $('fx').appendChild(g); sndHint();
      setTimeout(() => { g.remove(); hintBusy = false; updHint(); }, 2700);
    }, delay);
  });

  function updHint() {
    const b = $('btnHint'); $('hintCount').textContent = hintsLeft;
    b.classList.toggle('wait', hintBusy || hintsLeft <= 0);
  }
  function complete() {
    const i = sceneIdx(cur.id);
    const wasLevelDone = levelDoneCount(cur.level) === levelScenes(cur.level).length;
    const st = Math.max(1, 3 - hintsUsed);
    save.done[cur.id] = true; save.stars[cur.id] = Math.max(starsOf(cur.id), st); persist();
    $('doneStars').textContent = '⭐'.repeat(st) + '☆'.repeat(3 - st);
    const levelNow = levelDoneCount(cur.level) === levelScenes(cur.level).length;
    const next = SC[i + 1];
    if (false) {}
    let msg = st === 3 ? '힌트 없이 찾아서 별 세 개!' : '별 ' + ['', '한', '두', '세'][st] + ' 개를 받았어요!';
    if (levelNow && !wasLevelDone) msg = next ? cur.level + '단계를 다 깼어요! ' + (cur.level + 1) + '단계가 열렸어요!' : SC.length + '장을 모두 찾았어요! 최고의 탐정이에요!';
    $('doneTitle').textContent = '다 찾았어요!';
    $('doneText').textContent = msg;
    $('doneNext').textContent = next ? (next.level !== cur.level ? (next.level + '단계로 ▶') : '다음 그림 ▶') : '처음으로 ▶';
    $('done').classList.remove('hidden');
    sndWin(); speak('와! 다 찾았어요! ' + msg);
    confetti();
  }
  function confetti() {
    const box = $('confetti'); const em = ['⭐', '🎉', '✨', '🌟', '🎈', '💛'];
    for (let i = 0; i < 26; i++) {
      const c = document.createElement('div'); c.className = 'cf'; c.textContent = em[i % em.length];
      c.style.left = Math.random() * 100 + '%'; c.style.animationDuration = (1.8 + Math.random() * 1.6) + 's'; c.style.animationDelay = Math.random() * 0.6 + 's';
      box.appendChild(c); setTimeout(() => c.remove(), 4200);
    }
  }
  $('doneNext').addEventListener('click', () => {
    $('done').classList.add('hidden');
    const next = SC[sceneIdx(cur.id) + 1];
    if (next) startScene(next.id); else { renderLevels(); show('levels'); }
  });
  $('doneList').addEventListener('click', () => { $('done').classList.add('hidden'); openLevel(cur.level); });

  document.addEventListener('contextmenu', e => e.preventDefault());
  renderLevels(); show('levels');

  // 테스트용
  window.__hidden = { get cur() { return cur && cur.id; }, get found() { return [...found]; }, get save() { return JSON.parse(JSON.stringify(save)); }, startScene, openLevel, layout };

  /* ---------- 오프라인(서비스 워커) ---------- */
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      if (!$('play').classList.contains('hidden')) return; // 놀이 중에는 새로고침하지 않아요
      reloaded = true; location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
        .then(reg => { try { reg.update(); } catch (e) { } }).catch(() => { });
    });
  }
})();
