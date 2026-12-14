'use strict';
// ======================================================================
//  屍潮求生:4 名倖存者合作,從起點穿過屍群,經過補給點抵達撤離點,撐到救援抵達
//  普通殭屍成群追人;特殊殭屍:撲咬者 (撲倒壓制)、爆裂者 (爆開噴屍液引來屍群)、
//  酸液者 (遠處吐酸液)、巨屍 (血厚、重拳擊飛)。倒地可用手槍自保,隊友按住 E 救起
//  連線:殭屍是一池固定數量的角色,死了就回收、在看不到的地方重生 (快照照常同步)
// ======================================================================
const isZm = () => game.mode === 'zm';
const ZM_MAPS = ['dust', 'town', 'harbor'];
// 難度:普通殭屍抓一下的傷害、撲咬每下傷害、屍潮數量與間隔、平時遊蕩的數量、巨屍血量倍率、撤離倒數
const ZM_D = {
  easy: { dmg: 2, pin: 3, horde: 14, gap: [100, 140], amb: 10, bruteHp: 0.7, fin: 75, sp: [40, 60] },
  normal: { dmg: 3, pin: 5, horde: 20, gap: [80, 115], amb: 14, bruteHp: 1, fin: 90, sp: [28, 45] },
  hard: { dmg: 6, pin: 8, horde: 28, gap: [65, 90], amb: 18, bruteHp: 1.5, fin: 110, sp: [20, 32] },
};
const zmD = () => ZM_D[game.diff] || ZM_D.normal;
const ZK = {
  common: { name: '殭屍', hp: 50, run: 5.6, walk: 1.0, reach: 1.4, rate: 1.0, wid: '抓咬', skins: [5, 6, 7] },
  leaper: { name: '撲咬者', hp: 250, run: 6.6, walk: 2.5, reach: 1.4, rate: 0.9, wid: '撲咬', skin: 8 },
  bloater: { name: '爆裂者', hp: 60, run: 3.0, walk: 1.2, reach: 2.0, rate: 1.2, wid: '屍液', skin: 9 },
  spitter: { name: '酸液者', hp: 120, run: 5.0, walk: 1.6, reach: 1.4, rate: 1.0, wid: '酸液', skin: 10 },
  brute: { name: '巨屍', hp: 3200, run: 5.9, walk: 3.0, reach: 2.4, rate: 1.5, wid: '巨屍重拳', skin: 11 },
};
const ZM_HEAL_T = 4, ZM_REV_T = 4;
const ZM_TIER = [['m3', 'ump45', 'p90'], ['ak47', 'm4a1', 'xm1014', 'scout'], ['m249', 'awp', 'sg552', 'aug']];
const ZM = { pts: [], stage: 0, finEnd: 0, finT0: 0, cpT: 0, hordeT: 0, hordeLeft: 0, hordeSpT: 0, hordeSpot: null, hordeSpotT: 0, ambT: 0, spT: {}, spec: {}, brute: null, brute1: false, brute2: false, pools: [], spits: [], meshes: [], win: false, endMsg: '' };
const zmSv = () => actors.filter(a => a.team === 'CT' && !a.isHostage);
const zmStanding = s => s.alive && !s.downed && !s.zmPin;

// ---------------------------------------------------------------------
//  外觀:殭屍皮膚、衣服沾血 (加在 T 陣營外觀清單後面,選單不會列出)
// ---------------------------------------------------------------------
{
  const B = SKINS.T.length;
  ZK.common.skins = [B, B + 1, B + 2]; ZK.leaper.skin = B + 3; ZK.bloater.skin = B + 4; ZK.spitter.skin = B + 5; ZK.brute.skin = B + 6;
  const zs = (o) => Object.assign({ zkind: 'common', face: 'zombie', head: 'none', noVest: true, gore: true, vest: [0.3, 0.3, 0.3], gear: [0.2, 0.18, 0.15], hair: [0.12, 0.1, 0.08], boots: [0.12, 0.1, 0.08], skin: [0.46, 0.47, 0.4] }, o, { glove: o.skin || [0.46, 0.47, 0.4], hat: o.skin || [0.46, 0.47, 0.4] });
  SKINS.T.push(
    zs({ name: '殭屍 (上班族)', shirt: { color: [0.62, 0.6, 0.52], plain: true }, pants: { color: [0.17, 0.17, 0.2], plain: true } }),
    zs({ name: '殭屍 (工人)', shirt: { color: [0.22, 0.3, 0.42], plain: true }, pants: { color: [0.26, 0.3, 0.38], plain: true }, skin: [0.5, 0.48, 0.42], hair: [0.3, 0.22, 0.12] }),
    zs({ name: '殭屍 (路人)', shirt: { color: [0.48, 0.34, 0.24], plain: true }, pants: { color: [0.3, 0.27, 0.2], plain: true }, skin: [0.43, 0.45, 0.39], hair: [0.05, 0.05, 0.05] }),
    zs({ zkind: 'leaper', name: '撲咬者', shirt: { color: [0.16, 0.17, 0.19], plain: true }, pants: { color: [0.12, 0.12, 0.14], plain: true }, skin: [0.42, 0.42, 0.4], head: 'hood', hat: [0.15, 0.16, 0.18] }),
    zs({ zkind: 'bloater', name: '爆裂者', shirt: { color: [0.5, 0.48, 0.32], plain: true }, pants: { color: [0.3, 0.26, 0.2], plain: true }, skin: [0.52, 0.52, 0.36], scale: [1.38, 1.0, 1.42] }),
    zs({ zkind: 'spitter', name: '酸液者', shirt: { color: [0.34, 0.2, 0.3], plain: true }, pants: { color: [0.2, 0.15, 0.2], plain: true }, skin: [0.48, 0.5, 0.34], hair: [0.35, 0.3, 0.12] }),
    zs({ zkind: 'brute', name: '巨屍', shirt: { color: [0.5, 0.5, 0.4], plain: true }, pants: { color: [0.22, 0.2, 0.18], plain: true }, skin: [0.48, 0.44, 0.4], scale: 1.45 }),
  );
  // 讓上衣跟皮膚同色 (巨屍沒穿上衣)
  SKINS.T[SKINS.T.length - 1].shirt.color = SKINS.T[SKINS.T.length - 1].skin;
}
const zmScaleOf = sk => !sk || !sk.scale ? 1 : Array.isArray(sk.scale) ? sk.scale[1] : sk.scale;

// ---------------------------------------------------------------------
//  音效 (合成):低吼、攻擊、屍潮尖叫、撲咬者尖嘯、巨屍怒吼、爆開、吐酸
// ---------------------------------------------------------------------
function zBP(a, sr, f, q) {
  const w = TAU * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, a1 = -2 * Math.cos(w), a2 = 1 - al, o = new Float32Array(a.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < a.length; i++) { const x = a[i], y = (al * x - al * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] = y; }
  return o;
}
function zVoice(sr, dur, f0, f1, o = {}) {
  const n = Math.max(1, Math.floor(sr * dur)), src = new Float32Array(n), rough = o.rough == null ? 0.5 : o.rough, vib = o.vib || 6;
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, k = t / dur, f = (f0 + (f1 - f0) * k) * (1 + Math.sin(t * TAU * vib) * 0.05 + (Math.random() - 0.5) * 0.1 * rough);
    ph += f / sr; const saw = (ph % 1) * 2 - 1;
    const env = Math.min(1, t / (o.att || 0.05)) * Math.min(1, (dur - t) / (o.rel || 0.2));
    src[i] = (saw * (1 - rough * 0.5) + DSP.wn() * rough * 0.6) * env;
  }
  const out = new Float32Array(n);
  for (const [f, q, g] of o.form || [[480, 3, 1], [1100, 4, 0.55], [2400, 5, 0.2]]) { const b = zBP(src, sr, f, q); for (let i = 0; i < n; i++) out[i] += b[i] * g; }
  return DSP.norm(DSP.drive(out, o.drive || 2), 0.9);
}
SFX.zGroan = [6, sr => zVoice(sr, rand(0.9, 1.6), rand(70, 100), rand(50, 80), { rough: 0.55, vib: rand(4, 8), form: [[rand(380, 540), 3, 1], [rand(900, 1250), 4, 0.5], [2300, 5, 0.2]] })];
SFX.zAttack = [4, sr => zVoice(sr, rand(0.35, 0.55), rand(140, 190), rand(90, 120), { rough: 0.7, att: 0.02, rel: 0.1, drive: 3 })];
SFX.zScream = [2, sr => { const o = DSP.arr(sr, 3.4); for (let k = 0; k < 6; k++) DSP.mix(o, zVoice(sr, rand(1.6, 2.6), rand(220, 330), rand(120, 180), { rough: 0.8, att: 0.12, rel: 0.8, drive: 3, form: [[rand(700, 900), 3, 1], [rand(1500, 1900), 4, 0.7], [3000, 5, 0.3]] }), rand(0, 0.6) * sr, rand(0.5, 1)); return DSP.norm(o, 0.9); }];
SFX.zLeap = [2, sr => zVoice(sr, 0.7, 380, 640, { rough: 0.6, att: 0.03, rel: 0.25, drive: 3, form: [[900, 3, 1], [2000, 4, 0.8], [3200, 5, 0.4]] })];
SFX.zRoar = [1, sr => { const o = DSP.arr(sr, 2.8); DSP.mix(o, zVoice(sr, 2.5, 58, 38, { rough: 0.9, vib: 9, att: 0.15, rel: 0.9, drive: 4, form: [[300, 2, 1], [650, 3, 0.7], [1400, 4, 0.3]] }), 0, 1); DSP.mix(o, sN(sr, 2.4, { type: 'lp', f0: 180, decay: 1.2, attack: 0.2 }), 0, 0.6); return DSP.norm(o, 0.95); }];
SFX.zSplat = [2, sr => { const o = DSP.arr(sr, 0.9); DSP.mix(o, sN(sr, 0.6, { type: 'lp', f0: 900, f1: 200, decay: 0.25, attack: 0.005 }), 0, 1); DSP.mix(o, sGR(sr, 0.6, { count: 30, glen: 0.03, f0: 300, f1: 1500 }), 0.02 * sr, 0.5); return DSP.norm(o, 0.9); }];
SFX.zSpit = [2, sr => { const o = DSP.arr(sr, 0.5); DSP.mix(o, sN(sr, 0.35, { type: 'bp', f0: 1400, f1: 500, q: 1.2, decay: 0.12, attack: 0.01 }), 0, 1); return DSP.norm(o, 0.8); }];
SFX.zAcid = [1, sr => { const o = DSP.arr(sr, 1.2); DSP.mix(o, sGR(sr, 1.1, { count: 60, glen: 0.02, f0: 600, f1: 2600 }), 0, 1); DSP.mix(o, sN(sr, 1.1, { type: 'hp', f0: 3000, decay: 0.5 }), 0, 0.4); return DSP.norm(o, 0.7); }];
function zmSnd(a, name, vol = 0.8, range = 9) { if (nearCam(a.pos, range * 6)) Snd.play(name, { pos: new V3(a.pos.x, a.pos.y + 1.5, a.pos.z), vol, range, curve: 1.5, rev: 0.12 }); }

