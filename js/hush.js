'use strict';
// ======================================================================
//  第十三章的機制:噪音、鐘聲、手搖鈴、歌劇院關門 (show)、末班電車 (結尾)
//   屍群看不見人,只用聽的:站著不動的一般殭屍不理會視線,槍聲、跑步、爆炸才會驚動牠們
//   ZM.qt = { n 噪音 0~100, bt 上次鐘響開始, ring[] 每支手搖鈴上次搖的時間, aud 進場的殭屍, full 鐵幕落下的時間, wk 上次全城驚醒 }
//  鐘聲、手搖鈴只傳開始時間,每台電腦自己算剩下多久
// ======================================================================
const QT_BELL = 14, QT_GAP = 46, QT_RT = 9, QT_RCD = 38, QT_RR = 34, QT_SHOW = 50;
const QT_RING = [[-61, -36], [-61, 40], [-22, -46.6], [-24, 50.4], [14.6, -12], [25.2, -22], [25.2, 32], [71, -34], [65.2, 34], [79.4, 12]];
const qtOn = () => game.mode === 'zm' && CUR_MAP === 'jingcheng' && !!ZM.qt;
const qtLast = () => ZM.stage >= ZM.pts.length - 1;
const qtShow = () => qtOn() && zxCurK() === 'show' && !!ZM.finEnd && !ZM.qt.full;
const qtBell = () => qtOn() && !!ZM.qt.bt && !qtLast() && game.time >= ZM.qt.bt && game.time < ZM.qt.bt + QT_BELL;
// 安靜的階段:不會自己來屍潮,只有太吵才會。號誌樓的斷路器很吵,照一般規則
const qtQuiet = () => qtOn() && !qtLast() && !(ZM.puz && ZM.puz.k === 'switch') && !(ZM.finEnd && !qtShow());
const qtRing = i => !!ZM.qt.ring[i] && game.time < ZM.qt.ring[i] + QT_RT;
const qtIn = (p, pad = 0) => jcIn(JC_OPERA, p.x, p.z, pad);

// ---------- 聲音:銅鐘是敲擊雜訊加銅的泛音,其他都是濾過的雜訊 ----------
SFX.qBell = [2, sr => { const f = 148 * rand(0.995, 1.005), a = sM(sr, 6, [[f * 0.5, 3.4, 0.55], [f, 2.4, 0.7], [f * 1.19, 2.1, 0.62], [f * 1.5, 1.3, 0.3], [f * 2.01, 1.5, 0.75], [f * 2.52, 0.8, 0.28], [f * 3.02, 0.7, 0.3], [f * 4.17, 0.4, 0.22], [f * 5.43, 0.25, 0.15]]); DSP.mix(a, sN(sr, 0.12, { type: 'bp', f0: 1900, q: 1.2, attack: 0.0006, decay: 0.03 }), 0, 0.5); DSP.mix(a, sN(sr, 0.3, { type: 'lp', f0: 320, attack: 0.001, decay: 0.09 }), 0, 0.5); return DSP.fade(DSP.norm(a, 0.85), sr, 0.8); }];
SFX.qRing = [2, sr => { const o = DSP.arr(sr, 1.6); for (let i = 0; i < 15; i++) { const f = rand(1480, 1560), h = sM(sr, 0.5, [[f, 0.16, 0.5], [f * 2.76, 0.09, 0.4], [f * 5.4, 0.04, 0.2]]); DSP.mix(h, sN(sr, 0.03, { type: 'hp', f0: 3200, attack: 0.0004, decay: 0.006 }), 0, 0.7); DSP.mix(o, h, (i * 0.075 + rand(0, 0.02)) * sr, rand(0.5, 1)); } return DSP.fade(DSP.norm(o, 0.7), sr, 0.2); }];
SFX.qClap = [2, sr => { const o = sGR(sr, 4.6, { count: 760, glen: 0.02, f0: 700, f1: 2300, spread: 4.3 }); DSP.mix(o, sN(sr, 4.6, { type: 'bp', f0: 1200, q: 0.7, attack: 0.5, hold: 3, decay: 1 }), 0, 0.22); return DSP.fade(DSP.norm(o, 0.7), sr, 0.6); }];
SFX.qIron = [1, sr => { const o = DSP.arr(sr, 3); DSP.mix(o, sN(sr, 1, { type: 'bp', f0: 900, f1: 420, q: 2.5, attack: 0.25, hold: 0.4, decay: 0.2 }), 0, 0.4); DSP.mix(o, sN(sr, 1.6, { type: 'lp', f0: 240, f1: 60, attack: 0.002, decay: 0.45 }), 0.8 * sr, 1.4); DSP.mix(o, sM(sr, 1.8, [[93, 0.6, 0.5], [171, 0.45, 0.4], [263, 0.3, 0.3], [417, 0.2, 0.2]]), 0.8 * sr, 0.6); return DSP.fade(DSP.norm(o, 0.95), sr, 0.4); }];

