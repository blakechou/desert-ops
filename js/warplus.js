'use strict';
// ======================================================================
//  戰爭模式擴充
//  倒地  不是被爆頭、也沒被炸爛的話,先倒地 10 秒 (可以爬),隊友按住 E 5 秒救起 (血量 20)
//  醫護  醫護兵救人只要 3 秒,可以丟醫療包 (H / 手機「補包」),隊友踩到 +50 血
//  砲陣  雙方陣地最後方各有兩門高射砲:E 上砲、滑鼠瞄準、左鍵開砲,砲彈可以打到地圖另一頭,
//        也能把敵方空襲的飛機打下來;沒人操作時由砲組自動轟擊敵軍聚集的地方
//  掩體  諾曼第、索姆河的田野與無人地帶多了沙包陣地、殘破石牆和砲彈坑
// ======================================================================
const WAR_DOWN_T = 10, WAR_REV_T = 5, WAR_MED_REV = 3, WAR_REV_HP = 20;
const WAR_GUN_V = 120, WAR_GUN_RL = 2.8, WAR_MED_MAX = 4, WAR_MED_REGEN = 12;
const WP = { packs: [], guns: [], shells: [], wrecks: [], tags: [], packId: 0, ring: null, rangeT: 0, range: 0, impact: null };

// 救援的對象:吃雞看小隊,戰爭模式看陣營
const brMate = (o, r) => game.mode === 'war' ? o.team === r.team : o.squad === r.squad;
const brRevT = r => game.mode === 'zm' ? ZM_REV_T : game.mode === 'war' ? (r.warCls === 'medic' ? WAR_MED_REV : WAR_REV_T) : BR_REVIVE;

// ---------------------------------------------------------------------
//  倒地
// ---------------------------------------------------------------------
function warTryDown(v, att, wid, hs) {
  if (game.mode !== 'war' || v.downed || hs || v.isLeader || v.isHostage || v.veh || v.drop) return false;
  if (v.hp < -70) return false;                                   // 被炸爛、近距離重擊:直接陣亡
  if (!actors.some(o => o !== v && o.alive && !o.downed && o.team === v.team)) return false;
  if (v.gun) warGunLeave(v);
  v.downed = true; v.hp = 45; v.downBy = att && att !== v ? att : null; v.downW = wid; v.downT = game.time; v.downEnd = game.time + WAR_DOWN_T;
  brStopRevive(v); v.revivedBy = null; v.revHelp = null;
  v.reloading = false; v.zoom = 0; v.planting = null; v.burstQueue = 0; v.target = null; v.path = null; v.reviveWant = false; v.curGoal = null; setCrouch(v, true);
  NET.ev({ t: 'dn', v: v.nid, k: v.downBy ? v.downBy.nid : -1, w: wid, hs: 0 });
  if (v.downBy && v.downBy !== player) popA(v.downBy, '擊倒 ' + v.name);
  brDownFx(v, v.downBy, wid, false);
  return true;
}
// 電腦:附近有倒地的隊友就去救 (醫護兵範圍大,交火中也會去)
function warBotRevive(b) {
  const g = b.curGoal; if (g && g.revive) return true;
  const med = b.warCls === 'medic';
  if (b.targetVis && !med) return false;
  let best = null, bd = med ? 45 : 30;
  for (const o of actors) {
    if (o === b || !o.alive || !o.downed || o.team !== b.team || (o.revivedBy && o.revivedBy !== b)) continue;
    if (o.revHelp && o.revHelp !== b && o.revHelp.alive && !o.revHelp.downed && game.time < o.revHelpT) continue;
    const d = Math.hypot(o.pos.x - b.pos.x, o.pos.z - b.pos.z); if (d < bd) { bd = d; best = o; }
  }
  if (!best) return false;
  best.revHelp = b; best.revHelpT = game.time + 8;
  b.curGoal = { p: [best.pos.x, best.pos.z], revive: best }; b.goals = []; b.holdUntil = 0; b.pickGoal = null;
  setBotGoal(b, best.pos.x, best.pos.z);
  return true;
}

// ---------------------------------------------------------------------
//  醫療包
// ---------------------------------------------------------------------
let MED_GEO = null, MED_MAT = null;
function medMesh() {
  if (!MED_GEO) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#e8e4d8'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#c81e1e'; g.fillRect(25, 10, 14, 44); g.fillRect(10, 25, 44, 14);
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; g.strokeRect(1, 1, 62, 62);
    const tx = new THREE.CanvasTexture(c); tx.anisotropy = 4;
    MED_GEO = new THREE.BoxGeometry(0.44, 0.2, 0.32);
    MED_MAT = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.7, emissive: 0x220606 });
  }
  const m = new THREE.Mesh(MED_GEO, MED_MAT); m.castShadow = true; return m;
}
function warMedAdd(id, x, y, z, team) {
  const m = medMesh(); m.position.set(x, y + 0.1, z); m.rotation.y = Math.random() * TAU; scene.add(m);
  const p = { id, x, y, z, team, t: game.time, m }; WP.packs.push(p); return p;
}
function warMedDel(p) { scene.remove(p.m); const i = WP.packs.indexOf(p); if (i >= 0) WP.packs.splice(i, 1); }
// 醫護兵丟醫療包 (x, z 不給就丟在自己前方)
function warMedThrow(a, x, z) {
  if (!isWar() || game.state !== 'live' || !a.alive || a.downed || a.warCls !== 'medic') return false;
  if (!(a.medPacks > 0)) { if (a === player) HUD.hint('醫療包用完了,稍等會補充', 1.2); return false; }
  if (game.time < (a.medT || 0)) return false;
  if (NET.client) { NET.send({ t: 'med' }); a.medT = game.time + 1; return true; }
  if (x == null) { x = a.pos.x - Math.sin(a.yaw) * 1.1; z = a.pos.z - Math.cos(a.yaw) * 1.1; }
  if (!boxFree(x, z, 0.2, a.pos.y + 0.2, a.pos.y + 1)) { x = a.pos.x; z = a.pos.z; }
  const y = groundAt(x, z, a.pos.y + 1.2);
  a.medPacks--; a.medT = game.time + 1.2; a.medRegen = game.time + WAR_MED_REGEN;
  const p = warMedAdd(++WP.packId, x, y, z, a.team); p.by = a;
  NET.ev({ t: 'mpk', i: p.id, x: r2n(x), y: r2n(y), z: r2n(z), tm: a.team });
  Snd.play('pickup', { pos: new V3(x, y, z), vol: 0.5, range: 6, rate: 0.8 });
  if (WP.packs.length > 50) warMedRemove(WP.packs[0]);
  return true;
}
function warMedRemove(p) { warMedDel(p); NET.ev({ t: 'mpx', i: p.id }); }
function warMedTick() {
  const t = game.time;
  for (const a of actors) if (a.alive && a.warCls === 'medic' && a.medPacks < WAR_MED_MAX && t >= (a.medRegen || 0)) { a.medPacks++; a.medRegen = t + WAR_MED_REGEN; }
  for (const p of WP.packs.slice()) {
    if (t - p.t > 50) { warMedRemove(p); continue; }
    for (const a of actors) {
      if (!a.alive || a.downed || a.team !== p.team || a.hp >= warHpMax(a) || a.isHostage) continue;
      if (Math.hypot(a.pos.x - p.x, a.pos.z - p.z) > 1.3 || Math.abs(a.pos.y - p.y) > 1.8) continue;
      a.hp = Math.min(warHpMax(a), a.hp + 50);
      hintA(a, '醫療包 +50 ❤', 1.2);
      if (p.by && p.by !== a && actors.includes(p.by)) { popA(p.by, '治療 ' + a.name); p.by.heals = (p.by.heals | 0) + 1; }
      Snd.play('pickup', { pos: new V3(p.x, p.y, p.z), vol: 0.7, range: 8 });
      warMedRemove(p); break;
    }
  }
}
// 電腦醫護兵:看到受傷的隊友就丟醫療包到他腳邊
function warBotMed(b) {
  if (b.warCls !== 'medic' || !(b.medPacks > 0) || game.time < (b.medT || 0)) return;
  let best = null, bs = 66;
  for (const o of actors) {
    if (!o.alive || o.downed || o.team !== b.team || o.isHostage || o.veh) continue;
    if (Math.hypot(o.pos.x - b.pos.x, o.pos.z - b.pos.z) > (o === b ? 0 : 9)) continue;
    if (WP.packs.some(p => Math.hypot(p.x - o.pos.x, p.z - o.pos.z) < 3)) continue;
    if (o.hp < bs) { bs = o.hp; best = o; }
  }
  if (best) warMedThrow(b, best.pos.x + rand(-0.3, 0.3), best.pos.z + rand(-0.3, 0.3));
}

