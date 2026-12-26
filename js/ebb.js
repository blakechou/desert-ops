'use strict';
// ======================================================================
//  第十六章的機制:回頭浪、爛泥、攜帶樣體、祭石與祭壇、埋在泥裡的感染者、漲潮與海燕號 (結尾)
//   回頭浪:鐘聲響 11 秒後,浪從東邊掃到西邊;站在低處會被沖走、一直受傷,沒爬上去的感染者會死
//   爛泥:走起來慢,木棧道和礁石上不會
//   樣體:從頭到祭壇都要有人背著,背著也能攻擊,但感染者會追他;倒下就掉出來,由別人撿。放下來 14 秒內,附近的一般感染者會圍過去發呆
//   ZM.tc = { w 鐘聲開始的時間, bu[] 埋伏點 (1 = 還埋著), sp 樣體 { c 背著的人 nid 或 -1, x, y, z, t 放下的時間, lu 誘餌到什麼時候 }, dn 歸還的時間, V 畫面 }
// ======================================================================
const TC_BELL = 11, TC_SPD = 38, TC_H1 = 1.55, TC_LEN = TC_BELL + 350 / TC_SPD + 8.6, TC_LURE = 14, TC_LCD = 14, TC_LR = 22, TC_SHIP = [-144, 50], TC_TIDE = 1.35, TC_WOUND = [55, 3, 80.6];
const tcOn = () => game.mode === 'zm' && CUR_MAP === 'tuichao' && !!ZM.tc;
const tcLast = () => ZM.stage >= ZM.pts.length - 1;
// 浪頭到這裡之後過了幾秒 (負的 = 還沒到)
const tcTau = x => ZM.tc && ZM.tc.w ? game.time - ZM.tc.w - TC_BELL - (175 - x) / TC_SPD : -99;
const tcWaveH = tau => tau <= 0 ? 0 : TC_H1 * sst(0, 0.9, tau) * (1 - sst(4.2, 8.4, tau));
const tcTide = () => { if (!ZM.tc || !tcLast()) return 0; const t = game.time; let h = ZM.finEnd ? TC_TIDE * sst(0.1, 1, (t - ZM.finT0) / Math.max(1, ZM.finEnd - ZM.finT0)) : TC_TIDE; if (ZM.outro) { const q = t - ZM.outro.t0; h = q < 3.3 ? 0.3 + 0.2 * q : h + 3 * sst(0.5, 6.5, q); } return h; };
const tcWater = x => Math.max(tcWaveH(tcTau(x)), tcTide());
const tcMudAt = (x, z) => TC_MUD.some(m => ((x - m[0]) / m[2]) ** 2 + ((z - m[1]) / m[3]) ** 2 < 1) && !TC_PLANK.some(p => tcIn(p, x, z, 0.35));
const tcWade = a => clamp((tcWater(a.pos.x) - a.pos.y) / 1.2, 0, 1);
const tcSpd = a => !tcOn() || a.zBd ? 1 : (a.pos.y < 0.2 && tcMudAt(a.pos.x, a.pos.z) ? 0.58 : 1) * (1 - 0.38 * tcWade(a)) * (tcHeld(a) ? 0.95 : 1);
const tcSlow = z => tcOn() ? z.tcS || 1 : 1;                 // 主機每 0.25 秒更新
const tcHeld = a => !!(ZM.tc && ZM.tc.sp && ZM.tc.sp.c === a.nid);
// 會把人沖走的水流 (往西)
const tcPush = a => { const tau = tcTau(a.pos.x), d = tcWaveH(tau) - a.pos.y; return tau > 0 && tau < 5.5 && d > 0.5 ? clamp((d - 0.4) / 0.8, 0, 1) * (1 - sst(3.6, 5.5, tau)) : 0; };
function tcMoveMod(a, dt) { if (!tcOn() || a === player || a.zBd || a.downed) return; const k = tcPush(a); if (k) a.vel.x -= 34 * k * dt; }
function tcMove(p, dt) {
  const k = p.zBd || p.zmPin || game.state !== 'live' ? 0 : tcPush(p); if (!k) return moveActor(p, dt);
  const f = 5.2 * k; p.vel.x -= f; const ax = p.vel.x; moveActor(p, dt); if (Math.abs(p.vel.x - ax) < 0.01) p.vel.x += f;
}
// 安全的高處 (已經走得到的)
const TC_SAFE = TC_HIGH.map(h => h.slice(0, 4)).concat([[138, -18.6, 141, 24.6], [8, -73.4, 36, -66.6]]);
function tcHigh(x, z, from = 0) {
  let b = null, bd = 1e9; for (const r of TC_SAFE) { const cx = (r[0] + r[2]) / 2, cz = (r[1] + r[3]) / 2; if (tcNeed(cx, cz) > ZM.stage + from) continue; const px = clamp(x, r[0] + 1, r[2] - 1), pz = clamp(z, r[1] + 1, r[3] - 1), d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; b = { r, x: px, z: pz, d }; } } return b;
}
const tcSafe = a => a.pos.y > TC_H1 - 0.5;

SFX.tcRoar = [1, sr => { const o = sN(sr, 7, { type: 'lp', f0: 120, f1: 520, attack: 2.6, hold: 1.8, decay: 2.4 }); DSP.mix(o, sN(sr, 6.6, { type: 'bp', f0: 700, f1: 1500, q: 0.4, attack: 2.8, hold: 1.4, decay: 2.2 }), 0, 0.5); return DSP.fade(DSP.norm(o, 0.9), sr, 1); }];
SFX.tcMudPop = [2, sr => { const o = DSP.arr(sr, 0.9); DSP.mix(o, sGR(sr, 0.8, { count: 16, glen: 0.07, f0: 130, f1: 340, spread: 0.6 }), 0, 1); return DSP.fade(DSP.norm(o, 0.7), sr, 0.2); }];

function tcClear() {
  const Y = ZM.tc; if (Y && Y.pen && NAV.pen === Y.pen) { NAV.pen = null; NAV.penFor = null; }
  for (const a of actors) { a.tcS = 1; a.tcUp = 0; a.tcG = 0; a.tcL = 0; a.tcHi = null; } const e = $('tcBar'); if (e) e.style.display = 'none'; ZM.tc = null;
}
function tcSpawnBlock(n) {
  const s = ZM.stage | 0, x = n.x, z = n.z, q = tcNeed(x, z); if (s < q) return true; if (tcIn(TC_I, x, z, 1) && z < 2 && s >= 9) return true;
  if (s >= 11) return z < 24 || x > 90; if (s >= 8) return x < 14 || z < -30; if (s >= 6) return x < 40; if (s >= 3) return x < -90; return z > 40 && s > 0;
}
// 埋伏點:固定亂數,每台電腦算出來都一樣
function tcBurySpots() {
  const R = ckRnd(77), out = [], Z = [TC_B, TC_C, TC_D, TC_E, TC_G, TC_H, TC_J, TC_K, TC_L], W = [8, 8, 4, 6, 4, 9, 9, 7, 9];
  Z.forEach((r, i) => { let n = 0; for (let k = 0; k < 200 && n < W[i]; k++) { const x = r[0] + 3 + R() * (r[2] - r[0] - 6), z = r[1] + 3 + R() * (r[3] - r[1] - 6); if (TC_PLANK.some(p => tcIn(p, x, z, 1)) || TC_HIGH.some(h => tcIn(h, x, z, 4)) || out.some(o => Math.hypot(o[0] - x, o[1] - z) < 7) || ZM.pts.some(P => Math.hypot(P.x - x, P.z - z) < 7) || !boxFree(x, z, 1, 0.1, 1.8)) continue; out.push([x, z]); n++; } });
  return out;
}

