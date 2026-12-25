'use strict';
// ======================================================================
//  槍械表面:以槍身座標投影的程序材質 (不需要下載圖片,也不受零件 UV 影響)
//  metal 發藍 / 磷化鋼件、poly 聚合物防滑顆粒、wood 上油木托、paint 塗裝、rubber 橡膠
//  邊緣 (頂點屬性 ae) 會磨出底下的亮鋼,平面有細刮痕與手汗造成的光澤差
// ======================================================================
const GSKIN = { t: null };
// 可無縫拼接的細節圖:R 細顆粒 (高度)、G 刮痕、B 雲狀的油漬 / 磨損分佈
function gunDetailTex() {
  if (GSKIN.t) return GSKIN.t;
  const S = 512; let sd = 90317; const rnd = () => ((sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296);
  const lat = n => { const a = new Float32Array(n * n); for (let i = 0; i < n * n; i++) a[i] = rnd(); return (x, y) => { const fx = x * n / S, fy = y * n / S, x0 = fx | 0, y0 = fy | 0; let u = fx - x0, v = fy - y0; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const x1 = (x0 + 1) % n, y1 = (y0 + 1) % n; return (a[y0 * n + x0] * (1 - u) + a[y0 * n + x1] * u) * (1 - v) + (a[y1 * n + x0] * (1 - u) + a[y1 * n + x1] * u) * v; }; };
  const c = makeCanvas(S, S), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.lineCap = 'round';
  for (let i = 0; i < 230; i++) {   // 刮痕多半順著槍身,少數斜向;跨邊的畫九次讓它接得起來
    const x = rnd() * S, y = rnd() * S, long = rnd() < 0.12, a = (rnd() - 0.5) * (rnd() < 0.7 ? 0.7 : 3), l = long ? 50 + rnd() * 90 : 5 + rnd() * 30, v = 70 + rnd() * 185 | 0;
    g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 0.5 + rnd() * (long ? 0.6 : 0.9);
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); }
  }
  const im = g.getImageData(0, 0, S, S), d = im.data, f1 = lat(256), f2 = lat(128), m1 = lat(5), m2 = lat(13), m3 = lat(37), m4 = lat(90);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const o = (y * S + x) * 4; d[o] = 255 * (f1(x, y) * 0.62 + f2(x, y) * 0.28 + rnd() * 0.1);
    const b = m1(x, y) * 0.4 + m2(x, y) * 0.3 + m3(x, y) * 0.18 + m4(x, y) * 0.12; d[o + 2] = 255 * clamp((b - 0.5) * 1.7 + 0.5, 0, 1); d[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = MAX_ANISO; return GSKIN.t = t;
}
const GSK_V = 'attribute float ae; varying vec3 vGP; varying vec3 vGN; varying float vGE;\n';
const GSK_F = `uniform sampler2D gT; varying vec3 vGP; varying vec3 vGN; varying float vGE;
vec3 gSkW; float gSkH = 0.0;
vec3 gTri(float s) { return texture2D(gT, vGP.zy * s).rgb * gSkW.x + texture2D(gT, vGP.zx * s + 0.37).rgb * gSkW.y + texture2D(gT, vGP.xy * s + 0.71).rgb * gSkW.z; }
vec3 gBump(vec3 n, vec3 P, float h) { vec3 sx = dFdx(P), sy = dFdy(P), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1); vec3 gr = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * n - gr); }
// 木紋:沿槍身 (z) 拉長的纖維,年輪隨高度起伏
vec3 gWood(vec3 p, vec3 w, vec3 tint, out float pore) {
  float v = w.y > 0.6 ? p.x : p.y, q = w.z > 0.7 ? p.x : p.z; vec3 a = texture2D(gT, vec2(q * 0.42, v * 2.2 + p.x)).rgb;
  float vv = v + (a.b - 0.5) * 0.011; vec3 f = texture2D(gT, vec2(q * 0.30, vv * 8.0)).rgb, e = texture2D(gT, vec2(q * 1.5, vv * 40.0 + 0.3)).rgb;
  float ring = 0.5 + 0.5 * sin(vv * 620.0 + a.b * 9.0 + q * 5.0); pore = e.b;
  float k = clamp(f.b * 0.55 + ring * 0.20 + e.b * 0.38 - 0.10, 0.0, 1.0);
  return tint * mix(vec3(0.032, 0.012, 0.005), vec3(0.185, 0.076, 0.030), k) * (0.75 + 0.5 * a.b);
}
`;
const GSK_KIND = {
  metal: `float eg = smoothstep(0.50, 0.92, vGE * (0.52 + 0.80 * gM.b) + (gF.r - 0.5) * 0.45), sc = (gF.g * 0.8 + gM.g * 0.22) * smoothstep(0.34, 0.66, gM.b);
    diffuseColor.rgb *= 0.74 + 0.52 * gM.b; float bare = clamp(eg * 0.78 + sc * 0.38, 0.0, 1.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.355, 0.345), bare); gR = mix((0.80 + 0.42 * gF.r) * mix(1.18, 0.78, gM.b), 0.62, bare); gMe = mix(metalness, 1.0, bare); gSkH = gF.r * 0.000045 - gF.g * 0.00004;`,
  poly: `float eg = smoothstep(0.55, 1.05, vGE * (0.5 + 0.8 * gM.b));
    diffuseColor.rgb *= 0.80 + 0.40 * gM.b; diffuseColor.rgb += vec3(0.020, 0.020, 0.019) * eg + vec3(0.022) * gF.g * gM.b; gR = mix(0.92 + 0.22 * gF.r, 0.72, max(eg * 0.7, smoothstep(0.62, 0.9, gM.b) * 0.5)); gSkH = gF.r * 0.00024;`,
  paint: `float eg = smoothstep(0.66, 0.96, vGE * (0.44 + 0.80 * gM.b) + (gF.r - 0.5) * 0.5), sc = (gF.g * 0.7 + gM.g * 0.2) * smoothstep(0.45, 0.75, gM.b);
    diffuseColor.rgb *= 0.78 + 0.42 * gM.b; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.044, 0.042), clamp(eg * 0.8 + sc * 0.5, 0.0, 1.0)); gR = mix(0.95 + 0.2 * gF.r, 0.75, smoothstep(0.6, 0.9, gM.b) * 0.6); gSkH = gF.r * 0.00016;`,
  wood: `float po; diffuseColor.rgb = gWood(vGP, gSkW, diffuse, po); float eg = smoothstep(0.5, 1.0, vGE * (0.4 + 0.9 * gM.b));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + vec3(0.012, 0.007, 0.003), eg * 0.6) * (1.0 - 0.4 * gM.g * gM.b); gR = mix(1.12, 0.82, po) * mix(1.12, 0.88, gM.b); gSkH = po * 0.00022;`,
  rubber: `diffuseColor.rgb *= 0.8 + 0.4 * gM.b; gR = 0.95 + 0.1 * gF.r; gSkH = gF.r * 0.0003;`,
};
function gunSkin(m, kind) {
  m.userData.gk = kind; m.extensions = { derivatives: true };
  m.onBeforeCompile = sh => {
    sh.uniforms.gT = { value: gunDetailTex() };
    sh.vertexShader = GSK_V + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGP = position; vGN = normal; vGE = ae;');
    sh.fragmentShader = GSK_F + sh.fragmentShader
      .replace('#include <map_fragment>', `gSkW = pow(abs(normalize(vGN)), vec3(6.0)); gSkW /= gSkW.x + gSkW.y + gSkW.z; vec3 gF = gTri(${kind === 'poly' ? '9.0' : '13.0'}), gM = gTri(3.1); float gR = 1.0, gMe = metalness;\n${GSK_KIND[kind]}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness * gR, 0.14, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMe;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = gBump(normal, -vViewPosition, gSkH);');
  };
  m.customProgramCacheKey = () => 'gunSkin' + kind; return m;
}
// 隊友手上 / 地上的槍:整把一次繪製,金屬度、粗糙度、材質種類放在頂點 (am) 裡
function gunWorldSkin(m) {
  m.onBeforeCompile = sh => {
    sh.uniforms.gT = { value: gunDetailTex() };
    sh.vertexShader = 'attribute vec3 am; varying vec3 vAM;\n' + GSK_V + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGP = position; vGN = normal; vGE = ae; vAM = am;');
    sh.fragmentShader = 'varying vec3 vAM;\n' + GSK_F + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 gA = abs(vGN); vec2 gu = gA.x > gA.y && gA.x > gA.z ? vGP.zy : gA.y > gA.z ? vGP.zx : vGP.xy; vec3 gM = texture2D(gT, gu * 3.1).rgb; float gR = mix(1.15, 0.85, gM.b), gMe = vAM.x;
        if (vAM.z > 1.5) { float po; diffuseColor.rgb = gWood(vGP, gA, vColor, po); }
        else { diffuseColor.rgb *= 0.76 + 0.48 * gM.b; float bare = vAM.z * clamp(smoothstep(0.5, 0.92, vGE * (0.52 + 0.8 * gM.b)) * 0.7 + gM.g * gM.b * 0.4, 0.0, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34), bare); gR = mix(gR, 0.7, bare); gMe = mix(gMe, 1.0, bare); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vAM.y * gR, 0.14, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMe;');
  };
  m.customProgramCacheKey = () => 'gunWorld'; return m;
}
// ---------- 幾何 ----------
// 兩端倒角的圓柱 (軸向 +y);倒角處標記為磨損邊
function bevelCyl(rt, rb, len, seg) {
  const b = Math.min(0.0016, len * 0.22, Math.min(rt, rb) * 0.22), k = Math.min(0.003, len * 0.2), P = [], N = [], A = [], U = [], I = [], sl = (rb - rt) / len;
  const at = y => rt + (rb - rt) * (0.5 - y / len), h = len / 2, w = seg + 1;
  const ring = (r, y, nr, ny, e) => { const l = Math.hypot(nr, ny) || 1; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, s = Math.sin(a), c = Math.cos(a); P.push(r * s, y, r * c); N.push(nr / l * s, ny / l, nr / l * c); A.push(e); U.push(i / seg, y / len + 0.5); } return P.length / 3 - w; };
  const join = (a, c) => { for (let i = 0; i < seg; i++) I.push(a + i, c + i, a + i + 1, c + i, c + i + 1, a + i + 1); };
  const T0 = ring(at(h) - b, h, 0.7, 0.9, 0.9), T1 = ring(at(h - b), h - b, 1, sl + 0.25, 1), T2 = ring(at(h - b - k), h - b - k, 1, sl, 0), B2 = ring(at(-h + b + k), -h + b + k, 1, sl, 0), B1 = ring(at(-h + b), -h + b, 1, sl - 0.25, 1), B0 = ring(at(-h) - b, -h, 0.7, -0.9, 0.9);
  join(T0, T1); join(T1, T2); join(T2, B2); join(B2, B1); join(B1, B0);
  for (const s of [1, -1]) { const o = ring((s > 0 ? at(h) : at(-h)) - b, s * h, 0, s, 0.55); P.push(0, s * h, 0); N.push(0, s, 0); A.push(0); U.push(0.5, 0.5); const c = P.length / 3 - 1; for (let i = 0; i < seg; i++) s > 0 ? I.push(o + i, o + i + 1, c) : I.push(o + i + 1, o + i, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('ae', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I); return g;
}
// 擠出件:夾角小的相鄰面共用法線,倒角才會圓
function creaseNormals(g, cosMin = 0.72) {
  const p = g.attributes.position, n = g.attributes.normal, H = new Map(), key = i => Math.round(p.getX(i) * 2e4) + ',' + Math.round(p.getY(i) * 2e4) + ',' + Math.round(p.getZ(i) * 2e4);
  for (let i = 0; i < p.count; i++) { const k = key(i); let a = H.get(k); if (!a) H.set(k, a = []); a.push(i); }
  const src = n.array.slice();
  for (const a of H.values()) for (const i of a) { let x = 0, y = 0, z = 0; for (const j of a) { const d = src[i * 3] * src[j * 3] + src[i * 3 + 1] * src[j * 3 + 1] + src[i * 3 + 2] * src[j * 3 + 2]; if (d > cosMin) { x += src[j * 3]; y += src[j * 3 + 1]; z += src[j * 3 + 2]; } } const l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); }
}
// 模板完成:同名同材質的零件併成一個網格 (頂點即槍身座標),繪製次數大減;會動的零件仍各自獨立
function gunFinish(G) {
  const B = new Map(), rest = [];
  for (const o of G.children.slice()) {
    if (!o.isMesh) { if (o.children.length) gunFinish(o); rest.push(o); continue; }
    const k = o.name + '|' + o.material.uuid + '|' + (o.userData.fine ? 1 : 0); let a = B.get(k); if (!a) B.set(k, a = []); a.push(o);
  }
  G.children.length = 0;
  for (const a of B.values()) {
    const L = a.map(o => {
      o.updateMatrix(); const s = o.geometry, ex = s.type === 'ExtrudeGeometry' || s.type === 'ExtrudeBufferGeometry', g = s.index ? s.toNonIndexed() : s.clone();
      if (ex) { creaseNormals(g); const q = s.attributes.normal, e = new Float32Array(q.count); for (let i = 0; i < q.count; i++) { const z = Math.abs(q.getZ(i)); e[i] = z > 0.08 && z < 0.985 ? 0.8 : 0; } g.setAttribute('ae', new THREE.BufferAttribute(e, 1)); }
      g.applyMatrix4(o.matrix); return g;
    });
    let n = 0; for (const g of L) n += g.attributes.position.count;
    const out = new THREE.BufferGeometry();
    for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2], ['ae', 1]]) { const v = new Float32Array(n * s); let i = 0; for (const g of L) { const t = g.attributes[k]; if (t) v.set(t.array, i); i += g.attributes.position.count * s; } out.setAttribute(k, new THREE.BufferAttribute(v, s)); }
    out.computeBoundingSphere(); const m = new THREE.Mesh(out, a[0].material); m.name = a[0].name; if (a[0].userData.fine) m.userData.fine = 1; G.add(m);
  }
  for (const o of rest) { o.parent = null; G.add(o); }
  return G;
}
// 刻字 / 印字:半透明薄片貼在機匣側面
const GDECAL = new Map();
function gunMark(txt, col = '#b9b7ae') {
  const k = txt + col; let m = GDECAL.get(k); if (m) return m;
  const L = txt.split('\n'), c = makeCanvas(512, 64 * L.length), g = c.getContext('2d'); g.font = '600 40px "Arial Narrow", Arial, sans-serif'; g.textBaseline = 'middle'; g.fillStyle = col;
  let w = 0; L.forEach((s, i) => { g.fillText(s, 4, 34 + i * 64, 504); w = Math.max(w, Math.min(504, g.measureText(s).width)); });
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { g.globalAlpha = Math.random() * 0.8; g.fillRect(Math.random() * 512, Math.random() * c.height, 1 + Math.random() * 5, 1 + Math.random() * 2); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = MAX_ANISO; m = std({ map: t, transparent: true, opacity: 0.62, roughness: 0.6, metalness: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.userData.asp = 512 / (64 * L.length); GDECAL.set(k, m); return m;
}
