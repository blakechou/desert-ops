'use strict';
// ======================================================================
//  雲頂 (屍潮求生第十二章專用,雪夜的山頂稜線,兩層)
//   下層 (0 m):雲頂纜車站 → 氣象站、宿舍 → 觀測坪 → 發電機房 → 稜線步道 → 避難小屋
//   上層 (8 m):雷達平台 (發射室、雷達球、發射塔、四座避雷塔) → 履帶車庫
//  稜線兩側是雲海;步道分南北兩條,都接到上雷達平台的石階
//  機制 (失溫、暴風雪、引雷) 在 blizzard.js
// ======================================================================
const YD_UP = 8, YD_END = [156, -2], YD_TRUCK_Z = 4.6;
const YD_WALK = [
  [-142, -14, -112, 16],   // 纜車站 (起點)
  [-112, -5, -84, 7],      // 往氣象站的路
  [-84, -26, -36, 30],     // 氣象站院子
  [-84, 30, -52, 60],      // 觀測坪
  [-36, -42, -12, -18],    // 發電機房
  [-36, -5, -12, 7],       // 稜線步道 (北線)
  [-12, -5, -2, 36],
  [-2, 26, 34, 36],
  [34, 18, 60, 46],        // 避難小屋
  [26, -6, 34, 26],
  [-12, -42, 24, -32],     // 南線 (儲水溝)
  [16, -32, 26, 6],
  [34, -6, 56, 6],
  [56, -6, 76, 6],         // 石階
  [76, -36, 142, 36],      // 雷達平台
  [142, -7, 170, 9],       // 履帶車庫
];
const YD_INDOOR = [[-76, -24, -50, -8], [42, 26, 54, 38], [82, -32, 98, -20], [-34, -41, -22, -31]];
const YD_MASTS = [[88, 25], [133, 27], [133, -27], [93, 1]];          // 四座避雷塔
const YD_ANT = [121, -8];                                             // 發射塔
// 火盆:[x, z, 一開始就點著]
const YD_FIRES = [[-119, 8, 1], [-80, 12, 1], [-60, 40, 0], [-31, -23, 0], [-7, 14, 0], [18, 31, 0], [20, -20, 0], [38, 22, 1], [45, -3.5, 0], [80, 8, 0], [104, 24, 0], [108, -20, 0], [138, 2, 0], [150, 6, 0]];

MAPDEFS.yunding = {
  name: '雪線以上', sub: '雲頂氣象站', zmOnly: true, navStep: 2,
  walk: YD_WALK,
  layout: { x0: -152, z0: -52, w: 332, h: 122, sx: [-112, -84, -36, -12, 26, 34, 56, 76, 142, 170], sz: [-42, -36, -7, 9, 36, 46] },
  bounds: { minX: -150, maxX: 178, minZ: -50, maxZ: 68 },
  navBase: x => x >= 76 ? YD_UP : x > 56 ? (x - 56) / 20 * YD_UP : 0,
  blockH: (x1, z1, w, h) => ydBlock(x1, z1, w, h),
  sites: { A: { x1: -84, z1: -26, x2: -36, z2: 30, plant: [-60, 4] }, B: { x1: 76, z1: -36, x2: 142, z2: 36, plant: [110, 16] } },
  spawn: { T: { x: -122, z: 0 }, CT: { x: 110, z: 20 } }, hostages: [], hostageRoom: [-122, 0], rescue: { x: 110, z: 20, r: 8 },
  pts: { tsp: [-122, 0], ctsp: [110, 20], A: [-60, 4], B: [110, 20] },
  zmRoute: [[-122, 0], [-63, -13], [-68, 45], [-20, -26], [48, 32], [88.6, -16], [90, -26], [110, 18], [112, -13]],
  zmTruck: { E: YD_END.slice() },
  zmSpot: { key: [-68, 48.4], fuel: [-17, -29], code: [92.6, -19.2], radio: [90, -30.6], storm: [115.6, -13] },
  zmCoop: { sync: [[86, 22], [130.6, 24.6], [130.6, -24.4]] },
  zmCoopTxt: { sync: { title: '切斷接地', hint: '三座避雷塔的接地線要同時鬆開，雷才不會跑掉。每個接線箱都要有人按 E 顧著，累積 24 秒。', tag: ['西塔接線箱', '北塔接線箱', '南塔接線箱'], use: '鬆開接地線並顧著', need: 24 } },
  zmGates: [
    { r: [56, -6, 56.7, 6, 3.4], at: 4 },
    { r: [86, -20.3, 91, -20, 2.8], y: YD_UP, at: 5 },
    { r: [142, -7, 142.7, 9, 4.2], y: YD_UP, at: 8 },
  ],
  zmSpawnBlock: n => (n.x > 54 && ZM.stage < 4) || (n.x > 139 && (ZM.stage < 8 || (ZM.stage === 8 && !!ZM.finEnd))) || (ZM.stage >= 4 && n.x < 8) || (ZM.stage >= 5 && n.x < 62) || YD_INDOOR.some(r => n.x > r[0] && n.x < r[2] && n.z > r[1] && n.z < r[3]),
  zmLocked: x => ZM.stage < 4 ? x > -3 : x < 78 || x > 140,
  zmBarrels: [
    [-138, 12], [-115, -11], [-98, 5], [-82, -22], [-40, 26], [-46, -20], [-56, 28], [-81, 57], [-55, 56], [-14, -39], [-34, -20], [-16, 5.4], [-4, 20], [10, 34.6], [32, 28], [57, 21], [36, 43],
    [4, -40.4], [22, -30], [28, 10], [52, 4], [79, -33], [79, 33], [102, 32], [118, 6], [139, 33], [139, -33], [106, -33], [126, 14], [100, -8], [139, -10],
  ].map(([x, z]) => [Math.round(x / 2) * 2, Math.round(z / 2) * 2]),   // 尋路點都在奇數座標:油桶放在兩點之間
  zmLore: [
    { p: [-98, 1], r: 7, t: [['江予', '越往上越冷。別在外面待太久，看到火盆就點起來，靠過去暖一下。']] },
    { p: [-63, -16], r: 6, t: [['觀測員', '（桌上的筆記）「模仿的東西只會閃兩下。活人閃三下。記住了。」']] },
    { p: [-40, 18], r: 8, t: [['江予', '宿舍的門從外面釘死了。裡面有人在敲……敲兩下，停，敲兩下。別開。']] },
    { p: [-7, 10], r: 6, t: [['江予', '你們往下看。那些燈不是在湖底，它們已經走到半山腰了。']] },
    { p: [20, -20], r: 7, t: [['江予', '南邊這條水溝背風，比較不冷。可是看不到前面有什麼。']] },
    { p: [66, 0], r: 7, t: [['江予', '上面就是雷達平台。整座島的廣播，都是從那根塔發出去的。']] },
    { p: [150, 1], r: 8, t: [['江予', '履帶車！油表還有一半。']] },
  ],
  zmCinePan: [[-137, 9.5, 20], [-112, 4.6, 13], [-66, 3, -4], [-134, 1, 2]],
  noDecor: () => true, noCity: true, noMount: true,
  theme: { tex: { wall: 'wall_block', wall2: 'wall_town', ground: 'ground_asphalt', concrete: 'concrete', crate: 'crate', container: 'container' },
    albedo: { wall: 0.42, wall2: 0.42, concrete: 0.42 }, sun: 0xaec4ea, sunI: 1.0, hemi: [0x8ea8cc, 0x59667a, 0.7], fog: 0x2b3646, fogD: 0.0075, sunDir: [-0.45, 0.5, 0.42] },
  build: buildYunding,
};

