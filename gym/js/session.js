// 모든 게임이 같이 쓰는 진행 흐름:
// 시작 가이드(1P 실루엣) → 레디! → 혼자/둘이 고르기 → (둘이면 2P 가이드 → 레디!) → 3-2-1 → 라운드들 → 라운드 결과 → 최종 결과
// 게임 모듈은 { id, title, rounds:[...], startRound(ctx), update(dt, ctx), draw(g, ctx) } 만 만들면 돼요.
// 선택 항목: variants2:[{id,label,emoji}] (둘이 할 때 방식 고르기), stat(n) (결과 줄 문구), unit, praise(total),
//   timeInfo(ctx) → {left,total,label} (HUD 시간 막대), endRound(ctx) → true면 라운드 끝, free:true (점수/라운드 없음),
//   finalExtra(gs, totals, mode) → 최종 화면에 붙일 HTML (게임별 기록), rounds[i].name (라운드 이름)

import { guideLayout, unitFor, drawGuide, drawArrow, checkAlign, HINTS } from "./guide.js";
import { setLayer, clearLayer, bindButton, updateHandButtons, setPrompt, setHud } from "./ui.js";
import { sfx, say } from "./audio.js";
import { PLAYER_STYLE, SOLO_STYLE } from "./pose.js";

const STORE_KEY = "home-gym-v1";
function loadStore() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; }
}
function saveStore(s) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
}

const COLORS = { ok: "#3ddc84", none: "#ff6b6b", adjust: "#ffc23d" };

export class Session {
  constructor({ players, debug, params, onExit }) {
    this.players = players;
    this.debug = debug;
    this.params = params;
    this.onExit = onExit;
    this.stage = "idle";
    this.forceAlign = false;
    this.t = 0;
  }

  get mode() { return this.players.mode; }

  begin(game) {
    this.game = game;
    this.toGuide1();
  }

  // ---------- 단계 전환 ----------
  _go(stage) {
    if (stage !== "play" && this.stage === "play" && this.game && this.game.leavePlay) this.game.leavePlay();
    this.stage = stage;
    this.stageT = 0;
    this.alignT = 0;
  }

  toGuide1() {
    this.players.setMode(1, 2); // 아직 모드 전: 한 명이든 두 명이든 다 따라가요
    this._go("guide1");
    setHud(null);
    const el = setLayer(`
      <div class="guide-title">사람 모양 안에 서 볼까요? <small>머리부터 발까지 다 보이게!</small></div>
      <div class="parent-btns">
        <button class="pbtn" id="skip">그냥 시작 ▶</button>
        <button class="pbtn" id="exit">🏠 나가기</button>
      </div>`);
    bindButton(el.querySelector("#skip"), () => this.toReady());
    bindButton(el.querySelector("#exit"), () => this.exit());
    say(HINTS.none.speak, { force: true });
  }

  toReady() {
    this.readyTwo = this.stage === "guide1" && this.preTwo;
    this._go("ready");
    setPrompt(null);
    sfx.ready();
    say("레디! 혼자 할래요? 둘이 할래요? 손을 올려서 골라요!", { force: true });
    const { W, H } = this._size();
    const g = guideLayout(1, W, H)[0];
    const bw = Math.min(W * 0.3, Math.max(150, g.h * 0.34));
    const bh = Math.max(110, g.h * 0.27);
    // 두 명일 땐 버튼을 가운데 쪽(두 사람 사이 위)에, 한 명일 땐 어깨 위 양옆에
    const off = this.readyTwo ? bw * 0.62 : g.h * 0.36;
    const top = Math.max(8, g.top + g.h * 0.2 - bh / 2);
    const clampX = (x) => Math.min(W - bw - 6, Math.max(6, x));
    const el = setLayer(`
      <div class="ready-badge">레디!</div>
      <button class="hbtn mode" id="m1" style="left:${clampX(W / 2 - off - bw / 2)}px;top:${top}px;width:${bw}px;height:${bh}px">
        <span class="e">🙋</span><span>혼자 하기</span></button>
      <button class="hbtn mode two" id="m2" style="left:${clampX(W / 2 + off - bw / 2)}px;top:${top}px;width:${bw}px;height:${bh}px">
        <span class="e">👫</span><span>둘이 하기</span></button>
      <div class="hold-tip">✋ 손을 버튼에 올리고 기다려요</div>
      <div class="parent-btns"><button class="pbtn" id="exit">🏠 나가기</button></div>`);
    bindButton(el.querySelector("#m1"), () => { sfx.select(); this.players.setMode(1); this.variant = null; this.startGame(); });
    bindButton(el.querySelector("#m2"), () => { sfx.select(); this.toGuide2(); });
    bindButton(el.querySelector("#exit"), () => this.exit());
  }

