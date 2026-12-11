'use strict';
// ======================================================================
//  吃雞模式 (大逃殺):飛機跳傘 → 只有刀開局 → 撿地上裝備 / 擊殺掉落 → 毒圈定時縮小 → 活到最後
//  地圖「荒野島嶼」280 × 280 m:中央鎮、港口、軍事基地、農莊、小村、加油站、採石場、工廠、學校
// ======================================================================
function isEnemy(a, b) {
  if (!a || !b || a === b) return false;
  if (a.drop === 'plane' || b.drop === 'plane') return false;
  return game.mode === 'br' ? true : a.team !== b.team;
}
const BR_R = [205, 120, 72, 42, 20, 7];          // 各階段毒圈半徑
const BR_WAIT = [80, 55, 45, 35, 28];             // 每階段縮圈前的等待秒數
const BR_SHRINK = [45, 36, 30, 24, 20];           // 縮圈時間
const BR_DPS = [1.5, 3, 5, 8, 12];                // 圈外每秒扣血
const BR_KINDS = { armor: 1, med: 1, ammo: 1 };
const BR = {
  plane: null, zone: null, planeMesh: null, zoneMesh: null, nextRing: null, spots: [], res: [], chutes: new Map(),
  winner: null, gasT: 0, mapOpen: false, startT: 0, total: 0, snapN: 0,
};

