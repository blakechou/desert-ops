'use strict';
// ======================================================================
//  北岸碼頭 (屍潮求生第十四章專用,入夜後起霧的港,約 290 × 85 m)
//   電車終點 (起點) → 旅客大廳 → 冷凍魚市 → 貨櫃場 → 船塢 → 防波堤 → 燈塔 → 回到防波堤的泊位上船
//   南邊整排都是海;防波堤兩側都是海
//  機制 (海的歌聲、探照燈、燈塔引船、救援船) 在 siren.js
// ======================================================================
const BK_SEA = -2.6, BK_END = [96, 2], BK_LH = [138, 12];
const BK_HALL = [-90, -26, -64, -12], BK_PEN = [-90, -34, -64, -26], BK_FISH = [-54, -34, -26, -12];
const BK_WALK = [
  [-134, -14, -104, 12],   // 電車終點 (起點)
  [-104, -6, -98, 12],     // 碼頭閘口
  [-98, -8, 28, 12],       // 碼頭前沿
  BK_HALL, [-82, -12, -78, -8], [-72, -12, -68, -8],    // 旅客大廳
  [-62, -40, -56, -8],     // 大廳與魚市中間的巷子
  [-56, -40, -20, -36],    // 魚市後巷
  BK_FISH, [-44, -12, -38, -8], [-36, -36, -32, -34],   // 冷凍魚市
  [-20, -52, 20, -8],      // 貨櫃場
  [28, -8, 70, 12],        // 船塢前沿
  [30, -46, 66, -8],       // 船塢
  [70, -2, 122, 6],        // 防波堤
  [122, -2, 154, 26],      // 燈塔島
];
// 探照燈:站在旁邊按 E 點亮
const BK_LAMP = [[-112, 9.4], [-90, 9.4], [-62, 9.4], [-59, -31], [-37, 9.4], [-24.4, -38], [-13, 9.4], [-17.6, -11], [17.4, -28], [-4, -50], [13, 9.4], [40, 9.4], [32.4, -26], [63, 9.4], [57, -29], [78, 4.8], [90, 4.8], [104, 4.8], [117, 4.8], [126, 21], [131, -0.6], [150, 3]];
const bkIn = (r, x, z, p = 0) => x > r[0] - p && x < r[2] + p && z > r[1] - p && z < r[3] + p;

MAPDEFS.beian = {
  name: '北岸碼頭', sub: '北岸', zmOnly: true, navStep: 2, euro: true,
  walk: BK_WALK,
  layout: { x0: -140, z0: -60, w: 300, h: 92, sx: [-134, -104, -98, -90, -64, 66, 70, 122, 154], sz: [-34, -26, -2, 12] },
  bounds: { minX: -138, maxX: 158, minZ: -58, maxZ: 30 },
  blockH: (x1, z1, w, h, H0) => bkBlock(x1, z1, w, h, H0),
  sites: { A: { x1: -20, z1: -52, x2: 20, z2: -8, plant: [0, -28] }, B: { x1: 122, z1: -2, x2: 154, z2: 26, plant: [130, 6] } },
  spawn: { T: { x: -119, z: 1 }, CT: { x: 130, z: 6 } }, hostages: [], hostageRoom: [-119, 1], rescue: { x: 130, z: 6, r: 8 },
  pts: { tsp: [-119, 1], ctsp: [130, 6], A: [0, -28], B: [130, 6] },
  zmRoute: [[-119, 1], [-77, -19], [-41, -24], [1, -28], [47, -19], [51, -35], [129, 5], [130, 9], [129, 3]],
  zmTruck: { E: BK_END.slice() },
  zmSpot: { key: [-29.6, -30.4], switch: [62.8, -40], truck: [96, 4.9] },
  zmCoop: { duo: [[-17, -37], [17, -19]], relay: [[131, 13], [137, 3], [147, 13], [137, 21]], guide: [[125, 1], [131, 1.4]] },
  zmCoopTxt: {
    duo: { title: '起重機吊走貨櫃', hint: '起重機兩邊各有一座絞盤，要兩個人同時轉。各站一個人按 E，一起撐 8 秒。', tag: ['西側絞盤', '東側絞盤'], use: '轉動絞盤', need: 8 },
    relay: { title: '燈塔透鏡', hint: '一個人在西側讀《燈質表》，用打字 (Enter) 或語音告訴隊友；其他人轉三面稜鏡。到位後由讀表的人按 E 確認。', tag: ['燈質表', '紅稜鏡', '黃稜鏡', '藍稜鏡'], read: '讀燈質表', ok: '確認透鏡', bad: '透鏡沒有對準，光散掉了！再核對一次三面稜鏡。' },
  },
  zmGates: [{ r: [21, -8, 21.8, 12, 4.4], at: 3, box: 1 }, { r: [71, -2, 71.6, 6, 3.4], at: 5 }],
  zmSpawnBlock: n => bkSpawnBlock(n),
  zmLocked: x => ZM.stage >= 5 ? x < 72 : ZM.stage >= 3 ? x < 23 || x > 69 : x > 20,
  zmBarrels: [
    [-130, -10], [-106, 10], [-96, -6], [-86, 10], [-74, -6], [-52, -6], [-30, 10], [-60, -20], [-48, -38], [-22, -40], [-50, -32], [-28, -14], [-6, 10], [-18, -48], [18, -12], [18, -50], [-8, -20],
    [26, 10], [32, -10], [32, -44], [52, 10], [64, -10], [44, -44], [68, 10], [86, 0], [110, 4], [124, 24], [152, 24], [152, 0],
  ],
  zmLore: [
    { p: [-101, 2], r: 7, t: [['岑', '鐵門上掛著一條白布，寫著「亮燈再走」。跟靜城的守則，是同一個人的字。']] },
    { p: [-90, 3], r: 8, t: [['江予', '這種探照燈是手搖發電的，站到旁邊按一下就會亮。燈光不久，省著用。']] },
    { p: [-59, -24], r: 7, t: [['岑', '牆上全是耳塞的空盒子。最後一箱，是十天前到的。']] },
    { p: [-30, 3], r: 8, t: [['江予', '繫船柱旁邊有鞋子……排得很整齊。一雙、兩雙、三雙……全都朝著海。']] },
    { p: [40, 2], r: 8, t: [['岑', '船塢裡沒有一艘能開。他們把好的船都放走了，剩下的人說要等燈塔亮。']] },
    { p: [84, 2], r: 8, t: [['江予', '兩邊都是水。它一唱，就往燈下跑，不要在暗的地方停。']] },
    { p: [112, 2], r: 8, t: [['岑', '燈塔十九天沒有亮了。船看不到光，就不敢進港。']] },
  ],
  zmCinePan: [[-131, 7.4, 9], [-117, 3.0, 8.4], [-88, 2.0, 1], [-104, 1.6, 0]],
  noDecor: (x, z) => z > 11.4 || x > 65.4 || x < -103 || bkIn(BK_HALL, x, z, 0.6) || bkIn(BK_PEN, x, z, 0.6) || bkIn(BK_FISH, x, z, 0.6),
  noWallDecal: (x, z) => z > 11 || x > 65 || x < -133 || bkIn(BK_PEN, x, z, 0.6),   // 看不見的護欄:不貼血跡和封鎖線
  euSkip: (x, z) => z > 11.5 || x > 65.4 || x < -133.5 || bkIn(BK_HALL, x, z, 0.45) || bkIn(BK_PEN, x, z, 0.45) || bkIn(BK_FISH, x, z, 0.45),
  euHalls: K => bkFronts(K),
  noCity: true, noMount: true,
  theme: { tex: { wall: 'wall_plaster', wall2: 'wall_brick', ground: 'ground_cobble', concrete: 'concrete', crate: 'crate', container: 'container' },
    albedo: { wall: 0.44, wall2: 0.38, concrete: 0.4, ground: 0.34 }, sun: 0xa8bcdc, sunI: 0.7, hemi: [0x6f86a4, 0x3c4048, 0.6], fog: 0x1a242e, fogD: 0.0095, sunDir: [-0.4, 0.5, 0.55] },
  build: buildBeian,
};

