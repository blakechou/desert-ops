'use strict';
// ======================================================================
//  第十七章的機制:沙暴、流沙、補給列車 (結尾)
//   沙暴:風向塔響 12 秒後,沙牆從東邊蓋過來 22 秒。在外面幾乎看不到、會被往西推、慢慢受傷;躲進屋裡或棚子下就沒事
//         感染者在沙暴裡也看不見:只追 7 公尺內、或剛開過槍的人。沙暴過後,埋在沙裡的會爬出來
//   流沙:踩進去就慢慢往下沉。按跳躍掙扎往邊緣移動,或由隊友按 E 拉上來;感染者踩進去會沉到不見
//   ZM.ls = { w 風向塔響的時間 (0 = 沒有), nw 下一次, dn 沙暴過後要爬出來的時間, V 畫面 };a.lsK = 往下沉了多少 (0～1)
// ======================================================================
const LS_WARN = 12, LS_DUR = 22, LS_LEN = LS_WARN + LS_DUR, LS_ARR = 9;
const lsOn = () => game.mode === 'zm' && CUR_MAP === 'liusha' && !!ZM.ls;
const lsLast = () => ZM.stage >= ZM.pts.length - 1;
const lsTau = () => ZM.ls && ZM.ls.w ? game.time - ZM.ls.w - LS_WARN : -99;      // 沙牆到了之後幾秒
const lsK = () => { const u = lsTau(); return u <= -1.5 || u >= LS_DUR ? 0 : sst(-1.5, 2.5, u) * (1 - sst(LS_DUR - 5, LS_DUR, u)); };
const lsRoofed = a => LS_SAFE.some(r => lsIn(r, a.pos.x, a.pos.z)) || (a.pos.y > 1 && a.zBd);
const lsPitAt = (x, z) => { for (const p of LS_PIT) if ((!p[4] || !ZM.pts || ZM.stage < p[4]) && ((x - p[0]) / p[2]) ** 2 + ((z - p[1]) / p[3]) ** 2 < 1) return p; return null; };
const lsPit = a => a.pos.y > 0.35 || LS_PLANK.some(r => lsIn(r, a.pos.x, a.pos.z, 0.25)) ? null : lsPitAt(a.pos.x, a.pos.z);
const lsStuck = a => lsOn() && !!lsPit(a);
const lsSpd = a => !lsOn() || a.zBd ? 1 : (lsPit(a) ? Math.max(0.04, 0.66 - 0.95 * (a.lsK || 0)) : 1) * (lsK() > 0.3 && !lsRoofed(a) ? 0.84 : 1);
const lsSlow = z => !lsOn() ? 1 : lsPit(z) ? Math.max(0.1, 0.6 - 0.5 * (z.lsK || 0)) : 1;
const lsDip = a => lsOn() && a.lsK ? a.lsK * 0.98 : 0;

SFX.lsHorn = [1, sr => { const o = DSP.arr(sr, 4.6); for (const [f, a] of [[146, 1], [292, 0.6], [438, 0.42], [584, 0.2]]) DSP.mix(o, sN(sr, 4.4, { type: 'bp', f0: f * 0.8, f1: f * 1.12, q: 30, attack: 1.2, hold: 1.7, decay: 1.4 }), 0, a); return DSP.fade(DSP.norm(o, 0.85), sr, 0.6); }];
SFX.lsSand = [2, sr => { const o = DSP.arr(sr, 1); DSP.mix(o, sGR(sr, 0.9, { count: 60, glen: 0.03, f0: 1600, f1: 4200, spread: 0.7 }), 0, 0.8); DSP.mix(o, sN(sr, 0.9, { type: 'bp', f0: 2400, f1: 900, q: 0.6, attack: 0.03, decay: 0.4 }), 0, 0.6); return DSP.fade(DSP.norm(o, 0.7), sr, 0.2); }];

function lsClear() {
  const Y = ZM.ls; if (Y) { let n = 0; for (const b of Y.box) { const i = boxes.indexOf(b); if (i >= 0) { boxes.splice(i, 1); n++; } } if (n) buildCollisionGrid(); if (Y.pen && NAV.pen === Y.pen) { NAV.pen = null; NAV.penFor = null; } }
  for (const a of actors) { a.lsK = 0; a.lsUp = 0; a.lsJ = 0; a.lsH = null; } const e = $('lsBar'); if (e) e.style.display = 'none'; const s = $('lsVeil'); if (s) s.style.opacity = 0; ZM.ls = null;
}
// 玩家自己的移動:流沙裡按跳躍 = 掙扎,往最近的邊緣挪;沙暴的風把人往西推
function lsMove(p, dt) {
  const live = !p.zBd && !p.zmPin && !p.downed && game.state === 'live' && !zmCine(), jump = keys.Space && !ZM.ls.spc; ZM.ls.spc = !!keys.Space;
  if (live && jump && lsPit(p) && p.onGround) { lsWriggle(p, 0.34); if (NET.client) NET.send({ t: 'lsj' }); else lsStruggle(p); Snd.play('lsSand', { vol: 0.5, rate: rand(0.9, 1.2) }); }
  const w = live && !lsRoofed(p) ? lsK() * (p.crouch ? 0.6 : 1.5) : 0; if (!w) return moveActor(p, dt);
  p.vel.x -= w; const ax = p.vel.x; moveActor(p, dt); if (Math.abs(p.vel.x - ax) < 0.01) p.vel.x += w;
}
function lsMoveMod(a, dt) { if (lsOn() && a !== player && !a.zBd && !a.downed && !a.zkind) { const k = lsK(); if (k > 0.2 && !lsRoofed(a)) a.vel.x -= 3 * k * dt; } }
function lsEdge(p, x, z) {   // 從流沙裡往外走最近的方向
  const nx = (x - p[0]) / p[2], nz = (z - p[1]) / p[3], r = Math.hypot(nx, nz) || 0.01, ux = r < 0.05 ? 1 : nx / r, uz = r < 0.05 ? 0 : nz / r; return { x: p[0] + ux * (p[2] + 0.9), z: p[1] + uz * (p[3] + 0.9) };
}
function lsWriggle(a, d) { const p = lsPit(a); if (!p) return; const e = lsEdge(p, a.pos.x, a.pos.z), dx = e.x - a.pos.x, dz = e.z - a.pos.z, L = Math.hypot(dx, dz) || 1, x = a.pos.x + dx / L * d, z = a.pos.z + dz / L * d; if (boxFree(x, z, 0.3, 0.1, 1.6)) { a.pos.x = x; a.pos.z = z; } }
function lsStruggle(a) { const t = game.time; if (t < (a.lsJ || 0)) return; a.lsJ = t + 0.13; a.lsK = Math.max(0, (a.lsK || 0) - 0.055); }
function lsOut(a, to) {      // 把人移到流沙外面
  const p = lsPit(a); if (!p) return; let e = lsEdge(p, to ? to.pos.x : a.pos.x, to ? to.pos.z : a.pos.z); if (!boxFree(e.x, e.z, 0.35, 0.1, 1.7)) { for (let i = 0; i < 16; i++) { const q = lsEdge(p, p[0] + Math.cos(i / 16 * TAU), p[1] + Math.sin(i / 16 * TAU)); if (boxFree(q.x, q.z, 0.35, 0.1, 1.7)) { e = q; break; } } }
  a.pos.set(e.x, topGround(e.x, e.z) + 0.02, e.z); a.vel.set(0, 0, 0); a.lsK = 0; a.path = null; if (!a.isBot) a.tp = (a.tp | 0) + 1;
}

