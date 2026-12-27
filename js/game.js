'use strict';
// ======================================================================
//  遊戲邏輯:角色、武器 (CS 1.5 擴散模型、霰彈、連發、滅音器、逐發裝填)、傷害、
//  投擲物 (HE / 閃光 / 煙霧)、C4 炸彈、地上裝備拾取、購買、回合與經濟
// ======================================================================
const BOT_NAMES = ['Arnold', 'Brett', 'Cliffe', 'Dwight', 'Elvis', 'Fargo', 'Grim', 'Hawk', 'Ivan', 'Jester', 'Kurt', 'Larry', 'Moe', 'Ned', 'Orin', 'Quinn', 'Rex', 'Seth', 'Tank', 'Vinny', 'Wolf', 'Yuri', 'Zed', 'Duke'];
let actors = [], player = null;
const game = { state: 'boot', paused: false, time: 0, round: 0, score: { CT: 0, T: 0 }, lossStreak: { CT: 0, T: 0 }, freezeEnd: 0, roundEnd: 0, buyEnd: 0, endAt: 0, wins: 8, diff: 'normal', team: 'CT', size: 5, sens: 2.5, quality: 'high', skin: -1, tSite: 'A', mode: 'de' };
const bomb = { state: 'none', carrier: null, pos: new V3(), item: null, explodeAt: 0, mesh: null, led: null, ledT: 0, nextBeep: 0, defuser: null, defuseStart: 0, defuseEnd: 0, planter: null, site: null, wasPlanted: false };
let shake = 0;

function makeActor(name, team, isBot, skin) {
  return {
    name, team, isBot, skin, pos: new V3(), vel: new V3(), yaw: 0, pitch: 0, hp: 100, armor: 0, helmet: false, alive: true,
    crouch: false, height: STAND_H, eyeH: STAND_EYE, onGround: true, weapons: [null, null, null, null, null], nades: { he: 0, flash: 0, smoke: 0 }, nadeSel: 'he', hasKit: false,
    slot: 1, lastSlot: 2, money: 800, kills: 0, deaths: 0, nextFire: 0, reloading: false, reloadEnd: 0, shellReload: false, switchEnd: 0, silEnd: 0,
    accum: 0, lastShot: -9, alt: 0, burstQueue: 0, burstNextT: 0, punchP: 0, punchY: 0, zoom: 0, rezoom: 0, rezoomAt: 0,
    stepT: 0, walkPhase: 0, deathT: 0, deathDir: 1, deathRoll: 0, flashT: 0, spottedUntil: 0, recoilSeed: Math.random() * 6, sched: [], heartT: 0,
    blindUntil: 0, blindDur: 0, planting: null, model: buildActorModel(team, skin, name),
    path: null, pathIdx: 0, goals: [], holdUntil: 0, holdYaw: 0, target: null, targetVis: false, lastSeen: new V3(), lastSeenT: -9, reactUntil: 0,
    errY: 0, errP: 0, burstLeft: 0, burstPause: 0, strafeDir: 1, strafeT: 0, thinkT: Math.random() * 0.2, alertUntil: 0, stuckT: 0, campCrouch: false,
    lastPos: new V3(), stuckCheckT: 0, skill: null, curGoal: null, pickGoal: null, aimHead: false, order: null, nadeT: 0, ctSetup: 0, smokeDone: false,
  };
}
function giveWeapon(a, id) { const d = WEAPONS[id], w = { def: d, clip: d.mag || 0, res: d.res || 0, sil: false, burst: false }; a.weapons[d.slot] = w; return w; }
function nadeCount(a) { return a.nades.he + a.nades.flash + a.nades.smoke; }
function syncNades(a) {
  if (!a.nades[a.nadeSel]) a.nadeSel = NADES.find(k => a.nades[k] > 0) || 'he';
  a.weapons[3] = a.nades[a.nadeSel] > 0 ? { def: WEAPONS[a.nadeSel], clip: 0, res: 0 } : null;
}
function eyePos(a, out = new V3()) { return out.set(a.pos.x, a.pos.y + a.eyeH, a.pos.z); }
function curW(a) { return a.weapons[a.slot]; }
function bestSlot(a) { for (const s of [0, 1, 2]) if (a.weapons[s]) return s; return 2; }
function nearCam(p, d) { return camera.position.distanceToSquared(p) < d * d; }
function schedule(a, t, name, o, tag) { a.sched.push({ t, name, o: o || {}, tag }); }
function runSched(a) {
  if (!a.sched.length) return;
  const t = game.time;
  for (let i = a.sched.length - 1; i >= 0; i--) {
    const s = a.sched[i]; if (t < s.t) continue;
    a.sched.splice(i, 1);
    if (s.fn) s.fn(); else Snd.play(s.name, a === player ? s.o : Object.assign({ pos: a.pos.clone(), range: 4, curve: 2, rev: 0.05 }, s.o));
  }
}
function cancelSched(a, tag) { a.sched = a.sched.filter(s => s.tag !== tag); }
function switchSlot(a, slot, instant) {
  if (slot === 3 && a.slot === 3 && !instant && nadeCount(a) > 1) {
    const order = NADES.filter(k => a.nades[k] > 0), i = order.indexOf(a.nadeSel);
    a.nadeSel = order[(i + 1) % order.length]; syncNades(a);
    if (a === player) { VM.set(a.nadeSel); Snd.play('pin', { vol: 0.5, rev: 0 }); HUD.showWeapons(); netSlot(a); }
    return;
  }
  if (!a.weapons[slot] || (slot === a.slot && !instant)) return;
  if (a === player && !instant && a.zoom > 0 && a.alive) { const cw = curW(a); if (cw && cw.def.zoom === 'scope') { HUD.hint('先按右鍵關閉狙擊鏡才能換武器', 1.2); return; } }
  if (slot !== a.slot) a.lastSlot = a.slot;
  a.slot = slot; a.reloading = false; a.zoom = 0; a.rezoomAt = 0; a.planting = null; a.burstQueue = 0; a.nadeCh = 0; cancelSched(a, 'r');
  const w = a.weapons[slot], d = w.def;
  a.switchEnd = instant ? 0 : game.time + (d.type === 'sniper' || d.type === 'mg' ? 0.9 : d.type === 'shotgun' ? 0.7 : 0.55);
  if (a === player) {
    netSlot(a);
    VM.set(d.id); VM.setSil(!!w.sil);
    if (!instant) { if (!VM.gold) Snd.play(d.type === 'knife' ? 'knifeDeploy' : d.type === 'grenade' ? 'pin' : 'deploy', { vol: 0.6, rev: 0.02 }); HUD.showWeapons(); }
  }
}
// 電腦角色換彈:沿用原版 v_ 模型換彈動作裡的音效事件與時間點
function netSlot(a) { if (NET.client && a === player && !NET.applying) { NET.lastSlotT = performance.now(); NET.send({ t: 'w', s: a.slot, n: a.nadeSel }); } }
function goldReloadSfx(a, d) {
  const M = GOLD.vmodel(d.id); if (!M) return false;
  const si = goldSeq(M, ['reload', 'reload_unsil']); if (si < 0) return false;
  const q = M.seqs[si], ev = q.events.filter(e => e.event === 5004 && e.options); if (!ev.length) return false;
  for (const e of ev) schedule(a, game.time + e.frame / q.numframes * d.reload, '@sound/' + e.options.toLowerCase().replace(/\\/g, '/'), a === player ? { vol: 0.7, rev: 0.03 } : { vol: 0.8 }, 'r');
  return true;
}
function startReload(a) {
  const w = curW(a); if (!w || !w.def.mag || a.reloading || w.clip >= w.def.mag || w.res <= 0) return;
  if (game.time < a.switchEnd || game.time < a.silEnd) return;
  const d = w.def;
  if (NET.client && a === player) NET.send({ t: 'r' });
  a.reloading = true; a.zoom = 0; a.rezoomAt = 0; a.burstQueue = 0;
  if (d.shell) { a.shellReload = true; a.reloadEnd = game.time + 0.45 + d.reload; if (a === player) VM.anim('startReload'); return; }
  a.shellReload = false; a.reloadEnd = game.time + d.reload;
  if (a === player && VM.gold) { VM.anim('reload', false, d.reload); return; }
  if (GOLD.ready && (a === player || nearCam(a.pos, 14)) && goldReloadSfx(a, d)) return;
  if (a === player || nearCam(a.pos, 14)) reloadSounds(a, d, w);
}
function setCrouch(a, want) {
  const dh = STAND_H - CROUCH_H;
  if (want && !a.crouch) {
    a.crouch = true; a.height = CROUCH_H;
    if (!a.onGround) { a.pos.y += dh; a.eyeH -= dh; }
  } else if (!want && a.crouch) {
    if (!a.onGround && (BSPW || a.pos.y - dh >= 0) && boxFree(a.pos.x, a.pos.z, PR, a.pos.y - dh, a.pos.y + CROUCH_H)) { a.pos.y -= dh; a.eyeH += dh; a.crouch = false; a.height = STAND_H; }
    else if (boxFree(a.pos.x, a.pos.z, PR, a.pos.y + 0.05, a.pos.y + STAND_H)) { a.crouch = false; a.height = STAND_H; }
  }
}
function moveActor(a, dt) {
  if (BSPW) { bspMoveActor(a, dt); return; }
  if (a.zRide && zyRideMove(a, dt)) return;   // 屍潮第十一章:在纜車車廂裡
  if (a.zTk && cvRideMove(a, dt)) return;     // 屍潮第十章:在軍卡上
  if (a.zBd && bdRideMove(a, dt)) return;     // 屍潮結尾:已經上車
  if (CUR_MAP === 'normandy') ww2Wade(a);
  else if (CUR_MAP === 'somme') smMoveMod(a);
  else if (CUR_MAP === 'shenting') dqMoveMod(a, dt);
  else if (CUR_MAP === 'tuichao') tcMoveMod(a, dt);
  else if (CUR_MAP === 'liusha') lsMoveMod(a, dt);
  const r = PR, h = a.height, step = a.onGround ? STEP : 0.02, vyBefore = a.vel.y, wasG = a.onGround;
  const nxT = a.pos.x + a.vel.x * dt, nzT = a.pos.z + a.vel.z * dt;
  const near = queryBoxes(Math.min(a.pos.x, nxT) - r - 0.2, Math.min(a.pos.z, nzT) - r - 0.2, Math.max(a.pos.x, nxT) + r + 0.2, Math.max(a.pos.z, nzT) + r + 0.2).slice();
  near.push(FLOOR);
  const sx = Math.sign(a.vel.x);
  if (sx) {
    let nx = nxT;
    for (const b of near) {
      if (b.max.y <= a.pos.y + step || b.min.y >= a.pos.y + h) continue;
      if (b.max.z <= a.pos.z - r || b.min.z >= a.pos.z + r) continue;
      if (b.max.x <= nx - r || b.min.x >= nx + r) continue;
      if (sx > 0 && b.min.x >= a.pos.x + r - 0.02) { nx = Math.min(nx, b.min.x - r - 0.001); a.vel.x = 0; }
      else if (sx < 0 && b.max.x <= a.pos.x - r + 0.02) { nx = Math.max(nx, b.max.x + r + 0.001); a.vel.x = 0; }
    }
    a.pos.x = nx;
  }
  const sz = Math.sign(a.vel.z);
  if (sz) {
    let nz = a.pos.z + a.vel.z * dt;
    for (const b of near) {
      if (b.max.y <= a.pos.y + step || b.min.y >= a.pos.y + h) continue;
      if (b.max.x <= a.pos.x - r || b.min.x >= a.pos.x + r) continue;
      if (b.max.z <= nz - r || b.min.z >= nz + r) continue;
      if (sz > 0 && b.min.z >= a.pos.z + r - 0.02) { nz = Math.min(nz, b.min.z - r - 0.001); a.vel.z = 0; }
      else if (sz < 0 && b.max.z <= a.pos.z - r + 0.02) { nz = Math.max(nz, b.max.z + r + 0.001); a.vel.z = 0; }
    }
    a.pos.z = nz;
  }
  if (CUR_MAP === 'somme') smWallClamp(a, dt);
  a.vel.y -= G * dt;
  let ny = a.pos.y + a.vel.y * dt;
  a.onGround = false;
  if (a.vel.y <= 0) {
    let best = -Infinity; const lim = a.pos.y + (wasG ? STEP : 0.001);
    for (const b of near) {
      if (b.max.x <= a.pos.x - r || b.min.x >= a.pos.x + r || b.max.z <= a.pos.z - r || b.min.z >= a.pos.z + r) continue;
      if (b.max.y <= lim && b.max.y >= ny - 0.001 && b.max.y > best) best = b.max.y;
    }
    if (TERRAIN) { const th = terrainH(a.pos.x, a.pos.z); if (th <= lim && th > best && (th >= ny - 0.001 || (wasG && th > a.pos.y - 0.45))) best = th; }
    if (best > -Infinity) { ny = best; a.vel.y = 0; a.onGround = true; }
  } else {
    for (const b of near) {
      if (b.max.x <= a.pos.x - r || b.min.x >= a.pos.x + r || b.max.z <= a.pos.z - r || b.min.z >= a.pos.z + r) continue;
      if (b.min.y >= a.pos.y + h - 0.001 && b.min.y < ny + h) { ny = b.min.y - h; a.vel.y = 0; }
    }
  }
  a.pos.y = ny;
  if (CUR_MAP === 'somme') smGroundFix(a);
  a.pos.x = clamp(a.pos.x, MAP.minX + r, MAP.maxX - r); a.pos.z = clamp(a.pos.z, MAP.minZ + r, MAP.maxZ - r);
  if (!wasG && a.onGround && vyBefore < -6) {
    if (a === player) Snd.play('land', { vol: 0.55, rev: 0.03 }); else Snd.play('land', { pos: a.pos.clone(), range: 6, curve: 2, sos: false, rev: 0.03 });
    if (vyBefore < -11) applyDamage(a, null, (-vyBefore - 11) * 11, 'chest', 'fall', 1);
  }
}
function hitboxes(a) {
  const x = a.pos.x, y = a.pos.y, z = a.pos.z, sc = a.zScale || 1, w = a.zW || sc, h = (a.crouch || a.zFake === 3 ? 1.32 : 1.86) * sc, hh = 0.3 * sc;
  if (a.downed || a.zCrawl || a.zFake === 1) {      // 趴在地上 (倒地或爬行的殭屍):身體沿面向方向往前躺
    const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), bx = (c, r, y0, y1) => { const cx = x + fx * c, cz = z + fz * c; return { min: { x: cx - r, y: y + y0, z: cz - r }, max: { x: cx + r, y: y + y1, z: cz + r } }; };
    return [['head', bx(1.62, 0.15, 0.05, 0.38)], ['chest', bx(1.15, 0.3, 0.02, 0.42)], ['stomach', bx(0.7, 0.27, 0.02, 0.38)], ['legs', bx(0.25, 0.3, 0, 0.32)]];
  }
  const B = (r, y0, y1) => ({ min: { x: x - r * w, y: y + y0, z: z - r * w }, max: { x: x + r * w, y: y + y1, z: z + r * w } });
  return [
    ['head', { min: { x: x - 0.14 * sc, y: y + h - hh, z: z - 0.14 * sc }, max: { x: x + 0.14 * sc, y: y + h, z: z + 0.14 * sc } }],
    ['chest', B(0.26, h * 0.66, h - hh)],
    ['stomach', B(0.24, h * 0.48, h * 0.66)],
    ['legs', B(0.22, 0, h * 0.48)],
  ];
}
const _tc = new V3();
function traceShot(shooter, o, d, maxD) {
  let wall = rayWorld(o, d, maxD);
  let lim = wall ? wall.t : maxD, hit = null, veh = null;
  if (VEH.list.length) { const vh = vehTrace(o, d, lim); if (vh && !(shooter && shooter.veh === vh.v)) { lim = vh.t; veh = vh.v; wall = { t: vh.t, box: VEH_BOX, n: d.clone().negate() }; } }
  for (const a of actors) {
    if (a === shooter || !a.alive) continue;
    _tc.set(a.pos.x - o.x, a.pos.y + 0.9 - o.y, a.pos.z - o.z);
    const along = _tc.dot(d); if (along < 0 || along > lim + 1) continue;
    if (_tc.lengthSq() - along * along > 2.4) continue;
    for (const [part, hb] of hitboxes(a)) { const h = rayBox(o, d, hb, lim); if (h && h.t < lim) { lim = h.t; hit = { actor: a, part, t: h.t }; } }
  }
  const t = hit ? hit.t : wall ? wall.t : maxD;
  return { wall: hit ? null : wall, hit, veh: hit ? null : veh, end: o.clone().addScaledVector(d, t) };
}
function muzzleWorld(a) {
  const u = a.model.userData;
  if (a !== player && u.gold) return u.muzzleW.clone();
  if (a !== player && u.guns.length) return u.arms.localToWorld((a.alt ? u.muzzle2 : u.muzzle).clone());
  const f = fwd(a.yaw, a.pitch), rgt = new V3(Math.cos(a.yaw), 0, -Math.sin(a.yaw));
  return eyePos(a).addScaledVector(f, 0.6).addScaledVector(rgt, 0.13).add(new V3(0, -0.12, 0));
}
function impactSound(p, mat) {
  if (!nearCam(p, 38)) return;
  const n = mat === 'crate' || mat === 'wood' ? 'impWood' : mat === 'barrel' || mat === 'container' ? 'impMetal' : 'impStone';
  Snd.play(n, { pos: p, vol: 0.6, range: 5, curve: 1.5, rev: 0.12, rate: mat === 'burlap' ? 0.7 : 1 });
}
// 穿透:[每一穿透等級可穿過的厚度 (m), 每次穿透保留的傷害比例]
const PEN_MAT = { crate: [0.75, 0.6], wood: [0.75, 0.6], barrel: [0.45, 0.5], container: [0.4, 0.5], burlap: [0.15, 0.35], concrete: [0.2, 0.4], sand: [0.2, 0.4] };
function penetrate(b, o, d, tIn, level) {
  if (b.bsp) return bspPenetrate(o, d, tIn, level, b.mat);
  if (b.floor || level <= 0) return null;
  const m = PEN_MAT[b.mat] || [0.1, 0.4];
  let tmax = Infinity, ax = 'x', sg = 1;
  for (const k of ['x', 'y', 'z']) {
    const dd = d[k]; if (Math.abs(dd) < 1e-9) continue;
    const far = Math.max((b.min[k] - o[k]) / dd, (b.max[k] - o[k]) / dd);
    if (far < tmax) { tmax = far; ax = k; sg = dd > 0 ? 1 : -1; }
  }
  const thick = tmax - tIn; if (!(thick > 0)) return null;
  const cost = Math.ceil(thick / m[0] - 0.001); if (cost > level) return null;
  const n = new V3(); n[ax] = sg;
  return { thick, cost, keep: Math.pow(m[1], cost), n };
}
// CS 風格擴散:基礎 + 移動 + 空中 + 連射累積,蹲下較準;狙擊槍未開鏡極不準
function spreadOf(a, d, w) {
  if (d.spread === undefined) return 0.01;
  const spd = Math.hypot(a.vel.x, a.vel.z), mk = clamp((spd - d.speed * 0.34) / (d.speed * 0.5), 0, 1.2);
  let s = d.spread + d.move * mk;
  if (!a.onGround) s += d.air;
  s += Math.min(a.accum, d.accCap) * d.spray;
  if (a.crouch && a.onGround) s *= d.crouch;
  if (d.zoom === 'scope' && a.zoom === 0) s += d.unscoped;
  if (d.zoom === 'aug' && a.zoom > 0) s *= 0.75;
  if (w && w.sil) s *= 0.9;
  if (w && w.burst) s *= 1.4;
  return s;
}

