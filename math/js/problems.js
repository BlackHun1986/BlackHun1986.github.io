/* 수학 놀이터 — 문제 생성기 (브라우저 + Node 공용)
 * 덧셈 → 뺄셈 → 곱셈 → 나눗셈, 각 연산 쉬움/보통/어려움 3단계.
 * 모든 문제는 meta(a, b, answer, blank)를 가지며 검수 스크립트가 이를 다시 계산해 확인합니다. */
(function (root) {
  'use strict';

  const OPS = {
    add: { id: 'add', name: '덧셈', sign: '+', word: '더하기', color: '#FF7B6B', soft: '#FFE9E4', desc: '모으면 모두 몇 개?', img: 'img/op_add.webp' },
    sub: { id: 'sub', name: '뺄셈', sign: '−', word: '빼기', color: '#4FA3E3', soft: '#E3F2FD', desc: '덜어 내면 몇 개 남을까?', img: 'img/op_sub.webp' },
    mul: { id: 'mul', name: '곱셈', sign: '×', word: '곱하기', color: '#3FB68B', soft: '#E1F6EE', desc: '같은 묶음을 여러 번!', img: 'img/op_mul.webp' },
    div: { id: 'div', name: '나눗셈', sign: '÷', word: '나누기', color: '#9B72E0', soft: '#F0E9FC', desc: '똑같이 나누면 몇 개씩?', img: 'img/op_div.webp' },
  };
  const OP_ORDER = ['add', 'sub', 'mul', 'div'];
  const LEVELS = {
    easy: { id: 'easy', name: '쉬움', icon: '🌱', color: '#6DBE5A' },
    mid: { id: 'mid', name: '보통', icon: '🌿', color: '#E0A326' },
    hard: { id: 'hard', name: '어려움', icon: '🌳', color: '#D9694A' },
  };
  const LEVEL_ORDER = ['easy', 'mid', 'hard'];
  const LEVEL_DESC = {
    add: { easy: '10 안에서 그림으로 더해요', mid: '20 안에서 더해요', hard: '두 자리 수 덧셈 (받아올림도!)' },
    sub: { easy: '10 안에서 그림으로 빼요', mid: '20 안에서 빼요', hard: '두 자리 수 뺄셈 (받아내림도!)' },
    mul: { easy: '2단·5단을 묶음 그림으로', mid: '2단~5단 곱셈', hard: '2단~9단 구구단' },
    div: { easy: '접시에 똑같이 나눠요 (12까지)', mid: '구구단 거꾸로 나눗셈 (2~5)', hard: '2~9로 나누기, 거꾸로 빈칸' },
  };

  const OBJECTS = [
    { img: 'img/o_사과.webp', one: '사과', counter: '개', subj: '가' },
    { img: 'img/o_딸기.webp', one: '딸기', counter: '개', subj: '가' },
    { img: 'img/o_별.webp', one: '별', counter: '개', subj: '가' },
    { img: 'img/o_꽃.webp', one: '꽃', counter: '송이', subj: '가' },
    { img: 'img/o_나비.webp', one: '나비', counter: '마리', subj: '가' },
    { img: 'img/o_바나나.webp', one: '바나나', counter: '개', subj: '가' },
    { img: 'img/o_포도.webp', one: '포도', counter: '송이', subj: '가' },
    { img: 'img/o_공.webp', one: '공', counter: '개', subj: '가' },
    { img: 'img/o_오리.webp', one: '오리', counter: '마리', subj: '가' },
    { img: 'img/o_무당벌레.webp', one: '무당벌레', counter: '마리', subj: '가' },
    { img: 'img/o_개구리.webp', one: '개구리', counter: '마리', subj: '가' },
    { img: 'img/o_거북이.webp', one: '거북이', counter: '마리', subj: '가' },
  ];

  function mulberry32(seed) {
    let t = seed >>> 0;
    return function () {
      t += 0x6D2B79F5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  const ri = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
  function shuffle(rng, arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function makeChoices(rng, answer, n, opts) {
    opts = opts || {};
    const max = opts.max == null ? 999 : opts.max;
    const min = opts.min == null ? 0 : opts.min;
    const set = new Set([answer]);
    const cand = [];
    for (const d of [1, -1, 2, -2, 3, -3, 10, -10, 5, -5]) cand.push(answer + d);
    if (opts.extra) for (const e of opts.extra) cand.push(e);
    const shuffled = shuffle(rng, cand);
    for (const c of shuffled) { if (set.size >= n) break; if (c >= min && c <= max && !set.has(c)) set.add(c); }
    let guard = 0;
    while (set.size < n && guard++ < 200) { const c = ri(rng, Math.max(min, answer - 6), Math.min(max, answer + 6)); if (c >= min) set.add(c); }
    return shuffle(rng, Array.from(set));
  }

  // ---------- 덧셈 ----------
  function genAdd(level, rng, kind) {
    let a, b;
    if (level === 'easy') { a = ri(rng, 1, 8); b = ri(rng, 1, 9 - a + 1 > 1 ? Math.min(8, 10 - a) : 1); if (a + b > 10) b = 10 - a; }
    else if (level === 'mid') {
      do { a = ri(rng, 2, 17); b = ri(rng, 2, 17); } while (a + b > 20 || a + b < 7);
    } else {
      // 두 자리 수: 받아올림 있는 것과 없는 것을 섞음
      const wantCarry = rng() < 0.55;
      let guard = 0;
      do {
        a = ri(rng, 11, 89); b = rng() < 0.3 ? ri(rng, 2, 9) : ri(rng, 11, 89);
        guard++;
      } while (guard < 500 && (a + b > 100 || ((a % 10) + (b % 10) >= 10) !== wantCarry));
    }
    const sum = a + b;
    const obj = pick(rng, OBJECTS);
    const p = { op: 'add', level, kind, a, b, answer: sum, blank: 'result', obj, input: 'choice', visual: 'equation' };
    if (level === 'easy') {
      if (kind === 'picture') { p.visual = 'addpic'; p.prompt = obj.one + ' ' + a + counterOf(obj) + '와 ' + b + counterOf(obj) + '를 모으면 모두 몇 ' + obj.counter + '일까요?'; p.tapCount = true; }
      else if (kind === 'count') { p.visual = 'addpic'; p.prompt = '그림을 하나씩 눌러 세어 보세요. 모두 몇 ' + obj.counter + '일까요?'; p.tapCount = true; }
      else if (kind === 'line') { p.visual = 'line'; p.prompt = a + '에서 ' + b + '만큼 오른쪽으로 뛰면 얼마일까요?'; }
      else { p.visual = 'addpic'; p.input = 'pad'; p.prompt = '그림을 보고 모두 몇 ' + obj.counter + '인지 숫자로 써 보세요.'; p.tapCount = true; }
      p.choices = makeChoices(rng, sum, 3, { min: 1, max: 12 });
      p.hint = 'hint_count';
    } else if (level === 'mid') {
      p.prompt = a + ' 더하기 ' + b + '는 얼마일까요?';
      if (kind === 'tenframe') { p.visual = 'tenframe'; p.hint = 'hint_count'; }
      else if (kind === 'line') { p.visual = 'line'; p.hint = 'hint_line'; }
      else if (kind === 'pad') { p.visual = 'equation'; p.input = 'pad'; p.hint = 'hint_count'; }
      else if (kind === 'missing') {
        p.blank = rng() < 0.5 ? 'b' : 'a';
        p.answer = p.blank === 'b' ? b : a;
        p.visual = 'missing';
        p.prompt = '빈칸에 들어갈 수는 무엇일까요?';
        p.hint = 'hint_count';
      } else { p.visual = 'equation'; p.hint = 'hint_count'; }
      p.choices = makeChoices(rng, p.answer, 4, { min: 0, max: 20 });
    } else {
      const carry = (a % 10) + (b % 10) >= 10;
      p.carry = carry;
      p.prompt = a + ' 더하기 ' + b + '는 얼마일까요?';
      p.hint = 'hint_carry';
      if (kind === 'vertical') { p.visual = 'vertical'; p.input = 'pad'; }
      else if (kind === 'pad') { p.visual = 'equation'; p.input = 'pad'; }
      else if (kind === 'missing') {
        p.blank = rng() < 0.5 ? 'b' : 'a';
        p.answer = p.blank === 'b' ? b : a;
        p.visual = 'missing';
        p.prompt = '빈칸에 들어갈 수는 무엇일까요?';
      } else { p.visual = 'vertical'; }
      p.choices = makeChoices(rng, p.answer, 4, { min: 0, max: 120, extra: [sum + 10, sum - 10, p.answer + 9, p.answer - 9] });
    }
    p.speech = speechFor(p);
    return p;
  }
  function counterOf(o) { return o.counter; }

  // ---------- 뺄셈 ----------
  function genSub(level, rng, kind) {
    let a, b;
    if (level === 'easy') { a = ri(rng, 3, 10); b = ri(rng, 1, a - 1); }
    else if (level === 'mid') { a = ri(rng, 8, 20); b = ri(rng, 2, a - 1); if (a - b < 1) b = a - 1; }
    else {
      const wantBorrow = rng() < 0.55;
      let guard = 0;
      do {
        a = ri(rng, 21, 100); b = rng() < 0.3 ? ri(rng, 2, 9) : ri(rng, 11, a - 1);
        guard++;
      } while (guard < 500 && (b >= a || a - b < 1 || ((a % 10) < (b % 10)) !== wantBorrow));
      if (b >= a) b = a - 1;
    }
    const diff = a - b;
    const obj = pick(rng, OBJECTS);
    const p = { op: 'sub', level, kind, a, b, answer: diff, blank: 'result', obj, input: 'choice', visual: 'equation' };
    if (level === 'easy') {
      if (kind === 'line') { p.visual = 'line'; p.prompt = a + '에서 ' + b + '만큼 왼쪽으로 뛰면 얼마일까요?'; p.hint = 'hint_line'; }
      else if (kind === 'pad') { p.visual = 'takepic'; p.input = 'pad'; p.prompt = '남은 ' + obj.one + '는 몇 ' + obj.counter + '인지 숫자로 써 보세요.'; p.hint = 'hint_count'; }
      else { p.visual = 'takepic'; p.prompt = obj.one + ' ' + a + obj.counter + ' 중에서 ' + b + obj.counter + '를 덜어 내면 몇 ' + obj.counter + ' 남을까요?'; p.hint = 'hint_count'; p.tapCount = true; }
      p.choices = makeChoices(rng, diff, 3, { min: 0, max: 10 });
    } else if (level === 'mid') {
      p.prompt = a + ' 빼기 ' + b + '는 얼마일까요?';
      p.hint = 'hint_count';
      if (kind === 'line') { p.visual = 'line'; p.hint = 'hint_line'; }
      else if (kind === 'tenframe') { p.visual = 'tenframe'; }
      else if (kind === 'pad') { p.input = 'pad'; }
      else if (kind === 'missing') {
        // a − □ = diff  또는 □ − b = diff
        if (rng() < 0.5) { p.blank = 'b'; p.answer = b; } else { p.blank = 'a'; p.answer = a; }
        p.visual = 'missing'; p.prompt = '빈칸에 들어갈 수는 무엇일까요?';
      }
      p.choices = makeChoices(rng, p.answer, 4, { min: 0, max: 20 });
    } else {
      p.borrow = (a % 10) < (b % 10);
      p.prompt = a + ' 빼기 ' + b + '는 얼마일까요?';
      p.hint = 'hint_borrow';
      if (kind === 'vertical') { p.visual = 'vertical'; p.input = 'pad'; }
      else if (kind === 'pad') { p.input = 'pad'; }
      else if (kind === 'missing') {
        if (rng() < 0.5) { p.blank = 'b'; p.answer = b; } else { p.blank = 'a'; p.answer = a; }
        p.visual = 'missing'; p.prompt = '빈칸에 들어갈 수는 무엇일까요?';
      } else { p.visual = 'vertical'; }
      p.choices = makeChoices(rng, p.answer, 4, { min: 0, max: 120, extra: [p.answer + 10, p.answer - 10, p.answer + 9] });
    }
    p.speech = speechFor(p);
    return p;
  }

  // ---------- 곱셈 ----------
  function genMul(level, rng, kind) {
    let a, b; // a개씩 b묶음
    if (level === 'easy') { a = pick(rng, [2, 5]); b = ri(rng, 2, 9); if (rng() < 0.25) { b = a; a = ri(rng, 2, 9); } }
    else if (level === 'mid') { a = ri(rng, 2, 5); b = ri(rng, 2, 9); }
    else { a = ri(rng, 2, 9); b = ri(rng, 2, 9); }
    const prod = a * b;
    const obj = pick(rng, OBJECTS);
    const p = { op: 'mul', level, kind, a, b, answer: prod, blank: 'result', obj, input: 'choice', visual: 'equation' };
    p.prompt = a + ' 곱하기 ' + b + '는 얼마일까요?';
    p.hint = level === 'hard' ? 'hint_gugu' : 'hint_groups';
    if (kind === 'groups') {
      p.visual = 'groups';
      p.prompt = obj.one + ' ' + a + obj.counter + '씩 ' + b + '묶음이면 모두 몇 ' + obj.counter + '일까요?';
    } else if (kind === 'array') {
      p.visual = 'array';
      p.prompt = '한 줄에 ' + a + '개씩 ' + b + '줄! 모두 몇 개일까요?';
    } else if (kind === 'repeat') {
      p.visual = 'repeat';
      p.prompt = a + '씩 ' + b + '번 더하면 얼마일까요?';
    } else if (kind === 'pad') { p.visual = level === 'easy' ? 'groups' : 'gugu'; p.input = 'pad'; }
    else if (kind === 'missing') {
      p.blank = rng() < 0.5 ? 'b' : 'a';
      p.answer = p.blank === 'b' ? b : a;
      p.visual = 'missing'; p.prompt = '빈칸에 들어갈 수는 무엇일까요?';
    } else { p.visual = 'gugu'; }
    if (p.visual === 'groups' && a > 6) { /* 묶음 안 그림이 너무 많으면 배열로 */ }
    p.choices = makeChoices(rng, p.answer, level === 'easy' ? 3 : 4, { min: 0, max: 90, extra: [prod + a, prod - a, prod + b, a + b] });
    p.speech = speechFor(p);
    return p;
  }

  // ---------- 나눗셈 ----------
  function genDiv(level, rng, kind) {
    let d, q; // 나누는 수 d, 몫 q
    if (level === 'easy') { d = ri(rng, 2, 4); q = ri(rng, 1, Math.floor(12 / d)); }
    else if (level === 'mid') { d = ri(rng, 2, 5); q = ri(rng, 1, 9); }
    else { d = ri(rng, 2, 9); q = ri(rng, 1, 9); }
    const total = d * q;
    const p = { op: 'div', level, kind, a: total, b: d, answer: q, blank: 'result', input: 'choice', visual: 'equation' };
    p.prompt = total + ' 나누기 ' + d + '는 얼마일까요?';
    p.hint = 'hint_share';
    if (level === 'easy') {
      p.prompt = '쿠키 ' + total + '개를 접시 ' + d + '개에 똑같이 나누면, 한 접시에 몇 개씩일까요?';
      if (kind === 'share') { p.visual = 'share'; p.interactive = true; }
      else if (kind === 'pad') { p.visual = 'shared'; p.input = 'pad'; }
      else { p.visual = 'shared'; }
      p.choices = makeChoices(rng, q, 3, { min: 1, max: 8 });
    } else if (level === 'mid') {
      p.hint = 'hint_gugu';
      if (kind === 'groups') { p.visual = 'divgroups'; p.obj = pick(rng, OBJECTS); p.prompt = p.obj.one + ' ' + total + p.obj.counter + '를 ' + d + p.obj.counter + '씩 묶으면 몇 묶음일까요?'; p.hint = 'hint_groups'; }
      else if (kind === 'shared') { p.visual = 'shared'; p.prompt = '쿠키 ' + total + '개를 접시 ' + d + '개에 똑같이 나누면, 한 접시에 몇 개씩일까요?'; }
      else if (kind === 'pad') { p.input = 'pad'; }
      else if (kind === 'inverse') { p.visual = 'inverse'; p.prompt = d + ' × □ = ' + total + ', 빈칸은 얼마일까요?'; p.blank = 'inv'; }
      p.choices = makeChoices(rng, q, 4, { min: 0, max: 12 });
    } else {
      p.hint = 'hint_gugu';
      if (kind === 'pad') { p.input = 'pad'; }
      else if (kind === 'missing') {
        // □ ÷ d = q → 빈칸 = total
        p.blank = 'a'; p.answer = total; p.visual = 'missing';
        p.prompt = '빈칸에 들어갈 수는 무엇일까요?';
      } else if (kind === 'inverse') { p.visual = 'inverse'; p.prompt = d + ' × □ = ' + total + ', 빈칸은 얼마일까요?'; p.blank = 'inv'; }
      else if (kind === 'groups') { p.obj = pick(rng, OBJECTS); p.visual = 'divgroups'; p.prompt = p.obj.one + ' ' + total + p.obj.counter + '를 ' + d + p.obj.counter + '씩 묶으면 몇 묶음일까요?'; p.hint = 'hint_groups'; }
      p.choices = makeChoices(rng, p.answer, 4, { min: 0, max: 90, extra: [p.answer + d, total - d] });
    }
    p.speech = speechFor(p);
    return p;
  }

  // 숫자 읽기(한자어)의 끝소리가 받침이면 '은', 아니면 '는'
  function endsWithConsonant(n) {
    const o = n % 10;
    if (n === 0) return false;            // 영
    if (o === 0) return true;             // 십, 백
    return [1, 3, 6, 7, 8].includes(o);   // 일 삼 육 칠 팔
  }

  function speechFor(p) {
    if (p.blank === 'result') return ['n' + p.a, 'op_' + p.op, 'n' + p.b, endsWithConsonant(p.b) ? 'q_end_eun' : 'q_end'];
    if (p.op === 'div' && p.blank === 'inv') return ['n' + p.b, 'op_mul', 'blank_q'];
    return ['blank_q'];
  }

  const KINDS = {
    add: {
      easy: ['picture', 'count', 'line', 'picture', 'pad', 'count'],
      mid: ['choice', 'tenframe', 'line', 'pad', 'missing', 'choice'],
      hard: ['vertical', 'choice', 'pad', 'missing', 'vertical', 'choice'],
    },
    sub: {
      easy: ['take', 'take', 'line', 'pad', 'take', 'line'],
      mid: ['choice', 'tenframe', 'line', 'pad', 'missing', 'choice'],
      hard: ['vertical', 'choice', 'pad', 'missing', 'vertical', 'choice'],
    },
    mul: {
      easy: ['groups', 'array', 'repeat', 'groups', 'pad', 'array'],
      mid: ['groups', 'array', 'gugu', 'pad', 'repeat', 'choice'],
      hard: ['gugu', 'choice', 'pad', 'missing', 'gugu', 'array'],
    },
    div: {
      easy: ['share', 'shared', 'share', 'pad', 'shared', 'share'],
      mid: ['choice', 'groups', 'shared', 'pad', 'inverse', 'choice'],
      hard: ['choice', 'pad', 'missing', 'inverse', 'groups', 'choice'],
    },
  };
  const ROUND_LEN = 8;

  function generate(op, level, rng) {
    const kinds = KINDS[op][level];
    const kind = kinds[Math.floor(rng() * kinds.length)];
    if (op === 'add') return genAdd(level, rng, kind);
    if (op === 'sub') return genSub(level, rng, kind);
    if (op === 'mul') return genMul(level, rng, kind);
    return genDiv(level, rng, kind);
  }

  function makeRound(op, level, rng, n) {
    n = n || ROUND_LEN;
    const kinds = KINDS[op][level];
    const distinct = Array.from(new Set(kinds));
    // 한 판 안에서 활동 종류가 골고루 나오도록 종류를 섞어 차례로 돌립니다.
    let order = [];
    while (order.length < n) order = order.concat(shuffle(rng, distinct));
    order = order.slice(0, n);
    const out = [];
    const seen = new Set();
    for (let i = 0; i < n; i++) {
      let p = null;
      for (let t = 0; t < 40; t++) {
        const q = generateKind(op, level, rng, order[i]);
        const key = q.a + ',' + q.b + ',' + q.blank;
        p = q;
        if (!seen.has(key)) { seen.add(key); break; }
      }
      out.push(p);
    }
    return out;
  }

  function generateKind(op, level, rng, kind) {
    if (op === 'add') return genAdd(level, rng, kind);
    if (op === 'sub') return genSub(level, rng, kind);
    if (op === 'mul') return genMul(level, rng, kind);
    return genDiv(level, rng, kind);
  }

  const api = { OPS, OP_ORDER, LEVELS, LEVEL_ORDER, LEVEL_DESC, OBJECTS, KINDS, ROUND_LEN, mulberry32, generate, makeRound, makeChoices };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MATH_PROBLEMS = api;
})(typeof window !== 'undefined' ? window : globalThis);