// ---------------------------------------------------------------------
//  角色:倖存者 (CT) + 殭屍池 (T)
// ---------------------------------------------------------------------
function zmMake(kind) {
  const K = ZK[kind], skin = kind === 'common' ? pick(K.skins) : K.skin;
  const a = makeActor(K.name, 'T', true, skin);
  const sc = SKINS.T[skin].scale; a.zSeed = Math.random() * 100; a.zkind = kind; a.zScale = zmScaleOf(SKINS.T[skin]); a.zW = Array.isArray(sc) ? sc[0] : a.zScale; a.squad = 100; a.model.visible = false; a.weapons = [null, null, null, null, null];
  actors.push(a); return a;
}
function zmSetupActors() {
  const names = shuffle(BOT_NAMES.slice()), hum = [{ me: 1 }];
  if (NET.host) for (const m of NET.members) if (m.ok) hum.push({ m });
  const pskin = game.skin >= 0 && game.skin < 4 ? game.skin : Math.floor(Math.random() * 4);
  for (let i = 0; i < Math.max(4, hum.length); i++) {
    const h = hum[i]; let a;
    if (h && h.me) a = player = makeActor(NET.active ? NET.name : '你', 'CT', false, pskin);
    else { a = makeActor(names.pop() || 'Bot' + i, 'CT', true, i % 4); if (h) a.reservedFor = h.m; }
    a.squad = 0; actors.push(a);
  }
  const nC = typeof TOUCH !== 'undefined' && TOUCH.on ? 26 : 36;
  for (let i = 0; i < nC; i++) zmMake('common');
  for (const k of ['leaper', 'bloater', 'spitter', 'brute']) ZM.spec[k] = zmMake(k);
  ZM.brute = ZM.spec.brute;
  for (const a of actors) { a.skill = DIFF[game.diff]; a.alive = false; }
  return pskin;
}
function zmLoadout(a, prim) {
  a.weapons = [null, null, null, null, null];
  giveWeapon(a, 'knife'); const pw = giveWeapon(a, 'usp'); pw.res = 120;
  if (prim) { const w = giveWeapon(a, prim); w.res = (w.def.mag || 30) * 5; }
  a.nades = { he: 1, flash: 0, smoke: 0 }; a.nadeSel = 'he'; syncNades(a);
  a.armor = 0; a.helmet = false; a.hasKit = false; a.money = 0; a.zKit = true;
  a.slot = prim ? 0 : 1; a.lastSlot = 1;
}
function zmSpawnSurv(a, x, z, yaw, hp, prim) {
  const y = topGround(x, z);
  a.pos.set(x, y, z); a.vel.set(0, 0, 0); a.tp = (a.tp | 0) + 1; a.inp = null; a.yaw = yaw; a.pitch = 0; a.punchP = a.punchY = 0;
  a.hp = hp; a.alive = true; a.downed = false; a.crouch = false; a.height = STAND_H; a.eyeH = STAND_EYE; a.onGround = true; a.drop = null;
  a.reloading = false; a.zoom = 0; a.nextFire = 0; a.switchEnd = 0; a.silEnd = 0; a.accum = 0; a.deathT = 0; a.sched = []; a.burstQueue = 0;
  a.blindUntil = 0; a.planting = null; a.target = null; a.targetVis = false; a.path = null; a.goals = []; a.holdUntil = 0; a.curGoal = null; a.pickGoal = null; a.order = null;
  a.zmPin = null; a.zHeal = 0; a.zDowns = 0; a.zBile = 0; a.zBleed = 0; a.revivedBy = null; a.reviving = null; a.downEnd = 0; a.downBy = null;
  if (prim !== undefined) zmLoadout(a, prim);
  a.model.visible = a !== player; a.model.position.copy(a.pos); a.model.rotation.set(0, a.yaw, 0);
  switchSlot(a, bestSlot(a), true);
  if (a === player) { resetSpectator(); $('deadInfo').classList.add('hide'); VM.setSil(false); }
}

// ---------------------------------------------------------------------
//  路線:起點 → 補給點 1 → 補給點 2 → 撤離點 (用地圖的包點與兩隊出生點)
// ---------------------------------------------------------------------
function zmBuildRoute() {
  const s = PTS.tsp, c = ['A', 'B', 'ctsp'].map(k => PTS[k]).filter(Boolean);
  // 排列三個點 (補給點 1、補給點 2、撤離點):後面的點不能落在前面走過的路段旁邊 (不然還沒到就先經過了),同條件下挑總路程較短的
  const segD = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1, k = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L, 0, 1); return Math.hypot(a[0] + dx * k - p[0], a[1] + dz * k - p[1]); };
  let best = null, bs = 1e9;
  const perms = c.length === 3 ? [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]] : [c.map((_, i) => i)];
  for (const o of perms) {
    const r = [s].concat(o.map(i => c[i]));
    let len = 0, bad = 0;
    for (let k = 1; k < r.length; k++) {
      len += Math.hypot(r[k][0] - r[k - 1][0], r[k][1] - r[k - 1][1]);
      for (let m = k + 1; m < r.length; m++) if (segD(r[m], r[k - 1], r[k]) < 20) bad++;
    }
    const sc = len + bad * 1000; if (sc < bs) { bs = sc; best = r; }
  }
  ZM.pts = best.map((p, i) => ({ x: p[0], z: p[1], kind: i === 0 ? 'start' : i === best.length - 1 ? 'end' : 'cp', name: i === 0 ? '起點' : i === best.length - 1 ? '撤離點' : '補給點 ' + i }));
  ZM.pts.forEach((P, i) => { P.i = i; P.y = topGround(P.x, P.z); P.kits = 4; });
}
// 補給箱 (彈藥箱 + 急救包) 與目標光柱
let ZM_GEO = null;
function zmMats() {
  if (ZM_GEO) return ZM_GEO;
  const c = makeCanvas(64, 64), g = c.getContext('2d');
  g.fillStyle = '#e8e6df'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#c4161c'; g.fillRect(24, 10, 16, 44); g.fillRect(10, 24, 44, 16);
  ZM_GEO = {
    can: new THREE.BoxGeometry(0.42, 0.26, 0.22), kit: new THREE.BoxGeometry(0.34, 0.12, 0.26), crate: new THREE.BoxGeometry(1.1, 0.5, 0.7),
    canM: std({ color: 0x4a5236, roughness: 0.6, metalness: 0.4 }), crateM: std({ color: 0x5b4a33, roughness: 0.9 }),
    kitM: std({ map: canvasTex(c, { srgb: true, repeat: false }), roughness: 0.6 }),
    beam: new THREE.CylinderGeometry(0.55, 0.55, 40, 16, 1, true),
    beamM: new THREE.MeshBasicMaterial({ color: 0x70ff90, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    pool: new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2),
    poolM: new THREE.MeshBasicMaterial({ color: 0x8cff2a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: false }),
    spitM: new THREE.SpriteMaterial({ map: TEX.spark, color: 0x9cff3a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }),
  };
  return ZM_GEO;
}
function zmAddMesh(m) { scene.add(m); ZM.meshes.push(m); return m; }
function zmBuildProps() {
  const M = zmMats();
  for (const P of ZM.pts) {
    if (P.kind === 'end') continue;
    // 補給箱放在旁邊不擋路的空地
    let x = P.x, z = P.z;
    for (let k = 0; k < 30; k++) { const a = Math.random() * TAU, r = rand(2, 4.5), xx = P.x + Math.cos(a) * r, zz = P.z + Math.sin(a) * r, yy = topGround(xx, zz); if (Math.abs(yy - P.y) < 0.4 && boxFree(xx, zz, 0.9, yy + 0.05, yy + 1.4)) { x = xx; z = zz; break; } }
    const y = topGround(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rand(0, TAU);
    const cr = new THREE.Mesh(M.crate, M.crateM); cr.position.y = 0.25; g.add(cr);
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(M.can, M.canM); m.position.set(-0.32 + (i % 2) * 0.62, 0.63, (i < 2 ? -0.13 : 0.13)); g.add(m); }
    const kits = [];
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(M.kit, M.kitM); m.position.set(-0.36 + i * 0.24, 0.81 + (i % 2) * 0.01, 0); m.rotation.y = rand(-0.2, 0.2); g.add(m); kits.push(m); }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    zmAddMesh(g); P.crate = { x, y, z, g, kits };
  }
  ZM.beam = zmAddMesh(new THREE.Mesh(M.beam, M.beamM)); ZM.beam.renderOrder = 5;
}
function zmCrateKits(P) { if (P.crate) P.crate.kits.forEach((m, i) => { m.visible = i < P.kits; }); }
function zmClear() {
  for (const m of ZM.meshes) scene.remove(m); ZM.meshes = [];
  for (const p of ZM.pools) scene.remove(p.mesh); ZM.pools = [];
  for (const s of ZM.spits) scene.remove(s.mesh); ZM.spits = [];
  ZM.beam = null;
  const b = $('zmBar'); if (b) b.classList.add('hide'); const tp = $('zmTeam'); if (tp) tp.classList.add('hide'); const bl = $('zmBile'); if (bl) bl.style.opacity = 0;
}
function zmGroundItems(P, list) {
  for (const id of list) {
    const d = WEAPONS[id]; if (!d) continue;
    let x = P.x, z = P.z;
    for (let k = 0; k < 20; k++) { const a = Math.random() * TAU, r = rand(1.5, 5), xx = P.x + Math.cos(a) * r, zz = P.z + Math.sin(a) * r, yy = topGround(xx, zz); if (Math.abs(yy - P.y) < 0.6 && boxFree(xx, zz, 0.3, yy + 0.05, yy + 1)) { x = xx; z = zz; break; } }
    spawnItem('weapon', id, new V3(x, topGround(x, z) + 0.4, z), new V3(), null, { def: d, clip: d.mag || 0, res: (d.mag || 30) * 4, sil: false, burst: false });
  }
}

