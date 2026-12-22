'use strict';
// ======================================================================
//  第十一章的機制:搭纜車 (cable)、洩洪 (flood)、雲頂纜車 (結尾)
//   ZM.cable  { ph, t0, bt } ph:0 停駛 1 升壓 2 等人上車 3 行駛中 4 已抵達壩頂
//   ZM.flood  { fl, n, full } fl:上次放水的時間  full:全開的時間
//  車廂的位置只由出發時間決定,每台電腦算出來都一樣;車上的人用相對於車廂的位置移動
// ======================================================================
const ZY_IN = [1.5, 2.45], ZY_BOARD = 60, ZY_CHARGE = 42, ZY_FLOOD = 90;
const zyPt = k => ZM.pts.find(p => p.kind === k);
const zyOn = () => CUR_MAP === 'yunling' && !!ZM.cable;
const zyFloodRun = () => !!ZM.flood && zxCurK() === 'flood' && !!ZM.finEnd && !ZM.flood.full;
const zyInCar = (a, u) => { const p = ylCarPos(u); return Math.abs(a.pos.x - p.x) < 1.95 && Math.abs(a.pos.z - p.z) < 2.95 && Math.abs(a.pos.y - p.y) < 1.2; };
const zyChannel = a => a.pos.x > YL_SPILL[0] - 0.6 && a.pos.x < YL_SPILL[1] + 0.6 && a.pos.z > -5 && a.pos.z < 11 && a.pos.y < YL_CH + 2.4 && a.pos.y > YL_CH - 3;
const zyRideU = t => ylCarU(clamp(t - ZM.cable.t0, 0, YL_RIDE));

// ---------- 聲音:水、鋼索 (都是濾過的雜訊與金屬共振,沒有電子音) ----------
SFX.yWater = [1, sr => { const a = sN(sr, 3.2, { type: 'lp', f0: 900, f1: 520, attack: 0.7, hold: 1.4, decay: 0.8 }); DSP.mix(a, sN(sr, 3.2, { type: 'bp', f0: 2300, q: 0.7, attack: 0.9, hold: 1.2, decay: 0.7 }), 0, 0.35); DSP.mix(a, sN(sr, 3.2, { type: 'lp', f0: 120, attack: 0.5, hold: 1.6, decay: 0.8 }), 0, 0.9); return DSP.fade(DSP.norm(a, 0.85), sr, 0.2); }];
SFX.yCreak = [3, sr => { const o = DSP.arr(sr, 1.2); for (let i = 0; i < 9; i++) DSP.mix(o, sM(sr, 0.16, [[rand(210, 260), 0.05, 1], [rand(520, 610), 0.03, 0.5], [rand(1150, 1300), 0.02, 0.2]]), (0.05 + i * rand(0.09, 0.12)) * sr, 0.35 + Math.random() * 0.5); DSP.mix(o, sN(sr, 1.0, { type: 'bp', f0: 420, f1: 300, q: 3, attack: 0.2, decay: 0.5 }), 0, 0.3); return DSP.norm(o, 0.7); }];

function zyClear() {
  let n = 0; for (const b of ZM.yBoxes || []) { const i = boxes.indexOf(b); if (i >= 0) { boxes.splice(i, 1); n++; } }
  if (n) buildCollisionGrid();
  for (const a of actors) a.zRide = false;
  ZM.yBoxes = []; ZM.cable = null; ZM.flood = null; ZM.yV = null; ZM.yNodes = null; ZM.yDoor = null; ZM.yGoal = null;
}
function zyBox(x1, y1, z1, x2, y2, z2) { const b = { min: { x: x1, y: y1, z: z1 }, max: { x: x2, y: y2, z: z2 }, mat: 'metal' }; boxes.push(b); ZM.yBoxes.push(b); buildCollisionGrid(); return b; }
function zyUnbox(b) { const i = boxes.indexOf(b); if (i >= 0) { boxes.splice(i, 1); buildCollisionGrid(); } }
// 這一段會用到的導航點:搭車前是山谷,搭上來之後是壩頂 (不然亂數大多抽到另一層)
function zyNodes() {
  if (!zyOn()) return null;
  const up = ZM.cable.ph >= 3 ? 1 : 0;
  if (!ZM.yNodes) { ZM.yNodes = [[], []]; for (const n of NAV.nodes) if (n.n.length) ZM.yNodes[ylUpper(n.z) ? 1 : 0].push(n); }
  return ZM.yNodes[up];
}
// 洩洪時屍群從壩頂西邊湧過來:壩頂很直,找得到遮蔽就躲著出現,找不到就從遠處的霧裡來
function zyHordeSpot() {
  if (!zyFloodRun()) return null;
  const N = zyNodes(), sv = zmSv().filter(zmUp);
  for (let k = 0; k < 60; k++) {
    const n = pick(N); if (n.x > 40 || n.x < (k < 40 ? -20 : -40) || n.z < -3 || n.z > 9) continue;
    if (k < 40 && sv.some(s => los(s.pos.x, s.pos.y + s.eyeH, s.pos.z, n.x, n.y + 1.5, n.z))) continue;
    if (k >= 40 && n.x > 0) continue;
    return { x: n.x, y: n.y, z: n.z };
  }
  return null;
}

