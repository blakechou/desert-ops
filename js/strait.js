'use strict';
// ======================================================================
//  澄灣 (屍潮求生第十章專用,584 × 166 m)
//   西岸舊港區:渡輪碼頭 → 濱海街 → 老街、港務局 → 橋頭廣場 (橋控室、兩座格林機槍台)
//   澄灣大橋 (240 m,中段 12 m 是開合橋) → 東岸新市區:收費站、修車廠、加油站、變電所、陸軍營區
//  海面在 -3.2,陸地與橋面在 0;水面上方有看不見的護欄 (1.6 m),人不會掉進海裡
// ======================================================================
const ST_SEA = -3.2;
const ST_W = -56, ST_E = 184;        // 西岸、東岸的堤岸線 (中間是 240 m 的大橋)
const ST_GAP = [58, 70];             // 開合橋段 (大橋正中間)
const ST_MID = 64;
const ST_TRUCK = [296, 64];          // 軍用卡車旁的上車點
const ST_TRUCK_Z = 4.2;              // 卡車停在上車點北邊
const stWater = (x, z) => (x > ST_W && x < ST_E) || z < -62;
function stZone(x, z) {
  if (x < ST_W) return 0;
  if (x <= ST_E) return 1;
  return x > 256 && z > 50 ? 3 : 2;
}
MAPDEFS.strait = {
  name: '升橋之前', sub: '澄灣', zmOnly: true, navStep: 2,
  walk: [
    // ---- 西岸:渡輪碼頭、濱海街、老街 ----
    [-210, -62, -62, -54],   // 南岸步道
    [-124, -78, -114, -62],  // 渡輪碼頭 (伸進海裡)
    [-136, -54, -100, -38],  // 渡輪站前廣場
    [-62, -62, -56, 80],     // 西岸堤岸 (沿著海峽)
    [-122, -38, -114, 74],   // 濱海大街 (南北)
    [-98, -54, -92, 74],     // 漁市街 (南北)
    [-146, -38, -140, 74],   // 西巷
    [-178, -54, -170, 74],   // 老街 (南北)
    [-210, -54, -204, 74],   // 城西巷 (南北)
    [-210, -30, -62, -24],   // 港口路
    [-210, 4, -62, 10],      // 中正路
    [-210, 40, -62, 46],     // 北堤路
    [-210, 68, -62, 74],     // 山邊路
    [-114, 14, -98, 30],     // 藥局前的中庭
    [-166, -20, -150, -6],   // 老街市場
    [-200, 46, -180, 68],    // 港務局前廣場
    [-92, -20, -62, 20],     // 橋頭廣場
    // ---- 澄灣大橋 ----
    [ST_W, -7, ST_E, 7],
    // ---- 東岸:收費站、新市區、變電所、陸軍營區 ----
    [184, -62, 190, 80],     // 東岸堤岸
    [190, -18, 228, 18],     // 收費站廣場
    [190, -62, 370, -54],    // 南岸步道
    [228, -5, 370, 5],       // 澄灣大道 (東西)
    [248, -54, 256, 48],     // 新生路 (南北)
    [288, -54, 296, 48],     // 港東路 (南北)
    [190, 40, 326, 48],      // 營前路 (東西)
    [190, -40, 326, -32],    // 海港路 (東西)
    [268, -32, 274, 40],     // 後巷
    [230, 18, 248, 32],      // 修車廠 (室內)
    [256, -30, 288, -8],     // 加油站
    [326, -54, 332, 5],      // 變電所前路
    [332, -50, 368, -20],    // 東岸變電所
    [268, 48, 276, 52],      // 營區大門
    [256, 52, 324, 80],      // 陸軍營區
    [324, 64, 330, 72],      // 營區後門 (卡車從這裡開出去)
    [330, 60, 370, 76],      // 後門外的公路 (玩家過不去,只有卡車開)
  ],
  layout: { x0: -214, z0: -84, w: 590, h: 168 }, bounds: { minX: -212, maxX: 370, minZ: -80, maxZ: 81 },
  // 水上的格子沉到水下;一格同時跨到陸地時,陸地那一段自己蓋
  blockH: (x1, z1, w, h, H0) => {
    BLOCK_Y = 0;
    const x2 = x1 + w, z2 = z1 + h;
    const wet = (x2 > ST_W && x1 < ST_E) || z1 < -62;
    if (!wet) return H0;
    if (z2 > -62) for (const [a, b] of [[x1, Math.min(x2, ST_W)], [Math.max(x1, ST_E), x2]]) if (b - a > 0.01) addBlock(a, Math.max(z1, -62), b, z2, H0, 'wall', 0, { trim: true });
    BLOCK_Y = -40; return 0.05;
  },
  sites: { A: { x1: -92, z1: -20, x2: -62, z2: 20, plant: [-76, 0] }, B: { x1: 190, z1: -18, x2: 228, z2: 18, plant: [208, 0] } },
  spawn: { T: { x: -119, z: -58 }, CT: { x: 208, z: 0 } }, hostages: [], hostageRoom: [-119, -58], rescue: { x: 208, z: 0, r: 8 },
  pts: { tsp: [-119, -58], ctsp: [208, 0], A: [-76, 0], B: [208, 0] },
  zmRoute: [[-119, -58], [-106, 22], [-190, 56], [-80, 14.5], [218, 0], [340, -30], [278, 44], [292, 61]],
  zmTruck: { E: ST_TRUCK.slice() },
  zmSpot: { bridge: [-80, 16], key: [[-190, 60.6], [279.6, 45.6]], alarm: [350, -32.4], parts: [292.6, 66.2], truck: [299.2, 66.6] },
  zmParts: [{ type: 'engine', p: [236, 25] }, { type: 'tire', p: [315, 77] }, { type: 'fuel', p: [265, -19] }, { type: 'fuel', p: [279, -19] }],
  zmGuns: [{ x: -66, z: -15, y: 2.0, yaw: Math.PI / 2 }, { x: -66, z: 3, y: 2.0, yaw: Math.PI / 2 }],
  zmBridge: { gap: ST_GAP, z: [-7, 7], east: ST_E },
  zmGates: [{ r: [268, 49.6, 276, 50.4, 4.4], at: 6 }],
  zmSpawnBlock: n => stSpawnBlock(n),
  zmLocked: (x, z) => stZone(x, z) === 3 && zmZoneOpen() < 1,
  zmBarrels: [
    [-128, -50], [-127, -51], [-104, -42], [-60, -44], [-60, -30],
    [-140, -26], [-100, 6], [-118, 50], [-95, 70], [-130, 44],
    [-88, -18], [-89, -17], [-64, 18],
    [-174, -40], [-165, -8], [-152, -18], [-206, 6], [-196, 66], [-182, 48], [-174, 30],
    [192, -16], [192, 16], [226, 16], [238, 2], [252, -50], [278, -36], [294, 30],
    [232, 30], [284, -12], [306, 2], [262, 56], [320, 54], [258, 78],
    [330, -40], [336, -24], [364, -46], [340, 2], [360, -2],
  ],
  zmLore: [
    { p: [-119, -48], r: 8, t: [['江予', '碼頭的廣播在放撤離通知……日期是四天前。'], ['長汐艦', '澄灣大橋已經封閉。陸軍說會在東岸等到中午。']] },
    { p: [-106, 22], t: [['江予', '（藥局櫃台的字條）「橋控室鎖起來了，鑰匙在老街的港務局。」']] },
    { p: [-174, -12], r: 9, t: [['江予', '老街市場……攤子上的東西都沒人收。牠們是一下子全湧出來的。']] },
    { p: [-190, 56], r: 8, t: [['江予', '港務局。值班表上最後一個名字畫了紅圈。']] },
    { p: [-76, 0], r: 9, t: [['江予', '沙包台上那兩挺是格林機槍。上去一個，替其他人開路！']] },
    { p: [64, 0], r: 10, t: [['江予', '這就是開合橋段。升起來之後，西岸就只剩牠們了。']] },
    { p: [208, 0], t: [['廣播', '（收費亭）「陸軍營區已撤離。陸軍營區已撤離。請勿前往。」']] },
    { p: [350, -30], r: 9, t: [['江予', '變電所的閘門是拉下來的。營區大門吃這裡的電。']] },
    { p: [288, 64], r: 9, t: [['江予', '引擎、輪胎、油箱……整台車都被拆過了。有人想把它修好，沒來得及。']] },
  ],
  zmCinePan: [[-82, 6, -118], [-104, 3.6, -88], [-118, 4.6, -40], [-108, 1.8, -96]],
  noDecor: (x, z) => stWater(x, z) || (x > 228 && x < 250 && z > 16 && z < 34) || (x > 322 && z > 58 && z < 78),
  noCity: true,
  theme: { tex: { wall: 'wall_town', wall2: 'wall_brick', ground: 'ground_asphalt', concrete: 'concrete', crate: 'crate', container: 'container' },
    albedo: { wall: 0.5, wall2: 0.42, concrete: 0.46 }, sun: 0xffe2c0, sunI: 2.1, hemi: [0xb8cce0, 0x7a7266, 0.78], fog: 0xb9c6cf, fogD: 0.0036, sunDir: [0.55, 0.42, -0.6] },
  build: buildStrait,
};