// ---------------------------------------------------------------------
//  場景:擱淺的它、海水、海燕號、標本、埋伏的泥包
// ---------------------------------------------------------------------
// 身體沿著 +x (頭在 -x),躺在岸邊;原點在身體中央的地面
function tcBeast() {
  const g = new THREE.Group(), N = 64, S = 30, L = 128, P = [], I = [], U = [], K = [], prof = u => 11 * Math.pow(Math.min(1, u / 0.1), 0.55) * (u < 0.24 ? 1 : 1 - Math.pow((u - 0.24) / 0.76, 1.3) * 0.95);
  const skin = rfPaint('tcSkin', 1024, 512, c => {
    c.fillStyle = '#3c4a4c'; c.fillRect(0, 0, 1024, 512); for (let i = 0; i < 1400; i++) { c.fillStyle = ['#2a363880', '#5a6a6660', '#46565290', '#7a867a30'][i & 3]; c.beginPath(); c.ellipse(srand() * 1024, srand() * 512, 6 + srand() * 44, 3 + srand() * 12, srand() * 0.8 - 0.4, 0, TAU); c.fill(); }
    for (let i = 0; i < 90; i++) { c.strokeStyle = i % 2 ? '#1a2426a0' : '#8a988c40'; c.lineWidth = 1 + srand() * 4; let x = srand() * 1024, y = srand() * 512; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += 20 + srand() * 40; y += srand() * 26 - 13; c.lineTo(x, y); } c.stroke(); } for (let i = 0; i < 340; i++) { const x = srand() * 1024, y = srand() * 512, r = 0.8 + srand() * srand() * 4; c.fillStyle = '#a09a8490'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.fillStyle = '#2a2a24'; c.beginPath(); c.arc(x, y, r * 0.4, 0, TAU); c.fill(); }
  }, false, { roughness: 0.32, envMapIntensity: 1.1 });
  for (let i = 0; i <= N; i++) for (let j = 0; j <= S; j++) { const u = i / N, a = j / S * TAU, wr = 1 + 0.035 * Math.sin(i * 1.9) * Math.max(0, Math.sin(a)) + 0.03 * Math.sin(a * 7 + i * 0.4), r = prof(u) * wr; P.push(L * (u - 0.3), Math.max(-1.5, 3.4 + Math.sin(a) * r * 0.74), Math.cos(a) * r); U.push(u * 5, j / S * 2); const h = 0.45 + 0.55 * clamp(0.5 + 0.6 * Math.sin(a), 0, 1); K.push(h, h, h); if (i < N && j < S) { const p = i * (S + 1) + j, q = p + S + 1; I.push(p, p + 1, q, p + 1, q + 1, q); } }
  const G0 = new THREE.BufferGeometry(); G0.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G0.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G0.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); G0.setIndex(I); G0.computeVertexNormals(); skin.vertexColors = true; skin.side = THREE.DoubleSide; const b = new THREE.Mesh(G0, skin); b.castShadow = b.receiveShadow = true; b.frustumCulled = false; g.add(b); g.userData.lid = Object.assign(skin.clone(), { vertexColors: false, roughness: 0.55 }); g.userData.lid.color.setHex(0xb8c0bc);
  // 鰭、背脊、嘴
  for (const [x, z, s] of [[-14, -10.6, 1], [26, -8.8, 0.7]]) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(3, 7, 13, 11); sh.quadraticCurveTo(12, 5, 7, 0); sh.closePath(); const f = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.2, bevelSegments: 2 }), std({ color: 0x35454a, roughness: 0.4 })); f.scale.setScalar(s); f.rotation.set(-1.42, 0, 0); f.position.set(x, 0.9, z); f.castShadow = true; g.add(f); }
  { const sp = new THREE.Group(), m = std({ color: 0x4e5f60, roughness: 0.5 }); for (let i = 0; i < 26; i++) { const u = 0.2 + i * 0.028, c = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.2 + 1.6 * Math.sin(i / 25 * Math.PI), 5), m); c.scale.z = 0.35; c.position.set(L * (u - 0.3), 3.4 + prof(u) * 0.74 + 0.5, 0); c.rotation.z = -0.5; sp.add(c); } g.add(ckMerge(sp)); }
  // 一排發光點
  { const n = 130, q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = 0.12 + 0.8 * (i / n), a = Math.PI - 0.5 - 0.14 * Math.sin(i * 0.6), r = prof(u) * 1.03; q.set([L * (u - 0.3), 3.4 + Math.sin(a) * r * 0.74, Math.cos(a) * r], i * 3); } const G1 = new THREE.BufferGeometry(); G1.setAttribute('position', new THREE.BufferAttribute(q, 3)); const p = new THREE.Points(G1, new THREE.PointsMaterial({ map: ydGlow(), color: 0x58f0d8, size: 2, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); p.frustumCulled = false; g.add(p); g.userData.dots = p; }
  return g;
}
function tcJar() {   // 樣體罐:玻璃筒、金屬蓋、裡面一塊會發光的組織
  const g = new THREE.Group(), st = ckSteel(), k = new THREE.Group(); ckCyl(k, 0.2, 0.22, 0.09, 'y', st, 0, 0.045, 0, 20); ckCyl(k, 0.21, 0.2, 0.09, 'y', st, 0, 0.6, 0, 20); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; ckRod(k, [Math.cos(a) * 0.195, 0.06, Math.sin(a) * 0.195], [Math.cos(a) * 0.195, 0.6, Math.sin(a) * 0.195], 0.012, st); } const h = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 6, 14, Math.PI), st); h.position.y = 0.64; k.add(h); g.add(ckMerge(k));
  const fl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 22, 16), std({ color: 0x2f8a80, emissive: 0x2ad8c0, emissiveIntensity: 0.9, roughness: 0.3 })); { const P = fl.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), q = 1 + 0.22 * Math.sin(x * 30) * Math.cos(y * 26 + z * 18); P.setXYZ(i, x * q, y * q * 1.4, z * q); } fl.geometry.computeVertexNormals(); } fl.position.y = 0.33; g.add(fl);
  const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.5, 20, 1, true), std({ color: 0x9fe8dc, transparent: true, opacity: 0.24, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide })); gl.position.y = 0.33; g.add(gl); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0x58f0d8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 })); s.position.y = 0.33; s.scale.setScalar(1.3); g.add(s); g.userData = { fl, s }; return g;
}
// 祭石:圓形刻石,三塊拼起來是一隻眼睛 (i = 0 左、1 中、2 右,從祭壇前面看過去)
function tcStone(i) {
  const g = new THREE.Group(), R = 0.98, m = rfPaint('tcEyeSt' + i, 384, 384, c => {
    c.fillStyle = '#a98c60'; c.fillRect(0, 0, 384, 384); for (let k = 0; k < 1500; k++) { c.fillStyle = k % 2 ? '#c8ac7c40' : '#5c462840'; c.fillRect(srand() * 384, srand() * 384, 2 + srand() * 6, 2 + srand() * 4); }
    c.strokeStyle = '#4c381e'; c.lineWidth = 12; c.beginPath(); c.arc(192, 192, 180, 0, TAU); c.stroke(); const X = -i * 384, eye = () => { c.beginPath(); c.moveTo(X + 60, 192); c.bezierCurveTo(X + 330, -40, X + 822, -40, X + 1092, 192); c.bezierCurveTo(X + 822, 424, X + 330, 424, X + 60, 192); };
    c.save(); c.beginPath(); c.arc(192, 192, 174, 0, TAU); c.clip(); eye(); c.fillStyle = '#d8c090'; c.fill(); c.strokeStyle = '#3e2c14'; c.lineWidth = 22; c.stroke(); c.lineWidth = 8; for (let k = -6; k <= 6; k++) { c.beginPath(); c.moveTo(X + 576 + k * 84, 192 - 188 + Math.abs(k) * 13); c.lineTo(X + 576 + k * 92, 192 - 240 + Math.abs(k) * 13); c.stroke(); }
    if (i === 1) { c.fillStyle = '#2f8f84'; c.beginPath(); c.arc(192, 192, 122, 0, TAU); c.fill(); c.strokeStyle = '#d8a850'; c.lineWidth = 7; for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; c.beginPath(); c.moveTo(192 + Math.cos(a) * 56, 192 + Math.sin(a) * 56); c.lineTo(192 + Math.cos(a) * 112, 192 + Math.sin(a) * 112); c.stroke(); } c.fillStyle = '#120c06'; c.beginPath(); c.ellipse(192, 192, 26, 96, 0, 0, TAU); c.fill(); }
    c.fillStyle = '#7a2a16'; c.beginPath(); c.moveTo(192, 24); c.lineTo(162, 62); c.lineTo(222, 62); c.fill();   // 紅色三角形朝上 = 正的
    c.restore();
  }, false, { roughness: 0.75 });
  const e = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.22, 44), (ancMats(), MATS.ancStone)); e.rotation.x = Math.PI / 2; e.castShadow = true; g.add(e); const f = new THREE.Mesh(new THREE.CircleGeometry(R * 0.985, 44), m); f.position.z = 0.115; g.add(f); return g;
}
function tuichaoScene() {
  const root = campaignGroup(scene); zmMats();
  for (const o of scene.children) if (o.isMesh && o.renderOrder === -2 && !o.userData.tcGround && o.geometry && o.geometry.type === 'PlaneGeometry') o.visible = false;   // 全域地面會和海床疊在一起
  const Y = ZM.tc = { w: 0, nw: 0, bu: [], sp: null, dn: 0, lcd: 0 }, V = Y.V = { root, snd: 0 }; V.spots = tcBurySpots(); Y.bu = V.spots.map(() => 1);
  if (!NET.client) { Y.pen = NAV.pen = new Float32Array(NAV.nodes.length); NAV.penFor = NAV.nodes; NAV.nodes.forEach((n, i) => { if (tcMudAt(n.x, n.z)) NAV.pen[i] = 2.5; }); }
  // 海水:一整片網格,高度跟著浪與潮水變
  { const NX = 150, NZ = 14, X0 = -260, X1 = 260, Z0 = -170, Z1 = 170, n = (NX + 1) * (NZ + 1), P = new Float32Array(n * 3), C = new Float32Array(n * 3).map((_, i) => [0.035, 0.085, 0.095][i % 3]), I = []; for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const k = j * (NX + 1) + i; P.set([ckL(X0, X1, i / NX), 0, ckL(Z0, Z1, j / NZ)], k * 3); if (i < NX && j < NZ) I.push(k, k + NX + 1, k + 1, k + 1, k + NX + 1, k + NX + 2); }
    const G0 = new THREE.BufferGeometry(); G0.setAttribute('position', new THREE.BufferAttribute(P, 3)); G0.setAttribute('color', new THREE.BufferAttribute(C, 3)); G0.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); G0.setIndex(I); const m = LOOK.water(0xffffff); m.vertexColors = true; m.transparent = true; m.opacity = 0.93; m.side = THREE.DoubleSide; V.sea = new THREE.Mesh(G0, m); V.sea.frustumCulled = false; V.sea.visible = false; root.add(V.sea); }
  // 回頭浪:網格跟著浪頭走,浪頭附近最密
  { const X = V.wx = []; for (let d = -2.4; d < 460; d += d < 3 ? 0.4 : d < 14 ? 1 : d < 50 ? 3.5 : 24) X.push(d); const Z = V.wz = []; for (let z = -170; z <= 170; z += 2.2) Z.push(z); const NX = X.length, NZ = Z.length, n = NX * NZ, I = []; for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const k = j * NX + i; I.push(k, k + NX, k + 1, k + 1, k + NX, k + NX + 1); }
    const foam = rfPaint('tcFoam', 512, 512, c => { c.fillStyle = '#6c7674'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 1500; i++) { const x = srand() * 512, y = srand() * 512, r = 4 + srand() * 26; c.fillStyle = i % 3 ? '#ffffff16' : '#2c363624'; c.beginPath(); c.ellipse(x, y, r, r * (0.2 + srand() * 0.4), 1.2 + srand() * 0.7, 0, TAU); c.fill(); if (i % 4 === 0) { c.strokeStyle = '#ffffff40'; c.lineWidth = 1 + srand() * 2; c.stroke(); } } for (let i = 0; i < 2600; i++) { c.fillStyle = '#ffffff48'; c.beginPath(); c.arc(srand() * 512, srand() * 512, 0.5 + srand() * 1.3, 0, TAU); c.fill(); } }, false, { roughness: 0.5, side: THREE.DoubleSide, vertexColors: true }); if (location.protocol !== 'file:' && !foam.normalMap) PH.loadSet('brown_mud_02').then(ok => { if (ok) { foam.normalMap = PH.t('brown_mud_02', 'nor'); foam.normalScale.set(0.55, 0.55); foam.needsUpdate = true; } }); { const old = foam.onBeforeCompile; foam.onBeforeCompile = (s, r) => { if (old) old.call(foam, s, r); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.75 * smoothstep(0.2, 0.75, vColor.r);'); }; foam.customProgramCacheKey = () => 'tcFoam'; }   // 逆光的泡沫也要是白的
    const g = new THREE.BufferGeometry(); for (const [k, q] of [['position', 3], ['color', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * q), q)); g.setIndex(I); V.wv = new THREE.Mesh(g, foam); V.wv.frustumCulled = false; V.wv.receiveShadow = true; V.wv.visible = false; root.add(V.wv); }
  // 它
  const B = V.beast = tcBeast(); B.position.set(71, 0, 91); root.add(B);
  { const e = V.eye = campaignGroup(root, 47, 5.4, 80.3); const eyeM = MATS.dqEye || rfPaint('tcEye', 512, 512, c => { const f = c.createRadialGradient(256, 256, 20, 256, 256, 250); f.addColorStop(0, '#0a0502'); f.addColorStop(0.2, '#140a04'); f.addColorStop(0.24, '#ffd27a'); f.addColorStop(0.55, '#c8641c'); f.addColorStop(0.84, '#3a1c10'); f.addColorStop(1, '#060a0a'); c.fillStyle = f; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 240; i++) { const a = i / 240 * TAU; c.strokeStyle = i % 3 ? '#5a240a70' : '#ffe0a050'; c.lineWidth = 2; c.beginPath(); c.moveTo(256 + Math.cos(a) * 62, 256 + Math.sin(a) * 62); c.lineTo(256 + Math.cos(a) * (150 + (i * 37 % 60)), 256 + Math.sin(a) * (150 + (i * 37 % 60))); c.stroke(); } c.fillStyle = '#050302'; c.beginPath(); c.ellipse(256, 256, 26, 108, 0, 0, TAU); c.fill(); }, true);
    const lidM = B.userData.lid, rim = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.62, 12, 40), lidM); rim.scale.set(1.12, 0.92, 1); e.add(rim); V.ball = new THREE.Group(); const ball = new THREE.Mesh(new THREE.SphereGeometry(2.75, 40, 28), std({ color: 0x1a120c, roughness: 0.06, envMapIntensity: 1.4 })); ball.scale.z = 0.5; V.ball.add(ball); const ir = new THREE.Mesh(new THREE.SphereGeometry(2.78, 40, 24, 0, TAU, 0, 0.86), eyeM); { const q = ir.geometry.attributes, p = q.position; for (let i = 0; i < p.count; i++) q.uv.setXY(i, 0.5 + p.getX(i) / 4.3, 0.5 - p.getZ(i) / 4.3); } ir.rotation.x = -Math.PI / 2; const irg = new THREE.Group(); irg.scale.z = 0.52; irg.add(ir); V.ball.add(irg); e.add(V.ball); V.iris = irg;
    V.lids = [1, -1].map(s => { const l = new THREE.Mesh(new THREE.SphereGeometry(3.02, 32, 16, 0, TAU, 0, Math.PI / 2), lidM); l.scale.z = 0.56; const h = campaignGroup(e); h.add(l); l.rotation.x = s > 0 ? 0 : Math.PI; h.userData.s = s; return h; }); }
  // 被切走的傷口
  { const w = V.wound = campaignGroup(root, ...TC_WOUND); const m = new THREE.Mesh(new THREE.CircleGeometry(1.5, 28), std({ color: 0x5a1f28, roughness: 0.25, emissive: 0x2a0810, emissiveIntensity: 0.6, side: THREE.DoubleSide })); m.scale.set(1.2, 0.75, 1); m.rotation.y = Math.PI; w.add(m); const r = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.2, 8, 28), std({ color: 0x7a4a48, roughness: 0.4 })); r.scale.set(1.2, 0.75, 1); w.add(r); const s = V.wg = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0x58f0d8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.35, fog: false })); s.position.z = -0.6; s.scale.setScalar(5); w.add(s); V.wm = m; }
  // 樣體
  V.jar = tcJar(); V.jar.visible = false; root.add(V.jar); V.jl = new THREE.PointLight(0x58f0d8, 0, 9, 1.8); root.add(V.jl); V.ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.72, 40), new THREE.MeshBasicMaterial({ color: 0x58f0d8, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide })); V.ring.rotation.x = -Math.PI / 2; V.ring.visible = false; root.add(V.ring);
  // 祭壇上的三塊刻石 (湊齊之後才裝上去)、放在中央的樣體
  V.al = AL_AT.map(([x, z], i) => { const g = campaignGroup(root, x, 1.85, z + 1.74), k = tcStone(i); g.rotation.y = Math.PI; g.add(k); g.visible = false; g.userData = { k, a: 0 }; return g; });
  V.aj = tcJar(); V.aj.position.set(50, 1.26, 76.6); V.aj.visible = false; root.add(V.aj);
  // 泥包
  { const g = new THREE.SphereGeometry(0.85, 16, 7, 0, TAU, 0, Math.PI / 2); const m = V.dome = new THREE.InstancedMesh(g, MATS.tcDome || (MATS.tcDome = std({ color: 0x3a3022, roughness: 0.42 })), V.spots.length); if (location.protocol !== 'file:') PH.loadSet('brown_mud_02').then(ok => { if (ok) { MATS.tcDome.normalMap = PH.t('brown_mud_02', 'nor'); MATS.tcDome.needsUpdate = true; } }); m.frustumCulled = false; m.receiveShadow = true; root.add(m); V.dk = ''; tcDomes(); }
  // 高處的指引
  { const g = V.mark = campaignGroup(root), m = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85, depthTest: false, fog: false }); const c = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 4), m); c.rotation.x = Math.PI; c.renderOrder = 9; g.add(c); g.visible = false; }
  // 大道的燈光、海燕號
  MATS.tcBulb && MATS.tcBulb.color.setHex(0x2a2620); V.sl = [[-40, -61.4], [-14, -46.6], [-58, -61.4]].map(([x, z]) => { const l = new THREE.PointLight(0xffc880, 0, 22, 1.8); l.position.set(x, 4, z); root.add(l); return l; });
  const S = ZM.truck = bkShip(); root.add(S); ZM.truckOff = 0; ZM.truckVis = null; { const st = ckSteel(), yl = ckFlat(0xd2a02c, 0.1, 0.6), g = V.gang = campaignGroup(root, 0, 0, 0), k = new THREE.Group(); lb(k, 1.9, 0.09, 3.9, st, 0, 0, 0); for (const s of [-0.92, 0.92]) lb(k, 0.06, 0.14, 3.9, yl, s, 0.05, 0); g.add(ckMerge(k)); g.visible = false; }
  V.wheel = ancWheel(root, 151.5, 2.1, -12.2); { const w = LOOK.water(0x2e5a5c); w.transparent = true; w.opacity = 0.85; V.cw = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 56).rotateX(-Math.PI / 2), w); V.cw.position.set(146.4, 0.05, 2); V.cw.visible = false; root.add(V.cw); }
  tcEndTick(); return { root, shade: 1, animate() {} };
}
function tcDomes() { const V = ZM.tc.V, k = ZM.tc.bu.join(''); if (V.dk === k) return; V.dk = k; const o = new THREE.Object3D(); V.spots.forEach(([x, z], i) => { const s = ZM.tc.bu[i] ? 0.85 + (i % 4) * 0.12 : 0.001; o.position.set(x, 0, z); o.scale.set(s, s * 0.3, s * 0.9); o.rotation.y = i; o.updateMatrix(); V.dome.setMatrixAt(i, o.matrix); }); V.dome.instanceMatrix.needsUpdate = true; }