function qtClear() {
  const Y = ZM.qt; if (Y) { for (const b of Y.box) { const i = boxes.indexOf(b); if (i >= 0) boxes.splice(i, 1); } if (Y.box.length) buildCollisionGrid(); if (Y.pen) { NAV.pen = null; NAV.penFor = null; } }
  for (const a of actors) { a.qtL = 0; a.qtIn = 0; a.qtG = 0; }
  const e = $('qtBar'); if (e) e.style.display = 'none';
  ZM.qt = null;
}
// 柵門後面還沒開的區域不生殭屍;歌劇院關上之後裡面也不生
function qtSpawnBlock(n) { const s = ZM.stage | 0; return (n.x > 17 && s < 3) || (n.x > 72 && (s < 6 || qtShow())) || jcIn(JC_OPERA, n.x, n.z, 0.5) || (n.x < 72 && s >= 7); }
function qtNodes() {
  if (!qtOn()) return null; const Y = ZM.qt, t = game.time, C = Y.comp == null ? (Y.comp = zmComp(-114, 1)) : Y.comp;
  if (!Y.N || t > Y.nt) { Y.nt = t + 2; const sv = zmSv().filter(zmUp); Y.N = NAV.nodes.filter(n => n.n.length && n.c === C && sv.some(s => Math.abs(n.x - s.pos.x) < 62 && Math.abs(n.z - s.pos.z) < 62) && !zmBlocked(n)); }
  return Y.N.length ? Y.N : null;
}

