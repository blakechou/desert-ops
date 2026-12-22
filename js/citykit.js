'use strict';
// ======================================================================
//  街景模型庫:電車、地鐵列車、汽車、軍用卡車、漁船 / 貨輪 / 軍艦、船身鋼板、遠景
//  全部在建圖時烘焙合批;會動的 (列車、船、卡車) 依材質合併成少數幾個網格
// ======================================================================
const CK = { mat: {}, def: null };
const ckL = (a, b, t) => a + (b - a) * t;
const ckRnd = seed => { let s = (Math.imul(Math.round(seed) + 7919, 2654435761) >>> 0) || 1; const f = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; f(); f(); return f; };
function ckTex(w, h, draw, repeat = false) { const c = makeCanvas(w, h), g = c.getContext('2d'); draw(g, w, h); return canvasTex(c, { srgb: true, repeat }); }
const ckM = (key, make) => CK.mat[key] || (CK.mat[key] = make());
const ckHex = (hex, k = 1) => { const c = new THREE.Color(hex); return `rgb(${c.r * 255 * k | 0},${c.g * 255 * k | 0},${c.b * 255 * k | 0})`; };
// 髒污:上緣流下的水痕、下緣的泥、零星鏽點 (中性色,乘上車漆顏色)
function ckGrime(rust = 0.5) {
  return ckM('grime' + rust, () => {
    const r = ckRnd(31 + rust * 10);
    return ckTex(512, 512, (g, w, h) => {
      g.fillStyle = '#e4e2de'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, R = 14 + r() * 60, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, r() < 0.5 ? '#ffffff20' : '#6b615420'); q.addColorStop(1, '#88888800'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); }
      for (let i = 0; i < 150; i++) { const x = r() * w, y = r() < 0.6 ? 0 : r() * h * 0.6, l = 30 + r() ** 2 * 260; const q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, '#4a3f3445'); q.addColorStop(1, '#4a3f3400'); g.fillStyle = q; g.fillRect(x, y, 1 + r() * 5, l); }
      const mud = g.createLinearGradient(0, h, 0, h * 0.55); mud.addColorStop(0, '#54483ac0'); mud.addColorStop(0.4, '#5c50404a'); mud.addColorStop(1, '#5c504000'); g.fillStyle = mud; g.fillRect(0, h * 0.5, w, h * 0.5);
      for (let i = 0; i < 80 * rust; i++) { const x = r() * w, y = r() * h, s = 1 + r() ** 3 * 7; g.fillStyle = r() < 0.5 ? '#6b3417b0' : '#48210fc0'; g.beginPath(); g.ellipse(x, y, s, s * (0.5 + r()), r() * 3, 0, TAU); g.fill(); g.fillStyle = '#7a3e1c40'; g.fillRect(x - s * 0.4, y, s * 0.8, s * 5); }
      for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? '#ffffff14' : '#1a140e18'; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    }, true);
  });
}
const ckPaint = (hex, metal = 0.25, rough = 0.42, rust = 0.5) => ckM('p' + hex + '_' + metal + rough + rust, () => std({ color: hex, map: ckGrime(rust), metalness: metal, roughness: rough, envMapIntensity: 0.9 }));
const ckFlat = (hex, metal = 0, rough = 0.8, o = {}) => ckM('f' + hex + '_' + metal + rough + (o.key || ''), () => { delete o.key; return std(Object.assign({ color: hex, metalness: metal, roughness: rough }, o)); });
const ckLit = (hex, k = 1) => ckM('l' + hex + k, () => { const c = new THREE.Color(hex).convertSRGBToLinear().multiplyScalar(k); return new THREE.MeshBasicMaterial({ color: c }); });
const ckBlack = () => ckFlat(0x141516, 0.2, 0.75), ckSteel = () => ckFlat(0x777d80, 0.75, 0.42), ckRubber = () => ckFlat(0x1b1b1b, 0, 0.95);
// 車窗:反光漸層 + 椅背、扶手的剪影;破掉的有放射狀裂紋
function ckGlass(kind) {
  return ckM('glass' + kind, () => {
    const r = ckRnd(kind.length * 97 + kind.charCodeAt(0) * 7);
    const map = ckTex(256, 256, (g, w, h) => {
      const q = g.createLinearGradient(0, 0, w * 0.35, h); q.addColorStop(0, '#75858c'); q.addColorStop(0.35, '#313d43'); q.addColorStop(1, '#0c1113'); g.fillStyle = q; g.fillRect(0, 0, w, h);
      g.fillStyle = '#080b0ccc';
      if (kind[0] === 's' || kind[0] === 'c') { for (const x of [26, 142]) { g.beginPath(); g.roundRect ? g.roundRect(x, 130, 88, 150, 18) : g.rect(x, 130, 88, 150); g.fill(); } g.fillStyle = '#9aa39a50'; g.fillRect(124, 0, 5, h); g.fillRect(0, 34, w, 4); for (let i = 0; i < 4; i++) { g.fillRect(30 + i * 60, 34, 3, 30); g.fillRect(22 + i * 60, 62, 18, 12); } }
      if (kind[0] === 'v') { for (const x of [58, 150]) { g.beginPath(); g.ellipse(x, 120, 17, 26, 0, 0, TAU); g.fill(); g.fillRect(x - 26, 142, 52, 120); } }
      if (kind[0] === 'w') { g.fillStyle = '#c8b48a30'; for (let i = 0; i < 12; i++) g.fillRect(i * 22, 0, 9, h); }
      g.save(); g.globalAlpha = 0.13; g.fillStyle = '#d6e6ee'; g.beginPath(); g.moveTo(40, 0); g.lineTo(120, 0); g.lineTo(20, h); g.lineTo(-60, h); g.fill(); g.beginPath(); g.moveTo(150, 0); g.lineTo(176, 0); g.lineTo(76, h); g.lineTo(50, h); g.fill(); g.restore();
      for (let i = 0; i < 1500; i++) { const e = r() ** 2 * 60, a = Math.floor(r() * 4); g.fillStyle = '#a89c8830'; g.fillRect(a === 0 ? e : a === 1 ? w - e : r() * w, a === 2 ? e : a === 3 ? h - e : r() * h, 2, 3); }
      if (/x$/.test(kind)) {   // 破窗
        const cx = 90 + r() * 80, cy = 80 + r() * 80; g.fillStyle = '#030404'; g.beginPath(); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU, R = 18 + r() * 52; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * R, cy + Math.sin(a) * R); } g.fill();
        g.strokeStyle = '#dfe9eca0'; for (let i = 0; i < 22; i++) { const a = r() * TAU; g.lineWidth = 0.6 + r(); g.beginPath(); g.moveTo(cx + Math.cos(a) * 26, cy + Math.sin(a) * 26); g.lineTo(cx + Math.cos(a + 0.1) * 110, cy + Math.sin(a - 0.1) * 110); g.lineTo(cx + Math.cos(a) * 240, cy + Math.sin(a) * 240); g.stroke(); }
        for (const R of [46, 78, 118]) { g.lineWidth = 0.7; g.beginPath(); for (let i = 0; i <= 16; i++) { const a = i / 16 * TAU, q2 = R * (0.86 + r() * 0.28); g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q2, cy + Math.sin(a) * q2); } g.stroke(); }
      }
    });
    return std({ map, metalness: 0.35, roughness: 0.14, envMapIntensity: 1.1 });
  });
}
const ckClear = () => ckM('clear', () => std({ color: 0x9fb4b8, metalness: 0.4, roughness: 0.06, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide }));

// ---------- 幾何小工具 ----------
const ckMesh = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
const ckCyl = (g, r1, r2, len, axis, mat, x, y, z, seg = 16) => { const c = new THREE.CylinderGeometry(r1, r2, len, seg); if (axis === 'x') c.rotateZ(Math.PI / 2); else if (axis === 'z') c.rotateX(Math.PI / 2); return ckMesh(g, c, mat, x, y, z); };
const ckFace = (g, x, y, z, w, h, ry, mat, rx = 0) => { const p = ckMesh(g, new THREE.PlaneGeometry(w, h), mat, x, y, z); p.rotation.set(rx, ry, 0, 'YXZ'); p.castShadow = false; return p; };
const ckRod = (g, a, b, r, mat) => rod(g, new V3(...a), new V3(...b), r, mat);
// 平面投影 UV:u 沿長軸、v 沿高度
function ckUV(geo, ulen, y0, h, axis = 'x') { const P = geo.attributes.position, U = geo.attributes.uv; const a = axis === 'x' ? 'getX' : 'getZ', b = axis === 'x' ? 'getZ' : 'getX'; for (let i = 0; i < P.count; i++) U.setXY(i, P[a](i) / ulen + 0.5 + P[b](i) * 0.05, (P.getY(i) - y0) / h); return geo; }
// 側面輪廓 (x,y) 往左右擠出;taper(y) 讓車身往上收窄
function ckSide(pts, width, bevel, ulen, y0, h, taper) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), geo = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 6 });
  geo.translate(0, 0, -(width - bevel * 2) / 2);
  if (taper) { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) * taper(P.getY(i), P.getX(i))); geo.computeVertexNormals(); }
  ckUV(geo, ulen, y0, h);   // 朝上、朝前後的面改用寬度方向貼圖,避免拉成條紋
  const N = geo.attributes.normal, P = geo.attributes.position, U = geo.attributes.uv;
  for (let i = 0; i < P.count; i += 3) { if (Math.abs(N.getZ(i)) + Math.abs(N.getZ(i + 1)) + Math.abs(N.getZ(i + 2)) > 1.5) continue; const up = Math.abs(N.getY(i)) > 0.8; for (let k = i; k < i + 3; k++) U.setXY(k, P.getZ(k) / width * 0.98 + 0.5, up ? P.getX(k) / ulen + 0.5 : (P.getY(k) - y0) / h); }
  return geo;
}
// 橫剖面環 (每一環點數相同) 連成曲面
function ckLoft(rings, uvf) {
  const n = rings[0].length, pos = [], uv = [], idx = [];
  rings.forEach((R, i) => R.forEach((p, k) => { pos.push(p[0], p[1], p[2]); const q = uvf ? uvf(p, i, k) : [i / (rings.length - 1), k / (n - 1)]; uv.push(q[0], q[1]); }));
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// 把整組靜態零件依材質合併 (userData.keep 的子物件維持獨立,可以動)
function ckMerge(src) {
  const out = new THREE.Group(), by = new Map(), keep = []; src.updateMatrixWorld(true);
  const walk = o => { if (o.userData.keep) { keep.push(o); return; } if (o.isMesh) { const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(g); } for (const c of o.children) walk(c); };
  for (const c of src.children.slice()) walk(c);
  for (const [m, l] of by) { const k = new THREE.Mesh(mergeGeos(l), m); k.castShadow = !m.transparent; k.receiveShadow = true; out.add(k); }
  for (const k of keep) out.add(k);
  return out;
}

// ======================================================================
//  輪胎:有弧度的胎壁 + 輪框貼圖
// ======================================================================
function ckHub(kind) {
  return ckM('hub' + kind, () => std({ metalness: 0.6, roughness: 0.4, map: ckTex(128, 128, g => {
    const c = kind === 'mil' ? '#4a5038' : kind === 'burnt' ? '#5a3a28' : '#9a9d9f'; g.fillStyle = '#17181a'; g.fillRect(0, 0, 128, 128); g.translate(64, 64);
    g.fillStyle = c; g.beginPath(); g.arc(0, 0, 61, 0, TAU); g.fill(); g.fillStyle = '#1d1f21';
    if (kind === 'spoke') for (let i = 0; i < 5; i++) { g.save(); g.rotate(i / 5 * TAU); g.beginPath(); g.moveTo(-15, -19); g.lineTo(-25, -50); g.lineTo(25, -50); g.lineTo(15, -19); g.fill(); g.restore(); }
    else for (let i = 0; i < (kind === 'mil' ? 6 : 10); i++) { g.save(); g.rotate(i / (kind === 'mil' ? 6 : 10) * TAU); g.beginPath(); g.ellipse(0, -41, kind === 'mil' ? 10 : 5, 8, 0, 0, TAU); g.fill(); g.restore(); }
    g.fillStyle = '#6d7072'; g.beginPath(); g.arc(0, 0, 16, 0, TAU); g.fill(); g.fillStyle = '#2b2d2f'; for (let i = 0; i < 5; i++) { g.save(); g.rotate(i / 5 * TAU + 0.3); g.beginPath(); g.arc(0, -10, 2.6, 0, TAU); g.fill(); g.restore(); }
    for (let i = 0; i < 700; i++) { g.fillStyle = '#4a3a2840'; const a = Math.random() * TAU, R = 20 + Math.random() * 42; g.fillRect(Math.cos(a) * R, Math.sin(a) * R, 3, 3); }
  }) }));
}
function ckWheel(g, x, z, R, W, hub, tread = false) {   // 軸沿 z
  const s = Math.sign(z) || 1, w2 = W / 2, k = R * 0.6, prof = [[k, -w2 * 0.86], [R * 0.82, -w2], [R * 0.97, -w2 * 0.8], [R, -w2 * 0.45], [R, w2 * 0.45], [R * 0.97, w2 * 0.8], [R * 0.82, w2], [k, w2 * 0.86]].map(p => new THREE.Vector2(p[0], p[1]));
  const t = new THREE.LatheGeometry(prof, 22); t.rotateX(Math.PI / 2);
  const o = new THREE.Group(); o.position.set(x, R, z); g.add(o); ckMesh(o, t, ckRubber());
  if (tread) for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, b = lb(o, 0.09, 0.05, W * 0.92, ckRubber(), Math.cos(a) * R, Math.sin(a) * R, 0); b.rotation.z = a + Math.PI / 2; }
  const d = new THREE.CircleGeometry(k * 1.03, 20); for (const q of [1, -1]) { const m = ckMesh(o, d, q === 1 ? ckHub(hub) : ckBlack(), 0, 0, s * q * w2 * 0.8); m.rotation.y = s * q > 0 ? 0 : Math.PI; }
  ckCyl(o, 0.05, 0.05, 0.07, 'z', ckSteel(), 0, 0, s * w2 * 0.85, 8);
  return o;
}