// ---------------------------------------------------------------------
//  海燕號:陷在泥裡 → 水漲上來浮起 → 開走
// ---------------------------------------------------------------------
function tcEndTick() {
  const g = ZM.truck, t = game.time; if (!g || !ZM.tc) return; const V = ZM.tc.V, U = g.userData, run = tcLast(), td = tcTide(), u = run ? clamp(td / TC_TIDE, 0, 1) : 0, f = sst(0.7, 1, u), ready = run && !ZM.finEnd && !ZM.outro;
  g.visible = true; g.position.set(TC_SHIP[0], 2 + 0.45 * f + Math.max(0, td - TC_TIDE) + f * Math.sin(t * 1.1) * 0.05, TC_SHIP[1]); g.rotation.set(-0.1 * (1 - f) + f * Math.sin(t * 0.8) * 0.012, 0, 0.025 * (1 - f)); U.ramp.visible = false; U.L.intensity = run ? 1.4 : 0.5; U.sp.material.opacity = 0.35;
  V.gang.visible = ready; if (ready) { V.gang.position.set(TC_SHIP[0] + 1, (g.position.y + 0.8 + TC_TOP) / 2, 55.7); V.gang.rotation.x = Math.atan2(g.position.y + 0.8 - TC_TOP, 3.6); }
  if (run && t > (ZM.truckSnd || 0) && nearCam(g.position, 90)) { ZM.truckSnd = t + 0.95; Snd.play('zRotor', { pos: g.position.clone(), vol: 0.8, rate: ZM.outro ? 0.4 : 0.3, range: 50, curve: 1 }); }
  if (ready && !V.horn) { V.horn = 1; Snd.play('bkHorn', { pos: g.position.clone(), vol: 1.1, range: 120, curve: 0.6, rev: 0.4 }); }
  if (!ZM.outro) return; const q = t - ZM.outro.t0; for (const a of actors) if (a.model) a.model.visible = false;
  g.position.x += Math.max(0, q - 0.8) ** 2 * 0.42; g.rotation.z = 0.05 * Math.sin(q * 1.3) * sst(2, 4, q); V.jar.visible = false; { const u = Math.max(0, q - 0.3), dx = u * u * 1.5, dz = u * u * 0.7; V.beast.position.set(71 + dx, Math.sin(q * 1.2) * 0.8, 91 + dz); V.beast.rotation.y = -0.05 * u; V.eye.position.set(47 + dx, 5.4 + Math.sin(q * 1.2) * 0.8, 80.3 + dz); V.wound.position.set(TC_WOUND[0] + dx, TC_WOUND[1], TC_WOUND[2] + dz); }
  if (!V.o1) { V.o1 = 1; Snd.play('tcRoar', { vol: 0.8, rev: 0.5, rate: 0.8 }); } if (q > 3.2 && !V.o2) { V.o2 = 1; Snd.play('bkHorn', { vol: 0.9, rev: 0.5 }); }
  if (Math.random() < 0.8) PS.soft.spawn(new V3(g.position.x - 10 + rand(-1, 1), td + 0.2, g.position.z + rand(-2, 2)), new V3(-rand(1, 3), rand(0.2, 0.9), rand(-0.6, 0.6)), [0.8, 0.84, 0.84], rand(0.7, 1.4), 0.6, 2.4, 0.45, 0, 0.6);
}
function tcOutroCam(O) { const k = game.time - O.t0; if (k < 3.3) { camera.position.set(12 + k * 1.2, 9 + k * 0.6, 46); camera.lookAt(58 + k * 3, 4.5, 86); } else { const q = k - 3.3; camera.position.set(-170 + q * 1.6, 9.5 + q * 0.8, 74 - q * 0.6); camera.lookAt(-128 + q * 3, 4.6, 52); } return true; }

