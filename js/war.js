'use strict';
// ======================================================================
//  戰爭模式:兩軍大地圖對戰
//  玩法  征服:搶佔據點,據點少的一方兵力持續流失,先歸零的一方輸
//        突破:反恐小組進攻、恐怖分子防守;據點分成數個區,攻下一區才開放下一區
//  兵種  突擊兵 / 工兵 (火箭筒) / 支援兵 / 偵察兵;陣亡後在部署畫面選兵種與重生點
//  空襲  每隊有冷卻時間,按 B (手機「空襲」) 對準星位置呼叫轟炸
//  電腦  以小隊為單位:先到側翼集結點會合、丟煙霧彈掩護,再一起衝據點
// ======================================================================
const WAR_MAPS = {
  island: {
    flags: [['A', '軍事基地', -97, -97], ['B', '港口', 95, -92], ['C', '中央鎮', 0, 0], ['D', '農莊', -98, 94], ['E', '小村', 103, 100]],
    base: { CT: [-140, -160], T: [157, 166] }, start: { CT: [0], T: [4] }, sectors: [[0], [1, 3], [2], [4]],
  },
  valley: {
    flags: [['A', '前哨站', 4, 196], ['B', '鋸木廠', -150, 112], ['C', '農場', 150, 104], ['D', '河谷村', -46, 8], ['E', '工廠', 128, -30], ['F', '雷達站', -136, -132], ['G', '山頂要塞', 30, -196]],
    base: { CT: [0, 262], T: [0, -262] }, start: { CT: [0], T: [6] }, sectors: [[0], [1, 2], [3, 4], [5, 6]],
  },
  // 諾曼第:盟軍從海上登陸,一路往內陸推進
  normandy: {
    flags: [['A', '谷道碉堡', -30, 236], ['B', '西側砲台', -250, 240], ['C', '東側據點', 210, 236], ['D', '海岸村', -30, 165], ['E', '農莊', 220, 112], ['F', '十字路口', -170, -40], ['G', '教堂鎮', 60, -150], ['H', '石橋', 0, -250], ['I', '砲兵陣地', -190, -410]],
    base: { CT: [0, 410], T: [60, -462] }, start: { CT: [0], T: [8] }, sectors: [[0, 1, 2], [3, 4], [5, 6], [7, 8]],
    // 盟軍在整條海灘上的登陸艇附近重生 (不會全部擠在一起)
    baseSpots: { CT: [-330, -270, -210, -150, -90, -30, 30, 90, 150, 210, 270, 330].map(x => [x, 418]) },
    guns: { CT: [[-70, 398], [70, 398]], T: [[-10, -482], [135, -488]] },
    ww2: true, maxN: 100, names: { CT: '盟軍', T: '德軍' },
  },
  // 索姆河 1916:壕溝戰,擊殺敵方指揮官獲勝 (據點只決定重生位置)
  somme: {
    flags: [['A', '英軍預備壕', 0, 200], ['B', '博蒙阿梅爾前線', -100, 122], ['C', '拉布瓦塞勒前線', 100, 122], ['D', '洛赫納加彈坑', 0, 0], ['E', '蒂耶普瓦爾前線', -100, -122], ['F', '波濟耶爾前線', 100, -122], ['G', '德軍第二防線', 0, -200]],
    base: { CT: [0, 255], T: [0, -255] }, start: { CT: [0, 1, 2], T: [4, 5, 6] }, sectors: [[0], [1, 2], [3], [4, 5], [6]],
    baseSpots: { CT: [-150, -110, -70, -30, 30, 70, 110, 150].map(x => [x, 250]), T: [-150, -110, -70, -30, 30, 70, 110, 150].map(x => [x, -250]) },
    hq: { CT: [0, 272], T: [0, -272] },
    guns: { CT: [[-40, 286], [40, 286]], T: [[-40, -286], [40, -286]] },
    ww2: true, ww1: true, leader: true, noVeh: true, maxN: 100, names: { CT: '英軍', T: '德軍' },
  },
};
const warWW2 = () => !!(WAR_MAPS[CUR_MAP] && WAR_MAPS[CUR_MAP].ww2);
// 重生等待:第一次陣亡 7 秒,之後每死一次多 3 秒,最長 30 秒 (雙方都一樣)
const warRespOf = a => Math.min(30, 7 + 3 * Math.max(0, (a.deaths | 0) - 1));
const WAR_TK = 200, WAR_RESP = 7, WAR_CAP_R = 12, WAR_TIME = 20 * 60, WAR_AIR_CD = 90;
const WAR = { flags: [], tk: { CT: WAR_TK, T: WAR_TK }, bleedT: 0, capT: 0, vehT: 0, meshes: [], endT: 0, winner: null, deadAt: 0, base: {}, mode: 'conq', sector: 0, atk: 'CT', M: null, air: { CT: 0, T: 0 }, strikes: [], sq: {}, aiT: 0 };
const isWar = () => game.mode === 'war';
const islandMode = () => game.mode === 'br' || game.mode === 'war';
const teamName = t => { const m = WAR_MAPS[CUR_MAP]; return m && m.names && game.mode === 'war' ? m.names[t] : t === 'CT' ? '反恐小組' : '恐怖分子'; };
const teamCol = t => t === 'CT' ? '#6fb0ff' : t === 'T' ? '#ff7a5a' : '#e8e8e8';
const warRush = () => WAR.mode === 'rush';
const warLeader = () => WAR.mode === 'leader';
const warWW1 = () => !!(WAR_MAPS[CUR_MAP] && WAR_MAPS[CUR_MAP].ww1);
const warLeaderOf = team => actors.find(a => a.isLeader && a.team === team) || null;

// ---------------------------------------------------------------------
//  兵種
// ---------------------------------------------------------------------
const WAR_CLS = {
  assault: { name: '突擊兵', desc: '步槍 · 2 顆手榴彈 · 煙霧彈', prim: { CT: ['m4a1', 'aug'], T: ['ak47', 'sg552'] }, he: 2, smoke: 1 },
  engineer: { name: '工兵', desc: '衝鋒槍 · 火箭筒 (反坦克)', prim: { CT: ['mp5', 'p90'], T: ['ump45', 'mac10'] }, he: 1, smoke: 0, rpg: true },
  support: { name: '支援兵', desc: '機槍 · 2 顆手榴彈', prim: { CT: ['m249'], T: ['m249'] }, he: 2, smoke: 0 },
  recon: { name: '偵察兵', desc: '狙擊槍 · 2 顆煙霧彈', prim: { CT: ['scout', 'awp'], T: ['scout', 'awp'] }, he: 0, smoke: 2 },
  medic: { name: '醫護兵', desc: '衝鋒槍 · 醫療包 (H) · 救人只要 3 秒 · 防彈衣 · 150 血', prim: { CT: ['mp5'], T: ['ump45'] }, he: 0, smoke: 1, medic: true },
};
// 二戰版兵種 (諾曼第)
const WAR_CLS_WW2 = {
  assault: { name: '步槍兵', desc: 'M1 加蘭德 / Kar98k · 手榴彈 · 煙霧彈', prim: { CT: ['garand', 'garand', 'thompson'], T: ['k98', 'mp40', 'stg44'] }, he: 2, smoke: 1 },
  engineer: { name: '反戰車兵', desc: '衝鋒槍 · 巴祖卡 / Panzerschreck', prim: { CT: ['thompson'], T: ['mp40'] }, he: 1, smoke: 0, rpg: true },
  support: { name: '機槍兵', desc: 'BAR / MG42 · 手榴彈', prim: { CT: ['bar'], T: ['mg42'] }, he: 2, smoke: 0 },
  recon: { name: '狙擊兵', desc: '春田 / Kar98k 狙擊型 · 煙霧彈', prim: { CT: ['springfield'], T: ['k98s'] }, he: 0, smoke: 2 },
  medic: { name: '醫護兵', desc: '衝鋒槍 · 醫療包 (H) · 救人只要 3 秒 · 防彈衣 · 150 血', prim: { CT: ['thompson'], T: ['mp40'] }, he: 0, smoke: 1, medic: true },
};
// 一戰版兵種 (索姆河)
const WAR_CLS_WW1 = {
  assault: { name: '步槍兵', desc: 'SMLE / Gewehr 98 · 手榴彈 · 煙霧彈', prim: { CT: ['lee'], T: ['gew98'] }, he: 2, smoke: 1 },
  engineer: { name: '擲彈兵', desc: '步槍 · 5 顆手榴彈 (清壕溝用)', prim: { CT: ['lee'], T: ['gew98'] }, he: 5, smoke: 0 },
  support: { name: '機槍兵', desc: 'Lewis / MG08/15 · 手榴彈', prim: { CT: ['lewis'], T: ['mg08'] }, he: 1, smoke: 0 },
  recon: { name: '狙擊兵', desc: '狙擊步槍 · 2 顆煙霧彈', prim: { CT: ['smles'], T: ['gew98s'] }, he: 0, smoke: 2 },
  medic: { name: '擔架醫護兵', desc: '步槍 · 醫療包 (H) · 救人只要 3 秒 · 防彈衣 · 150 血', prim: { CT: ['lee'], T: ['gew98'] }, he: 0, smoke: 1, medic: true },
};
const warClsSet = () => warWW1() ? WAR_CLS_WW1 : warWW2() ? WAR_CLS_WW2 : WAR_CLS;
const warC = k => warClsSet()[k] || warClsSet().assault;
const warMaxN = () => (WAR_MAPS[CUR_MAP] && WAR_MAPS[CUR_MAP].maxN) || 100;
const WAR_CLS_KEYS = ['assault', 'engineer', 'support', 'recon', 'medic'];
// 小隊編制 (四人一隊):第 3 人固定是醫護兵,其餘輪流配突擊 / 工兵 / 機槍 / 狙擊
// 醫護兵血量比一般士兵多 50
const warHpMax = a => a.warCls === 'medic' ? 150 : 100;
function warSquadRole(i) {
  const sq = Math.floor(i / 4), k = i % 4;
  if (k === 2) return 'medic';
  if (k === 0) return sq % 2 ? 'support' : 'assault';
  if (k === 1) return sq % 2 ? 'assault' : 'engineer';
  return ['recon', 'assault', 'support', 'engineer'][sq % 4];
}

