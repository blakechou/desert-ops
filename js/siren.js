'use strict';
// ======================================================================
//  第十四章的機制:海的歌聲、探照燈、燈塔、引船入港 (guide)、救援船 (結尾)
//   海每隔一陣子唱 13 秒:站在暗處的真人會被往海的方向拉、「入迷」上升,滿了會一直受傷;站到光裡就會退
//   探照燈按 E 亮 14 秒;光裡的感染者變慢、多受傷。燈塔亮了之後,光束每 9 秒掃過一圈,效果相同
//   ZM.bk = { s 上次歌聲開始, on[] 每盞燈上次點亮的時間, gt 引船完成的時間 };a.bkE = 入迷 0~100 (主機計算)
//  歌聲、燈都只傳開始時間,每台電腦自己算剩下多久
// ======================================================================
const BK_SONG = 13, BK_GAP = 40, BK_WARN = 4, BK_ON = 14, BK_CD = 30, BK_R = 9.5, BK_SWEEP = 9, BK_NEED = 34;
const bkOn = () => game.mode === 'zm' && CUR_MAP === 'beian' && !!ZM.bk;
const bkLast = () => ZM.stage >= ZM.pts.length - 1;
const bkSong = () => bkOn() && !!ZM.bk.s && game.time >= ZM.bk.s && game.time < ZM.bk.s + BK_SONG;
const bkLampOn = i => !!ZM.bk.on[i] && game.time < ZM.bk.on[i] + BK_ON;
const bkCd = i => { const r = ZM.bk.on[i]; return r ? Math.max(0, r + BK_CD - game.time) : 0; };
const bkGuide = () => bkOn() && ZM.puz && ZM.puz.k === 'guide' ? ZM.puz : null;
const bkIndoor = (x, z) => bkIn(BK_HALL, x, z, 0.3) || bkIn(BK_FISH, x, z, 0.3);
// 燈塔光束的方向 (null:還沒亮)。引船的時候由控制台轉
const BK_SEA0 = [84, -168], BK_BASE = Math.atan2(BK_SEA0[0] - 138, BK_SEA0[1] - 12);                       // 燈塔看向外海的船
function bkBeam() { if (!bkOn() || ZM.stage < 7) return null; const G = bkGuide(); return G ? BK_BASE - (G.vis == null ? G.items[1].on : G.vis) * 0.5 : game.time / BK_SWEEP * TAU; }
// 在探照燈或燈塔的光裡
function bkGlare(p) {
  const x = p.pos.x, z = p.pos.z; for (let i = 0; i < BK_LAMP.length; i++) if (bkLampOn(i) && Math.hypot(x - BK_LAMP[i][0], z - BK_LAMP[i][1]) < BK_R) return true;
  if (ZM.stage < 7 || bkGuide() || x < 66) return false; return Math.abs(angDiff(Math.atan2(x - BK_LH[0], z - BK_LH[1]), bkBeam())) < 0.24;
}
const bkLit = p => bkIndoor(p.pos.x, p.pos.z) || !!p.zBd || bkGlare(p);
const bkSlow = z => bkOn() && z.bkG ? 0.5 : 1;               // bkG:主機每 0.2 秒更新
const bkHurt = z => bkOn() && z.bkG ? 1.35 : 1;

// ---------- 聲音:全部是濾過的雜訊,像從水底傳上來的長音 ----------
SFX.bkSong = [2, sr => { const o = DSP.arr(sr, 6.4), v = (f, g, t0, d, a) => { DSP.mix(o, sN(sr, d, { type: 'bp', f0: f, f1: g, q: 26, attack: d * 0.34, hold: d * 0.25, decay: d * 0.3 }), t0 * sr, a); DSP.mix(o, sN(sr, d, { type: 'bp', f0: f * 2.01, f1: g * 2, q: 30, attack: d * 0.4, hold: d * 0.18, decay: d * 0.28 }), t0 * sr, a * 0.4); }; const r = pick([1, 1.12, 0.89]); v(220 * r, 294 * r, 0, 3.4, 1); v(294 * r, 247 * r, 1.7, 3.6, 0.9); v(330 * r, 220 * r, 3, 3.3, 0.7); v(110 * r, 98 * r, 0.3, 5.8, 1); DSP.mix(o, sN(sr, 6.4, { type: 'lp', f0: 260, attack: 1.6, hold: 2.4, decay: 1.6 }), 0, 0.16); return DSP.fade(DSP.norm(o, 0.8), sr, 0.9); }];
SFX.bkLamp = [1, sr => { const o = DSP.arr(sr, 0.9); DSP.mix(o, clack(sr, 0.5), 0, 0.9); DSP.mix(o, sGR(sr, 0.7, { count: 16, glen: 0.012, f0: 900, f1: 2100, spread: 0.6 }), 0.06 * sr, 0.35); return DSP.fade(DSP.norm(o, 0.75), sr, 0.2); }];
SFX.bkHorn = [1, sr => { const o = DSP.arr(sr, 3.4); for (const [f, a] of [[98, 1], [196, 0.55], [294, 0.4], [392, 0.2]]) DSP.mix(o, sN(sr, 3.2, { type: 'bp', f0: f, q: 34, attack: 0.18, hold: 2.1, decay: 0.7 }), 0, a); return DSP.fade(DSP.norm(o, 0.9), sr, 0.5); }];
SFX.bkSplash = [2, sr => { const a = sN(sr, 0.9, { type: 'bp', f0: 1500, f1: 480, q: 0.6, attack: 0.01, decay: 0.24 }); DSP.mix(a, sN(sr, 0.5, { type: 'lp', f0: 300, attack: 0.004, decay: 0.12 }), 0, 0.8); return DSP.fade(DSP.norm(a, 0.8), sr, 0.2); }];

