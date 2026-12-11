'use strict';
// ======================================================================
//  吃雞地圖「荒野島嶼」400 × 400 m
//  起伏山丘 + 內圈:中央鎮、港口、軍事基地、農莊、小村、加油站、採石場、工廠、學校
//  外圈:機場、發電廠、城堡廢墟、火車貨運站、伐木場、北方小鎮、山頂電台
// ======================================================================
const ISL = 200;
// 主要地點的平地範圍 (地形在這些範圍內壓平,外圍 14 m 漸變)
const ISL_FLAT = [
  [-44, -42, 44, 42], [58, -128, 134, -56], [-130, -130, -64, -64], [-132, 62, -64, 126], [74, 70, 132, 130],
  [-136, -14, -96, 14], [-36, -124, 54, -86], [-38, 92, 38, 122], [-200, -192, -78, -136], [144, -64, 198, 16],
  [-194, 138, -136, 194], [116, 136, 198, 196], [-198, 18, -148, 82], [-14, -196, 64, -146],
];
const ISL_HILLS = [
  [-50, 168, 11, 54], [60, 165, 8, 42], [166, 96, 9, 45], [176, -132, 12, 56], [110, -176, 8, 42], [-45, -170, 8, 40],
  [-170, -86, 9, 46], [-178, 112, 7, 34], [-62, 44, 4.5, 19], [62, 48, 4.5, 19], [124, 34, 6, 28], [0, -60, 2.2, 12],
];