// 第十四章:牠沒有嘴了,聲音沉到海裡。上一章要躲在暗處,這一章要站在光裡
const ZM_CHAPTER_14 = {
  map: 'beian', atmos: 'map', cineT: 'sea', near: true, gate: true, shock: true, hot: false, parked: true, bruteAt: 6, ease: 0.84, next: null, tbc: true,
  tag: '第十四章', name: '聽海', start: '北岸電車終點', end: ['truck', '海燕號'], win: '燈塔又亮了',
  route: [['cp', '旅客大廳'], ['key', '魚市管理室'], ['duo', '貨櫃場起重機'], ['cp', '船塢'], ['switch', '變電箱'], ['cp', '燈塔島'], ['relay', '燈塔透鏡'], ['guide', '引船入港']],
  open: [['江予', '他們看見我們了……可是沒有人揮手，也沒有人過來。'], ['岑', '他們不是在歡迎我們。他們在摀耳朵。'], ['江予', '快跟上，他們往大廳退了。']],
  story: [null,
    { goal: '沿著碼頭往東，跟著人群進旅客大廳', done: ['旅客大廳', '海唱歌的時候，待在有光的地方。暗處的人會自己走進海裡。', '#ffd9a0'],
      talk: [['老站長', '別出去！等它唱完……你們沒戴耳塞？'], ['老站長', '塔倒了以後，那個聲音就沉到海裡去了。它不說話了，它用唱的。'], ['老站長', '站在亮的地方，就聽不清楚。外面的探照燈還能用，按一下就會亮。'], ['岑', '所以在靜城要躲著牠們，在這裡……要讓自己被看見。']] },
    { goal: '到隔壁的冷凍魚市，從管理室拿燈塔鑰匙', act: '拿走燈塔鑰匙', done: ['燈塔鑰匙', '紙條：「燈塔的人聽了一整晚，早上就不在了。燈，是他自己關的。」', '#ffb06a'],
      talk: [['江予', '海燕號就停在外海，它一直在等燈塔。'], ['岑', '燈塔亮起來，船就能進港。這裡的人，就都能走。']] },
    { goal: '到貨櫃場，兩個人一起轉起重機的絞盤', done: ['路開了', '擋在碼頭中間的貨櫃被吊走了，可以往東走到船塢。', '#9fe86a'],
      talk: [['江予', '這些貨櫃是他們自己堆的。'], ['岑', '堆來擋住往海邊走的人。']] },
    { goal: '往東到船塢補給', done: ['船塢', '船架上的船都沒有引擎。牆上的粉筆字：「別聽第二遍」。'],
      talk: [['岑', '防波堤的閘門和燈塔，用的是同一條電。斷路器就在這附近。']] },
    { goal: '同時合上船塢的三個斷路器，送電到防波堤', done: ['防波堤通電了', '閘門升起來了。堤上兩側都是海，留意下一盞燈在哪裡。', '#a6d8ff'],
      talk: [['江予', '五十公尺，左右都是水。'], ['岑', '一盞燈、一盞燈地走。']] },
    { goal: '走過防波堤，到燈塔島', done: ['燈塔島', '塔門開著，桌上的茶已經乾了。燈還是好的，只是透鏡被人轉歪了。'],
      talk: [['岑', '他不是忘了開燈。他是不想讓任何船，靠近這個聲音。']] },
    { goal: '一起轉動燈塔的透鏡，讓燈重新亮起來', done: ['燈塔亮了', '光束會掃過整條防波堤。被照到的感染者會變慢、更怕痛。', '#ffe6a0'],
      talk: [['海燕號', '……看見了！我們看見燈了！霧太大，請把光留在我們船上，我們跟著光進港！'], ['江予', '控制台在燈塔北邊，兩個人一左一右。']] },
    { goal: '用燈塔的光照住海燕號，帶它進港', done: ['海燕號進港了', '它正沿著光駛向防波堤中間的泊位。回到堤上，放下跳板。', '#9fe86a'],
      talk: [['海燕號', '看到防波堤了。泊位在中間，麻煩你們放跳板。'], ['老站長', '大廳的人從岸邊坐接駁艇先上船了。就剩你們。']] },
    { goal: '回到防波堤中間的泊位，放下跳板，守到船靠岸', act: '放下跳板' },
  ],
  truckTxt: { name: '海燕號', on: ['跳板放下來了!', '海燕號 {s} 秒後靠岸 — 絞盤的聲音把整個港的感染者都引過來了!'], hold: '海燕號靠岸中 {s} 秒 — 守住泊位!',
    board: '海燕號靠岸了!所有活著的隊友快上船', ready: ['海燕號靠岸了!', '走到船邊碰到跳板就會上船，或按 E — 30 秒後就開船'], outro: '燈塔的光跟著船走了很遠。海又唱了一次，這一次，沒有人往回看。' },
  cine: ['19:40　北岸碼頭。車門打開，站台上滿滿都是人，沒有一個人出聲。', '「他們在怕什麼？」「……你聽。海的那邊。」'],
  intro: '海會唱歌，站在暗處的人會自己走進水裡。點亮探照燈、待在光裡作戰，把燈塔重新打開，帶救援船進港。',
};