function bkClear() {
  const Y = ZM.bk; if (Y && CUR_THEME) { scene.fog.density = CUR_THEME.fogD; scene.fog.color.copy(FOG_COLOR); }
  for (const a of actors) { a.bkE = 0; a.bkG = 0; a.bkEt = 0; }
  for (const id of ['bkBar', 'bkTide']) { const e = $(id); if (e) e.style[id === 'bkBar' ? 'display' : 'opacity'] = id === 'bkBar' ? 'none' : 0; }
  ZM.bk = null;
}
// 還沒開的區域、候船大廳與售票隔間不生殭屍;到防波堤之後只從堤上與水裡來
function bkSpawnBlock(n) { const s = ZM.stage | 0; return (n.x > 21 && s < 3) || (n.x > 69 && s < 5) || (n.x < 70 && s >= 6) || bkIn(BK_HALL, n.x, n.z, 1) || n.x < -128; }
// 防波堤與燈塔島上沒有地方躲:從水裡爬上來
function bkSeaSpot(minD, maxD) {
  if (!bkOn() || Math.random() < 0.15) return null; const sv = zmSv().filter(zmUp); if (!sv.length || !sv.some(s => s.pos.x > 74)) return null;
  for (let k = 0; k < 40; k++) {
    const isl = Math.random() < (sv.some(s => s.pos.x > 120) ? 0.65 : 0.25), x = isl ? rand(124, 152) : rand(73, 121), z = isl ? (Math.random() < 0.5 ? -1 : 25) : Math.random() < 0.5 ? -1 : 5, d = Math.min(...sv.map(s => Math.hypot(s.pos.x - x, s.pos.z - z)));
    if (d < Math.min(minD, 19) || d > Math.min(maxD, 44) || !boxFree(x, z, 0.4, 0.1, 1.8)) continue; const n = nearestNode(x, z, 0); if (!n || Math.hypot(n.x - x, n.z - z) > 2.5) continue; return { x: n.x, y: 0, z: n.z, sea: z };
  } return null;
}
function bkClimb(z, sz) { z.stunT = Math.max(z.stunT || 0, game.time + 0.7); bkClimbFx(z); NET.ev({ t: 'bkc', i: z.nid }); }
function bkClimbFx(z) {
  z.bkUp = game.time; const p = z.pos; if (!nearCam(p, 60)) return; Snd.play('bkSplash', { pos: p.clone(), vol: 0.8, range: 22 });
  for (let i = 0; i < 16; i++) PS.soft.spawn(new V3(p.x + rand(-0.5, 0.5), rand(-0.2, 0.8), p.z + rand(-0.5, 0.5)), new V3(rand(-1.6, 1.6), rand(1, 3.6), rand(-1.6, 1.6)), [0.62, 0.72, 0.76], rand(0.4, 0.8), 0.12, 0.3, 0.6, 0.9, 0.4);
}

// ---------------------------------------------------------------------
//  摀著耳朵的人:把人物模型擺好姿勢烤成靜態網格
// ---------------------------------------------------------------------
// 同一個平民模型換上衣顏色,看起來才不會都是同一個人
function bkCloth(m, k) { if (k === 1) m.color.setRGB(0.55, 0.68, 0.85); if (k === 2) m.color.setRGB(0.85, 0.66, 0.5); return m; }
function bkPeople() {
  if (CAST.bkP) return CAST.bkP; const V = (x, y, z) => new THREE.Vector3(x, y, z), C = SKINS.CT, out = { ears: [], calm: [] };
  const arm = (sk, s, x, y, zz) => solveArm(sk.armM['u' + s], sk.armM['f' + s], V(s * 0.205, 0, 0), V(x, y, zz), s);
  const ears = (sk, r) => { sk.spine.rotation.x = 0.1; sk.head.rotation.set(0.32, 0.05, 0); for (const s of [-1, 1]) arm(sk, s, s * 0.135, 0.2, -0.05); sk.legs.L.thigh.rotation.set(0.03, 0, -0.04); sk.legs.R.thigh.rotation.set(-0.05, 0, 0.05); };
  const calm = (sk, r) => { sk.head.rotation.set(0.02, 0.25, 0); arm(sk, 1, 0.24, -0.52, -0.06); arm(sk, -1, -0.24, -0.5, -0.1); sk.legs.L.thigh.rotation.set(0.05, 0, -0.04); sk.legs.R.thigh.rotation.set(-0.06, 0, 0.05); };
  for (const [n, sk] of [['h0', null], ['h0', { shirt: 1 }], ['s0', C[0]], ['h0', { shirt: 2 }], ['s3', C[3]]]) for (const [k, f] of [['ears', ears], ['calm', calm]]) { let g = null; try { g = CAST.corpse(n, f); } catch (e) { g = null; } if (g) out[k].push({ geo: g, mat: bkCloth(CAST.mat(n, sk, {}), sk && sk.shirt) }); }
  return out.ears.length ? CAST.bkP = out : out;
}
function bkCrowd(parent, list, kind) {
  const P = bkPeople()[kind], M = new THREE.Matrix4(), g = campaignGroup(parent); if (!P.length) return g;
  P.forEach((p, k) => { const L = list.filter((_, i) => i % P.length === k); if (!L.length) return; const m = new THREE.InstancedMesh(p.geo, p.mat, L.length); L.forEach(([x, y, z, yaw, s = 1], i) => m.setMatrixAt(i, M.compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new V3(s, s, s)))); m.castShadow = true; m.frustumCulled = false; g.add(m); });
  return g;
}