// ---------------------------------------------------------------------
//  場景
// ---------------------------------------------------------------------
function jingchengScene() {
  const root = campaignGroup(scene); zmMats();
  const Y = ZM.qt = { n: 0, nt0: 0, bt: 0, ring: QT_RING.map(() => 0), aud: 0, full: 0, wk: 0, box: [] }, V = Y.V = { root, bs: 0, seen: 0 };
  // 手搖鈴
  const grn = ckPaint(0x2c4438, 0.35, 0.55, 0.6), brass = ckFlat(0xb48a3c, 0.75, 0.32), blk = ckBlack();
  V.rings = QT_RING.map(([x, z]) => {
    const y = topGround(x, z), g = campaignGroup(root, x, y, z); g.rotation.y = Math.atan2(-x % 7, 1);
    ckCyl(g, 0.16, 0.13, 0.12, 'y', grn, 0, 0.06, 0, 14); ckCyl(g, 0.06, 0.05, 2.1, 'y', grn, 0, 1.1, 0, 12); lb(g, 0.34, 0.42, 0.24, grn, 0, 1.25, 0.06);
    const b = campaignGroup(g, 0, 2.24, 0); { const m = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.02], [0.07, 0.02], [0.11, -0.04], [0.13, -0.16], [0.2, -0.27], [0.21, -0.29], [0.18, -0.28]].map(p => new THREE.Vector2(...p)), 22), brass); m.castShadow = true; b.add(m); ckCyl(b, 0.035, 0.035, 0.09, 'y', blk, 0, -0.28, 0, 8); } lb(g, 0.5, 0.05, 0.05, grn, 0, 2.28, 0);
    const c = campaignGroup(g, 0, 1.25, 0.2); ckCyl(c, 0.03, 0.03, 0.1, 'z', blk, 0, 0, 0.03, 8); lb(c, 0.05, 0.26, 0.03, blk, 0, 0.11, 0.08); ckCyl(c, 0.028, 0.028, 0.14, 'z', brass, 0, 0.23, 0.15, 8);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0xffd070, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.4 })); s.position.y = 2.1; s.scale.setScalar(1.3); g.add(s);
    return { g, b, c, s, p: new V3(x, y + 2, z) };
  });
  // 歌劇院的鐵幕 (正門、後台門)
  const iron = ckPaint(0x3d4448, 0.55, 0.5, 0.7), sh = (x, z, w, h, side) => { const g = campaignGroup(root, x, 0, z); if (side) g.rotation.y = Math.PI / 2; for (let y = 0.15; y < h; y += 0.3) lb(g, w, 0.28, y % 0.6 < 0.3 ? 0.1 : 0.14, iron, 0, y, 0); lb(g, w, 0.1, 0.2, blk, 0, 0.05, 0); g.visible = false; g.userData.h = h; return g; };
  V.shut = [sh(32.2, -23, 6, 3.7, 1), sh(54, -34.2, 4, 3.1, 0)];
  // 舞台上的光:掌聲響起的時候亮
  V.spot = new THREE.SpotLight(0xffe2b0, 0, 26, 0.5, 0.6, 1.4); V.spot.position.set(50, 8.4, -23); V.spot.target.position.set(57, 0, -23); root.add(V.spot, V.spot.target);
  ZM.truck = qtTram(); root.add(ZM.truck); ZM.truckOff = JC_TZ; ZM.truckVis = null;
  return { root, shade: 0.98, animate() {} };
}
// 末班電車:老式敞篷木電車 (朝 +x),兩側開放,看得出去也打得出去
function qtTram() {
  const g = new THREE.Group(), grn = ckPaint(0x1f4a38, 0.3, 0.42, 0.6), crm = ckPaint(0xd9cba4, 0.12, 0.6, 0.7), wood = ckFlat(0x6a4527, 0.05, 0.72), st = ckSteel(), blk = ckBlack(), br = ckFlat(0xb48a3c, 0.7, 0.35);
  for (const bx of [-3.4, 3.4]) { for (const q of [-0.75, 0.75]) for (const s of [-1, 1]) { ckCyl(g, 0.34, 0.34, 0.12, 'z', st, bx + q, 0.36, s * 0.74, 22); ckCyl(g, 0.13, 0.13, 0.2, 'z', blk, bx + q, 0.36, s * 0.76, 12); } for (const s of [-1, 1]) lb(g, 2.3, 0.18, 0.1, blk, bx, 0.42, s * 0.9); }
  lb(g, 12, 0.16, 2.3, blk, 0, 0.55, 0); lb(g, 12.2, 0.08, 2.46, wood, 0, 0.66, 0);
  for (const s of [-1, 1]) { lb(g, 9.4, 0.3, 0.06, grn, 0, 0.5, s * 1.24); lb(g, 9.4, 0.035, 0.07, br, 0, 0.6, s * 1.25); lb(g, 9.6, 0.05, 0.34, wood, 0, 0.36, s * 1.42); for (let x = -4.6; x <= 4.7; x += 1.84) { lb(g, 0.08, 2.35, 0.08, wood, x, 1.88, s * 1.16); lb(g, 0.03, 1.5, 0.03, br, x + 0.1, 1.75, s * 1.22); } lb(g, 9.4, 0.06, 0.05, wood, 0, 2.86, s * 1.17); lb(g, 9.4, 0.2, 0.05, crm, 0, 2.98, s * 1.2); }
  for (let x = -3.7; x <= 3.8; x += 1.84) { lb(g, 0.42, 0.06, 1.7, wood, x, 1.08, 0); lb(g, 0.06, 0.42, 1.7, wood, x, 1.36, 0); for (const s of [-1, 1]) lb(g, 0.36, 0.4, 0.06, grn, x, 0.88, s * 0.78); }
  // 車頭 (兩端):弧面鑲板、擋風玻璃框、頭燈、路線牌
  for (const e of [-1, 1]) {
    for (let i = -2; i <= 2; i++) { const a = i * 0.27, X = e * (5.05 + Math.cos(a) * 1.05), Z = Math.sin(a) * 1.9; let p = lb(g, 0.08, 0.95, 0.56, grn, X, 1.16, Z); p.rotation.y = -e * a; p = lb(g, 0.09, 0.05, 0.57, br, X, 1.62, Z); p.rotation.y = -e * a; lb(g, 0.07, 1.2, 0.06, wood, X, 2.24, Z + 0.27 * (i < 0 ? -1 : 1)); p = lb(g, 0.07, 0.16, 0.56, wood, X, 2.86, Z); p.rotation.y = -e * a; }
    const l = MATS.ydHead || (MATS.ydHead = new THREE.MeshBasicMaterial({ color: 0xfff2cc })); ckCyl(g, 0.17, 0.17, 0.14, 'x', br, e * 6.18, 1.3, 0, 20); ckCyl(g, 0.135, 0.135, 0.02, 'x', l, e * 6.26, 1.3, 0, 20); lb(g, 0.3, 0.12, 1.9, blk, e * 6.15, 0.5, 0); lb(g, 0.1, 0.34, 1.5, blk, e * 6.02, 3.12, 0); lb(g, 0.4, 0.5, 0.3, blk, e * 5.35, 0.95, 0.4); ckCyl(g, 0.12, 0.12, 0.04, 'y', br, e * 5.35, 1.24, 0.4, 14);
  }
  // 車頂、車內燈、集電桿
  lb(g, 11.9, 0.1, 2.7, crm, 0, 3.14, 0); lb(g, 11.4, 0.14, 1.5, grn, 0, 3.26, 0); lb(g, 11.6, 0.05, 2.2, wood, 0, 3.06, 0); const lm = MATS.ylWarm; for (const x of [-3.4, 0, 3.4]) { ckCyl(g, 0.1, 0.06, 0.12, 'y', lm, x, 2.96, 0, 12); }
  const out = new THREE.Group(); out.add(ckMerge(g));
  const sg = rfPaint('qtDest', 512, 116, c => { c.fillStyle = '#10110e'; c.fillRect(0, 0, 512, 116); c.fillStyle = '#ffd98a'; c.font = 'bold 72px serif'; c.textAlign = 'center'; c.fillText('北岸碼頭', 256, 84); }, true); for (const e of [-1, 1]) { const f = rfFace(out, e * 6.08, 3.12, 0, 1.44, 0.32, sg); f.rotation.y = e * Math.PI / 2; }
  const pan = campaignGroup(out, -0.6, 3.32, 0), a = ckSteel(); for (const s of [-1, 1]) { ckRod(pan, [-0.6, 0, s * 0.5], [0.35, 1.0, s * 0.42], 0.028, a); ckRod(pan, [0.35, 1.0, s * 0.42], [-0.25, 2.16, s * 0.5], 0.022, a); } lb(pan, 0.12, 0.05, 1.5, a, -0.25, 2.2, 0); out.userData.pan = pan;
  const L = new THREE.PointLight(0xffd49a, 0, 11, 2); L.position.set(0, 2.7, 0); out.add(L); out.userData.L = L;
  return out;
}
function qtEndTick() {
  const P = ZM.pts[ZM.pts.length - 1], g = ZM.truck, t = game.time, run = qtLast(); if (!g || !P) return;
  let q = 0; if (ZM.outro) { const u = Math.max(0, t - ZM.outro.t0 - 0.9); q = u * u * 0.75; }
  g.visible = true; g.position.set(P.x + q, 0.02 + (run ? Math.sin(t * 27) * 0.006 : 0), P.z + JC_TZ);
  const k = !run ? 0 : ZM.finEnd ? clamp((t - ZM.finT0) / Math.max(1, ZM.finEnd - ZM.finT0), 0, 1) : 1; g.userData.pan.scale.y = 0.18 + 0.82 * k; g.userData.L.intensity = ZM.stage >= 8 ? (run && k < 1 ? 1.2 + 0.5 * Math.sin(t * 19) : 1.8) : 0;
  if (ZM.outro) for (const s of zmSv()) if (s.model) s.model.visible = false;
  if (run && Math.random() < (ZM.outro ? 0.35 : k > 0.97 ? 0.06 : 0)) for (let i = 0; i < 5; i++) PS.add.spawn(new V3(g.position.x - 0.85, 5.55, g.position.z + rand(-0.4, 0.4)), new V3(rand(-2.5, 1), rand(-1, 1.6), rand(-1.5, 1.5)), [0.7, 0.85, 1], rand(0.15, 0.45), 0.06, 0.01, 1, 0.7, 0.4);
  if (run && t > (ZM.truckSnd || 0) && nearCam(g.position, 90)) { ZM.truckSnd = t + 0.9; Snd.play('zRotor', { pos: g.position.clone(), vol: 0.75, rate: ZM.outro ? 0.62 : 0.42, range: 40, curve: 1 }); }
}