// ---------------------------------------------------------------------
//  車廂模型:下半漆面、上半一整圈窗、車頂機件與吊臂
// ---------------------------------------------------------------------
function zyCarMesh(col, num) {
  const g = new THREE.Group(), body = ckPaint(col, 0.3, 0.42, 0.7), white = ckPaint(0xd9d6ca, 0.2, 0.5, 0.6), dark = ckBlack(), st = ckSteel();
  const gm = MATS.zyGlass || (MATS.zyGlass = new THREE.MeshStandardMaterial({ color: 0x9fb8bc, transparent: true, opacity: 0.16, roughness: 0.08, metalness: 0.4, side: THREE.DoubleSide, depthWrite: false }));
  const W = 1.95, L = 2.9, H = 2.75;
  lb(g, W * 2, 0.14, L * 2, dark, 0, -0.08, 0); lb(g, W * 2 - 0.16, 0.012, L * 2 - 0.16, MATS.zyFloor || (MATS.zyFloor = std({ color: 0x4c5150, roughness: 0.85, metalness: 0.2 })), 0, 0, 0);
  // 側牆:東側 (+x) 中間是 2 m 寬的門
  lb(g, 0.08, 0.95, L * 2, body, -W, 0.47, 0); lb(g, 0.08, 0.09, L * 2, white, -W, 0.98, 0);
  for (const s of [-1, 1]) { lb(g, 0.08, 0.95, L - 1.05, body, W, 0.47, s * (L + 1.05) / 2); lb(g, 0.08, 0.09, L - 1.05, white, W, 0.98, s * (L + 1.05) / 2); lb(g, W * 2, 0.95, 0.08, body, 0, 0.47, s * L); lb(g, W * 2, 0.09, 0.08, white, 0, 0.98, s * L); }
  for (const x of [-W, W]) for (const z of [-L, -1.05, 1.05, L]) lb(g, 0.09, H, 0.09, white, x, H / 2, z);
  for (const z of [-L, L]) lb(g, 0.07, H, 0.07, white, 0, H / 2, z);
  for (const x of [-W, W]) lb(g, 0.1, 0.34, L * 2, body, x, H - 0.17, 0); for (const z of [-L, L]) lb(g, W * 2, 0.34, 0.1, body, 0, H - 0.17, z);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, L * 2 + 0.2, 20, 1, false, -0.39, 0.78).rotateX(Math.PI / 2).rotateZ(0), white); roof.geometry.rotateZ(Math.PI); roof.scale.y = -1; roof.position.y = H - 5.2 + 0.36; roof.castShadow = true;
  lb(g, W * 2 + 0.14, 0.1, L * 2 + 0.14, white, 0, H + 0.04, 0); lb(g, 2.6, 0.16, L * 1.7, white, 0, H + 0.15, 0); lb(g, 0.9, 0.3, 1.8, dark, 0, H + 0.32, 0);
  // 長椅、扶手、頂燈
  for (const s of [-1, 1]) { lb(g, 1.3, 0.07, 0.44, MATS.wood, -1.05, 0.46, s * 2.58); lb(g, 1.2, 0.44, 0.05, dark, -1.05, 0.22, s * 2.4); }
  for (const x of [-0.8, 0.8]) ckRod(g, [x, 2.1, -L], [x, 2.1, L], 0.022, st); for (const z of [-1.5, 1.5]) ckRod(g, [0, 0, z], [0, H, z], 0.026, st);
  lb(g, 0.5, 0.05, 1.6, MATS.ylWarm, 0, H - 0.05, 0);
  // 吊臂 → 滑車
  for (const s of [-1, 1]) { ckRod(g, [0.12, H + 0.3, s * 1.1], [0.12, 5.6, s * 0.28], 0.09, MATS.ylGreen); } lb(g, 0.3, 0.3, 2.6, MATS.ylGreen, 0.12, 5.75, 0);
  for (const z of [-1.1, -0.4, 0.4, 1.1]) ckCyl(g, 0.24, 0.24, 0.14, 'x', st, 0, 6.08, z, 16);
  const n = rfPaint('zyNum' + num, 256, 128, c => { c.fillStyle = '#f2ead2'; c.font = '900 104px sans-serif'; c.textAlign = 'center'; c.fillText(num, 128, 100); }, false, { transparent: true, roughness: 0.6 });
  for (const [x, z, ry] of [[-W - 0.05, 1.9, -Math.PI / 2], [0.9, L + 0.05, 0], [-0.9, -L - 0.05, Math.PI]]) { const p = rfFace(g, x, 0.52, z, 0.9, 0.45, n); p.rotation.y = ry; }
  for (const s of [-1, 1]) for (const [w, h, d, x, y, z] of [[0.02, 1.4, L * 2, -W, 1.72, 0], [W * 2, 1.4, 0.02, 0, 1.72, s * L], [0.02, 1.4, L - 1.05, W, 1.72, s * (L + 1.05) / 2]]) if (s > 0 || d !== L * 2) lb(g, w, h, d, gm, x, y, z);
  const doors = []; const out = new THREE.Group(), m = ckMerge(g); out.add(m);
  for (const s of [-1, 1]) { const d = new THREE.Group(); lb(d, 0.07, 1.0, 1.02, body, 0, 0.5, 0); lb(d, 0.05, 1.42, 1.0, gm, 0, 1.72, 0); lb(d, 0.08, 0.08, 1.02, white, 0, 1.02, 0); lb(d, 0.08, 0.08, 1.02, white, 0, 2.4, 0); for (const q of [-0.48, 0.48]) lb(d, 0.08, 2.4, 0.06, white, 0, 1.2, q); d.position.set(W + 0.06, 0, s * 0.52); out.add(d); doors.push(d); }
  out.userData.doors = doors; out.userData.set = k => doors.forEach((d, i) => { d.position.z = (i ? 1 : -1) * (0.52 + 1.02 * k); });
  return out;
}

