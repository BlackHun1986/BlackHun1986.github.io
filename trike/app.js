(() => {
  'use strict';
  const D = window.GAME_DATA;
  const WW = 1600, WH = 900; // 세계 좌표
  const $ = (id) => document.getElementById(id);
  const canvas = $('world'), ctx = canvas.getContext('2d');
  const app = $('app');

  /* ---------- 저장 ---------- */
  const SAVE_KEY = 'trike-travel-v1';
  let save = { met: [], area: 'field', party: false };
  try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { }
  if (save.met.length < D.friends.length) save.party = false;
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { } };

  /* ---------- 이미지 ---------- */
  const imgs = {};
  function loadImg(src) {
    if (imgs[src]) return imgs[src];
    const im = new Image(); im.decoding = 'async'; im.src = src; imgs[src] = im; return im;
  }
  const ready = (im) => im && im.complete && im.naturalWidth > 0;
  const heroImg = loadImg(D.hero.img);
  D.friends.forEach(f => loadImg(f.img));
  D.areas.forEach(a => loadImg(a.bg));

  /* ---------- 상태 ---------- */
  let areaIdx = Math.max(0, D.areas.findIndex(a => a.id === save.area));
  const hero = { x: 800, y: 760, tx: 800, ty: 760, moving: false, dir: 1, flip: 1, phase: 0, amt: 0, onArrive: null };
  const npcState = {};
  D.friends.forEach((f, i) => { npcState[f.id] = { flip: -1, seed: i * 1.7 }; });
  let talking = null, started = false, busy = false, firstTapDone = false;
  const ripples = [];
  const bugs = [];
  let time = 0;

  const area = () => D.areas[areaIdx];
  const friendsHere = () => D.friends.filter(f => f.area === area().id);
  const depth = (y) => { const a = area(); return 0.62 + 0.43 * Math.min(1, Math.max(0, (y - a.yMin) / (a.yMax - a.yMin))); };

  /* ---------- 화면 맞추기 ---------- */
  let vw = 0, vh = 0, dpr = 1, k = 1, ox = 0, oy = 0, portrait = false, camX = null;
  let backdrop = null;
  function viewport() {
    const v = window.visualViewport;
    return { w: Math.round(v ? v.width : innerWidth), h: Math.round(v ? v.height : innerHeight) };
  }
  function layout() {
    const s = viewport();
    vw = s.w; vh = s.h;
    app.style.width = vw + 'px'; app.style.height = vh + 'px';
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
    portrait = vw / vh < 1.2;
    if (!portrait) { k = Math.max(vw / WW, vh / WH); oy = (vh - WH * k) * 0.7; }
    else { k = Math.min(vw / 760, vh * 0.72 / WH); oy = (vh - WH * k) * 0.42; }
    camX = null; updateCamera(true);
    backdrop = null;
    placeEdges();
  }
  function updateCamera(snap) {
    const worldScreenW = WW * k;
    let want;
    if (worldScreenW <= vw + 1) want = (vw - worldScreenW) / 2;
    else {
      want = vw / 2 - hero.x * k;
      want = Math.min(0, Math.max(vw - worldScreenW, want));
    }
    camX = (snap || camX === null) ? want : camX + (want - camX) * 0.08;
    ox = camX;
  }
  const visMin = () => Math.max(0, -ox / k);
  const visMax = () => Math.min(WW, (vw - ox) / k);
  const toScreen = (x, y) => [ox + x * k, oy + y * k];
  const toWorld = (sx, sy) => [(sx - ox) / k, (sy - oy) / k];

  // 흐린 배경(세계 밖 빈자리 채우기)과 위아래 가장자리를 부드럽게 만든 세계 그림
  let feather = null;
  function buildBackdrop() {
    const im = imgs[area().bg];
    if (!ready(im)) return null;
    const c = document.createElement('canvas');
    c.width = 80; c.height = 45;
    c.getContext('2d').drawImage(im, 0, 0, 80, 45); // 아주 작게 그렸다 키우면 부드럽게 흐려져요
    feather = null;
    if (portrait) {
      const f = document.createElement('canvas');
      f.width = im.naturalWidth; f.height = im.naturalHeight;
      const g = f.getContext('2d');
      g.drawImage(im, 0, 0);
      g.globalCompositeOperation = 'destination-in';
      const gr = g.createLinearGradient(0, 0, 0, f.height);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.1, 'rgba(0,0,0,1)');
      gr.addColorStop(0.92, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, f.width, f.height);
      feather = f;
    }
    return c;
  }

  /* ---------- 가장자리 길 안내 ---------- */
  const goL = $('goLeft'), goR = $('goRight');
  function placeEdges() {
    const a = areaIdx;
    const left = D.areas[a - 1], right = D.areas[a + 1];
    goL.classList.toggle('hidden', !left || !!talking);
    goR.classList.toggle('hidden', !right || !!talking);
    if (left) { goL.querySelector('.ei').textContent = left.icon; goL.querySelector('.en').textContent = left.name; }
    if (right) { goR.querySelector('.ei').textContent = right.icon; goR.querySelector('.en').textContent = right.name; }
    const y = Math.min(vh - 60, oy + 700 * k);
    goL.style.top = goR.style.top = y + 'px';
  }
  function walkToEdge(side) {
    if (busy) return;
    unlockAudio(); stopSpeak(); closeTalk(true);
    const x = side < 0 ? Math.max(30, 0) : WW - 30;
    walkTo(x, hero.y, () => travel(areaIdx + side, side));
  }
  goL.addEventListener('click', () => walkToEdge(-1));
  goR.addEventListener('click', () => walkToEdge(1));

  /* ---------- 이동 ---------- */
  function clampY(y) { const a = area(); return Math.min(a.yMax, Math.max(a.yMin, y)); }
  function walkTo(x, y, cb) {
    hero.tx = Math.min(WW - 20, Math.max(20, x));
    hero.ty = clampY(y);
    hero.onArrive = cb || null;
    hero.moving = true;
    if (Math.abs(hero.tx - hero.x) > 4) hero.dir = hero.tx > hero.x ? 1 : -1;
  }
  function stepHero(dt) {
    if (hero.moving) {
      const dx = hero.tx - hero.x, dy = hero.ty - hero.y;
      const dist = Math.hypot(dx, dy * 1.6);
      const s = depth(hero.y);
      const speed = 300 * s;
      const step = Math.min(dist, speed * dt);
      if (dist < 2) {
        hero.moving = false;
        const cb = hero.onArrive; hero.onArrive = null;
        if (cb) cb();
      } else {
        hero.x += dx / dist * step;
        hero.y += (dy * 1.6) / dist * step / 1.6;
        // 걸은 거리만큼 다리가 움직여 미끄러지지 않게
        const stride = D.hero.worldW * s * 0.55;
        hero.phase += step / stride * Math.PI * 2;
        if (Math.abs(dx) > 3) hero.dir = dx > 0 ? 1 : -1;
      }
    }
    if (window.__pose) { hero.phase = window.__pose.phase; hero.amt = window.__pose.amt; hero.flip += (hero.dir - hero.flip) * Math.min(1, dt * 9); return; }
    const targetAmt = hero.moving ? 1 : 0;
    hero.amt += (targetAmt - hero.amt) * Math.min(1, dt * (hero.moving ? 6 : 5));
    if (!hero.moving && hero.amt < 0.02) hero.amt = 0;
    hero.flip += (hero.dir - hero.flip) * Math.min(1, dt * 9);
  }

  /* ---------- 그리기 ---------- */
  function drawShadow(x, y, w, alpha) {
    ctx.save();
    ctx.fillStyle = `rgba(40,25,10,${alpha})`;
    ctx.beginPath(); ctx.ellipse(x, y, w * 0.42, w * 0.07, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawHero() {
    const H = D.hero, im = heroImg;
    if (!ready(im)) return;
    const s = depth(hero.y);
    const [sx, sy] = toScreen(hero.x, hero.y);
    const scr = H.worldW * s * k; // 화면 너비
    const sc = scr / H.w;
    drawShadow(sx, sy, scr * 0.85, 0.28);
    const W = H.w, Hh = H.h, lt = H.legTop;
    const amt = hero.amt, ph = hero.phase;
    const bob = amt * (1 - Math.cos(ph * 2)) * 0.5 * 5;
    const breathe = 1 + Math.sin(time * 2.2) * 0.008 * (1 - amt);
    ctx.save();
    ctx.translate(sx, sy);
    const f = Math.abs(hero.flip) < 0.08 ? (hero.flip < 0 ? -0.08 : 0.08) : hero.flip;
    ctx.scale(f * sc, sc * breathe);
    ctx.translate(0, -bob + 3);
    ctx.rotate(Math.sin(ph) * 0.012 * amt);
    const x0 = -W / 2, y0 = -Hh;
    // 몸통(다리 위)
    ctx.drawImage(im, 0, 0, W, lt, x0, y0, W, lt);
    // 꼬리 쪽 아래(움직이지 않는 부분)
    const legL = H.legs[0][0];
    ctx.drawImage(im, 0, lt, legL, Hh - lt, x0, y0 + lt, legL, Hh - lt);
    // 다리: 먼 다리부터 그리고 가까운 다리를 위에
    const order = [1, 3, 0, 2];
    const len = Hh - lt, band = 3, AMP = 22;
    for (const li of order) {
      const [a, b, p] = H.legs[li];
      const swing = Math.sin(ph + p) * amt;
      const lift = Math.max(0, Math.cos(ph + p)) * amt;
      const comp = 1 - 0.11 * lift;
      for (let yy = lt; yy < Hh; yy += band) {
        const t = (yy - lt) / len;
        const dx = swing * AMP * Math.pow(t, 0.9);
        const bh = Math.min(band, Hh - yy);
        ctx.drawImage(im, a, yy, b - a, bh, x0 + a + dx, y0 + lt + (yy - lt) * comp, b - a, bh * comp + 0.8);
      }
    }
    ctx.restore();
  }
  function drawNpc(fd) {
    const im = imgs[fd.img];
    if (!ready(im)) return;
    const st = npcState[fd.id];
    const s = depth(fd.y);
    const [sx, sy] = toScreen(fd.x, fd.y);
    const scr = fd.worldW * s * k, sc = scr / fd.w;
    const want = (talking === fd || Math.abs(hero.x - fd.x) < 500) ? (hero.x > fd.x ? 1 : -1) * fd.facing : st.flip;
    st.flip += (want - st.flip) * 0.08;
    const f = Math.abs(st.flip) < 0.08 ? (st.flip < 0 ? -0.08 : 0.08) : st.flip;
    let lift = 0, rot = 0;
    if (fd.swim) {
      lift = Math.sin(time * 1.2 + st.seed) * 4 * k;
      rot = Math.sin(time * 0.9 + st.seed) * 0.015;
    } else if (fd.fly) {
      lift = fd.fly * s * k + Math.sin(time * 1.4 + st.seed) * 12 * k;
      rot = Math.sin(time * 1.1 + st.seed) * 0.05;
      drawShadow(sx, sy, scr * 0.5, 0.12);
    } else drawShadow(sx, sy, scr * 0.9, 0.26);
    const br = Math.sin(time * 2 + st.seed);
    ctx.save();
    ctx.translate(sx, sy - lift);
    ctx.rotate(rot);
    ctx.scale(f * sc * (1 - br * 0.004), sc * (1 + br * 0.012));
    ctx.drawImage(im, -fd.w / 2, -fd.h + 6);
    ctx.restore();
    // 아직 못 만난 친구에겐 말풍선, 만난 친구에겐 별
    const met = save.met.includes(fd.id);
    if (talking !== fd) {
      const top = sy - lift - fd.h * sc * 1.0;
      const bounce = Math.sin(time * 3 + st.seed) * 5;
      ctx.save();
      ctx.font = `${Math.round(Math.max(26, 44 * k))}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText(met ? '⭐' : '💬', sx, top + bounce);
      ctx.restore();
    }
  }
  function drawRipples(dt) {
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i]; r.t += dt;
      if (r.t > 0.7) { ripples.splice(i, 1); continue; }
      const [sx, sy] = toScreen(r.x, r.y);
      const p = r.t / 0.7;
      ctx.save();
      ctx.strokeStyle = `rgba(255,250,220,${0.9 * (1 - p)})`;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(sx, sy, (12 + 40 * p) * k * 1.5, (5 + 14 * p) * k * 1.5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }
  function spawnBugs() {
    bugs.length = 0;
    const id = area().id;
    const n = id === 'field' ? 4 : id === 'forest' ? 3 : id === 'lake' ? 3 : 0;
    const cols = [['#ffd34d', '#ff9f1c'], ['#9fd8ff', '#3c8de0'], ['#ffb3d1', '#ff6fa3'], ['#fff6c9', '#f2c94c']];
    for (let i = 0; i < n; i++) bugs.push({ x: 200 + Math.random() * 1200, y: 420 + Math.random() * 260, a: Math.random() * 6, c: cols[i % cols.length], v: 0.4 + Math.random() * 0.4 });
  }
  function drawBugs(dt) {
    for (const b of bugs) {
      b.a += dt * b.v;
      const x = b.x + Math.sin(b.a) * 160, y = b.y + Math.sin(b.a * 2.3) * 40;
      const [sx, sy] = toScreen(x, y);
      const flap = 0.25 + 0.75 * Math.abs(Math.sin(time * 12 + b.a * 3));
      const s = 7 * k * 1.5;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.sin(b.a * 3) * 0.3);
      for (const side of [-1, 1]) {
        ctx.save(); ctx.scale(side * flap, 1);
        ctx.fillStyle = b.c[1];
        ctx.beginPath(); ctx.ellipse(s * 0.9, -s * 0.55, s * 0.95, s * 0.7, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = b.c[0];
        ctx.beginPath(); ctx.ellipse(s * 0.9, -s * 0.55, s * 0.6, s * 0.42, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = b.c[1];
        ctx.beginPath(); ctx.ellipse(s * 0.6, s * 0.45, s * 0.55, s * 0.42, 0.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#3b2a1a';
      ctx.beginPath(); ctx.ellipse(0, 0, s * 0.14, s * 0.75, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  function render(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = imgs[area().bg];
    if (!backdrop) backdrop = buildBackdrop();
    ctx.imageSmoothingEnabled = true;
    if (backdrop && portrait) {
      // 세계와 같은 가로 위치에 맞춰 위아래로 늘린 흐린 그림
      ctx.fillStyle = '#e9d9a8'; ctx.fillRect(0, 0, vw, vh);
      ctx.drawImage(backdrop, 0, 0, 80, 22, ox, 0, WW * k, oy + WH * k * 0.5);
      ctx.drawImage(backdrop, 0, 23, 80, 22, ox, oy + WH * k * 0.5, WW * k, vh - oy - WH * k * 0.5);
    } else if (!ready(bg)) { ctx.fillStyle = '#f6c86a'; ctx.fillRect(0, 0, vw, vh); }
    if (ready(bg)) ctx.drawImage(portrait && feather ? feather : bg, ox, oy, WW * k, WH * k);
    drawBugs(dt);
    drawRipples(dt);
    const list = friendsHere().map(f => ({ y: f.fly ? f.y - 1 : f.y, draw: () => drawNpc(f) }));
    list.push({ y: hero.y, draw: drawHero });
    list.sort((a, b) => a.y - b.y).forEach(o => o.draw());
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    time += dt;
    stepHero(dt);
    updateCamera(false);
    render(dt);
    requestAnimationFrame(loop);
  }

  /* ---------- 터치 ---------- */
  function npcAt(wx, wy) {
    const list = friendsHere().slice().sort((a, b) => b.y - a.y);
    for (const f of list) {
      const s = depth(f.y);
      const w = f.worldW * s, h = w * f.h / f.w;
      const lift = f.fly ? f.fly * s : 0;
      if (wx > f.x - w * 0.55 && wx < f.x + w * 0.55 && wy > f.y - lift - h * 1.15 && wy < f.y - lift + 40) return f;
    }
    return null;
  }
  function goMeet(f) {
    const side = hero.x < f.x ? -1 : 1;
    const s = depth(f.y);
    let gap = f.swim ? 140 : f.fly ? 160 : (f.worldW * 0.5 + D.hero.worldW * 0.5) * s * 1.05;
    let x = f.x + side * gap;
    if (x < visMin() + 60 || x > visMax() - 60) x = f.x - side * gap; // 화면 밖이면 반대쪽으로
    walkTo(x, f.y + 12, () => { hero.dir = f.x > hero.x ? 1 : -1; openTalk(f); });
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!started || busy) return;
    e.preventDefault();
    unlockAudio();
    const r = canvas.getBoundingClientRect();
    const [wx, wy] = toWorld(e.clientX - r.left, e.clientY - r.top);
    if (!firstTapDone) { firstTapDone = true; $('hint').classList.add('hidden'); }
    const f = npcAt(wx, wy);
    if (talking) { closeTalk(); if (f === talking) return; }
    if (f) { ripples.push({ x: f.x, y: f.y, t: 0 }); goMeet(f); return; }
    const x = Math.min(visMax() - 30, Math.max(visMin() + 30, wx));
    const y = clampY(wy);
    ripples.push({ x, y, t: 0 });
    walkTo(x, y);
  });

  /* ---------- 지역 이동 ---------- */
  function showBanner(text, ms) {
    const b = $('banner');
    b.textContent = text; b.classList.remove('hidden');
    b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    clearTimeout(showBanner.t);
    showBanner.t = setTimeout(() => b.classList.add('hidden'), ms || 1800);
  }
  function setArea(i) {
    areaIdx = i; save.area = area().id; persist();
    backdrop = null; spawnBugs();
    if (typeof preloadArea === 'function') preloadArea(area().id);
    $('areaIcon').textContent = area().icon; $('areaName').textContent = area().name;
    placeEdges();
  }
  // 친구들과 겹치지 않는 빈자리 찾기
  function freeSpot() {
    // 친구들과 가장 덜 겹치는 자리(겹침 점수가 가장 큰 곳), 비슷하면 가운데 가까운 곳
    const ar = area();
    let best = [800, 760], bestScore = -1e9;
    for (let x = 260; x <= 1340; x += 20) for (let y = ar.yMin + 20; y <= ar.yMax; y += 20) {
      let sc = 9;
      friendsHere().forEach(f => {
        if (f.fly || f.swim) return;
        const s = (depth(f.y) + depth(y)) / 2;
        const need = (f.worldW * 0.5 + D.hero.worldW * 0.5) * s;
        sc = Math.min(sc, Math.max(Math.abs(f.x - x) / need, Math.abs(f.y - y) / 260));
      });
      sc = Math.min(sc, 1.15) - (Math.abs(x - 800) + Math.abs(y - 760)) / 4000;
      if (sc > bestScore) { bestScore = sc; best = [x, y]; }
    }
    return best;
  }
  function travel(i, side, opts) {
    if (i < 0 || i >= D.areas.length || busy) return;
    busy = true;
    stopSpeak();
    const fade = $('fade');
    fade.classList.add('on');
    setTimeout(() => {
      setArea(i);
      if (opts && opts.center) { const p = freeSpot(); hero.x = p[0]; hero.y = p[1]; hero.dir = 1; hero.moving = false; }
      else {
        hero.x = side > 0 ? 40 : WW - 40;
        hero.y = clampY(hero.y);
        hero.dir = side > 0 ? 1 : -1; hero.flip = hero.dir;
      }
      updateCamera(true);
      fade.classList.remove('on');
      setTimeout(() => {
        busy = false;
        if (!(opts && opts.center)) walkTo(side > 0 ? visMin() + 260 : visMax() - 260, hero.y);
        showBanner(area().icon + ' ' + area().name);
        speak([{ id: 'arrive_' + area().id, text: area().arrive, pitch: D.hero.pitch, rate: D.hero.rate }]);
      }, 200);
    }, 380);
  }

  /* ---------- 대화 ---------- */
  const talkEl = $('talk');
  let talkLine = [];
  function openTalk(f) {
    talking = f;
    placeEdges();
    $('talkImg').src = f.img; $('talkImg').alt = f.name;
    $('talkName').textContent = f.name;
    const tag = $('talkTag');
    tag.textContent = f.tag || ''; tag.classList.toggle('hidden', !f.tag);
    talkEl.classList.remove('hidden');
    app.classList.add('is-talking');
    let newly = false;
    if (!save.met.includes(f.id)) { save.met.push(f.id); persist(); newly = true; updateBook(); }
    setLine(f.greet, f.pitch, null, f.rate, f.id + '_greet');
    renderChoices(f, {});
    if (newly) setTimeout(() => { if (talking === f) { showBanner('⭐ ' + f.short + ' 스티커를 받았어요!', 2000); bump($('btnBook')); } }, 600);
  }
  function setLine(text, pitch, pre, rate, id) {
    $('talkText').textContent = text;
    talkLine = (pre || []).concat([{ id, text, pitch, rate }]);
    speak(talkLine);
  }
  function renderChoices(f, asked) {
    const box = $('talkChoices'); box.innerHTML = '';
    f.q.forEach((q, i) => {
      const b = document.createElement('button');
      b.className = 'choice' + (asked[i] ? ' done' : '');
      b.innerHTML = `<span class="ci">${q.icon}</span><span>${q.label}</span>`;
      b.addEventListener('click', () => {
        asked[i] = true;
        setLine(q.a, f.pitch, [{ id: f.id + '_ask' + i, text: q.ask, pitch: D.hero.pitch, rate: D.hero.rate }], f.rate, f.id + '_a' + i);
        renderChoices(f, asked);
      });
      box.appendChild(b);
    });
    const bye = document.createElement('button');
    bye.className = 'choice bye';
    bye.innerHTML = '<span class="ci">👋</span><span>안녕!</span>';
    bye.addEventListener('click', () => {
      setLine(f.bye, f.pitch, [{ id: f.id + '_byehero', text: D.lines.byehero.replace('{short}', f.short), pitch: D.hero.pitch, rate: D.hero.rate }], f.rate, f.id + '_bye');
      box.innerHTML = '';
      const go = document.createElement('button');
      go.className = 'choice bye';
      go.innerHTML = '<span class="ci">🦕</span><span>여행 계속!</span>';
      go.addEventListener('click', () => closeTalk());
      box.appendChild(go);
    });
    box.appendChild(bye);
  }
  function closeTalk(silent) {
    if (!talking) return;
    talking = null;
    talkEl.classList.add('hidden');
    app.classList.remove('is-talking');
    if (!silent) stopSpeak();
    placeEdges();
    if (save.met.length >= D.friends.length && !save.party) setTimeout(showParty, 500);
  }
  $('talkClose').addEventListener('click', () => closeTalk());
  $('talkSay').addEventListener('click', () => speak(talkLine));

  /* ---------- 수첩 / 지도 / 축하 ---------- */
  function bump(el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  function updateBook() {
    $('bookCount').textContent = `${save.met.length}/${D.friends.length}`;
    const list = $('bookList'); list.innerHTML = '';
    D.friends.forEach(f => {
      const met = save.met.includes(f.id);
      const d = document.createElement('button');
      d.className = 'book-item' + (met ? '' : ' unmet');
      const where = D.areas.find(a => a.id === f.area);
      d.innerHTML = `<img src="${f.img}" alt=""><div class="bn">${met ? f.name : '? ' + where.icon}</div>`;
      d.addEventListener('click', () => {
        if (met) speak([{ id: f.id + '_greet', text: f.greet, pitch: f.pitch, rate: f.rate }]);
        else speak([{ id: 'where_' + where.id, text: D.lines.where.replace('{area}', where.name), pitch: D.hero.pitch, rate: D.hero.rate }]);
      });
      list.appendChild(d);
    });
  }
  function openMap() {
    const list = $('mapList'); list.innerHTML = '';
    D.areas.forEach((a, i) => {
      const b = document.createElement('button');
      b.className = 'map-item' + (i === areaIdx ? ' here' : '');
      b.style.backgroundImage = `url(${a.bg})`;
      const fs = D.friends.filter(f => f.area === a.id).map(f => `<img src="${f.img}" alt="" class="${save.met.includes(f.id) ? '' : 'unmet'}">`).join('');
      b.innerHTML = `<div class="mf">${fs}</div><div class="mn">${a.icon} ${a.name}</div>`;
      b.addEventListener('click', () => {
        $('map').classList.add('hidden');
        if (i !== areaIdx) travel(i, i > areaIdx ? 1 : -1, { center: true });
      });
      list.appendChild(b);
    });
    $('map').classList.remove('hidden');
    speak([{ id: 'map', text: D.lines.map, pitch: D.hero.pitch, rate: D.hero.rate }]);
  }
  $('btnMap').addEventListener('click', () => { unlockAudio(); closeTalk(); openMap(); });
  $('btnBook').addEventListener('click', () => {
    unlockAudio(); closeTalk(); updateBook(); $('book').classList.remove('hidden');
    speak([{ id: 'book', text: D.lines.book, pitch: D.hero.pitch, rate: D.hero.rate }]);
  });
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { $(b.dataset.close).classList.add('hidden'); stopSpeak(); }));
  function showParty() {
    save.party = true; persist();
    $('partyFaces').innerHTML = D.friends.map((f, i) => `<img src="${f.img}" alt="" style="animation-delay:${i * 0.15}s">`).join('');
    $('party').classList.remove('hidden');
    speak([{ id: 'alldone', text: D.allDone, pitch: D.hero.pitch, rate: D.hero.rate }]);
  }
  $('btnParty').addEventListener('click', () => { $('party').classList.add('hidden'); stopSpeak(); });

  /* ---------- 읽어 주기 ---------- */
  function stripForSpeech(text) {
    return String(text)
      .replace(/\uFE0F/g, '').replace(/\u200D/g, '')
      .replace(/\p{Extended_Pictographic}/gu, '')
      .replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '').replace(/[\u{1F3FB}-\u{1F3FF}]/gu, '')
      .replace(/[\u20E3\uFE0E]/g, '').replace(/[\u{E0020}-\u{E007F}]/gu, '').replace(/[\uFE00-\uFE0F]/g, '')
      .replace(/[\u2190-\u21FF\u2300-\u23FF\u2600-\u27BF\u2B00-\u2BFF\u25A0-\u25FF]/g, '')
      .replace(/[▶◀✕✓★☆●○■□♥♡]/g, '')
      .replace(/[()\[\]{}"“”]/g, ' ').replace(/['‘’]/g, '')
      .replace(/~/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  const synth = window.speechSynthesis;
  const VOICE_KEY = 'trike-voice';
  let muted = false, voice = null, koVoices = [];
  try { muted = localStorage.getItem('trike-muted') === '1'; } catch (e) { }
  // 아이에게 부드러운 한국어 여성 목소리를 먼저 골라요.
  function voiceScore(v) {
    const n = (v.name + ' ' + (v.voiceURI || '')).toLowerCase();
    let s = 0;
    if (v.lang === 'ko-KR' || v.lang === 'ko_KR') s += 2;
    if (/female|여성|woman|girl/.test(n)) s += 6;
    if (/yuna|유나|heami|해미|sunhi|선희|jimin|지민|seoyeon|서연|sora|소라|nara|나라/.test(n)) s += 5;
    if (/google/.test(n)) s += 3; // 구글 한국어 기본 목소리는 여성이에요
    if (/samsung|삼성/.test(n)) s += 3;
    if (/natural|neural|online|enhanced|premium|wavenet/.test(n)) s += 2;
    if (/(^|[^e])male|남성|minsu|민수|injoon|인준|hyunsu|현수|bongjin|gookmin|jinho/.test(n)) s -= 8;
    if (v.localService) s += 1;
    return s;
  }
  function loadVoices() {
    if (!synth) return;
    const all = synth.getVoices();
    koVoices = all.filter(x => /^ko/i.test(x.lang)).sort((a, b) => voiceScore(b) - voiceScore(a));
    let saved = null; try { saved = localStorage.getItem(VOICE_KEY); } catch (e) { }
    voice = koVoices.find(v => v.voiceURI === saved) || koVoices[0] || null;
  }
  if (synth) { loadVoices(); try { synth.addEventListener('voiceschanged', loadVoices); } catch (e) { } }
  /* 미리 만든 AI 목소리(audio/*.mp3)를 먼저 틀고, 파일이 없으면 기기 목소리로 읽어요. */
  let voiceFiles = null;
  let voiceMode = 'ai';
  try { voiceMode = localStorage.getItem('trike-voicemode') || 'ai'; } catch (e) { }
  fetch('audio/lines.json').then(r => r.json()).then(j => { voiceFiles = j; preloadArea(area().id); }).catch(() => { });
  const player = new Audio();
  player.preload = 'auto';
  let queue = [], qToken = 0;
  const audioUrl = (id) => (voiceMode === 'ai' && id && voiceFiles && voiceFiles[id]) ? 'audio/' + voiceFiles[id] : null;
  const fetched = new Set();
  function prefetch(id) {
    const u = voiceFiles && voiceFiles[id] ? 'audio/' + voiceFiles[id] : null;
    if (!u || fetched.has(u)) return;
    fetched.add(u);
    fetch(u).catch(() => fetched.delete(u));
  }
  function areaIds(aid) {
    const ids = ['arrive_' + aid];
    D.friends.filter(f => f.area === aid).forEach(f => {
      ids.push(f.id + '_greet', f.id + '_ask0', f.id + '_a0', f.id + '_ask1', f.id + '_a1', f.id + '_byehero', f.id + '_bye');
    });
    return ids;
  }
  // 지금 있는 곳 먼저, 그다음 양옆 지역
  function preloadArea(aid) {
    if (!voiceFiles) return;
    const i = D.areas.findIndex(a => a.id === aid);
    areaIds(aid).forEach(prefetch);
    setTimeout(() => {
      [D.areas[i - 1], D.areas[i + 1]].forEach(a => a && areaIds(a.id).forEach(prefetch));
      ['map', 'book', 'soundon', 'alldone'].forEach(prefetch);
    }, 1500);
  }
  // 한 번 열고 나면 나머지 목소리도 천천히 받아 두어 인터넷 없이도 들려요.
  let cacheAllStarted = false;
  function cacheAllLater() {
    if (cacheAllStarted) return; cacheAllStarted = true;
    setTimeout(async () => {
      if (!voiceFiles) return;
      for (const id of Object.keys(voiceFiles)) {
        const u = 'audio/' + voiceFiles[id];
        if (fetched.has(u)) continue;
        fetched.add(u);
        try { await fetch(u); } catch (e) { fetched.delete(u); }
        await new Promise(r => setTimeout(r, 150));
      }
    }, 15000);
  }
  function stopSpeak() {
    qToken++; queue = [];
    player.onended = null; player.onerror = null;
    try { player.pause(); } catch (e) { }
    if (synth) { try { synth.cancel(); } catch (e) { } }
  }
  let unlocked = false;
  function unlockAudio() {
    if (unlocked) return; unlocked = true;
    if (synth) { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } catch (e) { } }
  }
  function speak(items) {
    if (muted) return;
    stopSpeak();
    const tok = qToken;
    queue = items.slice();
    playNext(tok);
  }
  function playNext(tok) {
    if (tok !== qToken) return;
    const it = queue.shift();
    if (!it) return;
    const url = audioUrl(it.id);
    if (url) {
      player.onended = () => playNext(tok);
      player.onerror = () => deviceSay(it, tok);
      player.src = url;
      window.__lastAudio = url;
      (window.__audioLog = window.__audioLog || []).push(url);
      const p = player.play();
      if (p && p.catch) p.catch((e) => { if (e && e.name === 'AbortError') return; deviceSay(it, tok); });
    } else deviceSay(it, tok);
  }
  function deviceSay(it, tok) {
    if (tok !== qToken) return;
    player.onended = null; player.onerror = null;
    const t = stripForSpeech(it.text);
    if (!synth || !t) { playNext(tok); return; }
    (window.__deviceLog = window.__deviceLog || []).push(it.id || t);
    const u = new SpeechSynthesisUtterance(t);
    u.lang = 'ko-KR'; if (voice) u.voice = voice;
    u.rate = it.rate || 0.9; u.pitch = Math.max(0.9, Math.min(1.8, it.pitch || 1.2)); u.volume = 0.95;
    u.onend = () => playNext(tok); u.onerror = () => playNext(tok);
    synth.speak(u);
  }
  function setMuted(m) {
    muted = m;
    try { localStorage.setItem('trike-muted', m ? '1' : '0'); } catch (e) { }
    $('soundIcon').textContent = muted ? '🔇' : '🔊';
    $('soundOn').classList.toggle('on', !muted); $('soundOff').classList.toggle('on', muted);
    if (muted) stopSpeak();
  }
  function openSound() {
    loadVoices();
    setMuted(muted);
    const list = $('voiceList'); list.innerHTML = '';
    const modes = [
      { m: 'ai', icon: '🌸', label: '트리 목소리 (추천)' },
      { m: 'device', icon: '📱', label: '기기 목소리' }
    ];
    modes.forEach(o => {
      const b = document.createElement('button');
      b.className = 'choice' + (voiceMode === o.m ? ' on' : '');
      b.dataset.mode = o.m;
      b.innerHTML = `<span class="ci">${o.icon}</span><span>${o.label}</span><span class="vn"></span>`;
      if (o.m === 'device') b.querySelector('.vn').textContent = voice ? voice.name : '';
      b.addEventListener('click', () => {
        voiceMode = o.m; try { localStorage.setItem('trike-voicemode', o.m); } catch (e) { }
        list.querySelectorAll('.choice').forEach(x => x.classList.toggle('on', x === b));
        if (muted) setMuted(false);
        speak([{ id: 'soundon', text: D.lines.soundon, pitch: D.hero.pitch, rate: D.hero.rate }]);
      });
      list.appendChild(b);
    });
    $('sound').classList.remove('hidden');
  }
  $('btnSound').addEventListener('click', () => { unlockAudio(); closeTalk(); openSound(); });
  $('soundOn').addEventListener('click', () => { setMuted(false); speak([{ id: 'soundon', text: D.lines.soundon, pitch: D.hero.pitch, rate: D.hero.rate }]); });
  $('soundOff').addEventListener('click', () => setMuted(true));
  setMuted(muted);

  /* ---------- 시작 ---------- */
  $('btnStart').addEventListener('click', () => {
    unlockAudio();
    $('intro').classList.add('hidden');
    started = true;
    $('hint').classList.remove('hidden');
    showBanner(area().icon + ' ' + area().name);
    cacheAllLater();
    speak([{ id: 'intro', text: D.intro, pitch: D.hero.pitch, rate: D.hero.rate }]);
  });

  window.addEventListener('resize', layout);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 200));
  document.addEventListener('contextmenu', e => e.preventDefault());
  Object.values(imgs).forEach(im => im.addEventListener('load', () => { backdrop = null; }));

  setArea(areaIdx);
  { const p = freeSpot(); hero.x = hero.tx = p[0]; hero.y = hero.ty = p[1]; }
  updateBook();
  layout();
  requestAnimationFrame(loop);

  // 테스트용 상태 보기
  window.__trike = { hero, layout, get voices() { return koVoices.map(v => v.name); },  get area() { return area().id; }, get talking() { return talking && talking.id; }, get met() { return save.met.slice(); }, toScreen, get busy() { return busy; } };

  /* ---------- 오프라인(서비스 워커) ---------- */
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
        .then(reg => { try { reg.update(); } catch (e) { } })
        .catch(() => { });
    });
  }
})();
