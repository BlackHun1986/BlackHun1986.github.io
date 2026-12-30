/* 농장 타이쿤 — 게임 엔진 (아이소메트릭 캔버스 + DOM UI)
   그림은 assets/ 의 파일을 그대로 불러옵니다. 지금은 개발용 임시 그림이고,
   PixelLab 그림으로 같은 이름을 덮어쓰면 바로 바뀝니다. */
(() => {
'use strict';
const D = window.FARM_DATA;
const TW = D.TILE_W, TH = D.TILE_H;
const SAVE_PREFIX = 'kids-farm-v1:';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const CROP = Object.fromEntries(D.crops.map(c => [c.id, c]));
const ANIMAL = Object.fromEntries(D.animals.map(a => [a.id, a]));
const DECOR = Object.fromEntries(D.decor.map(a => [a.id, a]));
const STAGES = ['seed', 'sprout', 'growing', 'ripe'];

let timeScale = 1;
const now = () => Date.now();

// ---------------------------------------------------------------- 소리 (WebAudio로 만든 효과음)
const Sound = {
  on: true, ctx: null,
  ensure() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  tone(freq, t0, dur, type = 'sine', vol = 0.18) {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, c.currentTime + t0);
    g.gain.setValueAtTime(0.0001, c.currentTime + t0);
    g.gain.exponentialRampToValueAtTime(vol, c.currentTime + t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t0 + dur);
    o.connect(g).connect(c.destination); o.start(c.currentTime + t0); o.stop(c.currentTime + t0 + dur + 0.02);
  },
  play(name) {
    if (!this.on) return; this.ensure(); if (!this.ctx) return;
    const P = {
      tap:     () => this.tone(660, 0, 0.08, 'triangle', 0.12),
      plant:   () => { this.tone(392, 0, 0.1, 'triangle'); this.tone(523, 0.08, 0.12, 'triangle'); },
      water:   () => { this.tone(880, 0, 0.08, 'sine', 0.12); this.tone(1175, 0.07, 0.1, 'sine', 0.1); this.tone(988, 0.14, 0.12, 'sine', 0.08); },
      harvest: () => { this.tone(523, 0, 0.1, 'triangle'); this.tone(659, 0.08, 0.1, 'triangle'); this.tone(784, 0.16, 0.16, 'triangle'); },
      feed:    () => { this.tone(330, 0, 0.08, 'square', 0.06); this.tone(330, 0.1, 0.08, 'square', 0.06); },
      collect: () => { this.tone(784, 0, 0.09, 'sine'); this.tone(1047, 0.08, 0.14, 'sine'); },
      coin:    () => { this.tone(1319, 0, 0.07, 'square', 0.07); this.tone(1760, 0.06, 0.16, 'square', 0.07); },
      star:    () => { [659, 784, 988, 1319].forEach((f, i) => this.tone(f, i * 0.08, 0.16, 'triangle', 0.12)); },
      nope:    () => { this.tone(300, 0, 0.12, 'sine', 0.1); this.tone(250, 0.1, 0.16, 'sine', 0.1); },
      buy:     () => { this.tone(587, 0, 0.1, 'triangle'); this.tone(880, 0.09, 0.18, 'triangle'); },
    };
    (P[name] || P.tap)();
  }
};

// ---------------------------------------------------------------- 그림 불러오기
const IMG = {};
function loadImg(src) {
  return new Promise(res => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => { console.warn('그림 없음', src); res(null); };
    im.src = src;
  });
}
async function loadAssets() {
  const man = await fetch('assets/manifest.json').then(r => r.json());
  const jobs = [];
  for (const k in man.tiles) jobs.push(loadImg(man.tiles[k].file).then(im => IMG[k] = im));
  for (const k in man.sprites) jobs.push(loadImg(k).then(im => IMG[k] = im));
  for (const a in man.animals) for (const d in man.animals[a].dirs) {
    const e = man.animals[a].dirs[d];
    jobs.push(loadImg(e.idle).then(im => IMG[e.idle] = im));
    if (e.walk) jobs.push(loadImg(e.walk).then(im => IMG[e.walk] = im));
  }
  await Promise.all(jobs);
  return man;
}

// ---------------------------------------------------------------- 저장
let kid = null;
let S = null;
function freshState() {
  return {
    v: 1, fieldV2: true, coins: D.START_COINS, stars: 0, plotsOwned: D.START_PLOTS,
    plots: D.plots.map(() => ({ crop: null, prog: 0, watered: false, t: 0 })),
    animals: [{ type: 'chicken', fedAt: 0, ready: false }],
    inv: {}, decor: [], sound: true, orders: [], lastSeen: now(), cleared: [], stumps: [], clearCount: 0,
  };
}
function load(k) {
  kid = k;
  try { const raw = localStorage.getItem(SAVE_PREFIX + k); S = raw ? JSON.parse(raw) : freshState(); }
  catch (e) { S = freshState(); }
  const f = freshState();
  if (!S.fieldV2) {
    S.plotsOwned = Math.min(D.MAX_PLOTS, Math.max(D.START_PLOTS, S.plotsOwned || 0));
    S.fieldV2 = true;
  }
  for (const key in f) if (S[key] === undefined) S[key] = f[key];
  while (S.plots.length < D.plots.length) S.plots.push({ crop: null, prog: 0, watered: false, t: 0 });
  Sound.on = S.sound !== false;
  // 그림이 아직 없는 작물·동물은 보이지 않게 정리
  S.animals = S.animals.filter(a => D.artAnimals.includes(a.type));
  if (!S.animals.length) S.animals = [{ type: 'chicken', fedAt: 0, ready: false }];
  S.plots.forEach(p => { if (p.crop && !D.artCrops.includes(p.crop)) { p.crop = null; p.prog = 0; p.watered = false; } });
  S.decor = (S.decor || []).filter(id => D.decor.some(d => d.id === id));
  const okItem = id => D.artCrops.includes(id) || D.animals.some(a => a.product === id && D.artAnimals.includes(a.id));
  S.orders = (S.orders || []).map(o => (o && o.need && Object.keys(o.need).every(okItem)) ? o : makeOrder());
  if (!S.orders || S.orders.length < 2) S.orders = [makeOrder(), makeOrder()];
  catchUp();
}
function save() {
  if (!kid || !S) return;
  S.lastSeen = now();
  try { localStorage.setItem(SAVE_PREFIX + kid, JSON.stringify(S)); } catch (e) {}
}

// ---------------------------------------------------------------- 성장 계산
function plotProgress(p, t = now()) {
  if (!p.crop) return 0;
  const c = CROP[p.crop];
  const dt = Math.max(0, (t - p.t) / 1000) * timeScale;
  return Math.min(1, p.prog + dt / c.grow * (p.watered ? 1 : D.DRY_FACTOR));
}
function plotStage(p) {
  const g = plotProgress(p);
  if (g >= 1) return 3;
  if (g >= 0.55) return 2;
  if (g >= 0.22) return 1;
  return 0;
}
function settle(p) { if (p.crop) { p.prog = plotProgress(p); p.t = now(); } }
function animalReady(a, t = now()) {
  if (a.ready) return true;
  if (!a.fedAt) return false;
  return (t - a.fedAt) / 1000 * timeScale >= ANIMAL[a.type].time;
}
function catchUp() {
  const t = now();
  S.plots.forEach(p => { if (p.crop) { p.prog = plotProgress(p, t); p.t = t; } });
  S.animals.forEach(a => { if (animalReady(a, t)) a.ready = true; });
}

// ---------------------------------------------------------------- 주문

function seqUnlocked(list, i, ownedFn) {
  if (i <= 0) return true;
  if (ownedFn && ownedFn(list[i])) return true;
  if (!seqUnlocked(list, i - 1, ownedFn)) return false;
  return S.stars >= (list[i].stars || 0);
}
function cropUnlocked(id) {
  const i = D.crops.findIndex(c => c.id === id);
  if (i < 0) return false;
  const planted = S.plots.some(p => p.crop === id) || (S.inv[id] || 0) > 0;
  return seqUnlocked(D.crops, i, () => planted);
}
function animalUnlocked(id) {
  const i = D.animals.findIndex(a => a.id === id);
  if (i < 0) return false;
  return seqUnlocked(D.animals, i, a => S.animals.some(x => x.type === a.id));
}
function decorUnlocked(id) {
  const i = D.decor.findIndex(d => d.id === id);
  if (i < 0) return false;
  return seqUnlocked(D.decor, i, d => (S.decor || []).includes(d.id));
}
function nextLockedIndex(list, unlockedFn) {
  for (let i = 0; i < list.length; i++) if (!unlockedFn(list[i].id)) return i;
  return -1;
}

function unlockedItems() {
  const items = [];
  D.crops.forEach(c => { if (cropUnlocked(c.id) && D.artCrops.includes(c.id)) items.push({ id: c.id, sell: c.sell }); });
  const owned = new Set(S.animals.map(a => a.type));
  D.animals.forEach(a => { if (owned.has(a.type) && D.artAnimals.includes(a.id)) items.push({ id: a.product, sell: a.sell }); });
  return items;
}
function makeOrder() {
  const items = unlockedItems();
  const n = Math.random() < 0.45 && items.length > 1 ? 2 : 1;
  const pick = [];
  const pool = items.slice();
  for (let i = 0; i < n; i++) { const k = Math.floor(Math.random() * pool.length); pick.push(pool.splice(k, 1)[0]); }
  const need = {}; let value = 0;
  pick.forEach(it => { const q = 1 + Math.floor(Math.random() * 3); need[it.id] = q; value += it.sell * q; });
  return { need, reward: Math.ceil(value * 1.5) + 2, stars: 1 };
}
function orderDone(o) { return Object.entries(o.need).every(([k, q]) => (S.inv[k] || 0) >= q); }

function itemInfo(id) {
  if (CROP[id]) return { name: CROP[id].name, sell: CROP[id].sell, img: 'assets/crops/crop_' + id + '_ripe.png' };
  const a = D.animals.find(x => x.product === id);
  return { name: a.pname, sell: a.sell, img: 'assets/items/item_' + id + '.png' };
}

// ---------------------------------------------------------------- 지도 도우미
const key = (x, y) => x + ',' + y;
function plotPrice() { return (S.plotsOwned - D.START_PLOTS + 1) * 10; }
let plotIndex = {};
let pathSet = new Set();
let buildingAt = {};
let waterSet = new Set();
let flowerSet = new Set();
let layoutName = '';
function applyLayout(name) {
  const L = D[name];
  const previousLayout = layoutName;
  layoutName = name;
  D.plots = L.plots;
  D.pen = L.pen;
  D.buildings = L.buildings;
  D.paths = L.paths;
  D.scenery = L.decor;
  D.pond = L.pond;
  D.water = pondTiles(L.pond);
  if (previousLayout && previousLayout !== name && typeof cam !== 'undefined' && cam) {
    cam.zoom = 1; cam.panX = 0; cam.panY = 0;
  }
  D.flowers = L.flowers || [];
  D.animalSpots = L.animalSpots || [];
  D.decorSpots = L.decorSpots || [];
  D.farmerHome = L.farmerHome || { x: 2, y: 1 };
  D.focus = L.focus || { x: 4, y: 4 };
  plotIndex = {}; D.plots.forEach((p, i) => plotIndex[key(p[0], p[1])] = i);
  pathSet = new Set(D.paths.map(p => key(p[0], p[1])));
  buildingAt = {}; D.buildings.forEach(b => buildingAt[key(b.x, b.y)] = b);
  waterSet = new Set(D.water.map(p => key(p[0], p[1])));
  flowerSet = new Set(D.flowers.map(p => key(p[0], p[1])));
  movers.length = 0;
  resetFarmer();
  rebuildWild();
}
function tileCenter(x, y) { return { x: (x - y) * TW / 2, y: (x + y) * TH / 2 }; }

// ---------------------------------------------------------------- 이어진 연못
function pondPoint(pd, u, v) {
  const c = tileCenter(pd.x, pd.y);
  return screenWorldToTile(c.x + u * pd.rx, c.y + v * pd.ry);
}
function pondDistance(pd, x, y) {
  const dx = x - pd.x, dy = y - pd.y;
  const u = (dx - dy) * TW / 2 / pd.rx;
  const v = (dx + dy) * TH / 2 / pd.ry;
  const a = Math.atan2(v, u);
  const edge = 1 + 0.075 * Math.sin(3 * a + 0.8) + 0.055 * Math.cos(2 * a - 0.4);
  return Math.sqrt(u * u + v * v) / edge;
}
function screenWorldToTile(wx, wy) {
  const a = wx / (TW / 2), b = wy / (TH / 2);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}
