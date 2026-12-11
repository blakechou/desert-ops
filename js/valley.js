'use strict';
// ======================================================================
//  戰爭地圖「山谷戰線」600 × 600 m (原創地圖)
//  南北兩軍基地之間是一條綠色河谷,東西兩側是高山稜線,中間有丘陵把戰場切成數條路線
//  據點:A 前哨站、B 鋸木廠、C 農場、D 河谷村、E 工廠、F 雷達站、G 要塞
// ======================================================================
const VAL = 300;
const VAL_FLAT = [
  [-26, 176, 34, 216],        // A 前哨站
  [-176, 88, -122, 136],      // B 鋸木廠
  [122, 80, 180, 130],        // C 農場
  [-82, -22, -10, 38],        // D 河谷村
  [96, -62, 162, 2],          // E 工廠
  [-166, -160, -108, -104],   // F 雷達站
  [-6, -226, 66, -166],       // G 要塞
  [-34, 240, 34, 288],        // CT 基地 (南)
  [-34, -288, 34, -240],      // T 基地 (北)
];
const VAL_HILLS = [
  // 東西兩側的高山稜線
  [-262, 200, 16, 62], [-268, 60, 18, 66], [-262, -90, 17, 64], [-256, -220, 15, 60],
  [262, 210, 15, 60], [270, 70, 18, 66], [262, -80, 17, 62], [258, -220, 16, 60],
  // 中間的丘陵:把戰場切成左、中、右三條路線
  [-80, 150, 7, 30], [80, 160, 6, 28], [40, 60, 8, 34], [-140, 20, 7, 32], [190, 10, 8, 34],
  [60, -100, 9, 36], [-60, -100, 7, 30], [-200, -150, 6, 28], [150, -170, 9, 36], [-100, 230, 5, 26], [110, 240, 6, 28],
  [0, -120, 4, 20], [-30, 90, 4.5, 22], [100, 30, 4, 20],
];

