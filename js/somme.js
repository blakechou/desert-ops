'use strict';
// ======================================================================
//  戰爭地圖「索姆河 1916」400 × 600 m
//  以 1916 年 7 月索姆河戰役的壕溝戰為背景 (地名取自真實戰場,地形為原創):
//  南邊英軍、北邊德軍,各有兩道鋸齒狀的射擊壕 (前線 + 預備線) 與交通壕,
//  中間是布滿彈坑、鐵絲網與地雷的「無人地帶」,正中央是洛赫納加大彈坑。
//  兩軍指揮官躲在後方指揮部的掩體裡:擊殺敵方指揮官即獲勝。
//  戰場上隨時會有敵機空襲與砲擊,無人地帶埋著地雷。
// ======================================================================
// SM_G0:地面基準高度。洛赫納加大彈坑挖 5.5 m 深,坑底必須高於 0 (地形網格低於 0 會被壓平,人會掉到地面底下)
const SM_X = 200, SM_Z = 300, SM_G0 = 6.4, SM_D = 1.25, SM_RES = 0.5;
const SM_NX = Math.round(SM_X * 2 / SM_RES) + 1, SM_NZ = Math.round(SM_Z * 2 / SM_RES) + 1;
const SM_FRONT = 122, SM_RESV = 200, SM_HQ = 272, SM_WIRE = [108, 113];   // 前線、預備線、指揮部、鐵絲網 (z 的絕對值)
const SM = { smokeT: 0, fires: null, haze: null, grid: null, segs: [], gaps: [], mines: [], mineMesh: null, airT: 40, shellT: 12, rumbleT: 3 };
let SM_SEED = 91731;
const smRng = () => { SM_SEED = (SM_SEED * 16807) % 2147483647; return (SM_SEED - 1) / 2147483646; };
const smR = (a, b) => a + (b - a) * smRng();

