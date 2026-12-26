'use strict';
// ======================================================================
//  第七營區 (屍潮求生第一章專用,約 250 × 105 m)
//   0 軍醫室 → 1 護理站、處置室 → 2 寢室、警衛廳 → 3 軍械室 → 4 操場 → 5 通訊室 → 6 車場 (開軍卡衝出營門)
//  拿到槍之前 (JY_ARM 之前) 只有刀:沒有屍潮、沒有特殊感染者,只有固定位置的零星感染者
//  軍械室的槍是真的可以拿的道具,拿走幾秒後會補上,每個人都選得到
// ======================================================================
const JY_ARM = 4;                                   // 第幾個任務點是軍械室槍架
const JY_END = [110, 20];
const JY_ROOMS = [                                  // [x1, z1, x2, z2, 牆面, 門洞 [邊, 起, 迄]…]
  [-96, -40, -76, -24, 'hosp', ['e', -34, -30]],
  [-72, -44, -56, -20, 'hosp', ['w', -34, -30], ['n', -66, -62], ['s', -66, -62]],
  [-72, -60, -56, -48, 'hosp', ['s', -66, -62]],
  [-82, 0, -50, 20, 'dorm', ['n', -66, -62], ['e', 8, 12]],
  [-44, -2, -26, 22, 'dorm', ['w', 8, 12], ['e', 8, 12]],
  [-22, 0, 2, 20, 'arm', ['w', 8, 12], ['e', 6, 14]],
  [88, -38, 110, -12, 'dorm', ['w', -28, -22], ['s', 96, 102]],
];
const JY_HALLS = [[-76, -34, -72, -30], [-66, -48, -62, -44], [-66, -20, -62, 0], [-50, 8, -44, 12], [-26, 8, -22, 12], [2, 6, 8, 14], [84, -28, 88, -22], [96, -12, 102, -6]];
// 牆上的槍架:[武器, x, z]
const JY_GUNS = [
  ['m4a1', -17.6, 0.3], ['ak47', -15.2, 0.3], ['aug', -12.8, 0.3], ['sg552', -10.4, 0.3], ['m3', -6, 0.3], ['xm1014', -3.4, 0.3],
  ['mp5', -17.6, 19.7], ['ump45', -15.2, 19.7], ['p90', -12.8, 19.7], ['mac10', -10.4, 19.7], ['scout', -6, 19.7], ['awp', -3.4, 19.7],
];
const JY_SIDE = [['deagle', -11.6, 10], ['fiveseven', -10.2, 10], ['usp', -8.8, 10]];
// 固定位置的感染者:[x, z, 第幾區, 面向, 1 = 站著打盹 (蹲著走不會吵醒)]
const JY_IDLE = [
  [-64, -24, 1, 3.14, 1], [-69, -57, 1, 0.6, 1],
  [-64, -3, 2, 0, 0], [-76, 6, 2, 1.2, 1], [-71, 14, 2, 2.6, 1], [-58, 5, 2, 0.4, 1], [-55, 16, 2, 4, 1], [-79, 17, 2, 5, 1], [-31, 3, 2, 1.5, 1], [-32, 18, 2, 2.4, 0],
];
MAPDEFS.camp = {
  name: '第七營區', sub: '軍醫室、軍械室與車場', zmOnly: true, navStep: 2,
  walk: [...JY_ROOMS.map(r => r.slice(0, 4)), ...JY_HALLS, [8, -46, 84, 40], [88, -6, 130, 44], [130, 14, 152, 26]],
  layout: { x0: -100, z0: -64, w: 256, h: 112 }, bounds: { minX: -100, maxX: 156, minZ: -64, maxZ: 48 },
  blockH: (x1, z1, w, h) => (x1 < 8 ? 4.6 : x1 >= 84 && z1 < -6 ? 4.8 : 4.2),
  sites: { A: { x1: 30, z1: -20, x2: 60, z2: 20, plant: [46, -2] }, B: { x1: 92, z1: 0, x2: 126, z2: 40, plant: [104, 14] } },
  spawn: { T: { x: -90, z: -32 }, CT: { x: 110, z: 30 } }, hostages: [], hostageRoom: [-90, -32], rescue: { x: 110, z: 30, r: 8 },
  pts: { tsp: [-88, -32], ctsp: [110, 32], A: [46, -2], B: [104, 14] },
  zmRoute: [[-88, -32], [-79, -32], [-64, -54], [-34, 10], [-10, 7], [-1, 10], [46, -2], [100, -26], [98, 2], [107, 14]],
  zmTruck: { E: JY_END.slice() },
  zmSpot: { code: [-77.2, -28.6], key: [-58.2, -54], alarm: [0.8, 4.2], radio: [107, -26], fuel: [107.4, 21.7] },
  zmCode: { at: [[-95.1, -28.6], [-79, -35], [-90.9, -34.4]], name: ['床頭病歷', '藥櫃標籤', '你的手環'], what: '門禁密碼', pad: '門禁鍵盤', title: '軍醫室從外面上了鎖', hint: '門禁要三個數字。看看病歷、藥櫃，還有你們手上的手環。' },
  zmCoop: { duo: [[-28.4, 4.4], [-28.4, 15.6]] },
  zmCoopTxt: { duo: { title: '軍械室雙人鎖', hint: '軍規：軍械室必須由兩個人同時開鎖。各站一邊按 E 轉住鑰匙，撐 4 秒。' } },
  zmLights: [[46, -20], [46, -2], [46, 16]],
  zmGates: [
    { r: [-74.4, -34, -74, -30, 3.1], at: 1 }, { r: [-66, -8.4, -62, -8, 3.1], at: 2 }, { r: [-24.4, 8, -24, 12, 3.1], at: 3 },
    { r: [4.6, 6, 5, 14, 3.6], at: 5 }, { r: [85.8, -28, 86.2, -22, 3.4], at: 6 }, { r: [96, -9.2, 102, -8.8, 3.4], at: 7 },
  ],
  zmZone: jyZone, zmLocked: (x, z) => jyZone(x, z) !== zmZoneOpen(),
  zmFuelName: '軍卡油箱',
  zmBarrels: [[20, -30], [21, -31], [60, 28], [61, 29], [62, 28], [74, -38], [30, 30], [126, 4], [125, 5], [92, 38], [93, 39], [124, 38]],
  zmLore: [
    { p: [-86, -26], r: 5, t: [['你', '點滴早就空了。我躺了多久？……我叫什麼名字？']] },
    { p: [-64, -34], r: 6, t: [['你', '前面有個士兵，背對我們站著。他怎麼一動也不動？'], ['你', '……那不是活人。用刀，動作小一點。']] },
    { p: [-64, 2], r: 4, t: [['你', '寢室裡還有好幾個。蹲著走，別吵醒他們。']] },
    { p: [-36, 10], r: 6, t: [['廣播', '「第七營區全體人員，留在原地，等待支援。」'], ['你', '這段廣播不知道重播幾天了。沒有人來。']] },
    { p: [14, 10], r: 7, t: [['你', '整個營區……一個活人都沒有。外面到底發生了什麼事？']] },
    { p: [92, -26], r: 5, t: [['廣播', '「……有人嗎……醫務室還有人嗎……」'], ['你', '等一下。那是我的聲音。']] },
  ],
  noDecor: () => true, noCity: true,
  theme: { tex: { wall: 'concrete', wall2: 'wall_plaster', ground: 'ground_asphalt', concrete: 'concrete', crate: 'crate', container: 'container' },
    albedo: { wall: 0.46, wall2: 0.5, concrete: 0.47, ground: 0.4 }, sun: 0xff9d5c, sunI: 2.0,
    hemi: [0xaebcd6, 0x7c7266, 0.72], fog: 0xa48f86, fogD: 0.0058, sunDir: [-0.72, 0.24, 0.46],
    sky: { zen: [0.12, 0.17, 0.29], hor: [0.8, 0.47, 0.32], gnd: [0.27, 0.25, 0.25], glow: [1, 0.42, 0.14], glowI: 1.1, cld: [0.28, 0.27, 0.32], cldLit: [0.96, 0.5, 0.3], cldK: 0.9 } },
  build: buildCamp,
};
function jyZone(x, z) {
  if (x < -74.2) return z < -10 ? 0 : 2;
  if (x < -24.2) return z < -8.2 ? 1 : 2;
  if (x < 4.8) return 3;
  if (x < 86) return 4;
  return z < -9 ? 5 : 6;
}