// ---------------------------------------------------------------------
//  高射砲
// ---------------------------------------------------------------------
let GUN_MATS = null;
function warGunMesh() {
  if (!GUN_MATS) GUN_MATS = { steel: std({ color: 0x55594a, roughness: 0.55, metalness: 0.55 }), dark: std({ color: 0x2c2e28, roughness: 0.5, metalness: 0.6 }), bag: MATS.burlap || std({ color: 0x8a7a58, roughness: 1 }) };
  const M = GUN_MATS, g = new THREE.Group(), yawG = new THREE.Group(), pitchG = new THREE.Group();
  const add = (par, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; par.add(m); return m; };
  // 十字形底座 + 四隻支腳
  add(g, new THREE.BoxGeometry(5.2, 0.22, 0.5), M.steel, 0, 0.32, 0); add(g, new THREE.BoxGeometry(0.5, 0.22, 5.2), M.steel, 0, 0.32, 0);
  for (const [x, z] of [[2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]]) add(g, new THREE.CylinderGeometry(0.28, 0.32, 0.12, 10), M.dark, x, 0.08, z);
  add(g, new THREE.CylinderGeometry(0.42, 0.55, 1.0, 14), M.steel, 0, 0.9, 0);
  // 旋轉台:砲架、防盾、座椅
  yawG.position.y = 1.4; g.add(yawG);
  add(yawG, new THREE.CylinderGeometry(0.9, 0.9, 0.16, 16), M.dark, 0, 0, 0);
  for (const s of [-1, 1]) add(yawG, new THREE.BoxGeometry(0.14, 1.0, 1.2), M.steel, s * 0.45, 0.5, 0.1);
  add(yawG, new THREE.BoxGeometry(2.2, 1.3, 0.08), M.steel, 0, 0.75, -1.15, -0.12);
  add(yawG, new THREE.BoxGeometry(0.4, 0.08, 0.4), M.dark, 0.75, 0.25, 0.9);
  // 俯仰:砲管、砲口制退器、復進機
  pitchG.position.set(0, 0.85, 0.15); yawG.add(pitchG);
  const barrel = new THREE.Group(); pitchG.add(barrel);
  add(barrel, new THREE.CylinderGeometry(0.09, 0.12, 5.6, 12), M.steel, 0, 0, -2.4, Math.PI / 2);
  add(barrel, new THREE.CylinderGeometry(0.15, 0.15, 0.5, 12), M.dark, 0, 0, -5.15, Math.PI / 2);
  add(barrel, new THREE.BoxGeometry(0.42, 0.42, 1.6), M.steel, 0, 0, 0.35);
  add(barrel, new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8), M.dark, 0, 0.27, -0.9, Math.PI / 2);
  return { g, yawG, pitchG, barrel };
}
// 砲位:地圖可以指定,不然放在基地正後方兩側
function warGunSpots(team) {
  const M = WAR.M; if (M && M.guns) return M.guns[team];
  const [bx, bz] = WAR.base[team], mid = WAR.flags.reduce((s, f) => [s[0] + f.x / WAR.flags.length, s[1] + f.z / WAR.flags.length], [0, 0]);
  let ux = bx - mid[0], uz = bz - mid[1]; const L = Math.hypot(ux, uz) || 1; ux /= L; uz /= L;
  const out = [];
  for (const s of [-1, 1]) {
    let x = bx + ux * 12 - uz * 10 * s, z = bz + uz * 12 + ux * 10 * s;
    x = clamp(x, MAP.minX + 8, MAP.maxX - 8); z = clamp(z, MAP.minZ + 8, MAP.maxZ - 8);
    out.push([x, z]);
  }
  return out;
}
function warGunsBuild() {
  warGunsClear();
  for (const team of ['CT', 'T']) {
    const mid = WAR.flags.reduce((s, f) => [s[0] + f.x / WAR.flags.length, s[1] + f.z / WAR.flags.length], [0, 0]);
    for (const [x, z] of warGunSpots(team) || []) {
      const y = groundAt(x, z, terrainH(x, z) + 4), M = warGunMesh();
      M.g.position.set(x, y, z); scene.add(M.g);
      const yaw = yawTo(mid[0] - x, mid[1] - z);
      const G = { team, x, y, z, M, yaw, pitch: 0.35, tYaw: yaw, tPitch: 0.35, user: null, reloadT: 0, aiT: game.time + rand(25, 40), fireAt: 0, kick: 0, i: WP.guns.length };
      WP.guns.push(G); warGunPose(G);
    }
  }
}
function warGunsClear() {
  for (const G of WP.guns) { scene.remove(G.M.g); if (G.user) { G.user.gun = null; } }
  WP.guns = [];
}
function warGunPose(G) {
  G.M.yawG.rotation.y = G.yaw; G.M.pitchG.rotation.x = G.pitch; G.M.barrel.position.z = G.kick * 0.45;
}
const warGunPivot = (G, out = new V3()) => out.set(G.x, G.y + 2.25, G.z);
function warGunMuzzle(G) { const d = fwd(G.yaw, G.pitch); return [warGunPivot(G).addScaledVector(d, 5.4), d]; }
function warGunNear(p) {
  let best = null, bd = 3.2;
  for (const G of WP.guns) { if (G.team !== p.team) continue; const d = Math.hypot(G.x - p.pos.x, G.z - p.pos.z); if (d < bd && Math.abs(G.y - p.pos.y) < 2) { bd = d; best = G; } }
  return best;
}
// E:上砲 / 下砲
function warGunUse(p) {
  if (!isWar() || !p.alive || p.downed || p.veh) return false;
  if (p.gun) { warGunLeave(p); return true; }
  const G = warGunNear(p); if (!G) return false;
  if (G.user && G.user !== p && G.user.alive) { HUD.hint(G.user.name + ' 正在操作這門砲', 1.5); return true; }
  G.user = p; p.gun = G; p.zoom = 0; p.reloading = false; p.yaw = G.yaw; p.pitch = G.pitch; p.vel.set(0, 0, 0);
  if (p === player) { HUD.hint('高射砲:滑鼠瞄準 · 左鍵開砲 · 紅圈是落點 · M 開地圖用座標射擊 · E 離開', 5); WP.mc = null; WP.mt = null; }
  return true;
}
function warGunLeave(p) { const G = p.gun; if (G && G.user === p) G.user = null; p.gun = null; }
function warGunSeat(G) { const x = G.x + Math.sin(G.yaw) * 2.2, z = G.z + Math.cos(G.yaw) * 2.2; return [x, groundAt(x, z, G.y + 2), z]; }
// 玩家在砲上:回傳 true 表示這格不再走一般移動 / 開槍
function warGunPlayer(p, dt) {
  const G = p.gun; if (!G || !p.alive || p.downed || !isWar()) { if (G) warGunLeave(p); return false; }
  if (eEdge) { eEdge = false; warGunLeave(p); return true; }
  p.pitch = clamp(p.pitch, -0.06, 1.5);
  G.yaw = p.yaw; G.pitch = p.pitch;
  const [sx, sy, sz] = warGunSeat(G); p.pos.set(sx, sy, sz); p.vel.set(0, 0, 0); p.onGround = true;
  if (BR.mapOpen && p === player) {
    // 地圖座標射擊:左鍵選落點,砲轉過去,裝填好就開砲
    if (mouse.leftEdge && WP.mc) warGunMapTarget(G, p, WP.mc.x, WP.mc.z);
    if (WP.mt && WP.mt.sol) { p.yaw = WP.mt.sol[0]; p.pitch = WP.mt.sol[1]; G.yaw = p.yaw; G.pitch = p.pitch; }
    if (WP.mt && WP.mt.q && game.time >= G.reloadT && game.state === 'live') { WP.mt.q = false; warGunFire(G, p); }
    return true;
  }
  if (mouse.left && game.time >= G.reloadT && game.state === 'live') warGunFire(G, p);
  return true;
}
function warGunCamera(p) {
  const G = p.gun, P = warGunPivot(G), d = fwd(G.yaw, G.pitch);
  camera.position.set(P.x + Math.sin(G.yaw) * 5.2, P.y + 1.5 + Math.max(0, d.y) * 1.2, P.z + Math.cos(G.yaw) * 5.2);
  camera.lookAt(P.x + d.x * 80, P.y + d.y * 80 + 1.0, P.z + d.z * 80);
}
function warGunFire(G, by) {
  const t = game.time; G.reloadT = t + WAR_GUN_RL; G.kick = 1;
  const [o, d] = warGunMuzzle(G);
  warGunFx(o, d);
  if (NET.client) { NET.send({ t: 'gsh', g: G.i, y: r3(G.yaw), p: r3(G.pitch) }); warShellAdd(o, d, G.team, null, false); return; }
  warShellAdd(o, d, G.team, by, true);
  NET.ev({ t: 'gs', g: G.i, y: r3(G.yaw), p: r3(G.pitch) });
}
function warGunFx(o, d) {
  for (let i = 0; i < 8; i++) PS.soft.spawn(o.clone(), d.clone().multiplyScalar(rand(2, 7)).add(rv3(1.2)), [0.55, 0.52, 0.48], rand(1.2, 2.4), 0.5, rand(2.5, 4), 0.5, -0.03, 2, rand(-0.5, 0.5));
  if (typeof boomFx === 'function') boomFx(o.clone().addScaledVector(d, 0.6), 0.3);
  Snd.play('explosion', { pos: o.clone(), vol: 0.9, rate: 1.9, range: 70, curve: 0.9, rev: 0.6, air: 200 });
}
const r3 = v => Math.round(v * 1000) / 1000;
// 砲彈:每格積分 + 重力,打到地形 / 建築就爆炸;經過敵機附近會把它打下來
let SHELL_GEO = null, SHELL_MAT = null;
function warShellAdd(o, d, team, by, dmg) {
  if (!SHELL_GEO) { SHELL_GEO = new THREE.CylinderGeometry(0.06, 0.08, 0.55, 6).rotateX(Math.PI / 2); SHELL_MAT = new THREE.MeshBasicMaterial({ color: 0xffd080, toneMapped: false }); }
  const m = new THREE.Mesh(SHELL_GEO, SHELL_MAT); m.position.copy(o); scene.add(m);
  WP.shells.push({ p: o.clone(), v: d.clone().multiplyScalar(WAR_GUN_V), team, by, dmg, m, t0: game.time, trT: 0 });
}
const _sd = new V3();
function warShellTick(dt) {
  for (let i = WP.shells.length - 1; i >= 0; i--) {
    const s = WP.shells[i]; let hit = null;
    for (let k = 0; k < 2 && !hit; k++) {
      const h = dt / 2; s.v.y -= 9.8 * h;
      const L = s.v.length() * h; _sd.copy(s.v).normalize();
      const r = rayWorld(s.p, _sd, L);
      if (r) hit = s.p.clone().addScaledVector(_sd, Math.max(0, r.t - 0.2));
      else s.p.addScaledVector(s.v, h);
      if (!hit && s.p.y < terrainH(s.p.x, s.p.z)) hit = new V3(s.p.x, terrainH(s.p.x, s.p.z) + 0.2, s.p.z);
      if (!hit) for (const st of WAR.strikes) {
        if (!st.jet || st.dead || (st.team && st.team === s.team)) continue;
        if (st.jet.position.distanceTo(s.p) < 10) { warPlaneDown(st, s.by); hit = s.p.clone(); hit.air = true; break; }
      }
    }
    s.m.position.copy(s.p); s.m.lookAt(s.p.x + s.v.x, s.p.y + s.v.y, s.p.z + s.v.z);
    if (game.time > s.trT) { s.trT = game.time + 0.03; PS.soft.spawn(s.p.clone(), rv3(0.3), [0.7, 0.68, 0.64], rand(0.8, 1.4), 0.12, rand(0.6, 1.0), 0.35, 0, 1.5, 0); }
    if (hit || game.time - s.t0 > 25 || s.p.y < -60) {
      scene.remove(s.m); WP.shells.splice(i, 1);
      if (hit && !hit.air) warBomb(hit, { team: s.team, by: s.dmg ? s.by : null, noDmg: !s.dmg });
      else if (hit) { fxExplosion(hit, 1.3); Snd.play('explosion', { pos: hit.clone(), vol: 0.9, range: 200, curve: 0.6, rev: 0.9, air: 40 }); }
    }
  }
}
// 敵機中彈:取消剩下的炸彈,飛機冒黑煙墜落
function warPlaneDown(st, by) {
  if (st.dead) return;
  st.dead = true; st.bi = WAR_BOMBS.length;
  const j = st.jet; st.jet = null;
  if (j) WP.wrecks.push({ m: j, v: new V3(-Math.sin(st.yaw) * (warWW1() ? 40 : 90), -2, -Math.cos(st.yaw) * (warWW1() ? 40 : 90)), smT: 0 });
  if (!NET.client) {
    NET.ev({ t: 'gpd', x: r2n(st.x), z: r2n(st.z) });
    const msg = (by ? by.name : '高射砲') + ' 擊落了一架' + (st.team ? teamName(st.team) : '敵方') + '轟炸機!';
    HUD.hint(msg, 3); NET.ev({ t: 'hi', s: msg, d: 3 });
    if (by && actors.includes(by)) { popA(by, '擊落敵機!'); by.planes = (by.planes | 0) + 1; }
  }
}
function warWreckTick(dt) {
  for (let i = WP.wrecks.length - 1; i >= 0; i--) {
    const w = WP.wrecks[i], m = w.m;
    w.v.y -= 9.8 * dt; m.position.addScaledVector(w.v, dt); m.rotation.z += dt * 1.8; m.rotation.x -= dt * 0.25;
    if (game.time > w.smT) { w.smT = game.time + 0.04; PS.soft.spawn(m.position.clone(), rv3(1), [0.08, 0.07, 0.07], rand(2.5, 4), 1, rand(4, 7), 0.75, -0.04, 1, rand(-0.5, 0.5)); }
    if (m.position.y < terrainH(m.position.x, m.position.z) + 0.5) {
      scene.remove(m); WP.wrecks.splice(i, 1);
      const P = new V3(m.position.x, terrainH(m.position.x, m.position.z) + 0.5, m.position.z);
      tankBoomFx(P, false);
    }
  }
}
// 砲組 (沒人操作時):對準敵軍聚集、附近沒有自己人的地方開砲
function warGunAim(G, x, y, z, high) {
  const P = warGunPivot(G), D = Math.hypot(x - P.x, z - P.z), dh = y - P.y, v = WAR_GUN_V, g = 9.8;
  if (D > v * v / g * 0.98) return null;
  const f = th => D * Math.tan(th) - g * D * D / (2 * v * v * Math.cos(th) ** 2) - dh;
  if (f(0.78) < 0) return null;
  // 低弧線:在 -0.3 ~ 0.78 之間;高弧線 (吊射,越過障礙):0.78 ~ 1.5
  let lo = high ? 0.78 : -0.3, hi = high ? 1.5 : 0.78;
  if (high && f(hi) > 0) return null;
  for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if ((f(m) > 0) !== !!high) hi = m; else lo = m; }
  return [yawTo(x - P.x, z - P.z), (lo + hi) / 2];
}
// 模擬一發砲彈的實際落點 (含建築、樹木等障礙)
function warGunTrace(G) {
  const [o, d] = warGunMuzzle(G), p = o.clone(), v = d.clone().multiplyScalar(WAR_GUN_V), dir = new V3();
  for (let k = 0; k < 600; k++) {
    v.y -= 9.8 * 0.05; const L = v.length() * 0.05; dir.copy(v).normalize();
    const r = rayWorld(p, dir, L); if (r) return p.addScaledVector(dir, r.t);
    p.addScaledVector(v, 0.05);
    if (p.x < MAP.minX - 50 || p.x > MAP.maxX + 50 || p.z < MAP.minZ - 50 || p.z > MAP.maxZ + 50) return null;
    const th = terrainH(p.x, p.z); if (p.y < th) return new V3(p.x, th, p.z);
  }
  return null;
}
function warGunAI(G, dt) {
  const t = game.time;
  if (G.user) return;
  if (G.fireAt) {
    G.yaw += clamp(angDiff(G.yaw, G.tYaw), -0.8 * dt, 0.8 * dt); G.pitch += clamp(G.tPitch - G.pitch, -0.5 * dt, 0.5 * dt);
    if (t >= G.fireAt) { G.fireAt = 0; G.aiT = t + rand(16, 28); warGunFire(G, null); }
    return;
  }
  if (t < G.aiT || game.state !== 'live') return;
  G.aiT = t + rand(4, 8);
  let best = null, bs = 2;
  for (const e of actors) {
    if (!e.alive || e.team === G.team || e.isHostage || e.drop) continue;
    const d = Math.hypot(e.pos.x - G.x, e.pos.z - G.z); if (d < 120 || d > 1300) continue;
    let s = 0; for (const o of actors) if (o.alive && o.team !== G.team && Math.abs(o.pos.x - e.pos.x) < 12 && Math.abs(o.pos.z - e.pos.z) < 12) s++;
    if (e.veh && e.veh.K.tank) s += 2;
    if (s <= bs) continue;
    if (actors.some(o => o.alive && o.team === G.team && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < 28)) continue;
    best = e; bs = s;
  }
  if (!best) return;
  const err = Math.hypot(best.pos.x - G.x, best.pos.z - G.z) * 0.02 + 4;
  const sol = warGunAim(G, best.pos.x + rand(-err, err), best.pos.y, best.pos.z + rand(-err, err));
  if (!sol) return;
  G.tYaw = sol[0]; G.tPitch = sol[1]; G.fireAt = t + 2.2;
}
// 預估落點 (玩家在砲上時顯示紅圈)
function warGunPredict(G) {
  const [o, d] = warGunMuzzle(G), p = o.clone(), v = d.clone().multiplyScalar(WAR_GUN_V);
  for (let k = 0; k < 500; k++) {
    v.y -= 9.8 * 0.05; p.addScaledVector(v, 0.05);
    if (p.x < MAP.minX - 50 || p.x > MAP.maxX + 50 || p.z < MAP.minZ - 50 || p.z > MAP.maxZ + 50) return null;
    const th = terrainH(p.x, p.z); if (p.y < th) return new V3(p.x, th, p.z);
  }
  return null;
}
function warGunTick(dt) {
  const t = game.time;
  for (const G of WP.guns) {
    if (G.user && (!G.user.alive || G.user.gun !== G)) G.user = null;
    if (!NET.client) warGunAI(G, dt);
    G.kick = Math.max(0, G.kick - dt * 3);
    warGunPose(G);
  }
  // 玩家在砲上:紅圈標示落點
  const G = player && player.gun;
  if (!WP.ring) { WP.ring = new THREE.Mesh(new THREE.RingGeometry(7.2, 8, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.8, depthTest: false, toneMapped: false })); WP.ring.renderOrder = 20; scene.add(WP.ring); }
  if (G && t > WP.rangeT) { WP.rangeT = t + 0.1; WP.impact = warGunPredict(G); WP.range = WP.impact ? Math.hypot(WP.impact.x - G.x, WP.impact.z - G.z) : 0; }
  WP.ring.visible = !!(G && WP.impact);
  if (WP.ring.visible) { WP.ring.position.set(WP.impact.x, WP.impact.y + 0.4, WP.impact.z); const s = clamp(WP.range / 250, 0.6, 3); WP.ring.scale.set(s, 1, s); }
}