  toGuide2() {
    this.players.setMode(2);
    this._go("guide2");
    const { W, H } = this._size();
    const gs = guideLayout(2, W, H);
    const lab = (g, i) => `<div class="p-label" style="left:${g.cx}px;top:${Math.max(4, g.top - 44)}px;--c:${PLAYER_STYLE[i].color}">${PLAYER_STYLE[i].emoji} ${PLAYER_STYLE[i].name}</div>`;
    const el = setLayer(`
      ${gs.map(lab).join("")}
      <div class="guide-title two">둘이 나란히! <small>둘이 할 땐 조금 더 뒤로 (약 2.5m)</small></div>
      <div class="parent-btns">
        <button class="pbtn" id="solo">🙋 혼자 하기로</button>
        <button class="pbtn" id="skip">그냥 시작 ▶</button>
      </div>`);
    bindButton(el.querySelector("#solo"), () => { this.players.setMode(1); this.variant = null; this.startGame(); });
    bindButton(el.querySelector("#skip"), () => this.toReady2());
    say("둘이 나란히 사람 모양 안에 서 볼까요? 조금 더 뒤로 가요.", { force: true });
  }

  toReady2() {
    this._go("ready2");
    setPrompt(null);
    sfx.ready();
    say("레디!", { force: true });
    setLayer(`<div class="ready-badge">레디!</div>`);
  }

  // 둘이 할 때 방식 고르기 (예: 나처럼 해봐라 → 같이 따라하기 / 대장 따라하기)
  toVariant() {
    const vs = this.game.variants2;
    if (!vs || !vs.length) { this.variant = null; this.startGame(); return; }
    this._go("variant");
    const { W, H } = this._size();
    const g = guideLayout(1, W, H)[0];
    const bw = Math.min(W * 0.3, Math.max(150, g.h * 0.34));
    const bh = Math.max(110, g.h * 0.27);
    const top = Math.max(8, g.top + g.h * 0.2 - bh / 2);
    const xs = [W / 2 - bw * 1.1, W / 2 + bw * 0.1];
    const el = setLayer(`
      <div class="guide-title">어떻게 할까요?</div>
      ${vs.map((v, i) => `<button class="hbtn mode ${i ? "two" : ""}" data-v="${v.id}" style="left:${xs[i]}px;top:${top}px;width:${bw}px;height:${bh}px">
        <span class="e">${v.emoji}</span><span>${v.label}</span></button>`).join("")}
      <div class="hold-tip">✋ 손을 버튼에 올리고 기다려요</div>`);
    el.querySelectorAll("[data-v]").forEach((b) => bindButton(b, () => { sfx.select(); this.variant = b.dataset.v; this.startGame(); }));
    say(vs.map((v) => v.label).join("? ") + "?", { force: true });
  }

  startGame() {
    if (this.mode === 1) this.variant = null;
    if (this.game.init) this.game.init(this._ctx());
    this.round = 0;
    this.scores = this.game.rounds.map(() => [0, 0]);
    this.pops = this.game.rounds.map(() => [0, 0]);
    this.toCountdown();
  }

  toCountdown() {
    this._go("countdown");
    setPrompt(null);
    this.cdShown = -1;
    const rn = this.game.rounds[this.round].name;
    setLayer(`<div class="round-tag">${this.game.free ? this.game.title : `라운드 ${this.round + 1}${rn ? " · " + rn : ""}`}</div><div class="count" id="cd"></div>`);
    setHud(null);
  }

  toPlay() {
    this._go("play");
    clearLayer();
    const cfg = this.game.rounds[this.round];
    this.roundSec = Number(this.params.get("rsec")) || cfg.sec || this.game.roundSec || 40;
    this.timeLeft = this.roundSec;
    this.absentT = 0;
    this.paused = false;
    if (this.game.free) this.roundSec = this.timeLeft = Infinity;
    this.game.startRound(this._ctx());
    if (!this.game.free) this._buildHud();
  }

