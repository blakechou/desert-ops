'use strict';
// ======================================================================
//  內建地圖:沙漠2 / 古城巷戰 / 港口倉庫 / 訓練營 (2v2)
//  每張地圖共用相同的命名點 (tsp、longTop、midDoors…),電腦 AI 的路線不需修改。
//  設計原則:兩隊重生區之間沒有任何直線視線 (中路一律做錯位轉折),開局看不到敵人。
// ======================================================================
const MAP_BOUNDS = { minX: -71, maxX: 71, minZ: -79, maxZ: 79 };
let CUR_MAP = null, MAP_TRAILS = null;
const XMATS = {};
function extraMats() {
  if (XMATS.leaf) return;
  XMATS.leaf = std({ color: 0x2f4a24, roughness: 0.95 });
  XMATS.trunk = std({ color: 0x4a3a2a, roughness: 1 });
  XMATS.water = std({ color: 0x3d6a78, metalness: 0.2, roughness: 0.08, envMapIntensity: 1.4 });
  XMATS.steel = std({ color: 0x8a8f94, metalness: 0.75, roughness: 0.45 });
  XMATS.yellow = std({ color: 0xd9a21b, metalness: 0.4, roughness: 0.55 });
  XMATS.bollard = std({ color: 0x2a2a2a, metalness: 0.6, roughness: 0.6 });
  XMATS.sea = std({ color: 0x0b2129, metalness: 0.0, roughness: 0.6, envMapIntensity: 0.22 });
  TEXSCALE.wood = 2.2;
  XMATS.hull = std({ color: 0x5a1f1c, metalness: 0.5, roughness: 0.6 });
  XMATS.hull2 = std({ color: 0x2b4f6e, metalness: 0.5, roughness: 0.55 });
  XMATS.white = std({ color: 0xd8d8d2, metalness: 0.2, roughness: 0.6 });
}

// ---------- 共用小工具 ----------
// 通道上方的拱頂/橫梁 (高於跳躍高度,不影響行走)
function lintel(x1, z1, x2, z2, mat = 'wall2', y = 3.6, h = 1.4) { addBlock(x1, z1, x2, z2, h, mat, y, { trim: true }); }
function cratesAt(list) { for (const [x, z, s, y] of list) crate(x, z, s, y || 0); }
function barrelsAt(list) { for (const [x, z, red] of list) addBarrel(x, z, red); }
function flushBags() {
  if (!bagMatrices.length) return;
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 8), MATS.burlap, bagMatrices.length);
  bagMatrices.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = im.receiveShadow = true; scene.add(im);
}
function pointLights(list, color = 0xffc880, power = 1.6, dist = 15) { for (const [x, y, z] of list) { const l = new THREE.PointLight(color, power, dist, 2); l.position.set(x, y, z); scene.add(l); } }
// 貨櫃 (6 × 2.4 × 2.6 m),可堆疊
function container(x, z, alongX = true, level = 0, mat) {
  const L = 6.05, Wd = 2.44, H = 2.6, hx = (alongX ? L : Wd) / 2, hz = (alongX ? Wd : L) / 2;
  if (!mat) { containerMats(); mat = CONTAINER_MATS[Math.abs(Math.round(x * 7 + z * 13 + level * 3)) % CONTAINER_MATS.length]; }
  addBlock(x - hx, z - hz, x + hx, z + hz, H, mat, level * H);
}
// 不同顏色的貨櫃:照片轉灰階後再上色
const CONTAINER_MATS = ['container', 'containerB', 'containerG', 'containerY', 'containerW'];
function containerMats() {
  if (MATS.containerB || !MATS.container || !MATS.container.map || !MATS.container.map.image) return;
  const src = MATS.container.map.image, S = src.width, c = makeCanvas(S, S), g = c.getContext('2d'); g.drawImage(src, 0, 0);
  const id = g.getImageData(0, 0, S, S), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const l = Math.min(255, (0.42 * d[i] + 0.45 * d[i + 1] + 0.13 * d[i + 2]) * 1.45); d[i] = d[i + 1] = d[i + 2] = l; }
  g.putImageData(id, 0, 0);
  const map = canvasTex(c, { srgb: true }); map.repeat.copy(MATS.container.map.repeat);
  for (const [k, col] of [['containerB', 0x3a6c96], ['containerG', 0x5d7a45], ['containerY', 0xc29a3a], ['containerW', 0xa8a8a2]]) {
    const mm = MATS.container.clone(); mm.map = map; mm.color.set(col).convertSRGBToLinear(); MATS[k] = mm; TEXSCALE[k] = TEXSCALE.container;
  }
}
// 一整堆木箱 (外觀是一個個箱子,碰撞只用一個方塊)
function crateStack(x1, z1, x2, z2, h, s = 1.2) {
  const nx = Math.max(1, Math.round((x2 - x1) / s)), nz = Math.max(1, Math.round((z2 - z1) / s)), ny = Math.max(1, Math.round(h / s));
  const sx = (x2 - x1) / nx, sz = (z2 - z1) / nz, sy = h / ny;
  if (ny > 1) boxes.push({ min: { x: x1, y: 0, z: z1 }, max: { x: x2, y: h - sy, z: z2 }, mat: 'crate' });
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const top = ny > 1 && srand() < 0.18 ? ny - 1 : ny, cx1 = x1 + i * sx, cz1 = z1 + k * sz;
    for (let j = 0; j < top; j++) addBlock(cx1 + 0.01, cz1 + 0.01, cx1 + sx - 0.01, cz1 + sz - 0.01, sy - 0.01, 'crate', j * sy, { noCollide: true });
    if (top === ny) boxes.push({ min: { x: cx1, y: (ny - 1) * sy, z: cz1 }, max: { x: cx1 + sx, y: h, z: cz1 + sz }, mat: 'crate' });
  }
}
// 柏樹
function cypress(x, z, h = 7) {
  boxes.push({ min: { x: x - 0.3, y: 0, z: z - 0.3 }, max: { x: x + 0.3, y: h, z: z + 0.3 }, mat: 'wood' });
  foliTree(x, BLOCK_Y || 0, z, h, 'cypress');
}
// 噴水池 (廣場中央)
function fountain(x, z) {
  boxes.push({ min: { x: x - 2.4, y: 0, z: z - 2.4 }, max: { x: x + 2.4, y: 0.7, z: z + 2.4 }, mat: 'concrete' });
  boxes.push({ min: { x: x - 0.45, y: 0, z: z - 0.45 }, max: { x: x + 0.45, y: 2.4, z: z + 0.45 }, mat: 'concrete' });
  const g = new THREE.Group(); g.position.set(x, 0, z); DECOR.add(g);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.55, 0.7, 32), MATS.trim); rim.position.y = 0.35; g.add(rim);
  const w = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.05, 32), XMATS.water); w.position.y = 0.6; g.add(w);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 2.0, 16), MATS.trim); col.position.y = 1.2; g.add(col);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.35, 0.35, 24), MATS.trim); bowl.position.y = 2.25; g.add(bowl);
}
// 碼頭繫纜樁
function bollard(x, z) {
  boxes.push({ min: { x: x - 0.25, y: 0, z: z - 0.25 }, max: { x: x + 0.25, y: 0.8, z: z + 0.25 }, mat: 'barrel' });
  const g = new THREE.Group(); g.position.set(x, 0, z); DECOR.add(g);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.8, 14), XMATS.bollard); b.position.y = 0.4; g.add(b);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 14), XMATS.bollard); cap.position.y = 0.82; g.add(cap);
}
// 遠方港口吊車 (只是佈景,在地圖外)
function gantryCrane(x, z, ry) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; DECOR.add(g);
  for (const sx of [-6, 6]) for (const sz of [-5, 5]) lb(g, 0.8, 28, 0.8, XMATS.yellow, sx, 14, sz);
  lb(g, 14, 1.6, 12, XMATS.yellow, 0, 28, 0);
  lb(g, 2.2, 1.8, 46, XMATS.yellow, 0, 30.6, -12);
  lb(g, 3, 3, 3, XMATS.steel, 0, 32.5, 2);
}

// 有開口 (門、窗) 的牆:axis 'x' = 牆沿 x 延伸、位於 z=c;holes = [[a, b, y0, y1], ...]
function holeWall(axis, c, a1, a2, holes, H, mat = 'wall2', t = 0.5) {
  const cuts = new Set([a1, a2]);
  for (const [a, b] of holes) { cuts.add(clamp(a, a1, a2)); cuts.add(clamp(b, a1, a2)); }
  const xs = [...cuts].sort((p, q) => p - q);
  const seg = (a, b, y0, y1) => { if (y1 - y0 < 0.02) return; if (axis === 'x') addBlock(a, c - t / 2, b, c + t / 2, y1 - y0, mat, y0, { trim: y1 >= H - 0.01 }); else addBlock(c - t / 2, a, c + t / 2, b, y1 - y0, mat, y0, { trim: y1 >= H - 0.01 }); };
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1]; if (b - a < 0.01) continue; const m = (a + b) / 2;
    const hs = holes.filter(h => h[0] <= m && h[1] >= m).map(h => [h[2], h[3]]).sort((p, q) => p[0] - q[0]);
    let y = 0;
    for (const [y0, y1] of hs) { seg(a, b, y, y0); y = Math.max(y, y1); }
    seg(a, b, y, H);
  }
}
// 樓梯:在矩形內沿 dir 方向 ('+x' '-x' '+z' '-z') 往上爬到 top,每階約 0.4 m
function stairs(x1, z1, x2, z2, dir, top, mat = 'concrete') {
  const n = Math.max(1, Math.ceil(top / 0.4 - 1e-6)), ax = dir[1], L = ax === 'x' ? x2 - x1 : z2 - z1, d = L / n;
  for (let k = 0; k < n; k++) {
    const h = top * (k + 1) / n, a = dir[0] === '+' ? k * d : L - (k + 1) * d;
    if (ax === 'x') addBlock(x1 + a, z1, x1 + a + d, z2, h, mat); else addBlock(x1, z1 + a, x2, z1 + a + d, h, mat);
  }
}
// 樓板 / 屋頂 (上表面在 y)
function slab(x1, z1, x2, z2, y, th = 0.3, mat = 'concrete') { addBlock(x1, z1, x2, z2, th, mat, y - th, { ao: false }); }
// 欄杆 (細長、會擋人)
function railing(x1, z1, x2, z2, y, h = 1.0) { addBlock(x1, z1, x2, z2, 0.08, 'concrete', y + h - 0.08, { ao: false }); const n = Math.max(1, Math.round(Math.max(x2 - x1, z2 - z1) / 1.2)); for (let i = 0; i <= n; i++) { const t = i / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t; addBlock(x - 0.04, z - 0.04, x + 0.04, z + 0.04, h - 0.08, 'concrete', y, { noCollide: true, ao: false }); } boxes.push({ min: { x: Math.min(x1, x2) - 0.04, y, z: Math.min(z1, z2) - 0.04 }, max: { x: Math.max(x1, x2) + 0.04, y: y + h, z: Math.max(z1, z2) + 0.04 }, mat: 'barrel' }); }
// 門洞上方補滿到 h 的門楣
function doorTop(x1, z1, x2, z2, y, top = 7.5, mat = 'wall2') { addBlock(x1, z1, x2, z2, top - y, mat, y, { trim: true }); }

