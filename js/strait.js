'use strict';
// ======================================================================
//  澄灣 (屍潮求生第十章專用,1114 × 168 m)
//   西岸舊港區:渡輪碼頭 → 濱海街 → 老街、港務局 → 橋頭廣場 (兩座格林機槍台、備用發電機) → 北側的橋控室
//   澄灣大橋 (440 m,東側三分之一處有 12 m 開合橋) → 東岸新市區:收費站、修車廠、加油站、變電所、陸軍營區
//   → 營區後門 → 濱海公路 (開軍卡衝出去,320 m)
//  海面在 -3.2,陸地與橋面在 0;水面上方有看不見的護欄 (1.6 m),人不會掉進海裡
// ======================================================================
const ST_SEA = -3.2;
const ST_W = -56, ST_E = 384;        // 西岸、東岸的堤岸線 (中間是 440 m 的大橋)
const ST_GAP = [238, 250];           // 開合橋段
const ST_MID = 244;
const ST_CITY = 576;                 // 東岸市區的邊界;再往東是濱海公路
const ST_TRUCK = [496, 64];          // 軍用卡車旁的上車點
const ST_TRUCK_Z = 4.2;              // 卡車停在上車點北邊
// 公路上的廢棄車輛 [x, z, 轉角]:開車時要繞過去
const ST_WRECK = [[612, 63.4, 1.45], [642, 72.6, 1.8], [676, 64.4, 1.3], [704, 73.4, 1.57], [736, 66.2, 1.2], [768, 72.8, 1.75], [800, 62.8, 1.5], [832, 71.6, 1.9]];
const stWater = (x, z) => (x > ST_W && x < ST_E) || z < -62;
function stZone(x, z) {
  if (x < ST_W) return 0;
  if (x <= ST_E) return 1;
  if (x > 524.6 && z > 56) return 4;            // 後門外的公路
  return x > 456 && z > 50 ? 3 : 2;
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
    [-84, 20, -62, 68],      // 廣場北邊的引道停車場,盡頭是橋控室
    // ---- 澄灣大橋 ----
    [ST_W, -7, ST_E, 7],
    // ---- 東岸:收費站、新市區、變電所、陸軍營區 ----
    [384, -62, 390, 80],     // 東岸堤岸
    [390, -18, 428, 18],     // 收費站廣場
    [390, -62, 570, -54],    // 南岸步道
    [428, -5, 570, 5],       // 澄灣大道 (東西)
    [448, -54, 456, 48],     // 新生路 (南北)
    [488, -54, 496, 48],     // 港東路 (南北)
    [390, 40, 526, 48],      // 營前路 (東西)
    [390, -40, 526, -32],    // 海港路 (東西)
    [468, -32, 474, 40],     // 後巷
    [430, 18, 448, 32],      // 修車廠 (室內)
    [456, -30, 488, -8],     // 加油站
    [526, -54, 532, 5],      // 變電所前路
    [532, -50, 568, -20],    // 東岸變電所
    [468, 48, 476, 52],      // 營區大門
    [456, 52, 524, 80],      // 陸軍營區
    [524, 64, 530, 72],      // 營區後門 (卡車從這裡開出去)
    [530, 60, 578, 76],      // 後門外的路
    [576, 58, 896, 78],      // 濱海公路
    [448, 48, 456, 70],      // 營區西側的巷子 (圍牆被撞開之後,屍群從這裡湧進來)
  ],
  layout: { x0: -214, z0: -84, w: 1114, h: 168 }, bounds: { minX: -212, maxX: 898, minZ: -80, maxZ: 81 },
  // 水上的格子沉到水下;一格同時跨到陸地時,陸地那一段自己蓋
  blockH: (x1, z1, w, h, H0) => {
    BLOCK_Y = 0;
    const x2 = x1 + w, z2 = z1 + h;
    const wet = (x2 > ST_W && x1 < ST_E) || z1 < -62 || x2 > ST_CITY;
    if (!wet) return H0;
    if (z2 > -62) for (const [a, b] of [[x1, Math.min(x2, ST_W)], [Math.max(x1, ST_E), Math.min(x2, ST_CITY)]]) if (b - a > 0.01) addBlock(a, Math.max(z1, -62), b, z2, H0, 'wall', 0, { trim: true });
    BLOCK_Y = -40; return 0.05;
  },
  sites: { A: { x1: -92, z1: -20, x2: -62, z2: 20, plant: [-76, 0] }, B: { x1: 390, z1: -18, x2: 428, z2: 18, plant: [408, 0] } },
  spawn: { T: { x: -119, z: -58 }, CT: { x: 408, z: 0 } }, hostages: [], hostageRoom: [-119, -58], rescue: { x: 408, z: 0, r: 8 },
  pts: { tsp: [-119, -58], ctsp: [408, 0], A: [-76, 0], B: [408, 0] },
  zmRoute: [[-119, -58], [-106, 22], [-190, 56], [-76, 0], [-75, 61], [418, 0], [540, -30], [478, 44], [492, 61], [519, 66]],
  zmTruck: { E: ST_TRUCK.slice() },
  zmSpot: { bridge: [-75, 63.4], key: [[-190, 60.6], [479.6, 45.6]], alarm: [[-79.2, -2], [550, -32.4], [521, 62.2]], parts: [492.6, 66.2], truck: [499.2, 66.6] },
  zmParts: [{ type: 'engine', p: [436, 25] }, { type: 'tire', p: [515, 77] }, { type: 'fuel', p: [465, -19] }, { type: 'fuel', p: [479, -19] }],
  zmGuns: [{ x: -66, z: -13, y: 2.0, yaw: Math.PI / 2, arc: 9 }, { x: -66, z: 13, y: 2.0, yaw: Math.PI / 2, arc: 9 }],   // arc 9 = 可以轉一整圈
  zmBridge: { gap: ST_GAP, z: [-7, 7], east: ST_E, west: ST_W, sec: 120 },
  zmExitGate: { x: 524.7, z1: 64, z2: 72, h: 3.6 },   // 營區後門 (js/convoy.js)
  zmGates: [{ r: [468, 49.6, 476, 50.4, 4.4], at: 7 }, { r: [455.6, 57, 456.4, 65, 3.2], at: 7, rubble: 1 }],
  zmSpawnBlock: n => stSpawnBlock(n),
  zmLocked: (x, z) => stZone(x, z) === 3 && zmZoneOpen() < 1,
  zmBarrels: [
    [-128, -50], [-127, -51], [-104, -42], [-60, -44], [-60, -30],
    [-140, -26], [-100, 6], [-118, 50], [-95, 70], [-130, 44],
    [-88, -18], [-89, -17], [-64, 19], [-90, 14], [-82.6, 26], [-63.4, 34], [-81, 48], [-90, -8], [-59, -22],
    [-6, 5.8], [58, -5.6], [112, 5.6], [176, -5.8], [214, 5.6], [300, -5.6], [350, 5.6],
    [-174, -40], [-165, -8], [-152, -18], [-206, 6], [-196, 66], [-182, 48], [-174, 30],
    [392, -16], [392, 16], [426, 16], [438, 2], [452, -50], [478, -36], [494, 30],
    [432, 30], [484, -12], [506, 2], [462, 56], [520, 54], [458, 78],
    [530, -40], [536, -24], [564, -46], [540, 2], [560, -2],
  ],
  zmLore: [
    { p: [-119, -48], r: 8, t: [['江予', '碼頭的廣播在放撤離通知……日期是四天前。'], ['長汐艦', '澄灣大橋已經封閉。陸軍說會在東岸等到中午。']] },
    { p: [-106, 22], t: [['江予', '（藥局櫃台的字條）「橋控室鎖起來了，鑰匙在老街的港務局。」']] },
    { p: [-174, -12], r: 9, t: [['江予', '老街市場……攤子上的東西都沒人收。牠們是一下子全湧出來的。']] },
    { p: [-190, 56], r: 8, t: [['江予', '港務局。值班表上最後一個名字畫了紅圈。']] },
    { p: [-76, 0], r: 9, t: [['江予', '沙包台上那兩挺是格林機槍，可以轉一整圈。等一下會用到。']] },
    { p: [92, 0], r: 12, t: [['江予', '陸軍的封鎖線……沙包、貨櫃，全都沒擋住。']] },
    { p: [244, 0], r: 10, t: [['江予', '這就是開合橋段。升起來之後，西岸就只剩牠們了。']] },
    { p: [408, 0], t: [['廣播', '（收費亭）「陸軍營區已撤離。陸軍營區已撤離。請勿前往。」']] },
    { p: [550, -30], r: 9, t: [['江予', '變電所的閘門是拉下來的。營區大門吃這裡的電。']] },
    { p: [488, 64], r: 9, t: [['江予', '引擎、輪胎、油箱……整台車都被拆過了。有人想把它修好，沒來得及。']] },
  ],
  zmCinePan: [[-82, 6, -118], [-104, 3.6, -88], [-118, 4.6, -40], [-108, 1.8, -96]],
  noDecor: (x, z) => stWater(x, z) || (x > 428 && x < 450 && z > 16 && z < 34) || (x > 522 && z > 58 && z < 78),
  noCity: true, haze: 0.1,
  theme: { tex: { wall: 'wall_town', wall2: 'wall_brick', ground: 'ground_asphalt', concrete: 'concrete', crate: 'crate', container: 'container' },
    albedo: { wall: 0.5, wall2: 0.42, concrete: 0.46 }, sun: 0xffe2c0, sunI: 2.1, hemi: [0xb8cce0, 0x7a7266, 0.78], fog: 0xb9c6cf, fogD: 0.0036, sunDir: [0.55, 0.42, -0.6] },
  build: buildStrait,
};