// ---------------------------------------------------------------------
//  場景:沙牆、流沙、堵路的沙丘、定日鏡、轉車台上的機車、補給列車
// ---------------------------------------------------------------------
function lsTrain() {   // 原點在平車中央;+x 是沙漠的方向 (車頭在東邊)
  const g = new THREE.Group(), k = new THREE.Group(), wht = ckPaint(0xd4d8d4, 0.2, 0.42, 0.25), blu = ckPaint(0x2f6f86, 0.25, 0.42, 0.3), blk = ckBlack(), st = ckSteel(), yl = ckFlat(0xd2a02c, 0.1, 0.6);
  const bogie = (x) => { for (const q of [-0.85, 0.85]) { for (const s of [-0.76, 0.76]) ckCyl(k, 0.45, 0.45, 0.13, 'z', st, x + q, 0.6, s, 24); ckCyl(k, 0.07, 0.07, 1.5, 'z', blk, x + q, 0.6, 0, 8); } for (const s of [-0.96, 0.96]) lb(k, 2.7, 0.3, 0.1, blk, x, 0.68, s); };
  // 平車:木板、兩側矮欄、中間留出口
  lb(k, 8.8, 0.26, 2.5, blk, 0, 0.96, 0); lb(k, 8.8, 0.06, 2.6, MATS.lsWood || MATS.wood, 0, 1.1, 0); bogie(-2.9); bogie(2.9); for (const s of [-1, 1]) { for (const [a, b] of [[-4.35, -1.4], [1.4, 4.35]]) for (const y of [1.55, 1.95]) ckRod(k, [a, y, s * 1.24], [b, y, s * 1.24], 0.025, yl); for (const x of [-4.35, -2.8, -1.4, 1.4, 2.8, 4.35]) ckRod(k, [x, 1.1, s * 1.24], [x, 1.98, s * 1.24], 0.03, yl); for (const y of [0.45, 0.78]) lb(k, 1.6, 0.05, 0.3, st, 0, y, s * 1.4); }
  // 水罐車兩節
  for (const X of [-10.6, -21.4]) { bogie(X - 3.2); bogie(X + 3.2); lb(k, 9.8, 0.26, 2.2, blk, X, 0.98, 0); ckCyl(k, 1.18, 1.18, 9, 'x', wht, X, 2.34, 0, 32); for (const s of [-1, 1]) { const c = ckMesh(k, new THREE.SphereGeometry(1.18, 26, 14), wht, X + s * 4.5, 2.34, 0); c.scale.x = 0.36; lb(k, 9, 0.34, 0.02, blu, X, 2.3, s * 1.19); ckFace(k, X - 1.4, 2.72, s * 1.2, 2.6, 0.62, s > 0 ? 0 : Math.PI, ckName('飲用水', '免費供應', '#2f6f86')); } for (const x of [-3, 0, 3]) ckMesh(k, new THREE.TorusGeometry(1.2, 0.03, 6, 30), blk, X + x, 2.34, 0).rotation.y = Math.PI / 2; ckCyl(k, 0.4, 0.4, 0.36, 'y', blk, X, 3.6, 0, 18); for (const s of [-0.45, 0.45]) lb(k, 8, 0.04, 0.3, st, X, 3.5, s); }
  // 客車九節:窗戶裡只有幾盞燈亮著,一路排進沙漠
  for (let i = 0; i < LS_COACH; i++) { const X = 13 + i * 16.2, box = i % 4 === 2; bogie(X - 5.4); bogie(X + 5.4); lb(k, 15.6, 0.3, 2.5, blk, X, 0.98, 0); lb(k, 15.4, 2.7, 2.8, wht, X, 2.5, 0); lb(k, 15.44, 0.34, 2.84, blu, X, 1.5, 0); lb(k, 15.6, 0.14, 2.5, blk, X, 3.92, 0); lb(k, 15.6, 0.12, 1.5, blk, X, 4.04, 0); lb(k, 1, 2.3, 1.5, blk, X + 8.1, 2.3, 0);
    for (const s of [-1, 1]) { for (let j = 0; j < 7; j++) if (!box) ckFace(k, X - 5.7 + j * 1.9, 2.86, s * 1.415, 1.24, 0.92, s > 0 ? 0 : Math.PI, (i * 5 + j * 3 + (s > 0 ? 1 : 0)) % 7 === 0 ? ckLit(0xffc47a, 0.8) : ckGlass((i + j) % 6 === 4 ? 'sx' : 's')); if (box) { lb(k, 2.6, 2.4, 0.06, blk, X, 2.5, s * 1.42); for (const q of [-5, 5]) for (let y = 0; y < 5; y++) lb(k, 3, 0.05, 0.04, blk, X + q, 1.9 + y * 0.36, s * 1.42); } } }
  // 柴油機車頭
  { const X = LS_LX; bogie(X - 3.8); bogie(X + 3.8); lb(k, 12.6, 0.36, 2.6, blk, X, 1.0, 0); lb(k, 7.2, 2.1, 1.9, wht, X + 2.2, 2.22, 0); lb(k, 7.2, 0.3, 1.94, blu, X + 2.2, 1.6, 0); lb(k, 3.6, 2.8, 2.6, wht, X - 3.4, 2.56, 0); lb(k, 3.64, 0.3, 2.64, blu, X - 3.4, 1.6, 0); lb(k, 4, 0.16, 2.9, blu, X - 3.4, 4.02, 0); for (const s of [-1, 1]) { ckFace(k, X - 3.4, 3.1, s * 1.315, 2.6, 0.9, s > 0 ? 0 : Math.PI, ckGlass('v')); for (let i = 0; i < 7; i++) lb(k, 0.62, 1.2, 0.04, blk, X - 0.7 + i * 0.86, 2.4, s * 0.96); ckRod(k, [X - 1.4, 1.9, s * 1.24], [X + 6, 1.9, s * 1.24], 0.025, yl); for (let i = 0; i < 5; i++) ckRod(k, [X - 1.4 + i * 1.85, 1.16, s * 1.24], [X - 1.4 + i * 1.85, 1.9, s * 1.24], 0.025, yl); for (const e of [-5.4, 5.7]) ckCyl(k, 0.17, 0.17, 0.4, 'x', blk, X + e * 1.12, 1, s * 0.7, 12); }
    ckFace(k, X - 1.58, 3.2, 0, 1.9, 0.8, Math.PI / 2, ckGlass('v')); lb(k, 0.4, 0.5, 2.6, yl, X + 6.3, 0.9, 0); ckCyl(k, 0.22, 0.26, 0.6, 'y', blk, X + 2.4, 3.5, 0, 14); for (const s of [-0.62, 0.62]) { ckCyl(k, 0.17, 0.17, 0.1, 'x', st, X + 5.82, 2.7, s, 18); ckCyl(k, 0.14, 0.14, 0.02, 'x', ckLit(0xfff0c8, 1.5), X + 5.9, 2.7, s, 18); } ckFace(k, X + 5.81, 2.0, 0, 1.1, 0.36, Math.PI / 2, ckName('0213', '', '#2f6f86')); }
  g.add(ckMerge(k)); const L = new THREE.PointLight(0xffe8b8, 0, 26, 1.8); L.position.set(LS_LX + 7.2, 3, 0); g.add(L); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0xffe8b8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8, fog: false })); sp.position.set(LS_LX + 6.2, 2.7, 0); sp.scale.setScalar(4); g.add(sp); g.userData = { L, sp }; return g;
}
const LS_COACH = 9, LS_LX = 13 + (LS_COACH - 1) * 16.2 + 14.9;   // 客車節數、車頭的位置
const LS_CARS = [[LS_LX, 6.4, 4], ...Array.from({ length: LS_COACH }, (_, i) => [13 + i * 16.2, 8, 4.1]), [0, 4.4, 1.05], [-10.6, 5, 3.5], [-21.4, 5, 3.5]];   // 車身:x、半長、高
function liushaScene() {
  const root = campaignGroup(scene); zmMats();
  for (const o of scene.children) if (o.isMesh && o.renderOrder === -2 && !o.userData.lsGround && o.geometry && o.geometry.type === 'PlaneGeometry') o.visible = false;
  const Y = ZM.ls = { w: 0, nw: 0, dn: 0, box: [] }, V = Y.V = { root };
  if (!NET.client) { Y.pen = NAV.pen = new Float32Array(NAV.nodes.length); NAV.penFor = NAV.nodes; Y.pk = -1; lsPen(); }
  // 沙牆:一大片捲過來的沙塵 (三層,慢慢翻動)
  { const tx = ckTex(1024, 256, (c, W, H) => { c.clearRect(0, 0, W, H); for (let i = 0; i < 560; i++) { const u = Math.pow(srand(), 0.8), y = H - u * H * 0.86, r = 16 + srand() * 52 * (1.15 - u * 0.5), v = 62 + srand() * 128 | 0, x = srand() * W; for (const o of [-W, 0, W]) { if (x + o < -r || x + o > W + r) continue; const q = c.createRadialGradient(x + o, y, 0, x + o, y, r); q.addColorStop(0, `rgba(${v + 30},${v * 0.95 + 8 | 0},${v * 0.74 | 0},${0.62 - u * 0.25})`); q.addColorStop(1, `rgba(${v + 10},${v * 0.86 | 0},${v * 0.66 | 0},0)`); c.fillStyle = q; c.fillRect(x + o - r, y - r, r * 2, r * 2); } } const f = c.createLinearGradient(0, H * 0.45, 0, H); f.addColorStop(0, 'rgba(150,122,90,0)'); f.addColorStop(1, 'rgba(150,122,90,1)'); c.fillStyle = f; c.fillRect(0, H * 0.45, W, H * 0.55); }); tx.wrapS = THREE.RepeatWrapping; tx.encoding = THREE.sRGBEncoding;
    V.wall = campaignGroup(root); V.wl = [0, 1, 2].map(i => { const q = tx.clone(); q.needsUpdate = true; q.wrapS = THREE.RepeatWrapping; q.repeat.set(1 + i * 0.4, 1); const m = new THREE.Mesh(new THREE.CylinderGeometry(300 + i * 16, 300 + i * 16, 120 + i * 26, 40, 1, true, -1.25, 2.5), new THREE.MeshBasicMaterial({ map: q, color: 0xb4a693, transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.BackSide })); m.position.set(-300, 48 + i * 10, 0); m.rotation.y = Math.PI / 2; m.renderOrder = 3 + (2 - i); m.frustumCulled = false; V.wall.add(m); return m; });
    // 三個光點 (彩蛋)
    V.eye = [[0, 16], [-10, 0], [10, 0]].map(([z, y]) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0xffe0b0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); s.position.set(-20, 62 + y, -60 + z); s.scale.setScalar(9); s.renderOrder = 8; V.wall.add(s); return s; }); }
  // 風向塔的紅燈、風向袋
  { const [x, z] = LS_TOWER; V.tl = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), new THREE.MeshBasicMaterial({ color: 0x5a1a10 })); V.tl.position.set(x, 17.5, z); root.add(V.tl); V.ts = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0xff4020, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); V.ts.position.copy(V.tl.position); V.ts.scale.setScalar(12); root.add(V.ts); V.sock = campaignGroup(root, x, 18.6, z); { const c = new THREE.CylinderGeometry(0.16, 0.42, 2.6, 14, 4, true); c.rotateZ(-Math.PI / 2); c.translate(-1.4, 0, 0); V.sock.add(new THREE.Mesh(c, MATS.lsClothA || std({ color: 0xa8583c, side: THREE.DoubleSide }))); } }
  // 流沙:一圈一圈往中間滑
  { const mk = () => { const c = makeCanvas(256, 256), g = c.getContext('2d'), im = g.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const dx = x / 128 - 1, dy = y / 128 - 1, a = Math.atan2(dy, dx), r = Math.hypot(dx, dy), q = r * (1.04 + 0.05 * Math.sin(a * 5 + 1) + 0.03 * Math.sin(a * 9)), k = clamp((1 - q) / 0.16, 0, 1), sw = 0.5 + 0.5 * Math.sin(r * 26 + a * 2 + Math.sin(a * 4) * 0.6), d = 0.4 + 0.3 * r + 0.17 * sw + (Math.random() - 0.5) * 0.06, i = (y * 256 + x) * 4; im.data[i] = 168 * d; im.data[i + 1] = 126 * d; im.data[i + 2] = 78 * d; im.data[i + 3] = 245 * k; } g.putImageData(im, 0, 0); return std({ map: canvasTex(c, { srgb: true, repeat: false }), transparent: true, depthWrite: false, roughness: 0.62, polygonOffset: true, polygonOffsetFactor: -2 }); };
    const m = MATS.lsPitM || (MATS.lsPitM = mk()); V.pit = LS_PIT.map(p => { const g = campaignGroup(root, p[0], 0.03, p[1]); g.scale.set(p[2] * 1.06, 1, p[3] * 1.06); const o = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), m); o.renderOrder = 1; o.receiveShadow = true; g.add(o); const w = new THREE.Mesh(new THREE.CircleGeometry(0.62, 32).rotateX(-Math.PI / 2), m); w.position.y = 0.012; w.renderOrder = 2; g.add(w); return { p, g, o, w }; }); }
  // 堵住巷口的沙丘
  { const g = new THREE.SphereGeometry(1, 40, 16, 0, TAU, 0, Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.min(1, Math.hypot(x, z)); P.setY(i, Math.pow(1 - r, 0.8) * (1 + 0.12 * Math.sin(x * 9 + z * 4))); } const U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) * 3, P.getZ(i) * 2); g.computeVertexNormals(); V.dune = new THREE.Mesh(g, MATS.lsDrift || std({ color: 0xc09c68 })); V.dune.position.set(20, -0.2, 9.5); V.dune.scale.set(12, 4.4, 5.4); V.dune.castShadow = V.dune.receiveShadow = true; root.add(V.dune); }
  // 定日鏡、集熱塔
  { const L = []; for (let i = 0; i < 60; i++) { const r = 11 + (i % 3) * 8, a = i * 2.399 + 0.4, x = LS_SOL[0] + Math.cos(a) * r * 1.05, z = LS_SOL[1] + 6 + Math.sin(a) * r * 0.86; if (x < 48 || x > 96 || z < 16 || z > 58 || lsPitAt(x, z) || L.length >= 20 || L.some(o => Math.hypot(o[0] - x, o[1] - z) < 5) || ZM.pts.some(p => Math.hypot(p.x - x, p.z - z) < 4) || MAPDEFS.liusha.zmCoop.relay.some(p => Math.hypot(p[0] - x, p[1] - z) < 4.5) || lsIn(LS_ROOM.hut.r, x, z, 3) || !boxFree(x, z, 1.4, 0.1, 2)) continue; L.push([x, z]); }
    const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.15, 2.6, 12), MATS.lsBlack, L.length), mir = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 2.2, 0.06), MATS.lsMirror, L.length), bk = new THREE.InstancedMesh(new THREE.BoxGeometry(2.8, 2, 0.08), MATS.lsBlack, L.length), o = new THREE.Object3D(), q = new V3(LS_SOL[0], 24, LS_SOL[1]), sd = new V3(...MAPDEFS.liusha.theme.sunDir).normalize(), bm = [];
    L.forEach(([x, z], i) => { o.position.set(x, 1.3, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); post.setMatrixAt(i, o.matrix); const c = new V3(x, 2.8, z), n = q.clone().sub(c).normalize().add(sd).normalize(); o.position.copy(c); o.lookAt(c.clone().add(n)); o.updateMatrix(); mir.setMatrixAt(i, o.matrix); o.position.addScaledVector(n, -0.07); o.updateMatrix(); bk.setMatrixAt(i, o.matrix); if (i % 2 === 0) bm.push(c); Y.box.push({ min: { x: x - 0.25, y: 0, z: z - 0.25 }, max: { x: x + 0.25, y: 3, z: z + 0.25 }, mat: 'metal' }); });
    for (const m of [post, mir, bk]) { m.castShadow = true; m.frustumCulled = false; root.add(m); } boxes.push(...Y.box); buildCollisionGrid();
    V.rec = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 3, 24), new THREE.MeshBasicMaterial({ color: 0x3a3026 })); V.rec.position.set(LS_SOL[0], 23.6, LS_SOL[1]); root.add(V.rec); V.rs = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0xfff0c0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); V.rs.position.copy(V.rec.position); V.rs.scale.setScalar(26); root.add(V.rs);
    V.bm = new THREE.MeshBasicMaterial({ color: 0xffe6a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }); V.beams = campaignGroup(root); for (const c of bm) { const d = q.clone().sub(c), g = new THREE.CylinderGeometry(0.3, 0.9, d.length(), 8, 1, true); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.clone().normalize()))); const m = new THREE.Mesh(g, V.bm); m.position.copy(c).addScaledVector(d, 0.5); V.beams.add(m); } }
  // 轉車台上報廢的機車頭:原本車頭卡在機車庫的門口
  { V.tt = campaignGroup(root, LS_TT[0], 0.06, LS_TT[1]); const k = new THREE.Group(), B = new Map(), put = (g, m, px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { const o = new THREE.Mesh(g, m); o.position.set(px, py, pz); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.castShadow = true; k.add(o); }; void B; lsWagon(put, 2, MATS_LS()); put(new THREE.BoxGeometry(14.6, 0.16, 3), MATS.lsBlack, 0, 0.05, 0); for (const s of [-0.72, 0.72]) put(new THREE.BoxGeometry(14.6, 0.12, 0.08), MATS.lsRail, 0, 0.18, s); k.scale.set(1.28, 1, 1); V.tt.add(ckMerge(k)); }
  // 避難的指引
  { const g = V.mark = campaignGroup(root), c = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 4), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85, depthTest: false, fog: false })); c.rotation.x = Math.PI; c.renderOrder = 9; g.add(c); g.visible = false; }
  // 飛沙
  { const n = LITE ? 500 : 1500, P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = Math.random(); V.dg = P; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); V.dust = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xe8cfa4, transparent: true, opacity: 0, depthWrite: false })); V.dust.frustumCulled = false; V.dust.visible = false; root.add(V.dust); }
  // 海燕號:擱在沙灘上,船頭朝著城裡
  { const s = bkShip(); s.position.set(-146, 0.5, 71); s.rotation.set(-0.16, 0.12, 0.05); s.userData.ramp && (s.userData.ramp.visible = false); if (s.userData.L) s.userData.L.intensity = 0; root.add(s); }
  ZM.truck = lsTrain(); root.add(ZM.truck); ZM.truckOff = 0; ZM.truckVis = null; lsEndTick(); root.traverse(o => { if (o.geometry && o.material && o.material.vertexColors) lsWhite(o.geometry); }); return { root, shade: 0.66, animate() {} };
}
const MATS_LS = () => { const o = Object.create(MATS); return o; };
function lsPen() {
  const Y = ZM.ls; if (!Y || !Y.pen || NAV.pen !== Y.pen) return; const k = (ZM.stage >= 5 ? 1 : 0) + (Y.tr ? 2 : 0) + (ZM.stage > 10 || ZM.stage === 10 && !ZM.finEnd ? 4 : 0); if (Y.pk === k) return; Y.pk = k; const B = lsBodies();
  NAV.nodes.forEach((n, i) => { let v = 0; const p = lsPitAt(n.x, n.z); if (p && !LS_PLANK.some(r => lsIn(r, n.x, n.z, 0.1))) v = 60; if (B.some(b => lsIn(b, n.x, n.z, 0.9))) v = 400; NAV.pen[i] = v; });
}
// 會動的大車身 [x1, z1, x2, z2, 高]:火車、轉過去的機車
function lsBodies() {
  const Y = ZM.ls, L = []; if (ZM.stage > 10 || ZM.stage === 10 && !ZM.finEnd) L.push([LS_TT[0] - 1.6, LS_TT[1] - 7.2, LS_TT[0] + 1.6, LS_TT[1] + 7.2, 3.6]);
  if (Y.tr && ZM.truck && !ZM.outro) for (const [x, h, H] of LS_CARS) L.push([ZM.truck.position.x + x - h, LS_TZ - 1.45, ZM.truck.position.x + x + h, LS_TZ + 1.45, H]); return L;
}
function lsShove() {
  const B = lsBodies(); if (!B.length) return; for (const a of actors) { if (!a.alive || a.zBd || a.pos.y > 3 || (NET.client && a !== player)) continue; for (const b of B) if (lsIn(b, a.pos.x, a.pos.z, 0.4)) { const d = [a.pos.x - b[0], b[2] - a.pos.x, a.pos.z - b[1], b[3] - a.pos.z], thin = b[2] - b[0] > b[3] - b[1], k = thin ? (a.pos.z > (b[1] + b[3]) / 2 ? 3 : 2) : d[0] < d[1] ? 0 : 1; if (k === 3) a.pos.z = b[3] + 0.45; else if (k === 2) a.pos.z = b[1] - 0.45; else if (k === 0) a.pos.x = b[0] - 0.45; else a.pos.x = b[2] + 0.45; } }
}
function lsBoxes() {   // 停好之後才有碰撞 (子彈、視線)
  const Y = ZM.ls, k = (lsParked() ? 1 : 0) + (ZM.stage > 10 || ZM.stage === 10 && !ZM.finEnd ? 2 : 0); if (Y.bk === k) return; Y.bk = k; let n = 0; for (const b of Y.dyn || []) { const i = boxes.indexOf(b); if (i >= 0) { boxes.splice(i, 1); n++; } const j = Y.box.indexOf(b); if (j >= 0) Y.box.splice(j, 1); }
  Y.dyn = []; const L = lsBodies(); if (k) for (const b of L) { const tr = b[1] === LS_TZ - 1.45; if (tr && !(k & 1)) continue; Y.dyn.push({ min: { x: b[0], y: 0, z: b[1] }, max: { x: b[2], y: b[4], z: b[3] }, mat: 'metal' }); } boxes.push(...Y.dyn); Y.box.push(...Y.dyn); if (n || Y.dyn.length) buildCollisionGrid();
}
const lsParked = () => lsOn() && lsLast() && !ZM.finEnd && !ZM.outro;

