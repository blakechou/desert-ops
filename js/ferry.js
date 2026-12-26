'use strict';
// ======================================================================
//  霧港渡輪 (屍潮求生第七章專用)
//  救生艙浮出海面,停在一艘漂流的渡輪船尾旁。船尾甲板 → 車輛甲板 → 壓艙泵室 → 事務長大廳
//  → 客艙走廊 → 艦橋 → (防水門) → 船艏甲板。兩舷有開放式散步甲板可以繞路。
//  甲板高度 0,海床 -6,海面 -2.8;船殼外牆高出甲板 1.3 m 當作舷牆。
// ======================================================================
const FERRY_SEA = -2.8;
MAPDEFS.ferry = {
  name: '最後一班渡輪', sub: '霧港渡輪', zmOnly: true, floorY: -6,
  walk: [
    [-75, -14, -58, 14],                       // 船尾甲板 (救生艙從這裡登船)
    [-58, -3, -56, 3],                         // 船尾 → 車輛甲板
    [-56, -10, -12, 10],                       // 車輛甲板
    [-12, -2, -10, 2],                         // 車輛甲板 → 壓艙泵室
    [-10, -10, 10, 10],                        // 壓艙泵室
    [10, -2, 12, 2],                           // 泵室 → 大廳
    [12, -10, 36, 10],                         // 事務長大廳
    [36, -3, 50, 3],                           // 客艙走廊
    [50, -10, 62, 10],                         // 艦橋
    [62, -2, 64, 2],                           // 防水門
    [64, -14, 75, 14],                         // 船艏甲板 / 直升機甲板
    [-58, 11, 62, 14], [-58, -14, 62, -11],    // 兩舷散步甲板
    [-34, 10, -30, 11], [-34, -11, -30, -10],  // 車輛甲板側門
    [22, 10, 26, 11], [22, -11, 26, -10],      // 大廳側門
    [54, 10, 58, 11], [54, -11, 58, -10],      // 艦橋兩翼
  ],
  layout: { x0: -76, z0: -15, w: 152, h: 30 },
  bounds: { minX: -77, maxX: 77, minZ: -16, maxZ: 16 },
  blockH: (x1, z1, w, h) => (z1 >= 13.9 || z1 + h <= -13.9 || x1 + w <= -74.9 || x1 >= 74.9 ? -5.9 : x1 >= 61.9 && x1 + w <= 64.1 ? 4.4 : 9),
  sites: { A: { x1: -56, z1: -10, x2: -12, z2: 10, plant: [-34, 0] }, B: { x1: 12, z1: -10, x2: 36, z2: 10, plant: [24, 0] } },
  spawn: { T: { x: -68, z: 0 }, CT: { x: 70, z: 0 } },
  hostages: [[-40, -6], [-38, -6], [-40, -4], [-38, -4]], hostageRoom: [-40, -6], rescue: { x: 70, z: 0, r: 8 },
  pts: { tsp: [-68, 0], ctsp: [70, 0], A: [-34, 0], B: [24, 0] },
  zmRoute: [[-68, 0], [-34, 0], [-1, 0], [24, 4], [32.6, -8.4], [56, 0], [68, -9]],
  zmHeli: [70, 5],
  zmCode: { at: [[15, 8], [47, -1.6], [28, -8.4]], name: ['行李託運單', '客艙門卡', '早餐名單'], what: '退房號碼', pad: '事務長櫃台', open: '退房單印出來了', title: '辦理退房需要三個號碼', hint: '行李託運單、客艙門卡、早餐名單上各有一個號碼 (黃色光柱)。看完回櫃台輸入。' },
  zmGate: [62.4, -2, 63.6, 2, 4.2], navStep: 1,
  zmLocked: x => x > 62,
  zmCinePan: [[-90, -2.1, 14], [-70, 3.2, 7], [-40, 3.5, 0], [-86, -2.2, 6]],
  noDecor: () => true, noCity: true,
  theme: { tex: { wall: 'ck:ship', wall2: 'ck:ship', ground: 'ground_asphalt', concrete: 'concrete', crate: 'crate', container: 'container' },
    albedo: { wall: 0.7, wall2: 0.66, concrete: 0.42 }, sun: 0xffc48a, sunI: 2.2, hemi: [0xb8c8dc, 0x5a5048, 0.72], fog: 0xc9a98e, fogD: 0.0042, sunDir: [0.86, 0.2, 0.3] },
  build: buildFerry,
};