// 第十章:長汐艦不收人,交通艇改駛澄灣 — 升橋把屍群關在西岸,修好軍卡開進內陸
const ZM_CHAPTER_10 = {
  map: 'strait', atmos: 'map', cineT: 'sea', near: true, gate: true, shock: true, hot: true, parked: true, convoy: true, siege: 3, next: null,
  tag: '第十章', name: '升橋之前', start: '澄灣渡輪碼頭', end: ['truck', '軍用卡車'], win: '衝出澄灣',
  route: [['cp', '濱海街藥局'], ['key', '老街港務局'], ['alarm', '橋頭廣場'], ['bridge', '橋控室'], ['cp', '東岸收費站'], ['alarm', '東岸變電所'], ['key', '營區崗哨'], ['parts', '軍用卡車'], ['alarm', '營區後門']],
  open: [['江予', '長汐艦不收我們了……艦上有人開始咳嗽，他們把舷梯收起來了。'], ['長汐艦', '交通艇，改駛澄灣。陸軍在跨海大橋東岸的營區集結，那邊有車送你們進內陸。'], ['江予', '碼頭上全是人影……不對，那不是人。靠岸了，準備開槍！']],
  story: [null,
    { goal: '殺出碼頭，到濱海街的藥局補給', done: ['濱海街藥局', '櫃台上的字條：「大橋中段是開合橋，橋控室在橋頭廣場 — 門鎖著，鑰匙在老街的港務局。」'],
      talk: [['長汐艦', '澄灣大橋中段可以升起來。橋頭的橋控室還有備用電源。'], ['江予', '先繞去老街拿鑰匙。西邊巷子窄，跟緊！']] },
    { goal: '穿過西邊的老街，到港務局拿橋控室鑰匙', act: '拿走橋控室鑰匙', done: ['橋控室鑰匙', '鑰匙圈上掛著牌子：「先發動廣場的備用發電機。升橋 120 秒。按下去警報會響，橋上的人自己跑。」'],
      talk: [['江予', '警報一響，整個西岸的屍群都會被引過來。按下去之前，所有人都要準備好往東岸跑。']] },
    { goal: '回到橋頭廣場，發動備用發電機 — 先派人上機槍台', act: '發動備用發電機', fin: 70, on: ['發電機發動了 — 屍群從四面八方衝過來了!', '橋控室要 {s} 秒才有電 · 上格林機槍守住廣場!'], off: ['橋控室有電了!', '{next}'],
      talk: [['江予', '橋控室在廣場北邊，走過去要一段路。先把發電機打開，那東西會吵醒整個西岸。'], ['江予', '兩挺格林機槍都能轉一整圈。上去的人別急著放手！']],
      offTalk: [['江予', '有電了！派人往北跑，去橋控室按升橋鈕。機槍手留在台上，幫跑的人開路！']] },
    { goal: '派人往北衝到橋控室按升橋鈕 — 機槍手掩護', act: '按下升橋鈕', off: ['大橋升起來了!', '西岸的屍群被擋在斷開的橋面另一頭 · {next}'],
      talk: [['江予', '警報響了！橋上也有東西在動……有一隻特別大的。別停下來，一路衝到對岸！']] },
    { goal: '過橋後，到東岸收費站補給', done: ['東岸收費站', '收費亭的廣播一直重播：「陸軍營區已撤離，請勿前往。」', '#a6d8ff'],
      talk: [['長汐艦', '營區大門是電動的。東岸停電了，要先去變電所把電送回去。']] },
    { goal: '營區停電了 — 到東岸變電所合上電閘', act: '合上電閘', on: ['電閘合上了 — 警報響了!', '變電所要 {s} 秒才能把電送到營區 · 撐住!'], off: ['營區有電了', '{next}'],
      talk: [['江予', '變電所在澄灣大道盡頭。合上電閘之後一定會很吵，準備好守住！']] },
    { goal: '到營區崗哨拿門禁卡，打開營區大門', act: '拿走門禁卡', done: ['營區大門打開了', '車場裡只剩一台軍用卡車。'],
      talk: [['江予', '只剩這一台？引擎蓋是開的……過去看看。']] },
    { goal: '到車場檢查軍用卡車', done: ['卡車修好了！', '後門還關著 — 先派人去把大門打開', '#9fe86a'],
      talk: [['江予', '發動機在修車廠，輪胎在營區倉庫，汽油去加油站拿兩桶。搬東西的人不能開槍，其他人掩護！']] },
    { goal: '打開營區後門，卡車才開得出去', act: '啟動大門馬達', fin: 24, on: ['大門開始打開了!', '老馬達要 {s} 秒才能把門拉開 · 外面的屍群聽到聲音了，守住!'], off: ['後門打開了!', '{next}'],
      talk: [['江予', '門太重，要等它慢慢拉開。守住門口！']], offTalk: [['江予', '門開了！回卡車那邊，一個人開車，其他人上車斗！']] },
    { goal: '回到軍用卡車 — 一人開車，其他人站上車斗' },
  ],
  truckTxt: { on: ['引擎發動了!', '老軍卡要暖車 {s} 秒 — 引擎聲把整座城的屍群都引過來了!'], hold: '引擎暖車中 {s} 秒 — 守住卡車!',
    ready: ['可以出發了!', '所有活著的隊友快到卡車旁 (黃圈) 上車 — 30 秒後就開車'], outro: '軍卡甩開最後一群，沿著海岸往內陸開。後照鏡裡，澄灣大橋始終沒有放下來…' },
  cine: ['11:04　長汐艦拒絕交通艇靠近。', '「改駛澄灣。陸軍在大橋東岸等你們。」'],
  intro: '一登陸就是屍群！殺到藥局，去老街拿鑰匙，再到橋頭守住廣場、衝過大橋，把牠們關在西岸。',
};