function pondTiles(pd) {
  if (!pd) return [];
  const out = [];
  const span = Math.ceil(pd.rx / 16 + pd.ry / 8) + 1;
  for (let x = Math.floor(pd.x - span); x <= Math.ceil(pd.x + span); x++) {
    for (let y = Math.floor(pd.y - span); y <= Math.ceil(pd.y + span); y++) {
      if (pondDistance(pd, x, y) < 1.12) out.push([x, y]);
    }
  }
  return out;
}
const pondCache = new Map();
function pondSprite() {
  const pd = D.pond;
  if (!pd) return null;
  if (pondCache.has(layoutName)) return pondCache.get(layoutName);
  const c = tileCenter(pd.x, pd.y);
  const w = Math.ceil(pd.rx * 2.8) + 24;
  const h = Math.ceil(pd.ry * 2.8) + 24;
  const left = Math.round(c.x - w / 2), top = Math.round(c.y - h / 2);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  const data = g.createImageData(w, h);
  const water = IMG['tile_water'];
  // PixelLab 물 타일의 안쪽 색을 사용해요
  let base = [101, 187, 218], light = [125, 213, 226], deep = [67, 150, 194];
  if (water) {
    const t = document.createElement('canvas'); t.width = water.width; t.height = water.height;
    const tg = t.getContext('2d'); tg.drawImage(water, 0, 0);
    const px = tg.getImageData(16, 10, 1, 1).data;
    if (px[3] > 200 && px[2] > px[0]) base = [px[0], px[1], px[2]];
  }
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    const q = screenWorldToTile(left + xx + 0.5, top + yy + 0.5);
    const d = pondDistance(pd, q.x, q.y);
    let col = null;
    const n = hash2(xx + 101, yy + 73);
    if (d < 0.48 + 0.08 * Math.sin(xx * 0.11)) col = [...deep.map((v, i) => Math.round(v * 0.35 + base[i] * 0.65)), 255];
    if (d < 0.82) { if (!col) col = [...base, 255]; }
    else if (d < 0.94) col = [...base.map((v, i) => Math.round(v * 0.65 + light[i] * 0.35)), 255];
    else if (d < 0.985) col = [66, 137, 151, 255];
    else if (d < 1.10) col = n > 0.82 ? [190, 166, 119, 255] : [211, 190, 143, 255];
    else if (d < 1.19) {
      const k = (d - 1.10) / 0.09;
      col = [166, 170, 102, Math.round(170 * (1 - k) + 35)];
    }
    if (d < 0.82 && n > 0.986) col = [ ...light, 255 ];
    if (col) {
      const i = (yy * w + xx) * 4;
      data.data[i] = col[0]; data.data[i + 1] = col[1]; data.data[i + 2] = col[2]; data.data[i + 3] = col[3];
    }
  }
  g.putImageData(data, 0, 0);

  // 연못 위의 작은 연잎
  const lily = (u, v, size, flower) => {
    const pp = pondPoint(pd, u, v); const q = tileCenter(pp.x, pp.y);
    const x0 = Math.round(q.x - left), y0 = Math.round(q.y - top);
    for (let yy = -size / 2; yy <= size / 2; yy++) for (let xx = -size; xx <= size; xx++) {
      const e = (xx * xx) / (size * size) + (yy * yy) / ((size / 2) * (size / 2));
      if (e > 1 || (xx > 0 && yy < 0 && Math.abs(yy + xx * 0.35) < 0.8)) continue;
      g.fillStyle = e > 0.72 ? '#3f7d45' : yy < 0 ? '#72b85a' : '#569e49';
      g.fillRect(x0 + xx, y0 + Math.round(yy), 1, 1);
    }
    if (flower) {
      g.fillStyle = '#f7d9df';
      g.fillRect(x0 - 2, y0 - 1, 5, 2);
      g.fillRect(x0 - 1, y0 - 2, 3, 3);
      g.fillStyle = '#f3c95e'; g.fillRect(x0, y0 - 1, 1, 1);
    }
  };
  lily(-0.43, -0.25, 5, true);
  lily(-0.22, -0.52, 3, false);
  lily(0.43, 0.35, 4, false);
  lily(0.22, 0.52, 3, true);

  const result = { cv, left, top };
  if (water) pondCache.set(layoutName, result);
  return result;
}
function drawPond() {
  const pd = pondSprite();
  if (!pd) return;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(pd.cv, Math.round(sx(pd.left)), Math.round(sy(pd.top)), pd.cv.width * view.scale, pd.cv.height * view.scale);
  const t = performance.now() / 1000;
  const spots = [[0.05, -0.1], [0.35, -0.35], [-0.4, 0.35], [0.0, 0.25]];
  spots.forEach((sp, i) => {
    const pp = pondPoint(D.pond, sp[0], sp[1]); const q = tileCenter(pp.x, pp.y);
    const wave = (Math.sin(t * 1.2 + i * 1.8) + 1) / 2;
    ctx.fillStyle = 'rgba(190,238,240,' + (0.35 + wave * 0.4).toFixed(2) + ')';
    const len = Math.max(3, Math.round((3 + wave * 3) * view.scale));
    ctx.fillRect(Math.round(sx(q.x) - len / 2), Math.round(sy(q.y)), len, Math.max(1, Math.round(view.scale)));
  });
  ctx.restore();
}

// ---------------------------------------------------------------- 렌더러
const canvas = $('#farm');
const ctx = canvas.getContext('2d');
let view = { scale: 2, ox: 0, oy: 0, dpr: 1 };
const cam = { zoom: 1, panX: 0, panY: 0, baseScale: 2, baseOx: 0, baseOy: 0 };
const ZOOM_STEPS = [0.75, 1, 1.25, 1.5, 2];
const bubbles = [];
let floats = [];

function layoutBounds() {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  const add = (x, y, w, h, up) => {
    const c = tileCenter(x, y);
    left = Math.min(left, c.x - w / 2);
    right = Math.max(right, c.x + w / 2);
    top = Math.min(top, c.y + 8 - up);
    bottom = Math.max(bottom, c.y + 16);
  };
  (D.plots || []).forEach(p => add(p[0], p[1], 32, 32, 8));
  (D.paths || []).forEach(p => add(p[0], p[1], 32, 32, 8));
  (D.buildings || []).forEach(b => {
    const img = IMG[b.sprite];
    const w = img ? img.width : 64;
    const h = img ? img.height : 64;
    add(b.x, b.y, w, h, h);
  });
  if (D.pen) {
    add(D.pen.x0 - 0.5, D.pen.y0 - 0.5, 32, 32, 28);
    add(D.pen.x1 + 0.5, D.pen.y1 + 0.5, 32, 32, 28);
  }
  // 바깥 꾸미기는 여백에 두고, 놀이 대상이 크게 보이게 범위를 잡아요
  return { left: left - 1, right: right + 1, top: top - 2, bottom: bottom + 2 };
}
function chooseLayout(cw, ch) {
  const want = ch > cw * 1.05 ? 'portrait' : 'landscape';
  if (want !== layoutName) applyLayout(want);
}
function fitView() {
  const stage = $('#stage');
  const cw = stage.clientWidth, ch = stage.clientHeight;
  if (!cw || !ch) return;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
  chooseLayout(cw, ch);
  const b = layoutBounds();
  const mw = b.right - b.left, mh = b.bottom - b.top;
  const fit = Math.min(cw / mw, ch / mh);
  // 기기 픽셀 기준 정수 배율. 농장이 크게 보이도록 들어가는 가장 큰 정수 배율을 씁니다.
  // 화면 픽셀(dpr 포함) 기준 정수 배율 중, 들어가는 가장 큰 값
  let k = Math.floor(fit * dpr + 1e-6);
  // 아주 조금만 넘치면(4% 이하) 한 단계 큰 정수 배율을 써서 농장을 더 크게
  if ((k + 1) / dpr <= fit * 1.012) k += 1;
  let s = k >= 1 ? k / dpr : fit;
  // 정수 배율이 들어갈 크기보다 12% 넘게 작으면, 반 픽셀 단위로 키워 농장이 화면을 더 채우게
  if (s < fit * 0.88) {
    const half = Math.floor(fit * dpr * 2 + 1e-6) / 2;
    if (half / dpr > s) s = half / dpr;
  }
  view.fit = fit;
  view.dpr = dpr;
  cam.baseScale = s;
  const cx = (b.left + b.right) / 2, cy = (b.top + b.bottom) / 2;
  cam.baseOx = Math.round(cw / 2 - cx * s);
  cam.baseOy = Math.round(ch / 2 - cy * s);
  applyCamera();
}
function snapScale(raw) {
  const dpr = view.dpr || 1;
  const half = Math.max(1, Math.round(raw * dpr * 2)) / 2;
  return half / dpr;
}
function applyCamera() {
  view.scale = snapScale(cam.baseScale * cam.zoom);
  const stage = $('#stage');
  if (stage && D.pen) {
    const b = layoutBounds();
    // 가로·세로 각각 약 78% 이상 유지해, 구석으로 밀어도 농장의 60% 이상이 남아요.
    // 확대해서 농장이 화면보다 크면 화면을 기준으로 유지해요.
    const axis = (pan, base, lo, hi, size) => {
      const len = (hi - lo) * view.scale;
      const need = Math.sqrt(0.62) * Math.min(len, size);
      const minO = need - len - lo * view.scale;
      const maxO = size - need - lo * view.scale;
      let o = base + pan;
      const low = Math.ceil(minO), high = Math.floor(maxO);
      if (low <= high) o = Math.max(low, Math.min(high, Math.round(o)));
      return { pan: o - base, o: Math.round(o) };
    };
    const ax = axis(cam.panX, cam.baseOx, b.left, b.right, stage.clientWidth);
    const ay = axis(cam.panY, cam.baseOy, b.top, b.bottom, stage.clientHeight);
    cam.panX = ax.pan; cam.panY = ay.pan;
    view.ox = ax.o; view.oy = ay.o;
  } else {
    view.ox = Math.round(cam.baseOx + cam.panX);
    view.oy = Math.round(cam.baseOy + cam.panY);
  }
}
function resetCamera() {
  cam.zoom = 1; cam.panX = 0; cam.panY = 0;
  applyCamera();
}
function setZoomStep(dir, px, py) {
  let i = 0, best = 1e9;
  ZOOM_STEPS.forEach((z, idx) => { const d = Math.abs(z - cam.zoom); if (d < best) { best = d; i = idx; } });
  const ni = Math.max(0, Math.min(ZOOM_STEPS.length - 1, i + dir));
  const next = ZOOM_STEPS[ni];
  if (next === cam.zoom) return;
  const stage = $('#stage');
  const ax = px == null ? stage.clientWidth / 2 : px;
  const ay = py == null ? stage.clientHeight / 2 : py;
  const before = view.scale;
  const wx = (ax - view.ox) / before;
  const wy = (ay - view.oy) / before;
  cam.zoom = next;
  applyCamera();
  cam.panX += ax - (view.ox + wx * view.scale);
  cam.panY += ay - (view.oy + wy * view.scale);
  applyCamera();
}
const sx = wx => view.ox + wx * view.scale;
const sy = wy => view.oy + wy * view.scale;

function animalScale(type) {
  if (type === 'cow' || type === 'sheep' || type === 'pig') return 0.70;
  if (type === 'duck') return 0.72;
  return 0.66;
}

// 스프라이트마다 실제 발이 닿는 가장 아래 불투명 픽셀을 찾아 땅에 붙입니다.
const footCache = new Map();
function spriteFoot(img, sx0, sy0, sw, sh) {
  const key = (img.src || '') + ':' + sx0 + ':' + sy0 + ':' + sw + ':' + sh;
  if (footCache.has(key)) return footCache.get(key);
  const c = document.createElement('canvas');
  c.width = sw; c.height = sh;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, sx0, sy0, sw, sh, 0, 0, sw, sh);
  const d = g.getImageData(0, 0, sw, sh).data;
  let foot = sh - 1, minX = sw - 1, maxX = 0, found = false;
  for (let y = sh - 1; y >= 0 && !found; y--) {
    for (let x = 0; x < sw; x++) {
      if (d[(y * sw + x) * 4 + 3] > 24) { foot = y; found = true; break; }
    }
  }
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    if (d[(y * sw + x) * 4 + 3] > 24) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
  }
  const info = { foot, minX, maxX, w: Math.max(1, maxX - minX + 1), cx: (minX + maxX + 1) / 2 };
  footCache.set(key, info);
  return info;
}
function drawGroundShadow(wx, wy, bodyPx, scale, alpha) {
  const rx = Math.max(3, bodyPx * scale * 0.36);
  const ry = Math.max(2, rx * 0.5);
  const cx = Math.round(sx(wx)), cy = Math.round(sy(wy));
  ctx.save();
  ctx.fillStyle = 'rgba(36, 52, 22, ' + (alpha == null ? 0.30 : alpha) + ')';
  // 픽셀 느낌의 납작한 타원 (가로:세로 = 2:1)
  const step = Math.max(1, Math.round(scale));
  for (let yy = -ry; yy <= ry; yy += step) {
    const k = 1 - (yy * yy) / (ry * ry);
    if (k <= 0) continue;
    const half = Math.round(rx * Math.sqrt(k));
    ctx.fillRect(cx - half, Math.round(cy + yy), half * 2, step);
  }
  ctx.restore();
}
function drawAnchored(img, wx, wy, sc, frame, alpha) {
  if (!img) return null;
  const fw = frame ? frame.w : img.width;
  const fh = frame ? frame.h : img.height;
  const fx = frame ? frame.x : 0;
  const fy = frame ? frame.y : 0;
  const info = spriteFoot(img, fx, fy, fw, fh);
  const ds = view.scale * sc;
  const dx = Math.round(sx(wx) - fw * ds / 2);
  const dy = Math.round(sy(wy) - (info.foot + 1) * ds);
  const prev = ctx.globalAlpha;
  if (alpha != null && alpha < 0.999) ctx.globalAlpha = alpha;
  ctx.drawImage(img, fx, fy, fw, fh, dx, dy, fw * ds, fh * ds);
  ctx.globalAlpha = prev;
  return { info, ds, dx, dy, w: fw * ds, h: fh * ds };
}
function anchoredRect(img, wx, wy, sc, frame) {
  if (!img) return null;
  const fw = frame ? frame.w : img.width;
  const fh = frame ? frame.h : img.height;
  const fx = frame ? frame.x : 0;
  const fy = frame ? frame.y : 0;
  const info = spriteFoot(img, fx, fy, fw, fh);
  const ds = view.scale * sc;
  const dx = Math.round(sx(wx) - fw * ds / 2);
  const dy = Math.round(sy(wy) - (info.foot + 1) * ds);
  const left = dx + info.minX * ds;
  const right = dx + (info.maxX + 1) * ds;
  return { x: left, y: dy, w: Math.max(1, right - left), h: (info.foot + 1) * ds };
}
function rectsOverlap(a, b) {
  if (!a || !b) return false;
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
const fadeAlpha = new Map();
function fadeToward(id, want) {
  const cur = fadeAlpha.has(id) ? fadeAlpha.get(id) : 1;
  const next = cur + (want - cur) * 0.22;
  fadeAlpha.set(id, next);
  return next;
}

function drawSprite(img, wx, wy, sc = 1) {
  if (!img) return;
  const s = view.scale * sc;
  const dx = Math.round(sx(wx) - img.width * s / 2);
  const dy = Math.round(sy(wy) - img.height * s);
  ctx.drawImage(img, dx, dy, img.width * s, img.height * s);
}
// PixelLab 타일은 32×32 안에 위쪽 면이 y=4부터 시작해요. 작물 그림도 같은 흙 받침을 포함해서 같은 자리에 그려요.
const TILE_TOP = 4;
function drawTileImg(img, x, y, alpha = 1) {
  if (!img) return;
  const c = tileCenter(x, y); const s = view.scale;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, Math.round(sx(c.x) - TW * s / 2), Math.round(sy(c.y) - (TH / 2 + TILE_TOP) * s), img.width * s, img.height * s);
  ctx.globalAlpha = 1;
}
function drawTile(name, x, y, alpha = 1) { drawTileImg(IMG[name], x, y, alpha); }

