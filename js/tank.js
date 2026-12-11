'use strict';
// ======================================================================
//  坦克:砲塔瞄準、主砲 (砲彈有飛行時間,命中爆炸),電腦開坦克打人
//  車體 / 移動 / 上下車共用 vehicle.js;這裡只管砲
//  主機算命中與傷害;客人只畫砲彈 (事件 tf) 和爆炸 (事件 tb)
// ======================================================================
const _tkA = new V3(), _tkB = new V3(), _tkC = new V3();
let TANK_SHELL_GEO = null, TANK_SHELL_MAT = null, RPG_GEO = null, RPG_MAT = null;
// 彈種:坦克砲 / 火箭彈 (火箭彈比較慢、有下墜、爆炸範圍小一點)
const PROJ = {
  tank: { spd: TANK_SPD, grav: 0, life: 2.2, hitTank: 310, hitVeh: 150, hitMan: 250, R: TANK_R, man: 170, vehR: 6, veh: 70, wid: 'tank' },
  rpg: { spd: 75, grav: 1.5, life: 4, hitTank: 300, hitVeh: 200, hitMan: 200, R: 5, man: 135, vehR: 5, veh: 60, wid: 'rpg' },
};

// 砲塔中心 (砲管從這裡往外 5.5 m 是砲口)
function tankCenter(v, out = new V3()) { vehW(v, 0, 0.3, out); out.y = v.pos.y + 1.7; return out; }
function tankTurret(v, dt) {
  const dy = angDiff(v.tYaw, v.aimYaw), m = 1.05 * dt;
  v.tYaw += clamp(dy, -m, m);
  v.tPit += clamp(clamp(v.aimPit, -0.14, 0.32) - v.tPit, -0.7 * dt, 0.7 * dt);
}
// 玩家:準星 (畫面中央) 看到的那一點就是砲要打的地方
function tankPlayerAim(p, v) {
  camera.getWorldDirection(_tkB); _tkA.copy(camera.position);
  let T = 400;
  const w = rayWorld(_tkA, _tkB, T); if (w) T = w.t;
  for (const o of VEH.list) if (o !== v) { const t = vehRay(o, _tkA, _tkB, T); if (t != null && t < T) T = t; }
  if (typeof terrainH === 'function' && islandMode()) for (let d = 6; d < T; d += 3) { if (_tkA.y + _tkB.y * d < terrainH(_tkA.x + _tkB.x * d, _tkA.z + _tkB.z * d)) { T = d; break; } }
  const P = _tkA.addScaledVector(_tkB, T), c = tankCenter(v, _tkC);
  v.aimYaw = yawTo(P.x - c.x, P.z - c.z);
  v.aimPit = Math.atan2(P.y - c.y, Math.hypot(P.x - c.x, P.z - c.z));
}
function tankFire(v, a) {
  if (NET.client || v.dead || game.time < v.reloadT) return false;
  v.reloadT = game.time + TANK_RELOAD;
  const d = fwd(v.tYaw, v.tPit), o = tankCenter(v).addScaledVector(d, 5.5);
  tankShell(o, d, a, v, false, 'tank');
  const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;
  NET.ev({ t: 'tf', id: v.id, o: [r2(o.x), r2(o.y), r2(o.z)], d: [r3(d.x), r3(d.y), r3(d.z)] });
  return true;
}
function tankShell(o, d, owner, veh, ghost, kind = 'tank') {
  const K = PROJ[kind] || PROJ.tank, rk = kind === 'rpg';
  if (!TANK_SHELL_GEO) { TANK_SHELL_GEO = new THREE.BoxGeometry(0.14, 0.14, 1.6); TANK_SHELL_MAT = new THREE.MeshBasicMaterial({ color: 0xffd27a }); } if (!RPG_GEO) { RPG_GEO = new THREE.CylinderGeometry(0.05, 0.09, 0.9, 8).rotateX(Math.PI / 2); RPG_MAT = new THREE.MeshBasicMaterial({ color: 0x5a6040 }); }
  const m = new THREE.Mesh(rk ? RPG_GEO : TANK_SHELL_GEO, rk ? RPG_MAT : TANK_SHELL_MAT); m.position.copy(o); m.lookAt(o.x + d.x, o.y + d.y, o.z + d.z); scene.add(m);
  TANK.shells.push({ p: o.clone(), v: d.clone().normalize().multiplyScalar(K.spd), d: d.clone().normalize(), K, kind, owner, veh, ghost, life: K.life, mesh: m });
  // 砲口火光 + 煙 + 聲音
  for (let i = 0; i < (rk ? 3 : 6); i++) fxMuzzleSmoke(o, rk ? d.clone().negate() : d);
  boomLight.color.setHex(0xffb060); boomLight.position.copy(o); boomLight.intensity = rk ? 2.5 : 5;
  Snd.play('explosion', { pos: o.clone(), vol: rk ? 0.55 : 1.0, rate: rk ? 2.3 : 1.55, range: rk ? 25 : 45, curve: 1.0, rev: 0.5, air: 120 });
  if (veh && veh === player.veh && player.seat === 0) shake = Math.max(shake, 0.3);
}
function tankShellEnd(i) { const s = TANK.shells[i]; scene.remove(s.mesh); TANK.shells.splice(i, 1); }
function tankTick(dt) {
  if (!TANK.shells.length) return;
  const isl = typeof terrainH === 'function' && islandMode();
  for (let i = TANK.shells.length - 1; i >= 0; i--) {
    const s = TANK.shells[i];
    s.v.y -= s.K.grav * dt; const step = s.v.length() * dt; s.d.copy(s.v).divideScalar(s.v.length());
    if (s.kind === 'rpg' && Math.random() < 0.7) fxMuzzleSmoke(s.p, s.d.clone().multiplyScalar(-0.3));
    let T = step, hv = null, ha = null, hit = false;
    const w = rayWorld(s.p, s.d, T); if (w) { T = w.t; hit = true; }
    for (const o of VEH.list) if (o !== s.veh) { const t = vehRay(o, s.p, s.d, T); if (t != null && t < T) { T = t; hv = o; hit = true; } }
    if (!s.ghost) for (const a of actors) {
      if (!a.alive || a.veh || a === s.owner || a.isHostage) continue;
      _tkA.set(a.pos.x - s.p.x, a.pos.y + a.height * 0.55 - s.p.y, a.pos.z - s.p.z);
      const tt = _tkA.dot(s.d); if (tt < 0 || tt > T) continue;
      if (_tkA.lengthSq() - tt * tt < 0.6 * 0.6) { T = tt; ha = a; hv = null; hit = true; }
    }
    if (isl) for (let dd = 1; dd <= T; dd += 2) { if (s.p.y + s.d.y * dd < terrainH(s.p.x + s.d.x * dd, s.p.z + s.d.z * dd)) { T = dd; hv = ha = null; hit = true; break; } }
    if (hit) {
      const P = s.p.clone().addScaledVector(s.d, T);
      tankShellEnd(i);
      if (!s.ghost) tankBoom(P, s.owner, hv, ha, s.d, s.K);
      continue;
    }
    s.p.addScaledVector(s.d, step); s.mesh.position.copy(s.p); s.mesh.lookAt(s.p.x + s.d.x, s.p.y + s.d.y, s.p.z + s.d.z);
    s.life -= dt; if (s.life <= 0) tankShellEnd(i);
  }
}
function tankBoom(P, att, hv, ha, dir, K = PROJ.tank) {
  const r2 = x => Math.round(x * 100) / 100;
  NET.ev({ t: 'tb', p: [r2(P.x), r2(P.y), r2(P.z)], s: K.R < 6 ? 1 : 0 });
  tankBoomFx(P, K.R < 6);
  if (NET.client) return;
  // 直接打中車:坦克 3 發、吉普車 1 發 (車上全是隊友就不算)
  if (hv && !hv.dead) {
    const occ = hv.seats.filter(o => o);
    if (!(att && occ.length && !occ.some(o => isEnemy(att, o)))) vehDamage(hv, hv.K.tank ? K.hitTank : K.hitVeh, att);
  }
  if (ha && ha.alive && (!att || isEnemy(att, ha))) applyDamage(ha, att, K.hitMan, 'chest', K.wid, 1, dir.clone());
  const q = P.clone().addScaledVector(dir, -0.5);
  for (const a of actors) {
    if (!a.alive || a.isHostage || a === ha) continue;
    if (att && a !== att && !isEnemy(att, a)) continue;
    const c = new V3(a.pos.x, a.pos.y + a.height * 0.6, a.pos.z), d = c.distanceTo(P);
    if (d > K.R) continue;
    let mul = 1;
    if (a.veh) { if (a.veh.K.tank && a.seat === 0) continue; mul = 0.5; }
    if (!a.veh && !los(q.x, q.y + 0.2, q.z, c.x, c.y, c.z, true) && !los(q.x, q.y + 0.2, q.z, a.pos.x, a.pos.y + a.height - 0.1, a.pos.z, true)) continue;
    const dmg = K.man * Math.pow(1 - d / K.R, 1.1) * mul * (a === att ? 0.5 : 1);
    if (dmg > 1) applyDamage(a, att && att !== a ? att : null, dmg, 'chest', K.wid, 0.8, c.sub(P).normalize());
  }
  for (const v of VEH.list) if (v !== hv && !v.dead) { const d = v.pos.distanceTo(P); if (d < K.vehR) vehDamage(v, K.veh * (1 - d / K.vehR) * v.K.blast, att); }
  if (typeof BARREL !== 'undefined') for (const o of BARREL.list) if (!o.dead && o.pos.distanceTo(P) < 5.5) barrelHit(o, 100, att);
}
function tankBoomFx(P, small) {
  fxExplosion(P);
  Snd.play('explosion', { pos: P.clone(), vol: small ? 1.0 : 1.2, range: 32, curve: 1.1, rev: 0.6, air: 90 });
  boomLight.color.setHex(0xff8a3a); boomLight.position.copy(P); boomLight.intensity = small ? 6 : 8;
  const cd = camera.position.distanceTo(P); if (cd < 25) shake = Math.max(shake, (1 - cd / 25) * 0.5);
  // 近距離爆炸:耳鳴、聲音變悶
  if (!small && cd < 16 && player && player.alive) { Snd.deafen(1.1 - cd / 16); if (cd < 9) Snd.play('ring', { vol: (1 - cd / 9) * 0.6, rev: 0 }); }
}
// ---- 火箭筒 (步兵武器,第 5 格) ----
function rpgFire(a, w) {
  if (w.clip <= 0) return false;
  w.clip--; a.lastShot = game.time;
  const yaw = a.yaw + a.punchY, pitch = a.pitch + a.punchP;
  if (a === player) { VM.kick = 2.2; a.punchP = Math.min(0.12, a.punchP + 0.07); }
  if (NET.client) { if (a === player) NET.send({ t: 'f', y: yaw, p: pitch, w: 'rpg' }); return true; }
  const d = fwd(yaw, pitch), o = eyePos(a).addScaledVector(d, 0.9).add(new V3(Math.cos(yaw) * 0.18, -0.08, -Math.sin(yaw) * 0.18));
  tankShell(o, d, a, a.veh || null, false, 'rpg');
  const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;
  NET.ev({ t: 'tf', k: 'r', o: [r2(o.x), r2(o.y), r2(o.z)], d: [r3(d.x), r3(d.y), r3(d.z)] });
  return true;
}
function tankNetEv(d) {
  if (d.t === 'tf') { const v = d.id ? VEH.list.find(x => x.id === d.id) : null; tankShell(new V3(...d.o), new V3(...d.d), null, v || null, true, d.k === 'r' ? 'rpg' : 'tank'); if (v) v.reloadT = game.time + TANK_RELOAD; }
  else if (d.t === 'tb') tankBoomFx(new V3(...d.p), !!d.s);
}
function tankClear() { for (const s of TANK.shells) scene.remove(s.mesh); TANK.shells = []; }