// ---------------------------------------------------------------------
//  開局
// ---------------------------------------------------------------------
function zmStart() {
  game.round = 1;
  clearRoundObjects(); if (decals.length > 140) clearDecals();
  zmClear(); zmBuildRoute(); zmBuildProps();
  const t = game.time, D = zmD();
  Object.assign(ZM, { stage: 0, finEnd: 0, finT0: 0, cpT: 0, hordeT: t + rand(50, 70), hordeLeft: 0, hordeSpT: 0, hordeSpot: null, ambT: t + 2, brute1: false, brute2: false, win: false, endMsg: '', over: false });
  ZM.spT = { leaper: t + rand(30, 40), bloater: t + rand(40, 55), spitter: t + rand(55, 75) };
  const S = ZM.pts[0], sv = zmSv(), sp = spawnPoints('T');
  const face = yawTo(ZM.pts[1].x - S.x, ZM.pts[1].z - S.z);
  sv.forEach((a, i) => { a.kills = 0; a.deaths = 0; a.revives = 0; a.zSpec = 0; const p = sp[i] || [S.x + rand(-3, 3), S.z + rand(-3, 3)]; zmSpawnSurv(a, p[0], p[1], face, 100, a.isBot ? pick(['mp5', 'm3', 'ump45', 'tmp']) : 'mp5'); });
  for (const z of actors) if (z.zkind) { z.alive = false; z.model.visible = false; z.zDeadT = -99; z.kills = 0; z.deaths = 0; }
  zmGroundItems(S, ZM_TIER[0]);
  if (NET.host) NET.ev({ t: 'rd', rd: 1, ts: 'A', c: -1, sp: actors.map(a => [r2n(a.pos.x), r2n(a.pos.y), r2n(a.pos.z), r2n(a.yaw), a.alive ? 1 : 0, a.tp | 0]), zr: zmNetStart() });
  game.state = 'live'; game.freezeEnd = t; game.buyEnd = t; game.roundEnd = t + 3600;
  resetSpectator();
  zmIntro();
  $('deadInfo').classList.add('hide');
}
function zmIntro() {
  HUD.center('屍潮求生', `和隊友穿過屍群,經過補給點抵達撤離點 · H 急救包 · 按住 E 救起倒地隊友 · 補給箱按 E 補彈藥`, 8, '#a6f07a');
}