// ---------------------------------------------------------------------
//  地圖建造工具
// ---------------------------------------------------------------------
function brSpot(x, y, z) { BR.spots.push([x, y, z]); }
function brReserve(x1, z1, x2, z2) { BR.res.push([x1 - 2, z1 - 2, x2 + 2, z2 + 2]); }
function brFree(x, z, r = 2) {
  if (Math.abs(x) > 134 || Math.abs(z) > 134) return false;
  for (const [a, b, c, d] of BR.res) if (x + r > a && x - r < c && z + r > b && z - r < d) return false;
  return true;
}
// 房子:門在南北兩面、樓梯靠西牆;floors = 1 或 2
function brHouse(cx, cz, w, d, floors = 1, mat) {
  const x1 = cx - w / 2, x2 = cx + w / 2, z1 = cz - d / 2, z2 = cz + d / 2, H = 3.3, top = H * floors, t = 0.3;
  mat = mat || (srand() < 0.5 ? 'wall' : 'wall2');
  brReserve(x1, z1, x2, z2);
  addBlock(x1, z1, x2, z2, 0.04, 'wood', 0, { ao: false });
  const win = (a1, a2, skip) => {
    const out = [];
    for (let f = 0; f < floors; f++) for (let a = a1 + 1.4; a < a2 - 2.2; a += 3.4) {
      if (skip && f === 0 && a + 1.2 > skip[0] - 0.3 && a < skip[1] + 0.3) continue;
      out.push([a, a + 1.2, f * H + 1.1, f * H + 2.1]);
    }
    return out;
  };
  const dN = [cx - 0.9 + w * 0.12, cx + 0.9 + w * 0.12], dS = [cx - 0.9 - w * 0.15, cx + 0.9 - w * 0.15];
  holeWall('x', z1, x1, x2, [[dN[0], dN[1], 0, 2.4]].concat(win(x1, x2, dN)), top, mat, t);
  holeWall('x', z2, x1, x2, [[dS[0], dS[1], 0, 2.4]].concat(win(x1, x2, dS)), top, mat, t);
  holeWall('z', x1, z1, z2, floors > 1 ? win(z1 + 5, z2) : win(z1, z2), top, mat, t);
  holeWall('z', x2, z1, z2, win(z1, z2), top, mat, t);
  if (floors > 1) {
    const L = 4.2, sz1 = z1 + 0.5, sz2 = sz1 + L, sx2 = x1 + 1.5;
    stairs(x1 + 0.15, sz1, sx2, sz2, '+z', H, 'wood');
    slab(sx2, z1 + 0.15, x2 - 0.15, z2 - 0.15, H, 0.25, 'wood');
    slab(x1 + 0.15, sz2, sx2, z2 - 0.15, H, 0.25, 'wood');
    railing(sx2 + 0.05, sz1, sx2 + 0.05, sz2 - 1.0, H, 0.95);
    brSpot(cx + w * 0.2, H + 0.05, cz - d * 0.15); brSpot(cx - w * 0.15, H + 0.05, cz + d * 0.25);
  }
  slab(x1 - 0.25, z1 - 0.25, x2 + 0.25, z2 + 0.25, top + 0.3, 0.3, 'concrete');
  // 家具 (掩體)
  crate(x2 - 1.0, z1 + 1.0, 1.0); addBlock(cx - 1.2, cz - 0.5, cx + 0.6, cz + 0.4, 0.8, 'wood');
  brSpot(cx + w * 0.25, 0.05, cz + d * 0.2); brSpot(cx - w * 0.1, 0.05, cz - d * 0.25);
}
// 倉庫:兩端大門、高窗
function brWarehouse(cx, cz, w, d, alongX = true) {
  const x1 = cx - w / 2, x2 = cx + w / 2, z1 = cz - d / 2, z2 = cz + d / 2, H = 6.5;
  brReserve(x1, z1, x2, z2);
  addBlock(x1, z1, x2, z2, 0.04, 'concrete', 0, { ao: false });
  const hi = (a1, a2) => { const o = []; for (let a = a1 + 2; a < a2 - 3; a += 5) o.push([a, a + 2.2, 4.0, 5.2]); return o; };
  if (alongX) {
    holeWall('z', x1, z1, z2, [[cz - 2, cz + 2, 0, 4.2]], H, 'wall2', 0.4); holeWall('z', x2, z1, z2, [[cz - 2, cz + 2, 0, 4.2]], H, 'wall2', 0.4);
    holeWall('x', z1, x1, x2, hi(x1, x2).concat([[cx + 3, cx + 4.6, 0, 2.4]]), H, 'wall2', 0.4); holeWall('x', z2, x1, x2, hi(x1, x2), H, 'wall2', 0.4);
  } else {
    holeWall('x', z1, x1, x2, [[cx - 2, cx + 2, 0, 4.2]], H, 'wall2', 0.4); holeWall('x', z2, x1, x2, [[cx - 2, cx + 2, 0, 4.2]], H, 'wall2', 0.4);
    holeWall('z', x1, z1, z2, hi(z1, z2).concat([[cz + 3, cz + 4.6, 0, 2.4]]), H, 'wall2', 0.4); holeWall('z', x2, z1, z2, hi(z1, z2), H, 'wall2', 0.4);
  }
  slab(x1 - 0.3, z1 - 0.3, x2 + 0.3, z2 + 0.3, H + 0.35, 0.35, 'concrete');
  // 內部貨架 + 木箱
  const n = Math.max(2, Math.floor((alongX ? w : d) / 7));
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n;
    if (alongX) { const x = x1 + w * k; crateStack(x - 1.2, z1 + 1.2, x + 1.2, z1 + 2.4, srand() < 0.5 ? 2.4 : 1.2); crateStack(x - 1.2, z2 - 2.4, x + 1.2, z2 - 1.2, 1.2); brSpot(x, 0.05, cz + srange(-1.5, 1.5)); }
    else { const z = z1 + d * k; crateStack(x1 + 1.2, z - 1.2, x1 + 2.4, z + 1.2, srand() < 0.5 ? 2.4 : 1.2); crateStack(x2 - 2.4, z - 1.2, x2 - 1.2, z + 1.2, 1.2); brSpot(cx + srange(-1.5, 1.5), 0.05, z); }
  }
}
// 瞭望塔:樓梯上到 5 m 平台
function brTower(x, z) {
  const P = 1.8, top = 5.2, L = 6.2;
  brReserve(x - P, z - P, x + P, z + P + L);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) addBlock(x + dx * P - 0.15 * (dx + 1), z + dz * P - 0.15 * (dz + 1), x + dx * P + 0.15 * (1 - dx), z + dz * P + 0.15 * (1 - dz), top - 0.3, 'wood');
  slab(x - P, z - P, x + P, z + P, top, 0.3, 'wood');
  stairs(x - 0.7, z + P, x + 0.7, z + P + L, '-z', top, 'wood');
  railing(x - P, z - P, x + P, z - P, top, 1.0); railing(x - P, z - P, x - P, z + P, top, 1.0); railing(x + P, z - P, x + P, z + P, top, 1.0);
  railing(x - P, z + P, x - 0.75, z + P, top, 1.0); railing(x + 0.75, z + P, x + P, z + P, top, 1.0);
  addBlock(x - P - 0.1, z - P - 0.1, x + P + 0.1, z + P + 0.1, 0.15, 'wood', top + 2.3, { ao: false });
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) addBlock(x + dx * (P - 0.1) - 0.06, z + dz * (P - 0.1) - 0.06, x + dx * (P - 0.1) + 0.06, z + dz * (P - 0.1) + 0.06, 2.3, 'wood', top, { noCollide: true, ao: false });
  brSpot(x, top + 0.05, z);
}
function brRock(x, z, s) {
  const h = s * srange(0.4, 0.9), w = s * srange(0.7, 1.2), d = s * srange(0.7, 1.2);
  addBlock(x - w / 2, z - d / 2, x + w / 2, z + d / 2, h, 'rock', 0, { ao: false });
  if (srand() < 0.5) addBlock(x - w * 0.3 + srange(-0.5, 0.5), z - d * 0.3, x + w * 0.25, z + d * 0.3, h * 0.55, 'rock', h, { ao: false });
  brReserve(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
}
function brWall(x1, z1, x2, z2, h = 2.8) { addBlock(x1, z1, x2, z2, h, 'wall', 0, { trim: true }); brReserve(x1, z1, x2, z2); }

MAPDEFS.island = {
  name: '荒野島嶼', sub: '吃雞專用大地圖', br: true, noCity: true,
  bounds: { minX: -140, maxX: 140, minZ: -140, maxZ: 140 },
  layout: { x0: -141, z0: -141, w: 282, h: 282 },
  walk: [[-141, -141, 141, 141]],
  sites: { A: { x1: 0, z1: 0, x2: 0, z2: 0, plant: [0, 0], hide: true }, B: { x1: 0, z1: 0, x2: 0, z2: 0, plant: [0, 0], hide: true } },
  spawn: { T: { x: 0, z: 0 }, CT: { x: 0, z: 0 } },
  hostages: [], hostageRoom: [0, 0], rescue: { x: 0, z: 0, r: 0 },
  pts: {
    tsp: [0, 14], ctsp: [0, -14], A: [0, 0], B: [0, 0],
    center: [0, 0], harbor: [95, -95], base: [-97, -97], farm: [-95, 95], village: [100, 98], gas: [-112, 0], quarry: [110, 8], factory: [5, -108], school: [0, 108],
    r1: [0, -60], r2: [0, 60], r3: [-60, 0], r4: [60, 0], r5: [-55, -55], r6: [55, -55], r7: [-55, 55], r8: [55, 55],
  },
  trails: [['center', 'r1', 'factory'], ['center', 'r2', 'school'], ['center', 'r3', 'gas'], ['center', 'r4', 'quarry'], ['center', 'r5', 'base'], ['center', 'r6', 'harbor'], ['center', 'r7', 'farm'], ['center', 'r8', 'village'], ['factory', 'harbor'], ['school', 'village'], ['gas', 'farm'], ['gas', 'base'], ['quarry', 'harbor'], ['quarry', 'village']],
  ai: {
    routes: { A: [['center', 'A']], B: [['center', 'B']] }, entrances: { A: ['center'], B: ['center'] }, ctSetups: [[['center'], 'r1']],
    lurk: [['center'], 'r1'], ctPush: ['center'], csHold: ['center'], rescueVia: 'center', rescueAlt: 'center', tCsHold: 'center', smoke: { A: 'center', B: 'center' }, hostageEnt: ['center'],
  },
  theme: { tex: { wall: 'wall_plaster', wall2: 'wall_brick', ground: 'ground_sand', concrete: 'concrete', crate: 'crate', container: 'container' }, albedo: { wall: 0.55, wall2: 0.42 }, sun: 0xfff0dc, sunI: 2.6, hemi: [0xc0d4ee, 0xa89070, 0.72], fog: 0xc2ccd4, fogD: 0.0021, sunDir: [-0.4, 0.72, 0.5] },
  build() {
    BR.spots = []; BR.res = [];
    // ===== 中央鎮:廣場 + 兩排房子 =====
    fountain(0, 0); for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) cypress(x, z, 6);
    brReserve(-4, -4, 4, 4);
    for (const [x, z, w, d, f] of [[-30, -28, 14, 11, 2], [-8, -28, 12, 10, 1], [14, -28, 14, 11, 2], [35, -28, 12, 10, 1], [-30, 28, 14, 11, 1], [-8, 28, 12, 10, 2], [14, 28, 14, 11, 1], [35, 28, 12, 10, 2], [-33, 0, 12, 12, 2], [34, 0, 12, 12, 1]]) brHouse(x, z, w, d, f);
    addCar(-18, -14, Math.PI / 2 + 0.05); addCar(22, 14, Math.PI / 2 - 0.08); addCar(4, -15, Math.PI / 2 + 0.1);
    cratesAt([[-14, 8, 1.2], [-15.2, 8, 1.0], [12, -8, 1.2], [20, -12, 1.0], [-22, 13, 1.0]]);
    for (const [x, z] of [[-14, 8], [12, -8], [20, -12], [-22, 13]]) brSpot(x + 1.5, 0.05, z);
    // ===== 港口 (東北):倉庫 + 貨櫃 =====
    brWarehouse(94, -114, 28, 15, true); brWarehouse(122, -84, 15, 24, false);
    for (const [x, z, ax, lv] of [[78, -88, true, 0], [78, -88, true, 1], [86, -80, false, 0], [96, -92, true, 0], [96, -88.5, true, 0], [96, -88.5, true, 1], [106, -72, false, 0], [84, -66, true, 0], [72, -76, false, 0], [110, -100, true, 0]]) { container(x, z, ax, lv); if (!lv) brReserve(x - 3.2, z - 3.2, x + 3.2, z + 3.2); }
    for (const [x, z] of [[90, -84], [101, -80], [80, -72], [90, -100]]) brSpot(x, 0.05, z);
    brTower(70, -100);
    // ===== 軍事基地 (西北):圍牆 + 營房 + 瞭望塔 =====
    const B0 = -126, B1 = -70, g = 3;
    brWall(B0, B0, -98 - g, B0 + 0.6); brWall(-98 + g, B0, B1, B0 + 0.6);
    brWall(B0, B1 - 0.6, -98 - g, B1); brWall(-98 + g, B1 - 0.6, B1, B1);
    brWall(B0, B0, B0 + 0.6, -98 - g); brWall(B0, -98 + g, B0 + 0.6, B1);
    brWall(B1 - 0.6, B0, B1, -98 - g); brWall(B1 - 0.6, -98 + g, B1, B1);
    brHouse(-110, -112, 18, 9, 1, 'wall2'); brHouse(-84, -112, 12, 9, 2, 'wall2'); brHouse(-112, -84, 12, 9, 1, 'wall2');
    brTower(-121, -78); brTower(-76, -121);
    addSandbags(-100, -96, -94, -95.4); addSandbags(-90, -90, -89.4, -84); flushBags();
    cratesAt([[-92, -100, 1.2], [-93.2, -100, 1.2], [-92.6, -100, 1.0, 1.2], [-82, -90, 1.2], [-104, -88, 1.0]]);
    for (const [x, z] of [[-96, -98], [-86, -92], [-100, -86], [-94, -104]]) brSpot(x, 0.05, z);
    slab(-100, -100, -94, -94, 0.08, 0.08, 'concrete');
    // ===== 農莊 (西南) =====
    brHouse(-104, 100, 13, 11, 2); brWarehouse(-78, 114, 16, 18, false);
    for (let i = 0; i < 5; i++) { addBlock(-120 + i * 6, 70, -116 + i * 6, 71, 0.9, 'wood'); }
    for (const [x, z] of [[-90, 84], [-84, 90], [-112, 118]]) { crateStack(x - 1.2, z - 1.2, x + 1.2, z + 1.2, srand() < 0.5 ? 2.4 : 1.2); brReserve(x - 1.2, z - 1.2, x + 1.2, z + 1.2); brSpot(x + 2, 0.05, z); }
    brTower(-122, 82);
    // ===== 小村 (東南) =====
    for (const [x, z, w, d, f] of [[84, 84, 12, 10, 1], [104, 80, 12, 10, 2], [122, 100, 10, 10, 1], [88, 110, 12, 10, 2], [110, 120, 12, 9, 1]]) brHouse(x, z, w, d, f);
    addCar(96, 96, 0.3);
    // ===== 加油站 (西) =====
    for (const [x, z] of [[-114, -6], [-104, -6], [-114, 6], [-104, 6]]) addBlock(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 4.6, 'concrete');
    slab(-117, -9, -101, 9, 5.0, 0.4, 'concrete'); brReserve(-117, -9, -101, 9);
    addBlock(-111, -2, -107, 2, 1.4, 'concrete'); brSpot(-109, 0.05, 4);
    brHouse(-128, 0, 9, 12, 1); addCar(-96, 3, 0.1);
    // ===== 採石場 (東) =====
    for (let i = 0; i < 14; i++) brRock(112 + srange(-16, 16), 8 + srange(-20, 20), srange(2.5, 6));
    brTower(98, 30);
    for (let i = 0; i < 4; i++) brSpot(112 + srange(-14, 14), 0.05, 8 + srange(-18, 18));
    // ===== 工廠 (北) =====
    brWarehouse(-6, -112, 26, 16, true); brWarehouse(26, -104, 14, 22, false);
    for (const [x, z, ax, lv] of [[-30, -100, false, 0], [-30, -100, false, 1], [10, -92, true, 0], [44, -118, false, 0]]) { container(x, z, ax, lv); if (!lv) brReserve(x - 3.2, z - 3.2, x + 3.2, z + 3.2); }
    // ===== 學校 (南) =====
    brHouse(0, 112, 26, 11, 2, 'wall2'); brHouse(-30, 106, 10, 10, 1); brHouse(30, 106, 10, 10, 1);
    brWall(-20, 96, -2, 96.5, 1.6); brWall(2, 96, 20, 96.5, 1.6);
    // ===== 零散房屋 =====
    for (const [x, z, w, d, f] of [[-62, -30, 10, 9, 1], [60, 30, 11, 9, 2], [-56, 56, 10, 9, 1], [62, -52, 10, 9, 1], [-20, 70, 10, 9, 1], [24, -68, 10, 9, 1], [-76, 30, 10, 9, 2], [72, -14, 10, 9, 1], [-44, -76, 10, 9, 1], [48, 76, 10, 9, 1]]) brHouse(x, z, w, d, f);
    // ===== 隨機岩石、樹木、木箱 =====
    for (let i = 0, n = 0; i < 400 && n < 46; i++) { const x = srange(-132, 132), z = srange(-132, 132); if (!brFree(x, z, 4)) continue; brRock(x, z, srange(1.6, 4.5)); n++; if (srand() < 0.35) brSpot(x + 3, 0.05, z + 3); }
    for (let i = 0, n = 0; i < 600 && n < 110; i++) { const x = srange(-134, 134), z = srange(-134, 134); if (!brFree(x, z, 1.5)) continue; cypress(x, z, srange(5, 8.5)); brReserve(x - 0.5, z - 0.5, x + 0.5, z + 0.5); n++; }
    for (let i = 0, n = 0; i < 300 && n < 30; i++) { const x = srange(-130, 130), z = srange(-130, 130); if (!brFree(x, z, 2)) continue; crate(x, z, srange(1.0, 1.3)); brReserve(x - 0.7, z - 0.7, x + 0.7, z + 0.7); brSpot(x + 1.4, 0.05, z); n++; }
    // ===== 地圖邊緣:岩壁 =====
    for (let a = -150; a < 150; a += 7) {
      for (const [x, z] of [[a, -146], [a, 146], [-146, a], [146, a]]) { const s = srange(6, 11); addBlock(x - s / 2, z - s / 2, x + s / 2, z + s / 2, srange(7, 18), 'rock', 0, { ao: false }); }
    }
    addLamp('+z', 0, -33.5, 3.0);
  },
};

