'use strict';
// ======================================================================
//  第十五章的機制:氧氣、破口進水、封艙注水、背氣瓶的潛水員、反相 (phase)、深潛艇 (結尾)
//   海床上 (或水淹過頭) 氧氣約 30 秒用完,走進氣罩、回到艙裡就補滿;用完會一直受傷
//   艙室不時破裂:水 40 秒漲到胸口以上,大家都變慢;站在破口旁邊會自動堵 (人越多越快),堵好水就退
//   通道門邊的控制盒按 E:兩邊的門關上、灌滿海水,裡面的感染者淹死 (裡面有隊友就不能按)
//   ZM.dq = { rm[] 每間艙的水, lk[] 每條通道上次注水的時間, V 畫面 };a.dqO = 氧氣 0~100 (主機計算)
// ======================================================================
const DQ_O2 = 30, DQ_FILL = 40, DQ_WMAX = 1.75, DQ_PATCH = 4, DQ_LKT = 11, DQ_LKCD = 40, DQ_BLAST = 4.2;
const DQ_VT = 10, DQ_VR = 2.7;   // 熱泉:每 10 秒噴一次 (照遊戲時間算,大家同步)、範圍
// 每間艙的出入口 [x, z, 往外的方向 x, z, 半寬, 水往外流多遠]
const DQ_OUT = [
  [[-92, 0, -1, 0, 2, 7], [-60, 0, 1, 0, 2, 7], [-76, -16, 0, -1, 2, 7]],
  [[-46, 0, -1, 0, 2, 7], [-10, 0, 1, 0, 3, 7], [-28, -20, 0, -1, 2, 7]],
  [[-28, -34, 0, 1, 2, 7], [-46, -50, -1, 0, 2, 7]],
  [[90, 0, -1, 0, 3, 7], [104, 18, 0, 1, 2, 7], [122, 0, 1, 0, 2, 7], [120, -18, 0, -1, 2, 7]],
  [[104, 30, 0, -1, 2, 7], [130, 33, 1, 0, 3, 4]],
  [[-92, -44, 1, 0, 2, 7]],
  [[146, 0, -1, 0, 2, 7], [163, -18, 0, -1, 3, 7]],
  [[122, -67, 1, 0, 3, 7], [120, -48, 0, 1, 2, 7]],
];
const dqOn = () => game.mode === 'zm' && CUR_MAP === 'shenting' && !!ZM.dq;
const dqLast = () => ZM.stage >= ZM.pts.length - 1;
const dqBell = (x, z) => DQ_BELL.some(b => Math.hypot(b[0] - x, b[1] - z) < DQ_BELLR);
const dqSeaAt = (x, z, p = 0) => dqIn(DQ_SEA, x, z, p) || dqIn(DQ_TR, x, z, p);
const dqSea = a => dqOn() && dqSeaAt(a.pos.x, a.pos.z);
// 熱泉 i 現在的狀態:1 正在噴、0~1 快要噴 (發亮)、0 沒事
const dqVent = i => { const k = (game.time + i * 3.7) % DQ_VT; return k < 1.8 ? 1 : k > DQ_VT - 1.7 ? (k - DQ_VT + 1.7) / 1.7 * 0.8 : 0; };
// 這個位置的水有多高
function dqWater(x, z) {
  if (!dqOn()) return 0; let w = 0;
  ZM.dq.rm.forEach((R, i) => {
    if (R.w < 0.02) return; if (dqIn(DQ_ROOM[i].r, x, z)) { w = Math.max(w, R.w); return; }
    for (const [ox, oz, dx, dz, hw, len] of DQ_OUT[i]) { const s = (x - ox) * dx + (z - oz) * dz, q = Math.abs((x - ox) * dz - (z - oz) * dx); if (s >= 0 && s < len && q < hw) w = Math.max(w, R.w * (1 - s / len)); }
  });
  return w;
}
const dqDeep = a => a.pos.y + (a.downed ? 0.4 : a.eyeH || 1.6) < dqWater(a.pos.x, a.pos.z) + 0.04;   // 頭在水面下
const dqWet = a => dqOn() && !a.zBd && ((dqSea(a) && !dqBell(a.pos.x, a.pos.z)) || dqDeep(a));
const dqSpd = a => !dqOn() || a.zBd ? 1 : (dqSea(a) ? 0.8 : 1) * (1 - 0.42 * clamp((dqWater(a.pos.x, a.pos.z) - a.pos.y) / 1.2, 0, 1));
const dqSlow = z => dqOn() ? z.dqS || 1 : 1;                 // 主機每 0.25 秒更新
function dqMoveMod(a, dt) { if (dqOn() && !a.onGround && dqSea(a)) a.vel.y += G * dt * 0.62; }   // 海裡跳得高、落得慢

// 室內的水:去掉海浪的白沫,反光也收斂
function dqCalm(m) { const f = m.onBeforeCompile; m.envMapIntensity = 0.35; m.roughness = 0.12; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('clamp(fo, 0.0, 0.85)', '0.0').replace('0.7 + h * 0.34', '0.75 + h * 0.2'); }; return m; }

// ---- 音效 ----
SFX.dqAlarm = [1, sr => { const o = DSP.arr(sr, 1.5); for (const t of [0, 0.75]) for (const [f, a] of [[330, 1], [392, 0.7], [660, 0.3]]) DSP.mix(o, sN(sr, 0.6, { type: 'bp', f0: f, q: 30, attack: 0.02, hold: 0.4, decay: 0.12 }), t * sr, a); return DSP.fade(DSP.norm(o, 0.75), sr, 0.1); }];
SFX.dqCreak = [2, sr => { const o = DSP.arr(sr, 2.8), r = rand(0.85, 1.15); DSP.mix(o, sN(sr, 2.6, { type: 'bp', f0: 74 * r, f1: 52 * r, q: 16, attack: 0.5, hold: 0.8, decay: 0.9 }), 0, 1); DSP.mix(o, sGR(sr, 2, { count: 34, glen: 0.05, f0: 210 * r, f1: 520 * r, spread: 0.4 }), 0.35 * sr, 0.5); return DSP.fade(DSP.norm(o, 0.85), sr, 0.4); }];
SFX.dqSpray = [2, sr => { const o = sN(sr, 1.3, { type: 'bp', f0: 2300, f1: 2000, q: 0.5, attack: 0.18, hold: 0.8, decay: 0.3 }); DSP.mix(o, sN(sr, 1.3, { type: 'lp', f0: 420, attack: 0.2, hold: 0.7, decay: 0.3 }), 0, 0.7); return DSP.fade(DSP.norm(o, 0.7), sr, 0.3); }];
SFX.dqBreath = [2, sr => { const o = DSP.arr(sr, 2.6); DSP.mix(o, sN(sr, 0.9, { type: 'bp', f0: 900, f1: 1500, q: 1.6, attack: 0.3, hold: 0.25, decay: 0.2 }), 0, 0.7); DSP.mix(o, sGR(sr, 1.1, { count: 30, glen: 0.05, f0: 260, f1: 620, spread: 0.7 }), 1.25 * sr, 0.8); return DSP.fade(DSP.norm(o, 0.6), sr, 0.2); }];
SFX.dqFlood = [1, sr => { const o = sN(sr, 5.2, { type: 'lp', f0: 380, f1: 900, attack: 0.5, hold: 3.2, decay: 1.2 }); DSP.mix(o, sN(sr, 5, { type: 'bp', f0: 1200, q: 0.5, attack: 0.3, hold: 2.6, decay: 1.6 }), 0, 0.4); return DSP.fade(DSP.norm(o, 0.85), sr, 0.8); }];

function dqClear() {
  const Y = ZM.dq; if (Y && CUR_THEME) { scene.fog.density = CUR_THEME.fogD; scene.fog.color.copy(FOG_COLOR); }
  if (Y) { for (const L of Y.V.locks) dqDoor(L, false); if (NAV.pen && Y.pen === NAV.pen) { NAV.pen = null; NAV.penFor = null; } dqMuffle(false); }
  for (const a of actors) { a.dqO = 100; a.dqTank = 0; a.dqUp = 0; a.dqS = 1; }
  for (const id of ['dqBar', 'dqMask', 'dqWave']) { const e = $(id); if (e) e.style.display = 'none'; }
  ZM.dq = null;
}
function dqMuffle(on) { const V = ZM.dq && ZM.dq.V; if (!V || V.muf === on) return; V.muf = on; if (!Snd.mfl) return; const f = Snd.mfl.frequency, t = Snd.ctx.currentTime; f.cancelScheduledValues(t); f.setTargetAtTime(on ? 1150 : 20000, t, 0.12); }