// 補給列車:倒數最後 9 秒從沙漠開進站 → 停在月台 → 全員上車後開走
function lsEndTick() {
  const g = ZM.truck, t = game.time, Y = ZM.ls; if (!g || !Y) return; const V = Y.V, P = ZM.pts && ZM.pts.length ? ZM.pts[ZM.pts.length - 1] : null, X = P ? 100 : 100, run = !!P && lsLast(), left = run ? (ZM.finEnd ? ZM.finEnd - t : 0) : 99, u = clamp(1 - left / LS_ARR, 0, 1), e = 1 - (1 - u) ** 2.2;
  Y.tr = run && u > 0 ? 1 : 0; g.visible = !!Y.tr; let x = X + 330 * (1 - e); if (ZM.outro) { const q = Math.max(0, t - ZM.outro.t0 - 0.9); x = X + q * q * 1.9; }
  g.position.set(x, 0.06, LS_TZ); g.rotation.set(0, 0, 0); g.userData.L.intensity = Y.tr ? 1.6 : 0; g.userData.sp.material.opacity = Y.tr ? 0.7 : 0; if (!Y.tr) return;
  const mv = u < 1 || ZM.outro; if (!V.h1) { V.h1 = 1; Snd.play('bkHorn', { pos: new V3(X + 60, 3, LS_TZ), vol: 1.2, rate: 1.5, range: 200, curve: 0.5, rev: 0.6 }); }
  if (t > (V.rs2 || 0) && nearCam(g.position, 130)) { V.rs2 = t + (mv ? 0.5 : 1.1); Snd.play('zRotor', { pos: g.position.clone().add(new V3(11, 1, 0)), vol: mv ? 0.9 : 0.5, rate: mv ? 0.42 : 0.3, range: 60, curve: 1 }); if (mv && Math.random() < 0.7) Snd.play('zDoor', { pos: g.position.clone(), vol: 0.4, rate: 0.5, range: 50 }); }
  if (Math.random() < 0.7) PS.soft.spawn(new V3(g.position.x + LS_LX + 2.4, 3.9, LS_TZ), new V3(rand(-0.5, 0.5) - (mv ? 1 : 0), rand(1.4, 2.4), rand(-0.3, 0.3)), [0.16, 0.15, 0.14], rand(1, 2), 0.3, 1.8, 0.5, -0.03, 0.5);
  if (mv) for (let i = 0; i < 3; i++) PS.soft.spawn(new V3(g.position.x + rand(-26, 18), 0.3, LS_TZ + (Math.random() < 0.5 ? -1.7 : 1.7)), new V3(rand(-1, 1), rand(0.4, 1.4), rand(-1.6, 1.6)), [0.72, 0.56, 0.36], rand(0.7, 1.4), 0.4, 2, 0.4, 0, 0.6);
}
function lsOutroCam(O) {
  const k = game.time - O.t0, x = ZM.truck.position.x; for (const a of actors) if (a.zkind && a.model && a.alive) a.model.visible = true;
  if (k < 3) { camera.position.set(121 - k * 0.5, 1.9 + k * 0.1, -18.3); camera.lookAt(105 + k * 1.6, 2.5, LS_TZ); }   // 月台上:車廂一節一節經過
  else { const q = k - 3; camera.position.set(x - 52, 17 + q * 1.6, LS_TZ + 17 - q); camera.lookAt(x + 78, 1, LS_TZ - 2); } return true;   // 從後上方看整列車往沙漠裡延伸
}