// ---------------------------------------------------------------------
//  倒地隊友頭上的紅十字 (隔牆也看得到)
// ---------------------------------------------------------------------
let CROSS_MAT = null;
function warTagTick() {
  if (!CROSS_MAT) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.arc(32, 32, 28, 0, TAU); g.fill();
    g.fillStyle = '#d42020'; g.fillRect(26, 12, 12, 40); g.fillRect(12, 26, 40, 12);
    CROSS_MAT = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, toneMapped: false });
  }
  let n = 0;
  if (player && inGame()) for (const a of actors) {
    if (a === player || !a.alive || !a.downed || a.team !== player.team) continue;
    const d = Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z); if (d > 90) continue;
    let s = WP.tags[n]; if (!s) { s = new THREE.Sprite(CROSS_MAT); s.renderOrder = 21; scene.add(s); WP.tags[n] = s; }
    const k = clamp(d * 0.022, 0.45, 1.6) * (0.9 + 0.1 * Math.sin(game.time * 6));
    s.visible = true; s.position.set(a.pos.x, a.pos.y + 1.1, a.pos.z); s.scale.set(k, k, k); n++;
  }
  for (let i = n; i < WP.tags.length; i++) WP.tags[i].visible = false;
}

// ---------------------------------------------------------------------
//  每格 / 開局 / 清除 / HUD / 地圖
// ---------------------------------------------------------------------
function warPlusTick(dt) {
  warShellTick(dt); warWreckTick(dt); warGunTick(dt); warTagTick();
  if (NET.client || game.state !== 'live') return;
  const t = game.time;
  for (const a of actors) if (a.alive && a.downed) {
    if (a.revivedBy) a.downEnd += dt;                                   // 被救的時候不會繼續流血
    else if (t >= a.downEnd) killActor(a, a.downBy || null, a.downW || 'bleed');
  }
  brReviveTick();
  warMedTick();
}
function warPlusStart() {
  warPlusClear();
  for (const a of actors) { a.medPacks = WAR_MED_MAX; a.medRegen = 0; a.gun = null; }
  warGunsBuild();
}
function warPlusClear() {
  for (const p of WP.packs) scene.remove(p.m); WP.packs = [];
  for (const s of WP.shells) scene.remove(s.m); WP.shells = [];
  for (const w of WP.wrecks) scene.remove(w.m); WP.wrecks = [];
  for (const s of WP.tags) s.visible = false;
  if (WP.ring) WP.ring.visible = false;
  warGunsClear();
}
function warPlusSpawn(a) { a.medPacks = WAR_MED_MAX; a.medRegen = 0; if (a.gun) warGunLeave(a); a.downEnd = 0; a.revHelp = null; }
function warPlusOnKill(v) { v.downed = false; brStopRevive(v); v.revivedBy = null; if (v.gun) warGunLeave(v); }
function warPlusHUD(p, sub) {
  const t = game.time;
  if (p.alive && p.downed) {
    const left = Math.max(0, p.downEnd - t), rv = p.revivedBy || actors.some(o => o.revFlag && o.team === p.team && Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z) < 2.5);
    return `<b style="color:#ff8a6a;font-size:16px">你倒地了!${rv ? '隊友正在救你…' : Math.ceil(left) + ' 秒內爬向隊友等待救援'}</b> · ` + sub;
  }
  if (p.alive && (p.reviving || p.revFlag)) { const t0 = p.reviving ? p.reviving.t0 : p.revFlag; return `<b style="color:#9fe8b0">救援中… ${Math.min(100, Math.floor((t - t0) / brRevT(p) * 100))}%</b> (持續按住 E) · ` + sub; }
  if (p.alive && p.gun) {
    const G = p.gun, rl = G.reloadT - t;
    return `<b style="color:#ffd27a">高射砲</b> · 仰角 ${Math.round(G.pitch * 180 / Math.PI)}° · 落點 ${WP.impact ? Math.round(WP.range) + ' m' : '太遠'} · ${rl > 0 ? '<b style="color:#ff9a50">裝填 ' + rl.toFixed(1) + 's</b>' : '<b style="color:#8f8">就緒 (左鍵)</b>'} · E 離開 · ` + sub;
  }
  if (p.alive && !p.veh) {
    if (brReviveCand(p)) sub = '<b style="color:#9fe8b0">按住 E 救起隊友</b> · ' + sub;
    else if (warGunNear(p)) sub = '<b style="color:#ffd27a">按 E 操作高射砲</b> · ' + sub;
    if (p.warCls === 'medic') sub += ` · 醫療包 ${p.medPacks | 0} (H)`;
  }
  return sub;
}
// ---- 高射砲:地圖座標射擊 ----
function warMapView() {
  const cv = $('brMapC'), W = cv.width, { o, sc } = mapBox(W), r = cv.getBoundingClientRect();
  return { cv, W, sc, r, toW: px => px / sc + o };
}
function warMapAimMove(dx, dy) {
  const p = player; if (!p || !p.gun) return false;
  const V = warMapView(), wpp = (V.W / V.sc) / Math.max(100, V.r.width);
  if (!WP.mc) { const I = WP.impact || { x: p.gun.x - Math.sin(p.gun.yaw) * 200, z: p.gun.z - Math.cos(p.gun.yaw) * 200 }; WP.mc = { x: I.x, z: I.z }; }
  const lo = V.toW(0), hi = V.toW(V.W);
  WP.mc.x = clamp(WP.mc.x + dx * wpp * 0.9, lo, hi); WP.mc.z = clamp(WP.mc.z + dy * wpp * 0.9, lo, hi);
  return true;
}
function warGunMapTarget(G, p, x, z) {
  const y = terrainH(x, z), co = mapCoord(x, z);
  // 先試低弧線,被建築擋住就改用高弧線吊射;每種都用實際彈道修正幾次
  const oy = G.yaw, op = G.pitch;
  const solve = high => {
    let sol = warGunAim(G, x, y, z, high); if (!sol) return null;
    let ax = x, az = z, err = 1e9;
    for (let k = 0; k < 5; k++) {
      G.yaw = sol[0]; G.pitch = sol[1]; const P = warGunTrace(G); if (!P) break;
      const ex = x - P.x, ez = z - P.z; err = Math.hypot(ex, ez); if (err < 1.5) break;
      ax += ex; az += ez; const s2 = warGunAim(G, ax, terrainH(ax, az), az, high); if (!s2) break; sol = s2;
    }
    G.yaw = sol[0]; G.pitch = sol[1]; const P = warGunTrace(G); err = P ? Math.hypot(x - P.x, z - P.z) : 1e9;
    return { sol, err };
  };
  let best = solve(false);
  if (!best || best.err > 12) { const h = solve(true); if (h && (!best || h.err < best.err)) best = h; }
  G.yaw = oy; G.pitch = op;
  if (!best) { HUD.hint(`${co} 超出射程`, 1.5); return; }
  const sol = best.sol;
  WP.mc = { x, z }; WP.mt = { x, z, sol, q: true };
  const rl = G.reloadT - game.time;
  HUD.hint(`砲擊座標 ${co} · 距離 ${Math.round(Math.hypot(x - G.x, z - G.z))} m${rl > 0 ? ' · 裝填完成後開砲' : ''}`, 2);
}
// 觸控 / 沒鎖定滑鼠時:直接點地圖
addEventListener('pointerdown', e => {
  const p = player; if (!p || !p.gun || !BR.mapOpen || !isWar()) return;
  const V = warMapView(), r = V.r;
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
  if (locked()) return;
  const x = V.toW((e.clientX - r.left) / r.width * V.W), z = V.toW((e.clientY - r.top) / r.height * V.W);
  warGunMapTarget(p.gun, p, x, z); e.preventDefault(); e.stopPropagation();
}, true);
function warPlusMap(g, X, sc) {
  for (const G of WP.guns) { g.fillStyle = G.team === 'CT' ? '#8fc3ff' : '#ff9a72'; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.fillRect(X(G.x) - 4, X(G.z) - 4, 8, 8); g.strokeRect(X(G.x) - 4, X(G.z) - 4, 8, 8); }
  if (player && player.gun && WP.impact) { g.strokeStyle = '#ff3020'; g.lineWidth = 2; g.beginPath(); g.arc(X(WP.impact.x), X(WP.impact.z), 8 * sc + 3, 0, TAU); g.stroke(); }
  $('brMap').classList.toggle('aim', !!(player && player.gun && BR.mapOpen));
  if (player && player.gun && BR.mapOpen) {
    const G = player.gun, tip = document.querySelector('#brMap .brMapTip');
    if (!WP.mc) warMapAimMove(0, 0);
    if (WP.mt) { const x = X(WP.mt.x), z = X(WP.mt.z); g.strokeStyle = '#ffd040'; g.lineWidth = 2; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(X(G.x), X(G.z)); g.lineTo(x, z); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(x, z, 7, 0, TAU); g.stroke(); }
    const cx = X(WP.mc.x), cz = X(WP.mc.z), d = Math.hypot(WP.mc.x - G.x, WP.mc.z - G.z);
    g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - 10, cz); g.lineTo(cx - 3, cz); g.moveTo(cx + 3, cz); g.lineTo(cx + 10, cz); g.moveTo(cx, cz - 10); g.lineTo(cx, cz - 3); g.moveTo(cx, cz + 3); g.lineTo(cx, cz + 10); g.stroke();
    const lab = `${mapCoord(WP.mc.x, WP.mc.z)} · ${Math.round(d)} m`;
    g.font = 'bold 13px system-ui'; g.textAlign = 'left'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(lab, cx + 12, cz - 8); g.fillStyle = '#ffd040'; g.fillText(lab, cx + 12, cz - 8);
    const rl = G.reloadT - game.time;
    if (tip) tip.textContent = `高射砲座標射擊:${TOUCH.on ? '點地圖' : '移動滑鼠'}選落點 · ${TOUCH.on ? '點一下' : '左鍵'}開砲 · ${rl > 0 ? '裝填 ' + rl.toFixed(1) + ' 秒' : '已裝填'} · M 關閉`;
  }
  for (const a of actors) if (a.alive && a.downed && a.team === player.team) { g.fillStyle = '#ff4040'; g.font = 'bold 12px system-ui'; g.textAlign = 'center'; g.fillText('✚', X(a.pos.x), X(a.pos.z) + 4); }
}
function warPlusRadar(c) {
  for (const a of actors) if (a.alive && a.downed && a.team === player.team && a !== player) { c.fillStyle = '#ff4040'; c.fillRect(a.pos.x - 1.6, a.pos.z - 0.5, 3.2, 1); c.fillRect(a.pos.x - 0.5, a.pos.z - 1.6, 1, 3.2); }
}
// 連線:主機收到客人的請求
function warPlusNetIn(a, d) {
  if (d.t === 'med') { warMedThrow(a); return true; }
  if (d.t === 'gsh') {
    const G = WP.guns[d.g | 0]; if (!G || G.team !== a.team || !a.alive || game.time < G.reloadT - 0.3) return true;
    G.yaw = +d.y || 0; G.pitch = clamp(+d.p || 0, -0.06, 1.3); G.reloadT = game.time + WAR_GUN_RL; G.kick = 1;
    const [o, dir] = warGunMuzzle(G); warShellAdd(o, dir, G.team, a, true);
    NET.ev({ t: 'gs', g: G.i, y: r3(G.yaw), p: r3(G.pitch), n: a.nid });
    return true;
  }
  return false;
}
// 連線:客人收到主機的事件
function warPlusNetEv(d) {
  if (d.t === 'mpk') { warMedAdd(d.i, d.x, d.y, d.z, d.tm); return true; }
  if (d.t === 'mpx') { const p = WP.packs.find(q => q.id === d.i); if (p) warMedDel(p); return true; }
  if (d.t === 'gs') {
    const G = WP.guns[d.g | 0]; if (!G) return true;
    if (d.n === player.nid) return true;                    // 自己開的砲已經在本機畫過了
    G.yaw = d.y; G.pitch = d.p; G.kick = 1; const [o, dir] = warGunMuzzle(G); warGunFx(o, dir); warShellAdd(o, dir, G.team, null, false);
    return true;
  }
  if (d.t === 'gpd') { const st = WAR.strikes.find(s => Math.abs(s.x - d.x) < 0.2 && Math.abs(s.z - d.z) < 0.2); if (st) warPlaneDown(st, null); return true; }
  return false;
}
addEventListener('keydown', e => {
  if (!isWar() || !inGame() || e.repeat || !player || !player.alive) return;
  if (e.code === 'KeyH') { e.preventDefault(); warMedThrow(player); }
}, true);

