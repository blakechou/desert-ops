'use strict';
// ======================================================================
//  屍群的變化:焦屍 (燒焦、倒下後留一灘火)、裝死的、低頭啃屍體的、斷臂的;起身動作;
//  以及戰場的遠景 — 天邊的砲火、曳光彈、濃煙和飄落的灰燼。
//  zFake:1 = 趴著裝死 2 = 蹲著啃食 3 = 坐在座位上 (列車) (主機決定,跟爬行清單一起同步);hdUp = 開始起身的時間
// ======================================================================
{
  const c = x => ({ color: x, plain: true }), sk = [0.13, 0.1, 0.09];
  ZV.burnt = { name: '焦屍', hp: 75, run: 5.2 };
  ZK.burntSkin = SKINS.T.length;
  SKINS.T.push({ zkind: 'common', zvar: 'burnt', burn: 1, face: 'zombie', head: 'none', noVest: true, gore: true, vest: [0.1, 0.1, 0.1], gear: [0.1, 0.09, 0.08], hair: [0.03, 0.03, 0.03], boots: [0.05, 0.05, 0.05], skin: sk, glove: sk, hat: sk, name: '焦屍', shirt: c([0.16, 0.13, 0.11]), pants: c([0.12, 0.1, 0.09]), eye: 0xff7a28, portrait: 'face_a', stainSeed: 911, lip: 27.5 / 42, cast: 'm2' });
}
const HD_MIX = { '1': '..F.C..F.', '2': '..F.R..C.', '3': '.BF.R..C.', '4': '..F.R..C.', '5': 'C.F...FC.', '6': 'C.F.C..F.', '7': '.BF.C..F.', '8': 'B.FBR..CB' };   // 沒有自己指定的章節
const HD = { UP: 0.95, ash: 0, flashT: 0, trT: 0, boom: [], smoke: [], far: null, fl: null };
// 這一章能不能放裝死 / 啃食的 (潛行段、聽聲音的城市、有自己出場方式的地圖不放)
const hdFakeOk = () => !jySneak() && !qtOn() && !(ZM.dq) && !tcOn() && !lsOn() && !rlOn() && !cvOn();
function hdSpawn(z, rush) {
  z.zFake = 0; z.hdUp = 0; rlFree0(z);
  if (!rush && z.zkind === 'common' && !z.zCrawl && z.zVar !== 'burnt' && z.zVar !== 'riot' && hdFakeOk() && Math.random() < 0.42) z.zFake = Math.random() < 0.5 ? 1 : 2;
}
function hdWake(z) {
  if (!z.zFake) return;
  hdSet(z, 0); z.stunT = Math.max(z.stunT || 0, game.time + HD.UP); z.vel.x = z.vel.z = 0; rlWoke(z);
}
function hdSet(z, v) {                               // 主機、客人共用:狀態改變時記下起身時間
  if ((z.zFake | 0) === v) return;
  if (!v && z.alive) { z.hdUp = game.time; z.hdFrom = z.zFake; if (nearCam(z.pos, 30)) zmSnd(z, 'zAlert', 1, 12); }
  z.zFake = v; if (v === 3) z.rlSit = 1;
}
// 回傳 true = 還沒醒
function hdSleep(z, tg, d) {
  if (!z.zFake) return false;
  if (tg.zBile > game.time || d < (z.rlX ? z.rlR : z.zFake === 1 ? 4.4 : 7) && Math.abs(tg.pos.y - z.pos.y) < 1.8 && (d < 2.2 || zmSees(z, tg))) { zmAggro(z, tg); return false; }
  return true;
}
// 斷臂:依編號固定 (主機和客人一樣),把前臂那一塊網格拿掉、補上傷口
function hdMaim(a, u) {
  u.hdM = 1;
  if (a.zkind !== 'common' || a.zVar || (a.nid | 0) % 9 !== 4 || a.zDamage || !u.body || !u.body.isSkinnedMesh || !u.armM) return;
  const L = (a.nid | 0) % 2, part = L ? 'armL' : 'armR', j = u.armM[L ? 'f-1' : 'f1']; if (!j) return;
  u.body.geometry = InfectedDamage.partition(u.body.geometry, part).rest; a.hdMaim = part;
  const cap = new THREE.Mesh(InfectedDamage.wound, InfectedDamage.red); cap.scale.set(0.05, 0.04, 0.05); j.add(cap);
}
const HD_H = new V3();
function hdArm(u, i, x, y, z) { solveArm(i ? u.armM.u1 : u.armM['u-1'], i ? u.armM.f1 : u.armM['f-1'], ZM_SHOULDERS[i], HD_H.set(x, y, z), i * 2 - 1); }
function hdLegs(u, Lt, Lk, Rt, Rk) { u.legs.L.thigh.rotation.set(Lt, 0, -0.1); u.legs.R.thigh.rotation.set(Rt, 0, 0.12); u.legs.L.knee.rotation.x = Lk; u.legs.R.knee.rotation.x = Rk; }
// 坐著:k 1 = 坐好、0 = 站直。四種坐姿 (垂頭、仰頭、靠窗、盯著前面抽動)
function hdSit(a, u, k) {
  const t = game.time, sd = a.zSeed || 0, n = (a.nid | 0) % 4, push = Math.sin((1 - k) * Math.PI), br = Math.sin(t * 1.3 + sd) * 0.02, s = a.pos.z > 0 ? 1 : -1, j = n === 3 ? sst(0.86, 1, Math.sin(t * 1.9 + sd)) * Math.sin(t * 31) : 0;
  u.hips.position.y = u.spine.position.y = 0.92 - 0.35 * k; hdLegs(u, 1.5 * k, -1.42 * k, 1.42 * k, -1.5 * k); u.legs.L.ankle.rotation.x = u.legs.R.ankle.rotation.x = 0;
  u.spine.rotation.set([-0.42, 0.1, -0.12, -0.1][n] * k - 0.62 * push + br, 0.05 * j, ([0.06, -0.05, -0.2 * s, 0][n]) * k); u.arms.rotation.set(0, 0, 0);
  u.head.rotation.set([-0.55, 0.42, -0.2, 0.05][n] * k + 0.55 * push, ([0.15, -0.2, -0.5 * s, 0][n]) * k + 0.25 * j, ([0.12, 0.25, -0.25 * s, 0.1][n]) * k);
  hdArm(u, 0, -0.22, -0.46 + 0.3 * push, -0.16 - 0.16 * k - 0.3 * push); hdArm(u, 1, 0.22, -0.44 + 0.3 * push, -0.18 - 0.14 * k - 0.3 * push);
  if (u.face) u.face.morphTargetInfluences[0] = n === 1 ? 0.55 : 0.2 + 0.1 * Math.abs(j);
}
function hdSitDeath(a, u, m, dt) {   // 還坐著就被打死:直接癱在座位上
  a.deathT += dt; const f = sst(0, 0.45, a.deathT), s = (a.nid | 0) % 2 ? 1 : -1; m.rotation.order = 'YXZ'; m.rotation.set(0, a.yaw, 0); m.position.y = a.pos.y;
  hdSit(a, u, 1); u.spine.rotation.set(-0.3 - 0.75 * f, 0, 0.3 * s * f); u.head.rotation.set(-0.5 * f, 0.3 * s * f, 0.35 * s * f); hdArm(u, 0, -0.24, -0.52, -0.1); hdArm(u, 1, 0.24, -0.52, -0.08);
  for (const g of u.guns) g.visible = false; u.flash.visible = false;
}
// 接在 zmAnim 後面:裝死、啃食與起身
function hdAnim(a, u) {
  if (!u.hdM) hdMaim(a, u);
  const t = game.time, sd = a.zSeed || 0, m = a.model;
  let up = 1; if (!a.zFake && a.hdUp) { up = (t - a.hdUp) / HD.UP; if (up >= 1 || up < 0) { a.hdUp = 0; up = 1; } }
  if (a.rlSit && !a.zFake && up > 0.25) a.rlSit = 0;
  const f = a.zFake || (up < 1 ? a.hdFrom : 0);
  if (f === 3) { hdSit(a, u, a.zFake ? 1 : 1 - sst(0.05, 0.8, up)); a.hdPool = 0; return; }
  if (f) {
    const k = a.zFake ? 1 : 1 - sst(0.05, 1, up);     // 1 = 完全趴 / 蹲
    if (f === 1) {
      if (!a.zFake) { m.rotation.x = -1.42 * k; m.position.y = a.pos.y + 0.14 * k; }
      else m.rotation.x = -1.42;
      const push = Math.sin(Math.min(1, 1 - k) * Math.PI);           // 手撐地、膝蓋收進來
      hdLegs(u, 0.05 * k + 1.2 * push, -0.1 * k - 1.7 * push, 0.32 * k + 0.6 * push, -0.6 * k - 1.0 * push);
      u.hips.position.y = u.spine.position.y = 0.92 - 0.28 * push;
      u.spine.rotation.set(0.02 * k - 0.5 * push, 0.12 * k, 0.05 * k); u.arms.rotation.set(0, 0, 0);
      u.head.rotation.set(0.1 * k + 0.7 * push, (sd % 1 > 0.5 ? 1 : -1) * 1.0 * k, 0.1);
      hdArm(u, 0, -0.46 * k - 0.3 * (1 - k), 0.34 * k - 0.2 * push, -0.08 - 0.42 * push); hdArm(u, 1, 0.36, -0.42 * k + 0.1 * push, -0.04 - 0.42 * push);
      if (u.face && a.zFake) u.face.morphTargetInfluences[0] = 0.25;
    } else {
      const chew = Math.sin(t * 5.2 + sd), tug = Math.max(0, Math.sin(t * 1.25 + sd)) ** 6;
      u.hips.position.y = u.spine.position.y = 0.92 - 0.47 * k;
      hdLegs(u, 1.55 * k, -2.05 * k, 0.55 * k, -2.0 * k); u.legs.L.ankle.rotation.x = 0.5 * k; u.legs.R.ankle.rotation.x = -0.5 * k;
      u.spine.rotation.set(-0.86 * k + 0.24 * tug * k + 0.03 * chew, 0.16 * tug, 0); u.arms.rotation.set(0.35 * k, 0, 0);
      u.head.rotation.set(-0.12 * k + 0.42 * tug + 0.07 * chew, 0.3 * tug, 0.12);
      const y = -0.3 + 0.2 * tug + 0.03 * chew; hdArm(u, 0, -0.1, y, -0.4); hdArm(u, 1, 0.12, y - 0.03, -0.38);
      if (u.face) u.face.morphTargetInfluences[0] = 0.35 + 0.3 * chew;
      if (a.zFake && !a.hdPool && nearCam(a.pos, 26)) { a.hdPool = 1; const p = new V3(a.pos.x - Math.sin(a.yaw) * 0.6, a.pos.y, a.pos.z - Math.cos(a.yaw) * 0.6); CINE.pool(p, 1.7); addDecal(p.clone().setY(p.y + 0.02), new V3(0, 1, 0), 'blood', 0.8); }
      if (a.zFake && tug > 0.9 && Math.random() < 0.25 && nearCam(a.pos, 18)) { const p = new V3(a.pos.x - Math.sin(a.yaw) * 0.45, a.pos.y + 0.55, a.pos.z - Math.cos(a.yaw) * 0.45); PS.chunk.spawn(p, new V3(rand(-0.6, 0.6), rand(0.4, 1.4), rand(-0.6, 0.6)), [0.32, 0.01, 0.01], 0.7, 0.035, 0.02, 1, 1, 0.3); }
    }
    return;
  }
  a.hdPool = 0;
  // 平常的個性:頭歪一邊的、抽搐的
  if (a.zkind === 'common' && !a.zCrawl) {
    const n = (a.nid | 0) % 7;
    if (n === 2) { u.head.rotation.z += 0.5; u.head.rotation.x += 0.12; }
    if (n === 5) { const j = sst(0.8, 1, Math.sin(t * 2.3 + sd)) * Math.sin(t * 34); u.spine.rotation.z += 0.09 * j; u.head.rotation.y += 0.4 * j; }
  }
  if (a.zFire && a.alive && !a.zCrawl && t - a.zAtkAt > 0.6) {   // 渾身是火:張著手亂揮、頭往後仰
    const w = Math.sin(t * 11 + sd), v = Math.sin(t * 13.7 + sd * 2); hdArm(u, 0, -0.42 - 0.12 * w, 0.12 + 0.22 * v, -0.26 + 0.16 * w); hdArm(u, 1, 0.42 + 0.12 * v, 0.16 - 0.22 * w, -0.24 - 0.16 * v); u.head.rotation.x += 0.3 + 0.12 * w; u.head.rotation.z += 0.25 * v; u.spine.rotation.z += 0.12 * w;
  }
  if (a.zVar === 'burnt' && nearCam(a.pos, 24) && Math.random() < 0.22) {
    const p = HD_H.set(a.pos.x + rand(-0.22, 0.22), a.pos.y + rand(0.5, 1.6), a.pos.z + rand(-0.22, 0.22));
    if (Math.random() < 0.5) PS.fire.spawn(p, new V3(rand(-0.3, 0.3), rand(0.5, 1.3), rand(-0.3, 0.3)), [1, 0.42, 0.1], rand(0.4, 0.9), 0.05, 0.015, 1, 0, 0.5);
    else PS.soft.spawn(p, new V3(rand(-0.15, 0.15), rand(0.4, 0.9), rand(-0.15, 0.15)), [0.07, 0.065, 0.06], rand(1, 1.9), 0.14, 0.7, 0.4, -0.03, 0.6);
  }
}
// 擊殺:身後的牆和地面留下噴濺,貼得很近時濺到鏡頭上
function hdKillFx(v, k, dir, sever) {
  if (!nearCam(v.pos, 30)) return;
  const p = new V3(v.pos.x, v.pos.y + (v.zCrawl ? 0.35 : 1.2 * (v.zScale || 1)), v.pos.z), d = dir ? dir.clone().normalize() : new V3(Math.sin(v.yaw), 0, Math.cos(v.yaw));
  const w = rayWorld(p, d, 4.5); if (w) addDecal(p.clone().addScaledVector(d, w.t), w.n, 'blood', rand(0.8, 1.5));
  const q = p.clone().addScaledVector(d, Math.min(w ? w.t - 0.2 : 9, rand(0.7, 1.9))), g = rayWorld(q, new V3(0, -1, 0), 3); if (g) addDecal(q.setY(q.y - g.t + 0.02), g.n, 'blood', rand(0.7, 1.3));
  if (player && player.alive && k === player) { const r = Math.hypot(v.pos.x - player.pos.x, v.pos.z - player.pos.z); if (r < (sever ? 3.2 : 2) && Math.random() < 0.6) fxScreenBlood(rand(0.45, 0.8)); }
}
function hdPoolFx(P, dt) {                            // 地上的火
  for (let i = 0; i < 2; i++) if (Math.random() < dt * 26) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * P.r * 0.85; PS.fire.spawn(new V3(P.x + Math.cos(a) * r, P.y + 0.1, P.z + Math.sin(a) * r), new V3(rand(-0.2, 0.2), rand(0.8, 1.9), rand(-0.2, 0.2)), [1, 0.5, 0.16], rand(0.3, 0.6), rand(0.3, 0.55), 0.06, 0.9, 0, 0); }
  if (Math.random() < dt * 6) PS.soft.spawn(new V3(P.x + rand(-0.5, 0.5), P.y + 0.9, P.z + rand(-0.5, 0.5)), new V3(rand(-0.2, 0.2), rand(0.9, 1.6), rand(-0.2, 0.2)), [0.06, 0.055, 0.05], rand(1.4, 2.4), 0.35, 1.8, 0.4, -0.04, 0.5);
}

