/* 우리집 똑똑캠 — main application */
(function () {
  'use strict';

  const STORAGE_KEY = 'woorijip-homecam-v1';
  const STICKERS = [
    { id: 'heart', emoji: '❤️' },
    { id: 'star', emoji: '⭐' },
    { id: 'dino', emoji: '🦖' },
    { id: 'butterfly', emoji: '🦋' },
    { id: 'kiss', emoji: '😘' },
    { id: 'clap', emoji: '👏' }
  ];
  const FRAMES = [
    { id: 'none', label: '기본' },
    { id: 'rainbow', label: '🌈 무지개' },
    { id: 'flowers', label: '🌸 꽃밭' },
    { id: 'space', label: '🚀 우주' }
  ];
  const DRAW_COLORS = ['#FF6B6B', '#FFB84D', '#5ECF8A', '#7EB8F0', '#C9A7EB', '#4A3525'];

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const state = {
    role: null,
    secretCode: '',
    displayName: '아빠',
    avatar: 'dad',
    customTurn: null,
    rtc: null,
    mode: 'idle', // idle | cctv | talk | video
    localStream: null,
    wakeLock: null,
    clockTimer: null,
    sharedDraw: null,
    muted: false,
    currentFrame: 'none',
    peerName: ''
  };

  /* ---------- Storage ---------- */
  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) { return null; }
  }
  function saveSettings(obj) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(obj)); } catch (_) {}
  }
  function clearSettings() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
  }

  /* ---------- Toast ---------- */
  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  /* ---------- Screen helpers ---------- */
  function normalizeCode(code) {
    if (window.HomecamCrypto && HomecamCrypto.normalizeSecret) return HomecamCrypto.normalizeSecret(code);
    return String(code || '').normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim().replace(/\s+/g, '');
  }

  function bindVideoEl(videoEl, stream, { muted = true, wantUnmute = false } = {}) {
    if (!videoEl) return Promise.resolve();
    try {
      videoEl.muted = true;
      videoEl.playsInline = true;
      videoEl.setAttribute('playsinline', '');
      videoEl.setAttribute('webkit-playsinline', '');
      videoEl.setAttribute('autoplay', '');
      videoEl.autoplay = true;
      if (stream) videoEl.srcObject = stream;
      if (typeof muted === 'boolean') {
        // keep muted for first play; apply after playing
      }
      const tryPlay = () => videoEl.play().catch(() => {});
      const onMeta = () => {
        tryPlay();
        if (wantUnmute && !muted) {
          videoEl.muted = false;
          videoEl.play().catch(() => { videoEl.muted = true; });
        } else {
          videoEl.muted = !!muted;
        }
      };
      videoEl.addEventListener('loadedmetadata', onMeta, { once: true });
      videoEl.addEventListener('playing', () => {
        if (wantUnmute && !muted && videoEl.muted) {
          videoEl.muted = false;
          videoEl.play().catch(() => { videoEl.muted = true; });
        }
      }, { once: true });
      if (!videoEl._tapPlayBound) {
        videoEl._tapPlayBound = true;
        videoEl.addEventListener('click', () => {
          if (videoEl.paused) tryPlay();
          else if (wantUnmute && videoEl.muted) {
            videoEl.muted = false;
            videoEl.play().catch(() => { videoEl.muted = true; });
          }
        });
      }
      return tryPlay();
    } catch (_) {
      return Promise.resolve();
    }
  }

  function playMedia(videoEl, { muted } = {}) {
    if (!videoEl) return Promise.resolve();
    try {
      videoEl.muted = typeof muted === 'boolean' ? muted : true;
      videoEl.playsInline = true;
      videoEl.setAttribute('playsinline', '');
      videoEl.setAttribute('webkit-playsinline', '');
      videoEl.autoplay = true;
      const p = videoEl.play();
      if (p && p.catch) {
        return p.catch(() => {
          videoEl.muted = true;
          return videoEl.play().catch(() => {});
        });
      }
    } catch (_) {}
    return Promise.resolve();
  }

  function setConnBadge(text, kind) {
    const ids = ['meta-conn', 'watch-conn-badge', 'call-conn-badge'];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = text;
      if (kind === 'relay') el.style.background = 'rgba(255,184,77,0.35)';
      else if (kind === 'direct') el.style.background = 'rgba(94,207,138,0.35)';
    });
  }

  function showScreen(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.add('hidden'));
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
    const immersive = (id === 'screen-call' || id === 'screen-watch');
    document.body.classList.toggle('immersive', immersive);
  }

  /* ---------- URL invite params ---------- */
  function parseInvite() {
    const u = new URL(window.location.href);
    const code = u.searchParams.get('code');
    const role = u.searchParams.get('role');
    return { code, role };
  }

  function buildInviteUrl(code) {
    const u = new URL(window.location.href);
    u.search = '';
    u.hash = '';
    // Keep path as-is; append invite params
    u.searchParams.set('code', code);
    u.searchParams.set('role', 'parent');
    return u.toString();
  }

  /* ---------- Setup UI ---------- */
  function initSetupUI() {
    const invite = parseInvite();
    const saved = loadSettings();

    // Role selection
    $$('.role-card').forEach((card) => {
      card.addEventListener('click', () => {
        $$('.role-card').forEach((c) => c.classList.remove('selected'));
        card.classList.add('selected');
        const role = card.dataset.role;
        $('#parent-fields').classList.toggle('hidden', role !== 'parent');
      });
    });

    // Avatar selection
    $$('#avatar-row .avatar-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('#avatar-row .avatar-btn').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        $('#custom-name').value = '';
      });
    });

    $('#adv-toggle').addEventListener('click', () => {
      const box = $('#adv-box');
      const open = box.classList.toggle('hidden');
      $('#adv-toggle').textContent = open ? '▸ 고급 설정 (TURN 서버)' : '▾ 고급 설정 (TURN 서버)';
    });

    // Prefill from invite or saved
    if (invite.code) {
      $('#secret-code').value = normalizeCode(invite.code);
      if (invite.role === 'parent') {
        $$('.role-card').forEach((c) => c.classList.remove('selected'));
        $('#role-parent').classList.add('selected');
        $('#parent-fields').classList.remove('hidden');
      }
    } else if (saved && saved.secretCode) {
      $('#secret-code').value = normalizeCode(saved.secretCode);
      if (saved.role === 'parent') {
        $$('.role-card').forEach((c) => c.classList.remove('selected'));
        $('#role-parent').classList.add('selected');
        $('#parent-fields').classList.remove('hidden');
        if (saved.displayName) {
          let matched = false;
          $$('#avatar-row .avatar-btn').forEach((b) => {
            if (b.dataset.name === saved.displayName) {
              $$('#avatar-row .avatar-btn').forEach((x) => x.classList.remove('selected'));
              b.classList.add('selected');
              matched = true;
            }
          });
          if (!matched) $('#custom-name').value = saved.displayName;
        }
      } else {
        $$('.role-card').forEach((c) => c.classList.remove('selected'));
        $('#role-home').classList.add('selected');
      }
      if (saved.customTurn) {
        $('#turn-url').value = saved.customTurn.url || '';
        $('#turn-user').value = saved.customTurn.username || '';
        $('#turn-pass').value = saved.customTurn.credential || '';
      }
    }

    $('#btn-start').addEventListener('click', onStart);
    // Auto-start for parent invite with saved name, or home with saved settings
    if (invite.code && invite.role === 'parent' && saved && saved.displayName && saved.secretCode === invite.code) {
      setTimeout(() => onStart(), 400);
    } else if (!invite.code && saved && saved.secretCode && saved.role === 'home') {
      setTimeout(() => onStart(), 400);
    }
  }

  function getSelectedRole() {
    const card = $('.role-card.selected');
    return card ? card.dataset.role : 'home';
  }

  function getDisplayName() {
    const custom = ($('#custom-name').value || '').trim();
    if (custom) return custom;
    const btn = $('#avatar-row .avatar-btn.selected');
    return btn ? btn.dataset.name : '가족';
  }

  function getAvatar() {
    const custom = ($('#custom-name').value || '').trim();
    if (custom) return 'custom';
    const btn = $('#avatar-row .avatar-btn.selected');
    return btn ? btn.dataset.avatar : 'dad';
  }

  function getCustomTurn() {
    const url = ($('#turn-url').value || '').trim();
    if (!url) return null;
    return {
      url,
      username: ($('#turn-user').value || '').trim(),
      credential: ($('#turn-pass').value || '').trim()
    };
  }

  async function onStart() {
    HomeCamSound.unlock();
    const err = $('#setup-error');
    err.classList.add('hidden');

    const code = normalizeCode($('#secret-code').value || '');
    $('#secret-code').value = code;
    if (code.length < 4) {
      err.textContent = '가족 비밀코드는 4글자 이상 입력해 주세요';
      err.classList.remove('hidden');
      return;
    }

    const role = getSelectedRole();
    const displayName = role === 'parent' ? getDisplayName() : '집';
    const avatar = role === 'parent' ? getAvatar() : null;
    const customTurn = getCustomTurn();

    state.role = role;
    state.secretCode = code;
    state.displayName = displayName;
    state.avatar = avatar;
    state.customTurn = customTurn;

    saveSettings({ role, secretCode: code, displayName, avatar, customTurn });

    $('#btn-start').disabled = true;
    $('#btn-start').textContent = '준비 중…';

    try {
      if (role === 'home') {
        await startHome();
      } else {
        await startParent();
      }
    } catch (e) {
      console.error(e);
      err.textContent = e.message || '시작에 실패했어요. 카메라 권한을 확인해 주세요.';
      err.classList.remove('hidden');
      $('#btn-start').disabled = false;
      $('#btn-start').textContent = '시작하기';
    }
  }

  /* ---------- Wake Lock ---------- */
  async function requestWakeLock() {
    const badge = $('#wakelock-badge');
    if (!('wakeLock' in navigator)) {
      badge.textContent = '화면 켜짐 유지 · 이 브라우저는 미지원';
      return;
    }
    try {
      state.wakeLock = await navigator.wakeLock.request('screen');
      badge.textContent = '🔆 화면 켜짐 유지 ON';
      state.wakeLock.addEventListener('release', () => {
        badge.textContent = '화면 켜짐 유지 · 다시 켜는 중';
      });
    } catch (_) {
      badge.textContent = '화면 켜짐 유지 · 탭을 한 번 눌러 주세요';
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.role === 'home') {
      requestWakeLock();
    }
  });

  /* ---------- Clock ---------- */
  function startClock() {
    const tick = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      $('#clock-time').textContent = hh + ':' + mm;
      const days = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
      $('#clock-date').textContent =
        now.getFullYear() + '년 ' + (now.getMonth() + 1) + '월 ' + now.getDate() + '일 ' + days[now.getDay()];
    };
    tick();
    state.clockTimer = setInterval(tick, 1000);
  }

  function greet(name) {
    const n = (name || '가족').trim();
    if (/^(아빠|엄마|할머니|할아버지|형|누나|오빠|언니|이모|삼촌)$/.test(n)) {
      return n + ', 안녕하세요!';
    }
    return n + '님, 안녕하세요!';
  }

  function withGa(name) {
    // Simple Korean subject particle for common kinship names
    const n = (name || '가족').trim();
    if (/[이]$/.test(n) || /아빠|엄마|형|오빠|삼촌|이모/.test(n)) return n + '가';
    if (/할머니|할아버지|선생님/.test(n)) return n + '께서';
    return n + '이';
  }

  function setHomeStatus(kind, text) {
    const el = $('#home-status');
    el.classList.remove('warn', 'err', 'watching');
    if (kind === 'warn') el.classList.add('warn');
    if (kind === 'err') el.classList.add('err');
    if (kind === 'watching') el.classList.add('watching');
    el.querySelector('.label').textContent = text;
  }

  /* ---------- HOME flow ---------- */
  async function startHome() {
    showScreen('screen-home');
    $('#home-bg').style.backgroundImage = 'url(img/home_window.webp)';
    startClock();
    await requestWakeLock();

    // Get camera+mic
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }
      });
    } catch (e) {
      throw new Error('카메라와 마이크 권한을 허용해 주세요');
    }
    state.localStream = stream;
    const v = $('#home-local-video');
    v.srcObject = stream;
    playMedia(v, { muted: true });

    setHomeStatus('ok', '집 카메라 대기 중 · 밖에서 언제든 볼 수 있어요');

    // Wire invite modal
    $('#btn-invite').onclick = openInviteModal;
    $('#btn-close-invite').onclick = () => $('#invite-modal').classList.add('hidden');
    $('#btn-copy-link').onclick = async () => {
      const url = buildInviteUrl(state.secretCode);
      try {
        await navigator.clipboard.writeText(url);
        toast('초대 링크를 복사했어요!');
      } catch (_) {
        toast('복사에 실패했어요. 링크를 길게 눌러 복사해 주세요.');
      }
    };
    $('#preview-toggle').onclick = () => {
      $('#local-preview').classList.toggle('collapsed');
    };
    $('#btn-reset-home').onclick = resetAll;

    // Init RTC
    const rtc = new HomecamRTC({
      role: 'home',
      secretCode: state.secretCode,
      displayName: '집',
      customTurn: state.customTurn,
      onStatus: (kind, msg) => {
        if (state.mode === 'cctv' || state.mode === 'talk' || state.mode === 'video') return;
        if (kind === 'online' || kind === 'ready') setHomeStatus('ok', msg === '가족 연결됨' ? '가족 연결됨 · 대기 중' : '🟢 집 카메라 대기 중 · 밖에서 언제든 볼 수 있어요');
        else if (kind === 'reconnecting') setHomeStatus('warn', '잠시 끊겼어요 · 다시 연결하는 중');
        else if (kind === 'connecting') setHomeStatus('warn', '집 카메라 준비 중…');
        else if (kind === 'error' || kind === 'offline') setHomeStatus('err', msg);
      },
      onPeerEvent: (ev, data) => {
        if (ev === 'authed') {
          state.peerName = data.name || '가족';
          setHomeStatus('watching', '👀 ' + withGa(state.peerName) + ' 연결됐어요');
        }
        if (ev === 'parent-gone' || ev === 'data-close') {
          leaveCallToStandby();
        }
      },
      onData: (msg) => handleHomeData(msg),
      onRemoteStream: (stream) => {
        // Parent media arrives only for talk/video. CCTV answer is silent — stay on standby.
        if (state.mode === 'talk' || state.mode === 'video') {
          enterHomeCall(stream);
        }
      },
      onRemoteStreamGone: () => {
        if (state.mode === 'talk' || state.mode === 'video') {
          // Parent may have switched back to CCTV; wait for mode message.
          // If idle, leaveCallToStandby is triggered by mode handler.
        }
      },
      onAuthFailed: () => {
        toast('비밀코드가 맞지 않아 연결을 거절했어요');
      }
    });
    state.rtc = rtc;
    await rtc.setLocalStream(stream);
    await rtc.init();

    // Prefill invite QR in background
    prepareInvite();
  }

  function prepareInvite() {
    const url = buildInviteUrl(state.secretCode);
    $('#invite-link-text').textContent = url;
    try {
      HomeCamQR.renderToCanvas($('#qr-canvas'), url, { fg: '#4A3525', bg: '#FFFFFF' });
    } catch (e) {
      console.warn('QR render failed', e);
    }
  }

  function openInviteModal() {
    prepareInvite();
    $('#invite-modal').classList.remove('hidden');
  }

  function handleHomeData(msg) {
    if (msg.type === 'mode') {
      state.mode = msg.mode;
      state.peerName = msg.name || state.peerName || '가족';
      if (msg.mode === 'cctv') {
        // Stay on / return to standby with watching badge — do NOT open call UI
        leaveCallToStandby(true);
        setHomeStatus('watching', '👀 ' + withGa(state.peerName) + ' 보고 있어요');
      } else if (msg.mode === 'talk' || msg.mode === 'video') {
        HomeCamSound.playCallChime();
        setHomeStatus('watching', (msg.mode === 'talk' ? '📞 ' : '🎥 ') + withGa(state.peerName) + ' 말하고 있어요');
        // If we already have a remote stream buffered, enter call; otherwise wait for onRemoteStream
      } else if (msg.mode === 'idle') {
        leaveCallToStandby();
      }
    } else if (msg.type === 'sticker') {
      spawnSticker(msg.emoji, $('#call-stickers') || $('#home-status'));
      // If on standby during CCTV, still show stickers over home content
      if ($('#screen-home') && !$('#screen-home').classList.contains('hidden')) {
        ensureHomeStickerLayer();
        spawnSticker(msg.emoji, $('#home-stickers'));
      }
      HomeCamSound.playStickerPop();
    } else if (msg.type === 'frame') {
      applyFrame(msg.frame, $('#call-frame'));
      state.currentFrame = msg.frame;
    } else if (msg.type === 'draw') {
      if (state.sharedDraw) state.sharedDraw.applyRemote(msg.payload);
    }
  }

  function ensureHomeStickerLayer() {
    if ($('#home-stickers')) return;
    const layer = document.createElement('div');
    layer.id = 'home-stickers';
    layer.className = 'sticker-layer';
    layer.style.zIndex = '20';
    $('#screen-home').appendChild(layer);
  }

  function enterHomeCall(remoteStream) {
    showScreen('screen-call');
    const remote = $('#call-remote');
    remote.srcObject = remoteStream;
    playMedia(remote, { muted: false });
    const local = $('#call-local');
    local.srcObject = state.localStream;
    playMedia(local, { muted: true });
    $('#call-peer-name').textContent = withGa(state.peerName || '가족') + ' 말하고 있어요';
    $('#call-conn-badge').textContent = state.mode === 'talk' ? '말 걸기' : '영상통화';

    // Hide local PiP if talk-only (parent has no video, but we still show our own)
    local.classList.toggle('hidden-local', false);

    setupStickerTray('#call-sticker-tray', (emoji) => {
      spawnSticker(emoji, $('#call-stickers'));
      HomeCamSound.playStickerPop();
      if (state.rtc) state.rtc.send({ type: 'sticker', emoji });
    });
    setupFrameTray('#call-frame-tray', (frame) => {
      applyFrame(frame, $('#call-frame'));
      state.currentFrame = frame;
      if (state.rtc) state.rtc.send({ type: 'frame', frame });
    });
    setupDrawPanel('call', (payload) => {
      if (state.rtc) state.rtc.send({ type: 'draw', payload });
    });
    $('#btn-call-draw').onclick = () => toggleDrawPanel('call');
    $('#btn-call-frame').onclick = () => {
      const tray = $('#call-frame-tray');
      tray.style.display = tray.style.display === 'none' ? 'flex' : (tray.children.length ? 'flex' : 'flex');
    };
  }

  function leaveCallToStandby(keepWatchingBadge) {
    // Stop remote playback
    const remote = $('#call-remote');
    if (remote) remote.srcObject = null;
    if (state.sharedDraw) {
      try { state.sharedDraw.clear(false); } catch (_) {}
    }
    applyFrame('none', $('#call-frame'));
    showScreen('screen-home');
    if (!keepWatchingBadge) {
      state.mode = 'idle';
      setHomeStatus('ok', '🟢 집 카메라 대기 중 · 밖에서 언제든 볼 수 있어요');
      HomeCamSound.playByeChime();
    }
  }

  /* ---------- PARENT flow ---------- */
  async function startParent() {
    showScreen('screen-parent');
    $('#parent-greeting').textContent = greet(state.displayName);
    $('#meta-name').textContent = state.displayName;
    setParentStatus('wait', '집 노트북 확인 중…', '자동으로 다시 확인해요');

    $('#btn-reset-parent').onclick = resetAll;
    $('#btn-mode-cctv').onclick = () => parentStartMode('cctv');
    $('#btn-mode-talk').onclick = () => parentStartMode('talk');
    $('#btn-mode-video').onclick = () => parentStartMode('video');

    const rtc = new HomecamRTC({
      role: 'parent',
      secretCode: state.secretCode,
      displayName: state.displayName,
      customTurn: state.customTurn,
      onStatus: (kind, msg, meta) => {
        if (kind === 'ready') {
          const pair = meta && meta.pair;
          if (pair === 'relay' || pair === 'direct') {
            setParentStatus('ok', msg.indexOf('보는') >= 0 || msg.indexOf('말') >= 0 || msg.indexOf('영상') >= 0 ? msg : '🟢 집 노트북 대기 중', pair === 'relay' ? '중계(TURN) 경로로 연결됐어요' : '직접(P2P) 경로로 연결됐어요');
            setConnBadge(pair === 'relay' ? 'TURN 연결됨' : 'P2P 연결됨', pair);
          } else {
            setParentStatus('ok', '🟢 집 노트북 대기 중', '바로 연결할 수 있어요');
            if (state.mediaIceConnected) {
              setConnBadge(state.mediaIcePair === 'relay' ? 'TURN 연결됨' : 'P2P 연결됨', state.mediaIcePair === 'relay' ? 'relay' : 'direct');
            } else if ($('#screen-watch') && !$('#screen-watch').classList.contains('hidden')) {
              setConnBadge('영상 연결 중…', null);
            }
          }
          enableModeButtons(true);
        } else if (kind === 'step') {
          const step = (meta && meta.step) || 0;
          setParentStatus('wait', msg, step ? ('단계 ' + step + '/4') : '연결 진행 중');
          enableModeButtons(false);
          setConnBadge('연결 중', null);
        } else if (kind === 'connecting' || kind === 'reconnecting') {
          setParentStatus('wait', '🟡 집 노트북 연결 대기 중', msg);
          enableModeButtons(false);
          setConnBadge('재연결 중', null);
        } else if (kind === 'error' || kind === 'offline') {
          setParentStatus('err', '🔴 연결 실패', msg);
          enableModeButtons(false);
          setConnBadge('끊김', null);
        } else if (kind === 'online') {
          setParentStatus('wait', msg || '시그널링 연결됨', '집 노트북을 찾는 중…');
        }
      },
      onIceInfo: (info) => {
        if (!info) return;
        const st = info.state;
        if (st === 'connected' || st === 'completed' || info.pair) {
          if (st === 'connected' || st === 'completed' || info.pair) {
            state.mediaIceConnected = true;
            if (info.pair) state.mediaIcePair = info.pair;
            const relay = state.mediaIcePair === 'relay';
            setConnBadge(relay ? 'TURN 연결됨' : 'P2P 연결됨', relay ? 'relay' : 'direct');
          }
        } else if (st === 'checking' || st === 'connecting' || st === 'new') {
          state.mediaIceConnected = false;
          setConnBadge('영상 연결 중…', null);
        }
      },
      onPeerEvent: (ev) => {
        if (ev === 'authed') {
          setParentStatus('ok', '🟢 집 노트북 대기 중', '바로 연결할 수 있어요');
          enableModeButtons(true);
        }
      },
      onData: (msg) => handleParentData(msg),
      onRemoteStream: (stream) => {
        enterWatch(stream);
      },
      onRemoteStreamGone: () => {
        // Stay on watch screen if intentional hangup handled elsewhere
      },
      onAuthFailed: () => {
        setParentStatus('err', '비밀코드가 달라요', '집 노트북과 같은 코드를 입력해 주세요');
        toast('비밀코드가 일치하지 않아요');
      }
    });
    state.rtc = rtc;
    await rtc.init();
  }

  function setParentStatus(kind, title, sub) {
    const icon = kind === 'ok' ? '🟢' : kind === 'wait' ? '🟡' : '🔴';
    $('#parent-status-icon').textContent = icon;
    $('#parent-status-text').textContent = title;
    $('#parent-status-sub').textContent = sub || '';
  }

  function enableModeButtons(on) {
    ['btn-mode-cctv', 'btn-mode-talk', 'btn-mode-video'].forEach((id) => {
      $('#' + id).disabled = !on;
    });
  }

  async function parentStartMode(mode) {
    HomeCamSound.unlock();
    try {
      await state.rtc.startWatch(mode);
      state.mode = mode;
      // enterWatch will be called on remote stream
      // For faster UX feedback:
      if (mode !== 'cctv') HomeCamSound.playCallChime();
      toast(mode === 'cctv' ? '조용히 보기 연결 중…' : mode === 'talk' ? '말 걸기 연결 중…' : '영상통화 연결 중…');
    } catch (e) {
      toast(e.message || '연결에 실패했어요');
    }
  }

  function enterWatch(remoteStream) {
    showScreen('screen-watch');
    if (!state.mediaIceConnected) setConnBadge('영상 연결 중…', null);
    const remote = $('#watch-remote');
    const wantMuted = !!state.muted;
    bindVideoEl(remote, remoteStream, { muted: true, wantUnmute: !wantMuted }).then(() => {
      const muteBtn = $('#btn-watch-mute');
      if (muteBtn) muteBtn.textContent = remote.muted ? '🔇' : '🔊';
    });
    // Also tap stage to kick playback on Samsung Internet
    const stage = $('#watch-stage');
    if (stage && !stage._tapPlayBound) {
      stage._tapPlayBound = true;
      stage.addEventListener('click', () => {
        if (remote.paused || remote.videoWidth === 0) {
          remote.muted = true;
          remote.play().catch(() => {});
        }
      });
    }

    updateWatchChrome();

    // Local preview for talk/video
    const local = $('#watch-local');
    if (state.mode === 'video' && state.rtc.localStream) {
      local.srcObject = state.rtc.localStream;
      local.classList.remove('hidden-local');
      local.classList.add('local');
      // Position like call local
      local.style.cssText = 'position:absolute;right:14px;bottom:calc(150px + env(safe-area-inset-bottom,0px));width:min(28vw,120px);aspect-ratio:3/4;border-radius:16px;border:3px solid rgba(255,255,255,0.85);object-fit:cover;background:#333;transform:scaleX(-1);z-index:6;';
      playMedia(local, { muted: true });
    } else {
      local.srcObject = null;
      local.classList.add('hidden-local');
    }

    setupStickerTray('#watch-sticker-tray', (emoji) => {
      spawnSticker(emoji, $('#watch-stickers'));
      HomeCamSound.playStickerPop();
      if (state.rtc) state.rtc.send({ type: 'sticker', emoji });
    });
    setupFrameTray('#watch-frame-tray', (frame) => {
      applyFrame(frame, $('#watch-frame'));
      state.currentFrame = frame;
      if (state.rtc) state.rtc.send({ type: 'frame', frame });
    });
    // Ensure trays start collapsed; toggles live in watch-actions via data attrs
    const stTray = $('#watch-sticker-tray');
    const frTray = $('#watch-frame-tray');
    if (stTray) stTray.classList.remove('open');
    if (frTray) frTray.classList.remove('open');
    setupDrawPanel('watch', (payload) => {
      if (state.rtc) state.rtc.send({ type: 'draw', payload });
    });

    // Mode switch buttons
    $$('.watch-mode-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === state.mode);
      btn.onclick = async () => {
        const m = btn.dataset.mode;
        if (m === state.mode) return;
        try {
          await state.rtc.switchMode(m);
          state.mode = m;
          updateWatchChrome();
          $$('.watch-mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === m));
          // Refresh local preview
          const loc = $('#watch-local');
          if (m === 'video' && state.rtc.localStream) {
            loc.srcObject = state.rtc.localStream;
            loc.classList.remove('hidden-local');
            loc.style.cssText = 'position:absolute;right:14px;bottom:calc(150px + env(safe-area-inset-bottom,0px));width:min(28vw,120px);aspect-ratio:3/4;border-radius:16px;border:3px solid rgba(255,255,255,0.85);object-fit:cover;background:#333;transform:scaleX(-1);z-index:6;';
            playMedia(loc, { muted: true });
          } else {
            loc.srcObject = null;
            loc.classList.add('hidden-local');
          }
          if (m !== 'cctv') HomeCamSound.playCallChime();
        } catch (e) {
          toast(e.message || '전환 실패');
        }
      };
    });

    $('#btn-watch-draw').onclick = () => {
      toggleDrawPanel('watch');
      // close trays when opening draw
      const st = $('#watch-sticker-tray'); if (st) st.classList.remove('open');
      const fr = $('#watch-frame-tray'); if (fr) fr.classList.remove('open');
    };
    const btnStickers = $('#btn-watch-stickers');
    if (btnStickers) btnStickers.onclick = () => {
      const st = $('#watch-sticker-tray');
      const fr = $('#watch-frame-tray');
      if (fr) fr.classList.remove('open');
      if (st) st.classList.toggle('open');
      const panel = $('#watch-draw-panel');
      if (panel) panel.classList.add('hidden');
    };
    const btnFrames = $('#btn-watch-frames');
    if (btnFrames) btnFrames.onclick = () => {
      const st = $('#watch-sticker-tray');
      const fr = $('#watch-frame-tray');
      if (st) st.classList.remove('open');
      if (fr) fr.classList.toggle('open');
      const panel = $('#watch-draw-panel');
      if (panel) panel.classList.add('hidden');
    };
    $('#btn-watch-snap').onclick = takeSnapshot;
    $('#btn-watch-flip').onclick = async () => {
      if (state.mode !== 'video') {
        toast('영상통화 모드에서만 카메라를 바꿀 수 있어요');
        return;
      }
      try {
        const fresh = await state.rtc.switchCamera();
        $('#watch-local').srcObject = fresh;
        toast('카메라를 바꿨어요');
      } catch (_) {
        toast('카메라 전환에 실패했어요');
      }
    };
    $('#btn-watch-mute').onclick = () => {
      state.muted = !state.muted;
      $('#watch-remote').muted = state.muted;
      $('#btn-watch-mute').textContent = state.muted ? '🔇' : '🔊';
    };
    $('#btn-watch-hang').onclick = () => {
      state.rtc.hangUp();
      showScreen('screen-parent');
      setParentStatus('ok', '🟢 집 노트북 대기 중', '바로 연결할 수 있어요');
      enableModeButtons(true);
      HomeCamSound.playByeChime();
      state.mode = 'idle';
    };
  }

  function updateWatchChrome() {
    const labels = { cctv: '👀 조용히 보기', talk: '📞 말 걸기', video: '🎥 영상통화' };
    $('#watch-mode-label').textContent = labels[state.mode] || '';
    $('#btn-watch-flip').style.display = state.mode === 'video' ? '' : 'none';
  }

  function handleParentData(msg) {
    if (msg.type === 'sticker') {
      spawnSticker(msg.emoji, $('#watch-stickers'));
      HomeCamSound.playStickerPop();
    } else if (msg.type === 'frame') {
      applyFrame(msg.frame, $('#watch-frame'));
      state.currentFrame = msg.frame;
    } else if (msg.type === 'draw') {
      if (state.sharedDraw) state.sharedDraw.applyRemote(msg.payload);
    }
  }

  /* ---------- Shared UI helpers ---------- */
  function setupStickerTray(sel, onPick) {
    const tray = $(sel);
    if (!tray) return;
    tray.innerHTML = '';
    STICKERS.forEach((s) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sticker-btn';
      b.textContent = s.emoji;
      b.title = s.id;
      b.onclick = () => onPick(s.emoji);
      tray.appendChild(b);
    });
  }

  function setupFrameTray(sel, onPick) {
    const tray = $(sel);
    if (!tray) return;
    tray.innerHTML = '';
    FRAMES.forEach((f) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-btn' + (state.currentFrame === f.id ? ' active' : '');
      b.textContent = f.label;
      b.onclick = () => {
        $$('.chip-btn', tray).forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        onPick(f.id);
      };
      tray.appendChild(b);
    });
  }

  function applyFrame(frameId, el) {
    if (!el) return;
    el.classList.remove('rainbow', 'flowers', 'space');
    if (frameId && frameId !== 'none') el.classList.add(frameId);
  }

  function spawnSticker(emoji, layer) {
    if (!layer) return;
    const el = document.createElement('div');
    el.className = 'flying-sticker';
    el.textContent = emoji;
    const x = 20 + Math.random() * 60;
    const y = 30 + Math.random() * 40;
    el.style.left = x + '%';
    el.style.top = y + '%';
    layer.appendChild(el);
    setTimeout(() => el.remove(), 2500);
  }

  function setupDrawPanel(prefix, onEmit) {
    const canvas = $('#' + prefix + '-canvas');
    if (!canvas) return;
    // Always bind to the visible canvas for the active screen
    state.sharedDraw = new HomeCamDraw.SharedCanvas(canvas, onEmit);

    const toolbar = $('#' + prefix + '-draw-toolbar');
    toolbar.innerHTML = '';
    DRAW_COLORS.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'color-dot' + (c === '#FF6B6B' ? ' active' : '');
      b.style.background = c;
      b.onclick = () => {
        $$('.color-dot', toolbar).forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        state.sharedDraw.setColor(c);
      };
      toolbar.appendChild(b);
    });
    const eraser = document.createElement('button');
    eraser.type = 'button';
    eraser.className = 'chip-btn';
    eraser.textContent = '지우개';
    eraser.onclick = () => state.sharedDraw.setEraser(true);
    toolbar.appendChild(eraser);
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'chip-btn';
    clear.textContent = '모두 지우기';
    clear.onclick = () => state.sharedDraw.clear(true);
    toolbar.appendChild(clear);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'chip-btn';
    close.textContent = '닫기';
    close.onclick = () => toggleDrawPanel(prefix, true);
    toolbar.appendChild(close);

    // Resize observer
    const ro = new ResizeObserver(() => state.sharedDraw && state.sharedDraw.resize());
    ro.observe(canvas.parentElement);
  }

  function toggleDrawPanel(prefix, forceClose) {
    const panel = $('#' + prefix + '-draw-panel');
    if (!panel) return;
    if (forceClose) panel.classList.add('hidden');
    else panel.classList.toggle('hidden');
    if (!panel.classList.contains('hidden') && state.sharedDraw) {
      setTimeout(() => state.sharedDraw.resize(), 50);
    }
  }

  function takeSnapshot() {
    const video = $('#watch-remote');
    if (!video || !video.videoWidth) {
      toast('아직 화면이 없어요');
      return;
    }
    const c = document.createElement('canvas');
    c.width = video.videoWidth;
    c.height = video.videoHeight;
    c.getContext('2d').drawImage(video, 0, 0);
    c.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '똑똑캠_' + Date.now() + '.png';
      a.click();
      URL.revokeObjectURL(a.href);
      HomeCamSound.playShutter();
      toast('📸 순간을 저장했어요!');
    }, 'image/png');
  }

  function resetAll() {
    if (state.rtc) {
      try { state.rtc.destroy(); } catch (_) {}
      state.rtc = null;
    }
    if (state.localStream) {
      state.localStream.getTracks().forEach((t) => t.stop());
      state.localStream = null;
    }
    if (state.wakeLock) {
      try { state.wakeLock.release(); } catch (_) {}
      state.wakeLock = null;
    }
    if (state.clockTimer) clearInterval(state.clockTimer);
    clearSettings();
    // Clear invite params from URL without reload noise
    try {
      const u = new URL(window.location.href);
      u.search = '';
      history.replaceState({}, '', u.pathname);
    } catch (_) {}
    location.reload();
  }

  /* ---------- Boot ---------- */
  function boot() {
    // Register SW
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    initSetupUI();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
