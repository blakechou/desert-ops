'use strict';
// ======================================================================
//  屍潮求生追加機制 (第十章起):
//   腎上腺素 (T 使用,加速 + 補 30 血,畫面四周淡黃)、倒地時畫面四周淡紅
//   定點格林機槍、開合橋升橋倒數、修軍卡 (零件搬運)、停好的軍卡撤離、會丟石塊的變種巨屍
// ======================================================================
const ZX_ADR_T = 12, ZX_ADR_MAX = 2, ZX_ADR_HP = 30, ZX_ADR_SPD = 1.3;
const ZX_GUN_RATE = 0.055, ZX_GUN_DMG = 30, ZX_GUN_ARC = 1.75, ZX_ROCK_G = 16;
const zxAdrOn = a => !!a && (a.zAdrT || 0) > game.time;
const zxSpd = a => game.mode !== 'zm' ? 1 : (zxAdrOn(a) ? ZX_ADR_SPD : 1) * ydSpd(a) * dqSpd(a) * tcSpd(a) * lsSpd(a);
const zxDef = () => MAPDEFS[CUR_MAP] || {};
const zxCurK = () => (ZM.pts[ZM.stage] || {}).kind;
const zxNextK = () => (ZM.pts[ZM.stage + 1] || {}).kind;

function zxClear() {
  zyClear(); cvClear(); ydClear(); qtClear(); bkClear(); dqClear(); tcClear(); lsClear(); rlClear(); bdClear();
  if (ZM.bridgeBox) { const i = boxes.indexOf(ZM.bridgeBox); if (i >= 0) { boxes.splice(i, 1); buildCollisionGrid(); } }
  for (const R of ZM.rocks || []) if (R.m) scene.remove(R.m);
  for (const a of actors) { a.zTur = -1; a.zAdrT = 0; a.zAdr = 0; a.rkWind = 0; }
  ZM.exitDoor = null;
  Object.assign(ZM, { bridge: { raised: false, t0: 0, horn: 0 }, bridgeBox: null, guns: [], rocks: [], holds: new Map(), mutDone: false, hotDone: false, zxWave: 0, truckVis: null, leaves: null });
}

// ---------------------------------------------------------------------
//  腎上腺素
// ---------------------------------------------------------------------
function zxAdrMesh() {
  const g = new THREE.Group(), M = BR_MATS;
  if (!M.adr) { M.adr = std({ color: 0xf0d040, roughness: 0.35, metalness: 0.2 }); M.adrB = std({ color: 0x2a6ad0, roughness: 0.4 }); M.adrC = std({ color: 0xe8e8e0, roughness: 0.5 }); }
  const cyl = (r, h, m, y) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12).rotateZ(Math.PI / 2), m); o.position.y = y; o.castShadow = true; g.add(o); return o; };
  cyl(0.045, 0.26, M.adr, 0.05); const c = cyl(0.05, 0.06, M.adrB, 0.05); c.position.x = 0.15; const t = cyl(0.03, 0.05, M.adrC, 0.05); t.position.x = -0.15;
  const band = cyl(0.047, 0.04, M.adrB, 0.05); band.position.x = -0.03;
  return g;
}
function zxAdrUse(a) {
  if (!a || !a.alive || a.downed || a.zmPin || !(a.zAdr > 0)) return false;
  a.zAdr--; a.hp = Math.min(100, a.hp + ZX_ADR_HP); a.zAdrT = game.time + ZX_ADR_T;
  hintA(a, `打了一針腎上腺素 — +${ZX_ADR_HP} 血,${ZX_ADR_T} 秒內跑得更快`, 2);
  if (a === player) { Snd.play('ammoLoad', { vol: 0.7, rate: 1.6 }); Snd.play('pickup', { vol: 0.6, rate: 0.7 }); }
  else Snd.play('ammoLoad', { pos: a.pos.clone(), vol: 0.5, rate: 1.6, range: 5 });
  return true;
}
function zxAdrKey() {
  const p = player;
  if (!(p.zAdr > 0)) { HUD.hint('沒有腎上腺素 — 偶爾可以在路上或殭屍身上撿到', 1.5); return; }
  if (p.downed) { HUD.hint('倒地時不能打腎上腺素', 1.2); return; }
  if (NET.client) { NET.send({ t: 'zad' }); p.zAdrT = game.time + ZX_ADR_T; } else zxAdrUse(p);
}
addEventListener('keydown', e => {
  if (e.code !== 'KeyT' || e.repeat || !isZm() || !inGame() || !player || !player.alive) return;
  if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  e.preventDefault(); zxAdrKey();
}, true);
// 畫面四周:腎上腺素 = 淡黃、倒地 = 淡紅 (像眼睛充血)
function zxScreenFx() {
  const mk = (id, col) => zmEl(id, `position:fixed;inset:0;z-index:4;pointer-events:none;opacity:0;transition:opacity .35s;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 38%,${col} 100%)`);
  const Y = mk('zxAdrFx', 'rgba(255,226,110,.62)'), R = mk('zxDownFx', 'rgba(200,16,10,.7)');
  const p = player, live = isZm() && inGame() && p && p.alive && !zmCine(), t = game.time;
  const ad = live && zxAdrOn(p), dn = live && p.downed;
  Y.style.opacity = ad ? (0.62 + 0.22 * Math.sin(t * 7)) * Math.min(1, (p.zAdrT - t) / 1.5) : 0;
  R.style.opacity = dn ? 0.55 + 0.25 * Math.sin(t * 2.6) + (p.hp < 120 ? 0.2 : 0) : 0;
}

