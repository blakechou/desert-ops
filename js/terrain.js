'use strict';
// ======================================================================
//  Poly Haven (CC0) 掃描材質 + 多層地形著色
//  · 每張地形依「坡度 / 高度 / 雜訊」算出四層權重 (存在頂點屬性 tw)
//  · 片段著色器:四層顏色 + 法線依權重與材質本身的高低做「高度混合」(石縫、草叢交界不會糊成一片)
//  · 岩壁層用三向投影 (陡坡不拉伸);整體再疊上大尺度明暗雜訊,打破材質重複感
//  · 只在 http(s) 下載入 (file:// 開啟時 WebGL 不能用外部圖片,自動退回原本的材質)
// ======================================================================
const PH = { img: {}, tex: {}, ok: false };
const PH_IDS = ['leafy_grass', 'brown_mud_leaves_01', 'cliff_side', 'coast_sand_01', 'dry_ground_rocks', 'bark_brown_02', 'brown_mud_02', 'excavated_soil_wall', 'muddy_tracks'];
PH.load = async () => {
  if (location.protocol === 'file:') return;
  const keys = PH_IDS.flatMap(id => [id + '_diff', id + '_nor']);
  // 限制同時傳輸的圖片數，避免區網或開發伺服器丟棄連線。
  for (let i = 0; i < keys.length; i += 4) await Promise.all(keys.slice(i, i + 4).map(PH.img1));
  PH.ok = keys.every(key => PH.img[key]);
};
PH.t = (id, k) => {
  const key = id + '_' + k; if (PH.tex[key]) return PH.tex[key];
  const im = PH.img[key]; if (!im) return null;
  const t = new THREE.Texture(im); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = MAX_ANISO;
  if (k === 'diff') t.encoding = THREE.sRGBEncoding;
  t.needsUpdate = true; return (PH.tex[key] = t);
};

