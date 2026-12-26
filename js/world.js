'use strict';
// ======================================================================
//  世界:沙漠2 (de_dust2 風格) 大型地圖、天空、環境光、靜態合批、碰撞格、導航網格
// ======================================================================
const boxes = [];
let BSPW = null; // 原版 BSP 地圖啟用時不為 null (見 bsp.js)
const FLOOR = { min: { x: -1200, y: -3, z: -1200 }, max: { x: 1200, y: 0, z: 1200 }, floor: true, mat: 'sand' };
boxes.push(FLOOR);
const MATS = {};
const TEXSCALE = { wall: 3, wall2: 3, concrete: 3, trim: 3, crate: 0, container: 2.5 };

function pbr(t, o = {}) { return std(Object.assign({ map: t.map, normalMap: t.normalMap || null, roughnessMap: t.roughnessMap || null, roughness: 1 }, o)); }
// 烘焙一次斑駁、水痕及細砂，牆面用世界高度控制牆腳的受潮範圍。
function facadeWear() {   // 開機時算一次就好,之後共用 (重算要 1 秒,進場會停住)
  if (facadeWear.fn) return facadeWear.fn;
  const n = 256, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4, u = x / n, v = y / n;
    data[i] = fbm(u, v, 4, 6, 35) * 255;
    data[i + 1] = fbm(u, v, 32, 4, 42, 4) * 255;
    data[i + 2] = fbm(u, v, 64, 3, 19) * 255;
    data[i + 3] = 255;
  }
  const wear = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  wear.wrapS = wear.wrapT = THREE.RepeatWrapping;
  wear.generateMipmaps = true; wear.minFilter = THREE.LinearMipmapLinearFilter;
  wear.magFilter = THREE.LinearFilter; wear.needsUpdate = true;
  return facadeWear.fn = shader => {
    shader.uniforms.wearMap = { value: wear };
    shader.vertexShader = 'varying vec3 vFacade;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vFacade = (modelMatrix * vec4(position, 1.0)).xyz;`);
    shader.fragmentShader = 'uniform sampler2D wearMap; varying vec3 vFacade;\n' + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec2 wallUV = vec2(vFacade.x + vFacade.z, vFacade.y) * 0.137;
      vec3 patina = texture2D(wearMap, wallUV).rgb;
      float damp = 1.0 - smoothstep(0.08, 0.25 + patina.r * 1.45, vFacade.y);
      float drip = smoothstep(0.56, 0.84, patina.g + 0.24 * (patina.b - 0.5));
      diffuseColor.rgb *= 0.83 + 0.32 * patina.r + 0.12 * (patina.b - 0.5);
      diffuseColor.rgb *= 1.0 - vec3(0.24, 0.28, 0.31) * (damp + drip * 0.58);
    `);
  };
}
function buildMaterials() {
  MATS.wall = pbr(TEX.wall, { vertexColors: true });
  MATS.wall2 = pbr(TEX.wall2, { vertexColors: true });
  MATS.concrete = pbr(TEX.concrete, { vertexColors: true });
  MATS.trim = pbr(TEX.concrete, { color: 0xf6e9d0, vertexColors: true });
  const weathering = facadeWear();
  for (const m of [MATS.wall, MATS.wall2, MATS.concrete]) m.onBeforeCompile = weathering;
  MATS.crate = pbr(TEX.crate, { vertexColors: true });
  MATS.container = pbr(TEX.container, { metalness: 0.45, vertexColors: true });
  MATS.ground = pbr(TEX.ground, { normalScale: new THREE.Vector2(1.2, 1.2) });
  MATS.door = pbr(TEX.door, {});
  MATS.wood = pbr(TEX.wood, {});
  MATS.barrelR = pbr(TEX.barrelR, { metalness: 0.45 });
  MATS.barrelB = pbr(TEX.barrelB, { metalness: 0.45 });
  MATS.carPaint = pbr(TEX.carPaint, { metalness: 0.4 });
  MATS.metalCap = std({ color: 0x4a4744, metalness: 0.7, roughness: 0.55 });
  MATS.burlap = pbr(TEX.burlap, {});
  MATS.dark = std({ color: 0x0b0b0b, roughness: 1 });
  MATS.glass = std({ color: 0x141a20, metalness: 0.9, roughness: 0.12, envMapIntensity: 1.2 });
  MATS.tire = std({ color: 0x151515, roughness: 0.95 });
  MATS.cloth = std({ map: TEX.cloth, roughness: 0.95, side: THREE.DoubleSide });
  MATS.ac = std({ color: 0xbdb7aa, metalness: 0.4, roughness: 0.55 });
  MATS.grille = std({ color: 0x262626, metalness: 0.6, roughness: 0.5 });
  MATS.pipe = std({ color: 0x6b6158, metalness: 0.6, roughness: 0.6 });
  MATS.rock = std({ map: TEX.ground.map, color: 0xb5a385, roughness: 0.95, flatShading: true });
  MATS.far = std({ map: TEX.wall.map, color: 0xe6d6ba, roughness: 1, envMapIntensity: 0.6 });
  MATS.mount = std({ color: 0x9c8664, roughness: 1, flatShading: true });
  MATS.lamp = std({ color: 0x222222, metalness: 0.6, roughness: 0.4 });
  MATS.bulb = std({ color: 0xffe2a0, emissive: 0xffc860, emissiveIntensity: 1.5 });
  MATS.signA = std({ map: genSign('A', '#b3261e'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, roughness: 0.9 });
  MATS.signB = std({ map: genSign('B', '#b3261e'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, roughness: 0.9 });
  MATS.wire = new THREE.LineBasicMaterial({ color: 0x141414 }); MATS.wire.color.convertSRGBToLinear();
}

// ---------- 天空 ----------
const SKY_VS = `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FS = `
uniform vec3 sunDir, zen, hor, gnd, glow, cld, cldLit; uniform float glowI, cldK, skyTime; varying vec3 vP;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * n2(p); p *= 2.03; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vP); float h = d.y;
  vec3 col = h > 0.0 ? mix(hor, zen, pow(clamp(h, 0.0, 1.0), 0.5)) : mix(hor, gnd, pow(clamp(-h, 0.0, 1.0), 0.35));
  float s = max(dot(d, sunDir), 0.0);
  col += glow * (pow(s, 6.0) * 0.22 + pow(s, 2.0) * 0.12 * (glowI - 1.0)) * glowI + glow * pow(s, 90.0) * 0.4 * glowI;
  float transmission = 1.0;
  if (h > 0.0) {
    vec2 p = d.xz / (h + 0.12) * 1.25 + vec2(0.004, 0.0015) * skyTime;
    float c = fbm(p + vec2(3.0, 1.0)) * 0.7 + fbm(p * 3.0) * 0.3;
    float cover = smoothstep(0.48 - cldK * 0.16, 0.71, c) * smoothstep(0.0, 0.18, h);
    float edge = 1.0 - smoothstep(0.38, 0.68, c);
    vec3 clouds = mix(cld, cldLit, pow(s, 3.0) * (0.42 + 0.58 * edge));
    col = mix(col, clouds * (0.82 + edge * 0.32), cover);
    transmission = (1.0 - cover * 0.92) * glowI * glowI;
  }
  col += glow * smoothstep(0.99986, 0.99997, s) * 7.0 * transmission;
  col = mix(col, hor, exp(-abs(h) * 14.0) * 0.3);
  gl_FragColor = vec4(col, 1.0);${LIN_OUT}
  ${HDR_OK ? 'gl_FragColor.rgb *= 1.15;' : ''}
}`;
let sky = null;
function buildSky() {
  const u = SKY_U = { skyTime: { value: 0 }, sunDir: { value: SUN_DIR }, glowI: { value: 1 }, cldK: { value: 0 } };
  for (const k of ['zen', 'hor', 'gnd', 'glow', 'cld', 'cldLit']) u[k] = { value: new V3() };
  sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({ uniforms: u, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
  // loadBuiltinMap 套用選定的天空，避免先烘焙一份未使用的預設環境。
  vmScene.environment = buildStudioEnv();
}
// 天空配色 (預設白天藍天;地圖主題可給 sky:{...} 改成黃昏等)
const SKY_DAY = { zen: [0.17, 0.37, 0.7], hor: [0.74, 0.8, 0.86], gnd: [0.62, 0.55, 0.45], glow: [1, 0.85, 0.6], glowI: 1, cld: [0.86, 0.88, 0.92], cldLit: [1, 0.97, 0.9], cldK: 0 };
let SKY_U = null, SKY_ENV_KEY = '';
function setSkyPalette(p) {
  if (!SKY_U) return;
  p = Object.assign({}, SKY_DAY, p || {});
  for (const k of ['zen', 'hor', 'gnd', 'glow', 'cld', 'cldLit']) SKY_U[k].value.set(p[k][0], p[k][1], p[k][2]);
  SKY_U.glowI.value = p.glowI; SKY_U.cldK.value = p.cldK;
  const key = JSON.stringify(p) + SUN_DIR.toArray().map(v => v.toFixed(2));
  if (key !== SKY_ENV_KEY) { SKY_ENV_KEY = key; buildSkyEnv(p.zen, p.hor, p.gnd[0] > 0.55 ? [0.52, 0.42, 0.3] : p.gnd, p.glow, p.glowI); }
}
function buildSkyEnv(zen, hor, gnd, gl = [1, 0.9, 0.75], gi = 1) {
  const W = 256, H = 128, c = makeCanvas(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const el = (0.5 - (y + 0.5) / H) * Math.PI, az = ((x + 0.5) / W - 0.5) * TAU;
    const dx = Math.cos(el) * Math.cos(az), dy = Math.sin(el), dz = Math.cos(el) * Math.sin(az);
    const col = dy > 0 ? hor.map((h, i) => h + (zen[i] - h) * Math.pow(dy, 0.5)) : hor.map((h, i) => h + (gnd[i] - h) * Math.pow(-dy, 0.3));
    const s = Math.max(0, dx * SUN_DIR.x + dy * SUN_DIR.y + dz * SUN_DIR.z), glow = (Math.pow(s, 6) * 0.25 + Math.pow(s, 60) * 0.5) * gi, j = (y * W + x) * 4;
    d[j] = Math.min(255, (col[0] + glow * gl[0]) * 255); d[j + 1] = Math.min(255, (col[1] + glow * gl[1]) * 255); d[j + 2] = Math.min(255, (col[2] + glow * gl[2]) * 255); d[j + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const et = new THREE.CanvasTexture(c); et.mapping = THREE.EquirectangularReflectionMapping; et.encoding = THREE.sRGBEncoding;
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromEquirectangular(et);
  if (scene.environment && scene.environment !== rt.texture) scene.environment.dispose();
  scene.environment = rt.texture; pm.dispose(); et.dispose();
}
// 第一人稱槍械用的「攝影棚」環境光:中性灰的房間 + 幾塊柔光燈箱,金屬面會有乾淨俐落的高光,不會整把槍反射成天空藍
let STUDIO_ENV = null;
function buildStudioEnv() {
  if (STUDIO_ENV) return STUDIO_ENV;
  const s = new THREE.Scene(), box = new THREE.BoxGeometry(1, 1, 1);
  const panel = (r, g, b, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); s.add(m); };
  const room = new THREE.Mesh(new THREE.BoxGeometry(14, 8, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.16, 0.16, 0.17), side: THREE.BackSide })); s.add(room);
  panel(0.07, 0.065, 0.06, 0, -3.9, 0, 14, 0.1, 14);                   // 地板偏暗暖
  panel(6.0, 5.4, 4.6, -2.5, 3.8, 1.5, 4, 0.1, 2.5);                    // 主燈 (左上,暖)
  panel(2.2, 2.5, 3.0, 6.8, 1.0, -1, 0.1, 3.5, 0.9);                    // 右側長條燈 (冷)
  panel(3.0, 2.8, 2.6, -1, 1.5, -6.8, 5, 1.2, 0.1);                     // 背後輪廓光
  panel(0.9, 0.85, 0.8, 0, 0.5, 6.8, 6, 2, 0.1);                        // 前方補光
  const pm = new THREE.PMREMGenerator(renderer); STUDIO_ENV = pm.fromScene(s, 0.035).texture; pm.dispose();
  return STUDIO_ENV;
}

// ======================================================================
//  靜態合批:把所有不會動的網格依材質合併成少數幾個大網格 (大幅減少繪製呼叫)
// ======================================================================
const STATIC = new Map();
function addStatic(geo, mat) { if (!STATIC.has(mat)) STATIC.set(mat, []); STATIC.get(mat).push(geo); }
function bakeObject(obj) {
  obj.updateMatrixWorld(true);
  obj.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material)) { const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); addStatic(g, o.material); } });
}
function mergeGeos(list) {
  let n = 0;
  const gs = list.map(g => { const ng = g.index ? g.toNonIndexed() : g; n += ng.attributes.position.count; return ng; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of gs) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3); else col.fill(1, o * 3, (o + c) * 3);
    o += c;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  m.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); m.setAttribute('color', new THREE.BufferAttribute(col, 3));
  m.computeBoundingSphere();
  return m;
}
function flushStatic() {
  const cells = [];
  if (cullBig()) { const c = new THREE.Vector3(); for (const [mat, list] of STATIC) { const by = new Map(), few = list.length < 4 || list.reduce((n, g) => n + (g.index ? g.index.count : g.attributes.position.count) / 3, 0) < 3000; for (const g of list) { g.computeBoundingBox(); g.boundingBox.getCenter(c); const k = few ? '' : cullKey(c.x, c.z, 130); if (!by.has(k)) by.set(k, []); by.get(k).push(g); } for (const l of by.values()) cells.push([mat, l]); } } else cells.push(...STATIC);   // 長地圖:面數多的切成 130 公尺一格 (切太細反而增加繪製次數)
  for (const [mat, list] of cells) {
    if (!mat.vertexColors) { mat.vertexColors = true; mat.needsUpdate = true; }
    const mesh = new THREE.Mesh(mergeGeos(list), mat);
    mesh.castShadow = !mat.transparent; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    scene.add(mesh);
  }
  STATIC.clear();
}

