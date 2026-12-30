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
  // 나중에 들어오는 그림(동작, 우편함, 손님, 땅 꾸미기)은 있으면 불러오고 없으면 넘어가요
  const optional = [];
  ['water', 'plant', 'harvest', 'chop', 'mine', 'sickle', 'feed', 'jump', 'wave', 'build'].forEach(a => ['south', 'north', 'east', 'west'].forEach(d => optional.push('assets/characters/farmer_' + a + '_' + d + '.png')));
  ['b11_mailbox_closed', 'b11_mailbox_new_mail', 'b11_letter_closed', 'b11_letter_open', 'crate_empty', 'crate_full', 'pickup_table'].forEach(n => optional.push('assets/mail/' + n + '.png'));
  ['grandma', 'grandpa', 'baker', 'girl', 'boy'].forEach(c => {
    ['portrait', 'happy', 'happy_s'].forEach(k => optional.push('assets/customers/customer_' + c + '_' + k + '.png'));
    ['south', 'north', 'east', 'west'].forEach(d => { optional.push('assets/customers/customer_' + c + '_walk_' + d + '.png'); optional.push('assets/customers/customer_' + c + '/' + d + '.png'); });
  });
  ['tile_dirt', 'tile_stone', 'tile_sand', 'tile_flower_meadow', 'tile_shallow_water'].forEach(n => optional.push('assets/tiles/' + n + '.png'));
  ['stone_path', 'dirt_path', 'sand', 'shallow_water'].forEach(n => { for (let i = 1; i <= 16; i++) optional.push('assets/tiles/transitions_grass_' + n + '/transition_' + String(i).padStart(2, '0') + '.png'); });
  let have = null;
  try { have = new Set(await fetch('assets/optional.json').then(r => r.ok ? r.json() : [])); } catch (e) { have = new Set(); }
  optional.filter(src => have.has(src)).forEach(src => jobs.push(new Promise(res => {
    const im = new Image();
    im.onload = () => { IMG[src] = im; if (src.startsWith('assets/tiles/')) IMG[src.split('/').pop().replace('.png', '')] = im; res(); };
    im.onerror = () => res();
    im.src = src;
  })));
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
    wood: 0, penGrow: { landscape: 0, portrait: 0 }, math: 'easy', music: false,
    mail: { letters: [], accepted: [], nextAt: 0, seq: 1 },
    economyV2: true, hearts: 0,
  };
}
function load(k) {
  kid = k;
  try { const raw = localStorage.getItem(SAVE_PREFIX + k); S = raw ? JSON.parse(raw) : freshState(); }
  catch (e) { S = freshState(); }
  const f = freshState();
  if (!S.penGrow || typeof S.penGrow !== 'object') S.penGrow = { landscape: 0, portrait: 0 };
  ['landscape', 'portrait'].forEach(k => { S.penGrow[k] = Math.max(0, Math.min(D.PEN_MAX_STEPS, S.penGrow[k] | 0)); });
  if (!S.mail || typeof S.mail !== 'object') S.mail = { letters: [], accepted: [], nextAt: 0, seq: 1 };
  S.mail.letters = S.mail.letters || []; S.mail.accepted = S.mail.accepted || [];
  if (!['easy', 'normal', 'hard'].includes(S.math)) S.math = 'easy';
  if (!S.economyV2) {
    [...S.mail.letters, ...S.mail.accepted].forEach(L => {
      if (!L || !L.need) return;
      L.prices = L.prices || {};
      Object.keys(L.need).forEach(id => {
        if (MAIL_PRICE_BASE[id]) L.prices[id] = todayPrice(id, L.customer);
      });
      const ids = Object.keys(L.need).filter(id => MAIL_PRICE_BASE[id]);
      const limit = S.math === 'easy' || !S.math ? 10 : S.math === 'normal' ? 20 : 100;
      let guard = 0;
      while (ids.reduce((a, id) => a + L.need[id] * L.prices[id], 0) > limit && guard++ < 100) {
        const reducible = ids.filter(id => L.need[id] > 1);
        if (!reducible.length) break;
        reducible.sort((a, b) => L.prices[b] - L.prices[a]);
        L.need[reducible[0]]--;
      }
    });
    (S.orders || []).forEach(o => {
      if (o && o.need) o.reward = Object.entries(o.need).reduce((a, [id, q]) => a + q * (MAIL_PRICE_BASE[id] || 1), 0);
    });
    S.economyV2 = true;
  }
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
  migrateMoney(S);
  S.farmName = cleanFarmName(S.farmName) || defaultFarmName(k);
  S.currencyUnit = 1000;
  catchUp();
}
function save() {
  if (!kid || !S) return;
  S.lastSeen = now();
  try { localStorage.setItem(SAVE_PREFIX + kid, JSON.stringify(S)); } catch (e) {}
}

// ---------------------------------------------------------------- 성장 계산
// 작물은 단계마다 물을 받아야 다음 단계로 넘어가요. 물을 안 주면 천천히 자라다가 다음 단계 앞에서 기다려요.
const STAGE_BOUNDS = [D.STAGE_AT[0], D.STAGE_AT[1], 1];
function stageOfProg(g) {
  if (g >= 1) return 3;
  if (g >= D.STAGE_AT[1]) return 2;
  if (g >= D.STAGE_AT[0]) return 1;
  return 0;
}
// p의 진행을 t까지 계산해요. apply=true면 결과를 저장해요.
function simulatePlot(p, t, apply) {
  if (!p.crop) return { prog: 0, watered: false, stage: 0 };
  const c = CROP[p.crop];
  let prog = p.prog || 0;
  let watered = !!p.watered;
  let remain = Math.max(0, (t - (p.t || t)) / 1000) * timeScale;
  let guard = 0;
  while (remain > 1e-6 && prog < 1 - 1e-9 && guard++ < 8) {
    const st = stageOfProg(prog);
    const next = STAGE_BOUNDS[st];
    const speed = (watered ? 1 : D.DRY_FACTOR) / c.grow;
    const need = (next - prog) / speed;
    if (remain >= need - 1e-9) {
      prog = next;
      remain -= need;
      if (prog < 1 - 1e-9) {
        if (watered) watered = false; // 다음 단계는 물을 다시 줘야 해요
        else break;                  // 물이 없으면 단계 끝에서 기다려요
      }
    } else {
      prog += remain * speed;
      remain = 0;
    }
  }
  prog = Math.min(1, prog);
  if (apply) { p.prog = prog; p.watered = watered; p.t = t; }
  return { prog, watered, stage: stageOfProg(prog) };
}
function plotProgress(p, t = now()) { return simulatePlot(p, t, false).prog; }
function plotStage(p) { return stageOfProg(plotProgress(p)); }
function plotThirsty(p) {
  if (!p.crop) return false;
  const r = simulatePlot(p, now(), false);
  return !r.watered && r.prog < 1;
}
function settle(p) { if (p.crop) simulatePlot(p, now(), true); }
function animalReady(a, t = now()) {
  if (a.ready) return true;
  if (!a.fedAt) return false;
  return (t - a.fedAt) / 1000 * timeScale >= ANIMAL[a.type].time;
}
function catchUp() {
  const t = now();
  S.plots.forEach(p => { if (p.crop) simulatePlot(p, t, true); });
  S.animals.forEach(a => { if (animalReady(a, t)) a.ready = true; });
  if (typeof mailCatchUp === 'function') mailCatchUp(t);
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
  if (CROP[id]) return { name: CROP[id].name, sell: CROP[id].sell, img: 'assets/items/item_' + id + '.png' };
  const a = D.animals.find(x => x.product === id);
  return { name: a.pname, sell: a.sell, img: 'assets/items/item_' + id + '.png' };
}

// ---------------------------------------------------------------- 지도 도우미
const key = (x, y) => x + ',' + y;
let basePlotCount = 0;
function plotOwned(i) { return i >= basePlotCount || i < S.plotsOwned; }
function plotPrice() { return (S.plotsOwned - D.START_PLOTS + 1) * 3; }
let plotIndex = {};
let pathSet = new Set();
let buildingAt = {};
let waterSet = new Set();
let flowerSet = new Set();
let layoutName = '';
function penLevel() { return (S && S.penGrow && S.penGrow[layoutName]) ? S.penGrow[layoutName] : 0; }
function grownPen(base, level) {
  const pen = { ...base };
  const steps = (D[layoutName] && D[layoutName].penSteps) || [];
  for (let i = 0; i < level && i < steps.length; i++) {
    if (steps[i] === 'east') pen.x1++;
    else if (steps[i] === 'west') pen.x0--;
    else if (steps[i] === 'south') pen.y1++;
    else if (steps[i] === 'north') pen.y0--;
  }
  return pen;
}
function animalCap() { return D.PEN_BASE_CAP + penLevel() * 2; }
function gateTile() {
  const g = D.gate || { side: 'west', at: 8 };
  if (g.side === 'west') return [D.pen.x0 - 1, g.at];
  if (g.side === 'east') return [D.pen.x1 + 1, g.at];
  if (g.side === 'north') return [g.at, D.pen.y0 - 1];
  return [g.at, D.pen.y1 + 1];
}
function applyLayout(name) {
  const L = D[name];
  const previousLayout = layoutName;
  layoutName = name;
  D.plots = L.plots.map(q => q.slice());
  basePlotCount = L.plots.length;
  D.basePen = { ...L.pen };
  D.pen = grownPen(L.pen, penLevel());
  D.gate = L.gate;
  D.penSteps = L.penSteps || [];
  D.mailbox = L.mailbox;
  D.pickup = L.pickup;
  D.entrance = L.entrance;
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
  if (typeof applySavedPlaces === 'function') applySavedPlaces();
  rebuildWild();
  if (typeof rebuildPlots === 'function') rebuildPlots();
  if (typeof migrateCustomerArea === 'function') migrateCustomerArea();
  if (typeof migrateCleanLayout === 'function' && window.__layoutCanvasReady) migrateCleanLayout();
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
    if (img && typeof lyRect === 'function') {
      // 투명한 여백은 빼고 실제 그림 크기로 카메라를 맞춰요.
      const base = D[layoutName] && D[layoutName].buildings.find(q => q.id === b.id);
      const bx = base ? b._base ? b._base[0] : base.x : b.x;
      const by = base ? b._base ? b._base[1] : base.y : b.y;
      void bx; void by;
      const r = lyRect(b.sprite, b.x, b.y);
      left = Math.min(left, r.x0); right = Math.max(right, r.x1);
      top = Math.min(top, r.y0); bottom = Math.max(bottom, r.y1);
    } else {
      const w = img ? img.width : 64, h = img ? img.height : 64;
      add(b.x, b.y, w, h, h);
    }
  });
  if (D.pen) {
    add(D.pen.x0 - 0.5, D.pen.y0 - 0.5, 32, 32, 28);
    add(D.pen.x1 + 0.5, D.pen.y1 + 0.5, 32, 32, 28);
  }
  if (typeof layoutName !== 'undefined' && layoutName && D[layoutName]) {
    const L = D[layoutName];
    [[L.mailbox, MAIL_ART.mailboxNew], [L.pickup, 'assets/mail/pickup_table.png']].forEach(([t, sp]) => {
      if (!t) return;
      const r = lyRect(sp, t[0], t[1]);
      if (r) {
        left = Math.min(left, r.x0); right = Math.max(right, r.x1);
        top = Math.min(top, r.y0); bottom = Math.max(bottom, r.y1);
      }
    });
    (L.customerPath || []).forEach(t => {
      const c = tileCenter(t[0], t[1]);
      left = Math.min(left, c.x - 18); right = Math.max(right, c.x + 18);
      top = Math.min(top, c.y - 40); bottom = Math.max(bottom, c.y + 9);
    });
    if (L.pond) {
      const c = tileCenter(L.pond.x, L.pond.y);
      left = Math.min(left, c.x - L.pond.rx * 1.1); right = Math.max(right, c.x + L.pond.rx * 1.1);
      top = Math.min(top, c.y - L.pond.ry * 1.1); bottom = Math.max(bottom, c.y + L.pond.ry * 1.1);
    }
    (L.decor || []).forEach(d => {
      if (!/scarecrow/.test(d.sprite)) return;
      add(d.x, d.y, 44, 52, 52);
    });
  }
  // 바깥 꾸미기는 여백에 두고, 놀이 대상이 크게 보이게 범위를 잡아요
  return { left: left - 1, right: right + 1, top: top - 2, bottom: bottom + 2 };
}
function placeMapControls() {
  const box = $('#mapControls'), dock = $('.dock'), top = $('.topbar'), pal = $('#palette');
  if (!box || !dock || !top || !pal) return;
  const portrait = window.matchMedia('(orientation: portrait)').matches;
  if (portrait) {
    if (box.parentElement !== dock) dock.prepend(box);
  } else {
    const spacer = $('.topbar .spacer');
    if (box.parentElement !== top) top.insertBefore(box, spacer);
  }
}
function restorePaletteControls() {
  const box = $('#modeBar');
  ['undoBtn', 'paintDone'].forEach(id => {
    const el = document.getElementById(id);
    if (box && el && el.parentElement !== box) box.appendChild(el);
  });
  const reset = $('#camReset'), controls = $('#mapControls');
  if (reset && controls && reset.parentElement !== controls) controls.prepend(reset);
}
function syncPaletteControls() {
  restorePaletteControls();
  if (!paintMode) return;
  const pal = $('#palette');
  if (!pal) return;
  pal.appendChild($('#undoBtn'));
  pal.appendChild($('#paintDone'));
  if (window.matchMedia('(orientation: portrait)').matches) pal.appendChild($('#camReset'));
}

function chooseLayout(cw, ch) {
  if (renameIsOpen() && renameLayout && Math.abs(window.innerWidth - renameWidth) <= 120) return;
  const want = ch > cw * 1.05 ? 'portrait' : 'landscape';
  if (want !== layoutName) applyLayout(want);
}
function fitView() {
  const stage = $('#stage');
  const cw = stage.clientWidth, ch = stage.clientHeight;
  if (!cw || !ch) return;
  placeMapControls();
  if (typeof paintMode !== 'undefined') syncPaletteControls();
  const dpr = window.devicePixelRatio || 1;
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
  // 픽셀 그림이 흐려지지 않게 기기 픽셀의 정수 배율만 써요.
  // 1배도 들어가지 않는 아주 작은 화면에서만 화면 크기에 맞춰 줄여요.
  let s = k >= 1 ? k / dpr : fit;
  view.fit = fit;
  view.dpr = dpr;
  cam.baseScale = s;
  const cx = (b.left + b.right) / 2, cy = (b.top + b.bottom) / 2;
  cam.baseOx = Math.round((cw / 2 - cx * s) * dpr) / dpr;
  cam.baseOy = Math.round((ch / 2 - cy * s) * dpr) / dpr;
  applyCamera();
  if (typeof migrateCleanLayout === 'function' && S && layoutName) {
    window.__layoutCanvasReady = true;
    migrateCleanLayout();
  }
}
function snapScale(raw) {
  const dpr = view.dpr || 1;
  if (cam.baseScale * dpr < 1 && raw <= cam.baseScale * 1.001) return raw;
  return Math.max(1, Math.round(raw * dpr)) / dpr;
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
      const d = view.dpr || 1;
      const snap = v => Math.round(v * d) / d;
      const low = Math.ceil(minO * d) / d, high = Math.floor(maxO * d) / d;
      if (low <= high) o = Math.max(low, Math.min(high, snap(o)));
      o = snap(o);
      return { pan: o - base, o };
    };
    const ax = axis(cam.panX, cam.baseOx, b.left, b.right, stage.clientWidth);
    const ay = axis(cam.panY, cam.baseOy, b.top, b.bottom, stage.clientHeight);
    cam.panX = ax.pan; cam.panY = ay.pan;
    view.ox = ax.o; view.oy = ay.o;
  } else {
    const d = view.dpr || 1;
    view.ox = Math.round((cam.baseOx + cam.panX) * d) / d;
    view.oy = Math.round((cam.baseOy + cam.panY) * d) / d;
  }
}
function resetCamera() {
  cam.zoom = 1; cam.panX = 0; cam.panY = 0;
  applyCamera();
}
function setZoomStep(dir, px, py) {
  let i = 0, best = 1e9;
  ZOOM_STEPS.forEach((z, idx) => { const d = Math.abs(z - cam.zoom); if (d < best) { best = d; i = idx; } });
  let ni = Math.max(0, Math.min(ZOOM_STEPS.length - 1, i + dir));
  const current = snapScale(cam.baseScale * cam.zoom);
  while (ni > 0 && ni < ZOOM_STEPS.length - 1 &&
         Math.abs(snapScale(cam.baseScale * ZOOM_STEPS[ni]) - current) < 1e-6) ni += dir;
  if (Math.abs(snapScale(cam.baseScale * ZOOM_STEPS[ni]) - current) < 1e-6) return;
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
  // 우편함과 수령대까지 농부가 풀밭을 따라 걸어갈 수 있게 이어 줘요.
  if (S && layoutName && D.mailbox && D.farmerHome) {
    const blocked = new Set();
    const block = tiles => tiles.forEach(t => blocked.add(key(Math.round(t[0]), Math.round(t[1]))));
    (D.buildings || []).forEach(b => block(footprintTiles(b.x, b.y, ...buildingFoot(b))));
    block(D.water || []);
    (D.scenery || []).forEach(d => {
      const k = key(Math.round(d.x), Math.round(d.y));
      if (/deco_tree/.test(d.sprite) && isClearedTile(Math.round(d.x), Math.round(d.y)) && !(S.stumps || []).includes(k)) return;
      blocked.add(k);
    });
    ((S.decor || [])).forEach((id, i) => { if (D.decorSpots[i]) block([D.decorSpots[i]]); });
    if (S.paint && S.paint[layoutName]) Object.entries(S.paint[layoutName].ground || {}).forEach(([k, v]) => { if (v === 'water') blocked.add(k); });
    const mb = mailboxTile(), pk = pickupTile();
    block([mb, pk]);
    if (D.pen) {
      const gate = gateTile();
      for (let x = D.pen.x0 - 1; x <= D.pen.x1 + 1; x++) for (let y = D.pen.y0 - 1; y <= D.pen.y1 + 1; y++) {
        if (x === gate[0] && y === gate[1]) continue;
        blocked.add(key(x, y));
      }
    }
    (D.plots || []).forEach((t, i) => { if (!plotOwned(i)) block([t]); });
    for (const t of [mb, pk]) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      if (!blocked.has(key(t[0] + dx, t[1] + dy))) add(t[0] + dx, t[1] + dy);
    }
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const target of [mb, pk]) {
      const goals = new Set(dirs.map(([dx, dy]) => key(target[0] + dx, target[1] + dy)));
      // 기존 풀밭을 먼저 쓰고, 필요한 곳만 새로 열어요.
      const start = [Math.round(D.farmerHome.x), Math.round(D.farmerHome.y)];
      const dist = new Map([[key(...start), 0]]);
      const prev = new Map();
      const queue = [{ x: start[0], y: start[1], c: 0 }];
      let found = null, guard = 0;
      while (queue.length && guard++ < 5000) {
        let bi = 0;
        for (let i = 1; i < queue.length; i++) if (queue[i].c < queue[bi].c) bi = i;
        const cur = queue.splice(bi, 1)[0], ck = key(cur.x, cur.y);
        if (cur.c !== dist.get(ck)) continue;
        if (goals.has(ck) && !blocked.has(ck)) { found = ck; break; }
        for (const [dx, dy] of dirs) {
          const nx = cur.x + dx, ny = cur.y + dy, nk = key(nx, ny);
          if (nx < -8 || nx > 26 || ny < -8 || ny > 28 || blocked.has(nk)) continue;
          const cost = cur.c + (homeSet.has(nk) ? 1 : 4);
          if (!dist.has(nk) || cost < dist.get(nk)) {
            dist.set(nk, cost); prev.set(nk, ck); queue.push({ x: nx, y: ny, c: cost });
          }
        }
      }
      let k = found;
      while (k !== undefined && k !== null) {
        homeSet.add(k);
        k = prev.get(k);
      }
    }
  }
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
  // 손님이 다니는 길과 그 주변은 시원하게 비워 둬요.
  if (D[layoutName] && D[layoutName].customerPath) {
    const routes = [D[layoutName].customerPath, customerRoute()];
    wildRocks = wildRocks.filter(rk => !routes.some(route =>
      route.some(([x, y]) => {
        const a = tileCenter(x, y), b = tileCenter(rk.x, rk.y);
        const half = rk.kind === 'boulder' ? 25 : 14;
        return Math.abs(a.x - b.x) < 14 + half && b.y + 8 > a.y - 48 && b.y - (rk.kind === 'boulder' ? 34 : 16) < a.y + 8;
      })));
    D[layoutName].customerPath.forEach(([x, y]) => homeSet.add(key(x, y)));
    customerRoute().forEach(([x, y]) => homeSet.add(key(x, y)));
  }
  if (typeof layoutScene === 'function' && S && layoutName && IMG['assets/buildings/bld_house.png']) {
    const scene = layoutScene({ noRocks: true, reservePen: true, reserveDecor: true });
    const kept = [];
    const f = D.farmerHome || { x: 0, y: 0 };
    const fc = tileCenter(f.x, f.y);
    const farmerObj = lyBox(lyObject('farmer-home', 'solid', [{ x0: fc.x - 15, y0: fc.y - 36, x1: fc.x + 15, y1: fc.y + 8 }], [[Math.round(f.x), Math.round(f.y)]]));
    scene.push(farmerObj);
    for (const rk of wildRocks) {
      const o = lyBox(lyObject('rock:' + key(rk.x, rk.y), 'rock', [lyRect(rockSprite(rk), rk.x, rk.y)],
        rk.kind === 'boulder' ? footprintTiles(rk.x, rk.y, 2, 2) : [[rk.x, rk.y]]));
      if (scene.some(other => lyConflict(o, other, 1)) || kept.some(other => lyConflict(o, other, 1))) continue;
      kept.push(o);
    }
    const keepKeys = new Set(kept.map(o => o.id));
    wildRocks = wildRocks.filter(rk => keepKeys.has('rock:' + key(rk.x, rk.y)));
    // 보이는 곳에 캘 수 있는 바위가 너무 적으면 빈 풀밭에 더해요.
    const b = layoutBounds();
    const nearHome = (x, y) => DIRS4.some(([dx, dy]) => homeSet.has(key(x + dx, y + dy)));
    const visible = rk => {
      const c = tileCenter(rk.x, rk.y);
      return c.x > b.left + 20 && c.x < b.right - 20 && c.y > b.top + 30 && c.y < b.bottom - 15;
    };
    let count = wildRocks.filter(visible).length;
    if (count < 3 && IMG['assets/wild/obj_rock.png']) {
      const candidates = [];
      for (let x = -7; x <= 25; x++) for (let y = -7; y <= 27; y++) {
        const k = key(x, y);
        if (homeSet.has(k) || treeKeys.has(k) || plotIndex[k] !== undefined) continue;
        if (wildRocks.some(r => r.x === x && r.y === y)) continue;
        const rk = { x, y, key: k, kind: 'rock' };
        if (visible(rk) && nearHome(x, y)) candidates.push(rk);
      }
      candidates.sort((a, c) => hash2(a.x + 101, a.y + 57) - hash2(c.x + 101, c.y + 57));
      for (const rk of candidates) {
        if (count >= 3) break;
        if (wildRocks.some(r => Math.hypot(r.x - rk.x, r.y - rk.y) < 3)) continue;
        const o = lyBox(lyObject('rock:' + rk.key, 'rock', [lyRect(rockSprite(rk), rk.x, rk.y)], [[rk.x, rk.y]]));
        if (scene.some(other => lyConflict(o, other, 1)) || kept.some(other => lyConflict(o, other, 1))) continue;
        const nearGround = scene.some(other => other.tiles.some(t =>
          Math.max(Math.abs(t[0] - rk.x), Math.abs(t[1] - rk.y)) <= 1 &&
          (other.type === 'path' || other.type === 'customer' || other.type === 'field')));
        if (nearGround) continue;
        if (lyHudObjects().some(h => o.rects.some(r => lyHit(h.rects[0], r, 0)))) continue;
        wildRocks.push(rk); kept.push(o); count++;
      }
    }
  }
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
  // 문은 지나갈 수 있어요
  if (D.pen && D.gate) { const g = gateTile(); occupied.delete(key(g[0], g[1])); gateSet = new Set([key(g[0], g[1])]); }
  if (S && layoutName && S.paint && S.paint[layoutName]) {
    Object.entries(S.paint[layoutName].ground || {}).forEach(([k, v]) => { if (v === 'water') occupied.set(k, 'water'); });
  }
  if (D.mailbox) {
    const m = mailboxTile(); occupied.set(key(m[0], m[1]), 'building');
    const q = pickupTile(); occupied.set(key(q[0], q[1]), 'building');
    customerRoute().forEach(t => { if (!occupied.has(key(t[0], t[1]))) occupied.set(key(t[0], t[1]), 'customer'); });
  }
  // 칸마다 주인 이름을 따로 기록해 중복을 확인할 수 있어요.
  occupancyOwners = new Map();
  occupancyDuplicates = [];
  const own = (tiles, id) => tiles.forEach(t => {
    const k = key(Math.round(t[0]), Math.round(t[1]));
    if (occupancyOwners.has(k) && occupancyOwners.get(k) !== id) occupancyDuplicates.push({ tile: k, a: occupancyOwners.get(k), b: id });
    else occupancyOwners.set(k, id);
  });
  (D.buildings || []).forEach(b => own(footprintTiles(b.x, b.y, ...buildingFoot(b)), b.id));
  if (D.mailbox) { own([mailboxTile()], 'mailbox'); own([pickupTile()], 'pickup'); }
  own((D.plots || []), 'field');
  if (D.pen) {
    const ts = [];
    for (let x = D.pen.x0 - 1; x <= D.pen.x1 + 1; x++) for (let y = D.pen.y0 - 1; y <= D.pen.y1 + 1; y++) ts.push([x, y]);
    own(ts, 'pen');
  }
  (D.scenery || []).forEach((d, i) => {
    if (/bld_coop|feed_trough/.test(d.sprite)) return;
    const x = Math.round(d.x), y = Math.round(d.y);
    if (/deco_tree/.test(d.sprite) && isClearedTile(x, y) && !(S && (S.stumps || []).includes(key(x, y)))) return;
    own([[x, y]], 'scenery:' + i);
  });
  wildRocks.forEach(rk => {
    if (!isClearedTile(rk.x, rk.y)) own(rk.kind === 'boulder' ? footprintTiles(rk.x, rk.y, 2, 2) : [[rk.x, rk.y]], 'rock:' + key(rk.x, rk.y));
  });
}
let occupancyOwners = new Map();
let occupancyDuplicates = [];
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
  if (pi !== undefined) return !!(S && !plotOwned(pi));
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
  const base = kind === 'boulder' ? 4 : kind === 'rock' || kind === 'pile' ? 2 : kind === 'tree' ? 3 : kind === 'stump' ? 1 : 2;
  return base + Math.min(3, Math.floor(n / 6));
}
function clearKindAt(x, y) {
  if (isCustomerRoute(x, y)) return null;
  const pi = plotIndex[key(x, y)];
  if (pi !== undefined) return S && !plotOwned(pi) ? 'expansion' : null;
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
  const clearLabel = kind === 'expansion' ? '새 밭 만들기' : kind === 'grass' ? '개간하기' : kind === 'tree' ? '나무 베기' : kind === 'stump' ? '그루터기 치우기' : '바위 치우기';
  $('#clearAskGo').innerHTML = clearLabel + moneyIcon('bill_1000', 'inline-pixel') + formatMoney(pendingClear.cost);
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
  const job = { ...pendingClear };
  const { cost } = job;
  if (S.coins < cost) { Sound.play('nope'); toast('돈이 모자라요'); closeClearPrompt(); return; }
  closeClearPrompt();
  const act = job.kind === 'tree' || job.kind === 'stump' ? 'chop' : (job.kind === 'rock' || job.kind === 'pile' || job.kind === 'boulder') ? 'mine' : 'sickle';
  enqueueJob({ type: 'clear', id: 'clear' + job.x + ',' + job.y, tx: job.x, ty: job.y, action: act, dur: 0.9, apply() { applyClear(job); } });
}
function applyClear(pendingClear) {
  if (!pendingClear) return;
  const { x, y, kind, cost } = pendingClear;
  if (S.coins < cost) { Sound.play('nope'); toast('돈이 모자라요'); closeClearPrompt(); return; }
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
    bonus = 2;
    msg = '나무토막 +' + bonus;
  } else {
    if (kind === 'stump') {
      S.stumps = S.stumps.filter(v => v !== k);
      bonus = 1;
      msg = '나무토막 +' + bonus;
    } else if (kind === 'rock' || kind === 'pile' || kind === 'boulder') {
      bonus = kind === 'boulder' ? 3 : kind === 'pile' ? 2 : 1;
      msg = '돌 +' + bonus;
    }
    if (!S.cleared.includes(k)) S.cleared.push(k);
  }
  if (bonus) S.coins += bonus;
  if (kind === 'tree' || kind === 'stump') { S.wood = (S.wood || 0) + (kind === 'tree' ? 2 : 1); addFloat(x, y - 0.6, '나무 +' + (kind === 'tree' ? 2 : 1), '#ffe0a8'); }
  spawnClearFx(x, y, kind);
  burst(x, y, kind === 'tree' || kind === 'stump' ? 'wood' : (kind === 'rock' || kind === 'pile' || kind === 'boulder') ? 'stone' : 'leaf', 10);
  Sound.play(kind === 'tree' || kind === 'stump' ? 'chop' : (kind === 'rock' || kind === 'pile' || kind === 'boulder') ? 'mine' : 'sickle');
  if (msg) addFloat(x, y, msg, '#fff4b8');
  else addFloat(x, y, '깨끗!', '#e7ffd0');
  save(); refreshHud();
}

function groundName(x, y) {
  const k = key(x, y);
  const painted = paintedGround(x, y);
  const pi = plotIndex[k];
  if (pi !== undefined) {
    const owned = plotOwned(pi);
    const p = S.plots[pi];
    if (!owned) return 'expansion';
    if (p.crop) return 'crop';
    return (p.watered ? 'wet' : 'dry');
  }
  if (isCustomerRoute(x, y)) return 'dirt';
  if (painted === 'water') return 'pwater';
  if (painted === 'dirt') return 'dirt';
  if (painted === 'stone') return 'stone';
  if (painted === 'sand') return 'sand';
  if (painted === 'flowers') return 'flowers';
  if (painted === 'grass') return 'grass';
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
        const ci = plotIndex[key(x, y)];
        const popAt = cropPops.get(ci);
        const pk = popAt ? (performance.now() - popAt) / 400 : 1;
        const sprite = img || IMG['tile_soil_dry'];
        if (sprite && pk < 1) {
          const c = tileCenter(x, y);
          const lift = Math.sin(pk * Math.PI) * 4;
          const scale = 1 + Math.sin(pk * Math.PI) * 0.12;
          const w = sprite.width * s * scale, h = sprite.height * s * scale;
          ctx.drawImage(sprite, Math.round(sx(c.x) - w / 2), Math.round(sy(c.y - lift) - (TH / 2 + TILE_TOP) * s - (h - sprite.height * s)), w, h);
        } else {
          if (popAt) cropPops.delete(ci);
          drawTileImg(sprite, x, y);
        }
      } else if (g === 'dry') drawTile('tile_soil_dry', x, y);
      else if (g === 'wet') drawTile('tile_soil_wet', x, y);
      else if (g === 'path') drawTile('tile_path', x, y);
      else if (g === 'dirt') drawTile(IMG['tile_dirt'] ? 'tile_dirt' : 'tile_path', x, y);
      else if (g === 'stone') drawTile(IMG['tile_stone'] ? 'tile_stone' : 'tile_path', x, y);
      else if (g === 'sand') drawTile(IMG['tile_sand'] ? 'tile_sand' : 'tile_path', x, y);
      else if (g === 'pwater') drawTile(IMG['tile_shallow_water'] ? 'tile_shallow_water' : 'tile_water', x, y);
      else if (g === 'water') drawTile('tile_grass_plain', x, y);
      else if (g === 'expansion') drawTile('tile_wild_grass_' + (1 + Math.floor(hash2(x, y) * 3)), x, y);
      else if (S && isWildTile(x, y)) {
        const v = 1 + Math.floor(hash2(x, y) * 3);
        drawTile('tile_wild_grass_' + v, x, y);
      } else if (g === 'flowers') drawTile(paintedGround(x, y) === 'flowers' && IMG['tile_flower_meadow'] ? 'tile_flower_meadow' : 'tile_grass_flowers_plain', x, y);
      else {
        // 꾸민 땅이 옆 칸이나 건물 밑으로 번지지 않게 칸 경계 안에만 그려요.
        drawTile('tile_grass_plain', x, y);
      }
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


let lyGrassScene = [];
let lyGrassMemo = new Map();
let lyGrassSig = '';
function prepareGrassScene() {
  if (!S || !layoutName) return;
  const sig = [layoutName, D.buildings.map(b => b.x + ',' + b.y).join(';'),
    D.mailbox ? mailboxTile().join(',') : '', D.mailbox ? pickupTile().join(',') : '',
    D.pen.x0,D.pen.y0,D.pen.x1,D.pen.y1,(S.decor||[]).join(','),
    (S.cleared||[]).length,(S.stumps||[]).length,D.plots.length,
    JSON.stringify((S.paint && S.paint[layoutName] && S.paint[layoutName].ground)||{}), JSON.stringify((S.layoutFix||{})[layoutName]||{})].join('|');
  if (sig === lyGrassSig) return;
  lyGrassSig = sig;
  lyGrassScene = layoutScene({ reserveDecor: true, reservePen: true });
  lyGrassMemo = new Map();
}
function lyGrassBlocked(x, y, sc) {
  const k = key(x, y);
  if (lyGrassMemo.has(k)) return lyGrassMemo.get(k);
  const r = lyRect('assets/wild/obj_tall_grass.png', x, y, sc);
  let blocked = !r;
  if (r) {
    const o = lyBox(lyObject('grass', 'grass', [r], [[x, y]]));
    blocked = lyGrassScene.some(other => lyHit(o.box, other.box) && !!lyConflict(o, other));
    if (!blocked) {
      const c = tileCenter(D.farmerHome.x, D.farmerHome.y);
      blocked = lyHit(r, { x0: c.x - 15, y0: c.y - 36, x1: c.x + 15, y1: c.y + 8 });
    }
    if (!blocked && lyLabelCache.value) blocked = lyHit(r, lyLabelCache.value);
  }
  lyGrassMemo.set(k, blocked);
  return blocked;
}