// ---------------------------------------------------------------------
//  主機
// ---------------------------------------------------------------------
function lsStorm(t) { const Y = ZM.ls; Y.w = t; Y.rise = 0; NET.ev({ t: 'lsw', w: r2n(t) }); }
function lsHost(dt) {
  if (!lsOn()) return; const Y = ZM.ls, t = game.time; if (game.state !== 'live' || zmCine() || ZM.outro) return; const sv = zmSv(), st = ZM.stage;
  lsPen();
  if (!Y.nw) { if (st >= 1) Y.nw = t + 12; }
  else if (Y.w && t > Y.w + LS_LEN) { Y.w = 0; Y.nw = t + rand(74, 96); Y.rise = 3 + Math.round(zmN() / 2); Y.rT = t + 1; }
  else if (!Y.w && t > Y.nw) { if (bdReady() || (lsLast() && ZM.finEnd && ZM.finEnd - t < LS_LEN + 4) || (lsLast() && !ZM.finEnd)) Y.nw = t + 6; else lsStorm(t); }
  const k = lsK();
  if (k > 0.5 && t > (Y.hT || 0)) { Y.hT = t + 1; for (const a of sv) if (a.alive && !a.downed && !a.zBd && !a.zCaged && a.hp > 25 && !lsRoofed(a)) applyDamage(a, null, a.isBot ? 1 : 2, 'chest', '沙暴', 1, new V3(-1, 0, 0), true); if (!ZM.finEnd) ZM.hordeT = Math.max(ZM.hordeT, Y.w + LS_LEN + 3); }
  // 沙暴過後:附近的沙地裡爬出來
  if (Y.rise > 0 && t > Y.rT) { Y.rT = t + 0.45; Y.rise--; const S = sv.filter(zmStanding), s = S.length ? pick(S) : null; if (s) for (let i = 0; i < 24; i++) { const a = Math.random() * TAU, r = rand(9, 17), x = s.pos.x + Math.cos(a) * r, z = s.pos.z + Math.sin(a) * r, n = nearestNode(x, z, 0); if (!n || Math.hypot(n.x - x, n.z - z) > 1.6 || n.c !== zmComp(s.pos.x, s.pos.z) || lsPitAt(x, z) || LS_SAFE.some(q => lsIn(q, x, z, 0.5)) || !boxFree(x, z, 0.6, 0.1, 1.8) || lsBodies().some(b => lsIn(b, x, z, 1)) || (MAPDEFS.liusha.zmGates.some((g, j) => !ZM.gates[j].open && lsNeed(x, z) > ZM.stage))) continue; const o = zmFreeCommon(); if (o) zmSpawnAt(o, { x, y: 0, z, mud: 1 }, true); break; } }
  // 流沙
  for (const a of actors) {
    if (!a.alive || a.isHostage || a.zBd || a.zCaged) { a.lsK = 0; continue; } if (a.zkind) continue; const p = lsPit(a);
    if (!p) { if (a.lsK) a.lsK = Math.max(0, a.lsK - dt * 1.6); continue; }
    if (a.downed) { lsOut(a); continue; } if (a.onGround) a.lsK = Math.min(1, (a.lsK || 0) + dt / (a.isBot ? 11 : 6.5));
    if (a.isBot && t > (a.lsJ || 0)) { a.lsJ = t + 0.3; lsWriggle(a, 0.32); a.lsK = Math.max(0, a.lsK - 0.03); }
    if (a.lsK >= 1 && t > (a.lsD || 0)) { a.lsD = t + 0.5; applyDamage(a, null, 8, 'chest', '流沙', 1, new V3(0, -1, 0), true); }
  }
  for (const z of actors) if (z.zkind && z.alive && (z.lsK || 0) >= 1) { z.lsK = 0; killActor(z, null, '流沙'); }
  // 沒在追人的感染者:全都朝著沙漠
  if (t > (Y.fT || 0)) { Y.fT = t + 1; for (const z of actors) if (z.zkind === 'common' && z.alive && z.zst === 'idle') { const d = Math.atan2(Math.sin(-Math.PI / 2 - z.yaw), Math.cos(-Math.PI / 2 - z.yaw)); z.yaw += d * 0.5; } }
}
function lsAdvance(N, t) {
  if (!lsOn()) return; const i = ZM.pts.indexOf(N), k = Math.ceil(zmN() / 4), R = (n, x) => Array.from({ length: n }, () => x);
  if (['duo', 'sync', 'switch', 'relay'].includes(N.kind) || N.kind === 'key') zmLoot(N, [...R(k, ['med']), ...R(2 * k, ['ammo'])], 1.5, 4);
  if (i === 5) for (const a of actors) a.lsK = 0;
  if (i === 12) zmLoot({ x: 96, y: 0, z: -16.6 }, [...R(2 * k, ['med']), ...R(3 * k, ['ammo']), ['nade', 'he'], ['nade', 'he']], 1, 5);
}
// 沙暴裡的感染者:附近沒有人、最近也沒有人開槍,就停在原地
function lsLure(z) {
  if (!lsOn() || ZM.finEnd || z.zkind === 'brute' || z.zMut || lsK() < 0.45) return null; const t = game.time;
  if (zmSv().some(s => { if (!s.alive || s.zBd) return false; const d = Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z); return d < 7 || (d < 24 && t - (s.lastShot || -99) < 1.4); })) return null;
  const a = z.nid * 2.4 + Math.floor(t / 4), x = z.pos.x + Math.cos(a) * 1.4, w = z.pos.z + Math.sin(a) * 1.4; return { lure: 1, alive: true, zBile: 0, vel: new V3(), pos: new V3(x, z.pos.y, w) };
}
function lsRise(z) { z.stunT = Math.max(z.stunT || 0, game.time + 0.8); lsRiseFx(z); NET.ev({ t: 'lsr', i: z.nid }); }
function lsRiseFx(z) { z.lsUp = game.time; lsPuff(z.pos.x, z.pos.z, 18, 3.2); if (nearCam(z.pos, 40)) Snd.play('lsSand', { pos: z.pos.clone(), vol: 1, range: 16 }); }
function lsPuff(x, z, n, v) { if (!nearCam(new V3(x, 0, z), 45)) return; for (let i = 0; i < n; i++) PS.soft.spawn(new V3(x + rand(-0.5, 0.5), rand(0, 0.3), z + rand(-0.5, 0.5)), new V3(rand(-1.2, 1.2), rand(0.4, v), rand(-1.2, 1.2)), [0.76, 0.6, 0.4], rand(0.6, 1.2), 0.14, 0.6, 0.6, 0.6, 0.4); }

