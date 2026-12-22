'use strict';
// ======================================================================
//  模型:CS 1.5 全武器 (擠出輪廓 + PBR)、角色外觀 (貼圖集 + 手臂 IK)、第一人稱模型
// ======================================================================
const GM = {}, GUN_T = {}, WGUN = {}, CHAR = { CT: [], T: [], H: [] };
let flashSpriteMat = null, WGMAT = null, GLASSMAT = null;
const Y_AXIS = new V3(0, 1, 0);

// 槍械表面的細微磨損:粗糙度雜訊 + 細刮痕 (讓金屬高光有層次,不像一塊平滑塑膠)
function gunMicroTex() {
  const S = 256, c = makeCanvas(S, S), g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data;
  for (let i = 0; i < S * S; i++) { const v = 174 + (Math.random() - 0.5) * 32 + 12 * Math.sin((i >> 8) * 2.7); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 140; i++) { const x = Math.random() * S, y = Math.random() * S, a = Math.random() * TAU, l = 4 + Math.random() * 26; g.strokeStyle = `rgba(${Math.random() < 0.5 ? '90,90,90' : '220,220,220'},${0.25 + Math.random() * 0.35})`; g.lineWidth = 0.6 + Math.random(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.anisotropy = MAX_ANISO; return t;
}
function buildModelMaterials() {
  const micro = gunMicroTex();
  Object.assign(GM, {
    steel: std({ color: 0x363b42, metalness: 0.82, roughness: 0.54, roughnessMap: micro, envMapIntensity: 1.1 }),
    steel2: std({ color: 0x555a62, metalness: 0.82, roughness: 0.46, roughnessMap: micro, envMapIntensity: 1.1 }),
    anod: std({ color: 0x26272a, metalness: 0.4, roughness: 0.6, roughnessMap: micro }),
    black: std({ color: 0x1b1b1d, metalness: 0.15, roughness: 0.75, roughnessMap: micro }),
    polymer: std({ color: 0x202022, metalness: 0.05, roughness: 0.85, roughnessMap: micro }),
    slide: std({ color: 0x2e2f32, metalness: 0.7, roughness: 0.42, roughnessMap: micro, envMapIntensity: 1.1 }),
    rubber: std({ color: 0x121212, roughness: 0.92 }),
    wood: std({ map: TEX.gunWood, roughness: 0.48, envMapIntensity: 0.7 }),
    green: std({ color: 0x4b5a3d, metalness: 0.05, roughness: 0.66 }),
    olive: std({ color: 0x4d5832, roughness: 0.6, metalness: 0.2 }),
    augGreen: std({ color: 0x2c3424, roughness: 0.62, metalness: 0.05 }),
    greyGreen: std({ color: 0x59625b, roughness: 0.6, metalness: 0.1 }),
    silver: std({ color: 0xcacacc, metalness: 1, roughness: 0.22, envMapIntensity: 1.1 }),
    blade: std({ color: 0xdadde0, metalness: 1, roughness: 0.14, envMapIntensity: 1.2 }),
    brass: std({ color: 0xd4a64a, metalness: 1, roughness: 0.28, envMapIntensity: 1.2 }),
    shell: std({ color: 0xa32a1e, roughness: 0.5 }),
    glass: std({ color: 0x0a1726, metalness: 1, roughness: 0.04, envMapIntensity: 1.5 }),
    smokeGl: std({ color: 0x2a2620, metalness: 0.2, roughness: 0.25, transparent: true, opacity: 0.85 }),
    hole: std({ color: 0x000000, roughness: 1 }),
    flashCan: std({ color: 0xd6d6cf, metalness: 0.5, roughness: 0.4 }),
    smokeCan: std({ color: 0x5b6157, metalness: 0.4, roughness: 0.5 }),
    band: std({ color: 0x3f8a3a, roughness: 0.6 }),
    c4: std({ color: 0xc9b07a, roughness: 0.85 }),
    tape: std({ color: 0x3a3a36, roughness: 0.8 }),
    lcd: std({ color: 0x103010, emissive: 0x30ff40, emissiveIntensity: 0.8, roughness: 0.3 }),
    red: std({ color: 0xb02020, roughness: 0.6 }), blue: std({ color: 0x2040b0, roughness: 0.6 }),
    kit: std({ color: 0x2f3a2a, roughness: 0.8 }),
  });
  // 掃描材質:鋼件 → 金屬刮痕,木托 → 木紋
  for (const k of ['steel', 'steel2', 'slide', 'anod']) gunTriMat(GM[k], 'metal');
  for (const k of ['black', 'polymer']) gunTriMat(GM[k], 'poly');
  GM.wood.color.set(0xffffff); gunTriMat(GM.wood, 'wood');
  flashSpriteMat = new THREE.SpriteMaterial({ map: TEX.flash, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false });
  WGMAT = std({ vertexColors: true, roughness: 0.5, metalness: 0.45, envMapIntensity: 0.9 });
  GLASSMAT = std({ color: 0x111418, metalness: 0.9, roughness: 0.1, envMapIntensity: 1.4 });
}
function limbCyl(a, b, rA, rB, mat, seg = 8) {
  const dir = new V3().subVectors(b, a), len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rB, rA, len, seg), mat);
  m.position.copy(a).addScaledVector(dir, 0.5); m.quaternion.setFromUnitVectors(Y_AXIS, dir.normalize());
  return m;
}
// ======================================================================
//  槍械建構工具 (原點 = 右手握把,槍口朝 -z)
// ======================================================================
// 圓角方塊:每面在離邊 r 處多一圈頂點,邊上的頂點推到圓弧上並用圓弧法線 → 平滑著色下看起來是倒角圓邊,能接住高光
const RBOX = new Map();
function roundBox(w, h, d, r) {
  const key = w.toFixed(4) + ',' + h.toFixed(4) + ',' + d.toFixed(4) + ',' + r.toFixed(4);
  let g = RBOX.get(key); if (g) return g;
  g = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4);
  const P = g.attributes.position, N = g.attributes.normal, H = [w / 2, h / 2, d / 2], v = [0, 0, 0], c = [0, 0, 0];
  for (let i = 0; i < P.count; i++) {
    v[0] = P.getX(i); v[1] = P.getY(i); v[2] = P.getZ(i);
    for (let k = 0; k < 3; k++) { const t = v[k], a = Math.abs(t), sg = Math.sign(t); v[k] = a < 0.1 ? 0 : a < 0.3 ? sg * (H[k] - r) : sg * H[k]; }
    let moved = false;
    for (let k = 0; k < 3; k++) { const lim = H[k] - r; c[k] = Math.max(-lim, Math.min(lim, v[k])); }
    const dx = v[0] - c[0], dy = v[1] - c[1], dz = v[2] - c[2], L = Math.hypot(dx, dy, dz);
    // 只有落在兩個以上的邊界上的頂點 (邊與角) 才推到圓弧上
    const onB = (Math.abs(dx) > 1e-6) + (Math.abs(dy) > 1e-6) + (Math.abs(dz) > 1e-6);
    if (onB >= 2 && L > 1e-6) { v[0] = c[0] + dx / L * r; v[1] = c[1] + dy / L * r; v[2] = c[2] + dz / L * r; N.setXYZ(i, dx / L, dy / L, dz / L); moved = true; }
    P.setXYZ(i, v[0], v[1], v[2]);
  }
  RBOX.set(key, g); return g;
}
function gunKit() {
  const g = new THREE.Group();
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  const B = (w, h, d, m, x, y, z, rx, ry, rz) => { const r = Math.min(0.006, Math.min(w, h, d) * 0.24); return add(r > 0.0008 ? roundBox(w, h, d, r) : new THREE.BoxGeometry(w, h, d), m, x, y, z, rx, ry, rz); };
  const Cz = (rb, rf, len, m, x, y, z, seg = 14) => add(new THREE.CylinderGeometry(rf, rb, len, seg), m, x, y, z, -Math.PI / 2, 0, 0);
  const Cx = (r1, r2, len, m, x, y, z, seg = 10) => add(new THREE.CylinderGeometry(r2, r1, len, seg), m, x, y, z, 0, 0, -Math.PI / 2);
  const Cy = (r1, r2, len, m, x, y, z, seg = 10) => add(new THREE.CylinderGeometry(r2, r1, len, seg), m, x, y, z);
  const S = (r, m, x, y, z) => add(new THREE.SphereGeometry(r, 10, 8), m, x, y, z);
  const P = (pts, width, m, bev = 0.003) => {
    const sh = new THREE.Shape(); let first = true;
    for (const p of pts) { if (p[0] === 'q') sh.quadraticCurveTo(p[1], p[2], p[3], p[4]); else if (first) { sh.moveTo(p[0], p[1]); first = false; } else sh.lineTo(p[0], p[1]); }
    const depth = Math.max(0.001, width - bev * 2);
    const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 10 });
    geo.translate(0, 0, -depth / 2);
    return add(geo, m, 0, 0, 0, 0, Math.PI / 2, 0);
  };
  const named = (o, n) => { o.name = n; return o; };
  return { g, add, B, Cz, Cx, Cy, S, P, named };
}
const ud = (g, o) => { g.userData = Object.assign({ lh: [0, -0.03, -0.33], muzzle: [0, 0.02, -0.6], eject: [0.03, 0.03, -0.1], casing: 'rifle' }, o); return g; };
function gunAK() {
  const { g, B, Cz, Cx, P } = gunKit(), S = GM.steel, S2 = GM.steel2, W = GM.wood;
  B(0.046, 0.055, 0.3, S, 0, 0, -0.11); Cz(0.022, 0.022, 0.29, S2, 0, 0.026, -0.115, 18); B(0.03, 0.028, 0.05, S, 0, 0.04, -0.28);
  Cz(0.017, 0.017, 0.18, W, 0, 0.045, -0.39, 12);
  P([[0.255, 0.02], [0.44, 0.02], ['q', 0.455, 0.0, 0.44, -0.032], [0.255, -0.032]], 0.056, W);
  Cz(0.011, 0.011, 0.22, S, 0, 0.012, -0.55); Cz(0.016, 0.016, 0.035, S, 0, 0.013, -0.6); B(0.01, 0.04, 0.012, S, 0, 0.045, -0.6);
  Cz(0.013, 0.012, 0.045, S2, 0, 0.012, -0.675); Cz(0.0035, 0.0035, 0.22, S2, 0, -0.008, -0.55, 6);
  P([[0.04, -0.022], [0.135, -0.022], ['q', 0.2, -0.12, 0.225, -0.23], [0.165, -0.25], ['q', 0.13, -0.13, 0.04, -0.022]], 0.034, S2);
  B(0.008, 0.005, 0.075, S, 0, -0.058, -0.035); B(0.008, 0.032, 0.005, S, 0, -0.043, -0.072); B(0.006, 0.022, 0.008, S2, 0, -0.04, -0.03);
  P([[0.02, -0.025], [-0.015, -0.025], [-0.05, -0.125], [-0.012, -0.13]], 0.032, W);
  P([[0.0, 0.028], [0.0, -0.028], [-0.27, -0.082], ['q', -0.305, -0.088, -0.31, -0.068], [-0.31, 0.0], ['q', -0.29, 0.012, -0.25, 0.01]], 0.04, W);
  B(0.042, 0.092, 0.008, S, 0, -0.038, 0.312); B(0.004, 0.012, 0.09, S2, 0.025, 0.0, -0.06); Cx(0.006, 0.006, 0.03, S2, 0.034, 0.015, -0.2);
  return ud(g, { lh: [0, -0.03, -0.36], muzzle: [0, 0.012, -0.7], eject: [0.03, 0.03, -0.13] });
}
function gunM4() {
  const { g, B, Cz, Cx, P, named } = gunKit(), A = GM.anod, S = GM.steel, S2 = GM.steel2, K = GM.black;
  B(0.044, 0.042, 0.23, A, 0, 0.028, -0.1); B(0.042, 0.045, 0.19, A, 0, -0.015, -0.09);
  B(0.018, 0.018, 0.14, A, 0, 0.088, -0.085); B(0.018, 0.04, 0.02, A, 0, 0.065, -0.025); B(0.018, 0.04, 0.02, A, 0, 0.065, -0.145); B(0.022, 0.025, 0.02, A, 0, 0.104, -0.03);
  Cz(0.027, 0.027, 0.2, K, 0, 0.025, -0.32, 16); for (let i = 0; i < 7; i++) Cz(0.0285, 0.0285, 0.006, K, 0, 0.025, -0.24 - i * 0.027, 16);
  Cz(0.031, 0.031, 0.016, A, 0, 0.025, -0.215, 16); Cz(0.009, 0.009, 0.2, S, 0, 0.025, -0.5); Cz(0.014, 0.014, 0.03, S, 0, 0.025, -0.445);
  P([[0.432, 0.035], [0.458, 0.035], [0.451, 0.09], [0.439, 0.09]], 0.008, A, 0.001);
  Cz(0.011, 0.012, 0.05, S2, 0, 0.025, -0.62); named(Cz(0.019, 0.019, 0.19, K, 0, 0.025, -0.71, 16), 'sil');
  B(0.046, 0.035, 0.08, A, 0, -0.05, -0.105);
  P([[0.065, -0.06], [0.145, -0.06], ['q', 0.16, -0.15, 0.178, -0.215], [0.108, -0.225], ['q', 0.092, -0.15, 0.065, -0.06]], 0.028, S2);
  B(0.008, 0.005, 0.07, A, 0, -0.05, -0.03); B(0.006, 0.02, 0.007, S2, 0, -0.034, -0.035);
  P([[0.012, -0.035], [-0.018, -0.035], [-0.05, -0.13], [-0.014, -0.135]], 0.03, K);
  Cz(0.015, 0.015, 0.13, A, 0, 0.012, 0.07); P([[-0.08, 0.04], [-0.08, -0.055], [-0.28, -0.075], [-0.285, 0.045]], 0.044, K);
  B(0.046, 0.12, 0.01, GM.rubber, 0, -0.015, 0.288); B(0.03, 0.008, 0.02, A, 0, 0.053, 0.005); Cx(0.007, 0.007, 0.02, A, 0.03, 0.03, -0.04);
  return ud(g, { lh: [0, 0, -0.33], muzzle: [0, 0.025, -0.65], silMuzzle: [0, 0.025, -0.81], eject: [0.026, 0.035, -0.08] });
}
function gunSG552() {
  const { g, B, Cz, P } = gunKit(), K = GM.black, S = GM.steel, S2 = GM.steel2;
  B(0.046, 0.058, 0.3, K, 0, 0.004, -0.11); B(0.03, 0.012, 0.2, S2, 0, 0.038, -0.12);
  B(0.052, 0.056, 0.17, K, 0, 0.0, -0.34); for (let i = 0; i < 4; i++) B(0.053, 0.012, 0.022, GM.hole, 0, 0.0, -0.29 - i * 0.035);
  Cz(0.01, 0.01, 0.12, S, 0, 0.012, -0.48); Cz(0.013, 0.012, 0.05, S2, 0, 0.012, -0.56);
  Cz(0.017, 0.017, 0.12, K, 0, 0.078, -0.12, 14); Cz(0.022, 0.017, 0.035, K, 0, 0.078, -0.195, 14); Cz(0.02, 0.02, 0.003, GM.glass, 0, 0.078, -0.213, 14);
  B(0.016, 0.03, 0.018, S2, 0, 0.055, -0.08); B(0.016, 0.03, 0.018, S2, 0, 0.055, -0.16);
  P([[0.04, -0.022], [0.12, -0.022], ['q', 0.17, -0.12, 0.19, -0.2], [0.13, -0.215], ['q', 0.11, -0.12, 0.04, -0.022]], 0.03, GM.smokeGl);
  P([[0.02, -0.025], [-0.015, -0.025], [-0.05, -0.125], [-0.012, -0.13]], 0.032, K);
  P([[0.0, 0.03], [0.0, -0.025], [-0.26, -0.07], [-0.28, -0.07], [-0.28, 0.02], [-0.12, 0.03]], 0.035, K);
  B(0.008, 0.005, 0.07, K, 0, -0.055, -0.03);
  return ud(g, { lh: [0, -0.03, -0.34], muzzle: [0, 0.012, -0.6], eject: [0.03, 0.03, -0.12] });
}
function gunAUG() {
  const { g, B, Cz, P } = gunKit(), Gn = GM.augGreen, S = GM.steel, K = GM.black;
  P([[0.22, 0.025], [0.3, 0.02], [0.3, -0.035], [0.1, -0.045], [0.06, -0.13], [-0.03, -0.13], [-0.01, -0.05], [-0.3, -0.06], ['q', -0.34, -0.02, -0.3, 0.03], [0.0, 0.035]], 0.062, Gn);
  Cz(0.019, 0.019, 0.22, Gn, 0, 0.088, -0.06, 16); Cz(0.024, 0.019, 0.04, Gn, 0, 0.088, -0.19, 16); Cz(0.021, 0.021, 0.003, GM.glass, 0, 0.088, -0.21, 16);
  B(0.02, 0.05, 0.03, Gn, 0, 0.055, 0.02); B(0.02, 0.05, 0.03, Gn, 0, 0.055, -0.13);
  Cz(0.012, 0.011, 0.3, S, 0, 0.012, -0.44); Cz(0.015, 0.015, 0.04, S, 0, 0.012, -0.6);
  B(0.024, 0.085, 0.03, Gn, 0, -0.07, -0.26, 0.1);
  B(0.03, 0.13, 0.06, GM.smokeGl, 0, -0.085, 0.1, -0.15);
  B(0.07, 0.008, 0.16, Gn, 0, -0.075, -0.02);
  return ud(g, { lh: [0, -0.1, -0.26], muzzle: [0, 0.012, -0.63], eject: [0.035, 0.02, 0.03] });
}
function gunMP5() {
  const { g, B, Cz, Cx, P, add } = gunKit(), S = GM.steel, S2 = GM.steel2, K = GM.black;
  // 深淺相間的護板、壓紋與窄飾邊，保留原本的動畫座標。
  B(0.048, 0.019, 0.153, GM.anod, 0, 0.011, -0.086);
  B(0.042, 0.006, 0.123, GM.steel2, 0, 0.044, -0.073);
  B(0.036, 0.005, 0.116, K, 0, 0.047, -0.073);
  for (let i = 0; i < 6; i++) B(0.034, 0.004, 0.009, GM.anod, 0, 0.051, -0.03 - i * 0.017);
  for (const side of [-1, 1]) {
    B(0.004, 0.013, 0.101, GM.anod, side * 0.025, 0.022, -0.101);
    B(0.002, 0.002, 0.09, S2, side * 0.027, 0.028, -0.101);
    for (const z of [-0.173, -0.026]) Cx(0.005, 0.005, 0.004, S2, side * 0.025, 0.018, z, 12);
  }
  Cz(0.027, 0.027, 0.013, K, 0, 0.022, -0.192, 24);
  Cz(0.027, 0.027, 0.009, S2, 0, 0.022, 0.068, 24);
  Cz(0.026, 0.026, 0.3, S, 0, 0.022, -0.08, 18); B(0.044, 0.03, 0.3, S, 0, 0.004, -0.08);
  Cz(0.011, 0.011, 0.22, S2, 0, 0.05, -0.26); B(0.008, 0.006, 0.05, S2, -0.02, 0.05, -0.29);
  P([[0.23, 0.02], [0.355, 0.02], ['q', 0.365, 0.0, 0.355, -0.03], [0.23, -0.03]], 0.05, K);
  Cz(0.01, 0.01, 0.06, S, 0, 0.015, -0.39);
  add(new THREE.TorusGeometry(0.017, 0.004, 6, 16), S, 0, 0.06, -0.335); B(0.004, 0.02, 0.004, S, 0, 0.05, -0.335); B(0.012, 0.03, 0.02, S, 0, 0.04, -0.335);
  Cx(0.014, 0.014, 0.03, S, 0, 0.06, 0.045); B(0.02, 0.02, 0.03, S, 0, 0.045, 0.045);
  P([[0.065, -0.01], [0.115, -0.01], ['q', 0.165, -0.09, 0.215, -0.18], [0.18, -0.195], ['q', 0.125, -0.1, 0.065, -0.01]], 0.026, S2);
  P([[0.03, -0.012], [-0.04, -0.012], [-0.07, -0.12], [-0.03, -0.125], [0.0, -0.05], [0.03, -0.05]], 0.032, K);
  Cz(0.005, 0.005, 0.2, S, 0.017, 0.012, 0.15, 6); Cz(0.005, 0.005, 0.2, S, -0.017, 0.012, 0.15, 6); B(0.05, 0.085, 0.016, K, 0, -0.005, 0.255);
  return ud(g, { lh: [0, -0.005, -0.29], muzzle: [0, 0.015, -0.42], eject: [0.028, 0.03, -0.07], casing: 'pistol' });
}
function gunMAC10() {
  const { g, B, Cz, S: Sp, P } = gunKit(), K = GM.black, S = GM.steel;
  B(0.042, 0.07, 0.17, K, 0, 0.0, -0.06); Cz(0.01, 0.01, 0.07, S, 0, 0.015, -0.18); Sp(0.01, S, 0, 0.042, -0.02);
  P([[0.025, -0.035], [-0.02, -0.035], [-0.035, -0.2], [0.008, -0.2]], 0.034, K); B(0.04, 0.012, 0.05, K, 0, -0.205, 0.0);
  Cz(0.004, 0.004, 0.17, S, 0.022, 0.01, 0.1, 6); Cz(0.004, 0.004, 0.17, S, -0.022, 0.01, 0.1, 6); B(0.05, 0.03, 0.008, S, 0, 0.01, 0.185);
  B(0.008, 0.005, 0.05, K, 0, -0.04, -0.05);
  return ud(g, { lh: [0, -0.05, -0.12], muzzle: [0, 0.015, -0.22], eject: [0.024, 0.03, -0.05], casing: 'pistol' });
}
function gunTMP() {
  const { g, B, Cz, P } = gunKit(), Pm = GM.polymer, K = GM.black;
  B(0.04, 0.052, 0.19, Pm, 0, 0.008, -0.07); B(0.022, 0.012, 0.13, K, 0, 0.04, -0.07);
  Cz(0.018, 0.018, 0.13, K, 0, 0.012, -0.23, 16); Cz(0.012, 0.012, 0.003, GM.hole, 0, 0.012, -0.296, 12);
  B(0.026, 0.075, 0.032, Pm, 0, -0.055, -0.13, 0.12);
  P([[0.02, -0.02], [-0.022, -0.02], [-0.04, -0.17], [0.004, -0.17]], 0.032, Pm);
  B(0.008, 0.005, 0.05, Pm, 0, -0.03, -0.05);
  return ud(g, { lh: [0, -0.075, -0.13], muzzle: [0, 0.012, -0.3], eject: [0.022, 0.025, -0.06], casing: 'pistol' });
}
function gunUMP() {
  const { g, B, Cz, P } = gunKit(), Pm = GM.polymer, K = GM.black, S = GM.steel;
  B(0.046, 0.065, 0.3, Pm, 0, 0.01, -0.09); B(0.022, 0.012, 0.22, K, 0, 0.048, -0.1);
  B(0.012, 0.03, 0.01, K, 0, 0.065, -0.21); Cz(0.011, 0.011, 0.05, S, 0, 0.015, -0.265);
  B(0.03, 0.15, 0.05, Pm, 0, -0.1, -0.12, 0.08);
  P([[0.02, -0.022], [-0.018, -0.022], [-0.05, -0.12], [-0.012, -0.125]], 0.032, Pm);
  B(0.012, 0.02, 0.24, K, 0, 0.0, 0.17); B(0.012, 0.02, 0.2, K, 0, -0.06, 0.18, -0.2); B(0.04, 0.1, 0.015, K, 0, -0.025, 0.29);
  B(0.008, 0.005, 0.05, Pm, 0, -0.03, -0.03);
  return ud(g, { lh: [0, -0.025, -0.2], muzzle: [0, 0.015, -0.29], eject: [0.028, 0.03, -0.08], casing: 'pistol' });
}
function gunP90() {
  const { g, B, Cz, P } = gunKit(), Pm = GM.polymer, K = GM.black;
  P([[0.2, 0.035], [0.28, 0.025], ['q', 0.33, -0.02, 0.28, -0.065], [0.13, -0.075], [0.05, -0.135], [-0.02, -0.125], [0.02, -0.075], [-0.15, -0.075], ['q', -0.21, -0.04, -0.17, 0.025], [-0.02, 0.04]], 0.058, Pm);
  B(0.05, 0.022, 0.27, GM.smokeGl, 0, 0.05, -0.06);
  B(0.028, 0.04, 0.05, K, 0, 0.085, -0.03); B(0.024, 0.024, 0.004, GM.glass, 0, 0.088, -0.056);
  Cz(0.011, 0.011, 0.05, K, 0, 0.0, -0.31);
  return ud(g, { lh: [0, -0.085, -0.17], muzzle: [0, 0.0, -0.34], eject: [0.0, -0.08, 0.02], casing: 'pistol' });
}
function gunM3(xm) {
  const { g, B, Cz, Cy, S: Sp, P, named } = gunKit(), K = GM.black, S = GM.steel, S2 = GM.steel2, Pm = GM.polymer;
  B(0.046, 0.062, 0.22, K, 0, 0.012, -0.09);
  Cz(0.012, 0.012, xm ? 0.44 : 0.5, S, 0, 0.032, xm ? -0.41 : -0.44); Cz(0.011, 0.011, 0.38, S2, 0, 0.002, -0.37);
  if (xm) { Cz(0.022, 0.022, 0.15, Pm, 0, 0.012, -0.32, 14); B(0.022, 0.012, 0.18, K, 0, 0.05, -0.1); Cz(0.015, 0.015, 0.13, GM.anod, 0, 0.018, 0.07); P([[-0.08, 0.045], [-0.08, -0.05], [-0.27, -0.07], [-0.275, 0.045]], 0.044, Pm); }
  else {
    const pump = named(new THREE.Group(), 'pump'); g.add(pump);
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.15, 14), Pm); f.rotation.x = -Math.PI / 2; f.position.set(0, 0.006, -0.34); pump.add(f);
    for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.0245, 0.0245, 0.008, 14), K); r.rotation.x = -Math.PI / 2; r.position.set(0, 0.006, -0.285 - i * 0.025); pump.add(r); }
    P([[0.0, 0.03], [0.0, -0.03], [-0.02, -0.125], [-0.065, -0.125], [-0.05, -0.05], [-0.33, -0.085], [-0.34, 0.03], [-0.1, 0.035]], 0.045, Pm);
  }
  B(0.03, 0.02, 0.02, K, 0, 0.055, -0.01); Sp(0.004, S2, 0, 0.045, xm ? -0.62 : -0.68);
  B(0.008, 0.005, 0.07, K, 0, -0.045, -0.04); B(0.006, 0.02, 0.007, S2, 0, -0.03, -0.045);
  if (xm) P([[0.012, -0.025], [-0.018, -0.025], [-0.05, -0.12], [-0.014, -0.125]], 0.03, Pm);
  return ud(g, { lh: [0, -0.02, -0.34], muzzle: [0, 0.032, xm ? -0.64 : -0.7], eject: [0.026, 0.02, -0.08], casing: 'shell' });
}
function gunScout() {
  const { g, B, Cz, Cx, Cy, P, add } = gunKit(), Gg = GM.greyGreen, S = GM.steel, K = GM.black;
  P([[0.3, 0.012], [0.3, -0.025], [0.05, -0.035], [0.0, -0.05], [-0.025, -0.12], [-0.065, -0.115], [-0.055, -0.05], [-0.34, -0.085], [-0.34, 0.022], [-0.1, 0.028], [0.0, 0.012]], 0.052, Gg);
  Cz(0.018, 0.018, 0.2, S, 0, 0.032, -0.06, 14); Cz(0.012, 0.008, 0.48, S, 0, 0.032, -0.4);
  Cx(0.005, 0.005, 0.045, S, 0.035, 0.035, 0.03); add(new THREE.SphereGeometry(0.01, 8, 6), S, 0.06, 0.033, 0.03);
  Cz(0.015, 0.015, 0.17, K, 0, 0.088, -0.06, 14); Cz(0.016, 0.022, 0.05, K, 0, 0.088, -0.17, 14); Cz(0.02, 0.016, 0.04, K, 0, 0.088, 0.04, 14);
  Cz(0.02, 0.02, 0.003, GM.glass, 0, 0.088, -0.196, 14); Cy(0.009, 0.009, 0.024, K, 0, 0.108, -0.06);
  B(0.016, 0.04, 0.016, GM.steel2, 0, 0.062, 0.0); B(0.016, 0.04, 0.016, GM.steel2, 0, 0.062, -0.12);
  B(0.028, 0.035, 0.05, K, 0, -0.045, -0.05); B(0.008, 0.005, 0.06, S, 0, -0.06, -0.015);
  return ud(g, { lh: [0, -0.02, -0.22], muzzle: [0, 0.032, -0.65], eject: [0.03, 0.04, -0.04], casing: 'big' });
}
function gunAWP() {
  const { g, B, Cz, Cx, Cy, P, add } = gunKit(), S = GM.steel, S2 = GM.steel2, K = GM.black, Gn = GM.green;
  P([[0.36, 0.012], [0.36, -0.03], [0.07, -0.045], [0.03, -0.045], [0.0, -0.06], [-0.03, -0.135], [-0.075, -0.13], [-0.06, -0.055], [-0.39, -0.1], [-0.39, 0.025], [-0.12, 0.03], [0.0, 0.014]], 0.062, Gn);
  Cz(0.022, 0.022, 0.22, S, 0, 0.036, -0.07, 16); Cz(0.017, 0.012, 0.5, S, 0, 0.036, -0.43, 14); Cz(0.017, 0.017, 0.055, S2, 0, 0.036, -0.705);
  Cx(0.006, 0.006, 0.055, S, 0.04, 0.04, 0.035); add(new THREE.SphereGeometry(0.012, 10, 8), S, 0.07, 0.037, 0.035);
  Cz(0.019, 0.019, 0.2, K, 0, 0.108, -0.07, 18); Cz(0.021, 0.03, 0.07, K, 0, 0.108, -0.205, 18); Cz(0.026, 0.02, 0.05, K, 0, 0.108, 0.055, 18);
  Cz(0.026, 0.026, 0.03, K, 0, 0.108, 0.09, 18); Cy(0.012, 0.012, 0.03, K, 0, 0.132, -0.07); Cx(0.012, 0.012, 0.03, K, 0.028, 0.108, -0.07);
  B(0.022, 0.05, 0.022, S2, 0, 0.075, 0.0); B(0.022, 0.05, 0.022, S2, 0, 0.075, -0.14); Cz(0.027, 0.027, 0.003, GM.glass, 0, 0.108, -0.241, 18);
  B(0.032, 0.05, 0.07, K, 0, -0.055, -0.06); B(0.008, 0.005, 0.07, S, 0, -0.065, -0.02); B(0.006, 0.02, 0.007, S2, 0, -0.05, -0.025);
  return ud(g, { lh: [0, -0.025, -0.25], muzzle: [0, 0.036, -0.74], eject: [0.03, 0.045, -0.04], casing: 'big' });
}
function gunAutoSniper(sg) {
  const { g, B, Cz, Cy, P } = gunKit(), K = GM.black, S = GM.steel, S2 = GM.steel2, F = sg ? GM.augGreen : GM.black;
  B(0.05, 0.068, 0.36, K, 0, 0.008, -0.12);
  if (sg) { B(0.054, 0.058, 0.2, F, 0, 0.0, -0.4); } else { Cz(0.026, 0.024, 0.24, K, 0, 0.0, -0.42, 14); for (let i = 0; i < 5; i++) Cz(0.0265, 0.0265, 0.012, GM.hole, 0, 0.0, -0.34 - i * 0.04, 14); }
  Cz(0.011, 0.011, 0.2, S, 0, 0.01, -0.62); Cz(0.014, 0.014, 0.05, S2, 0, 0.01, -0.73);
  Cz(0.02, 0.02, 0.22, K, 0, 0.095, -0.1, 16); Cz(0.026, 0.02, 0.05, K, 0, 0.095, -0.235, 16); Cz(0.024, 0.02, 0.04, K, 0, 0.095, 0.03, 16); Cz(0.024, 0.024, 0.003, GM.glass, 0, 0.095, -0.262, 16);
  Cy(0.011, 0.011, 0.024, K, 0, 0.12, -0.1); B(0.018, 0.05, 0.018, S2, 0, 0.065, -0.04); B(0.018, 0.05, 0.018, S2, 0, 0.065, -0.17);
  B(0.035, 0.16, 0.07, sg ? GM.smokeGl : K, 0, -0.1, -0.13, 0.1);
  P([[0.02, -0.03], [-0.015, -0.03], [-0.05, -0.13], [-0.012, -0.135]], 0.032, K);
  P([[0.0, 0.035], [0.0, -0.035], [-0.3, -0.085], [-0.33, -0.085], [-0.33, 0.05], [-0.18, 0.06], [-0.1, 0.04]], 0.046, F);
  Cz(0.004, 0.004, 0.2, S2, 0.015, -0.03, -0.42, 6); Cz(0.004, 0.004, 0.2, S2, -0.015, -0.03, -0.42, 6);
  B(0.008, 0.005, 0.07, K, 0, -0.06, -0.035);
  return ud(g, { lh: [0, -0.035, -0.4], muzzle: [0, 0.01, -0.76], eject: [0.03, 0.035, -0.12] });
}
function gunM249() {
  const { g, B, Cz, Cy, P } = gunKit(), K = GM.black, S = GM.steel, S2 = GM.steel2;
  B(0.062, 0.09, 0.32, K, 0, 0.015, -0.06); B(0.06, 0.025, 0.17, K, 0, 0.072, -0.02);
  B(0.012, 0.04, 0.012, K, 0, 0.1, -0.18); B(0.012, 0.012, 0.09, K, 0, 0.12, -0.22);
  Cz(0.022, 0.022, 0.24, K, 0, 0.012, -0.34, 14); for (let i = 0; i < 6; i++) Cz(0.0225, 0.0225, 0.01, GM.hole, 0, 0.012, -0.25 - i * 0.035, 14);
  Cz(0.012, 0.012, 0.22, S, 0, 0.012, -0.54); Cz(0.015, 0.014, 0.05, S2, 0, 0.012, -0.67);
  B(0.085, 0.1, 0.12, GM.olive, -0.012, -0.09, -0.07); B(0.086, 0.015, 0.122, GM.black, -0.012, -0.04, -0.07);
  for (let i = 0; i < 4; i++) Cy(0.005, 0.005, 0.03, GM.brass, -0.035, -0.035 + i * 0.012, -0.05 + i * 0.012, 6);
  Cz(0.005, 0.005, 0.24, S2, 0.02, -0.025, -0.36, 6); Cz(0.005, 0.005, 0.24, S2, -0.02, -0.025, -0.36, 6);
  P([[0.02, -0.03], [-0.02, -0.03], [-0.05, -0.13], [-0.012, -0.135]], 0.034, K);
  P([[-0.08, 0.05], [-0.08, -0.05], [-0.3, -0.08], [-0.32, 0.04]], 0.05, K);
  B(0.008, 0.005, 0.07, K, 0, -0.04, -0.03);
  return ud(g, { lh: [0, -0.02, -0.33], muzzle: [0, 0.012, -0.7], eject: [0.0, -0.06, -0.02] });
}
function gunPistol(kind) {
  const { g, B, Cz, P, named } = gunKit(), S2 = GM.steel2;
  if (kind === 'deagle') {
    const Sv = GM.silver;
    B(0.033, 0.038, 0.24, Sv, 0, 0.032, -0.088); B(0.014, 0.012, 0.16, Sv, 0, 0.056, -0.13); B(0.03, 0.02, 0.17, Sv, 0, 0.005, -0.07);
    for (let i = 0; i < 6; i++) B(0.0335, 0.03, 0.003, GM.steel, 0, 0.03, 0.01 - i * 0.008);
    Cz(0.008, 0.008, 0.003, GM.hole, 0, 0.032, -0.209);
    P([[0.022, 0.0], [-0.038, 0.004], [-0.075, -0.12], [-0.022, -0.128]], 0.031, GM.rubber);
    B(0.01, 0.02, 0.012, GM.steel, 0, 0.042, 0.035);
    B(0.008, 0.006, 0.05, Sv, 0, -0.028, -0.05); B(0.008, 0.026, 0.006, Sv, 0, -0.016, -0.073); B(0.005, 0.02, 0.006, S2, 0, -0.012, -0.045);
    return ud(g, { muzzle: [0, 0.032, -0.215], eject: [0.018, 0.048, -0.06], casing: 'pistol' });
  }
  const spec = {
    glock: { L: 0.185, w: 0.027, h: 0.031, sl: GM.slide, fr: GM.polymer, grip: [[0.018, 0.0], [-0.034, 0.004], [-0.066, -0.103], [-0.018, -0.11]] },
    usp: { L: 0.195, w: 0.029, h: 0.033, sl: GM.anod, fr: GM.polymer, grip: [[0.018, 0.0], [-0.036, 0.004], [-0.064, -0.105], ['q', -0.04, -0.118, -0.015, -0.112]] },
    p228: { L: 0.18, w: 0.029, h: 0.034, sl: GM.slide, fr: GM.anod, grip: [[0.02, 0.0], [-0.035, 0.004], [-0.06, -0.105], [-0.012, -0.11]], hammer: true },
    fiveseven: { L: 0.2, w: 0.027, h: 0.03, sl: GM.steel2, fr: GM.polymer, grip: [[0.02, 0.0], [-0.034, 0.004], [-0.06, -0.11], [-0.01, -0.114]] },
    beretta: { L: 0.21, w: 0.028, h: 0.03, sl: GM.slide, fr: GM.silver, grip: [[0.02, 0.0], [-0.036, 0.004], [-0.06, -0.11], [-0.012, -0.115]], hammer: true, open: true },
  }[kind];
  const { L, w, h } = spec;
  B(w, h, L, spec.sl, 0, 0.028, -L / 2 + 0.024);
  if (spec.open) { B(w + 0.001, 0.012, 0.07, GM.hole, 0, 0.04, -L + 0.1); Cz(0.007, 0.007, 0.08, GM.silver, 0, 0.036, -L + 0.07); }
  for (let i = 0; i < 5; i++) B(w + 0.0005, 0.022, 0.003, GM.black, 0, 0.026, 0.012 - i * 0.007);
  B(0.006, 0.006, 0.008, GM.black, 0, 0.047, 0.018); B(0.004, 0.006, 0.006, GM.black, 0, 0.047, -L + 0.035);
  Cz(0.0065, 0.0065, 0.003, GM.hole, 0, 0.03, -L + 0.023);
  B(0.025, 0.018, L - 0.035, spec.fr, 0, 0.004, -L / 2 + 0.03);
  if (kind === 'usp' || kind === 'fiveseven') B(0.02, 0.008, 0.06, spec.fr, 0, -0.008, -L + 0.06);
  if (spec.hammer) B(0.008, 0.02, 0.012, GM.steel, 0, 0.042, 0.035);
  P(spec.grip, 0.027, spec.fr === GM.silver ? GM.rubber : spec.fr);
  B(0.007, 0.005, 0.045, spec.fr, 0, -0.026, -0.05); B(0.007, 0.026, 0.006, spec.fr, 0, -0.014, -0.071); B(0.005, 0.02, 0.006, S2, 0, -0.012, -0.042);
  if (kind === 'usp') named(Cz(0.016, 0.016, 0.16, GM.black, 0, 0.028, -L - 0.06, 16), 'sil');
  return ud(g, { muzzle: [0, 0.028, -L + 0.02], silMuzzle: [0, 0.028, -L - 0.14], eject: [0.015, 0.042, -0.05], casing: 'pistol' });
}
function gunKnife() {
  const { g, B, Cz, P } = gunKit();
  Cz(0.0145, 0.014, 0.11, GM.rubber, 0, 0, 0.005, 10);
  for (const z of [0.03, -0.01, 0.045]) Cz(0.0155, 0.0155, 0.005, GM.rubber, 0, 0, z, 10);
  B(0.012, 0.05, 0.008, GM.steel, 0, 0, -0.052);
  P([[0.056, 0.011], [0.18, 0.011], ['q', 0.225, 0.008, 0.245, -0.004], ['q', 0.2, -0.016, 0.17, -0.017], [0.056, -0.015]], 0.0045, GM.blade, 0.0012);
  Cz(0.016, 0.016, 0.015, GM.steel, 0, 0, 0.065);
  return ud(g, { muzzle: [0, 0, -0.24], casing: null });
}
// 近戰:武士刀、消防斧 (刀刃 / 斧柄朝 -z)
function gunKatana() {
  const { g, B, Cz, P } = gunKit();
  if (!GM.ito) { GM.ito = std({ color: 0x1a1414, roughness: 0.9 }); GM.tsuba = std({ color: 0x2a2622, roughness: 0.5, metalness: 0.7 }); }
  Cz(0.017, 0.016, 0.24, GM.ito, 0, 0, 0.03, 10);
  for (let i = 0; i < 6; i++) B(0.036, 0.008, 0.012, GM.blade, 0, 0, 0.12 - i * 0.04, 0, 0, Math.PI / 4);
  Cz(0.045, 0.045, 0.008, GM.tsuba, 0, 0, -0.095, 18);
  Cz(0.02, 0.02, 0.03, GM.tsuba, 0, 0, -0.112, 10);
  P([[0.125, 0.012], [0.5, 0.02], ['q', 0.82, 0.03, 0.9, 0.0], [0.875, -0.012], ['q', 0.6, -0.005, 0.125, -0.014]], 0.007, GM.blade, 0.0015);
  return ud(g, { muzzle: [0, 0, -0.9], casing: null });
}
function gunAxe() {
  const { g, B, Cz, P } = gunKit();
  Cz(0.017, 0.015, 0.62, GM.wood, 0, 0, -0.16, 10);
  B(0.04, 0.05, 0.06, GM.steel, 0, 0, -0.44);
  const m = P([[0.41, 0.02], [0.47, 0.02], ['q', 0.56, 0.1, 0.52, 0.17], ['q', 0.44, 0.19, 0.39, 0.17], ['q', 0.43, 0.1, 0.41, 0.02]], 0.014, GM.blade, 0.002);
  const sp = P([[0.42, -0.02], [0.46, -0.02], [0.445, -0.1]], 0.016, GM.steel, 0.002);
  if (!GM.axeRed) GM.axeRed = std({ color: 0xa0201a, roughness: 0.5, metalness: 0.3 });
  B(0.028, 0.03, 0.07, GM.axeRed, 0, 0, -0.42);
  for (const o of [m, sp]) o.rotation.set(0, Math.PI / 2, 0);
  const h = new THREE.Group(); g.add(h); for (const o of [m, sp]) { g.remove(o); h.add(o); } h.rotation.z = Math.PI / 2;
  return ud(g, { muzzle: [0, 0, -0.5], casing: null });
}
function gunNade(kind) {
  const { g, B, Cy, add } = gunKit();
  if (kind === 'he') { const s = add(new THREE.SphereGeometry(0.034, 16, 12), GM.olive, 0, 0, 0); s.scale.set(1, 1.25, 1); }
  else { Cy(0.023, 0.023, 0.095, kind === 'flash' ? GM.flashCan : GM.smokeCan, 0, 0, 0, 16); if (kind === 'smoke') Cy(0.0235, 0.0235, 0.012, GM.band, 0, 0.02, 0, 16); else Cy(0.0235, 0.0235, 0.01, GM.blue, 0, -0.025, 0, 16); }
  Cy(0.011, 0.011, 0.026, GM.steel2, 0, 0.05, 0); Cy(0.013, 0.013, 0.006, GM.steel2, 0, 0.04, 0);
  B(0.012, 0.065, 0.005, GM.steel2, 0.028, 0.022, 0, 0, 0, -0.25);
  add(new THREE.TorusGeometry(0.012, 0.002, 6, 16), GM.steel2, -0.022, 0.058, 0, 0, Math.PI / 2, 0);
  return ud(g, { muzzle: [0, 0, 0], casing: null });
}
function gunC4() {
  const { g, B, Cy } = gunKit();
  B(0.16, 0.034, 0.1, GM.c4, 0, 0.017, 0); B(0.16, 0.034, 0.1, GM.c4, 0, 0.052, 0);
  for (const x of [-0.05, 0.05]) B(0.02, 0.072, 0.102, GM.tape, x, 0.035, 0);
  B(0.085, 0.014, 0.065, GM.black, 0, 0.076, 0); B(0.05, 0.004, 0.016, GM.lcd, 0, 0.084, -0.016);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) B(0.012, 0.004, 0.008, GM.steel2, -0.025 + j * 0.016, 0.084, 0.006 + i * 0.011);
  Cy(0.003, 0.003, 0.09, GM.red, 0.07, 0.05, 0.04); Cy(0.003, 0.003, 0.09, GM.blue, 0.073, 0.05, 0.03);
  return ud(g, { muzzle: [0, 0.08, 0], casing: null });
}
function gunRPG() {
  const { g, add, B, Cz } = gunKit(), K = GM.black, S2 = GM.steel2, O = GM.olive;
  Cz(0.045, 0.045, 1.0, O, 0, 0.06, -0.2, 16);                                  // 發射管
  Cz(0.06, 0.05, 0.16, K, 0, 0.06, 0.32, 16);                                   // 後噴口
  Cz(0.05, 0.05, 0.1, K, 0, 0.06, -0.12, 16);                                   // 隔熱套
  add(new THREE.CylinderGeometry(0.075, 0.028, 0.2, 14), O, 0, 0.06, -0.8, -Math.PI / 2, 0, 0);   // 彈頭
  add(new THREE.ConeGeometry(0.075, 0.16, 14), O, 0, 0.06, -0.98, -Math.PI / 2, 0, 0);
  B(0.03, 0.11, 0.04, K, 0, -0.03, -0.02, 0.25); B(0.03, 0.1, 0.04, K, 0, -0.03, -0.3, 0.2);   // 握把
  B(0.02, 0.06, 0.08, S2, 0.05, 0.11, -0.25);                                   // 瞄具
  return ud(g, { lh: [0, -0.06, -0.3], muzzle: [0, 0.06, -1.05], eject: null, casing: null });
}
// ======================================================================
//  二戰槍械 (1944):木製槍托、藍鋼槍管
// ======================================================================
function gunGarand() {
  const { g, B, Cz, P } = gunKit(), S = GM.steel, S2 = GM.steel2, W = GM.wood;
  P([[-0.36, 0.0], [-0.36, -0.06], [-0.1, -0.03], [-0.04, -0.07], [0.02, -0.07], [0.03, -0.03], [0.52, -0.012], [0.52, 0.018], [0.0, 0.016]], 0.05, W);   // 一體式木托
  B(0.042, 0.045, 0.22, S, 0, 0.03, -0.06);                                     // 機匣
  Cz(0.011, 0.011, 0.5, S, 0, 0.035, -0.44); Cz(0.016, 0.016, 0.05, S2, 0, 0.026, -0.66);   // 槍管 + 準星座
  B(0.03, 0.03, 0.025, S2, 0, 0.065, 0.03); B(0.006, 0.02, 0.006, S2, 0, 0.068, -0.66);     // 照門 / 準星
  B(0.012, 0.014, 0.06, S2, 0.026, 0.045, -0.08);                               // 拉柄
  B(0.006, 0.004, 0.05, S, 0, -0.05, -0.01);                                   // 扳機護弓
  return ud(g, { lh: [0, -0.03, -0.3], muzzle: [0, 0.035, -0.7], eject: [0.0, 0.07, -0.06], casing: 'big' });
}
function gunK98(scope) {
  const { g, B, Cz, Cx, P, add } = gunKit(), S = GM.steel, S2 = GM.steel2, W = GM.wood, K = GM.black;
  P([[-0.37, 0.0], [-0.37, -0.065], [-0.1, -0.03], [-0.05, -0.075], [0.015, -0.075], [0.03, -0.03], [0.5, -0.012], [0.5, 0.016], [0.0, 0.014]], 0.05, W);
  Cz(0.019, 0.019, 0.2, S, 0, 0.03, -0.05, 14); Cz(0.011, 0.009, 0.48, S, 0, 0.033, -0.42); Cz(0.014, 0.014, 0.03, S2, 0, 0.03, -0.66);
  Cx(0.005, 0.005, 0.05, S, 0.035, 0.03, 0.02); add(new THREE.SphereGeometry(0.011, 8, 6), S, 0.06, 0.02, 0.02);   // 下彎拉柄
  B(0.006, 0.016, 0.006, S2, 0, 0.05, -0.65);
  if (scope) { Cz(0.016, 0.016, 0.18, K, 0, 0.09, -0.05, 14); Cz(0.017, 0.022, 0.05, K, 0, 0.09, -0.16, 14); Cz(0.02, 0.016, 0.04, K, 0, 0.09, 0.05, 14); Cz(0.02, 0.02, 0.003, GM.glass, 0, 0.09, -0.186, 14); B(0.014, 0.04, 0.014, S2, 0, 0.062, 0.0); B(0.014, 0.04, 0.014, S2, 0, 0.062, -0.1); }
  B(0.006, 0.004, 0.05, S, 0, -0.05, -0.01);
  return ud(g, { lh: [0, -0.03, -0.28], muzzle: [0, 0.033, -0.68], eject: [0.03, 0.04, -0.04], casing: 'big' });
}
function gunThompson() {
  const { g, B, Cz, Cy, P } = gunKit(), S = GM.steel, S2 = GM.steel2, W = GM.wood, K = GM.black;
  B(0.045, 0.055, 0.26, S, 0, 0.02, -0.08);                                    // 機匣
  Cz(0.016, 0.016, 0.22, S, 0, 0.03, -0.33); for (let i = 0; i < 6; i++) Cz(0.019, 0.019, 0.008, S2, 0, 0.03, -0.25 - i * 0.022, 14);   // 散熱鰭
  Cz(0.018, 0.022, 0.04, S2, 0, 0.03, -0.46);                                   // 槍口補償器
  B(0.03, 0.17, 0.05, K, 0, -0.1, -0.1, 0.05);                                  // 直彈匣
  P([[0.02, -0.03], [-0.015, -0.03], [-0.045, -0.12], [-0.01, -0.125]], 0.032, W);   // 握把
  P([[0.0, 0.04], [0.0, -0.03], [0.04, -0.03], [0.04, -0.06], [0.16, -0.06], [0.16, 0.0]], 0.03, W).position.z -= 0.18;   // 前握把
  P([[-0.06, 0.04], [-0.06, -0.03], [-0.32, -0.08], [-0.33, 0.035]], 0.044, W);    // 槍托
  B(0.006, 0.004, 0.05, S, 0, -0.035, -0.02);
  return ud(g, { lh: [0, -0.07, -0.33], muzzle: [0, 0.03, -0.49], eject: [0.03, 0.04, -0.08] });
}
function gunMP40() {
  const { g, B, Cz, Cx, P } = gunKit(), S = GM.steel, S2 = GM.steel2, K = GM.black, Pb = GM.polymer;
  Cz(0.024, 0.024, 0.3, S, 0, 0.02, -0.1, 16);                                  // 圓筒機匣
  Cz(0.012, 0.012, 0.2, S, 0, 0.02, -0.34); Cz(0.016, 0.016, 0.03, S2, 0, 0.02, -0.45);
  B(0.03, 0.17, 0.034, K, 0, -0.1, -0.14);                                      // 長直彈匣
  B(0.04, 0.035, 0.08, Pb, 0, -0.02, -0.2);                                     // 護木
  P([[0.03, -0.02], [-0.01, -0.02], [-0.035, -0.12], [0.0, -0.125]], 0.032, Pb);
  Cx(0.004, 0.004, 0.06, S2, 0.0, 0.02, 0.1); B(0.01, 0.012, 0.24, S2, 0.028, -0.005, 0.15); B(0.01, 0.012, 0.24, S2, -0.028, -0.005, 0.15); B(0.07, 0.04, 0.012, S2, 0, -0.02, 0.27);   // 折疊托
  B(0.012, 0.012, 0.05, S2, 0.028, 0.035, -0.04);                               // 拉柄
  return ud(g, { lh: [0, -0.06, -0.15], muzzle: [0, 0.02, -0.47], eject: [0.03, 0.03, -0.06] });
}
function gunSTG() {
  const { g, B, Cz, P } = gunKit(), S = GM.steel, S2 = GM.steel2, W = GM.wood;
  B(0.044, 0.06, 0.34, S, 0, 0.015, -0.12); B(0.03, 0.02, 0.2, S2, 0, 0.055, -0.2);   // 機匣 + 氣筒
  Cz(0.012, 0.012, 0.18, S, 0, 0.025, -0.38); Cz(0.016, 0.016, 0.03, S2, 0, 0.025, -0.48);
  B(0.03, 0.17, 0.05, S2, 0, -0.1, -0.16, 0.22);                                // 彎彈匣
  P([[0.03, -0.03], [-0.01, -0.03], [-0.035, -0.12], [0.0, -0.125]], 0.034, W);
  P([[-0.05, 0.03], [-0.05, -0.03], [-0.3, -0.075], [-0.31, 0.03]], 0.044, W);
  return ud(g, { lh: [0, -0.02, -0.3], muzzle: [0, 0.025, -0.5], eject: [0.03, 0.04, -0.1] });
}
function gunBAR() {
  const { g, B, Cz, Cy, P } = gunKit(), S = GM.steel, S2 = GM.steel2, W = GM.wood;
  B(0.048, 0.07, 0.36, S, 0, 0.01, -0.08);
  P([[0.0, 0.03], [0.0, -0.03], [0.2, -0.03], [0.2, 0.03]], 0.05, W).position.z -= 0.26;   // 前護木
  Cz(0.013, 0.013, 0.3, S, 0, 0.02, -0.6); Cz(0.018, 0.018, 0.05, S2, 0, 0.02, -0.76);
  B(0.032, 0.11, 0.06, S2, 0, -0.08, -0.06);                                    // 20 發彈匣
  P([[0.06, -0.03], [0.02, -0.03], [-0.01, -0.12], [0.03, -0.125]], 0.034, W);
  P([[-0.1, 0.03], [-0.1, -0.04], [-0.38, -0.09], [-0.39, 0.03]], 0.046, W);
  for (const s of [-1, 1]) Cy(0.004, 0.004, 0.16, S2, s * 0.02, -0.06, -0.7);    // 兩腳架
  return ud(g, { lh: [0, -0.03, -0.36], muzzle: [0, 0.02, -0.79], eject: [0.03, 0.04, -0.05], casing: 'big' });
}
function gunMG42() {
  const { g, B, Cz, Cy, P } = gunKit(), S = GM.steel, S2 = GM.steel2, K = GM.black, Pb = GM.polymer;
  B(0.05, 0.08, 0.3, S, 0, 0.01, -0.06);                                        // 機匣
  Cz(0.03, 0.03, 0.34, S, 0, 0.02, -0.38, 14); for (let i = 0; i < 7; i++) B(0.062, 0.018, 0.022, GM.hole, 0, 0.02, -0.25 - i * 0.042);   // 打孔散熱套
  Cz(0.026, 0.03, 0.05, S2, 0, 0.02, -0.58);                                    // 槍口
  B(0.1, 0.06, 0.08, S2, -0.04, -0.01, -0.03); for (let i = 0; i < 5; i++) Cy(0.005, 0.005, 0.03, GM.brass, -0.1 - i * 0.012, -0.01, -0.03, 6);   // 彈鏈
  P([[0.02, -0.03], [-0.015, -0.03], [-0.045, -0.12], [-0.01, -0.125]], 0.032, Pb);
  P([[-0.1, 0.035], [-0.1, -0.03], [-0.34, -0.075], [-0.35, 0.03]], 0.046, Pb);
  for (const s of [-1, 1]) Cy(0.004, 0.004, 0.18, S2, s * 0.03, -0.07, -0.52);
  return ud(g, { lh: [0, -0.01, -0.22], muzzle: [0, 0.02, -0.61], eject: [0.0, -0.06, -0.02] });
}
function gunTube(kind) {
  const { g, add, B, Cz } = gunKit(), K = GM.black, S2 = GM.steel2, O = kind === 'pschreck' ? GM.greyGreen : GM.olive;
  Cz(0.045, 0.045, 1.25, O, 0, 0.06, -0.25, 16);
  Cz(0.05, 0.05, 0.05, K, 0, 0.06, 0.36, 16); Cz(0.05, 0.05, 0.05, K, 0, 0.06, -0.86, 16);
  if (kind === 'pschreck') { B(0.34, 0.26, 0.008, O, -0.05, 0.08, -0.48); B(0.08, 0.05, 0.01, GM.glass, -0.04, 0.12, -0.485); }   // 防焰護盾 + 觀察窗
  else { add(new THREE.TorusGeometry(0.05, 0.012, 6, 16), K, 0, 0.06, -0.86); B(0.04, 0.05, 0.08, GM.wood, 0, -0.01, 0.12); }
  B(0.03, 0.11, 0.04, K, 0, -0.03, -0.08, 0.25); B(0.03, 0.1, 0.04, K, 0, -0.03, -0.34, 0.2);
  B(0.02, 0.06, 0.04, S2, 0.06, 0.12, -0.3);
  return ud(g, { lh: [0, -0.06, -0.34], muzzle: [0, 0.06, -0.9], eject: null, casing: null });
}
function gunKit2() { const { g, B } = gunKit(); B(0.13, 0.05, 0.09, GM.kit, 0, 0.025, 0); B(0.04, 0.012, 0.08, GM.steel2, 0.03, 0.055, 0); B(0.014, 0.012, 0.06, GM.red, -0.03, 0.055, 0); return ud(g, { casing: null }); }