let selectedTile = null;
function render(t) {
  const s = view.scale;
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGround();
  drawPond();
  {
    const route = customerRoute();
    if (route.length) {
      const end = route[route.length - 1], c = tileCenter(end[0], end[1]);
      ctx.save();
      ctx.strokeStyle = '#fff0ad'; ctx.fillStyle = 'rgba(255, 230, 145, 0.30)';
      ctx.lineWidth = Math.max(1.5, s);
      ctx.beginPath();
      ctx.moveTo(sx(c.x - 13), sy(c.y)); ctx.lineTo(sx(c.x), sy(c.y - 6.5));
      ctx.lineTo(sx(c.x + 13), sy(c.y)); ctx.lineTo(sx(c.x), sy(c.y + 6.5));
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
  if (selectedTile) {
    const c = tileCenter(selectedTile.x, selectedTile.y);
    ctx.strokeStyle = '#fff6b0'; ctx.lineWidth = Math.max(2, s);
    ctx.beginPath();
    ctx.moveTo(sx(c.x - TW / 2), sy(c.y)); ctx.lineTo(sx(c.x), sy(c.y - TH / 2));
    ctx.lineTo(sx(c.x + TW / 2), sy(c.y)); ctx.lineTo(sx(c.x), sy(c.y + TH / 2));
    ctx.closePath(); ctx.stroke();
  }

  prepareGrassScene();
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
    if (spriteHitsCustomers('assets/wild/obj_tall_grass.png', x, y)) continue;
    if (wildRocks.some(rk => rk.x === x && rk.y === y && !isClearedTile(x, y))) continue;
    if (treeAt(x, y) && !isClearedTile(x, y)) continue;
    const h = hash2(x + 31, y + 5);
    if (h < 0.48) continue;
    let nearHome = false;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (homeSet.has(key(x + dx, y + dy))) nearHome = true;
    if (nearHome) continue;
    if (occupied.has(key(x, y))) continue;
    if (lyGrassBlocked(x, y, 1)) continue;
    objs.push({ d: x + y + 0.15, kind: 'd', item: { sprite: 'assets/wild/obj_tall_grass.png', x, y } });
  }
  D.plots.forEach((pp, i) => {
    if (plotOwned(i)) return;
    objs.push({ d: pp[0] + pp[1] + 0.1, kind: 'd', item: { sprite: 'assets/wild/obj_tall_grass.png', x: pp[0] - 0.15, y: pp[1] - 0.1, scale: 0.42 } });
  });
  // 연못 가장자리에는 작은 풀을 겹쳐 놓지 않아요.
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
  const gate = D.gate || { side: 'west', at: 8 };
  for (let x = pen.x0; x <= pen.x1; x++) {
    if (!(gate.side === 'north' && x === gate.at)) objs.push({ d: x + (pen.y0 - 0.5), kind: 'f', x, y: pen.y0 - 0.5, flip: false });
    if (!(gate.side === 'south' && x === gate.at)) objs.push({ d: x + (pen.y1 + 0.5), kind: 'f', x, y: pen.y1 + 0.5, flip: false });
  }
  for (let y = pen.y0; y <= pen.y1; y++) {
    if (!(gate.side === 'west' && y === gate.at)) objs.push({ d: (pen.x0 - 0.5) + y, kind: 'f', x: pen.x0 - 0.5, y, flip: true });
    if (!(gate.side === 'east' && y === gate.at)) objs.push({ d: (pen.x1 + 0.5) + y, kind: 'f', x: pen.x1 + 0.5, y, flip: true });
  }
  D.plots.forEach((pp, i) => { const p = S.plots[i]; if (p.crop && plotOwned(i)) objs.push({ d: pp[0] + pp[1] + 0.5, kind: 'crop', p, x: pp[0], y: pp[1] }); });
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
      const pv = movePreview('building', o.b.id);
      const c = tileCenter(o.b.x + pv.dx, o.b.y + pv.dy);
      c.y -= pv.lift;
      const img = IMG[o.b.sprite];
      if (img) {
        const info = spriteFoot(img, 0, 0, img.width, img.height);
        drawGroundShadow(c.x, c.y + TH / 2, info.w * 0.72, view.scale, 0.22);
        const id = 'b:' + o.b.id + ':' + o.b.x + ',' + o.b.y;
        const alpha = o._occ ? fadeToward(id, fadeWant.get(o._fadeId) || 1) : 1;
        drawOccluder(o, img, c, alpha);
        if (o.b.id === 'order_board') drawFarmSign(img, c, alpha);
      }
    } else if (o.kind === 'd') {
      const pv = /bld_coop|feed_trough/.test(o.item.sprite || '') ? movePreview('pen', 'pen') : { dx: 0, dy: 0, lift: 0 };
      const c = tileCenter(o.item.x + pv.dx, o.item.y + pv.dy);
      c.y -= pv.lift;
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
      const pv = movePreview('pen', 'pen');
      const c = tileCenter(o.x + pv.dx, o.y + pv.dy);
      c.y -= pv.lift;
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
      const acting = farmerAnim.name && !farmer.moving;
      const sheet = acting ? (actionSheet(farmerAnim.name, farmer.dir) || (farmerAnim.name === 'build' ? actionSheet('chop', farmer.dir) : null)) : null;
      if (acting && sheet) {
        const fw = sheet.height;
        const n = Math.max(1, Math.round(sheet.width / fw));
        const fr = Math.min(n - 1, Math.floor((farmerAnim.t / Math.max(0.01, farmerAnim.dur)) * n));
        img = sheet; frame = { x: fr * fw, y: 0, w: fw, h: sheet.height };
      } else if (farmer.moving && walk) {
        const fw = walk.height;
        const fr = Math.floor(farmer.ph) % Math.max(1, Math.round(walk.width / fw));
        img = walk; frame = { x: fr * fw, y: 0, w: fw, h: walk.height };
      } else {
        img = IMG['assets/characters/farmer/' + farmer.dir + '.png'];
      }
      // 동작 그림이 아직 없으면 기존 그림으로 동작을 흉내 내요
      let fakeHop = 0, fakeTilt = 0;
      if (acting && !sheet) {
        const k = Math.min(1, farmerAnim.t / Math.max(0.01, farmerAnim.dur));
        if (farmerAnim.name === 'jump') fakeHop = Math.sin(k * Math.PI) * 12;
        else if (farmerAnim.name === 'wave') fakeTilt = Math.sin(k * Math.PI * 4) * 0.18;
        else fakeTilt = Math.sin(k * Math.PI * 3) * 0.22;
      }
      if (img) {
        const info = spriteFoot(img, frame ? frame.x : 0, 0, frame ? frame.w : img.width, frame ? frame.h : img.height);
        drawGroundShadow(c.x, gy, info.w * sc, view.scale, 0.30);
        ctx.globalAlpha = 1;
        let fd;
        if (fakeHop || fakeTilt) {
          ctx.save();
          ctx.translate(sx(c.x), sy(gy - fakeHop));
          ctx.rotate(fakeTilt);
          ctx.translate(-sx(c.x), -sy(gy - fakeHop));
          fd = drawAnchored(img, c.x, gy - fakeHop, sc, frame);
          ctx.restore();
        } else fd = drawAnchored(img, c.x, gy, sc, frame);
        creatureDraws.set('farmer', { ...fd, img, frame, d: o.d });
      }
    } else if (o.kind === 'animal') {
      const a = S.animals[o.i]; const m = o.m;
      const pv = movePreview('pen', 'pen');
      const c = tileCenter(m.x - 0.5 + pv.dx, m.y - 0.5 + pv.dy);
      c.y -= pv.lift;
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
        const off = animalOffset(m);
        const sq = squashScale('animal' + o.i);
        const ad = drawAnchored(img, c.x + off.dx, gy + off.dy, asc * sq, frame);
        creatureDraws.set('animal' + o.i, { ...ad, img, frame, d: o.d });
        if (m.emote && performance.now() - m.emote.t0 < 1100) {
          const k = (performance.now() - m.emote.t0) / 1100;
          ctx.font = Math.round(12 * view.scale) + 'px Jua, sans-serif';
          ctx.textAlign = 'center';
          ctx.globalAlpha = 1 - k * 0.6;
          ctx.fillStyle = m.emote.kind === 'heart' ? '#ff5a7a' : '#5a3a8a';
          ctx.fillText(m.emote.kind === 'heart' ? '좋아' : '즐거워', sx(c.x + 8), sy(gy - 34 - k * 10));
          ctx.globalAlpha = 1;
        }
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
  {
    const lr = lockLabelRect();
    if (lr) {
      const lk = IMG['assets/ui/ui_lock.png'];
      const dpr = view.dpr || 1;
      const X = Math.round(sx(lr.x0) * dpr) / dpr;
      const Y = Math.round(sy(lr.y0) * dpr) / dpr;
      ctx.save();
      ctx.fillStyle = '#5e3b1e';
      ctx.fillRect(X + 2, Y, lr.w - 4, lr.h);
      ctx.fillRect(X, Y + 2, lr.w, lr.h - 4);
      ctx.fillStyle = '#fff6e3';
      ctx.fillRect(X + 2, Y + 2, lr.w - 4, lr.h - 4);
      if (lr.lines) {
        ctx.imageSmoothingEnabled = false;
        ctx.font = lr.font + 'px Jua, sans-serif';
        ctx.textBaseline = 'middle';
        if (lr.stacked) {
          if (lk) ctx.drawImage(lk, 6, 2, 20, 27, X + (lr.w - lr.lockW) / 2, Y + 2, lr.lockW, lr.lockH);
          ctx.fillStyle = '#5e3b1e';
          ctx.textAlign = 'center';
          lr.lines.forEach((line, i) => ctx.fillText(line, X + lr.w / 2, Y + lr.lockH + 3 + lr.font * (i + .5)));
        } else {
          if (lk) ctx.drawImage(lk, 6, 2, 20, 27, X + 3, Y + (lr.h - lr.lockH) / 2, lr.lockW, lr.lockH);
          ctx.fillStyle = '#5e3b1e';
          ctx.textAlign = 'left';
          lr.lines.forEach((line, i) => ctx.fillText(line, X + lr.lockW + 5, Y + lr.h / 2 + lr.font * (i - (lr.lines.length - 1) / 2)));
        }
      } else {
        if (lk) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(lk, 6, 2, 20, 27, X + 4, Y + 2, lr.lockW, lr.lockH);
        }
        ctx.fillStyle = '#5e3b1e';
        ctx.font = lr.font + 'px Jua, sans-serif';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(formatMoney(plotPrice()), X + lr.lockW + 7, Y + lr.h / 2 + 1);
      }
      ctx.restore();
    }
  }
  drawClearFx();
  drawMailbox();
  drawVisitors();
  drawWorldOverlays(t);
  drawBits();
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
  const tapTile = screenToTile(px, py);
  if (moveState.active) return; // 옮기는 중에는 손가락을 뗄 때 내려놓아요
  if (paintMode) { paintTile(tapTile.x, tapTile.y, paintSel); return; }
  {
    const lr = lockLabelRect();
    if (lr && px >= sx(lr.x0) && px <= sx(lr.x1) && py >= sy(lr.y0) && py <= sy(lr.y1)) {
      const next = D.plots[S.plotsOwned];
      openClearPrompt(next[0], next[1]);
      return;
    }
  }
  {
    const board = D.buildings.find(b => b.id === 'order_board');
    const sign = board && farmSignRect(board.x, board.y);
    if (sign && px >= sx(sign.x0) && px <= sx(sign.x1) && py >= sy(sign.y0) && py <= sy(sign.y1)) {
      return openRename();
    }
  }
  // 눈앞에 보이는 동물 생산물은 농부가 옆에 있어도 바로 받아요
  {
    const direct = bubbles.filter(b => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
    if (direct.length) {
      direct.sort((a, b) => Math.hypot(px - a.x - a.w / 2, py - a.y - a.h / 2) - Math.hypot(px - b.x - b.w / 2, py - b.y - b.h / 2));
      return collect(direct[0].i);
    }
  }
  // 울타리 넓히기 +
  if (penLevel() < D.PEN_MAX_STEPS) {
    const [ax, ay] = penPlusTile();
    const ac = tileCenter(ax, ay);
    if (Math.hypot(px - sx(ac.x + penExpandOffset()[0]), py - sy(ac.y + penExpandOffset()[1])) < Math.max(16 * view.scale, 16)) { tapFeedback(ax, ay); doPenExpand(); return; }
  }
  {
    const mb = mailboxTile(), pk = pickupTile();
    const nearSprite = (tile, up) => {
      const c = tileCenter(tile[0], tile[1]);
      const dx = Math.abs(px - sx(c.x)), dy = py - sy(c.y);
      return dx < 16 * view.scale && dy < 10 * view.scale && dy > -up * view.scale;
    };
    if ((tapTile.x === mb[0] && tapTile.y === mb[1]) || (tapTile.x === mb[0] && tapTile.y === mb[1] + 1) || nearSprite(mb, 36)) {
      tapFeedback(mb[0], mb[1]); squashAt('mailbox');
      enqueueJob({ type: 'mail', id: 'mailbox', tx: mb[0], ty: mb[1], action: null, apply() { openMailbox(); } });
      return;
    }
    if ((tapTile.x === pk[0] && tapTile.y === pk[1]) || nearSprite(pk, 24)) {
      tapFeedback(pk[0], pk[1]);
      const ready = S.mail.accepted.find(L => Object.entries(L.need).every(([id, q]) => (S.inv[id] || 0) >= q));
      if (ready && !delivery) startDelivery(ready.id); else openMailbox();
      return;
    }
  }
  // 농부를 누르면 손을 흔들어요. 농부가 서 있는 앞의 밭을 누른 경우에는 밭을 우선해요.
  {
    const fc = tileCenter(farmer.x, farmer.y);
    const under = plotIndex[key(tapTile.x, tapTile.y)];
    const onPlot = under !== undefined && plotOwned(under);
    const animalUnder = movers.some(m => {
      const c = tileCenter(m.x - 0.5, m.y - 0.5);
      return Math.abs(px - sx(c.x)) < 10 * view.scale && Math.abs(py - sy(c.y - 6)) < 10 * view.scale;
    });
    if (!onPlot && !animalUnder && Math.abs(px - sx(fc.x)) < 14 * view.scale && py > sy(fc.y) - 46 * view.scale && py < sy(fc.y) + 8 * view.scale) {
      farmerReact('wave'); burst(farmer.x, farmer.y, 'sparkle', 5); Sound.play('pop'); return;
    }
  }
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
    if (!plotOwned(screenPlot)) { openClearPrompt(pp[0], pp[1]); return; }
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
    if (!plotOwned(pi)) { openClearPrompt(t.x, t.y); return; }
    tapPlot(pi); return;
  }
  for (const dy of [0, 1, 2]) {
    const b = buildingAt[key(t.x, t.y - dy)];
    if (b) {
      tapFeedback(b.x, b.y);
      if (b.id === 'market') return openModal('basket');
      if (b.id === 'order_board') return openRename();
      if (b.id === 'barn') return openModal('shop', 'animals');
      Sound.play('tap'); return;
    }
  }
  if (openClearPrompt(t.x, t.y)) { tapFeedback(t.x, t.y); return; }
  tapFeedback(t.x, t.y);
  Sound.play('tap');
}

function tapPlot(pi) {
  const p = S.plots[pi];
  const pp = D.plots[pi];
  settle(p);
  tapFeedback(pp[0], pp[1]);
  squashAt('plot' + pi);
  if (p.crop && plotStage(p) === 3) return queueHarvest(pi);
  if (tool === 'seed') {
    if (p.crop) { Sound.play('tap'); showProgressRing(pi); if (plotThirsty(p)) toast('물을 주면 더 잘 자라요'); return; }
    if (!cropUnlocked(seedSel)) { Sound.play('nope'); toast('아직 열리지 않은 씨앗이에요'); return; }
    if (S.coins < CROP[seedSel].seed) { Sound.play('nope'); toast('돈이 모자라요. 우편함 편지를 준비해 볼까요?'); return; }
    const crop = seedSel;
    enqueueJob({ type: 'plant', id: 'plot' + pi, tx: pp[0], ty: pp[1], action: 'plant', dur: 0.9, apply() {
      const q = S.plots[pi];
      if (q.crop || S.coins < CROP[crop].seed) return;
      S.coins -= CROP[crop].seed;
      q.crop = crop; q.prog = 0; q.watered = false; q.t = now();
      burst(pp[0], pp[1], 'seed', 5);
      burst(pp[0], pp[1], 'dirt', 7);
      Sound.play('plant');
      save(); refreshHud();
    } });
  } else if (tool === 'water') {
    if (!p.crop) { Sound.play('tap'); toast('먼저 씨앗을 심어요'); return; }
    if (p.watered) { Sound.play('tap'); showProgressRing(pi); return; }
    enqueueJob({ type: 'water', id: 'plot' + pi, tx: pp[0], ty: pp[1], action: 'water', dur: 0.9, apply() {
      const q = S.plots[pi];
      settle(q);
      if (!q.crop || q.watered) return;
      q.watered = true;
      burst(pp[0], pp[1], 'water', 9);
      burst(pp[0], pp[1], 'sparkle', 3);
      Sound.play('splash');
      addFloat(pp[0], pp[1], '첨벙', '#bfe6ff');
      save(); refreshHud();
    } });
  } else {
    Sound.play('tap');
    if (p.crop) showProgressRing(pi);
  }
}
function queueHarvest(pi) {
  const pp = D.plots[pi];
  enqueueJob({ type: 'harvest', id: 'plot' + pi, tx: pp[0], ty: pp[1], action: 'harvest', dur: 0.8, apply() { harvest(pi); } });
}
function harvest(pi) {
  const p = S.plots[pi];
  settle(p);
  if (!p.crop || plotStage(p) !== 3) return;
  const crop = p.crop;
  S.inv[crop] = (S.inv[crop] || 0) + 1;
  const pp = D.plots[pi];
  addFloat(pp[0], pp[1], '+1 ' + CROP[crop].name, '#fff4b8');
  const c = tileCenter(pp[0], pp[1]);
  flyDom(itemInfo(crop).img, c.x, c.y - 8, '#basketNum');
  burst(pp[0], pp[1], 'sparkle', 8);
  p.crop = null; p.prog = 0; p.watered = false;
  Sound.play('harvest');
  save(); refreshHud();
}
function tapAnimal(i) {
  const a = S.animals[i];
  const m = movers[i];
  if (!a) return;
  if (m) { tapFeedback(m.x - 0.5, m.y - 0.5); squashAt('animal' + i); }
  if (animalReady(a)) {
    enqueueJob({ type: 'collect', id: 'animal' + i, tx: m ? m.x - 0.5 : farmer.x, ty: m ? m.y - 0.5 : farmer.y, action: 'harvest', dur: 0.7, apply() { collect(i); } });
    return;
  }
  if (!a.fedAt) {
    enqueueJob({ type: 'feed', id: 'animal' + i, tx: m ? m.x - 0.5 : farmer.x, ty: m ? m.y - 0.5 : farmer.y, action: 'feed', dur: 0.8, apply() {
      const b = S.animals[i];
      if (!b || b.fedAt) return;
      b.fedAt = now();
      Sound.play('feed');
      const mm = movers[i];
      if (mm) {
        addFloat(mm.x - 0.5, mm.y - 0.5, '냠냠', '#fff4b8');
        const f0 = tileCenter(farmer.x, farmer.y), f1 = tileCenter(mm.x - 0.5, mm.y - 0.5);
        flies.push({ img: 'assets/ui/ui_feed.png', x0: f0.x, y0: f0.y - 15, x1: f1.x, y1: f1.y - 5, age: 0, dur: 0.65 });
        burst(mm.x - 0.5, mm.y - 0.5, 'heart', 5);
      }
      animalEmote(i, 'heart');
      save(); refreshHud();
    } });
    return;
  }
  // 그냥 누르면 반가워해요
  animalEmote(i, Math.random() < 0.5 ? 'heart' : 'note');
  Sound.play(a.type);
  if (m) m.react = performance.now();
}
function collect(i) {
  const a = S.animals[i];
  if (!a || !animalReady(a)) return;
  const prod = ANIMAL[a.type].product;
  S.inv[prod] = (S.inv[prod] || 0) + 1;
  a.ready = false; a.fedAt = 0;
  const m = movers[i];
  if (m) {
    addFloat(m.x - 0.5, m.y - 1.2, '+1 ' + ANIMAL[a.type].pname, '#fff4b8');
    burst(m.x - 0.5, m.y - 0.5, 'sparkle', 6);
    animalEmote(i, 'heart');
    const c = tileCenter(m.x - 0.5, m.y - 0.5);
    flyDom(itemInfo(prod).img, c.x, c.y - 16, '#basketNum');
  }
  Sound.play('collect'); save(); refreshHud();
}

// ---------------------------------------------------------------- UI
let toastTimer = 0;
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}
var coinDisplayRolling = null;
function refreshHud() {
  if (!S) return;
  if (!(coinDisplayRolling && coinDisplayRolling.to === S.coins)) setHudMoney(S.coins);
  $('#starNum').textContent = S.stars;
  $('#kidName').textContent = farmName();
  $('#kidBtn').title = farmName() + ' · 이름 바꾸기';
  $('#kidBtn').setAttribute('aria-label', farmName() + ', 농장 이름 바꾸기');
  const total = Object.values(S.inv).reduce((a, b) => a + b, 0);
  $('#basketNum .badge-count').textContent = total;
  const ready = S.mail ? S.mail.letters.length + S.mail.accepted.filter(L => Object.entries(L.need).every(([id, q]) => (S.inv[id] || 0) >= q)).length : 0;
  $('#orderBadge').hidden = ready === 0; $('#orderBadge .badge-count').textContent = ready;
  $$('.tool').forEach(b => b.classList.toggle('on', b.dataset.tool === tool));
  $$('.seed').forEach(b => {
    const c = CROP[b.dataset.crop];
    const locked = !cropUnlocked(c.id) || !D.artCrops.includes(c.id);
    b.classList.toggle('locked', locked);
    b.classList.toggle('on', tool === 'seed' && seedSel === c.id && !locked);
    b.querySelector('.seed-price').textContent = locked ? '별 ' + c.stars : formatMoney(c.seed);
  });
  const soundLabel = $('#soundBtn span');
  if (soundLabel) soundLabel.textContent = Sound.on ? '소리' : '조용';
  $('#soundBtn').setAttribute('aria-label', Sound.on ? '소리 끄기' : '소리 켜기');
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
    b.innerHTML = '<img alt="" src="' + itemInfo(c.id).img + '">' +
      '<span class="seed-name">' + c.name + '</span><span class="seed-price"></span><img class="seed-lock" alt="" src="assets/ui/ui_lock.png">';
    b.addEventListener('click', () => {
      if (!cropUnlocked(c.id)) { Sound.play('nope'); toast('별 ' + c.stars + '개를 모으면 열려요'); return; }
      seedSel = c.id; tool = 'seed'; Sound.play('tap'); refreshHud();
    });
    bar.appendChild(b);
  });
}