// 各配色的四層材質:[貼圖, 每片幾公尺, 色調 (r,g,b), 粗糙度]
const TER_SETS = {
  normandy: [['leafy_grass', 3.2, [0.74, 0.95, 0.55], 0.95], ['brown_mud_leaves_01', 3.5, [0.9, 0.86, 0.8], 0.9], ['cliff_side', 9, [1.0, 0.97, 0.9], 0.85], ['coast_sand_01', 4, [1.08, 1.02, 0.9], 0.95]],
  grass: [['leafy_grass', 3.2, [0.8, 1.0, 0.6], 0.95], ['brown_mud_leaves_01', 3.5, [1, 0.95, 0.85], 0.9], ['cliff_side', 9, [1.05, 1.0, 0.92], 0.85], ['dry_ground_rocks', 4.5, [1, 0.95, 0.85], 0.92]],
  somme: [['brown_mud_02', 3.5, [1.25, 1.06, 0.88], 0.97], ['leafy_grass', 3.2, [0.62, 0.66, 0.42], 0.97], ['excavated_soil_wall', 3, [0.86, 0.72, 0.6], 0.97], ['muddy_tracks', 3.5, [0.95, 0.85, 0.74], 0.9]],
  desert: [['coast_sand_01', 4, [1.12, 1.0, 0.82], 0.95], ['leafy_grass', 3.2, [0.95, 0.98, 0.7], 0.95], ['cliff_side', 9, [1.1, 1.0, 0.88], 0.85], ['dry_ground_rocks', 4.5, [1.08, 0.98, 0.84], 0.92]],
};
const TER_FS = /* glsl */`
uniform sampler2D tD0, tD1, tD2, tD3, tN0, tN1, tN2, tN3;
uniform vec4 tSc; uniform vec3 tC0, tC1, tC2, tC3; uniform vec4 tRo;
varying vec4 vTw; varying vec3 vWP; varying vec3 vWN;
float th(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float tn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(th(i), th(i + vec2(1, 0)), f.x), mix(th(i + vec2(0, 1)), th(i + vec2(1, 1)), f.x), f.y); }
`;
function terrainMat(palette) {
  const set = TER_SETS[palette] || TER_SETS.desert;
  const m = new THREE.MeshStandardMaterial({ map: PH.t(set[0][0], 'diff'), normalMap: PH.t(set[0][0], 'nor'), normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.92, metalness: 0, envMapIntensity: 0.6 });
  const U = {};
  set.forEach((s, i) => { U['tD' + i] = { value: PH.t(s[0], 'diff') }; U['tN' + i] = { value: PH.t(s[0], 'nor') }; U['tC' + i] = { value: new THREE.Vector3(...s[2]) }; });
  U.tSc = { value: new THREE.Vector4(1 / set[0][1], 1 / set[1][1], 1 / set[2][1], 1 / set[3][1]) };
  U.tRo = { value: new THREE.Vector4(set[0][3], set[1][3], set[2][3], set[3][3]) };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec4 tw;\nvarying vec4 vTw; varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vTw = tw; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);`);
    sh.fragmentShader = TER_FS + sh.fragmentShader
      .replace('#include <map_fragment>', `
        vec2 wp = vec2(vWP.x, -vWP.z);
        vec3 c0 = texture2D(tD0, wp * tSc.x).rgb, c1 = texture2D(tD1, wp * tSc.y).rgb, c3 = texture2D(tD3, wp * tSc.w).rgb;
        c0 = pow(c0, vec3(2.2)); c1 = pow(c1, vec3(2.2)); c3 = pow(c3, vec3(2.2));
        // 岩壁:三向投影
        vec3 bw = pow(abs(vWN), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
        vec3 c2 = texture2D(tD2, wp * tSc.z).rgb * bw.y + texture2D(tD2, vec2(vWP.z, vWP.y) * tSc.z).rgb * bw.x + texture2D(tD2, vec2(vWP.x, vWP.y) * tSc.z).rgb * bw.z; c2 = pow(c2, vec3(2.2));
        // 高度混合:每層以亮度當高度,權重交界處較亮 (較高) 的那層會蓋過去
        vec4 hgt = sqrt(vec4(dot(c0, vec3(0.33)), dot(c1, vec3(0.33)), dot(c2, vec3(0.33)), dot(c3, vec3(0.33))));
        vec4 tb = vTw * (0.25 + hgt); tb = pow(tb, vec4(3.0)); tb /= max(1e-4, tb.x + tb.y + tb.z + tb.w);
        vec3 tcol = c0 * tC0 * tb.x + c1 * tC1 * tb.y + c2 * tC2 * tb.z + c3 * tC3 * tb.w;
        // 大尺度明暗與色偏 (打破重複)
        float mac = tn(vWP.xz * 0.045) * 0.6 + tn(vWP.xz * 0.013) * 0.4;
        tcol *= 0.82 + 0.36 * mac; tcol.g *= 0.96 + 0.08 * tn(vWP.xz * 0.02 + 7.0);
        diffuseColor.rgb *= tcol;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = dot(tb, tRo);')
      .replace('#include <normal_fragment_maps>', `
        vec3 mapN = (texture2D(tN0, wp * tSc.x).xyz * 2.0 - 1.0) * tb.x + (texture2D(tN1, wp * tSc.y).xyz * 2.0 - 1.0) * tb.y
                  + (texture2D(tN2, wp * tSc.z).xyz * 2.0 - 1.0) * tb.z + (texture2D(tN3, wp * tSc.w).xyz * 2.0 - 1.0) * tb.w;
        mapN.xy *= normalScale;
        normal = perturbNormal2Arb(-vViewPosition, normal, mapN, faceDirection);`);
  };
  m.customProgramCacheKey = () => 'terrain4';
  return m;
}
// 依配色算出某點的四層權重
function terrainWeights(palette, x, z, h, ny, out) {
  const n = tnoise(x * 0.06, z * 0.06), n2 = tnoise(x * 0.17 + 31, z * 0.17 - 7);
  const rk = clamp((0.9 - ny) * 7, 0, 1);              // 陡坡露岩
  let w0 = 1, w1 = 0, w3 = 0;
  if (palette === 'normandy') {
    const beach = clamp((z - 300) / 30, 0, 1) * clamp((4 - h) / 2, 0, 1);
    w3 = beach; w0 = 1 - beach;
    w1 = (1 - beach) * clamp((n - 0.55) * 4 + (1 - ny) * 3, 0, 1) * 0.85 + beach * clamp((h - 2.5) * 0.8, 0, 0.6);   // 泥地斑塊 / 沙灘上緣
  } else if (palette === 'somme') {
    // 泥濘為主;後方較少被砲火翻過的地方有草,彈坑與壕溝裡是翻起的碎土
    const back = clamp((Math.abs(z) - 140) / 90, 0, 1), low = clamp((2.3 - h) / 0.7, 0, 1);
    w1 = clamp((n - 0.35) * 3, 0, 1) * back * back * (1 - low);
    w3 = Math.max(low * 0.85, clamp((n2 - 0.5) * 2.5, 0, 0.7) * (1 - back));
  } else if (palette === 'grass') {
    w1 = clamp((n - 0.58) * 4, 0, 0.9); w3 = clamp((h - 6) / 8, 0, 1) * clamp((n2 - 0.3) * 2, 0, 0.8);
  } else {
    // 沙漠島:低處沙地、山坡長草、中段碎石
    const g = clamp((h - 0.6) / 3, 0, 1) * clamp((n - 0.25) * 2.5, 0, 1);
    w1 = g * 0.9; w3 = clamp((n2 - 0.55) * 3, 0, 0.8) * (1 - g * 0.5);
  }
  const s = 1 - rk;
  out[0] = Math.max(0, w0 - w1 * 0.8 - w3 * 0.6) * s; out[1] = w1 * s; out[2] = rk; out[3] = w3 * s;
  return out;
}
function tnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  return (h(xi, zi) * (1 - u) + h(xi + 1, zi) * u) * (1 - v) + (h(xi, zi + 1) * (1 - u) + h(xi + 1, zi + 1) * u) * v;
}
// 對一個地形網格 (已有法線) 寫入 tw 屬性
function terrainApply(geo, palette) {
  const P = geo.attributes.position, N = geo.attributes.normal, tw = new Float32Array(P.count * 4), w = [0, 0, 0, 0];
  for (let i = 0; i < P.count; i++) { terrainWeights(palette, P.getX(i), P.getZ(i), P.getY(i), N.getY(i), w); tw.set(w, i * 4); }
  geo.setAttribute('tw', new THREE.BufferAttribute(tw, 4));
}