// ---------------------------------------------------------------------
//  掩體:沙包陣地、殘破石牆 (地圖建造時呼叫)
// ---------------------------------------------------------------------
function warSandNest(x, z, face, ok) {
  const W = 2.2, D = 1.6, fz = z + face * D;
  if (!ok(x, z)) return false;
  brReserve(x - W, z - D, x + W, z + D);
  BLOCK_Y = Math.min(terrainH(x - W, fz), terrainH(x + W, fz), terrainH(x, z)) - 0.12;
  addSandbags(x - W, Math.min(fz, fz - face * 0.6), x + W, Math.max(fz, fz - face * 0.6), 1.05);
  addSandbags(x - W, Math.min(z, fz), x - W + 0.6, Math.max(z, fz), 0.9);
  addSandbags(x + W - 0.6, Math.min(z, fz), x + W, Math.max(z, fz), 0.9);
  BLOCK_Y = 0;
  return true;
}
function warStoneWall(x, z, ang, len, ok, rnd, mat = 'wall') {
  if (!ok(x, z)) return false;
  const n = Math.max(2, Math.round(len / 1.6)), ax = Math.abs(Math.cos(ang)) > Math.abs(Math.sin(ang));
  brReserve(x - len / 2 - 1, z - len / 2 - 1, x + len / 2 + 1, z + len / 2 + 1);
  for (let i = 0; i < n; i++) {
    if (rnd() < 0.15 && i > 0 && i < n - 1) continue;                       // 被炸開的缺口
    const a = -len / 2 + i * len / n, b = a + len / n - 0.05, h = 0.75 + rnd() * 0.85;
    const [x1, z1, x2, z2] = ax ? [x + a, z - 0.3, x + b, z + 0.3] : [x - 0.3, z + a, x + 0.3, z + b];
    const lo = Math.min(terrainH(x1, z1), terrainH(x2, z2), terrainH(x1, z2), terrainH(x2, z1));
    BLOCK_Y = 0; addBlock(x1, z1, x2, z2, h + 0.35, mat, lo - 0.35, { ao: false });
  }
  return true;
}
// 索姆河:無人地帶的沙包機槍位與殘牆
function warCoverSomme() {
  const ok = (x, z) => smOpen(x, z) && smOpen(x - 2.5, z) && smOpen(x + 2.5, z) && brFree(x, z, 3);
  for (let i = 0, n = 0; i < 300 && n < 30; i++) { const x = smR(-185, 185), z = smR(-96, 96); if (Math.hypot(x, z) < 26) continue; if (warSandNest(x, z, z > 0 ? -1 : 1, ok)) n++; }
  for (let i = 0, n = 0; i < 300 && n < 26; i++) { const x = smR(-185, 185), z = smR(-98, 98); if (Math.hypot(x, z) < 26) continue; if (warStoneWall(x, z, smRng() < 0.75 ? 0 : Math.PI / 2, smR(3.5, 7.5), ok, smRng)) n++; }
}
// 諾曼第:樹籬田野中的機槍陣地與石牆
function warCoverNormandy() {
  const ok = (x, z) => brFree(x, z, 4) && Math.abs(z + 300) > 34 && terrainH(x, z) > 1;
  for (let i = 0, n = 0; i < 600 && n < 42; i++) { const x = srange(-390, 390), z = srange(-470, 215); if (warSandNest(x, z, 1, ok)) n++; }
  for (let i = 0, n = 0; i < 600 && n < 40; i++) { const x = srange(-390, 390), z = srange(-470, 215); if (warStoneWall(x, z, srand() < 0.7 ? 0 : Math.PI / 2, srange(4, 9), ok, srand)) n++; }
  // 海灘上被炸出的彈坑邊,堆幾處沙包
  for (let i = 0, n = 0; i < 200 && n < 10; i++) { const x = srange(-380, 380), z = srange(345, 385); if (warSandNest(x, z, 1, (a, b) => brFree(a, b, 3))) n++; }
}
// 諾曼第的砲彈坑 (地形本身往下挖,建造前就決定位置)
const ND_CRATERS = (() => {
  let s = 77123; const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const avoid = [[-15, 155, 50], [-170, -40, 45], [60, -145, 60], [220, 112, 30], [60, -480, 65], [-190, -420, 50], [0, -300, 40], [-30, 236, 26], [-250, 240, 26], [210, 236, 26], [-30, 165, 20], [-290, 120, 14], [300, 150, 14], [-60, -40, 14], [170, -110, 14], [-300, -300, 14], [260, -420, 14], [-80, -440, 14], [130, 30, 12]];
  const out = [];
  const tryAdd = (x, z, R, dep) => {
    if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar + R)) return;
    if (out.some(c => Math.hypot(c[0] - x, c[1] - z) < c[2] + R + 2)) return;
    if (z < 215 && (Math.abs(((x + 400) % 60 + 60) % 60) < R + 7 || Math.abs(((200 - z) % 48 + 48) % 48) < R + 6)) return;   // 樹籬
    out.push([x, z, R, dep]);
  };
  for (let i = 0; i < 900 && out.length < 95; i++) tryAdd(-400 + r() * 800, -480 + r() * 690, 2.2 + r() * 2.8, 0);
  for (let i = 0; i < 300 && out.length < 125; i++) tryAdd(-390 + r() * 780, 340 + r() * 45, 2 + r() * 2.2, 0);
  for (const c of out) c[3] = c[2] * (0.3 + r() * 0.12);
  const H = new Map();
  for (const c of out) { const R = c[2] * 1.5; for (let ix = Math.floor((c[0] - R) / 16); ix <= Math.floor((c[0] + R) / 16); ix++) for (let iz = Math.floor((c[1] - R) / 16); iz <= Math.floor((c[1] + R) / 16); iz++) { const k = ix * 4096 + iz; if (!H.has(k)) H.set(k, []); H.get(k).push(c); } }
  return { list: out, H };
})();
function ndCraterH(x, z) {
  const L = ND_CRATERS.H.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)); if (!L) return 0;
  let h = 0;
  for (const [cx, cz, R, dep] of L) {
    const d = Math.hypot(x - cx, z - cz); if (d > R * 1.5) continue;
    const q = d / R;
    if (q < 1) h -= dep * (1 - q * q) * (1 - q * q) * 1.05;
    h += dep * 0.22 * Math.exp(-(((q - 1.02) / 0.28) ** 2));
  }
  return h;
}