// ======================================================================
//  地圖定義
// ======================================================================
const MAPDEFS = {
  // ---------------- 沙漠2 (原本的地圖,修正中路直線視線) ----------------
  dust: {
    name: '沙漠2', sub: 'de_dust2 風格',
    walk: [
      [-22, 50, 24, 76], [24, 54, 56, 66], [46, 36, 56, 54], [46, -36, 64, 36], [64, 18, 70, 34], [26, -66, 66, -36],
      [12, -38, 22, -6], [12, -46, 28, -38], [6, -6, 22, 0], [-6, -22, 6, 50], [-8, -48, 8, -22], [-14, -78, 18, -48],
      [18, -62, 26, -54], [-30, -60, -14, -48], [-68, -70, -30, -30], [-48, -30, -36, -8], [-50, -8, -28, 24], [-28, 0, -6, 7],
      [-50, 24, -36, 58], [-36, 50, -22, 62],
    ],
    sites: { A: { x1: 34, z1: -64, x2: 64, z2: -40, plant: [50, -55] }, B: { x1: -66, z1: -68, x2: -36, z2: -36, plant: [-52, -57] } },
    spawn: { T: { x: 0, z: 66 }, CT: { x: 2, z: -66 } },
    hostages: [[-47, 16], [-44, 21], [-40, 22.5], [-48, 9]], hostageRoom: [-44, 14], rescue: { x: 2, z: -66, r: 10 },
    pts: {
      tsp: [0, 64], ctsp: [2, -64], longOut: [40, 60], longDoors: [51, 49], longMid: [55, 10], longTop: [55, -30], pit: [66, 26], A: [48, -52], Aback: [60, -60],
      midTop: [0, 40], mid: [2, 8], midDoors: [0, -17], ctMid: [0, -36], catBottom: [16, -3], cat: [17, -24], catTop: [20, -42],
      tunOut: [-43, 40], upTun: [-42, 2], lowTun: [-18, 3.5], bExit: [-42, -20], B: [-50, -52], Bback: [-62, -64], bDoors: [-21, -54], ctA: [22, -58],
    },
    theme: { tex: { wall: 'wall_sandstone', wall2: 'wall_plaster', ground: 'ground_sand', concrete: 'concrete', crate: 'crate', container: 'container' }, sun: 0xffeeda, sunI: 2.7, hemi: [0xbcd2ec, 0xb08f62, 0.55], fog: 0xb7c3cc, fogD: 0.0032, sunDir: [-0.42, 0.74, 0.52] },
    build() {
      // ---- 中門 ----
      addBlock(-6, -22, -2, -20, 6.5, 'wall2', 0, { trim: true }); addBlock(2, -22, 6, -20, 6.5, 'wall2', 0, { trim: true });
      addBlock(-2, -22, 2, -20, 3.1, 'wall2', 3.4, { trim: true });
      addDoorLeaf(-2, -19.95, -Math.PI / 2, 1.9, 3.3); addDoorLeaf(2, -22.05, Math.PI / 2 + 0.5, 1.9, 3.3);
      // ---- CT 中路屏障牆:擋住 T 重生點 → 中路 → CT 重生點 的直線視線 ----
      addBlock(-4.5, -29, 4.5, -26.5, 4.6, 'wall', 0, { trim: true });
      // ---- 長廊門 ----
      addBlock(46, 44, 49.5, 45.5, 7, 'wall', 0, { trim: true }); addBlock(52.5, 44, 56, 45.5, 7, 'wall', 0, { trim: true });
      addBlock(49.5, 44, 52.5, 45.5, 3.8, 'wall', 3.2);
      addDoorLeaf(49.5, 43.95, Math.PI / 2 + 0.25, 1.5, 3.1); addDoorLeaf(52.5, 45.55, -Math.PI / 2 - 0.9, 1.5, 3.1);
      // ---- B 門 ----
      addBlock(-27, -60, -25.5, -56, 7, 'wall2', 0, { trim: true }); addBlock(-27, -52, -25.5, -48, 7, 'wall2', 0, { trim: true });
      addBlock(-27, -56, -25.5, -52, 3.8, 'wall2', 3.2);
      addDoorLeaf(-27.05, -56, Math.PI, 2, 3.1); addDoorLeaf(-25.45, -52, 0.6, 2, 3.1);
      // ---- 貓道 (高架 1.5m + 兩端樓梯) ----
      addBlock(12, -34, 22, -12, 1.5, 'concrete');
      for (let k = 1; k <= 5; k++) addBlock(12, -6 - 1.2 * k, 22, -6 - 1.2 * (k - 1), 0.3 * k, 'concrete');
      for (let k = 1; k <= 4; k++) addBlock(12, -34 - 1.2 * k, 22, -34 - 1.2 * (k - 1), 1.5 - 0.3 * k, 'concrete');
      for (let z = -33; z <= -13; z += 4) addBlock(21.6, z, 21.9, z + 0.3, 1.0, 'concrete', 1.5, { noCollide: true, ao: false });
      // ---- 包點平台 ----
      addBlock(40, -62, 56, -46, 0.45, 'concrete'); addBlock(-60, -64, -44, -50, 0.45, 'concrete');
      // ---- 通道屋頂與柱子 ----
      addBlock(-50, -8, -28, 24, 1.2, 'concrete', 4.2); addBlock(-48, -20, -36, -8, 1.2, 'concrete', 4.2);
      addBlock(-28, 0, -6, 7, 1.2, 'concrete', 3.6);
      addBlock(-36, 12, -32, 18, 4.2, 'wall2'); addBlock(-46, -2, -43, 2, 4.2, 'wall2');
      // ---- 掩體 ----
      cratesAt([
        [-16, 56, 2.4], [18, 58, 2.4], [-18, 72, 1.2], [20, 72, 1.2], [20, 70.8, 1.2], [-12, 74, 1.2],
        [34, 57, 1.2], [35.2, 57, 1.2], [34.6, 57, 1.2, 1.2], [44, 64, 2.4], [54, 50, 1.2],
        [50, 24, 2.4], [60, -6, 1.2], [60.6, -7.2, 1.2], [62, 4, 1.2],
        [44, -56, 1.2, 0.45], [45.2, -56, 1.2, 0.45], [44.6, -56, 1.2, 1.65], [52, -50, 2.4, 0.45], [62, -62, 1.2], [36, -62, 2.4], [30, -40, 1.2],
        [19, -20, 1.2, 1.5],
        [-2.5, 12, 1.2], [4, 30, 1.2], [-4.5, 24, 2.4],
        [-6, -38, 1.2], [-10, -72, 1.2], [14, -74, 2.4], [12, -60, 1.2], [-11, -52, 1.2],
        [-54, -58, 2.4, 0.45], [-51.6, -58.6, 1.2, 0.45], [-47, -54, 1.2, 0.45], [-64, -66, 1.2], [-64, -64.8, 1.2], [-40, -36, 2.4], [-64, -36, 1.2],
        [-46, 20, 1.2], [-40, 50, 2.4], [-48, 30, 1.2], [-31, 4.5, 1.2],
      ]);
      addBlock(47, -14, 49.6, -4, 2.6, 'container'); addBlock(-34, 54, -28, 56.4, 2.6, 'container');
      barrelsAt([[62.5, 16, 1], [62.5, 15.2, 0], [-66, -46, 1], [-66.5, -45, 0], [15.5, -76, 1], [16.4, -76.3, 0], [-48.5, -6, 1], [-48.6, -5, 1], [22.5, 74.5, 0], [-20.5, 51, 1], [7, -46.5, 0], [64.5, -38, 1]]);
      addSandbags(50, -40, 55, -39.4); addSandbags(-56, -38, -51, -37.4); addSandbags(-4, 44.5, 0, 45.1); addSandbags(36, -48, 36.6, -44);
      flushBags();
      addPallet(-28, -62.5); addPallet(38, 62); addPallet(-44, 44); addPallet(58, -20);
      addCar(8, 73.5, Math.PI / 2 + 0.15); addCar(58.5, 30, 0.1); addCar(-60, -34, Math.PI / 2);
      addSign('+z', -66, 46, 3.6, MATS.signA, 2.6); addSign('-x', 66, -48, 3.6, MATS.signA, 2.4);
      addSign('+z', -70, -52, 3.6, MATS.signB, 2.6); addSign('+x', -68, -48, 3.6, MATS.signB, 2.4);
      addSign('-x', 6, 34, 3.4, MATS.signA, 1.5); addSign('+x', -6, 34, 3.4, MATS.signB, 1.5);
      addWire(new V3(-6.1, 7.4, 20), new V3(6.1, 7.4, 22), 1.0); addWire(new V3(46.1, 7.4, 0), new V3(63.9, 7.4, -2), 1.3);
      addWire(new V3(-8.1, 7.4, -30), new V3(8.1, 7.4, -32), 1.0); addWire(new V3(24.1, 7.4, 60), new V3(24.1, 7.4, 70), 0.8);
      pointLights([[-39, 3.7, 8], [-17, 3.1, 3.5], [-42, 3.7, -14]]);
      addLamp('+x', -50, 8, 3.7); addLamp('-z', 7, -18, 3.2); addLamp('+x', -48, -14, 3.7);
    },
  },

  // ---------------- 古城巷戰 (斜對角:T 西北、CT 東南;A 教堂廣場、B 室內市集) ----------------
  town: {
    name: '古城巷戰', sub: '地中海石造小鎮',
    walk: [
      [-68, 50, -38, 76],   // T 重生庭院
      [-38, 64, 18, 74],    // 北街 (T → A 長路)
      [18, 62, 28, 72],     // A 拱門
      [28, 30, 66, 74],     // A 教堂廣場
      [-20, 41, -14, 64],   // 飯店巷
      [-19, 39, -15, 42],   // 飯店北門
      [-24, 18, 2, 40],     // 飯店 (兩層樓,可進入)
      [-14, -14, 16, 18],   // 噴泉廣場 (中路)
      [16, 4, 34, 14],      // 上坡巷
      [24, 14, 34, 30],     // 台地 → A
      [34, 4, 40, 10],      // 台地 ↔ 花園 小通道
      [40, -8, 66, 14],     // 修道院花園
      [50, 14, 66, 30],     // 花園 → A
      [54, -50, 66, -8],    // CT 坡道街
      [34, -76, 66, -50],   // CT 重生區
      [22, -52, 40, -42],   // 鐘樓巷 (CT → 中路)
      [16, -42, 26, -14],
      [10, -20, 16, -14],
      [-30, -66, 34, -56],  // 南街 (CT → B)
      [-68, -72, -30, -36], // B 室內市集
      [-68, -36, -56, 50],  // 階梯巷 (T → B)
      [-56, -26, -40, -20], // 運河步道
      [-40, -30, -22, -14], // 麵包店 (可進入)
      [-34, -14, -14, -4],  // 麵包店前巷 (中路 → B)
      [-36, -36, -32, -30], // 麵包店後門 → 市集
    ],
    sites: { A: { x1: 34, z1: 34, x2: 64, z2: 62, plant: [48, 46] }, B: { x1: -66, z1: -70, x2: -36, z2: -40, plant: [-50, -55] } },
    spawn: { T: { x: -53, z: 63 }, CT: { x: 50, z: -63 } },
    hostages: [[-18, 24], [-8, 32], [-3, 23], [-19, 34]], hostageRoom: [-10, 28], rescue: { x: 50, z: -63, r: 10 },
    pts: {
      tsp: [-53, 63], ctsp: [50, -63], A: [48, 46], B: [-50, -55],
      nst1: [-22, 69], nst2: [10, 68], aGate: [24, 67], Aback: [60, 68], aSouth: [58, 26], garden: [52, 2], passage: [37, 7],
      hotelN: [-17, 52], hotel: [-10, 27], sq: [0, -4], terr: [22, 9], terrTop: [29, 22], clk: [21, -30],
      sa1: [-60, 34], sa2: [-59, -2], hallN: [-62, -32], hallE: [-26, -61], Bback: [-62, -66], lane: [-26, -9], bakery: [-31, -22], bkS: [-34, -34], cw: [-48, -23],
    },
    trails: [['tsp', 'nst1', 'nst2', 'aGate', 'A'], ['tsp', 'hotelN', 'hotel', 'sq', 'terr', 'terrTop', 'A'], ['tsp', 'sa1', 'sa2', 'hallN', 'B'], ['sq', 'lane', 'bakery', 'bkS', 'B'], ['ctsp', 'clk', 'sq'], ['ctsp', 'aSouth', 'A'], ['ctsp', 'hallE', 'B']],
    ai: {
      routes: { A: [['nst1', 'nst2', 'aGate', 'A'], ['hotelN', 'hotel', 'sq', 'terr', 'terrTop', 'A']], B: [['sa1', 'sa2', 'hallN', 'B'], ['hotelN', 'hotel', 'sq', 'lane', 'bakery', 'bkS', 'B']] },
      entrances: { A: ['aGate', 'terrTop', 'aSouth'], B: ['hallN', 'bkS', 'hallE'] },
      ctSetups: [[['aSouth', 'A'], 'aGate'], [['hallE', 'B'], 'hallN'], [['A'], 'terrTop'], [['clk'], 'sq'], [['garden'], 'passage'], [['Bback'], 'bkS'], [['terrTop'], 'terr'], [['B'], 'hallN']],
      lurk: [['hotelN', 'hotel'], 'sq'], ctPush: ['aGate', 'terrTop', 'sq', 'hallN'], csHold: ['sq', 'hotelN', 'lane', 'aGate'],
      rescueVia: 'sq', rescueAlt: 'lane', tCsHold: 'clk', smoke: { A: 'aSouth', B: 'hallE' }, hostageEnt: ['sq', 'hotelN', 'lane'],
    },
    theme: { tex: { wall: 'wall_town', wall2: 'wall_brick', ground: 'ground_cobble', concrete: 'concrete', crate: 'crate', container: 'container' }, albedo: { wall: 0.5, wall2: 0.4 }, sun: 0xffe4c4, sunI: 2.5, hemi: [0xc4d6f0, 0x9a8a74, 0.66], fog: 0xc6d0da, fogD: 0.0028, sunDir: [0.5, 0.66, 0.42] },
    build() {
      // ===== 飯店:兩層樓,一樓大廳 + 二樓客房,南面門窗朝噴泉廣場 =====
      addBlock(-24, 18.5, 2, 40, 0.03, 'wood', 0, { ao: false });
      holeWall('x', 18.25, -24, 2, [[-9, -6, 0, 2.9], [-13, -11, 1.0, 2.4], [-3.5, -1.5, 1.0, 2.4], [-13.5, -10.5, 4.6, 5.7], [-5, -2, 4.6, 5.7]], 6.6, 'wall2', 0.5);
      doorTop(-19, 40, -15, 41, 3.0, 7.5, 'wall2');
      stairs(-24, 27, -21, 38, '-z', 3.6, 'wall');                    // 室內樓梯 (由北往南爬升)
      slab(-24, 18.5, 2, 27, 3.6, 0.3, 'wood'); slab(-21, 27, 2, 40, 3.6, 0.3, 'wood');         // 二樓樓板 (樓梯井留空)
      slab(-24, 18.5, 2, 40, 6.5, 0.3, 'concrete');                    // 屋頂
      railing(-21, 27.05, -21, 38, 3.6); railing(-21, 38, -24, 38, 3.6);
      holeWall('z', -8, 27, 40, [[30, 32.5, 3.6, 6.0], [35, 37, 0, 2.8]], 6.2, 'wall', 0.3); // 二樓隔間牆 + 一樓走道門
      addBlock(-14, 30, -8.6, 31, 1.1, 'wood'); addBlock(-12, 34, -10, 36, 0.5, 'wood');  // 櫃台、矮桌
      for (const [x, z] of [[-18, 22], [-2, 22]]) addBlock(x - 0.35, z - 0.35, x + 0.35, z + 0.35, 3.3, 'wall2', 0.0);
      cratesAt([[-22.4, 20, 1.0], [0.6, 38.6, 1.0], [-3, 33, 1.0, 3.6], [-15, 21, 1.0, 3.6]]);
      pointLights([[-12, 3.0, 29], [-8, 5.9, 28]], 0xffd2a0, 1.6, 16);
      // ===== 噴泉廣場 =====
      fountain(1, 2); cypress(-12, 16); cypress(14, 16); cypress(-12, -12, 6);
      addBlock(6, -10, 12, -9.2, 1.0, 'wall', 0, { trim: true }); addBlock(-11, 8, -10.2, 13, 1.0, 'wall', 0, { trim: true });
      cratesAt([[9, 12, 1.0], [9, 13.2, 1.0], [-6, -11, 1.2], [13, 0, 1.0]]);
      addCar(-6, 12, 0.3);
      // ===== 上坡巷 + 台地 (1.6 m) =====
      stairs(24, 14, 34, 18, '+z', 1.6); addBlock(24, 18, 34, 26, 1.6, 'concrete'); stairs(24, 26, 34, 30, '-z', 1.6);
      cratesAt([[18, 12.5, 1.0], [30, 5, 1.0]]);
      // ===== 修道院花園 =====
      for (const [x, z] of [[44, -4], [44, 10], [62, -4], [62, 10], [53, 12]]) cypress(x, z, 6.5);
      addBlock(48, 0, 58, 1, 1.0, 'wall', 0, { trim: true }); addBlock(50, 6, 51, 11, 1.0, 'wall', 0, { trim: true });
      cratesAt([[60, 4, 1.0], [42, 2, 1.0]]);
      // ===== A 教堂廣場:門廊台階 (1.0)、報亭 (2.6,可從木箱爬上)、雕像 =====
      addBlock(40, 70, 58, 74, 1.0, 'concrete'); stairs(40, 66, 58, 70, '+z', 1.0, 'concrete');
      addBlock(36, 44, 40, 48, 2.4, 'wood'); slab(35.6, 43.6, 40.4, 48.4, 2.55, 0.15, 'wood'); crate(34.9, 47, 1.0);
      addBlock(52.5, 54.5, 55.5, 57.5, 1.2, 'concrete'); addBlock(53.5, 55.5, 54.5, 56.5, 3.2, 'concrete', 1.2, { ao: false });
      cratesAt([[46, 40, 1.0], [47.2, 40, 1.0], [46.6, 40, 1.0, 1.0], [60, 50, 1.2], [44, 60, 2.0], [32, 36, 1.0], [62, 36, 1.0], [60, 68, 1.0]]);
      addSandbags(30, 56, 30.6, 61); addSandbags(52, 31.5, 57, 32.1);
      lintel(20, 62, 22, 72, 'wall', 3.8);
      // ===== CT 側 =====
      cratesAt([[60, -30, 1.2], [56, -20, 1.0], [40, -60, 2.0], [60, -70, 1.0], [24, -30, 1.0], [18, -18, 1.0], [30, -46, 1.0]]);
      addCar(58, -42, 0.05); addCar(44, -72, Math.PI / 2);
      lintel(16, -20, 18, -14, 'wall2', 3.6); lintel(54, -10, 66, -8, 'wall2', 4.0);
      // ===== 南街 =====
      cratesAt([[10, -64, 1.0], [-6, -58, 1.2], [-18, -64, 1.0], [-17, -64, 1.0, 1.0], [22, -58, 1.0]]);
      addCar(2, -61, Math.PI / 2 + 0.1);
      // ===== B 室內市集:外牆門窗、屋頂採光帶、攤位、西側裝卸平台 (1.8) =====
      holeWall('x', -36, -68, -30, [[-64, -60, 0, 3.0], [-36, -32, 0, 3.0], [-67.5, -65.5, 1.1, 2.5], [-58.8, -56.8, 1.1, 2.5]], 5.4, 'wall2', 0.6);
      holeWall('z', -30, -72, -36, [[-63, -59, 0, 3.0], [-65.8, -64.2, 1.1, 2.5], [-57.8, -56.3, 1.1, 2.5]], 5.4, 'wall2', 0.6);
      doorTop(-36, -36, -32, -30, 3.0, 7.0, 'wall2');
      for (const [z1, z2] of [[-72, -62], [-60, -50], [-48, -36]]) slab(-68, z1, -30, z2, 5.4, 0.35, 'concrete');
      addBlock(-68, -72, -30, -36, 0.03, 'concrete', 0, { ao: false });
      for (const [x1, x2] of [[-68, -60], [-56, -44], [-40, -30]]) for (const z of [-61, -49]) addBlock(x1, z - 0.35, x2, z + 0.35, 0.5, 'wood', 4.7, { ao: false });
      for (const [x, z] of [[-58, -61], [-42, -61], [-58, -49], [-42, -49]]) addBlock(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 5.1, 'wall2');
      for (const [x, z, w, d] of [[-52, -44, 6, 1.2], [-40, -66, 1.2, 6], [-60, -54, 1.2, 5], [-34, -48, 1.2, 4]]) addBlock(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 1.0, 'wood');
      addBlock(-68, -62, -63.5, -40, 1.8, 'concrete'); stairs(-68, -68, -63.5, -62, '+z', 1.8, 'concrete'); railing(-63.5, -62, -63.5, -46, 1.8, 0.9);
      cratesAt([[-47, -60, 1.2], [-45.8, -60, 1.2], [-46.4, -60, 1.2, 1.2], [-55, -66, 1.0], [-36, -70, 1.0], [-37.2, -70, 1.0], [-62, -38.5, 1.0], [-48, -52, 1.0]]);
      pointLights([[-49, 4.6, -55], [-38, 4.6, -44], [-60, 4.6, -66]], 0xffd2a0, 1.5, 15);
      // ===== 階梯巷:西側高架步道 (1.8) =====
      addBlock(-68, -6, -63, 22, 1.8, 'concrete'); stairs(-68, 22, -63, 28, '-z', 1.8); stairs(-68, -12, -63, -6, '+z', 1.8);
      railing(-63, -6, -63, 22, 1.8, 0.9);
      cratesAt([[-58, 40, 1.2], [-60, 10, 1.0], [-58, -28, 1.0], [-61, -16, 1.2]]);
      lintel(-68, 48, -56, 50, 'wall', 3.8);
      // ===== 麵包店 (可上屋頂) =====
      holeWall('x', -14, -40, -22, [[-30, -27, 0, 2.9], [-33.5, -31.8, 1.1, 2.3], [-25.5, -23.5, 1.1, 2.3]], 3.4, 'wall2', 0.5);
      holeWall('z', -40, -30, -14, [[-25, -22, 0, 2.9]], 3.4, 'wall2', 0.5);
      slab(-40.25, -30, -22, -13.75, 3.7, 0.3, 'wood'); addBlock(-40, -30, -22, -14, 0.03, 'wood', 0, { ao: false });
      addBlock(-38, -28, -36, -20, 1.0, 'wood'); addBlock(-30, -29, -24, -27.6, 1.0, 'wood');
      cratesAt([[-42, -21, 1.0], [-43.1, -21, 1.0], [-42.5, -21, 1.1, 1.0]]);
      pointLights([[-31, 3.0, -22]], 0xffd2a0, 1.2, 10);
      cratesAt([[-20, -6, 1.0], [-50, -21, 1.0]]);
      // ===== T 側 =====
      cratesAt([[-64, 72, 1.2], [-42, 56, 1.0], [-42, 57.2, 1.0], [-10, 66, 1.0], [6, 71, 1.2]]);
      addCar(-48, 70, Math.PI / 2 + 0.2); addCar(-30, 66, 0.1);
      barrelsAt([[-66.5, 52, 1], [-65.6, 52.4, 0], [16, 72.5, 0], [64.5, 32, 1], [-28.5, -64.5, 1], [64.5, -52, 0], [-66.5, -34, 1], [-15, 62, 0]]);
      flushBags();
      addPallet(-44, 74); addPallet(30, 72); addPallet(62, -12); addPallet(-26, -58);
      addSign('-x', 66, 52, 3.6, MATS.signA, 2.4); addSign('+z', 30, 42, 3.4, MATS.signA, 1.8);
      addSign('+x', -68, -52, 3.6, MATS.signB, 2.4); addSign('-z', -36.32, -48, 3.2, MATS.signB, 1.6);
      addWire(new V3(-14.1, 7.4, 6), new V3(16, 7.4, 8), 1.1); addWire(new V3(40.1, 7.2, 2), new V3(66, 7.2, 4), 1.0); addWire(new V3(-30, 7.2, -60), new V3(34, 7.2, -62), 1.4);
      addLamp('+x', -14, 6, 3.2); addLamp('-x', 16, -6, 3.2); addLamp('+z', 30, 46, 3.0); addLamp('-x', -56, 30, 3.2);
    },
  },

  // ---------------- 港口倉庫 (東西向:T 西、CT 東;中路穿過大倉庫;A 貨櫃堆場、B 碼頭) ----------------
  harbor: {
    name: '港口倉庫', sub: '貨櫃碼頭與倉庫',
    walk: [
      [-70, -18, -46, 18],  // T 重生區 (西側卸貨道)
      [46, -16, 70, 16],    // CT 重生區 (東側辦公停車場)
      [-46, 2, -28, 14],    // 西側月台
      [-30, 6, -20, 12],    // 倉庫西捲門
      [-22, -16, 22, 16],   // 大倉庫 (中路,可進入,有二樓夾層)
      [20, -12, 30, -6],    // 倉庫東門
      [28, -14, 46, -2],    // 東側通道
      [-6, 14, -2, 20],     // 倉庫北門
      [-8, 18, 0, 30],      // 北巷 → A
      [2, -20, 6, -14],     // 倉庫南門
      [0, -30, 8, -18],     // 南巷 → B
      [-40, 30, 40, 72],    // A 貨櫃堆場
      [-70, 18, -58, 50],   // 鐵道調車場
      [-58, 38, -40, 50],
      [50, 16, 66, 48],     // CT 辦公區道路 → A
      [40, 38, 50, 50],
      [-40, -72, 40, -30],  // B 碼頭
      [-70, -66, -58, -18], // 西側卸貨巷 (T → B)
      [-58, -48, -40, -32], // 魚市場 (可進入)
      [-58, -66, -40, -56], // 西碼頭
      [50, -48, 66, -16],   // CT 吊車道 → B
      [40, -48, 50, -36],
    ],
    sites: { A: { x1: -6, z1: 40, x2: 30, z2: 66, plant: [12, 54] }, B: { x1: -30, z1: -64, x2: 10, z2: -38, plant: [-10, -50] } },
    spawn: { T: { x: -58, z: 0 }, CT: { x: 58, z: 0 } },
    hostages: [[-53, -42], [-50, -39], [-43, -43], [-54, -34]], hostageRoom: [-50, -41], rescue: { x: 58, z: 0, r: 10 },
    pts: {
      tsp: [-58, 0], ctsp: [58, 0], A: [12, 54], B: [-10, -50],
      ry1: [-62, 30], ry2: [-50, 44], aW: [-36, 44], wa: [-36, 8], whW: [-16, 9], wh: [-12, -8], whN: [-4, 24], aS: [-4, 36], whS: [4, -24], bN: [4, -36],
      sa1: [-64, -30], fish: [-50, -40], fishE: [-36, -44], wq: [-50, -62], aE: [36, 44], bE: [36, -42], whE: [14, -9], ea: [36, -8], Bback: [-24, -64], Aback: [30, 68], or1: [58, 32], cr1: [58, -32], crane: [26, -55],
    },
    trails: [['tsp', 'ry1', 'ry2', 'aW', 'A'], ['tsp', 'wa', 'whW', 'wh', 'whN', 'aS', 'A'], ['wh', 'whS', 'bN', 'B'], ['tsp', 'sa1', 'fish', 'fishE', 'B'], ['sa1', 'wq', 'Bback', 'B'], ['ctsp', 'ea', 'whE', 'wh'], ['ctsp', 'or1', 'aE', 'A'], ['ctsp', 'cr1', 'bE', 'B']],
    ai: {
      routes: { A: [['ry1', 'ry2', 'aW', 'A'], ['wa', 'whW', 'wh', 'whN', 'aS', 'A']], B: [['sa1', 'fish', 'fishE', 'B'], ['sa1', 'wq', 'Bback', 'B'], ['wa', 'whW', 'wh', 'whS', 'bN', 'B']] },
      entrances: { A: ['aW', 'aS', 'aE'], B: ['fishE', 'bN', 'bE', 'Bback'] },
      ctSetups: [[['or1', 'aE', 'A'], 'aW'], [['cr1', 'bE', 'B'], 'fishE'], [['A'], 'aS'], [['whE'], 'whW'], [['ea'], 'whE'], [['crane'], 'fishE'], [['aS'], 'whN'], [['B'], 'bN']],
      lurk: [['wa', 'whW'], 'wh'], ctPush: ['aW', 'aS', 'whW', 'fishE', 'bN'], csHold: ['fishE', 'wh', 'bN', 'wq'],
      rescueVia: 'fishE', rescueAlt: 'wq', tCsHold: 'whE', smoke: { A: 'aE', B: 'bE' }, hostageEnt: ['fishE', 'sa1', 'wq'],
    },
    // 南側邊界改成低矮碼頭邊 + 海面
    blockH: (x1, z1, w, h, H) => z1 + h <= -72 ? 0.02 : H, bounds: { minZ: -72.4 }, seaSouth: true,
    theme: { tex: { wall: 'wall_metal', wall2: 'wall_block', ground: 'ground_asphalt', concrete: 'concrete', crate: 'crate', container: 'container' }, albedo: { wall: 0.4, wall2: 0.44, concrete: 0.42 }, sun: 0xf4f1ea, sunI: 2.25, hemi: [0xb4c4d4, 0x6d6a66, 0.74], fog: 0xaab4be, fogD: 0.0036, sunDir: [-0.35, 0.62, -0.58] },
    build() {
      // ===== 海面與碼頭邊 =====
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 160), XMATS.sea); sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.06, -72.6 - 80); sea.receiveShadow = true; scene.add(sea);
      addBlock(-72, -73, 72, -72, 0.45, 'concrete');
      for (let x = -36; x <= 36; x += 8) bollard(x, -71.3);
      gantryCrane(-20, -118, 0); gantryCrane(40, -112, 0.08);
      // 停泊的貨輪 (佈景)
      { const g = new THREE.Group(); g.position.set(10, 0, -128); DECOR.add(g); lb(g, 120, 9, 22, XMATS.hull, 0, 3.5, 0); lb(g, 112, 1, 20, XMATS.steel, 0, 8.2, 0); lb(g, 18, 12, 16, XMATS.white, -40, 14, 0);
        for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) lb(g, 12, 2.6, 2.4, k ? XMATS.yellow : XMATS.hull2, -18 + i * 13, 10 + k * 2.6, -4 + k * 3); }
      // ===== 大倉庫:屋頂採光帶、中央貨物堆 (擋住東西兩門的直線視線)、東北角二樓夾層 =====
      for (const [z1, z2] of [[-16, -6], [-4, 4], [6, 16]]) slab(-22, z1, 22, z2, 6.4, 0.35, 'wall');
      addBlock(-22, -16, 22, 16, 0.03, 'concrete', 0, { ao: false });
      for (const z of [-5, 5]) for (const x of [-15, 0, 15]) addBlock(x - 3, z - 0.15, x + 3, z + 0.15, 0.4, 'wall', 5.7, { ao: false, noCollide: true });
      lintel(-28, 6, -22, 12, 'wall', 4.0, 3.5); lintel(22, -12, 28, -6, 'wall', 4.0, 3.5); lintel(-6, 16, -2, 18, 'wall', 3.6, 3.9); lintel(2, -18, 6, -16, 'wall', 3.6, 3.9);
      container(0, 0, true); addBlock(-3, -1.2, 3, 1.2, 0.8, 'crate', 2.6);
      crateStack(-6, 1.2, 6, 3.6, 3.6); crateStack(-6, -3.6, 6, -1.2, 3.6);
      crateStack(-18, -14.4, -10.8, -13.2, 2.4); crateStack(12, -14.4, 19.2, -13.2, 2.4); crateStack(-20.8, -3.6, -19.6, 3.6, 3.6);
      cratesAt([[-14, 2, 1.0], [-13, 12, 1.2], [-12, 13.2, 1.0], [10, -6, 1.0], [16, -3, 1.2], [-8, -10, 1.0], [-7, -11.2, 1.0]]);
      slab(10, 6, 22, 16, 3.4, 0.3); stairs(2, 12.6, 10, 16, '+x', 3.4, 'wall');
      railing(10, 6, 10, 12.4, 3.4); railing(10, 6, 22, 6, 3.4);
      for (const [x, z] of [[10.3, 6.3], [21.6, 6.3]]) addBlock(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 3.1, 'wall');
      cratesAt([[14, 14, 1.0, 3.4], [20, 9, 1.0, 3.4]]); addBlock(16, 10, 19, 11, 1.0, 'wood', 3.4);
      pointLights([[-10, 5.6, 9], [9, 5.6, -9]], 0xfff0d8, 1.8, 18);
      // ===== A 貨櫃堆場:單層貨櫃旁有木箱可爬上 =====
      container(-30, 40, false); crate(-27.6, 37.6, 1.0);
      container(-22, 58, true); container(-22, 58, true, 1);
      container(-12, 48, false); crate(-10.2, 50, 1.0);
      container(0, 68, true); container(0, 68, true, 1);
      container(6, 43.5, true); crate(6, 41.7, 1.0);
      container(23, 40, false); container(23, 40, false, 1);
      container(26, 61, true); crate(22.5, 62.7, 1.0);
      container(35, 54, false); container(-34, 66, true); container(16, 70, true);
      cratesAt([[14, 48, 1.2], [15.2, 48, 1.2], [14.6, 48, 1.2, 1.2], [4, 58, 1.0], [-2, 52, 1.2], [30, 46, 1.0], [-30, 54, 1.2], [-4, 36, 1.0]]);
      addSandbags(8, 63.5, 13, 64.1); addSandbags(-6.6, 42, -6, 47);
      // ===== 鐵道調車場:平板車廂 (1.3 m,可跳上) =====
      for (const z of [20, 49.9]) addBlock(-68.4, z, -64.6, z + 0.1, 0.04, 'concrete', 0, { noCollide: true, ao: false });
      for (const x of [-67.8, -65.2]) addBlock(x - 0.08, 18, x + 0.08, 50, 0.12, 'container', 0, { noCollide: true, ao: false });
      addBlock(-68, 22, -65, 33, 1.3, 'container'); addBlock(-68, 36, -65, 47, 1.3, 'container');
      cratesAt([[-66.5, 25, 1.2, 1.3], [-66.5, 44, 1.2, 1.3], [-66.5, 42.8, 1.2, 1.3], [-60, 34, 1.0], [-48, 46, 1.2], [-44, 40, 1.0]]);
      // ===== CT 辦公區 =====
      addCar(54, 10, 0.1); addCar(62, -8, Math.PI); addCar(58, 36, 0.05);
      cratesAt([[48, 2, 1.0], [52, -12, 1.2], [60, 22, 1.0], [44, 44, 1.2], [56, -24, 1.0], [46, -42, 1.2], [36, -10, 1.0]]);
      // ===== B 碼頭:吊車底座平台 (2.0 m)、繫纜樁、貨物 =====
      addBlock(22, -60, 34, -50, 2.0, 'concrete'); stairs(18, -60, 22, -50, '+x', 2.0, 'concrete'); railing(34, -60, 34, -50, 2.0); railing(22, -60, 34, -60, 2.0);
      for (const [x, z] of [[21, -63], [37, -63], [21, -47], [37, -47]]) { addBlock(x - 0.45, z - 0.45, x + 0.45, z + 0.45, 14, 'container'); }
      addBlock(20.5, -63.5, 37.5, -46.5, 1.2, 'container', 14, { ao: false });
      cratesAt([[-16, -44, 1.2], [-14.8, -44, 1.2], [-15.4, -44, 1.2, 1.2], [-4, -58, 1.0], [2, -42, 1.2], [-24, -50, 1.0], [6, -66, 1.2], [-30, -40, 1.0], [-36, -66, 1.0], [12, -54, 1.0], [-37.5, -34.5, 1.0], [-38.6, -34.5, 1.0], [-38, -34.5, 1.1, 1.0]]);
      container(-20, -36, true); container(12, -36, true); container(30, -36, true); container(30, -36, true, 1);
      addPallet(-8, -66); addPallet(16, -46); addSandbags(-2, -63.5, 3, -62.9);
      // ===== 魚市場 (可進入、可上屋頂) =====
      holeWall('z', -58, -48, -32, [[-38.5, -35, 0, 2.9], [-34, -32.6, 1.1, 2.3]], 3.4, 'wall2', 0.5);
      holeWall('z', -40, -48, -32, [[-46.5, -42.5, 0, 2.9], [-40, -37, 1.1, 2.3], [-35.5, -33, 1.1, 2.3]], 3.4, 'wall2', 0.5);
      slab(-58.25, -48, -39.75, -32, 3.7, 0.3, 'concrete'); addBlock(-58, -48, -40, -32, 0.03, 'concrete', 0, { ao: false });
      addBlock(-55, -46, -45, -44.8, 1.0, 'wood'); addBlock(-55, -37.2, -45, -36, 1.0, 'wood'); addBlock(-48, -42, -46, -40, 0.9, 'wood');
      pointLights([[-49, 3.0, -40]], 0xe8f0ff, 1.3, 12);
      // ===== T 側 =====
      cratesAt([[-66, -10, 1.2], [-52, 12, 1.0], [-50, -14, 1.0], [-50.8, -14, 1.0, 1.0], [-40, 4, 1.2], [-64, -50, 1.2], [-52, -60, 1.0], [-66, 8, 1.0]]);
      addCar(-56, -8, Math.PI / 2 + 0.15); container(-64, 12, false);
      barrelsAt([[66, 14, 1], [66, 13.2, 0], [-68, -64, 1], [-67.5, -63, 0], [-44, 13, 0], [38, 70, 1], [-38, 32, 0], [64, -46, 1], [-44, 3, 1]]);
      flushBags();
      addPallet(-62, -36); addPallet(36, 66); addPallet(-44, 40); addPallet(62, -20); addPallet(-14, -14);
      addSign('-x', 40, 60, 3.6, MATS.signA, 2.4); addSign('+z', 30, -36, 3.4, MATS.signA, 1.6);
      addSign('+x', -40, -52, 3.0, MATS.signB, 2.0); addSign('-z', -30, 18, 3.4, MATS.signB, 1.6);
      addWire(new V3(-46, 7.2, 14), new V3(-46, 7.2, 2), 0.8); addWire(new V3(50, 7.2, 16), new V3(66, 7.2, 16), 0.9);
      addLamp('+z', 30, -30, 3.2); addLamp('-z', 72, 20, 3.2); addLamp('-x', -40, 34, 3.2); addLamp('-z', -30, -20, 3.2);
    },
  },
  // ---------------- 霧港市區 (屍潮求生第四章專用):南邊、東邊都是海的海岸城市,一路往北走到地鐵站 ----------------
  //   渡輪碼頭 → 濱海大道 (往東) → 海岸公路 (往北) → 漁市場 → 後巷 → 海景飯店 (室內) → 中庭花園 → 電車大街 → 電車總站 (守警報、鐵捲門)
  //   → 北大道 → 階梯上坡 → 舊城廣場 → 地鐵站街 → 走樓梯下到地鐵站 → 月台等列車進站
  portcity: {
    name: '霧港市區', sub: '海岸城市', zmOnly: true,
    walk: [
      [-68, -76, 66, -56],   // 渡輪碼頭、濱海大道
      [50, -56, 66, -16],    // 海岸公路
      [24, -44, 50, -20],    // 漁市場
      [2, -36, 24, -28],     // 後巷
      [-34, -44, 2, -20],    // 海景飯店一樓 (室內)
      [-40, -20, -12, 0],    // 中庭花園
      [-44, 0, 40, 12],      // 電車大街
      [40, 0, 66, 32],       // 電車總站
      [44, 32, 56, 38],      // 鐵捲門
      [38, 38, 62, 58],      // 北大道 (北端是上坡階梯)
      [-8, 58, 62, 78],      // 舊城廣場 (坡上,高 2 m)
      [-68, 62, -8, 78],     // 地鐵站街 (坡上)
      [-56, 50, -46, 62],    // 地鐵站入口樓梯
      [-70, 26, -26, 50],    // 地鐵站大廳、月台
      [-72, 22, -10, 26],    // 軌道 (月台門後面)
    ],
    layout: { x0: -72, z0: -76, w: 138, h: 156 }, bounds: { minX: -71, maxX: 65.4, minZ: -76.4, maxZ: 79 },
    noDecor: (x, z) => x < -25 && z > 21 && z < 51,
    seaSouth: true, farSkip: (x, z) => x > 50 || (x < -50 && Math.abs(z - 24) < 30),
    sites: { A: { x1: 0, z1: 62, x2: 30, z2: 76, plant: [20, 70] }, B: { x1: 26, z1: -42, x2: 48, z2: -22, plant: [37, -32] } },
    spawn: { T: { x: -56, z: -70 }, CT: { x: -48, z: 34 } },
    hostages: [[-18, -30], [-16, -30], [-20, -28], [-14, -28]], hostageRoom: [-18, -30], rescue: { x: -48, z: 34, r: 8 },
    pts: { tsp: [-56, -70], ctsp: [-48, 34], A: [26, 68], B: [37, -32] },
    zmRoute: [[-56, -70], [37, -32], [-18, -35], [54, 17], [26, 68]],
    zmGate: [44, 32.6, 56, 33.4, 4.6],
    zmTrain: { x1: -65, x2: -31, z1: 22.3, z2: 25.9, dz: 26.15, doors: [-62, -55, -48, -41, -34], E: [-48, 32] },
    theme: { tex: { wall: 'wall_town', wall2: 'wall_brick', ground: 'ground_asphalt', concrete: 'concrete', crate: 'crate', container: 'container' }, albedo: { wall: 0.56, wall2: 0.44, concrete: 0.46 }, sun: 0xfff0dc, sunI: 2.4, hemi: [0xbcd4ea, 0x8a8070, 0.72], fog: 0xc4d2dc, fogD: 0.0026, sunDir: [0.45, 0.6, -0.5] },
    build() {
      const M = (k, o) => MATS[k] || (MATS[k] = std(o));
      M('tile', { color: 0xaeaaa0, roughness: 0.55 }); M('tileB', { color: 0x2f6fa8, roughness: 0.4 }); M('psd', { color: 0xa8c4d0, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.3, depthWrite: false }); M('psdF', { color: 0x5a6268, metalness: 0.6, roughness: 0.4 });
      M('awnR', { color: 0xb8392c, roughness: 0.8, side: THREE.DoubleSide }); M('awnG', { color: 0x2f7d74, roughness: 0.8, side: THREE.DoubleSide }); M('awnY', { color: 0xd9a63a, roughness: 0.8, side: THREE.DoubleSide });
      M('palm', { color: 0x4d7a2c, roughness: 0.85, side: THREE.DoubleSide }); M('palmT', { color: 0x8a7458, roughness: 1 }); M('rail', { color: 0xe8e8e2, metalness: 0.5, roughness: 0.4 });
      M('rock', { color: 0x8a8a86, roughness: 1, flatShading: true }); M('neon', { color: 0xf4f8ff, emissive: 0xe8f2ff, emissiveIntensity: 1.1 });
      if (!MATS.signM) MATS.signM = std({ map: genSign('M', '#1f63b8'), transparent: true, depthWrite: false });
      const palm = (x, z, y = 0, H = 6.5) => {
        const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = srand() * TAU; DECOR.add(g);
        boxes.push({ min: { x: x - 0.25, y, z: z - 0.25 }, max: { x: x + 0.25, y: y + 3, z: z + 0.25 }, mat: 'wood' });
        const lean = srange(0.04, 0.1);
        for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.17 - i * 0.012, 0.2 - i * 0.012, H / 6 + 0.05, 9), MATS.palmT); s.position.set(i * i * lean * 0.12, H / 6 * (i + 0.5), 0); g.add(s); }
        const top = new V3(36 * lean * 0.12, H, 0);
        // 彎曲的羽狀葉片，主脈和兩排小葉共用靜態幾何。
        const leaves = [];
        for (let k = 0; k < 9; k++) {
          const a = k / 9 * TAU + srand() * 0.3, c = Math.cos(a), s = Math.sin(a);
          const reach = 2.35 + 0.7 * Math.sin(k*4), droop = 1.6 + 0.83*Math.cos(k*3.5);
          const leaf = (t, side) => {
            const r = reach*t + Math.abs(side)*0.32;
            const w = side*(0.09 + 0.36*Math.sin(t*Math.PI));
            return [top.x + r*c - w*s, H + 1.95*t - droop*t*t - Math.abs(side)*(0.22+0.15*t), r*s + w*c];
          };
          for (let i = 0; i < 22; i++) {
            const t = i/22, end = (i+1)/22;
            for (const d of [-1,1]) {
              const tip = leaf(t,d*(0.84+0.16*Math.sin(i*18+k)));
              leaves.push(...leaf(t,0), ...tip, ...leaf(end,0), ...tip, ...leaf(end-0.015,d*0.9), ...leaf(end,0));
            }
          }
        }
        const fronds = new THREE.BufferGeometry();
        fronds.setAttribute('position', new THREE.Float32BufferAttribute(leaves,3)); fronds.computeVertexNormals();
        g.add(new THREE.Mesh(fronds,MATS.palm));
      };
      const post = (x, z, y = 0, arm = [0, 1]) => {   // 路燈
        const g = new THREE.Group(); g.position.set(x, y, z); DECOR.add(g);
        lb(g, 0.14, 5.2, 0.14, MATS.lamp, 0, 2.6, 0); lb(g, 0.1 + Math.abs(arm[0]) * 1.1, 0.08, 0.1 + Math.abs(arm[1]) * 1.1, MATS.lamp, arm[0] * 0.55, 5.15, arm[1] * 0.55);
        lb(g, 0.36, 0.12, 0.36, MATS.lamp, arm[0] * 1.1, 5.05, arm[1] * 1.1); lb(g, 0.26, 0.05, 0.26, MATS.bulb, arm[0] * 1.1, 4.97, arm[1] * 1.1);
      };
      const bench = (x, z, alongX = true, y = 0) => { if (alongX) addBlock(x - 1.1, z - 0.3, x + 1.1, z + 0.3, 0.45, 'wood', y, { ao: false }); else addBlock(x - 0.3, z - 1.1, x + 0.3, z + 1.1, 0.45, 'wood', y, { ao: false }); };
      const seaRail = (x1, z1, x2, z2) => {   // 海邊白色欄杆
        boxes.push({ min: { x: Math.min(x1, x2), y: 0, z: Math.min(z1, z2) }, max: { x: Math.max(x1, x2), y: 1.05, z: Math.max(z1, z2) }, mat: 'metal' });
        const L = Math.hypot(x2 - x1, z2 - z1), ax = Math.abs(x2 - x1) > Math.abs(z2 - z1), g = new THREE.Group(); g.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2); if (!ax) g.rotation.y = Math.PI / 2; DECOR.add(g);
        lb(g, L, 0.07, 0.07, MATS.rail, 0, 1.02, 0); lb(g, L, 0.04, 0.04, MATS.rail, 0, 0.55, 0); for (let a = -L / 2; a <= L / 2 + 0.01; a += 1.6) lb(g, 0.06, 1.02, 0.06, MATS.rail, a, 0.51, 0);
      };
      const awning = (x1, x2, z, dir, mat, y = 0) => {   // 店面遮雨棚 (斜的布篷)
        const g = new THREE.Group(); g.position.set((x1 + x2) / 2, y + 3.0, z); DECOR.add(g);
        const p = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, 1.9), mat); p.rotation.x = dir > 0 ? -Math.PI / 2 + 0.42 : Math.PI / 2 - 0.42; p.position.z = dir * 0.85; g.add(p);
        const v = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, 0.3), mat); v.position.set(0, -0.4, dir * 1.7); if (dir < 0) v.rotation.y = Math.PI; g.add(v);
      };
      const cafe = (x, z, y = 0) => {   // 露天咖啡座:桌子 + 陽傘
        const g = new THREE.Group(); g.position.set(x, y, z); DECOR.add(g);
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 14), MATS.rail); t.position.y = 0.75; g.add(t); lb(g, 0.06, 0.75, 0.06, MATS.lamp, 0, 0.37, 0);
        lb(g, 0.05, 2.3, 0.05, MATS.lamp, 0, 1.15, 0); const u = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.5, 8, 1, true), pick([MATS.awnR, MATS.awnG, MATS.awnY])); u.position.y = 2.35; g.add(u);
        for (const [dx, dz] of [[0.75, 0], [-0.75, 0]]) { lb(g, 0.4, 0.05, 0.4, MATS.wood, dx, 0.45, dz); lb(g, 0.4, 0.45, 0.05, MATS.wood, dx, 0.7, dz + (dx > 0 ? 0.2 : -0.2)); }
        boxes.push({ min: { x: x - 0.5, y, z: z - 0.5 }, max: { x: x + 0.5, y: y + 0.8, z: z + 0.5 }, mat: 'wood' });
      };
      const ship = (x, z, ry, L = 10, col = XMATS.hull2) => {   // 停在海上的漁船 (佈景)
        const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; DECOR.add(g);
        lb(g, 3.2, 1.6, L, col, 0, 0.5, 0); lb(g, 3.3, 0.2, L, XMATS.white, 0, 1.35, 0); lb(g, 2.4, 2, 3, XMATS.white, 0, 2.4, -L * 0.15); lb(g, 2.3, 0.5, 2.9, MATS.glass, 0, 2.9, -L * 0.15); lb(g, 0.12, 5, 0.12, XMATS.steel, 0, 4, L * 0.2); lb(g, 3, 0.1, 0.1, XMATS.steel, 0, 5.5, L * 0.2);
      };
      // ===== 海:南邊、東邊 =====
      const sea1 = new THREE.Mesh(new THREE.PlaneGeometry(560, 240), XMATS.sea); sea1.rotation.x = -Math.PI / 2; sea1.position.set(60, 0.06, -76.6 - 120); scene.add(sea1);
      const sea2 = new THREE.Mesh(new THREE.PlaneGeometry(240, 300), XMATS.sea); sea2.rotation.x = -Math.PI / 2; sea2.position.set(66.6 + 120, 0.06, 73.4); scene.add(sea2);
      addBlock(-72, -77, 67, -76, 0.45, 'concrete', 0, { ao: false }); addBlock(66, -77, 67, 80, 0.45, 'concrete', 0, { ao: false });
      // 防波堤 + 燈塔、停泊的漁船、遠方貨輪與吊車
      for (let i = 0; i < 14; i++) addBlock(80 + i * 5, -96 + i * 2.6, 85.2 + i * 5, -92 + i * 2.6, 1.4, 'rock', -0.2, { noCollide: true, ao: false });
      { const g = new THREE.Group(); g.position.set(150, 0, -60); DECOR.add(g); for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(2.1 - i * 0.12, 2.25 - i * 0.12, 3, 16), i % 2 ? XMATS.hull : XMATS.white); c.position.y = 1.5 + i * 3; g.add(c); } lb(g, 2.6, 2, 2.6, MATS.neon, 0, 19.2, 0); lb(g, 3.2, 0.4, 3.2, MATS.lamp, 0, 20.4, 0); }
      ship(76, -40, 0.15, 11); ship(80, -20, -0.1, 9, XMATS.hull); ship(-30, -92, Math.PI / 2 + 0.1, 12); ship(10, -100, Math.PI / 2 - 0.2, 9, XMATS.hull);
      { const g = new THREE.Group(); g.position.set(60, 0, -170); g.rotation.y = 0.25; DECOR.add(g); lb(g, 90, 8, 18, XMATS.hull2, 0, 3, 0); lb(g, 84, 1, 16, XMATS.steel, 0, 7.4, 0); lb(g, 14, 10, 14, XMATS.white, 34, 12, 0); }
      gantryCrane(-120, -140, 0.3);
      // ===== 渡輪碼頭、濱海步道:白色欄杆、棕櫚樹、路燈、長椅 =====
      seaRail(-68, -75.7, -58, -75.5); seaRail(-46, -75.7, 66, -75.5); seaRail(65.4, -76, 65.6, -16); seaRail(65.4, 0, 65.6, 32);
      for (const x of [-58, -46]) bollard(x, -75.2);
      addBlock(-68, -74, -60, -66, 3.0, 'wall', 0); slab(-69, -75, -59, -65, 3.4, 0.3, 'concrete'); awning(-68, -60, -66, 1, MATS.awnG);   // 售票亭
      for (let x = -40; x <= 60; x += 11) { palm(x, -71.6); post(x + 5.5, -71.6, 0, [0, -1]); }
      for (const x of [-34, -12, 10, 32, 54]) bench(x, -74.6);
      // 海濱大道:車道上的廢車
      addCar(-30, -66, 1.45); addCar(-18, -63.5, Math.PI / 2 + 0.2); addCar(6, -65, -1.3); addCar(22, -67, 1.6); addCar(40, -63, Math.PI / 2 - 0.4); addCar(56, -60, 0.6); addCar(58, -40, 0.1); addCar(54, -28, Math.PI + 0.3);
      for (let x = -60; x < 62; x += 6) addBlock(x, -66.6, x + 3, -66.45, 0.01, 'rail', 0, { noCollide: true, ao: false });
      // 店面 (北邊人行道):遮雨棚、咖啡座
      [[-50, -40, MATS.awnR], [-34, -24, MATS.awnY], [-16, -6, MATS.awnG], [2, 12, MATS.awnR], [20, 30, MATS.awnY], [36, 46, MATS.awnG]].forEach(([a, b, m]) => awning(a, b, -56, -1, m));
      for (const [x, z] of [[-46, -59], [-42, -59.5], [-28, -59], [-10, -59.5], [6, -59], [24, -59.5], [40, -59]]) cafe(x, z);
      cratesAt([[-64, -58, 1.0], [-62.8, -58, 1.2], [14, -57.6, 1.0], [48, -57.5, 1.2]]); barrelsAt([[-54, -58, 1], [30, -57.5, 0]]);
      // 海岸公路:沿著東邊海岸往北,北端被連環車禍堵死,只能從漁市場繞進市區
      for (let z = -50; z <= -22; z += 10) { palm(63.4, z); post(63.4, z + 5, 0, [-1, 0]); }
      addBlock(51, -19.5, 63, -16.4, 3.1, 'container', 0); addCar(56, -21, 1.2); addCar(61, -22.5, -0.4); addSandbags(50.5, -23.5, 54, -23);
      // ===== 漁市場:鐵皮屋頂的開放式市場 =====
      slab(24, -44, 50, -20, 5.4, 0.3, 'container');
      for (let x = 27; x < 50; x += 7.5) for (const z of [-41, -23]) addBlock(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 5.1, 'concrete');
      for (const [x, z] of [[30, -38], [30, -27], [44, -38], [44, -27]]) { addBlock(x - 2.4, z - 0.8, x + 2.4, z + 0.8, 0.9, 'wood'); addBlock(x - 2.3, z - 0.7, x + 2.3, z + 0.7, 0.12, 'tile', 0.9, { noCollide: true, ao: false }); }
      cratesAt([[26, -21.5, 1.0], [48.5, -43, 1.0], [47.3, -43, 1.0], [25.5, -43, 1.2]]); barrelsAt([[48.5, -21.5, 0], [25.6, -30, 1]]);
      pointLights([[30, 4.6, -32], [44, 4.6, -32]], 0xfff2d8, 1.2, 15);
      // ===== 後巷 =====
      cratesAt([[8, -35, 1.0], [9.2, -35, 1.2], [18, -29, 1.0]]); barrelsAt([[14, -35.3, 1], [4, -29, 0]]); addWire(new V3(2, 4.6, -32), new V3(24, 4.6, -32), 0.6);
      // ===== 海景飯店一樓:東側大廳、西側櫃台與酒吧,北邊後門通往中庭 =====
      addBlock(-34, -44, 2, -20, 0.03, 'wood', 0, { ao: false }); slab(-34, -44, 2, -20, 4.0, 0.3, 'concrete');
      lintel(1.6, -36, 2.4, -28, 'wall2', 3.0, 1.0);
      holeWall('z', -10, -44, -20, [[-34, -30, 0, 2.9], [-26, -22, 0, 2.9]], 4.0, 'wall2', 0.4);
      holeWall('x', -20, -34, -12, [[-30, -26, 0, 2.9]], 4.0, 'wall2', 0.4);
      addBlock(-22, -39.5, -14, -38.6, 1.1, 'wood'); addBlock(-15, -38.6, -14, -36, 1.1, 'wood');   // 櫃台
      addBlock(-33.5, -44, -24, -42.8, 1.1, 'wood');   // 吧台
      for (const [x, z] of [[-4, -40], [-4, -24], [-28, -30]]) addBlock(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 3.7, 'concrete');
      for (const [x, z] of [[-2, -32], [-7, -27]]) { addBlock(x - 1.2, z - 0.5, x + 1.2, z + 0.5, 0.5, 'wood'); }
      cratesAt([[1, -43, 1.0], [-33, -21.5, 1.0]]);
      pointLights([[-4, 3.6, -32], [-22, 3.6, -32], [-30, 3.6, -38]], 0xffd8a0, 1.1, 12);
      // ===== 中庭花園 =====
      addBlock(-29, -12, -23, -6, 0.6, 'concrete'); addBlock(-26.6, -9.6, -25.4, -8.4, 1.8, 'concrete');
      for (const [x, z] of [[-37, -16], [-15, -16], [-37, -4], [-15, -4]]) palm(x, z, 0, 5.5);
      bench(-33, -9, false); bench(-19, -9, false);
      addBlock(-40, -0.4, -30, 0, 1.1, 'concrete'); addBlock(-22, -0.4, -12, 0, 1.1, 'concrete');
      // ===== 電車大街:軌道、出軌的電車、架空電線 =====
      for (const z of [5.2, 6.8]) addBlock(-44, z - 0.06, 40, z + 0.06, 0.04, 'container', 0, { noCollide: true, ao: false });
      addBlock(-8, 4.4, 5, 7.6, 3.2, 'container'); addBlock(-7.8, 4.6, 4.8, 7.4, 0.2, 'concrete', 3.2, { ao: false });
      for (let x = -40; x <= 25; x += 15) addWire(new V3(x, 6.4, 6), new V3(x + 15, 6.4, 6), 0.4);
      addCar(-34, 2.5, 0.1); addCar(-20, 10, Math.PI - 0.15); addCar(18, 2.6, 0.25); addCar(30, 10.2, 1.4);
      cratesAt([[-42, 10.5, 1.0], [12, 10.8, 1.2], [26, 1.4, 1.0]]); barrelsAt([[-14, 1.4, 1], [34, 1.2, 0]]); addSandbags(-43.5, 2, -43, 10);
      // ===== 電車總站 (海邊):月台、停著的電車、控制亭 =====
      addBlock(42, 2.6, 62, 5.8, 3.2, 'container'); addBlock(50, 22, 64, 25.2, 3.2, 'container');
      addBlock(58, 11, 63, 15, 2.8, 'wall2'); slab(57.5, 10.5, 63.5, 15.5, 3.1, 0.3, 'concrete');
      for (const z of [8, 20]) addBlock(42, z - 0.8, 56, z + 0.8, 0.35, 'concrete');
      cratesAt([[41, 30.5, 1.2], [64.5, 30.5, 1.0], [41, 15, 1.0]]); barrelsAt([[64, 18, 1], [43, 27, 0]]);
      pointLights([[52, 5, 16]], 0xfff0d8, 1.4, 20); post(64, 7, 0, [-1, 0]); post(64, 28, 0, [-1, 0]);
      lintel(44, 32, 56, 34, 'wall', 4.6, 1.6);
      // ===== 北大道,北端寬階梯上坡到舊城 =====
      stairs(40, 50, 60, 58, '+z', 2.0, 'concrete');
      addCar(42, 42, 0.1); addCar(58, 46, Math.PI + 0.3); cratesAt([[61, 40, 1.0], [39, 48, 1.2]]); post(39, 44, 0, [1, 0]); post(61, 52, 0, [-1, 0]);
      // ===== 舊城 (坡上 2 m):廣場、地鐵站街 =====
      addBlock(-8, 58, 62, 78, 2.0, 'concrete', 0, { ao: false }); addBlock(-68, 62, -8, 78, 2.0, 'concrete', 0, { ao: false });
      addBlock(5, 65, 11, 71, 0.6, 'concrete', 2); addBlock(7.4, 67.4, 8.6, 68.6, 3.0, 'concrete', 2.6);   // 噴泉雕像
      for (const [x, z] of [[-4, 75], [16, 75], [36, 61], [50, 75], [-30, 75.5], [-60, 75.5]]) palm(x, z, 2, 6);
      for (const [x, z] of [[18, 62], [36, 74], [-20, 65], [-40, 65]]) cafe(x, z, 2);
      cratesAt([[60, 76, 1.0, 2], [-6, 60, 1.2, 2], [-66, 64, 1.0, 2], [-10, 76, 1.0, 2]]);
      for (const x of [0, 30, 54, -30, -60]) post(x, 76.8, 2, [0, -1]);
      // ===== 地鐵站:樓梯往下 → 大廳 (閘門) → 月台 (月台門) → 軌道 =====
      stairs(-56, 52, -46, 62, '+z', 2.0, 'concrete');
      addBlock(-56, 58, -46, 62, 0.3, 'tileB', 5.0, { noCollide: true, ao: false });   // 入口雨棚
      addBlock(-70, 26, -26, 50, 0.02, 'tile', 0, { ao: false }); slab(-70, 26, -26, 50, 4.4, 0.4, 'tile'); slab(-72, 22, -10, 26, 4.4, 0.4, 'tile');
      addBlock(-72, 22, -10, 50, 6, 'wall', 4.4, { ao: false });
      addBlock(-70.6, 26, -69.85, 50, 4.4, 'tile', 0, { ao: false }); addBlock(-26.15, 26.5, -25.4, 50, 4.4, 'tile', 0, { ao: false });
      addBlock(-70, 49.85, -56, 50.6, 4.4, 'tile', 0, { ao: false }); addBlock(-46, 49.85, -26, 50.6, 4.4, 'tile', 0, { ao: false }); addBlock(-56, 49.85, -46, 50.6, 1.6, 'tileB', 2.8, { ao: false });
      addBlock(-72, 21.4, -10, 22.15, 4.4, 'tile', 0, { ao: false }); addBlock(-26, 25.9, -10, 26.6, 4.4, 'tile', 0, { ao: false });
      addBlock(-72, 22.15, -10, 22.2, 0.6, 'tileB', 1.4, { noCollide: true, ao: false });
      // 軌道:深色道床、鋼軌
      addBlock(-72, 22.15, -10, 25.95, 0.01, 'dark', 0, { noCollide: true, ao: false });
      for (const z of [23.4, 24.8]) addBlock(-72, z - 0.05, -10, z + 0.05, 0.06, 'rail', 0.01, { noCollide: true, ao: false });
      // 月台門 (門洞由屍潮模式裝上會滑開的門片)
      holeWall('x', 26.15, -70, -26, [-62, -55, -48, -41, -34].map(d => [d - 0.95, d + 0.95, 0, 2.4]), 2.4, 'psd', 0.1);
      addBlock(-70, 25.95, -26, 26.35, 2.0, 'tileB', 2.4, { ao: false });
      for (let x = -69; x <= -27; x += 3.5) if (![-62, -55, -48, -41, -34].some(d => Math.abs(x - d) < 1.3)) addBlock(x - 0.05, 26.05, x + 0.05, 26.25, 2.4, 'psdF', 0, { noCollide: true, ao: false });
      for (const d of [-62, -55, -48, -41, -34]) for (const s of [-1, 1]) addBlock(d + s * 1.0 - 0.06, 26.0, d + s * 1.0 + 0.06, 26.3, 2.4, 'psdF', 0, { ao: false });
      addBlock(-70, 26.3, -26, 27.0, 0.02, 'awnY', 0.02, { noCollide: true, ao: false });   // 月台黃線
      // 月台柱子、長椅、閘門、售票機、燈
      for (const x of [-64, -52, -44, -32]) addBlock(x - 0.35, 37.65, x + 0.35, 38.35, 4.4, 'tileB');
      bench(-58, 31); bench(-38, 31); bench(-58, 41); bench(-38, 41);
      for (let x = -60; x <= -36.5; x += 1.5) if (Math.abs(x + 48) > 1.6) addBlock(x - 0.15, 43.6, x + 0.15, 44.4, 1.0, 'psd');
      addBlock(-69.85, 45, -69.2, 49, 1.8, 'psd'); addBlock(-26.8, 44, -26.15, 48, 1.8, 'psd');
      for (let x = -66; x <= -30; x += 6) addBlock(x - 1.2, 29, x + 1.2, 29.1, 0.05, 'neon', 4.3, { noCollide: true, ao: false });
      for (let x = -66; x <= -30; x += 6) addBlock(x - 1.2, 40, x + 1.2, 40.1, 0.05, 'neon', 4.3, { noCollide: true, ao: false });
      pointLights([[-60, 3.8, 34], [-36, 3.8, 34], [-48, 3.8, 46]], 0xe6f0ff, 1.3, 18);
      addSign('+z', 50.62, -51, 3.6, MATS.signM, 1.2); addSign('-z', 49.83, -51, 3.6, MATS.signM, 1.2); addSign('+z', 62.02, -44.5, 3.6, MATS.signM, 1.6);
      // 隧道 (地圖外,列車從西邊開進來)
      addBlock(-220, 21.4, -72, 22, 4.4, 'dark', 0, { noCollide: true, ao: false }); addBlock(-220, 26, -72, 26.6, 4.4, 'dark', 0, { noCollide: true, ao: false }); addBlock(-220, 21.4, -72, 26.6, 0.4, 'dark', 4.4, { noCollide: true, ao: false });
      addBlock(-220, 22, -72, 26, 0.01, 'dark', 0, { noCollide: true, ao: false });
      flushBags();
    },
  },
  // ---------------- 地鐵隧道 → 城郊 (屍潮求生第五章專用) ----------------
  //   停下的列車 → 南北隧道 → 維修機廠 (發電機、倉庫) → 防爆門 → 東西隧道 → 隧道口 → 鐵道機廠 → 北邊公路 → 軍方檢查站
  tunnel: {
    name: '地鐵隧道', sub: '城郊', zmOnly: true,
    walk: [
      [-68, -80, -58, -6],   // 南北隧道 (列車停在西側軌道)
      [-68, -6, -28, 24],    // 維修機廠
      [-68, 24, -44, 36],    // 倉庫
      [-28, 4, 40, 14],      // 東西隧道 (防爆門在西端),東端出隧道口
      [40, -24, 68, 34],     // 鐵道機廠
      [44, 34, 60, 60],      // 北邊公路
      [-72, 60, 68, 74],     // 檢查站前的公路
      [-40, 56, 40, 78],     // 軍方檢查站
    ],
    sites: { A: { x1: -20, z1: 60, x2: 20, z2: 76, plant: [0, 70] }, B: { x1: 44, z1: -20, x2: 64, z2: 30, plant: [54, 10] } },
    spawn: { T: { x: -60, z: -66 }, CT: { x: -14, z: 67 } },
    hostages: [[-48, 4], [-46, 4], [-48, 6], [-46, 6]], hostageRoom: [-48, 4], rescue: { x: -14, z: 67, r: 8 },
    pts: { tsp: [-60, -66], ctsp: [-14, 67], A: [0, 70], B: [54, 10] },
    zmRoute: [[-60, -66], [-48, 2], [-38, 20], [-33, 9], [54, 10]],
    zmGate: [-27.6, 4, -26.4, 14, 5.2],
    zmLocked: x => x > -27,
    zmTruck: { E: [-12, 67] },
    zmStopTrain: { x: -64.5, zf: -52, L: 34, W: 3.6 },
    noDecor: (x, z) => (x < -56 && z < -5) || (x < -26 && z > -7 && z < 37) || (x < 31 && z > 3 && z < 15),
    farSkip: (x, z) => (x < -50 && z < -40) || (x < -55 && z > 40 && z < 95),
    theme: { tex: { wall: 'wall_town', wall2: 'wall_brick', ground: 'ground_asphalt', concrete: 'concrete', crate: 'crate', container: 'container' }, albedo: { wall: 0.5, wall2: 0.42, concrete: 0.4 }, sun: 0xffd2a8, sunI: 2.2, hemi: [0xb4c2d4, 0x7a6e62, 0.66], fog: 0xb8b4b0, fogD: 0.004, sunDir: [-0.6, 0.45, 0.3] },
    build() {
      const M = (k, o) => MATS[k] || (MATS[k] = std(o));
      M('rail', { color: 0x8c8f92, metalness: 0.7, roughness: 0.35 }); M('olive', { color: 0x4a5236, roughness: 0.75 }); M('tarp', { color: 0x5b5f45, roughness: 0.95, side: THREE.DoubleSide });
      M('emerg', { color: 0xff7a3a, emissive: 0xff5a1a, emissiveIntensity: 1.4 }); M('neon', { color: 0xf4f8ff, emissive: 0xe8f2ff, emissiveIntensity: 1.1 }); M('jersey', { color: 0xbcb8ae, roughness: 0.8 }); M('stripeR', { color: 0xc8302a, roughness: 0.6 });
      const T = 0.45;   // 隧道內牆蓋住外面的建築立面
      const wallZ = (x, z1, z2, H, side) => addBlock(side < 0 ? x - 1 : x - T, z1, side < 0 ? x + T : x + 1, z2, H, 'concrete', 0, { ao: false });
      const wallX = (z, x1, x2, H, side) => addBlock(x1, side < 0 ? z - 1 : z - T, x2, side < 0 ? z + T : z + 1, H, 'concrete', 0, { ao: false });
      const roof = (x1, z1, x2, z2, y) => { slab(x1, z1, x2, z2, y, 0.4, 'concrete'); addBlock(x1, z1, x2, z2, 4, 'wall', y, { ao: false }); };
      const rails = (x1, z1, x2, z2, alongZ) => { const g = alongZ; for (const o of [-0.72, 0.72]) { const c = (g ? (x1 + x2) / 2 : (z1 + z2) / 2) + o; if (g) addBlock(c - 0.05, z1, c + 0.05, z2, 0.14, 'rail', 0, { noCollide: true, ao: false }); else addBlock(x1, c - 0.05, x2, c + 0.05, 0.14, 'rail', 0, { noCollide: true, ao: false }); } for (let a = g ? z1 : x1; a < (g ? z2 : x2); a += 0.9) { if (g) addBlock((x1 + x2) / 2 - 1.2, a, (x1 + x2) / 2 + 1.2, a + 0.25, 0.08, 'wood', 0, { noCollide: true, ao: false }); else addBlock(a, (z1 + z2) / 2 - 1.2, a + 0.25, (z1 + z2) / 2 + 1.2, 0.08, 'wood', 0, { noCollide: true, ao: false }); } };
      const emergency = (list) => { for (const [x, y, z] of list) addBlock(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 0.2, 'emerg', y, { noCollide: true, ao: false }); };
      // ===== 南北隧道:列車停在西側軌道,前面是翻覆的車廂 =====
      wallZ(-68, -80, -6, 5.5, -1); wallZ(-58, -80, -6, 5.5, 1); roof(-68, -80, -58, -6, 5.5);
      rails(-66.3, -80, -62.7, -6, true); rails(-61.3, -80, -58.4, -6, true);
      boxes.push({ min: { x: -66.4, y: 0, z: -80 }, max: { x: -62.6, y: 3, z: -52 }, mat: 'metal' });
      { const g = new THREE.Group(); g.position.set(-64.2, 0, -37); g.rotation.set(0, 0.18, 0.55); DECOR.add(g); lb(g, 3.4, 3, 14, MATS.container, 0, 1.6, 0); lb(g, 3.3, 0.8, 13.6, MATS.glass, 0, 2.2, 0.01); }
      boxes.push({ min: { x: -67.6, y: 0, z: -44 }, max: { x: -61.6, y: 3.2, z: -30 }, mat: 'metal' });
      cratesAt([[-59, -28, 1.0], [-59, -20, 1.2], [-61, -12, 1.0]]); barrelsAt([[-58.9, -46, 1]]);
      emergency([[-58.4, 3.6, -70], [-58.4, 3.6, -50], [-58.4, 3.6, -30], [-58.4, 3.6, -12]]);
      pointLights([[-60, 4.5, -60], [-60, 4.5, -24]], 0xff8a4a, 1.3, 18);
      // 隧道往南延伸到地圖外 (列車開進來的方向)
      addBlock(-69, -200, -68, -80, 5.5, 'concrete', 0, { noCollide: true, ao: false }); addBlock(-58, -200, -57, -80, 5.5, 'concrete', 0, { noCollide: true, ao: false }); addBlock(-69, -200, -57, -80, 0.5, 'concrete', 5.5, { noCollide: true, ao: false });
      rails(-66.3, -200, -62.7, -80, true);
      // ===== 維修機廠:檢修坑、維修列車、工作台、發電機 =====
      wallZ(-68, -6, 36, 7, -1); wallX(-6, -58, -28, 7, -1); wallZ(-28, -6, 4, 7, 1); wallZ(-28, 14, 24, 7, 1); wallX(24, -44, -28, 7, 1); wallZ(-44, 24, 36, 4.2, 1); wallX(36, -68, -44, 4.2, 1);
      roof(-68, -6, -28, 24, 7); roof(-68, 24, -44, 36, 4.2);
      rails(-66, -6, -62, 22, true); addBlock(-66, 2, -62, 20, 3.1, 'container');
      for (const [x, z] of [[-56, -2], [-56, 12], [-40, -2]]) addBlock(x - 1.5, z - 0.6, x + 1.5, z + 0.6, 0.95, 'wood');
      for (const [x, z] of [[-52, 6], [-44, 6], [-52, 16], [-44, 16]]) addBlock(x - 0.35, z - 0.35, x + 0.35, z + 0.35, 7, 'concrete');
      cratesAt([[-30, -4, 1.2], [-31.2, -4, 1.0], [-58, 22.5, 1.0], [-36, 22.6, 1.2]]); barrelsAt([[-29.5, 2, 1], [-29.6, 16, 0], [-60, -4.5, 1]]);
      for (let x = -66; x <= -46; x += 5) addBlock(x, 34.6, x + 3.6, 35.4, 2.6, 'wood');   // 倉庫貨架
      cratesAt([[-66, 26, 1.0], [-50, 26, 1.2], [-46, 30, 1.0]]);
      for (const x of [-60, -48, -36]) for (const z of [0, 16]) addBlock(x - 1.5, z - 0.05, x + 1.5, z + 0.05, 0.05, 'neon', 6.5, { noCollide: true, ao: false });
      pointLights([[-48, 6, 2], [-48, 6, 18], [-56, 3.6, 30]], 0xe8eeff, 1.3, 20);
      // ===== 東西隧道:西端防爆門,東端隧道口 =====
      wallX(4, -28, 30, 5.5, -1); wallX(14, -28, 30, 5.5, 1); roof(-28, 4, 30, 14, 5.5);
      rails(-28, 7.2, 40, 10.8, false);
      addBlock(-28, 3, -26.6, 4.4, 5.5, 'concrete', 0, { ao: false }); addBlock(-28, 13.6, -26.6, 15, 5.5, 'concrete', 0, { ao: false });
      cratesAt([[0, 4.9, 1.0], [14, 13.1, 1.2]]); barrelsAt([[-10, 13.2, 1], [22, 4.8, 0]]);
      emergency([[-14, 3.6, 13.4], [4, 3.6, 4.6], [22, 3.6, 13.4]]);
      pointLights([[-4, 4.5, 9], [20, 4.5, 9]], 0xff8a4a, 1.2, 18);
      addBlock(29.6, 0, 30.4, 4, 0.8, 'wall2', 0, { noCollide: true, ao: false });
      addBlock(29.5, 2.5, 30.6, 15.5, 4.5, 'wall2', 5.2, { ao: false }); addBlock(29.5, 2.5, 30.6, 4, 5.2, 'wall2'); addBlock(29.5, 14, 30.6, 15.5, 5.2, 'wall2');   // 隧道口門面
      // ===== 鐵道機廠 (地面) =====
      for (const x of [46, 54, 62]) rails(x - 1.8, -24, x + 1.8, 34, true);
      addBlock(44.3, -22, 47.7, -6, 3.2, 'container'); addBlock(60.3, 12, 63.7, 30, 3.2, 'container'); addBlock(52.3, 20, 55.7, 32, 3.2, 'container');
      addBlock(63, -20, 67, -12, 3.6, 'wall2'); slab(62.5, -20.5, 67.5, -11.5, 4.0, 0.3, 'concrete');   // 號誌房
      for (let z = -20; z <= 30; z += 12) addBlock(41.2, z - 0.15, 41.5, z + 0.15, 7, 'rail');
      cratesAt([[50, -2, 1.2], [51.2, -2, 1.0], [58, 4, 1.0], [42, 30, 1.2], [66, 32, 1.0]]); barrelsAt([[58, -20, 1], [44, 18, 0], [66, 0, 1]]);
      // ===== 北邊公路 =====
      addCar(47, 40, 0.2); addCar(57, 46, Math.PI - 0.3); addCar(50, 54, 1.3); cratesAt([[59, 36, 1.0]]);
      for (let z = 34; z < 60; z += 6) addBlock(51.9, z, 52.1, z + 3, 0.01, 'jersey', 0, { noCollide: true, ao: false });
      // ===== 軍方檢查站:沙包、紐澤西護欄、瞭望塔、帳篷、探照燈 =====
      addSandbags(20, 58, 32, 58.8); addSandbags(-34, 58, -24, 58.8); addSandbags(8, 75, 20, 75.8); addSandbags(-6, 59, 2, 59.8);
      for (const [x1, x2, z] of [[36, 40, 62], [24, 28, 72], [-40, -36, 72], [-28, -24, 62]]) addBlock(x1, z - 0.3, x2, z + 0.3, 0.9, 'jersey');
      for (const [x, z] of [[-36, 76], [36, 76]]) { for (const [dx, dz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) addBlock(x + dx - 0.12, z + dz - 0.12, x + dx + 0.12, z + dz + 0.12, 5, 'wood'); addBlock(x - 1.6, z - 1.6, x + 1.6, z + 1.6, 0.2, 'wood', 5, { noCollide: true }); addBlock(x - 1.6, z - 1.6, x + 1.6, z + 1.6, 0.15, 'olive', 7.2, { noCollide: true }); addBlock(x - 0.4, z - 1.2, x + 0.4, z - 0.6, 0.5, 'rail', 5.4, { noCollide: true }); }
      for (const [x, z] of [[-22, 76], [24, 66], [12, 77]]) { const g = new THREE.Group(); g.position.set(x, 0, z); DECOR.add(g); const tg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 2.4, 2.4, 4, 1, true), MATS.tarp); tg.rotation.y = Math.PI / 4; tg.scale.set(1.6, 1, 1); tg.position.y = 1.2; g.add(tg); boxes.push({ min: { x: x - 2.2, y: 0, z: z - 1.6 }, max: { x: x + 2.2, y: 1.6, z: z + 1.6 }, mat: 'wood' }); }
      cratesAt([[30, 76, 1.2], [31.2, 76, 1.0], [-30, 64, 1.0], [-10, 77, 1.2]]); barrelsAt([[6, 77, 1], [-38, 66, 0]]);
      { const b = (x, z) => { addBlock(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 1.1, 'rail'); }; b(-4, 62); b(4, 62); addBlock(-4, 61.9, 4, 62.1, 0.12, 'stripeR', 1.0, { noCollide: true }); }
      pointLights([[-36, 6.6, 74], [36, 6.6, 74], [0, 5, 66]], 0xfff2d6, 1.4, 24);
      // 往西的公路通到地圖外 (軍方卡車從這裡開進來)
      addBlock(-200, 60, -72, 74, 0.02, 'concrete', 0, { noCollide: true, ao: false });
      flushBags();
    },
  },
  // ---------------- 訓練營 (2v2 小場地:南北對開,三條路;中路小屋、A 貨櫃台、B 倉棚) ----------------
  yard: {
    name: '訓練營', sub: '2v2 小場地',
    bounds: { minX: -31, maxX: 31, minZ: -37, maxZ: 37 },
    walk: [
      [-30, 28, 30, 36],    // T 街 (重生區在中間)
      [-30, -36, 30, -28],  // CT 街
      [22, 16, 30, 28],     // T → A
      [10, -6, 30, 16],     // A 包點
      [12, -28, 18, -6],    // CT → A
      [-30, 16, -22, 28],   // T → B
      [-30, -6, -12, 16],   // B 包點
      [-18, -28, -12, -6],  // CT → B
      [-3, 14, 3, 28],      // T 中路
      [-7, -6, 7, 14],      // 中路廣場
      [3, -28, 8, -6],      // CT 中路 (與 T 中路錯開)
      [7, 2, 10, 8],        // 中路 → A
      [-12, -2, -7, 4],     // 中路 → B
    ],
    sites: { A: { x1: 10, z1: -6, x2: 30, z2: 16, plant: [22, 10] }, B: { x1: -30, z1: -6, x2: -12, z2: 16, plant: [-18, 8] } },
    spawn: { T: { x: 0, z: 32 }, CT: { x: 0, z: -32 } },
    hostages: [[-28, 4], [-28, 8.5], [-26, 6], [-26.5, 9]], hostageRoom: [-27, 6], rescue: { x: 0, z: -32, r: 9 },
    pts: {
      tsp: [0, 32], ctsp: [0, -32], A: [22, 10], B: [-18, 8],
      tA1: [26, 31], tA2: [26, 21], aT: [26, 14], ctA: [15, -22], aS: [15, -5],
      tB1: [-26, 31], tB2: [-26, 21], bT: [-26, 14], ctB: [-15, -22], bS: [-15, -5],
      tmid: [0, 21], mid: [0, 11], midS: [5, -4], midE: [8.5, 5], midW: [-9, 1], ctmid: [5.5, -18],
    },
    trails: [['tsp', 'tA1', 'tA2', 'aT', 'A'], ['tsp', 'tmid', 'mid', 'midE', 'A'], ['tsp', 'tB1', 'tB2', 'bT', 'B'], ['mid', 'midW', 'B'], ['ctsp', 'ctA', 'aS', 'A'], ['ctsp', 'ctB', 'bS', 'B'], ['ctsp', 'ctmid', 'midS', 'mid']],
    ai: {
      routes: { A: [['tA1', 'tA2', 'aT', 'A'], ['tmid', 'mid', 'midE', 'A']], B: [['tB1', 'tB2', 'bT', 'B'], ['tmid', 'mid', 'midW', 'B']] },
      entrances: { A: ['aT', 'midE', 'aS'], B: ['bT', 'midW', 'bS'] },
      ctSetups: [[['aS', 'A'], 'aT'], [['bS', 'B'], 'bT'], [['A'], 'midE'], [['ctmid'], 'midS'], [['B'], 'midW'], [['midS'], 'mid'], [['A'], 'aT'], [['B'], 'bT']],
      lurk: [['tmid', 'mid'], 'midS'], ctPush: ['aT', 'bT', 'mid', 'midE'], csHold: ['mid', 'midS', 'bS', 'midW'],
      rescueVia: 'bS', rescueAlt: 'midW', tCsHold: 'midS', smoke: { A: 'aS', B: 'bS' }, hostageEnt: ['bT', 'midW', 'bS'],
    },
    theme: { tex: { wall: 'wall_block', wall2: 'wall_sandstone', ground: 'ground_sand', concrete: 'concrete', crate: 'crate', container: 'container' }, albedo: { wall: 0.46, wall2: 0.5 }, sun: 0xffd6a8, sunI: 2.45, hemi: [0xc4d2e4, 0xb09270, 0.78], fog: 0xc9c2b4, fogD: 0.0034, sunDir: [0.42, 0.78, 0.3] },
    build() {
      // ===== 中路小屋:東西兩側有門、北面小窗,可從西側木箱爬上屋頂 (2.9) =====
      addBlock(-3, 1, 4, 7, 0.03, 'concrete', 0, { ao: false });
      holeWall('z', -3, 1, 7, [[3, 5, 0, 2.4]], 2.9, 'wall2', 0.4);
      holeWall('z', 4, 1, 7, [[3, 5, 0, 2.4]], 2.9, 'wall2', 0.4);
      holeWall('x', 7, -3, 4, [[-1.2, 0.8, 1.3, 2.1]], 2.9, 'wall2', 0.4);
      holeWall('x', 1, -3, 4, [], 2.9, 'wall2', 0.4);
      slab(-3.3, 0.7, 4.3, 7.3, 3.15, 0.25, 'concrete');
      crateStack(-4.6, 5, -3.25, 7, 2.1, 1.05); crate(-4.1, 8.0, 1.0);
      cratesAt([[5.6, 11.5, 1.0], [-5.5, -4.5, 1.2], [6, -3, 1.0]]);
      pointLights([[0.5, 2.5, 4]], 0xffd2a0, 1.1, 8);
      // ===== A 包點:貨櫃、沙包、東南角高台 (1.6) =====
      containerMats(); container(20, 3, true, 0, MATS.containerY ? 'containerY' : 'container'); container(20, 3, true, 1, 'container');
      addBlock(24, -6, 30, 0, 1.6, 'concrete'); stairs(24, 0, 30, 3, '-z', 1.6); railing(24, 0, 24, -6, 1.6, 0.9);
      addSandbags(16.5, 7.2, 21.5, 7.8); flushBags();
      cratesAt([[13, 12.5, 1.2], [14.2, 12.5, 1.2], [13.6, 12.5, 1.0, 1.2], [27.5, 7, 1.0], [16, -2, 1.0], [11.5, 3, 1.0], [28.5, 14.5, 1.0]]);
      addSign('-x', 30, 8, 3.2, MATS.signA, 2.0);
      // ===== B 包點:倉棚 (可進入、可上屋頂)、矮牆 =====
      addBlock(-30, 2, -24, 10, 0.03, 'wood', 0, { ao: false });
      holeWall('z', -24, 2, 10, [[4.5, 7.5, 0, 2.5]], 2.9, 'wall2', 0.4);
      holeWall('x', 10, -30, -24, [[-28, -26, 1.1, 2.1]], 2.9, 'wall2', 0.4);
      holeWall('x', 2, -30, -24, [], 2.9, 'wall2', 0.4);
      slab(-30, 1.8, -23.8, 10.2, 3.15, 0.25, 'wood');
      crateStack(-23.6, 0.2, -22.5, 2.2, 2.1, 1.05); crate(-23, -0.8, 1.0);
      addBlock(-19, -1.5, -14, -0.9, 1.0, 'wall', 0, { trim: true });
      cratesAt([[-14, 13.5, 1.2], [-15.2, 13.5, 1.0], [-20, 14, 1.0], [-13.4, 3.4, 1.2], [-13.4, 4.6, 1.2], [-13.4, 4.0, 1.0, 1.2], [-28.5, -4.5, 1.0]]);
      pointLights([[-27, 2.6, 6]], 0xffd2a0, 1.2, 9);
      addSign('+x', -30, -2, 3.2, MATS.signB, 2.0);
      // ===== 兩隊街道 =====
      cratesAt([[-20, 34.5, 1.2], [-21.2, 34.5, 1.0], [14, 29.4, 1.0], [24, 34.6, 1.2], [-12, -29.5, 1.2], [20, -34.6, 1.0], [21.1, -34.6, 1.0], [-25, -34.5, 1.2]]);
      addCar(-14, 31.5, Math.PI / 2 + 0.08); addCar(14, -33, Math.PI / 2 - 0.1);
      barrelsAt([[29.3, 29, 1], [-29.3, 35, 0], [29.3, -29, 0], [-29.3, -35, 1], [17.4, -12, 1], [-12.6, -14, 0], [2.4, 25, 0], [7.4, -26, 1]]);
      addPallet(-27, 24); addPallet(26, -34); addPallet(-4, -10);
      lintel(22, 26, 30, 28, 'wall', 3.8); lintel(-30, 26, -22, 28, 'wall', 3.8); lintel(12, -28, 18, -26, 'wall2', 3.6); lintel(-18, -28, -12, -26, 'wall2', 3.6);
      addLamp('-z', 0, 36, 3.0); addLamp('+z', 0, -36, 3.0); addLamp('+x', -7, 10, 3.0); addLamp('-x', 30, 22, 3.0);
    },
  },

};