// ---------------------------------------------------------------------
//  場景
// ---------------------------------------------------------------------
function beianScene() {
  const root = campaignGroup(scene); zmMats();
  for (const o of scene.children) if (o.isMesh && ((o.renderOrder === -2 && o.geometry && o.geometry.type === 'PlaneGeometry') || (o.renderOrder === -1 && o.material && o.material.blending === THREE.CustomBlending))) o.visible = false;   // 全域地面會蓋住海面
  const Y = ZM.bk = { s: 0, on: BK_LAMP.map(() => 0), gt: 0 }, V = Y.V = { root, fog: 0, st: 0 };
  // 探照燈:三腳架、手搖發電機、燈頭
  const yel = ckPaint(0xb8862a, 0.3, 0.55, 0.7), blk = ckBlack(), st = ckSteel(), grad = rfPaint('bkCone', 8, 128, c => { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, '#8a8a8a'); g.addColorStop(1, '#000000'); c.fillStyle = g; c.fillRect(0, 0, 8, 128); }, true).map;
  const cone = (r0, r1, L, col, op) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, L, 28, 1, true), new THREE.MeshBasicMaterial({ map: grad, color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  V.lamps = BK_LAMP.map(([x, z]) => {
    const g = campaignGroup(root, x, topGround(x, z), z), b = new THREE.Group(); ckCyl(b, 0.05, 0.05, 3.6, 'y', st, 0, 1.8, 0, 10); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; ckRod(b, [0, 1.3, 0], [Math.cos(a) * 0.62, 0.02, Math.sin(a) * 0.62], 0.028, st); }
    lb(b, 0.42, 0.42, 0.34, yel, 0, 0.62, 0); lb(b, 0.46, 0.05, 0.38, blk, 0, 0.85, 0); ckRod(b, [0.22, 0.66, 0], [0.4, 0.66, 0], 0.018, st); ckRod(b, [0.4, 0.66, 0], [0.4, 0.9, 0], 0.016, st); lb(b, 1.5, 0.06, 0.08, blk, 0, 3.6, 0);
    for (const s of [-0.48, 0.48]) { const h = ckCyl(b, 0.3, 0.2, 0.32, 'y', blk, s, 3.44, 0, 18); h.rotation.x = 0.35; }
    g.add(ckMerge(b)); const lm = new THREE.MeshBasicMaterial({ color: 0x3a3c38 }); for (const s of [-0.48, 0.48]) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.27, 18), lm); d.rotation.x = Math.PI / 2 - 0.35; d.position.set(s, 3.26, -0.06); g.add(d); }
    const c = cone(0.5, BK_R * 0.82, 3.3, 0xffe2a8, 0.16); c.position.y = 1.66; c.visible = false; g.add(c);
    const f = new THREE.Mesh(new THREE.CircleGeometry(BK_R, 36), new THREE.MeshBasicMaterial({ map: ydGlow(), color: 0xffdca0, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); f.rotation.x = -Math.PI / 2; f.position.y = 0.035; f.visible = false; g.add(f);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0xffd070, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.4 })); s.position.y = 0.95; s.scale.setScalar(1.1); g.add(s);
    return { g, lm, c, f, s, p: new V3(x, 3.2, z) };
  });
  V.pl = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffe0b0, 0, 19, 1.6); root.add(l); return l; });
  // 燈塔:光束與燈室的光
  V.beam = campaignGroup(root, BK_LH[0], 23, BK_LH[1]); V.beam.rotation.order = 'YXZ'; { const c = cone(0.7, 10, 200, 0xfff0cc, 0.3); c.rotation.x = -Math.PI / 2; c.position.z = 100; V.beam.add(c); V.beam.rotation.x = 0.06; }
  V.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0xfff0c8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); V.glow.position.set(BK_LH[0], 23, BK_LH[1]); V.glow.scale.setScalar(13); root.add(V.glow);
  V.spot = new THREE.SpotLight(0xfff0d0, 0, 110, 0.2, 0.7, 0.6); V.spot.position.set(BK_LH[0], 22, BK_LH[1]); root.add(V.spot, V.spot.target);
  // 售票隔間裡的人、剛下車時站在碼頭上的人
  const hall = []; for (let i = 0; i < 15; i++) hall.push([-88.4 + (i % 8) * 3.1 + (i > 7 ? 1.4 : 0), 0.02, i > 7 ? -31.2 : -28.6 - (i % 3) * 0.5, Math.PI + ((i * 7) % 5 - 2) * 0.16, 0.95 + (i * 3 % 5) * 0.02]);
  V.hall = bkCrowd(root, hall, 'ears'); const quay = []; for (let i = 0; i < 18; i++) quay.push([-95 + (i % 6) * 1.9 + ((i / 6) | 0) * 0.5, 0.02, -3 + ((i / 6) | 0) * 3.1 + (i % 2) * 0.7, Math.PI / 2 + ((i * 5) % 7 - 3) * 0.1, 0.95 + (i * 3 % 5) * 0.02]); V.quay = bkCrowd(root, quay, 'ears');
  ZM.truck = bkShip(); root.add(ZM.truck); ZM.truckOff = 0; ZM.truckVis = null; bkShipAt(0, 0);
  return { root, shade: 0.98, animate() {} };
}
// 海燕號:小型渡輪。原點在後甲板中央、碼頭地面的高度,船艏朝 +x
function bkShip() {
  const out = new THREE.Group(), g = new THREE.Group(), hx = 7, white = ckPaint(0xd2d6d2, 0.12, 0.5, 0.7), navy = ckPaint(0x1e3c50, 0.2, 0.5, 0.7), blk = ckBlack(), st = ckSteel(), org = ckPaint(0xc4481e, 0.1, 0.55, 0.6), lit = ckLit(0xffe0a8, 1.5);
  const h = new THREE.Group(); h.position.set(hx, BK_SEA, 0); g.add(h); const H = ckHull(h, { L: 34, B: 8, free: 3.35, draft: 1.4, sheer: 1.1, rake: 2.2, bul: 0.62, hull: ckHullMat(0x1e3c50, 'bk'), stripe: ckHullMat(0xd2d6d2, 'bk'), bottom: 0x5a2420, deck: ckPaint(0x3f5a4c, 0.05, 0.85, 0.8) }), dk = 0.78;
  // 船艙、駕駛台、煙囪、桅杆
  lb(g, 11, 2.7, 6, white, 12, dk + 1.35, 0); lb(g, 11.6, 0.12, 6.8, navy, 12, dk + 2.76, 0); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { ckFace(g, 7.4 + i * 1.5, dk + 1.7, s * 3.02, 1.0, 0.8, s > 0 ? 0 : Math.PI, i % 3 === 1 ? ckGlass('w') : lit); lb(g, 1.14, 0.05, 0.05, blk, 7.4 + i * 1.5, dk + 1.26, s * 3.03); }
  ckFace(g, 6.48, dk + 1.05, 0.9, 0.9, 2.0, -Math.PI / 2, navy); ckFace(g, 6.47, dk + 1.7, -1.2, 1.3, 0.8, -Math.PI / 2, lit);
  ckCabin(g, 14.4, dk + 2.82, 4, 2.3, 4.8, white, navy, { lean: 0.4 }); const rf = dk + 5.2;
  ckCyl(g, 0.75, 0.66, 2.6, 'y', org, 10.2, dk + 4.1, 0, 20); ckCyl(g, 0.68, 0.68, 0.4, 'y', blk, 10.2, dk + 5.5, 0, 20); ckRod(g, [13.6, rf, 0], [13.4, rf + 4, 0], 0.07, white); ckRod(g, [13.5, rf + 2.3, -1.5], [13.5, rf + 2.3, 1.5], 0.04, white); lb(g, 0.18, 0.14, 1.7, white, 13.9, rf + 1.5, 0); for (const y of [1.2, 2.6, 3.9]) lb(g, 0.18, 0.18, 0.18, ckLit(0xfff2d0, 2.2), 13.7, rf + y, 0);
  const y2 = dk + 2.84; ckRailing(g, [[6.4, y2, -3.3], [6.4, y2, 3.3], [12, y2, 3.3]], 0.95, st); ckRailing(g, [[6.4, y2, -3.3], [12, y2, -3.3]], 0.95, st); for (const s of [-1, 1]) { ckRing(g, 9, dk + 1.3, s * 3.12, 0); ckCyl(g, 0.34, 0.34, 1.2, 'x', white, 12.4, dk + 3.2, s * 2.9, 14); lb(g, 0.14, 0.14, 0.14, s > 0 ? ckLit(0x40ff70, 2) : ckLit(0xff4030, 2), 16, rf - 0.6, s * 2.55); }
  // 後甲板:長椅、絞纜機、欄杆 (靠碼頭那側留開口)、跳板
  ckRailing(g, [[-8.6, dk + 0.5, -3.2], [-5, dk + 0.5, -3.7], [6, dk + 0.5, -3.9]], 0.6, st); lb(g, 6, 0.42, 0.44, org, -1, dk + 0.22, -3.1); ckCyl(g, 0.4, 0.4, 1.3, 'z', st, -7.6, dk + 0.5, 0, 16); for (const s of [-0.7, 0.7]) ckCyl(g, 0.55, 0.55, 0.07, 'z', blk, -7.6, dk + 0.5, s, 18);
  for (const s of [-1, 1]) for (const t of [0.16, 0.28, 0.4, 0.52, 0.64]) ckTire(h, H.x(t, 2.4), 2.3, s * (H.half(t) + 0.14), 0, 0.42);
  for (const s of [-1, 1]) { const n = ckFace(h, H.x(0.79, 3), 3.0, s * (H.half(0.79) + 0.05), 4.6, 1.15, s > 0 ? 0 : Math.PI, ckName('海燕號', 'SEESCHWALBE', '', '#f0eadb')); n.rotation.y = s > 0 ? 0.3 : Math.PI - 0.3; n.position.z += s * 0.16; }
  out.add(ckMerge(g)); const ramp = campaignGroup(out, 0, dk + 0.62, 4.05); { const r = lb(ramp, 1.9, 0.09, 2.5, st, 0, -0.32, 1.15); r.rotation.x = 0.32; for (const s of [-0.9, 0.9]) lb(ramp, 0.05, 0.12, 2.5, ckFlat(0xd2a02c, 0.1, 0.6), s, -0.27, 1.15).rotation.x = 0.32; } ramp.visible = false; out.userData.ramp = ramp;
  const L = new THREE.PointLight(0xffdca8, 0, 15, 1.8); L.position.set(1, 4, 0.5); out.add(L); out.userData.L = L;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0xffe2b0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8, fog: false })); sp.position.set(14, rf + 1.4, 0); sp.scale.setScalar(8); out.add(sp); out.userData.sp = sp;
  const P = []; for (let i = 0; i < 9; i++) P.push([7.1 + (i % 4) * 1.15, y2, i < 4 ? 2.7 - (i % 2) * 0.4 : i < 8 ? -2.6 + (i % 2) * 0.4 : 0.6, Math.PI + ((i * 5) % 7 - 3) * 0.2, 0.96]); out.userData.crowd = bkCrowd(out, P, 'calm');
  return out;
}
// 船的位置:u 0 (外海) → 0.35 (引船完成) → 1 (靠好)。s 是被海流推開的偏角
function bkShipAt(u, s) {
  const g = ZM.truck, E = BK_END, e = clamp(u / 0.75, 0, 1), k = sst(0.75, 1, u), [x0, z0] = BK_SEA0; let x = x0 + (92 - x0) * e, z = z0 + (-27 - z0) * e;
  if (s) { const dx = x - BK_LH[0], dz = z - BK_LH[1], a = -s * 0.5, c = Math.cos(a), n = Math.sin(a); x = BK_LH[0] + dx * c + dz * n; z = BK_LH[1] - dx * n + dz * c; }
  g.position.set(x + (E[0] - x) * k, 0, z + (-6.7 - z) * k); g.rotation.set(0, -(1.45 - 0.7 * sst(0.45, 0.75, u) - 0.75 * k), 0);
}
function bkEndTick() {
  const g = ZM.truck, t = game.time; if (!g || !ZM.bk) return; const Z = bkGuide(), run = bkLast(), U = g.userData; let u = 0, s = 0;
  if (Z) { const q = Z.items[0].on / BK_NEED; u = 0.35 * q; s = gdShip(Z); } else if (ZM.stage >= 8) u = 0.35;
  if (run) u = ZM.finEnd ? 0.35 + 0.65 * clamp((t - ZM.finT0) / Math.max(1, ZM.finEnd - ZM.finT0 - 0.5), 0, 1) : 1;
  g.visible = ZM.stage >= 7; bkShipAt(u, s); g.position.y = Math.sin(t * 0.9) * 0.05; U.ramp.visible = run && u >= 1 && !ZM.outro;
  U.L.intensity = run ? 1.6 * sst(0.8, 1, u) : 0; U.sp.material.opacity = 0.85 * (1 - 0.75 * sst(0.7, 1, u));
  if (ZM.outro) { const q = Math.max(0, t - ZM.outro.t0 - 0.7); g.position.x += q * q * 0.62; for (const a of zmSv()) if (a.model) a.model.visible = false; }
  if (run && (u > 0.6 || ZM.outro)) for (let i = 0; i < 2; i++) if (Math.random() < 0.6) { const c = Math.cos(-g.rotation.y), n = Math.sin(-g.rotation.y); PS.soft.spawn(new V3(g.position.x - 10.5 * c + rand(-1, 1), BK_SEA + 0.2, g.position.z - 10.5 * n + rand(-2, 2)), new V3(-c * rand(1, 3), rand(0.2, 0.8), rand(-0.6, 0.6)), [0.7, 0.78, 0.8], rand(0.7, 1.4), 0.6, 2.4, 0.45, 0, 0.6); }
  if (ZM.stage >= 7 && t > (ZM.truckSnd || 0) && nearCam(g.position, 90)) { ZM.truckSnd = t + 0.95; Snd.play('zRotor', { pos: g.position.clone(), vol: 0.8, rate: ZM.outro ? 0.4 : 0.3, range: 50, curve: 1 }); }
  const V = ZM.bk.V; if (run && u >= 1 && !V.horn) { V.horn = 1; Snd.play('bkHorn', { pos: g.position.clone(), vol: 1.1, range: 90, curve: 0.6, rev: 0.4 }); } if (ZM.outro && !V.horn2) { V.horn2 = 1; Snd.play('bkHorn', { vol: 0.9, rev: 0.5 }); }
}

