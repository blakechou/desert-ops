'use strict';
// ======================================================================
//  植被:葉片叢 (透明裁切的葉子貼圖貼在交錯的面片上) + 樹皮 + 隨風搖曳
//  · 葉片面片的法線改成「從樹冠中心往外」,光照起來像一團蓬鬆的樹冠,而不是一片片紙
//  · 每棵樹的頂點帶一個 sway 值 (越往外、越高晃越多),在頂點著色器裡依時間擺動
//  · 同材質的樹全部合併成一個網格,整張地圖只多幾次繪製
// ======================================================================
const FOLI = { time: { value: 0 }, mats: null, lists: new Map() };
// 低畫質 (手機) 葉叢數量減半
const foliK = () => { try { return optVal('quality') === 'low' ? 0.5 : 1; } catch (e) { return 1; } };

function foliTex(kind) {
  const S = 512, c = makeCanvas(S, S), g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  const rnd = mulberry(kind === 'pine' ? 7 : kind === 'cypress' ? 11 : 3);
  const leaf = (x, y, a, l, w, col) => {
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w, l * 0.45, 0, l); g.quadraticCurveTo(-w, l * 0.45, 0, 0); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, l * 0.9); g.stroke();
    g.restore();
  };
  if (kind === 'pine') {
    // 針葉:一整片濃密的枝葉 (多根枝條、每根兩側密集的針),外圈偏亮
    for (let b = 0; b < 26; b++) {
      const x0 = S * (0.08 + 0.84 * rnd()), y0 = S * (0.04 + 0.5 * rnd()), ang = Math.PI / 2 + (rnd() - 0.5) * 1.2, L = S * (0.32 + 0.3 * rnd());
      g.strokeStyle = '#4a3826'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(ang) * L, y0 + Math.sin(ang) * L); g.stroke();
      for (let k = 0; k < 110; k++) {
        const t = k / 110, px = x0 + Math.cos(ang) * L * t, py = y0 + Math.sin(ang) * L * t, s = rnd() < 0.5 ? -1 : 1, nl = 16 + 22 * (1 - t * 0.6) * rnd();
        const sh = 0.8 + 0.6 * rnd() + 0.25 * t; g.strokeStyle = `rgb(${Math.min(255, 46 * sh) | 0},${Math.min(255, 88 * sh) | 0},${Math.min(255, 50 * sh) | 0})`; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(ang + s * 0.8) * nl, py + Math.sin(ang + s * 0.8) * nl); g.stroke();
      }
    }
  } else {
    // 闊葉:一團由內到外的葉子,外圈較亮
    const n = kind === 'cypress' ? 520 : 420;
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, r = Math.sqrt(rnd()) * S * 0.46, x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r;
      const lit = 0.6 + 0.5 * (r / (S * 0.46)) * rnd() + 0.15 * rnd();
      const base = kind === 'cypress' ? [34, 58, 30] : [62, 92, 38];
      const col = `rgb(${Math.min(255, base[0] * lit + 10 * rnd()) | 0},${Math.min(255, base[1] * lit) | 0},${Math.min(255, base[2] * lit) | 0})`;
      const l = kind === 'cypress' ? 10 + 8 * rnd() : 18 + 16 * rnd();
      leaf(x, y, rnd() * TAU, l, l * (kind === 'cypress' ? 0.25 : 0.42), col);
    }
  }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = MAX_ANISO; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
