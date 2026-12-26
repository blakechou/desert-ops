'use strict';
// ======================================================================
//  第十章「升橋之前」專用流程 (ZM_CHAPTER_10.convoy)
//   1. 橋頭守備:發動發電機後屍群輪流從西、北、南、橋上四個方向衝來,直到有人按下升橋鈕
//   2. 限時過橋:橋上先擺好屍群和巨屍,倒數期間前方持續補充
//   3. 營區後門:馬達慢慢把兩扇鐵門拉開
//   4. 開軍卡:一人駕駛,其他人站在車斗上開槍,衝過濱海公路才進結尾
//  主機算、客人照快照畫 (ZM.cv);乘客的位置 = 軍卡 + 車上的相對位置
// ======================================================================
const CV_BED = { x0: -3.45, x1: 0.75, z: 0.92, y: 1.23, up: 0.62, ux: -1.75 }, CV_SEAT = [2.3, 0.95, -0.5];
const CV_END = 850, CV_VMAX = 10.5, CV_WAIT = 45;
const cvOn = () => isZm() && !!zmCh().convoy && CUR_MAP === 'strait';
const cvPh = () => (ZM.cv && ZM.cv.ph) || 0;               // 0 還沒 1 上車中 2 行駛中 3 結束
const cvDriver = () => { const C = ZM.cv; return C && C.drv && C.drv.alive ? C.drv : null; };
const cvAboard = () => zmSv().filter(s => s.alive && s.zTk);
const CV_FULL = 0.78;                                       // 守廣場、過橋時,場上的一般喪屍最多用到名額的這個比例
const cvFull = () => { if (!cvSiege() && !(cvOn() && zxBridgeRun())) return false; let n = 0, m = 0; for (const z of actors) if (z.zkind === 'common') { m++; if (z.alive) n++; } return n >= m * CV_FULL; };
const cvSiege = () => cvOn() && ZM.stage === zmCh().siege;  // 發電機發動 → 按下升橋鈕

function cvClear() {
  for (const a of actors) { a.zTk = 0; a.zL = null; }
  const X = ZM.exG; if (X) cvUnbox(X.b); if (ZM.cv) cvUnbox(...ZM.cv.bx);
  ZM.exG = null; ZM.cv = null; ZM.sg = null; ZM.bz = null; ZM.cvRc = 0;
}
function cvUnbox(...L) { let n = 0; for (const b of L) { const i = boxes.indexOf(b); if (i >= 0) { boxes.splice(i, 1); n++; } } if (n) buildCollisionGrid(); }
// 場景:後門與軍卡的碰撞盒 (straitScene 裡呼叫)
function cvScene(root) {
  const D = zxDef().zmExitGate, P = ZM.pts[ZM.pts.length - 1]; if (!D || !P || !cvOn()) return;
  const M = zmCageMats(), w = (D.z2 - D.z1) / 2, L = [];
  const pan = M.exGate || (M.exGate = rfPaint('cvGate', 512, 400, c => {
    c.fillStyle = '#4a523a'; c.fillRect(0, 0, 512, 400); for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#3f4732' : '#555e43'; c.fillRect(i * 32, 0, 32, 330); }
    c.fillStyle = '#7a4a2838'; for (let i = 0; i < 50; i++) c.fillRect(Math.random() * 512, 180 + Math.random() * 150, 2 + Math.random() * 7, 10 + Math.random() * 60);
    c.fillStyle = '#d6a82a'; c.fillRect(0, 330, 512, 70); c.fillStyle = '#191917'; for (let x = -60; x < 512; x += 64) { c.beginPath(); c.moveTo(x, 400); c.lineTo(x + 32, 400); c.lineTo(x + 92, 330); c.lineTo(x + 60, 330); c.fill(); }
    c.strokeStyle = '#23271c'; c.lineWidth = 12; c.strokeRect(6, 6, 500, 388);
  }));
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(D.x, 0, (D.z1 + D.z2) / 2 + s * w / 2); root.add(g);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, D.h - 0.1, w), [pan, pan, M.shut || M.bar, M.shut || M.bar, M.bar, M.bar]); m.position.y = D.h / 2 + 0.05; m.castShadow = m.receiveShadow = true; g.add(m);
    for (const dz of [-w * 0.35, w * 0.35]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 12).rotateZ(Math.PI / 2), M.bar); o.position.set(0, 0.12, dz); g.add(o); }
    L.push(g);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, (D.z2 - D.z1) * 2), M.bar); rail.position.set(D.x, 0.02, (D.z1 + D.z2) / 2); root.add(rail);
  const b = { min: { x: D.x - 0.2, y: 0, z: D.z1 }, max: { x: D.x + 0.2, y: D.h, z: D.z2 }, mat: 'metal' };
  ZM.exG = { D, b, L, w, k: 0, open: false, snd: 0 };
  const z = P.z + ZM.truckOff, H = (x1, x2, h) => ({ min: { x: P.x + x1, y: 0, z: z - 1.5 }, max: { x: P.x + x2, y: h, z: z + 1.5 }, mat: 'metal' });
  ZM.cv = { ph: 0, t0: 0, x: P.x, z, v: 0, lv: 0, th: 0, st: 0, drv: null, idle: 0, sx: 584, x0: P.x, bx: [H(-3.9, 1.5, 1.2), H(1.5, 4.6, 2.5)] };
  // 車斗前半的彈藥箱平台
  const K = zmMats(); for (const [x, zz] of [[-1.05, -0.56], [-1.05, 0.56], [0.38, -0.56], [0.38, 0.56]]) { const o = new THREE.Mesh(new THREE.BoxGeometry(1.38, CV_BED.up - 0.02, 1.08), K.milB); o.position.set(x, CV_BED.y + CV_BED.up / 2 - 0.01, zz); o.castShadow = o.receiveShadow = true; ZM.truck.add(o); for (const dx of [-0.45, 0.45]) { const q = new THREE.Mesh(new THREE.BoxGeometry(0.07, CV_BED.up, 1.1), K.milK); q.position.set(x + dx, CV_BED.y + CV_BED.up / 2, zz); ZM.truck.add(q); } }
  boxes.push(b, ...ZM.cv.bx); buildCollisionGrid();
}
// 後門:倒數期間慢慢拉開,開到三分之一人和殭屍就擠得過去
function cvGateTick() {
  const X = ZM.exG; if (!X) return;
  const gi = ZM.pts.length - 2, run = ZM.stage === gi && ZM.finEnd, k = ZM.stage > gi ? 1 : ZM.stage < gi ? 0 : run ? clamp((game.time - ZM.finT0) / Math.max(1, ZM.finEnd - ZM.finT0), 0, 1) : 1;
  X.k = Math.max(X.k, k);
  X.L.forEach((g, i) => { g.position.z = (X.D.z1 + X.D.z2) / 2 + (i ? 1 : -1) * (X.w / 2 + X.k * (X.w - 0.1)); });
  if (run && game.time > X.snd) { X.snd = game.time + 1.4; Snd.play('metroRumble', { pos: new V3(X.D.x, 1.5, 68), vol: 0.6, range: 30, rate: 1.25, rev: 0.2 }); }
  if (X.k > 0.34 && !X.open) { X.open = true; cvUnbox(X.b); }
}

