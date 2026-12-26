// =====================================================================
//  爆炸汽油桶 (吃雞 / 戰爭模式的島上、屍潮求生每一章)
//  被子彈打中會起火,1.5 秒後爆炸;大傷害或手榴彈直接爆;爆炸會引爆附近的油桶
// =====================================================================
const BARREL = { list: [], geo: null, lid: null, mat: null, burnMat: null };
const BRL_R = 0.36, BRL_H = 1.0, BRL_BLAST = 8;

function barrelMats() {
  if (BARREL.geo) return;
  BARREL.geo = new THREE.CylinderGeometry(BRL_R, BRL_R, BRL_H, 16).translate(0, BRL_H / 2, 0);
  BARREL.ring = new THREE.CylinderGeometry(BRL_R + 0.015, BRL_R + 0.015, 0.05, 16);
  BARREL.rings = mergeGeos([0.04, 0.33, 0.66, 0.97].map(y => BARREL.ring.clone().translate(0, y, 0)));   // 四個環合成一個,少畫三次
  BARREL.mat = std({ color: 0xb3261c, roughness: 0.55, metalness: 0.35 });
  BARREL.ringMat = std({ color: 0x3a3a38, roughness: 0.5, metalness: 0.6 });
  BARREL.stripe = std({ color: 0xe8c23a, roughness: 0.6 });
  BARREL.burnt = std({ color: 0x1c1a18, roughness: 0.9 });
}
function barrelMesh() {
  barrelMats();
  if (ancOn()) {   // 古城:封著蠟的火油陶甕
    ancMats(); gcMats(); const J = BARREL.jar || (BARREL.jar = new THREE.LatheGeometry([[0, 0], [0.16, 0.01], [0.2, 0.1], [0.34, 0.36], [0.37, 0.58], [0.3, 0.78], [0.17, 0.9], [0.2, 0.97], [0.17, 1]].map(q => new THREE.Vector2(...q)), 20)), C = BARREL.cap || (BARREL.cap = new THREE.CylinderGeometry(0.17, 0.17, 0.06, 16).translate(0, 0.99, 0)), S = BARREL.pitch || (BARREL.pitch = new THREE.TorusGeometry(0.365, 0.035, 6, 24).rotateX(Math.PI / 2).translate(0, 0.56, 0)), k = new THREE.Group();
    for (const [a, m] of [[J, BARREL.clay || (BARREL.clay = std({ color: 0x9a5230, roughness: 0.85, side: THREE.DoubleSide }))], [C, BARREL.wax || (BARREL.wax = std({ color: 0x14100c, roughness: 0.35 }))], [S, BARREL.red || (BARREL.red = std({ color: 0xa8281a, roughness: 0.8 }))]]) { const o = new THREE.Mesh(a, m); o.castShadow = o.receiveShadow = true; k.add(o); } return k;
  }
  const g = new THREE.Group(), b = new THREE.Mesh(BARREL.geo, BARREL.mat); b.castShadow = b.receiveShadow = true; g.add(b);
  g.add(new THREE.Mesh(BARREL.rings, BARREL.ringMat));
  const s = new THREE.Mesh(BARREL.ring, BARREL.stripe); s.scale.set(1.002, 3, 1.002); s.position.y = 0.5; g.add(s);
  return g;
}
// 加進碰撞格 / 從碰撞格移除
function cgAddBox(b) {
  if (!CG.cells) return;
  const x0 = clamp(Math.floor((b.min.x - CG.x0) / CG.size), 0, CG.nx - 1), x1 = clamp(Math.floor((b.max.x - CG.x0) / CG.size), 0, CG.nx - 1);
  const z0 = clamp(Math.floor((b.min.z - CG.z0) / CG.size), 0, CG.nz - 1), z1 = clamp(Math.floor((b.max.z - CG.z0) / CG.size), 0, CG.nz - 1);
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) CG.cells[z * CG.nx + x].push(b);
}
function cgRemoveBox(b) {
  if (CG.cells) for (const c of CG.cells) { const i = c.indexOf(b); if (i >= 0) c.splice(i, 1); }
  const i = boxes.indexOf(b); if (i >= 0) boxes.splice(i, 1);
}
function barrelClear() {
  for (const o of BARREL.list) { scene.remove(o.mesh); cgRemoveBox(o.box); }
  BARREL.list = [];
}
// 固定的位置 (每台電腦算出來都一樣,連線才對得上):從戰利品點旁邊挑
function barrelSpots() {
  const out = [], src = (BR.spots || []);
  const h = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < src.length; i += 4) {
    const s = src[i], a = h(i) * TAU, r = 2.2 + h(i + 7) * 2.5, n = h(i + 3) < 0.35 ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const x = s[0] + Math.cos(a) * r + k * 0.85, z = s[2] + Math.sin(a) * r;
      out.push([x, z]);
    }
  }
  for (const [x, z, yaw] of (BR.vehSpots || [])) if (h(x + z) < 0.6) out.push([x + Math.cos(yaw) * 3.4, z - Math.sin(yaw) * 3.4]);
  return out;
}
function barrelSpawnAll() {
  barrelClear();
  for (const [x, z] of barrelSpots()) {
    const y = groundAt(x, z, terrainH(x, z) + 3);
    if (Math.abs(y - terrainH(x, z)) > 0.4 && y < terrainH(x, z) + 0.2) continue;
    if (!boxFree(x, z, BRL_R + 0.05, y + 0.05, y + BRL_H)) continue;
    barrelAdd(x, y, z);
  }
}
function barrelAdd(x, y, z, charge) {
  const box = { min: { x: x - BRL_R, y, z: z - BRL_R }, max: { x: x + BRL_R, y: y + BRL_H, z: z + BRL_R }, mat: 'barrel' };
  const o = { id: BARREL.list.length, pos: new V3(x, y, z), hp: 40, burn: 0, att: null, dead: false, charge: charge ? 1 : 0, box, mesh: barrelMesh() };
  box.barrel = o;
  o.mesh.position.copy(o.pos); o.mesh.rotation.y = x * 3.1; scene.add(o.mesh);
  boxes.push(box); cgAddBox(box);
  BARREL.list.push(o); return o;
}
// 屍潮求生:地圖有指定就照指定放;其他章節由主機沿路線挑空曠處 (擋不到路),再把座標送給客人
function barrelSpawnZm() {
  barrelClear();
  const D = MAPDEFS[CUR_MAP] || {}, P = ZM.pts, out = [];
  if (D.zmBarrels) for (const [x, z] of D.zmBarrels) { const y = topGround(x, z); if (isWalkCell(x, z) && boxFree(x, z, BRL_R + 0.02, y + 0.05, y + BRL_H)) out.push([x, y, z]); }
  else {
    const comp = zmComp(P[0].x, P[0].z), near = n => Math.min(...P.map(q => Math.hypot(q.x - n.x, q.z - n.z)));
    const N = shuffle(NAV.nodes.filter(n => n.c === comp && !zmInRoomXZ(n.x, n.z, 3) && areaFree(n.x, n.z, 1.9, n.y)));
    for (const n of N) {
      if (out.length >= 12) break;
      const d = near(n); if (d < 7 || d > 26 || out.some(q => Math.hypot(q[0] - n.x, q[2] - n.z) < 9)) continue;
      out.push([n.x, n.y, n.z]); if (Math.random() < 0.35) out.push([n.x + 0.85, n.y, n.z]);
    }
  }
  for (const [x, y, z] of out) barrelAdd(r2n(x), r2n(y), r2n(z));
}
const barrelZmNet = () => BARREL.list.map(o => [o.pos.x, o.pos.y, o.pos.z, o.dead ? 1 : 0, o.charge]);
function barrelZmApply(L) { barrelClear(); for (const [x, y, z, dead, ch] of L || []) { const o = barrelAdd(x, y, z, ch); if (dead) barrelBoomFx(o, true); } }
// 子彈 / 爆炸打到油桶
function barrelHit(o, dmg, att) {
  if (!o || o.dead) return;
  if (NET.client) return;
  o.att = att || o.att; o.hp -= dmg;
  if (o.hp <= 0) { barrelExplode(o); return; }
  if (!o.burn) { o.burn = game.time + 1.5; NET.ev({ t: 'bf', i: o.id }); }
}
function barrelExplode(o) {
  if (o.dead) return;
  o.dead = true; o.burn = 0; if (qtOn() && !NET.client) zmHear(null, o.pos, 90);
  NET.ev({ t: 'bxp', i: o.id });   // 不能叫 bx:那是 C4 爆炸
  barrelBoomFx(o);
  if (NET.client) return;
  const p = o.pos.clone().add(new V3(0, 0.6, 0)), att = o.att;
  for (const a of actors) {
    if (!a.alive || a.isHostage) continue;
    const c = new V3(a.pos.x, a.pos.y + a.height * 0.6, a.pos.z), d = c.distanceTo(p);
    if (d > BRL_BLAST) continue;
    const ly = o.pos.y + BRL_H + 0.15;   // 從桶頂上方算視線,旁邊的油桶不會擋住
    if (!a.veh && !los(p.x, ly, p.z, c.x, c.y, c.z, true) && !los(p.x, ly, p.z, a.pos.x, a.pos.y + a.height - 0.1, a.pos.z, true) && !los(p.x, ly, p.z, a.pos.x, a.pos.y + 0.3, a.pos.z, true)) continue;
    if (att && att !== a && !isEnemy(att, a)) continue;
    const dmg = 125 * Math.pow(1 - d / BRL_BLAST, 1.2) * (a.veh ? 0.4 : 1);
    if (dmg > 1) applyDamage(a, att && att !== a ? att : null, dmg, 'chest', 'barrel', 0.6, c.sub(p).normalize());
  }
  if (VEH.list.length) vehBlast(p, att);
  // 連鎖:附近的油桶很快跟著爆
  for (const q of BARREL.list) if (!q.dead && q !== o) {
    const d = q.pos.distanceTo(o.pos);
    if (d < 5.5) { q.att = q.att || att; const t = game.time + 0.15 + d * 0.06; if (!q.burn || q.burn > t) q.burn = t; }
  }
}
function barrelBoomFx(o, quiet) {
  o.dead = true;
  if (quiet) { barrelWreck(o); return; }
  const p = o.pos.clone().add(new V3(0, 0.6, 0));
  fxExplosion(p);
  Snd.play('explosion', { pos: p.clone(), vol: 1.25, range: 32, curve: 1.1, rev: 0.6, air: 90 });
  boomLight.color.setHex(0xff7a2a); boomLight.position.copy(p).add(new V3(0, 0.6, 0)); boomLight.intensity = 10;
  addDecal(new V3(o.pos.x, o.pos.y, o.pos.z), new V3(0, 1, 0), 'scorch', 3.4);
  const cd = camera.position.distanceTo(p);
  if (cd < 18) shake = Math.max(shake, (1 - cd / 18) * 0.6);
  if (cd < 8 && player.alive) Snd.deafen(1 - cd / 8);
  barrelWreck(o);
}
// 剩下一個燒黑、壓扁的殘骸,不再擋路
function barrelWreck(o) {
  o.mesh.traverse(m => { if (m.isMesh) m.material = BARREL.burnt; });
  o.mesh.scale.set(1.15, 0.35, 1.15); o.mesh.rotation.z = 0.3;
  cgRemoveBox(o.box);
}
function barrelTick(dt) {
  for (const o of BARREL.list) {
    if (o.dead || !o.burn) continue;
    // 起火:冒火和煙
    if (Math.random() < dt * 30 && nearCam(o.pos, 80)) {
      const p = _brlP.set(o.pos.x + rand(-0.15, 0.15), o.pos.y + BRL_H, o.pos.z + rand(-0.15, 0.15));
      PS.fire.spawn(p, new V3(rand(-0.3, 0.3), rand(1.5, 3), rand(-0.3, 0.3)), [1, rand(0.45, 0.7), 0.2], rand(0.25, 0.5), rand(0.25, 0.4), rand(0.7, 1.1), 1, -0.1, 1, rand(-2, 2));
      if (Math.random() < 0.4) PS.soft.spawn(p, new V3(rand(-0.3, 0.3), rand(1.5, 2.5), rand(-0.3, 0.3)), [0.15, 0.14, 0.13], rand(1.5, 2.5), 0.4, rand(1.5, 2.4), 0.6, -0.05, 1);
    }
    if (!NET.client && game.time >= o.burn) barrelExplode(o);
  }
}
const _brlP = new V3();
// 連線:客人收到起火 / 爆炸
function barrelNetEv(d) {
  const o = BARREL.list[d.i]; if (!o) return;
  if (d.t === 'bf') { if (!o.dead && !o.burn) o.burn = game.time + 99; }
  else if (d.t === 'bxp' && !o.dead) barrelBoomFx(o);
}
// 中途加入:哪些已經爆了
function barrelNetState() { return BARREL.list.filter(o => o.dead).map(o => o.id); }
function barrelApplyState(ids) { for (const i of ids || []) { const o = BARREL.list[i]; if (o && !o.dead) barrelBoomFx(o, true); } }