// ---------------------------------------------------------------------
//  引船入港 (謎題 guide):西側控制台把光往左轉、東側往右轉,照住船就會前進
//   items[0].on = 已經照住幾秒;items[1].on = 光束位置 -1~1;items[0].d = 海流的相位
// ---------------------------------------------------------------------
COOP_TRIALS.guide = { n: 2, title: '引船入港', hint: '一人站西側控制台、一人站東側：按 E 把光往左或往右轉。讓光一直照在船上，船就會前進。', tag: ['光往左轉', '光往右轉'] };
CAMPAIGN_TRIALS.guide = COOP_TRIALS.guide; ZM_PUZ.guide = COOP_TRIALS.guide;
const gdShip = Z => 0.66 * Math.sin(game.time * 0.17 + Z.items[0].d) + 0.2 * Math.sin(game.time * 0.41 + Z.items[0].d * 2);
const gdHit = Z => Math.abs(gdShip(Z) - Z.items[1].on) < 0.2;
function gdUse(Z, i, a) {
  const t = game.time; if (t < (a.zCoopT || 0)) return false; a.zCoopT = t + 0.18; Z.items[1].on = clamp(Z.items[1].on + (i ? 0.13 : -0.13), -1, 1);
  const c = Z.items[i]; Snd.play('ammoLoad', { pos: new V3(c.x, c.y + 1, c.z), vol: 0.5, rate: 0.5, range: 12 }); zmPuzSend(); return true;
}
function gdHost(Z, dt) {
  const I = Z.items, t = game.time, hit = gdHit(Z), was = Math.floor(I[0].on * 2); if (!Z.ran) { Z.ran = 1; ZM.hordeT = Math.min(ZM.hordeT, t + 6); ZM.hordeLeft += 4; }
  I[0].on = Math.min(BK_NEED, I[0].on + dt * (hit ? 1 : 0.18)); const sg = Math.floor(I[0].on / 11); if (sg > (Z.sg || 0)) { Z.sg = sg; ZM.hordeT = Math.min(ZM.hordeT, t + 2); ZM.hordeLeft += 4; }
  if (I[0].on >= BK_NEED) { ZM.bk.gt = t; zmPuzDone(); return false; } if (Math.floor(I[0].on * 2) !== was) zmPuzSend(); return true;
}
function gdTick(Z) {
  const t = game.time, dt = Math.min(0.1, Math.max(0, t - (Z.lt == null ? t : Z.lt))); Z.lt = t; if (!NET.client && !gdHost(Z, dt)) return;
  Z.vis = (Z.vis || 0) + (Z.items[1].on - (Z.vis || 0)) * Math.min(1, dt * 7); const hit = gdHit(Z);
  Z.items.forEach((c, i) => { if (!c.lamp) return; c.lamp.color.setHex(hit ? 0x62ffa0 : Math.sin(t * 5) > 0 ? 0xffc04a : 0x9a6a20); const need = gdShip(Z) - Z.items[1].on; if (c.ring) c.ring.visible = !hit && (i ? need > 0 : need < 0); });
}
function gdTop(Z) {
  const s = gdShip(Z), b = Z.items[1].on, hit = gdHit(Z), X = v => (50 + clamp(v, -1, 1) * 46).toFixed(1), p = Math.floor(Z.items[0].on / BK_NEED * 100);
  return `<b style="color:${hit ? '#9fe86a' : '#ffd27a'}">引船入港 ${p}%</b>　${hit ? '照住了，跟著船走' : b < s ? '光要再往右 → 東側控制台' : '光要再往左 ← 西側控制台'}<div style="position:relative;height:12px;width:260px;margin:5px auto 0;background:#0a141acc;border-radius:6px"><i style="position:absolute;left:${X(b - 0.2)}%;right:${(100 - X(b + 0.2)).toFixed(1)}%;top:0;bottom:0;background:${hit ? '#9fe86a99' : '#ffe6a066'};border-radius:6px"></i><i style="position:absolute;left:calc(${X(s)}% - 4px);top:-2px;width:8px;height:16px;background:#fff;border-radius:3px"></i></div>`;
}
// 電腦:補沒有真人的控制台;該往自己這邊轉才按
function gdBot(Z, b) {
  const t = game.time, up = coopUp(), hum = up.filter(a => !a.isBot), bots = up.filter(a => a.isBot), k = bots.indexOf(b), free = Z.items.filter(c => !hum.some(a => coopAt(a, c))); if (k < 0 || k >= free.length) { b.zPuzGoal = null; return false; }
  const need = gdShip(Z) - Z.items[1].on, side = Z.items[need > 0 ? 1 : 0], c = b.zPuzGoal = bots.length === 1 && free.includes(side) && Math.abs(need) > 0.1 ? side : free[k], i = Z.items.indexOf(c);
  if (Math.hypot(b.pos.x - c.x, b.pos.z - c.z) > 1.6) { if (b.curGoal?.pc !== c || b.curGoal.at || (!b.path && t > (b.zPuzRp || 0))) { b.zPuzRp = t + 1.5; b.curGoal = { p: [c.x, c.z], pc: c }; setBotGoal(b, c.x, c.z, c.y); } return true; }
  b.curGoal = { p: [c.x, c.z], pc: c, at: 1 }; b.path = null; if ((i ? need > 0.09 : need < -0.09) && t > (b.zPuzT || 0)) { b.zPuzT = t + 0.55; zmPuzUse(b); } return true;
}

