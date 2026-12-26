'use strict';
// ======================================================================
//  第十二章的主體建築:雲頂天文實驗室 (60 × 54 m,全部走得進去)
//   南排:控制室更衣區、研究大廳、中央控制室 → 玻璃長廊 → 生物實驗室、低溫樣本庫 (研究紀錄在這裡)、主望遠鏡大廳
//  外觀:白色模組化外牆、整排亮著的窗、屋頂的碟形天線與大圓頂
// ======================================================================
const YL = { x1: 80, z1: -92, x2: 140, z2: -38, H: 4.4, R: 6.4, T: [124, -76], DR: 12.6, DY: 9 };
const ydInLab = (x, z) => x > YL.x1 && x < YL.x2 && z > YL.z1 && z < YL.z2 + 0.6;

function ydLabMats() {
  if (MATS.ydPanel) return; TEXSCALE.ydPanel = 4; TEXSCALE.ydWallIn = 4; TEXSCALE.ydStone2 = 4;
  const seams = (c, base, line, n) => { c.fillStyle = base; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { c.fillStyle = i % 2 ? '#ffffff12' : '#2030400c'; c.fillRect(srand() * 512, srand() * 512, 2 + srand() * 30, 1); } for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const x = i * 512 / n, y = j * 256; c.fillStyle = line; c.fillRect(x, y, 3, 256); c.fillRect(x, y, 512 / n, 3); c.fillStyle = '#ffffff40'; c.fillRect(x + 3, y + 3, 2, 250); c.fillStyle = line; for (const [a, b] of [[12, 12], [512 / n - 12, 12], [12, 244], [512 / n - 12, 244]]) c.fillRect(x + a - 2, y + b - 2, 4, 4); } };
  rfPaint('ydPanel', 512, 512, c => { seams(c, '#b9c2c9', '#5f6b75', 2); for (let i = 0; i < 26; i++) { const x = srand() * 512, h = 40 + srand() * 180, g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3c464e40'); g.addColorStop(1, '#3c464e00'); c.fillStyle = g; c.fillRect(x, 0, 3 + srand() * 9, h); } }, false, { roughness: 0.55, metalness: 0.15 });
  rfPaint('ydWallIn', 512, 512, c => { seams(c, '#c3cacc', '#8d989d', 2); c.fillStyle = '#2f6f8a'; c.fillRect(0, 372, 512, 14); c.fillStyle = '#88949a'; c.fillRect(0, 440, 512, 72); }, false, { roughness: 0.6 });
  rfPaint('ydFloor', 512, 512, c => { c.fillStyle = '#7d878c'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 122 + srand() * 14 | 0; c.fillStyle = `rgb(${v},${v + 8},${v + 11})`; c.fillRect(i * 128 + 1, j * 128 + 1, 126, 126); } for (let i = 0; i < 500; i++) { c.fillStyle = i % 2 ? '#2a30341c' : '#ffffff14'; c.fillRect(srand() * 512, srand() * 512, 2 + srand() * 26, 1 + srand() * 2); } }, false, { roughness: 0.28, metalness: 0.05 });
  rfPaint('ydCeil', 512, 512, c => { c.fillStyle = '#9aa3a7'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = '#5b666c'; c.fillRect(i * 128, j * 128, 128, 3); c.fillRect(i * 128, j * 128, 3, 128); for (let k = 0; k < 60; k++) { c.fillStyle = '#7b868b'; c.fillRect(i * 128 + 8 + srand() * 112, j * 128 + 8 + srand() * 112, 2, 2); } } }, false, { roughness: 0.9 });
  rfPaint('ydRackT', 256, 512, c => { c.fillStyle = '#0b1013'; c.fillRect(0, 0, 256, 512); for (let i = 0; i < 20; i++) { c.fillStyle = i % 3 ? '#1b252b' : '#222e35'; c.fillRect(10, 8 + i * 25, 236, 21); for (let k = 0; k < 16; k++) { c.fillStyle = srand() < 0.3 ? '#10181c' : ['#58ffa8', '#58ffa8', '#ffd05a', '#5ac8ff'][srand() * 4 | 0]; c.fillRect(20 + k * 9, 16 + i * 25, 5, 4); } c.fillStyle = '#0e1518'; for (let k = 0; k < 9; k++) c.fillRect(172 + k * 7, 12 + i * 25, 4, 13); } }, true);
  rfPaint('ydScrA', 512, 256, c => { c.fillStyle = '#06131a'; c.fillRect(0, 0, 512, 256); c.strokeStyle = '#1d5264'; for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(i * 34, 0); c.lineTo(i * 34, 256); c.stroke(); c.beginPath(); c.moveTo(0, i * 34); c.lineTo(512, i * 34); c.stroke(); } c.lineWidth = 3; for (const [q, a] of [['#5affc0', 40], ['#ffb65a', 24]]) { c.strokeStyle = q; c.beginPath(); for (let i = 0; i < 128; i++) c.lineTo(i * 4, 128 + Math.sin(i * 0.21 + a) * a + (srand() - 0.5) * 16); c.stroke(); } c.fillStyle = '#bfeaf4'; c.font = 'bold 22px monospace'; c.fillText('RA 02:13:07  DEC +31', 14, 28); c.fillStyle = '#ff6a4a'; c.fillText('TARGET LOST', 340, 240); }, true);
  rfPaint('ydScrB', 512, 256, c => { c.fillStyle = '#03060b'; c.fillRect(0, 0, 512, 256); for (let i = 0; i < 260; i++) { const v = 120 + srand() * 135 | 0; c.fillStyle = `rgba(${v},${v},255,${0.3 + srand() * 0.7})`; const r = srand() * 1.7; c.fillRect(srand() * 512, srand() * 256, r, r); } for (const [x, y] of [[256, 92], [214, 160], [298, 160]]) { const g = c.createRadialGradient(x, y, 0, x, y, 13); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#aee4ff'); g.addColorStop(1, '#aee4ff00'); c.fillStyle = g; c.fillRect(x - 13, y - 13, 26, 26); } c.strokeStyle = '#5affa0'; c.strokeRect(190, 66, 132, 122); }, true);
  rfPaint('ydScrC', 512, 256, c => { c.fillStyle = '#0d0f14'; c.fillRect(0, 0, 512, 256); c.fillStyle = '#d8e6ea'; c.font = '20px monospace'; ['SAMPLE 0213', 'ORIGIN ....... UNKNOWN', 'TISSUE ....... ACTIVE', 'TEMP  -80.0 C', 'GROWTH +4.1 % / DAY'].forEach((s, i) => { c.fillStyle = i === 1 || i === 4 ? '#ff7a5a' : '#bfe6d8'; c.fillText(s, 20, 36 + i * 32); }); for (let i = 0; i < 24; i++) { c.fillStyle = '#ff5a4a'; const h = 10 + i * 4 + srand() * 14; c.fillRect(330 + i * 7, 240 - h, 5, h); } }, true);
  rfPaint('ydScrM', 512, 256, c => { c.fillStyle = '#071007'; c.fillRect(0, 0, 512, 256); c.strokeStyle = '#1f5a2c'; c.lineWidth = 2; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(380, 128, 28 + i * 27, 0, TAU); c.stroke(); } c.fillStyle = '#7dff9a'; c.font = '19px monospace'; ['NET 7 ....... NO CARRIER', 'GATE W ...... OPEN', 'PATROL 3 .... NO REPLY', 'PATROL 5 .... NO REPLY', 'HQ .......... NO REPLY'].forEach((q, i) => c.fillText(q, 14, 44 + i * 40)); for (const [x, y] of [[352, 84], [420, 150], [380, 190], [340, 140]]) { c.fillStyle = '#ff6a4a'; c.fillRect(x, y, 8, 8); } }, true);
  rfPaint('ydHaz', 256, 256, c => { c.fillStyle = '#e0b52c'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#17181a'; c.lineWidth = 10; c.strokeRect(8, 8, 240, 240); c.lineWidth = 15; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU - Math.PI / 2; c.beginPath(); c.arc(128 + Math.cos(a) * 30, 108 + Math.sin(a) * 30, 30, a + 0.5, a + TAU - 0.5); c.stroke(); } c.fillStyle = '#17181a'; c.font = 'bold 36px sans-serif'; c.fillText('生物危害', 56, 222); }, true);
  const S = (k, o) => MATS[k] || (MATS[k] = std(o));
  S('ydGlass', { color: 0x9fc4d0, transparent: true, opacity: 0.2, roughness: 0.06, metalness: 0.1, depthWrite: false }); S('ydTankG', { color: 0x4ad0b0, transparent: true, opacity: 0.38, roughness: 0.1, emissive: 0x1f9a7c, emissiveIntensity: 0.75, depthWrite: false });
  S('ydFrame', { color: 0x39444b, metalness: 0.5, roughness: 0.5 }); S('ydTop', { color: 0xdfe4e6, roughness: 0.35 }); S('ydCab', { color: 0x9eabb1, roughness: 0.5, metalness: 0.2 }); S('ydSteel', { color: 0xaab4b9, metalness: 0.7, roughness: 0.32 }); S('ydFlesh', { color: 0x4a2f2c, roughness: 0.7 }); S('ydSeat', { color: 0x24455a, roughness: 0.8 });
  MATS.ydLite = new THREE.MeshBasicMaterial({ color: 0xe9f6ff }); MATS.ydWinL = new THREE.MeshBasicMaterial({ color: 0xbfdcec }); MATS.ydRedL = new THREE.MeshBasicMaterial({ color: 0xff4a30 }); MATS.ydBlueL = new THREE.MeshBasicMaterial({ color: 0x62d2ff });
}

// ---------------------------------------------------------------------
//  共用的儀器與家具 (U = 地板高度);第十四、十五章的室內也用這一套
// ---------------------------------------------------------------------
function labKit(U) {
  ydLabMats(); const M = MATS, H = YL.H, unit = labKit.g || (labKit.g = new THREE.BoxGeometry(1, 1, 1));
  const bx = (x, y, z, w, h, d, m, ry = 0) => { const o = new THREE.Mesh(unit, m); o.scale.set(w, h, d); o.position.set(x, U + y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const cyl = (x, y, z, r0, r1, h, m, seg = 18) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const line = (a, b, r, m) => rod(DECOR, new V3(...a), new V3(...b), r, m);
  const so = (x, z, w, d, h, m = 'metal') => boxes.push({ min: { x: x - w / 2, y: U, z: z - d / 2 }, max: { x: x + w / 2, y: U + h, z: z + d / 2 }, mat: m });
  const scr = (x, y, z, w, h, m, ry) => { const p = rfFace(DECOR, x, U + y, z, w, h, M[m]); p.rotation.y = ry; return p; };
  const chair = (x, z, ry = 0, tip) => { const g = new THREE.Group(); g.position.set(x, U + (tip ? 0.28 : 0), z); g.rotation.set(tip ? Math.PI / 2 : 0, ry, 0, 'YXZ'); DECOR.add(g); const p = (y, zz, w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(0, y, zz); o.castShadow = true; g.add(o); }; p(0.48, 0, 0.5, 0.09, 0.5, M.ydSeat); p(0.86, 0.24, 0.46, 0.55, 0.07, M.ydSeat); p(0.24, 0, 0.07, 0.42, 0.07, M.ydSteel); p(0.05, 0, 0.55, 0.05, 0.08, M.ydFrame); p(0.05, 0, 0.08, 0.05, 0.55, M.ydFrame); };
  const mon = (x, y, z, ry, m = 'ydScrA', w = 0.72) => { bx(x, y + 0.3, z, w, w * 0.56, 0.05, M.ydFrame, ry); scr(x + Math.sin(ry) * 0.03, y + 0.3, z + Math.cos(ry) * 0.03, w - 0.05, w * 0.56 - 0.05, m, ry); bx(x, y + 0.05, z, 0.1, 0.14, 0.1, M.ydFrame, ry); };
  const flasks = (x, y, z, n) => { for (let i = 0; i < n; i++) { const a = x + (i - n / 2) * 0.2, q = (i * 37 + x * 3 | 0) % 3; cyl(a, U + y, z + (i % 2) * 0.12, 0.055, q ? 0.055 : 0.02, 0.2, [M.ydTankG, M.ydGlass, M.ydRedL][q], 8); } };
  const scope = (x, y, z) => { bx(x, y + 0.03, z, 0.2, 0.06, 0.28, M.ydFrame); bx(x, y + 0.2, z + 0.1, 0.07, 0.34, 0.07, M.ydTop); const o = cyl(x, U + y + 0.22, z, 0.035, 0.035, 0.26, M.ydFrame, 8); o.rotation.x = 0.4; };
  const bench = (x, z, L) => { bx(x, 0.94, z, L, 0.07, 1.5, M.ydTop); bx(x, 0.46, z, L - 0.2, 0.88, 1.2, M.ydCab); for (let i = 0; i < L; i += 0.9) for (const s of [-1, 1]) bx(x - L / 2 + 0.5 + i, 0.5, z + s * 0.61, 0.8, 0.7, 0.03, M.ydTop); bx(x, 1.62, z, L - 0.6, 0.05, 0.36, M.ydGlass); for (const s of [-1, 1]) bx(x + s * (L / 2 - 0.4), 1.3, z, 0.05, 0.7, 0.3, M.ydSteel); flasks(x - L * 0.2, 1.65, z, 7); flasks(x + L * 0.22, 0.98, z + 0.42, 5); scope(x - L * 0.3, 0.98, z + 0.4); scope(x + L * 0.1, 0.98, z - 0.4); mon(x + L * 0.34, 0.98, z - 0.3, Math.PI, 'ydScrC'); mon(x - L * 0.05, 0.98, z + 0.3, 0, 'ydScrC'); so(x, z, L, 1.5, 1); chair(x - L * 0.25, z + 1.25, 2.8); chair(x + L * 0.2, z - 1.3, 0.3, L > 6); };
  const rack = (x, z, ry) => { bx(x, 1.1, z, 0.9, 2.2, 0.9, M.ydFrame, ry); scr(x + Math.sin(ry) * 0.46, 1.1, z + Math.cos(ry) * 0.46, 0.8, 2.1, 'ydRackT', ry); so(x, z, 0.9, 0.9, 2.2); };
  const tank = (x, z, i) => { cyl(x, U, z, 0.85, 0.8, 0.5, M.ydFrame, 22); cyl(x, U + 0.5, z, 0.68, 0.68, 2.2, M.ydTankG, 22).castShadow = false; cyl(x, U + 2.7, z, 0.8, 0.7, 0.45, M.ydFrame, 22); line([x, U + 3.1, z], [x, U + H, z], 0.09, M.ydSteel); const b = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 9), M.ydFlesh); b.position.set(x, U + 1.5 + (i % 3) * 0.12, z); b.scale.set(0.8, 1.7, 0.7); b.rotation.set(i, i * 2, 0.3); DECOR.add(b); for (let k = 0; k < 4; k++) { const a = k * 1.7 + i; rod(DECOR, new V3(x, U + 1.3, z), new V3(x + Math.cos(a) * 0.36, U + 0.75 + k * 0.1, z + Math.sin(a) * 0.36), 0.045, M.ydFlesh); } so(x, z, 1.5, 1.5, 3); };
  const freezer = (x, z, ry, open) => { bx(x, 1.1, z, 1.2, 2.2, 0.9, M.ydTop, ry); const s = Math.sin(ry), c = Math.cos(ry); bx(x + s * 0.47, 1.2, z + c * 0.47, 1, 1.7, 0.04, open ? M.ydBlueL : M.ydCab, ry); bx(x + s * 0.5 + c * 0.42, 1.2, z + c * 0.5 - s * 0.42, 0.05, 0.5, 0.06, M.ydSteel, ry); bx(x + s * 0.5, 2.08, z + c * 0.5, 0.36, 0.12, 0.03, M.ydRedL, ry); so(x, z, Math.abs(c) > 0.5 ? 1.2 : 0.9, Math.abs(c) > 0.5 ? 0.9 : 1.2, 2.2); };
  const desk = (x, z, ry, m) => { const s = Math.sin(ry), c = Math.cos(ry); bx(x, 0.74, z, 2, 0.06, 0.9, M.ydTop, ry); for (const e of [-0.85, 0.85]) bx(x + c * e, 0.36, z - s * e, 0.08, 0.72, 0.8, M.ydFrame, ry); for (const e of [-0.45, 0.45]) mon(x + c * e - s * 0.15, 0.78, z - s * e - c * 0.15, ry, m); bx(x + s * 0.2, 0.79, z + c * 0.2, 0.5, 0.03, 0.18, M.ydFrame, ry); so(x, z, Math.abs(c) > 0.5 ? 2 : 0.9, Math.abs(c) > 0.5 ? 0.9 : 2, 0.8); chair(x + s * 0.95, z + c * 0.95, ry + 0.4); };

  const side = (ry, w, d) => Math.abs(Math.cos(ry)) > 0.5 ? [w, d] : [d, w], at = (x, z, ry, a, b) => [x + Math.cos(ry) * a + Math.sin(ry) * b, z - Math.sin(ry) * a + Math.cos(ry) * b];
  // 層架:罐子、紙箱
  const shelf = (x, z, ry) => { for (const e of [-1, 1]) { const [a, b] = at(x, z, ry, e, 0); bx(a, 1.05, b, 0.06, 2.1, 0.55, M.ydFrame, ry); } for (let k = 0; k < 4; k++) { const y = 0.25 + k * 0.58; bx(x, y, z, 2, 0.05, 0.55, M.ydSteel, ry); for (let i = 0; i < 4; i++) { const q = (i * 7 + k * 5 + (x * 3 | 0)) % 5, [a, b] = at(x, z, ry, -0.72 + i * 0.48, 0); if (q === 0) continue; if (q < 3) cyl(a, U + y + 0.03, b, 0.13, 0.13, 0.32, q === 1 ? M.ydTankG : M.ydTop, 10); else bx(a, y + 0.18, b, 0.38, 0.3, 0.38, q === 3 ? M.ydCab : M.ydSeat, ry); } } so(x, z, ...side(ry, 2, 0.6), 2.1); };
  const locker = (x, z, ry) => { for (const e of [-0.5, 0.5]) { const [a, b] = at(x, z, ry, e, 0), [c, d] = at(x, z, ry, e + 0.3, 0.33); bx(a, 1.05, b, 0.96, 2.1, 0.62, M.ydCab, ry); bx(c, 1.1, d, 0.05, 0.22, 0.05, M.ydSteel, ry); } so(x, z, ...side(ry, 2, 0.65), 2.1); };
  const bunk = (x, z, ry) => { for (const y of [0.45, 1.55]) { bx(x, y, z, 2.1, 0.1, 0.95, M.ydFrame, ry); bx(x, y + 0.12, z, 2, 0.16, 0.88, M.ydTop, ry); const [a, b] = at(x, z, ry, 0.25, 0); bx(a, y + 0.22, b, 1.4, 0.08, 0.92, M.ydSeat, ry); } for (const e of [-1.02, 1.02]) for (const q of [-0.44, 0.44]) { const [a, b] = at(x, z, ry, e, q); bx(a, 1, b, 0.07, 2, 0.07, M.ydFrame, ry); } so(x, z, ...side(ry, 2.1, 1), 1.8); };
  const cart = (x, z, ry) => { bx(x, 0.8, z, 2, 0.12, 0.75, M.ydTop, ry); bx(x, 0.4, z, 1.7, 0.05, 0.6, M.ydSteel, ry); for (const e of [-0.9, 0.9]) { const [a, b] = at(x, z, ry, e, 0); bx(a, 0.4, b, 0.06, 0.8, 0.68, M.ydSteel, ry); } so(x, z, ...side(ry, 2, 0.8), 0.86); };
  const table = (x, z) => { bx(x, 0.76, z, 3, 0.07, 1.1, M.ydTop); for (const e of [-1.2, 1.2]) bx(x + e, 0.37, z, 0.1, 0.74, 0.8, M.ydFrame); for (const e of [-0.9, 0, 0.9]) { chair(x + e, z + 0.95, 0.1 * e); chair(x + e, z - 0.95, Math.PI + 0.2 * e, e === 0); cyl(x + e, U + 0.8, z + 0.2, 0.05, 0.05, 0.12, M.ydCab, 8); } so(x, z, 3, 1.1, 0.8, 'wood'); };
  const seats = (x, z) => { for (const s of [-1, 1]) { bx(x, 0.45, z + s * 0.32, 4, 0.08, 0.5, M.ydSeat); bx(x, 0.8, z + s * 0.06, 4, 0.55, 0.06, M.ydSeat); } for (const e of [-1.7, 0, 1.7]) bx(x + e, 0.22, z, 0.08, 0.44, 0.9, M.ydFrame); so(x, z, 4, 1.1, 0.9, 'wood'); };
  const vats = (x, z) => { for (const e of [-1.1, 1.1]) tank(x + e, z, (x + e + z) | 0); };
  return { bx, so, scr, chair, mon, flasks, scope, bench, rack, tank, freezer, desk, shelf, locker, bunk, cart, table, seats, vats };
}
const LAB_W = { rack: [0.95, 0.95, 2.2], freezer: [1.25, 0.95, 2.2], shelf: [2.1, 0.65, 2.1], locker: [2.05, 0.7, 2.1], desk: [2.1, 1.7, 1], bunk: [2.2, 1.05, 1.9], cart: [2.1, 0.85, 1] }, LAB_I = { bench: [5, 1.5], table: [3, 1.1], seats: [4, 1.1], vats: [3.8, 1.6] };
// 把一個房間沿牆擺滿:會自己避開門口、窗、既有的東西、任務點與任務路線,所以不會擋路
function labDress(U, r, walls, isles = [], o = {}) {
  const K = labKit(U), D = MAPDEFS[game.map] || MAPDEFS[CUR_MAP] || {}, RP = [...(D.zmRoute || []), ...(o.keep || [])], add = v => { if (!v) return; if (typeof v[0] === 'number') RP.push(v); else v.forEach(add); };
  Object.values(D.zmSpot || {}).forEach(add); Object.values(D.zmCoop || {}).forEach(add); if (D.zmCode) add(D.zmCode.at); for (const k in D.zmCodeAt || {}) add(D.zmCodeAt[k].at); add(D.zmLights); if (D.zmTruck) add(D.zmTruck.E); for (const k in D.spawn || {}) RP.push([D.spawn[k].x, D.spawn[k].z]);
  const bb = new THREE.Box3(), occ = []; DECOR.updateMatrixWorld(true);
  for (const c of DECOR.children) { const p = c.position; if (p.x < r[0] - 3 || p.x > r[2] + 3 || p.z < r[1] - 3 || p.z > r[3] + 3) continue; bb.setFromObject(c); if (bb.max.y < U + 0.25 || bb.min.y > U + 2 || bb.max.x - bb.min.x > 9 || bb.max.z - bb.min.z > 9) continue; occ.push([bb.min.x, bb.min.z, bb.max.x, bb.max.z]); }
  const seg = (x, z) => { let m = 1e9; const Q = D.zmRoute || []; for (let i = 1; i < Q.length; i++) { const [ax, az] = Q[i - 1], bx = Q[i][0] - ax, bz = Q[i][1] - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1), 0, 1); m = Math.min(m, Math.hypot(ax + bx * t - x, az + bz * t - z)); } return m; };
  const free = (x, z, w, d, m) => { const a = x - w / 2 - m, b = z - d / 2 - m, c = x + w / 2 + m, e = z + d / 2 + m; if (a < r[0] - 0.05 || b < r[1] - 0.05 || c > r[2] + 0.05 || e > r[3] + 0.05) return false; if (occ.some(q => q[0] < c && q[2] > a && q[1] < e && q[3] > b)) return false; if (boxes.some(q => q.min.x < c - 0.02 && q.max.x > a + 0.02 && q.min.z < e - 0.02 && q.max.z > b + 0.02 && q.max.y > U + 0.15 && q.min.y < U + 2)) return false; return !RP.some(p => p[0] > a - 1.5 && p[0] < c + 1.5 && p[1] > b - 1.5 && p[1] < e + 1.5); };
  const hit = (x, z, y) => boxes.some(q => q.min.x < x && q.max.x > x && q.min.z < z && q.max.z > z && q.min.y < U + y && q.max.y > U + y);
  let n = 0, k = o.k || 0; const put = (x, z, w, d) => { occ.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]); n++; };
  for (const [kind, cx, cz] of isles.flatMap(kd => { const L = []; for (let x = r[0] + 5; x < r[2] - 4; x += (o.gx || 8)) for (let z = r[1] + 4.5; z < r[3] - 4; z += (o.gz || 6)) L.push([kd, x, z]); return isles.length > 1 ? L.filter((q, i) => i % isles.length === isles.indexOf(kd)) : L; })) { const [w, d] = LAB_I[kind]; if (seg(cx, cz) < w / 2 + 1.6 || !free(cx, cz, w, d, 1.7)) continue; kind === 'bench' ? K.bench(cx, cz, w) : K[kind](cx, cz); put(cx, cz, w, d); }
  for (const [ax, c, s, a, b] of [['x', r[1], 1, r[0], r[2]], ['x', r[3], -1, r[0], r[2]], ['z', r[0], 1, r[1], r[3]], ['z', r[2], -1, r[1], r[3]]]) for (let t = a + 1; t < b - 1;) {
    const kind = walls[k++ % walls.length], [w, d, h] = LAB_W[kind], g = o.gap || 0.1, m = t + w / 2, off = c + s * (d / 2 + (o.off || 0.12)), x = ax === 'x' ? m : off, z = ax === 'x' ? off : m, back = q => ax === 'x' ? hit(q, c - s * 0.12, 1) && (h < 1.2 || hit(q, c - s * 0.12, 2.3)) : hit(c - s * 0.12, q, 1) && (h < 1.2 || hit(c - s * 0.12, q, 2.3));
    if (!back(t + 0.05) || !back(m) || !back(t + w - 0.05) || !free(x, z, ax === 'x' ? w : d, ax === 'x' ? d : w, -0.02)) { t += 0.5; continue; }
    const ry = ax === 'x' ? (s > 0 ? 0 : Math.PI) : s * Math.PI / 2; kind === 'desk' ? K.desk(x - (ax === 'z' ? s * 0.4 : 0), z - (ax === 'x' ? s * 0.4 : 0), ry, (o.scr || ['ydScrA', 'ydScrB', 'ydScrC'])[k % (o.scr || 'abc').length]) : kind === 'freezer' ? K.freezer(x, z, ry, k % 5 === 0) : K[kind](x, z, ry); put(x, z, ax === 'x' ? w : d, ax === 'x' ? d : w); t += w + g + (n % (o.every || 5) === 0 ? 1.6 : 0);
  }
  return n;
}
// 乾淨的天花板:蓋掉混凝土底面的髒污 (樑、燈具在它下面,照樣看得到)
function roomCeil(r, U, mat, s = 5) {
  const x = (r[0] + r[2]) / 2, z = (r[1] + r[3]) / 2; let y = 1e9; for (const [px, pz] of [[x, z], [r[0] + 2, r[1] + 2], [r[2] - 2, r[3] - 2]]) for (const q of boxes) if (q.min.y > U + 2.6 && q.max.x - q.min.x > 6 && q.max.z - q.min.z > 6 && q.min.x < px && q.max.x > px && q.min.z < pz && q.max.z > pz) y = Math.min(y, q.min.y); if (y > 90) return null;
  const p = rfFace(DECOR, x, y - 0.02, z, r[2] - r[0], r[3] - r[1], mat, (r[2] - r[0]) / s, (r[3] - r[1]) / s); p.rotation.x = Math.PI / 2; return y;
}