// ======================================================================
//  開火
// ======================================================================
function fireWeapon(a) {
  if (game.mode === 'zm' && zmCanHeavy(a)) return false;   // 屍潮:搬油桶時不能開槍
  const w = curW(a); if (!w || (a.veh && a.seat === 0)) return false;
  const d = w.def, t = game.time;
  if (t < a.nextFire || t < a.switchEnd || t < a.silEnd) return false;
  if (a.reloading) { if (d.shell && w.clip > 0) { a.reloading = false; cancelSched(a, 'r'); } else return false; }
  if (d.type === 'knife') { knifeAttack(a, false); return true; }
  if (d.type === 'grenade') { throwGrenade(a); return true; }
  if (d.type === 'c4') return false;
  if (w.clip <= 0) { a.nextFire = t + 0.25; if (a === player) Snd.play(GOLD.ready && d.type === 'pistol' ? 'dryPistol' : 'dry', { vol: 0.6, rev: 0 }); if (w.res > 0) startReload(a); return false; }
  shootOnce(a, w);
  if (w.burst) { a.burstQueue = 2; a.burstNextT = t + 0.055; a.nextFire = t + 0.5; }
  else a.nextFire = t + d.rate;
  return true;
}
function shootOnce(a, w) {
  const d = w.def, t = game.time, isP = a === player, quiet = !!(w.sil || d.silent);
  if (d.type === 'rpg') return rpgFire(a, w);
  if (w.clip <= 0) return false;
  w.clip--;
  if (t - a.lastShot > d.rate + 0.25) a.accum = Math.min(a.accum, 2);
  a.lastShot = t;
  let inacc = spreadOf(a, d, w); a.accum++;
  if (isP) game.shotsFired = (game.shotsFired || 0) + 1;
  if (a.isBot) inacc = inacc * a.skill.inacc + 0.003;
  if (d.dual) a.alt ^= 1;
  const yaw = a.yaw + a.punchY, pitch = a.pitch + a.punchP;
  if (NET.client && isP) NET.send({ t: 'f', y: yaw, p: pitch, w: d.id });
  else if (NET.host) NET.ev({ t: 'sh', a: a.nid, y: Math.round(yaw * 1e4) / 1e4, p: Math.round(pitch * 1e4) / 1e4, w: d.id, s: w.sil ? 1 : 0 });
  const f0 = fwd(yaw, pitch), rgt = new V3(Math.cos(yaw), 0, -Math.sin(yaw)), up = new V3().crossVectors(rgt, f0);
  const o = eyePos(a), mz = muzzleWorld(a), pellets = d.pellets || 1, hitSnd = new Set();
  // 大地圖上子彈會下墜 (槍口初速 d.vel);電腦會依目標距離抬高槍口
  const RNG = d.pellets ? 70 : d.range || 260, vel = islandMode() && d.vel && !d.pellets ? d.vel : 0;
  let lift = 0; if (vel && a.isBot && a.target && a.target.pos) lift = ww2Drop(Math.hypot(a.target.pos.x - a.pos.x, a.target.pos.z - a.pos.z), vel) * rand(0.85, 1.15);
  for (let k = 0; k < pellets; k++) {
    const ang = Math.random() * TAU, rr = d.pellets ? d.spread * Math.sqrt(Math.random()) + (inacc - d.spread) * Math.random() : inacc * Math.random();
    const dir = f0.clone().addScaledVector(rgt, Math.cos(ang) * rr).addScaledVector(up, Math.sin(ang) * rr).normalize();
    if (lift) { dir.y += lift; dir.normalize(); }
    // 子彈可依穿透等級穿過木箱、油桶、貨櫃等較薄的物體 (每穿一次傷害遞減)
    let seg0 = o, travelled = 0, mul = 1, penLeft = d.wallPen || 1, res;
    for (let hop = 0; ; hop++) {
      res = traceShot(a, seg0, dir, RNG - travelled);
      if (vel && hop === 0) { const D = res.end.distanceTo(seg0); if (D > 45) { dir.y -= ww2Drop(D, vel); dir.normalize(); res = traceShot(a, seg0, dir, RNG); } }
      if (res.hit) {
        const h = res.hit, dmg = d.dmg * mul * Math.pow(d.rm, (travelled + h.t) / 12.7);
        if (h.actor.zkind && !NET.client && !hitSnd.has(h.actor)) {
          InfectedDamage.spray(res.end, dir, h.part);
          if (NET.host) NET.ev({ t:'zspray', p:res.end.toArray().map(r2n), d:dir.toArray().map(r2n), h:h.part==='head' });
        }
        applyDamage(h.actor, a, dmg, h.part, d.id, d.pen, dir, hitSnd.has(h.actor)); hitSnd.add(h.actor);
        if (a === player && (h.actor.zkind || h.actor.team !== a.team || game.mode === 'br')) HUD15.hit(false);
        fxBlood(res.end, dir); h.actor.hitAt = game.time; h.actor.hitPart = h.part; h.actor.hitSide = Math.random() < 0.5 ? -1 : 1;
        if (k < 2) { const behind = rayWorld(res.end, dir, 2.4); if (behind && Math.random() < 0.7) addDecal(res.end.clone().addScaledVector(dir, behind.t), behind.n, 'blood', rand(0.45, 0.85)); }
        break;
      }
      if (!res.wall) break;
      if (res.veh) { if (k < 3) { fxImpact(res.end, res.wall.n, 'container'); if (k < 2) impactSound(res.end, 'container'); } vehDamage(res.veh, d.dmg * mul * res.veh.K.bul, a); break; }
      const mat = res.wall.box.mat;
      if (res.wall.box.barrel) barrelHit(res.wall.box.barrel, d.dmg * mul, a);
      addDecal(res.end, res.wall.n, mat === 'crate' || mat === 'wood' ? 'holeWood' : 'hole', mat === 'barrel' || mat === 'container' ? 0.09 : d.pellets ? 0.1 : 0.15);
      if (k < 3) { fxImpact(res.end, res.wall.n, mat); if (k < 2) impactSound(res.end, mat); }
      const pp = penetrate(res.wall.box, seg0, dir, res.wall.t, penLeft);
      if (!pp || d.pellets) break;
      penLeft -= pp.cost; mul *= pp.keep; travelled += res.wall.t + pp.thick;
      const exit = res.end.clone().addScaledVector(dir, pp.thick);
      addDecal(exit, pp.n, mat === 'crate' || mat === 'wood' ? 'holeWood' : 'hole', 0.11);
      if (k < 2) fxImpact(exit, pp.n, mat);
      seg0 = exit.addScaledVector(dir, 0.02);
    }
    if (k === 0 && !isP && player.alive && a.team !== player.team && (!res.hit || res.hit.actor !== player)) {
      const E = eyePos(player), seg = new V3().subVectors(res.end, o), L = seg.length(); seg.divideScalar(L || 1);
      const tt = clamp(new V3().subVectors(E, o).dot(seg), 0, L), cp = o.clone().addScaledVector(seg, tt), dd = cp.distanceTo(E);
      if (dd < 2.2 && tt > 4) Snd.play('whiz', { pos: cp, vol: 1 - dd * 0.32, range: 4, sos: false, rev: 0.05 });
    }
    if (!quiet && k < 2 && (!isP || Math.random() < 0.5)) addTracer(mz, res.end);
  }
  if (!quiet) { muzzleLight.position.copy(mz); muzzleLight.intensity = 3; a.flashT = 0.05; }
  if (isP) {
    const n = a.accum;
    a.punchP = Math.min(d.maxPunch, a.punchP + d.recoil * (n <= 1 ? 0.75 : 1));
    if (d.auto && n > 4) a.punchY += d.recoil * 0.55 * Math.sin(n * 0.75 + a.recoilSeed);
    VM.kick = d.type === 'shotgun' || d.bolt ? 1.6 : 1; VM.flash();
    fxMuzzleSmoke(mz, f0);
    if (VM.gold) {
      if (d.bolt || d.pump) a.sched.push({ t: t + (d.bolt ? 0.6 : 0.36), fn: () => VM.eject() });
      else { VM.eject(); if (d.type !== 'shotgun') schedule(a, t + rand(0.38, 0.6), 'casing', { vol: 0.3, rev: 0.02 }); }
    } else if (d.bolt) {
      schedule(a, t + 0.5, 'awpBoltBack', { vol: 0.75, rev: 0.03 }); schedule(a, t + 0.82, 'awpBoltFwd', { vol: 0.75, rev: 0.03 });
      a.sched.push({ t: t + 0.6, fn: () => VM.eject() }); schedule(a, t + 1.05, 'casingBig', { vol: 0.5, rev: 0.02 });
    } else if (d.pump) {
      schedule(a, t + 0.32, 'pump', { vol: 0.75, rev: 0.03 }); a.sched.push({ t: t + 0.36, fn: () => { VM.pumpT = 0.35; VM.eject(); } });
    } else { VM.eject(); if (d.type !== 'shotgun') schedule(a, t + rand(0.38, 0.6), 'casing', { vol: d.type === 'pistol' ? 0.32 : 0.42, rev: 0.02, rate: d.type === 'rifle' || d.type === 'mg' ? 0.9 : 1.05 }); }
    if (d.bolt && a.zoom > 0) { a.rezoom = a.zoom; a.zoom = 0; a.rezoomAt = t + d.rate * 0.85; }
  } else {
    if (nearCam(a.pos, 45) && !quiet) fxMuzzleSmoke(mz, f0);
    if (d.pump && nearCam(a.pos, 20)) schedule(a, t + 0.32, 'pump', { vol: 0.8 });
  }
  Snd.gun(w.sil ? d.silencer : d.snd, isP ? null : eyePos(a), quiet);
  if (d.id === 'garand' && w.clip === 0 && FOLEY.ready && (isP || nearCam(a.pos, 18))) schedule(a, t + 0.05, 'ping', { vol: 0.7, rev: 0.05 });   // 最後一發:橋夾彈出的「鏘」
  hearNoise(a, a.pos, quiet ? 9 : d.type === 'sniper' ? 70 : 45);
  return true;
}
// 小刀:按下時先播「舉刀 → 劈下 / 收刀 → 刺出」的動作,刀刃真正掃到的那一刻才判定命中
const KNIFE_Q = [], KNIFE_HIT = { slash: 0.14, stab: 0.32 };
function knifeAttack(a, stab) {
  const cw = curW(a), d = cw && cw.def.type === 'knife' ? cw.def : WEAPONS.knife, hv = !!d.melee; a.nextFire = game.time + (stab ? d.rate2 : d.rate);
  if (NET.client && a === player) NET.send({ t: 'kn', s: stab ? 1 : 0, y: a.yaw, p: a.pitch });
  else if (NET.host) NET.ev({ t: 'kn', a: a.nid, s: stab ? 1 : 0, y: a.yaw, p: a.pitch });
  a.knifeAt = game.time; a.knifeStab = stab; a.knifeDir = stab ? 1 : -(a.knifeDir || -1); a.animShot = game.time;
  if (a === player) { VM.knifeStart(stab, a.knifeDir, hv); VM.anim(stab ? 'stab' : 'slash'); }
  if (hv && a === player) { a.punchY += (stab ? 0 : a.knifeDir * 0.012); a.punchP += stab ? -0.02 : -0.008; }
  if (hv) {   // 起手的衣物聲 → 刀刃掃過最快的那一刻風聲最大
    const ax = d.id === 'axe', n = ax ? (stab ? 'swAxeV' : 'swAxe') : stab ? 'swKatanaV' : 'swKatana', o = a === player ? { vol: 0.95, rev: 0.05 } : { pos: a.pos.clone(), vol: 0.85, range: 6, curve: 1.8 }, at = MEL[d.id].hit[stab ? 1 : 0];
    if (FOLEY.ready) { Snd.play('swWind', Object.assign({}, o, { vol: 0.5 })); Snd.play(n, Object.assign({ delay: Math.max(0, at - (ax ? (stab ? 0.36 : 0.27) : stab ? 0.2 : 0.14)) }, o)); }
    else Snd.play('slash', Object.assign({ rate: ax ? 0.5 : 0.7 }, o));
  }
  KNIFE_Q.push({ a, stab, t: game.time + (hv ? MEL[d.id].hit[stab ? 1 : 0] : stab ? KNIFE_HIT.stab : KNIFE_HIT.slash), y: a.yaw, p: a.pitch });
}
function knifeTick() {
  for (let i = KNIFE_Q.length - 1; i >= 0; i--) {
    const k = KNIFE_Q[i]; if (game.time < k.t) continue;
    KNIFE_Q.splice(i, 1);
    const w = k.a.alive ? curW(k.a) : null; if (!w || w.def.type !== 'knife') continue;
    knifeHit(k.a, k.stab, k);
  }
}
// 武士刀 / 消防斧:橫砍掃到前方扇形內好幾隻 (會被砍退),直劈只劈正前方一隻、傷害極大
function meleeHit(a, stab, k, d) {
  const isP = a === player, yaw = isP ? a.yaw : k.y, pitch = isP ? a.pitch : k.p, o = eyePos(a), f = fwd(yaw, pitch);
  const sp = isP ? {} : { pos: a.pos.clone(), range: 7, curve: 1.8 }, hits = [];
  for (const v of actors) {
    if (v === a || !v.alive || !isEnemy(a, v)) continue;
    const c = new V3(v.pos.x, v.pos.y + (v.zCrawl || v.zFake === 1 ? 0.35 : v.crouch || v.zFake === 3 ? 0.8 : 1.15), v.pos.z), dx = c.x - o.x, dz = c.z - o.z, dh = Math.hypot(dx, dz);
    if (dh > d.range + 0.3 || Math.abs(c.y - o.y) > 1.7) continue;
    const ang = Math.abs(angDiff(yawTo(dx, dz), yaw));
    if (dh > 0.7 && ang > (stab ? d.cone || 0.42 : d.arc || 1.05)) continue;
    const to = c.clone().sub(o), L = to.length(); if (L > 0.05 && rayWorld(o, to.divideScalar(L), L - 0.2)) continue;
    hits.push({ v, c, s: dh + ang * 1.5 });
  }
  hits.sort((p, q) => p.s - q.s);
  const list = hits.slice(0, stab ? d.cleave2 || 1 : d.cleave || 3);
  list.forEach(({ v, c }, i) => {
    const dir = new V3(c.x - o.x, 0, c.z - o.z).normalize();
    const sever = v.zkind && InfectedDamage.blade(v, o, f);
    if (sever && !v.zCrawl) {
      const h = sever === 'head' ? 1.57 : sever === 'waist' ? 1.04 : sever.startsWith('leg') ? .51 : 1.31;
      c.y = v.pos.y + h * (v.zScale || 1);
    }
    applyDamage(v, a, stab ? d.dmg2 : d.dmg * (i ? 0.8 : 1), 'chest', d.id, 0.85, dir, true, sever);
    const cut = stab ? new V3(0, -1, 0) : new V3(-f.z, 0, f.x).normalize().multiplyScalar(a.knifeDir > 0 ? -1 : 1), dd = Math.hypot(c.x - o.x, c.z - o.z);
    fxBlood(c, dir); fxSlashBlood(c, dir, cut, stab || !v.alive ? 2 : 1, isP ? dd : 9);
    if (v.zkind && v.alive && v.zkind !== 'brute') { const kb = stab ? 2 : d.id === 'axe' ? 6 : 5; v.vel.x += dir.x * kb; v.vel.z += dir.z * kb; v.stunT = Math.max(v.stunT || 0, game.time + (stab ? 0.5 : 0.35)); }
  });
  if (list.length) {
    const ax = d.id === 'axe';
    Snd.play('chop', Object.assign({ vol: 1, rate: ax ? 0.8 : 1 }, sp)); Snd.play('stab', Object.assign({ vol: 0.75, rate: ax ? 0.6 : 0.8 }, sp)); if (stab || ax) Snd.play('chop', Object.assign({ vol: 0.7, rate: 0.6 }, sp));
    if (isP) {
      // 打擊感:刀卡進肉裡停一下 (整個畫面短暫頓格),鏡頭被反作用力震一下
      VM.knifeImpact(stab); VM.kn && (VM.kn.slow = (stab ? 0.16 : 0.09) + (ax ? 0.04 : 0));
      HITSTOP.until = performance.now() + (stab ? 95 : 60) + (ax ? 25 : 0) + Math.min(3, list.length - 1) * 12;
      shake = Math.max(shake, (stab ? 0.75 : 0.42) + (ax ? 0.15 : 0) + list.length * 0.05);
      a.punchP += stab ? -0.035 : -0.012; a.punchY += stab ? 0 : (a.knifeDir > 0 ? 0.03 : -0.03);
    }
  } else {
    const res = traceShot(a, o, f, d.range);
    if (res.wall && res.wall.t < d.range) { addDecal(res.end, res.wall.n, 'hole', 0.08); Snd.play('knifeWall', Object.assign({ vol: 0.9, rate: 0.8 }, sp)); if (isP) VM.knifeImpact(stab, true); }
  }
}
const HITSTOP = { until: 0 };
function knifeHit(a, stab, k) {
  const cw = curW(a); if (cw && cw.def.melee) return meleeHit(a, stab, k, cw.def);
  const d = WEAPONS.knife, isP = a === player, yaw = isP ? a.yaw : k.y, pitch = isP ? a.pitch : k.p;
  const o = eyePos(a), f = fwd(yaw, pitch), res = traceShot(a, o, f, d.range);
  const sp = isP ? {} : { pos: a.pos.clone(), range: 5, curve: 2 };
  if (res.hit) {
    let dmg = stab ? d.dmg2 : d.dmg;
    const v = res.hit.actor; if (Math.abs(angDiff(v.yaw, a.yaw)) < 0.9) dmg *= stab ? 3 : 1.5;
    const sever = v.zkind && !stab && InfectedDamage.blade(v, o, f, {y:res.end.y, part:res.hit.part});
    applyDamage(v, a, dmg, 'chest', 'knife', 0.85, f, false, sever);
    fxBlood(res.end, f);
    if (sever) fxSlashBlood(res.end, f, new V3(-f.z,0,f.x).normalize(), 1, res.hit.t);
    else fxBlood(res.end, f);
    Snd.play('stab', Object.assign({ vol: 0.9 }, sp));
    if (isP) { VM.knifeImpact(stab); shake = Math.max(shake, stab ? 0.32 : 0.2); }
  } else if (res.wall && res.wall.t < d.range) { addDecal(res.end, res.wall.n, 'hole', 0.06); Snd.play('knifeWall', Object.assign({ vol: 0.7 }, sp)); }
  else Snd.play('slash', Object.assign({ vol: 0.6 }, sp));
  if (isP && res.wall && res.wall.t < d.range && !res.hit) VM.knifeImpact(stab, true);
}

