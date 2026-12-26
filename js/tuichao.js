'use strict';
// ======================================================================
//  退潮的海底 (屍潮求生第十六章專用,清晨,約 340 × 170 m,繞一圈回到起點)
//   擱淺的海燕號 → 沉船墳場 → 珊瑚礁谷 → 沙瑪爾古城的城門 → 市集大道 → 海神殿 → 鐘塔 → 運送船殘骸
//   → 地下水宮 → 巨獸的肋骨通道 → 它的眼睛前面 → 海燕號旁的高地
//  地面都是 y = 0;每一區都有幾塊 2 m 高的礁石、屋頂、貨物堆,回頭浪來的時候爬上去
//  城區的建築在 gucheng.js;機制 (回頭浪、爛泥、標本、埋在泥裡的感染者、結尾) 在 ebb.js
// ======================================================================
const TC_TOP = 2;
const TC_A = [-164, 38, -96, 78], TC_B = [-164, -14, -92, 38], TC_C = [-160, -76, -98, -24], TC_D = [-88, -76, -66, -32], TC_E = [-62, -64, 4, -44], TC_F = [6, -74, 38, -38], TC_G = [42, -76, 80, -32],
  TC_H = [86, -78, 164, -26], TC_I = [138, -26, 152, 30], TC_J = [84, 30, 164, 76], TC_K = [20, 24, 84, 78], TC_L = [-90, 40, 14, 72];
const TC_WALK = [
  TC_A, TC_B, [-158, -24, -136, -14], TC_C, [-98, -60, -88, -46], TC_D, [-66, -58, -62, -50], TC_E,
  [-48, -76, -42, -64], [-42, -76, -16, -70], [-22, -70, -16, -64], [-40, -44, -34, -32], [-34, -38, -12, -32], [-18, -44, -12, -38],   // 市集的後巷
  [4, -58, 6, -50], TC_F, [38, -58, 42, -50], TC_G, [80, -58, 86, -48], TC_H, TC_I, TC_J, TC_K, [14, 50, 20, 60], TC_L, [-96, 50, -90, 60],
];
// 高處 [x1, z1, x2, z2, 樓梯在哪幾側, 樣子]
const TC_HIGH = [
  [-156, 55, -128, 67, 'es', 'reef'], [-114, 50, -104, 60, 'esw', 'reef'],
  [-150, 6, -138, 14, 'es', 'hull'], [-112, -6, -102, 2, 'wn', 'hull'], [-132, 22, -122, 30, 'nw', 'reef'],
  [-152, -44, -144, -36, 'es', 'reef'], [-122, -54, -112, -46, 'sw', 'reef'], [-110, -36, -102, -30, 'n', 'reef'], [-148, -70, -138, -62, 'es', 'reef'],
  [-84, -73, -75, -65, 's', 'roof'], [-84, -43, -75, -35, 'n', 'roof'],
  [-54, -62.5, -44, -57, 's', 'roof'], [-33, -51, -23, -45.5, 'n', 'roof'], [-13, -62.5, -4, -57, 's', 'roof'],
  [45, -46, 54, -37, 'e', 'roof'], [66, -74, 76, -66, 'ws', 'roof'],
  [92, -42, 102, -33, 'en', 'cargo'], [120, -44, 131, -35, 'en', 'cargo'], [149, -60, 158, -50, 'ws', 'cargo'],
  [142, 62, 152, 70, 'nw', 'reef'], [117, 35, 127, 43, 'sw', 'reef'], [94, 62, 104, 70, 'n', 'reef'],
  [25, 30, 35, 38, 'se', 'reef'], [68, 50, 78, 58, 'sw', 'reef'], [40, 44, 48, 51, 'e', 'reef'],
  [-6, 44, 4, 51, 'sw', 'reef'], [-36, 60, -26, 67, 'n', 'hull'], [-64, 44, -54, 51, 'se', 'reef'], [-84, 60, -75, 67, 'n', 'reef'],
];
const TC_STAGE = [8, -73, 36, -66.4, 1.6];      // 神殿祭壇
const TC_CAT = [138, -22, 141, 28];              // 地下水宮西側的石台 (2 m)
// 爛泥 [x, z, 半徑 x, 半徑 z]:走起來很慢
const TC_MUD = [
  [-112, 30, 13, 7], [-140, 28, 9, 6], [-128, 0, 8, 12], [-154, -6, 9, 7], [-146, -20, 8, 5], [-132, -34, 9, 8], [-134, -58, 8, 8], [-108, -66, 9, 6], [-92, -54, 5, 7], [-76, -54, 7, 8],
  [-38, -56, 8, 5], [-18, -54, 6, 7], [60, -42, 7, 5], [48, -60, 6, 6], [108, -52, 12, 7], [140, -40, 9, 8], [146, 44, 10, 8], [128, 54, 8, 9], [108, 52, 8, 10], [88, 44, 7, 9],
  [58, 40, 10, 8], [56, 66, 9, 6], [30, 56, 8, 8], [6, 60, 8, 7], [-16, 54, 9, 8], [-44, 58, 9, 9], [-70, 56, 7, 9], [-100, 66, 7, 6],
];
// 木棧道 [x1, z1, x2, z2]:鋪在爛泥上,走上去不會慢
const TC_PLANK = [
  [-114, 20, -111, 40], [-129.5, -14, -126.5, 14], [-148, -27, -145, -12], [-134, -43, -131, -25], [-117, -67.5, -98, -64.5], [-98, -54.5, -66, -51.5], [-47, -55.5, 4, -52.5],
  [42, -56.5, 86, -53.5], [96, -54, 122, -51], [138.5, -50, 141.5, -30], [96, 51.5, 156, 54.5], [48, 38.5, 84, 41.5], [48.5, 58, 51.5, 74], [-54, 55.5, 20, 58.5], [-96, 53.5, -62, 56.5],
];
const tcIn = (r, x, z, p = 0) => x > r[0] - p && x < r[2] + p && z > r[1] - p && z < r[3] + p;
const tcTown = (x, z) => x > -62 && x < 5 && z < -31;
// 走到這一帶之前,至少要完成第幾個目標
function tcNeed(x, z) {
  if (z < 30 && x > 84) return tcIn(TC_I, x, z, 1) && z > 2 ? 8 : 6;
  if (x > 14 && z > 20) return 8;
  if (z > 38 && x > -96) return 10;
  if (z < -28 && x > -63) return 3;
  return 0;
}