// ---------------------------------------------------------------------
//  主機:歌聲的節奏、入迷、被光照到的感染者
// ---------------------------------------------------------------------
function bkHost(dt) {
  if (!bkOn()) return; const Y = ZM.bk, t = game.time; if (game.state !== 'live' || zmCine() || ZM.outro) return;
  if (ZM.stage >= 1 && !Y.s) Y.s = t + 16; else if (Y.s && t > Y.s + BK_SONG + BK_GAP) { Y.s = t + BK_WARN; ZM.hordeLeft += 2; }
  if (t > (Y.gT || 0)) { Y.gT = t + 0.2; for (const z of actors) if (z.zkind) z.bkG = z.alive && bkGlare(z) ? 1 : 0; }
  // 走上防波堤:前後各一群從兩邊的水裡爬上來
  if (ZM.stage === 5) for (const [i, x] of [[1, 80], [2, 101]]) if ((Y.bw | 0) < i && zmSv().some(s => zmStanding(s) && s.pos.x > x)) { Y.bw = i; if (i === 1) ZM.hordeT = Math.min(ZM.hordeT, t + 0.5); else ZM.hordeLeft += 6 + Math.round(zmScale(zmN()) * 2); ZM.hordeSpot = null; if (i === 1) HUD.hint('水裡有東西 — 牠們從兩邊爬上來了！', 3); }
  const song = bkSong();
  for (const s of zmSv()) {
    if (!s.alive || s.zCaged || s.isBot) { s.bkE = 0; continue; }
    const lit = bkLit(s); s.bkE = clamp((s.bkE || 0) + dt * (lit ? -34 : song ? 11 : -6), 0, 100);
    if (s.bkE >= 100 && !s.downed && song && t > (s.bkEt || 0)) { s.bkEt = t + 1.1; if (s.hp > 12) applyDamage(s, null, 7, 'chest', '海的歌聲', 1, new V3(0, 0, 1)); }
  }
}
function bkAdvance(N, t) {
  if (!bkOn()) return; const k = Math.ceil(zmN() / 4), R = (n, x) => Array.from({ length: n }, () => x);
  if (N.kind === 'relay') zmLoot(N, [...R(k, ['med']), ...R(2 * k, ['ammo'])], 1.5, 4);
  if (N.kind === 'guide') zmLoot(ZM.pts[ZM.pts.length - 1], [...R(2 * k, ['med']), ...R(3 * k, ['ammo']), ['nade', 'he'], ['nade', 'he']], 2, 6);
}
// 往海邊拉 (每台電腦對自己的玩家做):走路可以抵抗,站著不動就會慢慢過去
function bkMove(p, dt) {
  if (!bkSong() || p.isBot || p.downed || p.zmPin || p.zBd || bkLit(p) || game.state !== 'live') return moveActor(p, dt);
  const f = 1.0 + 0.9 * (p.bkE || 0) / 100, x = p.pos.x, z = p.pos.z; let dx = 0, dz = 1; if (x > 122) { dx = x - 138; dz = z - 12; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L; } else if (x > 70) dz = z < 2 ? -1 : 1;
  p.vel.x += dx * f; p.vel.z += dz * f; const ax = p.vel.x, az = p.vel.z; moveActor(p, dt); if (Math.abs(p.vel.x - ax) < 0.01) p.vel.x -= dx * f; if (Math.abs(p.vel.z - az) < 0.01) p.vel.z -= dz * f;
}