// ---------------------------------------------------------------------
//  水:一長條可以起伏的水面 (閘門 → 洩槽 → 壩面 → 溪谷)
// ---------------------------------------------------------------------
function zyWaterMat() {
  if (MATS.zyFoam) return MATS.zyFoam;
  return rfPaint('zyFoam', 512, 512, c => {
    c.fillStyle = '#6f8a86'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) { const x = srand() * 512, y = srand() * 512, h = 20 + srand() * 110; c.fillStyle = i % 3 ? '#e4ece655' : '#3f5f5c55'; for (const d of [0, -512]) c.fillRect(x, y + d, 1 + srand() * 4, h); }
    for (let i = 0; i < 700; i++) { c.fillStyle = '#f6faf4a0'; const x = srand() * 512, y = srand() * 512, r = 1 + srand() * 6; for (const d of [0, -512]) { c.beginPath(); c.arc(x, y + d, r, 0, TAU); c.fill(); } }
  }, false, { roughness: 0.35, metalness: 0.05 });
}
const ZY_ROWS = 34, ZY_PATH = 15 + Math.hypot(30, YL_CH - YL_RIV + 0.4);
function zyPathAt(s) { if (s < 15) return [YL_CH, -5 + s]; const k = (s - 15) / (ZY_PATH - 15); return [YL_CH + (YL_RIV - 0.4 - YL_CH) * k, 10 + 30 * k]; }
function zySheet(root) {
  const nx = 8, g = new THREE.PlaneGeometry(1, 1, nx, ZY_ROWS), U = g.attributes.uv;
  for (let r = 0; r <= ZY_ROWS; r++) for (let i = 0; i <= nx; i++) U.setXY(r * (nx + 1) + i, i / nx * 3, -r / ZY_ROWS * ZY_PATH / 7);
  const m = new THREE.Mesh(g, zyWaterMat()); m.frustumCulled = false; m.visible = false; m.receiveShadow = true; m.material.side = THREE.DoubleSide; root.add(m); return { m, nx };
}
// 在路徑 s 公尺處,時間 t 的水深 (0~1)
function zyAmount(s, t) {
  const F = ZM.flood; if (!F) return 0; let k = 0;
  if (F.fl) { const q = t - F.fl - YL_FLUSH.lead * 0.5 - s / 15; k = clamp(q / 0.5, 0, 1) * clamp(1 - (q - YL_FLUSH.dur) / 1.4, 0, 1); }
  if (F.full) k = Math.max(k, clamp((t - F.full - 0.7 - s / 15) / 1.2, 0, 1) * 2.1);
  return k;
}
function zySheetTick(S, t) {
  const F = ZM.flood, on = F && ((F.fl && t < F.fl + 14) || F.full); S.m.visible = !!on; if (!on) return;
  const P = S.m.geometry.attributes.position;
  for (let r = 0; r <= ZY_ROWS; r++) {
    const s = r / ZY_ROWS * ZY_PATH, [y, z] = zyPathAt(s), k = zyAmount(s, t);
    for (let i = 0; i <= S.nx; i++) P.setXYZ(r * (S.nx + 1) + i, 62.5 + 19 * i / S.nx, y + (k > 0.01 ? k * 1.15 + Math.sin(i * 1.7 + t * 9 + r) * 0.09 * k : -0.5), z + (s > 15 ? k * 0.6 : 0));
  }
  P.needsUpdate = true; if (!S.nt || t > S.nt) { S.nt = t + 0.12; S.m.geometry.computeVertexNormals(); }
  S.m.material.map.offset.y = t * 2.1 % 1;
  if (nearCam(new V3(72, YL_CH, 3), 130)) for (let i = 0; i < 3; i++) { const s = Math.random() * ZY_PATH * (i ? 1 : 0.35); if (zyAmount(s, t) > 0.3) { const [y, z] = zyPathAt(s); PS.soft.spawn(new V3(rand(63, 81), y + 1.5, z), new V3(rand(-1, 1), rand(1, 3.4), rand(3, 8)), [0.86, 0.9, 0.9], rand(0.7, 1.4), 1.1, 3.2, 0.4, 0.35, 0.6); } }
}