const movers = [];
function spotFor(i) {
  const spots = D.animalSpots && D.animalSpots.length ? D.animalSpots : [[D.pen.x0 + 1, D.pen.y0 + 1]];
  return spots[i % spots.length];
}
function ensureMovers() {
  while (movers.length < S.animals.length) {
    const i = movers.length;
    const sp = spotFor(i);
    const m = { x: sp[0], y: sp[1], hx: sp[0], hy: sp[1], tx: sp[0], ty: sp[1], wait: Math.random() * 2, dir: 'south', moving: false, ph: Math.random() * 6 };
    movers.push(m);
  }
  movers.length = S.animals.length;
  movers.forEach((m, i) => { const sp = spotFor(i); m.hx = sp[0]; m.hy = sp[1]; });
}
function updateMovers(dt) {
  movers.forEach(m => {
    if (m.wait > 0) { m.wait -= dt; m.moving = false; return; }
    const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy);
    if (d < 0.05) {
      m.wait = 2.5 + Math.random() * 4;
      m.tx = m.hx + (Math.random() - 0.5) * 0.18;
      m.ty = m.hy + (Math.random() - 0.5) * 0.18;
      m.moving = false; return;
    }
    const sp = 0.22 * dt;
    m.x += dx / d * Math.min(sp, d); m.y += dy / d * Math.min(sp, d);
    m.moving = true;
    const hx = dx - dy, vy = dx + dy;
    m.dir = Math.abs(hx) > Math.abs(vy) ? (hx > 0 ? 'east' : 'west') : (vy > 0 ? 'south' : 'north');
    m.ph += dt * 8;
  });
  for (let i = 0; i < movers.length; i++) {
    for (let j = i + 1; j < movers.length; j++) {
      const m = movers[i], o = movers[j];
      const dx = m.x - o.x, dy = m.y - o.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.01 && dist < 2.15) {
        const push = (2.15 - dist) * 0.5;
        m.x += dx / dist * push; m.y += dy / dist * push;
        o.x -= dx / dist * push; o.y -= dy / dist * push;
      }
    }
  }
  const pen = D.pen;
  movers.forEach(m => {
    m.x = Math.min(pen.x1 - 0.2, Math.max(pen.x0 + 0.2, m.x));
    m.y = Math.min(pen.y1 - 0.2, Math.max(pen.y0 + 0.2, m.y));
    const tag = occupied.get(key(Math.round(m.x - 0.5), Math.round(m.y - 0.5)));
    if (tag && tag !== 'plot' && tag !== 'path') {
      m.x += 0.35; m.y += 0.25;
      m.x = Math.min(pen.x1 - 0.2, Math.max(pen.x0 + 0.2, m.x));
      m.y = Math.min(pen.y1 - 0.2, Math.max(pen.y0 + 0.2, m.y));
    }
  });
}


const farmer = { x: 0, y: 0, tx: 0, ty: 0, hx: 0, hy: 0, dir: 'south', moving: false, ph: 0, idle: 0, ready: false };
function resetFarmer() {
  const h = D.farmerHome || { x: 2, y: 1 };
  farmer.x = farmer.tx = farmer.hx = h.x;
  farmer.y = farmer.ty = farmer.hy = h.y;
  farmer.dir = 'south'; farmer.moving = false; farmer.idle = 0; farmer.ready = true;
}
function sendFarmer(x, y) {
  if (!farmer.ready) resetFarmer();
  farmer.tx = x; farmer.ty = y; farmer.idle = 0;
}
function updateFarmer(dt) {
  if (!farmer.ready) resetFarmer();
  const dx = farmer.tx - farmer.x, dy = farmer.ty - farmer.y, d = Math.hypot(dx, dy);
  if (d < 0.06) {
    farmer.moving = false;
    farmer.idle += dt;
    const away = Math.hypot(farmer.x - farmer.hx, farmer.y - farmer.hy) > 0.15;
    if (away && farmer.idle > 2.8) { farmer.tx = farmer.hx; farmer.ty = farmer.hy; farmer.idle = 0; }
    return;
  }
  const sp = 1.6 * dt;
  farmer.x += dx / d * Math.min(sp, d);
  farmer.y += dy / d * Math.min(sp, d);
  farmer.moving = true;
  const hx = dx - dy, vy = dx + dy;
  farmer.dir = Math.abs(hx) > Math.abs(vy) ? (hx > 0 ? 'east' : 'west') : (vy > 0 ? 'south' : 'north');
  farmer.ph += dt * 9;
}

// ---------------------------------------------------------------- 개간
let homeSet = new Set();
let wildTrees = [];
let wildRocks = [];
let clearFx = [];
let pendingClear = null;
function hash2(x, y) {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function rebuildWild() {
  homeSet = new Set();
  const add = (x, y) => homeSet.add(key(Math.round(x), Math.round(y)));
  (D.plots || []).forEach(p => add(p[0], p[1]));
  (D.paths || []).forEach(p => add(p[0], p[1]));
  (D.water || []).forEach(p => { for (let dx=-2; dx<=2; dx++) for (let dy=-2; dy<=2; dy++) add(p[0]+dx, p[1]+dy); });
  (D.buildings || []).forEach(b => {
    for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) add(b.x + dx, b.y + dy);
  });
  if (D.pen) {
    for (let x = D.pen.x0 - 2; x <= D.pen.x1 + 2; x++) for (let y = D.pen.y0 - 2; y <= D.pen.y1 + 2; y++) add(x, y);
  }
  if (D.farmerHome) { add(D.farmerHome.x, D.farmerHome.y); add(D.farmerHome.x + 1, D.farmerHome.y); }
  (D.scenery || []).forEach(d => {
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) add(d.x + dx, d.y + dy);
  });
  (D.decorSpots || []).forEach(p => add(p[0], p[1]));
  wildTrees = [];
  (D.scenery || []).forEach(d => {
    if (!/deco_tree/.test(d.sprite)) return;
    const x = Math.round(d.x), y = Math.round(d.y);
    wildTrees.push({ x, y, sprite: d.sprite, key: key(x, y) });
  });
  wildRocks = [];
  const treeKeys = new Set(wildTrees.map(t => t.key));
  for (let x = -8; x <= 24; x++) for (let y = -8; y <= 26; y++) {
    const k = key(x, y);
    if (homeSet.has(k) || treeKeys.has(k)) continue;
    const h = hash2(x + (layoutName === 'portrait' ? 17 : 3), y + 9);
    if (h > 0.962) {
      const near = wildRocks.some(r => Math.hypot(r.x - x, r.y - y) < 2.4);
      if (!near) wildRocks.push({ x, y, key: k, kind: h > 0.988 ? 'boulder' : h > 0.976 ? 'pile' : 'rock' });
    }
  }
  // 큰 바위 그림이 건물·나무 위로 겹치지 않게, 가까운 바위는 빼요
  const blockers = [];
  (D.buildings || []).forEach(b => blockers.push({ x: b.x, y: b.y, r: 4.6 }));
  (D.scenery || []).forEach(d => { if (/tree|hay|scarecrow|coop/.test(d.sprite)) blockers.push({ x: d.x, y: d.y, r: 2.6 }); });
  wildRocks = wildRocks.filter(rk => !blockers.some(b => Math.hypot(b.x - rk.x, b.y - rk.y) < b.r + (rk.kind === 'boulder' ? 1.2 : 0.4)));
  rebuildOccupancy();
}
let occupied = new Map();
function footprintTiles(x, y, w, h) {
  const out = [];
  const x0 = Math.round(x) - Math.floor((w - 1) / 2);
  const y0 = Math.round(y) - Math.floor((h - 1) / 2);
  for (let dx = 0; dx < w; dx++) for (let dy = 0; dy < h; dy++) out.push([x0 + dx, y0 + dy]);
  return out;
}
function buildingFoot(b) {
  const id = b.id || '';
  if (/house|barn|market/.test(id) || /house|barn|market/.test(b.sprite || '')) return [3, 3];
  if (/well|board|coop|trough/.test(id) || /well|board|coop|trough/.test(b.sprite || '')) return [2, 1];
  return [2, 2];
}
function reserve(tiles, tag) {
  tiles.forEach(([x, y]) => {
    const k = key(x, y);
    if (!occupied.has(k)) occupied.set(k, tag);
  });
}
function rebuildOccupancy() {
  occupied = new Map();
  (D.plots || []).forEach(p => reserve([[Math.round(p[0]), Math.round(p[1])]], 'plot'));
  (D.paths || []).forEach(p => reserve([[Math.round(p[0]), Math.round(p[1])]], 'path'));
  (D.water || []).forEach(p => reserve([[Math.round(p[0]), Math.round(p[1])]], 'water'));
  (D.buildings || []).forEach(b => {
    const [w, h] = buildingFoot(b);
    reserve(footprintTiles(b.x, b.y, w, h), 'building');
  });
  if (D.pen) {
    for (let x = D.pen.x0 - 1; x <= D.pen.x1 + 1; x++) {
      reserve([[x, D.pen.y0 - 1], [x, D.pen.y1 + 1]], 'fence');
    }
    for (let y = D.pen.y0; y <= D.pen.y1; y++) {
      reserve([[D.pen.x0 - 1, y], [D.pen.x1 + 1, y]], 'fence');
    }
  }
  (D.scenery || []).forEach(d => {
    const x = Math.round(d.x), y = Math.round(d.y);
    if (/deco_tree/.test(d.sprite)) {
      if (isClearedTile(x, y) && !((S && S.stumps) || []).includes(key(x, y))) return;
      reserve([[x, y]], 'tree');
      // 나무 바로 뒤(깊이 작은 쪽)는 작은 물건을 두지 않아요
      reserve([[x - 1, y], [x, y - 1], [x - 1, y - 1]], 'behind-tree');
    } else reserve([[x, y]], 'decor');
  });
  wildRocks.forEach(rk => {
    if (isClearedTile(rk.x, rk.y)) return;
    if (rk.kind === 'boulder') reserve(footprintTiles(rk.x, rk.y, 2, 2), 'rock');
    else reserve([[rk.x, rk.y]], 'rock');
  });
  ((S && S.decor) || []).forEach((id, i) => {
    const spot = (D.decorSpots || [])[i];
    if (spot) reserve([[Math.round(spot[0]), Math.round(spot[1])]], 'decor');
  });
}
function tileFree(x, y) {
  return !occupied.has(key(Math.round(x), Math.round(y)));
}
function footprintFree(x, y, w, h) {
  return footprintTiles(x, y, w, h).every(([tx, ty]) => tileFree(tx, ty));
}

