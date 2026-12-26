'use strict';
// ======================================================================
//  運河城 (屍潮求生第二章專用,約 220 × 220 m):沿用「古城巷戰」的老城區,往外加蓋
//   西:城外公路與西城大門 (軍卡從城門開進來,門在車後自己關上)
//   東:鎮公所廣場 → 學校體育館 (避難所) → 消防局 → 城北空地 (直升機降落,四周沒有城牆擋住)
//  古城巷戰本身 (一般模式也在用) 不受影響
// ======================================================================
const CN_GATE = { x: -76, z1: 59, z2: 67 }, CN_GYM = [92, -8, 132, 24], CN_FIELD = [72, 88, 150, 140];
const cnZone = (x, z) => x < 66.8 ? 0 : z < -9.8 ? 1 : z < 25.2 ? 2 : 3;
MAPDEFS.canal = Object.assign({}, MAPDEFS.town, {
  name: '運河城', sub: '西城大門、鎮公所與避難所', zmOnly: true, navStep: 2,
  walk: [...MAPDEFS.town.walk, [-78, 59, -68, 67], [66, -70, 84, -58], [84, -76, 124, -44], [108, -44, 118, -8], CN_GYM, [108, 24, 118, 52], [92, 52, 134, 80], [108, 80, 118, 88], CN_FIELD],
  layout: { x0: -156, z0: -84, w: 314, h: 232, sx: [-78, -68, 66], sz: [-80, 80, 88, 140] }, bounds: { minX: -156, maxX: 158, minZ: -84, maxZ: 148 },
  blockH: (x1, z1, w, h, H0) => cnBlock(x1, z1, w, h, H0),
  zmRoute: [[-53, 63], [-31, -20], [-50, -55], [5, -5], [-10, 25], [46, 46], [54, 2], [59, -30], [104, -57], [113, -18], [113, 17], [113, 61]],
  zmHeli: [111, 114], zmTruckIn: { from: -124 },
  zmSpot: { code: [106.6, -69.4], alarm: [106.6, 22.6] },
  zmCodeAt: { 8: { at: [[89, -69.6], [119.6, -69.6], [95, -47.4]], name: ['居民公告', '警察日誌', '廣播紀錄'], what: '鑰匙櫃密碼', pad: '鑰匙櫃', title: '鎮公所：避難所的鑰匙', hint: '避難所的兩把鑰匙鎖在鎮公所門口的鑰匙櫃裡。值勤員把密碼拆開寫在三份公文上，用說的一定會被聽走。看完居民公告、警察日誌、廣播紀錄，再回鑰匙櫃輸入。', open: '鑰匙櫃開了',
    txt: ['「避難所設在學校體育館。關門以後，只能從裡面打開。」', '「西門值勤員說，他聽見太太在門外叫他，就把城門打開了。」', '「凌晨三點四十分，全城喇叭自己開始播音。播音室裡沒有人。」'] } },
  zmCoop: { duo: [[109.4, -12.6], [116.6, -12.6]] },
  zmCoopTxt: { duo: { title: '避難所大門', hint: '兩把鑰匙要同時轉。各站一邊按 E 轉住，撐 4 秒。' } },
  zmGates: [{ r: [66.6, -70, 67, -58, 4], at: 7 }, { r: [108, -10, 118, -9.6, 4.2], at: 9 }, { r: [108, 25, 118, 25.4, 4.2], at: 10 }],
  zmZone: cnZone, zmLocked: (x, z) => cnZone(x, z) !== zmZoneOpen() || x < -66,
  zmBarrels: [[-66, 52], [64, 32], [-28, -64], [64, -52], [-66, -34], [82, -60], [122, -46], [86, -46], [94, 54], [132, 54], [94, 78], [116, 40], [74, 90], [148, 104]],
  noDecor: (x, z) => x < -67 || z > 79 || (x > 91 && x < 133 && z > -8.5 && z < 24.5), euSkip: (x, z) => (z < -75.5 && x > 86) || x < -67.5 || z > 79 || (x > 91 && x < 133 && z > -8.5 && z < 24.5),
  noWallDecal: (x, z) => x < -67 || z > 79,
  farSkip: (x, z) => x > -175 && x < 175 && z > -100 && z < 235,
  build() { MAPDEFS.town.build(); buildCanal(); },
});
// 不能走的格子:城外與空地四周沒有房子,只有看不見的護欄
function cnBlock(x1, z1, w, h, H0) {
  BLOCK_Y = 0; const x2 = x1 + w, z2 = z1 + h, none = () => { BLOCK_Y = -60; return 0.05; };
  if (x2 <= -78 || z2 <= -80 || (z1 >= 80 && x2 <= -68)) return none();
  if (x2 <= -68) return 10.5;                                              // 西城牆
  if (z1 >= 88) { if (x2 > 60) boxes.push({ min: { x: x1, y: 0, z: z1 }, max: { x: x2, y: 9, z: z2 }, mat: 'dirt' }); return none(); }
  if (z1 >= 80) return x2 > 62 ? 6.4 : none();                             // 北城牆
  return Math.min(H0, 9.5);
}

