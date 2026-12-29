/* 곤충 탐험대 — 메인 엔진 (온보딩 · 작아작아 머신 · 캔버스 탐험 · 도감 · 퀴즈 · 몸 교실) */
(() => {
  'use strict';
  const D = window.INSECT_DATA;
  const A = window.INSECT_AUDIO;
  const $ = (id) => document.getElementById(id);

  const WW = 1600, WH = 900;
  const SAVE_KEY = 'insect-explorer-v1';

  /* ---------- 저장 상태 (이 기기 localStorage에만 저장) ---------- */
  let state = {
    registered: false,
    name: '',
    gender: 'boy',
    photo: null,
    area: 'meadow',
    found: [],
    stars: 0,
    introSeen: false,
    partyShown: false
  };
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    Object.assign(state, raw);
  } catch (e) {}
  const saveState = () => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {}
  };
  const explorerName = () => (state.name && state.name.trim()) ? state.name.trim() : '탐험가';
  const charImgSrc = () => state.gender === 'girl' ? 'assets/chars/girl.webp' : 'assets/chars/boy.webp';
  const avatarSrc = () => state.photo || charImgSrc();

  /* ---------- 이미지 프리로드 ---------- */
  const imgs = {};
  function loadImg(src) {
    if (!src) return null;
    if (imgs[src]) return imgs[src];
    const im = new Image();
    im.decoding = 'async';
    im.src = src;
    imgs[src] = im;
    return im;
  }
  const ready = (im) => im && im.complete && im.naturalWidth > 0;

  loadImg('assets/chars/boy.webp');
  loadImg('assets/chars/girl.webp');
  loadImg('assets/chars/machine.webp');
  D.areas.forEach(a => loadImg(a.bg));
  D.insects.forEach(i => { if (i.phoneSprite) loadImg(i.phoneSprite); });
  loadImg('assets/bg/dragonfly_reed.webp');
  loadImg('assets/bg/flower_phone_v12.webp');
  D.insects.forEach(i => { if (i.poseSprite) loadImg(i.poseSprite); });
  D.insects.forEach(i => { loadImg('assets/insects/' + i.id + '.webp'); if (i.sprite === 'pose') loadImg('assets/insects/pose/' + i.id + '.webp'); });

  let faceImg = null;
  function refreshFaceImg() {
    if (state.photo) {
      faceImg = new Image();
      faceImg.src = state.photo;
    } else {
      faceImg = null;
    }
  }
  refreshFaceImg();

  /* ---------- 캔버스 & 월드 상태 ---------- */
  const canvas = $('world');
  const ctx = canvas.getContext('2d');
  const appEl = $('app');

  let areaIdx = Math.max(0, D.areas.findIndex(a => a.id === state.area));
  const area = () => D.areas[areaIdx];
  const insectsHere = () => D.insects.filter(i => i.area === area().id);

  const HERO_H = 290; // 탐험가 키 (월드 단위) — 태블릿에서도 얼굴이 잘 보이게
  // 장소별 탐험가 시작 위치: 곤충·이름표와 겹치지 않는 자리
  // 탐험가는 걷지 않고 각 장소의 흙길 위에 가만히 서 있음 (부드러운 숨쉬기만)
  const START_POS = {
    meadow: { x: 800, y: 815 },
    flower: { x: 800, y: 805 },
    forest: { x: 800, y: 810 },
    pond:   { x: 800, y: 815 },
    night:  { x: 800, y: 815 }
  };
  // 세로 휴대폰: 숲은 나무줄기의 매미·하늘소가 보이도록 카메라를 왼쪽으로 두고, 탐험가는 그 화면 안의 흙길에 섬
  const PHONE_START = {
    forest: { x: 500, y: 815, camLeft: 190 },
    pond: { x: 800, y: 815, camLeft: 552 }
  };
  const startPosFor = (id) => {
    if (portrait && PHONE_START[id]) {
      const base = PHONE_START[id];
      return { ...base, y: Math.min(base.y, 798) };
    }
    const base = START_POS[id] || { x: 800, y: 810 };
    if (portrait && vw <= 380) {
      // 작은 휴대폰에서는 이름표가 발밑에 들어가도록 탐험가를 길 위쪽으로 조금 이동
      return { ...base, y: 778 };
    }
    if (portrait) return { ...base, y: Math.min(base.y, 798) };
    if (!portrait) return { x: base.x, y: Math.min(base.y, 778) };
    return base;
  };
  function placeHeroOnPath() {
    const p = startPosFor(area().id);
    hero.x = p.x; hero.y = p.y;
    hero.tx = p.x; hero.ty = p.y;
    hero.moving = false; hero.onArrive = null;
  }

  const hero = {
    x: 800, y: 815, tx: 800, ty: 815,
    moving: false, flip: 1, phase: 0, amt: 0,
    onArrive: null
  };
  let worldActive = false;
  let busy = false;
  let time = 0;
  let hintDone = false;
  const ripples = [];
  const dusts = [];
  const particles = [];

  function initParticles() {
    particles.length = 0;
    for (let i = 0; i < 24; i++) {
      particles.push({
        x: Math.random() * WW,
        y: 80 + Math.random() * (WH - 180),
        r: 3 + Math.random() * 6,
        vx: -14 + Math.random() * 28,
        vy: -10 + Math.random() * 22,
        ph: Math.random() * Math.PI * 2
      });
    }
  }
  initParticles();

  /* ---------- 뷰포트 & 카메라 ---------- */
  let vw = 0, vh = 0, dpr = 1, k = 1, ox = 0, oy = 0, portrait = false, camX = null;
  function viewport() {
    const v = window.visualViewport;
    return { w: Math.round(v ? v.width : window.innerWidth), h: Math.round(v ? v.height : window.innerHeight) };
  }
  function layout() {
    const s = viewport();
    vw = s.w; vh = s.h;
    appEl.style.width = vw + 'px';
    appEl.style.height = vh + 'px';
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    portrait = vw / vh < 1.15;
    if (worldActive) placeHeroOnPath();
    if (!portrait) {
      k = Math.max(vw / WW, vh / WH);
      oy = (vh - WH * k) * 0.65;
    } else {
      k = Math.max(vh / WH, vw / 860);
      oy = (vh - WH * k) * 0.5;
    }
    camX = null;
    updateCamera(true);
  }
  function updateCamera(snap) {
    const worldW = WW * k;
    let want;
    if (worldW <= vw + 1) {
      want = (vw - worldW) / 2;
    } else {
      const phoneCam = portrait ? PHONE_START[area().id] : null;
      if (phoneCam && phoneCam.camLeft != null) {
        want = -phoneCam.camLeft * k;
      } else {
        want = vw / 2 - hero.x * k;
      }
      want = Math.min(0, Math.max(vw - worldW, want));
    }
    camX = (snap || camX === null) ? want : camX + (want - camX) * 0.09;
    ox = camX;
  }
  const toWorld = (sx, sy) => [(sx - ox) / k, (sy - oy) / k];
  const depthScale = (y) => {
    const a = area();
    return 0.92 + 0.10 * Math.min(1, Math.max(0, (y - a.yMin) / (a.yMax - a.yMin)));
  };

  // 모자 챙 아래쪽 경계선 (캐릭터 원본 픽셀 좌표)
  const BRIM_BOY = [[0, 128], [30, 118], [55, 106], [80, 95], [105, 85], [130, 77], [155, 71], [180, 66], [205, 64], [230, 70], [255, 84], [291, 100]];
  const BRIM_GIRL = [[0, 122], [30, 112], [55, 100], [80, 90], [105, 80], [130, 72], [155, 66], [180, 62], [205, 62], [230, 70], [255, 84], [286, 98]];

  /* 얼굴 사진을 부드러운 원형(가장자리 페더링)으로 만든 스프라이트 */
  let faceSpriteCache = null, faceSpriteSrc = null;
  function faceSprite() {
    if (!faceImg || !ready(faceImg)) return null;
    if (faceSpriteCache && faceSpriteSrc === faceImg.src) return faceSpriteCache;
    const S = 256;
    const cv = document.createElement('canvas');
    cv.width = S; cv.height = S;
    const g = cv.getContext('2d');
    const iw = faceImg.naturalWidth, ih = faceImg.naturalHeight;
    const side = Math.min(iw, ih);
    const sx = (iw - side) / 2;
    const sy = Math.max(0, (ih - side) / 2 - side * 0.04);
    // 얼굴이 동그라미를 꽉 채우도록 가운데를 조금 확대해서 자름
    const z = 0.78;
    const cs = side * z;
    g.drawImage(faceImg, sx + (side - cs) / 2, sy + (side - cs) * 0.42, cs, cs, 0, 0, S, S);
    const mask = document.createElement('canvas');
    mask.width = S; mask.height = S;
    const m = mask.getContext('2d');
    const grd = m.createRadialGradient(S / 2, S / 2, S * 0.36, S / 2, S / 2, S * 0.5);
    grd.addColorStop(0, 'rgba(0,0,0,1)');
    grd.addColorStop(0.8, 'rgba(0,0,0,1)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    m.fillStyle = grd;
    m.fillRect(0, 0, S, S);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(mask, 0, 0);
    faceSpriteCache = cv; faceSpriteSrc = faceImg.src;
    return cv;
  }

  let hintRectCache = null;
  /* ---------- 탐험가 캐릭터 그리기 (걷기 애니메이션 + 원형 얼굴 사진) ---------- */
  function drawExplorer(c, x, y, sc, flip, walkAmt, walkPhase, showName = true, idleT = 0, avoidHint = false) {
    const im = loadImg(charImgSrc());
    if (!ready(im)) return;
    const h = HERO_H * sc;
    const w = h * (im.naturalWidth / im.naturalHeight);
    const bob = Math.abs(Math.sin(walkPhase)) * 12 * walkAmt * sc;
    const tilt = Math.sin(walkPhase) * 0.065 * walkAmt;

    c.save();
    c.translate(x, y);

    // 그림자
    c.fillStyle = 'rgba(20, 38, 16, 0.28)';
    c.beginPath();
    c.ellipse(0, 4 * sc, w * 0.32, 11 * sc, 0, 0, Math.PI * 2);
    c.fill();

    // 캐릭터 본체 + 걷기 바운스
    c.save();
    c.translate(0, -bob);
    c.rotate(tilt);
    // 가만히 서 있을 때 아주 살짝 숨쉬는 움직임 (발은 땅에 고정)
    const breath = 1 + Math.sin(idleT * 1.8) * 0.006 * (1 - Math.min(1, walkAmt));
    c.scale(flip, breath);
    c.drawImage(im, -w / 2, -h, w, h);

    // 등록된 얼굴 사진: 모자 아래 얼굴 전체를 둥글게 덮고, 모자 챙은 그 위에 다시 그려 사진이 모자를 가리지 않게 함
    if (faceImg && ready(faceImg)) {
      const girl = state.gender === 'girl';
      // 캐릭터 원본 픽셀 좌표 (가로는 291/286, 세로 560)
      const px = girl ? 164 : 175;
      const py = girl ? 134 : 132;
      const pr = girl ? 52 : 52;
      const kx = w / im.naturalWidth, ky = h / im.naturalHeight;
      const fx = (px - im.naturalWidth / 2) * kx;
      const fy = (py - im.naturalHeight) * ky;
      const fr = pr * ky;
      const spr = faceSprite();
      if (spr) {
        c.save();
        c.translate(fx, fy);
        c.scale(flip, 1);
        c.drawImage(spr, -fr * kx / ky, -fr, fr * 2 * kx / ky, fr * 2);
        c.restore();
        // 모자(챙 포함)를 사진 위에 다시 그림
        const brim = girl ? BRIM_GIRL : BRIM_BOY;
        c.save();
        c.beginPath();
        c.moveTo((-im.naturalWidth / 2) * kx - 2, -h - 2);
        c.lineTo((im.naturalWidth / 2) * kx + 2, -h - 2);
        for (let i = brim.length - 1; i >= 0; i--) {
          c.lineTo((brim[i][0] - im.naturalWidth / 2) * kx, (brim[i][1] - im.naturalHeight) * ky);
        }
        c.closePath();
        c.clip();
        c.drawImage(im, -w / 2, -h, w, h);
        c.restore();
      }
    }
    c.restore();

    // 발밑 이름표
    if (showName) {
      const nm = explorerName();
      c.font = `700 ${Math.round(20 * sc)}px Jua, sans-serif`;
      const tw = c.measureText(nm).width + 20 * sc;
      const th = 28 * sc;
      let ty = 12 * sc;
      let tx = 0;
      if (avoidHint) {
        const hint = $('hint');
        let overlaps = oy + (y + ty + th + 3) * k > vh - 8;
        if (hint) {
          const hintKey = vw + 'x' + vh + ':' + hint.textContent + ':' + (document.fonts ? document.fonts.status : '');
          const wasHidden = hint.classList.contains('hidden');
          if (!wasHidden || !hintRectCache || hintRectCache.key !== hintKey) {
            const oldVisibility = hint.style.visibility;
            if (wasHidden) {
              hint.style.visibility = 'hidden';
              hint.classList.remove('hidden');
            }
            const r = hint.getBoundingClientRect();
            if (wasHidden) {
              hint.classList.add('hidden');
              hint.style.visibility = oldVisibility;
            }
            hintRectCache = { key: hintKey, rect: { left: r.left, right: r.right, top: r.top, bottom: r.bottom } };
          }
          const hr = hintRectCache.rect;
          const cr = canvas.getBoundingClientRect();
          const collides = (testY, testX = 0) => {
            const left = ox + (x + testX - tw / 2) * k, right = ox + (x + testX + tw / 2) * k;
            const top = oy + (y + testY) * k, bottom = oy + (y + testY + th) * k;
            return right > hr.left - cr.left - 6 && left < hr.right - cr.left + 6 &&
              bottom > hr.top - cr.top - 6 && top < hr.bottom - cr.top + 6;
          };
          overlaps = overlaps || collides(ty);
        }
        if (overlaps) {
          const candidates = [
            { x: 0, y: -h - th - 10 * sc },
            { x: w * 0.48 + tw / 2, y: -h * 0.38 },
            { x: -w * 0.48 - tw / 2, y: -h * 0.38 },
            { x: w * 0.48 + tw / 2, y: -h * 0.65 },
            { x: -w * 0.48 - tw / 2, y: -h * 0.65 },
            { x: 0, y: -h - th - 45 * sc }
          ];
          const cr = canvas.getBoundingClientRect();
          const hr = hintRectCache ? hintRectCache.rect : null;
          const boxes = insectsHere().map(ins => {
            const im = loadImg(portrait && ins.phoneSprite ? ins.phoneSprite : (ins.poseSprite || (ins.sprite === 'pose' ? 'assets/insects/pose/' + ins.id + '.webp' : 'assets/insects/' + ins.id + '.webp')));
            const b = ready(im) ? insectBox(ins, im) : { w: 0, h: 0 };
            const m = (ins.pose === 'hover' || ins.pose === 'glow') ? 12 : 4;
            return [ox + (ix(ins) - b.w / 2 - m) * k, oy + (iy(ins) - b.h - m) * k,
                    ox + (ix(ins) + b.w / 2 + m) * k, oy + (iy(ins) + m) * k];
          });
          for (const el of document.querySelectorAll('.edge, .hud button, .hud .area-chip')) {
            const r = el.getBoundingClientRect();
            if (r.width && r.height) boxes.push([r.left-cr.left, r.top-cr.top, r.right-cr.left, r.bottom-cr.top]);
          }
          if (hr) boxes.push([hr.left-cr.left-6, hr.top-cr.top-6, hr.right-cr.left+6, hr.bottom-cr.top+6]);
          let best = candidates[0], bestScore = Infinity;
          candidates.forEach((cand, idx) => {
            const l=ox+(x+cand.x-tw/2)*k, t=oy+(y+cand.y)*k;
            const r=l+tw*k, b=t+th*k;
            let score=idx*0.01;
            if (l<6 || r>vw-6 || t<6 || b>vh-12) score+=10000;
            for(const q of boxes) {
              score += Math.max(0,Math.min(r,q[2])-Math.max(l,q[0])) * Math.max(0,Math.min(b,q[3])-Math.max(t,q[1]));
            }
            if(score<bestScore){bestScore=score;best=cand;}
          });
          tx=best.x; ty=best.y;
        }
        hero.nameTag = { x: x + tx - tw / 2, y: y + ty, w: tw, h: th };
      }
      c.fillStyle = 'rgba(255, 253, 240, 0.92)';
      c.strokeStyle = '#4caf50';
      c.lineWidth = 2.5 * sc;
      c.beginPath();
      c.roundRect(tx - tw / 2, ty, tw, th, 999);
      c.fill();
      c.stroke();
      c.fillStyle = '#2c2419';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(nm, tx, ty + th / 2);
    }
    c.restore();
  }

  /* ---------- 월드 렌더 루프 ---------- */
  let lastT = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    time += dt;

    if (worldActive) {
      updateWorld(dt);
      avoidInsectsWithUi();
      renderWorld();
    }
    requestAnimationFrame(tick);
  }

  function updateWorld(dt) {
    if (hero.moving) {
      const dx = hero.tx - hero.x;
      const dy = hero.ty - hero.y;
      const dist = Math.hypot(dx, dy);
      const speed = 380;
      if (dist < 10) {
        hero.x = hero.tx;
        hero.y = hero.ty;
        hero.moving = false;
        const cb = hero.onArrive;
        hero.onArrive = null;
        if (cb) cb();
      } else {
        hero.x += (dx / dist) * speed * dt;
        hero.y += (dy / dist) * speed * dt;
        if (Math.abs(dx) > 4) hero.flip = dx >= 0 ? 1 : -1;
        hero.phase += dt * 13;
        if (Math.random() < 0.25) {
          dusts.push({ x: hero.x, y: hero.y + 4, r: 5 + Math.random() * 5, a: 0.7 });
        }
      }
    }
    hero.amt += ((hero.moving ? 1 : 0) - hero.amt) * Math.min(1, dt * 12);
    hero.idle = (hero.idle || 0) + dt;
    updateCamera(false);

    for (let i = ripples.length - 1; i >= 0; i--) {
      ripples[i].t += dt;
      if (ripples[i].t > 0.75) ripples.splice(i, 1);
    }
    for (let i = dusts.length - 1; i >= 0; i--) {
      dusts[i].a -= dt * 1.4;
      dusts[i].r += dt * 12;
      if (dusts[i].a <= 0) dusts.splice(i, 1);
    }
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt + Math.sin(time * 2 + p.ph) * 8 * dt;
      if (p.x < -20) p.x = WW + 20;
      if (p.x > WW + 20) p.x = -20;
      if (p.y < 60) p.y = WH - 100;
      if (p.y > WH - 80) p.y = 80;
    }
  }

  function renderWorld() {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#233b1f';
    ctx.fillRect(0, 0, vw, vh);

    ctx.translate(ox, oy);
    ctx.scale(k, k);

    // 1. 배경
    const bgIm = loadImg(portrait && area().id === 'flower' ? 'assets/bg/flower_phone_v12.webp' : area().bg);
    if (ready(bgIm)) {
      ctx.drawImage(bgIm, 0, 0, WW, WH);
    }

    // 2. 바닥 탭 물결 & 발자국 먼지
    for (const r of ripples) {
      const p = r.t / 0.75;
      ctx.strokeStyle = `rgba(255, 248, 170, ${1 - p})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 16 + p * 44, 7 + p * 18, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const d of dusts) {
      ctx.fillStyle = `rgba(255, 248, 224, ${d.a * 0.65})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 고추잠자리가 앉은 갈대: 물가의 갈대숲에서 발밑까지 이어지는 줄기
    if (area().id === 'pond') {
      const reed = loadImg('assets/bg/dragonfly_reed.webp');
      if (ready(reed)) ctx.drawImage(reed, 600, 170, 140, 260);
    }

    // 휴대폰 풀밭: 가운데에는 클로버가 없어서, 배경에서 오려낸 클로버를 무당벌레 자리에 둠
    if (portrait && area().id === 'meadow') {
      const cl = loadImg('assets/bg/phone_clover.webp');
      if (ready(cl)) {
        const cw = 168, ch = cw * (cl.naturalHeight / cl.naturalWidth);
        // 잎 중심이 무당벌레 아래에 오도록
        ctx.drawImage(cl, 648 - cw * 0.52, 700 - ch * 0.42, cw, ch);
      }
    }

    if (portrait && area().id === 'night') {
      const moth = D.insects.find(i => i.id === 'moth');
      const mi = loadImg(moth.phoneSprite);
      if (ready(mi)) {
        const b = insectBox(moth, mi);
        const ang = (moth.rot || 0) * Math.PI / 180;
        const lx = -b.w * .28, ly = -b.h * .30;
        const sx = ix(moth) + lx * Math.cos(ang) - ly * Math.sin(ang);
        const sy = iy(moth) + lx * Math.sin(ang) + ly * Math.cos(ang);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgb(48, 76, 61)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.bezierCurveTo(sx + 3, sy + 80, sx + 35, iy(moth) + 100, sx + 28, 760);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(84, 111, 76, .65)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 꽃밭은 태블릿과 휴대폰 각각의 배경 그림에 꽃을 함께 그렸음

    // 3. 정렬 가능한 엔티티 목록 (작아작아 머신 + 곤충 6마리 + 탐험가)
    const drawables = [];

    if (area().id === 'meadow') {
      drawables.push({
        y: 930,
        draw: () => {
          const mIm = loadImg('assets/chars/machine.webp');
          if (!ready(mIm)) return;
          const mh = 310;
          const mw = mh * (mIm.naturalWidth / mIm.naturalHeight);
          const mx = 168, my = 846;
          ctx.save();
          // 바닥에 닿는 부드러운 그림자
          const sh = ctx.createRadialGradient(mx + 6, my + 2, 8, mx + 6, my + 2, mw * 0.48);
          sh.addColorStop(0, 'rgba(16, 28, 8, 0.48)');
          sh.addColorStop(1, 'rgba(18, 32, 10, 0)');
          ctx.fillStyle = sh;
          ctx.beginPath(); ctx.ellipse(mx + 8, my + 6, mw * 0.50, 22, 0, 0, Math.PI * 2); ctx.fill();
          ctx.drawImage(mIm, mx - mw / 2, my - mh, mw, mh);
          const tuft = loadImg('assets/bg/fg_machine_grass.webp');
          if (ready(tuft)) {
            const tw = mw * 1.28;
            const th = tw * (tuft.naturalHeight / tuft.naturalWidth);
            ctx.drawImage(tuft, mx - tw / 2 + 4, my - th * 0.50, tw, th);
          }
          ctx.font = '700 18px Jua, sans-serif';
          ctx.fillStyle = 'rgba(255,253,240,0.92)';
          ctx.beginPath(); ctx.roundRect(mx - 62, my - mh - 30, 124, 26, 999); ctx.fill();
          ctx.fillStyle = '#2f5c28'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('🔬 작아작아 머신', mx, my - mh - 17);
          ctx.restore();
        }
      });
    }

    for (const ins of insectsHere()) {
      const sortY = ins.flying ? Math.max(area().yMin, iy(ins) + 180) : iy(ins);
      drawables.push({
        y: sortY,
        draw: () => drawInsect(ins)
      });
    }

    drawables.push({
      y: hero.y,
      draw: () => drawExplorer(ctx, hero.x, hero.y, depthScale(hero.y), hero.flip, hero.amt, hero.phase, true, hero.idle || 0, true)
    });

    // 앞쪽 풀잎/잎 레이어: 배경에서 오려낸 앞쪽 식물이 바닥·줄기 곤충을 일부 가려 깊이감을 줌 (탐험가와 y로 정렬)
    // 새 꽃밭 배경에는 앞쪽 풀과 작은 꽃이 이미 그려져 있음
    const fgIm = area().id === 'flower' ? null : loadImg('assets/bg/fg_' + area().id + '.webp');
    if (ready(fgIm)) {
      drawables.push({
        y: area().fgY || 905,
        draw: () => ctx.drawImage(fgIm, 0, 0, WW, WH)
      });
    }

    drawables.sort((a, b) => a.y - b.y);
    drawables.forEach(d => d.draw());

    // 4. 지역별 환경 입자 (꽃가루, 꽃잎, 나뭇잎, 반딧불 등)
    const amb = area().ambient;
    for (const p of particles) {
      ctx.save();
      if (amb === 'fireflies') {
        const glow = 0.4 + 0.6 * Math.sin(time * 4 + p.ph);
        ctx.fillStyle = `rgba(255, 240, 110, ${glow})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.1, 0, Math.PI * 2); ctx.fill();
      } else if (amb === 'petals') {
        ctx.fillStyle = 'rgba(255, 196, 214, 0.72)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * 1.3, p.r * 0.7, time + p.ph, 0, Math.PI * 2); ctx.fill();
      } else if (amb === 'ripples') {
        ctx.fillStyle = 'rgba(210, 244, 255, 0.55)';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.7, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255, 252, 200, 0.55)';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  // 실제 몸길이(mm) → 화면 크기. 제곱근으로 압축해 아주 작은 곤충도 알아볼 수 있게 하되 크기 순서는 실제와 같게.
  function insectLongest(ins) {
    const mm = ins.sizeMm || 20;
    // 실제 몸길이(mm)에 비례하되 지수 0.72로 완만하게: 사마귀(80mm)와 무당벌레(7mm)가 확실히 다르게 보이도록
    return Math.max(30, 11.2 * Math.pow(mm, 0.72));
  }
  // 세로 휴대폰에서는 가운데 흙길 주변만 보이므로, 장소별 휴대폰 전용 자리를 씀
  function insectRot(ins) { return (portrait && ins.phoneRot != null) ? ins.phoneRot : (ins.rot || 0); }
  function ix(ins) { return (portrait && ins.phoneX != null) ? ins.phoneX : ins.x; }
  function iy(ins) { return (portrait && ins.phoneY != null) ? ins.phoneY : ins.y; }

  function insectBox(ins, im) {
    const ar = im.naturalWidth / im.naturalHeight;
    const ps = (portrait && ins.phonePscale != null) ? ins.phonePscale : (ins.pscale || 1);
    const L = insectLongest(ins) * depthScale(iy(ins)) * ps;
    const w = ar >= 1 ? L : L * ar;
    const h = ar >= 1 ? L / ar : L;
    return { w, h };
  }
  function tinySparkle(x, y, r, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#fff7b0';
    ctx.shadowColor = 'rgba(255, 236, 140, 0.9)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rr = i % 2 ? r * 0.38 : r;
      const ang = -Math.PI / 2 + i * Math.PI / 4;
      ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 곤충 실루엣 바깥으로 부드럽게 퍼지는 옅은 밝은 빛 (외곽선이 아니라 번짐)
  const rimCache = new Map();
  const smallRimCache = new Map();
  function makeRim(im, w, h) {
    try {
      const dpr = 2;
      const R = Math.max(3.5, Math.min(10, Math.max(w, h) * 0.075));
      const pad = Math.ceil(R * 2.2);
      const c = document.createElement('canvas');
      c.width = Math.ceil((w + pad * 2) * dpr);
      c.height = Math.ceil((h + pad * 2) * dpr);
      const g = c.getContext('2d');
      g.scale(dpr, dpr);
      // 실루엣을 밝은 크림색으로
      const sil = document.createElement('canvas');
      sil.width = c.width; sil.height = c.height;
      const sg = sil.getContext('2d');
      sg.scale(dpr, dpr);
      sg.drawImage(im, pad, pad, w, h);
      sg.globalCompositeOperation = 'source-in';
      sg.fillStyle = '#fffbe0';
      sg.fillRect(0, 0, sil.width, sil.height);
      g.filter = 'blur(' + R.toFixed(1) + 'px)';
      g.globalAlpha = 1;
      for (let i = 0; i < 2; i++) g.drawImage(sil, 0, 0, sil.width / dpr, sil.height / dpr);
      g.filter = 'none';
      // 곤충 안쪽은 비워서 바깥 테두리 빛만 남김
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'destination-out';
      g.drawImage(im, pad, pad, w, h);
      return { c, pad, dpr };
    } catch (e) { return null; }
  }

  let mosquitoWingCache = null;
  function mosquitoWing(im) {
    if (mosquitoWingCache && mosquitoWingCache.source === im) return mosquitoWingCache.canvas;
    const c = document.createElement('canvas');
    c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext('2d');
    g.beginPath();
    g.moveTo(c.width * .44, c.height * .36);
    g.lineTo(c.width * .44, 0);
    g.lineTo(c.width * .86, 0);
    g.lineTo(c.width * .86, c.height * .30);
    g.lineTo(c.width * .53, c.height * .36);
    g.closePath();
    g.clip();
    g.drawImage(im, 0, 0);
    mosquitoWingCache = { source: im, canvas: c };
    return c;
  }

  function drawInsect(ins) {
    const src = ins.poseSprite || (ins.sprite === 'pose' ? 'assets/insects/pose/' + ins.id + '.webp' : 'assets/insects/' + ins.id + '.webp');
    let im = loadImg(portrait && ins.phoneSprite ? ins.phoneSprite : src);
    if (!ready(im)) im = loadImg(src);
    if (!ready(im)) im = loadImg('assets/insects/' + ins.id + '.webp');
    if (!ready(im)) return;
    const isFound = state.found.includes(ins.id);
    const seed = ix(ins) * 0.01 + iy(ins) * 0.02;
    const pose = (ins.pose || (ins.flying ? 'hover' : 'ground'));
    const { w, h } = insectBox(ins, im);
    const airborne = pose === 'hover' || pose === 'glow';
    // 날아다니는 곤충만 공중에서 살짝 움직이고, 붙어 있는 곤충은 풀잎과 함께 아주 조금 흔들리기만 함 (공중 둥실거림 없음)
    const bobY = airborne ? Math.sin(time * 3.2 + seed) * Math.max(4, h * 0.06) : 0;
    const bobX = airborne ? Math.cos(time * 1.7 + seed) * Math.max(3, w * 0.04) : 0;
    const winged = ['cabbage_butterfly', 'swallowtail', 'honeybee', 'hornet', 'hoverfly', 'red_dragonfly', 'mosquito', 'fly', 'moth', 'firefly'].includes(ins.id);
    const flutter = winged && airborne ? 1 + Math.sin(time * 16 + seed) * 0.045 : 1;
    const baseRot = insectRot(ins) * Math.PI / 180;
    const sway = airborne ? 0 : Math.sin(time * 1.1 + seed) * 0.012 + (Math.sin(time * 1.3 + seed * 3) > 0.93 ? Math.sin(time * 40) * 0.01 : 0);
    // 줄기에 붙은 진딧물과 물 위의 소금쟁이는 닿는 지점에 고정
    const night = area().id === 'night';

    ctx.save();
    ctx.translate(ix(ins) + bobX, iy(ins) + bobY);

    // 닿아 있는 곳에만 작고 부드러운 그림자
    if (pose === 'water' && ins.feet) {
      ctx.save();
      ctx.rotate(baseRot);
      for (let i = 0; i < ins.feet.length; i++) {
        const f = ins.feet[i];
        const fx = (f[0] - 0.5) * w;
        const fy = (f[1] - 1) * h;
        const rp = (time * 0.55 + seed + i * 0.173) % 1;
        const small = i < 2 ? 0.72 : 1;
        // 발이 수면을 누르는 작은 오목한 자국
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(1, 0.58);
        const dg = ctx.createRadialGradient(0, 0, 0.3, 0, 0, 5.5 * small);
        dg.addColorStop(0, 'rgba(8, 48, 62, 0.48)');
        dg.addColorStop(0.55, 'rgba(8, 48, 62, 0.25)');
        dg.addColorStop(1, 'rgba(8, 48, 62, 0)');
        ctx.fillStyle = dg;
        ctx.beginPath(); ctx.arc(0, 0, 5.5 * small, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        ctx.strokeStyle = 'rgba(232, 250, 250, 0.82)';
        ctx.lineWidth = 1.15;
        ctx.beginPath(); ctx.ellipse(fx, fy + 0.4, 4.2 * small, 2.4 * small, 0, 0.05, Math.PI * 0.95); ctx.stroke();

        ctx.strokeStyle = 'rgba(232, 250, 250,' + (0.78 * (1 - rp)) + ')';
        ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.ellipse(fx, fy, (5.5 + rp * 10) * small, (3.1 + rp * 5.5) * small, 0, 0, Math.PI * 2); ctx.stroke();

        const rp2 = (rp + 0.5) % 1;
        ctx.strokeStyle = 'rgba(12, 65, 82,' + (0.28 * (1 - rp2)) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(fx + 0.5, fy + 1, (5.5 + rp2 * 10) * small, (3.1 + rp2 * 5.5) * small, 0, 0, Math.PI); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(10, 40, 55, 0.18)';
      ctx.beginPath(); ctx.ellipse(3, -h * 0.49 + 3, w * 0.075, h * 0.29, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (pose === 'underwater') {
      ctx.fillStyle = 'rgba(10, 40, 60, 0.18)';
      ctx.beginPath(); ctx.ellipse(w * 0.05, h * 0.08, w * 0.4, h * 0.08, 0, 0, Math.PI * 2); ctx.fill();
    } else if (airborne || ins.id === 'red_dragonfly') {
      // 비행 곤충, 그리고 줄기 끝에 앉은 고추잠자리: 바닥에 떨어진 그림자 없음
     } else if (ins.id === 'honeybee' || ins.id === 'aphid' || ins.id === 'ladybug' || ins.id === 'mantis' || ins.id === 'hornet' || ins.id === 'cabbage_butterfly' || ins.id === 'swallowtail') {
      // 곤충 윤곽을 따라 닿는 면에만 생기는 작은 접촉 그림자
      ctx.save();
      ctx.rotate(baseRot);
      ctx.shadowColor = 'rgba(15, 25, 8, 0.48)';
      ctx.shadowBlur = 3;
      ctx.shadowOffsetX = 1.5 * dpr * k;
      ctx.shadowOffsetY = 2 * dpr * k;
      ctx.globalAlpha = 0.35;
      ctx.drawImage(im, -w / 2, -h, w, h);
      ctx.restore();
    } else if (pose === 'trunk' || pose === 'stem') {
      ctx.fillStyle = 'rgba(20, 14, 6, 0.22)';
      ctx.beginPath(); ctx.ellipse(w * 0.05, -h * 0.5, w * 0.42, h * 0.48, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      const topView = pose === 'leaf' || pose === 'ground';
      const rx = Math.max(4, w * (topView ? 0.40 : 0.36));
      const ry = Math.max(1.8, h * (topView ? 0.07 : 0.05));
      const cy = topView ? -h * 0.45 : 0;
      ctx.save();
      ctx.translate(0, cy);
      ctx.rotate(baseRot * 0.5);
      ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, 'rgba(14, 28, 9, 0.42)');
      g.addColorStop(0.55, 'rgba(14, 28, 9, 0.20)');
      g.addColorStop(1, 'rgba(14, 28, 9, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    if (pose === 'glow') {
      const gl = 0.55 + 0.45 * Math.sin(time * 2.6 + seed);
      const gy = -h * 0.12;
      const R = Math.max(w, h) * 1.1;
      const rg = ctx.createRadialGradient(0, gy, 0, 0, gy, R);
      rg.addColorStop(0, 'rgba(255, 246, 150, ' + (0.75 * gl) + ')');
      rg.addColorStop(0.4, 'rgba(220, 255, 120, ' + (0.28 * gl) + ')');
      rg.addColorStop(1, 'rgba(200, 255, 120, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(0, gy, R, 0, Math.PI * 2); ctx.fill();
    }

    ctx.save();
    ctx.rotate(baseRot + ((ins.id === 'aphid' || ins.id === 'water_strider' || ins.id === 'red_dragonfly' || ins.id === 'cabbage_butterfly' || ins.id === 'swallowtail') ? 0 : sway));
    ctx.scale(flutter, 1);
    if (pose === 'underwater') ctx.globalAlpha = 0.82;
    // 배경 수채화 조명에 맞추기: 밤에는 어둡고 푸르게, 숲은 살짝 따뜻하게
    if (night && pose !== 'glow') ctx.filter = 'brightness(0.72) saturate(0.8)';
    else if (area().id === 'forest') ctx.filter = 'brightness(0.95) saturate(0.95)';
    if (ins.id === 'mosquito') {
      // 날개만 살짝 움직여 잔상과 반짝임을 표현
      const wing = mosquitoWing(im);
      ctx.save();
      ctx.translate(-w * 0.06, -h * 0.68);
      ctx.rotate(0.10 * Math.sin(time * 38 + seed));
      ctx.globalAlpha = 0.25;
      ctx.drawImage(wing, -w / 2 + w * 0.06, -h + h * 0.68, w, h);
      ctx.restore();
    }
    if (['aphid', 'ant', 'mosquito', 'fly', 'ladybug', 'hoverfly'].includes(ins.id)) {
      let cached = smallRimCache.get(ins.id);
      if (!cached || cached.im !== im) {
        const c = document.createElement('canvas');
        const pad = 24;
        c.width = im.naturalWidth + pad * 2;
        c.height = im.naturalHeight + pad * 2;
        const g = c.getContext('2d');
        g.shadowColor = ins.id === 'aphid' ? 'rgba(65, 48, 20, 1)' : 'rgba(255, 249, 214, 0.95)';
        g.shadowBlur = ins.id === 'aphid' ? 22 : 12;
        g.drawImage(im, pad, pad);
        g.drawImage(im, pad, pad);
        cached = { im, c, pad };
        smallRimCache.set(ins.id, cached);
      }
      ctx.save();
      ctx.filter = 'none';
      ctx.globalAlpha = ['aphid', 'mosquito', 'hoverfly'].includes(ins.id) ? 0.8 : 0.6;
      const px = w / im.naturalWidth * cached.pad, py = h / im.naturalHeight * cached.pad;
      ctx.drawImage(cached.c, -w / 2 - px, -h - py, w + px * 2, h + py * 2);
      ctx.restore();
    }
    ctx.drawImage(im, -w / 2, -h, w, h);
    ctx.filter = 'none';
    if (ins.id === 'mosquito') {
      ctx.save();
      ctx.globalAlpha = 0.12 + 0.16 * (0.5 + 0.5 * Math.sin(time * 7.5 + seed));
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(mosquitoWing(im), -w / 2, -h, w, h);
      ctx.restore();
    }
    ctx.restore();

    if (pose === 'underwater') {
      ctx.fillStyle = 'rgba(70, 160, 200, 0.20)';
      ctx.beginPath(); ctx.ellipse(0, -h * 0.5, w * 0.5, h * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(230, 250, 255, 0.45)';
      ctx.lineWidth = 1.5;
      const rp = (time * 0.5 + seed) % 1;
      ctx.beginPath(); ctx.ellipse(0, -h * 0.05, w * (0.42 + rp * 0.18), h * (0.07 + rp * 0.04), 0, 0, Math.PI * 2); ctx.stroke();
    }

    if (!isFound) {
      const tiny = (ins.sizeMm || 20) <= 8;
      const tw = 0.5 + 0.5 * Math.sin(time * (tiny ? 4.2 : 2.6) + seed);
      const sr = Math.max(5, Math.min(11, Math.max(w, h) * 0.12)) * (tiny ? 1.25 : 1);
      tinySparkle(w * 0.42 + 4, -h - sr * 0.6, sr * (0.8 + 0.25 * tw), 0.35 + 0.45 * tw);
    }

    if (isFound) {
      const label = '✓ ' + ins.name;
      ctx.font = '700 16px Jua, sans-serif';
      const lw = ctx.measureText(label).width + 16;
      ctx.fillStyle = 'rgba(232, 250, 224, 0.88)';
      ctx.beginPath();
      ctx.roundRect(-lw / 2, 6, lw, 22, 999);
      ctx.fill();
      ctx.fillStyle = '#1e5b24';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, 17);
    }

    ctx.restore();
  }


  /* ---------- 캔버스 터치/클릭 ---------- */
  canvas.addEventListener('pointerdown', (e) => {
    if (!worldActive || busy || anyModalOpen()) return;
    const rect = canvas.getBoundingClientRect();
    const [wx, wy] = toWorld(e.clientX - rect.left, e.clientY - rect.top);

    if (!hintDone) {
      hintDone = true;
      $('hint').classList.add('hidden');
    }

    // 1. 풀밭의 작아작아 머신 클릭 → 바로 지도 열기
    if (area().id === 'meadow' && Math.hypot(wx - 168, wy - 690) < 150) {
      A.fxTap();
      openMap();
      return;
    }

    // 2. 곤충 클릭 → 걸어가지 않고 바로 발견 카드 열기
    let hit = null, bestD = 999;
    for (const ins of insectsHere()) {
      const im = loadImg(portrait && ins.phoneSprite ? ins.phoneSprite : (ins.poseSprite || (ins.sprite === 'pose' ? 'assets/insects/pose/' + ins.id + '.webp' : 'assets/insects/' + ins.id + '.webp')));
      const box = ready(im) ? insectBox(ins, im) : { w: 100, h: 100 };
      const d = Math.hypot(wx - ix(ins), wy - (iy(ins) - box.h / 2));
      // 작은 곤충은 보이지 않는 터치 영역을 넉넉하게
      const rad = insectTapRadius(ins, box);
      if (d < rad && d < bestD) { bestD = d; hit = ins; }
    }
    if (hit) {
      A.fxTap();
      openInsectDialog(hit, true);
      return;
    }

    // 3. 땅 클릭 → 탐험가는 길 위에 그대로 서 있음 (작은 표시만)
    ripples.push({ x: wx, y: wy, t: 0 });
  });

  function walkTo(tx, ty, onArrive) {
    hero.tx = tx;
    hero.ty = ty;
    hero.moving = true;
    hero.onArrive = onArrive;
  }

  /* ---------- 지역 이동 & HUD 업데이트 ---------- */
  function updateHud() {
    const a = area();
    $('areaIcon').textContent = a.icon;
    $('areaName').textContent = a.name;
    $('bookCount').textContent = `${state.found.length}/${D.insects.length}`;

    const prev = D.areas[(areaIdx - 1 + D.areas.length) % D.areas.length];
    const next = D.areas[(areaIdx + 1) % D.areas.length];
    const gl = $('goLeft'), gr = $('goRight');
    gl.querySelector('.ei').textContent = prev.icon;
    gl.querySelector('.en').textContent = prev.short;
    gr.querySelector('.ei').textContent = next.icon;
    gr.querySelector('.en').textContent = next.short;
  }


  // 곤충이 자연스럽게 앉은 자리는 유지하고, 배너와 좌우 이동 버튼을 빈자리로 옮김
  const uiMasks = new Map();
  let uiPlacementKey = '';
  function avoidInsectsWithUi() {
    if (!worldActive || !vw || !vh) return;
    const banner = $('banner');
    const entries = insectsHere().map(ins => {
      const im = window.__INSECT_IMAGE ? window.__INSECT_IMAGE(ins.id) : null;
      return { ins, im };
    });
    if (entries.some(e => !ready(e.im))) return;
    const key = [area().id, vw, vh, Math.round(ox * 2), Math.round(oy * 2), k.toFixed(4),
                 banner.classList.contains('hidden') ? '' : banner.textContent,
                 hero.nameTag ? Math.round(hero.nameTag.x) + ',' + Math.round(hero.nameTag.y) : ''].join('|');
    if (key === uiPlacementKey) return;
    uiPlacementKey = key;

    const boxes = entries.map(({ins, im}) => {
      let m = uiMasks.get(im);
      if (!m) {
        const c = document.createElement('canvas');
        const ar = im.naturalWidth / im.naturalHeight;
        c.width = ar >= 1 ? 64 : Math.max(1, Math.round(64 * ar));
        c.height = ar >= 1 ? Math.max(1, Math.round(64 / ar)) : 64;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(im, 0, 0, c.width, c.height);
        const px = g.getImageData(0, 0, c.width, c.height).data;
        m = [];
        for (let y=0; y<c.height; y++) for(let x=0;x<c.width;x++) {
          if (px[(y*c.width+x)*4+3] > 30) m.push([(x+.5)/c.width-.5,(y+.5)/c.height-1]);
        }
        uiMasks.set(im,m);
      }
      const b=insectBox(ins,im);
      const pose=(ins.pose||(ins.flying?'hover':'ground'));
      const air=pose==='hover'||pose==='glow';
      return {x:ix(ins),y:iy(ins),w:b.w,h:b.h,m,
        angle:insectRot(ins)*Math.PI/180,
        mx:air?Math.max(3,b.w*.04):0,
        my:air?Math.max(4,b.h*.06):0,
        air};
    });

    // 꽃밭 태블릿: 이동 버튼이 해바라기 얼굴을 가리지 않도록 함
    if (!portrait && area().id === 'flower') {
      const m=[];
      for(let y=0;y<=8;y++)for(let x=0;x<=8;x++){
        const u=x/8-.5,v=y/8;
        if((u*2)**2+((v-.5)*2)**2<=1)m.push([u,v-1]);
      }
      boxes.push({x:1408,y:482,w:245,h:270,m,angle:0,mx:0,my:0,air:false});
    }

    const cr=canvas.getBoundingClientRect();
    const ar=appEl.getBoundingClientRect();
    function overlaps(r, padding=6) {
      let hits=0;
      const L=r.left-cr.left-padding,R=r.right-cr.left+padding;
      const T=r.top-cr.top-padding,B=r.bottom-cr.top+padding;
      for(const b of boxes) {
        const margin=Math.max(b.w,b.h)*1.1+12;
        if(ox+(b.x+margin)*k<L || ox+(b.x-margin)*k>R ||
           oy+(b.y+margin)*k<T || oy+(b.y-margin)*k>B) continue;
        const angles=b.air?[b.angle]:[b.angle-.024,b.angle,b.angle+.024];
        for(const angle of angles) {
          const co=Math.cos(angle),si=Math.sin(angle);
          for(const pt of b.m) {
            const fs=b.air?1.045:1;
            const lx=pt[0]*b.w*fs,ly=pt[1]*b.h;
            const x=ox+(b.x+lx*co-ly*si)*k;
            const y=oy+(b.y+lx*si+ly*co)*k;
            const mx=b.mx*k+3,my=b.my*k+3;
            if(x+mx>L && x-mx<R && y+my>T && y-my<B) hits++;
          }
        }
      }
      return hits;
    }
    const inter=(a,b)=>a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top;
    const rect=el=>el.getBoundingClientRect();
    const fixed=[...document.querySelectorAll('.hud button,.hud .area-chip,.hud a,#hint')]
      .map(rect).filter(r=>r.width&&r.height);
    if(hero.nameTag) {
      const t=hero.nameTag;
      fixed.push({left:cr.left+ox+t.x*k,right:cr.left+ox+(t.x+t.w)*k,
                  top:cr.top+oy+t.y*k,bottom:cr.top+oy+(t.y+t.h)*k});
    }

    // Keep both arrows together whenever possible; otherwise move only the obstructing side.
    const left=$('goLeft'),right=$('goRight');
    for(const el of [left,right]) {el.style.top='';}
    const defaults=[rect(left),rect(right)];
    if(defaults[0].width && defaults[1].width) {
      const candidates=[0];
      for(let d=12;d<=vh*.32;d+=12)candidates.push(-d,d);
      const evaluate=(idx,d)=> {
        const r=defaults[idx];
        const q={left:r.left,right:r.right,top:r.top+d,bottom:r.bottom+d};
        if(q.top<cr.top+70 || q.bottom>cr.bottom-70)return null;
        if(fixed.some(f=>inter(q,f)))return null;
        if(overlaps(q))return null;
        return q;
      };
      let chosen=null;
      for(const d of candidates) {
        if(evaluate(0,d)&&evaluate(1,d)){chosen=[d,d];break;}
        if(d===0) {
          // Prefer moving just one button a short distance over moving both far away.
          const opts=[0,1].map(idx=>candidates.find(c=>evaluate(idx,c)));
          if(opts.every(c=>c!==undefined)){chosen=opts;break;}
        }
      }
      if(chosen) {
        [left,right].forEach((el,idx)=>{
          if(chosen[idx])el.style.top=(defaults[idx].top+defaults[idx].height/2-ar.top+chosen[idx])+'px';
        });
      }
    }

    banner.style.top='';banner.style.left='';banner.style.transform='';
    if(!banner.classList.contains('hidden')) {
      const r=rect(banner),w=r.width,h=r.height;
      const obstacles=[...fixed,rect(left),rect(right)].filter(q=>q.width&&q.height);
      const candidates=[{x:(vw-w)/2,y:r.top-cr.top}];
      for(let y=70;y<vh*.78-h;y+=16) {
        for(const f of [.5,.32,.68,.15,.85,.0,1]) {
          const x=10+(vw-w-20)*f;
          candidates.push({x,y});
        }
      }
      let best=null,bestScore=Infinity;
      for(const c of candidates) {
        const q={left:cr.left+c.x,right:cr.left+c.x+w,top:cr.top+c.y,bottom:cr.top+c.y+h};
        let score=Math.abs(c.y-(r.top-cr.top)) + Math.abs(c.x-(vw-w)/2)*.65;
        if(obstacles.some(o=>inter(q,o)))score+=10000;
        // Avoid covering the explorer's face/body when possible.
        const heroRect={left:cr.left+ox+(hero.x-65)*k,right:cr.left+ox+(hero.x+65)*k,
                        top:cr.top+oy+(hero.y-HERO_H)*k,bottom:cr.top+oy+hero.y*k};
        if(inter(q,heroRect))score+=2000;
        if(score>=bestScore)continue;
        const hit=overlaps(q);
        if(hit)score+=20000+hit;
        if(score<bestScore){best=c;bestScore=score;}
      }
      if(best && (Math.abs(best.x-(vw-w)/2)>1 || Math.abs(best.y-(r.top-cr.top))>1)) {
        banner.style.left=(cr.left-ar.left+best.x)+'px';
        banner.style.top=(cr.top-ar.top+best.y)+'px';
        banner.style.transform='none';
      }
    }
  }

  function showBanner(msg) {
    const b = $('banner');
    b.textContent = msg;
    b.classList.remove('hidden');
    uiPlacementKey = '';
    avoidInsectsWithUi();
    clearTimeout(showBanner._t);
    showBanner._t = setTimeout(() => b.classList.add('hidden'), 2400);
  }

  function switchArea(newIdx, speak = true) {
    if (busy) return;
    busy = true;
    const fade = $('fade');
    fade.classList.add('on');
    setTimeout(() => {
      areaIdx = (newIdx + D.areas.length) % D.areas.length;
      state.area = area().id;
      saveState();
      placeHeroOnPath();
      camX = null; updateCamera(true);
      updateHud();
      fade.classList.remove('on');
      busy = false;
      showBanner(`${area().icon} ${area().name}`);
      if (speak) A.playVoice('line_arrive_' + area().id);
    }, 260);
  }

  $('goLeft').addEventListener('click', () => { A.fxTap(); switchArea(areaIdx - 1); });
  $('goRight').addEventListener('click', () => { A.fxTap(); switchArea(areaIdx + 1); });
  $('areaChip').addEventListener('click', () => { A.fxTap(); openMap(); });
  $('btnMap').addEventListener('click', () => { A.fxTap(); openMap(); });
  $('btnBook').addEventListener('click', () => { A.fxTap(); openBook(); });
  $('btnQuiz').addEventListener('click', () => { A.fxTap(); openQuiz(); });
  $('btnSettings').addEventListener('click', () => { A.fxTap(); openSettings(); });

  /* ---------- 모달 공통 ---------- */
  const MODALS = ['register', 'intro', 'talk', 'map', 'book', 'quiz', 'settings', 'party'];
  function anyModalOpen() {
    return MODALS.some(id => !$(id).classList.contains('hidden'));
  }
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => {
      A.stop();
      A.fxTap();
      $(btn.dataset.close).classList.add('hidden');
    });
  });

  /* =========================================================
     1. 탐험가 등록 (온보딩 + 카메라 얼굴 등록)
     ========================================================= */
  let camStream = null;
  let draftGender = state.gender || 'boy';
  let draftPhoto = state.photo || null;

  function stopCamera() {
    if (camStream) {
      camStream.getTracks().forEach(t => t.stop());
      camStream = null;
    }
    const v = $('camVideo');
    v.srcObject = null;
    v.classList.add('hidden');
  }

  function refreshRegPreview() {
    const nm = ($('explorerName').value || '').trim() || '탐험가';
    const defChar = draftGender === 'girl' ? 'assets/chars/girl.webp' : 'assets/chars/boy.webp';
    $('camDefaultChar').src = defChar;
    $('idMiniImg').src = draftPhoto || defChar;
    $('idMiniName').textContent = nm;
    $('pickBoy').classList.toggle('active', draftGender === 'boy');
    $('pickGirl').classList.toggle('active', draftGender === 'girl');

    document.querySelectorAll('#nameChips .chip-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.name === nm);
    });

    if (draftPhoto) {
      $('camPreview').src = draftPhoto;
      $('camPreview').classList.remove('hidden');
      $('camDefault').classList.add('hidden');
      $('btnRetake').classList.remove('hidden');
      $('btnShutter').classList.add('hidden');
      $('btnOpenCam').classList.add('hidden');
    } else if (!camStream) {
      $('camPreview').classList.add('hidden');
      $('camDefault').classList.remove('hidden');
      $('btnRetake').classList.add('hidden');
      $('btnShutter').classList.add('hidden');
      $('btnOpenCam').classList.remove('hidden');
    }
  }

  function openRegister() {
    stopCamera();
    draftGender = state.gender || 'boy';
    draftPhoto = state.photo || null;
    $('explorerName').value = state.name || '';
    $('camMsg').textContent = '카메라로 내 얼굴을 찍으면 탐험가 얼굴에 쏙 들어가요!';
    refreshRegPreview();
    $('register').classList.remove('hidden');
  }

  $('explorerName').addEventListener('input', refreshRegPreview);
  document.querySelectorAll('#nameChips .chip-btn').forEach(b => {
    b.addEventListener('click', () => {
      A.fxTap();
      $('explorerName').value = b.dataset.name;
      refreshRegPreview();
    });
  });
  $('pickBoy').addEventListener('click', () => { A.fxTap(); draftGender = 'boy'; refreshRegPreview(); });
  $('pickGirl').addEventListener('click', () => { A.fxTap(); draftGender = 'girl'; refreshRegPreview(); });

  async function startCamera() {
    A.fxTap();
    stopCamera();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      $('camMsg').textContent = '이 기기에서는 카메라를 쓸 수 없어요. 기본 얼굴로 탐험할 수 있어요!';
      return;
    }
    try {
      camStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } },
        audio: false
      });
      const v = $('camVideo');
      v.srcObject = camStream;
      await v.play();
      v.classList.remove('hidden');
      $('camDefault').classList.add('hidden');
      $('camPreview').classList.add('hidden');
      $('btnOpenCam').classList.add('hidden');
      $('btnRetake').classList.add('hidden');
      $('btnShutter').classList.remove('hidden');
      $('camMsg').textContent = '동그라미 안에 얼굴을 맞추고 "사진 찍기"를 눌러요!';
    } catch (err) {
      stopCamera();
      $('camMsg').textContent = '카메라 권한이 꺼져 있어요. "사진 없이 하기"로도 신나게 탐험할 수 있어요!';
      refreshRegPreview();
    }
  }

  $('btnOpenCam').addEventListener('click', startCamera);
  $('btnRetake').addEventListener('click', () => {
    draftPhoto = null;
    startCamera();
  });

  $('btnShutter').addEventListener('click', () => {
    if (!camStream) return;
    const cd = $('camCountdown');
    const btn = $('btnShutter');
    btn.disabled = true;
    let n = 3;
    cd.textContent = n;
    cd.classList.remove('hidden');
    A.fxBeep();
    const timer = setInterval(() => {
      n--;
      if (n > 0) {
        cd.textContent = n;
        A.fxBeep();
      } else {
        clearInterval(timer);
        cd.classList.add('hidden');
        btn.disabled = false;
        captureFace();
      }
    }, 650);
  });

  function captureFace() {
    const v = $('camVideo');
    const vw0 = v.videoWidth || 320;
    const vh0 = v.videoHeight || 320;
    const side = Math.min(vw0, vh0);
    const sx = (vw0 - side) / 2;
    const sy = (vh0 - side) / 2;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    // 거울 모드로 자연스럽게 크롭
    g.translate(256, 0);
    g.scale(-1, 1);
    g.drawImage(v, sx, sy, side, side, 0, 0, 256, 256);
    draftPhoto = c.toDataURL('image/jpeg', 0.86);
    A.fxShutter();
    stopCamera();
    $('camMsg').textContent = '멋진 탐험가 사진이 완성됐어요! (이 기기 안에만 저장돼요)';
    refreshRegPreview();
  }

  $('btnNoPhoto').addEventListener('click', () => {
    A.fxTap();
    stopCamera();
    draftPhoto = null;
    $('camMsg').textContent = '귀여운 기본 얼굴로 탐험할게요!';
    refreshRegPreview();
  });

  $('btnRegStart').addEventListener('click', () => {
    A.fxDiscover();
    stopCamera();
    state.name = ($('explorerName').value || '').trim() || '탐험가';
    state.gender = draftGender;
    state.photo = draftPhoto;
    state.registered = true;
    saveState();
    refreshFaceImg();
    $('register').classList.add('hidden');
    if (!state.introSeen) {
      playShrinkIntro();
    } else {
      enterWorld(true);
    }
  });

  /* =========================================================
     2. 작아작아 머신 축소 인트로 시퀀스
     ========================================================= */
  let introAnimId = null;
  function playShrinkIntro() {
    const sec = $('intro');
    const ic = $('introCanvas');
    const g = ic.getContext('2d');
    sec.classList.remove('hidden');
    worldActive = false;

    const s = viewport();
    ic.width = Math.round(s.w * dpr);
    ic.height = Math.round(s.h * dpr);

    $('introCaption').textContent = `${explorerName()} 탐험가가 작아작아 머신으로 들어가요!`;
    A.playVoice('line_intro_shrink');

    const startT = performance.now();
    let shrinkSoundPlayed = false;

    function finishIntro() {
      if (introAnimId) cancelAnimationFrame(introAnimId);
      introAnimId = null;
      state.introSeen = true;
      saveState();
      sec.classList.add('hidden');
      enterWorld(false);
    }
    $('btnSkipIntro').onclick = () => { A.stop(); A.fxTap(); finishIntro(); };

    loadImg('assets/bg/garden.webp');
    const ease = (p) => p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    let flashPopped = false;

    function drawCover(im, W, H, zoom, fx, fy) {
      if (!ready(im)) return;
      const sc = Math.max(W / im.naturalWidth, H / im.naturalHeight) * zoom;
      const w = im.naturalWidth * sc, h = im.naturalHeight * sc;
      let x = W / 2 - fx * w, y = H / 2 - fy * h;
      x = Math.min(0, Math.max(W - w, x));
      y = Math.min(0, Math.max(H - h, y));
      g.drawImage(im, x, y, w, h);
    }

    function sparkle(x, y, r, color, rot) {
      g.save();
      g.translate(x, y); g.rotate(rot || 0);
      g.fillStyle = color;
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const rr = i % 2 === 0 ? r : r * 0.38;
        const an = (i * Math.PI) / 4;
        g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
      }
      g.closePath(); g.fill();
      g.restore();
    }

    function frame(now) {
      const t = (now - startT) / 1000;
      const T_END = 6.6;
      if (t >= T_END) { finishIntro(); return; }

      g.save();
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const W = s.w, H = s.h;
      const portrait = W / H < 1.15;

      // 타임라인: 0~1.9 걸어가기 → 1.9~2.4 기계 안으로 → 2.4~4.3 작아지기 → 4.3~4.8 번쩍 → 4.8~ 거대 풀밭
      const T_IN = 1.9, T_SHRINK = 2.4, T_FLASH = 4.3, T_MEADOW = 4.8;

      if (t < T_MEADOW + 0.05) {
        // 아늑한 뒷마당 정원 (가운데 정렬)
        drawCover(loadImg('assets/bg/garden.webp'), W, H, 1.0, 0.5, portrait ? 0.55 : 0.58);

        const mIm = loadImg('assets/chars/machine.webp');
        const mh = portrait ? Math.min(H * 0.40, W * 0.78) : Math.min(H * 0.62, W * 0.40);
        const mw = mh * (ready(mIm) ? mIm.naturalWidth / mIm.naturalHeight : 0.76);
        const mx = W * 0.5;
        const groundY = portrait ? H * 0.74 : H * 0.84;
        const my = groundY;
        // 열린 해치 안쪽 중심 (새 그림: 가로 약 50%, 위에서 약 52%)
        const winX = mx + mw * 0.00;
        const winY = my - mh + mh * 0.52;
        const winR = mw * 0.20;
        const doorFloor = my - mh + mh * 0.70;

        const baseScale = portrait ? Math.min(H / 1000, W / 520) : Math.min(H / 640, W / 900);
        const heroBase = baseScale * (HERO_H / 225);

        const startX = portrait ? W * 0.16 : mx - mw * 0.95;
        const sideX = mx - mw * 0.42;
        let hx, hy = groundY + mh * 0.02, hScale = heroBase, alpha = 1, spin = 0;
        let walking = 0;
        const fitScale = Math.min(heroBase, (mh * 0.40) / HERO_H);
        if (t < T_IN) {
          const p = ease(clamp01(t / T_IN));
          hx = startX + (sideX - startX) * p;
          walking = 1;
        } else if (t < T_SHRINK) {
          const p = ease(clamp01((t - T_IN) / (T_SHRINK - T_IN)));
          hx = sideX + (winX - sideX) * p;
          hy = (groundY + mh * 0.02) + (doorFloor - (groundY + mh * 0.02)) * p;
          hScale = heroBase + (fitScale - heroBase) * p;
          walking = 1;
        } else {
          hx = winX;
          hScale = fitScale;
          const p = clamp01((t - T_SHRINK) / (T_FLASH - T_SHRINK));
          const pop = p < 0.12 ? 1 + 0.12 * Math.sin((p / 0.12) * Math.PI) : 1;
          hScale = fitScale * pop * (Math.pow(1 - p, 1.6) * 0.98 + 0.02);
          hy = doorFloor - mh * 0.06 * ease(p);
          spin = Math.sin(t * 18) * 0.12 * (1 - p);
          if (p > 0.92) alpha = 1 - (p - 0.92) / 0.08;
        }

        // 기계 뒤쪽 은은한 빛
        const glowP = t < T_SHRINK ? 0.25 : clamp01((t - T_SHRINK) / 1.2);
        const pulse = 0.5 + 0.5 * Math.sin(t * 7);
        const halo = g.createRadialGradient(winX, winY, winR * 0.2, winX, winY, mw * 0.95);
        halo.addColorStop(0, 'rgba(150, 230, 255, ' + (0.25 + 0.45 * glowP * (0.6 + 0.4 * pulse)).toFixed(3) + ')');
        halo.addColorStop(1, 'rgba(150, 230, 255, 0)');
        g.fillStyle = halo;
        g.beginPath(); g.arc(winX, winY, mw * 0.95, 0, Math.PI * 2); g.fill();

        // 기계 그림자
        g.fillStyle = 'rgba(30, 50, 20, 0.25)';
        g.beginPath(); g.ellipse(mx, my + 4, mw * 0.48, mh * 0.045, 0, 0, Math.PI * 2); g.fill();

        const insideMachine = t >= T_SHRINK;
        if (ready(mIm)) g.drawImage(mIm, mx - mw / 2, my - mh, mw, mh);
        if (t >= T_IN && t < T_SHRINK) {
          // 창 쪽으로 쏙 들어가며 살짝 작아지고 투명해짐
          const p = ease(clamp01((t - T_IN) / (T_SHRINK - T_IN)));
          g.save();
          g.globalAlpha = 1 - 0.15 * p;
          drawExplorer(g, hx, hy, hScale * (1 - 0.25 * p), 1, walking, t * 14, false);
          g.restore();
        }

        if (insideMachine) {
          // 창 안쪽: 탐험가를 둥근 창 안에만 그림
          g.save();
          g.beginPath(); g.ellipse(winX, winY, winR * 1.05, winR * 1.25, 0, 0, Math.PI * 2); g.clip();
          g.globalAlpha = Math.max(0, alpha);
          g.translate(hx, hy);
          g.rotate(spin);
          g.translate(-hx, -hy);
          drawExplorer(g, hx, hy, hScale, 1, walking, t * 14, false);
          if (t >= T_SHRINK) {
            const p = clamp01((t - T_SHRINK) / (T_FLASH - T_SHRINK));
            g.globalAlpha = 0.75 * (1 - p * 0.5);
            for (let arm = 0; arm < 3; arm++) {
              g.strokeStyle = arm % 2 ? 'rgba(255, 236, 120, 0.9)' : 'rgba(120, 220, 255, 0.9)';
              g.lineWidth = Math.max(2, winR * 0.05);
              g.beginPath();
              for (let i = 0; i <= 40; i++) {
                const q = i / 40;
                const an = t * 6 + arm * (Math.PI * 2 / 3) + q * Math.PI * 3;
                const rr = winR * (1 - q) * (1 - p * 0.6);
                const x = winX + Math.cos(an) * rr, y = winY + Math.sin(an) * rr;
                if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
              }
              g.stroke();
            }
          }
          g.restore();
          // 창 유리 반사
          g.save();
          g.beginPath(); g.ellipse(winX, winY, winR * 1.05, winR * 1.25, 0, 0, Math.PI * 2); g.clip();
          g.fillStyle = 'rgba(255,255,255,0.16)';
          g.beginPath(); g.ellipse(winX - winR * 0.35, winY - winR * 0.45, winR * 0.45, winR * 0.2, -0.6, 0, Math.PI * 2); g.fill();
          g.restore();
        }

        if (t < T_IN) drawExplorer(g, hx, hy, hScale, 1, walking, t * 14, true);

        // 기계 둘레를 도는 반짝이
        const orbitN = 14;
        const orbitGrow = t < T_SHRINK ? 0.7 : 1;
        for (let i = 0; i < orbitN; i++) {
          const an = t * (1.2 + glowP * 3) + (i * Math.PI * 2) / orbitN;
          const rr = mw * (0.56 + 0.05 * Math.sin(t * 3 + i)) * orbitGrow;
          const x = mx + Math.cos(an) * rr;
          const y = my - mh * 0.5 + Math.sin(an) * rr * 0.9;
          const tw = 0.5 + 0.5 * Math.sin(t * 6 + i * 1.7);
          sparkle(x, y, (4 + 6 * tw) * (mh / 420), i % 2 ? 'rgba(255, 226, 90, ' + (0.55 + 0.45 * tw).toFixed(3) + ')' : 'rgba(140, 225, 255, ' + (0.55 + 0.45 * tw).toFixed(3) + ')', t + i);
        }

        // 작아질 때 바깥으로 퍼지는 빛 고리
        if (t >= T_SHRINK) {
          if (!shrinkSoundPlayed) {
            shrinkSoundPlayed = true;
            A.fxShrink();
            $('introCaption').textContent = '찌리릿~ 반짝반짝! 곤충 크기만큼 작아지고 있어요!';
          }
          for (let j = 0; j < 3; j++) {
            const q = ((t - T_SHRINK) * 0.9 + j / 3) % 1;
            g.strokeStyle = 'rgba(255, 240, 150, ' + ((1 - q) * 0.8).toFixed(3) + ')';
            g.lineWidth = 5 * (1 - q) + 1;
            g.beginPath(); g.arc(winX, winY, winR * (0.6 + q * 1.8), 0, Math.PI * 2); g.stroke();
          }
        }

        // 번쩍!
        if (t >= T_FLASH) {
          if (!flashPopped) { flashPopped = true; A.fxDiscover(); }
          const q = clamp01((t - T_FLASH) / (T_MEADOW - T_FLASH));
          const burst = Math.sin(q * Math.PI);
          const rg = g.createRadialGradient(winX, winY, 0, winX, winY, Math.max(W, H) * (0.3 + q));
          rg.addColorStop(0, 'rgba(255, 255, 255, ' + Math.min(1, burst * 1.4).toFixed(3) + ')');
          rg.addColorStop(0.5, 'rgba(255, 250, 210, ' + (burst * 0.9).toFixed(3) + ')');
          rg.addColorStop(1, 'rgba(255, 255, 255, ' + (q > 0.5 ? (q - 0.5) * 2 : 0).toFixed(3) + ')');
          g.fillStyle = rg;
          g.fillRect(0, 0, W, H);
        }
      }

      if (t >= T_MEADOW) {
        // 거대한 풀밭에 사뿐히 내려앉기
        $('introCaption').textContent = '우와! 풀잎이 나무처럼 커졌어요! 곤충 친구를 찾아봐요!';
        const bgIm = loadImg('assets/bg/meadow.webp');
        if (ready(bgIm)) drawCover(bgIm, W, H, 1.0, 0.5, 0.6);
        else { g.fillStyle = '#6fb35a'; g.fillRect(0, 0, W, H); }
        const pLand = clamp01((t - T_MEADOW) / 1.1);
        const landY = portrait ? H * 0.74 : H * 0.84;
        const hy = H * 0.18 + (landY - H * 0.18) * (1 - Math.pow(1 - pLand, 3));
        const landScale = (portrait ? Math.min(H / 1000, W / 520) : Math.min(H / 640, W / 900)) * (HERO_H / 225);
        if (pLand < 1) {
          for (let i = 0; i < 10; i++) {
            const yy = hy - HERO_H * landScale * 0.5 - i * 22 - ((t * 120) % 22);
            sparkle(W * 0.5 + Math.sin(i * 2.1 + t * 4) * 40, yy, 5 + (i % 3) * 2, 'rgba(255, 236, 120, 0.8)', t * 2 + i);
          }
        }
        if (pLand >= 1) {
          const q = clamp01((t - T_MEADOW - 1.1) / 0.5);
          g.strokeStyle = 'rgba(255, 250, 220, ' + ((1 - q) * 0.8).toFixed(3) + ')';
          g.lineWidth = 4;
          g.beginPath(); g.ellipse(W * 0.5, landY + 4, 40 + q * 90, 10 + q * 22, 0, 0, Math.PI * 2); g.stroke();
        }
        drawExplorer(g, W * 0.5, hy, landScale, 1, 0, 0, true);
        const fadeIn = clamp01((t - T_MEADOW) / 0.35);
        if (fadeIn < 1) {
          g.fillStyle = 'rgba(255, 255, 255, ' + (1 - fadeIn).toFixed(3) + ')';
          g.fillRect(0, 0, W, H);
        }
      }
      g.restore();
      introAnimId = requestAnimationFrame(frame);
    }
    introAnimId = requestAnimationFrame(frame);
  }

  function enterWorld(speakArea) {
    worldActive = true;
    placeHeroOnPath();
    camX = null;
    $('hud').classList.remove('hidden');
    $('goLeft').classList.remove('hidden');
    $('goRight').classList.remove('hidden');
    if (!hintDone) $('hint').classList.remove('hidden');
    layout();
    updateHud();
    showBanner(`${area().icon} ${area().name}`);
    if (speakArea) A.playVoice('line_arrive_' + area().id);
  }

  /* =========================================================
     3. 곤충 발견 / 상세 카드
     ========================================================= */
  let currentInsect = null;

  function openInsectDialog(ins, fromWorld) {
    currentInsect = ins;
    let isNew = false;
    if (fromWorld && !state.found.includes(ins.id)) {
      state.found.push(ins.id);
      state.stars += 1;
      saveState();
      updateHud();
      isNew = true;
      A.fxDiscover();
    }

    $('talkImg').src = 'assets/insects/' + ins.id + '.webp';
    $('talkImg').alt = ins.name;
    $('talkName').textContent = ins.name;
    $('talkGreet').textContent = isNew
      ? `${explorerName()} 탐험가님, 새 친구를 찾았어요!`
      : `${explorerName()} 탐험가님의 곤충 관찰 노트`;

    $('talkNewBadge').classList.toggle('hidden', !isNew);
    $('talkNotInsect').classList.toggle('hidden', ins.isInsect);
    const nr = $('talkNotReason');
    if (!ins.isInsect) {
      nr.textContent = `⭐ 곤충이 아니에요! ${ins.notInsectReason} (곤충은 다리가 6개예요)`;
      nr.classList.remove('hidden');
    } else {
      nr.classList.add('hidden');
    }

    const sf = $('talkSafety');
    sf.className = 'safety-pill ' + ins.safety;
    const icon = ins.safety === 'safe' ? '🟢 ' : ins.safety === 'danger' ? '🔴 ' : '🟡 ';
    sf.textContent = icon + ins.safetyText;

    $('fHabitat').textContent = ins.habitat;
    $('fSeason').textContent = ins.season;
    $('fFood').textContent = ins.food;
    $('fSize').textContent = '실제 크기 ' + ins.size;
    $('talkFunFact').textContent = '💡 ' + ins.funFact;
    $('btnHearSfx').classList.toggle('hidden', !ins.hasSfx);

    $('talk').classList.remove('hidden');

    // 발견 시 이름 + 설명 자동 읽어 주기
    setTimeout(() => {
      if (!$('talk').classList.contains('hidden')) {
        A.playSequence([
          'audio/voice/name_' + ins.id + '.mp3',
          'audio/voice/fact_' + ins.id + '.mp3'
        ]);
      }
    }, isNew ? 380 : 80);
  }

  $('btnHearName').addEventListener('click', () => {
    if (currentInsect) A.playVoice('name_' + currentInsect.id);
  });
  $('btnHearFact').addEventListener('click', () => {
    if (currentInsect) A.playVoice('fact_' + currentInsect.id);
  });
  $('btnHearSfx').addEventListener('click', () => {
    if (currentInsect && currentInsect.hasSfx) A.playSfx(currentInsect.id);
  });
  $('talkClose').addEventListener('click', () => {
    A.stop();
    A.fxTap();
    $('talk').classList.add('hidden');
    // 30마리 모두 발견 시 "다시 커지기" 축하!
    if (state.found.length >= D.insects.length && !state.partyShown) {
      state.partyShown = true;
      saveState();
      openParty();
    }
  });

  /* =========================================================
     4. 지도 & 작아작아 머신 허브
     ========================================================= */
  function openMap() {
    const list = $('mapList');
    list.innerHTML = '';
    D.areas.forEach((a, idx) => {
      const total = D.insects.filter(i => i.area === a.id).length;
      const got = D.insects.filter(i => i.area === a.id && state.found.includes(i.id)).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'map-card' + (idx === areaIdx ? ' current' : '');
      btn.innerHTML = `
        <img src="${a.bg}" alt="${a.name}" />
        <div class="map-card-body">
          <strong>${a.icon} ${a.name}</strong>
          <small>${a.desc}</small>
          <span class="map-prog">발견 ${got} / ${total}</span>
        </div>
      `;
      btn.addEventListener('click', () => {
        A.fxTap();
        $('map').classList.add('hidden');
        if (idx !== areaIdx) switchArea(idx, true);
      });
      list.appendChild(btn);
    });
    $('map').classList.remove('hidden');
  }

  $('btnReplayMachine').addEventListener('click', () => {
    A.fxTap();
    $('map').classList.add('hidden');
    playShrinkIntro();
  });

  /* =========================================================
     5. 곤충 도감 (페이지네이션 — 6장/쪽, 스크롤 없음!)
     ========================================================= */
  let bookFilter = 'all';
  let bookPage = 0;
  const PER_PAGE = 6;

  function openBook() {
    $('bookAvatar').src = avatarSrc();
    $('bookExplorerName').textContent = explorerName() + ' 탐험가';
    $('bookProgress').textContent = `${state.found.length} / ${D.insects.length} 발견`;
    $('btnGrowCelebrate').classList.toggle('hidden', state.found.length < D.insects.length);

    const tabs = $('bookTabs');
    tabs.innerHTML = '';
    const filterList = [{ id: 'all', label: '전체 30' }].concat(
      D.areas.map(a => ({ id: a.id, label: `${a.icon} ${a.short}` }))
    );
    filterList.forEach(f => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ftab' + (bookFilter === f.id ? ' active' : '');
      b.textContent = f.label;
      b.addEventListener('click', () => {
        A.fxTap();
        bookFilter = f.id;
        bookPage = 0;
        openBook();
      });
      tabs.appendChild(b);
    });

    renderBookPage();
    $('book').classList.remove('hidden');
  }

  function renderBookPage() {
    const items = bookFilter === 'all' ? D.insects : D.insects.filter(i => i.area === bookFilter);
    const totalPages = Math.max(1, Math.ceil(items.length / PER_PAGE));
    bookPage = Math.max(0, Math.min(totalPages - 1, bookPage));
    const slice = items.slice(bookPage * PER_PAGE, (bookPage + 1) * PER_PAGE);

    const grid = $('bookGrid');
    grid.innerHTML = '';
    slice.forEach(ins => {
      const found = state.found.includes(ins.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'bcard ' + (found ? 'found' : 'locked');
      const aObj = D.areas.find(a => a.id === ins.area);
      card.innerHTML = `
        ${(!ins.isInsect && found) ? '<span class="mini-tag">곤충 아님</span>' : ''}
        <img src="assets/insects/${ins.id}.webp" alt="${found ? ins.name : '아직 못 찾은 곤충'}" />
        <strong>${found ? ins.name : (aObj ? aObj.icon + ' ' + aObj.short + '에 숨어 있어요' : '?')}</strong>
      `;
      card.addEventListener('click', () => {
        A.fxTap();
        if (found) {
          openInsectDialog(ins, false);
        } else {
          // 미발견 곤충을 누르면 그 지역으로 바로 이동 제안 / 안내!
          showBanner(`${aObj.icon} ${aObj.name}에서 찾아봐요!`);
        }
      });
      grid.appendChild(card);
    });

    $('bookPageInfo').textContent = `${bookPage + 1} / ${totalPages} 쪽`;
    $('bookPrev').disabled = bookPage <= 0;
    $('bookNext').disabled = bookPage >= totalPages - 1;
  }

  $('bookPrev').addEventListener('click', () => { A.fxTap(); bookPage--; renderBookPage(); });
  $('bookNext').addEventListener('click', () => { A.fxTap(); bookPage++; renderBookPage(); });
  $('btnGrowCelebrate').addEventListener('click', () => {
    $('book').classList.add('hidden');
    openParty();
  });

  /* =========================================================
     6. 퀴즈 & 곤충 몸 교실 (4가지 모드, 0 스크롤)
     ========================================================= */
  let qMode = 'who';
  const SFX_INSECTS = D.insects.filter(i => i.hasSfx);

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function openQuiz() {
    $('quizStars').textContent = state.stars;
    document.querySelectorAll('#quizTabs .qtab').forEach(b => {
      b.classList.toggle('active', b.dataset.qmode === qMode);
    });
    renderQuiz();
    $('quiz').classList.remove('hidden');
  }

  document.querySelectorAll('#quizTabs .qtab').forEach(b => {
    b.addEventListener('click', () => {
      A.stop();
      A.fxTap();
      qMode = b.dataset.qmode;
      openQuiz();
    });
  });

  function renderQuiz() {
    if (qMode === 'who') renderWhoQuiz();
    else if (qMode === 'where') renderWhereQuiz();
    else if (qMode === 'sound') renderSoundQuiz();
    else renderBodyLesson();
  }

  function awardStar(fbEl, nextFn) {
    state.stars += 1;
    saveState();
    $('quizStars').textContent = state.stars;
    A.fxCorrect();
    A.playVoice('line_quiz_correct');
    fbEl.textContent = `🎉 정답! ${explorerName()} 탐험가님 최고예요! (+⭐)`;
    setTimeout(nextFn, 1450);
  }

  // 6-1. 누구일까요? (그림 또는 실루엣 → 이름 맞히기)
  function renderWhoQuiz() {
    const pool = shuffle(D.insects);
    const ans = pool[0];
    const choices = shuffle(pool.slice(0, 4));
    const isSil = Math.random() < 0.5;
    const body = $('quizBody');
    body.innerHTML = `
      <div class="q-stage">
        <img id="qPic" class="q-pic ${isSil ? 'silhouette' : ''}" src="assets/insects/${ans.id}.webp" alt="퀴즈 곤충" />
        <div class="q-prompt">
          <h3>${isSil ? '까만 그림자! 누구일까요?' : '이 친구의 이름은 무엇일까요?'}</h3>
          <div class="q-hint">💡 힌트: ${ans.funFact}</div>
          <div id="qFb" class="q-feedback"></div>
        </div>
      </div>
      <div class="q-choices">
        ${choices.map(c => `<button type="button" class="qchoice" data-id="${c.id}">${c.name}</button>`).join('')}
      </div>
    `;
    let solved = false;
    body.querySelectorAll('.qchoice').forEach(btn => {
      btn.addEventListener('click', () => {
        if (solved) return;
        const fb = $('qFb');
        if (btn.dataset.id === ans.id) {
          solved = true;
          btn.classList.add('ok');
          $('qPic').classList.remove('silhouette');
          awardStar(fb, renderWhoQuiz);
        } else {
          btn.classList.add('no');
          A.fxWrong();
          A.playVoice('line_quiz_retry');
          fb.textContent = '🤔 아쉬워요! 힌트를 보고 다시 골라 볼까요?';
        }
      });
    });
  }

  // 6-2. 어디에 살까요? (곤충 → 5개 지역 중 선택)
  function renderWhereQuiz() {
    const ans = D.insects[Math.floor(Math.random() * D.insects.length)];
    const body = $('quizBody');
    body.innerHTML = `
      <div class="q-stage">
        <img class="q-pic" src="assets/insects/${ans.id}.webp" alt="${ans.name}" />
        <div class="q-prompt">
          <h3>${ans.name}는 주로 어디에 살까요?</h3>
          <div class="q-hint">🏡 힌트: ${ans.habitat}</div>
          <div id="qFb" class="q-feedback"></div>
        </div>
      </div>
      <div class="q-choices five">
        ${D.areas.map(a => `<button type="button" class="qchoice" data-area="${a.id}">${a.icon} ${a.short}</button>`).join('')}
      </div>
    `;
    let solved = false;
    body.querySelectorAll('.qchoice').forEach(btn => {
      btn.addEventListener('click', () => {
        if (solved) return;
        const fb = $('qFb');
        if (btn.dataset.area === ans.area) {
          solved = true;
          btn.classList.add('ok');
          awardStar(fb, renderWhereQuiz);
        } else {
          btn.classList.add('no');
          A.fxWrong();
          A.playVoice('line_quiz_retry');
          fb.textContent = '🤔 여기는 아니에요! 힌트를 보고 다시 눌러 봐요.';
        }
      });
    });
  }

  // 6-3. 소리 듣고 맞히기 (매미·귀뚜라미·여치·베짱이·꿀벌·모기)
  function renderSoundQuiz() {
    const pool = shuffle(SFX_INSECTS);
    const ans = pool[0];
    const choices = shuffle(pool.slice(0, 4));
    const body = $('quizBody');
    body.innerHTML = `
      <div class="q-stage">
        <button id="btnPlayQSound" type="button" class="start-big">🎵 소리 들려줘!</button>
        <div class="q-prompt">
          <h3>어떤 곤충이 내는 소리일까요?</h3>
          <div class="q-hint">👂 버튼을 눌러 소리를 잘 들어 보세요!</div>
          <div id="qFb" class="q-feedback"></div>
        </div>
      </div>
      <div class="q-choices">
        ${choices.map(c => `<button type="button" class="qchoice" data-id="${c.id}"><img src="assets/insects/${c.id}.webp" alt="" /><span>${c.name}</span></button>`).join('')}
      </div>
    `;
    $('btnPlayQSound').addEventListener('click', () => A.playSfx(ans.id));
    setTimeout(() => { if (qMode === 'sound' && !$('quiz').classList.contains('hidden')) A.playSfx(ans.id); }, 250);

    let solved = false;
    body.querySelectorAll('.qchoice').forEach(btn => {
      btn.addEventListener('click', () => {
        if (solved) return;
        const fb = $('qFb');
        if (btn.dataset.id === ans.id) {
          solved = true;
          btn.classList.add('ok');
          awardStar(fb, renderSoundQuiz);
        } else {
          btn.classList.add('no');
          A.fxWrong();
          fb.textContent = '🤔 소리를 한 번 더 들어 볼까요?';
        }
      });
    });
  }

  // 6-4. 곤충 몸 구조 교실 (머리·가슴·배·더듬이·다리 6개 + 곤충일까 아닐까 미니 퀴즈)
  const BODY_PARTS = {
    head: { title: '① 머리', text: '눈과 입, 그리고 냄새를 맡고 느끼는 더듬이 2개가 달려 있어요!', voice: 'line_body_head' },
    thorax: { title: '② 가슴', text: '튼튼한 다리 6개와 날개가 가슴에 붙어 있어요!', voice: 'line_body_thorax' },
    abdomen: { title: '③ 배', text: '먹이를 소화하고 숨을 쉬는 기관이 들어 있어요!', voice: 'line_body_abdomen' },
    antennae: { title: '④ 더듬이 (2개)', text: '냄새를 맡고 친구들과 인사하는 데 쓰는 소중한 더듬이예요!', voice: 'line_body_antennae' },
    legs: { title: '⑤ 다리 (6개)', text: '왼쪽 3개 + 오른쪽 3개 = 모두 6개! 거미(8개)·공벌레(14개)·달팽이(0개)는 곤충이 아니에요.', voice: 'line_body_legs' }
  };

  function renderBodyLesson() {
    const sortPool = shuffle([
      ...D.insects.filter(i => !i.isInsect),
      ...shuffle(D.insects.filter(i => i.isInsect)).slice(0, 3)
    ]);
    let sIdx = 0;

    const body = $('quizBody');
    body.innerHTML = `
      <div class="body-layout">
        <div class="body-diagram">
          <img src="assets/insects/ant.webp" alt="곤충 몸 구조 개미" />
          <button type="button" class="hotspot" data-part="antennae" style="top:8%; left:10%;">더듬이 2개</button>
          <button type="button" class="hotspot active" data-part="head" style="top:18%; right:10%;">① 머리</button>
          <button type="button" class="hotspot" data-part="thorax" style="top:46%; right:8%;">② 가슴</button>
          <button type="button" class="hotspot" data-part="legs" style="top:54%; left:6%;">다리 6개</button>
          <button type="button" class="hotspot" data-part="abdomen" style="bottom:12%; right:10%;">③ 배</button>
        </div>
        <div class="body-info-col">
          <div class="body-explain">
            <h3 id="bpTitle">🔍 곤충의 몸을 눌러 보세요!</h3>
            <p id="bpText">곤충은 머리·가슴·배 3부분으로 나뉘고, 다리가 6개, 더듬이가 2개 있어요.</p>
          </div>
          <div class="sort-box">
            <div class="sort-top">
              <img id="sortImg" src="" alt="" />
              <div>
                <strong id="sortQ" style="font-family:Jua,sans-serif;font-size:clamp(14px,2vh,18px);"></strong>
                <div id="sortFb" style="font-size:clamp(11px,1.6vh,14px);color:#2f7d34;font-weight:700;margin-top:3px;"></div>
              </div>
            </div>
            <div class="sort-btns">
              <button id="btnIsInsect" type="button" class="act-btn green small">⭕ 곤충이에요!</button>
              <button id="btnNotInsect" type="button" class="act-btn orange small">❌ 곤충이 아니에요!</button>
            </div>
          </div>
        </div>
      </div>
    `;

    A.playVoice('line_body_intro');

    body.querySelectorAll('.hotspot').forEach(btn => {
      btn.addEventListener('click', () => {
        body.querySelectorAll('.hotspot').forEach(x => x.classList.remove('active'));
        btn.classList.add('active');
        const p = BODY_PARTS[btn.dataset.part];
        $('bpTitle').textContent = p.title;
        $('bpText').textContent = p.text;
        A.playVoice(p.voice);
      });
    });

    function showSortItem() {
      const item = sortPool[sIdx % sortPool.length];
      $('sortImg').src = 'assets/insects/' + item.id + '.webp';
      $('sortQ').textContent = `"${item.name}"는 곤충일까요?`;
      $('sortFb').textContent = '다리가 6개인지 세어 보세요!';

      const check = (guessInsect) => {
        if (guessInsect === item.isInsect) {
          A.fxCorrect();
          state.stars += 1; saveState(); $('quizStars').textContent = state.stars;
          $('sortFb').textContent = item.isInsect
            ? `⭕ 정답! ${item.name}는 다리가 6개인 진짜 곤충이에요!`
            : `⭕ 정답! ${item.name}는 ${item.notInsectReason}`;
          sIdx++;
          setTimeout(showSortItem, 1500);
        } else {
          A.fxWrong();
          $('sortFb').textContent = '🤔 다리 개수를 다시 한 번 살펴볼까요?';
        }
      };
      $('btnIsInsect').onclick = () => check(true);
      $('btnNotInsect').onclick = () => check(false);
    }
    showSortItem();
  }

  /* =========================================================
     7. 설정 & 8. 30마리 완료 "다시 커지기" 축하
     ========================================================= */
  function openSettings() {
    $('setAvatar').src = avatarSrc();
    $('setExplorerName').textContent = explorerName() + ' 탐험가';
    $('setStats').textContent = `발견 ${state.found.length}/30 · ⭐ ${state.stars}`;
    $('settings').classList.remove('hidden');
  }
  $('btnEditProfile').addEventListener('click', () => {
    A.fxTap();
    $('settings').classList.add('hidden');
    openRegister();
  });
  $('btnSoundOn').addEventListener('click', () => { A.setMuted(false); A.fxTap(); showBanner('🔊 소리가 켜졌어요!'); });
  $('btnSoundOff').addEventListener('click', () => { A.setMuted(true); showBanner('🔇 소리가 꺼졌어요!'); });

  function openParty() {
    $('partyAvatar').src = avatarSrc();
    $('partyTitle').textContent = `${explorerName()} 탐험가, 30마리 모두 찾았어요!`;
    const grid = $('partyBadges');
    grid.innerHTML = D.insects.map(i => `<img src="assets/insects/${i.id}.webp" alt="${i.name}" title="${i.name}" />`).join('');
    $('party').classList.remove('hidden');
    A.fxGrow();
    setTimeout(() => A.playVoice('line_all_done'), 900);
  }
  $('btnPartyClose').addEventListener('click', () => {
    A.stop();
    A.fxTap();
    $('party').classList.add('hidden');
  });

  /* ---------- 서비스 워커 등록 & 테스트 훅 ---------- */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  function insectTapRadius(ins, box) {
    const small = ins.sizeMm <= 15 ? 120 : 92;
    return Math.max(small, 44 / k, Math.max(box.w, box.h) * 0.58);
  }
  window.__INSECT_IMAGE = (id) => {
    const ins = D.insects.find(i => i.id === id);
    if (!ins) return null;
    return loadImg(portrait && ins.phoneSprite ? ins.phoneSprite : (ins.poseSprite || (ins.sprite === 'pose' ? 'assets/insects/pose/' + ins.id + '.webp' : 'assets/insects/' + ins.id + '.webp')));
  };
  window.__INSECT_SHOW_BANNER = () => showBanner(area().icon + ' ' + area().name);
  window.__INSECT_STATE = () => ({
    registered: state.registered,
    name: explorerName(),
    gender: state.gender,
    hasPhoto: !!state.photo,
    area: area().id,
    x: Math.round(hero.x),
    y: Math.round(hero.y),
    moving: hero.moving,
    foundCount: state.found.length, ox, oy, k,
    nameTag: hero.nameTag || null,
    insects: worldActive ? insectsHere().map(ins => {
      const im = loadImg(portrait && ins.phoneSprite ? ins.phoneSprite : (ins.poseSprite || (ins.sprite === 'pose' ? 'assets/insects/pose/' + ins.id + '.webp' : 'assets/insects/' + ins.id + '.webp')));
      const b = ready(im) ? insectBox(ins, im) : { w: 0, h: 0 };
      const pose = (ins.pose || (ins.flying ? 'hover' : 'ground'));
      return { id: ins.id, x: ix(ins) - b.w / 2, y: iy(ins) - b.h, w: b.w, h: b.h,
               rot: insectRot(ins), airborne: pose === 'hover' || pose === 'glow',
               tapRadius: insectTapRadius(ins, b) };
    }) : [],
    stars: state.stars,
    openModals: MODALS.filter(id => !$(id).classList.contains('hidden'))
  });

  window.addEventListener('resize', layout);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', layout);

  layout();
  requestAnimationFrame(tick);

  if (!state.registered) {
    openRegister();
  } else {
    enterWorld(false);
  }
})();