let shopTab = 'crops';
function extraInventory(id) {
  if (delivery) return 0;
  const reserved = ((S.mail && S.mail.accepted) || []).reduce((a, L) => a + (L.need[id] || 0), 0);
  return Math.max(0, (S.inv[id] || 0) - reserved);
}
function openModal(kind, tab) {
  if (kind === 'orders') { openMailbox(); return; }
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
  if (kind === 'mail') { renderMail(); return; }
  if (kind === 'deliver') { renderDelivery(); return; }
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
      h += '<div class="card ' + (locked ? 'locked silhouette' : '') + '"><img alt="" src="' + itemInfo(c.id).img + '"><div class="card-name">' + c.name + '</div>' +
        '<div class="card-sub">' + (locked ? '별 ' + c.stars + '개' : '씨앗 ' + formatMoney(c.seed) + '<br>편지 ' + formatMoney(MAIL_PRICE_BASE[c.id])) + '</div>' +
        '<button type="button" class="card-btn" data-buy="crop" data-id="' + c.id + '" ' + (locked ? 'disabled' : '') + '>' + (locked ? '잠김' : '고르기') + '</button></div>';
    }); }
    if (shopTab === 'animals') {
      const next = nextLockedIndex(D.animals, animalUnlocked);
      D.animals.forEach((a, i) => {
      const open = animalUnlocked(a.id);
      if (!open && i !== next) return;
      const locked = !open;
      const cnt = S.animals.filter(x => x.type === a.id).length;
      const full = S.animals.length >= animalCap();
      h += '<div class="card ' + (locked ? 'locked silhouette' : '') + '"><img alt="" src="assets/animals/' + a.id + '/south.png"><div class="card-name">' + a.name + (cnt ? ' ×' + cnt : '') + '</div>' +
        '<div class="card-sub">' + (locked ? '별 ' + a.stars + '개' : a.pname + ' · ' + formatMoney(a.price)) + '</div>' +
        '<button type="button" class="card-btn" data-buy="animal" data-id="' + a.id + '" ' + (locked || full ? 'disabled' : '') + '>' + (locked ? '잠김' : full ? '가득' : '사기') + '</button></div>';
    }); }
    if (shopTab === 'plots') {
      const full = S.plotsOwned >= D.MAX_PLOTS;
      const price = plotPrice();
      const next = D.plots[S.plotsOwned];
      h += '<div class="card wide plot-card"><img alt="" src="' + (!full && next ? 'assets/tiles/tile_wild_grass_1.png' : 'assets/tiles/tile_soil_dry.png') + '"><div class="card-name">밭 ' + S.plotsOwned + ' / ' + D.MAX_PLOTS + '칸</div>' +
        '<div class="card-sub">' + (full ? '밭을 다 넓혔어요!' : '풀숲을 개간하면 새 밭이 돼요 · ' + formatMoney(price)) + '</div>' +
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
          '<div class="card-sub">' + (locked ? '별 ' + d.stars + '개' : formatMoney(d.price)) + '</div>' +
          '<button type="button" class="card-btn" data-buy="decor" data-id="' + d.id + '" ' + (locked || full ? 'disabled' : '') + '>' + (locked ? '잠김' : full ? '가득' : '놓기') + '</button></div>';
      });
    }
    h += '</div>';
    body.innerHTML = h;
  } else if (kind === 'basket') {
    title.textContent = '내 바구니';
    const ids = Object.keys(S.inv).filter(k => S.inv[k] > 0);
    let h = '<div class="basket-note">편지로 보내면 돈을 더 받고, 별과 하트도 받아요!</div><div class="basket-grid">';
    if (!ids.length) h += '<div class="empty">바구니가 비었어요.<br>작물을 거두고<br>동물 생산물을 받아 보세요!</div>';
    ids.forEach(id => {
      const it = itemInfo(id);
      h += '<div class="basket-item"><img alt="" src="' + it.img + '"><span>' + it.name + '</span><b>×' + S.inv[id] + '</b></div>';
    });
    h += '</div><div class="modal-foot"><button type="button" class="big-btn" id="goMailbox">편지 주문 보기</button></div>';
    if (ids.length && !delivery) h += '<div class="modal-foot"><button type="button" class="subtle-btn" id="quickSell">남는 물건 팔기</button></div>';
    body.innerHTML = h;
  } else if (kind === 'sell') {
    title.textContent = '남는 물건 팔기';
    const ids = Object.keys(S.inv).filter(k => S.inv[k] > 0);
    let h = '<div class="basket-note">바로 팔면 편지보다 돈을 적게 받아요. 편지에 필요한 물건은 남겨 둬요.</div><div class="cards">';
    if (!ids.length) h += '<div class="empty">바구니가 비었어요.<br>작물을 거두고<br>동물 생산물을 받아 보세요!</div>';
    ids.forEach(id => {
      const it = itemInfo(id);
      const extra = extraInventory(id);
      h += '<div class="card"><img alt="" src="' + it.img + '"><div class="card-name">' + it.name + ' ×' + S.inv[id] + '</div>' +
        '<div class="card-sub">하나 ' + formatMoney(it.sell) + ' · 남는 것 ' + extra + '</div>' +
        '<button type="button" class="card-btn" data-sell="' + id + '" ' + (extra && !delivery ? '' : 'disabled') + '>하나 팔기</button></div>';
    });
    h += '</div>';
    const sum = ids.reduce((a, id) => a + itemInfo(id).sell * extraInventory(id), 0);
    h += '<div class="modal-foot sell-foot"><button type="button" class="subtle-btn" id="goBasket">바구니로</button><button type="button" class="card-btn" id="sellAll" ' + (sum && !delivery ? '' : 'disabled') + '>남는 것 모두 팔기 · ' + formatMoney(sum) + '</button></div>';
    body.innerHTML = h;
  } else if (kind === 'orders') {
    title.textContent = '주문서';
    let h = '<div class="orders">';
    S.orders.forEach((o, i) => {
      const done = orderDone(o);
      h += '<div class="order ' + (done ? 'done' : '') + '"><div class="order-needs">' +
        Object.entries(o.need).map(([k, q]) => { const it = itemInfo(k); const have = Math.min(q, S.inv[k] || 0);
          return '<div class="need ' + (have >= q ? 'ok' : '') + '"><img alt="" src="' + it.img + '"><span>' + it.name + '</span><b>' + have + '/' + q + '</b></div>'; }).join('') +
        '</div><div class="order-reward">' + moneyIcon('stack_of_bills') + '<b>' + formatMoney(o.reward) + '</b><img alt="" src="assets/ui/ui_star.png"><b>' + o.stars + '</b></div>' +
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
  Sound.play('fanfare');
  confettiBurst(70);
  farmerReact('jump');
}
function closeCelebration() {
  const box = $('#celebrate');
  if (box) box.hidden = true;
  celebOpen = false;
  if (celebQueue.length) setTimeout(showCelebration, 250);
}
function checkUnlocks() {
  const groups = [
    ['crops', D.crops, cropUnlocked, c => itemInfo(c.id).img, '새 작물이 열렸어요!'],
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
  if (t.dataset.openletter) { openLetterId = t.dataset.openletter; Sound.play('pop'); renderModal(); return; }
  if (t.dataset.accept) {
    const L = S.mail.letters.find(l => l.id === t.dataset.accept);
    if (L) { S.mail.letters = S.mail.letters.filter(l => l.id !== L.id); L.state = 'accepted'; S.mail.accepted.push(L); }
    openLetterId = null; Sound.play('chime'); save(); renderModal(); return;
  }
  if (t.dataset.decline) {
    const id = t.dataset.decline;
    S.mail.letters = S.mail.letters.filter(l => l.id !== id);
    S.mail.accepted = S.mail.accepted.filter(l => l.id !== id);
    openLetterId = null; Sound.play('tap'); save(); renderModal(); return;
  }
  if (t.dataset.ready) { startDelivery(t.dataset.ready); return; }
  if (t.id === 'quickSell') { if (!delivery) openModal('sell'); return; }
  if (t.id === 'goMailbox') { openMailbox(); return; }
  if (t.id === 'goBasket') { openModal('basket'); return; }
  if (t.dataset.hint) { if (delivery) { delivery.hint = true; renderDelivery(); } return; }
  if (t.dataset.pack) { packOne(t.dataset.pack); return; }
  if (t.id === 'changeSource') { changeBill(1); return; }
  if (t.dataset.change === 'undo') { changeBill(-1); return; }
  if (t.dataset.change === 'submit') { if (delivery && delivery.given > 0) answerMath(delivery.given); return; }
  if (t.dataset.answer !== undefined) { answerMath(+t.dataset.answer); return; }
  if (t.dataset.digit !== undefined) {
    const d = t.dataset.digit;
    if (d === 'ok') { if (delivery && delivery.typed) answerMath(+delivery.typed); return; }
    if (!delivery || delivery.locked) return;
    delivery.typed = d === 'del' ? (delivery.typed || '').slice(0, -1) : ((delivery.typed || '') + d).slice(0, 3);
    Sound.play('tap'); renderDelivery(); return;
  }
  if (t.dataset.tab) { shopTab = t.dataset.tab; Sound.play('tap'); renderModal(); return; }
  if (t.dataset.buy === 'crop') { if (!cropUnlocked(t.dataset.id)) return; seedSel = t.dataset.id; tool = 'seed'; Sound.play('tap'); closeModal(); refreshHud(); toast(CROP[seedSel].name + ' 씨앗을 골랐어요. 밭을 눌러 심어요'); return; }
  if (t.dataset.buy === 'animal') {
    const a = ANIMAL[t.dataset.id];
    if (!animalUnlocked(a.id)) return;
    if (S.animals.length >= animalCap()) { Sound.play('nope'); toast('우리가 꽉 찼어요. 울타리를 넓혀 보세요'); return; }
    if (S.coins < a.price) { Sound.play('nope'); toast('돈이 모자라요'); return; }
    S.coins -= a.price; S.animals.push({ type: a.id, fedAt: 0, ready: false });
    Sound.play('buy'); save(); refreshHud(); renderModal(); return;
  }
  if (t.dataset.buy === 'plot') {
    const price = plotPrice();
    const nextPlot = D.plots[S.plotsOwned];
    if (!nextPlot) return;
    if (S.coins < price) { Sound.play('nope'); toast('돈이 모자라요'); return; }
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
    if (S.coins < d.price) { Sound.play('nope'); toast('돈이 모자라요'); return; }
    S.coins -= d.price; S.decor.push(d.id); Sound.play('buy'); save(); refreshHud(); renderModal(); return;
  }
  if (t.dataset.sell) {
    const id = t.dataset.sell;
    if (extraInventory(id) > 0) { S.inv[id]--; S.coins += itemInfo(id).sell; Sound.play('coin'); }
    save(); refreshHud(); renderModal(); return;
  }
  if (t.id === 'sellAll') {
    let sum = 0; for (const id in S.inv) { const n = extraInventory(id); sum += itemInfo(id).sell * n; S.inv[id] -= n; }
    if (sum) { S.coins += sum; Sound.play('coin'); }
    save(); refreshHud(); renderModal(); return;
  }
  if (t.dataset.order !== undefined) {
    const i = +t.dataset.order; const o = S.orders[i];
    if (!orderDone(o)) return;
    for (const [k, q] of Object.entries(o.need)) S.inv[k] -= q;
    S.coins += o.reward; S.stars += o.stars;
    S.orders[i] = makeOrder();
    Sound.play('star'); toast('주문 완료! ' + formatMoney(o.reward) + ' · 별 ' + o.stars + '개');
    save(); refreshHud(); renderModal(); checkUnlocks(); return;
  }
}

function showStart() { renderFarmSwitcher(); $('#start').hidden = false; document.body.classList.add('choosing'); }
function chooseKid(k) {
  load(k);
  lastStars = S.stars;
  snapshotUnlocks();
  try { localStorage.setItem(SAVE_PREFIX + 'last', k); } catch (e) {}
  $('#start').hidden = true; document.body.classList.remove('choosing');
  openLetterId = null;
  buildSeedBar(); refreshHud();
  if (layoutName) applyLayout(layoutName);
  fitView();
  refreshGates();
  catchUp();
  Sound.play('tap');
  jobs.length = 0; currentJob = null; delivery = null; visitors.length = 0;
  if (moveState.active) cancelMove();
  moveReturn = null;
  if (paintMode) setPaintMode(false);
  resetFarmer();
  if (S && Object.keys(placesStore()).length) lyPlaceFarmerSafely();
  setTimeout(() => farmerReact('wave'), 400);
  if (S.music) Music.start(); else Music.stop();
  const mb = $('#musicBtn'); if (mb) mb.classList.toggle('on', !!S.music);
  mailCatchUp();
}

const cropSeen = new WeakMap();
const cropPops = new Map();
let lastT = performance.now();
let hudTick = 0;
function loop(t) {
  const dt = Math.min(0.1, (t - lastT) / 1000); lastT = t;
  if (S) {
    updateMovers(dt);
    updateJobs(dt);
    updateBits(dt);
    updateConfetti(dt);
    updateAnimalIdle(dt);
    updateVisitors(dt);
    if (hudTick % 60 === 0) mailCatchUp();
    updateClearFx(dt);
    let changed = false;
    S.animals.forEach((a, i) => {
      if (!a.ready && animalReady(a)) {
        a.ready = true; changed = true;
        const m = movers[i];
        if (m) { burst(m.x - 0.5, m.y - 0.5, 'sparkle', 6); squashAt('animal' + i); Sound.play('pop'); }
      }
    });
    S.plots.forEach((p, i) => {
      if (!p || !p.crop || !D.plots[i]) { if (p) cropSeen.delete(p); return; }
      const st = plotStage(p);
      const tag = p.crop + ':' + layoutName;
      const prev = cropSeen.get(p);
      if (prev && prev.tag === tag && st > prev.st) {
        cropPops.set(i, performance.now());
        burst(D.plots[i][0], D.plots[i][1], 'sparkle', 6);
      }
      cropSeen.set(p, { st, tag });
    });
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
    if (pts.size === 0 && !paintMode && !moveState.active) armLongPress(ev);
    else cancelLongPress();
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
    if (moveState.active && moveState.pointer === ev.pointerId) { dragMoveTo(ev); moved = true; return; }
    if (paintMode && drag && drag.id === ev.pointerId && pts.size === 1) {
      const r = canvas.getBoundingClientRect();
      const t = screenToTile(ev.clientX - r.left, ev.clientY - r.top);
      const k = t.x + ',' + t.y;
      if (drag.paintKey !== k) { drag.paintKey = k; paintTile(t.x, t.y, paintSel); }
      moved = true;
      return;
    }
    if (!drag || drag.id !== ev.pointerId) return;
    const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (longPress && Math.hypot(dx, dy) > 10) cancelLongPress();
    if (Math.hypot(dx, dy) > 10) moved = true;
    if (moved) {
      cam.panX = drag.panX + dx;
      cam.panY = drag.panY + dy;
      applyCamera();
    }
  });
  function endPointer(ev) {
    cancelLongPress();
    if (moveState.active && moveState.pointer === ev.pointerId) {
      pts.delete(ev.pointerId);
      drag = null; moved = false;
      dropMove();
      return;
    }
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
  canvas.addEventListener('pointercancel', ev => { cancelLongPress(); if (moveState.active) cancelMove(); pts.delete(ev.pointerId); drag = null; pinch = null; moved = false; });
  canvas.addEventListener('wheel', ev => {
    ev.preventDefault();
    const r = canvas.getBoundingClientRect();
    setZoomStep(ev.deltaY < 0 ? 1 : -1, ev.clientX - r.left, ev.clientY - r.top);
  }, { passive: false });
}


// ================================================================ 생활 기능: 길찾기, 동작, 반응, 우리 넓히기, 땅 꾸미기, 옮기기, 우편함
const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const GRID = { x0: -8, x1: 26, y0: -8, y1: 28 };
function inGrid(x, y) { return x >= GRID.x0 && x <= GRID.x1 && y >= GRID.y0 && y <= GRID.y1; }

// ---------------------------------------------------------------- 아이별 배치 저장 (방향별)
function layoutStore(name) {
  S[name] = S[name] || {};
  S[name][layoutName] = S[name][layoutName] || {};
  return S[name][layoutName];
}
function paintStore() {
  S.paint = S.paint || {};
  const st = S.paint[layoutName] = S.paint[layoutName] || { ground: {}, fields: {}, undo: [] };
  st.ground = st.ground || {}; st.fields = st.fields || {}; st.undo = st.undo || [];
  return st;
}
function placesStore() {
  S.places = S.places || {};
  return S.places[layoutName] = S.places[layoutName] || {};
}

// ---------------------------------------------------------------- 손님 전용 길
const customerAlpha = new WeakMap();
let customerSilhouette = null;
const corridorCache = new Map();

function pixelMask(im) {
  let d = customerAlpha.get(im);
  if (!d) {
    const cv = document.createElement('canvas');
    cv.width = im.width; cv.height = im.height;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0);
    const raw = g.getImageData(0, 0, cv.width, cv.height).data;
    d = new Uint8Array(cv.width * cv.height);
    for (let i = 0; i < d.length; i++) d[i] = raw[i * 4 + 3] > 80 ? 1 : 0;
    customerAlpha.set(im, d);
  }
  return d;
}
function customerRouteAt(pk) {
  const L = D[layoutName];
  if (!L || !L.customerPath) return [];
  const at = pk || pickupTile();
  const dx = at[0] - L.pickup[0], dy = at[1] - L.pickup[1];
  return L.customerPath.map(([x, y]) => [x + dx, y + dy]);
}
function customerRoute() { return customerRouteAt(); }
function isCustomerRoute(x, y) {
  const L = D[layoutName];
  if (!L || !L.customerPath) return false;
  const pk = pickupTile();
  const bx = Math.round(x) - (pk[0] - L.pickup[0]);
  const by = Math.round(y) - (pk[1] - L.pickup[1]);
  return L.customerPath.some(p => p[0] === bx && p[1] === by);
}
function getCustomerSilhouette() {
  if (customerSilhouette) return customerSilhouette;
  const pts = new Map();
  let loaded = 0;
  ['grandma','grandpa','baker','girl','boy'].forEach(cu => {
    ['south','north','east','west'].forEach(dir => {
      const im = IMG['assets/customers/customer_' + cu + '/' + dir + '.png'];
      if (!im) return;
      loaded++;
      const f = spriteFoot(im, 0, 0, im.width, im.height), mask = pixelMask(im);
      for (let y = 0; y < im.height; y += 2) for (let x = 0; x < im.width; x += 2) {
        if (!mask[y * im.width + x]) continue;
        const X = Math.round(x - im.width / 2), Y = y - f.foot - 1 + TH / 2;
        pts.set(X + ',' + Y, [X, Y]);
      }
    });
  });
  // 손에 든 상자와 살짝 뛰는 높이도 포함해요.
  for (let y = -14; y <= 3; y += 2) for (let x = -14; x <= 14; x += 2) pts.set(x + ',' + y, [x, y]);
  if (!loaded) {
    for (let y = -40; y <= 8; y += 2) for (let x = -12; x <= 12; x += 2) pts.set(x + ',' + y, [x, y]);
  }
  const out = Array.from(pts.values());
  if (loaded) customerSilhouette = out;
  return out;
}
function customerCorridor(route = customerRoute()) {
  const sig = layoutName + '|' + route.map(p => p.join(',')).join(';') + '|' + !!customerSilhouette;
  if (corridorCache.has(sig)) return corridorCache.get(sig);
  const shape = getCustomerSilhouette();
  const pts = [];
  route.forEach((p, i) => {
    const c = tileCenter(p[0], p[1]);
    pts.push(c);
    if (i + 1 < route.length) {
      const n = tileCenter(route[i + 1][0], route[i + 1][1]);
      pts.push({ x: (c.x + n.x) / 2, y: (c.y + n.y) / 2 });
    }
  });
  if (!pts.length) return null;
  const minX = Math.floor(Math.min(...pts.map(p => p.x)) - 25);
  const maxX = Math.ceil(Math.max(...pts.map(p => p.x)) + 25);
  const minY = Math.floor(Math.min(...pts.map(p => p.y)) - 58);
  const maxY = Math.ceil(Math.max(...pts.map(p => p.y)) + 12);
  const w = maxX - minX + 1, h = maxY - minY + 1;
  const bits = new Uint8Array(w * h);
  pts.forEach(c => shape.forEach(([x, y]) => {
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const X = Math.round(c.x + x + dx) - minX, Y = Math.round(c.y + y + dy) - minY;
      if (X >= 0 && Y >= 0 && X < w && Y < h) bits[Y * w + X] = 1;
    }
  }));
  const out = { minX, minY, w, h, bits };
  if (corridorCache.size > 40) corridorCache.clear();
  if (customerSilhouette) corridorCache.set(sig, out);
  return out;
}
function imageHitsCustomers(im, left, top, sc = 1, route = customerRoute()) {
  if (!im) return false;
  const cor = customerCorridor(route);
  if (!cor) return false;
  const x0 = Math.max(cor.minX, Math.floor(left)), y0 = Math.max(cor.minY, Math.floor(top));
  const x1 = Math.min(cor.minX + cor.w, Math.ceil(left + im.width * sc));
  const y1 = Math.min(cor.minY + cor.h, Math.ceil(top + im.height * sc));
  if (x0 >= x1 || y0 >= y1) return false;
  const mask = pixelMask(im);
  let count = 0;
  for (let y = y0; y < y1; y += 2) {
    const py = Math.floor((y - top) / sc);
    if (py < 0 || py >= im.height) continue;
    for (let x = x0; x < x1; x += 2) {
      if (!cor.bits[(y - cor.minY) * cor.w + x - cor.minX]) continue;
      const px = Math.floor((x - left) / sc);
      if (px < 0 || px >= im.width) continue;
      if (mask[py * im.width + px] && ++count >= 3) return true;
    }
  }
  return false;
}
function spriteHitsCustomers(sprite, x, y, sc = 1, route = customerRoute()) {
  const im = IMG[sprite];
  if (!im) return false;
  const f = spriteFoot(im, 0, 0, im.width, im.height), c = tileCenter(x, y);
  return imageHitsCustomers(im, c.x - im.width * sc / 2, c.y + TH / 2 - (f.foot + 1) * sc, sc, route);
}
function fieldHitsCustomers(x, y, route = customerRoute()) {
  const c = tileCenter(x, y);
  return D.crops.some(cr => {
    const im = IMG['assets/crops/crop_' + cr.id + '_ripe.png'];
    return im && imageHitsCustomers(im, c.x - TW / 2, c.y - TH / 2 - TILE_TOP, 1, route);
  });
}
function fenceHitsCustomers(pen, route = customerRoute()) {
  const a = IMG['assets/buildings/bld_fence.png'], b = IMG['assets/buildings/bld_fence_b.png'];
  const test = (im, x, y) => {
    if (!im) return false;
    const c = tileCenter(x, y);
    return imageHitsCustomers(im, c.x - TW / 2, c.y + TH / 2 + 4 - im.height, 1, route);
  };
  for (let x = pen.x0; x <= pen.x1; x++) {
    if (test(a, x, pen.y0 - .5) || test(a, x, pen.y1 + .5)) return true;
  }
  for (let y = pen.y0; y <= pen.y1; y++) {
    if (test(b, pen.x0 - .5, y) || test(b, pen.x1 + .5, y)) return true;
  }
  return false;
}
function movedObjectHitsCustomers(kind, id, x, y, route = customerRoute()) {
  if (kind === 'building') {
    const b = D.buildings.find(b => b.id === id);
    return !!b && spriteHitsCustomers(b.sprite, x, y, 1, route);
  }
  if (kind === 'mailbox') {
    if (spriteHitsCustomers('assets/mail/b11_mailbox_new_mail.png', x, y, 1, route)) return true;
    const c = tileCenter(x, y), cor = customerCorridor(route);
    if (!cor) return false;
    for (let yy = -34; yy < -14; yy += 2) for (let xx = -10; xx < 10; xx += 2) {
      const X = Math.round(c.x + xx - cor.minX), Y = Math.round(c.y + yy - cor.minY);
      if (X >= 0 && Y >= 0 && X < cor.w && Y < cor.h && cor.bits[Y * cor.w + X]) return true;
    }
    return false;
  }
  if (kind === 'pickup') return spriteHitsCustomers('assets/mail/pickup_table.png', x, y, 1, route);
  if (kind === 'pen') {
    const dx = x - D.pen.x0, dy = y - D.pen.y0;
    return fenceHitsCustomers({ x0: x, y0: y, x1: D.pen.x1 + dx, y1: D.pen.y1 + dy }, route) ||
      (D.scenery || []).some(d => /bld_coop|feed_trough/.test(d.sprite) &&
        spriteHitsCustomers(d.sprite, d.x + dx, d.y + dy, d.scale || 1, route));
  }
  return false;
}
function rockSprite(rk) {
  return rk.kind === 'boulder' ? 'assets/wild/obj_boulder.png' : rk.kind === 'pile' ? 'assets/wild/obj_rock_pile.png' : 'assets/wild/obj_rock.png';
}
// 수령대를 옮기면 손님 길도 함께 옮겨요. 새 길도 비어 있어야 해요.
function relocatedCustomerRouteOk(x, y) {
  if (delivery) return false;
  const route = customerRouteAt([x, y]);
  const currentPk = pickupTile();
  for (const [tx, ty] of route) {
    if (tx < -6 || tx > 24 || ty < -6 || ty > 26) return false;
    const k = key(tx, ty);
    const tag = occupied.get(k);
    if (tag && !(tx === currentPk[0] && ty === currentPk[1])) {
      if (tag !== 'path') return false;
    }
    if (plotIndex[k] !== undefined || insidePen(tx, ty) || isFenceTile(tx, ty) || waterSet.has(k)) return false;
    const c = tileCenter(tx, ty), sc = view.scale;
    if (sx(c.x - 16) < 0 || sx(c.x + 16) > canvas.clientWidth || sy(c.y - 44) < 0 || sy(c.y + 8) > canvas.clientHeight) return false;
  }
  for (const b of D.buildings) if (spriteHitsCustomers(b.sprite, b.x, b.y, 1, route)) return false;
  for (const d of D.scenery || []) {
    const tr = /deco_tree/.test(d.sprite) ? treeAt(Math.round(d.x), Math.round(d.y)) : null;
    if (tr && isClearedTile(tr.x, tr.y)) continue;
    if (spriteHitsCustomers(d.sprite, d.x, d.y, d.scale || 1, route)) return false;
  }
  for (const rk of wildRocks) if (!isClearedTile(rk.x, rk.y) && spriteHitsCustomers(rockSprite(rk), rk.x, rk.y, 1, route)) return false;
  // 앞으로 꾸미기를 놓을 자리도 손님 길과 겹치지 않아야 해요.
  for (const sp of D.decorSpots || []) {
    for (const id of ['tree','flowers','scarecrow','hay']) {
      if (spriteHitsCustomers('assets/decor/deco_' + id + '.png', sp[0], sp[1], 1, route)) return false;
    }
  }
  for (let i = 0; i < (S.decor || []).length; i++) {
    const sp = (D.decorSpots || [])[i];
    if (sp && spriteHitsCustomers('assets/decor/deco_' + S.decor[i] + '.png', sp[0], sp[1], 1, route)) return false;
  }
  const mb = mailboxTile();
  if (movedObjectHitsCustomers('mailbox', 'mailbox', mb[0], mb[1], route)) return false;
  if (movedObjectHitsCustomers('pickup', 'pickup', x, y, route)) return false;
  if (D.pen && fenceHitsCustomers(D.pen, route)) return false;
  const cor = customerCorridor(route);
  if (cor) {
    for (let i = S.plotsOwned; i < Math.min(D.plots.length, D.MAX_PLOTS); i += 3) {
      if (i !== S.plotsOwned) continue;
      const g = D.plots.slice(i, Math.min(D.plots.length, i + 3));
      const ax = g.reduce((a, q) => a + q[0], 0) / g.length;
      const ay = g.reduce((a, q) => a + q[1], 0) / g.length;
      const c = tileCenter(ax, ay);
      for (let yy = -8; yy < 8; yy += 2) for (let xx = -17; xx < 17; xx += 2) {
        const X = Math.round(c.x + xx - cor.minX), Y = Math.round(c.y + yy - cor.minY);
        if (X >= 0 && Y >= 0 && X < cor.w && Y < cor.h && cor.bits[Y * cor.w + X]) return false;
      }
    }
    const pc = tileCenter(D.pond.x, D.pond.y);
    for (const [tx, ty] of route) {
      const c = tileCenter(tx, ty);
      if (((c.x - pc.x) / (D.pond.rx + 12)) ** 2 + ((c.y - pc.y) / (D.pond.ry + 8)) ** 2 < 1) return false;
    }
  }
  for (let i = 0; i < D.plots.length; i++) {
    const [px, py] = D.plots[i];
    if (Math.abs(px - x) + Math.abs(py - y) > 18) continue;
    if (fieldHitsCustomers(px, py, route)) return false;
  }
  return true;
}

// 이전 저장에서 손님 길을 막았던 것은 아이 손해가 없게 정리해요.
function migrateCustomerArea() {
  if (!S || !layoutName || !D[layoutName].customerPath) return;
  S.customerPathV2 = S.customerPathV2 || {};
  if (S.customerPathV2[layoutName]) return;
  const pl = placesStore();
  // 예전에 옮긴 수령대는 새 손님 길을 쓸 수 있도록 기본 자리로 돌려놓아요.
  if (pl.pickup) delete pl.pickup;
  const route = customerRoute();
  D.buildings.forEach(b => {
    if (!pl[b.id]) return;
    const [w, h] = buildingFoot(b);
    if (footprintTiles(b.x, b.y, w, h).some(t => isCustomerRoute(t[0], t[1])) ||
        spriteHitsCustomers(b.sprite, b.x, b.y)) delete pl[b.id];
  });
  if (pl.mailbox) {
    const m = pl.mailbox;
    if (isCustomerRoute(m[0], m[1]) || movedObjectHitsCustomers('mailbox', 'mailbox', m[0], m[1])) delete pl.mailbox;
  }
  if (pl.pen) {
    if (moveFootprint('pen', 'pen', D.pen.x0, D.pen.y0).some(t => isCustomerRoute(t[0], t[1])) ||
        fenceHitsCustomers(D.pen, route)) delete pl.pen;
  }
  const st = paintStore();
  Object.keys({ ...st.fields }).forEach(k => {
    const [x, y] = k.split(',').map(Number);
    if (!isCustomerRoute(x, y) && !fieldHitsCustomers(x, y, route)) return;
    const ps = S.extraPlots && S.extraPlots[layoutName] && S.extraPlots[layoutName][k];
    if (ps && ps.crop) S.inv[ps.crop] = (S.inv[ps.crop] || 0) + 1;
    delete st.fields[k];
    if (S.extraPlots && S.extraPlots[layoutName]) delete S.extraPlots[layoutName][k];
    S.coins += 5; // 이전 가격으로 산 밭
  });
  route.forEach(([x, y]) => {
    const k = key(x, y);
    delete st.ground[k];
  });
  // 예전 되돌리기로 손님 길이 다시 막히지 않게 해요.
  st.undo = (st.undo || []).filter(u => {
    const [x, y] = u.k.split(',').map(Number);
    return !isCustomerRoute(x, y) && !(u.field && fieldHitsCustomers(x, y, route));
  });
  S.customerPathV2[layoutName] = true;
  applySavedPlaces();
  rebuildWild();
  rebuildPlots();
  save();
}


// ---------------------------------------------------------------- 겹침 없는 농장 배치
const MAIL_ART = {
  closed: 'assets/mail/b11_letter_closed.png',
  open: 'assets/mail/b11_letter_open.png',
  mailbox: 'assets/mail/b11_mailbox_closed.png',
  mailboxNew: 'assets/mail/b11_mailbox_new_mail.png',
};
function lyRect(sprite, x, y, sc = 1) {
  const im = IMG[sprite];
  if (!im) return null;
  const f = spriteFoot(im, 0, 0, im.width, im.height), top = spriteTop(im), c = tileCenter(x, y);
  const left = c.x - im.width * sc / 2;
  const base = c.y + TH / 2;
  const imageTop = base - (f.foot + 1) * sc;
  return { x0: left + f.minX * sc, y0: imageTop + top * sc, x1: left + (f.maxX + 1) * sc, y1: base,
    im, left, top: imageTop, sc };
}
function lyFence(x, y, flip) {
  const im = IMG[flip ? 'assets/buildings/bld_fence_b.png' : 'assets/buildings/bld_fence.png'];
  if (!im) return null;
  const c = tileCenter(x, y), f = spriteFoot(im, 0, 0, im.width, im.height);
  const left = c.x - im.width / 2, top = c.y + TH / 2 + 4 - im.height;
  return { x0: left + f.minX, y0: top + spriteTop(im), x1: left + f.maxX + 1, y1: top + f.foot + 1,
    im, left, top, sc: 1 };
}
function lyHit(a, b, gap = 0) {
  return a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.y0 < b.y1 + gap && b.y0 < a.y1 + gap;
}
const lyMaskCache = new WeakMap();
function lyMask(im) {
  let m = lyMaskCache.get(im);
  if (m) return m;
  const cv = document.createElement('canvas');
  cv.width = im.width; cv.height = im.height;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, cv.width, cv.height).data;
  m = new Uint8Array(im.width * im.height);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 24 ? 1 : 0;
  lyMaskCache.set(im, m);
  return m;
}
function lyTileRectHit(t, r, crop = false) {
  const c = tileCenter(t[0], t[1]);
  const top = crop ? 12 : 8;
  if (r.x1 <= c.x - 16 || r.x0 >= c.x + 16 || r.y1 <= c.y - top || r.y0 >= c.y + 8) return false;
  // 위쪽이 조금 높은 작물까지 포함해요.
  const shapes = [[c.x, c.y - 8], [c.x + 16, c.y], [c.x, c.y + 8], [c.x - 16, c.y]];
  const rect = [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]];
  const polys = crop ? shapes.concat([[c.x, c.y - 12]]) : shapes;
  for (const [ax, ay] of [[0.5, 1], [0.5, -1]]) {
    const p = polys.map(q => q[0] * ax + q[1] * ay);
    const q = rect.map(v => v[0] * ax + v[1] * ay);
    if (Math.max(...p) <= Math.min(...q) || Math.max(...q) <= Math.min(...p)) return false;
  }
  return true;
}
const lyPathCache = new Map();
function lyPathHit(t, r) {
  if (!r.im) return lyTileRectHit(t, r, false);
  const c = tileCenter(t[0], t[1]);
  if (r.x1 <= c.x - 16 || r.x0 >= c.x + 16 || r.y1 <= c.y - 8 || r.y0 >= c.y + 8) return false;
  const dx = c.x - r.left, dy = c.y - r.top;
  const ck = r.im.src + '|' + Math.round(dx * 10) + ',' + Math.round(dy * 10) + '|' + r.sc;
  if (lyPathCache.has(ck)) return lyPathCache.get(ck);
  const m = lyMask(r.im);
  let count = 0;
  for (let yy = -8; yy <= 8 && count < 3; yy++) for (let xx = -16; xx <= 16 && count < 3; xx++) {
    if (Math.abs(xx) / 16 + Math.abs(yy) / 8 > 0.92) continue;
    const ix = Math.floor((dx + xx) / r.sc), iy = Math.floor((dy + yy) / r.sc);
    if (ix >= 0 && iy >= 0 && ix < r.im.width && iy < r.im.height && m[iy * r.im.width + ix]) count++;
  }
  const hit = count >= 3;
  if (lyPathCache.size > 30000) lyPathCache.clear();
  lyPathCache.set(ck, hit);
  return hit;
}
function lyObject(id, type, rects = [], tiles = [], ground = []) {
  return { id, type, rects: rects.filter(Boolean), tiles, ground };
}
let lyCustomerBox = null;
function lyCustomer() {
  if (lyCustomerBox) return lyCustomerBox;
  // 모든 손님의 서 있는 모습과 걷기 동작을 포함하는 범위
  let x0 = -14, x1 = 14, y0 = -40, loaded = false;
  for (const cu of CUSTOMERS_IDS) {
    for (const dir of ['south', 'north', 'east', 'west']) {
      const r = lyRect('assets/customers/customer_' + cu + '/' + dir + '.png', 0, 0);
      if (r) { loaded = true; x0 = Math.min(x0, r.x0); x1 = Math.max(x1, r.x1); y0 = Math.min(y0, r.y0); }
    }
  }
  const out = [x0, y0, x1, 8];
  if (loaded) lyCustomerBox = out;
  return out;
}
const CUSTOMERS_IDS = ['grandma', 'grandpa', 'baker', 'girl', 'boy'];

function lyPenObject(pen, full = false) {
  let p = { ...pen };
  const rects = [], tiles = [], ground = [];
  const reserve = full;
  if (reserve) {
    const remaining = D.PEN_MAX_STEPS - penLevel();
    for (let i = penLevel(); remaining > 0 && i < D.PEN_MAX_STEPS; i++) {
      const dir = (D.penSteps || [])[i];
      if (dir === 'east') p.x1++;
      else if (dir === 'west') p.x0--;
      else if (dir === 'south') p.y1++;
      else if (dir === 'north') p.y0--;
    }
  }
  for (let x = p.x0 - 1; x <= p.x1 + 1; x++) for (let y = p.y0 - 1; y <= p.y1 + 1; y++) {
    tiles.push([x, y]);
    if (x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1) ground.push({ t: [x, y], kind: 'pen' });
  }
  // 현재 울타리와 앞으로 넓어질 울타리를 모두 포함해요.
  const pens = [pen];
  if (p.x1 !== pen.x1 || p.x0 !== pen.x0 || p.y1 !== pen.y1 || p.y0 !== pen.y0) pens.push(p);
  pens.forEach((q, pi) => {
    for (let x = q.x0; x <= q.x1; x++) {
      if (pi === 0 || true) {
        if (pi === 0) {
          rects.push(lyFence(x, q.y0 - .5, false));
          rects.push(lyFence(x, q.y1 + .5, false));
        } else if (x < pen.x0 || x > pen.x1 || q.y0 !== pen.y0 || q.y1 !== pen.y1) {
          if (q.y0 !== pen.y0) rects.push(lyFence(x, q.y0 - .5, false));
          if (q.y1 !== pen.y1) rects.push(lyFence(x, q.y1 + .5, false));
          if (x < pen.x0 || x > pen.x1) {
            if (q.y0 === pen.y0) rects.push(lyFence(x, q.y0 - .5, false));
            if (q.y1 === pen.y1) rects.push(lyFence(x, q.y1 + .5, false));
          }
        }
      }
    }
    for (let y = q.y0; y <= q.y1; y++) {
      if (pi === 0 || q.x0 !== pen.x0) rects.push(lyFence(q.x0 - .5, y, true));
      if (pi === 0 || q.x1 !== pen.x1) rects.push(lyFence(q.x1 + .5, y, true));
    }
  });
  (D.scenery || []).forEach(d => {
    if (!/bld_coop|feed_trough/.test(d.sprite)) return;
    rects.push(lyRect(d.sprite, d.x + pen.x0 - D.pen.x0, d.y + pen.y0 - D.pen.y0, d.scale || 1));
  });
  const o = lyObject('pen', 'pen', rects, tiles, ground);
  const g = D.gate || { side: 'west', at: pen.y0 };
  if (g.side === 'west') o.gate = [pen.x0 - 1, g.at + pen.y0 - D.pen.y0];
  else if (g.side === 'east') o.gate = [pen.x1 + 1, g.at + pen.y0 - D.pen.y0];
  else if (g.side === 'north') o.gate = [g.at + pen.x0 - D.pen.x0, pen.y0 - 1];
  else o.gate = [g.at + pen.x0 - D.pen.x0, pen.y1 + 1];
  return o;
}

function lyMovable(kind, id, x, y, fullPen = true) {
  if (kind === 'building') {
    const b = D.buildings.find(v => v.id === id);
    if (!b) return null;
    const rects = [lyRect(b.sprite, x, y)];
    if (id === 'order_board') rects.push(farmSignRect(x, y));
    return lyObject('b:' + id, 'solid', rects, footprintTiles(x, y, ...buildingFoot(b)));
  }
  if (kind === 'mailbox') {
    const a = lyRect(MAIL_ART.mailbox, x, y), b = lyRect(MAIL_ART.mailboxNew, x, y);
    return lyObject('mailbox', 'solid', [a, b], [[x, y]]);
  }
  if (kind === 'pickup') {
    const o = lyObject('pickup', 'pickup', [lyRect('assets/mail/pickup_table.png', x, y)], [[x, y]]);
    const route = customerRouteAt([x, y]);
    const cb = lyCustomer();
    o.lane = lyObject('customer', 'customer', route.map(t => {
      const c = tileCenter(t[0], t[1]);
      return { x0: c.x + cb[0], y0: c.y + cb[1], x1: c.x + cb[2], y1: c.y + cb[3] };
    }), route.map(t => t.slice()), route.map(t => ({ t: t.slice(), kind: 'customer' })));
    return o;
  }
  if (kind === 'pen') {
    return lyPenObject({ x0: x, y0: y, x1: x + D.pen.x1 - D.pen.x0, y1: y + D.pen.y1 - D.pen.y0 }, fullPen);
  }
  return null;
}

function layoutScene(opts = {}) {
  if (!S || !layoutName || !D.pen) return [];
  const out = [];
  fullPush: {
    (D.buildings || []).forEach(b => out.push(lyMovable('building', b.id, b.x, b.y)));
    if (D.mailbox) {
      out.push(lyMovable('mailbox', 'mailbox', ...mailboxTile()));
      const pk = lyMovable('pickup', 'pickup', ...pickupTile());
      out.push(pk);
      if (pk.lane) out.push(pk.lane);
    }
    out.push(lyPenObject(D.pen, !!opts.reservePen));
  }
  (D.scenery || []).forEach((d, i) => {
    if (/bld_coop|feed_trough/.test(d.sprite)) return;
    const x = Math.round(d.x), y = Math.round(d.y);
    let sprite = d.sprite;
    if (/deco_tree/.test(d.sprite) && isClearedTile(x, y)) {
      if (!((S.stumps || []).includes(key(x, y)))) return;
      sprite = 'assets/wild/obj_stump.png';
    }
    out.push(lyObject('s:' + i, 'scenery', [lyRect(sprite, d.x, d.y, d.scale || 1)], [[x, y]]));
  });
  (D.decorSpots || []).forEach((sp, i) => {
    const id = (S.decor || [])[i];
    if (!id && !opts.reserveDecor) return;
    const sprites = id ? ['assets/decor/deco_' + id + '.png'] : ['assets/decor/deco_tree.png'];
    out.push(lyObject('decor:' + i, 'scenery', sprites.map(spriteName => lyRect(spriteName, sp[0], sp[1])), [[Math.round(sp[0]), Math.round(sp[1])]]));
  });
  if (!opts.noRocks) wildRocks.forEach(rk => {
    if (isClearedTile(rk.x, rk.y)) return;
    out.push(lyObject('rock:' + key(rk.x, rk.y), 'rock', [lyRect(rockSprite(rk), rk.x, rk.y)],
      rk.kind === 'boulder' ? footprintTiles(rk.x, rk.y, 2, 2) : [[rk.x, rk.y]]));
  });
  const base = (D.plots || []).slice(0, basePlotCount).map(p => [p[0], p[1]]);
  out.push(lyObject('field', 'field', [], base, base.map(t => ({ t, kind: 'field' }))));
  (D.plots || []).slice(basePlotCount).forEach(p => out.push(lyObject('extra:' + key(p[0], p[1]), 'field', [], [[p[0], p[1]]], [{ t: [p[0], p[1]], kind: 'field' }])));
  if (D.pond) {
    const c = tileCenter(D.pond.x, D.pond.y);
    out.push(lyObject('pond', 'pond', [{ x0: c.x - D.pond.rx * 1.08, y0: c.y - D.pond.ry * 1.08, x1: c.x + D.pond.rx * 1.08, y1: c.y + D.pond.ry * 1.08 }],
      (D.water || []).map(p => p.slice())));
  }
  const paths = (D.paths || []).map(p => p.slice());
  out.push(lyObject('path', 'path', [], paths, paths.map(t => ({ t, kind: 'path' }))));
  if (S.paint && S.paint[layoutName]) {
    Object.entries(S.paint[layoutName].ground || {}).forEach(([k, v]) => {
      const t = k.split(',').map(Number);
      if (v === 'water') out.push(lyObject('paint:' + k, 'painted', [], [t], [{ t, kind: 'field' }]));
      else if (v === 'dirt' || v === 'stone' || v === 'sand' || v === 'flowers') out.push(lyObject('paint:' + k, 'path', [], [t], [{ t, kind: 'path' }]));
    });
  }
  out.forEach(lyBox);
  return out;
}
function lyBox(o) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  o.rects.forEach(r => { x0 = Math.min(x0, r.x0); y0 = Math.min(y0, r.y0); x1 = Math.max(x1, r.x1); y1 = Math.max(y1, r.y1); });
  o.ground.forEach(g => { const c = tileCenter(g.t[0], g.t[1]); x0 = Math.min(x0, c.x - 16); y0 = Math.min(y0, c.y - 12); x1 = Math.max(x1, c.x + 16); y1 = Math.max(y1, c.y + 8); });
  o.box = { x0, y0, x1, y1 };
  o.tileSet = new Set(o.tiles.map(t => key(t[0], t[1])));
  return o;
}
function lyGroundPair(solid, ground) {
  for (const g of ground.ground) {
    if (solid.type === 'pen' && ground.type === 'path') {
      const gate = gateTile();
      if (g.t[0] === gate[0] && g.t[1] === gate[1]) continue;
    }
    if (solid.tileSet && solid.tileSet.has(key(g.t[0], g.t[1]))) return 'footprint';
    for (const r of solid.rects) {
      if (g.kind === 'path') {
        if (lyPathHit(g.t, r)) return 'path';
      } else if (g.kind === 'customer') {
        if (lyPathHit(g.t, r)) return 'path';
      } else if (lyTileRectHit(g.t, r, g.kind === 'field')) return 'ground';
    }
  }
  return null;
}
function lyConflict(a, b, gap = 0) {
  if (!a || !b || a.id === b.id) return null;
  // 우리 문으로 들어오는 길만은 문 칸을 함께 써요.
  if ((a.type === 'pen' && b.type === 'path') || (b.type === 'pen' && a.type === 'path')) {
    const pen = a.type === 'pen' ? a : b;
    const path = a.type === 'pen' ? b : a;
    const g = pen.gate;
    if (g && path.tiles.some(t => t[0] === g[0] && t[1] === g[1])) {
      const filtered = lyBox(lyObject(path.id, 'path', path.rects,
        path.tiles.filter(t => t[0] !== g[0] || t[1] !== g[1]),
        path.ground.filter(q => q.t[0] !== g[0] || q.t[1] !== g[1])));
      return lyConflict(pen, filtered, gap);
    }
  }

  if (!a.box) lyBox(a);
  if (!b.box) lyBox(b);
  const pa = a.type === 'path', pb = b.type === 'path';
  if (pa && pb) return null;
  // 길 위의 문과 연결된 길은 괜찮아요.
  if ((a.type === 'field' || a.type === 'painted') && (b.type === 'field' || b.type === 'painted')) {
    return a.tiles.some(t => b.tileSet.has(key(t[0], t[1]))) ? 'footprint' : null;
  }
  if ((a.type === 'field' || pa || a.type === 'painted') && (pb || b.type === 'field' || b.type === 'painted')) 
    return a.tiles.some(t => b.tileSet.has(key(t[0], t[1]))) ? 'footprint' : null;

  const solidA = a.rects.length > 0 || a.type === 'pen';
  const solidB = b.rects.length > 0 || b.type === 'pen';

  if (!lyHit(a.box, b.box, 2)) {
    // 그림이 떨어져 있어도 바닥 칸이 겹칠 수 있어요.
    for (const t of a.tiles) if (b.tileSet.has(key(t[0], t[1]))) {
      if ((pa || pb)) {
        const gate = gateTile();
        if (t[0] === gate[0] && t[1] === gate[1] && (a.type === 'pen' || b.type === 'pen')) continue;
      }
      return 'footprint';
    }
    if (gap > 0 && solidA && solidB && a.type !== 'customer' && b.type !== 'customer') {
      for (const t of a.tiles) for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1])
        if (b.tileSet.has(key(t[0] + dx, t[1] + dy))) return 'gap';
    }
    return null;
  }
  if (solidA && solidB) {
    for (const r of a.rects) for (const q of b.rects) if (lyHit(r, q, 0)) return 'sprite';
    for (const t of a.tiles) if (b.tileSet.has(key(t[0], t[1]))) return 'footprint';
    if (gap > 0 && a.type !== 'customer' && b.type !== 'customer') {
      for (const t of a.tiles) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++)
        if (b.tileSet.has(key(t[0] + dx, t[1] + dy))) return 'gap';
    }
  }
  if (solidA && b.ground.length) { const h = lyGroundPair(a, b); if (h) return h; }
  if (solidB && a.ground.length) { const h = lyGroundPair(b, a); if (h) return h; }
  if (!solidA || !solidB) {
    for (const t of a.tiles) if (b.tileSet.has(key(t[0], t[1]))) return 'footprint';
  }
  return null;
}
function layoutConflicts(opts = {}) {
  const scene = layoutScene(opts);
  const out = [];
  for (let i = 0; i < scene.length; i++) for (let j = i + 1; j < scene.length; j++) {
    const a = scene[i], b = scene[j];
    // 잔디나 물건이 아닌 꾸밈 바닥끼리의 연결은 허용하지 않아도 되지만,
    // 같은 종류의 길은 하나로 묶여 있어요.
    const why = lyConflict(a, b, 0);
    if (why) out.push({ a: a.id, b: b.id, why });
  }
  return out;
}

function lyCandidates(x, y, radius = 40) {
  const out = [];
  for (let tx = -6; tx <= 24; tx++) for (let ty = -6; ty <= 26; ty++) {
    const d = Math.hypot(tx - x, ty - y);
    if (d <= radius) out.push({ x: tx, y: ty, d });
  }
  out.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
  return out;
}
function lyScreenContains(o, margin = 2) {
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  if (!cw || !ch) return true;
  const b = (o.box || lyBox(o).box);
  // 기본 카메라 기준으로 화면 안인지 확인해요.
  const s = cam.baseScale || view.scale;
  return cam.baseOx + b.x0 * s >= margin && cam.baseOy + b.y0 * s >= margin &&
    cam.baseOx + b.x1 * s <= cw - margin && cam.baseOy + b.y1 * s <= ch - margin;
}
function lyPlaceConflicts(o, scene, exclude) {
  lyBox(o);
  for (const other of scene) {
    if (exclude.has(other.id)) continue;
    if (lyConflict(o, other, o.type === 'pen' ? 0 : 1)) return true;
    if (o.lane) {
      lyBox(o.lane);
      if (lyConflict(o.lane, other, 0)) return true;
    }
  }
  return false;
}
function lySetPosition(kind, id, x, y) {
  const pl = placesStore();
  if (kind === 'pen') pl.pen = [x - D[layoutName].pen.x0, y - D[layoutName].pen.y0];
  else pl[id] = [x, y];
  applySavedPlaces();
  if (kind === 'pen') rebuildWild();
}