  toRoundResult() {
    this._go("roundResult");
    setPrompt(null);
    setHud(null);
    sfx.fanfare();
    const last = this.round >= this.game.rounds.length - 1;
    const r = this.round;
    const sc = this.scores[r];
    let body;
    if (this.mode === 1) {
      body = `<div class="big-score" style="--c:${SOLO_STYLE.color}">⭐ ${sc[0]}<small>점</small></div>
        <div class="sub-line">${this._stat(this.pops[r][0], r)}</div>`;
    } else {
      body = `<div class="duo">${[0, 1].map((i) => `
        <div class="duo-card" style="--c:${PLAYER_STYLE[i].color}">
          <div class="who">${PLAYER_STYLE[i].emoji} ${PLAYER_STYLE[i].name}</div>
          <div class="pts">${sc[i]}<small>점</small></div>
          <div class="n">${this._stat(this.pops[r][i], r)}</div>
        </div>`).join("")}</div>`;
    }
    const praise = ["잘했어요! 👏", "멋져요! 🌟", "최고예요! 🎉"][Math.min(2, r)];
    const rn = this.game.rounds[r].name ? ` · ${this.game.rounds[r].name}` : "";
    const el = setLayer(`
      <div class="panel result">
        <div class="ptitle">라운드 ${r + 1}${rn} 끝! ${praise}</div>
        ${body}
        <button class="hbtn next" id="next">${last ? "결과 보기 🏆" : "다음 라운드 ▶"}</button>
        <div class="auto" id="auto"></div>
      </div>`);
    bindButton(el.querySelector("#next"), () => this._afterRound());
    say(`라운드 ${r + 1} 끝! ${this.mode === 1 ? sc[0] + "점!" : ""}`, { force: true });
    this.autoT = 9;
  }

  _afterRound() {
    if (this.stage !== "roundResult") return;
    if (this.round >= this.game.rounds.length - 1) this.toFinal();
    else { this.round++; this.toCountdown(); }
  }

  toFinal() {
    this._go("final");
    sfx.fanfare();
    const n = this.game.rounds.length;
    const tot = [0, 1].map((i) => this.scores.reduce((a, s) => a + s[i], 0));
    const store = loadStore();
    const gs = (store[this.game.id] = store[this.game.id] || {});
    const key = this.mode === 1 ? "best1" : "best2";
    const prev = gs[key] || 0;
    const top = this.mode === 1 ? tot[0] : Math.max(tot[0], tot[1]);
    const newRecord = top > prev;
    if (newRecord) gs[key] = top;
    gs.plays = (gs.plays || 0) + 1;
    saveStore(store);
    const best = Math.max(prev, top);

    let table, headline;
    if (this.mode === 1) {
      table = `<table class="tbl"><tr><th></th><th>${SOLO_STYLE.emoji} 점수</th></tr>
        ${this.scores.map((s, i) => `<tr><td>${this._rname(i)}</td><td>${s[0]}</td></tr>`).join("")}
        <tr class="sum"><td>합계</td><td>${tot[0]}</td></tr></table>`;
      headline = this.game.praise ? this.game.praise(tot[0]) : tot[0] >= 600 ? "와! 풍선 대장! 🏆" : tot[0] >= 300 ? "정말 잘했어요! 🌟" : "잘했어요! 다음엔 더 많이! 💪";
    } else {
      const win = tot[0] === tot[1] ? -1 : tot[0] > tot[1] ? 0 : 1;
      const crown = (i) => (win === i || win === -1 ? " 👑" : "");
      table = `<table class="tbl duo-t"><tr><th></th>${[0, 1].map((i) => `<th style="color:${PLAYER_STYLE[i].color}">${PLAYER_STYLE[i].emoji} ${PLAYER_STYLE[i].name}${crown(i)}</th>`).join("")}</tr>
        ${this.scores.map((s, i) => `<tr><td>${this._rname(i)}</td><td>${s[0]}</td><td>${s[1]}</td></tr>`).join("")}
        <tr class="sum"><td>합계</td><td>${tot[0]}</td><td>${tot[1]}</td></tr></table>`;
      headline = win === -1
        ? "똑같아요! 둘 다 최고! 🎉"
        : `${PLAYER_STYLE[win].emoji} ${PLAYER_STYLE[win].name} 친구 승리! ${PLAYER_STYLE[1 - win].emoji} ${PLAYER_STYLE[1 - win].name} 친구도 정말 잘했어요!`;
    }
    const extra = this.game.finalExtra ? this.game.finalExtra(gs, tot, this.mode, this) : "";
    saveStore(store);
    const el = setLayer(`
      <div class="panel final">
        <div class="ptitle">${headline}</div>
        ${newRecord ? `<div class="record">🎊 새 최고 기록! ${top}점</div>` : `<div class="best">최고 기록 ${best}점</div>`}
        ${table}${extra}
        <div class="final-btns">
          <button class="hbtn again" id="again">🔁 다시 하기</button>
        </div>
        <div class="parent-btns inpanel">
          <button class="pbtn" id="mode">🙋/👫 바꾸기</button>
          <button class="pbtn" id="exit">🏠 처음으로</button>
        </div>
      </div>`);
    bindButton(el.querySelector("#again"), () => { sfx.select(); this.startGame(); });
    bindButton(el.querySelector("#mode"), () => this.toGuide1());
    bindButton(el.querySelector("#exit"), () => this.exit());
    say(this.mode === 1 ? `모두 ${tot[0]}점! ${headline.replace(/[^\uAC00-\uD7A3\s!]/g, "")}` : headline.replace(/[^\uAC00-\uD7A3\s!]/g, ""), { force: true });
    this.finalTotals = tot;
  }