function isClearedTile(x, y) { return !!(S && (S.cleared || []).includes(key(x, y))); }
function isWildTile(x, y) {
  const k = key(x, y);
  const pi = plotIndex[k];
  if (pi !== undefined) return !!(S && pi >= S.plotsOwned);
  if (homeSet.has(k)) return false;
  if (isClearedTile(x, y)) return false;
  return true;
}
function treeAt(x, y) {
  const k = key(x, y);
  return wildTrees.find(t => t.key === k) || null;
}
function rockAt(x, y) {
  const k = key(x, y);
  if (isClearedTile(x, y)) return null;
  return wildRocks.find(r => r.key === k) || null;
}
function clearCost(kind) {
  if (kind === 'expansion') return plotPrice();
  const n = S.clearCount || 0;
  const base = kind === 'boulder' ? 16 : kind === 'rock' || kind === 'pile' ? 10 : kind === 'tree' ? 14 : kind === 'stump' ? 6 : 8;
  return base + Math.floor(n / 2) * 2;
}
function clearKindAt(x, y) {
  const pi = plotIndex[key(x, y)];
  if (pi !== undefined) return S && pi >= S.plotsOwned ? 'expansion' : null;
  const tree = treeAt(x, y);
  if (tree) {
    if (((S && S.stumps) || []).includes(tree.key)) return 'stump';
    if (!isClearedTile(x, y)) return 'tree';
  }
  const rock = rockAt(x, y);
  if (rock) return rock.kind;
  if (isWildTile(x, y)) return 'grass';
  return null;
}
function openClearPrompt(x, y) {
  const kind = clearKindAt(x, y);
  if (!kind) return false;
  if (kind === 'expansion') {
    const next = D.plots[S.plotsOwned];
    x = next[0]; y = next[1];
  }
  pendingClear = { x, y, kind, cost: clearCost(kind) };
  const box = $('#clearAsk');
  const label = kind === 'expansion' ? '새 밭을 개간할까요?' : kind === 'tree' ? '나무를 벨까요?' : kind === 'stump' ? '그루터기를 치울까요?' : (kind === 'rock' || kind === 'pile' || kind === 'boulder') ? '바위를 치울까요?' : '개간할까요?';
  $('#clearAskText').textContent = label;
  const icon = $('#clearAskIcon');
  if (icon) icon.src = kind === 'tree' || kind === 'stump' ? 'assets/ui/ui_axe.png' : (kind === 'rock' || kind === 'pile' || kind === 'boulder') ? 'assets/ui/ui_pickaxe.png' : 'assets/ui/ui_sickle.png';
  $('#clearAskGo').textContent = '개간할까요? 🪙' + pendingClear.cost;
  if (kind !== 'grass') $('#clearAskGo').textContent = label.replace('까요?', '기') + ' 🪙' + pendingClear.cost;
  $('#clearAskGo').textContent = (kind === 'expansion' ? '새 밭 만들기' : kind === 'grass' ? '개간하기' : kind === 'tree' ? '나무 베기' : kind === 'stump' ? '그루터기 치우기' : '바위 치우기') + ' 🪙' + pendingClear.cost;
  box.hidden = false;
  Sound.play('tap');
  return true;
}
function closeClearPrompt() { const box = $('#clearAsk'); if (box) box.hidden = true; pendingClear = null; }
function spawnClearFx(x, y, kind) {
  const c = tileCenter(x, y);
  for (let i = 0; i < 14; i++) {
    clearFx.push({
      x: c.x + (Math.random() - 0.5) * 18,
      y: c.y + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 28,
      vy: -12 - Math.random() * 22,
      life: 0.7 + Math.random() * 0.4,
      age: 0,
      color: kind === 'rock' || kind === 'pile' || kind === 'boulder' ? (i % 2 ? '#c8c2b4' : '#8d877c') : (i % 3 ? '#7dbe55' : '#d8c27a'),
    });
  }
}
function updateClearFx(dt) {
  clearFx.forEach(p => { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 40 * dt; });
  clearFx = clearFx.filter(p => p.age < p.life);
}
function drawClearFx() {
  const s = view.scale;
  clearFx.forEach(p => {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    const sz = Math.max(2, Math.round(2 * s));
    ctx.fillRect(Math.round(sx(p.x)), Math.round(sy(p.y)), sz, sz);
  });
  ctx.globalAlpha = 1;
}
function doClear() {
  if (!pendingClear) return;
  const { x, y, kind, cost } = pendingClear;
  if (S.coins < cost) { Sound.play('nope'); toast('동전이 모자라요'); closeClearPrompt(); return; }
  S.coins -= cost;
  S.clearCount = (S.clearCount || 0) + 1;
  S.cleared = S.cleared || [];
  S.stumps = S.stumps || [];
  const k = key(x, y);
  let bonus = 0, msg = '';
  if (kind === 'expansion') {
    if (S.plotsOwned < D.plots.length) S.plotsOwned++;
    msg = '새 밭 +1';
  } else if (kind === 'tree') {
    if (!S.stumps.includes(k)) S.stumps.push(k);
    bonus = 4;
    msg = '나무토막 +' + bonus;
  } else {
    if (kind === 'stump') {
      S.stumps = S.stumps.filter(v => v !== k);
      bonus = 3;
      msg = '나무토막 +' + bonus;
    } else if (kind === 'rock' || kind === 'pile' || kind === 'boulder') {
      bonus = kind === 'boulder' ? 6 : kind === 'pile' ? 4 : 3;
      msg = '돌 +' + bonus;
    }
    if (!S.cleared.includes(k)) S.cleared.push(k);
  }
  if (bonus) S.coins += bonus;
  spawnClearFx(x, y, kind);
  sendFarmer(x, y + 0.4);
  Sound.play('harvest');
  if (msg) addFloat(x, y, msg, '#fff4b8');
  else addFloat(x, y, '깨끗!', '#e7ffd0');
  closeClearPrompt();
  save(); refreshHud();
}

function groundName(x, y) {
  const k = key(x, y);
  const pi = plotIndex[k];
  if (pi !== undefined) {
    const owned = pi < S.plotsOwned;
    const p = S.plots[pi];
    if (!owned) return 'expansion';
    if (p.crop) return 'crop';
    return (p.watered ? 'wet' : 'dry');
  }
  if (pathSet.has(k)) return 'path';
  if (waterSet.has(k)) return 'water';
  if (flowerSet.has(k)) return 'flowers';
  return 'grass';
}

function drawGround() {
  const s = view.scale;
  const cw = canvas.width / view.dpr, ch = canvas.height / view.dpr;
  // 화면 네 모서리를 타일 좌표로 바꿔 들판이 가장자리까지 이어지게
  const corners = [[0, 0], [cw, 0], [0, ch], [cw, ch]].map(([px, py]) => {
    const wx = (px - view.ox) / s, wy = (py - view.oy) / s;
    const a = wx / (TW / 2), b = wy / (TH / 2);
    return { x: (a + b) / 2, y: (b - a) / 2 };
  });
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  corners.forEach(c => { minX = Math.min(minX, c.x); maxX = Math.max(maxX, c.x); minY = Math.min(minY, c.y); maxY = Math.max(maxY, c.y); });
  minX = Math.floor(minX) - 3; maxX = Math.ceil(maxX) + 3;
  minY = Math.floor(minY) - 3; maxY = Math.ceil(maxY) + 3;
  for (let sum = minX + minY; sum <= maxX + maxY; sum++) {
    for (let x = minX; x <= maxX; x++) {
      const y = sum - x;
      if (y < minY || y > maxY) continue;
      const g = groundName(x, y);
      if (g === 'crop') {
        const pi = plotIndex[key(x, y)];
        const p = S.plots[pi];
        const st = STAGES[plotStage(p)];
        const wet = p.watered && plotStage(p) < 3;
        const img = IMG['assets/crops/crop_' + p.crop + '_' + st + (wet ? '_wet' : '') + '.png'] || IMG['assets/crops/crop_' + p.crop + '_' + st + '.png'];
        drawTileImg(img || IMG['tile_soil_dry'], x, y);
      } else if (g === 'dry') drawTile('tile_soil_dry', x, y);
      else if (g === 'wet') drawTile('tile_soil_wet', x, y);
      else if (g === 'path') drawTile('tile_path', x, y);
      else if (g === 'water') drawTile('tile_grass_plain', x, y);
      else if (g === 'expansion') drawTile('tile_wild_grass_' + (1 + Math.floor(hash2(x, y) * 3)), x, y);
      else if (S && isWildTile(x, y)) {
        const v = 1 + Math.floor(hash2(x, y) * 3);
        drawTile('tile_wild_grass_' + v, x, y);
      } else if (g === 'flowers') drawTile('tile_grass_flowers_plain', x, y);
      else drawTile('tile_grass_plain', x, y);
    }
  }
}

// ---------------------------------------------------------------- 동물 옆 생산물
const creatureDraws = new Map();
const occludeCanvas = document.createElement('canvas');
const occludeCtx = occludeCanvas.getContext('2d');

function overlapArea(a, b) {
  return Math.max(0, Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)) *
         Math.max(0, Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
}
function animalWorldRect(i) {
  const m=movers[i], a=S.animals[i];
  const img=IMG['assets/animals/'+a.type+'/'+m.dir+'.png'];
  if(!img) return null;
  const info=spriteFoot(img,0,0,img.width,img.height), sc=animalScale(a.type);
  const c=tileCenter(m.x-.5,m.y-.5);
  const top=spriteTop(img);
  return {x:c.x+(info.minX-img.width/2)*sc,y:c.y+TH/2-(info.foot+1-top)*sc,w:info.w*sc,h:(info.foot+1-top)*sc};
}
// 각 동물 옆의 울타리 안에 생산물을 놓아요.
let productCache = { key: '', values: [] };
function placedSprite(img, x, bottom, scale) {
  const info = spriteFoot(img, 0, 0, img.width, img.height);
  return anchoredWorld(img, x - img.width * scale / 2, bottom - (info.foot + 1) * scale, scale);
}
function anchoredWorld(img, left, top, scale) {
  return { img, left, top, scale, x: left, y: top, w: img.width * scale, h: img.height * scale };
}
function spriteCover(rect, obj) {
  if (!overlapArea(rect, obj)) return 0;
  const d = imageAlpha(obj.img);
  let hits = 0;
  const n = 5;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = rect.x + rect.w * (i + .5) / n;
    const y = rect.y + rect.h * (j + .5) / n;
    const ix = Math.floor((x - obj.left) / obj.scale);
    const iy = Math.floor((y - obj.top) / obj.scale);
    if (ix >= 0 && iy >= 0 && ix < obj.img.width && iy < obj.img.height &&
        d[(iy * obj.img.width + ix) * 4 + 3] > 100) hits++;
  }
  return hits / (n * n);
}
function productPlacement(i) {
  if (!movers[i] || !S.animals[i]) return null;
  const keyNow = layoutName + '|' + view.scale + '|' + movers.map((m, j) => {
    const a = S.animals[j];
    return a ? [a.type, animalReady(a) ? 1 : 0, m.dir, m.x.toFixed(2), m.y.toFixed(2)].join(',') : '';
  }).join(';');
  if (productCache.key === keyNow) return productCache.values[i] || null;

  const pen = D.pen;
  const obstacles = [];
  const addFence = (x, y, flip) => {
    const im = IMG[flip ? 'assets/buildings/bld_fence_b.png' : 'assets/buildings/bld_fence.png'];
    if (!im) return;
    const c = tileCenter(x, y);
    obstacles.push({ s: anchoredWorld(im, c.x - im.width / 2, c.y + TH / 2 + 4 - im.height, 1), weight: 40 });
  };
  for (let x = pen.x0; x <= pen.x1; x++) { addFence(x, pen.y0 - .5, false); addFence(x, pen.y1 + .5, false); }
  for (let y = pen.y0; y <= pen.y1; y++) { addFence(pen.x0 - .5, y, true); addFence(pen.x1 + .5, y, true); }
  (D.scenery || []).forEach(d => {
    if (!/bld_coop|feed_trough/.test(d.sprite)) return;
    const im = IMG[d.sprite];
    if (im) { const c = tileCenter(d.x, d.y); obstacles.push({ s: placedSprite(im, c.x, c.y + TH / 2, d.scale || 1), weight: 18 }); }
  });
  const bodies = movers.map((m, j) => {
    const a = S.animals[j], im = a && IMG['assets/animals/' + a.type + '/' + m.dir + '.png'];
    if (!im) return null;
    const c = tileCenter(m.x - .5, m.y - .5);
    return placedSprite(im, c.x, c.y + TH / 2, animalScale(a.type));
  });

  const values = [];
  movers.forEach((m, j) => {
    const a = S.animals[j];
    if (!a) { values.push(null); return; }
    const prod = ANIMAL[a.type].product;
    const img = IMG['assets/items/item_' + prod + '.png'];
    const animal = IMG['assets/animals/' + a.type + '/' + m.dir + '.png'];
    if (!img || !animal) { values.push(null); return; }
    const ai = spriteFoot(animal, 0, 0, animal.width, animal.height);
    const ii = spriteFoot(img, 0, 0, img.width, img.height);
    const asc = animalScale(a.type), body = ai.w * asc;
    // 우유통처럼 세로로 긴 그림도 다른 생산물과 비슷한 크기로 그려요.
    const rawH = ii.foot + 1 - spriteTop(img);
    const size = Math.max(12, 19 / view.scale);
    const sc = Math.min(Math.max(11, 18 / view.scale) / ii.w, size / rawH);
    const target = ii.w * sc;
    const h = rawH * sc;
    const c = tileCenter(m.x - .5, m.y - .5);
    const ax = c.x + (ai.cx - animal.width / 2) * asc;
    const ay = c.y + TH / 2;

    const candidates = [];
    for (const dir of [j % 2 ? -1 : 1, j % 2 ? 1 : -1]) {
      for (const gap of [-4, -1, 2]) for (const dy of [-5, -2, 1, 4, 7]) {
        candidates.push({ wx: ax + dir * (body * .43 + target * .4 + gap), dy, front: false });
      }
    }
    for (const f of [-.55, -.3, 0, .3, .55]) for (const dy of [7, 10]) {
      candidates.push({ wx: ax + f * body, dy, front: true });
    }
    let best = null, bestScore = Infinity;
    candidates.forEach((cd, idx) => {
      const wx = cd.wx, gy = ay + cd.dy;
      if (Math.abs(wx - c.x) > 36 || Math.abs(cd.dy) > 14) return;
      const q = screenWorldToTile(wx, gy - TH / 2);
      const rect = { x: wx - target / 2, y: gy - h, w: target, h };
      let score = Math.abs(wx - ax) * .09 + Math.abs(cd.dy - 2) * .12 + (cd.front ? 1.2 : 0);
      if (cd.dy < 0) score += .8;
      for (const dx of [-target * .43, 0, target * .43]) {
        const e = screenWorldToTile(wx + dx, gy - TH / 2);
        const outside = Math.max(0, pen.x0 - .3 - e.x, e.x - (pen.x1 + .3), pen.y0 - .3 - e.y, e.y - (pen.y1 + .3));
        if (outside > 0) score += 18 + outside * 30;
      }
      bodies.forEach((ar, k) => {
        if (!ar) return;
        const arRect = animalWorldRect(k);
        if (arRect && overlapArea(rect, arRect)) score += spriteCover(rect, ar) * (k === j ? 9 : 16);
      });
      for (const ob of obstacles) score += spriteCover(rect, ob.s) * ob.weight;
      values.forEach(prev => {
        if (!prev) return;
        const ph = (prev.ii.foot + 1 - spriteTop(prev.img)) * prev.sc;
        const pr = { x: prev.wx - prev.target / 2 - 1, y: prev.gy - ph - 1, w: prev.target + 2, h: ph + 2 };
        score += overlapArea(rect, pr) / Math.max(1, rect.w * rect.h) * 35;
      });
      if (m.productSpot === idx) score -= 1.4;
      if (score < bestScore) {
        bestScore = score;
        best = { wx, gy, q, img, sc, ii, prod, target, idx };
      }
    });
    if (best) m.productSpot = best.idx;
    values.push(animalReady(a) ? best : null);
  });
  productCache = { key: keyNow, values };
  return values[i] || null;
}