// 옮긴 건물 때문에 자리를 비워 준 꾸밈과 길
function lyFixStore(create = false) {
  if (!S || !layoutName) return null;
  if (!S.layoutFix || typeof S.layoutFix !== 'object') {
    if (!create) return null;
    S.layoutFix = {};
  }
  if (!S.layoutFix[layoutName] || typeof S.layoutFix[layoutName] !== 'object') {
    if (!create) return null;
    S.layoutFix[layoutName] = { scenery: {}, decor: {}, removedPaths: [] };
  }
  const f = S.layoutFix[layoutName];
  f.scenery = f.scenery || {}; f.decor = f.decor || {};
  f.removedPaths = Array.isArray(f.removedPaths) ? f.removedPaths : [];
  return f;
}
const lyValidPos = v => Array.isArray(v) && v.length >= 2 && Number.isFinite(v[0]) && Number.isFinite(v[1]);
function lyApplyFixes() {
  if (!S || !layoutName) return;
  const L = D[layoutName], f = lyFixStore(false);
  (D.scenery || []).forEach((d, i) => {
    if (/bld_coop|feed_trough/.test(d.sprite)) return;
    if (!d._fixedBase) d._fixedBase = [d.x, d.y];
    const v = f && f.scenery[i];
    const p = lyValidPos(v) ? v : d._fixedBase;
    d.x = p[0]; d.y = p[1];
  });
  D.decorSpots = (L.decorSpots || []).map((p, i) => {
    const v = f && f.decor[i];
    return lyValidPos(v) ? [v[0], v[1]] : p.slice();
  });
  const removed = new Set(f ? f.removedPaths : []);
  D.paths = (L.paths || []).filter(p => !removed.has(key(p[0], p[1]))).map(p => p.slice());
  pathSet = new Set(D.paths.map(p => key(p[0], p[1])));
}
function lyHits(o, other, gap = 0) {
  if (!o.box) lyBox(o);
  if (lyConflict(o, other, gap)) return true;
  if (o.lane) {
    if (!o.lane.box) lyBox(o.lane);
    if (lyConflict(o.lane, other, 0)) return true;
  }
  return false;
}
function lyPathTile(t) {
  return lyBox(lyObject('path-tile', 'path', [], [t.slice()], [{ t: t.slice(), kind: 'path' }]));
}
// 건물 사이에 놓인 나무·꽃은 가까운 빈곳으로 옮겨서 건물을 옮길 수 있게 해요.
function lyDisplacementPlan(kind, id, x, y, opts = {}) {
  const candidate = lyMovable(kind, id, x, y, true);
  if (!candidate) return null;
  lyBox(candidate);
  if (candidate.lane) lyBox(candidate.lane);
  if (!lyScreenContains(candidate, 0) || (candidate.lane && !lyScreenContains(candidate.lane, 0))) return null;
  const oid = candidate.id;
  const scene = layoutScene({ noRocks: false, reservePen: true, reserveDecor: !opts.ignoreEmptyDecor });
  const fixed = [];
  const displaced = [];
  const removedPaths = [];
  for (const other of scene) {
    if (other.id === oid || (kind === 'pickup' && other.id === 'customer')) continue;
    if (other.id === 'path' && opts.trimPaths) {
      if (lyHits(candidate, other, 0)) {
        const keep = [];
        for (const t of other.tiles) {
          if (lyHits(candidate, lyPathTile(t), 0)) removedPaths.push(key(t[0], t[1]));
          else keep.push(t);
        }
        fixed.push(lyBox(lyObject('path', 'path', [], keep, keep.map(t => ({ t, kind: 'path' })))));
      } else fixed.push(other);
      continue;
    }
    if (other.type === 'rock') {
      if (!lyHits(candidate, other, 0)) fixed.push(other);
      continue;
    }
    if (other.type === 'scenery') {
      if (lyHits(candidate, other, 0)) displaced.push(other);
      else fixed.push(other);
      continue;
    }
    if (lyHits(candidate, other, 0)) return null;
    fixed.push(other);
  }
  fixed.push(candidate);
  if (candidate.lane) fixed.push(candidate.lane);
  const moves = { scenery: {}, decor: {} };
  // 큰 꾸밈부터 옮겨요.
  const area = o => Math.max(1, o.box.x1 - o.box.x0) * Math.max(1, o.box.y1 - o.box.y0);
  displaced.sort((a, b) => area(b) - area(a));
  for (const old of displaced) {
    const isDecor = old.id.startsWith('decor:');
    const i = +old.id.split(':')[1];
    const [ox, oy] = old.tiles[0];
    let sprites = [], sc = 1;
    if (isDecor) {
      const did = (S.decor || [])[i];
      sprites = did ? ['assets/decor/deco_' + did + '.png'] : ['assets/decor/deco_tree.png'];
    } else {
      const d = D.scenery[i];
      sc = d.scale || 1;
      sprites = [/deco_tree/.test(d.sprite) && isClearedTile(ox, oy) ? 'assets/wild/obj_stump.png' : d.sprite];
    }
    let placed = null;
    for (const c of lyCandidates(ox, oy, 32)) {
      const k = key(c.x, c.y);
      if (!isDecor && /deco_tree/.test(D.scenery[i].sprite) && isClearedTile(c.x, c.y)) continue;
      if (((S.stumps || []).includes(k))) continue;
      const next = lyBox(lyObject(old.id, 'scenery', sprites.map(sp => lyRect(sp, c.x, c.y, sc)), [[c.x, c.y]]));
      if (!lyScreenContains(next, 2)) continue;
      if (fixed.some(other => lyConflict(next, other, 0))) continue;
      placed = next;
      break;
    }
    if (!placed) return null;
    fixed.push(placed);
    moves[isDecor ? 'decor' : 'scenery'][i] = placed.tiles[0].slice();
  }
  return { ...moves, removedPaths };
}
function lyCommitDisplacement(plan) {
  if (!plan) return;
  if (!Object.keys(plan.scenery).length && !Object.keys(plan.decor).length && !plan.removedPaths.length) return;
  const f = lyFixStore(true);
  Object.entries(plan.scenery).forEach(([i, p]) => {
    const d = D.scenery[+i];
    const old = key(Math.round(d.x), Math.round(d.y)), nk = key(p[0], p[1]);
    if (/deco_tree/.test(d.sprite) && (S.stumps || []).includes(old)) {
      S.stumps = S.stumps.filter(v => v !== old).concat([nk]);
      S.cleared = S.cleared || [];
      if (!S.cleared.includes(nk)) S.cleared.push(nk);
    }
    f.scenery[i] = p.slice();
  });
  Object.entries(plan.decor).forEach(([i, p]) => { f.decor[i] = p.slice(); });
  plan.removedPaths.forEach(k => { if (!f.removedPaths.includes(k)) f.removedPaths.push(k); });
  lyApplyFixes();
}

// 예전 저장은 새 배치에 맞춰 한 번만 정리해요. 직접 옮긴 물건은 가장 가까운 빈자리로 보내요.
let lyMigrating = false;
function migrateCleanLayout() {
  if (!S || !layoutName || lyMigrating) return;
  if (!S.cleanLayoutV3 || typeof S.cleanLayoutV3 !== 'object') S.cleanLayoutV3 = {};
  if (S.cleanLayoutV3[layoutName]) return;
  if (!IMG['assets/buildings/bld_house.png'] || !IMG[MAIL_ART.mailbox]) return;
  lyMigrating = true;
  try {
    const pl = placesStore();
    const log = [];
    // 저장값이 잘못된 경우 기본 자리 사용
    Object.keys(pl).forEach(k => {
      const v = pl[k];
      if (!Array.isArray(v) || v.length < 2 || !Number.isFinite(+v[0]) || !Number.isFinite(+v[1])) delete pl[k];
      else {
        const q = [Math.round(+v[0]), Math.round(+v[1])];
        const outside = k === 'pen' ? (Math.abs(q[0]) > 32 || Math.abs(q[1]) > 32) :
          (q[0] < -6 || q[0] > 24 || q[1] < -6 || q[1] > 26);
        if (outside) {
          delete pl[k];
          log.push({ id: k, from: q, fallback: 'default' });
        } else pl[k] = q;
      }
    });

    // 새로 배치된 땅과 겹치는 이전 꾸밈은 먼저 다른 곳으로 옮길 수 있도록 따로 보관해요.
    const st = paintStore();
    const oldFields = { ...st.fields };
    const oldGround = { ...st.ground };
    st.fields = {}; st.ground = {};
    applySavedPlaces();
    rebuildPlots();
    rebuildWild();
    fitView(); // 잘못된 위치를 정리한 뒤 화면 기준을 다시 계산해요.

    const movable = [];
    if (pl.pen) movable.push(['pen', 'pen']);
    D.buildings.forEach(b => { if (pl[b.id]) movable.push(['building', b.id]); });
    if (pl.mailbox) movable.push(['mailbox', 'mailbox']);
    if (pl.pickup) movable.push(['pickup', 'pickup']);

    const defaults = () => {
      const list = [['pen', 'pen']];
      D.buildings.forEach(b => list.push(['building', b.id]));
      list.push(['mailbox', 'mailbox'], ['pickup', 'pickup']);
      return list.filter(([kind, id]) => kind === 'pen' ? !pl.pen : !pl[id]);
    };
    const current = (kind, id) => {
      if (kind === 'pen') return [D.pen.x0, D.pen.y0];
      if (kind === 'mailbox') return mailboxTile();
      if (kind === 'pickup') return pickupTile();
      const b = D.buildings.find(v => v.id === id);
      return [b.x, b.y];
    };
    const resolve = (kind, id, forceOnlyIfConflict = true) => {
      const [x, y] = current(kind, id);
      const scene = layoutScene({ noRocks: true, reservePen: true, reserveDecor: true });
      const oid = kind === 'building' ? 'b:' + id : kind;
      const ex = new Set([oid]);
      if (kind === 'pickup') ex.add('customer');
      const obj = lyMovable(kind, id, x, y, true);
      const actualBad = scene.some(other => !ex.has(other.id) && lyHits(obj, other, 0));
      if (forceOnlyIfConflict && !actualBad) return true;

      const candidates = lyCandidates(x, y).filter(c => !(c.x === x && c.y === y));
      let strict = null;
      for (const c of candidates) {
        const candidate = lyMovable(kind, id, c.x, c.y, true);
        lyBox(candidate);
        if (candidate.lane) lyBox(candidate.lane);
        if (!lyScreenContains(candidate) || (candidate.lane && !lyScreenContains(candidate.lane))) continue;
        if (lyPlaceConflicts(candidate, scene, ex)) continue;
        strict = c;
        break;
      }
      // 빈자리가 너무 멀면 가까운 곳에 놓고 나무와 꽃을 비켜 줘요.
      // 길은 다른 자리가 없을 때만 정리해요.
      let flexible = null, flexiblePlan = null;
      const nearby = [ { x, y, d: 0 }, ...candidates ];
      for (const trimPaths of [false, true]) {
        if (trimPaths && (flexible || strict)) break;
        for (const c of nearby) {
          if (strict && c.d >= Math.min(strict.d, 5)) break;
          if (strict && c.d >= strict.d) break;
          const candidate = lyMovable(kind, id, c.x, c.y, true);
          lyBox(candidate);
          if (candidate.lane) lyBox(candidate.lane);
          if (!lyScreenContains(candidate) || (candidate.lane && !lyScreenContains(candidate.lane))) continue;
          const hard = scene.some(other => {
            if (ex.has(other.id) || other.type === 'scenery' || (trimPaths && other.id === 'path')) return false;
            return lyHits(candidate, other, 0);
          });
          if (hard) continue;
          const plan = lyDisplacementPlan(kind, id, c.x, c.y, { trimPaths });
          if (plan) { flexible = c; flexiblePlan = plan; break; }
        }
        if (!trimPaths && !flexible && strict) break;
      }
      const chosen = flexible || strict;
      if (!chosen) return false;
      if (flexiblePlan) lyCommitDisplacement(flexiblePlan);
      lySetPosition(kind, id, chosen.x, chosen.y);
      log.push({ id, from: [x, y], to: [chosen.x, chosen.y] });
      return true;
    };

    // 아이가 옮긴 물건을 우선해서 자리를 확인하고, 안 되면 기본 물건을 조금 옮겨요.
    for (const [kind, id] of movable) {
      if (!resolve(kind, id)) {
        // 자리를 못 찾으면 이 물건을 기본 자리로 돌리지 않고,
        // 충돌하는 기본 배치 물건을 옮길 수 있도록 남겨 둬요.
        log.push({ id, unresolved: true });
      }
    }
    for (const [kind, id] of defaults()) {
      const scene = layoutScene({ noRocks: true, reservePen: true, reserveDecor: true });
      const oid = kind === 'building' ? 'b:' + id : kind;
      const me = scene.find(o => o.id === oid);
      if (!me) continue;
      const others = scene.filter(o => o !== me && !(o.id === 'customer' && id === 'pickup'));
      const lane = id === 'pickup' ? scene.find(o => o.id === 'customer') : null;
      const conflict = others.some(o => lyConflict(me, o) || (lane && lyConflict(lane, o)));
      if (conflict) resolve(kind, id, false);
    }

    // 남아 있는 충돌은 직접 옮긴 물건을 다시 한 번 정리해요.
    for (const [kind, id] of movable) resolve(kind, id, true);

    // 그래도 겹치면 겹친 물건을 새 기본 자리로 돌려요.
    // 기본 자리를 막고 있는 물건도 차근차근 돌려 겹침이 남지 않게 해요.
    const allMovable = [['pen', 'pen']].concat(D.buildings.map(b => ['building', b.id]), [['mailbox', 'mailbox'], ['pickup', 'pickup']]);
    const resetOne = (kind, id) => {
      if (kind === 'pen') delete pl.pen; else delete pl[id];
      applySavedPlaces();
    };
    let remaining = layoutConflicts({ noRocks: true, reservePen: true, reserveDecor: true });
    const tried = new Set();
    for (let guard = 0; remaining.length && guard < 10; guard++) {
      const conflictIds = new Set(remaining.flatMap(c => [c.a, c.b]));
      let changed = false;
      for (const [kind, id] of allMovable) {
        const oid = kind === 'building' ? 'b:' + id : kind;
        const hit = conflictIds.has(oid) || (kind === 'pickup' && conflictIds.has('customer'));
        const saved = kind === 'pen' ? pl.pen : pl[id];
        if (hit && saved && !tried.has(id)) {
          const from = current(kind, id);
          tried.add(id);
          resetOne(kind, id);
          log.push({ id, from, to: current(kind, id), fallback: 'default' });
          changed = true;
          break;
        }
      }
      remaining = layoutConflicts({ noRocks: true, reservePen: true, reserveDecor: true });
      if (!changed) break;
    }
    if (remaining.length) {
      // 마지막 안전장치: 정리된 새 기본 배치로 맞춰요. 돈·작물·산 물건은 그대로예요.
      allMovable.forEach(([kind, id]) => { if (kind === 'pen') delete pl.pen; else delete pl[id]; });
      if (S.layoutFix) delete S.layoutFix[layoutName];
      applySavedPlaces();
      log.push({ id: 'layout', fallback: 'default-layout' });
    }
    // 이후 해결된 물건의 임시 실패 기록은 지워요.
    for (let i = log.length - 1; i >= 0; i--) if (log[i].unresolved) log.splice(i, 1);

    rebuildWild();

    // 직접 만든 밭과 칠한 땅 보존
    const entries = [];
    Object.keys(oldFields).forEach(k => entries.push({ k, field: true }));
    Object.keys(oldGround).forEach(k => entries.push({ k, ground: oldGround[k] }));
    const extras = (S.extraPlots && S.extraPlots[layoutName]) || {};
    const newExtras = {};
    // 먼저 충돌이 없는 원래 자리를 유지해요.
    const blockedAt = (x, y, kind, scene) => {
      const k = key(x, y);
      const tile = { x, y };
      void tile;
      const type = kind === 'field' || kind === 'water' ? 'field' : (['dirt', 'stone', 'sand', 'flowers'].includes(kind) ? 'path' : 'plain');
      if (type === 'plain') {
        return scene.some(o => (o.type === 'solid' || o.type === 'pen' || o.type === 'pickup' || o.type === 'customer' || o.type === 'pond') &&
          o.tiles.some(t => key(t[0], t[1]) === k));
      }
      const o = lyObject('migration', type === 'field' ? 'field' : 'path', [], [[x, y]], [{ t: [x, y], kind: type === 'field' ? 'field' : 'path' }]);
      lyBox(o);
      return scene.some(other => {
        if (other.type === 'path' && type === 'path') return false;
        return !!lyConflict(o, other, 0);
      }) || (st.fields[k] || st.ground[k]);
    };
    const pending = [];
    let scene = layoutScene({ noRocks: false, reservePen: true, reserveDecor: true });
    const put = (e, x, y) => {
      const k = key(x, y);
      if (e.field) {
        st.fields[k] = true;
        newExtras[k] = extras[e.k] || { crop: null, prog: 0, watered: false, t: 0 };
      } else st.ground[k] = e.ground;
      const kind = e.field ? 'field' : e.ground;
      if (kind === 'field' || kind === 'water') scene.push(lyBox(lyObject('saved:' + k, 'field', [], [[x, y]], [{ t: [x, y], kind: 'field' }])));
      else if (['dirt', 'stone', 'sand', 'flowers'].includes(kind)) scene.push(lyBox(lyObject('saved:' + k, 'path', [], [[x, y]], [{ t: [x, y], kind: 'path' }])));
      if (k !== e.k) log.push({ id: e.field ? 'field' : 'paint:' + e.ground, from: e.k.split(',').map(Number), to: [x, y] });
    };
    for (const e of entries) {
      const [x, y] = e.k.split(',').map(Number);
      const kind = e.field ? 'field' : e.ground;
      if (Number.isFinite(x) && Number.isFinite(y) && !blockedAt(x, y, kind, scene)) put(e, x, y);
      else pending.push(e);
    }
    for (const e of pending) {
      let [x, y] = e.k.split(',').map(Number);
      if (!Number.isFinite(x) || !Number.isFinite(y)) { x = Math.round(D.farmerHome.x); y = Math.round(D.farmerHome.y); }
      const kind = e.field ? 'field' : e.ground;
      let done = false;
      for (const c of lyCandidates(x, y)) {
        const cc = tileCenter(c.x, c.y);
        const test = lyBox(lyObject('t', 'field', [], [[c.x, c.y]], [{ t: [c.x, c.y], kind: 'field' }]));
        void cc;
        if (!lyScreenContains(test)) continue;
        if (blockedAt(c.x, c.y, kind, scene)) continue;
        put(e, c.x, c.y); done = true; break;
      }
      if (!done && e.field) {
        const ps = extras[e.k];
        if (ps && ps.crop) S.inv[ps.crop] = (S.inv[ps.crop] || 0) + 1;
        S.coins += GROUND_TYPES.field.cost;
      }
    }
    if (!S.extraPlots) S.extraPlots = {};
    S.extraPlots[layoutName] = newExtras;
    // 이전 되돌리기 기록으로 겹침이 되살아나지 않게 해요.
    st.undo = [];
    S.cleanLayoutV3[layoutName] = true;
    if (log.length) {
      if (!S.layoutMigrationLog || typeof S.layoutMigrationLog !== 'object') S.layoutMigrationLog = {};
      S.layoutMigrationLog[layoutName] = log;
    }
    applySavedPlaces();
    rebuildPlots();
    rebuildWild();
    refreshGates();
    resetFarmer();
    lyPlaceFarmerSafely();
    save();
  } finally {
    lyMigrating = false;
  }
}

function lyFarmerAt(x, y) {
  const c = tileCenter(x, y);
  return lyBox(lyObject('farmer', 'farmer', [{ x0: c.x - 11, y0: c.y - 31, x1: c.x + 11, y1: c.y + 4 }], [[Math.round(x), Math.round(y)]]));
}
function lyPlaceFarmerSafely() {
  if (!S || !layoutName || !IMG['assets/buildings/bld_house.png']) return;
  const scene = layoutScene({ reserveDecor: false }).filter(o => o.rects.length && o.type !== 'pond');
  const blocked = (x, y) => {
    const f = lyFarmerAt(x, y);
    return !farmerWalkable(x, y) || scene.some(o => o.type === 'customer' ?
      o.tileSet.has(key(Math.round(x), Math.round(y))) :
      o.rects.some(r => lyHit(f.rects[0], r, 0)));
  };
  if (!blocked(farmer.x, farmer.y)) return;
  for (const c of lyCandidates(Math.round(farmer.x), Math.round(farmer.y), 30)) {
    const f = lyFarmerAt(c.x, c.y);
    if (!lyScreenContains(f, 2) || blocked(c.x, c.y)) continue;
    farmer.x = farmer.tx = farmer.hx = c.x;
    farmer.y = farmer.ty = farmer.hy = c.y;
    farmer.moving = false;
    return;
  }
}

function lyHudObjects() {
  const out = [];
  const cr = canvas.getBoundingClientRect();
  const scale = cam.baseScale || view.scale;
  ['modeBar', 'camReset', 'moveCancel'].forEach(id => {
    const el = document.getElementById(id);
    if (!el || el.hidden) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    if (el.closest('.dock, .topbar')) return;
    out.push(lyBox(lyObject('hud:' + id, 'hud', [{
      x0: (r.left - cr.left - cam.baseOx) / scale,
      y0: (r.top - cr.top - cam.baseOy) / scale,
      x1: (r.right - cr.left - cam.baseOx) / scale,
      y1: (r.bottom - cr.top - cam.baseOy) / scale
    }], [])));
  });
  return out;
}

// 잠긴 밭 표시는 빈 잔디 위에 놓아요.
let lyLabelCache = { sig: '', value: null };
function lockLabelRect() {
  if (!S || S.plotsOwned >= basePlotCount) return null;
  const s = view.scale, dpr = view.dpr || 1;
  // 기기 픽셀 기준 정수 배율
  const deviceScale = s >= 1.5 ? Math.max(1, Math.round(dpr)) : Math.max(1, Math.floor(dpr / 2));
  const unit = deviceScale / dpr;
  const iconCss = 32 * unit;
  const lockW = 20 * unit, lockH = 27 * unit;
  const price = formatMoney(plotPrice());
  const font = Math.max(12, Math.round(iconCss * 0.5));
  ctx.save();
  ctx.font = font + 'px Jua, sans-serif';
  const priceWidth = ctx.measureText(price).width;
  ctx.restore();
  const w = Math.ceil(lockW + 8 + priceWidth + 6);
  const h = Math.round(lockH + 4);
  const ww = w / s, wh = h / s;

  const nextGroup = Math.floor((S.plotsOwned - D.START_PLOTS) / 3);
  const end = Math.min(basePlotCount, D.START_PLOTS + (nextGroup + 1) * 3);
  const locked = D.plots.slice(S.plotsOwned, Math.max(S.plotsOwned + 1, end));
  const ax = locked.reduce((a, p) => a + p[0], 0) / locked.length;
  const ay = locked.reduce((a, p) => a + p[1], 0) / locked.length;
  const anchor = tileCenter(ax, ay);
  const sig = [layoutName, S.plotsOwned, s, dpr, ww, wh,
    D.buildings.map(b => b.x + ',' + b.y).join(';'),
    mailboxTile().join(','), pickupTile().join(','),
    D.pen.x0, D.pen.y0, D.pen.x1, D.pen.y1,
    D.plots.length, (S.decor || []).join(','),
    Object.keys((S.paint && S.paint[layoutName] && S.paint[layoutName].ground) || {}).join(';'),
    (S.cleared || []).length, (S.stumps || []).length,
    cam.baseOx, cam.baseOy, canvas.clientWidth, canvas.clientHeight, JSON.stringify((S.layoutFix || {})[layoutName] || {}), paintMode].join('|');
  if (lyLabelCache.sig === sig) return lyLabelCache.value;

  const scene = layoutScene({ reservePen: true, reserveDecor: true });
  scene.push(...lyHudObjects());
  const plus = penPlusTileSafe();
  const candidates = [];
  for (let dx = -112; dx <= 112; dx += 8) for (let dy = -80; dy <= 80; dy += 8) {
    const x = Math.round(anchor.x + dx), y = Math.round(anchor.y + dy);
    candidates.push({ x, y, d: Math.hypot(dx, dy * 1.1) });
  }
  for (let dx = -192; dx <= 192; dx += 8) for (let dy = -144; dy <= 144; dy += 8) {
    if (Math.abs(dx) <= 112 && Math.abs(dy) <= 80) continue;
    candidates.push({ x: Math.round(anchor.x + dx), y: Math.round(anchor.y + dy), d: Math.hypot(dx, dy * 1.1) });
  }
  candidates.sort((a, b) => a.d - b.d);
  let value = null;
  // 넓은 금액표가 들어갈 곳이 없으면 두 줄 또는 더 작은 모양으로 놓아요.
  const priceN = plotPrice();
  const priceLines = priceN >= 10
    ? (priceN % 10 ? [Math.floor(priceN / 10) + '만', (priceN % 10) + '천원'] : [price])
    : [price];
  const variants = [{ lockW, lockH, font, w, h, lines: null }];
  const measureLines = (lines, fs) => {
    ctx.save(); ctx.font = fs + 'px Jua, sans-serif';
    const m = Math.max(...lines.map(l => ctx.measureText(l).width));
    ctx.restore(); return m;
  };
  for (const fs of [...new Set([font, 12])]) {
    const lw = Math.round(12 * unit), lh = Math.round(16 * unit);
    variants.push({
      lockW: lw, lockH: lh, font: fs, lines: priceLines,
      w: Math.ceil(lw + 6 + measureLines(priceLines, fs) + 5),
      h: Math.max(lh + 6, fs * 2 + 5)
    });
    variants.push({
      lockW: lw, lockH: lh, font: fs, lines: priceLines, stacked: true,
      w: Math.ceil(Math.max(lw, measureLines(priceLines, fs)) + 8),
      h: lh + fs * 2 + 6
    });
    // 한 줄 금액만 가운데 표시하고 자물쇠를 위에 놓는 모양
    ctx.save(); ctx.font = fs + 'px Jua, sans-serif';
    const one = ctx.measureText(price).width; ctx.restore();
    variants.push({
      lockW: lw, lockH: lh, font: fs, lines: [price], stacked: true,
      w: Math.ceil(Math.max(lw, one) + 8), h: lh + fs + 7
    });
  }
  for (const v of variants) {
    const ww = v.w / s, wh = v.h / s;
    for (const c of candidates) {
      const r = { x0: c.x - ww / 2, y0: c.y - wh / 2, x1: c.x + ww / 2, y1: c.y + wh / 2 };
      const o = lyBox(lyObject('label', 'label', [r], []));
      if (!lyScreenContains(o, 4)) continue;
      let bad = false;
      if (plus) {
        const p = tileCenter(plus[0], plus[1]);
        if (lyHit(r, { x0: p.x - 12, y0: p.y - 12, x1: p.x + 12, y1: p.y + 12 })) bad = true;
      }
      const f = tileCenter(D.farmerHome.x, D.farmerHome.y);
      if (!bad && lyHit(r, { x0: f.x - 15, y0: f.y - 36, x1: f.x + 15, y1: f.y + 8 })) bad = true;
      for (let i = 0; i < scene.length && !bad; i++) {
        const other = scene[i];
        if (!lyHit(r, other.box, 1)) continue;
        if (other.rects.some(q => lyHit(r, q, 1))) { bad = true; break; }
        if (other.ground.some(g => lyTileRectHit(g.t, r, g.kind === 'field'))) { bad = true; break; }
      }
      if (!bad) { value = { ...r, iconCss, ...v }; break; }
    }
    if (value) break;
  }
  lyLabelCache = { sig, value };
  return value;
}
function penPlusTileSafe() {
  if (!D.pen || penLevel() >= D.PEN_MAX_STEPS) return null;
  return penPlusTile();
}

// 저장된 건물·우편함·우리 위치를 적용해요
let penOffset = [0, 0];
function applySavedPlaces() {
  penOffset = [0, 0];
  if (!S) return;
  const pl = placesStore();
  (D.buildings || []).forEach(b => {
    if (!b._base) b._base = [b.x, b.y];
    const saved = pl[b.id];
    b.x = saved ? saved[0] : b._base[0];
    b.y = saved ? saved[1] : b._base[1];
  });
  if (pl.pen) {
    penOffset = [pl.pen[0], pl.pen[1]];
    D.pen = grownPen(D[layoutName].pen, penLevel());
    D.pen = { x0: D.pen.x0 + penOffset[0], y0: D.pen.y0 + penOffset[1], x1: D.pen.x1 + penOffset[0], y1: D.pen.y1 + penOffset[1] };
    (D.scenery || []).forEach(d => {
      if (!/bld_coop|feed_trough/.test(d.sprite)) return;
      if (!d._base) d._base = [d.x, d.y];
      d.x = d._base[0] + penOffset[0]; d.y = d._base[1] + penOffset[1];
    });
  } else {
    (D.scenery || []).forEach(d => { if (d._base && /bld_coop|feed_trough/.test(d.sprite)) { d.x = d._base[0]; d.y = d._base[1]; } });
  }
  if (typeof lyApplyFixes === 'function') lyApplyFixes();
  buildingAt = {}; D.buildings.forEach(b => buildingAt[key(b.x, b.y)] = b);
}
function mailboxTile() {
  const pl = S ? placesStore() : {};
  const m = pl.mailbox || D.mailbox || [2, 9];
  return [Math.round(m[0]), Math.round(m[1])];
}
function pickupTile() {
  const pl = S ? placesStore() : {};
  const m = pl.pickup || D.pickup || [3, 9];
  return [Math.round(m[0]), Math.round(m[1])];
}

// 칠한 밭을 밭 목록에 더해요
function rebuildPlots() {
  if (!S || !layoutName) return;
  const st = paintStore();
  const L = D[layoutName];
  D.plots = L.plots.map(q => q.slice());
  basePlotCount = L.plots.length;
  S.extraPlots = S.extraPlots || {};
  const states = S.extraPlots[layoutName] = S.extraPlots[layoutName] || {};
  Object.keys(st.fields).forEach(k => {
    const [x, y] = k.split(',').map(Number);
    D.plots.push([x, y]);
    states[k] = states[k] || { crop: null, prog: 0, watered: false, t: 0 };
  });
  // S.plots: 기본 밭 상태 + 칠한 밭 상태
  while (S.plots.length < basePlotCount) S.plots.push({ crop: null, prog: 0, watered: false, t: 0 });
  const extras = D.plots.slice(basePlotCount).map(p => states[key(p[0], p[1])]);
  S.plots = S.plots.slice(0, basePlotCount).concat(extras);
  plotIndex = {}; D.plots.forEach((p, i) => plotIndex[key(p[0], p[1])] = i);
  rebuildOccupancy();
}
function extraPlotCount() { return Math.max(0, D.plots.length - basePlotCount); }
function totalPlotsOwned() { return S.plotsOwned + extraPlotCount(); }

// ---------------------------------------------------------------- 땅 종류
const GROUND_TYPES = {
  grass:   { name: '잔디', tile: 'tile_grass_plain', cost: 0 },
  dirt:    { name: '흙길', tile: 'tile_dirt', cost: 0 },
  stone:   { name: '돌길', tile: 'tile_stone', cost: 0 },
  flowers: { name: '꽃밭', tile: 'tile_flower_meadow', cost: 0 },
  sand:    { name: '모래', tile: 'tile_sand', cost: 0 },
  field:   { name: '밭', tile: 'tile_soil_dry', cost: 3 },
  water:   { name: '물', tile: 'tile_shallow_water', cost: 0 },
};
function paintedGround(x, y) {
  if (!S || !layoutName) return null;
  const st = S.paint && S.paint[layoutName];
  return st && st.ground ? st.ground[key(x, y)] || null : null;
}
function isPathTile(x, y) {
  const g = paintedGround(x, y);
  if (g) return g === 'dirt' || g === 'stone';
  return pathSet.has(key(x, y));
}

// ---------------------------------------------------------------- 길찾기
let gateSet = new Set();
function refreshGates() {
  gateSet = new Set();
  if (!D.pen) return;
  const g = gateTile();
  gateSet.add(key(g[0], g[1]));
}
function fenceTiles() {
  const out = [];
  const pen = D.pen;
  if (!pen) return out;
  for (let x = pen.x0 - 1; x <= pen.x1 + 1; x++) out.push([x, pen.y0 - 1], [x, pen.y1 + 1]);
  for (let y = pen.y0; y <= pen.y1; y++) out.push([pen.x0 - 1, y], [pen.x1 + 1, y]);
  return out;
}
function isFenceTile(x, y) {
  const k = key(x, y);
  if (gateSet.has(k)) return false;
  return fenceTiles().some(f => f[0] === x && f[1] === y);
}
function insidePen(x, y) {
  const pen = D.pen;
  return !!pen && x >= pen.x0 && x <= pen.x1 && y >= pen.y0 && y <= pen.y1;
}
// 농부가 지나갈 수 있는 칸
function farmerWalkable(x, y) {
  x = Math.round(x); y = Math.round(y);
  if (!inGrid(x, y)) return false;
  const k = key(x, y);
  if (isCustomerRoute(x, y)) return true;
  if (gateSet.has(k)) return true;
  if (isFenceTile(x, y)) return false;
  const tag = occupied.get(k);
  if (tag === 'building' || tag === 'water' || tag === 'tree' || tag === 'rock' || tag === 'fence') return false;
  if (paintedGround(x, y) === 'water') return false;
  const mb = mailboxTile(), pk = pickupTile();
  if ((x === mb[0] && y === mb[1]) || (x === pk[0] && y === pk[1])) return false;
  if (((S && S.stumps) || []).includes(k)) return false;
  const pi = plotIndex[k];
  if (pi !== undefined) return plotOwned(pi);
  if (isWildTile(x, y)) return false;
  return true;
}
function nearestWalkable(x, y, maxR = 6) {
  x = Math.round(x); y = Math.round(y);
  if (farmerWalkable(x, y)) return [x, y];
  let best = null, bd = 1e9;
  for (let r = 1; r <= maxR; r++) {
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const nx = x + dx, ny = y + dy;
      if (!farmerWalkable(nx, ny)) continue;
      const d = Math.hypot(dx, dy);
      if (d < bd) { bd = d; best = [nx, ny]; }
    }
    if (best) return best;
  }
  return null;
}
// 목표 칸 옆에 설 수 있는 칸들
function standTilesNear(tx, ty, allowInside) {
  tx = Math.round(tx); ty = Math.round(ty);
  const out = [];
  for (const [dx, dy] of DIRS4.concat([[1, 1], [-1, 1], [1, -1], [-1, -1], [0, 0]])) {
    const x = tx + dx, y = ty + dy;
    if (farmerWalkable(x, y)) out.push([x, y]);
  }
  return out;
}
function astar(start, goals, walkFn) {
  walkFn = walkFn || farmerWalkable;
  const goalSet = new Set(goals.map(g => key(g[0], g[1])));
  if (!goalSet.size) return null;
  const sk = key(start[0], start[1]);
  if (goalSet.has(sk)) return [start.slice()];
  const open = [{ x: start[0], y: start[1], g: 0, f: 0 }];
  const came = new Map();
  const cost = new Map([[sk, 0]]);
  const h = (x, y) => { let b = 1e9; goals.forEach(g => { b = Math.min(b, Math.abs(g[0] - x) + Math.abs(g[1] - y)); }); return b; };
  let guard = 0;
  while (open.length && guard++ < 4000) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open.splice(bi, 1)[0];
    const ck = key(cur.x, cur.y);
    if (goalSet.has(ck)) {
      const path = [[cur.x, cur.y]];
      let k = ck;
      while (came.has(k)) { const p = came.get(k); path.push(p); k = key(p[0], p[1]); }
      return path.reverse();
    }
    for (const [dx, dy] of DIRS4) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inGrid(nx, ny)) continue;
      const nk = key(nx, ny);
      if (!walkFn(nx, ny) && !goalSet.has(nk)) continue;
      if (goalSet.has(nk) && !walkFn(nx, ny)) continue;
      const step = isPathTile(nx, ny) ? 0.75 : 1;
      const ng = cur.g + step;
      if (cost.has(nk) && cost.get(nk) <= ng) continue;
      cost.set(nk, ng);
      came.set(nk, [cur.x, cur.y]);
      open.push({ x: nx, y: ny, g: ng, f: ng + h(nx, ny) });
    }
  }
  return null;
}
// 시작점에서 갈 수 있는 칸 가운데 목표에 가장 가까운 칸
function closestReachable(start, tx, ty, walkFn) {
  walkFn = walkFn || farmerWalkable;
  const seen = new Set([key(start[0], start[1])]);
  const q = [start.slice()];
  let best = start.slice(), bd = Math.hypot(start[0] - tx, start[1] - ty);
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of DIRS4) {
      const nx = x + dx, ny = y + dy, nk = key(nx, ny);
      if (seen.has(nk) || !inGrid(nx, ny) || !walkFn(nx, ny)) continue;
      seen.add(nk);
      q.push([nx, ny]);
      const d = Math.hypot(nx - tx, ny - ty);
      if (d < bd - 1e-6) { bd = d; best = [nx, ny]; }
    }
  }
  return best;
}
function farmerTile() {
  const t = [Math.round(farmer.x), Math.round(farmer.y)];
  if (farmerWalkable(t[0], t[1])) return t;
  return nearestWalkable(t[0], t[1]) || t;
}
// 목표 옆까지 가는 길. 못 가면 가장 가까운 곳까지.
function planPath(tx, ty, adjacent) {
  refreshGates();
  const start = farmerTile();
  let goals;
  if (adjacent) goals = standTilesNear(tx, ty);
  else goals = farmerWalkable(Math.round(tx), Math.round(ty)) ? [[Math.round(tx), Math.round(ty)]] : standTilesNear(tx, ty);
  let path = goals.length ? astar(start, goals) : null;
  if (!path) {
    const c = closestReachable(start, tx, ty);
    path = astar(start, [c]) || [start];
  }
  return path;
}
function pathCrossesBlocked(path) {
  return path.some(([x, y]) => !farmerWalkable(x, y));
}