// ---------------------------------------------------------------------
//  互動:把陷進流沙的隊友拉上來
// ---------------------------------------------------------------------
function lsNear(p) {
  if (!lsOn() || !p.alive || p.downed || p.zmPin || p.zBd || lsPit(p)) return null; let b = null, bd = 3.4;
  for (const a of zmSv()) { if (a === p || !a.alive || a.downed || !lsPit(a) || (a.lsK || 0) < 0.12) continue; const d = Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z); if (d < bd) { bd = d; b = a; } } return b;
}
function lsUse(p) { if (NET.client) NET.send({ t: 'lsu' }); else lsPull(p); }
function lsPull(a) { const v = lsNear(a); if (!v) return false; lsOut(v, a); hintA(a, '把 ' + v.name + ' 拉出流沙', 1.6); hintA(v, a.name + ' 把你拉了上來', 1.8); a.zHelp = (a.zHelp | 0) + 1; Snd.play('lsSand', { pos: v.pos.clone(), vol: 1, range: 14 }); return true; }
const lsShelter = (x, z) => { let b = null, bd = 1e9; for (const r of LS_SAFE) { if (r[5] > ZM.stage) continue; const px = clamp(x, r[0] + 1.6, r[2] - 1.6), pz = clamp(z, r[1] + 1.4, r[3] - 1.4), d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; b = { r, x: px, z: pz, d }; } } return b; };
function lsBot(b) {
  if (!lsOn() || b.downed || b.zmPin || bdReady()) return false; const t = game.time, G = b.curGoal, Y = ZM.ls;
  const go = (x, z, tag) => { if (!G || G.ls !== tag || (!b.path && t > (b.zxRe || 0))) { b.zxRe = t + 1; b.curGoal = { p: [x, z], ls: tag, zxRun: 1 }; setBotGoal(b, x, z); } return true; };
  const v = zmSv().find(a => a !== b && a.alive && !a.downed && !a.isBot && (a.lsK || 0) > 0.3 && lsPit(a) && Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < 20);
  if (v && !lsPit(b) && zmSv().filter(s => s.isBot && zmStanding(s)).sort((p, q) => Math.hypot(p.pos.x - v.pos.x, p.pos.z - v.pos.z) - Math.hypot(q.pos.x - v.pos.x, q.pos.z - v.pos.z))[0] === b) { if (lsNear(b) === v) { lsPull(b); return true; } const e = lsEdge(lsPit(v), v.pos.x, v.pos.z); return go(e.x, e.z, 'pull' + v.nid); }
  // 沙暴:附近的真人躲進去了才跟著躲
  if (Y.w && lsTau() < LS_DUR - 2 && !(G && G.revive) && !ZM.puz && !ZM.finEnd) { if (!b.lsH) { const h = lsShelter(b.pos.x, b.pos.z); b.lsH = h && h.d < 30 ? [clamp(h.x + rand(-1.4, 1.4), h.r[0] + 1, h.r[2] - 1), clamp(h.z + rand(-1.4, 1.4), h.r[1] + 1, h.r[3] - 1)] : 0; } const P = zmLead(b); if (b.lsH && (!P || lsRoofed(P) || Math.hypot(P.pos.x - b.lsH[0], P.pos.z - b.lsH[1]) < 16)) return lsRoofed(b) && Math.hypot(b.pos.x - b.lsH[0], b.pos.z - b.lsH[1]) < 2.6 ? (b.curGoal = { p: b.lsH, ls: 'in', at: 1 }, b.path = null, b.holdUntil = t + 0.5, true) : go(b.lsH[0], b.lsH[1], 'storm'); } else if (!Y.w) b.lsH = null;
  if (G && G.ls) { b.curGoal = null; b.path = null; } return false;
}