  _stat(n, r) {
    return this.game.stat ? this.game.stat(n, r) : `🎈 ${n}개`;
  }
  _rname(i) {
    const n = this.game.rounds[i].name;
    return n ? `${i + 1}. ${n}` : `라운드 ${i + 1}`;
  }

  exit() {
    this._go("idle");
    clearLayer();
    setHud(null);
    setPrompt(null);
    if (this.onExit) this.onExit();
  }

  // ---------- 게임에 넘겨주는 정보 ----------
  _size() {
    return { W: window.innerWidth, H: window.innerHeight };
  }
  _ctx() {
    const { W, H } = this._size();
    const self = this;
    return {
      W, H,
      U: unitFor(this.mode, W, H),
      mode: this.mode,
      round: this.round,
      cfg: this.game.rounds[this.round],
      players: this.players,
      guides: guideLayout(this.mode, W, H),
      t: this.t,
      timeLeft: this.timeLeft,
      debug: this.debug,
      variant: this.variant,
      dt: 0,
      style: (slot) => this.players.style(slot),
      addScore(slot, pts, count = 1) {
        self.scores[self.round][slot] += pts;
        self.pops[self.round][slot] += count;
      },
      exit: () => self.exit(),
      toGuide: () => self.toGuide1(),
    };
  }

  _buildHud() {
    const total = this.game.rounds.length;
    if (this.mode === 1) {
      setHud(`<div class="hud-row">
        <div class="hud-round">라운드 ${this.round + 1}/${total}</div>
        <div class="timebar"><i id="tb"></i><span id="tt"></span></div>
        <div class="hud-score" style="--c:${SOLO_STYLE.color}">⭐ <b id="s0">0</b></div></div>`);
    } else {
      setHud(`<div class="hud-row">
        <div class="hud-score" style="--c:${PLAYER_STYLE[0].color}">${PLAYER_STYLE[0].emoji} <b id="s0">0</b></div>
        <div class="mid"><div class="hud-round">라운드 ${this.round + 1}/${total}</div>
        <div class="timebar"><i id="tb"></i><span id="tt"></span></div></div>
        <div class="hud-score" style="--c:${PLAYER_STYLE[1].color}">${PLAYER_STYLE[1].emoji} <b id="s1">0</b></div></div>`);
    }
    this.hudEls = { tb: document.getElementById("tb"), tt: document.getElementById("tt"), s0: document.getElementById("s0"), s1: document.getElementById("s1") };
    this.hudCache = "";
  }
  _updateHud(ctx) {
    const sc = this.scores[this.round];
    let left = this.timeLeft, total = this.roundSec, label = null;
    if (this.game.timeInfo) { const ti = this.game.timeInfo(ctx); if (ti) ({ left, total, label = null } = ti); }
    const secs = Math.ceil(left);
    const key = `${sc[0]}|${sc[1]}|${secs}|${label}|${Math.round((left / total) * 200)}`;
    if (key === this.hudCache || !this.hudEls) return;
    this.hudCache = key;
    const e = this.hudEls;
    if (e.tb) {
      e.tb.style.width = `${Math.max(0, Math.min(1, left / total)) * 100}%`;
      e.tb.classList.toggle("low", left < Math.min(6, total * 0.25));
    }
    if (e.tt) e.tt.textContent = label || `${secs}초`;
    if (e.s0) e.s0.textContent = sc[0];
    if (e.s1) e.s1.textContent = sc[1];
  }