// 第十章:長汐艦不收人,交通艇改駛澄灣 — 升橋把屍群關在西岸,修好軍卡開進內陸
const ZM_CHAPTER_10 = {
  map: 'strait', atmos: 'map', cineT: 'sea', near: true, gate: true, shock: true, hot: true, parked: true, next: null,
  tag: '第十章', name: '升橋之前', start: '澄灣渡輪碼頭', end: ['truck', '軍用卡車'], win: '衝出澄灣',
  route: [['cp', '濱海街藥局'], ['key', '老街港務局'], ['bridge', '橋控室'], ['cp', '東岸收費站'], ['alarm', '東岸變電所'], ['key', '營區崗哨'], ['parts', '軍用卡車']],
  open: [['江予', '長汐艦不收我們了……艦上有人開始咳嗽，他們把舷梯收起來了。'], ['長汐艦', '交通艇，改駛澄灣。陸軍在跨海大橋東岸的營區集結，那邊有車送你們進內陸。'], ['江予', '碼頭上全是人影……不對，那不是人。靠岸了，準備開槍！']],
  story: [null,
    { goal: '殺出碼頭，到濱海街的藥局補給', done: ['濱海街藥局', '櫃台上的字條：「大橋中段是開合橋，橋控室在橋頭廣場 — 門鎖著，鑰匙在老街的港務局。」'],
      talk: [['長汐艦', '澄灣大橋中段可以升起來。橋頭的橋控室還有備用電源。'], ['江予', '先繞去老街拿鑰匙。西邊巷子窄，跟緊！']] },
    { goal: '穿過西邊的老街，到港務局拿橋控室鑰匙', act: '拿走橋控室鑰匙', done: ['橋控室鑰匙', '鑰匙圈上掛著牌子：「升橋 120 秒。按下去警報會響，橋上的人自己跑。」'],
      talk: [['江予', '警報一響，整個西岸的屍群都會被引過來。按下去之前，所有人都要準備好往東岸跑。']] },
    { goal: '回到橋頭廣場，按下升橋鈕 — 先派人上機槍台掩護', act: '按下升橋鈕', off: ['大橋升起來了!', '西岸的屍群被擋在斷開的橋面另一頭 · {next}'],
      talk: [['江予', '廣場上的兩座沙包台各有一挺格林機槍。上去一個人掃，其他人衝進橋控室！']] },
    { goal: '過橋後，到東岸收費站補給', done: ['東岸收費站', '收費亭的廣播一直重播：「陸軍營區已撤離，請勿前往。」', '#a6d8ff'],
      talk: [['長汐艦', '營區大門是電動的。東岸停電了，要先去變電所把電送回去。']] },
    { goal: '營區停電了 — 到東岸變電所合上電閘', act: '合上電閘', on: ['電閘合上了 — 警報響了!', '變電所要 {s} 秒才能把電送到營區 · 撐住!'], off: ['營區有電了', '{next}'],
      talk: [['江予', '變電所在澄灣大道盡頭。合上電閘之後一定會很吵，準備好守住！']] },
    { goal: '到營區崗哨拿門禁卡，打開營區大門', act: '拿走門禁卡', done: ['營區大門打開了', '車場裡只剩一台軍用卡車。'],
      talk: [['江予', '只剩這一台？引擎蓋是開的……過去看看。']] },
    { goal: '到車場檢查軍用卡車', done: ['卡車修好了！', '發動機、輪胎、汽油都裝上了 — 上車發動！', '#9fe86a'],
      talk: [['江予', '發動機在修車廠，輪胎在營區倉庫，汽油去加油站拿兩桶。搬東西的人不能開槍，其他人掩護！']] },
    { goal: '發動軍用卡車，守到引擎暖好', act: '發動卡車' },
  ],
  truckTxt: { on: ['引擎發動了!', '老軍卡要暖車 {s} 秒 — 引擎聲把整座城的屍群都引過來了!'], hold: '引擎暖車中 {s} 秒 — 守住卡車!',
    ready: ['可以出發了!', '所有活著的隊友快到卡車旁 (黃圈) 上車 — 30 秒後就開車'], outro: '軍卡撞開營區後門，衝上往內陸的公路。後照鏡裡，澄灣大橋始終沒有放下來…' },
  cine: ['11:04　長汐艦拒絕交通艇靠近。', '「改駛澄灣。陸軍在大橋東岸等你們。」'],
  intro: '一登陸就是屍群！殺到藥局，去老街拿鑰匙，再到橋頭升橋，把牠們關在西岸。',
};

