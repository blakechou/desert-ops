'use strict';
// ======================================================================
//  吃雞模式 (大逃殺):飛機跳傘 → 只有刀開局 → 撿地上裝備 / 擊殺掉落 → 毒圈定時縮小 → 活到最後
//  單人 / 雙排 / 四排:同隊不會互相傷害;倒地後隊友按住 E 救援 (地圖在 island.js)
// ======================================================================
function isEnemy(a, b) {
  if (!a || !b || a === b) return false;
  if (a.drop === 'plane' || b.drop === 'plane') return false;
  return game.mode === 'br' ? a.squad !== b.squad : a.team !== b.team;
}
const BR_R = [290, 170, 100, 56, 26, 8];         // 各階段毒圈半徑
const BR_WAIT = [100, 65, 50, 38, 28];            // 每階段縮圈前的等待秒數
const BR_SHRINK = [60, 45, 34, 26, 20];           // 縮圈時間
const BR_REVIVE = 5, BR_BLEED = 3;                // 救援秒數、倒地每秒流血
const BR_DPS = [1.5, 3, 5, 8, 12];                // 圈外每秒扣血
const BR_KINDS = { armor: 1, med: 1, ammo: 1, adren: 1 };
const BR = {
  plane: null, zone: null, planeMesh: null, zoneMesh: null, nextRing: null, spots: [], res: [], chutes: new Map(),
  winner: null, gasT: 0, mapOpen: false, startT: 0, total: 0, snapN: 0,
};

