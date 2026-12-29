/* 수학 놀이터 — 화면 흐름과 놀이 진행 */
(() => {
  'use strict';
  const P = window.MATH_PROBLEMS;
  const A = window.MATH_AUDIO;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const STORE_KEY = 'math_playground_v1';
  const STICKERS = [
    { img: 'img/mascot_hi.webp', name: '안녕 보리 곰' },
    { img: 'img/op_add.webp', name: '사과 모으기' },
    { img: 'img/o_사과.webp', name: '빨간 사과' },
    { img: 'img/op_sub.webp', name: '딸기 먹는 새' },
    { img: 'img/o_딸기.webp', name: '달콤 딸기' },
    { img: 'img/mascot_think.webp', name: '생각하는 보리' },
    { img: 'img/op_mul.webp', name: '귤 바구니 셋' },
    { img: 'img/o_별.webp', name: '반짝 별' },
    { img: 'img/basket.webp', name: '소풍 바구니' },
    { img: 'img/op_div.webp', name: '쿠키 나누기' },
    { img: 'img/cookie.webp', name: '초코칩 쿠키' },
    { img: 'img/plate.webp', name: '꽃무늬 접시' },
    { img: 'img/o_나비.webp', name: '노랑 나비' },
    { img: 'img/mascot_cheer.webp', name: '신나는 보리' },
    { img: 'img/o_무지개.webp', name: '무지개' },
    { img: 'img/mascot_star.webp', name: '수학 왕 보리' },
  ];
  const STICKER_EVERY = 3;

  const defaultState = () => ({ stars: 0, best: {}, solved: 0, plays: {} });
  let S = defaultState();
  try { const raw = localStorage.getItem(STORE_KEY); if (raw) S = Object.assign(defaultState(), JSON.parse(raw)); } catch (_) {}
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (_) {} }
  const unlockedStickers = () => Math.min(STICKERS.length, 1 + Math.floor(S.stars / STICKER_EVERY));

  const view = { screen: 'home', op: null, level: null };
  let round = null;

  const main = $('#mainView');
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function updateTop() {
    $('#starCount').textContent = S.stars;
    $('#stickerCount').textContent = unlockedStickers() + '/' + STICKERS.length;
    $('#soundBtn').textContent = A.isMuted() ? '🔇' : '🔊';
    const back = $('#backBtn');
    const hub = $('#hubBtn');
    if (view.screen === 'home') { back.classList.add('hidden'); hub.classList.remove('hidden'); }
    else { back.classList.remove('hidden'); hub.classList.add('hidden'); }
    $('#backTxt').textContent = view.screen === 'levels' ? '홈으로' : (view.screen === 'play' || view.screen === 'result') ? '난이도로' : '홈으로';
    const titles = { home: '수학 놀이터', levels: view.op ? P.OPS[view.op].name + ' 놀이' : '', play: '', result: '결과' };
    if (view.screen === 'play' && view.op) $('#topTitle').textContent = P.OPS[view.op].name + ' · ' + P.LEVELS[view.level].icon + ' ' + P.LEVELS[view.level].name;
    else $('#topTitle').textContent = titles[view.screen] || '수학 놀이터';
    document.body.dataset.screen = view.screen;
    document.body.dataset.op = view.op || '';
  }

  function go(screen, opts = {}) {
    A.stop();
    clearFx();
    hideToast();
    Object.assign(view, { screen }, opts);
    if (screen !== 'play') round = null;
    render();
    window.scrollTo(0, 0);
  }

  // 그림 영역이 남은 공간보다 크면 비율을 유지한 채 줄여서 스크롤 없이 한 화면에 보여 줘요
  function fitVisual() {
    const v = $('#visual'), inner = $('#visualInner');
    if (!v || !inner) return;
    inner.style.transform = '';
    inner.style.width = '100%';
    const availH = v.clientHeight;
    const availW = v.clientWidth;
    if (inner.offsetHeight <= 0 || availH <= 0) return;
    // 폭을 넓혀 배치하면 줄바꿈이 줄어 높이가 낮아질 수 있으므로, 들어갈 때까지 조금씩 줄여 가며 가장 큰 배율을 찾아요
    let k = 1;
    for (let i = 0; i < 40; i++) {
      inner.style.width = (100 / k) + '%';
      const h = inner.offsetHeight * k;
      const w = inner.scrollWidth * k;
      if (h <= availH + 0.5 && w <= availW + 1) break;
      k = Math.max(0.2, k - 0.025);
      if (k <= 0.2) break;
    }
    if (k < 0.999) {
      inner.style.width = (100 / k) + '%';
      inner.style.transform = 'scale(' + k.toFixed(4) + ')';
    } else {
      inner.style.width = '100%';
      inner.style.transform = '';
    }
    v.dataset.fit = k.toFixed(3);
  }
  let fitQueued = false;
  function queueFit() { if (fitQueued) return; fitQueued = true; requestAnimationFrame(() => { fitQueued = false; fitVisual(); }); }
  window.addEventListener('resize', queueFit);
  window.addEventListener('orientationchange', queueFit);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', queueFit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueFit);
  document.addEventListener('load', (e) => { if (e.target && e.target.tagName === 'IMG') queueFit(); }, true);

  function render() {
    updateTop();
    queueFit();
    if (view.screen === 'home') renderHome();
    else if (view.screen === 'levels') renderLevels();
    else if (view.screen === 'play') renderPlay();
    else if (view.screen === 'result') renderResult();
  }

  // ---------------- 홈 ----------------
  function opStars(op) {
    return P.LEVEL_ORDER.reduce((s, l) => s + (S.best[op + '_' + l] || 0), 0);
  }
  function renderHome() {
    const next = unlockedStickers() < STICKERS.length ? STICKER_EVERY - (S.stars % STICKER_EVERY) : 0;
    const pct = Math.min(100, ((S.stars % STICKER_EVERY) / STICKER_EVERY) * 100);
    main.innerHTML = `
      <section class="hero">
        <img class="hero-bg" src="img/hero.webp" alt="들판 탁자에서 사과와 블록을 정리하는 보리 곰" />
        <div class="hero-content">
          <img class="hero-mascot" id="heroMascot" src="img/mascot_hi.webp" alt="손 흔드는 보리 곰" />
          <div class="hero-text">
            <div class="speech">🐻 안녕! 덧셈부터 나눗셈까지, 차례대로 재미있게 놀아 볼까요?</div>
            <h1 class="hero-title">수학 놀이터</h1>
            <p class="hero-sub">그림으로 세고, 수직선에서 뛰고, 접시에 나눠 담으며 사칙연산을 배워요!</p>
            <div class="hero-progress">
              <span>🎁 ${next ? '다음 스티커까지 별 ' + next + '개' : '스티커를 모두 모았어요!'}</span>
              <div class="bar"><i style="width:${unlockedStickers() >= STICKERS.length ? 100 : pct}%"></i></div>
            </div>
          </div>
        </div>
      </section>
      <div class="section-label"><span>놀이 순서</span><small>덧셈 → 뺄셈 → 곱셈 → 나눗셈</small></div>
      <section class="op-grid" aria-label="연산 고르기">
        ${P.OP_ORDER.map((id, i) => {
          const o = P.OPS[id];
          return `<button class="op-card op-${id}" data-op="${id}" type="button" style="--c:${o.color};--s:${o.soft}">
            <span class="op-order">${i + 1}</span>
            <span class="op-img-wrap"><img src="${o.img}" alt="${o.name} 그림" /></span>
            <span class="op-info">
              <span class="op-name"><span class="op-sign">${o.sign}</span> ${o.name}</span>
              <span class="op-desc">${o.desc}</span>
              <span class="op-levels">${P.LEVEL_ORDER.map(l => `<span class="mini-lv">${P.LEVELS[l].icon}${'★'.repeat(S.best[id + '_' + l] || 0)}${'☆'.repeat(3 - (S.best[id + '_' + l] || 0))}</span>`).join('')}</span>
            </span>
            <span class="op-go">놀러 가기 ▶</span>
          </button>`;
        }).join('')}
      </section>
    `;
    $$('.op-card', main).forEach(b => b.addEventListener('click', () => {
      A.sfx('tap');
      const op = b.dataset.op;
      go('levels', { op });
      A.playSequence(['name_' + op, 'pick_level'], 200);
    }));
    $('#heroMascot').addEventListener('click', () => { A.sfx('pop'); A.play('welcome'); });
  }

  // ---------------- 난이도 ----------------
  function renderLevels() {
    const o = P.OPS[view.op];
    main.innerHTML = `
      <section class="level-head" style="--c:${o.color};--s:${o.soft}">
        <img class="lh-img" src="${o.img}" alt="" />
        <div>
          <div class="lh-kicker">${P.OP_ORDER.indexOf(view.op) + 1}번째 놀이</div>
          <h2 class="lh-title"><span class="op-sign">${o.sign}</span> ${o.name} 놀이</h2>
          <p class="lh-sub">난이도를 골라 주세요. 한 판에 문제 ${P.ROUND_LEN}개가 나와요.</p>
        </div>
      </section>
      <section class="level-grid" style="--c:${o.color};--s:${o.soft}">
        ${P.LEVEL_ORDER.map(l => {
          const L = P.LEVELS[l];
          const best = S.best[view.op + '_' + l] || 0;
          return `<button class="level-card lv-${l}" data-level="${l}" type="button">
            <span class="lv-icon">${L.icon}</span>
            <span class="lv-name">${L.name}</span>
            <span class="lv-desc">${P.LEVEL_DESC[view.op][l]}</span>
            <span class="lv-stars">${'★'.repeat(best)}<span class="off">${'★'.repeat(3 - best)}</span></span>
            <span class="lv-start">시작하기 ▶</span>
          </button>`;
        }).join('')}
      </section>
      <section class="op-switch" aria-label="다른 연산">
        ${P.OP_ORDER.map(id => `<button type="button" class="op-chip ${id === view.op ? 'on' : ''}" data-op="${id}" style="--c:${P.OPS[id].color}">${P.OPS[id].sign} ${P.OPS[id].name}</button>`).join('')}
      </section>
    `;
    $$('.level-card', main).forEach(b => b.addEventListener('click', () => { A.sfx('tap'); startRound(view.op, b.dataset.level); }));
    $$('.op-chip', main).forEach(b => b.addEventListener('click', () => { A.sfx('tap'); go('levels', { op: b.dataset.op }); }));
  }

  // ---------------- 한 판 ----------------
  function startRound(op, level) {
    const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    round = {
      op, level, rng: P.mulberry32(seed),
      problems: P.makeRound(op, level, P.mulberry32(seed)),
      idx: 0, firstTry: 0, mistakes: 0, earned: 0, results: [],
    };
    go('play', { op, level });
  }

  function renderPlay() {
    if (!round) { go('levels'); return; }
    renderProblem();
  }

  const KIND_LABEL = {
    picture: '그림 보고 더하기', count: '눌러서 세어 보기', line: '수직선 깡충깡충', pad: '숫자판으로 답하기',
    tenframe: '십 칸 판', missing: '빈칸 찾기', vertical: '세로셈', take: '덜어 내고 세기',
    groups: '묶음 세기', array: '줄줄이 배열', repeat: '똑같이 여러 번 더하기', gugu: '구구단 카드', choice: '얼마일까요?',
    share: '접시에 나눠 담기', shared: '똑같이 나눈 접시', divgroups: '몇 묶음일까요?', inverse: '곱셈 거꾸로',
  };

  function renderProblem() {
    clearFx();
    const p = round.problems[round.idx];
    round.attempts = 0;
    round.locked = false;
    round.padValue = '';
    round.share = null;
    const o = P.OPS[round.op];
    main.innerHTML = `
      <section class="play" style="--c:${o.color};--s:${o.soft}">
        <div class="play-top">
          <div class="progress-dots" aria-label="문제 ${round.idx + 1} / ${round.problems.length}">
            ${round.problems.map((_, i) => `<span class="dot ${i < round.idx ? (round.results[i] ? 'ok' : 'miss') : ''} ${i === round.idx ? 'cur' : ''}">${i < round.idx ? (round.results[i] ? '★' : '·') : ''}</span>`).join('')}
          </div>
          <div class="kind-chip">${esc(KIND_LABEL[p.kind] || '')}</div>
          <div class="round-stars">⭐ <span id="roundStars">${round.earned}</span></div>
        </div>
        <div class="q-card${p.input === 'pad' && p.visual !== 'vertical' ? ' pad-dup' : ''}" id="qCard">
          <div class="q-prompt-row">
            <img class="q-mascot" id="qMascot" src="img/mascot_think.webp" alt="생각하는 보리 곰" />
            <div class="q-prompt" id="qPrompt">${esc(p.prompt)}</div>
            <button class="icon-btn speak-btn" id="speakBtn" type="button" aria-label="문제 다시 듣기">🔈</button>
          </div>
          <div class="visual" id="visual"><div class="visual-inner" id="visualInner">${visualHTML(p)}</div></div>
          <div class="answer-zone" id="answerZone">${answerHTML(p)}</div>
          <div class="feedback hidden" id="feedback" role="status" aria-live="polite"></div>
        </div>
      </section>
    `;
    bindVisual(p);
    bindAnswer(p);
    fitVisual();
    $('#speakBtn').addEventListener('click', () => speakProblem(p));
    speakProblem(p);
  }

  function speakProblem(p) {
    if (p.speech && p.speech.length) A.playSequence(p.speech, 110);
    else if (p.blank !== 'result') A.play('count_start');
  }

  // ---------- 그림 ----------
  function objImg(p, cls = '', attrs = '') {
    const src = p.obj ? p.obj.img : 'img/o_사과.webp';
    return `<img class="obj ${cls}" src="${src}" alt="" draggable="false" ${attrs} />`;
  }
  function groupHTML(p, n, cls, startIdx = 0, mark = null) {
    let h = '';
    for (let i = 0; i < n; i++) {
      const gone = mark && i >= n - mark;
      h += `<span class="obj-cell ${gone ? 'gone' : ''}" data-count="${startIdx + i + 1}">${objImg(p, cls)}${gone ? '<span class="gone-x">✖</span>' : ''}<span class="count-badge"></span></span>`;
    }
    return h;
  }

  // 폰에서는 묶음이 많으면 바구니 그림이 너무 작아지므로, 같은 수를 줄줄이 배열로 보여 줘요
  function phoneGroupsAsArray(p) {
    if (p.visual !== 'groups') return false;
    if (window.innerWidth <= 720) return p.b >= 4 || (p.input === 'pad' && p.b >= 3);
    // 높이가 낮은 태블릿(가로 712~720)에서도 묶음이 많으면 배열로 보여 그림이 작아지지 않게 해요
    return window.innerHeight <= 760 && p.b >= 6;
  }
  function visualHTML(p) {
    const sign = P.OPS[p.op].sign;
    const blankBox = '<span class="blank-box" id="blankBox">?</span>';
    const eq = (res) => {
      const A_ = p.blank === 'a' ? blankBox : p.a;
      const B_ = p.blank === 'b' ? blankBox : p.b;
      const R_ = p.blank === 'result' ? (res == null ? blankBox : res) : resultOf(p);
      return `<div class="equation"><span class="eq-n">${A_}</span><span class="eq-s">${sign}</span><span class="eq-n">${B_}</span><span class="eq-s">=</span><span class="eq-n eq-r">${R_}</span></div>`;
    };
    switch (p.visual) {
      case 'addpic':
        return `<div class="pic-add">
            <div class="basket-group"><div class="grp grp-a">${groupHTML(p, p.a, '', 0)}</div><div class="grp-label">${p.a}</div></div>
            <div class="pic-sign">+</div>
            <div class="basket-group"><div class="grp grp-b">${groupHTML(p, p.b, '', p.a)}</div><div class="grp-label">${p.b}</div></div>
            <div class="pic-sign">=</div>
            <div class="pic-q" id="picQ">?</div>
          </div>
          ${p.tapCount ? '<div class="tap-hint">👆 그림을 누르면 번호가 붙어요 <span id="tapCountLbl"></span></div>' : ''}
          <div class="equation small">${p.a} + ${p.b} = <span class="blank-box" id="blankBox">?</span></div>`;
      case 'takepic':
        return `<div class="pic-take">
            <div class="grp take-grp">${groupHTML(p, p.a, '', 0, p.b)}</div>
            <div class="take-legend"><span class="lg-gone">✖</span> 덜어 낸 ${p.obj.one} ${p.b}${p.obj.counter}</div>
          </div>
          ${p.tapCount ? '<div class="tap-hint">👆 남은 그림을 눌러 세어 보세요 <span id="tapCountLbl"></span></div>' : ''}
          <div class="equation small">${p.a} − ${p.b} = <span class="blank-box" id="blankBox">?</span></div>`;
      case 'line': return numberLineHTML(p) + eq();
      case 'tenframe': return tenFrameHTML(p) + eq();
      case 'vertical': return verticalHTML(p);
      case 'missing': return eq();
      case 'equation': return eq();
      case 'groups': if (phoneGroupsAsArray(p)) return arrayHTML(p, '묶음') + `<div class="equation small">${p.a} × ${p.b} = <span class="blank-box" id="blankBox">?</span></div>`;
        return groupsHTML(p) + `<div class="equation small">${p.a} × ${p.b} = <span class="blank-box" id="blankBox">?</span></div>`;
      case 'array': return arrayHTML(p) + `<div class="equation small">${p.a} × ${p.b} = <span class="blank-box" id="blankBox">?</span></div>`;
      case 'repeat': return `<div class="repeat-row">${Array.from({ length: p.b }, () => `<span class="rep-n">${p.a}</span>`).join('<span class="rep-plus">+</span>')}<span class="rep-plus">=</span><span class="blank-box" id="blankBox">?</span></div>
          <div class="equation small">${p.a} × ${p.b} = <span class="blank-box" id="blankBox2">?</span></div>`;
      case 'gugu': return `<div class="gugu-card"><div class="gugu-dan">${p.a}단</div><div class="equation big">${p.a} <span class="eq-s">×</span> ${p.b} <span class="eq-s">=</span> <span class="blank-box" id="blankBox">?</span></div></div>`;
      case 'share': return shareHTML(p, false);
      case 'shared': return shareHTML(p, true);
      case 'divgroups': return divGroupsHTML(p) + `<div class="equation small">${p.a} ÷ ${p.b} = <span class="blank-box" id="blankBox">?</span></div>`;
      case 'inverse': return `<div class="gugu-card inverse"><div class="gugu-dan">거꾸로 구구단</div><div class="equation big">${p.b} <span class="eq-s">×</span> <span class="blank-box" id="blankBox">?</span> <span class="eq-s">=</span> ${p.a}</div><div class="inv-sub">${p.a} ÷ ${p.b} = ?</div></div>`;
    }
    return eq();
  }
  function resultOf(p) {
    if (p.op === 'add') return p.a + p.b;
    if (p.op === 'sub') return p.a - p.b;
    if (p.op === 'mul') return p.a * p.b;
    return p.a / p.b;
  }

  function numberLineHTML(p) {
    const max = p.level === 'easy' ? 10 : 20;
    const start = p.a;
    const end = resultOf(p);
    const X = (v) => 40 + (v / max) * 920;
    const base = 118;
    let ticks = '';
    for (let i = 0; i <= max; i++) {
      const x = X(i);
      const major = i % 5 === 0;
      ticks += `<line x1="${x}" y1="${base - (major ? 12 : 8)}" x2="${x}" y2="${base + (major ? 12 : 8)}" stroke="${major ? '#8C745E' : '#B39C84'}" stroke-width="${major ? 4 : 3}" stroke-linecap="round"/>`;
      // 출발 동그라미와 도착 '?' 동그라미가 덮는 숫자는 그리지 않아요 (겹침 방지, 도착 숫자 = 정답이 비치지 않게)
      if (i !== start && i !== end) ticks += `<text class="nl-num${max === 20 && i % 5 !== 0 ? ' nl-minor' : ''}" x="${x}" y="${base + 42}" text-anchor="middle" font-size="${max === 20 ? 32 : 36}" font-weight="700" fill="#6b4f3a" font-family="Gothic A1, sans-serif">${i}</text>`;
    }
    const hopStep = Math.min(0.3, 1.2 / Math.max(1, p.b));
    const dir = p.op === 'add' ? 1 : -1;
    const col = p.op === 'add' ? '#FF7B6B' : '#4FA3E3';
    let hops = '';
    for (let k = 0; k < p.b; k++) {
      const from = start + dir * k, to = from + dir;
      const x1 = X(from), x2 = X(to);
      const h = Math.min(70, 34 + Math.abs(x2 - x1) * 0.5);
      hops += `<g class="hop" style="animation-delay:${(0.15 + k * hopStep).toFixed(2)}s"><path d="M ${x1} ${base - 14} Q ${(x1 + x2) / 2} ${base - 14 - h * 2} ${x2} ${base - 14}" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round"/>`;
      if (Math.abs(x2 - x1) > 30 || p.b <= 6) hops += `<circle cx="${(x1 + x2) / 2}" cy="${base - 14 - h}" r="14" fill="${col}"/><text x="${(x1 + x2) / 2}" y="${base - 14 - h + 6}" text-anchor="middle" font-size="17" fill="#fff" font-family="Jua, sans-serif">${k + 1}</text>`;
      hops += '</g>';
    }
    const marker = (v, label, cls, delay) => `<g class="${cls}" style="animation-delay:${delay}s"><circle cx="${X(v)}" cy="${base}" r="19" fill="#fff" stroke="${col}" stroke-width="4"/><text x="${X(v)}" y="${base + 8}" text-anchor="middle" font-size="22" font-family="Jua, sans-serif" fill="${col}">${label}</text></g>`;
    return `<div class="nline-wrap">
      <svg class="nline-svg" viewBox="0 0 1000 175" role="img" aria-label="수직선">
        <line x1="${X(0) - 20}" y1="${base}" x2="${X(max) + 20}" y2="${base}" stroke="#C9B59E" stroke-width="8" stroke-linecap="round"/>
        ${ticks}
        ${hops}
        ${marker(start, String(start), 'nl-start', 0)}
        ${marker(end, '?', 'nl-end', (0.3 + p.b * hopStep).toFixed(2))}
      </svg>
      <div class="nline-caption">${p.op === 'add' ? `${p.a}에서 오른쪽으로 ${p.b}칸 깡충!` : `${p.a}에서 왼쪽으로 ${p.b}칸 깡충!`}</div>
    </div>`;
  }

  function tenFrameHTML(p) {
    const frame = (filled, crossed, cls) => {
      let cells = '';
      for (let i = 0; i < 10; i++) {
        let c = '';
        if (i < filled) c = '<span class="tf-dot"></span>';
        if (crossed && i >= filled - crossed && i < filled) c = '<span class="tf-dot crossed"></span>';
        cells += `<span class="tf-cell">${c}</span>`;
      }
      return `<span class="tenframe ${cls}">${cells}</span>`;
    };
    if (p.op === 'add') {
      const a1 = Math.min(10, p.a), a2 = Math.max(0, p.a - 10);
      const b1 = Math.min(10, p.b), b2 = Math.max(0, p.b - 10);
      return `<div class="tf-row">
        <div class="tf-block tf-a"><div class="tf-frames">${frame(a1, 0, 'A')}${a2 ? frame(a2, 0, 'A') : ''}</div><div class="tf-lbl">${p.a}</div></div>
        <div class="pic-sign">+</div>
        <div class="tf-block tf-b"><div class="tf-frames">${frame(b1, 0, 'B')}${b2 ? frame(b2, 0, 'B') : ''}</div><div class="tf-lbl">${p.b}</div></div>
      </div>`;
    }
    const a1 = Math.min(10, p.a), a2 = Math.max(0, p.a - 10);
    // 빼는 수는 뒤쪽 칸부터 X
    let cross2 = Math.min(a2, p.b), cross1 = p.b - cross2;
    const frameCross = (filled, crossed, cls) => {
      let cells = '';
      for (let i = 0; i < 10; i++) {
        let c = '';
        if (i < filled) c = (i >= filled - crossed) ? '<span class="tf-dot crossed"></span>' : '<span class="tf-dot"></span>';
        cells += `<span class="tf-cell">${c}</span>`;
      }
      return `<span class="tenframe ${cls}">${cells}</span>`;
    };
    return `<div class="tf-row">
      <div class="tf-block tf-a"><div class="tf-frames">${frameCross(a1, cross1, 'A')}${a2 ? frameCross(a2, cross2, 'A') : ''}</div><div class="tf-lbl">${p.a}개 중 ${p.b}개 ✖</div></div>
    </div>`;
  }

  function verticalHTML(p) {
    const sign = P.OPS[p.op].sign;
    const digits = (n) => String(n).padStart(2, ' ').split('');
    const ad = digits(p.a), bd = digits(p.b);
    const showCarry = p.op === 'add' && p.carry;
    const showBorrow = p.op === 'sub' && p.borrow;
    return `<div class="vertical" id="vertical">
      <div class="v-row v-carry"><span class="v-sign"></span><span class="v-d carry-d" id="carryD">${showCarry ? '<small>1</small>' : ''}</span><span class="v-d">${showBorrow ? '<small></small>' : ''}</span></div>
      <div class="v-row"><span class="v-sign"></span><span class="v-d">${ad[0].trim()}</span><span class="v-d">${ad[1]}</span></div>
      <div class="v-row v-b"><span class="v-sign">${sign}</span><span class="v-d">${bd[0].trim()}</span><span class="v-d">${bd[1]}</span></div>
      <div class="v-line"></div>
      <div class="v-row v-ans" id="vAns"><span class="v-sign"></span>${p.input === 'pad' ? '<span class="v-d"></span><span class="v-d"></span>' : '<span class="v-d blank-box" id="blankBox">?</span>'}</div>
      <div class="v-note">일의 자리부터 계산해요</div>
    </div>`;
  }

  function groupsHTML(p) {
    let h = '<div class="groups-wrap">';
    for (let g = 0; g < p.b; g++) {
      h += `<div class="group-basket"><div class="gb-items cols-${Math.min(p.a, 3)}">`;
      for (let i = 0; i < p.a; i++) h += objImg(p, 'small');
      h += `</div><img class="gb-basket" src="img/basket.webp" alt="" /><div class="gb-lbl">${p.a}${(p.obj && p.obj.counter) || '개'}씩</div></div>`;
    }
    h += '</div>';
    return h;
  }
  function arrayHTML(p, unit) {
    unit = unit || '줄';
    let h = `<div class="array-wrap" style="--cols:${p.a}">`;
    for (let r = 0; r < p.b; r++) {
      h += `<div class="array-row"><span class="array-lbl">${r + 1}${unit}</span>`;
      for (let c = 0; c < p.a; c++) h += objImg(p, 'tiny');
      h += '</div>';
    }
    h += '</div>';
    return h;
  }
  function divGroupsHTML(p) {
    // 묶음 수는 답이므로 보여 주지 않고, 전체를 늘어놓고 "b개씩 묶으면?"
    let h = '<div class="divgroups"><div class="dg-items">';
    for (let i = 0; i < p.a; i++) h += objImg(p, 'small');
    h += `</div><div class="dg-note">${p.b}${(p.obj && p.obj.counter) || '개'}씩 묶으면 몇 묶음? 🎁</div></div>`;
    return h;
  }

  function shareHTML(p, done) {
    const plates = p.b, total = p.a;
    let h = `<div class="share-wrap ${done ? 'done' : 'interactive'}" id="shareWrap">
      <div class="cookie-tray" id="cookieTray" aria-label="남은 쿠키">`;
    // 'shared'(똑같이 나눈 접시)는 쿠키가 이미 접시에 똑같이 나뉘어 있어요. 접시 위 쿠키를 세어 답을 찾아요 (개수 표시는 '?')
    const trayN = done ? total % plates : total;
    for (let i = 0; i < trayN; i++) h += '<img class="cookie" src="img/cookie.webp" alt="" />';
    h += `<span class="tray-lbl" id="trayLbl">${done ? (trayN ? '남은 쿠키 ' + trayN + '개' : '쿠키를 모두 나누었어요') : '쿠키 ' + total + '개'}</span></div>`;
    if (!done) h += `<div class="share-tools"><button type="button" class="tool-btn" id="dealBtn">🍪 하나씩 나눠 주기</button><button type="button" class="tool-btn ghost" id="resetShareBtn">↺ 다시 담기</button></div>`;
    h += '<div class="plates" id="plates">';
    for (let i = 0; i < plates; i++) {
      h += `<button type="button" class="plate" data-plate="${i}" ${done ? 'disabled' : ''} aria-label="접시 ${i + 1}">
        <img class="plate-img" src="img/plate.webp" alt="" />
        <span class="plate-items${done && Math.floor(total / plates) >= 7 ? ' many' : done && Math.floor(total / plates) >= 5 ? ' some' : ''}" data-items="${i}">${done ? Array.from({ length: Math.floor(total / plates) }, () => '<img class="cookie on-plate" src="img/cookie.webp" alt="" />').join('') : ''}</span>
        <span class="plate-count" data-count="${i}">${done ? '?' : '0'}</span>
      </button>`;
    }
    h += '</div>';
    if (!done) h += '<div class="share-msg" id="shareMsg">접시를 누르거나 "하나씩 나눠 주기"를 눌러 쿠키를 똑같이 나눠 보세요.</div>';
    h += '</div>';
    return h;
  }

  function bindVisual(p) {
    if (p.tapCount) {
      let n = 0;
      $$('.obj-cell', main).forEach(cell => {
        cell.addEventListener('click', () => {
          if (cell.classList.contains('gone')) return;
          if (cell.classList.contains('counted')) return;
          n++;
          cell.classList.add('counted');
          cell.querySelector('.count-badge').textContent = n;
          A.sfx('count', n);
          const lbl = $('#tapCountLbl'); if (lbl) lbl.textContent = '(' + n + ')';
        });
      });
    }
    if (p.visual === 'share') {
      round.share = { left: p.a, plates: Array(p.b).fill(0), next: 0 };
      const deal = (i) => {
        const sh = round.share;
        if (round.locked || sh.left <= 0) return;
        sh.plates[i]++; sh.left--;
        A.sfx('drop');
        drawShare(p);
      };
      $$('.plate', main).forEach(pl => pl.addEventListener('click', () => deal(+pl.dataset.plate)));
      $('#dealBtn').addEventListener('click', () => {
        const sh = round.share;
        if (sh.left <= 0) return;
        deal(sh.next % p.b); sh.next++;
      });
      $('#resetShareBtn').addEventListener('click', () => { A.sfx('tap'); round.share = { left: p.a, plates: Array(p.b).fill(0), next: 0 }; drawShare(p); });
      drawShare(p);
    }
  }
  function drawShare(p) {
    const sh = round.share;
    const tray = $('#cookieTray');
    tray.innerHTML = Array.from({ length: sh.left }, () => '<img class="cookie" src="img/cookie.webp" alt="" />').join('') + `<span class="tray-lbl">남은 쿠키 ${sh.left}개</span>`;
    sh.plates.forEach((n, i) => {
      const box = $(`.plate-items[data-items="${i}"]`, main);
      box.innerHTML = Array.from({ length: n }, () => '<img class="cookie on-plate" src="img/cookie.webp" alt="" />').join('');
      box.classList.toggle('some', n >= 5 && n < 7);
      box.classList.toggle('many', n >= 7);
      $(`.plate-count[data-count="${i}"]`, main).textContent = n;
    });
    queueFit();
    const msg = $('#shareMsg');
    if (sh.left === 0) {
      const eq = sh.plates.every(n => n === sh.plates[0]);
      msg.textContent = eq ? '모두 똑같이 나눴어요! 한 접시에 몇 개인지 아래에서 골라 보세요.' : '접시마다 쿠키 수가 달라요. "다시 담기"를 누르고 하나씩 차례대로 나눠 보세요.';
      msg.classList.toggle('good', eq);
    } else {
      msg.textContent = '접시를 누르거나 "하나씩 나눠 주기"를 눌러 쿠키를 똑같이 나눠 보세요.';
      msg.classList.remove('good');
    }
  }

  // ---------- 답 ----------
  function answerHTML(p) {
    if (p.input === 'pad') {
      return `<div class="pad-wrap">
        <div class="pad-display" id="padDisplay" aria-live="polite">?</div>
        <div class="numpad" id="numpad">
          ${[1,2,3,4,5,6,7,8,9].map(n => `<button type="button" class="key" data-k="${n}">${n}</button>`).join('')}
          <button type="button" class="key fn" data-k="clear">지움</button>
          <button type="button" class="key" data-k="0">0</button>
          <button type="button" class="key fn ok" data-k="ok">확인 ✓</button>
        </div>
      </div>`;
    }
    return `<div class="choices n${p.choices.length}" id="choices">
      ${p.choices.map(c => `<button type="button" class="choice" data-v="${c}">${c}</button>`).join('')}
    </div>`;
  }
  function bindAnswer(p) {
    if (p.input === 'pad') {
      $$('#numpad .key', main).forEach(k => k.addEventListener('click', () => {
        if (round.locked) return;
        const v = k.dataset.k;
        if (v === 'clear') { round.padValue = ''; A.sfx('tap'); }
        else if (v === 'ok') { if (round.padValue === '') return; submit(+round.padValue, null, p); return; }
        else { if (round.padValue.length < 3) round.padValue += v; A.sfx('key'); }
        $('#padDisplay').textContent = round.padValue === '' ? '?' : round.padValue;
        // 폰에서 숫자판 위 칸을 숨긴 경우에도 입력한 숫자가 그림 속 답 칸에 보이게 해요
        if (p.visual !== 'vertical') $$('.blank-box', main).forEach(bx => { bx.textContent = round.padValue === '' ? '?' : round.padValue; });
      }));
    } else {
      $$('#choices .choice', main).forEach(b => b.addEventListener('click', () => {
        if (round.locked) return;
        submit(+b.dataset.v, b, p);
      }));
    }
  }

  function fillBlanks(val, cls) {
    $$('.blank-box', main).forEach(b => { b.textContent = val; b.classList.add(cls); });
    const pq = $('#picQ'); if (pq) { pq.textContent = val; pq.classList.add(cls); }
    const va = $('#vAns'); if (va) {
      const s = String(val).padStart(2, ' ');
      va.innerHTML = `<span class="v-sign"></span><span class="v-d">${s[0].trim()}</span><span class="v-d">${s[1]}</span>`;
      va.classList.add(cls); if (cls === 'reveal') va.classList.add('revealed');
    }
  }

  function explain(p) {
    const r = resultOf(p);
    if (p.blank === 'result') return `${p.a} ${P.OPS[p.op].sign} ${p.b} = ${r}`;
    if (p.blank === 'inv') return `${p.b} × ${p.answer} = ${p.a}`;
    const A_ = p.blank === 'a' ? p.answer : p.a;
    const B_ = p.blank === 'b' ? p.answer : p.b;
    return `${A_} ${P.OPS[p.op].sign} ${B_} = ${r}`;
  }

  function submit(val, btn, p) {
    const fb = $('#feedback');
    if (val === p.answer) {
      round.locked = true;
      const qc = $('#qCard'); if (qc) qc.classList.add('solved');
      const first = round.attempts === 0;
      if (first) { round.firstTry++; round.earned++; S.stars++; }
      round.results[round.idx] = first;
      S.solved++;
      save();
      if (btn) btn.classList.add('right');
      $$('.choice', main).forEach(c => { if (c !== btn) c.classList.add('dim'); });
      fillBlanks(p.answer, 'right');
      A.sfx('correct');
      setTimeout(() => A.sfx('star'), 350);
      $('#qMascot').src = 'img/mascot_cheer.webp';
      const praise = ['참 잘했어요!', '우와, 정답이에요!', '딩동댕! 멋져요!', '맞았어요! 최고예요!'][Math.floor(Math.random() * 4)];
      fb.className = 'feedback good';
      fb.innerHTML = `<img src="img/mascot_star.webp" alt="" /><div class="fb-text"><b>${praise}</b><span>${esc(explain(p))}</span>${first ? '<span class="fb-star">⭐ +1</span>' : '<span class="fb-star retry">다시 해서 맞혔어요!</span>'}</div>
        <button type="button" class="next-btn" id="nextBtn">${round.idx + 1 < round.problems.length ? '다음 문제 ▶' : '결과 보기 🎉'}</button>`;
      updateTop();
      const rs = $('#roundStars'); if (rs) rs.textContent = round.earned;
      confetti(first ? 26 : 12);
      setTimeout(() => A.playPraise(), 500);
      $('#nextBtn').addEventListener('click', nextProblem);
      checkStickerUnlock();
    } else {
      round.attempts++;
      A.sfx('wrong');
      if (btn) { btn.classList.add('wrong'); setTimeout(() => btn.classList.add('dim'), 500); }
      const card = $('#qCard'); card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
      if (round.attempts === 1) {
        fb.className = 'feedback hint';
        fb.innerHTML = `<img src="img/mascot_think.webp" alt="" /><div class="fb-text"><b>괜찮아요, 다시 한번 해 볼까요?</b><span>💡 ${esc(hintText(p))}</span></div>`;
        A.playSequence([Math.random() < 0.5 ? 'retry1' : 'retry2', p.hint], 250);
        showHintVisual(p);
        if (p.input === 'pad') { round.padValue = ''; $('#padDisplay').textContent = '?'; if (p.visual !== 'vertical') $$('.blank-box', main).forEach(bx => { bx.textContent = '?'; }); }
      } else {
        round.locked = true;
      const qc = $('#qCard'); if (qc) qc.classList.add('solved');
        round.results[round.idx] = false;
        fillBlanks(p.answer, 'reveal');
        $$('.choice', main).forEach(c => { if (+c.dataset.v === p.answer) c.classList.add('right'); else c.classList.add('dim'); });
        fb.className = 'feedback reveal';
        fb.innerHTML = `<img src="img/mascot_hi.webp" alt="" /><div class="fb-text"><b>정답은 ${p.answer}이에요!</b><span>${esc(explain(p))}</span></div>
          <button type="button" class="next-btn" id="nextBtn">${round.idx + 1 < round.problems.length ? '다음 문제 ▶' : '결과 보기 🎉'}</button>`;
        A.play('reveal');
        $('#nextBtn').addEventListener('click', nextProblem);
      }
    }
    fitVisual();
  }

  function endsCons(n) { if (n === 0) return false; const o = n % 10; if (o === 0) return true; return [1, 3, 6, 7, 8].includes(o); }

  function hintText(p) {
    const map = {
      hint_count: p.op === 'sub' ? '덜어 낸 그림을 빼고, 남은 그림을 하나씩 세어 보세요.' : '그림을 하나씩 손가락으로 짚으며 세어 보세요.',
      hint_line: '수직선에서 깡충깡충 뛴 곳이 어디인지 보세요.',
      hint_groups: p.op === 'div' ? p.b + ((p.obj && p.obj.counter) || '개') + '씩 묶어 보면 몇 묶음인지 알 수 있어요.' : '묶음마다 ' + p.a + ((p.obj && p.obj.counter) || '개') + '씩! 묶음을 하나씩 세어 보세요.',
      hint_share: '하나씩 차례대로 접시에 나누어 담아 보세요.',
      hint_carry: '일의 자리부터 더해요. 십이 넘으면 십의 자리로 1을 받아올림해요.',
      hint_borrow: '일의 자리끼리 뺄 수 없으면 십의 자리에서 십을 빌려 와요.',
      hint_gugu: p.op === 'div' ? p.b + '단 구구단에서 ' + p.a + (endsCons(p.a) ? '이' : '가') + ' 나오는 곳을 찾아보세요.' : p.a + '단 구구단을 떠올려 볼까요? ' + Array.from({ length: p.b }, () => p.a).join(' + ') + ' 로 더해 봐도 돼요.',
    };
    if (p.blank !== 'result' && p.blank !== 'inv') {
      if (p.op === 'add') return '전체를 알고 있으니, 거꾸로 빼기로 빈칸을 찾아보세요.';
      if (p.op === 'sub') return p.blank === 'b' ? '처음 수에서 남은 수를 빼면 빈칸이 나와요.' : '남은 수에 뺀 수를 다시 더해 보세요.';
      if (p.op === 'mul') return '구구단을 거꾸로 생각해 보세요.';
      if (p.op === 'div') return '몫과 나누는 수를 곱하면 빈칸이 나와요.';
    }
    return map[p.hint] || '천천히 다시 세어 보세요.';
  }

  function showHintVisual(p) {
    if (p.tapCount) {
      let n = 0;
      $$('.obj-cell', main).forEach(cell => {
        if (cell.classList.contains('gone')) return;
        n++;
        cell.classList.add('counted', 'hinted');
        cell.querySelector('.count-badge').textContent = n;
      });
    }
    if (p.visual === 'line') $$('.hop', main).forEach(h => h.classList.add('show'));
    if (p.visual === 'vertical') { const c = $('#carryD'); if (c) c.classList.add('show'); }
    if (p.visual === 'share' && round.share) {
      // 공평하게 다시 나눠 보여 주기
      round.share = { left: 0, plates: Array(p.b).fill(p.answer), next: 0 };
      drawShare(p);
    }
    if (p.visual === 'groups' || p.visual === 'array') $$('.group-basket, .array-row', main).forEach((g, i) => { g.classList.add('hinted'); g.style.animationDelay = (i * 0.15) + 's'; });
  }

  function clearFx() { const l = $('#fxLayer'); if (l) l.innerHTML = ''; }

  function nextProblem() {
    clearFx();
    A.sfx('tap');
    if (round.idx + 1 < round.problems.length) { round.idx++; renderProblem(); window.scrollTo(0, 0); }
    else finishRound();
  }

  function finishRound() {
    const n = round.problems.length;
    const stars = round.firstTry >= n - 1 ? 3 : round.firstTry >= Math.ceil(n / 2) ? 2 : 1;
    const key = round.op + '_' + round.level;
    const prevBest = S.best[key] || 0;
    S.best[key] = Math.max(prevBest, stars);
    S.plays[key] = (S.plays[key] || 0) + 1;
    const bonus = stars;
    S.stars += bonus;
    save();
    round.stars = stars;
    round.bonus = bonus;
    go('result', { op: round.op, level: round.level });
  }

  // result 화면은 round가 go에서 null이 되므로 따로 보관
  let lastResult = null;
  const _finish = finishRound;

  function renderResult() {
    const r = lastResult;
    if (!r) { go('home'); return; }
    const o = P.OPS[r.op];
    const L = P.LEVELS[r.level];
    const msg = r.stars === 3 ? '완벽해요! 수학 박사님이네요!' : r.stars === 2 ? '아주 잘했어요! 조금만 더 하면 별 3개!' : '끝까지 해냈어요! 다시 하면 더 잘할 수 있어요!';
    main.innerHTML = `
      <section class="result" style="--c:${o.color};--s:${o.soft}">
        <img class="result-mascot" src="${r.stars === 3 ? 'img/mascot_star.webp' : 'img/mascot_cheer.webp'}" alt="기뻐하는 보리 곰" />
        <h2 class="result-title">${o.sign} ${o.name} · ${L.icon} ${L.name} 끝!</h2>
        <div class="result-stars">${[1, 2, 3].map(i => `<span class="rstar ${i <= r.stars ? 'on' : ''}" style="animation-delay:${i * 0.25}s">★</span>`).join('')}</div>
        <p class="result-msg">${msg}</p>
        <div class="result-stats">
          <div><b>${r.firstTry}</b><span>한 번에 맞힌 문제</span></div>
          <div><b>${r.problems.length}</b><span>전체 문제</span></div>
          <div><b>+⭐${r.bonus}</b><span>보너스 별</span></div>
        </div>
        <div class="result-review">${r.results.map((ok, i) => `<span class="rv ${ok ? 'ok' : 'miss'}">${i + 1}${ok ? '★' : '↻'}</span>`).join('')}</div>
        <div class="result-actions">
          <button type="button" class="big-btn primary" id="againBtn">🔁 한 판 더</button>
          <button type="button" class="big-btn" id="levelBtn">🎚 난이도 고르기</button>
          <button type="button" class="big-btn" id="homeBtn">🏠 홈으로</button>
        </div>
      </section>`;
    A.sfx('fanfare');
    confetti(40);
    setTimeout(() => A.play('done_round'), 600);
    $('#againBtn').addEventListener('click', () => { A.sfx('tap'); startRound(r.op, r.level); });
    $('#levelBtn').addEventListener('click', () => { A.sfx('tap'); go('levels', { op: r.op }); });
    $('#homeBtn').addEventListener('click', () => { A.sfx('tap'); go('home'); });
  }

  function checkStickerUnlock() {
    const u = unlockedStickers();
    if (S.lastUnlocked == null) S.lastUnlocked = u;
    if (u > S.lastUnlocked) {
      S.lastUnlocked = u; save();
      toast('🎁 새 스티커 「' + STICKERS[u - 1].name + '」를 받았어요!');
      setTimeout(() => A.play('sticker_new'), 1600);
    }
    save();
  }

  let toastTimer = null;
  function hideToast() { const t = $('#toastBanner'); if (t) t.classList.add('hidden'); clearTimeout(toastTimer); }

  function toast(text) {
    const t = $('#toastBanner');
    t.textContent = text;
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), 3200);
  }

  function confetti(n) {
    const layer = $('#fxLayer');
    const colors = ['#FF7B6B', '#FFC857', '#4ECDC4', '#9B72E0', '#4FA3E3', '#6DBE5A'];
    for (let i = 0; i < n; i++) {
      const c = document.createElement('i');
      c.className = 'confetti';
      c.style.left = Math.random() * 100 + '%';
      c.style.background = colors[i % colors.length];
      c.style.animationDelay = (Math.random() * 0.4) + 's';
      c.style.transform = 'rotate(' + Math.random() * 360 + 'deg)';
      layer.appendChild(c);
      setTimeout(() => c.remove(), 2600);
    }
  }

  // ---------- 스티커 도감 ----------
  let stickerPage = 0;
  function stickerPerPage() { return (window.innerWidth > 720 && window.innerWidth > window.innerHeight) ? 8 : 6; }
  function stickerPages() { return Math.ceil(STICKERS.length / stickerPerPage()); }

  function openStickers() {
    const u = unlockedStickers();
    $('#stickerProgress').textContent = '⭐ 모은 별 ' + S.stars + '개 · 열린 스티커 ' + u + ' / ' + STICKERS.length + ' (스티커를 누르면 소리가 나요)';
    stickerPage = Math.min(stickerPage, stickerPages() - 1);
    const per = stickerPerPage();
    const start = stickerPage * per;
    $('#stickerGrid').innerHTML = STICKERS.map((s, i) => ({ s, i })).slice(start, start + per).map(({ s, i }) => i < u
      ? `<button type="button" class="sticker open" data-i="${i}"><img src="${s.img}" alt="${esc(s.name)}" /><span>${esc(s.name)}</span></button>`
      : `<div class="sticker locked"><img src="${s.img}" alt="" /><span>🔒 ⭐ ${i * STICKER_EVERY}개</span></div>`).join('');
    const pages = stickerPages();
    const pager = $('#stickerPager');
    if (pager) {
      pager.classList.toggle('hidden', pages <= 1);
      $('#stickerPageLbl').textContent = (stickerPage + 1) + ' / ' + pages;
      $('#stickerPrev').disabled = stickerPage === 0;
      $('#stickerNext').disabled = stickerPage >= pages - 1;
    }
    $('#stickerGrid').style.gridTemplateColumns = 'repeat(' + (per === 8 ? 4 : 3) + ', 1fr)';
    $$('.sticker.open', $('#stickerGrid')).forEach(b => b.addEventListener('click', () => { A.sfx('pop'); toast('💖 ' + STICKERS[+b.dataset.i].name); }));
    $('#stickerModal').classList.remove('hidden');
  }
  function closeStickers() { $('#stickerModal').classList.add('hidden'); }

  // finishRound 교체: 결과를 lastResult에 저장
  function finishRoundSave() {
    const n = round.problems.length;
    const stars = round.firstTry >= n - 1 ? 3 : round.firstTry >= Math.ceil(n / 2) ? 2 : 1;
    const key = round.op + '_' + round.level;
    S.best[key] = Math.max(S.best[key] || 0, stars);
    S.plays[key] = (S.plays[key] || 0) + 1;
    S.stars += stars;
    save();
    lastResult = { op: round.op, level: round.level, stars, bonus: stars, firstTry: round.firstTry, problems: round.problems, results: round.results.slice() };
    const before = unlockedStickers();
    go('result', { op: lastResult.op, level: lastResult.level });
    checkStickerUnlock();
    void before;
  }

  // ---------- 이벤트 ----------
  $('#backBtn').addEventListener('click', () => {
    A.sfx('tap');
    if (view.screen === 'levels') go('home');
    else if (view.screen === 'play' || view.screen === 'result') go('levels', { op: view.op });
    else go('home');
  });
  $('#stickerBtn').addEventListener('click', () => { A.sfx('tap'); stickerPage = 0; openStickers(); });
  $('#stickerPrev').addEventListener('click', () => { if (stickerPage > 0) { stickerPage--; A.sfx('tap'); openStickers(); } });
  $('#stickerNext').addEventListener('click', () => { if (stickerPage < stickerPages() - 1) { stickerPage++; A.sfx('tap'); openStickers(); } });
  window.addEventListener('resize', () => { if (!$('#stickerModal').classList.contains('hidden')) openStickers(); });
  $('#closeStickerBtn').addEventListener('click', closeStickers);
  $('#stickerModal').addEventListener('click', (e) => { if (e.target.id === 'stickerModal') closeStickers(); });
  $('#soundBtn').addEventListener('click', () => { const m = A.toggleMute(); $('#soundBtn').textContent = m ? '🔇' : '🔊'; if (!m) A.sfx('tap'); });
  document.addEventListener('keydown', (e) => {
    if (view.screen !== 'play' || !round || round.locked) return;
    const p = round.problems[round.idx];
    if (p.input !== 'pad') return;
    if (/^[0-9]$/.test(e.key)) { if (round.padValue.length < 3) round.padValue += e.key; $('#padDisplay').textContent = round.padValue; }
    else if (e.key === 'Backspace') { round.padValue = round.padValue.slice(0, -1); $('#padDisplay').textContent = round.padValue || '?'; }
    if ((e.key === 'Backspace' || /^[0-9]$/.test(e.key)) && round && round.problems[round.idx].visual !== 'vertical') $$('.blank-box', main).forEach(bx => { bx.textContent = round.padValue === '' ? '?' : round.padValue; });
    else if (e.key === 'Enter' && round.padValue !== '') submit(+round.padValue, null, p);
  });
  document.addEventListener('pointerdown', () => A.unlock(), { once: true });

  // 디버그/검수용
  window.MATH_APP = {
    state: () => S,
    view: () => view,
    round: () => round,
    current: () => round ? round.problems[round.idx] : null,
    go, startRound,
    finishNow: () => finishRoundSave(),
  };

  // nextProblem에서 finishRound 대신 저장 버전 사용
  const origNext = nextProblem;
  nextProblem = function () {
    A.sfx('tap');
    if (round.idx + 1 < round.problems.length) { round.idx++; renderProblem(); window.scrollTo(0, 0); }
    else finishRoundSave();
  };

  if (S.lastUnlocked == null) { S.lastUnlocked = unlockedStickers(); save(); }
  render();
})();