// ======================================================================
//  傷害與死亡
// ======================================================================
function applyDamage(v, att, dmg, part, wid, pen, dir, noSnd, sever) {
  if (NET.client) { if (v === player && wid === 'fall' && v.alive) NET.send({ t: 'fa', d: Math.round(dmg) }); return; }
  if (v.netm && v.netm.ready === false && performance.now() - v.netm.ldT < 60000) return;   // 朋友還在載入,不能還手:先不受傷
  if (!v.alive || game.state === 'over' || v.zCaged || ((v.zRide || v.zTk === 2 || v.zBd) && att && att.zkind)) return;   // zRide:纜車已經關門離站
  if (att && att !== v && !isEnemy(att, v)) { ffHit(v, att, dmg, wid); return; }   // 打到隊友:少量扣血 + 喊話 (acting.js)
  if (v.spawnProt > game.time && game.mode === 'war') return;
  dmg *= { head: 4, chest: 1, stomach: 1.25, legs: 0.75 }[part] || 1;
  if (v.zkind) dmg *= bkHurt(v) * dqHurt(v, att, part, dir, wid) * tcHurt(v) * rlHurt(v, part);                                // 第十四章:被燈照到的比較脆弱
  if (v.isLeader) dmg *= 0.4;                                   // 指揮官比較耐打
  const armored = v.armor > 0 && part !== 'legs' && (part !== 'head' || v.helmet) && wid !== 'fall' && wid !== 'gas' && wid !== 'bleed' && wid !== 'car' && wid !== 'veh';
  if (armored) {
    const nd = dmg * pen; let ad = (dmg - nd) * 0.5;
    if (ad > v.armor) ad = v.armor;
    v.armor = Math.max(0, Math.round(v.armor - ad)); dmg = nd;
  }
  if (v.zVar === 'riot') dmg *= WEAPONS[wid] && WEAPONS[wid].melee ? 0.75 : zmArmor(v, att, part);
  dmg = Math.max(1, Math.round(dmg));
  v.hp -= dmg;
  if (v.netm) NET.toA(v, { t: 'hu', d: dmg, a: att ? att.nid : -1, ar: armored ? 1 : 0, w: wid });
  const hp = new V3(v.pos.x, v.pos.y + (part === 'head' ? v.height : 1.1), v.pos.z);
  if (wid === 'gas' && v === player) Snd.play('impFlesh', { vol: 0.35, rate: 0.7 });
  if (!noSnd && wid !== 'he' && wid !== 'knife' && wid !== 'bomb') {
    if (v === player) Snd.play(wid === 'fall' ? 'land' : armored ? 'kevlar' : 'impFlesh', { vol: 0.85, rev: 0.02 });
    else if (part === 'head' && armored) Snd.play('helmet', { pos: hp, vol: att === player ? 1.1 : 0.8, range: 8, curve: 1.4 });
    else Snd.play(armored ? 'kevlar' : part === 'head' && GOLD.ready ? 'headshot' : 'impFlesh', { pos: hp, vol: att === player ? 0.75 : 0.5, range: 6, curve: 1.6 });
  }
  if (v === player) {
    HUD.damage(att, dmg); if (game.mode === 'war') ww2Hurt(dmg);
    v.punchP += rand(0.01, 0.03) * Math.min(1, dmg / 30); v.punchY += rand(-0.02, 0.02);
    if (v.onGround) { v.vel.x *= 0.5; v.vel.z *= 0.5; }
  }
  if (v.isHostage && att && v.hp > 0) { addMoney(att, -150); if (v.hp > 0) hintA(att, '不要射擊人質! -$150', 1.5); }
  if (v.zkind) zmOnHurt(v, att, part); else if (v.isBot && att && att !== v) aiOnDamaged(v, att);
  if (v.hp <= 0) {
    if (game.mode === 'zm' && v.team === 'CT') { if (zmTryDown(v, att, wid, part === 'head')) return; if (v.downed && (!att || att === v)) { att = v.downBy; wid = v.downW || wid; } }
    if (game.mode === 'br' || game.mode === 'war') { if (game.mode === 'br' ? brTryDown(v, att, wid, part === 'head') : warTryDown(v, att, wid, part === 'head')) return; if (v.downed && (!att || att === v)) { att = v.downBy; wid = v.downW || wid; } }
    if (v.zkind && !sever) sever = InfectedDamage.shot(part, wid);
    killActor(v, att, wid, part === 'head', dir, sever);
  }
}
function addMoney(a, n) { if (a && !a.isHostage) a.money = clamp(a.money + n, 0, MAX_MONEY); }
function killActor(v, k, wid, hs, dir, sever) {
  if (v.isHostage) {
    v.alive = false; v.hp = 0; v.leader = null; v.deathT = 0; v.vel.set(0, 0, 0); v.deathDir = 1; v.deathRoll = rand(-0.5, 0.5);
    if (k) { addMoney(k, -1500); popA(k, '殺死人質 -$1500'); }
    NET.ev({ t: 'k', v: v.nid, k: k ? k.nid : -1, w: wid, hs: hs ? 1 : 0, dd: 1, dr: Math.round(v.deathRoll * 100) / 100 });
    HUD.killfeed(k, v, wid, hs); announce('Hostage down.');
    checkRoundEnd(); return;
  }
  v.alive = false; v.hp = 0; v.deaths++; v.deathT = 0; v.vel.set(0, 0, 0); v.reloading = false; v.zoom = 0; v.sched = []; v.planting = null;
  if (bomb.defuser === v) cancelDefuse();
  v.deathDir = 1; v.deathRoll = rand(-0.5, 0.5); v.deathHS = !!hs; v.deathBlast = WW2_BOOM.has(wid); v._bd = null;
  if (v.zkind && sever) InfectedDamage.finish(v, sever, dir);
  if (!v.drop && !v.veh) CINE.pool(v.pos, sever ? 2 : 1.45);
  if (v.zkind) hdKillFx(v, k, dir, sever);
  if (k === player && v !== player) HUD15.hit(true);
  if (hs && !v.isHostage) headBurst(v, dir);
  if (dir) { const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw); v.deathDir = fx * dir.x + fz * dir.z < 0 ? 1 : -1; }
  if (k && k !== v && isEnemy(k, v)) {
    k.kills++; const rew = (WEAPONS[wid] && WEAPONS[wid].kill) || 300;
    if (game.mode === 'zm') { if (v.zkind && v.zkind !== 'common') popA(k, '擊殺 ' + v.name); } else if (game.mode === 'br') popA(k, '淘汰 ' + v.name); else { k.money = Math.min(MAX_MONEY, k.money + rew); popA(k, '+$' + rew); }
    if (k.isBot && game.mode !== 'zm' && Math.random() < (game.mode === 'war' ? 0.05 : 0.35)) radioSay(k, 'Enemy down.', true, 0.5);
  } else if (!k && wid === 'fall') v.kills--;
  NET.ev({ t: 'k', v: v.nid, k: k ? k.nid : -1, w: wid, hs: hs ? 1 : 0, cut: sever || undefined, dd: v.deathDir, dr: Math.round(v.deathRoll * 100) / 100 });
  if (v.zkind !== 'common') HUD.killfeed(k, v, wid, hs);
  Snd.play('bodyFall', { pos: v.pos.clone(), vol: 0.9, delay: 0.35, range: 6, curve: 1.8, rev: 0.05 });
  // 死亡掉落:主武器、手槍、所有投擲物、拆彈器、C4
  if (game.mode === 'zm') { /* 屍潮求生:不掉落武器 */ }
  else if (game.mode !== 'war') { for (const s of [0, 1, 4]) if (v.weapons[s]) dropWeapon(v, s); for (const n of NADES) while (v.nades[n] > 0) dropNade(v, n); }
  else if (v.weapons[0] && Math.random() < 0.35) dropWeapon(v, 0);
  if (v.hasKit) dropKit(v);
  if (game.mode === 'br') { if (v.armor > 30) spawnItem('armor', v.helmet ? 'helm' : 'kev', dropPos(v), throwVel(v), v); brOnKill(v, k); }
  if (game.mode === 'war') { warOnKill(v, k); ww2OnKill(v, wid, hs, dir); }
  if (game.mode === 'zm') zmOnKill(v, k);
  if (v === player) onPlayerDeath(k);
  checkRoundEnd();
}