// ---------------------------------------------------------------- 농부 동작과 할 일 줄
const ACTION_FPS = { water: 8, plant: 8, harvest: 8, chop: 9, mine: 9, sickle: 9, feed: 8, jump: 9, wave: 7, build: 9 };
const farmerAnim = { name: null, t: 0, dur: 0, dir: 'south' };
const jobs = [];
let currentJob = null;
let idleTimer = 0, idleAct = 0;
const actionLog = [];
function queueSpeed() {
  const n = jobs.length + (currentJob ? 1 : 0);
  return n >= 5 ? 2.4 : n >= 3 ? 1.7 : n >= 2 ? 1.25 : 1;
}
function faceToward(tx, ty) {
  const dx = tx - farmer.x, dy = ty - farmer.y;
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return;
  const hx = dx - dy, vy = dx + dy;
  farmer.dir = Math.abs(hx) > Math.abs(vy) ? (hx > 0 ? 'east' : 'west') : (vy > 0 ? 'south' : 'north');
}
function actionSheet(name, dir) {
  return IMG['assets/characters/farmer_' + name + '_' + dir + '.png'] || null;
}
function startAction(name, dur) {
  farmerAnim.name = name; farmerAnim.t = 0; farmerAnim.dur = dur; farmerAnim.dir = farmer.dir;
  actionLog.push(name);
  if (actionLog.length > 40) actionLog.shift();
}
function enqueueJob(job) {
  // 같은 대상에 같은 일을 또 누르면 겹치지 않게 해요
  const same = j => j.type === job.type && j.id === job.id && job.id !== undefined;
  if ((currentJob && same(currentJob) && job.type !== 'wave') || jobs.some(same)) { tapFeedback(job.tx, job.ty); return; }
  if (jobs.length >= 12) jobs.shift();
  jobs.push(job);
  farmer.idle = 0;
}
function beginJob(job) {
  currentJob = job;
  job.phase = 'walk';
  const path = planPath(job.tx, job.ty, job.adjacent !== false);
  job.path = path.map(([x, y]) => [x, y]);
  // 지금 위치에서 첫 칸 중심으로
  job.pi = 0;
  if (job.path.length > 1 && Math.hypot(job.path[0][0] - farmer.x, job.path[0][1] - farmer.y) < 0.2) job.pi = 1;
  job.speed = queueSpeed();
}
function finishJob() {
  const job = currentJob;
  currentJob = null;
  farmerAnim.name = null;
  if (job && job.after) job.after();
  if (job && job.type === 'harvest' && !jobs.length) {
    startAction('jump', 0.65);
    farmerAnim.idle = true;
  }
}
function updateJobs(dt) {
  if (!currentJob && jobs.length) beginJob(jobs.shift());
  const job = currentJob;
  if (!job) { updateFarmerIdle(dt); return; }
  const sp = job.speed || 1;
  if (job.phase === 'walk') {
    if (job.pi >= job.path.length) {
      job.phase = 'act';
      farmer.moving = false;
      faceToward(job.tx, job.ty);
      if (job.action) {
        const dur = (job.dur || 0.8) / sp;
        startAction(job.action, dur);
        job.actT = 0; job.acted = false;
        job.actDur = dur;
      } else {
        if (job.apply) job.apply();
        finishJob();
      }
      return;
    }
    const [tx, ty] = job.path[job.pi];
    if (!farmerWalkable(tx, ty)) {
      const end = job.path[job.path.length - 1];
      job.reroutes = (job.reroutes || 0) + 1;
      if (job.reroutes > 4) {
        // 길이 계속 막히면 주변의 안전한 곳에서 멈춤
        const safe = farmerTile();
        farmer.x = safe[0]; farmer.y = safe[1];
        job.pi = job.path.length;
        return;
      }
      const goal = job.tx !== undefined ? [job.tx, job.ty] : end;
      job.path = planPath(goal[0], goal[1], job.adjacent !== false);
      job.pi = 0;
      return;
    }
    const dx = tx - farmer.x, dy = ty - farmer.y, d = Math.hypot(dx, dy);
    if (d < 0.08) { job.pi++; return; }
    const fast = isPathTile(Math.round(farmer.x), Math.round(farmer.y)) ? 1.3 : 1;
    const step = 3.8 * sp * fast * dt;
    farmer.x += dx / d * Math.min(step, d);
    farmer.y += dy / d * Math.min(step, d);
    farmer.moving = true;
    const hx = dx - dy, vy = dx + dy;
    farmer.dir = Math.abs(hx) > Math.abs(vy) ? (hx > 0 ? 'east' : 'west') : (vy > 0 ? 'south' : 'north');
    farmer.ph += dt * 9 * sp;
    return;
  }
  if (job.phase === 'act') {
    job.actT += dt;
    farmerAnim.t = job.actT;
    if (!job.acted && job.actT >= job.actDur * (job.impact == null ? 0.55 : job.impact)) {
      job.acted = true;
      if (job.apply) job.apply();
    }
    if (job.actT >= job.actDur) {
      if (!job.acted && job.apply) job.apply();
      finishJob();
    }
  }
}
function updateFarmerIdle(dt) {
  farmer.moving = false;
  if (farmerAnim.name && farmerAnim.idle) {
    farmerAnim.t += dt;
    if (farmerAnim.t >= farmerAnim.dur) farmerAnim.name = null;
    return;
  }
  idleTimer += dt;
  const away = Math.hypot(farmer.x - farmer.hx, farmer.y - farmer.hy) > 0.3;
  if (away && idleTimer > 3.2) {
    idleTimer = 0;
    const path = planPath(farmer.hx, farmer.hy, false);
    currentJob = { type: 'home', phase: 'walk', path, pi: 0, speed: 1, tx: farmer.hx, ty: farmer.hy };
    return;
  }
  if (!away && idleTimer > 5.5) {
    idleTimer = 0;
    idleAct = (idleAct + 1) % 3;
    if (idleAct === 0) { farmer.dir = farmer.dir === 'south' ? 'east' : farmer.dir === 'east' ? 'north' : farmer.dir === 'north' ? 'west' : 'south'; }
    else if (idleAct === 1) { startAction('wave', 1.1); farmerAnim.idle = true; }
    else { startAction('jump', 0.7); farmerAnim.idle = true; } // 기지개 대신 폴짝
  }
}
function farmerReact(name) {
  if (currentJob || jobs.length) return;
  farmer.dir = 'south';
  startAction(name, name === 'wave' ? 1.2 : 0.9);
  farmerAnim.idle = true;
}

// ---------------------------------------------------------------- 효과 (가벼운 파티클)
const bits = [];
const flies = [];
function burst(tx, ty, kind, n = 8) {
  const c = tileCenter(tx, ty);
  const colors = {
    sparkle: ['#fff6b0', '#ffffff', '#ffe27a'],
    leaf: ['#7dbe55', '#a6d96a', '#5a9a3c'],
    dirt: ['#8a5a32', '#a8744a', '#6b4226'],
    seed: ['#f4e3a1', '#d9b45c', '#fff4cc'],
    water: ['#7ec8f0', '#bfe6ff', '#4aa3d8'],
    wood: ['#c08a4a', '#8a5a32', '#e0b070'],
    stone: ['#b8b2a6', '#8d877c', '#d8d2c6'],
    heart: ['#ff7a9a', '#ff4f7a'],
    dust: ['#d8c8a0', '#c2b08a', '#efe3c4'],
  }[kind] || ['#fff6b0'];
  for (let i = 0; i < n && bits.length < 140; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 10 + Math.random() * 26;
    bits.push({
      x: c.x + (Math.random() - 0.5) * 8, y: c.y + 2, vx: Math.cos(a) * v, vy: -Math.abs(Math.sin(a)) * v - 8,
      life: 0.45 + Math.random() * 0.4, age: 0, color: colors[i % colors.length], size: kind === 'heart' ? 3 : 2, kind,
    });
  }
}
function updateBits(dt) {
  bits.forEach(p => { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.kind === 'water' ? 70 : 46) * dt; });
  for (let i = bits.length - 1; i >= 0; i--) if (bits[i].age >= bits[i].life) bits.splice(i, 1);
  for (let i = flies.length - 1; i >= 0; i--) { flies[i].age += dt; if (flies[i].age >= flies[i].dur) flies.splice(i, 1); }
}
function drawBits() {
  const s = view.scale;
  bits.forEach(p => {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    const sz = Math.max(2, Math.round(p.size * s));
    if (p.kind === 'heart') {
      const x = Math.round(sx(p.x)), y = Math.round(sy(p.y));
      ctx.fillRect(x, y, sz, sz); ctx.fillRect(x + sz, y, sz, sz); ctx.fillRect(x, y + sz, sz * 2, sz); ctx.fillRect(x + Math.round(sz / 2), y + sz * 2, sz, sz);
    } else if (p.kind === 'sparkle') {
      const x = Math.round(sx(p.x)), y = Math.round(sy(p.y));
      ctx.fillRect(x, y - sz, sz, sz * 3); ctx.fillRect(x - sz, y, sz * 3, sz);
    } else {
      ctx.fillRect(Math.round(sx(p.x)), Math.round(sy(p.y)), sz, sz);
    }
  });
  ctx.globalAlpha = 1;
  flies.forEach(f => {
    if (f.age < 0) return;
    const k = Math.min(1, f.age / f.dur);
    const e = 1 - Math.pow(1 - k, 2);
    const x = f.x0 + (f.x1 - f.x0) * e;
    const y = f.y0 + (f.y1 - f.y0) * e - Math.sin(k * Math.PI) * 40;
    const img = IMG[f.img];
    const sz = 26 * s * (1 - k * 0.3);
    if (img) ctx.drawImage(img, Math.round(x - sz / 2), Math.round(y - sz / 2), sz, sz);
  });
}
// 월드 좌표에서 화면 요소로 날아가는 그림 (DOM)
function flyDom(imgSrc, wx, wy, targetSel, delay = 0) {
  const layer = $('#fxLayer'); const target = $(targetSel);
  if (!layer || !target) return;
  const lr = layer.getBoundingClientRect();
  const tr = target.getBoundingClientRect();
  const img = document.createElement('img');
  img.className = 'fly'; img.src = imgSrc; img.alt = '';
  const x0 = sx(wx), y0 = sy(wy);
  img.style.left = x0 + 'px'; img.style.top = y0 + 'px';
  layer.appendChild(img);
  const x1 = tr.left + tr.width / 2 - lr.left, y1 = tr.top + tr.height / 2 - lr.top;
  setTimeout(() => {
    img.style.transform = 'translate(' + (x1 - x0) + 'px,' + (y1 - y0) + 'px)';
    img.style.opacity = '0.2';
  }, 20 + delay);
  setTimeout(() => { img.remove(); bumpEl(targetSel); }, 760 + delay);
}
function bumpEl(sel) {
  const el = $(sel); if (!el) return;
  const box = el.closest('.counter, .act, .pill') || el;
  box.classList.remove('bump'); void box.offsetWidth; box.classList.add('bump');
}
function tapFeedback(tx, ty) {
  if (tx == null) return;
  burst(tx, ty, 'sparkle', 4);
  burst(tx, ty, 'leaf', 3);
}
const squash = new Map();
function squashAt(id) { squash.set(id, performance.now()); }
function squashScale(id) {
  const t0 = squash.get(id); if (!t0) return 1;
  const k = (performance.now() - t0) / 320;
  if (k >= 1) { squash.delete(id); return 1; }
  return 1 + Math.sin(k * Math.PI) * 0.16;
}

// ---------------------------------------------------------------- 색종이
const confettiBits = [];
function confettiBurst(n = 70) {
  const cv = $('#confetti'); if (!cv) return;
  const colors = ['#ff6b6b', '#ffd93d', '#6bcB77', '#4d96ff', '#ff8fab', '#c77dff'];
  for (let i = 0; i < n; i++) confettiBits.push({
    x: cv.clientWidth * (0.2 + Math.random() * 0.6), y: -10 - Math.random() * 40,
    vx: (Math.random() - 0.5) * 120, vy: 80 + Math.random() * 120,
    r: Math.random() * 6, vr: (Math.random() - 0.5) * 10, c: colors[i % colors.length], life: 2.2,
  });
}
function updateConfetti(dt) {
  const cv = $('#confetti'); if (!cv) return;
  if (!confettiBits.length) { if (cv._dirty) { cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); cv._dirty = false; } return; }
  const dpr = 1;
  if (cv.width !== cv.clientWidth || cv.height !== cv.clientHeight) { cv.width = cv.clientWidth; cv.height = cv.clientHeight; }
  const g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, cv.height);
  cv._dirty = true;
  for (let i = confettiBits.length - 1; i >= 0; i--) {
    const p = confettiBits[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
    if (p.life <= 0 || p.y > cv.height + 10) { confettiBits.splice(i, 1); continue; }
    g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-4, -3, 8, 6); g.restore();
  }
}

// ---------------------------------------------------------------- 소리 추가
Sound.noise = function (t0, dur, vol, freq, type) {
  const c = this.ctx; if (!c) return;
  const n = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq || 1200;
  const g = c.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(c.destination);
  src.start(c.currentTime + t0);
};
Sound.sweep = function (f0, f1, t0, dur, type, vol) {
  const c = this.ctx; if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(f0, c.currentTime + t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), c.currentTime + t0 + dur);
  g.gain.setValueAtTime(vol, c.currentTime + t0);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t0 + dur);
  o.connect(g).connect(c.destination); o.start(c.currentTime + t0); o.stop(c.currentTime + t0 + dur + 0.02);
};
const extraSounds = {
  pop: s => s.sweep(500, 1100, 0, 0.09, 'sine', 0.16),
  plop: s => s.sweep(420, 160, 0, 0.12, 'sine', 0.18),
  splash: s => { s.noise(0, 0.25, 0.18, 1800, 'bandpass'); s.sweep(900, 500, 0.02, 0.18, 'sine', 0.06); },
  coin: s => { s.tone(1319, 0, 0.07, 'square', 0.06); s.tone(1760, 0.06, 0.18, 'square', 0.06); },
  chaching: s => { s.tone(1568, 0, 0.06, 'square', 0.06); s.tone(2093, 0.05, 0.08, 'square', 0.06); s.tone(2637, 0.12, 0.22, 'triangle', 0.08); },
  chime: s => { [1319, 1760, 2093].forEach((f, i) => s.tone(f, i * 0.09, 0.35, 'sine', 0.09)); },
  fanfare: s => { [523, 659, 784, 1047].forEach((f, i) => s.tone(f, i * 0.11, 0.22, 'triangle', 0.12)); s.tone(1319, 0.46, 0.4, 'triangle', 0.12); },
  thud: s => { s.sweep(160, 60, 0, 0.16, 'sine', 0.25); s.noise(0, 0.08, 0.08, 400, 'lowpass'); },
  hammer: s => { for (let i = 0; i < 3; i++) { s.noise(i * 0.16, 0.06, 0.16, 900, 'bandpass'); s.sweep(300, 140, i * 0.16, 0.08, 'square', 0.06); } },
  chop: s => { s.noise(0, 0.09, 0.2, 700, 'bandpass'); s.sweep(220, 90, 0, 0.1, 'triangle', 0.12); },
  mine: s => { s.noise(0, 0.07, 0.22, 2600, 'highpass'); s.tone(1800, 0, 0.05, 'square', 0.04); },
  sickle: s => { s.noise(0, 0.18, 0.14, 3200, 'highpass'); },
  dig: s => { s.noise(0, 0.14, 0.14, 600, 'lowpass'); },
  chicken: s => { s.sweep(900, 1300, 0, 0.07, 'square', 0.05); s.sweep(1200, 800, 0.09, 0.1, 'square', 0.05); },
  duck: s => { s.sweep(500, 380, 0, 0.12, 'sawtooth', 0.06); s.sweep(500, 380, 0.15, 0.12, 'sawtooth', 0.06); },
  sheep: s => { const c = s.ctx; s.sweep(600, 520, 0, 0.4, 'sawtooth', 0.05); },
  pig: s => { s.sweep(240, 180, 0, 0.12, 'sawtooth', 0.07); s.sweep(220, 160, 0.14, 0.14, 'sawtooth', 0.07); },
  cow: s => { s.sweep(180, 140, 0, 0.55, 'sawtooth', 0.07); },
  heart: s => { s.tone(880, 0, 0.1, 'sine', 0.08); s.tone(1175, 0.08, 0.16, 'sine', 0.08); },
  nope2: s => { s.tone(330, 0, 0.1, 'sine', 0.08); },
};
const basePlay = Sound.play.bind(Sound);
Sound.play = function (name) {
  if (!this.on) return;
  if (extraSounds[name]) { this.ensure(); if (this.ctx) extraSounds[name](this); return; }
  basePlay(name);
};
// 잔잔한 배경 음악 (기본 꺼짐)
const Music = {
  timer: 0, step: 0,
  notes: [392, 440, 494, 587, 494, 440, 392, 330, 349, 392, 440, 392, 330, 294, 330, 0],
  start() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      if (!S || !S.music || !Sound.on) return;
      Sound.ensure(); if (!Sound.ctx) return;
      const f = this.notes[this.step % this.notes.length]; this.step++;
      if (f) Sound.tone(f, 0, 0.42, 'triangle', 0.035);
    }, 460);
  },
  stop() { if (this.timer) { clearInterval(this.timer); this.timer = 0; } },
};

// ---------------------------------------------------------------- 동물 반응
function animalEmote(i, kind) {
  const m = movers[i]; if (!m) return;
  m.emote = { kind, t0: performance.now() };
  m.react = performance.now();
}
function updateAnimalIdle(dt) {
  movers.forEach((m, i) => {
    m.idleT = (m.idleT || Math.random() * 3) - dt;
    if (m.idleT <= 0) {
      m.idleT = 2.5 + Math.random() * 4;
      const kinds = ['peck', 'look', 'wag', 'hop'];
      m.idleKind = kinds[Math.floor(Math.random() * kinds.length)];
      m.idleAnim = performance.now();
    }
  });
}
function animalOffset(m) {
  // 그리기 위치 보정: 폴짝, 쪼기
  let dy = 0, dx = 0, sq = 1;
  const nowT = performance.now();
  if (m.react) {
    const k = (nowT - m.react) / 520;
    if (k < 1) dy -= Math.sin(k * Math.PI) * 9; else m.react = 0;
  }
  if (m.idleAnim) {
    const k = (nowT - m.idleAnim) / 700;
    if (k < 1) {
      if (m.idleKind === 'hop') dy -= Math.sin(k * Math.PI) * 5;
      else if (m.idleKind === 'peck') dy += Math.sin(k * Math.PI) * 2;
      else if (m.idleKind === 'wag') dx += Math.sin(k * Math.PI * 4) * 1.2;
    }
  }
  return { dx, dy, sq };
}

// ---------------------------------------------------------------- 우리(울타리) 넓히기
function penStepCost(level) {
  return { coins: [20, 36, 60][level] || 60, wood: [4, 8, 12][level] || 12 };
}
function penLevelOf(name) { return (S && S.penGrow && S.penGrow[name]) ? S.penGrow[name] : 0; }
// 다음 단계로 넓힐 때 새로 생기는 칸들
function penExpansionTiles(level) {
  const L = D[layoutName];
  const before = grownPen(L.pen, level);
  const after = grownPen(L.pen, level + 1);
  const dir = (L.penSteps || [])[level];
  const tiles = [];
  if (!dir) return { dir, tiles, after };
  if (dir === 'east') {
    for (let y = before.y0 - 1; y <= before.y1 + 1; y++) tiles.push([before.x1 + 1, y], [before.x1 + 2, y]);
  } else if (dir === 'west') {
    for (let y = before.y0 - 1; y <= before.y1 + 1; y++) tiles.push([before.x0 - 1, y], [before.x0 - 2, y]);
  } else if (dir === 'south') {
    for (let x = before.x0 - 1; x <= before.x1 + 1; x++) tiles.push([x, before.y1 + 1], [x, before.y1 + 2]);
  } else if (dir === 'north') {
    for (let x = before.x0 - 1; x <= before.x1 + 1; x++) tiles.push([x, before.y0 - 1], [x, before.y0 - 2]);
  }
  const off = penOffset || [0, 0];
  return { dir, tiles: tiles.map(([x, y]) => [x + off[0], y + off[1]]), after };
}
function penExpandCheck() {
  const level = penLevel();
  if (level >= D.PEN_MAX_STEPS) return { ok: false, why: 'max' };
  const { tiles, after: expanded } = penExpansionTiles(level);
  const penOff = penOffset || [0, 0];
  const expandedPen = { x0: expanded.x0 + penOff[0], y0: expanded.y0 + penOff[1], x1: expanded.x1 + penOff[0], y1: expanded.y1 + penOff[1] };
  if (fenceHitsCustomers(expandedPen)) return { ok: false, why: 'blocked' };
  {
    const candidate = lyBox(lyPenObject(expandedPen, false));
    const scene = layoutScene({ reserveDecor: true });
    for (const other of scene) {
      if (other.id === 'pen') continue;
      if (lyConflict(candidate, other, 0)) return { ok: false, why: 'blocked' };
    }
  }
  for (const [x, y] of tiles) {
    const k = key(x, y);
    if (isCustomerRoute(x, y)) return { ok: false, why: 'blocked', tile: [x, y] };
    const tag = occupied.get(k);
    if (tag === 'plot' || tag === 'building' || tag === 'water' || tag === 'tree' || tag === 'rock' || tag === 'path') return { ok: false, why: 'blocked', tile: [x, y] };
    if (paintedGround(x, y) === 'water' || paintedGround(x, y) === 'field') return { ok: false, why: 'blocked', tile: [x, y] };
    if (isWildTile(x, y)) return { ok: false, why: 'wild', tile: [x, y] };
    const mb = mailboxTile(), pk = pickupTile();
    if ((x === mb[0] && y === mb[1]) || (x === pk[0] && y === pk[1])) return { ok: false, why: 'blocked', tile: [x, y] };
  }
  return { ok: true, tiles };
}
function penExpandCost() { return penStepCost(penLevel()); }
function penPlusTile() {
  const level = penLevel();
  const L = D[layoutName];
  const dir = (L.penSteps || [])[Math.min(level, D.PEN_MAX_STEPS - 1)];
  const pen = D.pen;
  if (dir === 'east') return [pen.x1 + 1, Math.round((pen.y0 + pen.y1) / 2)];
  if (dir === 'west') return [pen.x0 - 1, Math.round((pen.y0 + pen.y1) / 2)];
  if (dir === 'south') return [Math.round((pen.x0 + pen.x1) / 2), pen.y1 + 1];
  return [Math.round((pen.x0 + pen.x1) / 2), pen.y0 - 1];
}
let penBuildFx = null;
function doPenExpand() {
  const chk = penExpandCheck();
  if (!chk.ok) {
    Sound.play('nope');
    toast(chk.why === 'max' ? '울타리를 다 넓혔어요!' : chk.why === 'wild' ? '먼저 그 땅을 개간해요' : '그쪽으로는 넓힐 수 없어요');
    return false;
  }
  const cost = penExpandCost();
  if (S.coins < cost.coins || (S.wood || 0) < cost.wood) {
    Sound.play('nope');
    toast(formatMoney(cost.coins) + ' · 나무 ' + cost.wood + '개가 필요해요');
    return false;
  }
  const spot = penPlusTile();
  enqueueJob({
    type: 'expand', id: 'pen', tx: spot[0], ty: spot[1], action: 'build', dur: 1.1,
    apply() {
      const again = penExpandCheck();
      if (!again.ok) return;
      const c = penExpandCost();
      if (S.coins < c.coins || (S.wood || 0) < c.wood) return;
      S.coins -= c.coins; S.wood -= c.wood;
      S.penGrow[layoutName] = penLevel() + 1;
      D.pen = grownPen(D[layoutName].pen, penLevel());
      if (penOffset[0] || penOffset[1]) D.pen = { x0: D.pen.x0 + penOffset[0], y0: D.pen.y0 + penOffset[1], x1: D.pen.x1 + penOffset[0], y1: D.pen.y1 + penOffset[1] };
      rebuildWild();
      refreshGates();
      // 새 울타리가 농부가 서 있던 곳에 생기면 가까운 빈 칸으로 비켜서요
      if (!farmerWalkable(farmer.x, farmer.y)) {
        let best = null, bd = Infinity;
        for (let x = Math.round(farmer.x) - 3; x <= Math.round(farmer.x) + 3; x++)
          for (let y = Math.round(farmer.y) - 3; y <= Math.round(farmer.y) + 3; y++) {
            if (!farmerWalkable(x, y)) continue;
            const d = Math.hypot(x - farmer.x, y - farmer.y);
            if (d < bd) { bd = d; best = [x, y]; }
          }
        if (best) { farmer.x = best[0]; farmer.y = best[1]; }
      }
      penBuildFx = { t0: performance.now(), tiles: again.tiles };
      again.tiles.forEach(([x, y]) => burst(x, y, 'dust', 4));
      Sound.play('hammer');
      addFloat(spot[0], spot[1], '우리가 넓어졌어요!', '#fff4b8');
      confettiBurst(30);
      save(); refreshHud();
    },
  });
  return true;
}

// ---------------------------------------------------------------- 땅 꾸미기
let paintMode = false;
let paintSel = 'dirt';
const shakeTiles = new Map();
function paintBlockReason(x, y) {
  if (isCustomerRoute(x, y)) return 'customer';
  if (!inGrid(x, y) || x < -6 || x > 24 || y < -6 || y > 26) return 'outside';
  const k = key(x, y);
  const tag = occupied.get(k);
  if (tag === 'building' || tag === 'fence' || tag === 'tree' || tag === 'rock' || tag === 'water' || tag === 'customer') return 'occupied';
  if ((D.scenery || []).some(d => Math.round(d.x) === x && Math.round(d.y) === y && !( /deco_tree/.test(d.sprite) && isClearedTile(x, y) && !(S.stumps || []).includes(k) ))) return 'occupied';
  if ((D.decorSpots || []).some((d, i) => (S.decor || [])[i] && d[0] === x && d[1] === y)) return 'occupied';
  if (isFenceTile(x, y) || gateSet.has(k)) return 'occupied';
  if (insidePen(x, y)) return 'occupied';
  const mb = mailboxTile(), pk = pickupTile();
  if ((Math.abs(x - mb[0]) <= 0 && y === mb[1]) || (x === pk[0] && y === pk[1])) return 'occupied';
  if (isWildTile(x, y) && plotIndex[k] === undefined) return 'wild';
  const pi = plotIndex[k];
  if (pi !== undefined && !plotOwned(pi)) return 'wild';
  if (pi !== undefined && S.plots[pi] && S.plots[pi].crop) return 'crop';
  if (((S && S.stumps) || []).includes(k)) return 'occupied';
  for (const m of movers) if (Math.round(m.x - 0.5) === x && Math.round(m.y - 0.5) === y) return 'animal';
  return null;
}
function currentGroundType(x, y) {
  const k = key(x, y);
  const pi = plotIndex[k];
  if (pi !== undefined && plotOwned(pi)) return 'field';
  const g = paintedGround(x, y);
  if (g) return g;
  if (pathSet.has(k)) return 'dirt';
  if (flowerSet.has(k)) return 'flowers';
  return 'grass';
}
function paintTile(x, y, type) {
  refreshGates();
  const why = paintBlockReason(x, y);
  if (why) {
    if (why === 'customer') toast('손님이 다니는 길이에요. 그대로 두어요');
    shakeTiles.set(key(x, y), performance.now()); Sound.play('nope2'); return false;
  }
  const st = paintStore();
  const k = key(x, y);
  const before = currentGroundType(x, y);
  if (before === type) return false;
  const pi = plotIndex[k];
  const wasField = pi !== undefined && plotOwned(pi);
  if (type === 'field' && fieldHitsCustomers(x, y)) {
    toast('손님을 가리지 않게 다른 곳에 밭을 만들어요');
    shakeTiles.set(k, performance.now()); Sound.play('nope2'); return false;
  }
  if (type !== 'grass') {
    const isField = type === 'field' || type === 'water';
    const o = lyBox(lyObject('paint-new', isField ? 'field' : 'path', [], [[x, y]], [{ t: [x, y], kind: isField ? 'field' : 'path' }]));
    const scene = layoutScene({ reservePen: true, reserveDecor: true });
    const conflict = scene.some(other => {
      // 같은 칸에 칠한 땅은 새 종류로 바꿀 수 있어요.
      if (other.id === 'extra:' + k || other.id === 'paint:' + k) return false;
      if (!isField && other.type === 'path') return false;
      return !!lyConflict(o, other, 0);
    });
    if (conflict) {
      toast('다른 물건과 겹치지 않는 빈 땅에 꾸며요');
      shakeTiles.set(k, performance.now()); Sound.play('nope2'); return false;
    }
  }
  if (type === 'field') {
    if (totalPlotsOwned() >= D.MAX_PLOTS + 6) { toast('밭이 너무 많아요'); Sound.play('nope'); return false; }
    if (S.coins < GROUND_TYPES.field.cost) { toast('돈이 모자라요'); Sound.play('nope'); return false; }
  }
  const undo = { k, ground: st.ground[k] || null, field: !!st.fields[k], coins: 0 };
  if (wasField && type !== 'field') {
    if (pi >= basePlotCount) {
      delete st.fields[k];
      if (S.extraPlots && S.extraPlots[layoutName]) delete S.extraPlots[layoutName][k];
    } else {
      shakeTiles.set(k, performance.now()); Sound.play('nope2'); return false;
    }
  }
  if (type === 'field') {
    if (pi !== undefined && pi < basePlotCount) { shakeTiles.set(k, performance.now()); return false; }
    S.coins -= GROUND_TYPES.field.cost; undo.coins = -GROUND_TYPES.field.cost;
    st.fields[k] = true;
    delete st.ground[k];
  } else if (type === 'grass') {
    delete st.ground[k];
  } else {
    st.ground[k] = type;
  }
  st.undo.push(undo);
  if (st.undo.length > 40) st.undo.shift();
  rebuildPlots();
  refreshGates();
  burst(x, y, type === 'water' ? 'water' : 'dust', 5);
  Sound.play(type === 'water' ? 'splash' : 'pop');
  save(); refreshHud(); updatePaintUi();
  return true;
}
function undoPaint() {
  const st = paintStore();
  const u = st.undo.pop();
  if (!u) { Sound.play('nope2'); return; }
  {
    const [ux, uy] = u.k.split(',').map(Number);
    const restore = u.field ? 'field' : u.ground;
    if (restore === 'field' || restore === 'water' || restore === 'dirt' || restore === 'stone' || restore === 'sand' || restore === 'flowers') {
      const field = restore === 'field' || restore === 'water';
      const k = key(ux, uy);
      const o = lyBox(lyObject('undo', field ? 'field' : 'path', [], [[ux, uy]], [{ t: [ux, uy], kind: field ? 'field' : 'path' }]));
      const blocked = layoutScene({ reservePen: true, reserveDecor: true }).some(other => {
        if (other.id === 'extra:' + k || other.id === 'paint:' + k) return false;
        if (!field && other.type === 'path') return false;
        return !!lyConflict(o, other, 0);
      });
      if (blocked) {
        toast('지금은 다른 물건이 있어서 되돌릴 수 없어요');
        st.undo.push(u);
        Sound.play('nope2');
        return;
      }
    }
  }
  const [ux, uy] = u.k.split(',').map(Number);
  if (isCustomerRoute(ux, uy) || (u.field && fieldHitsCustomers(ux, uy))) {
    if (u.coins) S.coins -= u.coins;
    // 손님 길을 막는 꾸미기는 되살리지 않아요.
    save(); refreshHud(); updatePaintUi();
    return;
  }
  if (u.field) st.fields[u.k] = true; else delete st.fields[u.k];
  if (u.ground) st.ground[u.k] = u.ground; else delete st.ground[u.k];
  if (u.coins) S.coins -= u.coins;
  rebuildPlots();
  Sound.play('pop');
  save(); refreshHud(); updatePaintUi();
}
function buildPalette() {
  const pal = $('#palette'); if (!pal) return;
  restorePaletteControls();
  pal.innerHTML = '';
  Object.entries(GROUND_TYPES).forEach(([id, g]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pal' + (paintSel === id ? ' on' : ''); b.dataset.ground = id;
    b.innerHTML = '<img alt="" src="assets/tiles/' + g.tile + '.png"><span>' + g.name + '</span>' + (g.cost ? '<small>' + formatMoney(g.cost) + '</small>' : '');
    b.addEventListener('click', () => { paintSel = id; Sound.play('tap'); buildPalette(); });
    pal.appendChild(b);
  });
  if (paintMode) syncPaletteControls();
}
function updatePaintUi() {
  const pal = $('#palette'), pb = $('#paintBtn'), ub = $('#undoBtn'), pd = $('#paintDone');
  if (!pal) return;
  pal.hidden = !paintMode;
  ub.hidden = !paintMode; pd.hidden = !paintMode;
  syncPaletteControls();
  pb.classList.toggle('on', paintMode);
  pb.hidden = paintMode;
}
function setPaintMode(on) {
  paintMode = on;
  if (on) buildPalette();
  updatePaintUi();
  Sound.play('pop');
}