// ---------------------------------------------------------------------
//  地上裝備:防彈衣 / 醫療包 / 彈藥箱
// ---------------------------------------------------------------------
const BR_LOOT = [
  ['glock', 7], ['usp', 6], ['p228', 4], ['deagle', 3], ['fiveseven', 3], ['elites', 2],
  ['mac10', 3], ['tmp', 3], ['mp5', 4], ['ump45', 3], ['p90', 2],
  ['m3', 4], ['xm1014', 2], ['ak47', 3], ['m4a1', 3], ['sg552', 1.5], ['aug', 1.5], ['scout', 2.5], ['awp', 0.7], ['g3sg1', 0.6], ['sg550', 0.6], ['m249', 0.6],
  ['armor:kev', 7], ['armor:helm', 4], ['med:med', 9], ['ammo:ammo', 12], ['nade:he', 3], ['nade:flash', 2.5], ['nade:smoke', 1.5],
];
const BR_LOOT_SUM = BR_LOOT.reduce((s, x) => s + x[1], 0);
function brPickLoot() { let r = Math.random() * BR_LOOT_SUM; for (const [k, w] of BR_LOOT) { r -= w; if (r <= 0) return k; } return 'glock'; }
const BR_MATS = {};
const BR_GEO = {};   // 戰利品幾何體共用,撿走 / 重開不會累積
function brItemMesh(kind, id) {
  if (!BR_KINDS[kind]) return null;
  if (kind === 'adren') return zxAdrMesh();
  if (!BR_MATS.vest) {
    BR_MATS.vest = std({ color: 0x3d4a2c, roughness: 0.9 }); BR_MATS.helm = std({ color: 0x2f3a26, roughness: 0.6, metalness: 0.2 });
    BR_MATS.med = std({ color: 0xe8e6e0, roughness: 0.5 }); BR_MATS.red = std({ color: 0xc8221c, roughness: 0.6 });
    BR_MATS.ammo = std({ color: 0x4f5a34, roughness: 0.7, metalness: 0.3 }); BR_MATS.brass = std({ color: 0xc89a3a, roughness: 0.35, metalness: 0.8 });
  }
  const g = new THREE.Group(), box = (w, h, d, m, x = 0, y = 0, z = 0) => { const k = w + ',' + h + ',' + d; const o = new THREE.Mesh(BR_GEO[k] || (BR_GEO[k] = new THREE.BoxGeometry(w, h, d)), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  if (kind === 'armor') {
    box(0.5, 0.12, 0.42, BR_MATS.vest, 0, 0.06, 0); box(0.2, 0.06, 0.12, BR_MATS.vest, -0.14, 0.15, -0.14); box(0.2, 0.06, 0.12, BR_MATS.vest, 0.14, 0.15, -0.14);
    if (id === 'helm') { const h = new THREE.Mesh(BR_GEO.helm || (BR_GEO.helm = new THREE.SphereGeometry(0.16, 14, 8, 0, TAU, 0, Math.PI / 2)), BR_MATS.helm); h.position.set(0.32, 0.02, 0.1); h.castShadow = true; g.add(h); }
  } else if (kind === 'med') { box(0.36, 0.16, 0.26, BR_MATS.med, 0, 0.08, 0); box(0.2, 0.012, 0.06, BR_MATS.red, 0, 0.166, 0); box(0.06, 0.012, 0.2, BR_MATS.red, 0, 0.166, 0); }
  else { box(0.34, 0.2, 0.18, BR_MATS.ammo, 0, 0.1, 0); box(0.12, 0.03, 0.05, BR_MATS.brass, 0, 0.215, 0); }
  return g;
}
function brItemLabel(it) { if (it.kind === 'adren') return '腎上腺素 (T 使用)'; if (game.mode === 'zm' && it.kind === 'med') return '急救包'; if (game.mode === 'zm' && it.kind === 'ammo') return '彈藥'; return it.kind === 'armor' ? (it.id === 'helm' ? '防彈衣 + 頭盔' : '防彈衣') : it.kind === 'med' ? '醫療包 (+60 血)' : '彈藥箱'; }
function brCanTake(a, it) {
  if (it.kind === 'adren') return game.mode === 'zm' && a.team === 'CT' && (a.zAdr | 0) < ZX_ADR_MAX;
  if (it.kind === 'armor') return a.armor < 100 || (it.id === 'helm' && !a.helmet);
  if (game.mode === 'zm' && it.kind === 'med') return a.team === 'CT' && (a.zKits | 0) < ZM_KITMAX;
  if (game.mode === 'zm' && it.kind === 'ammo') return a.team === 'CT' && [0, 1].some(s => a.weapons[s] && a.weapons[s].def.mag && a.weapons[s].res < zmFullRes(a.weapons[s], s));
  if (it.kind === 'med') return a.hp < 100;
  if (it.kind === 'ammo') return [0, 1].some(s => a.weapons[s] && a.weapons[s].def.mag && a.weapons[s].res < a.weapons[s].def.res);
  return false;
}
function brTake(a, it) {
  if (it.kind === 'adren') { a.zAdr = (a.zAdr | 0) + 1; return; }
  if (it.kind === 'armor') { a.armor = 100; if (it.id === 'helm') a.helmet = true; }
  else if (game.mode === 'zm' && it.kind === 'med') a.zKits = (a.zKits | 0) + 1;
  else if (game.mode === 'zm' && it.kind === 'ammo') { for (const s of [0, 1]) { const w = a.weapons[s]; if (w && w.def.mag) w.res = Math.min(zmFullRes(w, s), w.res + w.def.mag * (s ? 2 : 3)); } }
  else if (it.kind === 'med') a.hp = Math.min(100, a.hp + 60);
  else for (const s of [0, 1]) { const w = a.weapons[s]; if (w && w.def.mag) w.res = Math.min(w.def.res, w.res + w.def.mag * 2); }
}
function brWeaponItem(id) { const d = WEAPONS[id]; return { def: d, clip: d.mag, res: Math.min(d.res, d.mag * (d.type === 'sniper' ? 1 : 2)), sil: false, burst: false }; }
function brSpawnLoot() {
  for (const [x, y, z] of BR.spots) {
    if (Math.random() > 0.78) continue;
    const k = brPickLoot(), [kind, id] = k.includes(':') ? k.split(':') : ['weapon', k];
    const pos = new V3(x + rand(-0.4, 0.4), y + 0.4, z + rand(-0.4, 0.4));
    const it = spawnItem(kind, id, pos, new V3(0, -1, 0), null, kind === 'weapon' ? brWeaponItem(id) : undefined);
    it.mesh.rotation.y = rand(0, TAU);
  }
}

// ---------------------------------------------------------------------
//  開局:建角色、飛機航線、毒圈
// ---------------------------------------------------------------------
function brSetupActors() {
  const names = shuffle(BOT_NAMES.slice()), n = Math.min(24, game.brN || 16), S = game.brTeam || 1;
  const pskin = game.skin >= 0 ? game.skin : Math.floor(Math.random() * 4);
  // 真人:選同一邊 (藍 / 紅) 的玩家編在同一隊,不足的位置由電腦補上
  const hum = [{ me: 1, team: game.team }];
  if (NET.host) for (const m of NET.members) if (m.ok) hum.push({ m, team: m.team });
  const sq = [];
  for (const h of hum) { let q = S > 1 ? sq.find(q => q.team === h.team && q.list.length < S) : null; if (!q) sq.push(q = { team: h.team, list: [] }); q.list.push(h); }
  while (sq.length * S < n) sq.push({ team: Math.random() < 0.5 ? 'CT' : 'T', list: [] });
  sq.forEach((q, si) => {
    for (let k = 0; k < S; k++) {
      const h = q.list[k]; let a;
      if (h && h.me) a = player = makeActor(NET.active ? NET.name : '你', q.team, false, pskin);
      else { a = makeActor(names.pop() || 'Bot' + si + k, q.team, true, Math.floor(Math.random() * 4)); if (h) a.reservedFor = h.m; }
      a.squad = si; actors.push(a);
    }
  });
  for (const a of actors) { a.skill = DIFF[game.diff]; a.alive = false; }
  return pskin;
}
function brPlanePos(t, out = new V3()) {
  const P = BR.plane, s = clamp((t - P.t0) * P.spd, 0, P.len);
  return out.set(P.ax + P.dx * s, P.alt, P.az + P.dz * s);
}
function brMakePlane(ax, az, bx, bz, alt, spd, t0) {
  const len = Math.hypot(bx - ax, bz - az);
  BR.plane = { ax, az, bx, bz, alt, spd, t0, len, dx: (bx - ax) / len, dz: (bz - az) / len, yaw: Math.atan2(-(bx - ax), -(bz - az)) };
  if (!BR.planeMesh) {
    const g = LOOK.plane();
    BR.planeMesh = g; scene.add(g);
  }
  BR.planeMesh.visible = true; BR.planeMesh.rotation.set(0, BR.plane.yaw, 0);
}
function brZoneInit(t) {
  BR.zone = { ph: 0, st: 'wait', cx: 0, cz: 0, r: BR_R[0], fcx: 0, fcz: 0, fr: BR_R[0], ncx: 0, ncz: 0, nr: BR_R[1], t1: t + BR_WAIT[0] };
  brZoneNext(BR.zone);
}
function brZoneNext(z) {
  const nr = BR_R[z.ph + 1], lim = Math.max(0, z.r - nr), lim2 = Math.max(20, 185 - nr * 0.75);
  let x, y, k = 0;
  do { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * lim; x = z.cx + Math.cos(a) * d; y = z.cz + Math.sin(a) * d; } while ((Math.abs(x) > lim2 || Math.abs(y) > lim2) && ++k < 40);
  z.ncx = clamp(x, -lim2, lim2); z.ncz = clamp(y, -lim2, lim2); z.nr = nr;
}
function brZoneTick(t) {
  const z = BR.zone; if (!z || z.st === 'done') return;
  if (z.st === 'wait' && t >= z.t1) { z.st = 'shrink'; z.fcx = z.cx; z.fcz = z.cz; z.fr = z.r; z.t0 = t; z.t1 = t + BR_SHRINK[z.ph]; announceBR('毒圈開始縮小!'); }
  if (z.st === 'shrink') {
    const k = clamp((t - z.t0) / (z.t1 - z.t0), 0, 1);
    z.cx = z.fcx + (z.ncx - z.fcx) * k; z.cz = z.fcz + (z.ncz - z.fcz) * k; z.r = z.fr + (z.nr - z.fr) * k;
    if (k >= 1) {
      z.ph++;
      if (z.ph >= BR_WAIT.length) { z.st = 'done'; z.t1 = t + 9999; }
      else { z.st = 'wait'; z.t1 = t + BR_WAIT[z.ph]; brZoneNext(z); announceBR('下一個安全區已標示 — ' + BR_WAIT[z.ph] + ' 秒後縮圈'); }
    }
  }
  game.roundEnd = z.t1;
}
function announceBR(s) { if (!NET.client) { HUD.hint(s, 3); NET.ev({ t: 'hi', s, d: 3 }); } }
function brStart() {
  game.round = 1;
  clearRoundObjects(); if (decals.length > 140) clearDecals();
  for (const c of BR.chutes.values()) c.visible = false;
  brSpawnLoot();
  const t = game.time, ang = Math.random() * TAU, off = rand(-70, 70), dx = Math.cos(ang), dz = Math.sin(ang);
  const ax = -dx * 250 - dz * off, az = -dz * 250 + dx * off, bx = dx * 250 - dz * off, bz = dz * 250 + dx * off;
  brMakePlane(ax, az, bx, bz, 110, 24, t + 1);
  brZoneInit(t);
  BR.winner = null; BR.startT = t; BR.total = actors.filter(a => !a.isHostage).length; BR.gasT = 0;
  const pp = brPlanePos(t);
  for (const a of actors) {
    a.weapons = [null, null, null, null, null]; giveWeapon(a, 'knife'); a.slot = 2; a.lastSlot = 2;
    a.armor = 0; a.helmet = false; a.nades = { he: 0, flash: 0, smoke: 0 }; a.hasKit = false; a.nvg = false; a.nvgOn = false; a.money = 0; syncNades(a);
    a.kills = 0; a.deaths = 0; a.brPlace = 0; a.downed = false; a.reviving = null; a.revivedBy = null; a.downBy = null; a.reviveWant = false; a.brFollow = null; a.brLand = null;
    a.pos.copy(pp); a.vel.set(0, 0, 0); a.tp = (a.tp | 0) + 1; a.inp = null; a.yaw = BR.plane.yaw; a.pitch = -0.25; a.punchP = a.punchY = 0;
    a.hp = 100; a.alive = true; a.crouch = false; a.height = STAND_H; a.eyeH = STAND_EYE; a.onGround = false; a.drop = 'plane';
    a.reloading = false; a.zoom = 0; a.nextFire = 0; a.switchEnd = 0; a.silEnd = 0; a.accum = 0; a.deathT = 0; a.sched = []; a.burstQueue = 0;
    a.blindUntil = 0; a.planting = null; a.target = null; a.targetVis = false; a.path = null; a.goals = []; a.holdUntil = 0; a.curGoal = null; a.pickGoal = null; a.order = null;
    a.model.visible = false; a.model.position.copy(a.pos);
  }
  BR.wiping = null;
  vehSpawnAll(); barrelSpawnAll();
  for (const a of actors) if (a.isBot) brBotPlanJump(a);
  switchSlot(player, 2, true);
  if (NET.host) NET.ev({ t: 'rd', rd: 1, ts: 'A', c: -1, sp: actors.map(a => [r2n(a.pos.x), r2n(a.pos.y), r2n(a.pos.z), r2n(a.yaw), 1, a.tp | 0]), br: brNetStart() });
  VM.set('knife'); VM.setSil(false);
  game.state = 'live'; game.freezeEnd = t; game.buyEnd = t; game.roundEnd = BR.zone.t1;
  resetSpectator();
  HUD.center('吃雞模式', '按 空白鍵 從飛機跳傘 · 落地後撿武器,待在安全區內,活到最後!', 6, '#9fe8b0');
  $('deadInfo').classList.add('hide');
}
const r2n = v => Math.round(v * 100) / 100;
function brNetStart() { const P = BR.plane; return { pl: [r2n(P.ax), r2n(P.az), r2n(P.bx), r2n(P.bz), P.alt, P.spd, P.t0], z: brZoneNet(), bt: game.brTeam || 1, bb: barrelNetState() }; }
function brZoneNet() { const z = BR.zone; return z ? [z.ph, z.st, r2n(z.cx), r2n(z.cz), r2n(z.r), r2n(z.ncx), r2n(z.ncz), r2n(z.nr), Math.round(z.t1 * 100) / 100] : null; }
function brZoneFromNet(a) {
  if (!a) return; const z = BR.zone || (BR.zone = {});
  [z.ph, z.st, z.cx, z.cz, z.r, z.ncx, z.ncz, z.nr, z.t1] = a; game.roundEnd = z.t1;
}
// 客戶端:收到開局 / 中途加入
function brClientStart(br, myDrop) {
  if (!br) return;
  const [ax, az, bx, bz, alt, spd, t0] = br.pl; brMakePlane(ax, az, bx, bz, alt, spd, t0); brZoneFromNet(br.z);
  BR.winner = null; BR.total = actors.filter(a => !a.isHostage).length; game.brTeam = br.bt || 1; vehClear(); barrelSpawnAll(); barrelApplyState(br.bb);
  for (const a of actors) { a.downed = false; a.revFlag = 0; }
  if (myDrop !== undefined) player.drop = myDrop || null;
  if (player.drop === 'plane') { player.pos.copy(brPlanePos(game.time)); player.model.visible = false; }
}

// ---------------------------------------------------------------------
//  空中:飛機 → 自由落體 → 開傘 → 落地
// ---------------------------------------------------------------------
function brJump(a) {
  if (a.drop !== 'plane') return;
  const P = BR.plane, s = (game.time - P.t0) * P.spd;
  if (s < 40) { if (a === player) HUD.hint('飛機還在地圖外,再等一下', 1); return; }
  a.drop = 'fall'; a.dropT = game.time;
  a.pos.copy(brPlanePos(game.time)).add(new V3(0, -3, 0));
  a.vel.set(P.dx * 8, -2, P.dz * 8);
  if (a === player) { Snd.play('jump', { vol: 0.5 }); HUD.hint('自由落體中 — W 加速前進 · 空白鍵開傘 (離地 40 m 自動開傘)', 3); }
}
function brAir(a, dt, mx, mz, open) {
  const gy = groundAt(a.pos.x, a.pos.z, a.pos.y), h = a.pos.y - gy;
  if (a.drop === 'fall') {
    a.vel.y = Math.max(a.vel.y - 18 * dt, -32);
    const k = Math.min(1, dt * 1.6); a.vel.x += (mx * 17 - a.vel.x) * k; a.vel.z += (mz * 17 - a.vel.z) * k;
    if (h < 40 || (open && game.time - a.dropT > 0.8)) { a.drop = 'chute'; if (nearCam(a.pos, 40)) Snd.play('pin', { pos: a.pos.clone(), vol: 0.8, range: 20 }); }
  } else if (a.drop === 'chute') {
    a.vel.y += (-5.2 - a.vel.y) * Math.min(1, dt * 2.5);
    const k = Math.min(1, dt * 2); a.vel.x += (mx * 7.5 - a.vel.x) * k; a.vel.z += (mz * 7.5 - a.vel.z) * k;
  }
  a.vel.y += G * dt;               // moveActor 會再減掉重力
  moveActor(a, dt);
  if (a.onGround) {
    a.drop = null; a.vel.x *= 0.3; a.vel.z *= 0.3; a.pitch = 0;
    a.model.visible = a !== player && specHidden !== a; a.model.rotation.set(0, a.yaw, 0);
    if (a === player) HUD.hint('已落地!快找武器', 2);
    else if (a.isBot) { a.path = null; a.curGoal = null; a.goals = []; a.holdUntil = 0; }
  }
}
function brPlayerAir(p, dt) {
  let fw = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), st = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  if (TOUCH.mx || TOUCH.my) { fw = -TOUCH.my; st = TOUCH.mx; }
  const jumpEdge = keys.Space && !BR.spaceHeld; BR.spaceHeld = !!keys.Space;
  if (p.drop === 'plane') { if (jumpEdge || eEdge) brJump(p); return; }
  const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
  let wx = -sy * fw + cy * st, wz = -cy * fw - sy * st; const wl = Math.hypot(wx, wz); if (wl > 1) { wx /= wl; wz /= wl; }
  brAir(p, dt, wx, wz, jumpEdge);
}
// 電腦:決定在哪裡跳、往哪裡飄
function brBotPlanJump(b) {
  const P = BR.plane, cand = [];
  // 隊上有真人:跟著真人跳;全是電腦:跟隊長 (隊上第一個電腦) 跳同一個地方
  const hu = actors.find(o => o.squad === b.squad && !o.isBot && !o.isHostage);
  if (hu) { b.brFollow = hu; b.brJumpT = Infinity; b.brLand = null; return; }
  const ld = actors.find(o => o.squad === b.squad && o.isBot && o.brLand && o !== b);
  if (ld) { b.brLand = [ld.brLand[0] + rand(-9, 9), ld.brLand[1] + rand(-9, 9)]; b.brJumpT = ld.brJumpT + rand(-0.4, 0.6); return; }
  for (const s of BR.spots) {
    const rx = s[0] - P.ax, rz = s[2] - P.az, along = rx * P.dx + rz * P.dz, perp = Math.abs(rx * P.dz - rz * P.dx);
    if (along > 60 && along < P.len - 60 && perp < 150) cand.push([s, along]);
  }
  const taken = actors.filter(o => o !== b && o.squad !== b.squad && o.brLand && o.drop).map(o => o.brLand);
  const free = cand.filter(([c]) => taken.every(t => Math.hypot(t[0] - c[0], t[1] - c[2]) > 35));
  const [s, along] = free.length ? pick(free) : cand.length ? pick(cand) : [[rand(-80, 80), 0, rand(-80, 80)], P.len / 2];
  b.brLand = [s[0] + rand(-6, 6), s[2] + rand(-6, 6)];
  b.brJumpT = P.t0 + clamp(along - rand(15, 45), 45, P.len - 55) / P.spd;
}
function brBotAir(b, dt) {
  const f = b.brFollow;
  if (f) {
    if (b.drop === 'plane') { if (f.drop !== 'plane' && b.brJumpT === Infinity) b.brJumpT = game.time + rand(0.3, 1.3); }
    else if (f.alive) b.brLand = [f.pos.x + (b.nid % 3 - 1) * 5, f.pos.z + ((b.nid >> 1) % 2 ? 5 : -5)];
    if (!b.brLand) b.brLand = [b.pos.x, b.pos.z];
  }
  if (b.drop === 'plane') { if (game.time >= b.brJumpT) brJump(b); return; }
  const dx = b.brLand[0] - b.pos.x, dz = b.brLand[1] - b.pos.z, d = Math.hypot(dx, dz), k = d > 4 ? 1 : d / 4;
  b.yaw += clamp(angDiff(b.yaw, yawTo(dx, dz)), -3 * dt, 3 * dt);
  brAir(b, dt, d > 0.1 ? dx / d * k : 0, d > 0.1 ? dz / d * k : 0, b.drop === 'fall' && d < 25 && b.pos.y < 75);
}

// ---------------------------------------------------------------------
//  每格:飛機、毒圈、圈外傷害、降落傘外觀
// ---------------------------------------------------------------------
const _bv = new V3();
function brTick(dt) {
  if (!BR.plane) return;
  const t = game.time, P = BR.plane, s = (t - P.t0) * P.spd;
  if (BR.planeMesh) {
    BR.planeMesh.visible = s < P.len;
    if (BR.planeMesh.visible) { BR.planeMesh.position.copy(brPlanePos(t)); BR.planeMesh.children.forEach(o => { if (o.userData.prop) o.rotation.z += dt * 40; }); }
  }
  if (!NET.client && inGame()) {
    brZoneTick(t);
    // 時間到強制跳傘
    if (s > P.len - 50) for (const a of actors) if (a.alive && a.drop === 'plane' && (!a.isRemote)) brJump(a);
    for (const a of actors) if (a.alive && a.drop === 'plane') a.pos.copy(brPlanePos(t));
    // 圈外傷害
    BR.gasT -= dt;
    if (BR.gasT <= 0 && BR.zone) {
      BR.gasT = 1; const z = BR.zone, dps = BR_DPS[Math.min(z.ph, BR_DPS.length - 1)];
      for (const a of actors) if (a.alive && !a.isHostage && a.drop !== 'plane' && Math.hypot(a.pos.x - z.cx, a.pos.z - z.cz) > z.r) applyDamage(a, null, dps, 'chest', 'gas', 1, null, true);
      for (const a of actors) if (a.alive && a.downed && !a.revivedBy) applyDamage(a, null, BR_BLEED, 'chest', 'bleed', 1, null, true);
    }
    brReviveTick();
  } else if (NET.client && player.drop === 'plane') {
    player.pos.copy(brPlanePos(t));
    if (s > P.len - 50) brJump(player);
  }
  brVisuals(dt);
}
function brChute(a) {
  let c = BR.chutes.get(a);
  if (!c) {
    const g = new THREE.Group();
    const cv = makeCanvas(64, 8), cg = cv.getContext('2d'); for (let i = 0; i < 8; i++) { cg.fillStyle = i % 2 ? '#e8e2d0' : '#d2462e'; cg.fillRect(i * 8, 0, 8, 8); }
    const mat = new THREE.MeshStandardMaterial({ map: canvasTex(cv, { srgb: true }), side: THREE.DoubleSide, roughness: 0.8 });
    const can = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 6, 0, TAU, 0, Math.PI * 0.42), mat); can.scale.set(2.8, 1.3, 2.2); can.position.y = 5.2; can.castShadow = true; g.add(can);
    const lm = new THREE.LineBasicMaterial({ color: 0x333333 }), pts = [];
    for (let i = 0; i < 8; i++) { const an = i / 8 * TAU; pts.push(new V3(0, 1.6, 0), new V3(Math.cos(an) * 2.6, 5.4, Math.sin(an) * 2.0)); }
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), lm));
    c = g; BR.chutes.set(a, c); scene.add(c);
  }
  return c;
}
function brVisuals(dt) {
  for (const a of actors) {
    const c = BR.chutes.get(a);
    const was = a._dr; a._dr = a.alive ? a.drop : null;
    if (was && !a._dr && a.alive) a.model.visible = a !== player && specHidden !== a;
    if (!a.alive || !a.drop || a.drop === 'plane') { if (c) c.visible = false; if (a.drop === 'plane' && a.model.visible) a.model.visible = false; continue; }
    a.model.visible = true;
    if (a.drop === 'chute') { const ch = brChute(a); ch.visible = true; ch.position.copy(a.pos); ch.rotation.y = a.yaw; }
    else if (c) c.visible = false;
  }
  // 毒圈牆
  const z = BR.zone; if (!z) return;
  if (!BR.zoneMesh) {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 128, 1, true); geo.translate(0, 0.5, 0);
    BR.zoneMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x4f7dff, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    BR.zoneMesh.renderOrder = 5; scene.add(BR.zoneMesh);
    const pts = []; for (let i = 0; i <= 128; i++) { const an = i / 128 * TAU; pts.push(new V3(Math.cos(an), 0, Math.sin(an))); }
    BR.nextRing = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, fog: false }));
    scene.add(BR.nextRing);
  }
  BR.zoneMesh.visible = true; BR.zoneMesh.position.set(z.cx, -5, z.cz); BR.zoneMesh.scale.set(Math.max(0.1, z.r), 180, Math.max(0.1, z.r));
  BR.nextRing.visible = z.st === 'wait'; BR.nextRing.position.set(z.ncx, 0.35, z.ncz); BR.nextRing.scale.set(Math.max(0.1, z.nr), 1, Math.max(0.1, z.nr));
  // 圈外畫面變色
  const v = player.alive ? player : null, out = v && !v.drop && Math.hypot(v.pos.x - z.cx, v.pos.z - z.cz) > z.r;
  $('gasTint').style.opacity = out ? 0.55 + Math.sin(game.time * 4) * 0.08 : 0;
}
function brHideWorld() {
  const tb = $('tBuy'); if (tb) tb.textContent = '購買';
  if (BR.planeMesh) BR.planeMesh.visible = false; if (BR.zoneMesh) BR.zoneMesh.visible = false; if (BR.nextRing) BR.nextRing.visible = false;
  for (const c of BR.chutes.values()) c.visible = false;
  for (const a of actors) if (a._tag) a._tag.visible = false;
  vehClear(); barrelClear(); if (typeof warHide === 'function') warHide();
  BR.plane = null; BR.zone = null; $('gasTint').style.opacity = 0; $('brInfo').classList.add('hide'); brShowMap(false);
}
// 攝影機:飛機上 / 跳傘時用第三人稱
function brCamera(p, dt) {
  if (p.alive && p.veh) return vehCamera(p);
  if (!p.alive || !p.drop) return false;
  if (camera.fov !== 74) { camera.fov = 74; camera.updateProjectionMatrix(); setPSScale(); }
  const f = fwd(p.yaw, p.pitch);
  if (p.drop === 'plane') { const c = brPlanePos(game.time, _bv); camera.position.copy(c).addScaledVector(f, -30).add(new V3(0, 6, 0)); }
  else { camera.position.set(p.pos.x, p.pos.y + 1.2, p.pos.z).addScaledVector(f, -6).add(new V3(0, 1.5, 0)); }
  camera.rotation.set(p.pitch, p.yaw, 0);
  return true;
}

