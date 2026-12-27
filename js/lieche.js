'use strict';
// ======================================================================
//  第十八章的地圖:行駛中的補給列車 (zmOnly)
//   列車在世界座標裡不動,動的是外面的沙漠 (shiche.js)。車尾在 x = 0,車頭在 +x
//   平車 → 三等客車 ×2 → 餐車 → 臥鋪車 ↗ 車頂 (貨車、水罐車) ↘ 行李車 → 發電車 → 客車 (第七號水井站) → 醫療車 ↗ 車頂 (上鎖的客車、貨車) ↘ 組員車 → 車頭
//  每一節用同一個函式畫模型、放碰撞盒 (rlCar),所以兩邊永遠對得上
// ======================================================================
const RL_F = 1.3, RL_C = 4.1, RL_R = 4.3, RL_W = 2.55, RL_O = 2.7, RL_GAP = 2;   // 地板、天花板、車頂的高度;車內、車外的半寬;車廂間距
// 種類、長度、走道:in 車內 / top 走車頂、後門 z、前門 z (null = 沒有門)
const RL_DEF = [['flat', 14, 'in', null, 0], ['coachA', 24, 'in', 0, 1], ['coachB', 24, 'in', 1, -1], ['diner', 24, 'in', -1, 1], ['sleep', 26, 'in', 1, null], ['box', 20, 'top'], ['tank', 18, 'top'], ['bag', 26, 'in', null, -1],
  ['gen', 24, 'in', -1, 1], ['coachC', 24, 'in', 1, -1], ['med', 26, 'in', -1, null], ['seal', 24, 'top'], ['box2', 20, 'top'], ['crew', 26, 'in', null, 1], ['loco', 24, 'in', 1, null]];
const RL_CAR = (() => { let x = 0; return RL_DEF.map(([k, len, lv, rd, fd], i) => { const c = { i, k, x1: x, x2: x + len, top: lv === 'top', rd, fd }; x += len + RL_GAP; return c; }); })();
const rlC = k => RL_CAR.find(c => c.k === k), RL_LEN = RL_CAR[RL_CAR.length - 1].x2;
// 樓梯 [起步的 x, 方向]:9 階到車頂
const RL_ST = [[rlC('sleep').x2 - 5.25, 1], [rlC('bag').x1 + 5.25, -1], [rlC('med').x2 - 5.25, 1], [rlC('crew').x1 + 5.25, -1]];
const RL_TOP = [[rlC('sleep').x2 - 1.25, rlC('bag').x1 + 1.25], [rlC('med').x2 - 1.25, rlC('crew').x1 + 1.25]];
const rlStep = (x, z) => { if (Math.abs(z) < 1.3) for (const [a, d] of RL_ST) { const u = (x - a) * d; if (u >= 0 && u < 4) return RL_F + (Math.floor(u / 0.5) + 1) * (RL_R - RL_F) / 9; } return 0; };
const rlTopX = x => RL_TOP.some(r => x >= r[0] && x <= r[1]);
const rlBase = (x, z) => rlStep(x, z) || (Math.abs(z) < 2.8 && rlTopX(x) ? RL_R : RL_F);
const RL_ST0 = { x1: rlC('coachC').x1 - 12, x2: rlC('coachC').x2 + 12, z2: 24, cx: (rlC('coachC').x1 + rlC('coachC').x2) / 2 };   // 第七號水井站
const RL_RD = { x: RL_ST0.cx + 4, w: 9.4, z2: 64, bus: 44 };   // 站門外的公路:中心 x、半寬、盡頭、翻倒的公車
const RL_SD = [rlC('coachC').x1 + 5, rlC('coachC').x1 + 17];                                                             // 客車側門的中心 (開向月台)
const rlOff = (k, d) => (d < 0 ? rlC(k).x2 : rlC(k).x1) + d;
// 走到這裡之前,至少要完成第幾個目標
function rlNeed(x, z) {
  if (z > 24.3) return 7; if (z > 2.8) return 6; if (x > rlC('loco').x1 - 1) return 11; if (x > RL_ST[2][0] - 0.4) return 10; if (x > rlC('med').x1 - 1) return 9; if (x > rlC('coachC').x1 - 1) return 5; if (x > RL_ST[0][0] - 0.4) return 3; if (x > rlC('sleep').x1 - 1) return 2; return 0;
}
const rlDead = (C, x) => (C.i * 7 + Math.round((x - C.x1) / 5) * 5) % 3 === 0;   // 壞掉的燈管
const RLX = { doors: [], stn: [], gate: [], win: {}, seat: {} };   // win 可以爬進來的窗、seat 坐得到人的椅子 (蓋車廂時記下來)

{
  const c = rlC, E = c('crew');
  MAPDEFS.lieche = {
    name: '末班列車', sub: '開往沙漠的補給列車', zmOnly: true, navStep: 1, navBase: (x, z) => rlBase(x, z),
    walk: [[0, -3, RL_LEN, 3], [RL_ST0.x1, 3, RL_ST0.x2, RL_ST0.z2], [RL_RD.x - 9, RL_ST0.z2, RL_RD.x + 9, RL_RD.z2]],
    layout: { x0: -40, z0: -44, w: RL_LEN + 80, h: 126, sx: [0, 80, 160, 240, 320], sz: [-3, 3] },
    bounds: { minX: -36, maxX: RL_LEN + 36, minZ: -40, maxZ: 78 },
    blockH: () => { BLOCK_Y = -60; return 0.05; },
    sites: { A: { x1: 20, z1: -3, x2: 60, z2: 3, plant: [40, 0] }, B: { x1: c('gen').x1, z1: -3, x2: c('gen').x2, z2: 3, plant: [c('gen').x1 + 12, 0] } },
    spawn: { T: { x: 5, z: 0 }, CT: { x: E.x1 + 12, z: 0 } }, hostages: [], hostageRoom: [5, 0], rescue: { x: 5, z: 0, r: 8 },
    pts: { tsp: [5, 0], ctsp: [E.x1 + 12, 0], A: [40, 0], B: [c('gen').x1 + 12, 0] },
    zmRoute: [[5, 0], [c('coachB').x1 + 12, 0], [c('diner').x1 + 14, -1], [c('sleep').x2 - 7, 1], [c('bag').x1 + 15, 0], [c('gen').x1 + 12, 0], [RL_ST0.cx, 12], [RL_ST0.cx + 4, 21], [RL_RD.x + 2, 57], [c('coachC').x2 - 2, 0], [c('med').x1 + 14, 0], [E.x1 + 12, 0], [c('loco').x2 - 4, 1]],
    zmTruck: { E: [E.x2 - 5, 0] },
    zmSpot: { key: [[c('diner').x1 + 14, 1.55], [RL_ST0.cx + 4, 23], [c('coachC').x2 - 1.2, 1.7], [c('med').x1 + 14, -1.9], [c('loco').x2 - 2.6, 1.6]], truck: [E.x2 - 1.1, -0.9] },
    zmCoop: { duo: [[c('sleep').x2 - 6.4, 2], [c('sleep').x1 + 11.6, -1]], sync: [[c('gen').x1 + 5, 1], [c('gen').x1 + 12, -1], [c('gen').x1 + 19, 1]] },
    zmCoopTxt: {
      duo: { title: '車頂的逃生口', hint: '逃生口的鋼板有兩台手搖捲揚機：一台在樓梯口，一台在最後一間臥鋪裡。各站一個人按 E，一起撐 6 秒。', tag: ['樓梯口捲揚機', '臥鋪裡的捲揚機'], use: '搖動捲揚機', need: 6 },
      sync: { title: '重新啟動發電機', hint: '三台柴油發電機都熄火了。每一台都要有人按 E 顧著，累積 20 秒，車門的電磁鎖才會有電。', tag: ['一號發電機', '二號發電機', '三號發電機'], use: '啟動發電機並顧著' },
    },
    zmGates: [
      { r: [c('sleep').x1 - 0.02, 0.2, c('sleep').x1 + 0.2, 1.8, 2.2], y: RL_F, at: 2, mat: 'rlDoor' }, { r: [RL_ST[0][0] - 0.5, -1.3, RL_ST[0][0] - 0.3, 1.3, 2.75], y: RL_F, at: 3, mat: 'rlDoor' }, { r: [c('coachC').x1 - 0.02, 0.2, c('coachC').x1 + 0.2, 1.8, 2.2], y: RL_F, at: 5, mat: 'rlDoor' },
      { r: [c('med').x1 - 0.02, -1.8, c('med').x1 + 0.2, -0.2, 2.2], y: RL_F, at: 9, mat: 'rlDoor' }, { r: [RL_ST[2][0] - 0.5, -1.3, RL_ST[2][0] - 0.3, 1.3, 2.75], y: RL_F, at: 10, mat: 'rlDoor' }, { r: [c('loco').x1 - 0.02, 0.2, c('loco').x1 + 0.2, 1.8, 2.2], y: RL_F, at: 11, mat: 'rlDoor' },
    ],
    zmSpawnBlock: n => rlSpawnBlock(n), zmLocked: () => false, zmBarrels: [],
    zmCinePan: [[RL_LEN + 30, 5, 24], [RL_LEN * 0.55, 9.5, 25], [24, 3, 0], [RL_LEN - 14, 2.4, 0]],
    noDecor: () => true, noWallDecal: () => true, noCity: true, noMount: true, haze: 0.12,
    theme: { tex: { wall: 'wall_plaster', wall2: 'wall_brick', ground: 'ground_sand', concrete: 'concrete', crate: 'crate', container: 'container' }, albedo: { wall: 0.4, wall2: 0.36, concrete: 0.38, ground: 0.3 },
      sun: 0x9db6e4, sunI: 1.15, hemi: [0x6d84aa, 0x3c3a3c, 0.42], fog: 0x151c28, fogD: 0.0088, sunDir: [-0.42, 0.46, 0.5],
      sky: { zen: [0.02, 0.034, 0.07], hor: [0.16, 0.19, 0.26], gnd: [0.05, 0.055, 0.075], glow: [0.62, 0.74, 1], glowI: 0.5, cld: [0.05, 0.065, 0.1], cldLit: [0.34, 0.41, 0.55], cldK: 0.8 } },
    build: buildLieche,
  };
}