// ---------------------------------------------------------------------
//  格林機槍 (MAPDEFS.zmGuns)
// ---------------------------------------------------------------------
function zxGunScene(root) {
  const L = zxDef().zmGuns || []; ZM.guns = []; if (L.length) { gatCasings(root); gatSoundInit(); }
  const M = zmMats();
  if (!M.gunB) { M.gunB = std({ color: 0x2a2e2c, metalness: 0.7, roughness: 0.4 }); M.gunO = std({ color: 0x4a5236, metalness: 0.3, roughness: 0.6 }); M.gunH = new THREE.MeshBasicMaterial({ color: 0xff4a12, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }); M.gunC = std({ color: 0xb98a3c, metalness: 0.8, roughness: 0.35 }); }
  L.forEach((D, i) => {
    const g = new THREE.Group(); g.position.set(D.x, D.y, D.z); root.add(g);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 0.9, 12), M.gunO); base.position.y = 0.45; g.add(base);
    const yawG = new THREE.Group(); yawG.position.y = 1.05; g.add(yawG);
    const pitchG = new THREE.Group(); yawG.add(pitchG);
    lb(pitchG, 0.5, 0.42, 0.7, M.gunO, 0, 0, 0.15); lb(pitchG, 0.26, 0.1, 0.62, M.gunB, 0, 0.25, 0.12); lb(pitchG, 0.34, 0.05, 0.2, M.gunO, 0, 0.32, 0.3);
    // 馬達、彈箱、供彈帶、握把、準星
    const cy = (r, h, m, x, y, z, ax) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), m); if (ax === 'x') o.rotation.z = Math.PI / 2; else if (ax === 'z') o.rotation.x = Math.PI / 2; o.position.set(x, y, z); o.castShadow = true; pitchG.add(o); return o; };
    cy(0.11, 0.42, M.gunB, 0.2, 0.16, 0.02, 'z'); cy(0.17, 0.12, M.gunB, 0, 0, -0.28, 'z');
    lb(pitchG, 0.34, 0.42, 0.52, M.gunO, -0.52, -0.1, 0.2); lb(pitchG, 0.36, 0.04, 0.54, M.gunB, -0.52, 0.12, 0.2);
    for (let k = 0; k < 9; k++) { const u = k / 8, b = cy(0.017, 0.15, M.gunC, -0.47 + u * 0.24, 0.15 + Math.sin(u * Math.PI) * 0.12, 0.06, 'z'); b.rotation.z = u; }
    for (const s of [-1, 1]) { cy(0.022, 0.2, M.gunB, s * 0.17, 0.08, 0.66); cy(0.018, 0.16, M.gunB, s * 0.17, 0.16, 0.58, 'z'); }
    lb(pitchG, 0.02, 0.12, 0.02, M.gunB, 0, 0.35, -0.12);
    for (const s of [-1, 1]) lb(pitchG, 0.05, 0.3, 0.3, M.gunB, s * 0.32, -0.05, 0.55);
    const barrels = new THREE.Group(); barrels.position.set(0, 0, -0.2); pitchG.add(barrels);
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6).rotateX(Math.PI / 2), M.gunB); b.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, -0.75); barrels.add(b); }
    for (const z of [-0.2, -1.3]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12).rotateX(Math.PI / 2), M.gunB); r.position.z = z; barrels.add(r); }
    const heat = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.2, 10, 1, true).rotateX(Math.PI / 2), M.gunH.clone()); heat.position.z = -0.8; barrels.add(heat);
    const flash = new THREE.Sprite(flashSpriteMat.clone()); flash.position.set(0, 0, -1.8); flash.visible = false; pitchG.add(flash);
    const flame = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: flash.material.map, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, side: THREE.DoubleSide })); flame.position.set(0, 0, -2.25); flame.visible = false; pitchG.add(flame);
    ZM.guns.push({ i, D, x: D.x, y: D.y, z: D.z, yaw: D.yaw, pitch: 0, user: null, heat: 0, over: 0, firing: false, acc: 0, spin: 0, g, yawG, pitchG, barrels, heatM: heat.material, flash, flame, rec: 0, kick: 0, climb: 0, jx: 0, jy: 0, flT: 0, vAcc: 0 });
  });
}
const zxGunPivot = G => new V3(G.x, G.y + 1.05, G.z);
const zxGunArc = G => G.D.arc || ZX_GUN_ARC;
const zxGunSeat = G => { const f = fwd(G.D.arc ? G.yaw : G.D.yaw, 0); return new V3(G.x - f.x * 1.15, G.y, G.z - f.z * 1.15); };
function zxGunMuzzle(G) { const d = fwd(G.yaw, G.pitch), o = zxGunPivot(G).addScaledVector(d, 1.75); return [o, d]; }
function zxGunNear(a) {
  if (!ZM.guns || !a.alive || a.downed) return null;
  for (const G of ZM.guns) { const s = G.D.arc ? G : zxGunSeat(G); if (Math.hypot(a.pos.x - s.x, a.pos.z - s.z) < (G.D.arc ? 2.3 : 1.6) && Math.abs(a.pos.y - s.y) < 0.9) return G; }
  return null;
}
function zxGunMount(a, G) {
  if (G.user && G.user !== a && G.user.alive) { if (G.user.isBot && !a.isBot) zxGunLeave(G.user); else { hintA(a, G.user.name + ' 正在操作這挺機槍', 1.5); return false; } }
  if (a.zTur >= 0) zxGunLeave(a);
  G.user = a; a.zTur = G.i; a.zoom = 0; a.reloading = false; a.yaw = G.yaw; a.pitch = G.pitch; a.vel.set(0, 0, 0); a.zTurF = false;
  if (a === player) HUD.hint('格林機槍:滑鼠瞄準 · 按住左鍵掃射 · 槍管過熱要停一下 · E 離開', 4);
  return true;
}
function zxGunLeave(a) { const G = ZM.guns && ZM.guns[a.zTur]; if (G && G.user === a) { G.user = null; G.firing = G.trig = false; } a.zTur = -1; a.zTurF = false; }
function zxGunUse(p) {
  if (p.zTur >= 0) { zxGunLeave(p); if (NET.client) NET.send({ t: 'ztu', g: -1 }); return true; }
  const G = zxGunNear(p); if (!G) return false;
  if (NET.client) { if (G.user && G.user !== p && !G.user.isBot) { HUD.hint(G.user.name + ' 正在操作這挺機槍', 1.5); return true; } p.zTur = G.i; p.zTurLock = game.time + 1.2; G.user = p; p.yaw = G.yaw; p.pitch = 0; HUD.hint('格林機槍:滑鼠瞄準 · 按住左鍵掃射 · 槍管過熱要停一下 · E 離開', 4); NET.send({ t: 'ztu', g: G.i, y: r2n(p.yaw), p: 0, f: 0 }); return true; }
  return zxGunMount(p, G);
}
// 玩家操作 (ui.js updatePlayer 裡呼叫;回傳 true 代表這格不做一般移動)
function zxGunPlayer(p, dt) {
  const G = ZM.guns && ZM.guns[p.zTur];
  if (!G || !p.alive || p.downed || p.zmPin || zmCine()) { if (G || p.zTur >= 0) { zxGunLeave(p); if (NET.client) NET.send({ t: 'ztu', g: -1 }); } return false; }
  if (eEdge) { eEdge = false; zxGunUse(p); return true; }
  p.yaw = G.D.yaw + clamp(angDiff(G.D.yaw, p.yaw), -zxGunArc(G), zxGunArc(G)); p.pitch = clamp(p.pitch, -0.55, 0.6);
  G.yaw = p.yaw; G.pitch = p.pitch;
  const s = zxGunSeat(G); p.pos.set(s.x, s.y, s.z); p.vel.set(0, 0, 0); p.onGround = true; setCrouch(p, false);
  const want = !!mouse.left && game.state === 'live';
  p.zTurF = want; 
  if (NET.client && game.time > (p.zTurSend || 0)) { p.zTurSend = game.time + 0.066; NET.send({ t: 'ztu', g: G.i, y: r2n(G.yaw), p: r2n(G.pitch), f: want ? 1 : 0 }); }
  return true;
}
// 電腦操作機槍:瞄準最近、看得到的殭屍
function zxBotGun(b, dt) {
  const G = ZM.guns && ZM.guns[b.zTur];
  if (!G || b.downed || b.zmPin || !b.alive) { zxGunLeave(b); return false; }
  const cover = zxBridgeRun() && ZM.finEnd - game.time > zxBridgeSec() - 25;
  if (!cover && !(zmCh().siege && ZM.stage === zmCh().siege - 1) && (zxBridgeRun() || zxNextK() !== 'bridge')) { zxGunLeave(b); b.curGoal = null; b.path = null; return false; }
  const s = zxGunSeat(G); b.pos.set(s.x, s.y, s.z); b.vel.set(0, 0, 0); b.onGround = true;
  const t = game.time, P = zxGunPivot(G);
  if (t > (b.zgScan || 0)) {
    b.zgScan = t + 0.25; let best = null, bd = 75;
    for (const z of actors) if (z.zkind && z.alive) {
      const dx = z.pos.x - P.x, dz = z.pos.z - P.z, d = Math.hypot(dx, dz);
      if (d < bd && Math.abs(angDiff(G.D.yaw, yawTo(dx, dz))) < zxGunArc(G) && los(P.x, P.y, P.z, z.pos.x, z.pos.y + 1.1, z.pos.z)) { bd = d; best = z; }
    }
    b.zgT = best;
  }
  const z = b.zgT;
  if (z && z.alive) {
    const dx = z.pos.x - P.x, dz = z.pos.z - P.z, d = Math.hypot(dx, dz), gy = yawTo(dx, dz), gp = Math.atan2(z.pos.y + 1.0 * (z.zScale || 1) - P.y, d);
    G.yaw += clamp(angDiff(G.yaw, gy), -3.2 * dt, 3.2 * dt); G.pitch += clamp(gp - G.pitch, -2.5 * dt, 2.5 * dt);
    G.firing = Math.abs(angDiff(G.yaw, gy)) < 0.12 && t >= G.over && G.heat < (G.cool ? 0.4 : 0.97);
    if (G.heat > 0.9) G.cool = 1; else if (G.heat < 0.4) G.cool = 0;
  } else G.firing = false;
  b.yaw = G.yaw; b.pitch = G.pitch; b.target = null; b.targetVis = false;
  moveActor(b, 0);
  return true;
}