// ---------------------------------------------------------------------
//  壕溝與彈坑:先畫在 0.5 m 的高度格上,地形函式再雙線性取樣
// ---------------------------------------------------------------------
function smTrenchLines() {
  const L = [];
  // 射擊壕:每 14 m 一個向前凸的射擊位 (traverse),避免敵人沿著壕溝一路掃射
  const fire = (z0, x1, x2, dir) => {
    const p = [];
    for (let x = x1; x < x2; x += 14) p.push([x, z0], [x + 6, z0], [x + 7.5, z0 + 3.2 * dir], [x + 12.5, z0 + 3.2 * dir]);
    p.push([x2, z0]); L.push({ p, dir, fire: true });
  };
  // 交通壕:之字形往後方延伸
  const comm = (x0, z1, z2) => {
    const p = [], n = Math.max(1, Math.round(Math.abs(z2 - z1) / 12));
    for (let i = 0; i <= n; i++) p.push([x0 + (i % 2 ? 3 : -3) * (i && i < n ? 1 : 0), z1 + (z2 - z1) * i / n]);
    L.push({ p, dir: 0, fire: false });
  };
  for (const s of [1, -1]) {
    const dir = -s;                                             // 敵人所在的方向 (z 的正負)
    fire(SM_FRONT * s, -184, 184, dir); fire(SM_RESV * s, -170, 170, dir);
    for (const x of [-120, -40, 40, 120]) comm(x, SM_FRONT * s, SM_RESV * s);
    comm(0, SM_RESV * s, (SM_HQ - 12) * s);
    for (const x of [-80, 80]) comm(x, SM_RESV * s, (SM_HQ - 30) * s);
    for (const x of [-60, 60]) comm(x, SM_FRONT * s, (SM_FRONT - 16) * s);   // 往無人地帶挖出的監聽哨
  }
  return L;
}
function smBuildGrid() {
  if (SM.grid) return;
  SM_SEED = 91731;
  const N = SM_NX * SM_NZ, carve = new Float32Array(N), berm = new Float32Array(N), crat = new Float32Array(N);
  const sd = new Float32Array(N).fill(99); SM.si = new Int16Array(N).fill(-1);   // 每格最近的壕溝段 (牆壁碰撞用)
  const gi = (x, z) => [Math.round((x + SM_X) / SM_RES), Math.round((z + SM_Z) / SM_RES)];
  const stamp = (x1, z1, x2, z2, fn) => {
    const [a, b] = gi(Math.max(-SM_X, x1), Math.max(-SM_Z, z1)), [c, d] = gi(Math.min(SM_X, x2), Math.min(SM_Z, z2));
    for (let iz = b; iz <= d; iz++) for (let ix = a; ix <= c; ix++) fn(iz * SM_NX + ix, -SM_X + ix * SM_RES, -SM_Z + iz * SM_RES);
  };
  SM.segs = [];
  for (const T of smTrenchLines()) for (let k = 0; k < T.p.length - 1; k++) {
    const [ax, az] = T.p[k], [bx, bz] = T.p[k + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz; if (L2 < 0.01) continue;
    SM.segs.push({ ax, az, bx, bz, fire: T.fire, dir: T.dir }); const si = SM.segs.length - 1;
    const W = 4.4;
    stamp(Math.min(ax, bx) - W, Math.min(az, bz) - W, Math.max(ax, bx) + W, Math.max(az, bz) + W, (i, x, z) => {
      const t = clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
      const c = -SM_D * (1 - sst(1.3, 2.15, d)); if (c < carve[i]) carve[i] = c;
      if (d < sd[i]) { sd[i] = d; SM.si[i] = si; }
      if (T.fire && d > 2.15 && d < 4.3) {
        // 前方胸牆 (朝敵) 矮一點,後方背牆高一點
        const front = (z - pz) * T.dir > 0, h = (front ? 0.2 : 0.34) * Math.sin(Math.PI * (d - 2.15) / 2.15);
        if (h > berm[i]) berm[i] = h;
      }
    });
  }
  // 彈坑:無人地帶最密,兩軍壕溝之間次之
  const crater = (cx, cz, R, dep) => stamp(cx - R * 1.7, cz - R * 1.7, cx + R * 1.7, cz + R * 1.7, (i, x, z) => {
    const d = Math.hypot(x - cx, z - cz), q = d / R;
    crat[i] += (q < 1 ? -dep * (1 - q * q) : 0) + dep * 0.28 * Math.exp(-(((d - R) / (0.38 * R)) ** 2));
  });
  SM.craters = [];
  for (let i = 0; i < 190; i++) { const x = smR(-192, 192), z = smR(-104, 104); if (Math.hypot(x, z) < 26) continue; const R = smR(1.8, 5), dep = R * smR(0.34, 0.46); crater(x, z, R, dep); SM.craters.push([x, z, R, dep]); }
  for (let i = 0; i < 70; i++) { const s = smRng() < 0.5 ? 1 : -1, x = smR(-185, 185), z = s * smR(128, 250); crater(x, z, smR(1.4, 3), smR(0.4, 0.8)); }
  crater(0, 0, 15, 5.5);                                      // 洛赫納加大彈坑 (1916 年 7 月 1 日引爆的坑道地雷)
  const G = SM.grid = new Float32Array(N);
  for (let i = 0; i < N; i++) G[i] = (carve[i] < -0.01 ? carve[i] : berm[i]) + crat[i];
  // 鐵絲網缺口:每 36 m 留一個 6 m 寬的通道
  SM.gaps = []; for (let x = -180; x <= 180; x += 36) SM.gaps.push(x + smR(-6, 6));
}
function smSample(x, z) {
  const gx = (x + SM_X) / SM_RES, gz = (z + SM_Z) / SM_RES;
  if (gx < 0 || gz < 0 || gx >= SM_NX - 1 || gz >= SM_NZ - 1) return 0;
  const ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz, i = iz * SM_NX + ix, G = SM.grid;
  return (G[i] * (1 - fx) + G[i + 1] * fx) * (1 - fz) + (G[i + SM_NX] * (1 - fx) + G[i + SM_NX + 1] * fx) * fz;
}
function smBase(x, z) {
  if (!SM.grid) smBuildGrid();
  const und = 0.28 * Math.sin(x * 0.031 + 1.3) * Math.sin(z * 0.027) + 0.18 * Math.sin(x * 0.07 - z * 0.05);
  const edge = 5 * sst(SM_X - 10, SM_X + 14, Math.abs(x)) + 5 * sst(SM_Z - 10, SM_Z + 14, Math.abs(z));
  return SM_G0 + und + edge + smSample(x, z);
}

// ---------------------------------------------------------------------
//  建造
// ---------------------------------------------------------------------
const SM_MATS = {};
// 程序生成的舊木板 (世界座標):mode 0 = 橫向木板牆、1 = 橫跨的踏板條
function smWoodMat(col, mode) {
  const m = std({ color: col, roughness: 0.92 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec3 vWw;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      { vec4 p = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        vWw = (modelMatrix * p).xyz; }`);
    sh.fragmentShader = 'varying vec3 vWw;\nfloat wh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { float along = vWw.x + vWw.z;
        vec2 q = ${mode ? 'vec2(along * 5.0, 0.0)' : 'vec2(along * 0.45, vWw.y * 4.6)'};
        float row = floor(${mode ? 'q.x' : 'q.y'}), fr = fract(${mode ? 'q.x' : 'q.y'});
        float id = wh(vec2(row, floor(${mode ? 'vWw.y' : 'q.x'})));
        float gap = smoothstep(0.0, 0.08, fr) * smoothstep(1.0, 0.9, fr);
        float grain = 0.85 + 0.15 * sin((${mode ? 'vWw.y * 40.0' : 'along * 23.0'}) + id * 30.0 + sin(${mode ? 'q.x' : 'q.y'} * 9.0) * 2.0);
        diffuseColor.rgb *= (0.62 + 0.55 * id) * grain * (0.35 + 0.65 * gap) * mix(1.0, 0.7, wh(floor(vWw.xz * 0.7))); }`);
  };
  m.customProgramCacheKey = () => 'smWood' + mode;
  return m;
}
function smMats() {
  if (SM_MATS.wood) return;
  SM_MATS.wood = smWoodMat(0x6a5440, 0); SM_MATS.dark = smWoodMat(0x4a3a2a, 1);
  SM_MATS.wire = std({ color: 0x3a342e, roughness: 0.7, metalness: 0.6 }); SM_MATS.post = std({ color: 0x4a3c2c, roughness: 0.9, metalness: 0.2 });
  SM_MATS.stump = std({ color: 0x3b3128, roughness: 1 }); SM_MATS.mine = std({ color: 0x4d4034, roughness: 0.75, metalness: 0.4 });
  SM_MATS.gun = std({ color: 0x48503e, roughness: 0.7, metalness: 0.4 });
}
// 實例化網格小工具:收集矩陣,最後一次建立
function smInst(geo, mat, list, shadow = true) {
  if (!list.length) return null;
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = shadow; im.receiveShadow = true; scene.add(im); return im;
}
const _smQ = new THREE.Quaternion(), _smE = new THREE.Euler(), _smP = new V3(), _smS = new V3();
const smMat4 = (x, y, z, rx, ry, rz, sx, sy, sz) => new THREE.Matrix4().compose(_smP.set(x, y, z), _smQ.setFromEuler(_smE.set(rx, ry, rz)), _smS.set(sx, sy, sz));
// 壕溝內壁的木板護牆、柱子、底部的踏板
function smRevet() {
  const planks = [], posts = [], duck = [];
  for (const s of SM.segs) {
    const dx = s.bx - s.ax, dz = s.bz - s.az, L = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), nx = dz / L, nz = -dx / L;
    const mx = (s.ax + s.bx) / 2, mz = (s.az + s.bz) / 2, fy = terrainH(mx, mz);
    for (const side of [-1, 1]) {
      const ox = mx + nx * 1.34 * side, oz = mz + nz * 1.34 * side, top = Math.min(terrainH(s.ax + nx * 2.3 * side, s.az + nz * 2.3 * side), terrainH(mx + nx * 2.3 * side, mz + nz * 2.3 * side), terrainH(s.bx + nx * 2.3 * side, s.bz + nz * 2.3 * side)), h = Math.max(0.5, top - fy - 0.1);
      // 轉角處縮短,免得木板穿出壕溝外
      planks.push(smMat4(ox, fy + h / 2 - 0.05, oz, 0, yaw, 0, 0.07, h, Math.max(0.5, L - 1.7)));
      for (let k = 0.9; k <= L - 0.9; k += 2.4) posts.push(smMat4(s.ax + dx * k / L + nx * 1.3 * side, fy + h / 2, s.az + dz * k / L + nz * 1.3 * side, 0, yaw, 0, 0.13, h + 0.25, 0.13));
    }
    duck.push(smMat4(mx, fy + 0.06, mz, 0, yaw, 0, 0.9, 0.06, Math.max(0.5, L - 0.6)));
  }
  const box = new THREE.BoxGeometry(1, 1, 1);
  smInst(box, SM_MATS.wood, planks); smInst(box, SM_MATS.post, posts); smInst(box, SM_MATS.dark, duck, false);
}
// 鐵絲網:螺旋鐵絲 (環) + 螺旋樁,每段留缺口
function smWire() {
  const coils = [], posts = [];
  for (const s of [1, -1]) for (const wz of SM_WIRE) {
    const z0 = wz * s;
    for (let x = -SM_X + 4; x < SM_X - 4; x += 0.9) {
      if (smWireGap(x)) continue;
      const z = z0 + Math.sin(x * 0.7) * 0.25, y = terrainH(x, z);
      coils.push(smMat4(x, y + 0.42, z, 0, Math.PI / 2 + smR(-0.35, 0.35), smR(-0.2, 0.2), 1, 1, 1));
      if (Math.abs((x + 400) % 3.6) < 0.9) posts.push(smMat4(x, y + 0.55, z, smR(-0.1, 0.1), 0, smR(-0.1, 0.1), 1, 1, 1));
    }
  }
  smInst(new THREE.TorusGeometry(0.45, 0.016, 3, 12), SM_MATS.wire, coils, false);
  smInst(new THREE.CylinderGeometry(0.025, 0.03, 1.2, 5), SM_MATS.post, posts);
}
const smWireGap = x => SM.gaps.some(g => Math.abs(x - g) < 3);
// 被砲火削斷的樹幹
function smStumps() {
  const st = [];
  const one = (x, z) => {
    const h = smR(1.2, 6), y = terrainH(x, z), lean = smR(-0.25, 0.25);
    st.push(smMat4(x, y + h / 2 - 0.2, z, lean, smR(0, 6), smR(-0.25, 0.25), smR(0.8, 1.3), h, smR(0.8, 1.3)));
    boxes.push({ min: { x: x - 0.25, y: y - 0.2, z: z - 0.25 }, max: { x: x + 0.25, y: y + h * 0.9, z: z + 0.25 }, mat: 'wood' });
  };
  // 無人地帶零星的樹幹,兩處被炸爛的樹林 (馬梅茲樹林、德爾維爾樹林)
  for (let i = 0; i < 80; i++) { const x = smR(-190, 190), z = smR(-100, 100); if (Math.hypot(x, z) > 22 && smOpen(x, z)) one(x, z); }
  for (const [cx, cz] of [[-150, -40], [150, 45]]) for (let i = 0; i < 46; i++) { const a = smR(0, TAU), r = Math.sqrt(smRng()) * 26, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (smOpen(x, z)) one(x, z); }
  smInst(new THREE.CylinderGeometry(0.16, 0.24, 1, 7), SM_MATS.stump, st);
}
// 這裡不在壕溝或彈坑裡
function smOpen(x, z) { return Math.abs(smSample(x, z)) < 0.15 && brFree(x, z, 1.5); }
// 指揮部掩體:正面 (朝敵) 有射口,後牆開門;german = 混凝土,british = 沙包與木頭
function smBunker(x, z, face, german) {
  const W = 4.6, D = 3.8, t = german ? 0.8 : 0.9, H = 2.6, mat = german ? 'concrete' : 'burlap';
  brReserve(x - W, z - D, x + W, z + D);
  const fz = face > 0 ? z + D : z - D, bz = face > 0 ? z - D : z + D, f1 = Math.min(fz, fz - t * face), f2 = Math.max(fz, fz - t * face), b1 = Math.min(bz, bz + t * face), b2 = Math.max(bz, bz + t * face);
  onFoot(x - W, z - D, x + W, z + D, () => {
    addBlock(x - W, f1, x + W, f2, 1.15, mat); addBlock(x - W, f1, x + W, f2, H - 1.6, mat, 1.6);        // 正面:中間 0.45 m 射口
    addBlock(x - W, z - D, x - W + t, z + D, H, mat); addBlock(x + W - t, z - D, x + W, z + D, H, mat);
    addBlock(x - W + t, b1, x - 0.8, b2, H, mat); addBlock(x + 0.8, b1, x + W - t, b2, H, mat);           // 後牆留門
    addBlock(x - W - 0.3, z - D - 0.3, x + W + 0.3, z + D + 0.3, german ? 0.7 : 0.45, german ? 'concrete' : 'wood', H);
    if (!german) { BLOCK_Y += H + 0.45; addSandbags(x - W, z - D, x + W, z + D, 0.34); BLOCK_Y -= H + 0.45; }
    // 桌子、地圖箱
    cratesAt([[x + W - 1.6, z, 0.9], [x - W + 1.4, z - face * 1.6, 0.8]]);
  });
  return groundAt(x, z, terrainH(x, z) + 3);
}
// 後方的野戰砲陣地 (裝飾)
function smFieldGun(x, z, yaw) {
  const y = terrainH(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw;
  const add = (geo, px, py, pz, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, SM_MATS.gun); m.position.set(px, py, pz); m.rotation.set(rx, 0, rz); m.castShadow = true; g.add(m); };
  add(new THREE.CylinderGeometry(0.07, 0.1, 2.6, 10), 0, 1.05, -1.0, Math.PI / 2 - 0.25); add(new THREE.BoxGeometry(1.2, 0.9, 0.08), 0, 0.95, 0.15);
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 16), s * 0.75, 0.62, 0.35, 0, Math.PI / 2);
  add(new THREE.BoxGeometry(0.18, 0.14, 2.4), 0, 0.35, 1.4, -0.12); DECOR.add(g);
  boxes.push({ min: { x: x - 1, y, z: z - 1 }, max: { x: x + 1, y: y + 1.2, z: z + 1 }, mat: 'metal' });
  BLOCK_Y = y - 0.05; addSandbags(x - 2.6, z - 2.2, x + 2.6, z - 1.7, 0.7); addSandbags(x - 2.6, z + 1.7, x + 2.6, z + 2.2, 0.7); BLOCK_Y = 0;
}