// 第十二章:山頂的發射塔就是「牠」的嘴。把避雷塔的接地切斷,讓下一道雷打進去
const ZM_CHAPTER_12 = {
  map: 'yunding', atmos: 'map', cineT: 'sea', near: true, gate: true, shock: true, hot: true, parked: true, bruteAt: 5, ease: 0.8, next: null, tbc: true,
  tag: '第十二章', name: '雪線以上', start: '雲頂纜車站', end: ['truck', '履帶車庫'], win: '整座島都安靜了',
  route: [['cp', '雲頂氣象站'], ['key', '觀測坪百葉箱'], ['fuel', '發電機房'], ['cp', '稜線避難小屋'], ['code', '發射室門禁'], ['radio', '有線電話'], ['sync', '避雷塔接地'], ['storm', '發射塔']],
  open: [['江予', '燈還是熱的。剛剛有人在這裡，看到我們才走的。'], ['江予', '山谷那邊的燈在動……它們在往上爬。先進氣象站，把門關好。']],
  story: [null,
    { goal: '沿雪徑到雲頂氣象站取暖、補給', done: ['雲頂氣象站　17:58', '外面零下九度。在外面會慢慢失溫，靠近火盆或進到屋裡才會回暖。', '#ffd9a0'],
      talk: [['江予', '值班表最後一格，簽的是「觀測員　岑」。日期是今天。'], ['江予', '他說發電機房上鎖了，鑰匙在觀測坪的百葉箱裡。']] },
    { goal: '到觀測坪，從百葉箱拿發電機房鑰匙', act: '拿走發電機房鑰匙', done: ['發電機房鑰匙', '百葉箱裡夾著一張紙條：「電來了，電話就會響。只能用有線的，牠學不到。」'],
      talk: [['江予', '有線電話……對，牠只聽得到無線電。'], ['江予', '你們看雲。暴風雪要過來了，先想好下一個火盆在哪裡。']] },
    { goal: '到院子東南邊的發電機房，找四桶油發動發電機', done: ['山頂有電了', '稜線上的燈一盞一盞亮起來。避難小屋的窗戶裡，有人閃了三下。'],
      talk: [['江予', '三下！是活人！'], ['江予', '走北邊的稜線有火盆，走南邊的水溝背風。看你們要冷還是要黑。']] },
    { goal: '沿稜線到避難小屋補給', done: ['稜線避難小屋', '爐子還燒著。牆上用粉筆寫著：「我在發射室。門禁的三個數字，我分開藏在平台上。」'],
      talk: [['觀測員', '（牆上的話筒）「……你們閃三下給我看。好。我叫岑，我在發射室，門被我反鎖了。」'], ['觀測員', '（話筒）「牠用這座塔講話。整座島的廣播、電話、無線電，都是從這裡出去的。」']] },
    { goal: '登上雷達平台，找齊三個數字打開發射室', done: ['發射室的門開了', '門後疊著桌子和鐵櫃。有人在裡面守了十九天。'],
      talk: [['觀測員', '「別用無線電回我！用牆上那支電話。」']] },
    { goal: '進發射室，接起牆上的有線電話', act: '接起有線電話', done: ['「關掉沒有用，牠會自己打開。」', '「要燒掉它。今晚有雷。把避雷塔的接地切斷，雷就會打進發射塔。」', '#a6d8ff'],
      talk: [['觀測員', '「我在平台底下的機房。你們切接地，我把塔的保護開關拉掉。」'], ['廣播', '（喇叭）「各位鄉親，山頂一切正常。請留在屋內，等待通知。」'], ['江予', '……牠知道了。']] },
    { goal: '分頭鬆開三座避雷塔的接地線', done: ['接地全斷了', '四座避雷塔的尖端開始冒藍光。回到發射塔下，把主開關拉到底。', '#7ad8ff'],
      talk: [['觀測員', '「好，現在雷會挑塔打。塔下有開關，你們可以決定打哪一座。」'], ['觀測員', '「看到藍圈就跑，三秒。把牠們留在圈裡。」']] },
    { goal: '拉下發射塔主開關，撐到雷打進發射塔', act: '拉下主開關', off: ['雷打進發射塔了!', '廣播停了 · {next}'],
      talk: [['廣播', '（喇叭）「不要。不要。請留在屋內。請留在——」'], ['江予', '它們全上來了！把屍群引到避雷塔下，讓雷去劈！']],
      offTalk: [['廣播', '（喇叭）「……我只是……想有人……回答……」'], ['江予', '……停了。全部停了。'], ['觀測員', '「車庫的門開了。北坡有條雪道可以下山，快走，塔要倒了！」']] },
    { goal: '到東邊車庫發動履帶車，守到引擎熱起來', act: '發動履帶車' },
  ],
  truckTxt: { name: '雪地履帶車', on: ['履帶車發動了!', '引擎凍住了，要 {s} 秒才熱得起來 — 山上剩下的全撲過來了!'], hold: '引擎暖機中 {s} 秒 — 守住車庫!',
    board: '引擎熱了!所有活著的隊友快上車', ready: ['可以走了!', '所有活著的隊友快到履帶車旁 (黃圈) 上車 — 30 秒後就出發'], outro: '履帶車衝下北坡。身後的發射塔慢慢彎下腰，倒進雲裡。雪停了。' },
  cine: ['17:46　雲頂。纜車停了，山下的水聲一點都聽不到。', '「那盞燈，是有人留給我們的。」'],
  intro: '找到火源，別凍死在暴風雪裡。切斷避雷塔的接地，讓雷打進發射塔。',
};