// ---------------------------------------------------------------------
//  開合橋:按下升橋鈕後 2 分鐘升起;還在西岸的人會被關在那頭
// ---------------------------------------------------------------------
const zxBridgeSec = () => (zxDef().zmBridge || {}).sec || 120;
const zxBridgeRun = () => zxCurK() === 'bridge' && !!ZM.finEnd && !(ZM.bridge && ZM.bridge.raised);
function zxBridgeScene(root) {
  const B = zxDef().zmBridge; ZM.leaves = null; if (!B) return;
  const [g0, g1] = B.gap, W = B.z[1] - B.z[0] + 1, half = (g1 - g0) / 2;
  const M = MATS, deckM = MATS.stDeck || MATS.concrete;
  const leaf = (x, s) => {
    const p = new THREE.Group(); p.position.set(x, 0, 0); root.add(p);
    const slabM = new THREE.Mesh(new THREE.BoxGeometry(half, 1.2, W), M.stConc || MATS.concrete); slabM.position.set(s * half / 2, -0.6, 0); slabM.castShadow = slabM.receiveShadow = true; p.add(slabM);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(half, W - 1), deckM); top.rotation.x = -Math.PI / 2; top.position.set(s * half / 2, 0.012, 0); p.add(top);
    for (const z of [B.z[0] + 0.1, B.z[1] - 0.1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(half, 1.0, 0.12), M.stSteel || MATS.metalCap); r.position.set(s * half / 2, 0.5, z); p.add(r); }
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, W - 1), M.stYel || MATS.metalCap); stripe.position.set(s * (half - 0.2), 0.03, 0); p.add(stripe);
    return p;
  };
  const lamps = [];
  for (const x of [g0 - 1, g1 + 1]) for (const z of [B.z[0] - 0.4, B.z[1] + 0.4]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: 0x401010 })); m.position.set(x, 1.6, z); root.add(m); lamps.push(m); }
  // 橋控室屋頂的旋轉警報燈 (只在倒數時亮)
  const SP = (zxDef().zmSpot || {}).bridge, siren = new THREE.Group();
  if (SP) {
    siren.position.set(SP[0] + 3, topGround(SP[0], SP[1]) + 5.4, SP[1] - 4);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.36, 14), new THREE.MeshBasicMaterial({ color: 0xff2a10, toneMapped: false })); siren.add(bulb);
    for (const s of [-1, 1]) { const beam = new THREE.Mesh(new THREE.ConeGeometry(1.4, 7, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xff3010, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); beam.rotation.z = s * Math.PI / 2; beam.position.x = s * 3.6; siren.add(beam); }
    siren.visible = false; root.add(siren);
  }
  ZM.leaves = { w: leaf(g0, 1), e: leaf(g1, -1), lamps, siren: SP ? siren : null };
  if (ZM.bridge && ZM.bridge.raised) zxBridgeBlock();
}
function zxBridgeAnim(t) {
  const L = ZM.leaves, B = ZM.bridge; if (!L || !B) return;
  const k = B.raised ? clamp((t - B.t0) / 7, 0, 1) : 0, a = (1 - Math.cos(k * Math.PI)) / 2 * 1.2;
  L.w.rotation.z = a; L.e.rotation.z = -a;
  const run = zxBridgeRun(), on = (run || (B.raised && k < 1)) && Math.sin(t * 9) > 0;
  for (const m of L.lamps) m.material.color.setHex(on ? 0xff3010 : 0x401010);
  const D = zxDef().zmBridge, mid = D ? (D.gap[0] + D.gap[1]) / 2 : 0;
  // 升橋倒數:全城都聽得到的警報 (橋控室屋頂的警報器 + 橋塔上的喇叭)
  if (run && t > B.horn) {
    B.horn = t + 3.8;
    Snd.play('zAlarm', { vol: ZM.finEnd - t < 30 ? 0.62 : 0.48, rate: 0.82, rev: 0.35 });
    Snd.play('zAlarm', { pos: new V3(mid, 18, 0), vol: 1, range: 160, curve: 0.7, rate: 0.6, rev: 0.5 });
  }
  if (L.siren) { L.siren.visible = run; if (run) L.siren.rotation.y = t * 6; }
  if (B.raised && k < 1 && t > (B.grind || 0)) { B.grind = t + 0.8; Snd.play('metroRumble', { pos: new V3(mid, 2, 0), vol: 0.9, range: 90, curve: 0.8, rate: 0.6, rev: 0.4 }); }
}
function zxBridgeBlock() {
  const B = zxDef().zmBridge; if (!B || ZM.bridgeBox) return;
  ZM.bridgeBox = { min: { x: B.gap[0], y: 0, z: B.z[0] - 0.6 }, max: { x: B.gap[1], y: 14, z: B.z[1] + 0.6 }, mat: 'concrete' };
  boxes.push(ZM.bridgeBox); buildCollisionGrid();
}
function zxBridgeFx(fin) {
  ZM.finEnd = fin; ZM.finT0 = game.time; ZM.bridge.horn = 0;
  HUD.center('升橋倒數開始!', `大橋 ${Math.round(fin - game.time)} 秒後升起 — 警報聲把整個西岸的屍群都引過來了!所有人衝過橋中段,留在西岸的人會跟屍群一起被關在那頭`, 6, '#ff6a4a');
  Snd.play('zScream', { vol: 0.8, rev: 0.5 });
}
// 主機:時間到 (或大家都過橋了) 就升橋
function zxBridgeHost() {
  const B = ZM.bridge, D = zxDef().zmBridge; if (!B || !D || zxCurK() !== 'bridge' || B.raised) return;
  const sv = zmSv().filter(s => s.alive), over = s => s.pos.x > D.gap[1] + 1.5;
  const all = sv.length && sv.every(over);
  if (ZM.finEnd && !all) return;
  if (ZM.finEnd) { ZM.finEnd = 0; zmAlarmOff(); }
  zxBridgeRaise();
}
function zxBridgeRaise() {
  const B = ZM.bridge, D = zxDef().zmBridge; if (B.raised) return;
  B.raised = true; B.t0 = game.time;
  const lost = [];
  for (const a of actors) {
    if (!a.alive) continue;
    if (a.pos.x > D.gap[0] - 0.5 && a.pos.x < D.gap[1] + 0.5 && Math.abs(a.pos.z) < 8) { a.pos.x = a.team === 'CT' ? D.gap[1] + 1.2 : D.gap[0] - 1.2; a.vel.set(0, 0, 0); a.tp = (a.tp | 0) + 1; }
    if (a.team === 'CT' && a.pos.x < D.gap[0]) lost.push(a);
  }
  zxBridgeBlock();
  for (const a of lost) { if (a.zTur >= 0) zxGunLeave(a); killActor(a, null, '被關在西岸'); }
  const msg = lost.length ? `大橋升起了 — ${lost.map(a => a.name).join('、')} 被關在西岸的屍群裡…` : '大橋升起了!西岸的屍群被擋在斷開的橋面另一頭';
  HUD.center('', msg, 5, lost.length ? '#ff7a5a' : '#9fe86a'); NET.ev({ t: 'hi', s: msg, d: 5 });
  ZM.hordeLeft = 0; ZM.hordeT = game.time + 40;
}
function stSpawnBlock(n) {
  const B = ZM.bridge, D = zxDef().zmBridge; if (!B || !D) return false;
  const bi = ZM.pts.findIndex(p => p.kind === 'bridge');
  if (!B.raised) return ZM.stage <= bi ? n.x > (ZM.stage < bi ? D.west : D.gap[0]) : false;   // 升橋前:橋上另外安排 (js/convoy.js)
  if (n.x < (D.east || D.gap[1]) + 4) return true;
  const zn = stZone(n.x, n.z); if (zn === 4) return !(ZM.exG && ZM.exG.open);
  return zn === 3 && zmZoneOpen() < 1;
}