// ---------------------------------------------------------------------
//  勳章與戰績紀錄 (戰爭模式結束時頒發;生涯紀錄存在這台裝置上)
// ---------------------------------------------------------------------
const WAR_MEDALS = [
  { id: 'k5', n: '銅星勳章', d: '單場擊殺 5 人', ic: '★', c: '#c98a4a', ok: a => a.kills >= 5 && a.kills < 10 },
  { id: 'k10', n: '銀星勳章', d: '單場擊殺 10 人', ic: '★', c: '#cfd6dc', ok: a => a.kills >= 10 && a.kills < 20 },
  { id: 'k20', n: '金星勳章', d: '單場擊殺 20 人', ic: '★', c: '#ffd24a', ok: a => a.kills >= 20 && a.kills < 35 },
  { id: 'k35', n: '戰神勳章', d: '單場擊殺 35 人', ic: '✦', c: '#ff7a4a', ok: a => a.kills >= 35 },
  { id: 'r3', n: '英勇救護勳章', d: '救起 3 名隊友', ic: '✚', c: '#7fe08a', ok: a => (a.revives | 0) >= 3 && (a.revives | 0) < 8 },
  { id: 'r8', n: '白衣天使勳章', d: '救起 8 名隊友', ic: '✚', c: '#ffffff', ok: a => (a.revives | 0) >= 8 },
  { id: 'h5', n: '醫療十字章', d: '醫療包治療 5 次', ic: '✚', c: '#ff6a6a', ok: a => (a.heals | 0) >= 5 },
  { id: 'aa', n: '防空勳章', d: '用高射砲擊落敵機', ic: '✈', c: '#8fc3ff', ok: a => (a.planes | 0) >= 1 },
  { id: 'dc', n: '斬首勳章', d: '擊斃敵方指揮官', ic: '☠', c: '#ff4a4a', ok: a => !!a.decap },
  { id: 'nd', n: '不死之身', d: '擊殺 5 人以上且沒有陣亡', ic: '♛', c: '#ffcf6a', ok: a => a.kills >= 5 && !a.deaths },
  { id: 'mvp', n: '最佳戰士', d: '全場擊殺最多', ic: '♚', c: '#ffd24a', ok: (a, top) => a === top.k && a.kills > 0 },
  { id: 'med', n: '最佳醫護', d: '全場救起最多隊友', ic: '♥', c: '#7fe08a', ok: (a, top) => a === top.r && (a.revives | 0) > 0 },
];
function warTopOf() {
  const L = actors.filter(a => !a.isHostage);
  const by = f => L.reduce((b, a) => (f(a) > f(b) ? a : b), L[0]);
  return { k: by(a => a.kills), r: by(a => a.revives | 0) };
}
function warMedalsOf(a, top) { return WAR_MEDALS.filter(m => m.ok(a, top || warTopOf())); }
const medalHTML = (m, big) => `<span title="${m.d}" style="display:inline-flex;flex-direction:column;align-items:center;width:${big ? 92 : 70}px;margin:4px;vertical-align:top">` +
  `<span style="width:${big ? 46 : 32}px;height:${big ? 46 : 32}px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:${big ? 24 : 17}px;color:#1a1408;background:radial-gradient(circle at 35% 30%,#fff 0,${m.c} 45%,#3a2a10 120%);border:2px solid ${m.c};box-shadow:0 0 10px ${m.c}88">${m.ic}</span>` +
  `<span style="font-size:${big ? 13 : 11}px;margin-top:3px;color:${m.c};line-height:1.15">${m.n}</span>${big ? `<span style="font-size:11px;color:#aaa;line-height:1.15">${m.d}</span>` : ''}</span>`;
