'use strict';
// ======================================================================
//  澄灣 (屍潮求生第十章專用,354 × 166 m)
//   西岸舊港區:渡輪碼頭 → 濱海街 → 橋頭廣場 (橋控室、兩座格林機槍台)
//   澄灣大橋 (112 m,中段 12 m 是開合橋) → 東岸新市區:收費站、修車廠、加油站、陸軍營區
//  海面在 -3.2,陸地與橋面在 0;水面上方有看不見的護欄 (1.6 m),人不會掉進海裡
// ======================================================================
const ST_SEA = -3.2;
const ST_GAP = [-6, 6];              // 開合橋段
const ST_TRUCK = [168, 64];          // 軍用卡車旁的上車點
const ST_TRUCK_Z = 4.2;              // 卡車停在上車點北邊
const stWater = (x, z) => (x > -56 && x < 56) || z < -62;
function stZone(x, z) {
  if (x < -56) return 0;
  if (x <= 56) return 1;
  return x > 128 && z > 50 ? 3 : 2;
}
MAPDEFS.strait = {
  name: '升橋之前', sub: '澄灣', zmOnly: true, navStep: 2,
  walk: [
    // ---- 西岸:渡輪碼頭、濱海街 ----
    [-150, -62, -62, -54],   // 南岸步道
    [-124, -78, -114, -62],  // 渡輪碼頭 (伸進海裡)
    [-136, -54, -100, -38],  // 渡輪站前廣場
    [-62, -62, -56, 80],     // 西岸堤岸 (沿著海峽)
    [-122, -38, -114, 74],   // 濱海大街 (南北)
    [-98, -54, -92, 74],     // 漁市街 (南北)
    [-146, -38, -140, 74],   // 西巷
    [-146, -30, -62, -24],   // 港口路
    [-146, 4, -62, 10],      // 中正路
    [-146, 40, -62, 46],     // 北堤路
    [-146, 68, -62, 74],     // 山邊路
    [-114, 14, -98, 30],     // 藥局前的中庭
    [-92, -20, -62, 20],     // 橋頭廣場
    // ---- 澄灣大橋 ----
    [-56, -7, 56, 7],
    // ---- 東岸:收費站、新市區、陸軍營區 ----
    [56, -62, 62, 80],       // 東岸堤岸
    [62, -18, 100, 18],      // 收費站廣場
    [62, -62, 198, -54],     // 南岸步道
    [100, -5, 198, 5],       // 澄灣大道 (東西)
    [120, -54, 128, 48],     // 新生路 (南北)
    [160, -54, 168, 48],     // 港東路 (南北)
    [62, 40, 198, 48],       // 營前路 (東西)
    [62, -40, 198, -32],     // 海港路 (東西)
    [140, -32, 146, 40],     // 後巷
    [102, 18, 120, 32],      // 修車廠 (室內)
    [128, -30, 160, -8],     // 加油站
    [140, 48, 148, 52],      // 營區大門
    [128, 52, 196, 80],      // 陸軍營區
    [196, 64, 202, 72],      // 營區後門 (卡車從這裡開出去)
  ],
  layout: { x0: -152, z0: -84, w: 354, h: 168 }, bounds: { minX: -150, maxX: 199, minZ: -80, maxZ: 81 },
  // 水上的格子沉到水下;一格同時跨到陸地時,陸地那一段自己蓋
  blockH: (x1, z1, w, h, H0) => {
    BLOCK_Y = 0;
    const x2 = x1 + w, z2 = z1 + h;
    const wet = (x2 > -56 && x1 < 56) || z1 < -62;
    if (!wet) return H0;
    if (z2 > -62) for (const [a, b] of [[x1, Math.min(x2, -56)], [Math.max(x1, 56), x2]]) if (b - a > 0.01) addBlock(a, Math.max(z1, -62), b, z2, H0, 'wall', 0, { trim: true });
    BLOCK_Y = -40; return 0.05;
  },
  sites: { A: { x1: -92, z1: -20, x2: -62, z2: 20, plant: [-76, 0] }, B: { x1: 62, z1: -18, x2: 100, z2: 18, plant: [80, 0] } },
  spawn: { T: { x: -119, z: -58 }, CT: { x: 80, z: 0 } }, hostages: [], hostageRoom: [-119, -58], rescue: { x: 80, z: 0, r: 8 },
  pts: { tsp: [-119, -58], ctsp: [80, 0], A: [-76, 0], B: [80, 0] },
  zmRoute: [[-119, -58], [-106, 22], [-80, 14.5], [90, 0], [150, 44], [164, 61]],
  zmTruck: { E: ST_TRUCK.slice() },
  zmSpot: { bridge: [-80, 16], parts: [164.6, 66.2], truck: [171.2, 66.6] },
  zmParts: [{ type: 'engine', p: [108, 25] }, { type: 'tire', p: [187, 77] }, { type: 'fuel', p: [137, -19] }, { type: 'fuel', p: [151, -19] }],
  zmGuns: [{ x: -66, z: -15, y: 2.0, yaw: Math.PI / 2 }, { x: -66, z: 3, y: 2.0, yaw: Math.PI / 2 }],
  zmBridge: { gap: ST_GAP, z: [-7, 7] },
  zmGates: [{ r: [140, 49.6, 148, 50.4, 4.4], at: 4 }],
  zmSpawnBlock: n => stSpawnBlock(n),
  zmLocked: (x, z) => stZone(x, z) === 3 && zmZoneOpen() < 1,
  zmBarrels: [
    [-128, -50], [-127, -51], [-104, -42], [-60, -44], [-60, -30],
    [-140, -26], [-100, 6], [-118, 50], [-95, 70], [-130, 44],
    [-88, -18], [-89, -17], [-64, 18],
    [64, -16], [64, 16], [98, 16], [110, 2], [124, -50], [150, -36], [166, 30],
    [104, 30], [156, -12], [178, 2], [134, 56], [192, 54], [130, 78],
  ],
  zmLore: [
    { p: [-119, -48], r: 8, t: [['江予', '碼頭的廣播在放撤離通知……日期是四天前。'], ['長汐艦', '澄灣大橋已經封閉。陸軍說會在東岸等到中午。']] },
    { p: [-106, 22], t: [['江予', '（藥局櫃台的字條）「橋控室有備用電源。升橋要兩分鐘，別讓任何人留在橋中間。」']] },
    { p: [-76, 0], r: 9, t: [['江予', '沙包台上那兩挺是格林機槍。上去一個，替其他人開路！']] },
    { p: [80, 0], t: [['廣播', '（收費亭）「陸軍營區已撤離。陸軍營區已撤離。請勿前往。」']] },
    { p: [160, 64], r: 9, t: [['江予', '引擎、輪胎、油箱……整台車都被拆過了。有人想把它修好，沒來得及。']] },
  ],
  zmCinePan: [[-82, 6, -118], [-104, 3.6, -88], [-118, 4.6, -40], [-108, 1.8, -96]],
  noDecor: (x, z) => stWater(x, z) || (x > 100 && x < 122 && z > 16 && z < 34),
  noCity: true,
  theme: { tex: { wall: 'wall_town', wall2: 'wall_brick', ground: 'ground_asphalt', concrete: 'concrete', crate: 'crate', container: 'container' },
    albedo: { wall: 0.5, wall2: 0.42, concrete: 0.46 }, sun: 0xffe2c0, sunI: 2.1, hemi: [0xb8cce0, 0x7a7266, 0.78], fog: 0xb9c6cf, fogD: 0.0042, sunDir: [0.55, 0.42, -0.6] },
  build: buildStrait,
};

