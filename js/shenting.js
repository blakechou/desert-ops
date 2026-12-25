'use strict';
// ======================================================================
//  深聽站 (屍潮求生第十五章專用,海面下四百公尺的監聽站,約 340 × 160 m)
//   潛水鐘艙 (起點) → 生活艙 → 水耕溫室 → 動力艙 → 觀測廳 → 氣閘 → 海床 → 監聽室
//   → 標本庫 → 海溝 (沉艦、熱泉) → 擴音機房 → 回監聽室 → 發射艙
//   艙與艙之間是可以封起來注水的通道;海床要靠氧氣瓶與氣罩
//  機制 (氧氣、破口進水、封艙注水、海纜、反相、深潛艇) 在 deepsea.js
// ======================================================================
const DQ_DOCK = [-130, -14, -104, 14], DQ_LIV = [-92, -16, -60, 16], DQ_HUB = [-46, -20, -10, 20], DQ_PWR = [-46, -60, -10, -34], DQ_SEA = [4, -26, 76, 26], DQ_LIS = [90, -18, 122, 18], DQ_POD = [88, 30, 130, 56];
const DQ_GRN = [-130, -60, -92, -28], DQ_SPC = [146, -18, 182, 18], DQ_TR = [136, -100, 204, -32], DQ_AMP = [86, -84, 122, -48];   // 水耕溫室、標本庫、海溝、擴音機房
const DQ_VENT = [[151, -47], [187, -49], [179, -83], [150, -83], [197, -71], [163, -76.5], [143, -59], [172, -92]];   // 熱泉
const DQ_WALK = [
  DQ_DOCK, [-104, -2, -92, 2], DQ_LIV, [-60, -2, -46, 2], DQ_HUB,
  [-30, -34, -26, -20], DQ_PWR, [-78, -52, -46, -48], [-78, -48, -74, -16],      // 動力艙與通回生活艙的檢修道
  [-10, -3, 4, 3], DQ_SEA, [76, -3, 90, 3],                                      // 氣閘、海床、氣閘
  DQ_LIS, [102, 18, 106, 30], DQ_POD, [122, -2, 134, 2], [130, 2, 134, 36],      // 監聽室、發射艙、外環通道
  [-92, -46, -78, -42], DQ_GRN, [134, -2, 146, 2], DQ_SPC, [160, -32, 166, -18], DQ_TR, [122, -70, 136, -64], DQ_AMP, [118, -48, 122, -18],
];
// 可以封艙注水的通道:r 注水的範圍、door 兩端的水密門 [x1,z1,x2,z2]、pan 門外的控制盒 [x, z, 朝向]
const DQ_LOCK = [
  { r: [-102, -2, -94, 2], door: [[-102.3, -2, -102, 2], [-94, -2, -93.7, 2]], pan: [[-104.12, 3.5, -Math.PI / 2], [-91.88, 3.5, Math.PI / 2]] },
  { r: [-58, -2, -48, 2], door: [[-58.3, -2, -58, 2], [-48, -2, -47.7, 2]], pan: [[-60.12, 3.5, -Math.PI / 2], [-45.88, 3.5, Math.PI / 2]] },
  { r: [-30, -32, -26, -23], door: [[-30, -32.3, -26, -32], [-30, -23, -26, -22.7]], pan: [[-24.5, -34.12, Math.PI], [-24.5, -19.88, 0]] },
  { r: [-78, -37, -74, -20], door: [[-78, -37.3, -74, -37], [-78, -20, -74, -19.7]], pan: [[-74.12, -39.4, -Math.PI / 2], [-72.6, -15.88, 0]] },
  { r: [102, 20, 106, 28], door: [[102, 19.7, 106, 20], [102, 28, 106, 28.3]], pan: [[107.5, 17.88, Math.PI], [107.5, 30.12, 0]] },
  { r: [130, 5, 134, 27], door: [[130, 4.7, 134, 5], [130, 27, 134, 27.3]], pan: [[128.6, 1.88, Math.PI], [129.88, 28.6 + 9, -Math.PI / 2]] },
  { r: [-90, -46, -81, -42], door: [[-90.3, -46, -90, -42], [-81, -46, -80.7, -42]], pan: [[-92.12, -40.4, -Math.PI / 2], [-74.12, -44, -Math.PI / 2]] },
  { r: [136, -2, 144, 2], door: [[135.7, -2, 136, 2], [144, -2, 144.3, 2]], pan: [[133.4, -1.88, 0], [146.12, 3.5, Math.PI / 2]] },
  { r: [118, -44, 122, -22], door: [[118, -44.3, 122, -44], [118, -22, 122, -21.7]], pan: [[116.6, -48.12, Math.PI], [117.1, -17.88, 0]] },
];
// 會進水的艙:r 範圍、leak 破口 [x, z, 高度, 往室內的方向 x, z]
const DQ_ROOM = [
  { r: DQ_LIV, name: '生活艙', leak: [[-88, 15.9, 2.6, 0, -1], [-76.6, 15.9, 1.2, 0, -1], [-60.1, -10, 2.4, -1, 0]] },
  { r: DQ_HUB, name: '觀測廳', leak: [[-45.9, 13, 2.4, 1, 0], [-45.9, -13, 2.8, 1, 0], [-10.1, 17.6, 2.4, -1, 0], [-10.1, -17.6, 2.2, -1, 0]] },
  { r: DQ_PWR, name: '動力艙', leak: [[-45.9, -40, 2.4, 1, 0], [-10.1, -44, 2.4, -1, 0], [-34, -59.9, 2.8, 0, 1]] },
  { r: DQ_LIS, name: '監聽室', leak: [[92.6, 17.9, 2.4, 0, -1], [121.9, -11, 2.6, -1, 0], [94, -17.9, 2.4, 0, 1]] },
  { r: DQ_POD, name: '發射艙', leak: [[91, 30.1, 2.4, 0, 1], [88.1, 50, 2.6, 1, 0], [126, 55.9, 2.4, 0, -1]] },
  { r: DQ_GRN, name: '水耕溫室', leak: [[-129.9, -44, 3, 1, 0], [-101, -28.1, 2.4, 0, -1], [-92.1, -49.4, 2.4, -1, 0]] },
  { r: DQ_SPC, name: '標本庫', leak: [[146.1, 9, 2.4, 1, 0], [181.9, -8, 0.8, -1, 0], [164.5, 17.9, 0.8, 0, -1]] },
  { r: DQ_AMP, name: '擴音機房', leak: [[86.1, -56, 2.4, 1, 0], [121.9, -58, 2.4, -1, 0], [118.4, -83.9, 2.4, 0, 1]] },
];
// 海床上的氣罩 (罩裡有空氣)
const DQ_BELL = [[14, 11], [24, -17], [40, 16], [58, -13], [69, 13], [163, -42], [170, -66], [145, -51], [192, -56], [185, -80], [152, -90], [142, -68]], DQ_BELLR = 3.1;
const DQ_POOL = [[-123, -1, -111, 9], [104, 42, 118, 51]];
const dqIn = (r, x, z, p = 0) => x > r[0] - p && x < r[2] + p && z > r[1] - p && z < r[3] + p;
// 這個位置要到第幾關才進得去
function dqNeed(x, z) {
  if (x > 80) {
    if (z > 18.2 && x < 146 || (x > 122 && x < 134.5 && z > 2.2)) return 12;       // 發射艙、外環通道
    if (z < -18.2) return z > -48 && x < 123 ? 11 : x < 136 ? 10 : 9;              // 排水道、擴音機房、海溝
    return x > 122 ? 8 : 6;                                                         // 標本庫、監聽室
  }
  if (x > 76) return 6; if (x > -10) return 5;
  if (z < -20 && x < -53) return 1; if (z < -34) return 2; return x > -47.5 ? 3 : z < -16 ? 1 : 0;   // 溫室與檢修道、動力艙、觀測廳
}