function drawProduct(i, t) {
  const a = S.animals[i];
  if (!animalReady(a)) return;
  a.ready = true;
  const pr = productPlacement(i);
  if (!pr) return;
  const { img, sc, ii, wx, gy } = pr;
  const phase = t / 420 + i * 1.3;
  const hop = Math.max(0, Math.sin(phase * 1.5));
  const bounce = hop * hop * 1.5;
  ctx.save();
  ctx.globalAlpha = 1;
  drawGroundShadow(wx, gy, pr.target * 0.95, view.scale, 0.23);
  // 그림의 실제 가운데를 발밑 지점에 맞춰요
  const centeredX = wx - (ii.cx - img.width / 2) * sc;
  const drawn = drawAnchored(img, centeredX, gy - bounce, sc);
  const w = ii.w * sc * view.scale;
  const h = (ii.foot + 1) * sc * view.scale;
  let top = 0;
  if (drawn) {
    // 투명한 위쪽 여백은 누르는 범위에서 제외해요
    top = spriteTop(img);
  }
  const X = sx(wx) - w / 2;
  const bottom = sy(gy);
  const visibleH = Math.max(8, h - top * sc * view.scale);
  const Y = bottom - visibleH;
  const sparkle = (Math.sin(phase * 1.2) + 1) / 2;
  if (sparkle > 0.35) {
    const px = Math.round(X + w - 1), py = Math.round(Y - 1);
    const u = Math.max(1, Math.round(view.scale));
    ctx.fillStyle = '#fffbe0';
    ctx.fillRect(px, py - 2 * u, u, 5 * u);
    ctx.fillRect(px - 2 * u, py, 5 * u, u);
  }
  ctx.restore();
  const c = tileCenter(movers[i].x - 0.5, movers[i].y - 0.5);
  bubbles.push({ i, x: X, y: Y, w, h: visibleH, prod: pr.prod, groundX: sx(wx), groundY: sy(gy), animalX: sx(c.x), animalY: sy(c.y + TH / 2) });
}
const topCache = new WeakMap();
function spriteTop(img) {
  if (topCache.has(img)) return topCache.get(img);
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let top = 0;
  outer: for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    if (d[(y * c.width + x) * 4 + 3] > 24) { top = y; break outer; }
  }
  topCache.set(img, top);
  return top;
}

// 앞을 가리는 건물·나무만 투명하게 그려요.
// 이미 그려진 동물과 농부 위에는 반투명 나무를 덧씌우지 않아 원래 색을 유지해요.
const alphaCache = new WeakMap();
function imageAlpha(img) {
  if (alphaCache.has(img)) return alphaCache.get(img);
  const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;
  const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
  const data=g.getImageData(0,0,cv.width,cv.height).data;
  alphaCache.set(img,data);return data;
}
function fullSpriteRect(img,wx,wy,sc) {
  const info=spriteFoot(img,0,0,img.width,img.height),ds=view.scale*sc;
  return {img,x:Math.round(sx(wx)-img.width*ds/2),y:Math.round(sy(wy)-(info.foot+1)*ds),w:img.width*ds,h:img.height*ds};
}
function actualOcclusion(img,c,target,sprite) {
  const occ=fullSpriteRect(img,c.x,c.y+TH/2,1);
  const data=imageAlpha(img);
  const td=sprite?imageAlpha(sprite.img):null;
  let hits=0,total=0;
  for(let j=0;j<12;j++) for(let i=0;i<12;i++) {
    const px=target.x+target.w*(i+.5)/12;
    const py=target.y+target.h*(j+.5)/12;
    if(sprite) {
      const tx=Math.floor((px-sprite.x)/sprite.w*sprite.img.width);
      const ty=Math.floor((py-sprite.y)/sprite.h*sprite.img.height);
      if(tx<0||ty<0||tx>=sprite.img.width||ty>=sprite.img.height)continue;
      if(td[(ty*sprite.img.width+tx)*4+3]<100)continue;
    }
    total++;
    const ix=Math.floor((px-occ.x)/occ.w*img.width);
    const iy=Math.floor((py-occ.y)/occ.h*img.height);
    if(ix>=0&&iy>=0&&ix<img.width&&iy<img.height&&data[(iy*img.width+ix)*4+3]>100)hits++;
  }
  return total>0 && hits>=2 && hits/total>=.06;
}

function drawOccluder(o, img, c, alpha) {
  if (alpha >= 0.999) {
    ctx.globalAlpha = 1;
    drawAnchored(img, c.x, c.y + TH / 2, 1);
    return;
  }
  const info = spriteFoot(img, 0, 0, img.width, img.height);
  const ds = view.scale, dpr = view.dpr;
  const dx = Math.round(sx(c.x) - img.width * ds / 2);
  const dy = Math.round(sy(c.y + TH / 2) - (info.foot + 1) * ds);
  const left = Math.floor(dx * dpr), top = Math.floor(dy * dpr);
  const w = Math.ceil((dx + img.width * ds) * dpr) - left + 1;
  const h = Math.ceil((dy + img.height * ds) * dpr) - top + 1;
  occludeCanvas.width = w; occludeCanvas.height = h;
  const g = occludeCtx;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  g.setTransform(dpr, 0, 0, dpr, -left, -top);
  g.imageSmoothingEnabled = false;
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.drawImage(img, dx, dy, img.width * ds, img.height * ds);

  // 뒤쪽부터 그렸던 생물 영역을 오려내요.
  const mask = creatureMask;
  maskCanvas.width = w; maskCanvas.height = h;
  mask.setTransform(1, 0, 0, 1, 0, 0);
  mask.clearRect(0, 0, w, h);
  mask.setTransform(dpr, 0, 0, dpr, -left, -top);
  mask.imageSmoothingEnabled = false;
  let any = false;
  creatureDraws.forEach(cr => {
    if (cr.d >= o.d - 0.05) return;
    const im = cr.img, fr = cr.frame;
    const fw = fr ? fr.w : im.width, fh = fr ? fr.h : im.height;
    mask.drawImage(im, fr ? fr.x : 0, fr ? fr.y : 0, fw, fh, cr.dx, cr.dy, cr.w, cr.h);
    any = true;
  });
  if (any) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(maskCanvas, 0, 0);
    g.globalCompositeOperation = 'source-over';
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(occludeCanvas, left / dpr, top / dpr, w / dpr, h / dpr);
  ctx.restore();
}
const maskCanvas = document.createElement('canvas');
const creatureMask = maskCanvas.getContext('2d');