// ---------------------------------------------------------------------
//  主機
// ---------------------------------------------------------------------
function tcWaveStart(t) { const Y = ZM.tc; Y.w = t; Y.hit = 0; NET.ev({ t: 'tcw', w: r2n(t) }); }
function tcHost(dt) {
  if (!tcOn()) return; const Y = ZM.tc, t = game.time; if (game.state !== 'live' || zmCine() || ZM.outro) return; const sv = zmSv(), st = ZM.stage;
  // 回頭浪:到了沉船墳場之後開始
  if (!Y.nw) { if (st >= 1) Y.nw = t + 7; }
  else if (Y.w && t > Y.w + TC_LEN) { Y.w = 0; Y.nw = Math.max(Y.nw, t + (st >= 11 ? 34 : rand(68, 84))); V3x: for (let i = 0; i < Y.bu.length; i++) { const [x, z] = Y.V.spots[i]; if (Y.bu[i]) continue; for (const s of sv) if (Math.hypot(s.pos.x - x, s.pos.z - z) < 16) continue V3x; Y.bu[i] = 1; } }   // 浪過之後,泥底又埋了新的
  else if (!Y.w && t > Y.nw) { if (bdReady() || (tcLast() && ZM.finEnd && ZM.finEnd - t < TC_LEN) || (tcLast() && !ZM.finEnd)) Y.nw = t + 5; else tcWaveStart(t); }
  if (Y.w && t > Y.w + TC_BELL && t > (Y.hT || 0)) {
    Y.hT = t + 0.5; for (const a of actors) { if (!a.alive || a.isHostage || a.zCaged || a.zBd) continue; const tau = tcTau(a.pos.x); if (tau < 0.25 || tau > 5) continue; const d = tcWaveH(tau) - a.pos.y; if (d < 0.6) continue;
      if (a.zkind) applyDamage(a, null, a.zkind === 'common' ? 45 : 55, 'chest', '回頭浪', 1, new V3(-1, 0, 0), true); else if (!a.downed) applyDamage(a, null, a.isBot ? 3 : 6, 'chest', '回頭浪', 1, new V3(-1, 0, 0), true); }
  }
  if (t > (Y.sT || 0)) { Y.sT = t + 0.25; for (const z of actors) if (z.zkind) z.tcS = z.alive ? (z.pos.y < 0.2 && tcMudAt(z.pos.x, z.pos.z) ? 0.66 : 1) * (1 - 0.4 * tcWade(z)) : 1; }
  // 埋在泥裡的:有人走近就鑽出來
  if (t > (Y.bT || 0) && !tcTide()) { Y.bT = t + 0.2; const pend = Y.pend || (Y.pend = []);
    for (let i = 0; i < Y.bu.length; i++) { if (!Y.bu[i]) continue; const [x, z] = Y.V.spots[i]; if (Y.dn && t < Y.dn + 30) break; if (tcWaveH(tcTau(x)) > 0.2 || !sv.some(s => zmStanding(s) && s.pos.y < 1.2 && Math.hypot(s.pos.x - x, s.pos.z - z) < (s.isBot ? 3.5 : 6.5))) continue; Y.bu[i] = 0; pend.push({ i, t: t + 0.9 }); tcPopFx(i, 0); NET.ev({ t: 'tcb', i, k: 0 }); }
    for (let k = pend.length - 1; k >= 0; k--) if (t > pend[k].t) { const { i } = pend.splice(k, 1)[0], [x, z] = Y.V.spots[i], a = zmFreeCommon(); if (a && zmSpawnAt(a, { x, y: 0, z, mud: 1 }, true)) a.stunT = Math.max(a.stunT || 0, t + 0.5); } }
  tcSpHost(t, sv);
  if (Y.dn && t < Y.dn + 30) { ZM.hordeLeft = 0; ZM.hordeT = Math.max(ZM.hordeT, Y.dn + 32); }
}
function tcSpHost(t, sv) {
  const Y = ZM.tc, st = ZM.stage; if (st > 10) { Y.sp = null; return; }
  if (!Y.sp) { const P = ZM.pts[0]; Y.sp = { c: -1, x: P.x - 1.2, y: topGround(P.x - 1.2, P.z - 2.4), z: P.z - 2.4, t, lu: 0 }; }   // 一開始放在出發點旁邊
  const S = Y.sp; if (S.c < 0) return; const a = actors[S.c]; if (!a) { S.c = -1; return; } if (!a.alive || a.downed || a.zmPin || a.zCaged) { tcDrop(a, 1); return; } S.x = a.pos.x; S.y = a.pos.y; S.z = a.pos.z;
}
function tcDrop(a, forced) {
  const Y = ZM.tc, S = Y.sp, t = game.time; if (!S) return; let x = a.pos.x, z = a.pos.z; if (!forced) { const f = fwd(a.yaw, 0), X = x + f.x * 0.8, Z = z + f.z * 0.8; if (boxFree(X, Z, 0.25, a.pos.y + 0.1, a.pos.y + 0.7) && Math.abs(groundAt(X, Z, a.pos.y + 0.5) - a.pos.y) < 0.6) { x = X; z = Z; } }
  S.c = -1; S.x = x; S.z = z; S.y = groundAt(x, z, a.pos.y + 0.5); S.t = t; S.f = forced ? 1 : 0; const ok = t > Y.lcd; S.lu = ok ? t + TC_LURE : 0; if (ok) Y.lcd = t + TC_LURE + TC_LCD; Snd.play('land', { pos: a.pos.clone(), vol: 0.6, range: 10 });
  if (!forced) hintA(a, ok ? `放下樣體 — ${TC_LURE} 秒內，附近的感染者會圍過去` : `放下樣體 — 牠們剛醒過來，${Math.ceil(Y.lcd - t)} 秒後才會再被吸引`, 2.4); else { const m = a.name + ' 倒下了，樣體掉在地上 — 快去撿起來！'; HUD.hint(m, 2.4); NET.ev({ t: 'hi', s: m, d: 2.4 }); }
}
function tcTake(a) { const Y = ZM.tc, S = Y.sp; if (!S) return false; S.c = a.nid; S.lu = 0; hintA(a, '背起樣體 — 可以攻擊，但是牠們會追著你。按 E 放下', 2.6); { const m = a.name + ' 帶著樣體'; for (const o of zmSv()) if (o !== a && !o.isBot) hintA(o, m, 2); } Snd.play('pickup', { pos: a.pos.clone(), vol: 0.7, range: 9 }); return true; }
// 走到每一個目標時,樣體都要在旁邊
function tcOkAt(N) { if (!tcOn() || !N) return true; const i = ZM.pts.indexOf(N); if (i < 1 || i > 11) return true; const S = ZM.tc.sp; return !!S && Math.hypot(S.x - (N.ox == null ? N.x : N.ox), S.z - (N.oz == null ? N.z : N.oz)) < (i === 11 ? 6 : 17); }
function tcAdvance(N, t, by) {
  if (!tcOn()) return; const Y = ZM.tc, i = ZM.pts.indexOf(N), k = Math.ceil(zmN() / 4), R = (n, x) => Array.from({ length: n }, () => x);
  if (N.kind === 'duo' || N.kind === 'sync' || N.kind === 'switch') zmLoot(N, [...R(k, ['med']), ...R(2 * k, ['ammo'])], 1.5, 4);
  if (i === 7 || i === 9) { zmLoot(N, [...R(k, ['med']), ...R(2 * k, ['ammo']), ['nade', 'he']], 1.5, 4); ZM.hordeT = Math.min(ZM.hordeT, t + 12); }
  if (i === 11) { Y.sp = null; Y.dn = t; Y.nw = Math.max(t + 26, Y.w ? Y.w + TC_LEN + 6 : 0); ZM.hordeLeft = 0; ZM.hordeT = t + 32; for (const z of actors) if (z.zkind === 'common' && z.alive) z.tcG = 0; }
  if (i === 12) zmLoot({ x: -142, y: TC_TOP, z: 61 }, [...R(2 * k, ['med']), ...R(3 * k, ['ammo']), ['nade', 'he'], ['nade', 'he']], 2, 6);
}
// 放下的樣體、或它安靜下來之後:一般感染者走過去站著 (剛被打的、貼著人的不理)
function tcLure(z) {
  if (!tcOn() || z.zkind !== 'common') return null; const Y = ZM.tc, t = game.time, S = Y.sp; let L = null;
  if (Y.dn && t < Y.dn + 22) L = [z.pos.x + (46 - z.pos.x) * 0.25, 75]; else if (S && S.c < 0 && t < S.lu && t > S.t + 0.6 && t > (z.tcG || 0) && Math.hypot(S.x - z.pos.x, S.z - z.pos.z) < TC_LR && !zmSv().some(s => s.alive && Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) < 2.2)) L = [S.x + Math.cos(z.nid * 2.4) * 1.6, S.z + Math.sin(z.nid * 2.4) * 1.6];
  if (L) { z.tcL = 1; z.zst = 'chase'; return { lure: 1, alive: true, zBile: 0, vel: new V3(), pos: new V3(L[0], topGround(L[0], L[1]), L[1]) }; } z.tcL = 0; return null;
}
function tcHurt(v) { if (v.tcL && ZM.tc && !ZM.tc.dn) v.tcG = game.time + 7; return 1; }
function tcRise(z) { z.stunT = Math.max(z.stunT || 0, game.time + 0.7); tcRiseFx(z); NET.ev({ t: 'tcr', i: z.nid }); }
function tcRiseFx(z) { z.tcUp = game.time; tcMudFx(z.pos.x, z.pos.z, 16, 3.4); if (nearCam(z.pos, 45)) Snd.play('land', { pos: z.pos.clone(), vol: 0.8, rate: 0.6, range: 14 }); }
function tcMudFx(x, z, n, v) { if (!nearCam(new V3(x, 0, z), 45)) return; for (let i = 0; i < n; i++) PS.soft.spawn(new V3(x + rand(-0.5, 0.5), rand(0, 0.3), z + rand(-0.5, 0.5)), new V3(rand(-1.2, 1.2), rand(0.5, v), rand(-1.2, 1.2)), [0.17, 0.14, 0.1], rand(0.5, 1), 0.1, 0.34, 0.85, 1, 0.4); }
function tcPopFx(i) { const [x, z] = ZM.tc.V.spots[i]; ZM.tc.bu[i] = 0; (ZM.tc.V.pop || (ZM.tc.V.pop = [])).push({ x, z, t: game.time }); if (nearCam(new V3(x, 0, z), 30)) Snd.play('tcMudPop', { pos: new V3(x, 0.3, z), vol: 1, range: 16 }); }