// ---- 離步行區的距離、山形 ----
const ydRectD = (r, x, z) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));
function ydHillH(x, z) {
  let q = 1e9, u = 1e9;
  for (const r of YD_WALK) { const d = ydRectD(r, x, z); if (r[0] >= 76) u = Math.min(u, d); else q = Math.min(q, d); }
  const n = Math.sin(x * 0.07 + z * 0.045) * 0.5 + Math.sin(x * 0.031 - z * 0.083 + 1.7) * 0.5 + Math.sin(x * 0.19 + z * 0.16) * 0.2;
  const f = (d, base, k, flat) => d <= flat ? base : base - (d - flat) * k + n * Math.min(d - flat, 30) * 0.24;
  let h = Math.max(f(q, -0.02, 0.62, 3.6), f(u, YD_UP - 0.6, 1.05, 0));
  if (x > 170 && Math.abs(z - 2.6) < 9) h = Math.max(h, YD_UP - 0.5 - (x - 170) * 0.3);   // 北坡雪道
  return h;
}
function ydMats() {
  if (MATS.ydSnow && MATS.ydRock) return;
  TEXSCALE.ydRock = 8; TEXSCALE.ydCap = 5; TEXSCALE.ydWood = 2.4;
  const snow = (k, o) => {
    const m = rfPaint(k, 512, 512, c => {
      c.fillStyle = '#c9d3de'; c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 90; i++) { const x = srand() * 512, y = srand() * 512, r = 30 + srand() * 90, a = i % 2 ? '#e6edf4' : '#a3b2c4'; for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); g.addColorStop(0, a + '3c'); g.addColorStop(1, a + '00'); c.fillStyle = g; c.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } }
      for (let i = 0; i < 9000; i++) { c.fillStyle = i % 3 ? '#ffffff30' : '#8496ac28'; c.fillRect(srand() * 512, srand() * 512, 1 + srand() * 2, 1 + srand()); }
    }, false, Object.assign({ roughness: 0.82 }, o)); m.color.set(0x7286a4);   // 夜裡的雪:偏暗的藍灰色,火光與雷光才看得出來
    if (location.protocol !== 'file:') PH.loadSet('coast_sand_01').then(ok => { if (!ok) return; m.normalMap = PH.t('coast_sand_01', 'nor'); m.normalScale.set(0.7, 0.7); m.needsUpdate = true; });
    return m;
  };
  snow('ydSnow'); snow('ydCap'); snow('ydHill', { vertexColors: true });
  const rk = MATS.ydRock = std({ color: 0x4b5058, roughness: 0.95 });
  if (location.protocol !== 'file:') PH.loadSet('cliff_side').then(ok => { if (!ok) return; rk.map = PH.t('cliff_side', 'diff'); rk.normalMap = PH.t('cliff_side', 'nor'); rk.color.set(0x66809f); rk.needsUpdate = true; });
}
// 岩脊:起伏的岩塊,陡的面是岩石、平的面積雪;碰撞還是一個方塊
function ydCrag(x1, z1, x2, z2, H) {
  const nx = Math.max(4, Math.round((x2 - x1) / 1.3)), nz = Math.max(4, Math.round((z2 - z1) / 1.3)), hs = (x, z) => { const q = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return q - Math.floor(q); }, P = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x1 + (x2 - x1) * i / nx, z = z1 + (z2 - z1) * j / nz, e = Math.min(i, nx - i, j, nz - j), r = hs(i + x1, j + z1), r2 = hs(j + z1 * 2, i - x1), big = Math.sin(x * 0.33 + z * 0.21) * 0.8 + Math.sin(z * 0.41 - x * 0.17) * 0.7;
    P.push(e === 0 ? [x, -0.3, z] : [x + (r - 0.5) * 0.7, Math.max(1.9, (e === 1 ? H * 0.62 : H) + big + (r2 - 0.5) * 1.5), z + (r2 - 0.5) * 0.7]);
  }
  const rk = [[], [], []], sn = [[], [], []], A = new V3(), B = new V3(), N = new V3(), put = (a, b, c) => {
    A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); B.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); N.crossVectors(A, B).normalize(); const t = N.y > 0.66 ? sn : rk, s = t === sn ? 5 : 7;
    for (const q of [a, b, c]) { t[0].push(...q); t[1].push(N.x, N.y, N.z); if (t === sn) t[2].push(q[0] / s, q[2] / s); else t[2].push((Math.abs(N.x) > Math.abs(N.z) ? q[2] : q[0]) / s, q[1] / s); }
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = P[j * (nx + 1) + i], b = P[j * (nx + 1) + i + 1], c = P[(j + 1) * (nx + 1) + i], d = P[(j + 1) * (nx + 1) + i + 1]; if ((i + j) % 2) { put(a, c, b); put(b, c, d); } else { put(a, d, b); put(a, c, d); } }
  for (const [t, m] of [[rk, MATS.ydRock], [sn, MATS.ydCap]]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t[0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(t[1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t[2], 2)); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; DECOR.add(o); }
  boxes.push({ min: { x: x1 + 0.25, y: -1, z: z1 + 0.25 }, max: { x: x2 - 0.25, y: H, z: z2 - 0.25 }, mat: 'concrete' });
}
// 不能走的格子:一部分是積雪的岩石 (擋視線),其他是看不見的護欄,外面就是陡坡與雲海
function ydBlock(x1, z1, w, h) {
  BLOCK_Y = 0; ydMats();
  const x2 = x1 + w, z2 = z1 + h, up = x1 >= 76, y = up ? YD_UP : 0, none = () => { BLOCK_Y = -60; return 0.05; };
  boxes.push({ min: { x: x1, y: -1, z: z1 }, max: { x: x2, y: y + 1.35, z: z2 }, mat: 'concrete' });
  if (x1 >= 56 && x2 <= 76) boxes.push({ min: { x: 75.3, y: -1, z: z1 }, max: { x: 76, y: YD_UP + 1.35, z: z2 }, mat: 'concrete' });   // 平台西緣:上層也要擋
  const inner = x1 >= -112 && x2 <= 76 && z1 >= -42 && z2 <= 60, k = Math.abs(x1 * 3.7 + z1 * 5.3) % 3;
  if (inner && (w < 26 || h < 26) && !(x1 >= 56)) {        // 步道之間的岩脊
ydCrag(x1, z1, x2, z2, 3.4 + k);
  }
  return none();
}