// 還沒開的區域、注水通道、氣罩裡不生感染者;走過的艙不再從背後來太遠
function dqSpawnBlock(n) {
  const s = ZM.stage | 0, x = n.x, z = n.z; if (s < dqNeed(x, z) || DQ_LOCK.some(L => dqIn(L.r, x, z, 1)) || dqBell(x, z)) return true;
  if (dqIn(DQ_SEA, x, z, 1)) return s < 5 || s > 6; if (dqIn(DQ_TR, x, z, 1)) return s < 9 || s > 10;
  if (s >= 11) return x < 86 || x > 136; if (s === 10) return z > -48; if (s === 9) return x < 146; if (s >= 7) return x < 86; if (s >= 5) return true; return x > -12 && Math.abs(z) < 4;
}
// 海床:從沙裡爬起來 (有霧,不需要完全躲在視線外)
function dqSeaSpot(minD, maxD) {
  if (!dqOn()) return null; const sv = zmSv().filter(zmUp), w = sv.find(dqSea); if (!w) return null; const R = dqIn(DQ_TR, w.pos.x, w.pos.z) ? DQ_TR : DQ_SEA;
  for (let k = 0; k < 50; k++) {
    const x = rand(R[0] + 3, R[2] - 3), z = rand(R[1] + 3, R[3] - 3), d = Math.min(...sv.map(s => Math.hypot(s.pos.x - x, s.pos.z - z))); if (d < Math.min(minD, 17) || d > Math.min(maxD, 40) || dqBell(x, z) || !boxFree(x, z, 0.4, 0.1, 1.8)) continue;
    const n = nearestNode(x, z, 0); if (!n || Math.hypot(n.x - x, n.z - z) > 2 || !dqIn(R, n.x, n.z)) continue; return { x: n.x, y: 0, z: n.z, mud: 1 };
  } return null;
}
function dqRise(z) { z.stunT = Math.max(z.stunT || 0, game.time + 0.8); const k = z.zkind === 'common' && !z.zCrawl && Math.random() < 0.45 ? 1 : 0; dqRiseFx(z, k); NET.ev({ t: 'dqr', i: z.nid, k }); }
function dqRiseFx(z, k) {
  z.dqUp = game.time; z.dqTank = k; const p = z.pos; if (!nearCam(p, 45)) return; Snd.play('land', { pos: p.clone(), vol: 0.7, rate: 0.6, range: 14 });
  for (let i = 0; i < 14; i++) PS.soft.spawn(new V3(p.x + rand(-0.6, 0.6), rand(0, 0.5), p.z + rand(-0.6, 0.6)), new V3(rand(-0.8, 0.8), rand(0.3, 1.3), rand(-0.8, 0.8)), [0.32, 0.36, 0.32], rand(1.2, 2.4), 0.3, 1.4, 0.4, 0, 1.2);
}
// 背後的氣瓶:從背後打中就炸
function dqHurt(v, att, part, dir, wid) {
  if (!v.dqTank || !dqOn() || NET.client || !dir || part === 'head' || part === 'legs') return 1;
  const f = fwd(v.yaw, 0); if (wid !== 'he' && wid !== 'barrel' && wid !== '氣瓶' && dir.x * f.x + dir.z * f.z < 0.15) return 1;
  v.dqTank = 0; ZM.dq.pop.push({ p: v.pos.clone(), a: att && att.team === 'CT' ? att : null, t: game.time + (wid === '氣瓶' ? 0.12 : 0) }); return 6;
}
function dqPopFx(p) {
  const c = p.clone(); c.y += 1.2; if (!nearCam(c, 60)) return; Snd.play('explosion', { pos: c, vol: 0.55, rate: 1.5, range: 22 });
  for (let i = 0; i < 26; i++) PS.soft.spawn(new V3(c.x + rand(-0.4, 0.4), c.y + rand(-0.4, 0.4), c.z + rand(-0.4, 0.4)), new V3(rand(-4, 4), rand(-1, 4), rand(-4, 4)), [0.75, 0.9, 0.92], rand(0.5, 1.3), 0.15, 0.7, 0.5, -0.12, 2.4);
}

// ---------------------------------------------------------------------
//  場景
// ---------------------------------------------------------------------
// 坐著的監聽員 (姿勢烤成靜態網格)
function dqSeated() {
  if (CAST.dqP) return CAST.dqP; const C = SKINS.CT, out = [];
  const pose = lean => sk => { sk.spine.rotation.x = -0.1 - lean; sk.head.rotation.set(-0.3, 0, 0); for (const s of [-1, 1]) solveArm(sk.armM['u' + (s)], sk.armM['f' + (s)], new V3(s * 0.205, 0, 0), new V3(s * 0.16, -0.22, -0.4), s); for (const s of ['L', 'R']) { sk.legs[s].thigh.rotation.set(1.5, 0, s === 'L' ? -0.08 : 0.08); sk.legs[s].knee.rotation.x = -1.5; } };
  for (const [n, sk, l] of [['h0', null, 0.1], ['h0', { shirt: 1 }, 0.25], ['s0', C[0], 0.05], ['h0', { shirt: 2 }, 0.18]]) { let g = null; try { g = CAST.corpse(n, pose(l)); } catch (e) { g = null; } if (g) { const P = g.attributes.position; let k = 0; for (let i = 1; i < P.count; i++) if (P.getY(i) > P.getY(k)) k = i; out.push({ top: [P.getY(k), P.getZ(k)], geo: g, mat: bkCloth(CAST.mat(n, sk, {}), sk && sk.shirt) }); } }
  return out.length ? CAST.dqP = out : out;
}
const DQ_SEAT = [];   // [x, z, yaw]:朝著各自的控制台
for (let i = 0; i < 4; i++) DQ_SEAT.push([103.6 + i * 1.6, -15.9, 0]); for (let i = 0; i < 3; i++) DQ_SEAT.push([96.4 + i * 1.6, -15.9, 0], [111.8 + i * 1.6, -15.9, 0], [95.4 + i * 1.6, 15.9, Math.PI], [112.9 + i * 1.6, 15.9, Math.PI], [119.9, 5.4 + i * 1.6, -Math.PI / 2]);
DQ_SEAT.push([119.9, -7.8, -Math.PI / 2], [119.9, -6.2, -Math.PI / 2], [106, 0.6, 0]);

