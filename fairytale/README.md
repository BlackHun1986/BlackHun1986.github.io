# 그림 동화책 (6살용, 한글·영어)

책장을 넘기며 한글 또는 영어로 읽어 주는 그림책이에요. 갤럭시 탭 가로 화면(약 1024×580)에 맞췄고, 휴대폰(세로·가로)에서도 볼 수 있어요.

- 책장: `stories/index.json` 목록으로 자동으로 그려요. 새로 들어온 지 21일 안 되고 아직 안 열어 본 책에는 **NEW** 표시가 붙고, 새 책이 맨 앞에 와요.
- 읽기: 왼쪽 그림 · 오른쪽 글. (휴대폰 세로 화면에서는 그림이 위, 글이 아래로 쌓이고 밀어서 넘겨요.) 옆으로 밀거나 ◀ ▶, 책을 눌러도 넘어가요(종이가 넘어가는 3D 애니메이션).
- 한글 / English 버튼: 글과 목소리가 같이 바뀌어요(쪽 나누기는 두 언어가 같아요).
- 🐢 느리게 / 보통 / 🐇 빠르게: 신경망 음성을 속도별로 따로 만들어 둔 파일을 틀어요(재생 속도를 바꾸지 않아 목소리 높이가 그대로예요). 읽는 중에 바꾸면 읽던 문장부터 이어서 읽어요.
- ▶ 읽어 주기 · ❚❚ 잠깐 멈춤 · ■ 멈추기. 읽는 문장은 노랗게 표시돼요. "자동 넘김"을 켜면 다 읽고 다음 장으로 넘어가 계속 읽어요.
- 언어·속도·자동 넘김은 기기에 기억해요(localStorage `fairytale.*`).
- 목소리: Microsoft Edge 신경망 음성(edge-tts). 해설은 한국어 `ko-KR-SunHiNeural`, 영어 `en-US-AvaNeural`. 따옴표 대사는 등장인물마다 다른 목소리(`cast.json`)로 읽어요("…라고 말했어요" 같은 말은 해설 목소리). 한국어 대사는 한국어 원어민 음성(SunHi·InJoon·Hyunsu)만 쓰고, 맞는 목소리가 없으면(여자 인물 등) 해설과 같은 SunHi로 읽어요. 영어 음성이 한국어를 읽게 하지 않아요. 영어 대사는 Jenny·Michelle·Aria·Sonia·Eric·Guy·Brian·Andrew·Thomas·Ryan 중에서 골라요(만화 목소리·음 높이 변조 없음). 파일이 안 열리면 기기 목소리(Web Speech)로 읽어요.

## 새 책 넣기 (매주)
원본은 Pages 저장소 밖 `/workspace/kids-fairytale/` 에 있어요.

```
/workspace/kids-fairytale/stories-src/<책-id>/
  story.json        # {"id", "order", "source", "title": {"ko","en"}, "pages": [{"ko": [문장…], "en": [문장…]}, …]}  (8~12쪽, 두 언어 쪽 수 같게)
                    # 대사는 말하는 사람 표시 {역할|"따옴표 대사"} 로 적어요. 예: {mouse|"살려 주세요!"} 하고 생쥐가 말했어요.
                    #   → 한/영 두 문장에서 같은 자리에 같은 역할이 있어야 해요. 따옴표 밖 글은 해설 목소리예요.
/workspace/kids-fairytale/stories-src/cast.json
                    # {"narrator": {"ko","en"}, "roles": {"역할": {"ko": 음성, "en": 음성}, …}}  새 역할은 여기 한 줄만 추가
  art/cover.jpg     # 표지 그림(정사각형)
  art/p1.jpg … pN.jpg   # 쪽마다 그림 1장(정사각형)
```
그다음:
```
cd /workspace/kids-fairytale
python3 tools/build_book.py <책-id> --added YYYY-MM-DD   # 그림 webp + 한/영 × 3속도 음성 + 문장 시간표 + index.json
node test.js                                            # (python3 -m http.server 8955 -d /workspace/pages 켠 뒤) 넘침·소리·오류 검사
cd /workspace/pages && git add fairytale && git commit -m "fairytale: 새 책 <제목>" && git push
```
앱 코드는 바꿀 필요 없어요. 결과물은 `fairytale/stories/<책-id>/{story.json, img/*.webp, audio/*.mp3}` 와 `fairytale/stories/index.json` 이에요.

## 파일
- `index.html`, `styles.css`, `app.js` – 화면, 책 넘기기, 읽어 주기
- `stories/` – 책 데이터(그림·소리·글)
- `sw.js` – 오프라인(HTML/JS/CSS/JSON은 네트워크 먼저, 그림·소리는 본 것만 저장), `manifest.json`, `icons/`, `fonts/Jua.woff`

이야기는 모두 퍼블릭 도메인 옛이야기(이솝, 그림 형제, 안데르센, 영국 옛이야기)를 6살 눈높이로 새로 쓴 글이고, 그림은 모두 새로 그린 그림이에요.