function buildFerry() {
  const M = (k, o) => MATS[k] || (MATS[k] = std(o));
  M('deckM', { color: 0x4d5a52, roughness: 0.85 }); M('hullN', { color: 0x1f2f45, metalness: 0.4, roughness: 0.55 });
  M('hullR', { color: 0x7a2420, metalness: 0.3, roughness: 0.7 }); M('shipW', { color: 0xd9d6cc, metalness: 0.15, roughness: 0.6 });
  M('teak', { color: 0x7a5232, roughness: 0.8 }); M('carpet', { color: 0x5a1c24, roughness: 1 }); M('brassF', { color: 0xb58a4a, metalness: 0.7, roughness: 0.35 });
  M('pumpG', { color: 0x3e6a5c, metalness: 0.45, roughness: 0.55 }); M('pipeY', { color: 0xc89a2c, metalness: 0.4, roughness: 0.5 });
  M('lifeO', { color: 0xe0661c, roughness: 0.6 }); M('helipad', { color: 0x355040, roughness: 0.9 });
  const glassD = MATS.ferryGlass || (MATS.ferryGlass = std({ color: 0x1b2a33, metalness: 0.8, roughness: 0.15, envMapIntensity: 1.2 }));
  const warm = MATS.ferryWarm || (MATS.ferryWarm = new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
  const emerg = MATS.ferryEm || (MATS.ferryEm = new THREE.MeshBasicMaterial({ color: 0x48ff8a }));
  const red = MATS.ferryRed || (MATS.ferryRed = new THREE.MeshBasicMaterial({ color: 0xff3a1e }));
  const white = MATS.shipW, steel = XMATS.steel || MATS.metalCap;
  const box = (x, y, z, w, h, d, m) => lb(DECOR, w, h, d, m, x, y, z);
  const deco = (x1, z1, x2, z2, h, m, y) => addBlock(x1, z1, x2, z2, h, m, y, { noCollide: true, ao: false });
  const line = (a, b, r, m = steel) => rod(DECOR, new V3(...a), new V3(...b), r, m);
  const label = (x, y, z, ry, title, en, w = 4, bg = '#0d2230', fg = '#fff3dc') => {
    const cv = makeCanvas(768, 180), c = cv.getContext('2d');
    c.fillStyle = bg; c.fillRect(0, 0, 768, 180); c.fillStyle = '#e0661c'; c.fillRect(0, 166, 768, 14);
    c.fillStyle = fg; c.font = 'bold 74px sans-serif'; c.fillText(title, 28, 92, 712);
    c.font = 'bold 34px sans-serif'; c.fillStyle = '#9fc4d6'; c.fillText(en, 30, 146, 712);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 180 / 768), new THREE.MeshBasicMaterial({ map: canvasTex(cv, { srgb: true, repeat: false }) }));
    p.position.set(x, y, z); p.rotation.y = ry; DECOR.add(p); return p;
  };

  // ===== 船體:甲板、雙色船殼 (外牆兼舷牆)、船艏尖角、船尾 =====
  slab(-76, -15, 76, 15, 0, 0.4, 'deckM');
  // 甲板邊的舷牆:看得到 1.3 m 高,碰撞做到 3 m (不能翻出船外,尋路點也不會落在牆頂上)
  for (const [x1, z1, x2, z2] of [[-76, 14, 76, 15], [-76, -15, 76, -14], [-76, -14, -75, 14], [75, -14, 76, 14]]) {
    addBlock(x1, z1, x2, z2, 1.3, 'hullN', 0, { noCollide: true, ao: false });
    boxes.push({ min: { x: x1, y: 0, z: z1 }, max: { x: x2, y: 3, z: z2 }, mat: 'metal' });
  }
  for (const s of [-1, 1]) {
    const z0 = s * 15, z1 = s * 15.6;
    addBlock(-76.6, Math.min(z0, z1), 76.6, Math.max(z0, z1), 3.4, 'hullR', -6, { ao: false });
    addBlock(-76.6, Math.min(z0, z1), 76.6, Math.max(z0, z1), 3.9, 'hullN', -2.6, { ao: false });
    deco(-76.6, s > 0 ? 15.58 : -15.66, 76.6, s > 0 ? 15.66 : -15.58, 0.18, 'shipW', 0.95);
    for (let x = -72; x <= 72; x += 3) { const p = new THREE.Mesh(new THREE.CircleGeometry(0.32, 14), glassD); p.position.set(x, -1.3, s * 15.62); p.rotation.y = s > 0 ? 0 : Math.PI; DECOR.add(p); }
    for (let x = -74; x <= 74; x += 2) line([x, 1.3, s * 15.3], [x, 1.85, s * 15.3], 0.025);
    line([-76, 1.85, s * 15.3], [76, 1.85, s * 15.3], 0.04, MATS.teak);
  }
  for (const x of [-76.6, 76]) { addBlock(x, -15, x + 0.6, 15, 3.4, 'hullR', -6, { ao: false }); addBlock(x, -15, x + 0.6, 15, 3.9, 'hullN', -2.6, { ao: false }); }
  // 船艏:往前收成尖角的外殼 (只是佈景)
  {
    const sh = new THREE.Shape(); sh.moveTo(0, -15.6); sh.lineTo(16, -2); sh.quadraticCurveTo(19, 0, 16, 2); sh.lineTo(0, 15.6); sh.lineTo(0, -15.6);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 7.3, bevelEnabled: false }); geo.rotateX(Math.PI / 2); geo.translate(76.6, 1.3, 0);
    const m = new THREE.Mesh(geo, MATS.hullN); DECOR.add(m);
    const top = new THREE.Mesh(new THREE.ShapeGeometry(sh), MATS.deckM); top.rotation.x = -Math.PI / 2; top.position.set(76.6, 0.02, 0); DECOR.add(top);
    for (const s of [-1, 1]) line([76.6, 1.85, s * 15.3], [92.6, 1.85, s * 2], 0.04, MATS.teak);
  }
  // 船名
  for (const s of [-1, 1]) label(-40, -0.2, s * 15.64, s > 0 ? 0 : Math.PI, '霧港號', 'MISTPORT  FERRY', 9, '#1f2f45', '#f4efe2');
  label(-76.64, -0.4, 0, -Math.PI / 2, '霧港號  霧港', 'MISTPORT · REG. 0213', 10, '#1f2f45', '#f4efe2');

  // ===== 海面、救生艙、遠方的霧港 =====
  {
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), MATS.ferrySea || (MATS.ferrySea = std({ color: 0x1c3a48, metalness: 0.15, roughness: 0.22, envMapIntensity: 1.1 })));
    sea.rotation.x = -Math.PI / 2; sea.position.y = FERRY_SEA; sea.receiveShadow = true; scene.add(sea);
    const foam = MATS.ferryFoam || (MATS.ferryFoam = new THREE.MeshBasicMaterial({ color: 0xcfdbe0, transparent: true, opacity: 0.35, depthWrite: false }));
    for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(156, 1.2), foam); f.rotation.x = -Math.PI / 2; f.position.set(0, FERRY_SEA + 0.03, s * 16.1); DECOR.add(f); }
    // 救生艙 (第六章結尾坐的那一艘):浮在船尾旁,艙門開著,纜繩綁在船尾
    const cap = new THREE.Group(); cap.position.set(-86, FERRY_SEA + 0.4, 6); cap.rotation.set(0.06, 0.3, 0.04); DECOR.add(cap);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 4.4, 16), MATS.lifeO); body.rotation.z = Math.PI / 2; cap.add(body);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 10), MATS.lifeO); e.position.x = s * 2.2; e.scale.x = 0.7; cap.add(e); }
    lb(cap, 1.2, 0.5, 1.2, white, 0.6, 1.6, 0); lb(cap, 1.3, 0.08, 1.3, steel, 0.6, 2.1, -0.5).rotation.x = -1.1;
    for (const x of [-2, -0.6, 0.8, 2.2]) { const w = new THREE.Mesh(new THREE.CircleGeometry(0.28, 12), glassD); w.position.set(x, 0.5, 1.58); cap.add(w); }
    line([-84.2, FERRY_SEA + 0.8, 6.2], [-76.2, 1.4, 6], 0.035, MATS.pipeY);
    // 遠方霧港天際線與燈塔
    const city = MATS.ferryCity || (MATS.ferryCity = new THREE.MeshBasicMaterial({ color: 0x6d6670, fog: true }));
    for (let i = 0; i < 46; i++) { const x = -260 + i * 12 + srand() * 6, h = 14 + srand() * 46; box(x, FERRY_SEA + h / 2, 320 + srand() * 30, 8 + srand() * 8, h, 10, city); }
    box(150, FERRY_SEA + 18, 250, 3, 36, 3, white); box(150, FERRY_SEA + 37.5, 250, 4, 3, 4, warm);
    ckCargo(-190, FERRY_SEA, -160, 0.4, 96, 0); ckCargo(230, FERRY_SEA, -150, -0.8, 110, 1, { bulk: true }); ckCargo(-60, FERRY_SEA, -280, 1.2, 100, 2); ckFishing(-112, FERRY_SEA, -30, 0.7, 12, 2, { roll: 0.06 }); ckFishing(110, FERRY_SEA, 34, 2.6, 11, 0, { roll: -0.05 });
  }

  // ===== 船尾甲板:放下的車輛跳板、繫纜樁、救生圈 =====
  {
    const g = new THREE.Group(); g.position.set(-76.6, 0.1, 0); g.rotation.z = 0.32; DECOR.add(g);
    lb(g, 10, 0.4, 9, MATS.deckM, -5, -0.2, 0); for (let i = 0; i < 9; i++) lb(g, 0.15, 0.1, 8.8, steel, -9.5 + i * 1.1, 0.05, 0);
    for (const s of [-1, 1]) line([-76.6, 0.2, s * 4.6], [-70, 9, s * 4], 0.05);
    for (const [x, z] of [[-73, -12], [-73, 12], [-62, -12.5], [-62, 12.5]]) bollard(x, z);
    for (const [x, z] of [[-73.4, -9], [-73.4, 9]]) addBlock(x - 1.2, z - 1.2, x + 1.2, z + 1.2, 0.9, 'hullN', 0);
    box(-66, 0.02, 0, 3, 0.02, 14, MATS.pipeY);
    cratesAt([[-70, -6, 1.2], [-69, 8, 1.0], [-62, -9, 1.2], [-61.8, -7.7, 1.0]]); barrelsAt([[-63, 9, 1], [-64, 10, 0]]);
    for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.1, 8, 18), MATS.lifeO); r.position.set(-68, 0.9, s * 13.96); DECOR.add(r); }
    label(-58.02, 3.4, 0, -Math.PI / 2, '車輛甲板', 'CAR DECK  ▶', 4.5);
  }

  // ===== 上層結構:各艙室的天花板、外層白色結構、窗帶、煙囪、救生艇 =====
  const rooms = [[-56, -10, -12, 10, 5.2], [-10, -10, 10, 10, 4.4], [12, -10, 36, 10, 5], [36, -3, 50, 3, 3.2], [50, -10, 62, 10, 3.6]];
  for (const [x1, z1, x2, z2, y] of rooms) {
    slab(x1, z1, x2, z2, y + 0.3, 0.3, 'shipW');
    const top = x1 >= 50 ? 11 : 9; addBlock(x1, z1, x2, z2, top - y - 0.3, 'shipW', y + 0.3, { ao: false });
  }
  // 側門、走道上方的門楣
  for (const [x1, z1, x2, z2] of [[-34, 10, -30, 11], [-34, -11, -30, -10], [22, 10, 26, 11], [22, -11, 26, -10], [54, 10, 58, 11], [54, -11, 58, -10], [-58, -3, -56, 3], [-12, -2, -10, 2], [10, -2, 12, 2], [62, -2, 64, 2]]) addBlock(x1, z1, x2, z2, (x1 >= 62 ? 4.4 : 9) - 2.7, x1 >= 62 ? 'hullN' : 'shipW', 2.7, { ao: false });
  // 窗帶 (兩舷外牆) 與艦橋前窗
  for (const s of [-1, 1]) {
    const z = s * 11.02;
    for (let x = -54; x < 49; x += 3.2) { const w = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.1), glassD); w.position.set(x, 6.6, z); w.rotation.y = s > 0 ? 0 : Math.PI; DECOR.add(w); }
    for (let x = -54; x < 49; x += 6.4) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.2), x % 3 ? glassD : warm); w.position.set(x + 1.6, 1.6, z); w.rotation.y = s > 0 ? 0 : Math.PI; DECOR.add(w); }
    for (let x = 51; x < 62; x += 2.2) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.3), glassD); w.position.set(x, 9.6, s * 10.02); w.rotation.y = s > 0 ? 0 : Math.PI; DECOR.add(w); }
    // 救生艇 (吊在散步甲板上方,夠高不會撞頭)
    for (const x of [-44, -20, 4, 30]) {
      const b = new THREE.Group(); b.position.set(x, 4.35, s * 12.7); DECOR.add(b);   // 封閉式救生艇
      ckHull(b, { L: 6.6, B: 2.1, free: 0.45, draft: 0.45, sheer: 0.22, rake: 0.35, bul: 0.1, hull: ckHullMat(0xd8621e), bottom: 0xb04a16 });
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 8, 0, TAU, 0, Math.PI / 2), ckPaint(0xd8621e, 0.05, 0.5, 0.5)); cap.scale.set(2.9, 0.85, 0.95); cap.position.y = 0.52; b.add(cap);
      for (const q of [-1.5, -0.5, 0.5, 1.5]) for (const e of [-1, 1]) lb(b, 0.4, 0.2, 0.04, ckBlack(), q, 0.86, e * 0.84); lb(b, 0.7, 0.4, 0.7, ckPaint(0xd8621e, 0.05, 0.5, 0.5), -1.7, 1.3, 0); lb(b, 0.5, 0.18, 0.72, ckBlack(), -1.68, 1.36, 0);
      for (const dx of [-3, 3]) { line([x + dx, 9, s * 11.1], [x + dx, 9, s * 12.9], 0.08, white); line([x + dx, 9, s * 12.9], [x + dx, 4.7, s * 12.7], 0.02); }
    }
    line([-56, 2.9, s * 13.8], [62, 2.9, s * 13.8], 0.03);
  }
  { const w = new THREE.Mesh(new THREE.PlaneGeometry(20, 1.4), glassD); w.position.set(62.02, 9.6, 0); w.rotation.y = Math.PI / 2; DECOR.add(w); }
  box(56, 11.2, 0, 12.4, 0.3, 26, white);   // 艦橋兩翼頂棚
  // 煙囪、桅杆、雷達
  { const g = new THREE.Group(); g.position.set(6, 9, 0); DECOR.add(g); for (const [y, h2, k, m] of [[0, 4.6, 1, ckPaint(0xd2cfc4, 0.1, 0.5, 1)], [4.6, 1.5, 0.97, MATS.hullR], [6.1, 0.9, 0.95, MATS.hullN]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(3 * k - 0.1, 3 * k, h2, 26), m); c.scale.set(1.4, 1, 0.86); c.position.set(-y * 0.12, y + h2 / 2, 0); g.add(c); } for (let i = 0; i < 6; i++) lb(g, 0.1, 0.1, 3, MATS.hullN, 3.4, 1 + i * 0.5, 0); for (const x of [-2, 2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2, 10), MATS.hullN); p.position.set(x, 7.6, 0); g.add(p); } }
  line([57, 11, 0], [57, 19, 0], 0.12, white); line([55, 16, 0], [59, 16, 0], 0.06, white); box(57, 19.2, 0, 0.3, 0.3, 0.3, red);
  { const r = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 3.2), steel); r.position.set(57, 17.4, 0); r.rotation.y = 0.6; DECOR.add(r); }
  for (let x = -50; x <= 40; x += 18) { box(x, 9.3, 0, 6, 0.6, 2, steel); box(x, 9.7, 0, 1.2, 0.3, 1.2, MATS.hullN); }

  // ===== 車輛甲板:停放的車、撞在一起的車、地上的導引線 =====
  for (const z of [-7.5, -3, 3, 7.5]) box(-34, 0.012, z + 2.2, 42, 0.02, 0.1, MATS.pipeY);
  for (const [x, z, r] of [[-50, -8, 1.57], [-43, -8.2, 1.57], [-50, 8, 1.57], [-36, 8.4, 1.6], [-22, -8, 1.57], [-20, 7.8, 1.5], [-46, 3.6, 1.9], [-26, -3.4, 1.2]]) addCar(x, z, r);
  addBlock(-40.5, -9.8, -36, -7, 2.6, 'container'); addBlock(-18, 3.6, -14, 6, 1.1, 'hullN');
  cratesAt([[-54, -1, 1.2], [-54, 1.6, 1.0], [-14.5, -9.1, 1.2], [-27, 9.2, 1.0]]); barrelsAt([[-15, -6, 1], [-52.8, 9.2, 0], [-52, -9.2, 1]]);
  for (const x of [-48, -34, -20]) { box(x, 5.0, 0, 8, 0.08, 0.3, warm); }
  label(-12.02, 3.1, 6, Math.PI / 2, '壓艙泵室 ▶', 'BALLAST PUMPS', 4);

  // ===== 壓艙泵室:泵浦機組、管線、量表 (中央留給閥門) =====
  for (const [x, z] of [[-6, -8.8], [6, -8.8], [-6, 8.8], [6, 8.8]]) { addBlock(x - 1.6, z - 1, x + 1.6, z + 1, 1.8, 'pumpG', 0); box(x, 2.05, z, 1.2, 0.5, 1.2, MATS.hullN); }
  for (const s of [-1, 1]) { line([-10, 3.6, s * 9.6], [10, 3.6, s * 9.6], 0.22, MATS.pipeY); line([-10, 2.8, s * 9.7], [10, 2.8, s * 9.7], 0.14, MATS.pumpG); }
  for (const x of [-8, -2, 4, 8]) line([x, 3.6, 9.6], [x, 3.6, -9.6], 0.1, MATS.pipeY);
  for (let i = 0; i < 6; i++) { const g = new THREE.Mesh(new THREE.CircleGeometry(0.22, 16), white); g.position.set(-7 + i * 2.8, 2.2, -9.98); DECOR.add(g); }
  label(0, 3.4, -9.96, 0, '壓艙水櫃 · 傾斜 7°', 'BALLAST CONTROL  —  LIST 7° PORT', 5.5);
  pointLights([[0, 4, 0]], 0xbfe6ff, 1.2, 18);

  // ===== 事務長大廳:地毯、櫃台、服務鈴、樓梯、吊燈 =====
  box(24, 0.012, 0, 23.6, 0.02, 19.6, MATS.carpet);
  addBlock(19, 7.8, 29, 8.8, 1.1, 'teak', 0); box(24, 1.13, 8.3, 10.2, 0.06, 1.2, MATS.brassF);
  { const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, TAU, 0, Math.PI / 2), MATS.brassF); b.position.set(26, 1.16, 8.2); DECOR.add(b); }
  for (let i = 0; i < 8; i++) box(19.5 + i * 1.3, 1.9, 9.9, 1.1, 1.2, 0.15, MATS.teak);   // 鑰匙格
  label(24, 3.6, 9.9, Math.PI, '事務長櫃台', 'PURSER  ·  CHECK-OUT  06:00', 5);
  for (let i = 0; i < 6; i++) addBlock(31 + i * 0.4, 5, 31.4 + i * 0.4, 10, 0.3 + i * 0.3, 'teak', 0);   // 通往上層的樓梯 (上面被鐵捲門擋住)
  box(33.8, 2.6, 7.5, 0.2, 1.8, 5, steel);
  for (const [x, z] of [[16, -6], [16, 4], [30, -6]]) { addBlock(x - 1.6, z - 0.5, x + 1.6, z + 0.5, 0.5, 'carpet', 0); box(x, 0.85, z + 0.45, 3.2, 0.7, 0.12, MATS.carpet); }
  { const g = new THREE.Group(); g.position.set(24, 4.2, 0); DECOR.add(g); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; lb(g, 0.12, 0.25, 0.12, warm, Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3); } lb(g, 0.05, 0.8, 0.05, MATS.brassF, 0, 0.5, 0); }
  pointLights([[24, 4, 0]], 0xffc98a, 1.5, 20);

  // 船醫冷藏櫃 (託運的疫苗)
  addBlock(34, -9.9, 35.9, -7, 2.1, 'shipW', 0); for (const y of [0.55, 1.15, 1.75]) { box(33.97, y, -8.45, 0.05, 0.5, 2.5, glassD); box(33.93, y - 0.22, -8.45, 0.05, 0.05, 2.6, emerg); }
  { const c = std({ color: 0xb8c4c6, metalness: 0.4, roughness: 0.4 }); for (const [x, z] of [[33, -9.4], [32.2, -9.5]]) { box(x, 0.25, z, 0.7, 0.5, 0.6, c); box(x, 0.52, z, 0.72, 0.06, 0.62, red); } }
  label(35.9, 3.1, -7.6, -Math.PI / 2, '船醫室　冷藏託運', 'MEDICAL COLD STORAGE', 3.6);

  // ===== 客艙走廊:兩側艙門 (門牌號碼) =====
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const x = 37.5 + i * 2.2, z = s * 2.98, n = 200 + i * 2 + (s > 0 ? 1 : 2);
    box(x, 1.05, z, 0.95, 2.05, 0.06, MATS.teak);
    const cv = makeCanvas(128, 64), c = cv.getContext('2d'); c.fillStyle = '#c9a361'; c.fillRect(0, 0, 128, 64); c.fillStyle = '#2a1a0a'; c.font = 'bold 44px sans-serif'; c.fillText(String(n), 22, 48);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17), new THREE.MeshBasicMaterial({ map: canvasTex(cv, { srgb: true, repeat: false }) })); p.position.set(x, 1.7, z - s * 0.04); p.rotation.y = s > 0 ? Math.PI : 0; DECOR.add(p);
  }
  for (let x = 38; x < 50; x += 3) box(x, 3.15, 0, 0.6, 0.05, 0.6, emerg);
  pointLights([[43, 2.8, 0]], 0xff9a6a, 0.9, 12);

  // ===== 艦橋:控制台、舵輪、海圖桌、汽笛拉桿 =====
  for (const s of [-1, 1]) { addBlock(59.6, s > 0 ? 2.6 : -8, 61.4, s > 0 ? 8 : -2.6, 1.1, 'hullN', 0); box(60.5, 1.18, s * 5.3, 1.6, 0.08, 5.2, glassD); }
  for (let z = -7; z <= 7; z += 1.4) if (Math.abs(z) > 2.8) box(60.2, 1.2, z, 0.3, 0.05, 0.6, z % 2.8 ? emerg : red);
  { const w = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 8, 20), MATS.teak); w.position.set(58.2, 1.4, -4); w.rotation.y = Math.PI / 2; DECOR.add(w); }
  addBlock(52.5, -7, 55.5, -4.5, 1.0, 'teak', 0); box(54, 1.03, -5.75, 2.8, 0.02, 2.3, white);
  label(50.02, 2.6, -6, Math.PI / 2, '艦橋', 'NAVIGATION BRIDGE', 3.6);
  pointLights([[56, 3.2, 0]], 0x9fd8ff, 1.0, 14);

  // ===== 防水門與船艏 (甲板、錨機) =====
  label(63.98, 3.6, -5, Math.PI / 2, '防水門', 'WATERTIGHT DOOR', 3.4);
  { const c = new THREE.Mesh(new THREE.RingGeometry(5.3, 5.5, 48), MATS.pipeY); c.rotation.x = -Math.PI / 2; c.position.set(70, 0.02, 5); DECOR.add(c);   // 船艏抓緊的範圍
    addBlock(72.2, 4.2, 73.8, 5.8, 1.0, 'hullN', 0); const d = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.5, 16), MATS.hullR); d.rotation.x = Math.PI / 2; d.position.set(73, 1.35, 5); DECOR.add(d); for (const z of [4.2, 5.8]) box(73, 1.3, z, 0.9, 0.9, 0.12, steel); box(72.1, 1.35, 5, 0.1, 0.5, 0.3, red);
    line([73.5, 1.0, 5], [76, 0.6, 5], 0.1, steel); for (const z of [-3, 0, 9, 12]) box(74.7, 1.0, z, 0.08, 2, 0.08, white); }
  for (const s of [-1, 1]) { addBlock(65, s * 11.5 - 1.2, 67.4, s * 11.5 + 1.2, 1.1, 'hullN', 0); const d = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2, 14), MATS.hullR); d.rotation.x = Math.PI / 2; d.position.set(66.2, 1.6, s * 11.5); DECOR.add(d); line([67.4, 0.4, s * 11.5], [75.8, 0.3, s * 6], 0.09, steel); }
  for (const [x, z] of [[73, -12], [73, 12]]) bollard(x, z);
  cratesAt([[65.5, -4.5, 1.0], [66.6, -4.5, 1.2]]);
  for (const [x, z] of [[64.5, -13.6], [64.5, 13.6], [74.6, -13.6], [74.6, 13.6]]) box(x, 0.6, z, 0.25, 1.2, 0.25, red);

  // ===== 散步甲板:長椅、救生圈櫃、壁燈 =====
  for (const s of [-1, 1]) {
    for (const x of [-48, -10, 14, 40]) { addBlock(x - 1, s * 11.5 - 0.25, x + 1, s * 11.5 + 0.25, 0.45, 'teak', 0); }
    for (const x of [-26, 2, 34]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.1, 8, 18), MATS.lifeO); r.position.set(x, 1.5, s * 11.06); r.rotation.y = s > 0 ? 0 : Math.PI; DECOR.add(r); }
    for (let x = -52; x < 60; x += 12) box(x, 2.4, s * 11.06, 0.25, 0.25, 0.08, warm);
  }
}