// ---------------------------------------------------------------------
//  地上裝備:防彈衣 / 醫療包 / 彈藥箱
// ---------------------------------------------------------------------
const BR_LOOT = [
  ['glock', 7], ['usp', 6], ['p228', 4], ['deagle', 3], ['fiveseven', 3], ['elites', 2],
  ['mac10', 3], ['tmp', 3], ['mp5', 4], ['ump45', 3], ['p90', 2],
  ['m3', 4], ['xm1014', 2], ['ak47', 3], ['m4a1', 3], ['sg552', 1.5], ['aug', 1.5], ['scout', 2.5], ['awp', 0.7], ['g3sg1', 0.6], ['sg550', 0.6], ['m249', 0.6],
  ['armor:kev', 7], ['armor:helm', 4], ['med:med', 9], ['ammo:ammo', 12], ['nade:he', 3], ['nade:flash', 2.5], ['nade:smoke', 1.5],
];
const BR_LOOT_SUM = BR_LOOT.reduce((s, x) => s + x[1], 0);
function brPickLoot() { let r = Math.random() * BR_LOOT_SUM; for (const [k, w] of BR_LOOT) { r -= w; if (r <= 0) return k; } return 'glock'; }
const BR_MATS = {};
function brItemMesh(kind, id) {
  if (!BR_KINDS[kind]) return null;
  if (!BR_MATS.vest) {
    BR_MATS.vest = std({ color: 0x3d4a2c, roughness: 0.9 }); BR_MATS.helm = std({ color: 0x2f3a26, roughness: 0.6, metalness: 0.2 });
    BR_MATS.med = std({ color: 0xe8e6e0, roughness: 0.5 }); BR_MATS.red = std({ color: 0xc8221c, roughness: 0.6 });
    BR_MATS.ammo = std({ color: 0x4f5a34, roughness: 0.7, metalness: 0.3 }); BR_MATS.brass = std({ color: 0xc89a3a, roughness: 0.35, metalness: 0.8 });
  }
  const g = new THREE.Group(), box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  if (kind === 'armor') {
    box(0.5, 0.12, 0.42, BR_MATS.vest, 0, 0.06, 0); box(0.2, 0.06, 0.12, BR_MATS.vest, -0.14, 0.15, -0.14); box(0.2, 0.06, 0.12, BR_MATS.vest, 0.14, 0.15, -0.14);
    if (id === 'helm') { const h = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 8, 0, TAU, 0, Math.PI / 2), BR_MATS.helm); h.position.set(0.32, 0.02, 0.1); h.castShadow = true; g.add(h); }
  } else if (kind === 'med') { box(0.36, 0.16, 0.26, BR_MATS.med, 0, 0.08, 0); box(0.2, 0.012, 0.06, BR_MATS.red, 0, 0.166, 0); box(0.06, 0.012, 0.2, BR_MATS.red, 0, 0.166, 0); }
  else { box(0.34, 0.2, 0.18, BR_MATS.ammo, 0, 0.1, 0); box(0.12, 0.03, 0.05, BR_MATS.brass, 0, 0.215, 0); }
  return g;
}
function brItemLabel(it) { return it.kind === 'armor' ? (it.id === 'helm' ? '防彈衣 + 頭盔' : '防彈衣') : it.kind === 'med' ? '醫療包 (+60 血)' : '彈藥箱'; }
function brCanTake(a, it) {
  if (it.kind === 'armor') return a.armor < 100 || (it.id === 'helm' && !a.helmet);
  if (it.kind === 'med') return a.hp < 100;
  if (it.kind === 'ammo') return [0, 1].some(s => a.weapons[s] && a.weapons[s].def.mag && a.weapons[s].res < a.weapons[s].def.res);
  return false;
}
function brTake(a, it) {
  if (it.kind === 'armor') { a.armor = 100; if (it.id === 'helm') a.helmet = true; }
  else if (it.kind === 'med') a.hp = Math.min(100, a.hp + 60);
  else for (const s of [0, 1]) { const w = a.weapons[s]; if (w && w.def.mag) w.res = Math.min(w.def.res, w.res + w.def.mag * 2); }
}
function brWeaponItem(id) { const d = WEAPONS[id]; return { def: d, clip: d.mag, res: Math.min(d.res, d.mag * (d.type === 'sniper' ? 1 : 2)), sil: false, burst: false }; }
function brSpawnLoot() {
  for (const [x, y, z] of BR.spots) {
    if (Math.random() > 0.78) continue;
    const k = brPickLoot(), [kind, id] = k.includes(':') ? k.split(':') : ['weapon', k];
    const pos = new V3(x + rand(-0.4, 0.4), y + 0.4, z + rand(-0.4, 0.4));
    const it = spawnItem(kind, id, pos, new V3(0, -1, 0), null, kind === 'weapon' ? brWeaponItem(id) : undefined);
    it.mesh.rotation.y = rand(0, TAU);
  }
}