// ---------------------------------------------------------------------
//  1. 橋頭守備
// ---------------------------------------------------------------------
const CV_DIR = [['西邊', -1, 0], ['北邊', 0, 1], ['南邊', 0, -1], ['大橋上', 1, 0]];
function cvSpot(dir, minD = 28, maxD = 78) {
  const sv = zmSv().filter(zmUp), O = [-76, 2]; if (!sv.length) return null;
  const [, dx, dz] = CV_DIR[dir];
  if (dir === 3) {                                        // 橋上:從遠處的廢車後面衝過來
    for (let k = 0; k < 12; k++) { const x = rand(10, 72), z = rand(-5.5, 5.5); if (sv.every(s => Math.hypot(s.pos.x - x, s.pos.z - z) > 55) && boxFree(x, z, 0.5, 0.05, 1.8)) return { x, y: 0, z }; }
    return null;
  }
  for (let k = 0; k < 70; k++) {
    const n = NAV.nodes[(Math.random() * NAV.nodes.length) | 0], ex = n.x - O[0], ez = n.z - O[1], d = Math.hypot(ex, ez);
    if (n.x > -56 || d < 20 || d > maxD + 25 || (ex * dx + ez * dz) / d < 0.62 || zmBlocked(n)) continue;
    let m = 1e9; for (const s of sv) m = Math.min(m, Math.hypot(n.x - s.pos.x, n.z - s.pos.z)); if (m < minD || m > maxD) continue;
    const y = n.y != null ? n.y : 0; if (sv.some(s => los(s.pos.x, s.pos.y + s.eyeH, s.pos.z, n.x, y + 1.5, n.z))) continue;
    return { x: n.x, y, z: n.z };
  }
  return null;
}
function cvHordeSpot() { if (!cvSiege()) return null; const S = ZM.sg; if (!S) return null; return cvSpot(S.dir) || cvSpot((S.dir + 1) % 3); }
function cvSiegeTick(t) {
  const D = zmD(), S = ZM.sg || (ZM.sg = { dir: 0, n: 0, t: t + 2 });
  ZM.hordeT = t + 60;                                      // 一般屍潮先停,改由這裡出兵
  if (t < S.t) return;
  const hold = !!ZM.finEnd;
  S.dir = S.n < 4 ? S.n : (S.dir + 1 + (Math.random() * 3 | 0)) % 4; S.n++;
  S.t = t + (hold ? rand(6.5, 8.5) : rand(8, 10.5));
  ZM.hordeLeft = Math.min(Math.round(D.horde * 1.05), ZM.hordeLeft + Math.round(D.horde * (hold ? 0.68 : 0.47))); ZM.hordeSpot = null; ZM.hordeSpT = t;
  const m = CV_DIR[S.dir][0] + '來了一群!'; HUD.hint(m, 2); NET.ev({ t: 'hi', s: m, d: 2 });
  if (S.n % 3 === 1) { Snd.play('zScream', { vol: 0.7, rev: 0.4 }); NET.ev({ t: 'zcs' }); }
}
// 派一個電腦去按升橋鈕:有真人在機槍台上,或大家都不往北走時
function cvBotSwitch(b) {
  const N = ZM.pts[ZM.stage + 1]; if (!N || N.kind !== 'bridge' || ZM.finEnd || b.zTur >= 0 || b.downed) return false;
  const t = game.time, hum = zmSv().filter(s => zmStanding(s) && !s.isBot); if (!hum.length) return false;
  if (!hum.some(h => h.zTur >= 0) && t < ZM.cpT + zmChFin() + 30) return false;
  const free = zmSv().filter(s => s.isBot && zmStanding(s) && s.zTur < 0 && !s.zHeal).sort((p, q) => Math.hypot(p.pos.x - N.ox, p.pos.z - N.oz) - Math.hypot(q.pos.x - N.ox, q.pos.z - N.oz));
  if (free[0] !== b) return false;
  if (b.zAct) return true;
  if (zmActNear(b)) { zmActStart(b); b.curGoal = null; b.path = null; return true; }
  if (!b.curGoal || !b.curGoal.cvSw || (!b.path && t > (b.zxRe || 0))) { b.zxRe = t + 1.2; b.curGoal = { p: [N.ox, N.oz], cvSw: 1, zxRun: 1 }; setBotGoal(b, N.ox, N.oz, 0); }
  return true;
}
const zmChFin = () => (zmCh().story[ZM.stage] || {}).fin || zmD().fin;

