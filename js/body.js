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
      const t = j / seg * TAU + (opt.wrap ? Math.PI : 0), s = Math.sin(t), c = Math.cos(t);
      F.copy(r.Z).multiplyScalar(-1);
      P.copy(r.c).addScaledVector(r.X, spow(s, e) * r.hw).addScaledVector(F, spow(c, e) * (c > 0 ? r.fd : r.bd));
      // 衣片接縫留在背面。斜褶沿骨軸起伏，保留圓周接縫兩側相同的位置。
      if (r.fold) P.addScaledVector(r.fold, s + 0.32 * Math.sin(2 * t));
      if (opt.shape) opt.shape(P, i, j);
      pos.push(P.x, P.y, P.z);
      if (opt.wrap) uv.push(j / seg, opt.reverse ? 1 - acc[i] / L : acc[i] / L);
      else uv.push(j / seg * uS, 1 - acc[i] / sc);
      pushW(r.w);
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
    for (let j = 0; j < seg; j++) { const a = i * cols + j; if (end) idx.push(a + 1, a, o); else idx.push(a, a + 1, o); }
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
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), idx = nv <= 65535 ? new Uint16Array(ni) : new Uint32Array(ni);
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
  return loft(rows.map(([y, hw, fd, bd, dz = 0, tilt = 0]) => ({ c: new V3(x, y, dz), fold: tilt ? new V3(0, tilt, 0) : null, X: AX, Z: AZ, hw: hw + grow, fd: fd + grow, bd: bd + grow, e, w: wFn(y) })), seg, opt);
}
const BODY_GEO = {};
function bodyGeometry(team, si) {
  const key = team + si; if (BODY_GEO[key]) return BODY_GEO[key];
  const sk = SKINS[team][si], faceOpen = sk.face === 'skin' || sk.face === 'beard' || sk.face === 'zombie', P = [], B = BONE;
  const add = (g, r) => P.push([g, r]);
  // 小配件只需少量圓角切面，把頂點留給關節、輪廓與手指。
  const detail = (w, h, d, p, ws = 8, hs = 4) => superEll(w, h, d, p, ws, hs);
  const trim = (bone, r, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) =>
    add(rigid(new THREE.BoxGeometry(w, h, d), bone, x, y, z, rx, ry, rz), r);
  const brute = sk.zkind === 'brute', heavy = sk.zkind === 'bloater', riot = sk.zvar === 'riot';
  const field = !sk.noVest || sk.ww2;
  // ---- 骨盆 (褲子) ----
  const pelvisW = y => blendW(B.hips, B.spine, (y - 0.94) / 0.1);
  const pelvis = vLoft([[0.89, 0.185, 0.108, 0.13], [0.927, 0.181, 0.107, 0.126],
    [0.97, 0.168, 0.1, 0.11], [1.01, 0.16, 0.1, 0.1]], 0, pelvisW, 2.3, 24, { wrap: true });
  // 腰部只使用褲裝圖塊上緣，避免整條褲子的花紋擠在腰帶下方。
  const topUV = pelvis.attributes.uv;
  for (let i = 0; i < topUV.count; i++) topUV.setY(i, 0.86 + topUV.getY(i) * 0.14);
  add(pelvis, 'pants');
  add(vLoft([[0.965, 0.17, 0.104, 0.112], [0.975, 0.176, 0.11, 0.118], [1.02, 0.168, 0.108, 0.108], [1.03, 0.162, 0.102, 0.102]], 0, pelvisW, 2.3, 20), 'dark'); // 腰帶
  add(rigid(detail(0.032, 0.024, 0.01, 5), B.spine, 0, 0.997, -0.112), 'gear'); // 扣環
  for (const side of [-1, 1]) {
    trim(B.spine, 'pants', 0.018, 0.063, 0.022, side * 0.084, 0.998, -0.096, 0, -side * 0.34);
    trim(B.spine, 'pants', 0.02, 0.063, 0.022, side * 0.074, 0.998, 0.104, 0, side * 0.32);
  }
  // ---- 胸腔 (上衣) 與肩膀斜方肌 ----
  const chestW = y => y < 1.5 ? blendW(B.hips, B.spine, (y - 0.94) / 0.1) : blendW(B.spine, B.head, (y - 1.5) / 0.1);
  const chest = [[0.986, 0.151, 0.092, 0.089], [1.023, 0.158, 0.099, 0.098],
    [1.041, 0.17, 0.114, 0.105, 0, 0.009], [1.057, 0.155, 0.102, 0.096, 0, 0.008],
    [1.08, 0.163, 0.109, 0.099, 0, -0.006], [1.102, 0.152, 0.101, 0.094, 0, -0.01], [1.18, 0.162, 0.112, 0.099], [1.27, 0.177, 0.122, 0.106], [1.35, 0.192, 0.129, 0.111], [1.41, 0.202, 0.107, 0.102, 0.004],
    [1.455, 0.19, 0.088, 0.09, 0.008], [1.49, 0.135, 0.068, 0.08, 0.01], [1.515, 0.085, 0.058, 0.066, 0.01], [1.535, 0.066, 0.054, 0.06, 0.01]];
  if (sk.zkind) {
    for (const row of chest) {
      const belly = Math.exp(-(((row[0] - 1.185) / 0.146) ** 2));
      if (heavy) { row[1] += 0.045 * belly; row[2] += 0.124 * belly; }
      else if (brute) {
        const mass = sst(1.02, 1.32, row[0]);
        row[1] *= 1 + 0.18 * mass; row[2] *= 1 + 0.28 * mass; row[3] *= 1 + 0.25 * mass;
      } else { row[1] *= 1 - 0.084 * belly; row[2] *= 1 - 0.12 * belly; }
    }
  }
  add(vLoft(chest, 0, chestW, 2.3, 20, { wrap: true }), 'shirt');
  // 襯衫門襟、口袋、翻領。沿胸口曲線分段，所有縫線隨胸腔移動。
  if (sk.noVest && !sk.zkind) {
    for (let i = 5; i < 12; i++) {
      const a = chest[i], b = chest[i + 1], z0 = (a[4] || 0) - a[2], z1 = (b[4] || 0) - b[2];
      trim(B.spine, 'shirt', 0.024, Math.hypot(b[0] - a[0], z1 - z0) + 0.003, 0.009,
        0, (a[0] + b[0]) / 2, (z0 + z1) / 2, Math.atan2(z1 - z0, b[0] - a[0]));
      if (i % 2) trim(B.spine, 'gear', 0.009, 0.009, 0.006, 0, a[0], z0 - 0.005);
    }
    for (const side of [-1, 1]) {
      trim(B.spine, 'shirt', 0.049, 0.104, 0.026, side * 0.05, 1.459, -0.077, 0.48, -side * 0.2, side * 0.43);
      if (side < 0 || sk.ww2) {
        add(rigid(detail(0.046, 0.055, 0.013, 5), B.spine, side * 0.084, 1.3, -0.114, -0.09, -side * 0.27), 'shirt');
        trim(B.spine, 'shirt', 0.091, 0.027, 0.012, side * 0.086, 1.337, -0.13, -0.06, -side * 0.27);
      }
    }
  }
  // 脖子
  add(vLoft([[1.51, 0.064, 0.054, 0.06, 0.01], [1.57, 0.056, 0.05, 0.056, 0.012], [1.61, 0.054, 0.048, 0.054, 0.012], [1.645, 0.05, 0.04, 0.05, 0.014]], 0, chestW, 2, 14, { capEnd: 0.005 }), faceOpen ? 'skin' : 'hat');
  add(vLoft([[1.505, 0.09, 0.064, 0.072, 0.01], [1.52, 0.082, 0.064, 0.072, 0.01], [1.533, 0.074, 0.06, 0.066, 0.01], [1.537, 0.058, 0.048, 0.055, 0.01]], 0, chestW, 2.2, 16), 'shirt'); // 領口
  if (sk.zkind === 'leaper') {
    add(vLoft([[1.452, 0.105, 0.079, 0.103], [1.48, 0.142, 0.101, 0.138, 0.018, 0.014],
      [1.515, 0.124, 0.091, 0.118, 0.019], [1.554, 0.084, 0.061, 0.082, 0.014]],
      0, chestW, 2, 16, { capEnd: 0 }), 'hat');
  } else if (sk.zkind === 'spitter') {
    // 下頜囊連至頸部，隨仰頭一起變形。
    add(vLoft([[1.475, 0.042, 0.043, 0.036, -0.044], [1.505, 0.074, 0.059, 0.048, -0.047],
      [1.544, 0.076, 0.068, 0.048, -0.036], [1.586, 0.047, 0.045, 0.042, -0.024]],
      0, chestW, 2, 14, { capStart: 0, capEnd: 0 }), 'glove');
  } else if (sk.zkind === 'shocker') {
    // 背負電池、束帶與絕緣護肩。
    add(rigid(detail(0.115, 0.168, 0.058, 5, 12, 6), B.spine, 0, 1.296, 0.139), 'dark');
    for (const side of [-1, 1]) {
      add(rigid(detail(0.059, 0.033, 0.099, 4), B.spine, side * 0.141, 1.484, 0, 0, 0, -side * 0.26), 'dark');
      trim(B.spine, 'gear', 0.048, 0.355, 0.032, side * 0.104, 1.306, -0.094, -0.01, 0, -side * 0.2);
      trim(B.spine, 'dark', 0.061, 0.044, 0.042, side * 0.11, 1.345, -0.106);
      add(rigid(new THREE.CylinderGeometry(0.032, 0.032, 0.23, 10), B.spine, side * 0.07, 1.34, 0.19), 'gear');
    }
  }
  // ---- 背心 (板甲) ----
  if (!sk.noVest) {
    const vr = chest.filter(r => r[0] >= 1.08 && r[0] <= 1.42), g = 0.03;
    const rows = [[vr[0][0] - 0.005, ...vr[0].slice(1)], ...vr.map(r => [r[0], r[1] + g * 0.7, r[2] + g, r[3] + g, r[4] || 0]), [vr[vr.length - 1][0] + 0.012, ...vr[vr.length - 1].slice(1)]];
    rows[1][0] += 0.006; rows[rows.length - 2][0] -= 0.006;
    add(vLoft(rows, 0, () => [[B.spine, 1]], 3, 20, { wrap: true }), 'vest');
    for (const side of [-1, 1]) {
      // 前後肩帶越過肩峰，扣具壓在帶上。
      const x = side * 0.114;
      add(rigid(detail(0.036, 0.021, 0.082, 4), B.spine, x, 1.482, 0.003, 0, 0, -side * 0.32), 'vest');
      for (const z of [-1, 1]) {
        trim(B.spine, 'vest', 0.063, 0.134, 0.031, x, 1.435, z * 0.102, -z * 0.61);
        trim(B.spine, 'gear', 0.067, 0.023, 0.034, x, 1.432, z * 0.108, -z * 0.61);
      }
      add(rigid(detail(0.026, 0.054, 0.061, 5), B.spine, side * 0.181, 1.15, 0), 'gear');
      trim(B.spine, 'vest', 0.022, 0.028, 0.12, side * 0.201, 1.175, 0);
    }
    for (const x of [-0.097, 0, 0.097]) {
      const z = x ? -0.149 : -0.159, turn = -x * 2.1;
      add(rigid(detail(0.044, 0.062, 0.03, 5), B.spine, x, 1.173, z, -0.08, turn), 'gear');
      trim(B.spine, 'dark', 0.063, 0.035, 0.024, x, 1.239, z, 0, turn);
      trim(B.spine, 'vest', 0.086, 0.032, 0.018, x * 1.06, 1.21, z - 0.029, 0, turn);
      trim(B.spine, 'vest', 0.022, 0.084, 0.011, x * 1.07, 1.164, z - 0.03, -0.08, turn);
    }
    for (let i = 0; i < 3; i++) {
      const y = 1.286 + i * 0.034;
      trim(B.spine, 'gear', 0.228, 0.021, 0.016, 0, y, -0.155);
      for (const x of [-0.075, 0, 0.075]) trim(B.spine, 'vest', 0.012, 0.023, 0.006, x, y, -0.163);
    }
    add(rigid(detail(0.061, 0.021, 0.013, 5), B.spine, 0, 1.39, -0.146, 0.34), 'dark');
    // 無線電 (左肩) + 天線
    add(rigid(detail(0.03, 0.055, 0.022, 5), B.spine, -0.15, 1.3, 0.12), 'dark');
    add(rigid(new THREE.CylinderGeometry(0.0035, 0.005, 0.3, 6), B.spine, -0.16, 1.5, 0.13, 0.08, 0, -0.07), 'dark');
    add(rigid(detail(0.016, 0.03, 0.012, 4), B.spine, -0.11, 1.41, -0.135, 0.2), 'dark');   // 肩上的對講機手咪
    add(rigid(detail(0.05, 0.05, 0.035, 4), B.hips, 0.124, 0.97, 0.091), 'gear');            // 腰後雜物袋
  }
  if (sk.ww2) {
    // 二戰:子彈帶上一排彈藥袋、水壺、(德軍) 麵包袋與防毒面具罐
    for (const x of [-0.13, -0.075, 0.075, 0.13]) add(rigid(detail(0.026, 0.032, 0.02, 4), B.hips, x, 0.985, Math.abs(x) > 0.1 ? -0.082 : -0.106, 0, -x * 3), 'gear');
    add(rigid(detail(0.04, 0.06, 0.032, 3), B.hips, 0.16, 0.92, 0.07), 'dark');
    if (team === 'T') { add(rigid(detail(0.07, 0.06, 0.035, 4), B.hips, -0.12, 0.9, 0.11), 'gear'); add(rigid(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 14), B.spine, 0.03, 1.02, 0.137), 'dark'); }
    else add(rigid(detail(0.06, 0.07, 0.03, 5), B.spine, 0, 1.16, 0.135), 'gear');
  }
  if (sk.pack && !sk.ww2) {
    for (const side of [-1, 1]) {
      add(rigid(detail(0.017, 0.155, 0.012, 4, 8, 6), B.spine, side * 0.088, 1.254, 0.252), 'vest');
      add(rigid(detail(0.024, 0.018, 0.009, 4, 8, 6), B.spine, side * 0.088, 1.28, 0.259), 'dark');
    }
    add(rigid(detail(0.111, 0.059, 0.023, 4, 12, 8), B.spine, 0, 1.34, 0.238, -0.14), 'vest');
    for (let j = 0; j < 3; j++) add(rigid(detail(0.11, 0.009, 0.006, 4, 8, 6), B.spine, 0, 1.146 + j * 0.042, 0.252), 'vest');
  }
  if (sk.pack) {
    const back = sk.ww2 ? 0.153 : 0.184;
    add(rigid(detail(0.13, 0.16, 0.073, 6, 12, 6), B.spine, 0, 1.25, back), 'gear');
    add(rigid(detail(0.11, 0.04, 0.05, 6), B.spine, 0, 1.11, back), 'gear');
    if (sk.ww2) for (const side of [-1, 1]) {
      trim(B.spine, 'gear', 0.039, 0.142, 0.028, side * 0.108, 1.432, 0.099, -0.53);
      trim(B.spine, 'gear', 0.039, 0.023, 0.147, side * 0.108, 1.493, 0.002, 0, 0, -side * 0.31);
      trim(B.spine, 'gear', 0.039, 0.16, 0.024, side * 0.107, 1.428, -0.092, 0.47);
      trim(B.spine, 'gear', 0.033, 0.357, 0.021, side * 0.11, 1.186, -0.096, -0.118);
    }
  }
  if (sk.fur) add(vLoft([[1.47, 0.16, 0.09, 0.1, 0.01], [1.5, 0.14, 0.085, 0.1, 0.012], [1.53, 0.1, 0.075, 0.085, 0.012], [1.545, 0.07, 0.06, 0.07, 0.012]], 0, chestW, 2.2, 24, {}, 0.012), 'hat');
  // ---- 腿 ----
  for (const s of [-1, 1]) {
    const th = s < 0 ? B.thighL : B.thighR, kn = s < 0 ? B.kneeL : B.kneeR, x = s * 0.1;
    const legW = y => y > 0.8 ? blendW(th, B.hips, (y - 0.78) / 0.11) : blendW(kn, th, (y - 0.385) / 0.135);
    const ankle = s < 0 ? B.ankleL : B.ankleR;
    // 每條褲管頂圈的 12 條外緣與骨盆各半圈吻合，4 條內緣共用襠線和髖骨權重。
    const inseam = (p, i, j) => {
      if (i > 1) return;
      const k = s > 0 ? j : 16 - j;
      if (i === 1) {
        p.y -= 0.066 * Math.max(0, 1 - Math.abs(k - 4) / 3);
      } else if (k > 2 && k < 6) {
        p.set(0, k === 4 ? 0.79 : 0.816, 0.011 + (4 - k) * 0.077);
      } else {
        const outer = k >= 6 ? k - 6 : k + 10;
        p.fromBufferAttribute(pelvis.attributes.position, 12 + s * outer);
      }
    };
    // 膝蓋前側留出拉伸的布量，膝窩收窄。
    const leg = [
      [0.89, 0.09, 0.1, 0.11], [0.821, 0.097, 0.106, 0.114],
      [0.742, 0.092, 0.103, 0.094], [0.641, 0.082, 0.093, 0.085, -0.004],
      [0.56, 0.075, 0.079, 0.073, 0, 0.014 * s], [0.534, 0.08, 0.086, 0.071, 0, 0.014 * s],
      [0.518, 0.071, 0.077, 0.065, 0, 0.008 * s], [0.485, 0.071, 0.08, 0.06],
      [0.45, 0.069, 0.092, 0.055], [0.416, 0.065, 0.076, 0.064], [0.381, 0.067, 0.064, 0.076],
      [0.326, 0.067, 0.057, 0.084], [0.264, 0.058, 0.052, 0.071, 0, -0.012 * s],
      [0.24, 0.066, 0.065, 0.073, 0, -0.014 * s], [0.222, 0.054, 0.055, 0.061],
      [0.197, 0.059, 0.057, 0.06], [0.16, 0.047, 0.05, 0.05]
    ];
    if (brute || sk.zkind === 'leaper' || sk.zkind === 'screamer') {
      for (const row of leg) {
        const k = 1 + (brute ? 0.14 : -0.09) * sst(0.2, 0.36, row[0]) * (1 - sst(0.67, 0.84, row[0]));
        row[1] *= k; row[2] *= k; row[3] *= k;
      }
    }
    const trouser = vLoft(leg, x, legW, 2.1, 16, { shape: inseam, wrap: true, reverse: true });
    const legUV = trouser.attributes.uv;
    for (let i = 0; i < legUV.count; i++) legUV.setY(i, legUV.getY(i) * 0.86);
    add(trouser, 'pants');
    if (field) {
      const region = s < 0 && !sk.noVest ? 'dark' : 'pants';
      add(rigid(detail(0.023, 0.076, 0.064, 5), th, s * 0.187, 0.68, 0, 0, 0, -s * 0.1), region);
      trim(th, region, 0.021, 0.035, 0.126, s * 0.209, 0.726, 0, 0, 0, -s * 0.1);
      trim(th, 'gear', 0.012, 0.037, 0.021, s * 0.217, 0.716, 0);
    }
    if (sk.pads || riot) {
      // 護膝和布料共用膝蓋兩側的權重，蹲下時跟著折彎。
      const pad = rigid(detail(0.064, 0.082, 0.025, 4, 12, 6), kn, x, 0.45, -0.081);
      const { position, skinIndex, skinWeight } = pad.attributes;
      for (let i = 0; i < position.count; i++) {
        const k = sst(0.385, 0.52, position.getY(i));
        skinIndex.setXY(i, kn, th); skinWeight.setXY(i, 1 - k, k);
      }
      add(pad, 'gear');
    }
    // 鞋筒到腳背連續蒙皮，鞋頭、鞋跟和外底固定在踝骨上。
    const bootW = y => blendW(ankle, kn, (y - 0.098) / 0.084);
    add(vLoft([[0.217, 0.058, 0.06, 0.062], [0.209, 0.067, 0.069, 0.072], [0.186, 0.067, 0.069, 0.071],
      [0.177, 0.061, 0.065, 0.066], [0.133, 0.055, 0.07, 0.063], [0.1, 0.055, 0.098, 0.066],
      [0.082, 0.057, 0.15, 0.067], [0.072, 0.059, 0.19, 0.068], [0.052, 0.06, 0.205, 0.069],
      [0.029, 0.06, 0.208, 0.069]], x, bootW, 2.75, 16, { wrap: true, reverse: true, capStart: 0 }), 'boots');
    add(vLoft([[0.034, 0.059, 0.207, 0.069], [0.029, 0.064, 0.214, 0.073],
      [0.008, 0.064, 0.214, 0.073], [0, 0.06, 0.205, 0.069]], x, () => [[ankle, 1]], 3, 16,
      { capStart: 0, capEnd: 0 }), 'dark');
    trim(ankle, 'boots', 0.076, 0.009, 0.04, x, 0.025, 0.058);
  }
  // ---- 手臂：肩峰與袖山重疊，避免 IK 扭轉使肩部塌陷 ----
  for (const s of [-1, 1]) {
    const up = s < 0 ? B.upperL : B.upperR, fo = s < 0 ? B.foreL : B.foreR;
    const S = SHOULDER.clone(); S.x *= s;
    const d = armRestDir(s), Z = AZ.clone().addScaledVector(d, -AZ.dot(d)).normalize(), X = new V3().crossVectors(d, Z);
    const mass = brute ? 1.32 : heavy ? 1.09 : sk.zkind === 'screamer' ? 0.84 : sk.zkind === 'leaper' ? 0.91 : 1;
    const ring = (t, hw, fd, bd, tilt = 0) => {
      const k = 1 + (mass - 1) * (1 - sst(0.32, 0.51, t));
      return { c: S.clone().addScaledVector(d, t), X, Z, hw: hw * k, fd: fd * k, bd: bd * k,
        fold: tilt ? d.clone().multiplyScalar(s * tilt) : null, w: blendW(up, fo, (t - ARM_L1 + 0.055) / 0.11) };
    };
    add(rigid(detail(0.077 * mass, 0.069 * mass, 0.076 * mass, 2, 12, 6), B.spine, s * 0.168, 1.419, 0), 'shirt');
    const sleeve = [ring(-0.061, 0.036, 0.038, 0.038), ring(-0.035, 0.062, 0.064, 0.062),
      ring(0.012, 0.075, 0.075, 0.074), ring(0.065, 0.074, 0.071, 0.073), ring(0.116, 0.062, 0.063, 0.064),
      ring(0.166, 0.061, 0.068, 0.065), ring(0.208, 0.054, 0.055, 0.06, 0.01),
      ring(0.229, 0.06, 0.056, 0.062, 0.008), ring(0.249, 0.051, 0.044, 0.057),
      ring(ARM_L1, 0.052, 0.042, 0.071), ring(0.311, 0.051, 0.05, 0.056),
      ring(0.345, 0.055, 0.055, 0.053), ring(0.394, 0.046, 0.047, 0.046, -0.011),
      ring(0.417, 0.052, 0.052, 0.051, -0.01), ring(0.431, 0.043, 0.044, 0.043),
      ring(0.448, 0.047, 0.046, 0.048, 0.006), ring(0.461, 0.041, 0.04, 0.041)];
    const bare = brute || sk.zkind === 'spitter';
    if (bare) {
      // 短袖與裸臂共用袖口的頂點和權重。
      const cut = brute ? 4 : 7;
      add(loft(sleeve.slice(0, cut + 1), 14, { capStart: 0.011, wrap: true, reverse: true }), 'shirt');
      add(loft(sleeve.slice(cut, 13).concat(ring(0.445, 0.035, 0.036, 0.035), ring(0.467, 0.03, 0.033, 0.033)),
        14, { wrap: true, reverse: true }), 'glove');
    } else {
      add(loft(sleeve, 14, { capStart: 0.011, wrap: true, reverse: true }), 'shirt');
      add(loft([ring(0.449, 0.044, 0.046, 0.046), ring(0.458, 0.047, 0.047, 0.047),
        ring(0.482, 0.044, 0.043, 0.043), ring(0.486, 0.033, 0.033, 0.033)], 12, { capEnd: 0 }), field && !sk.ww2 ? 'vest' : 'shirt');
    }
    if (sk.pads || riot) {
      add(loft([ring(0.235, 0.06, 0.053, 0.068), ring(0.275, 0.058, 0.045, 0.083),
        ring(0.312, 0.056, 0.052, 0.063)], 12, { capStart: 0, capEnd: 0 }), 'gear');
    }
    const E = S.clone().addScaledVector(d, ARM_L1), M = new THREE.Matrix4().makeBasis(X, d, Z).setPosition(E);
    const hand = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { const h = rigid(g, fo, x, y, z, rx, ry, rz); h.applyMatrix4(M); add(h, 'glove'); };
    add(loft([ring(0.467, 0.03, 0.033, 0.033), ring(0.503, 0.027, 0.03, 0.03),
      ring(0.536, 0.022, 0.037, 0.037), ring(0.579, 0.023, 0.042, 0.042),
      ring(0.607, 0.018, 0.04, 0.04), ring(0.615, 0.012, 0.034, 0.034)], 12, { capEnd: 0.003 }), 'glove');
    // 每指一條連續曲線：持槍握拳、人質自然半屈、殭屍張爪。
    for (let i = 0; i < 4; i++) {
      const z = (i - 1.5) * 0.019, length = [0.071, 0.077, 0.07, 0.056][i];
      const curl = sk.zkind ? 0.22 + i * 0.09 : team === 'H' ? 0.37 : 0.87;
      const spread = (i - 1.5) * (sk.zkind ? 0.14 : 0.019);
      const c = new V3(0, 0.326, z), finger = [];
      for (const [step, angle, r] of [[0, 0, 0.01], [0.44, curl, 0.01], [0.32, curl * 2, 0.009], [0.19, curl * 3, 0.007]]) {
        c.x += s * Math.sin(angle) * step * length; c.y += Math.cos(angle) * step * length; c.z += spread * step * length;
        finger.push({ c: c.clone(), X: new V3(Math.cos(angle), -s * Math.sin(angle), 0), Z: AZ, hw: r, fd: r, bd: r, w: [[fo, 1]] });
      }
      hand(loft(finger, 6, { capStart: 0.003, capEnd: 0.006 }), 0, 0, 0);
    }
    hand(detail(0.014, 0.031, 0.016, 2.3), s * 0.018, 0.288, -0.032, -0.55, 0, -s * 0.5);
    hand(detail(0.011, 0.024, 0.012, 2.3), s * 0.037, 0.321, -0.044, sk.zkind ? -0.29 : 0.65, 0, -s * 0.42);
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