// ---------------------------------------------------------------------
//  場景 (每一章開局重建)
// ---------------------------------------------------------------------
function yunlingScene() {
  const root = campaignGroup(scene);
  for (const o of scene.children) if (o.isMesh && ((o.renderOrder === -2 && o.geometry && o.geometry.type === 'PlaneGeometry') || (o.renderOrder === -1 && o.material && o.material.blending === THREE.CustomBlending))) o.visible = false;
  zmMats();
  ZM.yBoxes = []; ZM.cable = { ph: 0, t0: 0, bt: 0 }; ZM.flood = { fl: 0, n: 0, full: 0, hit: new Set() };
  const V = ZM.yV = {};
  V.a = zyCarMesh(0xb2502a, '1'); V.b = zyCarMesh(0x2f6072, '2'); root.add(V.a, V.b);
  // 另一節車廂裡的人影:中途停電時會在正對面
  { const M = MATS.zyShade || (MATS.zyShade = std({ color: 0x14181a, roughness: 0.55, metalness: 0.1 })), K = MATS.zyVoid || (MATS.zyVoid = new THREE.MeshBasicMaterial({ color: 0x010202 })), f = new THREE.Group();   // 穿連帽雨衣的人
    const lathe = (pts, sx, sz) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 18), M); m.scale.set(sx, 1, sz); f.add(m); return m; };
    lathe([[0.3, 0.42], [0.29, 0.7], [0.26, 1.0], [0.25, 1.2], [0.24, 1.36], [0.19, 1.46], [0.1, 1.52], [0.07, 1.56]], 0.72, 1);
    lathe([[0.1, 1.46], [0.145, 1.55], [0.155, 1.66], [0.135, 1.76], [0.08, 1.83], [0.001, 1.86]], 1.05, 0.92).position.x = 0.02;
    { const v = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), K); v.scale.set(0.7, 1.2, 0.85); v.position.set(0.12, 1.66, 0); f.add(v); }
    const limb = (p, q, r1, r2) => { const A = new V3(...p), B = new V3(...q), m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, A.distanceTo(B), 10), M); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), B.sub(A).normalize()); f.add(m); };
    limb([0, 1.4, 0.21], [0.04, 1.08, 0.31], 0.075, 0.07); limb([0.04, 1.08, 0.31], [0.1, 0.82, 0.29], 0.07, 0.05); limb([0, 1.4, -0.21], [0.08, 1.12, -0.32], 0.075, 0.07); limb([0.08, 1.12, -0.32], [0.26, 1.2, -0.36], 0.07, 0.05);
    for (const s of [-1, 1]) { limb([0, 0.5, s * 0.1], [0, 0.06, s * 0.11], 0.085, 0.07); lb(f, 0.27, 0.09, 0.1, M, 0.05, 0.045, s * 0.11); } f.position.set(1.0, 0, 0.3); V.b.add(f); V.who = f;
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe0a0 })); l.position.set(1.28, 1.08, -0.06); V.b.add(l); V.lamp = l; }
  V.door = zyBox(YL_CAR.x + 1.95, 0, YL_CAR.z0 - 3, YL_CAR.x + 2.1, 2.4, YL_CAR.z0 + 3);
  // 閘門、水面、山谷裡的溪水、水庫
  V.gates = [65.35, 72, 78.65].map(x => { const g = new THREE.Group(); lb(g, 5.7, 3.7, 0.25, MATS.ylRed, 0, 0, 0); for (const y of [-1.4, -0.5, 0.4, 1.3]) lb(g, 5.7, 0.2, 0.42, MATS.ylDark, 0, y, 0.12); for (const q of [-2, 0, 2]) lb(g, 0.2, 3.6, 0.36, MATS.ylDark, q, 0, 0.1); for (const q of [-2.2, 2.2]) ckRod(g, [q, 1.8, 0], [q, 6.4, -1.6], 0.04, ckSteel()); g.position.set(x, YL_CH + 1.85, -4.5); root.add(g); return g; });
  V.sheet = zySheet(root);
  const wm = MATS.zyRiver || (MATS.zyRiver = std({ color: 0x4e6460, roughness: 0.12, metalness: 0.35, map: zyWaterMat().map.clone() })); wm.map.needsUpdate = true; wm.map.repeat.set(1, 1);
  V.river = new THREE.Mesh(new THREE.PlaneGeometry(360, 140), wm); { const u = V.river.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 30, u.getY(i) * 11); } V.river.rotation.x = -Math.PI / 2; V.river.position.set(8, YL_RIV - 0.12, 106); root.add(V.river);
  V.lake = scene.getObjectByName('ylLake');
  // 起點:軍卡煞停在坍方前面
  V.truck = zmMilTruck(); V.truck.rotation.y = Math.PI; root.add(V.truck);
  zxGunScene(root); zyEndCar(root);
  return { root, shade: 0.98, animate(t) { zySceneTick(t); } };
}
function zySceneTick(t) {
  const V = ZM.yV, C = ZM.cable, F = ZM.flood; if (!V || !C) return;
  { const Q = ZM.cine, u = Q && zmCine() ? clamp((t - Q.t0) / 3, 0, 1) : 1, e = 1 - (1 - u) * (1 - u); V.truck.position.set(152 - 6 * e, 0, 142.2); V.truck.rotation.z = u < 1 ? 0.015 * Math.sin(t * 17) * (1 - u) : 0;
    if (u < 1) { if (Math.random() < 0.5) PS.soft.spawn(new V3(V.truck.position.x + 4, 0.3, 142 + rand(-1, 1)), new V3(rand(0.5, 1.5), 0.4, rand(-0.5, 0.5)), [0.5, 0.47, 0.42], 1, 0.7, 2.4, 0.4, 0, 0.6); if (t > (V.ts || 0)) { V.ts = t + 0.9; Snd.play('zRotor', { pos: V.truck.position.clone(), vol: 0.9, rate: 0.36, range: 40, curve: 1 }); } } }
  // 車廂
  const u = C.ph === 3 ? zyRideU(t) : C.ph === 4 ? 1 : 0, k = C.ph === 3 ? t - C.t0 : 0, stop = C.ph === 3 && k > YL_STOP[0] && k < YL_STOP[1];
  V.a.position.copy(ylCarPos(u)); V.b.position.copy(ylCarPos(1 - u, YL_CAR.x2));
  // 外觀輕微搖晃:中途停電時晃得比較大
  const sw = C.ph === 3 ? 0.006 + (stop ? 0.016 * Math.exp(-(k - YL_STOP[0]) * 0.35) : 0) : 0; V.a.rotation.z = Math.sin(t * 1.7) * sw; V.b.rotation.z = Math.sin(t * 1.5 + 1) * sw;
  const op = C.ph === 2 ? 1 : C.ph === 4 ? clamp((t - C.t0 - YL_RIDE) / 1.2, 0, 1) : C.ph === 3 ? clamp(1 - k / 1.1, 0, 1) : 0; V.op = V.op == null ? op : V.op + clamp(op - V.op, -0.04, 0.04); V.a.userData.set(V.op); V.b.userData.set(0);
  V.who.visible = V.lamp.visible = C.ph < 4 && !(C.ph === 3 && k > YL_RIDE * 0.75);
  if (V.lamp.visible) { const q = t % 3.4; V.lamp.visible = C.ph === 0 && ZM.stage < 3 ? false : q < 0.35 || (q > 0.7 && q < 1.05) || (q > 2.0 && q < 2.35) || (q > 2.7 && q < 3.05); }
  if (C.ph === 1 || (C.ph === 3 && !stop)) if (t > (V.mt || 0)) { V.mt = t + 3.4; const p = C.ph === 3 ? V.a.position.clone().add(new V3(0, 6, 0)) : new V3(-108, 2, 108); Snd.play('metroRumble', { pos: p, vol: C.ph === 3 ? 0.5 : 0.95, range: C.ph === 3 ? 12 : 60, curve: 0.8, rate: C.ph === 3 ? 0.8 : 0.7, rev: 0.2 }); }
  if (C.ph === 3) zyRideFx(t, k);
  // 水
  const run = F && F.fl && t < F.fl + YL_FLUSH.lead + YL_FLUSH.dur, tgt = F && F.full ? 1 : run ? 0.55 : 0; V.gk = (V.gk || 0) + clamp(tgt - (V.gk || 0), -0.012, 0.02);
  for (const g of V.gates) g.position.y = YL_CH + 1.85 + V.gk * 3.4;
  zySheetTick(V.sheet, t);
  if ((run || (F && F.full)) && t > (V.ws || 0)) { V.ws = t + 1.9; Snd.play('yWater', { pos: new V3(72, YL_CH + 1, 6), vol: 1, range: F.full ? 130 : 60, curve: 0.7, rate: rand(0.85, 1.05), rev: 0.3 }); }
  const fk = F && F.full ? clamp((t - F.full - 4) / 16, 0, 1) : 0;
  V.river.position.y = YL_RIV - 0.12 + (F && F.fl ? 0.7 * zyAmount(ZY_PATH, t) : 0) * (1 - fk) + fk * 6.2; V.river.material.map.offset.y = t * 0.12 % 1;
  if (V.lake) V.lake.position.y = -2.4 * (F && F.full ? clamp((t - F.full) / 60, 0, 1) : 0);
}
// 行駛途中的事件:起步、停電、三聲敲擊、復電
function zyRideFx(t, k) {
  const V = ZM.yV, C = ZM.cable, S = C.ev || (C.ev = {}), at = (n, s, f) => { if (k >= s && !S[n]) { S[n] = 1; if (k < s + 3) f(); } }, me = player && player.zRide, p = V.a.position;
  at('go', 0.1, () => { Snd.play('zDoor', { pos: p.clone(), vol: 0.9, range: 30, rate: 1.1 }); if (me) shake = Math.max(shake, 0.18); });
  at('t1', 5, () => zmTalk([['江予', '下面整個村子都是牠們……廟埕、老街、茶園，全部。']]));
  at('stop', YL_STOP[0], () => { Snd.play('impMetal', { pos: p.clone().add(new V3(0, 5, 0)), vol: 1, range: 30, rate: 0.45, rev: 0.4 }); Snd.play('yCreak', { pos: p.clone().add(new V3(0, 4, 0)), vol: 1, range: 25 }); if (me) { shake = Math.max(shake, 0.4); HUD.center('', '停電了，纜車懸在半空中', 3, '#ffb06a'); } });
  for (let i = 0; i < 3; i++) at('kn' + i, YL_STOP[0] + 3 + i * 0.95, () => { Snd.play('impMetal', { pos: p.clone().add(new V3(0, 2.9, 0)), vol: 1, range: 14, rate: 0.62, rev: 0.15 }); if (me) shake = Math.max(shake, 0.07); });
  at('t2', YL_STOP[0] + 5.6, () => zmTalk([['江予', '……車頂上，敲了三下。看對面那節車廂，裡面有人。']]));
  at('back', YL_STOP[1], () => { Snd.play('impMetal', { pos: p.clone().add(new V3(0, 5, 0)), vol: 0.8, range: 25, rate: 0.6 }); if (me) shake = Math.max(shake, 0.2); zmTalk([['守壩人', '（廣播）「別怕。我幫你們把電接回來。」']]); });
  at('t3', YL_STOP[1] + 7, () => zmTalk([['江予', '剛剛是誰接的電？壩頂的電話，三天沒有人接了。']]));
  if (t > (V.ck || 0)) { V.ck = t + rand(3, 6); Snd.play('yCreak', { pos: p.clone().add(new V3(0, 5, 0)), vol: 0.45, range: 14, rate: rand(0.8, 1.1) }); }
}