function warRecLoad() { try { return JSON.parse(localStorage.getItem('warRecord') || '{}') || {}; } catch (e) { return {}; } }
// 寫進生涯紀錄;回傳 { rec, newBest }
function warRecSave(win, medals) {
  const r = warRecLoad(), p = player;
  r.games = (r.games | 0) + 1; r.wins = (r.wins | 0) + (win ? 1 : 0);
  r.kills = (r.kills | 0) + (p.kills | 0); r.deaths = (r.deaths | 0) + (p.deaths | 0);
  r.revives = (r.revives | 0) + (p.revives | 0); r.heals = (r.heals | 0) + (p.heals | 0);
  const newBest = (p.kills | 0) > (r.best | 0); if (newBest) { r.best = p.kills | 0; r.bestMap = MAPDEFS[CUR_MAP] ? MAPDEFS[CUR_MAP].name : CUR_MAP; }
  r.medals = r.medals || {}; for (const m of medals) r.medals[m.id] = (r.medals[m.id] | 0) + 1;
  try { localStorage.setItem('warRecord', JSON.stringify(r)); } catch (e) { /* 忽略 */ }
  warRecMenu();
  return { rec: r, newBest };
}
// 結束畫面:勳章、本場統計、全場排行、生涯紀錄
function warOverHTML(line, win) {
  const p = player, top = warTopOf(), mine = warMedalsOf(p, top);
  let saved = WAR.recSaved; if (!saved) saved = WAR.recSaved = warRecSave(win, mine);
  const r = saved.rec;
  const st = `擊殺 <b>${p.kills | 0}</b> · 死亡 ${p.deaths | 0} · 救起隊友 <b>${p.revives | 0}</b>` + (p.heals ? ` · 治療 ${p.heals}` : '') + (p.planes ? ` · 擊落敵機 ${p.planes}` : '');
  const med = mine.length ? `<div style="margin:8px 0 2px">${mine.map(m => medalHTML(m, true)).join('')}</div>` : '<div style="font-size:13px;color:#999;margin:6px 0">這場沒有拿到勳章 — 擊殺 5 人或救起 3 名隊友就能獲得</div>';
  const others = actors.filter(a => a !== p && !a.isHostage).map(a => [a, warMedalsOf(a, top)]).filter(x => x[1].length).sort((x, y) => y[1].length - x[1].length || y[0].kills - x[0].kills).slice(0, 4);
  const oth = others.length ? `<div style="font-size:13px;color:#bbb;margin-top:6px">${others.map(([a, ms]) => `<span class="c${a.team}">${esc(a.name)}</span> ${ms.map(m => `<span style="color:${m.c}" title="${m.n}">${m.ic}</span>`).join('')}`).join(' · ')}</div>` : '';
  const kTop = actors.filter(a => !a.isHostage).sort((a, b) => b.kills - a.kills).slice(0, 5).map(a => `${esc(a.name)} ${a.kills}`).join(' · ');
  const rTop = actors.filter(a => (a.revives | 0) > 0).sort((a, b) => b.revives - a.revives).slice(0, 3).map(a => `${esc(a.name)} ${a.revives}`).join(' · ');
  const car = `<div style="margin-top:10px;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,.06);font-size:13px;color:#ddd;line-height:1.6">` +
    `<b style="color:#ffcf6a">生涯戰績</b> ${saved.newBest ? '<b style="color:#7fe07f">★ 新的單場擊殺紀錄!</b>' : ''}<br>` +
    `出戰 ${r.games} 場 · 勝 ${r.wins | 0} · 總擊殺 <b>${r.kills | 0}</b> · K/D ${(r.kills / Math.max(1, r.deaths)).toFixed(2)} · 救起 ${r.revives | 0}<br>單場最多擊殺 <b>${r.best | 0}</b>${r.bestMap ? ` (${esc(r.bestMap)})` : ''} · 累計勳章 ${Object.values(r.medals || {}).reduce((s, v) => s + v, 0)} 枚</div>`;
  return `${line}<div style="margin-top:8px;font-size:15px">${st}</div>${med}${oth}` +
    `<div style="font-size:13px;color:#bbb;margin-top:8px">擊殺排行:${kTop}${rTop ? '<br>救援排行:' + rTop : ''}</div>${car}`;
}
// 連線:主機在結束時把每個人的戰績一起送出,客人照主機的數字頒勳章 (救援、治療、擊落只有主機算得準)
function warStatsNet() { return actors.map(a => [a.kills | 0, a.deaths | 0, a.revives | 0, a.heals | 0, a.planes | 0, a.decap ? 1 : 0]); }
function warStatsApply(ss) {
  if (!Array.isArray(ss)) return;
  ss.forEach((r, i) => { const a = actors[i]; if (!a || !Array.isArray(r)) return; [a.kills, a.deaths, a.revives, a.heals, a.planes] = r.slice(0, 5).map(v => v | 0); a.decap = !!r[5]; });
}
// 主選單:戰績紀錄
function warRecMenu() {
  const el = document.getElementById('warRec'); if (!el) return;
  const r = warRecLoad();
  if (!r.games) { el.textContent = '還沒有紀錄 — 打一場戰爭模式吧'; return; }
  const ms = WAR_MEDALS.filter(m => r.medals && r.medals[m.id]);
  el.innerHTML = `${r.games} 場 · 勝 ${r.wins | 0} · 總擊殺 <b>${r.kills | 0}</b> · 單場最多 <b>${r.best | 0}</b> · 救起 ${r.revives | 0}` +
    (ms.length ? `<br>${ms.map(m => `<span title="${m.n}:${m.d}" style="color:${m.c}">${m.ic}${r.medals[m.id] > 1 ? '×' + r.medals[m.id] : ''}</span>`).join(' ')}` : '');
}
setTimeout(warRecMenu, 0);