// ---------------------------------------------------------------------
//  電腦:搜刮、跑毒、拿刀時的取捨
// ---------------------------------------------------------------------
function brSafe() {
  const z = BR.zone; if (!z) return { x: 0, z: 0, r: 999 };
  if (z.st === 'wait' && z.t1 - game.time < 30) return { x: z.ncx, z: z.ncz, r: z.nr };
  if (z.st === 'shrink') return { x: z.ncx, z: z.ncz, r: z.nr };
  return { x: z.cx, z: z.cz, r: z.r };
}
function brHasGun(a) { return !!(a.weapons[0] || a.weapons[1]) && [0, 1].some(s => a.weapons[s] && (a.weapons[s].clip + a.weapons[s].res) > 0); }
// 吃雞模式中電腦主動交戰的距離 (地圖空曠,太遠就開火會讓整局一分鐘就結束)
function brEngage(b) {
  const w = b.weapons[0] || b.weapons[1], t = w ? w.def.type : 'knife', late = BR.zone ? BR.zone.ph : 0;
  const base = t === 'sniper' ? 70 : t === 'rifle' || t === 'mg' ? 42 : t === 'shotgun' ? 18 : 28;
  return base * (b.alertUntil > game.time ? 1.4 : 1) + late * 4;
}
// 交戰中但人在毒圈外 / 圈邊:一邊開火一邊沿路徑跑進安全區
function brFleeDir(b) {
  const z = BR.zone; if (!z) return null;
  const S = brSafe(), dz = Math.hypot(b.pos.x - z.cx, b.pos.z - z.cz), ds = Math.hypot(b.pos.x - S.x, b.pos.z - S.z);
  if (dz < z.r - 4 && !(z.st === 'shrink' && ds > S.r * 0.9)) return null;
  if (!b.path || !(b.curGoal && b.curGoal.zone)) { const a = Math.random() * TAU, rr = Math.random() * S.r * 0.4; b.curGoal = { p: [S.x + Math.cos(a) * rr, S.z + Math.sin(a) * rr], zone: true }; setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]); }
  let n = b.path && b.path[b.pathIdx];
  while (n && Math.hypot(n.x - b.pos.x, n.z - b.pos.z) < 1.2 && b.pathIdx < b.path.length - 1) n = b.path[++b.pathIdx];
  const tx = n ? n.x : S.x, tz = n ? n.z : S.z, d = Math.hypot(tx - b.pos.x, tz - b.pos.z) || 1;
  return [(tx - b.pos.x) / d, (tz - b.pos.z) / d];
}
function brNearestItem(b, ok, maxD) {
  let best = null, bd = maxD;
  for (const it of items) { if (!ok(it)) continue; const d = Math.hypot(it.pos.x - b.pos.x, it.pos.z - b.pos.z) + Math.abs(it.pos.y - b.pos.y) * 2; if (d < bd && !actors.some(o => o !== b && o.isBot && o.pickGoal === it)) { bd = d; best = it; } }
  return best;
}
function brNextGoal(b) {
  const S = brSafe(), dz = Math.hypot(b.pos.x - S.x, b.pos.z - S.z);
  let g = (game.brTeam || 1) > 1 ? brSquadGoal(b) : null;
  if (g) {}
  else if (dz > S.r * 0.85) { const a = Math.random() * TAU, rr = Math.random() * S.r * 0.5; g = { p: [S.x + Math.cos(a) * rr, S.z + Math.sin(a) * rr], zone: true }; }
  else {
    const inS = it => Math.hypot(it.pos.x - S.x, it.pos.z - S.z) < S.r * 0.95 && canTake(b, it);
    let it = null;
    if (!brHasGun(b)) it = brNearestItem(b, x => x.kind === 'weapon' && inS(x), 80);
    if (!it && !b.weapons[0]) it = brNearestItem(b, x => x.kind === 'weapon' && x.w.def.slot === 0 && inS(x), 55);
    if (!it && b.armor < 50) it = brNearestItem(b, x => x.kind === 'armor' && inS(x), 40);
    if (!it && b.hp < 75) it = brNearestItem(b, x => x.kind === 'med' && inS(x), 45);
    if (!it) it = brNearestItem(b, x => (x.kind === 'ammo' || x.kind === 'nade') && inS(x), 25);
    if (it) { b.pickGoal = it; g = { p: [it.pos.x, it.pos.z, topGround(it.pos.x, it.pos.z) <= it.pos.y + 0.2 ? it.pos.y - 0.4 : undefined], loot: it }; }
    else {
      const spots = BR.spots.filter(s => Math.hypot(s[0] - S.x, s[2] - S.z) < S.r * 0.8 && Math.hypot(s[0] - b.pos.x, s[2] - b.pos.z) < 70);
      const s = spots.length ? pick(spots) : [S.x + rand(-S.r * 0.4, S.r * 0.4), 0, S.z + rand(-S.r * 0.4, S.r * 0.4)];
      g = { p: [s[0], s[2]], hold: Math.random() < 0.5 ? rand(3, 9) : 0, face: [S.x + rand(-20, 20), S.z + rand(-20, 20)] };
    }
  }
  b.curGoal = g; setBotGoal(b, g.p[0], g.p[1], g.p[2] != null ? Math.max(0, g.p[2]) : undefined);
}
function brThink(b) {
  const t = game.time; if (t < (b.brChkT || 0)) return; b.brChkT = t + 1.5;
  if (b.veh || (b.curGoal && b.curGoal.board)) return;
  const S = brSafe(), out = Math.hypot(b.pos.x - S.x, b.pos.z - S.z) > S.r * 0.9;
  const g = b.curGoal;
  if ((game.brTeam || 1) > 1 && !(g && (g.revive || g.zone)) && !b.targetVis) { const sg = brSquadGoal(b); if (sg && (sg.revive || !(g && g.follow))) { b.curGoal = sg; b.pickGoal = null; b.holdUntil = 0; setBotGoal(b, sg.p[0], sg.p[1]); return; } }
  if (g && g.follow && Math.hypot(g.follow.pos.x - g.p[0], g.follow.pos.z - g.p[1]) > 12) { b.path = null; b.curGoal = null; return; }
  if ((out && !(g && g.zone)) || (g && g.loot && !items.includes(g.loot))) { b.path = null; b.curGoal = null; b.goals = []; b.holdUntil = 0; b.pickGoal = null; }
}