// ---------------------------------------------------------------- 길게 눌러 옮기기
const moveState = { active: false, kind: null, id: null, ox: 0, oy: 0, x: 0, y: 0, valid: false, tiles: [] };
function movableAt(x, y) {
  // 건물
  for (const b of D.buildings) {
    const [w, h] = buildingFoot(b);
    const tiles = footprintTiles(b.x, b.y, w, h);
    if (tiles.some(([tx, ty]) => tx === x && ty === y) || (Math.abs(b.x - x) <= 1 && Math.abs(b.y - y) <= 1 && y <= b.y + 1 && y >= b.y - 2)) {
      if (tiles.some(([tx, ty]) => tx === x && ty === y)) return { kind: 'building', id: b.id, x: b.x, y: b.y };
    }
  }
  const mb = mailboxTile(), pk = pickupTile();
  if (x === mb[0] && y === mb[1]) return { kind: 'mailbox', id: 'mailbox', x, y };
  if (x === pk[0] && y === pk[1]) return { kind: 'pickup', id: 'pickup', x, y };
  if (D.pen && x >= D.pen.x0 - 1 && x <= D.pen.x1 + 1 && y >= D.pen.y0 - 1 && y <= D.pen.y1 + 1) return { kind: 'pen', id: 'pen', x: D.pen.x0, y: D.pen.y0 };
  return null;
}
function moveFootprint(kind, id, x, y) {
  if (kind === 'building') {
    const b = D.buildings.find(b => b.id === id);
    const [w, h] = buildingFoot(b);
    return footprintTiles(x, y, w, h);
  }
  if (kind === 'pen') {
    const dx = x - D.pen.x0, dy = y - D.pen.y0;
    const out = [];
    for (let tx = D.pen.x0 - 1; tx <= D.pen.x1 + 1; tx++) for (let ty = D.pen.y0 - 1; ty <= D.pen.y1 + 1; ty++) out.push([tx + dx, ty + dy]);
    return out;
  }
  return [[x, y]];
}
let lyMoveCache = { sig: '', plan: null };
function lyMoveSignature(kind, id, x, y) {
  return JSON.stringify([layoutName, kind, id, x, y, D.buildings.map(b => [b.x, b.y]),
    mailboxTile(), pickupTile(), D.pen, D.plots.length, S.decor || [],
    S.layoutFix && S.layoutFix[layoutName], S.paint && S.paint[layoutName] && S.paint[layoutName].ground,
    S.cleared || [], S.stumps || [], S.paint && S.paint[layoutName] && S.paint[layoutName].fields,
    cam.baseOx, cam.baseOy, cam.baseScale]);
}
function lyInteractivePlan(kind, id, x, y) {
  if (!S || !IMG['assets/buildings/bld_house.png']) return null;
  if (kind === 'pickup' && delivery) return null;
  const sig = lyMoveSignature(kind, id, x, y);
  if (lyMoveCache.sig === sig) return lyMoveCache.plan;
  let plan = null;
  const tiles = moveFootprint(kind, id, x, y);
  let allowed = tiles.every(([tx, ty]) => tx >= -6 && tx <= 24 && ty >= -6 && ty <= 26);
  const ownTiles = new Set();
  if (kind === 'building') {
    const b = D.buildings.find(v => v.id === id);
    if (b) footprintTiles(b.x, b.y, ...buildingFoot(b)).forEach(t => ownTiles.add(key(t[0], t[1])));
  } else if (kind === 'pen') {
    moveFootprint('pen', 'pen', D.pen.x0, D.pen.y0).forEach(t => ownTiles.add(key(t[0], t[1])));
  } else {
    const t = kind === 'mailbox' ? mailboxTile() : pickupTile();
    ownTiles.add(key(t[0], t[1]));
  }
  // 아직 개간하지 않은 땅에는 놓지 않아요.
  if (allowed) allowed = tiles.every(([tx, ty]) => {
    const k = key(tx, ty);
    if (ownTiles.has(k)) return true;
    if (isWildTile(tx, ty)) return false;
    return !((S.stumps || []).includes(k));
  });
  if (allowed) {
    plan = lyDisplacementPlan(kind, id, x, y, { trimPaths: false });
    if (plan && tiles.some(([tx, ty]) => isCustomerRoute(tx, ty))) plan = null;
    if (plan) {
      // 바위는 물건을 옮겨서 없애지 않고 직접 캐도록 해요.
      const candidate0 = lyMovable(kind, id, x, y, true);
      if (layoutScene().some(o => o.type === 'rock' && lyHits(candidate0, o, 0))) plan = null;
    }
    if (plan) {
      const freed = new Set();
      Object.keys(plan.scenery).forEach(i => { const d = D.scenery[+i]; freed.add(key(Math.round(d.x), Math.round(d.y))); });
      Object.keys(plan.decor).forEach(i => { const d = D.decorSpots[+i]; freed.add(key(Math.round(d[0]), Math.round(d[1]))); });
      const scene = layoutScene();
      const candidate = lyMovable(kind, id, x, y, true);
      scene.filter(o => o.type === 'rock' && lyHits(candidate, o, 0)).forEach(o => o.tiles.forEach(t => freed.add(key(t[0], t[1]))));
      // 바위는 이미 차지한 칸이라 옮길 건물로 지워도 되는지 확인해요.
      const reachOwn = new Set([...ownTiles, ...freed]);
      const saved = new Map();
      freed.forEach(k => { if (occupied.has(k)) { saved.set(k, occupied.get(k)); occupied.delete(k); } });
      try {
        if (!reachabilityOk(kind, id, x, y, tiles, reachOwn)) plan = null;
      } finally {
        saved.forEach((v, k) => occupied.set(k, v));
      }
    }
  }
  lyMoveCache = { sig, plan };
  return plan;
}
function placementValid(kind, id, x, y) {
  if (placementValidBase(kind, id, x, y)) return true;
  return !!lyInteractivePlan(kind, id, x, y);
}
function placementValidBase(kind, id, x, y) {
  const tiles = moveFootprint(kind, id, x, y);
  const own = new Set();
  if (kind === 'building') {
    const b = D.buildings.find(b => b.id === id);
    const [w, h] = buildingFoot(b);
    footprintTiles(b.x, b.y, w, h).forEach(([tx, ty]) => own.add(key(tx, ty)));
  } else if (kind === 'pen') {
    moveFootprint('pen', 'pen', D.pen.x0, D.pen.y0).forEach(([tx, ty]) => own.add(key(tx, ty)));
  } else if (kind === 'mailbox') { const m = mailboxTile(); own.add(key(m[0], m[1])); }
  else { const m = pickupTile(); own.add(key(m[0], m[1])); }
  const route = kind === 'pickup' ? customerRouteAt([x, y]) : customerRoute();
  if (kind === 'pickup') {
    const pk = pickupTile();
    if ((x !== pk[0] || y !== pk[1]) && !relocatedCustomerRouteOk(x, y)) return false;
  }
  for (const [tx, ty] of tiles) {
    if (tx < -6 || tx > 24 || ty < -6 || ty > 26) return false;
    const k = key(tx, ty);
    if (route.some(t => t[0] === tx && t[1] === ty) || isCustomerRoute(tx, ty)) return false;
    if (own.has(k)) continue;
    const tag = occupied.get(k);
    if (tag && tag !== 'behind-tree' && !(kind === 'pen' && tag === 'decor')) return false;
    if (isWildTile(tx, ty) && plotIndex[k] === undefined) return false;
    if (paintedGround(tx, ty) === 'water') return false;
    if (kind !== 'pen' && (insidePen(tx, ty) || isFenceTile(tx, ty) || gateSet.has(k))) return false;
    if (!homeSet.has(k) && plotIndex[k] === undefined && !pathSet.has(k)) return false;
    if (pathSet.has(k) && kind !== 'pen') {
      // 손님이 다니는 길을 막지 않아요
      return false;
    }
    const mb = mailboxTile(), pk = pickupTile();
    if (kind !== 'mailbox' && tx === mb[0] && ty === mb[1]) return false;
    if (kind !== 'pickup' && tx === pk[0] && ty === pk[1]) return false;
    if (((S && S.stumps) || []).includes(k)) return false;
  }
  if (movedObjectHitsCustomers(kind, id, x, y, route)) return false;
  {
    const scene = layoutScene({ reservePen: true, reserveDecor: true });
    const oid = kind === 'building' ? 'b:' + id : kind;
    const ex = new Set([oid]);
    if (kind === 'pickup') ex.add('customer');
    const candidate = lyMovable(kind, id, x, y, true);
    if (candidate && lyPlaceConflicts(candidate, scene, ex)) return false;
  }
  return reachabilityOk(kind, id, x, y, tiles, own);
}
// 옮긴 뒤에도 입구에서 우편함, 밭, 우리 문에 갈 수 있어야 해요
function reachabilityOk(kind, id, x, y, tiles, own) {
  const blocked = new Set(tiles.map(t => key(t[0], t[1])));
  const walk = (tx, ty) => {
    const k = key(tx, ty);
    if (blocked.has(k) && !own.has(k)) return false;
    if (own.has(k) && !blocked.has(k)) {
      // 원래 자리는 비게 돼요
      if (isWildTile(tx, ty)) return false;
      return paintedGround(tx, ty) !== 'water';
    }
    return farmerWalkable(tx, ty) || (own.has(k) && blocked.has(k) && farmerWalkable(tx, ty));
  };
  const home = nearestWalkable(D.farmerHome.x, D.farmerHome.y) || [Math.round(D.farmerHome.x), Math.round(D.farmerHome.y)];
  const seen = new Set([key(home[0], home[1])]);
  const q = [home];
  while (q.length) {
    const [cx, cy] = q.shift();
    for (const [dx, dy] of DIRS4) {
      const nx = cx + dx, ny = cy + dy, nk = key(nx, ny);
      if (seen.has(nk) || !inGrid(nx, ny) || !walk(nx, ny)) continue;
      seen.add(nk); q.push([nx, ny]);
    }
  }
  const targets = [];
  const mb = mailboxTile();
  if (kind !== 'mailbox') targets.push(mb);
  D.plots.forEach((p, i) => { if (plotOwned(i)) targets.push(p); });
  const g = gateTile();
  if (kind === 'pen') {
    const dx = x - D.pen.x0, dy = y - D.pen.y0;
    targets.push([g[0] + dx, g[1] + dy]);
  } else targets.push(g);
  return targets.every(([tx, ty]) => {
    if (seen.has(key(tx, ty))) return true;
    return DIRS4.some(([dx, dy]) => seen.has(key(tx + dx, ty + dy)));
  });
}
let moveReturn = null;
const MOVE_RETURN_MS = 420;
function beginMoveReturn() {
  const { kind, id, x, y, ox, oy } = moveState;
  const bob = 6 + Math.sin(performance.now() / 160) * 1.5;
  const far = Math.hypot(x - ox, y - oy);
  moveReturn = { kind, id, dx: x - ox, dy: y - oy, lift: bob, ox, oy, start: performance.now(), duration: far > 0 ? MOVE_RETURN_MS + Math.min(180, far * 20) : 220 };
}
function startMove(obj) {
  moveReturn = null;
  moveState.active = true; moveState.kind = obj.kind; moveState.id = obj.id;
  moveState.ox = obj.x; moveState.oy = obj.y; moveState.x = obj.x; moveState.y = obj.y;
  moveState.valid = true;
  $('#moveCancel').hidden = false;
  Sound.play('pop');
  if (navigator.vibrate) try { navigator.vibrate(30); } catch (e) {}
}
function cancelMove() {
  if (moveState.active) beginMoveReturn();
  moveState.active = false;
  $('#moveCancel').hidden = true;
  Sound.play('plop');
}
function lyFarmerBlockedAfterMove() {
  if (!farmer.ready) return false;
  const f = lyFarmerAt(farmer.x, farmer.y);
  return layoutScene().some(o => (o.type === 'solid' || o.type === 'pickup' || o.type === 'scenery') &&
    o.rects.some(r => lyHit(f.rects[0], r, 0)));
}

function dropMove() {
  if (!moveState.active) return;
  const { kind, id, x, y, ox, oy, valid } = moveState;
  moveState.active = false;
  $('#moveCancel').hidden = true;
  if (!valid || (x === ox && y === oy)) { beginMoveReturn(); Sound.play('plop'); return; }
  const displacement = placementValidBase(kind, id, x, y) ? null : lyInteractivePlan(kind, id, x, y);
  if (displacement) lyCommitDisplacement(displacement);
  lyMoveCache = { sig: '', plan: null };
  const pl = placesStore();
  if (kind === 'building') {
    const b = D.buildings.find(b => b.id === id);
    pl[id] = [x, y];
    b.x = x; b.y = y;
  } else if (kind === 'mailbox') pl.mailbox = [x, y];
  else if (kind === 'pickup') pl.pickup = [x, y];
  else if (kind === 'pen') {
    const dx = x - ox, dy = y - oy;
    pl.pen = [(pl.pen ? pl.pen[0] : 0) + dx, (pl.pen ? pl.pen[1] : 0) + dy];
    movers.length = 0;
  }
  applySavedPlaces();
  rebuildWild();
  refreshGates();
  burst(x, y, 'dust', 10);
  squashAt('move:' + id);
  Sound.play('thud');
  if (lyFarmerBlockedAfterMove()) lyPlaceFarmerSafely();
  save();
}
function drawMoveOverlay() {
  if (!moveState.active) return;
  const tiles = moveFootprint(moveState.kind, moveState.id, moveState.x, moveState.y);
  const s = view.scale;
  tiles.forEach(([x, y]) => {
    const c = tileCenter(x, y);
    ctx.fillStyle = moveState.valid ? 'rgba(70, 220, 60, 0.62)' : 'rgba(235, 60, 50, 0.62)';
    ctx.strokeStyle = moveState.valid ? '#1f8f2a' : '#a3201a';
    ctx.lineWidth = Math.max(2, 1.5 * s);
    ctx.beginPath();
    ctx.moveTo(sx(c.x - TW / 2), sy(c.y)); ctx.lineTo(sx(c.x), sy(c.y - TH / 2));
    ctx.lineTo(sx(c.x + TW / 2), sy(c.y)); ctx.lineTo(sx(c.x), sy(c.y + TH / 2));
    ctx.closePath(); ctx.fill(); ctx.stroke();
  });
}

// ---------------------------------------------------------------- 우편함 편지 주문
const CUSTOMERS = D.customers || [];
const MAIL_PRICE_BASE = { carrot: 2, tomato: 3, corn: 3, strawberry: 4, potato: 4, pumpkin: 5, egg: 3, duck_egg: 3, wool: 4, truffle: 5, milk: 4 };
function dayKey(t = now()) { const d = new Date(t); return d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate(); }
// 오늘의 가격: 손님과 날짜에 따라 조금씩 달라져요
function todayPrice(id, customer, t = now()) {
  const base = MAIL_PRICE_BASE[id] || 2;
  const ci = (D.customers || []).findIndex(c => c.id === customer) + 1;
  const h = hash2(ci * 31 + id.charCodeAt(0) * 3 + id.charCodeAt(id.length - 1) + id.length * 3, dayKey(t));
  let p = base;
  if (h > 0.72) p = base + 1;
  else if (h < 0.2 && base - 1 > itemInfo(id).sell) p = base - 1;
  return Math.max(1, p);
}
function mathLevel() { return (S && S.math) || 'easy'; }
function letterItems() { return unlockedItems(); }