function buildGunTemplates() {
  const mk = {
    ak47: gunAK, m4a1: gunM4, sg552: gunSG552, aug: gunAUG, mp5: gunMP5, mac10: gunMAC10, tmp: gunTMP, ump45: gunUMP, p90: gunP90,
    m3: () => gunM3(false), xm1014: () => gunM3(true), scout: gunScout, awp: gunAWP, g3sg1: () => gunAutoSniper(false), sg550: () => gunAutoSniper(true), m249: gunM249,
    glock: () => gunPistol('glock'), usp: () => gunPistol('usp'), p228: () => gunPistol('p228'), deagle: () => gunPistol('deagle'), fiveseven: () => gunPistol('fiveseven'), elites: () => gunPistol('beretta'),
    knife: gunKnife, katana: gunKatana, axe: gunAxe, he: () => gunNade('he'), flash: () => gunNade('flash'), smoke: () => gunNade('smoke'), c4: gunC4, kit: gunKit2, rpg: gunRPG,
    garand: gunGarand, k98: () => gunK98(false), k98s: () => gunK98(true), springfield: () => gunK98(true), thompson: gunThompson, mp40: gunMP40, stg44: gunSTG, bar: gunBAR, mg42: gunMG42,
    colt: () => gunPistol('usp'), p38: () => gunPistol('p228'),
    lee: () => gunK98(false), gew98: () => gunK98(false), smles: () => gunK98(true), gew98s: () => gunK98(true), lewis: gunBAR, mg08: gunMG42, webley: () => gunPistol('deagle'), luger: () => gunPistol('p228'), bazooka: () => gunTube('bazooka'), pschreck: () => gunTube('pschreck'),
  };
  // 每把槍第一次出現在手中或地面時才建立，之後共用模板。
  for (const id in mk) Object.defineProperty(GUN_T,id,{
    configurable:true, enumerable:true,
    get(){
      const model=mk[id]();
      for(const child of model.children)if(child.name==='sil')child.visible=false;
      Object.defineProperty(GUN_T,id,{value:model,enumerable:true,configurable:true});
      return model;
    }
  });
}
// 第三人稱 / 掉落物:把模板烘焙成單一網格 (頂點顏色),一把槍只需一次繪製
function avgColor(m) {
  if (m.map === TEX.gunWood) return new THREE.Color(0x3a1d0c).convertSRGBToLinear();
  const c = m.color.clone(); if (m.emissive && m.emissiveIntensity) c.add(m.emissive.clone().multiplyScalar(m.emissiveIntensity * 0.5)); return c;
}
function bakeGun(id, sil) {
  const key = id + (sil ? '_s' : ''); if (WGUN[key]) return WGUN[key];
  const tpl = GUN_T[id]; tpl.updateMatrixWorld(true);
  const list = [];
  tpl.traverse(o => { if (!o.isMesh) return; if (o.name === 'sil' && !sil) return; let p = o.parent, vis = true; while (p && p !== tpl) { if (p.name === 'sil') vis = sil; p = p.parent; } if (!vis) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld); list.push([g, avgColor(o.material)]); });
  let n = 0; for (const [g] of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const [g, c] of list) { const k = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); for (let i = 0; i < k; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; } o += k; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeBoundingSphere();
  WGUN[key] = geo; return geo;
}
function worldGunMesh(id, sil) { const m = new THREE.Mesh(bakeGun(id, sil), WGMAT); m.castShadow = true; return m; }
const v3a = a => new V3(a[0], a[1], a[2]);