function shentingScene() {
  const root = campaignGroup(scene); zmMats();
  const Y = ZM.dq = { rm: DQ_ROOM.map(() => ({ s: 0, l: 0, w: 0, p: 0 })), lk: DQ_LOCK.map(() => 0), pop: [], nt: 0, last: -1 }, V = Y.V = { root, st: 0, fog: 0, it: null, stg: -1, muf: false };
  if (!NET.client) { Y.pen = NAV.pen = new Float32Array(NAV.nodes.length); NAV.penFor = NAV.nodes; }
  const st = ckSteel(), blk = ckBlack(), yel = ckPaint(0xc89a24, 0.25, 0.5, 0.7), teal = MATS.dqTeal || st, wm = V.wm = MATS.dqFlood || (MATS.dqFlood = dqCalm(LOOK.water(0x123a40))); wm.transparent = true; wm.opacity = 0.84;
  // 每間艙的水面 (出入口外是往下流的斜面)、破口、警示燈
  V.rooms = DQ_ROOM.map((R, i) => {
    const [x1, z1, x2, z2] = R.r, g = campaignGroup(root), P = [], I = [], quad = (a, b, c, d) => { const n = P.length / 3; P.push(...a, ...b, ...c, ...d); I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    quad([x1, 1, z2], [x2, 1, z2], [x2, 1, z1], [x1, 1, z1]);
    for (const [ox, oz, dx, dz, hw, len] of DQ_OUT[i]) { const nx = -dz * hw, nz = dx * hw, fx = ox + dx * len, fz = oz + dz * len; quad([ox - nx, 1, oz - nz], [ox + nx, 1, oz + nz], [fx + nx, 0, fz + nz], [fx - nx, 0, fz - nz]); }
    const G0 = new THREE.BufferGeometry(); G0.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G0.setIndex(I); G0.computeVertexNormals(); { const N = G0.attributes.normal; for (let k = 0; k < N.count; k++) N.setXYZ(k, 0, 1, 0); }
    const w = new THREE.Mesh(G0, wm); w.material.side = THREE.DoubleSide; w.visible = false; g.add(w);
    const lamp = new THREE.MeshBasicMaterial({ color: 0x401008 }), H = [4.2, 8, 6.2, 6.2, 7.2, 5.2, 6.4, 6.6][i]; for (const [x, z] of [[(x1 + x2) / 2 - 6, (z1 + z2) / 2], [(x1 + x2) / 2 + 6, (z1 + z2) / 2]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), lamp); b.position.set(x, H - 0.55, z); g.add(b); }
    const leaks = R.leak.map(([x, z, y, dx, dz]) => { const q = campaignGroup(g, x, y, z); q.rotation.y = Math.atan2(dx, dz); const c = new THREE.Mesh(new THREE.CircleGeometry(0.5, 9), blk); c.scale.set(1.5, 0.6, 1); c.position.z = 0.03; q.add(c); const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.55, 2.6, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xbfe6ea, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide })); jet.position.set(0, -0.75, 0.75); jet.rotation.x = -0.75; q.add(jet); const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.72, 32), new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.05 - y, 1.4); q.add(ring); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.4, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xff8a4a, transparent: true, opacity: 0.35, depthWrite: false })); pole.position.set(0, 1.7 - y, 1.4); q.add(pole); q.visible = false; return { g: q, jet, ring, pole, at: new V3(x + dx * 1.4, 0, z + dz * 1.4), p: new V3(x + dx * 0.2, y, z + dz * 0.2), dx, dz }; });
    return { g, w, lamp, leaks };
  });
  // 封艙注水:兩端的水密門 (平常收在上面)、門外的控制盒、灌進來的水
  V.locks = DQ_LOCK.map((L, i) => {
    const [x1, z1, x2, z2] = L.r, doors = L.door.map(([a, b, c, d]) => {
      const w = c - a, dd = d - b, ax = w > dd, g = campaignGroup(root, (a + c) / 2, 3.1, (b + d) / 2), k = new THREE.Group(), W = ax ? w : dd; lb(k, W, 3.05, 0.22, teal, 0, 1.52, 0); for (const y of [0.5, 1.52, 2.55]) lb(k, W, 0.16, 0.32, yel, 0, y, 0); for (const s of [-0.32, 0.32]) lb(k, 0.16, 3.05, 0.3, st, s * W, 1.52, 0);
      for (const s of [-1, 1]) { const r = campaignRing(k, 0.42, 0.05, yel, 0, 1.52, s * 0.26); void r; for (let j = 0; j < 3; j++) lb(k, 0.8, 0.05, 0.05, yel, 0, 1.52, s * 0.26).rotation.z = j * Math.PI / 3; } const m = ckMerge(k); if (!ax) m.rotation.y = Math.PI / 2; g.add(m); return { g, b: { min: { x: a, y: 0, z: b }, max: { x: c, y: 3.1, z: d }, mat: 'metal' } };
    });
    const pan = L.pan.map(([x, z, ry]) => { const g = campaignGroup(root, x, 1.35, z), k = new THREE.Group(); g.rotation.y = ry; lb(k, 0.62, 0.86, 0.18, yel, 0, 0, 0); lb(k, 0.5, 0.5, 0.05, blk, 0, 0.06, 0.1); ckCyl(k, 0.15, 0.13, 0.1, 'z', st, 0, 0.06, 0.15, 18); lb(k, 0.09, 1.3, 0.05, st, 0, 1.0, -0.07); g.add(ckMerge(k)); const lm = new THREE.MeshBasicMaterial({ color: 0x4dffb0 }), b = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 16).rotateX(Math.PI / 2), lm); b.position.set(0, 0.06, 0.22); g.add(b); const t = metroLabel(g, '封艙注水', 0.74, '#ffdc92', 1.1); void t; return { lm, x, z }; });
    const w = new THREE.Mesh(new THREE.BoxGeometry(x2 - x1 - 0.06, 1, z2 - z1 - 0.06).translate(0, 0.5, 0), std({ color: 0x1f5a62, transparent: true, opacity: 0.72, roughness: 0.15, depthWrite: false })); w.position.set((x1 + x2) / 2, 0.02, (z1 + z2) / 2); w.visible = false; root.add(w); return { doors, pan, w, L, shut: false };
  });
  // 二十二個監聽員,耳機還戴著
  { const P = dqSeated(), g = V.crew = campaignGroup(root), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), one = new V3(1, 1, 1), ch = new THREE.Group();
    P.forEach((p, k) => { const L = DQ_SEAT.filter((_, i) => i % P.length === k), m = new THREE.InstancedMesh(p.geo, p.mat, L.length); L.forEach(([x, z, ry], i) => m.setMatrixAt(i, M.compose(new V3(x, 0.02, z), Q.setFromEuler(E.set(0, ry, 0)), one))); m.castShadow = true; m.frustumCulled = false; g.add(m); });
    const hp = new THREE.Group(); DQ_SEAT.forEach(([x, z, ry], i) => { const p = P[i % P.length]; if (!p) return; const c = new THREE.Group(), y = p.top[0] - 0.115, zz = p.top[1] - 0.01, b = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.012, 6, 18, Math.PI), blk); b.position.set(0, y + 0.01, zz); c.add(b); for (const s of [-1, 1]) { ckCyl(c, 0.045, 0.04, 0.04, 'x', blk, s * 0.108, y - 0.02, zz, 14); ckCyl(c, 0.03, 0.03, 0.045, 'x', yel, s * 0.115, y - 0.02, zz, 12); } c.position.set(x, 0.02, z); c.rotation.y = ry; hp.add(c); }); g.add(ckMerge(hp));
    for (const [x, z, ry] of DQ_SEAT) { const c = new THREE.Group(); lb(c, 0.46, 0.07, 0.46, teal, 0, 0.42, 0.05); lb(c, 0.46, 0.55, 0.07, teal, 0, 0.78, 0.28); ckCyl(c, 0.05, 0.05, 0.4, 'y', st, 0, 0.2, 0.05, 8); ckCyl(c, 0.24, 0.24, 0.04, 'y', blk, 0, 0.03, 0.05, 12); c.position.set(x, 0, z); c.rotation.y = ry; ch.add(c); } root.add(ckMerge(ch)); }
  // 潛水員背後的氣瓶
  { const k = new THREE.Group(), or = ckPaint(0xd0521a, 0.25, 0.5, 0.7); for (const s of [-0.09, 0.09]) { ckCyl(k, 0.08, 0.08, 0.5, 'y', or, s, 0, 0, 12); ckCyl(k, 0.03, 0.05, 0.1, 'y', st, s, 0.3, 0, 8); } lb(k, 0.34, 0.05, 0.16, blk, 0, 0.12, 0); lb(k, 0.34, 0.05, 0.16, blk, 0, -0.14, 0); V.tankSrc = ckMerge(k); V.tanks = []; }
  // 它
  V.giant = dqGiant(); V.giant.visible = false; root.add(V.giant);
  // 熱泉口的紅光
  V.vents = DQ_VENT.map(([x, z]) => { const m = new THREE.SpriteMaterial({ map: ydGlow(), color: 0xff7a30, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.2, fog: false }), s = new THREE.Sprite(m); s.position.set(x, 1.3, z); root.add(s); const r = new THREE.Mesh(new THREE.RingGeometry(DQ_VR - 0.16, DQ_VR, 40), new THREE.MeshBasicMaterial({ color: 0xff7a30, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.06, z); root.add(r); return { s, m, r, on: 0 }; });
  // 氣罩裡的暖光、警示燈
  V.bl = [0, 1].map(() => { const l = new THREE.PointLight(0xc8fff0, 0, 13, 1.7); root.add(l); return l; }); V.al = new THREE.PointLight(0xff4028, 0, 26, 1.5); root.add(V.al);
  ZM.truck = dqSub(); root.add(ZM.truck); ZM.truckOff = 0; ZM.truckVis = null; dqEndTick();
  return { root, shade: 0.98, animate() {} };
}
// 巨大的身影:一節一節收細的身體、鰭、一排發光點、一隻眼睛。頭朝 +x,長約 92 m
function dqGiant() {
  const g = new THREE.Group(), N = 26, S = 20, L = 92, P = [], I = [], m = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }), K = [], prof = u => 7.4 * Math.sqrt(Math.min(1, u / 0.085)) * Math.pow(Math.sin(Math.min(1, u * 1.05 + 0.05) * Math.PI * 0.5), 0.6) * (u < 0.24 ? 1 : 1 - Math.pow((u - 0.24) / 0.76, 1.35) * 0.96);
  for (let i = 0; i <= N; i++) for (let j = 0; j < S; j++) { const u = i / N, r = prof(u), a = j / S * TAU; P.push(L * (0.35 - u), Math.sin(a) * r * 0.82, Math.cos(a) * r); { const h = (0.5 + 0.5 * Math.sin(a)) ** 2 * (0.8 + 0.2 * Math.sin(i * 2.6)); K.push(0.002 + 0.016 * h, 0.007 + 0.05 * h, 0.009 + 0.056 * h); } if (i < N) { const p = i * S + j, q = i * S + (j + 1) % S; I.push(p, q, p + S, q, q + S, p + S); } }
  const G0 = new THREE.BufferGeometry(); G0.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G0.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); G0.setIndex(I); m.side = THREE.DoubleSide; const b = new THREE.Mesh(G0, m); b.frustumCulled = false; g.add(b); g.userData.body = b; g.userData.base = Float32Array.from(P);
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(3.4, 17, 5), new THREE.MeshBasicMaterial({ color: 0x0a2024 })); f.scale.z = 0.16; f.rotation.set(s * 1.9, 0, 0.9); f.position.set(1, -2.4, s * 11); f.frustumCulled = false; g.add(f); }
  { const n = 150, q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = 0.1 + 0.86 * (i / n), s = i % 2 ? 1 : -1, r = prof(u) * 1.02, a = 0.25 + 0.12 * Math.sin(i * 0.7); q.set([L * (0.35 - u), Math.sin(a) * r * 0.82, s * Math.cos(a) * r], i * 3); } const G1 = new THREE.BufferGeometry(); G1.setAttribute('position', new THREE.BufferAttribute(q, 3)); const p = new THREE.Points(G1, new THREE.PointsMaterial({ map: ydGlow(), color: 0x58f0d8, size: 1.5, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); p.frustumCulled = false; g.add(p); g.userData.dots = p; }
  const eye = new THREE.Group(), tex = rfPaint('dqEye', 512, 512, c => { const f = c.createRadialGradient(256, 256, 20, 256, 256, 250); f.addColorStop(0, '#0a0502'); f.addColorStop(0.2, '#140a04'); f.addColorStop(0.24, '#ffd27a'); f.addColorStop(0.55, '#c8641c'); f.addColorStop(0.84, '#3a1c10'); f.addColorStop(1, '#060a0a'); c.fillStyle = f; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 240; i++) { const a = i / 240 * TAU; c.strokeStyle = i % 3 ? '#5a240a70' : '#ffe0a050'; c.lineWidth = 2; c.beginPath(); c.moveTo(256 + Math.cos(a) * 62, 256 + Math.sin(a) * 62); c.lineTo(256 + Math.cos(a) * (150 + (i * 37 % 60)), 256 + Math.sin(a) * (150 + (i * 37 % 60))); c.stroke(); } c.fillStyle = '#050302'; c.beginPath(); c.ellipse(256, 256, 26, 108, 0, 0, TAU); c.fill(); }, true, { fog: false });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(2.1, 40), tex); e.position.set(13.8, 1.1, s * 4.2); e.rotation.y = s > 0 ? 0.16 : Math.PI - 0.16; eye.add(e); } g.add(eye); g.userData.eye = eye; eye.scale.y = 0.01; return g;
}
function dqSwim(g, t) { const b = g.userData.body, A = b.geometry.attributes.position, B = g.userData.base; for (let i = 0; i < A.count; i++) { const x = B[i * 3], k = clamp((22 - x) / 70, 0, 1); A.setY(i, B[i * 3 + 1] + Math.sin(t * 0.9 + x * 0.06) * k * k * 7); } A.needsUpdate = true; }
// 深潛艇:原點在艇身中央、水面高度,艇艏朝 +x
function dqSub() {
  const out = new THREE.Group(), g = new THREE.Group(), org = ckPaint(0xd08a1e, 0.22, 0.45, 0.7), wht = ckPaint(0xd6d8d0, 0.12, 0.5, 0.7), blk = ckBlack(), st = ckSteel(), lit = ckLit(0xffe6b0, 1.8);
  ckCyl(g, 1.35, 1.35, 5, 'x', org, 0, 0, 0, 28); for (const [s, r] of [[1, 1.35], [-1, 1.35]]) { const d = new THREE.Mesh(new THREE.SphereGeometry(r, 26, 16), s > 0 ? wht : org); d.scale.x = s > 0 ? 0.9 : 1.5; d.position.x = s * 2.5; g.add(d); }
  for (const x of [-1.8, -0.2, 1.4]) ckCyl(g, 1.4, 1.4, 0.12, 'x', blk, x, 0, 0, 28); lb(g, 5.4, 0.1, 1.7, blk, 0, 1.36, 0); ckCyl(g, 0.62, 0.55, 0.62, 'y', wht, 1.6, 1.7, -0.1, 20); ckCyl(g, 0.6, 0.6, 0.08, 'y', blk, 1.6, 2.04, -0.1, 20);
  for (const s of [-1, 1]) { ckCyl(g, 0.3, 0.26, 2.6, 'x', blk, -0.6, -0.95, s * 1.25, 14); ckCyl(g, 0.34, 0.34, 0.5, 'x', wht, -2.8, 0.1, s * 1.45, 16); ckRod(g, [2.6, -0.5, s * 0.8], [4, -0.8, s * 0.5], 0.07, st); ckRod(g, [4, -0.8, s * 0.5], [4.5, -0.45, s * 0.34], 0.05, st); for (const x of [-1, 0.6]) { const p = new THREE.Mesh(new THREE.CircleGeometry(0.26, 18), lit); p.position.set(x, 0.35, s * 1.32); p.rotation.y = s > 0 ? 0 : Math.PI; p.rotation.x = s * -0.26; g.add(p); ckRing(g, x, 0.35, s * 1.33, 0); } }
  { const v = new THREE.Mesh(new THREE.SphereGeometry(0.85, 22, 14, 0, TAU, 0, Math.PI * 0.42).rotateZ(-Math.PI / 2), ckGlass('w')); v.position.set(2.98, 0.1, 0); g.add(v); } for (const s of [-0.55, 0.55]) { ckCyl(g, 0.17, 0.13, 0.26, 'x', blk, 3.2, 1.18, s, 12); lb(g, 0.02, 0.2, 0.2, lit, 3.34, 1.18, s); }
  ckRailing(g, [[-2.5, 1.4, 0.75], [0.8, 1.4, 0.75]], 0.6, st); ckRailing(g, [[-2.5, 1.4, -0.8], [0.8, 1.4, -0.8]], 0.6, st); const nm = ckFace(g, -1.6, -0.2, 1.4, 1.7, 0.42, 0, ckName('汐聲號', 'GEZEITEN', '', '#2a1c0c')); void nm; out.add(ckMerge(g));
  const cab = campaignGroup(out); for (const s of [-1.9, 1.9]) lb(cab, 0.05, 6, 0.05, blk, s, 4.3, 0); out.userData.cab = cab;
  const br = campaignGroup(out, -0.6, 0.62, -2.05); { const b = lb(br, 1.5, 0.08, 1.5, st, 0, 0.42, 0.0); b.rotation.x = -0.35; for (const s of [-0.72, 0.72]) lb(br, 0.05, 0.12, 1.5, yel2(), s, 0.46, 0).rotation.x = -0.35; } br.visible = false; out.userData.br = br;
  const L = new THREE.PointLight(0xffe2b0, 0, 16, 1.7); L.position.set(3.8, 1.6, -0.6); out.add(L); out.userData.L = L; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0xffecc0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.7, fog: false })); sp.position.set(3.6, 1.15, 0); sp.scale.setScalar(2.6); out.add(sp); out.userData.sp = sp; return out;
}
const yel2 = () => ckFlat(0xd2a02c, 0.1, 0.6);
const DQ_SUB = [111, 44.7], DQ_FAR = [111, 80];
function dqEndTick() {
  const g = ZM.truck, t = game.time; if (!g || !ZM.dq) return; const V = ZM.dq.V, U = g.userData, run = dqLast(), E = DQ_SUB, u = run ? (ZM.finEnd ? clamp((t - ZM.finT0) / Math.max(1, ZM.finEnd - ZM.finT0 - 0.5), 0, 1) : 1) : 0;
  g.visible = true; g.position.set(E[0], 4.1 - 3.5 * sst(0.1, 1, u) + (u >= 1 ? Math.sin(t * 1.1) * 0.03 : 0), E[1]); g.rotation.set(0, 0, u > 0 && u < 1 ? Math.sin(t * 1.3) * 0.015 : 0); U.br.visible = run && u >= 1 && !ZM.outro; U.cab.visible = !ZM.outro; U.L.intensity = run ? 1.8 : 0; U.sp.material.opacity = run ? 0.7 : 0;
  if (run && u < 1 && t > (ZM.truckSnd || 0) && nearCam(g.position, 60)) { ZM.truckSnd = t + 1.1; Snd.play('impMetal', { pos: g.position.clone(), vol: 0.45, rate: 0.35, range: 32 }); }
  if (!ZM.outro) return; const q = t - ZM.outro.t0; for (const a of zmSv()) if (a.model) a.model.visible = false;
  if (q < 2.5) { g.position.y = 0.6 - Math.max(0, q - 0.4) ** 2 * 0.95; if (q > 0.5) for (let i = 0; i < 3; i++) PS.soft.spawn(new V3(E[0] + rand(-3, 3), 0.7, E[1] + rand(-1.5, 1.5)), new V3(rand(-0.5, 0.5), rand(0.8, 2.6), rand(-0.5, 0.5)), [0.7, 0.86, 0.88], rand(0.4, 0.9), 0.2, 0.8, 0.5, 0.6, 0.6); if (!V.o1) { V.o1 = 1; Snd.play('dqFlood', { vol: 0.8, rev: 0.4 }); } return; }
  // 切到海裡:深潛艇往上,後面的黑暗睜開眼睛
  const k = q - 2.5; g.position.set(DQ_FAR[0] - 3 + k * 0.5, 5 + k * 0.75, DQ_FAR[1]); g.rotation.set(0, 0.5, 0.16); U.L.intensity = 2.4; U.sp.scale.setScalar(5); if (Math.random() < 0.8) PS.soft.spawn(new V3(g.position.x + rand(-2, 1), g.position.y - 1, g.position.z + rand(-1, 1)), new V3(rand(-0.4, 0.4), rand(1.2, 2.6), rand(-0.4, 0.4)), [0.7, 0.9, 0.92], rand(0.9, 1.8), 0.1, 0.3, 0.5, 0, 0.4);
  const G1 = V.giant; G1.visible = true; G1.rotation.set(0, Math.PI, 0.02); G1.scale.setScalar(1.6); G1.position.set(DQ_FAR[0] + 10.9, 14, DQ_FAR[1] + 34); G1.userData.eye.scale.y = Math.max(0.01, sst(1.2, 2.6, k)); G1.userData.dots.material.opacity = 0.9 * sst(0.4, 1.6, k); dqSwim(G1, t); if (!V.o2) { V.o2 = 1; Snd.play('bkSong', { vol: 0.8, rate: 0.42, rev: 0.9 }); }
}
function dqOutroCam(O) { const k = game.time - O.t0; if (k < 2.5) { camera.position.set(103.6, 4.2, 37.6); camera.lookAt(111, 1.4, 44.6); } else { camera.position.set(DQ_FAR[0] - 3.4, 5.4, 61.5); camera.lookAt(DQ_FAR[0] - 2.4 + (k - 2.5) * 0.2, 7.3 + (k - 2.5) * 0.35, DQ_FAR[1]); } return true; }