// ---------------------------------------------------------------------
//  搭車的人:位置是車廂 + 相對位置 (moveActor 開頭會呼叫)
// ---------------------------------------------------------------------
function zyRideMove(a, dt) {
  const C = ZM.cable; if (!C || C.ph !== 3) { a.zRide = false; return false; }
  a.pos.x += a.vel.x * dt; a.pos.z += a.vel.z * dt; zyRideClamp(a); a.vel.y = 0; a.onGround = true; return true;
}
function zyRideClamp(a) {
  const t = game.time, u = zyRideU(t), p = ylCarPos(u), l = a.zRideP; if (l && a.zRideT !== t) a.pos.z += p.z - l; a.zRideP = p.z; a.zRideT = t;
  a.pos.x = clamp(a.pos.x, p.x - ZY_IN[0], p.x + ZY_IN[0]); a.pos.z = clamp(a.pos.z, p.z - ZY_IN[1], p.z + ZY_IN[1]); a.pos.y = p.y;
}
function zyBoardOpen() {       // 升壓完成:車門打開
  const C = ZM.cable; if (!C || C.ph >= 2) return; C.ph = 2; C.bt = game.time; if (ZM.yV) zyUnbox(ZM.yV.door);
  Snd.play('zDoor', { pos: new V3(YL_CAR.x + 2, 1.2, YL_CAR.z0), vol: 1, range: 40, rate: 1 });
}
function zyDepartFx(t0, ids) { // 主機與客人都跑
  const C = ZM.cable; if (!C || C.ph >= 3) return; if (C.ph < 2) zyBoardOpen();
  C.ph = 3; C.t0 = t0; C.ev = {}; ids.forEach((id, i) => { const a = actors[id]; if (!a) return; a.zRide = true; a.zRideP = null; if (!zyInCar(a, zyRideU(game.time))) a.pos.set(YL_CAR.x + (i % 2 ? 0.8 : -0.8), 0, YL_CAR.z0 - 1.8 + (i >> 1) * 1.2); if (a === player || !NET.client) a.vel.set(0, 0, 0); });
  HUD.center('纜車出發了!', '上升到壩頂要 ' + YL_RIDE + ' 秒 — 趁現在包紮、換彈', 4, '#9fe86a');
}
function zyArrive() {
  const C = ZM.cable; if (!C || C.ph >= 4) return; C.ph = 4; if (C.t0 + YL_RIDE > game.time) C.t0 = game.time - YL_RIDE;
  if (ZM.yV) zyUnbox(ZM.yV.door);
  for (const a of actors) if (a.zRide) { const p = ylCarPos(1); a.pos.y = YL_UP; a.pos.z = clamp(a.pos.z, p.z - ZY_IN[1], p.z + ZY_IN[1]); a.zRide = false; a.vel.set(0, 0, 0); a.onGround = true; if (a.isBot) { a.path = null; a.curGoal = null; } }
  Snd.play('zDoor', { pos: new V3(YL_CAR.x, YL_UP + 1, YL_CAR.z1), vol: 1, range: 30 });
  HUD.center('壩頂站', '沿著大壩往東走 · ' + zmNextTxt(ZM.stage), 5, '#a6f07a'); zmTalk([['江予', '壩頂就這一條路，兩邊都沒有地方躲。大家靠近一點。']]);
}

