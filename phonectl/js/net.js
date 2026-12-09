// 태블릿 쪽 연결: PeerJS 무료 공개 서버로 서로 찾고, WebRTC로 핸드폰과 직접 이어져요
import { PEER_PREFIX, PEER_OPTS } from "./common.js";
import { Player } from "./input.js";

export class Host {
  constructor(slots, { onStatus, onPlayers, onJoin }) {
    this.slots = slots; // [Player|null, Player|null]
    this.onStatus = onStatus; this.onPlayers = onPlayers; this.onJoin = onJoin;
    this.peer = null; this.code = null; this.tries = 0; this.state = "idle";
  }
  start(newCode = false) {
    try { this.peer && this.peer.destroy(); } catch (e) {}
    let code = null;
    try { code = localStorage.getItem("phonectl-room"); } catch (e) {}
    if (newCode || !/^\d{4}$/.test(code || "")) code = String(1000 + Math.floor(Math.random() * 9000));
    this.code = code;
    try { localStorage.setItem("phonectl-room", code); } catch (e) {}
    this.state = "connecting"; this.onStatus("connecting", code);
    if (typeof Peer === "undefined") { this.state = "error"; this.onStatus("error", code, "연결 프로그램을 불러오지 못했어요"); return; }
    const peer = new Peer(PEER_PREFIX + code, PEER_OPTS);
    this.peer = peer;
    peer.on("open", () => { this.tries = 0; this.state = "ready"; this.onStatus("ready", code); });
    peer.on("connection", (c) => this._incoming(c));
    peer.on("disconnected", () => {
      if (this.peer !== peer || peer.destroyed) return;
      this.onStatus("connecting", code);
      setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch (e) {} }, 1000);
    });
    peer.on("error", (e) => {
      if (this.peer !== peer) return;
      const t = e && e.type;
      if (t === "unavailable-id") {
        // 방금 전 같은 번호가 아직 서버에 남아 있을 수 있어요: 잠깐 뒤 다시, 그래도 안 되면 새 번호
        this.tries++;
        setTimeout(() => this.start(this.tries > 2), 1500);
      } else if (t === "peer-unavailable") {
        /* 무시 */
      } else {
        this.state = "error";
        this.onStatus("error", code, t === "browser-incompatible" ? "이 브라우저는 연결을 못 해요" : "연결 서버에 닿지 않아요. 인터넷(와이파이)을 확인해 주세요");
      }
    });
  }
  _incoming(c) {
    const cid = (c.metadata && c.metadata.cid) || Math.random().toString(36).slice(2);
    c.on("open", () => {
      let slot = this.slots.findIndex((p) => p && p.kind === "phone" && p.cid === cid);
      if (slot < 0) slot = this.slots.findIndex((p) => !p || p.kind !== "phone"); // 빈자리 (디버그 마우스 자리 포함)
      if (slot < 0) slot = this.slots.findIndex((p) => p && p.kind === "phone" && !p.connected);
      if (slot < 0) { try { c.send({ t: "full" }); } catch (e) {} setTimeout(() => c.close(), 600); return; }
      let p = this.slots[slot];
      const rejoin = p && p.kind === "phone" && p.cid === cid;
      if (!p || p.kind !== "phone" || (!rejoin && !p.connected)) {
        const old = p; p = new Player(slot, "phone");
        if (old && old.kind === "phone") { p.total = old.total; p.rounds = old.rounds; }
        this.slots[slot] = p;
      }
      if (p.conn && p.conn !== c) { try { p.conn.close(); } catch (e) {} }
      p.conn = c; p.cid = cid; p.connected = true; p.lastAt = performance.now();
      c.send({ t: "welcome", slot });
      this.onJoin && this.onJoin(p, rejoin);
      this.onPlayers();
    });
    c.on("data", (m) => {
      const p = this.slots.find((q) => q && q.conn === c);
      if (p && m && m.t === "s") p.feed(m);
    });
    const gone = () => {
      const p = this.slots.find((q) => q && q.conn === c);
      if (p) { p.connected = false; p.conn = null; this.onPlayers(); }
    };
    c.on("close", gone);
    c.on("error", gone);
  }
}