MAPDEFS.somme = {
  name: '索姆河 1916', sub: '壕溝戰 400 × 600 m', br: true, war: true, ww2: true, noCity: true, noMount: true,
  bounds: { minX: -SM_X, maxX: SM_X, minZ: -SM_Z, maxZ: SM_Z },
  layout: { x0: -SM_X - 1, z0: -SM_Z - 1, w: SM_X * 2 + 2, h: SM_Z * 2 + 2 },
  walk: [[-SM_X - 1, -SM_Z - 1, SM_X + 1, SM_Z + 1]],
  navStep: 3, terStep: 1,
  terrain: { hills: [], flat: [], palette: 'somme', base: smBase, extent: 330 },
  sites: { A: { x1: 0, z1: 0, x2: 0, z2: 0, plant: [0, 0], hide: true }, B: { x1: 0, z1: 0, x2: 0, z2: 0, plant: [0, 0], hide: true } },
  spawn: { T: { x: 0, z: -262 }, CT: { x: 0, z: 262 } },
  hostages: [], hostageRoom: [0, 0], rescue: { x: 0, z: 0, r: 0 },
  pts: {
    tsp: [0, -262], ctsp: [0, 262], A: [0, 0], B: [0, 0], center: [0, 0],
    c1: [-120, 200], c2: [0, 200], c3: [120, 200], c4: [-100, 122], c5: [100, 122], n1: [-100, 40], n2: [0, 0], n3: [100, -40],
    t4: [-100, -122], t5: [100, -122], t1: [-120, -200], t2: [0, -200], t3: [120, -200],
  },
  trails: [['ctsp', 'c2', 'c4', 'n1', 'n2', 'n3', 't5', 't2', 'tsp'], ['c3', 'c5', 'n2', 't4', 't1']],
  ai: {
    routes: { A: [['center', 'A']], B: [['center', 'B']] }, entrances: { A: ['center'], B: ['center'] }, ctSetups: [[['center'], 'center']],
    lurk: [['center'], 'center'], ctPush: ['center'], csHold: ['center'], rescueVia: 'center', rescueAlt: 'center', tCsHold: 'center', smoke: { A: 'center', B: 'center' }, hostageEnt: ['center'],
  },
  theme: { tex: { wall: 'wall_town', wall2: 'wall_brick', ground: 'ground_sand', concrete: 'concrete', crate: 'crate', container: 'container' }, albedo: { wall: 0.45, wall2: 0.42 }, sun: 0xffa266, sunI: 2.3, hemi: [0x8e8aa6, 0x4a3426, 0.8], fog: 0xb88a6c, fogD: 0.0046, sunDir: [-0.86, 0.17, 0.3],
    // 黃昏:低垂的夕陽、橙紅地平線、被硝煙染色的雲
    sky: { zen: [0.2, 0.24, 0.42], hor: [0.98, 0.66, 0.44], gnd: [0.45, 0.33, 0.25], glow: [1, 0.55, 0.25], glowI: 2.4, cld: [0.46, 0.4, 0.46], cldLit: [1, 0.64, 0.36], cldK: 0.7 } },
  build() {
    BR.spots = []; BR.res = []; islMats(); ndMats(); smMats(); BLOCK_Y = 0; ND_SMOKE = [];
    BR.vehSpots = []; smBuildGrid(); SM_SEED = 4242;
    smRevet(); smWire();
    // 指揮部:英軍 (南) 沙包木頭掩體、德軍 (北) 混凝土碉堡
    SM.hqY = { CT: smBunker(0, SM_HQ, -1, false), T: smBunker(0, -SM_HQ, 1, true) };
    for (const s of [1, -1]) {
      const z = SM_HQ * s;
      // 指揮部周邊:補給箱、野戰砲、幾間被砲火打壞的農舍
      BLOCK_Y = terrainH(14, z); cratesAt([[14, z, 1.2], [15.3, z, 1.0], [14, z + 1.3 * s, 1.1]]); BLOCK_Y = 0;
      for (const x of [-120, -60, 60, 120]) smFieldGun(x, z + 6 * s, s > 0 ? Math.PI : 0);
      ndRuin(-160, z - 4 * s, 10, 8); ndRuin(165, z + 2 * s, 12, 9);
    }
    // 無人地帶中央偏西:被夷平的村莊 (博蒙阿梅爾)
    for (const [x, z, w, d] of [[-110, 8, 10, 8], [-96, -12, 9, 9], [-126, -14, 8, 7], [-84, 14, 8, 6]]) ndRuin(x, z, w, d);
    // 中央偏東:蒂耶普瓦爾城堡的殘垣
    for (const [x, z, w, d] of [[92, -6, 14, 10], [112, 10, 8, 8]]) ndRuin(x, z, w, d);
    smStumps();
    // 彈坑積水:深一點的坑底有泥水
    { const wm = new THREE.MeshStandardMaterial({ color: 0x2e2c24, roughness: 0.08, metalness: 0.3, envMapIntensity: 1.2 }), list = [];
      for (const [x, z, R, dep] of SM.craters) if (R > 2.6 && smRng() < 0.45) { const y = terrainH(x, z) + dep * 0.28; list.push(smMat4(x, y, z, 0, 0, 0, R * 0.5, 1, R * 0.5)); }
      list.push(smMat4(0, terrainH(0, 0) + 1.2, 0, 0, 0, 0, 6.5, 1, 6.5));
      smInst(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), wm, list, false); }
    warCoverSomme();
    flushBags();
    // 煙硝:燃燒中的彈坑與殘骸冒黑煙,低空飄著硝煙
    SM.fires = [];
    for (const [x, z, R] of SM.craters) if (R > 2.4 && SM.fires.length < 11 && smRng() < 0.16) SM.fires.push([x, terrainH(x, z) + 1.2, z, smRng()]);
    for (const [x, z] of [[-150, 168], [140, 178], [-130, -172], [150, -165], [60, 236], [-70, -236]]) SM.fires.push([x, terrainH(x, z) + 1.5, z, 0.8]);
    smHaze();
    smMinesInit();
  },
};