// ---------------------------------------------------------------------
//  組隊:每隊 N 人,真人留在自己選的陣營,四人一個小隊
// ---------------------------------------------------------------------
function warSetupActors() {
  const names = shuffle(BOT_NAMES.slice()), n = clamp(game.warN || 12, 4, warMaxN()), ww2 = warWW2();
  const pskin = ww2 ? 4 : game.skin >= 0 ? game.skin : Math.floor(Math.random() * 4);
  for (const team of ['CT', 'T']) {
    const hum = [];
    if (game.team === team) hum.push({ me: 1 });
    if (NET.host) for (const m of NET.members) if (m.ok && m.team === team) hum.push({ m });
    for (let i = 0; i < Math.max(n, hum.length); i++) {
      const h = hum[i]; let a;
      if (h && h.me) a = player = makeActor(NET.active ? NET.name : '你', team, false, pskin);
      else { a = makeActor(names.pop() || 'Bot' + team + i, team, true, ww2 ? 4 : Math.floor(Math.random() * 4)); if (h) a.reservedFor = h.m; }
      a.squad = (team === 'CT' ? 0 : 100) + Math.floor(i / 4); a.warIdx = i;
      a.warCls = a.isBot ? warSquadRole(i) : 'assault'; a.warSp = 'auto';
      actors.push(a);
    }
  }
  for (const a of actors) { a.skill = DIFF[game.diff]; a.alive = false; }
  return pskin;
}

// ---------------------------------------------------------------------
//  據點與基地 (挑附近車子開得到的空地)
// ---------------------------------------------------------------------
function warOpen(x, z) {
  vehGrid();
  const c = vgNearestOk(...vgCell(x, z));
  return c ? [VG.x0 + (c[0] + 0.5) * VG.cell, VG.z0 + (c[1] + 0.5) * VG.cell] : [x, z];
}
function warCfg() { return WAR_MAPS[CUR_MAP] || WAR_MAPS.island; }
function warBuildFlags() {
  warHideMeshes();
  const M = WAR.M = warCfg();
  WAR.flags = M.flags.map(([id, name, x, z], i) => {
    const [fx, fz] = warOpen(x, z);
    return { i, id, name, x: fx, z: fz, y: terrainH(fx, fz), own: null, prog: 0, cap: null, mesh: null, sec: M.sectors.findIndex(s => s.includes(i)) };
  });
  for (const t of ['CT', 'T']) WAR.base[t] = warOpen(...M.base[t]);
  const poleG = new THREE.CylinderGeometry(0.07, 0.09, 8, 8).translate(0, 4, 0);
  const clothG = new THREE.PlaneGeometry(1.8, 1.1).translate(0.9, 0, 0);
  const ringG = new THREE.RingGeometry(WAR_CAP_R - 0.35, WAR_CAP_R, 64).rotateX(-Math.PI / 2);
  const poleM = std({ color: 0xb8bcc0, roughness: 0.4, metalness: 0.7 });
  for (const f of WAR.flags) {
    const g = new THREE.Group(); g.position.set(f.x, f.y, f.z);
    const pole = new THREE.Mesh(poleG, poleM); pole.castShadow = true; g.add(pole);
    const cm = new THREE.MeshStandardMaterial({ color: 0xeeeeee, side: THREE.DoubleSide, roughness: 0.8, emissive: 0x111111 });
    const cloth = new THREE.Mesh(clothG, cm); cloth.position.y = 7.3; g.add(cloth);
    const rm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
    const ring = new THREE.Mesh(ringG, rm); ring.position.y = 0.25; g.add(ring);
    f.mesh = { g, cloth, cm, rm, ring }; scene.add(g); WAR.meshes.push(g);
  }
  for (const t of ['CT', 'T']) {
    const [x, z] = WAR.base[t], g = new THREE.Group(); g.position.set(x, terrainH(x, z), z);
    g.add(new THREE.Mesh(poleG, poleM));
    const c = new THREE.Mesh(clothG, new THREE.MeshStandardMaterial({ color: t === 'CT' ? 0x3a7bff : 0xff4a2a, side: THREE.DoubleSide, emissive: t === 'CT' ? 0x0a1a40 : 0x401008 }));
    c.position.y = 7.3; g.add(c); scene.add(g); WAR.meshes.push(g);
  }
}
function warHideMeshes() {
  for (const g of WAR.meshes) { scene.remove(g); g.traverse(o => { if (o.material && o.material.dispose) o.material.dispose(); }); }
  WAR.meshes = [];
  for (const s of WAR.strikes) if (s.jet) scene.remove(s.jet);
  WAR.strikes = [];
}
function warHide() {
  const tip = document.querySelector('.brMapTip'); if (tip && tip._w) { tip._w = 0; tip.textContent = tip._br; }
  warHideMeshes(); warPlusClear(); WAR.flags = []; WAR.winner = null; WAR.sq = {}; ww2Clear();
  for (const id of ['warBar', 'warDeploy']) { const w = $(id); if (w) w.classList.add('hide'); }
  const ta = $('tAir'); if (ta) ta.classList.add('hide');
}
// 這個據點現在能不能搶 (突破模式只開放目前這一區)
function warOpenFlag(f) { return !warRush() || f.sec === WAR.sector; }

// ---------------------------------------------------------------------
//  裝備
// ---------------------------------------------------------------------
function warLoadout(a) {
  const C = warC(a.warCls), ww2 = warWW2();
  a.weapons = [null, null, null, null, null];
  giveWeapon(a, 'knife');
  const list = C.prim[a.team], kit = list[(a.warIdx | 0) % list.length];
  const w = giveWeapon(a, a.isBot ? kit : list[0]); w.res = Math.max(w.res, (w.def.mag || 30) * 4);
  giveWeapon(a, warWW1() ? (a.team === 'CT' ? 'webley' : 'luger') : ww2 ? (a.team === 'CT' ? 'colt' : 'p38') : a.team === 'CT' ? 'usp' : 'glock');
  if (C.rpg) giveWeapon(a, ww2 ? (a.team === 'CT' ? 'bazooka' : 'pschreck') : 'rpg');
  a.nades = { he: C.he, flash: 0, smoke: C.smoke }; a.nadeSel = C.he ? 'he' : 'smoke'; syncNades(a);
  a.armor = ww2 && !C.medic ? 0 : 100; a.helmet = true; a.hasKit = false; a.money = 0;   // 二戰沒有防彈衣,只有鋼盔;醫護兵例外,出生就穿好防彈衣
  a.slot = 0; a.lastSlot = 1;
}

// ---------------------------------------------------------------------
//  重生點:基地、己方據點 (附近沒有敵人)、小隊隊友身邊
// ---------------------------------------------------------------------
function warEnemyNear(team, x, z, r) { return actors.some(e => e.alive && !e.isHostage && e.team !== team && Math.hypot(e.pos.x - x, e.pos.z - z) < r); }
function warSpawnOpts(a) {
  const team = a.team, out = [{ key: 'base', name: '基地', x: WAR.base[team][0], z: WAR.base[team][1] }];
  for (const f of WAR.flags) if (f.own === team && Math.abs(f.prog) > 0.99 && f.cap !== 'both' && !warEnemyNear(team, f.x, f.z, 25)) out.push({ key: 'f' + f.i, name: `據點 ${f.id} ${f.name}`, x: f.x, z: f.z, f });
  for (const m of actors) if (m !== a && m.alive && !m.downed && m.squad === a.squad && !m.drop && !warEnemyNear(team, m.pos.x, m.pos.z, 22)) out.push({ key: 'q' + m.nid, name: `小隊 ${m.name}`, x: m.pos.x, z: m.pos.z, m });
  return out;
}
function warAutoSpawn(a) {
  const opts = warSpawnOpts(a), fl = opts.filter(o => o.f), front = WAR.flags.filter(f => f.own !== a.team && warOpenFlag(f));
  if (fl.length && Math.random() < 0.75) {
    let best = null, bd = 1e9;
    for (const o of fl) { const d = front.length ? Math.min(...front.map(g => Math.hypot(g.x - o.x, g.z - o.z))) : 0; if (d < bd) { bd = d; best = o; } }
    if (best) return best;
  }
  return opts[0];
}
function warSpawnPt(a) {
  if (a.isLeader && WAR.M && WAR.M.hq) { const [x, z] = WAR.M.hq[a.team]; return { x, y: groundAt(x, z, terrainH(x, z) + 3), z }; }
  const opts = warSpawnOpts(a);
  let o = a.warSp && a.warSp !== 'auto' ? opts.find(q => q.key === a.warSp) : null;
  if (!o) o = warAutoSpawn(a);
  const bs = WAR.M && WAR.M.baseSpots && WAR.M.baseSpots[a.team];
  if (o.key === 'base' && bs) { const p = bs[Math.floor(Math.random() * bs.length)]; o = { key: 'base', x: p[0] + rand(-12, 12), z: p[1] + rand(-4, 4) }; }
  if (o.m) {
    // 隊友在車上有空位就直接坐上去
    if (o.m.veh && !o.m.veh.dead && v_free(o.m.veh)) return { veh: o.m.veh, x: o.m.pos.x, y: o.m.pos.y, z: o.m.pos.z };
    for (let k = 0; k < 16; k++) {
      const ang = o.m.yaw + Math.PI + rand(-1, 1), r = rand(1.5, 3.5), x = o.m.pos.x - Math.sin(ang) * r, z = o.m.pos.z - Math.cos(ang) * r, y = groundAt(x, z, o.m.pos.y + 1.5);
      if (Math.abs(y - o.m.pos.y) < 1.2 && boxFree(x, z, PR, y + 0.05, y + STAND_H)) return { x, y, z };
    }
  }
  for (let k = 0; k < 30; k++) {
    const ang = Math.random() * TAU, r = rand(2, (game.warN || 12) > 60 ? 28 : (game.warN || 12) > 30 ? 20 : (game.warN || 12) > 16 ? 15 : 9), x = o.x + Math.cos(ang) * r, z = o.z + Math.sin(ang) * r, y = groundAt(x, z, terrainH(x, z) + 3);
    if (boxFree(x, z, PR, y + 0.05, y + STAND_H)) return { x, y, z };
  }
  return { x: o.x, y: terrainH(o.x, o.z), z: o.z };
}
function warSpawn(a) {
  ww2Corpse(a);
  const P = warSpawnPt(a);
  warLoadout(a);
  const tgt = WAR.flags.find(f => f.own !== a.team && warOpenFlag(f)) || WAR.flags[0];
  a.pos.set(P.x, P.y, P.z); a.vel.set(0, 0, 0); a.tp = (a.tp | 0) + 1; a.inp = null; a.yaw = tgt ? yawTo(tgt.x - P.x, tgt.z - P.z) : 0; a.pitch = 0; a.punchP = a.punchY = 0;
  a.hp = warHpMax(a); a.alive = true; a.crouch = false; a.height = STAND_H; a.eyeH = STAND_EYE; a.onGround = true; a.drop = null; a.downed = false;
  a.reloading = false; a.zoom = 0; a.nextFire = 0; a.switchEnd = 0; a.silEnd = 0; a.accum = 0; a.deathT = 0; a.sched = []; a.burstQueue = 0;
  a.blindUntil = 0; a.planting = null; a.target = null; a.targetVis = false; a.path = null; a.goals = []; a.holdUntil = 0; a.curGoal = null; a.pickGoal = null; a.order = null;
  a.warRespT = 0; a.spawnProt = game.time + 2; warPlusSpawn(a);
  a.model.visible = a !== player; a.model.position.copy(a.pos); a.model.rotation.set(0, a.yaw, 0);
  if (P.veh) vehEnter(a, P.veh);
  if (a === player) {
    resetSpectator(); $('deadInfo').classList.add('hide'); WAR.deadAt = 0;
    switchSlot(player, 0, true); VM.setSil(false);
    const dp = $('warDeploy'); if (dp) dp.classList.add('hide');
  }
}