// ---------------------------------------------------------------------
//  修軍卡:發動機、輪胎、兩桶汽油 (ZM_COLL.parts;位置固定在 MAPDEFS.zmParts)
// ---------------------------------------------------------------------
const ZX_PART = { engine: ['發動機', '裝上了發動機'], tire: ['輪胎', '換上了輪胎'], fuel: ['汽油桶', '加了一桶汽油'] };
const zxPartName = c => (ZX_PART[c && c.type] || ZX_PART.fuel)[0];
function zxPartsStart(P) {
  const L = zxDef().zmParts; if (!L) return false;
  ZM.cans = L.map(q => ({ x: q.p[0], y: topGround(q.p[0], q.p[1]), z: q.p[1], carrier: null, type: q.type }));
  ZM.fuel = { P, need: ZM.cans.length, got: 0 }; ZM.hordeT = game.time + 8;
  zmFuelFx(); return true;
}
function zxPartsLeft() { const n = {}; for (const c of ZM.cans || []) n[c.type] = (n[c.type] || 0) + 1; return n; }
function zxPartMesh(type) {
  const M = zmMats(), g = new THREE.Group();
  if (!M.partE) { M.partE = std({ color: 0x5a6266, metalness: 0.7, roughness: 0.4 }); M.partE.emissive = new THREE.Color(0xffffff); M.partE.emissiveIntensity = 0; M.partT = std({ color: 0x1a1a1a, roughness: 0.9 }); M.partT.emissive = new THREE.Color(0xffffff); M.partT.emissiveIntensity = 0; }
  let m;
  if (type === 'engine') {
    m = M.partE.clone();
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.46), m); b.position.y = 0.24; b.castShadow = true; g.add(b);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.34), m); h.position.y = 0.5; g.add(h);
    for (const x of [-0.18, 0, 0.18]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 8), M.canM); c.position.set(x, 0.62, 0); g.add(c); }
  } else if (type === 'tire') {
    m = M.partT.clone();
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.17, 10, 18), m); t.position.y = 0.57; t.castShadow = true; g.add(t);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 12).rotateX(Math.PI / 2), M.partE); hub.position.y = 0.57; g.add(hub);
  } else return zmCanMesh('fuel');
  g.userData.m = m; scene.add(g); return g;
}
// 軍卡:停在上車點北邊,缺的零件看得出來;引擎發動後震動冒煙
function zxTruckScene(root) {
  const E = (zxDef().zmTruck || {}).E; if (!E || !zmCh().parked) return;
  const g = zmMilTruck(cvOn()); ZM.truck = g; ZM.truckOff = 4.2;
  g.position.set(E[0], topGround(E[0], E[1]), E[1] + ZM.truckOff);
  const M = zmMats();
  const wheel = g.userData.wheel;
  const hood = new THREE.Group(); hood.position.set(3.4, 1.8, 0); g.add(hood); lb(hood, 1.0, 0.06, 2.3, M.milB, 0.5, 0, 0);
  const engine = lb(g, 0.9, 0.6, 1.4, M.partE || M.milK, 3.9, 1.25, 0);
  const cans = new THREE.Group(); g.add(cans);
  for (const z of [-0.5, 0.5]) { const c = zmCanMesh('fuel'); scene.remove(c); c.position.set(-3.85, 0.9, z); c.rotation.y = Math.PI / 2; cans.add(c); }
  const jack = lb(g, 0.3, 0.5, 0.3, M.milK, -2.8, 0.25, 1.1);
  ZM.truckVis = { g, wheel, hood, engine, cans, jack };
  zxTruckParts();
}
function zxTruckParts() {
  const V = ZM.truckVis; if (!V) return;
  const P = ZM.pts.find(p => p.kind === 'parts'), done = !P || ZM.stage >= P.i;
  const left = done ? {} : ZM.fuel && ZM.fuel.P.kind === 'parts' ? zxPartsLeft() : { engine: 1, tire: 1, fuel: 2 };
  const ok = k => !left[k];
  if (V.wheel) V.wheel.visible = ok('tire'); V.jack.visible = !ok('tire');
  V.engine.visible = ok('engine'); V.hood.rotation.z = ok('engine') ? 0 : 1.1;
  V.cans.children.forEach((c, i) => { c.visible = (2 - (left.fuel || 0)) > i; });
}
function zxTruckTick(dt) {
  if (cvOn()) return;                                     // 第十章:js/convoy.js 自己畫
  if (CUR_MAP === 'yunling' && ZM.truck) { zyEndTick(); return; }
  if (CUR_MAP === 'yunding' && ZM.truck) { ydEndTick(dt); return; }
  if (CUR_MAP === 'jingcheng' && ZM.truck) { qtEndTick(); return; }
  if (CUR_MAP === 'beian' && ZM.truck) { bkEndTick(); return; }
  if (CUR_MAP === 'shenting' && ZM.truck) { dqEndTick(); return; }
  if (CUR_MAP === 'tuichao' && ZM.truck) { tcEndTick(); return; }
  if (CUR_MAP === 'liusha' && ZM.truck) { lsEndTick(); return; }
  if (CUR_MAP === 'lieche' && ZM.truck) { rlEndTick(); return; }
  const P = ZM.pts[ZM.pts.length - 1], g = ZM.truck; if (!P || !g) return;
  const t = game.time, run = ZM.stage >= ZM.pts.length - 1;
  let x = P.x;
  if (ZM.outro) { const q = Math.max(0, t - ZM.outro.t0 - 0.6); x = P.x + q * q * 3.5; }
  g.visible = true; g.position.set(x, P.y + (run ? Math.sin(t * 31) * 0.012 : 0), P.z + (ZM.truckOff || 0)); g.rotation.y = 0;
  zxTruckParts();
  if (run && Math.random() < (ZM.outro ? 0.7 : 0.35)) PS.soft.spawn(new V3(x - 3.6, P.y + 0.4, P.z + (ZM.truckOff || 0) - 1), new V3(rand(-1, 0), rand(0.3, 0.9), rand(-0.3, 0.3)), [0.35, 0.34, 0.32], rand(0.5, 1.0), 0.45, 2.2, 0.5, 0, 0.6);
  if (run && t > (ZM.truckSnd || 0) && nearCam(g.position, 90)) { ZM.truckSnd = t + 0.9; Snd.play('zRotor', { pos: g.position.clone(), vol: 1, rate: ZM.outro ? 0.5 : 0.33, range: 45, curve: 1 }); }
}
const zmTruckTxt = () => Object.assign({ on: null, hold: '軍方車隊還有 {s} 秒抵達 — 守住檢查站!', ready: ['軍方卡車來了!', '等卡車停好,所有活著的隊友跑到卡車旁邊 (黃圈) — 所有活著的人到齊才會出發'], outro: '卡車載著倖存者衝出檢查站,往安全區開去…這一夜,終於結束了。' }, zmCh().truckTxt);

