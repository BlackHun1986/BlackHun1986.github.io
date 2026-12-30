
// ---------------------------------------------------------------- 우리(울타리) 넓히기
function penStepCost(level) {
  return { coins: [40, 80, 140][level] || 140, wood: [4, 8, 12][level] || 12 };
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
  const { tiles } = penExpansionTiles(level);
  for (const [x, y] of tiles) {
    const k = key(x, y);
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
    toast('동전 ' + cost.coins + '개와 나무 ' + cost.wood + '개가 필요해요');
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
  if (!inGrid(x, y) || x < -6 || x > 24 || y < -6 || y > 26) return 'outside';
  const k = key(x, y);
  const tag = occupied.get(k);
  if (tag === 'building' || tag === 'fence' || tag === 'tree' || tag === 'rock' || tag === 'water') return 'occupied';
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
  if (why) { shakeTiles.set(key(x, y), performance.now()); Sound.play('nope2'); return false; }
  const st = paintStore();
  const k = key(x, y);
  const before = currentGroundType(x, y);
  if (before === type) return false;
  const pi = plotIndex[k];
  const wasField = pi !== undefined && plotOwned(pi);
  if (type === 'field') {
    if (totalPlotsOwned() >= D.MAX_PLOTS + 6) { toast('밭이 너무 많아요'); Sound.play('nope'); return false; }
    if (S.coins < GROUND_TYPES.field.cost) { toast('동전이 모자라요'); Sound.play('nope'); return false; }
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
  if (u.field) st.fields[u.k] = true; else delete st.fields[u.k];
  if (u.ground) st.ground[u.k] = u.ground; else delete st.ground[u.k];
  if (u.coins) S.coins -= u.coins;
  rebuildPlots();
  Sound.play('pop');
  save(); refreshHud(); updatePaintUi();
}
function buildPalette() {
  const pal = $('#palette'); if (!pal) return;
  pal.innerHTML = '';
  Object.entries(GROUND_TYPES).forEach(([id, g]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pal' + (paintSel === id ? ' on' : ''); b.dataset.ground = id;
    b.innerHTML = '<img alt="" src="assets/tiles/' + g.tile + '.png"><span>' + g.name + '</span>' + (g.cost ? '<small>🪙' + g.cost + '</small>' : '');
    b.addEventListener('click', () => { paintSel = id; Sound.play('tap'); buildPalette(); });
    pal.appendChild(b);
  });
}
function updatePaintUi() {
  const pal = $('#palette'), pb = $('#paintBtn'), ub = $('#undoBtn'), pd = $('#paintDone');
  if (!pal) return;
  pal.hidden = !paintMode;
  ub.hidden = !paintMode; pd.hidden = !paintMode;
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
function placementValid(kind, id, x, y) {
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
  for (const [tx, ty] of tiles) {
    if (tx < -6 || tx > 24 || ty < -6 || ty > 26) return false;
    const k = key(tx, ty);
    if (own.has(k)) continue;
    const tag = occupied.get(k);
    if (tag && tag !== 'behind-tree' && !(kind === 'pen' && tag === 'decor')) return false;
    if (isWildTile(tx, ty) && plotIndex[k] === undefined) return false;
    if (paintedGround(tx, ty) === 'water') return false;
    if (pathSet.has(k) && kind !== 'pen') {
      // 손님이 다니는 길을 막지 않아요
      return false;
    }
    const mb = mailboxTile(), pk = pickupTile();
    if (kind !== 'mailbox' && tx === mb[0] && ty === mb[1]) return false;
    if (kind !== 'pickup' && tx === pk[0] && ty === pk[1]) return false;
    if (((S && S.stumps) || []).includes(k)) return false;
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
function startMove(obj) {
  moveState.active = true; moveState.kind = obj.kind; moveState.id = obj.id;
  moveState.ox = obj.x; moveState.oy = obj.y; moveState.x = obj.x; moveState.y = obj.y;
  moveState.valid = true;
  $('#moveCancel').hidden = false;
  Sound.play('pop');
  if (navigator.vibrate) try { navigator.vibrate(30); } catch (e) {}
}
function cancelMove() {
  moveState.active = false;
  $('#moveCancel').hidden = true;
  Sound.play('plop');
}
function dropMove() {
  if (!moveState.active) return;
  const { kind, id, x, y, ox, oy, valid } = moveState;
  moveState.active = false;
  $('#moveCancel').hidden = true;
  if (!valid || (x === ox && y === oy)) { Sound.play('plop'); return; }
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
  save();
}
function drawMoveOverlay() {
  if (!moveState.active) return;
  const tiles = moveFootprint(moveState.kind, moveState.id, moveState.x, moveState.y);
  const s = view.scale;
  tiles.forEach(([x, y]) => {
    const c = tileCenter(x, y);
    ctx.fillStyle = moveState.valid ? 'rgba(90, 210, 80, 0.45)' : 'rgba(230, 70, 60, 0.45)';
    ctx.beginPath();
    ctx.moveTo(sx(c.x - TW / 2), sy(c.y)); ctx.lineTo(sx(c.x), sy(c.y - TH / 2));
    ctx.lineTo(sx(c.x + TW / 2), sy(c.y)); ctx.lineTo(sx(c.x), sy(c.y + TH / 2));
    ctx.closePath(); ctx.fill();
  });
}