MAPDEFS.tuichao = {
  name: '退潮的海底', sub: '海底', zmOnly: true, navStep: 2,
  walk: TC_WALK,
  layout: { x0: -176, z0: -90, w: 352, h: 178, sx: [-62, 4, 6, 38, 138, 152], sz: [-76, -26, 30, 78] },
  bounds: { minX: -174, maxX: 174, minZ: -88, maxZ: 86 },
  blockH: (x1, z1, w, h) => tcBlock(x1, z1, w, h),
  sites: { A: { x1: -62, z1: -64, x2: 4, z2: -44, plant: [-28, -54] }, B: { x1: 20, z1: 24, x2: 84, z2: 78, plant: [50, 60] } },
  spawn: { T: { x: -118, z: 70 }, CT: { x: 50, z: 60 } }, hostages: [], hostageRoom: [-118, 70], rescue: { x: 50, z: 60, r: 8 },
  pts: { tsp: [-118, 70], ctsp: [50, 60], A: [-28, -54], B: [50, 60] },
  zmRoute: [[-118, 70], [-120, -6], [-126, -64], [-72, -54], [-28, -54], [22, -69], [62, -46], [124, -64], [146, -10], [104, 54], [50, 71], [-109, 55]],
  zmTruck: { E: [-143, 59.6] },
  zmSpot: { key: [[22, -70.6], [124, -68.4], [50, 74.5]], truck: [-139, 63.5], alarm: [146, -8] },
  zmCoop: { duo: [[-70, -68], [-70, -40]], sync: [[47, -70], [75, -60], [62, -36]] },
  zmCoopTxt: {
    duo: { title: '城門的石閘', hint: '石閘兩邊各有一座絞盤，要兩個人同時轉。各站一個人按 E，一起撐 6 秒。', tag: ['北側絞盤', '南側絞盤'], use: '轉動絞盤', need: 6 },
    sync: { title: '讓大鐘再響一次', hint: '三座絞盤都要有人按 E 拉著鐘繩，累積 20 秒。離開就會停下來！', tag: ['北側鐘繩', '東側鐘繩', '南側鐘繩'], use: '轉動絞盤並顧著' },
  },
  zmGates: [{ r: [-64.4, -58, -63.6, -50, 4.6], at: 3, mat: 'gcGate' }, { r: [82.6, -58, 83.4, -48, 4.2], at: 6, mat: 'gcGate' }, { r: [138, 2, 152, 2.8, 6], at: 8, mat: 'gcGate' }, { r: [16, 50, 18, 60, 3.2], at: 10, rubble: 1 }, { r: [-94, 50, -92, 60, 3.2], at: 10, rubble: 1 }],
  zmSpawnBlock: n => tcSpawnBlock(n),
  zmLocked: (x, z) => !(tcTown(x, z) && z > -65),
  zmBarrels: [
    [-102, 72], [-158, 42], [-160, 20], [-100, 14], [-96, -10], [-140, -8], [-158, -30], [-102, -72], [-86, -58], [-70, -74], [-58, -46], [-40, -62], [-20, -46], [2, -62], [-30, -74], [-16, -34], [9, -40], [36.8, -44],
    [44, -74], [78, -34], [90, -46], [116, -30], [144, -30], [160, -74], [150, -20], [140, 24], [160, 34], [132, 74], [88, 34], [82, 30], [24, 70], [10, 44], [-22, 70], [-46, 42], [-88, 42],
  ],
  zmLore: [
    { p: [-136, 34], r: 8, t: [['江予', '昨天晚上，這裡的水有四十公尺深。'], ['岑', '它吸了一口氣。它什麼時候吐氣，我們就只有那麼多時間。']] },
    { p: [-146, -18], r: 8, t: [['岑', '泥在冒泡的地方不要靠近。下面有東西，它們也在等水回來。']] },
    { p: [-92, -53], r: 7, t: [['江予', '城牆……這裡以前是一座城？'], ['岑', '你看石頭。這是沙漠的砂岩，不是海邊的東西。這座城叫沙瑪爾，至少沉了三千年。']] },
    { p: [-50, -54], r: 7, t: [['岑', '這裡是市集。香料、油、陶罐……攤位都還在，像是一個晚上就沉下去了。']] },
    { p: [-4, -54], r: 7, t: [['江予', '好大的門……門框上的藍磚還會發亮。'], ['岑', '海神殿。他們拜的那位，我們應該見過了。']] },
    { p: [44, -54], r: 7, t: [['岑', '鐘上刻了一圈字。排列的方式……跟監聽站錄到的歌一模一樣。這不是報時用的鐘，是用來叫它的。']] },
    { p: [96, -53], r: 8, t: [['江予', '這艘船還很新，不是跟著古城一起沉的。船身上寫著「汐聲計畫」。']] },
    { p: [145, 20], r: 7, t: [['岑', '牠們一直跟著我們……不對，牠們跟著的是這個罐子。放下來，牠們就會圍過去。']] },
    { p: [126, 53], r: 8, t: [['江予', '這些是……肋骨？'], ['岑', '很久以前就死在這裡的另一隻。它是來這裡找同伴的。']] },
    { p: [76, 46], r: 8, t: [['江予', '它在看我們。'], ['岑', '它沒有在看我們。它在看你手上的東西。']] },
    { p: [-20, 57], r: 8, t: [['海燕號', '地平線上有一條白線……很長的一條。你們還要多久？']] },
  ],
  zmCinePan: [[-104, 9, 76], [-114, 6.4, 74], [-140, 3.2, 52], [-128, 1.6, 40]],
  noDecor: () => true, noWallDecal: () => true, noCity: true, noMount: true,
  theme: { tex: { wall: 'wall_plaster', wall2: 'wall_brick', ground: 'ground_sand', concrete: 'concrete', crate: 'crate', container: 'container' },
    albedo: { wall: 0.4, wall2: 0.36, concrete: 0.38, ground: 0.3 }, sun: 0xffc896, sunI: 1.9, hemi: [0x9db6cc, 0x5c5548, 0.74], fog: 0x9aa0a0, fogD: 0.0062, sunDir: [0.82, 0.36, 0.3],
    sky: { zen: [0.2, 0.3, 0.42], hor: [0.8, 0.7, 0.6], gnd: [0.36, 0.35, 0.33], glow: [1, 0.7, 0.42], glowI: 0.5, cld: [0.46, 0.5, 0.56], cldLit: [1, 0.82, 0.64], cldK: 0.8 } },
  build: buildTuichao,
};