// ---------------------------------------------------------------------
//  地雷:埋在無人地帶,踩到「喀」一聲後 0.35 秒爆炸;之後會在別處重新埋設
// ---------------------------------------------------------------------
function smMinePos() {
  for (let k = 0; k < 40; k++) {
    const x = smR(-188, 188), z = smR(-102, 102);
    if (Math.hypot(x, z) > 20 && Math.abs(smSample(x, z)) < 0.5) return [x, z];
  }
  return [smR(-150, 150), smR(-60, 60)];
}
function smMinesInit() {
  SM.mines = [];
  for (let i = 0; i < 70; i++) { const [x, z] = smMinePos(); SM.mines.push({ x, z, y: terrainH(x, z), on: true, trig: 0, reT: 0 }); }
  SM.mineMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.19, 0.08, 12), SM_MATS.mine, SM.mines.length);
  SM.mineMesh.receiveShadow = true; scene.add(SM.mineMesh); smMineMatrices();
}
function smMineMatrices() {
  const M = SM.mineMesh; if (!M) return;
  SM.mines.forEach((m, i) => M.setMatrixAt(i, smMat4(m.x, m.on ? m.y + 0.015 : -50, m.z, 0, 0, 0, 1, 1, 1)));
  M.instanceMatrix.needsUpdate = true;
}
function smMineClick(m) { Snd.play('c4beep', { pos: new V3(m.x, m.y + 0.2, m.z), vol: 0.9, rate: 0.45, range: 10, curve: 1.6 }); }
function smMineBoom(i) {
  const m = SM.mines[i]; if (!m) return;
  m.on = false; m.trig = 0; smMineMatrices();
  const P = new V3(m.x, m.y + 0.3, m.z);
  fxExplosion(P, 0.8); addDecal(new V3(m.x, m.y + 0.02, m.z), new V3(0, 1, 0), 'scorch', 2.6);
  Snd.play('explosion', { pos: P.clone(), vol: 1.1, range: 30, curve: 1.1, rev: 0.6, air: 90 });
  boomLight.color.setHex(0xff8a3a); boomLight.position.copy(P); boomLight.intensity = 7;
  const cd = camera.position.distanceTo(P); if (cd < 16) shake = Math.max(shake, (1 - cd / 16) * 0.55);
  if (NET.client) return;
  const R = 5.5;
  for (const a of actors) {
    if (!a.alive || a.isHostage || a.veh) continue;
    const c = new V3(a.pos.x, a.pos.y + 0.6, a.pos.z), d = c.distanceTo(P); if (d > R) continue;
    const dmg = 220 * Math.pow(1 - d / R, 1.05);
    if (dmg > 1) applyDamage(a, null, dmg, d < 1.6 ? 'legs' : 'chest', 'mine', 0.95, c.sub(P).normalize());
  }
}
function smMineTick() {
  if (NET.client) return;
  const t = game.time;
  SM.mines.forEach((m, i) => {
    if (!m.on) {
      if (m.reT && t >= m.reT) { const [x, z] = smMinePos(); m.x = x; m.z = z; m.y = terrainH(x, z); m.on = true; m.reT = 0; smMineMatrices(); NET.ev({ t: 'sma', i, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 }); }
      return;
    }
    if (m.trig) { if (t >= m.trig) { smMineBoom(i); m.reT = t + smR(50, 110); NET.ev({ t: 'smb', i }); } return; }
    for (const a of actors) {
      if (!a.alive || a.isHostage || a.veh) continue;
      const dx = a.pos.x - m.x, dz = a.pos.z - m.z;
      if (dx * dx + dz * dz < 0.75 && Math.abs(a.pos.y - m.y) < 1) { m.trig = t + 0.35; smMineClick(m); NET.ev({ t: 'smt', i }); break; }
    }
  });
}