function buildCanal() {
  BLOCK_Y = 0; ylMats(); extraMats(); const M = (k, o) => MATS[k] || (MATS[k] = std(o));
  M('ylSteel', { color: 0x77827f, metalness: 0.6, roughness: 0.45 }); M('ylDark', { color: 0x23282a, metalness: 0.4, roughness: 0.7 }); M('ylWood', { color: 0x5b432e, roughness: 0.85 }); M('cnCanvas', { color: 0x8c8a74, roughness: 1 }); M('cnRed', { color: 0x8e2018, roughness: 0.45, metalness: 0.25 }); M('cnSheet', { color: 0xc6c9c2, roughness: 1 }); M('cnFloor', { color: 0x9b7348, roughness: 0.42 });
  if (!MATS.cnStone) rfPaint('cnStone', 512, 512, c => { c.fillStyle = '#5a5448'; c.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { const v = 118 + srand() * 44 | 0; c.fillStyle = `rgb(${v},${v * 0.93 | 0},${v * 0.8 | 0})`; c.fillRect(x * 110 + (y % 2) * 55 + 3, y * 64 + 3, 104, 58); } for (let i = 0; i < 5000; i++) { c.fillStyle = i % 2 ? '#ffffff0e' : '#1a160e1c'; c.fillRect(srand() * 512, srand() * 512, 3, 3); } }, false, { roughness: 0.95 });
  const warm = MATS.ylWarm || (MATS.ylWarm = new THREE.MeshBasicMaterial({ color: 0xffdca8 })), unit = new THREE.BoxGeometry(1, 1, 1);
  const box = (x, y, z, w, h, d, m, ry = 0) => { const o = new THREE.Mesh(unit, m); o.scale.set(w, h, d); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const cyl = (x, y, z, r0, r1, h, m, seg = 18) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const solid = (x1, z1, x2, z2, h, m = 'metal') => boxes.push({ min: { x: x1, y: 0, z: z1 }, max: { x: x2, y: h, z: z2 }, mat: m });
  const flat = (x, z, w, d, m, y = 0.01, s = 4) => { const p = rfFace(DECOR, x, y, z, w, d, m, w / s, d / s); p.rotation.x = -Math.PI / 2; p.receiveShadow = true; return p; };
  const sign = (x, y, z, ry, title, en, w = 4, bg = '#22302a', bar = '#b8923e') => { const p = rfFace(DECOR, x, y, z, w, w * 180 / 768, rfPaint('cnSign' + title, 768, 180, c => { c.fillStyle = bg; c.fillRect(0, 0, 768, 180); c.strokeStyle = bar; c.lineWidth = 6; c.strokeRect(10, 10, 748, 160); c.fillStyle = '#f3e8cc'; c.font = 'bold 76px serif'; c.fillText(title, 34, 98, 700); c.font = '34px Georgia, serif'; c.fillStyle = '#cbbf9c'; c.fillText(en, 36, 146, 700); }, true)); p.rotation.y = ry; return p; };
  const paper = (key, x, y, z, ry, w, h, lines, col = '#2a2018') => { const p = rfFace(DECOR, x, y, z, w, h, rfPaint(key, 420, 420 * h / w | 0, c => { c.fillStyle = '#ddd5bd'; c.fillRect(0, 0, 420, 999); c.fillStyle = col; lines.forEach((s, i) => { c.font = (i ? '27px' : 'bold 38px') + ' serif'; c.fillText(s, 24, 56 + i * 48, 376); }); }, true)); p.rotation.y = ry; };
  const lamp = (x, z) => { cyl(x, 0, z, 0.14, 0.09, 0.5, MATS.ylDark, 10); cyl(x, 0.5, z, 0.055, 0.045, 3.1, MATS.ylDark, 8); cyl(x, 3.6, z, 0.13, 0.2, 0.42, warm, 6); cyl(x, 4.02, z, 0.25, 0.05, 0.22, MATS.ylDark, 6); solid(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 3.6); };

  // ===== 城外公路:草地、柏油路、棄置的車隊 =====
  flat(-150, 30, 144, 232, MATS.ylGrassy, 0.006, 5); flat(-128, 63, 100, 8.4, MATS.ylSoil, 0.012, 4);
  for (let i = 0; i < 60; i++) { const x = srange(-215, -86), z = 63 + (srand() < 0.5 ? -1 : 1) * srange(13, 80); foliTree(x, 0, z, srange(7, 12), srand() < 0.6 ? 'pine' : 'cypress'); }
  for (let x = -170; x < -84; x += 7) for (const z of [56.6, 69.4]) { box(x, 0.45, z, 0.14, 0.9, 0.14, MATS.ylWood); box(x + 3.5, 0.68, z, 7, 0.09, 0.06, MATS.ylWood); }
  addCar(-104, 54.4, 1.4); addCar(-111, 53.6, 1.75); addCar(-98, 72.4, 1.5); addCar(-119, 73, 1.7);
  // 西城大門:石造門樓、兩座圓塔
  addBlock(-78, 59, -75, 67, 4.9, 'wall', 5.6, { ao: false }); for (const z of [55.4, 70.6]) { cyl(-78.6, 0, z, 3.5, 3.2, 12.6, MATS.cnStone, 28); cyl(-78.6, 12.6, z, 3.7, 3.7, 0.9, MATS.cnStone, 24); cyl(-78.6, 13.5, z, 3.9, 0.1, 5, MATS.euSlate || (MATS.euSlate = std({ color: 0x4c5762, roughness: 0.9 })), 24); for (const y of [5, 9]) box(-82, y, z, 0.3, 1.5, 0.4, MATS.ylDark); }
  for (let z = -78; z <= 78; z += 2.3) if (Math.abs(z - 63) > 11) box(-77.6, 11, z, 0.8, 1.1, 1.2, MATS.cnStone); for (let z = 59.6; z < 67; z += 2.2) box(-77.6, 11, z, 0.8, 1.1, 1.2, MATS.cnStone);
  { const f = rfFace(DECOR, -78.03, 5.2, 8, 134, 10.5, MATS.cnStone, 34, 2.6); f.rotation.y = -Math.PI / 2; for (const [z, w] of [[75.6, 9], [79, 8]]) { const q = rfFace(DECOR, -78.03, 5.2, z, w, 10.5, MATS.cnStone, w / 4, 2.6); q.rotation.y = -Math.PI / 2; } const a = rfFace(DECOR, -78.03, 8.1, 63, 8, 5, MATS.cnStone, 2, 1.25); a.rotation.y = -Math.PI / 2; }
  sign(-78.12, 7.4, 63, -Math.PI / 2, '運　河　城', 'WESTTOR', 6, '#2c2620'); sign(-74.9, 6.6, 63, Math.PI / 2, '西城大門', 'WESTTOR', 4.4, '#2c2620');
  solid(-76.2, 59, -75.6, 67, 9);                                          // 關上的城門 (門扇由 canalScene 畫)
  addSandbags(-70, 57.8, -68.2, 58.4); lamp(-66.6, 57.6); lamp(-66.6, 68.4); paper('cnPost', -67.94, 1.8, 56, Math.PI / 2, 1.4, 1.1, ['西門值勤表', '21:00　封門', '02:15　有人敲門', '02:16　是我太太']);

  // ===== 斜坡街口 → 鎮公所廣場 =====
  sign(65.94, 3.9, -53.4, -Math.PI / 2, '鎮公所・學校', 'RATHAUS · SCHULE ▶', 3.8); addSandbags(69, -69.4, 72, -68.8); addCar(76, -60.4, 1.62); lamp(72, -59); lamp(82.6, -69);
  flat(104, -60, 40, 32, MATS.ylCobble, 0.011, 5); fountain(97, -58);
  addBlock(88, -76, 120, -71.4, 0.4, 'concrete'); for (let i = 0; i < 9; i++) if (i !== 4) { cyl(89.4 + i * 3.65, 0.4, -72.4, 0.36, 0.3, 5.4, MATS.cnStone, 16); solid(89.1 + i * 3.65, -72.7, 89.7 + i * 3.65, -72.1, 6); }
  // 鎮公所門面:石造兩層樓、高窗、三角楣、鐘塔
  { const st = (x, y, z, w, h, d) => box(x, y, z, w, h, d, MATS.cnStone); st(104, 6.3, -76.2, 36, 12.6, 0.7); for (const x of [86.6, 121.4]) st(x, 6.6, -76, 1.2, 13.2, 1.2); st(104, 12.9, -75.9, 37, 0.7, 1.4); box(104, 13.9, -79, 35, 1.6, 6, MATS.euSlate);
    for (let i = 0; i < 9; i++) { const x = 88.6 + i * 3.85; for (const [y, h] of [[2.9, 3], [9.6, 2.6]]) { if (y < 4 && i === 4) continue; box(x, y, -75.82, 1.5, h, 0.08, (i * 5 + (y | 0)) % 4 ? MATS.ylDark : warm); for (const s of [-0.85, 0.85]) st(x + s, y, -75.74, 0.24, h + 0.3, 0.24); st(x, y + h / 2 + 0.2, -75.7, 2.1, 0.26, 0.36); st(x, y - h / 2 - 0.1, -75.7, 2, 0.2, 0.36); box(x, y, -75.76, 0.07, h, 0.06, MATS.cnSheet); box(x, y + 0.2, -75.76, 1.5, 0.07, 0.06, MATS.cnSheet); } }
    for (const s of [-1, 1]) box(104 + s * 0.85, 2, -75.78, 1.66, 3.8, 0.14, MATS.ylWood); st(104, 17, -77.4, 6, 9, 5); st(104, 21.8, -77.4, 6.8, 0.6, 5.8); { const r = new THREE.Mesh(new THREE.ConeGeometry(4.7, 7, 4), MATS.euSlate); r.position.set(104, 25.6, -77.4); r.rotation.y = Math.PI / 4; r.castShadow = true; DECOR.add(r); const c = rfFace(DECOR, 104, 18.4, -74.86, 3.6, 3.6, rfPaint('cnClock', 256, 256, c => { c.fillStyle = '#d9d0b6'; c.beginPath(); c.arc(128, 128, 126, 0, TAU); c.fill(); c.strokeStyle = '#2a2018'; c.lineWidth = 9; c.stroke(); for (let i = 0; i < 12; i++) { c.save(); c.translate(128, 128); c.rotate(i / 12 * TAU); c.fillStyle = '#2a2018'; c.fillRect(-5, -116, 10, 24); c.restore(); } c.lineWidth = 11; c.beginPath(); c.moveTo(128, 128); c.lineTo(196, 146); c.moveTo(128, 128); c.lineTo(66, 70); c.stroke(); }, true, { transparent: true })); } }
  addBlock(87.4, -76, 120.6, -71.6, 1.1, 'wall', 5.8, { trim: true }); sign(104, 6.35, -71.55, 0, '鎮　公　所', 'RATHAUS', 6.4, '#5a2018'); pointLights([[104, 4.6, -70]], 0xffdca8, 1.6, 20);
  for (const [k, x, z, ry, t] of [['cnA', 87, -66, 0.4, ['緊急公告', '全體居民請到學校體育館', '進去以後不要開門', '不管誰叫你']], ['cnB', 121, -66, -0.4, ['協尋', '我兒子七歲', '他一直在門外叫我', '我不敢開']]]) { for (const s of [-0.8, 0.8]) box(x + s * Math.cos(ry), 1, z - s * Math.sin(ry), 0.09, 2, 0.09, MATS.ylWood); box(x, 1.5, z - 0.04, 1.8, 1.2, 0.05, MATS.ylWood, ry); paper(k, x + Math.sin(ry) * 0.02, 1.5, z + 0.02, ry, 1.5, 1.05, t); }
  addCar(116, -52, 0.4); addCar(90, -52, 2.5); addSandbags(100, -48, 104, -47.4); addSandbags(112, -47.6, 114, -47); cratesAt([[122.6, -58, 1.2], [122.6, -56.7, 1], [85.4, -62, 1.1]]);
  for (const [x, z] of [[92, -64], [116, -64], [92, -46.4], [122.6, -48]]) lamp(x, z); for (const [x, z] of [[86, -74], [122.4, -74], [86, -45.6]]) cypress(x, z, 7);

  // ===== 學校街 =====
  addCar(110.4, -30, 0.08); addSandbags(112.6, -24, 116, -23.4); cratesAt([[117.2, -38, 1.1], [109, -20, 1.2], [109, -18.8, 1]]); lamp(108.7, -40); lamp(117.4, -16); sign(117.94, 3.4, -30, -Math.PI / 2, '避難所　直行', 'NOTUNTERKUNFT ▲', 3.4, '#1d3a5c');
  addBlock(108, -9.4, 118, -8, 3.6, 'wall2', 4.2, { ao: false }); sign(113, 5.6, -10.05, Math.PI, '學校體育館　避難所', 'TURNHALLE', 6, '#1d3a5c');

  // ===== 體育館:木地板、籃框、看台、三百張床 =====
  const [gx1, gz1, gx2, gz2] = CN_GYM; flat(112, 8, 40, 32, MATS.cnFloor, 0.012, 4); slab(gx1 - 0.4, gz1 - 0.4, gx2 + 0.4, gz2 + 0.4, 7.7, 0.3, 'concrete'); { const c = rfFace(DECOR, 112, 7.38, 8, 40, 32, M('cnCeil', { color: 0x8a8f8c, roughness: 0.95 })); c.rotation.x = Math.PI / 2; }
  { const line = (x, z, w, d, m = MATS.cnSheet) => flat(x, z, w, d, m, 0.02, 1); line(112, -4.6, 28, 0.1); line(112, 20.6, 28, 0.1); line(98, 8, 0.1, 25.2); line(126, 8, 0.1, 25.2); line(112, 8, 28, 0.1); const r = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.85, 40), MATS.cnSheet); r.rotation.x = -Math.PI / 2; r.position.set(112, 0.021, 8); DECOR.add(r); }
  for (let x = 94; x < 132; x += 6) box(x, 7.1, 8, 0.3, 0.5, 32, MATS.ylDark); for (const z of [-7.95, 23.95]) for (let i = 0; i < 6; i++) if (z > 0 ? Math.abs(95.5 + i * 6.6 - 113) > 6 : Math.abs(95.5 + i * 6.6 - 113) > 6) box(95.5 + i * 6.6, 5.6, z, 4, 1.5, 0.06, warm);
  for (const s of [-1, 1]) { const x = 112 + s * 19.2; box(x, 3.5, 8, 0.12, 1.2, 1.9, MATS.cnSheet); const r = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.02, 6, 20), MATS.cnRed); r.rotation.x = Math.PI / 2; r.position.set(x - s * 0.4, 3.05, 8); DECOR.add(r); }
  for (let i = 0; i < 3; i++) { addBlock(129.6 - i * 1.0, -6, 132 - i * 0.0, 5, 0.45 * (3 - i), 'wood', 0, { ao: false }); }
  for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) { const x = 94.5 + r * 3.2 + (r > 1 ? 12.4 : 0), z = -4.6 + i * 3.6; if (Math.abs(x - 113) < 3 || (x > 120 && z < 7)) continue; const tip = (r * 7 + i * 3) % 9 === 0; const b = box(x, tip ? 0.5 : 0.34, z, 0.9, 0.08, 1.95, MATS.cnCanvas); if (tip) b.rotation.z = 1.2; else { box(x, 0.42, z + 0.3, 0.86, 0.08, 1.2, MATS.cnSheet, (i % 3 - 1) * 0.1); for (const a of [-0.8, 0.8]) box(x, 0.16, z + a, 0.8, 0.32, 0.05, MATS.ylDark); } solid(x - 0.45, z - 0.95, x + 0.45, z + 0.95, 0.5, 'wood'); }
  paper('cnKids', 92.03, 1.9, 8, Math.PI / 2, 3.4, 1.9, ['避難所守則', '一、關門以後不要開', '二、外面叫你名字的不是家人', '三、不要回答', '……媽媽在外面'], '#5a1a12'); sign(112, 4.2, 23.94, Math.PI, '北門　通往消防局', 'NORDTOR', 4.6, '#1d3a5c');
  for (const [x, z] of [[107, -5], [118.6, 21], [101, 21.6]]) { box(x, 0.3, z, 0.6, 0.6, 0.6, MATS.ylWood, x); box(x + 0.9, 0.16, z + 0.3, 0.7, 0.3, 0.4, MATS.cnCanvas, z); } pointLights([[104, 5.4, 4], [120, 5.4, 12]], 0xffe0b0, 1.5, 26); pointLights([[113, 4.4, 21]], 0xff5a3a, 0.9, 12);

  // ===== 北街 → 消防局 =====
  addBlock(108, 24, 118, 25, 3.4, 'wall2', 4.2, { ao: false }); addCar(115.6, 38, 0.1); addSandbags(108.6, 45, 112, 45.6); lamp(108.8, 32); lamp(117.4, 48);
  flat(113, 66, 42, 28, MATS.concrete, 0.011, 6); addBlock(120, 53, 134, 63, 6, 'wall2', 0, { trim: true }); sign(119.94, 4.7, 58, -Math.PI / 2, '消　防　局', 'FEUERWEHR', 5.4, '#7a1a12'); for (const z of [55.6, 60.4]) box(119.96, 1.8, z, 0.08, 3.6, 3.8, MATS.cnRed); for (const z of [55.6, 60.4]) for (let y = 0.5; y < 3.6; y += 0.6) box(119.9, y, z, 0.04, 0.05, 3.7, MATS.ylDark);
  addBlock(129, 53, 133.6, 57, 6, 'wall2', 6, { trim: true }); cyl(131.3, 12, 55, 0.7, 0.5, 0.8, MATS.cnRed, 14);
  { const x = 101, z = 64; box(x, 1.5, z, 2.4, 1.9, 7.6, MATS.cnRed); box(x, 1.65, z + 4.7, 2.4, 2.2, 1.9, MATS.cnRed); box(x, 2.15, z + 5.67, 2.1, 0.9, 0.06, MATS.ylDark); box(x, 0.55, z + 0.7, 2.2, 0.4, 9, MATS.ylDark); for (const s of [-0.35, 0.35]) box(x + s, 2.75, z - 0.6, 0.08, 0.16, 8.6, MATS.ylSteel); for (let i = 0; i < 13; i++) box(x, 2.75, z - 4.6 + i * 0.66, 0.7, 0.07, 0.07, MATS.ylSteel); for (const s of [-1, 1]) { for (const q of [-2.4, 3.9]) { const w = cyl(x + s * 1.02, 0.02, z + q, 0.52, 0.52, 0.36, MATS.ylDark, 18); w.rotation.z = Math.PI / 2; w.position.y = 0.52; } box(x + s * 1.21, 1.5, z, 0.03, 0.28, 7.4, MATS.cnSheet); } box(x, 2.9, z + 4.6, 1.8, 0.2, 0.4, warm); solid(x - 1.25, z - 3.9, x + 1.25, z + 5.7, 2.8); }
  addCar(128, 72, 1.3); addSandbags(104, 77, 107.4, 77.6); addSandbags(118.6, 77, 122, 77.6); cratesAt([[94, 60, 1.2], [94, 61.3, 1], [132, 66, 1.2], [96, 78, 1.1]]); lamp(107, 78.6); lamp(119, 78.6); lamp(93.4, 70);
  for (const s of [107.3, 118.7]) { cyl(s, 0, 84, 0.9, 0.8, 7.4, MATS.cnStone, 20); cyl(s, 7.4, 84, 1, 0.1, 1.6, MATS.euSlate, 20); } addBlock(108, 81, 118, 87, 1.3, 'wall', 5.1, { ao: false }); sign(113, 5.75, 80.9, Math.PI, '北門　城北空地', 'NORDFELD ▲', 5.4, '#2c2620');

  // ===== 城北空地:草地、降落圈、矮籬笆 (直升機四周沒有牆) =====
  flat(111, 206, 330, 236, MATS.ylGrassy, 0.006, 5); flat(113, 100, 7, 24, MATS.ylSoil, 0.012, 4); flat(111, 114, 20, 20, MATS.ylSoil, 0.013, 4);
  { const r = new THREE.Mesh(new THREE.RingGeometry(6.4, 6.9, 48), MATS.cnSheet); r.rotation.x = -Math.PI / 2; r.position.set(111, 0.03, 114); DECOR.add(r); }
  const [fx1, fz1, fx2, fz2] = CN_FIELD, rail = (x1, z1, x2, z2) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.round(L / 3), al = Math.abs(x2 - x1) > 1; for (let i = 0; i <= n; i++) box(x1 + (x2 - x1) * i / n, 0.5, z1 + (z2 - z1) * i / n, 0.13, 1, 0.13, MATS.ylWood); for (const y of [0.5, 0.88]) box((x1 + x2) / 2, y, (z1 + z2) / 2, al ? L : 0.06, 0.1, al ? 0.06 : L, MATS.ylWood); };
  rail(fx1 - 0.2, fz1 + 0.5, fx1 - 0.2, fz2); rail(fx2 + 0.2, fz1 + 0.5, fx2 + 0.2, fz2); rail(fx1, fz2 + 0.2, fx2, fz2 + 0.2);
  for (let i = 0; i < 90; i++) { const x = srange(10, 215), z = srange(94, 235); if (x > 58 && x < 164 && z < 158) continue; foliTree(x, 0, z, srange(7, 12), srand() < 0.7 ? 'pine' : 'cypress'); }
  addCar(84, 98, 0.7); addCar(138, 96, 2.2); addSandbags(98, 106, 102, 106.6); addSandbags(121, 108, 121.6, 112); addSandbags(104, 125, 109, 125.6); cratesAt([[96, 118, 1.2], [97.3, 118, 1.1], [126, 121, 1.2], [90, 130, 1.1]]);
  for (const [x, z] of [[78, 130], [142, 132], [76, 108], [146, 116]]) { cyl(x, 0, z, 1.0, 1.0, 1.3, M('cnHay', { color: 0xa88f4e, roughness: 1 }), 18); solid(x - 0.8, z - 0.8, x + 0.8, z + 0.8, 1.3, 'dirt'); }
  flushBags();
}

