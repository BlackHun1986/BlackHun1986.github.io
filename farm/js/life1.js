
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
    D.pen = { x0: D.pen.x0 + penOffset[0], y0: D.pen.y0 + penOffset[1], x1: D.pen.x1 + penOffset[0], y1: D.pen.y1 + penOffset[1] };
    (D.scenery || []).forEach(d => {
      if (!/bld_coop|feed_trough/.test(d.sprite)) return;
      if (!d._base) d._base = [d.x, d.y];
      d.x = d._base[0] + penOffset[0]; d.y = d._base[1] + penOffset[1];
    });
  } else {
    (D.scenery || []).forEach(d => { if (d._base && /bld_coop|feed_trough/.test(d.sprite)) { d.x = d._base[0]; d.y = d._base[1]; } });
  }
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
  flowers: { name: '꽃밭', tile: 'tile_grass_flowers_plain', cost: 0 },
  sand:    { name: '모래', tile: 'tile_sand', cost: 0 },
  field:   { name: '밭', tile: 'tile_soil_dry', cost: 5 },
  water:   { name: '물', tile: 'tile_water', cost: 0 },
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
    const dx = tx - farmer.x, dy = ty - farmer.y, d = Math.hypot(dx, dy);
    if (d < 0.08) { job.pi++; return; }
    const fast = isPathTile(Math.round(farmer.x), Math.round(farmer.y)) ? 1.3 : 1;
    const step = 2.3 * sp * fast * dt;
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
  startAction(name, name === 'wave' ? 1.2 : 0.9);
  farmerAnim.idle = true;
  farmer.dir = 'south';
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
    img.style.transform = 'translate(' + (x1 - x0) + 'px,' + (y1 - y0) + 'px) scale(.6)';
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