// ---------------------------------------------------------------------
//  互動:探照燈
// ---------------------------------------------------------------------
function bkNear(p) { if (!bkOn() || !p.alive || p.downed || p.zmPin) return null; const i = BK_LAMP.findIndex(r => Math.hypot(p.pos.x - r[0], p.pos.z - r[1]) < 2.2); return i >= 0 ? { i } : null; }
function bkUse(p) { if (NET.client) NET.send({ t: 'bku' }); else bkDo(p); }
function bkDo(a) {
  const N = bkNear(a); if (!N) return false; if (bkLampOn(N.i)) return false; const c = Math.ceil(bkCd(N.i)); if (c > 0) { hintA(a, `發電機還在回轉，${c} 秒後可以再點亮`, 1.5); return false; }
  ZM.bk.on[N.i] = game.time; hintA(a, `探照燈亮 ${BK_ON} 秒 — 待在光裡，被照到的感染者會變慢`, 2.4); return true;
}
// 電腦:快唱歌了、旁邊有真人站在暗處,就近的那個去點燈
function bkBot(b) {
  if (!bkOn()) return false; const t = game.time, Y = ZM.bk, G = b.curGoal, drop = () => { if (G && G.bk) { b.curGoal = null; b.path = null; } b.bkL = null; return false; };
  if (!Y.s || t < Y.s - 3 || t > Y.s + BK_SONG - 3 || (G && G.revive) || ZM.puz && b.zPuzGoal || bdReady()) return drop();
  if (b.bkL == null) {
    if (t < (b.bkT || 0)) return false; b.bkT = t + 0.6; const h = zmSv().find(s => !s.isBot && zmStanding(s) && !bkLit(s)); if (!h) return false;
    let bi = -1, bd = 18; BK_LAMP.forEach((r, i) => { const d = Math.hypot(r[0] - h.pos.x, r[1] - h.pos.z); if (d < bd && !bkCd(i) && !zmSv().some(o => o !== b && o.bkL === i)) { bd = d; bi = i; } }); if (bi < 0) return false;
    const D = s => Math.hypot(s.pos.x - BK_LAMP[bi][0], s.pos.z - BK_LAMP[bi][1]); if (D(b) > 24 || zmSv().some(o => o.isBot && zmStanding(o) && D(o) < D(b))) return false; b.bkL = bi;
  }
  const L = BK_LAMP[b.bkL]; if (bkCd(b.bkL)) return drop(); if (Math.hypot(b.pos.x - L[0], b.pos.z - L[1]) < 2) { bkDo(b); return drop(); }
  if (!G || !G.bk || (!b.path && t > (b.bkRe || 0))) { b.bkRe = t + 1; const n = nearestNode(L[0], L[1], b.pos.y) || { x: L[0], z: L[1] }; b.curGoal = { p: [n.x, n.z], bk: 1, zxRun: 1 }; setBotGoal(b, n.x, n.z); } return true;
}

