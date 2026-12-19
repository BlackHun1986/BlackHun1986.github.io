/* 한글 놀이터 v2 — 전체 화면·놀이·스티커 도감 컨트롤러 */
(() => {
  const D = window.HANGUL_DATA;
  const A = window.HANGUL_AUDIO;
  const T = window.HANGUL_TRACE;

  const STORAGE_KEY = 'hangul_v2_state';
  const defaultState = {
    level: 'beg',
    stars: { beg: 0, mid: 0, adv: 0 },
    traced: {},
  };

  let state = loadState();
  let currentRoute = { view: 'home' };
  let activeTraceCleanup = null;
  let viewToken = 0;
  function safeTimeout(fn, ms) {
    const tok = viewToken;
    return setTimeout(() => { if (tok === viewToken) fn(); }, ms);
  }
  let toastTimer = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          level: parsed.level || 'beg',
          stars: Object.assign({ beg: 0, mid: 0, adv: 0 }, parsed.stars || {}),
          traced: parsed.traced || {},
        };
      }
    } catch (_) {}
    return structuredClone(defaultState);
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
  }

  function totalStars() {
    return (state.stars.beg || 0) + (state.stars.mid || 0) + (state.stars.adv || 0);
  }

  function unlockedStickersCount() {
    const tot = totalStars();
    return D.STICKERS.filter(s => tot >= s.needStars).length;
  }

  function addStars(n = 1, lvl = state.level) {
    const beforeUnlocked = unlockedStickersCount();
    state.stars[lvl] = (state.stars[lvl] || 0) + n;
    saveState();
    updateTopbar();
    const afterUnlocked = unlockedStickersCount();
    burstConfetti();
    if (afterUnlocked > beforeUnlocked) {
      const newest = D.STICKERS[afterUnlocked - 1];
      showToast(`🎁 새 스티커 열림! 「${newest.name}」`);
      setTimeout(() => A.play('fx_sticker'), 450);
    }
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  // DOM refs
  const mainView = document.getElementById('mainView');
  const hubBtn = document.getElementById('hubBtn');
  const backBtn = document.getElementById('backBtn');
  const topTitle = document.getElementById('topTitle');
  const starCount = document.getElementById('starCount');
  const stickerCount = document.getElementById('stickerCount');
  const stickerBtn = document.getElementById('stickerBtn');
  const soundBtn = document.getElementById('soundBtn');
  const fxLayer = document.getElementById('fxLayer');
  const toastBanner = document.getElementById('toastBanner');
  const stickerModal = document.getElementById('stickerModal');
  const closeStickerBtn = document.getElementById('closeStickerBtn');
  const stickerGrid = document.getElementById('stickerGrid');
  const stickerProgress = document.getElementById('stickerProgress');

  function updateTopbar() {
    document.body.dataset.level = state.level;
    starCount.textContent = String(totalStars());
    stickerCount.textContent = `${unlockedStickersCount()}/${D.STICKERS.length}`;
    soundBtn.textContent = A.isMuted() ? '🔇' : '🔊';
  }

  function showToast(msg) {
    toastBanner.textContent = msg;
    toastBanner.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastBanner.classList.add('hidden'), 2600);
  }

  function burstConfetti() {
    const colors = ['#FF595E', '#FFCA3A', '#8AC926', '#1982C4', '#9B5DE5', '#FF85A1'];
    const cx = window.innerWidth / 2;
    const cy = Math.min(window.innerHeight * 0.42, 340);
    for (let i = 0; i < 24; i++) {
      const dot = document.createElement('div');
      dot.className = 'confetti-dot';
      const angle = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.3;
      const dist = 70 + Math.random() * 140;
      dot.style.left = cx + 'px';
      dot.style.top = cy + 'px';
      dot.style.background = colors[i % colors.length];
      dot.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
      dot.style.setProperty('--dy', (Math.sin(angle) * dist + 70) + 'px');
      fxLayer.appendChild(dot);
      setTimeout(() => dot.remove(), 1200);
    }
  }

  function cleanupView() {
    viewToken++;
    A.stop();
    if (activeTraceCleanup) {
      activeTraceCleanup.destroy();
      activeTraceCleanup = null;
    }
  }

  function navigate(view, title = '한글 놀이터') {
    cleanupView();
    currentRoute = { view, title };
    const isHome = view === 'home';
    hubBtn.classList.toggle('hidden', !isHome);
    backBtn.classList.toggle('hidden', isHome);
    topTitle.textContent = title;
    updateTopbar();
    window.scrollTo({ top: 0, behavior: 'instant' });

    if (isHome) renderHome();
    else if (view === 'jamo-beg') renderJamoView('beg');
    else if (view === 'jamo-mid') renderJamoView('mid');
    else if (view === 'train-beg') renderTrainBeg();
    else if (view === 'train-mid') renderTrainMid();
    else if (view === 'words-beg') renderWordsView('beg', D.WORDS_BEG);
    else if (view === 'words-mid') renderWordsView('mid', D.WORDS_MID);
    else if (view === 'words-adv') renderWordsView('adv', D.WORDS_ADV);
    else if (view === 'trace-beg') renderTraceView('beg', D.TRACE_BEG, false);
    else if (view === 'trace-mid') renderTraceView('mid', D.TRACE_MID, false);
    else if (view === 'trace-adv') renderTraceView('adv', D.PHRASES.map(p => ({ ch: p.text, label: p.text, audio: p.audio, img: p.img, sub: p.sub })), true);
    else if (view === 'sentence-blank') renderSentenceBlank();
    else if (view === 'sentence-order') renderSentenceOrder();
  }

  /* ==================== 1. HOME VIEW ==================== */
  function renderHome() {
    const lvlInfo = D.LEVELS[state.level];
    const tot = totalStars();
    const nextSticker = D.STICKERS.find(s => tot < s.needStars);
    const nextPct = nextSticker ? Math.min(100, Math.round(((tot % 2) / 2) * 100)) : 100;
    const nextTxt = nextSticker
      ? `다음 스티커(${nextSticker.name})까지 별 ${nextSticker.needStars - tot}개!`
      : '🎉 모든 스티커를 다 모았어요!';

    mainView.innerHTML = `
      <section class="hero-banner">
        <div class="hero-mascot-wrap" id="heroMascotBtn" title="보리 곰 선생님 눌러보기">
          <img class="hero-mascot" id="heroMascotImg" src="img/mascot_hi.webp" alt="보리 곰 선생님" />
        </div>
        <div class="hero-copy">
          <div class="speech-bubble" id="heroBubble">🐻 ${lvlInfo.greeting}</div>
          <h1 class="hero-title">${lvlInfo.badge} · ${lvlInfo.title}</h1>
          <p class="hero-sub">${lvlInfo.desc}</p>
          <div class="next-sticker-bar">
            <span>🎁 ${nextTxt}</span>
            <div class="mini-progress"><div class="mini-progress-fill" style="width:${nextPct}%"></div></div>
          </div>
        </div>
      </section>

      <nav class="level-tabs" aria-label="반 선택">
        ${['beg', 'mid', 'adv'].map(id => {
          const info = D.LEVELS[id];
          const s = state.stars[id] || 0;
          return `
            <button type="button" class="level-tab ${state.level === id ? 'active' : ''}" data-lvl="${id}">
              <span class="lt-badge">${info.badge}</span>
              <span class="lt-sub">${info.title} · ⭐${s}</span>
            </button>
          `;
        }).join('')}
      </nav>

      <section class="activity-grid">
        ${lvlInfo.activities.map(act => `
          <button type="button" class="activity-card ${act.color}" data-act="${act.id}" data-title="${act.title}">
            <img class="act-thumb" src="${act.thumb}" alt="${act.title}" />
            <div class="act-info">
              <span class="act-tag">${act.icon} ${act.tag}</span>
              <h2 class="act-title">${act.title}</h2>
              <p class="act-sub">${act.sub}</p>
            </div>
          </button>
        `).join('')}
      </section>
    `;

    document.getElementById('heroMascotBtn').addEventListener('click', () => {
      const img = document.getElementById('heroMascotImg');
      img.src = 'img/mascot_cheer.webp';
      A.sfx('pop');
      A.play('fx_welcome');
      setTimeout(() => { if (img) img.src = 'img/mascot_hi.webp'; }, 1800);
    });

    mainView.querySelectorAll('.level-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        A.sfx('tap');
        state.level = btn.dataset.lvl;
        saveState();
        updateTopbar();
        renderHome();
      });
    });

    mainView.querySelectorAll('.activity-card').forEach(card => {
      card.addEventListener('click', () => {
        A.sfx('tap');
        navigate(card.dataset.act, card.dataset.title);
      });
    });
  }

  /* ==================== 2. JAMO EXPLORE + BALLOON / BUBBLE GAME ==================== */
  function renderJamoView(lvl) {
    const isMid = lvl === 'mid';
    const cons = isMid ? D.DOUBLE_CONSONANTS : D.BASIC_CONSONANTS;
    const vows = isMid ? D.COMPOUND_VOWELS : D.BASIC_VOWELS;
    let mode = 'cons'; // 'cons' | 'vows' | 'game'
    let selected = cons[0];
    let gameScore = 0;
    let gameCombo = 0;
    let targetItem = null;
    let gameChoices = [];
    const allItems = [...cons, ...vows];

    function render() {
      mainView.innerHTML = `
        <div class="panel">
          <div class="mode-tabs">
            <button type="button" class="mode-tab ${mode === 'cons' ? 'active' : ''}" data-m="cons">${isMid ? '쌍자음 5' : '기본 자음 14'}</button>
            <button type="button" class="mode-tab ${mode === 'vows' ? 'active' : ''}" data-m="vows">${isMid ? '복합모음 11' : '기본 모음 10'}</button>
            <button type="button" class="mode-tab ${mode === 'game' ? 'active' : ''}" data-m="game">${isMid ? '🫧 소리 버블 터뜨리기' : '🎈 소리 풍선 터뜨리기'}</button>
          </div>
          <div id="jamoBody"></div>
        </div>
      `;

      mainView.querySelectorAll('.mode-tab').forEach(b => {
        b.addEventListener('click', () => {
          A.sfx('tap');
          mode = b.dataset.m;
          if (mode === 'cons') selected = cons[0];
          if (mode === 'vows') selected = vows[0];
          if (mode === 'game') {
            startBalloonRound(true);
            return;
          }
          render();
        });
      });

      const body = document.getElementById('jamoBody');
      if (mode === 'game') {
        renderBalloonArena(body);
      } else {
        const list = mode === 'cons' ? cons : vows;
        body.innerHTML = `
          <div class="jamo-layout">
            <div class="jamo-preview">
              <div class="big-char" style="color:${selected.color}">${selected.ch}</div>
              <div class="jamo-name">${selected.name} · ${selected.word}</div>
              <img class="jamo-word-img" src="${selected.img}" alt="${selected.word}" />
              <button type="button" class="pill-btn act-primary" id="replayJamoBtn">🔊 소리 다시 듣기</button>
            </div>
            <div class="jamo-grid">
              ${list.map(item => `
                <button type="button" class="jamo-tile ${item.ch === selected.ch ? 'active' : ''}" data-ch="${item.ch}" style="--tile-col:${item.color}">
                  <span class="jt-ch">${item.ch}</span>
                  <span class="jt-nm">${item.name}</span>
                </button>
              `).join('')}
            </div>
          </div>
        `;
        document.getElementById('replayJamoBtn').addEventListener('click', () => A.play(selected.audio));
        body.querySelectorAll('.jamo-tile').forEach(tile => {
          tile.addEventListener('click', () => {
            const item = list.find(x => x.ch === tile.dataset.ch);
            if (!item) return;
            selected = item;
            A.sfx('tap');
            A.play(item.audio);
            render();
          });
        });
      }
    }

    function startBalloonRound(intro = false) {
      const pool = shuffle(allItems).slice(0, 6);
      targetItem = pool[Math.floor(Math.random() * pool.length)];
      gameChoices = pool;
      render();
      if (intro) {
        A.playSequence([isMid ? 'fx_bubble' : 'fx_balloon', targetItem.nameAudio], 220);
      } else {
        A.play(targetItem.nameAudio);
      }
    }

    function renderBalloonArena(body) {
      if (!targetItem) {
        startBalloonRound(true);
        return;
      }
      body.innerHTML = `
        <div class="sky-arena ${isMid ? 'is-bubble' : ''}">
          <div class="game-hud">
            <span class="hud-pill">${isMid ? '🫧' : '🎈'} 맞힌 개수: <strong>${gameScore}</strong></span>
            <button type="button" class="pill-btn act-primary" id="hearTargetBtn">🔊 소리 다시 듣기</button>
            <span class="hud-pill">🔥 연속: <strong>${gameCombo}</strong></span>
          </div>
          <div class="balloon-field">
            ${gameChoices.map((item, idx) => `
              <button type="button" class="balloon-btn ${isMid ? 'is-bubble' : ''}" data-ch="${item.ch}"
                style="--bcol:${item.color}; --delay:${(idx * 0.25).toFixed(2)}s"
                aria-label="${item.name}">
                <span class="balloon-lbl">${item.ch}</span>
              </button>
            `).join('')}
          </div>
        </div>
      `;

      document.getElementById('hearTargetBtn').addEventListener('click', () => A.play(targetItem.nameAudio));
      body.querySelectorAll('.balloon-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (btn.dataset.ch === targetItem.ch) {
            btn.classList.add('popped');
            gameScore++;
            gameCombo++;
            A.sfx('pop');
            A.sfx('correct');
            addStars(1, lvl);
            showToast(`🎉 정답! "${targetItem.ch}" (${targetItem.name})!`);
            safeTimeout(() => startBalloonRound(false), 750);
          } else {
            gameCombo = 0;
            btn.classList.remove('shake');
            void btn.offsetWidth;
            btn.classList.add('shake');
            A.sfx('wrong');
            A.play('fx_retry');
          }
        });
      });
    }

    render();
  }

  /* ==================== 3. BEGINNER 2-CAR LETTER TRAIN ==================== */
  function renderTrainBeg() {
    let mode = 'free'; // 'free' | 'quiz'
    let cho = D.BASIC_CONSONANTS[0];
    let vow = D.BASIC_VOWELS[0];
    let quizTarget = null;

    function pickQuiz() {
      const c = D.BASIC_CONSONANTS[Math.floor(Math.random() * D.BASIC_CONSONANTS.length)];
      const v = D.BASIC_VOWELS[Math.floor(Math.random() * D.BASIC_VOWELS.length)];
      quizTarget = { cho: c, vow: v, syl: D.combine(c.ch, v.ch) };
    }

    function render(playCouple = false) {
      const syl = D.combine(cho.ch, vow.ch);
      mainView.innerHTML = `
        <div class="panel">
          <div class="mode-tabs">
            <button type="button" class="mode-tab ${mode === 'free' ? 'active' : ''}" data-m="free">🚂 자유 조합 (140글자)</button>
            <button type="button" class="mode-tab ${mode === 'quiz' ? 'active' : ''}" data-m="quiz">🎯 소리 듣고 기차 만들기</button>
          </div>

          <div class="train-stage">
            ${mode === 'quiz' ? `
              <div class="game-hud" style="justify-content:center;">
                <button type="button" class="pill-btn act-primary" id="hearTrainQuizBtn">🔊 문제 소리 듣기</button>
                <button type="button" class="pill-btn act-mint" id="checkTrainQuizBtn">✅ 정답 확인!</button>
              </div>
            ` : ''}
            <div class="train-track">
              <div class="train-car car-cho ${playCouple ? 'coupled' : ''}">${cho.ch}</div>
              <span class="train-op">+</span>
              <div class="train-car car-jung ${playCouple ? 'coupled' : ''}">${vow.ch}</div>
              <span class="train-op">=</span>
              <button type="button" class="train-car car-result ${playCouple ? 'coupled' : ''}" id="playSylBtn" aria-label="합쳐진 글자 ${syl} 듣기">${syl}</button>
            </div>
            <div style="font-family:'Jua',sans-serif;color:#6B4E3D;">
              ${mode === 'free' ? '노란 글자 칸을 누르면 다시 들려줘요! 🔊' : '자음과 모음을 골라 들리는 글자를 만들어 보세요!'}
            </div>
          </div>

          <div class="picker-section">
            <div class="picker-label">1. 자음 기차 칸 고르기</div>
            <div class="chip-row">
              ${D.BASIC_CONSONANTS.map(c => `
                <button type="button" class="pick-chip ${c.ch === cho.ch ? 'active' : ''}" data-cho="${c.ch}">${c.ch}</button>
              `).join('')}
            </div>
          </div>

          <div class="picker-section">
            <div class="picker-label">2. 모음 기차 칸 고르기</div>
            <div class="chip-row">
              ${D.BASIC_VOWELS.map(v => `
                <button type="button" class="pick-chip ${v.ch === vow.ch ? 'active' : ''}" data-vow="${v.ch}">${v.ch}</button>
              `).join('')}
            </div>
          </div>
        </div>
      `;

      mainView.querySelectorAll('.mode-tab').forEach(b => {
        b.addEventListener('click', () => {
          A.sfx('tap');
          mode = b.dataset.m;
          if (mode === 'quiz') {
            pickQuiz();
            render(false);
            A.playSequence(['fx_train', 'syl_' + quizTarget.syl], 200);
          } else {
            render(false);
          }
        });
      });

      document.getElementById('playSylBtn').addEventListener('click', () => {
        A.sfx('couple');
        A.play('syl_' + syl);
      });

      if (mode === 'quiz') {
        document.getElementById('hearTrainQuizBtn').addEventListener('click', () => A.play('syl_' + quizTarget.syl));
        document.getElementById('checkTrainQuizBtn').addEventListener('click', () => {
          if (syl === quizTarget.syl) {
            A.sfx('fanfare');
            addStars(1, 'beg');
            showToast(`🚂 찰칵! "${syl}" 완성!`);
            A.playPraise();
            safeTimeout(() => {
              pickQuiz();
              render(false);
              A.play('syl_' + quizTarget.syl);
            }, 1200);
          } else {
            A.sfx('wrong');
            showToast(`지금은 "${syl}"예요! 한 번 더 들어볼까요?`);
            A.playSequence(['syl_' + syl, 'fx_retry'], 180);
          }
        });
      }

      mainView.querySelectorAll('[data-cho]').forEach(btn => {
        btn.addEventListener('click', () => {
          cho = D.BASIC_CONSONANTS.find(x => x.ch === btn.dataset.cho);
          const nextSyl = D.combine(cho.ch, vow.ch);
          A.sfx('couple');
          render(true);
          if (mode === 'free') A.play('syl_' + nextSyl);
        });
      });

      mainView.querySelectorAll('[data-vow]').forEach(btn => {
        btn.addEventListener('click', () => {
          vow = D.BASIC_VOWELS.find(x => x.ch === btn.dataset.vow);
          const nextSyl = D.combine(cho.ch, vow.ch);
          A.sfx('couple');
          render(true);
          if (mode === 'free') A.play('syl_' + nextSyl);
        });
      });
    }

    render(false);
  }

  /* ==================== 4. INTERMEDIATE 3-CAR BATCHIM TRAIN ==================== */
  function renderTrainMid() {
    const CHO_OPTS = ['ㄱ', 'ㄴ', 'ㄷ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅈ', 'ㄲ'];
    const JUNG_OPTS = ['ㅏ', 'ㅕ', 'ㅗ', 'ㅜ', 'ㅣ'];
    const JONG_OPTS = ['ㅁ', 'ㄴ', 'ㄹ', 'ㅂ', 'ㅇ', 'ㅊ'];
    const BONUS_LIST = [
      { cho: 'ㄱ', jung: 'ㅗ', jong: 'ㅁ', word: '곰' },
      { cho: 'ㅂ', jung: 'ㅕ', jong: 'ㄹ', word: '별' },
      { cho: 'ㄷ', jung: 'ㅏ', jong: 'ㄹ', word: '달' },
      { cho: 'ㅈ', jung: 'ㅣ', jong: 'ㅂ', word: '집' },
      { cho: 'ㄲ', jung: 'ㅗ', jong: 'ㅊ', word: '꽃' },
      { cho: 'ㄱ', jung: 'ㅗ', jong: 'ㅇ', word: '공' },
      { cho: 'ㅁ', jung: 'ㅜ', jong: 'ㄹ', word: '물' },
      { cho: 'ㄴ', jung: 'ㅜ', jong: 'ㄴ', word: '눈' },
    ];

    let mode = 'free';
    let cho = 'ㄱ', jung = 'ㅗ', jong = 'ㅁ';
    let quizTarget = BONUS_LIST[0];

    function audioKeyFor(ch) {
      if (D.BATCHIM_BONUS[ch]) return D.BATCHIM_BONUS[ch].audio;
      if (D.EXTRA_SYLS.has(ch)) return 'syl_' + ch;
      return null;
    }

    function render(coupled = false) {
      const syl = D.combine(cho, jung, jong);
      const bonus = D.BATCHIM_BONUS[syl];

      mainView.innerHTML = `
        <div class="panel">
          <div class="mode-tabs">
            <button type="button" class="mode-tab ${mode === 'free' ? 'active' : ''}" data-m="free">🚂 3칸 받침 기차</button>
            <button type="button" class="mode-tab ${mode === 'quiz' ? 'active' : ''}" data-m="quiz">🎯 받침 낱말 퀴즈</button>
          </div>

          <div class="train-stage">
            ${mode === 'quiz' ? `
              <div class="game-hud" style="justify-content:center;">
                <button type="button" class="pill-btn act-primary" id="hearMidQuizBtn">🔊 낱말 듣기</button>
                <button type="button" class="pill-btn act-mint" id="checkMidQuizBtn">✅ 정답 확인!</button>
              </div>
            ` : ''}

            <div class="train-track">
              <div class="train-car car-cho ${coupled ? 'coupled' : ''}">${cho}</div>
              <span class="train-op">+</span>
              <div class="train-car car-jung ${coupled ? 'coupled' : ''}">${jung}</div>
              <span class="train-op">+</span>
              <div class="train-car car-jong ${coupled ? 'coupled' : ''}">${jong}</div>
              <span class="train-op">=</span>
              <button type="button" class="train-car car-result ${coupled ? 'coupled' : ''}" id="playMidSylBtn">${syl}</button>
            </div>

            ${bonus && mode === 'free' ? `
              <div class="bonus-pop">
                <img src="${bonus.img}" alt="${syl}" />
                <div>
                  <div class="jua" style="font-size:1.35rem;color:#D17A00;">✨ 보너스 그림 낱말 발견!</div>
                  <div style="color:#6B4E3D;">${bonus.desc}</div>
                </div>
              </div>
            ` : `
              <div style="font-family:'Jua',sans-serif;color:#6B4E3D;">
                ${mode === 'free' ? '힌트: 곰, 별, 달, 집, 꽃, 공, 물, 눈을 만들어 보세요! ✨' : '소리를 듣고 초성·중성·받침을 맞춰 보세요!'}
              </div>
            `}
          </div>

          <div class="picker-section">
            <div class="picker-label">1. 초성 (첫소리)</div>
            <div class="chip-row">
              ${CHO_OPTS.map(c => `<button type="button" class="pick-chip ${c === cho ? 'active' : ''}" data-c="${c}">${c}</button>`).join('')}
            </div>
          </div>
          <div class="picker-section">
            <div class="picker-label">2. 중성 (가운뎃소리)</div>
            <div class="chip-row">
              ${JUNG_OPTS.map(v => `<button type="button" class="pick-chip ${v === jung ? 'active' : ''}" data-v="${v}">${v}</button>`).join('')}
            </div>
          </div>
          <div class="picker-section">
            <div class="picker-label">3. 받침 (끝소리)</div>
            <div class="chip-row">
              ${JONG_OPTS.map(j => `<button type="button" class="pick-chip ${j === jong ? 'active' : ''}" data-j="${j}">${j}</button>`).join('')}
            </div>
          </div>
        </div>
      `;

      mainView.querySelectorAll('.mode-tab').forEach(b => {
        b.addEventListener('click', () => {
          A.sfx('tap');
          mode = b.dataset.m;
          if (mode === 'quiz') {
            quizTarget = BONUS_LIST[Math.floor(Math.random() * BONUS_LIST.length)];
            render(false);
            A.playSequence(['fx_train', 'w_' + quizTarget.word], 200);
          } else {
            render(false);
          }
        });
      });

      document.getElementById('playMidSylBtn').addEventListener('click', () => {
        const k = audioKeyFor(syl);
        if (k) A.play(k);
        else A.sfx('couple');
      });

      if (mode === 'quiz') {
        document.getElementById('hearMidQuizBtn').addEventListener('click', () => A.play('w_' + quizTarget.word));
        document.getElementById('checkMidQuizBtn').addEventListener('click', () => {
          if (syl === quizTarget.word) {
            A.sfx('fanfare');
            addStars(1, 'mid');
            showToast(`🎉 멋져요! "${syl}" 완성!`);
            A.playPraise();
            safeTimeout(() => {
              quizTarget = BONUS_LIST[Math.floor(Math.random() * BONUS_LIST.length)];
              render(false);
              A.play('w_' + quizTarget.word);
            }, 1200);
          } else {
            A.sfx('wrong');
            A.play('fx_retry');
          }
        });
      }

      const onPick = (setter) => (btn) => {
        setter(btn);
        const nextSyl = D.combine(cho, jung, jong);
        A.sfx('couple');
        render(true);
        if (mode === 'free') {
          const k = audioKeyFor(nextSyl);
          if (k) A.play(k);
          if (D.BATCHIM_BONUS[nextSyl]) {
            A.sfx('correct');
          }
        }
      };

      mainView.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => onPick(() => { cho = b.dataset.c; })(b)));
      mainView.querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', () => onPick(() => { jung = b.dataset.v; })(b)));
      mainView.querySelectorAll('[data-j]').forEach(b => b.addEventListener('click', () => onPick(() => { jong = b.dataset.j; })(b)));
    }

    render(false);
  }

  /* ==================== 5. WORDS 4-MODE PLAY (CARD / LISTEN / BLOCKS / MEMORY) ==================== */
  function renderWordsView(lvl, words) {
    let mode = 'card'; // 'card' | 'listen' | 'blocks' | 'memory'
    let cardIdx = 0;
    let flipped = false;

    // Listen quiz state
    let listenTarget = null;
    let listenChoices = [];

    // Block builder state
    let blockIdx = 0;
    let blockSlots = [];
    let blockPool = [];

    // Memory game state
    let memCards = [];
    let memOpen = [];
    let memLocked = false;
    let memMatched = 0;

    function setupListen() {
      const pool = shuffle(words).slice(0, 4);
      listenTarget = pool[Math.floor(Math.random() * pool.length)];
      listenChoices = pool;
    }

    function setupBlocks() {
      const w = words[blockIdx % words.length];
      blockSlots = Array(w.chars.length).fill('');
      // Add 1 distractor syllable for 1-char words so it's still fun to pick!
      let letters = w.chars.map((ch, i) => ({ id: i, ch, used: false }));
      if (letters.length === 1) {
        const extra = ['가', '나', '다', '별', '꽃'].find(x => x !== w.chars[0]) || '가';
        letters.push({ id: 1, ch: extra, used: false });
      }
      blockPool = shuffle(letters);
    }

    function setupMemory() {
      const picked = shuffle(words).slice(0, 4);
      const deck = [];
      picked.forEach((w, idx) => {
        deck.push({ uid: 'p' + idx, pair: w.word, kind: 'pic', img: w.img, audio: w.audio, open: false, matched: false });
        deck.push({ uid: 'w' + idx, pair: w.word, kind: 'word', word: w.word, audio: w.audio, open: false, matched: false });
      });
      memCards = shuffle(deck);
      memOpen = [];
      memLocked = false;
      memMatched = 0;
    }

    setupListen();
    setupBlocks();
    setupMemory();

    function render() {
      mainView.innerHTML = `
        <div class="panel">
          <div class="mode-tabs">
            <button type="button" class="mode-tab ${mode === 'card' ? 'active' : ''}" data-m="card">🖼️ 그림 카드</button>
            <button type="button" class="mode-tab ${mode === 'listen' ? 'active' : ''}" data-m="listen">👂 듣고 찾기</button>
            <button type="button" class="mode-tab ${mode === 'blocks' ? 'active' : ''}" data-m="blocks">🧩 글자 블록</button>
            <button type="button" class="mode-tab ${mode === 'memory' ? 'active' : ''}" data-m="memory">💞 짝꿍 메모리</button>
          </div>
          <div id="wordBody"></div>
        </div>
      `;

      mainView.querySelectorAll('.mode-tab').forEach(b => {
        b.addEventListener('click', () => {
          A.sfx('tap');
          mode = b.dataset.m;
          if (mode === 'listen') { setupListen(); render(); A.playSequence(['fx_pick', listenTarget.audio], 200); return; }
          if (mode === 'blocks') { setupBlocks(); render(); A.play(words[blockIdx % words.length].audio); return; }
          if (mode === 'memory') { setupMemory(); render(); A.play('fx_memory'); return; }
          render();
        });
      });

      const body = document.getElementById('wordBody');
      if (mode === 'card') renderCardMode(body);
      else if (mode === 'listen') renderListenMode(body);
      else if (mode === 'blocks') renderBlocksMode(body);
      else renderMemoryMode(body);
    }

    function renderCardMode(body) {
      const w = words[cardIdx];
      body.innerHTML = `
        <div class="flip-stage">
          <div class="hud-pill">${cardIdx + 1} / ${words.length} · 카드를 눌러 뒤집어 보세요!</div>
          <div class="flip-card ${flipped ? 'flipped' : ''}" id="flipCardBtn">
            <div class="flip-inner">
              <div class="flip-face flip-front">
                <img class="flip-img" src="${w.img}" alt="${w.word}" />
                <div class="word-hint">${w.hint}</div>
              </div>
              <div class="flip-face flip-back">
                <div class="word-big">${w.word}</div>
                <div class="syllable-pills">
                  ${w.chars.map(c => `<span class="syl-pill">${c}</span>`).join('')}
                </div>
                <div class="word-hint">${w.hint}</div>
              </div>
            </div>
          </div>
          <div class="trace-actions">
            <button type="button" class="pill-btn act-soft" id="prevWordBtn">◀ 이전</button>
            <button type="button" class="pill-btn act-primary" id="speakWordBtn">🔊 ${w.word} 듣기</button>
            <button type="button" class="pill-btn act-soft" id="nextWordBtn">다음 ▶</button>
          </div>
        </div>
      `;

      document.getElementById('flipCardBtn').addEventListener('click', () => {
        flipped = !flipped;
        A.sfx('flip');
        A.play(w.audio);
        document.getElementById('flipCardBtn').classList.toggle('flipped', flipped);
      });
      document.getElementById('speakWordBtn').addEventListener('click', () => A.play(w.audio));
      document.getElementById('prevWordBtn').addEventListener('click', () => {
        A.sfx('tap');
        cardIdx = (cardIdx - 1 + words.length) % words.length;
        flipped = false;
        render();
        A.play(words[cardIdx].audio);
      });
      document.getElementById('nextWordBtn').addEventListener('click', () => {
        A.sfx('tap');
        cardIdx = (cardIdx + 1) % words.length;
        flipped = false;
        render();
        A.play(words[cardIdx].audio);
      });
    }

    function renderListenMode(body) {
      body.innerHTML = `
        <div class="flip-stage">
          <button type="button" class="pill-btn act-primary" id="hearListenBtn">🔊 낱말 소리 다시 듣기</button>
          <div class="quiz-grid-4">
            ${listenChoices.map(w => `
              <button type="button" class="pic-choice" data-w="${w.word}">
                <img src="${w.img}" alt="${w.word}" />
              </button>
            `).join('')}
          </div>
        </div>
      `;
      document.getElementById('hearListenBtn').addEventListener('click', () => A.play(listenTarget.audio));
      body.querySelectorAll('.pic-choice').forEach(btn => {
        btn.addEventListener('click', () => {
          if (btn.dataset.w === listenTarget.word) {
            btn.classList.add('correct');
            A.sfx('correct');
            addStars(1, lvl);
            showToast(`🎉 정답! "${listenTarget.word}"!`);
            A.playPraise();
            safeTimeout(() => {
              setupListen();
              render();
              A.play(listenTarget.audio);
            }, 950);
          } else {
            btn.classList.remove('wrong');
            void btn.offsetWidth;
            btn.classList.add('wrong');
            A.sfx('wrong');
            A.play('fx_retry');
          }
        });
      });
    }

    function renderBlocksMode(body) {
      const w = words[blockIdx % words.length];
      body.innerHTML = `
        <div class="flip-stage">
          <img class="sentence-pic" src="${w.img}" alt="${w.word}" />
          <button type="button" class="pill-btn act-primary" id="hearBlockBtn">🔊 소리 듣기</button>
          <div class="slots-row">
            ${blockSlots.map(ch => `<div class="letter-slot ${ch ? 'filled' : ''}">${ch || '?'}</div>`).join('')}
          </div>
          <div class="option-row">
            ${blockPool.map(b => `
              <button type="button" class="block-btn ${b.used ? 'used' : ''}" data-bid="${b.id}">${b.ch}</button>
            `).join('')}
          </div>
          <button type="button" class="pill-btn act-soft" id="resetBlockBtn">🧽 다시 놓기</button>
        </div>
      `;

      document.getElementById('hearBlockBtn').addEventListener('click', () => A.play(w.audio));
      document.getElementById('resetBlockBtn').addEventListener('click', () => {
        A.sfx('tap');
        setupBlocks();
        render();
      });

      body.querySelectorAll('.block-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = Number(btn.dataset.bid);
          const item = blockPool.find(x => x.id === id);
          if (!item || item.used) return;
          const emptyIdx = blockSlots.indexOf('');
          if (emptyIdx < 0) return;
          item.used = true;
          blockSlots[emptyIdx] = item.ch;
          A.sfx('tap');

          if (!blockSlots.includes('')) {
            const built = blockSlots.join('');
            if (built === w.word) {
              render();
              A.sfx('fanfare');
              addStars(1, lvl);
              showToast(`🧩 짝짝짝! "${w.word}" 완성!`);
              A.playSequence([w.audio, 'fx_good1'], 180);
              safeTimeout(() => {
                blockIdx = (blockIdx + 1) % words.length;
                setupBlocks();
                render();
              }, 1100);
            } else {
              render();
              A.sfx('wrong');
              showToast('순서가 조금 달라요! 다시 해볼까요?');
              A.play('fx_retry');
              safeTimeout(() => { setupBlocks(); render(); }, 650);
            }
          } else {
            render();
          }
        });
      });
    }

    function renderMemoryMode(body) {
      body.innerHTML = `
        <div class="flip-stage">
          <div class="game-hud" style="justify-content:center;">
            <span class="hud-pill">💞 찾은 짝꿍: <strong>${memMatched} / 4</strong></span>
            <button type="button" class="pill-btn act-soft" id="newMemBtn">🔄 새 판 시작</button>
          </div>
          <div class="memory-grid">
            ${memCards.map((c, idx) => `
              <button type="button" class="mem-card ${c.open ? 'open' : ''} ${c.matched ? 'matched' : ''}" data-midx="${idx}" aria-label="메모리 카드 ${idx + 1}">
                <div class="mem-inner">
                  <div class="mem-face mem-front">⭐</div>
                  <div class="mem-face mem-back">
                    ${c.kind === 'pic' ? `<img src="${c.img}" alt="${c.pair}" />` : `<span class="mem-word">${c.word}</span>`}
                  </div>
                </div>
              </button>
            `).join('')}
          </div>
        </div>
      `;

      document.getElementById('newMemBtn').addEventListener('click', () => {
        A.sfx('tap');
        setupMemory();
        render();
      });

      body.querySelectorAll('.mem-card').forEach(btn => {
        btn.addEventListener('click', () => {
          if (memLocked) return;
          const idx = Number(btn.dataset.midx);
          const card = memCards[idx];
          if (!card || card.open || card.matched) return;
          card.open = true;
          memOpen.push(idx);
          A.sfx('flip');
          render();

          if (memOpen.length === 2) {
            memLocked = true;
            const [i1, i2] = memOpen;
            const c1 = memCards[i1], c2 = memCards[i2];
            if (c1.pair === c2.pair && c1.kind !== c2.kind) {
              c1.matched = c2.matched = true;
              memMatched++;
              memOpen = [];
              memLocked = false;
              A.sfx('correct');
              A.play(c1.audio);
              render();
              if (memMatched === 4) {
                safeTimeout(() => {
                  A.sfx('fanfare');
                  addStars(2, lvl);
                  showToast('💞 우와! 짝꿍 4쌍을 모두 찾았어요! (+⭐2)');
                  A.playPraise();
                }, 400);
              }
            } else {
              safeTimeout(() => {
                c1.open = c2.open = false;
                memOpen = [];
                memLocked = false;
                A.sfx('wrong');
                render();
              }, 700);
            }
          }
        });
      });
    }

    render();
  }

  /* ==================== 6. CRAYON TRACING (BEG / MID / ADV POSTCARD) ==================== */
  function renderTraceView(lvl, items, postcard) {
    let idx = 0;

    function render() {
      if (activeTraceCleanup) {
        activeTraceCleanup.destroy();
        activeTraceCleanup = null;
      }
      const item = items[idx];
      mainView.innerHTML = `
        <div class="panel">
          <div class="trace-picker">
            ${items.map((it, i) => `
              <button type="button" class="pick-chip ${i === idx ? 'active' : ''}" data-tidx="${i}">
                ${it.ch}${state.traced[it.ch] ? '✓' : ''}
              </button>
            `).join('')}
          </div>
          <div style="display:flex;align-items:center;justify-content:center;gap:12px;margin-bottom:12px;flex-wrap:wrap;">
            ${item.img ? `<img src="${item.img}" alt="${item.label}" style="width:58px;height:58px;border-radius:14px;object-fit:cover;border:2px solid #FFE2C2;" />` : ''}
            <span class="jua" style="font-size:1.35rem;color:#4E342E;">"${item.label}" ${item.sub ? '— ' + item.sub : '따라 쓰기'}</span>
            <button type="button" class="pill-btn act-primary" id="traceSpeakBtn">🔊 소리 듣기</button>
          </div>
          <div id="traceMount"></div>
        </div>
      `;

      document.getElementById('traceSpeakBtn').addEventListener('click', () => A.play(item.audio));
      mainView.querySelectorAll('[data-tidx]').forEach(btn => {
        btn.addEventListener('click', () => {
          A.sfx('tap');
          idx = Number(btn.dataset.tidx);
          render();
          A.play(items[idx].audio);
        });
      });

      activeTraceCleanup = T.create(document.getElementById('traceMount'), {
        text: item.ch,
        strokes: D.STROKES[item.ch] || [],
        postcard,
        onComplete: () => {
          state.traced[item.ch] = true;
          saveState();
          A.sfx('fanfare');
          addStars(1, lvl);
          showToast(`🖍️ 참 잘 썼어요! "${item.ch}" 완성!`);
          A.playSequence([item.audio, 'fx_good2'], 180);
        },
      });
    }

    render();
  }

  /* ==================== 7. ADVANCED SENTENCE BLANK ==================== */
  function renderSentenceBlank() {
    let idx = 0;
    let solved = false;
    let opts = shuffle(D.SENTENCES[0].options);

    function render() {
      const s = D.SENTENCES[idx];
      mainView.innerHTML = `
        <div class="panel sentence-card">
          <div class="hud-pill">📖 동화 문장 ${idx + 1} / ${D.SENTENCES.length}</div>
          <img class="sentence-pic" src="${s.img}" alt="동화 그림" />
          <button type="button" class="pill-btn act-primary" id="hearSentBtn">🔊 문장 전체 듣기</button>
          <div class="sentence-line">
            ${s.before}<span class="blank-box">${solved ? s.answer : '____'}</span>${s.after}
          </div>
          <div class="option-row">
            ${opts.map(opt => `
              <button type="button" class="pill-btn act-soft" style="font-size:1.3rem;padding:12px 22px;" data-opt="${opt}" ${solved ? 'disabled' : ''}>${opt}</button>
            `).join('')}
          </div>
          ${solved ? `<button type="button" class="pill-btn act-mint" id="nextSentBtn">다음 문장 ▶</button>` : ''}
        </div>
      `;

      document.getElementById('hearSentBtn').addEventListener('click', () => A.play(s.id));
      mainView.querySelectorAll('[data-opt]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (btn.dataset.opt === s.answer) {
            solved = true;
            A.sfx('fanfare');
            addStars(1, 'adv');
            showToast('📖 정답이에요! 멋진 동화 문장 완성!');
            A.playSequence([s.id, 'fx_good1'], 200);
            render();
          } else {
            A.sfx('wrong');
            A.play('fx_retry');
          }
        });
      });

      const nextBtn = document.getElementById('nextSentBtn');
      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          A.sfx('tap');
          idx = (idx + 1) % D.SENTENCES.length;
          solved = false;
          opts = shuffle(D.SENTENCES[idx].options);
          render();
          A.play(D.SENTENCES[idx].id);
        });
      }
    }

    render();
  }

  /* ==================== 8. ADVANCED SENTENCE ORDER TRAIN ==================== */
  function renderSentenceOrder() {
    let idx = 0;
    let placed = [];
    let pool = [];
    let solved = false;

    function setup() {
      const s = D.SENTENCES[idx];
      placed = [];
      solved = false;
      pool = shuffle(s.parts.map((text, i) => ({ id: i, text, used: false })));
    }
    setup();

    function render() {
      const s = D.SENTENCES[idx];
      mainView.innerHTML = `
        <div class="panel sentence-card">
          <div class="hud-pill">🚂 문장 기차 ${idx + 1} / ${D.SENTENCES.length}</div>
          <img class="sentence-pic" src="${s.img}" alt="동화 그림" />
          <button type="button" class="pill-btn act-primary" id="hearOrdBtn">🔊 문장 듣기</button>
          <div class="slots-row">
            ${s.parts.map((_, i) => `<div class="letter-slot ${placed[i] ? 'filled' : ''}" style="font-size:1.35rem;min-width:92px;">${placed[i] || (i + 1)}</div>`).join('')}
          </div>
          <div class="option-row">
            ${pool.map(p => `
              <button type="button" class="block-btn ${p.used ? 'used' : ''}" style="font-size:1.3rem;" data-pid="${p.id}">${p.text}</button>
            `).join('')}
          </div>
          <div class="trace-actions">
            <button type="button" class="pill-btn act-soft" id="resetOrdBtn">🧽 다시 놓기</button>
            ${solved ? '<button type="button" class="pill-btn act-mint" id="nextOrdBtn">다음 문장 ▶</button>' : ''}
          </div>
        </div>
      `;

      document.getElementById('hearOrdBtn').addEventListener('click', () => A.play(s.id));
      document.getElementById('resetOrdBtn').addEventListener('click', () => {
        A.sfx('tap');
        setup();
        render();
      });

      mainView.querySelectorAll('[data-pid]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (solved) return;
          const id = Number(btn.dataset.pid);
          const item = pool.find(x => x.id === id);
          if (!item || item.used) return;
          item.used = true;
          placed.push(item.text);
          A.sfx('couple');

          if (placed.length === s.parts.length) {
            if (placed.join(' ') === s.parts.join(' ')) {
              solved = true;
              A.sfx('fanfare');
              addStars(1, 'adv');
              showToast('🚂 문장 기차가 완벽하게 이어졌어요!');
              A.playSequence([s.id, 'fx_good3'], 200);
              render();
            } else {
              render();
              A.sfx('wrong');
              showToast('기차 칸 순서를 다시 맞춰 볼까요?');
              A.play('fx_retry');
              safeTimeout(() => { setup(); render(); }, 700);
            }
          } else {
            render();
          }
        });
      });

      const nextBtn = document.getElementById('nextOrdBtn');
      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          A.sfx('tap');
          idx = (idx + 1) % D.SENTENCES.length;
          setup();
          render();
          A.play(D.SENTENCES[idx].id);
        });
      }
    }

    render();
  }

  /* ==================== 9. STICKER ALBUM MODAL ==================== */
  function openStickerModal() {
    const tot = totalStars();
    const unlocked = unlockedStickersCount();
    stickerProgress.textContent = `⭐ 모은 별 ${tot}개 · 열린 스티커 ${unlocked} / ${D.STICKERS.length}개 (스티커를 누르면 소리가 나와요!)`;
    stickerGrid.innerHTML = D.STICKERS.map(st => {
      const isOpen = tot >= st.needStars;
      return `
        <button type="button" class="sticker-cell ${isOpen ? '' : 'locked'}" data-saudio="${st.audio}" data-open="${isOpen ? '1' : '0'}">
          <img src="${st.img}" alt="${st.name}" />
          <span class="sticker-name">${isOpen ? st.name : '🔒 ⭐ ' + st.needStars + '개'}</span>
        </button>
      `;
    }).join('');

    stickerGrid.querySelectorAll('.sticker-cell').forEach(cell => {
      cell.addEventListener('click', () => {
        if (cell.dataset.open === '1') {
          A.sfx('pop');
          A.play(cell.dataset.saudio);
        } else {
          A.sfx('tap');
          showToast('별을 더 모으면 이 스티커가 열려요! ⭐');
        }
      });
    });

    stickerModal.classList.remove('hidden');
  }

  /* ==================== GLOBAL BINDINGS ==================== */
  backBtn.addEventListener('click', () => {
    A.sfx('tap');
    navigate('home');
  });

  soundBtn.addEventListener('click', () => {
    const muted = A.toggleMute();
    updateTopbar();
    showToast(muted ? '🔇 소리를 껐어요' : '🔊 소리를 켰어요');
  });

  stickerBtn.addEventListener('click', () => {
    A.sfx('tap');
    openStickerModal();
  });

  closeStickerBtn.addEventListener('click', () => {
    A.sfx('tap');
    stickerModal.classList.add('hidden');
  });

  stickerModal.addEventListener('click', e => {
    if (e.target === stickerModal) stickerModal.classList.add('hidden');
  });

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  updateTopbar();
  navigate('home');
})();