// ======================================================================
//  投擲物:HE、閃光彈、煙霧彈
// ======================================================================
const grenades = [];
function throwGrenade(a) {
  const w = a.weapons[3]; if (!w) return;
  const type = w.def.id;
  a.nades[type]--; syncNades(a); a.nextFire = game.time + 0.8;
  const pw = a.nadePow == null ? 0 : clamp(a.nadePow, 0, 1); a.nadePow = null;
  if (NET.client) { if (a === player) NET.send({ t: 'g', y: a.yaw, p: a.pitch, n: type, w: Math.round(pw * 100) / 100 }); }
  else {
    const f = fwd(a.yaw, a.pitch + 0.12), pos = eyePos(a).addScaledVector(f, 0.4);
    const vel = f.clone().multiplyScalar(17 + 15 * pw).add(new V3(a.vel.x * 0.6, a.vel.y * 0.3 + 1.5 + 1.5 * pw, a.vel.z * 0.6));
    const mesh = nadeMesh(type, 1.5); scene.add(mesh);
    grenades.push({ type, pos, vel, t: type === 'smoke' ? 1.8 : 1.5, owner: a, mesh, bounceT: 0, gid: ++NET.gid });
    NET.ev({ t: 'th', a: a.nid });
  }
  radioSay(a, 'Fire in the hole!', true, 0);
  a.animShot = game.time;
  if (a === player) { VM.throwT = 0.35; VM.anim('throw'); Snd.play('throw', { vol: 0.6 }); }
  else if (nearCam(a.pos, 20)) Snd.play('throw', { pos: a.pos.clone(), range: 5 });
  a.sched.push({ t: game.time + 0.4, fn: () => { if (!a.alive) return; if (a.weapons[3]) { if (a === player && a.slot === 3) VM.set(a.nadeSel); } else if (a.slot === 3) switchSlot(a, a.weapons[a.lastSlot] && a.lastSlot !== 3 ? a.lastSlot : bestSlot(a)); } });
}
function updateGrenades(dt) {
  if (NET.client) return;
  for (let i = grenades.length - 1; i >= 0; i--) {
    const gr = grenades[i]; gr.t -= dt; gr.bounceT -= dt;
    const sub = 4, h = dt / sub, r = 0.06;
    for (let s = 0; s < sub; s++) {
      gr.vel.y -= G * h;
      const prev = gr.pos.clone(); gr.pos.addScaledVector(gr.vel, h);
      if (BSPW) { bspGrenadeHit(gr, prev); continue; }
      const near = queryBoxes(gr.pos.x - 0.3, gr.pos.z - 0.3, gr.pos.x + 0.3, gr.pos.z + 0.3).slice(); near.push(FLOOR);
      for (const b of near) {
        const p = gr.pos;
        if (p.x + r > b.min.x && p.x - r < b.max.x && p.y + r > b.min.y && p.y - r < b.max.y && p.z + r > b.min.z && p.z - r < b.max.z) {
          const spd = gr.vel.length();
          if (prev.y - r >= b.max.y - 0.001 || prev.y + r <= b.min.y + 0.001) { gr.vel.y *= -0.4; gr.vel.x *= 0.7; gr.vel.z *= 0.7; p.y = prev.y; }
          else if (prev.x + r <= b.min.x + 0.001 || prev.x - r >= b.max.x - 0.001) { gr.vel.x *= -0.5; p.x = prev.x; }
          else { gr.vel.z *= -0.5; p.z = prev.z; }
          if (spd > 2.5 && gr.bounceT <= 0) { Snd.play('grenBounce', { pos: p.clone(), vol: Math.min(1, spd / 10), range: 6, curve: 1.8 }); gr.bounceT = 0.08; }
        }
      }
    }
    if (TERRAIN) { const p = gr.pos, th = terrainH(p.x, p.z); if (p.y - 0.06 < th) { p.y = th + 0.06; gr.vel.y = Math.abs(gr.vel.y) * 0.4; gr.vel.x *= 0.7; gr.vel.z *= 0.7; } }
    gr.mesh.position.copy(gr.pos); gr.mesh.rotation.x += dt * 8; gr.mesh.rotation.z += dt * 5;
    if (gr.t <= 0) {
      scene.remove(gr.mesh); grenades.splice(i, 1);
      if (NET.host) { const gp = gr.type === 'smoke' ? new V3(gr.pos.x, groundAt(gr.pos.x, gr.pos.z, gr.pos.y + 0.2), gr.pos.z) : gr.pos; NET.ev({ t: gr.type === 'he' ? 'he' : gr.type === 'flash' ? 'fl' : 'sm', g: gr.gid, x: gp.x, y: gp.y, z: gp.z, o: gr.owner.nid }); }
      if (gr.type === 'he') explodeHE(gr);
      else if (gr.type === 'flash') flashBang(gr.pos);
      else { spawnSmoke(new V3(gr.pos.x, groundAt(gr.pos.x, gr.pos.z, gr.pos.y + 0.2), gr.pos.z)); Snd.play('smokePop', { pos: gr.pos.clone(), range: 10, curve: 1.4, rev: 0.2 }); }
    }
  }
}
function explodeHE(gr) {
  const p = gr.pos; fxExplosion(p); if (qtOn() && !NET.client) zmHear(gr.owner, p, 90);
  if (VEH.list.length) vehBlast(p, gr.owner);
  for (const o of BARREL.list) if (!o.dead) { const d = o.pos.distanceTo(p); if (d < 9) barrelHit(o, d < 4.5 ? 100 : 15, gr.owner); }
  Snd.play('explosion', { pos: p.clone(), vol: 1.2, range: 30, curve: 1.1, rev: 0.6, air: 90 });
  boomLight.color.setHex(0xff8a3a); boomLight.position.copy(p).add(new V3(0, 0.6, 0)); boomLight.intensity = 9;
  const gy = groundAt(p.x, p.z, p.y + 0.2);
  if (p.y - gy < 0.6) addDecal(new V3(p.x, gy, p.z), new V3(0, 1, 0), 'scorch', 3.2);
  const R = 10;
  for (const a of actors) {
    if (!a.alive) continue;
    const c = new V3(a.pos.x, a.pos.y + a.height * 0.6, a.pos.z), d = c.distanceTo(p);
    if (d > R) continue;
    if (!los(p.x, p.y + 0.15, p.z, c.x, c.y, c.z, true) && !los(p.x, p.y + 0.15, p.z, a.pos.x, a.pos.y + a.height - 0.1, a.pos.z, true)) continue;
    if (gr.owner !== a && !isEnemy(gr.owner, a)) continue;
    applyDamage(a, gr.owner, 100 * Math.pow(1 - d / R, 1.3), 'chest', 'he', 0.5, c.sub(p).normalize());
  }
  const cd = camera.position.distanceTo(p);
  if (cd < 18) shake = Math.max(shake, (1 - cd / 18) * 0.6);
  if (cd < 9 && player.alive) Snd.deafen(1 - cd / 9);
  if (cd < 7 && player.alive) Snd.play('ring', { vol: (1 - cd / 7) * 0.9, rev: 0, delay: 0.1 });
}
function flashBang(p) {
  for (let i = 0; i < 40; i++) { const v = new V3(rand(-1, 1), rand(-0.3, 1), rand(-1, 1)).normalize().multiplyScalar(rand(4, 12)); PS.add.spawn(p, v, [1, 1, 0.95], rand(0.1, 0.35), 0.08, 0.02, 1, 0.3, 1); }
  PS.fire.spawn(p, new V3(), [1, 1, 1], 0.25, 0.5, 3.5, 1, 0, 0);
  boomLight.color.setHex(0xffffff); boomLight.position.copy(p); boomLight.intensity = 14;
  Snd.play('flashPop', { pos: p.clone(), vol: 1.1, range: 18, curve: 1.2, rev: 0.4 });
  for (const a of actors) {
    if (!a.alive) continue;
    const e = eyePos(a), d = e.distanceTo(p);
    if (d > 45 || !los(p.x, p.y + 0.1, p.z, e.x, e.y, e.z, true)) continue;
    const toF = new V3().subVectors(p, e).normalize(), face = fwd(a.yaw + a.punchY, a.pitch + a.punchP).dot(toF);
    const amt = clamp(1 - d / 45, 0, 1) * (face > 0.5 ? 1 : face > 0 ? 0.7 : face > -0.5 ? 0.4 : 0.18);
    const dur = amt * 5.5; if (dur < 0.3) continue;
    if (game.mode === 'zm') { if (a.zkind) { a.stunT = Math.max(a.stunT || 0, game.time + dur * 0.6); a.zst = 'chase'; } continue; }   // 屍潮:閃光彈只會閃暈殭屍,不會閃到倖存者
    a.blindUntil = Math.max(a.blindUntil, game.time + dur); a.blindDur = dur;
    if (a === player) { HUD.flash(dur); if (amt > 0.35) Snd.play('ring', { vol: amt * 0.8, rev: 0 }); Snd.deafen(amt * 0.7); }
    else if (amt > 0.5 && Math.random() < 0.5) radioSay(a, "I'm blind!", false, 0);
  }
}

