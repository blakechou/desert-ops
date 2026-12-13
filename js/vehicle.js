'use strict';
// ======================================================================
//  吃雞模式載具:吉普車 (4 人座)
//  F 上下車 · 駕駛 W/S 油門倒車、A/D 轉向、空白鍵煞車 · 駕駛座第三人稱,乘客可以開槍
//  主機算物理;連線客人自己開車時由客人算,再把車況傳給主機
// ======================================================================
const VEH = { list: [], nextId: 1, eng: null, fEdge: false };
const VEH_SEATS = [[-0.45, -0.15], [0.45, -0.15], [-0.45, 0.95], [0.45, 0.95]];   // 座位 (車身座標 x, z;車頭朝 -z)
const VEH_WHEELS = [[-0.95, -1.35], [0.95, -1.35], [-0.95, 1.35], [0.95, 1.35]];
const VEH_COLS = [0x5d6a3c, 0x8a7a55, 0x3d5a78, 0x7a3a30, 0xb9b2a0, 0x4a4a46];
const VEH_MAX = 25, VEH_REV = -8, VEH_HX = 1.0, VEH_HZ = 2.15;
// 車種:吉普車 / 坦克 (坦克只在戰爭模式出現)
const vehProbe = (hx, hz) => [[-hx + 0.05, -hz + 0.05], [hx - 0.05, -hz + 0.05], [-hx + 0.05, hz - 0.05], [hx - 0.05, hz - 0.05], [0, -hz], [0, hz], [-hx, 0], [hx, 0], [-hx, -hz / 2], [hx, -hz / 2], [-hx, hz / 2], [hx, hz / 2]];
const VK = {
  jeep: { kind: 'jeep', tank: false, max: VEH_MAX, rev: VEH_REV, acc: 9, hx: VEH_HX, hz: VEH_HZ, hp: 100, bul: 0.3, blast: 1, seats: VEH_SEATS, seatY: [0.52, 0.52, 0.52, 0.52], wheels: VEH_WHEELS, wl: 2.7, wt: 1.9, ry: [0.45, 1.38], probe: vehProbe(1.0, 2.15), cam: 7.5, camH: 1.9 },
  tank: { kind: 'tank', tank: true, max: 12, rev: -6, acc: 5, hx: 1.7, hz: 3.25, hp: 900, bul: 0.03, blast: 1.6, seats: [[0, -0.7], [-1.0, 1.8], [1.0, 1.8], [0, 2.75]], seatY: [0.15, 1.3, 1.3, 1.3], wheels: [[-1.35, -2.5], [1.35, -2.5], [-1.35, 2.5], [1.35, 2.5]], wl: 5, wt: 2.7, ry: [0.25, 2.3], probe: vehProbe(1.7, 3.25), cam: 10, camH: 2.9 },
};
const TANK = { shells: [], tf: 0 };
const TANK_RELOAD = 3.5, TANK_SPD = 190, TANK_R = 7;
const VEH_BOX = { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 }, floor: true, mat: 'container' };