// ---------------------------------------------------------------------
//  聽覺
// ---------------------------------------------------------------------
// 每次槍聲、腳步、爆炸 (主機)。回傳 true:被鐘聲蓋掉,誰都沒聽見
function qtHear(src, pos, radius) {
  if (!qtOn() || (src && src.team && src.team !== 'CT')) return false;
  if (qtBell()) return true; if (!qtQuiet() || zmCine()) return false;
  const Y = ZM.qt, t = game.time, a = radius >= 90 ? 16 : radius >= 70 ? 6 : radius >= 45 ? 2.2 : radius >= 14 ? 0.7 : 0.5;
  Y.n = Math.min(100, Y.n + a * (src && src.isBot ? 0.06 : 1) * (t < Y.wk + 25 ? 0.4 : 1) * (4 / Math.max(4, zmN()))); if (a > 0.6 && !(src && src.isBot)) Y.nt0 = t;
  if (src && src.isBot) { for (const z of actors) if (z.zkind && z.alive && z.zst !== 'chase' && Math.hypot(z.pos.x - pos.x, z.pos.z - pos.z) < 7) zmAggro(z, src); return true; }   // 電腦隊友的槍聲只驚動旁邊的,不會害你吵醒整條街
  return false;
}
// 站著的殭屍會不會醒:只看距離與腳步,不看視線
function qtWakes(z, tg, d) {
  if (z.zkind !== 'common' || tg.zBile > game.time) return true;
  if (qtLast()) return d < 30; if (qtBell()) return d < 2;
  return d < (tg.crouch || tg.downed ? 1.7 : !tg.isBot && Math.hypot(tg.vel.x, tg.vel.z) > 4.2 ? 7 : 3.4);
}
// 電腦隊友不會去打還沒醒、或正往鈴聲走的殭屍 (鐘響時除外)
const qtHold = (e, d) => qtOn() && e.zkind === 'common' && d > 3.2 && !qtBell() && !qtLast() && (e.zst !== 'chase' || !!e.qtL);
function qtWake() {
  const Y = ZM.qt, t = game.time; Y.wk = t; Y.n = 25;
  for (const z of actors) if (z.zkind === 'common' && z.alive && zmSv().some(s => s.alive && Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) < 48)) { z.qtL = 0; zmAggro(z, null); }
  ZM.hordeLeft += Math.round(zmD().horde * 0.8); ZM.hordeSpot = null; qtWakeFx(); NET.ev({ t: 'qtw' });
}
function qtWakeFx() { HUD.center('太吵了 — 整條街都醒了!', '噪音滿了就會引來屍潮。蹲著走、用刀,或等鐘響再開槍', 4.5, '#ff7a4a'); Snd.play('zScream', { vol: 0.9, rev: 0.5 }); }
// 手搖鈴、掌聲把一般殭屍引走 (已經貼到人身邊、剛被打醒的不理它)
function qtLure(z) {
  if (!qtOn() || z.zkind !== 'common') return null;
  const Y = ZM.qt, t = game.time, sh = qtShow(), near = zmSv().some(s => s.alive && Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) < 3); let L = null;
  if (!near && t > (z.qtG || 0)) {
    let bd = QT_RR; QT_RING.forEach((r, i) => { if (!qtRing(i)) return; const d = Math.hypot(r[0] - z.pos.x, r[1] - z.pos.z); if (d < bd) { bd = d; L = [r[0] + Math.cos(z.nid * 2.4) * 1.7, r[1] + Math.sin(z.nid * 2.4) * 1.7]; } });
    if (sh) { const i = qtIn(z.pos), k = z.nid; L = i || z.pos.x > 29.5 && Math.abs(z.pos.z + 23) < 2.4 ? [35 + k * 7 % 13, -23 + (k % 5 - 2) * 0.9] : [30, -23 + (k % 3 - 1)]; if (i && !z.qtIn) z.qtIn = t; }
  }
  if (L) { z.qtL = 1; z.zst = 'chase'; return { lure: 1, alive: true, zBile: 0, vel: new V3(), pos: new V3(L[0], topGround(L[0], L[1]), L[1]) }; }
  if (z.qtL) { z.qtL = 0; if (!near && !qtLast()) { z.zst = 'idle'; z.target = null; z.path = null; } }
  return null;
}

