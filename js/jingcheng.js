'use strict';
// ======================================================================
//  靜城 (屍潮求生第十三章專用,清晨大霧裡的歐洲舊城,280 × 144 m)
//   城門外 (起點) → 檢疫站 → 教堂前庭 → 鐘樓廣場 → 中央市場 → 歌劇院 → 電車總站 → 號誌樓 → 末班電車
//   西半城、東半城各有三條平行的街,中間用南北向的巷子接起來;可以走大街,也可以繞後巷
//  機制 (噪音、鐘聲、手搖鈴、歌劇院關門) 在 hush.js
// ======================================================================
const JC_END = [116, -1], JC_TZ = 4.6, JC_TOWER = [-7, 0];
const JC_OPERA = [32, -34, 60, -12], JC_MARKET = [32, 12, 58, 36];
const JC_WALK = [
  [-130, -14, -100, 14],   // 城門外 (起點)
  [-100, -4, -94, 4],      // 城門洞
  [-94, -6, -30, 6],       // 城門大街
  [-86, -26, -64, -6],     // 檢疫站
  [-62, -48, -54, 52],     // 西街
  [-54, 14, -34, 34],      // 教堂前庭
  [-34, 16, -30, 22],
  [-62, -48, 72, -40],     // 北街
  [-62, 44, 72, 52],       // 南街
  [-30, -24, 16, 24],      // 鐘樓廣場
  [-12, -40, -4, -24], [-12, 24, -4, 44],
  [16, -6, 64, 6],         // 大街東段
  [24, -40, 32, 44],       // 東街
  JC_OPERA, [52, -40, 56, -34],   // 歌劇院、舞台後門
  JC_MARKET,               // 中央市場
  [64, -48, 72, 52],       // 鐵道街
  [72, -6, 78, 6],         // 車站柵門
  [78, -24, 104, 24],      // 站前廣場
  [84, -42, 98, -24],      // 號誌樓院子
  [104, -12, 130, 2],      // 月台
];
const jcIn = (r, x, z, p = 0) => x > r[0] - p && x < r[2] + p && z > r[1] - p && z < r[3] + p;

MAPDEFS.jingcheng = {
  name: '靜城', sub: '北麓舊城', zmOnly: true, navStep: 2, euro: true,
  walk: JC_WALK,
  layout: { x0: -136, z0: -72, w: 280, h: 144, sx: [-100, -94, 104, 130], sz: [2] },
  bounds: { minX: -134, maxX: 142, minZ: -70, maxZ: 70 },
  blockH: (x1, z1, w, h, H0) => jcBlock(x1, z1, w, h, H0),
  sites: { A: { x1: -30, z1: -24, x2: 16, z2: 24, plant: [4, 12] }, B: { x1: 78, z1: -24, x2: 104, z2: 24, plant: [90, 12] } },
  spawn: { T: { x: -114, z: 1 }, CT: { x: 90, z: 12 } }, hostages: [], hostageRoom: [-114, 1], rescue: { x: 90, z: 12, r: 8 },
  pts: { tsp: [-114, 1], ctsp: [90, 12], A: [4, 12], B: [90, 12] },
  zmRoute: [[-114, 1], [-75, -17], [-41, 21], [-7, 9], [45, 23], [54, -23], [55, -21], [91, 13], [91, -33]],
  zmTruck: { E: JC_END.slice() },
  zmSpot: { key: [-37.4, 17.6], relay: [54.6, -15], show: [57, -23], switch: [91, -36.5], truck: [122.5, -4] },
  zmCoop: { duo: [[-13, 1], [-1, 1]], relay: [[55, -15], [57, -31], [39, -31.4], [39, -14.6]] },
  zmCoopTxt: {
    duo: { title: '上緊鐘樓發條', hint: '鐘樓兩側各有一座絞盤，要兩個人同時轉。各站一個人按 E，一起撐 8 秒。', tag: ['西側絞盤', '東側絞盤'], use: '轉動絞盤', need: 8 },
    relay: { title: '舞台吊桿', hint: '一個人到舞台右側讀提示簿，用打字 (Enter) 或語音告訴隊友；其他人轉三支吊桿。到位後由讀提示簿的人按 E 確認。', tag: ['提示簿', '紅吊桿', '黃吊桿', '藍吊桿'], read: '讀提示簿', ok: '確認吊桿', bad: '吊桿位置不對，配重砸在舞台上了！再核對一次三支吊桿。', who: '讀提示簿的人' },
  },
  zmGates: [
    { r: [17, -6, 17.6, 6, 3.6], at: 3 }, { r: [17, -48, 17.6, -40, 3.6], at: 3 }, { r: [17, 44, 17.6, 52, 3.6], at: 3 },
    { r: [73, -6, 73.6, 6, 3.8], at: 6 },
  ],
  zmSpawnBlock: n => qtSpawnBlock(n),
  zmLocked: x => ZM.stage >= 7 ? x < 79 : x > 15,
  zmBarrels: [
    [-126, -12], [-104, 12], [-92, -5], [-66, -24], [-84, -8], [-61, -30], [-55, 40], [-61, 50], [-52, 15], [-40, -47], [-20, -41], [-28, -22], [14, -22], [14, 22], [-28, 22], [-5, 42], [8, 51],
    [30, 5], [31, -38], [25, 40], [48, -5], [62, 5], [50, 45], [70, -30], [71, 30], [34, 34], [56, 14], [80, -22], [102, 22], [80, 22], [86, -40], [106, -10], [128, -10],
  ].map(([x, z]) => [Math.round(x / 2) * 2, Math.round(z / 2) * 2]),
  zmLore: [
    { p: [-97, 0], r: 6, t: [['岑', '城門上那三行字，是真的有用的。「一、不敲門。二、不說話。三、鐘響的時候才可以哭。」']] },
    { p: [-58, 0], r: 8, t: [['江予', '每一扇門都用毛巾塞住了門縫……不是怕牠們進來，是怕聲音出去。']] },
    { p: [-58, -40], r: 8, t: [['江予', '路邊那根柱子是手搖鈴。搖起來很吵，牠們會往那邊擠。可以拿來開路。']] },
    { p: [-8, 34], r: 7, t: [['岑', '麵包店的黑板還沒擦：「今日休息。鐘修好之前，都休息。」']] },
    { p: [28, 0], r: 7, t: [['江予', '大街直直通到車站。左手邊是歌劇院，右手邊是市場。']] },
    { p: [68, 34], r: 8, t: [['岑', '鐵道街。以前晚上十一點，最後一班電車會從這裡繞回北岸。']] },
    { p: [84, -8], r: 8, t: [['江予', '站前的時刻表停在十九天前。最後一格寫著：北岸碼頭，待發。']] },
  ],
  zmCinePan: [[-128, 9, 12], [-120, 4.6, 8], [-94, 5, 0], [-125, 1.2, -4]],
  noDecor: (x, z) => x < -93 || x > 103 || jcIn(JC_OPERA, x, z, 0.6) || jcIn(JC_MARKET, x, z, 0.6),
  noWallDecal: (x, z) => (x > 103.5 && z > 1.5) || x > 129.5 || (x < -102 && (Math.abs(z) > 13.5 || x < -129.5)),   // 看不見的護欄、敞開的電車:不貼血跡和封鎖線
  euSkip: (x, z) => x < -93.6 || x > 103 || (z > 33 && z < 35 && x > -54 && x < -34) || (jcIn(JC_OPERA, x, z, 0.45) && x > 32.3) || (jcIn(JC_MARKET, x, z, 0.45) && x > 32.3),
  euHalls: K => jcFronts(K),
  noCity: true, noMount: true,
  theme: { tex: { wall: 'wall_plaster', wall2: 'wall_brick', ground: 'ground_cobble', concrete: 'concrete', crate: 'crate', container: 'container' },
    albedo: { wall: 0.46, wall2: 0.4, concrete: 0.42, ground: 0.36 }, sun: 0xd8dcea, sunI: 0.9, hemi: [0x9fb0c6, 0x54534e, 0.75], fog: 0x7d8894, fogD: 0.0125, sunDir: [0.75, 0.32, -0.35] },
  build: buildJingcheng,
};

