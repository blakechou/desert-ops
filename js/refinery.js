'use strict';
// ======================================================================
//  霧港煉油廠 (屍潮求生第八章專用,204 × 140 m,七個分區)
//   0 迫降坪 → 1 油槽區 → 2 控制大樓 → 3 泵送場 → 4 蒸餾塔區 → 5 廣播塔 → 6 北側起降坪
//  區與區之間只有一條通道,都有閘門;解完那一區的合作謎題才會打開
// ======================================================================
const RF_TANKS = [[-87, -8, 8], [-61, -11, 8], [-88, 22, 9], [-61, 20, 9], [-88, 50, 9], [-60, 49, 8.5]];
const RF_FLARE = [60, 58];
MAPDEFS.refinery = {
  name: '最後一次廣播', sub: '霧港煉油廠', zmOnly: true, navStep: 2,
  walk: [
    [-102, -70, -50, -32],   // 0 迫降坪 (南側碼頭)
    [-82, -32, -74, -26],    // 一號門
    [-102, -26, -34, 66],    // 1 油槽區
    [-34, -2, -26, 6],       // 坍塌管架
    [-26, -30, 30, 14],      // 2 控制大樓 (室內)
    [30, -26, 38, -18],      // 配壓聯鎖門
    [38, -70, 102, -8],      // 3 泵送場
    [78, -8, 86, -2],        // 泵送場 → 蒸餾塔區
    [38, -2, 102, 66],       // 4 蒸餾塔區
    [30, 44, 38, 52],        // 廣播塔防爆門
    [2, 24, 30, 66],         // 5 廣播塔
    [-6, 44, 2, 52],         // 廣播塔 → 起降坪
    [-30, 22, -6, 66],       // 6 北側起降坪
  ],
  layout: { x0: -106, z0: -74, w: 212, h: 144 }, bounds: { minX: -106, maxX: 106, minZ: -74, maxZ: 70 },
  blockH: (x1, z1, w, h) => (z1 < -70 ? 1.1 : x1 < -101 || x1 + w > 102.5 || z1 + h > 66.5 ? 5 : 6.5),
  sites: { A: { x1: -80, z1: -20, x2: -70, z2: 20, plant: [-74, 6] }, B: { x1: 40, z1: -60, x2: 90, z2: -20, plant: [72, -40] } },
  spawn: { T: { x: -90, z: -58 }, CT: { x: -18, z: 44 } }, hostages: [], hostageRoom: [-90, -58], rescue: { x: -18, z: 44, r: 8 },
  pts: { tsp: [-84, -58], ctsp: [-18, 44], A: [-74, 6], B: [72, -40] },
  zmRoute: [[-84, -58], [-58, -56], [-78, -38], [-74, 6], [-37, 2], [-16, -8], [4, -12], [72, -38], [92, 30], [56, 34], [22, 50], [14, 44]],
  zmHeli: [-18, 40],
  zmCoop: {
    duo: [[-90, -36], [-66, -36]],
    relay: [[-20, -24], [24, -24], [24, 8], [-4, 8]],
    sync: [[48, -58], [94, -58], [60, -16]],
    sever: [[6, 28], [26, 28], [6, 62], [26, 62]],
  },
  zmBlast: [[-32.2, 0], [-32.2, 2], [-32.2, 4]],
  zmGates: [
    { r: [-82, -29.4, -74, -28.6, 5], at: 2 }, { r: [-31, -2, -29, 6, 4.6], at: 4, rubble: 1 }, { r: [33.6, -26, 34.4, -18, 4.4], at: 6 },
    { r: [78, -5.4, 86, -4.6, 5], at: 7 }, { r: [33.6, 44, 34.4, 52, 4.6], at: 9 }, { r: [-2.4, 44, -1.6, 52, 4.6], at: 11 },
  ],
  zmZone: rfZone, zmLocked: (x, z) => rfZone(x, z) !== zmZoneOpen(),
  // 會爆炸的油桶 (成堆放在屍潮會經過的地方,離補給點有段距離)
  zmBarrels: [
    [-70, -62], [-69, -61], [-54, -40], [-98, -38], [-74, -18], [-73, -17], [-99, -22], [-73, 34], [-72, 35], [-73, 36.2], [-46, -18], [-45, 30], [-44, 31], [-74, 60], [-46, 60], [-47, 61], [-38, 16],
    [28, -2], [44, -30], [45, -31], [70, -64], [71, -63], [98, -36], [97, -37], [98, -38], [84, -14], [56, -44],
    [44, 4], [72, 8], [73, 9], [98, 12], [98, 52], [97, 53], [76, 60], [44, 62], [45, 61], [70, 40], [5, 40], [28, 40], [-10, 26], [-9, 27], [-28, 60], [-27, 61],
  ],
  // 走近就會聽到 / 看到的線索:補齊前因後果
  zmLore: [
    { p: [-74, -20], t: [['廣播', '「霧港煉油廠已淨空，歡迎避難民眾進入。」'], ['江予', '別理它。廠區的喇叭全接在同一個系統上。']] },
    { p: [-60, 4], t: [['江予', '油槽旁那些紅桶還是滿的。子彈打得爆，別站太近，也別浪費，留給成群的傢伙。']] },
    { p: [-46, 46], r: 7, t: [['廣播', '「你們是第一批。你們本來就不該醒過來。」'], ['你', '……第一批什麼？它知道我們是誰。']] },
    { p: [0, -24], t: [['林澈', '（錄音）我是值班工程師林澈。如果你聽得到這段，表示控制大樓還有電。照白板上的順序做。']] },
    { p: [44, -24], t: [['江予', '我看到燃油管了，從泵送場一路接到我這邊。三座泵要一起轉，壓力才夠。']] },
    { p: [82, 6], t: [['外國電台', '「……any station, any station……this is……」'], ['你', '等等，那是什麼？那不是它的聲音！'], ['江予', '是外國的電台！有人在外海呼叫！可是廣播把頻道蓋掉了，他們聽不見我們。'], ['江予', '把塔裡的廣播關掉。用那座塔，我們就能喊到海的另一邊。']] },
    { p: [26, 48], r: 6, t: [['廣播', '「別剪。我們還在裡面。」'], ['江予', '那是你們的聲音……可是你們就在我的望遠鏡裡。動手吧。']] },
  ],
  zmCinePan: [[-56, 11, -57], [-70, 4.5, -47], [-92, 2, -47], [-84, 4, -78]],
  noDecor: () => true, noCity: true,
  theme: { tex: { wall: 'concrete', wall2: 'wall_metal', ground: 'ground_asphalt', concrete: 'concrete', crate: 'crate', container: 'container' },
    albedo: { wall: 0.5, wall2: 0.49, concrete: 0.49, ground: 0.41 }, sun: 0xffb171, sunI: 2.1,
    hemi: [0xc3d6ec, 0x887c71, 0.94], fog: 0xb6a69a, fogD: 0.0056, sunDir: [0.6, 0.205, -0.8],
    sky: { zen: [0.13, 0.22, 0.32], hor: [0.81, 0.58, 0.42], gnd: [0.29, 0.29, 0.3], glow: [1, 0.47, 0.16], glowI: 1.08,
      cld: [0.29, 0.32, 0.36], cldLit: [0.98, 0.57, 0.32], cldK: 0.96 } },
  build: buildRefinery,
};
function rfZone(x, z) {
  if (x < -30) return z < -29 ? 0 : 1;
  if (z < 18) return x < 34 ? 2 : z < -5 ? 3 : 4;
  return x > 34 ? 4 : x > -2 ? 5 : 6;
}