// 幾何體所有車共用 (每局重開才不會一直累積在顯示卡記憶體裡)
const VEH_GEO = new Map();
function vehGeo(k, make) { let g = VEH_GEO.get(k); if (!g) { g = make(); VEH_GEO.set(k, g); } return g; }
function vehMesh(col, kind, st) {
  if (kind === 'tank') return tankMesh(col, st);
  const g = new THREE.Group(), body = std({ color: col, roughness: 0.62, metalness: 0.25 }), dk = std({ color: 0x1e1e1e, roughness: 0.85 });
  const mt = std({ color: 0x8f9396, roughness: 0.35, metalness: 0.7 }), seat = std({ color: 0x3a2c22, roughness: 0.9 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fc4d8, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.4 });
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(vehGeo('b' + w + ',' + h + ',' + d, () => new THREE.BoxGeometry(w, h, d)), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  box(1.9, 0.35, 4.1, body, 0, 0.75, 0);                                   // 車身下半
  box(1.9, 0.42, 1.35, body, 0, 1.12, -1.38);                              // 引擎蓋
  box(0.1, 0.45, 2.75, body, -0.9, 1.15, 0.7); box(0.1, 0.45, 2.75, body, 0.9, 1.15, 0.7);
  box(1.9, 0.45, 0.1, body, 0, 1.15, 2.03);                                // 後擋板
  box(2.1, 0.08, 1.0, dk, 0, 0.98, -1.5).scale.set(1, 1, 1);               // 前輪弧
  box(2.1, 0.08, 1.0, dk, 0, 0.98, 1.35);                                  // 後輪弧
  box(1.75, 0.5, 0.04, glass, 0, 1.6, -0.72);                              // 擋風玻璃
  box(1.84, 0.06, 0.07, mt, 0, 1.87, -0.72); box(0.06, 0.55, 0.06, mt, -0.9, 1.6, -0.72); box(0.06, 0.55, 0.06, mt, 0.9, 1.6, -0.72);
  box(0.07, 0.95, 0.07, mt, -0.86, 1.82, 1.45); box(0.07, 0.95, 0.07, mt, 0.86, 1.82, 1.45); box(1.79, 0.07, 0.07, mt, 0, 2.28, 1.45);  // 防滾架
  box(0.07, 0.07, 1.2, mt, -0.86, 2.28, 0.85).rotation.x = -0.35; box(0.07, 0.07, 1.2, mt, 0.86, 2.28, 0.85).rotation.x = -0.35;
  for (const [x, z] of VEH_SEATS) { box(0.6, 0.14, 0.55, seat, x, 1.0, z); box(0.6, 0.55, 0.12, seat, x, 1.32, z + 0.3); }
  box(2.02, 0.18, 0.2, dk, 0, 0.62, -2.12); box(2.02, 0.16, 0.18, dk, 0, 0.62, 2.12);   // 保險桿
  box(1.15, 0.3, 0.05, dk, 0, 1.08, -2.07);                                // 水箱罩
  const lm = new THREE.MeshStandardMaterial({ color: 0xfff6d0, emissive: 0xfff0b0, emissiveIntensity: 0.7 });
  for (const x of [-0.68, 0.68]) { const l = new THREE.Mesh(vehGeo('lamp', () => new THREE.CylinderGeometry(0.12, 0.12, 0.06, 12)), lm); l.rotation.x = Math.PI / 2; l.position.set(x, 1.1, -2.08); g.add(l); }
  const rl = new THREE.MeshStandardMaterial({ color: 0xa01010, emissive: 0x600000 });
  for (const x of [-0.78, 0.78]) { const l = new THREE.Mesh(vehGeo('b0.22,0.12,0.04', () => new THREE.BoxGeometry(0.22, 0.12, 0.04)), rl); l.position.set(x, 1.2, 2.09); g.add(l); }
  const sp = new THREE.Mesh(vehGeo('spare', () => new THREE.TorusGeometry(0.28, 0.12, 8, 16)), dk); sp.position.set(0, 1.2, 2.2); g.add(sp);
  const sw = new THREE.Mesh(vehGeo('wheel', () => new THREE.TorusGeometry(0.17, 0.025, 6, 16)), dk); sw.position.set(-0.45, 1.45, -0.5); sw.rotation.x = -1.0; g.add(sw);
  box(0.5, 0.35, 0.5, std({ color: 0x55603a, roughness: 0.9 }), 0.55, 1.2, 1.7);   // 油桶 / 背包
  const wheels = [], wg = vehGeo('tire', () => new THREE.CylinderGeometry(0.42, 0.42, 0.32, 18).rotateZ(Math.PI / 2)), hub = vehGeo('hub', () => new THREE.CylinderGeometry(0.2, 0.2, 0.34, 8).rotateZ(Math.PI / 2));
  for (const [x, z] of VEH_WHEELS) {
    const piv = new THREE.Group(); piv.position.set(x, 0.42, z); g.add(piv);
    const w = new THREE.Group(); piv.add(w);
    const t = new THREE.Mesh(wg, dk); t.castShadow = true; w.add(t); w.add(new THREE.Mesh(hub, mt));
    const tread = new THREE.Mesh(vehGeo('b0.34,0.08,0.1', () => new THREE.BoxGeometry(0.34, 0.08, 0.1)), mt); tread.position.y = 0.3; w.add(tread);
    wheels.push({ piv, w, front: z < 0 });
  }
  g.userData.wheels = wheels;
  return g;
}
function tankMesh(col, st) {
  const g = new THREE.Group(), body = std({ color: col, roughness: 0.75, metalness: 0.3 }), dk = std({ color: 0x1c1c1a, roughness: 0.9 });
  const mt = std({ color: 0x6d706c, roughness: 0.45, metalness: 0.6 });
  const box = (w, h, d, m, x, y, z, par = g) => { const o = new THREE.Mesh(vehGeo('b' + w + ',' + h + ',' + d, () => new THREE.BoxGeometry(w, h, d)), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
  box(2.5, 0.7, 5.9, body, 0, 0.95, 0);                                    // 車身
  box(2.3, 0.35, 1.0, body, 0, 1.0, -3.1).rotation.x = 0.5;               // 前裝甲斜面
  box(2.3, 0.3, 0.6, body, 0, 1.05, 3.05);                                 // 後裝甲
  for (const x of [-1.42, 1.42]) {
    box(0.62, 0.62, 6.3, dk, x, 0.48, 0);                                  // 履帶
    box(0.78, 0.06, 6.45, body, x, 0.86, 0);                               // 擋泥板
    box(0.08, 0.32, 6.2, body, x * 1.09, 0.7, 0);                          // 側裙
  }
  box(0.5, 0.35, 0.5, mt, 0.8, 1.45, 2.3); box(0.5, 0.35, 0.5, mt, -0.8, 1.45, 2.3);  // 排氣 / 工具箱
  const wheels = [], rw = vehGeo('tankWheel', () => new THREE.CylinderGeometry(0.31, 0.31, 0.66, 12).rotateZ(Math.PI / 2));
  for (const x of [-1.42, 1.42]) for (let i = 0; i < 6; i++) {
    const piv = new THREE.Group(); piv.position.set(x, 0.36, -2.35 + i * 0.94); g.add(piv);
    const w = new THREE.Group(); piv.add(w);
    const t = new THREE.Mesh(rw, mt); w.add(t);
    const sp = new THREE.Mesh(vehGeo('b0.68,0.08,0.12', () => new THREE.BoxGeometry(0.68, 0.08, 0.12)), dk); sp.position.y = 0.2; w.add(sp);
    wheels.push({ piv, w, front: false });
  }
  // 砲塔 (跟著瞄準方向轉) + 砲管 (上下)
  const tur = new THREE.Group(); tur.position.set(0, 1.3, 0.3); g.add(tur);
  const tb = std({ color: new THREE.Color(col).multiplyScalar(0.82), roughness: 0.75, metalness: 0.3 });
  if (st === 'sherman') {
    // M4 雪曼:鑄造圓砲塔、較短的 75 mm 砲、車身高
    const tt = new THREE.Mesh(vehGeo('shTur', () => new THREE.CylinderGeometry(0.95, 1.12, 0.85, 16)), tb); tt.position.set(0, 0.45, 0.2); tt.castShadow = true; tur.add(tt);
    const td = new THREE.Mesh(vehGeo('shTop', () => new THREE.SphereGeometry(0.96, 16, 6, 0, TAU, 0, 0.5)), tb); td.position.set(0, 0.86, 0.2); tur.add(td);
    box(0.9, 0.55, 0.4, tb, 0, 0.42, -0.95, tur); box(1.1, 0.45, 0.6, tb, 0, 0.45, 1.2, tur);
    box(2.4, 0.7, 4.2, body, 0, 1.55, 0.5);                            // 高車身上層
  } else if (st === 'tiger') {
    // 虎式:方正大砲塔、長 88 mm 砲、砲口制退器
    box(2.4, 0.95, 2.7, tb, 0, 0.45, 0.2, tur); box(2.0, 0.12, 2.3, tb, 0, 0.98, 0.25, tur);
    box(1.2, 0.7, 0.45, tb, 0, 0.45, -1.25, tur); box(0.6, 0.35, 0.5, mt, 0.7, 1.15, 0.9, tur);
    box(2.7, 0.55, 5.4, body, 0, 1.5, 0.3);
  } else {
    box(2.1, 0.75, 2.8, tb, 0, 0.38, 0.15, tur);
    box(1.7, 0.2, 2.2, tb, 0, 0.85, 0.25, tur);
    box(1.0, 0.6, 0.5, tb, 0, 0.4, -1.35, tur);                          // 砲盾
    box(1.3, 0.5, 0.8, tb, 0, 0.42, 1.8, tur);                           // 砲塔後艙
  }
  const hatch = new THREE.Mesh(vehGeo('hatch', () => new THREE.CylinderGeometry(0.34, 0.36, 0.14, 12)), mt); hatch.position.set(0.45, 1.0, 0.5); tur.add(hatch);
  box(0.08, 0.08, 0.7, dk, -0.5, 1.08, 0.1, tur);                          // 機槍
  const gun = new THREE.Group(); gun.position.set(0, 0.4, -1.4); tur.add(gun);
  const BL = st === 'sherman' ? 3.0 : st === 'tiger' ? 5.2 : 4.2;
  const brl = new THREE.Mesh(vehGeo('tankGun' + BL, () => new THREE.CylinderGeometry(0.11, 0.15, BL, 10).rotateX(Math.PI / 2)), st ? body : mt); brl.position.z = -BL / 2; brl.castShadow = true; gun.add(brl);
  const mz = new THREE.Mesh(vehGeo(st === 'tiger' ? 'tigerMz' : 'tankMz', () => st === 'tiger' ? new THREE.BoxGeometry(0.42, 0.3, 0.5) : new THREE.CylinderGeometry(0.21, 0.21, 0.45, 10).rotateX(Math.PI / 2)), dk); mz.position.z = -BL; gun.add(mz);
  g.userData.wheels = wheels; g.userData.turret = tur; g.userData.gun = gun;
  return g;
}
// 車身座標 ↔ 世界座標
function vehW(v, lx, lz, out = new V3()) { const c = Math.cos(v.yaw), s = Math.sin(v.yaw); return out.set(v.pos.x + c * lx + s * lz, v.pos.y, v.pos.z - s * lx + c * lz); }
const VEH_STYLES = [null, 'sherman', 'tiger', 'willys', 'kubel'];
const VEH_STYLE_COL = { sherman: 0x4c5430, tiger: 0x8c8155, willys: 0x4b5232, kubel: 0x6c6a58 };
function vehSpawn(x, z, yaw, id, kind = 'jeep', st = null) {
  const K = VK[kind] || VK.jeep;
  const v = { id: id || VEH.nextId++, kind: K.kind, K, tYaw: yaw, tPit: 0, aimYaw: yaw, aimPit: 0, reloadT: 0, pos: new V3(x, 0, z), yaw, pitch: 0, roll: 0, spd: 0, steer: 0, vy: 0, hp: K.hp, seats: [null, null, null, null], dead: false, inp: { thr: 0, st: 0, br: 1 }, wr: 0, ground: true, lastAtt: null, tgt: null };
  if (id) VEH.nextId = Math.max(VEH.nextId, id + 1);
  v.pos.y = groundAt(x, z, terrainH(x, z) + 1.5);
  v.style = st;
  v.mesh = vehMesh(st ? VEH_STYLE_COL[st] : K.tank ? [0x5a6236, 0x6b6248, 0x4d5a45][v.id % 3] : VEH_COLS[v.id % VEH_COLS.length], K.kind, st); scene.add(v.mesh);
  VEH.list.push(v); vehGround(v, 0, true); vehVisual(v, 0);
  return v;
}
function vehClear() {
  // 材質每台車自己一份 (爆炸會變黑),移除時釋放;幾何體共用不釋放
  for (const v of VEH.list) { scene.remove(v.mesh); const ms = new Set(); v.mesh.traverse(o => { if (o.material) ms.add(o.material); }); ms.forEach(m => m.dispose()); }
  VEH.list = []; tankClear();
  for (const a of actors) { a.veh = null; a.seat = -1; }
  vehEngine(null);
}
// 開局:在地圖上的停車點放車 (位置被擋住就往旁邊找空地)
function vehSpawnAll() {
  vehClear();
  for (const [x, z, yaw] of (BR.vehSpots || [])) {
    let ok = null;
    for (let r = 0; r <= 14 && !ok; r += 2) for (let k = 0; k < (r ? 8 : 1) && !ok; k++) {
      const a = k / 8 * TAU, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      const tmp = { pos: new V3(px, groundAt(px, pz, terrainH(px, pz) + 1.5), pz), yaw };
      if (!vehBlocked(tmp, px, pz, yaw) && px > MAP.minX + 8 && px < MAP.maxX - 8 && pz > MAP.minZ + 8 && pz < MAP.maxZ - 8) ok = [px, pz];
    }
    if (ok) vehSpawn(ok[0], ok[1], yaw);
  }
}
// 車身碰到牆 / 樹 / 其他車 (低於 0.55 m 的台階可以直接開上去)
const _vp = [[-0.95, -2.1], [0.95, -2.1], [-0.95, 2.1], [0.95, 2.1], [0, -2.15], [0, 2.15], [-1, 0], [1, 0], [-1, -1.1], [1, -1.1], [-1, 1.1], [1, 1.1]];
function vehBlocked(v, x, z, yaw, gy = v.pos.y) {
  const c = Math.cos(yaw), s = Math.sin(yaw), K = v.K || VK.jeep, Q = K.hz + 0.5;
  for (const b of queryBoxes(x - Q, z - Q, x + Q, z + Q)) {
    if (b.floor || b.max.y < gy + (K.tank ? 0.75 : 0.55) || b.min.y > gy + 1.8) continue;
    for (const [lx, lz] of K.probe) { const px = x + c * lx + s * lz, pz = z - s * lx + c * lz; if (px > b.min.x && px < b.max.x && pz > b.min.z && pz < b.max.z) return b; }
  }
  for (const o of VEH.list) if (o !== v && Math.abs(o.pos.y - gy) < 2) {
    const ex = K.hx + o.K.hx, ez = K.hz + o.K.hz - 0.2;
    const d1 = Math.hypot(o.pos.x - x, o.pos.z - z); if (d1 > Math.max(ex, ez)) continue;
    const lx = (o.pos.x - x) * c - (o.pos.z - z) * s, lz = (o.pos.x - x) * s + (o.pos.z - z) * c;
    if (Math.abs(lx) < ex && Math.abs(lz) < ez && d1 < Math.hypot(o.pos.x - v.pos.x, o.pos.z - v.pos.z) + 0.001) return o;
  }
  return null;
}
// 四個輪子貼地:算高度、俯仰、側傾;下坡太快會飛起來
function vehGround(v, dt, snap) {
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw), h = [], K = v.K;
  for (const [lx, lz] of K.wheels) h.push(groundAt(v.pos.x + c * lx + s * lz, v.pos.z - s * lx + c * lz, v.pos.y + 0.7));
  const gy = (h[0] + h[1] + h[2] + h[3]) / 4, tp = Math.atan2((h[0] + h[1] - h[2] - h[3]) / 2, K.wl), tr = Math.atan2((h[1] + h[3] - h[0] - h[2]) / 2, K.wt);
  if (snap) { v.pos.y = gy; v.pitch = tp; v.roll = tr; v.vy = 0; v.ground = true; return; }
  if (v.pos.y > gy + 0.06) {
    v.vy -= G * dt; v.pos.y += v.vy * dt; v.ground = false;
    if (v.pos.y <= gy) { if (v.vy < -9) vehDamage(v, (-v.vy - 9) * 4, null); v.pos.y = gy; v.vy = 0; v.ground = true; }
  } else { v.vy = dt > 0 ? clamp((gy - v.pos.y) / dt, -2, 9) : 0; v.pos.y = gy; v.ground = true; }
  const k = Math.min(1, dt * (v.ground ? 10 : 1.5)); v.pitch += (tp - v.pitch) * k; v.roll += (tr - v.roll) * k;
}
function vehPhys(v, dt) {
  const I = v.inp, K = v.K;
  if (v.ground) {
    let a = 0;
    if (I.thr > 0.05) a = v.spd < -0.3 ? 16 : K.acc * (1 - Math.max(0, v.spd) / K.max);
    else if (I.thr < -0.05) a = v.spd > 0.3 ? -16 : -5 * (1 - Math.max(0, -v.spd) / -K.rev);
    v.spd += a * Math.abs(I.thr) * dt;
    const fr = (I.br ? 16 : 0) + (Math.abs(I.thr) < 0.05 ? 2.2 : 0) + Math.abs(v.spd) * 0.03;
    v.spd = v.spd > 0 ? Math.max(0, v.spd - fr * dt) : Math.min(0, v.spd + fr * dt);
    v.spd -= Math.sin(v.pitch) * G * 0.55 * dt;
  }
  v.spd = clamp(v.spd, K.rev, K.max);
  v.steer += (clamp(I.st, -1, 1) * 0.55 - v.steer) * Math.min(1, dt * 6);
  const y0 = v.yaw;
  if (K.tank) { if (v.ground) v.yaw -= v.steer / 0.55 * (0.95 - Math.abs(v.spd) / K.max * 0.35) * dt; }   // 履帶:原地也能轉
  else if (v.ground) v.yaw -= v.spd / 2.7 * Math.tan(v.steer) / (1 + Math.abs(v.spd) / 26) * dt;
  const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
  let nx = clamp(v.pos.x + fx * v.spd * dt, MAP.minX + 3, MAP.maxX - 3), nz = clamp(v.pos.z + fz * v.spd * dt, MAP.minZ + 3, MAP.maxZ - 3);
  let hit = (Math.abs(v.spd) > 0.01 || v.yaw !== y0) && vehBlocked(v, nx, nz, v.yaw);
  // 已經卡進障礙物裡:只要是往外移就放行,免得永遠卡住
  if (hit && hit.min && vehBlocked(v, v.pos.x, v.pos.z, y0) === hit) {
    const cx = (hit.min.x + hit.max.x) / 2, cz = (hit.min.z + hit.max.z) / 2;
    if (Math.hypot(nx - cx, nz - cz) > Math.hypot(v.pos.x - cx, v.pos.z - cz) + 1e-4) hit = null;
  }
  if (hit) {
    v.yaw = y0;
    const imp = Math.abs(v.spd);
    if (imp > 3 && nearCam(v.pos, 40)) Snd.play('grenBounce', { pos: v.pos.clone(), vol: Math.min(1, imp / 10), rate: 0.5, range: 12 });
    if (imp > 10) { vehDamage(v, (imp - 10) * 2.5, null); for (const a of v.seats) if (a && imp > 16) applyDamage(a, null, (imp - 16) * 3, 'chest', 'fall', 1, null, true); }
    if (hit.id) { hit.spd += v.spd * (hit.K.tank && !K.tank ? 0.03 : 0.4); if (K.tank && !hit.K.tank && imp > 2.5) vehDamage(hit, imp * 5, v.seats[0]); }
    if (hit.barrel && imp > 5) barrelHit(hit.barrel, imp > 12 ? 100 : 15, v.seats[0]);
    v.spd = -v.spd * 0.25; nx = v.pos.x; nz = v.pos.z;
  }
  v.pos.x = nx; v.pos.z = nz;
  vehGround(v, dt);
}
// 撞人 + 把走路的人推出車身
function vehActors(v, dt) {
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw), drv = v.seats[0], t = game.time, sp = Math.abs(v.spd);
  for (const a of actors) {
    if (!a.alive || a.veh || a.drop) continue;
    if (NET.client && a !== player) continue;
    const dx = a.pos.x - v.pos.x, dz = a.pos.z - v.pos.z; if (Math.abs(dx) > 4 || Math.abs(dz) > 4 || a.pos.y > v.pos.y + 1.9 || a.pos.y + 1.6 < v.pos.y) continue;
    const lx = dx * c - dz * s, lz = dx * s + dz * c, ex = v.K.hx + PR, ez = v.K.hz + PR;
    if (Math.abs(lx) >= ex || Math.abs(lz) >= ez) continue;
    if (sp > 4.5 && !NET.client && t > (a.carHitT || 0) && !v.dead) {
      a.carHitT = t + 0.7;
      const by = drv || null;
      if (!by || isEnemy(by, a)) applyDamage(a, by, sp * (v.K.tank ? 14 : 5), 'chest', 'car', 1, null);
      const sg = Math.sign(v.spd); a.vel.x += -Math.sin(v.yaw) * sg * sp * 0.6; a.vel.z += -Math.cos(v.yaw) * sg * sp * 0.6; a.vel.y = 3.5; a.onGround = false;
      v.spd *= 0.85;
    }
    const px = ex - Math.abs(lx), pz = ez - Math.abs(lz);
    let ox = 0, oz = 0; if (px < pz) ox = Math.sign(lx || 1) * px; else oz = Math.sign(lz || 1) * pz;
    a.pos.x += c * ox + s * oz; a.pos.z += -s * ox + c * oz;
  }
}
function vehSeatPos(a, v, i) {
  const [lx, lz] = v.K.seats[i], c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  a.pos.set(v.pos.x + c * lx + s * lz, v.pos.y + v.K.seatY[i] - Math.sin(v.pitch) * lz + Math.sin(v.roll) * lx, v.pos.z - s * lx + c * lz);
  a.vel.set(0, 0, 0); a.onGround = true;
  if (!a.crouch) { a.crouch = true; a.height = CROUCH_H; a.eyeH = CROUCH_EYE; }
}
function vehVisual(v, dt) {
  const m = v.mesh; m.position.copy(v.pos); m.rotation.order = 'YXZ'; m.rotation.set(v.pitch, v.yaw, v.roll);
  v.wr += v.spd * dt / 0.42;
  for (const w of m.userData.wheels) { w.w.rotation.x = -v.wr; if (w.front) w.piv.rotation.y = -v.steer; }
  if (m.userData.turret) { m.userData.turret.rotation.y = angDiff(v.yaw, v.tYaw); m.userData.gun.rotation.x = v.tPit - v.pitch * Math.cos(m.userData.turret.rotation.y); }
}
function vehInterp(v, dt) {
  const r = v.tgt; if (!r) return;
  const k = Math.min(1, dt * 12), far = Math.hypot(r[1] - v.pos.x, r[3] - v.pos.z) > 10;
  if (far) v.pos.set(r[1], r[2], r[3]); else { v.pos.x += (r[1] - v.pos.x) * k; v.pos.y += (r[2] - v.pos.y) * k; v.pos.z += (r[3] - v.pos.z) * k; }
  v.yaw += angDiff(v.yaw, r[4]) * (far ? 1 : k); v.pitch += (r[5] - v.pitch) * k; v.roll += (r[6] - v.roll) * k; v.spd = r[7]; v.steer = r[8];
  if (r[13] != null) { v.tYaw += angDiff(v.tYaw, r[13]) * k; v.tPit += (r[14] - v.tPit) * k; }
}
// 每格
function vehTick(dt) {
  if (!VEH.list.length) { vehEngine(null); return; }
  for (const v of VEH.list) {
    for (let i = 0; i < 4; i++) { const a = v.seats[i]; if (a && (!a.alive || a.veh !== v)) v.seats[i] = null; }
    const drv = v.seats[0];
    const local = NET.client ? drv === player : !(drv && drv.isRemote);
    if (local) {
      if (!drv || v.dead) v.inp = { thr: 0, st: 0, br: 1 };
      const y0 = v.yaw; vehPhys(v, dt);
      if (drv === player && !v.K.tank) player.yaw += v.yaw - y0;
    } else if (NET.client) vehInterp(v, dt);
    if (v.K.tank && !v.dead && (!NET.client || v.owned)) tankTurret(v, dt);
    vehActors(v, dt);
    for (let i = 0; i < 4; i++) { const a = v.seats[i]; if (a) vehSeatPos(a, v, i); }
    vehVisual(v, dt);
  }
  tankTick(dt);
  // 只在上車 / 下車時接管自己的模型顯示 (跳傘時由吃雞模式自己控制)
  const inV = !!(player.alive && player.veh);
  if (inV && specHidden !== player) player.model.visible = player.seat === 0 && !player.veh.K.tank;
  else if (VEH.pIn && player.alive && !player.drop && specHidden !== player) player.model.visible = false;
  VEH.pIn = inV;
  // 引擎聲:自己坐的車,或附近最近、有人開的車
  let ev = player.veh && player.veh.seats[0] && !player.veh.dead ? player.veh : null;
  if (!ev) { let bd = 60; for (const v of VEH.list) if (v.seats[0] && !v.dead) { const d = camera.position.distanceTo(v.pos); if (d < bd) { bd = d; ev = v; } } }
  vehEngine(ev);
}
function vehEngine(v) {
  if (!Snd.ready || !Snd.ctx) return;
  const c = Snd.ctx;
  if (!VEH.eng) {
    if (!v) return;
    const o1 = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(Snd.master); o1.start(); o2.start();
    VEH.eng = { o1, o2, f, g };
  }
  const E = VEH.eng, now = c.currentTime;
  if (!v) { E.g.gain.setTargetAtTime(0, now, 0.15); return; }
  const rpm = 0.2 + Math.min(1, Math.abs(v.spd) / VEH_MAX) * 0.8 + (Math.abs(v.inp.thr) > 0.1 ? 0.12 : 0), hz = 34 + rpm * 78;
  E.o1.frequency.setTargetAtTime(hz, now, 0.06); E.o2.frequency.setTargetAtTime(hz * 0.5, now, 0.06); E.f.frequency.setTargetAtTime(260 + rpm * 900, now, 0.06);
  const d = camera.position.distanceTo(v.pos), vol = player.veh === v ? 0.12 : 0.16 / (1 + d / 7);
  E.g.gain.setTargetAtTime(vol, now, 0.08);
}
// ---------------------------------------------------------------------
//  上下車
// ---------------------------------------------------------------------
function vehNear(a) {
  let best = null, bd = 3.8;
  for (const v of VEH.list) { if (v.dead) continue; const d = Math.hypot(v.pos.x - a.pos.x, v.pos.z - a.pos.z); if (d < bd && Math.abs(v.pos.y - a.pos.y) < 2.2) { bd = d; best = v; } }
  return best;
}
function vehEnter(a, v, seat) {
  if (a.veh || v.dead || !a.alive || a.downed || a.drop) return false;
  if (seat == null) { seat = a.isBot ? -1 : v.seats.indexOf(null); if (a.isBot) for (let i = 1; i < 4; i++) if (!v.seats[i]) { seat = i; break; } }
  if (seat < 0 || v.seats[seat]) return false;
  v.seats[seat] = a; a.veh = v; a.seat = seat; a.zoom = 0; a.planting = null;
  if (a.isRemote) a.tp = (a.tp | 0) + 1;
  if (a.isBot) { a.path = null; a.goals = []; a.curGoal = null; a.holdUntil = 0; }
  vehSeatPos(a, v, seat);
  if (a === player) vehLocalEnter(v, seat);
  return true;
}
function vehExit(a) {
  const v = a.veh; if (!v) return;
  const seat = a.seat; v.seats[seat] = null; a.veh = null; a.seat = -1;
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw), side = v.K.seats[seat][0] < 0 ? -1 : 1, sz = v.K.seats[seat][1], ox = v.K.hx + 0.75, oz = v.K.hz + 0.95;
  let done = false;
  for (const [lx, lz] of [[side * ox, sz], [-side * ox, sz], [side * ox, sz + 1.2], [0, -oz], [0, oz]]) {
    const px = v.pos.x + c * lx + s * lz, pz = v.pos.z - s * lx + c * lz, y = groundAt(px, pz, v.pos.y + 1.6);
    if (y > v.pos.y - 3 && boxFree(px, pz, PR, y + 0.05, y + STAND_H)) { a.pos.set(px, y, pz); done = true; break; }
  }
  if (!done) a.pos.set(v.pos.x, v.pos.y + 2.4, v.pos.z);
  a.vel.set(-Math.sin(v.yaw) * v.spd * 0.4, 0, -Math.cos(v.yaw) * v.spd * 0.4); a.onGround = false;
  a.crouch = false; a.height = STAND_H; a.eyeH = STAND_EYE;
  if (a.isRemote) a.tp = (a.tp | 0) + 1;
  if (a.isBot) { a.path = null; a.curGoal = null; a.goals = []; a.holdUntil = 0; }
  if (a === player) vehLocalExit(v);
}
function vehToggle(a) {
  if (!a.alive || a.downed || a.drop) return;
  if (a.veh) { vehExit(a); return; }
  const v = vehNear(a);
  if (!v) return;
  if (!vehEnter(a, v)) hintA(a, '車上沒有空位了', 1.5);
}
// 本機玩家上 / 下車的畫面處理
function vehLocalEnter(v, seat) {
  player.yaw = seat === 0 ? v.yaw : player.yaw; player.pitch = seat === 0 ? (v.K.tank ? 0.1 : -0.12) : player.pitch; if (seat === 0 && v.K.tank) { v.aimYaw = v.tYaw; v.aimPit = v.tPit; }
  player.reloading = false;
  HUD.hint(seat === 0 && v.K.tank ? (TOUCH.on ? '坦克 — 左搖桿移動、右邊拖曳轉砲塔 · 按「開火」發射主砲' : '坦克 — W/S 前進後退 · A/D 原地轉向 · 滑鼠瞄準 · 左鍵發射主砲 · F 下車') : seat === 0 ? (TOUCH.on ? '駕駛中 — 左搖桿前後是油門 / 倒車、左右轉向 · 按「下車」離開' : '駕駛中 — W/S 油門倒車 · A/D 轉向 · 空白鍵煞車 · F 下車') : '你坐在乘客座,可以開槍 · ' + (TOUCH.on ? '按「下車」離開' : 'F 下車'), 3);
}
function vehLocalExit() { player.pitch = 0; }
function vehRequest() {
  if (!islandMode() || !inGame() || !player.alive) return;
  if (NET.client) { if (player.veh || vehNear(player)) NET.send({ t: 'vh' }); return; }
  vehToggle(player);
}
addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat && islandMode() && inGame()) { vehRequest(); e.preventDefault(); } });
// 玩家在車上:駕駛輸入。回傳 true 表示是駕駛 (不能開槍、不能走)
function vehPlayer(p, dt) {
  const v = p.veh; if (!v) return false;
  if (p.seat !== 0) return false;
  let thr = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), st = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  if (TOUCH.mx || TOUCH.my) { thr = clamp(-TOUCH.my * 1.4, -1, 1); st = clamp(TOUCH.mx * 1.3, -1, 1); }
  v.inp = { thr, st, br: keys.Space ? 1 : 0 };
  if (v.K.tank) {
    tankPlayerAim(p, v);
    if (mouse.left && !v.dead && game.time >= v.reloadT) {
      if (NET.client) { TANK.tf++; v.reloadT = game.time + TANK_RELOAD; } else tankFire(v, p);
    }
    return true;
  }
  // 視角慢慢回到車頭方向
  if (thr || Math.abs(v.spd) > 3) p.yaw += angDiff(p.yaw, v.yaw) * Math.min(1, dt * 1.2);
  return true;
}
// 第三人稱追車鏡頭
const _vc = new V3(), _vd = new V3();
function vehCamera(p) {
  const v = p.veh; if (!v || p.seat !== 0) return false;
  if (camera.fov !== 74) { camera.fov = 74; camera.updateProjectionMatrix(); setPSScale(); }
  const pit = clamp(p.pitch - 0.1, -0.9, 0.5), f = fwd(p.yaw, pit);
  _vc.set(v.pos.x, v.pos.y + v.K.camH, v.pos.z); _vd.copy(f).multiplyScalar(-1);
  const hit = rayWorld(_vc, _vd, v.K.cam), dist = hit ? Math.max(1.2, hit.t - 0.3) : v.K.cam;
  camera.position.copy(_vc).addScaledVector(_vd, dist); camera.position.y += 0.6;
  camera.rotation.set(pit - 0.06, p.yaw, 0);
  return true;
}
// ---------------------------------------------------------------------
//  受損:子彈、手榴彈、撞擊 → 爆炸
// ---------------------------------------------------------------------
function vehRay(v, o, d, lim) {
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw), rx = o.x - v.pos.x, ry = o.y - v.pos.y, rz = o.z - v.pos.z;
  const ox = rx * c - rz * s, oz = rx * s + rz * c, dx = d.x * c - d.z * s, dz = d.x * s + d.z * c;
  let t0 = 0, t1 = lim;
  const K = v.K; for (const [oo, dd, lo, hi] of [[ox, dx, -K.hx, K.hx], [ry, d.y, K.ry[0], K.ry[1]], [oz, dz, -K.hz, K.hz]]) {
    if (Math.abs(dd) < 1e-9) { if (oo < lo || oo > hi) return null; continue; }
    let a = (lo - oo) / dd, b = (hi - oo) / dd; if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return null;
  }
  return t0 > 0.01 ? t0 : null;
}
function vehTrace(o, d, lim) {
  let best = null, bt = lim;
  for (const v of VEH.list) { if (Math.abs(v.pos.x - o.x) > lim + 5 && Math.abs(v.pos.z - o.z) > lim + 5) continue; const t = vehRay(v, o, d, bt); if (t != null && t < bt) { bt = t; best = v; } }
  return best ? { v: best, t: bt } : null;
}
function vehDamage(v, dmg, att) {
  if (NET.client || v.dead) return;
  v.hp -= dmg; if (att) v.lastAtt = att;
  if (v.hp <= 0) vehExplode(v);
}
function vehBlast(p, att) {
  for (const v of VEH.list) { const d = v.pos.distanceTo(p); if (d < 7) vehDamage(v, 90 * (1 - d / 7) * v.K.blast, att); }
}
function vehExplode(v) {
  v.dead = true; v.hp = 0;
  NET.ev({ t: 'vx', id: v.id });
  vehBoomFx(v);
  const att = v.lastAtt, c = v.pos.clone();
  for (const a of actors) {
    if (!a.alive || a.isHostage) continue;
    const inside = a.veh === v, d = a.pos.distanceTo(c);
    if (!inside && d > 6.5) continue;
    if (inside) vehExit(a);
    const dmg = inside ? 85 : 110 * (1 - d / 6.5);
    if (dmg > 1) applyDamage(a, att && att !== a ? att : null, dmg, 'chest', 'veh', 1, null, true);
  }
}
function vehBoomFx(v) {
  v.dead = true;
  const p = v.pos.clone().add(new V3(0, 1, 0)); fxExplosion(p);
  Snd.play('explosion', { pos: p.clone(), vol: 1.3, range: 30, curve: 1.1, rev: 0.6, air: 90 });
  boomLight.color.setHex(0xff8a3a); boomLight.position.copy(p); boomLight.intensity = 9;
  v.mesh.traverse(o => { if (o.isMesh && o.material && o.material.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.18); if (o.material.emissive) o.material.emissive.setHex(0); } });
  v.mesh.rotation.z += 0.04;
}
// ---------------------------------------------------------------------
//  連線
// ---------------------------------------------------------------------
function vehNet() {
  const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;
  return VEH.list.map(v => [v.id, r2(v.pos.x), r2(v.pos.y), r2(v.pos.z), r3(v.yaw), r3(v.pitch), r3(v.roll), r2(v.spd), r3(v.steer), Math.ceil(v.hp), v.seats.map(a => a ? a.nid : -1), v.dead ? 1 : 0, v.K.tank ? 1 : 0, r3(v.tYaw), r3(v.tPit), r2(Math.max(0, v.reloadT - game.time)), Math.max(0, VEH_STYLES.indexOf(v.style || null))]);
}
function vehFromNet(V) {
  const seen = new Set();
  for (const r of V) {
    let v = VEH.list.find(x => x.id === r[0]);
    if (!v) { v = vehSpawn(r[1], r[3], r[4], r[0], r[12] ? 'tank' : 'jeep', VEH_STYLES[r[16] | 0] || null); v.pos.set(r[1], r[2], r[3]); if (r[13] != null) { v.tYaw = r[13]; v.tPit = r[14]; } }
    seen.add(v);
    const mine = r[10][0] === player.nid && player.alive;
    if (!mine || !v.owned) v.tgt = r;
    if (mine && !v.owned) { v.pos.set(r[1], r[2], r[3]); v.yaw = r[4]; v.spd = r[7]; }
    v.owned = mine;
    v.hp = r[9];
    if (r[15] != null && !mine) v.reloadT = game.time + r[15];
    if (r[11] && !v.dead) vehBoomFx(v);
    v.seats = r[10].map(n => n >= 0 ? actors[n] || null : null);
  }
  for (const v of VEH.list.slice()) if (!seen.has(v)) { scene.remove(v.mesh); VEH.list.splice(VEH.list.indexOf(v), 1); }
  for (const a of actors) {
    const nv = VEH.list.find(v => v.seats.includes(a)) || null;
    if (nv !== a.veh) {
      const old = a.veh; a.veh = nv; a.seat = nv ? nv.seats.indexOf(a) : -1;
      if (a === player) { if (nv) vehLocalEnter(nv, a.seat); else if (old) { vehLocalExit(old); a.crouch = false; a.height = STAND_H; a.eyeH = STAND_EYE; } }
      if (!nv && a !== player) { a.crouch = false; a.height = STAND_H; }
    } else if (nv) a.seat = nv.seats.indexOf(a);
  }
}
// 客人開車時,把車況附在輸入封包裡
function vehInputState() {
  const v = player.veh; if (!v || player.seat !== 0) return undefined;
  const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;
  return [v.id, r2(v.pos.x), r2(v.pos.y), r2(v.pos.z), r3(v.yaw), r3(v.pitch), r3(v.roll), r2(v.spd), r3(v.steer), r2(v.inp.thr), r3(v.aimYaw), r3(v.aimPit), TANK.tf];
}
function vehApplyInput(a, vs) {
  const v = a.veh; if (!v || a.seat !== 0 || v.id !== vs[0] || v.dead) return;
  if (Math.hypot(vs[1] - v.pos.x, vs[3] - v.pos.z) > 40) return;
  v.pos.set(vs[1], vs[2], vs[3]); v.yaw = vs[4]; v.pitch = vs[5]; v.roll = vs[6]; v.spd = clamp(vs[7], v.K.rev, v.K.max); v.steer = vs[8]; v.inp = { thr: vs[9] || 0, st: 0, br: 0 };
  if (v.K.tank && vs[10] != null) { v.aimYaw = vs[10]; v.aimPit = vs[11]; if (a.tfSeen == null) a.tfSeen = vs[12]; else if (vs[12] !== a.tfSeen) { a.tfSeen = vs[12]; tankFire(v, a); } }
}
// ---------------------------------------------------------------------
//  電腦隊友:真人隊友上車就跟著上車,下車就跟著下車
// ---------------------------------------------------------------------
// 隊長:隊上的真人優先,否則第一個還站著的電腦
// (每格算一次所有小隊的隊長,100v100 時不用每個電腦都掃一遍全部人)
const VEH_LD = { t: -1, n: 0, m: new Map() };
function vehLeader(b) {
  if (VEH_LD.t !== game.time || VEH_LD.n !== actors.length) {
    VEH_LD.t = game.time; VEH_LD.n = actors.length; VEH_LD.m.clear();
    for (const o of actors) {
      if (!o.alive || o.downed || o.drop || o.isHostage) continue;
      const c = VEH_LD.m.get(o.squad); if (!c || (c.isBot && !o.isBot)) VEH_LD.m.set(o.squad, o);
    }
  }
  return VEH_LD.m.get(b.squad) || null;
}
function vehBotTick(b, dt) {
  const t = game.time, ld = vehLeader(b);
  if (b.veh) {
    const v = b.veh;
    if (v.dead) { vehExit(b); return true; }
    if (b.seat === 0) { vehBotDrive(b, v, dt); return true; }
    // 乘客:隊長下車就跟著下;沒人開而且車停了也下車
    const drv = v.seats[0];
    if (!ld || (ld !== b && !ld.veh) || (ld.veh && ld.veh !== v) || (!drv && Math.abs(v.spd) < 2)) { if (Math.abs(v.spd) < 6) vehExit(b); }
    return true;
  }
  const g = b.curGoal;
  if (g && g.board) {
    const v = g.board;
    const bad = v.dead || b.targetVis || (g.drive ? !!v.seats[0] || ld !== b : (!ld || !ld.veh || ld.veh !== v || !v.seats.slice(1).includes(null)));
    if (bad) { b.curGoal = null; b.path = null; if (g.drive) b.vehNoT = t + 8; return false; }
  }
  if (b.downed || b.targetVis) return false;
  // 跟隊長上車
  if (ld && ld !== b && ld.veh && !ld.veh.dead && v_free(ld.veh)) {
    const v = ld.veh, d = Math.hypot(v.pos.x - b.pos.x, v.pos.z - b.pos.z);
    if (d > 60) return false;
    if (d < 4.2) { vehEnter(b, v); return true; }
    if (!b.path || t > (b.vehPathT || 0)) { b.vehPathT = t + 1.2; setBotGoal(b, v.pos.x, v.pos.z); b.curGoal = { p: [v.pos.x, v.pos.z], board: v }; }
    return false;
  }
  // 自己是隊長:要跑很遠,附近又有空車,就去開車
  if (ld !== b) return false;
  if (g && g.drive) {
    const v = g.board, d = Math.hypot(v.pos.x - b.pos.x, v.pos.z - b.pos.z);
    if (d < 4.2) { const dest = g.dest; if (vehEnter(b, v, 0)) { b.vehDest = dest; b.vehWaitT = t + 7; b.vehT0 = t; } return true; }
    if (!b.path || t > (b.vehPathT || 0)) { b.vehPathT = t + 1.5; setBotGoal(b, v.pos.x, v.pos.z); b.curGoal.p = [v.pos.x, v.pos.z]; }
    return false;
  }
  if (t < (b.vehChkT || 0) || t < (b.vehNoT || 0)) return false;
  b.vehChkT = t + 2;
  const dest = vehBotDest(b); if (!dest) return false;
  const dd = Math.hypot(dest[0] - b.pos.x, dest[1] - b.pos.z);
  if (dd < 65) return false;
  let best = null, bd = Math.min(50, dd * 0.45);
  for (const v of VEH.list) {
    if (v.dead || v.seats.some(o => o) || actors.some(o => o !== b && o.isBot && o.curGoal && o.curGoal.board === v)) continue;
    const d = Math.hypot(v.pos.x - b.pos.x, v.pos.z - b.pos.z);
    if (d < bd && Math.abs(v.pos.y - b.pos.y) < 6) { bd = d; best = v; }
  }
  if (!best) return false;
  b.goals = []; b.holdUntil = 0; b.pickGoal = null;
  setBotGoal(b, best.pos.x, best.pos.z);
  b.curGoal = { p: [best.pos.x, best.pos.z], board: best, drive: true, dest };
  return false;
}
function v_free(v) { return v.seats.slice(1).includes(null); }
// 想去的地方:在安全區外就往圈內開,否則看目前目標點
function vehBotDest(b) {
  const S = brSafe(), ds = Math.hypot(b.pos.x - S.x, b.pos.z - S.z);
  if (ds > S.r * 0.8 || (ds > S.r * 0.55 && ds > 70)) { const a = Math.atan2(b.pos.z - S.z, b.pos.x - S.x) + rand(-0.6, 0.6), rr = S.r * rand(0.15, 0.45); return [S.x + Math.cos(a) * rr, S.z + Math.sin(a) * rr]; }
  const g = b.curGoal;
  if (g && g.p && !g.board && !g.revive) return [g.p[0], g.p[1]];
  return null;
}
// 前方這個方向開 dist 公尺會不會撞到東西
function vehFeel(v, yaw, dist) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  for (let d = 2.5; d <= dist; d += 2.5) {
    const x = v.pos.x + fx * d, z = v.pos.z + fz * d;
    if (x < MAP.minX + 6 || x > MAP.maxX - 6 || z < MAP.minZ + 6 || z > MAP.maxZ - 6) return d - 2.5;
    const gy = terrainH(x, z);
    if (Math.abs(gy - v.pos.y) > d * 0.45 + 0.6) return d - 2.5;   // 太陡
    if (vehBlocked(v, x, z, yaw, gy)) return d - 2.5;
  }
  return dist;
}
// ---- 行車路網:4 m 一格,標出車子塞得進去、坡度不會太陡的格子,用 A* 規劃路線 ----
const VG = { cell: 4, nx: 0, nz: 0, x0: 0, z0: 0, ok: null, h: null, pen: null, key: null };
function vehGrid() {
  const key = MAP.minX + ',' + MAP.maxX + ',' + boxes.length;
  if (VG.key === key) return VG;
  const c = VG.cell; VG.x0 = MAP.minX + 4; VG.z0 = MAP.minZ + 4;
  VG.nx = Math.floor((MAP.maxX - 4 - VG.x0) / c); VG.nz = Math.floor((MAP.maxZ - 4 - VG.z0) / c);
  const n = VG.nx * VG.nz; VG.ok = new Uint8Array(n); VG.h = new Float32Array(n); VG.pen = new Uint8Array(n);
  const M = 1.45;
  for (let j = 0; j < VG.nz; j++) for (let i = 0; i < VG.nx; i++) {
    const x = VG.x0 + (i + 0.5) * c, z = VG.z0 + (j + 0.5) * c, h = terrainH(x, z), k = j * VG.nx + i;
    VG.h[k] = h;
    let ok = 1;
    for (const b of queryBoxes(x - M, z - M, x + M, z + M)) {
      if (b.floor || b.max.y < h + 0.55 || b.min.y > h + 1.9) continue;
      if (b.max.x > x - M && b.min.x < x + M && b.max.z > z - M && b.min.z < z + M) { ok = 0; break; }
    }
    VG.ok[k] = ok;
  }
  // 貼著障礙物的格子加一點成本,路線會走在空地中間
  for (let j = 0; j < VG.nz; j++) for (let i = 0; i < VG.nx; i++) {
    const k = j * VG.nx + i; if (!VG.ok[k]) continue;
    let p = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= VG.nx || jj >= VG.nz || !VG.ok[jj * VG.nx + ii]) p++; }
    VG.pen[k] = p;
  }
  VG.key = key;
  return VG;
}
function vgCell(x, z) { return [clamp(Math.floor((x - VG.x0) / VG.cell), 0, VG.nx - 1), clamp(Math.floor((z - VG.z0) / VG.cell), 0, VG.nz - 1)]; }
function vgNearestOk(i, j) {
  for (let r = 0; r < 8; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
    const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < VG.nx && jj < VG.nz && VG.ok[jj * VG.nx + ii]) return [ii, jj];
  }
  return null;
}
function vehRoute(sx, sz, tx, tz) {
  vehGrid();
  const s = vgNearestOk(...vgCell(sx, sz)), e = vgNearestOk(...vgCell(tx, tz)); if (!s || !e) return null;
  const N = VG.nx * VG.nz, g = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const sk = s[1] * VG.nx + s[0], ek = e[1] * VG.nx + e[0];
  const heap = [], hk = [];
  const push = (k, f) => { heap.push(f); hk.push(k); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p] <= heap[i]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; [hk[p], hk[i]] = [hk[i], hk[p]]; i = p; } };
  const pop = () => { const k = hk[0], lf = heap.pop(), lk = hk.pop(); if (heap.length) { heap[0] = lf; hk[0] = lk; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l] < heap[m]) m = l; if (r < heap.length && heap[r] < heap[m]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; [hk[m], hk[i]] = [hk[i], hk[m]]; i = m; } } return k; };
  g[sk] = 0; push(sk, 0);
  const ei = e[0], ej = e[1]; let it = 0;
  while (heap.length && it++ < 40000) {
    const k = pop(); if (closed[k]) continue; closed[k] = 1;
    if (k === ek) break;
    const i = k % VG.nx, j = (k / VG.nx) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= VG.nx || jj >= VG.nz) continue;
      const nk = jj * VG.nx + ii; if (!VG.ok[nk] || closed[nk]) continue;
      if (di && dj && (!VG.ok[j * VG.nx + ii] || !VG.ok[jj * VG.nx + i])) continue;
      const dh = Math.abs(VG.h[nk] - VG.h[k]); if (dh > 2.4) continue;
      const step = di && dj ? 1.414 : 1;
      const ng = g[k] + step * (1 + VG.pen[nk] * 0.6 + dh * 0.5);
      if (ng < g[nk]) { g[nk] = ng; from[nk] = k; push(nk, ng + Math.hypot(ii - ei, jj - ej)); }
    }
  }
  if (from[ek] < 0 && ek !== sk) return null;
  const pts = []; for (let k = ek; k >= 0; k = from[k]) pts.push([VG.x0 + (k % VG.nx + 0.5) * VG.cell, VG.z0 + (((k / VG.nx) | 0) + 0.5) * VG.cell]);
  pts.reverse(); pts.push([tx, tz]);
  return pts;
}
const VEH_FEEL = [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.35, -1.35, 1.9, -1.9, 2.5, -2.5];
function vehBotDrive(b, v, dt) {
  const t = game.time, S = brSafe();
  if (v.K.tank) {
    if (tankBotFight(b, v)) return;
    if (v.hp < 90) { v.inp = { thr: 0, st: 0, br: 1 }; if (Math.abs(v.spd) < 2.5) { vehExit(b); b.vehNoT = t + 20; b.vehDest = null; b.vehPath = null; } return; }
    if (!b.vehDest) {
      if (t < (b.tkHold || 0)) { v.inp = { thr: 0, st: 0, br: 1 }; return; }
      b.vehDest = typeof warTankDest === 'function' ? warTankDest(b) : null; b.vehT0 = t;
      if (!b.vehDest) { b.tkHold = t + 5; v.inp = { thr: 0, st: 0, br: 1 }; return; }
    }
  }
  let dest = b.vehDest;
  // 圈縮了,目的地跑到圈外 → 改往新圈裡開
  if (!dest || Math.hypot(dest[0] - S.x, dest[1] - S.z) > S.r * 0.9) { const a = Math.random() * TAU, rr = S.r * rand(0.1, 0.4); dest = b.vehDest = [S.x + Math.cos(a) * rr, S.z + Math.sin(a) * rr]; }
  const dd = Math.hypot(dest[0] - v.pos.x, dest[1] - v.pos.z);
  const stop = why => {
    v.inp = { thr: 0, st: 0, br: 1 };
    // 坦克:到了就停在那裡當砲台,過一陣子再換地方
    if (v.K.tank && why !== 'stuck' && why !== 'noroute') { b.vehDest = null; b.vehPath = null; b.tkHold = t + rand(6, 14); return; }
    if (v.K.tank) { b.vehStuckN = 0; b.vehDest = null; b.vehPath = null; b.tkHold = t + 3; return; }
    if (Math.abs(v.spd) < 2.5) { vehExit(b); b.vehNoT = t + (why === 'arrive' ? 25 : 12); b.vehDest = null; b.vehPath = null; b.vehWhy = why; }
  };
  // 等附近的隊友上車
  const mates = actors.filter(o => o !== b && o.alive && !o.downed && !o.drop && o.squad === b.squad && !o.veh && Math.hypot(o.pos.x - v.pos.x, o.pos.z - v.pos.z) < 60);
  if (t < (b.vehWaitT || 0) && mates.length && v_free(v) && !b.targetVis) { v.inp = { thr: 0, st: 0, br: 1 }; return; }
  if (dd < (v.K.tank ? 22 : 16)) return stop('arrive');
  if (!v.K.tank && v.hp < 28) return stop('hp');
  if (!v.K.tank && b.target && b.target.alive && b.lastSeenT > t - 1.5 && Math.hypot(b.target.pos.x - v.pos.x, b.target.pos.z - v.pos.z) < 40) return stop('fight');
  if (t - (b.vehT0 || t) > 90) return stop('long');
  // 卡住:倒車一下再換方向
  if (b.vehRevT > t) { v.inp = { thr: -1, st: b.vehRevSt, br: 0 }; return; }
  if (v.inp.thr > 0.3 && Math.abs(v.spd) < 1.2 && v.ground) { b.vehStuck = (b.vehStuck || 0) + dt; if (b.vehStuck > 1.1) { b.vehStuck = 0; b.vehStuckN = (b.vehStuckN || 0) + 1; b.vehRevT = t + 1.3; b.vehRevSt = -clamp(-angDiff(v.yaw, b.vehYaw || v.yaw) * 2.4, -1, 1) || 1; b.vehPath = null; if (b.vehStuckN > 6) return stop('stuck'); return; } }
  else b.vehStuck = 0;
  if (t - (b.vehStuckT0 || 0) > 25) { b.vehStuckT0 = t; b.vehStuckN = 0; }
  // 路線:沒有或目的地變了就重新規劃
  if (!b.vehPath || b.vehPathFor !== dest) { b.vehPath = vehRoute(v.pos.x, v.pos.z, dest[0], dest[1]); b.vehPathFor = dest; b.vehPi = 0; if (!b.vehPath) return stop('noroute'); }
  const P = b.vehPath;
  while (b.vehPi < P.length - 1 && Math.hypot(P[b.vehPi][0] - v.pos.x, P[b.vehPi][1] - v.pos.z) < 6) b.vehPi++;
  // 偏離路線太遠 → 重新規劃
  if (Math.hypot(P[b.vehPi][0] - v.pos.x, P[b.vehPi][1] - v.pos.z) > 16 && t > (b.vehReT || 0)) { b.vehReT = t + 2; b.vehPath = null; return; }
  if (t > (b.vehFeelT || 0)) {
    b.vehFeelT = t + 0.15;
    // 往前看:沿路線找一個看得到、開得過去的最遠點
    const look = clamp(7 + Math.abs(v.spd) * 0.7, 8, 22);
    let tgt = P[b.vehPi], acc = Math.hypot(tgt[0] - v.pos.x, tgt[1] - v.pos.z);
    for (let k = b.vehPi + 1; k < P.length && acc < look; k++) {
      acc += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]);
      const y = yawTo(P[k][0] - v.pos.x, P[k][1] - v.pos.z), dk = Math.hypot(P[k][0] - v.pos.x, P[k][1] - v.pos.z);
      if (vehFeel(v, y, dk) < dk - 0.5) break;
      tgt = P[k];
    }
    let want = yawTo(tgt[0] - v.pos.x, tgt[1] - v.pos.z);
    // 路上有車或其他臨時障礙 → 往旁邊閃
    const near = Math.min(10, Math.hypot(tgt[0] - v.pos.x, tgt[1] - v.pos.z));
    if (vehFeel(v, want, near) < near - 0.5) {
      for (const o of VEH_FEEL) { if (vehFeel(v, want + o, 7.5) >= 7.4) { want += o; break; } }
    }
    // 前方路線的轉彎程度,決定要不要減速
    let turn = 0; const k2 = Math.min(P.length - 1, b.vehPi + 4);
    if (k2 > b.vehPi) turn = Math.abs(angDiff(yawTo(P[b.vehPi][0] - v.pos.x, P[b.vehPi][1] - v.pos.z), yawTo(P[k2][0] - P[b.vehPi][0], P[k2][1] - P[b.vehPi][1])));
    b.vehYaw = want; b.vehLook = turn > 1.2 ? 9 : turn > 0.6 ? 15 : 28;
  }
  const e = angDiff(v.yaw, b.vehYaw);
  let spdW = clamp(b.vehLook * 0.8, 4, v.K.max - 1) * (Math.abs(e) > 0.9 ? 0.45 : Math.abs(e) > 0.45 ? 0.7 : 1);
  if (dd < 40) spdW = Math.min(spdW, 5 + dd * 0.35);
  const thr = v.spd < spdW ? 1 : v.spd > spdW + 1.5 ? 0 : 0.35;
  v.inp = { thr, st: clamp(-e * 2.4, -1, 1), br: v.spd > spdW + 4 ? 1 : 0 };
}
// 地圖 / 雷達上的車
function vehDrawMap(g, X, sc) {
  for (const v of VEH.list) {
    g.save(); g.translate(X(v.pos.x), X(v.pos.z)); g.rotate(-v.yaw);
    g.fillStyle = v.dead ? '#333' : v.seats.some(a => a && a.squad === player.squad) ? '#ffd84a' : '#d9d2bf'; g.strokeStyle = '#000'; g.lineWidth = 1;
    const w = Math.max(4, v.K.hx * 2 * sc), h = Math.max(7, v.K.hz * 2 * sc); if (v.K.tank && !v.dead) g.fillStyle = v.seats.some(a => a && a.squad === player.squad) ? '#ffd84a' : '#8c9a5a';
    g.fillRect(-w / 2, -h / 2, w, h); g.strokeRect(-w / 2, -h / 2, w, h);
    if (v.K.tank) { g.rotate(-angDiff(v.yaw, v.tYaw)); g.fillStyle = '#222'; g.fillRect(-1, -h * 0.95, 2, h * 0.75); }
    g.restore();
  }
}
function vehRadar(c) {
  for (const v of VEH.list) {
    c.save(); c.translate(v.pos.x, v.pos.z); c.rotate(-v.yaw); c.fillStyle = v.dead ? 'rgba(60,60,60,.9)' : v.K.tank ? 'rgba(150,170,95,.95)' : 'rgba(230,220,190,.95)'; c.fillRect(-v.K.hx, -v.K.hz, v.K.hx * 2, v.K.hz * 2); if (v.K.tank && !v.dead) { c.rotate(-angDiff(v.yaw, v.tYaw)); c.fillRect(-0.4, -6, 0.8, 5); } c.restore();
  }
}