// ---------------------------------------------------------------------
//  變種巨屍:比巨屍大一圈,會舉起石塊往人丟
// ---------------------------------------------------------------------
function zxMakeMut() {
  if (ZK.mutSkin == null) return null;
  const a = makeActor('變種巨屍', 'T', true, ZK.mutSkin);
  zmInitLook(a, ZK.mutSkin); a.zBornVar = ''; a.squad = 100; a.model.visible = false; a.weapons = [null, null, null, null, null];
  actors.push(a); return a;
}
function zxMutSpawn() {
  const z = actors.find(a => a.zMut); if (!z || z.alive) return true;
  if (!zmSpawnAt(z, zmHiddenSpot(26, 48, true), true)) return false;
  z.hp = Math.round(6400 * zmD().bruteHp); z.rkCD = game.time + 4; z.rkWind = 0;
  zxMutFx(); NET.ev({ t: 'zmu' }); return true;
}
function zxMutFx() {
  HUD.center('變種巨屍出現了!', '牠會舉起石塊砸人 — 看到牠舉起手就找掩護,集中火力打牠!', 5, '#ff4a2a');
  Snd.play('zRoar', { vol: 1, rev: 0.5, rate: 0.7 }); shake = Math.max(shake, 0.5);
}
// 由 zmZombie 呼叫 (主機);回傳 true 代表這一格已經處理完
function zxMutant(z, tg, d, dx, dz, dy, dt) {
  const t = game.time;
  if (z.rkWind) {
    z.yaw += clamp(angDiff(z.yaw, yawTo(dx, dz)), -5 * dt, 5 * dt);
    z.vel.x *= 0.7; z.vel.z *= 0.7; moveActor(z, dt);
    if (t >= z.rkWind) { z.rkWind = 0; zxRockThrow(z, tg); }
    return true;
  }
  if (z.see && d > 7 && d < 46 && t > (z.rkCD || 0) && t > (z.stunT || 0)) {
    z.rkWind = t + 1.1; z.rkCD = t + rand(3.5, 5); z.zAtkAt = t; z.zHand = 1;
    zxRockHold(z); NET.ev({ t: 'zrw', i: z.nid });
    zmSnd(z, 'zAlert', 1, 14);
    return true;
  }
  return false;
}
function zxRockMesh() {
  const M = zmMats();
  if (!M.rock) M.rock = std({ color: 0x6a6258, roughness: 0.95, flatShading: true });
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6, 0), M.rock); m.scale.set(1, 0.8, 0.9); m.castShadow = true; scene.add(m); return m;
}
const zxHand = z => new V3(z.pos.x, z.pos.y + 2.25 * (z.zScale || 1), z.pos.z);
function zxRockHold(z) { if (!ZM.holds) ZM.holds = new Map(); if (ZM.holds.has(z)) return; ZM.holds.set(z, { m: zxRockMesh(), t0: game.time }); }
function zxRockDrop(z) { const H = ZM.holds && ZM.holds.get(z); if (H) { scene.remove(H.m); ZM.holds.delete(z); } }
function zxRockThrow(z, tg) {
  zxRockDrop(z);
  if (!tg || !tg.alive) return;
  const o = zxHand(z), d = Math.hypot(tg.pos.x - o.x, tg.pos.z - o.z), T = clamp(d / 21, 0.65, 2.1);
  const tx = tg.pos.x + tg.vel.x * T * 0.6, tz = tg.pos.z + tg.vel.z * T * 0.6, ty = tg.pos.y + 0.6;
  const v = new V3((tx - o.x) / T, (ty - o.y + 0.5 * ZX_ROCK_G * T * T) / T, (tz - o.z) / T);
  zxRockAdd(o, v, z, true);
  NET.ev({ t: 'zrk', i: z.nid, p: [r2n(o.x), r2n(o.y), r2n(o.z)], v: [r2n(v.x), r2n(v.y), r2n(v.z)] });
}
function zxRockAdd(o, v, by, host) {
  (ZM.rocks || (ZM.rocks = [])).push({ p: o.clone(), v: v.clone(), by, host, m: zxRockMesh(), t0: game.time });
  Snd.play('zSweep', { pos: o.clone(), vol: 1, range: 12, rate: 0.5 });
}
function zxRockTick(dt) {
  const L = ZM.rocks || [];
  for (let i = L.length - 1; i >= 0; i--) {
    const R = L[i], o = R.p.clone();
    R.v.y -= ZX_ROCK_G * dt; R.p.addScaledVector(R.v, dt);
    R.m.position.copy(R.p); R.m.rotation.x += dt * 6; R.m.rotation.z += dt * 4;
    const seg = R.p.clone().sub(o), len = seg.length(); let hit = null;
    if (len > 1e-4) { seg.divideScalar(len); const w = rayWorld(o, seg, len); if (w) hit = o.clone().addScaledVector(seg, Math.max(0, w.t - 0.2)); }
    if (!hit && R.host) for (const s of zmSv()) if (s.alive && Math.hypot(s.pos.x - R.p.x, s.pos.z - R.p.z) < 0.9 && R.p.y > s.pos.y - 0.2 && R.p.y < s.pos.y + 2) { hit = R.p.clone(); break; }
    if (!hit && (R.p.y < -20 || game.time - R.t0 > 6)) hit = R.p.clone();
    if (hit) { L.splice(i, 1); scene.remove(R.m); zxRockBoom(hit, R); }
  }
  if (ZM.holds) for (const [z, H] of ZM.holds) {
    if (!z.alive || game.time - H.t0 > 2.5) { scene.remove(H.m); ZM.holds.delete(z); continue; }
    const k = Math.min(1, (game.time - H.t0) / 0.6), p = zxHand(z); p.y += 0.6 * k * (z.zScale || 1);
    const f = fwd(z.yaw, 0); p.addScaledVector(f, -0.5 * k);
    H.m.position.copy(p); H.m.rotation.y += 0.02;
  }
}
function zxRockBoom(p, R) {
  for (let i = 0; i < 14; i++) PS.soft.spawn(p.clone(), new V3(rand(-3, 3), rand(1, 4), rand(-3, 3)), [0.52, 0.48, 0.42], rand(0.8, 1.6), 0.6, rand(1, 2), 0.6, -0.02, 1.4, rand(-1, 1));
  if (typeof fxImpact === 'function') for (let i = 0; i < 4; i++) fxImpact(p.clone(), new V3(rand(-1, 1), 1, rand(-1, 1)).normalize(), 'concrete');
  Snd.play('explosion', { pos: p.clone(), vol: 0.75, rate: 0.62, range: 30, curve: 1, rev: 0.35 });
  if (nearCam(p, 10)) shake = Math.max(shake, 0.45 * (1 - camera.position.distanceTo(p) / 12));
  if (!R.host) return;
  for (const s of zmSv()) {
    if (!s.alive) continue;
    const dx = s.pos.x - p.x, dz = s.pos.z - p.z, d = Math.hypot(dx, dz, (s.pos.y + 0.9 - p.y) * 0.7);
    if (d > 3.3 || !los(p.x, p.y + 0.3, p.z, s.pos.x, s.pos.y + 1, s.pos.z, true)) continue;
    const dir = new V3(dx, 0, dz); if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0); dir.normalize();
    applyDamage(s, R.by && R.by.alive ? R.by : null, Math.round(34 * (1 - d / 3.3 * 0.55)), 'chest', '石塊', 1, dir);
    if (s.alive && !s.downed) { s.vel.x += dir.x * 7; s.vel.z += dir.z * 7; s.vel.y = 3.6; s.onGround = false; }
  }
}