// ---------------------------------------------------------------------
//  戰場遠景:war = 砲火與曳光彈的頻率 (0 沒有)、ash = 每秒飄落的灰燼
// ---------------------------------------------------------------------
const HD_WAR = { '1': [1, 5], '2': [0.9, 5], '3': [0.7, 3], '4': [0.45, 1], '7': [0.35, 0], '8': [0.8, 11], '9': [0.7, 4], '10': [1, 6] };
function hdWar() { const w = HD_WAR[String(game.zmCh)]; return w && !(ZM.metro) ? w : null; }
function hdTick(dt) {
  const w = hdWar(), t = game.time, c = camera.position;
  if (!HD.fl) { HD.fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.spark, color: 0xffa050, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); HD.fl.scale.set(190, 95, 1); HD.fl.visible = false; scene.add(HD.fl); }
  HD.fl.visible = false;
  if (!w || zmCine() && ZM.cine && ZM.cine.pre) return;
  if (t < HD.flashT - 30) { HD.flashT = HD.trT = 0; HD.boom.length = 0; }        // 換場景,時間歸零
  const out = 1 - ENV.roof;
  HD.ash += dt * w[1] * out;
  while (HD.ash > 1) { HD.ash -= 1; const hot = Math.random() < 0.16, p = HD_H.set(c.x + rand(-11, 11), c.y + rand(1, 5), c.z + rand(-11, 11));
    if (hot) PS.fire.spawn(p, new V3(rand(0.2, 0.9), rand(-0.4, 0.3), rand(-0.3, 0.5)), [1, 0.45, 0.12], rand(2, 3.5), 0.035, 0.012, 0.9, 0, 0);
    else PS.soft.spawn(p, new V3(rand(0.1, 0.6), rand(-0.75, -0.35), rand(-0.2, 0.4)), [0.42, 0.4, 0.38], rand(4, 6.5), 0.045, 0.04, 0.6, 0, 0, rand(-2, 2)); }
  // 天邊的砲擊:一輪三到六發,閃光先到、悶響後到
  if (t > HD.flashT) {
    const n = 3 + (Math.random() * 4 | 0), a = rand(0, TAU); HD.flashT = t + rand(13, 26) / w[0];
    for (let i = 0, q = t + 0.2; i < n; i++, q += rand(0.25, 0.9)) HD.boom.push({ t: q, a: a + rand(-0.25, 0.25), s: q + rand(1.6, 2.4), k: rand(0.6, 1) });
  }
  for (let i = HD.boom.length - 1; i >= 0; i--) {
    const b = HD.boom[i], e = t - b.t;
    if (e >= 0 && e < 0.4) { const o = b.k * (e < 0.05 ? 1 : Math.exp(-(e - 0.05) * 11)); if (!HD.fl.visible || HD.fl.material.opacity < o * 0.7) { HD.fl.visible = true; HD.fl.material.opacity = o * 0.7; HD.fl.position.set(c.x + Math.cos(b.a) * 330, 14, c.z + Math.sin(b.a) * 330); } }
    if (t > b.s) { HD.boom.splice(i, 1); Snd.play('explosion', { pos: new V3(c.x + Math.cos(b.a) * 40, c.y, c.z + Math.sin(b.a) * 40), vol: 0.22 * b.k * (0.45 + 0.55 * out), range: 60, curve: 0.8, rev: 0.6, rate: rand(0.38, 0.52) }); }
  }
  // 對空的曳光彈:遠遠一串往上飄
  if (t > HD.trT && out > 0.5) { HD.trT = t + (HD.trN > 0 ? 0.11 : rand(9, 20) / w[0]); if (HD.trN > 0) HD.trN--; else { HD.trN = 9 + (Math.random() * 8 | 0); HD.trA = rand(0, TAU); HD.trD = rand(-0.5, 0.5); HD.trT = t + 0.1; }
    const a = HD.trA, d = 210; PS.fire.spawn(new V3(c.x + Math.cos(a) * d, 12, c.z + Math.sin(a) * d), new V3(Math.cos(a + 1.57) * 42 * HD.trD + rand(-1, 1), 52 + rand(-1, 1), Math.sin(a + 1.57) * 42 * HD.trD), [2.4, 1.0, 0.35], 2.8, 2.8, 1.6, 1, 0.3, 0); }
}
