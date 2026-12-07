// 앞 카메라 켜기. 영상은 이 기기 안에서만 쓰고 어디에도 보내지 않아요.
export async function startCamera(video) {
  if (!window.isSecureContext) return { ok: false, code: "insecure" };
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return { ok: false, code: "unsupported" };
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
    });
    video.srcObject = stream;
    await video.play().catch(() => {});
    await new Promise((res) => {
      if (video.readyState >= 2 && video.videoWidth) return res();
      video.addEventListener("loadeddata", () => res(), { once: true });
      setTimeout(res, 4000);
    });
    return { ok: true, stream };
  } catch (err) {
    const name = (err && err.name) || "";
    let code = "other";
    if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError") code = "denied";
    else if (name === "NotFoundError" || name === "OverconstrainedError" || name === "DevicesNotFoundError") code = "notfound";
    else if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") code = "busy";
    return { ok: false, code, err };
  }
}

export function stopCamera(video) {
  const s = video.srcObject;
  if (s && s.getTracks) s.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
}

export const CAMERA_MESSAGES = {
  denied: {
    title: "카메라를 쓸 수 없어요",
    body: "카메라 사용을 허락해 주세요.<br>주소창 왼쪽 <b>🔒 자물쇠</b> → <b>권한</b> → <b>카메라 허용</b>을 누른 뒤 다시 시도해 주세요.",
  },
  notfound: { title: "카메라를 찾을 수 없어요", body: "앞 카메라가 있는 태블릿이나 휴대폰에서 열어 주세요." },
  busy: { title: "카메라가 다른 곳에서 쓰이고 있어요", body: "다른 앱(영상 통화, 카메라 앱)을 닫고 다시 시도해 주세요." },
  insecure: { title: "안전한 주소에서만 카메라를 쓸 수 있어요", body: "https:// 주소로 열어 주세요." },
  unsupported: { title: "이 브라우저는 카메라를 지원하지 않아요", body: "삼성 인터넷이나 크롬 최신 버전으로 열어 주세요." },
  other: { title: "카메라를 켜지 못했어요", body: "잠시 뒤 다시 시도해 주세요." },
};