MAPDEFS.shenting = {
  name: '深聽站', sub: '海面下四百公尺', zmOnly: true, navStep: 2, haze: 0.12,
  walk: DQ_WALK,
  layout: { x0: -140, z0: -108, w: 352, h: 174 },
  bounds: { minX: -134, maxX: 208, minZ: -104, maxZ: 60 },
  blockH: (x1, z1, w, h) => dqBlock(x1, z1, w, h),
  sites: { A: { x1: -46, z1: -20, x2: -10, z2: 20, plant: [-20, 9] }, B: { x1: 90, z1: -18, x2: 122, z2: 18, plant: [106, 11] } },
  spawn: { T: { x: -117, z: -8 }, CT: { x: 111, z: 38 } }, hostages: [], hostageRoom: [-117, -8], rescue: { x: 111, z: 38, r: 8 },
  pts: { tsp: [-117, -8], ctsp: [111, 38], A: [-20, 9], B: [106, 11] },
  zmRoute: [[-117, -8], [-76, 0], [-112, -44], [-28, -39], [-20, 9], [-14, 0], [40, 1], [96, 0], [106, 9], [175, 4], [170, -66], [105, -65], [106, 11]],
  zmTruck: { E: [111, 38] },
  zmSpot: { key: [[-17.6, 11.4], [176.6, 4.6]], fuse: [170, -63.6], switch: [-25, -36.4], truck: [107, 39.6] },
  zmCoop: { duo: [[-12, -8], [-12, 8]], sync: [[24, -17], [40, 16], [58, -13]], relay: [[114, -12], [96, -12], [95, 9], [117, 9]], phase: [[100, 12], [112, 12]], sever: [[91, -54], [90, -79], [117, -79], [111, -54.6]] },
  zmCoopTxt: {
    duo: { title: '開啟氣閘', hint: '外氣閘兩邊各有一個手輪，要兩個人同時轉。各站一個人按 E，一起撐 8 秒。', tag: ['北側手輪', '南側手輪'], use: '轉動手輪', need: 8 },
    sync: { title: '接回海纜', hint: '三條海纜的接頭都在氣罩裡。每個接頭要有人按 E 顧著，累積 16 秒。氧氣不夠就待在氣罩裡！', tag: ['一號海纜', '二號海纜', '三號海纜'], use: '接上海纜並顧著', need: 16 },
    relay: { title: '水聽器陣列', hint: '一個人在讀譜台看《聲紋表》，用打字 (Enter) 或語音告訴隊友；其他人轉三支水聽器。到位後由讀譜的人按 E 確認。', tag: ['聲紋表', '紅水聽器', '黃水聽器', '藍水聽器'], read: '讀聲紋表', ok: '確認陣列', bad: '方位不對，喇叭爆出一聲尖叫！再核對一次三支水聽器。' },
    sever: { title: '剪斷饋線', hint: '四個配線箱把歌聲送上海纜。每一箱只寫著下一條是誰，分頭站好互相回報，從「起點」開始依序剪。', tag: ['A 箱', 'B 箱', 'C 箱', 'D 箱'] },
  },
  zmGates: [{ r: [-78, -17, -74, -16.4, 3], at: 1 }, { r: [-53.6, -52, -53, -48, 3], at: 2 }, { r: [-30, -21, -26, -20.4, 3], at: 3 }, { r: [-47.2, -2, -46.6, 2, 3], at: 3 }, { r: [-9.6, -3, -9, 3, 3.2], at: 5 }, { r: [77, -3, 77.6, 3, 3.2], at: 6 }, { r: [122.3, -2, 122.9, 2, 3], at: 8 },
    { r: [160, -19, 166, -18.4, 3.2], at: 9 }, { r: [135, -70, 135.6, -64, 3.2], at: 10 }, { r: [118, -49, 122, -48.4, 3], at: 11 }, { r: [102, 18.3, 106, 18.9, 3], at: 12 }, { r: [130, 2.4, 134, 3, 3], at: 12 }],
  zmSpawnBlock: n => dqSpawnBlock(n),
  zmLocked: (x, z = 0) => ZM.stage < dqNeed(x, z) || dqIn(DQ_SEA, x, z, 14) || (ZM.stage === 9 ? !dqIn(DQ_TR, x, z, -5) : dqIn(DQ_TR, x, z, 14)),
  zmBarrels: [[-127, -11], [-107, 12], [-90, 13], [-62, -14], [-62, 6], [-44, 17], [-14.4, 18.8], [-44, -17], [-44, -57], [-12, -57], [-13, -36], [-60, -51], [92, -16], [120, 16], [110.6, -8], [-128, -30], [-94, -47.6], [-113, -48], [148, 13], [180, 15], [180, -11], [121, -61.6], [87.6, -82], [100, -59], [140, -46], [182, -61], [158, -81], [90, 54], [128, 54], [90, 33], [127, 32]],
  zmLore: [
    { p: [-107, 0], r: 6, t: [['岑', '門邊有個注水鈕。把牠們引進通道再按下去，兩邊的門會關上，整條灌滿海水。']] },
    { p: [-86, -9], r: 6, t: [['江予', '床都是鋪好的。二十二張床，二十二雙拖鞋，朝著同一個方向。']] },
    { p: [-38, 14], r: 8, t: [['岑', '玻璃外面有東西……不是魚。魚不會慢慢轉頭。']] },
    { p: [-30, -50], r: 8, t: [['江予', '發電機是被人關掉的，不是壞掉。他們想讓這裡安靜下來。']] },
    { p: [30, 0], r: 8, t: [['岑', '背著氣瓶的那些，是站裡的潛水員。打牠們背後的瓶子。']] },
    { p: [62, 0], r: 8, t: [['江予', '這是鯨魚的骨頭。牠死的時候，頭也朝著海溝。']] },
    { p: [92, 6], r: 7, t: [['岑', '牆上每一張紙都是聲紋。十九天，他們一直在記錄同一首歌。']] },
    { p: [-124, -44], r: 7, t: [['江予', '每一片葉子都朝著東邊。那邊沒有光，只有海溝。']] },
    { p: [159, 3], r: 7, t: [['岑', '缸裡的東西……還在發光。它離開身體這麼久了，還活著。']] },
    { p: [178, -66], r: 7, t: [['江予', '艙壁上刻滿了記號，一天一條。最後一條刻得很長。']] },
    { p: [104, -66], r: 8, t: [['岑', '這麼大的喇叭，不是要給人聽的。喇叭口朝著海溝。']] },
  ],
  zmCinePan: [[-74, 30, 70], [-66, 17, 44], [-117, 6, 0], [-28, 6, 6]],
  noDecor: () => true, noWallDecal: () => false, noCity: true, noMount: true,
  theme: { tex: { wall: 'wall_metal', wall2: 'wall_block', ground: 'ground_sand', concrete: 'concrete', crate: 'crate', container: 'container' },
    albedo: { wall: 0.4, wall2: 0.38, concrete: 0.36, ground: 0.34 }, sun: 0x8fdce0, sunI: 0.75, hemi: [0x8cc4c8, 0x3e5a5a, 0.84], fog: 0x0e3238, fogD: 0.013, sunDir: [0.22, 0.95, 0.18],
    sky: { zen: [0.09, 0.26, 0.29], hor: [0.06, 0.2, 0.225], gnd: [0.04, 0.12, 0.14], glow: [0.3, 0.6, 0.62], glowI: 0.12, cld: [0.06, 0.19, 0.21], cldLit: [0.13, 0.33, 0.36], cldK: 0.7 } },
  build: buildShenting,
};

// 第十五章:歌是從這裡開始的。水會進來,空氣會用完
const ZM_CHAPTER_15 = {
  map: 'shenting', atmos: 'map', cineT: 'sea', near: true, gate: true, shock: true, hot: false, parked: true, bruteAt: 7, ease: 0.84, next: null, tbc: true,
  tag: '第十五章', name: '下潛', start: '潛水鐘艙', end: ['truck', '深潛艇'], win: '海安靜了',
  route: [['cp', '生活艙'], ['cp', '水耕溫室'], ['switch', '動力艙'], ['key', '觀測廳'], ['duo', '外氣閘'], ['sync', '海床'], ['cp', '監聽室'], ['relay', '水聽器陣列'], ['key', '標本庫'], ['fuse', '海溝沉艦'], ['sever', '擴音機房'], ['phase', '反相']],
  open: [['海燕號', '纜繩放完了，四百一十公尺。上面聽得到你們，請說話。'], ['江予', '裡面有空氣，燈也還亮著。可是沒有人來接我們。'], ['岑', '他們唱了十九天。先去生活艙看看。']],
  story: [null,
    { goal: '穿過水密通道，到生活艙', done: ['生活艙', '船殼老了，海水隨時會衝進來。看到破口就站到旁邊把它堵住。', '#ffd9a0'],
      talk: [['江予', '飯菜都還在桌上，沒有人動過。'], ['岑', '你聽，牆在響。這座站撐不了多久。'], ['江予', '水淹過頭之前把破口堵住，水就會退！往東的門沒電，先走北邊。']] },
    { goal: '走北邊的檢修道，到水耕溫室', done: ['水耕溫室', '沒有人照顧，植物還是長滿了整間艙。葉子全都朝著海溝的方向。', '#a8ffb0'],
      talk: [['江予', '連番茄都還是紅的。他們應該還有很多東西可以吃。'], ['岑', '他們不是餓死的。動力艙在東邊，先把電接回來。']] },
    { goal: '到東邊的動力艙，同時合上三個斷路器', done: ['電來了', '觀測廳的門可以打開了。', '#a6d8ff'],
      talk: [['江予', '發電機沒有壞，是有人把它關掉的。'], ['岑', '他們想讓這裡安靜下來。去觀測廳找站長的識別卡。']] },
    { goal: '到觀測廳，找到站長的識別卡', act: '拿起識別卡', done: ['站長的識別卡', '背面寫著：「我們把它的歌接上了海纜。全世界都聽見了。對不起。」', '#ffb06a'],
      talk: [['岑', '……廣播塔的聲音，是從這裡傳出去的。'], ['江予', '窗外！剛剛有東西游過去了！'], ['岑', '別看它。監聽室在海床的另一頭，隧道塌了，只能走外面。']] },
    { goal: '到觀測廳東側，兩個人一起打開外氣閘', done: ['氣閘開了', '海床上氧氣有限，走進發亮的氣罩就能補滿。', '#9fe86a'],
      talk: [['海燕號', '你們的氧氣瓶很小，一口氣撐不了三十秒。路上有氣罩，一個一個走。'], ['江予', '三條海纜都斷了，要接回去，監聽室的門才會開。']] },
    { goal: '到海床上，接回三條海纜', done: ['海纜接通了', '東邊的氣閘開了。它聽見你們了，快進去。', '#9fe86a'],
      talk: [['岑', '燈……燈全暗了一下。'], ['江予', '不是停電。是它從我們頭上游過去。快跑！']] },
    { goal: '穿過東邊的氣閘，進監聽室', done: ['監聽室', '二十二個人，全都坐在自己的位子上，耳機還戴著。'],
      talk: [['江予', '他們到最後都沒有把耳機拿下來。'], ['岑', '先把水聽器對準它。要知道它在唱什麼，才有辦法讓它停。']] },
    { goal: '把三支水聽器對準歌聲的來源', done: ['聽見了', '這不是一個聲音。是很多很多人的聲音，疊在一起。', '#ffb06a'],
      talk: [['江予', '……我聽到霧港的廣播，還有守壩人，還有……'], ['岑', '用上下顛倒的聲音就能把它抵銷。可是控制台被鎖住了，有人把歌接到擴音機上，還在往外放。'], ['江予', '往擴音機房的通道淹了。從標本庫出去，繞過海溝！']] },
    { goal: '往東到標本庫，找到潛水長的日誌', act: '翻開日誌', done: ['潛水長的日誌', '「它沒有攻擊我們。我們切下一塊帶回來，那天晚上它就開始唱了。」', '#ffb06a'],
      talk: [['江予', '……他們切了它的肉。放在這個缸裡。'], ['岑', '日誌上畫了路線。海溝邊有一艘沉艦，擴音機房的氣閘是從那裡供電的。'], ['岑', '小心地上會冒泡的洞。那是熱泉，發亮就快躲開。']] },
    { goal: '走進海溝，把沉艦配電箱的三個保險絲裝回去', done: ['沉艦的電還能用', '西邊擴音機房的氣閘開了。', '#9fe86a'],
      talk: [['江予', '這艘船沉了多久了？裡面還有空氣。'], ['岑', '它又來了。這次很近。別停下來，往西走！']] },
    { goal: '往西進擴音機房，依序剪斷四條饋線', done: ['喇叭停了', '回監聽室的通道排完水了。控制台已經解鎖。', '#a6d8ff'],
      talk: [['岑', '喇叭停了。可是歌還在。現在只剩下它自己在唱。'], ['江予', '兩座控制台，一座調相位，一座調強度。回監聽室！']] },
    { goal: '回監聽室，用反相的聲音把歌聲抵銷三次', done: ['安靜了', '十九天來，海第一次沒有聲音。然後，整座站開始往下沉。', '#ffe6a0'],
      talk: [['岑', '……停了。真的停了。'], ['江予', '水！監聽室要淹了，快走！發射艙在南邊！'], ['海燕號', '我們的聽音機上有東西往你們那邊去，很大。快上來！']] },
    { goal: '到南邊的發射艙，放下深潛艇，守到它準備好', act: '放下深潛艇' },
  ],
  truckTxt: { name: '深潛艇', on: ['深潛艇開始下水!', '吊臂 {s} 秒後到位 — 牠們全從水裡過來了，顧好破口!'], hold: '深潛艇下水中 {s} 秒 — 守住發射艙!',
    board: '深潛艇準備好了!所有活著的隊友快上艇', ready: ['深潛艇準備好了!', '走到艇邊碰到艙門就會上去，或按 E — 30 秒後就離站'], outro: '站裡的燈一盞一盞熄掉。黑暗裡，有一隻眼睛慢慢張開，目送他們離開。' },
  cine: ['23:40　海面下四百一十公尺。深聽站的燈，亮了十九天。', '「上面聽得到嗎？」「……聽得到。可是，你們那邊有誰在唱歌？」'],
  intro: '海水會衝進來，氧氣會用完，海溝裡還有熱泉。堵住破口、封艙注水淹死屍群，戴上頭盔走過海床，讓那首歌停下來。',
};