// ======================================================================
//  3D 草叢:鏡頭周圍一圈的實例化草叢 (每格位置由座標雜湊決定,移動時重新排列也不會閃爍跳動)
// ======================================================================
const GRASS = { mesh: null, cx: 1e9, cz: 1e9, layer: 0, pal: null };
function grassTex() {
  const W = 256, H = 128, c = makeCanvas(W, H), g = c.getContext('2d'), rnd = mulberry(5);
  for (let i = 0; i < 70; i++) {
    const x = 6 + rnd() * (W - 12), h = H * (0.3 + rnd() * 0.7), bend = (rnd() - 0.5) * 50, w = 1.5 + rnd() * 2.2, sh = 0.75 + rnd() * 0.5;
    const grd = g.createLinearGradient(0, H, 0, H - h);
    grd.addColorStop(0, `rgb(${92 * sh | 0},${104 * sh | 0},${48 * sh | 0})`); grd.addColorStop(1, `rgb(${Math.min(255, 175 * sh) | 0},${Math.min(255, 185 * sh) | 0},${Math.min(255, 100 * sh) | 0})`);
    g.fillStyle = grd; g.beginPath(); g.moveTo(x - w, H); g.quadraticCurveTo(x + bend * 0.3, H - h * 0.6, x + bend, H - h); g.quadraticCurveTo(x + bend * 0.3 + w * 0.5, H - h * 0.6, x + w, H); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = MAX_ANISO; return t;
}
function grassBuild(pal) {
  GRASS.mesh = null; GRASS.cx = GRASS.cz = 1e9; GRASS.pal = pal;
  const q = typeof optVal === 'function' ? optVal('quality') : 'high';
  if (!pal || q === 'low') return;
  GRASS.layer = pal === 'desert' || pal === 'somme' ? 1 : 0;
  GRASS.sp = q === 'high' ? 0.62 : 0.95; GRASS.R = q === 'high' ? 30 : 22;
  const n = Math.ceil(GRASS.R * 2 / GRASS.sp) ** 2;
  // 三片交錯的面片,法線一律朝上 (亮暗和地面一致)
  const p = [], uv = [], nr = [];
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI / 3, cx = Math.cos(a) * 0.32, cz = Math.sin(a) * 0.32;
    const v = [[-cx, 0, -cz, 0, 0], [cx, 0, cz, 1, 0], [cx, 0.45, cz, 1, 1], [-cx, 0.45, -cz, 0, 1]];
    for (const i of [0, 1, 2, 0, 2, 3]) { p.push(v[i][0], v[i][1], v[i][2]); uv.push(v[i][3], v[i][4]); nr.push(0, 1, 0); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3));
  const tint = (TER_SETS[pal] || TER_SETS.desert)[GRASS.layer][2];
  const mat = new THREE.MeshStandardMaterial({ map: grassTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95, metalness: 0, color: new THREE.Color(tint[0] * 0.95, tint[1] * 0.95, tint[2] * 0.95) });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = FOLI.time;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec2 ip = vec2(instanceMatrix[3].x, instanceMatrix[3].z); float ph = ip.x * 0.31 + ip.y * 0.23;
        float k = transformed.y * transformed.y * 3.0;
        transformed.x += (sin(uTime * 1.9 + ph) * 0.6 + sin(uTime * 4.3 + ph * 2.1) * 0.25) * k * 0.22;
        transformed.z += cos(uTime * 1.5 + ph * 1.3) * k * 0.15; }`);
  };
  mat.customProgramCacheKey = () => 'grass';
  const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.count = 0;
  scene.add(m); GRASS.mesh = m;
}
const _grM = new THREE.Matrix4(), _grQ = new THREE.Quaternion(), _grS = new V3(), _grP = new V3(), _grY = new V3(0, 1, 0), _grN = new V3(), _grW = [0, 0, 0, 0];
function grassTick() {
  const G = GRASS; if (!G.mesh) return;
  const cx = camera.position.x, cz = camera.position.z;
  if (Math.hypot(cx - G.cx, cz - G.cz) < 3) return;
  G.cx = cx; G.cz = cz;
  const sp = G.sp, R = G.R, x0 = Math.floor((cx - R) / sp), z0 = Math.floor((cz - R) / sp), N = Math.ceil(R * 2 / sp);
  let k = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const gx = x0 + i, gz = z0 + j, hh = Math.sin(gx * 127.1 + gz * 311.7) * 43758.5453, r1 = hh - Math.floor(hh), h2 = Math.sin(gx * 269.5 + gz * 183.3) * 24634.6345, r2 = h2 - Math.floor(h2);
    const x = (gx + r1) * sp, z = (gz + r2) * sp, d = Math.hypot(x - cx, z - cz);
    if (d > R || x < MAP.minX || x > MAP.maxX || z < MAP.minZ || z > MAP.maxZ) continue;
    const y = terrainH(x, z); terrainNormal(x, z, _grN);
    terrainWeights(G.pal, x, z, y, _grN.y, _grW);
    const tot = _grW[0] + _grW[1] + _grW[2] + _grW[3], wg = tot > 0 ? _grW[G.layer] / tot : 0;
    if (wg < 0.3 + r1 * 0.45) continue;
    if (y < 0.03 && G.pal !== 'desert' && TERRAIN.base) continue;
    if (typeof ndInWater === 'function' && ndInWater(x, z, y)) continue;
    if (groundAt(x, z, y + 1.2) > y + 0.08) continue;           // 上面有地板 / 建築 / 道路物件
    const s = (0.7 + r2 * 0.6) * Math.min(1, (R - d) / 6) * (0.6 + wg * 0.4);
    _grQ.setFromAxisAngle(_grY, r1 * 6.283); _grS.set(s, s * (0.8 + r1 * 0.5), s);
    _grM.compose(_grP.set(x, y - 0.03, z), _grQ, _grS); G.mesh.setMatrixAt(k++, _grM);
    if (k >= G.mesh.instanceMatrix.count) break;
  }
  G.mesh.count = k; G.mesh.instanceMatrix.needsUpdate = true;
}

// ======================================================================
//  建築 / 地面材質:照片材質換成 Poly Haven 掃描材質 (真正的法線與粗糙度貼圖)
//  · 換地圖時才下載該地圖需要的那幾組,下載好之前先用原本的材質
// ======================================================================
const PH_MAP = {
  wall_plaster: 'plastered_wall', wall_sandstone: 'sandstone_blocks_05', wall_town: 'rustic_stone_wall_02', wall_brick: 'red_brick_03',
  wall_block: 'rough_block_wall', wall_metal: 'corrugated_iron', ground_asphalt: 'asphalt_02', concrete: 'concrete_wall_003',
  ground_cobble: 'cobblestone_floor_04', ground_sand: 'coast_sand_01',
};
// 每 4 公尺 UV 重複幾次 (依實際材質的尺寸)
const PH_REP = { plastered_wall: 1.4, sandstone_blocks_05: 1.5, rustic_stone_wall_02: 1.4, red_brick_03: 1.8, rough_block_wall: 1.6, corrugated_iron: 2, asphalt_02: 1, concrete_wall_003: 1.3, cobblestone_floor_04: 1.8, coast_sand_01: 1 };
const PH_HAS_ROUGH = new Set(Object.keys(PH_REP).concat(['metal_plate', 'fine_grained_wood']).filter(k => k !== 'coast_sand_01'));
PH.sets = {}; PH.wait = {};
PH.img1 = key => new Promise(resolve => {
  if (PH.img[key]) return resolve(PH.img[key]);
  const load = retry => {
    const im = new Image();
    im.onload = () => { PH.img[key] = im; resolve(im); };
    im.onerror = () => retry ? setTimeout(() => load(false), 180) : resolve(null);
    im.src = 'assets/ph/' + key + '.jpg';
  };
  load(true);
});
PH.loadSet = id => {
  if (PH.wait[id]) return PH.wait[id];
  const ks = ['diff', 'nor'].concat(PH_HAS_ROUGH.has(id) ? ['rough'] : []);
  return (PH.wait[id] = Promise.all(ks.map(k => PH.img1(id + '_' + k))).then(r => r[0] && r[1] ? id : null));
};
function phMean(im) {
  const c = makeCanvas(16, 16), g = c.getContext('2d'); g.drawImage(im, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; let s = 0;
  for (let i = 0; i < 256; i++) s += (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255;
  return s / 256;
}
function phBuild(id) {
  if (PH.sets[id]) return PH.sets[id];
  const rep = PH_REP[id] || 1, out = { map: PH.t(id, 'diff'), normalMap: PH.t(id, 'nor'), roughnessMap: PH_HAS_ROUGH.has(id) ? PH.t(id, 'rough') : null, mean: phMean(PH.img[id + '_diff']) };
  for (const t of [out.map, out.normalMap, out.roughnessMap]) if (t) t.repeat.set(rep, rep);
  return (PH.sets[id] = out);
}
// 有就直接回傳;還沒下載就開始下載,好了之後呼叫 ready
function phTex(key, ready) {
  const id = PH_MAP[key]; if (!id || location.protocol === 'file:') return null;
  if (PH.sets[id]) return PH.sets[id];
  if (PH.img[id + '_diff'] && PH.img[id + '_nor'] && (!PH_HAS_ROUGH.has(id) || PH.img[id + '_rough'])) return phBuild(id);
  PH.loadSet(id).then(ok => { if (ok && ready) ready(phBuild(id)); });
  return null;
}

// ======================================================================
//  槍械:鋼件與木托用三向投影貼上掃描的金屬刮痕 / 木紋 (不受原本零件 UV 影響)
// ======================================================================
const GUN_TRI_VS = ['varying vec3 vOP; varying vec3 vON;', '#include <begin_vertex>\n vOP = position; vON = normal;'];
function gunTriMat(m, kind, k) {
  if (location.protocol === 'file:') return;
  const id = kind === 'wood' ? 'fine_grained_wood' : 'metal_plate';
  const U = { tTD: { value: null }, tTR: { value: null }, tS: { value: kind === 'wood' ? 2.2 : 3.0 }, tK: { value: kind === 'wood' ? 1 : k !== undefined ? k : kind === 'poly' ? 0.4 : 0.85 } };
  PH.loadSet(id).then(ok => { if (!ok) return; U.tTD.value = PH.t(id, 'diff'); U.tTR.value = PH.t(id, 'rough'); m.userData.tri = true; m.needsUpdate = true; });
  m.onBeforeCompile = sh => {
    if (!m.userData.tri) return;
    Object.assign(sh.uniforms, U);
    sh.vertexShader = GUN_TRI_VS[0] + '\n' + sh.vertexShader.replace('#include <begin_vertex>', GUN_TRI_VS[1]);
    sh.fragmentShader = 'uniform sampler2D tTD, tTR; uniform float tS, tK; varying vec3 vOP; varying vec3 vON;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 tbw = pow(abs(normalize(vON)), vec3(4.0)); tbw /= (tbw.x + tbw.y + tbw.z);
        vec2 tu0 = vOP.zy * tS, tu1 = vOP.zx * tS, tu2 = vOP.xy * tS;
        vec3 tcol = pow(texture2D(tTD, tu0).rgb, vec3(2.2)) * tbw.x + pow(texture2D(tTD, tu1).rgb, vec3(2.2)) * tbw.y + pow(texture2D(tTD, tu2).rgb, vec3(2.2)) * tbw.z;
        float trou = texture2D(tTR, tu0).r * tbw.x + texture2D(tTR, tu1).r * tbw.y + texture2D(tTR, tu2).r * tbw.z;
        ${kind === 'wood' ? 'diffuseColor.rgb = tcol * ' + (k ? 'vec3(0.86, 0.66, 0.50)' : 'vec3(0.95, 0.62, 0.42)') + ' * ' + (1.25 * (k || 1)).toFixed(2) + ';' : 'diffuseColor.rgb *= mix(vec3(1.0), clamp(tcol / max(0.05, dot(tcol, vec3(0.333))), 0.6, 1.5) * (0.75 + 0.5 * dot(tcol, vec3(0.333)) / 0.35), tK);'}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * mix(1.0, 0.55 + trou * 0.9, tK), 0.16, 1.0);
        ${kind === 'metal' ? `vec3 axisWeight = abs(normalize(vON));
        float polished = smoothstep(0.04, 0.35, 1.0 - max(axisWeight.x, max(axisWeight.y, axisWeight.z)));
        float scratches = smoothstep(0.53, 0.84, trou) * polished;
        diffuseColor.rgb += vec3(0.037, 0.039, 0.041) * scratches;
        roughnessFactor = mix(roughnessFactor, 0.27, polished * 0.6);` : ''}`);
  };
  m.customProgramCacheKey = () => 'gunTri' + kind + (m.userData.tri ? 1 : 0);
}