// ---------- 方塊幾何:世界座標 UV + 頂點環境遮蔽 ----------
function mapGeo(w, h, d, cx, cy, cz, scale, ao) {
  const hs = ao ? Math.max(1, Math.min(12, Math.ceil(h / 0.8))) : 1;
  const g = new THREE.BoxGeometry(w, h, d, 1, hs, 1);
  const P = g.attributes.position, Nn = g.attributes.normal, U = g.attributes.uv, col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const wx = P.getX(i) + cx, wy = P.getY(i) + cy, wz = P.getZ(i) + cz, nx = Nn.getX(i), ny = Nn.getY(i);
    if (scale) { let u, v; if (Math.abs(nx) > 0.5) { u = wz; v = wy; } else if (Math.abs(ny) > 0.5) { u = wx; v = wz; } else { u = wx; v = wy; } U.setXY(i, u / scale, v / scale); }
    const a = !ao ? 1 : ny > 0.5 ? 1 : ny < -0.5 ? 0.55 : 0.45 + 0.55 * sst(0, 1.6, wy);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = a;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
// ======================================================================
//  起伏地形 (吃雞地圖):數個平緩山丘相加,建築區自動壓平。坡度控制在可直接走上去的範圍
// ======================================================================
let TERRAIN = null, BLOCK_Y = 0;
const TERRAIN_BOX = { min: { x: -1e4, y: -50, z: -1e4 }, max: { x: 1e4, y: 0, z: 1e4 }, floor: true, terrain: true, mat: 'sand' };
function setTerrain(def) {
  if (!def) { TERRAIN = null; return; }
  const hills = def.hills.map(([x, z, h, r]) => ({ x, z, h, r2: r * r, lim: (2 * r) * (2 * r) }));
  TERRAIN = { hills, flat: def.flat || [], maxH: hills.reduce((m, q) => m + q.h, 0) };
  TERRAIN.palette = def.palette || null; TERRAIN.base = def.base || null;
  const R = Math.max(220, def.extent || 0, ...hills.map(q => Math.max(Math.abs(q.x), Math.abs(q.z)) + 20));
  let mx = 0; for (let x = -R; x <= R; x += 4) for (let z = -R; z <= R; z += 4) mx = Math.max(mx, terrainH(x, z));
  TERRAIN.maxH = mx + 0.05;
}
function terrainH(x, z) {
  const T = TERRAIN; if (!T) return 0;
  let h = 0;
  for (const q of T.hills) { const dx = x - q.x, dz = z - q.z, d2 = dx * dx + dz * dz; if (d2 < q.lim) h += q.h * Math.exp(-2.2 * d2 / q.r2); }
  // base:地圖自訂的大地形 (懸崖、河谷);山丘疊在上面,建築區只壓平山丘的部分
  const b = T.base ? T.base(x, z) : 0;
  if (h < 0.01) return b;
  let f = 1;
  for (const [x1, z1, x2, z2] of T.flat) {
    const ex = Math.max(x1 - x, 0, x - x2), ez = Math.max(z1 - z, 0, z - z2), d = Math.hypot(ex, ez);
    if (d < 16) { const k = Math.max(0, (d - 2) / 14); f = Math.min(f, k * k * (3 - 2 * k)); if (!f) return b; }
  }
  return b + h * f;
}
function terrainNormal(x, z, out = new V3()) { const e = 0.5; return out.set(terrainH(x - e, z) - terrainH(x + e, z), 2 * e, terrainH(x, z - e) - terrainH(x, z + e)).normalize(); }
// 射線與地形:以 1.5 m 步進,找到穿越點後二分
function terrainRay(o, d, maxT) {
  const T = TERRAIN; if (!T) return null;
  let t0 = 0, t1 = maxT;
  if (Math.abs(d.y) > 1e-6) { const tm = (T.maxH - o.y) / d.y; if (d.y > 0) t1 = Math.min(t1, tm); else t0 = Math.max(t0, tm); }
  else if (o.y > T.maxH) return null;
  if (t0 >= t1) return null;
  const st = 1.5; let pt = t0;
  if (o.y + d.y * t0 < terrainH(o.x + d.x * t0, o.z + d.z * t0)) return t0 > 0 ? t0 : null;
  for (let t = t0 + st; ; t += st) {
    const tt = Math.min(t, t1), y = o.y + d.y * tt;
    if (y < terrainH(o.x + d.x * tt, o.z + d.z * tt)) {
      let a = pt, b = tt;
      for (let i = 0; i < 8; i++) { const m = (a + b) / 2; if (o.y + d.y * m < terrainH(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; }
      return a;
    }
    if (tt >= t1) return null;
    pt = tt;
  }
}
function addBlock(x1, z1, x2, z2, h, mat = 'wall', y1 = 0, opt = {}) {
  y1 += BLOCK_Y;
  const b = { min: { x: Math.min(x1, x2), y: y1, z: Math.min(z1, z2) }, max: { x: Math.max(x1, x2), y: y1 + h, z: Math.max(z1, z2) }, mat };
  if (!opt.noCollide) boxes.push(b);
  const w = b.max.x - b.min.x, d = b.max.z - b.min.z, cx = (b.min.x + b.max.x) / 2, cy = y1 + h / 2, cz = (b.min.z + b.max.z) / 2;
  const geo = mapGeo(w, h, d, cx, cy, cz, TEXSCALE[mat] || 0, opt.ao !== false); geo.translate(cx, cy, cz);
  addStatic(geo, MATS[mat]);
  if (opt.trim) addTrim(b);
  return b;
}
function addTrim(b) {
  const e = 0.12, w = b.max.x - b.min.x + 2 * e, d = b.max.z - b.min.z + 2 * e, h = 0.3, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, cy = b.max.y - 0.1;
  const geo = mapGeo(w, h, d, cx, cy, cz, 3, false); geo.translate(cx, cy, cz); addStatic(geo, MATS.trim);
}
function crate(x, z, s = 1.2, y = 0) { return addBlock(x - s / 2, z - s / 2, x + s / 2, z + s / 2, s, 'crate', y); }

// ---------- 裝飾 (先放進 DECOR 群組,最後一次烘焙成靜態網格) ----------
const DECOR = new THREE.Group();
function wallGroup(face, X, along, y0 = 0) {
  const g = new THREE.Group();
  if (face[1] === 'x') g.position.set(X, y0, along); else g.position.set(along, y0, X);
  g.rotation.y = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[face];
  DECOR.add(g); return g;
}
function lb(g, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; }
function rod(g, a, b, r, mat) {
  const dir = new V3().subVectors(b, a), len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(dir, 0.5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), dir.normalize()); g.add(m); return m;
}
function addWindow(face, X, along, y = 3.6) {
  const g = wallGroup(face, X, along);
  lb(g, 1.3, 1.6, 0.08, MATS.wood, 0, y, 0.04);
  lb(g, 1.08, 1.38, 0.03, MATS.dark, 0, y, 0.085);
  lb(g, 0.53, 1.36, 0.04, MATS.door, -0.27, y, 0.11);
  const hinge = new THREE.Group(); hinge.position.set(0.54, y, 0.11); hinge.rotation.y = srange(1.5, 2.1); g.add(hinge);
  lb(hinge, 0.53, 1.36, 0.04, MATS.door, -0.265, 0, 0);
  for (const bx of [0.12, 0.3, 0.46]) lb(g, 0.022, 1.36, 0.022, MATS.metalCap, bx, y, 0.1);
  lb(g, 1.5, 0.1, 0.24, MATS.trim, 0, y - 0.85, 0.08);
  lb(g, 1.5, 0.16, 0.12, MATS.trim, 0, y + 0.87, 0.06);
}
function addDoor(face, X, along, w = 1.7, h = 2.5) {
  const g = wallGroup(face, X, along);
  lb(g, w + 0.36, h + 0.2, 0.1, MATS.trim, 0, (h + 0.2) / 2, 0.05);
  lb(g, w, h, 0.06, MATS.door, 0, h / 2, 0.12);
  lb(g, 0.02, h, 0.02, MATS.dark, 0, h / 2, 0.16);
  for (const s of [-1, 1]) { lb(g, 0.03, 0.18, 0.03, MATS.metalCap, s * 0.08, 1.1, 0.17); for (const yy of [0.4, h - 0.4]) lb(g, 0.3, 0.05, 0.015, MATS.metalCap, s * (w / 2 - 0.16), yy, 0.155); }
}
function addAwning(face, X, along, y, w = 2.6, dep = 1.3) {
  const g = wallGroup(face, X, along), tilt = 0.38;
  const geo = new THREE.PlaneGeometry(w, dep, 12, 4), P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) { const px = P.getX(i), py = P.getY(i); P.setZ(i, -Math.sin((px / w + 0.5) * Math.PI * 6) * 0.025 * (0.5 - py / dep) - Math.sin((py / dep + 0.5) * Math.PI) * 0.06); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, MATS.cloth); m.rotation.x = -Math.PI / 2 + tilt; m.position.set(0, y - Math.sin(tilt) * dep / 2, Math.cos(tilt) * dep / 2); g.add(m);
  for (const s of [-1, 1]) rod(g, new V3(s * w * 0.45, y - 0.75, 0.02), new V3(s * w * 0.45, y - Math.sin(tilt) * dep + 0.02, Math.cos(tilt) * dep - 0.05), 0.018, MATS.pipe);
  lb(g, w, 0.06, 0.06, MATS.wood, 0, y, 0.03);
}
function addAC(face, X, along, y = 2.7) {
  const g = wallGroup(face, X, along);
  lb(g, 0.9, 0.62, 0.5, MATS.ac, 0, y, 0.25);
  const f = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 24), MATS.grille); f.rotation.x = Math.PI / 2; f.position.set(0.14, y, 0.505); g.add(f);
  for (let i = 0; i < 5; i++) lb(g, 0.24, 0.012, 0.01, MATS.grille, -0.27, y - 0.2 + i * 0.1, 0.505);
  for (const s of [-1, 1]) lb(g, 0.05, 0.05, 0.5, MATS.pipe, s * 0.35, y - 0.34, 0.25);
  rod(g, new V3(-0.38, y - 0.3, 0.1), new V3(-0.38, 0.05, 0.1), 0.02, MATS.pipe);
}
function addPipe(face, X, along, h) {
  const g = wallGroup(face, X, along);
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, h, 10), MATS.pipe); p.position.set(0, h / 2, 0.09); g.add(p);
  for (let y = 1; y < h; y += 1.8) lb(g, 0.14, 0.04, 0.1, MATS.pipe, 0, y, 0.05);
}
function addLamp(face, X, along, y = 2.9) {
  const g = wallGroup(face, X, along);
  lb(g, 0.05, 0.05, 0.35, MATS.lamp, 0, y, 0.17);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.12, 14, 1, true), MATS.lamp); shade.position.set(0, y - 0.04, 0.34); g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), MATS.bulb); bulb.position.set(0, y - 0.09, 0.34); g.add(bulb);
}
function addSign(face, X, along, y, mat, size = 2.2) {
  const g = wallGroup(face, X, along);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat); m.position.set(0, y, 0.03); g.add(m);
}
// 半開的木門 (中門、長廊門、B 門)
function addDoorLeaf(x, z, ry, w = 1.8, h = 3.1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; DECOR.add(g);
  lb(g, w, h, 0.08, MATS.door, w / 2, h / 2, 0);
  for (const yy of [0.4, h - 0.4]) lb(g, w * 0.8, 0.06, 0.02, MATS.metalCap, w / 2, yy, 0.05);
}
function addWire(a, b, sag = 0.9) {
  const pts = [];
  for (let i = 0; i <= 20; i++) { const t = i / 20, p = new V3().lerpVectors(a, b, t); p.y -= Math.sin(t * Math.PI) * sag; pts.push(p); }
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), MATS.wire));
}
function addBarrel(x, z, red) {
  boxes.push({ min: { x: x - 0.31, y: 0, z: z - 0.31 }, max: { x: x + 0.31, y: 0.9, z: z + 0.31 }, mat: 'barrel' });
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = srand() * TAU; DECOR.add(g);
  const side = red ? MATS.barrelR : MATS.barrelB;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.88, 22, 1), side); body.position.y = 0.44; g.add(body);
  for (const y of [0.3, 0.59, 0.875]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.302, 0.013, 6, 28), MATS.metalCap); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
}
// 報廢汽車 (碰撞盒 + 車體、車窗、輪胎)
function addCar(x, z, ry) {
  const L = 4.2, Wd = 1.8, ax = Math.abs(Math.sin(ry)) > 0.5, H = ckCar(x, z, ry);
  const s = Math.abs(Math.sin(ry)), c = Math.abs(Math.cos(ry));
  if (Math.min(s, c) < 0.06) { boxes.push({ min: { x: x - (ax ? L : Wd) / 2, y: 0, z: z - (ax ? Wd : L) / 2 }, max: { x: x + (ax ? L : Wd) / 2, y: H, z: z + (ax ? Wd : L) / 2 }, mat: 'barrel', carYaw: ry }); return; }
  // 斜停的車:沿著車身切成幾段小方塊,碰撞才會貼著車子,不會多出看不見的角落
  const n = 9, l = L / n, hx = s * l / 2 + c * (Wd - 0.3) / 2, hz = c * l / 2 + s * (Wd - 0.3) / 2;
  for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * l, X = x + Math.sin(ry) * o, Z = z + Math.cos(ry) * o, q = { min: { x: X - hx, y: 0, z: Z - hz }, max: { x: X + hx, y: H, z: Z + hz }, mat: 'barrel' }; if (i === (n - 1) / 2) q.carYaw = ry; boxes.push(q); }
}
const bagMatrices = [];
function addSandbags(x1, z1, x2, z2, h = 0.85) {
  const by = BLOCK_Y; boxes.push({ min: { x: Math.min(x1, x2), y: by, z: Math.min(z1, z2) }, max: { x: Math.max(x1, x2), y: by + h, z: Math.max(z1, z2) }, mat: 'burlap' });
  const alongX = Math.abs(x2 - x1) > Math.abs(z2 - z1), L = alongX ? Math.abs(x2 - x1) : Math.abs(z2 - z1), T = alongX ? Math.abs(z2 - z1) : Math.abs(x2 - x1);
  const rows = Math.round(h / 0.17), bl = 0.5, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let r = 0; r < rows; r++) for (let k = 0; ; k++) {
    const a = k * bl + (r % 2 ? bl / 2 : bl / 4) + bl / 4; if (a > L - 0.12) break;
    const y = by + 0.085 + r * 0.17;
    const p = alongX ? new V3(Math.min(x1, x2) + a, y, (z1 + z2) / 2) : new V3((x1 + x2) / 2, y, Math.min(z1, z2) + a);
    const s = alongX ? new V3(bl * 0.56, 0.1, T * 0.56) : new V3(T * 0.56, 0.1, bl * 0.56);
    e.set(srange(-0.05, 0.05), srange(-0.1, 0.1), srange(-0.05, 0.05)); q.setFromEuler(e);
    bagMatrices.push(m4.compose(p, q, s).clone());
  }
}
function addPallet(x, z) {
  boxes.push({ min: { x: x - 0.6, y: 0, z: z - 0.5 }, max: { x: x + 0.6, y: 0.14, z: z + 0.5 }, mat: 'wood' });
  const g = new THREE.Group(); g.position.set(x, 0, z); DECOR.add(g);
  for (const zz of [-0.44, 0, 0.44]) lb(g, 1.2, 0.09, 0.1, MATS.wood, 0, 0.045, zz);
  for (let i = 0; i < 6; i++) lb(g, 0.13, 0.025, 1.0, MATS.wood, -0.52 + i * 0.208, 0.1, 0);
}
function addRubble(n) {
  if (!boxes.some(b => !b.floor && b.min.y === 0 && b.max.y - b.min.y >= 3)) return;
  const geo = new THREE.DodecahedronGeometry(1, 0); geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));   // 材質開了頂點顏色,沒有這份資料會整顆變黑
  const im = new THREE.InstancedMesh(geo, MATS.rock, n);
  const tall = boxes.filter(b => !b.floor && b.min.y === 0 && b.max.y - b.min.y >= 3);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new V3(), p = new V3();
  let k = 0, tries = 0;
  while (k < n && tries < n * 30) {
    tries++;
    const b = tall[Math.floor(srand() * tall.length)], side = Math.floor(srand() * 4), off = srange(0.2, 1.1);
    let x, z;
    if (side === 0) { x = b.min.x - off; z = srange(b.min.z, b.max.z); } else if (side === 1) { x = b.max.x + off; z = srange(b.min.z, b.max.z); }
    else if (side === 2) { z = b.min.z - off; x = srange(b.min.x, b.max.x); } else { z = b.max.z + off; x = srange(b.min.x, b.max.x); }
    if (x < MAP.minX || x > MAP.maxX || z < MAP.minZ || z > MAP.maxZ || !isWalkCell(x, z) || !boxFree(x, z, 0.2, 0.01, 0.5)) continue;
    const sc = srange(0.035, 0.17) * (srand() < 0.12 ? 1.8 : 1);
    s.set(sc * srange(0.8, 1.4), sc * srange(0.45, 0.85), sc * srange(0.8, 1.4)); e.set(srange(0, 3), srange(0, 3), srange(0, 3)); q.setFromEuler(e);
    p.set(x, s.y * 0.4, z); im.setMatrixAt(k++, m4.compose(p, q, s));
  }
  im.count = k; im.castShadow = im.receiveShadow = true; scene.add(im);
}