// ---------------------------------------------------------------------
//  殭屍:重生、思考、移動、攻撃
// ---------------------------------------------------------------------
function zmHiddenSpot(minD, maxD, ahead) {
  const sv = zmSv().filter(s => s.alive), N = NAV.nodes; if (!sv.length || !N.length) return null;
  const obj = ZM.pts[Math.min(ZM.stage + 1, ZM.pts.length - 1)];
  const objD = Math.min(...sv.map(s => Math.hypot(s.pos.x - obj.x, s.pos.z - obj.z)));
  for (let k = 0; k < 45; k++) {
    const n = N[(Math.random() * N.length) | 0]; let dmin = 1e9;
    for (const s of sv) dmin = Math.min(dmin, Math.hypot(n.x - s.pos.x, n.z - s.pos.z));
    if (dmin < minD || dmin > maxD) continue;
    if (ahead && k < 30 && Math.hypot(n.x - obj.x, n.z - obj.z) > objD + 6) continue;   // 多半出現在前進方向
    const y = n.y != null ? n.y : topGround(n.x, n.z);
    if (sv.some(s => los(s.pos.x, s.pos.y + s.eyeH, s.pos.z, n.x, y + 1.5, n.z) || los(s.pos.x, s.pos.y + s.eyeH, s.pos.z, n.x, y + 0.4, n.z))) continue;
    return { x: n.x, y, z: n.z };
  }
  return null;
}
function zmSpawnAt(z, P, rush) {
  if (!P || z.alive) return false;
  const K = ZK[z.zkind], t = game.time;
  let x = P.x + rand(-1.5, 1.5), zz = P.z + rand(-1.5, 1.5), y = groundAt(x, zz, P.y + 1.5);
  if (Math.abs(y - P.y) > 0.6 || !boxFree(x, zz, PR, y + 0.05, y + STAND_H)) { x = P.x; zz = P.z; y = P.y; }
  z.pos.set(x, y, zz); z.vel.set(0, 0, 0); z.tp = (z.tp | 0) + 1; z.inp = null; z.yaw = rand(0, TAU); z.pitch = 0;
  z.hp = Math.round(K.hp * (z.zkind === 'brute' ? zmD().bruteHp : 1)); z.alive = true; z.downed = false; z.crouch = false; z.height = STAND_H; z.eyeH = STAND_EYE; z.onGround = true;
  z.deathT = 0; z.sched = []; z.target = null; z.targetVis = false; z.path = null; z.zst = rush ? 'chase' : 'idle'; z.zRush = !!rush; z.lp = 0; z.zPin = null;
  z.atkT = t + 0.4; z.zHitAt = 0; z.stunT = 0; z.wanderT = 0; z.thinkT = rand(0, 0.3); z.zDeadT = 0; z.deathHS = false; z.lpCD = t + 2; z.spCD = t + rand(2, 4); z.groanT = t + rand(1, 6);
  z.lastPos.copy(z.pos); z.stuckCheckT = t + 1; z.stuckT = 0;
  z.model.visible = true; z.model.position.copy(z.pos); z.model.rotation.set(0, z.yaw, 0);
  return true;
}
// 從池子裡找一隻可以用的普通殭屍 (死掉最久的;沒有就把遠處閒晃的收回來)
function zmFreeCommon() {
  let best = null, bt = 1e9;
  for (const z of actors) if (z.zkind === 'common' && !z.alive && (z.zDeadT || -99) < bt) { bt = z.zDeadT || -99; best = z; }
  if (best && game.time - (best.zDeadT || -99) > 1.5) return best;
  const sv = zmSv().filter(s => s.alive);
  for (const z of actors) {
    if (z.zkind !== 'common' || !z.alive || z.zst === 'chase') continue;
    if (sv.every(s => Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) > 45)) { zmRecycle(z); return z; }
  }
  return null;
}
function zmRecycle(z) { z.alive = false; z.hp = 0; z.zDeadT = game.time - 30; z.model.visible = false; z.tp = (z.tp | 0) + 1; z.pos.y = -60; }
function zmLive(kind) { let n = 0; for (const z of actors) if (z.zkind === kind && z.alive) n++; return n; }
function zmAggro(z, s) {
  if (z.zst !== 'chase') { z.zst = 'chase'; if (Math.random() < 0.5) zmSnd(z, 'zGroan', 0.8, 10); }
  if (s) z.target = s;
}
// 開槍、腳步聲:附近的殭屍會被吸引過來
function zmHear(src, pos, radius) {
  const r = radius * 0.6;
  for (const z of actors) if (z.zkind && z.alive && z.zst !== 'chase' && Math.hypot(z.pos.x - pos.x, z.pos.z - pos.z) < r) zmAggro(z, src && src.team === 'CT' ? src : null);
}
function zmOnHurt(z, att) {
  if (!z.zkind) return;
  zmAggro(z, att && att.team === 'CT' ? att : null);
  if (z.zkind === 'common') z.stunT = game.time + 0.12;          // 中彈會踉蹌一下
}
function zmPickTarget(z) {
  const t = game.time; let best = null, bd = 1e9;
  for (const s of actors) {
    if (s.team !== 'CT' || !s.alive || s.isHostage) continue;
    if (z.zkind === 'leaper' && s.zmPin) continue;
    let d = Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z);
    if (s.downed) d += 4; if (s.zBile > t) d -= 30; if (z.zkind === 'leaper' && !s.downed) d -= 3;
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}
function zmSees(z, s) { return los(z.pos.x, z.pos.y + 1.6 * (z.zScale || 1), z.pos.z, s.pos.x, s.pos.y + (s.crouch || s.downed ? 0.7 : 1.4), s.pos.z); }
function zmThink(z) {
  const t = game.time, tg = zmPickTarget(z);
  if (!tg) { z.zst = 'idle'; z.target = null; return; }
  const d = Math.hypot(tg.pos.x - z.pos.x, tg.pos.z - z.pos.z);
  if (z.zst !== 'chase') {
    if (d < 8 || tg.zBile > t || z.zkind !== 'common' || (d < 26 && zmSees(z, tg))) zmAggro(z, tg); else return;
  }
  z.target = tg;
  z.see = d < 45 && zmSees(z, tg);
  z.direct = d < 40 && Math.abs(tg.pos.y - z.pos.y) < 1.3 && sweepFree(z.pos.x, z.pos.z, tg.pos.x, tg.pos.z, 0.34, z.pos.y);
  if (!z.direct) {
    const end = z.path && z.path[z.path.length - 1];
    if (!z.path || t > z.repathT || (end && Math.hypot(end.x - tg.pos.x, end.z - tg.pos.z) > 4)) {
      z.path = findPath(z.pos.x, z.pos.z, tg.pos.x, tg.pos.z, z.pos.y, tg.pos.y); z.pathIdx = 0; z.repathT = t + rand(1, 1.8);
    }
  } else z.path = null;
  if (t > z.groanT) { z.groanT = t + rand(4, 9); if (Math.random() < 0.6) zmSnd(z, 'zGroan', 0.7, 9); }
}
function zmDmg(z) {
  const D = zmD();
  return z.zkind === 'brute' ? Math.round(D.dmg * 7 + 4) : z.zkind === 'common' ? D.dmg : Math.round(D.dmg * 1.5);
}
function zmZombie(z, dt) {
  const t = game.time, K = ZK[z.zkind];
  if (z.zPin) { zmPinTick(z, dt); return; }
  z.thinkT -= dt;
  if (z.thinkT <= 0) { z.thinkT = (0.2 + Math.random() * 0.15) * (actors.length > 40 && typeof TOUCH !== 'undefined' && TOUCH.on ? 1.5 : 1); zmThink(z); }
  const tg = z.target;
  let wx = 0, wz = 0, spd = 0, face = null, crouch = false;
  // 打一下的判定 (出手後 0.22 秒)
  if (z.zHitAt && t >= z.zHitAt) {
    z.zHitAt = 0; const v = z.zHitV;
    if (v && v.alive && Math.hypot(v.pos.x - z.pos.x, v.pos.z - z.pos.z) < K.reach + 0.5 && Math.abs(v.pos.y - z.pos.y) < 1.8) {
      const dir = new V3(v.pos.x - z.pos.x, 0, v.pos.z - z.pos.z).normalize();
      applyDamage(v, z, zmDmg(z), 'chest', K.wid, 1, dir, true);
      if (z.zkind === 'brute' && v.alive) { v.vel.x += dir.x * 9; v.vel.z += dir.z * 9; v.vel.y = 4; v.onGround = false; if (v === player) shake = Math.max(shake, 0.6); }
      if (v === player) { Snd.play('impFlesh', { vol: 0.9, rate: 0.8 }); shake = Math.max(shake, 0.12); }
    }
  }
  if (t < z.stunT) { /* 踉蹌 */ }
  else if (z.zst === 'chase' && tg && tg.alive) {
    const dx = tg.pos.x - z.pos.x, dz = tg.pos.z - z.pos.z, d = Math.hypot(dx, dz) || 0.01, dy = tg.pos.y - z.pos.y;
    if (z.zkind === 'leaper' && zmLeaper(z, tg, d, dx, dz, dy, dt)) return;
    if (z.zkind === 'bloater' && d < 1.9 && Math.abs(dy) < 1.6) { killActor(z, null, '自爆'); return; }
    let keep = 0;
    if (z.zkind === 'spitter') {
      if (z.see && d < 30 && t > z.spCD) { z.spCD = t + rand(6, 9); zmSpit(z, tg); }
      if (z.see && d < 11) keep = -1; else if (z.see && d < 24) keep = 0.0001;
    }
    if (d < K.reach && Math.abs(dy) < 1.6 && !keep) {
      face = yawTo(dx, dz);
      if (t >= z.atkT) { z.atkT = t + K.rate * rand(0.85, 1.15); z.zAtkAt = t; z.zHitAt = t + 0.22; z.zHitV = tg; NET.ev({ t: 'za', i: z.nid }); if (Math.random() < 0.5) zmSnd(z, z.zkind === 'brute' ? 'zRoar' : 'zAttack', 0.8, 8); }
      if (d > 0.9) { wx = dx / d; wz = dz / d; spd = 1.5; }
    } else if (keep < 0) { wx = -dx / d; wz = -dz / d; spd = K.run * 0.7; face = yawTo(dx, dz); }
    else if (keep > 0) { face = yawTo(dx, dz); wx = Math.cos(face) * Math.sin(t * 0.7 + z.zSeed); wz = -Math.sin(face) * Math.sin(t * 0.7 + z.zSeed); spd = 1.4; }
    else {
      spd = K.run * (z.zkind === 'common' ? 0.92 + 0.16 * (z.zSeed % 1) : 1);
      const wp = !z.direct && z.path && z.path[z.pathIdx];
      if (wp) {
        const ex = wp.x - z.pos.x, ez = wp.z - z.pos.z, ed = Math.hypot(ex, ez);
        if (ed < 1.1 && z.pathIdx < z.path.length - 1) z.pathIdx++;
        if (ed > 0.01) { wx = ex / ed; wz = ez / ed; }
      } else { wx = dx / d; wz = dz / d; }
    }
  } else {
    // 閒晃:慢慢走一段,停一下
    if (t > z.wanderT) { z.wanderT = t + rand(2, 6); z.wanderA = Math.random() < 0.45 ? null : rand(0, TAU); }
    if (z.wanderA != null) { wx = Math.sin(z.wanderA) * -1; wz = -Math.cos(z.wanderA); spd = K.walk; if (!areaFree(z.pos.x + wx * 0.8, z.pos.z + wz * 0.8, 0.4, z.pos.y)) z.wanderA = null; }
  }
  if (face == null && (wx || wz)) face = yawTo(wx, wz);
  if (face != null) z.yaw += clamp(angDiff(z.yaw, face), -7 * dt, 7 * dt);
  // 互相推開
  for (const o of actors) {
    if (o === z || !o.alive) continue;
    const dx = z.pos.x - o.pos.x, dz = z.pos.z - o.pos.z;
    if (Math.abs(dx) > 1 || Math.abs(dz) > 1) continue;
    const d = Math.hypot(dx, dz), r = o.team === 'CT' ? 0.75 : 0.8 * Math.max(z.zScale || 1, o.zScale || 1);
    if (d < r && d > 0.001 && Math.abs(z.pos.y - o.pos.y) < 1.5) { wx += dx / d * (r - d) * 2.5; wz += dz / d * (r - d) * 2.5; if (!spd) spd = 1.5; }
  }
  setCrouch(z, crouch);
  const k = Math.min(1, dt * (z.onGround ? 9 : 1.2)), wl = Math.hypot(wx, wz);
  if (wl > 1) { wx /= wl; wz /= wl; }
  z.vel.x += (wx * spd - z.vel.x) * k; z.vel.z += (wz * spd - z.vel.z) * k;
  moveActor(z, dt);
  // 卡住:跳一下,再卡就重新找路
  if (t > z.stuckCheckT) {
    const moved = Math.hypot(z.pos.x - z.lastPos.x, z.pos.z - z.lastPos.z);
    if (spd > 2 && moved < 0.35) { z.stuckT++; if (z.onGround) z.vel.y = JUMP_V * 0.95; if (z.stuckT >= 3) { z.stuckT = 0; z.direct = false; z.path = null; z.repathT = 0; } } else z.stuckT = 0;
    z.lastPos.copy(z.pos); z.stuckCheckT = t + 0.6;
  }
  if (z.pos.y < -30) zmRecycle(z);
}
// 撲咬者:蹲低蓄力,往目標撲過去;撲中就壓住不放,要隊友把它打死
function zmLeaper(z, tg, d, dx, dz, dy, dt) {
  const t = game.time;
  if (z.lp === 0) {
    if (d > 3 && d < 15 && z.onGround && t > z.lpCD && z.see && Math.abs(dy) < 3) { z.lp = 1; z.lpT = t + 0.55; zmSnd(z, 'zLeap', 1, 12); NET.ev({ t: 'zlp', i: z.nid }); }
    return false;
  }
  if (z.lp === 1) {
    setCrouch(z, true); z.yaw += clamp(angDiff(z.yaw, yawTo(dx, dz)), -9 * dt, 9 * dt);
    z.vel.x *= 0.8; z.vel.z *= 0.8; moveActor(z, dt);
    if (t >= z.lpT) {
      setCrouch(z, false);
      const T = 0.55, vh = clamp(d / T, 7, 22);
      z.vel.set(dx / d * vh, 5.5 + dy / T * 0.6, dz / d * vh); z.onGround = false; z.lp = 2; z.lpT = t + 1.6;
    }
    return true;
  }
  // 空中:碰到倖存者就撲倒
  moveActor(z, dt);
  for (const s of actors) {
    if (s.team !== 'CT' || !s.alive || s.zmPin) continue;
    if (Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) < 1.15 && Math.abs(s.pos.y - z.pos.y) < 1.6) { zmPin(z, s); return true; }
  }
  if ((z.onGround && t > z.lpT - 1.35) || t > z.lpT) { z.lp = 0; z.lpCD = t + rand(2.5, 4); }
  return true;
}
function zmPin(z, s) {
  z.zPin = s; s.zmPin = z; z.lp = 0; z.vel.set(0, 0, 0); z.atkT = game.time + 0.3;
  brStopRevive(s); s.zHeal = 0; s.reloading = false; s.zoom = 0; s.planting = null; s.burstQueue = 0; s.path = null;
  NET.ev({ t: 'zpn', z: z.nid, s: s.nid });
  zmPinFx(z, s);
}
function zmPinFx(z, s) {
  if (s === player) HUD.center('被撲咬者壓住了!', '動不了也不能開槍 — 等隊友把它打掉', 2.5, '#ff7a5a');
  else if (s.team === player.team) HUD.hint(s.name + ' 被撲咬者壓住了!快把它打掉', 2.5);
  Snd.play('bodyFall', { pos: s.pos.clone(), vol: 0.8, range: 6, curve: 1.8 });
}
function zmPinTick(z, dt) {
  const s = z.zPin, t = game.time;
  if (!s || !s.alive || s.zmPin !== z) { if (s && s.zmPin === z) s.zmPin = null; z.zPin = null; NET.ev({ t: 'zpn', z: z.nid, s: -1 }); return; }
  const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
  z.pos.set(s.pos.x + fx * 0.5, s.pos.y, s.pos.z + fz * 0.5); z.vel.set(0, 0, 0); z.onGround = true;
  z.yaw = yawTo(s.pos.x - z.pos.x, s.pos.z - z.pos.z); setCrouch(z, true);
  if (!s.isRemote) { s.vel.x = 0; s.vel.z = 0; }
  if (t >= z.atkT) { z.atkT = t + 0.45; z.zAtkAt = t; NET.ev({ t: 'za', i: z.nid }); applyDamage(s, z, zmD().pin, 'chest', '撲咬', 1, null, true); if (Math.random() < 0.4) zmSnd(z, 'zAttack', 0.9, 8); }
}
// 酸液者:吐一團酸液,落地變成一灘會持續傷害的酸池
function zmSpit(z, tg) {
  const o = new V3(z.pos.x, z.pos.y + 1.55, z.pos.z), P = new V3(tg.pos.x + tg.vel.x * 0.4, tg.pos.y + 0.2, tg.pos.z + tg.vel.z * 0.4);
  const dx = P.x - o.x, dz = P.z - o.z, dy = P.y - o.y, d = Math.hypot(dx, dz), T = clamp(d / 15, 0.6, 1.8), g = 12;
  const v = new V3(dx / T, (dy + 0.5 * g * T * T) / T, dz / T);
  zmSpitAdd(o, v, true);
  NET.ev({ t: 'zsp', o: [r2n(o.x), r2n(o.y), r2n(o.z)], v: [r2n(v.x), r2n(v.y), r2n(v.z)] });
  zmSnd(z, 'zSpit', 0.9, 10);
}
function zmSpitAdd(o, v, host) {
  const sp = new THREE.Sprite(zmMats().spitM); sp.scale.setScalar(0.55); sp.position.copy(o); scene.add(sp);
  ZM.spits.push({ p: o.clone(), v: v.clone(), mesh: sp, host, t0: game.time });
}
function zmSpitTick(dt) {
  for (let i = ZM.spits.length - 1; i >= 0; i--) {
    const s = ZM.spits[i], p0 = s.p.clone();
    s.v.y -= 12 * dt; s.p.addScaledVector(s.v, dt); s.mesh.position.copy(s.p);
    if (Math.random() < 0.5) PS.soft.spawn(s.p, new V3(rand(-0.2, 0.2), rand(-0.2, 0.2), rand(-0.2, 0.2)), [0.35, 0.6, 0.12], 0.35, 0.12, 0.3, 0.5, 0, 1);
    const seg = s.p.clone().sub(p0), L = seg.length(), hit = L > 0 ? rayWorld(p0, seg.clone().normalize(), L) : null;
    let land = hit ? p0.clone().addScaledVector(seg.normalize(), hit.t) : null;
    if (!land) { const gy = groundAt(s.p.x, s.p.z, p0.y + 0.5); if (s.p.y <= gy) land = new V3(s.p.x, gy, s.p.z); }
    if (!land) for (const a of actors) if (a.team === 'CT' && a.alive && Math.hypot(a.pos.x - s.p.x, a.pos.z - s.p.z) < 0.6 && s.p.y > a.pos.y && s.p.y < a.pos.y + 1.9) { land = new V3(s.p.x, a.pos.y, s.p.z); break; }
    if (land || game.time - s.t0 > 4) {
      scene.remove(s.mesh); ZM.spits.splice(i, 1);
      if (land && s.host) { const gy = groundAt(land.x, land.z, land.y + 0.6); zmPoolAdd(land.x, gy, land.z, 2.8, 7); }
    }
  }
}
function zmPoolAdd(x, y, z, r, dur, fromNet) {
  const m = new THREE.Mesh(zmMats().pool, zmMats().poolM.clone()); m.position.set(x, y + 0.04, z); m.scale.setScalar(0.3); scene.add(m);
  ZM.pools.push({ x, y, z, r, end: game.time + dur, t0: game.time, mesh: m, tick: 0 });
  if (nearCam(new V3(x, y, z), 40)) Snd.play('zAcid', { pos: new V3(x, y + 0.3, z), vol: 0.8, range: 8, curve: 1.6 });
  if (!fromNet && !NET.client) NET.ev({ t: 'zac', x: r2n(x), y: r2n(y), z: r2n(z), r, d: dur });
}
function zmPoolTick(dt) {
  const t = game.time;
  for (let i = ZM.pools.length - 1; i >= 0; i--) {
    const P = ZM.pools[i], age = t - P.t0, left = P.end - t;
    if (left <= 0) { scene.remove(P.mesh); ZM.pools.splice(i, 1); continue; }
    P.mesh.scale.setScalar(P.r * Math.min(1, 0.3 + age * 2)); P.mesh.material.opacity = 0.5 * Math.min(1, left / 1.5) * (0.85 + 0.15 * Math.sin(t * 6 + i));
    if (Math.random() < dt * 14) { const a = Math.random() * TAU, r = Math.random() * P.r * 0.9; PS.soft.spawn(new V3(P.x + Math.cos(a) * r, P.y + 0.08, P.z + Math.sin(a) * r), new V3(0, rand(0.3, 0.8), 0), [0.3, 0.5, 0.1], rand(0.5, 1), 0.1, 0.35, 0.45, 0, 0.5); }
    if (NET.client) continue;
    P.tick -= dt; if (P.tick > 0) continue; P.tick = 0.5;
    for (const s of actors) if (s.team === 'CT' && s.alive && Math.hypot(s.pos.x - P.x, s.pos.z - P.z) < P.r && Math.abs(s.pos.y - P.y) < 1.4) applyDamage(s, null, Math.round(3 + Math.min(age, 4) * 1.5), 'chest', '酸液', 1, null, true);
  }
}
// 爆裂者爆開:附近的人被噴到屍液 (畫面變綠、屍群會一直衝著他來),還會引來一小波屍潮
function zmBile(P, hits) {
  for (let i = 0; i < 40; i++) PS.soft.spawn(new V3(P.x, P.y + 1.1, P.z), new V3(rand(-4, 4), rand(0.5, 4), rand(-4, 4)), [0.32, 0.42, 0.1], rand(0.6, 1.4), 0.3, rand(1.2, 2.2), 0.7, 0.4, 1.5);
  for (let i = 0; i < 4; i++) addDecal(new V3(P.x + rand(-2, 2), P.y + 0.03, P.z + rand(-2, 2)), new V3(0, 1, 0), 'blood', rand(1, 1.8));
  if (nearCam(P, 60)) Snd.play('zSplat', { pos: new V3(P.x, P.y + 1, P.z), vol: 1.1, range: 14, curve: 1.3, rev: 0.2 });
  for (const s of hits) { s.zBile = game.time + 14; if (s === player) { HUD.center('被屍液噴到了!', '屍群會一直衝著你來', 2.5, '#b8f06a'); shake = Math.max(shake, 0.4); } }
}
function zmBileHost(z) {
  const P = z.pos.clone(), hits = [];
  for (const s of actors) if (s.team === 'CT' && s.alive && Math.hypot(s.pos.x - P.x, s.pos.z - P.z) < 4.5 && Math.abs(s.pos.y - P.y) < 2 && los(P.x, P.y + 1, P.z, s.pos.x, s.pos.y + 1, s.pos.z)) { hits.push(s); applyDamage(s, null, 5, 'chest', '屍液', 1, null, true); }
  zmBile(P, hits);
  NET.ev({ t: 'zbl', x: r2n(P.x), y: r2n(P.y), z: r2n(P.z), h: hits.map(s => s.nid) });
  if (hits.length) { ZM.hordeLeft += 10; ZM.hordeSpot = null; }
}

