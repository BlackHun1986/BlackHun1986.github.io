// 화면 위 겹쳐 보이는 판(DOM)과 "손 버튼".
// 손 버튼(.hbtn)은 손가락으로 눌러도 되고, 카메라 속 손을 1.5초 올려 두어도 눌려요.

const layer = () => document.getElementById("layer");

export function setLayer(html) {
  const el = layer();
  el.innerHTML = html;
  hoverState.clear();
  return el;
}
export function clearLayer() { setLayer(""); }

const hoverState = new Map(); // el -> progress(0..1)
export const HOLD_SEC = 1.5;

// 매 프레임: 손 위치로 손 버튼 진행도 갱신. 다 차면 click.
export function updateHandButtons(hands, dt, onTick) {
  const btns = document.querySelectorAll("#layer .hbtn:not([disabled])");
  btns.forEach((b) => {
    const r = b.getBoundingClientRect();
    if (!r.width) return;
    const pad = 12;
    const over = hands.some((h) => h.x > r.left - pad && h.x < r.right + pad && h.y > r.top - pad && h.y < r.bottom + pad);
    let p = hoverState.get(b) || 0;
    const before = p;
    p = over ? p + dt / HOLD_SEC : Math.max(0, p - dt * 1.5);
    if (over && Math.floor(before * 6) !== Math.floor(p * 6) && onTick) onTick();
    b.classList.toggle("hover", over);
    b.style.setProperty("--p", Math.min(1, p).toFixed(3));
    if (p >= 1) {
      hoverState.set(b, 0);
      b.style.setProperty("--p", "0");
      b.click();
    } else hoverState.set(b, p);
  });
}

// 손 버튼 하나 연결 (탭/클릭은 한 번만 실행되게)
export function bindButton(el, fn) {
  if (!el) return;
  let done = false;
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    if (done) return;
    done = true;
    fn();
  });
}

export function setPrompt(hint) {
  const el = document.getElementById("prompt");
  if (!hint) { el.classList.add("hidden"); return; }
  el.classList.remove("hidden");
  el.style.setProperty("--c", hint.color);
  el.innerHTML = `<span class="pi">${hint.icon}</span><span class="pt">${hint.text}</span>`;
}

export function setHud(html) {
  const el = document.getElementById("hud");
  if (html == null) { el.classList.add("hidden"); el.innerHTML = ""; return; }
  el.classList.remove("hidden");
  el.innerHTML = html;
}

export function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}