// ---------------------------------------------------------------------
//  Tab 計分板 (戰爭模式):隊友顯示軍職、小隊、救援數與狀態;敵軍只列前幾名
// ---------------------------------------------------------------------
const WAR_CLS_IC = { assault: '⚔', engineer: '✹', support: '⁂', recon: '⌖', medic: '✚' };
function warScoreboard() {
  const p = player, mine = p.team, en = mine === 'CT' ? 'T' : 'CT';
  const st = a => !a.alive ? '<span style="color:#888">陣亡</span>' : a.downed ? '<span style="color:#ff7a6a">倒地</span>' : a.gun ? '<span style="color:#ffd27a">操砲</span>' : a.veh ? '載具' : '存活';
  const cls = a => { const c = warC(a.warCls); return `<span style="color:${a.warCls === 'medic' ? '#7fe08a' : '#ddd'}">${WAR_CLS_IC[a.warCls] || ''} ${c.name}</span>`; };
  const ping = a => a.isBot ? 'BOT' : NET.active ? NET.pingOf(a) : '—';
  const nw = 'style="white-space:nowrap;padding:2px 6px"';
  const row = (a, ally) => ally
    ? `<tr class="${a.alive ? '' : 'dead'} ${a === p ? 'me' : ''}"><td class="c${a.team}" ${nw}>${esc(a.name)}${a.squad === p.squad && a !== p ? ' <small style="color:#7fff7f">小隊</small>' : ''}</td><td ${nw}>${cls(a)}</td><td ${nw}>${a.kills | 0}</td><td ${nw}>${a.deaths | 0}</td><td ${nw}>${a.revives | 0}</td><td ${nw}>${st(a)}</td><td ${nw}>${ping(a)}</td></tr>`
    : `<tr class="${a.alive ? '' : 'dead'}"><td class="c${a.team}" ${nw}>${esc(a.name)}</td><td ${nw}>${a.kills | 0}</td><td ${nw}>${a.deaths | 0}</td><td ${nw}>${ping(a)}</td></tr>`;
  const head = (t, n, alive, ally) => `<tr><th class="c${t}" ${nw}>${teamName(t)} ${alive}/${n}</th>${ally ? `<th ${nw}>軍職</th>` : ''}<th ${nw}>殺</th><th ${nw}>死</th>${ally ? `<th ${nw}>救</th><th ${nw}>狀態</th>` : ''}<th ${nw}>延遲</th></tr>`;
  const allies = actors.filter(a => a.team === mine && !a.isHostage).sort((a, b) => (b === p) - (a === p) || (b.squad === p.squad) - (a.squad === p.squad) || b.kills - a.kills);
  const foes = actors.filter(a => a.team === en && !a.isHostage).sort((a, b) => b.kills - a.kills);
  const cnt = {}; for (const a of allies) cnt[a.warCls] = (cnt[a.warCls] || 0) + 1;
  const comp = WAR_CLS_KEYS.filter(k => cnt[k]).map(k => `${WAR_CLS_IC[k]} ${warC(k).name} ${cnt[k]}`).join(' · ');
  const MA = clamp(Math.floor((innerHeight - 150) / 21), 5, 22), ME = Math.min(MA, 12);
  const more = (n, m, c) => n > m ? `<tr><td colspan="${c}" style="color:#999;font-size:12px">… 還有 ${n - m} 人</td></tr>` : '';
  return `<h2>戰爭模式 — ${MAPDEFS[CUR_MAP] ? MAPDEFS[CUR_MAP].name : ''} · 兵力 ${teamName('CT')} ${WAR.tk.CT} : ${WAR.tk.T} ${teamName('T')}</h2>` +
    `<div style="text-align:center;font-size:12px;color:#ccc;margin:-4px 0 8px">我方編制:${comp}</div>` +
    `<div style="display:flex;gap:14px;align-items:flex-start"><table style="width:auto;font-size:13px">${head(mine, allies.length, allies.filter(a => a.alive).length, true)}${allies.slice(0, MA).map(a => row(a, true)).join('')}${more(allies.length, MA, 7)}</table>` +
    `<table style="width:auto;font-size:13px">${head(en, foes.length, foes.filter(a => a.alive).length, false)}${foes.slice(0, ME).map(a => row(a, false)).join('')}${more(foes.length, ME, 4)}</table></div>`;
}