// ======================================================================
//  地圖佈局:可行走區域 (矩形) → 其餘自動生成建築量體
//  北 = -z。T 重生點在南方,CT 在北方;A 點東北、B 點西北
// ======================================================================
const LAYOUT = { x0: -72, z0: -80, w: 144, h: 160, cells: null };
// 以下資料由目前選擇的地圖填入 (見 maps.js 的 applyMapData)
let WALK = [];
const SITES = {}, SPAWN = {}, PTS = {}, RESCUE = {}, HOSTAGE_SPOTS = [];
function isWalkCell(x, z) {
  const cx = Math.floor(x - LAYOUT.x0), cz = Math.floor(z - LAYOUT.z0);
  if (cx < 0 || cz < 0 || cx >= LAYOUT.w || cz >= LAYOUT.h) return false;
  return LAYOUT.cells[cz * LAYOUT.w + cx] === 1;
}
function buildLayout() {
  const { w, h, x0, z0 } = LAYOUT, g = new Uint8Array(w * h);
  for (const [x1, z1, x2, z2] of WALK) for (let z = z1; z < z2; z++) for (let x = x1; x < x2; x++) { const cx = x - x0, cz = z - z0; if (cx >= 0 && cz >= 0 && cx < w && cz < h) g[cz * w + cx] = 1; }
  LAYOUT.cells = g;
  const used = new Uint8Array(w * h), rects = [];
  for (let cz = 0; cz < h; cz++) for (let cx = 0; cx < w; cx++) {
    const i = cz * w + cx; if (g[i] || used[i]) continue;
    let ww = 1; while (cx + ww < w && !g[i + ww] && !used[i + ww] && !(LAYOUT.sx && LAYOUT.sx.includes(x0 + cx + ww))) ww++;
    let hh = 1;
    outer: while (cz + hh < h && !(LAYOUT.sz && LAYOUT.sz.includes(z0 + cz + hh))) { for (let k = 0; k < ww; k++) { const j = (cz + hh) * w + cx + k; if (g[j] || used[j]) break outer; } hh++; }
    for (let a = 0; a < hh; a++) for (let k = 0; k < ww; k++) used[(cz + a) * w + cx + k] = 1;
    rects.push([cx, cz, ww, hh]);
  }
  return rects;
}
// 沿牆面自動擺放窗戶、門、冷氣、管線、壁燈
const streetFronts = [];
function decorateFace(b, face, runs) {
  const H = b.max.y - b.min.y; if (H < 4) return;
  for (const [a0, a1] of runs) {
    if (a1 - a0 < 5) continue;
    const occupied = [];
    streetFronts.push({ b, face, a0, a1, occupied });
    for (let p = a0 + srange(2.5, 4); p < a1 - 2.2; p += srange(6, 10)) {
      const X = face === '-x' ? b.min.x : face === '+x' ? b.max.x : face === '-z' ? b.min.z : b.max.z;
      const r = srand(), nd = typeof MAPDEFS !== 'undefined' && MAPDEFS[game.map] && MAPDEFS[game.map].noDecor;
      if (nd && (face[1] === 'x' ? nd(X, p) : nd(p, X))) continue;
      const decorCount = DECOR.children.length;
      if (r < 0.42 && H >= 6) addWindow(face, X, p, srange(3.4, 4.2));
      else if (r < 0.5 && H >= 5) { addDoor(face, X, p); if (srand() < 0.4) addAwning(face, X, p, 2.95); }
      else if (r < 0.58) addAC(face, X, p, srange(2.5, 3.2));
      else if (r < 0.65) addPipe(face, X, p, Math.min(H, 8));
      else if (r < 0.7) addLamp(face, X, p, 2.9);
      if (MAPDEFS[game.map] && MAPDEFS[game.map].euro) while (DECOR.children.length > decorCount) DECOR.remove(DECOR.children[DECOR.children.length - 1]);   // 歐洲舊城不掛冷氣與鐵窗 (亂數順序不變)
      if (DECOR.children.length !== decorCount) occupied.push({ p, high: r < 0.42 && H >= 6 });
    }
  }
}
function faceRuns(cx, cz, ww, hh, face) {
  const { w, h } = LAYOUT, cells = LAYOUT.cells, runs = [];
  let start = -1;
  const n = face[1] === 'x' ? hh : ww;
  for (let k = 0; k <= n; k++) {
    let open = false;
    if (k < n) {
      let x, z;
      if (face === '-x') { x = cx - 1; z = cz + k; } else if (face === '+x') { x = cx + ww; z = cz + k; }
      else if (face === '-z') { x = cx + k; z = cz - 1; } else { x = cx + k; z = cz + hh; }
      open = x >= 0 && z >= 0 && x < w && z < h && cells[z * w + x] === 1;
    }
    if (open && start < 0) start = k;
    if (!open && start >= 0) { runs.push([start, k]); start = -1; }
  }
  const off = face[1] === 'x' ? LAYOUT.z0 + cz : LAYOUT.x0 + cx;
  return runs.map(([a, b]) => [off + a, off + b]);
}