// ---------------------------------------------------------------------
//  建造工具
// ---------------------------------------------------------------------
function brSpot(x, y, z) { BR.spots.push([x, y + BLOCK_Y, z]); }
function brReserve(x1, z1, x2, z2) { BR.res.push([x1 - 2, z1 - 2, x2 + 2, z2 + 2]); }
function brFree(x, z, r = 2) {
  if (x < MAP.minX + 6 || x > MAP.maxX - 6 || z < MAP.minZ + 6 || z > MAP.maxZ - 6) return false;
  for (const [a, b, c, d] of BR.res) if (x + r > a && x - r < c && z + r > b && z - r < d) return false;
  return true;
}
// 底面範圍內地形的最低 / 最高點
function footY(x1, z1, x2, z2) {
  let lo = 1e9, hi = -1e9;
  for (let i = 0; i <= 2; i++) for (let k = 0; k <= 2; k++) { const h = terrainH(x1 + (x2 - x1) * i / 2, z1 + (z2 - z1) * k / 2); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  return [lo, hi];
}
// 在斜坡上蓋東西:墊一個地基,其上的東西從地基頂端開始算
function onFoot(x1, z1, x2, z2, fn) {
  const [lo, hi] = footY(x1, z1, x2, z2);
  if (hi - lo > 0.05) { BLOCK_Y = 0; addBlock(x1 - 0.3, z1 - 0.3, x2 + 0.3, z2 + 0.3, hi - lo + 0.35, 'concrete', lo - 0.35, { ao: false }); }
  BLOCK_Y = hi; fn(); BLOCK_Y = 0;
}
// 房子:門在南北兩面、樓梯靠西牆;floors = 1 或 2
function brHouse(cx, cz, w, d, floors = 1, mat) {
  const x1 = cx - w / 2, x2 = cx + w / 2, z1 = cz - d / 2, z2 = cz + d / 2;
  brReserve(x1, z1, x2, z2);
  onFoot(x1, z1, x2, z2, () => brHouseAt(cx, cz, w, d, floors, mat));
}
function brHouseAt(cx, cz, w, d, floors, mat) {
  const x1 = cx - w / 2, x2 = cx + w / 2, z1 = cz - d / 2, z2 = cz + d / 2, H = 3.3, top = H * floors, t = 0.3;
  mat = mat || (srand() < 0.5 ? 'wall' : 'wall2');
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
    addBlock(x2 - 2.2, z2 - 1.2, x2 - 0.4, z2 - 0.5, 0.9, 'wood', H);           // 二樓櫃子
  }
  // 屋頂:簷口 + 女兒牆
  slab(x1 - 0.25, z1 - 0.25, x2 + 0.25, z2 + 0.25, top + 0.3, 0.3, 'concrete');
  addBlock(x1 - 0.25, z1 - 0.25, x2 + 0.25, z1 + 0.05, 0.45, 'trim', top + 0.3, { noCollide: true, ao: false });
  addBlock(x1 - 0.25, z2 - 0.05, x2 + 0.25, z2 + 0.25, 0.45, 'trim', top + 0.3, { noCollide: true, ao: false });
  // 家具 (掩體)
  crate(x2 - 1.0, z1 + 1.0, 1.0); addBlock(cx - 1.2, cz - 0.5, cx + 0.6, cz + 0.4, 0.8, 'wood');
  addBlock(x1 + 0.4, z2 - 2.4, x1 + 1.3, z2 - 0.4, 0.55, 'wood');                // 床
  brSpot(cx + w * 0.25, 0.05, cz + d * 0.2); brSpot(cx - w * 0.1, 0.05, cz - d * 0.25);
}
// 倉庫:兩端大門、高窗
function brWarehouse(cx, cz, w, d, alongX = true, mat = 'wall2') {
  const x1 = cx - w / 2, x2 = cx + w / 2, z1 = cz - d / 2, z2 = cz + d / 2, H = 6.5;
  brReserve(x1, z1, x2, z2);
  addBlock(x1, z1, x2, z2, 0.04, 'concrete', 0, { ao: false });
  const hi = (a1, a2) => { const o = []; for (let a = a1 + 2; a < a2 - 3; a += 5) o.push([a, a + 2.2, 4.0, 5.2]); return o; };
  if (alongX) {
    holeWall('z', x1, z1, z2, [[cz - 2, cz + 2, 0, 4.2]], H, mat, 0.4); holeWall('z', x2, z1, z2, [[cz - 2, cz + 2, 0, 4.2]], H, mat, 0.4);
    holeWall('x', z1, x1, x2, hi(x1, x2).concat([[cx + 3, cx + 4.6, 0, 2.4]]), H, mat, 0.4); holeWall('x', z2, x1, x2, hi(x1, x2), H, mat, 0.4);
  } else {
    holeWall('x', z1, x1, x2, [[cx - 2, cx + 2, 0, 4.2]], H, mat, 0.4); holeWall('x', z2, x1, x2, [[cx - 2, cx + 2, 0, 4.2]], H, mat, 0.4);
    holeWall('z', x1, z1, z2, hi(z1, z2).concat([[cz + 3, cz + 4.6, 0, 2.4]]), H, mat, 0.4); holeWall('z', x2, z1, z2, hi(z1, z2), H, mat, 0.4);
  }
  slab(x1 - 0.3, z1 - 0.3, x2 + 0.3, z2 + 0.3, H + 0.35, 0.35, 'concrete');
  const n = Math.max(2, Math.floor((alongX ? w : d) / 7));
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n;
    if (alongX) { const x = x1 + w * k; crateStack(x - 1.2, z1 + 1.2, x + 1.2, z1 + 2.4, srand() < 0.5 ? 2.4 : 1.2); crateStack(x - 1.2, z2 - 2.4, x + 1.2, z2 - 1.2, 1.2); brSpot(x, 0.05, cz + srange(-1.5, 1.5)); }
    else { const z = z1 + d * k; crateStack(x1 + 1.2, z - 1.2, x1 + 2.4, z + 1.2, srand() < 0.5 ? 2.4 : 1.2); crateStack(x2 - 2.4, z - 1.2, x2 - 1.2, z + 1.2, 1.2); brSpot(cx + srange(-1.5, 1.5), 0.05, z); }
  }
}
// 瞭望塔:樓梯上到平台
function brTower(x, z, top = 5.2) {
  const P = 1.8, L = top * 1.2;
  brReserve(x - P, z - P, x + P, z + P + L);
  onFoot(x - P, z - P, x + P, z + P + L, () => {
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) addBlock(x + dx * P - 0.15 * (dx + 1), z + dz * P - 0.15 * (dz + 1), x + dx * P + 0.15 * (1 - dx), z + dz * P + 0.15 * (1 - dz), top - 0.3, 'wood');
    slab(x - P, z - P, x + P, z + P, top, 0.3, 'wood');
    stairs(x - 0.7, z + P, x + 0.7, z + P + L, '-z', top, 'wood');
    railing(x - P, z - P, x + P, z - P, top, 1.0); railing(x - P, z - P, x - P, z + P, top, 1.0); railing(x + P, z - P, x + P, z + P, top, 1.0);
    railing(x - P, z + P, x - 0.75, z + P, top, 1.0); railing(x + 0.75, z + P, x + P, z + P, top, 1.0);
    addBlock(x - P - 0.1, z - P - 0.1, x + P + 0.1, z + P + 0.1, 0.15, 'wood', top + 2.3, { ao: false });
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) addBlock(x + dx * (P - 0.1) - 0.06, z + dz * (P - 0.1) - 0.06, x + dx * (P - 0.1) + 0.06, z + dz * (P - 0.1) + 0.06, 2.3, 'wood', top, { noCollide: true, ao: false });
    brSpot(x, top + 0.05, z);
  });
}
function brRock(x, z, s) {
  const h = s * srange(0.4, 0.9), w = s * srange(0.7, 1.2), d = s * srange(0.7, 1.2);
  const [lo] = footY(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
  BLOCK_Y = lo - 0.3;
  addBlock(x - w / 2, z - d / 2, x + w / 2, z + d / 2, h + 0.3, 'rock', 0, { ao: false });
  if (srand() < 0.5) addBlock(x - w * 0.3 + srange(-0.5, 0.5), z - d * 0.3, x + w * 0.25, z + d * 0.3, h * 0.55, 'rock', h + 0.3, { ao: false });
  BLOCK_Y = 0;
  brReserve(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
}
function brWall(x1, z1, x2, z2, h = 2.8, mat = 'wall') { addBlock(x1, z1, x2, z2, h, mat, 0, { trim: true }); brReserve(x1, z1, x2, z2); }
// 樹:柏樹 / 松樹 / 闊葉樹,依地形高度擺放
const ISL_MATS = {};
function islMats() {
  if (ISL_MATS.pine) return;
  ISL_MATS.pine = std({ color: 0x41552f, roughness: 0.95 }); ISL_MATS.oak = std({ color: 0x5f7136, roughness: 0.95 });
  ISL_MATS.hay = std({ color: 0xc8a45a, roughness: 1 }); ISL_MATS.metal = std({ color: 0x9aa0a4, roughness: 0.45, metalness: 0.6 });
  ISL_MATS.white = std({ color: 0xd8d6d0, roughness: 0.8 }); ISL_MATS.red = std({ color: 0xa8392c, roughness: 0.7 });
  ISL_MATS.dark = std({ color: 0x2c2c2a, roughness: 0.9 }); ISL_MATS.log = std({ color: 0x7a5a3a, roughness: 0.95 });
  ISL_MATS.water = std({ color: 0x3c6e82, roughness: 0.15, metalness: 0.1 });
}
function brTree(x, z, h, kind) {
  const y = terrainH(x, z) - 0.1;
  boxes.push({ min: { x: x - 0.3, y, z: z - 0.3 }, max: { x: x + 0.3, y: y + h, z: z + 0.3 }, mat: 'wood' });
  brReserve(x - 0.5, z - 0.5, x + 0.5, z + 0.5);
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = srand() * TAU; DECOR.add(g);
  kind = kind || (srand() < 0.45 ? 'pine' : srand() < 0.6 ? 'oak' : 'cypress');
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, kind === 'oak' ? h * 0.45 : 1.4, 8), XMATS.trunk); tr.position.y = (kind === 'oak' ? h * 0.45 : 1.4) / 2; g.add(tr);
  if (kind === 'pine') {
    for (let i = 0; i < 3; i++) { const r = (1.9 - i * 0.5) * h / 8, c = new THREE.Mesh(new THREE.ConeGeometry(r, h * 0.38, 9), ISL_MATS.pine); c.position.y = 1.2 + i * h * 0.22 + h * 0.19; g.add(c); }
  } else if (kind === 'oak') {
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(h * 0.26, 10, 8), ISL_MATS.oak); c.position.set(srange(-0.8, 0.8), h * 0.62 + srange(-0.3, 0.5), srange(-0.8, 0.8)); g.add(c); }
  } else { const c = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), XMATS.leaf); c.scale.set(0.95, (h - 1) / 2, 0.95); c.position.y = 1 + (h - 1) / 2; g.add(c); }
}
// 圓柱 (冷卻塔、油槽、原木):外觀是圓柱,碰撞用十字形兩個方塊近似
function brCyl(x, z, r, h, mat, y = 0, r2) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2 || r, r, h, 28, 1, !!r2), mat); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; DECOR.add(m);
  if (r2) { const inner = new THREE.Mesh(new THREE.CylinderGeometry(r2 * 0.94, r * 0.94, h, 28, 1, true), mat); inner.material = mat.clone(); inner.material.side = THREE.BackSide; inner.position.copy(m.position); DECOR.add(inner); }
  const a = r * 0.92, b = r * 0.42;
  boxes.push({ min: { x: x - a, y, z: z - b }, max: { x: x + a, y: y + h, z: z + b }, mat: 'concrete' });
  boxes.push({ min: { x: x - b, y, z: z - a }, max: { x: x + b, y: y + h, z: z + a }, mat: 'concrete' });
  brReserve(x - r, z - r, x + r, z + r);
}
// 木柵欄 (可跳過)
function brFence(x1, z1, x2, z2) {
  const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / 2.4));
  for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, z = z1 + (z2 - z1) * i / n; addBlock(x - 0.07, z - 0.07, x + 0.07, z + 0.07, 1.1, 'wood', 0, { noCollide: true, ao: false }); }
  const ax = x1 === x2;
  for (const y of [0.45, 0.85]) addBlock(Math.min(x1, x2) - (ax ? 0.03 : 0), Math.min(z1, z2) - (ax ? 0 : 0.03), Math.max(x1, x2) + (ax ? 0.03 : 0), Math.max(z1, z2) + (ax ? 0 : 0.03), 0.1, 'wood', y, { noCollide: true, ao: false });
  boxes.push({ min: { x: Math.min(x1, x2) - 0.08, y: 0, z: Math.min(z1, z2) - 0.08 }, max: { x: Math.max(x1, x2) + 0.08, y: 0.95, z: Math.max(z1, z2) + 0.08 }, mat: 'wood' });
}
// 乾草捆
function brHay(x, z, rot) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 16), ISL_MATS.hay); m.rotation.z = Math.PI / 2; m.rotation.y = rot || 0; m.position.set(x, 0.75, z); m.castShadow = true; DECOR.add(m);
  boxes.push({ min: { x: x - 0.7, y: 0, z: z - 0.7 }, max: { x: x + 0.7, y: 1.45, z: z + 0.7 }, mat: 'wood' });
}
// 電線桿 + 電線
function brPoles(pts) {
  let prev = null;
  for (const [x, z] of pts) {
    const y = terrainH(x, z), H = 8;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, H, 7), XMATS.trunk); p.position.set(x, y + H / 2, z); p.castShadow = true; DECOR.add(p);
    const cb = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.12), XMATS.trunk); cb.position.set(x, y + H - 0.5, z); DECOR.add(cb);
    boxes.push({ min: { x: x - 0.15, y, z: z - 0.15 }, max: { x: x + 0.15, y: y + H, z: z + 0.15 }, mat: 'wood' });
    const top = new V3(x, y + H - 0.45, z);
    if (prev) {
      const ln = [];
      for (const off of [-0.8, 0, 0.8]) for (let i = 0; i < 8; i++) {
        const k0 = i / 8, k1 = (i + 1) / 8, sag = k => Math.sin(k * Math.PI) * 0.7;
        const a = prev.clone().lerp(top, k0), b = prev.clone().lerp(top, k1); a.x += off; b.x += off; a.y -= sag(k0); b.y -= sag(k1); ln.push(a, b);
      }
      const L = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ln), new THREE.LineBasicMaterial({ color: 0x222222 })); scene.add(L);
    }
    prev = top;
  }
}
// 一堆原木
function brLogs(x, z, alongX) {
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 6, 10), ISL_MATS.log); m.rotation[alongX ? 'z' : 'x'] = Math.PI / 2;
    const o = (i - (3 - r) / 2) * 0.66; m.position.set(x + (alongX ? 0 : o), 0.32 + r * 0.56, z + (alongX ? o : 0)); m.castShadow = true; DECOR.add(m);
  }
  const hx = alongX ? 3 : 1.4, hz = alongX ? 1.4 : 3; boxes.push({ min: { x: x - hx, y: 0, z: z - hz }, max: { x: x + hx, y: 1.75, z: z + hz }, mat: 'wood' }); brReserve(x - hx, z - hz, x + hx, z + hz);
}