  // ---------- 매 프레임 ----------
  frame(dt, g) {
    this.t += dt;
    this.stageT += dt;
    const { W, H } = this._size();
    const hands = this.players.allHands(true); // 손 버튼은 든 손만
    switch (this.stage) {
      case "guide1": {
        const L = this.players.list;
        // 두 명이 0.5초 넘게 계속 보일 때만 두 명 화면으로 (순간 오인식에 깜빡이지 않게)
        this.bothT = L[0].present && L[1].present ? (this.bothT || 0) + dt : 0;
        const both = this.bothT > 0.5;
        let hint;
        if (both && !this.forceAlign) {
          // 두 명이 보이면 왼쪽/오른쪽 실루엣 두 개로 바로 맞춰요
          const gs = guideLayout(2, W, H);
          const hs = gs.map((gd, i) => checkAlign(L[i], gd, W, H));
          gs.forEach((gd, i) => this._drawGuideWithHint(g, gd, hs[i], W, H, PLAYER_STYLE[i].color));
          const bad = hs.findIndex((h) => h !== "ok");
          hint = bad < 0 ? "ok" : hs[bad];
          this.preTwo = true;
        } else {
          const gd = guideLayout(1, W, H)[0];
          const who = L[0].present ? L[0] : L[1];
          hint = this.forceAlign ? "ok" : checkAlign(who, gd, W, H);
          this._drawGuideWithHint(g, gd, hint, W, H);
          this.preTwo = false;
        }
        setPrompt(HINTS[hint]);
        if (this.stageT > 2.5) say(HINTS[hint].speak);
        this.alignT = hint === "ok" ? this.alignT + dt : Math.max(0, this.alignT - dt * 2);
        if (this.alignT >= 1.0) this.toReady();
        break;
      }
      case "ready": {
        guideLayout(this.readyTwo ? 2 : 1, W, H).forEach((gd) => drawGuide(g, gd, W, H, COLORS.ok, this.t));
        updateHandButtons(hands, dt, () => sfx.tick());
        break;
      }
      case "guide2": {
        const gs = guideLayout(2, W, H);
        let allOk = true;
        let firstBad = null;
        gs.forEach((gd, i) => {
          const hint = this.forceAlign ? "ok" : checkAlign(this.players.list[i], gd, W, H);
          this._drawGuideWithHint(g, gd, hint, W, H, PLAYER_STYLE[i].color);
          if (hint !== "ok") { allOk = false; if (!firstBad) firstBad = { i, hint }; }
        });
        if (allOk) setPrompt(HINTS.ok);
        else {
          const h = HINTS[firstBad.hint];
          const st = PLAYER_STYLE[firstBad.i];
          setPrompt({ icon: h.icon, text: `${st.emoji} ${h.text}`, color: st.color });
          if (this.stageT > 3) say(`${st.name} 친구, ${h.speak}`);
        }
        this.alignT = allOk ? this.alignT + dt : Math.max(0, this.alignT - dt * 2);
        if (this.alignT >= 1.5) this.toReady2();
        break;
      }
      case "ready2": {
        guideLayout(2, W, H).forEach((gd) => drawGuide(g, gd, W, H, COLORS.ok, this.t));
        if (this.stageT > 1.3) this.toVariant();
        break;
      }
      case "variant": {
        guideLayout(2, W, H).forEach((gd) => drawGuide(g, gd, W, H, COLORS.ok, this.t));
        updateHandButtons(hands, dt, () => sfx.tick());
        break;
      }
      case "countdown": {
        const step = Math.floor(this.stageT / 0.9);
        if (step !== this.cdShown) {
          this.cdShown = step;
          const el = document.getElementById("cd");
          if (step <= 2) { if (el) { el.textContent = 3 - step; el.className = "count pulse" + step; } sfx.beep(); if (step === 0) say("준비!", { force: true }); }
          else if (step === 3) { if (el) { el.textContent = "시작!"; el.className = "count go"; } sfx.go(); }
          else this.toPlay();
        }
        break;
      }
      case "play": {
        const absent = this.debug ? false
          : this.mode === 1 ? !this.players.list[0].present
          : !this.players.list[0].present && !this.players.list[1].present;
        this.absentT = absent ? this.absentT + dt : 0;
        const wasPaused = this.paused;
        this.paused = this.absentT > 1.5;
        if (this.paused) {
          setPrompt({ icon: "👀", text: "화면 안으로 돌아와요", color: "#ff6b6b" });
          if (!wasPaused) say("어디 갔어요? 화면 안으로 돌아와요!", { force: true });
        } else if (wasPaused) setPrompt(null);
        const ctx = this._ctx();
        ctx.dt = dt;
        ctx.paused = this.paused;
        if (!this.paused) {
          this.timeLeft = Math.max(0, this.timeLeft - dt);
          ctx.timeLeft = this.timeLeft;
          this.game.update(dt, ctx);
        }
        if (this.stage !== "play") break; // 게임이 스스로 나간 경우
        this.game.draw(g, ctx);
        updateHandButtons(hands, dt, () => sfx.tick());
        if (!this.game.free) this._updateHud(ctx);
        if (this.timeLeft <= 0 || (this.game.endRound && this.game.endRound(ctx))) this.toRoundResult();
        break;
      }
      case "roundResult": {
        updateHandButtons(hands, dt, () => sfx.tick());
        this.autoT -= dt;
        const a = document.getElementById("auto");
        if (a) a.textContent = `${Math.max(0, Math.ceil(this.autoT))}초 뒤에 넘어가요`;
        if (this.autoT <= 0) this._afterRound();
        break;
      }
      case "final": {
        updateHandButtons(hands, dt, () => sfx.tick());
        break;
      }
    }
    if (this.stage !== "idle" && !(this.stage === "play" && this.game.hideHands)) this.drawHands(g);
  }