function buildStrait() {
  BLOCK_Y = 0;
  MAPDEFS.strait.noMount = false; camera.far = 1400; camera.updateProjectionMatrix();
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
  const yard = rfPaint('stYard', 512, 512, c => {      // 營區車場:水泥地磚、胎痕
    c.fillStyle = '#6e6c62'; c.fillRect(0, 0, 512, 512); noise(c, 512, 512, 12000, '#ffffff12', '#00000018');
    c.fillStyle = '#4c4a44'; for (const q of [0, 170, 340]) { c.fillRect(q, 0, 3, 512); c.fillRect(0, q, 512, 3); }
    for (let i = 0; i < 9; i++) { c.fillStyle = '#2a282428'; c.fillRect(0, srand() * 512, 512, 6 + srand() * 8); c.beginPath(); c.fillStyle = '#1c1a1638'; c.ellipse(srand() * 512, srand() * 512, 10 + srand() * 26, 8 + srand() * 18, 0, 0, TAU); c.fill(); }
  }, false, { roughness: 0.94 });
  const grass = rfPaint('stGrass', 512, 512, c => {
    c.fillStyle = '#5b6238'; c.fillRect(0, 0, 512, 512); noise(c, 512, 512, 16000, '#8a8c5260', '#2c351c60');
    for (let i = 0; i < 60; i++) { c.fillStyle = i % 2 ? '#7a744824' : '#38442420'; c.beginPath(); c.ellipse(srand() * 512, srand() * 512, 20 + srand() * 50, 14 + srand() * 30, srand() * 3, 0, TAU); c.fill(); }
  }, false, { roughness: 1 });
  const camo = rfPaint('stCamo', 256, 256, c => {
    c.fillStyle = '#56603e'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 60; i++) { c.fillStyle = ['#3c4428', '#6c6a48', '#2e3222'][i % 3]; c.beginPath(); c.ellipse(srand() * 256, srand() * 256, 10 + srand() * 30, 6 + srand() * 18, srand() * 3, 0, TAU); c.fill(); }
  }, false, { roughness: 0.85 });

  // ===== 地面:陸地、碼頭;全域地面在 build 之後由場景隱藏,海面在 -3.2 =====
  flat(-134, 11, 156, 146, asphalt, 0.004, 39, 36);                 // 西岸
  flat((ST_E + ST_CITY) / 2, 11, ST_CITY - ST_E, 146, asphalt, 0.004, 48, 36);   // 東岸市區
  flat(ST_CITY + 280, 99, 560, 322, grass, 0.002, 70, 40);          // 市區外的草地
  flat(-119, -70, 10, 16, quay, 0.012, 2, 3);                       // 渡輪碼頭
  flat((ST_W + ST_E) / 2, 0, ST_E - ST_W, 14, deck, 0.016, 35, 1);             // 橋面
  for (const [x, z, w, d] of [[-136, -58, 148, 8], [-59, 9, 6, 142], [480, -58, 180, 8], [387, 9, 6, 142]]) flat(x, z, w, d, quay, 0.012, w / 8, d / 8);
  flat(472, -19, 32, 22, lot, 0.012, 4, 3); flat(490, 66, 68, 28, yard, 0.012, 8, 3); flat(550, -35, 36, 30, lot, 0.012, 5, 4); flat(-73, 44, 22, 48, lot, 0.012, 3, 6);
  flat(736, 68, 416, 20, deck, 0.018, 34, 1);                       // 濱海公路
  for (const [x, z, w, d] of [[-118, -8, 8, 112], [-95, 10, 6, 128], [-174, 10, 8, 128], [-136, -27, 148, 6], [-136, 7, 148, 6], [-136, 43, 148, 6], [-136, 71, 148, 6],
    [499, 0, 142, 10], [452, -3, 8, 102], [492, -3, 8, 102], [458, 44, 136, 8], [458, -36, 136, 8]]) {
    const p = flat(x, z, w, d, MATS.stDark, 0.008); p.material = MATS.stLane || (MATS.stLane = std({ color: 0x3a3a38, roughness: 0.95 }));
  }
  {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), sea); s.rotation.x = -Math.PI / 2; s.position.set(ST_MID, ST_SEA, 0); s.receiveShadow = true;
    const U = s.geometry.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 100, U.getY(i) * 100);
    scene.add(s);
    const foam = MATS.stFoam || (MATS.stFoam = new THREE.MeshBasicMaterial({ color: 0xd8e2e4, transparent: true, opacity: 0.32, depthWrite: false }));
    for (const [x, z, w, d] of [[ST_W - 0.6, 0, 1.2, 160], [ST_E + 0.6, 0, 1.2, 160], [-134, -62.6, 156, 1.2], [753, -62.6, 738, 1.2]]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), foam); f.rotation.x = -Math.PI / 2; f.position.set(x, ST_SEA + 0.03, z); DECOR.add(f); }
  }
  // 堤岸的石牆:海面到地面 (朝海的那一面)
  for (const [x, z, ry, w] of [[ST_W, 9, Math.PI / 2, 142], [ST_E, 9, -Math.PI / 2, 142], [-134, -62, Math.PI, 156], [753, -62, Math.PI, 738], [-114, -70, Math.PI / 2, 16], [-124, -70, -Math.PI / 2, 16], [-119, -78, Math.PI, 10]]) {
    const p = rfFace(DECOR, x, ST_SEA / 2, z, w, -ST_SEA, seawall, w / 8, 1); p.rotation.y = ry;
  }
  // 海上的護欄 (看不見,1.6 m 高,跳不過去) + 看得見的欄杆、繫纜樁
  for (const [x1, z1, x2, z2] of [[ST_W, 7, ST_E, 84], [ST_W, -84, ST_E, -7], [-214, -84, -124, -62], [-114, -84, ST_W, -62], [-124, -84, -114, -78], [ST_E, -84, 900, -62]]) solid(x1, z1, x2, z2, 1.6, 'concrete');
  const rail = (x1, z1, x2, z2) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / 2)); line([x1, 1.05, z1], [x2, 1.05, z2], 0.04, MATS.stSteel); line([x1, 0.55, z1], [x2, 0.55, z2], 0.03, MATS.stSteel); for (let i = 0; i <= n; i++) { const t = i / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t; line([x, 0, z], [x, 1.1, z], 0.035, MATS.stSteel); } };
  for (const [x1, z1, x2, z2] of [[ST_W - 0.3, -62, ST_W - 0.3, -7.5], [ST_W - 0.3, 7.5, ST_W - 0.3, 80], [ST_E + 0.3, -62, ST_E + 0.3, -7.5], [ST_E + 0.3, 7.5, ST_E + 0.3, 80], [-210, -62.3, -124, -62.3], [-114, -62.3, ST_W - 0.3, -62.3], [ST_E + 0.3, -62.3, 570, -62.3]]) rail(x1, z1, x2, z2);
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

  // ===== 橋頭廣場:備用發電機、兩座機槍台;北邊引道停車場的盡頭是橋控室 =====
  // 橋控室 [-81,57]-[-69,66],門在南面中間,屋頂 3.4 m
  {
    const H = 3.4, T = 0.3, dx = 5, dz = 47;           // 相對於舊位置的位移
    const B = (x1, z1, x2, z2, h, y) => addBlock(x1 + dx, z1 + dz, x2 + dx, z2 + dz, h, 'wall2', y || 0);
    B(-86, 18.7, -74, 19, H); B(-86, 10, -85.7, 19, H); B(-74.3, 10, -74, 19, H);
    B(-86, 10, -81.2, 10.3, H); B(-78.8, 10, -74, 10.3, H); B(-81.2, 10, -78.8, 10.3, H - 2.4, 2.4);
    slab(-86.3 + dx, 9.7 + dz, -73.7 + dx, 19.3 + dz, H + T, T, 'concrete');
    box(-80 + dx, H + 0.9, 9.7 + dz, 5.2, 1.2, 0.12, MATS.stDark).material = rfPaint('stBCR', 512, 120, c => { c.fillStyle = '#1b2a33'; c.fillRect(0, 0, 512, 120); c.fillStyle = '#ffcf3a'; c.font = 'bold 64px sans-serif'; c.fillText('橋 控 室', 120, 82); }, true);
    for (const x of [-84, -76]) { box(x + dx, 1.7, 9.98 + dz, 2.2, 1.1, 0.08, MATS.stGlass); }
    pointLights([[-80 + dx, 3.0, 14.5 + dz]], 0xffe2b0, 1.4, 12);
    box(-84.6 + dx, 1.1, 14.5 + dz, 1.0, 0.1, 5.5, MATS.stDark); box(-85.5 + dx, 1.8, 14.5 + dz, 0.1, 1.4, 5.8, MATS.stDark).material = rfPaint('stBMap', 512, 160, c => {
      c.fillStyle = '#081418'; c.fillRect(0, 0, 512, 160); c.strokeStyle = '#4ad8ff'; c.lineWidth = 6; c.beginPath(); c.moveTo(20, 90); c.lineTo(220, 90); c.lineTo(250, 40); c.moveTo(262, 40); c.lineTo(292, 90); c.lineTo(492, 90); c.stroke();
      c.fillStyle = '#ffd24a'; c.font = 'bold 22px monospace'; c.fillText('BASCULE  SPAN  CONTROL', 110, 140);
    }, true);
    for (let i = 0; i < 6; i++) box(-84.3 + dx, 1.2, 12.4 + dz + i * 0.8, 0.12, 0.05, 0.12, i % 2 ? greenL : redL);
    // 屋頂的警報器 (升橋倒數時會轉、會叫)
    line([-77 + dx, H + T, 12 + dz], [-77 + dx, H + T + 1.6, 12 + dz], 0.06, MATS.stDark); box(-77 + dx, H + T + 1.3, 12.35 + dz, 0.5, 0.4, 0.4, MATS.stDark);
  }
  for (const z of [-13, 13]) {
    addBlock(-68, z - 2, -64, z + 2, 2.0, 'concrete');
    stairs(-64, z - 1, -59, z + 1, '-x', 2.0);
    BLOCK_Y = 2.0;
    for (const [x1, z1, x2, z2] of [[-68, z - 2, -67.6, z + 2], [-68, z - 2, -64, z - 1.6], [-68, z + 1.6, -64, z + 2]]) addSandbags(x1, z1, x2, z2, 0.4);
    BLOCK_Y = 0;
  }
  sign(-66, 1.2, -15.05, Math.PI, '機槍台 A', 'GUN POST A', 2.6, '#3a3a20'); sign(-66, 1.2, 10.95, Math.PI, '機槍台 B', 'GUN POST B', 2.6, '#3a3a20');
  // 備用發電機 (守備關卡的開關就在旁邊)、拉往橋控室的電纜
  addBlock(-83.4, -3.2, -80.6, -0.8, 1.7, 'container'); box(-82, 1.85, -2, 2.4, 0.3, 2.0, MATS.stYel); line([-83, 1.7, -1.4], [-83, 3.0, -1.4], 0.09, MATS.stDark);
  for (const [a, b] of [[[-81, 0.05, -0.8], [-83.2, 0.05, 20.6]], [[-83.2, 0.05, 20.6], [-83.2, 0.05, 57]]]) line(a, b, 0.05, MATS.stCable);
  addSandbags(-90, -6, -86, -5); addSandbags(-90, 5, -86, 6); addSandbags(-80, 21, -76, 22); addSandbags(-72, -19, -68, -18.2);
  addCar(-86, 11.5, 0.5); addCar(-88, -13, -0.3);
  cratesAt([[-90, -18, 1.2], [-88.8, -18, 1.2], [-62.8, -19.2, 1.2]]);
  // 引道停車場:往橋控室要穿過這幾排車
  addCar(-81.6, 31, 0.08); addCar(-65, 29, Math.PI); addCar(-73, 35, Math.PI / 2); addCar(-81.4, 51.5, Math.PI / 2 - 0.2); addCar(-65.4, 50, 0.15);
  sign(-73, 4.2, 20.6, Math.PI, '橋控室 ↑', 'BRIDGE CONTROL', 3.6, '#17324a', '#ffcf3a'); for (const q of [-1.5, 1.5]) line([-73 + q, 0, 20.7], [-73 + q, 4.6, 20.7], 0.06, MATS.stSteel);
  for (const z of [-8.6, 8.6]) { box(-58, 4, z, 1.2, 8, 1.2, MATS.stConc); solid(-58.6, z - 0.6, -57.4, z + 0.6, 8, 'concrete'); }
  box(-58, 8.4, 0, 1.6, 1.4, 18.4, MATS.stConc);
  sign(-58.85, 8.4, 0, -Math.PI / 2, '澄　灣　大　橋', 'CHENGWAN STRAIT BRIDGE · 440 M', 12, '#2a2c2e', '#b8342a');

  // ===== 澄灣大橋 (440 m) =====
  {
    for (const [a, b] of [[ST_W, ST_GAP[0]], [ST_GAP[1], ST_E]]) {
      box((a + b) / 2, -0.7, 0, b - a, 1.4, 15, MATS.stConc);
      box((a + b) / 2, -1.5, -7.2, b - a, 0.5, 0.6, MATS.stRed); box((a + b) / 2, -1.5, 7.2, b - a, 0.5, 0.6, MATS.stRed);
    }
    for (const x of [-32, -4, 24, 52, 80, 108, 136, 164, 192, 220, 270, 298, 326, 354]) { box(x, (ST_SEA - 1.4) / 2 - 0.7, 0, 3, -ST_SEA + 1, 9, MATS.stConc); box(x, ST_SEA + 0.2, 0, 4, 0.6, 10, MATS.stDark); }
    for (const s of [-1, 1]) { rail(ST_W, s * 7.4, ST_GAP[0], s * 7.4); rail(ST_GAP[1], s * 7.4, ST_E, s * 7.4); }
    // 橋上的路燈與里程牌
    for (let x = -46; x < ST_E - 4; x += 20) { if (Math.abs(x - ST_MID) < 14) continue; for (const s of [-1, 1]) { line([x, 0, s * 7.2], [x, 7, s * 7.2], 0.07, MATS.stDark); box(x, 7.05, s * 6.4, 0.4, 0.16, 1.6, warm); } }
    for (const [x, t] of [[-20, '往 東岸 440 m →'], [70, '東岸 還有 314 m'], [170, '東岸 還有 214 m'], [310, '東岸 還有 74 m']]) sign(x, 2.6, -7.0, 0, t, 'CHENGWAN EAST', 3.4, '#1d3a2c');
    // 橋塔 (在橋面外側的水上)、頂上的橫梁、斜拉索。top = 塔高
    const tower = (x, top, cab) => { for (const s of [-1, 1]) {
      const z = s * 9.6;
      box(x, (ST_SEA + top) / 2, z, 3.2, top - ST_SEA, 3.2, MATS.stRed); box(x, top + 0.6, z, 4, 1.2, 4, MATS.stDark); box(x, 6, z - s * 1.65, 1.6, 2, 0.1, warm);
      for (let y = 2; y < top - 1; y += 4.5) box(x, y, z, 3.4, 0.25, 3.4, MATS.stDark);
      for (const d of cab) line([x, top - 2, z], [x + d, 0.2, s * 7.6], 0.05, MATS.stCable);
    } };
    for (const x of [28, 128, 336]) { tower(x, 26, [-44, -34, -24, -14, 14, 24, 34, 44]); box(x, 24, 0, 2.2, 1.6, 21, MATS.stRed); box(x, 9.5, 0, 1.6, 1.2, 17, MATS.stRed); }
    tower(ST_MID - 9, 22, [-44, -36, -28, -20, -12, 2.6]); tower(ST_MID + 9, 22, [44, 36, 28, 20, 12, -2.6]);
    for (const s of [-1, 1]) box(ST_MID, 19.5, s * 9.6, 18, 1.4, 2.2, MATS.stRed);
    box(ST_MID, 21.2, 0, 2.2, 1.2, 21, MATS.stDark);
    for (const x of [ST_GAP[0] - 1.6, ST_GAP[1] + 1.6]) box(x, -2.2, 0, 3, 2.4, 15.6, MATS.stDark);
    // 橋上廢棄的車:碰撞盒貼著車身,任何一段都至少留一條 4 m 以上的通道
    for (const [x, z, r] of [[-44, -4.4, 0], [-36, 4.6, 0.12], [-20, -4.6, 0.2], [-2, 4.6, 0], [14, -4.4, -0.15], [38, 4.8, 0], [52, -4.6, 0.1], [102, 4.4, -0.2], [118, -4.8, 0], [146, -4.4, 0.25], [158, 4.8, 0], [186, 4.4, -0.12], [200, -4.8, 0], [226, 4.6, 0.1],
      [264, -4.6, 0], [280, 4.6, -0.2], [306, 4.8, 0], [320, -4.4, 0.18], [346, -4.8, 0], [362, 4.6, 0.12]]) addCar(x, z, (z < 0 ? 1 : -1) * Math.PI / 2 + r);
    container(26, 5.2, true); container(128, 5.2, true); container(170, -5.2, true); container(292, -5.2, true); container(334, 5.2, true);
    // 陸軍的封鎖線:一前一後的沙包牆 (要繞著走)、拒馬、補給木箱
    for (const [x, z1, z2] of [[74, -6.8, 1.6], [84, -1.6, 6.8], [94, -6.8, 1.6]]) addSandbags(x, z1, x + 1, z2, 0.95);
    cratesAt([[70, -5.8, 1.2], [70, -4.6, 1.2], [89, 5.9, 1.2], [214, -6, 1.2], [356, -6, 1.2]]);
    { const g = ckMilTruck(true); g.position.set(208, 0, 1.2); g.rotation.y = 0.16; DECOR.add(g); for (let i = 0; i < 9; i++) { const o = (i - 4) * 0.95 + 0.4, X = 208 + Math.cos(0.16) * o, Z = 1.2 - Math.sin(0.16) * o; solid(X - 0.6, Z - 1.15, X + 0.6, Z + 1.15, i > 5 ? 2.7 : 1.9); } }
    sign(ST_GAP[0] - 0.6, 2.2, -6.2, -Math.PI / 2, '開合橋段', 'BASCULE SPAN', 2.6, '#3a2a1a', '#ffb02a');
    sign(ST_GAP[1] + 0.6, 2.2, 6.2, Math.PI / 2, '開合橋段', 'BASCULE SPAN', 2.6, '#3a2a1a', '#ffb02a');
    for (const z of [-8.6, 8.6]) { box(ST_E + 2, 4, z, 1.2, 8, 1.2, MATS.stConc); solid(ST_E + 1.4, z - 0.6, ST_E + 2.6, z + 0.6, 8, 'concrete'); }
    box(ST_E + 2, 8.4, 0, 1.6, 1.4, 18.4, MATS.stConc);
    sign(ST_E + 2.85, 8.4, 0, Math.PI / 2, '澄灣大橋　東岸', 'CHENGWAN EAST', 10, '#2a2c2e', '#b8342a');
  }

  // ===== 東岸:收費站 =====
  {
    for (const z of [-13, -7, -1, 5, 11]) { addBlock(401.4, z - 1.2, 404.6, z + 1.2, 2.6, 'concrete'); box(403, 1.6, z, 2.6, 1.3, 2.0, MATS.stGlass); box(403, 2.9, z, 3.4, 0.3, 2.8, MATS.stWhite); }
    for (const z of [-16, 16]) for (const x of [399, 407]) { addBlock(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 6, 'concrete'); }
    box(403, 6.3, 0, 12, 0.6, 34, MATS.stWhite); box(403, 5.8, -17.2, 12, 0.9, 0.2, MATS.stRed);
    sign(403, 5.7, 17.15, 0, '澄灣大橋　東岸收費站', 'EAST TOLL PLAZA', 10, '#2a2c2e', '#b8342a');
    for (const z of [-15, -9, -3, 3, 9, 15]) { box(398.5, 0.6, z, 0.25, 1.2, 0.25, MATS.stYel); }
    addCar(412, -10, -Math.PI / 2 + 0.1); addCar(418, 9, Math.PI / 2); addCar(394, 6, 0.4);
    cratesAt([[424, -15, 1.2], [424, -13.8, 1.2]]); addSandbags(422, 14, 426, 15);
  }
  // ===== 修車廠 (發動機) [430,18]-[448,32],屋頂 5 m,大門朝東 =====
  {
    addBlock(447.6, 18, 448, 21.5, 5, 'wall'); addBlock(447.6, 28.5, 448, 32, 5, 'wall'); addBlock(447.6, 21.5, 448, 28.5, 1.4, 'wall', 3.6);
    slab(429.7, 17.7, 448.3, 32.3, 5.3, 0.3, 'concrete');
    pointLights([[438, 4.4, 25]], 0xffe8c0, 1.6, 16);
    sign(448.1, 4.4, 25, Math.PI / 2, '大成汽車修理廠', 'DACHENG AUTO REPAIR', 6, '#2e2a26', '#e0662c');
    for (const x of [433, 439]) for (const z of [22, 28]) line([x, 0, z], [x, 4.6, z], 0.08, MATS.stYel);
    line([433, 4.6, 22], [439, 4.6, 22], 0.07, MATS.stYel); line([433, 4.6, 28], [439, 4.6, 28], 0.07, MATS.stYel); line([436, 4.6, 22], [436, 4.6, 28], 0.07, MATS.stYel);
    line([436, 4.6, 25], [436, 1.4, 25], 0.02, MATS.stCable);
    for (let i = 0; i < 4; i++) addBlock(430.2, 19 + i * 1.4, 431.2, 20.2 + i * 1.4, 1.9, 'container');
    addCar(442, 21.4, Math.PI / 2); cratesAt([[431, 30.5, 1.1], [432.2, 30.5, 1.1]]);
  }
  // ===== 加油站 (汽油) [456,-30]-[488,-8] =====
  {
    for (const x of [462, 482]) for (const z of [-24, -14]) addBlock(x - 0.35, z - 0.35, x + 0.35, z + 0.35, 5.4, 'concrete');
    box(472, 5.6, -19, 26, 0.5, 14, MATS.stWhite); box(472, 5.3, -26.1, 26, 0.7, 0.2, MATS.stRed); box(472, 5.3, -11.9, 26, 0.7, 0.2, MATS.stRed);
    for (const x of [467, 477]) { addBlock(x - 0.5, -20, x + 0.5, -18, 1.6, 'concrete'); box(x, 1.2, -19, 0.8, 1.0, 1.6, MATS.stRed); box(x, 1.75, -19, 0.6, 0.3, 1.2, warm); }
    pointLights([[472, 5, -19]], 0xfff0d0, 1.5, 18);
    { const p = box(458, 7, -9, 0.6, 14, 0.6, MATS.stSteel); p.castShadow = false; box(458, 13.6, -9, 4, 2.4, 0.4, MATS.stRed).material = rfPaint('stGas', 256, 160, c => { c.fillStyle = '#b8261c'; c.fillRect(0, 0, 256, 160); c.fillStyle = '#fff'; c.font = 'bold 60px sans-serif'; c.fillText('澄油', 66, 80); c.font = 'bold 26px sans-serif'; c.fillText('CHENG OIL 24H', 34, 132); }, true); }
    addBlock(480, -30, 488, -26, 3.4, 'wall2'); sign(484, 2.8, -25.95, 0, '便利商店', 'MART', 3, '#1d3a5a');
    addCar(464, -27, 0.1); addCar(486, -12, Math.PI / 2);
  }
  // ===== 東岸變電所 [532,-50]-[568,-20]:變壓器、圍籬、電閘 =====
  {
    sign(529.8, 4.2, -12, Math.PI / 2, '台電澄灣變電所', 'CHENGWAN SUBSTATION', 6, '#1d3a5a', '#e8c23a');
    for (const [x, z] of [[540, -44], [552, -44], [564, -44], [540, -27], [564, -27]]) {
      addBlock(x - 2.2, z - 1.8, x + 2.2, z + 1.8, 3.2, 'container');
      box(x, 3.6, z, 4.6, 0.3, 3.8, MATS.stDark);
      for (const dx of [-1.2, 0, 1.2]) { line([x + dx, 3.6, z], [x + dx, 5.2, z], 0.12, MATS.stWhite); box(x + dx, 5.3, z, 0.3, 0.2, 0.3, MATS.stDark); }
    }
    for (const x of [536, 548, 560]) { line([x, 0, -36], [x, 9, -36], 0.16, MATS.stSteel); line([x - 2, 8.6, -36], [x + 2, 8.6, -36], 0.08, MATS.stSteel); }
    line([536, 8.6, -36], [560, 8.6, -36], 0.03, MATS.stCable);
    // 圍籬 (看得見的鐵網;西側留出入口)
    for (const [x1, z1, x2, z2] of [[532, -50.3, 568, -50.3], [532, -19.7, 568, -19.7], [568.3, -50, 568.3, -20], [532, -50, 532, -42], [532, -28, 532, -20]]) rail(x1, z1, x2, z2);
    addBlock(531.6, -50, 532, -42, 2.6, 'container'); addBlock(531.6, -28, 532, -20, 2.6, 'container');
    // 電閘控制箱
    addBlock(548, -38, 552, -34.6, 2.4, 'concrete'); box(550, 2.5, -36.3, 4.2, 0.2, 3.8, MATS.stDark);
    pointLights([[550, 4, -30]], 0xfff0d0, 1.3, 16);
    addCar(528, -8, Math.PI / 2 - 0.2); addCar(546, 2.6, -Math.PI / 2); cratesAt([[566, -22, 1.2], [534, -22, 1.2]]);
  }
  // ===== 陸軍營區 [456,52]-[524,80]:大門、崗哨、倉庫 (輪胎)、車場 =====
  {
    sign(472, 5.6, 48.95, Math.PI, '陸軍澄灣營區', 'ARMY CHENGWAN BASE', 7, '#2c3420', '#e8c23a');
    for (const x of [467.2, 476.8]) addBlock(x - 0.8, 48.2, x + 0.8, 51.8, 5.2, 'concrete');
    box(472, 5.2, 50, 11, 0.8, 1.6, MATS.stOlive);
    addBlock(478, 46.8, 481.4, 48, 2.8, 'wall2');
    addSandbags(464, 46.6, 467, 47.4); addSandbags(477, 46.6, 480, 47.4);
    addBlock(504, 73, 511.5, 73.4, 5.5, 'wall2'); addBlock(516.5, 73, 524, 73.4, 5.5, 'wall2'); addBlock(511.5, 73, 516.5, 73.4, 1.6, 'wall2', 3.9);
    addBlock(504, 73, 504.4, 80.6, 5.5, 'wall2'); addBlock(523.6, 73, 524, 80.6, 5.5, 'wall2');
    slab(503.7, 72.7, 524.3, 80.9, 5.8, 0.3, 'concrete');
    pointLights([[514, 4.8, 77]], 0xffe8c0, 1.5, 14);
    sign(514, 4.6, 72.95, Math.PI, '補給倉庫', 'SUPPLY DEPOT', 4, '#2c3420');
    for (const [x, z] of [[506, 78.5], [520, 78.5]]) cratesAt([[x, z, 1.2], [x + 1.2, z, 1.2], [x + 0.6, z, 1.1, 1.2]]);
    for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.22, 8, 16), MATS.stDark); t.rotation.x = Math.PI / 2; t.position.set(521.6, 0.22 + i * 0.44, 76 + (i % 2) * 0.2); DECOR.add(t); }
    addSandbags(458, 54, 462, 55); addSandbags(484, 54, 488, 55); addSandbags(458, 72, 459, 76);
    for (const x of [464, 478]) { solid(x - 4, 73.5, x + 4, 78.5, 3.2, 'burlap'); box(x, 1.4, 76, 8, 2.8, 5, camo); box(x, 3.1, 76, 8.4, 0.5, 5.4, MATS.stOlive); }
    container(462, 63, false); container(462, 63, false, 1); container(516, 55, true);
    for (let i = 0; i < 4; i++) box(484 + i * 6, 0.02, 75, 0.2, 0.02, 4, MATS.stYel);
    // 軍卡的碰撞盒與後門由 js/convoy.js 建立 (車會開走、門會打開)
    solid(524.4, 58, 525, 63, 4.2, 'concrete'); solid(524.4, 73, 525, 80, 4.2, 'concrete');
    // 西側圍牆:中間那一段之後會被撞開
    addBlock(455.7, 52, 456.3, 57, 3.2, 'wall2'); addBlock(455.7, 65, 456.3, 80, 3.2, 'wall2');
    for (const z of [63.4, 72.6]) addBlock(524, z - 0.6, 525.4, z + 0.6, 4.2, 'concrete');
    addBlock(524, 52, 524.4, 62.8, 3.2, 'wall2');
    sign(524.2, 4.6, 68, -Math.PI / 2, '後門 　車輛出口', 'VEHICLE EXIT', 4.4, '#2c3420');
  }
  // ===== 東岸其他街景 =====
  addCar(438, -2.6, Math.PI / 2); addCar(468, 2.8, -Math.PI / 2 + 0.2); addCar(506, -2.4, Math.PI / 2); addCar(452, -44, 0.1); addCar(492, 20, Math.PI);
  addCar(426, 44, Math.PI / 2 - 0.2); addCar(500, 44, -Math.PI / 2); addCar(414, -36, Math.PI / 2); addCar(518, -58, Math.PI / 2); addCar(471, 30, 0);
  cratesAt([[454.8, 30, 1.1], [494.8, -40, 1.2], [432, -52, 1.2], [433.2, -52, 1.2], [524, 2, 1.2]]);
  container(398, -58, true); container(514, -58, true); container(514, -58, true, 1);
  sign(428.2, 3.4, -4.5, Math.PI / 2, '澄灣大道', 'CHENGWAN AVE.', 3.6); sign(452, 3.6, 48.1, 0, '新生路', 'XINSHENG RD.', 3);
  // 路燈
  for (const [x, z] of [[-110, -54.5], [-118, -14], [-94, 30], [-70, -20.5], [-70, 20.5], [-174, -30.5], [-174, 39.5], [-206, 10.5], [-190, 46.5], [-150, 45.5],
    [398, -18.5], [398, 18.5], [438, 5.6], [478, 5.6], [518, 5.6], [452.5, -20], [492.5, 30], [428, 39.5], [508, 47.6], [530, -30], [556, 5.6]]) {
    line([x, 0, z], [x, 6.4, z], 0.07, MATS.stDark); box(x, 6.5, z, 0.6, 0.18, 0.3, warm);
  }
  // ===== 濱海公路 (開軍卡的最後一段):護欄、電線桿、行道樹、廢棄車輛 =====
  {
    for (const z of [57.7, 78.3]) {
      solid(ST_CITY, z - 0.15, 898, z + 0.15, 1.7, 'metal'); box((ST_CITY + 898) / 2, 0.62, z, 898 - ST_CITY, 0.32, 0.08, MATS.stSteel);
      for (let x = ST_CITY + 2; x < 898; x += 8) box(x, 0.4, z, 0.12, 0.8, 0.14, MATS.stDark);
    }
    solid(897, 57, 898, 79, 3, 'metal');
    for (const [x, z, ry] of ST_WRECK) addCar(x, z, ry);
    for (let x = 590; x < 900; x += 34) { line([x, 0, 81.6], [x, 8, 81.6], 0.12, MATS.stDark); box(x, 7.3, 81.6, 0.14, 0.14, 2.2, MATS.stDark); for (const dz of [-0.9, 0.9]) line([x, 7.4, 81.6 + dz], [x + 34, 7.4, 81.6 + dz], 0.015, MATS.stCable); }
    for (let i = 0; i < 46; i++) { const n = i % 3, x = ST_CITY + 8 + i * 7 + srange(-2, 2); foliTree(x, 0, n === 2 ? srange(38, 53) : srange(85, 120), srange(6, 10), n ? 'oak' : 'pine'); }
    sign(590, 4.6, 57.2, -Math.PI / 2, '往內陸　雲嶺', 'INLAND · YUNLING 38 KM', 5, '#17503a'); for (const dz of [-2, 2]) line([590.1, 0, 57.2 + dz], [590.1, 5.2, 57.2 + dz], 0.07, MATS.stSteel);
  }
  // 停泊的漁船、海峽裡的貨輪
  ckFishing(-129.5, ST_SEA + 0.05, -71, Math.PI / 2 + 0.04, 11, 1); ckFishing(-92, ST_SEA + 0.05, -66.6, 0.03, 12, 2); ckFishing(-160, ST_SEA + 0.05, -66.4, Math.PI, 10, 0); ckFishing(436, ST_SEA + 0.05, -66.5, 0, 12, 3);
  ckCargo(70, ST_SEA, -190, 0.12, 116, 2); ckCargo(40, ST_SEA, 150, 2.9, 104, 0, { bulk: true });
  // 遠方:海峽兩岸的天際線、北邊的山
  {
    // 遠處的大樓:有窗戶的夜間剪影,比天空暗;不要用單一灰色 (以前遠遠看就是一大片灰塊)
    const far = MATS.stFar || (MATS.stFar = (() => {
      const c = makeCanvas(256, 256), g = c.getContext('2d'); g.fillStyle = '#17161b'; g.fillRect(0, 0, 256, 256); const R = (i => () => (i = (i * 16807) % 2147483647) / 2147483647)(4711);
      for (let y = 0; y < 16; y++) { g.fillStyle = '#111015'; g.fillRect(0, y * 16, 256, 2); for (let x = 0; x < 16; x++) { const r = R(); g.fillStyle = r < 0.05 ? '#8d6a3c' : r < 0.08 ? '#5a6470' : r < 0.45 ? '#0e0e13' : '#1e1d24'; g.fillRect(x * 16 + 4, y * 16 + 5, 8, 7); } }
      return new THREE.MeshBasicMaterial({ map: canvasTex(c, { srgb: true }), fog: false });
    })());
    const tower = (x, z, w, h, d) => { const q = mapGeo(w, h, d, x, h / 2, z, 48, false); q.translate(x, h / 2, z); addStatic(q, far); if (srand() < 0.5) { const w2 = w * 0.5, h2 = 2 + srand() * 5, e = mapGeo(w2, h2, d * 0.5, x, h + h2 / 2, z, 48, false); e.translate(x, h + h2 / 2, z); addStatic(e, far); } };
    for (let i = 0; i < 122; i++) { const x = -220 + i * 9 + srand() * 4; tower(x, 130 + srand() * 30, 7 + srand() * 6, 12 + srand() * 34, 8); }
    for (let i = 0; i < 20; i++) { const z = -60 + i * 8 + srand() * 4; tower(-270 - srand() * 20, z, 9, 14 + srand() * 30, 8); }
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
  zxBridgeScene(root); zxGunScene(root); zxTruckScene(root); cvScene(root);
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