// ======================================================================
//  汽車:轎車、掀背、休旅、皮卡、廂型車;不同顏色、破窗、爆胎、燒毀
// ======================================================================
const CK_CAR_COL = [0xb9bcbd, 0x2a3138, 0x6e2020, 0x24405e, 0xd3d0c6, 0x39463a, 0x8a7a5c, 0x171819, 0x5b6a74, 0x7c4a26];
const ckPlate = i => ckM('plate' + i, () => std({ roughness: 0.6, map: ckTex(128, 48, g => { g.fillStyle = '#ddd9cc'; g.fillRect(0, 0, 128, 48); g.strokeStyle = '#33363a'; g.lineWidth = 3; g.strokeRect(3, 3, 122, 42); g.fillStyle = '#22262a'; g.font = 'bold 30px monospace'; g.fillText(['KX-204', 'BT-771', '3R-098', 'MH-516'][i], 9, 35); g.fillStyle = '#5a483660'; g.fillRect(0, 34, 128, 14); }) }));
const ckLens = red => ckM('lens' + red, () => std({ roughness: 0.18, metalness: 0.25, map: ckTex(96, 48, g => { g.fillStyle = red ? '#6d1410' : '#b9bfc0'; g.fillRect(0, 0, 96, 48); if (red) { g.fillStyle = '#a5531c'; g.fillRect(64, 0, 32, 48); g.strokeStyle = '#3a0705'; } else { g.fillStyle = '#eef2f2'; g.beginPath(); g.arc(30, 24, 17, 0, TAU); g.fill(); g.fillStyle = '#7d8587'; g.beginPath(); g.arc(30, 24, 8, 0, TAU); g.fill(); g.fillStyle = '#c08a4a'; g.fillRect(74, 4, 18, 40); g.strokeStyle = '#6d7577'; } g.lineWidth = 1; for (let i = 0; i < 96; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 48); g.stroke(); } }) }));
const ckGrille = () => ckM('grille', () => std({ metalness: 0.5, roughness: 0.5, map: ckTex(128, 48, g => { g.fillStyle = '#0a0b0c'; g.fillRect(0, 0, 128, 48); g.fillStyle = '#555a5c'; for (let y = 4; y < 48; y += 8) g.fillRect(0, y, 128, 3); g.fillRect(62, 0, 4, 48); }) }));
function ckCar(x, z, ry) {
  const r = ckRnd(x * 131.7 + z * 57.3 + 11), zm = CK.def && CK.def.zmOnly, q = r();
  const kind = q < 0.34 ? 'sedan' : q < 0.56 ? 'hatch' : q < 0.72 ? 'suv' : q < 0.84 ? 'pickup' : zm ? 'van' : 'sedan';
  const burnt = r() < 0.14, taxi = !burnt && kind === 'sedan' && r() < 0.22, col = taxi ? 0xc99a1e : kind === 'van' ? [0xcfccc2, 0x8d9698, 0x3d5a6b][r() * 3 | 0] : CK_CAR_COL[r() * CK_CAR_COL.length | 0];
  const body = burnt ? ckPaint(0x4b3a30, 0.1, 0.95, 3) : ckPaint(col, 0.35, 0.34, 0.5), dark = ckBlack(), H = kind === 'van' ? 1.92 : kind === 'suv' ? 1.6 : 1.45;
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry + Math.PI / 2; DECOR.add(g);   // 本地 +x = 車頭
  const wx = 1.31, wr = 0.33, arch = 0.4, belt = kind === 'van' ? 1.02 : kind === 'suv' ? 1.0 : 0.92, arc = (cx, out) => { for (let i = 0; i <= 9; i++) { const a = i / 9 * Math.PI; out.push([cx + Math.cos(a) * arch, 0.3 + Math.sin(a) * arch]); } };
  const low = []; low.push([2.02, 0.3]); arc(wx, low); arc(-wx, low); low.push([-2.02, 0.3], [-2.1, 0.5]);
  if (kind === 'van') low.push([-2.08, belt], [1.45, belt], [1.98, 0.84], [2.1, 0.6]);
  else if (kind === 'pickup') low.push([-2.09, belt], [1.02, belt], [1.86, 0.86], [2.06, 0.72], [2.1, 0.5]);
  else if (kind === 'sedan') low.push([-2.07, 0.8], [-1.98, 0.9], [-1.4, 0.94], [1.0, belt], [1.8, 0.8], [2.05, 0.68], [2.1, 0.48]);
  else low.push([-2.08, 0.86], [-2.02, belt], [1.0, belt], [1.8, belt - 0.12], [2.05, belt - 0.26], [2.1, 0.5]);
  ckMesh(g, ckSide(low, 1.76, 0.05, 4.2, 0.2, 1.1, (y, x) => (1 - 0.07 * sst(0.62, 1.0, y) - 0.03 * sst(0.5, 0.3, y)) * (1 - 0.1 * sst(1.5, 2.1, Math.abs(x)))), body);
  lb(g, 3.5, 0.2, 1.3, dark, 0, 0.36, 0);
  for (const cx of [wx, -wx]) { const c = new THREE.CylinderGeometry(arch, arch, 1.5, 14, 1, true, 0, TAU); c.rotateX(Math.PI / 2); const m = ckMesh(g, c, ckM('archIn', () => std({ color: 0x0d0d0e, roughness: 1, side: THREE.BackSide })), cx, 0.32, 0); m.castShadow = false; }
  // 車艙:玻璃用同一個側面輪廓,外面再加車頂、車柱
  const cab = { sedan: [[-1.62, 0.93], [-1.02, 1.4], [0.2, 1.42], [0.98, 0.92]], hatch: [[-2.0, 0.92], [-1.72, 1.37], [0.12, 1.42], [0.98, 0.92]], suv: [[-2.02, 1.0], [-1.86, 1.55], [0.22, 1.57], [0.95, 1.0]], pickup: [[-0.5, 0.92], [-0.42, 1.41], [0.42, 1.43], [1.02, 0.92]], van: [[-2.04, 1.02], [-2.0, 1.86], [0.95, 1.88], [1.55, 1.02]] }[kind];
  const top = cab[1][1], taperTop = kind === 'van' ? 0.9 : 0.8, tz = y => 0.8 * (1 - (1 - taperTop) * clamp((y - belt) / (top - belt), 0, 1));
  const gl = burnt ? ckFlat(0x060606, 0, 1) : ckGlass(r() < 0.45 ? 'vx' : 'v');
  { const geo = ckSide(cab, 1.6, 0, 1.9, belt, top - belt, y => tz(y) / 0.8); ckMesh(g, geo, gl); }
  const pil = (a, b, w) => { for (const s of [-1, 1]) ckRod(g, [a[0], a[1], s * (tz(a[1]) + 0.005)], [b[0], b[1], s * (tz(b[1]) + 0.005)], w, body); };
  pil(cab[0], cab[1], 0.045); pil(cab[3], cab[2], 0.04); { const mx = kind === 'pickup' ? -0.02 : -0.32; if (kind !== 'pickup') pil([mx, belt], [mx + 0.02, top], 0.035); }
  { const a = cab[1], b = cab[2], y0 = a[1] - 0.03; ckMesh(g, ckSide([[a[0] - 0.06, y0], [a[0], y0 + 0.055], [(a[0] + b[0]) / 2, y0 + 0.085], [b[0] - 0.02, y0 + 0.065], [b[0] + 0.07, y0 - 0.005]], tz(top) * 2 + 0.06, 0.025, 3, 0.8, 1), body); }
  if (kind === 'van') for (const s of [-1, 1]) { const p = ckMesh(g, ckSide([[-2.03, belt - 0.02], [-1.99, 1.86], [-0.05, 1.87], [-0.05, belt - 0.02]], 0.03, 0, 4.2, 0.2, 1.8), body, 0, 0, s * 0.765); p.rotation.x = -s * 0.096; p.position.z = s * (tz(1.44) + 0.012 + 0.139); p.position.y = 0; }
  if (kind === 'pickup') { lb(g, 1.42, 0.02, 1.36, dark, -1.3, 0.93, 0); for (const s of [-1, 1]) lb(g, 1.5, 0.05, 0.1, dark, -1.3, 0.945, s * 0.76); lb(g, 0.07, 0.46, 1.4, body, -0.56, 1.12, 0); if (r() < 0.6) { lb(g, 0.6, 0.34, 0.5, MATS.wood, -1.5, 1.1, 0.25); lb(g, 0.42, 0.26, 0.6, MATS.burlap, -0.95, 1.06, -0.3); } }
  // 門縫、把手、飾條
  for (const s of [-1, 1]) {
    const seams = kind === 'pickup' ? [0.86, -0.5] : kind === 'van' ? [1.02, 0.0, -1.0] : [0.88, -0.3, -1.06]; for (const sx of seams) lb(g, 0.014, belt - 0.42, 0.012, dark, sx, (belt + 0.42) / 2, s * 0.868);
    lb(g, 2.0, 0.012, 0.012, dark, 0, 0.44, s * 0.878); lb(g, 1.82, 0.04, 0.02, dark, 0, 0.6, s * 0.884);
    for (const sx of seams.slice(0, 2)) lb(g, 0.15, 0.03, 0.03, ckSteel(), sx - 0.98 + (kind === 'pickup' ? 0.2 : 0.02), belt - 0.1, s * 0.86);
    lb(g, 0.08, 0.12, 0.2, burnt ? dark : body, 0.86, belt + 0.09, s * 0.92); ckRod(g, [0.86, belt + 0.04, s * 0.8], [0.86, belt + 0.06, s * 0.88], 0.018, dark);
    if (!(burnt && s > 0)) ckFace(g, 2.07 - (kind === 'van' ? 0.02 : 0.03), 0.64, s * 0.54, 0.38, 0.16, Math.PI / 2, ckLens(0), 0).position.x = 2.108;
    ckFace(g, -2.112, 0.72, s * 0.56, 0.32, 0.18, -Math.PI / 2, ckLens(1));
  }
  ckFace(g, 2.112, 0.62, 0, 0.66, 0.16, Math.PI / 2, ckGrille());
  for (const e of [1, -1]) { const b = lb(g, 0.1, 0.2, 1.6, r() < 0.5 && !burnt ? body : dark, e * 2.09, 0.42, 0); lb(g, 0.02, 0.05, 1.5, dark, e * 2.145, 0.5, 0); for (const s of [-1, 1]) { const c = lb(g, 0.34, 0.2, 0.05, b.material, e * 1.96, 0.42, s * 0.82); c.rotation.y = e * s * 0.2; } if (e === 1 && r() < 0.3) { b.rotation.x = 0.12; b.position.y -= 0.05; } ckFace(g, e * 2.158, 0.44, 0, 0.44, 0.13, e * Math.PI / 2, ckPlate(r() * 4 | 0)); }
  ckRod(g, [0.92, belt + 0.04, 0.42], [0.62, belt + 0.23, 0.02], 0.011, dark); ckRod(g, [0.92, belt + 0.04, -0.12], [0.62, belt + 0.23, -0.5], 0.011, dark);
  if (kind === 'suv' || kind === 'van') for (const s of [-1, 1]) lb(g, 1.7, 0.03, 0.035, dark, kind === 'van' ? -0.7 : -0.8, top + 0.075, s * 0.5);
  if (taxi) { lb(g, 0.24, 0.13, 0.5, ckM('taxi', () => std({ roughness: 0.5, map: ckTex(128, 48, c => { c.fillStyle = '#eee3bd'; c.fillRect(0, 0, 128, 48); c.fillStyle = '#1c1c1c'; c.font = '900 38px sans-serif'; c.textAlign = 'center'; c.fillText('TAXI', 64, 38); }) })), -0.35, top + 0.13, 0); for (const s of [-1, 1]) lb(g, 1.6, 0.1, 0.012, dark, 0, 0.75, s * 0.888); }
  // 輪子:偶爾少一顆或爆胎
  const miss = r() < 0.22 ? r() * 4 | 0 : -1, flat = r() * 6 | 0; let i = 0;
  for (const cx of [wx, -wx]) for (const s of [-1, 1]) { const n = i++; if (n === miss) { ckCyl(g, 0.15, 0.15, 0.08, 'z', ckSteel(), cx, 0.3, s * 0.74, 14); continue; } const w = ckWheel(g, cx, s * 0.76, wr, 0.21, burnt ? 'burnt' : kind === 'pickup' || kind === 'van' ? 'disc' : 'spoke'); if (n === flat) { w.scale.set(1.04, 0.86, 1.12); w.position.y = 0.285; } }
  if (!burnt && r() < 0.35) { const s = r() < 0.5 ? -1 : 1, d = new THREE.Group(); d.position.set(0.86, 0, s * 0.85); d.rotation.y = s * -0.95; g.add(d); lb(d, 1.12, belt - 0.42, 0.06, body, -0.56, (belt + 0.42) / 2, 0); lb(d, 0.95, 0.05, 0.05, dark, -0.56, belt + 0.02, 0); lb(g, 1.1, belt - 0.44, 0.02, dark, 0.3, (belt + 0.42) / 2, s * 0.876); }
  if (burnt || r() < 0.4) for (let k = 0; k < 9; k++) { const p = lb(g, 0.05 + r() * 0.07, 0.006, 0.05 + r() * 0.05, ckClear(), -1.4 + r() * 2.6, 0.006, (r() < 0.5 ? -1 : 1) * (1 + r() * 0.35)); p.rotation.y = r() * 3; }
  g.rotation.z = (r() - 0.5) * 0.018;
  return H;
}