// ---------------------------------------------------------------------
//  洩洪
// ---------------------------------------------------------------------
const zyFlushIn = () => ZM.flood && ZM.flood.fl ? Math.max(0, ZM.flood.fl + YL_FLUSH.cd - game.time) : 0;
function zyLeverNear(p) { const P = zyFloodRun() && ZM.pts[ZM.stage]; return P && p.alive && !p.downed && Math.hypot(p.pos.x - P.ox, p.pos.z - P.oz) < 2.4 && Math.abs(p.pos.y - P.y) < 1.6 ? P : null; }
function zyUse(p) { if (NET.client) NET.send({ t: 'zyf' }); else zyFlush(p); }
function zyFlush(a) {
  if (!zyLeverNear(a) || zyFlushIn() > 0) return false;
  ZM.flood.by = a; ZM.flood.hit = new Set(); zyFlushFx(game.time); NET.ev({ t: 'zyf', t0: r2n(game.time), a: a.nid }); return true;
}
function zyFlushFx(t0, who) { ZM.flood.fl = t0; ZM.flood.n++; Snd.play('metroRumble', { pos: new V3(72, YL_CH + 2, -4), vol: 1, range: 90, curve: 0.8, rate: 0.8, rev: 0.4 }); HUD.hint('放水了 — 別站在溢洪道裡!', 2); }
function zyFullFx(t) {
  const F = ZM.flood; if (!F || F.full) return; F.full = t; shake = Math.max(shake, 0.5);
  zyBox(YL_SPILL[0], YL_CH, -4, YL_SPILL[1], YL_UP + 4, 10);
  Snd.play('metroRumble', { pos: new V3(72, YL_CH + 2, -4), vol: 1, range: 200, curve: 0.6, rate: 0.55, rev: 0.5 });
}
function zyWash(full) {        // 主機:站在水路裡的都被沖走
  const F = ZM.flood, by = F.by && F.by.alive ? F.by : null, dir = new V3(0, 0.15, 1);
  for (const a of actors) {
    if (!a.alive || F.hit.has(a) || !(zyChannel(a) || (full && ylUpper(a.pos.z) && a.pos.x < 87))) continue; F.hit.add(a);
    if (a.team === 'CT') { if (full) { if (a.zTur >= 0) zxGunLeave(a); killActor(a, null, '被洪水沖走'); F.lost.push(a.name); } else { applyDamage(a, null, 55, 'chest', '洪水', 1, dir); if (a.alive) { a.vel.x += a.pos.x > 72 ? 5 : -5; } } }
    else if (!full && (a.zkind === 'brute' || a.zMut)) { applyDamage(a, by, 900, 'chest', '洪水', 1, dir, true); a.stunT = game.time + 1.6; a.vel.set(0, 0, 4); }
    else { if (a.zPin) { a.zPin.zmPin = null; a.zPin = null; } killActor(a, by, '洪水', false, dir); }
  }
}
function zyFullHost(t) {
  const F = ZM.flood; F.hit = new Set(); F.lost = []; zyWash(true);
  const msg = F.lost.length ? F.lost.join('、') + ' 來不及離開溢洪道，被洪水沖走了…' : '';
  if (msg) { HUD.center('', msg, 5, '#ff7a5a'); NET.ev({ t: 'hi', s: msg, d: 5 }); }
  ZM.hordeLeft = 0; ZM.hordeT = t + 40;
  { const k = Math.ceil(zmN() / 4), P = ZM.pts[ZM.pts.length - 1], L = []; for (let i = 0; i < 2 * k; i++) L.push(['med'], ['ammo']); zmLoot(P, L, 2, 5); }
}

// ---------------------------------------------------------------------
//  任務階段 (zombie.js 呼叫)
// ---------------------------------------------------------------------
function zyAdvance(N, t) {
  if (!zyOn()) return;
  { const k = Math.ceil(zmN() / 4), R = (n, x) => Array.from({ length: n }, () => x); if (N.kind === 'fuse') zmLoot(zyPt('cable'), [...R(2 * k, ['med']), ...R(2 * k, ['ammo'])], 1.5, 5); if (N.kind === 'key' && ZM.stage > 4) zmLoot(zyPt('sync'), [...R(2 * k, ['med']), ...R(k, ['ammo'])], 2, 5); if (N.kind === 'sync') zmLoot(zyPt('flood'), [...R(3 * k, ['med']), ...R(2 * k, ['ammo']), ['nade', 'he']], 2, 6); }
  if (N.kind === 'cable') { ZM.finT0 = t; ZM.finEnd = t + ZY_CHARGE; ZM.hordeT = t + 3; ZM.hordeLeft += Math.round(zmD().horde * 0.4); ZM.hordeSpot = null; }
  if (N.kind === 'flood') { ZM.finT0 = t; ZM.finEnd = t + ZY_FLOOD; ZM.hordeT = t + 2; ZM.hordeLeft += Math.round(zmD().horde * 0.9); ZM.hordeSpot = null; }
}
function zyStageFx(P, fin, S) {
  if (P.kind === 'cable') { ZM.finEnd = fin; ZM.finT0 = game.time; if (ZM.cable) ZM.cable.ph = Math.max(ZM.cable.ph, 1); HUD.center(S.on[0], S.on[1].replace('{s}', Math.round(fin - game.time)), 5, '#ff8a5a'); }
  else if (P.kind === 'flood') { ZM.finEnd = fin; ZM.finT0 = game.time; HUD.center('洩洪閘正在開啟!', `${Math.round(fin - game.time)} 秒後全開 — 屍群沿著壩頂衝過來了!等牠們走進溢洪道，在拉桿旁按 E 先放一股水沖走牠們`, 7, '#ff6a4a'); }
  else return false;
  Snd.play('zScream', { vol: 0.8, rev: 0.5 }); return true;
}
function zyAlarmOff(P) { if (P.kind === 'cable') zyBoardOpen(); if (P.kind === 'flood') { zyFullFx(game.time); if (!NET.client) zyFullHost(game.time); } }