function buildStrait() {
  BLOCK_Y = 0;
  MAPDEFS.strait.noMount = false;
  const M = (k, o) => MATS[k] || (MATS[k] = std(o));
  M('stSteel', { color: 0x6f7b80, metalness: 0.6, roughness: 0.45 }); M('stRed', { color: 0x9a2e22, metalness: 0.45, roughness: 0.5 });
  M('stDark', { color: 0x24292c, metalness: 0.4, roughness: 0.7 }); M('stWhite', { color: 0xd8d6cc, roughness: 0.6 });
  M('stYel', { color: 0xd8a62c, roughness: 0.55, metalness: 0.2 }); M('stOlive', { color: 0x4a5236, roughness: 0.75, metalness: 0.15 });
  M('stConc', { color: 0x8c8a84, roughness: 0.9 }); M('stGlass', { color: 0x203038, metalness: 0.7, roughness: 0.15 });
  M('stBag', { color: 0x8a7a58, roughness: 1 }); M('stCable', { color: 0x1c1f22, metalness: 0.5, roughness: 0.4 });
  const glow = (k, c, o) => MATS[k] || (MATS[k] = new THREE.MeshBasicMaterial(Object.assign({ color: c }, o)));
  const warm = glow('stWarm', 0xffd9a0), redL = glow('stLamp', 0xff3a20), greenL = glow('stGreen', 0x56ff9a);
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const box = (x, y, z, w, h, d, m) => { const o = new THREE.Mesh(unit, m); o.scale.set(w, h, d); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const line = (a, b, r, m = MATS.stSteel) => rod(DECOR, new V3(...a), new V3(...b), r, m);
  const solid = (x1, z1, x2, z2, h, m = 'metal', y = 0) => boxes.push({ min: { x: x1, y, z: z1 }, max: { x: x2, y: y + h, z: z2 }, mat: m });
  const deco = (x1, z1, x2, z2, h, m, y = 0) => addBlock(x1, z1, x2, z2, h, m, y, { noCollide: true, ao: false });
  const flat = (x, z, w, d, m, y = 0.01, u = 1, v = 1) => { const p = rfFace(DECOR, x, y, z, w, d, m, u, v); p.rotation.x = -Math.PI / 2; p.receiveShadow = true; return p; };
  const noise = (c, w, h, n, a, b) => { for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(srand() * w, srand() * h, 2 + srand() * 3, 2 + srand() * 2); } };
  const sign = (x, y, z, ry, title, en, w = 4, bg = '#1d3a2c', bar = '#e8c23a') => {
    const mat = rfPaint('stSign' + title, 768, 180, c => {
      c.fillStyle = bg; c.fillRect(0, 0, 768, 180); c.fillStyle = bar; c.fillRect(0, 160, 768, 20);
      c.fillStyle = '#fff6e0'; c.font = 'bold 76px sans-serif'; c.fillText(title, 32, 92, 704);
      c.font = 'bold 34px sans-serif'; c.fillStyle = '#c8d8cc'; c.fillText(en, 34, 144, 704);
    }, true);
    const p = rfFace(DECOR, x, y, z, w, w * 180 / 768, mat); p.rotation.y = ry; return p;
  };

  // ---- 手繪材質 ----
  const asphalt = rfPaint('stAsph', 512, 512, c => {
    c.fillStyle = '#4a4a48'; c.fillRect(0, 0, 512, 512); noise(c, 512, 512, 14000, '#ffffff10', '#00000018');
    for (let i = 0; i < 26; i++) { c.strokeStyle = '#2a2a2860'; c.lineWidth = 1 + srand() * 2; c.beginPath(); let x = srand() * 512, y = srand() * 512; c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (srand() - 0.5) * 60; y += (srand() - 0.5) * 60; c.lineTo(x, y); } c.stroke(); }
  }, false, { roughness: 0.92 });
  const deck = rfPaint('stDeck', 512, 512, c => {
    c.fillStyle = '#3f4042'; c.fillRect(0, 0, 512, 512); noise(c, 512, 512, 12000, '#ffffff10', '#00000020');
    c.fillStyle = '#e8e2d0'; for (const y of [126, 382]) for (let x = 0; x < 512; x += 128) c.fillRect(x, y - 3, 70, 6);
    c.fillStyle = '#e0b030'; c.fillRect(0, 252, 512, 4); c.fillRect(0, 260, 512, 4);
    c.fillStyle = '#d8d2c0'; c.fillRect(0, 8, 512, 5); c.fillRect(0, 499, 512, 5);
  }, false, { roughness: 0.9 });
  const quay = rfPaint('stQuay', 512, 512, c => {
    c.fillStyle = '#8a8780'; c.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 64) { c.fillStyle = '#6a6862'; c.fillRect(x, 0, 2, 512); c.fillRect(0, x, 512, 2); }
    noise(c, 512, 512, 9000, '#ffffff16', '#2a281f1c');
  }, false, { roughness: 0.95 });
  const seawall = rfPaint('stWall', 512, 256, c => {
    c.fillStyle = '#6c6a62'; c.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 32) for (let x = (y / 32 % 2) * 32; x < 512; x += 64) { c.fillStyle = `rgb(${96 + srand() * 20 | 0},${94 + srand() * 18 | 0},${86 + srand() * 14 | 0})`; c.fillRect(x + 1, y + 1, 62, 30); }
    const g = c.createLinearGradient(0, 120, 0, 256); g.addColorStop(0, '#2a2a2000'); g.addColorStop(1, '#203024dd'); c.fillStyle = g; c.fillRect(0, 120, 512, 136);
  }, false, { roughness: 0.9 });
  const sea = rfPaint('stSea', 512, 512, c => {
    c.fillStyle = '#2f4650'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4600; i++) { const x = srand() * 512, y = srand() * 512, w = 2 + srand() * 46; c.fillStyle = i % 11 ? (i % 2 ? '#1d313a70' : '#6f8a9244') : '#c8d6d860'; c.fillRect(x, y, w, 1.5); c.fillRect(x - 512, y, w, 1.5); }
  }, false, { roughness: 0.25, metalness: 0.25 });
  const lot = rfPaint('stLot', 512, 512, c => {
    c.fillStyle = '#5a5954'; c.fillRect(0, 0, 512, 512); noise(c, 512, 512, 10000, '#ffffff12', '#00000016');
    c.fillStyle = '#e8e0c8'; for (let x = 16; x < 512; x += 96) c.fillRect(x, 20, 5, 150);
  }, false, { roughness: 0.92 });
  const camo = rfPaint('stCamo', 256, 256, c => {
    c.fillStyle = '#56603e'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 60; i++) { c.fillStyle = ['#3c4428', '#6c6a48', '#2e3222'][i % 3]; c.beginPath(); c.ellipse(srand() * 256, srand() * 256, 10 + srand() * 30, 6 + srand() * 18, srand() * 3, 0, TAU); c.fill(); }
  }, false, { roughness: 0.85 });

  // ===== 地面:陸地、碼頭;全域地面在 build 之後由場景隱藏,海面在 -3.2 =====
  flat(-134, 11, 156, 146, asphalt, 0.004, 39, 36);                 // 西岸
  flat(420, 11, 472, 146, asphalt, 0.004, 118, 36);                 // 東岸 (往東延伸到地圖外)
  flat(-119, -70, 10, 16, quay, 0.004, 2, 3);                       // 渡輪碼頭
  flat(ST_MID, 0, ST_E - ST_W, 14, deck, 0.012, 19, 1);             // 橋面
  for (const [x, z, w, d] of [[-136, -58, 148, 8], [-59, 9, 6, 142], [280, -58, 180, 8], [187, 9, 6, 142]]) flat(x, z, w, d, quay, 0.008, w / 8, d / 8);
  flat(272, -19, 32, 22, lot, 0.008, 4, 3); flat(290, 66, 68, 28, camo, 0.006, 10, 4); flat(350, -35, 36, 30, lot, 0.008, 5, 4);
  for (const [x, z, w, d] of [[-118, -8, 8, 112], [-95, 10, 6, 128], [-174, 10, 8, 128], [-136, -27, 148, 6], [-136, 7, 148, 6], [-136, 43, 148, 6], [-136, 71, 148, 6],
    [299, 0, 142, 10], [252, -3, 8, 102], [292, -3, 8, 102], [258, 44, 136, 8], [258, -36, 136, 8]]) {
    const p = flat(x, z, w, d, MATS.stDark, 0.006); p.material = MATS.stLane || (MATS.stLane = std({ color: 0x3a3a38, roughness: 0.95 }));
  }
  {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), sea); s.rotation.x = -Math.PI / 2; s.position.set(ST_MID, ST_SEA, 0); s.receiveShadow = true;
    const U = s.geometry.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 100, U.getY(i) * 100);
    scene.add(s);
    const foam = MATS.stFoam || (MATS.stFoam = new THREE.MeshBasicMaterial({ color: 0xd8e2e4, transparent: true, opacity: 0.32, depthWrite: false }));
    for (const [x, z, w, d] of [[ST_W - 0.6, 0, 1.2, 160], [ST_E + 0.6, 0, 1.2, 160], [-134, -62.6, 156, 1.2], [278, -62.6, 188, 1.2]]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), foam); f.rotation.x = -Math.PI / 2; f.position.set(x, ST_SEA + 0.03, z); DECOR.add(f); }
  }
  // 堤岸的石牆:海面到地面 (朝海的那一面)
  for (const [x, z, ry, w] of [[ST_W, 9, Math.PI / 2, 142], [ST_E, 9, -Math.PI / 2, 142], [-134, -62, Math.PI, 156], [278, -62, Math.PI, 188], [-114, -70, Math.PI / 2, 16], [-124, -70, -Math.PI / 2, 16], [-119, -78, Math.PI, 10]]) {
    const p = rfFace(DECOR, x, ST_SEA / 2, z, w, -ST_SEA, seawall, w / 8, 1); p.rotation.y = ry;
  }
  // 海上的護欄 (看不見,1.6 m 高,跳不過去) + 看得見的欄杆、繫纜樁
  for (const [x1, z1, x2, z2] of [[ST_W, 7, ST_E, 84], [ST_W, -84, ST_E, -7], [-214, -84, -124, -62], [-114, -84, ST_W, -62], [-124, -84, -114, -78], [ST_E, -84, 376, -62]]) solid(x1, z1, x2, z2, 1.6, 'concrete');
  const rail = (x1, z1, x2, z2) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / 2)); line([x1, 1.05, z1], [x2, 1.05, z2], 0.04, MATS.stSteel); line([x1, 0.55, z1], [x2, 0.55, z2], 0.03, MATS.stSteel); for (let i = 0; i <= n; i++) { const t = i / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t; line([x, 0, z], [x, 1.1, z], 0.035, MATS.stSteel); } };
  for (const [x1, z1, x2, z2] of [[ST_W - 0.3, -62, ST_W - 0.3, -7.5], [ST_W - 0.3, 7.5, ST_W - 0.3, 80], [ST_E + 0.3, -62, ST_E + 0.3, -7.5], [ST_E + 0.3, 7.5, ST_E + 0.3, 80], [-210, -62.3, -124, -62.3], [-114, -62.3, ST_W - 0.3, -62.3], [ST_E + 0.3, -62.3, 370, -62.3]]) rail(x1, z1, x2, z2);
  for (const z of [-50, -36, -20, 20, 36, 52, 68]) { bollard(ST_W - 1.2, z); bollard(ST_E + 1.2, z); }

  // ===== 渡輪碼頭、站前廣場 =====
  for (const z of [-76, -72, -68, -64]) { bollard(-114.6, z); }
  rail(-124.3, -78, -124.3, -62.3); rail(-124.3, -78.3, -114, -78.3);
  sign(-118, 5.2, -37.7, Math.PI, '澄灣渡輪站', 'CHENGWAN FERRY TERMINAL', 8, '#17324a', '#e0662c');
  sign(-100.3, 3.2, -46, -Math.PI / 2, '往 澄灣大橋 →', 'TO CHENGWAN BRIDGE', 4.2);
  cratesAt([[-132, -51, 1.2], [-130.6, -51, 1.2], [-131.3, -51, 1.1, 1.2], [-104, -52, 1.2], [-148, -58, 1.2], [-82, -58.5, 1.2], [-80.6, -58.5, 1.2]]);
  container(-140, -57, true); container(-74, -57, true); container(-74, -57, true, 1);
  addCar(-128, -44, 0.3); addCar(-108, -40.5, Math.PI / 2); addCar(-118, -20, 0.05); addCar(-118, 30, Math.PI); addCar(-95, -40, 0); addCar(-130, -27, Math.PI / 2);
  addCar(-80, -27, -Math.PI / 2 + 0.2); addCar(-124, 7, Math.PI / 2); addCar(-95, 58, 0.2); addCar(-140, 43, Math.PI / 2); addCar(-60, 30, 0); addCar(-59, -40, 0.1);
  // 藥局招牌
  sign(-106, 4.4, 30.05, Math.PI, '濱海藥局', 'HARBOR PHARMACY', 5, '#1f5a3a', '#e8f0e8');
  { const cross = glow('stCross', 0x3aff7a); box(-98.2, 4.6, 22, 0.1, 1.2, 0.4, cross); box(-98.2, 4.6, 22, 0.1, 0.4, 1.2, cross); }
  addSandbags(-112, 26, -108, 27); addSandbags(-104, 26, -100, 27);

  // ===== 老街 (西邊新區):市場、港務局 =====
  {
    // 老街市場:攤位、遮雨棚
    const awn = [MATS.stRed, MATS.stYel, MATS.stOlive, MATS.stWhite];
    for (let i = 0; i < 6; i++) {
      const x = -163 + (i % 3) * 5.4, z = i < 3 ? -17 : -9;
      addBlock(x - 1.6, z - 0.7, x + 1.6, z + 0.7, 0.95, 'crate');
      for (const dx of [-1.5, 1.5]) line([x + dx, 0, z - 0.8], [x + dx, 2.4, z - 0.8], 0.04, MATS.stDark);
      const a = box(x, 2.45, z, 3.4, 0.08, 2.2, awn[i % 4]); a.rotation.x = i < 3 ? 0.12 : -0.12;
      box(x, 1.05, z, 2.8, 0.12, 1.0, awn[(i + 2) % 4]);
    }
    sign(-158, 3.6, -20.05, Math.PI, '老街市場', 'OLD STREET MARKET', 5, '#5a2a1a', '#e8c23a');
    // 港務局:前廣場北側的建築招牌、旗桿、值班亭
    sign(-190, 5.0, 67.95, Math.PI, '澄灣港務局', 'CHENGWAN PORT AUTHORITY', 7, '#17324a', '#e8e0c8');
    for (const x of [-197, -183]) { line([x, 0, 50], [x, 9, 50], 0.06, MATS.stSteel); box(x + 0.9, 8.2, 50, 1.6, 1.0, 0.04, x < -190 ? MATS.stRed : MATS.stWhite); }
    addBlock(-194, 62, -186, 64, 1.05, 'concrete'); box(-190, 1.08, 63, 8, 0.06, 2, MATS.stDark);
    pointLights([[-190, 4.2, 60]], 0xffe2b0, 1.2, 14);
    addCar(-205, 20, 0.05); addCar(-174, 56, Math.PI); addCar(-160, 43, Math.PI / 2 + 0.2); addCar(-190, -27, -Math.PI / 2); addCar(-207, -46, 0.2);
    cratesAt([[-176, -48, 1.2], [-176, -46.8, 1.2], [-198, 52, 1.1], [-182, 66, 1.2], [-150, -7, 1.1]]);
    addSandbags(-180, 30, -176, 31); addSandbags(-210, 40.5, -206, 41.3);
    sign(-170.2, 3.4, 2, Math.PI / 2, '老街', 'OLD STREET', 3);
  }

  // ===== 橋頭廣場:橋控室、兩座機槍台 =====
  // 橋控室 [-86,10]-[-74,19],門在南面中間,屋頂 3.4 m
  {
    const H = 3.4, T = 0.3;
    addBlock(-86, 18.7, -74, 19, H, 'wall2'); addBlock(-86, 10, -85.7, 19, H, 'wall2'); addBlock(-74.3, 10, -74, 19, H, 'wall2');
    addBlock(-86, 10, -81.2, 10.3, H, 'wall2'); addBlock(-78.8, 10, -74, 10.3, H, 'wall2'); addBlock(-81.2, 10, -78.8, 10.3, H - 2.4, 'wall2', 2.4);
    slab(-86.3, 9.7, -73.7, 19.3, H + T, T, 'concrete');
    box(-80, H + 0.9, 9.7, 5.2, 1.2, 0.12, MATS.stDark).material = rfPaint('stBCR', 512, 120, c => { c.fillStyle = '#1b2a33'; c.fillRect(0, 0, 512, 120); c.fillStyle = '#ffcf3a'; c.font = 'bold 64px sans-serif'; c.fillText('橋 控 室', 120, 82); }, true);
    for (const x of [-84, -76]) { box(x, 1.7, 9.98, 2.2, 1.1, 0.08, MATS.stGlass); }
    pointLights([[-80, 3.0, 14.5]], 0xffe2b0, 1.4, 12);
    box(-84.6, 1.1, 14.5, 1.0, 0.1, 5.5, MATS.stDark); box(-85.5, 1.8, 14.5, 0.1, 1.4, 5.8, MATS.stDark).material = rfPaint('stBMap', 512, 160, c => {
      c.fillStyle = '#081418'; c.fillRect(0, 0, 512, 160); c.strokeStyle = '#4ad8ff'; c.lineWidth = 6; c.beginPath(); c.moveTo(20, 90); c.lineTo(220, 90); c.lineTo(250, 40); c.moveTo(262, 40); c.lineTo(292, 90); c.lineTo(492, 90); c.stroke();
      c.fillStyle = '#ffd24a'; c.font = 'bold 22px monospace'; c.fillText('BASCULE  SPAN  CONTROL', 110, 140);
    }, true);
    for (let i = 0; i < 6; i++) box(-84.3, 1.2, 12.4 + i * 0.8, 0.12, 0.05, 0.12, i % 2 ? greenL : redL);
    // 屋頂的警報器 (升橋倒數時會轉、會叫)
    line([-77, H + T, 12], [-77, H + T + 1.6, 12], 0.06, MATS.stDark); box(-77, H + T + 1.3, 12.35, 0.5, 0.4, 0.4, MATS.stDark);
  }
  for (const z of [-15, 3]) {
    addBlock(-68, z - 2, -64, z + 2, 2.0, 'concrete');
    stairs(-64, z - 1, -59, z + 1, '-x', 2.0);
    BLOCK_Y = 2.0;
    for (const [x1, z1, x2, z2] of [[-68, z - 2, -67.6, z + 2], [-68, z - 2, -64, z - 1.6], [-68, z + 1.6, -64, z + 2]]) addSandbags(x1, z1, x2, z2, 0.55);
    BLOCK_Y = 0;
  }
  sign(-66, 3.2, -17.05, Math.PI, '機槍台 A', 'GUN POST A', 2.6, '#3a3a20'); sign(-66, 3.2, 0.95, Math.PI, '機槍台 B', 'GUN POST B', 2.6, '#3a3a20');
  addSandbags(-90, -6, -86, -5); addSandbags(-90, 5, -86, 6); addCar(-74, -6, 0.5); addCar(-84, 2, -0.3);
  cratesAt([[-90, -18, 1.2], [-88.8, -18, 1.2], [-62.8, -19, 1.2]]);
  for (const z of [-8.6, 8.6]) { box(-58, 4, z, 1.2, 8, 1.2, MATS.stConc); }
  box(-58, 8.4, 0, 1.6, 1.4, 18.4, MATS.stConc);
  sign(-58.85, 8.4, 0, -Math.PI / 2, '澄　灣　大　橋', 'CHENGWAN STRAIT BRIDGE · 240 M', 12, '#2a2c2e', '#b8342a');

  // ===== 澄灣大橋 (240 m) =====
  {
    for (const [a, b] of [[ST_W, ST_GAP[0]], [ST_GAP[1], ST_E]]) {
      box((a + b) / 2, -0.7, 0, b - a, 1.4, 15, MATS.stConc);
      box((a + b) / 2, -1.5, -7.2, b - a, 0.5, 0.6, MATS.stRed); box((a + b) / 2, -1.5, 7.2, b - a, 0.5, 0.6, MATS.stRed);
    }
    for (const x of [-38, -14, 10, 34, 94, 118, 142, 166]) { box(x, (ST_SEA - 1.4) / 2 - 0.7, 0, 3, -ST_SEA + 1, 9, MATS.stConc); box(x, ST_SEA + 0.2, 0, 4, 0.6, 10, MATS.stDark); }
    for (const s of [-1, 1]) { rail(ST_W, s * 7.4, ST_GAP[0], s * 7.4); rail(ST_GAP[1], s * 7.4, ST_E, s * 7.4); }
    // 橋上的路燈與里程牌
    for (let x = -46; x < ST_E - 4; x += 20) { if (Math.abs(x - ST_MID) < 14) continue; for (const s of [-1, 1]) { line([x, 0, s * 7.2], [x, 7, s * 7.2], 0.07, MATS.stDark); box(x, 7.05, s * 6.4, 0.4, 0.16, 1.6, warm); } }
    for (const x of [4, 124]) sign(x, 2.6, -7.0, 0, x < ST_MID ? '往 東岸 →' : '東岸 還有 60 m', 'CHENGWAN EAST', 3.4, '#1d3a2c');
    // 開合橋的兩座橋塔 (在橋面外側的水上)、頂上的人行天橋、斜拉索
    for (const dx of [-9, 9]) for (const s of [-1, 1]) {
      const x = ST_MID + dx, z = s * 9.6;
      box(x, (ST_SEA + 22) / 2, z, 3.2, 22 - ST_SEA, 3.2, MATS.stRed);
      box(x, 22.6, z, 4, 1.2, 4, MATS.stDark); box(x, 6, z - s * 1.65, 1.6, 2, 0.1, warm);
      for (let y = 2; y < 21; y += 4.5) box(x, y, z, 3.4, 0.25, 3.4, MATS.stDark);
      for (const d of [12, 20, 28, 36, 44]) line([x, 20, z], [x + Math.sign(dx) * d, 0.2, s * 7.6], 0.05, MATS.stCable);
      line([x, 20, z], [x - Math.sign(dx) * 2.6, 0.4, s * 7.6], 0.05, MATS.stCable);
    }
    for (const s of [-1, 1]) box(ST_MID, 19.5, s * 9.6, 18, 1.4, 2.2, MATS.stRed);
    box(ST_MID, 21.2, 0, 2.2, 1.2, 21, MATS.stDark);
    for (const x of [ST_GAP[0] - 1.6, ST_GAP[1] + 1.6]) box(x, -2.2, 0, 3, 2.4, 15.6, MATS.stDark);
    // 橋上廢棄的車:留出兩條車道能跑
    addCar(-44, -3.6, Math.PI / 2); addCar(-38, 3.4, -Math.PI / 2 + 0.25); addCar(-22, -1, Math.PI / 2 + 0.3); addCar(-4, 4.5, -Math.PI / 2);
    addCar(12, -4, Math.PI / 2 - 0.2); addCar(30, 2.6, -Math.PI / 2); addCar(44, -3.2, Math.PI / 2 + 0.15);
    addCar(84, 4.2, -Math.PI / 2 - 0.3); addCar(98, -3.6, Math.PI / 2); addCar(116, 1.2, -Math.PI / 2 + 0.4); addCar(134, -4.4, Math.PI / 2); addCar(150, 3.8, -Math.PI / 2); addCar(170, -1.6, Math.PI / 2 - 0.3);
    container(-30, 4.2, true); container(108, -4.2, true); container(160, 4.4, true);
    cratesAt([[26, -5.5, 1.2], [27.2, -5.5, 1.2], [140, 5.6, 1.2]]);
    sign(ST_GAP[0] - 0.6, 2.2, -6.2, -Math.PI / 2, '開合橋段', 'BASCULE SPAN', 2.6, '#3a2a1a', '#ffb02a');
    sign(ST_GAP[1] + 0.6, 2.2, 6.2, Math.PI / 2, '開合橋段', 'BASCULE SPAN', 2.6, '#3a2a1a', '#ffb02a');
    for (const z of [-8.6, 8.6]) box(ST_E + 2, 4, z, 1.2, 8, 1.2, MATS.stConc);
    box(ST_E + 2, 8.4, 0, 1.6, 1.4, 18.4, MATS.stConc);
    sign(ST_E + 2.85, 8.4, 0, Math.PI / 2, '澄灣大橋　東岸', 'CHENGWAN EAST', 10, '#2a2c2e', '#b8342a');
  }

  // ===== 東岸:收費站 =====
  {
    for (const z of [-13, -7, -1, 5, 11]) { addBlock(201.4, z - 1.2, 204.6, z + 1.2, 2.6, 'concrete'); box(203, 1.6, z, 2.6, 1.3, 2.0, MATS.stGlass); box(203, 2.9, z, 3.4, 0.3, 2.8, MATS.stWhite); }
    for (const z of [-16, 16]) for (const x of [199, 207]) { addBlock(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 6, 'concrete'); }
    box(203, 6.3, 0, 12, 0.6, 34, MATS.stWhite); box(203, 5.8, -17.2, 12, 0.9, 0.2, MATS.stRed);
    sign(203, 5.7, 17.15, 0, '澄灣大橋　東岸收費站', 'EAST TOLL PLAZA', 10, '#2a2c2e', '#b8342a');
    for (const z of [-15, -9, -3, 3, 9, 15]) { box(198.5, 0.6, z, 0.25, 1.2, 0.25, MATS.stYel); }
    addCar(212, -10, -Math.PI / 2 + 0.1); addCar(218, 9, Math.PI / 2); addCar(194, 6, 0.4);
    cratesAt([[224, -15, 1.2], [224, -13.8, 1.2]]); addSandbags(222, 14, 226, 15);
  }
  // ===== 修車廠 (發動機) [230,18]-[248,32],屋頂 5 m,大門朝東 =====
  {
    addBlock(247.6, 18, 248, 21.5, 5, 'wall'); addBlock(247.6, 28.5, 248, 32, 5, 'wall'); addBlock(247.6, 21.5, 248, 28.5, 1.4, 'wall', 3.6);
    slab(229.7, 17.7, 248.3, 32.3, 5.3, 0.3, 'concrete');
    pointLights([[238, 4.4, 25]], 0xffe8c0, 1.6, 16);
    sign(248.1, 4.4, 25, Math.PI / 2, '大成汽車修理廠', 'DACHENG AUTO REPAIR', 6, '#2e2a26', '#e0662c');
    for (const x of [233, 239]) for (const z of [22, 28]) line([x, 0, z], [x, 4.6, z], 0.08, MATS.stYel);
    line([233, 4.6, 22], [239, 4.6, 22], 0.07, MATS.stYel); line([233, 4.6, 28], [239, 4.6, 28], 0.07, MATS.stYel); line([236, 4.6, 22], [236, 4.6, 28], 0.07, MATS.stYel);
    line([236, 4.6, 25], [236, 1.4, 25], 0.02, MATS.stCable);
    for (let i = 0; i < 4; i++) addBlock(230.2, 19 + i * 1.4, 231.2, 20.2 + i * 1.4, 1.9, 'container');
    addCar(242, 21.4, Math.PI / 2); cratesAt([[231, 30.5, 1.1], [232.2, 30.5, 1.1]]);
  }
  // ===== 加油站 (汽油) [256,-30]-[288,-8] =====
  {
    for (const x of [262, 282]) for (const z of [-24, -14]) addBlock(x - 0.35, z - 0.35, x + 0.35, z + 0.35, 5.4, 'concrete');
    box(272, 5.6, -19, 26, 0.5, 14, MATS.stWhite); box(272, 5.3, -26.1, 26, 0.7, 0.2, MATS.stRed); box(272, 5.3, -11.9, 26, 0.7, 0.2, MATS.stRed);
    for (const x of [267, 277]) { addBlock(x - 0.5, -20, x + 0.5, -18, 1.6, 'concrete'); box(x, 1.2, -19, 0.8, 1.0, 1.6, MATS.stRed); box(x, 1.75, -19, 0.6, 0.3, 1.2, warm); }
    pointLights([[272, 5, -19]], 0xfff0d0, 1.5, 18);
    { const p = box(258, 7, -9, 0.6, 14, 0.6, MATS.stSteel); p.castShadow = false; box(258, 13.6, -9, 4, 2.4, 0.4, MATS.stRed).material = rfPaint('stGas', 256, 160, c => { c.fillStyle = '#b8261c'; c.fillRect(0, 0, 256, 160); c.fillStyle = '#fff'; c.font = 'bold 60px sans-serif'; c.fillText('澄油', 66, 80); c.font = 'bold 26px sans-serif'; c.fillText('CHENG OIL 24H', 34, 132); }, true); }
    addBlock(280, -30, 288, -26, 3.4, 'wall2'); sign(284, 2.8, -25.95, 0, '便利商店', 'MART', 3, '#1d3a5a');
    addCar(264, -27, 0.1); addCar(286, -12, Math.PI / 2);
  }
  // ===== 東岸變電所 [332,-50]-[368,-20]:變壓器、圍籬、電閘 =====
  {
    sign(329.8, 4.2, -12, Math.PI / 2, '台電澄灣變電所', 'CHENGWAN SUBSTATION', 6, '#1d3a5a', '#e8c23a');
    for (const [x, z] of [[340, -44], [352, -44], [364, -44], [340, -27], [364, -27]]) {
      addBlock(x - 2.2, z - 1.8, x + 2.2, z + 1.8, 3.2, 'container');
      box(x, 3.6, z, 4.6, 0.3, 3.8, MATS.stDark);
      for (const dx of [-1.2, 0, 1.2]) { line([x + dx, 3.6, z], [x + dx, 5.2, z], 0.12, MATS.stWhite); box(x + dx, 5.3, z, 0.3, 0.2, 0.3, MATS.stDark); }
    }
    for (const x of [336, 348, 360]) { line([x, 0, -36], [x, 9, -36], 0.16, MATS.stSteel); line([x - 2, 8.6, -36], [x + 2, 8.6, -36], 0.08, MATS.stSteel); }
    line([336, 8.6, -36], [360, 8.6, -36], 0.03, MATS.stCable);
    // 圍籬 (看得見的鐵網;西側留出入口)
    for (const [x1, z1, x2, z2] of [[332, -50.3, 368, -50.3], [332, -19.7, 368, -19.7], [368.3, -50, 368.3, -20], [332, -50, 332, -42], [332, -28, 332, -20]]) rail(x1, z1, x2, z2);
    addBlock(331.6, -50, 332, -42, 2.6, 'container'); addBlock(331.6, -28, 332, -20, 2.6, 'container');
    // 電閘控制箱
    addBlock(348, -38, 352, -34.6, 2.4, 'concrete'); box(350, 2.5, -36.3, 4.2, 0.2, 3.8, MATS.stDark);
    pointLights([[350, 4, -30]], 0xfff0d0, 1.3, 16);
    addCar(328, -8, Math.PI / 2 - 0.2); addCar(346, 2.6, -Math.PI / 2); cratesAt([[366, -22, 1.2], [334, -22, 1.2]]);
  }
  // ===== 陸軍營區 [256,52]-[324,80]:大門、崗哨、倉庫 (輪胎)、車場 =====
  {
    sign(272, 5.6, 48.95, Math.PI, '陸軍澄灣營區', 'ARMY CHENGWAN BASE', 7, '#2c3420', '#e8c23a');
    for (const x of [267.2, 276.8]) addBlock(x - 0.8, 48.2, x + 0.8, 51.8, 5.2, 'concrete');
    box(272, 5.2, 50, 11, 0.8, 1.6, MATS.stOlive);
    addBlock(278, 46.8, 281.4, 48, 2.8, 'wall2');
    addSandbags(264, 46.6, 267, 47.4); addSandbags(277, 46.6, 280, 47.4);
    addBlock(304, 73, 311.5, 73.4, 5.5, 'wall2'); addBlock(316.5, 73, 324, 73.4, 5.5, 'wall2'); addBlock(311.5, 73, 316.5, 73.4, 1.6, 'wall2', 3.9);
    addBlock(304, 73, 304.4, 80.6, 5.5, 'wall2'); addBlock(323.6, 73, 324, 80.6, 5.5, 'wall2');
    slab(303.7, 72.7, 324.3, 80.9, 5.8, 0.3, 'concrete');
    pointLights([[314, 4.8, 77]], 0xffe8c0, 1.5, 14);
    sign(314, 4.6, 72.95, Math.PI, '補給倉庫', 'SUPPLY DEPOT', 4, '#2c3420');
    for (const [x, z] of [[306, 78.5], [320, 78.5]]) cratesAt([[x, z, 1.2], [x + 1.2, z, 1.2], [x + 0.6, z, 1.1, 1.2]]);
    for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.22, 8, 16), MATS.stDark); t.rotation.x = Math.PI / 2; t.position.set(321.6, 0.22 + i * 0.44, 76 + (i % 2) * 0.2); DECOR.add(t); }
    addSandbags(258, 54, 262, 55); addSandbags(284, 54, 288, 55); addSandbags(258, 72, 259, 76);
    for (const x of [264, 278]) { box(x, 1.4, 76, 8, 2.8, 5, camo); box(x, 3.1, 76, 8.4, 0.5, 5.4, MATS.stOlive); }
    container(262, 63, false); container(262, 63, false, 1); container(316, 55, true);
    for (let i = 0; i < 4; i++) box(284 + i * 6, 0.02, 75, 0.2, 0.02, 4, MATS.stYel);
    solid(ST_TRUCK[0] - 4.6, ST_TRUCK[1] + ST_TRUCK_Z - 1.2, ST_TRUCK[0] + 4.4, ST_TRUCK[1] + ST_TRUCK_Z + 1.2, 2.4, 'metal');
    solid(324.4, 60, 325, 76, 3, 'metal');
    for (const z of [63.4, 72.6]) addBlock(324, z - 0.6, 325.4, z + 0.6, 4.2, 'concrete');
    addBlock(324, 52, 324.4, 62.8, 3.2, 'wall2');
    sign(324.2, 4.6, 68, -Math.PI / 2, '後門 　車輛出口', 'VEHICLE EXIT', 4.4, '#2c3420');
    flat(460, 68, 260, 8, asphalt, 0.01, 65, 2);
  }
  // ===== 東岸其他街景 =====
  addCar(238, -2.6, Math.PI / 2); addCar(268, 2.8, -Math.PI / 2 + 0.2); addCar(306, -2.4, Math.PI / 2); addCar(252, -44, 0.1); addCar(292, 20, Math.PI);
  addCar(226, 44, Math.PI / 2 - 0.2); addCar(300, 44, -Math.PI / 2); addCar(214, -36, Math.PI / 2); addCar(318, -58, Math.PI / 2); addCar(271, 30, 0);
  cratesAt([[254.8, 30, 1.1], [294.8, -40, 1.2], [232, -52, 1.2], [233.2, -52, 1.2], [324, 2, 1.2]]);
  container(198, -58, true); container(314, -58, true); container(314, -58, true, 1);
  sign(228.2, 3.4, -4.5, Math.PI / 2, '澄灣大道', 'CHENGWAN AVE.', 3.6); sign(252, 3.6, 48.1, 0, '新生路', 'XINSHENG RD.', 3);
  // 路燈
  for (const [x, z] of [[-110, -54.5], [-118, -14], [-94, 30], [-70, -20.5], [-70, 20.5], [-174, -30.5], [-174, 39.5], [-206, 10.5], [-190, 46.5], [-150, 45.5],
    [198, -18.5], [198, 18.5], [238, 5.6], [278, 5.6], [318, 5.6], [252.5, -20], [292.5, 30], [228, 39.5], [308, 47.6], [330, -30], [356, 5.6]]) {
    line([x, 0, z], [x, 6.4, z], 0.07, MATS.stDark); box(x, 6.5, z, 0.6, 0.18, 0.3, warm);
  }
  // 停泊的漁船、海峽裡的貨輪
  ckFishing(-129.5, ST_SEA + 0.05, -71, Math.PI / 2 + 0.04, 11, 1); ckFishing(-92, ST_SEA + 0.05, -66.6, 0.03, 12, 2); ckFishing(-160, ST_SEA + 0.05, -66.4, Math.PI, 10, 0); ckFishing(236, ST_SEA + 0.05, -66.5, 0, 12, 3);
  ckCargo(70, ST_SEA, -190, 0.12, 116, 2); ckCargo(40, ST_SEA, 150, 2.9, 104, 0, { bulk: true });
  // 遠方:海峽兩岸的天際線、北邊的山
  {
    const far = MATS.stFar || (MATS.stFar = new THREE.MeshBasicMaterial({ color: 0x8a94a0, fog: true }));
    for (let i = 0; i < 66; i++) { const x = -220 + i * 9 + srand() * 4, h = 12 + srand() * 34; box(x, h / 2, 130 + srand() * 30, 7 + srand() * 6, h, 8, far).castShadow = false; }
    for (let i = 0; i < 20; i++) { const z = -60 + i * 8 + srand() * 4, h = 14 + srand() * 30; box(-270 - srand() * 20, h / 2, z, 9, h, 8, far).castShadow = false; box(420 + srand() * 30, h / 2, z, 9, h, 8, far).castShadow = false; }
  }
  BLOCK_Y = 0;
}