// ======================================================================
//  C4 炸彈
// ======================================================================
function inSite(a) { for (const k in SITES) { const s = SITES[k]; if (a.pos.x > s.x1 && a.pos.x < s.x2 && a.pos.z > s.z1 && a.pos.z < s.z2) return k; } return null; }
function giveC4(a) { a.weapons[4] = { def: WEAPONS.c4, clip: 0, res: 0 }; bomb.state = 'carried'; bomb.carrier = a; bomb.item = null; }
function plantBomb(a) {
  if (NET.client) return;
  a.weapons[4] = null; a.planting = null;
  if (a.slot === 4) switchSlot(a, bestSlot(a), true);
  bomb.state = 'planted'; bomb.wasPlanted = true; bomb.carrier = null; bomb.planter = a; bomb.site = inSite(a) || game.tSite;
  bomb.pos.set(a.pos.x, groundAt(a.pos.x, a.pos.z, a.pos.y + 0.2), a.pos.z);
  bomb.mesh = itemMesh('c4planted'); bomb.mesh.position.copy(bomb.pos); bomb.mesh.rotation.y = a.yaw; scene.add(bomb.mesh);
  if (!bomb.led) bomb.led = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.spark, color: 0xff2010, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
  bomb.led.position.copy(bomb.pos).add(new V3(0, 0.1, 0)); bomb.led.scale.setScalar(0.25); bomb.led.visible = false; scene.add(bomb.led);
  bomb.explodeAt = game.time + C4_TIME; bomb.nextBeep = game.time + 0.6;
  a.money = Math.min(MAX_MONEY, a.money + 300);
  NET.ev({ t: 'pl', x: bomb.pos.x, y: bomb.pos.y, z: bomb.pos.z, yw: a.yaw, s: bomb.site, ea: bomb.explodeAt });
  Snd.play('c4plant', { pos: bomb.pos.clone(), range: 8, curve: 1.6 });
  announce('The bomb has been planted.');
  HUD.center('C4 炸彈已安裝!', bomb.site + ' 包點 — ' + (player.team === 'CT' ? '快去拆除!' : '守住炸彈!'), 3, '#ff6a4a');
  aiOnBombPlanted();
}
function startDefuse(a) {
  if (NET.client || bomb.state !== 'planted' || bomb.defuser || a.team !== 'CT' || !a.alive) return false;
  bomb.defuser = a; bomb.defuseStart = game.time; bomb.defuseEnd = game.time + (a.hasKit ? DEFUSE_KIT_TIME : DEFUSE_TIME);
  Snd.play('defuse', a === player ? { vol: 0.8 } : { pos: bomb.pos.clone(), range: 6, curve: 2 });
  NET.ev({ t: 'df', a: a.nid, k: a.hasKit ? 1 : 0 });
  if (a === player) HUD.hint(a.hasKit ? '使用拆彈器拆除中…(5 秒)' : '拆除中…(沒有拆彈器需要 10 秒)', 2);
  else if (!a.netm) radioSay(a, "I'm defusing the bomb, cover me!", false, 0);
  return true;
}
function cancelDefuse() { bomb.defuser = null; }
function updateBomb(dt) {
  if (bomb.state !== 'planted') return;
  const t = game.time, rem = bomb.explodeAt - t;
  if (t >= bomb.nextBeep) {
    Snd.play('c4beep', { pos: bomb.pos.clone().add(new V3(0, 0.1, 0)), range: 9, curve: 1.4, rev: 0.1, sos: false, jitter: 0 });
    bomb.ledT = 0.09; const f = rem / C4_TIME;
    bomb.nextBeep = t + (f > 0.5 ? 1.0 : f > 0.25 ? 0.6 : f > 0.1 ? 0.32 : 0.14);
  }
  bomb.ledT -= dt; bomb.led.visible = bomb.ledT > 0;
  if (NET.client) return;
  const df = bomb.defuser;
  if (df) {
    if (!df.alive || Math.hypot(df.pos.x - bomb.pos.x, df.pos.z - bomb.pos.z) > 2.2 || Math.hypot(df.vel.x, df.vel.z) > 1.8) cancelDefuse();
    else if (t >= bomb.defuseEnd) {
      bomb.state = 'defused'; bomb.defuser = null; bomb.led.visible = false;
      announce('Bomb has been defused.');
      popA(df, '拆除成功!');
      endRound('CT', '炸彈已被拆除', 'defuse');
      return;
    }
  }
  if (t >= bomb.explodeAt) bombExplode();
}
function bombExplode() {
  NET.ev({ t: 'bx' });
  bomb.state = 'exploded'; bomb.defuser = null;
  if (bomb.mesh) scene.remove(bomb.mesh); if (bomb.led) bomb.led.visible = false;
  const p = bomb.pos.clone().add(new V3(0, 0.3, 0));
  for (let k = 0; k < 3; k++) fxExplosion(p.clone().add(new V3(rand(-2, 2), rand(0, 2), rand(-2, 2))));
  boomLight.color.setHex(0xff8a3a); boomLight.position.copy(p).add(new V3(0, 2, 0)); boomLight.intensity = 25;
  if (player && player.alive) Snd.deafen(clamp(1.3 - camera.position.distanceTo(p) / 40, 0, 1));
  Snd.play('bombExplode', { pos: p, vol: 1.4, range: 60, curve: 1.0, rev: 0.7, air: 140 });
  addDecal(new V3(bomb.pos.x, bomb.pos.y, bomb.pos.z), new V3(0, 1, 0), 'scorch', 7);
  for (const a of actors) {
    if (!a.alive) continue;
    const d = a.pos.distanceTo(bomb.pos);
    if (d < 34) applyDamage(a, null, 450 * Math.pow(1 - d / 34, 1.6), 'chest', 'bomb', 1);
  }
  const cd = camera.position.distanceTo(p); shake = Math.max(shake, clamp(1.2 - cd / 60, 0.2, 1.2));
  if (game.state === 'live') endRound('T', '目標已被炸毀', 'bomb');
}