MAPDEFS.island = {
  name: '荒野島嶼', sub: '吃雞專用大地圖', br: true, noCity: true,
  bounds: { minX: -ISL, maxX: ISL, minZ: -ISL, maxZ: ISL },
  layout: { x0: -ISL - 1, z0: -ISL - 1, w: ISL * 2 + 2, h: ISL * 2 + 2 },
  walk: [[-ISL - 1, -ISL - 1, ISL + 1, ISL + 1]],
  terrain: { hills: ISL_HILLS, flat: ISL_FLAT },
  sites: { A: { x1: 0, z1: 0, x2: 0, z2: 0, plant: [0, 0], hide: true }, B: { x1: 0, z1: 0, x2: 0, z2: 0, plant: [0, 0], hide: true } },
  spawn: { T: { x: 0, z: 0 }, CT: { x: 0, z: 0 } },
  hostages: [], hostageRoom: [0, 0], rescue: { x: 0, z: 0, r: 0 },
  pts: {
    tsp: [0, 14], ctsp: [0, -14], A: [0, 0], B: [0, 0],
    center: [0, 0], harbor: [95, -92], base: [-97, -97], farm: [-98, 94], village: [103, 100], gas: [-116, 0], quarry: [110, 8], factory: [10, -105], school: [0, 107],
    air: [-140, -160], power: [168, -24], castle: [-165, 165], train: [157, 166], lumber: [-173, 50], north: [25, -170],
    r1: [0, -60], r2: [0, 60], r3: [-60, 0], r4: [60, 0], r5: [-55, -55], r6: [55, -55], r7: [-55, 75], r8: [55, 80],
    o1: [-120, -140], o2: [140, -60], o3: [-150, 100], o4: [130, 150], o5: [-140, 30], o6: [60, -140],
  },
  trails: [['center', 'r1', 'factory', 'north'], ['center', 'r2', 'school'], ['center', 'r3', 'gas', 'o5', 'lumber'], ['center', 'r4', 'quarry', 'power'], ['center', 'r5', 'base', 'o1', 'air'], ['center', 'r6', 'harbor'],
    ['center', 'r7', 'farm', 'o3', 'castle'], ['center', 'r8', 'village', 'o4', 'train'], ['factory', 'o6', 'harbor'], ['school', 'village'], ['gas', 'farm'], ['gas', 'base'], ['quarry', 'harbor'], ['quarry', 'village'], ['power', 'o2', 'harbor']],
  ai: {
    routes: { A: [['center', 'A']], B: [['center', 'B']] }, entrances: { A: ['center'], B: ['center'] }, ctSetups: [[['center'], 'r1']],
    lurk: [['center'], 'r1'], ctPush: ['center'], csHold: ['center'], rescueVia: 'center', rescueAlt: 'center', tCsHold: 'center', smoke: { A: 'center', B: 'center' }, hostageEnt: ['center'],
  },
  theme: { tex: { wall: 'wall_plaster', wall2: 'wall_brick', ground: 'ground_sand', concrete: 'concrete', crate: 'crate', container: 'container' }, albedo: { wall: 0.55, wall2: 0.42 }, sun: 0xfff0dc, sunI: 2.6, hemi: [0xc0d4ee, 0xa89070, 0.72], fog: 0xc2ccd4, fogD: 0.0018, sunDir: [-0.4, 0.72, 0.5] },
  build() {
    BR.spots = []; BR.res = []; islMats(); BLOCK_Y = 0;
    // 停車點 (開局在這些地方放吉普車)
    BR.vehSpots = [[-20, -48, 0], [24, 48, 1.57], [56, -14, 0], [-64, 12, 1.57], [74, -50, 0.3], [-82, -58, 0], [-60, 84, 1.57], [70, 92, 0], [-92, 18, 0],
      [104, 44, 1.57], [-2, -92, 1.57], [16, 92, 0], [-128, -138, 1.57], [146, -76, 0], [-148, 122, 0], [138, 132, 1.57], [-158, 18, 0], [22, -140, 0], [-30, 150, 1.2], [170, 60, 0]];
    // ===== 中央鎮:廣場 + 兩排房子 =====
    fountain(0, 0); for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) cypress(x, z, 6);
    brReserve(-4, -4, 4, 4);
    for (const [x, z, w, d, f] of [[-30, -28, 14, 11, 2], [-8, -28, 12, 10, 1], [14, -28, 14, 11, 2], [35, -28, 12, 10, 1], [-30, 28, 14, 11, 1], [-8, 28, 12, 10, 2], [14, 28, 14, 11, 1], [35, 28, 12, 10, 2], [-33, 0, 12, 12, 2], [34, 0, 12, 12, 1]]) brHouse(x, z, w, d, f);
    addCar(-18, -14, Math.PI / 2 + 0.05); addCar(22, 14, Math.PI / 2 - 0.08); addCar(4, -15, Math.PI / 2 + 0.1);
    cratesAt([[-14, 8, 1.2], [-15.2, 8, 1.0], [12, -8, 1.2], [20, -12, 1.0], [-22, 13, 1.0]]);
    for (const [x, z] of [[-14, 8], [12, -8], [20, -12], [-22, 13]]) brSpot(x + 1.5, 0.05, z);
    barrelsAt([[-20, -18, 1], [-19, -19.2, 0], [26, 18, 0]]); addPallet(9, 17); addPallet(-25, -15);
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
    // ===== 農莊 (西南):主屋、穀倉、柵欄、乾草、水塔 =====
    brHouse(-104, 100, 13, 11, 2); brWarehouse(-78, 114, 16, 18, false, 'wall');
    brFence(-128, 66, -86, 66); brFence(-128, 66, -128, 122); brFence(-86, 66, -86, 80);
    for (const [x, z, r] of [[-120, 76, 0], [-117, 76, 0.2], [-118.5, 78.2, 1.5], [-110, 82, 0.6], [-96, 72, 1.2]]) brHay(x, z, r);
    for (const [x, z] of [[-90, 84], [-112, 118]]) { crateStack(x - 1.2, z - 1.2, x + 1.2, z + 1.2, srand() < 0.5 ? 2.4 : 1.2); brReserve(x - 1.2, z - 1.2, x + 1.2, z + 1.2); brSpot(x + 2, 0.05, z); }
    brCyl(-92, 100, 2.2, 3.2, ISL_MATS.metal, 6); for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) addBlock(-92 + dx - 0.12, 100 + dz - 0.12, -92 + dx + 0.12, 100 + dz + 0.12, 6, 'wood', 0, { noCollide: true });
    for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) boxes.push({ min: { x: -92 + dx - 0.15, y: 0, z: 100 + dz - 0.15 }, max: { x: -92 + dx + 0.15, y: 6, z: 100 + dz + 0.15 }, mat: 'wood' });
    boxes.push({ min: { x: -94.2, y: 6, z: 97.8 }, max: { x: -89.8, y: 9.2, z: 102.2 }, mat: 'metal' });
    brTower(-122, 86);
    // ===== 小村 (東南) =====
    for (const [x, z, w, d, f] of [[84, 84, 12, 10, 1], [104, 80, 12, 10, 2], [122, 100, 10, 10, 1], [88, 110, 12, 10, 2], [110, 120, 12, 9, 1]]) brHouse(x, z, w, d, f);
    addCar(96, 96, 0.3); brFence(78, 74, 78, 96); barrelsAt([[100, 92, 0], [101, 93, 1]]);
    // ===== 加油站 (西) =====
    for (const [x, z] of [[-114, -6], [-104, -6], [-114, 6], [-104, 6]]) addBlock(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 4.6, 'concrete');
    slab(-117, -9, -101, 9, 5.0, 0.4, 'concrete'); brReserve(-117, -9, -101, 9);
    addBlock(-117.2, -9.2, -100.8, 9.2, 0.6, 'containerY', 5.0, { noCollide: true, ao: false });
    addBlock(-111, -2, -107, 2, 1.4, 'concrete'); brSpot(-109, 0.05, 4);
    brHouse(-128, 0, 9, 12, 1); addCar(-96, 3, 0.1); barrelsAt([[-120, 9, 1], [-121, 10, 1]]);
    // ===== 採石場 (東,在小山坡上) =====
    for (let i = 0; i < 18; i++) brRock(116 + srange(-18, 18), 14 + srange(-22, 22), srange(2.5, 6.5));
    for (let i = 0; i < 5; i++) { const x = 116 + srange(-16, 16), z = 14 + srange(-20, 20); brSpot(x, terrainH(x, z) + 0.05, z); }
    // ===== 工廠 (北) =====
    brWarehouse(-6, -112, 26, 16, true); brWarehouse(26, -104, 14, 22, false);
    for (const [x, z, ax, lv] of [[-30, -100, false, 0], [-30, -100, false, 1], [10, -92, true, 0], [44, -118, false, 0]]) { container(x, z, ax, lv); if (!lv) brReserve(x - 3.2, z - 3.2, x + 3.2, z + 3.2); }
    brCyl(46, -96, 1.0, 16, ISL_MATS.dark);                                       // 煙囪
    // ===== 學校 (南) =====
    brHouse(0, 112, 26, 11, 2, 'wall2'); brHouse(-30, 106, 10, 10, 1); brHouse(30, 106, 10, 10, 1);
    brWall(-20, 96, -2, 96.5, 1.6); brWall(2, 96, 20, 96.5, 1.6);
    for (const x of [-14, -6, 6, 14]) addBlock(x - 0.8, 100, x + 0.8, 100.5, 0.75, 'wood');
    // ===== 機場 (西北外圈):跑道、兩座機庫、塔台 =====
    slab(-196, -176, -84, -162, 0.06, 0.06, 'concrete'); brReserve(-196, -176, -84, -162);
    for (let x = -190; x < -88; x += 9) addBlock(x, -169.3, x + 4, -168.7, 0.012, 'trim', 0.06, { noCollide: true, ao: false });
    brWarehouse(-160, -150, 26, 18, true, 'wall'); brWarehouse(-128, -150, 22, 16, true, 'wall');
    brHouse(-100, -148, 12, 10, 2, 'wall2'); brTower(-88, -145, 9);
    addCar(-112, -160, 0); container(-180, -146, false, 0); brReserve(-182, -150, -178, -142); container(-174, -146, false, 0);
    cratesAt([[-142, -142, 1.2], [-143.2, -142, 1.2], [-110, -140, 1.0]]); for (const [x, z] of [[-140, -140], [-112, -142]]) brSpot(x, 0.05, z);
    // ===== 發電廠 (東外圈):冷卻塔、油槽、廠房、管線 =====
    brCyl(182, -44, 10, 22, ISL_MATS.white, 0, 7); brCyl(182, -6, 10, 22, ISL_MATS.white, 0, 7);
    for (const [x, z] of [[156, -52], [164, -52], [156, 8]]) brCyl(x, z, 3.4, 6, ISL_MATS.metal);
    brWarehouse(160, -24, 14, 24, false, 'wall2');
    addBlock(167, -26, 174, -25.4, 0.6, 'trim', 4, { ao: false }); addBlock(167, -22, 174, -21.4, 0.6, 'trim', 2.6, { ao: false });
    cratesAt([[150, -40, 1.2], [150, -38.8, 1.2], [170, 4, 1.0]]); brSpot(152, 0.05, -40); brSpot(170, 0.05, 8); brSpot(152, 0.05, -10);
    // ===== 城堡廢墟 (西南外圈):城牆、角樓、城牆走道、主堡 =====
    { const X0 = -186, X1 = -144, Z0 = 146, Z1 = 188, T = 2, Hc = 5;
      const wall = (x1, z1, x2, z2) => brWall(x1, z1, x2, z2, Hc, 'wall2');
      wall(X0, Z0, -168, Z0 + T); wall(-162, Z0, X1, Z0 + T); wall(X0, Z1 - T, -172, Z1); wall(-160, Z1 - T, X1, Z1);
      wall(X0, Z0, X0 + T, 162); wall(X0, 170, X0 + T, Z1); wall(X1 - T, Z0, X1, 158); wall(X1 - T, 166, X1, Z1);
      for (const [x, z] of [[X0, Z0], [X1 - 6, Z0], [X0, Z1 - 6], [X1 - 6, Z1 - 6]]) { addBlock(x, z, x + 6, z + 6, 8, 'wall2', 0, { trim: true }); brReserve(x, z, x + 6, z + 6); }
      for (let x = X0 + 7; x < X1 - 7; x += 2) { addBlock(x, Z0 - 0.1, x + 0.9, Z0 + 0.5, 0.8, 'wall2', Hc, { ao: false }); addBlock(x, Z1 - 0.5, x + 0.9, Z1 + 0.1, 0.8, 'wall2', Hc, { ao: false }); }
      stairs(X0 + T, 176, X0 + T + 1.6, 186, '-z', Hc, 'wall2'); stairs(X1 - T - 1.6, 148, X1 - T, 158, '+z', Hc, 'wall2');
      brHouse(-165, 167, 12, 12, 2, 'wall2');
      for (const [x, z] of [[-178, 154], [-152, 180], [-176, 182], [-150, 152]]) brSpot(x, 0.05, z); brSpot(X0 + 1, Hc + 0.05, Z1 - 1);
      for (const [x, z] of [[-172, 156], [-156, 176]]) { addBlock(x - 1.5, z - 0.5, x + 1.5, z + 0.5, srange(0.8, 1.6), 'wall2'); }
    }
    // ===== 火車貨運站 (東南外圈):鐵軌、車廂、月台、車站 =====
    for (const z of [150, 160, 170]) { for (const dz of [-0.75, 0.75]) addBlock(118, z + dz - 0.06, 197, z + dz + 0.06, 0.14, 'trim', 0, { ao: false }); for (let x = 119; x < 197; x += 1.6) addBlock(x, z - 1.1, x + 0.3, z + 1.1, 0.06, 'wood', 0, { noCollide: true, ao: false }); }
    BLOCK_Y = 0.6;
    for (const [x, z] of [[128, 150], [135, 150], [150, 160], [157, 160], [164, 160], [176, 170], [183, 170]]) { container(x, z, true, 0); }
    BLOCK_Y = 0;
    for (const [x, z] of [[128, 150], [135, 150], [150, 160], [157, 160], [164, 160], [176, 170], [183, 170]]) { addBlock(x - 2.6, z - 1, x + 2.6, z + 1, 0.6, 'containerW', 0, { ao: false }); brReserve(x - 3.2, z - 1.3, x + 3.2, z + 1.3); }
    slab(120, 176, 196, 180, 0.9, 0.9, 'concrete'); brReserve(120, 176, 196, 180);
    brHouse(146, 186, 20, 9, 2, 'wall2'); brHouse(178, 186, 10, 8, 1);
    for (const [x, z] of [[142, 160], [170, 150], [190, 164]]) brSpot(x, 0.05, z);
    // ===== 伐木場 (西外圈):鋸木廠、原木堆、木屋 =====
    brWarehouse(-170, 64, 18, 14, true, 'wall'); brHouse(-184, 34, 10, 9, 1); brHouse(-160, 30, 10, 9, 2);
    for (const [x, z, ax] of [[-186, 54, false], [-180, 54, false], [-156, 48, true], [-156, 42, true], [-176, 44, true]]) brLogs(x, z, ax);
    addCar(-165, 46, Math.PI / 2); brSpot(-168, 0.05, 50); brSpot(-188, 0.05, 70);
    // ===== 北方小鎮 =====
    for (const [x, z, w, d, f] of [[0, -176, 12, 10, 2], [22, -182, 10, 9, 1], [44, -176, 12, 10, 1], [10, -158, 10, 9, 1], [40, -156, 12, 9, 2]]) brHouse(x, z, w, d, f);
    addCar(28, -166, 0.05); barrelsAt([[16, -165, 0], [17, -166, 1]]);
    // ===== 山頂電台 (南方山丘頂) =====
    { const [hx, hz] = [-50, 168]; brHouse(hx + 6, hz, 9, 8, 1, 'wall2'); const y = terrainH(hx - 4, hz);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.4, 26, 6), ISL_MATS.red); mast.position.set(hx - 4, y + 13, hz); DECOR.add(mast);
      for (let k = 1; k < 5; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.08), ISL_MATS.metal); b.position.set(hx - 4, y + k * 5, hz); DECOR.add(b); }
      boxes.push({ min: { x: hx - 4.4, y, z: hz - 0.4 }, max: { x: hx - 3.6, y: y + 26, z: hz + 0.4 }, mat: 'metal' }); brReserve(hx - 5, hz - 1, hx - 3, hz + 1);
      brSpot(hx - 2, terrainH(hx - 2, hz + 3) + 0.05, hz + 3); }
    // ===== 零散房屋 (只蓋在接近平地處) =====
    for (const [x, z, w, d, f] of [[-62, -30, 10, 9, 1], [60, 30, 11, 9, 2], [-56, 62, 10, 9, 1], [62, -52, 10, 9, 1], [-20, 72, 10, 9, 1], [24, -68, 10, 9, 1], [-76, 30, 10, 9, 2], [72, -14, 10, 9, 1], [-44, -76, 10, 9, 1], [48, 78, 10, 9, 1],
      [-150, -10, 10, 9, 1], [140, 60, 10, 9, 2], [-60, -140, 10, 9, 1], [80, -150, 10, 9, 1], [-110, 150, 10, 9, 2], [100, 160, 10, 9, 1], [150, -100, 10, 9, 1], [-150, -120, 10, 9, 1], [-30, 150, 10, 9, 1], [-180, 0, 9, 9, 1]]) {
      const [lo, hi] = footY(x - w / 2, z - d / 2, x + w / 2, z + d / 2); if (hi - lo > 1.2 || !brFree(x, z, Math.max(w, d) / 2)) continue; brHouse(x, z, w, d, f);
    }
    // ===== 電線桿沿主要道路 =====
    brPoles([[-40, -6], [-62, -4], [-84, -2], [-96, -14]]); brPoles([[6, 44], [6, 66], [4, 88]]); brPoles([[46, -6], [70, 2], [92, 4]]); brPoles([[-150, 92], [-160, 116], [-168, 138]]); brPoles([[130, 140], [146, 122], [160, 104]]);
    // ===== 森林、岩石、木箱 =====
    for (const [cx, cz, r, n] of [[-50, 168, 40, 26], [60, 165, 32, 18], [166, 96, 34, 20], [176, -132, 40, 26], [110, -176, 30, 16], [-45, -170, 30, 16], [-170, -86, 34, 22], [-178, 112, 24, 12], [-62, 44, 14, 6], [62, 48, 14, 6], [-130, 40, 20, 10], [40, 130, 18, 8], [-20, -140, 20, 10], [140, -170, 20, 10]]) {
      for (let i = 0, k = 0; i < n * 6 && k < n; i++) { const a = srand() * TAU, d = Math.sqrt(srand()) * r, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (!brFree(x, z, 1.6)) continue; brTree(x, z, srange(6, 10)); k++; }
    }
    for (let i = 0, n = 0; i < 800 && n < 90; i++) { const x = srange(-ISL + 8, ISL - 8), z = srange(-ISL + 8, ISL - 8); if (!brFree(x, z, 1.5)) continue; brTree(x, z, srange(5, 8.5)); n++; }
    for (let i = 0, n = 0; i < 600 && n < 70; i++) { const x = srange(-ISL + 8, ISL - 8), z = srange(-ISL + 8, ISL - 8); if (!brFree(x, z, 4)) continue; brRock(x, z, srange(1.6, 4.5)); n++; if (srand() < 0.3) brSpot(x + 3, terrainH(x + 3, z + 3) + 0.05, z + 3); }
    for (let i = 0, n = 0; i < 500 && n < 46; i++) {
      const x = srange(-ISL + 8, ISL - 8), z = srange(-ISL + 8, ISL - 8); if (!brFree(x, z, 2)) continue;
      const y = terrainH(x, z); BLOCK_Y = y - 0.15; crate(x, z, srange(1.0, 1.3)); BLOCK_Y = 0; brReserve(x - 0.7, z - 0.7, x + 0.7, z + 0.7); brSpot(x + 1.4, terrainH(x + 1.4, z) + 0.05, z); n++;
    }
    // ===== 地圖邊緣:岩壁 =====
    for (let a = -ISL - 14; a < ISL + 14; a += 7) {
      for (const [x, z] of [[a, -ISL - 7], [a, ISL + 7], [-ISL - 7, a], [ISL + 7, a]]) { const s = srange(7, 12); addBlock(x - s / 2, z - s / 2, x + s / 2, z + s / 2, srange(8, 20), 'rock', -0.5, { ao: false }); }
    }
    addLamp('+z', 0, -33.5, 3.0);
  },
};
