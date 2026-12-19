/* 한글 놀이터 메인 앱 컨트롤러 (초급반 / 중급반 / 고급반) */
(function () {
  const D = window.HangulData;
  const A = window.HangulAudio;
  const Art = window.HangulArt;

  const STORE_KEY = "hangul_playground_v1";
  const defaultProgress = {
    level: "beginner",
    stars: { beginner: 0, intermediate: 0, advanced: 0 },
    traced: {}
  };

  function loadProgress() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (!raw || typeof raw !== "object") return structuredClone(defaultProgress);
      return {
        level: D.LEVELS[raw.level] ? raw.level : "beginner",
        stars: {
          beginner: Number(raw.stars?.beginner) || 0,
          intermediate: Number(raw.stars?.intermediate) || 0,
          advanced: Number(raw.stars?.advanced) || 0
        },
        traced: raw.traced && typeof raw.traced === "object" ? raw.traced : {}
      };
    } catch {
      return structuredClone(defaultProgress);
    }
  }

  let state = {
    progress: loadProgress(),
    mode: null, // null = home, or 'jamo' | 'combine' | 'words' | 'trace'
    traceBoard: null
  };

  function saveProgress() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state.progress)); } catch {}
  }

  function addStar(amount = 1) {
    const lv = state.progress.level;
    state.progress.stars[lv] = (state.progress.stars[lv] || 0) + amount;
    saveProgress();
    updateStarBadges();
    burstSparkles();
  }

  function updateStarBadges() {
    const s = state.progress.stars;
    const total = (s.beginner || 0) + (s.intermediate || 0) + (s.advanced || 0);
    document.getElementById("totalStars").textContent = String(total);
    document.getElementById("stars-beginner").textContent = "⭐ " + (s.beginner || 0);
    document.getElementById("stars-intermediate").textContent = "⭐ " + (s.intermediate || 0);
    document.getElementById("stars-advanced").textContent = "⭐ " + (s.advanced || 0);
  }

  function burstSparkles() {
    const layer = document.getElementById("sparkleLayer");
    const icons = ["⭐", "✨", "🌟", "💛", "🎉"];
    for (let i = 0; i < 14; i++) {
      const el = document.createElement("span");
      el.className = "sparkle-particle";
      el.textContent = icons[i % icons.length];
      el.style.left = (25 + Math.random() * 50) + "%";
      el.style.top = (42 + Math.random() * 20) + "%";
      el.style.setProperty("--dx", ((Math.random() - 0.5) * 260) + "px");
      el.style.setProperty("--dy", (-90 - Math.random() * 170) + "px");
      layer.appendChild(el);
      setTimeout(() => el.remove(), 1100);
    }
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function setLevel(lvId) {
    if (!D.LEVELS[lvId]) return;
    state.progress.level = lvId;
    saveProgress();
    const shell = document.getElementById("app");
    shell.classList.remove("level-beginner", "level-intermediate", "level-advanced");
    shell.classList.add("level-" + lvId);
    document.querySelectorAll(".level-tab").forEach(btn => {
      const active = btn.dataset.level === lvId;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    renderHomeCards();
  }

  function renderHomeCards() {
    const lv = D.LEVELS[state.progress.level];
    const grid = document.getElementById("homeCards");
    grid.innerHTML = lv.cards.map((c, i) => `
      <button class="play-card" data-mode="${c.mode}" style="--card-accent:${c.color}" type="button">
        <div class="play-card-ico">${c.icon}</div>
        <div class="play-card-body">
          <span class="play-card-step">${lv.badge} ${lv.name} ${i + 1}단계</span>
          <h2 class="play-card-title">${c.title}</h2>
          <p class="play-card-desc">${c.desc}</p>
        </div>
      </button>
    `).join("");
    grid.querySelectorAll(".play-card").forEach(btn => {
      btn.addEventListener("click", () => {
        A.fxPop();
        openMode(btn.dataset.mode);
      });
    });
  }

  function showHome() {
    A.stop();
    if (state.traceBoard) { state.traceBoard.stopDemo(); state.traceBoard = null; }
    state.mode = null;
    document.getElementById("homeView").classList.remove("hidden");
    document.getElementById("activityView").classList.add("hidden");
    document.getElementById("hubLink").classList.remove("hidden");
    document.getElementById("backHomeBtn").classList.add("hidden");
    document.getElementById("headerTitle").textContent = "한글 놀이터";
  }

  function openMode(mode) {
    A.stop();
    if (state.traceBoard) { state.traceBoard.stopDemo(); state.traceBoard = null; }
    state.mode = mode;
    const lv = D.LEVELS[state.progress.level];
    const card = lv.cards.find(c => c.mode === mode);
    document.getElementById("homeView").classList.add("hidden");
    const view = document.getElementById("activityView");
    view.classList.remove("hidden");
    document.getElementById("hubLink").classList.add("hidden");
    document.getElementById("backHomeBtn").classList.remove("hidden");
    document.getElementById("headerTitle").textContent = `${lv.badge} ${card ? card.title : "한글 놀이터"}`;

    if (lv.id === "beginner") {
      if (mode === "jamo") renderJamoMode(view, D.BASIC_CONSONANTS, D.BASIC_VOWELS, "자음 14개", "모음 10개");
      else if (mode === "combine") renderCombineMode(view, false);
      else if (mode === "words") renderWordsMode(view, D.BEGINNER_WORDS);
      else if (mode === "trace") renderTraceMode(view, D.TRACE_LISTS.beginner);
    } else if (lv.id === "intermediate") {
      if (mode === "jamo") renderJamoMode(view, D.DOUBLE_CONSONANTS, D.COMPOUND_VOWELS, "쌍자음 5개", "복합모음 11개");
      else if (mode === "combine") renderCombineMode(view, true);
      else if (mode === "words") renderWordsMode(view, D.INTERMEDIATE_WORDS);
      else if (mode === "trace") renderTraceMode(view, D.TRACE_LISTS.intermediate);
    } else {
      if (mode === "jamo") renderWordsMode(view, D.ADVANCED_WORDS, true);
      else if (mode === "combine") renderSentenceBlankMode(view);
      else if (mode === "words") renderSentenceOrderMode(view);
      else if (mode === "trace") renderTraceMode(view, D.TRACE_LISTS.advanced);
    }
  }

  /* =========================================================
     활동 1: 자음·모음 / 쌍자음·복합모음
     ========================================================= */
  function renderJamoMode(container, consonants, vowels, cLabel, vLabel) {
    let tab = "c";
    let selected = consonants[0];

    function paint() {
      const list = tab === "c" ? consonants : vowels;
      if (!list.includes(selected)) selected = list[0];
      container.innerHTML = `
        <div class="sub-tabs">
          <button class="sub-tab ${tab === "c" ? "active" : ""}" data-t="c" type="button">${cLabel}</button>
          <button class="sub-tab ${tab === "v" ? "active" : ""}" data-t="v" type="button">${vLabel}</button>
        </div>
        <div class="panel-card jamo-layout">
          <div class="jamo-spotlight">
            <div class="jamo-big-char">${selected.ch}</div>
            <div class="jamo-meta">${selected.name} · 소리 "${selected.sound}"</div>
            <button class="big-btn" id="jamoSpeakBtn" type="button">🔊 소리 듣기</button>
            <div class="jamo-example-row" id="jamoExBtn" role="button" tabindex="0">
              <div class="jamo-example-art">${Art.get(selected.example)}</div>
              <div>
                <div style="font-size:13px;color:var(--muted)">대표 낱말</div>
                <div class="jamo-example-word">${selected.example}</div>
              </div>
            </div>
          </div>
          <div class="jamo-grid">
            ${list.map((it, idx) => `
              <button class="jamo-tile ${tab === "v" ? "vowel" : ""} ${it === selected ? "selected" : ""}" data-idx="${idx}" type="button">${it.ch}</button>
            `).join("")}
          </div>
        </div>
      `;

      container.querySelectorAll(".sub-tab").forEach(b => b.addEventListener("click", () => {
        A.fxClick();
        tab = b.dataset.t;
        paint();
      }));

      container.querySelector("#jamoSpeakBtn").addEventListener("click", () => {
        A.playKey(selected.audio, selected.name);
      });
      container.querySelector("#jamoExBtn").addEventListener("click", () => {
        A.playKey("w_" + selected.example, selected.example);
      });

      container.querySelectorAll(".jamo-tile").forEach(btn => {
        btn.addEventListener("click", () => {
          selected = list[Number(btn.dataset.idx)];
          paint();
          A.playKey(selected.audio, selected.name);
        });
      });
    }
    paint();
  }

  /* =========================================================
     활동 2: 글자 합치기 (초급 2칸 / 중급 받침 3칸 + 퀴즈 모드)
     ========================================================= */
  function renderCombineMode(container, withBatchim) {
    let sub = "free"; // 'free' | 'quiz'
    const choList = withBatchim ? D.INTERMEDIATE_CHO : D.BASIC_CONSONANTS.map(x => x.ch);
    const jungList = withBatchim ? D.INTERMEDIATE_JUNG : D.BASIC_VOWELS.map(x => x.ch);
    const jongList = withBatchim ? D.INTERMEDIATE_JONG : [];

    let cho = withBatchim ? "ㄱ" : "ㄱ";
    let jung = withBatchim ? "ㅗ" : "ㅏ";
    let jong = withBatchim ? "ㅁ" : "";

    const quizPool = withBatchim ? D.INTERMEDIATE_BATCHIM_QUIZ : D.BEGINNER_COMBINE_QUIZ;
    let target = quizPool[0];
    let qCho = "", qJung = "", qJong = "";
    let feedback = "";

    function pickNewQuiz() {
      target = quizPool[Math.floor(Math.random() * quizPool.length)];
      qCho = ""; qJung = ""; qJong = "";
      feedback = "소리를 듣고 알맞은 조각을 골라 보세요!";
      paint();
      setTimeout(() => A.playKey(target.audio, target.ch), 200);
    }

    function paint() {
      const syl = sub === "free"
        ? D.composeHangul(cho, jung, withBatchim ? jong : "")
        : (qCho && qJung && (!withBatchim || qJong) ? D.composeHangul(qCho, qJung, withBatchim ? qJong : "") : "?");

      const curCho = sub === "free" ? cho : qCho;
      const curJung = sub === "free" ? jung : qJung;
      const curJong = sub === "free" ? jong : qJong;

      container.innerHTML = `
        <div class="sub-tabs">
          <button class="sub-tab ${sub === "free" ? "active" : ""}" data-s="free" type="button">🧩 자유롭게 합치기</button>
          <button class="sub-tab ${sub === "quiz" ? "active" : ""}" data-s="quiz" type="button">🎧 소리 듣고 만들기</button>
        </div>
        <div class="panel-card combine-stage">
          ${sub === "quiz" ? `
            <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center;">
              <button class="big-btn secondary" id="quizListenBtn" type="button">🔊 문제 소리 듣기</button>
              <button class="big-btn ghost" id="quizNextBtn" type="button">다음 문제 ➡️</button>
            </div>
            <div class="feedback-toast">${feedback}</div>
          ` : ""}

          <div class="combine-formula">
            <div class="slot-box cho">${curCho || "초"}</div>
            <span class="combine-op">+</span>
            <div class="slot-box jung">${curJung || "모"}</div>
            ${withBatchim ? `<span class="combine-op">+</span><div class="slot-box jong">${curJong || "받"}</div>` : ""}
            <span class="combine-op">=</span>
            <button class="result-bubble pop" id="resultSyllableBtn" type="button">${syl}</button>
          </div>

          ${sub === "free" && withBatchim && Art.has(syl) ? `
            <div style="display:flex;align-items:center;gap:10px;background:#FFF9EE;padding:8px 16px;border-radius:16px;border:2px solid #F1DFC8;">
              <div style="width:48px;height:48px;">${Art.get(syl)}</div>
              <span style="font-family:'Jua',sans-serif;font-size:20px;">"${syl}" 낱말이 되었어요!</span>
            </div>
          ` : ""}

          <div class="picker-columns">
            <div class="picker-box">
              <p class="picker-title">1. 자음 고르기</p>
              <div class="picker-tiles">
                ${choList.map(c => `<button class="mini-tile ${curCho === c ? "active-cho" : ""}" data-kind="cho" data-val="${c}" type="button">${c}</button>`).join("")}
              </div>
            </div>
            <div class="picker-box">
              <p class="picker-title">2. 모음 고르기</p>
              <div class="picker-tiles">
                ${jungList.map(v => `<button class="mini-tile ${curJung === v ? "active-jung" : ""}" data-kind="jung" data-val="${v}" type="button">${v}</button>`).join("")}
              </div>
            </div>
            ${withBatchim ? `
              <div class="picker-box">
                <p class="picker-title">3. 받침 고르기</p>
                <div class="picker-tiles">
                  ${jongList.map(j => `<button class="mini-tile ${curJong === j ? "active-jong" : ""}" data-kind="jong" data-val="${j}" type="button">${j}</button>`).join("")}
                </div>
              </div>
            ` : ""}
          </div>
        </div>
      `;

      container.querySelectorAll(".sub-tab").forEach(b => b.addEventListener("click", () => {
        A.fxClick();
        sub = b.dataset.s;
        if (sub === "quiz") pickNewQuiz();
        else paint();
      }));

      const resBtn = container.querySelector("#resultSyllableBtn");
      resBtn.addEventListener("click", () => {
        if (syl && syl !== "?") A.playSyllable(syl);
      });

      if (sub === "quiz") {
        container.querySelector("#quizListenBtn").addEventListener("click", () => A.playKey(target.audio, target.ch));
        container.querySelector("#quizNextBtn").addEventListener("click", () => { A.fxClick(); pickNewQuiz(); });
      }

      container.querySelectorAll(".mini-tile").forEach(btn => {
        btn.addEventListener("click", () => {
          const kind = btn.dataset.kind;
          const val = btn.dataset.val;
          A.fxPop();
          if (sub === "free") {
            if (kind === "cho") cho = val;
            else if (kind === "jung") jung = val;
            else jong = val;
            const built = D.composeHangul(cho, jung, withBatchim ? jong : "");
            paint();
            A.playSyllable(built);
          } else {
            if (kind === "cho") qCho = val;
            else if (kind === "jung") qJung = val;
            else qJong = val;
            const ready = qCho && qJung && (!withBatchim || qJong);
            if (ready) {
              const built = D.composeHangul(qCho, qJung, withBatchim ? qJong : "");
              if (built === target.ch) {
                feedback = `🎉 정답! "${target.ch}" 글자를 완성했어요!`;
                addStar(1);
                paint();
                A.playPraise();
                setTimeout(() => { if (state.mode === "combine" && sub === "quiz") pickNewQuiz(); }, 1800);
              } else {
                feedback = `"${built}"가 되었어요. 다시 골라 볼까요?`;
                paint();
                A.playRetry();
              }
            } else {
              paint();
            }
          }
        });
      });
    }

    paint();
  }

  /* =========================================================
     활동 3: 낱말 놀이 (카드 보기 / 듣고 맞추기 / 글자 순서 맞추기)
     ========================================================= */
  function renderWordsMode(container, wordList, compactMode = false) {
    let sub = "cards"; // 'cards' | 'quiz' | 'spell'
    let quizTarget = null;
    let quizOptions = [];
    let quizMsg = "";
    let spellTarget = null;
    let spellBank = [];
    let spellPicked = [];
    let spellMsg = "";

    function setupQuiz() {
      const pool = shuffle(wordList);
      quizTarget = pool[0];
      quizOptions = shuffle(pool.slice(0, 4));
      quizMsg = "엄마 목소리를 듣고 맞는 그림을 골라 보세요!";
      paint();
      setTimeout(() => A.playKey(quizTarget.audio, quizTarget.word), 180);
    }

    function setupSpell() {
      const candidates = wordList.filter(w => w.chars.length >= 2);
      spellTarget = candidates[Math.floor(Math.random() * candidates.length)] || wordList[0];
      const extras = shuffle(["가","나","다","마","바","사","오","리","구","별","곰"]).filter(c => !spellTarget.chars.includes(c));
      spellBank = shuffle([...spellTarget.chars, extras[0]]).map((ch, idx) => ({ id: idx, ch, used: false }));
      spellPicked = [];
      spellMsg = "글자 블록을 순서대로 눌러 낱말을 완성해요!";
      paint();
      setTimeout(() => A.playKey(spellTarget.audio, spellTarget.word), 180);
    }

    function paint() {
      container.innerHTML = `
        <div class="sub-tabs">
          <button class="sub-tab ${sub === "cards" ? "active" : ""}" data-s="cards" type="button">🃏 낱말 카드 (${wordList.length})</button>
          <button class="sub-tab ${sub === "quiz" ? "active" : ""}" data-s="quiz" type="button">🎧 듣고 맞추기</button>
          ${!compactMode ? `<button class="sub-tab ${sub === "spell" ? "active" : ""}" data-s="spell" type="button">🔤 글자 맞추기</button>` : ""}
        </div>
        <div class="panel-card" id="wordsBody"></div>
      `;

      container.querySelectorAll(".sub-tab").forEach(b => b.addEventListener("click", () => {
        A.fxClick();
        sub = b.dataset.s;
        if (sub === "quiz") setupQuiz();
        else if (sub === "spell") setupSpell();
        else paint();
      }));

      const body = container.querySelector("#wordsBody");

      if (sub === "cards") {
        body.innerHTML = `
          <div class="word-grid">
            ${wordList.map((w, i) => `
              <button class="word-card" data-idx="${i}" type="button">
                <div class="word-card-art">${Art.get(w.word)}</div>
                <div class="word-card-text">${w.word}</div>
                <span class="word-card-tip">${w.tip}</span>
              </button>
            `).join("")}
          </div>
        `;
        body.querySelectorAll(".word-card").forEach(card => {
          card.addEventListener("click", () => {
            const w = wordList[Number(card.dataset.idx)];
            body.querySelectorAll(".word-card").forEach(el => el.classList.remove("playing"));
            card.classList.add("playing");
            A.playKey(w.audio, w.word);
          });
        });
      } else if (sub === "quiz") {
        body.innerHTML = `
          <div class="quiz-box">
            <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
              <button class="big-btn secondary" id="wQuizPlay" type="button">🔊 다시 듣기</button>
              <button class="big-btn ghost" id="wQuizNext" type="button">다른 문제 ➡️</button>
            </div>
            <div class="feedback-toast">${quizMsg}</div>
            <div class="quiz-choices">
              ${quizOptions.map((opt, idx) => `
                <button class="choice-card" data-idx="${idx}" type="button">
                  <div class="word-card-art">${Art.get(opt.word)}</div>
                  <div class="word-card-text">${opt.word}</div>
                </button>
              `).join("")}
            </div>
          </div>
        `;
        body.querySelector("#wQuizPlay").addEventListener("click", () => A.playKey(quizTarget.audio, quizTarget.word));
        body.querySelector("#wQuizNext").addEventListener("click", () => { A.fxClick(); setupQuiz(); });
        body.querySelectorAll(".choice-card").forEach(btn => {
          btn.addEventListener("click", () => {
            const picked = quizOptions[Number(btn.dataset.idx)];
            if (picked.word === quizTarget.word) {
              btn.classList.add("correct");
              quizMsg = `🎉 맞았어요! "${quizTarget.word}"예요!`;
              body.querySelector(".feedback-toast").textContent = quizMsg;
              addStar(1);
              A.playPraise();
              setTimeout(() => { if (sub === "quiz") setupQuiz(); }, 1650);
            } else {
              btn.classList.add("wrong");
              quizMsg = "아쉬워요! 소리를 다시 듣고 골라 볼까요?";
              body.querySelector(".feedback-toast").textContent = quizMsg;
              A.playRetry();
              setTimeout(() => btn.classList.remove("wrong"), 500);
            }
          });
        });
      } else {
        body.innerHTML = `
          <div class="quiz-box">
            <div class="spell-art">${Art.get(spellTarget.word)}</div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
              <button class="big-btn secondary" id="spListen" type="button">🔊 낱말 듣기</button>
              <button class="big-btn ghost" id="spReset" type="button">🔄 다시 고르기</button>
              <button class="big-btn ghost" id="spNext" type="button">다음 낱말 ➡️</button>
            </div>
            <div class="feedback-toast">${spellMsg}</div>
            <div class="spell-slots">
              ${spellTarget.chars.map((_, i) => `<div class="spell-slot ${spellPicked[i] ? "filled" : ""}">${spellPicked[i] ? spellPicked[i].ch : "?"}</div>`).join("")}
            </div>
            <div class="spell-bank">
              ${spellBank.map(item => `<button class="spell-chip ${item.used ? "used" : ""}" data-id="${item.id}" type="button">${item.ch}</button>`).join("")}
            </div>
          </div>
        `;
        body.querySelector("#spListen").addEventListener("click", () => A.playKey(spellTarget.audio, spellTarget.word));
        body.querySelector("#spReset").addEventListener("click", () => {
          A.fxClick();
          spellPicked = [];
          spellBank.forEach(x => x.used = false);
          paint();
        });
        body.querySelector("#spNext").addEventListener("click", () => { A.fxClick(); setupSpell(); });
        body.querySelectorAll(".spell-chip").forEach(btn => {
          btn.addEventListener("click", () => {
            const item = spellBank.find(x => x.id === Number(btn.dataset.id));
            if (!item || item.used) return;
            const nextIdx = spellPicked.length;
            if (item.ch === spellTarget.chars[nextIdx]) {
              item.used = true;
              spellPicked.push(item);
              A.fxPop();
              if (spellPicked.length === spellTarget.chars.length) {
                spellMsg = `🎉 "${spellTarget.word}" 완성! 참 잘했어요!`;
                addStar(1);
                paint();
                A.playPraise();
                setTimeout(() => { if (sub === "spell") setupSpell(); }, 1800);
              } else {
                paint();
              }
            } else {
              spellMsg = "순서가 살짝 달라요! 다음 글자를 찾아 볼까요?";
              paint();
              A.playRetry();
            }
          });
        });
      }
    }

    paint();
  }

  /* =========================================================
     고급 활동 2: 빈칸 문장 읽기
     ========================================================= */
  function renderSentenceBlankMode(container) {
    let idx = 0;
    let solved = false;
    let choices = shuffle(D.ADVANCED_SENTENCES[0].choices);
    let msg = "문장을 듣고 빈칸에 들어갈 알맞은 낱말을 골라 보세요!";

    function load(i) {
      idx = (i + D.ADVANCED_SENTENCES.length) % D.ADVANCED_SENTENCES.length;
      solved = false;
      choices = shuffle(D.ADVANCED_SENTENCES[idx].choices);
      msg = "문장을 듣고 빈칸에 들어갈 알맞은 낱말을 골라 보세요!";
      paint();
      const s = D.ADVANCED_SENTENCES[idx];
      setTimeout(() => A.playKey(s.id, s.full), 200);
    }

    function paint() {
      const s = D.ADVANCED_SENTENCES[idx];
      container.innerHTML = `
        <div class="panel-card quiz-box">
          <div style="font-family:'Jua',sans-serif;color:var(--muted);font-size:16px;">문장 ${idx + 1} / ${D.ADVANCED_SENTENCES.length}</div>
          <div class="sentence-banner">
            ${s.before}<span class="blank-pill ${solved ? "solved" : ""}">${solved ? s.blank : "?"}</span>${s.after}
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
            <button class="big-btn secondary" id="sbPlay" type="button">🔊 문장 듣기</button>
            <button class="big-btn ghost" id="sbNext" type="button">다음 문장 ➡️</button>
          </div>
          <div class="feedback-toast">${msg}</div>
          <div class="quiz-choices" style="grid-template-columns:repeat(auto-fit,minmax(130px,180px));">
            ${choices.map(w => `
              <button class="choice-card ${solved && w === s.blank ? "correct" : ""}" data-w="${w}" type="button">
                <div class="word-card-art">${Art.get(w)}</div>
                <div class="word-card-text">${w}</div>
              </button>
            `).join("")}
          </div>
        </div>
      `;

      container.querySelector("#sbPlay").addEventListener("click", () => A.playKey(s.id, s.full));
      container.querySelector("#sbNext").addEventListener("click", () => { A.fxClick(); load(idx + 1); });
      container.querySelectorAll(".choice-card").forEach(btn => {
        btn.addEventListener("click", () => {
          if (solved) return;
          const w = btn.dataset.w;
          if (w === s.blank) {
            solved = true;
            msg = `🎉 정답! "${s.full}"`;
            addStar(1);
            paint();
            A.playPraise();
          } else {
            btn.classList.add("wrong");
            msg = "문장을 다시 듣고 골라 볼까요?";
            container.querySelector(".feedback-toast").textContent = msg;
            A.playRetry();
            setTimeout(() => btn.classList.remove("wrong"), 500);
          }
        });
      });
    }

    paint();
    setTimeout(() => A.playKey(D.ADVANCED_SENTENCES[0].id, D.ADVANCED_SENTENCES[0].full), 200);
  }

  /* =========================================================
     고급 활동 3: 문장 순서 맞추기
     ========================================================= */
  function renderSentenceOrderMode(container) {
    let idx = 0;
    let bank = [];
    let picked = [];
    let msg = "";

    function load(i) {
      idx = (i + D.ADVANCED_SENTENCES.length) % D.ADVANCED_SENTENCES.length;
      const s = D.ADVANCED_SENTENCES[idx];
      bank = shuffle(s.chunks.map((text, k) => ({ id: k, text, used: false })));
      picked = [];
      msg = "문장을 듣고 조각을 순서대로 눌러 완성해 보세요!";
      paint();
      setTimeout(() => A.playKey(s.id, s.full), 200);
    }

    function paint() {
      const s = D.ADVANCED_SENTENCES[idx];
      container.innerHTML = `
        <div class="panel-card quiz-box">
          <div style="font-family:'Jua',sans-serif;color:var(--muted);font-size:16px;">문장 조립 ${idx + 1} / ${D.ADVANCED_SENTENCES.length}</div>
          <div class="spell-art">${Art.get(s.blank)}</div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
            <button class="big-btn secondary" id="soPlay" type="button">🔊 문장 듣기</button>
            <button class="big-btn ghost" id="soReset" type="button">🔄 다시 놓기</button>
            <button class="big-btn ghost" id="soNext" type="button">다음 문장 ➡️</button>
          </div>
          <div class="feedback-toast">${msg}</div>
          <div class="spell-slots">
            ${s.chunks.map((_, i) => `<div class="spell-slot ${picked[i] ? "filled" : ""}" style="font-size:24px;">${picked[i] ? picked[i].text : "?"}</div>`).join("")}
          </div>
          <div class="spell-bank">
            ${bank.map(item => `<button class="spell-chip ${item.used ? "used" : ""}" data-id="${item.id}" style="font-size:23px;" type="button">${item.text}</button>`).join("")}
          </div>
        </div>
      `;

      container.querySelector("#soPlay").addEventListener("click", () => A.playKey(s.id, s.full));
      container.querySelector("#soReset").addEventListener("click", () => {
        A.fxClick();
        picked = [];
        bank.forEach(x => x.used = false);
        paint();
      });
      container.querySelector("#soNext").addEventListener("click", () => { A.fxClick(); load(idx + 1); });

      container.querySelectorAll(".spell-chip").forEach(btn => {
        btn.addEventListener("click", () => {
          const item = bank.find(x => x.id === Number(btn.dataset.id));
          if (!item || item.used) return;
          const nextIdx = picked.length;
          if (item.text === s.chunks[nextIdx]) {
            item.used = true;
            picked.push(item);
            A.fxPop();
            if (picked.length === s.chunks.length) {
              msg = `🎉 완성! "${s.full}"`;
              addStar(1);
              paint();
              A.playPraise();
            } else {
              paint();
            }
          } else {
            msg = "조금 달라요! 다음 말을 잘 들어 볼까요?";
            paint();
            A.playRetry();
          }
        });
      });
    }

    load(0);
  }

  /* =========================================================
     활동 4: 따라 쓰기 (초급 / 중급 / 고급 공용)
     ========================================================= */
  function renderTraceMode(container, list) {
    let idx = 0;

    container.innerHTML = `
      <div class="panel-card trace-layout">
        <div class="trace-board-wrap">
          <div class="trace-header">
            <span class="trace-title-badge" id="traceLabel"></span>
            <button class="pill-btn" id="traceSpeakBtn" type="button">🔊 소리 듣기</button>
          </div>
          <div class="trace-canvas-box">
            <canvas id="traceCanvas"></canvas>
          </div>
          <div class="feedback-toast" id="traceMsg">점선과 번호를 따라 손가락으로 그려 보세요!</div>
          <div class="trace-controls">
            <button class="big-btn ghost" id="traceClearBtn" type="button">🧹 지우기</button>
            <button class="big-btn secondary" id="traceDemoBtn" type="button">👀 다시 보기</button>
            <button class="big-btn" id="traceNextBtn" type="button">다음 글자 ➡️</button>
          </div>
        </div>
        <div>
          <p class="picker-title" style="text-align:left;margin-bottom:8px;">쓰고 싶은 글자 고르기</p>
          <div class="trace-picker" id="tracePicker"></div>
        </div>
      </div>
    `;

    const canvas = container.querySelector("#traceCanvas");
    const board = new window.TraceBoard(canvas, {
      onComplete() {
        const cur = list[idx];
        state.progress.traced[cur.text] = true;
        saveProgress();
        container.querySelector("#traceMsg").textContent = `⭐ "${cur.text}" 정말 예쁘게 썼어요!`;
        addStar(1);
        A.playPraise();
        paintPicker();
      }
    });
    state.traceBoard = board;

    function paintPicker() {
      const wrap = container.querySelector("#tracePicker");
      wrap.innerHTML = list.map((it, i) => `
        <button class="trace-item-btn ${i === idx ? "active" : ""} ${state.progress.traced[it.text] ? "done" : ""}" data-i="${i}" type="button">${it.text}</button>
      `).join("");
      wrap.querySelectorAll(".trace-item-btn").forEach(b => {
        b.addEventListener("click", () => {
          A.fxClick();
          select(Number(b.dataset.i));
        });
      });
    }

    function select(i) {
      idx = (i + list.length) % list.length;
      const cur = list[idx];
      container.querySelector("#traceLabel").textContent = `✏️ ${cur.text} (${cur.label})`;
      container.querySelector("#traceMsg").textContent = "점선과 번호를 따라 손가락으로 그려 보세요!";
      board.setTarget(cur.text);
      paintPicker();
      A.playKey(cur.audio, cur.text);
    }

    container.querySelector("#traceSpeakBtn").addEventListener("click", () => {
      const cur = list[idx];
      A.playKey(cur.audio, cur.text);
    });
    container.querySelector("#traceClearBtn").addEventListener("click", () => {
      A.fxClick();
      board.clear();
      container.querySelector("#traceMsg").textContent = "깨끗하게 지웠어요! 다시 써 볼까요?";
    });
    container.querySelector("#traceDemoBtn").addEventListener("click", () => {
      A.fxClick();
      board.playDemo();
    });
    container.querySelector("#traceNextBtn").addEventListener("click", () => {
      A.fxPop();
      select(idx + 1);
    });

    const onResize = () => { if (state.traceBoard === board) board.resize(); };
    window.addEventListener("resize", onResize, { passive: true });
    select(0);
    setTimeout(() => board.resize(), 60);
  }

  /* 초기화 */
  function init() {
    updateStarBadges();
    setLevel(state.progress.level);

    document.querySelectorAll(".level-tab").forEach(btn => {
      btn.addEventListener("click", () => {
        A.fxPop();
        setLevel(btn.dataset.level);
      });
    });

    document.getElementById("backHomeBtn").addEventListener("click", () => {
      A.fxClick();
      showHome();
    });

    const muteBtn = document.getElementById("muteBtn");
    muteBtn.addEventListener("click", () => {
      const m = A.toggleMute();
      muteBtn.textContent = m ? "🔇" : "🔊";
    });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  window.addEventListener("DOMContentLoaded", init);
})();
