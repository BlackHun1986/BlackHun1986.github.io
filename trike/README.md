# 트리의 모험 (6살용 웹 게임)

아기 트리케라톱스 "트리"가 바닷가 · 들판 · 숲 · 호숫가 · 화산 마을을 여행하며 공룡 친구 14명을 만나 이야기하는 태블릿용 웹 게임이에요.

- 땅을 누르면 트리가 걸어가요. 친구를 누르면 친구 옆까지 걸어가서 대화가 열려요.
- 화면 양옆 ◀ ▶ 표지판이나 🗺️ 지도로 다른 곳에 가요.
- 대화는 소리로 읽어 줘요(이모지는 읽지 않아요). 처음 만난 친구는 📒 수첩에 스티커로 모여요. 14명 모두 만나면 축하 화면이 나와요.

## 파일
- `index.html`, `styles.css`, `app.js` – 화면과 게임(캔버스)
- `data.js` – 지역 5곳, 친구 14명의 대화와 사실
- `assets/chars/` – 캐릭터(투명 WebP), `assets/bg/` – 배경
- `sw.js`, `manifest.json`, `icons/`, `fonts/` – 오프라인 앱(범위 `/trike/`)
- `raw/` – 원본 생성 그림과 크로마키 스크립트(`key.py`), 배포하지 않음
- `test.js`, `walkframes.js` – 헤드리스 테스트(`python3 -m http.server 8944` 후 `node test.js`)

배포: GitHub Pages 저장소의 `/trike/` 폴더에 앱 파일만 복사해요.

## 목소리(미리 만든 AI 음성)
- 대사는 `audio/*.mp3`(모노 32kbps)로 미리 만들어 두고 앱이 그대로 틀어요. 파일이 없거나 재생이 안 되면 기기 목소리(Web Speech)로 읽어요. 🔊 소리 창에서 "트리 목소리 / 기기 목소리"를 고를 수 있어요.
- 대사(`data.js`)나 목소리 설정(`voice: {name, pitch, rate}`)을 바꾸면: `pip install edge-tts` 후 `python3 tools/build_voices.py` (바뀐 줄만 다시 만들고 `audio/lines.json`을 갱신). 확인용: `python3 tools/check_voices.py`(faster-whisper 받아쓰기로 대사와 비교).
- 음성 엔진: Microsoft Edge 온라인 신경망 음성(edge-tts, ko-KR-SunHiNeural / InJoonNeural / HyunsuMultilingualNeural).