// ======================================================================
//  切換地圖
// ======================================================================
function applyMapData(def) {
  WALK = def.walk;
  setTerrain(def.terrain || null); BLOCK_Y = 0;
  const L = def.layout || { x0: -72, z0: -80, w: 144, h: 160 }; LAYOUT.x0 = L.x0; LAYOUT.z0 = L.z0; LAYOUT.w = L.w; LAYOUT.h = L.h;
  replaceObj(SITES, JSON.parse(JSON.stringify(def.sites)));
  replaceObj(SPAWN, JSON.parse(JSON.stringify(def.spawn)));
  replaceObj(PTS, JSON.parse(JSON.stringify(def.pts)));
  Object.assign(RESCUE, def.rescue);
  HOSTAGE_SPOTS.length = 0; for (const h of def.hostages) HOSTAGE_SPOTS.push(h.slice());
  if (typeof HOSTAGE_ROOM !== 'undefined') { HOSTAGE_ROOM[0] = def.hostageRoom[0]; HOSTAGE_ROOM[1] = def.hostageRoom[1]; }
  Object.assign(MAP, MAP_BOUNDS, def.bounds || {});
  MAP_TRAILS = def.trails || null;
  if (typeof applyAIConfig === 'function') applyAIConfig(def.ai || null);
}
// 照片材質的目標平均反照率 (sRGB):避免太亮的照片在強烈陽光下過曝
const ALBEDO = { wall: 0.55, wall2: 0.55, ground: 0.5, concrete: 0.48, container: 0.42, crate: 0.5 };
let THEME_ALB = {}, CUR_THEME = null;
function setMatTex(mat, t, slot) {
  if (!mat || !t) return;
  mat.map = t.map; mat.normalMap = t.normalMap || null; mat.roughnessMap = t.roughnessMap || null; mat.needsUpdate = true;
  if (!mat.userData.base0) mat.userData.base0 = mat.color.clone();
  const tgt = THEME_ALB[slot] || ALBEDO[slot], f = t.mean && tgt ? clamp(tgt / t.mean, 0.45, 1.2) : 1;
  mat.color.copy(mat.userData.base0).multiplyScalar(Math.pow(f, 2.2));
}
function applyTheme(th) {
  THEME_ALB = th.albedo || {};
  CUR_THEME = th;
  for (const slot in th.tex) {
    const apply = t => {
      setMatTex(MATS[slot], t, slot);
      if (slot === 'concrete' && MATS.trim) setMatTex(MATS.trim, t, slot);
      if (slot === 'wall' && MATS.far) setMatTex(MATS.far, { map: t.map, mean: t.mean }, slot);
      if (slot === 'ground' && MATS.rock) setMatTex(MATS.rock, { map: t.map, mean: t.mean }, slot);
    };
    // 先用 Poly Haven 掃描材質;還在下載就先套照片材質,下載完再換上
    const ph = typeof phTex === 'function' ? phTex(th.tex[slot], t => { if (CUR_THEME === th) apply(t); }) : null;
    apply(ph || (typeof photoTex === 'function' && photoTex(th.tex[slot], slot)) || TEX[slot]);
  }
  sun.color.set(th.sun); sun.intensity = th.sunI;
  hemi.color.set(th.hemi[0]); hemi.groundColor.set(th.hemi[1]); hemi.intensity = th.hemi[2];
  FOG_COLOR.set(th.fog); scene.fog.color.copy(FOG_COLOR); scene.fog.density = th.fogD;
  SUN_DIR.set(th.sunDir[0], th.sunDir[1], th.sunDir[2]).normalize();
  if (typeof setSkyPalette === 'function') setSkyPalette(th.sky);
}
function loadBuiltinMap(id) {
  const def = MAPDEFS[id] || MAPDEFS.dust;
  id = MAPDEFS[id] ? id : 'dust';
  applyMapData(def); applyTheme(def.theme);
  if (CUR_MAP === id) return false;
  extraMats();
  for (const o of BUILTIN_OBJS) { scene.remove(o); o.traverse(c => { if (c.geometry) c.geometry.dispose(); }); }
  BUILTIN_OBJS = [];
  boxes.length = 0; boxes.push(FLOOR);
  bagMatrices.length = 0; DECOR.clear(); STATIC.clear();
  _seed = 1337;
  NAV.nodes = []; NAV.grid = []; NAV.step = def.navStep || 2;
  const before = new Set(scene.children);
  buildMap(def);
  BUILTIN_OBJS = scene.children.filter(o => !before.has(o));
  buildNav();
  CUR_MAP = id;
  if (typeof buildRadarImage === 'function') buildRadarImage();
  return true;
}
// 除錯:檢查兩隊重生點之間是否有直線視線 (站立與跳躍高度)
function spawnSightCheck() {
  const pts = team => { const s = SPAWN[team], out = []; for (let dz = -4; dz <= 4; dz += 2) for (let dx = -10; dx <= 10; dx += 2) { const x = s.x + dx, z = s.z + dz; if (isWalkCell(x, z) && areaFree(x, z, 0.3)) out.push([x, z]); } return out; };
  const A = pts('T'), B = pts('CT'); let seen = 0, total = 0;
  for (const [x1, z1] of A) for (const [x2, z2] of B) for (const h of [1.64, 2.6]) { total++; if (los(x1, h, z1, x2, h, z2, true)) seen++; }
  return { seen, total };
}