// 난이도에 맞춰 편지 내용을 만들어요
function makeLetter(rng = Math.random) {
  const level = mathLevel();
  const items = letterItems();
  if (!items.length) return null;
  const cust = CUSTOMERS[Math.floor(rng() * CUSTOMERS.length)] || { id: 'grandma', name: '할머니' };
  let types = 1;
  if (level === 'normal') types = Math.min(2, items.length);
  if (level === 'hard') types = Math.min(items.length, rng() < 0.5 ? 3 : 2);
  const pool = items.slice();
  const need = {};
  const prices = {};
  for (let i = 0; i < types; i++) {
    const it = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    need[it.id] = 1;
    prices[it.id] = todayPrice(it.id, cust.id);
  }
  const ids = Object.keys(need);
  const maxTotal = level === 'easy' ? 10 : level === 'normal' ? 20 : 100;
  // 수량 정하기
  if (level === 'easy') {
    const cheap = items.filter(it => todayPrice(it.id, cust.id) <= 3);
    const progress = S ? (S.deliveries || 0) : 0;
    if (cheap.length >= 2 && rng() < 0.55) {
      ids.forEach(k => { delete need[k]; delete prices[k]; });
      ids.length = 0;
      const cp = cheap.slice();
      for (let i = 0; i < 2; i++) {
        const it = cp.splice(Math.floor(rng() * cp.length), 1)[0];
        need[it.id] = 1 + Math.floor(rng() * 2);
        prices[it.id] = todayPrice(it.id, cust.id);
        ids.push(it.id);
      }
      while (ids.reduce((a, k) => a + need[k] * prices[k], 0) > 10) {
        const k = ids.find(k => need[k] > 1);
        if (!k) break;
        need[k]--;
      }
    } else {
      let id = ids[0];
      // 쉬움에서 비싼 물건은 한 가지만 주문해요
      const p = prices[id];
      const maxQ = Math.max(1, Math.min(progress >= 3 ? 6 : 4, Math.floor(maxTotal / p)));
      const minQ = Math.min(2, maxQ);
      need[id] = minQ + Math.floor(rng() * Math.max(1, maxQ - minQ + 1));
    }
  } else {
    ids.forEach(id => { need[id] = 1 + Math.floor(rng() * (level === 'hard' ? 4 : 3)); });
  }
  let guard = 0;
  const total = () => ids.reduce((a, id) => a + prices[id] * need[id], 0);
  while (total() > maxTotal && guard++ < 30) {
    const id = ids[Math.floor(rng() * ids.length)];
    if (need[id] > 1) need[id]--; else break;
  }
  S.mail.seq = (S.mail.seq || 1) + 1;
  return { id: 'L' + S.mail.seq, customer: cust.id, need, prices, at: now(), state: 'letter' };
}
function mailCount() { return S.mail.letters.length + S.mail.accepted.length; }
function mailCatchUp(t = now()) {
  if (!S || !S.mail) return;
  if (!S.mail.nextAt) { S.mail.nextAt = t + 8000; }
  let guard = 0;
  let added = false;
  while (t >= S.mail.nextAt && guard++ < 20) {
    if (mailCount() < D.LETTER_MAX) {
      const L = makeLetter();
      if (L) { S.mail.letters.push(L); added = true; }
    }
    S.mail.nextAt += D.LETTER_INTERVAL * 1000;
  }
  if (t >= S.mail.nextAt) {
    const step = D.LETTER_INTERVAL * 1000;
    S.mail.nextAt += (Math.floor((t - S.mail.nextAt) / step) + 1) * step;
  }
  if (added) { Sound.play('chime'); save(); }
}
function letterText(L) {
  return Object.entries(L.need).map(([id, q]) => itemInfo(id).name + ' ' + q + '개').join(', ') + ' 주세요!';
}
function speak(text) {
  try {
    if (!Sound.on || !window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ko-KR'; u.rate = 0.95;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch (e) {}
}
const COUNT_WORDS = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
function countWord(n) { return COUNT_WORDS[n] || String(n); }

function customerImg(id, kind) {
  const base = 'assets/customers/customer_' + id;
  if (kind === 'happy') return IMG[base + '_happy.png'] ? base + '_happy.png' : base + '_portrait.png';
  return IMG[base + '_portrait.png'] ? base + '_portrait.png' : base + '_happy_s.png';
}
function priceTagHtml(id, price) {
  return '<span class="price-tag">' + moneyIcon('bill_1000') + formatMoney(price) + '</span>';
}
function needsHtml(L, showHave) {
  return '<div class="letter-needs">' + Object.entries(L.need).map(([id, q]) => {
    const it = itemInfo(id);
    const have = Math.min(q, S.inv[id] || 0);
    return '<div class="need-big"><img class="item" alt="" src="' + it.img + '"><b>×' + q + '</b>' +
      priceTagHtml(id, L.prices[id]) + (showHave ? '<span>' + have + '/' + q + '</span>' : '') + '</div>';
  }).join('') + '</div>';
}

let openLetterId = null;
function openMailbox() {
  if (typeof delivery !== 'undefined' && delivery && delivery.phase === 'payment') { openPayment(); return; }
  Sound.play('pop');
  const m = $('#modal'); m.hidden = false; m.dataset.kind = 'mail';
  renderModal();
}
function renderMail() {
  const title = $('#modalTitle'); const body = $('#modalBody');
  title.textContent = '우편함';
  if (openLetterId) {
    const L = S.mail.letters.find(l => l.id === openLetterId);
    if (L) {
      body.innerHTML = '<div class="letter letter-anim"><img class="letter-paper" alt="" src="assets/mail/b11_letter_open.png"><div class="letter-from"><img alt="" src="' + customerImg(L.customer) + '"><b>' +
        ((CUSTOMERS.find(c => c.id === L.customer) || {}).name || '') + '의 편지</b></div>' +
        needsHtml(L, false) + '<div class="letter-text">' + letterText(L) + '</div>' +
        '<div class="letter-price-note">오늘 편지의 가격이에요 · 바로 팔기보다 돈을 더 받아요</div>' +
        '<div class="letter-thanks"><span class="thanks-label">고마워요</span><span><img alt="" src="assets/ui/ui_star.png">별 1</span><span><img class="b14-icon heart-pixel" alt="" src="assets/ui/ui_heart.png">하트 1</span>' +
        (thanksWood() ? '<span><img alt="" src="assets/wild/obj_wood_log.png">나무 1</span>' : '') + '</div>' +
        '<div class="letter-actions"><button type="button" class="card-btn" data-accept="' + L.id + '">좋아요, 준비할게요</button>' +
        '<button type="button" class="card-btn" data-decline="' + L.id + '">다음에 할게요</button></div></div>';
      speak(letterText(L));
      return;
    }
    openLetterId = null;
  }
  let h = '<div class="mail-list">';
  if (!S.mail.letters.length && !S.mail.accepted.length) h += '<div class="empty">아직 편지가 없어요.<br>조금만 기다리면 편지가 와요!</div>';
  S.mail.letters.forEach(L => {
    h += '<div class="mail-card"><img class="who" alt="" src="' + customerImg(L.customer) + '"><div><img class="letter-icon" alt="" src="assets/mail/b11_letter_closed.png"> 새 편지</div>' +
      '<button type="button" class="card-btn" data-openletter="' + L.id + '">편지 열기</button></div>';
  });
  S.mail.accepted.forEach(L => {
    const ready = Object.entries(L.need).every(([id, q]) => (S.inv[id] || 0) >= q);
    h += '<div class="mail-card ' + (ready ? 'ready' : '') + '"><img class="who" alt="" src="' + customerImg(L.customer) + '">' +
      Object.entries(L.need).map(([id, q]) => { const have = Math.min(q, S.inv[id] || 0); return '<div class="row ' + (have < q ? 'lack' : '') + '"><img alt="" src="' + itemInfo(id).img + '"><b>' + have + '/' + q + '</b>' + priceTagHtml(id, L.prices[id]) + '</div>'; }).join('') +
      '<button type="button" class="card-btn" data-ready="' + L.id + '" ' + (ready && !delivery ? '' : 'disabled') + '>' + (ready ? '준비 완료' : '모으는 중') + '</button>' +
      '<button type="button" class="card-btn" data-decline="' + L.id + '">접어두기</button></div>';
  });
  h += '</div>';
  // 남는 물건은 작게 바로 팔 수 있어요
  const extra = Object.keys(S.inv).filter(k => S.inv[k] > 0);
  if (extra.length) h += '<div class="letter-actions"><button type="button" class="subtle-btn" id="quickSell">남는 물건 팔기</button></div>';
  body.innerHTML = h;
}

// ---------------------------------------------------------------- 수학 문제
function makeChoices(answer, rng = Math.random) {
  const set = new Set([answer]);
  const deltas = mathLevel() === 'hard' ? [1, -1, 2, -2, 3, -3, 10, -10] : [1, -1, 2, -2, 3, -3];
  let guard = 0;
  while (set.size < 3 && guard++ < 40) {
    const d = deltas[Math.floor(rng() * deltas.length)];
    const v = answer + d;
    if (v >= 0 && v !== answer) set.add(v);
  }
  const arr = [...set];
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}
// 주문 하나에 수학 문제 하나
function makeMathProblem(L, rng = Math.random) {
  const level = mathLevel();
  const ids = Object.keys(L.need);
  const totalCount = ids.reduce((a, id) => a + L.need[id], 0);
  const totalPrice = ids.reduce((a, id) => a + L.need[id] * L.prices[id], 0);
  let kind;
  if (ids.length >= 2 && rng() < 0.4) kind = 'sum';
  else if (rng() < 0.5) kind = 'pack';
  else kind = 'pay';
  if (kind === 'sum') return sumProblem(L, rng);
  if (kind === 'pack') {
    const id = ids[0];
    return { kind, id, answer: L.need[id] };
  }
  return payProblem(L, rng);
}
function sumProblem(L, rng = Math.random) {
  const ids = Object.keys(L.need);
  const answer = ids.reduce((a, id) => a + L.need[id], 0);
  return { kind: 'sum', answer, choices: makeChoices(answer, rng), parts: ids.map(id => L.need[id]) };
}
// 한 가지 물건만 주문했을 때: 쉬움은 세어 담기만 하고, 보통부터 작은 계산을 해요.
function singleCountProblem(L, rng = Math.random) {
  const id = Object.keys(L.need)[0];
  const q = L.need[id];
  const level = mathLevel();
  let op = '+', n = 1 + Math.floor(rng() * 2);
  if (level === 'hard') {
    if (rng() < 0.5) { op = '×'; n = 2; }
    else if (q >= 2 && rng() < 0.5) { op = '-'; n = 1 + Math.floor(rng() * Math.min(3, q - 1)); }
    else n = 3 + Math.floor(rng() * 3);
  } else if (q >= 2 && rng() < 0.5) {
    op = '-'; n = 1;
  }
  const answer = op === '-' ? q - n : op === '×' ? q * n : q + n;
  return { kind: 'single', id, q, op, n, answer, choices: makeChoices(answer, rng) };
}
function singleQuestionText(P) {
  return P.op === '-' ? P.n + '개를 덜어 내면 몇 개 남을까?' :
    P.op === '×' ? '똑같은 상자가 두 개면 모두 몇 개일까?' :
    P.n + '개 더 있으면 몇 개일까?';
}
function payProblem(L, rng = Math.random) {
  const ids = Object.keys(L.need);
  const totalPrice = ids.reduce((a, id) => a + L.need[id] * L.prices[id], 0);
  return { kind: 'pay', answer: totalPrice, choices: makeChoices(totalPrice, rng), groups: ids.map(id => ({ id, q: L.need[id], price: L.prices[id] })) };
}
// 돈은 계산한 금액만 받아요. 감사 선물은 나무 한 개로, 세 번마다 받아요.
function thanksWood() { return ((S.deliveries || 0) + 1) % 3 === 0 ? 1 : 0; }
function customerName(id) { return (CUSTOMERS.find(c => c.id === id) || {}).name || '손님'; }

let delivery = null; // { letter, problem, tries, packed, phase }
function showDelivery() {
  const m = $('#modal'); m.hidden = false; m.dataset.kind = 'deliver';
  renderDelivery();
}
function startDelivery(id) {
  const L = S.mail.accepted.find(l => l.id === id);
  if (!L || delivery) return;
  if (!Object.entries(L.need).every(([k, q]) => (S.inv[k] || 0) >= q)) return;
  const first = Object.keys(L.need)[0];
  delivery = {
    letter: L, problem: { kind: 'pack', id: first, answer: L.need[first] },
    tries: 0, packed: {}, phase: 'pack', packIndex: 0, customer: null,
    bonus: true, locked: false, msg: ''
  };
  showDelivery();
}
function dismissModal() {
  const m = $('#modal');
  if (delivery && m.dataset.kind === 'deliver') {
    if (delivery.phase === 'payment') {
      // 손님은 기다렸다가 우편함이나 편지 버튼으로 다시 볼 수 있어요
      toast('손님이 기다리고 있어요. 편지 버튼을 눌러 주세요');
    } else if (delivery.phase === 'pack' || delivery.phase === 'question') {
      delivery = null;
      toast('주문을 잠깐 멈췄어요. 다시 준비할 수 있어요');
    }
  }
  closeModal();
}
function renderDelivery() {
  const m = $('#modal'); if (m.hidden || m.dataset.kind !== 'deliver' || !delivery) return;
  if (delivery.phase === 'payment' && delivery.problem.kind === 'change') { renderChange(); return; }
  const body = $('#modalBody'); const title = $('#modalTitle');
  const L = delivery.letter;
  const P = delivery.problem;
  if (delivery.phase === 'pack') {
    title.textContent = '상자에 담기';
    const id = P.id;
    const have = S.inv[id] || 0;
    const packed = delivery.packed[id] || 0;
    const ids = Object.keys(L.need);
    // 필요한 개수보다 하나 더 보여 주고, 너무 많이 넣으면 다시 나와요
    const showCount = Math.min(have, P.answer + 1);
    let items = '';
    for (let i = packed; i < showCount; i++) {
      items += '<button type="button" data-pack="' + id + '" aria-label="' + itemInfo(id).name + ' 담기"><img alt="" draggable="false" src="' + itemInfo(id).img + '"></button>';
    }
    let packedHtml = '';
    ids.forEach(k => {
      const n = delivery.packed[k] || 0;
      for (let i = 0; i < n; i++) packedHtml += '<img alt="" src="' + itemInfo(k).img + '"' + (k === id && i === n - 1 ? ' class="just-packed"' : '') + '>';
    });
    const steps = ids.length > 1 ? '<div class="pack-steps">' + ids.map((k, i) =>
      '<span class="' + (i === delivery.packIndex ? 'on' : '') + '"><img alt="" src="' + itemInfo(k).img + '">' + (delivery.packed[k] || 0) + '/' + L.need[k] + '</span>').join('') + '</div>' : '';
    body.innerHTML = '<div class="letter pack-letter">' +
      '<div class="letter-from pack-from"><img alt="" src="' + customerImg(L.customer) + '"><div class="letter-text">' + customerName(L.customer) + ': ' + letterText(L) + '</div></div>' +
      '<div class="pack-instruction">' + itemInfo(id).name + ' <b>' + P.answer + '개</b>를 눌러서 담거나 상자로 끌어요</div>' + steps +
      '<div class="pack-area"><div class="pack-items">' + items + '</div>' +
      '<div class="pack-crate' + (Object.keys(L.need).every(k => (delivery.packed[k] || 0) >= L.need[k]) ? ' pack-complete' : '') + '" id="packCrate"><div class="packed-items">' + packedHtml + '</div><img class="crate-img" alt="" src="assets/mail/' + (Object.keys(L.need).every(k => (delivery.packed[k] || 0) >= L.need[k]) ? 'crate_full' : 'crate_empty') + '.png">' +
      (Object.keys(L.need).every(k => (delivery.packed[k] || 0) >= L.need[k]) ? '' : '<img class="crate-img crate-front" alt="" src="assets/mail/crate_front.png">') +
      '</div></div>' +
      '<div class="pack-counter"><div class="pack-count" id="packCount">' + (packed ? countWord(packed) + '!' : '0') + '</div><div class="pack-fraction">' + packed + ' / ' + P.answer + '</div></div>' +
      '<div class="math-msg" id="packMsg">' + (delivery.msg || '') + '</div></div>';
    return;
  }
  if (delivery.phase === 'question' || delivery.phase === 'payment') {
    const hard = mathLevel() === 'hard';
    let q = '', visual = '';
    if (P.kind === 'sum') {
      title.textContent = '모두 몇 개일까?';
      q = P.parts.join(' + ') + ' = ' + (delivery.reveal ? P.answer : '?');
      let n = 0;
      visual = '<div class="sum-visual">' + Object.entries(L.need).map(([id, qty]) =>
        '<div class="sum-group">' + Array.from({ length: qty }, () => {
          n++;
          return '<span class="count-item" style="--n:' + n + '"><img alt="" src="' + itemInfo(id).img + '"><b>' + n + '</b></span>';
        }).join('') + '</div>').join('<b class="plus">+</b>') + '</div>';
    } else if (P.kind === 'single') {
      title.textContent = singleQuestionText(P);
      q = '<span class="pay-part"><img alt="" src="' + itemInfo(P.id).img + '"></span>' +
        '<span>' + P.q + ' ' + P.op + ' ' + P.n + ' = ' + (delivery.reveal ? P.answer : '?') + '</span>';
      const item = (extra = '') => '<span class="count-item ' + extra + '" style="--n:1"><img alt="" src="' + itemInfo(P.id).img + '"><b></b></span>';
      let first = '', second = '';
      for (let i = 0; i < P.q; i++) first += item(P.op === '-' && i >= P.q - P.n ? 'taken-away' : '');
      if (P.op !== '-') for (let i = 0; i < (P.op === '×' ? P.q : P.n); i++) second += item();
      visual = '<div class="sum-visual"><div class="sum-group single-group">' + first + '</div>' +
        (second ? '<b class="plus">+</b><div class="sum-group single-group">' + second + '</div>' : '') + '</div>';
    } else if (P.kind === 'change') {
      title.textContent = '거스름돈은 얼마일까?';
      q = '<span class="big-coin">' + paidBillsHtml(P) + '</span>';
      visual = coinGroupsHtml(L);
    } else {
      title.textContent = '얼마 받으면 될까?';
      q = P.groups.map(g => '<span class="pay-part"><img alt="" src="' + itemInfo(g.id).img + '">' + formatMoney(g.price) + ' × ' + g.q + '개</span>').join('<span class="plus">+</span>');
      visual = coinGroupsHtml(L);
    }
    let answers;
    if (hard && P.kind !== 'sum' && P.kind !== 'single') {
      const typedValue = delivery.typed ? Number(delivery.typed) : (delivery.reveal ? P.answer : null);
      answers = '<div class="num-show" id="numShow">' + (typedValue === null ? '<span class="unit-hint">천 원 단위로 입력해요</span>' : formatMoney(typedValue)) + '</div><div class="numpad">' +
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => '<button type="button" data-digit="' + n + '">' + n + '</button>').join('') +
        '<button type="button" data-digit="del" aria-label="지우기"><img class="b14-icon" alt="" src="assets/ui/ui_backspace.png"><span>지움</span></button><button type="button" data-digit="ok">확인</button></div>';
    } else {
      answers = '<div class="answers ' + (P.kind === 'pay' ? 'money-answers' : '') + '">' + P.choices.map(c => '<button type="button" data-answer="' + c + '" class="' + (delivery.reveal && c === P.answer ? 'correct' : '') + '">' + (P.kind === 'pay' ? formatMoney(c) : c) + '</button>').join('') + '</div>';
    }
    const showVisual = (P.kind !== 'sum' && !(P.kind === 'single' && hard)) || delivery.hint || delivery.reveal || mathLevel() === 'easy';
    body.innerHTML = '<div class="letter math-letter ' + (delivery.reveal ? 'revealing' : '') + '">' +
      '<div class="letter-from math-customer"><img alt="" src="' + customerImg(L.customer, delivery.phase === 'payment' ? 'happy' : 'portrait') + '"><b>' +
      (delivery.phase === 'payment' ? customerName(L.customer) + '에게 오늘의 가격을 알려 줘요' : customerName(L.customer) + '에게 줄 상자') + '</b></div>' +
      '<div class="math-q">' + q + '</div>' +
      '<div class="math-visual-wrap">' + (showVisual ? visual : '<button type="button" class="subtle-btn" data-hint="1">힌트 보기</button>') + '</div>' +
      answers +
      '<div class="math-msg" id="mathMsg">' + (delivery.msg || '') + '</div></div>';
  }
}
function coinGroupsHtml(L) {
  let n = 0;
  const total = Object.entries(L.need).reduce((a, [id, q]) => a + q * L.prices[id], 0);
  const compact = total > 16 || Object.keys(L.need).length > 2 && total > 10;
  return '<div class="math-visual' + (compact ? ' compact-money' : '') + '">' + Object.entries(L.need).map(([id, q]) => {
    let groups = '';
    for (let i = 0; i < q; i++) {
      if (compact) {
        groups += '<span class="coin-unit compact-money-unit count-bill" style="--n:' + (++n) + '">' +
          moneyIcon('stack_of_bills') + '<b>' + formatMoney(L.prices[id]) + '</b></span>';
      } else {
        groups += '<span class="coin-unit"><span class="coins">' +
          Array.from({ length: L.prices[id] }, () => '<span class="bill-mini-count count-bill" style="--n:' + (++n) + '" title="1천원">' +
            moneyIcon('bill_1000', 'count-coin') + '<b>1</b></span>').join('') + '</span></span>';
      }
    }
    return '<div class="coin-row"><div class="coin-label"><img alt="" src="' + itemInfo(id).img + '"><b>' + itemInfo(id).name + ' ' + q + '개</b>' + priceTagHtml(id, L.prices[id]) + '</div><div class="coin-units">' + groups + '</div></div>';
  }).join('') + '</div>';
}
function continueAfterQuestion(d) {
  if (delivery !== d) return;
  d.tries = 0; d.hint = false; d.reveal = false; d.msg = ''; d.typed = ''; d.locked = false;
  if (d.phase === 'question') beginCustomerVisit();
  else if (d.phase === 'payment') {
    if (d.problem.kind === 'pay') {
      const change = makeChangeProblem(d.problem.answer);
      if (change) {
        d.problem = change; d.given = 0;
        showDelivery();
        speak('거스름돈은 얼마일까요?');
        return;
      }
    }
    closeModal();
    finishDeliveryPay();
  }
}
function answerMath(v) {
  if (!delivery || delivery.locked || (delivery.phase !== 'question' && delivery.phase !== 'payment')) return;
  const d = delivery;
  if (v === d.problem.answer) {
    Sound.play('fanfare'); confettiBurst(50);
    d.locked = true; d.reveal = true;
    d.msg = '정답이에요! 잘했어요';
    document.querySelectorAll('#modalBody [data-answer]').forEach(b => { if (+b.dataset.answer === v) b.classList.add('correct'); });
    const msg = $('#mathMsg'); if (msg) msg.textContent = d.msg;
    setTimeout(() => continueAfterQuestion(d), 650);
  } else {
    d.tries++;
    Sound.play('nope2');
    d.hint = true; d.typed = '';
    if (d.tries >= 2) {
      const isMoney = d.problem.kind === 'pay' || d.problem.kind === 'change';
      const shown = isMoney ? formatMoney(d.problem.answer) : String(d.problem.answer);
      d.msg = '같이 세어 봐요. 답은 ' + shown + '이에요!';
      if (d.problem.kind !== 'change') d.bonus = false;
      d.locked = true; d.reveal = true;
      speak('답은 ' + shown + '이에요');
      const countStep = Math.min(150, 1400 / Math.max(1, d.problem.answer));
      for (let i = 0; i < Math.min(d.problem.answer, 12); i++) setTimeout(() => { if (delivery === d) Sound.play('pop'); }, i * countStep);
      setTimeout(() => continueAfterQuestion(d), d.problem.kind === 'change' ? 3200 : 2400);
    } else {
      d.msg = '다시 해볼까?';
      speak('다시 해볼까?');
    }
    renderDelivery();
  }
}
function afterPacking(d) {
  if (delivery !== d || d.phase !== 'pack') return;
  const L = d.letter;
  d.msg = ''; d.locked = false;
  if (Object.keys(L.need).length >= 2) {
    d.phase = 'question'; d.problem = sumProblem(L);
    showDelivery();
    speak('모두 몇 개일까?');
  } else if (mathLevel() !== 'easy') {
    d.phase = 'question'; d.problem = singleCountProblem(L);
    showDelivery();
    speak(singleQuestionText(d.problem));
  } else beginCustomerVisit();
}
function packOne(id) {
  if (!delivery || delivery.phase !== 'pack') return;
  const d = delivery;
  const P = d.problem;
  if (id !== P.id) return;
  const packed = d.packed[id] || 0;
  if (packed >= P.answer) {
    d.msg = '충분히 담았어요! 이 ' + itemInfo(id).name + '은 바구니로 돌아가요';
    // 받침에 따른 조사
    d.msg = '충분히 담았어요! 하나만 바구니로 돌아갈게요';
    Sound.play('plop');
    renderDelivery();
    const c = $('#packCrate');
    if (c) {
      c.classList.add('hop');
      const extra = document.createElement('img');
      extra.src = itemInfo(id).img; extra.alt = ''; extra.className = 'pack-reject';
      c.appendChild(extra);
      setTimeout(() => extra.remove(), 800);
    }
    schedulePackAdvance(d, 1100);
    return;
  }
  if ((S.inv[id] || 0) <= packed) return;
  d.packed[id] = packed + 1;
  d.msg = '';
  Sound.play('pop');
  speak(countWord(packed + 1));
  const done = d.packed[id] >= P.answer;
  if (done) d.locked = true;
  renderDelivery();
  if (done) schedulePackAdvance(d, 950);
}
function schedulePackAdvance(d, delay) {
  clearTimeout(d.packTimer);
  d.packTimer = setTimeout(() => {
    if (delivery !== d || d.phase !== 'pack') return;
    const ids = Object.keys(d.letter.need);
    if (d.packIndex + 1 < ids.length) {
      d.packIndex++;
      const id = ids[d.packIndex];
      d.problem = { kind: 'pack', id, answer: d.letter.need[id] };
      d.locked = false; d.msg = '';
      renderDelivery();
    } else afterPacking(d);
  }, delay);
}

// 상자로 끌어다 담기
let packDrag = null;
let suppressPackClick = false;
function bindPackDrag() {
  const body = $('#modalBody');
  body.addEventListener('pointerdown', ev => {
    const b = ev.target.closest('[data-pack]');
    if (!b || !delivery || delivery.phase !== 'pack') return;
    packDrag = { id: b.dataset.pack, x: ev.clientX, y: ev.clientY, ghost: null, pointer: ev.pointerId };
  });
  window.addEventListener('pointermove', ev => {
    if (!packDrag || ev.pointerId !== packDrag.pointer) return;
    if (!packDrag.ghost && Math.hypot(ev.clientX - packDrag.x, ev.clientY - packDrag.y) > 10) {
      const g = document.createElement('img');
      g.src = itemInfo(packDrag.id).img; g.alt = ''; g.className = 'pack-ghost';
      document.body.appendChild(g); packDrag.ghost = g;
    }
    if (packDrag.ghost) {
      packDrag.ghost.style.left = ev.clientX + 'px';
      packDrag.ghost.style.top = ev.clientY + 'px';
      const c = $('#packCrate');
      if (c) {
        const r = c.getBoundingClientRect();
        c.classList.toggle('drop-hover', ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom);
      }
    }
  });
  const end = ev => {
    if (!packDrag || ev.pointerId !== packDrag.pointer) return;
    const dr = packDrag; packDrag = null;
    if (!dr.ghost) return;
    dr.ghost.remove();
    suppressPackClick = true;
    setTimeout(() => { suppressPackClick = false; }, 350);
    const c = $('#packCrate');
    if (c) {
      c.classList.remove('drop-hover');
      const r = c.getBoundingClientRect();
      if (ev.type === 'pointerup' && ev.clientX >= r.left - 12 && ev.clientX <= r.right + 12 && ev.clientY >= r.top - 12 && ev.clientY <= r.bottom + 12) packOne(dr.id);
    }
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  body.addEventListener('click', ev => {
    if (suppressPackClick && ev.target.closest('[data-pack]')) { ev.stopImmediatePropagation(); ev.preventDefault(); }
  }, true);
}

// 손님이 걸어와서 상자를 가져가요
const visitors = [];
function customerWalkable(x, y) {
  // 손님은 길과 마당을 걸어요. 울타리 안, 건물, 물은 피해요.
  if (insidePen(x, y)) return false;
  return farmerWalkable(x, y) || isPathTile(x, y);
}
function beginCustomerVisit() {
  if (!delivery || delivery.phase === 'visit') return;
  delivery.phase = 'loading';
  closeModal();
  const d = delivery;
  const L = delivery.letter;
  const pk = pickupTile();
  const pc = tileCenter(pk[0], pk[1]);
  let i = 0;
  Object.entries(L.need).forEach(([id, q]) => {
    for (let j = 0; j < q; j++) {
      const src = itemInfo(id).img;
      if (IMG[src]) flies.push({ img: src, x0: pc.x - 28 + (i % 4) * 8, y0: pc.y + 18, x1: pc.x, y1: pc.y - 25, age: -i * 0.035, dur: 0.65 });
      i++;
    }
  });
  Sound.play('chime');
  setTimeout(() => {
    if (delivery !== d) return;
    d.phase = 'visit';
    const path = customerRoute().map(p => p.slice());
    const start = path[0];
    const v = { customer: L.customer, path, pi: 0, x: start[0], y: start[1], dir: 'south', state: 'in', t: 0, moving: false, ph: 0, carrying: false };
    d.customer = v;
    visitors.push(v);
  }, 650);
}
function openPayment() {
  if (!delivery || !delivery.customer) return;
  if (delivery.phase === 'visit') {
    delivery.phase = 'payment';
    delivery.problem = payProblem(delivery.letter);
    delivery.tries = 0; delivery.hint = false; delivery.reveal = false; delivery.msg = ''; delivery.typed = ''; delivery.locked = false;
  }
  showDelivery();
  speak(delivery.problem.kind === 'change' ? '거스름돈은 얼마일까요?' : '얼마 받으면 될까?');
}
function updateVisitors(dt) {
  visitors.forEach(v => {
    if (v.state === 'happy') {
      v.t += dt;
      if (v.t > 0.9) {
        v.state = 'waiting'; v.dir = 'south';
        const otherOpen = !$('#modal').hidden || renameIsOpen();
        if (!otherOpen && $('#celebrate').hidden && $('#parentSet').hidden && $('#start').hidden) openPayment();
        else v.pendingPayment = true;
      }
      return;
    }
    if (v.state === 'waiting') {
      v.t += dt;
      if (v.pendingPayment && $('#modal').hidden && !renameIsOpen() && $('#celebrate').hidden && $('#parentSet').hidden && $('#start').hidden) {
        v.pendingPayment = false; openPayment();
      }
      return;
    }
    if (v.state === 'thanks') {
      v.t += dt;
      if (v.t > 1.8) { v.state = 'out'; v.path = v.path.slice().reverse(); v.pi = 0; }
      return;
    }
    if (v.pi >= v.path.length) {
      v.moving = false;
      if (v.state === 'in') {
        v.state = 'happy'; v.t = 0; v.carrying = true; v.dir = 'south';
        const pk = pickupTile();
        burst(v.x, v.y, 'heart', 6);
        burst(pk[0], pk[1], 'sparkle', 6);
        Sound.play('heart');
      } else if (v.state === 'out') {
        v.state = 'gone';
      }
      return;
    }
    const [tx, ty] = v.path[v.pi];
    const dx = tx - v.x, dy = ty - v.y, d = Math.hypot(dx, dy);
    if (d < 0.08) { v.pi++; return; }
    const step = 2.6 * dt;
    v.x += dx / d * Math.min(step, d);
    v.y += dy / d * Math.min(step, d);
    v.moving = true; v.ph += dt * 8;
    const hx = dx - dy, vy = dx + dy;
    v.dir = Math.abs(hx) > Math.abs(vy) ? (hx > 0 ? 'east' : 'west') : (vy > 0 ? 'south' : 'north');
  });
  for (let i = visitors.length - 1; i >= 0; i--) if (visitors[i].state === 'gone') visitors.splice(i, 1);
}
let coinRoll = null;
function rollCoins(from, to) {
  coinRoll = { from, to, start: performance.now() };
  coinDisplayRolling = coinRoll;
  if (coinRoll.timer) clearInterval(coinRoll.timer);
  const r = coinRoll;
  r.timer = setInterval(() => {
    const k = Math.min(1, (performance.now() - r.start) / 800);
    if (!S || coinRoll !== r || S.coins !== to) { clearInterval(r.timer); if (coinRoll === r) { coinRoll = null; coinDisplayRolling = null; } refreshHud(); return; }
    setHudMoney(Math.round(from + (to - from) * k));
    if (k >= 1) { clearInterval(r.timer); coinRoll = null; coinDisplayRolling = null; }
  }, 40);
}
let rewardTimer = null;
function flyPaymentBadge(c, total) {
  const layer = $('#fxLayer'), target = $('#coinNum');
  if (!layer || !target) return;
  const lr = layer.getBoundingClientRect(), tr = target.getBoundingClientRect();
  const badge = document.createElement('div');
  badge.className = 'payment-fly';
  badge.innerHTML = moneyIcon('stack_of_bills') + '<b>+' + formatMoney(total) + '</b>';
  const x0 = sx(c.x), y0 = sy(c.y - 12);
  badge.style.left = x0 + 'px'; badge.style.top = y0 + 'px';
  layer.appendChild(badge);
  const x1 = tr.left + tr.width / 2 - lr.left, y1 = tr.top + tr.height / 2 - lr.top;
  if (badge.animate) {
    const anim = badge.animate([
      { transform: 'translate(-50%, -50%) scale(.7)', opacity: 0, offset: 0 },
      { transform: 'translate(-50%, -80%) scale(1.12)', opacity: 1, offset: .18 },
      { transform: 'translate(-50%, -80%) scale(1)', opacity: 1, offset: .4 },
      { transform: 'translate(calc(-50% + ' + (x1 - x0) + 'px), calc(-50% + ' + (y1 - y0) + 'px)) scale(.65)', opacity: .9, offset: .9 },
      { transform: 'translate(calc(-50% + ' + (x1 - x0) + 'px), calc(-50% + ' + (y1 - y0) + 'px)) scale(.5)', opacity: 0, offset: 1 }
    ], { duration: 1500, easing: 'ease-in-out', fill: 'forwards' });
    anim.onfinish = () => badge.remove();
  }
  setTimeout(() => badge.remove(), 1700);
}
function showReward(total, stars, wood) {
  let el = $('#deliveryReward');
  if (!el) {
    el = document.createElement('div');
    el.id = 'deliveryReward'; el.setAttribute('role', 'status');
    $('#stage').appendChild(el);
  }
  el.innerHTML = '<div class="reward-coins">' + moneyIcon('stack_of_bills') + '<b>+' + formatMoney(total) + '</b></div>' +
    '<div class="reward-thanks"><small>고마워요</small><span><img alt="" src="assets/ui/ui_star.png">별 +' + stars + '</span>' +
    '<span><img class="b14-icon heart-pixel" alt="" src="assets/ui/ui_heart.png">하트 +1</span>' +
    (wood ? '<span><img alt="" src="assets/wild/obj_wood_log.png">나무 +' + wood + '</span>' : '') + '</div>';
  el.hidden = false;
  clearTimeout(rewardTimer);
  rewardTimer = setTimeout(() => { el.hidden = true; }, 3800);
}
function finishDeliveryPay() {
  if (!delivery) return;
  const L = delivery.letter;
  const total = Object.keys(L.need).reduce((a, id) => a + L.need[id] * L.prices[id], 0);
  const stars = 1 + (delivery.bonus ? 1 : 0);
  const wood = thanksWood();
  Object.entries(L.need).forEach(([id, q]) => { S.inv[id] = Math.max(0, (S.inv[id] || 0) - q); });
  const before = S.coins;
  S.coins += total;
  S.stars += stars;
  S.hearts = (S.hearts || 0) + 1;
  S.wood = (S.wood || 0) + wood;
  S.deliveries = (S.deliveries || 0) + 1;
  S.mail.accepted = S.mail.accepted.filter(l => l.id !== L.id);
  // 빈 우편함에 새 편지가 너무 늦게 오지 않게
  if (mailCount() === 0 && S.mail.nextAt > now() + 20000) S.mail.nextAt = now() + 20000;
  const pk = pickupTile();
  const v = delivery.customer;
  if (v) { v.state = 'thanks'; v.t = 0; v.dir = 'south'; v.carrying = true; }
  burst(v ? v.x : pk[0], v ? v.y : pk[1], 'heart', 8);
  confettiBurst(40);
  Sound.play('chaching');
  const c = v ? tileCenter(v.x, v.y) : tileCenter(pk[0], pk[1]);
  const coinCount = Math.min(20, Math.max(1, total));
  for (let i = 0; i < coinCount; i++) {
    flyDom(moneyArt('bill_1000'), c.x + (i % 5 - 2) * 3, c.y - 20 + Math.floor(i / 5) * 2, '#coinNum', i * Math.min(80, 800 / coinCount));
  }
  flyPaymentBadge(c, total);
  flyDom('assets/ui/ui_star.png', c.x - 10, c.y - 35, '#starNum', 250);
  speak('고마워요!');
  farmerReact('jump');
  delivery = null;
  save(); refreshHud(); rollCoins(before, S.coins); showReward(total, stars, wood); checkUnlocks();
}
function drawSpeech(x, y, text) {
  const s = view.scale;
  ctx.save();
  const fs = Math.max(13, Math.round(10 * s));
  ctx.font = fs + 'px Jua, sans-serif';
  const w = ctx.measureText(text).width + 16, h = fs + 10;
  const X = Math.round(sx(x) - w / 2), Y = Math.round(sy(y) - h);
  ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#5e3b1e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(X, Y, w, h, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4a3222'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, X + w / 2, Y + h / 2 + 1);
  ctx.restore();
}
function drawVisitors() {
  visitors.forEach(v => {
    const c = tileCenter(v.x, v.y);
    const happy = v.state === 'happy' || v.state === 'thanks';
    const sheet = IMG['assets/customers/customer_' + v.customer + '_walk_' + v.dir + '.png'];
    const idle = IMG['assets/customers/customer_' + v.customer + '/' + v.dir + '.png'];
    const still = idle || IMG[customerImg(v.customer, 'portrait')];
    const happySheet = IMG['assets/customers/customer_' + v.customer + '_happy_s.png'];
    let img = still, frame = null;
    if (!happy && v.moving && sheet) {
      const fw = sheet.height;
      const fr = Math.floor(v.ph) % Math.max(1, Math.round(sheet.width / fw));
      img = sheet; frame = { x: fr * fw, y: 0, w: fw, h: sheet.height };
    } else if (happy && happySheet) {
      const fw = happySheet.height;
      const n = Math.max(1, Math.round(happySheet.width / fw));
      const fr = Math.floor(v.t * 8) % n;
      img = happySheet; frame = { x: fr * fw, y: 0, w: fw, h: sheetHeight(happySheet) };
    }
    if (!img) return;
    drawGroundShadow(c.x, c.y + TH / 2, 18, view.scale, 0.28);
    const hop = happy ? Math.abs(Math.sin(v.t * 8)) * 4 : 0;
    drawAnchored(img, c.x, c.y + TH / 2 - hop, 1, frame);
    const crate = IMG['assets/mail/crate_full.png'];
    if (v.carrying && crate) {
      const s = view.scale;
      // 상자를 몸의 앞쪽, 두 손 높이에 들고 있어요.
      const small = v.customer === 'girl' || v.customer === 'boy';
      const side = v.dir === 'west' ? -5 : v.dir === 'east' ? 5 : 0;
      const cw = small ? 17 : 19;
      const ch = Math.round(cw * crate.height / crate.width);
      const bob = v.moving ? Math.round(Math.sin(v.ph * Math.PI / 2)) * 0.5 : 0;
      const bottom = c.y + TH / 2 - (small ? 9 : 11) - hop + bob;
      const X = c.x + side;
      ctx.drawImage(crate, Math.round(sx(X - cw / 2)), Math.round(sy(bottom - ch)), Math.round(cw * s), Math.round(ch * s));
      // 상자 양옆을 잡은 손
      ctx.fillStyle = '#8c5135';
      const hy = bottom - ch / 2;
      [-cw / 2, cw / 2 - 2].forEach(dx => {
        ctx.fillRect(Math.round(sx(X + dx)), Math.round(sy(hy - 1)), Math.round(3 * s), Math.round(4 * s));
      });
      ctx.fillStyle = '#f8cda4';
      [-cw / 2, cw / 2 - 2].forEach(dx => {
        ctx.fillRect(Math.round(sx(X + dx)), Math.round(sy(hy - 1)), Math.round(2 * s), Math.round(3 * s));
      });
    }
    if (v.state === 'thanks') drawSpeech(c.x, c.y - 48 - hop, '고마워요!');
    else if (v.state === 'happy') drawSpeech(c.x, c.y - 48 - hop, '와아!');
  });
}
function sheetHeight(img) { return img.height; }

function drawMailbox() {
  const mb0 = mailboxTile();
  const pm = movePreview('mailbox', 'mailbox');
  const mb = [mb0[0] + pm.dx, mb0[1] + pm.dy];
  const flag = S.mail && S.mail.letters.length > 0;
  const img = IMG[flag ? 'assets/mail/b11_mailbox_new_mail.png' : 'assets/mail/b11_mailbox_closed.png'];
  const c = tileCenter(mb[0], mb[1]);
  c.y -= pm.lift;
  if (img) {
    drawGroundShadow(c.x, c.y + TH / 2, 14, view.scale, 0.25);
    drawAnchored(img, c.x, c.y + TH / 2, 1);
  }
  const pk0 = pickupTile();
  const ppv = movePreview('pickup', 'pickup');
  const pk = [pk0[0] + ppv.dx, pk0[1] + ppv.dy];
  const pc = tileCenter(pk[0], pk[1]);
  pc.y -= ppv.lift;
  const table = IMG['assets/mail/pickup_table.png'];
  // 새 수령대 그림에는 상자가 함께 들어 있어요
  if (table) {
    drawGroundShadow(pc.x, pc.y + TH / 2, 20, view.scale, 0.22);
    drawAnchored(table, pc.x, pc.y + TH / 2, 1);
  }
  if (delivery && (delivery.phase === 'visit') && delivery.customer && !delivery.customer.carrying) {
    const ids = Object.keys(delivery.letter.need);
    ids.forEach((id, i) => {
      const im = IMG[itemInfo(id).img];
      if (im) {
        const dpr = view.dpr || 1;
        const s = view.scale, w = im.width * Math.max(1, Math.floor(s * dpr / 2)) / dpr;
        ctx.drawImage(im, Math.round(sx(pc.x + (i - (ids.length - 1) / 2) * 10) - w / 2), Math.round(sy(pc.y - 40 + Math.sin(performance.now() / 180 + i) * 1.5)), Math.round(w), Math.round(w));
      }
    });
  }
}


function penExpandOffset() {
  const dir = (D.penSteps || [])[Math.min(penLevel(), D.PEN_MAX_STEPS - 1)];
  if (dir === 'east') return [0.75, 0];
  if (dir === 'west') return [-0.75, 0];
  if (dir === 'north') return [0, -0.75];
  if (dir === 'south') return [0, 0.75];
  return [0, 0];
}
function drawOverlayPixel(im, x, y, scale) {
  const d = view.dpr || 1;
  const left = Math.round((x - im.width * scale / 2) * d) / d;
  const top = Math.round((y - im.height * scale / 2) * d) / d;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(im, left, top, im.width * scale, im.height * scale);
}

let progressRing = null; // { pi, until }
function showProgressRing(pi) { progressRing = { pi, until: performance.now() + 2600 }; }
function drawWorldOverlays(t) {
  const s = view.scale;
  // 목마른 작물: PixelLab 물방울
  D.plots.forEach((pp, i) => {
    const p = S.plots[i];
    if (!p || !p.crop || !plotOwned(i) || plotStage(p) === 3 || !plotThirsty(p)) return;
    const c = tileCenter(pp[0], pp[1]);
    const d = view.dpr || 1;
    const dev = s * d;
    // 자기 밭 안에만 보이도록 16px 이하로 줄이고, 정수 배율로 키워요.
    let im = IMG['assets/ui/ui_water_drop_16.png'];
    let k = Math.floor(dev + 1e-6);
    if (k >= 2 && k % 2 === 0 && IMG['assets/ui/ui_water_drop.png']) {
      im = IMG['assets/ui/ui_water_drop.png'];
      k /= 2;
    }
    if (im) {
      // 모든 물방울이 같이 움직여 이웃 사이 간격을 유지해요.
      const bob = Math.round(Math.sin(t / 260) * Math.max(0, Math.min(dev, 2)) * 0.5);
      const scale = (k < 1 ? dev : k) / d;
      const size = im.width * scale * d;
      if (k < 1) {
        // 1배보다 작은 아주 작은 화면에서는 위치도 밭 중심에 정확히 맞춰요.
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(im, sx(c.x) - im.width * scale / 2, sy(c.y) - im.height * scale / 2, im.width * scale, im.height * scale);
        return;
      }
      const originX = Math.round(view.ox * d - size / 2);
      const originY = Math.round(view.oy * d - size / 2);
      const left = (originX + Math.round(c.x * dev)) / d;
      const top = (originY + Math.round(c.y * dev) + bob) / d;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(im, left, top, im.width * scale, im.height * scale);
    }
  });
  if (progressRing && performance.now() < progressRing.until) {
    const pp = D.plots[progressRing.pi];
    const p = S.plots[progressRing.pi];
    if (pp && p && p.crop) {
      const c = tileCenter(pp[0], pp[1]);
      const g = plotProgress(p);
      const cx = sx(c.x), cy = sy(c.y - 26);
      const R = 11 * s;
      ctx.lineWidth = 3.5 * s;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = g >= 1 ? '#ffb52e' : '#5fbf4a';
      ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * g); ctx.stroke();
      const left = Math.max(0, Math.ceil((1 - g) * CROP[p.crop].grow));
      ctx.fillStyle = '#5a3418';
      ctx.font = Math.round(8 * s) + 'px Jua, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(g >= 1 ? '다 자람' : (left >= 60 ? Math.ceil(left / 60) + '분' : left + '초'), cx, cy);
      ctx.textBaseline = 'alphabetic';
    }
  } else progressRing = null;
  // 울타리 넓히기 +
  if (penLevel() < D.PEN_MAX_STEPS) {
    const [x, y] = penPlusTile();
    const c = tileCenter(x, y);
    const cost = penExpandCost();
    const afford = S.coins >= cost.coins && (S.wood || 0) >= cost.wood && penExpandCheck().ok;
    const bob = Math.sin(t / 300) * 2;
    const im = IMG['assets/ui/ui_expand.png'];
    if (im) {
      ctx.save();
      ctx.globalAlpha = afford ? 1 : 0.72;
      const d = view.dpr || 1;
      // 낮은 배율에서도 아이가 누르기 쉬운 크기를 유지해요.
      const k = Math.max(1, Math.round(s * d * 0.75));
      drawOverlayPixel(im, sx(c.x + penExpandOffset()[0]), sy(c.y + penExpandOffset()[1]) + bob, k / d);
      ctx.restore();
    }
  }
  shakeTiles.forEach((t0, k) => {
    const age = (performance.now() - t0) / 400;
    if (age > 1) { shakeTiles.delete(k); return; }
    const [x, y] = k.split(',').map(Number);
    const c = tileCenter(x, y);
    const dx = Math.sin(age * 30) * 3 * (1 - age);
    ctx.strokeStyle = '#e0503a'; ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(sx(c.x - TW / 2) + dx, sy(c.y)); ctx.lineTo(sx(c.x) + dx, sy(c.y - TH / 2));
    ctx.lineTo(sx(c.x + TW / 2) + dx, sy(c.y)); ctx.lineTo(sx(c.x) + dx, sy(c.y + TH / 2));
    ctx.closePath(); ctx.stroke();
  });
  drawMoveOverlay();
  drawLongPressRing();
}


// ---------------------------------------------------------------- 꾹 누르기 (약 0.6초)
let longPress = null;
const LONG_MS = 600;
function cancelLongPress() {
  if (!longPress) return;
  clearTimeout(longPress.timer);
  longPress = null;
}
function armLongPress(ev) {
  cancelLongPress();
  if (!S) return;
  const r = canvas.getBoundingClientRect();
  const px = ev.clientX - r.left, py = ev.clientY - r.top;
  const t = screenToTile(px, py);
  let obj = movableAt(t.x, t.y);
  if (!obj) obj = movableAt(t.x, t.y - 1);
  if (!obj) return;
  const lp = { x: ev.clientX, y: ev.clientY, px, py, t0: performance.now(), obj, pointer: ev.pointerId, timer: 0 };
  lp.timer = setTimeout(() => {
    if (longPress !== lp) return;
    longPress = null;
    startMove(obj);
    moveState.pointer = lp.pointer;
    moveState.grabDX = 0; moveState.grabDY = 0;
  }, LONG_MS);
  longPress = lp;
}
function drawLongPressRing() {
  if (!longPress) return;
  const k = Math.min(1, (performance.now() - longPress.t0) / LONG_MS);
  const x = longPress.px, y = longPress.py - 26;
  ctx.save();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffb52e';
  ctx.beginPath(); ctx.arc(x, y, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
  ctx.restore();
}
function dragMoveTo(ev) {
  const r = canvas.getBoundingClientRect();
  const t = screenToTile(ev.clientX - r.left, ev.clientY - r.top);
  if (t.x === moveState.x && t.y === moveState.y) return;
  moveState.x = t.x; moveState.y = t.y;
  moveState.valid = placementValid(moveState.kind, moveState.id, t.x, t.y);
}


function movePreview(kind, id) {
  if (!moveState.active && moveReturn) {
    const r = moveReturn;
    const k = Math.min(1, (performance.now() - r.start) / r.duration);
    if (k >= 1) {
      moveReturn = null;
      burst(r.ox, r.oy, 'dust', 5);
      squashAt('move:' + r.id);
      return { dx: 0, dy: 0, lift: 0 };
    }
    if (r.kind === kind && r.id === id) {
      const e = k * k * (3 - 2 * k);
      const arc = (Math.abs(r.dx) + Math.abs(r.dy)) > 0 ? Math.sin(k * Math.PI) * 12 : 0;
      return { dx: r.dx * (1 - e), dy: r.dy * (1 - e), lift: r.lift * (1 - e) + arc };
    }
    return { dx: 0, dy: 0, lift: 0 };
  }
  if (!moveState.active || moveState.kind !== kind || moveState.id !== id) return { dx: 0, dy: 0, lift: 0 };
  const bob = 6 + Math.sin(performance.now() / 160) * 1.5;
  return { dx: moveState.x - moveState.ox, dy: moveState.y - moveState.oy, lift: bob };
}


// 잔디 칸이 꾸민 땅(돌길·흙길·모래·물)과 맞닿으면 가장자리를 부드럽게 이어요
const TRANSITION_OF = { stone: 'stone_path', dirt: 'dirt_path', sand: 'sand', pwater: 'shallow_water' };
function terrainKind(x, y) {
  const g = groundName(x, y);
  if (g === 'dirt' || g === 'stone' || g === 'sand' || g === 'pwater') return g;
  return null;
}
function grassTransition(x, y) {
  // 손님 자리가 지저분하게 번지지 않도록 손님 길 주변은 원래 풀밭으로 둬요.
  let nearCustomer = false, otherTerrain = false;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (isCustomerRoute(nx, ny)) nearCustomer = true;
    else if (terrainKind(nx, ny)) otherTerrain = true;
  }
  if (nearCustomer && !otherTerrain) return null;

  // 모서리 기준: 위(x-1,y-1), 오른쪽(x+1,y-1), 아래(x+1,y+1), 왼쪽(x-1,y+1)
  // 그림의 비트 순서: 위 꼭짓점, 오른쪽 꼭짓점, 왼쪽 꼭짓점, 아래 꼭짓점 (아래/왼쪽 비트가 서로 바뀌어 있음)
  const corners = [
    [[-1, 0], [0, -1], [-1, -1]],
    [[1, 0], [0, -1], [1, -1]],
    [[-1, 0], [0, 1], [-1, 1]],
    [[1, 0], [0, 1], [1, 1]],
  ];
  const votes = {};
  const bits = [0, 0, 0, 0];
  corners.forEach((list, ci) => {
    const near = list.map(([dx, dy]) => terrainKind(x + dx, y + dy));
    const diag = near[2];
    const edgeA = near[0], edgeB = near[1];
    let kind = null;
    if (edgeA && edgeA === edgeB) kind = edgeA;
    else if (diag && (edgeA === diag || edgeB === diag)) kind = diag;
    else if (edgeA && !edgeB && !diag) kind = edgeA;
    else if (edgeB && !edgeA && !diag) kind = edgeB;
    else if (diag && !edgeA && !edgeB) kind = null; // 대각선만 닿으면 모서리만 살짝
    if (diag && !kind) kind = diag;
    if (kind) { bits[ci] = 1; votes[kind] = (votes[kind] || 0) + 1; }
  });
  const kinds = Object.keys(votes);
  if (!kinds.length) return null;
  kinds.sort((a, b) => votes[b] - votes[a]);
  const set = TRANSITION_OF[kinds[0]];
  // 비트가 1이면 그 모서리가 꾸민 땅 쪽이에요. 1번은 네 모서리 모두 땅, 16번은 모두 잔디
  const grassBits = bits.map(b => b ? 0 : 1);
  const idx = 1 + grassBits[0] * 8 + grassBits[1] * 4 + grassBits[2] * 2 + grassBits[3];
  if (idx === 16) return null;
  return IMG['assets/tiles/transitions_grass_' + set + '/transition_' + String(idx).padStart(2, '0') + '.png'] || null;
}

// ---------------------------------------------------------------- 농장 프로필과 돈
const FARM_LIST_KEY = SAVE_PREFIX + 'farms';
let farmIds = [];
const DIFFICULTY_NAMES = { easy: '쉬움', normal: '보통', hard: '어려움' };

function escapeFarm(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function nameChars(v) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) return Array.from(new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(v), x => x.segment);
  return Array.from(v);
}
function limitFarmName(v) {
  return nameChars(String(v || '').replace(/[\u0000-\u001f\u007f]/g, '')).slice(0, 10).join('');
}
function cleanFarmName(v) {
  return limitFarmName(typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '').trim();
}
function defaultFarmName(k = kid) {
  return farmIds.length > 1 && farmIds[1] === k ? '새 농장' : '우리 농장';
}
function farmName(k = kid) {
  if (k === kid && S) return S.farmName || defaultFarmName(k);
  const s = readFarm(k);
  return (s && cleanFarmName(s.farmName)) || defaultFarmName(k);
}
function readFarm(k) {
  try {
    const raw = localStorage.getItem(SAVE_PREFIX + k);
    const s = raw ? JSON.parse(raw) : null;
    return s && typeof s === 'object' && !Array.isArray(s) ? s : null;
  } catch (e) { return null; }
}
function storeFarmIds() {
  try { localStorage.setItem(FARM_LIST_KEY, JSON.stringify({ v: 1, ids: farmIds })); } catch (e) {}
}
function nonemptyObject(o) { return !!o && typeof o === 'object' && Object.keys(o).length > 0; }
function legacyHasProgress(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return false;
  if (typeof s.coins === 'number' && s.coins !== D.START_COINS) return true;
  if (['stars', 'hearts', 'deliveries', 'wood', 'clearCount'].some(k => Number(s[k]) > 0)) return true;
  if (s.plotsOwned !== undefined && Number(s.plotsOwned) > D.START_PLOTS) return true;
  if ((Array.isArray(s.plots) ? s.plots : []).some(p => p && p.crop)) return true;
  if (Array.isArray(s.animals) && (s.animals.length > 1 || s.animals.some(a => a && (a.fedAt || a.ready || a.type !== 'chicken')))) return true;
  if (s.inv && Object.values(s.inv).some(v => Number(v) > 0)) return true;
  if (['decor', 'cleared', 'stumps'].some(k => Array.isArray(s[k]) && s[k].length > 0)) return true;
  if (s.penGrow && Object.values(s.penGrow).some(v => Number(v) > 0)) return true;
  if (s.places && Object.values(s.places).some(nonemptyObject)) return true;
  if (s.extraPlots && Object.values(s.extraPlots).some(nonemptyObject)) return true;
  if (s.paint && Object.values(s.paint).some(p => p && (nonemptyObject(p.ground) || nonemptyObject(p.fields)))) return true;
  if (s.mail && Array.isArray(s.mail.accepted) && s.mail.accepted.length) return true;
  if (s.farmName && cleanFarmName(s.farmName)) return true;
  if (['normal', 'hard'].includes(s.math)) return true;
  if (nonemptyObject(s.field)) return true;
  return false;
}
function migrateMoney(s) {
  let changed = false;
  if (s.currencyUnit !== 1000) {
    const n = Number(s.coins);
    s.coins = s.coins === undefined || s.coins === null || !Number.isFinite(n) ? D.START_COINS : Math.max(0, Math.round(n));
    s.currencyUnit = 1000;
    changed = true;
  }
  return changed;
}
function initFarms() {
  let reg = null;
  try { reg = JSON.parse(localStorage.getItem(FARM_LIST_KEY) || 'null'); } catch (e) {}
  if (reg && Array.isArray(reg.ids)) {
    farmIds = [...new Set(reg.ids.filter(k => typeof k === 'string' && /^[a-z0-9_-]+$/i.test(k) && k !== 'last' && k !== 'farms'))].slice(0, 2);
  }
  if (!farmIds.length) {
    // 이전 기기에 저장된 농장 중 진행한 농장만 남겨요.
    const legacy = [['aru', '아루 농장'], ['rowoon', '로운 농장']];
    farmIds = [];
    legacy.forEach(([k, name]) => {
      const s = readFarm(k);
      if (!legacyHasProgress(s)) return;
      farmIds.push(k);
      s.farmName = cleanFarmName(s.farmName) || name;
      migrateMoney(s);
      try { localStorage.setItem(SAVE_PREFIX + k, JSON.stringify(s)); } catch (e) {}
    });
    if (!farmIds.length) farmIds = ['farm1'];
    storeFarmIds();
  }
  farmIds.forEach(k => {
    const s = readFarm(k);
    if (!s) return;
    let changed = migrateMoney(s);
    const clean = cleanFarmName(s.farmName) || defaultFarmName(k);
    if (s.farmName !== clean) { s.farmName = clean; changed = true; }
    if (changed) try { localStorage.setItem(SAVE_PREFIX + k, JSON.stringify(s)); } catch (e) {}
  });
}

function formatMoney(value) {
  let n = Math.round(Number(value) || 0);
  const sign = n < 0 ? '-' : '';
  n = Math.abs(n);
  if (n === 0) return '0원';
  if (n < 10) return sign + n + '천원';
  const man = Math.floor(n / 10), rest = n % 10;
  return sign + man + '만 ' + (rest ? rest + '천원' : '원');
}
const MONEY_FALLBACK = 'assets/ui/ui_coin.png';
function moneyArt(name) {
  const p = 'assets/ui/money_' + name + '.png';
  return IMG[p] ? p : MONEY_FALLBACK;
}
function moneyIcon(name = 'bill_1000', cls = '') {
  const src = moneyArt(name);
  return '<img alt="" draggable="false" ' + (cls ? 'class="' + cls + '" ' : '') + 'src="' + src + '">';
}
function smallMoneyIcon() {
  // 작은 가격표에는 31픽셀 지갑보다 지폐가 어울리지만, 없으면 기존 그림을 써요.
  return moneyIcon('bill_1000');
}
function billHtml(unit, cls = '', style = '') {
  const name = unit === 10 ? 'bill_10000' : unit === 5 ? 'bill_5000' : 'bill_1000';
  const label = formatMoney(unit);
  return '<span class="money-bill bill-' + unit + ' ' + (IMG['assets/ui/money_' + name + '.png'] ? '' : 'fallback ') + cls + '"' +
    (style ? ' style="' + style + '"' : '') + ' role="img" aria-label="' + label + '">' +
    moneyIcon(name) + '<b>' + label + '</b></span>';
}
function setHudMoney(value) {
  const el = $('#coinNum'); if (!el) return;
  const n = Math.max(0, Math.round(Number(value) || 0));
  if (n >= 10) {
    const rest = n % 10;
    el.innerHTML = '<span class="money-line">' + Math.floor(n / 10) + '만 </span><span class="money-line">' + (rest ? rest + '천원' : '원') + '</span>';
  } else el.textContent = formatMoney(n);
  const counter = el.closest('.counter');
  if (counter) {
    counter.setAttribute('aria-label', '돈 ' + formatMoney(n));
    counter.classList.toggle('money-long', n >= 100);
    counter.classList.toggle('money-mixed', n > 10 && n % 10 !== 0);
  }
}

// 농장 이름 게시판
function farmSignBox() {
  return layoutName === 'portrait' ? { x: 7, y: 11, w: 52, h: 32 } : { x: 0, y: 10, w: 64, h: 32 };
}
function farmSignRect(x, y) {
  const b = (D.buildings || []).find(v => v.id === 'order_board');
  if (!b) return null;
  const r = lyRect(b.sprite, x, y);
  if (!r) return null;
  const p = farmSignBox(), c = tileCenter(x, y);
  const left = c.x - r.im.width / 2;
  return { x0: left + p.x, y0: r.top + p.y, x1: left + p.x + p.w, y1: r.top + p.y + p.h };
}
let farmSignCache = null;
function signLines(text, measure, maxW, count) {
  const words = text.split(' ').filter(Boolean);
  if (count === 1) return measure(text) <= maxW ? [text] : null;
  // 단어 단위로 나눌 수 있으면 단어를 유지해요.
  const chars = nameChars(text);
  let best = null, bestScore = Infinity;
  function consider(lines) {
    if (lines.length > count) return;
    lines = lines.map(l => l.trim());
    if (lines.some(l => !l)) return;
    const widths = lines.map(measure);
    if (Math.max(...widths) > maxW) return;
    const score = Math.max(...widths) - Math.min(...widths);
    if (score < bestScore) { best = lines; bestScore = score; }
  }
  if (words.length >= count && count <= 3) {
    if (count === 2) {
      for (let i = 1; i < words.length; i++) consider([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
    } else {
      for (let i = 1; i < words.length - 1; i++) for (let j = i + 1; j < words.length; j++)
        consider([words.slice(0, i).join(' '), words.slice(i, j).join(' '), words.slice(j).join(' ')]);
    }
    if (best) return best;
  }
  const per = Math.ceil(chars.length / count);
  return Array.from({ length: count }, (_, i) => chars.slice(i * per, (i + 1) * per).join('').trim()).filter(Boolean);
}
function getFarmSignCanvas() {
  const p = farmSignBox(), name = farmName();
  const device = view.scale * (view.dpr || 1);
  const k = Math.max(1, Math.min(4, Math.round(device)));
  // 작은 화면에서도 글자를 읽을 수 있도록 기기 픽셀 해상도로 그려요.
  const sig = [name, p.w, p.h, k, document.fonts ? document.fonts.status : ''].join('|');
  if (farmSignCache && farmSignCache.sig === sig) return farmSignCache.canvas;
  const cv = document.createElement('canvas');
  cv.width = p.w * k; cv.height = p.h * k;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  const rect = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x * k, y * k, w * k, h * k); };
  const W = p.w, H = p.h;
  rect(2, 0, W - 4, H, '#40291c');
  rect(0, 2, W, H - 4, '#40291c');
  rect(1, 1, W - 2, H - 2, '#40291c');
  rect(2, 1, W - 4, H - 3, '#9b6235');
  rect(1, 2, W - 2, H - 5, '#9b6235');
  rect(2, 1, W - 4, 1, '#d99b58');
  rect(3, 3, W - 6, H - 7, '#f5dfaF');
  rect(3, 3, W - 6, 1, '#fff0c7');
  rect(3, H - 5, W - 6, 1, '#e2c18a');
  rect(4, Math.floor(H / 2), W - 8, 0, '#e8cc98');
  g.fillStyle = '#ead09f';
  g.fillRect(4 * k, Math.round(H * .5) * k, (W - 8) * k, Math.max(1, Math.floor(k / 2)));
  [[2, 2], [W - 3, 2], [2, H - 4], [W - 3, H - 4]].forEach(([x, y]) => rect(x, y, 1, 1, '#5e3b1e'));

  const maxW = (W - 7) * k, maxH = (H - 7) * k;
  let chosen = null;
  for (let size = Math.floor(15 * k); size >= 5; size--) {
    g.font = '700 ' + size + 'px "Gothic A1", Jua, sans-serif';
    const measure = t => g.measureText(t).width;
    let candidate = null;
    for (let count = 1; count <= 3; count++) {
      const lines = signLines(name, measure, maxW, count);
      if (lines && lines.every(l => measure(l) <= maxW) && lines.length * size * 1.08 <= maxH) {
        candidate = lines; break;
      }
    }
    if (candidate) { chosen = { size, lines: candidate }; break; }
  }
  if (!chosen) chosen = { size: 5, lines: [name] };
  const tc = document.createElement('canvas'); tc.width = cv.width; tc.height = cv.height;
  const tg = tc.getContext('2d');
  tg.font = '700 ' + chosen.size + 'px "Gothic A1", Jua, sans-serif';
  tg.textAlign = 'center'; tg.textBaseline = 'middle'; tg.fillStyle = '#4b2d1a';
  const lh = chosen.size * 1.08;
  const cy = (H - 1) * k / 2;
  chosen.lines.forEach((l, i) => tg.fillText(l, Math.round(W * k / 2), Math.round(cy + (i - (chosen.lines.length - 1) / 2) * lh)));
  const data = tg.getImageData(0, 0, tc.width, tc.height);
  for (let i = 3; i < data.data.length; i += 4) data.data[i] = data.data[i] >= 105 ? 255 : 0;
  tg.putImageData(data, 0, 0);
  g.drawImage(tc, 0, 0);
  farmSignCache = { sig, canvas: cv };
  return cv;
}
function drawFarmSign(img, c, alpha) {
  if (!S || !img) return;
  const p = farmSignBox(), ds = view.scale;
  const base = fullSpriteRect(img, c.x, c.y + TH / 2, 1);
  const sign = getFarmSignCanvas();
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sign, base.x + p.x * ds, base.y + p.y * ds, p.w * ds, p.h * ds);
  ctx.restore();
}
if (document.fonts && document.fonts.addEventListener) {
  document.fonts.addEventListener('loadingdone', () => { farmSignCache = null; });
}

