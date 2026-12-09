// 태블릿(게임 화면)과 핸드폰(컨트롤러)이 같이 쓰는 설정
export const PEER_PREFIX = "hhnol26-";
export const PEER_OPTS = {
  debug: 1,
  config: { iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }] },
};
export const COLORS = [
  { name: "빨강", c: "#ff5d73", dark: "#c9304a", label: "1P" },
  { name: "파랑", c: "#3fa2ff", dark: "#1f6fc4", label: "2P" },
];
export function wrapDeg(d) { d = ((d + 180) % 360 + 360) % 360 - 180; return d; }