// ---------------------------------------------------------------------
//  導演:平時的零星殭屍、定時屍潮、特殊殭屍、巨屍
// ---------------------------------------------------------------------
function zmDirector(dt) {
  const t = game.time, D = zmD(), sv = zmSv().filter(s => s.alive);
  if (!sv.length) return;
  // 零星殭屍
  if (t > ZM.ambT) {
    ZM.ambT = t + rand(1.5, 3);
    const live = zmLive('common'), cap = Math.round(D.amb * (ZM.finEnd ? 0.5 : 1));
    if (live < cap) {
      const P = zmHiddenSpot(24, 55, true);
      if (P) for (let i = 0, n = Math.min(3, cap - live, 1 + (Math.random() * 3 | 0)); i < n; i++) { const z = zmFreeCommon(); if (!z || !zmSpawnAt(z, P, false)) break; }
    }
  }
  // 屍潮
  if (t > ZM.hordeT) {
    ZM.hordeT = t + (ZM.finEnd ? rand(20, 26) : rand(D.gap[0], D.gap[1]));
    ZM.hordeLeft += Math.round(D.horde * (ZM.finEnd ? 1.25 : 1)); ZM.hordeSpot = null;
    zmHordeFx(); NET.ev({ t: 'zhd' });
  }
  if (ZM.hordeLeft > 0 && t > ZM.hordeSpT) {
    ZM.hordeSpT = t + 0.3;
    if (!ZM.hordeSpot || t > ZM.hordeSpotT) { ZM.hordeSpot = zmHiddenSpot(26, 60, Math.random() < 0.6); ZM.hordeSpotT = t + 2.5; }
    for (let k = 0; k < 2 && ZM.hordeLeft > 0; k++) { const z = zmFreeCommon(); if (!z || !zmSpawnAt(z, ZM.hordeSpot, true)) break; ZM.hordeLeft--; }
  }
  // 屍體:過一陣子、離鏡頭遠了就收掉
  // 特殊殭屍
  for (const k of ['leaper', 'bloater', 'spitter']) {
    const z = ZM.spec[k]; if (!z || z.alive || t < ZM.spT[k]) continue;
    if (zmSpawnAt(z, zmHiddenSpot(22, 45, true), true)) ZM.spT[k] = 1e9; else ZM.spT[k] = t + 3;
  }
  // 巨屍:抵達第一個補給點之後一陣子,以及撤離倒數的一半
  if (!ZM.brute1 && ZM.stage >= 1 && ZM.cpT && t > ZM.cpT + 40 && !ZM.finEnd) { if (zmBruteSpawn()) ZM.brute1 = true; }
  if (ZM.finEnd && !ZM.brute2 && t > (ZM.finT0 + ZM.finEnd) / 2) { if (zmBruteSpawn()) ZM.brute2 = true; }
}
function zmBruteSpawn() {
  const z = ZM.brute; if (!z || z.alive) return true;
  if (!zmSpawnAt(z, zmHiddenSpot(30, 55, true), true)) return false;
  zmBruteFx(); NET.ev({ t: 'zbr' }); return true;
}
function zmHordeFx() {
  HUD.center('', '屍潮來襲!', 3, '#ff8a5a');
  Snd.play('zScream', { vol: 0.9, rev: 0.4 });
}
function zmBruteFx() {
  HUD.center('巨屍出現了!', '血很厚、拳頭會把人打飛 — 集中火力,邊打邊退', 4, '#ff5a3a');
  Snd.play('zRoar', { vol: 1, rev: 0.4 }); shake = Math.max(shake, 0.35);
}

