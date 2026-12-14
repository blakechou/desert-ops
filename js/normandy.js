'use strict';
// ======================================================================
//  戰爭地圖「諾曼第 1944」840 × 1040 m
//  依 1944 年 6 月 6 日奧馬哈海灘的地形設計 (地名為虛構,不是照抄任何遊戲地圖):
//  南邊是海 → 退潮後的寬闊沙灘 (反登陸障礙、鐵刺網) → 卵石堤 → 約 22 m 高的海岸懸崖,
//  懸崖有三條較緩的谷道可以上去,德軍在谷道口築了碉堡與機槍陣地 →
//  懸崖上是諾曼第典型的樹籬農田、石造村莊、教堂鎮,北邊有一條河與石橋,最後是德軍砲兵陣地
// ======================================================================
const ND_X = 420, ND_Z = 520, ND_SEA = 0.55, ND_RIVER_Y = 18.6;
const ND_DRAWS = [[-250, 34], [-30, 38], [210, 34]];          // 谷道 [x, 半寬]
function ndBase(x, z) {
  let b = Math.min(1, Math.max(0, (430 - z) / 95)) * 1.8;     // 沙灘:潮線往內緩升
  let w = 0; for (const [dx, ww] of ND_DRAWS) w = Math.max(w, Math.exp(-(((x - dx) / ww) ** 2)));
  const len = 70 + w * 120, t = Math.min(1, Math.max(0, (330 - z) / len));
  b += 22 * t * t * (3 - 2 * t);                               // 懸崖 (谷道處拉長成緩坡)
  b -= 7 * Math.exp(-(((z + 300) / 24) ** 2));                 // 北邊河谷
  if (typeof ndCraterH === 'function') {                        // 砲彈坑:坑底不挖到 0.2 以下 (地形網格低於 0 會被壓平,人會陷進地面)
    const c = ndCraterH(x, z); b = c < 0 ? Math.max(b + c, Math.min(b, 0.2)) : b + c;
  }
  return b;
}
const ND_HILLS = [[-300, -150, 5, 50], [300, -60, 6, 60], [150, -390, 5, 40], [-330, 60, 4, 40], [320, -250, 5, 46], [-80, -220, 3, 30]];
const ND_FLAT = [[-70, 120, 20, 196], [175, 75, 265, 150], [-215, -80, -120, 0], [10, -200, 110, -100], [-240, -460, -130, -360], [0, -520, 120, -440]];
const ND_MATS = {};
function ndMats() {
  if (ND_MATS.hedge) return;
  ND_MATS.hedge = std({ color: 0x4a4430, roughness: 1 }); ND_MATS.bush = std({ color: 0x35522a, roughness: 1 });
  ND_MATS.steel = std({ color: 0x3a3835, roughness: 0.7, metalness: 0.5 }); ND_MATS.rust = std({ color: 0x5a3b26, roughness: 0.9, metalness: 0.3 });
  ND_MATS.hull = std({ color: 0x59625c, roughness: 0.7, metalness: 0.3 }); ND_MATS.wire = std({ color: 0x2a2a28, roughness: 0.8, metalness: 0.6 });
  ND_MATS.roof = std({ color: 0x3b3a3c, roughness: 0.85 }); ND_MATS.burnt = std({ color: 0x1c1b1a, roughness: 1 });
  ND_MATS.wood = std({ color: 0x4f3a26, roughness: 0.95 });
  MATS.hedge = ND_MATS.hedge;
}
const ndM = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; DECOR.add(m); return m; };
// 貼著地形的方塊:底部埋進地面,頂端離地 h
function ndBlock(x1, z1, x2, z2, h, mat, opt) {
  const [lo, hi] = footY(x1, z1, x2, z2); BLOCK_Y = 0;
  return addBlock(x1, z1, x2, z2, h + (hi - lo) + 0.4, mat, lo - 0.4, opt || { ao: false });
}
// ---- 樹籬 (bocage):土堤 + 灌木,高 2.4 m,每段之間偶爾留缺口 ----
function ndHedge(x1, z1, x2, z2) {
  const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / 9)), ax = Math.abs(x2 - x1) > Math.abs(z2 - z1);
  for (let i = 0; i < n; i++) {
    if (srand() < 0.18) continue;                                           // 缺口 (田間通道)
    const a = i / n, b = (i + 1) / n - 0.02, sx = x1 + (x2 - x1) * a, sz = z1 + (z2 - z1) * a, ex = x1 + (x2 - x1) * b, ez = z1 + (z2 - z1) * b;
    const cx = (sx + ex) / 2, cz = (sz + ez) / 2;
    if (!brFree(cx, cz, 3)) continue;
    const t = 0.8, X1 = ax ? sx : cx - t, X2 = ax ? ex : cx + t, Z1 = ax ? cz - t : sz, Z2 = ax ? cz + t : ez;
    const bk = ndBlock(Math.min(X1, X2), Math.min(Z1, Z2), Math.max(X1, X2), Math.max(Z1, Z2), 0.6, 'hedge');
    boxes.push({ min: { x: bk.min.x, y: bk.max.y - 0.1, z: bk.min.z }, max: { x: bk.max.x, y: bk.max.y + 1.9, z: bk.max.z }, mat: 'wood' });   // 灌木牆 (擋人、擋子彈)
    foliHedge(sx, sz, ex, ez, bk.max.y - 0.2, 2.1);
    if (srand() < 0.18) brTree(cx + (ax ? 0 : 1.5), cz + (ax ? 1.5 : 0), srange(7, 11), 'oak');
  }
}
// ---- 反登陸障礙 ----
function ndHedgehog(x, z) {
  const y = terrainH(x, z), g = new THREE.BoxGeometry(0.14, 0.14, 2.2);
  ndM(g, ND_MATS.steel, x, y + 0.6, z, 0.8, 0, 0); ndM(g, ND_MATS.steel, x, y + 0.6, z, 0, 0.8, 0.95); ndM(g, ND_MATS.steel, x, y + 0.6, z, 0, -0.8, -0.95);
  boxes.push({ min: { x: x - 0.55, y: y - 0.2, z: z - 0.55 }, max: { x: x + 0.55, y: y + 1.25, z: z + 0.55 }, mat: 'metal' });
}
function ndStake(x, z) {
  const y = terrainH(x, z); ndM(new THREE.CylinderGeometry(0.12, 0.14, 3.2, 6), ND_MATS.wood, x, y + 1.2, z, -0.5, 0, srange(-0.1, 0.1));
  ndM(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 8), ND_MATS.rust, x, y + 2.55, z - 0.7, -0.5, 0, 0);   // 綁在頂端的地雷
  boxes.push({ min: { x: x - 0.2, y: y - 0.2, z: z - 0.9 }, max: { x: x + 0.2, y: y + 2.4, z: z + 0.2 }, mat: 'wood' });
}
function ndWire(x1, x2, z) {
  const geo = new THREE.TorusGeometry(0.45, 0.018, 3, 10);
  for (let x = x1; x < x2; x += 1.1) { const y = terrainH(x, z); ndM(geo, ND_MATS.wire, x, y + 0.42, z + srange(-0.15, 0.15), 0, Math.PI / 2 + srange(-0.3, 0.3), 0); }
  for (let x = x1; x < x2; x += 3.3) { const y = terrainH(x, z); ndM(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 5), ND_MATS.wood, x, y + 0.5, z); }
}
// ---- 德軍工事 ----
function ndBunker(x, z) {
  const W = 3.6, D = 3.2, t = 0.7, H = 2.7;
  brReserve(x - W, z - D, x + W, z + D);
  onFoot(x - W, z - D, x + W, z + D, () => {
    addBlock(x - W, z + D - t, x + W, z + D, 1.15, 'concrete');                          // 正面 (朝海):下半
    addBlock(x - W, z + D - t, x + W, z + D, H - 1.6, 'concrete', 1.6);                 //         上半,中間留 0.45 m 射口
    addBlock(x - W, z - D, x - W + t, z + D - t, H, 'concrete'); addBlock(x + W - t, z - D, x + W, z + D - t, H, 'concrete');
    addBlock(x - W + t, z - D, x - 0.7, z - D + t, H, 'concrete'); addBlock(x + 0.7, z - D, x + W - t, z - D + t, H, 'concrete');   // 後牆留門
    addBlock(x - W - 0.3, z - D - 0.3, x + W + 0.3, z + D + 0.3, 0.6, 'concrete', H);  // 屋頂
    brSpot(x, 0.05, z);
  });
}
function ndCasemate(x, z) {
  const W = 5.5, D = 4.5, t = 1.1, H = 3.6;
  brReserve(x - W, z - D, x + W, z + D);
  onFoot(x - W, z - D, x + W, z + D, () => {
    addBlock(x - W, z + D - t, x - 1.8, z + D, H, 'concrete'); addBlock(x + 1.8, z + D - t, x + W, z + D, H, 'concrete'); addBlock(x - 1.8, z + D - t, x + 1.8, z + D, 0.9, 'concrete');
    addBlock(x - W, z - D, x - W + t, z + D - t, H, 'concrete'); addBlock(x + W - t, z - D, x + W, z + D - t, H, 'concrete');
    addBlock(x - W + t, z - D, x - 0.9, z - D + t, H, 'concrete'); addBlock(x + 0.9, z - D, x + W - t, z - D + t, H, 'concrete');
    addBlock(x - W - 0.4, z - D - 0.4, x + W + 0.4, z + D + 1.2, 0.9, 'concrete', H);
    const y = BLOCK_Y;
    ndM(new THREE.CylinderGeometry(0.13, 0.17, 5.2, 12), ND_MATS.steel, x, y + 1.4, z + 2.6, Math.PI / 2, 0, 0);   // 砲管
    ndM(new THREE.BoxGeometry(1.6, 1.2, 1.8), ND_MATS.steel, x, y + 1.1, z - 0.2);
    brSpot(x, 0.05, z - 1.5);
  });
}
function ndMGNest(x, z) {
  brReserve(x - 2.5, z - 2.5, x + 2.5, z + 2.5);
  BLOCK_Y = terrainH(x, z) - 0.1;
  addSandbags(x - 2.4, z + 1.8, x + 2.4, z + 2.4, 1.05); addSandbags(x - 2.4, z - 1.6, x - 1.8, z + 1.8, 1.05); addSandbags(x + 1.8, z - 1.6, x + 2.4, z + 1.8, 1.05);
  BLOCK_Y = 0;
}
// 沿懸崖頂的壕溝胸牆 (沙包,朝海);每段之間錯開形成鋸齒
function ndTrench(x1, x2, z) {
  for (let x = x1, k = 0; x < x2; x += 10, k++) {
    const zz = z + (k % 2 ? 1.6 : 0), xe = Math.min(x2, x + 8.5);
    if (!brFree((x + xe) / 2, zz, 1)) continue;
    BLOCK_Y = Math.min(terrainH(x, zz), terrainH(xe, zz)) - 0.1; addSandbags(x, zz, xe, zz + 0.7, 1.1); BLOCK_Y = 0;
  }
}
// ---- 盟軍:登陸艇、戰車殘骸 ----
function ndLCVP(x, z) {
  const y = 0.2, L = 11, Wd = 3.2;
  addBlock(x - Wd / 2, z, x - Wd / 2 + 0.25, z + L, 1.9, 'hull', y); addBlock(x + Wd / 2 - 0.25, z, x + Wd / 2, z + L, 1.9, 'hull', y);
  addBlock(x - Wd / 2, z + L - 0.3, x + Wd / 2, z + L, 2.2, 'hull', y); addBlock(x - Wd / 2 + 0.25, z + L - 3, x + Wd / 2 - 0.25, z + L - 0.3, 2.4, 'hull', y, { noCollide: true });
  addBlock(x - Wd / 2 + 0.25, z, x + Wd / 2 - 0.25, z + L - 3, 0.15, 'hull', y);   // 甲板
  ndM(new THREE.BoxGeometry(Wd - 0.3, 0.12, 2.6), ND_MATS.hull, x, y + 0.45, z - 1.2, -0.32, 0, 0);   // 放下的艙門
}
function ndWreck(x, z, yaw) {
  const y = terrainH(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw;
  const add = (geo, m, px, py, pz, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); };
  add(new THREE.BoxGeometry(2.7, 1.3, 5.6), ND_MATS.burnt, 0, 0.95, 0, 0, 0.12); add(new THREE.BoxGeometry(0.6, 0.9, 5.8), ND_MATS.rust, -1.4, 0.45, 0); add(new THREE.BoxGeometry(0.6, 0.9, 5.8), ND_MATS.rust, 1.4, 0.45, 0);
  add(new THREE.CylinderGeometry(0.95, 1.05, 0.8, 12), ND_MATS.burnt, 0.3, 1.9, 0.3, 0, 0.35); add(new THREE.CylinderGeometry(0.08, 0.1, 2.6, 8), ND_MATS.burnt, 0.6, 1.7, -1.5, Math.PI / 2 - 0.3, 0);
  DECOR.add(g);
  const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), hx = 1.6 * c + 2.9 * s, hz = 1.6 * s + 2.9 * c;
  boxes.push({ min: { x: x - hx, y: y - 0.2, z: z - hz }, max: { x: x + hx, y: y + 1.7, z: z + hz }, mat: 'metal' });
  ND_SMOKE.push([x, y + 1.8, z]); brReserve(x - hx, z - hz, x + hx, z + hz);
}
// ---- 建築 ----
function ndChurch(x, z) {
  brReserve(x - 6, z - 13, x + 6, z + 15);
  onFoot(x - 6, z - 13, x + 6, z + 15, () => {
    const H = 8;
    addBlock(x - 6, z - 6, x - 5.4, z + 13, H, 'wall'); addBlock(x + 5.4, z - 6, x + 6, z + 13, H, 'wall');
    addBlock(x - 5.4, z + 12.4, x - 1.2, z + 13, H, 'wall'); addBlock(x + 1.2, z + 12.4, x + 5.4, z + 13, H, 'wall'); addBlock(x - 1.2, z + 12.4, x + 1.2, z + 13, H - 3.2, 'wall', 3.2);   // 大門
    addBlock(x - 6.3, z - 6.3, x + 6.3, z + 13.3, 0.5, 'roof', H, { noCollide: false });
    // 鐘樓 (可以上去狙擊):四面牆、內部樓梯、頂層平台
    addBlock(x - 3, z - 13, x + 3, z - 12.4, 17, 'wall'); addBlock(x - 3, z - 6.6, x - 0.8, z - 6, 17, 'wall'); addBlock(x + 0.8, z - 6.6, x + 3, z - 6, 17, 'wall'); addBlock(x - 0.8, z - 6.6, x + 0.8, z - 6, 14.6, 'wall', 2.4);
    addBlock(x - 3, z - 12.4, x - 2.4, z - 6.6, 17, 'wall'); addBlock(x + 2.4, z - 12.4, x + 3, z - 6.6, 17, 'wall');
    stairs(x - 2.4, z - 12.4, x - 0.6, z - 7.4, '+z', 6, 'wood'); slab(x - 0.6, z - 12.4, x + 2.4, z - 7.4, 6, 0.25, 'wood');
    { const y0 = BLOCK_Y; BLOCK_Y = y0 + 6; stairs(x + 0.6, z - 12.4, x + 2.4, z - 7.4, '-z', 6.5, 'wood'); BLOCK_Y = y0; } slab(x - 2.4, z - 12.4, x + 0.5, z - 6.6, 12.5, 0.25, 'wood');
    const y = BLOCK_Y; ndM(new THREE.ConeGeometry(4.3, 8, 4), ND_MATS.roof, x, y + 21, z - 9.5, 0, Math.PI / 4, 0);
    brSpot(x, 12.8, z - 10);
  });
}
// 諾曼第石造農莊:圍牆 + 正屋 + 穀倉
function ndFarm(x, z) {
  const W = 24, D = 20;
  brReserve(x - W, z - D, x + W, z + D);
  onFoot(x - W, z - D, x + W, z + D, () => {
    addBlock(x - W, z - D, x + W, z - D + 0.6, 2.6, 'wall'); addBlock(x - W, z + D - 0.6, x - 4, z + D, 2.6, 'wall'); addBlock(x + 4, z + D - 0.6, x + W, z + D, 2.6, 'wall');
    addBlock(x - W, z - D, x - W + 0.6, z + D, 2.6, 'wall'); addBlock(x + W - 0.6, z - D, x + W, z - 6, 2.6, 'wall'); addBlock(x + W - 0.6, z + 2, x + W, z + D, 2.6, 'wall');
  });
  brHouse(x - 10, z - 10, 14, 9, 2); brHouse(x + 12, z - 9, 12, 10, 1);
  ndWarehouse(x - 8, z + 11, 18, 9);
  for (const [dx, dz] of [[8, 6], [12, 8], [5, 10]]) ndHay(x + dx, z + dz, srand() * 3);
}
function ndWarehouse(cx, cz, w, d) { onFoot(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, () => brWarehouse(cx, cz, w, d, true, 'wall2')); }
function ndHay(x, z, rot) {
  const y = terrainH(x, z), m = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 16), ISL_MATS.hay); m.rotation.set(0, rot, Math.PI / 2); m.position.set(x, y + 0.7, z); m.castShadow = true; DECOR.add(m);
  boxes.push({ min: { x: x - 0.7, y: y - 0.2, z: z - 0.7 }, max: { x: x + 0.7, y: y + 1.4, z: z + 0.7 }, mat: 'wood' });
}
function ndCar(x, z, r) {
  const y = terrainH(x, z), n = boxes.length; addCar(x, z, r);
  for (let i = n; i < boxes.length; i++) { boxes[i].min.y += y; boxes[i].max.y += y; }
  DECOR.children[DECOR.children.length - 1].position.y = y;
}
function ndRuin(x, z, w, d) {
  brReserve(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
  onFoot(x - w / 2, z - d / 2, x + w / 2, z + d / 2, () => {
    const x1 = x - w / 2, x2 = x + w / 2, z1 = z - d / 2, z2 = z + d / 2;
    addBlock(x1, z1, x2, z1 + 0.5, srange(2, 5), 'wall'); addBlock(x1, z1, x1 + 0.5, z2, srange(1.5, 4), 'wall');
    addBlock(x2 - 0.5, z1 + 3, x2, z2, srange(1, 3), 'wall'); addBlock(x1 + 3, z2 - 0.5, x2 - 2, z2, srange(1, 2.5), 'wall');
    for (let i = 0; i < 5; i++) { const rx = srange(x1 + 1, x2 - 1), rz = srange(z1 + 1, z2 - 1), s = srange(0.5, 1.2); addBlock(rx - s, rz - s, rx + s, rz + s, srange(0.4, 1.1), 'rock'); }
  });
}
let ND_SMOKE = [];

MAPDEFS.normandy = {
  name: '諾曼第 1944', sub: '戰爭專用超大地圖 840 × 1040 m', br: true, war: true, ww2: true, noCity: true, noMount: true,
  bounds: { minX: -ND_X, maxX: ND_X, minZ: -ND_Z, maxZ: ND_Z },
  layout: { x0: -ND_X - 1, z0: -ND_Z - 1, w: ND_X * 2 + 2, h: ND_Z * 2 + 2 },
  walk: [[-ND_X - 1, -ND_Z - 1, ND_X + 1, ND_Z + 1]],
  navStep: 3,
  terrain: { hills: ND_HILLS, flat: ND_FLAT, palette: 'normandy', base: ndBase, extent: 540 },
  sites: { A: { x1: 0, z1: 0, x2: 0, z2: 0, plant: [0, 0], hide: true }, B: { x1: 0, z1: 0, x2: 0, z2: 0, plant: [0, 0], hide: true } },
  spawn: { T: { x: 60, z: -478 }, CT: { x: 0, z: 436 } },
  hostages: [], hostageRoom: [0, 0], rescue: { x: 0, z: 0, r: 0 },
  pts: {
    tsp: [60, -478], ctsp: [0, 436], A: [0, 0], B: [0, 0], center: [-30, 150],
    dw: [-250, 300], dc: [-30, 300], de: [210, 300], dw2: [-250, 200], dc2: [-30, 210], de2: [210, 200],
    vil: [-30, 150], farm: [220, 110], xr: [-170, -40], town: [60, -150], br1: [0, -260], br2: [0, -340], arty: [-190, -410], hq: [60, -470],
    m1: [-250, 80], m2: [100, 40], m3: [320, 20], m4: [-330, -120], m5: [-60, -80], m6: [200, -200], m7: [-100, -300], m8: [160, -330],
  },
  trails: [['dc', 'dc2', 'vil', 'm5', 'xr'], ['dw', 'dw2', 'm1', 'xr'], ['de', 'de2', 'farm', 'm2', 'town'], ['vil', 'm2', 'farm', 'm3'], ['xr', 'm4'], ['xr', 'm5', 'town', 'br1', 'br2', 'hq'], ['town', 'm6', 'm8', 'hq'], ['xr', 'm7', 'br1'], ['br2', 'arty'], ['m7', 'arty']],
  ai: {
    routes: { A: [['center', 'A']], B: [['center', 'B']] }, entrances: { A: ['center'], B: ['center'] }, ctSetups: [[['center'], 'vil']],
    lurk: [['center'], 'vil'], ctPush: ['center'], csHold: ['center'], rescueVia: 'center', rescueAlt: 'center', tCsHold: 'center', smoke: { A: 'center', B: 'center' }, hostageEnt: ['center'],
  },
  theme: { tex: { wall: 'wall_block', wall2: 'wall_plaster', ground: 'ground_sand', concrete: 'concrete', crate: 'crate', container: 'container' }, albedo: { wall: 0.5, wall2: 0.5 }, sun: 0xeee8dc, sunI: 2.0, hemi: [0xaab8c6, 0x5f6650, 0.85], fog: 0xa7b0b4, fogD: 0.0017, sunDir: [-0.35, 0.62, 0.55] },
  build() {
    BR.spots = []; BR.res = []; islMats(); ndMats(); BLOCK_Y = 0; ND_SMOKE = [];
    MATS.hull = ND_MATS.hull; MATS.roof = ND_MATS.roof;
    BR.vehSpots = [];
    // ===== 海:登陸艇 =====
    for (let i = 0; i < 12; i++) ndLCVP(-330 + i * 60 + srange(-8, 8), 440 + srange(0, 10));
    // ===== 沙灘:障礙物三道、鐵刺網、戰車殘骸 =====
    for (let row = 0; row < 3; row++) for (let x = -400; x < 400; x += srange(9, 16)) {
      const z = 395 - row * 18 + srange(-3, 3);
      if (srand() < 0.6) ndHedgehog(x, z); else ndStake(x, z);
    }
    for (const [x, z, y] of [[-200, 370, 0.4], [40, 362, 2.6], [150, 380, -0.3], [-60, 350, 1.2], [300, 368, 0.8]]) ndWreck(x, z, y);
    // 卵石堤 (海灘上唯一的掩護)
    for (let x = -405; x < 405; x += 14) { if (srand() < 0.15) continue; ndBlock(x, 334, x + 12, 336.5, 0.85, 'rock'); }
    for (const [dx] of ND_DRAWS) { ndWire(dx - 70, dx - 20, 326); ndWire(dx + 20, dx + 70, 326); ndWire(dx - 60, dx + 60, 300); }
    // ===== 懸崖頂:谷道兩側的碉堡、砲台、機槍陣地,沿線壕溝 =====
    for (const [dx] of ND_DRAWS) {
      ndCasemate(dx - 44, 262); ndBunker(dx + 46, 258); ndBunker(dx, 226);
      ndMGNest(dx - 24, 252); ndMGNest(dx + 26, 250); ndMGNest(dx - 70, 250);
    }
    ndTrench(-400, 400, 244);
    for (const x of [-360, -130, 90, 330]) ndBunker(x, 252);
    // ===== D 海岸村 =====
    ndChurch(-14, 150);
    for (const [x, z, w, d, f] of [[-56, 172, 11, 9, 2], [-58, 150, 10, 9, 1], [-56, 128, 12, 9, 2], [26, 176, 11, 9, 1], [28, 154, 10, 10, 2], [24, 130, 12, 9, 1], [-30, 188, 10, 8, 1]]) brHouse(x, z, w, d, f);
    ndCar(-34, 140, 0.1); BLOCK_Y = terrainH(-40, 160); cratesAt([[-40, 160, 1.2], [-41.3, 160, 1.0]]); BLOCK_Y = 0;
    // ===== E 農莊 =====
    ndFarm(220, 112);
    // ===== F 十字路口 =====
    for (const [x, z, w, d, f] of [[-195, -60, 12, 10, 2], [-145, -62, 11, 9, 1], [-196, -18, 10, 10, 1], [-142, -16, 12, 9, 2]]) brHouse(x, z, w, d, f);
    ndRuin(-170, -80, 10, 8); ndWreck(-160, -38, 1.2);
    // ===== G 教堂鎮 =====
    ndChurch(60, -128);
    for (const [x, z, w, d, f] of [[24, -176, 12, 10, 2], [42, -176, 10, 10, 1], [78, -176, 12, 10, 2], [96, -176, 10, 9, 1], [22, -140, 10, 12, 2], [98, -140, 10, 12, 2], [22, -112, 10, 10, 1], [98, -110, 10, 10, 1]]) brHouse(x, z, w, d, f);
    ndRuin(60, -196, 14, 8); ndCar(48, -156, 1.5);
    // ===== H 石橋:跨過河谷的拱橋 =====
    { const bw = 3.6, by = Math.max(terrainH(0, -258), terrainH(0, -342)) - 0.55;
      addBlock(-bw, -342, bw, -258, 0.6, 'concrete', by); railing(-bw, -342, -bw, -258, by + 0.6, 1.0); railing(bw, -342, bw, -258, by + 0.6, 1.0);
      for (const z of [-326, -312, -300, -288, -274]) { const gy = terrainH(0, z); addBlock(-bw + 0.4, z - 1.2, bw - 0.4, z + 1.2, by - gy + 0.5, 'concrete', gy - 0.5); }
      brReserve(-bw - 2, -346, bw + 2, -254);
      ndMGNest(-12, -250); ndMGNest(12, -250); ndBunker(-30, -350); }
    // ===== I 砲兵陣地 =====
    for (const [x, z] of [[-220, -400], [-190, -420], [-160, -400], [-200, -440]]) ndCasemate(x, z);
    brHouse(-150, -440, 12, 10, 1); ndTrench(-250, -130, -372);
    // ===== 德軍指揮部 (北):城堡式宅邸 =====
    brHouse(60, -496, 22, 14, 2, 'wall2'); brHouse(20, -470, 12, 10, 1); ndWarehouse(100, -468, 20, 12);
    // ===== 樹籬農田 =====
    for (let x = -400; x <= 400; x += 60) ndHedge(x + srange(-6, 6), 218, x + srange(-6, 6), -500);
    for (let z = 200; z >= -500; z -= 48) { if (Math.abs(z + 300) < 34) continue; ndHedge(-410, z + srange(-5, 5), 410, z + srange(-5, 5)); }
    // ===== 戰場上的殘骸與零散廢墟 =====
    for (const [x, z, y] of [[-120, 80, 0.6], [140, 30, 2.1], [-260, -150, 1], [200, -260, 0.3]]) ndWreck(x, z, y);
    for (const [x, z] of [[-290, 120], [300, 150], [-60, -40], [170, -110], [-300, -300], [260, -420], [-80, -440]]) ndRuin(x, z, srange(8, 12), srange(7, 10));
    warCoverNormandy();
    brPoles([[-30, 200], [-30, 120], [-40, 40], [-60, -40], [-120, -40], [-170, -40]]); brPoles([[60, -100], [40, -40], [20, 40], [0, 120]]);
    // ===== 森林與果園 =====
    for (const [cx, cz, r, n] of [[-380, 160, 40, 26], [380, 180, 36, 22], [-380, -250, 40, 26], [380, -360, 40, 26], [300, -60, 30, 18], [-300, -150, 30, 18], [150, -390, 28, 14], [-80, -220, 22, 12]]) {
      for (let i = 0, k = 0; i < n * 6 && k < n; i++) { const a = srand() * TAU, d = Math.sqrt(srand()) * r, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (!brFree(x, z, 1.6)) continue; brTree(x, z, srange(7, 12), srand() < 0.5 ? 'oak' : 'pine'); k++; }
    }
    for (const [ox, oz] of [[150, 160], [-120, 40], [130, -60]]) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const x = ox + i * 7, z = oz + k * 7; if (brFree(x, z, 1.5)) brTree(x, z, srange(4.5, 6), 'oak'); }
    for (let i = 0, n = 0; i < 700 && n < 60; i++) { const x = srange(-ND_X + 12, ND_X - 12), z = srange(-ND_Z + 12, 220); if (!brFree(x, z, 3)) continue; brRock(x, z, srange(1.2, 2.6)); n++; }
    // ===== 地圖邊緣:東西北三面是岩壁,南邊海上有看不見的邊界 =====
    for (let a = -ND_Z - 14; a < 320; a += 8) for (const x of [-ND_X - 7, ND_X + 7]) { const s = srange(8, 13), y = terrainH(x, a); addBlock(x - s / 2, a - s / 2, x + s / 2, a + s / 2, srange(10, 20) + y, 'rock', -0.5, { ao: false }); }
    for (let a = -ND_X - 14; a < ND_X + 14; a += 8) { const s = srange(8, 13), y = terrainH(a, -ND_Z - 7); addBlock(a - s / 2, -ND_Z - 7 - s / 2, a + s / 2, -ND_Z - 7 + s / 2, srange(10, 20) + y, 'rock', -0.5, { ao: false }); }
    boxes.push({ min: { x: -ND_X - 20, y: -5, z: ND_Z - 8 }, max: { x: ND_X + 20, y: 30, z: ND_Z + 20 }, mat: 'rock' });
    for (const x of [-ND_X - 4, ND_X + 4]) boxes.push({ min: { x: x - 4, y: -5, z: 300 }, max: { x: x + 4, y: 40, z: ND_Z + 20 }, mat: 'rock' });
    flushBags(); ndSea();
  },
};
// 海面與河面 (只是外觀;人在水裡會變慢)
function ndSea() {
  WW2.ships = [];
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(4000, 2400).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2f4d56 }));
  sea.position.set(0, ND_SEA, 405 + 1200); sea.receiveShadow = true; scene.add(sea);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(900, 52).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x34473d }));
  river.position.set(0, ND_RIVER_Y, -300); scene.add(river);
  // 遠方海上的艦隊剪影
  const shipM = new THREE.MeshStandardMaterial({ color: 0x59606a, roughness: 0.8 });
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group(), L = srange(60, 140), x = srange(-900, 900), z = srange(800, 1500);
    const add = (w, h, d, px, py, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), shipM); m.position.set(px, py, pz); g.add(m); };
    add(L, 8, L * 0.12, 0, 4, 0); add(L * 0.3, 10, L * 0.09, -L * 0.05, 12, 0); add(L * 0.08, 14, L * 0.05, L * 0.1, 18, 0);
    g.position.set(x, 0, z); g.rotation.y = srange(-0.2, 0.2); scene.add(g); WW2.ships.push(g);
  }
}
function ndInWater(x, z, y) {
  if (CUR_MAP !== 'normandy') return 0;
  if (z > 400 && y < ND_SEA) return ND_SEA - y;
  if (Math.abs(z + 300) < 26 && y < ND_RIVER_Y) return ND_RIVER_Y - y;
  return 0;
}
