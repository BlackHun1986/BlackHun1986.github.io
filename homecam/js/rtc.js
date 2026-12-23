/* Family Homecam WebRTC — native RTCPeerConnection + dual non-China signaling
 * Signaling: ntfy.sh (DE) + HiveMQ MQTT WSS (EU) in parallel, first-wins + dedupe
 * Media: HOME creates offer with camera; parent answers (silent/audio/av)
 * No PeerJS / no Chinese brokers
 */
(function (global) {
  'use strict';

  const EXPRESS_TURN_USER = '000000002113466944';
  const EXPRESS_TURN_PASS = 'sclBJvTcZizf+3JcWhMhy/60SDc=';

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
    }
  ];

  const NTFY_BASE = 'https://ntfy.sh';
  const NTFY_WS = 'wss://ntfy.sh';
  const MQTT_URL = 'wss://broker.hivemq.com:8884/mqtt';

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

  async function roomId(secretCode) {
    return sha256Hex('woorijip-homecam-v2|' + normalizeSecret(secretCode));
  }

  async function authToken(secretCode) {
    return sha256Hex('woorijip-auth-v2|' + normalizeSecret(secretCode));
  }

  // Back-compat aliases used by app invite helpers
  async function homePeerId(secretCode) {
    const hash = await roomId(secretCode);
    return 'woorijip-cam-' + hash.slice(0, 16) + '-home';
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

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

  /* ---------- Minimal MQTT over WebSocket (MQTT 3.1.1) ---------- */
  function mqttEncStr(bytes) {
    const b = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
    const out = new Uint8Array(2 + b.length);
    out[0] = (b.length >> 8) & 0xff;
    out[1] = b.length & 0xff;
    out.set(b, 2);
    return out;
  }
  function mqttRemLen(n) {
    const bytes = [];
    do {
      let d = n % 128;
      n = Math.floor(n / 128);
      if (n > 0) d |= 0x80;
      bytes.push(d);
    } while (n > 0);
    return Uint8Array.from(bytes);
  }
  function mqttPkt(typeFlags, vh) {
    const rl = mqttRemLen(vh.length);
    const out = new Uint8Array(1 + rl.length + vh.length);
    out[0] = typeFlags;
    out.set(rl, 1);
    out.set(vh, 1 + rl.length);
    return out;
  }
  function mqttParsePublish(buf) {
    let i = 1;
    let mul = 1;
    let rem = 0;
    while (i < buf.length) {
      const byte = buf[i++];
      rem += (byte & 127) * mul;
      if ((byte & 128) === 0) break;
      mul *= 128;
    }
    if (i + 2 > buf.length) return null;
    const tlen = (buf[i] << 8) | buf[i + 1];
    i += 2;
    if (i + tlen > buf.length) return null;
    const topic = new TextDecoder().decode(buf.subarray(i, i + tlen));
    i += tlen;
    const qos = (buf[0] >> 1) & 0x03;
    if (qos > 0) i += 2;
    const payload = new TextDecoder().decode(buf.subarray(i));
    return { topic, payload };
  }

  class DualSignal {
    constructor(opts) {
      this.topic = opts.topic;
      this.mqttTopic = opts.mqttTopic;
      this.onMessage = opts.onMessage || (() => {});
      this.onStatus = opts.onStatus || (() => {});
      this.clientId = opts.clientId;
      this.destroyed = false;
      this.ntfyWs = null;
      this.mqttWs = null;
      this.ntfyOk = false;
      this.mqttOk = false;
      this.seen = new Map();
      this.reconnectTimers = [];
      this.pingTimer = null;
      this.anyConnected = false;
    }

    start() {
      this._connectNtfy();
      this._connectMqtt();
      this.pingTimer = setInterval(() => this._keepalive(), 25000);
    }

    destroy() {
      this.destroyed = true;
      this.reconnectTimers.forEach((t) => clearTimeout(t));
      this.reconnectTimers = [];
      if (this.pingTimer) clearInterval(this.pingTimer);
      try { if (this.ntfyWs) this.ntfyWs.close(); } catch (_) {}
      try { if (this.mqttWs) this.mqttWs.close(); } catch (_) {}
      this.ntfyWs = null;
      this.mqttWs = null;
    }

    _markConnected(which) {
      if (which === 'ntfy') this.ntfyOk = true;
      if (which === 'mqtt') this.mqttOk = true;
      if (!this.anyConnected && (this.ntfyOk || this.mqttOk)) {
        this.anyConnected = true;
        this.onStatus('online', which);
      }
    }

    _markDown(which) {
      if (which === 'ntfy') this.ntfyOk = false;
      if (which === 'mqtt') this.mqttOk = false;
      if (!this.ntfyOk && !this.mqttOk) {
        this.anyConnected = false;
        this.onStatus('offline');
      }
    }

    _schedule(fn, ms) {
      if (this.destroyed) return;
      const t = setTimeout(fn, ms);
      this.reconnectTimers.push(t);
    }

    _connectNtfy() {
      if (this.destroyed) return;
      try {
        const ws = new WebSocket(NTFY_WS + '/' + this.topic + '/ws');
        this.ntfyWs = ws;
        ws.onopen = () => this._markConnected('ntfy');
        ws.onmessage = (ev) => {
          try {
            const j = JSON.parse(String(ev.data));
            if (j.event === 'message' && j.message) this._ingest(j.message, 'ntfy');
          } catch (_) {}
        };
        ws.onclose = () => {
          this._markDown('ntfy');
          this._schedule(() => this._connectNtfy(), 1500);
        };
        ws.onerror = () => {};
      } catch (_) {
        this._schedule(() => this._connectNtfy(), 2500);
      }
    }

    _connectMqtt() {
      if (this.destroyed) return;
      try {
        const ws = new WebSocket(MQTT_URL, 'mqtt');
        ws.binaryType = 'arraybuffer';
        this.mqttWs = ws;
        ws.onopen = () => {
          const proto = mqttEncStr('MQTT');
          const flags = new Uint8Array([0x04, 0x02, 0x00, 0x3c]);
          const cid = mqttEncStr(this.clientId.slice(0, 20));
          const vh = new Uint8Array(proto.length + flags.length + cid.length);
          vh.set(proto, 0);
          vh.set(flags, proto.length);
          vh.set(cid, proto.length + flags.length);
          ws.send(mqttPkt(0x10, vh));
        };
        ws.onmessage = (ev) => {
          const buf = new Uint8Array(ev.data);
          const type = buf[0] >> 4;
          if (type === 2) {
            // SUBSCRIBE
            const tb = mqttEncStr(this.mqttTopic);
            const sub = new Uint8Array(2 + tb.length + 1);
            sub[0] = 0;
            sub[1] = 1;
            sub.set(tb, 2);
            sub[2 + tb.length] = 0;
            ws.send(mqttPkt(0x82, sub));
            this._markConnected('mqtt');
          } else if (type === 3) {
            const pub = mqttParsePublish(buf);
            if (pub && pub.payload) this._ingest(pub.payload, 'mqtt');
          } else if (type === 13) {
            // PINGRESP
          }
        };
        ws.onclose = () => {
          this._markDown('mqtt');
          this._schedule(() => this._connectMqtt(), 2000);
        };
        ws.onerror = () => {};
      } catch (_) {
        this._schedule(() => this._connectMqtt(), 3000);
      }
    }

    _keepalive() {
      try {
        if (this.mqttWs && this.mqttWs.readyState === 1) {
          this.mqttWs.send(mqttPkt(0xc0, new Uint8Array(0)));
        }
      } catch (_) {}
    }

    _ingest(raw, via) {
      let msg;
      try {
        msg = typeof raw === 'string' ? JSON.parse(raw) : raw;
      } catch (_) {
        return;
      }
      if (!msg || typeof msg !== 'object' || !msg.id) return;
      if (this.seen.has(msg.id)) return;
      this.seen.set(msg.id, Date.now());
      if (this.seen.size > 200) {
        const cutoff = Date.now() - 120000;
        for (const [k, t] of this.seen) if (t < cutoff) this.seen.delete(k);
      }
      this.onMessage(msg, via);
    }

    async publish(obj) {
      const body = JSON.stringify(obj);
      let ok = false;
      // Primary: MQTT WSS publish (reliable, no CORS)
      try {
        if (this.mqttWs && this.mqttWs.readyState === 1) {
          const tb = mqttEncStr(this.mqttTopic);
          const payload = new TextEncoder().encode(body);
          const pub = new Uint8Array(tb.length + payload.length);
          pub.set(tb, 0);
          pub.set(payload, tb.length);
          this.mqttWs.send(mqttPkt(0x30, pub));
          ok = true;
        }
      } catch (_) {}
      // Secondary: ntfy POST (CORS * on github.io; may fail on some origins — silent)
      if (!ok || this.ntfyOk) {
        try {
          const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
          const t = ctrl ? setTimeout(() => ctrl.abort(), 4000) : null;
          const r = await fetch(NTFY_BASE + '/' + this.topic, {
            method: 'POST',
            body,
            headers: { 'Content-Type': 'text/plain' },
            signal: ctrl ? ctrl.signal : undefined,
            mode: 'cors'
          });
          if (t) clearTimeout(t);
          if (r && r.ok) ok = true;
        } catch (_) {}
      }
      return ok;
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

      this.signal = null;
      this.pc = null;
      this.localStream = null;
      this.answerStream = null;
      this.roomHash = null;
      this.token = null;
      this.selfId = uid();
      this.remoteId = null;
      this.authed = false;
      this.destroyed = false;
      this.reconnectTimer = null;
      this.heartbeatTimer = null;
      this.currentMode = 'idle';
      this.pendingMode = null;
      this._callSeq = 0;
      this._makingOffer = false;
      this._ignoreOffer = false;
      this.lastIce = { pair: '' };
      this.polite = this.role === 'parent'; // parent is polite peer
      this._signalOnline = false;
      this._presenceTimer = null;
      this._parentWatchdog = null;
      this._pendingIce = [];
      this._remoteStream = null;
      this._answerMode = null;
      this._forceRelay = false;
      this._relayRetried = false;
      this._mediaWatchTimer = null;
    }

    async init() {
      this.roomHash = await roomId(this.secretCode);
      this.token = await authToken(this.secretCode);
      this.onStatus('step', '1. 신호 서버 연결 중…', { step: 1 });
      await this._openSignal();
    }

    async _openSignal() {
      if (this.destroyed) return;
      if (this.signal) {
        try { this.signal.destroy(); } catch (_) {}
        this.signal = null;
      }
      const short = this.roomHash.slice(0, 32);
      const topic = 'hc' + short;
      const mqttTopic = 'woorijip/homecam/' + short + '/s';
      this.signal = new DualSignal({
        topic,
        mqttTopic,
        clientId: 'hc' + this.selfId.slice(0, 12),
        onStatus: (kind, via) => {
          if (kind === 'online') {
            this._signalOnline = true;
            this.onStatus(
              'online',
              this.role === 'home'
                ? '🟢 집 카메라 대기 중 · 밖에서 언제든 볼 수 있어요'
                : '1. 신호 서버 연결됨',
              { step: 1, via }
            );
            this.onPeerEvent('open', { id: this.selfId, via });
            this._announce();
            if (this.role === 'parent') this._parentSeekHome();
          } else if (kind === 'offline') {
            this._signalOnline = false;
            this.onStatus('reconnecting', '신호 서버가 잠시 끊겼어요 · 다시 연결 중…');
          }
        },
        onMessage: (msg) => this._onSignal(msg)
      });
      this.signal.start();
      this._startHeartbeat();
      // presence beep
      this._presenceTimer = setInterval(() => {
        if (this.destroyed || !this._signalOnline) return;
        this._publish({ type: 'presence', role: this.role, name: this.displayName });
      }, 12000);
    }

    _announce() {
      this._publish({ type: 'presence', role: this.role, name: this.displayName });
      if (this.role === 'home') {
        this._publish({ type: 'home-ready', name: this.displayName });
      }
    }

    _parentSeekHome() {
      this.onStatus('step', '2. 우리집 노트북 찾는 중…', { step: 2 });
      this._publish({ type: 'hello', role: 'parent', name: this.displayName });
      if (this._parentWatchdog) clearTimeout(this._parentWatchdog);
      this._parentWatchdog = setTimeout(() => {
        if (this.destroyed || this.authed) return;
        this.onStatus('error', '집 노트북이 응답하지 않아요. 노트북 화면이 켜져 있고 집 모드인지 확인해 주세요');
        // keep seeking
        this._publish({ type: 'hello', role: 'parent', name: this.displayName });
      }, 18000);
    }

    _publish(fields) {
      if (!this.signal) return Promise.resolve(false);
      const msg = Object.assign(
        {
          id: uid(),
          from: this.selfId,
          role: this.role,
          token: this.token,
          ts: Date.now()
        },
        fields
      );
      // targeted
      if (this.remoteId && !msg.to) {
        if (fields.type === 'offer' || fields.type === 'answer' || fields.type === 'ice' ||
            fields.type === 'auth-ok' || fields.type === 'auth-fail') {
          msg.to = this.remoteId;
        }
      }
      return this.signal.publish(msg);
    }

    send(obj) {
      // app-level data (sticker/frame/draw/mode) over signaling
      if (!obj || typeof obj !== 'object') return false;
      const type = obj.type;
      if (type === 'mode' || type === 'sticker' || type === 'frame' || type === 'draw' ||
          type === 'ping' || type === 'pong' || type === 'auth' || type === 'auth-ok') {
        this._publish(Object.assign({}, obj, { app: true }));
        return true;
      }
      this._publish(Object.assign({ app: true }, obj));
      return true;
    }

    _onSignal(msg) {
      if (!msg || msg.from === this.selfId) return;
      if (msg.to && msg.to !== this.selfId) return;
      if (msg.token && msg.token !== this.token) {
        // only reject auth-like / media signaling with wrong token
        if (msg.type === 'auth' || msg.type === 'offer' || msg.type === 'answer' || msg.type === 'ice' || msg.type === 'hello') {
          if (msg.type === 'auth' || msg.type === 'hello') {
            this._publish({ type: 'auth-fail', to: msg.from });
          }
          return;
        }
      }

      if (msg.type === 'presence' || msg.type === 'home-ready') {
        if (this.role === 'parent' && msg.role === 'home') {
          this.onStatus('step', '2. 집 노트북 발견 · 보안 확인…', { step: 2 });
          this._doAuth(msg.from, msg.name);
        }
        if (this.role === 'home' && msg.role === 'parent' && !this.authed) {
          // wait for their auth/hello
        }
        return;
      }

      if (msg.type === 'hello' && this.role === 'home') {
        // Parent seeking home — reply and accept (zombie-safe replace)
        this._publish({ type: 'home-ready', name: this.displayName, to: msg.from });
        return;
      }

      if (msg.type === 'auth') {
        if (msg.token === this.token) {
          this._acceptPeer(msg.from, msg.name || '가족');
          this._publish({ type: 'auth-ok', name: this.displayName, to: msg.from });
        } else {
          this.onAuthFailed();
          this._publish({ type: 'auth-fail', to: msg.from });
        }
        return;
      }

      if (msg.type === 'auth-ok') {
        this._acceptPeer(msg.from, msg.name || '집');
        return;
      }

      if (msg.type === 'auth-fail') {
        this.authed = false;
        this.onAuthFailed();
        this.onStatus('error', '비밀코드가 달라요. 집 노트북과 같은 가족 비밀코드를 입력해 주세요');
        return;
      }

      if (msg.type === 'ping') {
        this._publish({ type: 'pong', t: msg.t, to: msg.from });
        return;
      }
      if (msg.type === 'pong') return;

      if (!this.authed && msg.type !== 'offer' && msg.type !== 'answer' && msg.type !== 'ice') {
        // allow app messages only after auth, except we already handled auth
        if (msg.app) return;
      }

      if (msg.type === 'mode' && this.role === 'home') {
        this._homeHandleMode(msg);
        this.onData(msg);
        return;
      }

      if (msg.type === 'offer') {
        this._handleOffer(msg);
        return;
      }
      if (msg.type === 'answer') {
        this._handleAnswer(msg);
        return;
      }
      if (msg.type === 'ice') {
        this._handleRemoteIce(msg);
        return;
      }
      if (msg.type === 'bye') {
        this._onRemoteBye();
        return;
      }

      if (msg.app || msg.type === 'sticker' || msg.type === 'frame' || msg.type === 'draw') {
        if (this.authed || msg.token === this.token) this.onData(msg);
      }
    }

    _doAuth(remoteId, name) {
      this.onStatus('step', '3. 보안 확인 중…', { step: 3 });
      this.remoteId = remoteId;
      this._publish({ type: 'auth', name: this.displayName, to: remoteId });
    }

    _acceptPeer(remoteId, name) {
      // Zombie-safe: replace previous session
      const switched = this.remoteId && this.remoteId !== remoteId;
      if (switched || (this.pc && this.authed)) {
        this._closePc(true);
      }
      if (switched) this._pendingIce = [];
      this.remoteId = remoteId;
      this.authed = true;
      if (this._parentWatchdog) {
        clearTimeout(this._parentWatchdog);
        this._parentWatchdog = null;
      }
      this.onStatus(
        'ready',
        this.role === 'home' ? '가족 연결됨' : '집 노트북 연결됨',
        { step: 3 }
      );
      this.onPeerEvent('authed', { name, role: this.role === 'home' ? 'parent' : 'home', peerId: remoteId });
      if (this.role === 'parent' && this.pendingMode) {
        const mode = this.pendingMode;
        this.pendingMode = null;
        this.startWatch(mode);
      }
    }

    _startHeartbeat() {
      this._stopHeartbeat();
      this.heartbeatTimer = setInterval(() => {
        if (this.authed && this.remoteId) {
          this._publish({ type: 'ping', t: Date.now(), to: this.remoteId });
        }
      }, 10000);
    }

    _stopHeartbeat() {
      if (this.heartbeatTimer) {
        clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
    }

    async setLocalStream(stream) {
      this.localStream = stream;
      if (this.pc && stream) {
        const videoTrack = stream.getVideoTracks()[0];
        const audioTrack = stream.getAudioTracks()[0];
        for (const sender of this.pc.getSenders()) {
          if (sender.track && sender.track.kind === 'video' && videoTrack) {
            try { await sender.replaceTrack(videoTrack); } catch (_) {}
          }
          if (sender.track && sender.track.kind === 'audio' && audioTrack) {
            try { await sender.replaceTrack(audioTrack); } catch (_) {}
          }
        }
      }
    }

    _createPc(opts) {
      opts = opts || {};
      if (this.pc) {
        try { this.pc.close(); } catch (_) {}
        this.pc = null;
      }
      this._remoteStream = new MediaStream();
      if (this._mediaWatchTimer) {
        clearTimeout(this._mediaWatchTimer);
        this._mediaWatchTimer = null;
      }
      const iceServers = buildIceServers(this.customTurn);
      const policy = opts.iceTransportPolicy || (this._forceRelay ? 'relay' : 'all');
      const pc = new RTCPeerConnection({
        iceServers,
        iceTransportPolicy: policy,
        bundlePolicy: 'max-bundle'
      });
      this.pc = pc;
      const seq = ++this._callSeq;

      pc.onicecandidate = (ev) => {
        if (!ev.candidate || !this.remoteId) return;
        this._publish({
          type: 'ice',
          candidate: ev.candidate.toJSON(),
          to: this.remoteId
        });
      };

      pc.ontrack = (ev) => {
        if (seq !== this._callSeq) return;
        if (ev.track) {
          const exists = this._remoteStream.getTracks().some((t) => t.id === ev.track.id);
          if (!exists) this._remoteStream.addTrack(ev.track);
        }
        this.onRemoteStream(this._remoteStream);
        if (this.role === 'parent') {
          const mode = this.currentMode || 'cctv';
          const label = mode === 'cctv' ? '조용히 보는 중' : (mode === 'talk' ? '말 걸기 중' : '영상통화 중');
          this.onStatus('ready', label, { step: 4, mode });
        }
      };

      pc.onconnectionstatechange = () => {
        const st = pc.connectionState;
        this.onIceInfo({ state: st });
        if (st === 'failed') {
          this.onStatus('error', '영상 통로(ICE) 연결에 실패했어요. TURN 중계로 다시 시도 중…');
          this._retryWithRelay('connection-failed');
        } else if (st === 'connecting') {
          this.onStatus('step', '4. 영상 통로 연결 중…', { step: 4, state: st });
        } else if (st === 'connected') {
          this._clearMediaWatch();
          this._detectRelay(pc);
        } else if (st === 'disconnected' || st === 'closed') {
          if (seq === this._callSeq) this.onRemoteStreamGone();
        }
      };

      pc.oniceconnectionstatechange = () => {
        const st = pc.iceConnectionState;
        if (st === 'checking') this.onStatus('step', '4. 영상 통로 연결 중…', { step: 4, state: st });
        if (st === 'connected' || st === 'completed') {
          this._clearMediaWatch();
          this._detectRelay(pc);
          if (this._remoteStream) this.onRemoteStream(this._remoteStream);
        }
        if (st === 'failed') {
          this.onStatus('error', '영상 통로(ICE) 연결에 실패했어요. TURN 중계로 다시 시도 중…');
          this._retryWithRelay('ice-failed');
        }
      };

      return pc;
    }

    _clearMediaWatch() {
      if (this._mediaWatchTimer) {
        clearTimeout(this._mediaWatchTimer);
        this._mediaWatchTimer = null;
      }
    }

    _armMediaWatch() {
      this._clearMediaWatch();
      const seq = this._callSeq;
      this._mediaWatchTimer = setTimeout(() => {
        if (this.destroyed || seq !== this._callSeq || !this.pc) return;
        const st = this.pc.iceConnectionState;
        if (st === 'connected' || st === 'completed') return;
        this.onStatus('step', '4. 중계(TURN)로 다시 연결 중…', { step: 4 });
        this._retryWithRelay('ice-timeout-6s');
      }, 6000);
    }

    _waitIceGather(pc, ms) {
      ms = ms || 1500;
      if (!pc || pc.iceGatheringState === 'complete') return Promise.resolve();
      return new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          try { pc.removeEventListener('icegatheringstatechange', onChange); } catch (_) {}
          clearTimeout(timer);
          resolve();
        };
        const onChange = () => {
          if (pc.iceGatheringState === 'complete') finish();
        };
        const timer = setTimeout(finish, ms);
        pc.addEventListener('icegatheringstatechange', onChange);
        if (pc.iceGatheringState === 'complete') finish();
      });
    }

    async _flushPendingIce() {
      if (!this.pc || !this.pc.remoteDescription) return;
      const queued = this._pendingIce.splice(0, this._pendingIce.length);
      for (const c of queued) {
        try { await this.pc.addIceCandidate(c); } catch (_) {}
      }
    }

    async _retryWithRelay(reason) {
      if (this.destroyed || this._relayRetried || this._forceRelay) return;
      if (this.currentMode === 'idle') return;
      this._relayRetried = true;
      this._forceRelay = true;
      this.onIceInfo({ pair: 'relay', reason: reason || 'retry' });
      try {
        if (this.role === 'home') {
          await this._homeStartOffer(this.currentMode || 'cctv');
        } else if (this.role === 'parent') {
          // Ask home to re-offer; keep answer stream
          this.send({ type: 'mode', mode: this.currentMode || 'cctv', name: this.displayName, relay: true });
        }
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
          this.onStatus(
            'ready',
            pairType === 'relay' ? '연결됨 · 중계(TURN) 경로' : '연결됨 · 직접(P2P) 경로',
            { step: 4, pair: pairType }
          );
        }
      } catch (_) {}
    }

    async _homeHandleMode(msg) {
      const mode = msg.mode || 'idle';
      this.currentMode = mode;
      if (mode === 'idle') {
        this._closePc();
        this._publish({ type: 'bye', to: this.remoteId });
        return;
      }
      if (msg.relay) {
        this._forceRelay = true;
        this._relayRetried = true;
      }
      await this._homeStartOffer(mode);
    }

    async _homeStartOffer(mode) {
      if (!this.remoteId) return;
      try {
        const vt = this.localStream && this.localStream.getVideoTracks()[0];
        if (!this.localStream || !vt || vt.readyState !== 'live') {
          const fresh = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }
          });
          if (this.localStream) {
            this.localStream.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} });
          }
          this.localStream = fresh;
        }
      } catch (e) {
        this.onStatus('error', '집 카메라가 아직 준비되지 않았어요. 카메라 권한을 허용해 주세요');
        return;
      }
      if (!this.localStream || this.localStream.getVideoTracks().length === 0) {
        this.onStatus('error', '집 카메라가 아직 준비되지 않았어요. 카메라 권한을 허용해 주세요');
        return;
      }
      this._makingOffer = true;
      this._relayRetried = this._forceRelay ? this._relayRetried : false;
      try {
        const pc = this._createPc();
        this.localStream.getTracks().forEach((t) => pc.addTrack(t, this.localStream));
        const hasAudio = this.localStream.getAudioTracks().length > 0;
        const hasVideo = this.localStream.getVideoTracks().length > 0;
        if (!hasAudio) pc.addTransceiver('audio', { direction: 'recvonly' });
        else pc.getTransceivers().forEach((tr) => { if (tr.sender && tr.sender.track && tr.sender.track.kind === 'audio') try { tr.direction = 'sendrecv'; } catch (_) {} });
        if (!hasVideo) pc.addTransceiver('video', { direction: 'recvonly' });
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await this._waitIceGather(pc, 1500);
        this.onStatus('step', '4. 영상 통로 연결 중…', { step: 4, mode });
        await this._publish({
          type: 'offer',
          sdp: pc.localDescription,
          mode,
          to: this.remoteId
        });
        this._armMediaWatch();
      } catch (e) {
        this.onStatus('error', '영상 송출 실패: ' + (e && e.message));
      } finally {
        this._makingOffer = false;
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

    async _handleOffer(msg) {
      if (!msg.sdp) return;
      /* offer-before-auth */
      if (this.role !== 'parent' && this.role !== 'home') return;
      if (!this.authed && msg.token === this.token && msg.from) {
        this._acceptPeer(msg.from, msg.name || '집');
      }

      // Collision: if we're also offering
      const offerCollision = this._makingOffer || (this.pc && this.pc.signalingState !== 'stable');
      this._ignoreOffer = !this.polite && offerCollision;
      if (this._ignoreOffer) return;

      const mode = msg.mode || this.currentMode || 'cctv';
      this.currentMode = mode;
      if (msg.from) this.remoteId = msg.from;

      let localMedia;
      try {
        if (this.role === 'parent') {
          const liveOk = this.answerStream &&
            this._answerMode === mode &&
            this.answerStream.getTracks().some((t) => t.readyState === 'live');
          if (liveOk) {
            localMedia = this.answerStream;
          } else {
            localMedia = await this._buildParentAnswerStream(mode);
            this._answerMode = mode;
          }
        } else {
          localMedia = this.localStream;
        }
      } catch (e) {
        this.onStatus('error', '카메라/마이크 권한을 허용해 주세요');
        return;
      }

      try {
        const pc = this._createPc();
        if (localMedia) {
          localMedia.getTracks().forEach((t) => pc.addTrack(t, localMedia));
        } else {
          const silent = makeSilentStream();
          silent.getTracks().forEach((t) => pc.addTrack(t, silent));
        }
        await pc.setRemoteDescription(msg.sdp);
        await this._flushPendingIce();
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await this._waitIceGather(pc, 1500);
        this.onStatus('step', '4. 영상 통로 연결 중…', { step: 4, mode });
        await this._publish({
          type: 'answer',
          sdp: pc.localDescription,
          to: this.remoteId
        });
        this._armMediaWatch();
      } catch (e) {
        this.onStatus('error', '응답 실패: ' + (e && e.message));
      }
    }

    async _handleAnswer(msg) {
      if (!msg.sdp || !this.pc) return;
      try {
        if (this.pc.signalingState === 'have-local-offer') {
          await this.pc.setRemoteDescription(msg.sdp);
          await this._flushPendingIce();
          this._armMediaWatch();
        }
      } catch (e) {
        this.onStatus('error', '연결 마무리 실패: ' + (e && e.message));
      }
    }

    async _handleRemoteIce(msg) {
      if (!msg.candidate) return;
      if (!this.pc || !this.pc.remoteDescription) {
        this._pendingIce.push(msg.candidate);
        return;
      }
      try {
        await this.pc.addIceCandidate(msg.candidate);
      } catch (_) {
        this._pendingIce.push(msg.candidate);
      }
    }

    _onRemoteBye() {
      this._closePc();
      if (this.role === 'home') {
        this.currentMode = 'idle';
        this.onStatus('online', '🟢 집 카메라 대기 중 · 밖에서 언제든 볼 수 있어요');
        this.onPeerEvent('parent-gone', {});
      }
    }

    async startWatch(mode) {
      if (this.role !== 'parent') return;
      this.pendingMode = null;
      this.currentMode = mode;

      if (!this.authed || !this._signalOnline) {
        this.pendingMode = mode;
        this.onStatus('connecting', '집 노트북 연결을 기다리는 중…');
        if (this._signalOnline) this._parentSeekHome();
        return;
      }

      try {
        await this._buildParentAnswerStream(mode);
        this._answerMode = mode;
      } catch (e) {
        this.onStatus('error', '카메라/마이크 권한을 허용해 주세요');
        throw e;
      }

      this._relayRetried = false;
      this._forceRelay = false;
      this._pendingIce = [];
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
      if (this.pc) {
        for (const sender of this.pc.getSenders()) {
          if (sender.track && sender.track.kind === 'video' && newVideo) await sender.replaceTrack(newVideo);
          if (sender.track && sender.track.kind === 'audio' && newAudio) await sender.replaceTrack(newAudio);
        }
      }
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = fresh;
      this.answerStream = fresh;
      return fresh;
    }

    _closePc(silent) {
      this._callSeq++;
      this._clearMediaWatch();
      if (this.pc) {
        try { this.pc.close(); } catch (_) {}
        this.pc = null;
      }
      this._remoteStream = null;
      if (!silent) this.onRemoteStreamGone();
    }

    hangUp() {
      this.currentMode = 'idle';
      this.pendingMode = null;
      this._closePc();
      if (this.answerStream) {
        this.answerStream.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} });
        this.answerStream = null;
      }
      if (this.localStream && this.role === 'parent') {
        this.localStream.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} });
        this.localStream = null;
      }
      this.send({ type: 'mode', mode: 'idle', name: this.displayName });
      if (this.remoteId) this._publish({ type: 'bye', to: this.remoteId });
      if (this.role === 'parent') this.onStatus('ready', '집 노트북 연결됨');
    }

    destroy() {
      this.destroyed = true;
      this._stopHeartbeat();
      if (this._presenceTimer) clearInterval(this._presenceTimer);
      if (this._parentWatchdog) clearTimeout(this._parentWatchdog);
      this._closePc(true);
      if (this.remoteId) {
        try { this._publish({ type: 'bye', to: this.remoteId }); } catch (_) {}
      }
      if (this.signal) {
        try { this.signal.destroy(); } catch (_) {}
        this.signal = null;
      }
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
  global.HomecamCrypto = { sha256Hex, homePeerId, authToken, normalizeSecret, roomId };
})(window);