// ---------------------------------------------------------------------
//  水密門:關上的時候才有碰撞 (主機、客人都照同一個開始時間)
// ---------------------------------------------------------------------
function dqDoor(L, on) {
  if (L.shut === on) return; L.shut = on; for (const d of L.doors) if (on) { boxes.push(d.b); cgAddBox(d.b); } else cgRemoveBox(d.b);
  if (on) for (const a of actors) { if (!a.alive || (NET.client && a !== player)) continue; for (const d of L.doors) if (a.pos.x > d.b.min.x - PR && a.pos.x < d.b.max.x + PR && a.pos.z > d.b.min.z - PR && a.pos.z < d.b.max.z + PR) { const r = L.L.r, cx = (r[0] + r[2]) / 2, cz = (r[1] + r[3]) / 2, s = a.zkind ? 1 : -1; if (d.b.max.x - d.b.min.x < 1) { const e = Math.sign(cx - d.b.min.x) * s; a.pos.x = e > 0 ? d.b.max.x + PR + 0.02 : d.b.min.x - PR - 0.02; } else { const e = Math.sign(cz - d.b.min.z) * s; a.pos.z = e > 0 ? d.b.max.z + PR + 0.02 : d.b.min.z - PR - 0.02; } } }
  const Y = ZM.dq; if (Y && Y.pen && Y.pen === NAV.pen) NAV.nodes.forEach((n, i) => { if (dqIn(L.L.r, n.x, n.z, 0.6)) NAV.pen[i] = on ? 90 : 0; });
}
const dqLkT = i => ZM.dq.lk[i] ? game.time - ZM.dq.lk[i] : 1e9;
function dqLockTick() { const Y = ZM.dq; Y.V.locks.forEach((L, i) => { const k = dqLkT(i); dqDoor(L, k > 0.35 && k < DQ_LKT); }); }