// ---------------------------------------------------------------------
//  開局:建角色、飛機航線、毒圈
// ---------------------------------------------------------------------
function brSetupActors() {
  const names = shuffle(BOT_NAMES.slice()), n = Math.min(24, game.brN || 16);
  const pskin = game.skin >= 0 ? game.skin : Math.floor(Math.random() * 4);
  player = makeActor(NET.active ? NET.name : '你', game.team, false, pskin); actors.push(player);
  for (let i = 0; i < n - 1; i++) { const tm = Math.random() < 0.5 ? 'CT' : 'T'; actors.push(makeActor(names.pop() || 'Bot' + i, tm, true, Math.floor(Math.random() * 4))); }
  for (const a of actors) { a.skill = DIFF[game.diff]; a.alive = false; }
  return pskin;
}
function brPlanePos(t, out = new V3()) {
  const P = BR.plane, s = clamp((t - P.t0) * P.spd, 0, P.len);
  return out.set(P.ax + P.dx * s, P.alt, P.az + P.dz * s);
}
function brMakePlane(ax, az, bx, bz, alt, spd, t0) {
  const len = Math.hypot(bx - ax, bz - az);
  BR.plane = { ax, az, bx, bz, alt, spd, t0, len, dx: (bx - ax) / len, dz: (bz - az) / len, yaw: Math.atan2(-(bx - ax), -(bz - az)) };
  if (!BR.planeMesh) {
    const g = new THREE.Group(), m = std({ color: 0x8b9488, roughness: 0.6, metalness: 0.35 }), dk = std({ color: 0x2b2f2c, roughness: 0.5, metalness: 0.4 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.4, 18, 16), m); body.rotation.x = Math.PI / 2; g.add(body);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(1.7, 16, 10, 0, TAU, 0, Math.PI / 2), m); nose.rotation.x = -Math.PI / 2; nose.position.z = -9; g.add(nose);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(26, 0.35, 3.2), m); wing.position.set(0, 0.9, -1.5); g.add(wing);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(8, 0.25, 2), m); tail.position.set(0, 1.2, 8); g.add(tail);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.5, 2.4), m); fin.position.set(0, 3, 8); g.add(fin);
    for (const x of [-7, 7]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 3, 12), dk); e.rotation.x = Math.PI / 2; e.position.set(x, 0.3, -2.5); g.add(e); const p = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 0.1), dk); p.position.set(x, 0.3, -4.1); p.userData.prop = true; g.add(p); }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    BR.planeMesh = g; scene.add(g);
  }
  BR.planeMesh.visible = true; BR.planeMesh.rotation.set(0, BR.plane.yaw, 0);
}
function brZoneInit(t) {
  BR.zone = { ph: 0, st: 'wait', cx: 0, cz: 0, r: BR_R[0], fcx: 0, fcz: 0, fr: BR_R[0], ncx: 0, ncz: 0, nr: BR_R[1], t1: t + BR_WAIT[0] };
  brZoneNext(BR.zone);
}
function brZoneNext(z) {
  const nr = BR_R[z.ph + 1], lim = Math.max(0, z.r - nr), lim2 = 130 - nr * 0.7;
  let x, y, k = 0;
  do { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * lim; x = z.cx + Math.cos(a) * d; y = z.cz + Math.sin(a) * d; } while ((Math.abs(x) > lim2 || Math.abs(y) > lim2) && ++k < 40);
  z.ncx = clamp(x, -lim2, lim2); z.ncz = clamp(y, -lim2, lim2); z.nr = nr;
}
function brZoneTick(t) {
  const z = BR.zone; if (!z || z.st === 'done') return;
  if (z.st === 'wait' && t >= z.t1) { z.st = 'shrink'; z.fcx = z.cx; z.fcz = z.cz; z.fr = z.r; z.t0 = t; z.t1 = t + BR_SHRINK[z.ph]; announceBR('毒圈開始縮小!'); }
  if (z.st === 'shrink') {
    const k = clamp((t - z.t0) / (z.t1 - z.t0), 0, 1);
    z.cx = z.fcx + (z.ncx - z.fcx) * k; z.cz = z.fcz + (z.ncz - z.fcz) * k; z.r = z.fr + (z.nr - z.fr) * k;
    if (k >= 1) {
      z.ph++;
      if (z.ph >= BR_WAIT.length) { z.st = 'done'; z.t1 = t + 9999; }
      else { z.st = 'wait'; z.t1 = t + BR_WAIT[z.ph]; brZoneNext(z); announceBR('下一個安全區已標示 — ' + BR_WAIT[z.ph] + ' 秒後縮圈'); }
    }
  }
  game.roundEnd = z.t1;
}
function announceBR(s) { if (!NET.client) { HUD.hint(s, 3); NET.ev({ t: 'hi', s, d: 3 }); } }
function brStart() {
  game.round = 1;
  clearRoundObjects(); if (decals.length > 140) clearDecals();
  for (const c of BR.chutes.values()) c.visible = false;
  brSpawnLoot();
  const t = game.time, ang = Math.random() * TAU, off = rand(-45, 45), dx = Math.cos(ang), dz = Math.sin(ang);
  const ax = -dx * 175 - dz * off, az = -dz * 175 + dx * off, bx = dx * 175 - dz * off, bz = dz * 175 + dx * off;
  brMakePlane(ax, az, bx, bz, 100, 20, t + 1);
  brZoneInit(t);
  BR.winner = null; BR.startT = t; BR.total = actors.filter(a => !a.isHostage).length; BR.gasT = 0;
  const pp = brPlanePos(t);
  for (const a of actors) {
    a.weapons = [null, null, null, null, null]; giveWeapon(a, 'knife'); a.slot = 2; a.lastSlot = 2;
    a.armor = 0; a.helmet = false; a.nades = { he: 0, flash: 0, smoke: 0 }; a.hasKit = false; a.nvg = false; a.nvgOn = false; a.money = 0; syncNades(a);
    a.kills = 0; a.deaths = 0; a.brPlace = 0;
    a.pos.copy(pp); a.vel.set(0, 0, 0); a.tp = (a.tp | 0) + 1; a.inp = null; a.yaw = BR.plane.yaw; a.pitch = -0.25; a.punchP = a.punchY = 0;
    a.hp = 100; a.alive = true; a.crouch = false; a.height = STAND_H; a.eyeH = STAND_EYE; a.onGround = false; a.drop = 'plane';
    a.reloading = false; a.zoom = 0; a.nextFire = 0; a.switchEnd = 0; a.silEnd = 0; a.accum = 0; a.deathT = 0; a.sched = []; a.burstQueue = 0;
    a.blindUntil = 0; a.planting = null; a.target = null; a.targetVis = false; a.path = null; a.goals = []; a.holdUntil = 0; a.curGoal = null; a.pickGoal = null; a.order = null;
    a.model.visible = false; a.model.position.copy(a.pos);
    if (a.isBot) brBotPlanJump(a);
  }
  switchSlot(player, 2, true);
  if (NET.host) NET.ev({ t: 'rd', rd: 1, ts: 'A', c: -1, sp: actors.map(a => [r2n(a.pos.x), r2n(a.pos.y), r2n(a.pos.z), r2n(a.yaw), 1, a.tp | 0]), br: brNetStart() });
  VM.set('knife'); VM.setSil(false);
  game.state = 'live'; game.freezeEnd = t; game.buyEnd = t; game.roundEnd = BR.zone.t1;
  resetSpectator();
  HUD.center('吃雞模式', '按 空白鍵 從飛機跳傘 · 落地後撿武器,待在安全區內,活到最後!', 6, '#9fe8b0');
  $('deadInfo').classList.add('hide');
}
const r2n = v => Math.round(v * 100) / 100;
function brNetStart() { const P = BR.plane; return { pl: [r2n(P.ax), r2n(P.az), r2n(P.bx), r2n(P.bz), P.alt, P.spd, P.t0], z: brZoneNet() }; }
function brZoneNet() { const z = BR.zone; return z ? [z.ph, z.st, r2n(z.cx), r2n(z.cz), r2n(z.r), r2n(z.ncx), r2n(z.ncz), r2n(z.nr), Math.round(z.t1 * 100) / 100] : null; }
function brZoneFromNet(a) {
  if (!a) return; const z = BR.zone || (BR.zone = {});
  [z.ph, z.st, z.cx, z.cz, z.r, z.ncx, z.ncz, z.nr, z.t1] = a; game.roundEnd = z.t1;
}
// 客戶端:收到開局 / 中途加入
function brClientStart(br, myDrop) {
  if (!br) return;
  const [ax, az, bx, bz, alt, spd, t0] = br.pl; brMakePlane(ax, az, bx, bz, alt, spd, t0); brZoneFromNet(br.z);
  BR.winner = null; BR.total = actors.filter(a => !a.isHostage).length;
  if (myDrop !== undefined) player.drop = myDrop || null;
  if (player.drop === 'plane') { player.pos.copy(brPlanePos(game.time)); player.model.visible = false; }
}

