/* 한글 놀이터 v2 — 전체 학습 데이터, 48종 그림책 낱말, 문장, 획순, 스티커 도감 */
window.HANGUL_DATA = (() => {
  const CHO_ALL = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  const JUNG_ALL = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
  const JONG_ALL = ['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];

  function combine(cho, jung, jong = '') {
    const ci = CHO_ALL.indexOf(cho);
    const vi = JUNG_ALL.indexOf(jung);
    const ji = JONG_ALL.indexOf(jong);
    if (ci < 0 || vi < 0 || ji < 0) return '';
    return String.fromCharCode(0xAC00 + ci * 21 * 28 + vi * 28 + ji);
  }

  const BASIC_CONSONANTS = [
    { ch: 'ㄱ', name: '기역', word: '기차', img: 'img/w_기차.webp', audio: 'j_g', nameAudio: 'jn_g', color: '#FF7B54' },
    { ch: 'ㄴ', name: '니은', word: '나비', img: 'img/w_나비.webp', audio: 'j_n', nameAudio: 'jn_n', color: '#FFB26B' },
    { ch: 'ㄷ', name: '디귿', word: '두부', img: 'img/w_두부.webp', audio: 'j_d', nameAudio: 'jn_d', color: '#FFD56F' },
    { ch: 'ㄹ', name: '리을', word: '라면', img: 'img/w_고구마.webp', audio: 'j_r', nameAudio: 'jn_r', color: '#93D9A3' },
    { ch: 'ㅁ', name: '미음', word: '모자', img: 'img/w_모자.webp', audio: 'j_m', nameAudio: 'jn_m', color: '#6CC4A1' },
    { ch: 'ㅂ', name: '비읍', word: '바나나', img: 'img/w_바나나.webp', audio: 'j_b', nameAudio: 'jn_b', color: '#5DA7DB' },
    { ch: 'ㅅ', name: '시옷', word: '사과', img: 'img/w_사과.webp', audio: 'j_s', nameAudio: 'jn_s', color: '#7A86B6' },
    { ch: 'ㅇ', name: '이응', word: '오리', img: 'img/w_오리.webp', audio: 'j_ng', nameAudio: 'jn_ng', color: '#A876D8' },
    { ch: 'ㅈ', name: '지읒', word: '자동차', img: 'img/w_버스.webp', audio: 'j_j', nameAudio: 'jn_j', color: '#E07A9A' },
    { ch: 'ㅊ', name: '치읓', word: '치즈', img: 'img/w_우유.webp', audio: 'j_ch', nameAudio: 'jn_ch', color: '#F28B82' },
    { ch: 'ㅋ', name: '키읔', word: '코끼리', img: 'img/w_코끼리.webp', audio: 'j_k', nameAudio: 'jn_k', color: '#F6AE2D' },
    { ch: 'ㅌ', name: '티읕', word: '토마토', img: 'img/w_사과.webp', audio: 'j_t', nameAudio: 'jn_t', color: '#86BBD8' },
    { ch: 'ㅍ', name: '피읖', word: '포도', img: 'img/w_포도.webp', audio: 'j_p', nameAudio: 'jn_p', color: '#9D79BC' },
    { ch: 'ㅎ', name: '히읗', word: '하마', img: 'img/w_하마.webp', audio: 'j_h', nameAudio: 'jn_h', color: '#FF85A1' },
  ];

  const BASIC_VOWELS = [
    { ch: 'ㅏ', name: '아', word: '아기', img: 'img/w_아기.webp', audio: 'v_a', nameAudio: 'v_a', color: '#FF7B54' },
    { ch: 'ㅑ', name: '야', word: '야호', img: 'img/w_무지개.webp', audio: 'v_ya', nameAudio: 'v_ya', color: '#FF9E64' },
    { ch: 'ㅓ', name: '어', word: '어머니', img: 'img/mascot_hi.webp', audio: 'v_eo', nameAudio: 'v_eo', color: '#F6BD60' },
    { ch: 'ㅕ', name: '여', word: '여우', img: 'img/w_여우.webp', audio: 'v_yeo', nameAudio: 'v_yeo', color: '#84C7AE' },
    { ch: 'ㅗ', name: '오', word: '오리', img: 'img/w_오리.webp', audio: 'v_o', nameAudio: 'v_o', color: '#5DA7DB' },
    { ch: 'ㅛ', name: '요', word: '요리', img: 'img/w_두부.webp', audio: 'v_yo', nameAudio: 'v_yo', color: '#7D98D8' },
    { ch: 'ㅜ', name: '우', word: '우유', img: 'img/w_우유.webp', audio: 'v_u', nameAudio: 'v_u', color: '#9E82D8' },
    { ch: 'ㅠ', name: '유', word: '우유', img: 'img/w_우유.webp', audio: 'v_yu', nameAudio: 'v_yu', color: '#C87AC8' },
    { ch: 'ㅡ', name: '으', word: '으쓱', img: 'img/mascot_cheer.webp', audio: 'v_eu', nameAudio: 'v_eu', color: '#E07A9A' },
    { ch: 'ㅣ', name: '이', word: '이빨', img: 'img/w_아기.webp', audio: 'v_i', nameAudio: 'v_i', color: '#5BB5A2' },
  ];

  const DOUBLE_CONSONANTS = [
    { ch: 'ㄲ', name: '쌍기역', word: '까치', img: 'img/w_까치.webp', audio: 'j_kk', nameAudio: 'jn_kk', color: '#F28444' },
    { ch: 'ㄸ', name: '쌍디귿', word: '딸기', img: 'img/w_딸기.webp', audio: 'j_tt', nameAudio: 'jn_tt', color: '#E76F51' },
    { ch: 'ㅃ', name: '쌍비읍', word: '빵', img: 'img/w_집.webp', audio: 'j_pp', nameAudio: 'jn_pp', color: '#E9C46A' },
    { ch: 'ㅆ', name: '쌍시옷', word: '씨앗', img: 'img/w_꽃.webp', audio: 'j_ss', nameAudio: 'jn_ss', color: '#2A9D8F' },
    { ch: 'ㅉ', name: '쌍지읒', word: '찌개', img: 'img/w_두부.webp', audio: 'j_jj', nameAudio: 'jn_jj', color: '#8E7DBE' },
  ];

  const COMPOUND_VOWELS = [
    { ch: 'ㅐ', name: '애', word: '개구리', img: 'img/w_개구리.webp', audio: 'v_ae', nameAudio: 'v_ae', color: '#F4A261' },
    { ch: 'ㅒ', name: '얘', word: '얘기', img: 'img/mascot_hi.webp', audio: 'v_yae', nameAudio: 'v_yae', color: '#E76F51' },
    { ch: 'ㅔ', name: '에', word: '세수', img: 'img/w_물.webp', audio: 'v_e', nameAudio: 'v_e', color: '#E9C46A' },
    { ch: 'ㅖ', name: '예', word: '예뻐요', img: 'img/w_꽃.webp', audio: 'v_ye', nameAudio: 'v_ye', color: '#70C1B3' },
    { ch: 'ㅘ', name: '와', word: '사과', img: 'img/w_사과.webp', audio: 'v_wa', nameAudio: 'v_wa', color: '#5DA7DB' },
    { ch: 'ㅙ', name: '왜', word: '왜요', img: 'img/mascot_think.webp', audio: 'v_wae', nameAudio: 'v_wae', color: '#7B8CDE' },
    { ch: 'ㅚ', name: '외', word: '외출', img: 'img/w_가방.webp', audio: 'v_oe', nameAudio: 'v_oe', color: '#9D79BC' },
    { ch: 'ㅝ', name: '워', word: '고마워', img: 'img/mascot_cheer.webp', audio: 'v_wo', nameAudio: 'v_wo', color: '#D87CAC' },
    { ch: 'ㅞ', name: '웨', word: '스웨터', img: 'img/w_모자.webp', audio: 'v_we', nameAudio: 'v_we', color: '#F28B82' },
    { ch: 'ㅟ', name: '위', word: '다람쥐', img: 'img/w_다람쥐.webp', audio: 'v_wi', nameAudio: 'v_wi', color: '#6CC4A1' },
    { ch: 'ㅢ', name: '의', word: '의자', img: 'img/w_집.webp', audio: 'v_ui', nameAudio: 'v_ui', color: '#F6AE2D' },
  ];

  const makeWord = (word, hint) => ({
    word,
    hint,
    img: 'img/w_' + word + '.webp',
    audio: 'w_' + word,
    chars: [...word],
  });

  const WORDS_BEG = [
    makeWord('기차', '칙칙폭폭 달려요'),
    makeWord('나비', '팔랑팔랑 날아요'),
    makeWord('사과', '아삭아삭 빨간 과일'),
    makeWord('바나나', '노랗고 달콤해요'),
    makeWord('포도', '동글동글 보라색'),
    makeWord('우유', '튼튼해지는 하얀 우유'),
    makeWord('모자', '머리에 쏙 써요'),
    makeWord('구두', '또각또각 예쁜 신발'),
    makeWord('오리', '뒤뚱뒤뚱 꽥꽥'),
    makeWord('하마', '입을 크게 아~'),
    makeWord('사자', '멋진 갈기 어흥!'),
    makeWord('여우', '복슬복슬 꼬리'),
    makeWord('고래', '바다에서 푸~'),
    makeWord('개구리', '폴짝폴짝 개굴개굴'),
    makeWord('거북이', '엉금엉금 단단한 등껍질'),
    makeWord('코끼리', '긴 코로 뿌우~'),
    makeWord('무지개', '알록달록 일곱 빛깔'),
    makeWord('나무', '푸른 잎이 무성해요'),
    makeWord('바다', '찰싹찰싹 시원한 파도'),
    makeWord('버스', '빵빵 함께 타요'),
    makeWord('고구마', '호호 불어 먹어요'),
    makeWord('두부', '말랑말랑 고소해요'),
    makeWord('아기', '방긋방긋 웃어요'),
    makeWord('피아노', '딩동댕동 예쁜 소리'),
  ];

  const WORDS_MID = [
    makeWord('곰', '꿀을 좋아하는 아기 곰'),
    makeWord('별', '밤하늘에 반짝반짝'),
    makeWord('달', '노란 초승달이 방긋'),
    makeWord('집', '따뜻한 우리 집'),
    makeWord('꽃', '향긋하게 활짝 피어요'),
    makeWord('공', '통통 튀는 공놀이'),
    makeWord('물', '시원하고 맑은 물'),
    makeWord('눈', '하얀 눈사람을 만들어요'),
    makeWord('가방', '등에 메고 놀러 가요'),
    makeWord('기린', '목이 아주 길어요'),
    makeWord('구름', '하늘에 둥실둥실'),
    makeWord('딸기', '새콤달콤 빨간 딸기'),
    makeWord('까치', '까악까악 반가운 새'),
    makeWord('수박', '시원하고 아삭한 수박'),
  ];

  const WORDS_ADV = [
    makeWord('공룡', '아주 옛날 거대한 친구'),
    makeWord('비행기', '구름 위로 슝 날아요'),
    makeWord('소방차', '애앵~ 불을 꺼줘요'),
    makeWord('경찰차', '삐뽀삐뽀 지켜줘요'),
    makeWord('구급차', '아픈 사람을 도와요'),
    makeWord('무당벌레', '빨간 등에 까만 점'),
    makeWord('다람쥐', '볼에 도토리가 가득'),
    makeWord('돌고래', '바다 위로 멋지게 점프'),
    makeWord('닭', '꼬끼오 아침을 알려요'),
    makeWord('흙', '새싹이 자라는 부드러운 흙'),
  ];

  // Bonus illustrated words for 3-car batchim train
  const BATCHIM_BONUS = {
    '곰': { img: 'img/w_곰.webp', audio: 'w_곰', desc: '꿀을 좋아하는 곰!' },
    '별': { img: 'img/w_별.webp', audio: 'w_별', desc: '반짝반짝 별!' },
    '달': { img: 'img/w_달.webp', audio: 'w_달', desc: '환한 초승달!' },
    '집': { img: 'img/w_집.webp', audio: 'w_집', desc: '아늑한 우리 집!' },
    '꽃': { img: 'img/w_꽃.webp', audio: 'w_꽃', desc: '예쁘게 핀 꽃!' },
    '공': { img: 'img/w_공.webp', audio: 'w_공', desc: '통통 튀는 공!' },
    '물': { img: 'img/w_물.webp', audio: 'w_물', desc: '시원한 물방울!' },
    '눈': { img: 'img/w_눈.webp', audio: 'w_눈', desc: '하얀 눈사람!' },
  };

  // Pre-generated extra syllables available in audio/syl_<ch>.mp3
  const EXTRA_SYLS = new Set(['산','강','발','밤','밥','문','손','말','봄','꿈','짐','김','남','담','잠','반','감','빵','떡','숲','책','불','풀']);

  const SENTENCES = [
    { id: 's_01', full: '노란 나비가 꽃밭 위를 날아가요.', before: '노란 ', answer: '나비가', after: ' 꽃밭 위를 날아가요.', options: ['나비가', '기차가', '사과가'], parts: ['노란', '나비가', '꽃밭 위를', '날아가요.'], img: 'img/w_나비.webp' },
    { id: 's_02', full: '아기 곰이 달콤한 사과를 먹어요.', before: '아기 곰이 달콤한 ', answer: '사과를', after: ' 먹어요.', options: ['사과를', '모자를', '버스를'], parts: ['아기 곰이', '달콤한', '사과를', '먹어요.'], img: 'img/w_곰.webp' },
    { id: 's_03', full: '커다란 비행기가 파란 하늘을 날아요.', before: '커다란 ', answer: '비행기가', after: ' 파란 하늘을 날아요.', options: ['비행기가', '거북이가', '두부가'], parts: ['커다란', '비행기가', '파란 하늘을', '날아요.'], img: 'img/w_비행기.webp' },
    { id: 's_04', full: '빨간 소방차가 불을 끄러 달려가요.', before: '빨간 ', answer: '소방차가', after: ' 불을 끄러 달려가요.', options: ['소방차가', '고래가', '포도가'], parts: ['빨간', '소방차가', '불을 끄러', '달려가요.'], img: 'img/w_소방차.webp' },
    { id: 's_05', full: '귀여운 다람쥐가 도토리를 모아요.', before: '귀여운 ', answer: '다람쥐가', after: ' 도토리를 모아요.', options: ['다람쥐가', '피아노가', '구두가'], parts: ['귀여운', '다람쥐가', '도토리를', '모아요.'], img: 'img/w_다람쥐.webp' },
    { id: 's_06', full: '초록 공룡이 숲속에서 걸어가요.', before: '초록 ', answer: '공룡이', after: ' 숲속에서 걸어가요.', options: ['공룡이', '우유가', '달이'], parts: ['초록', '공룡이', '숲속에서', '걸어가요.'], img: 'img/w_공룡.webp' },
    { id: 's_07', full: '푸른 돌고래가 바다 위로 점프해요.', before: '푸른 ', answer: '돌고래가', after: ' 바다 위로 점프해요.', options: ['돌고래가', '까치가', '나무가'], parts: ['푸른', '돌고래가', '바다 위로', '점프해요.'], img: 'img/w_돌고래.webp' },
    { id: 's_08', full: '밤하늘에 반짝반짝 별이 빛나요.', before: '밤하늘에 반짝반짝 ', answer: '별이', after: ' 빛나요.', options: ['별이', '수박이', '하마가'], parts: ['밤하늘에', '반짝반짝', '별이', '빛나요.'], img: 'img/w_별.webp' },
    { id: 's_09', full: '비 온 뒤에 예쁜 무지개가 떴어요.', before: '비 온 뒤에 예쁜 ', answer: '무지개가', after: ' 떴어요.', options: ['무지개가', '경찰차가', '여우가'], parts: ['비 온 뒤에', '예쁜', '무지개가', '떴어요.'], img: 'img/w_무지개.webp' },
    { id: 's_10', full: '아기 코끼리가 물을 뿌리며 놀아요.', before: '아기 ', answer: '코끼리가', after: ' 물을 뿌리며 놀아요.', options: ['코끼리가', '구름이', '딸기가'], parts: ['아기', '코끼리가', '물을 뿌리며', '놀아요.'], img: 'img/w_코끼리.webp' },
  ];

  const PHRASES = [
    { text: '안녕', audio: 'p_안녕', img: 'img/mascot_hi.webp', sub: '반갑게 인사해요!' },
    { text: '고마워', audio: 'p_고마워', img: 'img/w_꽃.webp', sub: '감사한 마음을 전해요!' },
    { text: '사랑해', audio: 'p_사랑해', img: 'img/mascot_cheer.webp', sub: '따뜻한 사랑의 말!' },
    { text: '잘자요', audio: 'p_잘자요', img: 'img/w_달.webp', sub: '포근한 밤 인사!' },
    { text: '친구', audio: 'p_친구', img: 'img/w_곰.webp', sub: '함께 노는 소중한 친구!' },
    { text: '힘내', audio: 'p_힘내', img: 'img/w_무지개.webp', sub: '응원하는 멋진 말!' },
  ];

  // Stroke guides (normalized 0..1 coordinates)
  const STROKES = {
    'ㄱ': [[[0.22,0.28],[0.76,0.28],[0.76,0.78]]],
    'ㄴ': [[[0.25,0.22],[0.25,0.76],[0.78,0.76]]],
    'ㄷ': [[[0.25,0.25],[0.75,0.25]], [[0.25,0.25],[0.25,0.75],[0.76,0.75]]],
    'ㄹ': [[[0.24,0.22],[0.76,0.22],[0.76,0.48]], [[0.24,0.48],[0.76,0.48]], [[0.24,0.48],[0.24,0.76],[0.78,0.76]]],
    'ㅁ': [[[0.25,0.25],[0.25,0.75]], [[0.25,0.25],[0.75,0.25],[0.75,0.75]], [[0.25,0.75],[0.75,0.75]]],
    'ㅂ': [[[0.26,0.22],[0.26,0.76]], [[0.74,0.22],[0.74,0.76]], [[0.26,0.50],[0.74,0.50]], [[0.26,0.76],[0.74,0.76]]],
    'ㅅ': [[[0.52,0.22],[0.22,0.78]], [[0.47,0.44],[0.78,0.78]]],
    'ㅇ': [[[0.50,0.22],[0.26,0.34],[0.22,0.54],[0.34,0.75],[0.54,0.78],[0.75,0.66],[0.78,0.46],[0.66,0.26],[0.50,0.22]]],
    'ㅈ': [[[0.22,0.26],[0.78,0.26]], [[0.52,0.26],[0.22,0.78]], [[0.48,0.48],[0.78,0.78]]],
    'ㅊ': [[[0.50,0.16],[0.50,0.25]], [[0.22,0.32],[0.78,0.32]], [[0.52,0.32],[0.22,0.80]], [[0.48,0.52],[0.78,0.80]]],
    'ㅋ': [[[0.24,0.24],[0.76,0.24],[0.76,0.78]], [[0.24,0.50],[0.76,0.50]]],
    'ㅌ': [[[0.25,0.24],[0.76,0.24]], [[0.25,0.50],[0.72,0.50]], [[0.25,0.24],[0.25,0.76],[0.76,0.76]]],
    'ㅍ': [[[0.22,0.26],[0.78,0.26]], [[0.36,0.26],[0.36,0.76]], [[0.64,0.26],[0.64,0.76]], [[0.22,0.76],[0.78,0.76]]],
    'ㅎ': [[[0.50,0.16],[0.50,0.25]], [[0.22,0.32],[0.78,0.32]], [[0.50,0.44],[0.30,0.56],[0.34,0.76],[0.54,0.80],[0.70,0.68],[0.66,0.48],[0.50,0.44]]],
    'ㅏ': [[[0.44,0.18],[0.44,0.82]], [[0.44,0.50],[0.74,0.50]]],
    'ㅑ': [[[0.42,0.18],[0.42,0.82]], [[0.42,0.38],[0.74,0.38]], [[0.42,0.60],[0.74,0.60]]],
    'ㅓ': [[[0.26,0.50],[0.56,0.50]], [[0.56,0.18],[0.56,0.82]]],
    'ㅕ': [[[0.26,0.38],[0.58,0.38]], [[0.26,0.60],[0.58,0.60]], [[0.58,0.18],[0.58,0.82]]],
    'ㅗ': [[[0.50,0.26],[0.50,0.58]], [[0.18,0.58],[0.82,0.58]]],
    'ㅛ': [[[0.38,0.26],[0.38,0.58]], [[0.62,0.26],[0.62,0.58]], [[0.18,0.58],[0.82,0.58]]],
    'ㅜ': [[[0.18,0.42],[0.82,0.42]], [[0.50,0.42],[0.50,0.76]]],
    'ㅠ': [[[0.18,0.42],[0.82,0.42]], [[0.38,0.42],[0.38,0.76]], [[0.62,0.42],[0.62,0.76]]],
    'ㅡ': [[[0.18,0.50],[0.82,0.50]]],
    'ㅣ': [[[0.50,0.18],[0.50,0.82]]],
    '가': [[[0.18,0.28],[0.48,0.28],[0.44,0.74]], [[0.66,0.20],[0.66,0.80]], [[0.66,0.50],[0.86,0.50]]],
    '나': [[[0.22,0.24],[0.22,0.72],[0.50,0.70]], [[0.68,0.20],[0.68,0.80]], [[0.68,0.50],[0.86,0.50]]],
    '다': [[[0.20,0.28],[0.48,0.28]], [[0.20,0.28],[0.20,0.72],[0.50,0.70]], [[0.68,0.20],[0.68,0.80]], [[0.68,0.50],[0.86,0.50]]],
    '마': [[[0.20,0.28],[0.20,0.70]], [[0.20,0.28],[0.48,0.28],[0.48,0.70]], [[0.20,0.70],[0.48,0.70]], [[0.68,0.20],[0.68,0.80]], [[0.68,0.50],[0.86,0.50]]],
    '사': [[[0.36,0.24],[0.16,0.72]], [[0.34,0.46],[0.52,0.72]], [[0.68,0.20],[0.68,0.80]], [[0.68,0.50],[0.86,0.50]]],
    '곰': [[[0.26,0.18],[0.74,0.18],[0.70,0.40]], [[0.50,0.34],[0.50,0.50]], [[0.20,0.50],[0.80,0.50]], [[0.28,0.60],[0.28,0.84]], [[0.28,0.60],[0.72,0.60],[0.72,0.84]], [[0.28,0.84],[0.72,0.84]]],
    '별': [[[0.20,0.16],[0.20,0.48]], [[0.46,0.16],[0.46,0.48]], [[0.20,0.32],[0.46,0.32]], [[0.20,0.48],[0.46,0.48]], [[0.54,0.28],[0.72,0.28]], [[0.54,0.40],[0.72,0.40]], [[0.74,0.16],[0.74,0.52]], [[0.26,0.60],[0.74,0.60],[0.74,0.72]], [[0.26,0.72],[0.74,0.72]], [[0.26,0.72],[0.26,0.86],[0.76,0.86]]],
    '달': [[[0.20,0.20],[0.48,0.20]], [[0.20,0.20],[0.20,0.48],[0.48,0.48]], [[0.66,0.16],[0.66,0.52]], [[0.66,0.34],[0.82,0.34]], [[0.26,0.60],[0.74,0.60],[0.74,0.72]], [[0.26,0.72],[0.74,0.72]], [[0.26,0.72],[0.26,0.86],[0.76,0.86]]],
    '집': [[[0.20,0.20],[0.54,0.20]], [[0.38,0.20],[0.20,0.50]], [[0.36,0.34],[0.54,0.50]], [[0.72,0.16],[0.72,0.52]], [[0.28,0.60],[0.28,0.86]], [[0.72,0.60],[0.72,0.86]], [[0.28,0.73],[0.72,0.73]], [[0.28,0.86],[0.72,0.86]]],
    '공': [[[0.26,0.18],[0.74,0.18],[0.70,0.40]], [[0.50,0.34],[0.50,0.50]], [[0.20,0.50],[0.80,0.50]], [[0.50,0.60],[0.30,0.68],[0.34,0.84],[0.54,0.86],[0.70,0.76],[0.66,0.62],[0.50,0.60]]],
    '물': [[[0.28,0.16],[0.28,0.40]], [[0.28,0.16],[0.72,0.16],[0.72,0.40]], [[0.28,0.40],[0.72,0.40]], [[0.20,0.48],[0.80,0.48]], [[0.50,0.48],[0.50,0.58]], [[0.26,0.64],[0.74,0.64],[0.74,0.75]], [[0.26,0.75],[0.74,0.75]], [[0.26,0.75],[0.26,0.88],[0.76,0.88]]],
    '눈': [[[0.28,0.16],[0.28,0.40],[0.72,0.40]], [[0.20,0.48],[0.80,0.48]], [[0.50,0.48],[0.50,0.58]], [[0.28,0.64],[0.28,0.86],[0.74,0.86]]],
    '꽃': [[[0.22,0.18],[0.48,0.18],[0.46,0.38]], [[0.54,0.18],[0.80,0.18],[0.78,0.38]], [[0.50,0.38],[0.50,0.50]], [[0.20,0.50],[0.80,0.50]], [[0.50,0.56],[0.50,0.62]], [[0.26,0.66],[0.74,0.66]], [[0.50,0.66],[0.28,0.86]], [[0.50,0.74],[0.74,0.86]]],
    '산': [[[0.36,0.18],[0.18,0.52]], [[0.34,0.34],[0.52,0.52]], [[0.68,0.16],[0.68,0.54]], [[0.68,0.34],[0.82,0.34]], [[0.28,0.62],[0.28,0.86],[0.74,0.86]]],
    '강': [[[0.20,0.22],[0.50,0.22],[0.46,0.50]], [[0.68,0.16],[0.68,0.54]], [[0.68,0.34],[0.82,0.34]], [[0.50,0.60],[0.30,0.68],[0.34,0.84],[0.54,0.86],[0.70,0.76],[0.66,0.62],[0.50,0.60]]],
  };

  const TRACE_BEG = [
    ...BASIC_CONSONANTS.map(x => ({ ch: x.ch, label: x.name, audio: x.nameAudio })),
    ...BASIC_VOWELS.map(x => ({ ch: x.ch, label: x.name, audio: x.audio })),
    ...['가','나','다','마','사'].map(ch => ({ ch, label: ch, audio: 'syl_' + ch })),
  ];

  const TRACE_MID = ['곰','별','달','집','꽃','공','물','눈','산','강'].map(ch => ({
    ch,
    label: ch,
    audio: ['산','강'].includes(ch) ? 'syl_' + ch : 'w_' + ch,
  }));

  const STICKERS = [
    { id: 'bear', name: '보리 곰 선생님', img: 'img/mascot_hi.webp', audio: 'fx_welcome', needStars: 0 },
    { id: 'train', name: '칙칙폭폭 기차', img: 'img/w_기차.webp', audio: 'w_기차', needStars: 2 },
    { id: 'butterfly', name: '팔랑팔랑 나비', img: 'img/w_나비.webp', audio: 'w_나비', needStars: 4 },
    { id: 'apple', name: '아삭 빨간 사과', img: 'img/w_사과.webp', audio: 'w_사과', needStars: 6 },
    { id: 'lion', name: '씩씩한 아기 사자', img: 'img/w_사자.webp', audio: 'w_사자', needStars: 8 },
    { id: 'elephant', name: '코가 긴 코끼리', img: 'img/w_코끼리.webp', audio: 'w_코끼리', needStars: 10 },
    { id: 'rainbow', name: '일곱 빛깔 무지개', img: 'img/w_무지개.webp', audio: 'w_무지개', needStars: 12 },
    { id: 'star', name: '반짝 황금 별', img: 'img/w_별.webp', audio: 'w_별', needStars: 14 },
    { id: 'moon', name: '미소 초승달', img: 'img/w_달.webp', audio: 'w_달', needStars: 16 },
    { id: 'flower', name: '향긋한 꽃송이', img: 'img/w_꽃.webp', audio: 'w_꽃', needStars: 18 },
    { id: 'strawberry', name: '새콤달콤 딸기', img: 'img/w_딸기.webp', audio: 'w_딸기', needStars: 20 },
    { id: 'dino', name: '초록 아기 공룡', img: 'img/w_공룡.webp', audio: 'w_공룡', needStars: 22 },
    { id: 'plane', name: '하늘 비행기', img: 'img/w_비행기.webp', audio: 'w_비행기', needStars: 24 },
    { id: 'firetruck', name: '빨간 소방차', img: 'img/w_소방차.webp', audio: 'w_소방차', needStars: 26 },
    { id: 'ladybug', name: '점박이 무당벌레', img: 'img/w_무당벌레.webp', audio: 'w_무당벌레', needStars: 28 },
    { id: 'dolphin', name: '점프 돌고래', img: 'img/w_돌고래.webp', audio: 'w_돌고래', needStars: 30 },
  ];

  const LEVELS = {
    beg: {
      id: 'beg',
      badge: '🌱 초급반',
      title: '받침 없는 쉬운 글자',
      desc: '자음·모음 풍선을 터뜨리고, 글자 기차를 합쳐서 첫 낱말을 배워요!',
      greeting: '안녕! 초급반에서 자음·모음 풍선과 글자 기차로 신나게 놀아볼까?',
      activities: [
        { id: 'jamo-beg', icon: '🎈', title: '자음·모음 & 풍선 놀이', sub: '14자음·10모음 탐험 + 소리 풍선 터뜨리기', tag: '탐험 + 미니게임', color: 'card-coral', thumb: 'img/w_사과.webp' },
        { id: 'train-beg', icon: '🚂', title: '글자 기차 합치기', sub: '자음 칸 + 모음 칸이 찰칵! 140글자 자유 조합 & 퀴즈', tag: '기차 놀이', color: 'card-mint', thumb: 'img/w_기차.webp' },
        { id: 'words-beg', icon: '🃏', title: '그림 낱말 & 짝꿍 메모리', sub: '뒤집기 카드 · 듣고 찾기 · 블록 조립 · 짝꿍 메모리', tag: '4가지 놀이', color: 'card-sunny', thumb: 'img/w_나비.webp' },
        { id: 'trace-beg', icon: '🖍️', title: '크레파스 따라 쓰기', sub: '무지개 반짝이 펜으로 획순 따라 예쁘게 써 봐요', tag: '29글자 쓰기', color: 'card-berry', thumb: 'img/w_무지개.webp' },
      ],
    },
    mid: {
      id: 'mid',
      badge: '🌻 중급반',
      title: '쌍자음 · 복합모음 · 받침',
      desc: '버블을 톡 터뜨리고, 3칸 받침 기차로 멋진 받침 낱말을 만들어요!',
      greeting: '멋지다! 중급반에서는 3칸 받침 기차와 반짝이는 소리 버블 놀이가 기다려!',
      activities: [
        { id: 'jamo-mid', icon: '🫧', title: '쌍자음·복합모음 & 버블', sub: '쌍자음 5 · 복합모음 11 탐험 + 소리 버블 터뜨리기', tag: '탐험 + 버블게임', color: 'card-sunny', thumb: 'img/w_딸기.webp' },
        { id: 'train-mid', icon: '🚂', title: '3칸 받침 기차 합치기', sub: '초성+중성+받침! 진짜 낱말이면 그림이 팡! 튀어나와요', tag: '보너스 그림', color: 'card-coral', thumb: 'img/w_곰.webp' },
        { id: 'words-mid', icon: '🃏', title: '받침 낱말 & 짝꿍 메모리', sub: '곰·별·달·꽃·딸기 등 14종 낱말 4가지 놀이', tag: '4가지 놀이', color: 'card-mint', thumb: 'img/w_별.webp' },
        { id: 'trace-mid', icon: '🖍️', title: '받침 글자 따라 쓰기', sub: '곰·별·달·집·꽃 등 받침 글자 10종 크레파스 쓰기', tag: '10글자 쓰기', color: 'card-berry', thumb: 'img/w_꽃.webp' },
      ],
    },
    adv: {
      id: 'adv',
      badge: '🚀 고급반',
      title: '긴 낱말 · 겹받침 · 동화 문장',
      desc: '공룡·소방차·겹받침을 익히고, 그림책 문장과 인사말 엽서를 완성해요!',
      greeting: '우와, 한글 박사님! 고급반에서 동화 문장 기차와 인사말 엽서를 만들어 볼까?',
      activities: [
        { id: 'words-adv', icon: '🦖', title: '긴 낱말·겹받침 & 메모리', sub: '공룡·비행기·무당벌레·닭·흙 10종 4가지 놀이', tag: '4가지 놀이', color: 'card-sky', thumb: 'img/w_공룡.webp' },
        { id: 'sentence-blank', icon: '📖', title: '동화 문장 빈칸 채우기', sub: '그림책 문장을 듣고 알맞은 낱말 스티커를 쏙!', tag: '10개 문장', color: 'card-coral', thumb: 'img/w_비행기.webp' },
        { id: 'sentence-order', icon: '🚂', title: '문장 기차 순서 맞추기', sub: '어절 기차 칸을 순서대로 이어 동화 문장을 완성해요', tag: '문장 조립', color: 'card-mint', thumb: 'img/w_소방차.webp' },
        { id: 'trace-adv', icon: '💌', title: '인사말 엽서 따라 쓰기', sub: '안녕·고마워·사랑해·잘자요를 예쁜 엽서에 써 봐요', tag: '6종 엽서', color: 'card-berry', thumb: 'img/w_달.webp' },
      ],
    },
  };

  return {
    combine,
    BASIC_CONSONANTS,
    BASIC_VOWELS,
    DOUBLE_CONSONANTS,
    COMPOUND_VOWELS,
    WORDS_BEG,
    WORDS_MID,
    WORDS_ADV,
    BATCHIM_BONUS,
    EXTRA_SYLS,
    SENTENCES,
    PHRASES,
    STROKES,
    TRACE_BEG,
    TRACE_MID,
    STICKERS,
    LEVELS,
  };
})();
