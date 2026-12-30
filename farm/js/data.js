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
    plots: [ [0,4],[1,4],[2,4], [0,5],[1,5],[2,5], [0,6],[1,6],[2,6],
             [3,4],[3,5],[3,6], [0,7],[1,7],[2,7] ],
    pen: { x0: 8, y0: 3, x1: 13, y1: 8 },
    buildings: [
      { id: 'house',       x: -1, y: 0, sprite: 'assets/buildings/bld_house.png' },
      { id: 'well',        x: 3, y: 0, sprite: 'assets/buildings/bld_well.png' },
      { id: 'order_board', x: 6, y: 0, sprite: 'assets/buildings/bld_order_board.png' },
      { id: 'barn',        x: 11, y: 0, sprite: 'assets/buildings/bld_barn.png' },
      { id: 'market',      x: -1, y: 9, sprite: 'assets/buildings/bld_market.png' },
    ],
    paths: [
      [-1,2],[0,2],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2],[7,2],[8,2],[9,2],[10,2],[11,2],
      [5,3],[5,4],[5,5],[5,6],[5,7],[5,8],
      [0,8],[1,8],[2,8],[3,8],[4,8],[5,8],
      [-1,8],[0,9],
      [6,8],[7,8],[8,8]
    ],
    pond: { x: 9.83, y: 11.05, rx: 49, ry: 21 },
    flowers: [ [-2,3],[7,1],[12,2],[13,6],[-2,6],[13,12],[6,10] ],
    decor: [
      { sprite: 'assets/decor/deco_tree.png', x: -4, y: 2 },
      { sprite: 'assets/decor/deco_tree_small.png', x: 13, y: 1 },
      { sprite: 'assets/decor/deco_tree.png', x: 18, y: 3 },
      { sprite: 'assets/decor/deco_bush.png', x: -4, y: 4 },
      { sprite: 'assets/decor/deco_bush.png', x: 13, y: 9 },
      { sprite: 'assets/decor/deco_flowers.png', x: -3, y: 11 },
      { sprite: 'assets/decor/deco_scarecrow.png', x: 6.4, y: 5.2 },
      { sprite: 'assets/decor/deco_hay.png', x: 15.2, y: 3.2 },
      { sprite: 'assets/buildings/bld_coop.png', x: 8.3, y: 3.4 },
      { sprite: 'assets/buildings/bld_feed_trough.png', x: 12.5, y: 3.3 },
      { sprite: 'assets/decor/deco_tree_small.png', x: -4, y: 8 },
      { sprite: 'assets/decor/deco_bush.png', x: 14, y: 9 },
      { sprite: 'assets/decor/deco_flowers.png', x: 7.23, y: 15.64 }
    ],
    animalSpots: [ [9.1,4.8],[10.7,4.6],[12.4,4.8],[9.1,7.1],[10.8,7.2],[12.4,7.0] ],
    decorSpots: [ [-7,9],[8,13],[14,-1],[17,6] ],
    farmerHome: { x: 1.2, y: 1.6 },
    focus: { x: 5.5, y: 4.5 },
    gate: { side: 'west', at: 8 },
    penSteps: ['east', 'east', 'east'],
    mailbox: [2, 9],
    pickup: [3, 9],
    customerPath: [[1,14],[1,13],[1,12],[2,12],[3,12],[4,12]],
    entrance: [[-3, 8], [-1, 8]],
  },

  // 세로(휴대폰) 배치: 집 위, 밭 가운데, 우리 아래, 가판대 맨 아래. 아래 구역은 x를 키워 세로로 맞춤
  portrait: {
    plots: [ [2,4],[3,4],[4,4], [2,5],[3,5],[4,5], [2,6],[3,6],[4,6],
             [2,7],[3,7],[4,7], [5,4],[5,5],[5,6] ],
    pen: { x0: 10, y0: 10, x1: 15, y1: 14 },
    buildings: [
      { id: 'house',       x: 2, y: 0, sprite: 'assets/buildings/bld_house.png' },
      { id: 'well',        x: 5, y: 0, sprite: 'assets/buildings/bld_well.png' },
      { id: 'barn',        x: 9, y: 0, sprite: 'assets/buildings/bld_barn.png' },
      { id: 'order_board', x: 8, y: 5, sprite: 'assets/buildings/bld_order_board.png' },
      { id: 'market',      x: 15, y: 19, sprite: 'assets/buildings/bld_market.png' },
    ],
    paths: (function () {
      const p = [];
      for (let x = 2; x <= 7; x++) p.push([x, 2]);
      for (let y = 3; y <= 8; y++) p.push([1, y]);
      for (let x = 2; x <= 4; x++) p.push([x, 3]);
      p.push([5, 8], [6, 8], [7, 8], [8, 9], [9, 9], [10, 9]);
      for (let y = 14; y <= 17; y++) p.push([13, y]);
      p.push([12, 14], [14, 14]);
      return p;
    })(),
    pond: { x: 5.9, y: 11.2, rx: 43, ry: 23 },
    flowers: [ [0, 2], [4, 1], [9, 2], [0, 6], [6, 6], [10, 16], [16, 15] ],
    decor: [
      { sprite: 'assets/decor/deco_tree.png', x: -1, y: 1 },
      { sprite: 'assets/decor/deco_tree_small.png', x: 9, y: 0 },
      { sprite: 'assets/decor/deco_bush.png', x: 0, y: 3 },
      { sprite: 'assets/decor/deco_scarecrow.png', x: 0, y: 5 },
      { sprite: 'assets/decor/deco_hay.png', x: 11, y: 4 },
      { sprite: 'assets/decor/deco_flowers.png', x: 0, y: 8 },
      { sprite: 'assets/buildings/bld_coop.png', x: 10.3, y: 10.3 },
      { sprite: 'assets/buildings/bld_feed_trough.png', x: 13.5, y: 10.3 },
      { sprite: 'assets/decor/deco_bush.png', x: 3.0, y: 14.8 },
      { sprite: 'assets/decor/deco_bush.png', x: 6.5, y: 14.4 },
      { sprite: 'assets/decor/deco_tree_small.png', x: 1.28, y: 8.97 },
      { sprite: 'assets/decor/deco_flowers.png', x: 17.4, y: 16.2 }
    ],
    animalSpots: [ [10.8,11.0],[12.6,10.9],[14.5,11.1],[10.8,13.3],[12.7,13.4],[14.5,13.2] ],
    decorSpots: [ [14, 21], [10, 7], [24, 15], [23, 13] ],
    farmerHome: { x: 3.3, y: 1.5 },
    focus: { x: 7, y: 8 },
    gate: { side: 'south', at: 13 },
    penSteps: ['east', 'east', 'east'],
    mailbox: [13, 21],
    pickup: [16, 21],
    customerPath: [[24,22],[23,22],[22,22],[21,22],[20,22],[19,22]],
    entrance: [[13, 22], [13, 18]],
  },
};
