/* Family Homecam WebRTC Layer — PeerJS + SHA-256 secret + DataChannel auth
 * Media model: HOME always initiates the MediaConnection (camera server).
 * Parent answers with cctv/talk/video local tracks as needed.
 */
(function (global) {
  'use strict';

  const DEFAULT_ICE = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ];

  const PEER_HOST = '0.peerjs.com';
  const PEER_PORT = 443;
  const PEER_PATH = '/';
  const PEER_SECURE = true;
  const PEER_DEBUG = 1;

  async function sha256Hex(text) {
    const data = new TextEncoder().encode(text);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  async function homePeerId(secretCode) {
    const hash = await sha256Hex('woorijip-homecam-v1|' + secretCode.trim());
    return 'woorijip-cam-' + hash.slice(0, 16) + '-home';
  }

  async function authToken(secretCode) {
    return sha256Hex('woorijip-auth-v1|' + secretCode.trim());
  }

  function buildIceServers(customTurn) {
    const servers = DEFAULT_ICE.slice();
    if (customTurn && customTurn.url) {
      const entry = { urls: customTurn.url };
      if (customTurn.username) entry.username = customTurn.username;
      if (customTurn.credential) entry.credential = customTurn.credential;
      servers.push(entry);
    }
    return servers;
  }

  /** Tiny silent MediaStream so PeerJS answer() always has something to negotiate */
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

  class HomecamRTC {
    constructor(opts) {
      this.role = opts.role; // 'home' | 'parent'
      this.secretCode = opts.secretCode;
      this.displayName = opts.displayName || (this.role === 'home' ? '집' : '가족');
      this.customTurn = opts.customTurn || null;
      this.onStatus = opts.onStatus || (() => {});
      this.onPeerEvent = opts.onPeerEvent || (() => {});
      this.onData = opts.onData || (() => {});
      this.onRemoteStream = opts.onRemoteStream || (() => {});
      this.onRemoteStreamGone = opts.onRemoteStreamGone || (() => {});
      this.onAuthFailed = opts.onAuthFailed || (() => {});

      this.peer = null;
      this.conn = null;
      this.call = null;
      this.localStream = null;       // media we send (home cam, or parent talk/video)
      this.answerStream = null;     // parent-side stream used to answer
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
    }

    async init() {
      this.homeId = await homePeerId(this.secretCode);
      this.token = await authToken(this.secretCode);
      this.onStatus('connecting', '시그널링 서버에 연결 중…');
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
          config: { iceServers },
          pingInterval: 5000
        });

        this.peer.on('open', (id) => {
          this.backoffMs = 1500;
          this.onStatus('online', this.role === 'home' ? '집 카메라 대기 중' : '시그널링 연결됨');
          this.onPeerEvent('open', { id });
          if (this.role === 'parent') this._connectToHome();
        });

        this.peer.on('error', (err) => {
          const type = err && err.type;
          this.onStatus('error', '연결 오류: ' + (type || (err && err.message) || 'unknown'));
          this.onPeerEvent('error', { type, message: err && err.message });
          if (type === 'peer-unavailable' || type === 'network' || type === 'server-error' ||
              type === 'socket-error' || type === 'socket-closed') {
            this._scheduleReconnect();
          }
          if (type === 'unavailable-id' && this.role === 'home') {
            this.onStatus('error', '다른 기기가 이미 집 노트북으로 연결되어 있어요');
          }
        });

        this.peer.on('disconnected', () => {
          this.onStatus('reconnecting', '시그널링 재연결 중…');
          if (!this.destroyed) {
            try { this.peer.reconnect(); } catch (_) { this._scheduleReconnect(); }
          }
        });

        this.peer.on('close', () => {
          this.onStatus('offline', '시그널링 끊김');
          if (!this.destroyed) this._scheduleReconnect();
        });

        if (this.role === 'home') {
          this.peer.on('connection', (conn) => this._acceptDataConn(conn));
          // Home does not expect inbound media calls
        } else {
          // Parent answers media calls initiated by home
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

    /* ---------- DataChannel ---------- */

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
        this.onStatus('connecting', '집 노트북에 연결 중…');
        const conn = this.peer.connect(this.homeId, {
          reliable: true,
          metadata: { role: 'parent', name: this.displayName }
        });
        this.conn = conn;
        this.remotePeerId = this.homeId;
        this._wireDataConn(conn);
      } catch (e) {
        this.onStatus('error', '연결 시도 실패: ' + e.message);
        this._scheduleReconnect();
      }
    }

    _wireDataConn(conn) {
      conn.on('open', () => {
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
            this.onStatus('ready', this.role === 'home' ? '가족 연결됨' : '집 노트북 연결됨');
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
            try { conn.close(); } catch (_) {}
          }
          return;
        }

        if (msg.type === 'auth-ok') {
          this.authed = true;
          this.remotePeerId = conn.peer;
          this.onStatus('ready', this.role === 'home' ? '가족 연결됨' : '집 노트북 연결됨');
          this.onPeerEvent('authed', { name: msg.name, role: msg.role, peerId: conn.peer });
          return;
        }

        if (msg.type === 'ping') { this.send({ type: 'pong', t: msg.t }); return; }
        if (msg.type === 'pong') return;

        if (!this.authed) return;

        // Home reacts to mode changes by (re)starting outbound media call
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
          this.onStatus('online', '집 카메라 대기 중');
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

    /* ---------- HOME media (outbound call) ---------- */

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
      // cctv / talk / video → start or restart outbound call to parent
      this._homeStartCall(mode);
    }

    _homeStartCall(mode) {
      if (!this.peer || !this.peer.open || !this.remotePeerId) return;
      if (!this.localStream) {
        this.onStatus('error', '집 카메라가 아직 준비되지 않았어요');
        return;
      }
      this._closeCall(true);
      const seq = ++this._callSeq;
      try {
        const call = this.peer.call(this.remotePeerId, this.localStream, {
          metadata: { mode: mode, name: '집', seq: seq }
        });
        this.call = call;
        call.on('stream', (remote) => {
          if (seq !== this._callSeq) return;
          // Parent's talk/video stream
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

    /* ---------- PARENT media (answer + request mode) ---------- */

    async _buildParentAnswerStream(mode) {
      // Stop previous answer tracks
      if (this.answerStream) {
        this.answerStream.getTracks().forEach((t) => {
          try { t.stop(); } catch (_) {}
        });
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
      // cctv — silent placeholder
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
      call.answer(answerStream || makeSilentStream());
      call.on('stream', (remote) => {
        if (seq !== this._callSeq) return;
        this.onRemoteStream(remote);
        const label = mode === 'cctv' ? '조용히 보는 중' : (mode === 'talk' ? '말 걸기 중' : '영상통화 중');
        this.onStatus('ready', label);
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

    /**
     * Parent requests a watch mode. Home will initiate the media call.
     * mode: 'cctv' | 'talk' | 'video'
     */
    async startWatch(mode) {
      if (this.role !== 'parent') return;
      this.pendingMode = null;
      this.currentMode = mode;

      if (!this.authed || !this.peer || !this.peer.open) {
        this.pendingMode = mode;
        this.onStatus('connecting', '집 노트북 연결을 기다리는 중…');
        return;
      }

      // Pre-acquire media for talk/video so answer is fast when home calls
      try {
        await this._buildParentAnswerStream(mode);
      } catch (e) {
        this.onStatus('error', '카메라/마이크 권한을 허용해 주세요');
        throw e;
      }

      this.send({ type: 'mode', mode: mode, name: this.displayName });
      this.onStatus('connecting', mode === 'cctv' ? '조용히 보기 연결 중…' : '통화 연결 중…');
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
      try {
        const fresh = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: { facingMode: { ideal: next }, width: { ideal: 640 }, height: { ideal: 480 } }
        });
        const newVideo = fresh.getVideoTracks()[0];
        const newAudio = fresh.getAudioTracks()[0];
        if (this.call && this.call.peerConnection) {
          for (const sender of this.call.peerConnection.getSenders()) {
            if (sender.track && sender.track.kind === 'video' && newVideo) {
              await sender.replaceTrack(newVideo);
            }
            if (sender.track && sender.track.kind === 'audio' && newAudio) {
              await sender.replaceTrack(newAudio);
            }
          }
        }
        this.localStream.getTracks().forEach((t) => t.stop());
        this.localStream = fresh;
        this.answerStream = fresh;
        return fresh;
      } catch (e) {
        throw e;
      }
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
  global.HomecamCrypto = { sha256Hex, homePeerId, authToken };
})(window);