// ---- 不能走的格子:房子;靠海那側只有看不見的護欄 ----
function bkBlock(x1, z1, w, h, H0) {
  BLOCK_Y = 0; const x2 = x1 + w, z2 = z1 + h, none = () => { BLOCK_Y = -60; return 0.05; };
  const guard = H => boxes.push({ min: { x: x1, y: -1, z: z1 }, max: { x: x2, y: H, z: z2 }, mat: 'concrete' });
  if (bkIn(BK_PEN, (x1 + x2) / 2, (z1 + z2) / 2)) { guard(4.6); return none(); }
  if (x2 <= -134 || z1 >= 12 || x1 >= 70 || (x1 >= 66 && z2 <= -2)) { guard(1.25); return none(); }
  return H0;
}

function buildBeian() {
  BLOCK_Y = 0; ylMats(); extraMats(); containerMats(); const cm = k => MATS[k] ? k : 'container';
  const M = (k, o) => MATS[k] || (MATS[k] = std(o));
  M('ylSteel', { color: 0x77827f, metalness: 0.6, roughness: 0.45 }); M('ylDark', { color: 0x23282a, metalness: 0.4, roughness: 0.7 }); M('ylWood', { color: 0x5b432e, roughness: 0.85 }); M('ylYel', { color: 0xd2a02c, roughness: 0.55, metalness: 0.2 });
  M('jcGreen', { color: 0x2c4438, roughness: 0.55, metalness: 0.35 }); M('jcCanvas', { color: 0xb8b09a, roughness: 1 }); M('bkWhite', { color: 0xc9ccc6, roughness: 0.75 }); M('bkRed', { color: 0x8e2a22, roughness: 0.7 }); M('bkTile', { color: 0x9fb0ae, roughness: 0.35, metalness: 0.05 }); M('bkIce', { color: 0xb8d0da, roughness: 0.25 }); M('bkRock', { color: 0x4a4c4a, roughness: 1 });
  const warm = MATS.ylWarm || (MATS.ylWarm = new THREE.MeshBasicMaterial({ color: 0xffdca8 })), cold = MATS.bkCold || (MATS.bkCold = new THREE.MeshBasicMaterial({ color: 0xdcefff }));
  const speck = (c, n, a, b) => { for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(srand() * 512, srand() * 512, 1 + srand() * 4, 1 + srand() * 3); } };
  // 濕的碼頭鋪面:大塊混凝土、鐵軌油漬、水窪
  const quay = rfPaint('bkQuay', 512, 512, c => {
    c.fillStyle = '#6c6e6a'; c.fillRect(0, 0, 512, 512); speck(c, 14000, '#8e908a48', '#33363548');
    for (let i = 0; i < 34; i++) { c.fillStyle = i % 3 ? '#23282a30' : '#8a8c8424'; c.beginPath(); c.ellipse(srand() * 512, srand() * 512, 14 + srand() * 60, 8 + srand() * 30, srand() * 3, 0, TAU); c.fill(); }
    c.fillStyle = '#34373690'; for (const q of [0, 256]) { c.fillRect(q, 0, 4, 512); c.fillRect(0, q, 512, 4); } c.fillStyle = '#a4a69e40'; for (const q of [4, 260]) { c.fillRect(q, 0, 2, 512); c.fillRect(0, q, 512, 2); }
  }, false, { roughness: 0.55, metalness: 0.08 });
  const wall = rfPaint('bkWall', 512, 256, c => {
    c.fillStyle = '#56585a'; c.fillRect(0, 0, 512, 256); speck(c, 6000, '#7c7e7a40', '#26282840'); for (let x = 0; x < 512; x += 128) { c.fillStyle = '#26282a90'; c.fillRect(x, 0, 3, 256); }
    const g = c.createLinearGradient(0, 90, 0, 256); g.addColorStop(0, '#2c3a2c00'); g.addColorStop(1, '#1e2c22e0'); c.fillStyle = g; c.fillRect(0, 90, 512, 166); for (let i = 0; i < 40; i++) { c.fillStyle = '#6a3c2430'; c.fillRect(srand() * 512, 0, 3 + srand() * 8, 60 + srand() * 140); }
  }, false, { roughness: 0.8 });
  const tileF = rfPaint('bkTileF', 512, 512, c => { c.fillStyle = '#8a9694'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { const v = 134 + ((i * 37 + j * 53) % 26); c.fillStyle = `rgb(${v - 8},${v + 4},${v})`; c.fillRect(i * 32 + 1, j * 32 + 1, 30, 30); } speck(c, 5000, '#ffffff14', '#1a20201c'); for (let i = 0; i < 12; i++) { c.fillStyle = '#4a282028'; c.beginPath(); c.ellipse(srand() * 512, srand() * 512, 12 + srand() * 40, 8 + srand() * 20, 0, 0, TAU); c.fill(); } }, false, { roughness: 0.3 });
  const terr = rfPaint('bkTerr', 512, 512, c => { c.fillStyle = '#7e7666'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 3000; i++) { c.fillStyle = ['#a89c84', '#5a5448', '#c2b89e', '#6e4a3a'][i & 3]; c.fillRect(srand() * 512, srand() * 512, 2 + srand() * 6, 2 + srand() * 5); } c.fillStyle = '#3a342a'; for (const q of [0, 256]) { c.fillRect(q, 0, 3, 512); c.fillRect(0, q, 512, 3); } }, false, { roughness: 0.45 });
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const box = (x, y, z, w, h, d, m) => { const o = new THREE.Mesh(unit, m); o.scale.set(w, h, d); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const cyl = (x, y, z, r0, r1, h, m, seg = 18) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const line = (a, b, r, m = MATS.ylDark) => rod(DECOR, new V3(...a), new V3(...b), r, m);
  const solid = (x1, z1, x2, z2, y, h, m = 'metal') => boxes.push({ min: { x: x1, y, z: z1 }, max: { x: x2, y: y + h, z: z2 }, mat: m });
  const flat = (x, z, w, d, m, y = 0.01, s = 4) => { const p = rfFace(DECOR, x, y, z, w, d, m, w / s, d / s); p.rotation.x = -Math.PI / 2; p.receiveShadow = true; return p; };
  const sign = (x, y, z, ry, title, en, w = 4, bg = '#16303c', bar = '#cfd8d4') => {
    const mat = rfPaint('bkSign' + title, 768, 180, c => { c.fillStyle = bg; c.fillRect(0, 0, 768, 180); c.strokeStyle = bar; c.lineWidth = 6; c.strokeRect(10, 10, 748, 160); c.fillStyle = '#f0f2ea'; c.font = 'bold 76px sans-serif'; c.fillText(title, 34, 98, 700); c.font = '34px sans-serif'; c.fillStyle = '#a8bcc0'; c.fillText(en, 36, 146, 700); }, true);
    const p = rfFace(DECOR, x, y, z, w, w * 180 / 768, mat); p.rotation.y = ry; return p;
  };
  const note = (key, x, y, z, ry, w, h, lines, bg = '#d8d2bc', fg = '#2a2018') => { const p = rfFace(DECOR, x, y, z, w, h, rfPaint('bkNote' + key, 512, Math.round(512 * h / w), c => { c.fillStyle = bg; c.fillRect(0, 0, 512, 900); c.fillStyle = fg; lines.forEach(([s, px, yy]) => { c.font = `bold ${px}px serif`; c.fillText(s, 34, yy, 450); }); }, true)); p.rotation.y = ry; return p; };
  const street = (x, z) => { cyl(x, 0, z, 0.13, 0.08, 4.4, MATS.jcGreen, 8); line([x, 4.3, z], [x, 4.5, z + 0.9], 0.03, MATS.jcGreen); cyl(x, 4.32, z + 0.9, 0.24, 0.1, 0.18, MATS.ylDark, 12); solid(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 0, 4.4); };   // 斷電的路燈
  const bench = (x, z, ry = 0) => { const a = ry ? 0.25 : 0.9, b = ry ? 0.9 : 0.25; box(x, 0.45, z, a * 2, 0.07, b * 2, MATS.ylWood); box(x + (ry ? 0.24 : 0), 0.75, z + (ry ? 0 : 0.24), ry ? 0.06 : 1.8, 0.4, ry ? 1.8 : 0.06, MATS.ylWood); for (const s of [-0.75, 0.75]) box(x + (ry ? 0 : s), 0.22, z + (ry ? s : 0), 0.08, 0.44, 0.08, MATS.ylDark); solid(x - a, z - b, x + a, z + b, 0, 0.5, 'crate'); };
  const fishBox = (x, z, n = 3) => { for (let i = 0; i < n; i++) { const q = box(x + (i % 2) * 0.05, 0.16 + i * 0.31, z, 0.8, 0.29, 0.52, i % 2 ? MATS.bkWhite : M('bkBlue', { color: 0x2f5f86, roughness: 0.6 })); q.rotation.y = (i % 3 - 1) * 0.08; } solid(x - 0.4, z - 0.28, x + 0.4, z + 0.28, 0, n * 0.31, 'crate'); };
  const net = (x, z, r = 1.1) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 8, 0, TAU, 0, Math.PI / 2), M('bkNet', { color: 0x2c4a3e, roughness: 1 })); m.position.set(x, 0, z); m.scale.y = 0.5; m.castShadow = true; DECOR.add(m); for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), i % 2 ? MATS.bkWhite : MATS.bkRed); b.position.set(x + Math.cos(i * 1.9) * r * 0.7, r * 0.34, z + Math.sin(i * 1.9) * r * 0.7); DECOR.add(b); } solid(x - r * 0.7, z - r * 0.7, x + r * 0.7, z + r * 0.7, 0, r * 0.45, 'crate'); };

  // ===== 海面、陸地、岸壁 =====
  { const s = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), LOOK.water(0x1d3640)); s.position.set(20, BK_SEA, 0); s.receiveShadow = true; scene.add(s); }
  flat(-67, -64, 266, 152, quay, 0.004, 8); flat(68, 2, 4, 20, quay, 0.004, 8); flat(96, 2, 52, 8, quay, 0.006, 8); flat(138, 12, 32, 28, quay, 0.006, 8);
  const edge = (x1, z1, x2, z2) => { const w = Math.max(0.7, x2 - x1), d = Math.max(0.7, z2 - z1), L = Math.max(w, d), al = w > d, p = box((x1 + x2) / 2, -3, (z1 + z2) / 2, w, 5.98, d, wall); p.geometry = unit.clone(); const U = p.geometry.attributes.uv; for (let i = 0; i < U.count; i++) U.setX(i, U.getX(i) * L / 9); box((x1 + x2) / 2, 0.1, (z1 + z2) / 2, w, 0.24, d, MATS.concrete);
    for (let q = 3; q < L - 1; q += 6.5) { const x = al ? x1 + q : (x1 + x2) / 2, z = al ? (z1 + z2) / 2 : z1 + q; cyl(x, 0.2, z, 0.17, 0.17, 0.36, XMATS.bollard, 12); cyl(x, 0.52, z, 0.26, 0.24, 0.12, XMATS.bollard, 12); }
    for (let q = 1; q < L; q += 3.25) { const x = al ? x1 + q : (x1 + x2) / 2, z = al ? (z1 + z2) / 2 : z1 + q; cyl(x, 0.2, z, 0.035, 0.035, 0.85, MATS.ylYel, 6); if (q + 3.25 < L) { const X = al ? x + 3.25 : x, Z = al ? z : z + 3.25; line([x, 0.98, z], [(x + X) / 2, 0.78, (z + Z) / 2], 0.014, MATS.ylSteel); line([(x + X) / 2, 0.78, (z + Z) / 2], [X, 0.98, Z], 0.014, MATS.ylSteel); } } };
  edge(-200, 12, 70, 12.7); edge(66, -58, 66.7, -8); edge(66.7, -8.7, 70, -8); edge(70, -8, 70.6, -2.6); edge(70, 6.6, 70.7, 12);
  edge(70, 6, 122, 6.7); edge(70, -2.7, 122, -2); edge(122, -2.7, 154, -2); edge(122, 26, 154, 26.7); edge(154, -2.7, 154.7, 26.7); edge(121.3, 6.7, 122, 26.7);
  // 消波塊
  { const T = [], tg = new THREE.CylinderGeometry(0.34, 0.5, 1.9, 8).translate(0, 0.8, 0), put = (x, y, z) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(srand() * 3, srand() * 6, srand() * 3)); for (const [a, b] of [[0, 0], [1.91, 0], [1.91, 2.09], [1.91, 4.19]]) T.push(new THREE.Matrix4().compose(new V3(x, y, z), q, new V3(1, 1, 1)).multiply(new THREE.Matrix4().makeRotationY(b)).multiply(new THREE.Matrix4().makeRotationX(a))); };
    for (let x = 74; x < 122; x += 2.3) put(x + srand(), BK_SEA + 0.1 + srand() * 0.9, 8.6 + srand() * 1.8); for (let x = 122; x < 156; x += 2.4) put(x, BK_SEA + 0.2 + srand() * 0.9, 28.6 + srand() * 1.8); for (let z = -3; z < 28; z += 2.4) put(156.6 + srand() * 1.8, BK_SEA + 0.2 + srand() * 0.9, z);
    const I = new THREE.InstancedMesh(tg, MATS.concrete, T.length); T.forEach((m, i) => I.setMatrixAt(i, m)); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; scene.add(I); }

  // ===== 電車終點 =====
  { const t = qtTram(); t.userData.L.parent.remove(t.userData.L); t.position.set(-121, 0.02, -9); DECOR.add(t); solid(-127.2, -10.3, -114.8, -7.7, 0, 3.2); for (const s of [-0.72, 0.72]) box(-134, 0.03, -9 + s, 62, 0.06, 0.08, MATS.ylSteel); box(-103.4, 0.55, -9, 0.4, 1.1, 2.6, MATS.bkRed); solid(-103.7, -10.4, -103.1, -7.6, 0, 1.2); }
  sign(-104.1, 4.4, -9.6, -Math.PI / 2, '北岸碼頭', 'NORDHAFEN · 電車終點', 5.4); for (const x of [-128, -108]) street(x, -5); bench(-131, 5, 1); bench(-124, 7.6); addSandbags(-112, -4.6, -108, -3.7); cratesAt([[-106, -12, 1.2], [-107.3, -12, 1.1], [-132, -12.4, 1.2]]);
  box(-101, 4.7, 3, 0.5, 0.6, 18.4, MATS.jcGreen); for (const z of [-5.6, 11.4]) { cyl(-101, 0, z, 0.3, 0.26, 4.7, MATS.jcGreen, 12); solid(-101.3, z - 0.3, -100.7, z + 0.3, 0, 4.7); } sign(-101.28, 4.7, 3, -Math.PI / 2, '旅客碼頭　閘口', 'PASSAGIERKAI', 5.2);
  note('lamp', -101.3, 3.5, 3, -Math.PI / 2, 3.0, 0.9, [['亮 燈 再 走', 92, 104]], '#d6d4ca', '#6a1a16');
  addSandbags(-103, 7.8, -99.6, 8.7);

  // ===== 碼頭前沿 =====
  for (const s of [5.2, 6.6]) box(-38, 0.02, s, 132, 0.045, 0.08, MATS.ylSteel);                     // 起重機軌道
  for (const x of [-94, -76, -48, -28, -2, 34, 54]) street(x, -7.2);
  addCar(-86, 1.4, Math.PI / 2 + 0.06); addCar(-54, 0.4, Math.PI / 2 - 0.1); addCar(-22, 2.2, -Math.PI / 2); addCar(38, 3, Math.PI / 2 + 0.2); addCar(60, -4, -Math.PI / 2 + 0.1);
  for (const [x, z] of [[-97, 11], [-79, 11.2], [-47, 11.1], [-26, 11.1], [4, 11.2], [32, 11.1], [50, 11.2]]) fishBox(x, z, 2 + (Math.abs(x) % 3)); for (const [x, z, r] of [[-70, 8.4, 1.3], [-30.5, -5.6, 1.1], [-44, 8.8, 1.2], [24.6, 8.6, 1.2], [46, 8.2, 1.3], [66, 4, 1.0]]) net(x, z, r);
  addSandbags(-68, 1.6, -64, 2.5); addSandbags(-40, -2.4, -36, -1.5); addSandbags(2, 0.4, 6, 1.3); addSandbags(28, -2.8, 32, -1.9); addSandbags(50, 1.4, 54, 2.3); addSandbags(64, -4.6, 64.9, -1);
  container(-9.5, 3.6, true, 0, cm('containerB')); container(10, -3.4, true, 0, 'container'); cratesAt([[-74, 4.4, 1.2], [-72.7, 4.4, 1.1], [-33, 4.4, 1.2], [16.6, 4.8, 1.2], [26, -6.6, 1.2], [44, -6.6, 1.1], [45.2, -6.6, 1.2]]); addPallet(-56, 6.6); addPallet(42, -2);
  // 繫船柱旁排得整整齊齊的鞋子
  { const sh = M('bkShoe', { color: 0x2a221c, roughness: 0.8 }), sh2 = M('bkShoe2', { color: 0x6a5a48, roughness: 0.9 }); for (let i = 0; i < 17; i++) for (const s of [-0.09, 0.09]) { const x = -36 + i * 0.62, m = i % 3 ? sh : sh2; box(x + s, 0.06, 11.4, 0.09, 0.09, 0.27, m); box(x + s, 0.12, 11.3, 0.085, 0.09, 0.11, m); } }

  // ===== 旅客大廳 (室內):候船椅、售票口後面是避難的人 =====
  {
    const [x1, z1, x2, z2] = BK_HALL; slab(x1, -34.4, x2 + 0.4, z2 + 0.4, 7.2, 0.4); flat(-77, -23, 26, 22.4, terr, 0.02, 3);
    for (const [a, b] of [[x1, -82], [-78, -72], [-68, x2]]) addBlock(a, z2 - 0.5, b, z2, 7, 'wall'); for (const [a, b] of [[-82, -78], [-72, -68]]) addBlock(a, z2 - 0.5, b, z2, 4, 'wall', 3.2);
    // 售票隔間:矮牆、鐵柵、檯燈
    addBlock(x1, -26.3, x2, -26, 1.1, 'wall2'); box(-77, 1.14, -26.1, 26, 0.08, 0.7, MATS.ylWood); for (let x = x1 + 0.2; x < x2; x += 0.26) box(x, 2.2, -26.15, 0.025, 2.1, 0.025, MATS.ylDark); for (const y of [1.9, 3.25]) box(-77, y, -26.15, 26, 0.06, 0.05, MATS.ylDark); box(-77, 5.2, -26.15, 26, 3.8, 0.12, MATS.bkWhite); for (const x of [-84, -77, -70]) { cyl(x, 0, -26.1, 0.2, 0.17, 7, MATS.jcGreen, 12); }
    sign(-77, 4.3, -26.07, 0, '售票・候船', 'FAHRKARTEN', 5.4); note('rule', -87.4, 2.4, -25.96, 0, 1.9, 1.3, [['海唱歌的時候', 58, 92], ['一、站到燈下。', 46, 176], ['二、摀住耳朵。', 46, 240], ['三、不要跟著哼。', 46, 304]]);
    for (const z of [-16.4, -22]) for (const x of [-86, -74.6, -67.4]) bench(x, z); for (const [x, z] of [[-84, -19.2], [-71, -19.2]]) { cyl(x, 0, z, 0.24, 0.2, 7, MATS.jcGreen, 14); solid(x - 0.24, z - 0.24, x + 0.24, z + 0.24, 0, 7); }
    for (const x of [-84, -77, -70]) for (const z of [-15.6, -22.6]) { line([x, 7, z], [x, 5.1, z], 0.015); cyl(x, 4.9, z, 0.42, 0.12, 0.24, MATS.jcGreen, 16); cyl(x, 4.86, z, 0.12, 0.12, 0.06, warm, 12); }
    pointLights([[-77, 4.6, -19]], 0xffd49a, 1.7, 24); pointLights([[-77, 3.6, -30]], 0xffc488, 1.5, 15);
    for (const x of [-88, -66]) { box(x, 0.35, -32.4, 1.8, 0.24, 0.9, MATS.jcCanvas); box(x, 0.14, -32.4, 1.7, 0.2, 0.8, MATS.ylDark); } for (const q of [box(-77, 3.5, -34.1, 26, 7, 0.2, MATS.bkWhite), box(-90, 3.5, -30, 0.2, 7, 8, MATS.bkWhite), box(-64, 3.5, -30, 0.2, 7, 8, MATS.bkWhite)]) q.receiveShadow = false;
    { const p = rfFace(DECOR, -77, 2.6, -33.96, 8.4, 3.2, rfPaint('bkSea', 512, 196, c => { const g = c.createLinearGradient(0, 0, 0, 196); g.addColorStop(0, '#7a8a8a'); g.addColorStop(0.5, '#b8a884'); g.addColorStop(0.52, '#2c5560'); g.addColorStop(1, '#16323c'); c.fillStyle = g; c.fillRect(0, 0, 512, 196); c.fillStyle = '#e8e2d0'; c.fillRect(380, 40, 14, 66); c.fillStyle = '#2a2420'; c.beginPath(); c.moveTo(120, 104); c.lineTo(230, 104); c.lineTo(214, 122); c.lineTo(136, 122); c.fill(); c.fillRect(160, 84, 34, 20); }, true)); void p; }
    cratesAt([[-65, -13.6, 1.1], [-88.8, -13.7, 1.2]]);
  }

  // ===== 冷凍魚市 (室內):魚檯、冰、鉤架、管理室 =====
  {
    const [x1, z1, x2, z2] = BK_FISH; slab(x1, z1 - 0.4, x2 + 0.4, z2 + 0.4, 6.4, 0.4); flat(-40, -23, 28, 22, tileF, 0.02, 4); flat(-41, -10, 6, 4, tileF, 0.018, 4);
    for (const [a, b] of [[x1, -44], [-38, x2]]) addBlock(a, z2 - 0.5, b, z2, 6, 'wall2'); addBlock(-44, z2 - 0.5, -38, z2, 2.6, 'wall2', 3.6); for (const [a, b] of [[x1, -36], [-32, x2]]) addBlock(a, z1, b, z1 + 0.5, 6, 'wall2'); addBlock(-36, z1, -32, z1 + 0.5, 3, 'wall2', 3.2);
    for (const [x, z] of [[-50, -17], [-50, -22.6], [-43, -17], [-43, -22.6], [-43, -28.4], [-35.6, -17], [-35.6, -22.6]]) {
      addBlock(x - 1.9, z - 0.75, x + 1.9, z + 0.75, 0.84, 'concrete'); box(x, 0.9, z, 3.9, 0.12, 1.6, MATS.bkTile); box(x, 0.99, z, 3.6, 0.1, 1.3, MATS.bkIce);
      const fm = M('bkFish', { color: 0x7f9298, metalness: 0.55, roughness: 0.3 }), fg = MATS._bkF || (MATS._bkF = new THREE.LatheGeometry([[0.001, -0.3], [0.05, -0.24], [0.085, -0.08], [0.075, 0.06], [0.03, 0.2], [0.012, 0.24], [0.06, 0.33], [0.002, 0.31]].map(p => new THREE.Vector2(...p)), 9)); for (let i = 0; i < 9; i++) { const f = new THREE.Mesh(fg, fm); f.position.set(x - 1.5 + i * 0.38, 1.07, z + (i % 2 - 0.5) * 0.4); f.rotation.set(Math.PI / 2, 0, (i * 1.7) % 0.6 - 0.3); f.scale.set(1, 1, 0.6); DECOR.add(f); }
    }
    for (const z of [-19.8, -25.4]) { box(-42, 3.3, z, 20, 0.08, 0.08, MATS.ylSteel); for (let x = -51; x < -32; x += 1.3) { line([x, 3.3, z], [x, 2.9, z], 0.012, MATS.ylSteel); } for (const x of [-51.6, -32.4]) { cyl(x, 0, z, 0.07, 0.07, 6, MATS.ylSteel, 8); solid(x - 0.08, z - 0.08, x + 0.08, z + 0.08, 0, 6); } }
    addBlock(-31.4, -28.2, x2, -27.9, 1.1, 'wall'); box(-28.7, 2.0, -28.05, 5.4, 1.7, 0.05, MATS.glass || cold); addBlock(-31.4, -28.2, x2, -27.9, 0.3, 'wall', 2.9); sign(-28.7, 3.4, -27.86, 0, '魚市管理室', 'MARKTLEITUNG', 2.8);
    box(-27, 1.2, -33.2, 1.4, 2.4, 0.5, MATS.jcGreen); solid(-27.7, -33.5, -26.3, -32.9, 0, 2.4);
    for (const [x, z] of [[-47, -20], [-37, -20], [-44, -30]]) { box(x, 5.4, z, 2.6, 0.08, 0.2, cold); box(x, 5.5, z, 2.7, 0.1, 0.34, MATS.bkWhite); } pointLights([[-46, 4.6, -21], [-34, 4.6, -26]], 0xcfe6ff, 1.4, 17);
    for (const [x, z] of [[-52.8, -26], [-52.8, -27], [-52.8, -31], [-27.4, -20], [-27.4, -24], [-38, -32.6]]) fishBox(x, z, 4); cratesAt([[-48, -32.6, 1.2]]); sign(-41, 4.9, -12.6, Math.PI, '往碼頭', 'KAI', 2);
  }
  // 巷子、後巷
  cratesAt([[-57, -13, 1.1], [-61.2, -36, 1.2], [-46, -39.3, 1.1], [-28, -36.8, 1.2]]); fishBox(-61.4, -14, 3); fishBox(-40, -36.6, 3); net(-52, -38, 1); { const cz = M('bkCarton', { color: 0x8a7048, roughness: 1 }); for (let i = 0; i < 22; i++) { const q = box(-61.5 + (i % 5) * 0.34, 0.1 + ((i / 5) | 0) * 0.2, -25 + (i % 3) * 0.3, 0.32, 0.18, 0.26, cz); q.rotation.y = i; } }

  // ===== 貨櫃場 =====
  {
    const C = ['container', 'containerB', 'containerG', 'containerY', 'containerW'];
    const rows = [[-15, [1, 0, 2, 1, 2]], [-24, [2, 1, 0, 3, 1]], [-33, [1, 3, 0, 0, 2]], [-42, [2, 0, 3, 2, 1]], [-49, [0, 2, 0, 0, 2]]];
    rows.forEach(([z, L], r) => L.forEach((n, i) => { for (let k = 0; k < n; k++) container(-14 + i * 7, z + (k ? 0.12 * (i % 2 ? 1 : -1) : 0), true, k, cm(C[(r * 2 + i * 3 + k * 4) % 5])); }));
    for (const [x, z] of [[-6, -23.6], [6, -23.6], [-6, -33.6], [6, -33.6]]) solid(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 0, 8); gantryCrane(0, -28.6, 0); addSandbags(-19, -20.4, -16, -19.5); addSandbags(10, -37.6, 13, -36.7); fishBox(-19, -44, 3); addPallet(-18, -29); addPallet(10, -19.6); cratesAt([[19, -40, 1.2], [18.9, -41.3, 1.1], [-19, -26, 1.2]]);
    sign(0, 3.6, -52.0, 0, '貨櫃場　北二區', 'CONTAINERLAGER', 6);
    pointLights([[0, 7, -28.6]], 0xbcd4f0, 0.9, 26);
  }

  // ===== 船塢 =====
  {
    ckFishing(40, 1.7, -36.5, 0.04, 13, 2, { cradle: 1 }); solid(33.4, -38.6, 46.6, -34.4, 0, 4, 'crate'); ckFishing(57.6, 1.5, -17, Math.PI / 2 + 0.05, 11, 1, { cradle: 1 }); solid(55.6, -22.6, 59.6, -11.4, 0, 4, 'crate'); ckFishing(37.4, 1.4, -15.4, Math.PI + 0.1, 9.5, 3, { cradle: 1 }); solid(32.6, -17, 42.2, -13.8, 0, 3.6, 'crate');
    flat(48, -27, 36, 38, rfPaint('bkDock', 512, 512, c => { c.fillStyle = '#5a564c'; c.fillRect(0, 0, 512, 512); speck(c, 15000, '#7a746448', '#2a282248'); for (let i = 0; i < 14; i++) { c.fillStyle = ['#7a2a2230', '#2a4a6430', '#1c1a1838'][i % 3]; c.beginPath(); c.ellipse(srand() * 512, srand() * 512, 12 + srand() * 40, 10 + srand() * 26, 0, 0, TAU); c.fill(); } }, false, { roughness: 0.92 }), 0.014, 9);
    for (const s of [-0.7, 0.7]) box(50, 0.03, -27 + s, 32, 0.06, 0.09, MATS.ylSteel); sign(48, 4.2, -46.0, 0, '北岸船塢', 'WERFT', 5.4, '#4a2a18'); note('twice', 38, 2.0, -45.94, 0, 3.4, 1.0, [['別 聽 第 二 遍', 82, 98]], '#4a4a46', '#dcd8cc');
    addSandbags(44, -27.6, 48, -26.7); addSandbags(52, -30.2, 55, -29.3); cratesAt([[31, -22, 1.2], [31, -23.3, 1.2], [64.8, -30, 1.2], [50, -45, 1.2], [51.3, -45, 1.1]]); for (const [x, z] of [[34, -31], [64.6, -24]]) { cyl(x, 0, z, 0.5, 0.5, 0.9, MATS.ylWood, 14); cyl(x, 0.9, z, 0.5, 0.5, 0.05, MATS.ylDark, 14); solid(x - 0.45, z - 0.45, x + 0.45, z + 0.45, 0, 0.95, 'crate'); }
    pointLights([[48, 6.5, -24]], 0xffd6a0, 1.3, 24); line([44, 7, -46], [44, 7, -24], 0.02); cyl(44, 6.6, -24, 0.4, 0.12, 0.3, MATS.jcGreen, 14); cyl(44, 6.56, -24, 0.12, 0.12, 0.05, warm, 10);
  }

  // ===== 防波堤 =====
  {
    const shed = (x, z, w, d, c) => { addBlock(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 2.7, 'concrete'); box(x, 2.8, z, w + 0.3, 0.14, d + 0.3, MATS[c]); box(x - w / 2 - 0.02, 1.1, z, 0.06, 2.0, 0.9, MATS[c]); };
    shed(82, -0.8, 3, 2.4, 'bkRed'); shed(110, 4.8, 3.2, 2.4, 'jcGreen'); addSandbags(76, 1.6, 76.9, 4.2); addSandbags(87.4, 1.4, 88.3, 4); addSandbags(103, -1.6, 103.9, 1.4); addSandbags(114, -1.6, 114.9, 1); cratesAt([[90.6, -1.2, 1.2], [100.8, 5.2, 1.1], [119.6, -1.2, 1.2], [118.3, -1.2, 1.1], [73.6, 5.2, 1.1]]); net(106.5, -0.8, 0.9); fishBox(94, 5.4, 2); fishBox(86, 5.4, 3);
    for (let x = 74; x < 121; x += 2.6) box(x, 0.012, 5.4, 1.4, 0.02, 0.16, MATS.ylYel); for (let x = 90.5; x < 102; x += 1.9) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.16, 8, 18), XMATS.bollard); t.position.set(x, -0.7, -2.85); DECOR.add(t); }
    sign(96, 3.2, 6.1, Math.PI, '第三泊位', 'LIEGEPLATZ 3', 3.4); for (const x of [94.6, 97.4]) { cyl(x, 0, 6.2, 0.05, 0.05, 3.6, MATS.ylDark, 8); }
  }

  // ===== 燈塔 =====
  {
    const [x, z] = BK_LH; cyl(x, 0, z, 4.6, 4.6, 0.7, MATS.concrete, 32); for (let i = 0; i < 6; i++) { const r = k => 3.5 - k * 0.24; cyl(x, 0.7 + i * 3.4, z, r(i), r(i + 1), 3.4, i % 2 ? MATS.bkRed : MATS.bkWhite, 32); }
    solid(x - 3.5, z - 3.5, x + 3.5, z + 3.5, 0, 24, 'concrete'); solid(x - 4.4, z - 2, x + 4.4, z + 2, 0, 0.7, 'concrete'); solid(x - 2, z - 4.4, x + 2, z + 4.4, 0, 0.7, 'concrete');
    cyl(x, 21.1, z, 3.0, 3.0, 0.35, MATS.ylDark, 32); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; cyl(x + Math.cos(a) * 2.8, 21.4, z + Math.sin(a) * 2.8, 0.03, 0.03, 1.1, MATS.ylDark, 6); } { const r = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.04, 6, 40), MATS.ylDark); r.rotation.x = Math.PI / 2; r.position.set(x, 22.5, z); DECOR.add(r); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; cyl(x + Math.cos(a) * 1.7, 21.4, z + Math.sin(a) * 1.7, 0.05, 0.05, 3, MATS.ylDark, 6); } cyl(x, 24.4, z, 2.1, 0.2, 1.7, MATS.bkRed, 24); cyl(x, 26, z, 0.06, 0.03, 1.6, MATS.ylDark, 6);
    box(x - 3.42, 1.8, z, 0.3, 2.3, 1.3, MATS.ylWood); for (const y of [6, 11, 16]) box(x - 3.2 + y * 0.07, y, z, 0.3, 1.1, 0.6, MATS.ylDark); sign(x - 3.62, 3.6, z, -Math.PI / 2, '北岸燈塔', 'LEUCHTTURM', 2.6);
    addBlock(140, 20.6, 148, 24.6, 3, 'wall'); box(144, 3.2, 22.6, 8.8, 0.3, 4.8, MATS.bkRed); sign(144, 2.4, 20.54, Math.PI, '守塔人宿舍', 'WÄRTERHAUS', 2.6); for (const q of [141.6, 146.4]) box(q, 1.5, 20.56, 1, 1.1, 0.06, warm); addSandbags(125, 9, 128, 9.9); addSandbags(133, -0.4, 136, 0.5); addSandbags(145, 5.6, 149, 6.5); cratesAt([[123.4, 13, 1.2], [152.6, 10, 1.2], [152.6, 11.3, 1.1], [133, 24.6, 1.2]]); fishBox(124, 17, 3); net(151, 18, 1.1); bench(131, 24);
    pointLights([[132, 4, 8]], 0xffe2b0, 1.2, 20);
  }

  // ===== 停在岸邊的船、遠處的城 =====
  ckFishing(-84, BK_SEA, 16.4, Math.PI + 0.05, 12, 0); ckFishing(-52, BK_SEA, 16, 0.06, 11, 3); ckFishing(8, BK_SEA, 16.6, Math.PI, 13, 1, { roll: 0.16 }); ckFishing(48, BK_SEA, 16, 0, 11, 2); ckFishing(73.6, BK_SEA, -30, Math.PI / 2, 12, 0, { roll: -0.1 });
  ckCargo(10, BK_SEA - 1.4, 78, 0.12, 96, 1); ckCargo(-110, BK_SEA, 120, -0.3, 80, 0);
  for (let i = 0; i < 22; i++) euFar(-134 + i * 9.4, -74 - srand() * 8, srange(8, 12), srange(8, 11), srange(8, 14), srand() < 0.4); for (let i = 0; i < 9; i++) euFar(-152 - srand() * 6, -50 + i * 8, 10, 9, srange(8, 12), i % 2); euFarSpire(-70, -92); euFarSpire(26, -96);
}

