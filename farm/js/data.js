// 농장 타이쿤 — 게임 데이터 (숫자 조정은 여기서)
window.FARM_DATA = {
  TILE_W: 32, TILE_H: 16,
  START_COINS: 20,
  START_PLOTS: 9,
  MAX_PLOTS: 15,
  PLOT_PRICE_STEP: 15,
  DRY_FACTOR: 0.6,
  DRY_GROW_CAP: 0.8,   // 물을 안 주면 이 진행도(자라는 중 끝)에서 기다려요
  STAGE_AT: [0.22, 0.55],
  LETTER_INTERVAL: 150,  // 새 편지 간격(초)
  LETTER_MAX: 3,
  PEN_MAX_STEPS: 3,
  PEN_BASE_CAP: 6,
  crops: [
    { id: 'carrot',     name: '당근',   seed: 1,  sell: 1,  grow: 105, stars: 0 },
    { id: 'tomato',     name: '토마토', seed: 1,  sell: 1, grow: 180, stars: 1 },
    { id: 'corn',       name: '옥수수', seed: 1,  sell: 2, grow: 240, stars: 3 },
    { id: 'strawberry', name: '딸기',   seed: 1,  sell: 2, grow: 300, stars: 6 },
    { id: 'potato',     name: '감자',   seed: 2, sell: 2, grow: 360, stars: 9 },
    { id: 'pumpkin',    name: '호박',   seed: 2, sell: 3, grow: 480, stars: 13 },
  ],
  animals: [
    { id: 'chicken', name: '닭',   price: 15,  product: 'egg',      pname: '달걀',     sell: 1,  time: 90, stars: 0 },
    { id: 'duck',    name: '오리', price: 22,  product: 'duck_egg', pname: '오리알',   sell: 1, time: 120, stars: 2 },
    { id: 'sheep',   name: '양',   price: 32,  product: 'wool',     pname: '양털',     sell: 2, time: 240, stars: 5 },
    { id: 'pig',     name: '돼지', price: 42,  product: 'truffle',  pname: '송로버섯', sell: 3, time: 300, stars: 8 },
    { id: 'cow',     name: '소',   price: 55, product: 'milk',     pname: '우유',     sell: 3, time: 240, stars: 12 },
  ],
  decor: [
    { id: 'flowers',   name: '꽃',       price: 5, stars: 0 },
    { id: 'tree',      name: '나무',     price: 10, stars: 2 },
    { id: 'scarecrow', name: '허수아비', price: 12, stars: 4 },
    { id: 'hay',       name: '건초',     price: 7, stars: 7 },
  ],
  kids: [ { id: 'aru', name: '아루' }, { id: 'rowoon', name: '로운' } ],
  customers: [
    { id: 'grandma', name: '할머니' }, { id: 'grandpa', name: '할아버지' }, { id: 'baker', name: '빵집 아저씨' },
    { id: 'girl', name: '여자아이' }, { id: 'boy', name: '남자아이' },
  ],
  artCrops: ['carrot', 'tomato', 'corn', 'strawberry', 'potato', 'pumpkin'],
  artAnimals: ['chicken', 'duck', 'sheep', 'pig', 'cow'],

  // 가로(태블릿) 배치: 넓게 펼친 농장
  landscape: {
    plots: [[3,10],[4,10],[5,10],[3,11],[4,11],[5,11],[3,12],[4,12],[5,12],[6,10],[6,11],[6,12],[7,10],[7,11],[7,12]],
    pen: {"x0":10,"y0":2,"x1":15,"y1":7},
    buildings: [
      {"id":"house","x":-1,"y":8,"sprite":"assets/buildings/bld_house.png"},
      {"id":"well","x":3,"y":3,"sprite":"assets/buildings/bld_well.png"},
      {"id":"order_board","x":6,"y":1,"sprite":"assets/buildings/bld_order_board.png"},
      {"id":"barn","x":9,"y":-2,"sprite":"assets/buildings/bld_barn.png"},
      {"id":"market","x":6,"y":19,"sprite":"assets/buildings/bld_market.png"}
    ],
    mailbox: [10,15],
    pickup: [8,16],
    customerPath: [[11,22],[11,21],[11,20],[11,19]],
    pond: {"x":16,"y":12,"rx":45,"ry":19},
    gate: {"side":"south","at":10},
    penSteps: ["east","east","east"],
    paths: [[-2,10],[-1,10],[0,10],[1,10],[2,10],[10,9],[10,10],[10,11],[10,12],[10,8],[5,2],[5,3],[5,4],[5,5]],
    flowers: [],
    decor: [
      {"sprite":"assets/decor/deco_scarecrow.png","x":3,"y":8},
      {"sprite":"assets/decor/deco_tree.png","x":-5,"y":11},
      {"sprite":"assets/decor/deco_tree_small.png","x":12,"y":-6},
      {"sprite":"assets/decor/deco_tree.png","x":24,"y":6},
      {"sprite":"assets/decor/deco_hay.png","x":13,"y":11},
      {"sprite":"assets/decor/deco_flowers.png","x":20,"y":11},
      {"sprite":"assets/decor/deco_bush.png","x":-6,"y":7},
      {"sprite":"assets/decor/deco_tree_small.png","x":3,"y":20},
      {"sprite":"assets/decor/deco_flowers.png","x":8,"y":-7},
      {"sprite":"assets/decor/deco_bush.png","x":22,"y":10},
      {"sprite":"assets/decor/deco_tree_small.png","x":7,"y":24},
      {"sprite":"assets/buildings/bld_coop.png","x":11,"y":3},
      {"sprite":"assets/buildings/bld_feed_trough.png","x":14,"y":2}
    ],
    decorSpots: [[14,16],[16,-2],[0,15],[0,4]],
    lockLabels: [[6,8],[6,8]],
    farmerHome: {"x":1,"y":12},
    animalSpots: [[11,5],[13,4],[15,4],[11,7],[13,7],[15,7]],
    focus: {"x":8,"y":2},
    entrance: [[-2,10],[5,5]]
  },

  // 세로(휴대폰) 배치
  portrait: {
    plots: [[2,3],[3,3],[4,3],[2,4],[3,4],[4,4],[2,5],[3,5],[4,5],[2,6],[3,6],[4,6],[2,7],[3,7],[4,7]],
    pen: {"x0":7,"y0":6,"x1":12,"y1":10},
    buildings: [
      {"id":"house","x":-3,"y":-1,"sprite":"assets/buildings/bld_house.png"},
      {"id":"well","x":0,"y":-3,"sprite":"assets/buildings/bld_well.png"},
      {"id":"order_board","x":-3,"y":3,"sprite":"assets/buildings/bld_order_board.png"},
      {"id":"barn","x":6,"y":-1,"sprite":"assets/buildings/bld_barn.png"},
      {"id":"market","x":16,"y":19,"sprite":"assets/buildings/bld_market.png"}
    ],
    mailbox: [19,15],
    pickup: [17,16],
    customerPath: [[21,22],[21,21],[21,20],[21,19]],
    pond: {"x":8,"y":15,"rx":39,"ry":18},
    gate: {"side":"south","at":11},
    penSteps: ["east","east","east"],
    paths: [[0,8],[1,8],[2,8],[3,8],[4,8],[11,12],[11,13],[11,14],[11,11],[4,1],[5,1],[6,1],[7,1],[8,1]],
    flowers: [],
    decor: [
      {"sprite":"assets/decor/deco_scarecrow.png","x":0,"y":3},
      {"sprite":"assets/decor/deco_tree.png","x":1,"y":-6},
      {"sprite":"assets/decor/deco_tree_small.png","x":11,"y":2},
      {"sprite":"assets/decor/deco_tree.png","x":13,"y":21},
      {"sprite":"assets/decor/deco_hay.png","x":-5,"y":4},
      {"sprite":"assets/decor/deco_bush.png","x":21,"y":17},
      {"sprite":"assets/decor/deco_bush.png","x":-2,"y":7},
      {"sprite":"assets/buildings/bld_coop.png","x":8,"y":7},
      {"sprite":"assets/buildings/bld_feed_trough.png","x":11,"y":6}
    ],
    decorSpots: [[21,13],[4,12],[25,17],[17,25]],
    lockLabels: [[0,6],[0,6]],
    farmerHome: {"x":1,"y":1},
    animalSpots: [[8,9],[10,8],[12,8],[8,10],[10,10],[12,10]],
    focus: {"x":5,"y":6},
    entrance: [[0,8],[8,1]]
  },
};