function buildYunding() {
  BLOCK_Y = 0; ydMats();
  const M = (k, o) => MATS[k] || (MATS[k] = std(o)), U = YD_UP;
  M('ylSteel', { color: 0x77827f, metalness: 0.6, roughness: 0.45 }); M('ylDark', { color: 0x23282a, metalness: 0.4, roughness: 0.7 }); M('ylYel', { color: 0xd2a02c, roughness: 0.55, metalness: 0.2 });
  M('ylGreen', { color: 0x3c5c50, roughness: 0.6, metalness: 0.25 }); rfPaint('ydWood', 512, 512, c => {
    for (let i = 0; i < 8; i++) { const y = i * 64, q = 0.8 + srand() * 0.35; c.fillStyle = `rgb(${104 * q | 0},${76 * q | 0},${52 * q | 0})`; c.fillRect(0, y, 512, 64); for (let k = 0; k < 60; k++) { c.fillStyle = k % 3 ? '#2a1a1026' : '#c8a07820'; c.fillRect(srand() * 512, y + srand() * 60, 60 + srand() * 200, 1 + srand() * 2); } const x = srand() * 512; c.fillStyle = '#1a100a'; c.fillRect(x, y, 3, 64); c.fillRect(0, y + 60, 512, 5); c.fillStyle = '#e4ecf455'; c.fillRect(0, y, 512, 2); }
  }, false, { roughness: 0.88 }); M('ydWhite', { color: 0xd4d8da, roughness: 0.6 }); M('ydOrange', { color: 0xc05a24, roughness: 0.55, metalness: 0.2 }); M('ydDome', { color: 0xcfd6dc, roughness: 0.5, metalness: 0.05, flatShading: true });
  const warm = MATS.ylWarm || (MATS.ylWarm = new THREE.MeshBasicMaterial({ color: 0xffdca8 }));
  const unit = new THREE.BoxGeometry(1, 1, 1), sn = MATS.ydSnow;
  const box = (x, y, z, w, h, d, m) => { const o = new THREE.Mesh(unit, m); o.scale.set(w, h, d); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const cyl = (x, y, z, r0, r1, h, m, seg = 18) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const line = (a, b, r, m = MATS.ylSteel) => rod(DECOR, new V3(...a), new V3(...b), r, m);
  const solid = (x1, z1, x2, z2, y, h, m = 'metal') => boxes.push({ min: { x: x1, y, z: z1 }, max: { x: x2, y: y + h, z: z2 }, mat: m });
  const flat = (x, z, w, d, m, y = 0.01, s = 6) => { const p = rfFace(DECOR, x, y, z, w, d, m, w / s, d / s); p.rotation.x = -Math.PI / 2; p.receiveShadow = true; return p; };
  const up = f => { BLOCK_Y = U; f(); BLOCK_Y = 0; };
  const cap = (x1, z1, x2, z2, y, h = 0.28) => box((x1 + x2) / 2, y + h / 2, (z1 + z2) / 2, x2 - x1 + 0.5, h, z2 - z1 + 0.5, sn);     // 屋頂的積雪
  const drift = (x, z, r, h, y = 0) => { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), sn); o.scale.set(r, h, r * 0.7); o.position.set(x, y, z); o.rotation.y = x * 1.3 + z; o.receiveShadow = true; DECOR.add(o); };
  const sign = (x, y, z, ry, title, en, w = 4, bg = '#1d3a4a', bar = '#e0662c') => {
    const mat = rfPaint('ydSign' + title, 768, 180, c => { c.fillStyle = bg; c.fillRect(0, 0, 768, 180); c.fillStyle = bar; c.fillRect(0, 160, 768, 20); c.fillStyle = '#fff6e0'; c.font = 'bold 76px sans-serif'; c.fillText(title, 32, 92, 704); c.font = 'bold 34px sans-serif'; c.fillStyle = '#cbd6d8'; c.fillText(en, 34, 144, 704); c.fillStyle = '#e8eef4'; for (let i = 0; i < 40; i++) c.fillRect(i * 20, 0, 21, 6 + srand() * 12); }, true);
    const p = rfFace(DECOR, x, y, z, w, w * 180 / 768, mat); p.rotation.y = ry; return p;
  };
  const rail = (x1, z1, x2, z2, y = 0) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / 2.6)); line([x1, y + 1.05, z1], [x2, y + 1.05, z2], 0.035, MATS.ydWood); line([x1, y + 0.55, z1], [x2, y + 0.55, z2], 0.03, MATS.ydWood); for (let i = 0; i <= n; i++) { const t = i / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t; line([x, y - 0.3, z], [x, y + 1.2, z], 0.055, MATS.ydWood); } };
  // 有門有窗的房子 (門窗 = [邊, 起, 迄, 下緣, 上緣])
  const house = (x1, z1, x2, z2, H, mat, holes) => {
    const T = 0.3, side = (n, a, b, mk) => { let p = a; for (const [, q0, q1, y0, y1] of holes.filter(h => h[0] === n).sort((p, q) => p[1] - q[1])) { if (q0 > p) mk(p, q0, 0, H); if (y0 > 0) mk(q0, q1, 0, y0); if (y1 < H) mk(q0, q1, y1, H); p = q1; } if (b > p) mk(p, b, 0, H); };
    side('n', x1, x2, (a, b, y0, y1) => addBlock(a, z1, b, z1 + T, y1 - y0, mat, y0)); side('s', x1, x2, (a, b, y0, y1) => addBlock(a, z2 - T, b, z2, y1 - y0, mat, y0));
    side('w', z1, z2, (a, b, y0, y1) => addBlock(x1, a, x1 + T, b, y1 - y0, mat, y0)); side('e', z1, z2, (a, b, y0, y1) => addBlock(x2 - T, a, x2, b, y1 - y0, mat, y0));
    slab(x1 - 0.4, z1 - 0.4, x2 + 0.4, z2 + 0.4, H + 0.3, 0.3); cap(x1 - 0.3, z1 - 0.3, x2 + 0.3, z2 + 0.3, BLOCK_Y + H + 0.3);
    flat((x1 + x2) / 2, (z1 + z2) / 2, x2 - x1 - 0.5, z2 - z1 - 0.5, MATS.concrete, BLOCK_Y + 0.03, 3);
  };
  const lamp = (x, z, y = 0) => { line([x, y, z], [x, y + 4.4, z], 0.055, MATS.ylDark); box(x, y + 4.45, z, 0.5, 0.16, 0.3, warm); };
  const stove = (x, z, y = 0) => { cyl(x, y, z, 0.38, 0.38, 0.9, MATS.ylDark, 14); cyl(x, y + 0.9, z, 0.09, 0.09, 3.1, MATS.ylDark, 8); box(x, y + 0.45, z + 0.37, 0.34, 0.26, 0.06, warm); solid(x - 0.38, z - 0.38, x + 0.38, z + 0.38, y, 0.95); };
  // 格子鐵塔
  const lattice = (x, z, y, H, w, m, seg = 3) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) line([x + sx * w, y, z + sz * w], [x + sx * w * 0.35, y + H, z + sz * w * 0.35], 0.07, m); for (let h = 0; h < H; h += seg) { const a = w * (1 - 0.65 * h / H), b = w * (1 - 0.65 * Math.min(H, h + seg) / H), t = Math.min(H, h + seg); for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { line([x + p[0] * a, y + h, z + p[1] * a], [x + q[0] * b, y + t, z + q[1] * b], 0.03, m); line([x + p[0] * b, y + t, z + p[1] * b], [x + q[0] * b, y + t, z + q[1] * b], 0.03, m); } } };

  // ===== 雪地、山 =====
  ydHills();
  addBlock(76, -36, 142, 36, U, 'ydRock'); addBlock(142, -7, 170, 9, U, 'ydRock');
  flat(109, 0, 66, 72, sn, U + 0.012); flat(156, 1, 28, 16, sn, U + 0.012);
  const path = rfPaint('ydPath', 256, 256, c => { c.fillStyle = '#b3bfcc'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 520; i++) { c.fillStyle = i % 2 ? '#8b98a838' : '#dbe4ec38'; c.beginPath(); c.ellipse(srand() * 256, srand() * 256, 2 + srand() * 3, 4 + srand() * 5, srand() * 3, 0, TAU); c.fill(); } }, false, { roughness: 0.75 }); path.color.set(0x66789a);
  for (const [x, z, w, d] of [[-98, 1, 28, 3], [-73, 1, 22, 3], [-62.6, -3, 3, 9], [-24, 1, 24, 3], [-7, 15.5, 3, 31], [13, 31, 40, 3], [30, 10, 3, 32], [6, -37, 36, 3], [21, -14, 3, 38], [45, 0, 22, 3], [-68, 34, 3, 24]]) flat(x, z, w, d, path, 0.014, 3);
  for (const [x, z, w, d] of [[84, 0, 16, 3], [103, -17, 30, 3], [150, 1, 18, 3]]) flat(x, z, w, d, path, U + 0.02, 3);
  for (const [x1, z1, x2, z2, y] of [[-142, 16, -112, 16], [-142, -14, -112, -14], [-142, -14, -142, 16], [-112, 7, -84, 7], [-112, -5, -84, -5], [-84, 60, -52, 60], [-84, 30, -84, 60], [-52, 30, -52, 60], [-84, -26, -36, -26], [-12, 36, 34, 36], [-12, 7, -12, 36], [34, 46, 60, 46], [60, 18, 60, 46], [-36, -42, 24, -42], [34, -6, 56, -6], [26, -6, 34, -6], [-12, -5, -2, -5], [76, 36, 142, 36, U], [76, -36, 142, -36, U], [142, 9, 142, 36, U], [142, -36, 142, -7, U], [76, 6, 76, 36, U], [76, -36, 76, -6, U], [142, 9, 170, 9, U], [142, -7, 170, -7, U]]) rail(x1, z1, x2, z2, y || 0);

  // ===== 雲頂纜車站 =====
  {
    const z = 1; solid(-139.6, z - 3.1, -135.2, z + 3.1, 0, 2.7);
    for (const x of [-141, -133.6]) for (const q of [-4.6, 6.6]) { box(x, 4, z + q, 0.4, 8, 0.4, MATS.ylGreen); solid(x - 0.2, z + q - 0.2, x + 0.2, z + q + 0.2, 0, 5); }
    box(-137.3, 8.1, z + 1, 8.6, 0.3, 13, MATS.ylGreen); cap(-141.5, z - 5.4, -133.1, z + 7.4, 8.25); sign(-133.0, 6.4, z + 1, Math.PI / 2, '雲頂站　3,186 m', 'SUMMIT STATION', 6);
    line([-137.4, 6.1, z - 3], [-137.4, 6.1, z + 3], 0.04, MATS.ylDark); line([-137.4, 6.1, z], [-300, -86, z], 0.035, MATS.ylDark);
    addBlock(-128, -13, -120, -9, 2.9, 'wall2'); cap(-128, -13, -120, -9, 2.9); sign(-124, 2.3, -8.95, 0, '候車室', 'WAITING ROOM', 2.6); box(-126.6, 1.6, -8.98, 1.4, 0.9, 0.06, warm);
    cratesAt([[-131, 13, 1.2], [-129.6, 13, 1.2], [-114, 13.4, 1.2], [-114.6, -12.6, 1.2]]); addSandbags(-117, -4, -116, 0); addSandbags(-117, 5, -116, 9); pointLights([[-131, 5.4, 1]], 0xffd8a0, 1.7, 20);
  }
  // ===== 氣象站 (室內補給) =====
  house(-76, -24, -50, -8, 3.8, 'wall2', [['s', -66, -60.6, 0, 2.7], ['s', -74, -68, 1, 2.6], ['s', -58, -52, 1, 2.6], ['e', -19, -15, 0, 2.6], ['w', -20, -12, 1, 2.6]]);
  sign(-63.3, 3.35, -7.9, 0, '雲頂氣象站', 'SUMMIT WEATHER STATION', 5.4); pointLights([[-63, 3.2, -16]], 0xffd9a4, 1.8, 18); stove(-74.6, -22.4);
  addBlock(-70, -23, -58, -21.8, 0.95, 'crate'); addBlock(-55, -23.4, -52, -21.6, 2.1, 'container'); addBlock(-74.8, -14, -73.6, -9, 0.9, 'crate');
  box(-64, 2.1, -23.62, 9, 1.7, 0.06, MATS.ylDark).material = rfPaint('ydChart', 640, 130, c => {
    c.fillStyle = '#0c161c'; c.fillRect(0, 0, 640, 130); c.strokeStyle = '#3f7f9a'; c.lineWidth = 2; for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse(130, 64, 16 + i * 15, 8 + i * 8, 0.3, 0, TAU); c.stroke(); }
    c.fillStyle = '#ff6a4a'; c.font = 'bold 44px sans-serif'; c.fillText('低', 112, 78); c.fillStyle = '#ffcf5a'; c.font = 'bold 30px monospace'; c.fillText('-9.4 °C', 270, 46); c.fillText('風 24 m/s', 270, 84); c.fillText('雷雪', 270, 120); c.strokeStyle = '#6ad8ff'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 40; i++) c.lineTo(450 + i * 4.4, 30 + i * 1.7 + Math.sin(i) * 7); c.stroke();
  }, true);
  cyl(-56, 4.1, -13, 1.7, 1.6, 1.2, MATS.ydWhite); { const d = new THREE.Mesh(new THREE.SphereGeometry(1.7, 18, 9, 0, TAU, 0, Math.PI / 2), MATS.ydWhite); d.position.set(-56, 5.3, -13); DECOR.add(d); }
  line([-73, 4, -11], [-73, 10, -11], 0.05); line([-74, 9.6, -11], [-72, 9.6, -11], 0.03); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), MATS.ylDark); q.position.set(-73 + s, 9.7, -11); DECOR.add(q); }
  // 宿舍 (釘死的門)、水塔、雪堆
  addBlock(-47, 11, -38, 25, 3.4, 'wall2'); cap(-47, 11, -38, 25, 3.4); box(-47.06, 1.2, 18, 0.1, 2.4, 1.6, MATS.ylDark); for (const q of [0.6, 1.3, 2.0]) { const b = box(-47.16, q, 18, 0.08, 0.22, 2.4, MATS.ydWood); b.rotation.x = (q - 1.3) * 0.4; } for (const q of [13.2, 22.8]) box(-47.05, 1.8, q, 0.06, 1.0, 1.4, warm); sign(-47.1, 3.0, 18, -Math.PI / 2, '宿舍', 'DORMITORY', 1.9);
  for (const [x, z] of [[-79, 22], [-79, 26]]) { cyl(x, 0, z, 1.5, 1.5, 2.8, MATS.ylGreen, 20); cap(x - 0.9, z - 0.9, x + 0.9, z + 0.9, 2.8, 0.25); solid(x - 1.4, z - 1.4, x + 1.4, z + 1.4, 0, 2.8); }
  container(-60, 12, true); container(-42, -10, false); cap(-63, 10.8, -57, 13.2, 2.6, 0.2); cap(-43.2, -13, -40.8, -7, 2.6, 0.2);
  cratesAt([[-70, 21, 1.2], [-68.7, 21, 1.2], [-52, 26, 1.2], [-39, -23, 1.2], [-39, -21.7, 1.2], [-48, 2.6, 1.2]]); addSandbags(-55, 6, -51, 6.9); addSandbags(-78, 6, -74, 6.9); addSandbags(-40, -3, -39, 1);
  for (const [x, z] of [[-83, 3], [-50, 4], [-38, 8], [-54, 32]]) lamp(x, z);
  // ===== 觀測坪 =====
  {
    const shelter = (x, z, s = 1) => { for (const a of [-0.42, 0.42]) for (const b of [-0.35, 0.35]) box(x + a * s, 0.55, z + b * s, 0.08, 1.1, 0.08, MATS.ydWhite); box(x, 1.5, z, 1.1 * s, 0.86, 0.9 * s, MATS.ydWhite); for (let i = 0; i < 6; i++) box(x, 1.16 + i * 0.13, z, 1.16 * s, 0.04, 0.96 * s, MATS.ylSteel); box(x, 2.0, z, 1.35 * s, 0.1, 1.15 * s, MATS.ydWhite); cap(x - 0.5 * s, z - 0.4 * s, x + 0.5 * s, z + 0.4 * s, 2.05, 0.14); solid(x - 0.6 * s, z - 0.5 * s, x + 0.6 * s, z + 0.5 * s, 0, 2); };
    shelter(-70.6, 50); shelter(-65.4, 50); shelter(-76, 40); shelter(-58, 52);
    for (const [x, z] of [[-62, 45], [-75, 52], [-57, 37]]) { cyl(x, 0, z, 0.24, 0.2, 1.0, MATS.ylSteel, 14); solid(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0, 1); }
    lattice(-79, 34, 0, 13, 0.9, MATS.ydOrange, 1.6); solid(-80, 33, -78, 35, 0, 5); addSandbags(-72, 38, -68, 38.9); addSandbags(-62, 55, -58, 55.9); container(-58, 44, false); cap(-59.2, 41, -56.8, 47, 2.6, 0.2);
    sign(-68, 2.5, 30.6, Math.PI, '觀測坪', 'OBSERVATION FIELD', 2.8); line([-69.2, 0, 30.6], [-69.2, 2.9, 30.6], 0.05, MATS.ydWood); line([-66.8, 0, 30.6], [-66.8, 2.9, 30.6], 0.05, MATS.ydWood);
  }
  // ===== 發電機房 =====
  house(-34, -41, -22, -31, 3.2, 'wall', [['s', -30, -26, 0, 2.6], ['e', -38, -34, 1, 2.4]]); sign(-28, 2.95, -30.9, 0, '發電機房', 'GENERATOR', 2.6, '#5a1c14', '#ffb02a'); pointLights([[-26, 3.6, -28]], 0xffc890, 1.5, 15);
  cyl(-14.4, 0, -21.4, 1.4, 1.4, 2.4, MATS.ydOrange, 20); solid(-15.7, -22.7, -13.1, -20.1, 0, 2.4); cratesAt([[-20, -40, 1.2], [-18.7, -40, 1.2], [-35, -25, 1.2]]); addSandbags(-25, -21, -21, -20.1);
  // ===== 稜線步道:路標、岩石、木牌 =====
  for (const [x, z] of [[-30, 6.2], [-19, -4.2], [-10.8, 26], [2, 35.2], [22, 27], [27, 17], [33, 3], [2, -41.2], [17, -26], [40, -5.2], [52, 5.2]]) { line([x, 0, z], [x, 2.6, z], 0.06, MATS.ydOrange); box(x, 2.5, z, 0.16, 0.4, 0.16, warm); }
  for (const [x, z, r, h] of [[-3.4, 5, 1.7, 2.3], [-10, 21, 1.5, 2.1], [8, 27.6, 1.8, 2.2], [27.8, 21, 1.6, 2.4], [32.4, 12, 1.5, 2.2], [25, 0.2, 1.4, 2], [6, -33.6, 1.7, 2.2], [17.6, -10, 1.5, 2.3], [-3, -40.2, 1.5, 2.1], [38, 4.4, 1.5, 2.1], [48, -4.6, 1.2, 1.9]]) {
    const o = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), MATS.ydRock); o.scale.set(r * 1.15, h, r * 1.1); o.position.set(x, h * 0.25, z); o.rotation.y = x; o.castShadow = o.receiveShadow = true; DECOR.add(o); drift(x, z, r * 0.95, 0.3, h * 1.12); solid(x - r * 0.85, z - r * 0.8, x + r * 0.85, z + r * 0.8, 0, h);
  }
  sign(-13.2, 1.9, -6.0, -Math.PI / 2, '← 稜線　水溝 →', 'RIDGE / DITCH', 2.4); addSandbags(10, 32, 14, 32.9); addSandbags(29, 5, 33, 5.9); addSandbags(18, -24, 22, -23.1); container(4, -35, true); cap(1, -36.2, 7, -33.8, 2.6, 0.2);
  // ===== 避難小屋 =====
  house(42, 26, 54, 38, 3.2, 'ydWood', [['s', 46, 50, 0, 2.5], ['w', 29.6, 33.6, 0, 2.5], ['e', 30, 34, 1, 2.4], ['n', 45, 51, 1, 2.4]]); sign(48, 2.95, 38.1, 0, '稜線避難小屋', 'RIDGE REFUGE', 3.4, '#5a2a1a', '#d9a63a'); sign(41.9, 2.95, 31.6, -Math.PI / 2, '稜線避難小屋', 'RIDGE REFUGE', 3.4, '#5a2a1a', '#d9a63a');
  pointLights([[48, 2.9, 32]], 0xffb878, 1.8, 16); stove(52.8, 36.6); addBlock(43, 36.4, 46, 37.4, 0.5, 'crate'); addBlock(51.6, 26.6, 53.4, 28.6, 1.9, 'crate');
  for (let i = 0; i < 9; i++) cyl(56.2 + (i % 3) * 0.34, 0.16 + (i / 3 | 0) * 0.32, 26, 0.16, 0.16, 1.4, MATS.ydWood, 8).rotation.x = Math.PI / 2; cratesAt([[58, 43, 1.2], [36, 38, 1.2], [36, 39.3, 1.2]]); addSandbags(38, 42, 42, 42.9); lamp(39, 28); lamp(56, 40);

  // ===== 石階、雷達平台 =====
  stairs(56, -6, 76, 6, '+x', U); for (const z of [-6.1, 6.1]) { line([56, 1.05, z], [76, U + 1.05, z], 0.04); for (let i = 0; i <= 8; i++) line([56 + i * 2.5, i, z], [56 + i * 2.5, i + 1.05, z], 0.035); solid(56, z - 0.15, 76, z + 0.15, 0, U + 1.35); }
  up(() => {
    house(82, -32, 98, -20, 3.4, 'wall', [['s', 86, 91, 0, 2.8], ['s', 93.6, 96.6, 1, 2.5], ['e', -30, -24, 1, 2.6], ['w', -30, -24, 1, 2.6]]);
    addBlock(83, -31.4, 85, -25, 2.0, 'container'); addBlock(94, -31.4, 97.4, -29.6, 1.0, 'crate'); addBlock(93, -26, 95, -24, 1.0, 'crate');
    addBlock(103, -2, 115, 8, 4.6, 'wall2'); cap(103, -2, 115, 8, U + 4.6);
    addBlock(98, 14, 106, 19, 2.8, 'wall2'); cap(98, 14, 106, 19, U + 2.8); addBlock(118, 17, 126, 21, 2.6, 'wall'); cap(118, 17, 126, 21, U + 2.6);
    container(82, 16, false); container(127, 6, true); container(130, -14, false); container(106, -29, true); container(94, 31, true); container(116, 32, true); container(98, -10, true);
    for (const [x1, z1, x2, z2] of [[80.8, 13, 83.2, 19], [124, 4.8, 130, 7.2], [128.8, -17, 131.2, -11], [103, -30.2, 109, -27.8], [91, 29.8, 97, 32.2], [113, 30.8, 119, 33.2], [95, -11.2, 101, -8.8]]) cap(x1, z1, x2, z2, U + 2.6, 0.2);
    cratesAt([[90, 14, 1.2], [91.3, 14, 1.2], [138, 20, 1.2], [138, 18.7, 1.2], [122, -30, 1.2], [80, -14, 1.2], [80, -12.7, 1.2], [112, 24, 1.2]]);
    addSandbags(108, -16, 112, -15.1); addSandbags(116, -20, 120, -19.1); addSandbags(86, -8, 90, -7.1); addSandbags(133, 6, 134, 10); addSandbags(108, 12, 112, 12.9); addSandbags(124, -2, 125, 2);
  });
  sign(88.6, U + 3.15, -19.9, 0, '發射室', 'TRANSMITTER ROOM', 4, '#5a1c14', '#ffb02a'); pointLights([[90, U + 2.9, -26]], 0xffe2b0, 1.6, 15);
  box(90, U + 2, -31.62, 6, 1.6, 0.06, MATS.ylDark).material = rfPaint('ydRack', 512, 140, c => { c.fillStyle = '#0d1518'; c.fillRect(0, 0, 512, 140); for (let i = 0; i < 6; i++) { c.fillStyle = '#1c2a30'; c.fillRect(10 + i * 84, 10, 74, 120); for (let k = 0; k < 14; k++) { c.fillStyle = ['#ff5a3a', '#ffcf5a', '#5affa0'][(i * 5 + k * 3) % 3]; c.fillRect(18 + i * 84 + k % 7 * 9, 20 + (k / 7 | 0) * 14, 5, 5); } c.strokeStyle = '#4ad8c8'; c.lineWidth = 2; c.beginPath(); for (let k = 0; k < 30; k++) c.lineTo(16 + i * 84 + k * 2, 90 + Math.sin(k * 0.7 + i) * 18); c.stroke(); } }, true);
  // 雷達球
  cyl(109, U + 4.6, 3, 4.2, 4.6, 3, MATS.ydWhite, 24); { const d = new THREE.Mesh(new THREE.IcosahedronGeometry(6.2, 2), MATS.ydDome); d.position.set(109, U + 12, 3); d.castShadow = true; DECOR.add(d); } sign(109, U + 3.6, 8.1, 0, '氣象雷達', 'WEATHER RADAR', 4); box(106, U + 1.2, 8.05, 1.4, 2.4, 0.08, MATS.ylDark);
  // 發射塔的基座 (塔身在場景裡,會倒)
  { const [x, z] = YD_ANT; box(x, U + 0.4, z, 5.4, 0.8, 5.4, MATS.concrete); solid(x - 2.7, z - 2.7, x + 2.7, z + 2.7, U, 3.2); for (const [a, b] of [[-14, -11], [12, -10], [-9, 9], [11, 12]]) box(x + a, U + 0.3, z + b, 0.9, 0.6, 0.9, MATS.concrete); }
  // 避雷塔
  YD_MASTS.forEach(([x, z], i) => { lattice(x, z, U, 13, 0.75, MATS.ylSteel, 1.7); line([x, U + 13, z], [x, U + 17, z], 0.05); box(x, U + 0.2, z, 2.2, 0.4, 2.2, MATS.concrete); solid(x - 0.8, z - 0.8, x + 0.8, z + 0.8, U, 6); sign(x, U + 3, z + 0.9, 0, ['西塔', '北塔', '南塔', '中塔'][i], 'LIGHTNING MAST', 1.6, '#1d3a5a', '#7ad8ff'); });
  for (const [x, z] of [[78, -8], [100, -18], [120, 14], [139, -6], [139, 12], [80, 30], [112, 28], [118, -33]]) lamp(x, z, U);
  // ===== 履帶車庫 =====
  { const [x, z0] = YD_END, z = z0 + YD_TRUCK_Z; solid(x - 3, z - 1.6, x + 3, z + 1.6, U, 2.5); for (const a of [148.6, 164]) for (const b of [-5.8, 8.4]) { box(a, U + 2.5, b, 0.4, 5, 0.4, MATS.ylGreen); solid(a - 0.2, b - 0.2, a + 0.2, b + 0.2, U, 5); } box(156.3, U + 5.1, 1.3, 16.4, 0.3, 15.4, MATS.ylGreen); cap(148.2, -6.2, 164.4, 8.8, U + 5.25); sign(148.3, U + 4.4, 1.3, -Math.PI / 2, '履帶車庫', 'SNOWCAT GARAGE', 4.4); pointLights([[154, U + 4.4, 0]], 0xffe0b0, 1.7, 18); }
  up(() => { cratesAt([[166, -5, 1.2], [164.7, -5, 1.2], [146, -5.6, 1.2]]); addSandbags(145, 2.6, 146, 6); });
  // 雪堆、杉樹
  for (const [x, z, r, h, y] of [[-140, -11, 3, 1], [-114, 10, 2.4, 0.8], [-83, -12, 2, 0.9], [-49, -6, 2.2, 0.7], [-37, 28, 2.6, 0.9], [-83, 45, 1.8, 0.8], [-34, -29, 1.6, 0.6], [35, 20, 1.8, 0.7], [59, 30, 1.8, 0.8], [40, 45, 2.6, 0.9], [77, 24, 2, 0.8, U], [77, -26, 2, 0.8, U], [141, 28, 2.4, 0.9, U], [141, -20, 2.2, 0.8, U], [126, 35, 2.8, 0.9, U], [100, -35, 2.6, 0.8, U], [169, -4, 2, 0.8, U]]) drift(x, z, r, h, y || 0);
  BLOCK_Y = 0;
}
// 山:步行區附近細、遠處粗;下面是雲海,遠方有幾座露出雲面的山頭
function ydHills() {
  const col = (g, uvS) => {
    const P = g.attributes.position, c = new Float32Array(P.count * 3), u = g.attributes.uv; g.computeVertexNormals(); const N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) { const k = clamp((N.getY(i) - 0.5) * 3.2, 0, 1), q = 0.9 + 0.1 * Math.sin(P.getX(i) * 0.3 + P.getZ(i) * 0.21); c.set([(0.12 + 0.88 * k) * q, (0.135 + 0.865 * k) * q, (0.16 + 0.84 * k) * q], i * 3); u.setXY(i, P.getX(i) / uvS, P.getZ(i) / uvS); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.Mesh(g, MATS.ydHill); m.receiveShadow = true; scene.add(m); return m;
  };
  const low = game.quality === 'low', s = low ? 4 : 2.4, W = 372, D = 196, g = new THREE.PlaneGeometry(W, D, Math.round(W / s), Math.round(D / s)); g.rotateX(-Math.PI / 2);
  { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) + 14, z = P.getZ(i) + 7; P.setX(i, x); P.setZ(i, z); P.setY(i, ydHillH(x, z)); } } col(g, 6);
  const f = new THREE.PlaneGeometry(1100, 1100, low ? 60 : 96, low ? 60 : 96); f.rotateX(-Math.PI / 2);
  { const P = f.attributes.position, peaks = [[-330, -260, 60, 120], [260, -380, 78, 150], [420, 170, 44, 120], [-90, 420, 66, 140], [-440, 150, 38, 110], [90, -470, 50, 100]];
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); let h = ydHillH(x, z) - 5; for (const [a, b, H, R] of peaks) { const d = Math.hypot(x - a, z - b); h = Math.max(h, H - d * H * 1.5 / R + Math.sin(x * 0.05 + z * 0.09) * 6); } P.setY(i, Math.max(h, -70)); } } col(f, 14);
  // 雪地上的杉樹 (陡坡上)
  const tiers = [[1, 0.42, 0.12], [0.76, 0.4, 0.4], [0.48, 0.38, 0.66]].map(([r, h, y]) => new THREE.ConeGeometry(r, h, 7, 1, true).translate(0, y + h / 2 - 0.02, 0)), geo = mergeGeos(tiers); geo.deleteAttribute('color');
  const K = low ? 260 : 800, im = new THREE.InstancedMesh(geo, MATS.ydFir || (MATS.ydFir = std({ color: 0xffffff, roughness: 1, flatShading: true })), K), o = new THREE.Object3D(), c = new THREE.Color();
  let k = 0; for (let t = 0; t < K * 10 && k < K; t++) { const x = srange(-185, 210), z = srange(-120, 130), y = ydHillH(x, z); if (y > -4 || y < -34) continue; if (x > 168 && Math.abs(z - 2.6) < 28) continue; const h = srange(5, 10); o.position.set(x, y - 0.7, z); o.rotation.y = srand() * 3; o.scale.set(h * 0.23, h, h * 0.23); o.updateMatrix(); im.setMatrixAt(k, o.matrix); const q = srand() < 0.3 ? srange(0.25, 0.5) : srange(0.04, 0.12); im.setColorAt(k++, c.setRGB(q * 0.75, q, q * 1.02)); }
  im.count = k; im.frustumCulled = false; scene.add(im);
}