// 第八章:感染者之外的另一條線 — 有人把會模仿聲音的東西接上了廣播
const ZM_CHAPTER_8 = {
  map: 'refinery', wear: [['oil', 6], ['oil2', 5], ['fire', 3], ['docker', 1]], atmos: 'map', cineT: 'sea', near: true, gate: true, shock: true, next: '9',
  prev: '疫情爆發的前一天，一箱冷藏貨送到了營區，收件人是你們的手環編號。有人早就知道會發生什麼事。你們替站長辦完退房，把渡輪開向岸邊唯一的火光，撞進煉油廠的碼頭。',
  tag: '第八章', name: '最後一次廣播', start: '撞毀的碼頭', end: ['heli', '北側起降坪'], win: '海的另一邊有人回答了',
  route: [['cp', '門衛哨站'], ['duo', '一號大門'], ['radio', '槽區調度台'], ['blast', '坍塌管架'], ['cp', '控制大樓'], ['relay', '配壓控制室'], ['sync', '航空燃油泵送場'], ['key', '工程師值班室'], ['alarm', '火炬控制台'], ['cp', '廣播塔基座'], ['sever', '饋線機櫃區']],
  open: [['江予', '好，你們每個人的嘴巴都有在動。我相信你們是活的。'], ['江予', '我叫江予，救難隊的飛行員。直升機在這裡，油箱是空的，我被困了十天。'], ['江予', '廠裡還有航空燃油。你們有人手，我有直升機。幫我把油接過來，我帶你們走。'], ['江予', '無線電給你們一支。先去門衛哨站，看看這裡出了什麼事。']],
  story: [null,
    { goal: '沿碼頭往東，到門衛哨站查看交班簿', done: ['門衛哨站　06:38', '交班簿：「第一天 02:13，廣播自己響了。夜班聽見家人在門外，就把門打開了。」'],
      talk: [['江予', '所以後來他們把大門改成兩把鑰匙同時轉才會開。一個人被騙，門也不會開。'], ['江予', '鑰匙還插在門兩側。你們分兩邊站。']] },
    { goal: '分站一號大門兩側，同時轉住鑰匙', done: ['一號大門打開了', '油槽區的電話在響。線路的另一頭就是廣播系統。'], talk: [['江予', '電話在油槽中間的調度台。接起來，我從這邊追訊號。']] },
    { goal: '穿過油槽區，到調度台接起電話', act: '接起調度台電話', done: ['「這裡是第七營區，請回來。」', '話筒裡是軍醫的聲音。訊號來自廠區北邊的廣播塔。', '#a6d8ff'],
      talk: [['你', '軍醫……連他也被學走了。'], ['江予', '我追到了，就在廠區北邊的塔。整個海岸聽到的假話，全是從那裡播出去的。'], ['江予', '往控制大樓的路被管架壓住了。找三桶沒用完的油，堆到管架前面炸開它。']] },
    { goal: '分頭搬三桶油到坍塌管架，退後開槍引爆', done: ['管架炸開了', '爆炸聲會把牠們引過來。快進控制大樓！', '#ffb06a'] },
    { goal: '進入控制大樓，在大廳補給', done: ['控制大樓　07:02', '白板上寫著關機順序：「一、配壓　二、送油　三、洩壓　四、斷訊」'],
      talk: [['林澈', '（錄音）這裡的門全是防爆門。管線壓力只要不正常，就會自己鎖死，不讓人走進會爆炸的地方。'], ['林澈', '（錄音）壓力表在西南角，閥門在另外三個角落。一定要有人讀、有人轉，還要有人喊。']] },
    { goal: '一人讀壓力表、其他人轉閥門，調到目標壓力', done: ['管線壓力正常', '配壓聯鎖門開了。接下來把燃油送到直升機那邊。'], talk: [['江予', '壓力表動了！再來是泵。三座都要轉，中途別停。']] },
    { goal: '在泵送場同時顧住三座泵浦，把燃油送出去', done: ['燃油送達　07:19', '通往蒸餾塔區的門開了。'],
      talk: [['江予', '十天了，油表第一次動！我先把直升機移到廠區北側，就在廣播塔後面。'], ['江予', '塔門鎖著，需要值班工程師的工作證。值班室在蒸餾塔東側。']] },
    { goal: '穿過蒸餾塔區，到值班室找工程師的工作證', act: '拿起林澈的工作證', done: ['林澈的紀錄　第一天 02:13', '「我把海生館的水聽器接進緊急廣播，想找出海底避難所的求救聲。牠學會了。」', '#ffd27a'],
      talk: [['林澈', '（錄音）牠現在會用任何人的聲音說話。拔插頭沒有用，塔上有火炬發電機供電。'], ['林澈', '（錄音）先點燃火炬，把管線裡的餘氣燒完，塔門才會解鎖。然後照順序剪斷四條饋線。順序錯了，備援會接回去。'], ['江予', '火炬控制台在值班室西邊。那一燒，整座廠都會知道你們在哪裡。']] },
    { goal: '到火炬控制台洩壓，守到餘氣燒完', act: '點燃火炬洩壓', on: ['火炬點燃了', '整座廠都亮了！守住控制台 {s} 秒，善用附近的油桶！'], off: ['餘氣燒完了', '廣播塔的防爆門解鎖了。往西進塔。'],
      offTalk: [['外國電台', '「……fire on the coast……anyone alive……」'], ['江予', '他們看到火了！他們在問有沒有人活著！快去把廣播關掉！']] },
    { goal: '穿過防爆門，進入廣播塔基座補給', done: ['廣播塔　07:41', '喇叭裡所有人同時在說話。四個配線箱分在塔的四個角落。'] },
    { goal: '分站四個配線箱，互報線索，依序剪斷饋線', done: ['07:52　廣播停了', '十九天以來，整座海岸第一次安靜下來。', '#a6d8ff'],
      talk: [['江予', '頻道空出來了！換你們說話，用自己的聲音！'], ['你', '這裡是霧港煉油廠。我們還活著。有人聽到嗎？'], ['外國電台', '「……」'], ['長汐艦', '「這裡是多國救援艦隊，長汐艦。你們是真人嗎？」'], ['你', '是真人。我們是第七營區的人，手環編號……'], ['江予', '他們聽到了！先上飛機再說！我在塔後面的起降坪上空，點信號彈！']] },
    { goal: '到北側起降坪點燃信號彈，守到直升機降落', act: '點燃信號彈' },
  ],
  heliOut: '直升機飛過熄滅的廣播塔。外海的晨霧裡，有一整排船燈亮著。',
  cine: ['06:31　霧港號撞進煉油廠的碼頭。', '「不要動。一個一個說話，讓我看到你們的嘴巴。」'],
  intro: '先到門衛哨站查看交班簿。每一區的門都要合作才能打開。',
  epi: ['08:00　海平線上，十二艘掛著不同國旗的船慢慢轉向。這是你們醒來以後，第一次有人回答。', '「報上手環編號。」你們一個一個唸完，對面安靜了很久。', '長汐艦：「……這份名單，我們十九天前就收到了。上面寫著，全員死亡。」', '「不要靠近艦隊。往北二十海里，鷺嶼有一座檢疫站。我們要先驗你們的血。」', '<span style="color:#e8c48a">第一部　完</span>'],
};