let selectedTile = null;
function render(t) {
  const s = view.scale;
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGround();
  drawPond();
  if (selectedTile) {
    const c = tileCenter(selectedTile.x, selectedTile.y);
    ctx.strokeStyle = '#fff6b0'; ctx.lineWidth = Math.max(2, s);
    ctx.beginPath();
    ctx.moveTo(sx(c.x - TW / 2), sy(c.y)); ctx.lineTo(sx(c.x), sy(c.y - TH / 2));
    ctx.lineTo(sx(c.x + TW / 2), sy(c.y)); ctx.lineTo(sx(c.x), sy(c.y + TH / 2));
    ctx.closePath(); ctx.stroke();
  }

  const objs = [];
  D.buildings.forEach(b => objs.push({ d: b.x + b.y + 0.5, kind: 'b', b }));
  (D.scenery || []).forEach(d => {
    const tree = /deco_tree/.test(d.sprite) ? treeAt(Math.round(d.x), Math.round(d.y)) : null;
    if (tree && isClearedTile(tree.x, tree.y) && !((S && S.stumps) || []).includes(tree.key)) return;
    if (tree && ((S && S.stumps) || []).includes(tree.key)) {
      objs.push({ d: d.x + d.y + 0.4, kind: 'd', item: { sprite: 'assets/wild/obj_stump.png', x: d.x, y: d.y } });
      return;
    }
    objs.push({ d: d.x + d.y + 0.4, kind: 'd', item: d });
  });
  for (let x = -8; x <= 24; x++) for (let y = -8; y <= 26; y++) {
    if (!isWildTile(x, y)) continue;
    if (plotIndex[key(x, y)] !== undefined) continue;
    if (wildRocks.some(rk => rk.x === x && rk.y === y && !isClearedTile(x, y))) continue;
    if (treeAt(x, y) && !isClearedTile(x, y)) continue;
    const h = hash2(x + 31, y + 5);
    if (h < 0.48) continue;
    let nearHome = false;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (homeSet.has(key(x + dx, y + dy))) nearHome = true;
    if (nearHome) continue;
    if (occupied.has(key(x, y))) continue;
    objs.push({ d: x + y + 0.15, kind: 'd', item: { sprite: 'assets/wild/obj_tall_grass.png', x, y } });
  }
  D.plots.forEach((pp, i) => {
    if (i < S.plotsOwned) return;
    objs.push({ d: pp[0] + pp[1] + 0.1, kind: 'd', item: { sprite: 'assets/wild/obj_tall_grass.png', x: pp[0] - 0.15, y: pp[1] - 0.1, scale: 0.42 } });
  });
  if (D.pond) {
    for (const [u, v, sc] of [[-0.72, -0.88, 0.40], [0.88, -0.65, 0.34], [0.95, 0.62, 0.32]]) {
      const { x, y } = pondPoint(D.pond, u, v);
      objs.push({ d: x + y + 0.1, kind: 'd', item: { sprite: 'assets/wild/obj_tall_grass.png', x, y, scale: sc } });
    }
  }
  wildRocks.forEach(rk => {
    if (isClearedTile(rk.x, rk.y)) return;
    const spr = rk.kind === 'boulder' ? 'assets/wild/obj_boulder.png' : rk.kind === 'pile' ? 'assets/wild/obj_rock_pile.png' : 'assets/wild/obj_rock.png';
    objs.push({ d: rk.x + rk.y + 0.3, kind: 'd', item: { sprite: spr, x: rk.x, y: rk.y } });
  });
  ((S && S.decor) || []).forEach((id, i) => {
    const spot = (D.decorSpots || [])[i];
    if (!spot) return;
    objs.push({ d: spot[0] + spot[1] + 0.4, kind: 'd', item: { sprite: 'assets/decor/deco_' + id + '.png', x: spot[0], y: spot[1] } });
  });
  if (!farmer.ready) resetFarmer();
  objs.push({ d: farmer.x + farmer.y, kind: 'farmer' });
  const pen = D.pen;
  for (let x = pen.x0; x <= pen.x1; x++) {
    objs.push({ d: x + (pen.y0 - 0.5), kind: 'f', x, y: pen.y0 - 0.5, flip: false });
    objs.push({ d: x + (pen.y1 + 0.5), kind: 'f', x, y: pen.y1 + 0.5, flip: false });
  }
  for (let y = pen.y0; y <= pen.y1; y++) {
    objs.push({ d: (pen.x0 - 0.5) + y, kind: 'f', x: pen.x0 - 0.5, y, flip: true });
    objs.push({ d: (pen.x1 + 0.5) + y, kind: 'f', x: pen.x1 + 0.5, y, flip: true });
  }
  D.plots.forEach((pp, i) => { const p = S.plots[i]; if (p.crop && i < S.plotsOwned) objs.push({ d: pp[0] + pp[1] + 0.5, kind: 'crop', p, x: pp[0], y: pp[1] }); });
  ensureMovers();
  movers.forEach((m, i) => objs.push({ d: m.x + m.y, kind: 'animal', m, i }));
  objs.sort((a, b) => a.d - b.d);
  const occTargets = [];
  objs.forEach(o => {
    if (o.kind === 'animal') {
      const a = S.animals[o.i];
      const c = tileCenter(o.m.x - 0.5, o.m.y - 0.5);
      const img = IMG['assets/animals/' + a.type + '/' + o.m.dir + '.png'];
      const rct = anchoredRect(img, c.x, c.y + TH / 2, animalScale(a.type));
      if (rct) occTargets.push({ d: o.d, r: rct, sprite: fullSpriteRect(img,c.x,c.y+TH/2,animalScale(a.type)) });
    } else if (o.kind === 'farmer') {
      const c = tileCenter(farmer.x, farmer.y);
      const img = IMG['assets/characters/farmer/' + farmer.dir + '.png'];
      const rct = anchoredRect(img, c.x, c.y + TH / 2, 0.86);
      if (rct) occTargets.push({ d: o.d, r: rct, sprite: fullSpriteRect(img,c.x,c.y+TH/2,.86) });
    } else if (o.kind === 'crop') {
      const c = tileCenter(o.x, o.y);
      const img = IMG['assets/crops/crop_' + o.p.crop + '_' + STAGES[plotStage(o.p)] + '.png'];
      if (img) {
        const ds = view.scale;
        const cr={x:Math.round(sx(c.x)-TW*ds/2),y:Math.round(sy(c.y)-(TH/2+TILE_TOP)*ds),w:img.width*ds,h:img.height*ds};
        occTargets.push({ d: o.d, r: cr, sprite:{...cr,img} });
      }
    }
  });
  movers.forEach((m, i) => {
    if (!animalReady(S.animals[i])) return;
    const pr = productPlacement(i);
    if (pr) {
      const w = pr.target * view.scale;
      const h = (pr.ii.foot + 1 - spriteTop(pr.img)) * pr.sc * view.scale;
      occTargets.push({ d: m.x + m.y + 0.1, r: { x: sx(pr.wx) - w / 2, y: sy(pr.gy) - h, w, h } });
    }
  });
  window.__fadeWhy = [];
  const fadeWant = new Map();
  objs.forEach((o, idx) => {
    const isTree = o.kind === 'd' && /tree/.test(o.item.sprite || '');
    if (o.kind !== 'b' && !isTree) return;
    const spr = o.kind === 'b' ? o.b.sprite : o.item.sprite;
    const pos = o.kind === 'b' ? o.b : o.item;
    const c = tileCenter(pos.x, pos.y);
    const img = IMG[spr];
    const rct = anchoredRect(img, c.x, c.y + TH / 2, 1);
    const hidden = occTargets.some(tg => {
      if (!(tg.d < o.d - 0.05) || !rectsOverlap(rct, tg.r)) return false;
      return img ? actualOcclusion(img, c, tg.r, tg.sprite) : false;
    });
    fadeWant.set(idx, hidden ? 0.45 : 1);
    window.__fadeWhy = window.__fadeWhy || [];
    if (true) window.__fadeWhy.push({ idx, kind: o.kind, spr: o.kind==='b'?o.b.id:o.item.sprite, d:o.d, hidden, r: rct, targets: occTargets.map(tg => ({ d: tg.d, r: tg.r, ov: rectsOverlap(rct, tg.r) })) });
    o._fadeId = idx;
    o._occ = true;
  });

  bubbles.length = 0;
  creatureDraws.clear();
  for (const o of objs) {
    if (o.kind === 'b') {
      const c = tileCenter(o.b.x, o.b.y);
      const img = IMG[o.b.sprite];
      if (img) {
        const info = spriteFoot(img, 0, 0, img.width, img.height);
        drawGroundShadow(c.x, c.y + TH / 2, info.w * 0.72, view.scale, 0.22);
        const id = 'b:' + o.b.id + ':' + o.b.x + ',' + o.b.y;
        const alpha = o._occ ? fadeToward(id, fadeWant.get(o._fadeId) || 1) : 1;
        drawOccluder(o, img, c, alpha);
      }
    } else if (o.kind === 'd') {
      const c = tileCenter(o.item.x, o.item.y);
      const img = IMG[o.item.sprite];
      if (img) {
        const info = spriteFoot(img, 0, 0, img.width, img.height);
        const sc = o.item.scale || 1;
        drawGroundShadow(c.x, c.y + TH / 2, info.w * 0.7 * sc, view.scale, sc < 1 ? 0.10 : 0.22);
        if (o._occ) {
          const id = 'd:' + o.item.sprite + ':' + o.item.x + ',' + o.item.y;
          const alpha = fadeToward(id, fadeWant.get(o._fadeId) || 1);
          drawOccluder(o, img, c, alpha);
        } else {
          ctx.globalAlpha = 1;
          drawAnchored(img, c.x, c.y + TH / 2, sc);
        }
      }
    } else if (o.kind === 'f') {
      const c = tileCenter(o.x, o.y);
      drawSprite(IMG[o.flip ? 'assets/buildings/bld_fence_b.png' : 'assets/buildings/bld_fence.png'], c.x, c.y + TH / 2 + 4);
    } else if (o.kind === 'crop') {
      const st = plotStage(o.p);
      const c = tileCenter(o.x, o.y);
      const img = IMG['assets/crops/crop_' + o.p.crop + '_' + STAGES[st] + '.png'];
      if (st === 3) {
        const tw = (Math.sin(t / 180 + o.x) + 1) / 2;
        ctx.fillStyle = 'rgba(255,250,190,' + (0.5 + tw * 0.5) + ')';
        const px = sx(c.x + 9), py = sy(c.y - 18);
        ctx.fillRect(Math.round(px), Math.round(py - 1.5 * s), Math.max(1, s), Math.max(3, 3 * s));
        ctx.fillRect(Math.round(px - s), Math.round(py - 0.5 * s), Math.max(3, 3 * s), Math.max(1, s));
      }
    } else if (o.kind === 'farmer') {
      const c = tileCenter(farmer.x, farmer.y);
      const gy = c.y + TH / 2;
      const walk = IMG['assets/characters/farmer_walk_' + farmer.dir + '.png'];
      let img, frame = null, sc = 0.86;
      if (farmer.moving && walk) {
        const fw = walk.height;
        const fr = Math.floor(farmer.ph) % Math.max(1, Math.round(walk.width / fw));
        img = walk; frame = { x: fr * fw, y: 0, w: fw, h: walk.height };
      } else {
        img = IMG['assets/characters/farmer/' + farmer.dir + '.png'];
      }
      if (img) {
        const info = spriteFoot(img, frame ? frame.x : 0, 0, frame ? frame.w : img.width, frame ? frame.h : img.height);
        drawGroundShadow(c.x, gy, info.w * sc, view.scale, 0.30);
        ctx.globalAlpha = 1;
        const fd = drawAnchored(img, c.x, gy, sc, frame);
        creatureDraws.set('farmer', { ...fd, img, frame, d: o.d });
      }
    } else if (o.kind === 'animal') {
      const a = S.animals[o.i]; const m = o.m;
      const c = tileCenter(m.x - 0.5, m.y - 0.5);
      const base = 'assets/animals/' + a.type;
      let img, frame = null;
      const walk = IMG[base + '_walk_' + m.dir + '.png'];
      const asc = animalScale(a.type);
      const gy = c.y + TH / 2;
      if (m.moving && walk) {
        img = walk;
        const fw = img.height;
        const fr = Math.floor(m.ph) % Math.max(1, Math.round(img.width / fw));
        frame = { x: fr * fw, y: 0, w: fw, h: img.height };
      } else {
        img = IMG[base + '/' + m.dir + '.png'];
      }
      if (img) {
        const info = spriteFoot(img, frame ? frame.x : 0, 0, frame ? frame.w : img.width, frame ? frame.h : img.height);
        drawGroundShadow(c.x, gy, info.w * asc, view.scale, 0.32);
        ctx.globalAlpha = 1;
        ctx.filter = 'none';
        const ad = drawAnchored(img, c.x, gy, asc, frame);
        creatureDraws.set('animal' + o.i, { ...ad, img, frame, d: o.d });
      }
      if (!animalReady(a) && !a.fedAt) {
        const fi = IMG['assets/ui/ui_feed.png'];
        if (fi && img) {
          const info = spriteFoot(img, frame ? frame.x : 0, 0, frame ? frame.w : img.width, frame ? frame.h : img.height);
          const top = frame ? 0 : spriteTop(img);
          const height = (info.foot + 1 - top) * animalScale(a.type);
          const fs = 11 / fi.width;
          const fit = spriteFoot(fi, 0, 0, fi.width, fi.height);
          const fx = c.x + (info.cx - img.width / 2) * animalScale(a.type);
          ctx.drawImage(fi, Math.round(sx(fx) - fi.width * s * fs / 2),
            Math.round(sy(gy - height - 1 - (fit.foot + 1) * fs)), fi.width * s * fs, fi.height * s * fs);
        }
      }
    }
  }
  // 생산물은 각 동물 바로 옆 땅에 놓고, 앞의 울타리에 가려지지 않게 해요
  movers.map((m, i) => i).sort((a, b) => (movers[a].x + movers[a].y) - (movers[b].x + movers[b].y)).forEach(i => drawProduct(i, t));
  if (S.plotsOwned < D.plots.length) {
    const next = D.plots[S.plotsOwned];
    const nextGroup = Math.floor((S.plotsOwned - D.START_PLOTS) / 3);
    const end = Math.min(D.plots.length, D.START_PLOTS + (nextGroup + 1) * 3);
    const locked = D.plots.slice(S.plotsOwned, end);
    let ax = 0, ay = 0;
    locked.forEach(pp => { ax += pp[0]; ay += pp[1]; });
    ax /= locked.length; ay /= locked.length;
    const c = tileCenter(locked.length > 1 ? ax : next[0], locked.length > 1 ? ay : next[1]);
    const lk = IMG['assets/ui/ui_lock.png'];
    const price = plotPrice();
    const label = String(price);
    const bw = 34, bh = 16;
    const X = Math.round(sx(c.x) - bw * s / 2);
    const Y = Math.round(sy(c.y) - bh * s / 2);
    ctx.fillStyle = '#fff6e3'; ctx.strokeStyle = '#5e3b1e'; ctx.lineWidth = Math.max(1, s);
    ctx.beginPath(); ctx.roundRect(X, Y, bw * s, bh * s, 4 * s); ctx.fill(); ctx.stroke();
    if (lk) ctx.drawImage(lk, X + Math.round(2 * s), Y + Math.round(2 * s), 12 * s, 12 * s);
    ctx.fillStyle = '#5e3b1e';
    ctx.font = Math.round(9 * s) + 'px Jua, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, X + Math.round(15 * s), Y + bh * s / 2 + s);
    ctx.textBaseline = 'alphabetic';
  }
  drawClearFx();
  floats = floats.filter(f => t - f.t0 < 1100);
  floats.forEach(f => {
    const k = (t - f.t0) / 1100;
    ctx.globalAlpha = 1 - k;
    ctx.font = Math.round(9 * s) + 'px Jua, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = Math.max(2, s); ctx.strokeStyle = '#5a3a1e';
    ctx.strokeText(f.text, sx(f.x), sy(f.y) - k * 22 * s);
    ctx.fillStyle = f.color || '#fff4b8';
    ctx.fillText(f.text, sx(f.x), sy(f.y) - k * 22 * s);
    ctx.globalAlpha = 1;
  });
}
function addFloat(x, y, text, color) { const c = tileCenter(x, y); floats.push({ x: c.x, y: c.y - 10, text, color, t0: performance.now() }); }

// ---------------------------------------------------------------- 누르기
let tool = 'seed';
let seedSel = 'carrot';

function screenToTile(px, py) {
  const wx = (px - view.ox) / view.scale, wy = (py - view.oy) / view.scale;
  const a = wx / (TW / 2), b = wy / (TH / 2);
  return { x: Math.round((a + b) / 2), y: Math.round((b - a) / 2) };
}

function onCanvasTap(ev) {
  Sound.ensure();
  const r = canvas.getBoundingClientRect();
  const px = ev.clientX - r.left, py = ev.clientY - r.top;
  const productHits=bubbles.filter(b=>px>=b.x-6&&px<=b.x+b.w+6&&py>=b.y-6&&py<=b.y+b.h+6);
  if(productHits.length){
    productHits.sort((a,b)=>Math.hypot(px-a.x-a.w/2,py-a.y-a.h/2)-Math.hypot(px-b.x-b.w/2,py-b.y-b.h/2));
    return collect(productHits[0].i);
  }
  // 가려진 동물·작물도 그림 위를 누르면 먼저 반응해요
  let screenAnimal = -1, screenAnimalD = 1e9;
  movers.forEach((m, i) => {
    const a = S.animals[i];
    const c = tileCenter(m.x - 0.5, m.y - 0.5);
    const img = IMG['assets/animals/' + a.type + '/' + m.dir + '.png'];
    const rct = anchoredRect(img, c.x, c.y + TH / 2, animalScale(a.type));
    if (rct && px >= rct.x - 4 && px <= rct.x + rct.w + 4 && py >= rct.y - 4 && py <= rct.y + rct.h + 4) {
      const d = m.x + m.y;
      if (d < screenAnimalD) { screenAnimalD = d; screenAnimal = i; }
    }
  });
  if (screenAnimal >= 0) {
    const m = movers[screenAnimal];
    if (m) sendFarmer(m.x - 0.5, m.y + 0.35);
    return tapAnimal(screenAnimal);
  }
  let screenPlot = -1;
  const groundTap = screenToTile(px, py);
  const exactPlot = plotIndex[key(groundTap.x, groundTap.y)];
  if (exactPlot !== undefined) screenPlot = exactPlot;
  else D.plots.forEach((pp, i) => {
    if (i >= S.plotsOwned && false) return;
    const c = tileCenter(pp[0], pp[1]);
    const p = S.plots[i];
    let hit = false;
    if (p && p.crop) {
      const img = IMG['assets/crops/crop_' + p.crop + '_' + STAGES[plotStage(p)] + '.png'];
      if (img) {
        const ds = view.scale;
        const x0 = sx(c.x) - img.width * ds / 2, y0 = sy(c.y) - img.height * ds / 2;
        if (px >= x0 && px <= x0 + img.width * ds && py >= y0 && py <= y0 + img.height * ds) hit = true;
      }
    }
    const dx = Math.abs(px - sx(c.x)) / (TW / 2 * view.scale);
    const dy = Math.abs(py - sy(c.y)) / (TH / 2 * view.scale);
    if (dx + dy <= 1.05) hit = true;
    if (hit && screenPlot < 0) screenPlot = i;
  });
  if (screenPlot >= 0) {
    const pp = D.plots[screenPlot];
    selectedTile = { x: pp[0], y: pp[1] };
    sendFarmer(pp[0] + 0.15, pp[1] + 1.05);
    if (screenPlot >= S.plotsOwned) { openClearPrompt(pp[0], pp[1]); return; }
    tapPlot(screenPlot); return;
  }
  const t = screenToTile(px, py);
  let best = -1, bd = 0.95;
  movers.forEach((m, i) => {
    const ax = m.x - 0.5, ay = m.y - 0.5;
    const d1 = Math.hypot(ax - t.x, ay - t.y);
    const d2 = Math.hypot(ax - t.x, ay - (t.y - 1)) + 0.2; // 그림이 위로 솟은 부분
    const dd = Math.min(d1, d2);
    if (dd < bd) { bd = dd; best = i; }
  });
  if (best >= 0) {
    const m = movers[best];
    if (m) sendFarmer(m.x - 0.5, m.y + 0.35);
    return tapAnimal(best);
  }
  const pi = plotIndex[key(t.x, t.y)];
  if (pi !== undefined) {
    selectedTile = { x: t.x, y: t.y };
    sendFarmer(t.x + 0.15, t.y + 1.05);
    if (pi >= S.plotsOwned) { openClearPrompt(t.x, t.y); return; }
    tapPlot(pi); return;
  }
  for (const dy of [0, 1, 2]) {
    const b = buildingAt[key(t.x, t.y - dy)];
    if (b) {
      if (b.id === 'market') return openModal('sell');
      if (b.id === 'order_board') return openModal('orders');
      if (b.id === 'barn') return openModal('shop', 'animals');
      Sound.play('tap'); return;
    }
  }
  if (openClearPrompt(t.x, t.y)) return;
  Sound.play('tap');
}