// ---------------------------------------------------------------------
//  材質
// ---------------------------------------------------------------------
function rlMats() {
  zmMats(); const M = MATS; if (M.rlFloor) return M;
  const spot = (c, n, cols, r = 20, W = 256, H = 256) => { for (let i = 0; i < n; i++) { const x = srand() * W, y = srand() * H, q = 2 + srand() * r, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, cols[i % cols.length]); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); } };
  M.rlFloor = rfPaint('rlFloorP', 256, 256, c => { c.fillStyle = '#4c4a42'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) & 1) { c.fillStyle = '#3a3c3a'; c.fillRect(x * 64, y * 64, 64, 64); } spot(c, 90, ['rgba(20,14,8,.5)', 'rgba(110,96,70,.22)'], 40); for (let i = 0; i < 260; i++) { c.fillStyle = '#c8c0a812'; c.fillRect(srand() * 256, srand() * 256, 8 + srand() * 40, 1); } }, false, { roughness: 0.62 });
  M.rlPanel = rfPaint('rlPanelP', 256, 256, c => { c.fillStyle = '#6f6c5a'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#4d5a50'; c.fillRect(0, 150, 256, 106); c.fillStyle = '#c8a85060'; c.fillRect(0, 146, 256, 5); for (let x = 0; x < 256; x += 64) { c.fillStyle = '#00000050'; c.fillRect(x, 0, 2, 256); } spot(c, 44, ['rgba(40,28,14,.13)', 'rgba(160,150,120,.1)'], 60); for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(50,34,18,.28)'; c.fillRect(srand() * 256, srand() * 120, 1 + srand() * 3, 20 + srand() * 90); } }, false, { roughness: 0.7 });
  M.rlCeil = rfPaint('rlCeilP', 128, 128, c => { c.fillStyle = '#7a786c'; c.fillRect(0, 0, 128, 128); spot(c, 40, ['rgba(60,40,16,.16)'], 40, 128, 128); c.fillStyle = '#00000045'; for (let y = 0; y < 128; y += 32) c.fillRect(0, y, 128, 2); }, false, { roughness: 0.9 });
  M.rlWood = rfPaint('rlWoodP', 256, 256, c => { c.fillStyle = '#5a4028'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 420; i++) { c.fillStyle = ['#7a583840', '#2c1c1060', '#96704a30'][i % 3]; c.fillRect(srand() * 256, srand() * 256, 30 + srand() * 170, 1 + srand() * 3); } for (let y = 0; y < 256; y += 43) { c.fillStyle = '#1a100870'; c.fillRect(0, y, 256, 2); } }, false, { roughness: 0.86 });
  M.rlRoof = rfPaint('rlRoofP', 256, 256, c => { c.fillStyle = '#5b5f60'; c.fillRect(0, 0, 256, 256); for (let x = 0; x < 256; x += 32) { c.fillStyle = '#2a2d2e'; c.fillRect(x, 0, 3, 256); c.fillStyle = '#7c8182'; c.fillRect(x + 3, 0, 2, 256); } spot(c, 90, ['rgba(120,92,56,.45)', 'rgba(70,36,18,.45)'], 30); }, false, { roughness: 0.66, metalness: 0.35 });
  M.rlRust = rfPaint('rlRustP', 256, 256, c => { c.fillStyle = '#6a4030'; c.fillRect(0, 0, 256, 256); for (let x = 0; x < 256; x += 32) { c.fillStyle = '#3a2018'; c.fillRect(x, 0, 5, 256); c.fillStyle = '#84543e'; c.fillRect(x + 5, 0, 3, 256); } spot(c, 130, ['rgba(38,18,10,.6)', 'rgba(140,86,52,.35)'], 24); }, false, { roughness: 0.85, metalness: 0.25 });
  M.rlExt = ckPaint(0xa9b0ac, 0.25, 0.5, 0.9); M.rlBlu = ckPaint(0x28566a, 0.25, 0.5, 0.8); M.rlSeat = ckPaint(0x3d5148, 0, 0.7, 0.4); M.rlSeat2 = ckPaint(0x6a3428, 0, 0.7, 0.4); M.rlBed = ckFlat(0x9aa09a, 0, 0.95); M.rlYel = ckPaint(0xb88a22, 0.2, 0.55, 0.9); M.rlGrn = ckPaint(0x46574a, 0.3, 0.55, 0.9); M.rlDark = ckBlack(); M.rlSt = ckSteel(); M.rlCloth = ckFlat(0x6e7f7a, 0, 1, { key: 'rlc', side: THREE.DoubleSide }); M.rlPaper = ckFlat(0xc8c0a8, 0, 1, { key: 'rlp', side: THREE.DoubleSide }); M.rlGlass = std({ color: 0x5f7480, metalness: 0.5, roughness: 0.08, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }); M.rlConc = rfPaint('rlConcP', 256, 256, c => { c.fillStyle = '#625e56'; c.fillRect(0, 0, 256, 256); spot(c, 60, ['rgba(40,34,26,.12)', 'rgba(170,160,140,.08)'], 80); c.fillStyle = '#00000040'; c.fillRect(0, 0, 256, 2); c.fillRect(0, 0, 2, 256); }, false, { roughness: 0.95 });
  M.rlDoor = rfPaint('rlDoorP', 256, 256, c => { c.fillStyle = '#5c6a68'; c.fillRect(0, 0, 256, 256); spot(c, 60, ['rgba(40,24,12,.5)'], 30); c.strokeStyle = '#2a3232'; c.lineWidth = 6; c.strokeRect(5, 5, 246, 246); c.fillStyle = '#b8902a'; c.fillRect(6, 196, 244, 22); c.fillStyle = '#15130f'; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(i * 30, 218); c.lineTo(i * 30 + 14, 218); c.lineTo(i * 30 + 26, 196); c.lineTo(i * 30 + 12, 196); c.fill(); } c.fillStyle = '#9a1c14'; c.fillRect(96, 40, 64, 40); c.fillStyle = '#e8dcc0'; c.font = 'bold 28px sans-serif'; c.textAlign = 'center'; c.fillText('鎖', 128, 70); }, false, { roughness: 0.5, metalness: 0.4 });
  M.rlBlood = new THREE.MeshStandardMaterial({ map: ckTex(256, 256, c => { for (let i = 0; i < 80; i++) { const a = srand() * TAU, q = Math.pow(srand(), 1.6) * 110; c.fillStyle = `rgba(${46 + srand() * 26 | 0},${5 + srand() * 6 | 0},4,${0.4 + srand() * 0.4})`; c.beginPath(); c.ellipse(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, 4 + srand() * 26 * (1 - q / 140), 3 + srand() * 14, srand() * 3, 0, TAU); c.fill(); } }), transparent: true, depthWrite: false, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -3 });
  M.rlHand = new THREE.MeshStandardMaterial({ map: ckTex(256, 128, c => { for (let n = 0; n < 7; n++) { const x = 24 + srand() * 200, y = 26 + srand() * 60, s = 8 + srand() * 4; c.fillStyle = `rgba(70,8,5,${0.5 + srand() * 0.4})`; c.beginPath(); c.ellipse(x, y, s * 0.8, s, 0, 0, TAU); c.fill(); for (let f = 0; f < 5; f++) { const a = -1.1 + f * 0.5; c.beginPath(); c.ellipse(x + Math.sin(a) * s * 1.5, y - Math.cos(a) * s * 1.5, s * 0.22, s * 0.7, a, 0, TAU); c.fill(); } for (let d = -1; d < 2; d++) c.fillRect(x + d * s * 0.4, y, 1.4, 14 + srand() * 34); } }), transparent: true, depthWrite: false, roughness: 0.45, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 });
  return M;
}
const rlSign = (key, w, h, L, bg, fg) => lsSign('rl' + key, w, h, L, bg, fg);