// ---------------------------------------------------------------------
//  每一格 (主機 + 客人)
// ---------------------------------------------------------------------
function lsVis(dt) {
  if (!lsOn()) return; const Y = ZM.ls, V = Y.V, t = game.time, cp = camera.position, live = game.state === 'live' && !zmCine(), k = lsK(), tau = lsTau(), st = ZM.stage, p = player;
  if (!ZM.outro) { lsBoxes(); lsShove(); } if (NET.client) for (const a of actors) if (!a.zkind && a.lsKn != null) a.lsK = (a.lsK || 0) + (a.lsKn - (a.lsK || 0)) * Math.min(1, dt * 9);
  // 感染者在每一台電腦上自己往下沉
  for (const z of actors) { if (!z.zkind) { if (z.lsK > 0.02 && z.model && z !== p) z.model.position.y = z.pos.y - 1.05 * z.lsK; continue; } if (!z.alive) { if (z.lsK) z.lsK = 0; continue; } const q = lsPit(z); z.lsK = q && z.onGround !== false ? Math.min(1, (z.lsK || 0) + dt / (z.zkind === 'brute' ? 60 : 5)) : Math.max(0, (z.lsK || 0) - dt * 1.4); if (z.model && z.lsK) z.model.position.y = z.pos.y - 1.7 * z.lsK; if (z.lsUp && z.model) { const u = (t - z.lsUp) / 1; if (u >= 1) z.lsUp = 0; else if (u > 0) z.model.position.y = z.pos.y - 1.75 * (1 - u) * (1 - u); } }
  // 沙牆與霧
  const ind = Math.max(lsRoofed({ pos: cp }) ? 0.95 : 0, ENV.roof ? 0.6 : 0, ENV.indoor || 0), kf = k * (1 - ind * 0.8), w = Y.w && tau > -LS_WARN ? sst(-LS_WARN, -LS_WARN + 3, tau) * (1 - sst(-1, 1.5, tau)) : 0;
  V.wall.visible = w > 0.01; if (V.wall.visible) { const d = 14 + 420 * Math.pow(clamp(-tau / LS_WARN, 0, 1), 1.15); V.wall.position.set(cp.x + d, 0, cp.z * 0.7); V.wl.forEach((m, i) => { m.material.opacity = w * (0.98 - i * 0.12); m.material.map.offset.x = t * (0.004 + i * 0.003) * (i % 2 ? -1 : 1); }); const f = tau > -7 && tau < -4.6 ? Math.sin((tau + 7) / 2.4 * Math.PI) : 0; for (const s of V.eye) s.material.opacity = f * 0.5; }
  V.fc = V.fc || new THREE.Color(0xb08a58).convertSRGBToLinear(); scene.fog.density = CUR_THEME.fogD * (ZM.outro ? 0.7 : 1) + 0.15 * kf; scene.fog.color.copy(FOG_COLOR).lerp(V.fc, kf * 0.85);
  const el = zmEl('lsVeil', 'position:fixed;inset:0;z-index:4;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,rgba(186,146,92,.28) 0%,rgba(172,130,78,.72) 100%)'); el.style.opacity = ZM.outro || !inGame() ? 0 : (kf * 0.85).toFixed(3);
  // 天空也被蓋住
  if (!V.veil) { V.veil = new THREE.Mesh(new THREE.SphereGeometry(140, 20, 12), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false, fog: false })); V.veil.renderOrder = 7; V.veil.frustumCulled = false; V.root.add(V.veil); } V.veil.visible = kf > 0.01; V.veil.position.copy(cp); V.veil.material.color.copy(scene.fog.color); V.veil.material.opacity = kf * 0.96;
  // 飛沙的線條:平常就有一點風
  { const m = V.dust, a = (0.1 + 0.6 * k) * (1 - ind); m.visible = a > 0.03; m.material.opacity = a; if (m.visible) { V.dx = (V.dx || 0) + dt * (5 + 26 * k); const P = m.geometry.attributes.position, A = P.array, S = V.dg, n = S.length / 3, L = 0.12 + 1.2 * k; for (let i = 0; i < n; i++) { const x = cp.x - 14 + (((S[i * 3] * 28 - V.dx * (0.7 + S[i * 3 + 1] * 0.6) - cp.x) % 28) + 28) % 28, y = 0.05 + (S[i * 3 + 1] ** (k > 0.1 ? 1.2 : 2.4)) * 6 + Math.sin(t * 2 + i) * 0.1, z = cp.z - 14 + (((S[i * 3 + 2] * 28 + Math.sin(t * 0.7 + i) * 0.6 - cp.z) % 28) + 28) % 28, o = i * 6; A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = x + L; A[o + 4] = y + 0.02; A[o + 5] = z + 0.03; } P.needsUpdate = true; } }
  if (Y.w && live) { if (tau < 2 && t > (V.hn || 0)) { V.hn = t + 5; Snd.play('lsHorn', { pos: new V3(LS_TOWER[0], 14, LS_TOWER[1]), vol: 1.4, range: 260, curve: 0.35, rev: 0.6 }); } if (k > 0.05 && t > (V.gs || 0)) { V.gs = t + 2; Snd.play('yGust', { vol: 1 * k * (1 - ind * 0.5), rate: rand(0.7, 0.95), rev: 0.2 }); } if (tau > -1 && tau < 1.4) shake = Math.max(shake, 0.12 * (1 - ind)); if (V.sw !== Y.w) { V.sw = Y.w; HUD.hint('風向塔響了 — 沙暴 12 秒後到，快找地方躲！', 3.4); } }
  { const on = !!Y.w && Math.sin(t * 7) > 0; V.tl.material.color.setHex(on ? 0xff5030 : 0x5a1a10); V.ts.material.opacity = on ? 0.8 : 0; V.sock.rotation.set(0, Math.sin(t * 1.3) * 0.2, (0.5 - 0.4 * Math.max(k, w * 0.7)) + Math.sin(t * 5) * 0.06); }
  // 流沙的紋路、抽乾、堵路的沙丘
  for (const q of V.pit) { const dry = q.p[4] && st >= q.p[4], g = q.dr = clamp((q.dr || 0) + (dry ? dt / 3 : -dt), 0, 1); q.g.visible = g < 1; q.o.rotation.y -= dt * 0.12; q.w.rotation.y -= dt * 0.3; q.g.scale.set(q.p[2] * 1.06 * (1 - g * 0.6), 1, q.p[3] * 1.06 * (1 - g * 0.6)); }
  { V.dq = clamp((V.dq == null ? (st >= 5 ? 1 : 0) : V.dq) + (st >= 5 ? dt / 4 : 0), 0, 1); V.dune.visible = V.dq < 1; V.dune.scale.y = 4.4 * (1 - V.dq) + 0.02; if (V.dq > 0 && V.dq < 1 && Math.random() < 0.6) lsPuff(rand(12, 28), rand(7, 12), 2, 1.6); }
  // 集熱塔
  { V.sn = clamp((V.sn == null ? (st >= 7 ? 1 : 0) : V.sn) + (st >= 7 ? dt / 2.5 : 0), 0, 1); const s = V.sn * (1 - k * 0.9); V.rec.material.color.setRGB(0.05 + 3 * s, 0.04 + 2.7 * s, 0.03 + 2 * s); V.rs.material.opacity = 0.85 * s; V.bm.opacity = 0.075 * s; V.beams.visible = s > 0.01; if (st >= 7 && !V.sx) { V.sx = 1; if (live) Snd.play('zRotor', { vol: 0.5, rate: 0.9 }); } }
  // 轉車台
  { const u = st > 10 || st === 10 && !ZM.finEnd ? 1 : st === 10 && ZM.finEnd ? clamp((t - ZM.finT0) / Math.max(1, ZM.finEnd - ZM.finT0), 0, 1) : 0; V.tt.rotation.y = u * Math.PI / 2; if (u > 0 && u < 1) { if (t > (V.tn || 0)) { V.tn = t + 1.7; const q = new V3(LS_TT[0], 1, LS_TT[1]); Snd.play('metroRumble', { pos: q, vol: 0.8, rate: 0.7, range: 60, curve: 0.8, rev: 0.4 }); Snd.play('zDoor', { pos: q, vol: 0.8, rate: 0.4, range: 60, curve: 0.8 }); } if (Math.random() < 0.3) { const a = rand(0, TAU); PS.add.spawn(new V3(LS_TT[0] + Math.cos(a) * 7.8, 0.2, LS_TT[1] + Math.sin(a) * 7.8), new V3(rand(-1, 1), rand(0.6, 2), rand(-1, 1)), [1, 0.7, 0.3], 0.5, 0.05, 0.02, 1, 0.6, 0.3); } } }
  if (p && p.alive && lsPit(p) && p.lsK > 0.1 && Math.random() < 0.3) PS.soft.spawn(new V3(p.pos.x + rand(-0.5, 0.5), 0.1, p.pos.z + rand(-0.5, 0.5)), new V3(rand(-0.4, 0.4), rand(0.2, 0.8), rand(-0.4, 0.4)), [0.72, 0.56, 0.36], 0.5, 0.1, 0.4, 0.5, 0.5, 0.4);
  const h = Y.w && live && p && p.alive && !p.zBd && !lsRoofed(p) && tau < LS_DUR - 3 ? lsShelter(p.pos.x, p.pos.z) : null; V.mark.visible = !!h; if (h) { V.mark.position.set(h.x, 2.6 + 0.2 * Math.sin(t * 5), h.z); V.mark.rotation.y = t * 2; } lsBar(h, tau);
}
function lsBar(h, tau) {
  const el = zmEl('lsBar', 'position:fixed;left:50%;top:min(150px,23vh);transform:translateX(-50%);z-index:6;pointer-events:none;text-align:center;font:700 20px/1.5 system-ui,sans-serif;color:#ffe08a;text-shadow:0 1px 4px #000,0 0 14px #000a;white-space:nowrap'), p = player, live = p && p.alive && !p.downed && inGame() && game.state === 'live' && !zmCine() && !p.zBd, pit = live && lsPit(p); let s = '';
  if (pit) { const n = Math.round((p.lsK || 0) * 10); s = `<span style="color:#ff9a5a">陷進流沙了！連按${TOUCH.on ? '跳躍鍵' : '空白鍵'}掙扎，或叫隊友拉你</span><br><span style="font-size:15px;letter-spacing:2px">${'■'.repeat(n)}${'□'.repeat(10 - n)}</span>`; }
  else if (live && ZM.ls.w && tau < LS_DUR) { const safe = lsRoofed(p), q = Math.max(0, Math.ceil(-tau)), e = Math.max(0, Math.ceil(LS_DUR - tau)); s = safe ? `<span style="color:#9fe86a">${q ? `沙暴 ${q} 秒後到 · 這裡很安全` : `沙暴還有 ${e} 秒 · 待在裡面，或趁牠們看不見時前進`}</span>` : (q ? `沙暴 ${q} 秒後到 — 找地方躲！` : `<span style="color:#ff9a5a">沙暴 ${e} 秒</span> — 牠們也看不見，不開槍就能繞過去`) + (h ? `<br><span style="font-size:15px">最近的遮蔽：${h.r[4]} ${Math.round(h.d) + 1} 公尺 · 跟著黃色箭頭</span>` : ''); }
  el.style.display = s ? 'block' : 'none'; if (el._s !== s) { el._s = s; el.innerHTML = s; }
}