// ---------------------------------------------------------------------
//  空中:飛機 → 自由落體 → 開傘 → 落地
// ---------------------------------------------------------------------
function brJump(a) {
  if (a.drop !== 'plane') return;
  const P = BR.plane, s = (game.time - P.t0) * P.spd;
  if (s < 40) { if (a === player) HUD.hint('飛機還在地圖外,再等一下', 1); return; }
  a.drop = 'fall'; a.dropT = game.time;
  a.pos.copy(brPlanePos(game.time)).add(new V3(0, -3, 0));
  a.vel.set(P.dx * 8, -2, P.dz * 8);
  if (a === player) { Snd.play('jump', { vol: 0.5 }); HUD.hint('自由落體中 — W 加速前進 · 空白鍵開傘 (離地 40 m 自動開傘)', 3); }
}
function brAir(a, dt, mx, mz, open) {
  const gy = groundAt(a.pos.x, a.pos.z, a.pos.y), h = a.pos.y - gy;
  if (a.drop === 'fall') {
    a.vel.y = Math.max(a.vel.y - 18 * dt, -32);
    const k = Math.min(1, dt * 1.6); a.vel.x += (mx * 17 - a.vel.x) * k; a.vel.z += (mz * 17 - a.vel.z) * k;
    if (h < 40 || (open && game.time - a.dropT > 0.8)) { a.drop = 'chute'; if (nearCam(a.pos, 40)) Snd.play('pin', { pos: a.pos.clone(), vol: 0.8, range: 20 }); }
  } else if (a.drop === 'chute') {
    a.vel.y += (-5.2 - a.vel.y) * Math.min(1, dt * 2.5);
    const k = Math.min(1, dt * 2); a.vel.x += (mx * 7.5 - a.vel.x) * k; a.vel.z += (mz * 7.5 - a.vel.z) * k;
  }
  a.vel.y += G * dt;               // moveActor 會再減掉重力
  moveActor(a, dt);
  if (a.onGround) {
    a.drop = null; a.vel.x *= 0.3; a.vel.z *= 0.3; a.pitch = 0;
    a.model.visible = a !== player && specHidden !== a; a.model.rotation.set(0, a.yaw, 0);
    if (a === player) HUD.hint('已落地!快找武器', 2);
    else if (a.isBot) { a.path = null; a.curGoal = null; a.goals = []; a.holdUntil = 0; }
  }
}
function brPlayerAir(p, dt) {
  let fw = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), st = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  if (TOUCH.mx || TOUCH.my) { fw = -TOUCH.my; st = TOUCH.mx; }
  const jumpEdge = keys.Space && !BR.spaceHeld; BR.spaceHeld = !!keys.Space;
  if (p.drop === 'plane') { if (jumpEdge || eEdge) brJump(p); return; }
  const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
  let wx = -sy * fw + cy * st, wz = -cy * fw - sy * st; const wl = Math.hypot(wx, wz); if (wl > 1) { wx /= wl; wz /= wl; }
  brAir(p, dt, wx, wz, jumpEdge);
}
// 電腦:決定在哪裡跳、往哪裡飄
function brBotPlanJump(b) {
  const P = BR.plane, cand = [];
  for (const s of BR.spots) {
    const rx = s[0] - P.ax, rz = s[2] - P.az, along = rx * P.dx + rz * P.dz, perp = Math.abs(rx * P.dz - rz * P.dx);
    if (along > 50 && along < P.len - 50 && perp < 120) cand.push([s, along]);
  }
  const taken = actors.filter(o => o !== b && o.brLand && o.drop).map(o => o.brLand);
  const free = cand.filter(([c]) => taken.every(t => Math.hypot(t[0] - c[0], t[1] - c[2]) > 35));
  const [s, along] = free.length ? pick(free) : cand.length ? pick(cand) : [[rand(-60, 60), 0, rand(-60, 60)], P.len / 2];
  b.brLand = [s[0] + rand(-6, 6), s[2] + rand(-6, 6)];
  b.brJumpT = P.t0 + clamp(along - rand(15, 45), 45, P.len - 55) / P.spd;
}
function brBotAir(b, dt) {
  if (b.drop === 'plane') { if (game.time >= b.brJumpT) brJump(b); return; }
  const dx = b.brLand[0] - b.pos.x, dz = b.brLand[1] - b.pos.z, d = Math.hypot(dx, dz), k = d > 4 ? 1 : d / 4;
  b.yaw += clamp(angDiff(b.yaw, yawTo(dx, dz)), -3 * dt, 3 * dt);
  brAir(b, dt, d > 0.1 ? dx / d * k : 0, d > 0.1 ? dz / d * k : 0, b.drop === 'fall' && d < 25 && b.pos.y < 75);
}