// ---------------------------------------------------------------------
//  倖存者:倒地、流血、急救包、補給、抵達補給點 / 撤離點
// ---------------------------------------------------------------------
function zmTryDown(v, att, wid, hs) {
  if (!isZm() || v.team !== 'CT' || v.downed) return false;
  if ((v.zDowns | 0) >= 2) return false;                          // 第三次倒地就直接死亡
  if (!zmSv().some(o => o !== v && o.alive && !o.downed)) return false;
  v.downed = true; v.hp = 300; v.downBy = att && att !== v ? att : null; v.downW = wid; v.downT = game.time; v.zBleed = 0;
  brStopRevive(v); v.revivedBy = null; v.zHeal = 0;
  v.reloading = false; v.zoom = 0; v.planting = null; v.burstQueue = 0; v.target = null; v.path = null; v.reviveWant = false; v.curGoal = null; setCrouch(v, true);
  if (v.weapons[1] && v.slot !== 1) switchSlot(v, 1, true);
  NET.ev({ t: 'dn', v: v.nid, k: v.downBy ? v.downBy.nid : -1, w: wid, hs: 0 });
  brDownFx(v, v.downBy, wid, false);
  return true;
}
function zmCrateNear(a) {
  for (const P of ZM.pts) if (P.crate && P.i <= ZM.stage && Math.hypot(a.pos.x - P.crate.x, a.pos.z - P.crate.z) < 2.3 && Math.abs(a.pos.y - P.crate.y) < 1.6) return P;
  return null;
}
function zmUse(a) {
  const P = zmCrateNear(a); if (!P || !a.alive || a.downed) return false;
  let msg = [];
  for (const s of [0, 1]) { const w = a.weapons[s]; if (w && w.def.mag) { const full = (w.def.mag || 30) * (s ? 4 : 5); if (w.res < full) { w.res = full; msg.push('彈藥'); } } }
  if (!a.nades.he) { a.nades.he = 1; syncNades(a); msg.push('手榴彈'); }
  if (!a.zKit && P.kits > 0) { a.zKit = true; P.kits--; zmCrateKits(P); msg.push('急救包'); NET.ev({ t: 'zkt', i: P.i, n: P.kits }); }
  msg = [...new Set(msg)];
  hintA(a, msg.length ? '補充了 ' + msg.join('、') : '彈藥已滿' + (a.zKit ? '' : (P.kits ? '' : ' · 補給箱沒有急救包了')), 1.6);
  if (msg.length) { if (a === player) { Snd.play('ammoLoad', { vol: 0.7 }); HUD.showWeapons(); } else Snd.play('ammoLoad', { pos: a.pos.clone(), vol: 0.6, range: 5 }); }
  return true;
}
function zmHealStart(a) {
  if (!a.alive || a.downed || a.zmPin || !a.zKit || a.zHeal) return false;
  if (a.hp >= 100) { hintA(a, '血量是滿的', 1.2); return false; }
  a.zHeal = game.time; a.reloading = false; a.zoom = 0;
  if (a === player) Snd.play('boxOpen', { vol: 0.6 });
  return true;
}
function zmSurvivors(dt) {
  const t = game.time;
  for (const s of zmSv()) {
    if (!s.alive) continue;
    const pw = s.weapons[1]; if (pw && pw.res < 60) pw.res = 120;                 // 手槍子彈無限
    if (s.downed) {
      if (s.weapons[1] && s.slot !== 1 && s.slot !== 3) switchSlot(s, 1, true);
      if (!s.revivedBy && !s.zmPin) { s.zBleed += dt * 3; if (s.zBleed >= 1) { const n = Math.floor(s.zBleed); s.zBleed -= n; s.hp -= n; if (s.hp <= 0) { killActor(s, s.downBy || null, '流血'); continue; } } }
    }
    if (s.zHeal) {
      if (s.downed || s.zmPin || !s.zKit) s.zHeal = 0;
      else if (t - s.zHeal >= ZM_HEAL_T) { s.hp = Math.min(100, s.hp + Math.round((100 - s.hp) * 0.8)); s.zKit = false; s.zDowns = 0; s.zHeal = 0; hintA(s, '已使用急救包', 1.5); if (s === player) Snd.play('pickup', { vol: 0.7 }); }
    }
    if (s.zmPin || s.zHeal) { s.vel.x *= 0.5; s.vel.z *= 0.5; }
    // 電腦:經過補給箱自動補給
    if (s.isBot && !s.downed && t > (s.zUseT || 0)) {
      s.zUseT = t + 1;
      const P = zmCrateNear(s);
      if (P) { const w = s.weapons[0]; if ((w && w.res < (w.def.mag || 30) * 3) || (!s.zKit && P.kits) || !s.nades.he) zmUse(s); }
    }
  }
  // 抵達下一個目標
  const N = ZM.pts[ZM.stage + 1];
  if (N && zmSv().some(s => zmStanding(s) && Math.hypot(s.pos.x - N.x, s.pos.z - N.z) < (N.kind === 'end' ? 9 : 7) && Math.abs(s.pos.y - N.y) < 3)) {
    ZM.stage++; ZM.cpT = t;
    if (N.kind === 'end') { ZM.finT0 = t; ZM.finEnd = t + zmD().fin; ZM.hordeT = t + 8; game.roundEnd = ZM.finEnd; }
    else zmGroundItems(N, ZM_TIER[Math.min(ZM_TIER.length - 1, ZM.stage)]);
    // 陣亡的隊友在這裡歸隊
    for (const s of zmSv()) if (!s.alive) {
      let x = N.x, z = N.z;
      for (let k = 0; k < 20; k++) { const a = Math.random() * TAU, r = rand(1, 4), xx = N.x + Math.cos(a) * r, zz = N.z + Math.sin(a) * r, yy = topGround(xx, zz); if (Math.abs(yy - N.y) < 0.6 && boxFree(xx, zz, PR, yy + 0.05, yy + STAND_H)) { x = xx; z = zz; break; } }
      zmSpawnSurv(s, x, z, rand(0, TAU), 50, 'mp5');
    }
    zmStageFx(ZM.stage, ZM.finEnd);
    NET.ev({ t: 'zst', s: ZM.stage, f: ZM.finEnd ? r2n(ZM.finEnd) : 0 });
  }
}
function zmStageFx(st, fin) {
  ZM.stage = st;
  const P = ZM.pts[st]; if (!P) return;
  if (P.kind === 'end') { ZM.finEnd = fin; game.roundEnd = fin; HUD.center('抵達撤離點!', `救援 ${Math.round(fin - game.time)} 秒後抵達 — 守在這裡撐住,屍潮會一波接一波`, 5, '#ffd27a'); Snd.play('zScream', { vol: 0.7, rev: 0.4 }); }
  else HUD.center('抵達' + P.name, '補給箱按 E 補充彈藥和急救包 · 地上有更好的武器 · 陣亡的隊友在這裡歸隊', 5, '#a6f07a');
  Snd.play('pickup', { vol: 0.6 });
}
function zmCheckEnd() {
  if (game.state !== 'live') return;
  const sv = zmSv();
  if (!sv.some(zmStanding)) { zmFinish(false, sv.some(s => s.alive) ? '所有倖存者都倒下了' : '所有倖存者都陣亡了'); return; }
  if (ZM.finEnd && game.time >= ZM.finEnd) {
    const n = sv.filter(s => s.alive).length;
    zmFinish(true, `救援抵達!${n} 名倖存者成功撤離`);
  }
}
function zmFinish(win, msg) {
  if (game.state !== 'live') return;
  ZM.win = win; ZM.endMsg = msg; game.state = 'end'; game.endAt = game.time + 5;
  HUD.center(win ? '成功撤離!' : '全員陣亡', msg, 5, win ? '#9fe86a' : '#ff6a5a');
  NET.ev({ t: 'zend', w: win ? 1 : 0, s: msg });
  if (win) for (const z of actors) if (z.zkind && z.alive && z.zst !== 'chase') zmRecycle(z);
}
function zmGameOver() {
  game.state = 'over';
  NET.ev({ t: 'zgo', w: ZM.win ? 1 : 0, s: ZM.endMsg, st: zmSv().map(a => [a.nid, a.kills | 0, a.zSpec | 0, a.revives | 0, a.deaths | 0]) });
  zmShowOver(ZM.win);
}
function zmShowOver(win) {
  game.state = 'over';
  $('overTitle').textContent = win ? '成功撤離!' : '全員陣亡';
  $('overTitle').style.color = win ? '#7fe07f' : '#ff7a6a';
  const rows = zmSv().sort((a, b) => b.kills - a.kills).map(a => `<tr${a === player ? ' style="color:#ffd27a"' : ''}><td style="text-align:left">${esc(a.name)}</td><td>${a.kills | 0}</td><td>${a.zSpec | 0}</td><td>${a.revives | 0}</td><td>${a.alive ? (a.downed ? '倒地' : '存活') : '陣亡'}</td></tr>`).join('');
  $('overSub').innerHTML = `${esc(ZM.endMsg || '')}<br><table style="margin:10px auto;border-collapse:collapse;font-size:14px;min-width:420px"><tr style="color:#aaa"><th style="text-align:left">倖存者</th><th>殺殭屍</th><th>特殊殭屍</th><th>救援</th><th>狀態</th></tr>${rows}</table>`;
  $('over').querySelector('.panel').style.maxWidth = '640px';
  $('againBtn').disabled = NET.client; $('againBtn').textContent = NET.client ? '等待主機開始下一局…' : NET.host ? '再來一次 (所有人)' : '再來一次';
  $('overMenuBtn').textContent = NET.client ? '離開房間' : '回到主選單'; $('over').classList.remove('hide');
  if (document.pointerLockElement) document.exitPointerLock();
}
function zmOnKill(v, k) {
  const t = game.time;
  if (v.team === 'CT') {
    v.downed = false; brStopRevive(v); v.revivedBy = null; v.zHeal = 0;
    if (v.zmPin) { const z = v.zmPin; v.zmPin = null; if (z.zPin === v) z.zPin = null; }
    if (v !== player && v.team === player.team) HUD.hint(v.name + ' 陣亡了 — 抵達下一個補給點時會歸隊', 3);
    return;
  }
  v.zDeadT = t;
  if (v.zPin) { const s = v.zPin; if (s.zmPin === v) s.zmPin = null; v.zPin = null; NET.ev({ t: 'zpn', z: v.nid, s: -1 }); }
  if (k && k.team === 'CT' && v.zkind !== 'common') k.zSpec = (k.zSpec | 0) + 1;
  if (v.zkind === 'bloater') zmBileHost(v);
  if (v.zkind === 'spitter') zmPoolAdd(v.pos.x, v.pos.y, v.pos.z, 1.8, 4);
  if (v.zkind === 'brute') { HUD.center('', '巨屍倒下了!', 3, '#ffd27a'); NET.ev({ t: 'hi', s: '巨屍倒下了!', d: 3 }); }
  if (ZM.spec[v.zkind] === v) { const D = zmD(); ZM.spT[v.zkind] = t + rand(D.sp[0], D.sp[1]); }
}

