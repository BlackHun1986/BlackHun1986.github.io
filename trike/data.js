/* 트리의 모험 – 지역과 친구 데이터 */
window.GAME_DATA = {
  hero: {
    name: '트리', img: 'assets/chars/hero.webp', w: 640, h: 362,
    // 다리 영역(원본 픽셀): 이 줄 아래부터 다리가 앞뒤로 흔들려요.
    legTop: 236,
    // [시작x, 끝x, 위상] – 뒷다리(가까운), 뒷다리(먼), 앞다리(가까운), 앞다리(먼)
    legs: [[150, 250, 0], [250, 332, Math.PI], [332, 426, Math.PI + 0.25], [426, 640, 0.25]],
    worldW: 390, pitch: 1.6, rate: 0.9,
    // 미리 만든 AI 목소리(tools/build_voices.py): Microsoft Edge 신경망 음성
    voice: { name: 'ko-KR-SunHiNeural', pitch: '+28Hz', rate: '-6%' }
  },
  // 왼쪽에서 오른쪽 순서로 이어져요.
  areas: [
    { id: 'beach', name: '바닷가', icon: '🏖️', bg: 'assets/bg/beach.webp', yMin: 590, yMax: 870,
      arrive: '반짝반짝 바닷가에 왔어요! 파도 소리가 들려요.' },
    { id: 'field', name: '들판', icon: '🌾', bg: 'assets/bg/field.webp', yMin: 560, yMax: 870,
      arrive: '넓고 푸른 들판이에요! 친구들이 어디 있을까?' },
    { id: 'forest', name: '숲', icon: '🌲', bg: 'assets/bg/forest.webp', yMin: 630, yMax: 870,
      arrive: '햇살이 반짝이는 숲에 왔어요!' },
    { id: 'lake', name: '호숫가', icon: '💧', bg: 'assets/bg/lake.webp', yMin: 610, yMax: 870,
      arrive: '맑은 호숫가에 왔어요! 폭포도 보여요.' },
    { id: 'volcano', name: '화산 마을', icon: '🌋', bg: 'assets/bg/volcano.webp', yMin: 560, yMax: 870,
      arrive: '따뜻한 화산 마을에 왔어요! 저 멀리 화산이 김을 뿜어요.' }
  ],
  // facing: 그림이 보는 방향(1=오른쪽, -1=왼쪽). worldW: 가장 가까울 때 세계 너비.
  friends: [
    { id: 'korea', rate: 0.92, area: 'field', x: 470, y: 700, name: '코리아케라톱스', short: '코리아', img: 'assets/chars/korea.webp', w: 480, h: 282, facing: -1, worldW: 288, pitch: 1.35, tag: '한국 공룡',voice: { name: 'ko-KR-SunHiNeural', pitch: '+14Hz', rate: '-2%' },
      
      greet: '안녕, 트리! 나는 코리아케라톱스야. 이름에 우리나라 코리아가 들어 있어!',
      q: [
        { icon: '🇰🇷', label: '어디서 발견됐어?', ask: '너는 어디에서 발견됐어?', a: '내 화석은 우리나라 경기도 화성의 바닷가 바위에서 발견됐어. 한국에서 찾은 뿔공룡이야!' },
        { icon: '🏊', label: '꼬리가 왜 넓적해?', ask: '꼬리가 왜 그렇게 넓적해?', a: '내 꼬리는 위아래로 높고 납작해. 그래서 물에서 헤엄을 잘 쳤을지도 몰라!' }
      ],
      bye: '우리 트리케라톱스 친구랑 나는 먼 친척이야. 또 놀러 와!' },
    { id: 'parasaur', rate: 0.9, area: 'field', x: 1180, y: 640, name: '파라사우롤로푸스', short: '파라', img: 'assets/chars/parasaur.webp', w: 540, h: 335, facing: 1, worldW: 412, pitch: 1.15,voice: { name: 'ko-KR-HyunsuMultilingualNeural', pitch: '+6Hz', rate: '-4%' },
      
      greet: '뿌우우우! 안녕, 트리! 나는 파라사우롤로푸스야. 머리에 긴 볏이 있지?',
      q: [
        { icon: '🎺', label: '볏으로 뭐 해?', ask: '머리 볏으로 뭘 해?', a: '내 볏 속은 비어 있는 긴 관이야. 바람을 불면 뿌우~ 하고 나팔 같은 소리가 나. 멀리 있는 친구를 부를 때 써!' },
        { icon: '🍃', label: '뭐 먹어?', ask: '너는 뭘 먹어?', a: '나는 풀과 나뭇잎을 먹어. 입 안에 작은 이빨이 아주 많아서 잎을 꼭꼭 잘 씹을 수 있어.' }
      ],
      bye: '뿌우~ 잘 가, 트리! 숲에도 친구들이 있대!' },
    { id: 'stego', rate: 0.88, area: 'forest', x: 1150, y: 720, name: '스테고사우루스', short: '스테고', img: 'assets/chars/stego.webp', w: 560, h: 321, facing: -1, worldW: 475, pitch: 1.1,voice: { name: 'ko-KR-InJoonNeural', pitch: '+0Hz', rate: '-6%' },
      
      greet: '안녕, 트리! 나는 스테고사우루스야. 등에 커다란 골판이 줄지어 있어.',
      q: [
        { icon: '🔶', label: '등에 있는 건 뭐야?', ask: '등에 있는 큰 판은 뭐야?', a: '이건 골판이야. 햇볕을 쬐어 몸을 데우거나, 친구들에게 멋지게 보이려고 썼을 거래.' },
        { icon: '🧠', label: '비밀 알려줘!', ask: '비밀 하나 알려 줘!', a: '쉿! 내 몸은 버스처럼 크지만, 뇌는 호두만큼 작았대. 히히!' }
      ],
      bye: '꼬리 끝 뾰족한 가시로 나를 지킬 수 있어. 조심히 가, 트리!' },
    { id: 'babyrex', rate: 0.94, area: 'forest', x: 430, y: 790, name: '아기 티라노사우루스', short: '아기 티라노', img: 'assets/chars/babyrex.webp', w: 460, h: 381, facing: -1, worldW: 250, pitch: 1.55,voice: { name: 'ko-KR-SunHiNeural', pitch: '+38Hz', rate: '+0%' },
      
      greet: '어, 안녕! 나는 아기 티라노사우루스야. 무서워하지 마, 나는 친구랑 노는 게 좋아!',
      q: [
        { icon: '🪶', label: '몸에 털이 있어?', ask: '몸에 보송보송한 게 털이야?', a: '응! 아기 티라노는 보송보송한 깃털이 있었을지도 몰라. 그래서 따뜻해.' },
        { icon: '🚌', label: '얼마나 커져?', ask: '너는 얼마나 커져?', a: '지금은 작지만, 어른이 되면 버스만큼 길어져! 무는 힘도 아주아주 세지지.' }
      ],
      bye: '우리 내일 또 숨바꼭질하자! 안녕, 트리!' },
    { id: 'brachio', rate: 0.85, area: 'lake', x: 1170, y: 690, name: '브라키오사우루스', short: '브라키오', img: 'assets/chars/brachio.webp', w: 435, h: 547, facing: -1, worldW: 475, pitch: 0.95,voice: { name: 'ko-KR-InJoonNeural', pitch: '-8Hz', rate: '-12%' },
      
      greet: '어이쿠, 꼬마 친구! 안녕, 트리! 나는 키다리 브라키오사우루스란다.',
      q: [
        { icon: '📏', label: '키가 얼마나 커?', ask: '키가 얼마나 커요?', a: '목을 쭉 펴면 4층 건물만큼 높아. 그래서 높은 나무 꼭대기 잎도 냠냠 먹을 수 있지.' },
        { icon: '🦵', label: '다리가 신기해!', ask: '앞다리가 더 길어요?', a: '맞아! 나는 앞다리가 뒷다리보다 길어. 그래서 몸이 기린처럼 앞쪽이 높단다.' }
      ],
      bye: '호수 물 마시고 쉬어 가렴. 조심히 가, 트리!' },
    { id: 'ptera', rate: 0.93, area: 'beach', x: 1210, y: 650, fly: 320, name: '프테라노돈', short: '프테라노돈', img: 'assets/chars/ptera.webp', w: 560, h: 296, facing: -1, worldW: 450, pitch: 1.4, tag: '공룡의 친구',voice: { name: 'ko-KR-SunHiNeural', pitch: '+6Hz', rate: '+2%' },
      
      greet: '끼룩! 안녕, 트리! 나는 하늘을 나는 프테라노돈이야.',
      q: [
        { icon: '🐟', label: '뭐 먹어?', ask: '너는 뭘 먹어?', a: '나는 바다 위를 날다가 부리로 물고기를 쏙 잡아먹어. 그런데 부리에 이빨은 없어!' },
        { icon: '🤫', label: '비밀 알려줘!', ask: '비밀 하나 알려 줘!', a: '쉿! 사실 나는 공룡이 아니야. 공룡과 같은 때 살았던 하늘을 나는 파충류, 익룡이야.' }
      ],
      bye: '날개를 펴면 어른 두 명이 누운 것보다 길어! 끼룩, 잘 가!' },
    { id: 'ankylo', rate: 0.86, area: 'volcano', x: 1130, y: 760, name: '안킬로사우루스', short: '안킬로', img: 'assets/chars/ankylo.webp', w: 540, h: 241, facing: -1, worldW: 475, pitch: 1.0,voice: { name: 'ko-KR-InJoonNeural', pitch: '-4Hz', rate: '-8%' },
      
      greet: '안녕, 트리! 나는 안킬로사우루스야. 몸이 단단한 갑옷으로 덮여 있지.',
      q: [
        { icon: '🛡️', label: '갑옷이 있어?', ask: '정말 갑옷을 입었어?', a: '응! 내 등에는 뼈로 된 단단한 판이 잔뜩 있어. 탱크처럼 튼튼하지!' },
        { icon: '🔨', label: '꼬리 끝은 뭐야?', ask: '꼬리 끝에 동그란 건 뭐야?', a: '이건 꼬리 곤봉이야. 무서운 공룡이 오면 꼬리를 휙 휘둘러서 나를 지켜.' }
      ],
      bye: '화산 마을은 따뜻해서 좋아. 조심히 가, 트리!' },
    { id: 'pachy', rate: 0.9, area: 'volcano', x: 430, y: 680, name: '파키케팔로사우루스', short: '파키', img: 'assets/chars/pachy.webp', w: 460, h: 383, facing: -1, worldW: 275, pitch: 1.3,voice: { name: 'ko-KR-HyunsuMultilingualNeural', pitch: '+12Hz', rate: '+0%' },
      
      greet: '안녕, 트리! 나는 파키케팔로사우루스야. 내 동그란 머리 좀 봐!',
      q: [
        { icon: '⛑️', label: '머리가 왜 동그래?', ask: '머리가 왜 그렇게 동그래?', a: '내 머리뼈는 헬멧처럼 아주 두꺼워. 어른 손 한 뼘보다도 두꺼웠대!' },
        { icon: '🤝', label: '머리로 뭐 해?', ask: '그 머리로 뭘 해?', a: '친구들끼리 머리로 콩콩 밀기 놀이를 했을지도 몰라. 그래도 우리는 사이좋게 지내!' }
      ],
      bye: '두 발로 씩씩하게 걷는 것도 자신 있어. 안녕, 트리!' },
    { id: 'plesio', rate: 0.87, area: 'beach', x: 760, y: 470, swim: true, name: '플레시오사우루스', short: '플레시오', img: 'assets/chars/plesio.webp', w: 560, h: 206, facing: -1, worldW: 600, pitch: 1.2, tag: '공룡의 친구',voice: { name: 'ko-KR-SunHiNeural', pitch: '-6Hz', rate: '-8%' },
      
      greet: '첨벙! 안녕, 트리! 나는 바다에 사는 플레시오사우루스야.',
      q: [
        { icon: '🫧', label: '물속에서 숨 쉬어?', ask: '너는 물속에서 숨을 쉬어?', a: '아니, 나는 물고기가 아니라서 숨을 쉬러 물 위로 올라와야 해. 지금처럼 고개를 쏙 내밀지!' },
        { icon: '🏊', label: '어떻게 헤엄쳐?', ask: '너는 어떻게 헤엄쳐?', a: '나는 다리 대신 노처럼 생긴 지느러미가 네 개 있어. 바다거북처럼 휘휘 저어서 헤엄쳐.' }
      ],
      bye: '나는 공룡이 아니라 바다 파충류야. 그래도 우리는 친구지! 첨벙첨벙, 안녕!' },
    { id: 'proto', rate: 0.93, area: 'beach', x: 420, y: 800, name: '프로토케라톱스', short: '프로토', img: 'assets/chars/proto.webp', w: 440, h: 262, facing: 1, worldW: 270, pitch: 1.45,voice: { name: 'ko-KR-SunHiNeural', pitch: '+20Hz', rate: '+2%' },
      
      greet: '안녕, 트리! 나는 프로토케라톱스야. 너처럼 목에 프릴이 있지?',
      q: [
        { icon: '🐑', label: '얼마나 커?', ask: '너는 얼마나 커?', a: '나는 양 한 마리만 해. 트리케라톱스보다 훨씬 작지만, 우리는 같은 뿔공룡 가족이야.' },
        { icon: '🏜️', label: '어디에 살았어?', ask: '너는 어디에 살았어?', a: '나는 몽골의 모래 사막에 살았어. 거기서 내 화석이 아주 많이 발견됐대. 그래서 모래밭이 좋아!' }
      ],
      bye: '모래 위를 걸으면 발자국이 콕콕 생겨. 재밌지? 또 만나, 트리!' },
    { id: 'maia', rate: 0.86, area: 'field', x: 900, y: 845, name: '마이아사우라', short: '마이아', img: 'assets/chars/maia.webp', w: 560, h: 348, facing: 1, worldW: 400, pitch: 1.2,voice: { name: 'ko-KR-SunHiNeural', pitch: '-10Hz', rate: '-10%' },
      
      greet: '안녕, 트리! 나는 마이아사우라야. 옆에 있는 꼬마는 내 아기란다.',
      q: [
        { icon: '💕', label: '이름이 무슨 뜻이야?', ask: '이름이 무슨 뜻이에요?', a: '내 이름은 착한 엄마 도마뱀이라는 뜻이야. 아기가 클 때까지 둥지에서 먹이를 가져다주며 돌봤단다.' },
        { icon: '🪺', label: '둥지는 어디 있어?', ask: '둥지는 어디에 있어요?', a: '우리는 친구들과 한곳에 모여서 흙으로 둥지를 만들었어. 둥지마다 알이 여러 개 있었지.' }
      ],
      bye: '우리 아기랑도 친구 해 줘서 고마워. 잘 가렴, 트리!' },
    { id: 'ovi', rate: 0.94, area: 'forest', x: 780, y: 690, name: '오비랍토르', short: '오비', img: 'assets/chars/ovi.webp', w: 480, h: 332, facing: 1, worldW: 330, pitch: 1.5,voice: { name: 'ko-KR-SunHiNeural', pitch: '+24Hz', rate: '+0%' },
      
      greet: '안녕, 트리! 나는 깃털이 보송보송한 오비랍토르야.',
      q: [
        { icon: '🥚', label: '이름이 무슨 뜻이야?', ask: '이름이 무슨 뜻이야?', a: '내 이름은 알 도둑이라는 뜻이야. 옛날 사람들이 내가 다른 공룡 알을 훔친 줄 알았거든.' },
        { icon: '🤫', label: '비밀 알려줘!', ask: '비밀 하나 알려 줘!', a: '쉿! 사실 나는 내 알을 품고 지키던 착한 엄마 아빠였어. 새처럼 둥지 위에 앉아서 말이야!' }
      ],
      bye: '나는 이빨 없는 부리로 열매도 콕콕 먹어. 안녕, 트리!' },
    { id: 'spino', rate: 0.88, area: 'lake', x: 390, y: 690, name: '스피노사우루스', short: '스피노', img: 'assets/chars/spino.webp', w: 560, h: 353, facing: -1, worldW: 450, pitch: 1.0,voice: { name: 'ko-KR-HyunsuMultilingualNeural', pitch: '-6Hz', rate: '-6%' },
      
      greet: '안녕, 트리! 나는 등에 커다란 돛이 있는 스피노사우루스야.',
      q: [
        { icon: '🐟', label: '뭐 먹어?', ask: '너는 뭘 먹어?', a: '나는 물고기를 제일 좋아해! 악어처럼 길쭉한 주둥이로 물속 물고기를 덥석 잡아.' },
        { icon: '📏', label: '얼마나 커?', ask: '너는 얼마나 커?', a: '나는 고기를 먹는 공룡 중에서 몸이 가장 길었어. 티라노사우루스보다도 길었대!' }
      ],
      bye: '나는 헤엄도 잘 쳐. 호수에서 또 만나자, 트리!' },
    { id: 'edmonto', rate: 0.9, area: 'lake', x: 790, y: 835, name: '에드몬토사우루스', short: '에드몬토', img: 'assets/chars/edmonto.webp', w: 560, h: 261, facing: -1, worldW: 420, pitch: 1.1,voice: { name: 'ko-KR-InJoonNeural', pitch: '+6Hz', rate: '-4%' },
      
      greet: '안녕, 트리! 나는 오리 주둥이 공룡 에드몬토사우루스야.',
      q: [
        { icon: '🦷', label: '이빨이 있어?', ask: '너는 이빨이 있어?', a: '응! 입 안쪽에 작은 이빨이 수백 개나 빼곡하게 줄지어 있어. 질긴 풀도 쓱쓱 갈아 먹지.' },
        { icon: '🏡', label: '트리를 알아?', ask: '너는 트리케라톱스를 알아?', a: '그럼! 나는 트리케라톱스랑 같은 때, 같은 곳에 살았어. 우리는 이웃사촌이야!' }
      ],
      bye: '우리는 큰 무리를 지어 함께 여행했어. 너도 즐거운 여행 해!' }
  ],
  // 여러 곳에서 쓰는 짧은 말({area}, {short}는 바꿔 넣어요)
  lines: {
    map: '어디로 갈까?',
    book: '트리의 친구 수첩이에요! 만난 친구를 눌러 봐.',
    soundon: '소리를 켰어요!',
    where: '{area}에 가면 만날 수 있어요!',
    byehero: '안녕, {short}!'
  },
  intro: '안녕! 나는 아기 트리케라톱스 트리야. 오늘은 트리의 모험을 떠나 볼 거야. 땅을 콕 누르면 내가 걸어갈게. 우리 같이 공룡 친구들을 만나러 가자!',
  allDone: '우와! 공룡 친구 열네 명을 모두 만났어요! 바닷가부터 화산 마을까지, 트리의 여행 수첩이 스티커로 꽉 찼어요. 정말 멋진 여행이었어!'
};