// ---------------------------------------------------------------------
//  開局
// ---------------------------------------------------------------------
function warStart() {
  game.round = 1;
  clearRoundObjects(); if (decals.length > 140) clearDecals(); ww2Clear();
  WW2.artyT = 25; WW2.navyT = 15; WW2.planeT = 6;
  WAR.mode = warCfg().leader ? 'leader' : game.warMode === 'rush' ? 'rush' : 'conq';
  warBuildFlags();
  const M = WAR.M, n = clamp(game.warN || 12, 4, warMaxN());
  WAR.leaderKill = ''; WAR.bleedT = 3; WAR.capT = 0; WAR.vehT = 0; WAR.winner = null; WAR.endT = game.time + WAR_TIME; WAR.sq = {}; WAR.aiT = 0;
  WAR.air = { CT: game.time + 45, T: game.time + 45 }; WAR.strikes = [];
  if (warRush()) {
    // 突破:反恐小組進攻,所有據點一開始都是守方的
    WAR.atk = 'CT'; WAR.sector = 0;
    WAR.tk = { CT: 60 + n * 7, T: 0 };
    for (const f of WAR.flags) { f.own = 'T'; f.prog = -1; }
  } else {
    WAR.tk = { CT: WAR_TK, T: WAR_TK };
    for (const i of M.start.CT) { WAR.flags[i].own = 'CT'; WAR.flags[i].prog = 1; }
    for (const i of M.start.T) { WAR.flags[i].own = 'T'; WAR.flags[i].prog = -1; }
  }
  WAR.recSaved = null;
  for (const a of actors) { a.kills = 0; a.deaths = 0; a.revives = 0; a.heals = 0; a.planes = 0; a.decap = false; a.alive = false; a.warSp = 'auto'; a.isLeader = false; a.warGuard = false; warSpawn(a); }
  if (warLeader()) { warPickLeaders(); WAR.tk = { CT: 100, T: 100 }; if (typeof smStart === 'function') smStart(); }
  if (M.noVeh) vehClear(); else warSpawnVehicles();
  barrelSpawnAll(); warPlusStart();
  if (NET.host) NET.ev({ t: 'rd', rd: 1, ts: 'A', c: -1, sp: actors.map(a => [r2n(a.pos.x), r2n(a.pos.y), r2n(a.pos.z), r2n(a.yaw), 1, a.tp | 0]), wr: warNetStart() });
  game.state = 'live'; game.freezeEnd = game.time; game.buyEnd = game.time; game.roundEnd = WAR.endT;
  resetSpectator();
  warWarmup();
  warIntro();
  $('deadInfo').classList.add('hide');
}
// 開局先把戰機、火箭彈的材質編譯好,避免第一次出現時畫面卡一下
function warWarmup() {
  try {
    const jet = warJetMesh(); jet.position.set(0, -50, 0); scene.add(jet);
    if (!RPG_GEO) { RPG_GEO = new THREE.CylinderGeometry(0.05, 0.09, 0.9, 8).rotateX(Math.PI / 2); RPG_MAT = new THREE.MeshBasicMaterial({ color: 0x5a6040 }); }
    const rk = new THREE.Mesh(RPG_GEO, RPG_MAT); rk.position.set(0, -50, 0); scene.add(rk);
    renderer.compile(scene, camera);
    scene.remove(jet); scene.remove(rk);
  } catch (e) { console.warn(e); }
}
function warIntro() {
  if ((game.warN || 12) > warMaxN()) HUD.hint(`這張地圖每隊最多 ${warMaxN()} 人`, 5);
  if (warLeader()) { HUD.center('索姆河 1916 — 衝出壕溝!', `擊殺${teamName(player.team === 'CT' ? 'T' : 'CT')}指揮官 (地圖上的 ★) 即獲勝 · 小心地雷、鐵絲網與空襲 · M 地圖`, 8, '#ffcf6a'); warWhistle(); return; }
  const ids = WAR.flags.map(f => f.id);
  if (warRush()) HUD.center('戰爭模式 — 突破', player.team === WAR.atk ? `你是進攻方:依序攻下 ${WAR.M.sectors.length} 個區域,兵力歸零就輸` : `你是防守方:守住據點,讓進攻方兵力歸零`, 7, '#ffcf6a');
  else HUD.center('戰爭模式 — 征服', `佔領據點 ${ids[0]}–${ids[ids.length - 1]},讓敵軍兵力歸零!F 上車 · B 呼叫空襲 · 5 火箭筒 · M 地圖`, 7, '#ffcf6a');
}
function warSpawnVehicles() {
  vehClear();
  // 往外找一個空地:車身不撞東西、離別台車夠遠、前方 10 m 開得出去
  let tm = 'CT';
  const put = (x, z, yaw, kind = 'jeep') => {
    let best = null; const K = VK[kind], gap = kind === 'tank' ? 9 : 6;
    for (let r = 0; r <= 30 && !best; r += 2) for (let k = 0; k < Math.max(1, r * 2); k++) {
      const a = k / Math.max(1, r * 2) * TAU, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, gy = terrainH(px, pz);
      if (px < MAP.minX + 8 || px > MAP.maxX - 8 || pz < MAP.minZ + 8 || pz > MAP.maxZ - 8) continue;
      const fake = { pos: new V3(px, gy, pz), K };
      if (vehBlocked(fake, px, pz, yaw, gy) || VEH.list.some(o => Math.hypot(o.pos.x - px, o.pos.z - pz) < (o.K.tank ? 9 : gap))) continue;
      const clear = y => { if (vehFeel(fake, y, 10) < 9.9) return false; for (let d = 0.5; d <= 10; d += 0.5) if (vehBlocked(fake, px - Math.sin(y) * d, pz - Math.cos(y) * d, y, gy)) return false; return true; };
      let yy = [yaw, yaw + 1.2, yaw - 1.2, yaw + Math.PI].find(clear); if (yy == null) continue;
      if (kind === 'tank' && [0.8, 1.6, 2.4, -0.8, -1.6].some(o => vehBlocked(fake, px, pz, yy + o, gy))) continue;
      best = [px, pz, yy]; break;
    }
    if (!best) return null;
    const st = warWW2() ? (kind === 'tank' ? (tm === 'CT' ? 'sherman' : 'tiger') : tm === 'CT' ? 'willys' : 'kubel') : null;
    const v = vehSpawn(best[0], best[1], best[2], undefined, kind, st); v.home = [...best, kind, st]; return v;
  };
  const mid = WAR.flags.reduce((s, f) => [s[0] + f.x / WAR.flags.length, s[1] + f.z / WAR.flags.length], [0, 0]);
  for (const t of ['CT', 'T']) {
    const [bx, bz] = WAR.base[t], yaw = yawTo(mid[0] - bx, mid[1] - bz); tm = t;
    // 突破模式:攻方多一台坦克
    const nt = warRush() ? (t === WAR.atk ? 3 : 1) : 2;
    // 車停在重生點兩側,中間留走道給步兵
    const lat = (o, f) => [bx + o * Math.cos(yaw) - f * Math.sin(yaw), bz - o * Math.sin(yaw) - f * Math.cos(yaw)];
    for (let i = 0; i < nt; i++) put(...lat((i % 2 ? 1 : -1) * (16 + Math.floor(i / 2) * 10), 4), yaw, 'tank');
    for (let i = 0; i < 3; i++) put(...lat((i % 2 ? -1 : 1) * (14 + Math.floor(i / 2) * 6), -8), yaw);
  }
  for (const f of WAR.flags) { tm = f.own || (f.z > 0 ? 'CT' : 'T'); put(f.x + 10, f.z + 6, rand(0, TAU)); }
}
function vehRemove(v) {
  scene.remove(v.mesh); const ms = new Set(); v.mesh.traverse(o => { if (o.material) ms.add(o.material); }); ms.forEach(m => m.dispose());
  const i = VEH.list.indexOf(v); if (i >= 0) VEH.list.splice(i, 1);
  for (const a of actors) if (a.veh === v) { a.veh = null; a.seat = -1; }
}