MAPDEFS.valley = {
  name: '山谷戰線', sub: '戰爭專用大地圖 600 × 600 m', br: true, war: true, noCity: true,
  bounds: { minX: -VAL, maxX: VAL, minZ: -VAL, maxZ: VAL },
  layout: { x0: -VAL - 1, z0: -VAL - 1, w: VAL * 2 + 2, h: VAL * 2 + 2 },
  walk: [[-VAL - 1, -VAL - 1, VAL + 1, VAL + 1]],
  terrain: { hills: VAL_HILLS, flat: VAL_FLAT, palette: 'grass' },
  sites: { A: { x1: 0, z1: 0, x2: 0, z2: 0, plant: [0, 0], hide: true }, B: { x1: 0, z1: 0, x2: 0, z2: 0, plant: [0, 0], hide: true } },
  spawn: { T: { x: 0, z: -262 }, CT: { x: 0, z: 262 } },
  hostages: [], hostageRoom: [0, 0], rescue: { x: 0, z: 0, r: 0 },
  pts: {
    tsp: [0, -262], ctsp: [0, 262], A: [0, 0], B: [0, 0], center: [-46, 8],
    ctb: [0, 262], tb: [0, -262], fa: [4, 196], fb: [-150, 112], fc: [150, 104], fd: [-46, 8], fe: [128, -30], ff: [-136, -132], fg: [30, -196],
    s1: [-60, 230], s2: [70, 220], m1: [-100, 60], m2: [40, 120], m3: [150, 40], m4: [-30, -60], m5: [80, -120], m6: [-90, -180], m7: [100, -220], m8: [-190, 40], m9: [200, -60],
  },
  trails: [['ctb', 'fa', 'm2', 'fd', 'm4', 'fg', 'tb'], ['ctb', 's1', 'fb', 'm8', 'ff', 'm6', 'tb'], ['ctb', 's2', 'fc', 'm3', 'fe', 'm5', 'tb'], ['fb', 'm1', 'fd', 'fe', 'm9'], ['fa', 'fc'], ['fa', 'fb'], ['fd', 'ff'], ['fe', 'fg'], ['ff', 'fg'], ['fc', 'm3', 'm9'], ['fg', 'm7', 'tb']],
  ai: {
    routes: { A: [['center', 'A']], B: [['center', 'B']] }, entrances: { A: ['center'], B: ['center'] }, ctSetups: [[['center'], 'fd']],
    lurk: [['center'], 'fd'], ctPush: ['center'], csHold: ['center'], rescueVia: 'center', rescueAlt: 'center', tCsHold: 'center', smoke: { A: 'center', B: 'center' }, hostageEnt: ['center'],
  },
  theme: { tex: { wall: 'wall_plaster', wall2: 'wall_brick', ground: 'ground_sand', concrete: 'concrete', crate: 'crate', container: 'container' }, albedo: { wall: 0.55, wall2: 0.42 }, sun: 0xfff2e0, sunI: 2.5, hemi: [0xbcd2ee, 0x6f7a4a, 0.75], fog: 0xb9c8d2, fogD: 0.0014, sunDir: [0.45, 0.7, 0.45] },
  build() {
    BR.spots = []; BR.res = []; islMats(); BLOCK_Y = 0;
    BR.vehSpots = [];
    // ===== 兩軍基地:車庫 + 沙包 + 貨櫃 =====
    for (const s of [1, -1]) {
      const z = 262 * s;
      brWarehouse(-22, z + 14 * s, 18, 12, true, 'wall2');
      for (const [x, dz, ax] of [[18, 12, false], [24, 12, false], [26, -6, true]]) { container(x, z + dz * s, ax, 0); brReserve(x - 3.2, z + dz * s - 3.2, x + 3.2, z + dz * s + 3.2); }
      addSandbags(-10, z - 24 * s - 0.3, 10, z - 24 * s + 0.3); flushBags();
      brTower(-30, z - 18 * s); brTower(30, z - 18 * s);
      cratesAt([[-8, z + 6 * s, 1.2], [-9.3, z + 6 * s, 1.0], [8, z + 8 * s, 1.2]]);
    }
    // ===== A 前哨站:沙包陣地 + 兩間小屋 + 瞭望塔 =====
    brHouse(-14, 186, 10, 8, 1); brHouse(20, 206, 10, 8, 2);
    brTower(14, 184); brTower(-12, 208);
    addSandbags(-4, 192, 4, 192.6); addSandbags(-4, 200, 4, 200.6); addSandbags(-4.6, 192, -4, 200.6); addSandbags(4, 192, 4.6, 196); flushBags();
    for (const [x, z, ax] of [[22, 190, false], [-20, 200, true]]) { container(x, z, ax, 0); brReserve(x - 3.2, z - 3.2, x + 3.2, z + 3.2); }
    cratesAt([[8, 198, 1.2], [9.3, 198, 1.0], [-6, 186, 1.2]]); barrelsAt([[10, 188, 1], [-8, 210, 0]]);
    // ===== B 鋸木廠:大廠房 + 原木堆 + 木頭圍籬 =====
    brWarehouse(-158, 100, 26, 14, true, 'wall2');
    for (const [x, z, ax] of [[-136, 102, true], [-136, 112, true], [-140, 124, false], [-166, 124, false], [-152, 126, true]]) brLogs(x, z, ax);
    brHouse(-128, 128, 10, 8, 1);
    brFence(-174, 88, -174, 136); brFence(-174, 136, -124, 136);
    brCyl(-170, 116, 2.4, 6, ISL_MATS.metal);
    cratesAt([[-146, 114, 1.2], [-147.3, 114, 1.0], [-130, 92, 1.2]]);
    // ===== C 農場:農舍 + 穀倉 + 乾草捆 + 圍籬 =====
    brHouse(166, 92, 12, 10, 2); brWarehouse(136, 116, 20, 12, true, 'wall');
    brCyl(170, 120, 3, 10, ISL_MATS.white, 0, 3); brCyl(162, 122, 2.4, 8, ISL_MATS.metal);
    for (const [x, z, r] of [[146, 92, 0], [150, 94, 1.2], [140, 98, 0.4], [156, 106, 1.57], [128, 96, 0.8]]) brHay(x, z, r);
    brFence(122, 80, 180, 80); brFence(122, 80, 122, 104); brFence(180, 80, 180, 130);
    addCar(152, 84, 0.2); barrelsAt([[132, 106, 1]]);
    // ===== D 河谷村:廣場 + 兩排房子 =====
    fountain(-46, 8); for (const [x, z] of [[-53, 1], [-39, 1], [-53, 15], [-39, 15]]) cypress(x, z, 6);
    brReserve(-50, 4, -42, 12);
    for (const [x, z, w, d, f] of [[-72, -12, 12, 10, 2], [-54, -12, 10, 9, 1], [-36, -14, 12, 10, 2], [-18, -10, 10, 9, 1], [-72, 28, 12, 10, 1], [-54, 30, 10, 9, 2], [-36, 30, 12, 10, 1], [-18, 26, 10, 9, 2], [-74, 8, 10, 12, 1], [-18, 8, 10, 10, 2]]) brHouse(x, z, w, d, f);
    addCar(-60, 20, Math.PI / 2 + 0.1); addCar(-30, -2, Math.PI / 2 - 0.1);
    cratesAt([[-44, -3, 1.2], [-45.3, -3, 1.0], [-62, 2, 1.2]]); barrelsAt([[-28, 18, 1], [-66, -2, 0]]);
    // ===== E 工廠:兩棟廠房 + 儲槽 + 煙囪 + 貨櫃 =====
    brWarehouse(112, -46, 26, 14, true, 'wall2'); brWarehouse(148, -18, 14, 24, false, 'wall2');
    brCyl(150, -52, 4, 9, ISL_MATS.white, 0, 4); brCyl(140, -52, 3, 7, ISL_MATS.metal);
    brCyl(104, -10, 1.1, 18, ISL_MATS.dark);
    for (const [x, z, ax, lv] of [[120, -16, true, 0], [120, -16, true, 1], [108, -24, false, 0], [130, -4, true, 0]]) { container(x, z, ax, lv); if (!lv) brReserve(x - 3.2, z - 3.2, x + 3.2, z + 3.2); }
    cratesAt([[126, -30, 1.2], [127.3, -30, 1.0], [100, -34, 1.2], [138, -36, 1.2]]); barrelsAt([[134, -28, 1], [116, -2, 1], [102, -56, 0]]);
    // ===== F 雷達站:圍牆 + 雷達塔 + 掩體 =====
    brWall(-164, -158, -142, -157.4); brWall(-130, -158, -110, -157.4); brWall(-164, -106.6, -142, -106); brWall(-130, -106.6, -110, -106);
    brWall(-164, -158, -163.4, -138); brWall(-164, -126, -163.4, -106); brWall(-110.6, -158, -110, -138); brWall(-110.6, -126, -110, -106);
    brCyl(-136, -132, 1.4, 14, ISL_MATS.metal);
    { const dish = new THREE.Mesh(new THREE.SphereGeometry(4.5, 18, 10, 0, TAU, 0, 0.9), ISL_MATS.white); dish.position.set(-136, 14 + 2.2, -132); dish.rotation.x = -0.7; dish.castShadow = true; DECOR.add(dish); }
    brHouse(-150, -146, 10, 8, 1); brHouse(-122, -118, 10, 8, 2);
    addSandbags(-140, -122, -132, -121.4); addSandbags(-140, -143, -132, -142.4); flushBags();
    cratesAt([[-126, -140, 1.2], [-146, -122, 1.2], [-147.3, -122, 1.0]]);
    // ===== G 要塞:石牆圍出的堡壘,四角塔,中間主堡 =====
    { const x1 = -2, x2 = 62, z1 = -222, z2 = -170, g = 5;
      brWall(x1, z1, 30 - g, z1 + 0.8, 4, 'wall2'); brWall(30 + g, z1, x2, z1 + 0.8, 4, 'wall2');
      brWall(x1, z2 - 0.8, 30 - g, z2, 4, 'wall2'); brWall(30 + g, z2 - 0.8, x2, z2, 4, 'wall2');
      brWall(x1, z1, x1 + 0.8, -196 - g, 4, 'wall2'); brWall(x1, -196 + g, x1 + 0.8, z2, 4, 'wall2');
      brWall(x2 - 0.8, z1, x2, -196 - g, 4, 'wall2'); brWall(x2 - 0.8, -196 + g, x2, z2, 4, 'wall2');
      for (const [x, z] of [[x1 + 3, z1 + 3], [x2 - 3, z1 + 3], [x1 + 3, z2 - 3], [x2 - 3, z2 - 3]]) brTower(x, z, 6);
      brHouse(46, -210, 12, 9, 2); brHouse(12, -182, 10, 8, 1);
      addSandbags(24, -190, 36, -189.4); addSandbags(24, -203, 36, -202.4); flushBags();
      cratesAt([[20, -200, 1.2], [21.3, -200, 1.0], [42, -188, 1.2]]); barrelsAt([[50, -180, 1], [8, -214, 0]]); }
    // ===== 路邊的小農舍 =====
    for (const [x, z, f] of [[-96, 64, 1], [44, 128, 1], [170, 40, 2], [-40, -58, 1], [86, -124, 1], [-196, 44, 1], [-92, -186, 2], [206, -64, 1]]) brHouse(x, z, 10, 8, f);
    brPoles([[-6, 240], [2, 222], [4, 206]]); brPoles([[-46, 30], [-36, 70], [-16, 120], [0, 170]]); brPoles([[128, -6], [140, 40], [150, 80]]); brPoles([[-136, -104], [-142, -60], [-148, 0], [-150, 60]]);
    // ===== 森林、岩石、木箱 =====
    for (const [cx, cz, r, n] of [[-80, 150, 30, 22], [80, 160, 28, 18], [40, 60, 30, 22], [-140, 20, 28, 18], [190, 10, 30, 20], [60, -100, 32, 24], [-60, -100, 28, 18], [-200, -150, 26, 16], [150, -170, 30, 20], [-100, 230, 24, 14], [110, 240, 24, 14],
      [-230, 150, 40, 24], [-236, -20, 40, 24], [230, 150, 40, 24], [236, -140, 40, 24], [0, -60, 20, 10], [-200, 230, 30, 14], [210, -250, 30, 14]]) {
      for (let i = 0, k = 0; i < n * 6 && k < n; i++) { const a = srand() * TAU, d = Math.sqrt(srand()) * r, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (!brFree(x, z, 1.6)) continue; brTree(x, z, srange(6, 11), srand() < 0.65 ? 'pine' : 'oak'); k++; }
    }
    for (let i = 0, n = 0; i < 900 && n < 120; i++) { const x = srange(-VAL + 10, VAL - 10), z = srange(-VAL + 10, VAL - 10); if (!brFree(x, z, 1.5)) continue; brTree(x, z, srange(5, 9)); n++; }
    for (let i = 0, n = 0; i < 800 && n < 110; i++) { const x = srange(-VAL + 10, VAL - 10), z = srange(-VAL + 10, VAL - 10); if (!brFree(x, z, 4)) continue; brRock(x, z, srange(1.6, 4.8)); n++; }
    for (let i = 0, n = 0; i < 500 && n < 50; i++) {
      const x = srange(-VAL + 10, VAL - 10), z = srange(-VAL + 10, VAL - 10); if (!brFree(x, z, 2)) continue;
      const y = terrainH(x, z); BLOCK_Y = y - 0.15; crate(x, z, srange(1.0, 1.3)); BLOCK_Y = 0; brReserve(x - 0.7, z - 0.7, x + 0.7, z + 0.7); n++;
    }
    // ===== 地圖邊緣:岩壁 =====
    for (let a = -VAL - 14; a < VAL + 14; a += 8) {
      for (const [x, z] of [[a, -VAL - 7], [a, VAL + 7], [-VAL - 7, a], [VAL + 7, a]]) { const s = srange(8, 13), y = terrainH(x, z); addBlock(x - s / 2, z - s / 2, x + s / 2, z + s / 2, srange(10, 22) + y, 'rock', -0.5, { ao: false }); }
    }
  },
};
