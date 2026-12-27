'use strict';
// ======================================================================
//  電腦 AI:路線規劃、C4 安裝/拆除、撿炸彈、投擲物、無線電指令
// ======================================================================
const T_ROUTES = {
  A: [['longOut', 'longDoors', 'longMid', 'longTop', 'A'], ['midTop', 'mid', 'catBottom', 'cat', 'catTop', 'A']],
  B: [['tunOut', 'upTun', 'bExit', 'B'], ['midTop', 'mid', 'lowTun', 'upTun', 'bExit', 'B']],
};
const CT_SETUPS = [[['ctA', 'A'], 'longTop'], [['bDoors', 'B'], 'bExit'], [['A'], 'catTop'], [['ctMid'], 'midDoors'], [['longTop'], 'longMid'], [['Bback'], 'bExit'], [['catTop'], 'cat'], [['B'], 'bExit']];
const SITE_ENTRANCES = { A: ['ctA', 'catTop', 'longTop'], B: ['bDoors', 'bExit'] };
// 各地圖的 AI 參數 (路線、站位、人質路線…),由 applyAIConfig 依地圖替換
const AI_DEFAULT = {
  routes: JSON.parse(JSON.stringify(T_ROUTES)), entrances: JSON.parse(JSON.stringify(SITE_ENTRANCES)), ctSetups: JSON.parse(JSON.stringify(CT_SETUPS)),
  lurk: [['midTop', 'mid'], 'midDoors'], ctPush: ['longTop', 'catTop', 'midDoors', 'bExit'], csHold: ['midDoors', 'longTop', 'bExit', 'mid'],
  rescueVia: 'lowTun', rescueAlt: 'upTun', tCsHold: 'ctMid', smoke: { A: 'ctA', B: 'bDoors' }, hostageEnt: ['lowTun', 'bExit', 'tunOut'],
};
const AIC = {};
function applyAIConfig(c) {
  c = c || AI_DEFAULT;
  replaceObj(T_ROUTES, JSON.parse(JSON.stringify(c.routes))); replaceObj(SITE_ENTRANCES, JSON.parse(JSON.stringify(c.entrances)));
  CT_SETUPS.length = 0; for (const s of c.ctSetups) CT_SETUPS.push(JSON.parse(JSON.stringify(s)));
  replaceObj(AIC, JSON.parse(JSON.stringify(c)));
  HOSTAGE_ENTRANCES.length = 0; HOSTAGE_ENTRANCES.push(...c.hostageEnt);
}
function goalPt(k, j = 0) { const p = PTS[k]; return [p[0] + rand(-j, j), p[1] + rand(-j, j), p[2]]; }
function setBotGoal(b, x, z, y) {
  const gy = y != null ? y : topGround(x, z);
  if (BSPW || !isWalkCell(x, z) || !boxFree(x, z, 0.4, gy + 0.47, gy + 1.7)) { const n = nearestNode(x, z, gy); if (n) { x = n.x; z = n.z; } }
  b.path = findPath(b.pos.x, b.pos.z, x, z, b.pos.y, gy); b.pathIdx = 0; b.holdUntil = 0; b.stuckT = 0;
}
const HOSTAGE_ROOM = [-44, 14], HOSTAGE_ENTRANCES = ['lowTun', 'bExit', 'tunOut'];
applyAIConfig(null);
function hostagesLeft() { return actors.filter(h => h.isHostage && h.alive && !h.rescued); }
function botPlan(b) {
  b.goals = []; b.holdUntil = 0; b.path = null; b.curGoal = null;
  if (game.mode === 'cs') {
    if (b.team === 'T') {
      if (Math.random() < 0.6) b.goals = [{ p: [HOSTAGE_ROOM[0] + rand(-5, 5), HOSTAGE_ROOM[1] + rand(-6, 6)], hold: rand(40, 90), face: PTS[pick(HOSTAGE_ENTRANCES)] }];
      else b.goals = pick(T_ROUTES[pick(['A', 'B'])]).slice(0, -1).map(k => ({ p: goalPt(k, 1.5) })).concat([{ p: goalPt(AIC.tCsHold, 3), hold: rand(15, 30), face: PTS.ctsp }]);
    } else if (b.ctSetup % 5 < 2) b.goals = [{ p: goalPt(AIC.rescueVia, 1.5) }, { p: HOSTAGE_ROOM, action: 'rescue' }];
    else b.goals = [{ p: goalPt(pick(AIC.csHold), 2), hold: rand(10, 25) }, { p: goalPt(AIC.rescueAlt, 2) }, { p: HOSTAGE_ROOM, action: 'rescue' }];
    return;
  }
  if (b.team === 'T') {
    const site = game.tSite, r = pick(T_ROUTES[site]);
    if (bomb.carrier === b) { b.goals = r.map(k => ({ p: PTS[k] })); b.goals.pop(); b.goals.push({ p: SITES[site].plant, action: 'plant' }); }
    else if (Math.random() < 0.12) b.goals = AIC.lurk[0].map((k, i, L) => ({ p: goalPt(k, 2), hold: i === L.length - 1 ? rand(12, 25) : 0, face: i === L.length - 1 ? PTS[AIC.lurk[1]] : null }));
    else {
      b.goals = r.map(k => ({ p: goalPt(k, 1.5) }));
      if (b.goals.length > 2) b.goals[b.goals.length - 2].smoke = true;
      const last = b.goals[b.goals.length - 1];
      last.p = [SITES[site].plant[0] + rand(-6, 6), SITES[site].plant[1] + rand(-6, 6)]; last.hold = rand(5, 12); last.face = PTS[pick(SITE_ENTRANCES[site])];
    }
  } else {
    const [g, face] = CT_SETUPS[b.ctSetup % CT_SETUPS.length];
    b.goals = g.map((k, i) => ({ p: goalPt(k, 2.5), hold: i === g.length - 1 ? rand(25, 60) : 0, face: PTS[face] }));
  }
}
function nextBotGoal(b) {
  if (game.mode === 'br') { brNextGoal(b); return; }
  if (game.mode === 'war') { warNextGoal(b); return; }
  if (game.mode === 'zm') { zmNextGoal(b); return; }
  let g = b.goals.shift();
  if (!g && game.mode === 'cs') {
    const leading = actors.some(h => h.isHostage && h.leader === b), left = hostagesLeft().filter(h => !h.leader);
    if (b.team === 'CT' && leading) g = { p: [RESCUE.x + rand(-3, 3), RESCUE.z + rand(-3, 3)] };
    else if (b.team === 'CT' && left.length && Math.random() < 0.6) { const h = pick(left); g = { p: [h.pos.x, h.pos.z], action: 'rescue' }; }
    else if (b.team === 'T' && left.length) { const h = pick(left); g = { p: [h.pos.x + rand(-4, 4), h.pos.z + rand(-4, 4)], hold: rand(15, 30), face: PTS[pick(HOSTAGE_ENTRANCES)] }; }
  }
  if (!g) {
    if (bomb.state === 'planted') g = b.team === 'CT' ? { p: [bomb.pos.x, bomb.pos.z], action: 'defuse' } : { p: [bomb.pos.x + rand(-7, 7), bomb.pos.z + rand(-7, 7)], hold: rand(10, 20), face: PTS[pick(SITE_ENTRANCES[bomb.site || 'A'])] };
    else if (b.team === 'T' && bomb.carrier === b) g = { p: SITES[game.tSite].plant, action: 'plant' };
    else if (b.team === 'T' && bomb.state === 'dropped' && bomb.item) g = { p: [bomb.item.pos.x, bomb.item.pos.z], action: 'getbomb' };
    else { const k = Math.random() < 0.3 ? (b.team === 'T' ? 'ctsp' : pick(['A', 'B'])) : pick(Object.keys(PTS)); g = { p: goalPt(k, 2), hold: Math.random() < 0.3 ? rand(4, 10) : 0 }; }
  }
  b.curGoal = g; setBotGoal(b, g.p[0], g.p[1], g.p[2]);
}
function canSee(b, e) {
  if (game.time < b.blindUntil) return false;
  const ex = b.pos.x, ey = b.pos.y + b.eyeH, ez = b.pos.z, dx = e.pos.x - ex, dz = e.pos.z - ez, d = Math.hypot(dx, dz);
  if (d > 110) return false;
  if (game.time > b.alertUntil && d > 3 && Math.abs(angDiff(b.yaw, yawTo(dx, dz))) > 1.3) return false;
  const top = e.crouch ? 1.32 : 1.86;
  return los(ex, ey, ez, e.pos.x, e.pos.y + top - 0.15, e.pos.z) || los(ex, ey, ez, e.pos.x, e.pos.y + top * 0.6, e.pos.z);
}
function hearNoise(src, pos, radius) {
  if (NET.client) return;
  if (game.mode === 'zm') { zmHear(src, pos, radius); return; }
  for (const b of actors) {
    if (!b.isBot || !b.alive || !isEnemy(b, src) || b.drop || (b.target && b.targetVis) || b.planting || bomb.defuser === b) continue;
    const d = Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z);
    if (d < radius && Math.random() < 0.7) {
      b.alertUntil = game.time + 1.5;
      if ((game.time > b.holdUntil || d < radius * 0.5) && !(b.curGoal && b.curGoal.action === 'defuse')) setBotGoal(b, pos.x + rand(-3, 3), pos.z + rand(-3, 3));
      b.yaw += angDiff(b.yaw, yawTo(pos.x - b.pos.x, pos.z - b.pos.z)) * 0.5;
    }
  }
}
function aiOnDamaged(v, att) {
  v.alertUntil = game.time + 3;
  if (v.planting) { v.planting = null; switchSlot(v, bestSlot(v), true); }
  if (bomb.defuser === v && bomb.explodeAt - game.time > (bomb.defuseEnd - game.time) + 4) cancelDefuse();
  if (!v.target || !v.targetVis) { if (bomb.defuser !== v) setBotGoal(v, att.pos.x, att.pos.z); v.yaw += angDiff(v.yaw, yawTo(att.pos.x - v.pos.x, att.pos.z - v.pos.z)) * 0.6; }
}
function aiOnBombPlanted() {
  for (const b of actors) {
    if (!b.isBot || !b.alive) continue;
    b.order = null; b.holdUntil = 0; b.path = null; b.curGoal = null;
    if (b.team === 'CT') b.goals = [{ p: [bomb.pos.x, bomb.pos.z], action: 'defuse' }];
    else b.goals = [{ p: [bomb.pos.x + rand(-7, 7), bomb.pos.z + rand(-7, 7)], hold: 40, face: PTS[pick(SITE_ENTRANCES[bomb.site || 'A'])] }];
  }
  const ct = actors.find(a => a.isBot && a.alive && a.team === 'CT' && a.team === player.team);
  if (ct) radioSay(ct, 'Need backup!', true, 1.6);
}
function aiOnBombDropped(it) {
  let best = null, bd = 1e9;
  for (const b of actors) { if (!b.isBot || !b.alive || b.team !== 'T') continue; const d = b.pos.distanceTo(it.pos); if (d < bd) { bd = d; best = b; } }
  if (best) { best.goals.unshift({ p: [it.pos.x, it.pos.z], action: 'getbomb' }); best.path = null; best.holdUntil = 0; best.curGoal = null; }
}
function aiOnBecameCarrier(a) { if (!a.isBot) return; a.goals = [{ p: SITES[game.tSite].plant, action: 'plant' }]; a.path = null; a.holdUntil = 0; a.curGoal = null; }
function botThrow(b, tx, ty, tz, type) {
  if (!b.nades[type]) return false;
  b.nadeSel = type; syncNades(b); switchSlot(b, 3, true);
  const dx = tx - b.pos.x, dz = tz - b.pos.z, d = Math.hypot(dx, dz);
  b.yaw = yawTo(dx, dz); b.pitch = clamp(Math.atan2(ty - (b.pos.y + b.eyeH), d) + 0.12 + d * 0.006, -0.3, 0.8);
  b.nextFire = 0; throwGrenade(b); b.nadeT = game.time + 8;
  return true;
}
// 玩家的無線電指令 → 隊友電腦
function applyRadioCommand(cmd, from = player) {
  const mates = actors.filter(a => a.isBot && a.alive && a.team === from.team), t = game.time;
  for (const b of mates) {
    if (cmd === 'follow' || cmd === 'cover' || cmd === 'stick') b.order = { type: 'follow', until: t + 30, leader: from };
    else if (cmd === 'hold' || cmd === 'wait') { b.order = { type: 'hold', until: t + 30 }; b.path = null; b.holdYaw = b.yaw; }
    else if (cmd === 'regroup' || cmd === 'assist' || cmd === 'backup') { b.order = null; b.goals = []; b.curGoal = { p: [from.pos.x, from.pos.z], hold: 6 }; setBotGoal(b, from.pos.x + rand(-3, 3), from.pos.z + rand(-3, 3)); }
    else if (cmd === 'go' || cmd === 'storm' || cmd === 'point') {
      b.order = null; b.holdUntil = 0; b.path = null; b.curGoal = null;
      b.goals = b.team === 'T' ? [{ p: [SITES[game.tSite].plant[0] + rand(-5, 5), SITES[game.tSite].plant[1] + rand(-5, 5)], hold: 10 }] : [{ p: goalPt(pick(AIC.ctPush), 2), hold: 15 }];
    }
    else if (cmd === 'fallback') { b.order = null; b.goals = [{ p: goalPt(b.team === 'T' ? 'tsp' : 'ctsp', 4), hold: 10 }]; b.path = null; b.holdUntil = 0; b.curGoal = null; }
  }
  if (!mates.length) return;
  if (cmd === 'report') mates.slice(0, 3).forEach((m, i) => radioSay(m, pick(['Reporting in.', 'Sector clear.', "I'm in position."]), i === 0, 0.7 + i * 0.6));
  else if (['follow', 'cover', 'stick', 'hold', 'wait', 'regroup', 'go', 'storm', 'fallback', 'point', 'assist', 'backup'].includes(cmd)) radioSay(pick(mates), pick(['Roger that.', 'Affirmative.']), true, 0.8);
}
function botThink(b) {
  const t = game.time, blind = t < b.blindUntil;
  let best = null, bd = 1e9;
  const br = game.mode === 'br', knifeOnly = br && !brHasGun(b);
  if (br) brThink(b);
  const war = game.mode === 'war'; if (war) warThink(b);
  const zm = game.mode === 'zm'; if (zm) zmBotThink(b);
  if (!blind) for (const e of actors) {
    if (!e.alive || !isEnemy(b, e) || e.isHostage) continue;
    const d = Math.hypot(e.pos.x - b.pos.x, e.pos.z - b.pos.z);
    const atv = war && e.veh && b.weapons[4] && b.weapons[4].def.type === 'rpg' && !b.veh;   // 工兵優先打車
    if ((br || war) && d > (knifeOnly ? 14 : atv ? 110 : brEngage(b))) continue;
    if (zm && (e.zFake === 1 || (e.zFake === 3 && d > 9) || d > (e.zkind === 'common' ? 40 : 55) || qtHold(e, d) || (e.tcL && d > 3))) continue;
    if (knifeOnly && e.drop) continue;
    const dp = d + (e.downed ? 25 : 0) - (atv ? 45 : 0) - (e.zPin ? 40 : 0) - (zm && e.zkind && e.zkind !== 'common' ? 6 : 0);
    if (dp < bd && canSee(b, e)) { bd = dp; best = e; }
  }
  if (best) {
    if (b.target !== best || !b.targetVis) {
      const fresh = b.target !== best || t - b.lastSeenT > 1.2;
      b.target = best;
      if (fresh) {
        b.reactUntil = t + b.skill.react * rand(0.8, 1.4);
        const k = b.skill.noise * (1 + bd / 25);
        b.errY = rand(-1, 1) * k; b.errP = rand(-0.6, 0.6) * k;
        b.aimHead = Math.random() < b.skill.head; b.campCrouch = Math.random() < 0.35;
        if (!br && !zm && b.team === player.team && t > (game.spotT || 0)) { radioSay(b, 'Enemy spotted.', true, 0); game.spotT = t + 12; }
      }
    }
    b.targetVis = true; b.lastSeen.copy(best.pos); b.lastSeenT = t;
    if (!br && b.team === player.team) best.spottedUntil = t + 1.2;
    // 投擲物
    if (t > b.nadeT && !b.planting && bomb.defuser !== b) {
      if (b.nades.he && bd > 8 && bd < 26 && Math.random() < 0.05) botThrow(b, best.pos.x, best.pos.y + 0.5, best.pos.z, 'he');
      else if (b.nades.flash && bd > 6 && bd < 20 && Math.random() < 0.025) botThrow(b, best.pos.x, best.pos.y + 2, best.pos.z, 'flash');
    }
  } else {
    b.targetVis = false;
    if (b.target && (t - b.lastSeenT > 0.8 || !b.target.alive)) {
      const lost = b.target; b.target = null;
      if (lost.alive && !b.planting && bomb.defuser !== b) setBotGoal(b, b.lastSeen.x, b.lastSeen.z); else if (!lost.alive) b.path = null;
    }
  }
  const rpgKeep = game.mode === 'war' && warBotRPG(b);
  const w = curW(b);
  if (b.slot !== 3 && b.slot !== 4) {
    if (w && w.def.mag) {
      if (w.clip === 0 && w.res === 0) switchSlot(b, b.slot === 0 && b.weapons[1] ? 1 : 2);
      else if (w.clip === 0 || (!b.target && w.clip < w.def.mag * 0.5 && w.res > 0)) startReload(b);
    } else if (b.slot === 2 && (b.weapons[0] || b.weapons[1])) switchSlot(b, bestSlot(b));
  } else if (b.slot === 3 && t > b.nextFire + 0.5) switchSlot(b, bestSlot(b));
  else if (b.slot === 4 && !b.planting && !rpgKeep) switchSlot(b, bestSlot(b));
  // 無線電命令
  if (b.order && !b.target) {
    if (t > b.order.until) b.order = null;
    else if (b.order.type === 'follow') {
      const L = b.order.leader || player, d = Math.hypot(L.pos.x - b.pos.x, L.pos.z - b.pos.z);
      if (!L.alive) b.order = null;
      else if (d > 5 && t > (b.orderRepath || 0)) { setBotGoal(b, L.pos.x + rand(-1.5, 1.5), L.pos.z + rand(-1.5, 1.5)); b.curGoal = null; b.orderRepath = t + 1.5; }
      else if (d < 3) { b.path = null; b.holdUntil = t + 0.6; b.holdYaw = L.yaw; }
    } else if (b.order.type === 'hold') { b.path = null; b.holdUntil = t + 0.6; }
  }
  if (b.path && !b.target) {
    let skip = 0;
    while (skip < 3 && b.pathIdx + 1 < b.path.length) {
      const nx = b.path[b.pathIdx + 1];
      if (nx.y !== undefined && Math.abs(nx.y - b.pos.y) > 0.3) break;
      if (!sweepFree(b.pos.x, b.pos.z, nx.x, nx.z, 0.4, b.pos.y)) break;
      b.pathIdx++; skip++;
    }
  }
  // 撿更好的武器
  if (!b.target && !b.planting && bomb.defuser !== b && items.length && !b.pickGoal) {
    const cur = b.weapons[0] ? b.weapons[0].def.price : 0;
    for (const it of items) {
      if (it.kind !== 'weapon' || it.w.def.slot !== 0 || it.w.def.price < cur + 300 || (it.w.clip + it.w.res) < 10) continue;
      if (Math.hypot(it.pos.x - b.pos.x, it.pos.z - b.pos.z) < 16) { b.pickGoal = it; setBotGoal(b, it.pos.x, it.pos.z); break; }
    }
  }
  if (b.pickGoal && !items.includes(b.pickGoal)) b.pickGoal = null;
  // 卡住偵測
  if (t > b.stuckCheckT) {
    const moved = Math.hypot(b.pos.x - b.lastPos.x, b.pos.z - b.lastPos.z);
    if (b.path && !b.target && t > b.holdUntil && moved < 0.4 && !b.planting && bomb.defuser !== b) {
      b.stuckT++;
      // 被停著的車擋住 (路網不知道車在哪):從車子側邊繞過去
      const vv = islandMode() && !b.veh && VEH.list.find(v => Math.hypot(v.pos.x - b.pos.x, v.pos.z - b.pos.z) < v.K.hz + 2.5);
      const wp = b.path[b.pathIdx];
      if (vv && wp && !b.vehDetour) {
        const dx = wp.x - b.pos.x, dz = wp.z - b.pos.z, L = Math.hypot(dx, dz) || 1, px = -dz / L, pz = dx / L;
        const side = (b.pos.x - vv.pos.x) * px + (b.pos.z - vv.pos.z) * pz >= 0 ? 1 : -1, r = vv.K.hz + 2.2;
        b.path.splice(b.pathIdx, 0, { x: vv.pos.x + px * side * r, y: b.pos.y, z: vv.pos.z + pz * side * r });
        b.vehDetour = t + 3; b.stuckT = 0;
      } else if (b.vehDetour && t > b.vehDetour) b.vehDetour = 0;
      if (b.stuckT >= 2 && b.onGround) b.vel.y = JUMP_V;
      if (b.stuckT >= 3) { b.stuckT = 0; if (b.curGoal) setBotGoal(b, b.curGoal.p[0] + rand(-3, 3), b.curGoal.p[1] + rand(-3, 3)); else { const n = pick(NAV.nodes); setBotGoal(b, n.x, n.z); } }
    } else b.stuckT = 0;
    b.lastPos.copy(b.pos); b.stuckCheckT = t + 0.7;
  }
}
function botArrive(b) {
  const t = game.time, g = b.curGoal;
  b.path = null;
  if (!g) return;
  if (g.action === 'plant' && bomb.carrier === b) {
    if (inSite(b)) {
      switchSlot(b, 4, true); b.planting = { t0: t };
      if (nearCam(b.pos, 15)) for (let k = 0; k < 7; k++) schedule(b, t + 0.2 + k * 0.42, 'c4key', { vol: 0.7 }, 'c4');
    } else setBotGoal(b, g.p[0], g.p[1]);
    return;
  }
  if (g.action === 'rescue' && b.team === 'CT') {
    for (const h of hostagesLeft()) if (!h.leader && Math.hypot(h.pos.x - b.pos.x, h.pos.z - b.pos.z) < 3.5) useHostage(b, h);
    const free = hostagesLeft().filter(h => !h.leader);
    const leading = actors.filter(h => h.isHostage && h.leader === b).length;
    if (free.length && leading < 2) { const h = free.sort((p, q) => p.pos.distanceTo(b.pos) - q.pos.distanceTo(b.pos))[0]; b.curGoal = { p: [h.pos.x, h.pos.z], action: 'rescue' }; setBotGoal(b, h.pos.x, h.pos.z); }
    else if (leading) { b.curGoal = { p: [RESCUE.x, RESCUE.z] }; b.goals = []; setBotGoal(b, RESCUE.x + rand(-2, 2), RESCUE.z + rand(-2, 2)); }
    return;
  }
  if (g.action === 'defuse' && bomb.state === 'planted') {
    const d = Math.hypot(b.pos.x - bomb.pos.x, b.pos.z - bomb.pos.z);
    if (d < 1.5) { if (!bomb.defuser) startDefuse(b); else { b.holdUntil = t + 4; b.holdYaw = b.yaw + Math.PI; } }
    else setBotGoal(b, bomb.pos.x, bomb.pos.z);
    return;
  }
  if (g.smoke && b.nades.smoke && !b.smokeDone && b.team === 'T') {
    const tg = PTS[AIC.smoke[game.tSite]]; b.smokeDone = true;
    botThrow(b, tg[0], 1, tg[1], 'smoke');
  }
  if (g.hold) { b.holdUntil = t + g.hold; b.holdYaw = g.face ? yawTo(g.face[0] - b.pos.x, g.face[1] - b.pos.z) : b.yaw; g.hold = 0; }
}
function updateBot(b, dt) {
  const t = game.time, sk = b.skill;
  if (b.zkind) { zmZombie(b, dt); return; }
  if (game.mode === 'zm' && zmBotOverride(b, dt)) return;
  if (b.downed) { brDownedBot(b, dt); return; }
  if (islandMode()) vehBotTick(b, dt);
  if ((game.mode === 'br' && (game.brTeam || 1) > 1) || game.mode === 'war' || game.mode === 'zm') brBotSquadTick(b);
  b.thinkT -= dt;
  if (b.thinkT <= 0) { b.thinkT = (0.1 + Math.random() * 0.06) * (actors.length > 100 ? (TOUCH.on ? 2.2 : 1.3) : actors.length > 60 && TOUCH.on ? 1.5 : 1); botThink(b); }
  const frozen = game.state === 'freeze', w = curW(b), blind = t < b.blindUntil;
  let wx = 0, wz = 0, speed = (w ? (w.def.speed || 6) : 6) * zxSpd(b), wantCrouch = false;
  if (!frozen) {
    if (b.planting) {
      wantCrouch = true;
      if (b.target && b.targetVis) { b.planting = null; switchSlot(b, bestSlot(b), true); cancelSched(b, 'c4'); }
      else if (t - b.planting.t0 >= PLANT_TIME) plantBomb(b);
    } else if (bomb.defuser === b) {
      wantCrouch = true;
      b.yaw += clamp(angDiff(b.yaw, yawTo(bomb.pos.x - b.pos.x, bomb.pos.z - b.pos.z)), -3 * dt, 3 * dt); b.pitch += (-0.8 - b.pitch) * Math.min(1, dt * 4);
      if (b.target && b.targetVis && bomb.explodeAt - t > (bomb.defuseEnd - t) + 3) cancelDefuse();
    } else if (b.target && b.targetVis && b.target.alive && !blind) {
      const tg = b.target, d = Math.hypot(tg.pos.x - b.pos.x, tg.pos.z - b.pos.z);
      const ex = b.pos.x, ey = b.pos.y + b.eyeH, ez = b.pos.z, top = tg.crouch ? 1.32 : 1.86;
      const low = tg.downed || tg.zCrawl || tg.zFake === 1, ty = low ? tg.pos.y + 0.25 : tg.zFake === 3 ? tg.pos.y + 1.05 : tg.pos.y + (b.aimHead ? top - 0.14 : top * 0.7), tox = low ? -Math.sin(tg.yaw) * 1.0 : 0, toz = low ? -Math.cos(tg.yaw) * 1.0 : 0;
      let dyaw = yawTo(tg.pos.x + tox - ex, tg.pos.z + toz - ez), dpitch = Math.atan2(ty - ey, d);
      const rpgA = w && w.def.type === 'rpg' && tg.veh ? warRpgAim(b, tg) : null; if (rpgA) { dyaw = rpgA[0]; dpitch = rpgA[1]; }
      const settle = Math.exp(-dt * sk.settle); b.errY *= settle; b.errP *= settle;
      const goalY = dyaw + b.errY + Math.sin(t * 3.1 + b.recoilSeed) * sk.noise * 0.08, goalP = dpitch + b.errP, maxTurn = sk.turn * dt;
      b.yaw += clamp(angDiff(b.yaw, goalY), -maxTurn, maxTurn);
      b.pitch += clamp(goalP - b.pitch, -maxTurn, maxTurn);
      const d0 = w && w.def, scoped = d0 && d0.zoom === 'scope', aug = d0 && d0.zoom === 'aug';
      b.zoom = scoped || (aug && d > 20) ? 1 : 0;
      const aimed = rpgA ? Math.abs(angDiff(b.yaw, goalY)) < 0.025 && Math.abs(goalP - b.pitch) < 0.03 && (!w.clip || tankClearLine(new V3(ex, ey, ez), new V3(tg.pos.x, tg.pos.y + 1.2, tg.pos.z), tg.veh)) : Math.abs(angDiff(b.yaw, goalY)) < 0.04 + 0.4 / Math.max(d, 1) && Math.abs(b.errY) < 0.2;
      let firing = false;
      if (t >= b.reactUntil && aimed && w && b.slot !== 3 && !(d0.type === 'shotgun' && d > 22) && !(d0.type === 'knife' && d > 2.2)) {
        if (d0.auto) {
          if (b.burstLeft <= 0 && t >= b.burstPause) b.burstLeft = d < 10 ? Math.floor(rand(5, 10)) : d < 25 ? Math.floor(rand(3, 6)) : Math.floor(rand(1, 3));
          if (b.burstLeft > 0) { firing = true; if (fireWeapon(b)) { b.burstLeft--; if (b.burstLeft <= 0) b.burstPause = t + rand(0.2, 0.45) * (d > 20 ? 1.5 : 1); } }
        } else if (t >= b.burstPause) {
          firing = true;
          if (fireWeapon(b)) b.burstPause = t + (scoped ? rand(0.25, 0.6) : rand(0.08, 0.3)) / Math.max(0.6, 1 / sk.inacc);
        }
      }
      if (scoped || (d > 22 && d0 && (d0.type === 'rifle' || d0.type === 'mg'))) wantCrouch = b.campCrouch && !scoped;
      else if (!firing || b.burstLeft <= 0) {
        if (t > b.strafeT) { b.strafeDir = Math.random() < 0.5 ? -1 : 1; b.strafeT = t + rand(0.35, 1.0); }
        wx = Math.cos(b.yaw) * b.strafeDir; wz = -Math.sin(b.yaw) * b.strafeDir;
        if (d > 18) { wx += -Math.sin(b.yaw) * 0.4; wz += -Math.cos(b.yaw) * 0.4; }
        if (d0 && d0.type === 'knife' && d > 1.2) { wx = -Math.sin(b.yaw) + wx * 0.3; wz = -Math.cos(b.yaw) + wz * 0.3; }
        if (!areaFree(b.pos.x + wx * 0.8, b.pos.z + wz * 0.8, 0.4, b.pos.y)) { b.strafeDir *= -1; b.strafeT = t + 0.5; }
      }
      if (game.mode === 'br') { const f = brFleeDir(b); if (f) { wx = f[0]; wz = f[1]; wantCrouch = false; } }
      // 戰爭模式進攻中:邊打邊往據點推進,不會停在遠處對射
      if ((game.mode === 'war' && b.path && warPush(b)) || (game.mode === 'zm' && b.path && zmPush(b, d))) {
        const wp = b.path[b.pathIdx];
        if (wp) { const dx = wp.x - b.pos.x, dz = wp.z - b.pos.z, dd = Math.hypot(dx, dz); if (dd < 1.2) { b.pathIdx++; if (b.pathIdx >= b.path.length) botArrive(b); } else { wx = wx * 0.35 + dx / dd; wz = wz * 0.35 + dz / dd; wantCrouch = false; } }
      }
    } else {
      b.zoom = 0;
      if (blind) { b.yaw += Math.sin(t * 2.3 + b.recoilSeed) * dt * 2; }
      else if (b.target && t - b.lastSeenT < 0.8) b.yaw += clamp(angDiff(b.yaw, yawTo(b.lastSeen.x - b.pos.x, b.lastSeen.z - b.pos.z)), -sk.turn * dt, sk.turn * dt);
      if (!b.path && t > b.holdUntil && !(b.order && b.order.type === 'hold')) { if (b.holdUntil && b.curGoal && !b.curGoal.action) b.curGoal = null; nextBotGoal(b); }
      if (b.path && !blind) {
        const wp = b.path[b.pathIdx], dx = wp.x - b.pos.x, dz = wp.z - b.pos.z, dd = Math.hypot(dx, dz);
        if (dd < (b.pathIdx === b.path.length - 1 ? 0.9 : 1.2)) { b.pathIdx++; if (b.pathIdx >= b.path.length) botArrive(b); }
        else {
          wx = dx / dd; wz = dz / dd;
          b.yaw += clamp(angDiff(b.yaw, yawTo(wx, wz) + Math.sin(t * 0.8 + b.recoilSeed) * 0.25), -6 * dt, 6 * dt);
          if (b.curGoal && b.curGoal.action === 'defuse' && bomb.explodeAt - t < 12) speed *= 1;
        }
        b.pitch *= 0.9;
      } else if (t < b.holdUntil) {
        b.yaw += clamp(angDiff(b.yaw, b.holdYaw + Math.sin(t * 0.6 + b.recoilSeed) * 0.5), -2 * dt, 2 * dt); b.pitch *= 0.9;
        wantCrouch = b.campCrouch;
      }
    }
  }
  // 首領戰的指揮官:不離開掩體
  if (b.isLeader && game.mode === 'war' && WAR.M && WAR.M.hq) {
    const [hx, hz] = WAR.M.hq[b.team], dx = hx - b.pos.x, dz = hz - b.pos.z, dd = Math.hypot(dx, dz);
    if (dd > 1.5) { wx = dx / dd; wz = dz / dd; } else { wx = 0; wz = 0; }
    wantCrouch = false;
  }
  setCrouch(b, wantCrouch || !!b.veh);
  if (b.veh) { b.vel.set(0, 0, 0); return; }
  const wl = Math.hypot(wx, wz); if (wl > 0) { wx /= wl; wz /= wl; }
  if (b.crouch) speed *= 0.34;
  if (!b.planting && bomb.defuser !== b) for (const o of actors) {
    if (o === b || !o.alive) continue;
    const dx = b.pos.x - o.pos.x, dz = b.pos.z - o.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.9 && d > 0.001 && Math.abs(b.pos.y - o.pos.y) < 1.5) { wx += dx / d * (0.9 - d) * 2; wz += dz / d * (0.9 - d) * 2; }
  }
  const k = Math.min(1, dt * (b.onGround ? 10 : 1.5));
  b.vel.x += (wx * speed - b.vel.x) * k; b.vel.z += (wz * speed - b.vel.z) * k;
  moveActor(b, dt);
}