// ---------------------------------------------------------------------
//  每格:佔領、兵力、重生、車輛、空襲、結束
// ---------------------------------------------------------------------
function warTick(dt) {
  if (!WAR.flags.length) return;
  warVisuals(dt);
  warStrikeTick(dt);
  warPlusTick(dt);
  if (typeof smTick === 'function') smTick(dt);
  if (NET.client || game.state !== 'live') return;
  const t = game.time;
  WAR.capT -= dt;
  if (WAR.capT <= 0) {
    const st = 0.2; WAR.capT = st;
    for (const f of WAR.flags) {
      if (!warOpenFlag(f)) { f.cap = null; continue; }
      let c = 0, r = 0;
      for (const a of actors) if (a.alive && !a.downed && Math.hypot(a.pos.x - f.x, a.pos.z - f.z) < WAR_CAP_R && Math.abs(a.pos.y - f.y) < 8) { if (a.team === 'CT') c++; else r++; }
      f.cap = c && r ? 'both' : c ? 'CT' : r ? 'T' : null;
      const rate = n => st * 0.09 * Math.min(2.2, 1 + (n - 1) * 0.3);
      const before = f.own;
      // 人多的一方慢慢推進 (雙方都在時只算人數差,速度減半)
      if (c > r) f.prog = Math.min(1, f.prog + rate(c - r) * (r ? 0.5 : 1));
      else if (r > c) f.prog = Math.max(-1, f.prog - rate(r - c) * (c ? 0.5 : 1));
      else if (!c && !r && f.own) f.prog = f.own === 'CT' ? Math.min(1, f.prog + st * 0.05) : Math.max(-1, f.prog - st * 0.05);
      if (f.own === 'CT' && f.prog <= 0) f.own = null;
      if (f.own === 'T' && f.prog >= 0) f.own = null;
      if (!f.own && f.prog >= 1) f.own = 'CT';
      if (!f.own && f.prog <= -1) f.own = 'T';
      if (before !== f.own) {
        const msg = f.own ? `${teamName(f.own)} 佔領了 ${f.id} ${f.name}` : `${f.id} ${f.name} 已被中立化`;
        HUD.hint(msg, 3); NET.ev({ t: 'hi', s: msg, d: 3 });
        if (f.own) Snd.play(f.own === player.team ? 'pickup' : 'deny', { vol: 0.8 });
      }
    }
    if (warRush()) warRushCheck();
  }
  if (warLeader()) warLeaderTick();
  else if (!warRush()) {
    WAR.bleedT -= dt;
    if (WAR.bleedT <= 0) {
      WAR.bleedT = 3;
      const n = { CT: 0, T: 0 }; for (const f of WAR.flags) if (f.own) n[f.own]++;
      if (n.CT > n.T) WAR.tk.T -= (n.CT - n.T) + (n.CT === WAR.flags.length ? 2 : 0);
      else if (n.T > n.CT) WAR.tk.CT -= (n.T - n.CT) + (n.T === WAR.flags.length ? 2 : 0);
    }
  }
  for (const a of actors) if (!a.alive && !a.isHostage && a.warRespT && t >= a.warRespT) {
    if (a.isRemote && !a.netm) continue;
    warSpawn(a);
  }
  WAR.vehT -= dt;
  if (WAR.vehT <= 0) {
    WAR.vehT = 2;
    for (const v of VEH.list.slice()) {
      if (v.dead) { v.deadT = v.deadT || t; if (t - v.deadT > (v.K.tank ? 60 : 25) && v.home) { const h = v.home; vehRemove(v); const nv = vehSpawn(h[0], h[1], h[2], undefined, h[3], h[4]); nv.home = h; } }
    }
  }
  WAR.aiT -= dt;
  if (WAR.aiT <= 0) { WAR.aiT = 3; warBotAir(); }
  if (items.length > 60) for (const it of items.slice(0, items.length - 60)) removeItem(it);
  if (warLeader()) {
    if (t >= WAR.endT) { const n = { CT: 0, T: 0 }; for (const f of WAR.flags) if (f.own) n[f.own]++; warFinish(n.CT === n.T ? null : n.CT > n.T ? 'CT' : 'T'); }
  } else if (warRush()) {
    if (WAR.tk[WAR.atk] <= 0) warFinish(WAR.atk === 'CT' ? 'T' : 'CT');
    else if (t >= WAR.endT) warFinish(WAR.atk === 'CT' ? 'T' : 'CT');
  } else if (WAR.tk.CT <= 0 || WAR.tk.T <= 0 || t >= WAR.endT) {
    WAR.tk.CT = Math.max(0, WAR.tk.CT); WAR.tk.T = Math.max(0, WAR.tk.T);
    warFinish(WAR.tk.CT === WAR.tk.T ? null : WAR.tk.CT > WAR.tk.T ? 'CT' : 'T');
  }
}
// ---------------------------------------------------------------------
//  首領戰 (索姆河):每隊一名指揮官守在指揮部,擊殺即獲勝
// ---------------------------------------------------------------------
function warPickLeaders() {
  for (const team of ['CT', 'T']) {
    const bots = actors.filter(a => a.team === team && a.isBot && !a.reservedFor);
    const L = bots.slice().reverse().find(a => a.warCls !== 'medic') || bots[bots.length - 1]; if (!L) continue;
    L.isLeader = true; L.warCls = 'assault'; L.name = '★ ' + L.name.replace(/^★ /, '');
    for (const g of bots.filter(a => a !== L && a.warCls !== 'medic').slice(-2)) g.warGuard = true;
    warSpawn(L);
  }
}
const WAR_HQF = {};
function warHQFlag(team) {
  const h = WAR.M && WAR.M.hq && WAR.M.hq[team]; if (!h) return null;
  const f = WAR_HQF[team] || (WAR_HQF[team] = { i: -1, id: '★', name: '指揮部', hq: true, cap: null, sec: 0, mesh: null });
  f.x = h[0]; f.z = h[1]; f.y = terrainH(h[0], h[1]); f.own = team; f.prog = team === 'CT' ? 1 : -1;
  return f;
}
function warLeaderTick() {
  for (const t of ['CT', 'T']) { const L = warLeaderOf(t); if (L) WAR.tk[t] = L.alive ? Math.max(1, Math.ceil(L.hp)) : 0; }
}
// 開戰哨音:兩聲尖銳的哨子
function warWhistle() {
  if (!Snd.ready || !Snd.ctx) return;
  try {
    const c = Snd.ctx, t0 = c.currentTime;
    for (const [s, d] of [[0, 0.35], [0.5, 0.9]]) {
      const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = 2650; o2.frequency.value = 31; o2.type = 'sine';
      const lfo = c.createGain(); lfo.gain.value = 90; o2.connect(lfo); lfo.connect(o.frequency);
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2700; f.Q.value = 3;
      g.gain.setValueAtTime(0.0001, t0 + s); g.gain.exponentialRampToValueAtTime(0.16, t0 + s + 0.03); g.gain.setValueAtTime(0.16, t0 + s + d - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t0 + s + d);
      o.connect(f); f.connect(g); g.connect(Snd.master); o.start(t0 + s); o2.start(t0 + s); o.stop(t0 + s + d + 0.05); o2.stop(t0 + s + d + 0.05);
    }
  } catch (e) { }
}
// 突破:這一區的據點全被攻方拿下 → 推進到下一區
function warRushCheck() {
  const S = WAR.M.sectors, cur = S[WAR.sector]; if (!cur) return;
  if (!cur.every(i => WAR.flags[i].own === WAR.atk && Math.abs(WAR.flags[i].prog) >= 0.99)) return;
  WAR.sector++;
  WAR.sq = {};
  if (WAR.sector >= S.length) { warFinish(WAR.atk); return; }
  WAR.tk[WAR.atk] += 40;
  WAR.endT = Math.max(WAR.endT, game.time + 6 * 60); game.roundEnd = WAR.endT;
  const names = S[WAR.sector].map(i => WAR.flags[i].id).join('、');
  const msg = `第 ${WAR.sector} 區失守!防守方撤退到 ${names} · 進攻方兵力 +40`;
  HUD.center(`進入第 ${WAR.sector + 1} / ${S.length} 區`, msg, 4, '#ffcf6a'); NET.ev({ t: 'wsec', s: WAR.sector, m: msg });
  Snd.play('pickup', { vol: 0.9 });
}
function warOnKill(v, k) {
  warPlusOnKill(v);
  if (v.veh) vehExit(v);
  if (warLeader()) {
    if (v.isLeader && game.state === 'live') { if (k && k !== v && k.team !== v.team) k.decap = true; WAR.tk[v.team] = 0; WAR.leaderKill = `${teamName(v.team)}指揮官 ${v.name} 被${k && k !== v ? ' ' + k.name + ' ' : ''}擊斃`; warFinish(v.team === 'CT' ? 'T' : 'CT'); return; }
    v.warRespT = game.time + warRespOf(v); if (v === player) WAR.deadAt = game.time; return;
  }
  if (!v.isHostage && WAR.tk[v.team] != null && (!warRush() || v.team === WAR.atk)) WAR.tk[v.team] = Math.max(0, WAR.tk[v.team] - 1);
  v.warRespT = game.time + warRespOf(v);
  if (v === player) WAR.deadAt = game.time;
}
function warFinish(w) {
  if (game.state !== 'live') return;
  WAR.winner = w; game.state = 'end'; game.endAt = game.time + 5;
  const s = w ? teamName(w) + ' 獲勝!' : '平手';
  const sub = warLeader() ? (WAR.leaderKill || '時間到:佔領較多陣地的一方獲勝') : warRush() ? (w === WAR.atk ? '進攻方突破了所有防線' : '防守方守住了陣地') : `兵力 ${teamName('CT')} ${WAR.tk.CT} : ${WAR.tk.T} ${teamName('T')}`;
  HUD.center(s, sub, 5, w ? (w === 'CT' ? '#8fc3ff' : '#ff9a72') : '#fff');
  NET.ev({ t: 'wend', w: w || '', tk: [WAR.tk.CT, WAR.tk.T], s: sub });
  announce(w === 'CT' ? 'Counter-Terrorists win!' : w === 'T' ? 'Terrorists win!' : 'Round draw!');
}
function warGameOver() {
  game.state = 'over';
  NET.ev({ t: 'wgo', w: WAR.winner || '', tk: [WAR.tk.CT, WAR.tk.T], ss: warStatsNet() });
  warShowOver(WAR.winner);
}
function warShowOver(w) {
  game.state = 'over';
  const win = w === player.team;
  $('overTitle').textContent = !w ? '雙方平手' : win ? '你的軍隊贏得戰爭!' : '你的軍隊戰敗了';
  $('overTitle').style.color = !w ? '#fff' : win ? '#7fe07f' : '#ff7a6a';
  const line = warLeader() ? esc(WAR.leaderKill || '時間到') : warRush() ? `突破 — 攻下 ${Math.min(WAR.sector, WAR.M.sectors.length)} / ${WAR.M.sectors.length} 區` : `兵力 <span class="cCT">${teamName('CT')} ${WAR.tk.CT}</span> : <span class="cT">${WAR.tk.T} ${teamName('T')}</span>`;
  $('overSub').innerHTML = warOverHTML(line, win);
  $('over').querySelector('.panel').style.maxWidth = '720px';
  $('againBtn').disabled = NET.client; $('againBtn').textContent = NET.client ? '等待主機開始下一局…' : NET.host ? '再來一次 (所有人)' : '再來一次';
  $('overMenuBtn').textContent = NET.client ? '離開房間' : '回到主選單'; $('over').classList.remove('hide');
  const dp = $('warDeploy'); if (dp) dp.classList.add('hide');
  if (document.pointerLockElement) document.exitPointerLock();
}