function buildRefinery() {
  // buildFar runs after def.build(). Its mountain pass is independent of noCity.
  MAPDEFS.refinery.noMount = true;
  rfWreckShip();
  const M = (k, o) => MATS[k] || (MATS[k] = std(o));
  M('rfTank', { color: 0xc9c6ba, metalness: 0.25, roughness: 0.55 }); M('rfRust', { color: 0x7d4a30, metalness: 0.3, roughness: 0.8 }); M('rfPipe', { color: 0x8d979b, metalness: 0.6, roughness: 0.42 });
  M('rfYel', { color: 0xd0962a, metalness: 0.25, roughness: 0.55 }); M('rfGrn', { color: 0x3d6658, metalness: 0.35, roughness: 0.6 }); M('rfDark', { color: 0x23292c, metalness: 0.4, roughness: 0.65 });
  M('rfWht', { color: 0xd8d6cd, roughness: 0.7 }); M('rfRed', { color: 0xa83526, metalness: 0.3, roughness: 0.55 });
  const glow = (k, c) => MATS[k] || (MATS[k] = new THREE.MeshBasicMaterial({ color: c }));
  const warm = glow('rfWarm', 0xffdca8), cyan = glow('rfCyan', 0x70dcff), red = glow('rfLamp', 0xff3a20);
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const box = (x, y, z, w, h, d, m) => {
    const mesh = new THREE.Mesh(unit, m);
    mesh.scale.set(w, h, d); mesh.position.set(x, y, z); DECOR.add(mesh); return mesh;
  };
  const line = (a, b, r, m = MATS.rfPipe) => rod(DECOR, new V3(...a), new V3(...b), r, m);
  const cyl = (x, y, z, r0, r1, h, m, seg = 28) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const solid = (x1, z1, x2, z2, h, m = 'metal') => boxes.push({ min: { x: x1, y: 0, z: z1 }, max: { x: x2, y: h, z: z2 }, mat: m });
  const round = (x, z, r, h) => { for (const [a, b] of [[1, 0.38], [0.92, 0.6], [0.75, 0.75], [0.6, 0.92], [0.38, 1]]) solid(x - r * a, z - r * b, x + r * a, z + r * b, h); };
  const sign = (x, y, z, ry, title, en, w = 4, bg = '#14262c') => {
    const mat = rfPaint('rfSign' + title, 768, 180, c => {
      c.fillStyle = bg; c.fillRect(0, 0, 768, 180); c.fillStyle = '#e0962a'; c.fillRect(0, 0, 18, 180);
      c.fillStyle = '#fff3dc'; c.font = 'bold 74px sans-serif'; c.fillText(title, 44, 92, 700);
      c.font = 'bold 34px sans-serif'; c.fillStyle = '#a9c4c8'; c.fillText(en, 46, 148, 700);
    }, true);
    rfFace(DECOR, x, y, z, w, w * 180 / 768, mat).rotation.y = ry;
  };
  const art = { box, line, cyl, sign, warm, cyan, red, dark: MATS.rfDark, steel: MATS.rfPipe, gold: MATS.rfYel, green: MATS.rfGrn };
  rfWalls(art);
  // 管廊:門型架 + 一排管線 (底下可以走)
  const rack = (x1, z1, x2, z2, y = 5.4, n = 5) => {
    const ax = x2 - x1 > z2 - z1, L = ax ? x2 - x1 : z2 - z1, W = ax ? z2 - z1 : x2 - x1;
    for (let k = 0; k <= Math.round(L / 10); k++) {
      const a = k * L / Math.round(L / 10);
      for (const s of [0.12, W - 0.12]) { const x = ax ? x1 + a : x1 + s, z = ax ? z1 + s : z1 + a; addBlock(x - 0.16, z - 0.16, x + 0.16, z + 0.16, y, 'metalCap', 0, { ao: false }); }
      if (ax) box(x1 + a, y, (z1 + z2) / 2, 0.3, 0.3, W, MATS.rfDark); else box((x1 + x2) / 2, y, z1 + a, W, 0.3, 0.3, MATS.rfDark);
    }
    for (let i = 0; i < n; i++) {
      const o = W * (i + 0.5) / n, r = 0.14 + (i * 7 % 3) * 0.06;
      const m = [MATS.rfPipe, MATS.rfRust, MATS.rfYel, MATS.rfPipe, MATS.rfGrn][i % 5];
      for (let t = 4; t < L; t += 12) {
        const collar = cyl(ax ? x1 + t : x1 + o, y + 0.09 + r, ax ? z1 + o : z1 + t, r + 0.075, r + 0.075, 0.14, MATS.rfDark, 10);
        collar.rotation[ax ? 'z' : 'x'] = Math.PI / 2;
      }
      if (ax) line([x1, y + 0.16 + r, z1 + o], [x2, y + 0.16 + r, z1 + o], r, m);
      else line([x1 + o, y + 0.16 + r, z1], [x1 + o, y + 0.16 + r, z2], r, m);
    }
  };

  // ===== 0 迫降坪 =====
  solid(-97, -50, -91, -40, 3);                                              // 停著的直升機 (模型由 refineryScene 放)
  { const r = new THREE.Mesh(new THREE.RingGeometry(6.4, 6.9, 40), MATS.rfYel); r.rotation.x = -Math.PI / 2; r.position.set(-94, 0.02, -45); DECOR.add(r); }
  addBlock(-56, -64, -51, -59, 3, 'wall2'); box(-56.04, 1.7, -61.5, 0.08, 1.1, 2.6, warm); slab(-57, -65, -50.5, -58, 3.2, 0.2, 'concrete'); sign(-57.05, 2.75, -61.5, -Math.PI / 2, '門衛哨站', 'GATEHOUSE', 3);
  cratesAt([[-74, -66, 1.2], [-72.7, -66, 1.0], [-98, -66, 1.2], [-60, -35, 1.2]]); addCar(-66, -50, 0.2); container(-60, -68, true);
  for (let x = -100; x < -52; x += 8) bollard(x, -69);
  sign(-70.5, 3.6, -32.07, Math.PI, '一號大門', 'GATE 1 · DUAL KEY', 5); sign(-85.5, 2.44, -32.07, Math.PI, '油槽區', 'TANK FARM ▲', 5);

  // ===== 1 油槽區 =====
  for (const [i, [x, z, r]] of RF_TANKS.entries()) {
    rfVessel(art, x, z, r, 10, i);
    const H = 10; cyl(x, H, z, r, r * 0.12, 1.1, MATS.rfTank, 40); round(x, z, r, H);
    for (const y of [0.5, 3.4, 6.6, 9.8]) rfHoop(DECOR, x, y, z, r + 0.03, 0.07, y === 0.5 ? MATS.rfRust : MATS.rfPipe, 40).rotation.x = Math.PI / 2;
    for (let i = 0; i < 26; i++) { const a = i / 26 * 3.6 + 0.6; box(x + Math.cos(a) * (r + 0.45), 0.4 + i * 0.37, z + Math.sin(a) * (r + 0.45), 0.9, 0.06, 0.9, MATS.rfDark).rotation.y = -a; }
  }
  rack(-76, -24, -72, 64, 6); rack(-72, 33, -36, 36, 6, 4);
  addBlock(-77, 8, -75.4, 11, 2.4, 'rfGrn', 0); sign(-75.36, 1.9, 9.5, Math.PI / 2, '槽區調度台', 'DISPATCH', 2.4);
  cratesAt([[-40, -20, 1.2], [-38.7, -20, 1.0], [-98, 4, 1.2], [-48, 8, 1.0], [-99, 64, 1.2]]); container(-42, 48, false); container(-42, 41, false); container(-42, 41, false, 1); addCar(-50, 35.5, 1.5);
  box(-33.91, 5.37, 2, 0.23, 1.29, 8.4, MATS.rfDark);
  sign(-34.06, 5.37, 2, -Math.PI / 2, '控制大樓', 'CONTROL BUILDING ▶', 5);

  // ===== 2 控制大樓 (室內):大廳、壓力表室、三個閥門間 =====
  slab(-26, -30, 30, 14, 4.9, 0.3, 'concrete');
  addBlock(-26, -30, 30, 14, 1.6, 'wall2', 4.9, { ao: false });
  const H = 4.6, partitions = boxes.length;
  holeWall('z', -10, -30, 14, [[-27, -23, 0, 2.7], [-12, -4, 0, 2.9], [6, 10, 0, 2.7]], H, 'wall2', 0.4);
  holeWall('z', 14, -30, 14, [[-27, -23, 0, 2.7], [-14, -6, 0, 2.9], [5, 9, 0, 2.7]], H, 'wall2', 0.4);
  holeWall('x', -18, -26, 30, [[-24, -20, 0, 2.7], [-4, 8, 0, 2.9], [17, 21, 0, 2.7]], H, 'wall2', 0.4);
  holeWall('x', 2, -26, 30, [[-20, -16, 0, 2.7], [-2, 6, 0, 2.9], [19, 23, 0, 2.7]], H, 'wall2', 0.4);
  rfControl(art, boxes.slice(partitions));
  for (const [x, z] of [[-6, -10], [10, -8]]) {
    addBlock(x - 1.8, z - 0.5, x + 1.8, z + 0.5, 1.0, 'rfDark', 0);
    rfDesk(art, x, z);
  }
  sign(-10.24, 3.6, -15, -Math.PI / 2, '壓力表室', 'GAUGE ROOM', 3);
  sign(29.94, 3.7, -15, -Math.PI / 2, '泵送場', 'PUMP YARD', 3.6);
  cratesAt([[-24, 12, 1.0], [28, 12, 1.2], [12, 12, 1.0]]);
  pointLights([[2, 4, -8], [-18, 4, -20], [22, 4, -20], [-18, 4, 5], [22, 4, 5], [2, 4, -24]], 0xe3f4ff, 1.35, 18);

  // ===== 3 泵送場 =====
  for (const [x, z] of [[58, -56], [84, -56], [58, -30], [84, -30]]) {
    rfPump(art, x, z);
    addBlock(x - 4, z - 2, x + 4, z + 2, 0.5, 'concrete');
    for (const d of [-2, 2]) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 3, 20), MATS.rfGrn);
      t.rotation.z = Math.PI / 2; t.position.set(x + d * 0.95, 1.7, z); t.castShadow = true; DECOR.add(t);
    }
    solid(x - 3.8, z - 1.2, x + 3.8, z + 1.2, 2.8);
    line([x, 2.7, z], [x, 5.4, z], 0.22, MATS.rfYel);
  }
  rack(40, -45, 100, -41, 5.4); rack(69, -68, 73, -46, 5.4, 4);
  cratesAt([[42, -12, 1.2], [43.3, -12, 1.0], [100, -12, 1.2], [42, -66, 1.2]]); container(96, -64, true); container(96, -64, true, 1); container(90, -20, true); addCar(52, -20, 0.9);
  box(82, 5.79, -7.91, 8.4, 1.29, 0.23, MATS.rfDark);
  sign(82, 5.79, -8.06, Math.PI, '蒸餾塔區', 'DISTILLATION ▲', 5);

  // ===== 4 蒸餾塔區 =====
  for (const [x, z, r, h] of [[52, 14, 2.6, 24], [62, 14, 2.1, 30], [72, 20, 2.8, 21], [84, 44, 2.4, 26], [74, 50, 2.0, 19]]) {
    rfVessel(art, x, z, r, h);
    cyl(x, h, z, r, r * 0.3, 1.4, MATS.rfTank, 26); round(x, z, r, h); cyl(x, 0, z, r + 0.5, r + 0.5, 0.5, MATS.rfDark, 26);
    for (let y = 5; y < h; y += 5) {
      rfHoop(DECOR, x, y + 1, z, r + 0.7, 0.05, MATS.rfYel, 26).rotation.x = Math.PI / 2;
      cyl(x, y - 0.1, z, r + 0.8, r + 0.8, 0.1, MATS.rfDark, 26);
    }
    line([x - r - 0.3, 0, z], [x - r - 0.3, h, z], 0.14, MATS.rfRust);
  }
  rack(50, 22, 100, 25, 5.6, 4); rack(64, 26, 67, 64, 5.6, 4);
  // 值班室
  holeWall('x', 24, 86, 100, [[90, 94, 0, 2.6]], 3.2, 'wall2', 0.3); holeWall('x', 38, 86, 100, [], 3.2, 'wall2', 0.3); holeWall('z', 86, 24, 38, [[28, 32, 0, 2.6]], 3.2, 'wall2', 0.3); holeWall('z', 100, 24, 38, [], 3.2, 'wall2', 0.3); slab(85.7, 23.7, 100.3, 38.3, 3.45, 0.25, 'concrete');
  box(98.6, 0.5, 35, 2, 0.5, 4, MATS.rfWht); box(93, 3.1, 31, 3, 0.06, 0.3, warm); sign(85.8, 2.95, 35, -Math.PI / 2, '工程師值班室', 'DUTY ENGINEER', 3);
  // 火炬塔
  { const [x, z] = RF_FLARE; cyl(x, 0, z, 0.7, 0.45, 34, MATS.rfRust, 16); round(x, z, 1, 6); for (let y = 4; y < 34; y += 6) for (let i = 0; i < 3; i++) { const a = i * TAU / 3, r = 3.4 * (1 - y / 40); line([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(a + TAU / 3) * r, y, z + Math.sin(a + TAU / 3) * r], 0.05, MATS.rfDark); }
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3; line([x + Math.cos(a) * 3.4, 0, z + Math.sin(a) * 3.4], [x, 34, z], 0.09, MATS.rfDark); } }
  cratesAt([[42, 30, 1.2], [42, 31.3, 1.0], [80, 62, 1.2]]); container(44, 20, false); container(94, 60, true); addCar(76, 34, 0.5);
  box(37.91, 5.39, 48, 0.23, 1.29, 8.4, MATS.rfDark);
  sign(38.06, 5.39, 48, Math.PI / 2, '廣播塔', 'RELAY TOWER ◀', 5);

  // ===== 5 廣播塔:塔腳、機櫃 =====
  rfBroadcast(art);
  { const x = 16, z = 45, B = 4.6, T = 52; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { line([x + sx * B, 0, z + sz * B], [x + sx * 0.5, T, z + sz * 0.5], 0.2, MATS.rfRed); solid(x + sx * B - 0.4, z + sz * B - 0.4, x + sx * B + 0.4, z + sz * B + 0.4, 3); }
    for (let y = 4; y < T; y += 5) { const r = B - (B - 0.5) * y / T, r2 = B - (B - 0.5) * Math.min(T, y + 5) / T; for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { line([x + a * r, y, z + b * r], [x + c * r, y, z + d * r], 0.06, MATS.rfWht); line([x + a * r, y, z + b * r], [x + c * r2, y + 5, z + d * r2], 0.045, MATS.rfRed); } }
    box(x, T + 1, z, 0.5, 0.5, 0.5, red); for (const y of [20, 34]) for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 0.3, 0.8, 18), MATS.rfWht); d.rotation.z = s * Math.PI / 2; d.position.set(x + s * 3, y, z); DECOR.add(d); } }
  for (const [x, z] of [[10, 34], [22, 34], [10, 57], [22, 57]]) { addBlock(x - 1.6, z - 0.6, x + 1.6, z + 0.6, 2.2, 'rfDark', 0); rfRack(art, x, z); }
  for (const [a, b] of [[[6, 28], [16, 45]], [[26, 28], [16, 45]], [[6, 62], [16, 45]], [[26, 62], [16, 45]]]) line([a[0], 0.08, a[1]], [b[0], 0.08, b[1]], 0.07, MATS.rfDark);
  sign(2.08, 2.7, 41, Math.PI / 2, '北側起降坪', 'HELIPAD ◀', 4);

  // ===== 6 北側起降坪 =====
  { const p = new THREE.Mesh(new THREE.CircleGeometry(7, 40), MATS.rfGrn); p.rotation.x = -Math.PI / 2; p.position.set(-18, 0.015, 40); DECOR.add(p); const r = new THREE.Mesh(new THREE.RingGeometry(6.3, 6.8, 40), MATS.rfWht); r.rotation.x = -Math.PI / 2; r.position.set(-18, 0.02, 40); DECOR.add(r); for (const [w, d, x] of [[0.6, 4, -1.3], [0.6, 4, 1.3], [2.2, 0.6, 0]]) box(-18 + x, 0.025, 40, w, 0.01, d, MATS.rfWht); }
  cratesAt([[-28, 24, 1.2], [-26.7, 24, 1.0], [-8, 64, 1.2]]); container(-20, 63, true);
  // Preserve the seed used by the world's rubble and collision-grid queries.
  const seed = _seed;
  rfMarkings(art);
  rfHarbour(art);
  _seed = seed;
}