// ---------------------------------------------------------------------
//  劇情:感染第 17 天,失憶的士兵們在軍醫室醒來
// ---------------------------------------------------------------------
const ZM_CHAPTER_1 = {
  map: 'camp', atmos: 'map', cineT: 'wake', near: true, gate: true, parked: true, sneak: JY_ARM, bruteAt: 8, ease: 0.86, next: '2',
  tag: '第一章', name: '甦醒', start: '軍醫室', end: ['truck', '軍用卡車'], win: '衝出第七營區',
  route: [['code', '軍醫室門禁'], ['key', '處置室'], ['duo', '軍械室大門'], ['arm', '軍械室槍架'], ['alarm', '軍械室鐵捲門'], ['lights', '操場探照燈'], ['radio', '通訊室'], ['cp', '車場工具間'], ['fuel', '軍用卡車油箱']],
  open: [['你', '頭好痛……這裡是哪裡？門從外面鎖住了。'], ['軍醫', '（錄音）如果你們醒了，先別出聲。外面已經不是你們記得的樣子。'], ['軍醫', '（錄音）門禁是三個數字：床號、藥櫃，還有你們手環上的編號。']],
  story: [null,
    { goal: '找出三個數字，打開軍醫室的門', done: ['門開了', '門外很安靜。桌上只有手術刀和軍刀，先拿著。', '#a6d8ff'],
      talk: [['你', '點滴架上寫著日期。最後一次換藥，是三天前。']] },
    { goal: '穿過護理站，到處置室找值班軍官的識別卡', act: '拿走值班識別卡', done: ['床位名冊', '四張床、四個名字，每一個都蓋了死亡章。是你們的名字。', '#ffd27a'],
      talk: [['軍醫', '（錄音）我把你們列在死亡名單上。這樣就不會有人來帶走你們。'], ['你', '死亡名單？我們明明還活著。誰要帶走我們？'], ['軍醫', '（錄音）往南穿過寢室，軍械室在警衛廳後面。別驚動他們。']] },
    { goal: '安靜穿過寢室，到警衛廳一起打開軍械室', done: ['軍械室開了', '終於有像樣的東西可以用了。', '#9fe86a'] },
    { goal: '進軍械室，每個人選一把槍', done: ['武器在手', '出口的鐵捲門要通電才會升起。馬達很吵，先補滿彈藥。', '#9fe86a'],
      talk: [['你', '手指自己知道該怎麼上膛。看來我真的是軍人。']] },
    { goal: '啟動軍械室出口的鐵捲門', act: '啟動鐵捲門', on: ['警報響了！', '鐵捲門還要 {s} 秒才會全開。整棟樓的感染者都聽見了，守住軍械室！'], off: ['鐵捲門升起來了', '外面就是操場。{next}'],
      offTalk: [['你', '探照燈還亮著，把整個操場照得跟白天一樣。'], ['你', '牠們全往光裡聚集。得先把燈關掉。']] },
    { goal: '到操場熄滅三座連動的探照燈', done: ['操場暗下來了', '失去目標的影子慢慢散開。往東邊的通訊室走。', '#a6d8ff'] },
    { goal: '到通訊室呼叫外面的人', act: '接通無線電', done: ['每個頻道都有人說話', '仔細一聽，全是同一個聲音。那是你自己的聲音。', '#a6d8ff'],
      talk: [['無線電', '「第七營區，這裡很安全。把門打開。」'], ['你', '我根本沒有說過這句話。'], ['軍醫', '（錄音）不要回答任何聲音。真正的活人會敲三下。往城裡走，那裡有另一台電台。']] },
    { goal: '穿過通訊室後門，到車場補給', done: ['車場工具間', '只剩一台軍卡，油箱是空的。油桶散落在車場裡。'] },
    { goal: '找四桶柴油，加進軍用卡車', done: ['油加滿了', '發動引擎，從東邊的營門衝出去。', '#9fe86a'] },
    { goal: '發動軍卡，守到引擎暖好', act: '發動引擎' },
  ],
  truckTxt: { name: '軍用卡車', on: ['引擎發動了！', '老軍卡要暖車 {s} 秒。引擎聲把整個營區都吵醒了，守住車子！'], hold: '引擎暖車中 {s} 秒 — 守住軍卡！', board: '可以出發了！所有活著的隊友快上車',
    ready: ['可以出發了！', '所有活著的隊友快到卡車旁 (黃圈) — 30 秒後就衝出營門'], outro: '軍卡撞開營門，把第七營區甩在身後。沒有人回頭，也沒有人記得自己為什麼會在那裡。' },
  epi: ['19:40　軍卡開上公路。後照鏡裡，第七營區只剩下探照燈的一點光。', '收音機一路都在沙沙響。快到凌晨的時候，它忽然安靜下來，用你的聲音說：「你們要去哪裡？」', '沒有人伸手去關。'],
  cine: ['「……滴……滴……滴……」', '「如果你們還聽得到我的聲音，就醒過來。」'],
  intro: '你不記得自己是誰。軍醫室的門從外面上了鎖，手邊只有一把刀。',
};

