
// ---------------------------------------------------------------- 우편함 편지 주문
const CUSTOMERS = D.customers || [];
const MAIL_PRICE_BASE = { carrot: 1, tomato: 2, corn: 2, strawberry: 3, potato: 3, pumpkin: 4, egg: 3, duck_egg: 3, wool: 4, truffle: 5, milk: 4 };
function dayKey(t = now()) { const d = new Date(t); return d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate(); }
// 오늘의 가격: 손님과 날짜에 따라 조금씩 달라져요
function todayPrice(id, customer, t = now()) {
  const base = MAIL_PRICE_BASE[id] || 2;
  const h = hash2((customer || '').length * 7 + id.length * 3 + id.charCodeAt(0), dayKey(t));
  let p = base;
  if (h > 0.72) p = base + 1;
  else if (h < 0.2 && base > 1) p = base - 1;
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
    const id = ids[0];
    const p = prices[id];
    const maxQ = Math.max(2, Math.min(6, Math.floor(maxTotal / p)));
    need[id] = 2 + Math.floor(rng() * Math.max(1, maxQ - 1));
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
  return '<span class="price-tag"><img alt="" src="assets/ui/ui_coin.png">' + price + '</span>';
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
      body.innerHTML = '<div class="letter letter-anim"><div class="letter-from"><img alt="" src="' + customerImg(L.customer) + '"><b>' +
        ((CUSTOMERS.find(c => c.id === L.customer) || {}).name || '') + '의 편지</b></div>' +
        needsHtml(L, false) + '<div class="letter-text">' + letterText(L) + '</div>' +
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
    h += '<div class="mail-card"><img class="who" alt="" src="' + customerImg(L.customer) + '"><div>새 편지</div>' +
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
  if (extra.length) h += '<div class="letter-actions"><button type="button" class="card-btn" id="quickSell">남는 물건 팔기</button></div>';
  body.innerHTML = h;
}

// ---------------------------------------------------------------- 수학 문제
function makeChoices(answer, rng = Math.random) {
  const set = new Set([answer]);
  const deltas = [1, -1, 2, -2, 3, -3, 10, -10];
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
  if (kind === 'sum') {
    return { kind, answer: totalCount, choices: makeChoices(totalCount, rng), parts: ids.map(id => L.need[id]) };
  }
  if (kind === 'pack') {
    const id = ids[0];
    return { kind, id, answer: L.need[id] };
  }
  // 지불
  if (level === 'hard' && rng() < 0.5) {
    const pay = Math.ceil((totalPrice + 1) / 10) * 10;
    return { kind: 'change', answer: pay - totalPrice, pay, total: totalPrice, choices: makeChoices(pay - totalPrice, rng) };
  }
  return { kind: 'pay', answer: totalPrice, choices: makeChoices(totalPrice, rng), groups: ids.map(id => ({ id, q: L.need[id], price: L.prices[id] })) };
}