// ---------------------------------------------------------------------
//  2. 橋上的屍群與巨屍 (主機)
// ---------------------------------------------------------------------
function cvBridgeStart() { ZM.bz = { t: 0, brute: false }; ZM.sg = null; for (let x = -18; x < 226; x += rand(17, 24)) { const z = rand(-5.2, 5.2); if (boxFree(x, z, 0.5, 0.05, 1.8)) { const q = zmFreeCommon(); if (!q) break; zmSpawnAt(q, { x, y: 0, z }, false); } } }
function cvBridgeTick(t) {
  const B = ZM.bz || (ZM.bz = { t: 0, brute: false }), sv = zmSv().filter(zmUp), D = zxDef().zmBridge; if (!sv.length || t < B.t) return;
  B.t = t + 0.7; ZM.hordeLeft = Math.min(ZM.hordeLeft, Math.round(zmD().horde * 0.77));
  if (!B.brute) {                                          // 巨屍守在橋中段
    const z = ZM.brute, far = (x) => sv.every(s => Math.hypot(s.pos.x - x, s.pos.z) > 45);
    if (z) { if (z.alive && far(z.pos.x)) zmRecycle(z); const x = [150, 196, 226].find(far); if (!z.alive && x != null && zmSpawnAt(z, { x, y: 0, z: -0.5 }, false)) { B.brute = true; const m = '橋上有巨屍擋路!'; HUD.center('', m, 3.5, '#ff5a3a'); NET.ev({ t: 'hi', s: m, d: 3 }); } }
  }
  const lead = Math.max(...sv.map(s => s.pos.x)); if (lead < -58 || lead > D.gap[0]) return;
  let n = 0; for (const z of actors) if (z.zkind === 'common' && z.alive && z.pos.x > lead - 4 && z.pos.x < D.gap[0] && Math.abs(z.pos.z) < 8) n++;
  if (n >= 3 + 3 * zmScale() || cvFull()) return;
  for (let k = 0; k < 8; k++) {
    const x = lead + rand(45, 100), z = rand(-5.4, 5.4); if (x > D.gap[0] - 6 || !boxFree(x, z, 0.5, 0.05, 1.8)) continue;
    if (x - lead < 75 && sv.some(s => los(s.pos.x, s.pos.y + s.eyeH, s.pos.z, x, 1.3, z))) continue;
    for (let i = 0; i < 4; i++) { const q = zmFreeCommon(); if (!q || !zmSpawnAt(q, { x, y: 0, z }, true)) break; } break;
  }
}