// ---------------------------------------------------------------------
//  電腦倖存者:跟著真人走 (沒有真人就照路線前進)、救人、補血、優先打壓人的撲咬者
// ---------------------------------------------------------------------
function zmBotOverride(b, dt) {
  const t = game.time;
  if (b.zmPin || b.zHeal) { setCrouch(b, !!b.zmPin); b.vel.x *= 0.5; b.vel.z *= 0.5; moveActor(b, dt); return true; }
  if (!b.downed) return false;
  // 倒地:用手槍打靠近的殭屍
  setCrouch(b, true); b.vel.x *= 0.8; b.vel.z *= 0.8; moveActor(b, dt);
  if (t > (b.zdScan || 0)) {
    b.zdScan = t + 0.3; let best = null, bd = 16;
    for (const z of actors) if (z.zkind && z.alive) { const d = Math.hypot(z.pos.x - b.pos.x, z.pos.z - b.pos.z); if (d < bd && los(b.pos.x, b.pos.y + 0.8, b.pos.z, z.pos.x, z.pos.y + 1.3, z.pos.z)) { bd = d; best = z; } }
    b.zdT = best;
  }
  const z = b.zdT, w = curW(b);
  if (z && z.alive && w) {
    const dx = z.pos.x - b.pos.x, dz = z.pos.z - b.pos.z, d = Math.hypot(dx, dz), gy = yawTo(dx, dz), gp = Math.atan2(z.pos.y + 1.2 - (b.pos.y + b.eyeH), d);
    b.yaw += clamp(angDiff(b.yaw, gy), -4 * dt, 4 * dt); b.pitch += clamp(gp - b.pitch, -4 * dt, 4 * dt);
    if (Math.abs(angDiff(b.yaw, gy)) < 0.12 && t >= (b.zdFire || 0)) { if (w.clip === 0) startReload(b); else if (fireWeapon(b)) b.zdFire = t + rand(0.25, 0.55); }
  }
  return true;
}
function zmLead(b) {
  return zmSv().filter(s => s !== b && zmStanding(s) && !s.isBot).sort((p, q) => Math.hypot(p.pos.x - b.pos.x, p.pos.z - b.pos.z) - Math.hypot(q.pos.x - b.pos.x, q.pos.z - b.pos.z))[0] || null;
}
// 邊打邊移動:殭屍沒有貼身時,繼續沿路徑跟上隊伍
function zmPush(b, d) { return d > 3.5 && !!b.curGoal && !b.curGoal.revive && !ZM.finEnd; }
function zmBotThink(b) {
  const t = game.time;
  const g = b.curGoal;
  // 跟隨真人:離太遠就直接找路追上 (交戰中也會邊打邊走)
  const lead = !b.downed && !(g && g.revive) && zmLead(b);
  if (lead && !ZM.finEnd) {
    const d = Math.hypot(lead.pos.x - b.pos.x, lead.pos.z - b.pos.z);
    if (d > 8 && (!g || !g.follow || Math.hypot(lead.pos.x - g.p[0], lead.pos.z - g.p[1]) > 5 || !b.path)) {
      const a = Math.random() * TAU, r = rand(1.5, 3); b.curGoal = { p: [lead.pos.x + Math.cos(a) * r, lead.pos.z + Math.sin(a) * r], follow: lead }; setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]);
    }
  }
  // 補血
  if (b.zKit && b.hp < 40 && !b.zHeal && !b.downed && !actors.some(z => z.zkind && z.alive && Math.hypot(z.pos.x - b.pos.x, z.pos.z - b.pos.z) < 7)) zmHealStart(b);
  // 救倒地的隊友 (附近沒有殭屍貼身時)
  if (!(g && g.revive) && t > (b.zRevScan || 0)) {
    b.zRevScan = t + 0.6;
    let dv = null, dd = 35;
    for (const o of actors) if (o !== b && o.team === 'CT' && o.alive && o.downed && !o.zmPin && (!o.revivedBy || o.revivedBy === b)) { const d = Math.hypot(o.pos.x - b.pos.x, o.pos.z - b.pos.z); if (d < dd) { dd = d; dv = o; } }
    const close = actors.filter(z => z.zkind && z.alive && Math.hypot(z.pos.x - b.pos.x, z.pos.z - b.pos.z) < 3).length >= 3;   // 被三隻以上包圍時先打
    if (dv && !close) { b.curGoal = { p: [dv.pos.x, dv.pos.z], revive: dv }; setBotGoal(b, dv.pos.x, dv.pos.z); }
  }
}
function zmNextGoal(b) {
  const t = game.time, sv = zmSv();
  // 撤離倒數中:守在撤離點
  if (ZM.finEnd) { const E = ZM.pts[ZM.pts.length - 1], a = Math.random() * TAU, r = rand(1, 5); b.curGoal = { p: [E.x + Math.cos(a) * r, E.z + Math.sin(a) * r], hold: rand(3, 6) }; setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]); return; }
  const lead = sv.filter(s => s !== b && zmStanding(s) && !s.isBot).sort((p, q) => Math.hypot(p.pos.x - b.pos.x, p.pos.z - b.pos.z) - Math.hypot(q.pos.x - b.pos.x, q.pos.z - b.pos.z))[0];
  if (lead) {
    const d = Math.hypot(lead.pos.x - b.pos.x, lead.pos.z - b.pos.z);
    if (d > 6) { const a = Math.random() * TAU, r = rand(1.5, 3.5); b.curGoal = { p: [lead.pos.x + Math.cos(a) * r, lead.pos.z + Math.sin(a) * r], follow: lead }; setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]); }
    else { b.curGoal = null; b.path = null; b.holdUntil = t + rand(0.8, 1.6); b.holdYaw = lead.yaw + rand(-1.2, 1.2); }
    return;
  }
  // 沒有真人:照路線走,太前面就等一下落後的隊友
  const N = ZM.pts[Math.min(ZM.stage + 1, ZM.pts.length - 1)], me = Math.hypot(N.x - b.pos.x, N.z - b.pos.z);
  const slow = sv.filter(s => s.alive && !s.downed && s !== b).reduce((m, s) => Math.max(m, Math.hypot(N.x - s.pos.x, N.z - s.pos.z)), 0);
  if (slow > me + 14) { b.curGoal = null; b.path = null; b.holdUntil = t + 1.5; b.holdYaw = yawTo(N.x - b.pos.x, N.z - b.pos.z); return; }
  b.curGoal = { p: [N.x + rand(-3, 3), N.z + rand(-3, 3)] }; setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]);
}

// ---------------------------------------------------------------------
//  每格
// ---------------------------------------------------------------------
function zmTick(dt) {
  if (!isZm() || !inGame()) return;
  zmSpitTick(dt); zmPoolTick(dt);
  // 屍體:倒地超過 15 秒、離鏡頭遠了就收掉 (主機和客人各自處理)
  for (const z of actors) if (z.zkind && !z.alive && z.model.visible && z.deathT > 15 && !nearCam(z.pos, 22)) z.model.visible = false;
  if (ZM.beam) {
    const P = ZM.pts[Math.min(ZM.stage + 1, ZM.pts.length - 1)];
    ZM.beam.visible = !!P && game.state === 'live'; if (P) ZM.beam.position.set(P.x, P.y + 20, P.z);
    ZM.beam.material.opacity = 0.12 + 0.06 * Math.sin(game.time * 2.5);
  }
  if (NET.client || game.state !== 'live') return;
  zmDirector(dt);
  zmSurvivors(dt);
  brReviveTick();
  zmCheckEnd();
}

// ---------------------------------------------------------------------
//  動畫:駝背、手往前伸、出手時揮爪
// ---------------------------------------------------------------------
function zmAnim(a, u) {
  const sd = a.zSeed || 0;
  const t = game.time, spd = Math.hypot(a.vel.x, a.vel.z), run = clamp((spd - 2) / 3, 0, 1);
  u.spine.rotation.x += 0.22 + 0.25 * run; u.spine.rotation.z += Math.sin(t * 0.8 + sd) * 0.06;
  u.head.rotation.x += 0.1 + Math.sin(t * 1.3 + sd) * 0.12; u.head.rotation.z += Math.sin(t * 0.9 + sd * 1.7) * 0.18;
  let ax = -0.1 - 0.12 * run + Math.sin(a.walkPhase * 2 + sd) * 0.1, ay = Math.sin(t * 1.1 + sd) * 0.12;
  const at = t - (a.zAtkAt || -9);
  if (at < 0.5) { const k = at < 0.16 ? -sst(0, 0.16, at) : at < 0.3 ? -1 + 2.2 * sst(0.16, 0.3, at) : 1.2 * (1 - sst(0.3, 0.5, at)); ax -= k * 0.75; ay += k * 0.3 * ((sd | 0) % 2 ? 1 : -1); u.spine.rotation.x += Math.max(0, k) * 0.2; }
  if (a.zkind === 'leaper' && a.crouch) { ax -= 0.3; u.spine.rotation.x += 0.3; }
  u.arms.rotation.set(ax, ay, 0);
}