// ---------------------------------------------------------------------
//  主機:氧氣、破口、注水、氣瓶
// ---------------------------------------------------------------------
const dqRoomOf = a => DQ_ROOM.findIndex(R => dqIn(R.r, a.pos.x, a.pos.z));
function dqBreach(i, hard) {
  const Y = ZM.dq, R = Y.rm[i], L = DQ_ROOM[i].leak; if (R.s === 1 || R.s === 3) return false; const sv = zmSv().filter(zmStanding);
  let c = L.map((_, k) => k).filter(k => k !== R.l || L.length < 2); c.sort((a, b) => { const d = k => Math.min(...sv.map(s => Math.hypot(s.pos.x - L[k][0], s.pos.z - L[k][1]))); return d(a) - d(b); }); R.l = c[Math.min(c.length - 1, Math.random() < 0.6 ? 0 : 1)]; R.s = hard ? 3 : 1; R.p = 0; Y.last = i; return true;
}
function dqHost(dt) {
  if (!dqOn()) return; const Y = ZM.dq, t = game.time; if (game.state !== 'live' || zmCine() || ZM.outro) return; const sv = zmSv(); dqLockTick();
  // 破口:走進生活艙之後開始,每 55~75 秒挑一間有人的艙
  if (!Y.nt && ZM.stage >= 1) Y.nt = t + 9;
  if (Y.nt && t > Y.nt) { const c = sv.filter(s => zmStanding(s) && !s.isBot && dqRoomOf(s) >= 0), i = c.length ? dqRoomOf(pick(c)) : -1; if (i >= 0 && !Y.rm.some(R => R.s === 1) && !bdReady() && dqBreach(i)) Y.nt = t + rand(55, 75) - (dqLast() ? 26 : 0); else Y.nt = t + 5; }
  Y.rm.forEach((R, i) => {
    if (!R.s) return; const D = DQ_ROOM[i].leak[R.l];
    if (R.s === 3) { R.w = Math.min(2.5, R.w + dt * 0.045); return; }
    if (R.s === 2) { R.w -= dt * 0.16; if (R.w <= 0) { R.w = 0; R.s = 0; } return; }
    R.w = Math.min(DQ_WMAX + 0.1, R.w + dt * DQ_WMAX / DQ_FILL); const n = sv.filter(s => zmStanding(s) && Math.hypot(s.pos.x - D[0] - D[3] * 1.4, s.pos.z - D[1] - D[4] * 1.4) < 1.9).length;
    R.p = clamp(R.p + (n ? dt * (0.6 + 0.4 * n) / DQ_PATCH : -dt * 0.08), 0, 1); if (R.p >= 1) { R.s = 2; NET.ev({ t: 'dqp', i }); dqPatchFx(i); }
  });
  // 氧氣
  for (const s of sv) {
    if (s.dqO == null) s.dqO = 100; if (!s.alive || s.zCaged) { s.dqO = 100; continue; } const wet = dqWet(s); s.dqO = clamp(s.dqO + dt * (wet ? -100 / DQ_O2 * (s.isBot ? 0.35 : s.downed ? 0.5 : 1) : 55), 0, 100);
    if (s.dqO <= 0 && !s.downed && !s.isBot && t > (s.dqT || 0)) { s.dqT = t + 1; applyDamage(s, null, 8, 'chest', '缺氧', 1, new V3(0, 1, 0)); }
  }
  if (t > (Y.sT || 0)) { Y.sT = t + 0.25; for (const z of actors) if (z.zkind) z.dqS = z.alive ? (dqSea(z) ? 0.84 : 1) * (1 - 0.5 * clamp(dqWater(z.pos.x, z.pos.z) / 1.2, 0, 1)) : 1; }
  // 注水:淹到頭之後,裡面的普通感染者死亡、特殊的受重傷
  Y.lk.forEach((s0, i) => { const k = t - s0; if (!s0 || k < 3.8 || k > 8.6 || t < ((Y.lkD || (Y.lkD = []))[i] || 0)) return; Y.lkD[i] = t + 0.4; const by = (Y.lkBy || [])[i], r = DQ_LOCK[i].r; for (const z of actors) if (z.zkind && z.alive && dqIn(r, z.pos.x, z.pos.z, 0.2)) applyDamage(z, by && by.alive ? by : null, z.zkind === 'common' ? 70 : 90, 'chest', '注水', 1, new V3(0, 1, 0)); });
  // 氣瓶
  while (Y.pop.length && Y.pop[0].t <= t) { const o = Y.pop.shift(); dqPopFx(o.p); NET.ev({ t: 'dqb', p: [r2n(o.p.x), r2n(o.p.y), r2n(o.p.z)] }); for (const a of actors) { if (!a.alive || a.isHostage) continue; const d = a.pos.distanceTo(o.p); if (d > DQ_BLAST) continue; const v = a.pos.clone().sub(o.p); v.y = 0.2; applyDamage(a, a.zkind ? o.a : null, (a.zkind ? 130 : 26) * (1 - d / DQ_BLAST * 0.6), 'chest', '氣瓶', 1, v.normalize()); } }
  // 熱泉:感染者傷得重,人只是燙傷
  if (t > (Y.vT || 0) && sv.some(s => dqIn(DQ_TR, s.pos.x, s.pos.z))) { Y.vT = t + 0.45; DQ_VENT.forEach(([x, z], i) => { if (dqVent(i) < 1) return; for (const a of actors) if (a.alive && !a.isHostage && a.pos.y < 3 && Math.hypot(a.pos.x - x, a.pos.z - z) < DQ_VR && (a.zkind || !a.isBot)) applyDamage(a, null, a.zkind ? 42 : 7, 'chest', '熱泉', 1, new V3(0, 1, 0)); }); }
  if (ZM.stage >= 12 && !Y.sunk) { Y.sunk = t; dqBreach(3, true); if (ZM.stage === 12) dqCrewUp(); }
}
function dqAdvance(N, t) {
  if (!dqOn()) return; const k = Math.ceil(zmN() / 4), R = (n, x) => Array.from({ length: n }, () => x);
  if (N.kind === 'duo') zmLoot(N, [...R(k, ['med']), ...R(2 * k, ['ammo'])], 1.2, 3); if (N.kind === 'relay' || N.kind === 'fuse' || N.kind === 'sever') zmLoot(N, [...R(k, ['med']), ...R(2 * k, ['ammo'])], 1.5, 4);
  if (N.kind === 'phase') zmLoot(ZM.pts[ZM.pts.length - 1], [...R(2 * k, ['med']), ...R(3 * k, ['ammo']), ['nade', 'he'], ['nade', 'he']], 2, 6);
  if (N.kind === 'phase') ZM.hordeLeft = Math.min(ZM.hordeLeft, Math.round(14 + 4 * zmScale(zmN())));   // 監聽室正在淹,別讓人衝不出去
  if (N.kind === 'truck') ZM.dq.nt = t + 11;
}
// 抵銷歌聲之後:坐著的監聽員站起來
function dqCrewUp() { let n = 0; for (const [x, z] of shuffle(DQ_SEAT.slice())) { if (n >= 12 || zmSv().some(s => Math.hypot(s.pos.x - x, s.pos.z - z) < 3.2)) continue; const a = zmFreeCommon(); if (!a) break; const q = nearestNode(x, z, 0); if (q && Math.hypot(q.x - x, q.z - z) < 3 && zmSpawnAt(a, { x: q.x, y: 0, z: q.z }, true)) { a.stunT = game.time + rand(1.2, 3); n++; } } }

// ---------------------------------------------------------------------
//  互動:封艙注水
// ---------------------------------------------------------------------
function dqNear(p) { if (!dqOn() || !p.alive || p.downed || p.zmPin) return null; for (let i = 0; i < DQ_LOCK.length; i++) for (const q of DQ_LOCK[i].pan) if (Math.hypot(p.pos.x - q[0], p.pos.z - q[1]) < 2) return { i }; return null; }
function dqUse(p) { if (NET.client) NET.send({ t: 'dqu' }); else dqDo(p); }
function dqDo(a) {
  const N = dqNear(a); if (!N) return false; const Y = ZM.dq, i = N.i, k = dqLkT(i); if (k < DQ_LKT) return false; if (k < DQ_LKCD) { hintA(a, `泵浦還在排水，${Math.ceil(DQ_LKCD - k)} 秒後可以再用`, 1.5); return false; }
  const s = zmSv().find(o => o.alive && dqIn(DQ_LOCK[i].r, o.pos.x, o.pos.z, 0.75)); if (s) { hintA(a, (s === a ? '你' : s.name) + '還在通道裡，不能注水！', 1.8); return false; }
  const n = actors.filter(z => z.zkind && z.alive && dqIn(DQ_LOCK[i].r, z.pos.x, z.pos.z)).length; Y.lk[i] = game.time; (Y.lkBy || (Y.lkBy = []))[i] = a; hintA(a, n ? `封艙！裡面關了 ${n} 隻` : '封艙注水中 — 這條通道暫時過不去', 2.4); return true;
}
// 電腦:就近去堵破口 (一到兩個);有三隻以上被引進通道就按注水
function dqBot(b) {
  if (!dqOn()) return false; const t = game.time, Y = ZM.dq, G = b.curGoal, drop = () => { if (G && G.dq) { b.curGoal = null; b.path = null; } b.dqL = 0; return false; };
  if (t > (b.dqBT || 0)) { b.dqBT = t + 0.7; const N = dqNear(b); if (N && dqLkT(N.i) > DQ_LKCD && actors.filter(z => z.zkind && z.alive && dqIn(DQ_LOCK[N.i].r, z.pos.x, z.pos.z)).length >= 3) dqDo(b); }
  if ((G && G.revive) || b.zmPin || b.downed || bdReady()) return drop(); const i = Y.rm.findIndex(R => R.s === 1); if (i < 0) return drop(); const D = DQ_ROOM[i].leak[Y.rm[i].l], X = D[0] + D[3] * 1.4, Z = D[1] + D[4] * 1.4, d = s => Math.hypot(s.pos.x - X, s.pos.z - Z);
  const hum = zmSv().filter(s => !s.isBot && zmStanding(s) && d(s) < 1.9).length, wait = t - (Y.rm[i].t0 || (Y.rm[i].t0 = t)); if (Y.rm[i].w < 0.02) Y.rm[i].t0 = t;
  if (d(b) > 45 || hum > 1 || (wait < 4 && zmSv().some(s => !s.isBot))) return drop(); const L = zmSv().filter(s => s.isBot && zmStanding(s)).sort((p, q) => d(p) - d(q)); if (L.indexOf(b) >= (hum ? 1 : 2) || (ZM.puz && b.zPuzGoal && L.indexOf(b) > 0)) return drop();
  if (d(b) < 1.5) { b.curGoal = { p: [X, Z], dq: 1, at: 1 }; b.path = null; return true; }
  if (!G || !G.dq || G.at || (!b.path && t > (b.dqRe || 0))) { b.dqRe = t + 1; const n = nearestNode(X, Z, b.pos.y) || { x: X, z: Z }; b.curGoal = { p: [n.x, n.z], dq: 1, zxRun: 1 }; setBotGoal(b, n.x, n.z); } return true;
}
function dqPatchFx(i) { HUD.hint(DQ_ROOM[i].name + '的破口堵住了 — 水正在退', 2.6); Snd.play('bkLamp', { vol: 0.7, rate: 0.7 }); }