// ---------------------------------------------------------------------
//  空襲:煙霧標記 → 戰機飛過 → 沿直線投下 6 顆炸彈
// ---------------------------------------------------------------------
const WAR_BOMBS = [-17.5, -10.5, -3.5, 3.5, 10.5, 17.5];
function warAirReady(team) { return game.time >= (WAR.air[team] || 0); }
function warCallAir(team, x, z, by) {
  if (!isWar() || game.state !== 'live' || !warAirReady(team)) return false;
  if (NET.client) { NET.send({ t: 'air', x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 }); return true; }
  const [bx, bz] = WAR.base[team], yaw = yawTo(x - bx, z - bz);
  WAR.air[team] = game.time + WAR_AIR_CD;
  warStrikeAdd(team, x, z, yaw, game.time, by || null);
  NET.ev({ t: 'as', tm: team, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, y: Math.round(yaw * 1000) / 1000, n: by ? by.nid : -1 });
  return true;
}
function warStrikeAdd(team, x, z, yaw, t0, by) {
  WAR.strikes.push({ team, x, z, yaw, t0, by, jet: null, bi: 0, smokeT: 0, snd: false });
  const mine = team === player.team;
  HUD.hint(!team ? '⚠ 空襲!敵機正在轟炸戰場 — 遠離紅色煙霧' : mine ? `${by ? by.name : '我方'} 呼叫了空襲!` : '⚠ 敵方空襲來襲!注意紅色煙霧', 3);
  if (!mine && Math.hypot(player.pos.x - x, player.pos.z - z) < 40) Snd.play('deny', { vol: 0.9 });
}
let JET_GEO = null, JET_MAT = null;
function warJetMesh() {
  if (!JET_GEO) {
    const parts = [];
    const add = (geo, x, y, z) => { geo.translate(x, y, z); parts.push(geo); };
    add(new THREE.CylinderGeometry(0.9, 0.6, 14, 10).rotateX(Math.PI / 2), 0, 0, 0);
    add(new THREE.ConeGeometry(0.9, 3.5, 10).rotateX(-Math.PI / 2), 0, 0, -8.7);
    add(new THREE.BoxGeometry(13, 0.25, 3.6), 0, 0, 0.8);
    add(new THREE.BoxGeometry(5, 0.2, 1.8), 0, 0.2, 6.2);
    add(new THREE.BoxGeometry(0.25, 2.8, 2.2), 0, 1.5, 6.0);
    add(new THREE.BoxGeometry(0.9, 0.6, 2.4), 0, 0.75, -4.0);
    JET_GEO = THREE.BufferGeometryUtils ? THREE.BufferGeometryUtils.mergeBufferGeometries(parts) : null;
    if (!JET_GEO) { JET_GEO = parts; }
    JET_MAT = std({ color: 0x6b7378, roughness: 0.5, metalness: 0.5 });
  }
  if (Array.isArray(JET_GEO)) { const g = new THREE.Group(); for (const p of JET_GEO) g.add(new THREE.Mesh(p, JET_MAT)); return g; }
  return new THREE.Mesh(JET_GEO, JET_MAT);
}
function warJetSound(vol) {
  if (!Snd.ready || !Snd.ctx) return;
  const c = Snd.ctx, now = c.currentTime, len = 4.5, buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(300, now); f.frequency.linearRampToValueAtTime(900, now + 2.2); f.frequency.linearRampToValueAtTime(250, now + len); f.Q.value = 0.7;
  const g = c.createGain(); g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(vol, now + 2.0); g.gain.linearRampToValueAtTime(vol * 0.9, now + 2.5); g.gain.linearRampToValueAtTime(0, now + len);
  src.connect(f); f.connect(g); g.connect(Snd.master); src.start(now); src.stop(now + len);
}
function warStrikeTick(dt) {
  const t = game.time;
  for (let i = WAR.strikes.length - 1; i >= 0; i--) {
    const s = WAR.strikes[i], el = t - s.t0, fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    if (s.dead) { if (el > 11) WAR.strikes.splice(i, 1); continue; }      // 被高射砲打下來了
    // 紅色煙霧標記
    if (el < 7 && t > s.smokeT) {
      s.smokeT = t + 0.08;
      const y = terrainH(s.x, s.z);
      PS.soft.spawn(new V3(s.x + rand(-0.4, 0.4), y + 0.3, s.z + rand(-0.4, 0.4)), new V3(rand(-0.3, 0.3), rand(1.2, 2.2), rand(-0.3, 0.3)), [0.85, 0.18, 0.12], rand(1.4, 2.2), 0.08, rand(2.4, 3.4), 0.5, -0.02, 2.5, rand(-0.6, 0.6));
    }
    // 戰機:第 3 秒出現,第 6.3 秒飛過目標上空
    const ww1 = warWW1(), passT = 6.3, spd = ww1 ? 55 : 130;
    if (el > 3 && el < 10) {
      if (!s.jet) { s.jet = ww1 ? smBiplane() : warJetMesh(); s.jet.rotation.y = s.yaw; scene.add(s.jet); }
      if (s.jet.userData.prop) s.jet.userData.prop.rotation.z += 0.9;
      const off = (el - passT) * spd, gy = terrainH(s.x, s.z) + (ww1 ? 42 : 75);
      s.jet.position.set(s.x + fx * off, gy, s.z + fz * off);
      if (!s.snd) { s.snd = true; const d = Math.hypot(camera.position.x - s.x, camera.position.z - s.z); warJetSound(clamp(0.55 - d / 900, 0.08, 0.55)); }
    } else if (s.jet && el >= 10) { scene.remove(s.jet); s.jet = null; }
    // 炸彈
    while (s.bi < WAR_BOMBS.length && el > passT + 0.35 + s.bi * 0.14) {
      const o = WAR_BOMBS[s.bi], side = (s.bi % 2 ? 1 : -1) * 2.2, bx = s.x + fx * o + Math.cos(s.yaw) * side, bz = s.z + fz * o - Math.sin(s.yaw) * side;
      warBomb(new V3(bx, groundAt(bx, bz, terrainH(bx, bz) + 40) + 0.3, bz), s);
      s.bi++;
    }
    if (el > 11) { if (s.jet) scene.remove(s.jet); WAR.strikes.splice(i, 1); }
  }
}
function warBomb(P, s) {
  tankBoomFx(P, false); fxExplosion(P.clone().add(new V3(rand(-1.5, 1.5), 0.5, rand(-1.5, 1.5))));
  if (NET.client) return;
  const att = s.by && actors.includes(s.by) ? s.by : null, R = 10;
  for (const a of actors) {
    if (!a.alive || a.isHostage) continue;
    if (a.team === s.team && a !== att) continue;
    const c = new V3(a.pos.x, a.pos.y + a.height * 0.6, a.pos.z), d = c.distanceTo(P); if (d > R) continue;
    let mul = 1; if (a.veh) { if (a.veh.K.tank && a.seat === 0) continue; mul = 0.5; }
    if (!a.veh && !los(P.x, P.y + 0.6, P.z, c.x, c.y, c.z, true) && !los(P.x, P.y + 0.6, P.z, a.pos.x, a.pos.y + a.height - 0.1, a.pos.z, true)) continue;
    const dmg = 210 * Math.pow(1 - d / R, 1.05) * mul;
    if (dmg > 1) applyDamage(a, att && att !== a ? att : null, dmg, 'chest', 'air', 0.9, c.sub(P).normalize());
  }
  for (const v of VEH.list) if (!v.dead) { const d = v.pos.distanceTo(P); if (d < 9) vehDamage(v, 260 * (1 - d / 9), att); }
  if (typeof BARREL !== 'undefined') for (const o of BARREL.list) if (!o.dead && o.pos.distanceTo(P) < 7) barrelHit(o, 100, att);
}
// 玩家按 B:對準星看到的位置呼叫空襲
function warAirReq() {
  if (!isWar() || !inGame() || !player.alive || game.state !== 'live') return;
  if (!warAirReady(player.team)) { HUD.hint(`空襲冷卻中:還要 ${Math.ceil(WAR.air[player.team] - game.time)} 秒`, 1.5); return; }
  const o = camera.position.clone(), d = new V3(); camera.getWorldDirection(d);
  const h = rayWorld(o, d, 500);
  if (!h) { HUD.hint('瞄準地面或建築來指定空襲位置', 1.5); return; }
  const p = o.addScaledVector(d, h.t);
  if (Math.hypot(p.x - player.pos.x, p.z - player.pos.z) < 12) { HUD.hint('太近了!空襲位置至少要離你 12 公尺', 1.5); return; }
  warCallAir(player.team, p.x, p.z, player);
}
// 電腦呼叫空襲:找敵人聚集 (或敵方坦克) 而且附近沒有自己人的地方
function warBotAir() {
  for (const team of ['CT', 'T']) {
    const hum = actors.some(a => a.team === team && !a.isBot);
    if (game.time < (WAR.air[team] || 0) + (hum ? 25 : 4)) continue;
    let best = null, bs = 2.5;
    for (const e of actors) {
      if (!e.alive || e.team === team || e.isHostage || e.drop) continue;
      let s = 0;
      for (const o of actors) if (o.alive && o.team !== team && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < 14) s++;
      if (e.veh && e.veh.K.tank) s += 2;
      if (s <= bs) continue;
      if (actors.some(o => o.alive && o.team === team && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < 22)) continue;
      best = e; bs = s;
    }
    if (best) {
      const by = actors.filter(a => a.alive && a.isBot && a.team === team).sort((a, b) => a.pos.distanceTo(best.pos) - b.pos.distanceTo(best.pos))[0];
      warCallAir(team, best.pos.x, best.pos.z, by || null);
    }
  }
}