// ---------------------------------------------------------------------
//  每一格 (主機 + 客人):畫面與聲音
// ---------------------------------------------------------------------
function bkVis(dt) {
  if (!bkOn()) return; const Y = ZM.bk, V = Y.V, t = game.time, cp = camera.position, song = bkSong(), cine = zmCine(); V.quay.visible = cine;
  // 歌聲:三段長音疊在一起,越靠海越清楚
  if (song && t < Y.s + BK_SONG - 3 && t > V.st) { V.st = t + 4.2; Snd.play('bkSong', { vol: bkIndoor(cp.x, cp.z) ? 0.45 : 0.95, rate: rand(0.97, 1.03), rev: 0.7 }); }
  if (Y.s && V.seen !== Y.s && t > Y.s - BK_WARN) { V.seen = Y.s; if (t < Y.s + 2) { HUD.hint('海要唱歌了 — 快到燈下，或就近點亮探照燈！', 3.4); Snd.play('zFar', { vol: 0.5, rev: 0.8, rate: 0.6 }); } }
  // 外海:偶爾有三個光點從海面升起來,沒有人提到它 (彩蛋)
  { if (!V.ufo) { V.ufo = campaignGroup(V.root); V.ufoL = [[0, 5], [-6, -5], [6, -5]].map(([x, y]) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0xc8f0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); o.position.set(x, y, 0); o.scale.setScalar(7); V.ufo.add(o); return o; }); }
    const u = (t % 83) / 11, o = ZM.stage >= 1 && u < 1 ? Math.sin(u * Math.PI) : 0; V.ufo.visible = o > 0.01; if (o) { V.ufo.position.set(cp.x + 90, 4 + u * u * 120, 260); V.ufo.rotation.z = u * 0.7; V.ufoL.forEach(l => { l.material.opacity = 0.75 * o; }); } }
  V.fog += ((song ? 1 : 0) - V.fog) * Math.min(1, dt * 0.7); if (CUR_THEME) scene.fog.density = CUR_THEME.fogD * (1 + 0.6 * V.fog) * (ZM.outro ? 0.7 : 1);
  if (song && cp.x < 64 && Math.random() < dt * 9) PS.soft.spawn(new V3(cp.x + rand(-22, 22), 0.4, 12.5), new V3(rand(-0.3, 0.3), 0.05, rand(-2.2, -1)), [0.5, 0.6, 0.66], rand(4, 6), 2, 6, 0.16, 0, 0.1);
  // 探照燈:三盞共用的點光源給最近的亮燈
  const on = []; V.lamps.forEach((R, i) => {
    const o = bkLampOn(i), cd = bkCd(i) > 0, left = Y.on[i] + BK_ON - t, fl = o ? (left < 2.5 ? (Math.sin(t * 31 + i) > -0.2 ? 0.8 : 0.25) : Math.min(1, (t - Y.on[i]) * 4)) : 0;
    R.c.visible = R.f.visible = o; if (o) { R.c.material.opacity = 0.17 * fl; R.f.material.opacity = 0.42 * fl; R.lm.color.setHex(0xfff2d0); on.push([Math.hypot(cp.x - R.p.x, cp.z - R.p.z), R.p, fl]); } else R.lm.color.setHex(0x3a3c38);
    R.s.material.opacity = o ? 0 : cd ? 0.05 : 0.34 + 0.12 * Math.sin(t * 2.6 + i); if (o && R.was !== Y.on[i]) { R.was = Y.on[i]; if (t < Y.on[i] + 1) Snd.play('bkLamp', { pos: R.p.clone(), vol: 1, range: 24 }); }
  });
  on.sort((a, b) => a[0] - b[0]); V.pl.forEach((l, i) => { const q = on[i]; l.intensity = q ? 3.1 * q[2] : 0; if (q) l.position.copy(q[1]); });
  // 燈塔
  const a = bkBeam(), lit = a != null; V.beam.visible = lit; V.glow.material.opacity = lit ? 0.75 : 0; V.spot.intensity = lit ? 3.4 : 0; if (lit) { V.beam.rotation.y = a; V.beam.rotation.x = bkGuide() ? 0.115 : 0.06; const cd = Math.abs(angDiff(Math.atan2(cp.x - BK_LH[0], cp.z - BK_LH[1]), a)); V.beam.children[0].material.opacity = 0.3 * (0.2 + 0.8 * sst(0.06, 0.3, cd)); const d = bkGuide() ? 110 : 42; V.spot.target.position.set(BK_LH[0] + Math.sin(a) * d, 0, BK_LH[1] + Math.cos(a) * d); }
  // 從水裡爬上來的
  for (const z of actors) if (z.bkUp && z.model) { const k = (t - z.bkUp) / 0.9; if (k >= 1 || !z.alive) z.bkUp = 0; else if (k > 0) { z.model.position.y = z.pos.y - 1.9 * (1 - k) * (1 - k); } }
  bkBar(song); const p = player, el = zmEl('bkTide', 'position:fixed;inset:0;z-index:4;pointer-events:none;opacity:0;transition:opacity .35s;background:radial-gradient(ellipse at center,rgba(10,40,50,0) 34%,rgba(18,70,82,.55) 76%,rgba(6,26,34,.96) 100%)');
  el.style.opacity = p && p.alive && inGame() && !cine && !ZM.outro ? clamp((p.bkE || 0) / 100, 0, 1) * 0.95 : 0;
}
function bkBar(song) {
  const el = zmEl('bkBar', 'position:fixed;left:28px;bottom:94px;z-index:6;pointer-events:none;width:220px;font:600 12px/1.5 system-ui,sans-serif;color:#dfe8ea;text-shadow:0 1px 3px #000');
  const p = player, Y = ZM.bk, show = p && Y.s && inGame() && !zmCine() && !ZM.outro && game.state === 'live'; el.style.display = show ? 'block' : 'none'; if (!show) return;
  if (!el.firstChild) el.innerHTML = '<div></div><div style="height:5px;background:#0009;border-radius:3px;overflow:hidden;margin-top:3px"><i style="display:block;height:100%;width:0"></i></div>';
  const t = game.time, e = Math.round(p.bkE || 0), lit = bkLit(p), nx = Math.ceil(t < Y.s ? Y.s - t : Y.s + BK_SONG + BK_GAP + BK_WARN - t);
  const s = song ? (lit ? `<span style="color:#ffe0a0">海在唱歌 ${Math.ceil(Y.s + BK_SONG - t)} 秒 · 你在光裡</span>` : '<span style="color:#ff8a6a">海在唱歌 · 快到燈下！</span>') : (nx <= BK_WARN ? '<span style="color:#ffc26a">海要唱歌了</span>' : `下次歌聲 ${Math.max(0, nx)} 秒`) + (lit ? ' · 在光裡' : '');
  if (el._s !== s) { el._s = s; el.firstChild.innerHTML = s; } const b = el.lastChild.firstChild; b.style.width = e + '%'; b.style.background = e >= 70 ? '#ff5a3a' : '#5ac0c8';
}