// ---------------------------------------------------------------------
//  每一格 (主機 + 客人)
// ---------------------------------------------------------------------
// 爬上岸、從水裡 / 泥裡 / 沙裡冒出來、陷進流沙、爬上列車:要在人物動畫之後才套用 (animateModel 每格都會把位置重設回地面)
function zmRisePose() {
  const t = game.time, up = (z, t0, T, h) => { const k = (t - t0) / T; if (k > 0 && k < 1) z.model.position.y = z.pos.y - h * (1 - k) * (1 - k); };
  for (const z of actors) {
    if (!z.model || !z.alive) continue;
    if (z.lsK > 0.02 && z !== player && ZM.ls) z.model.position.y = z.pos.y - (z.zkind ? 1.7 : 1.05) * z.lsK;
    if (!z.zkind) continue; if (z.bkUp) up(z, z.bkUp, 0.9, 1.9); if (z.dqUp) up(z, z.dqUp, 1.1, 1.75); if (z.tcUp) up(z, z.tcUp, 0.95, 1.75); if (z.lsUp) up(z, z.lsUp, 1, 1.75);
  }
  rlClimbVis();
}
function zxVis(dt) {
  zyVis(); cvVis(dt); ydVis(dt); qtVis(dt); bkVis(dt); dqVis(dt); tcVis(dt); lsVis(dt); rlVis(dt); bdVis();
  zxScreenFx(); zxGunVis(dt); zxRockTick(dt); zxExitDoorTick(dt);
  if (ZM.bridge && ZM.bridge.raised && !ZM.bridgeBox) zxBridgeBlock();
}
function zxHost(dt) {
  zxGunHost(dt); zxBridgeHost(); zyHost(dt); cvHost(dt); ydHost(dt); qtHost(dt); bkHost(dt); dqHost(dt); tcHost(dt); lsHost(dt); rlHost(dt); bdHost();
  const t = game.time;
  for (const s of zmSv()) if (s.zTur >= 0 && (!s.alive || s.downed)) zxGunLeave(s);
}
function zxDirector(dt) {
  const C = zmCh(), D = zmD(), t = game.time;
  if (C.hot && !ZM.hotDone && !zmCine()) {
    ZM.hotDone = true; ZM.hordeLeft += Math.round(D.horde * 1.4); ZM.hordeSpot = null; ZM.hordeT = t + rand(45, 60);
    zmHordeFx(); NET.ev({ t: 'zhd' });
  }
  if (zxBridgeRun() && !ZM.hordeOn && t > (ZM.zxWave || 0) && t > ZM.finT0 + 6) {
    ZM.zxWave = t + rand(12, 16); ZM.hordeLeft += Math.round(D.horde * 0.9); ZM.hordeSpot = null; ZM.hordeT = Math.min(ZM.hordeT, t + 0.5);
  }
  zyDirector(t); ydDirector(t);
  if (C.parked && !ZM.mutDone && ZM.stage >= ZM.pts.length - (C.convoy ? 2 : 1) && ZM.finEnd && t > ZM.finT0 + 4) { if (zxMutSpawn()) ZM.mutDone = true; }
}
// 掉落與路上的腎上腺素 (所有章節)
function zxOnKill(v, k) {
  if (!k || k.team !== 'CT' || !v.zkind) return;
  const p = v.zMut ? 1 : v.zkind === 'brute' ? 0.6 : v.zkind !== 'common' ? 0.1 : 0.01;
  if (Math.random() < p) spawnItem('adren', 'adren', new V3(v.pos.x, v.pos.y + 0.8, v.pos.z), new V3(rand(-1.5, 1.5), 2.5, rand(-1.5, 1.5)), null);
  if (v.zMut) { const m = '變種巨屍倒下了!'; HUD.center('', m, 3, '#ffd27a'); NET.ev({ t: 'hi', s: m, d: 3 }); }
}
function zxRouteLoot() {
  for (let i = 1; i + 1 < ZM.pts.length; i++) if (Math.random() < 0.45) { const P = ZM.pts[i]; zmLoot(P, [['adren']], 2, 6); }
}
// 電腦:升橋倒數時衝過橋、打腎上腺素、上機槍掩護
function zxBotThink(b) {
  const t = game.time;
  if (b.zAdr > 0 && !b.downed && !zxAdrOn(b) && (b.hp < 40 || (zxBridgeRun() && zxDef().zmBridge && b.pos.x < zxDef().zmBridge.gap[0] && ZM.finEnd - t < 45))) zxAdrUse(b);
  if (b.downed || b.zmPin) return false;
  if (zyBotThink(b)) return true;
  if (cvBot(b)) return true;
  if (ydBot(b) || qtBot(b) || bkBot(b) || dqBot(b) || tcBot(b) || lsBot(b) || rlBot(b)) return true;
  const D = zxDef().zmBridge, siege = !!zmCh().siege && (ZM.stage === zmCh().siege - 1 || ZM.stage === zmCh().siege), gunStage = zxNextK() === 'bridge' || zxNextK() === 'flood' || siege;
  if (D && zxBridgeRun()) {
    if (b.zTur >= 0) { if (ZM.finEnd - t > zxBridgeSec() - 25) return false; zxGunLeave(b); }
    if (b.pos.x < D.gap[1] + 10) {
      if (!b.curGoal || !b.curGoal.zxRun || (!b.path && t > (b.zxRe || 0))) { b.zxRe = t + 1.2; b.curGoal = { p: [D.gap[1] + 16 + rand(0, 10), rand(-5, 5)], zxRun: 1 }; setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]); }
      return true;
    }
    // 已經過橋的電腦守在東岸橋頭往西掃射,不再回頭
    if (b.curGoal && b.curGoal.zxRun) { b.curGoal = null; b.path = null; }
    b.holdUntil = t + 0.6; b.holdYaw = yawTo(-1, 0);
    return true;
  }
  // 升橋前:最多兩台電腦上機槍 (至少留兩個人去按升橋鈕)
  if (gunStage && ZM.guns && ZM.guns.length && b.zTur < 0) {
    const N = ZM.pts[ZM.stage + 1], near = siege ? ZM.guns.some(q => Math.hypot(b.pos.x - q.x, b.pos.z - q.z) < 45) : Math.hypot(b.pos.x - N.x, b.pos.z - N.z) < 45;
    const st = zmSv().filter(zmStanding), busy = ZM.guns.filter(G => G.user).length;
    if (near && st.length - busy > 2 && !(b.curGoal && b.curGoal.revive)) {
      let G = b.zxGunGoal;
      if (!G || (G.user && G.user !== b)) {
        G = null; let bd = 1e9;
        for (const q of ZM.guns) if (!q.user && !zmSv().some(o => o !== b && o.zxGunGoal === q)) { const d = Math.hypot(q.x - b.pos.x, q.z - b.pos.z); if (d < bd) { bd = d; G = q; } }
        // 已經有夠多人在路上了
        if (G && zmSv().filter(o => o.zxGunGoal).length >= Math.min(2, st.length - 2)) G = null;
        b.zxGunGoal = G;
      }
      if (G) {
        const s = zxGunSeat(G);
        if (Math.hypot(b.pos.x - s.x, b.pos.z - s.z) < 1.4 && Math.abs(b.pos.y - s.y) < 0.9 || zxGunNear(b) === G) { zxGunMount(b, G); b.zxGunGoal = null; b.curGoal = null; b.path = null; return true; }
        if (!b.curGoal || !b.curGoal.zxGun || (!b.path && t > (b.zxRe || 0))) { b.zxRe = t + 1.5; b.curGoal = { p: [s.x, s.z], zxGun: 1 }; setBotGoal(b, s.x, s.z); }
        return true;
      }
    }
  } else if (b.zxGunGoal) b.zxGunGoal = null;
  // 沒有真人時:等機槍手就位再按升橋鈕 (最多等 25 秒)
  if (gunStage && b.zTur < 0 && !b.zxGunGoal && t < (ZM.cpT || 0) + 25 && zmSv().some(o => o.zxGunGoal && o.zTur < 0 && zmStanding(o))) {
    const N = ZM.pts[ZM.stage + 1];
    if (Math.hypot(b.pos.x - N.ox, b.pos.z - N.oz) < 7 && !zmSv().some(o => zmStanding(o) && !o.isBot)) { b.curGoal = null; b.path = null; b.holdUntil = t + 0.8; b.holdYaw = yawTo(-1, 0); return true; }
  }
  return false;
}