// 第十章:長汐艦不收人,交通艇改駛澄灣 — 升橋把屍群關在西岸,修好軍卡開進內陸
const ZM_CHAPTER_10 = {
  map: 'strait', atmos: 'map', cineT: 'sea', near: true, gate: true, shock: true, hot: true, parked: true, next: null,
  tag: '第十章', name: '升橋之前', start: '澄灣渡輪碼頭', end: ['truck', '軍用卡車'], win: '衝出澄灣',
  route: [['cp', '濱海街藥局'], ['bridge', '橋控室'], ['cp', '東岸收費站'], ['key', '營區崗哨'], ['parts', '軍用卡車']],
  open: [['江予', '長汐艦不收我們了……艦上有人開始咳嗽，他們把舷梯收起來了。'], ['長汐艦', '交通艇，改駛澄灣。陸軍在跨海大橋東岸的營區集結，那邊有車送你們進內陸。'], ['江予', '碼頭上全是人影……不對，那不是人。靠岸了，準備開槍！']],
  story: [null,
    { goal: '殺出碼頭，到濱海街的藥局補給', done: ['濱海街藥局', '櫃台上的字條：「大橋中段是開合橋，橋控室在橋頭廣場。升起來就能把牠們擋在西岸。」'],
      talk: [['長汐艦', '澄灣大橋中段可以升起來。橋頭的橋控室還有備用電源。'], ['江予', '升橋只有兩分鐘倒數。按下去之前，所有人都要準備好往東岸跑。']] },
    { goal: '到橋頭廣場的橋控室按下升橋鈕 — 先派人上機槍台掩護', act: '按下升橋鈕', off: ['大橋升起來了!', '西岸的屍群被擋在斷開的橋面另一頭 · {next}'],
      talk: [['江予', '廣場南邊的兩座沙包台上各有一挺格林機槍。上去一個人掃，其他人衝進橋控室！']] },
    { goal: '過橋後，到東岸收費站補給', done: ['東岸收費站', '收費亭的廣播一直重播：「陸軍營區已撤離，請勿前往。」', '#a6d8ff'],
      talk: [['長汐艦', '營區崗哨有門禁卡。軍方撤得很急，車場應該還留著車。']] },
    { goal: '到營區崗哨拿門禁卡，打開營區大門', act: '拿走門禁卡', done: ['營區大門打開了', '車場裡只剩一台軍用卡車。'],
      talk: [['江予', '只剩這一台？引擎蓋是開的……過去看看。']] },
    { goal: '到車場檢查軍用卡車', done: ['卡車修好了！', '發動機、輪胎、汽油都裝上了 — 上車發動！', '#9fe86a'],
      talk: [['江予', '發動機在修車廠，輪胎在營區倉庫，汽油去加油站拿兩桶。搬東西的人不能開槍，其他人掩護！']] },
    { goal: '發動軍用卡車，守到引擎暖好', act: '發動卡車' },
  ],
  truckTxt: { on: ['引擎發動了!', '老軍卡要暖車 {s} 秒 — 引擎聲把整座城的屍群都引過來了!'], hold: '引擎暖車中 {s} 秒 — 守住卡車!',
    ready: ['可以出發了!', '所有活著的隊友快到卡車旁 (黃圈) 上車 — 30 秒後就開車'], outro: '軍卡撞開營區後門，衝上往內陸的公路。後照鏡裡，澄灣大橋始終沒有放下來…' },
  cine: ['11:04　長汐艦拒絕交通艇靠近。', '「改駛澄灣。陸軍在大橋東岸等你們。」'],
  intro: '一登陸就是屍群！殺到藥局，再到橋頭升橋，把牠們關在西岸。',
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
  flat(-104, 11, 96, 146, asphalt, 0.004, 24, 36);                  // 西岸
  flat(260, 11, 408, 146, asphalt, 0.004, 100, 36);                 // 東岸 (往東延伸到地圖外)
  flat(-119, -70, 10, 16, quay, 0.004, 2, 3);                       // 渡輪碼頭
  flat(0, 0, 112, 14, deck, 0.012, 9, 1);                           // 橋面
  for (const [x, z, w, d] of [[-106, -58, 88, 8], [-59, 9, 6, 142], [130, -58, 136, 8], [59, 9, 6, 142]]) flat(x, z, w, d, quay, 0.008, w / 8, d / 8);
  flat(144, -19, 32, 22, lot, 0.008, 4, 3); flat(162, 66, 68, 28, camo, 0.006, 10, 4);
  for (const [x, z, w, d] of [[-118, -8, 8, 112], [-95, 10, 6, 128], [-104, -27, 84, 6], [-104, 7, 84, 6], [-104, 43, 84, 6], [149, 0, 98, 10], [124, -3, 8, 102], [164, -3, 8, 102], [130, 44, 136, 8], [130, -36, 136, 8]]) {
    const p = flat(x, z, w, d, MATS.stDark, 0.006); p.material = MATS.stLane || (MATS.stLane = std({ color: 0x3a3a38, roughness: 0.95 }));
  }
  {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2200, 2200), sea); s.rotation.x = -Math.PI / 2; s.position.y = ST_SEA; s.receiveShadow = true;
    const U = s.geometry.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 90, U.getY(i) * 90);
    scene.add(s);
    const foam = MATS.stFoam || (MATS.stFoam = new THREE.MeshBasicMaterial({ color: 0xd8e2e4, transparent: true, opacity: 0.32, depthWrite: false }));
    for (const [x, z, w, d] of [[-56.6, 0, 1.2, 160], [56.6, 0, 1.2, 160], [-104, -62.6, 96, 1.2], [130, -62.6, 140, 1.2]]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), foam); f.rotation.x = -Math.PI / 2; f.position.set(x, ST_SEA + 0.03, z); DECOR.add(f); }
  }
  // 堤岸的石牆:海面到地面 (朝海的那一面)
  for (const [x, z, ry, w] of [[-56, 9, Math.PI / 2, 142], [56, 9, -Math.PI / 2, 142], [-104, -62, Math.PI, 96], [130, -62, Math.PI, 144], [-114, -70, Math.PI / 2, 16], [-124, -70, -Math.PI / 2, 16], [-119, -78, Math.PI, 10]]) {
    const p = rfFace(DECOR, x, ST_SEA / 2, z, w, -ST_SEA, seawall, w / 8, 1); p.rotation.y = ry;
  }
  // 海上的護欄 (看不見,1.6 m 高,跳不過去) + 看得見的欄杆、繫纜樁
  for (const [x1, z1, x2, z2] of [[-56, 7, 56, 84], [-56, -84, 56, -7], [-152, -84, -124, -62], [-114, -84, -56, -62], [-124, -84, -114, -78], [56, -84, 202, -62]]) solid(x1, z1, x2, z2, 1.6, 'concrete');
  const rail = (x1, z1, x2, z2) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / 2)); line([x1, 1.05, z1], [x2, 1.05, z2], 0.04, MATS.stSteel); line([x1, 0.55, z1], [x2, 0.55, z2], 0.03, MATS.stSteel); for (let i = 0; i <= n; i++) { const t = i / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t; line([x, 0, z], [x, 1.1, z], 0.035, MATS.stSteel); } };
  for (const [x1, z1, x2, z2] of [[-56.3, -62, -56.3, -7.5], [-56.3, 7.5, -56.3, 80], [56.3, -62, 56.3, -7.5], [56.3, 7.5, 56.3, 80], [-150, -62.3, -124, -62.3], [-114, -62.3, -56.3, -62.3], [56.3, -62.3, 198, -62.3]]) rail(x1, z1, x2, z2);
  for (const z of [-50, -36, -20, 20, 36, 52, 68]) { bollard(-57.2, z); bollard(57.2, z); }

  // ===== 渡輪碼頭、站前廣場 =====
  for (const z of [-76, -72, -68, -64]) { bollard(-114.6, z); }
  rail(-124.3, -78, -124.3, -62.3); rail(-124.3, -78.3, -114, -78.3);
  // 渡輪站 (廣場西側的候船室)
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
    // 控制台佈景:儀表、橋的示意圖
    box(-84.6, 1.1, 14.5, 1.0, 0.1, 5.5, MATS.stDark); box(-85.5, 1.8, 14.5, 0.1, 1.4, 5.8, MATS.stDark).material = rfPaint('stBMap', 512, 160, c => {
      c.fillStyle = '#081418'; c.fillRect(0, 0, 512, 160); c.strokeStyle = '#4ad8ff'; c.lineWidth = 6; c.beginPath(); c.moveTo(20, 90); c.lineTo(220, 90); c.lineTo(250, 40); c.moveTo(262, 40); c.lineTo(292, 90); c.lineTo(492, 90); c.stroke();
      c.fillStyle = '#ffd24a'; c.font = 'bold 22px monospace'; c.fillText('BASCULE  SPAN  CONTROL', 110, 140);
    }, true);
    for (let i = 0; i < 6; i++) box(-84.3, 1.2, 12.4 + i * 0.8, 0.12, 0.05, 0.12, i % 2 ? greenL : redL);
  }
  // 機槍台:2 m 高的水泥台,東邊有樓梯,台上一圈沙包 (樓梯口留空)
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
  // 橋頭的牌樓與封鎖拒馬
  for (const z of [-8.6, 8.6]) { box(-58, 4, z, 1.2, 8, 1.2, MATS.stConc); }
  box(-58, 8.4, 0, 1.6, 1.4, 18.4, MATS.stConc);
  sign(-58.85, 8.4, 0, -Math.PI / 2, '澄　灣　大　橋', 'CHENGWAN STRAIT BRIDGE', 12, '#2a2c2e', '#b8342a');

  // ===== 澄灣大橋 =====
  {
    // 橋面板 (開合段由場景負責)、橋墩、護欄
    for (const [a, b] of [[-56, ST_GAP[0]], [ST_GAP[1], 56]]) {
      box((a + b) / 2, -0.7, 0, b - a, 1.4, 15, MATS.stConc);
      box((a + b) / 2, -1.5, -7.2, b - a, 0.5, 0.6, MATS.stRed); box((a + b) / 2, -1.5, 7.2, b - a, 0.5, 0.6, MATS.stRed);
    }
    for (const x of [-46, -30, 30, 46]) { box(x, (ST_SEA - 1.4) / 2 - 0.7, 0, 3, -ST_SEA + 1, 9, MATS.stConc); box(x, ST_SEA + 0.2, 0, 4, 0.6, 10, MATS.stDark); }
    for (const s of [-1, 1]) { rail(-56, s * 7.4, ST_GAP[0], s * 7.4); rail(ST_GAP[1], s * 7.4, 56, s * 7.4); }
    // 開合橋的兩座橋塔 (在橋面外側的水上)、頂上的人行天橋、斜拉索
    for (const x of [-9, 9]) for (const s of [-1, 1]) {
      const z = s * 9.6;
      box(x, (ST_SEA + 22) / 2, z, 3.2, 22 - ST_SEA, 3.2, MATS.stRed);
      box(x, 22.6, z, 4, 1.2, 4, MATS.stDark); box(x, 6, z - s * 1.65, 1.6, 2, 0.1, warm);
      for (let y = 2; y < 21; y += 4.5) box(x, y, z, 3.4, 0.25, 3.4, MATS.stDark);
      for (const dx of [12, 20, 28, 36, 44]) { const tx = x + Math.sign(x) * dx; if (Math.abs(tx) > 54) continue; line([x, 20, z], [tx, 0.2, s * 7.6], 0.05, MATS.stCable); }
      line([x, 20, z], [x - Math.sign(x) * 2.6, 0.4, s * 7.6], 0.05, MATS.stCable);
    }
    for (const s of [-1, 1]) box(0, 19.5, s * 9.6, 18, 1.4, 2.2, MATS.stRed);
    box(0, 21.2, 0, 2.2, 1.2, 21, MATS.stDark);
    // 開合段兩端的機房 (配重箱)
    for (const x of [-7.6, 7.6]) box(x, -2.2, 0, 3, 2.4, 15.6, MATS.stDark);
    // 橋上廢棄的車:留出兩條車道能跑
    addCar(-44, -3.6, Math.PI / 2); addCar(-38, 3.4, -Math.PI / 2 + 0.25); addCar(-22, -1, Math.PI / 2 + 0.3); addCar(-16, 4.5, -Math.PI / 2);
    addCar(16, -4, Math.PI / 2 - 0.2); addCar(24, 2.6, -Math.PI / 2); addCar(38, -3.2, Math.PI / 2 + 0.15); addCar(46, 4.2, -Math.PI / 2 - 0.3);
    container(-30, 4.2, true);
    sign(ST_GAP[0] - 0.6, 2.2, -6.2, -Math.PI / 2, '開合橋段', 'BASCULE SPAN', 2.6, '#3a2a1a', '#ffb02a');
    sign(ST_GAP[1] + 0.6, 2.2, 6.2, Math.PI / 2, '開合橋段', 'BASCULE SPAN', 2.6, '#3a2a1a', '#ffb02a');
  }

  // ===== 東岸:收費站 =====
  {
    for (const z of [-13, -7, -1, 5, 11]) { addBlock(73.4, z - 1.2, 76.6, z + 1.2, 2.6, 'concrete'); box(75, 1.6, z, 2.6, 1.3, 2.0, MATS.stGlass); box(75, 2.9, z, 3.4, 0.3, 2.8, MATS.stWhite); }
    // 收費站雨棚 (只是佈景,柱子會擋人)
    for (const z of [-16, 16]) for (const x of [71, 79]) { addBlock(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 6, 'concrete'); }
    box(75, 6.3, 0, 12, 0.6, 34, MATS.stWhite); box(75, 5.8, -17.2, 12, 0.9, 0.2, MATS.stRed);
    sign(75, 5.7, 17.15, 0, '澄灣大橋　東岸收費站', 'EAST TOLL PLAZA', 10, '#2a2c2e', '#b8342a');
    for (const z of [-15, -9, -3, 3, 9, 15]) { box(70.5, 0.6, z, 0.25, 1.2, 0.25, MATS.stYel); }
    addCar(84, -10, -Math.PI / 2 + 0.1); addCar(90, 9, Math.PI / 2); addCar(66, 6, 0.4);
    cratesAt([[96, -15, 1.2], [96, -13.8, 1.2]]); addSandbags(94, 14, 98, 15);
  }
  // ===== 修車廠 (發動機) [102,18]-[120,32],屋頂 5 m,大門朝東 =====
  {
    addBlock(119.6, 18, 120, 21.5, 5, 'wall'); addBlock(119.6, 28.5, 120, 32, 5, 'wall'); addBlock(119.6, 21.5, 120, 28.5, 1.4, 'wall', 3.6);
    slab(101.7, 17.7, 120.3, 32.3, 5.3, 0.3, 'concrete');
    pointLights([[110, 4.4, 25]], 0xffe8c0, 1.6, 16);
    sign(120.1, 4.4, 25, Math.PI / 2, '大成汽車修理廠', 'DACHENG AUTO REPAIR', 6, '#2e2a26', '#e0662c');
    // 吊車架、工具櫃、千斤頂
    for (const x of [105, 111]) for (const z of [22, 28]) line([x, 0, z], [x, 4.6, z], 0.08, MATS.stYel);
    line([105, 4.6, 22], [111, 4.6, 22], 0.07, MATS.stYel); line([105, 4.6, 28], [111, 4.6, 28], 0.07, MATS.stYel); line([108, 4.6, 22], [108, 4.6, 28], 0.07, MATS.stYel);
    line([108, 4.6, 25], [108, 1.4, 25], 0.02, MATS.stCable);
    for (let i = 0; i < 4; i++) addBlock(102.2, 19 + i * 1.4, 103.2, 20.2 + i * 1.4, 1.9, 'container');
    addCar(114, 21.4, Math.PI / 2); cratesAt([[103, 30.5, 1.1], [104.2, 30.5, 1.1]]);
  }
  // ===== 加油站 (汽油) [128,-30]-[160,-8] =====
  {
    for (const x of [134, 154]) for (const z of [-24, -14]) addBlock(x - 0.35, z - 0.35, x + 0.35, z + 0.35, 5.4, 'concrete');
    box(144, 5.6, -19, 26, 0.5, 14, MATS.stWhite); box(144, 5.3, -26.1, 26, 0.7, 0.2, MATS.stRed); box(144, 5.3, -11.9, 26, 0.7, 0.2, MATS.stRed);
    for (const x of [139, 149]) { addBlock(x - 0.5, -20, x + 0.5, -18, 1.6, 'concrete'); box(x, 1.2, -19, 0.8, 1.0, 1.6, MATS.stRed); box(x, 1.75, -19, 0.6, 0.3, 1.2, warm); }
    pointLights([[144, 5, -19]], 0xfff0d0, 1.5, 18);
    { const p = box(130, 7, -9, 0.6, 14, 0.6, MATS.stSteel); p.castShadow = false; box(130, 13.6, -9, 4, 2.4, 0.4, MATS.stRed).material = rfPaint('stGas', 256, 160, c => { c.fillStyle = '#b8261c'; c.fillRect(0, 0, 256, 160); c.fillStyle = '#fff'; c.font = 'bold 60px sans-serif'; c.fillText('澄油', 66, 80); c.font = 'bold 26px sans-serif'; c.fillText('CHENG OIL 24H', 34, 132); }, true); }
    addBlock(152, -30, 160, -26, 3.4, 'wall2'); sign(156, 2.8, -25.95, 0, '便利商店', 'MART', 3, '#1d3a5a');
    addCar(136, -27, 0.1); addCar(158, -12, Math.PI / 2);
  }
  // ===== 陸軍營區 [128,52]-[196,80]:大門、崗哨、倉庫 (輪胎)、車場 =====
  {
    sign(144, 5.6, 48.95, Math.PI, '陸軍澄灣營區', 'ARMY CHENGWAN BASE', 7, '#2c3420', '#e8c23a');
    for (const x of [139.2, 148.8]) addBlock(x - 0.8, 48.2, x + 0.8, 51.8, 5.2, 'concrete');
    box(144, 5.2, 50, 11, 0.8, 1.6, MATS.stOlive);
    // 崗哨亭 (營門外,營前路北側)
    addBlock(150, 46.8, 153.4, 48, 2.8, 'wall2');
    addSandbags(136, 46.6, 139, 47.4); addSandbags(149, 46.6, 152, 47.4);
    // 倉庫 [176,73]-[196,80.6] 沿營區北牆,門朝南 (卡車開出去的車道在倉庫南邊)
    addBlock(176, 73, 183.5, 73.4, 5.5, 'wall2'); addBlock(188.5, 73, 196, 73.4, 5.5, 'wall2'); addBlock(183.5, 73, 188.5, 73.4, 1.6, 'wall2', 3.9);
    addBlock(176, 73, 176.4, 80.6, 5.5, 'wall2'); addBlock(195.6, 73, 196, 80.6, 5.5, 'wall2');
    slab(175.7, 72.7, 196.3, 80.9, 5.8, 0.3, 'concrete');
    pointLights([[186, 4.8, 77]], 0xffe8c0, 1.5, 14);
    sign(186, 4.6, 72.95, Math.PI, '補給倉庫', 'SUPPLY DEPOT', 4, '#2c3420');
    for (const [x, z] of [[178, 78.5], [192, 78.5]]) cratesAt([[x, z, 1.2], [x + 1.2, z, 1.2], [x + 0.6, z, 1.1, 1.2]]);
    for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.22, 8, 16), MATS.stDark); t.rotation.x = Math.PI / 2; t.position.set(193.6, 0.22 + i * 0.44, 76 + (i % 2) * 0.2); DECOR.add(t); }
    // 車場:沙包、帳篷、空的車位、被拆下來的零件
    addSandbags(130, 54, 134, 55); addSandbags(156, 54, 160, 55); addSandbags(130, 72, 131, 76);
    for (const x of [136, 150]) { box(x, 1.4, 76, 8, 2.8, 5, camo); box(x, 3.1, 76, 8.4, 0.5, 5.4, MATS.stOlive); }
    container(134, 63, false); container(134, 63, false, 1); container(188, 55, true);
    for (let i = 0; i < 4; i++) box(156 + i * 6, 0.02, 75, 0.2, 0.02, 4, MATS.stYel);
    // 卡車本體的碰撞 (卡車在場景裡畫)
    solid(ST_TRUCK[0] - 4.6, ST_TRUCK[1] + ST_TRUCK_Z - 1.2, ST_TRUCK[0] + 4.4, ST_TRUCK[1] + ST_TRUCK_Z + 1.2, 2.4, 'metal');
    // 後門:鐵柵門 (卡車衝出去時打開),看不見的牆擋住玩家
    solid(196.4, 64, 197, 72, 3, 'metal');
    for (const z of [63.4, 72.6]) addBlock(196, z - 0.6, 197.4, z + 0.6, 4.2, 'concrete');
    addBlock(196, 52, 196.4, 62.8, 3.2, 'wall2');
    sign(196.2, 4.6, 68, -Math.PI / 2, '後門 　車輛出口', 'VEHICLE EXIT', 4.4, '#2c3420');
    flat(300, 68, 200, 8, asphalt, 0.01, 50, 2);
  }
  // ===== 東岸其他街景 =====
  addCar(110, -2.6, Math.PI / 2); addCar(140, 2.8, -Math.PI / 2 + 0.2); addCar(178, -2.4, Math.PI / 2); addCar(124, -44, 0.1); addCar(164, 20, Math.PI);
  addCar(98, 44, Math.PI / 2 - 0.2); addCar(172, 44, -Math.PI / 2); addCar(86, -36, Math.PI / 2); addCar(190, -58, Math.PI / 2); addCar(143, 30, 0);
  cratesAt([[126.8, 30, 1.1], [166.8, -40, 1.2], [104, -52, 1.2], [105.2, -52, 1.2], [196, 2, 1.2]]);
  container(70, -58, true); container(186, -58, true); container(186, -58, true, 1);
  sign(100.2, 3.4, -4.5, Math.PI / 2, '澄灣大道', 'CHENGWAN AVE.', 3.6); sign(124, 3.6, 48.1, 0, '新生路', 'XINSHENG RD.', 3);
  // 路燈
  for (const [x, z] of [[-110, -54.5], [-118, -14], [-94, 30], [-70, -20.5], [-70, 20.5], [70, -18.5], [70, 18.5], [110, 5.6], [150, 5.6], [190, 5.6], [124.5, -20], [164.5, 30], [100, 39.5], [180, 47.6]]) {
    line([x, 0, z], [x, 6.4, z], 0.07, MATS.stDark); box(x, 6.5, z, 0.6, 0.18, 0.3, warm);
  }
  // 遠方:海峽兩岸的天際線、北邊的山
  {
    const far = MATS.stFar || (MATS.stFar = new THREE.MeshBasicMaterial({ color: 0x8a94a0, fog: true }));
    for (let i = 0; i < 40; i++) { const x = -140 + i * 9 + srand() * 4, h = 12 + srand() * 34; box(x, h / 2, 130 + srand() * 30, 7 + srand() * 6, h, 8, far).castShadow = false; }
    for (let i = 0; i < 20; i++) { const z = -60 + i * 8 + srand() * 4, h = 14 + srand() * 30; box(-200 - srand() * 20, h / 2, z, 9, h, 8, far).castShadow = false; box(240 + srand() * 30, h / 2, z, 9, h, 8, far).castShadow = false; }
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