function tapPlot(pi) {
  const p = S.plots[pi];
  settle(p);
  if (p.crop && plotStage(p) === 3) return harvest(pi);
  if (tool === 'seed') {
    if (p.crop) { Sound.play('tap'); toast(CROP[p.crop].name + ' 자라는 중'); return; }
    if (!cropUnlocked(seedSel)) { Sound.play('nope'); toast('아직 열리지 않은 씨앗이에요'); return; }
    if (S.coins < CROP[seedSel].seed) { Sound.play('nope'); toast('동전이 모자라요. 바구니에서 팔아 볼까요?'); return; }
    S.coins -= CROP[seedSel].seed;
    p.crop = seedSel; p.prog = 0; p.watered = false; p.t = now();
    Sound.play('plant');
  } else if (tool === 'water') {
    if (!p.crop) { Sound.play('tap'); toast('먼저 씨앗을 심어요'); return; }
    if (!p.watered) {
      p.watered = true; Sound.play('water');
      const pp = D.plots[pi]; addFloat(pp[0], pp[1], '첨벙', '#bfe6ff');
    } else Sound.play('tap');
  } else if (tool === 'harvest') {
    Sound.play('tap'); if (p.crop) toast('아직 자라는 중이에요');
  } else {
    Sound.play('tap');
  }
  save(); refreshHud();
}
function harvest(pi) {
  const p = S.plots[pi];
  S.inv[p.crop] = (S.inv[p.crop] || 0) + 1;
  const pp = D.plots[pi]; addFloat(pp[0], pp[1], '+1 ' + CROP[p.crop].name, '#fff4b8');
  p.crop = null; p.prog = 0; p.watered = false;
  Sound.play('harvest'); save(); refreshHud();
}
function tapAnimal(i) {
  const a = S.animals[i];
  if (animalReady(a)) return collect(i);
  if (!a.fedAt) {
    a.fedAt = now(); Sound.play('feed');
    const m = movers[i]; addFloat(m.x - 0.5, m.y - 0.5, '냠냠', '#fff4b8');
  } else Sound.play('tap');
  save(); refreshHud();
}
function collect(i) {
  const a = S.animals[i];
  if (!animalReady(a)) return;
  const prod = ANIMAL[a.type].product;
  S.inv[prod] = (S.inv[prod] || 0) + 1;
  a.ready = false; a.fedAt = 0;
  const m = movers[i]; if (m) addFloat(m.x - 0.5, m.y - 1.2, '+1 ' + ANIMAL[a.type].pname, '#fff4b8');
  Sound.play('collect'); save(); refreshHud();
}

// ---------------------------------------------------------------- UI
let toastTimer = 0;
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}
function refreshHud() {
  if (!S) return;
  $('#coinNum').textContent = S.coins;
  $('#starNum').textContent = S.stars;
  $('#kidName').textContent = (D.kids.find(k => k.id === kid) || {}).name || '';
  const total = Object.values(S.inv).reduce((a, b) => a + b, 0);
  $('#basketNum').textContent = total;
  const ready = S.orders.filter(orderDone).length;
  $('#orderBadge').hidden = ready === 0; $('#orderBadge').textContent = ready;
  $$('.tool').forEach(b => b.classList.toggle('on', b.dataset.tool === tool));
  $$('.seed').forEach(b => {
    const c = CROP[b.dataset.crop];
    const locked = !cropUnlocked(c.id) || !D.artCrops.includes(c.id);
    b.classList.toggle('locked', locked);
    b.classList.toggle('on', tool === 'seed' && seedSel === c.id && !locked);
    b.querySelector('.seed-price').textContent = locked ? '별 ' + c.stars : c.seed;
  });
  $('#soundBtn').textContent = Sound.on ? '소리' : '조용';
  $('#soundBtn').classList.toggle('off', !Sound.on);
}
function buildSeedBar() {
  const bar = $('#seeds'); bar.innerHTML = '';
  const next = nextLockedIndex(D.crops, cropUnlocked);
  D.crops.forEach((c, i) => {
    const open = cropUnlocked(c.id);
    if (!open && i !== next) return;
    const b = document.createElement('button');
    b.className = 'seed' + (open ? '' : ' locked');
    b.dataset.crop = c.id; b.type = 'button';
    b.innerHTML = '<img alt="" src="assets/crops/crop_' + c.id + '_ripe.png">' +
      '<span class="seed-name">' + c.name + '</span><span class="seed-price"></span><img class="seed-lock" alt="" src="assets/ui/ui_lock.png">';
    b.addEventListener('click', () => {
      if (!cropUnlocked(c.id)) { Sound.play('nope'); toast('별 ' + c.stars + '개를 모으면 열려요'); return; }
      seedSel = c.id; tool = 'seed'; Sound.play('tap'); refreshHud();
    });
    bar.appendChild(b);
  });
}

let shopTab = 'crops';
function openModal(kind, tab) {
  Sound.play('tap');
  const m = $('#modal'); m.hidden = false; m.dataset.kind = kind;
  if (tab) shopTab = tab;
  renderModal();
}
function closeModal() { $('#modal').hidden = true; }
function renderModal() {
  const m = $('#modal'); if (m.hidden) return;
  const kind = m.dataset.kind;
  const body = $('#modalBody'); const title = $('#modalTitle');
  if (kind === 'shop') {
    title.textContent = '가게';
    const tabs = [['crops', '씨앗'], ['animals', '동물'], ['plots', '밭'], ['decor', '꾸미기']];
    let h = '<div class="tabs">' + tabs.map(([k, n]) => '<button type="button" class="tab ' + (shopTab === k ? 'on' : '') + '" data-tab="' + k + '">' + n + '</button>').join('') + '</div><div class="cards">';
    if (shopTab === 'crops') {
      const next = nextLockedIndex(D.crops, cropUnlocked);
      D.crops.forEach((c, i) => {
      const open = cropUnlocked(c.id);
      if (!open && i !== next) return;
      const locked = !open;
      h += '<div class="card ' + (locked ? 'locked silhouette' : '') + '"><img alt="" src="assets/crops/crop_' + c.id + '_ripe.png"><div class="card-name">' + c.name + '</div>' +
        '<div class="card-sub">' + (locked ? '별 ' + c.stars + '개' : '씨앗 ' + c.seed + ' · 팔면 ' + c.sell) + '</div>' +
        '<button type="button" class="card-btn" data-buy="crop" data-id="' + c.id + '" ' + (locked ? 'disabled' : '') + '>' + (locked ? '잠김' : '고르기') + '</button></div>';
    }); }
    if (shopTab === 'animals') {
      const next = nextLockedIndex(D.animals, animalUnlocked);
      D.animals.forEach((a, i) => {
      const open = animalUnlocked(a.id);
      if (!open && i !== next) return;
      const locked = !open;
      const cnt = S.animals.filter(x => x.type === a.id).length;
      const full = S.animals.length >= 6;
      h += '<div class="card ' + (locked ? 'locked silhouette' : '') + '"><img alt="" src="assets/animals/' + a.id + '/south.png"><div class="card-name">' + a.name + (cnt ? ' ×' + cnt : '') + '</div>' +
        '<div class="card-sub">' + (locked ? '별 ' + a.stars + '개' : a.pname + ' · 동전 ' + a.price) + '</div>' +
        '<button type="button" class="card-btn" data-buy="animal" data-id="' + a.id + '" ' + (locked || full ? 'disabled' : '') + '>' + (locked ? '잠김' : full ? '가득' : '사기') + '</button></div>';
    }); }
    if (shopTab === 'plots') {
      const full = S.plotsOwned >= D.MAX_PLOTS;
      const price = plotPrice();
      const next = D.plots[S.plotsOwned];
      h += '<div class="card wide plot-card"><img alt="" src="' + (!full && next ? 'assets/tiles/tile_wild_grass_1.png' : 'assets/tiles/tile_soil_dry.png') + '"><div class="card-name">밭 ' + S.plotsOwned + ' / ' + D.MAX_PLOTS + '칸</div>' +
        '<div class="card-sub">' + (full ? '밭을 다 넓혔어요!' : '풀숲을 개간하면 새 밭이 돼요 · 동전 ' + price) + '</div>' +
        '<button type="button" class="card-btn" data-buy="plot" ' + (full ? 'disabled' : '') + '>' + (full ? '끝' : '개간하고 밭 늘리기') + '</button></div>';
    }
    if (shopTab === 'decor') {
      const spots = (D.decorSpots || []).length;
      const placed = (S.decor || []).length;
      const next = nextLockedIndex(D.decor, decorUnlocked);
      D.decor.forEach((d, i) => {
        const open = decorUnlocked(d.id);
        if (!open && i !== next) return;
        const locked = !open;
        const cnt = (S.decor || []).filter(x => x === d.id).length;
        const full = placed >= spots;
        h += '<div class="card ' + (locked ? 'locked silhouette' : '') + '"><img alt="" src="assets/decor/deco_' + d.id + '.png"><div class="card-name">' + d.name + (cnt ? ' ×' + cnt : '') + '</div>' +
          '<div class="card-sub">' + (locked ? '별 ' + d.stars + '개' : '동전 ' + d.price) + '</div>' +
          '<button type="button" class="card-btn" data-buy="decor" data-id="' + d.id + '" ' + (locked || full ? 'disabled' : '') + '>' + (locked ? '잠김' : full ? '가득' : '놓기') + '</button></div>';
      });
    }
    h += '</div>';
    body.innerHTML = h;
  } else if (kind === 'sell') {
    title.textContent = '바구니 · 팔기';
    const ids = Object.keys(S.inv).filter(k => S.inv[k] > 0);
    let h = '<div class="cards">';
    if (!ids.length) h += '<div class="empty">바구니가 비었어요.<br>작물을 거두고<br>동물 생산물을 받아 보세요!</div>';
    ids.forEach(id => {
      const it = itemInfo(id);
      h += '<div class="card"><img alt="" src="' + it.img + '"><div class="card-name">' + it.name + ' ×' + S.inv[id] + '</div>' +
        '<div class="card-sub">하나 ' + it.sell + ' 동전</div>' +
        '<button type="button" class="card-btn" data-sell="' + id + '">팔기</button></div>';
    });
    h += '</div>';
    const sum = ids.reduce((a, id) => a + itemInfo(id).sell * S.inv[id], 0);
    h += '<div class="modal-foot"><button type="button" class="big-btn" id="sellAll" ' + (sum ? '' : 'disabled') + '>모두 팔기 · ' + sum + '</button></div>';
    body.innerHTML = h;
  } else if (kind === 'orders') {
    title.textContent = '주문서';
    let h = '<div class="orders">';
    S.orders.forEach((o, i) => {
      const done = orderDone(o);
      h += '<div class="order ' + (done ? 'done' : '') + '"><div class="order-needs">' +
        Object.entries(o.need).map(([k, q]) => { const it = itemInfo(k); const have = Math.min(q, S.inv[k] || 0);
          return '<div class="need ' + (have >= q ? 'ok' : '') + '"><img alt="" src="' + it.img + '"><span>' + it.name + '</span><b>' + have + '/' + q + '</b></div>'; }).join('') +
        '</div><div class="order-reward"><img alt="" src="assets/ui/ui_coin.png"><b>' + o.reward + '</b><img alt="" src="assets/ui/ui_star.png"><b>' + o.stars + '</b></div>' +
        '<button type="button" class="card-btn" data-order="' + i + '" ' + (done ? '' : 'disabled') + '>' + (done ? '주기' : '모으는 중') + '</button></div>';
    });
    h += '</div>';
    body.innerHTML = h;
  }
}
let lastStars = 0;
let seenUnlocks = { crops: [], animals: [], decor: [] };
const celebQueue = [];
let celebOpen = false;
function snapshotUnlocks() {
  seenUnlocks = {
    crops: D.crops.filter(c => cropUnlocked(c.id)).map(c => c.id),
    animals: D.animals.filter(a => animalUnlocked(a.id)).map(a => a.id),
    decor: D.decor.filter(d => decorUnlocked(d.id)).map(d => d.id),
  };
}
function showCelebration() {
  if (celebOpen || !celebQueue.length) return;
  const item = celebQueue.shift();
  celebOpen = true;
  const box = $('#celebrate');
  $('#celebrateTitle').textContent = item.title;
  $('#celebrateName').textContent = item.name;
  $('#celebrateImg').src = item.img;
  box.hidden = false;
  Sound.play('star');
}
function closeCelebration() {
  const box = $('#celebrate');
  if (box) box.hidden = true;
  celebOpen = false;
  if (celebQueue.length) setTimeout(showCelebration, 250);
}
function checkUnlocks() {
  const groups = [
    ['crops', D.crops, cropUnlocked, c => 'assets/crops/crop_' + c.id + '_ripe.png', '새 작물이 열렸어요!'],
    ['animals', D.animals, animalUnlocked, a => 'assets/animals/' + a.id + '/south.png', '새 친구가 왔어요!'],
    ['decor', D.decor, decorUnlocked, d => 'assets/decor/deco_' + d.id + '.png', '새 꾸미기가 열렸어요!'],
  ];
  groups.forEach(([key, list, fn, img, title]) => {
    list.forEach(item => {
      if (fn(item.id) && !seenUnlocks[key].includes(item.id)) {
        seenUnlocks[key].push(item.id);
        celebQueue.push({ title, name: item.name, img: img(item) });
      }
    });
  });
  lastStars = S.stars;
  buildSeedBar();
  refreshHud();
  if (celebQueue.length) setTimeout(showCelebration, 400);
}
function onModalClick(ev) {
  const t = ev.target.closest('button'); if (!t) return;
  if (t.dataset.tab) { shopTab = t.dataset.tab; Sound.play('tap'); renderModal(); return; }
  if (t.dataset.buy === 'crop') { if (!cropUnlocked(t.dataset.id)) return; seedSel = t.dataset.id; tool = 'seed'; Sound.play('tap'); closeModal(); refreshHud(); toast(CROP[seedSel].name + ' 씨앗을 골랐어요. 밭을 눌러 심어요'); return; }
  if (t.dataset.buy === 'animal') {
    const a = ANIMAL[t.dataset.id];
    if (!animalUnlocked(a.id)) return;
    if (S.animals.length >= 6) return;
    if (S.coins < a.price) { Sound.play('nope'); toast('동전이 모자라요'); return; }
    S.coins -= a.price; S.animals.push({ type: a.id, fedAt: 0, ready: false });
    Sound.play('buy'); save(); refreshHud(); renderModal(); return;
  }
  if (t.dataset.buy === 'plot') {
    const price = plotPrice();
    const nextPlot = D.plots[S.plotsOwned];
    if (!nextPlot) return;
    if (S.coins < price) { Sound.play('nope'); toast('동전이 모자라요'); return; }
    S.coins -= price; S.plotsOwned++; S.clearCount = (S.clearCount || 0) + 1;
    spawnClearFx(nextPlot[0], nextPlot[1], 'grass');
    Sound.play('buy'); save(); refreshHud(); renderModal(); return;
  }
  if (t.dataset.buy === 'decor') {
    const d = DECOR[t.dataset.id];
    if (!decorUnlocked(d.id)) return;
    if (S.decor.length >= D.decorSpots.length) { toast('꾸미기 자리가 꽉 찼어요'); return; }
    const spot = (D.decorSpots || [])[S.decor.length];
    if (spot && isWildTile(Math.round(spot[0]), Math.round(spot[1]))) { Sound.play('nope'); toast('먼저 그 땅을 개간해요'); return; }
    if (spot && !tileFree(spot[0], spot[1])) { Sound.play('nope'); toast('그 자리에는 이미 다른 것이 있어요'); return; }
    if (S.coins < d.price) { Sound.play('nope'); toast('동전이 모자라요'); return; }
    S.coins -= d.price; S.decor.push(d.id); Sound.play('buy'); save(); refreshHud(); renderModal(); return;
  }
  if (t.dataset.sell) {
    const id = t.dataset.sell;
    if (S.inv[id] > 0) { S.inv[id]--; S.coins += itemInfo(id).sell; Sound.play('coin'); }
    save(); refreshHud(); renderModal(); return;
  }
  if (t.id === 'sellAll') {
    let sum = 0; for (const id in S.inv) { sum += itemInfo(id).sell * S.inv[id]; S.inv[id] = 0; }
    if (sum) { S.coins += sum; Sound.play('coin'); }
    save(); refreshHud(); renderModal(); return;
  }
  if (t.dataset.order !== undefined) {
    const i = +t.dataset.order; const o = S.orders[i];
    if (!orderDone(o)) return;
    for (const [k, q] of Object.entries(o.need)) S.inv[k] -= q;
    S.coins += o.reward; S.stars += o.stars;
    S.orders[i] = makeOrder();
    Sound.play('star'); toast('주문 완료! 동전 ' + o.reward + '개와 별 ' + o.stars + '개');
    save(); refreshHud(); renderModal(); checkUnlocks(); return;
  }
}