// ---------------------------------------------------------------------
//  互動:背起、放下樣體;電腦隊友
// ---------------------------------------------------------------------
function tcNear(p) {
  if (!tcOn() || !p.alive || p.downed || p.zmPin) return null; const S = ZM.tc.sp; if (!S) return null; if (S.c === p.nid) return 'drop'; if (Math.hypot(S.x - p.pos.x, S.z - p.pos.z) > 2.1 || Math.abs(S.y - p.pos.y) > 1.7) return null; return S.c < 0 || (actors[S.c] && actors[S.c].isBot) ? 'take' : null;
}
function tcUse(p) { if (NET.client) NET.send({ t: 'tcu' }); else tcDo(p); }
function tcDo(a) { const k = tcNear(a); if (!k) return false; if (k === 'drop') tcDrop(a); else tcTake(a); return true; }
function tcBot(b) {
  if (!tcOn()) return false; const t = game.time, Y = ZM.tc, S = Y.sp, G = b.curGoal, tau = tcTau(b.pos.x), me = S && S.c === b.nid; if (b.downed || b.zmPin || bdReady()) return false;
  const go = (x, z, tag) => { if (!G || G.tc !== tag || (!b.path && t > (b.zxRe || 0))) { b.zxRe = t + 1; b.curGoal = { p: [x, z], tc: tag, zxRun: 1 }; setBotGoal(b, x, z); } return true; }, drop = () => { if (b.curGoal && b.curGoal.tc) { b.curGoal = null; b.path = null; } return false; };
  if (Y.w && tau < 5) {   // 浪要來了:找最近的高處
    if (G && G.revive && tau < -5) return false; if (!b.tcHi) { const h = tcHigh(b.pos.x, b.pos.z); b.tcHi = h ? [clamp(h.x + rand(-1.5, 1.5), h.r[0] + 0.8, h.r[2] - 0.8), clamp(h.z + rand(-1.5, 1.5), h.r[1] + 0.8, h.r[3] - 0.8)] : [b.pos.x, b.pos.z]; }
    if (tcSafe(b) && Math.hypot(b.pos.x - b.tcHi[0], b.pos.z - b.tcHi[1]) < 2.4) { b.curGoal = { p: b.tcHi, tc: 'hi', at: 1 }; b.path = null; b.holdUntil = t + 0.5; return true; } return go(b.tcHi[0], b.tcHi[1], 'hi');
  }
  b.tcHi = null; if (!S || ZM.finEnd) return drop();
  if (me) { const N = ZM.pts[ZM.stage + 1], h = zmLead(b); if (h && Math.hypot(h.pos.x - b.pos.x, h.pos.z - b.pos.z) > 5) return go(h.pos.x + (b.nid % 3 - 1), h.pos.z + 1, 'c' + Math.round(h.pos.x / 4) + ',' + Math.round(h.pos.z / 4)); if (!h && N) return go(N.ox == null ? N.x : N.ox, (N.oz == null ? N.z : N.oz) - 0.5, 'n' + ZM.stage); return drop(); }
  if (S.c >= 0 || (t < S.lu && !S.f) || t < S.t + 5) return drop(); const d = o => Math.hypot(o.pos.x - S.x, o.pos.z - S.z); if (zmSv().some(s => !s.isBot && zmStanding(s) && d(s) < 14) && t < S.t + 14) return drop();
  const L = zmSv().filter(s => s.isBot && zmStanding(s)).sort((p, q) => d(p) - d(q)); if (L[0] !== b || (G && G.revive)) return drop(); if (d(b) < 1.8) { tcTake(b); return true; } return go(S.x, S.z, 'sp');
}