// ---------------------------------------------------------------------
//  HUD
// ---------------------------------------------------------------------
function zxHudTop(top, curK) {
  const t = game.time;
  { const q = cvHudTop(); if (q) return q; }
  if (zxBridgeRun()) {
    const s = Math.max(0, Math.ceil(ZM.finEnd - t)), D = zxDef().zmBridge, al = zmSv().filter(zmUp), over = al.filter(a => a.pos.x > D.gap[1] + 1.5).length;
    return `<b style="color:${s < 30 ? '#ff5a3a' : '#ff8a5a'}">大橋 ${s} 秒後升起 — 衝到東岸!</b> · 已過橋 ${over}/${al.length}` + (ZM.hordeOn ? ' · <b style="color:#ff8a5a">屍潮來襲!</b>' : '');
  }
  if (ZM.fuel && ZM.fuel.P.kind === 'parts') {
    const L = zxPartsLeft(), miss = Object.keys(L).map(k => ZX_PART[k][0] + (L[k] > 1 ? ' ×' + L[k] : '')).join('、');
    return `<b style="color:#ffd27a">修好軍用卡車 (${ZM.fuel.got}/${ZM.fuel.need})</b> · 還缺:${miss} · 雷達紅點是零件`;
  }
  return qtHudTop(ydHudTop(zyHudTop(top)));
}
function zxHudBits(p, bits) {
  const t = game.time;
  if (p.zTur >= 0) { const G = ZM.guns[p.zTur]; if (G) { bits.length = 0; bits.push(t < G.over ? '<b style="color:#ff6a4a">槍管過熱!冷卻中…</b>' : `<b style="color:#ffd27a">格林機槍</b> 左鍵掃射 · 熱度 ${Math.round(G.heat * 100)}%`, 'E 離開'); return; } }
  if (zxGunNear(p)) bits.push('<b style="color:#ffd27a">按 E 操作格林機槍</b>');
  if (zxAdrOn(p)) bits.push(`<b style="color:#ffe27a">腎上腺素 ${Math.ceil(p.zAdrT - t)} 秒</b>`);
  else if (p.zAdr > 0) bits.push(`<b style="color:#ffe27a">T</b> 腎上腺素 ×${p.zAdr}`);
  zyHudBits(p, bits); cvHudBits(p, bits); ydHudBits(p, bits); qtHudBits(p, bits); bkHudBits(p, bits); dqHudBits(p, bits); lsHudBits(p, bits); rlHudBits(p, bits); bdHudBits(p, bits);
  if (zxBridgeRun() && p.zTur < 0 && zxDef().zmBridge && p.pos.x < zxDef().zmBridge.gap[1]) bits.push('<span style="color:#ff8a6a">快過橋!</span>');
}

// ---------------------------------------------------------------------
//  連線
// ---------------------------------------------------------------------
function zxNet() {
  const B = ZM.bridge || {};
  return [B.raised ? r2n(B.t0) : 0, (ZM.guns || []).map(G => [r2n(G.yaw), r2n(G.pitch), G.user ? G.user.nid : -1, G.firing ? 1 : 0, Math.round(G.heat * 100), G.over > game.time ? 1 : 0]), zyNet(), cvNet(), ydNet(), bdNet(), qtNet(), bkNet(), dqNet(), tcNet(), lsNet(), rlNet()];
}
function zxFromNet(X) {
  if (!X) return;
  zyFromNet(X[2]); cvFromNet(X[3]); ydFromNet(X[4]); bdFromNet(X[5]); qtFromNet(X[6]); bkFromNet(X[7]); dqFromNet(X[8]); tcFromNet(X[9]); lsFromNet(X[10]); rlFromNet(X[11]);
  const B = ZM.bridge;
  if (B && X[0] && !B.raised) { B.raised = true; B.t0 = X[0]; zxBridgeBlock(); }
  (X[1] || []).forEach((q, i) => {
    const G = ZM.guns && ZM.guns[i]; if (!G) return;
    const u = q[2] >= 0 ? actors[q[2]] || null : null, mine = u === player || (player.zTur === i && game.time < (player.zTurLock || 0));
    if (!mine) { G.yaw = q[0]; G.pitch = q[1]; G.user = u; G.firing = !!q[3]; }
    G.heat = q[4] / 100; G.over = q[5] ? Math.max(G.over, game.time + 0.2) : Math.min(G.over, game.time);
  });
}
function zxRowOut(a) { return [a.zAdr | 0, zxAdrOn(a) ? r2n(a.zAdrT) : 0, a.zTur >= 0 ? a.zTur : -1]; }
function zxRowIn(a, r) {
  a.zAdr = r[11] | 0;
  if (a !== player || !NET.client || r[12]) a.zAdrT = r[12] || 0;
  if (a !== player || game.time > (a.zTurLock || 0)) { const g = r[13] == null ? -1 : r[13]; if (a === player && g < 0 && a.zTur >= 0) { const G = ZM.guns[a.zTur]; if (G && G.user && G.user !== player) HUD.hint(G.user.name + ' 正在操作這挺機槍', 1.5); } a.zTur = g; }
}
function zxNetIn(a, d) {
  if (cvNetIn(a, d) || ydNetIn(a, d) || qtNetIn(a, d) || bkNetIn(a, d) || dqNetIn(a, d) || tcNetIn(a, d) || lsNetIn(a, d) || bdNetIn(a, d)) return true;
  if (d.t === 'zyf') { zyFlush(a); return true; }
  if (d.t === 'zad') { zxAdrUse(a); return true; }
  if (d.t === 'ztu') {
    const g = d.g | 0;
    if (g < 0 || !ZM.guns || !ZM.guns[g]) { if (a.zTur >= 0) zxGunLeave(a); return true; }
    const G = ZM.guns[g];
    if (a.zTur !== g) { const s = zxGunSeat(G); if (!a.alive || a.downed || Math.hypot(a.pos.x - s.x, a.pos.z - s.z) > 3 || !zxGunMount(a, G)) return true; }
    G.yaw = G.D.yaw + clamp(angDiff(G.D.yaw, +d.y || 0), -zxGunArc(G), zxGunArc(G)); G.pitch = clamp(+d.p || 0, -0.55, 0.6);
    a.zTurF = !!d.f; a.zTurSeen = game.time;
    return true;
  }
  return false;
}
function zxNetEv(d) {
  if (zyNetEv(d) || cvNetEv(d) || ydNetEv(d) || qtNetEv(d) || bkNetEv(d) || dqNetEv(d) || tcNetEv(d) || lsNetEv(d) || rlNetEv(d)) return true;
  const A = i => actors[i] || null;
  if (d.t === 'zrw') { const z = A(d.i); if (z) { z.zAtkAt = game.time; zxRockHold(z); } return true; }
  if (d.t === 'zrk') { const z = A(d.i); if (z) zxRockDrop(z); zxRockAdd(new V3(...d.p), new V3(...d.v), z, false); return true; }
  if (d.t === 'zmu') { zxMutFx(); return true; }
  return false;
}
// 任務物件:升橋鈕 (橋控室裡的紅色按鈕台)、停好的軍卡不用另外擺東西
function zxActProp(P) {
  if (CUR_MAP === 'islet' && P.kind === 'key' && P.i === 8) {   // 檢疫站的檔案櫃:拉開的抽屜裡夾著 0213 號檔案
    const M = zmMats(), g = new THREE.Group(), st = ckPaint(0x5f6f6c, 0.35, 0.5, 0.6), dk = ckBlack(); g.position.set(P.ox, topGround(P.ox, P.oz), P.oz); g.rotation.y = Math.atan2(P.x - P.ox, P.z - P.oz);
    for (const x of [-0.62, 0, 0.62]) { lb(g, 0.6, 1.5, 0.62, st, x, 0.75, -0.2); for (const y of [0.25, 0.72, 1.2]) { lb(g, 0.54, 0.42, 0.03, st, x, y, 0.13); lb(g, 0.2, 0.035, 0.05, dk, x, y + 0.08, 0.16); } }
    lb(g, 0.54, 0.36, 0.5, st, 0, 1.2, 0.36); const f = lb(g, 0.36, 0.44, 0.04, rfPaint('ilFile', 192, 224, c => { c.fillStyle = '#d8b878'; c.fillRect(0, 0, 192, 224); c.fillStyle = '#7a1c14'; c.font = 'bold 44px sans-serif'; c.fillText('0213', 42, 74); c.font = 'bold 26px sans-serif'; c.fillText('試驗疫苗', 42, 118); c.fillText('第一批', 56, 154); }), 0, 1.5, 0.38); f.rotation.x = -0.25;
    P.hot = lb(g, 0.12, 0.06, 0.03, M.sirenM, 0, 1.24, 0.63); zmAddMesh(g); P.prop = g; return true;
  }
  if (CUR_MAP === 'yunding' && ydActProp(P)) return true;
  if (CUR_MAP === 'jingcheng' && qtActProp(P)) return true;
  if (CUR_MAP === 'beian' && bkActProp(P)) return true;
  if (CUR_MAP === 'shenting' && dqActProp(P)) return true;
  if (CUR_MAP === 'tuichao' && tcActProp(P)) return true;
  if (CUR_MAP === 'liusha' && lsActProp(P)) return true;
  if (CUR_MAP === 'lieche' && rlActProp(P)) return true;
  if (P.kind === 'truck' && zmCh().parked && CUR_MAP !== 'yunling') { P.prop = null; P.hot = null; return true; }
  if (!ancOn() && rigActProp(P)) return true;
  if (P.kind !== 'bridge') return false;
  const M = zmMats(), y = topGround(P.ox, P.oz), g = new THREE.Group(); g.position.set(P.ox, y, P.oz); g.rotation.y = Math.PI / 2;
  if (!M.btnR) { M.btnR = new THREE.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false }); M.btnP = std({ color: 0x3a4044, metalness: 0.5, roughness: 0.5 }); M.btnY = std({ color: 0xe0b020, roughness: 0.5 }); }
  lb(g, 1.2, 1.0, 0.7, M.btnP, 0, 0.5, 0); lb(g, 1.3, 0.06, 0.8, M.btnY, 0, 1.03, 0);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 16), M.btnP); cap.position.set(0, 1.08, 0); g.add(cap);
  const hot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 16), M.btnR); hot.position.set(0, 1.14, 0); g.add(hot);
  zmAddMesh(g); P.prop = g; P.hot = hot; return true;
}