// 砲彈飛得過去嗎 (牆、地形起伏都算;不看煙霧,電腦要看得到才會選)
function tankClearLine(c, tp, tv) {
  const D = _tkC.copy(tp).sub(c), L = D.length(); D.divideScalar(L);
  const w = rayWorld(c, D, L - 1.5); if (w) return false;
  for (const o of VEH.list) if (o !== tv && o.pos.distanceTo(c) > 4) { const t = vehRay(o, c, D, L - 2); if (t != null) return false; }
  if (typeof terrainH === 'function' && islandMode()) for (let d = 3; d < L - 2; d += 2.5) if (c.y + D.y * d < terrainH(c.x + D.x * d, c.z + D.z * d) + 0.15) return false;
  return los(c.x, c.y, c.z, tp.x, tp.y, tp.z);
}
// ---- 電腦開坦克:看到敵人就停車轉砲塔,瞄準後開砲 ----
function tankBotFight(b, v) {
  const t = game.time, c = tankCenter(v, new V3());
  if (t > (b.tkScanT || 0)) {
    b.tkScanT = t + 0.5;
    let best = null, bs = 1e9;
    for (const a of actors) {
      if (!a.alive || a.downed || a.isHostage || a.drop || !isEnemy(b, a)) continue;
      const tp = a.veh ? _tkA.set(a.veh.pos.x, a.veh.pos.y + 1.1, a.veh.pos.z) : _tkA.set(a.pos.x, a.pos.y + 1, a.pos.z);
      const d = tp.distanceTo(c); if (d > 170 || d < 7) continue;
      const sc = d * (a.veh ? (a.veh.K.tank ? 0.4 : 0.6) : 1); if (sc >= bs) continue;
      if (!tankClearLine(c, tp, a.veh || null)) continue;
      best = a; bs = sc;
    }
    if (best !== b.tkTgt) { b.tkFireT = t + b.skill.react * rand(1.2, 2.2); b.tkErr = null; }
    b.tkTgt = best;
  }
  const T = b.tkTgt;
  if (!T || !T.alive || (T.veh && T.veh.dead && !T.alive)) { b.tkTgt = null; return false; }
  // 打車打車身,打人打腰;算一點提前量
  const tv = T.veh, P = tv ? _tkB.set(tv.pos.x, tv.pos.y + 1.0, tv.pos.z) : _tkB.set(T.pos.x, T.pos.y + 0.8, T.pos.z);
  const tof = P.distanceTo(c) / TANK_SPD;
  if (tv) P.add(_tkC.set(-Math.sin(tv.yaw) * tv.spd * tof, 0, -Math.cos(tv.yaw) * tv.spd * tof));
  else P.add(_tkC.set(T.vel.x * tof * 0.5, 0, T.vel.z * tof * 0.5));
  if (!b.tkErr) { const e = b.skill.noise * 0.3; b.tkErr = [rand(-e, e), rand(-e, e) * 0.6]; }
  v.aimYaw = yawTo(P.x - c.x, P.z - c.z) + b.tkErr[0];
  v.aimPit = Math.atan2(P.y - c.y, Math.hypot(P.x - c.x, P.z - c.z)) + b.tkErr[1];
  v.inp = { thr: 0, st: 0, br: 1 };
  const ok = Math.abs(angDiff(v.tYaw, v.aimYaw)) < 0.02 && Math.abs(v.tPit - clamp(v.aimPit, -0.14, 0.32)) < 0.02;
  if (ok && t >= v.reloadT && t >= (b.tkFireT || 0)) {
    // 開砲前再確認一次:砲口到目標之間沒被擋住 (目標可能剛躲到牆後)
    const mz = tankCenter(v, new V3()).addScaledVector(fwd(v.tYaw, v.tPit), 5.6);
    if (!tankClearLine(mz, P, tv)) { b.tkFireT = t + 0.4; b.tkScanT = 0; }
    else if (tankFire(v, b)) { b.tkErr = null; b.tkFireT = t + rand(0.2, 0.8); }
  }
  return true;
}