// ---- 不能走的格子:只有看不見的牆,看得到的牆由下面的 shell 蓋 ----
function dqBlock(x1, z1, w, h) { BLOCK_Y = -60; boxes.push({ min: { x: x1, y: -1, z: z1 }, max: { x: x1 + w, y: 8, z: z1 + h }, mat: 'metal' }); return 0.05; }

function buildShenting() {
  BLOCK_Y = 0; ylMats(); extraMats(); containerMats();
  const M = (k, o) => MATS[k] || (MATS[k] = std(o));
  M('ylSteel', { color: 0x77827f, metalness: 0.6, roughness: 0.45 }); M('ylDark', { color: 0x23282a, metalness: 0.4, roughness: 0.7 }); M('ylWood', { color: 0x5b432e, roughness: 0.85 }); M('ylYel', { color: 0xd2a02c, roughness: 0.55, metalness: 0.2 });
  M('dqTeal', { color: 0x2d5a5c, roughness: 0.5, metalness: 0.35 }); M('dqCream', { color: 0xb9bfb4, roughness: 0.6, metalness: 0.1 }); M('dqOrange', { color: 0xc05a1e, roughness: 0.5, metalness: 0.2 }); M('dqRock', { color: 0x39433f, roughness: 1 }); M('dqBone', { color: 0xb4ab94, roughness: 0.9 }); M('dqRust', { color: 0x5e3a26, roughness: 0.9, metalness: 0.2 }); M('dqCloth', { color: 0x4a6a74, roughness: 1 }); M('dqKelp', { color: 0x2f4a2a, roughness: 0.9, side: THREE.DoubleSide });
  const lit = MATS.dqLit || (MATS.dqLit = new THREE.MeshBasicMaterial({ color: 0xd8f2f0 })), amber = MATS.dqAmb || (MATS.dqAmb = new THREE.MeshBasicMaterial({ color: 0xffb45a })), green = MATS.dqGrn || (MATS.dqGrn = new THREE.MeshBasicMaterial({ color: 0x4dffb0 })), red = MATS.dqRed || (MATS.dqRed = new THREE.MeshBasicMaterial({ color: 0xff4a34 }));
  const glass = MATS.dqGlass || (MATS.dqGlass = std({ color: 0x5fa6b0, metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
  const speck = (c, n, a, b, S = 512) => { for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(srand() * S, srand() * S, 1 + srand() * 4, 1 + srand() * 3); } };
  const drip = (c, n, col, W, H) => { for (let i = 0; i < n; i++) { const x = srand() * W, y = srand() * H * 0.5, l = 30 + srand() * H * 0.45, g = c.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, col); g.addColorStop(1, col.slice(0, 7) + '00'); c.fillStyle = g; c.fillRect(x, y, 2 + srand() * 7, l); } };
  // 牆板:上半奶白、下半藍綠,接縫、鉚釘、鏽水
  const wallM = rfPaint('dqWall', 512, 512, c => {
    c.fillStyle = '#a9b0a6'; c.fillRect(0, 0, 512, 512); c.fillStyle = '#356264'; c.fillRect(0, 316, 512, 196); c.fillStyle = '#c8772c'; c.fillRect(0, 308, 512, 10); speck(c, 9000, '#ffffff16', '#10181620');
    for (const x of [0, 256]) { c.fillStyle = '#1c2422c0'; c.fillRect(x, 0, 4, 512); c.fillStyle = '#ffffff30'; c.fillRect(x + 4, 0, 2, 512); for (let y = 14; y < 512; y += 32) for (const q of [14, 246]) { c.fillStyle = '#20282490'; c.beginPath(); c.arc(x + q, y, 3.4, 0, TAU); c.fill(); c.fillStyle = '#ffffff40'; c.fillRect(x + q - 1, y - 3, 2, 2); } }
    for (const y of [150, 420]) { c.fillStyle = '#1c242290'; c.fillRect(0, y, 512, 3); } drip(c, 40, '#6a351870', 512, 512); drip(c, 26, '#20302a70', 512, 512); const g = c.createLinearGradient(0, 400, 0, 512); g.addColorStop(0, '#0c161400'); g.addColorStop(1, '#0c1614c0'); c.fillStyle = g; c.fillRect(0, 400, 512, 112);
  }, false, { roughness: 0.55, metalness: 0.25 });
  const hullM = rfPaint('dqHull', 512, 512, c => { c.fillStyle = '#54686a'; c.fillRect(0, 0, 512, 512); speck(c, 9000, '#8aa09a30', '#16242440'); for (let i = 0; i < 4; i++) { c.fillStyle = '#18222290'; c.fillRect(i * 128, 0, 4, 512); c.fillRect(0, i * 128, 512, 4); } for (let i = 0; i < 70; i++) { c.fillStyle = ['#3f6a4c50', '#7a4a2a40', '#a8b89a30'][i % 3]; c.beginPath(); c.ellipse(srand() * 512, srand() * 512, 8 + srand() * 40, 5 + srand() * 22, srand() * 3, 0, TAU); c.fill(); } drip(c, 40, '#6a3a2060', 512, 512); }, false, { roughness: 0.85, metalness: 0.2, side: THREE.DoubleSide });
  const floorM = rfPaint('dqFloor', 512, 512, c => { c.fillStyle = '#4c5453'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { c.fillStyle = (i + j) % 2 ? '#5e6866' : '#3e4645'; c.save(); c.translate(i * 16 + 8, j * 16 + 8); c.rotate((i + j) % 2 ? 0.78 : -0.78); c.fillRect(-5, -1.4, 10, 2.8); c.restore(); } for (const q of [0, 256]) { c.fillStyle = '#1a201f'; c.fillRect(q, 0, 4, 512); c.fillRect(0, q, 512, 4); } speck(c, 5000, '#8a96921c', '#10161640'); for (let i = 0; i < 16; i++) { c.fillStyle = '#141c1c38'; c.beginPath(); c.ellipse(srand() * 512, srand() * 512, 14 + srand() * 60, 8 + srand() * 30, srand() * 3, 0, TAU); c.fill(); } }, false, { roughness: 0.42, metalness: 0.35 });
  const ceilM = rfPaint('dqCeil', 512, 512, c => { c.fillStyle = '#39413f'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#444d4a' : '#2c3331'; c.fillRect(0, i * 64 + 4, 512, 56); } speck(c, 6000, '#707c7820', '#0c121240'); drip(c, 18, '#5a321a50', 512, 512); }, false, { roughness: 0.8, metalness: 0.2 });
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const box = (x, y, z, w, h, d, m) => { const o = new THREE.Mesh(unit, m); o.scale.set(w, h, d); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const cyl = (x, y, z, r0, r1, h, m, seg = 18) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const tube = (x, y, z, r, len, axis, m, seg = 14) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m); if (axis === 'x') o.rotation.z = Math.PI / 2; else o.rotation.x = Math.PI / 2; o.position.set(x, y, z); o.castShadow = true; DECOR.add(o); return o; };
  const line = (a, b, r, m = MATS.ylDark) => rod(DECOR, new V3(...a), new V3(...b), r, m);
  const solid = (x1, z1, x2, z2, y, h, m = 'metal') => boxes.push({ min: { x: x1, y, z: z1 }, max: { x: x2, y: y + h, z: z2 }, mat: m });
  const face = (x, y, z, w, h, ry, m, u = 1, v = 1, rx = 0) => { const p = rfFace(DECOR, x, y, z, w, h, m, u, v); p.rotation.set(rx, ry, 0, 'YXZ'); p.receiveShadow = true; return p; };
  const sign = (x, y, z, ry, title, en, w = 3.6, bg = '#17363a', bar = '#c8772c') => face(x, y, z, w, w * 180 / 768, ry, rfPaint('dqSign' + title, 768, 180, c => { c.fillStyle = bg; c.fillRect(0, 0, 768, 180); c.fillStyle = bar; c.fillRect(0, 0, 20, 180); c.fillStyle = '#eef2e8'; c.font = 'bold 76px sans-serif'; c.fillText(title, 48, 96, 690); c.font = '34px sans-serif'; c.fillStyle = '#9cc0bc'; c.fillText(en, 50, 148, 690); }, true));
  const note = (key, x, y, z, ry, w, h, lines, bg = '#d8d6c6', fg = '#20282a') => face(x, y, z, w, h, ry, rfPaint('dqNote' + key, 512, Math.round(512 * h / w), c => { c.fillStyle = bg; c.fillRect(0, 0, 512, 900); c.fillStyle = fg; lines.forEach(([s, px, yy]) => { c.font = `bold ${px}px serif`; c.fillText(s, 30, yy, 456); }); }, true));

  // ---- 一間艙:四面牆 (門洞 op、窗 win)、肋骨、天花板、地板、外殼 ----
  //  op / win:[側, 起, 迄, (上緣 或 下緣, 上緣)];側 n = -z、s = +z、w = -x、e = +x
  const shell = (r, H, op = [], win = [], o = {}) => {
    const [x1, z1, x2, z2] = r, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, W = x2 - x1, D = z2 - z1;
    for (const s of o.sides || ['n', 's', 'w', 'e']) {
      const ax = s === 'n' || s === 's', c = { n: z1, s: z2, w: x1, e: x2 }[s], a0 = ax ? x1 : z1, a1 = ax ? x2 : z2, ry = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }[s], out = s === 'n' || s === 'w' ? -1 : 1;
      const pane = (a, b, y0, y1) => { if (b - a < 0.05 || y1 - y0 < 0.05) return; const m = (a + b) / 2, y = (y0 + y1) / 2, L = b - a, h = y1 - y0, put = (k, q, mat, u, v) => face(ax ? m : c + k, y, ax ? c + k : m, L, h, q, mat, u, v); const f = put(-out * 0.012, ry, wallM, L / 4, 1), U = f.geometry.attributes.uv; for (let i = 0; i < 4; i++) U.setY(i, (i < 2 ? y1 : y0) / H); put(out * 0.5, ry + Math.PI, hullM, L / 5, h / 5); };
      const bar = (a, b, y0, y1, th, m, k = 0) => box(ax ? (a + b) / 2 : c - out * k, (y0 + y1) / 2, ax ? c - out * k : (a + b) / 2, ax ? b - a : th, y1 - y0, ax ? th : b - a, m);
      const H0 = op.filter(q => q[0] === s).map(q => [q[1], q[2], 0, q[3] || 3]), H1 = win.filter(q => q[0] === s).map(q => [q[1], q[2], q[3], q[4]]), all = [...H0, ...H1].sort((p, q) => p[0] - q[0]); let a = a0;
      for (const [p, q, y0, y1] of all) {
        pane(a, p, 0, H); pane(p, q, 0, y0); pane(p, q, y1, H); a = q;
        for (const e of [p, q]) bar(e - 0.14, e + 0.14, y0, y1, 0.8, MATS.dqTeal, -0.12); bar(p - 0.14, q + 0.14, y1, y1 + 0.26, 0.86, MATS.dqTeal, -0.12);
        if (y0) { bar(p - 0.14, q + 0.14, y0 - 0.2, y0, 0.86, MATS.dqTeal, -0.12); const g = face(ax ? (p + q) / 2 : c + out * 0.2, (y0 + y1) / 2, ax ? c + out * 0.2 : (p + q) / 2, q - p, y1 - y0, ry, glass); g.receiveShadow = false; for (let k = p + 2.6; k < q - 1; k += 2.6) bar(k - 0.07, k + 0.07, y0, y1, 0.3, MATS.dqTeal, -0.2); }
        else { bar(p, q, y1 - 0.05, y1, 0.9, MATS.ylYel, -0.1); }
      }
      pane(a, a1, 0, H);
      for (let k = a0 + 0.3; k <= a1; k += 4) if (!all.some(q => k > q[0] - 0.5 && k < q[1] + 0.5)) { bar(k - 0.16, k + 0.16, 0, H, 0.3, MATS.dqTeal, 0.02); }
      if (!o.bare) for (const [y, rad, m] of [[H - 0.5, 0.13, MATS.dqOrange], [H - 0.85, 0.08, MATS.ylSteel]]) tube(ax ? cx : c - out * 0.34, y, ax ? c - out * 0.34 : cz, rad, a1 - a0, ax ? 'x' : 'z', m, 10);
    }
    face(cx, 0.012, cz, W, D, 0, floorM, W / 4, D / 4, -Math.PI / 2); const cl = face(cx, H, cz, W, D, 0, ceilM, W / 5, D / 5, Math.PI / 2); cl.castShadow = true; box(cx, H + 0.3, cz, W + 1, 0.56, D + 1, hullM); solid(x1 - 0.4, z1 - 0.4, x2 + 0.4, z2 + 0.4, H, 0.6);
    const lx = W >= D; for (let k = (lx ? x1 : z1) + 4; k < (lx ? x2 : z2) - 1; k += 6) { const b = lx ? box(k, H - 0.18, cz, 0.3, 0.34, D, MATS.dqTeal) : box(cx, H - 0.18, k, W, 0.34, 0.3, MATS.dqTeal); void b; }
    if (!o.flat) { const q = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 26, 1, false, 0, Math.PI), hullM); const w = lx ? D : W, L = lx ? W : D; q.scale.set(w / 2 + 0.4, L + 0.6, (o.dome || 2.6)); q.rotation.set(Math.PI / 2, Math.PI, lx ? Math.PI / 2 : 0, 'YXZ'); q.rotation.set(0, 0, 0); q.geometry = new THREE.CylinderGeometry(1, 1, 1, 26, 1, false, -Math.PI / 2, Math.PI); q.geometry.rotateX(-Math.PI / 2); q.scale.set(w / 2 + 0.4, o.dome || 2.6, o.sides ? L - 1.2 : L + 0.6); if (lx) q.rotation.y = Math.PI / 2; q.position.set(cx, H + 0.55, cz); q.castShadow = true; DECOR.add(q); }
  };
  const strip = (x, z, H, L = 2.4, ax = 'x') => { box(x, H - 0.42, z, ax === 'x' ? L : 0.3, 0.1, ax === 'x' ? 0.3 : L, MATS.ylDark); box(x, H - 0.48, z, ax === 'x' ? L - 0.1 : 0.16, 0.04, ax === 'x' ? 0.16 : L - 0.1, lit); };
  const corr = (r, along, o = {}) => { shell(r, o.H || 3.1, o.op || [], o.win || [], { sides: o.sides || (along === 'x' ? ['n', 's'] : ['w', 'e']), dome: 1.5 }); const [x1, z1, x2, z2] = r; for (let k = (along === 'x' ? x1 : z1) + 3; k < (along === 'x' ? x2 : z2) - 1; k += 6) strip(along === 'x' ? k : (x1 + x2) / 2, along === 'x' ? (z1 + z2) / 2 : k, o.H || 3.1, 1.6, along); };
  // 舷窗:銅環、發著海光的圓玻璃
  const port = (x, y, z, ry) => { const g = rfFrame(x, y, z, ry); const d = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), MATS.dqPort || (MATS.dqPort = new THREE.MeshBasicMaterial({ color: 0x174650 }))); d.position.z = 0.03; g.add(d); rfHoop(g, 0, 0, 0.05, 0.46, 0.07, MATS.dqOrange, 24); for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), MATS.ylDark); b.position.set(Math.cos(i / 8 * TAU) * 0.46, Math.sin(i / 8 * TAU) * 0.46, 0.12); g.add(b); } };
  const wallP = (x1, z1, x2, z2, h = 3) => { const w = x2 - x1, d = z2 - z1, ax = w > d; solid(x1, z1, x2, z2, 0, h); for (const s of [-1, 1]) face(ax ? (x1 + x2) / 2 : (s < 0 ? x1 : x2), h / 2, ax ? (s < 0 ? z1 : z2) : (z1 + z2) / 2, ax ? w : d, h, ax ? (s < 0 ? Math.PI : 0) : s * Math.PI / 2, wallM, (ax ? w : d) / 4, 1); box((x1 + x2) / 2, h, (z1 + z2) / 2, w + 0.06, 0.12, d + 0.06, MATS.dqTeal); for (const e of [0, 1]) box(ax ? (e ? x2 : x1) : (x1 + x2) / 2, h / 2, ax ? (z1 + z2) / 2 : (e ? z2 : z1), ax ? 0.08 : w + 0.05, h, ax ? d + 0.05 : 0.08, MATS.dqTeal); };
  const locker = (x, z, ry, n = 4) => { const g = rfFrame(x, 0, z, ry); for (let i = 0; i < n; i++) { const X = (i - (n - 1) / 2) * 0.62; lb(g, 0.6, 2.1, 0.5, i % 3 ? MATS.dqTeal : MATS.dqCream, X, 1.07, 0.27); for (let k = 0; k < 4; k++) lb(g, 0.34, 0.025, 0.02, MATS.ylDark, X, 1.7 + k * 0.06, 0.53); lb(g, 0.03, 0.18, 0.05, MATS.ylSteel, X + 0.2, 1.1, 0.54); } const c = Math.abs(Math.cos(ry)) > 0.5, hw = n * 0.31, dx = Math.sin(ry) * 0.27, dz = Math.cos(ry) * 0.27; solid(x + dx - (c ? hw : 0.27), z + dz - (c ? 0.27 : hw), x + dx + (c ? hw : 0.27), z + dz + (c ? 0.27 : hw), 0, 2.1); };
  // 儀表櫃:螢幕、按鈕、旋鈕
  const scr = k => rfPaint('dqScr' + k, 256, 128, c => { c.fillStyle = '#04110f'; c.fillRect(0, 0, 256, 128); c.strokeStyle = '#1d5a4c'; for (let i = 0; i < 256; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 128); c.stroke(); } if (k === 0) { c.strokeStyle = '#4dffb0'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 256; i++) c.lineTo(i, 64 + Math.sin(i * 0.12) * 26 * Math.sin(i * 0.021)); c.stroke(); } else if (k === 1) for (let i = 0; i < 128; i++) for (let j = 0; j < 32; j++) { const v = Math.max(0, Math.sin(i * 0.1 + Math.sin(j * 0.6) * 2) * Math.sin(j * 0.35)) * 255 | 0; c.fillStyle = `rgb(${v},${v * 0.6 | 0},${40})`; c.fillRect(i * 2, j * 4, 2, 4); } else { c.fillStyle = '#ff8a5a'; c.font = 'bold 30px monospace'; c.fillText('HULL 61%', 20, 50); c.fillText('410 m', 20, 96); } }, true);
  const desk = (x, z, ry, n = 1) => { const g = rfFrame(x, 0, z, ry); for (let i = 0; i < n; i++) { const X = (i - (n - 1) / 2) * 1.6; lb(g, 1.56, 0.86, 0.8, MATS.dqTeal, X, 0.43, 0); const t = lb(g, 1.56, 0.06, 0.62, MATS.ylDark, X, 0.94, 0.14); t.rotation.x = 0.24; lb(g, 1.5, 0.9, 0.22, MATS.dqCream, X, 1.32, -0.3); const p = rfFace(g, X - 0.3, 1.38, -0.18, 0.72, 0.5, scr((i + Math.abs(x | 0)) % 3)); void p; for (let k = 0; k < 6; k++) lb(g, 0.07, 0.07, 0.03, [green, amber, red, lit][k % 4], X + 0.24 + (k % 3) * 0.16, 1.26 + (k > 2 ? 0.2 : 0), -0.18); for (let k = 0; k < 8; k++) lb(g, 0.06, 0.03, 0.06, k % 3 ? MATS.dqCream : MATS.dqOrange, X - 0.55 + k * 0.15, 1.0 - 0.0, 0.16); } const c = Math.abs(Math.cos(ry)) > 0.5, hw = n * 0.8; solid(x - (c ? hw : 0.42), z - (c ? 0.42 : hw), x + (c ? hw : 0.42), z + (c ? 0.42 : hw), 0, 1.7); };
  const suit = (x, z, ry) => { const g = rfFrame(x, 0, z, ry); lb(g, 0.08, 2.2, 0.08, MATS.ylSteel, 0, 1.1, 0.06); ckCyl(g, 0.24, 0.3, 0.86, 'y', MATS.dqOrange, 0, 1.25, 0.26); ckCyl(g, 0.23, 0.23, 0.34, 'y', MATS.dqCream, 0, 1.88, 0.26); const v = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), MATS.dqPort); v.position.set(0, 1.9, 0.5); g.add(v); for (const s of [-1, 1]) { ckCyl(g, 0.09, 0.08, 0.8, 'y', MATS.dqOrange, s * 0.36, 1.2, 0.26); ckCyl(g, 0.12, 0.1, 0.8, 'y', MATS.dqOrange, s * 0.14, 0.42, 0.26); } };
  const pool = (r, h) => { const [x1, z1, x2, z2] = r; for (const [a, b, c, d] of [[x1, z1, x2, z1 + 0.5], [x1, z2 - 0.5, x2, z2], [x1, z1, x1 + 0.5, z2], [x2 - 0.5, z1, x2, z2]]) { box((a + c) / 2, h / 2, (b + d) / 2, c - a, h, d - b, MATS.dqCream); box((a + c) / 2, h + 0.02, (b + d) / 2, c - a + 0.1, 0.08, d - b + 0.1, MATS.ylYel); } solid(x1, z1, x2, z2, -1, h + 1.06); face((x1 + x2) / 2, 0.55, (z1 + z2) / 2, x2 - x1 - 0.8, z2 - z1 - 0.8, 0, MATS.dqWater || (MATS.dqWater = dqCalm(LOOK.water(0x17484e))), 1, 1, -Math.PI / 2); };

  // ===== 潛水鐘艙 =====
  shell(DQ_DOCK, 7, [['e', -2, 2]], [['s', -127, -117, 1, 4.6]], { dome: 3.4 }); pool(DQ_POOL[0], 0.7);
  { const x = -117, z = 4, b = new THREE.Mesh(new THREE.SphereGeometry(2.1, 28, 18), MATS.dqOrange); b.position.set(x, 2.6, z); b.castShadow = true; DECOR.add(b); cyl(x, 0.3, z, 1.7, 1.9, 1.2, MATS.dqTeal, 24); cyl(x, 4.5, z, 0.6, 0.4, 0.5, MATS.ylDark, 14); for (const s of [-0.3, 0.3]) line([x + s, 4.9, z], [x + s, 7, z], 0.05, MATS.ylSteel); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.5, g = rfFrame(x + Math.sin(a) * 2.02, 2.8, z + Math.cos(a) * 2.02, a); rfHoop(g, 0, 0, 0.04, 0.42, 0.08, MATS.ylDark, 20); const d = new THREE.Mesh(new THREE.CircleGeometry(0.38, 20), amber); d.position.z = 0.05; g.add(d); } box(x, 6.7, z, 12, 0.4, 0.5, MATS.ylYel); }
  desk(-108, -11, 0, 2); locker(-128, -13.6, 0, 5); for (let i = 0; i < 4; i++) suit(-119.6 + i * 1.4, -13.7, 0); locker(-105, 11, -Math.PI / 2, 5); cratesAt([[-128, 12, 1.2], [-126.6, 12.2, 1.1], [-128, 10.6, 1.2], [-106, -6, 1.1]]); addSandbags(-108.4, 1.4, -107.5, 4.2);
  sign(-104.03, 4.3, 0, -Math.PI / 2, '往生活艙', 'HABITAT'); sign(-117, 5.4, -13.95, 0, '深聽站', 'TIEFENHORCHSTATION · 410 m', 6); note('song', -111.6, 2.2, -13.95, 0, 1.6, 1.2, [['值　班　守　則', 56, 80], ['不要跟著哼。', 54, 190], ['不要跟著哼。', 54, 260], ['不要跟著哼。', 54, 330]]);
  strip(-124, -7, 7); strip(-110, -7, 7); pointLights([[-117, 5.6, -5]], 0xbfe6e6, 1.5, 24);
  corr([-104, -2, -92, 2], 'x');

  // ===== 生活艙:北邊三間寢室、南邊餐廳 =====
  shell(DQ_LIV, 4.2, [['w', -2, 2], ['e', -2, 2], ['n', -78, -74]], []);
  for (const [a, b] of [[-92, -88], [-85, -78], [-74, -67], [-64, -60]]) wallP(a, -5.2, b, -4.9); for (const x of [-82, -70]) wallP(x - 0.15, -16, x + 0.15, -5.2);
  const bunk = (x, z) => { for (const y of [0.45, 1.55]) { box(x, y, z, 0.95, 0.12, 2.1, MATS.ylDark); box(x, y + 0.13, z, 0.88, 0.16, 2, MATS.dqCloth); box(x, y + 0.24, z - 0.78, 0.6, 0.12, 0.34, MATS.dqCream); } for (const a of [-0.45, 0.45]) for (const b of [-1, 1]) box(x + a, 1.1, z + b, 0.07, 2.2, 0.07, MATS.ylSteel); solid(x - 0.48, z - 1.05, x + 0.48, z + 1.05, 0, 1.8); };
  for (const x of [-91, -88.4, -83, -69, -66.4, -61]) bunk(x, -14.7); bunk(-91, -10.6); bunk(-61.2, -7.6); locker(-85.6, -15.8, 0, 3); locker(-71.2, -15.8, 0, 2); { const sh = M('dqShoe', { color: 0x3a4a50, roughness: 1 }); for (let i = 0; i < 11; i++) for (const s of [-0.09, 0.09]) box(-91 + i * 0.5 + s, 0.05, -6.2, 0.09, 0.08, 0.26, sh); }
  for (const [x, z] of [[-86, 8], [-78, 8], [-70, 8], [-82, 12.4], [-74, 12.4]]) { box(x, 0.78, z, 3, 0.08, 1, MATS.dqCream); box(x, 0.38, z, 0.2, 0.76, 0.7, MATS.ylSteel); for (const s of [-0.95, 0.95]) { box(x, 0.45, z + s, 2.8, 0.07, 0.34, MATS.ylDark); } solid(x - 1.5, z - 0.5, x + 1.5, z + 0.5, 0, 0.82, 'crate'); for (let i = 0; i < 4; i++) { cyl(x - 1.1 + i * 0.7, 0.82, z + (i % 2 ? 0.2 : -0.2), 0.11, 0.14, 0.03, MATS.dqCream, 12); cyl(x - 0.85 + i * 0.7, 0.82, z + (i % 2 ? 0.25 : -0.1), 0.035, 0.04, 0.11, MATS.dqOrange, 10); } }
  box(-65.6, 0.5, 14.8, 7, 1, 1.2, MATS.dqTeal); box(-65.6, 1.03, 14.8, 7.1, 0.07, 1.3, MATS.dqCream); solid(-69.2, 14.1, -62, 15.5, 0, 1.06); for (const x of [-89, -84, -79, -74, -69]) port(x, 2.2, 15.97, Math.PI); addSandbags(-66, 1.6, -65.1, 4.4); addSandbags(-86, -2.6, -83, -1.7); cratesAt([[-90.8, 14.8, 1.1], [-60.9, 10, 1.1]]);
  sign(-76, 3.6, -4.86, 0, '寢　室', 'KOJEN', 2.4); note('bed', -80, 1.9, -4.86, 0, 1.3, 0.8, [['第十二天', 60, 80], ['醒來時，我站在', 48, 160], ['氣閘前面。', 48, 230]]); strip(-84, 5, 4.2); strip(-68, 5, 4.2); strip(-76, -10, 4.2); pointLights([[-83, 3.5, 4], [-68, 3.5, -2]], 0xffe2b8, 1.3, 19);
  corr([-60, -2, -46, 2], 'x');

  // ===== 觀測廳:三面大窗、中央的海溝模型 =====
  shell(DQ_HUB, 8, [['w', -2, 2], ['e', -3, 3, 3.3], ['n', -30, -26]], [['n', -44, -33, 0.9, 6], ['n', -23, -12, 0.9, 6], ['s', -43, -13, 0.9, 6.4], ['e', -16, -6, 1, 5.4], ['e', 6, 16, 1, 5.4]], { dome: 4 });
  { const x = -29, z = 1; cyl(x, 0, z, 3.4, 3.2, 0.9, MATS.dqTeal, 32); cyl(x, 0.9, z, 3.3, 3.3, 0.08, MATS.ylYel, 32); solid(x - 2.6, z - 2.6, x + 2.6, z + 2.6, 0, 1); solid(x - 3.3, z - 1.3, x + 3.3, z + 1.3, 0, 1); solid(x - 1.3, z - 3.3, x + 1.3, z + 3.3, 0, 1);
    const g = new THREE.PlaneGeometry(4.6, 4.6, 30, 30).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getZ(i), d = Math.abs(a * 0.5 + b * 0.86 + Math.sin(a * 2) * 0.3); P.setY(i, 0.55 + Math.sin(a * 3 + b * 2) * 0.09 + Math.sin(b * 5) * 0.05 - 0.75 * Math.exp(-d * d * 4)); } g.computeVertexNormals(); const m = new THREE.Mesh(g, MATS.dqHolo || (MATS.dqHolo = new THREE.MeshBasicMaterial({ color: 0x38c8c0, wireframe: true, transparent: true, opacity: 0.55 }))); m.position.set(x, 1.1, z); DECOR.add(m); }
  for (const [x, z, r, n] of [[-38, 17.6, Math.PI, 2], [-19, 17.6, Math.PI, 2], [-38.6, -17.6, 0, 2], [-44.6, 7, Math.PI / 2, 2]]) desk(x, z, r, n);
  for (const [x, z] of [[-40, 10], [-18, -8], [-40, -9]]) { box(x, 0.45, z, 2.6, 0.12, 0.6, MATS.ylDark); box(x, 0.8, z - 0.28, 2.6, 0.5, 0.08, MATS.dqCloth); solid(x - 1.3, z - 0.32, x + 1.3, z + 0.32, 0, 0.55, 'crate'); } addSandbags(-22, -3.6, -21.1, -0.6); addSandbags(-22, 3.4, -21.1, 6); addSandbags(-36, -4.2, -33, -3.3); cratesAt([[-44.8, -10, 1.2], [-13, 14.4, 1.1], [-44.8, -12, 1.1], [-11.2, -13.4, 1.2]]);
  sign(-28, 4.0, -19.94, 0, '動力艙', 'MASCHINE', 3); sign(-10.06, 4.4, 0, -Math.PI / 2, '外氣閘　海床', 'SCHLEUSE', 4.4); sign(-45.94, 4.0, 0, Math.PI / 2, '觀測廳', 'BEOBACHTUNG', 3); note('eye', -45.92, 2.1, 4.6, Math.PI / 2, 1.5, 1, [['它不是魚。', 62, 90], ['它在看我們唱。', 58, 180], ['　　— 站長', 44, 270]]);
  for (const x of [-38, -18]) strip(x, 0, 8, 3); pointLights([[-28, 6.4, 2]], 0xa8e4ea, 1.7, 30);

  // ===== 動力艙、檢修道 =====
  corr([-30, -34, -26, -20], 'z'); shell(DQ_PWR, 6.2, [['s', -30, -26], ['w', -52, -48]], []); corr([-78, -52, -46, -48], 'x', { sides: ['n', 's', 'w'], op: [['s', -78, -74]] }); corr([-78, -48, -74, -16], 'z', { op: [['w', -46, -42]] });
  for (const x of [-37, -19]) { tube(x, 2, -48, 1.8, 10, 'z', MATS.dqTeal, 28); for (const z of [-52, -49.4, -46.6, -44]) tube(x, 2, z, 1.95, 0.3, 'z', MATS.ylSteel, 28); tube(x, 2, -42.6, 0.9, 1, 'z', MATS.dqOrange, 20); box(x, 0.3, -48, 3, 0.6, 9, MATS.ylDark); solid(x - 1.7, -53.2, x + 1.7, -42.2, 0, 3.8); for (const s of [-0.9, 0.9]) { cyl(x + s, 3.6, -50, 0.22, 0.22, 2.6, MATS.dqRust, 12); } }
  for (const [x, z, r, n] of [[-28, -59.2, 0, 3], [-11, -52, -Math.PI / 2, 2], [-41, -35, Math.PI, 2]]) desk(x, z, r, n); locker(-45.6, -55, Math.PI / 2, 3); cratesAt([[-12, -39, 1.2], [-44.6, -44, 1.2], [-43.3, -44.4, 1.1], [-31, -56, 1.1]]); addSandbags(-29.6, -46, -26.4, -45.1); addSandbags(-34, -38.4, -31, -37.5);
  sign(-28, 4.2, -34.06, Math.PI, '往觀測廳', 'BEOBACHTUNG', 3); sign(-28, 4.6, -59.94, 0, '主發電機組', 'GENERATOR', 4); strip(-28, -44, 6.2, 3, 'z'); strip(-28, -53, 6.2, 3, 'z'); pointLights([[-28, 5, -46]], 0xffd0a0, 1.6, 26);

  // ===== 水耕溫室 =====
  corr([-92, -46, -78, -42], 'x'); shell(DQ_GRN, 5.2, [['e', -46, -42]], [['n', -126, -96, 1, 4.2], ['w', -56, -32, 1, 4.2]], { dome: 3 });
  { const grow = MATS.dqGrow || (MATS.dqGrow = new THREE.MeshBasicMaterial({ color: 0xffb8e0 })), leafs = [0x3f7a34, 0x5a8c3a, 0x2f5f3a].map((c, i) => M('dqLeaf' + i, { color: c, roughness: 0.8, side: THREE.DoubleSide })), fruit = M('dqFruit', { color: 0xc8321e, roughness: 0.4 });
    const leafG = [0, 1, 2].map(k => { const P = [], I = []; for (let i = 0; i < 30; i++) { const a = i * 2.4 + k, r = 0.1 + (i % 5) * 0.06, h = 0.08 + (i % 7) * 0.1, w = 0.045 + (i % 3) * 0.016, c = Math.cos(a), s = Math.sin(a), n = P.length / 3; P.push(0, h * 0.35, 0, c * r * 0.6 - s * w, h, s * r * 0.6 + c * w, c * r * 1.5, h * 0.8, s * r * 1.5, c * r * 0.6 + s * w, h, s * r * 0.6 - c * w); I.push(n, n + 1, n + 2, n, n + 2, n + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g; });
    const plant = (x, y, z, s) => { const m = new THREE.Mesh(leafG[Math.floor(srand() * 3)], leafs[Math.floor(srand() * 3)]); m.position.set(x, y, z); m.scale.set(s, s * srange(0.8, 1.6), s); m.rotation.y = srand() * 6; m.castShadow = true; DECOR.add(m); if (srand() < 0.22) for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), fruit); f.position.set(x + srange(-0.3, 0.3), y + srange(0.1, 0.5), z + srange(-0.3, 0.3)); DECOR.add(f); } };
    for (const z of [-55.4, -50, -38.4, -33]) for (const [a, b] of [[-127, -115.6], [-109, -96.6]]) { const m = (a + b) / 2, L = b - a; for (const y of [0.62, 1.72]) { box(m, y, z, L, 0.2, 1.1, MATS.dqCream); box(m, y + 0.11, z, L - 0.1, 0.04, 0.96, MATS.dqRock); for (let x = a + 0.4; x < b; x += y < 1 ? 0.66 : 0.8) plant(x, y + 0.12, z + srange(-0.25, 0.25), srange(0.75, 1.15)); } box(m, 2.86, z, L, 0.08, 0.4, MATS.ylDark); box(m, 2.8, z, L - 0.2, 0.05, 0.22, grow); for (const x of [a + 0.05, m, b - 0.05]) for (const s of [-0.5, 0.5]) box(x, 1.45, z + s, 0.07, 2.9, 0.07, MATS.ylSteel); solid(a, z - 0.55, b, z + 0.55, 0, 2.2, 'crate'); }
    for (let i = 0; i < 70; i++) { const e = i % 2; plant(e ? srange(-129, -93) : (srand() < 0.5 ? -129.5 : -92.6), 0.02, e ? (srand() < 0.5 ? -59.4 : -28.6) : srange(-59, -47), srange(0.9, 1.7)); }
    for (const [x, z] of [[-94.4, -56], [-94.4, -53.4]]) { cyl(x, 0, z, 1, 1, 2.6, MATS.dqTeal, 22); cyl(x, 2.6, z, 1.05, 0.5, 0.4, MATS.ylYel, 22); solid(x - 0.9, z - 0.9, x + 0.9, z + 0.9, 0, 3); } tube(-94.4, 3.6, -44, 0.1, 25, 'z', MATS.dqOrange, 8); }
  desk(-94, -31, -Math.PI / 2, 2); cratesAt([[-128, -44.6, 1.2], [-113, -57.6, 1.1], [-111.6, -30, 1.1]]); addSandbags(-106, -45.2, -103, -44.3); sign(-92.03, 3.9, -44, -Math.PI / 2, '往動力艙', 'MASCHINE', 3); sign(-112, 4.6, -28.05, Math.PI, '水耕溫室', 'GEWÄCHSHAUS', 4); note('leaf', -112, 2.1, -28.05, Math.PI, 1.5, 0.9, [['不要替它們轉向。', 50, 90], ['它們自己會轉回去。', 48, 190]]);
  strip(-112, -52.6, 5.2, 3); strip(-112, -35.6, 5.2, 3); pointLights([[-112, 4.2, -44]], 0xffc8e4, 1.5, 28);

  // ===== 標本庫 =====
  corr([134, -2, 146, 2], 'x'); shell(DQ_SPC, 6.4, [['w', -2, 2], ['n', 160, 166, 3.3]], [['s', 150, 178, 1, 4.8], ['e', -14, -4, 1, 4.8], ['e', 4, 14, 1, 4.8]], { dome: 3.4 });
  { const liq = MATS.dqLiq || (MATS.dqLiq = new THREE.MeshBasicMaterial({ color: 0x0c3a30, transparent: true, opacity: 0.5, depthWrite: false })), flesh = M('dqFlesh', { color: 0x4a6a66, roughness: 0.45, metalness: 0.1 }), pale = M('dqPale', { color: 0x9fb8a4, roughness: 0.5 });
    const tank = (x, z, r, h, k) => { cyl(x, 0, z, r + 0.16, r + 0.1, 0.6, MATS.dqTeal, 26); cyl(x, h, z, r + 0.1, r + 0.16, 0.34, MATS.dqTeal, 26); const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h - 0.6, 26, 1, true), glass); g.position.set(x, 0.6 + (h - 0.6) / 2, z); DECOR.add(g); const q = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.05, r - 0.05, h - 0.9, 26), liq); q.position.set(x, 0.6 + (h - 0.9) / 2, z); DECOR.add(q); cyl(x, h - 0.12, z, r * 0.6, r * 0.6, 0.06, lit, 18); solid(x - r, z - r, x + r, z + r, 0, h); const y = 0.6 + h * 0.42;
      if (k === 0) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, pts = []; for (let j = 0; j <= 6; j++) pts.push(new V3(x + Math.cos(a + j * 0.25) * (0.1 + j * 0.07), y + 0.5 - j * 0.24, z + Math.sin(a + j * 0.25) * (0.1 + j * 0.07))); DECOR.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.06, 6), pale)); }
      if (k === 0) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), pale); b.scale.y = 1.5; b.position.set(x, y + 0.8, z); DECOR.add(b); }
      if (k === 1) for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.2 - i * 0.014, 12, 8), i % 2 ? pale : flesh); b.position.set(x + Math.sin(i * 0.8) * 0.28, y - 0.7 + i * 0.2, z + Math.cos(i * 0.8) * 0.28); DECOR.add(b); }
      if (k === 2) { const pts = []; for (let j = 0; j <= 9; j++) pts.push(new V3(x + Math.sin(j * 0.9) * 0.9, 0.8 + j * 0.36, z + Math.cos(j * 0.9) * 0.9)); for (let j = 0; j < 9; j++) { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(pts[j], pts[j + 1]), 1, 0.66 - j * 0.055, 14), flesh); DECOR.add(m); const s = new THREE.Mesh(new THREE.SphereGeometry(0.67 - j * 0.055, 14, 10), flesh); s.position.copy(pts[j]); DECOR.add(s); const e = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), green); e.position.set(pts[j].x * 1 + Math.sin(j * 0.9) * (0.62 - j * 0.055), pts[j].y, pts[j].z + Math.cos(j * 0.9) * (0.62 - j * 0.055)); DECOR.add(e); } } };
    tank(164, 1, 2.3, 5, 2); let k = 0; for (const z of [-10, 11]) for (const x of [151.5, 156.5, 171.5, 176.5]) tank(x, z, 0.95, 3.4, k++ % 2);
    const jar = [0x6a8a5a, 0x8a7a4a, 0x4a7a7a].map((c, i) => M('dqJar' + i, { color: c, roughness: 0.15, transparent: true, opacity: 0.75 })); for (const [x, ry] of [[149.6, 0], [154.2, 0], [172, 0], [176.6, 0]]) { const g = rfFrame(x, 0, -17.95, ry); for (const y of [0.5, 1.1, 1.7, 2.3]) lb(g, 4, 0.05, 0.42, MATS.ylSteel, 0, y, 0.26); for (const s of [-2, 2]) lb(g, 0.06, 2.5, 0.42, MATS.ylDark, s, 1.25, 0.26); for (let i = 0; i < 36; i++) { const h = 0.2 + (i * 7 % 5) * 0.04, X = -1.8 + (i % 9) * 0.45, Y = [0.53, 1.13, 1.73, 2.33][i / 9 | 0]; ckCyl(g, 0.11, 0.11, h, 'y', jar[i % 3], X, Y + h / 2, 0.26, 10); ckCyl(g, 0.115, 0.115, 0.04, 'y', MATS.ylDark, X, Y + h + 0.02, 0.26, 10); } solid(x - 2, -17.95, x + 2, -17.5, 0, 2.5); }
    for (const [x, z] of [[155, 1], [172.6, -3.4]]) { box(x, 0.9, z, 1.1, 0.08, 2.6, MATS.ylSteel); box(x, 0.45, z, 0.3, 0.9, 1.6, MATS.ylDark); box(x, 0.97, z, 0.9, 0.06, 2.3, MATS.dqCloth); cyl(x, 3.3, z, 0.5, 0.3, 0.2, MATS.dqCream, 18); cyl(x, 3.27, z, 0.42, 0.42, 0.04, lit, 18); line([x, 3.4, z], [x, 6.3, z], 0.04); solid(x - 0.55, z - 1.3, x + 0.55, z + 1.3, 0, 1, 'crate'); } }
  locker(181.8, 0, -Math.PI / 2, 5); desk(158, 17.2, Math.PI, 2); desk(171, 17.2, Math.PI, 2); cratesAt([[147.4, 16, 1.2], [180.4, -15.8, 1.2], [147.4, -6.4, 1.1]]); addSandbags(158, -5.4, 161, -4.5); addSandbags(167.6, 6, 170.6, 6.9);
  sign(146.03, 4.2, 0, Math.PI / 2, '往監聽室', 'HORCHRAUM', 3); sign(163, 4.7, -17.94, 0, '氣閘　海溝', 'GRABEN', 3.6); sign(121.94, 4.2, 0, -Math.PI / 2, '標本庫', 'PROBENLAGER', 3); note('tank', 168.4, 2.2, -17.94, 0, 1.3, 1, [['七號標本', 62, 90], ['切下來三天了，', 50, 180], ['還在動。', 50, 250]]);
  strip(154, 0, 6.4, 3); strip(174, 0, 6.4, 3); pointLights([[164, 5.6, 6]], 0x9fffd8, 1.7, 28);

  // ===== 擴音機房、排水道 =====
  corr([118, -48, 122, -18], 'z'); shell(DQ_AMP, 6.6, [['e', -70, -64, 3.3], ['s', 118, 122]], [['n', 90, 116, 1, 5.2]], { dome: 3.6 });
  { const x = 104, z = -75, horn = (r0, r1, L, zz, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, L, 40, 1, true), m); o.rotation.x = -Math.PI / 2; o.position.set(x, 3.3, zz); o.castShadow = true; DECOR.add(o); }; const hm = M('dqHorn', { color: 0xc05a1e, roughness: 0.4, metalness: 0.45, side: THREE.DoubleSide }); horn(2.9, 1.5, 1.6, z - 2.4, hm); horn(1.5, 0.75, 2, z - 0.6, hm); horn(0.75, 0.5, 2, z + 1.4, hm); const h = rfHoop(DECOR, x, 3.3, z - 3.2, 2.9, 0.1, MATS.ylYel, 40); void h; tube(x, 3.3, z + 3.2, 1.1, 1.8, 'z', MATS.ylDark, 26); for (const zz of [z - 1.6, z + 2.8]) { box(x, 1.1, zz, 2.2, 2.2, 0.5, MATS.dqTeal); } solid(x - 1.6, z - 3.2, x + 1.6, z + 4.2, 0, 4.4);
    const amp = (x, z, ry, n) => { const g = rfFrame(x, 0, z, ry), c = Math.abs(Math.cos(ry)) > 0.5, w = n * 0.65; for (let i = 0; i < n; i++) { const X = (i - (n - 1) / 2) * 1.3; lb(g, 1.26, 2.5, 0.8, i % 2 ? MATS.dqTeal : MATS.ylDark, X, 1.25, 0); for (const y of [0.7, 1.35, 2]) { lb(g, 1.1, 0.46, 0.04, MATS.ylDark, X, y, 0.41); for (let k = 0; k < 4; k++) { ckCyl(g, 0.05, 0.05, 0.22, 'y', amber, X - 0.36 + k * 0.24, y, 0.46, 8); } } } solid(x - (c ? w : 0.42), z - (c ? 0.42 : w), x + (c ? w : 0.42), z + (c ? 0.42 : w), 0, 2.5); };
    amp(95, -62, 0, 4); amp(95, -70, Math.PI, 4); amp(112.6, -61, 0, 4); amp(113, -71.6, Math.PI, 4); amp(86.5, -66, Math.PI / 2, 5); amp(104, -48.6, Math.PI, 6);
    for (const p of [[91, -54], [90, -79], [117, -79], [111, -54.6]]) { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(p[0], 0.08, p[1]), new V3((p[0] + x) / 2 + 1, 0.08, (p[1] - 66) / 2 - 1), new V3(x, 0.08, -69.6), new V3(x, 1.6, -71.4)]), 30, 0.1, 7), MATS.dqOrange); DECOR.add(m); } }
  desk(103, -56, 0, 2); cratesAt([[87.4, -50, 1.2], [121, -82.6, 1.2], [120.6, -52.4, 1.1]]); addSandbags(107.4, -66, 108.3, -63); addSandbags(99.6, -66.4, 100.5, -63.4); sign(120, 4.2, -48.06, Math.PI, '往監聽室', 'HORCHRAUM', 3); sign(104, 5.6, -48.06, Math.PI, '擴音機房', 'VERSTÄRKER', 4.4); sign(120, 4.2, -17.94, 0, '擴音機房', 'VERSTÄRKER', 3); note('amp', 113.6, 2.1, -48.06, Math.PI, 1.5, 0.9, [['一開始是我們放給它聽。', 40, 90], ['後來是它要我們放。', 44, 190]]);
  strip(97, -66, 6.6, 3); strip(112, -66, 6.6, 3); pointLights([[104, 5.4, -62]], 0xffb888, 1.7, 28);

  // ===== 四座氣閘 =====
  for (const [r, a] of [[[-10, -3, 4, 3], 0], [[76, -3, 90, 3], 1], [[122, -70, 136, -64], 0]]) { corr(r, 'x', { H: 3.3 }); const [x1, , x2] = r, cz = (r[1] + r[3]) / 2; for (let i = 0; i < 3; i++) { suit(x1 + 4.5 + i * 1.5, cz - 2.96, 0); } const X = a ? x1 : x2; for (const s of [-1, 1]) { box(X, 1.7, cz + s * 3.3, 1, 3.8, 0.7, MATS.ylYel); box(X + (a ? -0.52 : 0.52), 2.6, cz + s * 3.3, 0.06, 0.5, 0.3, amber); } box(X, 3.55, cz, 1, 0.5, 7.2, MATS.ylYel); }
  { corr([160, -32, 166, -18], 'z', { H: 3.3 }); for (let i = 0; i < 3; i++) suit(160.04, -28 + i * 1.5, Math.PI / 2); for (const s of [-1, 1]) { box(163 + s * 3.3, 1.7, -32, 0.7, 3.8, 1, MATS.ylYel); box(163 + s * 3.3, 2.6, -32.52, 0.3, 0.5, 0.06, amber); } box(163, 3.55, -32, 7.2, 0.5, 1, MATS.ylYel); }

  // ===== 監聽室:球形水聽器陣列、二十二個座位 =====
  shell(DQ_LIS, 6.2, [['w', -3, 3, 3.3], ['n', 118, 122], ['s', 102, 106], ['e', -2, 2]], [['w', -15, -6, 1, 4.6], ['w', 6, 15, 1, 4.6]], { dome: 3.4 });
  { const x = 106, z = -4; cyl(x, 0, z, 2.6, 2.2, 0.8, MATS.dqTeal, 28); const s = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 2), MATS.dqCage || (MATS.dqCage = std({ color: 0xc8772c, metalness: 0.5, roughness: 0.4, wireframe: true }))); s.position.set(x, 3.1, z); DECOR.add(s); const c = new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 16), MATS.ylDark); c.position.set(x, 3.1, z); DECOR.add(c); for (let i = 0; i < 20; i++) { const a = i * 2.4, y = 1 - i / 9.5, r = Math.sqrt(Math.max(0, 1 - y * y)), b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), i % 3 ? MATS.ylSteel : red); b.position.set(x + Math.cos(a) * r * 1.6, 3.1 + y * 1.6, z + Math.sin(a) * r * 1.6); DECOR.add(b); } solid(x - 2.2, z - 2.2, x + 2.2, z + 2.2, 0, 5.2); }
  for (const [x, z, r, n] of [[106, -17.2, 0, 4], [98, -17.2, 0, 3], [113.4, -17.2, 0, 3], [121.2, 7, -Math.PI / 2, 3], [121.2, -7, -Math.PI / 2, 2]]) desk(x, z, r, n); desk(97, 17.2, Math.PI, 3); desk(114.5, 17.2, Math.PI, 3);
  { const wr = rfPaint('dqPrint', 512, 256, c => { c.fillStyle = '#d6d2c0'; c.fillRect(0, 0, 512, 256); c.strokeStyle = '#1c2a3a'; for (let r = 0; r < 6; r++) { c.beginPath(); for (let i = 0; i < 512; i += 2) c.lineTo(i, 24 + r * 42 + Math.sin(i * 0.05 + r) * 14 * Math.sin(i * 0.013) + (srand() - 0.5) * 5); c.stroke(); } }, false, { roughness: 1 }); for (let i = 0; i < 7; i++) face(93.6 + i * 1.25, 3.2 + (i % 2) * 0.5, -17.94, 1.15, 0.6, 0, wr); for (let i = 0; i < 6; i++) face(110.5 + i * 1.3, 3.2 + (i % 2) * 0.55, -17.94, 1.2, 0.62, 0, wr); for (let i = 0; i < 14; i++) { const p = face(92 + srand() * 28, 0.02 + i * 0.0012, -14 + srand() * 28, 0.9, 0.45, srand() * 6, wr, 1, 1, -Math.PI / 2); void p; } }
  addSandbags(99, 3.4, 102, 4.3); addSandbags(110, 2.6, 113, 3.5); addSandbags(94.6, -5, 95.5, -2.4); cratesAt([[91.4, 16.6, 1.2], [109.4, -11, 1.2], [91.4, 4.4, 1.1]]); sign(104, 4.2, 17.94, Math.PI, '發射艙', 'TAUCHBOOT', 3); sign(106, 5.2, -17.94, 0, '第一監聽室', 'HORCHRAUM 1', 4.4); note('sing', 118, 2.2, 17.94, Math.PI, 1.8, 1.1, [['03:05', 70, 90], ['我們全都聽懂了。', 52, 180], ['它只是想回家。', 52, 250]]);
  strip(98, 0, 6.2, 3); strip(114, 0, 6.2, 3); pointLights([[106, 5.4, 8]], 0xb8f0e4, 1.6, 26);

  // ===== 外環通道、發射艙 =====
  corr([102, 18, 106, 30], 'z'); corr([122, -2, 134, 2], 'x', { sides: ['n', 's'], op: [['s', 130, 134]] }); corr([130, 2, 134, 36], 'z', { sides: ['w', 'e', 's'], op: [['w', 30, 36]] });
  shell(DQ_POD, 7.2, [['n', 102, 106], ['e', 30, 36]], [['s', 94, 122, 1, 5.6], ['e', 40, 52, 1, 5.2]], { dome: 3.6 }); pool(DQ_POOL[1], 0.7);
  for (const x of [104.5, 117.5]) { box(x, 3.6, 41.4, 0.5, 7.2, 0.5, MATS.ylYel); box(x, 3.6, 51.6, 0.5, 7.2, 0.5, MATS.ylYel); } for (const z of [43.4, 45.8]) box(111, 6.5, z, 13.6, 0.4, 0.4, MATS.ylYel); solid(104.2, 41.1, 104.8, 41.7, 0, 7); solid(117.2, 41.1, 117.8, 41.7, 0, 7);
  desk(96, 31, 0, 3); locker(114, 30.4, 0, 6); for (let i = 0; i < 5; i++) suit(119.5 + i * 1.4, 30.1, 0); cratesAt([[89.4, 40, 1.2], [90.8, 40, 1.2], [89.4, 41.4, 1.1], [128.8, 52, 1.2], [98, 54.6, 1.2], [127, 42, 1.1]]); addSandbags(98, 37, 101, 37.9); addSandbags(121, 38.6, 124, 39.5); addSandbags(112, 34.4, 115, 35.3); addSandbags(94, 45, 94.9, 48); cyl(100, 0, 52, 0.6, 0.6, 1.6, MATS.dqOrange, 16); cyl(101.5, 0, 52.4, 0.6, 0.6, 1.6, MATS.dqOrange, 16); solid(99.4, 51.4, 102.1, 53, 0, 1.6);
  sign(111, 5.6, 30.06, 0, '發射艙', 'TAUCHBOOTDOCK', 4.4); strip(98, 38, 7.2, 3); strip(122, 38, 7.2, 3); pointLights([[111, 5.6, 37]], 0xffd8a8, 1.7, 28);

  // ===== 海床 =====
  const rockG = [0, 1, 2].map(k => { const g = new THREE.IcosahedronGeometry(1, 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = 1 + 0.2 * Math.sin(x * 3.1 + k * 2) * Math.sin(y * 4.3 + k) + 0.13 * Math.sin(z * 6.7 + x * 5 + k); P.setXYZ(i, x * n, y * n * 0.8, z * n); } g.computeVertexNormals(); return g; });
  const rock = (x, z, s, col = true) => { const m = new THREE.Mesh(rockG[Math.floor(srand() * 3)], MATS.dqRock); m.position.set(x, s * 0.16, z); m.scale.set(s * srange(0.85, 1.25), s * srange(0.6, 1.1), s * srange(0.85, 1.25)); m.rotation.y = srand() * 6; m.castShadow = m.receiveShadow = true; DECOR.add(m); if (col) solid(x - s * 0.78, z - s * 0.78, x + s * 0.78, z + s * 0.78, 0, s * 0.75, 'concrete'); };
  const kelp = (x, z, h) => { for (let k = 0; k < 3; k++) { const g = new THREE.PlaneGeometry(0.34, h, 1, 7), P = g.attributes.position, a = srand() * 6; for (let i = 0; i < P.count; i++) { const y = P.getY(i) / h + 0.5; P.setX(i, P.getX(i) * (1 - y * 0.7) + Math.sin(y * 5 + a) * 0.28 * y); P.setZ(i, Math.cos(y * 4 + a) * 0.24 * y); } g.computeVertexNormals(); const m = new THREE.Mesh(g, MATS.dqKelp); m.position.set(x + (k - 1) * 0.35, h / 2, z + Math.sin(a) * 0.3); m.rotation.y = a; DECOR.add(m); } };
  for (const [x, z, s] of [[10, -14, 2.2], [18, 22, 2.6], [19, 1.2, 1.3], [30, -5.6, 1.6], [31, 9, 1.9], [34, -22, 2.8], [47, 6.4, 1.6], [48, -6.8, 1.4], [52, 22, 2.8], [66, -21, 2.6], [65, 4.6, 1.5], [72, -9, 1.8], [8, 21, 2]]) rock(x, z, s);
  for (let i = 0; i < 190; i++) { const x = srange(-150, 220), z = srange(-128, 100); if (DQ_WALK.some(r => dqIn(r, x, z, 6)) || (x > 84 && z > 58)) continue; rock(x, z, srange(1.5, 5), false); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; const s = srange(24, 40), far = Math.sin(a) > 0.5 && Math.cos(a) > -0.1 ? 1.75 : 1; rock(36 + Math.cos(a) * 232 * far, -20 + Math.sin(a) * 158 * far, s, false); }
  for (let i = 0; i < 90; i++) { const x = srange(4, 76), z = srange(-40, 40); if (Math.abs(z) < 5 && x > 4 && x < 76) continue; if (DQ_BELL.some(b => Math.hypot(b[0] - x, b[1] - z) < 4.5)) continue; kelp(x, z, srange(1.6, 5)); } for (let i = 0; i < 60; i++) { const x = srange(-140, 0), z = (srand() < 0.5 ? -1 : 1) * srange(24, 44); if (!DQ_WALK.some(r => dqIn(r, x, z, 2))) kelp(x, z, srange(2, 6)); }
  // 海纜與導引燈
  for (const [a, b] of [[[4, 0], [24, -14]], [[4, 1], [40, 13]], [[24, -14], [58, -10]], [[40, 13], [76, 1]], [[58, -10], [76, -1]]]) { const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new V3(ckL(a[0], b[0], t), 0.1, ckL(a[1], b[1], t) + Math.sin(t * 9 + a[0]) * 0.8 * Math.sin(t * Math.PI))); } const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.11, 7), MATS.ylDark); m.castShadow = true; DECOR.add(m); }
  for (let x = 10; x < 74; x += 9) for (const z of [-2.6, 2.6]) { cyl(x, 0, z, 0.06, 0.05, 1.2, MATS.ylYel, 8); cyl(x, 1.2, z, 0.1, 0.1, 0.2, amber, 10); }
  // 氣罩:鋼圈、玻璃圓頂、支柱
  for (const [x, z] of DQ_BELL) { const g = rfFrame(x, 0, z), d = new THREE.Mesh(new THREE.SphereGeometry(DQ_BELLR, 28, 12, 0, TAU, 0, Math.PI * 0.42), glass); d.position.y = 1.9; g.add(d); for (const [y, r] of [[2.68, DQ_BELLR * 0.98], [4.4, 1.9]]) { const h = rfHoop(g, 0, y, 0, r, y < 3 ? 0.11 : 0.06, MATS.ylYel, 32); h.rotation.x = Math.PI / 2; } for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.78, c = Math.cos(a) * DQ_BELLR, s = Math.sin(a) * DQ_BELLR; line([x + c, 0, z + s], [x + c * 0.98, 2.7, z + s * 0.98], 0.08, MATS.ylYel); line([x + c * 0.98, 2.7, z + s * 0.98], [x, 5.02, z], 0.05, MATS.ylYel); solid(x + c - 0.12, z + s - 0.12, x + c + 0.12, z + s + 0.12, 0, 2.7); } cyl(x, 4.7, z, 0.3, 0.14, 0.36, lit, 14); }
  // 鯨骨:兩排肋骨跨過通道
  for (let i = 0; i < 8; i++) { const x = 49 + i * 2.2, R = 4.6 - Math.abs(i - 3) * 0.42; for (const s of [-1, 1]) { const pts = []; for (let k = 0; k <= 7; k++) { const a = k / 7 * 2.0; pts.push(new V3(x + k * 0.06, R * Math.cos(a) * 1.05 + 0.55, s * R * Math.sin(a) * 0.96)); } const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.17, 7), MATS.dqBone); m.castShadow = true; DECOR.add(m); solid(x + 0.1, s * R * 0.94 - 0.24, x + 0.7, s * R * 0.94 + 0.24, 0, 2, 'concrete'); } const v = new THREE.Mesh(rockG[0], MATS.dqBone); v.scale.set(0.8, 0.5, 0.42); v.position.set(x, R * 1.05 + 0.6, 0); DECOR.add(v); }
  // 沉船
  ckFishing(38, 0.5, -21.5, 0.5, 13, 1, { roll: 0.34 }); solid(32.4, -25.6, 43.6, -18.4, 0, 2.6, 'crate'); cratesAt([[45.6, -18, 1.2], [26, 4.6, 1.2], [55, 12, 1.2], [12, -6, 1.2]]);
  // 塌掉的隧道
  for (const [x, a] of [[8, 0.2], [70, -0.3]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 7, 20, 1, true, 0, 4.6), hullM); t.rotation.set(0.1, a, Math.PI / 2); t.position.set(x, 0.7, x < 20 ? -20 : 21); t.castShadow = true; DECOR.add(t); solid(x - 3.4, (x < 20 ? -20 : 21) - 2, x + 3.4, (x < 20 ? -20 : 21) + 2, 0, 2.4); }
  // ===== 海溝:斷成兩截的沉艦、熱泉 =====
  for (const [x, z, s] of [[142, -40, 2.4], [152, -56, 1.8], [174, -44, 2.2], [198, -40, 3], [194, -62, 1.9], [170, -78, 1.8], [142, -78, 2.2], [160, -92, 2.6], [190, -94, 2.8], [140, -96, 2.6], [201, -80, 2.2], [178, -56, 1.4], [148, -74, 1.3]]) rock(x, z, s);
  { const cz = -66; for (const [a, b, k] of [[151, 166.4, 0], [173.6, 189, 1]]) { const L = b - a, t = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, L, 30, 1, true), hullM); t.rotation.z = Math.PI / 2; t.position.set((a + b) / 2, 2.2, cz); t.castShadow = true; DECOR.add(t); for (let x = a + 0.1; x <= b; x += 2.5) { const h = rfHoop(DECOR, x, 2.2, cz, 3.7, 0.12, MATS.dqRust, 30); h.rotation.y = Math.PI / 2; } for (const s of [-1, 1]) solid(a, cz + s * 3.5 - 0.45, b, cz + s * 3.5 + 0.45, 0, 4.4); solid(a, cz - 2.4, b, cz + 2.4, 5.5, 0.6); box((a + b) / 2, 5.95, cz, L, 0.14, 1.6, MATS.ylDark); for (const s of [-1, 1]) { tube((a + b) / 2, 3.6, cz + s * 3.1, 0.1, L - 0.4, 'x', MATS.dqOrange, 8); for (let x = a + 2; x < b - 1; x += 4) { box(x, 0.8, cz + s * 2.72, 1.6, 1.6, 0.5, MATS.ylDark); box(x, 1.2, cz + s * 2.45, 0.9, 0.4, 0.05, k ? MATS.dqCream : MATS.dqTeal); } } }
    box(158, 7.4, cz, 6, 3, 1.8, hullM); box(158, 8.95, cz, 6.2, 0.12, 2, MATS.ylDark); cyl(157, 8.9, cz, 0.12, 0.12, 2.6, MATS.ylSteel, 10); cyl(159, 8.9, cz, 0.16, 0.16, 1.8, MATS.ylSteel, 10); for (const s of [-1, 1]) { const f = box(188, 2.2, cz + s * 4.6, 2.4, 0.2, 3.4, MATS.ylDark); f.rotation.y = s * 0.15; } box(188.2, 6.6, cz, 2.6, 3.2, 0.2, MATS.ylDark); face(158, 7.6, cz + 0.93, 3.4, 0.9, 0, rfPaint('dqU', 512, 136, c => { c.clearRect(0, 0, 512, 136); c.fillStyle = '#54686a'; c.fillRect(0, 0, 512, 136); c.fillStyle = '#cfd6cc'; c.font = 'bold 110px sans-serif'; c.fillText('鯡 七號', 60, 108); }, true)); }
  for (const [x, z] of DQ_VENT) { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, m = new THREE.Mesh(rockG[i % 3], MATS.dqRock); m.position.set(x + Math.cos(a) * 0.95, 0.2, z + Math.sin(a) * 0.95); m.scale.set(0.5, 0.35 + (i % 3) * 0.2, 0.5); m.castShadow = true; DECOR.add(m); } cyl(x, 0, z, 0.85, 0.4, 1.1, MATS.dqRust, 14); solid(x - 0.7, z - 0.7, x + 0.7, z + 0.7, 0, 1.1, 'concrete'); }
  for (let i = 0; i < 80; i++) { const x = srange(137, 203), z = srange(-99, -33); if (Math.abs(z + 66) < 6 || DQ_BELL.some(b => Math.hypot(b[0] - x, b[1] - z) < 4.5) || DQ_VENT.some(b => Math.hypot(b[0] - x, b[1] - z) < 3.5)) continue; kelp(x, z, srange(1.6, 4.4)); }
  for (const [a, b] of [[[163, -33], [163, -42]], [[163, -42], [170, -62]], [[170, -62], [150, -72]], [[150, -72], [137, -67]]]) { const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(new V3(ckL(a[0], b[0], t) + Math.sin(t * 8) * 0.7 * Math.sin(t * Math.PI), 0.1, ckL(a[1], b[1], t))); } const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.11, 7), MATS.ylDark); DECOR.add(m); for (const t of [0.3, 0.8]) { const x = ckL(a[0], b[0], t) + 1.6, z = ckL(a[1], b[1], t); cyl(x, 0, z, 0.06, 0.05, 1.2, MATS.ylYel, 8); cyl(x, 1.2, z, 0.1, 0.1, 0.2, amber, 10); } }
}
