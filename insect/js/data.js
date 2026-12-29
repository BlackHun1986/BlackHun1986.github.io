/* 곤충 탐험대 — 지역 5곳 & 우리 주변 곤충 30종 데이터 */
window.INSECT_DATA = {
  areas: [
    {
      id: 'meadow',
      name: '거대한 풀밭',
      short: '풀밭',
      icon: '🌿',
      bg: 'assets/bg/meadow.webp',
      yMin: 560, yMax: 845,
      ambient: 'pollen',
      theme: '#58b847',
      desc: '풀잎이 나무처럼 큰 초록 풀밭이에요'
    },
    {
      id: 'flower',
      name: '향기로운 꽃밭',
      short: '꽃밭',
      icon: '🌸',
      bg: 'assets/bg/flower.webp',
      yMin: 560, yMax: 845,
      ambient: 'petals',
      theme: '#f27999',
      desc: '달콤한 꿀이 가득한 알록달록 꽃밭이에요'
    },
    {
      id: 'forest',
      name: '울창한 숲속',
      short: '숲속',
      icon: '🌳',
      bg: 'assets/bg/forest.webp',
      yMin: 560, yMax: 845,
      ambient: 'leaves',
      theme: '#4b8f42',
      desc: '도토리와 참나무가 우거진 시원한 숲이에요'
    },
    {
      id: 'pond',
      name: '반짝이는 연못가',
      short: '연못가',
      icon: '💧',
      bg: 'assets/bg/pond.webp',
      yMin: 585, yMax: 845,
      ambient: 'ripples',
      theme: '#3fa9d6',
      desc: '연잎이 둥둥 떠 있는 맑은 연못가예요'
    },
    {
      id: 'night',
      name: '별빛 밤의 들판',
      short: '밤들판',
      icon: '🌙',
      bg: 'assets/bg/night.webp',
      yMin: 560, yMax: 845,
      ambient: 'fireflies',
      theme: '#5b66c4',
      desc: '반짝이는 별과 풀벌레 노래가 들리는 밤이에요'
    }
  ],

  insects: [
    /* === 1. 거대한 풀밭 (6) === */
    {
      id: 'ladybug', name: '무당벌레', area: 'meadow', x: 472, y: 661, phoneX: 648, phoneY: 700, scale: 1, flying: false, sizeMm: 7, pose: 'leaf', rot: -12, sprite: 'pose', pscale: 1.3121, phonePscale: 1.2936,
      isInsect: true,
      habitat: '풀밭 · 꽃잎 위', season: '봄~가을', food: '진딧물', size: '약 0.7cm',
      safety: 'safe', safetyText: '안전해요 (놀라면 노란 액체를 내요)',
      funFact: '빨간 등딱지에 까만 점이 7개 있는 칠성무당벌레가 가장 흔해요!',
      narration: '무당벌레예요! 빨간 등딱지에 까만 점이 콕콕 박혀 있고, 식물을 괴롭히는 진딧물을 잡아먹는 고마운 곤충이에요.'
    },
    {
      id: 'ant', name: '개미', area: 'meadow', x: 690, y: 830, phoneX: 650, phoneY: 858, scale: 1, flying: false, sizeMm: 5, pose: 'ground', rot: -15, sprite: 'pose', pscale: 1.1599, phonePscale: 1.1539,
      isInsect: true,
      habitat: '땅속 개미집 · 풀밭', season: '봄~가을', food: '곤충 · 달콤한 즙', size: '약 0.5cm',
      safety: 'watch', safetyText: '간지러워요 (큰 개미는 살짝 물 수 있어요)',
      funFact: '자기 몸무게보다 훨씬 무거운 먹이도 번쩍 들어 옮길 수 있어요!',
      narration: '부지런한 개미예요! 더듬이로 친구들과 인사하고, 힘을 합쳐 자기보다 훨씬 무거운 먹이도 번쩍 옮긴답니다.'
    },
    {
      id: 'grasshopper', name: '메뚜기', area: 'meadow', x: 1060, y: 640, phoneX: 655, phoneY: 600, scale: 1, flying: false, sizeMm: 35, pose: 'perch', rot: 0, sprite: 'pose', pscale: 1.15,
      isInsect: true,
      habitat: '풀밭 · 논두렁', season: '여름~가을', food: '풀잎', size: '약 3~4cm',
      safety: 'safe', safetyText: '안전해요 (살살 관찰해요)',
      funFact: '튼튼하고 긴 뒷다리로 자기 몸길이의 20배 가까이 멀리 뛸 수 있어요!',
      narration: '폴짝폴짝 메뚜기예요! 튼튼한 뒷다리로 멀리 뛰어오르고, 싱싱한 풀잎을 아주 좋아해요.'
    },
    {
      id: 'banggaebi', name: '방아깨비', area: 'meadow', x: 1230, y: 765, phoneX: 955, phoneY: 560, scale: 1, flying: false, sizeMm: 65, pose: 'perch', rot: 0, pscale: 0.95, sprite: 'pose',
      isInsect: true,
      habitat: '풀밭 · 공원 잔디', season: '여름~가을', food: '벼과 풀잎', size: '약 5~8cm',
      safety: 'safe', safetyText: '안전해요 (다리가 떨어지지 않게 조심해요)',
      funFact: '머리가 뾰족하고 길쭉해요. 뒷다리를 잡으면 방아를 찧듯 끄덕끄덕 움직여요!',
      narration: '머리가 뾰족한 방아깨비예요! 풀잎처럼 길쭉한 초록 몸 덕분에 풀밭에 숨으면 정말 찾기 어려워요.'
    },
    {
      id: 'mantis', name: '사마귀', area: 'meadow', x: 1330, y: 830, phoneX: 955, phoneY: 800, scale: 1, flying: false, sizeMm: 80, pose: 'stem', rot: 0, sprite: 'pose',
      isInsect: true,
      habitat: '풀밭 · 나뭇가지', season: '여름~가을', food: '다른 작은 곤충', size: '약 7~9cm',
      safety: 'watch', safetyText: '앞다리가 따가우니 눈으로 봐요',
      funFact: '앞다리가 낫처럼 생겼고, 삼각형 머리를 좌우로 빙글빙글 돌릴 수 있어요!',
      narration: '멋진 사냥꾼 사마귀예요! 낫처럼 생긴 앞다리로 먹이를 꽉 잡고, 삼각형 머리를 빙글빙글 돌리며 주변을 살펴요.'
    },
    {
      id: 'pillbug', name: '공벌레', area: 'meadow', x: 440, y: 845, phoneX: 945, phoneY: 858, scale: 1, flying: false, sizeMm: 10, pose: 'ground', rot: -6, sprite: 'pose', pscale: 1.0842, phonePscale: 1.0842,
      isInsect: false, notInsectReason: '다리가 14개인 갑각류예요!',
      habitat: '축축한 돌 밑 · 낙엽 아래', season: '봄~가을', food: '썩은 낙엽', size: '약 1cm',
      safety: 'safe', safetyText: '안전해요 (만진 뒤 손을 씻어요)',
      funFact: '깜짝 놀라면 동그란 공처럼 몸을 말아요! 다리가 14개라 곤충이 아니라 갑각류예요.',
      narration: '데굴데굴 공벌레예요! 놀라면 동그란 공처럼 몸을 마는데, 다리가 열네 개나 되어서 곤충이 아니랍니다.'
    },

    /* === 2. 향기로운 꽃밭 (6) === */
    {
      id: 'cabbage_butterfly', name: '배추흰나비', area: 'flower', x: 320, y: 320, phoneX: 665, phoneY: 173, scale: 1, flying: true, sizeMm: 50, pose: 'perch', phonePscale: 0.5398, rot: 8, phoneSprite: 'assets/insects/pose/cabbage_butterfly_v11.webp', phoneRot: 6, pscale: 0.6501, poseSprite: 'assets/insects/pose/cabbage_butterfly_v11.webp',
      isInsect: true,
      habitat: '꽃밭 · 채소밭', season: '봄~가을', food: '꽃꿀 (애벌레는 배추잎)', size: '날개 약 5cm',
      safety: 'safe', safetyText: '날개 가루가 떨어지니 눈으로 봐요',
      funFact: '하얀 날개에 까만 점이 있어요. 돌돌 말린 빨대 같은 입으로 꽃꿀을 먹어요!',
      narration: '팔랑팔랑 배추흰나비예요! 하얀 날개에 까만 점이 귀엽고, 빨대 같은 입으로 달콤한 꽃꿀을 쪽쪽 먹어요.'
    },
    {
      id: 'swallowtail', name: '호랑나비', area: 'flower', x: 1405, y: 414, phoneX: 930, phoneY: 358, phonePscale: 0.4334, scale: 1, flying: true, sizeMm: 90, pose: 'perch', pscale: 0.5702, rot: -4, phoneSprite: 'assets/insects/pose/swallowtail_v11.webp', phoneRot: -3, poseSprite: 'assets/insects/pose/swallowtail_v11.webp',
      isInsect: true,
      habitat: '꽃밭 · 산기슭', season: '봄~가을', food: '꽃꿀 (애벌레는 귤·산초잎)', size: '날개 약 8~10cm',
      safety: 'safe', safetyText: '눈으로 예쁘게 관찰해요',
      funFact: '노란 날개에 까만 호랑이 줄무늬와 파란·주황 점이 반짝이는 멋진 나비예요!',
      narration: '화려한 호랑나비예요! 노란 날개에 멋진 호랑이 줄무늬가 있고, 꽃밭을 날아다니며 꽃가루를 옮겨 줘요.'
    },
    {
      id: 'honeybee', name: '꿀벌', area: 'flower', x: 1080, y: 458, phoneX: 700, phoneY: 333, scale: 1, flying: true, sizeMm: 13, pose: 'perch', pscale: 1.041, phonePscale: 0.9186, rot: 0, phoneRot: 0,
      hasSfx: true,
      isInsect: true,
      habitat: '꽃밭 · 벌집', season: '봄~가을', food: '꽃꿀 · 꽃가루', size: '약 1.3cm',
      safety: 'watch', safetyText: '침이 있으니 잡지 말고 조심해요!',
      funFact: '엉덩이를 흔드는 8자 춤으로 친구들에게 꽃이 어디 있는지 알려 줘요!',
      narration: '윙윙 바쁜 꿀벌이에요! 꽃가루를 옮겨 열매가 열리게 돕고, 엉덩이 춤으로 친구에게 꽃 위치를 알려 줘요.'
    },
    {
      id: 'hornet', name: '말벌', area: 'flower', x: 578, y: 222, phoneX: 697, phoneY: 449, scale: 1, flying: true, sizeMm: 30, pose: 'perch', phonePscale: 0.654, phoneSprite: 'assets/insects/pose/hornet.webp', poseSprite: 'assets/insects/pose/hornet.webp', phoneRot: -8, rot: 0, pscale: 0.7378,
      isInsect: true,
      habitat: '숲 · 꽃밭 주변', season: '여름~가을', food: '곤충 · 과일즙', size: '약 2.5~4cm',
      safety: 'danger', safetyText: '위험해요! 절대 만지지 말고 조용히 피해요',
      funFact: '꿀벌보다 훨씬 크고 줄무늬가 뚜렷해요. 만나면 팔을 휘두르지 말고 천천히 물러나요!',
      narration: '조심해야 하는 말벌이에요! 꿀벌보다 크고 침이 아주 위험하니, 가까이 가지 말고 조용히 자리를 피해야 해요.'
    },
    {
      id: 'hoverfly', name: '꽃등에', area: 'flower', x: 565, y: 423, phoneX: 812, phoneY: 425, scale: 1, flying: true, sizeMm: 10, pose: 'hover', sprite: 'pose', pscale: 1.2205, phonePscale: 1.0911, phoneRot: -8, rot: 0,
      isInsect: true,
      habitat: '꽃밭 · 공원', season: '봄~가을', food: '꽃꿀 · 꽃가루', size: '약 1cm',
      safety: 'safe', safetyText: '침이 없어서 안전해요!',
      funFact: '벌처럼 노란 줄무늬를 흉내 내지만 침이 없고, 헬리콥터처럼 공중에 가만히 떠요!',
      narration: '벌을 닮은 꽃등에예요! 노란 줄무늬가 있지만 침이 전혀 없고, 헬리콥터처럼 공중에 둥둥 떠서 꽃꿀을 먹어요.'
    },
    {
      id: 'aphid', name: '진딧물', area: 'flower', x: 1448, y: 543, phoneX: 974, phoneY: 437, scale: 1, flying: false, sizeMm: 2.5, pose: 'stem', rot: -12, pscale: 1.2681, sprite: 'pose', phonePscale: 1.2681, phoneRot: 0,
      isInsect: true,
      habitat: '꽃 줄기 · 어린 잎', season: '봄~가을', food: '식물의 즙', size: '약 0.2cm',
      safety: 'safe', safetyText: '아주 작고 안전해요',
      funFact: '달콤한 이슬을 만들어 개미에게 나눠 주고, 개미는 진딧물을 지켜 줘요!',
      narration: '아주 작은 연두색 진딧물이에요! 식물의 즙을 먹고 달콤한 이슬을 만들어 개미와 사이좋게 지낸답니다.'
    },

    /* === 3. 울창한 숲속 (6) === */
    {
      id: 'rhino_beetle', name: '장수풍뎅이', area: 'forest', x: 470, y: 830, phoneX: 538, phoneY: 365, phonePscale: 0.65, scale: 1, flying: false, sizeMm: 60, pose: 'ground', sprite: 'pose',
      isInsect: true,
      habitat: '참나무 숲', season: '여름', food: '참나무 수액', size: '약 4~8cm',
      safety: 'watch', safetyText: '발톱이 따가울 수 있어 조심해요',
      funFact: '수컷 머리에 멋진 큰 뿔이 있고, 힘이 아주 세서 숲속 씨름왕이라고 불러요!',
      narration: '힘센 장수풍뎅이예요! 수컷 머리에는 멋진 큰 뿔이 달려 있고, 여름밤에 참나무의 달콤한 수액을 먹으러 모여요.'
    },
    {
      id: 'stag_beetle', name: '사슴벌레', area: 'forest', x: 1010, y: 800, phoneX: 350, phoneY: 240, phonePscale: 0.66, scale: 1, flying: false, sizeMm: 50, pose: 'ground', sprite: 'pose',
      isInsect: true,
      habitat: '참나무 숲 · 썩은 나무', season: '여름', food: '나무 수액', size: '약 3~7cm',
      safety: 'watch', safetyText: '큰 턱에 손가락이 집히지 않게 조심해요',
      funFact: '사슴 뿔처럼 생긴 크고 튼튼한 턱으로 다른 수컷과 힘겨루기를 해요!',
      narration: '반짝반짝 사슴벌레예요! 사슴 뿔을 닮은 멋진 큰 턱이 있어서, 숲속에서 장수풍뎅이와 인기 대결을 펼친답니다.'
    },
    {
      id: 'cicada', name: '매미', area: 'forest', x: 250, y: 430, phoneX: 250, phoneY: 430, scale: 1, flying: false, sizeMm: 45, pose: 'trunk', sprite: 'pose',
      hasSfx: true,
      isInsect: true,
      habitat: '나무 줄기', season: '여름', food: '나무 수액', size: '약 3~5cm',
      safety: 'safe', safetyText: '안전해요 (소리를 들으며 관찰해요)',
      funFact: '땅속에서 여러 해를 자란 뒤 여름에 나와 수컷만 배의 울음통으로 크게 노래해요!',
      narration: '맴맴맴! 여름 노래꾼 매미예요. 땅속에서 오랫동안 자란 뒤 나무 위로 올라와 수컷이 신나게 노래를 불러요.'
    },
    {
      id: 'longhorn_beetle', name: '하늘소', area: 'forest', x: 300, y: 560, phoneX: 300, phoneY: 560, scale: 1, flying: false, sizeMm: 30, pose: 'trunk', sprite: 'pose',
      isInsect: true,
      habitat: '나무 줄기 · 숲속', season: '여름', food: '나무 껍질 · 수액', size: '약 2~4cm',
      safety: 'watch', safetyText: '턱이 세니까 물리지 않게 조심해요',
      funFact: '몸보다 훨씬 긴 얼룩무늬 더듬이가 멋지고, 놀라면 "끼익끼익" 소리를 내요!',
      narration: '긴 더듬이가 멋진 하늘소예요! 까만 몸에 하얀 점무늬가 있고, 깜짝 놀라면 끼익끼익 귀여운 소리를 낸답니다.'
    },
    {
      id: 'stinkbug', name: '노린재', area: 'forest', x: 1040, y: 530, phoneX: 338, phoneY: 828, phonePscale: 1.0149, scale: 1, flying: false, sizeMm: 15, pose: 'leaf', sprite: 'pose', pscale: 1.1739,
      isInsect: true,
      habitat: '나뭇잎 · 풀숲', season: '봄~가을', food: '식물 즙 · 열매', size: '약 1.5cm',
      safety: 'watch', safetyText: '냄새가 나니 만지지 마요',
      funFact: '방패 모양 등을 가졌고, 위험할 때 고약한 냄새를 뿜어 천적을 쫓아내요!',
      narration: '방패 모양 등을 가진 노린재예요! 깜짝 놀라면 고약한 냄새를 뿜어서 스스로를 지키는 재주가 있어요.'
    },
    {
      id: 'dung_beetle', name: '쇠똥구리', area: 'forest', x: 600, y: 835, phoneX: 320, phoneY: 704, scale: 1, flying: false, sizeMm: 18, pose: 'ground', sprite: 'pose', phonePscale: 1.0218, pscale: 0.9975,
      isInsect: true,
      habitat: '숲속 · 목장 풀밭', season: '여름', food: '동물 똥', size: '약 1.5~2cm',
      safety: 'safe', safetyText: '안전해요 (만진 뒤 손을 씻어요)',
      funFact: '동물의 똥을 동그랗게 굴려 땅속에 묻어 주는 부지런한 자연 청소부예요!',
      narration: '숲속의 청소부 쇠똥구리예요! 동물 똥을 동그랗게 굴려 땅속에 묻어 주어 땅을 깨끗하고 기름지게 만든답니다.'
    },

    /* === 4. 반짝이는 연못가 (6) === */
    {
      id: 'red_dragonfly', name: '고추잠자리', area: 'pond', x: 666, y: 192, phoneX: 666, phoneY: 192, scale: 1, flying: false, sizeMm: 40, pose: 'perch', sprite: 'pose', pscale: 1.0,
      isInsect: true,
      habitat: '연못가 · 가을 하늘', season: '여름~가을', food: '모기 · 파리 등 작은 곤충', size: '약 4cm',
      safety: 'safe', safetyText: '안전해요 (모기를 잡아먹는 고마운 친구!)',
      funFact: '가을이 되면 빨간 고추처럼 물들고, 커다란 겹눈으로 사방을 보며 모기를 잡아요!',
      narration: '빨간 고추잠자리예요! 커다란 눈으로 사방을 잘 보고, 투명한 날개 네 장으로 빠르게 날며 모기를 잡아먹어요.'
    },
    {
      id: 'water_strider', name: '소금쟁이', area: 'pond', x: 1155, y: 705, phoneX: 940, phoneY: 620, scale: 1, flying: false, sizeMm: 15, pose: 'water', sprite: 'pose', rot: -8, pscale: 1.3677, feet: [[0.374,0.091],[0.626,0.091],[0.004,0.369],[0.996,0.369],[0.064,0.995],[0.935,0.995]], phonePscale: 1.4156,
      isInsect: true,
      habitat: '연못 · 시냇물 위', season: '봄~가을', food: '물에 빠진 작은 곤충', size: '약 1.5cm',
      safety: 'safe', safetyText: '안전해요 (물 위를 달리는 모습을 봐요)',
      funFact: '가늘고 긴 다리에 잔털과 기름기가 있어서 물에 빠지지 않고 스케이트처럼 미끄러져요!',
      narration: '물 위의 스케이트 선수 소금쟁이예요! 길고 가벼운 다리 덕분에 물에 빠지지 않고 쓱쓱 미끄러져 다녀요.'
    },
    {
      id: 'diving_beetle', name: '물방개', area: 'pond', x: 1030, y: 650, phoneX: 700, phoneY: 470, scale: 1, flying: false, sizeMm: 35, pose: 'underwater', rot: -20, pscale: 0.70, phonePscale: 0.65, sprite: 'pose',
      isInsect: true,
      habitat: '맑은 연못 · 논', season: '봄~가을', food: '작은 물속 생물', size: '약 3~4cm',
      safety: 'safe', safetyText: '안전해요',
      funFact: '노처럼 생긴 뒷다리로 헤엄치고, 꽁무니에 공기 방울을 달고 물속으로 잠수해요!',
      narration: '수영 대장 물방개예요! 매끈한 배 모양 몸과 노 같은 뒷다리로 물속을 헤엄치고, 공기 방울을 달고 잠수해요.'
    },
    {
      id: 'mosquito', name: '모기', area: 'pond', x: 805, y: 345, phoneX: 790, phoneY: 285, scale: 1, flying: true, sizeMm: 5, pose: 'hover', pscale: 1.4316, sprite: 'pose', phonePscale: 1.4316,
      hasSfx: true,
      isInsect: true,
      habitat: '물웅덩이 · 풀숲', season: '여름~가을', food: '꽃꿀 (암컷은 알 낳을 때 피)', size: '약 0.5cm',
      safety: 'watch', safetyText: '물리면 가려워요! 조심해요',
      funFact: '어릴 때는 물속에서 "장구벌레"로 살다가, 자라면 날개를 달고 날아올라요!',
      narration: '윙윙 날아다니는 모기예요! 어릴 때는 물속에서 장구벌레로 자라고, 암컷 모기가 피를 빨면 피부가 가려워져요.'
    },
    {
      id: 'fly', name: '파리', area: 'pond', x: 470, y: 700, phoneX: 620, phoneY: 710, scale: 1, flying: true, sizeMm: 7, pose: 'perch', sprite: 'pose', pscale: 1.0949, phonePscale: 1.0905,
      isInsect: true,
      habitat: '집 주변 · 들판', season: '봄~가을', food: '음식물 · 과일즙', size: '약 0.7cm',
      safety: 'watch', safetyText: '위생을 위해 만지지 마요',
      funFact: '발바닥에 작은 빨판이 있어서 유리창이나 천장에도 거꾸로 척척 붙을 수 있어요!',
      narration: '앞다리를 쓱쓱 비비는 파리예요! 발바닥에 빨판이 있어서 천장에도 거꾸로 매달릴 수 있답니다.'
    },
    {
      id: 'snail', name: '달팽이', area: 'pond', x: 270, y: 810, phoneX: 655, phoneY: 842, scale: 1, flying: false, sizeMm: 30, pose: 'ground', sprite: 'pose',
      isInsect: false, notInsectReason: '다리가 없는 연체동물이에요!',
      habitat: '축축한 풀숲 · 연못가', season: '봄~가을 (비 오는 날)', food: '나뭇잎 · 채소', size: '약 3cm',
      safety: 'safe', safetyText: '안전해요 (만진 뒤 꼭 손을 씻어요)',
      funFact: '등에 단단한 집을 지고 다니며, 다리가 없고 몸이 말랑말랑해서 곤충이 아니에요!',
      narration: '느릿느릿 달팽이예요! 등에 둥근 집을 지고 다니고, 다리가 없어서 곤충이 아니라 연체동물이랍니다.'
    },

    /* === 5. 별빛 밤의 들판 (6) === */
    {
      id: 'firefly', name: '반딧불이', area: 'night', x: 330, y: 430, phoneX: 660, phoneY: 360, scale: 1, flying: true, sizeMm: 15, pose: 'glow', pscale: 1.1048, phonePscale: 1.1048,
      isInsect: true,
      habitat: '맑은 시냇가 · 밤 풀밭', season: '여름 밤', food: '이슬 (애벌레는 다슬기)', size: '약 1.5cm',
      safety: 'safe', safetyText: '소중한 곤충이니 눈으로만 봐요',
      funFact: '배 끝에서 뜨겁지 않은 노란빛을 반짝이며 짝을 찾아요. 깨끗한 곳에서만 살아요!',
      narration: '반짝반짝 반딧불이예요! 깜깜한 여름밤에 배 끝에서 예쁜 노란빛을 내며 날아다니는 아주 소중한 곤충이에요.'
    },
    {
      id: 'cricket', name: '귀뚜라미', area: 'night', x: 1010, y: 835, phoneX: 940, phoneY: 850, scale: 1, flying: false, sizeMm: 20, pose: 'ground', sprite: 'pose',
      hasSfx: true,
      isInsect: true,
      habitat: '풀밭 · 돌 밑', season: '가을 밤', food: '풀 · 작은 곤충', size: '약 2cm',
      safety: 'safe', safetyText: '안전해요',
      funFact: '가을 밤에 수컷이 양쪽 날개를 비벼 "귀뚤귀뚤" 예쁜 노래를 들려줘요!',
      narration: '가을 밤의 음악가 귀뚜라미예요! 수컷이 양쪽 날개를 비벼 귀뚤귀뚤 아름다운 노래를 불러 준답니다.'
    },
    {
      id: 'katydid', name: '여치', area: 'night', x: 230, y: 720, phoneX: 650, phoneY: 730, scale: 1, flying: false, sizeMm: 40, pose: 'perch', rot: -12, sprite: 'pose',
      hasSfx: true,
      isInsect: true,
      habitat: '키 큰 풀밭 · 덤불', season: '여름~가을', food: '풀 · 작은 곤충', size: '약 4cm',
      safety: 'watch', safetyText: '턱이 세니 손가락을 조심해요',
      funFact: '풀잎처럼 넓은 초록 날개와 아주 긴 더듬이가 있고, "찌르르르" 씩씩하게 울어요!',
      narration: '초록 날개가 멋진 여치예요! 아주 긴 더듬이를 흔들며 찌르르르 힘차게 노래하는 풀밭의 가수예요.'
    },
    {
      id: 'bush_cricket', name: '베짱이', area: 'night', x: 1290, y: 720, phoneX: 900, phoneY: 735, scale: 1, flying: false, sizeMm: 35, pose: 'perch', rot: 8, sprite: 'pose',
      hasSfx: true,
      isInsect: true,
      habitat: '풀숲 · 나뭇잎', season: '여름 밤', food: '작은 곤충 · 풀잎', size: '약 3~4cm',
      safety: 'safe', safetyText: '안전해요',
      funFact: '연두색 몸에 등에 갈색 줄무늬가 있고, 여름 밤에 "찌르르" 노래하는 멋진 음악가예요!',
      narration: '여름 밤 노래 친구 베짱이예요! 연두색 몸에 갈색 줄이 멋지게 나 있고, 밤마다 찌르르 노래를 부른답니다.'
    },
    {
      id: 'moth', name: '나방', area: 'night', x: 1340, y: 605, phoneX: 912, phoneY: 500, phonePscale: 0.876, scale: 1, flying: false, sizeMm: 50, pose: 'leaf', rot: -10, sprite: 'pose', phoneSprite: 'assets/insects/pose/moth_phone.webp',
      isInsect: true,
      habitat: '밤 풀밭 · 불빛 주변', season: '봄~가을 밤', food: '꽃꿀 · 나무 수액', size: '날개 약 4~6cm',
      safety: 'safe', safetyText: '날개 가루가 묻으니 눈으로 봐요',
      funFact: '나비와 닮았지만 주로 밤에 날고, 더듬이가 깃털처럼 보송보송하게 생겼어요!',
      narration: '밤하늘의 친구 나방이에요! 나비와 비슷하지만 주로 밤에 활동하고, 깃털처럼 보송보송한 더듬이를 가졌어요.'
    },
    {
      id: 'spider', name: '거미', area: 'night', x: 1235, y: 760, phoneX: 960, phoneY: 760, scale: 1, flying: false, sizeMm: 15, pose: 'perch', sprite: 'pose', pscale: 1.0779, phonePscale: 1.0779,
      isInsect: false, notInsectReason: '다리가 8개, 몸이 2부분인 거미류예요!',
      habitat: '나뭇가지 · 풀숲', season: '봄~가을', food: '모기 · 파리 등 곤충', size: '약 1~2cm',
      safety: 'watch', safetyText: '눈으로 관찰해요',
      funFact: '엉덩이에서 실을 뽑아 거미줄을 쳐요! 다리가 8개여서 곤충(다리 6개)이 아니에요.',
      narration: '거미줄을 치는 거미예요! 다리가 여덟 개이고 몸이 두 부분으로 나뉘어 있어서, 다리가 여섯 개인 곤충과는 다르답니다.'
    }
  ],

  /* UI & 교실 음성 대사 */
  lines: {
    intro_shrink: '작아작아 머신 출발! 우와, 풀잎이 나무처럼 커졌어요! 이제 곤충 친구들을 만나러 가 볼까요?',
    arrive_meadow: '거대한 풀밭에 도착했어요! 땅을 콕 눌러 걸어가 보고, 곤충 친구를 만나 보세요.',
    arrive_flower: '향기로운 꽃밭이에요! 알록달록 꽃 사이로 어떤 곤충이 날아다닐까요?',
    arrive_forest: '울창한 숲속에 왔어요! 커다란 나무와 도토리 사이에 멋진 곤충이 숨어 있어요.',
    arrive_pond: '반짝이는 연못가예요! 물 위와 연잎 주변을 자세히 살펴볼까요?',
    arrive_night: '별빛이 반짝이는 밤의 들판이에요! 풀벌레 노랫소리를 들어 보세요.',
    all_done: '우와! 서른 마리 친구를 모두 만났어요! 이제 작아작아 머신을 타고 원래 크기로 다시 커질 시간이에요! 정말 최고예요!',
    quiz_correct: '정답이에요! 정말 똑똑한 곤충 탐험가네요!',
    quiz_retry: '아쉬워요, 다시 한 번 천천히 생각해 볼까요?',
    body_intro: '곤충의 몸은 머리, 가슴, 배 세 부분으로 나뉘고, 다리가 여섯 개, 더듬이가 두 개 있어요!',
    body_head: '머리에는 눈과 입, 그리고 냄새를 맡고 느끼는 더듬이 두 개가 있어요!',
    body_thorax: '가슴에는 튼튼한 다리 여섯 개와 날개가 붙어 있어요!',
    body_abdomen: '배에는 먹이를 소화하고 숨을 쉬는 기관이 들어 있어요!',
    body_antennae: '더듬이는 두 개예요! 냄새를 맡고 친구와 인사하는 데 써요.',
    body_legs: '곤충의 다리는 왼쪽 세 개, 오른쪽 세 개, 모두 여섯 개예요! 거미는 여덟 개라 곤충이 아니에요.'
  }
};