// ======================================================================
//  地上的裝備 (武器、投擲物、C4、拆彈器)
// ======================================================================
const items = [];
// 地上與飛行中的投擲物:照實際尺寸只有幾公分,幾步外就看不見,所以放大一點、暗處也留一點亮度
const NADE_LIFT = 0.035; let NADEMAT = null;
function nadeMesh(id, k) {
  const m = itemMesh(id); if (m.userData.gold) return m;
  if (!NADEMAT) { NADEMAT = WGMAT.clone(); NADEMAT.metalness = 0.15; NADEMAT.emissive.setHex(0x2c3a16); }
  m.material = NADEMAT; m.scale.setScalar(k); return m;
}
function spawnItem(kind, id, pos, vel, from, w) {
  const mesh = brItemMesh(kind, id) || (kind === 'nade' ? nadeMesh(id, 1.9) : itemMesh(id, w && w.sil)); scene.add(mesh);
  const it = { kind, id, w, mesh, pos: pos.clone(), vel: vel.clone(), t: game.time, from, rest: false, spin: rand(-6, 6), nid: ++NET.nid };
  mesh.rotation.y = rand(0, TAU); items.push(it); return it;
}
function dropPos(a) { return eyePos(a).addScaledVector(fwd(a.yaw, 0), a.alive ? 0.5 : 0.1).add(new V3(rand(-0.15, 0.15), -0.5, rand(-0.15, 0.15))); }
function throwVel(a) { return a.alive ? fwd(a.yaw, 0).multiplyScalar(5).add(new V3(0, 2.2, 0)) : new V3(rand(-1.5, 1.5), 1.5, rand(-1.5, 1.5)); }
function dropWeapon(a, slot) {
  const w = a.weapons[slot]; if (NET.client || !w || w.def.id === 'knife') return null;
  if (slot === 3) { dropNade(a, a.nadeSel); return null; }
  a.weapons[slot] = null;
  let it;
  if (slot === 4) {
    it = spawnItem('c4', 'c4', dropPos(a), throwVel(a), a);
    bomb.state = 'dropped'; bomb.carrier = null; bomb.item = it; a.planting = null;
    NET.hintTeam('T', 'C4 炸彈掉落了!', 2);
    aiOnBombDropped(it);
  } else it = spawnItem('weapon', w.def.id, dropPos(a), throwVel(a), a, w);
  if (a.alive && a.slot === slot) switchSlot(a, bestSlot(a));
  return it;
}
function dropNade(a, type) {
  if (NET.client || !a.nades[type]) return;
  a.nades[type]--; syncNades(a);
  spawnItem('nade', type, dropPos(a), throwVel(a).add(new V3(rand(-0.7, 0.7), 0, rand(-0.7, 0.7))), a);
  if (a.alive && a.slot === 3 && !a.weapons[3]) switchSlot(a, bestSlot(a));
}
function dropKit(a) { if (NET.client || !a.hasKit) return; a.hasKit = false; spawnItem('kit', 'kit', dropPos(a), throwVel(a).add(new V3(rand(-0.6, 0.6), 0, rand(-0.6, 0.6))), a); }
function itemLabel(it) { if (it.kind === 'weapon' && it.w.def.type === 'knife') return it.w.def.name; if (BR_KINDS[it.kind]) return brItemLabel(it); return it.kind === 'weapon' ? `${it.w.def.name} (${it.w.clip}/${it.w.res})` : it.kind === 'nade' ? WEAPONS[it.id].name : it.kind === 'c4' ? 'C4 炸彈' : '拆彈器'; }
function canTake(a, it) {
  if (a.veh || a.zkind) return false;
  if (BR_KINDS[it.kind]) return brCanTake(a, it);
  if (game.mode === 'br' && it.kind === 'weapon' && a.weapons[it.w.def.slot] && a.weapons[it.w.def.slot].def.id === it.id) return a.weapons[it.w.def.slot].res < a.weapons[it.w.def.slot].def.res;
  if (it.kind === 'weapon') return !a.weapons[it.w.def.slot];
  if (it.kind === 'nade') return a.nades[it.id] < (game.mode === 'zm' && it.id === 'he' ? 3 : WEAPONS[it.id].max);
  if (it.kind === 'c4') return a.team === 'T';
  return a.team === 'CT' && !a.hasKit;
}
function removeItem(it) { scene.remove(it.mesh); const i = items.indexOf(it); if (i >= 0) items.splice(i, 1); }
function takeItem(a, it) {
  removeItem(it);
  if (BR_KINDS[it.kind]) brTake(a, it);
  else if (it.kind === 'weapon' && a.weapons[it.w.def.slot] && a.weapons[it.w.def.slot].def.id === it.id) { const w = a.weapons[it.w.def.slot]; w.res = Math.min(w.def.res, w.res + it.w.clip + it.w.res); }
  else if (it.kind === 'weapon') { a.weapons[it.w.def.slot] = it.w; if ((a.isBot && it.w.def.slot === 0 && a.slot !== 0) || (a.slot === 2 && (a.isBot || game.mode === 'br'))) switchSlot(a, it.w.def.slot, a.isBot); }
  else if (it.kind === 'nade') { a.nades[it.id]++; syncNades(a); }
  else if (it.kind === 'c4') { giveC4(a); aiOnBecameCarrier(a); }
  else a.hasKit = true;
  const pkMsg = it.kind === 'weapon' && a.weapons[it.w.def.slot] !== it.w ? '補充 ' + it.w.def.name + ' 彈藥' : it.kind === 'c4' ? '你撿起了 C4!前往包點,按 5 拿出並按住左鍵安裝' : '撿起 ' + itemLabel(it);
  if (a === player) {
    Snd.play(it.kind === 'weapon' || it.kind === 'armor' ? 'pickup' : 'pin', { vol: 0.7 }); HUD.showWeapons();
    HUD.hint(pkMsg, it.kind === 'c4' ? 3 : 1.6);
  } else NET.toA(a, { t: 'pk', k: it.kind, s: pkMsg });
}
// E 鍵:替換手上同欄位的武器
function swapPickup(a, it) {
  if (it.kind === 'weapon' && !canTake(a, it)) {
    const slot = it.w.def.slot;
    if (a.weapons[slot]) dropWeapon(a, slot);
    takeItem(a, it); switchSlot(a, slot, a.isBot); return true;
  }
  if (canTake(a, it)) { takeItem(a, it); return true; }
  return false;
}
function updateItems(dt) {
  if (NET.client) return;
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (!it.rest) {
      it.vel.y -= G * dt; const nx = it.pos.x + it.vel.x * dt, nz = it.pos.z + it.vel.z * dt;
      if (boxFree(nx, nz, 0.1, it.pos.y, it.pos.y + 0.2)) { it.pos.x = nx; it.pos.z = nz; } else { it.vel.x *= -0.3; it.vel.z *= -0.3; }
      const gy = groundAt(it.pos.x, it.pos.z, it.pos.y);
      it.pos.y += it.vel.y * dt;
      if (it.pos.y <= gy + 0.03) { it.pos.y = gy + 0.03; it.rest = true; if (nearCam(it.pos, 25)) Snd.play('grenBounce', { pos: it.pos.clone(), vol: 0.5, rate: 0.6, range: 5, curve: 2 }); }
      it.mesh.rotation.y += it.spin * dt;
    } else if (jyHang(it)) { /* 第一章:掛在軍械室牆上的槍 */ }
    else if (it.mesh.userData.gold) { it.mesh.rotation.x = 0; it.mesh.rotation.z = 0; }
    else if (it.kind === 'weapon') { it.mesh.rotation.x = 0; it.mesh.rotation.z = Math.PI / 2; }
    else if (it.kind === 'nade') { it.mesh.rotation.x = Math.PI / 2; }
    it.mesh.position.copy(it.pos); if (it.kind === 'nade' && it.rest) it.mesh.position.y += NADE_LIFT;
    if (BR_KINDS[it.kind] && it.rest) it.mesh.rotation.x = it.mesh.rotation.z = 0;
    for (const a of actors) {
      if (!a.alive || (game.mode === 'zm' && !a.isBot)) continue;   // 屍潮:真人要按住 E 才撿
      if (it.from === a && game.time - it.t < 1.5) continue;
      if (Math.hypot(a.pos.x - it.pos.x, a.pos.z - it.pos.z) > 0.95 || Math.abs(a.pos.y - it.pos.y) > 1.4) continue;
      if (canTake(a, it)) { takeItem(a, it); break; }
      if (a.isBot && a.pickGoal === it && it.kind === 'weapon') { swapPickup(a, it); a.pickGoal = null; break; }
    }
  }
}
function clearRoundObjects() {
  for (const it of items) scene.remove(it.mesh); items.length = 0;
  for (const g of grenades) scene.remove(g.mesh); grenades.length = 0;
  clearSmokes(); if (!isZm()) CINE.clearPools();
  if (bomb.mesh) scene.remove(bomb.mesh); if (bomb.led) bomb.led.visible = false;
  Object.assign(bomb, { state: 'none', carrier: null, item: null, mesh: null, defuser: null, planter: null, site: null, wasPlanted: false });
}