// ---------------------------------------------------------------------
//  反相 (謎題 phase):一座控制台調相位 (0~7)、一座調強度 (1~4),讓兩條波剛好互相抵銷,撐 3.5 秒
//   items[0].read = 完成次數*1000 + 目標相位*10 + 目標強度;items[1].read = 目前相位*10 + 目前強度;items[0].on = 已經撐住幾秒
// ---------------------------------------------------------------------
const DQ_HOLD = 3.5, DQ_ROUND = 3;
COOP_TRIALS.phase = { n: 2, title: '反相', hint: '一人調相位、一人調強度 (按 E)。讓藍色的波剛好和紅色上下顛倒，中間的白線變平，撐住 3.5 秒。要抵銷三次！', tag: ['調相位', '調強度'] };
CAMPAIGN_TRIALS.phase = COOP_TRIALS.phase; ZM_PUZ.phase = COOP_TRIALS.phase;
const phT = Z => { const r = Z.items[0].read; return { n: Math.floor(r / 1000), p: Math.floor(r % 1000 / 10), a: r % 10 }; }, phC = Z => { const r = Z.items[1].read; return { p: Math.floor(r / 10), a: r % 10 }; };
const phOK = Z => { const T = phT(Z), C = phC(Z); return T.a > 0 && C.p === T.p && C.a === T.a; };
function phNew(Z, n) { const C = phC(Z); let p, a; do { p = Math.floor(Math.random() * 8); a = 1 + Math.floor(Math.random() * 4); } while (Math.min((p - C.p + 8) % 8, (C.p - p + 8) % 8) < 2 || a === C.a); Z.items[0].read = n * 1000 + p * 10 + a; Z.items[0].on = 0; Z.dr = game.time + 13; }
function phUse(Z, i, a) {
  const t = game.time; if (t < (a.zCoopT || 0) || !phT(Z).a) return false; a.zCoopT = t + 0.16; const C = phC(Z); if (i) C.a = C.a % 4 + 1; else C.p = (C.p + 1) % 8; Z.items[1].read = C.p * 10 + C.a; const c = Z.items[i]; Snd.play('ammoLoad', { pos: new V3(c.x, c.y + 1, c.z), vol: 0.6, rate: i ? 0.5 + C.a * 0.12 : 0.6 + C.p * 0.05, range: 12 }); zmPuzSend(); return true;
}
function phHost(Z, dt) {
  const I = Z.items, t = game.time; if (!Z.ran) { Z.ran = 1; I[1].read = 1; phNew(Z, 0); ZM.hordeT = Math.min(ZM.hordeT, t + 6); ZM.hordeLeft += 4; zmPuzSend(); }
  const T = phT(Z), ok = phOK(Z), was = Math.floor(I[0].on * 2); if (!ok && T.n && t > Z.dr) { Z.dr = t + 13; I[0].read = T.n * 1000 + (T.p + 1) % 8 * 10 + T.a; zmPuzSend(); }   // 第二次開始,歌聲會慢慢換調
  I[0].on = ok ? I[0].on + dt : Math.max(0, I[0].on - dt * 2);
  if (I[0].on >= DQ_HOLD) { if (T.n + 1 >= DQ_ROUND) { zmPuzDone(); return false; } phNew(Z, T.n + 1); ZM.hordeT = Math.min(ZM.hordeT, t + 2); ZM.hordeLeft += 3; coopSay(player, `抵銷了 ${T.n + 1} / ${DQ_ROUND} 次 — 它換了一個調！`, 2.6); zmPuzSend(); } else if (Math.floor(I[0].on * 2) !== was) zmPuzSend();
  return true;
}
function phTick(Z) {
  const t = game.time, dt = Math.min(0.1, Math.max(0, t - (Z.lt == null ? t : Z.lt))); Z.lt = t; if (!NET.client && !phHost(Z, dt)) return; const T = phT(Z), C = phC(Z), need = [C.p !== T.p, C.a !== T.a];
  Z.items.forEach((c, i) => { if (!c.lamp) return; c.lamp.color.setHex(!need[i] ? 0x62ffa0 : Math.sin(t * 5) > 0 ? 0xffc04a : 0x9a6a20); if (c.ring) c.ring.visible = need[i]; });
}
function phTop(Z) { const T = phT(Z), C = phC(Z), ok = phOK(Z); return `<b style="color:${ok ? '#9fe86a' : '#ffd27a'}">反相　${T.n} / ${DQ_ROUND}</b>　${ok ? '抵銷中，撐住！' : [C.p !== T.p ? '相位不對 → 去「調相位」' : '相位對了', C.a !== T.a ? '強度不對 → 去「調強度」' : '強度對了'].join('　·　')}`; }
function phDraw(Z) {
  const el = zmEl('dqWave', 'position:fixed;left:50%;top:128px;transform:translateX(-50%);z-index:6;pointer-events:none;background:#06120fd8;border:1px solid #2f6a60;border-radius:6px;padding:4px'), show = !!Z && inGame() && !zmCine(); el.style.display = show ? 'block' : 'none'; if (!show) return;
  if (!el.firstChild) { const q = document.createElement('canvas'); q.width = 340; q.height = 120; el.appendChild(q); } const c = el.firstChild.getContext('2d'), T = phT(Z), C = phC(Z), t = game.time * 2.2, W = 340, m = 60, k = TAU * 2.5 / W; Z.vp = (Z.vp == null ? C.p : Z.vp + (((C.p - Z.vp + 12) % 8) - 4) * 0.2); Z.va = (Z.va == null ? C.a : Z.va + (C.a - Z.va) * 0.2);
  c.fillStyle = '#04100d'; c.fillRect(0, 0, W, 120); c.strokeStyle = '#143a32'; c.lineWidth = 1; for (let i = 0; i < W; i += 34) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 120); c.stroke(); } c.beginPath(); c.moveTo(0, m); c.lineTo(W, m); c.stroke();
  const A = x => Math.sin(x * k - t + T.p / 8 * TAU) * T.a * 10, B = x => -Math.sin(x * k - t + Z.vp / 8 * TAU) * Z.va * 10, ln = (f, s, w) => { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); for (let x = 0; x <= W; x += 3) c.lineTo(x, m - f(x)); c.stroke(); }; ln(A, '#ff6a50', 2); ln(B, '#4ab8ff', 2); ln(x => (A(x) + B(x)) * 0.7, phOK(Z) ? '#a8ff70' : '#ffffff', 3);
  c.font = '600 11px system-ui,sans-serif'; c.fillStyle = '#ff8a70'; c.fillText('它的歌', 6, 13); c.fillStyle = '#6ac8ff'; c.fillText('我們的', 50, 13); c.fillStyle = '#fff'; c.fillText('相加', 94, 13); c.fillStyle = '#9fe86a'; c.fillRect(0, 115, W * clamp(Z.items[0].on / DQ_HOLD, 0, 1), 5);
}
// 電腦:補沒有真人的控制台
function phBot(Z, b) {
  const t = game.time, up = coopUp(), hum = up.filter(a => !a.isBot), bots = up.filter(a => a.isBot), k = bots.indexOf(b), free = Z.items.filter(c => !hum.some(a => coopAt(a, c))), T = phT(Z), C = phC(Z), need = [C.p !== T.p, C.a !== T.a]; if (k < 0 || k >= free.length) { b.zPuzGoal = null; return false; }
  let c = free[k]; if (bots.length === 1 && free.length > 1) c = free.find(q => need[Z.items.indexOf(q)]) || c; b.zPuzGoal = c; const i = Z.items.indexOf(c);
  if (Math.hypot(b.pos.x - c.x, b.pos.z - c.z) > 1.6) { if (b.curGoal?.pc !== c || b.curGoal.at || (!b.path && t > (b.zPuzRp || 0))) { b.zPuzRp = t + 1.5; b.curGoal = { p: [c.x, c.z], pc: c }; setBotGoal(b, c.x, c.z, c.y); } return true; }
  b.curGoal = { p: [c.x, c.z], pc: c, at: 1 }; b.path = null; if (need[i] && t > (b.zPuzT || 0)) { b.zPuzT = t + 0.9; zmPuzUse(b); } return true;
}