// 第十三章:牠的嘴沒了,屍群改用耳朵聽。穿過這座城,要嘛安靜,要嘛等鐘響
const ZM_CHAPTER_13 = {
  map: 'jingcheng', atmos: 'map', cineT: 'sea', near: true, gate: true, shock: true, hot: false, parked: true, bruteAt: 7, ease: 0.82, next: null, tbc: true,
  tag: '第十三章', name: '靜城', start: '北麓城門外', end: ['truck', '末班電車'], win: '鐘聲留在身後',
  route: [['cp', '城門檢疫站'], ['key', '司鐘人的工作桌'], ['duo', '鐘樓絞盤'], ['cp', '中央市場'], ['relay', '歌劇院舞台'], ['show', '舞台留聲機'], ['cp', '站前廣場'], ['switch', '號誌樓']],
  open: [['江予', '（壓低聲音）履帶車沒油了。救援隊說，北岸碼頭有船，從這座城的電車站可以直達。'], ['岑', '小聲一點。塔倒了以後，牠沒有嘴了……牠們現在用耳朵找人。'], ['岑', '蹲著走，用刀。槍聲太多，整座城都會醒。']],
  story: [null,
    { goal: '安靜地穿過城門，到大街左手邊的檢疫站', done: ['城門檢疫站', '牆上貼著《靜城守則》：不敲門、不說話、鐘響的時候才可以哭。', '#ffd9a0'],
      talk: [['岑', '這裡的人比我們早知道。他們不是躲起來，是整座城一起不出聲。'], ['江予', '「鐘響的時候才可以哭」……因為鐘聲會蓋過去。']] },
    { goal: '到教堂前庭，從司鐘人的工作桌拿鐘樓鑰匙', act: '拿走鐘樓鑰匙', done: ['鐘樓鑰匙', '工作日誌：「發條只剩一天。沒有人來幫我轉另一邊。」', '#ffb06a'],
      talk: [['江予', '日誌的最後一頁……「我一個人轉不動。鐘一停，孩子就忍不住了。」'], ['岑', '把鐘修好。鐘響的時候，開槍牠們也聽不見。']] },
    { goal: '到廣場的鐘樓，兩個人一起上緊發條', done: ['鐘又響了', '鐘聲每隔一陣子會響 14 秒。響的時候，槍聲、腳步聲都不會驚動屍群。', '#9fe86a'],
      talk: [['岑', '聽到了嗎……十九天來第一次。'], ['江予', '往東的三道柵門都開了。算好時間，鐘響的時候衝過去。']] },
    { goal: '往東穿過柵門，到中央市場補給', done: ['中央市場', '攤位上的蠟燭還有餘溫。桌上留著一張戲票：「今晚七點，全城都會到。」'],
      talk: [['江予', '全城都會到？'], ['岑', '……他們本來有個計畫。把牠們全部騙進歌劇院，再把鐵幕放下來。戲沒有演成。'], ['江予', '那我們替他們演完。']] },
    { goal: '進歌劇院，把舞台吊桿調到提示簿上的位置', done: ['吊桿就位', '鐵幕的鎖鬆開了。舞台中央擺著一台留聲機，唱片上寫著「掌聲」。', '#a6d8ff'],
      talk: [['岑', '那張唱片錄的是滿場的掌聲。牠們會以為，裡面全是人。'], ['江予', '開演之後從舞台後門出去，千萬別待在觀眾席。']] },
    { goal: '播放留聲機，把全城的屍群引進歌劇院', act: '放下唱針', off: ['鐵幕落下，戲演完了', '掌聲停了 · {next}'],
      talk: [['江予', '牠們來了……整條街都在動！快從後門走！']],
      offTalk: [['岑', '……全城都到了。'], ['江予', '車站的柵門開了。趁現在，走。']] },
    { goal: '到站前廣場補給', done: ['電車總站', '末班車還停在月台上，車門開著。架空線沒有電。'],
      talk: [['江予', '這班車是留給最後一批人的。可是他們沒有等到。'], ['岑', '號誌樓可以送電。三個斷路器要一起合上，它們很舊，撐不久。']] },
    { goal: '到號誌樓，同時合上三個斷路器', done: ['架空線有電了', '電車的燈一節一節亮起來。鐘樓的鐘，也在這時候響了。'],
      talk: [['岑', '電車的馬達很吵。這一次，沒有鐘聲可以蓋過去了。'], ['江予', '那就撐住。上車！']] },
    { goal: '到月台發動末班電車，守到集電弓升起', act: '發動末班電車' },
  ],
  truckTxt: { name: '末班電車', on: ['末班電車發動了!', '集電弓要 {s} 秒才能升到定位 — 沒進歌劇院的全聽見了!'], hold: '集電弓上升中 {s} 秒 — 守住月台!',
    board: '電車可以走了!所有活著的隊友快上車', ready: ['可以發車了!', '走到電車旁邊碰到車門就會上車，或按 E — 30 秒後就發車'], outro: '電車滑進清晨的霧裡。身後的鐘，替這座城又敲了一遍。' },
  cine: ['06:20　北麓。履帶車的油表歸零，前面是一座沒有聲音的城。', '「你們聽。」「……我什麼都沒聽到。」「對。」'],
  intro: '屍群改用耳朵找人。蹲著走、用刀，等鐘聲響起再開槍，把整座城騙進歌劇院。',
};