// ======================================================================
//  購買 (CS 1.5 規則:彈藥依口徑購買)
// ======================================================================
function inBuyZone(a) { if (BSPW) return bspInBuy(a); const s = SPAWN[a.team]; return Math.hypot(a.pos.x - s.x, a.pos.z - s.z) < 20; }
function canBuyNow(a) { return game.mode !== 'br' && a.alive && (game.state === 'freeze' || (game.state === 'live' && game.time < game.buyEnd)) && inBuyZone(a); }
function buyAmmo(a, slot, full) {
  const w = a.weapons[slot];
  if (!w || !w.def.mag) return slot === 0 ? '沒有主武器' : '沒有副武器';
  if (w.res >= w.def.res) return w.def.name + ' 彈藥已滿';
  const am = AMMO[w.def.ammo]; let n = 0;
  do { if (a.money < am.price) break; a.money -= am.price; w.res = Math.min(w.def.res, w.res + am.pack); n++; } while (full && w.res < w.def.res);
  if (!n) return '金錢不足';
  return null;
}
function buy(a, id) {
  if (id === 'ammo1' || id === 'ammo2') return buyAmmo(a, id === 'ammo1' ? 0 : 1, true);
  const it = SHOP[id]; if (!it) return '無此物品';
  if (it.disabled) return '這張地圖是白天,不需要夜視鏡';
  if (it.team && it.team !== a.team) return '你的陣營無法購買此物品';
  let price = it.price;
  const W0 = WEAPONS[id], isNade = NADES.includes(id);
  if (id === 'kevlar' && a.armor >= 100) return '護甲已滿';
  if (id === 'kevlarhelm') { if (a.armor >= 100 && a.helmet) return '已擁有護甲與頭盔'; if (a.armor >= 100) price = 350; }
  if (id === 'defuser' && a.hasKit) return '你已經有拆彈器';
  if (isNade && a.nades[id] >= W0.max) return '無法攜帶更多 ' + W0.name;
  if (W0 && !isNade && a.weapons[W0.slot] && a.weapons[W0.slot].def.id === id) return '你已經擁有這把武器';
  if (a.money < price) return '金錢不足';
  a.money -= price;
  if (isNade) { a.nades[id]++; syncNades(a); }
  else if (W0) { if (a.weapons[W0.slot]) dropWeapon(a, W0.slot); giveWeapon(a, id); switchSlot(a, W0.slot, a.isBot); }
  else if (id === 'kevlar') a.armor = 100;
  else if (id === 'kevlarhelm') { a.armor = 100; a.helmet = true; }
  else if (id === 'defuser') a.hasKit = true;
  else if (id === 'nvg') { if (a.nvg) { a.money += price; return '你已經有夜視鏡'; } a.nvg = true; hintA(a, '已購買夜視鏡,按 N 開關', 2); }
  return null;
}
function botBuy(b) {
  const T = b.team === 'T', m = () => b.money, r = Math.random();
  if (!b.weapons[0]) {
    if (m() >= 5750 && r < 0.12) buy(b, 'awp');
    else if (m() >= 6000 && r < 0.16) buy(b, T ? 'g3sg1' : 'sg550');
    else if (m() >= 6750 && r < 0.18) buy(b, 'm249');
    else if (m() >= 4500 && r < 0.32) buy(b, T ? 'sg552' : 'aug');
    else if (m() >= (T ? 2500 : 3100)) buy(b, T ? 'ak47' : 'm4a1');
    else if (m() >= 3400 && r < 0.45) buy(b, 'scout');
    else if (m() >= 2350 && r < 0.55) buy(b, r < 0.5 ? 'm3' : 'ump45');
    else if (m() >= 2000 && r < 0.75) buy(b, T ? 'mac10' : (r < 0.65 ? 'tmp' : 'mp5'));
  }
  if (b.armor < 60) { if (m() >= 1000) buy(b, 'kevlarhelm'); else if (m() >= 650) buy(b, 'kevlar'); }
  if (!b.weapons[0] && m() >= 650 && b.weapons[1] && ['glock', 'usp'].includes(b.weapons[1].def.id)) {
    const r2 = Math.random(); if (r2 < 0.35) buy(b, 'deagle'); else if (r2 < 0.45 && m() >= 1000) buy(b, T ? 'elites' : 'fiveseven'); else if (r2 < 0.55) buy(b, 'p228');
  }
  if (!T && !b.hasKit && m() >= 1500 && Math.random() < 0.55) buy(b, 'defuser');
  if (m() >= 300 && Math.random() < 0.5) buy(b, 'he');
  if (m() >= 200 && Math.random() < 0.35) buy(b, 'flash');
  if (m() >= 300 && Math.random() < 0.25) buy(b, 'smoke');
  for (const s of [0, 1]) if (b.weapons[s] && b.weapons[s].def.mag) { const w = b.weapons[s], am = AMMO[w.def.ammo]; while (w.res < w.def.res && b.money >= am.price + 150) { b.money -= am.price; w.res = Math.min(w.def.res, w.res + am.pack); } }
  const p = b.weapons[0]; if (p && p.def.silencer && Math.random() < 0.35) p.sil = true;
  switchSlot(b, bestSlot(b), true);
}