// ---------------------------------------------------------------------
//  畫面:旗子、HUD、部署畫面、地圖、雷達
// ---------------------------------------------------------------------
function warVisuals(dt) {
  for (const f of WAR.flags) {
    if (!f.mesh) continue;
    const m = f.mesh, col = f.own ? (f.own === 'CT' ? 0x3a7bff : 0xff4a2a) : 0xeeeeee, open = warOpenFlag(f);
    m.cm.color.setHex(col); m.cm.emissive.setHex(f.own === 'CT' ? 0x0a1a40 : f.own === 'T' ? 0x401008 : 0x222222);
    m.cloth.position.y = 1 + 6.3 * Math.min(1, Math.abs(f.prog));
    m.cloth.rotation.y = Math.sin(game.time * 2 + f.i) * 0.35;
    m.ring.visible = open;
    const rc = f.cap === 'both' ? 0xffd040 : f.cap === 'CT' ? 0x5a9bff : f.cap === 'T' ? 0xff6a4a : f.own === 'CT' ? 0x5a9bff : f.own === 'T' ? 0xff6a4a : 0xffffff;
    m.rm.color.setHex(rc); m.rm.opacity = f.cap ? 0.75 + 0.2 * Math.sin(game.time * 6) : 0.4;
  }
}
function warEnsureBar() {
  let el = $('warBar');
  if (!el) {
    el = document.createElement('div'); el.id = 'warBar';
    el.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:6;pointer-events:none;font:600 14px system-ui,sans-serif;color:#fff;text-align:center;text-shadow:0 1px 2px #000';
    document.body.appendChild(el);
  }
  return el;
}
function warHUD() {
  const el = warEnsureBar();
  const tip = document.querySelector('.brMapTip'); if (tip && !tip._w) { tip._w = 1; tip._br = tip.textContent; tip.textContent = 'M 關閉 · 圓圈:據點 (藍=' + teamName('CT') + '、紅=' + teamName('T') + '、白=中立、暗=尚未開放) · 亮點:隊友 · 方塊:車輛'; }
  if (!isWar() || !inGame() || !WAR.flags.length) { el.classList.add('hide'); warDeployUI(false); return; }
  el.classList.remove('hide'); $('brInfo').classList.add('hide');
  const tb = $('tBuy'); if (tb && tb.textContent !== '地圖') tb.textContent = '地圖';
  const p = player, t = game.time, rush = warRush();
  const tkBox = (tm) => `<span style="display:inline-block;min-width:74px;padding:3px 8px;border-radius:6px;background:${tm === 'CT' ? 'rgba(40,90,190,.8)' : 'rgba(180,50,30,.8)'}">${warWW2() ? teamName(tm) : tm === 'CT' ? 'CT' : 'T'}${warLeader() ? ' 指揮官 ♥' : ''} <b style="font-size:18px">${rush && tm !== WAR.atk ? '守' : WAR.tk[tm]}</b></span>`;
  const flags = WAR.flags.map(f => {
    const open = warOpenFlag(f), bg = f.own === 'CT' ? '#3a7bff' : f.own === 'T' ? '#ff4a2a' : 'rgba(230,230,230,.85)';
    const bd = f.cap === 'both' ? '#ffd040' : f.cap ? teamCol(f.cap) : 'rgba(0,0,0,.5)';
    return `<span style="display:inline-block;width:26px;height:26px;line-height:26px;margin:0 2px;border-radius:50%;background:${bg};border:2px solid ${bd};color:${f.own ? '#fff' : '#222'};font-weight:800;opacity:${open ? 1 : 0.35}">${f.id}</span>`;
  }).join('');
  let sub = warLeader() ? `擊殺敵方指揮官 ★ · 剩餘 ${fmtT(WAR.endT - t)}` : rush ? `第 ${Math.min(WAR.sector + 1, WAR.M.sectors.length)} / ${WAR.M.sectors.length} 區 · 剩餘 ${fmtT(WAR.endT - t)}` : `剩餘 ${fmtT(WAR.endT - t)}`;
  const ar = WAR.air[p.team] - t;
  sub += ar > 0 ? ` · 空襲 ${Math.ceil(ar)}s` : ' · <b style="color:#8f8">空襲就緒 (B)</b>';
  if (p.alive) {
    const f = WAR.flags.find(f => warOpenFlag(f) && Math.hypot(p.pos.x - f.x, p.pos.z - f.z) < WAR_CAP_R && Math.abs(p.pos.y - f.y) < 8);
    if (f) {
      const pr = Math.round(Math.abs(f.prog) * 100), side = f.prog > 0 ? 'CT' : f.prog < 0 ? 'T' : null;
      sub = (f.cap === 'both' ? `<b style="color:#ffd040">${f.id} ${f.name} — 爭奪中!</b>` : f.own === p.team && Math.abs(f.prog) >= 1 ? `${f.id} ${f.name} — 已佔領` : `佔領 ${f.id} ${f.name} <b style="color:${teamCol(side)}">${pr}%</b>`) + ' · ' + sub;
    }
    if (p.veh && p.veh.K.tank) { const v = p.veh, rl = v.reloadT - game.time; sub += ` · 坦克${p.seat === 0 ? '' : '乘客'} · 裝甲 ${Math.max(0, Math.ceil(v.hp / v.K.hp * 100))}%` + (p.seat === 0 ? ` · 主砲 ${rl > 0 ? '<b style="color:#ff9a50">裝填 ' + rl.toFixed(1) + 's</b>' : '<b style="color:#8f8">就緒</b>'}` : '') + ' · F 下車'; }
    else if (p.veh) sub += ` · ${p.seat === 0 ? '駕駛' : '乘客'} ${Math.round(Math.abs(p.veh.spd) * 3.6)} km/h · 車況 ${Math.max(0, Math.ceil(p.veh.hp))}% · F 下車`;
    else if (vehNear(p)) sub += ' · 按 <b>F</b> 上車';
  }
  const tc = $('tCar'); if (tc) { const on = !!(p.alive && (p.veh || vehNear(p))); tc.classList.toggle('hide', !on); const lab = p.veh ? '下車<br><small>F</small>' : '上車<br><small>F</small>'; if (tc._l !== lab) { tc._l = lab; tc.innerHTML = lab; } }
  const ta = $('tAir'); if (ta) ta.classList.toggle('hide', !(p.alive && ar <= 0 && !p.downed));
  const tm = $('tMed'); if (tm) tm.classList.toggle('hide', !(p.alive && !p.downed && p.warCls === 'medic'));
  sub = warPlusHUD(p, sub);
  const html = `<div>${tkBox('CT')} ${flags} ${tkBox('T')}</div><div style="margin-top:4px;font-size:13px">${sub}</div>`;
  if (el._h !== html) { el._h = html; el.innerHTML = html; }
  warDeployUI(!p.alive && game.state === 'live');
}
// 部署畫面:陣亡後選兵種、重生點 (鍵盤 1–4 兵種、5–9 重生點;也可以直接點)
function warDeployUI(on) {
  let el = $('warDeploy');
  if (!on) { if (el) el.classList.add('hide'); return; }
  if (!el) {
    el = document.createElement('div'); el.id = 'warDeploy';
    el.style.cssText = 'position:fixed;left:50%;bottom:9vh;transform:translateX(-50%);z-index:30;background:rgba(10,14,20,.82);border:1px solid rgba(255,255,255,.18);border-radius:10px;padding:10px 14px;color:#fff;font:600 13px system-ui,sans-serif;text-align:center;max-width:94vw';
    el.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-c],[data-sp]'); if (!b) return;
      e.preventDefault(); e.stopPropagation();
      if (b.dataset.c) warSel(b.dataset.c, null); else warSel(null, b.dataset.sp);
    });
    document.body.appendChild(el);
  }
  el.classList.remove('hide'); $('deadInfo').classList.add('hide');
  const left = WAR.deadAt ? Math.max(0, warRespOf(player) - (game.time - WAR.deadAt)) : 0;
  const opts = warSpawnOpts(player);
  const btn = (attr, v, lab, on, k) => `<span ${attr}="${v}" style="display:inline-block;margin:3px;padding:6px 10px;border-radius:6px;cursor:pointer;pointer-events:auto;background:${on ? '#d8a43a' : 'rgba(255,255,255,.12)'};color:${on ? '#111' : '#fff'}">${k ? `<small style="opacity:.7">${k}</small> ` : ''}${lab}</span>`;
  const cls = WAR_CLS_KEYS.map((k, i) => btn('data-c', k, `${warC(k).name}<br><small style="font-weight:400">${warC(k).desc}</small>`, player.warCls === k, i + 1)).join('');
  const sp = [btn('data-sp', 'auto', '自動 (最前線)', !player.warSp || player.warSp === 'auto', 6)].concat(opts.slice(0, 6).map((o, i) => btn('data-sp', o.key, o.name, player.warSp === o.key, i + 7 <= 9 ? i + 7 : ''))).join('');
  const html = `<div style="font-size:16px;color:#ffcf6a;margin-bottom:4px">${left > 0 ? Math.ceil(left) + ' 秒後部署' : '部署中…'}<small style="color:#bbb;font-size:12px"> (陣亡 ${player.deaths | 0} 次 · 等待 ${warRespOf(player)} 秒,最長 30 秒)</small></div><div>兵種</div><div>${cls}</div><div style="margin-top:4px">重生點</div><div>${sp}</div>`;
  if (el._h !== html) { el._h = html; el.innerHTML = html; }
}
function warSel(c, sp) {
  if (c && warClsSet()[c]) { player.warCls = c; if (NET.host) NET.ev({ t: 'wcl', i: player.nid, c }); }
  if (sp) player.warSp = sp;
  if (NET.client) NET.send({ t: 'wsel', c: player.warCls, sp: player.warSp || 'auto' });
  const el = $('warDeploy'); if (el) el._h = '';
}
function warDrawMap(g, X, sc) {
  for (const t of ['CT', 'T']) { const [x, z] = WAR.base[t] || [0, 0]; g.fillStyle = t === 'CT' ? 'rgba(58,123,255,.35)' : 'rgba(255,74,42,.35)'; g.beginPath(); g.arc(X(x), X(z), 14 * sc, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 12px system-ui'; g.textAlign = 'center'; g.fillText((warWW2() ? teamName(t) : t) + ' 基地', X(x), X(z) + 4); }
  for (const f of WAR.flags) {
    g.globalAlpha = warOpenFlag(f) ? 1 : 0.4;
    g.fillStyle = f.own === 'CT' ? '#3a7bff' : f.own === 'T' ? '#ff4a2a' : '#ddd'; g.strokeStyle = f.cap === 'both' ? '#ffd040' : '#000'; g.lineWidth = 2;
    g.beginPath(); g.arc(X(f.x), X(f.z), Math.max(9, WAR_CAP_R * sc), 0, TAU); g.fill(); g.stroke();
    g.fillStyle = f.own ? '#fff' : '#222'; g.font = 'bold 14px system-ui'; g.textAlign = 'center'; g.fillText(f.id, X(f.x), X(f.z) + 5);
    g.globalAlpha = 1;
  }
  for (const s of WAR.strikes) { g.strokeStyle = '#ff3020'; g.lineWidth = 2; g.beginPath(); g.arc(X(s.x), X(s.z), 12 * sc, 0, TAU); g.stroke(); }
  if (warLeader()) for (const a of actors) if (a.isLeader && a.alive) { g.fillStyle = a.team === player.team ? '#7fd0ff' : '#ffd040'; g.strokeStyle = '#000'; g.lineWidth = 2; g.font = 'bold 22px system-ui'; g.textAlign = 'center'; g.strokeText('★', X(a.pos.x), X(a.pos.z) + 8); g.fillText('★', X(a.pos.x), X(a.pos.z) + 8); }
  for (const a of actors) if (a !== player && a.alive && a.team === player.team) { g.fillStyle = a.squad === player.squad ? '#7fff7f' : '#8fd0ff'; g.beginPath(); g.arc(X(a.pos.x), X(a.pos.z), 3, 0, TAU); g.fill(); }
  warPlusMap(g, X, sc);
}
function warRadar(c) {
  if (!isWar()) return;
  vehRadar(c);
  for (const f of WAR.flags) {
    if (!warOpenFlag(f)) continue;
    c.strokeStyle = f.own === 'CT' ? 'rgba(80,140,255,.95)' : f.own === 'T' ? 'rgba(255,90,60,.95)' : 'rgba(255,255,255,.9)'; c.lineWidth = 1.2;
    c.beginPath(); c.arc(f.x, f.z, WAR_CAP_R, 0, TAU); c.stroke();
  }
  for (const s of WAR.strikes) { c.strokeStyle = 'rgba(255,40,30,.9)'; c.lineWidth = 1.5; c.beginPath(); c.arc(s.x, s.z, 10, 0, TAU); c.stroke(); }
  warPlusRadar(c);
}

// ---------------------------------------------------------------------
//  電腦:小隊戰術
//  每個小隊挑一個目標據點 (各小隊盡量分散),先到側翼集結點會合,
//  人到齊 (或等太久) 才一起衝;靠近時丟煙霧彈掩護。防守時散開找掩護守著
// ---------------------------------------------------------------------
function warFlagScore(b, f, sq) {
  const d = Math.hypot(f.x - b.pos.x, f.z - b.pos.z);
  let s = -d * 0.5 + rand(0, 50);
  if (f.own !== b.team) s += 90;
  if (f.own === b.team && f.cap === 'both') s += 140;
  if (f.own === b.team && Math.abs(f.prog) < 1) s += 80;
  if (warRush() && b.team !== WAR.atk && f.own === b.team) s += 60;              // 守方:守住每個據點
  for (const k in WAR.sq) { const P = WAR.sq[k]; if (P && +k !== sq && P.team === b.team && P.flag === f) s -= 45; }
  return s;
}
function warPickFlag(b, sq = b.squad) {
  let best = null, bs = -1e9;
  for (const f of WAR.flags) { if (!warOpenFlag(f)) continue; const s = warFlagScore(b, f, sq); if (s > bs) { bs = s; best = f; } }
  // 首領戰:敵方指揮部也是目標;己方佔的陣地越多、離得越近,越想直接去殺指揮官
  if (warLeader()) {
    const en = b.team === 'CT' ? 'T' : 'CT', L = warLeaderOf(en), h = warHQFlag(en);
    if (L && L.alive && h) {
      const own = WAR.flags.filter(f => f.own === b.team).length, d = Math.hypot(h.x - b.pos.x, h.z - b.pos.z);
      // 每三個小隊有一隊是突擊隊,專門繞過戰線去殺指揮官
      let s = -d * 0.25 + rand(0, 50) + 30 * (own - 3) + (d < 90 ? 160 : 0) + (sq % 3 === 0 ? 170 : 0);
      for (const k in WAR.sq) { const P = WAR.sq[k]; if (P && +k !== sq && P.team === b.team && P.flag === h) s -= 30; }
      if (s > bs) best = h;
    }
  }
  return best;
}
function warNavOk(x, z) {
  const s = NAV.step, ix = Math.round((x - (MAP.minX + 1)) / s), iz = Math.round((z - (MAP.minZ + 1)) / s);
  for (let r = 0; r <= 2; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const jx = ix + dx, jz = iz + dz; if (jx < 0 || jz < 0 || jx >= NAV.cols || jz >= NAV.rows) continue;
    const n = NAV.grid[jz * NAV.cols + jx]; if (n && n.n.length) return n;
  }
  return null;
}
function warPlanValid(P, team) {
  const f = P.flag;
  if (f.hq) { const L = warLeaderOf(f.own); return !!(L && L.alive) && game.time - P.t0 <= 110; } if (!warOpenFlag(f)) return false;
  if (game.time - P.t0 > 110) return false;
  if (P.def) return f.own === team;                               // 守的據點被拿走了 → 重新規劃
  return !(f.own === team && Math.abs(f.prog) >= 0.99 && f.cap !== 'both');
}
function warSquadPlan(b) {
  const sq = b.squad, t = game.time;
  let P = WAR.sq[sq];
  if (P && !warPlanValid(P, b.team)) { delete WAR.sq[sq]; P = null; }
  const mates = actors.filter(a => a.alive && a.squad === sq && !a.isHostage);
  if (!P) {
    const f = warPickFlag(b, sq); if (!f) return null;
    const def = f.own === b.team && Math.abs(f.prog) >= 0.99;
    const cx = mates.reduce((s, a) => s + a.pos.x, 0) / Math.max(1, mates.length), cz = mates.reduce((s, a) => s + a.pos.z, 0) / Math.max(1, mates.length);
    const dist = Math.hypot(cx - f.x, cz - f.z), side = Math.random() < 0.5 ? -1 : 1;
    let ang = Math.atan2(cz - f.z, cx - f.x) + side * rand(0.35, 0.85), rally = null;
    if (!def && dist > 75 && !warLeader()) {
      for (let k = 0; k < 10 && !rally; k++) {
        const a = ang + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.18, x = f.x + Math.cos(a) * 44, z = f.z + Math.sin(a) * 44;
        if (x > MAP.minX + 6 && x < MAP.maxX - 6 && z > MAP.minZ + 6 && z < MAP.maxZ - 6 && warNavOk(x, z)) { rally = [x, z]; ang = a; }
      }
    }
    P = WAR.sq[sq] = { team: b.team, flag: f, rally, ang, def, phase: rally ? 'gather' : 'go', t0: t, smoke: 0 };
  }
  if (P.phase === 'gather') {
    const near = mates.filter(a => Math.hypot(a.pos.x - P.rally[0], a.pos.z - P.rally[1]) < 18).length;
    if (near >= Math.min(3, mates.length) || t - P.t0 > 40 || (P.flag.own === b.team && P.flag.cap === 'both')) P.phase = 'go';
  }
  return P;
}
function warNextGoal(b) {
  // 首領戰:指揮官守在掩體裡,兩名衛兵在指揮部周圍
  if (warLeader() && (b.isLeader || b.warGuard) && WAR.M.hq) {
    const [x, z] = WAR.M.hq[b.team], fz = b.team === 'CT' ? -1 : 1;
    if (b.isLeader) b.curGoal = { p: [x, z], hold: 30, face: [x, z + fz * 60] };
    else { const a = Math.random() * TAU, r = rand(6, 14); b.curGoal = { p: [x + Math.cos(a) * r, z + Math.sin(a) * r], hold: rand(15, 30), face: [x + Math.cos(a) * 60, z + fz * 60] }; b.campCrouch = Math.random() < 0.5; }
    setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]); return;
  }
  const P = warSquadPlan(b); if (!P) return;
  const f = P.flag;
  if (P.phase === 'gather') {
    const a = Math.random() * TAU, r = rand(1, 6);
    b.curGoal = { p: [P.rally[0] + Math.cos(a) * r, P.rally[1] + Math.sin(a) * r], flag: f, hold: rand(2, 4), face: [f.x, f.z] };
  } else {
    // 從集結點的方向切進據點;守方在據點周圍散開
    const a = P.def ? Math.random() * TAU : P.ang + rand(-0.7, 0.7), r = P.def ? rand(4, WAR_CAP_R + 6) : rand(2, WAR_CAP_R - 3);
    b.curGoal = { p: [f.x + Math.cos(a) * r, f.z + Math.sin(a) * r], flag: f, hold: P.def ? rand(10, 20) : rand(6, 12), face: P.def ? [f.x + Math.cos(a) * 60, f.z + Math.sin(a) * 60] : null };
    if (P.def) b.campCrouch = Math.random() < 0.6;
  }
  if (CUR_MAP === 'somme') smGoalFix(b.curGoal.p);
  setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]);
}
// 坦克要開去的據點
function warTankDest(b) { const f = warPickFlag(b); if (!f) return null; const a = Math.random() * TAU, r = rand(4, 14); return [f.x + Math.cos(a) * r, f.z + Math.sin(a) * r]; }
function warThink(b) {
  const t = game.time; if (t < (b.warChkT || 0)) return; b.warChkT = t + 1.2;
  if (b.veh || (b.curGoal && b.curGoal.board) || b.isLeader || b.warGuard) return;
  warBotMed(b);
  if (warBotRevive(b)) return;
  const P = WAR.sq[b.squad], g = b.curGoal;
  if (P && !warPlanValid(P, b.team)) { delete WAR.sq[b.squad]; b.curGoal = null; b.path = null; b.holdUntil = 0; return; }
  // 小隊從會合轉成進攻 → 立刻出發
  if (P && P.phase === 'go' && g && g.flag === P.flag && g.hold && g.hold < 5 && !P.def && Math.hypot(g.p[0] - P.flag.x, g.p[1] - P.flag.z) > WAR_CAP_R + 4) { b.curGoal = null; b.path = null; b.holdUntil = 0; return; }
  // 衝鋒時在半路丟煙霧彈遮住守方視線
  if (P && P.phase === 'go' && !P.def && b.nades.smoke && P.smoke < 2 && (!b.targetVis || Math.random() < 0.3)) {
    const f = P.flag, d = Math.hypot(f.x - b.pos.x, f.z - b.pos.z);
    if (d < 45 && d > 14 && warEnemyNear(b.team, f.x, f.z, 32)) {
      const k = Math.min(0.6, 18 / d), x = b.pos.x + (f.x - b.pos.x) * k, z = b.pos.z + (f.z - b.pos.z) * k;
      botThrow(b, x, terrainH(x, z) + 1, z, 'smoke'); P.smoke++;
    }
  }
}
// 進攻中的小隊成員:交火時也繼續往據點推進 (拿火箭筒的時候除外)
function warPush(b) {
  const P = WAR.sq[b.squad]; if (!P || P.phase !== 'go' || P.def || b.slot === 4) return false;
  return Math.hypot(P.flag.x - b.pos.x, P.flag.z - b.pos.z) > 5;
}
// 工兵:看到敵方車輛就換火箭筒
function warKeepRPG(b) {
  const w = b.weapons[4]; if (!w || w.def.type !== 'rpg' || b.veh) return false;
  const T = b.target; if (!T || !T.alive || !b.targetVis || !T.veh || T.veh.dead) return false;
  const d = Math.hypot(T.pos.x - b.pos.x, T.pos.z - b.pos.z);
  return d > 9 && d < 120 && (w.clip + w.res) > 0;
}
function warBotRPG(b) {
  const keep = warKeepRPG(b);
  if (keep && b.slot !== 4) switchSlot(b, 4);
  if (b.slot === 4) { const w = b.weapons[4]; if (w && w.clip === 0 && w.res > 0) startReload(b); }
  return keep;
}
// 火箭彈:瞄車身、算提前量和下墜
function warRpgAim(b, tg) {
  const v = tg.veh; if (!v) return null;
  const ex = b.pos.x, ey = b.pos.y + b.eyeH, ez = b.pos.z, d = Math.hypot(v.pos.x - ex, v.pos.z - ez), tof = d / PROJ.rpg.spd;
  const px = v.pos.x - Math.sin(v.yaw) * v.spd * tof, pz = v.pos.z - Math.cos(v.yaw) * v.spd * tof, py = v.pos.y + 1.0 + 0.5 * PROJ.rpg.grav * tof * tof;
  return [yawTo(px - ex, pz - ez), Math.atan2(py - ey, d)];
}