// ---------------------------------------------------------------------
//  畫面:目標、隊友狀態、倒地 / 壓制 / 治療提示、屍液濾鏡
// ---------------------------------------------------------------------
function zmEl(id, css) {
  let el = $(id);
  if (!el) { el = document.createElement('div'); el.id = id; el.style.cssText = css; document.body.appendChild(el); }
  return el;
}
function zmHUD() {
  const bar = zmEl('zmBar', 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:6;pointer-events:none;font:600 14px system-ui,sans-serif;color:#fff;text-align:center;text-shadow:0 1px 2px #000');
  const team = zmEl('zmTeam', 'position:fixed;left:10px;top:200px;z-index:6;pointer-events:none;font:600 12px system-ui,sans-serif;color:#fff;text-shadow:0 1px 2px #000;width:190px');
  const bile = zmEl('zmBile', 'position:fixed;inset:0;z-index:4;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,rgba(90,140,20,.15) 30%,rgba(70,120,10,.75) 100%);transition:opacity .4s');
  if (!isZm() || !inGame() || !ZM.pts.length) { bar.classList.add('hide'); team.classList.add('hide'); bile.style.opacity = 0; return; }
  bar.classList.remove('hide'); team.classList.remove('hide');
  $('moneyBox').classList.add('hide'); $('scoreTop').classList.add('hide');
  const p = player, t = game.time;
  bile.style.opacity = p.alive && p.zBile > t ? Math.min(1, (p.zBile - t) / 4) : 0;
  const N = ZM.pts[Math.min(ZM.stage + 1, ZM.pts.length - 1)], v = p.alive ? p : (specTarget || p);
  let top = ZM.finEnd ? `<b style="color:#ffd27a">撐住!救援還有 ${Math.max(0, Math.ceil(ZM.finEnd - t))} 秒</b>` : `目標:<b style="color:#a6f07a">${N.name}</b> · ${Math.round(Math.hypot(N.x - v.pos.x, N.z - v.pos.z))} m <small style="color:#bbb">(綠色光柱)</small>`;
  if (ZM.hordeOn) top += ' · <b style="color:#ff8a5a">屍潮來襲!</b>';
  let sub = '';
  if (p.alive) {
    if (p.zmPin) sub = '<b style="color:#ff7a5a;font-size:16px">被撲咬者壓住了!等隊友把它打掉</b>';
    else if (p.downed) sub = `<b style="color:#ff8a6a;font-size:16px">你倒地了!</b> 用手槍自保,等隊友按住 E 救你 · 流血 ${Math.max(0, p.hp)}` + ((p.zDowns | 0) >= 1 ? ' · <span style="color:#ff6a5a">再倒下一次就會死亡</span>' : '');
    else if (p.zHeal) sub = `<b style="color:#9fe8b0">使用急救包… ${Math.min(100, Math.floor((t - p.zHeal) / ZM_HEAL_T * 100))}%</b>`;
    else if (p.reviving || p.revFlag) { const t0 = p.reviving ? p.reviving.t0 : p.revFlag; sub = `<b style="color:#9fe8b0">救援中… ${Math.min(100, Math.floor((t - t0) / ZM_REV_T * 100))}%</b> (持續按住 E)`; }
    else {
      const bits = [];
      if (brReviveCand(p)) bits.push('<b style="color:#9fe8b0">按住 E 救起隊友</b>');
      if (zmCrateNear(p)) bits.push('<b style="color:#ffd27a">按 E 補給</b>');
      if (p.zKit) bits.push(p.hp < 100 ? '<b>H</b> 急救包' : '有急救包');
      if ((p.zDowns | 0) >= 2) bits.push('<span style="color:#ff6a5a">瀕死:再倒下就會死亡,快用急救包</span>');
      sub = bits.join(' · ');
    }
  }
  const html = `<div>${top}</div>${sub ? `<div style="margin-top:4px;font-size:13px">${sub}</div>` : ''}`;
  if (bar._h !== html) { bar._h = html; bar.innerHTML = html; }
  // 隊友
  const rows = zmSv().map(a => {
    const hp = Math.max(0, a.hp), st = !a.alive ? '陣亡' : a.zmPin ? '被壓制' : a.downed ? '倒地' : a.zHeal ? '治療中' : '';
    const pc = a.downed ? Math.min(100, hp / 3) : hp, col = !a.alive ? '#555' : a.downed || a.zmPin ? '#ff4a3a' : hp > 60 ? '#5fd35a' : hp > 30 ? '#e8c23a' : '#ff6a3a';
    return `<div style="margin:0 0 6px;opacity:${a.alive ? 1 : 0.55}"><div style="display:flex;justify-content:space-between"><span${a === p ? ' style="color:#ffd27a"' : ''}>${esc(a.name)}${a.zKit ? ' <span style="color:#ff6a6a">✚</span>' : ''}${(a.zDowns | 0) >= 2 && a.alive ? ' <span style="color:#ff6a5a">瀕死</span>' : ''}</span><span style="color:${st ? '#ff9a7a' : '#ddd'}">${st || hp}</span></div><div style="height:5px;background:rgba(0,0,0,.5);border-radius:3px;overflow:hidden"><div style="height:100%;width:${a.alive ? pc : 0}%;background:${col}"></div></div></div>`;
  }).join('');
  if (team._h !== rows) { team._h = rows; team.innerHTML = rows; }
}
function zmRadar(c) {
  if (!isZm() || !ZM.pts.length) return;
  const N = ZM.pts[Math.min(ZM.stage + 1, ZM.pts.length - 1)];
  c.strokeStyle = 'rgba(120,255,140,.9)'; c.lineWidth = 0.9; c.beginPath(); c.arc(N.x, N.z, N.kind === 'end' ? 9 : 7, 0, TAU); c.stroke();
  for (const P of ZM.pts) if (P.crate && P.i <= ZM.stage) { c.fillStyle = '#ffd27a'; c.fillRect(P.crate.x - 1.2, P.crate.z - 1.2, 2.4, 2.4); }
  for (const P of ZM.pools) { c.fillStyle = 'rgba(140,255,40,.6)'; c.beginPath(); c.arc(P.x, P.z, P.r, 0, TAU); c.fill(); }
}
function zmScoreboard() {
  const rows = zmSv().map(a => `<tr class="${a.alive ? '' : 'dead'} ${a === player ? 'me' : ''}"><td class="cCT">${esc(a.name)}</td><td>${a.kills | 0}</td><td>${a.zSpec | 0}</td><td>${a.revives | 0}</td><td>${!a.alive ? '陣亡' : a.downed ? '倒地' : a.zmPin ? '被壓制' : '❤ ' + a.hp}</td><td>${a.ping != null && a.ping >= 0 ? a.ping + ' ms' : a.isBot ? 'BOT' : ''}</td></tr>`).join('');
  const left = actors.filter(z => z.zkind && z.alive).length;
  return `<h2>屍潮求生 — ${MAPDEFS[game.map] ? MAPDEFS[game.map].name : ''} · ${ZM.finEnd ? '撤離倒數 ' + Math.max(0, Math.ceil(ZM.finEnd - game.time)) + ' 秒' : '前往 ' + (ZM.pts[ZM.stage + 1] || {}).name} · 附近殭屍 ${left}</h2><table><tr><th>倖存者</th><th>殺殭屍</th><th>特殊殭屍</th><th>救援</th><th>狀態</th><th>延遲</th></tr>${rows}</table>`;
}
// 按鍵:H 急救包
addEventListener('keydown', e => {
  if (!isZm() || !inGame() || e.repeat || !player || !player.alive) return;
  if (e.code === 'KeyH') { e.preventDefault(); if (!player.zKit) { HUD.hint('沒有急救包 — 到補給箱按 E 拿', 1.5); return; } if (NET.client) NET.send({ t: 'zh' }); else zmHealStart(player); }
}, true);

// ---------------------------------------------------------------------
//  連線
// ---------------------------------------------------------------------
function zmNetStart() { return { p: ZM.pts.map(P => [r2n(P.x), r2n(P.z), P.kind, P.crate ? [r2n(P.crate.x), r2n(P.crate.z)] : 0, P.kits]), st: ZM.stage, f: ZM.finEnd ? r2n(ZM.finEnd) : 0 }; }
function zmClientStart(d) {
  zmClear(); if (!d) return;
  ZM.pts = d.p.map(([x, z, kind, cr, kits], i) => ({ i, x, z, y: topGround(x, z), kind, kits, name: kind === 'start' ? '起點' : kind === 'end' ? '撤離點' : '補給點 ' + i }));
  zmBuildProps();
  // 補給箱位置以主機為準
  d.p.forEach((q, i) => { const P = ZM.pts[i], cr = q[3]; if (P.crate && cr) { P.crate.x = cr[0]; P.crate.z = cr[1]; P.crate.y = topGround(cr[0], cr[1]); P.crate.g.position.set(P.crate.x, P.crate.y, P.crate.z); } zmCrateKits(P); });
  ZM.stage = d.st | 0; ZM.finEnd = d.f || 0; ZM.hordeOn = false;
  if (ZM.finEnd) game.roundEnd = ZM.finEnd;
  for (const a of actors) { a.zSpec = 0; a.revives = 0; }
}
// 快照:[關卡, 撤離時間, 屍潮中, 每個倖存者 [編號, 急救包, 治療開始, 倒地次數, 屍液到期, 壓住他的撲咬者]]
function zmNet() {
  const t = game.time;
  return [ZM.stage, ZM.finEnd ? r2n(ZM.finEnd) : 0, ZM.hordeLeft > 0 || t < ZM.hordeT - (ZM.finEnd ? 20 : 60) + 12 ? 1 : 0,
    zmSv().map(a => [a.nid, a.zKit ? 1 : 0, a.zHeal ? r2n(a.zHeal) : 0, a.zDowns | 0, a.zBile > t ? r2n(a.zBile) : 0, a.zmPin ? a.zmPin.nid : -1, a.zSpec | 0, a.revives | 0])];
}
function zmFromNet(Z) {
  if (!Z) return;
  if (Z[0] !== ZM.stage) zmStageFx(Z[0], Z[1]);
  ZM.finEnd = Z[1] || 0; if (ZM.finEnd) game.roundEnd = ZM.finEnd;
  ZM.hordeOn = !!Z[2];
  for (const r of Z[3] || []) {
    const a = actors[r[0]]; if (!a) continue;
    a.zKit = !!r[1]; a.zHeal = r[2] || 0; a.zDowns = r[3]; a.zBile = r[4] || 0; a.zmPin = r[5] >= 0 ? actors[r[5]] || null : null; a.zSpec = r[6]; a.revives = r[7];
  }
}
// 主機收到客人的請求
function zmNetIn(a, d) {
  if (d.t === 'zh') { zmHealStart(a); return true; }
  if (d.t === 'zu') { zmUse(a); return true; }
  return false;
}
// 客人收到主機的事件
function zmNetEv(d) {
  const A = i => actors[i] || null;
  if (d.t === 'za') { const z = A(d.i); if (z) { z.zAtkAt = game.time; if (Math.random() < 0.5 && z.alive) zmSnd(z, z.zkind === 'brute' ? 'zRoar' : 'zAttack', 0.8, 8); } return true; }
  if (d.t === 'zlp') { const z = A(d.i); if (z) zmSnd(z, 'zLeap', 1, 12); return true; }
  if (d.t === 'zpn') { const z = A(d.z), s = d.s >= 0 ? A(d.s) : null; if (s) { s.zmPin = z; zmPinFx(z, s); } return true; }
  if (d.t === 'zsp') { zmSpitAdd(new V3(d.o[0], d.o[1], d.o[2]), new V3(d.v[0], d.v[1], d.v[2]), false); Snd.play('zSpit', { pos: new V3(d.o[0], d.o[1], d.o[2]), vol: 0.9, range: 10, curve: 1.5 }); return true; }
  if (d.t === 'zac') { zmPoolAdd(d.x, d.y, d.z, d.r, d.d, true); return true; }
  if (d.t === 'zbl') { zmBile(new V3(d.x, d.y, d.z), (d.h || []).map(A).filter(Boolean)); return true; }
  if (d.t === 'zhd') { zmHordeFx(); return true; }
  if (d.t === 'zbr') { zmBruteFx(); return true; }
  if (d.t === 'zkt') { const P = ZM.pts[d.i]; if (P) { P.kits = d.n; zmCrateKits(P); } return true; }
  if (d.t === 'zst') { zmStageFx(d.s, d.f); return true; }
  if (d.t === 'zend') { ZM.win = !!d.w; ZM.endMsg = d.s; game.state = 'end'; HUD.center(d.w ? '成功撤離!' : '全員陣亡', d.s, 5, d.w ? '#9fe86a' : '#ff6a5a'); return true; }
  if (d.t === 'zgo') { ZM.win = !!d.w; ZM.endMsg = d.s; for (const r of d.st || []) { const a = A(r[0]); if (a) { a.kills = r[1]; a.zSpec = r[2]; a.revives = r[3]; a.deaths = r[4]; } } zmShowOver(!!d.w); return true; }
  return false;
}