// 歐式立面:旅客大廳與魚市的門面
function bkFronts(K) {
  const { hall, label } = K;
  { const F = hall('+z', -8, -90, -64, 7, [[-82, -78, 0, 3.2], [-72, -68, 0, 3.2]], { kind: 'stone', wall: 0xd8d2c0, trim: 0xf0ece0 }), L = F.L;
    F.bm(L(-77), 5.1, 0.2, 12, 1.0, 0.2, 0x16303c); F.put(label('bkhall', 'SEEBAHNHOF', '#16303c', '#f0e6c8'), L(-77), 5.1, 0.32, 11.6, 0.88, 1, 1); for (const p of [-87.4, -84.2, -75, -65.8]) F.window('arch', L(p), 2.4, 1.2, 2.6, { trim: 0xf0ece0 }); }
  { const F = hall('+z', -8, -54, -26, 6, [[-44, -38, 0, 3.6]], { kind: 'brick', wall: 0xc89a84, trim: 0xe6dcc8 }), L = F.L;
    F.bm(L(-41), 4.6, 0.2, 9, 0.9, 0.2, 0x1c4450); F.put(label('bkfish', 'FISCHHALLE', '#1c4450', '#e6d8a8'), L(-41), 4.6, 0.32, 8.7, 0.78, 1, 1); for (const p of [-51.6, -47.6, -34.4, -30]) F.window('arch', L(p), 2.4, 1.3, 2.6, { trim: 0xe6dcc8 }); }
}