function showStart() { $('#start').hidden = false; document.body.classList.add('choosing'); }
function chooseKid(k) {
  load(k);
  lastStars = S.stars;
  snapshotUnlocks();
  try { localStorage.setItem(SAVE_PREFIX + 'last', k); } catch (e) {}
  $('#start').hidden = true; document.body.classList.remove('choosing');
  buildSeedBar(); refreshHud(); fitView();
  Sound.play('tap');
}

let lastT = performance.now();
let hudTick = 0;
function loop(t) {
  const dt = Math.min(0.1, (t - lastT) / 1000); lastT = t;
  if (S) {
    updateMovers(dt);
    updateFarmer(dt);
    updateClearFx(dt);
    let changed = false;
    S.animals.forEach(a => { if (!a.ready && animalReady(a)) { a.ready = true; changed = true; } });
    if (changed) save();
    render(t);
    if (++hudTick % 30 === 0) refreshHud();
  }
  requestAnimationFrame(loop);
}


function bindCamera() {
  const pts = new Map();
  let drag = null;
  let pinch = null;
  let moved = false;
  canvas.addEventListener('pointerdown', ev => {
    try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
    pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pts.size === 1) {
      drag = { x: ev.clientX, y: ev.clientY, panX: cam.panX, panY: cam.panY, id: ev.pointerId };
      moved = false;
    } else if (pts.size === 2) {
      const arr = [...pts.values()];
      pinch = { dist: Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y), zoom: cam.zoom };
      moved = true;
      drag = null;
    }
  });
  canvas.addEventListener('pointermove', ev => {
    if (!pts.has(ev.pointerId)) return;
    pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pts.size >= 2 && pinch) {
      const arr = [...pts.values()];
      const dist = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
      const ratio = dist / Math.max(1, pinch.dist);
      const r = canvas.getBoundingClientRect();
      const mx = (arr[0].x + arr[1].x) / 2 - r.left;
      const my = (arr[0].y + arr[1].y) / 2 - r.top;
      if (ratio > 1.18) { setZoomStep(1, mx, my); pinch.dist = dist; }
      else if (ratio < 0.84) { setZoomStep(-1, mx, my); pinch.dist = dist; }
      moved = true;
      return;
    }
    if (!drag || drag.id !== ev.pointerId) return;
    const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (Math.hypot(dx, dy) > 10) moved = true;
    if (moved) {
      cam.panX = drag.panX + dx;
      cam.panY = drag.panY + dy;
      applyCamera();
    }
  });
  function endPointer(ev) {
    const wasDrag = moved;
    pts.delete(ev.pointerId);
    if (pts.size < 2) pinch = null;
    if (pts.size === 0) {
      if (!wasDrag) onCanvasTap(ev);
      drag = null;
      moved = false;
    } else {
      const rest = [...pts.entries()][0];
      drag = { x: rest[1].x, y: rest[1].y, panX: cam.panX, panY: cam.panY, id: rest[0] };
      moved = true;
    }
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', ev => { pts.delete(ev.pointerId); drag = null; pinch = null; moved = false; });
  canvas.addEventListener('wheel', ev => {
    ev.preventDefault();
    const r = canvas.getBoundingClientRect();
    setZoomStep(ev.deltaY < 0 ? 1 : -1, ev.clientX - r.left, ev.clientY - r.top);
  }, { passive: false });
}

async function init() {
  await loadAssets();
  fitView();
  window.addEventListener('resize', () => { fitView(); });
  if (window.ResizeObserver) new ResizeObserver(() => fitView()).observe($('#stage'));
  canvas.style.touchAction = 'none';
  bindCamera();
  const resetBtn = $('#camReset');
  if (resetBtn) resetBtn.addEventListener('click', () => { Sound.play('tap'); resetCamera(); });
  $$('.tool').forEach(b => b.addEventListener('click', () => {
    tool = b.dataset.tool; Sound.play('tap');
    if (tool === 'harvest') toast('다 자란 작물을 누르면 바구니에 담겨요');
    refreshHud();
  }));
  $('#shopBtn').addEventListener('click', () => openModal('shop'));
  $('#sellBtn').addEventListener('click', () => openModal('sell'));
  $('#orderBtn').addEventListener('click', () => openModal('orders'));
  $('#modalClose').addEventListener('click', () => { Sound.play('tap'); closeModal(); });
  $('#celebrateOk').addEventListener('click', () => { Sound.play('tap'); closeCelebration(); });
  $('#clearAskGo').addEventListener('click', () => doClear());
  $('#clearAskNo').addEventListener('click', () => { Sound.play('tap'); closeClearPrompt(); });
  $('#modal').addEventListener('click', ev => { if (ev.target.id === 'modal') closeModal(); });
  $('#modalBody').addEventListener('click', onModalClick);
  $('#soundBtn').addEventListener('click', () => { Sound.on = !Sound.on; if (S) { S.sound = Sound.on; save(); } Sound.play('tap'); refreshHud(); });
  $('#kidBtn').addEventListener('click', () => { save(); showStart(); });
  $$('.kid-btn').forEach(b => b.addEventListener('click', () => chooseKid(b.dataset.kid)));
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else if (S) catchUp(); });
  window.addEventListener('pagehide', save);
  setInterval(save, 5000);

  let last = null; try { last = localStorage.getItem(SAVE_PREFIX + 'last'); } catch (e) {}
  if (last && D.kids.some(k => k.id === last)) chooseKid(last); else showStart();
  requestAnimationFrame(loop);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

  window.__farm = {
    state: () => JSON.parse(JSON.stringify(S)),
    setTimeScale: v => { timeScale = v; },
    plotScreen: i => { const p = D.plots[i]; const c = tileCenter(p[0], p[1]); const r = canvas.getBoundingClientRect(); return { x: r.left + sx(c.x), y: r.top + sy(c.y) }; },
    buildingScreen: id => { const b = D.buildings.find(b => b.id === id); const c = tileCenter(b.x, b.y); const r = canvas.getBoundingClientRect(); return { x: r.left + sx(c.x), y: r.top + sy(c.y) }; },
    animalScreen: i => { const m = movers[i]; const c = tileCenter(m.x - 0.5, m.y - 0.5); const r = canvas.getBoundingClientRect(); return { x: r.left + sx(c.x), y: r.top + sy(c.y) }; },
    bubbleScreen: i => { const b = bubbles.find(b => b.i === i); if (!b) return null; const r = canvas.getBoundingClientRect(); return { x: r.left + b.x + b.w / 2, y: r.top + b.y + b.h / 2 }; },
    view: () => ({ ...view, zoom: cam.zoom, panX: cam.panX, panY: cam.panY }),
    resetCamera: () => resetCamera(),
    tileScreen: (x, y) => { const c = tileCenter(x, y); const r = canvas.getBoundingClientRect(); return { x: r.left + sx(c.x), y: r.top + sy(c.y) }; },
    wildSample: () => { for (let x = -6; x <= 20; x++) for (let y = -6; y <= 22; y++) if (isWildTile(x, y) && clearKindAt(x, y) === 'grass') return { x, y }; return null; },
    occupancy: () => Array.from(occupied.entries()),
    fades: () => Array.from(fadeAlpha.entries()),
    products: () => bubbles.map(b => ({ ...b })),
    prepareProducts: () => {
      const types=['chicken','duck','sheep','pig','cow','chicken'];
      S.animals=types.map(type=>({type,fedAt:now(),ready:true}));
      movers.length=0;ensureMovers();save();refreshHud();
    },
    isWild: (x,y) => isWildTile(x,y),
    layout: () => ({ name: layoutName, plots: D.plots.map(p => p.slice()), pond: { ...D.pond }, start: D.START_PLOTS }),
    farmVisibility: () => {
      const b = layoutBounds(), st = $('#stage');
      const l = sx(b.left), r = sx(b.right), t = sy(b.top), bt = sy(b.bottom);
      const w = Math.max(0, Math.min(r, st.clientWidth) - Math.max(l, 0));
      const h = Math.max(0, Math.min(bt, st.clientHeight) - Math.max(t, 0));
      return (w * h) / (Math.min(r - l, st.clientWidth) * Math.min(bt - t, st.clientHeight));
    },
    fadeWhy: () => window.__fadeWhy || [],
    stage: i => plotStage(S.plots[i]),
    addCoins: n => { S.coins += n; refreshHud(); save(); },
    addInv: (id, n) => { S.inv[id] = (S.inv[id] || 0) + n; refreshHud(); },
    addStars: n => { S.stars += n; refreshHud(); save(); checkUnlocks(); },
    reset: () => { D.kids.forEach(k => localStorage.removeItem(SAVE_PREFIX + k.id)); localStorage.removeItem(SAVE_PREFIX + 'last'); },
  };
}
init();
})();