// ---------------------------------------------------------------------
//  每格:飛機、毒圈、圈外傷害、降落傘外觀
// ---------------------------------------------------------------------
const _bv = new V3();
function brTick(dt) {
  if (!BR.plane) return;
  const t = game.time, P = BR.plane, s = (t - P.t0) * P.spd;
  if (BR.planeMesh) {
    BR.planeMesh.visible = s < P.len;
    if (BR.planeMesh.visible) { BR.planeMesh.position.copy(brPlanePos(t)); BR.planeMesh.children.forEach(o => { if (o.userData.prop) o.rotation.z += dt * 40; }); }
  }
  if (!NET.client && inGame()) {
    brZoneTick(t);
    // 時間到強制跳傘
    if (s > P.len - 50) for (const a of actors) if (a.alive && a.drop === 'plane' && (!a.isRemote)) brJump(a);
    for (const a of actors) if (a.alive && a.drop === 'plane') a.pos.copy(brPlanePos(t));
    // 圈外傷害
    BR.gasT -= dt;
    if (BR.gasT <= 0 && BR.zone) {
      BR.gasT = 1; const z = BR.zone, dps = BR_DPS[Math.min(z.ph, BR_DPS.length - 1)];
      for (const a of actors) if (a.alive && !a.isHostage && a.drop !== 'plane' && Math.hypot(a.pos.x - z.cx, a.pos.z - z.cz) > z.r) applyDamage(a, null, dps, 'chest', 'gas', 1, null, true);
    }
  } else if (NET.client && player.drop === 'plane') {
    player.pos.copy(brPlanePos(t));
    if (s > P.len - 50) brJump(player);
  }
  brVisuals(dt);
}
function brChute(a) {
  let c = BR.chutes.get(a);
  if (!c) {
    const g = new THREE.Group();
    const cv = makeCanvas(64, 8), cg = cv.getContext('2d'); for (let i = 0; i < 8; i++) { cg.fillStyle = i % 2 ? '#e8e2d0' : '#d2462e'; cg.fillRect(i * 8, 0, 8, 8); }
    const mat = new THREE.MeshStandardMaterial({ map: canvasTex(cv, { srgb: true }), side: THREE.DoubleSide, roughness: 0.8 });
    const can = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 6, 0, TAU, 0, Math.PI * 0.42), mat); can.scale.set(2.8, 1.3, 2.2); can.position.y = 5.2; can.castShadow = true; g.add(can);
    const lm = new THREE.LineBasicMaterial({ color: 0x333333 }), pts = [];
    for (let i = 0; i < 8; i++) { const an = i / 8 * TAU; pts.push(new V3(0, 1.6, 0), new V3(Math.cos(an) * 2.6, 5.4, Math.sin(an) * 2.0)); }
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), lm));
    c = g; BR.chutes.set(a, c); scene.add(c);
  }
  return c;
}
function brVisuals(dt) {
  for (const a of actors) {
    const c = BR.chutes.get(a);
    const was = a._dr; a._dr = a.alive ? a.drop : null;
    if (was && !a._dr && a.alive) a.model.visible = a !== player && specHidden !== a;
    if (!a.alive || !a.drop || a.drop === 'plane') { if (c) c.visible = false; if (a.drop === 'plane' && a.model.visible) a.model.visible = false; continue; }
    a.model.visible = true;
    if (a.drop === 'chute') { const ch = brChute(a); ch.visible = true; ch.position.copy(a.pos); ch.rotation.y = a.yaw; }
    else if (c) c.visible = false;
  }
  // 毒圈牆
  const z = BR.zone; if (!z) return;
  if (!BR.zoneMesh) {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 128, 1, true); geo.translate(0, 0.5, 0);
    BR.zoneMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x4f7dff, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    BR.zoneMesh.renderOrder = 5; scene.add(BR.zoneMesh);
    const pts = []; for (let i = 0; i <= 128; i++) { const an = i / 128 * TAU; pts.push(new V3(Math.cos(an), 0, Math.sin(an))); }
    BR.nextRing = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, fog: false }));
    scene.add(BR.nextRing);
  }
  BR.zoneMesh.visible = true; BR.zoneMesh.position.set(z.cx, -5, z.cz); BR.zoneMesh.scale.set(Math.max(0.1, z.r), 180, Math.max(0.1, z.r));
  BR.nextRing.visible = z.st === 'wait'; BR.nextRing.position.set(z.ncx, 0.35, z.ncz); BR.nextRing.scale.set(Math.max(0.1, z.nr), 1, Math.max(0.1, z.nr));
  // 圈外畫面變色
  const v = player.alive ? player : null, out = v && !v.drop && Math.hypot(v.pos.x - z.cx, v.pos.z - z.cz) > z.r;
  $('gasTint').style.opacity = out ? 0.55 + Math.sin(game.time * 4) * 0.08 : 0;
}
function brHideWorld() {
  const tb = $('tBuy'); if (tb) tb.textContent = '購買';
  if (BR.planeMesh) BR.planeMesh.visible = false; if (BR.zoneMesh) BR.zoneMesh.visible = false; if (BR.nextRing) BR.nextRing.visible = false;
  for (const c of BR.chutes.values()) c.visible = false;
  BR.plane = null; BR.zone = null; $('gasTint').style.opacity = 0; $('brInfo').classList.add('hide'); brShowMap(false);
}
// 攝影機:飛機上 / 跳傘時用第三人稱
function brCamera(p, dt) {
  if (!p.alive || !p.drop) return false;
  if (camera.fov !== 74) { camera.fov = 74; camera.updateProjectionMatrix(); setPSScale(); }
  const f = fwd(p.yaw, p.pitch);
  if (p.drop === 'plane') { const c = brPlanePos(game.time, _bv); camera.position.copy(c).addScaledVector(f, -30).add(new V3(0, 6, 0)); }
  else { camera.position.set(p.pos.x, p.pos.y + 1.2, p.pos.z).addScaledVector(f, -6).add(new V3(0, 1.5, 0)); }
  camera.rotation.set(p.pitch, p.yaw, 0);
  return true;
}