// ---------------------------------------------------------------------
//  淘汰、名次、結束
// ---------------------------------------------------------------------
function brAliveCount() { return actors.filter(a => a.alive && !a.isHostage).length; }
function brSquadsLeft() { const s = new Set(); for (const a of actors) if (a.alive && !a.isHostage) s.add(a.squad); return s.size; }
function brOnKill(v, k) {
  if (v.veh) vehExit(v);
  BR.lastDead = v; v.downed = false; brStopRevive(v); v.revivedBy = null;
  const c = BR.chutes.get(v); if (c) c.visible = false;
  v.drop = null;
  if (BR.wiping === v.squad) return;
  const solo = (game.brTeam || 1) === 1;
  if (!actors.some(o => o.squad === v.squad && o.alive && !o.downed)) {
    // 整隊出局:還倒在地上的隊友一起淘汰
    BR.wiping = v.squad;
    for (const o of actors) if (o.squad === v.squad && o.alive && o.downed) killActor(o, o.downBy || k, o.downW || 'bleed');
    BR.wiping = null;
    const place = brSquadsLeft() + 1;
    for (const o of actors) if (o.squad === v.squad && !o.isHostage) {
      o.brPlace = place;
      const sub = solo ? '你被淘汰了 · 擊殺 ' + o.kills : '你的隊伍被淘汰了 · 擊殺 ' + o.kills;
      if (o === player) HUD.center('第 ' + place + ' 名', sub + ' · 點左鍵切換觀戰對象', 5, '#ff9a72');
      else if (o.netm) NET.toA(o, { t: 'hi', s: `第 ${place} 名 — ${sub}`, d: 5 });
    }
  } else if (v === player) HUD.center('你陣亡了', '隊友還在奮戰 · 點左鍵切換觀戰隊友', 4, '#ff9a72');
  else if (v.netm) NET.toA(v, { t: 'hi', s: '你陣亡了 — 隊友還在奮戰,觀戰中', d: 4 });
}
function brCheckEnd() {
  if (NET.client || game.state !== 'live' || BR.wiping != null) return;
  const sqs = new Set(actors.filter(a => a.alive && !a.isHostage).map(a => a.squad));
  if (sqs.size <= 1) {
    const s = sqs.size ? [...sqs][0] : BR.lastDead ? BR.lastDead.squad : -1;
    brFinish(actors.find(a => a.squad === s && a.alive) || actors.find(a => a.squad === s) || null);
  }
}
function brFinish(w) {
  game.state = 'end'; game.endAt = game.time + 6; BR.winner = w;
  if (w) for (const a of actors) if (a.squad === w.squad) a.brPlace = 1;
  NET.ev({ t: 'bre', w: w ? w.nid : -1, pl: actors.map(a => a.brPlace | 0) });
  brShowWinner(w);
}
function brShowWinner(w) {
  const won = w && w.squad === player.squad, solo = (game.brTeam || 1) === 1;
  if (won) { HUD.center('大吉大利,今晚吃雞!', (solo ? '你是最後的倖存者' : '你的隊伍是最後的倖存者') + ' · 擊殺 ' + player.kills, 6, '#ffd36a'); Snd.play('roundWin', { vol: 0.8 }); }
  else HUD.center((w ? (solo ? w.name : w.name + ' 的隊伍') : '沒有人') + ' 吃到雞了!', player.brPlace ? '你的名次:第 ' + player.brPlace + ' 名' : '', 6, '#9fe8b0');
  announce(won ? 'You win!' : 'Round over.');
}
function brGameOver() {
  game.state = 'over'; NET.ev({ t: 'bgo' });
  const me = player, nsq = new Set(actors.filter(a => !a.isHostage).map(a => a.squad)).size, place = me.brPlace || (me.alive ? 1 : nsq), win = place === 1;
  $('overTitle').textContent = win ? '大吉大利,今晚吃雞!' : '第 ' + place + ' 名';
  $('overTitle').style.color = win ? '#ffd36a' : '#ff9a72';
  const top = actors.filter(a => !a.isHostage).sort((a, b) => (a.brPlace || 99) - (b.brPlace || 99) || b.kills - a.kills).slice(0, 5);
  $('overSub').innerHTML = `你的戰績:擊殺 ${me.kills} · 名次 ${place} / ${nsq}${(game.brTeam || 1) > 1 ? ' 隊' : ''}<br><span style="font-size:14px;color:#bbb">${top.map(a => `#${a.brPlace || '?'} ${esc(a.name)} (${a.kills} 殺)`).join(' · ')}</span>`;
  $('againBtn').disabled = NET.client; $('againBtn').textContent = NET.client ? '等待主機開始下一局…' : NET.host ? '再來一次 (所有人)' : '再來一次';
  $('overMenuBtn').textContent = NET.client ? '離開房間' : '回到主選單'; $('over').classList.remove('hide');
  if (document.pointerLockElement) document.exitPointerLock();
}