// ---------------------------------------------------------------------
//  連線
// ---------------------------------------------------------------------
function warNetStart() { return { C: actors.map(a => WAR_CLS_KEYS.indexOf(a.warCls)), b: [WAR.base.CT, WAR.base.T], e: Math.round(WAR.endT), w: warNet(), bb: barrelNetState(), m: WAR.mode, L: actors.filter(a => a.isLeader).map(a => a.nid) }; }
function warNet() { const t = game.time; return [WAR.tk.CT, WAR.tk.T, ...WAR.flags.map(f => [f.own === 'CT' ? 1 : f.own === 'T' ? 2 : 0, Math.round(f.prog * 100), f.cap === 'both' ? 3 : f.cap === 'CT' ? 1 : f.cap === 'T' ? 2 : 0]), [WAR.sector, Math.max(0, Math.ceil(WAR.air.CT - t)), Math.max(0, Math.ceil(WAR.air.T - t)), Math.round(WAR.endT)]]; }
function warFromNet(W) {
  if (!W || !WAR.flags.length) return;
  WAR.tk.CT = W[0]; WAR.tk.T = W[1];
  WAR.flags.forEach((f, i) => { const r = W[2 + i]; if (!r) return; f.own = [null, 'CT', 'T'][r[0]]; f.prog = r[1] / 100; f.cap = [null, 'CT', 'T', 'both'][r[2]]; });
  const x = W[2 + WAR.flags.length];
  if (x) { WAR.sector = x[0]; WAR.air.CT = game.time + x[1]; WAR.air.T = game.time + x[2]; if (x[3]) { WAR.endT = x[3]; game.roundEnd = x[3]; } }
}
function warClientStart(d) {
  if (!d) return;
  WAR.recSaved = null; for (const a of actors) { a.revives = 0; a.heals = 0; a.planes = 0; a.decap = false; }
  WAR.mode = d.m === 'rush' || d.m === 'leader' ? d.m : 'conq'; WAR.atk = 'CT'; WAR.sector = 0; WAR.sq = {}; WAR.leaderKill = '';
  for (const a of actors) a.isLeader = !!(d.L && d.L.includes(a.nid));
  if (Array.isArray(d.C)) d.C.forEach((k, i) => { if (actors[i] && actors[i] !== player && WAR_CLS_KEYS[k]) actors[i].warCls = WAR_CLS_KEYS[k]; });
  if (warLeader() && typeof smStart === 'function') smStart();
  warBuildFlags(); vehClear(); barrelSpawnAll(); barrelApplyState(d.bb); warPlusStart();
  WAR.endT = d.e; WAR.winner = null; WAR.deadAt = 0; game.roundEnd = d.e;
  warWarmup();
  warFromNet(d.w);
  if (player) { player.warCls = player.warCls || 'assault'; player.warSp = 'auto'; }
}
// 主機收到客人的事件
function warNetIn(a, d) {
  if (d.t === 'wsel') { if (WAR_CLS[d.c]) { a.warCls = d.c; NET.ev({ t: 'wcl', i: a.nid, c: d.c }); } a.warSp = typeof d.sp === 'string' ? d.sp.slice(0, 12) : 'auto'; return true; }
  if (d.t === 'air') { if (a.alive && isFinite(d.x) && isFinite(d.z)) warCallAir(a.team, +d.x, +d.z, a); return true; }
  return warPlusNetIn(a, d);
}
// 客人收到主機的事件
function warNetEv(d) {
  if ((d.t === 'smt' || d.t === 'smb' || d.t === 'sma') && typeof smNetEv === 'function') return smNetEv(d);
  if (d.t === 'as') { const by = d.n >= 0 ? actors[d.n] || null : null; warStrikeAdd(d.tm, d.x, d.z, d.y, game.time, by); return true; }
  if (d.t === 'wcl') { const a = actors[d.i]; if (a && a !== player && WAR_CLS[d.c]) a.warCls = d.c; return true; }
  if (d.t === 'wsec') { WAR.sector = d.s; HUD.center(`進入第 ${d.s + 1} / ${WAR.M.sectors.length} 區`, d.m, 4, '#ffcf6a'); return true; }
  return warPlusNetEv(d);
}
addEventListener('keydown', e => {
  if (!isWar() || !inGame() || e.repeat) return;
  if (e.code === 'KeyM') { brShowMap(!BR.mapOpen); e.preventDefault(); return; }
  // B:呼叫空襲 (戰爭模式沒有購買選單)
  if (e.code === 'KeyB') { e.preventDefault(); e.stopImmediatePropagation(); warAirReq(); return; }
  if (player && !player.alive && game.state === 'live') {
    const dig = /^Digit\d$/.test(e.code) ? +e.code.slice(5) : -1;
    if (dig >= 1 && dig <= 5) warSel(WAR_CLS_KEYS[dig - 1], null);
    else if (dig === 6) warSel(null, 'auto');
    else if (dig >= 7 && dig <= 9) { const o = warSpawnOpts(player)[dig - 7]; if (o) warSel(null, o.key); }
  }
}, true);