// ---------------------------------------------------------------------
//  電腦:搜刮、跑毒、拿刀時的取捨
// ---------------------------------------------------------------------
function brSafe() {
  const z = BR.zone; if (!z) return { x: 0, z: 0, r: 999 };
  if (z.st === 'wait' && z.t1 - game.time < 30) return { x: z.ncx, z: z.ncz, r: z.nr };
  if (z.st === 'shrink') return { x: z.ncx, z: z.ncz, r: z.nr };
  return { x: z.cx, z: z.cz, r: z.r };
}
function brHasGun(a) { return !!(a.weapons[0] || a.weapons[1]) && [0, 1].some(s => a.weapons[s] && (a.weapons[s].clip + a.weapons[s].res) > 0); }
// 吃雞模式中電腦主動交戰的距離 (地圖空曠,太遠就開火會讓整局一分鐘就結束)
function brEngage(b) {
  const w = b.weapons[0] || b.weapons[1], t = w ? w.def.type : 'knife', late = BR.zone ? BR.zone.ph : 0;
  const base = t === 'sniper' ? 70 : t === 'rifle' || t === 'mg' ? 42 : t === 'shotgun' ? 18 : 28;
  return base * (b.alertUntil > game.time ? 1.4 : 1) + late * 4;
}
// 交戰中但人在毒圈外 / 圈邊:一邊開火一邊沿路徑跑進安全區
function brFleeDir(b) {
  const z = BR.zone; if (!z) return null;
  const S = brSafe(), dz = Math.hypot(b.pos.x - z.cx, b.pos.z - z.cz), ds = Math.hypot(b.pos.x - S.x, b.pos.z - S.z);
  if (dz < z.r - 4 && !(z.st === 'shrink' && ds > S.r * 0.9)) return null;
  if (!b.path || !(b.curGoal && b.curGoal.zone)) { const a = Math.random() * TAU, rr = Math.random() * S.r * 0.4; b.curGoal = { p: [S.x + Math.cos(a) * rr, S.z + Math.sin(a) * rr], zone: true }; setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]); }
  let n = b.path && b.path[b.pathIdx];
  while (n && Math.hypot(n.x - b.pos.x, n.z - b.pos.z) < 1.2 && b.pathIdx < b.path.length - 1) n = b.path[++b.pathIdx];
  const tx = n ? n.x : S.x, tz = n ? n.z : S.z, d = Math.hypot(tx - b.pos.x, tz - b.pos.z) || 1;
  return [(tx - b.pos.x) / d, (tz - b.pos.z) / d];
}
function brNearestItem(b, ok, maxD) {
  let best = null, bd = maxD;
  for (const it of items) { if (!ok(it)) continue; const d = Math.hypot(it.pos.x - b.pos.x, it.pos.z - b.pos.z) + Math.abs(it.pos.y - b.pos.y) * 2; if (d < bd && !actors.some(o => o !== b && o.isBot && o.pickGoal === it)) { bd = d; best = it; } }
  return best;
}
function brNextGoal(b) {
  const S = brSafe(), dz = Math.hypot(b.pos.x - S.x, b.pos.z - S.z);
  let g = null;
  if (dz > S.r * 0.85) { const a = Math.random() * TAU, rr = Math.random() * S.r * 0.5; g = { p: [S.x + Math.cos(a) * rr, S.z + Math.sin(a) * rr], zone: true }; }
  else {
    const inS = it => Math.hypot(it.pos.x - S.x, it.pos.z - S.z) < S.r * 0.95 && canTake(b, it);
    let it = null;
    if (!brHasGun(b)) it = brNearestItem(b, x => x.kind === 'weapon' && inS(x), 80);
    if (!it && !b.weapons[0]) it = brNearestItem(b, x => x.kind === 'weapon' && x.w.def.slot === 0 && inS(x), 55);
    if (!it && b.armor < 50) it = brNearestItem(b, x => x.kind === 'armor' && inS(x), 40);
    if (!it && b.hp < 75) it = brNearestItem(b, x => x.kind === 'med' && inS(x), 45);
    if (!it) it = brNearestItem(b, x => (x.kind === 'ammo' || x.kind === 'nade') && inS(x), 25);
    if (it) { b.pickGoal = it; g = { p: [it.pos.x, it.pos.z, topGround(it.pos.x, it.pos.z) <= it.pos.y + 0.2 ? it.pos.y - 0.4 : undefined], loot: it }; }
    else {
      const spots = BR.spots.filter(s => Math.hypot(s[0] - S.x, s[2] - S.z) < S.r * 0.8 && Math.hypot(s[0] - b.pos.x, s[2] - b.pos.z) < 70);
      const s = spots.length ? pick(spots) : [S.x + rand(-S.r * 0.4, S.r * 0.4), 0, S.z + rand(-S.r * 0.4, S.r * 0.4)];
      g = { p: [s[0], s[2]], hold: Math.random() < 0.5 ? rand(3, 9) : 0, face: [S.x + rand(-20, 20), S.z + rand(-20, 20)] };
    }
  }
  b.curGoal = g; setBotGoal(b, g.p[0], g.p[1], g.p[2] != null ? Math.max(0, g.p[2]) : undefined);
}
function brThink(b) {
  const t = game.time; if (t < (b.brChkT || 0)) return; b.brChkT = t + 1.5;
  const S = brSafe(), out = Math.hypot(b.pos.x - S.x, b.pos.z - S.z) > S.r * 0.9;
  const g = b.curGoal;
  if ((out && !(g && g.zone)) || (g && g.loot && !items.includes(g.loot))) { b.path = null; b.curGoal = null; b.goals = []; b.holdUntil = 0; b.pickGoal = null; }
}