// 會動的佈景:停在起點的直升機 (加完油會自己飛走)、火炬的火、塔頂紅燈
function refineryScene() {
  const root = campaignGroup(scene), heli = zmHeliMesh(false), at = new V3(-94, 0, -45), t0 = { v: 0 };
  heli.position.copy(at); heli.rotation.y = 0.2;
  const L = new THREE.PointLight(0xff8a3a, 0, 70, 1.6); L.position.set(RF_FLARE[0], 33, RF_FLARE[1]); root.add(L);
  return { root, shade: 1, animate(t) {
    const pulse = Math.pow(Math.max(0, Math.sin(t * 3.1)), 6);
    MATS.rfBeacon.color.setRGB(0.55 + pulse * 3, 0.016, 0.004);
    MATS.rfBeaconGlow.opacity = 0.27 + pulse * 0.73;
    const fl = ZM.stage >= 9, on = ZM.stage === 9 && ZM.finEnd, p = new V3(RF_FLARE[0], 34.5, RF_FLARE[1]);
    L.intensity = on ? 5 + Math.sin(t * 17) : fl ? 1.2 : 0.8;
    if (nearCam(p, 160) && Math.random() < (on ? 0.9 : 0.35)) {
      const s = on ? 2.2 : 1; PS.fire.spawn(p, new V3(rand(-0.6, 0.6) + s, rand(3, 5) * s, rand(-0.6, 0.6)), [1, rand(0.45, 0.7), 0.2], rand(0.5, 0.9) * s, rand(0.5, 0.9), rand(1.6, 2.6) * s, 1, -0.1, 0.6, rand(-2, 2));
      if (Math.random() < 0.4) PS.soft.spawn(p, new V3(rand(1, 2), rand(2.5, 4), rand(-0.5, 0.5)), [0.1, 0.09, 0.09], rand(3, 5), 1.6 * s, rand(4, 7), 0.5, -0.05, 0.4);
    }
    if (ZM.stage >= 7 && heli.visible) {
      const k = t - (t0.v = t0.v || t); heli.userData.rotor.rotation.y = t * 26; heli.userData.tr.rotation.x = t * 40;
      const u = Math.max(0, k - 2.5); heli.position.set(at.x + u * u * 0.5, at.y + Math.min(45, u * u * 0.9), at.z + u * u * 0.6); heli.rotation.x = -0.12 * Math.min(1, u);
      if (k > 16) heli.visible = false; else if (t > (t0.s || 0)) { t0.s = t + 1.05; Snd.play('zRotor', { pos: heli.position.clone(), vol: 1, range: 60, curve: 0.9 }); }
    }
  } };
}

// Static art kit. Keep UV repeats on the geometry so one material batches all lengths.
// Isolate procedural paint from the map RNG, including on a warm texture cache.
function rfPaint(key, w, h, draw, unlit = false, options = {}) {
  if (MATS[key]) return MATS[key];
  const cv = makeCanvas(w, h), seed = _seed;
  _seed = 8128;
  try { draw(cv.getContext('2d')); } finally { _seed = seed; }
  const params = { map: canvasTex(cv, { srgb: true }), ...options };
  return MATS[key] = unlit ? new THREE.MeshBasicMaterial(params) : std(params);
}
function rfFace(parent, x, y, z, w, h, mat, u = 1, v = 1) {
  const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  const p = new THREE.Mesh(geo, mat);
  p.position.set(x, y, z); parent.add(p); return p;
}
function rfFrame(x, y, z, angle = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z); g.rotation.y = angle; DECOR.add(g); return g;
}
function rfHoop(g, x, y, z, r, tube, mat, n = 16) {
  const p = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 4, n), mat);
  p.position.set(x, y, z); g.add(p); return p;
}
function rfDrips(c, w, y, h, n) {
  for (let i = 0; i < n; i++) {
    const x = srand() * w, len = h * (0.12 + 0.88 * srand());
    const stain = c.createLinearGradient(0, y, 0, y + len);
    stain.addColorStop(0, 'rgba(103,48,19,' + (0.1 + 0.42 * srand()) + ')');
    stain.addColorStop(1, 'rgba(72,40,21,0)');
    c.fillStyle = stain;
    c.fillRect(x, y, 1 + srand() * 4, len); c.fillRect(x - 4, y, 11, len * 0.32);
  }
}
function rfWalls({ sign, dark, green, steel, gold }) {
  const cladding = rfPaint('rfCladding', 1024, 512, c => {
    c.fillStyle = '#aaa69a'; c.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 1024; i += 256) {
      c.fillStyle = 'rgba(37,49,52,0.34)'; c.fillRect(i, 0, 3, 512);
      for (const a of [18, 238]) for (const y of [280, 469]) c.fillRect(i + a, y, 5, 5);
    }
    c.fillStyle = '#33585a'; c.fillRect(0, 311, 1024, 49);
    c.fillStyle = '#e0a036'; c.fillRect(0, 365, 1024, 9);
    for (let x = 0; x < 1024; x += 16) {
      c.fillStyle = '#526469'; c.fillRect(x, 0, 16, 228);
      c.fillStyle = '#34474d'; c.fillRect(x, 0, 5, 228);
      c.fillStyle = '#849295'; c.fillRect(x + 5, 0, 2, 228);
    }
    c.fillStyle = '#303a3d'; c.fillRect(0, 228, 1024, 8);
    rfDrips(c, 1024, 236, 210, 69);
    const damp = c.createLinearGradient(0, 380, 0, 512);
    damp.addColorStop(0, 'rgba(40,46,43,0)'); damp.addColorStop(1, '#39423e');
    c.fillStyle = damp; c.fillRect(0, 380, 1024, 132);
    for (let i = 0; i < 17000; i++) {
      c.fillStyle = i % 2 ? '#ffffff12' : '#1f241d1c'; c.fillRect(srand() * 1024, srand() * 512, 3, 2);
    }
  });
  // streetFronts contains only walk-facing runs of the generated perimeter.
  for (const { b, face, a0, a1 } of streetFronts) {
    const X = (face[0] === '-' ? b.min : b.max)[face[1]], mid = (a0 + a1) / 2;
    if ((face[1] === 'z' && (X === -30 || X === 14)) ||
        (face[1] === 'x' && (X === -26 || X === 30) && mid < 14)) continue;
    const g = wallGroup(face, X, mid, 0), w = a1 - a0, h = b.max.y - 0.24;
    rfFace(g, 0, h / 2, 0.024, w, h, cladding, w / 11);
    if (w < 12) continue;
    for (const [y, r, mat] of [[h - 0.51, 0.12, steel], [h - 0.82, 0.072, green]]) {
      rod(g, new V3(-w / 2, y, 0.23), new V3(w / 2, y, 0.23), r, mat);
    }
    lb(g, w, 0.1, 0.42, dark, 0, h - 1.02, 0.21);
    lb(g, w, 0.055, 0.04, gold, 0, h - 0.97, 0.41);
    for (let u = 1 - w / 2; u < w / 2; u += 5) {
      lb(g, 0.12, 1.22, 0.11, dark, u, h - 0.65, 0.09);
      lb(g, 0.12, 0.12, 0.51, steel, u, h - 1.12, 0.25);
    }
  }
  for (const [x, z, ry, title, en] of [
    [-63, -32.06, Math.PI, '油氣重地　嚴禁煙火', 'DANGER   /   NO OPEN FLAMES'],
    [-34.06, -12, -Math.PI / 2, '油氣重地　嚴禁煙火', 'DANGER   /   NO OPEN FLAMES'],
    [38.06, -51, Math.PI / 2, '高壓管線　禁止攀爬', 'HIGH PRESSURE   /   KEEP CLEAR'],
    [62, -8.06, Math.PI, '高壓管線　禁止攀爬', 'HIGH PRESSURE   /   KEEP CLEAR'],
    [57, -1.94, 0, '高溫設備　小心燙傷', 'CAUTION   /   HOT SURFACE'],
    [38.06, 39, Math.PI / 2, '廣播管制區', 'AUTHORIZED PERSONNEL ONLY'],
    [16, 24.06, 0, '高頻輻射　保持距離', 'WARNING   /   RADIO FREQUENCY']
  ]) sign(x, 2.28, z, ry, title, en, 4.6, '#712e23');
}