// ---------------------------------------------------------------------
//  每一格 (主機 + 客人):畫面與聲音
// ---------------------------------------------------------------------
function dqVis(dt) {
  if (!dqOn()) return; const Y = ZM.dq, V = Y.V, t = game.time, cp = camera.position, cine = zmCine(), out = ZM.outro && t - ZM.outro.t0 > 2.5; dqLockTick();
  // 海裡:濃霧、悶悶的聲音、氣泡與懸浮物
  const sea = dqSeaAt(cp.x, cp.z), bell = sea && dqBell(cp.x, cp.z), under = !cine && !ZM.outro && ((sea && !bell) || cp.y < dqWater(cp.x, cp.z)); V.fog += ((out ? 0 : cine ? 0 : under && !sea ? 2.4 : sea ? 1 : 0) - V.fog) * Math.min(1, dt * (out ? 9 : 2.6)); if (CUR_THEME) { scene.fog.density = CUR_THEME.fogD * (1 + 2.2 * V.fog); scene.fog.color.copy(FOG_COLOR).lerp(V.fc || (V.fc = new THREE.Color(0x14484e).convertSRGBToLinear()), clamp(V.fog, 0, 1)); if (out) { scene.fog.density = 0.0105; scene.fog.color.setRGB(0.006, 0.026, 0.031); } } dqMuffle(under || (out && !!V.o2));
  if ((sea || out) && nearCam(cp, 1)) { if (Math.random() < dt * 26) PS.soft.spawn(new V3(cp.x + rand(-9, 9), cp.y + rand(-1.5, 4), cp.z + rand(-9, 9)), new V3(rand(-0.15, 0.15), rand(-0.22, -0.05), rand(-0.15, 0.15)), [0.55, 0.72, 0.7], rand(3, 5), 0.02, 0.03, 0.5, 0, 0); }
  if (under && player && player.alive && t > (V.br || 0)) { V.br = t + 3.1; Snd.play('dqBreath', { vol: 0.55 }); V.bub = t + 1.2; } if (V.bub && t > V.bub && under && Math.random() < 0.5) { if (t > V.bub + 1) V.bub = 0; const f = fwd(camera.rotation.y, 0); PS.soft.spawn(new V3(cp.x + f.x * 0.7 + rand(-0.35, 0.35), cp.y - 0.35, cp.z + f.z * 0.7 + rand(-0.35, 0.35)), new V3(rand(-0.2, 0.2), rand(1, 1.8), rand(-0.2, 0.2)), [0.8, 0.95, 1], rand(0.6, 1.1), 0.02, 0.06, 0.6, 0, 0.5); }
  for (const a of actors) if (a !== player && a.alive && a.model && dqSea(a) && Math.random() < dt * 1.6 && nearCam(a.pos, 22)) PS.soft.spawn(new V3(a.pos.x, a.pos.y + 1.6, a.pos.z), new V3(rand(-0.2, 0.2), rand(0.9, 1.6), rand(-0.2, 0.2)), [0.75, 0.92, 0.95], rand(0.9, 1.6), 0.04, 0.12, 0.55, 0, 0.3);
  // 各艙的水、破口、警示燈
  let al = null; V.rooms.forEach((Q, i) => {
    const R = Y.rm[i], on = R.s === 1 || R.s === 3; if (NET.client && R.s) R.w = clamp(R.w + dt * (R.s === 1 ? DQ_WMAX / DQ_FILL : R.s === 3 ? 0.045 : -0.16), 0, 2.5); Q.w.visible = R.w > 0.03; Q.w.scale.y = Math.max(0.03, R.w); Q.w.position.y = 0.02;
    Q.lamp.color.setHex(on && Math.sin(t * 7) > 0 ? 0xff3a20 : on ? 0x601408 : 0x3a1410); if (on) al = i;
    Q.leaks.forEach((K, k) => { const o = on && R.l === k; K.g.visible = o; if (!o) return; const s = 1 - 0.85 * R.p; K.jet.scale.set(s, 1, s); K.jet.material.opacity = 0.26 + 0.12 * Math.sin(t * 40); K.ring.visible = K.pole.visible = R.s === 1; K.ring.material.color.setHex(R.p > 0.02 ? 0x9fe86a : 0xff7a3a); if (!nearCam(K.p, 40)) return;
      for (let q = 0; q < 2; q++) PS.soft.spawn(K.p.clone(), new V3(K.dx * rand(1.5, 4.5) + rand(-1, 1), rand(-0.6, 1), K.dz * rand(1.5, 4.5) + rand(-1, 1)), [0.72, 0.86, 0.9], rand(0.35, 0.7), 0.08, 0.32, 0.5 * s, 0.9, 0.5); if (t > (V.sp || 0)) { V.sp = t + 0.9; Snd.play('dqSpray', { pos: K.p.clone(), vol: 0.8 * s, range: 20 }); } });
    if (on && Q.on !== R.s) { const n = DQ_ROOM[i].name; Snd.play('dqCreak', { vol: 1, rev: 0.6 }); Snd.play('dqAlarm', { vol: 0.5, rev: 0.4 }); shake = Math.max(shake, 0.35); if (R.s === 1) HUD.hint(n + '進水了 — 站到橘色圈圈裡把破口堵住！', 3.6); else HUD.hint('監聽室撐不住了 — 往南邊的發射艙跑！', 4); } Q.on = on ? R.s : 0;
  });
  if (al != null) { const r = DQ_ROOM[al].r; V.al.position.set((r[0] + r[2]) / 2, 3.6, (r[1] + r[3]) / 2); V.al.intensity = Math.sin(t * 7) > 0 ? 1.5 : 0.25; } else V.al.intensity = 0;
  // 封艙注水
  V.locks.forEach((L, i) => {
    const k = dqLkT(i), sh = k < DQ_LKT ? Math.min(clamp(k / 0.45, 0, 1), clamp((DQ_LKT + 0.4 - k) / 0.8, 0, 1)) : 0, h = clamp((k - 0.7) / 3, 0, 1) * clamp((10.8 - k) / 2.4, 0, 1); for (const d of L.doors) d.g.position.y = 3.12 - 3.1 * sh; L.w.visible = h > 0.01; L.w.scale.y = Math.max(0.01, h * 3.02); const c = k < DQ_LKT ? (Math.sin(t * 12) > 0 ? 0xff4030 : 0x501008) : k < DQ_LKCD ? 0xff9a30 : 0x4dffb0; for (const p of L.pan) p.lm.color.setHex(c);
    if (k < 1 && L.snd !== Y.lk[i]) { L.snd = Y.lk[i]; const p = new V3((L.L.r[0] + L.L.r[2]) / 2, 1.5, (L.L.r[1] + L.L.r[3]) / 2); Snd.play('zDoor', { pos: p.clone(), vol: 1, rate: 0.8, range: 40 }); Snd.play('dqFlood', { pos: p, vol: 1.1, range: 34 }); }
  });
  // 潛水員的氣瓶、從沙裡爬起來
  let n = 0; for (const z of actors) {
    if (!z.zkind) continue; if (z.dqUp && z.model) { const k = (t - z.dqUp) / 1.1; if (k >= 1 || !z.alive) z.dqUp = 0; else if (k > 0) z.model.position.y = z.pos.y - 1.75 * (1 - k) * (1 - k); }
    if (!z.dqTank || !z.alive || !z.model.visible || !nearCam(z.pos, 40)) continue; const T = V.tanks[n] || (V.tanks[n] = V.root.add(V.tankSrc.clone()) && V.root.children[V.root.children.length - 1]); n++; T.visible = true; const f = fwd(z.yaw, 0); T.position.set(z.pos.x - f.x * 0.2, z.model.position.y + 1.28, z.pos.z - f.z * 0.2); T.rotation.set(0, z.yaw, 0);
  } for (; n < V.tanks.length; n++) V.tanks[n].visible = false;
  // 最近的兩個氣罩有光;監聽員
  const B = DQ_BELL.slice().sort((a, b) => Math.hypot(a[0] - cp.x, a[1] - cp.z) - Math.hypot(b[0] - cp.x, b[1] - cp.z)); V.bl.forEach((l, i) => { l.position.set(B[i][0], 3.6, B[i][1]); l.intensity = dqSeaAt(cp.x, cp.z, 16) ? 1.7 : 0; }); V.crew.visible = ZM.stage < 12 && cp.x > 70;
  V.vents.forEach((Q, i) => { const [x, z] = DQ_VENT[i], k = dqVent(i), near = Math.hypot(x - cp.x, z - cp.z) < 60; Q.s.visible = Q.r.visible = near; if (!near) return; Q.s.scale.setScalar(1.6 + 3.4 * k); Q.m.opacity = 0.22 + 0.7 * k; Q.r.material.opacity = k > 0 ? 0.35 + 0.4 * k : 0; if (k === 1) { for (let q = 0; q < 2; q++) PS.soft.spawn(new V3(x + rand(-0.3, 0.3), 1.1, z + rand(-0.3, 0.3)), new V3(rand(-1.1, 1.1), rand(4, 8), rand(-1.1, 1.1)), q ? [0.85, 0.8, 0.7] : [0.2, 0.22, 0.22], rand(0.8, 1.5), 0.3, 1.5, 0.5, -0.05, 1.4); if (!Q.on) Snd.play('dqSpray', { pos: new V3(x, 1, z), vol: 1, rate: 0.6, range: 26 }); } else if (Math.random() < dt * 5) PS.soft.spawn(new V3(x, 1.1, z), new V3(rand(-0.2, 0.2), rand(0.8, 1.6), rand(-0.2, 0.2)), [0.75, 0.9, 0.92], rand(0.9, 1.6), 0.05, 0.16, 0.5, 0, 0.3); Q.on = k === 1; });
  // 它游過去:拿到識別卡時從南邊的大窗外,海纜接通、沉艦通電時從頭頂,剪斷饋線時從擴音機房的窗外
  if (V.stg !== ZM.stage) { if (V.stg >= 0 && [4, 6, 10, 11, 13].includes(ZM.stage)) V.it = { t0: t + (ZM.stage === 4 ? 2.2 : 1.5), k: ZM.stage }; V.stg = ZM.stage; }
  if (V.it && !ZM.outro) {
    const g = V.giant, k = t - V.it.t0, T = 15; if (k > T) { V.it = null; g.visible = false; } else if (k > 0) { if (!g.visible) { g.visible = true; Snd.play('bkSong', { vol: 0.75, rate: 0.45, rev: 0.9 }); Snd.play('dqCreak', { vol: 0.9, rev: 0.7, rate: 0.7 }); shake = Math.max(shake, 0.3); } const u = k / T; if (V.it.k === 13) { g.position.set(20 + 190 * u, 5.5, 80); g.rotation.set(0, 0, 0); g.userData.eye.scale.y = sst(0.1, 0.25, u); } else if (V.it.k === 4 || V.it.k === 11) { g.position.set((V.it.k === 4 ? -100 : 32) + 190 * u, 5.5, V.it.k === 4 ? 41 : -106); g.rotation.set(0, 0, 0); g.userData.eye.scale.y = sst(0.12, 0.3, u); } else { g.position.set((V.it.k === 6 ? 120 : 250) - 200 * u, V.it.k === 6 ? 15.5 : 18, V.it.k === 6 ? 4 : -60); g.rotation.set(0, Math.PI, 0); g.userData.eye.scale.y = 1; } dqSwim(g, t); if (V.it.k === 6 || V.it.k === 10) shake = Math.max(shake, 0.12); }
  } else if (!ZM.outro) V.giant.visible = false;
  if (t > (V.cr || 0)) { if (V.cr && !sea && !cine && inGame()) Snd.play('dqCreak', { vol: rand(0.25, 0.5), rate: rand(0.7, 1.1), rev: 0.8 }); V.cr = t + rand(18, 34); }
  phDraw(ZM.puz && ZM.puz.k === 'phase' ? ZM.puz : null); dqBar(under, sea);
}
function dqBar(under, sea) {
  const p = player, live = p && p.alive && inGame() && !zmCine() && !ZM.outro && game.state === 'live', o = p && p.dqO != null ? p.dqO : 100, el = zmEl('dqBar', 'position:fixed;left:28px;bottom:94px;z-index:6;pointer-events:none;width:220px;font:600 12px/1.5 system-ui,sans-serif;color:#dfe8ea;text-shadow:0 1px 3px #000'), show = live && (o < 99.5 || sea); el.style.display = show ? 'block' : 'none';
  if (show) { if (!el.firstChild) el.innerHTML = '<div></div><div style="height:7px;background:#0009;border-radius:3px;overflow:hidden;margin-top:3px"><i style="display:block;height:100%;width:0"></i></div>'; const s = o <= 0 ? '<span style="color:#ff6a4a">沒有氧氣了 · 快找空氣！</span>' : under ? `<span style="color:${o < 35 ? '#ff9a6a' : '#bfeef0'}">氧氣剩 ${Math.ceil(o / 100 * DQ_O2)} 秒${sea ? ' · 發亮的氣罩可以補滿' : ' · 水淹過頭了'}</span>` : '<span style="color:#9fe86a">在空氣裡 · 氧氣補充中</span>'; if (el._s !== s) { el._s = s; el.firstChild.innerHTML = s; } const b = el.lastChild.firstChild; b.style.width = Math.max(2, o) + '%'; b.style.background = o < 35 ? '#ff5a3a' : '#5ad0e0'; }
  const m = zmEl('dqMask', 'position:fixed;inset:0;z-index:3;pointer-events:none;background:radial-gradient(ellipse 62% 74% at 50% 50%,rgba(4,18,22,0) 62%,rgba(5,20,24,.55) 82%,rgba(2,8,10,.97) 100%)'), k = live && (under || sea) ? 1 : 0; m.style.display = k ? 'block' : 'none'; if (k) m.style.boxShadow = o < 35 ? `inset 0 0 ${120 + 60 * Math.sin(game.time * 6)}px rgba(255,60,30,${(0.5 * (1 - o / 35)).toFixed(2)})` : 'none';
}