// ======================================================================
//  角色外觀 (CS 1.5:CT = SEAL/GSG-9/SAS/GIGN,T = Phoenix/L337/Arctic/Guerilla)
// ======================================================================
const SKINS = {
  CT: [
    { name: 'SEAL 海豹部隊', shirt: { direct: true, camo: [[0.23, 0.26, 0.32], [0.15, 0.17, 0.22], [0.33, 0.36, 0.42], [0.1, 0.11, 0.13]] }, pants: { direct: true, camo: [[0.23, 0.26, 0.32], [0.15, 0.17, 0.22], [0.33, 0.36, 0.42], [0.1, 0.11, 0.13]] }, vest: [0.13, 0.14, 0.16], gear: [0.17, 0.18, 0.2], skin: [0.78, 0.6, 0.48], hair: [0.2, 0.15, 0.1], face: 'skin', boots: [0.09, 0.09, 0.1], glove: [0.07, 0.07, 0.08], hat: [0.17, 0.2, 0.15], head: 'helmet', pads: true, pack: true },
    { name: 'GSG-9', shirt: { color: [0.33, 0.38, 0.3] }, pants: { color: [0.3, 0.34, 0.27] }, vest: [0.2, 0.23, 0.17], gear: [0.25, 0.28, 0.21], skin: [0.82, 0.64, 0.52], hair: [0.38, 0.27, 0.15], face: 'skin', boots: [0.11, 0.1, 0.09], glove: [0.08, 0.08, 0.08], hat: [0.25, 0.29, 0.22], head: 'helmetNV', pads: true, pack: true },
    { name: 'SAS', shirt: { color: [0.11, 0.11, 0.12] }, pants: { color: [0.11, 0.11, 0.12] }, vest: [0.07, 0.07, 0.08], gear: [0.1, 0.1, 0.11], skin: [0.78, 0.6, 0.48], hair: [0.1, 0.1, 0.1], face: 'gasmask', boots: [0.05, 0.05, 0.05], glove: [0.05, 0.05, 0.05], hat: [0.08, 0.08, 0.08], head: 'gasmask', pads: true, pack: false },
    { name: 'GIGN', shirt: { color: [0.13, 0.16, 0.26] }, pants: { color: [0.13, 0.16, 0.26] }, vest: [0.08, 0.1, 0.16], gear: [0.11, 0.13, 0.2], skin: [0.8, 0.62, 0.5], hair: [0.2, 0.15, 0.1], face: 'skin', boots: [0.06, 0.06, 0.07], glove: [0.06, 0.06, 0.07], hat: [0.1, 0.12, 0.19], head: 'visor', pads: true, pack: true },
    { name: '美軍 1944', ww2: true, shirt: { color: [0.36, 0.34, 0.22], plain: true }, pants: { color: [0.42, 0.38, 0.26], plain: true }, vest: [0.36, 0.34, 0.22], gear: [0.42, 0.4, 0.28], skin: [0.8, 0.62, 0.5], hair: [0.3, 0.22, 0.14], face: 'skin', boots: [0.3, 0.2, 0.12], glove: [0.8, 0.62, 0.5], hat: [0.3, 0.32, 0.2], head: 'm1', noVest: true, pack: true },
  ],
  T: [
    { name: 'Phoenix Connexion', shirt: { color: [0.36, 0.25, 0.16] }, pants: { color: [0.2, 0.22, 0.28] }, vest: [0.26, 0.21, 0.15], gear: [0.31, 0.26, 0.18], skin: [0.72, 0.53, 0.4], hair: [0.1, 0.08, 0.06], face: 'balaclava', boots: [0.16, 0.12, 0.08], glove: [0.3, 0.22, 0.15], hat: [0.09, 0.09, 0.09], head: 'balaclava', pack: false },
    { name: 'L337 Krew', shirt: { direct: true, camo: [[0.42, 0.36, 0.25], [0.31, 0.25, 0.17], [0.52, 0.46, 0.34], [0.21, 0.18, 0.13]] }, pants: { direct: true, camo: [[0.42, 0.36, 0.25], [0.31, 0.25, 0.17], [0.52, 0.46, 0.34], [0.21, 0.18, 0.13]] }, vest: [0.18, 0.15, 0.11], gear: [0.24, 0.2, 0.14], skin: [0.7, 0.52, 0.4], hair: [0.1, 0.07, 0.05], face: 'skin', boots: [0.13, 0.1, 0.08], glove: [0.12, 0.1, 0.08], hat: [0.58, 0.09, 0.07], head: 'bandana', pack: true },
    { name: 'Arctic Avengers', shirt: { camo: [[0.8, 0.81, 0.83], [0.62, 0.64, 0.67], [0.9, 0.9, 0.92], [0.46, 0.48, 0.51]] }, pants: { camo: [[0.8, 0.81, 0.83], [0.62, 0.64, 0.67], [0.9, 0.9, 0.92], [0.46, 0.48, 0.51]] }, vest: [0.5, 0.52, 0.55], gear: [0.58, 0.6, 0.62], skin: [0.8, 0.62, 0.5], hair: [0.3, 0.22, 0.15], face: 'arctic', boots: [0.2, 0.2, 0.22], glove: [0.85, 0.85, 0.87], hat: [0.88, 0.87, 0.84], head: 'hood', fur: true, pack: true },
    { name: 'Guerilla Warfare', shirt: { color: [0.3, 0.32, 0.2] }, pants: { camo: [[0.3, 0.32, 0.2], [0.2, 0.22, 0.13], [0.38, 0.34, 0.22], [0.12, 0.12, 0.08]] }, vest: [0.25, 0.22, 0.14], gear: [0.3, 0.27, 0.17], skin: [0.6, 0.43, 0.32], hair: [0.08, 0.06, 0.04], face: 'beard', boots: [0.13, 0.11, 0.08], glove: [0.25, 0.2, 0.14], hat: [0.2, 0.28, 0.14], head: 'beret', pack: false },
    { name: '德軍 1944', ww2: true, shirt: { color: [0.3, 0.33, 0.3], plain: true }, pants: { color: [0.28, 0.3, 0.28], plain: true }, vest: [0.3, 0.33, 0.3], gear: [0.16, 0.14, 0.11], skin: [0.8, 0.62, 0.5], hair: [0.35, 0.28, 0.18], face: 'skin', boots: [0.07, 0.06, 0.05], glove: [0.8, 0.62, 0.5], hat: [0.26, 0.29, 0.27], head: 'stahl', noVest: true, pack: true },
  ],
  H: [{ name: '人質', shirt: { color: [0.78, 0.76, 0.7] }, pants: { color: [0.24, 0.23, 0.22] }, vest: [0.78, 0.76, 0.7], gear: [0.5, 0.48, 0.44], skin: [0.8, 0.62, 0.5], hair: [0.45, 0.42, 0.4], face: 'skin', boots: [0.14, 0.11, 0.09], glove: [0.8, 0.62, 0.5], hat: [0.4, 0.4, 0.4], head: 'none', noVest: true }],
};
// 布料光影:背光面保留一點環境光 (不會整片死黑),邊緣有柔和的絨面反光 (像棉布 / 尼龍在逆光下的亮邊)
function clothShader(sh) {
  sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    { float nv = saturate(dot(normal, normalize(vViewPosition))), rim = pow(1.0 - nv, 2.6);
      reflectedLight.indirectDiffuse *= 1.3;
      reflectedLight.indirectDiffuse += diffuseColor.rgb * rim * vec3(0.5, 0.52, 0.56) * 0.55; }`);
}
function buildCharacterMaterials() {
  for (const team of ['CT', 'T', 'H']) CHAR[team] = new Array(SKINS[team].length);   // 出場時由 charMat 建立並快取
}
function makeCharMat(sk, team) {
  const t = genCharAtlas(sk, team), m = std({ map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.81, envMapIntensity: 0.5 });
  m.onBeforeCompile = clothShader; m.customProgramCacheKey = () => 'cloth'; return m;
}
function charMat(team, si) { const L = CHAR[team]; return L[si] || (L[si] = makeCharMat(SKINS[team][si], team)); }
const PART = (geo, r, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => ({ geo, r, m: new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz)) });
const cylG = (rt, rb, h, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);
const boxG = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const sphG = (r, ws = 12, hs = 10, ps, pl, ts, tl) => new THREE.SphereGeometry(r, ws, hs, ps, pl, ts, tl);
// 合併零件並把 UV 重新對應到貼圖集區塊
function mergeParts(parts) {
  let n = 0;
  const pre = parts.map(p => { const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone(); g.applyMatrix4(p.m); n += g.attributes.position.count; return [g, p.r]; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const [g, r] of pre) {
    const c = g.attributes.position.count, U = g.attributes.uv;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    const [x, y, w, h] = ATL[r || 'dark'], pad = 6, u0 = (x + pad) / ATL_S, u1 = (x + w - pad) / ATL_S, v0 = 1 - (y + h - pad) / ATL_S, v1 = 1 - (y + pad) / ATL_S;
    for (let i = 0; i < c; i++) { const u = U ? clamp(U.getX(i), 0, 1) : 0.5, v = U ? clamp(U.getY(i), 0, 1) : 0.5; uv[(o + i) * 2] = u0 + u * (u1 - u0); uv[(o + i) * 2 + 1] = v0 + v * (v1 - v0); }
    o += c;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeBoundingSphere(); return geo;
}
const CHAR_GEO = {};
// 將經線集中在眼鼻區，後腦保留較寬的間距。嘴唇上下各保留一列供下顎變形。
function faceGrid(lip) {
  const angles = [0, 0.045, 0.09, 0.132, 0.17, 0.21, 0.26, 0.31, 0.35, 0.39, 0.43, 0.47, 0.52, 0.58, 0.65, 0.73, 0.83, 0.95, 1.09, 1.24, 1.41, Math.PI / 2];
  const u = Array.from({ length: 11 }, (_, i) => i * 0.5 / 11);
  for (let i = 1 - angles.length; i < angles.length; i++) u.push(0.75 + Math.sign(i) * angles[Math.abs(i)] / TAU);
  const v = [0, 0.07, 0.14, 0.21, 0.28, 0.34, 0.383, 0.412, 0.43, 0.452, 0.47, 0.489,
    0.513, 0.54, 0.561, 0.579, 0.596, lip - 0.014, lip + 0.014, 0.767, 0.82, 0.87, 0.93, 1];
  v.push(.365,.398,.442,.461,.48,.501,.523,.552,.588,lip-.025,lip,lip+.026,.789);
  v.push(lip > .68 ? .645 : .712);
  v.sort((x,y)=>x-y);
  for(let i=v.length-1;i>0;i--)if(v[i]-v[i-1]<.002)v.splice(i,1);
  const g = sphG(0.102, u.length - 1, v.length - 1), { position, uv } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const a = u[i % u.length], b = v[Math.floor(i / u.length)], r = 0.102 * Math.sin(b * Math.PI);
    position.setXYZ(i, -r * Math.cos(a * TAU), 0.102 * Math.cos(b * Math.PI), r * Math.sin(a * TAU));
    uv.setXY(i, a, 1 - b);
  }
  return g;
}
function sculptHead(geo, r, sk, lip) {
  // 固定外觀種子控制骨架比例，口鼻和眼窩仍落在臉部圖集的對應區域。
  const id=sk.stainSeed ?? (sk.name || 'X').charCodeAt(0);
  const cheekWidth=.045*Math.sin(id*1.33), chin=.10*Math.cos(id*.81);
  const nose=.036*Math.sin(id*.73), brow=.021*Math.cos(id*.31);
  const P = geo.attributes.position, uv = geo.attributes.uv, bell = (d, s) => Math.exp(-0.5 * (d / s) ** 2);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const v = 1 - uv.getY(i), a = Math.abs(Math.atan2(x, -z));
    const front = 1 - sst(0.48, 1.54, a), jaw = sst(0.53, 0.89, v);
    const socket = bell(a - 0.39, 0.155);
    let depth = 0.063 * bell(v - 0.416, 0.024) * bell(a - 0.36, 0.31);
    depth -= 0.063 * socket * bell(v - 0.47, 0.024);
    depth += 0.053 * bell(a - 0.64, 0.24) * bell(v - 0.54, 0.044);
    depth += 0.125 * bell(a, 0.084) * bell(v - 0.525, 0.057);
    depth += 0.117 * bell(a, 0.117) * bell(v - 0.567, 0.023);
    depth += 0.067 * bell(a - 0.136, 0.058) * bell(v - 0.58, 0.013);
    depth += 0.078 * bell(a, 0.29) * bell(v - 0.652, 0.048);
    depth += 0.31 * jaw * (1 - sst(0.82, 1, v)) * bell(a, 0.63);
    depth += 0.075 * bell(a - Math.PI, 0.82) * bell(v - 0.39, 0.15);
    // 鼻唇溝、唇緣和下頷角隨頭骨轉動。顴骨下方保留軟組織凹陷。
    const gaunt=sk.zkind && !['bloater','brute'].includes(sk.zkind);
    const cheek=bell(a-.76,.26)*bell(v-.615,.049);
    depth-=cheek*(gaunt ? .102 : .034);
    depth+=.048*bell(a-.42,.19)*bell(v-.428,.017);
    depth-=.036*bell(a-.39-(v-.62)*2,.055)*bell(v-.614,.04);
    depth+=.044*bell(a,.27)*bell(Math.abs(v-lip)-.018,.011);
    depth+=.047*bell(a,.31)*bell(v-.757,.042);
    const lid=bell(a-.374,.132), orbit=v-.47+.022*(a-.37);
    depth+=lid*(.036*bell(orbit,.012)-.027*bell(orbit+.028,.006)+.021*bell(orbit-.029,.009));
    depth+=brow*lid*bell(orbit+.049,.028);
    depth+=nose*bell(a,.095)*bell(v-.55,.043);
    depth-=.045*bell(a-.116,.032)*bell(v-.582,.007);
    depth-=.028*bell(a,.032)*bell(v-.607,.016);
    depth-=.049*bell(a,.27)*bell(v-lip,.007);
    depth-=.033*bell(a-.38,.063)*bell(v-lip,.014);
    depth+=.082*bell(a,.33)*bell(v-.794,.052);
    const width = cheekWidth*bell(v-.546,.082)+chin*bell(v-.717,.084)+.912-.118*jaw+.057*bell(v-.532,.052)+.035*bell(v-.68,.04)-(gaunt ? .067:.019)*cheek;
    const sag = sk.zkind ? .004*Math.sin(id+5*a)*Math.sign(x)*bell(v-.63,.092)*front : 0;
    const jawline = .012*jaw*bell(a-1.38,.65)*Math.sin(v*Math.PI);
    P.setXYZ(i, x * width, y + sag + jawline, z * (1 - 0.055 * front) + r * depth * clamp(z / (r * 0.2), -1, 1));
  }
  geo.computeVertexNormals();
  return geo;
}
// 球體 UV 接縫和兩極的重複頂點也要共享法線。
function smoothCranium(g) {
  const n = g.attributes.normal, cols = g.parameters.widthSegments + 1;
  const sum = new V3(), tmp = new V3();
  for (let i = 0; i < n.count; i += cols) {
    const step = i === 0 || i + cols === n.count ? 1 : cols - 1;
    sum.set(0, 0, 0);
    for (let j = 0; j < cols; j += step) sum.add(tmp.fromBufferAttribute(n, i + j));
    sum.normalize();
    for (let j = 0; j < cols; j += step) n.setXYZ(i + j, sum.x, sum.y, sum.z);
  }
}
// 每種外觀共用一組下顎頂點。權重只作用在下唇、下巴和臉頰，不拉動頭盔或眼睛。
function jawShape(geo, count, lip) {
  const pos = geo.attributes.position, uv = geo.attributes.uv, open = pos.clone(), snarl = pos.clone();
  for (let i = 0; i < count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const v = ((1 - uv.getY(i)) * ATL_S - ATL.head[1] - 6) / (ATL.head[3] - 12);
    const front = sst(0.006, 0.064, -z) * (1 - sst(0.035, 0.082, Math.abs(x)));
    const k = sst(lip - 0.012, lip + 0.016, v) * front;
    open.setXYZ(i, x * (1 - 0.045 * k), y - 0.036 * k, z + 0.016 * k);
    const curl = front * Math.exp(-(((v-lip+.023)/.035)**2)) * (x>0 ? 1 : .53);
    const brow = front * Math.exp(-(((v-.421)/.033)**2));
    snarl.setXYZ(i,x*(1+.058*curl),y+.008*curl-.004*brow,z-.003*(brow+curl));
  }
  geo.morphAttributes.position = [open,snarl];
}
function charGeometry(team, si) {
  const key = team + si; if (CHAR_GEO[key]) return CHAR_GEO[key];
  const sk = SKINS[team][si], G = {};
  const faceOpen = sk.face === 'skin' || sk.face === 'beard' || sk.face === 'zombie', photoFace = !!photoFaceKey(sk, team);
  // 骨盆與臀部
  G.pelvis = mergeParts([PART(boxG(0.34, 0.18, 0.22), 'pants'), PART(sphG(0.13, 16, 10), 'pants', 0, -0.02, 0.03, 0, 0, 0, 1.3, 0.75, 0.95),
    PART(cylG(0.185, 0.185, 0.055, 20), 'dark', 0, 0.075, 0, 0, 0, 0, 1, 1, 0.68), PART(boxG(0.05, 0.04, 0.02), 'gear', 0, 0.075, -0.128)]);
  for (const s of [-1, 1]) {
    G['thigh' + s] = mergeParts([PART(sphG(0.1, 14, 10), 'pants'), PART(cylG(0.1, 0.076, 0.44, 16), 'pants', 0, -0.22, 0),
      s > 0 ? PART(boxG(0.05, 0.17, 0.12), 'dark', 0.098, -0.16, 0.01) : PART(boxG(0.035, 0.13, 0.14), 'pants', -0.097, -0.2, 0)]);
    const shin = [PART(sphG(0.077, 14, 10), 'pants'), PART(cylG(0.074, 0.06, 0.38, 16), 'pants', 0, -0.19, 0), PART(sphG(0.06, 12, 8), 'pants', 0, -0.1, 0.03, 0, 0, 0, 1, 1.6, 0.9),
      PART(cylG(0.068, 0.07, 0.11, 16), 'boots', 0, -0.36, 0), PART(boxG(0.115, 0.1, 0.26), 'boots', 0, -0.425, -0.035), PART(sphG(0.058, 12, 8), 'boots', 0, -0.43, -0.145, 0, 0, 0, 1, 0.75, 1.1)];
    if (sk.pads) shin.push(PART(boxG(0.11, 0.12, 0.05), 'gear', 0, -0.04, -0.075));
    G['shin' + s] = mergeParts(shin);
  }
  // 軀幹:腹部、胸腔、肩膀、斜方肌
  const sp = [PART(cylG(0.18, 0.165, 0.3, 20), 'shirt', 0, 0.15, 0, 0, 0, 0, 1, 1, 0.72), PART(cylG(0.215, 0.182, 0.27, 20), 'shirt', 0, 0.42, 0, 0, 0, 0, 1, 1, 0.74),
    PART(sphG(0.092, 14, 10), 'shirt', -0.21, 0.5, 0), PART(sphG(0.092, 14, 10), 'shirt', 0.21, 0.5, 0),
    PART(sphG(0.15, 16, 10), 'shirt', 0, 0.545, 0.01, 0, 0, 0, 1.25, 0.42, 0.7),
    sk.noVest ? PART(cylG(0.195, 0.175, 0.2, 20), 'shirt', 0, 0.3, 0, 0, 0, 0, 1, 1, 0.74) : PART(cylG(0.228, 0.21, 0.35, 20), 'vest', 0, 0.33, 0, 0, 0, 0, 1, 1, 0.82),
    PART(cylG(0.06, 0.068, 0.12, 14), faceOpen ? 'skin' : 'head', 0, 0.6, 0.006), PART(cylG(0.08, 0.086, 0.045, 16), 'shirt', 0, 0.565, 0)];
  if (!sk.noVest) {
    for (const x of [-0.115, 0, 0.115]) sp.push(PART(boxG(0.085, 0.105, 0.055), 'gear', x, 0.22, -0.18));
    for (const x of [-0.08, 0.08]) sp.push(PART(boxG(0.065, 0.095, 0.045), 'gear', x, 0.43, -0.184));
    for (const x of [-0.13, 0.13]) sp.push(PART(boxG(0.06, 0.04, 0.2), 'vest', x, 0.53, 0));
  }
  if (sk.pack) sp.push(PART(boxG(0.26, 0.32, 0.11), 'gear', 0, 0.34, 0.2));
  G.spine = mergeParts(sp);
  const lip = sk.zkind ? (photoFace ? sk.lip : 0.625) : photoFace ? 0.655 : 0.615;
  const head = sk.face === 'gasmask' ? sphG(0.102, 16, 12) : sculptHead(faceGrid(lip), 0.102, sk, lip);
  if (sk.zkind) {
    const p = head.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const cheek = Math.exp(-(((Math.abs(x) - 0.055) / 0.021) ** 2 + ((y + 0.029) / 0.023) ** 2));
      const narrow = sk.zkind === 'bloater' ? 1.07 : sk.zkind === 'brute' ? 1.05 : 0.96;
      p.setXYZ(i, x * narrow, y, z + 0.007 * cheek * sst(0, 0.05, -z));
    }
    head.computeVertexNormals();
  }
  smoothCranium(head);
  const hd = [PART(head, 'head', 0, 0.127, -0.003, 0, 0, 0, 0.92, 1.12, 1.0)], glass = [];
  if (faceOpen) {
    for (const s of [-1, 1]) {
      const x = s * (sk.zkind === 'brute' || sk.zkind === 'bloater' ? 0.091 : sk.zkind ? 0.082 : 0.086);
      hd.push(PART(sphG(0.023, 8, 6), 'skin', x, 0.118, 0.001, 0.22, 0, -0.19 * s, 0.46, 1.19, 0.66));
      hd.push(PART(sphG(0.012, 6, 4), 'skin', x + s * 0.006, 0.117, -0.008, 0.25, 0, 0, 0.42, 0.96, 0.48));
    }
  }
  if (sk.zkind === 'screamer') {
    // 不對稱的濕髮沿後腦與兩頰垂下。
    hd.push(PART(sphG(0.094, 16, 10), 'dark', 0, 0.109, 0.036, 0, 0, 0, 1, 1.43, 1));
    for (const s of [-1, 1]) hd.push(PART(sphG(0.034, 8, 6), 'dark', s * 0.075, 0.108, -0.012, 0.21, 0, s * 0.11, 0.61, s > 0 ? 3.6 : 2.85, 1.32));
  }
  if(sk.zkind==='screamer'){
    // 不等長的髮束貼近面頰，末梢收尖。
    for(const side of [-1,1])for(let i=0;i<5;i++){
      const length=.078+.021*Math.sin(i*8+side);
      hd.push(PART(new THREE.CylinderGeometry(.012,.001,length*2,6),'dark',
        side*(.07+i*.005),.17-length,-.065+i*.013,.13,.1,side*(.04*i-.08)));
    }
  }
  const helmet = () => {
    hd.push(PART(sphG(0.115, 20, 9, 0, TAU, 0, Math.PI * 0.53), 'hat', 0, 0.174, 0.005, 0, 0, 0, 1, 0.78, 1.1)); hd.push(PART(cylG(0.115, 0.119, 0.013, 20), 'hat', 0, 0.166, 0.005, 0, 0, 0, 1, 1, 1.12));
    for (const s of [-1, 1]) hd.push(PART(boxG(0.011, 0.125, 0.015), 'dark', s * 0.075, 0.089, -0.043, 0.38, 0, -s * 0.48));
    for(const s of [-1,1]){
      hd.push(PART(superEll(.012,.048,.037,3), 'gear', s*.124,.104,.004,0,0,.12*s));
      hd.push(PART(sphG(.007,8,6), 'gear', s*.098,.166,-.058));
    }
    // 戰術耳機 (耳罩 + 麥克風) 與頭盔側軌、後方配重袋
    for (const s of [-1, 1]) { hd.push(PART(cylG(0.042, 0.046, 0.04, 18), 'dark', s * 0.108, 0.1, 0.004, 0, 0, Math.PI / 2)); hd.push(PART(boxG(0.012, 0.03, 0.09), 'dark', s * 0.114, 0.15, 0.0)); }
    hd.push(PART(cylG(0.005, 0.005, 0.07, 6), 'dark', -0.1, 0.07, -0.05, 1.2, 0, 0)); hd.push(PART(sphG(0.011, 8, 6), 'dark', -0.085, 0.055, -0.085));
    hd.push(PART(boxG(0.08, 0.05, 0.03), 'gear', 0, 0.17, 0.13, -0.4, 0, 0));
  };
  switch (sk.head) {
    case 'helmet': helmet(); hd.push(PART(superEll(.079,.022,.014,3.8), 'dark', 0, .2, -.117)); glass.push(PART(superEll(.074,.015,.009,3.6), 'dark', 0, .2, -.127)); break;
    case 'helmetNV': helmet(); hd.push(PART(boxG(0.045, 0.05, 0.05), 'dark', 0, 0.229, -0.113)); break;
    case 'visor': helmet(); glass.push(PART(new THREE.CylinderGeometry(0.138, 0.138, 0.11, 18, 1, true, Math.PI * 0.68, Math.PI * 0.64), 'dark', 0, 0.115, 0.005)); break;
    case 'gasmask':
      hd.push(PART(sphG(0.11, 14, 10), 'head', 0, 0.13, 0.005, 0, 0, 0, 0.95, 1.1, 1.0));
      hd.push(PART(boxG(0.1, 0.085, 0.07), 'dark', 0, 0.075, -0.095)); hd.push(PART(cylG(0.03, 0.03, 0.05, 12), 'dark', 0.045, 0.05, -0.13, Math.PI / 2, 0, 0));
      for (const s of [-1, 1]) glass.push(PART(cylG(0.026, 0.026, 0.012, 16), 'dark', s * 0.036, 0.135, -0.103, Math.PI / 2, 0, 0));
      break;
    case 'bandana':
      hd.push(PART(sphG(0.108, 18, 8, 0, TAU, 0, Math.PI * 0.42), 'hat', 0, 0.14, 0.004, 0, 0, 0, 0.98, 0.9, 1.04)); hd.push(PART(boxG(0.04, 0.04, 0.05), 'hat', 0, 0.16, 0.11));
      break;
    case 'hood': {
      // 開口邊緣向內捲，並在後頸收緊，避免從正面透視兜帽。
      const hood = sphG(0.125, 20, 12, Math.PI * 1.5 + 0.83, TAU - 1.66, 0, Math.PI * 0.79);
      const pos = hood.attributes.position, tex = hood.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const edge = Math.min(tex.getX(i), 1 - tex.getX(i));
        const k = (0.78 + 0.22 * sst(0, 0.075, edge)) * (0.85 + 0.15 * sst(0.01, 0.32, tex.getY(i)));
        pos.setXYZ(i, pos.getX(i) * k, pos.getY(i), pos.getZ(i) * k);
      }
      hood.computeVertexNormals();
      hd.push(PART(hood, 'hat', 0, 0.121, 0.01, 0, 0, 0, 1, 1.12, 1.03));
      hd.push(PART(sphG(0.126, 20, 7, 0, TAU, 0, 1.14), 'hat', 0, 0.121, 0, 0, 0, 0, 1, 1.14, 1.05));
      for (const side of [-1, 1]) hd.push(PART(sphG(0.041, 8, 7), 'hat', side * 0.084, 0.11, -0.029, 0.13, 0, 0.1 * side, 0.51, 2.2, 1.35));
      break;
    }
    // 二戰鋼盔:美軍 M1 (圓頂、窄帽緣、下巴帶) / 德軍 M35 (帽緣向外張、護耳)
    case 'm1':
    case 'stahl': {
      const flared = sk.head === 'stahl';
      hd.push(PART(sphG(0.119, 20, 9, 0, TAU, 0, Math.PI * 0.51), 'hat', 0, 0.156, 0.006, 0, 0, 0, 1, 0.92, 1.1));
      hd.push(PART(cylG(0.119, 0.137, 0.013, 20), 'hat', 0, 0.153, 0.003, 0, 0, 0, 1, 1, 1.1));
      if (flared) hd.push(PART(new THREE.CylinderGeometry(0.12, 0.144, 0.055, 18, 1, true, -2.19, 4.38), 'hat', 0, 0.126, 0.008, 0, 0, 0, 1, 1, 1.09));
      for (const side of [-1, 1]) hd.push(PART(boxG(0.009, 0.15, 0.016), 'dark', side * 0.075, 0.096, -0.038, 0.38, 0, -side * 0.46));
      break;
    }
    case 'beret': hd.push(PART(cylG(0.1, 0.112, 0.045, 16), 'hat', 0.015, 0.21, 0, 0, 0, 0.2)); hd.push(PART(sphG(0.012, 6, 6), 'hat', 0.02, 0.238, 0)); break;
  }
  G.head = mergeParts(hd);
  if (sk.zkind) jawShape(G.head, head.index.count, lip);
  G.glass = glass.length ? mergeParts(glass) : null;
  G.upper = mergeParts([PART(cylG(0.062, 0.07, 0.28, 14), 'shirt', 0, 0.14, 0), PART(sphG(0.064, 12, 8), 'shirt', 0, 0.28, 0), PART(sphG(0.05, 10, 8), 'shirt', 0, 0.13, -0.022, 0, 0, 0, 1, 1.8, 0.9)].concat(sk.pads ? [PART(boxG(0.07, 0.08, 0.11), 'gear', 0, 0.05, 0)] : []));
  G.fore = mergeParts([PART(cylG(0.05, 0.06, 0.25, 14), 'shirt', 0, 0.125, 0), PART(cylG(0.052, 0.052, 0.04, 14), 'glove', 0, 0.245, 0), PART(boxG(0.075, 0.1, 0.06), 'glove', 0, 0.3, 0), PART(boxG(0.024, 0.055, 0.032), 'glove', 0.038, 0.28, -0.026)]);
  CHAR_GEO[key] = G; return G;
}
const ZEYE_MAT = {}; let ZEYE_GEO = null, ZEYE_TEX = null;
function infectedIris() {
  if (ZEYE_TEX) return ZEYE_TEX;
  const c=makeCanvas(128,64),g=c.getContext('2d');
  g.fillStyle='#64584e';g.fillRect(0,0,128,64);
  const pupil=g.createRadialGradient(96,32,0,96,32,19);
  for(const [at,col] of [[0,'#131316'],[.23,'#201b1a'],[.29,'#968b72'],[.57,'#dfd7be'],[.72,'#524a40'],[1,'#837365']])pupil.addColorStop(at,col);
  g.fillStyle=pupil;g.fillRect(76,12,40,40);
  g.fillStyle='#fff';g.beginPath();g.arc(91,26,2.4,0,TAU);g.fill();
  ZEYE_TEX=canvasTex(c,{srgb:true,repeat:false});
  return ZEYE_TEX;
}
function buildActorModel(team, si) {
  const zsk = SKINS[team] && SKINS[team][si];
  if (GOLD.ready && !(zsk && zsk.zkind)) { const gm = goldActorModel(team, si); if (gm) return gm; }
  const cast = typeof CAST !== 'undefined' ? CAST.get(team, si) : null;
  const G = cast ? {} : charGeometry(team, si), mat = cast ? null : charMat(team, si), root = new THREE.Group(); root.rotation.order = 'YXZ';
  const sk = buildSkeleton(root);
  root.updateMatrixWorld(true);
  const body = new THREE.SkinnedMesh(cast ? cast.body : bodyGeometry(team, si), cast ? cast.skinM : skinMat(team, si));
  body.castShadow = true; body.receiveShadow = true; root.add(body);
  body.bind(new THREE.Skeleton(sk.order));
  const mesh = (geo, parent, m = mat) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; };
  if (!cast && zsk.zkind && !G.faceMat) {
    G.faceMat = mat.clone(); G.faceMat.morphTargets = true;
    G.faceMat.roughness = 0.69; G.faceMat.envMapIntensity = 0.65;
  }
  const hm = cast ? mesh(cast.headGeo, sk.head, cast.headM) : mesh(G.head, sk.head, G.faceMat || mat); if (!cast) { hm.scale.setScalar(1.07); hm.position.y = -0.006; }
  if (G.glass) { const gm = mesh(G.glass, sk.head, GLASSMAT); gm.scale.setScalar(1.07); gm.position.y = -0.006; }
  // 爆裂者橫向增重主要集中在腰腹，保持頭顱和眼距的比例。
  if (!cast && zsk.zkind==='bloater') sk.head.scale.set(.81,1,.8);
  const flash = new THREE.Sprite(flashSpriteMat); flash.scale.set(0.5, 0.5, 0.5); flash.visible = false; sk.arms.add(flash);
  root.userData = { face: zsk.zkind ? hm : null, hips: sk.hips, spine: sk.spine, head: sk.head, arms: sk.arms, legs: sk.legs, armM: sk.armM, body, crouchK: 0, gunKey: null, guns: [], flash, team, muzzle: new V3(), muzzle2: new V3() };
  // 眼睛位置對齊照片眼窩，遠處隨霧色淡出。
  if (!cast && zsk && zsk.zkind) {
    const c = zsk.eye || 0x84776a;
    const em = ZEYE_MAT[c] || (ZEYE_MAT[c] = new THREE.MeshStandardMaterial({
      map:infectedIris(),emissiveMap:infectedIris(),color:new THREE.Color(c).multiplyScalar(.49), emissive:c, emissiveIntensity:zsk.eye ? .29 : .052, roughness:.36
    }));
    if (!ZEYE_GEO) ZEYE_GEO = new THREE.SphereGeometry(0.012, 14, 9);
    const size = zsk.eye ? .73 : .64;
    const wide = zsk.zkind === 'bloater' || zsk.zkind === 'brute';
    for (const sx of [-1, 1]) {
      const e = new THREE.Mesh(ZEYE_GEO, em);
      e.position.set(sx * (wide ? 0.038 : 0.034), 0.141, -0.094);
      e.scale.set(size, size * .59, .34); sk.head.add(e);
    }
  }
  if (zsk && zsk.scale) { if (cast && zsk.zkind === 'bloater') root.scale.set(1.1, 1.02, 1.1); else if (Array.isArray(zsk.scale)) root.scale.set(zsk.scale[0], zsk.scale[1], zsk.scale[2]); else root.scale.setScalar(zsk.scale); }
  scene.add(root);
  return root;
}
// 兩節手臂 IK:肩膀 S → 手 H (骨頭 +Y 沿手臂、-Z 朝手肘內側)
const _wristTarget = new V3(), _e = new V3(), _d = new V3(), _p = new V3(), _ua = new V3(), _fa = new V3(), _an = new V3();
function solveArm(upper, fore, S, H, side) {
  const L1 = ARM_L1, L2 = ARM_L2;
  _d.subVectors(H, S); const d = Math.min(_d.length(), L1 + L2 - 0.005); _d.normalize();
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  _p.set(side * 0.6, -1, 0.35); _p.addScaledVector(_d, -_p.dot(_d)).normalize();
  _e.copy(S).addScaledVector(_d, a).addScaledVector(_p, hh);
  const hn = _wristTarget.copy(S).addScaledVector(_d, d);
  _ua.subVectors(_e, S).normalize(); _fa.subVectors(hn, _e).normalize();
  upper.position.copy(S); fore.position.copy(_e);
  _an.copy(_fa).addScaledVector(_ua, -_fa.dot(_ua)); if (_an.lengthSq() < 0.01) _an.copy(_p).negate();
  orientBone(upper, _ua, _an);
  _an.copy(_ua).negate().addScaledVector(_fa, _ua.dot(_fa)); if (_an.lengthSq() < 0.01) _an.copy(_p).negate();
  orientBone(fore, _fa, _an);
}
function setActorGun(model, id, sil) {
  const u = model.userData, key = id + (sil ? '_s' : '');
  if (u.gunKey === key) return;
  for (const g of u.guns) u.arms.remove(g);
  u.guns = [];
  if (id.startsWith('claw')) { u.gunKey = key; return; } // 手臂由 zmHands 逐格解算
  if (id === 'none') {
    solveArm(u.armM.u1, u.armM.f1, new V3(0.205, 0, 0), new V3(0.26, -0.55, 0.04), 1);
    solveArm(u.armM['u-1'], u.armM['f-1'], new V3(-0.205, 0, 0), new V3(-0.26, -0.55, 0.04), -1);
    u.gunKey = key; return;
  }
  const d = WEAPONS[id], T = GUN_T[id].userData, type = d.type;
  const SR = new V3(0.205, 0, 0), SL = new V3(-0.205, 0, 0);
  let grip, lh, grip2 = null;
  if (d.dual) { grip = new V3(0.13, -0.12, -0.44); grip2 = new V3(-0.13, -0.12, -0.44); lh = grip2.clone().add(new V3(0, -0.04, 0.03)); }
  else if (type === 'pistol') { grip = new V3(0.0, -0.1, -0.48); lh = grip.clone().add(new V3(-0.03, -0.035, 0.02)); }
  else if (type === 'knife' || type === 'grenade' || type === 'c4') { grip = new V3(0.16, -0.32, -0.28); lh = new V3(-0.2, -0.5, -0.08); }
  else { grip = new V3(0.08, -0.16, -0.25); lh = grip.clone().add(v3a(T.lh)); }
  const add = (p, flip) => { const m = worldGunMesh(id, sil); m.position.copy(p); if (flip) m.scale.x = -1; u.arms.add(m); u.guns.push(m); };
  add(grip); if (grip2) add(grip2, true);
  solveArm(u.armM.u1, u.armM.f1, SR, grip.clone().add(new V3(0.015, -0.04, 0.035)), 1);
  solveArm(u.armM['u-1'], u.armM['f-1'], SL, lh, -1);
  u.muzzle.copy(grip).add(v3a(sil && T.silMuzzle ? T.silMuzzle : T.muzzle));
  if (grip2) u.muzzle2.copy(grip2).add(v3a(T.muzzle)); else u.muzzle2.copy(u.muzzle);
  u.flash.position.copy(u.muzzle).add(new V3(0, 0, -0.06));
  u.gunKey = key;
}

// ======================================================================
//  第一人稱武器 (手臂使用玩家角色的貼圖集)
// ======================================================================
const VMPOS = { rifle: [0.19, -0.17, -0.43], smg: [0.18, -0.165, -0.41], sniper: [0.19, -0.175, -0.44], shotgun: [0.19, -0.172, -0.45], mg: [0.2, -0.185, -0.43], pistol: [0.16, -0.16, -0.52], knife: [0.2, -0.17, -0.37], grenade: [0.17, -0.155, -0.36], c4: [0.05, -0.2, -0.4], rpg: [0.16, -0.16, -0.32] };
const VMPOS_ID = { mp5: [0.164, -0.153, -0.379], katana: [0.22, -0.2, -0.3], axe: [0.22, -0.26, -0.34], p90: [0.18, -0.165, -0.48], aug: [0.19, -0.17, -0.5], elites: [0.0, -0.16, -0.5], mac10: [0.17, -0.155, -0.42], tmp: [0.17, -0.155, -0.42] };
function vmHands(id, team, si) {
  const d = WEAPONS[id], T = GUN_T[id].userData, type = d.type, P = [];
  const box = (w, h, dd, x, y, z, rx = 0, ry = 0, rz = 0) => P.push(PART(superEll(w / 2 + 0.002, h / 2 + 0.002, dd / 2 + 0.002, 3.2, 12, 8), 'glove', x, y, z, rx, ry, rz));
  const I4 = new THREE.Matrix4(), dyn = (id === 'katana' || id === 'axe') ? [] : null;
  const arm = (a, e, r1, r2) => {
    if (dyn) { dyn.push({ a: a.clone(), r1, r2 }); return; }   // 雙手近戰:手臂另外做,每格朝肩膀擺
    const dir = new V3().subVectors(e, a), len = dir.length(); dir.normalize();
    const X = new V3().crossVectors(dir, new V3(0, 1, 0)).normalize(), Z = new V3().crossVectors(X, dir).normalize();
    const ring = (t, r, k = 1) => ({ c: a.clone().addScaledVector(dir, t * len), X, Z, hw: r * 1.08, fd: r * k, bd: r * k, e: 2, w: [[0, 1]] });
    P.push({ geo: loft([ring(-0.02, r1 * 0.85), ring(0.0, r1 + 0.003), ring(0.06, r1 + 0.006), ring(0.1, r1 + 0.004)], 16), r: 'glove', m: I4 });
    P.push({ geo: loft([ring(0.05, r1 + 0.007), ring(0.067, r1 + 0.008), ring(0.087, r1 + 0.007)], 18), r: 'gear', m: I4 });
    P.push({ geo: loft([ring(0.085, r1 + 0.002), ring(0.11, r1 + 0.009), ring(0.16, r1 + 0.008), ring(0.19, r1 + 0.012), ring(0.225, r1 + 0.008), ring(0.29, r2 * 1.03), ring(0.35, r2 * 0.96), ring(0.45, r2 * 1.04, 0.92), ring(0.75, r2 * 1.06, 0.95), ring(1.02, r2 * 1.02)], 18), r: 'shirt', m: I4 });
  };
  const rightGrip = (ox = 0) => {
    box(0.03, 0.085, 0.075, ox + 0.024, -0.05, 0.012, -0.35); box(0.05, 0.03, 0.08, ox + 0.012, -0.012, 0.028, -0.35);
    for (let i = 0; i < 4; i++) { const y = -0.033 - i * 0.02; box(0.052, 0.018, 0.022, ox, y, -0.026 + i * 0.006, -0.35); box(0.014, 0.017, 0.03, ox - 0.026, y, -0.01 + i * 0.006, -0.35); }
    box(0.015, 0.016, 0.06, ox - 0.024, 0.006, -0.02, 0, 0.15, 0);
  };
  if (id === 'katana' || id === 'axe') { const z2 = id === 'axe' ? 0.2 : 0.13; box(0.05, 0.054, 0.07, 0.004, -0.004, z2); box(0.014, 0.046, 0.06, -0.026, 0, z2); arm(new V3(-0.006, -0.016, z2 + 0.04), new V3(-0.2, -0.3, 0.42), 0.033, 0.045); }
  if (type === 'knife') { box(0.046, 0.05, 0.085, 0.004, -0.004, 0.005); box(0.014, 0.042, 0.075, -0.024, 0, 0); box(0.016, 0.017, 0.045, -0.012, 0.025, -0.018, 0, 0.3, 0); arm(new V3(0.012, -0.012, 0.05), new V3(0.08, -0.2, 0.38), 0.033, 0.045); }
  else if (type === 'grenade') { box(0.05, 0.055, 0.06, 0.024, -0.03, 0.02); box(0.014, 0.05, 0.05, -0.03, -0.005, 0); box(0.016, 0.017, 0.045, -0.012, 0.03, 0.01, 0, 0.3, 0); arm(new V3(0.03, -0.05, 0.05), new V3(0.1, -0.3, 0.38), 0.034, 0.046); }
  else if (type === 'c4') {
    for (const s of [-1, 1]) { box(0.03, 0.07, 0.09, s * 0.095, 0.03, 0.0); box(0.03, 0.02, 0.08, s * 0.07, -0.005, 0); arm(new V3(s * 0.1, 0.0, 0.04), new V3(s * 0.2, -0.3, 0.38), 0.034, 0.046); }
  } else if (d.dual) {
    rightGrip(0.13); rightGrip(-0.13);
    arm(new V3(0.158, -0.06, 0.055), new V3(0.24, -0.34, 0.4), 0.034, 0.046); arm(new V3(-0.102, -0.06, 0.055), new V3(-0.22, -0.34, 0.4), 0.034, 0.046);
  } else {
    rightGrip(0);
    arm(new V3(0.028, -0.06, 0.055), new V3(0.13, -0.34, 0.4), 0.034, 0.046);
    if (type === 'pistol') {
      box(0.022, 0.075, 0.075, -0.035, -0.06, 0.015, -0.35);
      for (let i = 0; i < 4; i++) box(0.05, 0.018, 0.02, -0.008, -0.05 - i * 0.019, -0.042, -0.35);
      box(0.014, 0.016, 0.06, -0.03, -0.002, -0.035);
      arm(new V3(-0.035, -0.08, 0.05), new V3(-0.17, -0.33, 0.36), 0.033, 0.045);
    } else {
      const L = v3a(T.lh);
      box(0.056, 0.022, 0.09, L.x + 0.003, L.y - 0.03, L.z);
      for (let i = 0; i < 4; i++) box(0.014, 0.04, 0.018, L.x - 0.031, L.y - 0.012, L.z - 0.033 + i * 0.022);
      box(0.014, 0.035, 0.05, L.x + 0.031, L.y - 0.01, L.z + 0.005);
      arm(new V3(L.x - 0.01, L.y - 0.04, L.z + 0.045), new V3(-0.24, -0.36, L.z + 0.42), 0.033, 0.045);
    }
  }
  const mesh = new THREE.Mesh(mergeParts(P), charMat(team, si)); mesh.userData.dyn = dyn; return mesh;
}
// 雙手近戰的手臂:一條沿 +z、長 1 的前臂+袖子,每格從手腕拉到肩膀 (視角空間固定點)
const VM_SHOULDER = [new V3(0.22, -0.44, 0.12), new V3(-0.2, -0.47, 0.1)];
function vmDynArm(r1, r2, team, si) {
  const X = new V3(-1, 0, 0), Z = new V3(0, 1, 0), ring = (t, r) => ({ c: new V3(0, 0, t), X, Z, hw: r * 1.08, fd: r, bd: r, e: 2, w: [[0, 1]] });
  const I4 = new THREE.Matrix4(), P = [
    { geo: loft([ring(-0.012, r1 * 0.85), ring(0.0, r1 + 0.003), ring(0.035, r1 + 0.006), ring(0.06, r1 + 0.004)], 16), r: 'glove', m: I4 },
    { geo: loft([ring(0.05, r1 + 0.002), ring(0.07, r1 + 0.009), ring(0.11, r1 + 0.008), ring(0.45, r2 * 1.04), ring(0.75, r2 * 1.08), ring(1.05, r2 * 1.12)], 18), r: 'shirt', m: I4 }];
  return new THREE.Mesh(mergeParts(P), charMat(team, si));
}
const _vmA = new V3(), _vmB = new V3(), _vmZ = new V3(0, 0, 1);
function vmArmsTick() {
  const u = VM.cur && VM.cur.userData; if (!u || !u.arms) return;
  VM.cur.updateMatrixWorld(true); vmCam.updateMatrixWorld();
  for (const A of u.arms) {
    u.inner.localToWorld(_vmA.copy(A.a)); VM.cur.worldToLocal(_vmA);
    vmCam.localToWorld(_vmB.copy(A.sh)); VM.cur.worldToLocal(_vmB);
    _vmB.sub(_vmA); const len = _vmB.length();
    A.m.position.copy(_vmA); A.m.quaternion.setFromUnitVectors(_vmZ, _vmB.multiplyScalar(1 / len)); A.m.scale.set(1, 1, len);
  }
}
function buildVM(id, team, si) {
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const d = WEAPONS[id], T = GUN_T[id].userData, type = d.type;
  const gun = GUN_T[id].clone(); inner.add(gun);
  let gun2 = null;
  if (d.dual) { gun.position.x = 0.13; gun2 = GUN_T[id].clone(); gun2.position.x = -0.13; gun2.rotation.y = 0.05; inner.add(gun2); gun.rotation.y = -0.05; }
  if (id === 'axe') inner.rotation.set(1.2, 0.2, 0.4);
  else if (d.melee) inner.rotation.set(0.85, 0.42, 0.3);
  else if (type === 'knife') inner.rotation.set(0.3, 0.32, 0.38);
  else if (type === 'pistol' && !d.dual) inner.rotation.set(0.02, -0.05, 0);
  else if (type === 'c4') inner.rotation.set(0.5, 0, 0);
  else if (type !== 'grenade' && !d.dual) inner.rotation.set(0, -0.06, -0.04);
  const hands = vmHands(id, team, si); inner.add(hands);
  const arms = hands.userData.dyn ? hands.userData.dyn.map((A, i) => { const m = vmDynArm(A.r1, A.r2, team, si); g.add(m); return { m, a: A.a, sh: VM_SHOULDER[i] || VM_SHOULDER[0] }; }) : null;
  const mz = v3a(T.muzzle), mzs = T.silMuzzle ? v3a(T.silMuzzle) : mz;
  const mkFlash = () => {
    const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.flash, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    star.scale.setScalar(0.17); star.visible = false; inner.add(star);
    const sideMat = new THREE.MeshBasicMaterial({ map: TEX.flashSide, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide, toneMapped: false });
    const sides = [];
    for (let k = 0; k < 2; k++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.07), sideMat); p.rotation.set(0, Math.PI / 2, k * Math.PI / 2); p.visible = false; inner.add(p); sides.push(p); }
    return { star, sides };
  };
  const f1 = mkFlash(), f2 = d.dual ? mkFlash() : null;
  const sil = gun.children.find(c => c.name === 'sil') || null, pump = gun.children.find(c => c.name === 'pump') || null;
  const base = VMPOS_ID[id] || VMPOS[type];
  g.userData = { base, mz, mzs, eject: T.eject ? v3a(T.eject) : null, casing: T.casing || null, f1, f2, inner, gun, gun2, sil, pump, dual: !!d.dual, alt: 0, arms };
  return g;
}
// [時間, 位移 x y z, 旋轉 x y z]  (視角空間:x 右、y 上、-z 前)
const KNIFE_SLASH_R = [[0, 0, 0, 0, 0, 0, 0], [0.09, 0.06, 0.17, 0.02, 0.55, -0.3, 0.85], [0.15, -0.06, 0.2, -0.2, 0.15, 0.45, -0.25], [0.22, -0.26, 0.0, -0.14, -0.2, 0.95, -0.85], [0.3, -0.3, -0.08, -0.08, -0.25, 1.05, -0.95], [0.44, 0, 0, 0, 0, 0, 0]];
const KNIFE_SLASH_L = [[0, 0, 0, 0, 0, 0, 0], [0.09, -0.2, 0.15, 0.02, 0.5, 0.5, -0.7], [0.15, -0.04, 0.19, -0.2, 0.15, -0.2, 0.25], [0.22, 0.12, 0.0, -0.13, -0.15, -0.75, 0.75], [0.3, 0.16, -0.08, -0.07, -0.2, -0.85, 0.85], [0.44, 0, 0, 0, 0, 0, 0]];
const KNIFE_STAB = [[0, 0, 0, 0, 0, 0, 0], [0.24, 0.06, 0.02, 0.16, -0.75, 0.05, 0.1], [0.34, -0.1, 0.1, -0.34, -1.1, 0.22, 0.0], [0.5, -0.1, 0.09, -0.31, -1.1, 0.22, 0.45], [0.64, -0.05, 0.05, -0.18, -0.7, 0.12, 0.25], [0.95, 0, 0, 0, 0, 0, 0]];
// 近戰重武器:直劈 (高舉過頭 → 往下劈)
const MELEE_CHOP = [[0, 0, 0, 0, 0, 0, 0], [0.2, 0.0, 0.15, 0.08, 1.05, 0.1, 0.15], [0.33, -0.04, -0.1, -0.12, -0.95, 0.02, 0.05], [0.58, -0.04, -0.1, -0.12, -1.0, 0.02, 0.05], [0.9, 0, 0, 0, 0, 0, 0]];
// 武士刀 (雙手持刀):左鍵「橫劈」輪流右→左、左→右水平斬;右鍵「直砍」高舉過頭 (上段) 再垂直劈下
// [時間, 位移 x y z, 旋轉 x y z]:先蓄勢、再爆發揮過、刀停住 (收刀),最後回到中段架勢;關鍵姿勢依刀尖在畫面上的位置反推,刀尖走一條水平 / 垂直線
const AXE_A = [[0, 0, 0, 0, 0, 0, 0], [0.19, 0.1, 0.17, 0.01, -0.27, -0.08, -0.87], [0.25, 0.1, 0.17, 0.01, -0.27, -0.13, -0.87], [0.3, -0.15, -0.03, -0.12, -0.16, 0.32, 0.59], [0.35, -0.44, -0.03, -0.04, -0.29, 0.2, 0.84], [0.5, -0.44, -0.03, -0.04, -0.29, 0.25, 0.84], [0.8, 0, 0, 0, 0, 0, 0]];
const AXE_B = [[0, 0, 0, 0, 0, 0, 0], [0.19, -0.45, 0.13, 0, -0.02, -0.01, 0.67], [0.25, -0.45, 0.13, 0, -0.02, 0.04, 0.67], [0.3, -0.24, -0.03, -0.14, 0.29, -2.08, 0.91], [0.35, 0.09, -0.04, -0.06, 0.19, -2.21, 1.07], [0.5, 0.09, -0.04, -0.06, 0.19, -2.26, 1.07], [0.8, 0, 0, 0, 0, 0, 0]];
const AXE_V = [[0, 0, 0, 0, 0, 0, 0], [0.3, -0.09, 0.4, 0.07, -0.11, -0.09, 0.02], [0.4, -0.09, 0.4, 0.07, -0.11, -0.09, 0.02], [0.45, -0.15, 0.15, -0.19, -0.6, -0.23, 0.01], [0.5, -0.17, -0.12, -0.13, -0.91, -0.4, 0.07], [0.78, -0.17, -0.12, -0.13, -0.91, -0.4, 0.07], [1.08, 0, 0, 0, 0, 0, 0]];
const VM_KAT = [], VM_AXE = [];
const KATANA_A = [[0, 0, 0, 0, 0, 0, 0], [0.11, 0.12, 0.05, -0.11, -0.52, -0.28, -1.74], [0.15, 0.12, 0.05, -0.11, -0.52, -0.33, -1.74], [0.2, -0.2, -0.03, -0.23, -0.62, 1.11, -1.46], [0.25, -0.45, -0.02, -0.13, -0.53, 2.11, -1.8], [0.36, -0.45, -0.02, -0.13, -0.53, 2.16, -1.8], [0.66, 0, 0, 0, 0, 0, 0]];
const KATANA_B = [[0, 0, 0, 0, 0, 0, 0], [0.11, -0.45, -0.01, -0.11, 0.14, 0.25, 0.94], [0.15, -0.45, -0.01, -0.11, 0.14, 0.3, 0.94], [0.2, -0.14, -0.06, -0.23, -0.01, -1.26, 1.08], [0.25, 0.12, -0.01, -0.14, 0.05, -2.03, 1.02], [0.36, 0.12, -0.01, -0.14, 0.05, -2.08, 1.02], [0.66, 0, 0, 0, 0, 0, 0]];
const KATANA_V = [[0, 0, 0, 0, 0, 0, 0], [0.2, -0.11, 0.27, -0.03, 0.15, -0.21, -0.33], [0.27, -0.11, 0.27, -0.03, 0.15, -0.21, -0.33], [0.31, -0.13, 0.1, -0.21, -0.31, -0.29, -0.29], [0.35, -0.13, -0.11, -0.17, -0.71, -0.4, -0.1], [0.6, -0.13, -0.11, -0.17, -0.71, -0.4, -0.1], [0.92, 0, 0, 0, 0, 0, 0]];
const _knP = [0, 0, 0, 0, 0, 0];
// 揮刀殘光:記錄刀身 (中段 → 刀尖) 在視角空間的軌跡,畫成漸淡的光帶
const VMTR = { mesh: null, pts: [], N: 40, life: 0.1, a: new V3(), b: new V3() };
function vmTrailTick(dt) {
  if (!VMTR.mesh) {
    const g = new THREE.BufferGeometry(), N = VMTR.N;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const idx = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
    VMTR.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    VMTR.mesh.frustumCulled = false; VMTR.mesh.renderOrder = 5; vmScene.add(VMTR.mesh);
  }
  const t = game.time, P = VMTR.pts, k = VM.kn, u = VM.cur && VM.cur.userData, d = WEAPONS[VM.curId];
  while (P.length && t - P[0].t > VMTR.life) P.shift();
  if (k && k.hv && u && u.gun && d && d.melee && VM.cur.visible) {
    VM.root.updateMatrixWorld(true);
    const L = VM.curId === 'katana' ? [-0.8, -0.93] : [-0.4, -0.52];
    const a = u.gun.localToWorld(VMTR.a.set(0, 0, L[0])), b = u.gun.localToWorld(VMTR.b.set(0, 0, L[1]));
    const last = P[P.length - 1];
    if (last) {   // 一格內移動太多就補幾個中間點,光帶才會是圓滑的弧
      const n = Math.min(4, Math.floor(last.b.distanceTo(b) / 0.05));
      for (let i = 1; i <= n; i++) { const f = i / (n + 1); P.push({ a: last.a.clone().lerp(a, f), b: last.b.clone().lerp(b, f), t: last.t + (t - last.t) * f, s: last.s }); }
    }
    const sp = last ? last.b.distanceTo(b) / Math.max(dt, 1e-3) : 0;
    P.push({ a: a.clone(), b: b.clone(), t, s: clamp((sp - 2.5) / 6, 0, 1) });
    while (P.length > VMTR.N) P.shift();
  }
  const g = VMTR.mesh.geometry, pos = g.attributes.position.array, col = g.attributes.color.array, n = P.length;
  VMTR.mesh.visible = n > 1;
  for (let i = 0; i < VMTR.N; i++) {
    const p = P[Math.min(i, n - 1)] || null, o = i * 6;
    if (!p || i >= n) { for (let j = 0; j < 6; j++) { pos[o + j] = n ? pos[(n - 1) * 6 + j] : 0; col[o + j] = 0; } continue; }
    const age = 1 - (t - p.t) / VMTR.life, f = Math.max(0, age) * (i / Math.max(1, n - 1)) * p.s;
    pos[o] = p.a.x; pos[o + 1] = p.a.y; pos[o + 2] = p.a.z; pos[o + 3] = p.b.x; pos[o + 4] = p.b.y; pos[o + 5] = p.b.z;
    col[o] = 0; col[o + 1] = 0; col[o + 2] = 0;                                         // 內緣淡出
    col[o + 3] = 0.6 * f; col[o + 4] = 0.66 * f; col[o + 5] = 0.75 * f;               // 刀尖側亮
  }
  g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
}
const VM = {
  root: new THREE.Group(), models: {}, cur: null, curId: null, kick: 0, bob: 0, swayX: 0, swayY: 0, drawT: 1, flashT: 0, swing: 0, throwT: 0, silT: 0, pumpT: 0, shellT: 0, casings: [], casGeo: null,
  build(team, si) {
    for (const k in this.models) this.root.remove(this.models[k]);
    this.models = {};
    for (const id of Object.keys(WEAPONS)) { const m = buildVM(id, team, si); m.visible = false; this.root.add(m); this.models[id] = m; }
    // 有原版 v_ 模型就替換
    if (GOLD.ready) for (const id of Object.keys(WEAPONS)) { const M = GOLD.vmodel(id); if (!M) continue; this.root.remove(this.models[id]); const g = buildGoldVM(id, M); g.visible = false; this.root.add(g); this.models[id] = g; }
    if (!this.root.parent) vmScene.add(this.root);
    this.root.scale.setScalar(0.75);
    if (!this.casGeo) {
      this.casGeo = { rifle: new THREE.CylinderGeometry(0.0058, 0.0058, 0.042, 8), pistol: new THREE.CylinderGeometry(0.0052, 0.0052, 0.021, 8), big: new THREE.CylinderGeometry(0.0078, 0.0072, 0.062, 8), shell: new THREE.CylinderGeometry(0.0095, 0.0095, 0.055, 10) };
      for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(this.casGeo.rifle, GM.brass); m.visible = false; vmScene.add(m); this.casings.push({ m, v: new V3(), w: new V3(), life: 0 }); }
    }
  },
  // ---- 小刀關鍵影格動作 (加在視角模型的位置 / 旋轉上) ----
  kn: null,
  knifeStart(stab, dir, hv) { this.kn = { stab, dir, t: 0, slow: 0, hv: !!hv, kat: this.curId === 'katana', axe: this.curId === 'axe' }; },
  knifeImpact(stab, wall) { if (this.kn) this.kn.slow = wall ? 0.12 : stab ? 0.11 : 0.07; },
  knifePose(out) {
    const k = this.kn; out.fill(0); if (!k) return out;
    const T2 = k.kat ? VM_KAT : k.axe ? VM_AXE : null, kat = !!T2, K = T2 ? (k.stab ? T2[2] : k.dir > 0 ? T2[0] : T2[1]) : k.stab ? (k.hv ? MELEE_CHOP : KNIFE_STAB) : k.dir > 0 ? KNIFE_SLASH_R : KNIFE_SLASH_L, end = K[K.length - 1][0], tt = k.hv && !k.stab && !kat ? k.t / 1.25 : k.t, am = k.hv && !k.stab && !kat ? 1.25 : 1;
    if (tt >= end) { this.kn = null; return out; }
    let i = 0; while (i < K.length - 2 && tt > K[i + 1][0]) i++;
    // 雙手武器:蓄勢 → 劈過中段是一口氣加速 (不在中途減速),過了中段才收力
    const A = K[i], B = K[i + 1], u = clamp((tt - A[0]) / (B[0] - A[0]), 0, 1), f = kat && i === 2 ? u * u : kat && i === 3 ? 1 - (1 - u) * (1 - u) : sst(0, 1, u);
    for (let j = 0; j < 6; j++) out[j] = (A[j + 1] + (B[j + 1] - A[j + 1]) * f) * am;
    return out;
  },
  set(id) { this.kn = null; for (const k in this.models) this.models[k].visible = false; this.cur = this.models[id] || null; this.curId = id; if (this.cur) this.cur.visible = true; this.drawT = 0; if (this.gold) GVM.play(this.cur.userData, 'draw'); },
  get gold() { return !!(this.cur && this.cur.userData.gold); },
  anim(act, loop, dur) { if (this.gold) GVM.play(this.cur.userData, act, loop, dur); },
  setSil(on) { const u = this.cur && this.cur.userData; if (u && u.gold) { u.silOn = on; return; } if (u && u.sil) u.sil.visible = on; },
  flash() {
    const u = this.cur && this.cur.userData; if (!u) return;
    if (u.gold) {
      u.alt = player.alt; const w = curW(player);
      u.curFlash = WEAPONS[u.id].silencer && u.silOn ? null : u.star;
      GVM.play(u, w && w.clip === 0 && WEAPONS[u.id].type === 'pistol' ? 'shootEmpty' : 'shoot');
      this.flashT = 0.045; return;
    }
    const f = u.dual && u.alt ? u.f2 : u.f1, gx = u.dual ? (u.alt ? -0.13 : 0.13) : 0;
    const mz = (u.sil && u.sil.visible) ? u.mzs : u.mz;
    for (const F of [u.f1, u.f2]) if (F) { F.star.visible = false; F.sides.forEach(s => s.visible = false); }
    u.curFlash = (u.sil && u.sil.visible) ? null : f;
    if (u.curFlash) {
      f.star.position.set(mz.x + gx, mz.y, mz.z - 0.03); f.star.material.rotation = Math.random() * TAU; f.star.scale.setScalar(rand(0.13, 0.22));
      for (const s of f.sides) { s.position.set(mz.x + gx, mz.y, mz.z - 0.1); s.scale.set(rand(0.7, 1.3), rand(0.8, 1.2), 1); }
    }
    this.flashT = 0.045;
  },
  eject() {
    const m = this.cur; if (!m || !m.userData.casing || !m.userData.eject) return;
    const u = m.userData, c = this.casings.find(k => k.life <= 0) || this.casings[0];
    c.m.geometry = this.casGeo[u.casing]; c.m.material = u.casing === 'shell' ? GM.shell : GM.brass;
    this.root.updateMatrixWorld(true);
    const e = u.eject.clone(); if (u.dual) e.x += u.alt ? -0.13 : 0.13;
    c.m.position.copy(e).applyMatrix4(u.inner.matrixWorld);
    c.v.set(rand(0.9, 1.5) * (u.dual && u.alt ? -1 : 1), rand(0.8, 1.3), rand(-0.1, 0.25)); c.w.set(rand(-25, 25), rand(-25, 25), rand(-25, 25));
    c.m.rotation.set(0, 0, Math.PI / 2); c.m.scale.setScalar(0.75); c.life = 0.8; c.m.visible = true;
  },
  updateCasings(dt) {
    for (const c of this.casings) {
      if (c.life <= 0) continue;
      c.life -= dt; c.v.y -= 6 * dt; c.m.position.addScaledVector(c.v, dt);
      c.m.rotation.x += c.w.x * dt; c.m.rotation.y += c.w.y * dt; c.m.rotation.z += c.w.z * dt;
      if (c.life <= 0) c.m.visible = false;
    }
  },
};
VM_KAT.push(KATANA_A, KATANA_B, KATANA_V); VM_AXE.push(AXE_A, AXE_B, AXE_V);