function rfControl({ box, line, dark, green, steel, gold, warm }, walls) {
  const panel = rfPaint('rfEnamel', 512, 512, c => {
    c.fillStyle = '#ede6cc'; c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#42786a'; c.fillRect(0, 326, 512, 186);
    c.fillStyle = '#244845'; c.fillRect(0, 318, 512, 6); c.fillRect(0, 487, 512, 25);
    c.fillStyle = '#c28a38'; c.fillRect(0, 333, 512, 4);
    for (let i = 0; i < 512; i += 128) {
      c.fillStyle = '#26373461'; c.fillRect(i, 0, 2, 512);
      c.fillStyle = '#ffffff70'; c.fillRect(i + 2, 0, 2, 512);
      c.fillStyle = '#465856'; c.fillRect(i + 8, 36, 3, 3); c.fillRect(i + 8, 474, 3, 3);
    }
    const shade = c.createLinearGradient(0, 0, 0, 512);
    shade.addColorStop(0, '#18323380'); shade.addColorStop(0.23, '#18323300');
    shade.addColorStop(0.85, '#18323300'); shade.addColorStop(1, '#1832338a');
    c.fillStyle = shade; c.fillRect(0, 0, 512, 512);
  }, false, { emissive: 0x393830 });
  function pan(face, x, a, b) {
    const g = wallGroup(face, x, (a + b) / 2, 0);
    rfFace(g, 0, 2.2, 0.017, b - a, 4.4, panel, (b - a) / 5);
    lb(g, b - a, 0.075, 0.05, steel, 0, 1.6, 0.028);
    lb(g, b - a, 0.17, 0.07, dark, 0, 4.37, 0.04);
  }
  for (const [f, x, a, b] of [['+z', -30, -26, 30], ['-z', 14, -26, 30], ['+x', -26, -30, -2],
    ['+x', -26, 6, 14], ['-x', 30, -30, -26], ['-x', 30, -18, 14]]) pan(f, x, a, b);
  for (const { min, max } of walls) {
    const alongX = max.x - min.x > max.z - min.z;
    if (min.y === 0) {
      if (alongX) { pan('+z', max.z, min.x, max.x); pan('-z', min.z, min.x, max.x); }
      else { pan('+x', max.x, min.z, max.z); pan('-x', min.x, min.z, max.z); }
    } else {
      // Metal reveals on the existing headers. Jamb strips stay on the solid side.
      const w = alongX ? max.x - min.x : max.z - min.z;
      const g = rfFrame((min.x + max.x) / 2, 0, (min.z + max.z) / 2, alongX ? 0 : Math.PI / 2);
      lb(g, w, 4.4 - min.y, 0.43, green, 0, (min.y + 4.4) / 2, 0);
      lb(g, w, 0.1, 0.46, gold, 0, min.y + 0.06, 0);
      lb(g, 0.75, 0.1, 0.47, warm, 0, min.y + 0.32, 0);
      for (const s of [-1, 1]) {
        lb(g, 0.12, min.y, 0.52, dark, s * (w / 2 + 0.06), min.y / 2, 0);
      }
    }
  }
  for (const ceiling of [false, true]) {
    const tiles = rfPaint(ceiling ? 'rfAcoustic' : 'rfTerrazzo', 512, 512, c => {
      c.fillStyle = ceiling ? '#626b68' : '#515e5a'; c.fillRect(0, 0, 512, 512);
      for (let x = 0; x < 512; x += 128) for (let y = 0; y < 512; y += 128) {
        c.fillStyle = ceiling ? '#d7dacd' : ((x + y) % 256 ? '#939e94' : '#89958d');
        c.fillRect(x + 1, y + 1, ceiling ? 124 : 126, ceiling ? 124 : 126);
        c.fillStyle = '#ffffff50'; c.fillRect(x + 1, y + 1, 124, 2);
      }
      for (let j = 0; j < 8000; j++) {
        c.fillStyle = j % 2 ? '#ffffff24' : '#23373221'; c.fillRect(srand() * 512, srand() * 512, 2, 2);
      }
    }, false, { roughness: ceiling ? 0.9 : 0.42, emissive: ceiling ? 0x55574f : 0x232927 });
    rfFace(DECOR, 2, ceiling ? 4.56 : 0.043, -8, 56, 44, tiles, 14, 11).rotation.x = (ceiling ? 1 : -1) * Math.PI / 2;
  }
  for (const x of [-18, -4, 6, 22]) for (const z of [-24, -13, -4, 8]) {
    box(x, 4.49, z, 3.6, 0.13, 0.87, dark);
    for (const s of [-1, 1]) box(x, 4.41, z + s * 0.17, 3.38, 0.06, 0.23, warm);
  }
  for (const z of [-17.5, 1.5]) {
    for (const y of [3.8, 3.98]) line([-26, y, z], [30, y, z], 0.055, steel);
    for (let x = -25; x < 30; x += 4) box(x, 4.09, z, 0.06, 0.83, 0.16, dark);
  }
  for (const x of [-15, 17]) for (const z of [-29.92, 13.92]) {
    const g = rfFrame(x, 0, z, z > 0 ? Math.PI : 0);
    for (let i = -2; i <= 2; i++) {
      lb(g, 0.61, 2.16, 0.16, green, i * 0.64, 1.12, 0.04);
      lb(g, 0.1, 0.27, 0.04, dark, i * 0.64 + 0.17, 1.04, 0.14);
      lb(g, 0.25, 0.11, 0.02, MATS.rfWht, i * 0.64, 1.51, 0.13);
      for (let j = 0; j < 4; j++) lb(g, 0.36, 0.03, 0.02, dark, i * 0.64, 1.75 + j * 0.065, 0.13);
    }
  }
  rfInstruments();
}