// ======================================================================
//  回合與經濟
// ======================================================================
function spawnPoints(team) {
  if (BSPW) return bspSpawnPoints(team);
  const s = SPAWN[team], pts = [];
  for (const dz of [-3, 3]) for (const dx of [-8, -4, 0, 4, 8]) pts.push([s.x + dx + rand(-0.5, 0.5), s.z + dz]);
  return shuffle(pts);
}
function startMatch() {
  GPUMEM.due = 3;   // 開局畫幾格之後,釋放上一局 / 上一張地圖的模型與貼圖
  if (ZM.weather) zmClear();
  if (game.mode === 'zm') game.map = zmChOf(game.zmCh).map;   // 屍潮求生:地圖依章節固定
  setWorld(game.map === 'bsp' && game.mode !== 'cs' ? 'bsp' : 'builtin');
  if (!BSPW) loadBuiltinMap(game.map === 'bsp' ? (CUR_MAP || 'dust') : game.map);
  cityDress();
  for (const a of actors) scene.remove(a.model);
  actors = [];
  game.time = 0; game.round = 0; game.score = { CT: 0, T: 0 }; game.lossStreak = { CT: 0, T: 0 };
  if (game.mode === 'br') {
    const pskin = brSetupActors();
    NET.assignAll(); VM.build(player.team, pskin); clearDecals(); brStart(); Snd.startWind(); return;
  }
  brHideWorld();
  if (game.mode === 'zm') { const pskin = zmSetupActors(); NET.assignAll(); VM.build('CT', pskin); clearDecals(); zmStart(); Snd.startWind(); return; }
  if (game.mode === 'war') { const pskin = warSetupActors(); NET.assignAll(); VM.build(player.team, pskin); clearDecals(); warStart(); Snd.startWind(); return; }
  const names = shuffle(BOT_NAMES.slice()), enemy = game.team === 'CT' ? 'T' : 'CT';
  const pskin = game.skin >= 0 ? game.skin : Math.floor(Math.random() * 4);
  player = makeActor(NET.active ? NET.name : '你', game.team, false, pskin); actors.push(player);
  for (let i = 0; i < game.size - 1; i++) actors.push(makeActor(names.pop(), game.team, true, Math.floor(Math.random() * 4)));
  for (let i = 0; i < game.size; i++) actors.push(makeActor(names.pop(), enemy, true, Math.floor(Math.random() * 4)));
  for (const a of actors) { a.skill = DIFF[game.diff]; a.alive = false; }
  if (game.mode === 'cs') for (let i = 0; i < HOSTAGE_SPOTS.length; i++) { const h = makeActor('人質 ' + (i + 1), 'H', false, 0); h.isHostage = true; h.spot = i; actors.push(h); }
  NET.assignAll();
  VM.build(game.team, pskin);
  clearDecals();
  newRound();
  Snd.startWind();
}
function newRound() {
  game.round++;
  clearRoundObjects();
  if (decals.length > 140) clearDecals();
  game.tSite = Math.random() < 0.5 ? 'A' : 'B';
  const sp = { CT: spawnPoints('CT'), T: spawnPoints('T') };
  let ctIdx = Math.floor(Math.random() * 8);
  for (const a of actors) {
    if (a.isHostage) { resetHostage(a); continue; }
    if (!a.alive || game.round === 1) {
      a.weapons = [null, null, null, null, null];
      giveWeapon(a, 'knife'); giveWeapon(a, a.team === 'CT' ? 'usp' : 'glock');
      a.armor = 0; a.helmet = false; a.slot = 1; a.lastSlot = 2; a.nades = { he: 0, flash: 0, smoke: 0 }; a.hasKit = false; a.nvg = false; a.nvgOn = false;
    }
    a.weapons[4] = null; syncNades(a);
    if (game.round === 1) a.money = 800;
    const p = sp[a.team].pop() || [SPAWN[a.team].x + rand(-6, 6), SPAWN[a.team].z];
    a.pos.set(p[0], p[2] || 0, p[1]); a.vel.set(0, 0, 0); a.tp = (a.tp | 0) + 1; a.inp = null;
    a.yaw = p[3] != null ? p[3] + rand(-0.2, 0.2) : a.team === 'CT' ? Math.PI + rand(-0.3, 0.3) : rand(-0.3, 0.3); a.pitch = 0; a.punchP = a.punchY = 0;
    a.hp = 100; a.alive = true; a.crouch = false; a.height = STAND_H; a.eyeH = STAND_EYE; a.onGround = true;
    a.reloading = false; a.zoom = 0; a.rezoomAt = 0; a.nextFire = 0; a.switchEnd = 0; a.silEnd = 0; a.accum = 0; a.deathT = 0; a.sched = []; a.burstQueue = 0;
    a.blindUntil = 0; a.planting = null; a.target = null; a.targetVis = false; a.path = null; a.holdUntil = 0; a.burstLeft = 0; a.curGoal = null; a.pickGoal = null; a.order = null; a.smokeDone = false;
    for (const w of a.weapons) if (w && w.def.mag && w.clip < w.def.mag && w.res > 0) { const n = Math.min(w.def.mag - w.clip, w.res); w.clip += n; w.res -= n; }
    a.model.visible = a !== player; a.model.rotation.set(0, a.yaw, 0); a.model.position.copy(a.pos);
    if (a.isBot) { botBuy(a); if (a.team === 'CT') a.ctSetup = ctIdx++; }
    else { if (a.slot === 3 || a.slot === 4 || !a.weapons[a.slot]) a.slot = bestSlot(a); switchSlot(a, a.slot, true); }
  }
  const carrier = game.mode === 'de' ? pick(actors.filter(a => a.team === 'T')) : null;
  if (carrier) giveC4(carrier);
  if (NET.host) NET.ev({ t: 'rd', rd: game.round, ts: game.tSite, c: carrier ? carrier.nid : -1, sp: actors.map(a => [Math.round(a.pos.x * 100) / 100, Math.round(a.pos.y * 100) / 100, Math.round(a.pos.z * 100) / 100, Math.round(a.yaw * 1000) / 1000, a.alive ? 1 : 0, a.tp | 0]) });
  for (const a of actors) if (a.isBot) botPlan(a);
  VM.set(curW(player).def.id); VM.setSil(!!curW(player).sil);
  game.state = 'freeze';
  game.freezeEnd = game.time + FREEZE_TIME; game.roundEnd = game.freezeEnd + ROUND_TIME; game.buyEnd = game.freezeEnd + BUY_TIME;
  resetSpectator();
  if (carrier === player) HUD.center('第 ' + game.round + ' 回合', '你攜帶著 C4!前往 A 或 B 包點,按 5 拿出炸彈並按住左鍵安裝', FREEZE_TIME + 2, '#9cff7a');
  else if (game.mode === 'cs') HUD.center('第 ' + game.round + ' 回合', player.team === 'CT' ? '人質救援:到上通道找到人質,按 E 帶他們回 CT 重生區' : '人質救援:守住上通道裡的人質,別讓 CT 救走', FREEZE_TIME + 2);
  else HUD.center('第 ' + game.round + ' 回合', '購買時間 — 按 B 開啟購買選單,按 < > 購買子彈', FREEZE_TIME);
  $('deadInfo').classList.add('hide');
}
function checkRoundEnd() {
  if (NET.client || (game.state !== 'live' && game.state !== 'freeze')) return;
  if (game.mode === 'br') { brCheckEnd(); return; }
  if (game.mode === 'war') return;
  if (game.mode === 'zm') { zmCheckEnd(); return; }
  const ct = actors.some(a => a.alive && a.team === 'CT'), tt = actors.some(a => a.alive && a.team === 'T');
  if (bomb.state === 'planted') { if (!ct) endRound('T', '反恐小組全滅', 'elim'); return; }
  if (game.mode === 'cs') {
    const hs = actors.filter(a => a.isHostage), saved = hs.filter(h => h.rescued).length;
    if (saved > 0 && !hs.some(h => h.alive && !h.rescued)) { endRound('CT', `人質已全部獲救 (${saved}/${hs.length})`, 'rescue'); return; }
  }
  if (!ct && !tt) endRound('T', '雙方同歸於盡', 'elim');
  else if (!ct) endRound('T', '反恐小組全滅', 'elim');
  else if (!tt) endRound('CT', '恐怖分子全滅', 'elim');
}
function endRound(winner, reason, kind) {
  if (NET.client || game.state === 'end' || game.state === 'over') return;
  game.state = 'end'; game.endAt = game.time + 5.5;
  const loser = winner === 'CT' ? 'T' : 'CT';
  game.score[winner]++;
  game.lossStreak[winner] = 0; game.lossStreak[loser] = Math.min(5, game.lossStreak[loser] + 1);
  const bonus = kind === 'bomb' || kind === 'defuse' || kind === 'rescue' ? 3500 : 3250;
  for (const a of actors) {
    if (a.team === winner) a.money += bonus;
    else { a.money += Math.min(3400, 1400 + 500 * (game.lossStreak[loser] - 1)); if (a.team === 'T' && bomb.wasPlanted) a.money += 800; }
    a.money = Math.min(MAX_MONEY, a.money);
  }
  if (bomb.defuser) cancelDefuse();
  NET.ev({ t: 'er', w: winner, r: reason, b: bonus });
  const win = winner === player.team;
  HUD.center((winner === 'CT' ? '反恐小組' : '恐怖分子') + ' 獲勝!', reason + (win ? ` — 本回合勝利 +$${bonus}` : ''), 5, winner === 'CT' ? '#8fc3ff' : '#ff9a72');
  announce(winner === 'CT' ? 'Counter-Terrorists win!' : 'Terrorists win!');
  BuyUI.close(); RadioUI.close();
}
function roundLogic() {
  const t = game.time;
  if (game.mode === 'br') { if (game.state === 'end' && t >= game.endAt) brGameOver(); return; }
  if (game.mode === 'war') { if (game.state === 'end' && t >= game.endAt) warGameOver(); return; }
  if (game.mode === 'zm') { if (game.state === 'end' && t >= game.endAt) zmGameOver(); return; }
  if (game.state === 'freeze' && t >= game.freezeEnd) {
    game.state = 'live';
    const caller = pick(actors.filter(a => a.team === player.team && a.alive && a.isBot)) || player;
    radioSay(caller, Math.random() < 0.5 ? 'Go go go!' : "Let's move out!", true, 0);
    HUD.center('', '', 0);
  }
  if (game.state === 'live' && t >= game.roundEnd && bomb.state !== 'planted') { if (game.mode === 'cs') endRound('T', '時間到,人質未被救出', 'time'); else endRound('CT', '時間到,目標已保住', 'time'); }
  if (game.state === 'end' && t >= game.endAt) { if (game.score.CT >= game.wins || game.score.T >= game.wins) gameOver(); else newRound(); }
}
function gameOver() {
  game.state = 'over';
  NET.ev({ t: 'go', sc: [game.score.CT, game.score.T] });
  const w = game.score.CT >= game.wins ? 'CT' : 'T';
  $('overTitle').textContent = w === player.team ? '你的隊伍贏得比賽!' : '你的隊伍輸了比賽';
  $('overTitle').style.color = w === player.team ? '#7fe07f' : '#ff7a6a';
  $('overSub').innerHTML = `比分 <span class="cCT">反恐小組 ${game.score.CT}</span> : <span class="cT">${game.score.T} 恐怖分子</span><br>你的戰績:擊殺 ${player.kills} / 死亡 ${player.deaths}`;
  $('againBtn').disabled = NET.client; $('againBtn').textContent = NET.client ? '等待主機開始下一局…' : NET.host ? '再來一次 (所有人)' : '再來一次';
  $('overMenuBtn').textContent = NET.client ? '離開房間' : '回到主選單'; $('over').classList.remove('hide');
  if (document.pointerLockElement) document.exitPointerLock();
}

// ======================================================================
//  人質 (參考 FreeCS 的 hostage_entity:被 CT 按 E 後跟隨,走/跑視距離而定)
// ======================================================================
function resetHostage(h) {
  const [x, z] = HOSTAGE_SPOTS[h.spot];
  h.pos.set(x, 0, z); h.vel.set(0, 0, 0); h.yaw = rand(0, TAU); h.pitch = 0; h.hp = 100; h.alive = true; h.rescued = false; h.leader = null; h.used = false;
  h.crouch = false; h.height = STAND_H; h.eyeH = STAND_EYE; h.deathT = 0; h.path = null; h.weapons = [null, null, null, null, null]; h.sched = [];
  h.model.visible = true; h.model.rotation.set(0, h.yaw, 0); h.model.position.copy(h.pos);
}
function useHostage(a, h) {
  if (!h.alive || h.rescued || a.team !== 'CT') return;
  if (NET.client) return;
  if (h.leader === a) { h.leader = null; hintA(a, '人質停下等待', 1.2); return; }
  h.leader = a; h.path = null;
  if (!h.used) { h.used = true; addMoney(a, 150); popA(a, '+$150'); }
  if (a === player) { HUD.hint('人質正在跟隨你,帶他到 CT 重生區', 2); speak(pick(["Okay, let's go!", "Let's get out of here!", "I'm coming."]), 1.25); }
  else if (a.netm) hintA(a, '人質正在跟隨你,帶他到 CT 重生區', 2);
  else radioSay(a, "I've got a hostage, heading back.", false, 0.5);
}
function updateHostage(h, dt) {
  const t = game.time, L = h.leader;
  let wx = 0, wz = 0, spd = 0;
  if (L && !L.alive) h.leader = null;
  if (h.leader) {
    const dx = L.pos.x - h.pos.x, dz = L.pos.z - h.pos.z, d = Math.hypot(dx, dz);
    if (d > 45) h.leader = null;
    else if (d > 2.2) {
      if (!h.path || t > h.repath) { h.path = findPath(h.pos.x, h.pos.z, L.pos.x, L.pos.z, h.pos.y); h.pathIdx = 0; h.repath = t + 0.7; }
      const wp = h.path[Math.min(h.pathIdx, h.path.length - 1)], ex = wp.x - h.pos.x, ez = wp.z - h.pos.z, ed = Math.hypot(ex, ez);
      if (ed < 1 && h.pathIdx < h.path.length - 1) h.pathIdx++;
      if (ed > 0.01) { wx = ex / ed; wz = ez / ed; }
      spd = d > 6 ? 5.6 : 2.8;
      h.yaw += clamp(angDiff(h.yaw, yawTo(wx, wz)), -6 * dt, 6 * dt);
    } else h.yaw += clamp(angDiff(h.yaw, yawTo(dx, dz)), -3 * dt, 3 * dt);
  }
  for (const o of actors) {
    if (o === h || !o.alive) continue;
    const dx = h.pos.x - o.pos.x, dz = h.pos.z - o.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.8 && d > 0.001 && Math.abs(h.pos.y - o.pos.y) < 1.5) { wx += dx / d * (0.8 - d) * 2; wz += dz / d * (0.8 - d) * 2; spd = Math.max(spd, 1.5); }
  }
  const k = Math.min(1, dt * 8);
  h.vel.x += (wx * spd - h.vel.x) * k; h.vel.z += (wz * spd - h.vel.z) * k;
  moveActor(h, dt);
  if (h.leader && Math.hypot(h.pos.x - RESCUE.x, h.pos.z - RESCUE.z) < RESCUE.r) {
    const r = h.leader; h.rescued = true; h.alive = false; h.leader = null; h.model.visible = false;
    addMoney(r, 1000); for (const a of actors) if (a.team === 'CT' && a !== r) addMoney(a, 100);
    popA(r, '救出人質 +$1000');
    announce('Hostage has been rescued.');
    const hsMsg = '人質已獲救 (' + actors.filter(a => a.isHostage && a.rescued).length + '/' + HOSTAGE_SPOTS.length + ')';
    HUD.hint(hsMsg, 2); NET.ev({ t: 'hi', s: hsMsg, d: 2 });
    checkRoundEnd();
  }
}