// ---------------------------------------------------------------------
//  第一章 → 城鎮:牆上的雙開逃生鐵門 (MAPDEFS.zmExitDoor),拿到車道鑰匙後打開
// ---------------------------------------------------------------------
function zxExitDoor() {
  const D = zxDef().zmExitDoor, P = ZM.pts[ZM.pts.length - 1];
  ZM.exitDoor = null; if (!D || !P || P.kind !== 'exit') return;
  const g = new THREE.Group(); g.position.set(D.x, 0, D.z); g.rotation.y = D.ry || 0;
  const M = zmMats();
  if (!M.exDoor) {
    M.exDoor = rfPaint('zxExDoor', 256, 512, c => {
      c.fillStyle = '#4b555c'; c.fillRect(0, 0, 256, 512);
      for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#3d464c' : '#56616a'; c.fillRect(14, 30 + i * 52, 228, 26); }
      c.fillStyle = 'rgba(120,60,30,.45)'; for (let i = 0; i < 40; i++) c.fillRect(Math.random() * 256, 380 + Math.random() * 132, 3 + Math.random() * 10, 2 + Math.random() * 14);
      c.strokeStyle = '#2a3034'; c.lineWidth = 8; c.strokeRect(4, 4, 248, 504);
      c.fillStyle = '#d6b23a'; c.fillRect(0, 470, 256, 42); c.fillStyle = '#1a1a1a'; for (let x = -40; x < 256; x += 36) { c.beginPath(); c.moveTo(x, 512); c.lineTo(x + 18, 512); c.lineTo(x + 58, 470); c.lineTo(x + 40, 470); c.fill(); }
    });
    M.exFrame = std({ color: 0x8a8478, roughness: 0.85 });
    M.exDark = new THREE.MeshBasicMaterial({ color: 0x060708 });
    M.exGlow = new THREE.MeshBasicMaterial({ color: 0x15201a });
    M.exBar = std({ color: 0xb8bcc0, metalness: 0.8, roughness: 0.3 });
    M.exSign = rfPaint('zxExSign', 512, 128, c => {
      c.fillStyle = '#0c3a1e'; c.fillRect(0, 0, 512, 128); c.strokeStyle = '#7dff9a'; c.lineWidth = 6; c.strokeRect(6, 6, 500, 116);
      c.fillStyle = '#9dffb2'; c.textAlign = 'center'; c.font = 'bold 54px system-ui,sans-serif'; c.fillText('南側逃生口', 300, 62);
      c.font = 'bold 34px system-ui,sans-serif'; c.fillText('EXIT  →  往城鎮', 300, 108);
      c.fillStyle = '#9dffb2'; c.beginPath(); c.arc(70, 50, 18, 0, TAU); c.fill(); c.fillRect(58, 70, 24, 40);
    }, true);
  }
  const W = D.w || 4.4, H = D.h || 3.6;
  // 牆上的門洞 (深色通道,門打開後才看得到) + 遠處一點微光
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(W, H), M.exDark); hole.position.set(0, H / 2, -0.3); hole.rotation.y = Math.PI; g.add(hole);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.5, H * 0.6), M.exGlow); glow.position.set(0, H * 0.32, -0.31); glow.rotation.y = Math.PI; g.add(glow);
  // 門框、門楣、招牌、門燈
  lb(g, 0.6, H + 0.8, 0.9, M.exFrame, -(W / 2 + 0.3), (H + 0.8) / 2, -0.45); lb(g, 0.6, H + 0.8, 0.9, M.exFrame, W / 2 + 0.3, (H + 0.8) / 2, -0.45);
  for (const s of [-1, 1]) lb(g, 0.05, H, 0.9, M.exDark, s * (W / 2 - 0.02), H / 2, -0.45);
  lb(g, W, 0.05, 0.9, M.exDark, 0, H - 0.02, -0.45);
  lb(g, W + 1.8, 0.8, 0.95, M.exFrame, 0, H + 0.4, -0.47);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), M.exSign); sign.position.set(0, H + 1.4, -0.4); sign.rotation.y = Math.PI; g.add(sign);
  lb(g, 3.4, 0.95, 0.36, M.exFrame, 0, H + 1.4, -0.2);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff2a1a })); lamp.position.set(W / 2 + 0.3, H + 0.95, -1.0); g.add(lamp);
  lb(g, 0.24, 0.12, 0.3, M.exBar, W / 2 + 0.3, H + 0.82, -0.9);
  // 兩扇鐵門:鉸鏈在兩側,往外 (玩家這側) 推開
  const leaf = s => {
    const p = new THREE.Group(); p.position.set(s * W / 2, 0, -0.85); g.add(p);
    const d = new THREE.Mesh(new THREE.BoxGeometry(W / 2 - 0.04, H - 0.04, 0.09), [M.exFrame, M.exFrame, M.exFrame, M.exFrame, M.exDoor, M.exDoor]);
    d.position.set(-s * W / 4, H / 2, 0); d.castShadow = d.receiveShadow = true; p.add(d);
    lb(p, W / 2 - 0.5, 0.07, 0.08, M.exBar, -s * W / 4, 1.05, -0.1);   // 推桿
    for (const y of [0.5, H - 0.5]) lb(p, 0.08, 0.32, 0.12, M.exBar, 0, y, 0);   // 鉸鏈
    return p;
  };
  const L = leaf(-1), R = leaf(1);
  // 地上的黃色警示線
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.4, 2.2), MATS.stYel || std({ color: 0xd6b23a, roughness: 0.8 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.012, -2); floor.material = floor.material.clone(); floor.material.transparent = true; floor.material.opacity = 0.35; g.add(floor);
  zmAddMesh(g);
  ZM.exitDoor = { g, L, R, lamp, a: 0, open: false };
}
function zxExitDoorTick(dt) {
  const E = ZM.exitDoor; if (!E) return;
  const want = ZM.stage >= ZM.pts.length - 2;
  if (want && !E.open) { E.open = true; Snd.play('zDoor', { pos: E.g.position.clone().setY(1.5), vol: 1, range: 40, curve: 0.9, rate: 0.75, rev: 0.3 }); if (nearCam(E.g.position, 60)) HUD.hint('南側逃生口的鐵門打開了', 2); }
  E.a = want ? Math.min(1, E.a + dt / 1.8) : 0;
  const k = (1 - Math.cos(E.a * Math.PI)) / 2 * 1.5;
  E.L.rotation.y = k; E.R.rotation.y = -k;
  E.lamp.material.color.setHex(want ? 0x3aff6a : (Math.sin(game.time * 3) > 0 ? 0xff2a1a : 0x501010));
}
