// ======================================================================
//  平滑蒙皮人體:放樣 (loft) 出連續的軀幹、四肢,綁到骨架上一起變形
//  模型座標:腳底 y=0、正面朝 -Z、右手在 +X
// ======================================================================
const BONE = { hips: 0, thighL: 1, kneeL: 2, thighR: 3, kneeR: 4, spine: 5, head: 6, arms: 7, upperL: 8, foreL: 9, upperR: 10, foreR: 11, ankleL: 12, ankleR: 13 };
const ARM_L1 = 0.28, ARM_L2 = 0.29, SHOULDER = new V3(0.205, 1.42, 0);
const _bx = new V3(), _by = new V3(), _bz = new V3(), _bm = new THREE.Matrix4();
// 骨頭方向:+Y 沿骨頭,-Z 朝關節彎曲的內側 (ant)
function orientBone(bone, dir, ant) {
  _by.copy(dir).normalize();
  _bz.copy(ant).addScaledVector(_by, -ant.dot(_by));
  if (_bz.lengthSq() < 1e-6) { _bz.set(0, 0, -1).addScaledVector(_by, _by.z); if (_bz.lengthSq() < 1e-6) _bz.set(0, 1, 0).addScaledVector(_by, -_by.y); }
  _bz.normalize().negate();
  _bx.crossVectors(_by, _bz);
  _bm.makeBasis(_bx, _by, _bz); bone.quaternion.setFromRotationMatrix(_bm);
}
const armRestDir = s => new V3(s * 0.26, -1, 0.02).normalize();
// 超橢圓剖面上的點 (θ=0 朝正面)
const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), 2 / e);
// 放樣:rings = [{ c, X, Z(朝後), hw, fd, bd, e, w:[[骨,權重]...] }]
function loft(rings, seg, opt = {}) {
  const nR = rings.length, cols = seg + 1, pos = [], uv = [], si = [], sw = [], idx = [];
  let L = 0; const acc = [0];
  for (let i = 1; i < nR; i++) { L += rings[i].c.distanceTo(rings[i - 1].c); acc.push(L); }
  let C = 0; { const r = rings[nR >> 1]; C = Math.PI * (r.hw * 2 + (r.fd + r.bd)) * 0.5 * 1.05; }
  const sc = Math.max(C, L, 1e-4), uS = C / sc, vS = L / sc;
  const F = new V3(), P = new V3();
  const pushW = w => { const a = [0, 0, 0, 0], b = [0, 0, 0, 0]; w.forEach(([k, v], j) => { a[j] = k; b[j] = v; }); si.push(...a); sw.push(...b); };
  for (let i = 0; i < nR; i++) {
    const r = rings[i], e = r.e || 2;
    for (let j = 0; j < cols; j++) {
      const t = j / seg * TAU, s = Math.sin(t), c = Math.cos(t);
      F.copy(r.Z).multiplyScalar(-1);
      P.copy(r.c).addScaledVector(r.X, spow(s, e) * r.hw).addScaledVector(F, spow(c, e) * (c > 0 ? r.fd : r.bd));
      pos.push(P.x, P.y, P.z); uv.push(j / seg * uS, 1 - acc[i] / sc); pushW(r.w);
    }
  }
  for (let i = 0; i < nR - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const cap = (i, bulge, end) => {
    const r = rings[i], o = pos.length / 3, dir = new V3().subVectors(rings[end ? i : i + 1].c, rings[end ? i - 1 : i].c).normalize();
    const cc = r.c.clone().addScaledVector(dir, end ? bulge : -bulge);
    pos.push(cc.x, cc.y, cc.z); uv.push(uS * 0.5, 1 - acc[i] / sc); pushW(r.w);
    for (let j = 0; j < seg; j++) { const a = i * cols + j; if (end) idx.push(a, a + 1, o); else idx.push(a + 1, a, o); }
  };
  if (opt.capStart != null) cap(0, opt.capStart, false);
  if (opt.capEnd != null) cap(nR - 1, opt.capEnd, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx); g.computeVertexNormals();
  // 讓法線朝外 (檢查中段一個點)
  const N = g.attributes.normal, mi = (nR >> 1) * cols + (seg >> 2), Pm = new V3().fromBufferAttribute(g.attributes.position, mi), Nm = new V3().fromBufferAttribute(N, mi);
  if (Nm.dot(Pm.sub(rings[nR >> 1].c)) < 0) { const I = g.index.array; for (let k = 0; k < I.length; k += 3) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; } g.computeVertexNormals(); }
  // 接縫 (u=0 與 u=1) 法線平均
  for (let i = 0; i < nR; i++) { const a = i * cols, b = a + seg; const x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
// 圓角方塊 (超橢球)
function superEll(hx, hy, hz, p = 5, ws = 14, hs = 10) {
  const g = new THREE.SphereGeometry(1, ws, hs), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) P.setXYZ(i, spow(P.getX(i), p) * hx, spow(P.getY(i), p) * hy, spow(P.getZ(i), p) * hz);
  g.computeVertexNormals(); return g;
}
const _rq = new THREE.Quaternion(), _re = new THREE.Euler(), _rm = new THREE.Matrix4();
// 剛體零件:整塊綁在單一骨頭上
function rigid(geo, bone, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const g = geo.index ? geo : geo.clone();
  if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); }
  _rm.compose(new V3(x, y, z), _rq.setFromEuler(_re.set(rx, ry, rz)), new V3(sx, sy, sz)); g.applyMatrix4(_rm);
  const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { si[i * 4] = bone; sw[i * 4] = 1; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return g;
}
// 合併蒙皮零件並把 UV 對應到貼圖集區塊
function mergeSkin(parts) {
  let nv = 0, ni = 0;
  for (const [g] of parts) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), idx = new Uint32Array(ni);
  let o = 0, oi = 0;
  for (const [g, r] of parts) {
    const c = g.attributes.position.count, U = g.attributes.uv;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    si.set(g.attributes.skinIndex.array, o * 4); sw.set(g.attributes.skinWeight.array, o * 4);
    const [x, y, w, h] = ATL[r || 'dark'], pad = 6, u0 = (x + pad) / ATL_S, u1 = (x + w - pad) / ATL_S, v0 = 1 - (y + h - pad) / ATL_S, v1 = 1 - (y + pad) / ATL_S;
    for (let i = 0; i < c; i++) { const u = U ? clamp(U.getX(i), 0, 1) : 0.5, v = U ? clamp(U.getY(i), 0, 1) : 0.5; uv[(o + i) * 2] = u0 + u * (u1 - u0); uv[(o + i) * 2 + 1] = v0 + v * (v1 - v0); }
    const I = g.index.array; for (let k = 0; k < I.length; k++) idx[oi + k] = I[k] + o;
    o += c; oi += I.length;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere(); geo.boundingSphere.radius += 0.6;
  return geo;
}
// 依高度在兩根骨頭間平滑混合
const blendW = (b0, b1, t) => { const k = sst(0, 1, t); return k <= 0.001 ? [[b0, 1]] : k >= 0.999 ? [[b1, 1]] : [[b0, 1 - k], [b1, k]]; };
const AX = new V3(1, 0, 0), AZ = new V3(0, 0, 1);
// 軀幹類放樣 (沿 +Y);rows = [y, 半寬, 前深, 後深, z 位移]
function vLoft(rows, x, wFn, e, seg, opt = {}, grow = 0) {
  return loft(rows.map(([y, hw, fd, bd, dz = 0]) => ({ c: new V3(x, y, dz), X: AX, Z: AZ, hw: hw + grow, fd: fd + grow, bd: bd + grow, e, w: wFn(y) })), seg, opt);
}
const BODY_GEO = {};
function bodyGeometry(team, si) {
  const key = team + si; if (BODY_GEO[key]) return BODY_GEO[key];
  const sk = SKINS[team][si], faceOpen = sk.face === 'skin' || sk.face === 'beard' || sk.face === 'zombie', P = [], B = BONE;
  const add = (g, r) => P.push([g, r]);
  // ---- 骨盆 (褲子) ----
  const pelvisW = y => blendW(B.hips, B.spine, (y - 0.94) / 0.1);
  add(vLoft([[0.79, 0.07, 0.05, 0.06, 0.01], [0.82, 0.135, 0.085, 0.1, 0.005], [0.87, 0.168, 0.098, 0.122], [0.92, 0.176, 0.1, 0.126], [0.97, 0.168, 0.1, 0.11], [1.01, 0.16, 0.1, 0.1]], 0, pelvisW, 2.3, 28, { capStart: 0.02 }), 'pants');
  add(vLoft([[0.965, 0.17, 0.104, 0.112], [0.975, 0.176, 0.11, 0.118], [1.02, 0.168, 0.108, 0.108], [1.03, 0.162, 0.102, 0.102]], 0, pelvisW, 2.3, 28), 'dark'); // 腰帶
  add(rigid(superEll(0.032, 0.024, 0.01, 5), B.hips, 0, 0.997, -0.112), 'gear'); // 扣環
  // ---- 胸腔 (上衣) 與肩膀斜方肌 ----
  const chestW = y => y < 1.5 ? blendW(B.hips, B.spine, (y - 0.94) / 0.1) : blendW(B.spine, B.head, (y - 1.5) / 0.1);
  const chest = [[1.0, 0.161, 0.1, 0.099], [1.08, 0.152, 0.101, 0.093], [1.18, 0.162, 0.112, 0.099], [1.27, 0.177, 0.122, 0.106], [1.35, 0.19, 0.12, 0.108], [1.41, 0.198, 0.104, 0.102, 0.004],
    [1.455, 0.182, 0.084, 0.09, 0.008], [1.49, 0.135, 0.068, 0.08, 0.01], [1.515, 0.085, 0.058, 0.066, 0.01], [1.535, 0.066, 0.054, 0.06, 0.01]];
  if (sk.zkind) {
    for (const row of chest) {
      const belly = Math.exp(-(((row[0] - 1.17) / 0.18) ** 2));
      if (sk.zkind === 'bloater') { row[1] += 0.045 * belly; row[2] += 0.124 * belly; }
      else if (sk.zkind === 'brute') { row[1] *= 1.19; row[2] *= 1.27; row[3] *= 1.24; }
      else { row[1] *= 1 - 0.084 * belly; row[2] *= 1 - 0.12 * belly; }
    }
  }
  add(vLoft(chest, 0, chestW, 2.4, 32), 'shirt');
  if (sk.zkind && sk.noVest) {
    // 腰際堆褶與軀幹共用蒙皮。
    const waist = chest[0];
    add(vLoft([[1.0, waist[1] + 0.014, waist[2] + 0.01, 0.113], [1.024, waist[1] + 0.019, waist[2] + 0.018, 0.12], [1.058, waist[1], waist[2], 0.10]], 0, chestW, 2.4, 22), 'shirt');
  }
  // 脖子
  add(vLoft([[1.53, 0.064, 0.054, 0.06, 0.01], [1.57, 0.056, 0.05, 0.056, 0.012], [1.61, 0.054, 0.048, 0.054, 0.012], [1.645, 0.05, 0.04, 0.05, 0.014]], 0, chestW, 2, 18), faceOpen ? 'skin' : 'hat');
  add(vLoft([[1.505, 0.09, 0.064, 0.072, 0.01], [1.52, 0.082, 0.064, 0.072, 0.01], [1.55, 0.072, 0.058, 0.066, 0.01], [1.56, 0.064, 0.054, 0.06, 0.01]], 0, chestW, 2.2, 20), 'shirt'); // 領口
  // ---- 背心 (板甲) ----
  if (!sk.noVest) {
    const vr = chest.filter(r => r[0] >= 1.06 && r[0] <= 1.42), g = 0.03;
    const rows = [[vr[0][0] - 0.005, ...vr[0].slice(1)], ...vr.map(r => [r[0], r[1] + g * 0.7, r[2] + g, r[3] + g, r[4] || 0]), [vr[vr.length - 1][0] + 0.012, ...vr[vr.length - 1].slice(1)]];
    rows[1][0] += 0.006; rows[rows.length - 2][0] -= 0.006;
    add(vLoft(rows, 0, () => [[B.spine, 1]], 3, 32), 'vest');
    for (const s of [-1, 1]) { // 肩帶
      add(rigid(superEll(0.04, 0.012, 0.11, 4), B.spine, s * 0.12, 1.462, 0.0, -0.05, 0, s * 0.38), 'vest');
      add(rigid(superEll(0.035, 0.05, 0.016, 4), B.spine, s * 0.105, 1.39, -0.13, 0.25, 0, 0), 'vest');
    }
    for (const x of [-0.105, 0, 0.105]) add(rigid(superEll(0.042, 0.055, 0.026, 5), B.spine, x, 1.17, -0.158, 0.06), 'gear');
    for (const x of [-0.072, 0.072]) add(rigid(superEll(0.034, 0.048, 0.022, 5), B.spine, x, 1.33, -0.172, 0.08), 'gear');
    add(rigid(superEll(0.06, 0.022, 0.012, 5), B.spine, 0, 1.4, -0.152, 0.25), 'gear');
    for (const s of [-1, 1]) add(rigid(superEll(0.03, 0.05, 0.05, 5), B.spine, s * 0.188, 1.14, 0.0), 'gear'); // 側邊袋
    for (const x of [-0.105, 0, 0.105]) add(rigid(superEll(0.03, 0.022, 0.014, 4), B.spine, x, 1.232, -0.16, 0.06), 'dark');   // 彈匣露出袋口
    // 無線電 (左肩) + 天線
    add(rigid(superEll(0.03, 0.055, 0.022, 5), B.spine, -0.15, 1.3, 0.12), 'dark');
    add(rigid(new THREE.CylinderGeometry(0.0035, 0.005, 0.3, 6), B.spine, -0.16, 1.5, 0.13, 0.12, 0, 0.1), 'dark');
    add(rigid(superEll(0.016, 0.03, 0.012, 4), B.spine, -0.11, 1.41, -0.135, 0.2), 'dark');   // 肩上的對講機手咪
    add(rigid(superEll(0.05, 0.05, 0.035, 4), B.spine, 0.14, 0.97, 0.1), 'gear');            // 腰後雜物袋
  }
  if (sk.ww2) {
    // 二戰:子彈帶上一排彈藥袋、水壺、(德軍) 麵包袋與防毒面具罐
    for (const x of [-0.13, -0.075, 0.075, 0.13]) add(rigid(superEll(0.026, 0.032, 0.02, 4), B.hips, x, 0.985, -0.112), 'gear');
    add(rigid(superEll(0.04, 0.06, 0.032, 3), B.hips, 0.16, 0.92, 0.07), 'dark');
    if (team === 'T') { add(rigid(superEll(0.07, 0.06, 0.035, 4), B.hips, -0.12, 0.9, 0.11), 'gear'); add(rigid(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 14), B.spine, 0.03, 1.02, 0.15), 'dark'); }
    else add(rigid(superEll(0.06, 0.07, 0.03, 5), B.spine, 0, 1.16, 0.135), 'gear');
  }
  if (sk.pack && !sk.ww2) {
    for (const side of [-1, 1]) {
      add(rigid(superEll(0.017, 0.155, 0.012, 4, 8, 6), B.spine, side * 0.088, 1.254, 0.245), 'vest');
      add(rigid(superEll(0.024, 0.018, 0.009, 4, 8, 6), B.spine, side * 0.088, 1.28, 0.259), 'dark');
    }
    add(rigid(superEll(0.111, 0.059, 0.023, 4, 12, 8), B.spine, 0, 1.34, 0.238, -0.14), 'vest');
    for (let j = 0; j < 3; j++) add(rigid(superEll(0.11, 0.009, 0.006, 4, 8, 6), B.spine, 0, 1.146 + j * 0.042, 0.252), 'vest');
  }
  if (sk.pack) add(rigid(superEll(0.13, 0.16, 0.06, 6), B.spine, 0, 1.25, 0.19), 'gear'), add(rigid(superEll(0.11, 0.04, 0.05, 6), B.spine, 0, 1.11, 0.19), 'gear');
  if (sk.fur) add(vLoft([[1.47, 0.16, 0.09, 0.1, 0.01], [1.5, 0.14, 0.085, 0.1, 0.012], [1.53, 0.1, 0.075, 0.085, 0.012], [1.545, 0.07, 0.06, 0.07, 0.012]], 0, chestW, 2.2, 24, {}, 0.012), 'hat');
  // ---- 腿 ----
  for (const s of [-1, 1]) {
    const th = s < 0 ? B.thighL : B.thighR, kn = s < 0 ? B.kneeL : B.kneeR, x = s * 0.1;
    const legW = y => y > 0.84 ? blendW(th, B.hips, (y - 0.84) / 0.1) : blendW(kn, th, (y - 0.42) / 0.07);
    add(vLoft([[0.94, 0.09, 0.09, 0.095], [0.87, 0.1, 0.1, 0.108], [0.77, 0.094, 0.094, 0.1, 0.004], [0.65, 0.084, 0.085, 0.088], [0.54, 0.073, 0.077, 0.072], [0.47, 0.067, 0.074, 0.064, -0.004],
      [0.41, 0.064, 0.068, 0.07], [0.33, 0.066, 0.06, 0.08, 0.004], [0.25, 0.06, 0.056, 0.067], [0.17, 0.053, 0.053, 0.056]], x, legW, 2.1, 22), 'pants');
    // 大腿側袋 (右) / 槍套 (左)
    if (s > 0) add(rigid(superEll(0.024, 0.075, 0.06, 5), th, x + 0.098, 0.68, 0.0), 'pants');
    else if (!sk.noVest) add(rigid(superEll(0.03, 0.08, 0.05, 5), th, x - 0.1, 0.7, 0.0), 'dark');
    if (sk.pads) add(rigid(superEll(0.062, 0.065, 0.03, 4), kn, x, 0.46, -0.07), 'gear');
    const ankle = s < 0 ? B.ankleL : B.ankleR;
    // 靴子:靴筒 + 腳掌 + 鞋底
    add(vLoft([[0.215, 0.058, 0.057, 0.06], [0.2, 0.064, 0.063, 0.066], [0.13, 0.062, 0.062, 0.066], [0.075, 0.06, 0.07, 0.064, -0.01], [0.04, 0.058, 0.075, 0.066, -0.012]], x, y => blendW(ankle, kn, (y - 0.075) / 0.1), 2.2, 18), 'boots');
    add(rigid(superEll(0.054, 0.045, 0.14, 3.2, 16, 10), ankle, x, 0.06, -0.065), 'boots');
    add(rigid(superEll(0.058, 0.016, 0.148, 4, 16, 8), ankle, x, 0.016, -0.065), 'dark');
  }
  // ---- 手臂 (上臂 + 前臂一整條,手肘平滑彎曲) ----
  for (const s of [-1, 1]) {
    const up = s < 0 ? B.upperL : B.upperR, fo = s < 0 ? B.foreL : B.foreR;
    const S = SHOULDER.clone(); S.x *= s;
    const d = armRestDir(s), Z = AZ.clone().addScaledVector(d, -AZ.dot(d)).normalize(), X = new V3().crossVectors(d, Z);
    const aw = t => t < 0.03 ? blendW(B.arms, up, (t + 0.05) / 0.08) : blendW(up, fo, (t - 0.245) / 0.07);
    const ring = (t, hw, fd, bd, e = 2) => ({ c: S.clone().addScaledVector(d, t), X, Z, hw, fd, bd, e, w: aw(t) });
    add(loft([ring(-0.06, 0.03, 0.03, 0.03), ring(-0.035, 0.06, 0.06, 0.062), ring(0.0, 0.074, 0.07, 0.072), ring(0.05, 0.076, 0.07, 0.07), ring(0.12, 0.064, 0.064, 0.066),
      ring(0.2, 0.058, 0.058, 0.06), ring(0.26, 0.051, 0.05, 0.056), ring(0.3, 0.053, 0.054, 0.052), ring(0.37, 0.051, 0.05, 0.048), ring(0.44, 0.043, 0.04, 0.04), ring(0.475, 0.04, 0.037, 0.037)], 20, { capStart: 0.01 }), 'shirt');
    // 袖口摺痕
    add(loft([ring(0.395, 0.05, 0.048, 0.047), ring(0.414, 0.054, 0.052, 0.054), ring(0.428, 0.046, 0.044, 0.045), ring(0.443, 0.049, 0.046, 0.047), ring(0.46, 0.042, 0.04, 0.04)], 16), 'shirt');
    // 手套袖口 + 手
    add(loft([ring(0.455, 0.037, 0.034, 0.034), ring(0.47, 0.037, 0.034, 0.034), ring(0.51, 0.026, 0.032, 0.032), ring(0.549, 0.017, 0.036, 0.036)], 16), 'glove');
    if (sk.zkind) add(loft([ring(0.439, 0.046, 0.041, 0.041), ring(0.461, 0.047, 0.043, 0.043), ring(0.473, 0.042, 0.04, 0.04)], 16, { capEnd: 0.003 }), 'shirt');
    // 手 (在前臂骨座標建好再轉到模型座標):掌心朝身體內側
    const E = S.clone().addScaledVector(d, ARM_L1), M = new THREE.Matrix4().makeBasis(X, d, Z).setPosition(E);
    const hand = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { const h = rigid(g, fo, x, y, z, rx, ry, rz); h.applyMatrix4(M); add(h, 'glove'); };
    hand(superEll(0.018, 0.05, 0.042, 3.5), 0, 0.29, 0);                                  // 手掌
    if (sk.zkind) {
      // 手指沿掌緣展開，末節向內彎；與手掌共用前臂骨及材質。
      for (let i = 0; i < 4; i++) {
        const z = (i - 1.5) * 0.019, len = [0.041, 0.046, 0.042, 0.033][i];
        const bend = 0.24 + i * 0.13, spread = (i - 1.5) * 0.13;
        hand(superEll(0.009, len * 0.58, 0.009, 2.4, 7, 5), s * len * Math.sin(bend) * 0.5, 0.33 + len * 0.44, z + spread * 0.02, spread, 0, -s * bend);
        hand(superEll(0.0075, 0.016, 0.008, 2.2, 7, 5), s * (len * Math.sin(bend) + 0.009), 0.337 + len * Math.cos(bend), z + spread * 0.043, spread, 0, -s * (bend + 0.62));
      }
    } else hand(superEll(0.024, 0.026, 0.04, 3.5), s * 0.014, 0.345, 0.002);
    hand(superEll(0.012, 0.03, 0.013, 2.5), s * 0.018, 0.29, -0.042, 0.45, 0, 0);        // 拇指
  }
  // 護肘 (上臂骨)
  if (sk.pads) for (const s of [-1, 1]) {
    const up = s < 0 ? B.upperL : B.upperR, S = SHOULDER.clone(); S.x *= s;
    const d = armRestDir(s), Z = AZ.clone().addScaledVector(d, -AZ.dot(d)).normalize(), X = new V3().crossVectors(d, Z);
    const g = rigid(superEll(0.05, 0.045, 0.028, 4), up, 0, ARM_L1 - 0.01, 0.045); g.applyMatrix4(new THREE.Matrix4().makeBasis(X, d, Z).setPosition(S)); add(g, 'gear');
  }
  BODY_GEO[key] = mergeSkin(P);
  return BODY_GEO[key];
}
// 骨架 (與動畫程式使用的節點同名)
function buildSkeleton(root) {
  const bones = [], mk = (parent, x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); parent.add(b); bones.push(b); return b; };
  const hips = mk(root, 0, 0.92, 0);
  const thighL = mk(hips, -0.1, -0.03, 0), kneeL = mk(thighL, 0, -0.44, 0), thighR = mk(hips, 0.1, -0.03, 0), kneeR = mk(thighR, 0, -0.44, 0);
  const spine = mk(root, 0, 0.92, 0), head = mk(spine, 0, 0.62, 0), arms = mk(spine, 0, 0.5, 0);
  const armM = {};
  for (const s of [-1, 1]) { armM['u' + s] = mk(arms, 0, 0, 0); armM['f' + s] = mk(arms, 0, 0, 0); }
  const ankleL = mk(kneeL, 0, -0.35, 0), ankleR = mk(kneeR, 0, -0.35, 0);
  // 骨頭順序需與 BONE 一致
  const order = [hips, thighL, kneeL, thighR, kneeR, spine, head, arms, armM['u-1'], armM['f-1'], armM.u1, armM.f1, ankleL, ankleR];
  for (const s of [-1, 1]) {
    const d = armRestDir(s), S = new V3(s * SHOULDER.x, 0, 0), ant = new V3(0, 0, -1);
    armM['u' + s].position.copy(S); orientBone(armM['u' + s], d, ant);
    armM['f' + s].position.copy(S).addScaledVector(d, ARM_L1); orientBone(armM['f' + s], d, ant);
  }
  return { order, hips, spine, head, arms, armM, legs: { L: { thigh: thighL, knee: kneeL, ankle: ankleL }, R: { thigh: thighR, knee: kneeR, ankle: ankleR } } };
}
const CHAR_SK = { CT: [], T: [], H: [] };
function skinMat(team, si) {
  if (!CHAR_SK[team][si]) { const m = charMat(team, si).clone(); m.skinning = true; m.onBeforeCompile = clothShader; m.customProgramCacheKey = () => 'clothSk'; CHAR_SK[team][si] = m; }
  return CHAR_SK[team][si];
}