// ---------------------------------------------------------------------
//  淘汰、名次、結束
// ---------------------------------------------------------------------
function brAliveCount() { return actors.filter(a => a.alive && !a.isHostage).length; }
function brOnKill(v, k) {
  v.brPlace = brAliveCount() + 1; BR.lastDead = v;
  for (const c of [BR.chutes.get(v)]) if (c) c.visible = false;
  v.drop = null;
  const msg = `你被淘汰了 — 第 ${v.brPlace} 名 (擊殺 ${v.kills})`;
  if (v === player) HUD.center('第 ' + v.brPlace + ' 名', '你被淘汰了 · 擊殺 ' + v.kills + ' · 點左鍵切換觀戰對象', 5, '#ff9a72');
  else if (v.netm) NET.toA(v, { t: 'hi', s: msg, d: 5 });
}
function brCheckEnd() {
  if (NET.client || game.state !== 'live') return;
  const living = actors.filter(a => a.alive && !a.isHostage);
  if (living.length <= 1) brFinish(living[0] || BR.lastDead || null);
}
function brFinish(w) {
  game.state = 'end'; game.endAt = game.time + 6; BR.winner = w;
  if (w) w.brPlace = 1;
  NET.ev({ t: 'bre', w: w ? w.nid : -1, pl: actors.map(a => a.brPlace | 0) });
  brShowWinner(w);
}
function brShowWinner(w) {
  if (w === player) { HUD.center('大吉大利,今晚吃雞!', '你是最後的倖存者 · 擊殺 ' + player.kills, 6, '#ffd36a'); Snd.play('roundWin', { vol: 0.8 }); }
  else HUD.center((w ? w.name : '沒有人') + ' 吃到雞了!', player.brPlace ? '你的名次:第 ' + player.brPlace + ' 名' : '', 6, '#9fe8b0');
  announce(w === player ? 'You win!' : 'Round over.');
}
function brGameOver() {
  game.state = 'over'; NET.ev({ t: 'bgo' });
  const me = player, place = me.brPlace || (me.alive ? 1 : BR.total), win = place === 1;
  $('overTitle').textContent = win ? '大吉大利,今晚吃雞!' : '第 ' + place + ' 名';
  $('overTitle').style.color = win ? '#ffd36a' : '#ff9a72';
  const top = actors.filter(a => !a.isHostage).sort((a, b) => (a.brPlace || 99) - (b.brPlace || 99) || b.kills - a.kills).slice(0, 5);
  $('overSub').innerHTML = `你的戰績:擊殺 ${me.kills} · 名次 ${place} / ${BR.total}<br><span style="font-size:14px;color:#bbb">${top.map(a => `#${a.brPlace || '?'} ${esc(a.name)} (${a.kills} 殺)`).join(' · ')}</span>`;
  $('againBtn').disabled = NET.client; $('againBtn').textContent = NET.client ? '等待主機開始下一局…' : NET.host ? '再來一局 (所有人)' : '再來一局';
  $('over').classList.remove('hide');
  if (document.pointerLockElement) document.exitPointerLock();
}

// ---------------------------------------------------------------------
//  HUD:狀態列、大地圖、雷達上的毒圈
// ---------------------------------------------------------------------
function fmtT(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function brHUD() {
  const el = $('brInfo');
  if (game.mode !== 'br' || !inGame() || !BR.zone) { el.classList.add('hide'); return; }
  el.classList.remove('hide');
  const tb = $('tBuy'); if (tb && tb.textContent !== '地圖') tb.textContent = '地圖';
  const z = BR.zone, t = game.time, alive = brAliveCount(), p = player;
  let zs = z.st === 'wait' ? `毒圈 <b>${fmtT(z.t1 - t)}</b> 後縮小` : z.st === 'shrink' ? `<b class="warn">毒圈縮小中 ${fmtT(z.t1 - t)}</b>` : '<b class="warn">最終圈</b>';
  let extra = '';
  if (p.alive && p.drop === 'plane') extra = '<div class="sub2">按 <b>空白鍵</b> 跳傘 (觸控:跳)</div>';
  else if (p.alive && !p.drop) {
    const S = brSafe(), d = Math.hypot(p.pos.x - S.x, p.pos.z - S.z) - S.r;
    const outNow = Math.hypot(p.pos.x - z.cx, p.pos.z - z.cz) > z.r;
    if (outNow) extra = `<div class="sub2 warn">⚠ 你在毒圈外!往安全區移動 (${Math.round(Math.max(0, d))} m) · 按 M 看地圖</div>`;
    else if (d > 0) extra = `<div class="sub2">離下一個安全區 ${Math.round(d)} m</div>`;
  }
  const html = `<div>存活 <b>${alive}</b> · 擊殺 <b>${p.kills}</b> · ${zs}</div>${extra}`;
  if (el._h !== html) { el._h = html; el.innerHTML = html; }
}
function brShowMap(on) { BR.mapOpen = !!on && game.mode === 'br' && inGame(); $('brMap').classList.toggle('hide', !BR.mapOpen); }
function brDrawMap() {
  if (!BR.mapOpen && !(player && player.drop === 'plane' && game.mode === 'br')) { if (!BR.mapOpen) $('brMap').classList.add('hide'); return; }
  $('brMap').classList.remove('hide'); $('brMap').classList.toggle('mini', !BR.mapOpen);
  const cv = $('brMapC'), g = cv.getContext('2d'), W = cv.width, sc = W / (MAP.maxX - MAP.minX + 4), X = x => (x - MAP.minX + 2) * sc;
  g.clearRect(0, 0, W, W); if (radarImg) g.drawImage(radarImg, 0, 0, W, W);
  const z = BR.zone;
  if (z) {
    g.save(); g.fillStyle = 'rgba(70,90,230,.32)'; g.beginPath(); g.rect(0, 0, W, W); g.arc(X(z.cx), X(z.cz), z.r * sc, 0, TAU, true); g.fill('evenodd'); g.restore();
    g.strokeStyle = '#7fa4ff'; g.lineWidth = 2; g.beginPath(); g.arc(X(z.cx), X(z.cz), z.r * sc, 0, TAU); g.stroke();
    if (z.st !== 'done') { g.strokeStyle = '#fff'; g.lineWidth = 2; g.setLineDash([6, 4]); g.beginPath(); g.arc(X(z.ncx), X(z.ncz), z.nr * sc, 0, TAU); g.stroke(); g.setLineDash([]); }
  }
  const P = BR.plane;
  if (P && (game.time - P.t0) * P.spd < P.len) {
    g.strokeStyle = 'rgba(255,230,120,.8)'; g.lineWidth = 2; g.setLineDash([10, 6]); g.beginPath(); g.moveTo(X(P.ax), X(P.az)); g.lineTo(X(P.bx), X(P.bz)); g.stroke(); g.setLineDash([]);
    const pp = brPlanePos(game.time, _bv); g.fillStyle = '#ffe070'; g.beginPath(); g.arc(X(pp.x), X(pp.z), 5, 0, TAU); g.fill();
  }
  const v = player.alive ? player : specTarget;
  if (v) {
    g.save(); g.translate(X(v.pos.x), X(v.pos.z)); g.rotate(-v.yaw); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, -9); g.lineTo(-6, 7); g.lineTo(6, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
}
function brRadar(c) {
  const z = BR.zone; if (!z || game.mode !== 'br') return;
  c.strokeStyle = 'rgba(110,150,255,.95)'; c.lineWidth = 1.2; c.beginPath(); c.arc(z.cx, z.cz, z.r, 0, TAU); c.stroke();
  if (z.st !== 'done') { c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 0.8; c.beginPath(); c.arc(z.ncx, z.ncz, z.nr, 0, TAU); c.stroke(); }
}
addEventListener('keydown', e => {
  if (e.code === 'KeyM' && game.mode === 'br' && inGame() && !e.repeat) { brShowMap(!BR.mapOpen); e.preventDefault(); }
});
