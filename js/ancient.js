'use strict';
// ======================================================================
//  第十六章的古代物件:木造古船、火盆、水輪、石造的機關外觀、裝火油的陶甕
//  古城裡的機關只靠火、水的重量、絞盤與繩子;沒有電、警報器、鐵櫃
// ======================================================================
const ancOn = () => CUR_MAP === 'tuichao' || (game && game.mode === 'zm' && game.map === 'tuichao');
function ancMats() {
  const M = MATS;
  if (!M.ancPlank) rfPaint('ancPlank', 512, 512, c => {   // 泡了三千年的船板:一條一條、釘孔、縫船的繩子
    c.fillStyle = '#4e4030'; c.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 8; r++) { const y = r * 64; c.fillStyle = ['#5a4a36', '#473a2b', '#625240', '#50422f'][r % 4]; c.fillRect(0, y + 2, 512, 60); for (let i = 0; i < 70; i++) { c.fillStyle = i % 3 ? '#2a201670' : '#8a785840'; c.fillRect(srand() * 512, y + 4 + srand() * 56, 30 + srand() * 170, 1 + srand() * 1.6); } c.fillStyle = '#120d08'; c.fillRect(0, y, 512, 3.5); const j = (r * 197) % 512; c.fillRect(j, y, 3, 64); for (let x = 20; x < 512; x += 56) { c.strokeStyle = '#8f7c5a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y - 7); c.lineTo(x + 8, y + 9); c.moveTo(x + 8, y - 7); c.lineTo(x, y + 9); c.stroke(); } }
    for (let i = 0; i < 60; i++) { c.fillStyle = '#26321e70'; c.fillRect(srand() * 512, srand() * 512, 3 + srand() * 9, 30 + srand() * 130); } for (let i = 0; i < 420; i++) { const x = srand() * 512, y = srand() * 512, r = 1 + srand() * 2.6; c.fillStyle = '#a39c86a0'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.fillStyle = '#2a261e'; c.beginPath(); c.arc(x, y, r * 0.4, 0, TAU); c.fill(); }
  }, false, { roughness: 0.88, side: THREE.DoubleSide });
  if (!M.ancEye) { rfPaint('ancEye', 256, 256, c => { c.clearRect(0, 0, 256, 256); c.fillStyle = '#d9cba6'; c.beginPath(); c.moveTo(8, 128); c.quadraticCurveTo(128, 12, 248, 128); c.quadraticCurveTo(128, 244, 8, 128); c.fill(); c.lineWidth = 12; c.strokeStyle = '#1b1510'; c.stroke(); c.fillStyle = '#1f6a74'; c.beginPath(); c.arc(128, 128, 56, 0, TAU); c.fill(); c.fillStyle = '#0c0806'; c.beginPath(); c.ellipse(128, 128, 14, 48, 0, 0, TAU); c.fill(); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { c.fillStyle = '#000'; c.beginPath(); c.arc(srand() * 256, srand() * 256, 1 + srand() * 4, 0, TAU); c.fill(); } }, false, { roughness: 0.9, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }); }
  if (!M.ancStone) { gcMats(); for (const [k, q] of [['ancStone', 'gcTrim'], ['ancSand', 'gcSand']]) { const m = M[k] = std({ color: 0xffffff, map: M[q].map, normalMap: M[q].normalMap || null, roughness: 0.92 }); m.color.copy(M[q].color); } }   // 城區的石材要頂點色,單獨的物件用這兩個
  if (!M.ancRope) M.ancRope = std({ color: 0x8a7650, roughness: 1 });
  if (!M.ancFlame) M.ancFlame = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
}
// 古船:圓底木殼、捲起來的船首尾柱、船眼、肋骨、斷桅。u0–u1 是只畫哪一段 (斷成兩截用),gap 是船殼上破掉的比例
function ancShip(x, y, z, ry, o = {}) {
  ancMats(); const L = o.L || 13, B = o.B || L * 0.3, H = o.H || L * 0.17, u0 = o.u0 || 0, u1 = o.u1 || 1, N = Math.max(6, Math.round(26 * (u1 - u0))), S = 14, R = ckRnd(o.seed || Math.round(Math.abs(x * 7 + z * 13)) + 5), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(o.roll || 0, ry, o.pitch || 0, 'YXZ');
  const half = u => B / 2 * Math.pow(Math.max(0, Math.sin(Math.PI * clamp(u, 0, 1))), 0.6), e = u => Math.abs(2 * u - 1), keel = u => H * 0.62 * Math.pow(e(u), 4), top = u => H + H * 0.85 * Math.pow(e(u), 3), pt = (u, s, k = 1) => { const a = s * Math.PI / 2; return [L * (u - 0.5), keel(u) + (top(u) - keel(u)) * (1 - Math.cos(a)), half(u) * Math.sin(a) * k]; };
  const P = [], U = [], I = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= S; j++) { const u = u0 + (u1 - u0) * i / N, s = j / S * 2 - 1; P.push(...pt(u, s)); U.push(L * u / 4, j / S * Math.max(1, B / 2.4)); }
  for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { if (R() < (o.gap == null ? 0.1 : o.gap) && Math.abs(j - S / 2 + 0.5) > 2) continue; const a = i * (S + 1) + j, b = a + S + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); G.computeVertexNormals(); const h = new THREE.Mesh(G, MATS.ancPlank); g.add(h);
  const tube = (L2, r, m = MATS.gcWood, seg = 14) => g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L2.map(q => new V3(...q))), seg, r, 6, false), m)), r0 = L * 0.007 + 0.035;
  for (let i = 1; i < N; i += 2) { const u = u0 + (u1 - u0) * i / N, q = []; for (let j = 0; j <= 8; j++) { const s = (j / 8 * 2 - 1) * (0.92 + R() * 0.12), v = pt(u, clamp(s, -1.02, 1.02), 0.97); q.push(v); } tube(q, r0); if (i % 4 === 1 && L < 30) lb(g, L * 0.02, 0.09, half(u) * 1.86, MATS.gcWood, L * (u - 0.5), top(u) * 0.72, 0); }
  for (const s of [-1, 1]) { const q = []; for (let i = 0; i <= 12; i++) q.push(pt(u0 + (u1 - u0) * (0.02 + 0.96 * i / 12), s, 1.01)); tube(q, r0 * 1.5, MATS.gcWood, 24); }
  for (const s of [-1, 1]) { const u = s < 0 ? 0 : 1; if (u < u0 || u > u1) continue; const X = L * (u - 0.5), h0 = top(u), k = H * 0.9; tube([[X * 0.86, keel(0.07), 0], [X, h0 * 0.72, 0], [X + s * k * 0.34, h0 + k * 0.7, 0], [X + s * k * 0.18, h0 + k * 1.55, 0], [X - s * k * 0.4, h0 + k * 1.72, 0], [X - s * k * 0.55, h0 + k * 1.35, 0]], r0 * 2.6, MATS.gcWood, 26); if (s > 0) for (const w of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(H * 0.95, H * 0.6), MATS.ancEye), p0 = pt(0.9, w * 0.72, 1.03); f.position.set(...p0); f.rotation.set(-w * 0.35, w > 0 ? 0.36 : Math.PI - 0.36, 0, 'YXZ'); f.position.z += w * 0.06; g.add(f); } }
  if (o.mast !== 0 && u0 < 0.46 && u1 > 0.5) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0 * 1.7, r0 * 2.5, L * 0.32, 10), MATS.gcWood); m.position.set(-L * 0.04, L * 0.16, 0); m.rotation.z = 0.08; g.add(m); const b = new THREE.Mesh(new THREE.CylinderGeometry(r0 * 1.1, r0 * 1.4, L * 0.42, 8), MATS.gcWood); b.rotation.set(1.2, 0.5, 0); b.position.set(L * 0.1, H * 0.8, 0); g.add(b); }
  g.traverse(q => { if (q.isMesh) q.castShadow = q.receiveShadow = true; }); bakeObject(g); return { g, half, top, L };
}
// 火盆:石座、青銅盆;flame 是火焰 (點燃才看得到)
function ancBrazier(g, s = 1) {
  ancMats(); gcMats(); const M = MATS, put = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y * s; o.scale.setScalar(s); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  put(new THREE.BoxGeometry(0.9, 0.24, 0.9), M.ancStone, 0.12); put(new THREE.CylinderGeometry(0.2, 0.34, 0.72, 16), M.ancStone, 0.6); put(new THREE.CylinderGeometry(0.6, 0.2, 0.36, 24, 1, true), Object.assign(M.gcBrz, { side: THREE.DoubleSide }), 1.13); put(new THREE.CylinderGeometry(0.52, 0.5, 0.06, 20), M.gcDark, 1.22); { const t = put(new THREE.TorusGeometry(0.6, 0.035, 8, 26), M.gcBrz, 1.31); t.rotation.x = Math.PI / 2; }
  // 火焰:兩層柔邊的光暈疊起來,火舌由 ancFire 的粒子畫 (不用實心的錐體)
  const f = new THREE.Group(); f.position.y = 1.25 * s; for (const [y, w, h, c] of [[0.42, 0.95, 1.5, 0xff6a1c], [0.24, 0.55, 0.85, 0xffb050]]) { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.spark, color: c, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })); q.position.y = y; q.scale.set(w, h, 1); f.add(q); }
  f.visible = false; g.add(f); return f;
}
function ancFire(p, k = 1) {   // 每格呼叫:火舌與黑煙
  if (!nearCam(p, 60)) return;
  if (Math.random() < 0.55 * k) PS.fire.spawn(new V3(p.x + rand(-0.25, 0.25), p.y + rand(0, 0.3), p.z + rand(-0.25, 0.25)), new V3(rand(-0.2, 0.2), rand(1, 2.1), rand(-0.2, 0.2)), [1, 0.55, 0.18], rand(0.3, 0.7), rand(0.35, 0.8), 0.08, 1, 0, 0);
  if (Math.random() < 0.08 * k) PS.soft.spawn(new V3(p.x, p.y + 0.9, p.z), new V3(rand(-0.3, 0.3), rand(1, 1.8), rand(-0.3, 0.3)), [0.07, 0.065, 0.06], rand(1.4, 2.6), 0.5, 2.2, 0.35, -0.1, 0.4);
}
// 水宮的大水輪:水灌進來就會轉
function ancWheel(root, x, y, z) {
  ancMats(); const g = campaignGroup(root, x, y, z), k = new THREE.Group(), M = MATS, t = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; k.add(o); return o; };
  for (const s of [-0.24, 0.24]) for (const r of [2.0, 1.25]) { const o = t(new THREE.TorusGeometry(r, 0.075, 6, 40), M.gcWood); o.position.z = s; }
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; const b = t(new THREE.BoxGeometry(0.1, 2, 0.1), M.gcWood); b.position.set(Math.cos(a) * 1, Math.sin(a) * 1, 0); b.rotation.z = a - Math.PI / 2; const q = t(new THREE.BoxGeometry(0.5, 0.05, 0.56), M.ancPlank); q.position.set(Math.cos(a) * 1.86, Math.sin(a) * 1.86, 0); q.rotation.z = a; } { const h = t(new THREE.CylinderGeometry(0.2, 0.2, 0.9, 14), M.gcBrz); h.rotation.x = Math.PI / 2; }
  const m = ckMerge(k); g.add(m); g.rotation.y = Math.PI / 2; return m;
}
// 解謎設備的石造外觀 (coop.js):石座、銅箍,絞盤或鐘繩
function ancPost(g, c, Z, i, K) {
  ancMats(); gcMats(); const M = MATS, add = (geo, m, x, y, z, p = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  add(new THREE.BoxGeometry(1.5, 0.2, 0.9), M.ancStone, 0, 0.1, -0.5); for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.28, 1.3, 0.55), M.ancStone, s * 0.6, 0.75, -0.5); add(new THREE.BoxGeometry(0.36, 0.14, 0.63), M.ancSand, s * 0.6, 1.46, -0.5); }
  const w = c.wheel = campaignGroup(g, 0, 1.1, -0.5); w.userData.x = 1; { const d = add(new THREE.CylinderGeometry(0.24, 0.24, 0.92, 18), M.gcWood, 0, 0, 0, w); d.rotation.z = Math.PI / 2; for (let k = 0; k < 6; k++) { const r = add(new THREE.TorusGeometry(0.265, 0.03, 6, 18), M.ancRope, -0.3 + k * 0.12, 0, 0, w); r.rotation.y = Math.PI / 2; } for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const b = add(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 8), M.gcBrz, s * 0.82, 0, 0, w); b.rotation.x = k * Math.PI / 2; } }
  const rope = add(new THREE.CylinderGeometry(0.028, 0.028, 3.4, 6), M.ancRope, 0, 2.7, -0.74); rope.rotation.x = -0.12;
}