// 이름 바꾸기와 새 농장 만들기
let renameMode = 'rename';
let renameLayout = '';
let renameWidth = 0;
let renameHeight = 0;
let renameComposing = false;

function renameIsOpen() { const el = $('#renameModal'); return !!el && !el.hidden; }
function openFarmSwitcher() {
  if (S) save();
  closeRename(false);
  $('#parentSet').hidden = true;
  showStart();
  Sound.play('tap');
}
function renderFarmSwitcher() {
  const box = $('#farmChoices'); if (!box) return;
  box.innerHTML = farmIds.map((id, i) => {
    const s = id === kid ? S : readFarm(id);
    const current = id === kid && !!S;
    return '<button type="button" class="kid-btn' + (current ? ' current' : '') + '" data-kid="' + escapeFarm(id) + '">' +
      '<img alt="" src="' + (i === 0 ? 'assets/buildings/bld_house.png' : 'assets/animals/chicken/south.png') + '">' +
      '<div class="farm-choice-info"><b>' + escapeFarm(farmName(id)) + '</b><span><img alt="" class="farm-choice-wallet" src="' + moneyArt('wallet') + '">' +
      formatMoney(s ? s.coins : D.START_COINS) + ' · 수학 ' + DIFFICULTY_NAMES[(s && s.math) || 'easy'] + '</span></div>' +
      (current ? '<em>지금 농장</em>' : '') + '</button>';
  }).join('');
  $('#addFarm').hidden = farmIds.length >= 2;
  $('#farmSwitchClose').hidden = !S;
  $('#farmLimit').textContent = farmIds.length >= 2 ? '농장은 2개까지 만들 수 있어요.' : '농장마다 따로 저장돼요. 농장은 2개까지 만들 수 있어요.';
}
function openRename(mode = 'rename') {
  if (!S) return;
  renameMode = mode;
  renameLayout = layoutName;
  renameWidth = window.innerWidth;
  renameHeight = window.innerHeight;
  renameComposing = false;
  const adding = mode === 'add';
  $('#renameTitle').textContent = adding ? '새 농장 만들기' : '농장 이름 바꾸기';
  const input = $('#farmNameInput');
  input.value = adding ? '' : farmName();
  const def = adding ? '새 농장' : defaultFarmName();
  input.placeholder = def;
  $('#renameNote').textContent = '최대 10글자 · 비워 두면 “' + def + '”';
  $('#renameConfirm span').textContent = adding ? '농장 만들기' : '확인';
  $('#renameSwitch').hidden = adding;
  const suggestions = adding ? ['햇살 농장', '무지개 농장', '토끼네 농장', '별빛 농장'] :
    ['햇살 농장', '무지개 농장', '토끼네 농장', '행복한 농장'];
  const imgList = ['assets/ui/ui_star.png', 'assets/ui/ui_heart.png', 'assets/ui/ui_home.png', 'assets/ui/ui_order.png'];
  $('#farmSuggestions').innerHTML = suggestions.map((n, i) =>
    '<button type="button" class="farm-chip chip-' + i + '" data-farm-name="' + escapeFarm(n) + '"><img alt="" src="' + imgList[i] + '"><span>' + escapeFarm(n) + '</span></button>').join('');
  $('#start').hidden = !adding ? true : $('#start').hidden;
  if (adding) {
    $('#start').hidden = true;
    document.body.classList.remove('choosing');
  }
  $('#renameModal').hidden = false;
  $('#renameModal').classList.remove('keyboard-open', 'input-focused');
  updateRenamePreview();
  syncRenameViewport();
  Sound.play('pop');
}
function updateRenamePreview() {
  const input = $('#farmNameInput');
  const def = renameMode === 'add' ? '새 농장' : defaultFarmName();
  $('#farmNamePreview').textContent = cleanFarmName(input.value) || def;
  $('#farmNameCount').textContent = nameChars(input.value).length + '/10';
  $$('#farmSuggestions [data-farm-name]').forEach(b => b.classList.toggle('on', b.dataset.farmName === input.value));
}
function closeRename(restore = true) {
  const el = $('#renameModal');
  if (!el || el.hidden) return;
  $('#farmNameInput').blur();
  el.hidden = true;
  el.classList.remove('keyboard-open', 'input-focused');
  el.removeAttribute('style');
  renameComposing = false;
  if (restore && renameMode === 'add') showStart();
  renameLayout = '';
  window.scrollTo(0, 0);
  if (layoutName) fitView();
}
function confirmRename() {
  if (!renameIsOpen() || renameComposing) return;
  const input = $('#farmNameInput');
  const cleaned = cleanFarmName(input.value);
  if (renameMode === 'add') {
    if (farmIds.length >= 2) { closeRename(); return; }
    save();
    let id = 'farm2', n = 2;
    while (farmIds.includes(id)) id = 'farm' + (++n);
    // 사용하지 않는 예전 저장이 남아 있어도 새 농장은 처음부터 시작해요.
    try { localStorage.removeItem(SAVE_PREFIX + id); } catch (e) {}
    farmIds.push(id);
    storeFarmIds();
    closeRename(false);
    chooseKid(id);
    S.farmName = cleaned || '새 농장';
    save(); refreshHud(); fitView();
    Sound.play('star');
    toast('새 농장이 시작됐어요!');
    return;
  }
  S.farmName = cleaned || defaultFarmName();
  save(); refreshHud();
  closeRename(false);
  Sound.play('pop');
  $('#toast').textContent = '';
}
function syncRenameViewport() {
  const el = $('#renameModal');
  if (!el || el.hidden) return;
  const vv = window.visualViewport;
  const h = vv ? vv.height : window.innerHeight;
  const top = vv ? vv.offsetTop : 0;
  const focused = document.activeElement === $('#farmNameInput');
  const reduced = Math.max(renameHeight, window.innerHeight) - h > 100 || renameHeight - window.innerHeight > 100;
  const rotated = Math.abs(window.innerWidth - renameWidth) > 120;
  const keyboard = !rotated && reduced;
  el.style.top = top + 'px';
  el.style.height = h + 'px';
  el.style.bottom = 'auto';
  el.classList.toggle('keyboard-open', keyboard);
  el.classList.toggle('input-focused', focused && (window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 600));
  el.classList.toggle('rename-short', h < 430);
  if (focused || keyboard) {
    requestAnimationFrame(() => {
      const card = $('#renameModal .rename-card'), input = $('#farmNameInput');
      if (!renameIsOpen()) return;
      const a = input.getBoundingClientRect(), b = card.getBoundingClientRect();
      if (a.bottom > b.bottom - 8) card.scrollTop += a.bottom - b.bottom + 8;
      else if (a.top < b.top + 8) card.scrollTop -= b.top + 8 - a.top;
    });
  }
}
function switchFarm(id) {
  if (!farmIds.includes(id)) return;
  if (id === kid && S) {
    $('#start').hidden = true;
    document.body.classList.remove('choosing');
    Sound.play('tap');
    return;
  }
  if (S) save();
  resetFarmTransient();
  chooseKid(id);
}
function resetFarmTransient() {
  closeModal();
  $('#celebrate').hidden = true;
  $('#clearAsk').hidden = true;
  const reward = $('#deliveryReward'); if (reward) reward.hidden = true;
  if (coinRoll && coinRoll.timer) clearInterval(coinRoll.timer);
  coinRoll = null; coinDisplayRolling = null;
  $('#fxLayer').innerHTML = '';
  if (window.speechSynthesis) window.speechSynthesis.cancel();
}
function deleteSecondFarm(id) {
  if (farmIds.length !== 2 || id !== farmIds[1]) return false;
  const first = farmIds[0];
  const currentDeleted = kid === id;
  if (!currentDeleted) save();
  farmIds = [first];
  storeFarmIds();
  if (currentDeleted) {
    S = null; kid = null;
    resetFarmTransient();
  }
  try { localStorage.removeItem(SAVE_PREFIX + id); } catch (e) {}
  if (currentDeleted) chooseKid(first);
  return true;
}

// 거스름돈 문제
function makeChangeProblem(total, level = mathLevel(), rng = Math.random) {
  total = Math.max(0, Math.round(Number(total) || 0));
  if (total <= 0 || level === 'easy') return null;
  let pay;
  if (level === 'normal') {
    if (total < 5) pay = 5;
    else if (total < 10) pay = 10;
    else if (total % 10 === 0) pay = total + 5;
    else pay = Math.ceil(total / 10) * 10;
  } else {
    const next5 = (Math.floor(total / 5) + 1) * 5;
    const next10 = (Math.floor(total / 10) + 1) * 10;
    if (total < 5) pay = rng() < .5 ? 5 : 10;
    else pay = rng() < .45 ? next5 : next10;
  }
  const bills = [];
  let rest = pay;
  while (rest >= 10) { bills.push(10); rest -= 10; }
  if (rest >= 5) bills.push(5);
  const answer = pay - total;
  const count = level === 'hard' ? 4 : 3;
  const candidates = level === 'hard' ? [1, -1, 2, -2, 5, -5, 3, -3] : [1, -1, 2, -2, 3, -3];
  const set = new Set([answer]);
  // 섞어서 다양한 보기를 만들어요.
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  for (const delta of candidates) {
    const v = answer + delta;
    if (v > 0 && v <= pay) set.add(v);
    if (set.size >= count) break;
  }
  let extra = 1;
  while (set.size < count) set.add(answer + extra++);
  const choices = [...set];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return { kind: 'change', total, pay, bills, answer, choices };
}
function mixedMoneyHtml(amount, cls = '', animate = false) {
  const units = [];
  let rest = amount;
  if (amount <= 20) { for (let i = 0; i < amount; i++) units.push(1); }
  else {
    while (rest >= 10) { units.push(10); rest -= 10; }
    if (rest >= 5) { units.push(5); rest -= 5; }
    while (rest > 0) { units.push(1); rest--; }
  }
  // 여러 장이면 다섯 장씩 묶어서 보여 줘요.
  if (amount > 20) {
    const counts = new Map();
    units.forEach(u => counts.set(u, (counts.get(u) || 0) + 1));
    let idx = 0;
    return [...counts].map(([u, n]) => '<span class="hint-bundle ' + cls + '">' +
      billHtml(u, 'mini ' + (animate ? 'change-count' : ''), '--n:' + (++idx)) +
      (n > 1 ? '<b class="bundle-count">× ' + n + '</b>' : '') + '</span>').join('');
  }
  let out = '';
  for (let i = 0; i < units.length; i += 5) {
    out += '<span class="hint-bundle ' + cls + '">' + units.slice(i, i + 5).map((u, j) =>
      billHtml(u, 'mini ' + (animate ? 'change-count' : ''), '--n:' + (i + j + 1))).join('') + '</span>';
  }
  return out;
}
function paidBillsHtml(P) {
  const counts = new Map();
  P.bills.forEach(b => counts.set(b, (counts.get(b) || 0) + 1));
  if (P.bills.length <= 4) return P.bills.map(b => billHtml(b)).join('');
  return [...counts].map(([b, n]) => '<span class="paid-stack">' + billHtml(b) + '<b>× ' + n + '</b></span>').join('');
}
function renderChange() {
  const d = delivery, P = d.problem, L = d.letter;
  $('#modalTitle').textContent = window.innerWidth < 440 ? '거스름돈은?' : '거스름돈은 얼마일까요?';
  const revealed = !!d.reveal;
  const given = revealed ? P.answer : (d.given || 0);
  let visual = '';
  if (d.hint || revealed) {
    visual = '<div class="change-hint">' +
      '<div class="change-hint-group cost"><div class="change-hint-title">물건값 <b>' + formatMoney(P.total) + '</b></div><div class="hint-bills">' + mixedMoneyHtml(P.total) + '</div></div>' +
      '<div class="change-hint-group back"><div class="change-hint-title">돌려줄 돈 <b>' + (revealed ? formatMoney(P.answer) : '?') + '</b></div><div class="hint-bills">' + mixedMoneyHtml(P.answer, '', revealed) + '</div></div>' +
      '</div>';
  } else {
    visual = '<button type="button" class="subtle-btn" data-hint="1">힌트 보기</button>';
  }
  const returned = given === 0 ? '<span class="return-empty">여기로 끌어 놓아요</span>' :
    '<div class="return-bills">' + (given <= 5 ? Array.from({ length: given }, (_, i) => billHtml(1, 'mini' + (revealed ? ' change-count' : ''), '--n:' + (i + 1))).join('') :
      billHtml(1, 'mini') + '<b class="bundle-count">× ' + given + '</b>') + '</div>';
  $('#modalBody').innerHTML =
    '<div class="letter math-letter change-letter ' + (revealed ? 'revealing ' : '') + (d.hint || revealed ? 'has-hint' : '') + '">' +
    '<div class="change-customer"><img alt="" src="' + customerImg(L.customer, 'happy') + '"><b>' + escapeFarm(customerName(L.customer)) + ': “' + formatMoney(P.pay) + ' 낼게요. 거스름돈은 얼마일까요?”</b></div>' +
    '<div class="change-summary"><div class="change-paid"><span>받은 돈</span><div class="paid-bills">' + paidBillsHtml(P) + '</div><b>' + formatMoney(P.pay) + '</b></div>' +
    '<div class="change-minus">−</div><div class="change-cost"><span>물건값</span><b>' + formatMoney(P.total) + '</b></div>' +
    '<div class="change-minus">=</div><div class="change-result"><span>거스름돈</span><b>' + (revealed ? formatMoney(P.answer) : '?') + '</b></div></div>' +
    '<div class="change-visual">' + visual + '</div>' +
    '<div class="change-drag"><div class="change-source-wrap"><button type="button" id="changeSource" class="change-source" aria-label="1천원 거스름돈 추가" ' + (d.locked ? 'disabled' : '') + '>' + billHtml(1) + '<span>끌거나 눌러요</span></button></div>' +
    '<span class="change-arrow" aria-hidden="true">→</span>' +
    '<div id="changeTray" class="change-tray"><div class="tray-head"><span>돌려줄 거스름돈</span><b id="changeGiven">' + formatMoney(given) + '</b></div><div class="tray-content">' + returned + '</div></div>' +
    '<div class="change-tray-actions"><button type="button" data-change="undo" aria-label="거스름돈 하나 빼기" ' + (d.locked || !given ? 'disabled' : '') + '><img class="b14-icon" alt="" src="assets/ui/ui_backspace.png"><span>빼기</span></button>' +
    '<button type="button" data-change="submit" ' + (d.locked || !given ? 'disabled' : '') + '>돌려주기</button></div></div>' +
    '<div class="answers money-answers change-answers">' + P.choices.map(c => '<button type="button" data-answer="' + c + '" class="' + (revealed && c === P.answer ? 'correct' : '') + '">' + formatMoney(c) + '</button>').join('') + '</div>' +
    '<div class="math-msg" id="mathMsg">' + escapeFarm(d.msg || '') + '</div></div>';
}
function changeBill(delta, sound = true) {
  const d = delivery;
  if (!d || d.phase !== 'payment' || d.problem.kind !== 'change' || d.locked) return;
  const next = Math.max(0, Math.min(d.problem.pay, (d.given || 0) + delta));
  if (next === (d.given || 0)) {
    if (delta > 0) toast('받은 돈보다 많이 돌려줄 수는 없어요');
    return;
  }
  d.given = next;
  if (sound) Sound.play(delta > 0 ? 'pop' : 'tap');
  renderDelivery();
}
function bindFarmAndMoneyUI() {
  $('#renameConfirm').addEventListener('click', confirmRename);
  $('#renameCancel').addEventListener('click', () => { Sound.play('tap'); closeRename(); });
  $('#renameSwitch').addEventListener('click', openFarmSwitcher);
  $$('[data-farm-switch]').forEach(b => b.addEventListener('click', openFarmSwitcher));
  $('#addFarm').addEventListener('click', () => { if (farmIds.length < 2) openRename('add'); });
  $('#farmSwitchClose').addEventListener('click', () => {
    $('#start').hidden = true; document.body.classList.remove('choosing'); Sound.play('tap');
  });
  $('#start').addEventListener('click', ev => {
    const b = ev.target.closest('.kid-btn');
    if (b) switchFarm(b.dataset.kid);
  });
  const input = $('#farmNameInput');
  const enforce = () => {
    if (!renameComposing) {
      const limited = limitFarmName(input.value);
      if (limited !== input.value) input.value = limited;
    }
    updateRenamePreview();
  };
  input.addEventListener('compositionstart', () => { renameComposing = true; });
  input.addEventListener('compositionend', () => { renameComposing = false; enforce(); });
  input.addEventListener('input', ev => {
    if (ev.isComposing) { updateRenamePreview(); return; }
    enforce();
  });
  input.addEventListener('keydown', ev => {
    if (ev.key === 'Enter') {
      if (ev.isComposing || renameComposing || ev.keyCode === 229) return;
      ev.preventDefault(); confirmRename();
    }
  });
  input.addEventListener('focus', () => {
    syncRenameViewport();
    setTimeout(syncRenameViewport, 300);
  });
  input.addEventListener('blur', () => setTimeout(syncRenameViewport, 50));
  $('#farmNameClear').addEventListener('click', () => { input.value = ''; updateRenamePreview(); input.focus(); });
  $('#farmSuggestions').addEventListener('click', ev => {
    const b = ev.target.closest('[data-farm-name]'); if (!b) return;
    input.value = b.dataset.farmName;
    input.blur();
    updateRenamePreview(); Sound.play('tap');
  });
  $('#renameModal').addEventListener('click', ev => { if (ev.target.id === 'renameModal') closeRename(); });
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape') return;
    if (renameIsOpen()) { closeRename(); return; }
    if (!$('#start').hidden && S) { $('#start').hidden = true; document.body.classList.remove('choosing'); }
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncRenameViewport);
    window.visualViewport.addEventListener('scroll', syncRenameViewport);
  }
  window.addEventListener('resize', syncRenameViewport);

  const body = $('#modalBody');
  let drag = null, suppress = false;
  body.addEventListener('pointerdown', ev => {
    if (!ev.target.closest('#changeSource') || !delivery || delivery.locked) return;
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, ghost: null, d: delivery };
  });
  window.addEventListener('pointermove', ev => {
    if (!drag || ev.pointerId !== drag.id) return;
    if (!drag.ghost && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 8) {
      const g = document.createElement('div');
      g.className = 'money-ghost'; g.innerHTML = billHtml(1);
      document.body.appendChild(g); drag.ghost = g;
    }
    if (drag.ghost) {
      ev.preventDefault();
      drag.ghost.style.left = ev.clientX + 'px'; drag.ghost.style.top = ev.clientY + 'px';
      const tray = $('#changeTray');
      if (tray) {
        const r = tray.getBoundingClientRect();
        tray.classList.toggle('drop-hover', ev.clientX >= r.left - 10 && ev.clientX <= r.right + 10 && ev.clientY >= r.top - 10 && ev.clientY <= r.bottom + 10);
      }
    }
  }, { passive: false });
  const end = ev => {
    if (!drag || ev.pointerId !== drag.id) return;
    const dr = drag; drag = null;
    if (!dr.ghost) return;
    dr.ghost.remove();
    suppress = true; setTimeout(() => { suppress = false; }, 350);
    const tray = $('#changeTray');
    if (tray) {
      tray.classList.remove('drop-hover');
      const r = tray.getBoundingClientRect();
      if (ev.type === 'pointerup' && delivery === dr.d && ev.clientX >= r.left - 12 && ev.clientX <= r.right + 12 && ev.clientY >= r.top - 12 && ev.clientY <= r.bottom + 12) changeBill(1);
    }
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  body.addEventListener('click', ev => {
    if (suppress && ev.target.closest('#changeSource')) { ev.stopImmediatePropagation(); ev.preventDefault(); }
  }, true);

  $('#parentSettingsBody').addEventListener('click', ev => {
    const set = ev.target.closest('[data-farm-math]');
    if (set) {
      const id = set.dataset.farmId, level = set.dataset.farmMath;
      if (!farmIds.includes(id)) return;
      if (id === kid) { S.math = level; save(); }
      else {
        const other = readFarm(id);
        if (other) { other.math = level; try { localStorage.setItem(SAVE_PREFIX + id, JSON.stringify(other)); } catch (e) {} }
      }
      Sound.play('pop'); renderParentFarms(); return;
    }
    if (ev.target.closest('#deleteSecondFarm')) {
      deleteConfirmId = farmIds[1] || null; renderParentFarms(); Sound.play('tap'); return;
    }
    if (ev.target.closest('#deleteFarmCancel')) { deleteConfirmId = null; renderParentFarms(); return; }
    if (ev.target.closest('#deleteFarmConfirm')) {
      const id = deleteConfirmId; deleteConfirmId = null;
      if (id && deleteSecondFarm(id)) {
        $('#parentSet').hidden = true;
        toast('두 번째 농장을 삭제했어요');
      }
    }
  });
}
let deleteConfirmId = null;
function renderParentFarms() {
  const box = $('#parentFarmSettings'); if (!box || !S) return;
  box.innerHTML = farmIds.map(id => {
    const s = id === kid ? S : (readFarm(id) || {});
    const level = DIFFICULTY_NAMES[s.math] ? s.math : 'easy';
    return '<div class="parent-farm"><div class="parent-label"><b>' + escapeFarm(farmName(id)) + '</b> · 수학 난이도' +
      (id === kid ? ' <small>(지금 농장)</small>' : '') + '</div><div class="math-levels">' +
      Object.entries(DIFFICULTY_NAMES).map(([lv, n]) => '<button type="button" class="card-btn ' + (level === lv ? 'on ' : '') + '" ' +
        (id === kid ? 'data-math="' + lv + '" ' : '') + 'data-farm-id="' + escapeFarm(id) + '" data-farm-math="' + lv + '">' + n + '</button>').join('') +
      '</div></div>';
  }).join('');
  const notes = { easy: '10까지 세기, 10 안의 덧셈', normal: '20 안의 덧셈과 거스름돈', hard: '100 안의 계산과 거스름돈' };
  $('#mathNote').textContent = notes[mathLevel()];
  const del = $('#parentDelete');
  if (farmIds.length < 2) { del.innerHTML = ''; return; }
  const second = farmIds[1];
  if (deleteConfirmId === second) {
    del.innerHTML = '<div class="delete-confirm"><b>“' + escapeFarm(farmName(second)) + '” 농장을 삭제할까요?</b><span>이 농장의 동물, 채소, 돈이 모두 사라지고 되돌릴 수 없어요.</span><div><button type="button" class="card-btn" id="deleteFarmCancel">취소</button><button type="button" class="card-btn danger" id="deleteFarmConfirm">삭제하기</button></div></div>';
  } else {
    del.innerHTML = '<button type="button" class="card-btn danger-soft" id="deleteSecondFarm">두 번째 농장 삭제 · ' + escapeFarm(farmName(second)) + '</button>';
  }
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
  $('#sellBtn').addEventListener('click', () => openModal('basket'));
  $('#orderBtn').addEventListener('click', () => openMailbox());
  bindPackDrag();
  $('#modalClose').addEventListener('click', () => { Sound.play('tap'); dismissModal(); });
  $('#celebrateOk').addEventListener('click', () => { Sound.play('tap'); closeCelebration(); });
  $('#clearAskGo').addEventListener('click', () => doClear());
  $('#clearAskNo').addEventListener('click', () => { Sound.play('tap'); closeClearPrompt(); });
  $('#modal').addEventListener('click', ev => { if (ev.target.id === 'modal') dismissModal(); });
  $('#modalBody').addEventListener('click', onModalClick);
  $('#soundBtn').addEventListener('click', () => { Sound.on = !Sound.on; if (!Sound.on && window.speechSynthesis) speechSynthesis.cancel(); if (S) { S.sound = Sound.on; save(); } Sound.play('tap'); refreshHud(); });
  $('#kidBtn').addEventListener('click', () => { openRename('rename'); });
  const paintBtn = $('#paintBtn');
  if (paintBtn) paintBtn.addEventListener('click', () => setPaintMode(!paintMode));
  const undoBtn = $('#undoBtn');
  if (undoBtn) undoBtn.addEventListener('click', undoPaint);
  const paintDone = $('#paintDone');
  if (paintDone) paintDone.addEventListener('click', () => setPaintMode(false));
  const moveCancel = $('#moveCancel');
  if (moveCancel) moveCancel.addEventListener('click', () => { cancelLongPress(); cancelMove(); });
  const musicBtn = $('#musicBtn');
  if (musicBtn) musicBtn.addEventListener('click', () => {
    if (!S) return;
    S.music = !S.music;
    if (S.music) Music.start(); else Music.stop();
    musicBtn.classList.toggle('on', !!S.music);
    save();
  });
  const parentBtn = $('#parentBtn');
  const syncParent = () => {
    const box = $('#parentSet'); if (!box || !S) return;
    deleteConfirmId = null;
    renderParentFarms();
  };
  if (parentBtn) parentBtn.addEventListener('click', () => { if (!S) return; save(); syncParent(); $('#parentSet').hidden = false; Sound.play('tap'); });
  const parentClose = $('#parentClose');
  if (parentClose) parentClose.addEventListener('click', () => { $('#parentSet').hidden = true; Sound.play('tap'); });
  const parentSet = $('#parentSet');
  if (parentSet) parentSet.addEventListener('click', ev => {
    if (ev.target.id === 'parentSet') parentSet.hidden = true;
  });
  bindFarmAndMoneyUI();
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else if (S) catchUp(); });
  window.addEventListener('pagehide', save);
  setInterval(save, 5000);

  initFarms();
  document.querySelectorAll('[data-money-art]').forEach(im => { im.src = moneyArt(im.dataset.moneyArt); });
  let last = null; try { last = localStorage.getItem(SAVE_PREFIX + 'last'); } catch (e) {}
  chooseKid(last && farmIds.includes(last) ? last : farmIds[0]);
  save();
  requestAnimationFrame(loop);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

  window.__farm = {
    layoutScene: opts => layoutScene(opts || {}).map(o => ({
      id: o.id, type: o.type, tiles: o.tiles,
      rects: o.rects.map(r => ({ x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 })),
      ground: o.ground
    })),
    layoutConflicts: opts => layoutConflicts(opts || {}),
    occupancyDuplicates: () => occupancyDuplicates.slice(),
    lockLabel: () => lockLabelRect(),
    unlockAllForTest: () => {
      S.plotsOwned = basePlotCount;
      S.penGrow[layoutName] = D.PEN_MAX_STEPS;
      const base = grownPen(D[layoutName].pen, D.PEN_MAX_STEPS);
      D.pen = { x0: base.x0 + penOffset[0], y0: base.y0 + penOffset[1], x1: base.x1 + penOffset[0], y1: base.y1 + penOffset[1] };
      rebuildPlots(); rebuildWild(); refreshGates(); refreshHud();
    },
    debug: () => ({ farmer: { x: farmer.x, y: farmer.y }, jobs: jobs.map(j => j.type), current: currentJob && { type: currentJob.type, phase: currentJob.phase, path: currentJob.path, pi: currentJob.pi }, mb: mailboxTile(), pk: pickupTile(), mail: JSON.parse(JSON.stringify(S.mail)), move: { ...moveState }, pen: { ...D.pen }, gate: gateTile(), actions: actionLog.slice(), paintMode, wood: S.wood }),
    walkable: (x, y) => farmerWalkable(x, y),
    planPath: (x, y, adj) => planPath(x, y, adj),
    placementValid: (kind, id, x, y) => placementValid(kind, id, x, y),
    customerRoute: () => customerRoute(),
    spriteHitsCustomers: (sprite, x, y) => spriteHitsCustomers(sprite, x, y),
    itemInfo: id => itemInfo(id),
    dropTestMove: (kind, id, ox, oy, x, y) => {
      const valid = placementValid(kind, id, x, y);
      startMove({ kind, id, x: ox, y: oy });
      moveState.x = x; moveState.y = y; moveState.valid = valid;
      dropMove();
      return valid;
    },
    testRoute: (kind, id, x, y) => {
      const tiles = moveFootprint(kind, id, x, y);
      let origin;
      if (kind === 'building') { const b = D.buildings.find(b => b.id === id); origin = buildingFoot(b); origin = footprintTiles(b.x, b.y, origin[0], origin[1]); }
      else if (kind === 'mailbox') origin = [mailboxTile()];
      else if (kind === 'pickup') origin = [pickupTile()];
      else origin = moveFootprint('pen', 'pen', D.pen.x0, D.pen.y0);
      return reachabilityOk(kind, id, x, y, tiles, new Set(origin.map(t => key(t[0], t[1]))));
    },
    delivery: () => delivery ? JSON.parse(JSON.stringify(delivery)) : null,
    visitors: () => JSON.parse(JSON.stringify(visitors)),
    addTestLetter: (custom) => {
      const L = makeLetter();
      if (custom) Object.assign(L, custom);
      S.mail.seq = (S.mail.seq || 0) + 1;
      L.id = 'L' + S.mail.seq;
      S.mail.letters.push(L); save(); refreshHud(); return L;
    },
    clearMail: () => { S.mail.letters = []; S.mail.accepted = []; refreshHud(); save(); },
    payProblem: L => payProblem(L),
    sumProblem: L => sumProblem(L),
    expansionTiles: () => penExpansionTiles(penLevel()).tiles,
    clearTiles: tiles => { tiles.forEach(([x, y]) => { const k = key(x, y); if (!S.cleared.includes(k)) S.cleared.push(k); }); rebuildWild(); refreshGates(); save(); },
    addWood: n => { S.wood = (S.wood || 0) + n; save(); },
    movers: () => JSON.parse(JSON.stringify(movers)),
    farmerAnim: () => ({ ...farmerAnim }),
    movableAt: (x, y) => movableAt(x, y),
    movePreview: (kind, id) => movePreview(kind, id),
    paintBlockReason: (x, y) => paintBlockReason(x, y),
    visualFree: (x, y) => {
      const o = lyBox(lyObject('test-free', 'field', [], [[x, y]], [{ t: [x, y], kind: 'field' }]));
      return !layoutScene({ reservePen: true, reserveDecor: true }).some(other => lyConflict(o, other, 0));
    },
    moveFootprint: (kind, id, x, y) => moveFootprint(kind, id, x, y),
    buildings: () => D.buildings.map(b => ({ id: b.id, x: b.x, y: b.y })),
    penExpandCheck: () => penExpandCheck(),
    penPlusTile: () => penPlusTile(),
    animalCap: () => animalCap(),
    paintTile: (x, y, t) => paintTile(x, y, t),
    undoPaint: () => undoPaint(),
    groundName: (x, y) => groundName(x, y),
    makeLetter: () => makeLetter(),
    makeMathProblem: L => makeMathProblem(L),
    todayPrice: (id, c) => todayPrice(id, c),
    setMath: v => { S.math = v; },
    mailCatchUp: t => mailCatchUp(t),
    plotStage: i => plotStage(S.plots[i]),
    plotProgress: i => plotProgress(S.plots[i]),

    state: () => JSON.parse(JSON.stringify(S)),
    setTimeScale: v => {
      if (S && v !== timeScale) {
        // 배율을 바꾸기 전까지의 진행을 보존해요
        S.plots.forEach(p => { if (p && p.crop) settle(p); });
        S.animals.forEach(a => {
          if (a.fedAt && !a.ready) {
            const elapsed = (now() - a.fedAt) * timeScale;
            a._scaledElapsed = elapsed;
          }
        });
      }
      const old = timeScale;
      timeScale = v;
      if (S && old !== v) S.animals.forEach(a => {
        if (a._scaledElapsed !== undefined) {
          a.fedAt = now() - (v ? a._scaledElapsed / v : 0);
          delete a._scaledElapsed;
        }
      });
    },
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
    reset: () => { farmIds.forEach(k => localStorage.removeItem(SAVE_PREFIX + k)); localStorage.removeItem(SAVE_PREFIX + 'last'); localStorage.removeItem(FARM_LIST_KEY); },
    formatMoney: n => formatMoney(n),
    changeProblem: (total, level) => makeChangeProblem(total, level),
    farms: () => farmIds.map(id => { const f = id === kid ? S : readFarm(id); return { id, name: farmName(id), math: f && f.math, current: id === kid }; }),
    farmSign: () => { const b = D.buildings.find(v => v.id === 'order_board'); if (!b) return null; const q = farmSignRect(b.x, b.y), r = canvas.getBoundingClientRect(); return q ? { x: r.left + sx(q.x0), y: r.top + sy(q.y0), w: (q.x1-q.x0)*view.scale, h: (q.y1-q.y0)*view.scale, name: farmName() } : null; },
  };
}

// ---------------------------------------------------------------- 화면 속 픽셀 그림은 정수 배율로
(function () {
  function normalize(im) {
    if (!(im instanceof HTMLImageElement) || !im.isConnected || !im.naturalWidth || !im.naturalHeight) return;
    if (!im.hasAttribute('data-pixel-original')) im.setAttribute('data-pixel-original', im.getAttribute('style') || '');
    else {
      const original = im.getAttribute('data-pixel-original');
      im.setAttribute('style', original);
    }
    const cs = getComputedStyle(im);
    const w = parseFloat(cs.width), h = parseFloat(cs.height);
    if (!w || !h) return;
    const nw = im.naturalWidth, nh = im.naturalHeight;
    const ratio = Math.min(w / nw, h / nh);
    const dpr = window.devicePixelRatio || 1;
    let scale;
    const mail = /assets\/mail\/b11_/.test(im.getAttribute('src') || '');
    if (ratio >= 0.78 || mail) {
      scale = Math.max(1, Math.round(ratio + 0.08));
      // 원래 상자보다 크게 늘어나 팝업을 넘치지 않도록 해요.
      if (scale > ratio * 1.28 && scale > 1) scale -= 1;
    } else if (dpr >= 2 && Number.isInteger(dpr)) {
      // 작은 가격 아이콘도 기기 픽셀에서는 정수 배율로 그려요.
      scale = Math.max(1, Math.round(ratio * dpr)) / dpr;
    } else {
      scale = 1;
    }
    im.style.setProperty('width', (nw * scale) + 'px', 'important');
    im.style.setProperty('height', (nh * scale) + 'px', 'important');
    im.style.setProperty('max-width', 'none', 'important');
    im.style.setProperty('max-height', 'none', 'important');
    im.style.setProperty('object-fit', 'fill', 'important');
    im.style.setProperty('image-rendering', 'pixelated', 'important');
    im.style.setProperty('flex-shrink', '0', 'important');
  }
  const all = () => document.querySelectorAll('img').forEach(normalize);
  document.addEventListener('load', e => { if (e.target instanceof HTMLImageElement) normalize(e.target); }, true);
  const observer = new MutationObserver(records => {
    const pending = new Set();
    for (const r of records) {
      if (r.type === 'attributes') {
        if (r.target instanceof HTMLImageElement) pending.add(r.target);
      } else r.addedNodes.forEach(n => {
        if (n instanceof HTMLImageElement) pending.add(n);
        else if (n instanceof Element) n.querySelectorAll('img').forEach(im => pending.add(im));
      });
    }
    pending.forEach(normalize);
  });
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  window.addEventListener('resize', all);
  all();
})();


init();
})();