// ---------------------------------------------------------------------
//  畫一節車:g = 模型群組 (null → 只放碰撞盒到 out)
// ---------------------------------------------------------------------
function rlPen(g, out) {
  const box = (x1, y1, z1, x2, y2, z2, mat) => { if (out) out.push({ min: { x: x1, y: y1, z: z1 }, max: { x: x2, y: y2, z: z2 }, mat }); };
  const v = (x1, y1, z1, x2, y2, z2, m, s = 2.4) => { if (!g) return; const w = x2 - x1, h = y2 - y1, d = z2 - z1; ckMesh(g, mapGeo(w, h, d, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, s, false), m, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); };
  return { g, box, v, s: (x1, y1, z1, x2, y2, z2, m, mat = 'container', s) => { box(x1, y1, z1, x2, y2, z2, mat); v(x1, y1, z1, x2, y2, z2, m, s); },
    c: (r, L, ax, m, x, y, z, seg = 14) => g && ckCyl(g, r, r, L, ax, m, x, y, z, seg), rod: (a, b, r, m) => g && ckRod(g, a, b, r, m), face: (x, y, z, w, h, ry, m, rx = 0) => g && ckFace(g, x, y, z, w, h, ry, m, rx),
    b: (w, h, d, m, x, y, z, ry = 0, rz = 0) => { if (!g) return; const o = lb(g, w, h, d, m, x, y, z); o.rotation.set(0, ry, rz); return o; } };
}
function rlBogie(p, x, M) { for (const q of [-1, 1]) { for (const s of [-1.1, 1.1]) p.c(0.48, 0.16, 'z', M.rlSt, x + q, 0.62, s, 22); p.c(0.09, 2.2, 'z', M.rlDark, x + q, 0.62, 0, 8); } for (const s of [-1.36, 1.36]) { p.b(3.2, 0.34, 0.14, M.rlDark, x, 0.7, s); for (const q of [-0.4, 0.4]) p.c(0.1, 0.36, 'y', M.rlSt, x + q, 0.9, s, 8); } }
// 車廂的殼:地板、兩側有窗的牆、車頂 (可以有逃生口)、前後牆與門
function rlShell(p, C, M, o = {}) {
  const { x1, x2 } = C, F = RL_F, H = RL_C, W = RL_W, O = RL_O, sill = F + 0.98, top = F + 2.06;
  p.s(x1, 1.06, -O, x2, F, O, M.rlFloor, 'container', 1.6); p.v(x1, 0.86, -O + 0.2, x2, 1.06, O - 0.2, M.rlDark); rlBogie(p, x1 + 3.6, M); rlBogie(p, x2 - 3.6, M); for (let x = x1 + 7; x < x2 - 6; x += 3.4) for (const s of [-1, 1]) p.b(2.2, 0.5, 0.6, M.rlDark, x, 0.62, s * 1.9);
  for (const s of [-1, 1]) {
    const D = (s > 0 && o.sd ? o.sd : []).map(q => [q - 1.1, q + 1.1]), a = s > 0 ? W : -O, b = s > 0 ? O : -W, mi = s > 0 ? [W, W + 0.07] : [-W - 0.07, -W], mo = s > 0 ? [W + 0.07, O] : [-O, -W - 0.07];
    const band = (u, w, y1, y2) => { if (w - u < 0.02) return; p.v(u, y1, mi[0], w, y2, mi[1], M.rlPanel, 2); p.v(u, y1, mo[0], w, y2, mo[1], M.rlExt, 6); };
    let c = x1; const segs = []; for (const d of D) { segs.push([c, d[0]]); c = d[1]; band(d[0], d[1], F + 2.2, H); p.box(d[0], F + 2.2, a, d[1], H, b, 'container'); } segs.push([c, x2]);
    for (const [u, w] of segs) {
      p.box(u, F, a, w, H, b, 'container'); band(u, w, F, sill); band(u, w, top, H); let q = u; const blank = o.blank ? o.blank(s) : [];
      for (let x = Math.ceil((u - x1 - 1) / 2) * 2 + x1 + 1; x + 0.7 < w; x += 2) { if (x - 0.7 < u || blank.some(r => x + 0.7 > r[0] && x - 0.7 < r[1])) continue; RLX.win[x + ',' + s] = [x, s]; band(q, x - 0.7, sill, top); q = x + 0.7; const r = Math.abs((x * 37 + s * 11 + C.i * 7) % 10); if (r < 7) p.face(x, (sill + top) / 2, s * (W + 0.08), 1.4, top - sill, 0, M.rlGlass); if (r === 3 || r === 8) p.face(x, (sill + top) / 2 - 0.05, s * (W - 0.012), 1.3, 0.7, s > 0 ? Math.PI : 0, M.rlHand); if (o.curt && r % 2) p.b(0.34, 1.16, 0.05, M.rlCloth, x - 0.6, (sill + top) / 2, s * (W - 0.05)); p.v(x - 0.74, sill - 0.05, s > 0 ? W - 0.05 : -W - 0.01, x + 0.74, sill, s > 0 ? W + 0.01 : -W + 0.05, M.rlSt); }
      band(q, w, sill, top); p.v(u, 1.62, s > 0 ? O : -O - 0.02, w, 1.92, s > 0 ? O + 0.02 : -O, M.rlBlu, 6);
    }
  }
  // 車頂
  const hz = 1.3, roof = (a, b, z1, z2) => { p.box(a, H, z1, b, RL_R, z2, 'container'); p.v(a, H, z1, b, H + 0.05, z2, M.rlCeil, 2); p.v(a, H + 0.05, z1, b, RL_R, z2, M.rlRoof, 3); }, h = o.hatch;
  if (h) { roof(x1, h[0], -O, O); roof(h[1], x2, -O, O); roof(h[0], h[1], -O, -hz); roof(h[0], h[1], hz, O); for (const s of [-1, 1]) p.v(h[0], RL_R, s * hz - 0.05, h[1], RL_R + 0.12, s * hz + 0.05, M.rlYel); } else roof(x1, x2, -O, O);
  // 前後牆
  for (const [x, dz, dir] of [[x1, C.rd, 1], [x2, C.fd, -1]]) { const a = dir > 0 ? x : x - 0.18, b = dir > 0 ? x + 0.18 : x, w = (z1, z2, y1, y2) => p.s(a, y1, z1, b, y2, z2, M.rlPanel, 'container', 2); if (dz == null) { w(-W, W, F, H); continue; } w(-W, dz - 0.8, F, H); w(dz + 0.8, W, F, H); w(dz - 0.8, dz + 0.8, F + 2.2, H); for (const s of [-1, 1]) p.v(a - 0.03, F, dz + s * 0.8 - 0.05, b + 0.03, F + 2.25, dz + s * 0.8 + 0.05, M.rlSt); p.v(a - 0.03, F + 2.18, dz - 0.85, b + 0.03, F + 2.28, dz + 0.85, M.rlSt); }
  // 日光燈管、扶手管
  for (let x = x1 + 4; x < x2 - 2; x += 5) if (!h || x < h[0] - 1 || x > h[1] + 1) { p.v(x - 0.8, H - 0.09, -0.16, x + 0.8, H, 0.16, M.rlDark); p.v(x - 0.74, H - 0.11, -0.1, x + 0.74, H - 0.08, 0.1, rlDead(C, x) ? M.rlBed : RLX.lit || (RLX.lit = new THREE.MeshBasicMaterial({ color: 0xffd9a0 }))); }
}
// 兩節車中間:折棚通道 (車內) 或跨板 (車頂)
function rlGang(p, A, B, M) {
  const a = A.x2, b = B.x1, F = RL_F; p.v(a, 0.86, -0.2, b, 1.06, 0.2, M.rlDark); p.b(0.5, 0.36, 0.5, M.rlSt, (a + b) / 2, 0.9, 0);
  const top = rlTopX((a + b) / 2);
  if (top) { p.s(a, RL_R - 0.1, -1.7, b, RL_R, 1.7, M.rlRoof); p.v(a, 1.06, -1.5, b, 3.9, 1.5, M.rlDark); return; }
  p.s(a, 1.1, -2.1, b, F, 2.1, M.rlSt, 'container');
  if (B.k === 'loco' || A.k === 'flat') { for (const s of [-1, 1]) { p.box(a, F, s > 0 ? 2.0 : -2.1, b, F + 1.1, s > 0 ? 2.1 : -2.0, 'container'); for (const y of [0.55, 1.08]) p.rod([a, F + y, s * 2.05], [b, F + y, s * 2.05], 0.03, M.rlYel); } return; }   // 露天:看得到底下的連結器
  for (const s of [-1, 1]) { p.box(a, F, s > 0 ? 2.0 : -2.15, b, RL_C, s > 0 ? 2.15 : -2.0, 'container'); for (let i = 0; i < 6; i++) p.v(a + i * (b - a) / 6, F, s * 2.08 - 0.09 + (i % 2) * 0.05, a + (i + 1) * (b - a) / 6, RL_C, s * 2.08 + 0.05 + (i % 2) * 0.05, M.rlDark); } p.s(a, RL_C, -2.2, b, RL_R - 0.05, 2.2, M.rlDark);
}
const rlRnd = i => { const r = ckRnd(1800 + i * 31), f = (a, b) => a + r() * (b - a); f.r = r; return f; };
function rlStairs(p, k, M) {   // 樓梯、兩側的儲物間、車頂上的通風機房 (擋住往回走的路)
  const [a, d] = RL_ST[k], F = RL_F, X = u => a + u * d, bx = (u1, y1, z1, u2, y2, z2, m, mat, s) => p.s(Math.min(X(u1), X(u2)), y1, z1, Math.max(X(u1), X(u2)), y2, z2, m, mat, s);
  for (let j = 1; j <= 8; j++) { const y = F + j * (RL_R - RL_F) / 9; bx((j - 1) * 0.5, F, -1.3, j * 0.5, y, 1.3, M.rlSt); p.v(Math.min(X((j - 1) * 0.5), X((j - 1) * 0.5 + 0.06)), y - 0.02, -1.3, Math.max(X((j - 1) * 0.5), X((j - 1) * 0.5 + 0.06)), y + 0.012, 1.3, M.rlYel); }
  for (const s of [-1, 1]) bx(-0.5, F, s > 0 ? 1.3 : -RL_W, 5.05, RL_C, s > 0 ? RL_W : -1.3, M.rlPanel, 'container', 2); bx(4, F, -1.3, 5.05, RL_C, 1.3, M.rlDark);
  bx(-2.3, RL_R, -2.6, -0.45, RL_R + 2.3, 2.6, M.rlGrn, 'container', 2.6); for (let i = 0; i < 6; i++) p.v(Math.min(X(-0.45), X(-0.41)), RL_R + 0.4 + i * 0.3, -2, Math.max(X(-0.45), X(-0.41)), RL_R + 0.5 + i * 0.3, 2, M.rlDark);
}
const rlHatch = k => { const [a, d] = RL_ST[k]; return d > 0 ? [a - 0.45, a + 4] : [a - 4, a + 0.45]; };
function rlBench(p, x, s, M, o = {}) {   // 靠窗的雙人椅 (椅背在 -x 側)
  RLX.seat[x + ',' + s] = [x, s]; const F = RL_F, z1 = s > 0 ? 1.52 : -RL_W, z2 = s > 0 ? RL_W : -1.52, m = o.m || M.rlSeat; p.s(x - 0.32, F, z1, x + 0.36, F + 0.46, z2, m, 'wood', 1); p.s(x - 0.46, F, z1, x - 0.32, F + 1.16, z2, m, 'wood', 1); p.v(x - 0.48, F + 1.1, z1, x - 0.3, F + 1.2, z2, M.rlSt);
}
function rlRack(p, C, s, M, f, a = 1, b = 1) { const y = RL_F + 2.2, z = s * 2.2; for (const q of [-0.28, 0, 0.28]) p.rod([C.x1 + a, y, z + q], [C.x2 - b, y, z + q], 0.018, M.rlSt); for (let x = C.x1 + a + 0.4; x < C.x2 - b - 0.6; x += f(1, 2.8)) { const w = f(0.5, 0.95), h = f(0.2, 0.42); p.b(w, h, 0.44, [M.rlWood, M.rlSeat2, M.rlGrn, M.rlBlu][f(0, 4) | 0], x, y + h / 2 + 0.02, z, f(-0.15, 0.15)); } }
function rlMess(p, C, M, f, n, bl) { const y = RL_F + 0.012; for (let i = 0; i < n; i++) p.face(f(C.x1 + 1, C.x2 - 1), y + i * 0.0006, f(-1.3, 1.3), 0.21, 0.3, 0, M.rlPaper, -Math.PI / 2); for (let i = 0; i < bl; i++) { const s = f(0.9, 2.3); p.face(f(C.x1 + 2, C.x2 - 2), y + 0.004 + i * 0.001, f(-1.4, 1.4), s * 1.4, s, 0, M.rlBlood, -Math.PI / 2); } }
const RL_BUILD = {
  flat(p, C, M, f) {
    const F = RL_F; p.s(C.x1, 1.06, -RL_O, C.x2, F, RL_O, M.rlWood, 'wood', 1.6); p.v(C.x1, 0.8, -2.4, C.x2, 1.06, 2.4, M.rlDark); rlBogie(p, C.x1 + 3, M); rlBogie(p, C.x2 - 3, M);
    for (const s of [-1, 1]) { p.box(C.x1, F, s > 0 ? 2.6 : -2.7, C.x2, F + 1.1, s > 0 ? 2.7 : -2.6, 'container'); for (const y of [0.4, 0.78, 1.08]) p.rod([C.x1, F + y, s * 2.65], [C.x2, F + y, s * 2.65], 0.028, M.rlYel); for (let x = C.x1; x <= C.x2; x += 2) p.rod([x, F, s * 2.65], [x, F + 1.1, s * 2.65], 0.035, M.rlYel); }
    p.box(C.x1, F, -2.7, C.x1 + 0.1, F + 1.1, 2.7, 'container'); for (const y of [0.4, 0.78, 1.08]) p.rod([C.x1 + 0.05, F + y, -2.65], [C.x1 + 0.05, F + y, 2.65], 0.028, M.rlYel); p.face(C.x1 + 0.12, F + 0.62, 0.6, 1.9, 0.7, Math.PI / 2, M.rlHand);
    for (const [x, z, h] of [[1.4, -1.9, 1], [2.6, -1.95, 0.8], [11.6, 1.9, 1.1]]) { p.s(x - 0.55, F, z - 0.5, x + 0.55, F + h, z + 0.5, M.rlWood, 'wood', 1.1); for (const q of [-0.4, 0.4]) p.v(x + q - 0.05, F, z - 0.53, x + q + 0.05, F + h + 0.02, z + 0.53, M.rlDark); } for (let i = 0; i < 6; i++) p.c(0.16, 0.42, 'y', M.rlBlu, 9.2 + (i % 3) * 0.38, F + 0.21, -2 - (i / 3 | 0) * 0.36, 12);
    // 後面還掛著兩節水罐車 (只有外觀)
    for (const X of [-12, -30]) { p.v(X - 8, 0.8, -2.2, X + 8, 1.06, 2.2, M.rlDark); rlBogie(p, X - 5, M); rlBogie(p, X + 5, M); if (p.g) { p.c(1.7, 14, 'x', M.rlExt, X, 2.8, 0, 30); for (const s of [-1, 1]) { const q = ckMesh(p.g, new THREE.SphereGeometry(1.7, 24, 14), M.rlExt, X + s * 7, 2.8, 0); q.scale.x = 0.36; p.face(X, 2.9, s * 1.72, 3.6, 0.9, s > 0 ? 0 : Math.PI, ckName('飲用水', '免費供應', '#28566a')); } } p.v(X + 8, 0.86, -0.2, X + 12, 1.02, 0.2, M.rlDark); }
  },
  coachA(p, C, M, f) {
    rlShell(p, C, M, { curt: 1 }); for (let x = C.x1 + 2.6; x < C.x2 - 1.6; x += 2) for (const s of [-1, 1]) if (f(0, 1) > 0.12) rlBench(p, x, s, M); for (const s of [-1, 1]) rlRack(p, C, s, M, f); rlMess(p, C, M, f, 26, 5);
    p.s(C.x1 + 8.2, RL_F, 0.5, C.x1 + 9.2, RL_F + 0.5, 1.3, M.rlSeat2, 'wood', 1); p.s(C.x1 + 16.4, RL_F, -1.4, C.x1 + 17.1, RL_F + 0.62, -0.5, M.rlWood, 'wood', 1);
    p.face(C.x2 - 0.2, RL_F + 1.6, -1.2, 1.7, 0.85, -Math.PI / 2, rlSign('car1', 512, 256, [['三等客車', 256, 60, 54, '#ffd27a'], ['0001 — 0053 戶', 256, 130, 46], ['請依戶號就座', 256, 200, 40]], '#26343a'));
  },
  coachB(p, C, M, f) {
    rlShell(p, C, M, { curt: 1 }); for (let x = C.x1 + 2.6; x < C.x2 - 1.6; x += 2) for (const s of [-1, 1]) if (x < C.x1 + 8 || x > C.x1 + 17 || s < 0) rlBench(p, x, s, M, { m: M.rlSeat2 }); for (const s of [-1, 1]) rlRack(p, C, s, M, f); rlMess(p, C, M, f, 22, 4);
    for (let i = 0; i < 11; i++) { const x = C.x1 + 8.6 + (i % 6) * 1.4; p.c(0.17, 0.44, 'y', i % 3 ? M.rlBlu : M.rlExt, x, RL_F + 0.22, 2.25 - (i / 6 | 0) * 0.45, 12); }   // 排成一排的水桶
    p.face(C.x2 - 0.2, RL_F + 1.6, 1.1, 1.7, 0.85, -Math.PI / 2, rlSign('car2', 512, 256, [['三等客車', 256, 60, 54, '#ffd27a'], ['0054 — 0106 戶', 256, 130, 46], ['抵達前請勿飲食', 256, 200, 40]], '#26343a'));
  },
  diner(p, C, M, f) {
    const F = RL_F; rlShell(p, C, M, { curt: 1, blank: s => s > 0 ? [[C.x1 + 10, C.x2 - 1.6]] : [] });
    for (let x = C.x1 + 3; x < C.x2 - 2; x += 3) { p.s(x - 0.45, F + 0.7, -RL_W, x + 0.45, F + 0.78, -1.55, M.rlExt, 'wood', 1); p.box(x - 0.2, F, -RL_W, x + 0.2, F + 0.7, -1.7, 'wood'); p.c(0.05, 0.7, 'y', M.rlSt, x, F + 0.35, -2, 10); for (const q of [-0.85, 0.85]) { p.s(x + q - 0.22, F, -RL_W, x + q + 0.22, F + 0.46, -1.6, M.rlSeat2, 'wood', 1); } for (let i = 0; i < 4; i++) p.c(f(0.04, 0.12), 0.03 + (i % 2) * 0.1, 'y', M.rlPaper, x + f(-0.35, 0.35), F + 0.82, f(-2.4, -1.7), 12); }
    for (const x of [C.x1 + 3, C.x1 + 6]) { p.s(x - 0.45, F + 0.7, 1.55, x + 0.45, F + 0.78, RL_W, M.rlExt, 'wood', 1); p.c(0.05, 0.7, 'y', M.rlSt, x, F + 0.35, 2, 10); }
    p.s(C.x1 + 10, F, 1.75, C.x2 - 2, F + 1.0, RL_W, M.rlSt, 'container', 1.4); p.v(C.x1 + 9.9, F + 1.0, 1.66, C.x2 - 1.9, F + 1.06, RL_W, M.rlWood); p.v(C.x1 + 10, F + 1.75, 2.1, C.x2 - 2, F + 1.8, RL_W, M.rlSt); for (let i = 0; i < 26; i++) p.c(0.06, f(0.16, 0.3), 'y', [M.rlGrn, M.rlExt, M.rlSeat2][i % 3], C.x1 + 10.4 + i * 0.44, F + 1.92, f(2.2, 2.45), 10); for (let i = 0; i < 4; i++) p.c(0.18, 0.24, 'y', M.rlSt, C.x1 + 16 + i * 0.7, F + 1.18, 2.2, 16);
    rlMess(p, C, M, f, 16, 6); p.face(C.x1 + 13, F + 2.35, 2.5, 3, 0.5, Math.PI, rlSign('dine', 512, 90, [['餐車　供應開水', 256, 46, 50]], '#26343a'));
  },
  sleep(p, C, M, f) {   // 走道在 +z 側,四間臥鋪
    const F = RL_F; rlShell(p, C, M, { hatch: rlHatch(0), curt: 1, blank: () => [[C.x2 - 6, C.x2]] }); rlStairs(p, 0, M);
    for (let i = 0; i < 4; i++) { const a = C.x1 + 1.2 + i * 4.3, b = a + 4.3, m = Math.round(a + 2.2); /* 門口對齊尋路格點,裡面的才走得出來 */ p.s(a - 0.05, F, -RL_W, a + 0.05, RL_C, 0.3, M.rlPanel, 'container', 2); p.s(a, F, 0.2, m - 0.75, RL_C, 0.3, M.rlPanel, 'container', 2); p.s(m + 0.75, F, 0.2, b, RL_C, 0.3, M.rlPanel, 'container', 2); p.s(m - 0.75, F + 2.15, 0.2, m + 0.75, RL_C, 0.3, M.rlPanel, 'container', 2);
      for (const [q, w] of [[a + 0.05, a + 0.95], [b - 0.95, b - 0.05]]) { if (i === 2 && q > m) continue; p.s(q, F, -RL_W, w, F + 0.5, -0.7, M.rlWood, 'wood', 1); p.v(q, F + 0.5, -RL_W, w, F + 0.62, -0.75, M.rlBed); p.v(q, F + 1.6, -RL_W, w, F + 1.7, -0.7, M.rlWood); p.v(q, F + 1.7, -RL_W, w, F + 1.8, -0.75, M.rlBed); p.v(q + 0.12, F + 0.62, -2.5, w - 0.12, F + 0.72, -2.1, M.rlPaper); }
      p.face(m + 0.95, F + 1.75, 0.315, 0.34, 0.34, 0, rlSign('b' + i, 128, 128, [['' + (i + 1), 64, 66, 90]], '#26343a')); }
    { const b = C.x1 + 1.2 + 4 * 4.3; p.s(b - 0.05, F, -RL_W, b + 0.05, RL_C, 0.3, M.rlPanel, 'container', 2); } rlMess(p, C, M, f, 14, 7);
  },
  bag(p, C, M, f) {
    const F = RL_F; rlShell(p, C, M, { hatch: rlHatch(1), blank: () => [[C.x1, C.x2]] }); rlStairs(p, 1, M);
    for (let x = C.x1 + 7.6; x < C.x2 - 2; x += 3) for (const s of [-1, 1]) { if (s > 0 && x > C.x1 + 18 && x < C.x1 + 21) continue; const z1 = s > 0 ? 1.85 : -RL_W, z2 = s > 0 ? RL_W : -1.85; p.box(x - 1.2, F, z1, x + 1.2, F + 2.2, z2, 'wood'); for (const y of [0.1, 0.85, 1.6]) p.v(x - 1.2, F + y, z1, x + 1.2, F + y + 0.05, z2, M.rlSt); for (const q of [-1.2, 1.16]) p.v(x + q, F, z1, x + q + 0.04, F + 2.2, z2, M.rlSt); for (let i = 0; i < 9; i++) { const w = f(0.4, 0.7), h = f(0.24, 0.56); p.b(w, h, 0.5, [M.rlWood, M.rlSeat2, M.rlGrn, M.rlBlu, M.rlExt][f(0, 5) | 0], x - 0.8 + (i % 3) * 0.8, F + 0.15 + (i / 3 | 0) * 0.75 + h / 2, s * 2.2, f(-0.1, 0.1)); } }
    p.face(C.x2 - 0.2, F + 1.7, 1.1, 1.7, 0.85, -Math.PI / 2, rlSign('bag', 512, 256, [['行李車', 256, 64, 60, '#ffd27a'], ['抵達後不予發還', 256, 160, 44]], '#26343a')); rlMess(p, C, M, f, 18, 3);
  },
  gen(p, C, M, f) {
    const F = RL_F; rlShell(p, C, M, { blank: () => [[C.x1, C.x1 + 3], [C.x1 + 8, C.x1 + 16]] });
    for (const [x, s] of [[C.x1 + 5, 1], [C.x1 + 12, -1], [C.x1 + 19, 1]]) { const z1 = s > 0 ? 1.7 : -RL_W, z2 = s > 0 ? RL_W : -1.7; p.s(x - 1.7, F, z1, x + 1.7, F + 1.5, z2, M.rlGrn, 'container', 1.4); p.v(x - 1.5, F + 1.5, z1 + 0.1, x + 0.6, F + 1.75, z2 - 0.1, M.rlDark); p.c(0.12, 0.9, 'y', M.rlRust, x + 1, F + 2, s * 2.15, 14); p.c(0.13, 0.5, 'x', M.rlRust, x + 1, F + 2.4, s * 2.15, 14); for (let i = 0; i < 6; i++) p.v(x - 1.4 + i * 0.32, F + 0.4, s > 0 ? z1 - 0.02 : z2, x - 1.2 + i * 0.32, F + 1.2, s > 0 ? z1 : z2 + 0.02, M.rlDark); p.v(x - 1.75, F, s > 0 ? 1.5 : -1.7, x + 1.75, F + 0.02, s > 0 ? 1.7 : -1.5, M.rlYel); }
    for (const [x, s] of [[C.x1 + 12, 1], [C.x1 + 5.4, -1], [C.x1 + 18.6, -1]]) for (let i = 0; i < 4; i++) { p.c(0.3, 0.9, 'y', i % 2 ? M.rlSeat2 : M.rlBlu, x - 1.2 + i * 0.68, F + 0.45, s * 2.2, 18); p.box(x - 1.5 + i * 0.68, F, s * 2.2 - 0.3, x - 0.9 + i * 0.68, F + 0.9, s * 2.2 + 0.3, 'container'); }
    for (const z of [-0.9, 0, 0.9]) p.rod([C.x1 + 0.4, RL_C - 0.2, z], [C.x2 - 0.4, RL_C - 0.2, z], 0.06, z ? M.rlRust : M.rlYel); rlMess(p, C, M, f, 6, 4);
  },
  coachC(p, C, M, f) {
    rlShell(p, C, M, { sd: RL_SD, curt: 1 }); for (let x = C.x1 + 2.6; x < C.x2 - 2.4; x += 2) { if (f(0, 1) > 0.2) rlBench(p, x, -1, M); if (!RL_SD.some(q => Math.abs(q - x) < 2.2) && f(0, 1) > 0.3) rlBench(p, x, 1, M); } rlRack(p, C, -1, M, f); rlMess(p, C, M, f, 20, 5);
    p.face(C.x2 - 0.2, RL_F + 1.7, 0.7, 1.2, 0.6, -Math.PI / 2, rlSign('bell', 384, 192, [['發車繩', 192, 56, 56, '#ffd27a'], ['全員上車後才可拉動', 192, 132, 34]], '#5a1c14')); p.rod([C.x2 - 0.5, RL_C, 1.7], [C.x2 - 0.5, RL_F + 1.4, 1.7], 0.02, M.rlSeat2);
  },
  med(p, C, M, f) {
    const F = RL_F; rlShell(p, C, M, { hatch: rlHatch(2), blank: () => [[C.x2 - 6, C.x2]] }); rlStairs(p, 2, M);
    for (const [x, s] of [[2.6, 1], [5.6, 1], [8.6, 1], [11.6, 1], [17.4, 1], [5.6, -1], [8.8, -1], [17.6, -1]]) { const X = C.x1 + x, z1 = s > 0 ? 1.65 : -RL_W, z2 = s > 0 ? RL_W : -1.65; p.s(X - 1, F, z1, X + 1, F + 0.62, z2, M.rlSt, 'container', 1.5); p.v(X - 0.95, F + 0.62, z1 + 0.04, X + 0.95, F + 0.76, z2 - 0.04, M.rlBed); p.v(X - 0.9, F + 0.76, z1 + 0.12, X - 0.5, F + 0.86, z2 - 0.12, M.rlPaper); for (const q of [-0.4, 0.3]) p.v(X + q, F + 0.77, z1, X + q + 0.09, F + 0.8, z2, M.rlSeat2); p.rod([X + 0.9, F, s * 1.6], [X + 0.9, F + 1.9, s * 1.6], 0.015, M.rlSt); p.v(X + 0.8, F + 1.6, s * 1.6 - 0.05, X + 0.92, F + 1.88, s * 1.6 + 0.05, M.rlGlass); p.face(X + 0.2, F + 0.79, s * 2.1, 1.2, 0.8, 0, M.rlBlood, -Math.PI / 2); if (f(0, 1) > 0.4) p.b(1.5, 1.7, 0.03, M.rlCloth, X, F + 1.5, s * 1.55); }
    p.face(C.x1 + 14, F + 2.45, -2.53, 2.6, 0.5, 0, rlSign('med', 512, 96, [['觀察車　第九天', 256, 50, 54, '#ffd27a']], '#26343a')); rlMess(p, C, M, f, 24, 9);
  },
  crew(p, C, M, f) {
    const F = RL_F; rlShell(p, C, M, { hatch: rlHatch(3), blank: s => [[C.x1, C.x1 + 6], [C.x1 + 8, C.x1 + 13]] }); rlStairs(p, 3, M);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = C.x1 + 8.4 + i * 0.9; p.s(x - 0.43, F, s > 0 ? 2.05 : -RL_W, x + 0.43, F + 1.95, s > 0 ? RL_W : -2.05, i % 3 ? M.rlGrn : M.rlBlu, 'container', 1.2); p.v(x - 0.2, F + 1.5, s > 0 ? 2.03 : -2.05, x + 0.2, F + 1.7, s > 0 ? 2.05 : -2.03, M.rlDark); }
    p.s(C.x1 + 16, F + 0.7, 1.5, C.x1 + 18, F + 0.77, RL_W, M.rlWood, 'wood', 1); p.box(C.x1 + 16.4, F, 1.9, C.x1 + 17.6, F + 0.7, RL_W, 'wood'); p.c(0.06, 0.7, 'y', M.rlSt, C.x1 + 17, F + 0.35, 2, 10); for (let i = 0; i < 7; i++) p.c(0.05, 0.1, 'y', M.rlExt, C.x1 + 16.2 + i * 0.26, F + 0.82, f(1.7, 2.4), 10);
    for (const y of [0.42, 1.7]) { p.v(C.x1 + 15, F + y, -RL_W, C.x1 + 19, F + y + 0.1, -1.75, M.rlWood); p.v(C.x1 + 15, F + y + 0.1, -RL_W, C.x1 + 19, F + y + 0.22, -1.8, M.rlBed); } p.box(C.x1 + 15, F, -RL_W, C.x1 + 19, F + 0.6, -1.75, 'wood');
    p.face(C.x2 - 0.2, F + 1.75, -0.6, 1.2, 0.9, -Math.PI / 2, rlSign('hook', 384, 288, [['連結器　緊急脫鉤', 192, 48, 38, '#ffd27a'], ['一　確認全員在後方車廂', 192, 122, 30], ['二　拔出連結銷', 192, 176, 30], ['三　等待洩壓', 192, 230, 30]], '#5a1c14')); rlMess(p, C, M, f, 16, 2);
  },
  loco(p, C, M, f) {
    const F = RL_F, cab = C.x2 - 8; rlShell(p, C, M, { blank: () => [[C.x1, cab]] });
    p.s(C.x1 + 1.4, F, -RL_W, cab - 1.6, F + 2.1, -0.1, M.rlGrn, 'container', 1.6); for (let i = 0; i < 6; i++) { p.c(0.34, 0.5, 'y', M.rlDark, C.x1 + 2.6 + i * 1.9, F + 2.3, -1.3, 16); p.v(C.x1 + 1.9 + i * 1.9, F + 0.5, -0.1, C.x1 + 3.2 + i * 1.9, F + 1.6, -0.06, M.rlDark); } for (const y of [0.3, 2.3]) p.rod([C.x1 + 0.6, F + y, 2.4], [cab - 0.4, F + y, 2.4], 0.07, M.rlRust); p.rod([C.x1 + 0.6, F + 2.52, 2.1], [cab - 0.4, F + 2.52, 2.1], 0.05, M.rlYel);
    p.s(cab - 0.1, F, -RL_W, cab + 0.1, RL_C, 0.2, M.rlPanel, 'container', 2); p.s(cab - 0.1, F, 1.8, cab + 0.1, RL_C, RL_W, M.rlPanel, 'container', 2); p.s(cab - 0.1, F + 2.2, 0.2, cab + 0.1, RL_C, 1.8, M.rlPanel, 'container', 2);
    p.s(C.x2 - 1.5, F, -RL_W, C.x2 - 0.18, F + 0.95, 1, M.rlGrn, 'container', 1.4); p.v(C.x2 - 1.6, F + 0.95, -2.5, C.x2 - 0.2, F + 1.02, 1, M.rlDark); for (let i = 0; i < 8; i++) { p.c(0.13, 0.05, 'x', M.rlExt, C.x2 - 0.24, F + 1.22, -2.2 + i * 0.4, 18); p.v(C.x2 - 1.2 + (i % 2) * 0.3, F + 1.02, -2.3 + i * 0.4, C.x2 - 1.1 + (i % 2) * 0.3, F + 1.05, -2.2 + i * 0.4, i % 3 ? M.rlSeat2 : M.rlYel); }
    p.s(C.x2 - 3.4, F, -1.9, C.x2 - 2.7, F + 0.5, -1.2, M.rlSeat2, 'wood', 1); p.v(C.x2 - 3.5, F + 0.5, -1.9, C.x2 - 3.36, F + 1.3, -1.2, M.rlSeat2); rlMess(p, C, M, f, 12, 5);
    // 車頭的外觀:擋風玻璃、大燈、排障器、排氣管
    p.v(C.x2, 0.7, -2.5, C.x2 + 1.6, 2.3, 2.5, M.rlBlu, 6); p.v(C.x2 + 1.6, 0.3, -2.4, C.x2 + 2, 1.2, 2.4, M.rlYel, 1); for (const s of [-1, 1]) { p.face(C.x2 + 0.02, 3.2, s * 1.2, 2, 0.95, Math.PI / 2, ckGlass('v')); p.c(0.26, 0.14, 'x', M.rlSt, C.x2 + 1.64, 1.75, s * 1.5, 20); p.c(0.21, 0.03, 'x', ckLit(0xfff0c8, 1.6), C.x2 + 1.72, 1.75, s * 1.5, 20); } p.face(C.x2 + 1.62, 1.75, 0, 1.6, 0.5, Math.PI / 2, ckName('0213', '', '#28566a')); for (let i = 0; i < 3; i++) p.v(C.x1 + 3 + i * 4, RL_R, -1.4, C.x1 + 5.6 + i * 4, RL_R + 0.5, 1.4, M.rlDark); p.c(0.26, 1, 'y', M.rlDark, C.x1 + 15, RL_R + 0.5, 0, 16);
  },
  box(p, C, M, f) {
    const F = 1.06; p.box(C.x1, F, -RL_O, C.x2, RL_R, RL_O, 'container'); p.v(C.x1, F, -RL_O, C.x2, RL_R - 0.06, RL_O, M.rlRust, 3); p.v(C.x1 - 0.05, RL_R - 0.06, -RL_O, C.x2 + 0.05, RL_R, RL_O, M.rlRoof, 3); p.v(C.x1, 0.8, -2.4, C.x2, F, 2.4, M.rlDark); rlBogie(p, C.x1 + 3.4, M); rlBogie(p, C.x2 - 3.4, M); const m = (C.x1 + C.x2) / 2; for (const s of [-1, 1]) { p.v(m - 1.7, F + 0.1, s * RL_O - 0.05, m + 1.7, RL_R - 0.4, s * RL_O + 0.05, M.rlDark, 2); p.face(m - 5, 3, s * (RL_O + 0.02), 3.4, 1, s > 0 ? 0 : Math.PI, ckName('沙漠實驗室', '補給品', '#5a3a28')); }
    for (const [x, z, w, d, h] of C.k === 'box' ? [[6, -1.2, 1.8, 1.4, 0.8], [13.6, 1.1, 2.2, 1.6, 1]] : [[5, 1.2, 2, 1.5, 0.9], [11, -1.2, 1.6, 1.6, 1.1], [16, 1.1, 1.6, 1.4, 0.8]]) { const X = C.x1 + x; p.s(X - w / 2, RL_R, z - d / 2, X + w / 2, RL_R + h, z + d / 2, M.rlGrn, 'container', 1.6); p.v(X - w / 2 + 0.15, RL_R + h, z - d / 2 + 0.15, X + w / 2 - 0.15, RL_R + h + 0.05, z + d / 2 - 0.15, M.rlDark); } p.rod([C.x1 + 0.4, RL_R + 0.04, 0.1], [C.x2 - 0.4, RL_R + 0.04, 0.1], 0.05, M.rlYel);
  },
  tank(p, C, M, f) {
    const m = (C.x1 + C.x2) / 2, L = C.x2 - C.x1; p.box(C.x1 + 0.6, 1.06, -2, C.x2 - 0.6, 4, 2, 'container'); p.s(C.x1, RL_R - 0.1, -1.6, C.x2, RL_R, 1.6, M.rlRoof, 'container', 2); p.v(C.x1, 0.8, -2.3, C.x2, 1.06, 2.3, M.rlDark); rlBogie(p, C.x1 + 3.4, M); rlBogie(p, C.x2 - 3.4, M);
    if (p.g) { p.c(1.62, L - 2, 'x', M.rlExt, m, 2.66, 0, 32); for (const s of [-1, 1]) { const q = ckMesh(p.g, new THREE.SphereGeometry(1.62, 26, 14), M.rlExt, m + s * (L / 2 - 1), 2.66, 0); q.scale.x = 0.4; p.face(m, 2.8, s * 1.64, 4, 1, s > 0 ? 0 : Math.PI, ckName('飲用水', '免費供應', '#28566a')); for (let i = 0; i < 5; i++) p.rod([C.x1 + 1.5 + i * 3.7, 1.1, s * 1.75], [C.x1 + 1.5 + i * 3.7, RL_R, s * 1.5], 0.05, M.rlDark); } }
    for (const [a, b] of [[0.3, 5], [11.5, 17.6]]) for (const s of [-1, 1]) { p.rod([C.x1 + a, RL_R + 0.9, s * 1.55], [C.x1 + b, RL_R + 0.9, s * 1.55], 0.028, M.rlYel); for (let x = a; x <= b; x += 1.55) p.rod([C.x1 + x, RL_R, s * 1.55], [C.x1 + x, RL_R + 0.9, s * 1.55], 0.028, M.rlYel); p.box(C.x1 + a, RL_R, s * 1.55 - 0.05, C.x1 + b, RL_R + 0.95, s * 1.55 + 0.05, 'container'); }
    p.s(m - 0.8, RL_R, -0.5, m + 0.8, RL_R + 0.55, 0.9, M.rlExt, 'container', 1.6);
  },
  seal(p, C, M, f) {   // 上鎖的客車:只走車頂,窗戶裡貼滿了人影
    p.box(C.x1, 1.06, -RL_O, C.x2, RL_R, RL_O, 'container'); p.v(C.x1, 1.06, -RL_O, C.x2, RL_R - 0.06, RL_O, M.rlExt, 6); p.v(C.x1 - 0.05, RL_R - 0.06, -RL_O, C.x2 + 0.05, RL_R, RL_O, M.rlRoof, 3); p.v(C.x1, 0.8, -2.4, C.x2, 1.06, 2.4, M.rlDark); rlBogie(p, C.x1 + 3.6, M); rlBogie(p, C.x2 - 3.6, M);
    for (const s of [-1, 1]) { p.v(C.x1, 1.62, s * RL_O - 0.03, C.x2, 1.92, s * RL_O + 0.03, M.rlBlu, 6); for (let x = C.x1 + 1.4; x < C.x2 - 1; x += 2) { p.face(x, 2.82, s * (RL_O + 0.012), 1.4, 1.08, s > 0 ? 0 : Math.PI, ckGlass(((x * 3 | 0) % 3) ? 'v' : 'vx')); p.face(x, 2.75, s * (RL_O + 0.02), 1.3, 0.7, s > 0 ? 0 : Math.PI, M.rlHand); } }
    for (const [x, z, h] of [[4.4, 1.2, 0.9], [10.4, -1.2, 1], [16.6, 1.1, 0.8], [21, -1.3, 0.9]]) { p.s(C.x1 + x - 0.9, RL_R, z - 0.7, C.x1 + x + 0.9, RL_R + h, z + 0.7, M.rlExt, 'container', 1.6); p.v(C.x1 + x - 0.7, RL_R + h, z - 0.5, C.x1 + x + 0.7, RL_R + h + 0.04, z + 0.5, M.rlDark); }
  },
};
RL_BUILD.box2 = RL_BUILD.box;
function rlCar(C, g, out) { const M = MATS, p = rlPen(g, out); RL_BUILD[C.k](p, C, M, rlRnd(C.i)); const N = RL_CAR[C.i + 1]; if (N) rlGang(p, C, N, M); }