// ---------------------------------------------------------------------
//  隨機空襲 (雙方都會被炸) 與砲擊、遠方砲聲
// ---------------------------------------------------------------------
function smAirRaid() {
  // 挑士兵聚集的地方 (不炸指揮部附近,免得一顆炸彈就結束比賽)
  const pool = actors.filter(a => a.alive && !a.isHostage && Math.abs(a.pos.z) < SM_HQ - 40);
  let x, z;
  if (pool.length && smRng() < 0.8) { const a = pool[Math.floor(Math.random() * pool.length)]; x = a.pos.x + rand(-12, 12); z = a.pos.z + rand(-12, 12); }
  else { x = rand(-170, 170); z = rand(-150, 150); }
  z = clamp(z, -(SM_HQ - 40), SM_HQ - 40);
  const yaw = Math.random() < 0.5 ? rand(-0.5, 0.5) : Math.PI / 2 + rand(-0.5, 0.5);
  warStrikeAdd(null, x, z, yaw, game.time, null);
  NET.ev({ t: 'as', tm: null, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, y: Math.round(yaw * 1000) / 1000, n: -1 });
}
function smTick(dt) {
  if (CUR_MAP !== 'somme' || !isWar() || game.state !== 'live') return;
  smMineTick();
  // 遠方砲聲
  SM.rumbleT -= dt;
  if (SM.rumbleT <= 0) {
    SM.rumbleT = rand(2.5, 7);
    const a = rand(0, TAU), P = new V3(camera.position.x + Math.cos(a) * 260, 10, camera.position.z + Math.sin(a) * 260);
    Snd.play('explosion', { pos: P, vol: rand(0.25, 0.45), range: 260, curve: 0.5, rev: 0.9, air: 30 });
  }
  if (NET.client) return;
  SM.airT -= dt;
  if (SM.airT <= 0) { SM.airT = rand(28, 55); smAirRaid(); }
  // 零星砲擊:落在無人地帶與前線附近
  SM.shellT -= dt;
  if (SM.shellT <= 0) {
    SM.shellT = rand(6, 13);
    const tg = actors.filter(a => a.alive && Math.abs(a.pos.z) < SM_FRONT + 10);
    let x, z;
    if (tg.length && Math.random() < 0.6) { const a = tg[Math.floor(Math.random() * tg.length)]; x = a.pos.x + rand(-25, 25); z = a.pos.z + rand(-25, 25); }
    else { x = rand(-185, 185); z = rand(-110, 110); }
    ww2Fire(x, clamp(z, -SM_FRONT - 10, SM_FRONT + 10), 'g');
  }
}
// ---------------------------------------------------------------------
//  煙硝:低空飄移的戰場硝煙 (大片柔和雲團,隨風緩慢漂移) + 燃燒點的黑煙柱
// ---------------------------------------------------------------------
const SM_HAZE_U = { t: { value: 0 }, fogC: { value: new V3() }, fogD: { value: 0 }, sunC: { value: new V3() }, sunD: { value: new V3() }, amb: { value: new V3() } };
function smHaze() {
  const n = 140, base = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
  g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
  const A = new Float32Array(n * 4), B = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const front = i < 95, x = smR(-200, 200), z = front ? smR(-135, 135) : smR(-280, 280), s = front ? smR(14, 30) : smR(18, 36);
    A.set([x, terrainH(x, z) + s * smR(0.12, 0.2), z, s], i * 4);
    B.set([smRng() * 100, smR(0.6, 1.5), smR(0.32, 0.6) * (front ? 1 : 0.7), smR(0.35, 0.75)], i * 4);
  }
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    uniforms: SM_HAZE_U, transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute vec4 aA, aB; uniform float t; varying vec2 vUv; varying float vS, vA, vD; varying vec3 vW;
      void main(){
        vec3 c = aA.xyz; float s = aA.w;
        c.x = mod(c.x + t * aB.y + 200.0, 400.0) - 200.0;               // 隨風往東飄,出界從另一邊回來
        c.y += sin(t * 0.05 + aB.x) * 1.2;
        float edge = smoothstep(200.0, 175.0, abs(c.x));
        vec3 cr = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), cu = vec3(0.0, 1.0, 0.0);
        float ang = aB.x + t * 0.01 * (fract(aB.x) - 0.5);
        vec2 q = position.xy; q = vec2(q.x * cos(ang) - q.y * sin(ang), q.x * sin(ang) + q.y * cos(ang));
        vec3 w = c + cr * q.x * s + cu * q.y * s * 0.55;
        vUv = uv; vS = aB.x; vA = aB.z * edge; vW = w;
        vec4 mv = viewMatrix * vec4(w, 1.0); vD = -mv.z;
        vA *= smoothstep(4.0, 22.0, vD);                                   // 靠近鏡頭時淡出,免得糊住整個畫面
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float t, fogD; uniform vec3 fogC, sunC, sunD, amb; varying vec2 vUv; varying float vS, vA, vD; varying vec3 vW;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec2 p = vUv * 2.0 - 1.0; float r = length(p);
        vec2 q = vUv * 3.0 + vS + vec2(t * 0.02, 0.0);
        float n = n2(q) * 0.55 + n2(q * 2.1 + 3.0) * 0.3 + n2(q * 4.3 - 1.0) * 0.15;
        float a = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.7) * vA;
        a *= smoothstep(0.0, 0.45, vUv.y);                               // 底部淡掉,插進地面時不會有硬邊
        a *= 0.65 + 0.35 * n;
        if (a < 0.004) discard;
        vec3 v = normalize(vW - cameraPosition);
        float fw = pow(max(dot(v, sunD), 0.0), 5.0);
        vec3 col = amb * (0.85 + 0.35 * n) + sunC * (0.45 * vUv.y + 1.8 * fw);
        float f = 1.0 - exp(-fogD * fogD * vD * vD);
        col = mix(col, fogC, f * 0.85);
        gl_FragColor = vec4(col, a);
      }`,
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; scene.add(o); SM.haze = o;
}
function smHazeTick(dt) {
  SM_HAZE_U.t.value += dt;
  SM_HAZE_U.fogC.value.set(scene.fog.color.r, scene.fog.color.g, scene.fog.color.b); SM_HAZE_U.fogD.value = scene.fog.density;
  SM_HAZE_U.sunC.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity * 0.32);
  SM_HAZE_U.sunD.value.copy(SUN_DIR);
  SM_HAZE_U.amb.value.set(hemi.color.r, hemi.color.g, hemi.color.b).multiplyScalar(hemi.intensity * 0.55).lerp(new V3(0.5, 0.42, 0.38), 0.55);
  // 燃燒點冒黑煙
  SM.smokeT -= dt;
  if (SM.smokeT <= 0 && SM.fires) {
    SM.smokeT = 0.3;
    for (const [x, y, z, k] of SM.fires) {
      if (camera.position.distanceTo(_smP.set(x, y, z)) > 360) continue;
      const l = rand(0.05, 0.12) + k * 0.1;
      PS.soft.spawn(_smP, _smS.set(rand(-0.3, 0.3) + 0.8, rand(2.4, 3.4), rand(-0.3, 0.3)), [l, l * 0.96, l * 0.92], rand(9, 13), rand(1.8, 2.6), rand(11, 17), 0.62, -0.03, 0.25, rand(-0.4, 0.4));
      if (k < 0.5 && Math.random() < 0.35) PS.soft.spawn(_smP.set(x + rand(-0.4, 0.4), y - 1.2, z + rand(-0.4, 0.4)), _smS.set(0, rand(1, 2), 0), [1.0, 0.45, 0.12], rand(0.4, 0.7), 0.5, 1.2, 0.9, 0, 1);
    }
  }
}
// 鐵絲網:尋路時加成本 (盡量垂直穿過或走缺口)、目標點不要落在網裡
const smInWire = (x, z) => { const az = Math.abs(z); return az > SM_WIRE[0] - 1.6 && az < SM_WIRE[1] + 1.6 && SM_WIRE.some(w => Math.abs(az - w) < 1.4) && !smWireGap(x); };
function smWirePen() {
  if (!NAV.nodes || NAV.penFor === NAV.nodes) return;
  NAV.pen = new Float32Array(NAV.nodes.length); NAV.penFor = NAV.nodes;
  NAV.nodes.forEach((n, i) => { if (smInWire(n.x, n.z)) NAV.pen[i] = 7; });
}
function smGoalFix(p) {
  if (!p || !smInWire(p[0], p[1])) return;
  const s = Math.sign(p[1]); p[1] = s * (SM_WIRE[1] + 3.2);
}
function smStart() { smWirePen(); SM.airT = rand(25, 40); SM.shellT = rand(8, 14); for (const m of SM.mines) { m.trig = 0; m.reT = 0; m.on = true; } smMineMatrices(); }
// 客人收到主機的事件
function smNetEv(d) {
  const m = SM.mines[d.i]; if (!m) return true;
  if (d.t === 'smt') smMineClick(m);
  else if (d.t === 'smb') smMineBoom(d.i);
  else if (d.t === 'sma') { m.x = d.x; m.z = d.z; m.y = terrainH(d.x, d.z); m.on = true; smMineMatrices(); }
  return true;
}
// 移動:爬出壕溝 / 彈坑的陡坡會變慢,穿過鐵絲網非常慢
// 壕溝牆壁:腳在溝底時不能穿進木板護牆;朝牆推 0.3 秒或跳躍才會翻出去
const SM_WALL = 1.34 - PR - 0.04;
function smWallClamp(a, dt) {
  if (a.veh || !SM.si) return;
  const ix = Math.round((a.pos.x + SM_X) / SM_RES), iz = Math.round((a.pos.z + SM_Z) / SM_RES);
  if (ix < 0 || iz < 0 || ix >= SM_NX || iz >= SM_NZ) return;
  const k = SM.si[iz * SM_NX + ix]; if (k < 0) return;
  const s = SM.segs[k], dx = s.bx - s.ax, dz = s.bz - s.az, L2 = dx * dx + dz * dz;
  const t = clamp(((a.pos.x - s.ax) * dx + (a.pos.z - s.az) * dz) / L2, 0, 1), px = s.ax + dx * t, pz = s.az + dz * t;
  let ox = a.pos.x - px, oz = a.pos.z - pz; const d = Math.hypot(ox, oz);
  if (d <= SM_WALL || d > 2.2) { a.smPush = 0; return; }
  ox /= d; oz /= d;
  if (terrainH(px + ox * 2.4, pz + oz * 2.4) - a.pos.y < 0.55) return;          // 已經爬到上緣附近
  if ((a.smClimb || 0) > game.time) return;
  const out = a.vel.x * ox + a.vel.z * oz, sp = Math.hypot(a.vel.x, a.vel.z);
  if (a.vel.y > 2 && out > 0.5) { a.smClimb = game.time + 0.9; return; }       // 跳躍翻出
  if (out > 0.8 && out > sp * 0.5) { a.smPush = (a.smPush || 0) + dt; if (a.smPush > 0.3) { a.smClimb = game.time + 0.9; a.smPush = 0; a.vel.y = Math.max(a.vel.y, 3.2); return; } }
  else a.smPush = 0;
  const over = d - SM_WALL, nd = over < 0.35 ? SM_WALL : d - Math.max(0.35, 6 * dt);
  a.pos.x = px + ox * nd; a.pos.z = pz + oz * nd;
  if (out > 0) { a.vel.x -= ox * out; a.vel.z -= oz * out; }
}
// 安全網:任何情況都不會掉到地表下面
function smGroundFix(a) {
  if (a.veh) return;
  const th = terrainH(a.pos.x, a.pos.z);
  if (a.pos.y < th - 0.25) { a.pos.y = th; if (a.vel.y < 0) a.vel.y = 0; a.onGround = true; }
}
function smMoveMod(a) {
  if (a.veh) return;
  const vx = a.vel.x, vz = a.vel.z, sp = Math.hypot(vx, vz); if (sp < 0.3) return;
  let k = 1;
  if (a.onGround) { const dh = terrainH(a.pos.x + vx / sp * 0.45, a.pos.z + vz / sp * 0.45) - terrainH(a.pos.x, a.pos.z); if (dh > 0.28) k = 0.55; }
  const az = Math.abs(a.pos.z);
  if (k < 1) { a.vel.x *= k; a.vel.z *= k; }
  // 鐵絲網:穿越時限速 (不再每格累乘減速,避免整排士兵卡在網裡)
  if (az > SM_WIRE[0] - 1.3 && az < SM_WIRE[1] + 1.3 && SM_WIRE.some(w => Math.abs(az - w) < 1.1) && !smWireGap(a.pos.x)) {
    const s2 = Math.hypot(a.vel.x, a.vel.z), cap = 2.1; if (s2 > cap) { a.vel.x *= cap / s2; a.vel.z *= cap / s2; }
  }
}
// 一戰雙翼機 (空襲用)
let SM_PLANE_M = null;
function smBiplane() {
  if (!SM_PLANE_M) SM_PLANE_M = [std({ color: 0x6a6a4e, roughness: 0.85 }), std({ color: 0x8a7a5a, roughness: 0.9 })];
  const [m, w] = SM_PLANE_M, g = new THREE.Group();
  const add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; g.add(o); };
  add(new THREE.CylinderGeometry(0.55, 0.3, 7, 8).rotateX(Math.PI / 2), m, 0, 0, 0);
  add(new THREE.BoxGeometry(10, 0.12, 1.6), w, 0, 0.9, -1.2); add(new THREE.BoxGeometry(9, 0.12, 1.5), w, 0, -0.5, -1.0);
  for (const x of [-3.5, 3.5, -1.2, 1.2]) add(new THREE.BoxGeometry(0.06, 1.4, 0.06), m, x, 0.2, -1.1);
  add(new THREE.BoxGeometry(3.2, 0.1, 0.9), w, 0, 0.2, 3.2); add(new THREE.BoxGeometry(0.1, 1.2, 0.9), w, 0, 0.75, 3.3);
  add(new THREE.BoxGeometry(2.4, 0.1, 0.15), m, 0, 0, -3.65);   // 螺旋槳
  g.userData.prop = g.children[g.children.length - 1];
  return g;
}