  _drawGuideWithHint(g, gd, hint, W, H, idColor) {
    const color = hint === "ok" ? COLORS.ok : hint === "none" ? (idColor || COLORS.none) : COLORS.adjust;
    drawGuide(g, gd, W, H, color, this.t);
    const size = gd.h * 0.22;
    if (hint === "left") drawArrow(g, gd.cx - gd.h * 0.42, gd.top + gd.h * 0.45, -1, size, COLORS.adjust, this.t);
    if (hint === "right") drawArrow(g, gd.cx + gd.h * 0.42, gd.top + gd.h * 0.45, 1, size, COLORS.adjust, this.t);
    if (hint === "back" || hint === "forward") {
      // 안쪽(작아지기) / 바깥쪽(커지기) 화살표 한 쌍
      const d = hint === "back" ? -1 : 1;
      drawArrow(g, gd.cx - gd.h * 0.4, gd.top + gd.h * 0.45, -d, size * 0.8, COLORS.adjust, this.t);
      drawArrow(g, gd.cx + gd.h * 0.4, gd.top + gd.h * 0.45, d, size * 0.8, COLORS.adjust, this.t);
    }
    if (hint === "ok" && (this.stage === "guide1" || this.stage === "guide2")) {
      // 그대로 있기 진행 링
      const need = this.stage === "guide1" ? 1.0 : 1.5;
      const p = Math.min(1, this.alignT / need);
      g.save();
      g.strokeStyle = COLORS.ok;
      g.lineWidth = 10;
      g.lineCap = "round";
      g.beginPath();
      g.arc(gd.cx, gd.top + gd.h * 0.075, gd.h * 0.11, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
      g.stroke();
      g.restore();
    }
  }

  drawHands(g) {
    const { H } = this._size();
    const n = this.players.track === 2 ? 2 : 1;
    const r = Math.max(18, H * 0.04);
    for (let s = 0; s < n; s++) {
      const pl = this.players.list[s];
      const st = this.players.style(s);
      const hs = (pl.present ? pl.hands : []).concat(pl.ptrHands || []);
      for (const h of hs) {
        g.save();
        g.globalAlpha = 0.9;
        g.fillStyle = st.color;
        g.shadowColor = st.color;
        g.shadowBlur = 16;
        g.beginPath();
        g.arc(h.x, h.y, r, 0, Math.PI * 2);
        g.fill();
        g.shadowBlur = 0;
        g.lineWidth = 4;
        g.strokeStyle = "#fff";
        g.stroke();
        g.globalAlpha = 1;
        g.font = `${Math.round(r * 1.1)}px sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText("✋", h.x, h.y + 1);
        g.restore();
      }
    }
  }
}