// ---------------------------------------------------------------------
//  4. 軍卡
// ---------------------------------------------------------------------
function cvBoardStart() { const C = ZM.cv; if (!C) return; C.ph = 1; C.t0 = game.time; ZM.finEnd = 0; ZM.hordeT = game.time + 9; ZM.hordeLeft += 8; cvBoardFx(); }
function cvBoardFx() {
  HUD.center('上車!', '一個人坐駕駛座 (車頭旁按 E),其他人上車斗 (車尾旁按 E)', 5, '#ffd27a'); Snd.play('pickup', { vol: 0.6 });
  zmTalk([['江予', '鑰匙插在上面！一個人開，其他人站後面打。路上有車擋著，記得閃！']], true);
}
const cvYaw = () => { const C = ZM.cv; return C ? -Math.atan2(C.lv, Math.max(5, Math.abs(C.v))) * 0.8 : 0; };
// 車上的相對位置 → 世界座標
function cvPlace(a) {
  const C = ZM.cv, L = a.zL || (a.zL = { x: -1.5, z: 0 }), y = cvYaw(), c = Math.cos(y), s = Math.sin(y), q = a.zTk === 2;
  const lx = q ? CV_SEAT[0] : L.x, lz = q ? CV_SEAT[2] : L.z;
  const up = CV_BED.up * clamp((lx - CV_BED.ux) / 0.35 + 0.5, 0, 1);   // 前半部墊了彈藥箱,站上去可以越過車頭射擊
  a.pos.set(C.x + lx * c + lz * s, q ? CV_SEAT[1] - 0.4 : CV_BED.y + up, C.z - lx * s + lz * c); a.onGround = true; a.vel.y = 0;
}
function cvRideMove(a, dt) {
  if (!cvPh()) { a.zTk = 0; return false; }
  if (a.zTk === 1) { const L = a.zL || (a.zL = { x: -1.5, z: 0 }); if (!a.zmPin) { L.x = clamp(L.x + a.vel.x * dt, CV_BED.x0, CV_BED.x1); L.z = clamp(L.z + a.vel.z * dt, -CV_BED.z, CV_BED.z); } }
  else a.vel.set(0, 0, 0);
  cvPlace(a); return true;
}
// 站在哪裡按 E:'d' 駕駛座、'b' 車斗、'x' 下車
function cvNear(p) {
  const C = ZM.cv; if (!C || C.ph !== 1 || !p.alive || p.downed || p.zmPin || p.zCan) return null;
  if (p.zTk) return p.zTk === 1 && (!C.drv || C.drv.isBot) && p.zL && p.zL.x > -0.6 ? 'd' : 'x';
  const dx = p.pos.x - C.x, dz = Math.abs(p.pos.z - C.z); if (dz > 3 || dx < -6.2 || dx > 5.4) return null;
  return dx > 1 && (!C.drv || C.drv.isBot) ? 'd' : 'b';
}
function cvUse(a, k) {                                     // 主機
  const C = ZM.cv; if (!C || C.ph !== 1 || !a.alive || a.downed || a.zmPin || a.zCan) return false;
  if (k === 'x') { if (!a.zTk) return false; if (C.drv === a) C.drv = null; a.zTk = 0; a.pos.set(C.x - 1.5, 0.02, C.z - 2.4); a.vel.set(0, 0, 0); a.tp = (a.tp | 0) + 1; return true; }
  if (!a.zTk && (Math.abs(a.pos.z - C.z) > 4 || Math.abs(a.pos.x - C.x) > 7.5)) return false;
  if (k === 'd') {
    if (C.drv && C.drv !== a) { if (C.drv.isBot && !a.isBot) cvSeat(C.drv, 1); else { hintA(a, C.drv.name + ' 已經坐在駕駛座', 1.5); return false; } }
    cvSeat(a, 2); C.drv = a; hintA(a, '你負責開車 — 等大家上車就出發', 2.5);
  } else { if (C.drv === a) C.drv = null; cvSeat(a, 1); }
  Snd.play('land', { pos: a.pos.clone(), vol: 0.7, range: 8, rate: 0.8 });
  return true;
}
function cvSeat(a, k) {
  const n = cvAboard().filter(o => o !== a && o.zTk === 1).length; a.zTk = k; a.zHeal = 0; a.zAct = 0; a.zL = { x: [-0.2, -2.9, -1.6, -0.2, -2.9, -1.6, -2.2, -0.9][n % 8], z: [-0.7, 0.7, -0.7, 0.7, -0.7, 0.7, 0, 0][n % 8] };
  a.path = null; a.curGoal = null; a.vel.set(0, 0, 0); a.zoom = 0; cvPlace(a);
}
function cvDepart() {
  const C = ZM.cv, t = game.time;
  for (const c of ZM.cages || []) if (!c.open) { const w = c.who; zmCageOpenFx(c); NET.ev({ t: 'zco', i: c.i, s: w ? w.name + ' 趕上了卡車!' : '' }); if (w && w.alive) { cvSeat(w, 1); w.tp = (w.tp | 0) + 1; } }
  const lost = zmSv().filter(s => s.alive && !s.zTk); for (const s of lost) killActor(s, null, '被留在營區');
  if (lost.length) { const m = lost.map(s => s.name).join('、') + ' 沒趕上卡車…'; HUD.hint(m, 4); NET.ev({ t: 'hi', s: m, d: 4 }); }
  C.ph = 2; C.t0 = t; C.v = 0; C.idle = 0; C.brute = false; ZM.hordeLeft = 0; ZM.hordeSpot = null; cvDriveFx();
}
function cvDriveFx() {
  const C = ZM.cv; cvUnbox(...C.bx); shake = Math.max(shake, 0.3);
  HUD.center('出發!', player && player.zTk === 2 ? 'W 油門 · S 煞車 / 倒車 · A D 左右閃 — 撞太多殭屍會慢下來,閃開廢車' : '站在車斗上開路 — 前面的殭屍越少,卡車跑得越快', 5, '#9fe86a');
  Snd.play('metroRumble', { vol: 0.5, rate: 1.4 });
}
// 駕駛的操作 (ui.js updatePlayer;回傳 true = 不做一般移動)
function cvPlayer(p, dt) {
  const C = ZM.cv; if (!C || p.zTk !== 2) { p.cvFace = 0; return false; }
  if (!p.cvFace) { p.cvFace = 1; p.yaw = -Math.PI / 2; p.pitch = 0; }
  if (eEdge && C.ph === 1) { eEdge = false; if (NET.client) NET.send({ t: 'zcv', k: 'x' }); else cvUse(p, 'x'); return true; }
  eEdge = false; cvPlace(p); p.vel.set(0, 0, 0);
  let th = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown || keys.Space ? 1 : 0), st = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  if (TOUCH.mx || TOUCH.my) { th = -TOUCH.my; st = TOUCH.mx; }
  if (NET.client) { if (game.time > (p.cvSend || 0)) { p.cvSend = game.time + 0.066; NET.send({ t: 'zcv', k: 'i', th: r2n(th), st: r2n(st) }); } } else { C.th = th; C.st = st; }
  return true;
}
function cvCamera(p) {
  const C = ZM.cv; if (!C || p.zTk !== 2) return false;
  if (camera.fov !== 74) { camera.fov = 74; camera.updateProjectionMatrix(); setPSScale(); }
  // 車尾後方偏高的視角;滑鼠可以小幅轉頭看 (面向東 = yaw -90°)
  const a = clamp(angDiff(-Math.PI / 2, p.yaw), -1.1, 1.1); p.yaw = -Math.PI / 2 + a; p.pitch = clamp(p.pitch, -0.4, 0.4);
  const f = fwd(p.yaw, 0); camera.position.set(C.x + 0.6 - f.x * 10.5, 5.7, C.z - f.z * 10.5); camera.lookAt(C.x + f.x * 12, 1.4 + p.pitch * 8, C.z + f.z * 12); return true;
}
// 電腦開車 (或真人沒在操作超過 7 秒時接手):繞開前方的廢車
function cvAuto(C) {
  let z = C.x < 582 ? 68.2 : 68; const w = ST_WRECK.find(q => q[0] > C.x - 6 && q[0] < C.x + 44); if (w && C.x > 560) z = w[1] > 68 ? w[1] - 6.6 : w[1] + 6.6;
  C.st = clamp((z - C.z) * 0.9 - C.lv * 0.25, -1, 1); C.th = C.back > game.time ? -1 : C.v < 9.4 ? 1 : 0;
}
const cvHit = (x, z) => ST_WRECK.find(q => Math.abs(q[0] - x - 0.3) < 6.2 && Math.abs(q[1] - z) < 2.35);
function cvDrive(dt) {                                     // 主機
  const C = ZM.cv, t = game.time; let d = cvDriver();
  if (!d || d.downed) { const n = cvAboard().filter(zmStanding).sort((p, q) => (q.isBot ? 1 : 0) - (p.isBot ? 1 : 0))[0]; if (!n) return; if (C.drv && C.drv !== n && C.drv.zTk === 2) C.drv.zTk = 1; cvSeat(n, 2); C.drv = d = n; hintA(n, '換你開車!', 2); }
  if (d.isRemote && t - (d.cvSeen || 0) > 1.5) C.th = C.st = 0;
  if (d.isBot || (C.idle = C.th || C.st ? 0 : C.idle + dt) > 7) cvAuto(C);
  // 車邊的殭屍越多越跑不動
  let mob = 0; for (const z of actors) if (z.zkind && z.alive && Math.abs(z.pos.z - C.z) < 2.9 && z.pos.x > C.x + 0.5 && z.pos.x < C.x + 7) mob += z.zkind === 'brute' ? 4 : 1;
  const vm = Math.max(3.2, CV_VMAX - mob * 0.75);
  if (C.th > 0) C.v = C.v > vm ? Math.max(vm, C.v - 7 * dt) : Math.min(vm, C.v + 4.6 * C.th * dt); else if (C.th < 0) C.v = Math.max(-3, C.v + 9 * C.th * dt); else C.v -= Math.sign(C.v) * Math.min(Math.abs(C.v), 1.6 * dt);
  C.lv += (C.st * Math.min(5.2, 0.4 + Math.abs(C.v) * 0.62) - C.lv) * Math.min(1, dt * 4);
  const R = C.x < 530 ? [67.2, 69.2] : C.x < 580 ? [62.5, 73.5] : [59.8, 76.2], nx = Math.max(C.x0, C.x + C.v * dt), nz = clamp(C.z + C.lv * dt, ...R);
  const was = cvHit(C.x, C.z);
  if (!was && cvHit(nx, C.z)) { if (Math.abs(C.v) > 3) { cvCrash(C.v); NET.ev({ t: 'zcx', v: r2n(C.v) }); } C.v = C.v > 0 ? -1.6 : 1; C.back = t + 1.1; if (d && !d.isBot) hintA(d, '被擋住了 — 按 A / D 往旁邊閃開', 1.8); } else C.x = nx;
  if (was || !cvHit(C.x, nz)) C.z = nz; else C.lv = 0;
  // 撞到殭屍
  for (const z of actors) {
    if (!z.zkind || !z.alive) continue; const dx = z.pos.x - C.x, dz = z.pos.z - C.z; if (dx < -4.2 || dx > 5.1 || Math.abs(dz) > 1.75 || z.pos.y > 1.1) continue;
    if (dx > 3.4 && C.v > 3.2 && t > (z.cvT || 0)) {
      z.cvT = t + 0.7; const br = z.zkind === 'brute';
      applyDamage(z, d, br ? 500 : 900, 'chest', '軍用卡車', 1, new V3(1, 0.25, Math.sign(dz) * 0.4).normalize()); C.v *= br ? 0.3 : 0.93; NET.ev({ t: 'zcx', v: br ? 6 : 1 }); cvThud(br);
      if (z.alive) { z.vel.set(7, 3, (Math.sign(dz) || 1) * 6); z.onGround = false; z.stunT = t + 0.8; }
    } else if (!z.zPin) { z.pos.z = C.z + (dz < 0 ? -1.8 : 1.8); }
  }
  // 前方的屍群、巨屍;甩在後面的收回來
  while (C.sx < C.x + 98 && C.sx < CV_END - 26) {
    const n = 3 + (Math.random() * 3 | 0) + zmScale(); let px = C.sx, pz = rand(60, 76); if (cvHit(px, pz)) pz = 68;
    for (let i = 0; i < n; i++) { const q = zmFreeCommon(); if (!q || !zmSpawnAt(q, { x: px, y: 0, z: clamp(pz + rand(-3, 3), 59, 77) }, true)) break; }
    if (!C.brute && C.sx > 715) { C.brute = true; const z = ZM.brute; if (z) { if (z.alive) zmRecycle(z); if (zmSpawnAt(z, { x: C.sx + 4, y: 0, z: 68 }, true)) { zmBruteFx(); NET.ev({ t: 'zbr' }); } } }
    C.sx += rand(8.5, 13);
  }
  if (t > (C.rc || 0)) { C.rc = t + 0.5; for (const z of actors) if (z.zkind && z.alive && z.pos.x < C.x - 34 && !z.zPin) zmRecycle(z); }
  if (C.x > CV_END) cvFinish();
}
function cvFinish() {
  const C = ZM.cv, n = cvAboard().length, all = zmSv().length; C.ph = 3; ZM.heli = { t0: game.time - 9, leave: game.time + 99 };
  zmFinish(true, `${n} 名倖存者開著軍卡衝出了澄灣` + (n < all ? ` · ${all - n} 名隊友沒能撐到這裡` : ' · 全員到齊'));
}
function cvCrash(v) { const C = ZM.cv; if (!C) return; Snd.play('explosion', { pos: new V3(C.x + 5, 1, C.z), vol: 0.5, rate: 1.7, range: 25 }); Snd.play('impMetal', { pos: new V3(C.x + 5, 1, C.z), vol: 1, range: 20, rate: 0.6 }); if (player && player.zTk) shake = Math.max(shake, clamp(Math.abs(v) * 0.08, 0.15, 0.7)); }
function cvThud(br) { const C = ZM.cv; if (!C) return; Snd.play(br ? 'bodyFall' : 'impFlesh', { pos: new V3(C.x + 5, 1, C.z), vol: 1, range: 16, rate: br ? 0.6 : 0.75 }); if (player && player.zTk) shake = Math.max(shake, br ? 0.5 : 0.14); }