// 第十六章:海不見了。它吸了一口氣,在吐出來之前,把被切走的那一塊還給它
const ZM_CHAPTER_16 = {
  map: 'tuichao', atmos: 'map', cineT: 'sea', near: true, gate: true, shock: true, hot: false, parked: true, bruteAt: 6, ease: 0.84, next: null, tbc: true,
  tag: '第十六章', name: '大退潮', start: '擱淺的海燕號', end: ['truck', '海燕號'], win: '海回來了',
  route: [['cp', '沉船墳場'], ['cp', '珊瑚礁谷'], ['duo', '沙瑪爾城門'], ['switch', '市集大道'], ['key', '海神殿'], ['sync', '鐘塔'], ['key', '運送船殘骸'], ['alarm', '地下水宮'], ['cp', '肋骨通道'], ['key', '它的眼睛前面'], ['cp', '海燕號旁的高地']],
  open: [['海燕號', '所有的船鐘響了一聲，然後……水就不見了。我們整艘船坐在海底。'], ['江予', '一點水都沒有。這是我第一次看見海的底部。'], ['岑', '不是退潮。是它吸了一口氣。']],
  story: [null,
    { goal: '往北走，到沉船墳場', done: ['沉船墳場', '鐘聲響起就是浪要來了。爬到礁石、屋頂或船殼上，低處的東西都會被沖走。', '#ffd9a0'],
      talk: [['岑', '日誌上說，他們切下來的那一塊分成兩半。一半在監聽站，另一半裝上運送船，要送回岸上。'], ['江予', '那艘船沒有到岸。'], ['岑', '它沉在一座古城旁邊。它不是在攻擊我們，它一直在找那一塊。']] },
    { goal: '穿過珊瑚礁谷', done: ['珊瑚礁谷', '爛泥會讓人變慢，走木棧道和礁石比較快。冒泡的泥裡，有東西在等。'],
      talk: [['江予', '這些珊瑚……全都朝著同一個方向長。'], ['岑', '朝著它。往東走，那後面有一座城。']] },
    { goal: '到古城的城門，兩個人一起把石閘升起來', done: ['石閘升起來了', '城門後面，是一座沉在海底三千年的沙漠古城。', '#9fe86a'],
      talk: [['江予', '柱子、拱門、神塔……一座沙漠裡的城，怎麼會在海底？'], ['岑', '打撈隊來過，他們在柱子上掛了燈。把燈接回來，就看得到路。']] },
    { goal: '在市集大道同時合上打撈隊留下的三個開關', done: ['大道的燈亮了', '大道盡頭就是海神殿。打撈隊的東西都放在那裡。', '#a6d8ff'],
      talk: [['岑', '三千年來，這條街第一次有光。'], ['江予', '……牠們也看見了。快進神殿！']] },
    { goal: '進海神殿，到祭壇上找打撈隊的海圖', act: '拿起海圖', done: ['打撈隊的海圖', '「運送船在鐘塔東邊。別敲鐘，它聽得見。」', '#ffb06a'],
      talk: [['岑', '看祭壇後面的浮雕。三千年前就有人從它身上切下一塊，用駱駝載走……往沙漠裡走。'], ['江予', '往東的石門鎖住了，機關接在鐘塔上。看來一定得敲鐘。']] },
    { goal: '到鐘塔，同時轉動三座絞盤，讓大鐘再響一次', done: ['鐘響了', '東邊的石門打開了。很遠的地方，有個很低的聲音回答了鐘聲。', '#9fe86a'],
      talk: [['岑', '它回答了。'], ['江予', '運送船就在石門後面，快走！']] },
    { goal: '到運送船的貨艙，找到標本', act: '抱起標本', done: ['找到標本了', '抱著它的人不能開槍，感染者會追著它跑。按 E 放下，附近的感染者就會圍過去發呆。', '#7ff0dc'],
      talk: [['江予', '它在跳……這一塊還是活的。'], ['岑', '牠們身上都有它的一小部分，所以才會跟著聲音走。現在，牠們會跟著你。'], ['江予', '從地下水宮往南，它就擱淺在海溝旁邊。']] },
    { goal: '帶著標本進地下水宮，啟動打撈隊的泵浦升起石閘', act: '啟動泵浦', on: ['泵浦啟動了！', '石閘 {s} 秒後升起 — 把標本放下來，可以引開牠們'], off: ['水宮的石閘升起來了', '{next}'],
      offTalk: [['岑', '帶上標本，別把它留在這裡。'], ['江予', '前面有光。是出口！']] },
    { goal: '帶著標本，穿過巨大的肋骨', done: ['肋骨通道', '再往西，就是它。', '#7ff0dc'],
      talk: [['江予', '它好大……整片岸邊都是它。'], ['岑', '傷口就在眼睛旁邊。拿過去，慢慢的，不要跑。']] },
    { goal: '把標本帶到它的眼睛前面，還給它', act: '把標本還給它', done: ['它不唱了', '附近的感染者全都停了下來。可是水要回來了，趕快回海燕號！', '#ffe6a0'],
      talk: [['岑', '……它閉上眼睛了。'], ['江予', '你聽。什麼聲音都沒有。'], ['海燕號', '地平線上有東西！白色的，一整條！它要吐氣了，快回來！']] },
    { goal: '沿著海溝往西，趕回海燕號旁的高地', done: ['看到海燕號了', '到船邊按下起錨機，守到水把船浮起來。'],
      talk: [['海燕號', '看到你們了！引擎沒壞，只差水。'], ['岑', '還沒聽見安靜的那些，全都往這裡來了。撐到水來就好。']] },
    { goal: '到海燕號旁邊啟動起錨機，守到水把船浮起來', act: '啟動起錨機' },
  ],
  truckTxt: { name: '海燕號', come: '海燕號快浮起來了…', on: ['起錨機啟動了!', '{s} 秒後水會漲到船邊 — 守住高地，牠們全都過來了!'], hold: '海水正在漲回來 {s} 秒 — 守住海燕號!',
    board: '海燕號浮起來了!所有活著的隊友快上船', ready: ['海燕號浮起來了!', '走到船邊就會上船，或按 E — 大浪 30 秒後就到'], outro: '牠們停了下來，一個接一個，安靜地走進海裡。水漫過神塔的階梯，海又變回海。' },
  cine: ['05:12　海面上每一艘船的鐘，同時響了一聲。天亮的時候，海不見了。', '「水呢？」「……它吸了一口氣。」'],
  intro: '海退光了，露出沉船和一座沉了三千年的沙漠古城。聽見鐘聲就往高處爬，找到被偷走的那一塊，在大浪回來之前還給它。',
};

// ---- 不能走的格子:泥堤 (外觀在 buildTuichao 的地面網格),這裡只放碰撞 ----
function tcBlock(x1, z1, w, h) { BLOCK_Y = -60; boxes.push({ min: { x: x1, y: -1, z: z1 }, max: { x: x1 + w, y: 5, z: z1 + h }, mat: 'dirt' }); return 0.05; }

function tcMats() {
  ylMats(); extraMats(); containerMats();
  const M = (k, o) => MATS[k] || (MATS[k] = std(o));
  M('ylSteel', { color: 0x77827f, metalness: 0.6, roughness: 0.45 }); M('ylDark', { color: 0x23282a, metalness: 0.4, roughness: 0.7 }); M('ylWood', { color: 0x5b432e, roughness: 0.85 });
  M('tcRust', { color: 0x6a3e26, roughness: 0.9, metalness: 0.25 }); M('tcTile', { color: 0x7a4634, roughness: 0.8 }); M('tcWeed', { color: 0x39451f, roughness: 0.55, side: THREE.DoubleSide });
  if (!MATS.tcWood) MATS.tcWood = rfPaint('tcWoodP', 256, 256, c => { c.fillStyle = '#7a6b56'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 420; i++) { c.fillStyle = ['#94846a60', '#4c413260', '#5c604860', '#a8997c40'][i & 3]; c.fillRect(srand() * 256, srand() * 256, 30 + srand() * 180, 1 + srand() * 3); } for (let i = 0; i < 12; i++) { c.fillStyle = '#2c241ab0'; c.beginPath(); c.ellipse(srand() * 256, srand() * 256, 3 + srand() * 6, 2 + srand() * 2, 0, 0, TAU); c.fill(); } }, false, { roughness: 0.85 });
  if (!MATS.tcStone) MATS.tcStone = rfPaint('tcStoneQ', 256, 256, c => { c.fillStyle = '#7e7b6c'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 700; i++) { c.fillStyle = ['#97937f50', '#4e4c4050', '#4a553c60', '#b0ac9640'][i & 3]; c.beginPath(); c.ellipse(srand() * 256, srand() * 256, 2 + srand() * 16, 1 + srand() * 7, srand() * 3, 0, TAU); c.fill(); } for (let i = 0; i < 26; i++) { c.fillStyle = '#2a301c70'; c.fillRect(srand() * 256, srand() * 120, 2 + srand() * 5, 40 + srand() * 120); } }, false, { roughness: 0.92 });
  if (!MATS.tcCoralA) { const t = rfPaint('tcCoralT', 256, 256, c => { c.fillStyle = '#c8c4bc'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { c.fillStyle = i % 3 ? '#6a645c70' : '#ffffff70'; c.beginPath(); c.arc(srand() * 256, srand() * 256, 0.8 + srand() * 3, 0, TAU); c.fill(); } }).map; for (const [k, v] of [['A', 0xc8704a], ['B', 0xa88a50], ['C', 0x9c5684], ['D', 0xc4b28c]]) M('tcCoral' + k, { color: v, map: t, bumpMap: t, bumpScale: 0.02, roughness: 0.95 }); }
  const ph = (k, id, col, tint, o = {}) => { if (MATS[k]) return MATS[k]; const m = MATS[k] = std(Object.assign({ color: col, roughness: 0.95 }, o)); if (location.protocol !== 'file:') PH.loadSet(id).then(ok => { if (!ok) return; m.map = PH.t(id, 'diff'); m.normalMap = PH.t(id, 'nor'); m.color.set(tint).convertSRGBToLinear(); m.needsUpdate = true; }); return m; };
  ph('tcGround', 'brown_mud_02', 0x7a6f5c, 0xe6e0d0, { vertexColors: true, roughness: 0.62 });
  if (!MATS.tcRock) {   // 礁岩:灰褐色、滿是孔洞的石灰岩,底部長藻
    const m = MATS.tcRock = rfPaint('tcRockP', 512, 512, c => { c.fillStyle = '#77705f'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 900; i++) { c.fillStyle = ['#8c846e50', '#5e584a50', '#6c705850', '#9a917a40'][i & 3]; c.beginPath(); c.ellipse(srand() * 512, srand() * 512, 6 + srand() * 34, 4 + srand() * 18, srand() * 3, 0, TAU); c.fill(); } for (let i = 0; i < 1100; i++) { const x = srand() * 512, y = srand() * 512, r = 0.6 + Math.pow(srand(), 5) * 6; c.fillStyle = '#a89e8430'; c.beginPath(); c.arc(x - 1, y - 1.5, r * 1.25, 0, TAU); c.fill(); c.fillStyle = '#2c282080'; c.beginPath(); c.ellipse(x, y, r, r * 0.6, srand() * 3, 0, TAU); c.fill(); } }, false, { roughness: 0.92 }); m.color.setHex(0x9c9484).convertSRGBToLinear();
    if (location.protocol !== 'file:') PH.loadSet('brown_mud_02').then(ok => { if (!ok) return; m.normalMap = PH.t('brown_mud_02', 'nor'); m.needsUpdate = true; });
  }
  MATS.tcBone = MATS.tcBone || rfPaint('tcBoneP', 512, 256, c => { c.fillStyle = '#9d9279'; c.fillRect(0, 0, 512, 256); for (let i = 0; i < 700; i++) { c.fillStyle = ['#b8ac9040', '#6e654f50', '#59604650', '#80755c50'][i & 3]; c.fillRect(srand() * 512, srand() * 256, 20 + srand() * 120, 1 + srand() * 5); } for (let i = 0; i < 260; i++) { c.fillStyle = '#3a342880'; c.beginPath(); c.ellipse(srand() * 512, srand() * 256, 2 + srand() * 7, 1 + srand() * 2.4, 0, 0, TAU); c.fill(); } }, false, { roughness: 0.85 });
}