function zyHost(dt) {
  const C = ZM.cable, F = ZM.flood, t = game.time; if (!C) return;
  // 掉到壩體外面的:人拉回來,殭屍收掉
  if (t > (C.vt || 0)) { C.vt = t + 0.5; for (const a of actors) if (a.alive && !a.zRide && ylUpper(a.pos.z) && a.pos.y < 14 && C.ph >= 3) { if (a.team !== 'CT') zmRecycle(a); else { const n = nearestNode(a.pos.x, a.pos.z, YL_UP); if (n) { a.pos.set(n.x, n.y, n.z); a.vel.set(0, 0, 0); a.tp = (a.tp | 0) + 1; } } } }
  if (C.ph === 2) {
    ZM.hordeLeft = 0; ZM.hordeT = Math.max(ZM.hordeT, t + 12);     // 車門開了:不再增援,清掉眼前的就能上車
    const al = zmSv().filter(s => s.alive && !s.zCaged), inn = al.filter(s => zyInCar(s, 0)), st = inn.filter(zmStanding);
    if (st.length && (inn.length === al.length || t > C.bt + ZY_BOARD)) zyDepart(al);
  }
  if (C.ph === 3) {
    const k = t - C.t0;
    if (k > 9 && !C.cleared) { C.cleared = 1; for (const z of actors) if (z.zkind && z.alive) { if (z.zPin) { z.zPin.zmPin = null; z.zPin = null; } zmRecycle(z); } }
    if (k > 8 && t > (C.rv || 0)) { C.rv = t + 2.5; const d = zmSv().find(s => s.alive && s.downed), h = zmSv().find(s => zmStanding(s)); if (d && h) brRevive(d, h); }
  }
  if (F && F.fl && !F.full && t > F.fl + YL_FLUSH.lead && t < F.fl + YL_FLUSH.lead + YL_FLUSH.dur) zyWash(false);
}
function zyDepart(al) {
  const t = game.time;
  for (const c of ZM.cages || []) if (!c.open) { const w = c.who; zmCageOpenFx(c); NET.ev({ t: 'zco', i: c.i, s: w ? w.name + ' 趕上了纜車!' : '' }); if (w && w.alive && !al.includes(w)) al.push(w); }
  for (const s of al) { if (s.zmPin) { s.zmPin.zPin = null; NET.ev({ t: 'zpn', z: s.zmPin.nid, s: -1 }); s.zmPin = null; } if (s.zCan) s.zCan = null; if (!zyInCar(s, 0)) s.tp = (s.tp | 0) + 1; s.path = null; s.curGoal = null; }
  ZM.hordeLeft = 0; ZM.hordeSpot = null; ZM.hordeT = t + YL_RIDE + 9;
  for (const k in ZM.spT) if (ZM.spT[k] < 1e8) ZM.spT[k] = Math.max(ZM.spT[k], t + YL_RIDE + rand(10, 25));
  const ids = al.map(s => s.nid); zyDepartFx(t, ids); NET.ev({ t: 'zyd', t0: r2n(t), r: ids });
}
// 每一格 (主機 + 客人)
function zyVis() {
  const C = ZM.cable; if (!C) return;
  if (C.ph === 3) { if (game.time >= C.t0 + YL_RIDE) zyArrive(); else for (const a of actors) if (a.zRide) { if (!a.alive) a.zRide = false; else { zyRideClamp(a); if (a.model && a !== player) a.model.position.copy(a.pos); } } }
}
function zyDirector(t) {
  if (zyFloodRun() && !ZM.hordeOn && t > (ZM.zxWave || 0) && t > ZM.finT0 + 6) { ZM.zxWave = t + rand(15, 19); ZM.hordeLeft += Math.round(zmD().horde * 0.7); ZM.hordeSpot = null; ZM.hordeT = Math.min(ZM.hordeT, t + 0.5); }
}

// ---------------------------------------------------------------------
//  電腦隊友
// ---------------------------------------------------------------------
const ZY_POSTS = [[90.8, 6.6], [90.8, 0.2], [93, 11.6], [94, 3], [97, 6.6], [99, 0], [96, 10], [101, 5]];
const ZY_DOCK = [[-125.4, 107], [-125.4, 111], [-123.6, 109], [-123.6, 112.6], [-121.8, 107.4], [-121.8, 110.6], [-125.6, 104.6], [-120, 109]];
function zyBotThink(b) {
  const C = ZM.cable, t = game.time; if (!C || b.downed || b.zmPin) return false;
  const go = (x, z, key, r) => { if (Math.hypot(b.pos.x - x, b.pos.z - z) < r) { b.curGoal = null; b.path = null; return true; } if (!b.curGoal || b.curGoal.zy !== key || (!b.path && t > (b.zyRe || 0))) { b.zyRe = t + 1.2; b.curGoal = { p: [x, z], zy: key, zxRun: 1 }; setBotGoal(b, x, z); } return false; };
  const i = zmSv().indexOf(b);
  if (C.ph === 3) { b.curGoal = null; b.path = null; b.holdUntil = t + 1; b.holdYaw = i % 2 ? Math.PI / 2 : -Math.PI / 2; return true; }
  if (C.ph === 2) {
    if (b.curGoal && b.curGoal.revive) return false;
    if (zmSv().some(s => s !== b && s.alive && s.downed && !zyInCar(s, 0)) && t < C.bt + ZY_BOARD - 12) return false;   // 先救人再上車
    if (go(YL_CAR.x - 0.9 + (i % 2) * 1.5, YL_CAR.z0 - 1.6 + (i >> 1) % 4 * 1.05, 'car', 0.9)) { b.holdUntil = t + 1; b.holdYaw = -Math.PI / 2; }
    return true;
  }
  if (C.ph === 1 && ZM.finEnd) {      // 升壓:背靠車廂守月台
    if (b.curGoal && b.curGoal.revive) return false; if (zmSv().some(s => s !== b && s.alive && s.downed && !s.revivedBy)) return false;
    const q = ZY_DOCK[i % ZY_DOCK.length]; if (go(q[0], q[1], 'dock', 1.2)) b.holdUntil = t + 0.7; return true;
  }
  if (zyFloodRun()) {
    if (b.zTur >= 0) return false; if (b.curGoal && b.curGoal.revive) return false;
    const P = ZM.pts[ZM.stage], st = zmSv().filter(s => zmStanding(s) && !(s.zTur >= 0)), man = st.some(s => !s.isBot && Math.hypot(s.pos.x - P.ox, s.pos.z - P.oz) < 5);
    const op = man ? null : st.filter(s => s.isBot).sort((p, q) => Math.hypot(p.pos.x - P.ox, p.pos.z - P.oz) - Math.hypot(q.pos.x - P.ox, q.pos.z - P.oz))[0];
    if (op === b) {
      if (zyLeverNear(b)) { b.curGoal = null; b.path = null; b.holdUntil = t + 0.8; b.holdYaw = Math.PI / 2; if (zyFlushIn() <= 0) { let n = 0; for (const z of actors) if (z.zkind && z.alive && zyChannel(z)) n++; if (n >= 3 || (n && t > ZM.flood.fl + 32)) { if (!zmSv().some(s => s.alive && zyChannel(s))) zyFlush(b); } } return true; }
      go(P.ox + 1.2, P.oz + 1, 'lever', 0.8); return true;
    }
    const q = ZY_POSTS[i % ZY_POSTS.length]; if (go(q[0], q[1], 'post', 1.3)) { b.holdUntil = t + 0.7; b.holdYaw = Math.PI / 2; } return true;
  }
  if (b.zTur >= 0 && ZM.flood && ZM.flood.full) zxGunLeave(b);
  if (b.curGoal && b.curGoal.zy) { b.curGoal = null; b.path = null; }
  return false;
}