// 每格 (主機 + 客人,zxVis 呼叫)
function cvVis(dt) {
  cvGateTick();
  const C = ZM.cv, g = ZM.truck; if (!C || !g) return; const t = game.time;
  if (ZM.outro) { C.v = Math.min(12, C.v + dt * 2); C.lv *= 1 - Math.min(1, dt * 3); C.x += C.v * dt; }
  else if (NET.client && C.ph === 2 && C.nx != null) { C.nx += C.v * dt; C.nz += C.lv * dt; const k = Math.min(1, dt * 6); C.x += C.v * dt + (C.nx - C.x) * k; C.z += C.lv * dt + (C.nz - C.z) * k; }
  const run = C.ph > 0, j = C.ph >= 2 ? Math.sin(t * 13) * 0.014 * Math.min(1, Math.abs(C.v) / 4) : 0;
  g.visible = true; g.position.set(C.x, (run ? Math.sin(t * 31) * 0.01 : 0) + Math.abs(j), C.z); g.rotation.set(j * 0.6, cvYaw(), -C.v * 0.0012); zxTruckParts();
  if (g.userData.wheel) g.userData.wheel.rotation.z -= C.v * dt / 0.55;
  if (C.ph) for (const a of actors) if (a.zTk) { if (!a.alive && !ZM.outro) { a.zTk = 0; continue; } if (a !== player && NET.client && a.zLn) { a.zL.x += (a.zLn.x - a.zL.x) * Math.min(1, dt * 10); a.zL.z += (a.zLn.z - a.zL.z) * Math.min(1, dt * 10); } cvPlace(a); if (a.model) { a.model.position.copy(a.pos); if (a.zTk === 2) { a.model.visible = false; a.cvHid = 1; } } }
  for (const a of actors) if (a.cvHid && a.zTk !== 2) { a.cvHid = 0; if (a !== player && a.alive && a.model) a.model.visible = true; }   // 離開駕駛座
  if (!run) return;
  if (Math.random() < 0.4 + Math.abs(C.v) * 0.04) PS.soft.spawn(new V3(C.x - 3.6, 0.4, C.z - 1), new V3(rand(-1, 0) - C.v * 0.1, rand(0.3, 0.9), rand(-0.3, 0.3)), [0.35, 0.34, 0.32], rand(0.5, 1), 0.45, 2.2, 0.5, 0, 0.6);
  if (t > (C.snd || 0) && nearCam(g.position, 90)) { C.snd = t + 0.75; Snd.play('zRotor', { pos: g.position.clone().setY(1), vol: 0.9, rate: 0.33 + Math.abs(C.v) * 0.022, range: 40, curve: 1 }); }
}
function cvHost(dt) {
  if (!cvOn() || game.state !== 'live') return; const C = ZM.cv, t = game.time; if (!C) return;
  if (C.ph === 1) {
    if (C.drv && (!C.drv.alive || !C.drv.zTk)) C.drv = null;
    for (const s of zmSv()) if (s.zTk && s.downed && s === C.drv) { s.zTk = 1; C.drv = null; }
    const al = zmSv().filter(zmUp), on = al.filter(s => s.zTk);
    if (!on.length) { return; }
    const late = t > C.t0 + CV_WAIT;
    if (!C.drv && (late || (on.length === al.length && t > C.t0 + 5))) { const b = on.filter(zmStanding).sort((p, q) => (q.isBot ? 1 : 0) - (p.isBot ? 1 : 0))[0]; if (b) { cvSeat(b, 2); C.drv = b; } }
    if (late) for (const b of al) if (b.isBot && !b.zTk && !b.downed && !b.zmPin && !b.reviving && !al.some(s => !s.isBot && s.downed)) cvSeat(b, 1);   // 電腦卡在路上:直接上車
    if (C.drv && on.length === al.length) cvDepart();   // 所有活著的人都上車才開
  } else if (C.ph === 2) cvDrive(dt);
}
// 回傳 true:一般的導演 (零星殭屍、屍潮、特殊殭屍) 先不要動
function cvDirector(t) {
  if (!cvOn()) return false;
  if (cvPh() >= 2) return true;
  if (cvSiege()) cvSiegeTick(t);
  if (zxBridgeRun()) cvBridgeTick(t);
  // 橋升起來之後,困在西岸的殭屍收回來,才有名額在東岸出現
  if (ZM.bridge && ZM.bridge.raised && t > (ZM.cvRc || 0)) {
    ZM.cvRc = t + 1; const gx = zxDef().zmBridge.gap[1] + 1, sv = zmSv().filter(zmUp);
    for (const z of actors) if (z.zkind && z.alive && !z.zPin && z.pos.x < gx && sv.every(s => Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) > 40)) zmRecycle(z);
    ZM.hordeLeft = Math.min(ZM.hordeLeft, Math.round(zmD().horde * 1.5));
  }
  return false;
}
// 電腦隊友
function cvBot(b) {
  if (!cvOn()) return false; const C = ZM.cv, t = game.time; if (!C) return false;
  if (b.zTk) { if (b.curGoal || b.path) { b.curGoal = null; b.path = null; } b.holdUntil = t + 0.6; b.holdYaw = -Math.PI / 2 + (C.ph === 2 ? Math.sin(t * 0.5 + b.nid) * 0.7 : b.nid * 1.5); return true; }
  if (C.ph === 1 && !b.downed) {
    const hurt = zmSv().some(o => o !== b && o.alive && !o.zCaged && o.downed && !o.zTk); if (hurt) return false;
    const dx = b.pos.x - C.x, dz = Math.abs(b.pos.z - C.z), hum = zmSv().some(s => !s.isBot && zmStanding(s) && !s.zTk);
    if (dx > -6 && dx < 5 && dz < 3.4) { cvUse(b, !C.drv && !(hum && t < C.t0 + 16) ? 'd' : 'b'); return true; }
    if (!b.curGoal || !b.curGoal.cvT || (!b.path && t > (b.zxRe || 0))) { b.zxRe = t + 1.2; b.curGoal = { p: [C.x - 1.5 + rand(-1.5, 1.5), C.z - 2.6], cvT: 1, zxRun: 1 }; setBotGoal(b, ...b.curGoal.p); }
    return true;
  }
  return cvBotSwitch(b);
}
// HUD
function cvHudTop() {
  if (!cvOn()) return ''; const C = ZM.cv, t = game.time, s = Math.max(0, Math.ceil(ZM.finEnd - t));
  if (cvSiege()) return ZM.finEnd ? `<b style="color:#ff8a5a">守住橋頭廣場!橋控室還有 ${s} 秒通電</b> · 用格林機槍掃四個方向` : '<b style="color:#ffd27a">派人往北衝到橋控室按升橋鈕</b> · 機槍手掩護!' + (player && player.alive ? ` ${Math.round(Math.hypot(ZM.pts[ZM.stage + 1].ox - player.pos.x, ZM.pts[ZM.stage + 1].oz - player.pos.z))} m` : '');
  if (ZM.finEnd && ZM.stage === ZM.pts.length - 2) return `<b style="color:#ff8a5a">後門還要 ${s} 秒才會打開 — 守住!</b>`;
  if (!C || !C.ph) return '';
  if (C.ph === 1) { const al = zmSv().filter(zmUp), d = cvDriver(); return `<b style="color:#9fe86a">上車!(${al.filter(a => a.zTk).length}/${al.length})</b> · 駕駛:${d ? esc(d.name) : '<span style="color:#ff9a7a">缺人</span>'} · 所有活著的人都上車才會出發`; }
  if (C.ph === 2) return `<b style="color:#9fe86a">衝出澄灣 ${Math.round(clamp((C.x - C.x0) / (CV_END - C.x0), 0, 1) * 100)}%</b> · 時速 ${Math.round(Math.abs(C.v) * 5)} km/h · 駕駛:${cvDriver() ? esc(cvDriver().name) : ''}`;
  return '';
}
function cvHudBits(p, bits) {
  const k = cvNear(p), C = ZM.cv;
  if (p.zTk === 2) { bits.length = 0; bits.push(C.ph === 2 ? '<b style="color:#ffd27a">W</b> 油門 · <b style="color:#ffd27a">S</b> 煞車 · <b style="color:#ffd27a">A D</b> 閃避' : '<b style="color:#ffd27a">駕駛座</b> · 等大家上車 · E 下車'); return; }
  if (k === 'd') bits.push('<b style="color:#ffd27a">按 E 坐上駕駛座</b>'); else if (k === 'b') bits.push('<b style="color:#ffd27a">按 E 上車斗</b>'); else if (k === 'x') bits.push('E 下車');
}
// 連線
function cvNet() { const C = ZM.cv; if (!C || !C.ph) return 0; return [C.ph, r2n(C.t0), r2n(C.x), r2n(C.z), r2n(C.v), r2n(C.lv), C.drv ? C.drv.nid : -1, zmSv().filter(a => a.zTk).map(a => [a.nid, a.zTk, a.zL ? r2n(a.zL.x) : 0, a.zL ? r2n(a.zL.z) : 0])]; }
function cvFromNet(d) {
  const C = ZM.cv; if (!C || !d) return; const [ph, t0, x, z, v, lv, dn, R] = d;
  C.t0 = t0; C.drv = dn >= 0 ? actors[dn] || null : null; C.nx = x; C.nz = z; C.v = v; C.lv = lv; if (Math.abs(C.x - x) > 8) { C.x = x; C.z = z; }
  if (ph !== C.ph) { const o = C.ph; C.ph = ph; if (ph === 2 && o < 2) cvDriveFx(); }
  const on = new Set();
  for (const [id, k, lx, lz] of R) { const a = actors[id]; if (!a) continue; on.add(a); if (!a.zL || a.zTk !== k) a.zL = { x: lx, z: lz }; a.zTk = k; a.zLn = { x: lx, z: lz }; }
  for (const a of actors) if (a.zTk && !on.has(a)) { a.zTk = 0; a.zLn = null; }
}
function cvNetIn(a, d) {
  if (d.t !== 'zcv') return false;
  if (d.k === 'i') { const C = ZM.cv; if (C && C.drv === a) { C.th = clamp(+d.th || 0, -1, 1); C.st = clamp(+d.st || 0, -1, 1); a.cvSeen = game.time; } } else cvUse(a, d.k === 'd' ? 'd' : d.k === 'x' ? 'x' : 'b');
  return true;
}
function cvNetEv(d) {
  if (d.t === 'zcs') { Snd.play('zScream', { vol: 0.7, rev: 0.4 }); return true; }
  if (d.t === 'zcx') { if (Math.abs(d.v) <= 1) cvThud(false); else if (d.v === 6) cvThud(true); else cvCrash(d.v); return true; }
  return false;
}