function buildYdLab(K) {
  ydLabMats(); const { box, cyl, line, solid, flat, sign, cap, drift } = K, U = YD_UP, H = YL.H, M = MATS;
  const { bx, so, scr, chair, mon, flasks, scope, bench, rack, tank, freezer, desk } = labKit(U);
  const ab = (...a) => { BLOCK_Y = U; addBlock(...a); BLOCK_Y = 0; };
  // 一道牆:axis 'x' = 沿 x 延伸 (z 固定);doors = [[起, 迄]];glass = 上半部是玻璃
  const wall = (ax, c, a, b, doors = [], o = {}) => {
    const T = o.t || 0.3, m = o.m || 'ydWallIn', h = o.h || H, put = (p, q, y0, y1, mm = m) => ax === 'x' ? ab(p, c - T / 2, q, c + T / 2, y1 - y0, mm, y0, { ao: false }) : ab(c - T / 2, p, c + T / 2, q, y1 - y0, mm, y0, { ao: false });
    let p = a; const seg = (p, q) => {
      if (!o.glass) return put(p, q, 0, h); const L = q - p, mid = (p + q) / 2; put(p, q, 0, 0.95); put(p, q, 3.1, h);
      if (ax === 'x') { so(mid, c, L, T, 3.2, 'glass'); bx(mid, 2.02, c, L, 2.16, 0.05, M.ydGlass).castShadow = false; } else { so(c, mid, T, L, 3.2, 'glass'); bx(c, 2.02, mid, 0.05, 2.16, L, M.ydGlass).castShadow = false; }
      const n = Math.max(1, Math.round(L / 2.4)); for (let i = 0; i <= n; i++) { const t = p + L * i / n; ax === 'x' ? bx(t, 2.02, c, 0.09, 2.2, 0.16, M.ydFrame) : bx(c, 2.02, t, 0.16, 2.2, 0.09, M.ydFrame); }
    };
    for (const [d0, d1] of doors) { if (d0 > p) seg(p, d0); put(d0, d1, 3, h); for (const e of [d0, d1]) ax === 'x' ? bx(e, 1.5, c, 0.14, 3, T + 0.14, M.ydFrame) : bx(c, 1.5, e, T + 0.14, 3, 0.14, M.ydFrame); ax === 'x' ? bx((d0 + d1) / 2, 3.02, c, d1 - d0, 0.14, T + 0.14, M.ydFrame) : bx(c, 3.02, (d0 + d1) / 2, T + 0.14, 0.14, d1 - d0, M.ydFrame); p = d1; }
    if (b > p) seg(p, b);
  };
  const tag = (x, y, z, ry, t, en, w = 2.4, bg = '#1d3a4a', bar = '#2f8fb0') => sign(x, U + y, z, ry, t, en, w, bg, bar);
  const { x1, z1, x2, z2 } = YL, [tx, tz] = YL.T;

  // ===== 地板、天花板、外牆 =====
  flat((x1 + x2) / 2, (z1 + z2) / 2, x2 - x1, z2 - z1, M.ydFloor, U + 0.03, 4);
  const ceil = (a, b, c, d) => { const p = rfFace(DECOR, (a + c) / 2, U + H - 0.02, (b + d) / 2, c - a, d - b, M.ydCeil, (c - a) / 5, (d - b) / 5); p.rotation.x = Math.PI / 2; ab(a, b, c, d, 0.4, 'ydPanel', YL.R - 0.4, { ao: false }); cap(a, b, c, d, U + YL.R, 0.22); boxes.push({ min: { x: a, y: U + H, z: b }, max: { x: c, y: U + YL.R, z: d }, mat: 'concrete' }); };
  ceil(x1, -60, x2, z2); ceil(x1, z1, 108, -60);
  const ow = { m: 'ydPanel', h: YL.R, t: 0.5 };
  wall('x', z2 - 0.25, x1, x2, [[100, 108]], ow); wall('z', x1 + 0.25, z1, z2, [], ow); wall('z', x2 - 0.25, -60, z2, [], ow); wall('x', z1 + 0.25, x1, 108, [], ow);
  { const tall = { m: 'ydPanel', h: YL.DY, t: 0.5 }; wall('x', z1 + 0.25, 108, x2, [], tall); wall('z', x2 - 0.25, z1, -60, [], tall); }
  // 外牆:一整排亮著的窗、立柱、屋簷
  const band = (ax, c, a, b, s) => { const n = Math.floor((b - a) / 3); for (let i = 0; i < n; i++) { const t = a + (i + 0.5) * (b - a) / n, on = (i * 7 + (a | 0)) % 5 ? M.ydWinL : M.ydFrame, w = (b - a) / n - 0.5; for (const y of [2.1, 5.2]) { const hh = y > 3 ? 0.7 : 1.5; ax === 'x' ? bx(t, y, c + s * 0.03, w, hh, 0.08, on) : bx(c + s * 0.03, y, t, 0.08, hh, w, on); ax === 'x' ? bx(t, y - hh / 2 - 0.06, c + s * 0.12, w + 0.2, 0.1, 0.24, M.ydFrame) : bx(c + s * 0.12, y - hh / 2 - 0.06, t, 0.24, 0.1, w + 0.2, M.ydFrame); } } };
  band('x', z2, x1 + 1, 97, 1); band('x', z2, 111, x2 - 1, 1); band('z', x1, z1 + 1, z2 - 1, -1); band('z', x2, -59, z2 - 1, 1);
  for (let x = x1; x <= x2; x += 10) if (Math.abs(x - 104) > 6) bx(x, 3.2, z2 + 0.1, 0.5, 6.6, 0.6, M.ydFrame); bx((x1 + x2) / 2, YL.R, z2 + 0.15, x2 - x1 + 0.8, 0.5, 0.8, M.ydFrame); bx(x1 - 0.15, YL.R, (z1 + z2) / 2, 0.8, 0.5, z2 - z1, M.ydFrame);
  // 正門:挑高雨遮、大招牌、門禁、地燈
  bx(104, 4.1, -35.8, 14, 0.4, 5, M.ydFrame); bx(104, 3.86, -35.8, 12.6, 0.06, 0.24, M.ydLite); bx(104, 3.86, -34.4, 12.6, 0.06, 0.24, M.ydLite); cap(97, -38.3, 111, -33.3, U + 4.3, 0.2);
  for (const x of [97.6, 110.4]) { bx(x, 2, -33.9, 0.5, 4, 0.5, M.ydFrame); so(x, -33.9, 0.5, 0.5, 4); }
  sign(104, U + 5.55, -37.6, 0, '雲頂天文實驗室', 'SUMMIT OBSERVATORY & RESEARCH LAB', 9.5, '#12303f', '#62d2ff'); bx(104, 6.75, -37.8, 10.4, 0.14, 0.5, M.ydBlueL);
  pointLights([[104, U + 3.4, -34]], 0xdff2ff, 1.7, 20);
  // 屋頂:空調、管線、碟形天線、小圓頂
  for (const [x, z] of [[86, -46], [90, -46], [114, -57], [86, -84]]) { bx(x, 7.2, z, 2.8, 1.5, 2.2, M.ydCab); cyl(x, U + 7.95, z, 0.75, 0.75, 0.25, M.ydFrame, 18); } for (const z of [-52, -53]) line([82, U + 6.9, z], [138, U + 6.9, z], 0.14, M.ydSteel);
  const dish = (x, y, z, r, ry, rx) => { const g = new THREE.Group(); g.position.set(x, U + y, z); DECOR.add(g); cyl(x, U + y - r * 0.9, z, r * 0.2, r * 0.14, r * 0.9, M.ydFrame, 14); const h = new THREE.Group(); h.rotation.set(rx, ry, 0, 'YXZ'); g.add(h); const m = new THREE.MeshStandardMaterial({ color: 0xd8dfe3, side: THREE.DoubleSide, roughness: 0.55 }); M.ydDish = M.ydDish || m; const s = new THREE.Mesh(new THREE.SphereGeometry(r * 1.5, 30, 10, 0, TAU, 0, 0.73), M.ydDish); s.rotation.x = -Math.PI / 2; s.position.z = r * 1.5; s.castShadow = true; h.add(s); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; rod(h, new V3(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, r * 0.35), new V3(0, 0, r * 1.25), 0.05, M.ydSteel); } const f = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.09, r * 0.12, r * 0.3, 12), M.ydFrame); f.rotation.x = Math.PI / 2; f.position.z = r * 1.25; h.add(f); };
  dish(96, 9.6, -48, 3.2, 0.5, -0.7); dish(131, 9.8, -48, 3.6, -0.3, -0.62); dish(86, 9.2, -70, 2.8, -0.9, -0.8);
  cyl(116, U + YL.R, -44, 2.5, 2.4, 1.2, M.ydPanel, 24); { const d = new THREE.Mesh(new THREE.SphereGeometry(2.45, 24, 10, 0, TAU, 0, Math.PI / 2), M.ydTop); d.position.set(116, U + YL.R + 1.2, -44); d.castShadow = true; DECOR.add(d); }

  // ===== 隔間 =====
  wall('z', 92, -54, z2 - 0.5, [[-48, -44]]); wall('z', 118, -54, z2 - 0.5, [[-48, -44]], { glass: true });
  wall('x', -54, x1 + 0.5, x2 - 0.5, [[84, 88], [100, 108], [127, 131]], { glass: true });
  wall('x', -60, x1 + 0.5, 108, [[86, 90], [100, 104]], { glass: true }); wall('x', -60, 108, x2 - 0.5, [[120, 128]], { h: YL.DY, m: 'ydWallIn' });
  wall('z', 108, z1 + 0.5, -60, [[-72, -68]], { h: YL.DY }); wall('x', -78, x1 + 0.5, 108, [[92, 96]], { t: 0.6, m: 'ydPanel' });
  // 天花板燈盤 (有幾盞壞掉)
  const lights = [[86, -46], [98, -42], [104, -48], [110, -42], [124, -42], [129, -50], [135, -44], [84, -57], [94, -57], [104, -57], [114, -57], [124, -57], [134, -57], [85, -64], [93, -64], [101, -64], [85, -72], [93, -72], [101, -72], [86, -85], [94, -85], [102, -85]];
  lights.forEach(([x, z], i) => { bx(x, H - 0.05, z, 2.6, 0.08, 0.66, i % 6 === 4 ? M.ydFrame : M.ydLite); if (i % 7 === 5) { const o = bx(x + 0.6, H - 0.5, z, 1.3, 0.06, 0.6, M.ydFrame); o.rotation.z = 0.7; } });
  pointLights([[104, U + 3.7, -46], [129, U + 3.7, -46], [94, U + 3.7, -68], [94, U + 3.5, -85]], 0xe2f3ff, 1.5, 22); pointLights([[86, U + 3.6, -52], [114, U + 3.6, -57]], 0xd6ecff, 1.0, 16); pointLights([[tx, U + 7, tz + 8]], 0xbfe0ff, 1.8, 34);
  // 地上的導引線
  for (const [x, z, w, d, m] of [[104, -46, 0.16, 16, M.ydBlueL], [110, -57, 58, 0.16, M.ydBlueL], [94, -69, 0.16, 17, M.ydRedL], [124, -62, 0.16, 7, M.ydBlueL]]) flat(x, z, w, d, m, U + 0.045, 1);

  // ===== 家具與儀器 =====
  // 研究大廳:弧形服務台、刷卡閘門、等候椅、星圖牆
  for (let i = 0; i < 9; i++) { const a = -0.9 + i * 0.225, x = 97 - Math.cos(a) * -2.2, z = -47.5 + Math.sin(a) * 3.2; bx(x, 0.55, z, 0.5, 1.1, 0.86, M.ydCab, a * -0.7); bx(x, 1.13, z, 0.74, 0.07, 0.9, M.ydTop, a * -0.7); } so(98.7, -47.5, 1.2, 5.4, 1.1); mon(98.3, 1.16, -46.6, -1.2); mon(98.3, 1.16, -48.6, -1.8);
  for (const x of [101.4, 103.1, 104.9, 106.6]) { bx(x, 0.5, -42, 0.24, 1, 1.5, M.ydSteel); bx(x, 1.02, -42, 0.26, 0.04, 1.5, M.ydBlueL); so(x, -42, 0.24, 1.5, 1); }
  for (const z of [-41, -43.4, -50.6]) for (let i = 0; i < 4; i++) chair(112 + i * 0.8, z, i % 2 ? 0 : 0.1, z < -50 && i === 2); scr(114.4, 2.2, -53.8, 5.6, 2.8, 'ydScrB', 0); tag(97, 2.7, -53.82, 0, '研究大廳', 'MAIN LOBBY'); tag(104, 3.6, -53.8, 0, '生物實驗室 ◀　▶ 望遠鏡大廳', 'BIOLAB / TELESCOPE', 5.4);
  { const p = cyl(113, U, -47, 1.1, 1.1, 0.5, M.ydCab, 24); so(113, -47, 2, 2, 0.5); const g = new THREE.Mesh(new THREE.SphereGeometry(0.9, 26, 18), M.ydScrB); g.position.set(113, U + 1.9, -47); DECOR.add(g); const r = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.04, 8, 40), M.ydSteel); r.position.copy(g.position); r.rotation.x = 1.1; DECOR.add(r); }
  // 更衣消毒室:防護衣、置物櫃、消毒門框
  for (let i = 0; i < 9; i++) { const x = 81 + i * 1.05; bx(x, 1.05, -39.1, 1, 2.1, 0.7, i % 4 === 2 ? M.ydFrame : M.ydCab); bx(x + 0.32, 1.1, -39.47, 0.05, 0.22, 0.04, M.ydSteel); } so(85.2, -39.1, 9.5, 0.7, 2.1); for (let i = 0; i < 5; i++) { const z = -42 - i * 2; bx(81, 1.85, z, 0.4, 0.06, 0.6, M.ydSteel); bx(81.05, 1.25, z, 0.24, 1.1, 0.58, i === 3 ? M.ydFrame : M.ydTop); bx(81.05, 1.95, z, 0.3, 0.36, 0.34, M.ydGlass); } for (const x of [84.2, 87.8]) bx(x, 1.4, -51, 0.3, 2.8, 1, M.ydSteel); bx(86, 2.9, -51, 3.9, 0.3, 1, M.ydSteel); bx(86, 2.72, -51, 3.3, 0.05, 0.4, M.ydBlueL); for (const x of [84.2, 87.8]) so(x, -51, 0.3, 1, 2.8); tag(86, 3.4, -53.8, 0, '更衣消毒室', 'DECON'); bx(88.6, 0.45, -43, 0.5, 0.1, 3, M.ydTop); so(88.6, -43, 0.5, 3, 0.5, 'wood');
  // 中央控制室:電視牆、三排控制台、機櫃
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) scr(139.4, 1.5 + r * 1.45, -51.6 + i * 2.6 + (i > 1 ? 0.0 : 0), 2.5, 1.36, ['ydScrA', 'ydScrB', 'ydScrC', 'ydScrA', 'ydScrB'][(r * 2 + i) % 5], -Math.PI / 2); for (const x of [123.5, 128, 132.5]) for (const z of [-41, -44, -49.4]) if (!(x === 128 && z === -49.4)) desk(x, z, -Math.PI / 2, 'ydScrA'); for (let i = 0; i < 6; i++) rack(121 + i * 1.0, -39.1, Math.PI); tag(118.2, 3.6, -46, Math.PI / 2, '中央控制室', 'CONTROL ROOM', 2.6);
  // 長廊:公告、推床、滅火器
  for (const [x, z, r] of [[96, -58.8, 0.1], [117, -55.4, -0.2]]) { bx(x, 0.78, z, 2.1, 0.12, 0.8, M.ydTop, r); bx(x, 0.4, z, 1.8, 0.06, 0.6, M.ydSteel, r); for (const s of [-0.9, 0.9]) bx(x + s, 0.4, z, 0.05, 0.76, 0.7, M.ydSteel, r); so(x, z, 2, 0.8, 0.85); } for (const [x, w] of [[92, 4], [113, 6], [136, 5]]) { const p = scr(x, 2.1, -59.8, 1.1, 1.1, 'ydHaz', 0); }
  // 生物實驗室:實驗桌、抽氣櫃、培養槽
  bench(87, -66, 7); bench(87, -72, 7); bench(100.5, -66, 6); for (let i = 0; i < 5; i++) tank(98.6 + i * 2.05, -76.4, i); for (let i = 0; i < 3; i++) { const z = -63.5 - i * 3.6; bx(81.1, 0.5, z, 1.1, 1, 2.8, M.ydCab); bx(81.1, 2.5, z, 1.1, 1.2, 2.8, M.ydCab); bx(81.6, 1.45, z, 0.04, 0.9, 2.6, M.ydGlass); bx(80.8, 1.45, z, 0.3, 0.9, 2.6, M.ydLite); line([81.1, U + 3.1, z], [81.1, U + H, z], 0.2, M.ydSteel); so(81.1, z, 1.1, 2.8, 3.1); } freezer(107.2, -63, -Math.PI / 2); freezer(107.2, -64.6, -Math.PI / 2, 1); tag(95, 3.6, -59.8, 0, '生物實驗室', 'BIOLAB', 3, '#5a1c14', '#ffb02a'); scr(105.4, 2, -77.65, 1.3, 1.3, 'ydHaz', 0);
  // 低溫樣本庫:厚重的艙門框、整排冷凍櫃、中央的容器
  bx(94, 3.2, -77.6, 5, 0.6, 0.5, M.ylYel || M.ydSteel); for (const x of [91.7, 96.3]) bx(x, 1.5, -77.6, 0.6, 3.2, 0.5, M.ylYel || M.ydSteel); tag(94, 3.9, -77.2, 0, '低溫樣本庫　−80°C', 'CRYO VAULT 0213', 4.6, '#5a1c14', '#ffb02a');
  for (let i = 0; i < 9; i++) if (i !== 4) freezer(82.4 + i * 2.7, -91, 0, i === 6); for (let i = 0; i < 4; i++) { freezer(81.1, -80.6 - i * 2.4, Math.PI / 2); freezer(106.9, -80.6 - i * 2.4, -Math.PI / 2, i === 2); } tank(94, -84.6, 2); for (let i = 0; i < 26; i++) line([81 + i * 1.02, U + H, -79 - (i * 7 % 12)], [81 + i * 1.02, U + H - 0.25 - (i % 4) * 0.14, -79 - (i * 7 % 12)], 0.03, M.ydTop); desk(100.6, -84, Math.PI / 2, 'ydScrC'); scr(93.2, 2.2, -91.45, 2.6, 1.5, 'ydScrC', 0);
  for (const [x, z, r] of [[84, -89, 1.6], [103, -80, 1.4], [90, -80, 1.1]]) { const p = new THREE.Mesh(new THREE.CircleGeometry(r, 20), M.ydSnow); p.rotation.x = -Math.PI / 2; p.position.set(x, U + 0.05, z); DECOR.add(p); }

  // ===== 主望遠鏡大廳:圓形基座、環形走道、大圓頂 (圓頂與望遠鏡在場景裡,會轉) =====
  { const s = new THREE.Shape(), h = new THREE.Path(); s.moveTo(-16, -16); s.lineTo(16, -16); s.lineTo(16, 16); s.lineTo(-16, 16); h.absarc(0, 0, YL.DR - 0.2, 0, TAU, true); s.holes.push(h); const g = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false, curveSegments: 40 }), o = new THREE.Mesh(g, M.ydCab); o.rotation.x = Math.PI / 2; o.position.set(tx, U + YL.DY + 0.4, tz); o.castShadow = o.receiveShadow = true; DECOR.add(o); }
  cyl(tx, U, tz, 4.2, 4, 0.9, M.ydPanel, 40); so(tx, tz, 6.4, 6.4, 1.2); so(tx, tz, 7.8, 3.6, 1.2); so(tx, tz, 3.6, 7.8, 1.2); { const r = new THREE.Mesh(new THREE.TorusGeometry(4.25, 0.07, 8, 60), M.ydBlueL); r.rotation.x = Math.PI / 2; r.position.set(tx, U + 0.9, tz); DECOR.add(r); } for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; bx(tx + Math.cos(a) * 6.4, 0.05, tz + Math.sin(a) * 6.4, 0.9, 0.02, 0.24, M.ylYel || M.ydSteel, -a); }
  for (const [x, z, r] of [[111, -63, Math.PI], [111, -89, 0.6], [137, -89, -0.6], [137, -64, 2.6]]) { desk(x, z, r, 'ydScrB'); } for (let i = 0; i < 5; i++) rack(114.6 + i * 1.02, -91, 0); for (let i = 0; i < 5; i++) rack(128.4 + i * 1.02, -91, 0); for (let i = 0; i < 6; i++) { const z = -87 + i * 4.6; for (const x of [108.5, 139.2]) if (!(x < 110 && z > -73 && z < -67)) { bx(x, 4.4, z, 0.4, 8.8, 0.4, M.ydFrame); bx(x + (x < 120 ? 0.25 : -0.25), 5.4, z, 0.08, 1.8, 0.2, M.ydLite); } }
  for (const y of [5.6, 6.6]) for (const [a, b] of [[[109, -91.2], [139, -91.2]], [[139, -91.2], [139, -60.6]]]) line([a[0], U + y, a[1]], [b[0], U + y, b[1]], 0.05, M.ydSteel); scr(124, 5.8, -91.4, 9, 4.4, 'ydScrB', 0); tag(124, 3.6, -59.8, 0, '主望遠鏡大廳', 'MAIN TELESCOPE', 3.6);
  cratesAt([[136, -80, 1.1], [112.4, -80, 1.1]].map(([x, z, s]) => [x, z, s, U]));
  // 門前廣場:旗杆、雪地摩托車、導引燈、雪堆
  for (const x of [94, 114]) { line([x, U, -31], [x, U + 7, -31], 0.07, M.ydSteel); so(x, -31, 0.2, 0.2, 5); } bx(94.9, 6.3, -31, 1.7, 1, 0.03, M.ydSeat); bx(114.9, 6.3, -31, 1.7, 1, 0.03, M.ylYel || M.ydSteel);
  for (const [x, z, r] of [[86, -33.6, 0.2], [89, -33.2, -0.1]]) { bx(x, 0.55, z, 0.7, 0.4, 2.2, M.ydSeat, r); bx(x, 0.8, z + 0.3, 0.45, 0.2, 1.1, M.ydFrame, r); bx(x, 0.95, z - 0.7, 0.7, 0.5, 0.1, M.ydGlass, r); bx(x, 0.18, z + 0.4, 0.5, 0.3, 1.5, M.ydFrame, r); for (const s of [-0.4, 0.4]) bx(x + s, 0.08, z - 0.8, 0.14, 0.07, 1.2, M.ydSteel, r); so(x, z, 0.9, 2.3, 1); }
  for (let z = -33; z < -6; z += 4) for (const x of [100.6, 107.4]) { bx(x, 0.3, z, 0.14, 0.6, 0.14, M.ydFrame); bx(x, 0.62, z, 0.16, 0.08, 0.16, M.ydBlueL); }
  drift(82, -35.6, 2.6, 0.9, U); drift(139, -35.8, 2.6, 1, U); drift(117, -36.6, 2, 0.7, U);
}
// 大圓頂與主望遠鏡:開著一道縫,跟著天上的東西慢慢轉
function ydLabDome(root, V) {
  ydLabMats(); const g = V.dome2 = campaignGroup(root, YL.T[0], YD_UP + YL.DY + 0.4, YL.T[1]), wh = ckPaint(0xd4dade, 0.25, 0.45, 0.5), dk = ckPaint(0x2a3238, 0.4, 0.5, 0.4), st = ckSteel(), R = YL.DR, gap = 0.4;
  const shell = (r, m) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 60, 22, gap / 2, TAU - gap, 0, Math.PI / 2), m); o.castShadow = true; g.add(o); }; shell(R, wh); shell(R - 0.16, new THREE.MeshStandardMaterial({ color: 0x59666e, side: THREE.BackSide, roughness: 0.8 }));
  { const o = new THREE.Mesh(new THREE.TorusGeometry(R + 0.05, 0.36, 10, 80), dk); o.rotation.x = Math.PI / 2; g.add(o); }
  for (let i = 1; i < 14; i++) { const a = gap / 2 + (TAU - gap) * i / 14; for (const r of [R + 0.03, R - 0.22]) { const o = new THREE.Mesh(new THREE.TorusGeometry(r, 0.08, 5, 24, Math.PI / 2), dk); o.rotation.y = -a + Math.PI; g.add(o); } }
  for (const e of [-1, 1]) { const o = new THREE.Mesh(new THREE.TorusGeometry(R + 0.05, 0.22, 6, 26, Math.PI / 2), dk); o.rotation.y = Math.PI + e * gap / 2; g.add(o); }
  // 望遠鏡:叉式基座 + 桁架鏡筒
  const T = campaignGroup(g, 0, -4.2, 0), D = V.tele = g; ckCyl(g, 1.7, 2.1, 1.6, 'y', dk, 0, -7.6, 0, 30); ckCyl(g, 2.3, 2.3, 0.4, 'y', st, 0, -6.7, 0, 36);
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.8, 0.7), wh); a.position.set(0, -4.9, s * 2.35); a.castShadow = true; g.add(a); ckCyl(g, 0.75, 0.75, 0.9, 'z', dk, 0, -4.0, s * 2.35, 24); }
  ckCyl(T, 1.75, 1.85, 2.6, 'y', wh, 0, -0.9, 0, 34); ckCyl(T, 1.95, 1.95, 0.35, 'y', dk, 0, 0.45, 0, 34); ckCyl(T, 1.7, 1.7, 0.3, 'y', dk, 0, 6.6, 0, 34); ckCyl(T, 0.5, 0.5, 1, 'y', dk, 0, 6.6, 0, 18); ckCyl(T, 0.9, 0.7, 1.1, 'y', dk, 0, -2.6, 0, 22);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, b = a + (i % 2 ? 1 : -1) * TAU / 16; rod(T, new V3(Math.cos(a) * 1.75, 0.5, Math.sin(a) * 1.75), new V3(Math.cos(b) * 1.62, 6.5, Math.sin(b) * 1.62), 0.075, st); rod(T, new V3(Math.cos(a) * 1.75, 0.5, Math.sin(a) * 1.75), new V3(Math.cos(a + TAU / 16) * 1.62, 6.5, Math.sin(a + TAU / 16) * 1.62), 0.05, st); }
  const mir = new THREE.Mesh(new THREE.CircleGeometry(1.6, 34), new THREE.MeshStandardMaterial({ color: 0x9fd0ea, metalness: 0.9, roughness: 0.05, emissive: 0x12364a })); mir.rotation.x = -Math.PI / 2; mir.position.y = 0.42; T.add(mir); T.rotation.z = 0.72;
}