// ---------------------------------------------------------------------
//  HUD、連線、任務物件
// ---------------------------------------------------------------------
function lsHudBits(p, bits) {
  if (!lsOn()) return; const v = lsNear(p); if (v) { bits.unshift(`<b style="color:#ffc27a">按 E 把 ${esc(v.name)} 拉出流沙</b>`); return; }
  const o = zmSv().find(a => a !== p && a.alive && !a.downed && (a.lsK || 0) > 0.25 && lsPit(a)); if (o && p.alive) bits.unshift(`<b style="color:#ffc27a">${esc(o.name)} 陷進流沙 · ${Math.round(Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z))} 公尺</b>`);
}
const lsNet = () => { const Y = ZM.ls; return Y ? [r2n(Y.w), zmSv().filter(a => a.lsK > 0.01).map(a => [a.nid, r2n(a.lsK)])] : 0; };
function lsFromNet(X) { const Y = ZM.ls; if (!X || !Y) return; Y.w = X[0]; const m = new Map(X[1]); for (const a of actors) if (!a.zkind) a.lsKn = m.get(a.nid) || 0; }
function lsNetIn(a, d) { if (d.t === 'lsj') { if (lsOn() && a.alive && !a.downed) lsStruggle(a); return true; } if (d.t === 'lsu') { if (lsOn()) lsPull(a); return true; } return false; }
function lsNetEv(d) { if (d.t === 'lsw') { if (ZM.ls) ZM.ls.w = d.w; return true; } if (d.t === 'lsr') { const z = actors[d.i]; if (z && ZM.ls) lsRiseFx(z); return true; } return false; }
function lsActProp(P) { if (P.kind === 'truck') P.y = topGround(P.x, P.z); return false; }   // 用 rigs.js 的模型
// 轉轍器:底座、長柄、紅綠標誌
function lsThrow(g, c) {
  const M = RIG.m(), k = new THREE.Group(); lb(k, 1.1, 0.12, 0.5, MATS.lsWood || M.wood, 0, 0.06, 0); lb(k, 0.36, 0.3, 0.3, M.blk, 0, 0.26, 0); ckCyl(k, 0.2, 0.2, 0.12, 'x', M.st, 0.24, 0.4, 0, 18); ckCyl(k, 0.035, 0.035, 1.5, 'y', M.blk, -0.4, 0.8, 0, 10); lb(k, 0.34, 0.34, 0.03, M.wht, -0.4, 1.6, 0); g.add(ckMerge(k));
  const v = c.lever = new THREE.Group(); v.position.set(0.24, 0.42, 0); g.add(v); lb(v, 0.05, 1.05, 0.05, M.st, 0, 0.52, 0); lb(v, 0.07, 0.24, 0.07, M.red, 0, 1.05, 0); c.lamp = lb(g, 0.16, 0.16, 0.05, std({ color: 0xff3020, emissive: 0xff2010, emissiveIntensity: 2 }), -0.4, 1.6, 0.02);
}