let delivery = null; // { letter, problem, tries, packed, phase }
function startDelivery(id) {
  const L = S.mail.accepted.find(l => l.id === id);
  if (!L || delivery) return;
  if (!Object.entries(L.need).every(([k, q]) => (S.inv[k] || 0) >= q)) return;
  delivery = { letter: L, problem: makeMathProblem(L), tries: 0, packed: {}, phase: 'pack', customer: null };
  // 물건 종류가 하나면 담기, 아니면 문제 종류에 따라
  if (delivery.problem.kind !== 'pack') delivery.phase = 'question';
  closeModal();
  const m = $('#modal'); m.hidden = false; m.dataset.kind = 'deliver';
  renderDelivery();
}
function renderDelivery() {
  const m = $('#modal'); if (m.hidden || m.dataset.kind !== 'deliver' || !delivery) return;
  const body = $('#modalBody'); const title = $('#modalTitle');
  const L = delivery.letter;
  const P = delivery.problem;
  if (delivery.phase === 'pack') {
    title.textContent = '상자에 담기';
    const id = P.id;
    const have = S.inv[id] || 0;
    const packed = delivery.packed[id] || 0;
    let items = '';
    for (let i = packed; i < have; i++) items += '<button type="button" data-pack="' + id + '"><img alt="" src="' + itemInfo(id).img + '"></button>';
    body.innerHTML = '<div class="letter"><div class="letter-text">' + itemInfo(id).name + ' ' + P.answer + '개를 담아요</div>' +
      '<div class="pack-area"><div class="pack-items">' + items + '</div><div class="pack-crate" id="packCrate"><img alt="" src="assets/mail/crate.png"><div class="pack-count">' + packed + ' / ' + P.answer + '</div></div></div></div>';
    return;
  }
  if (delivery.phase === 'question') {
    const hard = mathLevel() === 'hard';
    let q = '', visual = '';
    if (P.kind === 'sum') {
      title.textContent = '모두 몇 개일까?';
      q = P.parts.join(' + ') + ' = ?';
      visual = '<div class="dots">' + P.parts.map(n => Array.from({ length: n }, () => '<i></i>').join('')).join('<b>+</b>') + '</div>';
    } else if (P.kind === 'change') {
      title.textContent = '거스름돈은 얼마일까?';
      q = P.pay + ' − ' + P.total + ' = ?';
      visual = coinGroupsHtml(L);
    } else {
      title.textContent = '얼마 받으면 될까?';
      q = P.groups.map(g => itemInfo(g.id).name + ' ' + g.price + '코인 × ' + g.q + '개').join(' + ') + ' = ?';
      visual = coinGroupsHtml(L);
    }
    let answers;
    if (hard && P.kind !== 'sum') {
      answers = '<div class="num-show" id="numShow">' + (delivery.typed || '') + '</div><div class="numpad">' +
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => '<button type="button" data-digit="' + n + '">' + n + '</button>').join('') +
        '<button type="button" data-digit="del">←</button><button type="button" data-digit="ok">확인</button></div>';
    } else {
      answers = '<div class="answers">' + P.choices.map(c => '<button type="button" data-answer="' + c + '">' + c + '</button>').join('') + '</div>';
    }
    body.innerHTML = '<div class="letter"><div class="math-q">' + q + '</div>' + (delivery.hint ? visual : '') + answers +
      '<div class="letter-text" id="mathMsg">' + (delivery.msg || '') + '</div></div>';
    speak(title.textContent);
    return;
  }
  if (delivery.phase === 'done') {
    title.textContent = '고마워요!';
    body.innerHTML = '<div class="letter"><img alt="" src="' + customerImg(L.customer, 'happy') + '" style="width:96px;height:96px;object-fit:contain"><div class="letter-text">고마워요! 다음에 또 올게요.</div></div>';
  }
}
function coinGroupsHtml(L) {
  return '<div class="math-visual">' + Object.entries(L.need).map(([id, q]) => {
    let groups = '';
    for (let i = 0; i < q; i++) groups += '<span class="coin-group"><span class="coins">' + Array.from({ length: L.prices[id] }, () => '<img alt="" src="assets/ui/ui_coin.png">').join('') + '</span></span>';
    return '<span class="coin-group"><span class="lbl"><img alt="" src="' + itemInfo(id).img + '">' + L.prices[id] + '</span><span class="coins">' + groups + '</span></span>';
  }).join('') + '</div>';
}
function answerMath(v) {
  if (!delivery || delivery.phase !== 'question') return;
  if (v === delivery.problem.answer) {
    Sound.play('fanfare'); confettiBurst(50);
    delivery.msg = '정답이에요!';
    delivery.bonus = true;
    beginCustomerVisit();
  } else {
    delivery.tries++;
    Sound.play('nope2');
    delivery.hint = true;
    if (delivery.tries >= 2) {
      delivery.msg = '답은 ' + delivery.problem.answer + '이에요. 같이 세어 봐요!';
      delivery.bonus = false;
      setTimeout(() => { if (delivery) beginCustomerVisit(); }, 1800);
    } else {
      delivery.msg = '다시 해볼까?';
    }
    renderDelivery();
  }
}
function packOne(id) {
  if (!delivery || delivery.phase !== 'pack') return;
  const P = delivery.problem;
  const packed = delivery.packed[id] || 0;
  if (packed >= P.answer) {
    const c = $('#packCrate'); if (c) { c.classList.remove('hop'); void c.offsetWidth; c.classList.add('hop'); }
    Sound.play('plop');
    return;
  }
  delivery.packed[id] = packed + 1;
  Sound.play('pop');
  speak(countWord(packed + 1));
  renderDelivery();
  if (delivery.packed[id] >= P.answer) {
    delivery.bonus = true;
    setTimeout(() => { if (delivery) beginCustomerVisit(); }, 500);
  }
}