// ======================================================================
//  場景 (每一章開局重建):交通艇、開合橋面、機槍、軍用卡車
// ======================================================================
function straitScene() {
  const root = campaignGroup(scene);
  // 全域地面與地面陰影貼圖會蓋住海面:這張圖不用
  for (const o of scene.children) if (o.isMesh && ((o.renderOrder === -2 && o.geometry && o.geometry.type === 'PlaneGeometry') || (o.renderOrder === -1 && o.material && o.material.blending === THREE.CustomBlending))) o.visible = false;
  // 交通艇:開場從海上駛來,停在渡輪碼頭東側
  zmMats(); const boat = zmBoatMesh(); root.add(boat);
  const B0 = new V3(-104, ST_SEA + 0.35, -150), B1 = new V3(-111.6, ST_SEA + 0.35, -71);
  boat.position.copy(B1);
  const st = { horn: 0 };
  zxBridgeScene(root); zxGunScene(root); zxTruckScene(root);
  return { root, shade: 0.98, animate(t) {
    const C = ZM.cine;
    if (C && zmCine()) {
      const k = t - C.t0, u = clamp(k / 4.8, 0, 1), e = 1 - Math.pow(1 - u, 3);
      boat.position.lerpVectors(B0, B1, e); boat.position.y = ST_SEA + 0.35 + Math.sin(t * 1.3) * 0.08;
      boat.rotation.set(Math.sin(t * 0.9) * 0.02, -0.08 * (1 - e), Math.sin(t * 1.1) * 0.03);
      if (u < 1 && Math.random() < 0.6) PS.soft.spawn(new V3(boat.position.x + rand(-1, 1), ST_SEA + 0.4, boat.position.z - 4.6), new V3(rand(-0.8, 0.8), rand(0.2, 0.6), -rand(0.5, 1.5)), [0.85, 0.88, 0.9], rand(0.8, 1.4), 0.5, 2, 0.5, -0.02, 0.4);
      if (k > (st.snd || 0) && u < 1) { st.snd = k + 1.1; Snd.play('zRotor', { pos: boat.position.clone(), vol: 0.9, rate: 0.45, range: 40, curve: 1 }); }
    } else { boat.position.copy(B1); boat.position.y = ST_SEA + 0.35 + Math.sin(t * 1.1) * 0.06; boat.rotation.set(Math.sin(t * 0.7) * 0.015, 0, Math.sin(t * 0.9) * 0.02); }
    zxBridgeAnim(t);
  } };
}
