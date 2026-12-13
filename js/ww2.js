'use strict';
// ======================================================================
//  戰爭模式的寫實效果
//   · 屍體留在戰場上 (重生時把當下的倒地姿勢烘成靜態模型),身下有血泊
//   · 爆頭與爆炸的大量噴血、受傷時畫面邊緣變紅
//   · 諾曼第:德軍砲兵轟炸海灘、盟軍艦砲打懸崖 (砲彈落下前有呼嘯聲)
//   · 遠方艦隊、飛過頭頂的機群、燃燒殘骸的黑煙、遠處的砲聲
// ======================================================================
const WW2 = { ships: [], corpses: [], pend: [], artyT: 12, navyT: 20, planeT: 8, planes: [], smokeT: 0, rumbleT: 4, ov: null, hitK: 0, shells: [] };
const ww2Map = () => game.mode === 'war' && CUR_MAP === 'normandy';
const WW2_CORPSE_MAX = () => (window.IS_TOUCH || matchMedia('(pointer:coarse)').matches) ? 18 : 40;

// ---------------------------------------------------------------------
//  屍體
// ---------------------------------------------------------------------
// 蒙皮材質不能直接給靜態模型用 (會找不到骨架),複製一份關掉蒙皮
const WW2_MAT = new Map();
function ww2StaticMat(m) { let c = WW2_MAT.get(m); if (!c) { c = m.clone(); c.skinning = false; WW2_MAT.set(m, c); } return c; }
function ww2Corpse(a) {
  try {
    const m = a.model, body = m && m.userData.body;
    if (!m || !m.visible || !body || !body.isSkinnedMesh || a.deathT < 0.5 || a.isHostage) return;
    m.updateMatrixWorld(true);
    const src = body.geometry, P = src.attributes.position, n = P.count, pos = new Float32Array(n * 3), v = new V3();
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i); body.boneTransform(i, v); v.applyMatrix4(body.matrixWorld); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    for (const k of ['uv', 'color']) if (src.attributes[k]) g.setAttribute(k, src.attributes[k]);
    if (src.index) g.setIndex(src.index);
    for (const gr of src.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
    g.computeVertexNormals(); g.computeBoundingSphere();
    const grp = new THREE.Group(), bm = new THREE.Mesh(g, Array.isArray(body.material) ? body.material.map(ww2StaticMat) : ww2StaticMat(body.material)); bm.receiveShadow = true; grp.add(bm);
    // 頭與頭盔:直接複製一份放在原本的世界位置
    m.userData.head.children.forEach(o => { if (!o.isMesh) return; const h = new THREE.Mesh(o.geometry, o.material); o.matrixWorld.decompose(h.position, h.quaternion, h.scale); grp.add(h); });
    scene.add(grp);
    WW2.corpses.push({ grp, geo: g });
    while (WW2.corpses.length > WW2_CORPSE_MAX()) { const c = WW2.corpses.shift(); scene.remove(c.grp); c.geo.dispose(); }
  } catch (e) { console.warn(e); }
}
function ww2Clear() {
  for (const c of WW2.corpses) { scene.remove(c.grp); c.geo.dispose(); }
  WW2.corpses = []; WW2.pend = []; WW2.shells = [];
  for (const p of WW2.planes) scene.remove(p.g); WW2.planes = [];
  WW2.hitK = 0;
  if (WW2.ov) WW2.ov.style.opacity = 0;
}
// ---------------------------------------------------------------------
//  血
// ---------------------------------------------------------------------
const WW2_BOOM = new Set(['he', 'rpg', 'tank', 'air', 'arty', 'barrel', 'veh', 'bomb', 'bazooka', 'pschreck', 'mine']);
function ww2OnKill(v, wid, hs, dir) {
  if (game.mode !== 'war') return;
  const p = new V3(v.pos.x, v.pos.y + (hs ? 1.6 : 1.1), v.pos.z), d = dir ? new V3(dir.x, dir.y || 0, dir.z).normalize() : new V3(0, 0, 1);
  if (hs) for (let i = 0; i < 3; i++) fxBlood(p, d);
  if (WW2_BOOM.has(wid)) {
    // 爆炸:紅霧與碎塊
    for (let i = 0; i < 3; i++) fxBlood(new V3(v.pos.x + rand(-0.4, 0.4), v.pos.y + rand(0.4, 1.4), v.pos.z + rand(-0.4, 0.4)), rv3(1).normalize());
    for (let i = 0; i < 6; i++) PS.soft.spawn(p, rv3(1.5), [0.38, 0.03, 0.02], rand(0.8, 1.4), 0.3, rand(1.2, 2.2), 0.55, 0.05, 2);
  }
  // 倒地後在身下慢慢擴散的血泊
  WW2.pend.push({ t: game.time + 0.7, x: v.pos.x - Math.sin(v.yaw) * 0.3 * v.deathDir, y: v.pos.y, z: v.pos.z - Math.cos(v.yaw) * 0.3 * v.deathDir, s: WW2_BOOM.has(wid) ? 2.2 : rand(1.1, 1.7) });
}
function ww2Hurt(dmg) { WW2.hitK = Math.min(1, WW2.hitK + dmg / 45); }
function ww2Overlay() {
  if (WW2.ov) return WW2.ov;
  const d = document.createElement('div'); d.id = 'bloodOv';
  d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;opacity:0;transition:opacity .15s;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 45%,rgba(110,0,0,.55) 78%,rgba(70,0,0,.92) 100%)';
  document.body.appendChild(d); return WW2.ov = d;
}
// ---------------------------------------------------------------------
//  砲擊 (主機決定落點,所有人一起播呼嘯聲與爆炸)
// ---------------------------------------------------------------------
function ww2Whistle(P, dur) {
  if (!Snd.ready) return;
  try {
    const c = Snd.ctx, t = c.currentTime, d = camera.position.distanceTo(P), vol = 0.16 * clamp(1 - d / 160, 0, 1);
    if (vol < 0.01) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(1900, t); o.frequency.exponentialRampToValueAtTime(520, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(Snd.master); o.start(t); o.stop(t + dur + 0.05);
  } catch (e) { }
}
function ww2Shell(x, z, kind) {
  const y = groundAt(x, z, terrainH(x, z) + 30), P = new V3(x, y + 0.3, z), dur = 1.6;
  ww2Whistle(P, dur);
  WW2.shells.push({ t: game.time + dur, P, kind });
}
function ww2ShellHit(s) {
  const P = s.P;
  tankBoomFx(P, false); fxExplosion(P.clone().add(new V3(rand(-1, 1), 0.6, rand(-1, 1))));
  addDecal(P, new V3(0, 1, 0), 'scorch', rand(3.5, 5));
  if (NET.client) return;
  const R = 9;
  for (const a of actors) {
    if (!a.alive || a.isHostage) continue;
    const c = new V3(a.pos.x, a.pos.y + a.height * 0.6, a.pos.z), d = c.distanceTo(P); if (d > R) continue;
    let mul = 1; if (a.veh) { if (a.veh.K.tank) continue; mul = 0.5; }
    if (!a.veh && !los(P.x, P.y + 0.6, P.z, c.x, c.y, c.z, true) && !los(P.x, P.y + 0.6, P.z, a.pos.x, a.pos.y + a.height - 0.1, a.pos.z, true)) continue;
    const dmg = 230 * Math.pow(1 - d / R, 1.1) * mul;
    if (dmg > 1) applyDamage(a, null, dmg, 'chest', 'arty', 0.9, c.sub(P).normalize());
  }
  for (const v of VEH.list) if (!v.dead && v.pos.distanceTo(P) < 6) vehDamage(v, v.K.tank ? 120 : 400, null);
}
function ww2Fire(x, z, kind) {
  ww2Shell(x, z, kind);
  if (NET.host) NET.ev({ t: 'ww2a', x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, k: kind });
}
function ww2Arty(dt) {
  if (NET.client || !WAR.flags.length || WAR.winner) return;
  const fl = WAR.flags, T = 'T';
  // 德軍砲兵陣地 (I) 還在德軍手上 → 砲擊海灘上的盟軍
  WW2.artyT -= dt;
  if (WW2.artyT <= 0) {
    WW2.artyT = rand(5, 10);
    if (fl[8] && fl[8].own === T) {
      const tg = actors.filter(a => a.alive && a.team === 'CT' && a.pos.z > 270);
      let x, z;
      if (tg.length && Math.random() < 0.7) { const a = tg[Math.floor(Math.random() * tg.length)]; x = a.pos.x + rand(-22, 22); z = a.pos.z + rand(-22, 22); }
      else { x = rand(-390, 390); z = rand(285, 412); }
      const n = Math.random() < 0.3 ? 3 : 1;
      for (let i = 0; i < n; i++) setTimeout(() => { if (ww2Map() && game.state === 'live') ww2Fire(x + rand(-12, 12), z + rand(-12, 12), 'g'); }, i * 700);
    }
  }
  // 盟軍艦砲:轟炸還在德軍手上的懸崖據點附近
  WW2.navyT -= dt;
  if (WW2.navyT <= 0) {
    WW2.navyT = rand(9, 16);
    const bl = fl.slice(0, 3).filter(f => f.own === T);
    if (bl.length) { const f = bl[Math.floor(Math.random() * bl.length)]; ww2Fire(f.x + rand(-45, 45), f.z + rand(-30, 20), 'n'); }
  }
}
// ---------------------------------------------------------------------
//  氣氛
// ---------------------------------------------------------------------
let WW2_PLANE_GEO = null;
function ww2Plane() {
  const g = new THREE.Group(), m = std({ color: 0x4a4f44, roughness: 0.8 });
  if (!WW2_PLANE_GEO) WW2_PLANE_GEO = [new THREE.CylinderGeometry(0.7, 0.4, 11, 10).rotateX(Math.PI / 2), new THREE.BoxGeometry(15, 0.25, 2.2), new THREE.BoxGeometry(5, 0.2, 1.2), new THREE.BoxGeometry(0.2, 2, 1.4)];
  const add = (geo, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); };
  add(WW2_PLANE_GEO[0], 0, 0, 0); add(WW2_PLANE_GEO[1], 0, 0, -0.8); add(WW2_PLANE_GEO[2], 0, 0.3, 4.6); add(WW2_PLANE_GEO[3], 0, 1.1, 4.8);
  return g;
}
function ww2Ambient(dt) {
  // 機群從海上飛向內陸
  WW2.planeT -= dt;
  if (WW2.planeT <= 0) {
    WW2.planeT = rand(25, 45);
    const x0 = rand(-300, 300), n = 3 + Math.floor(Math.random() * 3), y = rand(110, 150);
    for (let i = 0; i < n; i++) { const g = ww2Plane(); g.position.set(x0 + (i - n / 2) * 22, y + rand(-4, 4), 900 + Math.abs(i - n / 2) * 18); g.rotation.y = 0; scene.add(g); WW2.planes.push({ g, v: rand(70, 80) }); }
    Snd.play('explosion', { pos: new V3(x0, y, 500), vol: 0.25, range: 300, curve: 0.6, rev: 0.8, air: 40 });
  }
  for (const p of WW2.planes.slice()) { p.g.position.z -= p.v * dt; if (p.g.position.z < -900) { scene.remove(p.g); WW2.planes.splice(WW2.planes.indexOf(p), 1); } }
  // 燃燒殘骸的黑煙
  WW2.smokeT -= dt;
  if (WW2.smokeT <= 0 && typeof ND_SMOKE !== 'undefined') {
    WW2.smokeT = 0.35;
    for (const [x, y, z] of ND_SMOKE) { if (camera.position.distanceTo(_pv2.set(x, y, z)) > 380) continue; const l = rand(0.06, 0.14); PS.soft.spawn(_pv2, _fv.set(rand(-0.3, 0.3), rand(2, 3), rand(-0.3, 0.3)), [l, l, l], rand(5, 8), rand(1, 1.6), rand(6, 10), 0.55, -0.02, 0.4, rand(-0.4, 0.4)); }
  }
  // 遠處的砲聲
  WW2.rumbleT -= dt;
  if (WW2.rumbleT <= 0) {
    WW2.rumbleT = rand(3, 8);
    const a = rand(0, TAU), P = new V3(camera.position.x + Math.cos(a) * 260, 10, camera.position.z + Math.sin(a) * 260);
    Snd.play('explosion', { pos: P, vol: rand(0.25, 0.45), range: 260, curve: 0.5, rev: 0.9, air: 30 });
  }
  for (const s of WW2.ships) s.position.y = Math.sin(game.time * 0.4 + s.position.x) * 0.4;
}
function ww2Tick(dt) {
  if (game.mode !== 'war') { if (WW2.ov && WW2.ov.style.opacity !== '0') WW2.ov.style.opacity = 0; return; }
  const t = game.time;
  for (let i = WW2.pend.length - 1; i >= 0; i--) {
    const b = WW2.pend[i]; if (t < b.t) continue; WW2.pend.splice(i, 1);
    const y = groundAt(b.x, b.z, b.y + 1); addDecal(new V3(b.x, y + 0.02, b.z), new V3(0, 1, 0), 'blood', b.s);
  }
  for (let i = WW2.shells.length - 1; i >= 0; i--) if (t >= WW2.shells[i].t) ww2ShellHit(WW2.shells.splice(i, 1)[0]);
  // 受傷時畫面邊緣變紅,血量越低越明顯
  const ov = ww2Overlay();
  WW2.hitK = Math.max(0, WW2.hitK - dt * 0.9);
  const k = player && player.alive ? Math.min(0.95, clamp((55 - player.hp) / 55, 0, 1) * 0.6 + WW2.hitK * 0.6) : 0;
  const s = k.toFixed(2); if (ov.style.opacity !== s) ov.style.opacity = s;
  if (!ww2Map() || game.state !== 'live') return;
  ww2Arty(dt); ww2Ambient(dt);
}
function ww2NetEv(d) {
  if (d.t === 'ww2a') { ww2Shell(d.x, d.z, d.k); return true; }
  return false;
}
// 涉水:水越深走越慢
function ww2Wade(a) {
  if (typeof ndInWater !== 'function' || a.veh) return;
  const w = ndInWater(a.pos.x, a.pos.z, a.pos.y); if (w < 0.15) return;
  const lim = Math.max(1.5, 4.2 - w * 2.6), sp = Math.hypot(a.vel.x, a.vel.z);
  if (sp > lim) { a.vel.x *= lim / sp; a.vel.z *= lim / sp; }
}
// 子彈下墜:回傳把方向往下壓的角度 (弧度)
function ww2Drop(D, vel) { return 9.8 * D / (2 * vel * vel); }