// 손님이 걸어와서 상자를 가져가요
const visitors = [];
function customerWalkable(x, y) {
  // 손님은 길과 마당을 걸어요. 울타리 안, 건물, 물은 피해요.
  if (insidePen(x, y)) return false;
  return farmerWalkable(x, y) || isPathTile(x, y);
}
function beginCustomerVisit() {
  if (!delivery) return;
  delivery.phase = 'visit';
  closeModal();
  const L = delivery.letter;
  const ent = D.entrance || [[-3, 8]];
  const start = ent[0], goal = pickupTile();
  const goals = standTilesNear(goal[0], goal[1]);
  let path = astar(start, goals.length ? goals : [start], (x, y) => customerWalkable(x, y) || (x === start[0] && y === start[1]));
  if (!path) path = [start, goal];
  visitors.push({ customer: L.customer, path, pi: 0, x: start[0], y: start[1], dir: 'south', state: 'in', t: 0, moving: false, ph: 0 });
}
function updateVisitors(dt) {
  visitors.forEach(v => {
    if (v.state === 'happy') {
      v.t += dt;
      if (v.t > 1.6) { v.state = 'out'; v.path = v.path.slice().reverse(); v.pi = 0; }
      return;
    }
    if (v.pi >= v.path.length) {
      v.moving = false;
      if (v.state === 'in') {
        v.state = 'happy'; v.t = 0;
        finishDeliveryPay();
      } else if (v.state === 'out') {
        v.state = 'gone';
      }
      return;
    }
    const [tx, ty] = v.path[v.pi];
    const dx = tx - v.x, dy = ty - v.y, d = Math.hypot(dx, dy);
    if (d < 0.08) { v.pi++; return; }
    const step = 1.8 * dt;
    v.x += dx / d * Math.min(step, d);
    v.y += dy / d * Math.min(step, d);
    v.moving = true; v.ph += dt * 8;
    const hx = dx - dy, vy = dx + dy;
    v.dir = Math.abs(hx) > Math.abs(vy) ? (hx > 0 ? 'east' : 'west') : (vy > 0 ? 'south' : 'north');
  });
  for (let i = visitors.length - 1; i >= 0; i--) if (visitors[i].state === 'gone') visitors.splice(i, 1);
}
function finishDeliveryPay() {
  if (!delivery) return;
  const L = delivery.letter;
  const total = Object.keys(L.need).reduce((a, id) => a + L.need[id] * L.prices[id], 0);
  Object.entries(L.need).forEach(([id, q]) => { S.inv[id] = Math.max(0, (S.inv[id] || 0) - q); });
  S.coins += total;
  if (delivery.bonus) S.stars += 1;
  S.mail.accepted = S.mail.accepted.filter(l => l.id !== L.id);
  const pk = pickupTile();
  burst(pk[0], pk[1], 'heart', 8);
  confettiBurst(40);
  Sound.play('chaching');
  const c = tileCenter(pk[0], pk[1]);
  flyDom('assets/ui/ui_coin.png', c.x, c.y - 10, '#coinNum');
  addFloat(pk[0], pk[1], '+' + total + ' 동전', '#fff4b8');
  speak('고마워요!');
  farmerReact('jump');
  delivery = null;
  save(); refreshHud(); checkUnlocks();
}
function drawVisitors() {
  visitors.forEach(v => {
    const c = tileCenter(v.x, v.y);
    const happy = v.state === 'happy';
    const sheet = IMG['assets/customers/customer_' + v.customer + '_walk_' + v.dir + '.png'];
    const still = IMG[customerImg(v.customer, happy ? 'happy' : 'portrait')];
    let img = still, frame = null;
    if (!happy && v.moving && sheet) {
      const fw = sheet.height;
      const fr = Math.floor(v.ph) % Math.max(1, Math.round(sheet.width / fw));
      img = sheet; frame = { x: fr * fw, y: 0, w: fw, h: sheet.height };
    } else if (happy) {
      img = IMG['assets/customers/customer_' + v.customer + '_happy.png'] || still;
    }
    if (!img) return;
    drawGroundShadow(c.x, c.y + TH / 2, 18, view.scale, 0.28);
    const hop = happy ? Math.abs(Math.sin(v.t * 8)) * 4 : 0;
    drawAnchored(img, c.x, c.y + TH / 2 - hop, 0.9, frame);
  });
}
function drawMailbox() {
  const mb = mailboxTile();
  const flag = S.mail && S.mail.letters.length > 0;
  const img = IMG[flag ? 'assets/mail/mailbox_flag.png' : 'assets/mail/mailbox_closed.png'];
  const c = tileCenter(mb[0], mb[1]);
  if (img) {
    drawGroundShadow(c.x, c.y + TH / 2, 14, view.scale, 0.25);
    drawAnchored(img, c.x, c.y + TH / 2, 1);
  }
  if (flag) {
    const bob = Math.sin(performance.now() / 220) * 3;
    const env = IMG['assets/mail/envelope.png'];
    if (env) ctx.drawImage(env, Math.round(sx(c.x) - 10 * view.scale), Math.round(sy(c.y - 34 + bob) ), 20 * view.scale, 20 * view.scale);
  }
  const pk = pickupTile();
  const pc = tileCenter(pk[0], pk[1]);
  const table = IMG['assets/mail/pickup_table.png'];
  const crate = IMG['assets/mail/crate.png'];
  if (table) drawAnchored(table, pc.x, pc.y + TH / 2, 0.8);
  if (crate) drawAnchored(crate, pc.x, pc.y + TH / 2 - 6, 0.7);
}