// ---------------------------------------------------------------------
//  主機
// ---------------------------------------------------------------------
function qtHost(dt) {
  if (!qtOn()) return; const Y = ZM.qt, t = game.time; if (game.state !== 'live' || zmCine()) return;
  if (t > Y.nt0 + 1.4) Y.n = Math.max(0, Y.n - dt * 6); if (qtBell()) Y.n = Math.max(0, Y.n - dt * 12);
  if (Y.n >= 100) qtWake();
  if (qtQuiet()) ZM.hordeT = Math.max(ZM.hordeT, t + 25);
  if (ZM.stage >= 3 && !qtLast() && t > Y.bt + QT_BELL + QT_GAP) Y.bt = t;
  if (qtShow()) {
    // 走進歌劇院的:過幾秒就算「入座」,把名額讓給下一批
    for (const z of actors) if (z.zkind === 'common' && z.alive && z.qtIn) { if (!qtIn(z.pos)) { z.qtIn = 0; continue; } const w = t - z.qtIn; if (w > 3 && (w > 10 || !zmSv().some(s => s.alive && Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) < 30 && zmSees(z, s)))) { z.qtIn = 0; z.qtL = 0; Y.aud++; zmRecycle(z); } }
    if (t > ZM.finT0 + 3 && t < ZM.finEnd - 7 && ZM.hordeLeft < 3 && t > (Y.wv || 0)) { Y.wv = t + 4; ZM.hordeLeft += 6; ZM.hordeSpot = null; }
  }
}
function qtAdvance(N, t) {
  if (!qtOn()) return; const Y = ZM.qt, k = Math.ceil(zmN() / 4), R = (n, x) => Array.from({ length: n }, () => x);
  if (N.kind === 'duo' || N.kind === 'switch') Y.bt = t;
  if (N.kind === 'relay') zmLoot(N, [...R(k, ['med']), ...R(2 * k, ['ammo'])], 1.5, 3);
  if (N.kind === 'show') { ZM.finT0 = t; ZM.finEnd = t + QT_SHOW; Y.aud = 0; Y.n = 0; Y.bt = t - QT_BELL; ZM.hordeLeft = 8; ZM.hordeSpot = null; }
  if (N.kind === 'switch') zmLoot(ZM.pts[ZM.pts.length - 1], [...R(3 * k, ['med']), ...R(3 * k, ['ammo']), ['nade', 'he'], ['nade', 'he']], 2, 5);
  if (N.kind === 'truck') ZM.hordeLeft += Math.round(zmD().horde * 0.9 * (1 - Math.min(0.6, Y.aud / 45)));   // 進場的觀眾越多,最後追來的越少
}
function qtStageFx(P, fin) {
  if (P.kind !== 'show') return false;
  ZM.finEnd = fin; ZM.finT0 = game.time; HUD.center('掌聲響起來了!', `${Math.round(fin - game.time)} 秒後鐵幕落下 — 從舞台後門出去,離開歌劇院,保持安靜。進場的越多,最後追來的越少`, 7, '#ffd27a'); Snd.play('qClap', { pos: new V3(57, 1.5, -23), vol: 1, range: 60, curve: 0.7 }); return true;
}
function qtAlarmOff(P) {
  if (P.kind !== 'show' || !ZM.qt) return; const Y = ZM.qt; if (!Y.full) qtSeal(game.time); if (NET.client) return;
  for (const a of actors) { if (!a.alive || !qtIn(a.pos, 0.6)) continue; if (a.zkind === 'common') { Y.aud++; zmRecycle(a); } else if (a.zkind) { if (a.zPin) { a.zPin.zmPin = null; a.zPin = null; } killActor(a, null, '鐵幕', false, new V3(0, 0.3, 1)); } else if (a.team === 'CT') { a.zmPin = null; a.pos.set(50 + (a.nid % 5) * 1.6, 0.05, -44); a.vel.set(0, 0, 0); a.path = null; a.tp = (a.tp | 0) + 1; hintA(a, '你在鐵幕落下前衝出了後門', 2.5); } }
  // 外面的跟著安靜下來:只剩已經貼到人身邊的
  for (const z of actors) if (z.zkind === 'common' && z.alive && !zmSv().some(s => s.alive && Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) < 6)) { z.qtL = 0; z.zst = 'idle'; z.target = null; z.path = null; }
  ZM.hordeLeft = 0; const m = `${Y.aud} 個觀眾留在歌劇院裡`; HUD.hint(m, 4); NET.ev({ t: 'hi', s: m, d: 4 });
}
// 鐵幕:擋住兩道門,路網也不再穿過歌劇院
function qtSeal(t) {
  const Y = ZM.qt; Y.full = t; if (Y.box.length) return; Y.pen = 1;
  for (const [x1, z1, x2, z2, h] of [[31.9, -26, 32.5, -20, 3.7], [52, -34.5, 56, -33.9, 3.1]]) { const b = { min: { x: x1, y: 0, z: z1 }, max: { x: x2, y: h, z: z2 }, mat: 'metal' }; boxes.push(b); Y.box.push(b); } buildCollisionGrid();
  NAV.pen = new Float32Array(NAV.nodes.length); NAV.nodes.forEach((n, i) => { if (jcIn(JC_OPERA, n.x, n.z, 0.4)) NAV.pen[i] = 1e5; }); NAV.penFor = NAV.nodes;
  if (game.time < t + 3) Snd.play('qIron', { pos: new V3(32, 2, -23), vol: 1.2, range: 60, curve: 0.7, rev: 0.4 });
}

