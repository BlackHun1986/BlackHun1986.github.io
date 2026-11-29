# 우리 아이 앱

집에서 쓰는 아이 웹 앱을 한 화면에서 모아 여는 런처입니다.

태블릿 브라우저에서 [https://blackhun1986.github.io/](https://blackhun1986.github.io/) 를 열고, 브라우저 메뉴의 **홈 화면에 추가** / **앱 설치**를 누르면 아이콘 하나로 모든 앱에 들어갈 수 있습니다.

## 들어 있는 앱

런처는 저장소의 최상위 폴더를 살펴보고 `apps.json`을 만들어 목록을 그립니다. 지금 들어 있는 앱은 아래와 같습니다.

| 폴더 | 앱 | 주소 |
| --- | --- | --- |
| `sticker/` | 참 잘했어요! | [/sticker/](https://blackhun1986.github.io/sticker/) |
| `space/` | 우리 태양계 | [/space/](https://blackhun1986.github.io/space/) |
| `dino/` | 공룡 친구들 | [/dino/](https://blackhun1986.github.io/dino/) |
| `trike/` | 트리의 공룡 친구 여행 | [/trike/](https://blackhun1986.github.io/trike/) |

새 앱을 올리면 런처 화면에 자동으로 타일이 추가됩니다.

## 앱을 추가하는 방법

1. 저장소 최상위에 폴더를 만듭니다. 예: `myapp/`
2. 그 안에 웹 앱과 함께 `manifest.json`을 둡니다. (`name`, `short_name`, `icons`, `theme_color`를 적습니다.)
3. 필요하면 같은 폴더에 `app.json`을 추가해 짧은 한글 설명이나 표시 순서를 적습니다.

```json
{
  "description": "아이와 함께 쓰는 앱을 한 줄로 소개해요",
  "order": 5
}
```

4. `main` 브랜치에 푸시하면 GitHub Actions가 폴더를 스캔해 루트의 `apps.json`을 갱신합니다. 로컬에서 미리 만들려면 저장소 루트에서 아래를 실행합니다.

```bash
python3 scripts/build-apps-json.py
```

런처는 `apps.json`을 캐시 없이 불러와 큰 타일로 보여 줍니다. 최근에 바뀐 앱은 아이콘에 업데이트 표시가 뜨고, 그 앱을 열면 표시가 사라집니다. `fonts/`, `icons/`, `scripts/`처럼 앱이 아닌 폴더는 목록에 넣지 않습니다.

## 예전 스티커 앱 주소

처음에는 스티커 앱이 사이트 루트(`/`)에 있었습니다. 지금은 런처가 루트에 있고, 스티커 앱은 [/sticker/](https://blackhun1986.github.io/sticker/)로 옮겨 두었습니다. 같은 주소(origin)라서 예전에 저장한 할 일과 스티커는 그대로 남아 있습니다.

예전에 홈 화면에 붙여 둔 스티커 아이콘을 열면 이제 이 런처가 보입니다. 한 번 새로고침해 주세요. 스티커 앱만 따로 홈 화면에 두고 싶다면 `/sticker/`를 연 다음 다시 추가하면 됩니다.

각 앱의 자세한 사용법은 해당 폴더의 `README.md`를 보면 됩니다.