// ---- 不能走的格子:城牆、房子;城門外與月台那側是看不見的護欄 ----
function jcBlock(x1, z1, w, h, H0) {
  BLOCK_Y = 0; const x2 = x1 + w, z2 = z1 + h, none = () => { BLOCK_Y = -60; return 0.05; };
  const guard = (a, b, c, d, H = 7) => boxes.push({ min: { x: a, y: 0, z: b }, max: { x: c, y: H, z: d }, mat: 'concrete' });
  if (x2 <= -100) { guard(x1, z1, x2, z2, 3); return none(); }
  if (x2 <= -94) return 9;
  if (x1 >= 104 && z1 >= 2) { guard(x1, z1, x2, z2, 1.3); return none(); }
  if (x1 >= 130) { guard(x1, z1, x2, z2, 3); return none(); }
  return H0;
}

function buildJingcheng() {
  BLOCK_Y = 0; ylMats();
  const M = (k, o) => MATS[k] || (MATS[k] = std(o));
  M('ylSteel', { color: 0x77827f, metalness: 0.6, roughness: 0.45 }); M('ylDark', { color: 0x23282a, metalness: 0.4, roughness: 0.7 }); M('ylWood', { color: 0x5b432e, roughness: 0.85 }); M('ylYel', { color: 0xd2a02c, roughness: 0.55, metalness: 0.2 });
  // 石砌:一塊一塊的石頭與灰縫
  if (!MATS.jcStone) {
    const c = makeCanvas(512, 512), g = c.getContext('2d'); g.fillStyle = '#5c574c'; g.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 8; r++) for (let x = -((r % 2) * 48); x < 512; ) { const w = 64 + ((r * 37 + x * 13) & 63), v = 128 + ((r * 53 + x * 29) & 47); g.fillStyle = `rgb(${v},${v - 6},${v - 20})`; g.fillRect(x + 2, r * 64 + 2, w - 4, 60); g.fillStyle = '#ffffff18'; g.fillRect(x + 2, r * 64 + 2, w - 4, 4); g.fillStyle = '#00000026'; g.fillRect(x + 2, r * 64 + 56, w - 4, 6); x += w; }
    for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? '#2a261e1c' : '#fff5dc16'; g.fillRect(srand() * 512, srand() * 512, 1 + srand() * 4, 1 + srand() * 3); }
    const tex = (u, v) => { const t = canvasTex(c, { srgb: true, repeat: true }); t.repeat.set(u, v); return t; };
    MATS.jcStone = std({ color: 0xc8c4b8, roughness: 0.95, map: tex(0.5, 0.5) }); MATS.jcTower = std({ color: 0xb8b4a8, roughness: 0.95, map: tex(8, 5) });
  } M('jcVelvet', { color: 0x6a1218, roughness: 0.95 }); M('jcGreen', { color: 0x2c4438, roughness: 0.55, metalness: 0.35 }); M('jcCanvas', { color: 0xb8b09a, roughness: 1 }); M('jcGold', { color: 0xa88438, roughness: 0.4, metalness: 0.6 }); M('jcSoil', { color: 0x3c3a30, roughness: 1 });
  const warm = MATS.ylWarm || (MATS.ylWarm = new THREE.MeshBasicMaterial({ color: 0xffdca8 }));
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const box = (x, y, z, w, h, d, m) => { const o = new THREE.Mesh(unit, m); o.scale.set(w, h, d); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const cyl = (x, y, z, r0, r1, h, m, seg = 18) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const line = (a, b, r, m = MATS.ylDark) => rod(DECOR, new V3(...a), new V3(...b), r, m);
  const solid = (x1, z1, x2, z2, y, h, m = 'metal') => boxes.push({ min: { x: x1, y, z: z1 }, max: { x: x2, y: y + h, z: z2 }, mat: m });
  const flat = (x, z, w, d, m, y = 0.01, s = 4) => { const p = rfFace(DECOR, x, y, z, w, d, m, w / s, d / s); p.rotation.x = -Math.PI / 2; p.receiveShadow = true; return p; };
  const sign = (x, y, z, ry, title, en, w = 4, bg = '#22302a', bar = '#b8923e') => {
    const mat = rfPaint('jcSign' + title, 768, 180, c => { c.fillStyle = bg; c.fillRect(0, 0, 768, 180); c.strokeStyle = bar; c.lineWidth = 6; c.strokeRect(10, 10, 748, 160); c.fillStyle = '#f3e8cc'; c.font = 'bold 76px serif'; c.fillText(title, 34, 98, 700); c.font = '34px Georgia, serif'; c.fillStyle = '#cbbf9c'; c.fillText(en, 36, 146, 700); }, true);
    const p = rfFace(DECOR, x, y, z, w, w * 180 / 768, mat); p.rotation.y = ry; return p;
  };
  // 煤氣路燈
  const lamp = (x, z) => { cyl(x, 0, z, 0.14, 0.09, 0.5, MATS.jcGreen, 10); cyl(x, 0.5, z, 0.055, 0.045, 3.1, MATS.jcGreen, 8); line([x - 0.3, 3.35, z], [x + 0.3, 3.35, z], 0.025, MATS.jcGreen); cyl(x, 3.6, z, 0.13, 0.2, 0.42, warm, 6); cyl(x, 4.02, z, 0.25, 0.05, 0.22, MATS.jcGreen, 6); solid(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 0, 3.6); };
  const bench = (x, z, ry = 0) => { const a = ry ? 0.25 : 0.9, b = ry ? 0.9 : 0.25; box(x, 0.45, z, a * 2, 0.07, b * 2, MATS.ylWood); box(x + (ry ? 0.24 : 0), 0.75, z + (ry ? 0 : 0.24), ry ? 0.06 : 1.8, 0.4, ry ? 1.8 : 0.06, MATS.ylWood); for (const s of [-0.75, 0.75]) box(x + (ry ? 0 : s), 0.22, z + (ry ? s : 0), 0.08, 0.44, 0.08, MATS.jcGreen); solid(x - a, z - b, x + a, z + b, 0, 0.5, 'crate'); };
  const planter = (x, z, s = 1) => { addBlock(x - s, z - s, x + s, z + s, 0.6, 'concrete'); foliHedge(x - s * 0.7, z, x + s * 0.7, z, 0.45, 0.55); };
  const tent = (x, z, w, d) => { for (const a of [-1, 1]) for (const b of [-1, 1]) line([x + a * w / 2, 0, z + b * d / 2], [x + a * w / 2, 2.3, z + b * d / 2], 0.04, MATS.ylSteel); for (const s of [-1, 1]) { const r = box(x, 2.68, z + s * d * 0.25, w + 0.3, 0.05, d * 0.58, MATS.jcCanvas); r.rotation.x = s * 0.42; } };

  // ===== 城門外:泥地、松樹、城牆 =====
  flat(-118, 0, 36, 144, MATS.ylGrassy, 0.006, 5); flat(-114, 0, 30, 9, MATS.ylSoil, 0.012, 4);
  for (let i = 0; i < 46; i++) { const x = srange(-134, -103), z = (srand() < 0.5 ? -1 : 1) * srange(16, 60); foliTree(x, 0, z, srange(8, 13), 'pine'); } for (let i = 0; i < 26; i++) foliTree(srange(-168, -134), 0, srange(-50, 50), srange(9, 14), 'pine');
  addBlock(-100, -4, -94, 4, 3.4, 'concrete', 5.6);                                                          // 城門上方
  for (const z of [-7.4, 7.4]) { cyl(-98, 0, z, 3.3, 3.0, 12, MATS.jcTower, 28); cyl(-98, 12, z, 3.5, 3.5, 0.9, MATS.jcStone, 20); cyl(-98, 12.9, z, 3.6, 0.1, 5, MATS.euSlate || (MATS.euSlate = std({ color: 0x4c5762, roughness: 0.9 })), 20); solid(-101, z - 3, -95, z + 3, 0, 12, 'concrete'); }
  for (let z = -70; z <= 70; z += 2.2) if (Math.abs(z) > 11) box(-99.6, 9.5, z, 0.8, 1.0, 1.1, MATS.jcStone); for (let z = -3.3; z < 4; z += 2.2) box(-99.7, 9.5, z, 0.7, 1.0, 1.1, MATS.jcStone);
  for (const s of [-1, 1]) { const g = box(-101.6, 2.1, s * 5.2, 3.6, 4.2, 0.16, MATS.ylWood); g.rotation.y = s * 0.25; for (const y of [0.8, 2.1, 3.4]) { const q = box(-101.6, y, s * 5.1, 3.5, 0.12, 0.26, MATS.ylDark); q.rotation.y = s * 0.25; } }   // 敞開的門扇
  sign(-100.1, 7.3, 0, -Math.PI / 2, '靜　城', 'STILLE STADT', 5.4, '#2c2620');
  { const m = rfPaint('jcRules', 420, 300, c => { c.fillStyle = '#d8cfb4'; c.fillRect(0, 0, 420, 300); c.fillStyle = '#2a2018'; c.font = 'bold 40px serif'; c.fillText('靜城守則', 126, 58); c.font = '30px serif'; c.fillText('一、不敲門。', 40, 122); c.fillText('二、不說話。', 40, 176); c.fillText('三、鐘響的時候才可以哭。', 40, 230); c.fillStyle = '#7a2a1e'; c.font = '20px serif'; c.fillText('　　市政廳　公告', 224, 278); }, true); const p = rfFace(DECOR, -85.94, 2.1, -16, 2.4, 1.7, m); p.rotation.y = Math.PI / 2; const q = rfFace(DECOR, -103.5, 1.7, 5.6, 1.9, 1.35, m); q.rotation.y = -Math.PI / 2 - 0.3; line([-103.3, 0, 4.9], [-103.3, 1.2, 4.9], 0.05, MATS.ylWood); line([-103.7, 0, 6.3], [-103.7, 1.2, 6.3], 0.05, MATS.ylWood); }
  solid(-128.2, -10.7, -121.8, -7.3, 0, 2.6, 'metal'); addSandbags(-110, -9, -106, -8.1); addSandbags(-112, 8, -108, 8.9); cratesAt([[-105, -10.6, 1.2], [-103.7, -10.6, 1.1]]); lamp(-103, -5.6);

  // ===== 大街 =====
  for (const [x, z] of [[-90, 4.8], [-78, 4.8], [-66, 4.8], [-46, -4.8], [-38, 4.8], [-60.8, -20], [-60.8, 34], [-55.2, -34], [20, 4.8], [36, -4.8], [46, 4.8], [58, -4.8], [25.2, -30], [25.2, 24], [30.8, 40], [65.2, -20], [65.2, 20], [70.8, 40], [-40, -46.8], [-16, -46.8], [6, -41.2], [40, -46.8], [-44, 50.8], [-20, 45.2], [4, 50.8], [44, 45.2], [80, -10], [80, 10], [102, -20], [102, 20], [92, -40]]) lamp(x, z);
  addCar(-72, 3.6, Math.PI / 2 + 0.05); addCar(-46, 3.4, Math.PI / 2 - 0.12); addCar(-60, 20, 0.08); addCar(-56, -22, Math.PI); addCar(-34, -42, Math.PI / 2 + 0.15); addCar(0, -46, -Math.PI / 2); addCar(-28, 50, Math.PI / 2); addCar(12, 46, -Math.PI / 2 + 0.1); addCar(40, -3.6, Math.PI / 2); addCar(56, 3.6, -Math.PI / 2 + 0.2); addCar(26.4, 14, 0.05); addCar(66, 10, 0.1); addCar(70, -14, Math.PI); addCar(46, 50, Math.PI / 2 + 0.1); addCar(44, -42, -Math.PI / 2);
  cratesAt([[-88, -4.8, 1.1], [-52, 4.6, 1.2], [-55.2, 8.6, 1.1], [-61, -10.6, 1.2], [-61, -9.4, 1.0], [-5, -30, 1.1], [-11, 30, 1.2], [31, -14, 1.1], [25, 36, 1.2], [65.2, 46, 1.2], [65.2, -36, 1.1]]);
  addSandbags(-56, -5.6, -53, -4.7); addSandbags(-42, 3, -39, 3.9); addSandbags(20, -4.6, 23, -3.7); addSandbags(48, 1.6, 52, 2.5); addSandbags(64.6, -7.4, 68, -6.5); addSandbags(56, -46, 59, -45.1);
  // 晾著的白布與封住的窗:守則的城
  for (const [x1, z1, x2, z2, y] of [[-62, -14, -54, -13, 6], [-62, 12, -54, 13, 6.2], [24, -16, 32, -17, 6], [24, 32, 32, 31, 6], [-74, -6, -73, 6, 6.4], [-44, -6, -45, 6, 6.2], [40, -6, 41, 6, 6.2], [64, 26, 72, 25, 6.2], [-12, -32, -4, -33, 6]]) { line([x1, y, z1], [x2, y, z2], 0.012); const L = Math.hypot(x2 - x1, z2 - z1), a = Math.atan2(z2 - z1, x2 - x1); for (let i = 1; i < 5; i++) { const t = i / 5, o = box(x1 + (x2 - x1) * t, y - 0.5, z1 + (z2 - z1) * t, L * 0.13, 0.95, 0.02, MATS.jcCanvas); o.rotation.y = -a; } }

  // ===== 城門檢疫站 =====
  sign(-75, 3.6, -25.94, 0, '城門檢疫站', 'QUARANTÄNE', 5, '#5a2018'); tent(-81, -21, 7, 5); tent(-69, -21, 7, 5); for (const x of [-83, -80, -70, -67]) { box(x, 0.42, -21.6, 0.9, 0.12, 2, MATS.jcCanvas); box(x, 0.2, -21.6, 0.8, 0.3, 1.9, MATS.ylSteel); solid(x - 0.45, -22.6, x + 0.45, -20.6, 0, 0.5, 'crate'); }
  addSandbags(-84, -8.4, -80, -7.5); addSandbags(-70, -8.4, -66, -7.5); cratesAt([[-85, -13, 1.2], [-65.2, -13, 1.2], [-65.2, -14.3, 1.0]]); addPallet(-67, -10); lamp(-84.6, -11);

  // ===== 教堂前庭 =====
  flat(-44, 24, 20, 20, MATS.ylCobble, 0.012, 4); flat(-49.5, 28.5, 7, 8, MATS.ylGrassy, 0.02, 4); for (const [x, z] of [[-52, 31], [-49.5, 31], [-47, 31], [-52, 27.5], [-49.5, 27.5], [-47, 27.5]]) { box(x, 0.5, z, 0.7, 1.0, 0.16, MATS.jcStone); cyl(x, 0.85, z - 0.08, 0.35, 0.35, 0.16, MATS.jcStone, 16).rotation.x = Math.PI / 2; solid(x - 0.35, z - 0.12, x + 0.35, z + 0.12, 0, 1.1, 'concrete'); } foliTree(-52.4, 0, 16, 7.5, 'oak'); solid(-52.7, 15.7, -52.1, 16.3, 0, 3, 'crate'); lamp(-40, 32.6); bench(-41, 15);
  // ===== 鐘樓廣場 =====
  { const [x, z] = JC_TOWER; addBlock(x - 3.5, z - 3.5, x + 3.5, z + 3.5, 12, 'wall2'); addBlock(x - 4.1, z - 4.1, x + 4.1, z + 4.1, 0.35, 'concrete'); flat(-7, 0, 46, 48, MATS.ylCobble, 0.011, 5);
    for (const s of [-1, 1]) { const wx = x + s * 4.05; const w = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 8, 22), MATS.ylDark); w.position.set(wx + s * 0.35, 1.4, z + 1); w.rotation.y = Math.PI / 2; DECOR.add(w); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI; line([wx + s * 0.35, 1.4 - Math.cos(a) * 0.5, z + 1 - Math.sin(a) * 0.5], [wx + s * 0.35, 1.4 + Math.cos(a) * 0.5, z + 1 + Math.sin(a) * 0.5], 0.03); } box(wx, 1.0, z + 1, 0.5, 1.5, 0.5, MATS.jcGreen); solid(wx - 0.3, z + 0.7, wx + 0.3, z + 1.3, 0, 1.8); } }
  for (const [x, z] of [[-24, -18], [10, -18], [-24, 18], [10, 18]]) planter(x, z, 1.3); fountain(5, 0); for (const [x, z] of [[-18, -21], [2, -21], [-18, 21], [2, 21]]) bench(x, z); for (const [x, z] of [[-27, -8], [13, 8], [-27, 9], [13, -10]]) lamp(x, z);
  for (const [x, z, c] of [[-20, -11, 'jcVelvet'], [-15, -13, 'jcGreen'], [3, 11, 'jcVelvet'], [-19, 11, 'jcGreen']]) { addBlock(x - 1.3, z - 0.55, x + 1.3, z + 0.55, 0.9, 'crate'); for (const e of [-1.25, 1.25]) line([x + e, 0, z], [x + e, 2.3, z], 0.035, MATS.ylWood); box(x, 2.35, z, 3, 0.06, 2, MATS[c]).rotation.x = 0.14; }

  // ===== 歌劇院 (室內) =====
  {
    const [x1, z1, x2, z2] = JC_OPERA; addBlock(x1, z1, x1 + 0.5, -26, 9, 'wall'); addBlock(x1, -20, x1 + 0.5, z2, 9, 'wall'); addBlock(x1, -26, x1 + 0.5, -20, 5.4, 'wall', 3.6); addBlock(52, z1 - 0.5, 56, z1, 6, 'wall', 3); slab(x1, z1 - 0.5, x2 + 0.4, z2 + 0.4, 9.4, 0.4);
    flat(46, -23, 27.4, 21.6, rfPaint('jcCarpet', 256, 256, c => { c.fillStyle = '#4c1218'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 5000; i++) { c.fillStyle = i % 2 ? '#7a222a30' : '#1c060930'; c.fillRect(srand() * 256, srand() * 256, 2, 2); } c.strokeStyle = '#9a743455'; c.lineWidth = 3; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(64 + (k & 1) * 128, 64 + (k >> 1) * 128, 40, 0, TAU); c.stroke(); } }, false, { roughness: 1 }), 0.02, 4);
    addBlock(50.5, -33.4, x2, -12.6, 0.36, 'crate'); flat(55.3, -23, 9.4, 20.6, MATS.ydWood || MATS.ylWood, 0.375, 3);
    for (const x of [38, 42, 46]) for (const [a, b] of [[-31, -25.4], [-20.6, -15]]) { addBlock(x - 0.42, a, x + 0.3, b, 0.46, 'crate'); box(x - 0.36, 0.78, (a + b) / 2, 0.14, 0.72, b - a, MATS.jcVelvet); box(x + 0.02, 0.48, (a + b) / 2, 0.62, 0.1, b - a, MATS.jcVelvet); for (let z = a; z <= b + 0.1; z += 0.7) box(x, 0.62, z, 0.6, 0.06, 0.06, MATS.jcGold); boxes[boxes.length - 1].max.y = 1.12; }
    // 內牆:深色護牆板、金線、織錦;天花板:奶油色石膏與方格
    const damask = rfPaint('jcDamask', 256, 256, c => { c.fillStyle = '#6a2622'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#8c4a34'; c.lineWidth = 3; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const X = i * 64 + 32 + (j % 2) * 32, Y = j * 64 + 32; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(X + s * 9, Y, 9, 22, s * 0.35, 0, TAU); c.stroke(); } c.beginPath(); c.arc(X, Y - 24, 5, 0, TAU); c.stroke(); } }, false, { roughness: 0.95 });
    const plast = rfPaint('jcCeil', 256, 256, c => { c.fillStyle = '#b8a888'; c.fillRect(0, 0, 256, 256); for (const [o, k] of [[8, '#7e6c4c'], [16, '#d6c8a6'], [40, '#94815c']]) { c.strokeStyle = k; c.lineWidth = 5; c.strokeRect(o, o, 256 - o * 2, 256 - o * 2); } c.strokeStyle = '#a4863e'; c.beginPath(); c.arc(128, 128, 46, 0, TAU); c.stroke(); }, false, { roughness: 0.95 });
    for (const [z, r] of [[-33.94, 0], [-12.06, Math.PI]]) { const p = rfFace(DECOR, 46, 5.4, z, 27.5, 7.2, damask, 8, 2.1); p.rotation.y = r; p.receiveShadow = true; box(46, 0.9, z, 27.5, 1.8, 0.1, MATS.ylWood); box(46, 1.84, z, 27.5, 0.08, 0.16, MATS.jcGold); box(46, 8.9, z, 27.5, 0.3, 0.3, MATS.jcGold); }
    { const p = rfFace(DECOR, 46, 8.97, -23, 27.4, 21.8, plast, 7, 5.5); p.rotation.x = Math.PI / 2; }
    // 舞台框、紅幕、包廂
    for (const z of [-32.6, -13.4]) { box(51, 4.6, z, 0.9, 9, 1.4, MATS.jcGold); solid(50.5, z - 0.7, 51.5, z + 0.7, 0, 9); for (let i = 0; i < 6; i++) box(51.9 + (i % 2) * 0.12, 4.4, z + (z < -23 ? 1 : -1) * (0.6 + i * 0.32), 0.3, 8, 0.34, MATS.jcVelvet); } box(51, 8.4, -23, 0.9, 1.6, 20, MATS.jcGold); for (let i = 0; i < 26; i++) box(51.6 + (i % 2) * 0.1, 7.2, -32 + i * 0.72, 0.24, 1.7 + Math.sin(i * 0.8) * 0.3, 0.68, MATS.jcVelvet); for (let i = 0; i < 30; i++) if (Math.abs(-32.6 + i * 0.68 + 23) > 0.1) box(59.55 + (i % 2) * 0.12, 4.3, -32.8 + i * 0.68, 0.24, 8.2, 0.62, MATS.jcVelvet);
    for (const z of [-33.2, -12.8]) { box(41, 4.3, z, 17, 0.25, 1.5, MATS.jcGold); box(41, 4.85, z + (z < -23 ? 0.7 : -0.7), 17, 0.9, 0.12, MATS.jcVelvet); for (let x = 34; x < 50; x += 3.4) cyl(x, 0, z + (z < -23 ? 0.5 : -0.5), 0.13, 0.11, 4.2, MATS.jcGold, 12); }
    cyl(42, 6.6, -23, 1.5, 1.7, 0.14, MATS.jcGold, 24); line([42, 6.7, -23], [42, 9, -23], 0.03); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; cyl(42 + Math.cos(a) * 1.55, 6.75, -23 + Math.sin(a) * 1.55, 0.05, 0.03, 0.26, warm, 6); }
    pointLights([[41, 6, -23]], 0xffc890, 1.5, 22); pointLights([[55, 5, -23]], 0xffb878, 1.4, 15); solid(52, -37.6, 52.3, -36.4, 0, 1, 'crate'); sign(54, 3.5, -40.06, Math.PI, '後台入口', 'BÜHNENEINGANG', 2.6);
  }
  // ===== 中央市場 (室內) =====
  {
    const [x1, z1, x2, z2] = JC_MARKET; addBlock(x1, z1, x1 + 0.5, 20, 6, 'wall2'); addBlock(x1, 28, x1 + 0.5, z2, 6, 'wall2'); addBlock(x1, 20, x1 + 0.5, 28, 2.2, 'wall2', 3.8); slab(x1, z1 - 0.4, x2 + 0.4, z2 + 0.4, 6.4, 0.4);
    for (const x of [40, 50]) for (const z of [18, 30]) { cyl(x, 0, z, 0.2, 0.16, 6, MATS.jcGreen, 12); solid(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0, 6); } for (const z of [18, 30]) box(45, 5.7, z, 25, 0.3, 0.2, MATS.jcGreen); for (const x of [36, 40, 45, 50, 55]) box(x, 5.9, 24, 0.14, 0.24, 23, MATS.jcGreen);
    for (const [x, z, c] of [[37, 14.4, 'jcVelvet'], [43, 14.4, 'jcGreen'], [49, 14.4, 'jcVelvet'], [37, 33.6, 'jcGreen'], [43, 33.6, 'jcVelvet'], [49, 33.6, 'jcGreen'], [55, 22, 'jcVelvet']]) { const r = x === 55, w = r ? 0.7 : 1.9, d = r ? 1.9 : 0.7; addBlock(x - w, z - d, x + w, z + d, 0.92, 'crate'); box(x, 2.7, z, w * 2 + 0.7, 0.06, d * 2 + 0.9, MATS[c]).rotation.x = r ? 0 : 0.12; for (const a of [-1, 1]) line([x + a * w, 0, z + d], [x + a * w, 2.7, z + d], 0.035, MATS.ylWood); for (let i = 0; i < 7; i++) cyl(x - w + 0.3 + (r ? i % 2 * 0.7 : i * 0.55), 0.92, z + (r ? -1.5 + i * 0.45 : (i % 2 - 0.5) * 0.7), 0.16, 0.19, 0.22, [MATS.ylYel, MATS.jcVelvet, MATS.jcCanvas][i % 3], 10); }
    pointLights([[39, 4.6, 24], [51, 4.6, 24]], 0xffd8a0, 1.4, 17); cratesAt([[56.6, 34.4, 1.2], [56.6, 13.4, 1.2], [55.3, 13.4, 1.0]]);
  }
  // ===== 鐵道街、站前廣場 =====
  for (const [x1, x2] of [[72, 78]]) { for (const z of [-6.6, 6.6]) cyl(75, 0, z, 0.35, 0.3, 4.6, MATS.jcStone, 12); sign(72.9, 4.9, 0, -Math.PI / 2, '電車總站', 'STRASSENBAHNHOF', 6, '#1d3a2c'); box(73.2, 4.9, 0, 0.3, 1.8, 13, MATS.jcGreen); }
  flat(91, 0, 26, 48, MATS.ylCobble, 0.011, 5); fountain(91, 0); for (const [x, z] of [[84, 18], [98, 18], [84, -18]]) planter(x, z, 1.2); for (const [x, z] of [[86, 6], [96, 6], [86, -7], [96, -7]]) bench(x, z); addCar(100, 12, 0.1); addCar(82, -14, -0.2);
  addSandbags(97, 8.6, 101, 9.5); addSandbags(100, -9, 103, -8.1); addSandbags(80, 14, 83, 14.9); cratesAt([[103, 15, 1.2], [103, 16.3, 1.1], [79.4, -20, 1.2]]);
  { const t = ckTram(92, 21.4, 13, 1, { ry: 0, pan: 0 }); void t; solid(85.4, 19.9, 98.6, 22.9, 0, 3.3); for (const z of [20.7, 22.1]) box(92, 0.03, z, 24, 0.05, 0.08, MATS.ylSteel); }   // 停駛的電車
  // 號誌樓
  { addBlock(84, -42, 98, -38.6, 5.4, 'wall2'); addBlock(87, -41, 95, -38.7, 3.2, 'wall', 5.4); for (let i = 0; i < 6; i++) box(87.8 + i * 1.3, 7.1, -38.62, 1.1, 1.5, 0.08, warm); box(91, 8.8, -39.8, 9.4, 0.3, 3.8, MATS.jcGreen); sign(91, 4.4, -38.54, 0, '號誌樓', 'STELLWERK', 3.4, '#1d3a2c'); pointLights([[91, 5, -34]], 0xffdca8, 1.5, 18); addSandbags(86, -30, 89, -29.1); cratesAt([[97, -26, 1.2], [85, -36.4, 1.1]]); }
  // ===== 月台:鐵柱雨棚、軌道、架空線 =====
  {
    flat(117, -5, 26, 14, MATS.concrete, 0.014, 5); box(117, 0.05, 1.85, 26, 0.12, 0.3, MATS.ylYel);
    for (const x of [106, 113, 120, 127]) { cyl(x, 0, -6, 0.13, 0.1, 4.4, MATS.jcGreen, 12); solid(x - 0.15, -6.15, x + 0.15, -5.85, 0, 4.4); line([x, 3.4, -6], [x, 4.4, -2.6], 0.05, MATS.jcGreen); line([x, 3.4, -6], [x, 4.4, -9.4], 0.05, MATS.jcGreen); } { const r = box(117, 4.55, -6, 25, 0.12, 8.6, MATS.jcGreen); r.rotation.x = 0.03; } for (const x of [109.5, 116.5, 123.5]) cyl(x, 3.75, -6, 0.2, 0.2, 0.1, warm, 12);
    sign(116.6, 3.5, -1.72, 0, '往　北岸碼頭', 'NORDHAFEN', 4.6, '#1d3a2c'); for (const x of [115, 118.2]) line([x, 3.9, -1.76], [x, 4.4, -2.4], 0.02); for (const x of [109, 125]) bench(x, -8.6); cratesAt([[128.8, -10.6, 1.2], [105.4, -11, 1.1]]);
    const tz = JC_END[1] + JC_TZ; flat(136, 14, 66, 17, MATS.ylCobble, 0.012, 4); flat(152, -6, 44, 15.2, MATS.ylGrassy, 0.011, 5); flat(134, tz, 72, 5, MATS.ylSoil, 0.016, 4); for (const s of [-0.72, 0.72]) box(134, 0.07, tz + s, 72, 0.1, 0.08, MATS.ylSteel); for (let x = 99; x < 169; x += 1.1) box(x, 0.03, tz, 0.26, 0.07, 2.4, MATS.ylWood);
    for (const x of [104, 122, 140, 158]) { cyl(x, 0, tz + 3, 0.12, 0.09, 6.4, MATS.jcGreen, 10); line([x, 6.1, tz + 3], [x, 6.1, tz - 0.3], 0.03); } line([99, 5.6, tz], [170, 5.6, tz], 0.018); pointLights([[116, 4, -3]], 0xffe0b0, 1.6, 18);
    solid(JC_END[0] - 6.1, tz - 1.25, JC_END[0] + 6.1, tz + 1.25, 0, 1.2); solid(JC_END[0] - 6.1, tz - 1.3, JC_END[0] + 6.1, tz + 1.3, 3.0, 0.3);   // 末班電車 (模型在 hush.js):兩側是空的,打得出去
    for (let i = 0; i < 5; i++) euFar(112 + i * 14, 21 + (i % 2) * 2, 12, 11, 8 + (i * 7 % 4), i % 2);
  }
  // 遠處的屋頂、尖塔
  for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, x = -88 + (i >> 1) * 15 + srange(-3, 3); euFar(x, s * srange(80, 94), srange(10, 15), srange(9, 14), srange(9, 14), srand() < 0.3); } for (let i = 0; i < 9; i++) euFar(srange(172, 190), -70 + i * 17, 12, 12, srange(9, 13), i % 3 === 0); euFarSpire(40, 96); euFarSpire(-60, -98); euFarSpire(182, -30);
}