// ======================================================================
//  街頭電車:弧形車頂、收窄車頭、窗框、折門、集電弓、轉向架
// ======================================================================
function ckTramSkin(k, L) {
  const n = Math.max(6, Math.round(L / 1.36)), doors = n < 10 ? [1, n - 2] : [1, n >> 1, n - 2];
  const mat = ckM('tram' + k + '_' + n, () => {
    const col = [['#7c2f28', '#d8cba8'], ['#2d5a50', '#ddd6bd'], ['#28465f', '#cfd2c8']][k], r = ckRnd(k * 40 + n);
    const map = ckTex(2048, 512, (g, w, h) => {
      const Y = y => h - y / 3.3 * h; g.fillStyle = col[0]; g.fillRect(0, 0, w, h); g.fillStyle = col[1]; g.fillRect(0, Y(2.78), w, Y(1.36) - Y(2.78)); g.fillStyle = '#c9a44e'; g.fillRect(0, Y(1.36), w, 5); g.fillRect(0, Y(1.28), w, 2); g.fillStyle = '#5b5d5c'; g.fillRect(0, 0, w, Y(2.86)); g.fillStyle = '#2b2c2c'; g.fillRect(0, Y(0.5), w, h);
      g.fillStyle = '#17181a88'; for (let i = 0; i <= n; i++) { g.fillRect(i / n * w - 1, Y(1.3), 2, Y(0.5) - Y(1.3)); } for (let x = 0; x < w; x += 22) { g.fillStyle = '#00000030'; g.fillRect(x, Y(1.25), 3, 3); g.fillRect(x, Y(0.56), 3, 3); g.fillRect(x, Y(2.7), 3, 3); }
      for (let i = 0; i < n; i++) if (doors.includes(i)) { const x = i / n * w, bw = w / n; g.fillStyle = '#1c1d1e'; g.fillRect(x + 3, Y(2.62), bw - 6, Y(0.4) - Y(2.62)); g.fillStyle = col[0]; for (let q = 0; q < 4; q++) g.fillRect(x + 7 + q * (bw - 12) / 4, Y(2.56), (bw - 12) / 4 - 5, Y(0.46) - Y(2.56)); }
      g.fillStyle = '#ecdfb6'; g.font = 'bold 46px serif'; g.textAlign = 'center'; const tx = (n >> 1) + (doors.includes(n >> 1) ? 1.5 : 0.5); g.fillText(['霧港電車', '環城線', '濱海線'][k], (tx + 1) / n * w, Y(0.82)); g.font = 'bold 40px sans-serif'; g.fillText(['214', '087', '163'][k], 0.45 / n * w, Y(0.84)); g.fillText(['214', '087', '163'][k], (n - 0.45) / n * w, Y(0.84));
      if (k !== 1) { g.save(); g.translate((k ? 3.6 : 4) / n * w, Y(0.92)); g.rotate(-0.06); g.font = '900 78px sans-serif'; g.fillStyle = '#1a2a2ccc'; g.fillText(k ? 'NO EXIT' : 'HELP US', 0, 20); g.restore(); }
      for (let i = 0; i < 420; i++) { const x = r() * w, y = r() < 0.5 ? Y(2.8) : Y(1.34), l = r() ** 2 * 170; const q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, '#3a2c2060'); q.addColorStop(1, '#3a2c2000'); g.fillStyle = q; g.fillRect(x, y, 1 + r() * 6, l); }
      for (let i = 0; i < 130; i++) { const x = r() * w, y = Y(0.45 + r() ** 2 * 0.8), s = 2 + r() ** 3 * 22; g.fillStyle = r() < 0.6 ? '#5e2d15b0' : '#35190cb0'; g.beginPath(); g.ellipse(x, y, s, s * 0.6, 0, 0, TAU); g.fill(); }
      for (let i = 0; i < 16000; i++) { g.fillStyle = i % 2 ? '#ffffff10' : '#15100a1c'; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2); }
      const m = g.createLinearGradient(0, h, 0, Y(1.1)); m.addColorStop(0, '#4a3f32d0'); m.addColorStop(1, '#4a3f3200'); g.fillStyle = m; g.fillRect(0, Y(1.1), w, h);
    });
    return std({ map, metalness: 0.2, roughness: 0.48 });
  });
  return { mat, n, doors };
}
const ckBoard = (key, text, fg = '#ffb63a', bg = '#0c0d0c') => ckM('board' + key + text, () => new THREE.MeshBasicMaterial({ map: ckTex(256, 64, g => { g.fillStyle = bg; g.fillRect(0, 0, 256, 64); g.fillStyle = fg; g.font = 'bold 42px sans-serif'; g.textAlign = 'center'; g.fillText(text, 128, 47, 240); for (let y = 0; y < 64; y += 4) { g.fillStyle = '#00000055'; g.fillRect(0, y, 256, 1); } }), color: 0x9a9a9a }));
function ckTram(x, z, L, k = 0, o = {}) {
  const g = new THREE.Group(); g.position.set(x, o.y || 0, z); g.rotation.set(o.roll || 0, o.ry || 0, o.pitch || 0, 'YXZ'); DECOR.add(g);
  const S = ckTramSkin(k, L), r = ckRnd(x * 3 + z * 17 + k), dark = ckBlack(), steel = ckSteel(), hl = L / 2;
  const prof = [[1.3, 0.34], [1.4, 0.62], [1.43, 1.3], [1.42, 2.5], [1.36, 2.74], [1.12, 2.98], [0.7, 3.12], [0, 3.18]], ring = (px, kz, ky) => { const a = prof.map(p => [px, 0.34 + (p[1] - 0.34) * ky, p[0] * kz]); return a.concat(a.slice(0, -1).reverse().map(p => [p[0], p[1], -p[2]])); };
  // 車頭:兩端 1.1 m 往內收、頂緣後傾
  const xs = [[-hl, 0.8, 0.965], [-hl + 0.25, 0.9, 0.985], [-hl + 0.6, 0.97, 1], [-hl + 1.1, 1, 1], [hl - 1.1, 1, 1], [hl - 0.6, 0.97, 1], [hl - 0.25, 0.9, 0.985], [hl, 0.8, 0.965]];
  const geo = ckLoft(xs.map(q => ring(...q)), p => [p[2] >= 0 ? p[0] / L + 0.5 : 0.5 - p[0] / L, p[1] / 3.3]);
  ckMesh(g, geo, S.mat);
  for (const e of [-1, 1]) {   // 車頭面
    const sh = new THREE.Shape(ring(0, 0.8, 0.965).map(p => new THREE.Vector2(p[2], p[1]))), f = ckMesh(g, ckUV(new THREE.ShapeGeometry(sh), 6, 0, 3.3), S.mat, e * hl, 0, 0); f.rotation.y = e * Math.PI / 2;
    ckFace(g, e * (hl + 0.03), 1.98, 0, 1.9, 1.06, e * Math.PI / 2, ckGlass(r() < 0.6 ? 'sx' : 's'));
    for (const s of [-1, 0, 1]) lb(g, 0.06, 1.14, 0.06, dark, e * (hl + 0.03), 1.98, s * 0.97); for (const y of [1.42, 2.54]) lb(g, 0.07, 0.06, 2.0, dark, e * (hl + 0.03), y, 0);
    ckFace(g, e * (hl + 0.05), 2.78, 0, 1.3, 0.3, e * Math.PI / 2, ckBoard('t', ['7 環城', '停 駛', '3 碼頭'][k])); lb(g, 0.08, 0.36, 1.4, dark, e * hl, 2.78, 0);
    for (const s of [-1, 1]) { ckCyl(g, 0.15, 0.17, 0.12, 'x', steel, e * (hl + 0.04), 0.98, s * 0.72, 18); const c = ckMesh(g, new THREE.CircleGeometry(0.125, 18), ckLens(0), e * (hl + 0.106), 0.98, s * 0.72); c.rotation.y = e * Math.PI / 2; ckFace(g, e * (hl + 0.03), 0.74, s * 0.74, 0.2, 0.1, e * Math.PI / 2, ckLens(1)); ckRod(g, [e * (hl - 0.1), 2.35, s * 1.16], [e * (hl + 0.22), 2.35, s * 1.36], 0.018, dark); lb(g, 0.05, 0.34, 0.16, dark, e * (hl + 0.22), 2.2, s * 1.36); ckRod(g, [e * (hl + 0.07), 1.46, s * 0.5], [e * (hl + 0.07), 2.0, s * 0.18], 0.012, dark); }
    lb(g, 0.24, 0.16, 2.3, dark, e * (hl + 0.04), 0.5, 0); lb(g, 0.5, 0.12, 0.16, steel, e * (hl + 0.26), 0.46, 0); lb(g, 0.1, 0.18, 1.9, dark, e * (hl - 0.05), 0.22, 0);
  }
  // 側窗、窗框、折門玻璃
  const bw = L / S.n;
  for (let i = 0; i < S.n; i++) for (const s of [-1, 1]) {
    const cx = -hl + (i + 0.5) * bw, z0 = s * 1.432, door = S.doors.includes(i), edge = i === 0 || i === S.n - 1; if (edge) { const w = ckFace(g, cx + (i ? -0.18 : 0.18), 1.98, s * 1.425, bw - 0.7, 0.92, s > 0 ? 0 : Math.PI, ckGlass('s')); w.position.z = s * 1.436; continue; }
    if (door) { for (const q of [-1, 1]) ckFace(g, cx + q * bw * 0.235, 1.62, z0 + s * 0.012, bw * 0.38, 1.66, s > 0 ? 0 : Math.PI, ckGlass(r() < 0.4 ? 'wx' : 'w')); lb(g, 0.05, 2.1, 0.05, dark, cx, 1.5, z0 + s * 0.01); lb(g, bw - 0.1, 0.07, 0.24, steel, cx, 0.42, s * 1.46); continue; }
    ckFace(g, cx, 1.98, z0 + s * 0.006, bw - 0.24, 0.94, s > 0 ? 0 : Math.PI, ckGlass(['s', 's', 'sx', 'sa', 'cx'][r() * 5 | 0]));
    for (const y of [1.5, 2.46]) lb(g, bw - 0.16, 0.05, 0.045, dark, cx, y, z0 + s * 0.012); for (const q of [-1, 1]) lb(g, 0.045, 1.0, 0.045, dark, cx + q * (bw / 2 - 0.1), 1.98, z0 + s * 0.012); lb(g, bw - 0.2, 0.035, 0.035, dark, cx, 2.24, z0 + s * 0.016);
  }
  for (const s of [-1, 1]) { lb(g, L - 2.2, 0.05, 0.05, steel, 0, 2.72, s * 1.405); lb(g, L - 2.2, 0.06, 0.03, dark, 0, 1.36, s * 1.44); }
  // 車底、轉向架、輪子
  lb(g, L - 1.4, 0.24, 2.1, dark, 0, 0.44, 0);
  for (const bx of [-hl + 2.3, hl - 2.3]) { for (const s of [-1, 1]) { lb(g, 2.1, 0.16, 0.12, dark, bx, 0.38, s * 0.96); for (const q of [-0.72, 0.72]) { ckCyl(g, 0.31, 0.31, 0.12, 'z', ckFlat(0x4a4038, 0.6, 0.6), bx + q, 0.33, s * 0.78, 20); ckCyl(g, 0.1, 0.1, 0.18, 'z', steel, bx + q, 0.33, s * 0.94, 10); } } lb(g, 0.5, 0.3, 1.6, dark, bx, 0.3, 0); }
  // 車頂設備與集電弓
  const roof = ckPaint(0x5c5f5e, 0.3, 0.7, 1); for (const [q, w] of [[-0.3, 1.9], [0.06, 1.3], [0.33, 1.7]]) { lb(g, w, 0.26, 1.3, roof, q * L, 3.24, 0); for (let i = 0; i < 5; i++) lb(g, w * 0.12, 0.02, 1.1, dark, q * L + (i - 2) * w * 0.17, 3.38, 0); }
  { const px = -0.12 * L, up = o.pan === 0 ? 0.35 : 1; for (const s of [-1, 1]) { ckRod(g, [px - 0.7, 3.2, s * 0.55], [px + 0.4, 3.2 + 0.8 * up, s * 0.4], 0.028, steel); ckRod(g, [px + 0.4, 3.2 + 0.8 * up, s * 0.4], [px - 0.35, 3.2 + 1.65 * up, s * 0.5], 0.022, steel); } lb(g, 0.1, 0.05, 1.7, steel, px - 0.35, 3.2 + 1.67 * up, 0); lb(g, 1.6, 0.06, 1.3, dark, px, 3.17, 0); }
  return g;
}