function foliBark() {
  const W = 128, H = 256, c = makeCanvas(W, H), g = c.getContext('2d'), rnd = mulberry(21);
  g.fillStyle = '#76604a'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { const x = rnd() * W, w = 2 + rnd() * 5, sh = 0.6 + rnd() * 0.6; g.fillStyle = `rgba(${(40 * sh) | 0},${(30 * sh) | 0},${(22 * sh) | 0},0.8)`; g.fillRect(x, 0, w, H); }
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(20,14,10,${0.3 + rnd() * 0.4})`; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 3, 6 + rnd() * 24); }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// 葉片材質:裁切透明、雙面、頂點擺動
function foliLeafMat(map) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, metalness: 0, envMapIntensity: 0.5, vertexColors: true });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = FOLI.time;
    sh.vertexShader = 'attribute float sway;\nuniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz; float ph = wp.x * 0.21 + wp.z * 0.17;
        transformed.x += (sin(uTime * 1.6 + ph) * 0.7 + sin(uTime * 3.7 + ph * 2.3) * 0.3) * sway * 0.16;
        transformed.z += (cos(uTime * 1.3 + ph * 1.2) * 0.7 + sin(uTime * 4.1 + ph * 1.7) * 0.3) * sway * 0.12;
        transformed.y += sin(uTime * 2.2 + ph * 1.9) * sway * 0.05; }`);
  };
  m.customProgramCacheKey = () => 'foli';
  return m;
}
function foliInit() {
  if (FOLI.mats) return;
  const bark = foliBark();
  FOLI.mats = {
    oak: foliLeafMat(foliTex('oak')), pine: foliLeafMat(foliTex('pine')), cypress: foliLeafMat(foliTex('cypress')),
    bark: PH.ok ? new THREE.MeshStandardMaterial({ map: PH.t('bark_brown_02', 'diff'), normalMap: PH.t('bark_brown_02', 'nor'), normalScale: new THREE.Vector2(1.5, 1.5), roughness: 0.92, metalness: 0, vertexColors: true })
               : new THREE.MeshStandardMaterial({ map: bark, roughness: 0.95, metalness: 0, vertexColors: true }),
  };
  for (const k of ['oak', 'pine', 'cypress']) FOLI.mats[k].depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: FOLI.mats[k].map, alphaTest: 0.45, side: THREE.DoubleSide });
}
// ---- 幾何收集 ----
function foliPush(mat, geo) { if (!FOLI.lists.has(mat)) FOLI.lists.set(mat, []); FOLI.lists.get(mat).push(geo); }
const _fq = new THREE.Quaternion(), _fe = new THREE.Euler(), _fm = new THREE.Matrix4(), _fs = new V3(), _fp = new V3(), _fn = new V3();
// 一叢葉子:n 片交錯面片,法線朝外,頂點色做明暗 (內側較暗)
function foliCluster(out, cx, cy, cz, r, n, tint, sway, center, rnd, droop = 0) {
  for (let i = 0; i < n; i++) {
    const w = r * (1.5 + rnd() * 0.5), h = w * (droop ? 0.75 : 1);
    _fe.set((rnd() - 0.5) * Math.PI * (droop ? 0.4 : 1) - droop, rnd() * TAU, (rnd() - 0.5) * Math.PI * (droop ? 0.3 : 1));
    _fq.setFromEuler(_fe);
    const ox = (rnd() - 0.5) * r * 0.6, oy = (rnd() - 0.5) * r * 0.5, oz = (rnd() - 0.5) * r * 0.6;
    const corners = [[-0.5, -0.5, 0, 1], [0.5, -0.5, 1, 1], [0.5, 0.5, 1, 0], [-0.5, 0.5, 0, 0]];
    const v = corners.map(([a, b, u, vv]) => { _fp.set(a * w, b * h, 0).applyQuaternion(_fq); return [cx + ox + _fp.x, cy + oy + _fp.y, cz + oz + _fp.z, u, vv]; });
    for (const tri of [[0, 1, 2], [0, 2, 3]]) for (const k of tri) {
      const [x, y, z, u, vv] = v[k];
      _fn.set(x - center[0], (y - center[1]) * 0.8 + r * 0.4, z - center[2]).normalize();
      const shade = 0.55 + 0.45 * Math.min(1, Math.hypot(x - center[0], z - center[2]) / (center[3] || 1)) * (0.75 + 0.25 * (_fn.y * 0.5 + 0.5));
      out.p.push(x, y, z); out.n.push(_fn.x, _fn.y, _fn.z); out.uv.push(u, vv);
      out.c.push(tint[0] * shade, tint[1] * shade, tint[2] * shade); out.s.push(sway * (0.4 + 0.6 * Math.min(1, Math.hypot(x - center[0], z - center[2]) / (center[3] || 1))));
    }
  }
}
function foliGeo(o) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); g.setAttribute('sway', new THREE.Float32BufferAttribute(o.s, 1));
  return g;
}
// 樹幹:錐形圓柱 + 幾根分枝 (樹皮貼圖)
function foliTrunk(x, y, z, h, r0, rnd, branches) {
  const add = (geo, px, py, pz, rx, ry, rz) => {
    _fe.set(rx, ry, rz); _fq.setFromEuler(_fe); _fm.compose(_fp.set(px, py, pz), _fq, _fs.set(1, 1, 1)); geo.applyMatrix4(_fm);
    const n = geo.attributes.position.count, col = new Float32Array(n * 3).fill(1), sw = new Float32Array(n);
    for (let i = 0; i < n; i++) { const yy = geo.attributes.position.getY(i) - y; const k = 0.7 + 0.3 * Math.min(1, yy / 2); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('sway', new THREE.BufferAttribute(sw, 1));
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * h / 2);
    foliPush(FOLI.mats.bark, geo.index ? geo.toNonIndexed() : geo);
  };
  add(new THREE.CylinderGeometry(r0 * 0.55, r0, h, 9, 3), x, y + h / 2, z, (rnd() - 0.5) * 0.06, 0, (rnd() - 0.5) * 0.06);
  for (let i = 0; i < branches; i++) {
    const a = rnd() * TAU, L = h * (0.25 + rnd() * 0.2), by = y + h * (0.55 + rnd() * 0.35), tilt = 0.7 + rnd() * 0.5;
    add(new THREE.CylinderGeometry(r0 * 0.18, r0 * 0.35, L, 6), x + Math.cos(a) * Math.sin(tilt) * L / 2, by + Math.cos(tilt) * L / 2, z + Math.sin(a) * Math.sin(tilt) * L / 2, Math.sin(a) * tilt, 0, -Math.cos(a) * tilt);
  }
}
// ---- 對外:種一棵樹 (y = 地面高度) ----
function foliTree(x, y, z, h, kind) {
  foliInit();
  const rnd = mulberry(((x * 73856093) ^ (z * 19349663)) | 0), o = { p: [], n: [], uv: [], c: [], s: [] };
  const hue = 0.85 + rnd() * 0.3, tint = [hue * (1.0 + rnd() * 0.12), hue, hue * (0.72 + rnd() * 0.15)];
  if (kind === 'pine') {
    foliTrunk(x, y, z, h * 0.92, 0.12 + h * 0.01, rnd, 0);
    const tiers = Math.max(5, Math.round(h / 1.4));
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1), cy = y + h * (0.28 + 0.7 * t), R = (1 - t * 0.85) * h * 0.24 + 0.3;
      const cnt = Math.max(3, Math.round(7 * (1 - t) + 2));
      for (let k = 0; k < cnt; k++) { const a = k / cnt * TAU + rnd(), rr = R * (0.45 + rnd() * 0.3); foliCluster(o, x + Math.cos(a) * rr, cy, z + Math.sin(a) * rr, R * 0.6 + 0.35, 3, tint, 1, [x, cy + 0.5, z, R], rnd, 0.3); }
    }
    foliPush(FOLI.mats.pine, foliGeo(o));
  } else if (kind === 'cypress') {
    foliTrunk(x, y, z, h * 0.4, 0.14, rnd, 0);
    const n = Math.round(h * 1.6), R = Math.max(0.7, h * 0.11);
    for (let i = 0; i < n; i++) { const t = i / (n - 1), cy = y + 0.9 + (h - 1.1) * t, rr = R * Math.sin(Math.PI * (0.12 + 0.88 * t)) * (t > 0.85 ? 0.7 : 1); const a = rnd() * TAU; foliCluster(o, x + Math.cos(a) * rr * 0.4, cy, z + Math.sin(a) * rr * 0.4, rr * 0.8 + 0.2, 3, tint, 0.6, [x, cy, z, R], rnd); }
    foliPush(FOLI.mats.cypress, foliGeo(o));
  } else {
    // 闊葉樹:樹冠是一個扁橢球,由 8~14 叢葉子組成
    const th = h * 0.42, R = h * 0.3, cy0 = y + th + R * 0.55;
    foliTrunk(x, y, z, th + R * 0.5, 0.12 + h * 0.014, rnd, 3 + Math.floor(rnd() * 2));
    const n = Math.round((11 + Math.floor(h * 0.8)) * (0.4 + 0.6 * foliK()));
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, e = (rnd() - 0.35) * 1.2, d = R * (0.35 + rnd() * 0.6);
      foliCluster(o, x + Math.cos(a) * Math.cos(e) * d, cy0 + Math.sin(e) * d * 0.75, z + Math.sin(a) * Math.cos(e) * d, R * (0.38 + rnd() * 0.18), 5, tint, 1, [x, cy0, z, R], rnd);
    }
    foliPush(FOLI.mats.oak, foliGeo(o));
  }
}
// 灌木 / 樹籬上的葉叢
function foliBush(x, y, z, r) {
  foliInit();
  const rnd = mulberry(((x * 9301) ^ (z * 49297)) | 0), o = { p: [], n: [], uv: [], c: [], s: [] }, tint = [0.82, 0.9, 0.78];
  const n = Math.max(2, Math.round(r * 2));
  for (let i = 0; i < n; i++) foliCluster(o, x + (rnd() - 0.5) * r, y + rnd() * r * 0.5, z + (rnd() - 0.5) * r, r * 0.55, 4, tint, 0.5, [x, y, z, r], rnd);
  foliPush(FOLI.mats.oak, foliGeo(o));
}
// 樹籬:沿著線段把葉叢塞滿一道 h 高的牆
function foliHedge(x1, z1, x2, z2, y0, h) {
  foliInit();
  const rnd = mulberry(((x1 * 7919) ^ (z1 * 104729)) | 0), o = { p: [], n: [], uv: [], c: [], s: [] }, tint = [0.78, 0.88, 0.7];
  const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(2, Math.round(L / 1.3 * foliK()));
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) {
    const t = (i + rnd()) / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t, y = y0 + 0.4 + (k + rnd() * 0.6) * h * 0.45;
    foliCluster(o, x + (rnd() - 0.5) * 0.5, y, z + (rnd() - 0.5) * 0.5, 0.75 + rnd() * 0.3, 4, tint, 0.35, [x, y0 + h * 0.4, z, 1.2], rnd);
  }
  foliPush(FOLI.mats.oak, foliGeo(o));
}
// 地圖建好時把同材質的樹合併成一個網格
function foliFlush() {
  for (const [mat, list] of FOLI.lists) {
    let n = 0; for (const g of list) n += g.attributes.position.count;
    const out = {}, names = ['position', 'normal', 'uv', 'color', 'sway'], sz = { position: 3, normal: 3, uv: 2, color: 3, sway: 1 };
    for (const k of names) out[k] = new Float32Array(n * sz[k]);
    let o = 0;
    for (const g of list) { const c = g.attributes.position.count; for (const k of names) if (g.attributes[k]) out[k].set(g.attributes[k].array, o * sz[k]); o += c; g.dispose(); }
    const geo = new THREE.BufferGeometry(); for (const k of names) geo.setAttribute(k, new THREE.BufferAttribute(out[k], sz[k]));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    if (mat.depth) mesh.customDepthMaterial = mat.depth;
    scene.add(mesh);
  }
  FOLI.lists.clear();
}