// ---------------------------------------------------------------------
//  HUD:狀態列、大地圖、雷達上的毒圈
// ---------------------------------------------------------------------
function fmtT(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function brHUD() {
  const el = $('brInfo');
  if (game.mode !== 'br' || !inGame() || !BR.zone) { el.classList.add('hide'); return; }
  el.classList.remove('hide');
  const tb = $('tBuy'); if (tb && tb.textContent !== '地圖') tb.textContent = '地圖';
  const z = BR.zone, t = game.time, alive = brAliveCount(), p = player;
  let zs = z.st === 'wait' ? `毒圈 <b>${fmtT(z.t1 - t)}</b> 後縮小` : z.st === 'shrink' ? `<b class="warn">毒圈縮小中 ${fmtT(z.t1 - t)}</b>` : '<b class="warn">最終圈</b>';
  let extra = '';
  if (p.alive && p.drop === 'plane') extra = '<div class="sub2">按 <b>空白鍵</b> 跳傘 (觸控:跳)</div>';
  else if (p.alive && !p.drop) {
    const S = brSafe(), d = Math.hypot(p.pos.x - S.x, p.pos.z - S.z) - S.r;
    const outNow = Math.hypot(p.pos.x - z.cx, p.pos.z - z.cz) > z.r;
    if (outNow) extra = `<div class="sub2 warn">⚠ 你在毒圈外!往安全區移動 (${Math.round(Math.max(0, d))} m) · 按 M 看地圖</div>`;
    else if (d > 0) extra = `<div class="sub2">離下一個安全區 ${Math.round(d)} m</div>`;
  }
  if (p.alive && p.downed) extra = `<div class="sub2 warn">你倒地了!流血中 ${Math.max(0, Math.ceil(p.hp))} — ${p.revivedBy || actors.some(o => o !== p && o.squad === p.squad && o.revFlag && Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z) < 2.5) ? '隊友正在救你…' : '爬向隊友等待救援'}</div>`;
  else if (p.alive && (p.reviving || p.revFlag)) { const t0 = p.reviving ? p.reviving.t0 : p.revFlag; extra = `<div class="sub2">救援中… <b>${Math.min(100, Math.floor((t - t0) / BR_REVIVE * 100))}%</b> (持續按住 E)</div>`; }
  else if (p.alive && !p.drop) { const c = brReviveCand(p); if (c) extra = `<div class="sub2">按住 <b>E</b> 救起 ${esc(c.name)}</div>` + extra; }
  const S2 = game.brTeam || 1, sqs = brSquadsLeft();
  let mates = '';
  if (S2 > 1) mates = '<div class="mates">' + actors.filter(a => a.squad === p.squad && a !== p).map(a => {
    const st = !a.alive ? 'dead' : a.downed ? 'down' : '', hp = a.alive ? Math.max(0, Math.round(a.hp)) : 0;
    return `<span class="${st}"><i style="background:${brMateCol(a)}"></i>${esc(a.name)} <em><u style="width:${hp}%"></u></em>${a.downed && a.alive ? ' 倒地' : !a.alive ? ' 陣亡' : ''}</span>`;
  }).join('') + '</div>';
  if (p.alive && p.veh) { const v = p.veh; extra = `<div class="sub2">${p.seat === 0 ? '駕駛' : '乘客'} · 車速 <b>${Math.round(Math.abs(v.spd) * 3.6)}</b> km/h · 車況 <b${v.hp < 35 ? ' class="warn"' : ''}>${Math.max(0, Math.ceil(v.hp))}%</b> · F 下車</div>` + (extra.includes('毒圈外') ? extra : ''); }
  else if (p.alive && !p.drop && !p.downed && vehNear(p)) extra = '<div class="sub2">按 <b>F</b> 上車 (觸控:上車)</div>' + extra;
  const tc = $('tCar'); if (tc) { const on = !!(p.alive && !p.downed && !p.drop && (p.veh || vehNear(p))); tc.classList.toggle('hide', !on); const lab = p.veh ? '下車<br><small>F</small>' : '上車<br><small>F</small>'; if (tc._l !== lab) { tc._l = lab; tc.innerHTML = lab; } }
  const html = `<div>存活 <b>${alive}</b>${S2 > 1 ? ` (${sqs} 隊)` : ''} · 擊殺 <b>${p.kills}</b> · ${zs}</div>${extra}${mates}`;
  if (el._h !== html) { el._h = html; el.innerHTML = html; }
}
function brShowMap(on) { BR.mapOpen = !!on && islandMode() && inGame(); $('brMap').classList.toggle('hide', !BR.mapOpen); }
function brDrawMap() {
  if (!BR.mapOpen && !(player && player.drop === 'plane' && game.mode === 'br')) { if (!BR.mapOpen) $('brMap').classList.add('hide'); return; }
  $('brMap').classList.remove('hide'); $('brMap').classList.toggle('mini', !BR.mapOpen);
  const cv = $('brMapC'), g = cv.getContext('2d'), W = cv.width, { o, sc } = mapBox(W), X = x => (x - o) * sc;
  g.clearRect(0, 0, W, W); if (radarImg) g.drawImage(radarImg, X(MAP.minX - 2), X(MAP.minZ - 2), (MAP.maxX - MAP.minX + 4) * sc, (MAP.maxZ - MAP.minZ + 4) * sc);
  if (BR.mapOpen) mapGrid(g, W, sc, X);
  const z = BR.zone;
  if (z) {
    g.save(); g.fillStyle = 'rgba(70,90,230,.32)'; g.beginPath(); g.rect(0, 0, W, W); g.arc(X(z.cx), X(z.cz), z.r * sc, 0, TAU, true); g.fill('evenodd'); g.restore();
    g.strokeStyle = '#7fa4ff'; g.lineWidth = 2; g.beginPath(); g.arc(X(z.cx), X(z.cz), z.r * sc, 0, TAU); g.stroke();
    if (z.st !== 'done') { g.strokeStyle = '#fff'; g.lineWidth = 2; g.setLineDash([6, 4]); g.beginPath(); g.arc(X(z.ncx), X(z.ncz), z.nr * sc, 0, TAU); g.stroke(); g.setLineDash([]); }
  }
  const P = BR.plane;
  if (P && (game.time - P.t0) * P.spd < P.len) {
    g.strokeStyle = 'rgba(255,230,120,.8)'; g.lineWidth = 2; g.setLineDash([10, 6]); g.beginPath(); g.moveTo(X(P.ax), X(P.az)); g.lineTo(X(P.bx), X(P.bz)); g.stroke(); g.setLineDash([]);
    const pp = brPlanePos(game.time, _bv); g.fillStyle = '#ffe070'; g.beginPath(); g.arc(X(pp.x), X(pp.z), 5, 0, TAU); g.fill();
  }
  vehDrawMap(g, X, sc);
  if (game.mode === 'war') warDrawMap(g, X, sc);
  for (const a of actors) if (a !== player && a.alive && a.squad === player.squad && game.mode === 'br') { g.fillStyle = brMateCol(a); g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); g.arc(X(a.pos.x), X(a.pos.z), 5, 0, TAU); g.fill(); g.stroke(); }
  const v = player.alive ? player : specTarget;
  if (v) {
    g.save(); g.translate(X(v.pos.x), X(v.pos.z)); g.rotate(-v.yaw); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, -9); g.lineTo(-6, 7); g.lineTo(6, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
}
// 地圖座標格:直行 A、B、C…,橫列 1、2、3…,例如「C4」
// 大地圖:取正方形範圍 (長邊為準),地圖不是正方形時兩側留空,才不會變形
function mapBox(W) {
  const o = Math.min(MAP.minX, MAP.minZ) - 2, S = Math.max(MAP.maxX, MAP.maxZ) + 2 - o;
  return { o, S, sc: W / S };
}
function mapGridInfo() {
  const sx = MAP.maxX - MAP.minX + 4, sz = MAP.maxZ - MAP.minZ + 4, cell = Math.max(25, Math.round(Math.max(sx, sz) / 10 / 25) * 25);
  return { cell, x0: MAP.minX - 2, z0: MAP.minZ - 2, nx: Math.ceil(sx / cell), nz: Math.ceil(sz / cell), sx, sz };
}
function mapCoord(x, z) {
  const { cell, x0, z0, nx, nz } = mapGridInfo(), c = clamp(Math.floor((x - x0) / cell), 0, nx - 1), r = clamp(Math.floor((z - z0) / cell), 0, nz - 1);
  return String.fromCharCode(65 + c) + (r + 1);
}
function mapGrid(g, W, sc, X) {
  const { cell, x0, z0, nx, nz, sx, sz } = mapGridInfo(), L0 = X(x0), L1 = X(x0 + sx), T0 = X(z0), T1 = X(z0 + sz);
  g.save(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1; g.beginPath();
  for (let i = 1; i < nx; i++) { const p = Math.round(X(x0 + i * cell)) + 0.5; g.moveTo(p, T0); g.lineTo(p, T1); }
  for (let i = 1; i < nz; i++) { const p = Math.round(X(z0 + i * cell)) + 0.5; g.moveTo(L0, p); g.lineTo(L1, p); }
  g.stroke();
  g.font = 'bold 12px system-ui'; g.fillStyle = 'rgba(255,255,255,.85)'; g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 3;
  g.textAlign = 'center';
  for (let i = 0; i < nx; i++) { const m = X(x0 + (i + 0.5) * cell), L = String.fromCharCode(65 + i); g.strokeText(L, m, T0 + 13); g.fillText(L, m, T0 + 13); }
  g.textAlign = 'left';
  for (let i = 0; i < nz; i++) { const m = X(z0 + (i + 0.5) * cell), N = String(i + 1); g.strokeText(N, L0 + 3, m + 4); g.fillText(N, L0 + 3, m + 4); }
  g.restore();
  const v = player && (player.alive ? player : specTarget);
  const tip = document.querySelector('#brMap .brMapTip');
  if (tip && !(player && player.gun)) tip.textContent = `M 關閉 · 你的位置 ${v ? mapCoord(v.pos.x, v.pos.z) : '—'} · 每格 ${cell} 公尺` + (game.mode === 'br' ? ' · 藍色:毒圈 · 白色虛線:下一個安全區 · 黃線:航線' : '');
}
function brRadar(c) {
  const z = BR.zone; if (!z || game.mode !== 'br') return;
  vehRadar(c);
  c.strokeStyle = 'rgba(110,150,255,.95)'; c.lineWidth = 1.2; c.beginPath(); c.arc(z.cx, z.cz, z.r, 0, TAU); c.stroke();
  if (z.st !== 'done') { c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 0.8; c.beginPath(); c.arc(z.ncx, z.ncz, z.nr, 0, TAU); c.stroke(); }
}
addEventListener('keydown', e => {
  if (e.code === 'KeyM' && game.mode === 'br' && inGame() && !e.repeat) { brShowMap(!BR.mapOpen); e.preventDefault(); }
});

// ---------------------------------------------------------------------
//  組隊:隊友顏色、頭上標記
// ---------------------------------------------------------------------
const BR_MATE_COLS = ['#ffd84a', '#5fc8ff', '#7dff8a', '#ff9e4a'];
function brMateCol(a) { const i = actors.filter(o => o.squad === a.squad).indexOf(a); return BR_MATE_COLS[Math.max(0, i) % 4]; }
const BR_TAGS = new Map();
const TAG_W = 560, TAG_H = 96, TAG_F = 46;
const NAMEK = { v: 1, set(v) { this.v = [0.75, 1, 1.35].includes(+v) ? +v : 1; document.documentElement.style.setProperty('--nk', this.v); try { localStorage.setItem('dust15nk', this.v); } catch (e) { /* 忽略 */ } } };
{ let v = 1; try { v = localStorage.getItem('dust15nk') || 1; } catch (e) { /* 忽略 */ } NAMEK.set(v); document.querySelectorAll('.opt[data-k="nk"] button').forEach(b => { b.classList.toggle('on', +b.dataset.v === NAMEK.v); b.addEventListener('click', () => NAMEK.set(b.dataset.v)); }); }
function brTag(a) {
  if (!a._tag) {
    const c = makeCanvas(TAG_W, TAG_H), mat = new THREE.SpriteMaterial({ map: canvasTex(c, { srgb: true }), depthTest: false, depthWrite: false, transparent: true, fog: false, toneMapped: false });
    a._tag = new THREE.Sprite(mat); a._tag.center.set(0.5, 0); a._tag.renderOrder = 20; a._tag.userData.c = c; scene.add(a._tag);
    BR_TAGS.set(a, a._tag);
  }
  return a._tag;
}
function brTagDraw(a, key) {
  const s = brTag(a); if (s.userData.key === key) return s; s.userData.key = key;
  const c = s.userData.c, g = c.getContext('2d'), down = a.downed, X = TAG_W / 2; g.clearRect(0, 0, TAG_W, TAG_H);
  const txt = (down ? '倒地 ' : '') + a.name, talk = VOICE.talking(a.name), F = px => { g.font = `700 ${px}px "PingFang TC","Noto Sans TC","Microsoft JhengHei",system-ui,sans-serif`; return g.measureText(txt).width; };
  const w0 = F(TAG_F), room = TAG_W - 20 - (talk ? 100 : 0), w = w0 > room ? F(TAG_F * room / w0) : w0;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = 'rgba(0,0,0,.8)'; g.fillStyle = down ? '#ff6a5a' : tagCol(a); g.strokeText(txt, X, 36); g.fillText(txt, X, 36);
  g.beginPath(); g.moveTo(X - 13, 70); g.lineTo(X + 13, 70); g.lineTo(X, 90); g.closePath(); g.stroke(); g.fill();
  if (talk) { g.fillStyle = '#8dff7a'; g.lineWidth = 6; for (let i = 0; i < 3; i++) { const h = [18, 34, 24][i], x = X + w / 2 + 12 + i * 11; g.strokeRect(x, 36 - h / 2, 6, h); g.fillRect(x, 36 - h / 2, 6, h); } }
  s.material.map.needsUpdate = true; return s;
}
// 頭上名牌:吃雞組隊的隊友,以及所有模式中加入連線的真人隊友
const tagCol = a => game.mode === 'br' ? brMateCol(a) : game.mode === 'zm' ? '#efe8dd' : '#7dff8a';
function brTags() {
  // 已經離開或被移除的玩家/電腦:把頭上名牌一起拿掉,不然會留在半空
  if (BR_TAGS.size) { const live = new Set(actors); for (const [a, s] of BR_TAGS) if (!live.has(a) || a._tag !== s || s.parent !== scene) { if (s.parent) s.parent.remove(s); s.material.map && s.material.map.dispose(); s.material.dispose(); BR_TAGS.delete(a); if (a._tag === s) a._tag = null; } }
  const ig = inGame() && !!player, squads = game.mode === 'br' && (game.brTeam || 1) > 1;
  for (const a of actors) {
    const mate = game.mode === 'br' ? a.squad === player.squad : a.team === player.team;
    const show = ig && a !== player && a.alive && !a.isHostage && a.drop !== 'plane' && !a.zAboard && !(game.mode === 'zm' && zmCine()) && mate && (squads || !a.isBot || game.mode === 'zm');
    if (!show) { if (a._tag) a._tag.visible = false; continue; }
    const s = brTagDraw(a, (a.downed ? 'd' : 'u') + (VOICE.talking(a.name) ? 't' : '') + a.name + tagCol(a)); s.visible = true;
    // 畫面上的字維持固定大小 (約螢幕高的 2%),開鏡放大時不會跟著變大;遠處略小
    const d = camera.position.distanceTo(a.pos), zm = game.mode === 'zm', em = d * 0.031 * NAMEK.v * Math.tan(camera.fov * Math.PI / 360) / 0.7536 * clamp(1.12 - d / 260, 0.72, 1.1), h = em * TAG_H / TAG_F; s.material.opacity = zm ? 0.9 : 1;
    s.scale.set(h * TAG_W / TAG_H, h, 1);
    s.position.set(a.pos.x, a.pos.y + (a.downed ? 0.75 : a.drop ? 2.6 : 2.0), a.pos.z);
  }
}
// ---------------------------------------------------------------------
//  倒地、流血、救援
// ---------------------------------------------------------------------
function brTryDown(v, att, wid, hs) {
  if (game.mode !== 'br' || v.downed || v.drop || BR.wiping != null) return false;
  if (!actors.some(o => o !== v && o.squad === v.squad && o.alive && !o.downed)) return false;
  if (v.veh) vehExit(v);
  v.downed = true; v.hp = 100; v.downBy = att && att !== v ? att : null; v.downW = wid; v.downT = game.time; brStopRevive(v); v.revivedBy = null;
  v.reloading = false; v.zoom = 0; v.planting = null; v.burstQueue = 0; v.target = null; v.path = null; v.reviveWant = false; setCrouch(v, true);
  NET.ev({ t: 'dn', v: v.nid, k: v.downBy ? v.downBy.nid : -1, w: wid, hs: hs ? 1 : 0 });
  if (v.downBy && v.downBy !== player) popA(v.downBy, '擊倒 ' + v.name);
  brDownFx(v, v.downBy, wid, hs);
  return true;
}
function brDownFx(v, att, wid, hs) {
  v.downed = true; v.zoom = 0; v.reloading = false;
  HUD.killfeed(att, v, wid, hs, true);
  if (v === player) { HUD.center('你倒地了!', game.mode === 'war' ? `${WAR_DOWN_T} 秒內爬向隊友,讓他們按住 E 把你救起來` : '爬向隊友,讓他們按住 E 把你救起來', 3, '#ff9a72'); if (typeof VM !== 'undefined' && VM.group) VM.group.visible = false; }
  else if (game.mode === 'war' ? v.team === player.team && Math.hypot(v.pos.x - player.pos.x, v.pos.z - player.pos.z) < 40 : v.squad === player.squad) HUD.hint(v.name + ' 倒地了!靠近他按住 E 救援', 3);
  else if (att === player) HUD.hint('擊倒 ' + v.name, 1.5);
  Snd.play('bodyFall', { pos: v.pos.clone(), vol: 0.6, range: 6, curve: 1.8 });
}
function brReviveCand(r) {
  if ((game.mode !== 'br' && game.mode !== 'war' && game.mode !== 'zm') || !r.alive || r.downed || r.veh || r.gun || r.zmPin || r.zHeal) return null;
  let best = null, bd = 1.8;
  for (const o of actors) if (o !== r && o.alive && o.downed && brMate(o, r) && (!o.revivedBy || o.revivedBy === r)) {
    const d = Math.hypot(o.pos.x - r.pos.x, o.pos.z - r.pos.z); if (d < bd && Math.abs(o.pos.y - r.pos.y) < 1.5) { bd = d; best = o; }
  }
  return best;
}
function brStopRevive(r) { if (r && r.reviving) { const v = r.reviving.v; if (v.revivedBy === r) v.revivedBy = null; r.reviving = null; } }
function brReviveTick() {
  const t = game.time;
  for (const r of actors) {
    if (!r.alive || r.downed || r.drop || r.isHostage) { brStopRevive(r); continue; }
    const want = r === player ? !!keys.KeyE && !BuyUI.open : r.isRemote ? !!(r.inp && r.inp.e) : !!r.reviveWant;
    const cur = r.reviving && r.reviving.v;
    if (cur && (!want || !cur.alive || !cur.downed || Math.hypot(cur.pos.x - r.pos.x, cur.pos.z - r.pos.z) > 2.2)) brStopRevive(r);
    if (!r.reviving && want) { const v = brReviveCand(r); if (v) { r.reviving = { v, t0: t }; v.revivedBy = r; if (r.reloading) r.reloading = false; r.zoom = 0; } }
    if (r.reviving && t - r.reviving.t0 >= brRevT(r)) { const v = r.reviving.v; brStopRevive(r); brRevive(v, r); }
  }
}
function brRevive(v, r) {
  if (game.mode === 'zm') v.zDowns = (v.zDowns | 0) + 1;
  v.downed = false; v.hp = game.mode === 'war' ? WAR_REV_HP : 30; v.revivedBy = null; v.downBy = null; v.downEnd = 0; setCrouch(v, false);
  if (v.isBot) { v.path = null; v.curGoal = null; v.goals = []; v.holdUntil = 0; }
  NET.ev({ t: 'rv', v: v.nid, r: r ? r.nid : -1 });
  brReviveFx(v, r);
}
function brReviveFx(v, r) {
  if (r) r.revives = (r.revives | 0) + 1;
  v.downed = false; v.revFlag = 0;
  if (v === player) HUD.center('', '你被 ' + (r ? r.name : '隊友') + ' 救起來了!', 2.5, '#9fe8b0');
  else if (r === player) HUD.hint('已救起 ' + v.name, 2);
  else if (v.squad === player.squad) HUD.hint((r ? r.name : '隊友') + ' 救起了 ' + v.name, 2);
  Snd.play('pickup', { pos: v.pos.clone(), vol: 0.6, range: 6 });
}
// 倒地的電腦:慢慢爬向最近的隊友
function brDownedBot(b, dt) {
  const t = game.time; setCrouch(b, true); b.zoom = 0; b.target = null; b.targetVis = false;
  let m = null, md = 1e9;
  for (const o of actors) if (o !== b && o.alive && !o.downed && brMate(o, b) && !o.drop) { const d = Math.hypot(o.pos.x - b.pos.x, o.pos.z - b.pos.z); if (d < md) { md = d; m = o; } }
  if (game.mode === 'war' && md > 40) m = null;
  let wx = 0, wz = 0;
  if (m && !b.revivedBy && md > 1.3) {
    if (!b.path || t > (b.dnPathT || 0)) { b.dnPathT = t + 2; setBotGoal(b, m.pos.x, m.pos.z); }
    const wp = b.path && b.path[b.pathIdx];
    if (wp) { const dx = wp.x - b.pos.x, dz = wp.z - b.pos.z, dd = Math.hypot(dx, dz); if (dd < 0.9) { b.pathIdx++; if (b.pathIdx >= b.path.length) b.path = null; } else { wx = dx / dd; wz = dz / dd; b.yaw += clamp(angDiff(b.yaw, yawTo(wx, wz)), -3 * dt, 3 * dt); } }
  }
  const k = Math.min(1, dt * 10);
  b.vel.x += (wx * 1.1 - b.vel.x) * k; b.vel.z += (wz * 1.1 - b.vel.z) * k;
  moveActor(b, dt);
}
// 電腦的隊伍行為:救倒地隊友、跟著隊長
function brSquadGoal(b) {
  const t = game.time;
  // 救人
  let dv = null, dd = 45;
  for (const o of actors) if (o !== b && o.alive && o.downed && o.squad === b.squad && (!o.revivedBy || o.revivedBy === b)) { const d = Math.hypot(o.pos.x - b.pos.x, o.pos.z - b.pos.z); if (d < dd) { dd = d; dv = o; } }
  if (dv) return { p: [dv.pos.x, dv.pos.z], revive: dv };
  // 跟隨:隊上的真人優先,否則跟隊上第一個還站著的電腦
  const mates = actors.filter(o => o !== b && o.alive && !o.downed && o.squad === b.squad && !o.drop);
  const ld = mates.find(o => !o.isBot) || (actors.find(o => o.alive && !o.downed && o.squad === b.squad && !o.drop) === b ? null : mates[0]);
  if (ld) { const lim = ld.isBot ? 26 : 15, d = Math.hypot(ld.pos.x - b.pos.x, ld.pos.z - b.pos.z); if (d > lim) { const a = Math.random() * TAU; return { p: [ld.pos.x + Math.cos(a) * 4, ld.pos.z + Math.sin(a) * 4], follow: ld }; } }
  return null;
}
function brBotSquadTick(b) {
  const g = b.curGoal;
  b.reviveWant = false;
  if (g && g.revive) {
    const v = g.revive;
    if (!v.alive || !v.downed) { b.curGoal = null; b.path = null; return; }
    const d = Math.hypot(v.pos.x - b.pos.x, v.pos.z - b.pos.z);
    const safe = !b.targetVis || (game.mode === 'zm' && actors.filter(z => z.zkind && z.alive && Math.hypot(z.pos.x - b.pos.x, z.pos.z - b.pos.z) < 2.2).length < 2);
    if (d < 1.5 && safe) { b.reviveWant = true; b.path = null; b.holdUntil = game.time + 0.5; b.holdYaw = yawTo(v.pos.x - b.pos.x, v.pos.z - b.pos.z); }
    else if (!b.path && d >= 1.5) setBotGoal(b, v.pos.x, v.pos.z);
  }
}