// ---------------------------------------------------------------------
//  每一格 (主機 + 客人)
// ---------------------------------------------------------------------
function tcSea(V, t) {
  const Y = ZM.tc, td = tcTide(), oq = ZM.outro ? t - ZM.outro.t0 : 0, on = oq ? oq > 3.2 : !!Y.w && t > Y.w + TC_BELL - 1.6 && t < Y.w + TC_LEN, amp = oq ? 3.4 : 1;   // 結尾:船的後面有一道大浪追過來
  V.sea.visible = td > 0.02; V.wv.visible = on;
  if (V.sea.visible) { const P = V.sea.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, td + Math.sin(P.getX(i) * 0.21 + t * 1.5) * Math.cos(P.getZ(i) * 0.16 - t) * 0.06); P.needsUpdate = true; }
  if (!on) return; const g = V.wv.geometry, P = g.attributes.position, C = g.attributes.color, U = g.attributes.uv, X = V.wx, NX = X.length, NZ = P.count / NX, fx = oq ? -62 - (oq - 3.2) * 9 : 175 - (t - Y.w - TC_BELL) * TC_SPD, sc = t * 2.2;
  for (let j = 0; j < NZ; j++) {   // X:離浪頭的距離 (正 = 浪已經過去);浪頭有彎曲,每一段高低不同
    const z = V.wz[j], bend = Math.sin(z * 0.07 + 1) * 3.5 + Math.sin(z * 0.19) * 1.3 + Math.sin(z * 0.83 + t * 2.1) * 0.35, big = 0.85 + 0.3 * Math.sin(z * 0.23 + t * 0.9) + 0.12 * Math.sin(z * 0.9 - t * 1.7);
    for (let i = 0; i < NX; i++) {
      const k = j * NX + i, d = X[i], tau = d / TC_SPD, h = tcWaveH(tau), face = sst(-1.2, 0.9, d), cr = amp * 1.35 * big * face * Math.exp(-Math.max(0, d - 0.9) / (5 * amp)), ch = d > 1 ? (Math.sin(d * 0.9 + z * 0.4 + t * 3) * 0.13 + Math.sin(d * 0.35 - z * 0.7 + t * 2) * 0.16) * Math.min(1, h) : 0, curl = d > -1 && d < 2.4 ? 0.9 * big * Math.sin(clamp((d + 1) / 3.4, 0, 1) * Math.PI) * face : 0, y = Math.max(h, td > 0.02 ? td + 0.06 : 0) + cr + ch;
      P.setXYZ(k, fx + bend + d - curl, y < 0.04 ? -0.5 : y, z); U.setXY(k, (fx * 0.35 + d) / 7, z / 7 + Math.sin(d * 0.2 + t) * 0.03);
      const f = clamp(1.35 * Math.exp(-((Math.max(0, d - 0.8) / 2.4) ** 2)) * (0.8 + 0.2 * Math.sin(z * 2.3 + d * 1.7 + sc * 2)) + 0.5 * Math.exp(-Math.max(0, d) / 26) + 0.1 * Math.sin(z * 0.6 + d * 0.3 + sc), 0, 1); C.setXYZ(k, ckL(0.07, 0.95, f), ckL(0.11, 0.98, f), ckL(0.11, 0.97, f));
    }
  }
  P.needsUpdate = C.needsUpdate = U.needsUpdate = true; g.computeVertexNormals();
}
function tcVis(dt) {
  if (!tcOn()) return; const Y = ZM.tc, V = Y.V, t = game.time, cp = camera.position, live = game.state === 'live' && !zmCine();
  tcSea(V, t); tcDomes();
  // 鐘聲、浪聲、水花
  if (Y.w && live) { const k = t - Y.w, tau = tcTau(cp.x); if (k < TC_BELL + 5 && tau < 0 && t > (V.bl || 0)) { V.bl = t + 1.55; Snd.play('qBell', { vol: 0.55, rate: 1.5, rev: 0.5 }); } if (tau > -5.2 && V.rw !== Y.w) { V.rw = Y.w; Snd.play('tcRoar', { vol: 1, rev: 0.3 }); } if (tau > -2 && tau < 3) shake = Math.max(shake, 0.12 + 0.2 * Math.exp(-(tau ** 2)));
    const fx = 175 - (k - TC_BELL) * TC_SPD; if (Math.abs(fx - cp.x) < 55) for (let i = 0; i < 9; i++) PS.soft.spawn(new V3(fx + rand(-2, 1), rand(0.6, 2.4), cp.z + rand(-30, 30)), new V3(-rand(10, 22), rand(1, 5), rand(-1.5, 1.5)), [0.82, 0.86, 0.86], rand(0.4, 0.9), 0.5, 2.4, 0.5, 0.8, 0.8);
    if (player && player.alive && V.hw !== Y.w && tcPush(player) > 0.3) { V.hw = Y.w; Snd.play('bkSplash', { vol: 1 }); HUD.hint('被浪沖到了 — 快爬到高處！', 2.2); } }
  // 泥泡
  for (const [i, s] of V.spots.entries()) if (Y.bu[i] && Math.random() < dt * 1.5 && Math.hypot(s[0] - cp.x, s[1] - cp.z) < 24) PS.soft.spawn(new V3(s[0] + rand(-0.3, 0.3), 0.2, s[1] + rand(-0.3, 0.3)), new V3(0, rand(0.15, 0.4), 0), [0.26, 0.22, 0.17], rand(0.4, 0.8), 0.05, 0.17, 0.8, 0, 0.2);
  if (V.pop) for (let i = V.pop.length - 1; i >= 0; i--) { const o = V.pop[i]; if (t - o.t > 0.95) V.pop.splice(i, 1); else if (Math.random() < 0.7) tcMudFx(o.x, o.z, 2, 2); }
  for (const z of actors) { if (!z.zkind) continue; if (z.tcUp && z.model) { const k = (t - z.tcUp) / 0.95; if (k >= 1 || !z.alive) z.tcUp = 0; else if (k > 0) z.model.position.y = z.pos.y - 1.75 * (1 - k) * (1 - k); } }
  // 踩進爛泥、涉水
  if (t > (V.ft || 0)) { V.ft = t + 0.22; for (const a of actors) if (a.alive && a.onGround && Math.hypot(a.vel.x, a.vel.z) > 1.5 && nearCam(a.pos, 24)) { if (tcWade(a) > 0.1) PS.soft.spawn(new V3(a.pos.x, tcWater(a.pos.x), a.pos.z), new V3(rand(-0.6, 0.6), rand(0.6, 1.4), rand(-0.6, 0.6)), [0.8, 0.85, 0.85], 0.5, 0.14, 0.5, 0.5, 0.8, 0.4); else if (a.pos.y < 0.2 && tcMudAt(a.pos.x, a.pos.z)) PS.soft.spawn(new V3(a.pos.x, 0.1, a.pos.z), new V3(rand(-0.7, 0.7), rand(0.6, 1.3), rand(-0.7, 0.7)), [0.2, 0.17, 0.13], 0.45, 0.06, 0.2, 0.8, 1, 0.3); } }
  // 樣體
  const S = Y.sp, J = V.jar; J.visible = !!S && !zmCine() && !ZM.outro; V.ring.visible = false; V.jl.intensity = 0;
  if (J.visible) {
    const a = S.c >= 0 ? actors[S.c] : null, me = a === player; if (a) { const f = fwd(a.yaw, 0), d = me ? 0.7 : -0.33, sx = me ? f.z * 0.4 : 0, sz = me ? -f.x * 0.4 : 0; J.scale.setScalar(me ? 0.5 : 0.9); J.position.set(a.pos.x + f.x * d + sx, a.pos.y + (me ? a.eyeH - 0.62 : a.crouch ? 0.66 : 0.98), a.pos.z + f.z * d + sz); J.rotation.set(0, a.yaw, 0); if (me && (p1 => p1 && p1.zoom > 0)(player)) J.visible = false; } else { J.scale.setScalar(1); J.position.set(S.x, S.y, S.z); J.rotation.set(0, 0.4, 0); }
    const b = 0.5 + 0.5 * Math.sin(t * 5), lu = S.c < 0 && t < S.lu; J.userData.fl.scale.setScalar(1 + 0.1 * b); J.userData.fl.material.emissiveIntensity = 0.6 + 0.7 * b; J.userData.s.scale.setScalar(me ? 0.8 : lu ? 2.6 + b : 1.5); J.userData.s.material.opacity = me ? 0.2 : 0.55; V.jl.position.copy(J.position).y += 0.4; V.jl.intensity = 0.9 + 0.7 * b;
    if (!a) { V.ring.visible = true; V.ring.position.set(S.x, S.y + 0.05, S.z); const q = lu ? 1 + ((t - S.t) % 1.6) / 1.6 * 5 : 0.6 + 0.08 * b; V.ring.scale.setScalar(q); V.ring.material.opacity = lu ? 0.75 * (1 - (q - 1) / 5) : 0.6; }
  }
  // 祭壇:刻石慢慢轉到位;歸還之後樣體留在上面
  { const Z = ZM.puz && ZM.puz.k === 'altar' ? ZM.puz : null, on = ZM.stage >= 9; V.al.forEach((g, i) => { g.visible = on; if (!on) return; const u = g.userData, w = Z ? Z.items[i].read : ZM.stage >= 10 ? 0 : [1, 3, 2][i], goal = -w * Math.PI / 2; let d = (goal - u.a) % TAU; if (d > 0.01) d -= TAU; u.a += d * Math.min(1, dt * 7); u.k.rotation.z = u.a; });
    V.aj.visible = !!Y.dn; if (Y.dn) { const q = 0.5 + 0.5 * Math.sin(t * 1.4); V.aj.userData.fl.material.emissiveIntensity = 0.5 + 0.8 * q; V.aj.userData.s.scale.setScalar(2 + q); } }
  // 它:呼吸、眼睛跟著人、歸還時的光
  { const D = Y.dn ? t - Y.dn : -1, br = Math.sin(t * 0.7), near = cp.z > 6 && cp.x > -40; V.beast.scale.y = 1 + 0.022 * br; V.beast.userData.dots.material.opacity = D >= 0 ? 0.55 + 0.45 * Math.sin(t * 1.1) : 0.45 + 0.35 * Math.abs(Math.sin(t * 2.4)) * Math.abs(Math.sin(t * 0.37)); const ex = clamp((cp.x - 47) / 40, -0.5, 0.5), ey = clamp((5.4 - cp.y) / 30, -0.2, 0.3); V.iris.rotation.y += (ex * -0.7 + (0) - V.iris.rotation.y) * Math.min(1, dt * 2.4); V.iris.rotation.x += (ey * -0.6 - V.iris.rotation.x) * Math.min(1, dt * 2.4);
    const bl = (t % 9) < 0.3 ? Math.sin((t % 9) / 0.3 * Math.PI) : 0, op = D < 0 ? (ZM.stage >= 8 ? 1 : 0.35) : D < 5 ? 1 - 0.95 * sst(2.5, 5, D) : 0.05, o = Math.max(0.04, op * (1 - bl)); for (const h of V.lids) h.rotation.x = h.userData.s * o * 1.25;
    V.wg.material.opacity = D >= 0 ? 0.9 * (1 - sst(3, 9, D)) + 0.15 : 0.22 + 0.14 * br; V.wg.scale.setScalar(D >= 0 && D < 9 ? 5 + 9 * Math.sin(clamp(D / 5, 0, 1) * Math.PI) : 5); if (D > 4) V.wm.material.color.setHex(0x3f6a64);
    if (D >= 0 && D < 4 && near) for (let i = 0; i < 3; i++) { const u = Math.random(); PS.soft.spawn(new V3(ckL(50, TC_WOUND[0], u) + rand(-0.4, 0.4), ckL(1.7, TC_WOUND[1], u) + rand(-0.4, 0.4), ckL(76.6, TC_WOUND[2], u)), new V3(0.4, rand(0.3, 1), 1), [0.4, 0.95, 0.86], rand(0.6, 1.2), 0.08, 0.3, 0.7, 0, 0.2); }
    if (D >= 0 && V.dn !== Y.dn) { V.dn = Y.dn; Snd.play('bkSong', { vol: 0.9, rate: 0.36, rev: 0.9 }); shake = Math.max(shake, 0.3); } else if (D < 0 && ZM.stage >= 6 && live && t > (V.sg || 0)) { if (V.sg) Snd.play('bkSong', { pos: new V3(60, 4, 78), vol: ZM.stage >= 9 ? 1 : 0.6, rate: 0.42, range: 160, curve: 0.5, rev: 0.8 }); V.sg = t + rand(20, 30); } }
  // 水宮:轉開水閘之後,海水灌進水道,水輪轉起來
  { const P = ZM.pts[8], run = ZM.stage === 8 && ZM.finEnd, u = ZM.stage > 8 ? 1 : run ? clamp((t - ZM.finT0) / Math.max(1, ZM.finEnd - ZM.finT0), 0, 1) : 0; V.cw.visible = u > 0; if (u > 0) V.cw.position.y = 0.05 + 0.32 * Math.min(1, u * 3) + Math.sin(t * 2.2) * 0.02;
    const sp = V.whs = (V.whs || 0) + ((run ? 1.5 : u ? 0.35 : 0) - (V.whs || 0)) * Math.min(1, dt); V.wheel.rotation.z -= sp * dt; if (P.hot2 && run) P.hot2.rotation.z = Math.min(9, (t - ZM.finT0) * 3); if (run && t > (V.ws || 0)) { V.ws = t + 2.1; const q = new V3(146, 2, -2); Snd.play('metroRumble', { pos: q, vol: 0.9, rate: 0.8, range: 60, curve: 0.8, rev: 0.6 }); Snd.play('zDoor', { pos: q, vol: 0.8, rate: 0.38, range: 60, curve: 0.8, rev: 0.6 }); }
    if (run && nearCam(new V3(146, 1, -10), 45)) for (let i = 0; i < 2; i++) PS.soft.spawn(new V3(150.6 + rand(-0.4, 0.4), rand(0.2, 3.6), -12.2 + rand(-1.6, 1.6)), new V3(rand(-0.8, 0.2), -rand(1, 3), rand(-0.4, 0.4)), [0.72, 0.8, 0.8], rand(0.4, 0.8), 0.25, 0.9, 0.4, 0.3, 0.6); }
  // 市集大道的油燈
  { const on = ZM.stage >= 4, w = V.lo = (V.lo || 0) + ((on ? 1 : 0) - (V.lo || 0)) * Math.min(1, dt * 1.5), k = on && w < 0.95 && Math.random() < 0.3 ? 0.3 : 1; if (MATS.tcBulb) MATS.tcBulb.color.setHex(w * k > 0.4 ? 0xffb050 : 0x2a2620); for (const l of V.sl) l.intensity = 1.5 * w * k; }
  // 高處的箭頭
  { const p = player, k = Y.w && live && p && p.alive && !p.zBd && tcTau(p.pos.x) < 1 && !tcSafe(p) ? tcHigh(p.pos.x, p.pos.z) : null; V.mark.visible = !!k; if (k) V.mark.position.set(clamp(k.x, k.r[0] + 1.5, k.r[2] - 1.5), TC_TOP + 2.4 + 0.25 * Math.sin(t * 5), clamp(k.z, k.r[1] + 1.5, k.r[3] - 1.5)); V.mark.rotation.y = t * 2; tcBar(k); }
}
function tcBar(k) {
  const el = zmEl('tcBar', 'position:fixed;left:50%;top:150px;transform:translateX(-50%);z-index:6;pointer-events:none;text-align:center;font:700 20px/1.5 system-ui,sans-serif;color:#ffe08a;text-shadow:0 1px 4px #000,0 0 14px #000a;white-space:nowrap'), Y = ZM.tc, p = player, tau = p ? tcTau(p.pos.x) : -99, show = !!Y.w && p && p.alive && inGame() && game.state === 'live' && !zmCine() && !p.zBd && tau < 4.4 && tau > -30; el.style.display = show ? 'block' : 'none'; if (!show) return;
  const s = Math.max(0, Math.ceil(-tau)), safe = tcSafe(p); let h; if (safe) h = `<span style="color:#9fe86a">${tau < 0 ? `回頭浪 ${s} 秒後到 · 這裡夠高，待著別下去` : '浪過去之前不要下去'}</span>`; else if (tau < 0) h = `回頭浪 ${s} 秒後到 — 爬到高處！` + (k ? `<br><span style="font-size:15px">最近的高處 ${Math.round(k.d) + 1} 公尺 · 跟著黃色箭頭</span>` : ''); else h = '<span style="color:#ff7a5a">快爬到高處！</span>'; if (el._s !== h) { el._s = h; el.innerHTML = h; }
}