// ---------------------------------------------------------------------
//  互動:搖鈴
// ---------------------------------------------------------------------
function qtNear(p) {
  if (!qtOn() || !p.alive || p.downed || p.zmPin) return null;
  const i = QT_RING.findIndex(r => Math.hypot(p.pos.x - r[0], p.pos.z - r[1]) < 2.1); return i >= 0 ? { i } : null;
}
const qtCd = i => { const r = ZM.qt.ring[i]; return r ? Math.max(0, r + QT_RCD - game.time) : 0; };
function qtUse(p) { if (NET.client) NET.send({ t: 'qtu' }); else qtDo(p); }
function qtDo(a) {
  const N = qtNear(a); if (!N) return false; const c = Math.ceil(qtCd(N.i)); if (c > 0) { hintA(a, `鈴的發條還沒回來,${c} 秒後可以再搖`, 1.5); return false; }
  ZM.qt.ring[N.i] = game.time; hintA(a, `鈴響 ${QT_RT} 秒 — 附近的殭屍都會過來,快離開!`, 2.6); return true;
}

// ---------------------------------------------------------------------
//  電腦隊友:掌聲響起就離開歌劇院,在後巷等
// ---------------------------------------------------------------------
function qtBot(b) {
  if (!qtShow()) { if (b.curGoal && b.curGoal.qt) { b.curGoal = null; b.path = null; } return false; }
  if (b.curGoal && b.curGoal.revive) return false; const t = game.time, i = Math.max(0, zmSv().indexOf(b)), x = 50 + i % 4 * 2.6, z = -45 + (i >> 2) * 1.8;
  if (zmSv().some(s => s !== b && s.alive && s.downed && !s.revivedBy && Math.hypot(s.pos.x - b.pos.x, s.pos.z - b.pos.z) < 35)) return false;
  if (Math.hypot(b.pos.x - x, b.pos.z - z) < 1.6) { b.curGoal = null; b.path = null; b.holdUntil = t + 0.7; return true; }
  if (!b.curGoal || !b.curGoal.qt || (!b.path && t > (b.qtRe || 0))) { b.qtRe = t + 1.2; b.curGoal = { p: [x, z], qt: 1, zxRun: 1 }; setBotGoal(b, x, z); } return true;
}