// ---------------------------------------------------------------------
//  HUD、連線、任務物件
// ---------------------------------------------------------------------
function dqHudBits(p, bits) {
  if (!dqOn()) return; const Y = ZM.dq, N = dqNear(p), i = Y.rm.findIndex(R => R.s === 1);
  if (i >= 0) { const D = DQ_ROOM[i].leak[Y.rm[i].l], d = Math.hypot(p.pos.x - D[0] - D[3] * 1.4, p.pos.z - D[1] - D[4] * 1.4); if (d < 48) bits.unshift(d < 1.9 ? `<b style="color:#9fe86a">正在堵住破口 ${Math.round(Y.rm[i].p * 100)}%</b>` : `<b style="color:#ff9a6a">${DQ_ROOM[i].name}進水 ${Y.rm[i].w.toFixed(1)} m · 破口在 ${Math.round(d)} 公尺外</b>`); }
  if (N) { const k = dqLkT(N.i); bits.push(k < DQ_LKT ? '注水中' : k < DQ_LKCD ? `排水中，${Math.ceil(DQ_LKCD - k)} 秒後可以再用` : '<b style="color:#ffd27a">按 E 封艙注水</b>'); }
}
const dqNet = () => { const Y = ZM.dq; return Y ? [Y.rm.map(R => R.s ? [R.s, R.l, r2n(R.w), r2n(R.p)] : 0), Y.lk.map(r => r ? r2n(r) : 0), zmSv().filter(a => a.dqO < 99.5).map(a => [a.nid, Math.round(a.dqO)])] : 0; };
function dqFromNet(X) { const Y = ZM.dq; if (!X || !Y) return; X[0].forEach((r, i) => { const R = Y.rm[i]; if (!r) { R.s = 0; R.w = 0; R.p = 0; return; } R.s = r[0]; R.l = r[1]; R.p = r[3]; R.w += (r[2] - R.w) * (Math.abs(r[2] - R.w) > 0.3 ? 1 : 0.3); }); Y.lk = X[1]; for (const a of zmSv()) a.dqO = 100; for (const [i, o] of X[2]) if (actors[i]) actors[i].dqO = o; }
function dqNetIn(a, d) { if (d.t !== 'dqu') return false; dqDo(a); return true; }
function dqNetEv(d) {
  if (d.t === 'dqr') { const z = actors[d.i]; if (z && ZM.dq) dqRiseFx(z, d.k); return true; } if (d.t === 'dqb') { if (ZM.dq) { dqPopFx(new V3(...d.p)); for (const z of actors) if (z.dqTank && Math.hypot(z.pos.x - d.p[0], z.pos.z - d.p[2]) < 0.9) { z.dqTank = 0; break; } } return true; } if (d.t === 'dqp') { if (ZM.dq) dqPatchFx(d.i); return true; } return false;
}
function dqActProp(P) {
  if (P.kind === 'key' && P.i === 13) {   // 待運冷藏櫃:箱蓋掀開,裡面是要送去沙漠的樣體
    const g = new THREE.Group(), wh = ckPaint(0xb9c4c2, 0.3, 0.45, 0.5), blk = ckBlack(); g.position.set(P.ox, topGround(P.ox, P.oz), P.oz); g.rotation.y = Math.atan2(P.x - P.ox, P.z - P.oz);
    lb(g, 1.5, 0.75, 0.9, wh, 0, 0.42, 0); lb(g, 1.56, 0.08, 0.96, blk, 0, 0.82, 0); const c = lb(g, 1.5, 0.12, 0.9, wh, 0, 1.24, -0.62); c.rotation.x = -1.25; for (const x of [-0.6, 0.6]) lb(g, 0.14, 0.7, 0.05, blk, x, 0.42, 0.47); lb(g, 1.2, 0.02, 0.62, new THREE.MeshBasicMaterial({ color: 0x9ff4ea }), 0, 0.87, 0);
    const n = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.46), rfPaint('dqShip', 384, 176, q => { q.fillStyle = '#e8e2cc'; q.fillRect(0, 0, 384, 176); q.fillStyle = '#1d2a2c'; q.font = 'bold 40px sans-serif'; q.fillText('樣本 0213-2', 20, 58); q.font = '30px sans-serif'; q.fillText('送往：沙漠實驗室', 20, 108); q.fillStyle = '#b02a1e'; q.fillText('待運', 20, 154); })); n.position.set(0, 0.44, 0.456); g.add(n);
    const j = tcJar(); j.position.y = 0.86; g.add(j); P.hot = j; zmAddMesh(g); P.prop = g; return true;
  }
  if (P.kind !== 'truck') return false;   // 吊臂的控制台
  const M = zmMats(), g = new THREE.Group(); g.position.set(P.ox, topGround(P.ox, P.oz), P.oz); g.rotation.y = Math.atan2(P.x - P.ox, P.z - P.oz); const yel = ckPaint(0xc89a24, 0.25, 0.5, 0.7), blk = ckBlack(), st = ckSteel(), k = new THREE.Group();
  lb(k, 0.9, 0.95, 0.5, yel, 0, 0.48, 0); const t = lb(k, 0.94, 0.07, 0.56, blk, 0, 1.0, 0.02); t.rotation.x = 0.3; for (const s of [-0.22, 0.22]) { ckRod(k, [s, 1.02, 0], [s, 1.3, 0.05], 0.022, st); ckCyl(k, 0.05, 0.05, 0.1, 'y', blk, s, 1.33, 0.05, 10); } g.add(ckMerge(k)); P.hot = lb(g, 0.12, 0.05, 0.12, M.sirenM, 0, 1.06, 0.12); zmAddMesh(g); P.prop = g; return true;
}
