/* 그림 동화책 – 책장을 넘기며 한글·영어로 읽어 주는 그림책 */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('fairytale.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('fairytale.' + k, JSON.stringify(v)); } catch (e) { } }
  };
  const st = {
    lang: LS.get('lang', 'ko'), speed: LS.get('speed', 'normal'), auto: LS.get('auto', true),
    opened: LS.get('opened', {}), books: [], shelfPage: 0, book: null, idx: 0,
    reading: false, paused: false, turning: false, fallback: false
  };
  const NEW_DAYS = 21;
  const T = {
    ko: { end: '끝', hint: '▶ 를 누르면 읽어 줘요 · 옆으로 밀면 책장이 넘어가요', toEn: 'English', pages: '쪽' },
    en: { end: 'The End', hint: 'Tap ▶ to listen · Swipe to turn the page', pages: 'pages' }
  };
  const SPEED_NAME = { slow: '느리게', normal: '보통', fast: '빠르게' };

  /* ---------- 화면 크기 ---------- */
  function setAppH() {
    const vv = window.visualViewport;
    const h = Math.round(vv ? vv.height : window.innerHeight);
    if (h > 0) document.documentElement.style.setProperty('--app-h', h + 'px');
  }
  const mqStack = window.matchMedia('(max-width: 700px) and (orientation: portrait)');
  const mqCompact = window.matchMedia('(max-height: 500px) and (orientation: landscape)');
  function layout() {
    setAppH();
    st.stacked = mqStack.matches;
    $('app').classList.toggle('stk', st.stacked);
    $('app').classList.toggle('cmp', !st.stacked && mqCompact.matches);
    const stage = $('stage'); if (!stage || $('reader').classList.contains('hidden')) return;
    const root = document.documentElement.style;
    if (st.stacked) {
      /* 휴대폰 세로: 그림이 위, 글이 아래 */
      const w = stage.clientWidth - 16, h = stage.clientHeight - 10;
      const bh = Math.max(300, h), ph = Math.min(Math.round(w * 0.86), Math.round(bh * (bh < 480 ? 0.4 : 0.46)));
      st.phoneW = w; st.phonePh = ph;
      root.setProperty('--bw', w + 'px'); root.setProperty('--bh', bh + 'px'); root.setProperty('--ph', ph + 'px');
      st.pageSize = Math.round(Math.min(w, bh - ph) * 1.02);
      st.fsMin = 15;
    } else {
      const pad = mqCompact.matches ? 8 : 18;
      const w = stage.clientWidth - 28, h = stage.clientHeight - pad;
      const s = Math.max(200, Math.floor(Math.min(h, w / 2)));
      root.setProperty('--bw', (s * 2) + 'px'); root.setProperty('--bh', s + 'px');
      st.pageSize = s; st.fsMin = 14;
    }
    if (st.book) fitText($('textR')); else if (st.books.length) renderShelf();
  }
  window.addEventListener('resize', layout);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', layout);

  /* ---------- 언어 / 속도 / 자동 넘김 ---------- */
  function syncControls() {
    document.querySelectorAll('.seg.lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === st.lang));
    document.querySelectorAll('.seg.speed button').forEach(b => b.classList.toggle('on', b.dataset.speed === st.speed));
    $('autoNext').setAttribute('aria-pressed', st.auto ? 'true' : 'false');
    document.documentElement.lang = st.lang;
  }
  document.querySelectorAll('.seg.lang button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
  document.querySelectorAll('.seg.speed button').forEach(b => b.addEventListener('click', () => setSpeed(b.dataset.speed)));
  $('autoNext').addEventListener('click', () => { st.auto = !st.auto; LS.set('auto', st.auto); syncControls(); toast(st.auto ? '다 읽으면 다음 장으로 넘어가요' : '다 읽어도 기다려요'); });

  function setLang(l) {
    if (l === st.lang) return;
    st.lang = l; LS.set('lang', l); syncControls();
    renderShelf();
    if (st.book) {
      const wasReading = st.reading && !st.paused;
      stopAudio(false);
      renderSpread(st.idx);
      if (wasReading) playPage();
    }
  }
  function setSpeed(s) {
    if (s === st.speed) return;
    st.speed = s; LS.set('speed', s); syncControls();
    toast((s === 'slow' ? '🐢 ' : s === 'fast' ? '🐇 ' : '') + SPEED_NAME[s] + ' 읽어요');
    if (st.book && st.reading && !st.fallback) {
      // 지금 읽던 문장부터 새 속도로 이어 읽어요
      const k = Math.max(0, curSentence());
      const sp = spread(); const t = sp.times[st.lang][s][k][0];
      const paused = st.paused;
      loadAudio(sp.audio[st.lang][s], Math.max(0, t - 0.05), !paused);
    }
  }

  /* ---------- 책장 ---------- */
  function isNew(b) {
    if (st.opened[b.id]) return false;
    const d = (Date.now() - Date.parse(b.added + 'T00:00:00+09:00')) / 864e5;
    return d >= -1 && d <= NEW_DAYS;
  }
  function shelfPerPage() { return st.stacked ? 4 : 8; }
  function renderShelf() {
    const box = $('books'); box.innerHTML = '';
    const other = st.lang === 'ko' ? 'en' : 'ko';
    const per = shelfPerPage();
    const totalPages = Math.max(1, Math.ceil(st.books.length / per));
    if (st.shelfPage >= totalPages) st.shelfPage = totalPages - 1;
    if (st.shelfPage < 0) st.shelfPage = 0;
    const slice = st.books.slice(st.shelfPage * per, (st.shelfPage + 1) * per);
    slice.forEach(b => {
      const el = document.createElement('button'); el.className = 'bk';
      el.innerHTML = `<div class="cvw"><div class="cv"><img src="${b.cover}" alt="" loading="eager"></div>${isNew(b) ? '<div class="new">NEW</div>' : ''}</div>
        <div class="tt"><div class="t1"></div><div class="t2"></div>${st.opened[b.id] ? '<div class="read">✔ 읽었어요</div>' : ''}</div>`;
      el.querySelector('.t1').textContent = b.title[st.lang];
      el.querySelector('.t2').textContent = b.title[other];
      el.addEventListener('click', () => openBook(b.id));
      box.appendChild(el);
    });
    const sbar = $('sbar');
    if (sbar) {
      sbar.classList.toggle('hidden', totalPages <= 1);
      $('shelfPnum').textContent = `${st.shelfPage + 1} / ${totalPages}`;
      $('shelfPrev').disabled = st.shelfPage <= 0;
      $('shelfNext').disabled = st.shelfPage >= totalPages - 1;
    }
  }
  function turnShelf(delta) {
    const per = shelfPerPage();
    const totalPages = Math.max(1, Math.ceil(st.books.length / per));
    const next = st.shelfPage + delta;
    if (next < 0 || next >= totalPages) return;
    st.shelfPage = next;
    renderShelf();
  }
  $('shelfPrev')?.addEventListener('click', () => turnShelf(-1));
  $('shelfNext')?.addEventListener('click', () => turnShelf(1));
  async function loadShelf() {
    try {
      const r = await fetch('stories/index.json', { cache: 'no-cache' });
      const d = await r.json(); st.books = d.books || [];
    } catch (e) { st.books = []; $('books').textContent = '책을 불러오지 못했어요. 인터넷을 확인해 주세요.'; return; }
    renderShelf();
  }

  /* ---------- 책 열기 ---------- */
  async function openBook(id) {
    unlockAudio();
    try {
      const r = await fetch(`stories/${id}/story.json`, { cache: 'no-cache' });
      const b = await r.json(); b.base = `stories/${id}/`; st.book = b;
    } catch (e) { toast('책을 열지 못했어요'); return; }
    st.opened[id] = Date.now(); LS.set('opened', st.opened);
    st.idx = 0; st.reading = false; st.paused = false;
    $('shelf').classList.add('hidden'); $('reader').classList.remove('hidden');
    layout(); renderSpread(0); preload(1);
  }
  function closeBook() {
    stopAudio(true); st.book = null;
    $('reader').classList.add('hidden'); $('shelf').classList.remove('hidden');
    renderShelf();
  }
  $('toShelf').addEventListener('click', closeBook);

  const spread = (i = st.idx) => st.book.spreads[i];
  const last = () => st.book.spreads.length - 1;
  const src = p => st.book.base + p;

  function makeText(i, lang) {
    const sp = st.book.spreads[i];
    const d = document.createElement('div'); d.className = 'text ' + lang;
    if (sp.title) {
      const t = document.createElement('p'); t.className = 'title'; t.textContent = sp[lang][0]; d.appendChild(t);
      const o = document.createElement('div'); o.className = 'sub'; o.textContent = st.book.title[lang === 'ko' ? 'en' : 'ko']; d.appendChild(o);
      const h = document.createElement('div'); h.className = 'sub'; h.style.marginTop = '1.2em'; h.textContent = T[lang].hint; d.appendChild(h);
    } else {
      sp[lang].forEach(s => { const p = document.createElement('p'); p.textContent = s; d.appendChild(p); });
      if (i === st.book.spreads.length - 1) { const e = document.createElement('div'); e.className = 'end'; e.textContent = T[lang].end; d.appendChild(e); }
    }
    return d;
  }
  function fitText(el) {
    if (st.stacked && el.parentElement === $('pageR') && st.phonePh) document.documentElement.style.setProperty('--ph', st.phonePh + 'px');
    const s = st.pageSize || 430;
    let fs = Math.round(s * (st.lang === 'en' ? 0.07 : 0.072));
    el.style.setProperty('--fs', fs + 'px');
    let guard = 0;
    while (el.scrollHeight > el.clientHeight + 1 && fs > (st.fsMin || 14) && guard++ < 30) { fs -= 1; el.style.setProperty('--fs', fs + 'px'); }

    if (st.stacked && el.parentElement === $('pageR') && st.phonePh) {
      const root = document.documentElement.style;
      root.setProperty('--ph', st.phonePh + 'px');
      const kids = [...el.children];
      if (kids.length && el.clientHeight > 0) {
        const first = kids[0].getBoundingClientRect(), lastEl = kids[kids.length - 1].getBoundingClientRect();
        const cs = getComputedStyle(el);
        const used = lastEl.bottom - first.top + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
        const spare = Math.floor(el.clientHeight - used - 12);
        const ph = Math.max(st.phonePh, Math.min(st.phoneW, st.phonePh + Math.max(0, spare)));
        root.setProperty('--ph', ph + 'px');
      }
    }
  }
  function placeText(container, i) {
    container.innerHTML = '';
    const t = makeText(i, st.lang); container.appendChild(t); fitText(t); return t;
  }
  function renderSpread(i) {
    st.idx = i;
    $('imgL').src = src(spread(i).img);
    const t = placeText($('pageR'), i); t.id = 'textR';
    updateNav();
  }
  function updateNav() {
    $('prev').disabled = st.idx === 0;
    const n = $('next'); n.textContent = st.idx === last() ? '📚' : '▶';
    n.setAttribute('aria-label', st.idx === last() ? '책장으로' : '다음 장');
    $('pnum').textContent = st.idx === 0 ? (st.lang === 'ko' ? '표지' : 'Cover') : `${st.idx} / ${last()}`;
  }
  function preload(i) {
    if (!st.book || i < 0 || i > last()) return;
    const im = new Image(); im.src = src(spread(i).img);
    try { fetch(src(spread(i).audio[st.lang][st.speed])).catch(() => { }); } catch (e) { }
  }

  /* ---------- 책장 넘기기 ---------- */
  function turn(dir) {
    if (!st.book || st.turning) return;
    const to = st.idx + dir;
    if (to < 0) return;
    if (to > last()) { closeBook(); return; }
    const continueReading = st.reading && !st.paused;
    stopAudio(false);
    st.reading = continueReading;
    st.turning = true;
    const book = $('book');
    if (st.stacked) {
      /* 휴대폰 세로: 종이 넘김 대신 부드럽게 밀어서 바꿔요 */
      const d = dir > 0 ? 1 : -1;
      const out = book.animate([{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${-d * 36}px)`, opacity: 0 }], { duration: 200, easing: 'ease-in' });
      let moved = false;
      const swap = () => {
        if (moved) return; moved = true;
        renderSpread(to); preload(to + 1);
        const inn = book.animate([{ transform: `translateX(${d * 36}px)`, opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }], { duration: 220, easing: 'ease-out' });
        let fin = false;
        const done = () => { if (fin) return; fin = true; st.turning = false; if (st.reading) setTimeout(() => { if (st.reading && !st.turning) playPage(); }, 150); };
        inn.onfinish = done; setTimeout(done, 520);
      };
      out.onfinish = swap; setTimeout(swap, 600);
      return;
    }
    const leaf = document.createElement('div'); leaf.className = 'leaf ' + (dir > 0 ? 'fwd' : 'back');
    const f = document.createElement('div'); f.className = 'face f';
    const b = document.createElement('div'); b.className = 'face b';
    const cast = document.createElement('div'); cast.className = 'castshadow ' + (dir > 0 ? 'fwd' : 'back');
    if (dir > 0) {
      // 앞면 = 지금 오른쪽 글, 뒷면 = 다음 장 그림
      f.appendChild($('textR').cloneNode(true)); f.firstChild.removeAttribute('id');
      const im = document.createElement('img'); im.src = src(spread(to).img); b.appendChild(im);
      const t = placeText($('pageR'), to); t.id = 'textR';
    } else {
      // 앞면 = 지금 왼쪽 그림, 뒷면 = 앞 장 글
      const im = document.createElement('img'); im.src = src(spread(st.idx).img); f.appendChild(im);
      const holder = document.createElement('div'); holder.style.cssText = 'position:absolute;inset:0';
      b.appendChild(holder);
      $('imgL').src = src(spread(to).img);
    }
    [f, b].forEach(x => { const sh = document.createElement('div'); sh.className = 'shade'; x.appendChild(sh); });
    leaf.append(f, b); book.append(cast, leaf);
    if (dir < 0) { const t = makeText(to, st.lang); b.firstChild.appendChild(t); fitText(t); }
    const ease = 'cubic-bezier(.42,.04,.3,1)', dur = 820;
    const a = leaf.animate(dir > 0
      ? [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-90deg) translateZ(0)', offset: .5 }, { transform: 'rotateY(-180deg)' }]
      : [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(90deg)', offset: .5 }, { transform: 'rotateY(180deg)' }],
      { duration: dur, easing: ease, fill: 'forwards' });
    leaf.querySelectorAll('.shade').forEach((sh, k) => sh.animate(
      k === 0 ? [{ opacity: 0 }, { opacity: .9 }, { opacity: .9 }] : [{ opacity: .9 }, { opacity: .9 }, { opacity: 0 }],
      { duration: dur, easing: ease, fill: 'forwards' }));
    cast.animate([{ opacity: 0 }, { opacity: 1, offset: .45 }, { opacity: 0 }], { duration: dur, easing: ease });
    let done = false;
    const finish = () => {
      if (done) return; done = true;
      st.turning = false; leaf.remove(); cast.remove();
      renderSpread(to); preload(to + 1);
      if (st.reading) setTimeout(() => { if (st.reading && !st.turning) playPage(); }, 250);
    };
    a.onfinish = finish; setTimeout(finish, dur + 400);
  }
  $('prev').addEventListener('click', () => turn(-1));
  $('next').addEventListener('click', () => turn(1));
  document.addEventListener('keydown', e => { if (!st.book) return; if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1); if (e.key === ' ') togglePlay(); });

  // 밀어서 넘기기 / 눌러서 넘기기
  let down = null;
  const bookEl = $('book');
  bookEl.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: Date.now() }; });
  bookEl.addEventListener('pointerup', e => {
    if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; const dt = Date.now() - down.t; down = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { turn(dx < 0 ? 1 : -1); return; }
    if (!st.stacked && Math.abs(dx) < 12 && Math.abs(dy) < 12 && dt < 600) {
      const r = bookEl.getBoundingClientRect();
      turn(e.clientX > r.left + r.width / 2 ? 1 : -1);
    }
  });
  bookEl.addEventListener('pointercancel', () => { down = null; });

  /* ---------- 읽어 주기 ---------- */
  const au = new Audio(); au.preload = 'auto';
  let raf = 0, fbQueue = null;
  function unlockAudio() { try { au.muted = true; au.play().catch(() => { }); au.pause(); au.muted = false; } catch (e) { } }
  function setPlayUI() {
    const playing = st.reading && !st.paused;
    $('play').classList.toggle('playing', playing);
    $('playIcon').textContent = playing ? '❚❚' : '▶';
    $('play').setAttribute('aria-label', playing ? '잠깐 멈춤' : '읽어 주기');
  }
  function curSentence() {
    const sp = spread(); const tm = sp.times[st.lang][st.speed]; const t = au.currentTime;
    let k = -1; for (let i = 0; i < tm.length; i++) if (t >= tm[i][0] - 0.05) k = i;
    return k;
  }
  function highlight(k) {
    const ps = $('textR') ? $('textR').querySelectorAll('p') : [];
    ps.forEach((p, i) => p.classList.toggle('on', i === k));
  }
  function tick() {
    cancelAnimationFrame(raf);
    const loop = () => {
      if (!st.book || st.fallback) return;
      const sp = spread(); const tm = sp.times[st.lang][st.speed]; const t = au.currentTime;
      let k = -1; for (let i = 0; i < tm.length; i++) if (t >= tm[i][0] - 0.05 && t <= tm[i][1] + 0.25) k = i;
      highlight(k);
      if (!au.paused) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }
  function loadAudio(path, at, autoplay) {
    st.fallback = false;
    au.onended = onEnded; au.onerror = () => { if (st.reading) speakFallback(); };
    au.src = src(path);
    const start = () => {
      au.removeEventListener('loadedmetadata', start);
      try { if (at) au.currentTime = at; } catch (e) { }
      if (autoplay) au.play().then(tick).catch(() => { st.paused = true; setPlayUI(); });
    };
    au.addEventListener('loadedmetadata', start);
    au.load();
  }
  function playPage() {
    if (!st.book) return;
    st.reading = true; st.paused = false; setPlayUI();
    loadAudio(spread().audio[st.lang][st.speed], 0, true);
  }
  function togglePlay() {
    if (!st.book) return;
    if (!st.reading) { playPage(); return; }
    if (st.paused) {
      st.paused = false; setPlayUI();
      if (st.fallback) { try { speechSynthesis.resume(); } catch (e) { } }
      else au.play().then(tick).catch(() => playPage());
    } else {
      st.paused = true; setPlayUI();
      if (st.fallback) { try { speechSynthesis.pause(); } catch (e) { } } else au.pause();
    }
  }
  function stopAudio(resetReading = true) {
    cancelAnimationFrame(raf);
    au.onended = null; au.onerror = null;
    try { au.pause(); } catch (e) { }
    if (st.fallback) { try { speechSynthesis.cancel(); } catch (e) { } st.fallback = false; }
    fbQueue = null;
    if (resetReading) { st.reading = false; st.paused = false; }
    highlight(-1); setPlayUI();
  }
  $('play').addEventListener('click', togglePlay);
  $('stop').addEventListener('click', () => stopAudio(true));
  function onEnded() {
    highlight(-1);
    if (!st.reading) return;
    if (st.auto && st.idx < last()) setTimeout(() => { if (st.reading && !st.paused && !st.turning) turn(1); }, 900);
    else { st.reading = false; st.paused = false; setPlayUI(); }
  }
  // 파일이 안 열릴 때만 기기 목소리(Web Speech)로 읽어요
  function speakFallback() {
    if (!('speechSynthesis' in window)) { st.reading = false; setPlayUI(); toast('소리를 열지 못했어요'); return; }
    st.fallback = true;
    const sents = spread()[st.lang].slice(); let k = 0; const my = fbQueue = {};
    const rate = { slow: .78, normal: .9, fast: 1.02 }[st.speed];
    const next = () => {
      if (fbQueue !== my || !st.reading) return;
      if (k >= sents.length) { st.fallback = false; onEnded(); return; }
      const u = new SpeechSynthesisUtterance(sents[k]); u.lang = st.lang === 'ko' ? 'ko-KR' : 'en-US'; u.rate = rate;
      highlight(k); u.onend = () => { k++; setTimeout(next, 350); }; u.onerror = u.onend;
      speechSynthesis.speak(u);
    };
    speechSynthesis.cancel(); next();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && st.reading && !st.paused) togglePlay(); });

  /* ---------- 알림 ---------- */
  let toastT = 0;
  function toast(msg) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.getElementById('app').appendChild(t); }
    t.textContent = msg; t.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { t.style.opacity = 0; }, 1600);
  }

  document.addEventListener('contextmenu', e => e.preventDefault());
  syncControls(); setAppH(); layout(); loadShelf();
  window.__fairytale = { st, openBook, turn, turnShelf, playPage, setLang, setSpeed, closeBook, renderSpread };

  /* ---------- 오프라인(서비스 워커) ---------- */
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded || st.book) return;
      reloaded = true; location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
        .then(reg => { try { reg.update(); } catch (e) { } }).catch(() => { });
    });
  }
})();