// 第七號水井站:月台、候車亭、水塔、圍牆與站門
function rlStation(g, out) {
  const M = MATS, p = rlPen(g, out), S = RL_ST0, F = RL_F, f = rlRnd(77), cx = S.cx, gx = cx + 4;
  p.s(S.x1, -0.4, RL_O, S.x2, F, S.z2 + 0.6, M.rlConc, 'concrete', 3); p.v(S.x1, F, RL_O + 0.02, S.x2, F + 0.012, RL_O + 0.32, M.rlYel, 1);
  const wall = (x1, z1, x2, z2, h = 3.4) => p.s(x1, F, z1, x2, F + h, z2, M.rlConc, 'concrete', 3); wall(S.x1, S.z2, gx - 2.4, S.z2 + 0.4); wall(gx + 2.4, S.z2, S.x2, S.z2 + 0.4); wall(S.x1 - 0.4, 3.4, S.x1, S.z2 + 0.4, 2.6); wall(S.x2, 3.4, S.x2 + 0.4, S.z2 + 0.4, 2.6); wall(gx - 2.9, S.z2 - 0.2, gx - 2.4, S.z2 + 0.6, 4); wall(gx + 2.4, S.z2 - 0.2, gx + 2.9, S.z2 + 0.6, 4); p.v(gx - 2.9, F + 4, S.z2 - 0.2, gx + 2.9, F + 4.5, S.z2 + 0.6, M.rlConc, 3); p.face(gx, F + 4.25, S.z2 - 0.22, 4, 0.42, Math.PI, rlSign('gate', 640, 72, [['出站　沙漠公路', 320, 38, 44]], '#26343a'));
  for (const x of [S.x1, S.x2 - 0.1]) for (const z of [2.75, 3.3]) p.rod([x, F, z], [x, F + 1.2, z], 0.03, M.rlYel);
  // 候車亭
  const a = cx - 17, b = cx - 7; for (const [x, z] of [[a, 9], [b, 9], [a, 15], [b, 15]]) p.s(x - 0.15, F, z - 0.15, x + 0.15, F + 3, z + 0.15, M.rlRust, 'container', 1); p.s(a - 0.6, F + 3, 8.4, b + 0.6, F + 3.18, 15.6, M.rlRoof, 'container', 3); wall(a, 15, b, 15.2, 3); p.s(a + 1, F, 14, b - 1, F + 0.46, 14.6, M.rlWood, 'wood', 1); p.face((a + b) / 2, F + 1.8, 14.98, 3.6, 1.5, Math.PI, rlSign('time', 640, 270, [['第七號水井站', 320, 46, 50, '#ffd27a'], ['停車七分鐘　加水', 320, 116, 38], ['下一站　沙漠中央站', 320, 172, 38], ['乘客請勿下車', 320, 230, 38, '#ff9a7a']], '#26343a'));
  // 水塔、水泵、補給品
  const w = cx + 15; for (const [q, r] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) { p.rod([w + q, F, 12 + r], [w + q * 0.8, F + 6, 12 + r * 0.8], 0.14, M.rlRust); p.box(w + q - 0.2, F, 12 + r - 0.2, w + q + 0.2, F + 3, 12 + r + 0.2, 'container'); } p.c(2.3, 3, 'y', M.rlRust, w, F + 7.5, 12, 26); p.c(0.16, 6, 'y', M.rlSt, w, F + 3, 12, 12); p.rod([w, F + 6.2, 12], [w - 3, F + 5.2, 3.6], 0.13, M.rlSt);
  for (const [x, z, h] of [[-3, 7.4, 1], [-1.8, 7.6, 0.8], [6.4, 13.4, 1.1], [7.8, 13.2, 1.1], [7.1, 14.6, 0.9], [-4, 19, 1], [12, 19.4, 1.2], [18, 6.6, 1]]) p.s(cx + x - 0.6, F, z - 0.55, cx + x + 0.6, F + h, z + 0.55, M.rlWood, 'wood', 1.2); for (let i = 0; i < 9; i++) { const x = cx - 20 + (i % 5) * 0.7, z = 19 + (i / 5 | 0) * 0.7; p.c(0.3, 0.9, 'y', i % 2 ? M.rlBlu : M.rlSeat2, x, F + 0.45, z, 18); p.box(x - 0.3, F, z - 0.3, x + 0.3, F + 0.9, z + 0.3, 'container'); }
  for (const x of [-19, 19]) for (const z of [3.6, 21.6]) { p.rod([cx + x, F, z], [cx + x, F + 5, z], 0.07, M.rlDark); p.b(0.7, 0.16, 0.4, ckLit(0xffb868, 1.4), cx + x, F + 5, z); p.box(cx + x - 0.12, F, z - 0.12, cx + x + 0.12, F + 3, z + 0.12, 'container'); } for (let i = 0; i < 6; i++) { const s = f(1.2, 2.8); p.face(cx + f(-18, 18), F + 0.014 + i * 0.001, f(5, 21), s * 1.4, s, 0, M.rlBlood, -Math.PI / 2); }
  rlRoad(p, M, f);
}
// 站門外:一條燒過的街,一台翻倒的公車擋住視線;繞過去才看到路斷了
function rlRoad(p, M, f) {
  const F = RL_F, { x: gx, w: W, z2: Z, bus: B } = RL_RD, z0 = RL_ST0.z2 + 0.6, wall = (x1, z1, x2, z2, h, m = M.rlConc) => p.s(x1, F, z1, x2, F + h, z2, m, 'concrete', 3);
  p.s(gx - W - 6, -0.4, z0, gx + W + 6, F, Z - 2, M.rlConc, 'concrete', 3); p.v(gx - 4.6, F, z0, gx + 4.6, F + 0.012, Z - 3, M.rlDark, 6);
  for (let z = z0 + 2; z < Z - 5; z += 4) p.v(gx - 0.09, F + 0.012, z, gx + 0.09, F + 0.022, z + 1.9, M.rlPaper);
  // 兩邊的房子:燒空的一樓店面,門窗只剩黑洞,屋頂塌了
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const a = z0 + i * 6.2, b = a + 5.9, h = [4.6, 3.4, 5.2, 2.7][(i + (s > 0 ? 2 : 0)) % 4], x = gx + s * W, x1 = Math.min(x, x + s * 0.4), x2 = Math.max(x, x + s * 0.4), d = a + 1.1, e = a + 2.5, k = a + 3.4, q = a + 5.1, bk = x + s * 2.6;
    wall(x1, a, x2, d, h); wall(x1, e, x2, k, h); wall(x1, q, x2, b, h); wall(x1, k, x2, q, 1); p.v(x1, F + 2.3, d, x2, F + h, q, M.rlConc, 3); p.box(x1 - 0.1, F, d, x2 + 0.1, F + 3, q, 'concrete');
    p.v(Math.min(bk, bk + s * 0.2), F, a, Math.max(bk, bk + s * 0.2), F + h * 0.8, b, M.rlDark, 3); for (const z of [a, b - 0.2]) p.v(Math.min(x, x + s * 5), F, z, Math.max(x, x + s * 5), F + h - 0.4, z + 0.2, M.rlConc, 3);
    for (let n = 0; n < 4; n++) p.rod([x + s * f(0, 1), F + h + f(-0.6, 0.2), a + f(0.4, 5)], [x + s * f(2, 5), F + f(0.6, 3), a + f(0.4, 5)], 0.09, M.rlDark);
    p.face(x - s * 0.02, F + 2.75, (d + q) / 2, 3.4, 0.6, -s * Math.PI / 2, rlSign('shop' + (s > 0 ? i + 4 : i), 384, 68, [[['水站宿舍', '修車', '雜貨', '旅客休息室', '診所', '茶館', '五金', '轉運行'][s > 0 ? i + 4 : i], 192, 36, 44]], ['#3a2a20', '#26343a', '#402820'][i % 3]));
  }
  // 房子後面到盡頭:矮護欄 (外面就是火)
  const ze = z0 + 4 * 6.2 - 0.3; for (const s of [-1, 1]) { const x = gx + s * W; p.v(x - 0.18, F, ze, x + 0.18, F + 0.85, Z - 2.4, M.rlConc, 2); p.box(x - 0.2, F, ze, x + 0.2, F + 3.4, Z - 2, 'concrete'); } p.box(gx - W, F, Z - 2.9, gx + W, F + 3.4, Z - 2.5, 'concrete');
  for (let i = 0; i < 7; i++) { const x = gx - W + 1.3 + i * 2.7, q = p.b(2.5, 0.5, f(1.4, 3), M.rlConc, x, F - 0.45 - f(0, 0.5), Z - 1.4 + f(-0.3, 0.6), f(-0.2, 0.2), f(-0.12, 0.12)); if (q) q.rotation.x = f(0.25, 0.7); }   // 斷掉的路面
  // 翻倒的公車:只剩右邊一個缺口
  { const a = gx - W + 0.3, b = gx + 4.4, y = F + 2.5; p.s(a, F + 0.05, B, b, y, B + 2.9, M.rlExt, 'container', 3); p.v(a - 0.02, F + 1.8, B + 0.7, b + 0.02, F + 2.15, B + 2.92, M.rlBlu); p.v(a + 0.1, F + 0.15, B - 0.05, b - 0.1, y - 0.1, B, M.rlDark); for (let i = 0; i < 7; i++) p.v(a + 0.9 + i * 1.9, F + 0.2, B - 0.12, a + 1.02 + i * 1.9, y - 0.15, B - 0.04, M.rlSt); p.c(0.34, 1.9, 'x', M.rlRust, (a + b) / 2 + 1, F + 0.62, B - 0.25, 16); p.rod([a + 3, F + 1.95, B - 0.2], [b - 0.2, F + 1.95, B - 0.2], 0.07, M.rlRust); p.v(b, F + 0.35, B + 0.9, b + 0.03, y - 0.3, B + 2, M.rlGlass); for (const u of [F + 0.5, F + 2]) p.v(b, u, B + 0.35, b + 0.06, u + 0.22, B + 0.6, M.rlPaper); for (let i = 0; i < 6; i++) p.v(a + 1 + i * 2.1, y, B + 0.5, a + 2.6 + i * 2.1, y + 0.02, B + 1.5, M.rlDark); for (const x of [a + 2.4, b - 2.6]) for (const u of [F + 0.6, F + 2]) { p.c(0.52, 0.3, 'z', M.rlDark, x, u, B - 0.16, 20); p.c(0.22, 0.32, 'z', M.rlSt, x, u, B - 0.18, 14); } p.rod([a + 2.4, F + 1.3, B - 0.1], [b - 2.6, F + 1.3, B - 0.1], 0.1, M.rlSt); }
  // 燒掉的車、散落的行李、封路的拒馬
  for (const [x, z, r] of [[gx - 5.6, 32.6, 0.2], [gx + 5.8, 37.4, -0.3], [gx - 4.6, 53, 0.5]]) { p.b(4.1, 0.62, 1.8, M.rlDark, x, F + 0.62, z, r); p.b(2, 0.6, 1.6, M.rlRust, x - 0.2, F + 1.2, z, r); p.box(x - 1.9, F, z - 1.1, x + 1.9, F + 1.4, z + 1.1, 'container'); for (const q of [-1.3, 1.3]) for (const w of [-0.85, 0.85]) p.c(0.33, 0.2, 'z', M.rlDark, x + q * Math.cos(r) + w * Math.sin(r), F + 0.33, z - q * Math.sin(r) + w * Math.cos(r), 14); }
  for (let i = 0; i < 16; i++) p.b(f(0.35, 0.75), f(0.2, 0.45), f(0.3, 0.5), [M.rlWood, M.rlSeat2, M.rlGrn, M.rlBlu][i % 4], gx + f(-7.5, 7.5), F + 0.16, f(27, 60), f(0, 3)); for (let i = 0; i < 9; i++) { const s = f(1.4, 3); p.face(gx + f(-6, 7), F + 0.026 + i * 0.001, f(27, 60), s * 1.3, s, 0, M.rlBlood, -Math.PI / 2); }
  for (const x of [gx + 5.4, gx + 7.9]) { p.b(2, 0.22, 0.06, M.rlYel, x, F + 0.95, 49.6, 0.1); for (const q of [-0.8, 0.8]) p.rod([x + q, F, 49.3], [x + q, F + 1.1, 49.7], 0.03, M.rlDark); }
  for (const s of [-1, 1]) { p.rod([gx + s * 3.4, F, 60], [gx + s * 3.4, F + 4.2, 60], 0.08, M.rlSt); } p.v(gx - 4, F + 3, 59.94, gx + 4, F + 4.6, 60.04, M.rlDark); p.face(gx, F + 3.8, 59.92, 7.9, 1.5, Math.PI, rlSign('road', 1024, 194, [['沙漠公路', 512, 58, 64, '#ffd27a'], ['沙蘭港 212 公里　← 　前方道路封閉', 512, 140, 46]], '#1f3a34'));
}
// 終點站 (只在結尾出現):原點在止衝擋,車從 -x 撞進來
function rlTerminal(g) {
  const M = MATS, p = rlPen(g, null), f = rlRnd(99); p.v(-70, -0.4, 4, 40, 1.3, 22, M.rlConc, 3); p.v(-70, -0.4, -22, 40, 1.3, -4, M.rlConc, 3); p.v(0, 0, -3, 1.6, 2, 3, M.rlYel, 1); p.v(14, 0, -30, 18, 15, 30, M.rlConc, 4); p.v(4, 14, -30, 18, 15, 30, M.rlRoof, 4);
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const x = -64 + i * 12; p.v(x - 0.3, 1.3, s * 9 - 0.3, x + 0.3, 11, s * 9 + 0.3, M.rlRust, 2); p.rod([x, 11, s * 9], [x, 15, 0], 0.22, M.rlRust); p.rod([x, 8, s * 9], [x, 11.6, s * 4], 0.12, M.rlRust); } for (const s of [-1, 1]) for (let i = 0; i < 6; i++) if (f(0, 1) > 0.25) { const q = p.b(11.6, 0.1, 10.4, M.rlRoof, -58 + i * 12, 13.2, s * 5); if (q) q.rotation.x = s * 0.42; }
  p.face(13.9, 8.6, 0, 15, 3, -Math.PI / 2, rlSign('term', 1024, 204, [['沙漠中央站', 512, 104, 130]], '#26343a')); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) p.v(-60 + i * 14, 11, s * 6 - 0.2, -58 + i * 14, 11.2, s * 6 + 0.2, ckLit(0xffd49a, 1.3)); for (let i = 0; i < 9; i++) p.v(13.8, 2 + (i % 3) * 3.4, -24 + i * 5.6, 13.95, 4 + (i % 3) * 3.4, -21 + i * 5.6, i % 2 ? ckLit(0xffc47a, 0.7) : M.rlDark);
}
function buildLieche() {
  BLOCK_Y = 0; rlMats(); RLX.doors = []; RLX.stn = []; const L = []; for (const C of RL_CAR) rlCar(C, null, L); boxes.push(...L); rlStation(null, RLX.stn); boxes.push(...RLX.stn);
  RLX.gate = [{ min: { x: RL_RD.x - 2.4, y: RL_F, z: RL_ST0.z2 }, max: { x: RL_RD.x + 2.4, y: RL_F + 3.4, z: RL_ST0.z2 + 0.4 }, mat: 'container' }];   // 站門:打開以前擋著 (尋路時當作通的)
  for (const x of RL_SD) RLX.doors.push({ min: { x: x - 1.1, y: RL_F, z: RL_W }, max: { x: x + 1.1, y: RL_F + 2.2, z: RL_O }, mat: 'container' });
}