// ---------------------------------------------------------------------
//  HUD、連線、任務物件
// ---------------------------------------------------------------------
function bkHudBits(p, bits) {
  if (!bkOn()) return; const N = bkNear(p); if (!N || bkLampOn(N.i)) return; const c = Math.ceil(bkCd(N.i));
  bits.push(c > 0 ? `探照燈 ${c} 秒後可以再點亮` : '<b style="color:#ffd27a">按 E 點亮探照燈</b>');
}
const bkNet = () => { const Y = ZM.bk; return Y ? [r2n(Y.s), Y.on.map(r => r ? r2n(r) : 0), zmSv().filter(a => a.bkE > 0).map(a => [a.nid, Math.round(a.bkE)])] : 0; };
function bkFromNet(X) { const Y = ZM.bk; if (!X || !Y) return; Y.s = X[0]; Y.on = X[1]; for (const a of zmSv()) a.bkE = 0; for (const [i, e] of X[2]) if (actors[i]) actors[i].bkE = e; }
function bkNetIn(a, d) { if (d.t !== 'bku') return false; bkDo(a); return true; }
function bkNetEv(d) { if (d.t !== 'bkc') return false; const z = actors[d.i]; if (z && ZM.bk) bkClimbFx(z); return true; }
function bkActProp(P) {
  if (P.kind !== 'truck') return false;   // 放跳板的絞盤
  const M = zmMats(), g = new THREE.Group(); g.position.set(P.ox, topGround(P.ox, P.oz), P.oz); g.rotation.y = Math.PI; const yel = ckPaint(0xb8862a, 0.3, 0.55, 0.7), blk = ckBlack(), st = ckSteel();
  lb(g, 1.0, 0.12, 0.7, blk, 0, 0.06, 0); for (const s of [-0.38, 0.38]) lb(g, 0.1, 0.8, 0.44, yel, s, 0.5, 0); ckCyl(g, 0.2, 0.2, 0.66, 'x', st, 0, 0.62, 0, 16); for (let i = 0; i < 6; i++) ckCyl(g, 0.23, 0.23, 0.05, 'x', blk, -0.25 + i * 0.1, 0.62, 0, 16); ckRod(g, [0.44, 0.62, 0], [0.62, 0.62, 0], 0.03, st); ckRod(g, [0.62, 0.62, 0], [0.62, 1.02, 0], 0.026, st); ckRod(g, [0.62, 1.02, 0], [0.84, 1.02, 0], 0.03, blk);
  P.hot = lb(g, 0.1, 0.1, 0.03, M.sirenM, -0.38, 0.98, 0.2); zmAddMesh(g); P.prop = g; return true;
}