// ---------------------------------------------------------------------
//  建築與擺設
// ---------------------------------------------------------------------
function jyMats() {
  const M = (k, o) => MATS[k] || (MATS[k] = std(o)), G = (k, c) => MATS[k] || (MATS[k] = new THREE.MeshBasicMaterial({ color: c }));
  M('jySteel', { color: 0x8d9497, metalness: 0.6, roughness: 0.42 }); M('jyDark', { color: 0x24292b, metalness: 0.4, roughness: 0.6 }); M('jyOlive', { color: 0x4b5338, metalness: 0.15, roughness: 0.75 });
  M('jySheet', { color: 0xc3c8c4, roughness: 0.95 }); M('jyBlanket', { color: 0x4d5b45, roughness: 1 }); M('jyWood', { color: 0x6b4e33, roughness: 0.8 }); M('jyRed', { color: 0x9a2c22, roughness: 0.6 }); M('jyPaper', { color: 0xd9d3bd, roughness: 0.95 });
  M('jyCurt', { color: 0x7fa39b, roughness: 1, side: THREE.DoubleSide }); M('jyPeg', { color: 0x9b8f78, roughness: 0.9 }); M('jyYel', { color: 0xc99a2c, roughness: 0.6 });
  G('jyTube', 0xe6f4ff); G('jyTubeOff', 0x3b4448); G('jyExit', 0x4dff8a); G('jyScreen', 0x58d08a); G('jyWarm', 0xffd8a0);
  const wall = (key, top, low, line) => rfPaint(key, 512, 512, c => {
    c.fillStyle = top; c.fillRect(0, 0, 512, 512); c.fillStyle = low; c.fillRect(0, 286, 512, 226); c.fillStyle = line; c.fillRect(0, 280, 512, 9); c.fillStyle = '#2b2f2e'; c.fillRect(0, 494, 512, 18);
    for (let i = 0; i < 9000; i++) { c.fillStyle = i % 2 ? '#ffffff0c' : '#1a1d1914'; c.fillRect(srand() * 512, srand() * 512, 3, 2); }
    rfDrips(c, 512, 0, 230, 22);
    for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(60,56,46,.22)'; c.beginPath(); c.ellipse(srand() * 512, 300 + srand() * 190, 12 + srand() * 42, 5 + srand() * 22, srand() * 3, 0, TAU); c.fill(); }
  }, false, { roughness: 0.82 });
  wall('jyW_hosp', '#c4c9bf', '#7f9c90', '#4f6a60'); wall('jyW_dorm', '#b9b29c', '#6e7354', '#474b36'); wall('jyW_arm', '#8f948f', '#565d58', '#c79a2e');
  rfPaint('jyTile', 512, 512, c => { c.fillStyle = '#8f978f'; c.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = 128 + srand() * 26 | 0; c.fillStyle = `rgb(${v},${v + 6},${v})`; c.fillRect(x * 64 + 1, y * 64 + 1, 62, 62); } for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(46,38,30,${0.02 + srand() * 0.05})`; c.beginPath(); c.ellipse(srand() * 512, srand() * 512, 2 + srand() * 22, 1 + srand() * 9, srand() * 3, 0, TAU); c.fill(); } c.strokeStyle = 'rgba(30,28,26,.35)'; c.lineWidth = 1.2; for (let i = 0; i < 9; i++) { let x = srand() * 512, y = srand() * 512; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 7; j++) c.lineTo(x += srand() * 34 - 17, y += srand() * 34 - 17); c.stroke(); } }, false, { roughness: 0.5 });
  rfPaint('jyCeil', 256, 256, c => { c.fillStyle = '#a5a79f'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#6d706a'; c.lineWidth = 3; for (let i = 0; i <= 4; i++) { c.strokeRect(i * 64, -4, 0.1, 264); c.strokeRect(-4, i * 64, 264, 0.1); } rfDrips(c, 256, 0, 200, 9); }, false, { roughness: 0.95 });
  rfPaint('jyBlood', 256, 256, c => { c.clearRect(0, 0, 256, 256); for (let i = 0; i < 46; i++) { const a = srand() * TAU, r = srand() * srand() * 118; c.fillStyle = `rgba(${58 + srand() * 34 | 0},9,7,${0.35 + srand() * 0.5})`; c.beginPath(); c.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 4 + srand() * 24, 3 + srand() * 14, a, 0, TAU); c.fill(); } }, false, { transparent: true, roughness: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
}
function buildCamp() {
  jyMats(); containerMats();
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const box = (x, y, z, w, h, d, m, ry = 0) => { const o = new THREE.Mesh(unit, m); o.scale.set(w, h, d); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const solid = (x1, z1, x2, z2, h, m = 'metal') => boxes.push({ min: { x: x1, y: 0, z: z1 }, max: { x: x2, y: h, z: z2 }, mat: m });
  const cyl = (x, y, z, r, h, m, seg = 14) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); o.position.set(x, y + h / 2, z); o.castShadow = true; DECOR.add(o); return o; };
  const flat = (x, y, z, w, d, m, u = 1, v = 1, up = true) => { const o = rfFace(DECOR, x, y, z, w, d, m, u, v); o.rotation.x = up ? -Math.PI / 2 : Math.PI / 2; o.receiveShadow = true; return o; };
  const sign = (x, y, z, ry, title, en, w = 3, bg = '#26332a', fg = '#f3ecd4') => {
    const mat = rfPaint('jySign' + title, 768, 180, c => { c.fillStyle = bg; c.fillRect(0, 0, 768, 180); c.strokeStyle = fg; c.lineWidth = 5; c.strokeRect(9, 9, 750, 162); c.fillStyle = fg; c.font = 'bold 76px sans-serif'; c.fillText(title, 34, 96, 700); c.font = 'bold 32px sans-serif'; c.globalAlpha = 0.75; c.fillText(en, 36, 148, 700); }, true);
    rfFace(DECOR, x, y, z, w, w * 180 / 768, mat).rotation.y = ry;
  };
  const blood = (x, z, s) => { const o = flat(x, 0.022, z, s, s, MATS.jyBlood); o.rotation.z = x * 1.7; };

  // ===== 室內:牆面、地磚、天花板 =====
  const H = 3.2;
  const panel = (key, axis, c, a, b, ry) => { if (b - a < 0.05) return; const o = rfFace(DECOR, axis === 'x' ? (a + b) / 2 : c, H / 2, axis === 'x' ? c : (a + b) / 2, b - a, H, MATS['jyW_' + key], (b - a) / 3.2, 1); o.rotation.y = ry; o.receiveShadow = true; };
  for (const [x1, z1, x2, z2, key, ...doors] of JY_ROOMS) {
    const e = 0.02, S = { n: ['x', z1 + e, x1, x2, 0], s: ['x', z2 - e, x1, x2, Math.PI], w: ['z', x1 + e, z1, z2, Math.PI / 2], e: ['z', x2 - e, z1, z2, -Math.PI / 2] };
    for (const k in S) { const [ax, c, a, b, ry] = S[k]; let p = a; for (const [, da, db] of doors.filter(d => d[0] === k).sort((q, r) => q[1] - r[1])) { panel(key, ax, c, p, da, ry); p = db; } panel(key, ax, c, p, b, ry); }
    flat((x1 + x2) / 2, 0.014, (z1 + z2) / 2, x2 - x1, z2 - z1, key === 'arm' ? MATS.concrete : MATS.jyTile, (x2 - x1) / 4, (z2 - z1) / 4);
    slab(x1 - 0.4, z1 - 0.4, x2 + 0.4, z2 + 0.4, H + 0.3, 0.3, 'concrete'); flat((x1 + x2) / 2, H - 0.012, (z1 + z2) / 2, x2 - x1, z2 - z1, MATS.jyCeil, (x2 - x1) / 4, (z2 - z1) / 4, false);
  }
  for (const [x1, z1, x2, z2] of JY_HALLS) {
    slab(x1 - 0.1, z1 - 0.1, x2 + 0.1, z2 + 0.1, H + 0.32, 0.3, 'concrete'); flat((x1 + x2) / 2, 0.012, (z1 + z2) / 2, x2 - x1, z2 - z1, MATS.jyTile, (x2 - x1) / 4, (z2 - z1) / 4);
    const alongX = [-76, -50, -26, 2, 84].includes(x1);   // 走道兩側的牆
    if (alongX) { panel('dorm', 'x', z1 + 0.02, x1, x2, 0); panel('dorm', 'x', z2 - 0.02, x1, x2, Math.PI); } else { panel('dorm', 'z', x1 + 0.02, z1, z2, Math.PI / 2); panel('dorm', 'z', x2 - 0.02, z1, z2, -Math.PI / 2); }
  }
  // 日光燈 (有的壞了)
  for (const [x, z, on] of [[-90, -32, 1], [-81, -32, 0], [-64, -38, 1], [-64, -26, 0], [-64, -54, 1], [-64, -12, 0], [-74, 10, 0], [-58, 10, 1], [-35, 4, 1], [-35, 16, 0], [-16, 6, 1], [-16, 14, 1], [-4, 10, 1], [94, -26, 1], [104, -26, 0]]) { box(x, H - 0.09, z, 1.7, 0.1, 0.34, MATS.jyDark); box(x, H - 0.15, z, 1.56, 0.03, 0.2, on ? MATS.jyTube : MATS.jyTubeOff); }
  pointLights([[-89, 2.7, -32], [-64, 2.7, -40], [-64, 2.7, -54], [-59, 2.7, 10], [-35, 2.7, 8], [96, 2.7, -26]], 0xd6ecff, 1.15, 17);
  pointLights([[-14, 2.8, 10], [-3, 2.8, 10]], 0xffe2b8, 1.3, 16);

  // ===== 0 軍醫室:八張病床 =====
  const bed = (x, z, ry, messy) => {
    const c = Math.cos(ry), s = Math.sin(ry), P = (a, b) => [x + a * c + b * s, z - a * s + b * c];
    for (const b of [-0.95, 0.95]) { const [px, pz] = P(0, b); box(px, 0.55, pz, 0.95, b < 0 ? 1.05 : 0.8, 0.05, MATS.jySteel, ry); }
    box(x, 0.42, z, 0.92, 0.08, 1.9, MATS.jySteel, ry); box(x, 0.54, z, 0.88, 0.18, 1.84, MATS.jySheet, ry);
    { const [px, pz] = P(0, -0.7); box(px, 0.68, pz, 0.6, 0.12, 0.36, MATS.jySheet, ry); } { const [px, pz] = P(messy ? 0.3 : 0, 0.35); box(px, 0.65, pz, messy ? 0.7 : 0.94, 0.07, 1.05, MATS.jyBlanket, ry + (messy ? 0.4 : 0)); }
    solid(x - 0.48, z - 0.98, x + 0.48, z + 0.98, 0.72, 'wood');
  };
  for (let i = 0; i < 4; i++) {
    const x = -93 + i * 4.2; bed(x, -38.4, 0, i % 2 === 0); bed(x, -25.6, Math.PI, i !== 1);
    for (const [z, k] of [[-38.9, 1], [-25.1, -1]]) { cyl(x + 0.85, 0, z, 0.022, 1.95, MATS.jySteel, 8); box(x + 0.85, 1.93, z, 0.4, 0.03, 0.03, MATS.jySteel); box(x + 0.98, 1.72, z, 0.13, 0.26, 0.05, MATS.jySheet); box(x + 0.85, 0.03, z, 0.5, 0.04, 0.5, MATS.jyDark); if (i < 3) { const cz = z + k * 0.55; box(x + 2.1, 1.35, cz, 0.04, 1.9, 1.8, MATS.jyCurt); box(x + 2.1, 2.34, cz, 0.05, 0.05, 2.3, MATS.jySteel); } }
  }
  for (const [x, z, ry] of [[-85, -31.4, 0.5], [-80.2, -29, -0.2]]) { for (const y of [0.3, 0.85]) box(x, y, z, 0.95, 0.04, 0.55, MATS.jySteel, ry); for (const a of [-0.42, 0.42]) box(x + a * Math.cos(ry), 0.5, z - a * Math.sin(ry), 0.04, 0.95, 0.5, MATS.jySteel, ry); box(x, 0.96, z, 0.3, 0.16, 0.2, MATS.jyRed, ry + 0.4); box(x + 0.2, 0.92, z + 0.1, 0.24, 0.1, 0.16, MATS.jyPaper, ry); solid(x - 0.5, z - 0.4, x + 0.5, z + 0.4, 0.95); }
  for (const z of [-37.6, -36.4]) { box(-95.6, 0.95, z, 0.7, 1.9, 1.1, MATS.jySteel); solid(-96, z - 0.55, -95.2, z + 0.55, 1.9); }
  for (const x of [-94, -89.9, -81.4]) box(x, 0.4, -36.4, 0.4, 0.05, 0.4, MATS.jyWood), box(x, 0.2, -36.4, 0.06, 0.4, 0.06, MATS.jyDark);
  box(-77.1, 1.0, -37, 1.1, 2, 2.6, MATS.jySteel); box(-77.68, 1.3, -37, 0.04, 1.2, 2.3, MATS.jyCurt); solid(-77.7, -38.4, -76, -35.7, 2); sign(-77.7, 2.3, -37, -Math.PI / 2, '藥品櫃', 'PHARMACY', 1.4, '#7c2a22');
  sign(-76.05, 2.75, -32, -Math.PI / 2, '軍醫室', 'INFIRMARY · 閒人勿進', 2.6); blood(-80, -31, 2.4); blood(-86, -34, 1.4);
  rfFace(DECOR, -95.94, 1.7, -32, 1.6, 1.1, rfPaint('jyBoard', 512, 352, c => { c.fillStyle = '#e4e2d6'; c.fillRect(0, 0, 512, 352); c.fillStyle = '#26332a'; c.font = 'bold 34px sans-serif'; c.fillText('觀察病床　第一批', 24, 48); c.font = '28px sans-serif'; for (let i = 0; i < 4; i++) c.fillText(`床 ${i + 1}　無發燒　無症狀`, 28, 104 + i * 44); c.fillStyle = '#b02a1e'; c.font = 'bold 40px sans-serif'; c.fillText('不要讓任何人帶走他們', 24, 318); }, true)).rotation.y = Math.PI / 2;

  // ===== 1 護理站、處置室 =====
  addBlock(-70.6, -40, -69.4, -36, 1.1, 'jyWood'); addBlock(-70.6, -36, -66.6, -34.9, 1.1, 'jyWood');
  box(-69.9, 1.32, -38.4, 0.5, 0.4, 0.5, MATS.jyDark); box(-69.63, 1.33, -38.4, 0.02, 0.3, 0.4, MATS.jyScreen); box(-68.4, 1.13, -35.5, 0.6, 0.05, 0.4, MATS.jyPaper, 0.4);
  sign(-64, 2.72, -43.95, 0, '處置室', 'TREATMENT ▲', 2.4); sign(-64, 2.72, -20.05, Math.PI, '寢室・軍械室', 'BARRACKS · ARMORY ▼', 3); blood(-64, -25, 3); blood(-60, -30, 1.8); blood(-64, -46, 2.2);
  { const x = -58.2, z = -40; box(x, 0.6, z, 0.75, 0.09, 1.9, MATS.jySteel, 0.35); box(x, 0.7, z, 0.66, 0.12, 1.8, MATS.jySheet, 0.35); for (const a of [-0.7, 0.7]) cyl(x, 0, z + a, 0.03, 0.6, MATS.jyDark, 6); solid(x - 0.6, z - 1, x + 0.6, z + 1, 0.8); }
  for (let i = 0; i < 4; i++) { box(-56.6, 0.45, -30 + i * 1.1, 0.6, 0.08, 0.95, MATS.jyDark); box(-56.35, 0.8, -30 + i * 1.1, 0.08, 0.7, 0.95, MATS.jyDark); } solid(-57, -30.5, -56, -26.2, 0.9);
  box(-64, 0.72, -53.2, 0.85, 0.14, 2.1, MATS.jySteel, Math.PI / 2); box(-64, 0.35, -53.2, 0.5, 0.7, 0.5, MATS.jyDark); solid(-65.1, -53.7, -62.9, -52.7, 0.8); cyl(-64, 2.1, -53.2, 0.55, 0.14, MATS.jySheet, 20); blood(-64, -54.6, 2.2);
  for (const x of [-70.5, -68.8]) { box(x, 1, -59.5, 1.5, 2, 0.8, MATS.jySteel); solid(x - 0.75, -60, x + 0.75, -59.1, 2); }

  // ===== 2 寢室、警衛廳 =====
  const bunk = (x, z) => { for (const sx of [-0.5, 0.5]) for (const sz of [-1, 1]) box(x + sx, 0.95, z + sz, 0.06, 1.9, 0.06, MATS.jyDark); for (const y of [0.45, 1.45]) { box(x, y, z, 1, 0.07, 2, MATS.jyDark); box(x, y + 0.11, z, 0.92, 0.15, 1.92, MATS.jySheet); box(x, y + 0.21, z + 0.3, 0.96, 0.07, 1.25, MATS.jyBlanket); } solid(x - 0.55, z - 1.05, x + 0.55, z + 1.05, 1.9, 'wood'); };
  for (let i = 0; i < 5; i++) { const x = -79.8 + i * 5.2; if (i !== 3) bunk(x, 1.4); bunk(x, 18.6); if (i < 4) { box(x + 1.3, 0.92, 19.6, 0.9, 1.84, 0.6, MATS.jyOlive); solid(x + 0.85, 19.3, x + 1.75, 20, 1.84); } }
  for (const x of [-74.6, -69.4, -59]) bunk(x, 12.6);
  for (let i = 0; i < 5; i++) for (const [z1, z2] of [[2.8, 5.6], [14.4, 17.2]]) { const x = -77.2 + i * 5.2; for (let z = z1 + 0.35; z < z2; z += 0.7) { box(x, 0.95, z, 0.56, 1.9, 0.66, MATS.jyOlive); box(x - 0.285, 1.5, z, 0.01, 0.3, 0.4, MATS.jyDark); box(x + 0.285, 1.5, z, 0.01, 0.3, 0.4, MATS.jyDark); } solid(x - 0.3, z1, x + 0.3, z2, 1.9); }
  for (const [x, z] of [[-75, 6.4], [-68, 7], [-57, 13.4], [-54, 7], [-71, 9.4]]) { box(x, 0.24, z, 0.9, 0.46, 0.5, MATS.jyOlive, x); box(x + 0.7, 0.05, z + 0.4, 0.6, 0.08, 0.4, MATS.jyBlanket, z); }
  blood(-73, 8, 2.6); blood(-56, 8, 2); blood(-62, 14, 1.6);
  addBlock(-42, -1, -40.6, 5, 1.05, 'jyWood'); box(-41.3, 1.28, 2, 0.5, 0.4, 0.5, MATS.jyDark); sign(-26.05, 2.75, 10, -Math.PI / 2, '軍械室', 'ARMORY · 雙人開鎖', 3, '#6d231b'); addSandbags(-37, 16, -33, 16.6); blood(-34, 12, 2.4);
  // ===== 3 軍械室:工作檯、牆上槍架、彈藥箱、鐵絲網 =====
  for (const [z, k, ry] of [[0, 1, 0], [20, -1, Math.PI]]) {
    for (const [x1, x2] of [[-18.9, -9.1], [-7.4, -2]]) {
      const c = (x1 + x2) / 2, w = x2 - x1, zc = z + k * 0.35; box(c, 0.8, zc, w, 0.08, 0.7, MATS.jyOlive); box(c, 0.38, zc, w - 0.2, 0.76, 0.56, MATS.jyDark); solid(x1, zc - 0.35, x2, zc + 0.35, 0.84, 'wood');
      box(c, 1.62, z + k * 0.05, w, 1.36, 0.06, MATS.jyPeg); for (const y of [1.0, 2.26]) box(c, y, z + k * 0.1, w, 0.06, 0.14, MATS.jySteel); box(c, 2.4, z + k * 0.3, w, 0.05, 0.12, MATS.jyWarm);
      for (let x = x1 + 0.5; x < x2; x += 0.9) box(x, 0.95, zc + k * 0.12, 0.3, 0.2, 0.2, Math.round(x * 3) % 2 ? MATS.jyOlive : MATS.jyYel);
    }
    for (const [id, gx, gz] of JY_GUNS) if (Math.abs(gz - z) < 1) { sign(gx, 1.17, z + k * 0.13, ry, WEAPONS[id].name, '', 0.95, '#d9d3bd', '#1d211d'); for (const o of [-0.35, 0.3]) box(gx + o, 1.45, z + k * 0.15, 0.04, 0.05, 0.2, MATS.jySteel); }
  }
  box(-10.2, 0.86, 10, 5, 0.08, 1.3, MATS.jyOlive); box(-10.2, 0.41, 10, 4.7, 0.82, 1.05, MATS.jyDark); solid(-12.7, 9.35, -7.7, 10.65, 0.9, 'wood');
  // 彈藥層架
  for (const [x1, x2, z] of [[-19.5, -14.5, 5.6], [-19.5, -14.5, 14.4], [-7, -3, 5.2], [-7, -3, 14.8]]) {
    const c = (x1 + x2) / 2, w = x2 - x1; for (const y of [0.15, 0.85, 1.55]) box(c, y, z, w, 0.05, 0.7, MATS.jySteel); for (const x of [x1 + 0.04, c, x2 - 0.04]) for (const o of [-0.32, 0.32]) box(x, 1, z + o, 0.05, 2, 0.05, MATS.jyDark);
    for (const y of [0.17, 0.87, 1.57]) for (let x = x1 + 0.35; x < x2 - 0.2; x += 0.62) if (srand() < 0.78) { const h = 0.22 + srand() * 0.24; box(x, y + h / 2, z, 0.46, h, 0.5, [MATS.jyOlive, MATS.jyWood, MATS.jyDark][srand() * 3 | 0], (srand() - 0.5) * 0.2); }
    solid(x1, z - 0.36, x2, z + 0.36, 2);
  }
  for (const [t, en, x, z, ry] of [['步槍', 'RIFLES', -14, 0.2, 0], ['霰彈槍', 'SHOTGUNS', -4.7, 0.2, 0], ['衝鋒槍', 'SMG', -14, 19.8, Math.PI], ['狙擊槍', 'SNIPERS', -4.7, 19.8, Math.PI]]) sign(x, 2.78, z, ry, t, en, 1.9, '#2a2d29', '#ffcf6a');
  for (const [x, z] of [[-21, 2], [-21, 3.4], [-21, 17], [-21, 18.4], [-20.9, 2.6]]) { const top = z === 2.6; box(x, top ? 0.9 : 0.3, z, 1.1, 0.6, 1.1, MATS.jyOlive); box(x + 0.56, top ? 0.9 : 0.3, z, 0.02, 0.16, 0.7, MATS.jyYel); } solid(-21.6, 1.4, -20.4, 4, 1.2, 'wood'); solid(-21.6, 16.4, -20.4, 19, 0.6, 'wood');
  sign(1.95, 3.0, 10, -Math.PI / 2, '操場', 'PARADE GROUND ▶', 2.4);

  // ===== 4 操場:司令台、旗桿、營舍、哨塔、車輛 =====
  sign(8.05, 3.75, 10, Math.PI / 2, '軍械室', 'ARMORY', 4, '#6d231b');
  addBlock(38, -45, 56, -40, 1.1, 'concrete'); stairs(44, -40, 50, -37.6, '-z', 1.1, 'concrete'); slab(37, -46, 57, -39.5, 4.4, 0.25, 'concrete'); for (const x of [38, 55.6]) addBlock(x, -40.4, x + 0.4, -40, 4.2, 'metalCap', 0, { ao: false });
  rfFace(DECOR, 47, 3.1, -45.9, 12, 1.5, rfPaint('jyMotto', 1024, 128, c => { c.fillStyle = '#5c1f18'; c.fillRect(0, 0, 1024, 128); c.fillStyle = '#f0d79a'; c.font = 'bold 84px sans-serif'; c.textAlign = 'center'; c.fillText('第 七 營 區', 512, 94); }, true));
  cyl(47, 0, -34, 0.09, 11, MATS.jySteel, 10); box(48.1, 9.9, -34, 2.1, 1.3, 0.03, MATS.jyOlive); addBlock(46, -35, 48, -33, 0.35, 'concrete');
  for (const [x1, z1, x2, z2, t] of [[14, -40, 28, -30, '第一連'], [14, 22, 28, 32, '餐廳'], [64, 24, 80, 34, '第二連']]) {
    addBlock(x1, z1, x2, z2, 4, 'wall2', 0, { trim: true }); const mid = (x1 + x2) / 2, f = z1 < 0; const fz = f ? z2 : z1, fc = f ? '+z' : '-z'; addDoor(fc, fz, mid); for (const o of [-4.6, 4.6]) addWindow(fc, fz, mid + o, 1.9); sign(mid, 3.2, fz + (f ? 0.06 : -0.06), f ? 0 : Math.PI, t, 'COMPANY', 2.6);
  }
  const tower = (x, z) => { for (const sx of [-1.3, 1.3]) for (const sz of [-1.3, 1.3]) addBlock(x + sx - 0.12, z + sz - 0.12, x + sx + 0.12, z + sz + 0.12, 5, 'metalCap', 0, { ao: false }); box(x, 5.05, z, 3.6, 0.16, 3.6, MATS.jyWood); for (const s of [-1, 1]) { box(x + s * 1.75, 5.6, z, 0.08, 1, 3.6, MATS.jyOlive); box(x, 5.6, z + s * 1.75, 3.6, 1, 0.08, MATS.jyOlive); } box(x, 7.4, z, 4, 0.14, 4, MATS.jyOlive); for (const sx of [-1.6, 1.6]) for (const sz of [-1.6, 1.6]) box(x + sx, 6.4, z + sz, 0.1, 2, 0.1, MATS.jyDark); };
  tower(80, -42); tower(12, 36); tower(126, 40);
  const tent = (x, z) => { for (const s of [-1, 1]) { const o = box(x + s * 1.55, 2.15, z, 3.5, 0.06, 5.6, MATS.jyBlanket); o.rotation.set(0, 0, -s * 0.52); for (const e of [-2.6, 2.6]) box(x + s * 2.95, 0.65, z + e, 0.08, 1.3, 0.08, MATS.jyDark); } for (const e of [-2.6, 2.6]) box(x, 1.5, z + e, 0.08, 3, 0.08, MATS.jyDark); solid(x + 2.2, z - 2, x + 3, z + 2, 0.7, 'wood'); box(x + 2.6, 0.45, z, 0.8, 0.14, 3.8, MATS.jySheet); };
  tent(66, -14); tent(66, -24); tent(24, -14); sign(66, 2.7, -11.1, 0, '戶外醫療站', 'MEDICAL', 2.6, '#8c2a20');
  for (const [x, z, b] of [[34, 4, 0], [58, 6, 0], [34, -14, 1], [56, -30, 0], [20, 14, 1], [74, 6, 1]]) addSandbags(x, z, x + (b ? 0.6 : 4.4), z + (b ? 4 : 0.6));
  cratesAt([[30, -4, 1.2], [31.3, -4, 1.0], [70, 14, 1.2], [12, -10, 1.2], [12, -8.7, 1.2], [80, -8, 1.2], [38, 34, 1.2], [39.3, 34, 1.2], [38.6, 34, 1, 1.2]]);
  addCar(54, 28, 0.6); addCar(22, 2, 1.3); container(76, -20, false, 0, 'containerG'); container(40, 26, true, 0, 'containerG'); blood(20, 10, 3.4); blood(44, 6, 3); blood(66, -18, 2.6);
  // 圍牆上的刺網
  const wire = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 1.1); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, o = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.014, 3, 10), MATS.jySteel); o.position.set(a[0] + (b[0] - a[0]) * t, 4.5, a[1] + (b[1] - a[1]) * t); o.rotation.set(0.3, Math.atan2(b[0] - a[0], b[1] - a[1]) + 0.5 * (i % 2 ? 1 : -1), 0); DECOR.add(o); } };
  wire([8, -46.4], [84, -46.4]); wire([8, 40.4], [84, 40.4]); wire([88, 44.4], [130, 44.4]); wire([130.4, 28], [130.4, 44]);
  sign(83.95, 3.8, -25, -Math.PI / 2, '通訊室', 'COMMUNICATIONS ▶', 4);

  // ===== 5 通訊室 =====
  for (let i = 0; i < 4; i++) { box(91 + i * 1.6, 1.05, -37.3, 1.3, 2.1, 0.8, MATS.jyDark); for (let j = 0; j < 5; j++) box(91 + i * 1.6, 0.5 + j * 0.34, -36.88, 1.1, 0.05, 0.02, j % 2 ? MATS.jyScreen : MATS.jyWarm); } solid(90.3, -37.8, 96.5, -36.8, 2.1);
  for (const z of [-33, -19]) { box(105, 0.75, z, 5, 0.07, 1, MATS.jyWood); solid(102.5, z - 0.5, 107.5, z + 0.5, 0.8, 'wood'); for (const x of [103.6, 105, 106.4]) { box(x, 1.03, z, 0.55, 0.42, 0.4, MATS.jyDark); box(x, 1.03, z + (z < -26 ? 0.21 : -0.21), 0.46, 0.32, 0.01, MATS.jyScreen); } }
  sign(99, 2.75, -12.05, Math.PI, '車場', 'MOTOR POOL ▼', 2.6); blood(98, -24, 2.6);

  // ===== 6 車場與營門 =====
  addBlock(89, 26, 91.6, 36, 3.2, 'wall2', 0, { trim: true }); sign(91.66, 2.6, 31, Math.PI / 2, '油料庫', 'FUEL DEPOT', 3, '#8a5a18');
  cratesAt([[92, -3.4, 1.2], [90.8, -3.4, 1.0], [128, -4, 1.2], [104, 42, 1.2], [105.3, 42, 1.2]]); container(120, 38, true, 0, 'containerG'); container(120, 2, true, 0, 'containerG'); addCar(98, 36, 1.57); addSandbags(116, 9, 121, 9.6); addSandbags(116, 31, 121, 31.6);
  for (const z of [13.2, 26.8]) { addBlock(129.2, z - 0.8, 131.4, z + 0.8, 5.4, 'wall2', 0, { trim: true }); }
  box(130.3, 5.7, 20, 1.5, 1, 15.2, MATS.jyOlive); rfFace(DECOR, 129.52, 5.7, 20, 9, 0.9, MATS.jyMotto).rotation.y = -Math.PI / 2;
  flat(120, 0.018, 20, 24, 7, MATS.concrete, 6, 2);
  flushBags();
}

// ---------------------------------------------------------------------
//  會動的東西:牆上展示的槍、營門、閃爍的燈
// ---------------------------------------------------------------------
function campScene() {
  const root = campaignGroup(scene), M = zmMats(), gate = campaignGroup(root, 130.3, 0, 20);
  for (const s of [-1, 1]) { const L = campaignGroup(gate, 0, 0, s * 6), leaf = campaignGroup(L); for (let i = 0; i < 8; i++) lb(leaf, 0.07, 3.4, 0.07, M.poleM, 0, 1.75, -s * (0.35 + i * 0.77)); for (const y of [0.2, 1.7, 3.3]) lb(leaf, 0.1, 0.12, 5.9, M.poleM, 0, y, -s * 3); L.userData.s = s; gate.userData[s] = L; }
  zxTruckScene(root);
  return { root, shade: 0.9, animate(t) {
    const q = ZM.outro ? clamp((t - ZM.outro.t0 - 2.3) * 3, 0, 1) : 0;           // 軍卡撞開營門
    for (const s of [-1, 1]) gate.userData[s].rotation.y = s * q * 1.5;
    if (q > 0 && !this.hit) { this.hit = 1; Snd.play('impMetal', { vol: 1, rate: 0.4, rev: 0.4 }); Snd.play('zDoor', { vol: 1, rate: 0.7 }); shake = Math.max(shake, 0.4); }
    MATS.jyTube.color.setScalar(1).multiply(new THREE.Color(0xe6f4ff)).multiplyScalar(Math.sin(t * 1.3) * Math.sin(t * 7.7) > 0.86 ? 0.25 : 1);
  } };
}

// ---------------------------------------------------------------------
//  開場:躺在病床上慢慢睜開眼睛
// ---------------------------------------------------------------------
const jyLids = () => ['top', 'bottom'].map(s => `<div id="jyLid_${s}" style="position:absolute;left:-5%;right:-5%;${s}:0;height:56vh;background:#000;border-${s === 'top' ? 'bottom' : 'top'}-left-radius:50% 22%;border-${s === 'top' ? 'bottom' : 'top'}-right-radius:50% 22%;box-shadow:0 0 60px 30px #000"></div>`).join('');
function jyWakeTick(k, sh) {
  const o = clamp((k - 0.5) / 0.5, 0, 1) * 0.3 * (k < 1.5 ? 1 : 0) + (k > 1.9 ? clamp((k - 1.9) / 1.1, 0, 1) : 0) * (k > 3.5 && k < 3.75 ? 0.25 : 1);   // 眨一下、再完全睜開
  for (const s of ['top', 'bottom']) { const e = $('jyLid_' + s); if (e) e.style.height = 56 * (1 - o) + 'vh'; if (e && o >= 1) e.style.display = 'none'; else if (e) e.style.display = ''; }
  for (const q of [0.4, 1.4, 2.4, 3.4, 4.4]) if (k > q) sh('hb' + q, () => Snd.play('heart', { vol: 0.5 }));
  if (k > 3.7) sh('up', () => Snd.play('gear', { vol: 0.5 }));
}
function jyWakeCam(k) {
  const u = sst(0, 1, clamp((k - 3.6) / 1.5, 0, 1)), r = Math.sin(k * 1.7) * 0.03 * (1 - u);
  camera.position.set(-88.8, 0.95 + u * 0.55, -38.9 + u * 0.75);
  camera.rotation.order = 'YXZ'; camera.rotation.set(0.95 * (1 - u) - 0.06 * u, Math.PI + 0.15 - 0.55 * u, 0.22 * (1 - u) + r); return true;
}

// ---------------------------------------------------------------------
//  規則 (主機)
// ---------------------------------------------------------------------
const jyOn = () => game.mode === 'zm' && CUR_MAP === 'camp';
const jySneak = () => jyOn() && ZM.stage < JY_ARM;                      // 還沒拿到槍
const jyArmed = a => !!(a.weapons && a.weapons[0]);
// 槍架任務:所有站著的真人都拿了主武器才算完成
const jyOkAt = N => N.kind !== 'arm' || (jyOn() && zmSv().filter(s => !s.isBot && zmStanding(s)).every(jyArmed) && zmSv().some(s => zmStanding(s) && jyArmed(s)));
function jyLoadout(a) {
  a.weapons = [null, null, null, null, null]; giveWeapon(a, 'knife');
  a.nades = { he: 0, flash: 0, smoke: 0 }; a.nadeSel = 'he'; syncNades(a); a.armor = 0; a.helmet = false; a.hasKit = false; a.money = 0; a.zKits = 1; a.slot = 2; a.lastSlot = 2;
}
function jyRack(id, x, z) {
  const d = WEAPONS[id]; if (!d) return null;
  const it = spawnItem('weapon', id, new V3(x, z === 10 ? 0.95 : 1.52, z), new V3(), null, { def: d, clip: d.mag || 0, res: (d.mag || 30) * 5, sil: false, burst: false });
  it.rest = true; it.spin = 0; it.mesh.position.copy(it.pos); jyHang(it); return it;
}
// 掛在牆上的槍:側面朝外 (主機和客人都靠位置判斷)
function jyHang(it) {
  if (it.kind !== 'weapon' || CUR_MAP !== 'camp' || !it.rest || it.pos.y < 1.3 || it.pos.y > 1.7) return false;
  const n = Math.abs(it.pos.z - 0.3) < 0.1, s = Math.abs(it.pos.z - 19.7) < 0.1; if (!n && !s) return false;
  it.mesh.rotation.set(0, n ? Math.PI / 2 : -Math.PI / 2, it.mesh.userData.gold ? Math.PI / 2 : 0); it.mesh.scale.setScalar(1.5); return true;
}
function jyStart(sv) {
  ZM.jy = { rack: [], seen: 0, t: 0 };
  for (const [id, x, z] of JY_GUNS.concat(JY_SIDE)) ZM.jy.rack.push({ id, x, z, it: jyRack(id, x, z), t: 0 });
  zmLoot({ x: -19, z: 10, y: 0 }, [['armor', 'kev'], ['armor', 'kev'], ['armor', 'helm'], ['armor', 'helm'], ['ammo'], ['ammo'], ['med'], ['med'], ['nade', 'he'], ['nade', 'he'], ['nade', 'he'], ['nade', 'he']], 0.4, 2.4);
  zmLoot({ x: -68, z: -52, y: 0 }, [['med'], ['med']], 0.4, 2); zmGroundItems({ x: -52.5, z: 10, y: 0 }, ['axe']);
  if (ZMC.arm) {                                                       // 拿過槍之後全滅:從軍械室重來
    ZM.stage = JY_ARM - 1; ZM.jy.seen = 2;
    sv.forEach((a, i) => { a.pos.set(-19 + (i % 2) * 2, 0.02, 7 + (i >> 1) * 1.6); a.yaw = -Math.PI / 2; a.model.position.copy(a.pos); });
  }
}
function jyHost() {
  const J = ZM.jy, t = game.time; if (!jyOn() || !J || game.state !== 'live') return;
  if (ZM.stage >= JY_ARM) ZMC.arm = 1;
  // 新的一區開了:放出那一區的感染者
  const open = zmZoneOpen();
  while (J.seen < Math.min(open, 2)) { J.seen++; for (const [x, z, zone, yaw, doze] of JY_IDLE) if (zone === J.seen) { const q = actors.find(a => a.zkind === 'common' && !a.alive && !a.zBornVar && !a.model.visible) || zmFreeCommon(); if (q && zmSpawnAt(q, { x, y: 0, z }, false)) { q.pos.set(x, 0.01, z); q.yaw = yaw; q.zDoze = doze; q.wanderA = null; } } }
  if (t < J.t) return; J.t = t + 0.5;
  for (const r of J.rack) if (!r.it || !items.includes(r.it)) { if (!r.t) r.t = t + 2.5; else if (t > r.t) { r.t = 0; r.it = jyRack(r.id, r.x, r.z); } }
  // 門開之後,電腦隊友自己走過去就會拿槍
  if (ZM.stage >= JY_ARM - 1) for (const a of zmSv()) if (a.isBot && a.alive && !a.downed && !jyArmed(a) && a.pos.x > -23.5) { const w = giveWeapon(a, pick(['m4a1', 'mp5', 'm3', 'ump45', 'ak47'])); w.res = (w.def.mag || 30) * 5; a.nades.he = 1; syncNades(a); switchSlot(a, 0, true); }
  if (ZM.stage >= JY_ARM - 1) for (const a of zmSv()) if (a.alive && !a.weapons[1] && jyArmed(a)) { const w = giveWeapon(a, 'usp'); w.res = 120; }
}
// 打盹的感染者:蹲著走、離遠一點就不會醒
function jyWakes(z, tg, d) {
  if (d < 1.7) return true;
  return zmSv().some(s => zmStanding(s) && !s.isBot && !s.crouch && Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) < (Math.hypot(s.vel.x, s.vel.z) > 3.4 ? 7.5 : 3.6) && zmSees(z, s));
}