// 用歐式立面 (europe.js) 裝飾特別的建築:教堂、鐘樓、歌劇院、市場
function jcFronts(K) {
  const { hall, face, skin, triS, vRoof, spire, win, roseW, clockF, vee, pedi, label } = K;
  euChurch(face(-44, 34, 0, -1), { skin, triS, vRoof, spire, win, roseW, clockF, vee });
  // 鐘樓:四面鐘、鐘室的拱窗、尖頂
  const [tx, tz] = JC_TOWER, st = 0xd8c8a6, tm = 0xf1e9d6;
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([nx, nz], i) => {
    const F = face(tx + nx * 3.52, tz + nz * 3.52, nx, nz);
    if (!i) { F.put(skin('stone'), 0, 15.5, -3.52, 7.12, 31, 7.12, 1, st); F.put(spire(), 0, 39, -3.52, 8.2, 16, 8.2, 1, 0x4f5a66); F.tr(0, 47.6, -3.52, 0.14, 2, 0.14, 0xb8923e); for (const y of [4.6, 12, 19, 24, 30.8]) { F.tr(0, y, -3.52, 7.6, 0.3, 7.6, tm); F.tr(0, y - 0.26, -3.52, 7.4, 0.2, 7.4, tm, 0.9); } }
    for (const s of [-1, 1]) F.tr(s * 3.2, 15.5, 0.06, 0.7, 31, 0.24, st, 0.94);
    F.put(clockF(), 0, 21.5, 0.09, 3.6, 3.6, 1, 1.15); for (let q = 0; q < 28; q++) { const a = q / 28 * TAU; F.tr(Math.cos(a) * 1.92, 21.5 + Math.sin(a) * 1.92, 0.1, 0.42, 0.42, 0.2, tm, 0.95); }
    for (const s of [-1, 1]) F.window('arch', s * 1.35, 27.2, 1.5, 4.4, { trim: tm }); F.window('arch', 0, 15.4, 1.2, 3.2, { trim: tm }); F.window('arch', 0, 8.4, 1.2, 3.2, { trim: tm }); if (nz) F.arcDoor(0, 1.8, 3.2, tm, 0.36);
  });
  // 歌劇院正面:列柱、三角楣
  {
    const F = hall('-x', 32, -34, -12, 9, [[-26, -20, 0, 3.6]], { kind: 'stone', wall: 0xe6d6b4, trim: 0xf3eee2 }), L = F.L;
    for (const p of [-33, -30, -27, -19, -16, -13]) { F.tr(L(p), 4.6, 0.3, 0.7, 8.2, 0.5, 0xf3eee2); F.tr(L(p), 8.8, 0.34, 1.0, 0.4, 0.66, 0xf3eee2); F.tr(L(p), 0.3, 0.34, 1.0, 0.6, 0.66, 0xe8e0cc); }
    F.tr(L(-23), 9.3, 0.4, 22.6, 0.6, 0.9, 0xf3eee2); F.put(pedi(), L(-23), 9.6, 0.2, 16, 3.6, 0.8, 1, 0xf3eee2); F.bm(L(-23), 4.5, 0.4, 7.4, 1.0, 0.2, 0x5a1418); F.put(label('opera', 'OPERNHAUS', '#5a1418', '#e6c87c'), L(-23), 4.5, 0.52, 7.1, 0.86, 1, 1);
    for (const p of [-31.5, -28.5, -17.5, -14.5]) { F.window('arch', L(p), 2.4, 1.1, 2.6, { trim: 0xf3eee2 }); F.window('french', L(p), 6.6, 1.1, 2, { trim: 0xf3eee2, head: 'pedi' }); } for (const p of [-24.5, -21.5]) F.window('french', L(p), 6.9, 1.1, 2, { trim: 0xf3eee2, head: 'pedi' });
  }
  {
    const F = hall('-x', 32, 12, 36, 6, [[20, 28, 0, 3.8]], { kind: 'brick', wall: 0xd9a48c, trim: 0xefe6d2 }), L = F.L; F.bm(L(24), 4.7, 0.2, 8, 0.9, 0.2, 0x1f4a38); F.put(label('mkt', 'MARKTHALLE', '#1f4a38', '#e6c87c'), L(24), 4.7, 0.32, 7.7, 0.78, 1, 1);
    for (const p of [13.8, 17, 31, 34.2]) F.window('arch', L(p), 2.5, 1.3, 2.8, { trim: 0xefe6d2 });
  }
}