// ---------------------------------------------------------------------
//  城門的門扇:軍卡靠近時自己打開,進城後在車後關上。教堂廣場的廣播站佈景沿用 campaign.js
// ---------------------------------------------------------------------
const cnGateK = () => { const C = ZM.cine; if (!C || !C.truckIn) return 0; const k = game.time - C.t0; return clamp((k - 0.15) / 1.1, 0, 1) * (1 - sst(0, 1, clamp((k - 3.2) / 1.5, 0, 1))); };
function canalScene() {
  campaignBuild(); const C = ZM.campaign, old = C.animate, g = campaignGroup(C.root, CN_GATE.x, 0, 63), wood = MATS.ylWood, iron = MATS.ylDark;
  const leaf = [-1, 1].map(s => { const L = campaignGroup(g, 0, 0, s * 4); for (let i = 0; i < 8; i++) lb(L, 0.16, 5.4, 0.47, wood, 0, 2.75, -s * (0.26 + i * 0.49)); for (const y of [0.6, 2.7, 4.8]) lb(L, 0.24, 0.2, 3.9, iron, 0, y, -s * 2); for (const y of [0.6, 2.7, 4.8]) for (let i = 0; i < 5; i++) lb(L, 0.3, 0.09, 0.09, iron, 0, y, -s * (0.4 + i * 0.8)); return [s, L]; });
  let was = 0;
  C.animate = t => { old(t); const k = cnGateK(); for (const [s, L] of leaf) L.rotation.y = s * k * 1.45; if ((k > 0.02) !== (was > 0.02) || (was === 1 && k < 1)) Snd.play('zDoor', { vol: 0.9, rate: 0.55, rev: 0.5 }); if (was > 0 && k === 0) { Snd.play('impMetal', { vol: 0.9, rate: 0.35, rev: 0.6 }); shake = Math.max(shake, 0.15); } was = k; };
}
// 進城的鏡頭:先在城外看著卡車開向城門,再切到城內迎著車頭
function cnCineCam(C, k) {
  const p = C.truck.position;
  if (k < 2.25) { camera.position.set(-95 + k * 1.6, 1.7 + k * 0.25, 68.6); C.look = C.look || new V3(-124, 2, 63); C.look.lerp(new V3(p.x, 1.9, p.z), 0.25); camera.lookAt(C.look); }
  else { camera.position.set(-49.4, 1.9 + (k - 2.25) * 0.15, 58.2); camera.lookAt(p.x - 2, 2, p.z); }
  return true;
}
