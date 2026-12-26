/* 영어 파닉스 놀이터 — Multi-level Phonics Playground (Level 1 Complete) */
(() => {
  const A = window.PHONICS_AUDIO;
  const VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);
  const DIGRAPHS = new Set(['ll', 'ss', 'ff', 'ck']);

  let levelsCatalog = null;
  let data = null;
  let wordMap = {};
  let alphaMap = {};
  let view = 'home';

  // Persistent state
  const STORE_KEY = 'eng_phonics_state_v1';
  let state = loadState();

  function loadState() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
      return {
        stars: Number(s.stars) || 0,
        doneLessons: Array.isArray(s.doneLessons) ? s.doneLessons : [],
        tracedLetters: Array.isArray(s.tracedLetters) ? s.tracedLetters : []
      };
    } catch (_) {
      return { stars: 0, doneLessons: [], tracedLetters: [] };
    }
  }
  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (_) {}
  }

  // DOM refs
  const mainView = document.getElementById('mainView');
  const hubBtn = document.getElementById('hubBtn');
  const backBtn = document.getElementById('backBtn');
  const topTitle = document.getElementById('topTitle');
  const starCount = document.getElementById('starCount');
  const stickerCount = document.getElementById('stickerCount');
  const soundBtn = document.getElementById('soundBtn');
  const stickerBtn = document.getElementById('stickerBtn');
  const stickerModal = document.getElementById('stickerModal');
  const closeStickerBtn = document.getElementById('closeStickerBtn');
  const stickerProgress = document.getElementById('stickerProgress');
  const stickerGrid = document.getElementById('stickerGrid');
  const toastBanner = document.getElementById('toastBanner');
  const fxLayer = document.getElementById('fxLayer');

  let toastTimer = null;
  function showToast(msg, ms = 2200) {
    toastBanner.textContent = msg;
    toastBanner.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastBanner.classList.add('hidden'), ms);
  }

  function burstConfetti(count = 24) {
    const colors = ['#FF7B72', '#FFB84D', '#4A90E2', '#3DC5B0', '#9B72F2', '#5CC46B'];
    for (let i = 0; i < count; i++) {
      const el = document.createElement('div');
      el.className = 'confetti-piece';
      el.style.left = (10 + Math.random() * 80) + 'vw';
      el.style.top = (-10 - Math.random() * 30) + 'px';
      el.style.background = colors[i % colors.length];
      el.style.animationDelay = (Math.random() * 0.25) + 's';
      fxLayer.appendChild(el);
      setTimeout(() => el.remove(), 1450);
    }
  }

  function unlockedStickersCount() {
    if (!data) return 1;
    return data.stickers.filter(s => state.stars >= s.starsNeeded).length;
  }

  function updateHeader() {
    starCount.textContent = String(state.stars);
    if (data) {
      stickerCount.textContent = unlockedStickersCount() + '/' + data.stickers.length;
    }
    soundBtn.textContent = A.isMuted() ? '🔇' : '🔊';
  }

  function awardStars(n = 1, reason = '') {
    const prevUnlocked = unlockedStickersCount();
    state.stars += n;
    saveState();
    updateHeader();
    const newUnlocked = unlockedStickersCount();
    if (newUnlocked > prevUnlocked) {
      burstConfetti(34);
      A.sfx('fanfare');
      A.playKo('sticker');
      const st = data.stickers[newUnlocked - 1];
      showToast(`🎁 새 스티커 "${st.name}" 도감에 열렸어요! (+⭐${n})`, 3200);
    } else if (reason) {
      showToast(`⭐ ${reason}`, 2000);
    }
  }

  function renderColoredWord(wordObj) {
    if (wordObj.phonemes && wordObj.phonemes.join('') === wordObj.word) {
      return wordObj.phonemes.map(ph => {
        const cls = DIGRAPHS.has(ph) ? 'ph-d' : (VOWELS.has(ph) ? 'ph-v' : 'ph-c');
        return `<span class="${cls}">${ph}</span>`;
      }).join('');
    }
    return wordObj.word.split('').map(ch => {
      const cls = VOWELS.has(ch) ? 'ph-v' : 'ph-c';
      return `<span class="${cls}">${ch}</span>`;
    }).join('');
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pickDistractors(correctWord, pool, count = 3) {
    const others = shuffle(pool.filter(w => w.word !== correctWord));
    return others.slice(0, count);
  }

  function setView(newView, titleText) {
    A.stop();
    view = newView;
    mainView.classList.toggle('home-view', newView === 'home');
    document.body.dataset.view = newView;
    const isHome = newView === 'home';
    hubBtn.classList.toggle('hidden', !isHome);
    backBtn.classList.toggle('hidden', isHome);
    topTitle.textContent = titleText || '영어 파닉스 놀이터';
    window.scrollTo({ top: 0, behavior: 'instant' });
  }


  // ==================== ONE-SCREEN FIT HELPERS ====================
  const isPortrait = () => window.innerWidth < 700 || window.innerHeight > window.innerWidth;
  const pagerState = { lessons: 0, rules: 0, stickers: 0, blendWords: 0, lessonWords: 0 };

  function pagerHtml(key, page, pages) {
    if (pages <= 1) return '';
    const dots = Array.from({ length: pages }, (_, i) => `<span class="pager-dot ${i === page ? 'on' : ''}"></span>`).join('');
    return `
      <div class="pager" data-pager="${key}">
        <button type="button" class="pager-btn" data-pg="-1" ${page === 0 ? 'disabled' : ''} aria-label="이전 쪽">◀</button>
        <div class="pager-mid"><span class="pager-dots">${dots}</span><span class="pager-num">${page + 1} / ${pages}</span></div>
        <button type="button" class="pager-btn" data-pg="1" ${page >= pages - 1 ? 'disabled' : ''} aria-label="다음 쪽">▶</button>
      </div>`;
  }
  function bindPager(root, key, pages, rerender) {
    root.querySelectorAll(`.pager[data-pager="${key}"] .pager-btn`).forEach(b => {
      b.addEventListener('click', () => {
        const np = pagerState[key] + Number(b.dataset.pg);
        if (np < 0 || np >= pages) return;
        pagerState[key] = np;
        A.sfx('tap');
        rerender();
      });
    });
  }

  // ==================== HOME VIEW ====================
  function renderHome() {
    setView('home', '영어 파닉스 놀이터');
    mainView.classList.add('home-view');
    const nextSticker = data.stickers.find(s => state.stars < s.starsNeeded);
    const pct = nextSticker
      ? Math.min(100, Math.round((state.stars / nextSticker.starsNeeded) * 100))
      : 100;
    const doneCount = state.doneLessons.length;

    mainView.innerHTML = `
      <section class="hero-card">
        <button type="button" class="mascot-frame" id="ollieBtn" aria-label="올리 부엉이 인사 듣기">
          <img src="img/mascot_ollie.webp" alt="올리 부엉이 선생님" />
        </button>
        <div class="hero-body">
          <div class="speech-bubble">🦉 안녕! 올리 부엉이랑 신나는 영어 파닉스 놀이 해 볼까?</div>
          <h1 class="hero-title">Level 1 · 알파벳 소리 &amp; 단모음</h1>
          <p class="hero-sub">23단계 파닉스 여행부터 소리 합치기, 단어 조립, 그림 퀴즈, 무지개 따라 쓰기까지 한 번에 즐겨요!</p>
          <div class="hero-progress-row">
            <div class="progress-pill">
              <span>🗺️ 완료한 단계 <strong>${doneCount}/23</strong></span>
            </div>
            <div class="progress-pill">
              <span>🎁 ${nextSticker ? `다음 스티커(${nextSticker.name})까지 별 ${nextSticker.starsNeeded - state.stars}개!` : '모든 스티커를 모았어요! 🎉'}</span>
              <span class="progress-bar-mini"><span style="width:${pct}%"></span></span>
            </div>
          </div>
        </div>
      </section>

      <section class="level-strip" aria-label="레벨 선택">
        ${levelsCatalog.levels.map(lvl => `
          <button type="button" class="level-pill ${lvl.status === 'ready' ? 'active' : 'locked'}" data-lvl="${lvl.id}">
            <div class="lvl-head">
              <span class="lvl-name">${lvl.shortTitle}</span>
              <span class="lvl-tag">${lvl.badge}</span>
            </div>
            <div class="lvl-desc">${lvl.subtitle}</div>
          </button>
        `).join('')}
      </section>

      <section class="activity-grid" aria-label="놀이 메뉴">
        <button type="button" class="act-card theme-sky" data-go="lessons">
          <div class="act-thumb"><img src="img/w_map.webp" alt="23단계 여행 지도" /></div>
          <div class="act-info">
            <span class="act-badge">🗺️ 23단계 순서대로</span>
            <h3>23단계 파닉스 여행</h3>
            <p>a~z부터 s·a·t·p, 단모음, ll·ss·ff, 복수 -s, ck까지 차근차근!</p>
          </div>
        </button>

        <button type="button" class="act-card theme-coral" data-go="alphabet">
          <div class="act-thumb"><img src="img/w_apple.webp" alt="알파벳 소리 카드" /></div>
          <div class="act-info">
            <span class="act-badge">🔤 3가지 놀이</span>
            <h3>알파벳 소리 &amp; 듣고 찾기</h3>
            <p>A~Z 소리 카드 · 듣고 알파벳 찾기 · 첫소리 그림 짝짓기</p>
          </div>
        </button>

        <button type="button" class="act-card theme-mint" data-go="blend">
          <div class="act-thumb"><img src="img/w_hen.webp" alt="소리 합치기 블렌딩" /></div>
          <div class="act-info">
            <span class="act-badge">🚂 블렌딩 + 조립</span>
            <h3>소리 합치기 &amp; 단어 조립</h3>
            <p>s-a-t → sat! 소리를 찰칵 합치고 글자 타일로 단어를 만들어요</p>
          </div>
        </button>

        <button type="button" class="act-card theme-honey" data-go="read">
          <div class="act-thumb"><img src="img/w_cat.webp" alt="그림 낱말 읽기" /></div>
          <div class="act-info">
            <span class="act-badge">🖼️ 96개 그림 낱말</span>
            <h3>그림 낱말 읽기 퀴즈</h3>
            <p>영어 단어를 읽고 그림 고르기 · 그림 보고 단어 맞추기</p>
          </div>
        </button>

        <button type="button" class="act-card theme-berry" data-go="trace">
          <div class="act-thumb"><img src="img/w_pen.webp" alt="알파벳 따라 쓰기" /></div>
          <div class="act-info">
            <span class="act-badge">✏️ A~Z 대·소문자</span>
            <h3>무지개 알파벳 따라 쓰기</h3>
            <p>무지개 색연필로 소문자·대문자 알파벳을 예쁘게 따라 써요</p>
          </div>
        </button>

        <button type="button" class="act-card theme-leaf" data-go="rules">
          <div class="act-thumb"><img src="img/w_bell.webp" alt="파닉스 규칙 카드" /></div>
          <div class="act-info">
            <span class="act-badge">🃏 24장 핵심 규칙</span>
            <h3>파닉스 규칙 카드</h3>
            <p>단모음·자음·쌍둥이 자음(ll/ss/ff)·ck·복수 -s 한눈에 보기</p>
          </div>
        </button>
      </section>
    `;

    document.getElementById('ollieBtn').addEventListener('click', () => {
      A.sfx('tap');
      A.playKo('welcome');
    });

    mainView.querySelectorAll('.level-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.lvl);
        const lvl = levelsCatalog.levels.find(x => x.id === id);
        A.sfx('tap');
        if (lvl.status === 'ready') {
          showToast(`✨ ${lvl.title}에서 신나게 놀고 있어요!`);
        } else {
          showToast(`🚀 ${lvl.shortTitle} (${lvl.subtitle})는 곧 열릴 예정이에요!`, 3000);
        }
      });
    });

    mainView.querySelectorAll('.act-card').forEach(card => {
      card.addEventListener('click', () => {
        A.sfx('tap');
        const go = card.dataset.go;
        if (go === 'lessons') renderLessonsMap();
        else if (go === 'alphabet') renderAlphabetZone('cards');
        else if (go === 'blend') renderBlendZone('slide');
        else if (go === 'read') renderReadZone('word2pic');
        else if (go === 'trace') renderTraceZone('a');
        else if (go === 'rules') renderRulesZone('all');
      });
    });
  }

  // ==================== 1. 23-LESSON JOURNEY MAP ====================
  function renderLessonsMap() {
    setView('lessons', '🗺️ 23단계 파닉스 여행');
    const spec = isPortrait() ? { cols: 2, rows: 4 } : { cols: 4, rows: 3 };
    const per = spec.cols * spec.rows;
    const pages = Math.ceil(data.lessons.length / per);
    if (pagerState.lessons >= pages) pagerState.lessons = pages - 1;
    const page = pagerState.lessons;
    const items = data.lessons.slice(page * per, page * per + per);
    mainView.innerHTML = `
      <section class="panel fit-panel lessons-panel">
        <div class="panel-head">
          <div>
            <h2>🗺️ Level 1 · 23단계 파닉스 여행</h2>
            <p class="panel-sub">워크북 순서 그대로! 한 단계씩 소리 듣기 → 합치기 → 퀴즈를 끝내면 초록 체크가 켜져요.</p>
          </div>
          <div class="progress-pill">완료 <strong>${state.doneLessons.length} / 23</strong></div>
        </div>
        <div class="lesson-grid fit-grid" style="--cols:${spec.cols};--rows:${spec.rows};">
          ${items.map(l => {
            const done = state.doneLessons.includes(l.id);
            return `
              <button type="button" class="lesson-card ${done ? 'done' : ''}" data-lid="${l.id}">
                <div class="lesson-top">
                  <span class="lesson-num">Step ${l.id}</span>
                  <span>${done ? '✅' : '⭐'}</span>
                </div>
                <div class="lesson-sound">${l.soundsLabel}</div>
                <div class="lesson-title">${l.title}</div>
                <div class="lesson-words">${l.words.slice(0, 5).join(' · ')}</div>
              </button>
            `;
          }).join('')}
        </div>
        ${pagerHtml('lessons', page, pages)}
      </section>
    `;

    mainView.querySelectorAll('.lesson-card').forEach(card => {
      card.addEventListener('click', () => {
        A.sfx('tap');
        const lid = Number(card.dataset.lid);
        renderLessonPlayer(lid, 0);
      });
    });
    bindPager(mainView, 'lessons', pages, renderLessonsMap);
  }

  function lessonWordsPer() {
    return isPortrait() ? 4 : 8;
  }
  function lessonWordStrip(words, wIdx) {
    const per = lessonWordsPer();
    const pages = Math.ceil(words.length / per);
    // keep the current word visible
    if (Math.floor(wIdx / per) !== pagerState.lessonWords && pagerState.lessonWordsFollow !== wIdx) {
      pagerState.lessonWords = Math.floor(wIdx / per);
    }
    pagerState.lessonWordsFollow = wIdx;
    if (pagerState.lessonWords >= pages) pagerState.lessonWords = pages - 1;
    const pg = pagerState.lessonWords;
    const slice = words.map((it, i) => [it, i]).slice(pg * per, pg * per + per);
    const pills = slice.map(([it, i]) => `<button type="button" class="word-pill-btn ${i === wIdx ? 'active' : ''}" data-wi="${i}">${it.word}</button>`).join('');
    if (pages <= 1) return `<div class="word-strip">${pills}</div>`;
    return `<div class="word-strip paged-strip">
        <button type="button" class="pager-btn mini" data-lwp="-1" ${pg === 0 ? 'disabled' : ''} aria-label="이전 낱말 묶음">◀</button>
        ${pills}
        <button type="button" class="pager-btn mini" data-lwp="1" ${pg >= pages - 1 ? 'disabled' : ''} aria-label="다음 낱말 묶음">▶</button>
      </div>`;
  }

  let lessonPlayKey = '';
  function renderLessonPlayer(lessonId, stepIdx) {
    const lesson = data.lessons.find(l => l.id === lessonId);
    if (!lesson) return renderLessonsMap();
    setView('lesson-play', `Step ${lesson.id} · ${lesson.soundsLabel}`);

    const words = lesson.words.map(w => wordMap[w]).filter(Boolean);
    if (lessonPlayKey !== lessonId + ':' + stepIdx) { pagerState.lessonWords = 0; lessonPlayKey = lessonId + ':' + stepIdx; }
    const steps = ['1. 소리 익히기', '2. 단어 합치기', '3. 미니 퀴즈'];

    mainView.innerHTML = `
      <section class="panel fit-panel lesson-play-panel step-${stepIdx}">
        <div class="panel-head">
          <div>
            <h2>Step ${lesson.id}. ${lesson.title}</h2>
            <p class="panel-sub">${lesson.tip}</p>
          </div>
          <div class="mode-tabs">
            ${steps.map((s, i) => `<button type="button" class="mode-tab ${i === stepIdx ? 'active' : ''}" data-step="${i}">${s}</button>`).join('')}
            <button type="button" class="pill-btn small-btn" id="backToMapBtn">🗺️ 목록</button>
          </div>
        </div>
        <div id="lessonBody"></div>
      </section>
    `;

    document.getElementById('backToMapBtn').addEventListener('click', () => { A.sfx('tap'); renderLessonsMap(); });
    mainView.querySelectorAll('.mode-tab').forEach(t => {
      t.addEventListener('click', () => { A.sfx('tap'); renderLessonPlayer(lessonId, Number(t.dataset.step)); });
    });

    const body = document.getElementById('lessonBody');
    if (stepIdx === 0) {
      // Step 1: Sounds + Words showcase
      const soundKeys = lesson.sounds;
      body.innerHTML = `
        <div class="quiz-stage lesson-sound-stage">
          <div class="word-strip sound-strip" style="--n:${soundKeys.length}">
            ${soundKeys.map(s => `
              <button type="button" class="blend-tile sound-tile ${DIGRAPHS.has(s) ? 'digraph' : (VOWELS.has(s) ? 'vowel' : '')}" data-ph="${s}">${s}</button>
            `).join('')}
          </div>
          <p class="panel-sub">👆 글자를 눌러서 소리를 들어 본 다음, 아래 낱말 카드도 눌러 보세요!</p>
          <div class="choice-grid lesson-word-grid" style="--n:${Math.min(8, words.length)}">
            ${words.slice(0, 8).map(w => `
              <button type="button" class="choice-card" data-w="${w.word}">
                <img src="${w.img}" alt="${w.word}" />
                <div class="choice-word">${renderColoredWord(w)}</div>
                <div class="choice-ko">${w.ko}</div>
              </button>
            `).join('')}
          </div>
          <button type="button" class="pill-btn primary-btn" id="nextStepBtn">다음: 2. 단어 합치기 ▶</button>
        </div>
      `;
      body.querySelectorAll('[data-ph]').forEach(b => b.addEventListener('click', () => { A.sfx('tap'); A.playPhoneme(b.dataset.ph); }));
      body.querySelectorAll('[data-w]').forEach(b => b.addEventListener('click', () => { A.sfx('pop'); A.playWord(b.dataset.w); }));
      document.getElementById('nextStepBtn').addEventListener('click', () => { A.sfx('tap'); renderLessonPlayer(lessonId, 1); });
    } else if (stepIdx === 1) {
      // Step 2: Interactive Blending for this lesson's words
      let wIdx = 0;
      function drawLessonBlend() {
        const w = words[wIdx];
        body.innerHTML = `
          <div class="blend-stage lesson-blend-stage">
            ${lessonWordStrip(words, wIdx)}
            <div class="blend-track" id="lBlendTrack">
              ${w.phonemes.map((ph, idx) => `
                <button type="button" class="blend-tile ${DIGRAPHS.has(ph) ? 'digraph' : (VOWELS.has(ph) ? 'vowel' : '')}" data-pidx="${idx}" data-ph="${ph}">${ph}</button>
              `).join('')}
            </div>
            <div class="az-btn-row">
              <button type="button" class="pill-btn honey-btn" id="lDoBlendBtn">✨ 소리 합치기!</button>
              <button type="button" class="pill-btn mint-btn" id="lSpeakWordBtn">🔊 ${w.word} 듣기</button>
              <button type="button" class="pill-btn primary-btn" id="lNextQuizBtn">다음: 3. 미니 퀴즈 ▶</button>
            </div>
            <div class="blend-result-card" id="lWordCard">
              <img src="${w.img}" alt="${w.word}" />
              <div>
                <div class="choice-word">${renderColoredWord(w)}</div>
                <div class="choice-ko">${w.ko}</div>
              </div>
            </div>
          </div>
        `;
        body.querySelectorAll('[data-wi]').forEach(b => b.addEventListener('click', () => { wIdx = Number(b.dataset.wi); drawLessonBlend(); }));
        body.querySelectorAll('[data-lwp]').forEach(b => b.addEventListener('click', () => {
          const per = lessonWordsPer();
          const pages = Math.ceil(words.length / per);
          const np = pagerState.lessonWords + Number(b.dataset.lwp);
          if (np < 0 || np >= pages) return;
          pagerState.lessonWords = np;
          A.sfx('tap');
          drawLessonBlend();
        }));
        const tiles = body.querySelectorAll('.blend-tile');
        tiles.forEach(t => t.addEventListener('click', () => {
          t.classList.add('lit');
          A.playPhoneme(t.dataset.ph);
          setTimeout(() => t.classList.remove('lit'), 380);
        }));
        document.getElementById('lDoBlendBtn').addEventListener('click', () => {
          const track = document.getElementById('lBlendTrack');
          track.classList.remove('merged');
          const keys = [...w.phonemes.map(p => 'p_' + p), 'w_' + w.word];
          A.playSequence(keys, 240, (step) => {
            tiles.forEach((t, i) => t.classList.toggle('lit', i === step));
            if (step === w.phonemes.length) {
              A.sfx('slide');
              track.classList.add('merged');
            }
          });
        });
        document.getElementById('lSpeakWordBtn').addEventListener('click', () => A.playWord(w.word));
        document.getElementById('lWordCard').addEventListener('click', () => A.playWord(w.word));
        document.getElementById('lNextQuizBtn').addEventListener('click', () => { A.sfx('tap'); renderLessonPlayer(lessonId, 2); });
      }
      drawLessonBlend();
    } else {
      // Step 3: 3-question Mini Quiz -> completes lesson & awards stars!
      const qWords = shuffle(words).slice(0, Math.min(3, words.length));
      let qIdx = 0;
      let wrongCount = 0;
      function drawLessonQuiz() {
        const target = qWords[qIdx];
        const choices = shuffle([target, ...pickDistractors(target.word, data.words, 3)]);
        body.innerHTML = `
          <div class="quiz-stage">
            <div class="quiz-prompt-box">
              <button type="button" class="pill-btn primary-btn" id="lqPlayBtn">🔊 단어 듣기 (${qIdx + 1}/${qWords.length})</button>
              <div class="quiz-word-big">${renderColoredWord(target)}</div>
            </div>
            <div class="choice-grid">
              ${choices.map(c => `
                <button type="button" class="choice-card" data-ans="${c.word}">
                  <img src="${c.img}" alt="${c.word}" />
                  <div class="choice-ko">${c.ko}</div>
                </button>
              `).join('')}
            </div>
          </div>
        `;
        setTimeout(() => A.playWord(target.word), 200);
        document.getElementById('lqPlayBtn').addEventListener('click', () => A.playWord(target.word));
        let locked = false;
        body.querySelectorAll('.choice-card').forEach(card => {
          card.addEventListener('click', () => {
            if (locked) return;
            if (card.dataset.ans === target.word) {
              locked = true;
              card.classList.add('correct');
              A.sfx('correct');
              A.playPraise();
              setTimeout(() => {
                qIdx++;
                wrongCount = 0;
                if (qIdx < qWords.length) {
                  drawLessonQuiz();
                } else {
                  const firstTime = !state.doneLessons.includes(lessonId);
                  if (firstTime) {
                    state.doneLessons.push(lessonId);
                    saveState();
                  }
                  burstConfetti(30);
                  A.sfx('fanfare');
                  A.playKo('lesson_done');
                  awardStars(firstTime ? 2 : 1, `Step ${lessonId} 완료!`);
                  const nextId = lessonId < 23 ? lessonId + 1 : 1;
                  body.innerHTML = `
                    <div class="quiz-stage lesson-done-stage">
                      <img class="done-mascot" src="img/mascot_ollie.webp" alt="올리" />
                      <h2 style="margin:6px 0;">🎉 Step ${lessonId} 완료! 정말 잘했어요!</h2>
                      <div class="az-btn-row">
                        <button type="button" class="pill-btn primary-btn" id="goNextLessonBtn">Step ${nextId} 이어하기 ▶</button>
                        <button type="button" class="pill-btn" id="goMapDoneBtn">🗺️ 23단계 지도 보기</button>
                      </div>
                    </div>
                  `;
                  document.getElementById('goNextLessonBtn').addEventListener('click', () => renderLessonPlayer(nextId, 0));
                  document.getElementById('goMapDoneBtn').addEventListener('click', () => renderLessonsMap());
                }
              }, 950);
            } else {
              card.classList.add('wrong');
              A.sfx('retry');
              A.playKo('retry');
              wrongCount++;
              if (wrongCount >= 2) {
                const right = body.querySelector(`[data-ans="${target.word}"]`);
                if (right) right.classList.add('hint');
              }
              setTimeout(() => card.classList.remove('wrong'), 450);
            }
          });
        });
      }
      drawLessonQuiz();
    }
  }

  // ==================== 2. ALPHABET A-Z + LISTEN & PICK + BEGINNING SOUND ====================
  let azSelected = 'a';
  let azUppercase = false;

  function renderAlphabetZone(mode = 'cards') {
    setView('alphabet', '🔤 알파벳 소리 & 듣고 찾기');
    mainView.innerHTML = `
      <section class="panel fit-panel az-panel mode-${mode}">
        <div class="panel-head">
          <div>
            <h2>🔤 알파벳 소리 놀이터</h2>
            <p class="panel-sub">글자를 누르면 원어민 파닉스 소리와 대표 그림 낱말이 나와요!</p>
          </div>
          <div class="mode-tabs">
            <button type="button" class="mode-tab ${mode === 'cards' ? 'active' : ''}" data-m="cards">📇 소리 카드</button>
            <button type="button" class="mode-tab ${mode === 'listen' ? 'active' : ''}" data-m="listen">👂 듣고 찾기</button>
            <button type="button" class="mode-tab ${mode === 'begin' ? 'active' : ''}" data-m="begin">🖼️ 첫소리 그림</button>
          </div>
        </div>
        <div id="azBody"></div>
      </section>
    `;
    mainView.querySelectorAll('.mode-tab').forEach(b => {
      b.addEventListener('click', () => { A.sfx('tap'); renderAlphabetZone(b.dataset.m); });
    });

    const azBody = document.getElementById('azBody');
    if (mode === 'cards') {
      drawAzCards(azBody);
    } else if (mode === 'listen') {
      drawAzListenQuiz(azBody);
    } else {
      drawAzBeginQuiz(azBody);
    }
  }

  function drawAzCards(container) {
    const info = alphaMap[azSelected];
    const anchor = wordMap[info.anchor];
    const shownLetter = azUppercase ? info.upper : info.letter;

    container.innerHTML = `
      <div class="az-layout">
        <div class="az-stage">
          <div class="az-big-badge">
            <span class="az-letter ${info.type === 'vowel' ? 'vowel' : ''}" id="azBigChar">${info.upper}${info.letter}</span>
            <span class="az-ipa">${info.ipa} · ${info.koSound}</span>
          </div>
          <div class="az-pic" id="azPicBtn" style="cursor:pointer;">
            <img src="${anchor.img}" alt="${anchor.word}" />
          </div>
          <div class="az-word-lbl">${anchor.word}</div>
          <div class="az-word-ko">${anchor.ko}</div>
          <div class="az-tip">💡 ${info.tip}</div>
          <div class="az-btn-row">
            <button type="button" class="pill-btn primary-btn small-btn" id="azPlaySound">🔊 소리 (${info.koSound})</button>
            <button type="button" class="pill-btn honey-btn small-btn" id="azPlayWord">🍎 단어 (${anchor.word})</button>
            <button type="button" class="pill-btn small-btn" id="azPlayName">🔠 이름 (${info.upper})</button>
            <button type="button" class="pill-btn small-btn" id="azCaseToggle">${azUppercase ? '소문자 a~z' : '대문자 A~Z'}</button>
          </div>
        </div>
        <div class="az-grid">
          ${data.alphabet.map(it => `
            <button type="button" class="az-key ${it.type === 'vowel' ? 'vowel' : ''} ${it.letter === azSelected ? 'active' : ''}" data-ch="${it.letter}">
              <span>${azUppercase ? it.upper : it.letter}</span>
              <small>${it.koSound}</small>
            </button>
          `).join('')}
        </div>
      </div>
    `;

    document.getElementById('azPlaySound').addEventListener('click', () => A.playPhoneme(info.letter));
    document.getElementById('azPlayWord').addEventListener('click', () => A.playWord(anchor.word));
    document.getElementById('azPicBtn').addEventListener('click', () => A.playWord(anchor.word));
    document.getElementById('azPlayName').addEventListener('click', () => A.playLetter(info.letter));
    document.getElementById('azCaseToggle').addEventListener('click', () => {
      azUppercase = !azUppercase;
      A.sfx('tap');
      drawAzCards(container);
    });
    container.querySelectorAll('.az-key').forEach(k => {
      k.addEventListener('click', () => {
        azSelected = k.dataset.ch;
        A.sfx('tap');
        drawAzCards(container);
        A.playPhoneme(azSelected);
      });
    });
  }

  function drawAzListenQuiz(container) {
    const target = data.alphabet[Math.floor(Math.random() * data.alphabet.length)];
    const distractors = shuffle(data.alphabet.filter(x => x.letter !== target.letter && x.ipa !== target.ipa)).slice(0, 3);
    const choices = shuffle([target, ...distractors]);
    let wrongCount = 0;
    let locked = false;

    container.innerHTML = `
      <div class="quiz-stage">
        <div class="quiz-prompt-box">
          <button type="button" class="pill-btn primary-btn" id="listenPlayPh">🔊 소리 다시 듣기</button>
          <button type="button" class="pill-btn honey-btn" id="listenHintBtn">💡 힌트 단어 듣기</button>
        </div>
        <p class="panel-sub">들리는 파닉스 소리에 맞는 알파벳을 골라 보세요!</p>
        <div class="choice-grid">
          ${choices.map(c => `
            <button type="button" class="choice-card" data-ans="${c.letter}">
              <div class="choice-letter ${c.type === 'vowel' ? 'ph-v' : 'ph-c'}">${c.upper} ${c.letter}</div>
              <div class="choice-ko">${c.koSound}</div>
            </button>
          `).join('')}
        </div>
      </div>
    `;

    setTimeout(() => A.playPhoneme(target.letter), 180);
    document.getElementById('listenPlayPh').addEventListener('click', () => A.playPhoneme(target.letter));
    document.getElementById('listenHintBtn').addEventListener('click', () => A.playWord(target.anchor));

    container.querySelectorAll('.choice-card').forEach(card => {
      card.addEventListener('click', () => {
        if (locked) return;
        if (card.dataset.ans === target.letter) {
          locked = true;
          card.classList.add('correct');
          A.sfx('correct');
          A.playPraise();
          burstConfetti(16);
          awardStars(1, `'${target.letter}' 소리 정답!`);
          setTimeout(() => drawAzListenQuiz(container), 1150);
        } else {
          card.classList.add('wrong');
          A.sfx('retry');
          A.playKo('retry');
          wrongCount++;
          if (wrongCount >= 2) {
            const right = container.querySelector(`[data-ans="${target.letter}"]`);
            if (right) right.classList.add('hint');
          }
          setTimeout(() => card.classList.remove('wrong'), 450);
        }
      });
    });
  }

  function drawAzBeginQuiz(container) {
    // Exclude 'x' because box ends with x
    const pool = data.alphabet.filter(x => x.letter !== 'x');
    const target = pool[Math.floor(Math.random() * pool.length)];
    const targetWord = wordMap[target.anchor];
    const distractors = shuffle(pool.filter(x => x.letter !== target.letter && x.ipa !== target.ipa))
      .slice(0, 3)
      .map(x => wordMap[x.anchor]);
    const choices = shuffle([targetWord, ...distractors]);
    let wrongCount = 0;
    let locked = false;

    container.innerHTML = `
      <div class="quiz-stage">
        <div class="quiz-prompt-box">
          <div class="quiz-word-big"><span class="${target.type === 'vowel' ? 'ph-v' : 'ph-c'}">${target.upper} ${target.letter}</span></div>
          <button type="button" class="pill-btn primary-btn" id="beginPlayBtn">🔊 '${target.letter}' 소리 듣기</button>
        </div>
        <p class="panel-sub"><strong>${target.letter} (${target.koSound})</strong> 소리로 시작하는 그림을 찾아 눌러 보세요!</p>
        <div class="choice-grid">
          ${choices.map(c => `
            <button type="button" class="choice-card" data-ans="${c.word}">
              <img src="${c.img}" alt="${c.word}" />
              <div class="choice-ko">${c.ko}</div>
            </button>
          `).join('')}
        </div>
      </div>
    `;

    setTimeout(() => A.playPhoneme(target.letter), 180);
    document.getElementById('beginPlayBtn').addEventListener('click', () => A.playPhoneme(target.letter));

    container.querySelectorAll('.choice-card').forEach(card => {
      card.addEventListener('click', () => {
        if (locked) return;
        if (card.dataset.ans === targetWord.word) {
          locked = true;
          card.classList.add('correct');
          A.sfx('correct');
          A.playWord(targetWord.word);
          burstConfetti(16);
          awardStars(1, `${target.letter} → ${targetWord.word} 정답!`);
          setTimeout(() => drawAzBeginQuiz(container), 1250);
        } else {
          card.classList.add('wrong');
          A.sfx('retry');
          A.playKo('retry');
          wrongCount++;
          if (wrongCount >= 2) {
            const right = container.querySelector(`[data-ans="${targetWord.word}"]`);
            if (right) right.classList.add('hint');
          }
          setTimeout(() => card.classList.remove('wrong'), 450);
        }
      });
    });
  }

  // ==================== 3. PHONICS BLENDING SLIDE & WORD BUILDER ====================
  let blendIdx = 0;

  function renderBlendZone(mode = 'slide') {
    setView('blend', '🚂 소리 합치기 & 단어 조립');
    const blendWords = data.words.filter(w => w.phonemes.length >= 2 && w.phonemes.length <= 4 && w.tag !== 'az');

    mainView.innerHTML = `
      <section class="panel fit-panel blend-panel mode-${mode}">
        <div class="panel-head">
          <div>
            <h2>🚂 소리 합치기 블렌딩 놀이터</h2>
            <p class="panel-sub">각 글자 소리를 누른 뒤 합치기를 누르면 타일이 찰칵 모여 단어가 돼요!</p>
          </div>
          <div class="mode-tabs">
            <button type="button" class="mode-tab ${mode === 'slide' ? 'active' : ''}" data-m="slide">🚂 소리 합치기</button>
            <button type="button" class="mode-tab ${mode === 'build' ? 'active' : ''}" data-m="build">🧩 단어 조립하기</button>
          </div>
        </div>
        <div id="blendBody"></div>
      </section>
    `;
    mainView.querySelectorAll('.mode-tab').forEach(b => {
      b.addEventListener('click', () => { A.sfx('tap'); renderBlendZone(b.dataset.m); });
    });

    const body = document.getElementById('blendBody');
    if (mode === 'slide') {
      drawBlendSlide(body, blendWords);
    } else {
      drawWordBuilder(body, blendWords);
    }
  }

  function blendWordsPer() {
    if (isPortrait()) return window.innerHeight < 800 ? 6 : 8;
    return 12;
  }
  function blendWordStrip(pool) {
    const per = blendWordsPer();
    const cur = blendIdx % pool.length;
    const pages = Math.ceil(pool.length / per);
    if (pagerState.blendFollow !== cur) {
      pagerState.blendWords = Math.floor(cur / per);
      pagerState.blendFollow = cur;
    }
    if (pagerState.blendWords >= pages) pagerState.blendWords = pages - 1;
    const pg = pagerState.blendWords;
    const pills = pool.map((it, idx) => [it, idx]).slice(pg * per, pg * per + per).map(([it, idx]) =>
      `<button type="button" class="word-pill-btn ${idx === cur ? 'active' : ''}" data-pick="${idx}">${it.word}</button>`).join('');
    if (pages <= 1) return `<div class="word-strip">${pills}</div>`;
    return `<div class="word-strip paged-strip">
        <button type="button" class="pager-btn mini" data-bwp="-1" ${pg === 0 ? 'disabled' : ''} aria-label="이전 낱말 묶음">◀</button>
        <div class="strip-pills">${pills}</div>
        <button type="button" class="pager-btn mini" data-bwp="1" ${pg >= pages - 1 ? 'disabled' : ''} aria-label="다음 낱말 묶음">▶</button>
      </div>`;
  }

  function drawBlendSlide(container, pool) {
    const w = pool[blendIdx % pool.length];
    container.innerHTML = `
      <div class="blend-stage">
        <div class="blend-track" id="blendTrack">
          ${w.phonemes.map((ph, i) => `
            <button type="button" class="blend-tile ${DIGRAPHS.has(ph) ? 'digraph' : (VOWELS.has(ph) ? 'vowel' : '')}" data-i="${i}" data-ph="${ph}">${ph}</button>
          `).join('')}
        </div>

        <div class="az-btn-row">
          <button type="button" class="pill-btn honey-btn" id="doBlendBtn">✨ 합치기! (Blend)</button>
          <button type="button" class="pill-btn primary-btn" id="sayWordBtn">🔊 ${w.word}</button>
          <button type="button" class="pill-btn mint-btn" id="nextBlendBtn">다음 단어 ▶</button>
        </div>

        <div class="blend-result-card" id="blendResultCard">
          <img src="${w.img}" alt="${w.word}" />
          <div>
            <div class="choice-word">${renderColoredWord(w)}</div>
            <div class="choice-ko">${w.ko}</div>
          </div>
        </div>

        ${blendWordStrip(pool)}
      </div>
    `;

    const tiles = container.querySelectorAll('.blend-tile');
    tiles.forEach(t => {
      t.addEventListener('click', () => {
        t.classList.add('lit');
        A.playPhoneme(t.dataset.ph);
        setTimeout(() => t.classList.remove('lit'), 380);
      });
    });

    document.getElementById('doBlendBtn').addEventListener('click', () => {
      const track = document.getElementById('blendTrack');
      track.classList.remove('merged');
      const keys = [...w.phonemes.map(p => 'p_' + p), 'w_' + w.word];
      A.playSequence(keys, 250, (step) => {
        tiles.forEach((t, i) => t.classList.toggle('lit', i === step));
        if (step === w.phonemes.length) {
          A.sfx('slide');
          track.classList.add('merged');
        }
      });
    });

    document.getElementById('sayWordBtn').addEventListener('click', () => A.playWord(w.word));
    document.getElementById('blendResultCard').addEventListener('click', () => A.playWord(w.word));
    document.getElementById('nextBlendBtn').addEventListener('click', () => {
      A.sfx('tap');
      blendIdx = (blendIdx + 1) % pool.length;
      drawBlendSlide(container, pool);
    });
    container.querySelectorAll('[data-pick]').forEach(btn => {
      btn.addEventListener('click', () => {
        A.sfx('tap');
        blendIdx = Number(btn.dataset.pick);
        drawBlendSlide(container, pool);
      });
    });
    container.querySelectorAll('[data-bwp]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pages = Math.ceil(pool.length / blendWordsPer());
        const np = pagerState.blendWords + Number(btn.dataset.bwp);
        if (np < 0 || np >= pages) return;
        pagerState.blendWords = np;
        A.sfx('tap');
        drawBlendSlide(container, pool);
      });
    });
  }

  function drawWordBuilder(container, pool) {
    const target = pool[Math.floor(Math.random() * pool.length)];
    const extraPool = ['s','a','t','p','i','n','m','c','k','d','o','g','e','u','h','b','f','l','r'];
    const extras = shuffle(extraPool.filter(x => !target.phonemes.includes(x))).slice(0, 2);
    const bank = shuffle([...target.phonemes, ...extras]).map((ph, idx) => ({ id: idx, ph, used: false }));
    const slots = target.phonemes.map(() => null);

    function renderBuilder() {
      container.innerHTML = `
        <div class="blend-stage">
          <div class="blend-result-card" id="wbPromptCard">
            <img src="${target.img}" alt="${target.word}" />
            <div>
              <div class="choice-ko" style="font-size:1.15rem;font-weight:700;color:var(--ink);">${target.ko}</div>
              <button type="button" class="pill-btn primary-btn small-btn" id="wbSpeakBtn" style="margin-top:8px;">🔊 단어 듣기</button>
            </div>
          </div>

          <div class="builder-slots">
            ${slots.map((s, idx) => `
              <button type="button" class="builder-slot ${s ? 'filled' : ''}" data-slot="${idx}">${s ? s.ph : '?'}</button>
            `).join('')}
          </div>

          <div class="builder-bank">
            ${bank.map(t => `
              <button type="button" class="bank-tile" data-bid="${t.id}" ${t.used ? 'disabled' : ''}>${t.ph}</button>
            `).join('')}
          </div>

          <div class="az-btn-row">
            <button type="button" class="pill-btn small-btn" id="wbResetBtn">↺ 다시 놓기</button>
            <button type="button" class="pill-btn honey-btn small-btn" id="wbHintBtn">💡 첫 글자 힌트</button>
          </div>
        </div>
      `;

      document.getElementById('wbSpeakBtn').addEventListener('click', () => A.playWord(target.word));
      document.getElementById('wbPromptCard').addEventListener('click', (e) => {
        if (e.target.id !== 'wbSpeakBtn') A.playWord(target.word);
      });

      document.getElementById('wbResetBtn').addEventListener('click', () => {
        slots.fill(null);
        bank.forEach(b => b.used = false);
        A.sfx('tap');
        renderBuilder();
      });

      document.getElementById('wbHintBtn').addEventListener('click', () => {
        const firstEmpty = slots.findIndex(s => s === null);
        if (firstEmpty === -1) return;
        const needed = target.phonemes[firstEmpty];
        const tile = bank.find(b => !b.used && b.ph === needed);
        if (tile) {
          tile.used = true;
          slots[firstEmpty] = tile;
          A.playPhoneme(needed);
          checkComplete();
        }
      });

      container.querySelectorAll('.builder-slot').forEach(slotBtn => {
        slotBtn.addEventListener('click', () => {
          const idx = Number(slotBtn.dataset.slot);
          if (slots[idx]) {
            slots[idx].used = false;
            slots[idx] = null;
            A.sfx('tap');
            renderBuilder();
          }
        });
      });

      container.querySelectorAll('.bank-tile').forEach(btn => {
        btn.addEventListener('click', () => {
          const tile = bank.find(b => b.id === Number(btn.dataset.bid));
          const emptyIdx = slots.findIndex(s => s === null);
          if (!tile || tile.used || emptyIdx === -1) return;
          tile.used = true;
          slots[emptyIdx] = tile;
          A.playPhoneme(tile.ph);
          checkComplete();
        });
      });
    }

    function checkComplete() {
      renderBuilder();
      if (slots.every(s => s !== null)) {
        const built = slots.map(s => s.ph).join('');
        if (built === target.word) {
          A.sfx('correct');
          A.playWord(target.word);
          burstConfetti(20);
          awardStars(1, `'${target.word}' 조립 성공!`);
          setTimeout(() => drawWordBuilder(container, pool), 1250);
        } else {
          A.sfx('retry');
          A.playKo('retry');
          showToast('소리를 다시 듣고 순서를 바꿔 볼까요?');
          setTimeout(() => {
            slots.fill(null);
            bank.forEach(b => b.used = false);
            renderBuilder();
          }, 700);
        }
      }
    }

    setTimeout(() => A.playWord(target.word), 200);
    renderBuilder();
  }

  // ==================== 4. WORD READING & PICTURE QUIZ ====================
  let readFilter = 'all';

  function renderReadZone(mode = 'word2pic') {
    setView('read', '🖼️ 그림 낱말 읽기 퀴즈');
    const filters = [
      { id: 'all', label: '전체 (96)' },
      { id: 'cvc', label: '단모음 CVC' },
      { id: 'double', label: '쌍둥이 ll·ss·ff' },
      { id: 'ck', label: '끝소리 ck' },
      { id: 'plural', label: '복수 -s/-es' }
    ];

    mainView.innerHTML = `
      <section class="panel fit-panel read-panel mode-${mode}">
        <div class="panel-head">
          <div>
            <h2>🖼️ 그림 낱말 읽기 퀴즈</h2>
            <p class="panel-sub">파란 자음·주황 모음·보라 짝꿍 글자를 보며 단어를 읽어 보세요!</p>
          </div>
          <div class="mode-tabs">
            <button type="button" class="mode-tab ${mode === 'word2pic' ? 'active' : ''}" data-m="word2pic">📖 읽고 그림 고르기</button>
            <button type="button" class="mode-tab ${mode === 'pic2word' ? 'active' : ''}" data-m="pic2word">🖼️ 그림 보고 단어 고르기</button>
          </div>
        </div>
        <div class="word-strip filter-strip">
          ${filters.map(f => `<button type="button" class="word-pill-btn ${readFilter === f.id ? 'active' : ''}" data-f="${f.id}">${f.label}</button>`).join('')}
        </div>
        <div id="readBody"></div>
      </section>
    `;

    mainView.querySelectorAll('.mode-tab').forEach(b => b.addEventListener('click', () => { A.sfx('tap'); renderReadZone(b.dataset.m); }));
    mainView.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => {
      A.sfx('tap');
      readFilter = b.dataset.f;
      renderReadZone(mode);
    }));

    const pool = readFilter === 'all' ? data.words : data.words.filter(w => w.tag === readFilter);
    drawReadQuiz(document.getElementById('readBody'), mode, pool.length >= 4 ? pool : data.words);
  }

  function drawReadQuiz(container, mode, pool) {
    const target = pool[Math.floor(Math.random() * pool.length)];
    const choices = shuffle([target, ...pickDistractors(target.word, pool.length >= 4 ? pool : data.words, 3)]);
    let wrongCount = 0;
    let locked = false;

    if (mode === 'word2pic') {
      container.innerHTML = `
        <div class="quiz-stage">
          <div class="quiz-prompt-box">
            <div class="quiz-word-big">${renderColoredWord(target)}</div>
            <button type="button" class="pill-btn primary-btn" id="rqPlayBtn">🔊 발음 듣기</button>
          </div>
          <div class="choice-grid">
            ${choices.map(c => `
              <button type="button" class="choice-card" data-ans="${c.word}">
                <img src="${c.img}" alt="${c.word}" />
                <div class="choice-ko">${c.ko}</div>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    } else {
      container.innerHTML = `
        <div class="quiz-stage">
          <div class="quiz-prompt-box">
            <img class="prompt-pic" src="${target.img}" alt="${target.word}" />
            <div>
              <div style="font-family:'Jua',sans-serif;font-size:1.35rem;margin-bottom:8px;">${target.ko}</div>
              <button type="button" class="pill-btn primary-btn" id="rqPlayBtn">🔊 발음 듣기</button>
            </div>
          </div>
          <div class="choice-grid">
            ${choices.map(c => `
              <button type="button" class="choice-card" data-ans="${c.word}">
                <div class="choice-word">${renderColoredWord(c)}</div>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    }

    setTimeout(() => A.playWord(target.word), 180);
    document.getElementById('rqPlayBtn').addEventListener('click', () => A.playWord(target.word));

    container.querySelectorAll('.choice-card').forEach(card => {
      card.addEventListener('click', () => {
        if (locked) return;
        if (card.dataset.ans === target.word) {
          locked = true;
          card.classList.add('correct');
          A.sfx('correct');
          A.playPraise();
          burstConfetti(16);
          awardStars(1, `'${target.word}' 읽기 정답!`);
          setTimeout(() => drawReadQuiz(container, mode, pool), 1150);
        } else {
          card.classList.add('wrong');
          A.sfx('retry');
          A.playKo('retry');
          wrongCount++;
          if (wrongCount >= 2) {
            const right = container.querySelector(`[data-ans="${target.word}"]`);
            if (right) right.classList.add('hint');
          }
          setTimeout(() => card.classList.remove('wrong'), 450);
        }
      });
    });
  }

  // ==================== 5. RAINBOW ALPHABET TRACING ====================
  let traceUpper = false;

  function renderTraceZone(ch = 'a') {
    setView('trace', '✏️ 무지개 알파벳 따라 쓰기');
    const info = alphaMap[ch] || data.alphabet[0];
    const anchor = wordMap[info.anchor];
    const shown = traceUpper ? info.upper : info.letter;

    mainView.innerHTML = `
      <section class="panel fit-panel trace-panel">
        <div class="panel-head">
          <div>
            <h2>✏️ 무지개 알파벳 따라 쓰기</h2>
            <p class="panel-sub">점선을 따라 천천히 써 보세요. 다 쓰면 별 선물이 나와요!</p>
          </div>
          <div class="mode-tabs">
            <button type="button" class="mode-tab ${!traceUpper ? 'active' : ''}" id="traceLowerBtn">소문자 a~z</button>
            <button type="button" class="mode-tab ${traceUpper ? 'active' : ''}" id="traceUpperBtn">대문자 A~Z</button>
          </div>
        </div>

        <div class="trace-layout">
          <div id="traceCanvasBox" class="trace-canvas-box"></div>
          <div class="trace-side">
            <div class="az-letter ${info.type === 'vowel' ? 'vowel' : ''}" style="font-size:3.2rem;">${shown}</div>
            <img src="${anchor.img}" alt="${anchor.word}" />
            <div class="az-word-lbl">${anchor.word}</div>
            <div class="az-word-ko">${anchor.ko}</div>
            <div class="az-btn-row">
              <button type="button" class="pill-btn primary-btn small-btn" id="traceSoundBtn">🔊 소리</button>
              <button type="button" class="pill-btn honey-btn small-btn" id="traceWordBtn">🍎 단어</button>
            </div>
          </div>
        </div>

        <div class="az-grid trace-keys">
          ${data.alphabet.map(it => `
            <button type="button" class="az-key ${it.type === 'vowel' ? 'vowel' : ''} ${it.letter === info.letter ? 'active' : ''}" data-tch="${it.letter}">
              <span>${traceUpper ? it.upper : it.letter}</span>
            </button>
          `).join('')}
        </div>
      </section>
    `;

    window.PHONICS_TRACE.create(document.getElementById('traceCanvasBox'), {
      char: shown,
      onNeedMore() {
        A.sfx('retry');
        showToast('글자를 조금 더 따라 써 볼까요? ✏️');
      },
      onComplete(c, repeat) {
        A.sfx('correct');
        burstConfetti(22);
        A.playPraise();
        if (!state.tracedLetters.includes(c)) {
          state.tracedLetters.push(c);
          saveState();
        }
        awardStars(repeat ? 0 : 1, `'${c}' 예쁘게 따라 쓰기 완성!`);
      }
    });

    document.getElementById('traceLowerBtn').addEventListener('click', () => { traceUpper = false; renderTraceZone(info.letter); });
    document.getElementById('traceUpperBtn').addEventListener('click', () => { traceUpper = true; renderTraceZone(info.letter); });
    document.getElementById('traceSoundBtn').addEventListener('click', () => A.playPhoneme(info.letter));
    document.getElementById('traceWordBtn').addEventListener('click', () => A.playWord(anchor.word));
    mainView.querySelectorAll('[data-tch]').forEach(b => {
      b.addEventListener('click', () => {
        A.sfx('tap');
        A.playPhoneme(b.dataset.tch);
        renderTraceZone(b.dataset.tch);
      });
    });
  }

  // ==================== 6. PHONICS RULE CARDS ====================
  let rulesCat = null;
  function renderRulesZone(cat = 'all') {
    setView('rules', '🃏 파닉스 규칙 카드');
    if (rulesCat !== cat) { pagerState.rules = 0; rulesCat = cat; }
    const tabs = [
      { id: 'all', label: '전체 (24)' },
      { id: 'vowel', label: '단모음 5형제' },
      { id: 'consonant', label: '자음 소리' },
      { id: 'special', label: '쌍둥이 & ck' },
      { id: 'plural', label: '복수 -s/-es' }
    ];
    const all = cat === 'all' ? data.ruleCards : data.ruleCards.filter(r => r.cat === cat);
    const spec = isPortrait() ? { cols: 1, rows: 3 } : { cols: 4, rows: 2 };
    const per = spec.cols * spec.rows;
    const pages = Math.ceil(all.length / per);
    if (pagerState.rules >= pages) pagerState.rules = pages - 1;
    const page = pagerState.rules;
    const items = all.slice(page * per, page * per + per);

    mainView.innerHTML = `
      <section class="panel fit-panel rules-panel">
        <div class="panel-head">
          <div>
            <h2>🃏 Level 1 파닉스 규칙 카드</h2>
            <p class="panel-sub">규칙 카드 속 단어를 누르면 바로 원어민 발음을 들을 수 있어요!</p>
          </div>
          <div class="mode-tabs">
            ${tabs.map(t => `<button type="button" class="mode-tab ${t.id === cat ? 'active' : ''}" data-cat="${t.id}">${t.label}</button>`).join('')}
          </div>
        </div>
        <div class="rule-grid fit-grid" style="--cols:${spec.cols};--rows:${spec.rows};">
          ${items.map(r => `
            <article class="rule-card cat-${r.cat}">
              <div class="rule-card-head">
                <span class="rule-symbol">${r.symbol}</span>
                <span class="rule-ko">${r.koSound}</span>
              </div>
              <h3 class="rule-title">${r.title}</h3>
              <p class="rule-text">${r.rule}</p>
              <div class="rule-words">
                ${r.words.map(w => `<button type="button" class="word-chip" data-rw="${w}">🔊 ${w}</button>`).join('')}
              </div>
            </article>
          `).join('')}
        </div>
        ${pagerHtml('rules', page, pages)}
      </section>
    `;

    mainView.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => { A.sfx('tap'); renderRulesZone(b.dataset.cat); }));
    mainView.querySelectorAll('[data-rw]').forEach(b => b.addEventListener('click', () => { A.sfx('tap'); A.playWord(b.dataset.rw); }));
    bindPager(mainView, 'rules', pages, () => renderRulesZone(cat));
  }

  function openStickerModal() {
    const unlocked = unlockedStickersCount();
    const spec = isPortrait() ? { cols: 2, rows: 4 } : { cols: 4, rows: 2 };
    const per = spec.cols * spec.rows;
    const pages = Math.ceil(data.stickers.length / per);
    if (pagerState.stickers >= pages) pagerState.stickers = pages - 1;
    const page = pagerState.stickers;
    stickerProgress.innerHTML = `<div class="progress-pill">⭐ 현재 별 <strong>${state.stars}개</strong> · 모은 스티커 <strong>${unlocked}/${data.stickers.length}</strong></div>`;
    stickerGrid.style.setProperty('--cols', spec.cols);
    stickerGrid.style.setProperty('--rows', spec.rows);
    stickerGrid.innerHTML = data.stickers.map((s, i) => [s, i]).slice(page * per, page * per + per).map(([s]) => {
      const ok = state.stars >= s.starsNeeded;
      return `
        <div class="sticker-item ${ok ? '' : 'locked'}" data-sw="${ok ? s.word : ''}" style="${ok ? 'cursor:pointer;' : ''}">
          <img src="${s.img}" alt="${s.name}" />
          <div class="sticker-name">${ok ? s.name : '???'}</div>
          <div class="sticker-req">${ok ? s.desc : `별 ${s.starsNeeded}개 필요`}</div>
        </div>
      `;
    }).join('');
    let pager = document.getElementById('stickerPager');
    if (!pager) {
      pager = document.createElement('div');
      pager.id = 'stickerPager';
      stickerGrid.after(pager);
    }
    pager.innerHTML = pagerHtml('stickers', page, pages);
    bindPager(pager, 'stickers', pages, openStickerModal);
    stickerGrid.querySelectorAll('[data-sw]').forEach(el => {
      if (el.dataset.sw) el.addEventListener('click', () => A.playWord(el.dataset.sw));
    });
    stickerModal.classList.remove('hidden');
  }

  // Global bindings
  backBtn.addEventListener('click', () => { A.sfx('tap'); renderHome(); });
  soundBtn.addEventListener('click', () => { A.toggleMute(); updateHeader(); });
  stickerBtn.addEventListener('click', () => { A.sfx('tap'); openStickerModal(); });
  closeStickerBtn.addEventListener('click', () => stickerModal.classList.add('hidden'));
  stickerModal.addEventListener('click', (e) => { if (e.target === stickerModal) stickerModal.classList.add('hidden'); });

  // Re-layout when the viewport changes (rotation, browser bars) so paging stays right
  let lastShape = '';
  function rerenderForResize() {
    const shape = (isPortrait() ? 'p' : 'l') + (window.innerHeight < 800 ? 's' : 't');
    if (shape === lastShape || !data) return;
    lastShape = shape;
    if (!stickerModal.classList.contains('hidden')) openStickerModal();
    if (view === 'lessons') renderLessonsMap();
    else if (view === 'rules') renderRulesZone(rulesCat || 'all');
    else if (view === 'blend') {
      const active = mainView.querySelector('.mode-tab.active');
      renderBlendZone(active ? active.dataset.m : 'slide');
    }
  }
  let resizeTimer = null;
  const onResize = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(rerenderForResize, 150); };
  window.addEventListener('resize', onResize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);

  // Register Network-First Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js?v=2fit').catch(() => {});
  }

  // Boot: load multi-level catalog + Level 1 data
  Promise.all([
    fetch('data/levels.json').then(r => r.json()),
    fetch('data/level1.json').then(r => r.json())
  ]).then(([levels, lvl1]) => {
    levelsCatalog = levels;
    data = lvl1;
    wordMap = Object.fromEntries(data.words.map(w => [w.word, w]));
    alphaMap = Object.fromEntries(data.alphabet.map(a => [a.letter, a]));
    updateHeader();
    renderHome();
  }).catch(err => {
    mainView.innerHTML = '<div class="loading-box">데이터를 불러오는 중 문제가 생겼어요: ' + String(err) + '</div>';
  });
})();