function buildTuichao() {
  BLOCK_Y = 0; tcMats(); gcMats(); const M = MATS, R = ckRnd(1616), rr = (a, b) => a + R() * (b - a);
  const lit = M.tcLit || (M.tcLit = new THREE.MeshBasicMaterial({ color: 0xffdca0 }));
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const box = (x, y, z, w, h, d, m) => { const o = new THREE.Mesh(unit, m); o.scale.set(w, h, d); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const cyl = (x, y, z, r0, r1, h, m, seg = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const line = (a, b, r, m = M.ylDark) => rod(DECOR, new V3(...a), new V3(...b), r, m);
  const solid = (x1, z1, x2, z2, y, h, m = 'metal') => boxes.push({ min: { x: x1, y, z: z1 }, max: { x: x2, y: y + h, z: z2 }, mat: m });
  const face = (x, y, z, w, h, ry, m, u = 1, v = 1) => { const p = rfFace(DECOR, x, y, z, w, h, m, u, v); p.rotation.set(0, ry, 0); p.receiveShadow = true; return p; };
  const speck = (c, n, a, b, W = 512, H = 512) => { for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(srand() * W, srand() * H, 1 + srand() * 4, 1 + srand() * 3); } };
  // 牆腳的藻類、藤壺與水漬
  const sea = (c, W, H, k = 1) => {
    const g = c.createLinearGradient(0, H * 0.25, 0, H); g.addColorStop(0, '#2c3a2400'); g.addColorStop(0.6, '#34422ca0'); g.addColorStop(1, '#241f16f0'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 60 * k; i++) { const x = srand() * W, l = 30 + srand() * H * 0.5; c.fillStyle = i % 3 ? '#26301c60' : '#8a8a6a30'; c.fillRect(x, srand() * H * 0.5, 2 + srand() * 7, l); }
    for (let i = 0; i < 190 * k; i++) { const x = srand() * W, y = H * (0.5 + 0.5 * Math.pow(srand(), 0.4)), r = 0.9 + srand() * 2.3; c.fillStyle = '#a8a18c90'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.fillStyle = '#3a362c'; c.beginPath(); c.arc(x, y, r * 0.4, 0, TAU); c.fill(); }
  };

  // ===== 地面:可以走的地方是平的,外圍慢慢堆成泥堤,再遠是高低起伏的海床 =====
  {
    const X0 = -240, Z0 = -160, NX = 240, NZ = 160, S = 2, P = new Float32Array((NX + 1) * (NZ + 1) * 3), C = new Float32Array(P.length), U = new Float32Array((NX + 1) * (NZ + 1) * 2), I = [];
    const ns = (x, z) => Math.sin(x * 0.13 + Math.sin(z * 0.11) * 1.7) * Math.cos(z * 0.17 + Math.sin(x * 0.07) * 1.3), n2 = (x, z) => Math.sin(x * 0.41 + z * 0.23) * Math.sin(z * 0.53 - x * 0.19);
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const x = X0 + i * S, z = Z0 + j * S, k = j * (NX + 1) + i; let d = 1e9; for (const r of TC_WALK) d = Math.min(d, Math.hypot(Math.max(0, r[0] - x, x - r[2]), Math.max(0, r[1] - z, z - r[3])));
      const deep = z > 78 ? sst(80, 120, z) * 9 : 0, h = d <= 0 ? 0 : sst(0, 5, d) * (2.5 + ns(x, z) * 0.9 + n2(x, z) * 0.35) * (1 - 0.55 * sst(9, 34, d)) - deep; P.set([x, h, z], k * 3); U.set([x / 5, z / 5], k * 2);
      const q = 0.72 + 0.16 * ns(x * 1.7, z * 1.4) + 0.08 * n2(x * 2.3, z * 2.1) + (d > 0 ? 0.06 : 0), w = 0.5 + 0.5 * ns(x * 0.6 + 40, z * 0.7); const T = sst(-24, -34, z) * sst(-96, -86, x) * sst(92, 84, x); C.set([q * (0.86 + 0.08 * w) * (1 + 0.75 * T), q * 0.84 * (1 + 0.55 * T), q * (0.74 + 0.1 * (1 - w)) * (1 + 0.2 * T)], k * 3);
      if (i < NX && j < NZ) I.push(k, k + NX + 1, k + 1, k + 1, k + NX + 1, k + NX + 2);
    }
    const G0 = new THREE.BufferGeometry(); G0.setAttribute('position', new THREE.BufferAttribute(P, 3)); G0.setAttribute('uv', new THREE.BufferAttribute(U, 2)); G0.setAttribute('color', new THREE.BufferAttribute(C, 3)); G0.setIndex(I); G0.computeVertexNormals();
    const m = new THREE.Mesh(G0, M.tcGround); m.receiveShadow = true; m.renderOrder = -2; m.userData.tcGround = 1; scene.add(m);
    const far = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2), M.tcFar || (M.tcFar = std({ color: 0x6e6757, roughness: 0.8 }))); far.position.y = -1.6; scene.add(far);
  }
  // 爛泥與潮池:又黑又亮
  {
    const mk = (key, core, rim) => M[key] || (() => { const c = makeCanvas(256, 256), g = c.getContext('2d'), im = g.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const dx = x / 128 - 1, dy = y / 128 - 1, a = Math.atan2(dy, dx), r = Math.hypot(dx, dy) * (1.08 + 0.09 * Math.sin(a * 5 + 1) + 0.05 * Math.sin(a * 11)), k = clamp((0.98 - r) / 0.2, 0, 1), n = Math.sin(x * 0.21 + Math.sin(y * 0.13) * 2) * Math.sin(y * 0.19) * 10, i = (y * 256 + x) * 4; for (let q = 0; q < 3; q++) im.data[i + q] = rim[q] + (core[q] - rim[q]) * k + n; im.data[i + 3] = 235 * k; } g.putImageData(im, 0, 0); return M[key] = std({ map: canvasTex(c, { srgb: true, repeat: false }), transparent: true, depthWrite: false, roughness: 0.16, metalness: 0.05, envMapIntensity: 1.1, polygonOffset: true, polygonOffsetFactor: -2 }); })();
    const mud = mk('tcMud', [54, 46, 35], [92, 80, 62]), pool = mk('tcPool', [46, 66, 66], [84, 84, 70]);
    for (const [x, z, a, b] of TC_MUD) { const p = face(x, 0.012, z, a * 2.16, b * 2.16, 0, mud); p.rotation.set(-Math.PI / 2, 0, 0); p.renderOrder = 1; for (let i = 0; i < 7; i++) { const t = rr(0, TAU), q = rr(0.2, 0.75), s = rr(0.16, 0.5), o = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 5, 0, TAU, 0, Math.PI / 2), M.tcMudB || (M.tcMudB = std({ color: 0x3a3226, roughness: 0.2 }))); o.scale.y = 0.24; o.position.set(x + Math.cos(t) * a * q, 0, z + Math.sin(t) * b * q); DECOR.add(o); } }
    for (let i = 0; i < 70; i++) { const w = pick2(TC_WALK), x = rr(w[0], w[2]), z = rr(w[1], w[3]); if (tcIn(TC_F, x, z, 3) || tcIn(TC_I, x, z, 3)) continue; const p = face(x, 0.008, z, rr(2, 6), rr(1.6, 4.5), 0, pool); p.rotation.set(-Math.PI / 2, 0, rr(0, 3)); }
  }
  function pick2(L) { let t = 0; for (const r of L) t += (r[2] - r[0]) * (r[3] - r[1]); t *= R(); for (const r of L) { t -= (r[2] - r[0]) * (r[3] - r[1]); if (t <= 0) return r; } return L[0]; }
  // 木棧道
  for (const [x1, z1, x2, z2] of TC_PLANK) { const ax = x2 - x1 > z2 - z1, L = ax ? x2 - x1 : z2 - z1, W = ax ? z2 - z1 : x2 - x1; for (let q = 0.2; q < L; q += 0.44) { const o = box(ax ? x1 + q : (x1 + x2) / 2 + rr(-0.12, 0.12), 0.055, ax ? (z1 + z2) / 2 + rr(-0.12, 0.12) : z1 + q, ax ? 0.36 : W - rr(0, 0.5), 0.06, ax ? W - rr(0, 0.5) : 0.36, M.tcWood); o.rotation.y = rr(-0.035, 0.035); o.castShadow = false; } }

  // ===== 高處:礁石、屋頂、翻覆的船殼、貨物堆 =====
  const rockBox = (x1, z1, x2, z2, h, m = M.tcRock, amp = 0.34) => {
    const w = x2 - x1, d = z2 - z1, g = new THREE.BoxGeometry(w, h, d, Math.max(2, Math.round(w / 1.1)), Math.max(1, Math.round(h / 0.6)), Math.max(2, Math.round(d / 1.1))), P = g.attributes.position, U = g.attributes.uv, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) { const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i), wx = X + x1, wz = Z + z1, up = (Y + h / 2) / h, a = Math.sin(wx * 2.3 + Y * 3.1) * Math.cos(wz * 2.7 - Y * 1.7), k = amp * (0.5 + 0.5 * a) + (1 - up) * 0.35, ex = Math.abs(X) / (w / 2), ez = Math.abs(Z) / (d / 2); U.setXY(i, (Math.abs(N.getX(i)) > 0.5 ? wz : wx) / 4, (Math.abs(N.getY(i)) > 0.5 ? wz : Y) / 4); P.setXYZ(i, X + (ex > 0.98 ? Math.sign(X) * k : 0), up > 0.98 ? Y - (ex > 0.98 || ez > 0.98 ? 0.1 + 0.08 * a : 0) : Y, Z + (ez > 0.98 ? Math.sign(Z) * k : 0)); }
    g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.position.set((x1 + x2) / 2, h / 2, (z1 + z2) / 2); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o;
  };
  const cargoM = rfPaint('tcCargo', 512, 512, c => { c.fillStyle = '#6a5b45'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#75664e' : '#5f513c'; c.fillRect(0, i * 64 + 2, 512, 60); } c.fillStyle = '#3c3428'; for (const q of [0, 246, 500]) c.fillRect(q, 0, 12, 512); speck(c, 9000, '#d0c4a02c', '#1a161040'); c.fillStyle = '#1c2c30b0'; c.font = 'bold 54px sans-serif'; c.fillText('汐聲計畫', 40, 180); c.font = 'bold 34px sans-serif'; c.fillText('LIVE · 勿倒置', 40, 232); sea(c, 512, 512, 0.5); }, false, { roughness: 0.85 });
  const RS = 0.4, RD = 0.8;
  const slabBox = (x1, z1, x2, z2, h, kind) => {
    if (kind === 'reef') return rockBox(x1, z1, x2, z2, h);
    if (kind === 'roof') { gcBox(x1, 0, z1, x2, h, z2, MATS.gcSand); if (h === TC_TOP) { gcBox(x1 - 0.08, h - 0.3, z1 - 0.08, x2 + 0.08, h - 0.02, z2 + 0.08, MATS.gcTrim); } return; }
    const m = kind === 'cargo' ? cargoM : M.tcHull || (M.tcHull = ckPaint(0x5a3a30, 0.2, 0.75, 1)), w = x2 - x1, d = z2 - z1, g = new THREE.BoxGeometry(w, h, d), U = g.attributes.uv; for (let i = 0; i < 24; i++) { const f = i >> 2; U.setXY(i, U.getX(i) * (f < 2 ? d : w) / 4, U.getY(i) * (f === 2 || f === 3 ? d : h) / 4); }
    const o = new THREE.Mesh(g, m); o.position.set((x1 + x2) / 2, h / 2, (z1 + z2) / 2); o.castShadow = o.receiveShadow = true; DECOR.add(o); const t = face((x1 + x2) / 2, h + 0.008, (z1 + z2) / 2, w, d, 0, kind === 'cargo' ? M.tcWood : M.tcHull, w / 4, d / 4); t.rotation.set(-Math.PI / 2, 0, 0); return o;
  };
  const stairs = (r, side, at, wid, kind, top = TC_TOP) => {   // 從高處往外、每階低 0.4 m
    const n = Math.round(top / RS) - 1; for (let i = 0; i < n; i++) { const h = top - RS * (i + 1), a = i * RD, b = a + RD; let q;
      if (side === 'e') q = [r[2] + a, at - wid / 2, r[2] + b, at + wid / 2]; else if (side === 'w') q = [r[0] - b, at - wid / 2, r[0] - a, at + wid / 2]; else if (side === 's') q = [at - wid / 2, r[3] + a, at + wid / 2, r[3] + b]; else q = [at - wid / 2, r[1] - b, at + wid / 2, r[1] - a];
      solid(q[0], q[1], q[2], q[3], 0, h, kind === 'cargo' || kind === 'hull' ? 'crate' : 'concrete'); slabBox(q[0], q[1], q[2], q[3], h, kind); }
  };
  for (const r of TC_HIGH) {
    const [x1, z1, x2, z2, sd, kind] = r; solid(x1, z1, x2, z2, 0, TC_TOP, kind === 'cargo' || kind === 'hull' ? 'crate' : 'concrete'); slabBox(x1, z1, x2, z2, TC_TOP, kind);
    for (const s of sd) stairs(r, s, s === 'e' || s === 'w' ? (z1 + z2) / 2 : (x1 + x2) / 2, Math.min(5, (s === 'e' || s === 'w' ? z2 - z1 : x2 - x1) - 1.2), kind);
    if (kind === 'roof') { for (const s of 'nesw') { if (sd.includes(s)) continue; const a = s === 'n' || s === 's'; box(a ? (x1 + x2) / 2 : s === 'e' ? x2 - 0.12 : x1 + 0.12, TC_TOP + 0.3, a ? (s === 's' ? z2 - 0.12 : z1 + 0.12) : (z1 + z2) / 2, a ? x2 - x1 : 0.24, 0.6, a ? 0.24 : z2 - z1, M.gcTrim); } const cx = x1 + 1.6, cz = sd.includes('n') ? z2 - 1.4 : z1 + 1.4; cyl(cx, TC_TOP, cz, 0.42, 0.62, 1.1, M.gcTrim, 20); cyl(cx, TC_TOP + 1.05, cz, 0.5, 0.5, 0.06, M.gcDark, 20); solid(cx - 0.6, cz - 0.6, cx + 0.6, cz + 0.6, TC_TOP, 1.1); }
    if (kind === 'cargo') { for (const [u, v] of [[0.16, 0.2], [0.84, 0.82]]) { const cx = ckL(x1, x2, u), cz = ckL(z1, z2, v), o = box(cx, TC_TOP + 0.5, cz, 1.3, 1, 1.1, cargoM); o.rotation.y = 0.1; solid(cx - 0.65, cz - 0.55, cx + 0.65, cz + 0.55, TC_TOP, 1, 'crate'); } }
    if (kind === 'hull') { const g = campaignGroup(DECOR, (x1 + x2) / 2, 0, (z1 + z2) / 2); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry((z2 - z1) / 2, (z2 - z1) / 2 * 0.94, 1.4, 20, 1, false, 0, Math.PI), M.tcHull); b.scale.y = 1.5; b.rotation.y = s > 0 ? 0 : Math.PI; b.position.set(s * (x2 - x1) / 2, 0.95, 0); if (!(sd.includes(s > 0 ? 'e' : 'w'))) g.add(b); } for (let q = -0.4; q <= 0.41; q += 0.2) lb(g, x2 - x1, 0.05, 0.12, M.tcRust, 0, TC_TOP + 0.03, q * (z2 - z1)); }
  }

  // ===== 礁岩、珊瑚、海草 (沿著泥堤與高處周圍) =====
  const inst = (geo, mat, L, sh = true) => { if (!L.length) return; if (!geo.attributes.color) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3)); const m = new THREE.InstancedMesh(geo, mat, L.length), o = new THREE.Object3D(); L.forEach((q, i) => { o.position.set(q[0], q[1], q[2]); o.rotation.set(q[6] || 0, q[3], q[7] || 0); o.scale.set(q[4], q[5], q[8] || q[4]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = sh; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const rockG = (() => { const g = new THREE.SphereGeometry(1, 18, 12), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + 0.17 * Math.sin(x * 4.1 + y * 2) + 0.13 * Math.sin(z * 5.3 - y * 3) + 0.06 * Math.sin(x * 11 + z * 9); P.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; })();
  const edge = [], walkable = (x, z, p = 0) => TC_WALK.some(r => tcIn(r, x, z, p));
  for (const r of TC_WALK) { const [x1, z1, x2, z2] = r, L = 2 * (x2 - x1 + z2 - z1); for (let q = 0; q < L; q += 2.1) { let x, z; const w = x2 - x1, d = z2 - z1; if (q < w) { x = x1 + q; z = z1 - 1.3; } else if (q < w + d) { x = x2 + 1.3; z = z1 + q - w; } else if (q < 2 * w + d) { x = x2 - (q - w - d); z = z2 + 1.3; } else { x = x1 - 1.3; z = z2 - (q - 2 * w - d); } if (walkable(x, z, 0.9) || tcIn(TC_F, x, z, 4) || tcIn(TC_I, x, z, 4) || tcTown(x, z) || (z > 77 && x > 18 && x < 164)) continue; edge.push([x, z]); } }
  { const rk = [], big = []; edge.forEach(([x, z], i) => { if (R() < 0.5) { const s = rr(0.7, 1.9); rk.push([x + rr(-0.3, 0.3), s * 0.25, z + rr(-0.3, 0.3), rr(0, TAU), s, s * rr(0.6, 1.25), rr(-0.3, 0.3), rr(-0.3, 0.3), s * rr(0.7, 1.2)]); } void i; }); for (let i = 0; i < 90; i++) { const x = rr(-220, 220), z = rr(-140, 76); if (walkable(x, z, 5)) continue; const s = rr(2, 6); big.push([x, rr(0.2, 1.6), z, rr(0, TAU), s, s * rr(0.4, 0.9)]); } inst(rockG, M.tcRock, rk.concat(big)); }
  { // 珊瑚:枝狀、腦狀、管狀、盤狀
    const merge = L => mergeGeos(L), branch = (() => { const L = [], put = (p, dir, len, r, n) => { const e = p.clone().addScaledVector(dir, len), g = new THREE.CylinderGeometry(r * 0.66, r, len, 6); g.translate(0, len / 2, 0); g.applyMatrix4(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), dir), new V3(1, 1, 1))); L.push(g); if (n > 0) for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + n * 1.3 + R(); put(e, new V3(dir.x * 0.6 + Math.cos(a) * 0.62, dir.y * 0.8 + 0.35, dir.z * 0.6 + Math.sin(a) * 0.62).normalize(), len * 0.74, r * 0.66, n - 1); } }; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; put(new V3(Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1), new V3(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5).normalize(), 0.34, 0.075, 2); } return merge(L); })();
    const tubes = merge([0, 1, 2, 3, 4, 5, 6].map(i => { const h = 0.35 + (i * 37 % 5) * 0.14, g = new THREE.CylinderGeometry(0.13, 0.09, h, 10, 1, true), a = i / 6 * TAU; g.translate(i ? Math.cos(a) * 0.24 : 0, h / 2, i ? Math.sin(a) * 0.24 : 0); return g; })), plate = merge([0, 1, 2].map(i => { const g = new THREE.CylinderGeometry(0.8 - i * 0.16, 0.2, 0.16, 18); g.translate(i * 0.16, 0.3 + i * 0.27, i * 0.1); return g; }));
    const brain = (() => { const g = new THREE.SphereGeometry(0.6, 30, 16, 0, TAU, 0, Math.PI * 0.55), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + 0.05 * Math.sin(x * 22 + Math.sin(z * 15) * 2.4); P.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; })();
    const A = [], B = [], T = [], D = []; let cc = [0, 0]; const drop = (x, z, y = 0, s = 1) => { const q = R(), e = [x, y, z, rr(0, TAU), 0, 0]; const k = s * rr(0.8, 1.7); e[4] = e[5] = k; (q < 0.4 ? A : q < 0.62 ? B : q < 0.8 ? T : D).push(e); };
    edge.forEach(([x, z]) => { const v = tcIn([-164, -78, -92, -20], x, z, 4) ? 3 : x > 80 || z > 20 ? 1 : 0.7; for (let i = 0; i < v; i++) if (R() < 0.55) drop(x + rr(-0.9, 0.9), z + rr(-0.9, 0.9), rr(0, 0.35), v > 2 ? 1.5 : 1); });
    for (const [x1, z1, x2, z2, , k] of TC_HIGH) if (k === 'reef') for (let i = 0; i < 9; i++) { const s = Math.floor(R() * 4), u = R(); drop(s < 2 ? ckL(x1, x2, u) : s === 2 ? x1 - 0.1 : x2 + 0.1, s < 2 ? (s ? z2 + 0.1 : z1 - 0.1) : ckL(z1, z2, u), rr(0, 1.5), 0.6); }
    for (let i = 0; i < 190; i++) { const c = i % 6 ? [rr(-2.6, 2.6), rr(-2.2, 2.2)] : (cc = [rr(-158, -100), rr(-74, -26)], [0, 0]), x = cc[0] + c[0], z = cc[1] + c[1]; if (!tcIn(TC_C, x, z, 1)) continue; if (TC_MUD.some(m => Math.hypot((x - m[0]) / m[2], (z - m[1]) / m[3]) < 1) || TC_PLANK.some(p => tcIn(p, x, z, 1)) || TC_HIGH.some(h => tcIn(h, x, z, 4)) || Math.hypot(x + 126, z + 64) < 6) continue; drop(x, z, 0, i % 6 ? 1.3 : 2.4); if (i % 6 === 0) solid(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 0, 0.9, 'concrete'); }
    inst(branch, M.tcCoralA, A.filter((_, i) => i % 2)); inst(branch, M.tcCoralD, A.filter((_, i) => !(i % 2)), false); inst(brain, M.tcCoralB, B, false); inst(tubes, M.tcCoralC, T, false); inst(plate, M.tcCoralB, D, false);
    // 癱在地上的海草
    const wg = (() => { const L = []; for (let i = 0; i < 7; i++) { const g = new THREE.PlaneGeometry(0.16, 1.7, 1, 7), P = g.attributes.position, a = i / 7 * TAU + (i % 3) * 0.3; for (let k = 0; k < P.count; k++) { const v = P.getY(k) + 0.85, x = P.getX(k); P.setXYZ(k, x + Math.sin(v * 3 + i) * 0.13, 0.05 + 0.1 * Math.sin(v * 1.9), v); } g.rotateY(a); L.push(g); } const m = merge(L); m.computeVertexNormals(); return m; })(), W = []; for (let i = 0; i < 420; i++) { const w = pick2(TC_WALK), x = rr(w[0], w[2]), z = rr(w[1], w[3]); if (tcIn(TC_F, x, z, 1) || tcIn(TC_I, x, z, 1)) continue; W.push([x, 0, z, rr(0, TAU), rr(0.6, 1.3), 1]); } inst(wg, M.tcWeed, W, false);
    // 海星、貝殼
    const sg = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = i % 2 ? 0.07 : 0.2; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }).rotateX(-Math.PI / 2); })(), Q = []; for (let i = 0; i < 160; i++) { const w = pick2(TC_WALK); Q.push([rr(w[0], w[2]), 0.01, rr(w[1], w[3]), rr(0, TAU), rr(0.6, 1.3), 1]); } inst(sg, std({ color: 0xc8643c, roughness: 0.8 }), Q, false);
  }
  const barn = (x, y, z) => { const o = new THREE.Mesh(new THREE.ConeGeometry(rr(0.06, 0.13), 0.1, 7), M.tcCoralD); o.position.set(x, y, z); DECOR.add(o); }; void barn;

  // ===== 起點與沉船墳場 =====
  solid(-154, 46.2, -119, 53.8, 0, 2.5);   // 海燕號的船身 (模型在 ebb.js)
  const boat = (x, z, ry, L, k, roll = 0.2, y = null) => { ckFishing(x, y == null ? L * 0.045 : y, z, ry, L, k, { roll }); const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), a = L * 0.44, b = L * 0.15; solid(x - a * c - b * s, z - a * s - b * c, x + a * c + b * s, z + a * s + b * c, 0, L * 0.2 + 1.2, 'crate'); };
  boat(-154, 28, 0.1, 13, 0, 0.24); boat(-104, 22, Math.PI / 2 + 0.06, 14, 1, -0.2); boat(-126, 14, Math.PI - 0.08, 12, 2, 0.3); boat(-146, -8, Math.PI / 2, 11, 3, -0.26); boat(-104, -10.5, 0.05, 12, 0, 0.2); boat(-160, 10, Math.PI / 2 - 0.1, 9, 2, 0.24);
  boat(-14, 68, 0.06, 12, 1, 0.22); boat(-46, 66.5, Math.PI, 13, 3, -0.24); boat(-72, 45, 0, 10, 0, 0.2); boat(110, 33.4, 0.04, 11, 2, 0.24); boat(24, 46, Math.PI / 2, 11, 0, -0.2);
  // 遠處的大船 (走不到)
  ckCargo(-204, 1, 0, 1.2, 74, 0, {}); ckCargo(-36, 2.4, 6, 0.16, 90, 1, {}); ckCargo(70, 1, -118, -0.3, 90, 2, {}); ckWarship && ckCargo(196, 0.6, 20, 1.9, 80, 1, {});
  const anchor = (x, z, ry) => { const g = campaignGroup(DECOR, x, 0.9, z); g.rotation.set(0.5, ry, 0.2); const a = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.4, 10), M.tcRust); g.add(a); const c = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.12, 8, 20, Math.PI), M.tcRust); c.rotation.z = Math.PI; c.position.y = -0.4; g.add(c); lb(g, 1.3, 0.12, 0.12, M.tcRust, 0, 1.0, 0); solid(x - 0.6, z - 0.6, x + 0.6, z + 0.6, 0, 1.2); };
  for (const [x, z, a] of [[-136, 20, 0.4], [-98, 32, 2], [-118, -10, 1], [-34, 44, 0.8], [158, -34, 1.7], [12, 66, 2.2]]) anchor(x, z, a);
  const buoy = (x, z, m = M.tcCoralA) => { const g = campaignGroup(DECOR, x, 0.55, z); g.rotation.set(0.7, x, 0.3); ckCyl(g, 0.55, 0.75, 1.1, 'y', ckPaint(0xb8321c, 0.1, 0.6, 1), 0, 0, 0, 16); ckCyl(g, 0.06, 0.06, 1.8, 'y', M.tcRust, 0, 1.3, 0, 8); void m; solid(x - 0.7, z - 0.7, x + 0.7, z + 0.7, 0, 1.2); }; for (const [x, z] of [[-106, 40], [-158, 60], [-100, -22 + 20], [-2, 66], [-52, 68], [80, 72], [132, 32]]) buoy(x, z);
  // 半埋的鐵錨鍊、船肋
  const ribs = (x, z, n, ry, h = 3.4) => { const g = campaignGroup(DECOR, x, 0, z); g.rotation.y = ry; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(h, 0.13, 6, 10, Math.PI * 0.42), M.tcWood); t.position.set((i - n / 2) * 1.5, 0, 0); t.rotation.set(0, s > 0 ? Math.PI / 2 : -Math.PI / 2, 0); t.rotation.z = 0; t.scale.set(0.8, rr(0.7, 1), 1); t.castShadow = true; g.add(t); } lb(g, n * 1.6, 0.3, 0.3, M.tcWood, 0, 0.1, 0); };
  ribs(-118, 6, 7, 0.1); ribs(-134, -28, 5, 1.2, 2.6); ribs(150, -72, 6, 0.1); ribs(66, 32, 6, 0.2);
  addSandbags(-128, 40, -124, 40.9); cratesAt([[-134, 42, 1.2], [-132.7, 42, 1.1], [-110, 74, 1.2], [-100, 46, 1.2], [-96, 20, 1.2], [-162, -10, 1.2]]);

  // ===== 沙瑪爾古城 (gucheng.js) =====
  buildGucheng({ R, rr, solid, stairs, slabBox, inst, lit, cyl, line, face });

  // ===== 運送船殘骸:船頭與船尾各插在泥裡,中間的貨艙裂開 =====
  {
    const hullM = ckHullMat(0x2a5358), wh = ckPaint(0xc8cac0, 0.12, 0.6, 1), half = (x, z, ry, pitch, o = {}) => { const g = campaignGroup(DECOR, x, o.y || 0, z); g.rotation.set(0, ry, pitch, 'YXZ'); const H = ckHull(g, { L: o.L, B: 13, free: 7, draft: 3, sheer: 2.4, rake: 4, bul: 1, hull: hullM, stripe: ckHullMat(0xc8cac0), bottom: 0x6a2a22, deck: ckPaint(0x5c4a3c, 0.05, 0.9, 1) }); return [g, H]; };
    const [g1, H1] = half(97, -73, Math.PI, 0.2, { y: -1.4, L: 28 }); for (const s of [-1, 1]) { const n = ckFace(g1, H1.x(0.8, 6), 6.4, s * (H1.half(0.8) + 0.12), 9, 2.2, s > 0 ? 0.36 : Math.PI - 0.36, ckName('汐聲二號', 'TIDE PROJECT', '')); n.position.z += s * 0.3; }
    const [g2] = half(157, -73, 0, 0.13, { y: -1.4, L: 40 }); let y = 7.2; for (const [w, h, d] of [[9, 2.8, 11], [8, 2.8, 10], [6.5, 2.6, 8.4]]) { ckDeckBox(g2, 6, y, 0, w, h, d, 0); y += h; }
    solid(86, -78, 111, -67, 0, 9); solid(137, -78, 164, -67.4, 0, 9);
    // 貨艙:肋材、破掉的船殼、艙底
    const fl = face(124, 0.014, -68, 27, 20, 0, rfPaint('tcHold', 256, 256, c => { c.fillStyle = '#4a443a'; c.fillRect(0, 0, 256, 256); for (const q of [0, 128]) { c.fillStyle = '#26221c'; c.fillRect(q, 0, 4, 256); c.fillRect(0, q, 256, 4); } speck(c, 6000, '#8a5a3440', '#18141050', 256, 256); }, false, { roughness: 0.5, metalness: 0.3 }), 7, 5); fl.rotation.set(-Math.PI / 2, 0, 0);
    for (let x = 111.6; x <= 137; x += 3.1) { box(x, 4.2, -77.6, 0.3, 8.4, 0.5, M.tcRust); const o = box(x, 8.5, -74, 0.3, 0.4, 7.6, M.tcRust); o.rotation.x = -0.12; } for (let i = 0; i < 9; i++) if (i !== 4) box(112.6 + i * 2.9, 4 + (i % 3) * 0.3, -77.9, 2.8, 8, 0.12, i % 3 ? M.tcHullB || (M.tcHullB = ckPaint(0x3a5a5c, 0.3, 0.7, 1)) : M.tcRust); solid(111, -78, 137, -77.2, 0, 8.6);
    for (const x of [111.2, 136.8]) { for (let z = -76; z < -62; z += 2.4) box(x, 3 + (z % 2), z, 0.24, 6 + (z % 3), 1.9, M.tcRust); solid(x - 0.3, -77, x + 0.3, -62, 0, 6); }
    // 標本櫃:玻璃罐的底座
    ckCyl(DECOR, 0.95, 1.05, 0.7, 'y', M.tcHullB, 124, 0.35, -70.6, 24); solid(123.1, -71.5, 124.9, -69.7, 0, 0.8); for (const [x, z, k] of [[116, -72, 0], [131, -72.6, 1], [114.4, -65, 2], [133, -65.6, 1], [119.4, -75, 1], [128.6, -75, 0]]) { const o = box(x, 0.75, z, 1.8, 1.5, 1.5, cargoM); o.rotation.y = k * 0.2; solid(x - 0.95, z - 0.8, x + 0.95, z + 0.8, 0, 1.5, 'crate'); }
    pointLights([[124, 4.4, -70]], 0x7ff0dc, 1.8, 18);
    for (const [x, z, a] of [[110, -30.5, true], [140, -29.6, true], [160, -40, false], [90, -62, false]]) container(x, z, a, 0, MATS.containerB ? 'containerB' : 'container'); for (const [x, z] of [[104, -46], [134, -54], [112, -58], [146, -46], [156, -66 + 20]]) { const o = box(x, 0.6, z, 1.5, 1.2, 1.3, cargoM); o.rotation.set(rr(-0.2, 0.2), rr(0, 1), rr(-0.15, 0.15)); solid(x - 0.75, z - 0.75, x + 0.75, z + 0.75, 0, 1.25, 'crate'); } addSandbags(142, -56, 146, -55.1);
  }

  // ===== 巨大的肋骨 =====
  {
    const L = [], boneG = (h, w, r) => { const n = 22, pts = []; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 0.5; pts.push(new V3(0, Math.cos(t) * h, Math.pow(Math.sin(t), 0.82) * w)); } pts.push(new V3(0, -1.2, w * 0.95)); const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, r, 9, false), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = 0.6 + 0.5 * clamp(y / h, 0, 1); void k; } return g; }; void L;
    for (let i = 0; i < 10; i++) { const x = 158 - i * 7.6, k = 0.72 + 0.34 * Math.sin((i + 1) / 11 * Math.PI), h = 13 * k, w = 13.5 * k; for (const s of [-1, 1]) { if ((i === 3 && s > 0) || (i === 7 && s < 0)) { const o = new THREE.Mesh(boneG(h * 0.9, w, 0.5), M.tcBone); o.rotation.set(1.5 * s, 0.4, 0.2); o.position.set(x + 2, 0.4, 53 + s * w * 0.8); o.castShadow = true; DECOR.add(o); continue; } const o = new THREE.Mesh(boneG(h, w, 0.5 + 0.12 * k), M.tcBone); if (s < 0) o.rotation.y = Math.PI; o.rotation.x = s * 0.02; o.position.set(x, 0, 53); o.castShadow = true; DECOR.add(o); const zz = 53 + s * w * 0.97; if (tcIn(TC_J, x, zz)) solid(x - 0.6, zz - 0.9, x + 0.6, zz + 0.9, 0, 5, 'concrete'); }
      const v = new THREE.Mesh(rockG, M.tcBone); v.scale.set(2.3, 1.2 * k + 0.3, 1.5); v.position.set(x + 1, h + 0.5, 53); v.castShadow = true; DECOR.add(v); const sp = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3 * k, 6), M.tcBone); sp.position.set(x + 1.4, h + 2.4 * k, 53); sp.rotation.z = -0.4; DECOR.add(sp); }
    for (let i = 0; i < 26; i++) { const w = [90, 34, 160, 74], x = rr(w[0], w[2]), z = rr(w[1], w[3]); const o = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, rr(0.8, 2.4), 7), M.tcBone); o.rotation.set(Math.PI / 2 + rr(-0.2, 0.2), 0, rr(0, 3)); o.position.set(x, 0.1, z); DECOR.add(o); }
    cratesAt([[160, 60, 1.2], [92, 40, 1.2]]); addSandbags(112, 60, 116, 60.9); addSandbags(134, 45, 138, 45.9);
  }
  // 眼睛前面、回程
  addSandbags(60, 62, 64, 62.9); addSandbags(36, 60, 40, 60.9); cratesAt([[82, 66, 1.2], [22, 28, 1.2], [80, 28, 1.2], [-20, 42, 1.2], [-40, 70, 1.2], [10, 70, 1.2], [-88, 70, 1.2]]); ribs(-10, 62, 5, 0.3, 2.8);
  flushBags();
}
