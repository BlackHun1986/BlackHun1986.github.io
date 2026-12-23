/* Family Homecam WebRTC — PeerJS + SHA-256 + ExpressTURN (non-China)
 * Media: HOME initiates MediaConnection with camera stream; parent answers.
 */
(function (global) {
  'use strict';

  // ExpressTURN free account (EU/US/JP/SG etc — NOT Chinese). Verified relay candidate 2026-12-23.
  const EXPRESS_TURN_USER = "000000002113466944";
  const EXPRESS_TURN_PASS = "sclBJvTcZizf+3JcWhMhy/60SDc=";

  const DEFAULT_ICE = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:free.expressturn.com:3478' },
    {
      urls: [
        'turn:free.expressturn.com:3478',
        'turn:free.expressturn.com:3478?transport=udp',
        'turn:free.expressturn.com:3478?transport=tcp'
      ],
      username: EXPRESS_TURN_USER,
      credential: EXPRESS_TURN_PASS
    },
    {
      urls: [
        'turns:free.expressturn.com:443?transport=tcp',
        'turn:free.expressturn.com:443?transport=tcp'
      ],
      username: EXPRESS_TURN_USER,
      credential: EXPRESS_TURN_PASS
    }
  ];

  const PEER_HOST = '0.peerjs.com';
  const PEER_PORT = 443;
  const PEER_PATH = '/';
  const PEER_SECURE = true;
  const PEER_DEBUG = 1;

  /** Normalize family secret: trim, collapse spaces, NFC — keep case for Korean friendliness but strip zero-width */
  function normalizeSecret(code) {
    return String(code || '')
      .normalize('NFC')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .trim()
      .replace(/\s+/g, '');
  }

  async function sha256Hex(text) {
    const data = new TextEncoder().encode(text);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  async function homePeerId(secretCode) {
    const hash = await sha256Hex('woorijip-homecam-v1|' + normalizeSecret(secretCode));
    return 'woorijip-cam-' + hash.slice(0, 16) + '-home';
  }

  async function authToken(secretCode) {
    return sha256Hex('woorijip-auth-v1|' + normalizeSecret(secretCode));
  }

  function buildIceServers(customTurn) {
    const servers = DEFAULT_ICE.map((s) => {
      if (Array.isArray(s.urls)) return { urls: s.urls.slice(), username: s.username, credential: s.credential };
      return Object.assign({}, s);
    });
    if (customTurn && customTurn.url) {
      const entry = { urls: customTurn.url };
      if (customTurn.username) entry.username = customTurn.username;
      if (customTurn.credential) entry.credential = customTurn.credential;
      servers.push(entry);
    }
    return servers;
  }

  function makeSilentStream() {
    const stream = new MediaStream();
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return stream;
      const actx = new AC();
      const osc = actx.createOscillator();
      const gain = actx.createGain();
      gain.gain.value = 0.00001;
      osc.connect(gain);
      const dest = actx.createMediaStreamDestination();
      gain.connect(dest);
      osc.start();
      dest.stream.getAudioTracks().forEach((t) => {
        t.enabled = false;
        stream.addTrack(t);
      });
    } catch (_) {}
    return stream;
  }

  function iceTypeLabel(pc) {
    try {
      const statsWait = pc.getStats();
      return statsWait;
    } catch (_) {
      return null;
    }
  }

  class HomecamRTC {
    constructor(opts) {
      this.role = opts.role;
      this.secretCode = normalizeSecret(opts.secretCode);
      this.displayName = opts.displayName || (this.role === 'home' ? '집' : '가족');
      this.customTurn = opts.customTurn || null;
      this.onStatus = opts.onStatus || (() => {});
      this.onPeerEvent = opts.onPeerEvent || (() => {});
      this.onData = opts.onData || (() => {});
      this.onRemoteStream = opts.onRemoteStream || (() => {});
      this.onRemoteStreamGone = opts.onRemoteStreamGone || (() => {});
      this.onAuthFailed = opts.onAuthFailed || (() => {});
      this.onIceInfo = opts.onIceInfo || (() => {});

      this.peer = null;
      this.conn = null;
      this.call = null;
      this.localStream = null;
      this.answerStream = null;
      this.homeId = null;
      this.remotePeerId = null;
      this.token = null;
      this.authed = false;
      this.destroyed = false;
      this.reconnectTimer = null;
      this.heartbeatTimer = null;
      this.backoffMs = 1500;
      this.currentMode = 'idle';
      this.pendingMode = null;
      this._callSeq = 0;
      this._connectAttempt = 0;
      this.lastIce = { local: '', remote: '', pair: '' };
    }

    async init() {
      this.homeId = await homePeerId(this.secretCode);
      this.token = await authToken(this.secretCode);
      this.onStatus('step', '1. 신호 서버 연결 중…', { step: 1 });
      await this._openPeer();
    }

    async _openPeer() {
      if (this.destroyed) return;
      this._clearReconnect();

      const peerId = this.role === 'home' ? this.homeId : undefined;
      const iceServers = buildIceServers(this.customTurn);

      try {
        if (this.peer) {
          try { this.peer.destroy(); } catch (_) {}
          this.peer = null;
        }

        this.peer = new Peer(peerId, {
          host: PEER_HOST,
          port: PEER_PORT,
          path: PEER_PATH,
          secure: PEER_SECURE,
          debug: PEER_DEBUG,
          config: {
            iceServers,
            sdpSemantics: 'unified-plan',
            iceTransportPolicy: 'all'
          },
          pingInterval: 5000
        });

        this.peer.on('open', (id) => {
          this.backoffMs = 1500;
          this.onStatus('online', this.role === 'home'
            ? '🟢 집 카메라 대기 중 · 밖에서 언제든 볼 수 있어요'
            : '1. 신호 서버 연결됨', { step: 1 });
          this.onPeerEvent('open', { id });
          if (this.role === 'parent') this._connectToHome();
        });

        this.peer.on('error', (err) => {
          const type = err && err.type;
          let hint = '연결 오류: ' + (type || (err && err.message) || 'unknown');
          if (type === 'peer-unavailable') {
            hint = '집 노트북을 찾지 못했어요. 노트북에서 집 모드가 켜져 있는지·비밀코드가 같은지 확인해 주세요';
          } else if (type === 'network' || type === 'socket-error' || type === 'socket-closed') {
            hint = '인터넷 또는 신호 서버 연결이 불안정해요. 다시 시도하는 중…';
          } else if (type === 'unavailable-id' && this.role === 'home') {
            hint = '다른 기기가 이미 집 노트북으로 연결되어 있어요. 그 탭을 닫고 다시 시작해 주세요';
          } else if (type === 'browser-incompatible') {
            hint = '이 브라우저는 영상통화를 지원하지 않아요. Chrome/Safari 최신 버전을 써 주세요';
          }
          this.onStatus('error', hint, { type });
          this.onPeerEvent('error', { type, message: err && err.message });
          if (type === 'peer-unavailable' || type === 'network' || type === 'server-error' ||
              type === 'socket-error' || type === 'socket-closed') {
            this._scheduleReconnect();
          }
        });

        this.peer.on('disconnected', () => {
          this.onStatus('reconnecting', '신호 서버가 잠시 끊겼어요 · 다시 연결 중…');
          if (!this.destroyed) {
            try { this.peer.reconnect(); } catch (_) { this._scheduleReconnect(); }
          }
        });

        this.peer.on('close', () => {
          this.onStatus('offline', '신호 서버 연결이 끝났어요');
          if (!this.destroyed) this._scheduleReconnect();
        });

        if (this.role === 'home') {
          this.peer.on('connection', (conn) => this._acceptDataConn(conn));
        } else {
          this.peer.on('call', (call) => this._parentAnswerCall(call));
        }
      } catch (e) {
        this.onStatus('error', 'Peer 생성 실패: ' + e.message);
        this._scheduleReconnect();
      }
    }

    _scheduleReconnect() {
      if (this.destroyed || this.reconnectTimer) return;
      const wait = Math.min(this.backoffMs, 20000);
      this.backoffMs = Math.min(this.backoffMs * 1.6, 20000);
      this.onStatus('reconnecting', Math.round(wait / 1000) + '초 후 다시 연결…');
      this.reconnectTimer = setTimeout(() => {
        this.reconnectTimer = null;
        this._openPeer();
      }, wait);
    }

    _clearReconnect() {
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
    }

    _acceptDataConn(conn) {
      if (this.conn && this.conn.open) {
        try { conn.close(); } catch (_) {}
        return;
      }
      this.conn = conn;
      this.remotePeerId = conn.peer;
      this.authed = false;
      this._wireDataConn(conn);
    }

    _connectToHome() {
      if (!this.peer || !this.peer.open) return;
      try {
        if (this.conn) {
          try { this.conn.close(); } catch (_) {}
          this.conn = null;
        }
        this.authed = false;
        this._connectAttempt += 1;
        this.onStatus('step', '2. 우리집 노트북 찾는 중…', { step: 2, attempt: this._connectAttempt });
        // JSON serialization: more reliable on mobile WebViews than default binary
        const conn = this.peer.connect(this.homeId, {
          reliable: true,
          serialization: 'json',
          metadata: { role: 'parent', name: this.displayName }
        });
        this.conn = conn;
        this.remotePeerId = this.homeId;
        this._wireDataConn(conn);

        // Extra timeout if home never answers data channel
        const attempt = this._connectAttempt;
        setTimeout(() => {
          if (this.destroyed || attempt !== this._connectAttempt) return;
          if (!this.authed) {
            this.onStatus('error', '집 노트북이 응답하지 않아요. 노트북 화면이 켜져 있고 집 모드인지 확인해 주세요');
            try { if (this.conn) this.conn.close(); } catch (_) {}
            this._scheduleReconnect();
          }
        }, 18000);
      } catch (e) {
        this.onStatus('error', '연결 시도 실패: ' + e.message);
        this._scheduleReconnect();
      }
    }

    _wireDataConn(conn) {
      conn.on('open', () => {
        this.onStatus('step', '3. 보안 확인 중…', { step: 3 });
        this.send({ type: 'auth', token: this.token, name: this.displayName, role: this.role });
        this._startHeartbeat();
      });

      conn.on('data', (raw) => {
        let msg = raw;
        try { if (typeof raw === 'string') msg = JSON.parse(raw); } catch (_) { return; }
        if (!msg || typeof msg !== 'object') return;

        if (msg.type === 'auth') {
          if (msg.token === this.token) {
            this.authed = true;
            this.remotePeerId = conn.peer;
            this.onStatus('ready', this.role === 'home' ? '가족 연결됨' : '집 노트북 연결됨', { step: 3 });
            this.onPeerEvent('authed', { name: msg.name, role: msg.role, peerId: conn.peer });
            this.send({ type: 'auth-ok', name: this.displayName, role: this.role });
            if (this.role === 'parent' && this.pendingMode) {
              const mode = this.pendingMode;
              this.pendingMode = null;
              this.startWatch(mode);
            }
          } else {
            this.authed = false;
            this.onAuthFailed();
            this.onStatus('error', '비밀코드가 달라요. 집 노트북과 같은 가족 비밀코드를 입력해 주세요');
            try { conn.close(); } catch (_) {}
          }
          return;
        }

        if (msg.type === 'auth-ok') {
          this.authed = true;
          this.remotePeerId = conn.peer;
          this.onStatus('ready', this.role === 'home' ? '가족 연결됨' : '집 노트북 연결됨', { step: 3 });
          this.onPeerEvent('authed', { name: msg.name, role: msg.role, peerId: conn.peer });
          return;
        }

        if (msg.type === 'ping') { this.send({ type: 'pong', t: msg.t }); return; }
        if (msg.type === 'pong') return;

        if (!this.authed) return;

        if (this.role === 'home' && msg.type === 'mode') {
          this._homeHandleMode(msg);
        }

        this.onData(msg);
      });

      conn.on('close', () => {
        this.authed = false;
        this._stopHeartbeat();
        this._closeCall();
        this.onPeerEvent('data-close', {});
        if (this.role === 'parent' && !this.destroyed) {
          this.onStatus('reconnecting', '집 노트북 재연결 중…');
          setTimeout(() => this._connectToHome(), 1500);
        } else if (this.role === 'home') {
          this.currentMode = 'idle';
          this.onStatus('online', '🟢 집 카메라 대기 중 · 밖에서 언제든 볼 수 있어요');
          this.onPeerEvent('parent-gone', {});
          this.onRemoteStreamGone();
        }
      });

      conn.on('error', (err) => {
        this.onPeerEvent('data-error', { message: err && err.message });
      });
    }

    _startHeartbeat() {
      this._stopHeartbeat();
      this.heartbeatTimer = setInterval(() => {
        this.send({ type: 'ping', t: Date.now() });
      }, 8000);
    }

    _stopHeartbeat() {
      if (this.heartbeatTimer) {
        clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
    }

    send(obj) {
      if (!this.conn || !this.conn.open) return false;
      try { this.conn.send(obj); return true; } catch (_) { return false; }
    }

    async setLocalStream(stream) {
      this.localStream = stream;
      if (this.call && this.call.peerConnection && stream) {
        const senders = this.call.peerConnection.getSenders();
        const videoTrack = stream.getVideoTracks()[0];
        const audioTrack = stream.getAudioTracks()[0];
        for (const sender of senders) {
          if (sender.track && sender.track.kind === 'video' && videoTrack) {
            try { await sender.replaceTrack(videoTrack); } catch (_) {}
          }
          if (sender.track && sender.track.kind === 'audio' && audioTrack) {
            try { await sender.replaceTrack(audioTrack); } catch (_) {}
          }
        }
      }
    }

    _homeHandleMode(msg) {
      const mode = msg.mode || 'idle';
      this.currentMode = mode;
      if (mode === 'idle') {
        this._closeCall();
        return;
      }
      this._homeStartCall(mode);
    }

    _attachIceWatch(call, label) {
      try {
        const pc = call.peerConnection;
        if (!pc) return;
        const report = () => {
          const state = pc.iceConnectionState || pc.connectionState;
          this.onIceInfo({ label, state, iceGathering: pc.iceGatheringState });
          if (state === 'failed') {
            this.onStatus('error', '영상 통로(ICE) 연결에 실패했어요. 방화벽이거나 다른 망일 수 있어요 · TURN 중계로 다시 시도 중…');
          } else if (state === 'checking' || state === 'connecting') {
            this.onStatus('step', '4. 영상 통로 연결 중…', { step: 4, state });
          } else if (state === 'connected' || state === 'completed') {
            this._detectRelay(pc);
          }
        };
        pc.addEventListener('iceconnectionstatechange', report);
        pc.addEventListener('connectionstatechange', report);
        report();
      } catch (_) {}
    }

    async _detectRelay(pc) {
      try {
        const stats = await pc.getStats();
        let pairType = 'direct';
        stats.forEach((r) => {
          if (r.type === 'candidate-pair' && r.state === 'succeeded') {
            const local = stats.get(r.localCandidateId);
            const remote = stats.get(r.remoteCandidateId);
            if ((local && local.candidateType === 'relay') || (remote && remote.candidateType === 'relay')) {
              pairType = 'relay';
            }
          }
        });
        this.lastIce.pair = pairType;
        this.onIceInfo({ pair: pairType });
        if (this.role === 'parent') {
          this.onStatus('ready', pairType === 'relay'
            ? '연결됨 · 중계(TURN) 경로'
            : '연결됨 · 직접(P2P) 경로', { step: 4, pair: pairType });
        }
      } catch (_) {}
    }

    _homeStartCall(mode) {
      if (!this.peer || !this.peer.open || !this.remotePeerId) return;
      if (!this.localStream || this.localStream.getVideoTracks().length === 0) {
        this.onStatus('error', '집 카메라가 아직 준비되지 않았어요. 카메라 권한을 허용해 주세요');
        return;
      }
      this._closeCall(true);
      const seq = ++this._callSeq;
      try {
        const call = this.peer.call(this.remotePeerId, this.localStream, {
          metadata: { mode: mode, name: '집', seq: seq }
        });
        this.call = call;
        this._attachIceWatch(call, 'home-out');
        call.on('stream', (remote) => {
          if (seq !== this._callSeq) return;
          this.onRemoteStream(remote);
        });
        call.on('close', () => {
          if (seq !== this._callSeq) return;
          this.call = null;
          this.onRemoteStreamGone();
        });
        call.on('error', () => {
          if (seq !== this._callSeq) return;
          this.call = null;
          this.onRemoteStreamGone();
        });
      } catch (e) {
        this.onStatus('error', '영상 송출 실패: ' + e.message);
      }
    }

    async _buildParentAnswerStream(mode) {
      if (this.answerStream) {
        this.answerStream.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} });
        this.answerStream = null;
      }
      if (mode === 'talk') {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        this.answerStream = s;
        this.localStream = s;
        return s;
      }
      if (mode === 'video') {
        const s = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
        });
        this.answerStream = s;
        this.localStream = s;
        return s;
      }
      const silent = makeSilentStream();
      this.answerStream = silent;
      this.localStream = null;
      return silent;
    }

    async _parentAnswerCall(call) {
      const meta = (call && call.metadata) || {};
      const mode = meta.mode || this.currentMode || 'cctv';
      let answerStream;
      try {
        answerStream = await this._buildParentAnswerStream(mode);
      } catch (e) {
        this.onStatus('error', '카메라/마이크 권한을 허용해 주세요');
        try { call.close(); } catch (_) {}
        return;
      }
      this._closeCall(true);
      this.call = call;
      const seq = ++this._callSeq;
      this.onStatus('step', '4. 영상 통로 연결 중…', { step: 4, mode });
      call.answer(answerStream || makeSilentStream());
      this._attachIceWatch(call, 'parent-in');
      call.on('stream', (remote) => {
        if (seq !== this._callSeq) return;
        this.onRemoteStream(remote);
        const label = mode === 'cctv' ? '조용히 보는 중' : (mode === 'talk' ? '말 걸기 중' : '영상통화 중');
        this.onStatus('ready', label, { step: 4, mode });
      });
      call.on('close', () => {
        if (seq !== this._callSeq) return;
        this.call = null;
        this.onRemoteStreamGone();
      });
      call.on('error', () => {
        if (seq !== this._callSeq) return;
        this.call = null;
        this.onRemoteStreamGone();
      });
    }

    async startWatch(mode) {
      if (this.role !== 'parent') return;
      this.pendingMode = null;
      this.currentMode = mode;

      if (!this.authed || !this.peer || !this.peer.open) {
        this.pendingMode = mode;
        this.onStatus('connecting', '집 노트북 연결을 기다리는 중…');
        return;
      }

      try {
        await this._buildParentAnswerStream(mode);
      } catch (e) {
        this.onStatus('error', '카메라/마이크 권한을 허용해 주세요');
        throw e;
      }

      this.onStatus('step', '4. 영상 통로 요청 중…', { step: 4, mode });
      this.send({ type: 'mode', mode: mode, name: this.displayName });
    }

    async switchMode(mode) {
      if (this.role !== 'parent') return;
      await this.startWatch(mode);
    }

    async switchCamera() {
      if (!this.localStream) return null;
      const videoTrack = this.localStream.getVideoTracks()[0];
      if (!videoTrack) return null;
      const current = videoTrack.getSettings().facingMode || 'user';
      const next = current === 'environment' ? 'user' : 'environment';
      const fresh = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: { facingMode: { ideal: next }, width: { ideal: 640 }, height: { ideal: 480 } }
      });
      const newVideo = fresh.getVideoTracks()[0];
      const newAudio = fresh.getAudioTracks()[0];
      if (this.call && this.call.peerConnection) {
        for (const sender of this.call.peerConnection.getSenders()) {
          if (sender.track && sender.track.kind === 'video' && newVideo) await sender.replaceTrack(newVideo);
          if (sender.track && sender.track.kind === 'audio' && newAudio) await sender.replaceTrack(newAudio);
        }
      }
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = fresh;
      this.answerStream = fresh;
      return fresh;
    }

    _closeCall(silent) {
      this._callSeq++;
      if (this.call) {
        try { this.call.close(); } catch (_) {}
        this.call = null;
      }
      if (!silent) this.onRemoteStreamGone();
    }

    hangUp() {
      this.currentMode = 'idle';
      this.pendingMode = null;
      this._closeCall();
      if (this.answerStream) {
        this.answerStream.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} });
        this.answerStream = null;
      }
      if (this.localStream && this.role === 'parent') {
        this.localStream.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} });
        this.localStream = null;
      }
      this.send({ type: 'mode', mode: 'idle', name: this.displayName });
      if (this.role === 'parent') this.onStatus('ready', '집 노트북 연결됨');
    }

    destroy() {
      this.destroyed = true;
      this._clearReconnect();
      this._stopHeartbeat();
      this._closeCall(true);
      try { if (this.conn) this.conn.close(); } catch (_) {}
      try { if (this.peer) this.peer.destroy(); } catch (_) {}
      if (this.answerStream) {
        this.answerStream.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} });
        this.answerStream = null;
      }
      if (this.localStream && this.role === 'parent') {
        this.localStream.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} });
        this.localStream = null;
      }
    }
  }

  global.HomecamRTC = HomecamRTC;
  global.HomecamCrypto = { sha256Hex, homePeerId, authToken, normalizeSecret };
})(window);