function rfDiagram() {
  return rfPaint('rfMimic', 1024, 512, c => {
    c.fillStyle = '#11282f'; c.fillRect(0, 0, 1024, 512);
    c.fillStyle = '#244148';
    for (let i = 0; i < 1024; i += 32) { c.fillRect(i, 0, 1, 512); c.fillRect(0, i, 1024, 1); }
    c.fillStyle = '#d6f6e9'; c.font = 'bold 36px sans-serif'; c.fillText('霧港   /   航空燃油系統     JET FUEL    08', 34, 58);
    c.lineWidth = 6;
    for (let i = 0; i < 3; i++) {
      const x = 96 + i * 176, col = ['#73e4d6', '#ffc254', '#8bd0eb'][i];
      c.strokeStyle = c.fillStyle = col;
      c.strokeRect(x - 49, 115, 98, 107);
      c.fillRect(x - 39, 144 + i * 22, 78, 68 - i * 22);
      c.beginPath(); c.moveTo(x, 222); c.lineTo(x, 300 + i * 63); c.lineTo(604 + i * 102, 300 + i * 63);
      c.lineTo(604 + i * 102, 162); c.lineTo(969, 162); c.stroke();
      c.fillStyle = '#142b33'; c.beginPath(); c.arc(604 + i * 102, 242, 24, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = col; c.font = 'bold 20px monospace'; c.fillText('TK-0' + (i + 1), x - 33, 102);
      c.fillText('P' + (i + 1), 592 + i * 102, 249);
      for (let j = 0; j < 8; j++) c.fillRect(866 + j * 14, 293 + 42 * i, 10, 21);
    }
    c.fillStyle = '#dcf8de'; c.fillText('HELIPAD >', 866, 141); c.fillText('LINE   01   /   AUTO', 40, 488);
  }, true);
}
function rfInstruments() {
  const board = rfPaint('rfShift', 1024, 512, c => {
    c.fillStyle = '#edf0e4'; c.fillRect(0, 0, 1024, 512);
    c.fillStyle = '#283d49'; c.font = 'bold 55px sans-serif'; c.fillText('夜班交接   /   緊急關機', 60, 85);
    c.fillStyle = '#598381'; c.fillRect(48, 112, 920, 5);
    c.rotate(-0.025); c.font = 'bold 72px sans-serif'; c.fillStyle = '#194885';
    c.fillText('一、配壓    →    二、送油', 84, 235); c.fillText('三、洩壓    →    四、斷訊', 84, 354);
    c.fillStyle = '#a82c1c'; c.fillRect(608, 374, 286, 6); c.font = 'bold 40px sans-serif';
    c.fillText('注意！ 廣播異常，先確認身分。     林澈', 72, 468);
  }, true);
  const gauges = rfPaint('rfMeters', 1024, 256, c => {
    c.fillStyle = '#35474a'; c.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 4; i++) {
      c.save(); c.translate(128 + i * 256, 128);
      c.fillStyle = '#f6e9cd'; c.strokeStyle = '#15272c'; c.lineWidth = 12;
      c.beginPath(); c.arc(0, 0, 110, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#193334'; c.font = 'bold 24px sans-serif'; c.fillText('MPa', -24, 68);
      c.rotate(-2.2);
      for (let j = 0; j <= 20; j++) {
        c.fillStyle = j > 16 ? '#ad3829' : '#1e3436'; c.fillRect(-3, -96, 6, j % 5 ? 12 : 23); c.rotate(0.22);
      }
      c.rotate(-3.5 + i * 0.59); c.fillStyle = '#962417'; c.fillRect(-4, -73, 8, 85); c.restore();
    }
  }, true);
  const mimic = rfDiagram();
  for (const [x, y, z, a, w, h, mat] of [
    [-9.8, 2.05, -1.2, 1, 4.2, 2.1, board], [2, 2.36, -30, 0, 6.8, 3.4, mimic],
    [13.8, 2.4, -2, -1, 5.5, 2.75, mimic], [-9.8, 2.4, -15, 1, 4.8, 2.4, mimic],
    [-17, 2.1, -18.2, 2, 4, 1, gauges], [7, 2, 14, 2, 4, 1, gauges],
    [30, 2, -8, -1, 4, 1, gauges], [97, 2, 37.85, 2, 3, 0.75, gauges]
  ]) {
    const g = rfFrame(x, y, z, a * Math.PI / 2);
    lb(g, w + 0.15, h + 0.15, 0.11, MATS.rfDark, 0, 0, 0.08);
    rfFace(g, 0, 0, 0.142, w, h, mat);
  }
}
function rfDesk({ box, green, dark, steel, cyan }, x, z) {
  const scope = rfPaint('rfScope', 512, 256, c => {
    c.fillStyle = '#06212b'; c.fillRect(0, 0, 512, 256);
    c.fillStyle = '#114551';
    for (let i = 0; i < 512; i += 24) { c.fillRect(i, 0, 1, 256); c.fillRect(0, i, 512, 1); }
    c.font = 'bold 24px monospace'; c.fillStyle = '#5af1e6'; c.fillText('MP-08    /    PRESSURE TREND', 18, 37);
    for (let i = 0; i < 2; i++) {
      c.strokeStyle = i ? '#ffcb59' : '#4ff7cf'; c.lineWidth = 4; c.beginPath();
      for (let u = 10; u < 500; u++) c.lineTo(u, 100 + i * 70 + Math.sin(u * 0.027 + i) * 24 + srand() * 14);
      c.stroke();
    }
  }, true);
  box(x, 1, z, 3.61, 0.09, 1.02, steel);
  for (let i = -1; i <= 1; i++) {
    const a = x + 1.14 * i;
    box(a, 1.17, z, 0.16, 0.3, 0.12, steel);
    box(a, 1.55, z, 1.08, 0.68, 0.13, dark);
    for (const s of [-1, 1]) {
      rfFace(DECOR, a, 1.56, z + s * 0.07, 0.97, 0.54, i ? scope : rfDiagram()).rotation.y = s < 0 ? Math.PI : 0;
      box(a, 0.53, z + s * 0.505, 1.09, 0.78, 0.024, green);
      box(a, 1.06, z + s * 0.32, 0.79, 0.04, 0.23, dark);
      for (let j = -1; j <= 1; j++) box(a, 1.084, z + s * 0.32 + j * 0.062, 0.68, 0.01, 0.031, steel);
      box(a + 0.47, 1.08, z + s * 0.3, 0.08, 0.06, 0.08, cyan);
    }
  }
}

// Rolled sheets, seam shadows and runoff under the welds.
function rfShell(tower) {
  return rfPaint(tower ? 'rfLagging' : 'rfShell', 1024, 512, c => {
    c.fillStyle = tower ? '#b5b7ae' : '#d4d0bb'; c.fillRect(0, 0, 1024, 512);
    for (let y = 0; y < 512; y += 128) {
      for (let x = (y % 256 ? -64 : 0); x < 1024; x += 128) {
        c.fillStyle = 'rgba(62,74,77,' + srand() * 0.14 + ')'; c.fillRect(x, y, 128, 128);
        c.fillStyle = '#4951528a'; c.fillRect(x, y, 2, 128);
        c.fillStyle = '#ffffff77'; c.fillRect(x + 2, y, 2, 128);
      }
      c.fillStyle = '#58453899'; c.fillRect(0, y, 1024, 3);
      c.fillStyle = '#f1ebd7'; c.fillRect(0, y + 3, 1024, 2);
      rfDrips(c, 1024, y + 5, 122, y ? 33 : 70);
    }
    if (!tower) {
      c.fillStyle = '#326264'; c.fillRect(0, 386, 1024, 39);
      c.fillStyle = '#e4a644'; c.fillRect(0, 429, 1024, 6);
      rfDrips(c, 1024, 437, 75, 55);
    }
    const grime = c.createLinearGradient(0, 448, 0, 512);
    grime.addColorStop(0, '#47382900'); grime.addColorStop(1, '#4b382999');
    c.fillStyle = grime; c.fillRect(0, 448, 1024, 64);
  }, false, { metalness: tower ? 0.39 : 0.2, roughness: 0.59 });
}
function rfVessel({ box, cyl, line, dark, steel, gold, warm }, x, z, r, h, id) {
  const tower = id === undefined, side = tower ? 1 : -1;
  const skin = cyl(x, 0, z, r, r, h, rfShell(tower), tower ? 26 : 40);
  const uv = skin.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (tower ? 1 : 3), uv.getY(i) * (tower ? Math.round(h / 6) : 1));
  const ladder = z + side * (r + 0.12);
  for (const s of [-1, 1]) box(x + s * 0.31, h / 2 + 0.58, ladder, 0.065, h + 1.04, 0.08, gold);
  for (let y = 0.3; y < h + 0.2; y += 0.36) box(x, y, ladder, 0.62, 0.045, 0.055, steel);
  if (!tower) {
    // One atlas for all twelve curved plates. Inset UVs keep mip levels apart.
    const label = rfPaint('rfTankIDs', 1024, 1024, c => {
      c.fillStyle = '#17434a'; c.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < RF_TANKS.length; i++) {
        c.save(); c.translate(i % 2 * 512, Math.floor(i / 2) * 256);
        c.fillStyle = '#eba644'; c.fillRect(0, 6, 512, 14);
        c.fillStyle = '#f2efda'; c.font = 'bold 143px sans-serif'; c.fillText('TK-0' + (i + 1), 32, 163, 448);
        c.font = 'bold 39px sans-serif'; c.fillText('霧港  /  航空燃油', 40, 224);
        c.restore();
      }
    }, true);
    const plate = new THREE.CylinderGeometry(r + 0.05, r + 0.05, 2.6, 8, 1, true, -2.6 / r, 5.2 / r);
    const tex = plate.attributes.uv;
    for (let k = 0; k < tex.count; k++) {
      tex.setXY(k, (id % 2 + 0.015 + 0.97 * tex.getX(k)) / 2, (3 - Math.floor(id / 2) + 0.03 + 0.94 * tex.getY(k)) / 4);
    }
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(plate, label);
      p.rotation.y = s * Math.PI / 2; p.position.set(x, 5, z); DECOR.add(p);
    }
    for (const y of [10.5, 11]) rfHoop(DECOR, x, y, z, r, 0.04, gold, 40).rotation.x = Math.PI / 2;
    for (let k = 0; k < 20; k++) box(x + r * Math.sin(k * TAU / 20), 10.5, z + r * Math.cos(k * TAU / 20), 0.06, 1.06, 0.06, gold);
    // Begin where the stair clears head height.
    let last;
    for (let i = 7; i < 26; i++) {
      const a = i / 26 * 3.6 + 0.6, dx = x + Math.cos(a) * (r + 0.83), dz = z + Math.sin(a) * (r + 0.83), y = 0.4 + i * 0.37;
      const tip = [dx, y + 1, dz];
      if (i % 2) box(dx, y + 0.5, dz, 0.06, 1, 0.06, gold);
      if (last) line(last, tip, 0.041, gold);
      last = tip;
    }
    cyl(x, 11, z, 0.48, 0.48, 0.64, dark, 12); cyl(x, 11.64, z, 0.73, 0.2, 0.25, steel, 12);
    return;
  }
  for (let y = 3.1; y < h + 1; y += 1.35) rfHoop(DECOR, x, y, ladder + 0.32, 0.45, 0.033, gold, 10).rotation.x = Math.PI / 2;
  for (const off of [-0.4, 0, 0.4]) box(x + off, (h + 4) / 2, ladder + (off ? 0.52 : 0.77), 0.036, h - 2, 0.036, gold);
  const band = new THREE.CylinderGeometry(r + 0.04, r + 0.04, 0.083, 26, 1, true);
  for (let y = 1.5; y < h; y += 1.5) {
    const m = new THREE.Mesh(band, steel);
    m.position.set(x, y, z); DECOR.add(m);
  }
  line([x, 3, z - r - 0.48], [x, h - 1, z - r - 0.48], 0.2, MATS.rfGrn);
  for (let y = 5; y < h; y += 5) {
    for (let j = 0; j < 10; j++) {
      const a = TAU * j / 10;
      box(x + (r + 0.7) * Math.sin(a), y + 0.5, z + (r + 0.7) * Math.cos(a), 0.055, 1, 0.055, gold);
    }
    line([x, y - 1.9, z - r + 0.1], [x, y - 1.9, z - r - 0.48], 0.23, steel);
    cyl(x, y - 1.55, z - r - 0.48, 0.31, 0.31, 0.12, dark, 10);
    for (const s of [-1, 1]) {
      const a = x + s * (r + 0.7);
      box(a, y + 1.22, z, 0.07, 0.46, 0.07, dark);
      box(a, y + 1.49, z, 0.48, 0.23, 0.29, warm);
      box(a, y + 1.65, z, 0.57, 0.1, 0.38, dark);
    }
  }
}
function rfPump({ box, cyl, line, steel, dark, gold }, x, z) {
  // Keep the whole header assembly on the existing concrete plinth.
  for (const s of [-1, 1]) {
    const edge = z + s * 1.34;
    line([x - 3.3, 1.03, edge], [x + 3.3, 1.03, edge], 0.155, steel);
    for (const dx of [-3, -1.5, 1.5, 3]) {
      line([x + dx, 1.03, edge], [x + dx, 1.03, z], 0.14, dark);
      cyl(x + dx, 0.5, edge, 0.1, 0.1, 0.67, dark, 8);
      cyl(x + dx, 1.13, edge, 0.14, 0.1, 0.45, gold, 10);
      rfHoop(DECOR, x + dx, 1.6, edge, 0.26, 0.043, MATS.rfRed, 12).rotation.x = Math.PI / 2;
      box(x + dx, 1.6, edge, 0.54, 0.04, 0.04, MATS.rfRed);
      box(x + dx, 1.6, edge, 0.04, 0.04, 0.54, MATS.rfRed);
    }
    for (const d of [0.65, 2.85, 3.34]) line([x + s * d, 1.7, z], [x + s * (d + 0.09), 1.7, z], 1.13, steel);
  }
  for (const y of [3, 4.8]) cyl(x, y, z, 0.34, 0.34, 0.13, dark, 12);
}