// ======================================================================
//  地鐵車廂:不鏽鋼波紋板、色帶、弧形車頂、駕駛室、車內座椅 / 扶手 / 廣告
// ======================================================================
const CK_LINE = [['#1f63b8', '環城線'], ['#c67d24', '二號線'], ['#19777d', '北環線']];
function ckMetroSkin(line, w = 4) {
  return ckM('metro' + line, () => {
    const r = ckRnd(60 + line), map = ckTex(1024, 512, (g, W, H) => {
      const Y = y => H - y / 2.8 * H; g.fillStyle = '#b4b9bb'; g.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 7) { const v = 0.4 + 0.6 * Math.abs(Math.sin(y * 0.9)); g.fillStyle = `rgba(255,255,255,${0.12 * v})`; g.fillRect(0, y, W, 2); g.fillStyle = '#3d444830'; g.fillRect(0, y + 3, W, 2); }
      g.fillStyle = '#d4d6d3'; g.fillRect(0, Y(2.5), W, Y(1.12) - Y(2.5)); g.fillStyle = CK_LINE[line][0]; g.fillRect(0, Y(1.12), W, Y(0.86) - Y(1.12)); g.fillStyle = '#ffffff70'; g.fillRect(0, Y(0.83), W, 4); g.fillStyle = '#2c3033'; g.fillRect(0, Y(0.16), W, H);
      for (let i = 0; i < 300; i++) { const x = r() * W, y = r() < 0.6 ? 0 : Y(1.2), l = r() ** 2 * 260; const q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, '#2f2a2450'); q.addColorStop(1, '#2f2a2400'); g.fillStyle = q; g.fillRect(x, y, 1 + r() * 7, l); }
      for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? '#ffffff12' : '#1713101c'; g.fillRect(r() * W, r() * H, 1 + r() * 4, 1 + r() * 2); }
      const m = g.createLinearGradient(0, H, 0, Y(0.8)); m.addColorStop(0, '#2c2723c0'); m.addColorStop(1, '#2c272300'); g.fillStyle = m; g.fillRect(0, Y(0.8), W, H);
    }, true); return std({ map, metalness: 0.55, roughness: 0.38 });
  });
}
const ckAd = i => ckM('ad' + i, () => new THREE.MeshBasicMaterial({ color: 0xb4b4b4, map: ckTex(256, 96, g => { g.fillStyle = ['#d8c79a', '#24525c', '#8c3428', '#dfe0da'][i]; g.fillRect(0, 0, 256, 96); g.fillStyle = i === 0 || i === 3 ? '#23272a' : '#f3ead2'; g.font = 'bold 30px sans-serif'; g.fillText(['霧港海洋館', '看見可疑請通報', '夜班列車 23:40', '請勿倚靠車門'][i], 12, 44, 232); g.font = '18px sans-serif'; g.fillText(['夏季夜間開放', 'REPORT UNUSUAL BITES', 'LAST TRAIN', 'DO NOT LEAN'][i], 13, 74); }) }));
const ckRoute = line => ckM('route' + line, () => new THREE.MeshBasicMaterial({ color: 0xbcbcbc, map: ckTex(512, 64, g => { g.fillStyle = '#eceae2'; g.fillRect(0, 0, 512, 64); g.fillStyle = CK_LINE[line][0]; g.fillRect(24, 26, 464, 8); for (let i = 0; i < 9; i++) { g.fillStyle = '#fff'; g.beginPath(); g.arc(28 + i * 57, 30, 8, 0, TAU); g.fill(); g.strokeStyle = '#333'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#333'; g.font = '13px sans-serif'; g.fillText(['碼頭', '魚市', '飯店', '大街', '舊城', '北環', '西岔', '機廠', '公路'][i], 16 + i * 57, 56); } }) }));
// o:{ line, open: +z 側是會開的車門 (回傳 doors), nose:[前,後], bogie, lit }
function ckMetro(L, W, dxs, o = {}) {
  const g = new THREE.Group(), line = o.line || 0, skin = ckMetroSkin(line), in1 = ckFlat(0xcfd0c8, 0.05, 0.6), dark = ckBlack(), steel = ckSteel(), hl = L / 2, hw = W / 2, glass = ckClear(), leaf = [];
  const doorM = ckPaint(0xb9bec0, 0.55, 0.36, 0.3), seat = ckPaint([0x2d5f9e, 0xa8642a, 0x2b7378][line], 0, 0.6, 0.2), lightM = o.lit === false ? ckFlat(0x8b9092, 0, 0.5) : ckLit(0xeaf2ff, 1.35);
  const D = dxs.slice().sort((a, b) => a - b), segs = []; let a0 = -hl; for (const x of D.concat([hl + 0.95])) { if (x - 0.95 - a0 > 0.04) segs.push([a0, x - 0.95]); a0 = x + 0.95; }
  lb(g, L, 0.06, W - 0.04, ckPaint(0x5c6062, 0.1, 0.8, 0), 0, 0.055, 0);
  const uvBox = (w, h, d, x, y, z) => { const b = new THREE.BoxGeometry(w, h, d), P = b.attributes.position, U = b.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, (P.getX(i) + x) / 4, (P.getY(i) + y) / 2.8); return ckMesh(g, b, skin, x, y, z); };
  for (const s of [-1, 1]) {
    const Z = s * (hw - 0.04), F = s > 0 ? 0 : Math.PI;
    for (const [p, q] of segs) {   // 牆板:窗下、窗上、窗柱;窗戶是透明玻璃
      const w = q - p, m = (p + q) / 2, win = w > 1.3, li = s * (hw - 0.088), lin = (a, b, x, y) => { if (!o.dark) lb(g, a, b, 0.012, in1, x, y, li); }; if (!win) { uvBox(w, 2.6, 0.08, m, 1.3, Z); lin(w, 2.6, m, 1.3); continue; }
      uvBox(w, 1.2, 0.08, m, 0.6, Z); uvBox(w, 0.5, 0.08, m, 2.35, Z); lin(w, 1.2, m, 0.6); lin(w, 0.5, m, 2.35);
      const n = Math.max(1, Math.round((w - 0.4) / 1.6)), bw = (w - 0.4) / n; for (const e of [p + 0.1, q - 0.1]) { uvBox(0.2, 0.9, 0.08, e, 1.65, Z); lin(0.2, 0.9, e, 1.65); } for (let i = 1; i < n; i++) uvBox(0.12, 0.9, 0.08, p + 0.2 + i * bw, 1.65, Z);
      for (let i = 0; i < n; i++) { const x = p + 0.2 + (i + 0.5) * bw; const bad = (i * 7 + Math.round(p * 3) + (s > 0 ? 1 : 0)) % 5 === 0; ckFace(g, x, 1.65, Z, bw - 0.1, 0.9, F, bad && o.wreck ? ckGlass('sx') : o.dark ? ckGlass(i % 2 ? 's' : 'sa') : glass); for (const y of [1.21, 2.09]) lb(g, bw - 0.08, 0.035, 0.12, dark, x, y, Z); for (const e of [-1, 1]) lb(g, 0.035, 0.9, 0.12, dark, x + e * (bw / 2 - 0.06), 1.65, Z); }
      if (!o.dark && w > 1.4) { const sw = w - 0.3, zz = s * (hw - 0.34); lb(g, sw, 0.1, 0.5, seat, m, 0.46, zz); lb(g, sw, 0.52, 0.08, seat, m, 0.78, s * (hw - 0.13)); lb(g, sw, 0.34, 0.06, dark, m, 0.23, s * (hw - 0.5)); for (let i = 1; i < Math.round(sw / 0.5); i++) lb(g, 0.015, 0.54, 0.02, dark, m - sw / 2 + i * 0.5, 0.78, s * (hw - 0.18)); for (const e of [-1, 1]) { ckRod(g, [m + e * sw / 2, 0.1, s * (hw - 0.6)], [m + e * sw / 2, 2.55, s * (hw - 0.6)], 0.018, steel); lb(g, 0.03, 0.7, 0.45, in1, m + e * sw / 2, 0.8, s * (hw - 0.34)); } ckFace(g, m, 2.33, s * (hw - 0.1), Math.min(1.1, sw), 0.32, s > 0 ? Math.PI : 0, ckAd(Math.abs(Math.round(m)) % 4)); }
    }
    for (const x of D) {   // 車門
      lb(g, 1.98, 0.3, 0.1, doorM, x, 2.45, Z); lb(g, 1.9, 0.035, 0.2, ckFlat(0xd0a62c, 0.1, 0.7), x, 0.065, s * (hw - 0.12)); if (!o.dark) ckFace(g, x, 2.44, s * (hw - 0.1), 1.6, 0.2, s > 0 ? Math.PI : 0, ckRoute(line));
      for (const e of [-1, 1]) {
        const m = new THREE.Group(); const lf = (mm) => { lb(m, 0.94, 0.95, 0.05, mm, 0, -0.62, 0); lb(m, 0.94, 0.24, 0.05, mm, 0, 0.97, 0); for (const q of [-1, 1]) lb(m, 0.16, 1.0, 0.05, mm, q * 0.39, 0.36, 0); ckFace(m, 0, 0.36, 0.0, 0.64, 1.0, 0, o.dark ? ckGlass('w') : glass); lb(m, 0.03, 2.2, 0.06, dark, -e * 0.465, 0, 0); lb(m, 0.66, 0.03, 0.06, dark, 0, -0.14, 0); lb(m, 0.66, 0.03, 0.06, dark, 0, 0.86, 0); };
        lf(doorM); if (s > 0 && o.open) { const k = ckMerge(m); k.userData.keep = true; k.position.set(x + e * 0.475, 1.12, hw - 0.1); g.add(k); leaf.push([x, e, k]); } else { m.position.set(x + e * 0.475, 1.12, s * (hw - 0.07)); g.add(m); }
      }
      if (!o.dark) ckRod(g, [x, 0.05, 0], [x, 2.6, 0], 0.022, steel);
    }
    if (!o.dark) { ckRod(g, [-hl + 0.4, 2.12, s * (hw - 0.62)], [hl - 0.4, 2.12, s * (hw - 0.62)], 0.016, steel); for (let x = -hl + 0.8; x < hl - 0.6; x += 0.8) { ckRod(g, [x, 2.12, s * (hw - 0.62)], [x, 1.9, s * (hw - 0.62)], 0.008, dark); const t = ckMesh(g, new THREE.TorusGeometry(0.055, 0.011, 5, 12), in1, x, 1.84, s * (hw - 0.62)); t.rotation.y = Math.PI / 2; } lb(g, L - 0.8, 0.04, 0.22, lightM, 0, 2.58, s * 0.62); }
    // 外側壓條、雨水槽、裙板
    for (const [y, m] of [[0.2, dark], [2.62, steel]]) lb(g, L, 0.05, 0.05, m, 0, y, s * (hw + 0.012));
  }
  { const p = [[hw + 0.01, 2.58], [hw - 0.1, 2.72], [hw * 0.72, 2.84], [hw * 0.36, 2.9], [0, 2.92]], R = x => { const a = p.map(q => [x, q[1], q[0]]); return a.concat(a.slice(0, -1).reverse().map(q => [x, q[1], -q[2]])); }; ckMesh(g, ckLoft([R(-hl), R(hl)], q => [q[0] / 4, 0.97]), skin); lb(g, L, 0.05, W - 0.1, in1, 0, 2.63, 0); for (const x of [-0.3, 0, 0.3]) { lb(g, 2.0, 0.16, 1.5, ckPaint(0x6b7072, 0.4, 0.6, 1), x * L, 2.96, 0); for (let i = 0; i < 6; i++) lb(g, 0.1, 0.02, 1.3, dark, x * L + (i - 2.5) * 0.3, 3.05, 0); } }
  // 兩端:駕駛室 (斜面擋風玻璃) 或貫通道
  const nose = o.nose || [1, 1];
  [1, -1].forEach((e, i) => {
    if (nose[i]) {
      const P = [[hw, 0.12], [hw, 1.1], [hw, 2.5], [hw * 0.75, 2.84], [0, 2.92]], R = (dx, k, lean) => { const a = P.map(q => [e * (hl + dx - lean * Math.max(0, q[1] - 0.95)), 0.12 + (q[1] - 0.12) * (1 - (1 - k) * 0.25), q[0] * k]); return a.concat(a.slice(0, -1).reverse().map(q => [q[0], q[1], -q[2]])); };
      const rings = [R(0, 1, 0), R(0.35, 0.985, 0.03), R(0.7, 0.93, 0.13), R(0.92, 0.82, 0.22)]; if (e < 0) rings.reverse(); ckMesh(g, ckLoft(rings, q => [q[0] / 4, q[1] / 2.8]), skin);
      const F = R(0.92, 0.82, 0.22), c = [e * (hl + 0.82), 1.3, 0], tri = []; for (let k = 0; k < F.length; k++) { const a = F[k], b = F[(k + 1) % F.length]; e > 0 ? tri.push(c, b, a) : tri.push(c, a, b); } { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat(), 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(tri.map(v => [v[2] / 4, v[1] / 2.8]).flat(), 2)); q.computeVertexNormals(); ckMesh(g, q, skin); }
      const f = new THREE.Group(); f.position.set(e * (hl + 0.92), 0, 0); f.rotation.y = e * Math.PI / 2; g.add(f);
      const ws = ckFace(f, 0, 1.78, -0.12, W * 0.72, 0.86, 0, ckGlass(o.wreck ? 'sx' : 'w')); ws.rotation.x = -0.21; for (const s of [-1, 0, 1]) { const b = lb(f, 0.05, 0.92, 0.05, dark, s * W * 0.36, 1.78, -0.115); b.rotation.x = -0.21; }
      lb(f, W * 0.74, 0.62, 0.05, dark, 0, 0.96, 0.02); lb(f, W * 0.76, 0.12, 0.09, ckFlat(new THREE.Color(CK_LINE[line][0]).getHex(), 0.1, 0.5), 0, 0.62, 0.03);
      const b = ckFace(f, 0, 2.38, -0.27, 1.5, 0.26, 0, ckBoard('m', o.dest || CK_LINE[line][1])); b.rotation.x = -0.21;
      for (const s of [-1, 1]) { for (const [dx, m] of [[0.0, o.lit === false ? ckLens(0) : ckLit(0xfff1c8, 3)], [-0.25, ckLens(1)]]) { const h = ckMesh(f, new THREE.CircleGeometry(0.1, 16), m, s * (W * 0.29 + dx * 1), 0.98, 0.052); h.castShadow = false; ckCyl(f, 0.12, 0.12, 0.03, 'z', steel, s * (W * 0.29 + dx), 0.98, 0.03, 16); } ckRod(f, [s * 0.3, 1.36, 0.03], [s * 0.62, 1.95, -0.1], 0.012, dark); ckRod(f, [s * W * 0.38, 1.2, 0.05], [s * W * 0.38, 2.0, -0.08], 0.015, steel); }
      lb(f, 0.5, 0.26, 0.4, dark, 0, 0.32, 0.12); lb(f, W * 0.7, 0.2, 0.1, dark, 0, 0.16, 0);
    } else { lb(g, 0.08, 2.75, W - 0.04, skin, e * hl, 1.4, 0); lb(g, 0.4, 2.2, 1.2, ckRubber(), e * (hl + 0.2), 1.2, 0); lb(g, 0.02, 2.0, 0.9, ckGlass('w'), e * (hl + 0.41), 1.2, 0); }
    if (!o.dark) { lb(g, 0.06, 2.55, W - 0.2, in1, e * (hl - 0.06), 1.3, 0); lb(g, 0.03, 1.9, 0.8, doorM, e * (hl - 0.1), 1.0, 0); }
  });
  if (o.bogie) for (const bx of [-hl + 3, hl - 3].concat(L > 26 ? [-4, 4] : [])) { for (const s of [-1, 1]) { lb(g, 2.7, 0.2, 0.14, dark, bx, -0.2, s * 0.98); for (const q of [-1, 1]) { ckCyl(g, 0.4, 0.4, 0.12, 'z', ckFlat(0x4a4038, 0.6, 0.6), bx + q * 0.95, -0.2, s * 0.74, 20); ckCyl(g, 0.12, 0.12, 0.2, 'z', steel, bx + q * 0.95, -0.2, s * 0.98, 10); } for (const q of [-0.2, 0.2]) ckCyl(g, 0.09, 0.09, 0.3, 'y', steel, bx + q, 0, s * 0.98, 8); } lb(g, 0.6, 0.26, 1.9, dark, bx, -0.12, 0); }
  if (o.bogie) for (const [q, w] of [[-0.16, 2.2], [0.06, 1.6], [0.2, 1.8]]) { lb(g, w, 0.42, 1.9, ckPaint(0x34383a, 0.3, 0.7, 1), q * L, -0.2, 0); }
  return { g, leaf };
}

// ======================================================================
//  船:放樣船殼 (艏傾、舷弧、外飄)、紅色水線下、鏽水痕
// ======================================================================
function ckHullMat(hex, name) {
  return ckM('hull' + hex + (name || ''), () => {
    const r = ckRnd(hex % 9973), map = ckTex(512, 512, (g, w, h) => {
      g.fillStyle = '#dcdad6'; g.fillRect(0, 0, w, h); g.fillStyle = '#0000001c'; for (let y = 0; y < h; y += 171) g.fillRect(0, y, w, 2); g.fillRect(90, 0, 2, h); g.fillRect(350, 0, 2, h);
      for (let i = 0; i < 90; i++) { const x = r() * w, y = r() ** 2 * h * 0.8, l = 30 + r() ** 2 * 230, q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, r() < 0.5 ? '#7a3a1878' : '#3a302860'); q.addColorStop(1, '#7a3a1800'); g.fillStyle = q; g.fillRect(x, y, 2 + r() * 9, l); }
      for (let i = 0; i < 40; i++) { g.fillStyle = '#6b301590'; g.beginPath(); g.ellipse(r() * w, r() * h, 1.5 + r() ** 3 * 12, 1.5 + r() * 6, 0, 0, TAU); g.fill(); }
      for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? '#ffffff14' : '#14100c1c'; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2); }
    }, true); return std({ color: hex, map, metalness: 0.3, roughness: 0.55 });
  });
}
// 船艏朝 +x;y=0 是水線。回傳甲板高度函式
function ckHull(g, { L, B, free, draft = 1, sheer = 0.5, rake = 1.2, bul = 0.7, hull, bottom = 0x6b2420, deck, stripe }) {
  const N = 26, hb = t => B / 2 * (t < 0.1 ? 0.84 + 1.6 * t : t > 0.62 ? Math.pow(Math.max(0, 1 - Math.pow((t - 0.62) / 0.38, 2.1)), 0.8) : 1), hw = t => B / 2 * (t < 0.12 ? 0.55 + 3.4 * t : t > 0.5 ? Math.pow(Math.max(0, 1 - Math.pow((t - 0.5) / 0.5, 1.8)), 0.95) : 0.965);
  const dy = t => free + sheer * (t < 0.4 ? 0.35 * Math.pow((0.4 - t) / 0.4, 2) : Math.pow((t - 0.4) / 0.6, 2)), X = (t, y) => (t - 0.5) * L + rake * sst(0.6, 1, t) * clamp((y + draft) / (free + draft + sheer), 0, 1.25), S = [];
  for (let i = 0; i <= N; i++) { const t = i / N; S.push({ t, b: Math.max(hb(t), 0.02), w: Math.max(hw(t), 0.015), d: dy(t) }); }
  const us = clamp(L * 0.35, 3.5, 14), strip = (f1, f2, mat, m = 3) => { for (const s of [-1, 1]) { const rings = S.map(q => { const a = []; for (let k = 0; k <= m; k++) { const [y1, z1] = f1(q), [y2, z2] = f2(q), u = k / m, y = ckL(y1, y2, u), z = ckL(z1, z2, u); a.push([X(q.t, y), y, s * z]); } return a; }); if (s < 0) rings.reverse(); ckMesh(g, ckLoft(rings, p => [p[0] / us, p[1] / us]), mat); } };
  const wl = q => [0.12, q.w], tp = q => [q.d + bul, q.b * 1.015];
  strip(q => [-draft, q.w * 0.7], wl, ckPaint(bottom, 0.1, 0.8, 1)); strip(wl, q => [q.d * 0.82, ckL(q.w, q.b, 0.8)], hull, 4); strip(q => [q.d * 0.82, ckL(q.w, q.b, 0.8)], tp, stripe || hull, 2);
  strip(q => [q.d + bul, q.b * 1.015], q => [q.d + bul, Math.max(0.01, q.b - 0.12)], ckPaint(0xb9b3a4, 0.1, 0.6)); { for (const s of [-1, 1]) { const rings = S.map(q => [[X(q.t, q.d), q.d + bul, s * Math.max(0.01, q.b - 0.1)], [X(q.t, q.d), q.d - 0.02, s * Math.max(0.01, q.b - 0.1)]]); if (s < 0) rings.reverse(); ckMesh(g, ckLoft(rings, p => [p[0] / 6, p[1]]), stripe || hull); } }
  { const rings = S.map(q => [[X(q.t, q.d), q.d, -q.b], [X(q.t, q.d), q.d, q.b]]).reverse(); ckMesh(g, ckLoft(rings, p => [p[0] / 3, p[2] / 3]), deck || ckPaint(0x5a6058, 0.05, 0.9, 1)); }
  { const q = S[0], x = X(0, 0), sh = [[-q.w * 0.7, -draft], [q.w * 0.7, -draft], [q.w, 0.1], [q.b * 1.015, q.d + bul], [-q.b * 1.015, q.d + bul], [-q.w, 0.1]], f = ckMesh(g, ckUV(new THREE.ShapeGeometry(new THREE.Shape(sh.map(p => new THREE.Vector2(p[0], p[1])))), 6, 0, free + 1), hull, x, 0, 0); f.rotation.y = -Math.PI / 2; }
  for (const s of [-1, 1]) for (let i = 1; i < N; i++) { const a = S[i], b = S[i + 1], y = v => v.d * 0.86; ckRod(g, [X(a.t, y(a)), y(a), s * (a.b * 0.995 + 0.03)], [X(b.t, y(b)), y(b), s * (b.b * 0.995 + 0.03)], Math.min(0.09, B * 0.018), ckRubber()); }
  return { deck: t => dy(t), half: hb, x: (t, y) => X(t, y == null ? dy(t) : y) };
}
const ckName = (text, sub, bg, fg = '#f0eadb') => ckM('nm' + text + bg, () => std({ transparent: !bg, map: ckTex(512, 128, g => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 512, 128); } g.fillStyle = fg; g.textAlign = 'center'; g.font = '900 66px sans-serif'; g.fillText(text, 256, 68, 500); g.font = 'bold 32px sans-serif'; g.fillText(sub, 256, 112, 500); }), roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }));
function ckRailing(g, pts, h = 0.9, mat = ckFlat(0xd8d8d0, 0.4, 0.45), step = 1.1) { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / step)); for (const k of [1, 0.55]) ckRod(g, [a[0], a[1] + h * k, a[2]], [b[0], b[1] + h * k, b[2]], 0.02, mat); for (let q = 0; q <= n; q++) { const u = q / n; ckRod(g, [ckL(a[0], b[0], u), ckL(a[1], b[1], u), ckL(a[2], b[2], u)], [ckL(a[0], b[0], u), ckL(a[1], b[1], u) + h, ckL(a[2], b[2], u)], 0.018, mat); } } }
const ckTire = (g, x, y, z, ry = 0, R = 0.3) => { const t = ckMesh(g, new THREE.TorusGeometry(R, R * 0.34, 8, 16), ckRubber(), x, y, z); t.rotation.y = ry; return t; };
const ckRing = (g, x, y, z, ry = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = ry; g.add(o); for (let i = 0; i < 8; i++) { const t = new THREE.TorusGeometry(0.3, 0.07, 7, 5, TAU / 8); t.rotateZ(i / 8 * TAU); ckMesh(o, t, i % 2 ? ckFlat(0xe8e4da, 0, 0.6) : ckFlat(0xd0501c, 0, 0.6)); } };
// 駕駛艙:斜前窗、四面玻璃、屋頂外挑 (x 前緣)
function ckCabin(g, x, y, w, h, d, wall, roof, o = {}) {
  const y0 = y + h * 0.46, y1 = y + h * 0.88, lean = o.lean == null ? 0.22 : o.lean, side = [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y0], [x + w / 2 + lean, y + h], [x - w / 2, y + h]];
  ckMesh(g, ckSide(side, d, 0.03, 4, y, h), wall); lb(g, w + lean + 0.5, 0.09, d + 0.36, roof, x + lean / 2 + 0.05, y + h + 0.04, 0); const gl = ckGlass('w'), dk = ckBlack();
  for (const s of [-1, 1]) { const n = Math.max(1, Math.round(w / 0.9)); for (let i = 0; i < n; i++) { const cx = x - w / 2 + (i + 0.5) * w / n; ckFace(g, cx, (y0 + y1) / 2, s * (d / 2 + 0.012), w / n - 0.16, y1 - y0, s > 0 ? 0 : Math.PI, i === 1 ? ckGlass('wx') : gl); lb(g, w / n - 0.1, 0.04, 0.03, dk, cx, y0 - 0.01, s * (d / 2 + 0.01)); lb(g, w / n - 0.1, 0.04, 0.03, dk, cx, y1 + 0.01, s * (d / 2 + 0.01)); } }
  const n = Math.max(2, Math.round(d / 0.85)), a = Math.atan2(lean, h * 0.54); for (let i = 0; i < n; i++) { const p = ckFace(g, x + w / 2 + lean * 0.45 + 0.02, (y0 + y1) / 2 + 0.02, -d / 2 + (i + 0.5) * d / n, d / n - 0.13, (y1 - y0) / Math.cos(a), Math.PI / 2, i ? gl : ckGlass('wx')); p.rotation.x = a; }
  if (o.door !== false) { ckFace(g, x - w / 2 - 0.012, y + h * 0.44, d * 0.18, 0.66, h * 0.84, -Math.PI / 2, ckPaint(0x7d6a4c, 0, 0.7)); ckFace(g, x - w / 2 - 0.02, y + h * 0.66, d * 0.18, 0.36, 0.42, -Math.PI / 2, gl); }
}
const CK_BOATS = [[0xd9d8d0, 0x2b5874, '海順號', 'CT4-2071'], [0x2c5a78, 0xe0ddd2, '滿福號', 'CT3-5518'], [0x2f5a48, 0xd6cba8, '金滿載', 'CT4-0936'], [0x7a2f28, 0xdad6c8, '新合興', 'CT3-7742']];
// 漁船:x,z 中心,y = 水線高度 (放在岸上時抬高)
function ckFishing(x, y, z, ry, L = 10, k = 0, o = {}) {
  const g = new THREE.Group(), C = CK_BOATS[k % 4], B = L * 0.31, r = ckRnd(x * 7 + z * 3 + k), white = ckPaint(0xd6d4ca, 0.1, 0.55, 1), dark = ckBlack(), steel = ckSteel(); g.position.set(x, y, z); g.rotation.set(o.roll || 0, ry, 0, 'YXZ'); (o.parent || DECOR).add(g);
  const free = L * 0.11, H = ckHull(g, { L, B, free, draft: o.draft || L * 0.07, sheer: L * 0.075, rake: L * 0.09, bul: L * 0.05, hull: ckHullMat(C[0]), stripe: ckHullMat(C[1]) }), dk = free + 0.02, u = L / 10;
  ckCabin(g, -L * 0.13, dk, 2.5 * u, 2.05, B * 0.62, white, ckPaint(C[1], 0.1, 0.5), {}); const rf = dk + 2.14;
  // 桅杆、燈、天線、吊桿、纜線
  const mx = -L * 0.17; ckRod(g, [mx, rf, 0], [mx, rf + 2.7 * u, 0], 0.055, white); ckRod(g, [mx, rf + 1.7 * u, -0.9 * u], [mx, rf + 1.7 * u, 0.9 * u], 0.03, white); lb(g, 0.16, 0.12, 0.9, white, mx + 0.1, rf + 1.1 * u, 0); lb(g, 0.18, 0.2, 0.18, ckLens(0), mx, rf + 2.75 * u, 0); for (const s of [-1, 1]) { lb(g, 0.2, 0.16, 0.12, s > 0 ? ckFlat(0x2f7a4a, 0, 0.4) : ckFlat(0x9a2820, 0, 0.4), -L * 0.05, rf + 0.12, s * B * 0.28); ckRod(g, [mx, rf + 1.7 * u, s * 0.9 * u], [mx - 0.4, rf + 0.05, s * 0.8 * u], 0.01, dark); }
  ckRod(g, [mx, rf + 2.6 * u, 0], [H.x(0.98), H.deck(0.98) + 0.6, 0], 0.013, dark); ckRod(g, [mx, rf + 2.6 * u, 0], [-L * 0.47, dk + 1.9 * u, 0], 0.013, dark);
  for (let i = 0; i < 6; i++) { const q = (i + 0.5) / 6, a = [mx, rf + 2.6 * u, 0], b = [H.x(0.98), H.deck(0.98) + 0.6, 0], s = ckMesh(g, new THREE.SphereGeometry(0.09, 8, 6), ckFlat(0xd8dcc8, 0, 0.3), ckL(a[0], b[0], q), ckL(a[1], b[1], q) - 0.12, 0); s.castShadow = false; }   // 集魚燈
  // 船尾門架與捲網機
  for (const s of [-1, 1]) { ckRod(g, [-L * 0.45, dk, s * B * 0.34], [-L * 0.47, dk + 1.9 * u, s * B * 0.3], 0.06, steel); } ckRod(g, [-L * 0.47, dk + 1.9 * u, -B * 0.32], [-L * 0.47, dk + 1.9 * u, B * 0.32], 0.06, steel); ckCyl(g, 0.34 * u, 0.34 * u, B * 0.5, 'z', ckM('net', () => std({ roughness: 1, map: ckTex(128, 128, c => { c.fillStyle = '#23483c'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#5a8a72'; for (let i = -128; i < 256; i += 9) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 128, 128); c.moveTo(i + 128, 0); c.lineTo(i, 128); c.stroke(); } }, true) })), -L * 0.38, dk + 0.62, 0, 14); for (const s of [-1, 1]) ckCyl(g, 0.46 * u, 0.46 * u, 0.05, 'z', steel, -L * 0.38, dk + 0.62, s * B * 0.27, 16);
  // 前甲板:起網機、魚箱、浮球、漁網堆、錨
  for (let i = 0; i < 4; i++) { const b = lb(g, 0.62, 0.3, 0.42, ckPaint([0x2f6f9a, 0xc9552a, 0xd8d6cc, 0x2f6f9a][i], 0, 0.6), L * 0.13 + (i % 2) * 0.06 + (i > 1 ? 0.7 : 0), dk + L * 0.012 + 0.17 + (i === 3 ? 0.31 : 0), i === 3 ? -0.3 : (i % 2 ? 0.34 : -0.3)); b.rotation.y = r() * 0.3; }
  { const n = ckMesh(g, new THREE.SphereGeometry(0.62 * u, 12, 7), CK.mat.net, L * 0.27, dk + L * 0.02, 0.1); n.scale.set(1.1, 0.5, 0.8); for (let i = 0; i < 5; i++) ckMesh(g, new THREE.SphereGeometry(0.13, 10, 8), i % 2 ? ckFlat(0xd9d4c4, 0, 0.5) : ckFlat(0xd0581c, 0, 0.5), L * 0.24 + r() * 0.8, dk + 0.36 + r() * 0.12, -0.35 + r() * 0.9); }
  for (const s of [-1, 1]) { for (const t of [0.24, 0.42, 0.6]) ckTire(g, H.x(t, 0.7), free * 0.72, s * (H.half(t) + 0.1), 0, 0.23 * u + 0.05); const n = ckFace(g, H.x(0.8, free), H.deck(0.8) * 0.72, s * (H.half(0.8) * 0.93 + 0.07), L * 0.15, L * 0.0375, s > 0 ? 0 : Math.PI, ckName(C[2], C[3], '', C[0] === 0xd9d8d0 ? '#22384a' : '#f0eadb')); n.rotation.y = s > 0 ? 0.36 : Math.PI - 0.36; n.position.z += s * 0.1; ckRing(g, -L * 0.13, dk + 0.62, s * (B * 0.31 + 0.08), 0); }
  ckRod(g, [H.x(0.95), H.deck(0.95), 0], [H.x(0.98) + 0.2, H.deck(1) + L * 0.075, 0], 0.05, steel);
  if (o.cradle) for (const t of [-0.26, 0.2]) { for (const s of [-1, 1]) { const p = lb(g, 0.22, 1.25, 0.2, MATS.wood, t * L, -0.1, s * B * 0.42); p.rotation.x = s * 0.4; } lb(g, 0.3, 0.24, B * 1.1, MATS.wood, t * L, -(o.draft || L * 0.07) - 0.1, 0); }
  return g;
}
// 交通艇 (玩家搭乘):寬駕駛艙、雷達架、護舷、救生圈、救生筏。船艏朝 -z
function ckLaunch() {
  const out = new THREE.Group(), g = new THREE.Group(); g.rotation.y = Math.PI / 2; out.add(g); const white = ckPaint(0xd5d8d4, 0.15, 0.45, 0.6), org = ckPaint(0xc4481e, 0.1, 0.5, 0.6), dark = ckBlack(), steel = ckSteel();
  const H = ckHull(g, { L: 9.6, B: 3.3, free: 0.95, draft: 0.7, sheer: 0.55, rake: 1.0, bul: 0.42, hull: ckHullMat(0xc4481e), stripe: ckHullMat(0xd5d8d4), bottom: 0x1c2428, deck: ckPaint(0x4e5654, 0, 0.9, 1) }), dk = 0.97;
  ckCabin(g, 0.7, dk, 2.7, 2.05, 2.2, white, org, { lean: 0.42 }); const rf = dk + 2.14;
  for (const s of [-1, 1]) { ckRod(g, [-0.9, rf, s * 0.95], [-1.15, rf + 0.95, s * 0.7], 0.045, steel); ckRing(g, -0.5, dk + 0.62, s * 1.17, 0); ckFace(g, 1.05, dk + 0.42, s * 1.125, 1.8, 0.45, s > 0 ? 0 : Math.PI, ckName('長汐 03', 'PILOT · RESCUE', '#c4481e')); for (const t of [0.16, 0.3, 0.45, 0.6]) ckTire(g, H.x(t, 0.6), 0.62, s * (H.half(t) + 0.13), 0, 0.25); ckRailing(g, [[-4.4, dk + 0.4, s * 1.42], [-1.0, dk + 0.4, s * 1.56]], 0.6, steel); lb(g, 2.6, 0.1, 0.42, org, -2.9, dk + 0.46, s * 1.12); lb(g, 2.5, 0.4, 0.36, white, -2.9, dk + 0.2, s * 1.12); ckRailing(g, [[2.5, H.deck(0.76) + 0.4, s * 1.2], [4.4, H.deck(0.93) + 0.42, s * 0.55]], 0.55, steel); }
  ckRod(g, [-1.15, rf + 0.95, -0.72], [-1.15, rf + 0.95, 0.72], 0.05, steel); lb(g, 0.16, 0.12, 1.1, white, -1.1, rf + 1.12, 0).rotation.y = 0.5; ckRod(g, [-1.15, rf + 0.95, 0.5], [-1.2, rf + 2.6, 0.5], 0.018, dark); lb(g, 0.14, 0.14, 0.14, ckLit(0xffd08a, 2), -1.15, rf + 1.4, -0.4);
  ckCyl(g, 0.16, 0.2, 0.26, 'x', steel, 1.9, rf + 0.2, 0, 14); { const l = ckMesh(g, new THREE.CircleGeometry(0.15, 14), ckLit(0xfff2cc, 2.4), 2.035, rf + 0.2, 0); l.rotation.y = Math.PI / 2; } for (const z of [-0.5, 0.5]) ckCyl(g, 0.24, 0.24, 0.9, 'x', white, -0.1, rf + 0.26, z, 14);
  for (const z of [-0.6, 0.6]) { lb(g, 0.42, 0.7, 0.42, dark, -4.95, 0.95, z); lb(g, 0.22, 0.9, 0.2, dark, -5.0, 0.2, z); } ckRod(g, [-4.5, dk, 0], [-4.7, dk + 2.0, 0], 0.025, steel); ckFace(g, -5.0, dk + 1.75, 0, 0.62, 0.4, 0, ckFlat(0xa83228, 0, 0.9, { side: THREE.DoubleSide, key: 'flag' })); lb(g, 0.4, 0.22, 0.24, steel, 3.7, H.deck(0.88) + 0.1, 0);
  return ckMerge(out);
}
// 上層結構每一層:白鋼板 + 一排窗、門、通風口
const ckDeckMat = (lit = 1) => ckM('shipdeck' + lit, () => std({ metalness: 0.15, roughness: 0.55, emissive: 0xffffff, emissiveIntensity: lit ? 0.7 : 0, emissiveMap: ckTex(512, 128, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 128); if (lit) for (const i of [1, 4, 5]) { g.fillStyle = '#b8803a'; g.fillRect(18 + i * 64, 40, 34, 34); } }, true), map: ckTex(512, 128, g => { const r = ckRnd(5); g.fillStyle = '#cfcdc4'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#9a978c'; g.fillRect(0, 0, 512, 6); g.fillRect(0, 120, 512, 8); for (let i = 0; i < 8; i++) { g.fillStyle = '#2a2f32'; if (i === 3) { g.fillRect(20 + i * 64, 34, 30, 84); g.fillStyle = '#a9a79c'; g.fillRect(23 + i * 64, 38, 24, 78); } else { g.fillRect(14 + i * 64, 36, 42, 42); g.fillStyle = '#4b5f69'; g.fillRect(18 + i * 64, 40, 34, 34); g.fillStyle = '#8195a0'; g.fillRect(18 + i * 64, 40, 34, 8); } } for (let i = 0; i < 90; i++) { g.fillStyle = r() < 0.5 ? '#80401c60' : '#3b342c40'; g.fillRect(r() * 512, r() * 100, 1 + r() * 4, 6 + r() * 50); } }, true) }));
function ckDeckBox(g, x, y, z, w, h, d, lit = 1) { const b = new THREE.BoxGeometry(w, h, d), U = b.attributes.uv; for (let i = 0; i < 24; i++) { const f = i >> 2; U.setX(i, U.getX(i) * Math.max(1, Math.round((f < 2 ? d : w) / 9))); if (f === 2 || f === 3) U.setXY(i, 0.01, 0.03); } ckMesh(g, b, ckDeckMat(lit), x, y + h / 2, z); lb(g, w + 0.6, 0.22, d + 0.6, ckPaint(0xc9c7bd, 0.1, 0.6), x, y + h, z); }
// 貨輪:x,z 中心、水線 y;艏朝 +x
function ckCargo(x, y, z, ry, L = 100, k = 0, o = {}) {
  const g = new THREE.Group(), r = ckRnd(L + k * 77), B = L * 0.16, free = L * 0.055; g.position.set(x, y, z); g.rotation.y = ry; DECOR.add(g); containerMats();
  const col = [0x23384a, 0x5a2420, 0x24423a][k % 3], H = ckHull(g, { L, B, free, draft: 1.2, sheer: L * 0.022, rake: L * 0.04, bul: 0.9, hull: ckHullMat(col), stripe: ckHullMat(0xb8b4a8), deck: ckPaint(0x5c3a30, 0.05, 0.9, 1) }), dk = free, ax = -L * 0.36, white = ckPaint(0xcfcdc4, 0.1, 0.6, 1), yel = ckPaint(0xb98a2c, 0.2, 0.55, 1);
  let yy = dk; for (const [w, h, d] of [[0.15, 2.9, 0.94], [0.135, 2.8, 0.86], [0.12, 2.8, 0.78], [0.105, 2.8, 0.7]]) { ckDeckBox(g, ax, yy, 0, w * L, h, d * B, 1); yy += h; } ckDeckBox(g, ax + L * 0.01, yy, 0, L * 0.075, 2.7, B * 1.02, 1); ckFace(g, ax + L * 0.0476 + 0.03, yy + 1.7, 0, B * 0.96, 1.1, Math.PI / 2, ckGlass('w')); yy += 2.9;
  ckRod(g, [ax, yy, 0], [ax, yy + 6, 0], 0.22, white); lb(g, 0.4, 0.3, 4, white, ax, yy + 3.4, 0); lb(g, 0.3, 0.3, 2.6, ckBlack(), ax + 0.4, yy + 4.6, 0); lb(g, 0.4, 0.4, 0.4, ckLit(0xff5a3a, 2), ax, yy + 6.2, 0);
  ckCyl(g, 1.5, 1.9, 6.5, 'y', ckPaint(col, 0.1, 0.6, 1), ax - L * 0.065, dk + 9, 0, 18); ckCyl(g, 1.56, 1.56, 1.2, 'y', ckPaint(0xc9a03a, 0.1, 0.6), ax - L * 0.065, dk + 10.6, 0, 18); ckCyl(g, 0.4, 0.4, 1.4, 'y', ckBlack(), ax - L * 0.065, dk + 12.8, 0.4, 10);
  for (const s of [-1, 1]) { const b = ckMesh(g, new THREE.SphereGeometry(1, 14, 8), ckPaint(0xc4541e, 0.05, 0.5), ax, dk + 6.6, s * B * 0.49); b.scale.set(3.2, 1.1, 1.05); ckRailing(g, [[-L * 0.27, dk + 0.7, s * B * 0.49], [L * 0.25, dk + 0.7, s * B * 0.49]], 1, white, 4); const n = ckFace(g, H.x(0.82, free), H.deck(0.82) * 0.75, s * (H.half(0.82) * 0.95 + 0.3), L * 0.12, L * 0.03, s > 0 ? 0.42 : Math.PI - 0.42, ckName(['遠汐', '霧港之星', '安瀾'][k % 3], ['YUAN HSI', 'MISTPORT STAR', 'AN LAN'][k % 3], '')); n.position.z += s * 0.4; }
  if (o.bulk) for (let i = 0; i < 4; i++) { lb(g, L * 0.1, 1.5, B * 0.62, ckPaint(0x5d4a40, 0.1, 0.8, 1), -L * 0.2 + i * L * 0.135, dk + 0.8, 0); }
  else { const nz = Math.floor(B * 0.9 / 2.5), n = Math.floor(L * 0.52 / 6.5); for (let i = 0; i < n; i++) for (let j = 0; j < nz; j++) { const m = 1 + Math.floor(r() * 3.6); for (let q = 0; q < m; q++) lb(g, 6.05, 2.55, 2.4, MATS[CONTAINER_MATS[r() * 5 | 0]] || MATS.container, -L * 0.25 + i * 6.5 + 3, dk + 1.7 + q * 2.6, (j - (nz - 1) / 2) * 2.5); } }
  for (const cx of o.bulk ? [-0.13, 0.13] : [0.32]) { const X = cx * L; ckCyl(g, 0.9, 1.1, 9, 'y', yel, X, dk + 4.5, 0, 12); lb(g, 3, 2.4, 2.4, yel, X, dk + 9.6, 0); ckRod(g, [X + 1, dk + 9.4, 0], [X + L * 0.13, dk + 15, B * 0.12], 0.36, yel); ckRod(g, [X, dk + 13, 0], [X + L * 0.13, dk + 15, B * 0.12], 0.06, ckBlack()); ckRod(g, [X, dk + 10, 0], [X, dk + 13, 0], 0.2, yel); }
  ckRod(g, [L * 0.42, H.deck(0.92), 0], [L * 0.42, H.deck(0.92) + 8, 0], 0.2, white); return o.near ? g : ckFar(g);
}
// 長汐艦:灰色軍艦,階梯式上層、砲塔、桅杆與雷達
function ckWarship(x, y, z, ry, L = 110) {
  const g = new THREE.Group(), B = 14; g.position.set(x, y, z); g.rotation.y = ry; DECOR.add(g); const gray = ckPaint(0x78828a, 0.25, 0.6, 0.5), dk2 = ckPaint(0x4c555c, 0.25, 0.7, 0.5), lit = ckLit(0xffc98a, 1.4), H = ckHull(g, { L, B, free: 5.5, draft: 1, sheer: 2.6, rake: 7, bul: 0.5, hull: ckHullMat(0x6d777f), bottom: 0x2a2e30, deck: dk2 }), d = 5.5;
  const tier = (cx, w, h, dd, y0) => { ckMesh(g, ckSide([[cx - w / 2, y0], [cx + w / 2, y0], [cx + w / 2 - h * 0.35, y0 + h], [cx - w / 2 + h * 0.12, y0 + h]], dd, 0, 12, y0, h, (yy) => 1 - 0.14 * (yy - y0) / h), gray); for (let i = 0; i < w / 3.2; i++) for (const s of [-1, 1]) if (i % 2) lb(g, 0.5, 0.5, 0.1, lit, cx - w / 2 + 2 + i * 3, y0 + h * 0.6, s * dd * 0.465); };
  tier(4, 46, 4.2, 12, d); tier(14, 24, 4, 10.5, d + 4.2); tier(16, 14, 3.4, 9, d + 8.2); lb(g, 0.2, 1, 7.4, ckGlass('w'), 21.6, d + 10.2, 0); tier(-22, 16, 4.6, 10.5, d); lb(g, 5.5, 5, 5, dk2, -3, d + 6.4, 0); lb(g, 5, 0.8, 4.4, ckBlack(), -3, d + 9.2, 0);
  for (const [dx, dz] of [[-1.2, -1.2], [-1.2, 1.2], [1.2, -1.2], [1.2, 1.2]]) ckRod(g, [11 + dx, d + 11.6, dz], [11 + dx * 0.25, d + 25, dz * 0.25], 0.2, gray); for (let i = 0; i < 5; i++) lb(g, 2.6 - i * 0.4, 0.16, 2.6 - i * 0.4, gray, 11, d + 13 + i * 2.4, 0); lb(g, 0.3, 0.3, 9, gray, 11, d + 20, 0); { const p = lb(g, 0.5, 2.2, 6, dk2, 11, d + 22.6, 0); p.rotation.y = 0.5; } lb(g, 0.5, 0.5, 0.5, ckLit(0xff4a30, 3), 11, d + 25.4, 0);
  for (const [bx, by, R] of [[-19, d + 6, 2.1], [18, d + 12.8, 1.4]]) ckMesh(g, new THREE.SphereGeometry(R, 18, 12), ckPaint(0xc9cdcd, 0.05, 0.6), bx, by, 0);
  ckCyl(g, 2.4, 2.8, 1.2, 'y', dk2, 36, d + 1.4, 0, 18); ckMesh(g, ckSide([[33, d + 1.8], [39, d + 1.8], [38, d + 4], [34, d + 4.2]], 4, 0, 8, d, 4, yy => 1 - 0.1 * (yy - d - 1.8)), gray); ckRod(g, [38, d + 3, 0], [45, d + 4.4, 0], 0.2, dk2); for (const s of [-1, 1]) { ckRailing(g, [[-50, d + 0.4, s * 5.6], [-32, d + 0.4, s * 6.4]], 1, gray, 3); ckFace(g, 42, 4.6, s * 4.9, 7, 2.6, s > 0 ? 0.34 : Math.PI - 0.34, ckM('no71', () => std({ transparent: true, map: ckTex(256, 96, c => { c.fillStyle = '#e6e8e6'; c.font = '900 92px sans-serif'; c.fillText('0713', 8, 82, 240); }) }))).position.z += s * 1.4; }
  return ckFar(g);
}

// ======================================================================
//  軍用卡車 (六輪):帆布車篷、板條車斗、引擎室可掀
// ======================================================================
function ckMilTruck(open) {   // open:車斗沒有帆布 (可以站人射擊)
  const g = new THREE.Group(), ol = ckPaint(0x4d5538, 0.15, 0.66, 0.6), dark = ckBlack(), steel = ckSteel(), M = zmMats();
  for (const s of [-1, 1]) lb(g, 7.6, 0.24, 0.14, dark, 0.2, 0.8, s * 0.45); for (const x of [-2.8, -1.4, 2.7]) { ckCyl(g, 0.09, 0.09, 1.9, 'z', dark, x, 0.55, 0, 10); lb(g, 0.4, 0.36, 0.4, dark, x, 0.56, 0); } ckRod(g, [-1.4, 0.6, 0], [2.4, 0.7, 0], 0.06, dark);
  // 駕駛室
  ckMesh(g, ckSide([[1.62, 1.0], [3.42, 1.0], [3.42, 1.86], [3.16, 2.74], [1.62, 2.74]], 2.3, 0.04, 5, 0.8, 2), ol); lb(g, 1.7, 0.08, 2.24, ol, 2.4, 2.78, 0);
  { const a = Math.atan2(0.26, 0.88); for (const s of [-1, 1]) { const w = ckFace(g, 3.33, 2.28, s * 0.54, 0.96, 0.66, Math.PI / 2, ckGlass(s > 0 ? 'vx' : 'v')); w.rotation.x = -a; ckFace(g, 2.42, 2.26, s * 1.158, 0.98, 0.62, s > 0 ? 0 : Math.PI, ckGlass('v')); for (const y of [1.93, 2.59]) lb(g, 1.06, 0.045, 0.03, dark, 2.42, y, s * 1.165); lb(g, 0.02, 1.62, 0.02, dark, 1.86, 1.9, s * 1.16); lb(g, 0.02, 1.62, 0.02, dark, 3.0, 1.9, s * 1.16); lb(g, 0.18, 0.04, 0.04, steel, 2.04, 1.72, s * 1.18); lb(g, 0.6, 0.06, 0.28, dark, 2.44, 0.74, s * 1.16); ckRod(g, [3.3, 2.1, s * 1.16], [3.42, 2.3, s * 1.46], 0.018, dark); lb(g, 0.05, 0.42, 0.22, dark, 3.42, 2.3, s * 1.5); ckRod(g, [3.4, 1.93, s * 0.8], [3.26, 2.42, s * 0.4], 0.012, dark); } }
  // 引擎室:前擋泥板、水箱罩 (上面留空,掀蓋看得到引擎)
  for (const s of [-1, 1]) { ckMesh(g, ckSide([[3.38, 0.98], [4.42, 0.98], [4.42, 1.66], [3.38, 1.8]], 0.07, 0, 5, 0.8, 2), ol, 0, 0, s * 0.74); ckMesh(g, ckSide([[1.92, 1.16], [2.02, 1.28], [3.36, 1.28], [4.5, 1.2], [4.52, 0.98], [3.52, 0.98], [3.34, 1.12], [2.7, 1.2], [2.08, 1.12], [1.96, 0.94]], 0.46, 0.03, 5, 0.8, 2), ol, 0, 0, s * 0.94);
    ckCyl(g, 0.17, 0.19, 0.16, 'x', ol, 4.5, 1.36, s * 0.92, 16); const h = ckMesh(g, new THREE.CircleGeometry(0.145, 16), M.milL, 4.585, 1.36, s * 0.92); h.rotation.y = Math.PI / 2; for (const q of [-1, 0, 1]) lb(g, 0.02, 0.32, 0.016, dark, 4.61, 1.36, s * 0.92 + q * 0.07); lb(g, 0.1, 0.1, 0.16, ckFlat(0xb8661c, 0, 0.4), 4.4, 1.27, s * 1.1); }
  lb(g, 0.08, 0.74, 1.42, dark, 4.38, 1.34, 0); for (let i = 0; i < 9; i++) lb(g, 0.05, 0.66, 0.05, ol, 4.44, 1.34, -0.6 + i * 0.15); lb(g, 0.22, 0.26, 2.44, ol, 4.62, 0.86, 0); ckCyl(g, 0.13, 0.13, 0.7, 'z', steel, 4.62, 1.06, 0, 12); for (const s of [-1, 1]) { const t = ckMesh(g, new THREE.TorusGeometry(0.09, 0.025, 6, 12), steel, 4.75, 0.82, s * 0.8); t.rotation.y = Math.PI / 2; }
  // 車斗:底板、板條、鐵柱、尾門
  lb(g, 5.0, 0.12, 2.4, MATS.wood, -1.3, 1.16, 0); lb(g, 5.0, 0.16, 2.1, dark, -1.3, 1.02, 0); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) lb(g, 4.96, 0.17, 0.05, ol, -1.3, 1.36 + i * 0.23, s * 1.2); for (let i = 0; i < 6; i++) lb(g, 0.08, 0.78, 0.05, dark, -3.7 + i * 0.96, 1.58, s * 1.24); lb(g, 0.8, 0.5, 0.4, ol, 0.5, 0.78, s * 0.98); lb(g, 0.04, 0.5, 0.5, dark, -3.45, 0.62, s * 1.0); ckFace(g, -3.83, 1.02, s * 0.96, 0.26, 0.12, -Math.PI / 2, ckLens(1)); }
  for (let i = 0; i < 3; i++) lb(g, 0.05, 0.17, 2.36, ol, -3.8, 1.36 + i * 0.23, 0); lb(g, 0.06, 0.18, 2.3, dark, -3.86, 0.86, 0);
  if (!open) { const cv = ckM('canvas', () => std({ side: THREE.DoubleSide, roughness: 0.97, map: ckTex(512, 256, c => { const r = ckRnd(8); c.fillStyle = '#5f6246'; c.fillRect(0, 0, 512, 256); for (let i = 0; i < 90; i++) { const x = r() * 512, w = 10 + r() * 40, q = c.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, '#2d301e00'); q.addColorStop(0.5, r() < 0.5 ? '#2d301e50' : '#96987240'); q.addColorStop(1, '#2d301e00'); c.fillStyle = q; c.fillRect(x, 0, w, 256); } for (let i = 0; i < 6; i++) { c.fillStyle = '#30331f80'; c.fillRect(i * 102, 0, 3, 256); } for (let i = 0; i < 9000; i++) { c.fillStyle = i % 2 ? '#ffffff0c' : '#1a1a1020'; c.fillRect(r() * 512, r() * 256, 2, 2); } c.fillStyle = '#c9c6a870'; c.font = '900 54px sans-serif'; c.fillText('0713', 60, 200); c.fillText('0713', 330, 200); }, true) }));
    const P = [[1.24, 1.98], [1.25, 2.5], [1.2, 2.92], [1.0, 3.2], [0.6, 3.34], [0, 3.38]], R = i => { const x = -3.8 + i * 0.5, sag = i % 2 ? 0.965 : 1, a = P.map(q => [x, 1.98 + (q[1] - 1.98) * sag, q[0] * (i % 2 ? 0.985 : 1)]); return a.concat(a.slice(0, -1).reverse().map(q => [q[0], q[1], -q[2]])); }; ckMesh(g, ckLoft(Array.from({ length: 11 }, (_, i) => R(i)), p => [p[0] / 5 + 0.76, (p[1] - 1.9) / 1.6]), cv);
    const f = ckMesh(g, ckUV(new THREE.ShapeGeometry(new THREE.Shape(R(10).map(p => new THREE.Vector2(p[2], p[1])))), 5, 1.9, 1.6), cv, 1.2, 0, 0); f.rotation.y = Math.PI / 2; const b = ckMesh(g, ckUV(new THREE.ShapeGeometry(new THREE.Shape(R(0).map(p => new THREE.Vector2(p[2], p[1])))), 5, 1.9, 1.6), ckFlat(0x0d0e0a, 0, 1), -3.72, 0, 0); b.rotation.y = -Math.PI / 2; for (const s of [-1, 1]) { const c = lb(g, 0.05, 1.2, 0.5, cv, -3.82, 2.6, s * 0.92); c.rotation.x = s * 0.1; } }
  { const e = ckCyl(g, 0.06, 0.06, 1.5, 'y', steel, 1.4, 2.2, -1.1, 10); e.rotation.z = 0.02; lb(g, 0.14, 0.7, 0.14, dark, 1.4, 1.7, -1.1); }
  for (const x of [-2.8, -1.4, 2.7]) for (const s of [-1, 1]) if (!(x === -2.8 && s > 0)) ckWheel(g, x, s * (x > 0 ? 1.06 : 1.0), 0.55, x > 0 ? 0.34 : 0.5, 'mil', true);
  const w = new THREE.Group(); ckWheel(w, 0, 1.0, 0.55, 0.5, 'mil', true); const wheel = ckMerge(w); wheel.position.x = -2.8; wheel.userData.keep = true; g.add(wheel);
  const out = ckMerge(g); out.userData.wheel = wheel; return out;
}

// ======================================================================
//  特製牆面 (theme.tex 寫 'ck:ship') 與遠景
// ======================================================================
const CK_SURF = {
  ship: () => { const r = ckRnd(77), S = 512, h = new Float32Array(S * S).fill(0.5), map = ckTex(S, S, g => {
    g.fillStyle = '#d4d1c6'; g.fillRect(0, 0, S, S); for (let i = 0; i < 120; i++) { const x = r() * S, y = r() * S, R = 20 + r() * 70, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, r() < 0.5 ? '#ffffff28' : '#8a80681c'); q.addColorStop(1, '#88888800'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); }
    g.strokeStyle = '#8f8b7e'; g.lineWidth = 2; for (let x = 0; x < S; x += 256) { g.beginPath(); g.moveTo(x + 1, 0); g.lineTo(x + 1, S); g.stroke(); } for (const y of [1, 257]) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
    g.fillStyle = '#a5a194'; for (let x = 0; x < S; x += 256) for (let y = 12; y < S; y += 24) { g.beginPath(); g.arc(x + 9, y, 2.4, 0, TAU); g.fill(); g.beginPath(); g.arc(x + 247, y, 2.4, 0, TAU); g.fill(); }
    for (let i = 0; i < 46; i++) { const x = r() < 0.5 ? (r() < 0.5 ? 0 : 256) + r() * 14 : r() * S, y = r() * S, l = 20 + r() ** 2 * 150, q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, '#83411caa'); q.addColorStop(1, '#83411c00'); g.fillStyle = q; g.fillRect(x, y, 2 + r() * 6, l); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? '#ffffff14' : '#241c1218'; g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2); } }, true);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = x % 256, b = y % 256; let v = 0.5; if (a < 3 || b < 3) v = 0.62; const m = a < 128 ? a - 9 : a - 247, n = y % 24 - 12; if (m * m + n * n < 7) v = 0.8; h[y * S + x] = v; }
    return { map, normalMap: canvasTex(heightToNormalCanvas(h, S, 2.4)), roughnessMap: null, mean: 0.8 }; },
};
const ckSurf = id => ckM('surf' + id, CK_SURF[id]);
// 遠處的樓群:有窗戶、樓層線,不再是一片素牆
const ckFarTex = () => ckM('far', () => ckTex(256, 256, (g, w, h) => { const r = ckRnd(12); g.fillStyle = '#b8b4aa'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = i % 2 ? '#ffffff14' : '#2a241c18'; g.fillRect(r() * w, r() * h, 3 + r() * 14, 2 + r() * 8); } g.fillStyle = '#8b877c'; g.fillRect(0, 0, w, 8); for (const x of [26, 154]) { g.fillStyle = '#d2cec2'; g.fillRect(x - 8, 58, 92, 128); g.fillStyle = '#1d2428'; g.fillRect(x, 66, 76, 112); g.fillStyle = '#56666e'; g.fillRect(x, 66, 76, 24); g.fillStyle = '#c4c0b4'; g.fillRect(x + 35, 66, 6, 112); g.fillRect(x, 116, 76, 5); } }, true));
// 遠方的船:不吃霧 (會變成一片死白),改用偏天色的暗色剪影
CK.farM = new Map(); CK.tint = [0, 0, 0];
function ckFarTint(m) { m.fog = !CK.sky; if (m.emissive && !m.emissiveMap) m.emissive.setRGB(...CK.tint.map(v => v * 0.55)); m.needsUpdate = true; }
function ckFar(g) {
  g.traverse(o => { if (!o.isMesh) return; let m = CK.farM.get(o.material); if (!m) { m = o.material.clone(); if (m.color) m.color.multiplyScalar(0.45); if (m.emissiveMap) m.emissiveIntensity *= 1.4; ckFarTint(m); CK.farM.set(o.material, m); } o.material = m; });
  return g;
}
// 遠山與天際線依天色變成剪影 (原本會被霧色染成一片死白)
function ckHorizon(th) {
  CK.sky = th.sky; CK.tint = th.sky ? [0, 1, 2].map(i => Math.pow(th.sky.hor[i] * 0.6 + th.sky.zen[i] * 0.4, 1.8) * 0.42) : [0, 0, 0]; for (const q of CK.farM.values()) ckFarTint(q);
  const m = MATS.mount; if (!m) return; const sky = th.sky, list = ['ferryCity'];
  if (!m.userData.ck0) m.userData.ck0 = { c: m.color.clone(), e: m.envMapIntensity };
  if (!sky) { m.fog = true; m.color.copy(m.userData.ck0.c); m.emissive.setRGB(0, 0, 0); m.envMapIntensity = m.userData.ck0.e; }
  else { const h = sky.hor, z = sky.zen, k = 0.42; m.fog = false; m.envMapIntensity = 0; m.color.setRGB(0.05, 0.05, 0.055); m.emissive.setRGB(...[0, 1, 2].map(i => Math.pow(h[i] * 0.6 + z[i] * 0.4, 1.8) * k)); }
  m.needsUpdate = true;
  for (const n of list) { const q = MATS[n]; if (!q) continue; if (!q.userData.ck0) q.userData.ck0 = q.color.clone(); q.fog = !sky; if (sky) q.color.setRGB(...sky.hor.map(v => Math.pow(v, 1.8) * 0.42)); else q.color.copy(q.userData.ck0); q.needsUpdate = true; }
}