// ---------------------------------------------------------------------
//  每一格 (主機 + 客人):畫面與聲音
// ---------------------------------------------------------------------
function qtVis(dt) {
  if (!qtOn()) return; const Y = ZM.qt, V = Y.V, t = game.time, cp = camera.position, bell = qtBell();
  // 鐘聲:每 3.4 秒敲一下,離鐘樓越遠越悶
  if (bell && t < Y.bt + QT_BELL - 1.5 && t > V.bs) { V.bs = t + 3.4; const d = Math.hypot(cp.x - JC_TOWER[0], cp.z - JC_TOWER[1]); Snd.play('qBell', { vol: clamp(1.05 - d / 190, 0.42, 0.95), rate: rand(0.995, 1.005), rev: 0.5 }); }
  if (bell && V.seen !== Y.bt) { V.seen = Y.bt; if (t < Y.bt + 2) HUD.hint('鐘響了 — 牠們聽不見槍聲,盡情開槍!', 3); }
  V.rings.forEach((R, i) => {
    const on = qtRing(i), cd = qtCd(i) > 0; R.b.rotation.z = on ? Math.sin(t * 24) * 0.5 : 0; R.c.rotation.z = on ? -t * 9 : R.c.rotation.z; R.s.material.opacity = on ? 0.9 : cd ? 0.05 : 0.3 + 0.1 * Math.sin(t * 2.4 + i);
    if (on && t > (R.sT || 0)) { R.sT = t + 1.25; Snd.play('qRing', { pos: R.p.clone(), vol: 1, range: 34, curve: 0.8, rate: rand(0.97, 1.03) }); }
  });
  // 掌聲、舞台燈、鐵幕
  const sh = qtShow(); V.spot.intensity = sh ? 3.2 : 0; if (sh && t > (V.cl || 0)) { V.cl = t + 3.6; Snd.play('qClap', { pos: new V3(55, 2, -23), vol: 1, range: 55, curve: 0.75, rate: rand(0.94, 1.06) }); }
  const k = Y.full ? clamp((t - Y.full) / 0.8, 0, 1) : sh ? 0.1 : 0; for (const g of V.shut) { g.visible = k > 0; g.position.y = g.userData.h * (1 - k * k) - (sh ? 0.2 : 0); }
  if (Y.full && !V.fd && k >= 1) { V.fd = 1; if (t < Y.full + 2) { shake = Math.max(shake, clamp(0.5 - Math.hypot(cp.x - 32, cp.z + 23) / 90, 0, 0.4)); for (let i = 0; i < 26; i++) PS.soft.spawn(new V3(31.6, 0.2, -23 + rand(-3, 3)), new V3(rand(-3, -0.5), rand(0.2, 1.2), rand(-1, 1)), [0.55, 0.53, 0.5], rand(0.8, 1.6), 0.4, 2.4, 0.45, 0, 1); } }
  qtBar(bell);
}
function qtBar(bell) {
  const el = zmEl('qtBar', 'position:fixed;left:28px;bottom:94px;z-index:6;pointer-events:none;width:200px;font:600 12px/1.5 system-ui,sans-serif;color:#e8e2d2;text-shadow:0 1px 3px #000');
  const p = player, show = p && inGame() && !zmCine() && !ZM.outro && !qtLast() && game.state === 'live'; el.style.display = show ? 'block' : 'none'; if (!show) return;
  if (!el.firstChild) el.innerHTML = '<div></div><div style="height:5px;background:#0009;border-radius:3px;overflow:hidden;margin-top:3px"><i style="display:block;height:100%;width:0"></i></div>';
  const Y = ZM.qt, t = game.time, n = Math.round(Y.n), left = Math.ceil(Y.bt + QT_BELL - t), nx = Math.ceil(Y.bt + QT_BELL + QT_GAP - t), quiet = qtQuiet();
  const s = bell ? `<span style="color:#ffd27a">鐘響中 ${left} 秒 · 盡情開槍</span>` : !quiet ? '這裡太吵了 · 牠們會一直來' : (n >= 70 ? '<span style="color:#ff7a4a">太吵了!</span>' : n >= 35 ? '<span style="color:#ffc26a">有動靜</span>' : '安靜') + (ZM.stage >= 3 && nx > 0 && !qtShow() ? ` · 下次鐘響 ${nx} 秒` : '');
  if (el._s !== s) { el._s = s; el.firstChild.innerHTML = s; } const b = el.lastChild.firstChild; b.style.width = (bell ? left / QT_BELL * 100 : quiet ? n : 100) + '%'; b.style.background = bell ? '#ffd27a' : n >= 70 || !quiet ? '#ff5a3a' : n >= 35 ? '#ffb04a' : '#8fc7a0';
}