function rfRack({ box, dark, steel, cyan, red }, x, z) {
  const face = rfPaint('rfTransmitter', 512, 1024, c => {
    c.fillStyle = '#161f25'; c.fillRect(0, 0, 512, 1024);
    for (let j = 0; j < 6; j++) {
      const y = 88 + j * 153;
      c.fillStyle = j % 2 ? '#47545d' : '#354149'; c.fillRect(12, y, 488, 146);
      c.fillStyle = '#11171b';
      for (let i = 0; i < 10; i++) c.fillRect(47, y + 17 + i * 12, 246, 7);
      c.fillRect(315, y + 23, 138, 58);
      c.fillStyle = '#9cdecf'; c.font = 'bold 27px monospace'; c.fillText('TX-0' + (j + 1), 337, y + 61);
      c.fillStyle = '#bcc2bf'; c.fillRect(22, y + 32, 9, 74); c.fillRect(477, y + 32, 9, 74);
    }
    c.font = 'bold 42px sans-serif'; c.fillText('緊急廣播    /    UHF', 36, 60);
  }, true);
  for (const s of [-1, 1]) {
    for (const d of [-1, 0, 1]) {
      rfFace(DECOR, x + d * 1.03, 1.1, z + s * 0.615, 1, 2.13, face).rotation.y = s === 1 ? 0 : Math.PI;
      for (let k = 0; k < 6; k++) box(x + d * 1.03 + s * 0.25, 1.75 - k * 0.318, z + s * 0.623, 0.14, 0.038, 0.023, (k + d) % 3 ? cyan : red);
    }
    box(x + s * 1.56, 1.1, z, 0.07, 2.23, 1.26, steel);
  }
  // Gathered waterproof cover, strapped to the rack lid.
  const cover = new THREE.PlaneGeometry(3.26, 1.45, 24, 6), p = cover.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i), b = p.getY(i);
    p.setZ(i, 0.05 * Math.cos(a * 13 + b) - (Math.abs(b) > 0.7 ? 0.23 + 0.16 * Math.sin(a * 4) : 0));
  }
  cover.computeVertexNormals();
  const tarp = new THREE.Mesh(cover, MATS.rfGrn);
  tarp.rotation.x = -Math.PI / 2; tarp.position.set(x, 2.29, z); DECOR.add(tarp);
  for (const d of [-1, 1]) box(x + d, 2.335, z, 0.095, 0.035, 1.36, dark);
  for (let i = 0; i < 4; i++) rfHoop(DECOR, x - 0.55, 0.043, z + 1.56, 0.35 + i * 0.083, 0.039, dark, 20).rotation.x = Math.PI / 2;
}
function rfBroadcast({ box, line, cyl, red, dark, steel }) {
  const beacon = MATS.rfBeacon || (MATS.rfBeacon = new THREE.MeshBasicMaterial({ color: 0xff1205 }));
  const glow = rfPaint('rfBeaconGlow', 128, 128, c => {
    const g = c.createRadialGradient(64, 64, 1, 64, 64, 63);
    g.addColorStop(0, '#ff4725'); g.addColorStop(0.3, '#ff230378'); g.addColorStop(1, '#ff080000');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  }, true, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  function light(x, y, z, size) {
    cyl(x, y - 0.22, z, 0.36, 0.36, 0.22, dark, 10);
    cyl(x, y, z, 0.26, 0.22, 0.55, beacon, 10);
    for (const a of [0, Math.PI / 2]) rfFace(DECOR, x, y + 0.26, z, size, size, glow).rotation.y = a;
    rfFace(DECOR, x, y + 0.26, z, size, size, glow).rotation.x = Math.PI / 2;
  }
  box(16, 52, 45, 2.4, 0.26, 2.4, dark);
  cyl(16, 52, 45, 0.23, 0.12, 5.2, MATS.rfWht, 8); light(16, 57.2, 45, 6);
  for (const y of [14, 29, 44]) {
    const r = 4.6 - 4.1 * y / 52;
    box(16, y, 45, 2 * r + 1, 0.19, 2 * r + 1, dark);
    for (const s of [-1, 1]) light(16 + s * (r + 0.15), y + 0.3, 45 - s * (r + 0.15), 3.8);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = 16 + sx * 4.6, z = 45 + sz * 4.6;
    box(x, 0.41, z, 0.78, 0.82, 0.78, steel);
    line([x, 0.8, z], [16 + sx * 3.5, 14, 45 + sz * 3.5], 0.085, dark);
    for (const y of [6, 7.4]) {
      const r = 4.6 - 4.1 * y / 52;
      const g = rfFrame(16 + sx * r, y, 45 + sz * r, Math.atan2(sx, sz) + (y === 6 ? -0.45 : 0.45));
      const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.13, 1.2, 14), MATS.rfWht);
      horn.rotation.x = Math.PI / 2; horn.position.z = 0.74; g.add(horn);
      const throat = new THREE.Mesh(new THREE.CircleGeometry(0.49, 14), dark);
      throat.position.z = 1.35; g.add(throat);
      rfHoop(g, 0, 0, 1.35, 0.54, 0.04, steel);
      lb(g, 0.17, 0.17, 0.14, steel, 0, 0, 1.39);
      lb(g, 0.38, 0.32, 0.4, red, 0, -0.4, 0.04);
    }
  }
}

function rfMarkings({ dark, gold, steel, warm, box }) {
  const stripes = rfPaint('rfHazard', 256, 128, c => {
    c.fillStyle = '#242e2f'; c.fillRect(0, 0, 256, 128);
    c.fillStyle = '#f9b739';
    for (let i = -128; i <= 256; i += 128) {
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 64, 0); c.lineTo(i + 160, 128); c.lineTo(i + 96, 128); c.fill();
    }
    for (let i = 0; i < 1200; i++) { c.fillStyle = '#41464250'; c.fillRect(srand() * 256, srand() * 128, 3, 2); }
  });
  for (const { r: [x1, z1, x2, z2], rubble } of MAPDEFS.refinery.zmGates) {
    const g = rfFrame((x1 + x2) / 2, 0, (z1 + z2) / 2, x2 - x1 > z2 - z1 ? 0 : Math.PI / 2);
    for (const s of [-1, 1]) {
      if (rubble && s < 0) continue;
      rfFace(g, 0, 0.024, s * (rubble ? 1.52 : 0.95), 7.92, 0.48, stripes, 7).rotation.x = -Math.PI / 2;
    }
  }
  // Each strip points down its local -Z axis. Split the paint before workstations.
  for (const [x, z, tx, tz] of [
    [-81,-56,-62,-56], [-78,-52,-78,-34], [-78,-24,-78,-15], [-74,-12,-74,3],
    [-70,2,-53,2], [-49,2,-40,2], [-23,-8,-18,-8], [-13,-8,-9,-8],
    [1,-11,1,-21], [5,-22,15,-22], [26.6,-22,29.6,-22], [42,-23,51,-32],
    [74,-38,92,-38], [82,-26,82,-11], [82,2,82,18], [82,26,85,30],
    [83,34,79,38], [72,34,60,34], [54,35,48,48], [47,48,40,48],
    [27,48,24,48], [10,48,4,48], [-8,48,-12,45]
  ]) {
    const len = Math.hypot(tx - x, tz - z), inside = x >= -26 && x <= 30 && z < 14;
    const g = rfFrame(x, inside ? 0.058 : 0.019, z, Math.atan2(x - tx, z - tz));
    for (const s of [-1, 1]) {
      rfFace(g, s * 1.22, 0, -len / 2, 0.095, len, gold).rotation.x = -Math.PI / 2;
      const wing = lb(g, 0.24, 0.006, 1.17, MATS.rfWht, s * 0.38, 0, 1.12 - len);
      wing.rotation.y = s * 0.75;
    }
    lb(g, 0.32, 0.006, 1.42, MATS.rfWht, 0, 0, 1.61 - len);
    for (let t = 1; t < len - 3; t += 2.8) rfFace(g, 0, 0, -t, 0.13, 1.2, gold).rotation.x = -Math.PI / 2;
  }
  const oil = MATS.rfOil || (MATS.rfOil = std({ color: 0x303632, metalness: 0.26, roughness: 0.19 }));
  for (const [x, z] of [[-68,-47],[-84,2],[-66,31],[-50,45],[55,-52],[88,-27],[62,-33],[67,19],[48,19],[80,51]]) {
    for (let i = 0; i < 6; i++) {
      const r = i ? 0.12 + srand() * 0.46 : 1.95, geo = new THREE.CircleGeometry(r, 24), p = geo.attributes.position;
      for (let k = 1; k < p.count - 1; k++) {
        const f = 0.67 + srand() * 0.5;
        p.setXY(k, p.getX(k) * f, p.getY(k) * f);
      }
      p.setXY(p.count - 1, p.getX(1), p.getY(1));
      const m = new THREE.Mesh(geo, oil); m.rotation.x = -Math.PI / 2; m.scale.y = 0.53;
      m.position.set(x + (i ? srand() * 5 - 2.5 : 0), 0.012, z + (i ? srand() * 3 - 1.5 : 0)); DECOR.add(m);
    }
  }
  // Extend selected existing pipe rack posts above the header.
  for (const [x, z, h] of [[-75.88,-24,6],[-72.12,64,6],[-36,35.88,6],[40,-44.88,5.4],
    [100,-41.12,5.4],[69.12,-68,5.4],[50,22.12,5.6],[100,24.88,5.6],[66.88,64,5.6]]) {
    box(x, h + 1.68, z, 0.18, 3.36, 0.18, steel);
    box(x, h + 3.4, z, 2.55, 0.15, 0.18, dark);
    for (const s of [-1, 1]) {
      const g = rfFrame(x + s * 0.69, h + 3.8, z, z > 0 ? Math.PI : 0);
      g.rotation.x = (z > 0 ? -1 : 1) * 0.51;
      lb(g, 1.1, 0.66, 0.28, dark, 0, 0, 0);
      for (const d of [-1, 1]) lb(g, 0.45, 0.53, 0.04, warm, d * 0.25, 0, 0.15);
    }
  }
}