// ---------------------------------------------------------------------
//  HUD、連線、任務物件
// ---------------------------------------------------------------------
function tcHudBits(p, bits) {
  if (!tcOn()) return; const S = ZM.tc.sp, t = game.time, k = tcNear(p);
  if (S) {
    const a = S.c >= 0 ? actors[S.c] : null, d = Math.hypot(S.x - p.pos.x, S.z - p.pos.z);
    if (k === 'drop') bits.unshift('<b style="color:#7ff0dc">背著樣體</b> · E 放下，引開牠們'); else if (k === 'take') bits.unshift(`<b style="color:#7ff0dc">按 E ${a ? '接過' : '背起'}樣體</b>`); else if (a) bits.push(`<span style="color:#7ff0dc">${esc(a.name)} 背著樣體 · ${Math.round(d)} 公尺</span>`); else bits.unshift(`<b style="color:#7ff0dc">樣體在 ${Math.round(d)} 公尺外的地上</b>`);
    if (S.c < 0 && t < S.lu) bits.push(`<span style="color:#9fe86a">牠們圍著樣體 ${Math.ceil(S.lu - t)} 秒</span>`); const N = ZM.pts[ZM.stage + 1]; if (N && !ZM.finEnd && !tcOkAt(N) && Math.hypot(p.pos.x - N.x, p.pos.z - N.z) < 9) bits.unshift('<b style="color:#ff9a6a">要把樣體帶過來才能繼續</b>');
  }
  if (ZM.stage >= 5 && ZM.stage < 10) bits.push(`<span style="color:#ffda96">祭石 ${ZM.stage >= 9 ? 3 : ZM.stage >= 7 ? 2 : 1} / 3</span>`);
  if (p.alive && p.pos.y < 0.2 && !p.zBd && tcMudAt(p.pos.x, p.pos.z)) bits.push('<span style="color:#c8a878">爛泥 · 走木棧道比較快</span>');
}
const tcNet = () => { const Y = ZM.tc; return Y ? [r2n(Y.w), Y.bu.join(''), Y.sp ? [Y.sp.c, r2n(Y.sp.x), r2n(Y.sp.y), r2n(Y.sp.z), r2n(Y.sp.t), r2n(Y.sp.lu)] : 0, Y.dn ? r2n(Y.dn) : 0] : 0; };
function tcFromNet(X) { const Y = ZM.tc; if (!X || !Y) return; Y.w = X[0]; Y.bu = X[1].split('').map(Number); const s = X[2]; Y.sp = s ? { c: s[0], x: s[1], y: s[2], z: s[3], t: s[4], lu: s[5] } : null; Y.dn = X[3]; }
function tcNetIn(a, d) { if (d.t !== 'tcu') return false; tcDo(a); return true; }
function tcNetEv(d) { if (d.t === 'tcw') { if (ZM.tc) ZM.tc.w = d.w; return true; } if (d.t === 'tcb') { if (ZM.tc) tcPopFx(d.i); return true; } if (d.t === 'tcr') { const z = actors[d.i]; if (z && ZM.tc) tcRiseFx(z); return true; } return false; }
function tcActProp(P) {
  const i = ZM.pts.indexOf(P), M = zmMats(), g = new THREE.Group(), y = topGround(P.ox, P.oz); g.position.set(P.ox, y, P.oz); P.prop = g; zmAddMesh(g);
  if (i === 5 || i === 7 || i === 9) {   // 三塊祭石:神殿的石台、祭船的供桌、骸骨中間
    const k = [5, 7, 9].indexOf(i), o = tcStone(k); o.position.set(...[[0, 1.28, -0.9], [0, 1.5, -2.2], [0, 0.98, 1.5]][k]); o.rotation.set(k === 2 ? 0.22 : -0.2, k === 2 ? Math.PI : 0, [0.4, -0.5, 1.1][k]); g.add(o);
    if (k === 2) for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.16, 9, 20, Math.PI * 0.95), std({ color: 0xb4ab94, roughness: 0.9 })); b.position.set(s * 0.55, 0.1, 1.5); b.rotation.y = Math.PI / 2 + s * 0.35; b.castShadow = true; g.add(b); }
    P.hot = o; return true;
  }
  if (i === 11) { const r = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.22, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x58f0d8, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide })); r.position.y = 0.05; g.add(r); P.hot = r; return true; }
  if (P.kind === 'alarm') {   // 水宮的水閘:石座上的青銅輪盤,轉開之後海水灌進水道、推動水輪
    ancMats(); gcMats(); const M2 = MATS, add = (geo, m, x, y2, z, p = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y2, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; }; g.rotation.y = -Math.PI / 2;
    add(new THREE.BoxGeometry(1.5, 0.3, 0.9), M2.ancStone, 0, 0.15, 0); add(new THREE.BoxGeometry(1.05, 0.9, 0.55), M2.ancSand, 0, 0.72, 0); add(new THREE.BoxGeometry(1.2, 0.14, 0.7), M2.ancStone, 0, 1.2, 0);
    const w = P.hot2 = campaignGroup(g, 0, 1.5, 0.1); { const r = add(new THREE.TorusGeometry(0.42, 0.045, 8, 30), M2.gcBrz, 0, 0, 0, w); void r; for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.028, 0.028, 0.82, 8), M2.gcBrz, 0, 0, 0, w).rotation.z = i * Math.PI / 3; const h = add(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 12), M2.gcBrz, 0, 0, -0.16, w); h.rotation.x = Math.PI / 2; }
    P.hot = add(new THREE.TorusGeometry(0.43, 0.018, 6, 30), new THREE.MeshBasicMaterial({ color: 0xffc860 }), 0, 1.5, 0.15); return true;
  }
  if (P.kind !== 'truck') return false; if (P.kind === 'truck') P.y = TC_TOP;   // 起錨機和上船的位置都在 2 公尺高的礁台上
  const yel = ckPaint(0xc89a24, 0.25, 0.5, 0.7), blk = ckBlack(), st = ckSteel(), k = new THREE.Group(); g.rotation.y = Math.atan2(P.x - P.ox, P.z - P.oz);
  lb(k, 0.9, 0.95, 0.5, yel, 0, 0.48, 0); lb(k, 0.94, 0.07, 0.56, blk, 0, 1, 0.02).rotation.x = 0.3; for (const s of [-0.22, 0.22]) { ckRod(k, [s, 1.02, 0], [s, 1.3, 0.05], 0.022, st); ckCyl(k, 0.05, 0.05, 0.1, 'y', blk, s, 1.33, 0.05, 10); } g.add(ckMerge(k)); P.hot = lb(g, 0.12, 0.05, 0.12, M.sirenM, 0, 1.06, 0.12); return true;
}