// 地圖外的城市天際線與遠山
function buildFar(def = {}) {
  for (let i = 0; i < 110; i++) {
    const ang = srand() * TAU, r = srange(90, 170), x = Math.cos(ang) * r, z = Math.sin(ang) * r * 1.05;
    const w = srange(8, 22), d = srange(8, 22), h = srange(10, 28);
    if (def.noCity) break;
    if (Math.abs(x) - w / 2 < 76 && Math.abs(z) - d / 2 < 84) continue;
    if (def.seaSouth && z < -60) continue;
    if (def.farSkip && def.farSkip(x, z)) continue;
    if (def.euro) { euFar(x, z, w, d, 9 + (h - 10) * 0.3, srand() < 0.22); continue; }
    const geo = mapGeo(w, h, d, x, h / 2, z, 4, false); geo.translate(x, h / 2, z); addStatic(geo, MATS.far);
    if (srand() < 0.22) { const dm = new THREE.SphereGeometry(Math.min(w, d) * 0.32, 18, 8, 0, TAU, 0, Math.PI / 2); dm.translate(x, h, z); addStatic(dm, MATS.far); }
  }
  for (const [x, z] of def.noCity ? [] : [[-95, -120], [120, 95], [-130, 60]]) {
    if (def.seaSouth && z < -60) continue;
    if (def.farSkip && def.farSkip(x, z)) continue;
    if (def.euro) { euFarSpire(x, z); continue; }
    const t = new THREE.CylinderGeometry(1.3, 1.6, 36, 12); t.translate(x, 18, z); addStatic(t, MATS.far);
    const bal = new THREE.CylinderGeometry(2.1, 1.5, 1.2, 12); bal.translate(x, 28, z); addStatic(bal, MATS.far);
    const dm = new THREE.ConeGeometry(1.4, 4, 12); dm.translate(x, 38, z); addStatic(dm, MATS.far);
  }
  if (def.noMount) return;
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * TAU + srange(-0.12, 0.12), r = srange(380, 480), h = srange(40, 95);
    const cr = srange(110, 200), geo = new THREE.ConeGeometry(cr, h, 11, 4), P = geo.attributes.position;
    const hs = (x, y, z, s) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + s * 4.1 + i * 9.7) * 43758.5453; return v - Math.floor(v); };
    for (let k = 0; k < P.count; k++) { const x = +P.getX(k).toFixed(3), y = +P.getY(k).toFixed(3), z = +P.getZ(k).toFixed(3); if (y > h / 2 - 0.01) continue; const sc = 0.85 + 0.3 * hs(x, y, z, 1); P.setXYZ(k, x * sc, y + (hs(x, y, z, 2) - 0.5) * 0.16 * h, z * sc); }
    let G = geo;
    if (MAP.maxX - MAP.minX > 260 || MAP.maxZ - MAP.minZ > 260) {   // 長地圖看得到整座山:改成有稜線的山頭,不然像金字塔
      G = new THREE.PlaneGeometry(cr * 2.6, cr * 2.6, 34, 34); G.rotateX(-Math.PI / 2); const Q = G.attributes.position, wv = (x, z, f, k) => 1 - Math.abs(Math.sin(x * f + k + Math.sin(z * f * 0.8 + k * 1.7) * 1.3));
      for (let k = 0; k < Q.count; k++) { const x = Q.getX(k), z = Q.getZ(k), d = Math.hypot(x, z) / (cr * 1.3), e = Math.max(0, 1 - d * d), q = 0.5 + 0.32 * wv(x, z, 0.022, i * 2.1) + 0.2 * wv(z, x, 0.047, i * 3.7) + 0.09 * wv(x, z, 0.11, i); Q.setY(k, -h / 2 - 3 + h * 0.95 * Math.pow(e, 1.35) * q); }
    }
    G.computeVertexNormals();
    const c = new THREE.Mesh(G, MATS.mount); {
      // 大地圖:把山往外推,山腳不能壓進可以走的範圍 (不然東岸會看到一大片灰色)
      const mx = (MAP.minX + MAP.maxX) / 2, mz = (MAP.minZ + MAP.maxZ) / 2, big = MAP.maxX - MAP.minX > 260 || MAP.maxZ - MAP.minZ > 260, ca = Math.cos(a), sa = Math.sin(a);
      let px = ca * r, pz = sa * r;
      if (big) { const hx = (MAP.maxX - MAP.minX) / 2 + cr * 1.2 + 60, hz = (MAP.maxZ - MAP.minZ) / 2 + cr * 1.2 + 60, k = Math.max(r, Math.min(hx / Math.max(1e-3, Math.abs(ca)), hz / Math.max(1e-3, Math.abs(sa)))); px = mx + ca * k; pz = mz + sa * k; }
      c.position.set(px, h / 2 - 6, pz); scene.add(c);
    }
  }
}
// 地面:接觸陰影 + 髒污 + 踩踏路徑
function buildGroundOverlay() {
  const big = MAP.maxX - MAP.minX > 200, W = big && !LITE ? 2048 : 1024, H = W, X0 = MAP.minX - 3, Z0 = MAP.minZ - 3, SX = MAP.maxX - MAP.minX + 6, SZ = MAP.maxZ - MAP.minZ + 6, c = makeCanvas(W, H), g = c.getContext('2d');
  const tx = x => (x - X0) / SX * W, tz = z => (z - Z0) / SZ * H;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < (big ? 700 : 220); i++) {
    const x = srand() * W, y = srand() * H, r = srange(20, 100), a = srange(0.04, 0.12), gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(95,72,45,${a})`); gr.addColorStop(1, 'rgba(95,72,45,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.lineCap = 'round'; g.lineJoin = 'round';
  const routes = MAP_TRAILS || [['tsp', 'longOut', 'longDoors', 'longMid', 'longTop', 'A'], ['tsp', 'midTop', 'mid', 'midDoors', 'ctMid', 'ctsp'], ['mid', 'catBottom', 'cat', 'catTop', 'A'], ['tsp', 'tunOut', 'upTun', 'bExit', 'B'], ['mid', 'lowTun', 'upTun'], ['ctsp', 'ctA', 'A'], ['ctsp', 'bDoors', 'B']];
  for (const r of routes) for (const [wd, al] of [[40, 0.06], [16, 0.07]]) {
    g.strokeStyle = `rgba(90,68,42,${al})`; g.lineWidth = wd; g.beginPath();
    r.filter(k => PTS[k]).forEach((k, i) => { const [x, z] = PTS[k]; i ? g.lineTo(tx(x), tz(z)) : g.moveTo(tx(x), tz(z)); }); g.stroke();
  }
  const grounded = boxes.filter(b => !b.floor && b.min.y < 0.05);
  // 先把所有量體畫在暫存畫布上,再整張模糊一次 (逐一模糊數千個方塊會讓 GPU 逾時重置)
  const tmp = makeCanvas(W, H), tg = tmp.getContext('2d');
  for (const [blur, e, a] of [[5 * W / 1024, 0.2, 0.55], [16 * W / 1024, 0.9, 0.25]]) {
    tg.clearRect(0, 0, W, H); tg.fillStyle = '#000';
    for (const b of grounded) tg.fillRect(tx(b.min.x - e), tz(b.min.z - e), (b.max.x - b.min.x + 2 * e) / SX * W, (b.max.z - b.min.z + 2 * e) / SZ * H);
    g.filter = `blur(${blur}px)`; g.globalAlpha = a; g.drawImage(tmp, 0, 0); g.globalAlpha = 1;
  }
  g.filter = 'none';
  const geo = new THREE.PlaneGeometry(SX, SZ); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: canvasTex(c, { srgb: true, repeat: false }), blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false, toneMapped: false });
  const m = new THREE.Mesh(geo, mat); m.position.set(X0 + SX / 2, 0.002, Z0 + SZ / 2); m.renderOrder = -1; scene.add(m);
}

function buildMap(def) {
  const FS = Math.max(MAP.maxX - MAP.minX, MAP.maxZ - MAP.minZ) > 700 ? 3000 : MAP.maxX - MAP.minX > 450 ? 1700 : MAP.maxX - MAP.minX > 200 ? 1100 : 400, grass = TERRAIN && TERRAIN.palette === 'grass', fg = new THREE.PlaneGeometry(FS, FS); fg.rotateX(-Math.PI / 2);
  const FP = fg.attributes.position, FU = fg.attributes.uv;
  for (let i = 0; i < FP.count; i++) FU.setXY(i, FP.getX(i) / 4, -FP.getZ(i) / 4);
  let fmat = MATS.ground; if (grass) { fmat = MATS.ground.clone(); fmat.color.setRGB(0.36, 0.56, 0.22); }
  const terPal = TERRAIN && PH.ok ? (TERRAIN.palette || 'desert') : null, terMat = terPal ? terrainMat(terPal) : null;
  if (terMat) { fg.computeVertexNormals(); terrainApply(fg, terPal); fmat = terMat; }
  const floor = new THREE.Mesh(fg, fmat); floor.position.y = FLOOR.max.y; floor.receiveShadow = true; floor.renderOrder = -2; scene.add(floor);
  if (TERRAIN) {
    const TSX = MAP.maxX - MAP.minX + 30, TSZ = MAP.maxZ - MAP.minZ + 30, st = def.terStep || (TSX * TSZ > 500000 ? 3 : 2), tg = new THREE.PlaneGeometry(TSX, TSZ, Math.round(TSX / st), Math.round(TSZ / st)); tg.rotateX(-Math.PI / 2);
    tg.translate((MAP.minX + MAP.maxX) / 2, 0, (MAP.minZ + MAP.maxZ) / 2);
    const P = tg.attributes.position, U = tg.attributes.uv;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), h = terrainH(x, z); P.setY(i, h > 0.02 ? h : -0.08); U.setXY(i, x / 4, -z / 4); }
    tg.computeVertexNormals();
    // 依高度與坡度上色:山坡偏草綠、低處維持沙色,邊緣淡入地面
    const col = new Float32Array(P.count * 3), Nn = tg.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i), h = P.getY(i), n = Math.sin(x * 0.37 + z * 0.11) * Math.sin(z * 0.29 - x * 0.07);
      const g = Math.min(1, Math.max(0, (h - 0.25) / 2.2)) * (0.8 + 0.2 * n), rk = Math.min(1, Math.max(0, (0.93 - Nn.getY(i)) * 9));
      let r = 1 - g * 0.5, gg = 1 - g * 0.28, bb = 1 - g * 0.66;
      // 綠地配色:低處草地 (和地面同色),越高越深綠
      if (TERRAIN.palette === 'normandy') {
        // 海灘沙色 → 懸崖草坡 → 內陸綠地;陡坡露出岩土
        const beach = Math.min(1, Math.max(0, (z - 300) / 30)) * Math.min(1, Math.max(0, (4 - h) / 2));
        const gr = 1 - beach, g2 = Math.min(1, Math.max(0, (h - 22) / 10));
        r = beach * 1 + gr * (0.4 - g2 * 0.08 + 0.03 * n); gg = beach * 0.97 + gr * (0.58 - g2 * 0.08 + 0.04 * n); bb = beach * 0.9 + gr * (0.26 - g2 * 0.05);
        r += (0.62 - r) * rk; gg += (0.58 - gg) * rk; bb += (0.5 - bb) * rk;
      } else if (TERRAIN.palette === 'somme') { r = 0.36 + 0.04 * n; gg = 0.3 + 0.03 * n; bb = 0.24; }
      else if (grass) { const g2 = h <= 0.02 ? 0 : Math.min(1, Math.max(0, (h - 0.3) / 6)); r = 0.36 - g2 * 0.12 + 0.02 * n; gg = 0.56 - g2 * 0.14 + 0.03 * n; bb = 0.22 - g2 * 0.08; r += (0.55 - r) * rk; gg += (0.53 - gg) * rk; bb += (0.48 - bb) * rk; }
      r += (0.78 - r) * rk; gg += (0.74 - gg) * rk; bb += (0.7 - bb) * rk;
      col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = bb;
    }
    tg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    let tmat = MATS.ground.clone(); tmat.vertexColors = true;
    if (terMat) { terrainApply(tg, terPal); tg.deleteAttribute('color'); tmat = terMat; }
    const tm = new THREE.Mesh(tg, tmat); tm.receiveShadow = true; tm.renderOrder = -2; scene.add(tm);
  }
  // ---- 建築量體 (由可行走區域的補集自動生成) ----
  streetFronts.length = 0;
  const rects = buildLayout(), { w, h } = LAYOUT;
  for (const [cx, cz, ww, hh] of rects) {
    const border = cx === 0 || cz === 0 || cx + ww === w || cz + hh === h, area = ww * hh;
    const H0 = border ? 12 : area > 300 ? srange(8.5, 11) : srange(6.5, 8.5);
    const x1 = LAYOUT.x0 + cx, z1 = LAYOUT.z0 + cz, H = def.blockH ? def.blockH(x1, z1, ww, hh, H0) : H0;
    const b = addBlock(x1, z1, x1 + ww, z1 + hh, H - FLOOR.max.y, srand() < 0.5 ? 'wall' : 'wall2', FLOOR.max.y, { trim: H > 1 && !def.euro });
    for (const f of ['-x', '+x', '-z', '+z']) decorateFace(b, f, faceRuns(cx, cz, ww, hh, f));
  }
  def.build();
  flushBags();               // 地圖自己沒畫的沙包在這裡補畫,不然會變成看不見的牆
  buildCollisionGrid();
  addRubble(320);
  buildFar(def);
  bakeObject(DECOR); flushStatic(); foliFlush(); grassBuild(terPal);
  if (!def.floorY) buildGroundOverlay();
}

// ======================================================================
//  碰撞格 (加速碰撞查詢)
// ======================================================================
const CG = { size: 8, x0: -88, z0: -96, nx: 22, nz: 24, cells: null, stamp: 0, out: [] };
function buildCollisionGrid() {
  CG.x0 = Math.floor(MAP.minX - 17); CG.z0 = Math.floor(MAP.minZ - 17); CG.nx = Math.ceil((MAP.maxX + 17 - CG.x0) / CG.size); CG.nz = Math.ceil((MAP.maxZ + 17 - CG.z0) / CG.size);
  CG.cells = Array.from({ length: CG.nx * CG.nz }, () => []);
  for (const b of boxes) {
    if (b.floor) continue;
    b._s = 0;
    const x0 = clamp(Math.floor((b.min.x - CG.x0) / CG.size), 0, CG.nx - 1), x1 = clamp(Math.floor((b.max.x - CG.x0) / CG.size), 0, CG.nx - 1);
    const z0 = clamp(Math.floor((b.min.z - CG.z0) / CG.size), 0, CG.nz - 1), z1 = clamp(Math.floor((b.max.z - CG.z0) / CG.size), 0, CG.nz - 1);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) CG.cells[z * CG.nx + x].push(b);
  }
}
function queryBoxes(minx, minz, maxx, maxz) {
  const out = CG.out; out.length = 0; const st = ++CG.stamp;
  const x0 = clamp(Math.floor((minx - CG.x0) / CG.size), 0, CG.nx - 1), x1 = clamp(Math.floor((maxx - CG.x0) / CG.size), 0, CG.nx - 1);
  const z0 = clamp(Math.floor((minz - CG.z0) / CG.size), 0, CG.nz - 1), z1 = clamp(Math.floor((maxz - CG.z0) / CG.size), 0, CG.nz - 1);
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) for (const b of CG.cells[z * CG.nx + x]) if (b._s !== st) { b._s = st; out.push(b); }
  return out;
}
function boxFree(x, z, r, y0, y1) {
  if (BSPW) return bspBoxFree(x, z, r, y0, y1);
  for (const b of queryBoxes(x - r, z - r, x + r, z + r))
    if (b.max.x > x - r && b.min.x < x + r && b.max.z > z - r && b.min.z < z + r && b.max.y > y0 && b.min.y < y1) return false;
  return true;
}
function groundAt(x, z, y) {
  if (BSPW) return bspGroundAt(x, z, y);
  let best = TERRAIN ? terrainH(x, z) : FLOOR.max.y;
  for (const b of queryBoxes(x, z, x, z)) if (x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z && b.max.y <= y + 0.05 && b.max.y > best) best = b.max.y;
  return best;
}
function surfaceUnder(a) {
  if (BSPW) return bspSurface(a);
  const ground = ['town', 'canal', 'harbor', 'portcity', 'tunnel'].includes(game.map) ? 'concrete' : 'sand';
  if (a.pos.y < 0.05) return ground;
  for (const b of queryBoxes(a.pos.x - PR, a.pos.z - PR, a.pos.x + PR, a.pos.z + PR)) {
    if (Math.abs(b.max.y - a.pos.y) > 0.06) continue;
    if (a.pos.x > b.min.x - PR && a.pos.x < b.max.x + PR && a.pos.z > b.min.z - PR && a.pos.z < b.max.z + PR)
      return b.mat === 'crate' || b.mat === 'wood' ? 'wood' : b.mat === 'barrel' || (b.mat && b.mat.startsWith('container')) ? 'metal' : ground;
  }
  return ground;
}
function rayBox(o, d, b, maxT) {
  let tmin = 0, tmax = maxT, ax = -1, sg = 0;
  for (let i = 0; i < 3; i++) {
    const k = i === 0 ? 'x' : i === 1 ? 'y' : 'z', oo = o[k], dd = d[k], mn = b.min[k], mx = b.max[k];
    if (Math.abs(dd) < 1e-9) { if (oo < mn || oo > mx) return null; continue; }
    let t1 = (mn - oo) / dd, t2 = (mx - oo) / dd, s = -1;
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
    if (t1 > tmin) { tmin = t1; ax = i; sg = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  return { t: tmin, ax, sg };
}
// 沿碰撞格走訪射線經過的格子 (2D DDA);fn(b, tExit) 回傳 true 代表停止。射線起點在格外則回傳 false
function gridRay(o, d, maxT, fn, cellDone) {
  const S = CG.size, x = (o.x - CG.x0) / S, z = (o.z - CG.z0) / S;
  if (!CG.cells || x < 0 || z < 0 || x >= CG.nx || z >= CG.nz) return false;
  let ix = Math.floor(x), iz = Math.floor(z);
  const ax = Math.abs(d.x), az = Math.abs(d.z), sx = d.x > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1;
  const tdx = ax > 1e-9 ? S / ax : Infinity, tdz = az > 1e-9 ? S / az : Infinity;
  let tmx = ax > 1e-9 ? (d.x > 0 ? ix + 1 - x : x - ix) * S / ax : Infinity, tmz = az > 1e-9 ? (d.z > 0 ? iz + 1 - z : z - iz) * S / az : Infinity;
  const st = ++CG.stamp;
  for (;;) {
    const tE = Math.min(tmx, tmz);
    for (const b of CG.cells[iz * CG.nx + ix]) if (b._s !== st) { b._s = st; if (fn(b)) return true; }
    if (cellDone && cellDone(tE)) return true;
    if (tE >= maxT) return true;
    if (tmx < tmz) { ix += sx; tmx += tdx; if (ix < 0 || ix >= CG.nx) return true; }
    else { iz += sz; tmz += tdz; if (iz < 0 || iz >= CG.nz) return true; }
  }
}
function rayWorld(o, d, maxT) {
  if (BSPW) return bspRay(o, d, maxT);
  let best = null;
  const test = b => { const h = rayBox(o, d, b, best ? best.t : maxT); if (h && (!best || h.t < best.t)) best = { t: h.t, ax: h.ax, sg: h.sg, box: b }; return false; };
  test(FLOOR);
  if (!gridRay(o, d, maxT, test, tE => best && best.t <= tE)) for (const b of boxes) if (!b.floor) test(b);
  if (TERRAIN && !(best && best.box !== FLOOR && best.t < 0.01)) {
    const tt = terrainRay(o, d, best ? best.t : maxT);
    if (tt != null && (!best || tt < best.t)) { const p = o.x + d.x * tt, q = o.z + d.z * tt; return { t: tt, box: TERRAIN_BOX, n: terrainNormal(p, q) }; }
  }
  if (best) best.n = new V3(best.ax === 0 ? best.sg : 0, best.ax === 1 ? best.sg : best.ax < 0 ? 1 : 0, best.ax === 2 ? best.sg : 0);
  return best;
}
const _losO = new V3(), _losD = new V3();
// 視線 (牆壁與煙霧都會擋住)
function los(x1, y1, z1, x2, y2, z2, ignoreSmoke) {
  _losO.set(x1, y1, z1); _losD.set(x2 - x1, y2 - y1, z2 - z1);
  const len = _losD.length(); if (len < 1e-6) return true; _losD.divideScalar(len);
  if (BSPW) { if (!bspLos(x1, y1, z1, x2, y2, z2)) return false; }
  else {
    let hit = false;
    if (!gridRay(_losO, _losD, len, b => (hit = !!rayBox(_losO, _losD, b, len)))) for (const b of boxes) if (!b.floor && rayBox(_losO, _losD, b, len)) return false;
    if (hit) return false;
    if (TERRAIN && terrainRay(_losO, _losD, len) != null) return false;
  }
  if (!ignoreSmoke && typeof smokeBlocks === 'function' && smokeBlocks(_losO, _losD, len)) return false;
  return true;
}

// ======================================================================
//  導航網格 (考慮高度:樓梯、平台都能走)
// ======================================================================
const NAV = { nodes: [], step: 2, cols: 0, rows: 0, grid: [] };
function navGround(x, z, ref) { return groundAt(x, z, ref + 0.5); }
function navEdgeOK(a, b) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / 0.4));
  let hy = a.y;
  for (let i = 1; i <= n; i++) {
    const t = i / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
    const gy = navGround(x, z, hy);
    if (Math.abs(gy - hy) > 0.46) return false;
    if (!boxFree(x, z, 0.42, gy + 0.47, gy + 1.7)) return false;
    hy = gy;
  }
  return Math.abs(hy - b.y) < 0.1;
}
function buildNav() {
  const s = NAV.step, x0 = MAP.minX + 1, z0 = MAP.minZ + 1;
  NAV.cols = Math.floor((MAP.maxX - 1 - x0) / s) + 1; NAV.rows = Math.floor((MAP.maxZ - 1 - z0) / s) + 1;
  NAV.grid = new Array(NAV.cols * NAV.rows).fill(null);
  for (let iz = 0; iz < NAV.rows; iz++) for (let ix = 0; ix < NAV.cols; ix++) {
    const x = x0 + ix * s, z = z0 + iz * s;
    if (!isWalkCell(x, z)) continue;
    const y = topGround(x, z);
    if (boxFree(x, z, 0.5, y + 0.47, y + 1.7)) { const n = { x, y, z, i: NAV.nodes.length, n: [] }; NAV.nodes.push(n); NAV.grid[iz * NAV.cols + ix] = n; }
  }
  const dirs = [[1, 0], [0, 1], [1, 1], [-1, 1]];
  for (let iz = 0; iz < NAV.rows; iz++) for (let ix = 0; ix < NAV.cols; ix++) {
    const a = NAV.grid[iz * NAV.cols + ix]; if (!a) continue;
    for (const [dx, dz] of dirs) {
      const jx = ix + dx, jz = iz + dz; if (jx < 0 || jz < 0 || jx >= NAV.cols || jz >= NAV.rows) continue;
      const b = NAV.grid[jz * NAV.cols + jx]; if (!b) continue;
      if (navEdgeOK(a, b) && navEdgeOK(b, a)) { const c = Math.hypot(a.x - b.x, a.z - b.z, (a.y - b.y) * 2); a.n.push([b.i, c]); b.n.push([a.i, c]); }
    }
  }
  NAV.gridN = NAV.nodes.length;
  // 連通區塊:到不了的目標直接改找同一區塊裡最近的點,不必把整張圖搜過一遍
  let cid = 0; for (const n of NAV.nodes) n.c = -1;
  for (const n0 of NAV.nodes) {
    if (n0.c >= 0) continue; n0.c = cid; const st = [n0];
    while (st.length) { const a = st.pop(); for (const [j] of a.n) { const b = NAV.nodes[j]; if (b.c < 0) { b.c = cid; st.push(b); } } }
    cid++;
  }
}
// 在格子上找離 (x,z) 最近、屬於區塊 c 的節點
function navNearInComp(x, z, c, maxR = 30) {
  if (!NAV.gridN || NAV.gridN !== NAV.nodes.length) return null;
  const s = NAV.step, cx = Math.round((x - (MAP.minX + 1)) / s), cz = Math.round((z - (MAP.minZ + 1)) / s);
  for (let r = 0; r <= maxR; r++) {
    let best = null, bd = 1e18;
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
      const jx = cx + dx, jz = cz + dz; if (jx < 0 || jz < 0 || jx >= NAV.cols || jz >= NAV.rows) continue;
      const n = NAV.grid[jz * NAV.cols + jx]; if (!n || n.c !== c) continue;
      const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = n; }
    }
    if (best) return best;
  }
  return null;
}
function nearestNode(x, z, y = 0) {
  const cand = [];
  if (NAV.gridN && NAV.gridN === NAV.nodes.length) {
    // 大地圖:直接查格子,不用掃全部節點
    const s = NAV.step, cx = Math.round((x - (MAP.minX + 1)) / s), cz = Math.round((z - (MAP.minZ + 1)) / s), R = Math.ceil(8 / s);
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const jx = cx + dx, jz = cz + dz; if (jx < 0 || jz < 0 || jx >= NAV.cols || jz >= NAV.rows) continue;
      const n = NAV.grid[jz * NAV.cols + jx]; if (!n || !n.n.length) continue;
      const d = (n.x - x) ** 2 + (n.z - z) ** 2 + ((n.y - y) * 3) ** 2; if (d < 64) cand.push([d, n]);
    }
    if (!cand.length) for (let r = R + 1; r < Math.max(NAV.cols, NAV.rows); r++) {
      let best = null, bd = 1e18;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
        const jx = cx + dx, jz = cz + dz; if (jx < 0 || jz < 0 || jx >= NAV.cols || jz >= NAV.rows) continue;
        const n = NAV.grid[jz * NAV.cols + jx]; if (!n || !n.n.length) continue;
        const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = n; }
      }
      if (best) return best;
    }
  } else for (const n of NAV.nodes) { if (!n.n.length) continue; const d = (n.x - x) ** 2 + (n.z - z) ** 2 + ((n.y - y) * 3) ** 2; if (d < 64) cand.push([d, n]); }
  cand.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < Math.min(cand.length, 8); i++) if (Math.abs(cand[i][1].y - y) < 0.6 && sweepFree(x, z, cand[i][1].x, cand[i][1].z, 0.3, y)) return cand[i][1];
  if (cand.length) return cand[0][1];
  let best = null, bd = 1e18;
  for (const n of NAV.nodes) { if (!n.n.length) continue; const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = n; } }
  return best;
}
function sweepFree(x1, z1, x2, z2, r, y = 0) {
  const d = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.ceil(d / 0.45));
  for (let i = 0; i <= n; i++) { const t = i / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t; if (!boxFree(x, z, r, y + 0.47, y + 1.7)) return false; }
  return true;
}
function areaFree(x, z, r, y = 0) { return boxFree(x, z, r, y + 0.47, y + 1.7); }
// 某點最上層可站立的高度
function topGround(x, z) {
  if (BSPW) return bspTopGround(x, z);
  // 多層站區以樓面為基準，避免下層的尋路點落在警衛室屋頂。
  const nb = LAYOUT.navBase;   // 分上下層的地圖 (雲嶺水庫):每一區的地面高度
  const base = nb ? nb(x, z) : FLOOR.max.y < 0 ? FLOOR.max.y * clamp((z - 36) / 18, 0, 1) : terrainH(x, z);
  return groundAt(x, z, base + 2.2);
}
const FPBUF = { g: null, came: null, closed: null };
function findPath(sx, sz, tx, tz, sy = 0, ty = null) {
  const s = nearestNode(sx, sz, sy);
  let t = nearestNode(tx, tz, ty == null ? topGround(tx, tz) : ty);
  if (!s || !t) return [{ x: tx, z: tz }];
  if (s.c != null && t.c != null && s.c !== t.c) {
    // 目標在走不到的地方 (例如被建築圍住):改走到同一區塊裡離目標最近的點
    const alt = navNearInComp(tx, tz, s.c); if (!alt) return [{ x: tx, z: tz }];
    t = alt; tx = alt.x; tz = alt.z;
  }
  const n = NAV.nodes.length;
  if (!FPBUF.g || FPBUF.g.length !== n) { FPBUF.g = new Float32Array(n); FPBUF.came = new Int32Array(n); FPBUF.closed = new Uint8Array(n); }
  const g = FPBUF.g.fill(1e9), came = FPBUF.came.fill(-1), closed = FPBUF.closed.fill(0), heap = [];
  const push = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  g[s.i] = 0; push(Math.hypot(s.x - t.x, s.z - t.z), s.i);
  let found = false;
  const pen = NAV.pen && NAV.penFor === NAV.nodes ? NAV.pen : null;     // 地圖自訂的通行懲罰 (例如鐵絲網)
  while (heap.length) {
    const [, i] = pop(); if (closed[i]) continue; closed[i] = 1;
    if (i === t.i) { found = true; break; }
    for (const [j, c] of NAV.nodes[i].n) {
      if (closed[j]) continue;
      const ng = g[i] + c + (pen ? pen[j] : 0);
      if (ng < g[j]) { g[j] = ng; came[j] = i; const b = NAV.nodes[j]; push(ng + Math.hypot(b.x - t.x, b.z - t.z), j); }
    }
  }
  const path = [{ x: tx, z: tz }];
  if (found) { let i = t.i; while (i !== -1) { const nd = NAV.nodes[i]; path.push({ x: nd.x, z: nd.z, y: nd.y }); i = came[i]; } }
  path.reverse();
  return path;
}