// ---------------------------------------------------------------------
//  HUD、連線、任務物件
// ---------------------------------------------------------------------
function qtHudTop(top) {
  if (!qtShow()) return top; const s = Math.max(0, Math.ceil(ZM.finEnd - game.time)), me = player && player.alive && qtIn(player.pos, 0.5);
  return `<b style="color:#ffd27a">鐵幕 ${s} 秒後落下</b> · 已進場 ${ZM.qt.aud} · ` + (me ? '<b style="color:#ff7a4a">快從舞台後門出去!</b>' : '保持安靜,別把牠們引過來');
}
function qtHudBits(p, bits) {
  if (!qtOn() || qtLast()) return; const N = qtNear(p); if (!N) return; const c = Math.ceil(qtCd(N.i));
  bits.push(c > 0 ? `手搖鈴 ${c} 秒後可以再用` : '<b style="color:#ffd27a">按 E 搖鈴,把附近的殭屍引過來</b>');
}
const qtNet = () => { const Y = ZM.qt; return Y ? [Math.round(Y.n), r2n(Y.bt), Y.ring.map(r => r ? r2n(r) : 0), Y.aud, Y.full ? r2n(Y.full) : 0] : 0; };
function qtFromNet(X) { const Y = ZM.qt; if (!X || !Y) return; Y.n = X[0]; Y.bt = X[1]; Y.ring = X[2]; Y.aud = X[3]; if (X[4] && !Y.full) qtSeal(X[4]); }
function qtNetIn(a, d) { if (d.t !== 'qtu') return false; qtDo(a); return true; }
function qtNetEv(d) { if (d.t !== 'qtw') return false; if (ZM.qt) qtWakeFx(); return true; }
function qtActProp(P) {
  if (P.kind !== 'show' && P.kind !== 'truck') return false;
  const M = zmMats(), g = new THREE.Group(), y = topGround(P.ox, P.oz); g.position.set(P.ox, y, P.oz); g.rotation.y = Math.atan2(P.x - P.ox, P.z - P.oz); const wood = ckFlat(0x5a3820, 0.05, 0.6), br = ckFlat(0xb8923e, 0.75, 0.3), blk = ckBlack();
  if (P.kind === 'show') {   // 留聲機:小圓桌、木箱、唱盤、銅喇叭
    ckCyl(g, 0.42, 0.42, 0.05, 'y', wood, 0, 0.72, 0, 24); ckCyl(g, 0.05, 0.05, 0.7, 'y', wood, 0, 0.36, 0, 10); ckCyl(g, 0.26, 0.2, 0.05, 'y', wood, 0, 0.03, 0, 16); lb(g, 0.46, 0.2, 0.46, wood, 0, 0.85, 0); ckCyl(g, 0.19, 0.19, 0.025, 'y', blk, 0, 0.965, 0.02, 28); ckCyl(g, 0.05, 0.05, 0.03, 'y', ckFlat(0x9a2a20, 0, 0.7), 0, 0.972, 0.02, 14); ckRod(g, [-0.17, 0.95, -0.2], [-0.17, 1.24, -0.2], 0.018, br); ckRod(g, [-0.17, 1.2, -0.2], [-0.06, 1.0, 0.08], 0.012, br); ckRod(g, [0.23, 0.86, 0], [0.36, 0.86, 0], 0.012, br); ckRod(g, [0.36, 0.86, 0], [0.36, 0.74, 0], 0.012, br);
    const h = new THREE.Mesh(new THREE.LatheGeometry([[0.02, 0], [0.03, 0.16], [0.06, 0.32], [0.13, 0.46], [0.26, 0.56], [0.36, 0.6]].map(p => new THREE.Vector2(...p)), 26), new THREE.MeshStandardMaterial({ color: 0xb8923e, metalness: 0.75, roughness: 0.3, side: THREE.DoubleSide })); h.position.set(-0.17, 1.2, -0.2); h.rotation.set(0.95, 0, -0.2); h.castShadow = true; g.add(h); P.hot = lb(g, 0.05, 0.05, 0.02, M.sirenM, 0.16, 0.86, 0.24);
  } else {                   // 月台上的發車控制柱
    ckCyl(g, 0.17, 0.14, 0.1, 'y', blk, 0, 0.05, 0, 14); ckCyl(g, 0.07, 0.07, 1.0, 'y', ckPaint(0x2c4438, 0.35, 0.55, 0.6), 0, 0.55, 0, 12); lb(g, 0.42, 0.5, 0.26, ckPaint(0x2c4438, 0.35, 0.55, 0.6), 0, 1.2, 0); ckCyl(g, 0.11, 0.11, 0.02, 'z', br, 0, 1.26, 0.14, 20); const l = lb(g, 0.035, 0.32, 0.035, br, 0, 1.4, 0.18); l.rotation.z = 0.5; P.hot = lb(g, 0.08, 0.08, 0.03, M.sirenM, 0.13, 1.06, 0.14);
  }
  zmAddMesh(g); P.prop = g; return true;
}
