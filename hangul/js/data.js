/* 한글 놀이터 데이터: 초급반 / 중급반 / 고급반 */
(function (global) {
  const CHO_ALL = ["ㄱ","ㄲ","ㄴ","ㄷ","ㄸ","ㄹ","ㅁ","ㅂ","ㅃ","ㅅ","ㅆ","ㅇ","ㅈ","ㅉ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"];
  const JUNG_ALL = ["ㅏ","ㅐ","ㅑ","ㅒ","ㅓ","ㅔ","ㅕ","ㅖ","ㅗ","ㅘ","ㅙ","ㅚ","ㅛ","ㅜ","ㅝ","ㅞ","ㅟ","ㅠ","ㅡ","ㅢ","ㅣ"];
  const JONG_ALL = ["","ㄱ","ㄲ","ㄳ","ㄴ","ㄵ","ㄶ","ㄷ","ㄹ","ㄺ","ㄻ","ㄼ","ㄽ","ㄾ","ㄿ","ㅀ","ㅁ","ㅂ","ㅄ","ㅅ","ㅆ","ㅇ","ㅈ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"];

  function composeHangul(cho, jung, jong = "") {
    const ci = CHO_ALL.indexOf(cho);
    const vi = JUNG_ALL.indexOf(jung);
    const ji = JONG_ALL.indexOf(jong);
    if (ci < 0 || vi < 0 || ji < 0) return cho + jung + jong;
    return String.fromCharCode(0xAC00 + (ci * 21 + vi) * 28 + ji);
  }

  const LEVELS = {
    beginner: {
      id: "beginner",
      name: "초급반",
      badge: "🌱",
      subtitle: "받침 없는 쉬운 글자",
      color: "#38B28E",
      bg: "#E9FBF4",
      cards: [
        { mode: "jamo",   icon: "🔤", title: "자음 · 모음",  desc: "ㄱ~ㅎ, ㅏ~ㅣ 소리를 들어요", color: "#FF9F6E" },
        { mode: "combine",icon: "🧩", title: "글자 합치기",  desc: "ㄱ + ㅏ = 가! 글자를 만들어요", color: "#5CC8FF" },
        { mode: "words",  icon: "🦋", title: "낱말 놀이",    desc: "쉬운 그림 낱말 30개를 배워요", color: "#FFD166" },
        { mode: "trace",  icon: "✏️", title: "따라 쓰기",    desc: "손가락으로 예쁘게 써 봐요", color: "#A78BFA" }
      ]
    },
    intermediate: {
      id: "intermediate",
      name: "중급반",
      badge: "🌻",
      subtitle: "쌍자음 · 복합모음 · 받침",
      color: "#F59E0B",
      bg: "#FFF7E0",
      cards: [
        { mode: "jamo",   icon: "✨", title: "쌍자음 · 복합모음", desc: "ㄲ~ㅉ, ㅐ~ㅢ를 익혀요", color: "#FB923C" },
        { mode: "combine",icon: "🧱", title: "받침 합치기",       desc: "ㄱ+ㅗ+ㅁ = 곰! 받침을 붙여요", color: "#38BDF8" },
        { mode: "words",  icon: "🐻", title: "받침 낱말 놀이",    desc: "받침·쌍자음 낱말 22개 놀이", color: "#FBBF24" },
        { mode: "trace",  icon: "🖍️", title: "받침 따라 쓰기",    desc: "곰·별·달·집을 따라 써요", color: "#C084FC" }
      ]
    },
    advanced: {
      id: "advanced",
      name: "고급반",
      badge: "🚀",
      subtitle: "긴 낱말 · 짧은 문장",
      color: "#7C6CF6",
      bg: "#F1EEFF",
      cards: [
        { mode: "jamo",   icon: "🦕", title: "긴 낱말 · 겹받침", desc: "공룡·비행기·닭·흙을 배워요", color: "#60A5FA" },
        { mode: "combine",icon: "📖", title: "빈칸 문장 읽기",   desc: "문장을 듣고 알맞은 낱말 찾기", color: "#34D399" },
        { mode: "words",  icon: "🚂", title: "문장 순서 맞추기", desc: "조각을 순서대로 맞춰 문장 완성!", color: "#F472B6" },
        { mode: "trace",  icon: "💌", title: "인사말 따라 쓰기", desc: "안녕·고마워·사랑해 써 보기", color: "#A78BFA" }
      ]
    }
  };

  /* 초급 자모 */
  const BASIC_CONSONANTS = [
    { ch: "ㄱ", name: "기역", sound: "그", example: "기린", audio: "j_g" },
    { ch: "ㄴ", name: "니은", sound: "느", example: "나비", audio: "j_n" },
    { ch: "ㄷ", name: "디귿", sound: "드", example: "두부", audio: "j_d" },
    { ch: "ㄹ", name: "리을", sound: "르", example: "다람쥐", audio: "j_r" },
    { ch: "ㅁ", name: "미음", sound: "므", example: "모자", audio: "j_m" },
    { ch: "ㅂ", name: "비읍", sound: "브", example: "바나나", audio: "j_b" },
    { ch: "ㅅ", name: "시옷", sound: "스", example: "사과", audio: "j_s" },
    { ch: "ㅇ", name: "이응", sound: "으", example: "오리", audio: "j_ng" },
    { ch: "ㅈ", name: "지읒", sound: "즈", example: "사자", audio: "j_j" },
    { ch: "ㅊ", name: "치읓", sound: "츠", example: "치마", audio: "j_ch" },
    { ch: "ㅋ", name: "키읔", sound: "크", example: "코끼리", audio: "j_k" },
    { ch: "ㅌ", name: "티읕", sound: "트", example: "토끼", audio: "j_t" },
    { ch: "ㅍ", name: "피읖", sound: "프", example: "포도", audio: "j_p" },
    { ch: "ㅎ", name: "히읗", sound: "흐", example: "하마", audio: "j_h" }
  ];

  const BASIC_VOWELS = [
    { ch: "ㅏ", name: "아", sound: "아", example: "사과", audio: "v_a" },
    { ch: "ㅑ", name: "야", sound: "야", example: "피아노", audio: "v_ya" },
    { ch: "ㅓ", name: "어", sound: "어", example: "버스", audio: "v_eo" },
    { ch: "ㅕ", name: "여", sound: "여", example: "시계", audio: "v_yeo" },
    { ch: "ㅗ", name: "오", sound: "오", example: "오리", audio: "v_o" },
    { ch: "ㅛ", name: "요", sound: "요", example: "포도", audio: "v_yo" },
    { ch: "ㅜ", name: "우", sound: "우", example: "우산", audio: "v_u" },
    { ch: "ㅠ", name: "유", sound: "유", example: "우유", audio: "v_yu" },
    { ch: "ㅡ", name: "으", sound: "으", example: "치즈", audio: "v_eu" },
    { ch: "ㅣ", name: "이", sound: "이", example: "나비", audio: "v_i" }
  ];

  /* 중급 쌍자음 · 복합모음 */
  const DOUBLE_CONSONANTS = [
    { ch: "ㄲ", name: "쌍기역", sound: "끄", example: "꽃", audio: "j_kk" },
    { ch: "ㄸ", name: "쌍디귿", sound: "뜨", example: "딸기", audio: "j_tt" },
    { ch: "ㅃ", name: "쌍비읍", sound: "쁘", example: "빵", audio: "j_pp" },
    { ch: "ㅆ", name: "쌍시옷", sound: "쓰", example: "떡", audio: "j_ss" },
    { ch: "ㅉ", name: "쌍지읒", sound: "쯔", example: "피자", audio: "j_jj" }
  ];

  const COMPOUND_VOWELS = [
    { ch: "ㅐ", name: "애", sound: "애", example: "개구리", audio: "v_ae" },
    { ch: "ㅒ", name: "얘", sound: "얘", example: "고래", audio: "v_yae" },
    { ch: "ㅔ", name: "에", sound: "에", example: "무지개", audio: "v_e" },
    { ch: "ㅖ", name: "예", sound: "예", example: "시계", audio: "v_ye" },
    { ch: "ㅘ", name: "와", sound: "와", example: "사과", audio: "v_wa" },
    { ch: "ㅙ", name: "왜", sound: "왜", example: "고래", audio: "v_wae" },
    { ch: "ㅚ", name: "외", sound: "외", example: "시계", audio: "v_oe" },
    { ch: "ㅝ", name: "워", sound: "워", example: "거북이", audio: "v_wo" },
    { ch: "ㅞ", name: "웨", sound: "웨", example: "우산", audio: "v_we" },
    { ch: "ㅟ", name: "위", sound: "위", example: "다람쥐", audio: "v_wi" },
    { ch: "ㅢ", name: "의", sound: "의", example: "안경", audio: "v_ui" }
  ];

  /* 글자 합치기 퀴즈 목록 */
  const BEGINNER_COMBINE_QUIZ = [
    { cho:"ㄱ", jung:"ㅏ", ch:"가", audio:"syl_가" }, { cho:"ㄴ", jung:"ㅏ", ch:"나", audio:"syl_나" },
    { cho:"ㄷ", jung:"ㅏ", ch:"다", audio:"syl_다" }, { cho:"ㄹ", jung:"ㅏ", ch:"라", audio:"syl_라" },
    { cho:"ㅁ", jung:"ㅏ", ch:"마", audio:"syl_마" }, { cho:"ㅂ", jung:"ㅏ", ch:"바", audio:"syl_바" },
    { cho:"ㅅ", jung:"ㅏ", ch:"사", audio:"syl_사" }, { cho:"ㅇ", jung:"ㅏ", ch:"아", audio:"v_a" },
    { cho:"ㅈ", jung:"ㅏ", ch:"자", audio:"syl_자" }, { cho:"ㅊ", jung:"ㅏ", ch:"차", audio:"syl_차" },
    { cho:"ㅋ", jung:"ㅏ", ch:"카", audio:"syl_카" }, { cho:"ㅌ", jung:"ㅏ", ch:"타", audio:"syl_타" },
    { cho:"ㅍ", jung:"ㅏ", ch:"파", audio:"syl_파" }, { cho:"ㅎ", jung:"ㅏ", ch:"하", audio:"syl_하" },
    { cho:"ㄱ", jung:"ㅗ", ch:"고", audio:"syl_고" }, { cho:"ㄴ", jung:"ㅗ", ch:"노", audio:"syl_노" },
    { cho:"ㄷ", jung:"ㅗ", ch:"도", audio:"syl_도" }, { cho:"ㅁ", jung:"ㅗ", ch:"모", audio:"syl_모" },
    { cho:"ㅂ", jung:"ㅗ", ch:"보", audio:"syl_보" }, { cho:"ㅅ", jung:"ㅗ", ch:"소", audio:"syl_소" },
    { cho:"ㅇ", jung:"ㅗ", ch:"오", audio:"v_o" },   { cho:"ㄱ", jung:"ㅜ", ch:"구", audio:"syl_구" },
    { cho:"ㄴ", jung:"ㅜ", ch:"누", audio:"syl_누" }, { cho:"ㅁ", jung:"ㅜ", ch:"무", audio:"syl_무" },
    { cho:"ㅂ", jung:"ㅜ", ch:"부", audio:"syl_부" }, { cho:"ㅅ", jung:"ㅜ", ch:"수", audio:"syl_수" },
    { cho:"ㄱ", jung:"ㅣ", ch:"기", audio:"syl_기" }, { cho:"ㄴ", jung:"ㅣ", ch:"니", audio:"syl_니" },
    { cho:"ㅁ", jung:"ㅣ", ch:"미", audio:"syl_미" }, { cho:"ㅂ", jung:"ㅣ", ch:"비", audio:"syl_비" }
  ];

  const INTERMEDIATE_BATCHIM_QUIZ = [
    { cho:"ㄱ", jung:"ㅗ", jong:"ㅁ", ch:"곰", audio:"w_곰" },
    { cho:"ㅂ", jung:"ㅕ", jong:"ㄹ", ch:"별", audio:"w_별" },
    { cho:"ㄷ", jung:"ㅏ", jong:"ㄹ", ch:"달", audio:"w_달" },
    { cho:"ㅈ", jung:"ㅣ", jong:"ㅂ", ch:"집", audio:"w_집" },
    { cho:"ㄱ", jung:"ㅗ", jong:"ㅇ", ch:"공", audio:"w_공" },
    { cho:"ㅅ", jung:"ㅗ", jong:"ㄴ", ch:"손", audio:"w_손" },
    { cho:"ㄴ", jung:"ㅜ", jong:"ㄴ", ch:"눈", audio:"w_눈" },
    { cho:"ㅂ", jung:"ㅏ", jong:"ㄹ", ch:"발", audio:"w_발" },
    { cho:"ㅅ", jung:"ㅏ", jong:"ㄴ", ch:"산", audio:"w_산" },
    { cho:"ㄱ", jung:"ㅏ", jong:"ㅇ", ch:"강", audio:"w_강" },
    { cho:"ㅁ", jung:"ㅜ", jong:"ㄹ", ch:"물", audio:"w_물" },
    { cho:"ㅂ", jung:"ㅜ", jong:"ㄹ", ch:"불", audio:"w_불" },
    { cho:"ㅊ", jung:"ㅐ", jong:"ㄱ", ch:"책", audio:"w_책" },
    { cho:"ㅃ", jung:"ㅏ", jong:"ㅇ", ch:"빵", audio:"w_빵" },
    { cho:"ㄲ", jung:"ㅗ", jong:"ㅊ", ch:"꽃", audio:"w_꽃" }
  ];

  /* 낱말 목록 */
  const BEGINNER_WORDS = [
    "나비","사과","바나나","포도","오리","사자","하마","고래","개구리","기린",
    "버스","기차","모자","구두","치마","우산","해바라기","무지개","토끼","거북이",
    "다람쥐","두부","고구마","피자","치즈","시계","비누","카메라","피아노","코끼리"
  ].map(w => ({ word: w, audio: "w_" + w, chars: [...w], tip: "받침 없는 쉬운 낱말" }));

  const INTERMEDIATE_WORDS = [
    { word:"곰", tip:"받침 ㅁ" }, { word:"별", tip:"받침 ㄹ" }, { word:"달", tip:"받침 ㄹ" },
    { word:"집", tip:"받침 ㅂ" }, { word:"꽃", tip:"쌍자음 ㄲ · 받침 ㅊ" }, { word:"공", tip:"받침 ㅇ" },
    { word:"수박", tip:"받침 ㄱ" }, { word:"딸기", tip:"쌍자음 ㄸ · 받침 ㄹ" }, { word:"연필", tip:"받침 ㄴ · ㄹ" },
    { word:"책상", tip:"받침 ㄱ · ㅇ" }, { word:"강아지", tip:"받침 ㅇ" }, { word:"물고기", tip:"받침 ㄹ" },
    { word:"자동차", tip:"받침 ㅇ" }, { word:"구름", tip:"받침 ㅁ" }, { word:"바람", tip:"받침 ㅁ" },
    { word:"가방", tip:"받침 ㅇ" }, { word:"신발", tip:"받침 ㄴ · ㄹ" }, { word:"칫솔", tip:"받침 ㅅ · ㄹ" },
    { word:"안경", tip:"받침 ㄴ · ㅇ" }, { word:"우유", tip:"복합·이중모음 ㅠ" }, { word:"떡", tip:"쌍자음 ㄸ · 받침 ㄱ" },
    { word:"빵", tip:"쌍자음 ㅃ · 받침 ㅇ" }
  ].map(x => ({ ...x, audio: "w_" + x.word, chars: [...x.word] }));

  const ADVANCED_WORDS = [
    { word:"공룡", tip:"받침 ㅇ · ㅇ" },
    { word:"비행기", tip:"복합모음 ㅐ · 받침 ㅇ" },
    { word:"무당벌레", tip:"4글자 낱말" },
    { word:"소방차", tip:"받침 ㅇ" },
    { word:"구급차", tip:"받침 ㅂ" },
    { word:"경찰차", tip:"받침 ㅇ · ㄹ" },
    { word:"헬리콥터", tip:"4글자 낱말" },
    { word:"펭귄", tip:"복합모음 ㅟ · 받침 ㄴ" },
    { word:"돌고래", tip:"받침 ㄹ · 모음 ㅐ" },
    { word:"아이스크림", tip:"5글자 긴 낱말" },
    { word:"샌드위치", tip:"4글자 낱말" },
    { word:"닭", tip:"겹받침 ㄺ 맛보기!" },
    { word:"흙", tip:"겹받침 ㄺ 맛보기!" },
    { word:"별빛", tip:"받침 ㄹ · ㅊ" }
  ].map(x => ({ ...x, audio: "w_" + x.word, chars: [...x.word] }));

  /* 고급반 문장 12개 */
  const ADVANCED_SENTENCES = [
    { id:"s_01", full:"노란 나비가 날아가요.", before:"노란 ", blank:"나비", after:"가 날아가요.", choices:["나비","사과","버스"], chunks:["노란","나비가","날아가요."] },
    { id:"s_02", full:"아기 곰이 꿀을 먹어요.", before:"아기 ", blank:"곰", after:"이 꿀을 먹어요.", choices:["곰","오리","별"], chunks:["아기","곰이","꿀을","먹어요."] },
    { id:"s_03", full:"빨간 사과가 맛있어요.", before:"빨간 ", blank:"사과", after:"가 맛있어요.", choices:["사과","구름","모자"], chunks:["빨간","사과가","맛있어요."] },
    { id:"s_04", full:"밤하늘에 별이 반짝여요.", before:"밤하늘에 ", blank:"별", after:"이 반짝여요.", choices:["별","집","공"], chunks:["밤하늘에","별이","반짝여요."] },
    { id:"s_05", full:"시원한 수박을 나눠 먹어요.", before:"시원한 ", blank:"수박", after:"을 나눠 먹어요.", choices:["수박","연필","신발"], chunks:["시원한","수박을","나눠","먹어요."] },
    { id:"s_06", full:"귀여운 강아지가 꼬리를 흔들어요.", before:"귀여운 ", blank:"강아지", after:"가 꼬리를 흔들어요.", choices:["강아지","자동차","안경"], chunks:["귀여운","강아지가","꼬리를","흔들어요."] },
    { id:"s_07", full:"커다란 공룡이 쿵쿵 걸어가요.", before:"커다란 ", blank:"공룡", after:"이 쿵쿵 걸어가요.", choices:["공룡","나비","딸기"], chunks:["커다란","공룡이","쿵쿵","걸어가요."] },
    { id:"s_08", full:"하늘 높이 비행기가 날아가요.", before:"하늘 높이 ", blank:"비행기", after:"가 날아가요.", choices:["비행기","소방차","물고기"], chunks:["하늘","높이","비행기가","날아가요."] },
    { id:"s_09", full:"빨간 소방차가 삐뽀삐뽀 달려요.", before:"빨간 ", blank:"소방차", after:"가 삐뽀삐뽀 달려요.", choices:["소방차","펭귄","토끼"], chunks:["빨간","소방차가","삐뽀삐뽀","달려요."] },
    { id:"s_10", full:"예쁜 무지개가 하늘에 떴어요.", before:"예쁜 ", blank:"무지개", after:"가 하늘에 떴어요.", choices:["무지개","피자","가방"], chunks:["예쁜","무지개가","하늘에","떴어요."] },
    { id:"s_11", full:"작은 오리가 꽥꽥 헤엄쳐요.", before:"작은 ", blank:"오리", after:"가 꽥꽥 헤엄쳐요.", choices:["오리","기차","책상"], chunks:["작은","오리가","꽥꽥","헤엄쳐요."] },
    { id:"s_12", full:"달콤한 딸기를 하나 먹어요.", before:"달콤한 ", blank:"딸기", after:"를 하나 먹어요.", choices:["딸기","우산","시계"], chunks:["달콤한","딸기를","하나","먹어요."] }
  ];

  /* 따라 쓰기 획순 데이터 (좌표 0..100 정규화) */
  const STROKE_MAP = {
    "ㄱ": [[[22,26],[78,26],[78,78]]],
    "ㄴ": [[[26,22],[26,76],[78,76]]],
    "ㄷ": [[[24,24],[76,24]], [[24,24],[24,76],[78,76]]],
    "ㄹ": [[[24,22],[76,22],[76,48]], [[24,48],[76,48]], [[24,48],[24,78],[78,78]]],
    "ㅁ": [[[24,24],[24,76]], [[24,24],[76,24],[76,76]], [[24,76],[76,76]]],
    "ㅂ": [[[26,22],[26,78]], [[74,22],[74,78]], [[26,50],[74,50]], [[26,76],[74,76]]],
    "ㅅ": [[[52,20],[22,78]], [[48,46],[78,78]]],
    "ㅇ": [[[50,22],[72,28],[78,50],[72,72],[50,78],[28,72],[22,50],[28,28],[50,22]]],
    "ㅈ": [[[24,26],[76,26]], [[54,26],[22,78]], [[50,48],[78,78]]],
    "ㅊ": [[[44,14],[56,22]], [[24,30],[76,30]], [[54,30],[22,80]], [[50,52],[78,80]]],
    "ㅋ": [[[24,24],[76,24],[76,78]], [[26,50],[74,50]]],
    "ㅌ": [[[24,22],[76,22]], [[24,22],[24,78],[78,78]], [[26,50],[72,50]]],
    "ㅍ": [[[24,24],[76,24]], [[38,24],[38,76]], [[62,24],[62,76]], [[22,76],[78,76]]],
    "ㅎ": [[[44,14],[56,22]], [[22,30],[78,30]], [[50,42],[68,48],[72,62],[66,76],[50,82],[34,76],[28,62],[34,48],[50,42]]],
    "ㅏ": [[[44,16],[44,84]], [[44,50],[76,50]]],
    "ㅑ": [[[42,16],[42,84]], [[42,40],[74,40]], [[42,60],[74,60]]],
    "ㅓ": [[[24,50],[56,50]], [[56,16],[56,84]]],
    "ㅕ": [[[24,40],[56,40]], [[24,60],[56,60]], [[56,16],[56,84]]],
    "ㅗ": [[[50,24],[50,62]], [[18,62],[82,62]]],
    "ㅛ": [[[38,24],[38,64]], [[62,24],[62,64]], [[18,64],[82,64]]],
    "ㅜ": [[[18,38],[82,38]], [[50,38],[50,78]]],
    "ㅠ": [[[18,36],[82,36]], [[38,36],[38,78]], [[62,36],[62,78]]],
    "ㅡ": [[[18,52],[82,52]]],
    "ㅣ": [[[50,16],[50,84]]],
    "가": [[[18,30],[48,30],[48,74]], [[68,18],[68,84]], [[68,50],[86,50]]],
    "나": [[[22,26],[22,72],[52,72]], [[68,18],[68,84]], [[68,50],[86,50]]],
    "다": [[[20,28],[50,28]], [[20,28],[20,72],[52,72]], [[68,18],[68,84]], [[68,50],[86,50]]],
    "라": [[[20,26],[48,26],[48,48]], [[20,48],[48,48]], [[20,48],[20,72],[50,72]], [[68,18],[68,84]], [[68,50],[86,50]]],
    "마": [[[20,28],[20,70]], [[20,28],[48,28],[48,70]], [[20,70],[48,70]], [[68,18],[68,84]], [[68,50],[86,50]]],
    "바": [[[22,26],[22,72]], [[46,26],[46,72]], [[22,50],[46,50]], [[22,72],[46,72]], [[68,18],[68,84]], [[68,50],[86,50]]],
    "사": [[[36,24],[18,74]], [[34,48],[52,74]], [[68,18],[68,84]], [[68,50],[86,50]]],
    "아": [[[34,30],[48,38],[50,52],[46,66],[34,72],[20,66],[18,52],[22,38],[34,30]], [[68,18],[68,84]], [[68,50],[86,50]]],
    "자": [[[18,30],[50,30]], [[36,30],[18,74]], [[34,50],[52,74]], [[68,18],[68,84]], [[68,50],[86,50]]],
    "하": [[[30,18],[38,24]], [[18,30],[50,30]], [[34,40],[46,48],[46,64],[34,72],[22,64],[22,48],[34,40]], [[68,18],[68,84]], [[68,50],[86,50]]]
  };

  const TRACE_LISTS = {
    beginner: [
      { text:"ㄱ", label:"기역", audio:"j_g" }, { text:"ㄴ", label:"니은", audio:"j_n" },
      { text:"ㄷ", label:"디귿", audio:"j_d" }, { text:"ㄹ", label:"리을", audio:"j_r" },
      { text:"ㅁ", label:"미음", audio:"j_m" }, { text:"ㅂ", label:"비읍", audio:"j_b" },
      { text:"ㅅ", label:"시옷", audio:"j_s" }, { text:"ㅇ", label:"이응", audio:"j_ng" },
      { text:"ㅈ", label:"지읒", audio:"j_j" }, { text:"ㅎ", label:"히읗", audio:"j_h" },
      { text:"ㅏ", label:"아", audio:"v_a" },   { text:"ㅓ", label:"어", audio:"v_eo" },
      { text:"ㅗ", label:"오", audio:"v_o" },   { text:"ㅜ", label:"우", audio:"v_u" },
      { text:"ㅡ", label:"으", audio:"v_eu" },  { text:"ㅣ", label:"이", audio:"v_i" },
      { text:"가", label:"가", audio:"syl_가" }, { text:"나", label:"나", audio:"syl_나" },
      { text:"다", label:"다", audio:"syl_다" }, { text:"라", label:"라", audio:"syl_라" },
      { text:"마", label:"마", audio:"syl_마" }, { text:"바", label:"바", audio:"syl_바" },
      { text:"사", label:"사", audio:"syl_사" }, { text:"아", label:"아", audio:"v_a" },
      { text:"자", label:"자", audio:"syl_자" }, { text:"하", label:"하", audio:"syl_하" },
      { text:"나비", label:"나비", audio:"w_나비" }, { text:"사과", label:"사과", audio:"w_사과" },
      { text:"오리", label:"오리", audio:"w_오리" }
    ],
    intermediate: [
      { text:"곰", label:"곰 (받침 ㅁ)", audio:"w_곰" },
      { text:"별", label:"별 (받침 ㄹ)", audio:"w_별" },
      { text:"달", label:"달 (받침 ㄹ)", audio:"w_달" },
      { text:"집", label:"집 (받침 ㅂ)", audio:"w_집" },
      { text:"꽃", label:"꽃 (쌍자음 ㄲ)", audio:"w_꽃" },
      { text:"공", label:"공 (받침 ㅇ)", audio:"w_공" },
      { text:"손", label:"손 (받침 ㄴ)", audio:"w_손" },
      { text:"눈", label:"눈 (받침 ㄴ)", audio:"w_눈" },
      { text:"산", label:"산 (받침 ㄴ)", audio:"w_산" },
      { text:"물", label:"물 (받침 ㄹ)", audio:"w_물" },
      { text:"빵", label:"빵 (쌍자음 ㅃ)", audio:"w_빵" },
      { text:"딸기", label:"딸기 (쌍자음 ㄸ)", audio:"w_딸기" }
    ],
    advanced: [
      { text:"안녕", label:"반가운 인사", audio:"p_안녕" },
      { text:"고마워", label:"감사하는 말", audio:"p_고마워" },
      { text:"사랑해", label:"따뜻한 마음", audio:"p_사랑해" },
      { text:"잘 자요", label:"잠들기 전 인사", audio:"p_잘자요" },
      { text:"힘내", label:"응원하는 말", audio:"p_힘내" },
      { text:"친구", label:"소중한 친구", audio:"p_친구" }
    ]
  };

  global.HangulData = {
    LEVELS,
    BASIC_CONSONANTS,
    BASIC_VOWELS,
    DOUBLE_CONSONANTS,
    COMPOUND_VOWELS,
    BEGINNER_COMBINE_QUIZ,
    INTERMEDIATE_BATCHIM_QUIZ,
    BEGINNER_WORDS,
    INTERMEDIATE_WORDS,
    ADVANCED_WORDS,
    ADVANCED_SENTENCES,
    STROKE_MAP,
    TRACE_LISTS,
    composeHangul,
    INTERMEDIATE_CHO: ["ㄱ","ㄴ","ㄷ","ㄹ","ㅁ","ㅂ","ㅅ","ㅇ","ㅈ","ㅊ","ㄲ","ㅃ"],
    INTERMEDIATE_JUNG: ["ㅏ","ㅓ","ㅗ","ㅜ","ㅡ","ㅣ","ㅕ","ㅐ"],
    INTERMEDIATE_JONG: ["ㄱ","ㄴ","ㄹ","ㅁ","ㅂ","ㅅ","ㅇ","ㅊ"]
  };
})(window);