// ---------------------------------------------------------------------
//  HUD、連線
// ---------------------------------------------------------------------
function zyHudTop(top) {
  const C = ZM.cable, F = ZM.flood, t = game.time; if (!C) return top;
  if (C.ph === 1 && ZM.finEnd) return `<b style="color:#ff8a5a">纜車升壓中 ${Math.max(0, Math.ceil(ZM.finEnd - t))} 秒 — 守住月台!</b>`;
  if (C.ph === 2) { const al = zmSv().filter(s => s.alive && !s.zCaged), n = al.filter(s => zyInCar(s, 0)).length; return `<b style="color:#9fe86a">車門開了，快進車廂!(${n}/${al.length})</b> · 到齊就發車，最晚 ${Math.max(0, Math.ceil(C.bt + ZY_BOARD - t))} 秒後`; }
  if (C.ph === 3) { const k = t - C.t0; return k > YL_STOP[0] && k < YL_STOP[1] ? '<b style="color:#ffb06a">停電了 — 纜車懸在半空中…</b>' : `<b style="color:#ffd27a">纜車上升中</b> · 還有 ${Math.max(0, Math.ceil(YL_RIDE - k))} 秒到壩頂`; }
  if (zyFloodRun()) { const s = Math.max(0, Math.ceil(ZM.finEnd - t)), q = Math.ceil(zyFlushIn()); return `<b style="color:${s < 30 ? '#ff5a3a' : '#ff8a5a'}">洩洪閘 ${s} 秒後全開 — ${s < 30 ? '不要待在溢洪道和西側!' : '守住東岸!'}</b> · ` + (q > 0 ? `放水蓄壓 ${q} 秒` : '<b style="color:#7ad8ff">可以放水 (閘控室拉桿按 E)</b>'); }
  return top;
}
function zyHudBits(p, bits) {
  if (zyLeverNear(p)) { const q = Math.ceil(zyFlushIn()); bits.push(q > 0 ? `放水蓄壓中 ${q} 秒` : '<b style="color:#7ad8ff">按 E 放水，沖走溢洪道裡的屍群</b>'); }
  if (zyFloodRun() && (zyChannel(p) || p.pos.x < 87)) bits.push('<b style="color:#ff6a4a">危險!回到東岸</b>');
}
const zyNet = () => { const C = ZM.cable, F = ZM.flood; return C ? [C.ph, r2n(C.ph === 2 ? C.bt : C.t0), actors.filter(a => a.zRide).map(a => a.nid), r2n(F.fl), F.full ? r2n(F.full) : 0] : 0; };
function zyFromNet(X) {
  const C = ZM.cable, F = ZM.flood; if (!X || !C) return;
  if (X[0] === 1 && C.ph < 1) C.ph = 1; if (X[0] === 2) { if (C.ph < 2) zyBoardOpen(); C.bt = X[1]; }
  if (X[0] === 3 && C.ph < 3) zyDepartFx(X[1], X[2]); if (X[0] === 4 && C.ph < 4) { C.t0 = X[1]; zyArrive(); }
  if (X[3] > F.fl + 0.5) zyFlushFx(X[3]); if (X[4] && !F.full) zyFullFx(X[4]);
}
function zyNetEv(d) {
  if (d.t === 'zyd') { zyDepartFx(d.t0, d.r); return true; }
  if (d.t === 'zyf') { if (ZM.flood && d.t0 > ZM.flood.fl + 0.5) zyFlushFx(d.t0); return true; }
  return false;
}

// ---------------------------------------------------------------------
//  結尾:雲頂纜車 (用卡車撤離的流程,車廂沿著鋼索往山上開)
// ---------------------------------------------------------------------
function zyEndCar(root) { const g = zyCarMesh(0x8c2f26, '3'); g.rotation.y = Math.PI / 2; root.add(g); ZM.truck = g; ZM.truckOff = YL_END_Z; ZM.truckVis = null; }
function zyEndTick() {
  const P = ZM.pts[ZM.pts.length - 1], g = ZM.truck, t = game.time, run = ZM.stage >= ZM.pts.length - 1; let q = 0;
  if (ZM.outro) { const u = Math.max(0, t - ZM.outro.t0 - 0.9); q = u * u * 1.5; }
  g.visible = true; g.position.set(P.x + q, YL_UP + 0.04 + Math.max(0, q - 8) * 0.62, P.z + YL_END_Z); g.rotation.x = Math.sin(t * 1.6) * (ZM.outro ? 0.012 : 0.003);
  const op = ZM.heli && !(ZM.outro && t > ZM.outro.t0 + 0.3) ? 1 : 0; g.userData.op = (g.userData.op || 0) + clamp(op - (g.userData.op || 0), -0.04, 0.04); g.userData.set(g.userData.op);
  if (run && t > (ZM.truckSnd || 0)) { ZM.truckSnd = t + 3.4; Snd.play('metroRumble', { pos: g.position.clone().add(new V3(6, 5, 0)), vol: 0.8, range: 45, curve: 0.9, rate: ZM.outro ? 0.95 : 0.75, rev: 0.2 }); }
}