function rfHarbour({ box, cyl, line, warm, red, steel, dark }) {
  const water = rfPaint('rfInlet', 512, 512, c => {
    c.fillStyle = '#30505b'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4600; i++) {
      const x = srand() * 512, y = srand() * 512, w = 2 + srand() * 55;
      c.fillStyle = i % 17 ? (i % 2 ? '#09263370' : '#849b9e36') : '#ffc58e75';
      c.fillRect(x, y, w, 1.6); c.fillRect(x - 512, y, w, 1.6);
    }
  }, false, { roughness: 0.31, metalness: 0.16 });
  rfFace(DECOR, 0, 0.052, -312, 1100, 476, water, 31, 27).rotation.x = -Math.PI / 2;
  const city = MATS.rfSkyline || (MATS.rfSkyline = new THREE.MeshBasicMaterial({ fog: false }));
  city.color.setRGB(0.1, 0.09, 0.098);   // 不吃霧:不然遠景會被霧色洗成白色
  for (let k = 0; k < 86; k++) {
    const a = -0.24 + k * (Math.PI + 0.48) / 85, r = 168 + srand() * 60;
    const x = r * Math.cos(a), z = r * Math.sin(a), h = 11 + Math.pow(srand(), 2) * 53;
    box(x, h / 2, z, 7 + srand() * 14, h, 12, city);
    if (k % 3) box(x, h + 1, z, 5, 3, 7, city);
    if (k % 5 === 0) { box(x, h + 4, z, 0.49, 8, 0.49, city); box(x, h + 8, z, 0.6, 0.5, 0.6, red); }
  }
  // Container gantries on the two breakwaters, leaving open water between.
  for (const s of [-1, 1]) {
    box(158 * s, 1.25, -115, 92, 2.5, 92, city);
    for (let k = 0; k < 3; k++) {
      const x = s * (124 + k * 22), z = -99 - 24 * k, y = 26 + k * 3;
      for (const dx of [-7, 7]) for (const dz of [-4, 4]) line([x + dx, 2, z + dz], [x + dx * 0.49, y, z + dz], 0.84, city);
      box(x, y, z, 12, 3, 11, city); box(x + s * 6, y + 3, z, 7, 4, 7, city);
      box(x - s * 13, y + 0.8, z, 52, 1.2, 3.6, city);
      box(x, y + 8, z, 1.14, 16, 2, city); box(x, y + 16.2, z, 0.72, 0.66, 0.72, red);
      for (const d of [-38, -21, 12]) line([x, y + 15, z], [x + s * d, y + 1, z], 0.19, city);
      for (const d of [-24, -21]) line([x + s * d, y, z], [x + s * d, y - 9, z], 0.1, city);
      box(x - 22.5 * s, y - 9, z, 5, 0.8, 2, city);
    }
  }
  const smoke = rfPaint('rfStackMist', 256, 512, c => {
    for (let i = 0; i < 98; i++) {
      const t = i / 98, x = 28 + 161 * t + Math.sin(t * 15) * 10, y = 510 - t * 455;
      const r = 9 + t * 42, g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(49,50,53,' + (0.23 * (1 - t)) + ')'); g.addColorStop(1, '#393a3c00');
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }, true, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
  for (const [x, z, h] of [[-124,-35,35],[-131,-27,49],[-73,99,37],[-62,100,48],[51,113,43],[117,69,51],[124,56,40],[129,-17,34]]) {
    cyl(x, 0, z, 2.25, 1.21, h, city, 12);
    for (const y of [h - 10, h - 5]) cyl(x, y, z, 1.6, 1.56, 2.45, MATS.rfWht, 12);
    cyl(x, h, z, 1.49, 1.49, 0.55, MATS.rfRust, 12);
    box(x, h + 0.8, z, 0.66, 0.72, 0.66, red);
    const g = rfFrame(x, h, z, Math.abs(x) > 100 ? 0.96 : 0.25);
    rfFace(g, 8.59, 16.6, 0, 22, 34, smoke);
  }
  for (const [x, z, a, scale] of [[-103,-205,0.34,0.66],[-61,-176,-0.23,1],[-25,-219,0.37,0.57],
    [7,-187,-0.36,0.72],[52,-208,0.16,1.17],[94,-174,-0.48,0.54]]) {
    const g = rfFrame(x, 0, z, a); g.scale.setScalar(scale);
    const hull = lb(g, 39, 5.4, 8, city, 0, 2.1, 0), p = hull.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getX(i) > 0) p.setX(i, 23);
    hull.geometry.computeVertexNormals();
    lb(g, 23, 4.8, 7.8, steel, -4, 7, 0); lb(g, 12, 3, 7, city, 1, 10.5, 0);
    lb(g, 3, 6, 4, dark, -10, 11, 0); lb(g, 0.33, 10, 0.33, dark, 4, 14, 0);
    lb(g, 5, 0.3, 0.3, dark, 4, 16, 0); lb(g, 0.48, 0.48, 0.48, red, 4, 19, 0);
    for (let i = 0; i < 10; i++) lb(g, 1.22, 0.61, 0.16, i % 3 ? warm : city, -13 + 2 * i, 7.5, 3.94);
  }
}

// 第七章撞進碼頭的霧港號:船艏插進堤岸,船身往海面延伸
function rfWreckShip() {
  const g = new THREE.Group(), L = 92, B = 23, white = ckPaint(0xd9d6cc, 0.15, 0.6, 1); g.position.set(-84, 0.4, -118.5); g.rotation.order = 'YXZ'; g.rotation.set(-0.045, -Math.PI / 2, 0.03); DECOR.add(g);
  const H = ckHull(g, { L, B, free: 4.6, draft: 1.2, sheer: 2.4, rake: 4, bul: 0.9, hull: ckHullMat(0x1f2f45), stripe: ckHullMat(0xd9d6cc), deck: ckPaint(0x4d5a52, 0.05, 0.9, 1) }), d = 4.7;
  ckDeckBox(g, -8, d, 0, 62, 4.2, B * 0.84, 1); ckDeckBox(g, -10, d + 4.2, 0, 54, 3.4, B * 0.72, 1); ckDeckBox(g, 14, d + 7.6, 0, 11, 3.2, B * 0.9, 1);
  ckCyl(g, 2.1, 2.5, 6.4, 'y', ckPaint(0x7a2420, 0.2, 0.6, 1), -20, d + 10.6, 0, 20); ckRod(g, [14, d + 10.8, 0], [14, d + 17, 0], 0.15, white); lb(g, 0.4, 0.4, 0.4, ckLit(0xff5a3a, 2), 14, d + 17.2, 0);
  for (const s of [-1, 1]) for (const x of [-30, -14, 2]) { const b = ckMesh(g, new THREE.SphereGeometry(1, 14, 8), ckPaint(0xc4541e, 0.05, 0.5), x, d + 5.4, s * B * 0.47); b.scale.set(3.2, 1.1, 1.05); }
  for (const s of [-1, 1]) ckFace(g, 33, 4.3, s * (H.half(0.86) + 0.25), 11, 2.7, s > 0 ? 0.3 : Math.PI - 0.3, ckName('霧港號', 'FERRY  MIST HARBOUR', ''));
  // 撞碎的堤岸 (只是外觀,堆在圍牆外緣)
  const con = ckPaint(0x8b8a83, 0.05, 0.95, 1);
  for (let i = 0; i < 26; i++) { const a = i * 2.39, r = 2.5 + (i % 7) * 1.05, b = lb(DECOR, 0.6 + (i % 4) * 0.45, 0.4 + (i % 3) * 0.35, 0.7 + (i % 5) * 0.3, con, -84 + Math.cos(a) * r * 1.2, 0.35, -72.4 - Math.abs(Math.sin(a)) * r * 0.45); b.rotation.set(i * 0.7, i * 1.3, i * 0.4); }
}
