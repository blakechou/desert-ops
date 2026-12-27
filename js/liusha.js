'use strict';
// ======================================================================
//  第十七章的地圖:沙蘭港 (zmOnly)。被沙埋掉一半的沙漠港城
//   海灘 → 防沙公路 → 水務所 → 防沙門 → 有頂市集 → 流沙廣場 → 衛生所 → 定日鏡場 → 車站 → 調車場、轉車台、機車庫 → 一號月台
//  可以走的地方是平的,外圍的沙丘是地面網格;房子蓋在沙丘裡,只露出上半截。沙暴與流沙在 shachen.js
// ======================================================================
const LS_WALK = [
  [-150, 20, -104, 60], [-104, 28, -60, 50], [-80, -6, -66, 28], [-92, -40, -56, -6], [-56, -32, -48, -16], [-48, -34, -6, -12], [-6, -50, 44, 6], [12, 6, 28, 30],
  [2, 30, 40, 54], [40, 38, 46, 46], [46, 14, 98, 60], [66, 4, 78, 14], [58, -14, 92, 4], [50, -60, 150, -14], [150, -58, 176, -30],
];
// 房間:範圍、牆高、門 [邊, 從, 到]、隔間牆 [x1, z1, x2, z2]
const LS_ROOM = {
  post: { r: [-82, 43, -71, 50], h: 3.2, d: [['n', -79, -75]] },
  water: { r: [-91, -40, -67, -28], h: 4, d: [['s', -82, -77]] },
  clinic: { r: [2, 30, 40, 54], h: 4.2, d: [['n', 15, 25], ['e', 40, 44]], w: [[2.4, 40.8, 10, 41.1], [14, 40.8, 27, 41.1], [31, 40.8, 34, 41.1], [34, 44.4, 39.6, 44.7]] },
  station: { r: [58, -14, 92, 4], h: 5.4, d: [['s', 68, 76], ['n', 69, 77]], w: [[80, -13.6, 80.3, -8], [80, -4.6, 80.3, -2.6], [80, -2.8, 91.6, -2.5]] },
  shed: { r: [150, -58, 176, -30], h: 6.4, d: [['w', -46, -42]] },
  hut: { r: [66, 33, 76, 41], h: 3.4, d: [['s', 68.5, 73]] },
  box: { r: [106, -59, 114, -53], h: 3.2, d: [['s', 108, 112]] },
};
const LS_BAZ = [-47, -33, -7, -13], LS_CAN = [60, -20, 122, -14.6], LS_ARC = [12.4, 13, 15.6, 25];   // 市集、月台遮雨棚、街邊的騎樓
// 沙暴時可以躲的地方 [x1, z1, x2, z2, 名稱, 第幾關之後才進得去]
const LS_SAFE = [[...LS_ROOM.post.r, '哨站', 0], [...LS_ROOM.water.r, '水務所', 1], [...LS_BAZ, '市集', 3], [...LS_ARC, '騎樓', 5], [...LS_ROOM.clinic.r, '衛生所', 5], [...LS_ROOM.hut.r, '控制室', 6], [...LS_ROOM.station.r, '車站', 7], [...LS_CAN, '月台', 8], [...LS_ROOM.box.r, '號誌房', 8], [...LS_ROOM.shed.r, '機車庫', 10], [-141, 23, -134, 29, '海關棚', 0]];
// 流沙 [x, z, 半徑x, 半徑z, 抽乾的關卡 (0 = 一直都在)]
const LS_PIT = [[-119, 36, 5, 4, 0], [-70.5, -15, 3.6, 4.4, 0], [8, -33, 6.4, 5.4, 5], [23, -14, 8, 6, 5], [30, -35, 6.4, 6, 5], [17, -45, 4.6, 3.6, 5], [6, -9, 5, 4.4, 5], [90, 41, 4.4, 5.6, 0], [57, 52, 6, 4.4, 0], [79, 21, 4.6, 3.4, 0], [122, -53, 5, 4.4, 0], [72, -42, 5.4, 4.6, 0]];
const LS_PLANK = [[-6, -23.4, 36, -21.6], [7.1, -40, 8.9, -22], [22.1, -22, 23.9, -7], [29.1, -42, 30.9, -28]];
const LS_TT = [141, -44, 8], LS_TZ = -22, LS_TOWER = [47, -21], LS_SOL = [71, 29], LS_SW = [[84, -31], [112, -46], [127, -30]];   // 轉車台、一號軌的 z、風向塔、集熱塔、轉轍器
const LS_TRACK = [[52, 640, -22], [52, 149, -28], [52, 149, -34], [52, 126, -40], [52, 133, -44], [52, 118, -50]];
const LS_WAG = [[70, -28, 0], [101, -34, 1], [62, -34, 0], [88, -40, 1], [100, -50, 0], [64, -50, 1], [118, -34, 0]];   // 停在調車場的車廂:x、z、種類
const lsIn = (r, x, z, p = 0) => x > r[0] - p && x < r[2] + p && z > r[1] - p && z < r[3] + p;
// 走到這一帶之前,至少要完成第幾個目標
function lsNeed(x, z) {
  if (x > 149.5) return 10; if (x > 49 && z < -14) return 8; if (x > 57 && x < 93 && z < 13) return 7; if (x > 41) return z > 12 ? 6 : 0;
  if (x > 1 && z > 9) return 5; if (x > -52) return 3; return 0;
}
function lsSpawnBlock(n) {
  const s = ZM.stage | 0, x = n.x, z = n.z; if (s < lsNeed(x, z)) return true; if (lsPitAt(x, z)) return true;
  if (s >= 8) return x < 49 || z > 4; if (s >= 6) return x < 2 || z < 5 && x < 49; if (s >= 5) return x < -50; if (s >= 3) return x < -92 || z > 10 && x < 0; return false;
}

MAPDEFS.liusha = {
  name: '沙蘭港', sub: '被沙埋住的港城', zmOnly: true, navStep: 2, walk: LS_WALK,
  layout: { x0: -152, z0: -64, w: 332, h: 128, sx: [-104, -56, -6, 46, 98, 150], sz: [-14, 6, 28] },
  bounds: { minX: -150, maxX: 176, minZ: -60, maxZ: 60 },
  blockH: (x1, z1, w, h) => { BLOCK_Y = -60; boxes.push({ min: { x: x1, y: -1, z: z1 }, max: { x: x1 + w, y: 5, z: z1 + h }, mat: 'sand' }); return 0.05; },
  sites: { A: { x1: -48, z1: -34, x2: -6, z2: -12, plant: [-26, -23] }, B: { x1: 60, z1: -60, x2: 140, z2: -24, plant: [100, -30] } },
  spawn: { T: { x: -136, z: 46 }, CT: { x: 100, z: -30 } }, hostages: [], hostageRoom: [-136, 46], rescue: { x: 100, z: -30, r: 8 },
  pts: { tsp: [-136, 46], ctsp: [100, -30], A: [-26, -23], B: [100, -30] },
  zmRoute: [[-136, 46], [-77, 39], [-79, -33], [-60, -24], [-27, -23], [-2, -22.5], [20, 47.5], [53, 36], [86, -8], [98, -25.6], [130, -34], [163, -44]],
  zmTruck: { E: [100, -17.4] },
  zmSpot: { key: [[-79, -37.6], [20, 51.4], [89.6, -8]], alarm: [130, -31.4], truck: [92, -15.4] },
  zmSwitch: { at: LS_SW, title: '三座轉轍器都卡住了', hint: '調車場有三座轉轍器 (藍色光柱)。扳過去之後，彈簧 {h} 秒會把它拉回來 — 要同時全部扳到位，分頭行動！',
    top: '扳動三座轉轍器', sub: '{h} 秒會彈回來，要同時全部到位', use: '扳動轉轍器', did: '扳動了轉轍器', left: '其他的要在 {h} 秒內扳過去', out: '有一座轉轍器彈回去了！' },
  zmCoop: { duo: [[-58.4, -36], [-58.4, -12]], sync: [[2, -45.5], [39, -44], [37, 0]], relay: [[70.8, 37], [52, 45], [54, 20], [92, 26]] },
  zmCoopTxt: {
    duo: { title: '市集的防沙門', hint: '門的兩邊各有一座絞盤，要兩個人同時轉。各站一個人按 E，一起撐 6 秒。', tag: ['北側絞盤', '南側絞盤'], use: '轉動絞盤', need: 6 },
    sync: { title: '抽乾流沙', hint: '廣場的角落有三台抽水機。每一台都要有人按 E 顧著，累積 20 秒。離開就會停機，走路要避開流沙！', tag: ['北側抽水機', '東側抽水機', '南側抽水機'], use: '啟動抽水機並顧著' },
    relay: { title: '定日鏡對準', hint: '一個人到塔下的控制室讀《日照表》，用打字 (Enter) 或語音告訴隊友；其他人轉三面鏡子。到位後由讀表的人按 E 確認。', tag: ['日照表', '紅鏡', '黃鏡', '藍鏡'], read: '讀日照表', ok: '確認角度', bad: '角度不對，光打在沙地上！再核對一次三面鏡子。', who: '讀日照表的人' },
  },
  zmGates: [
    { r: [-52.4, -32, -51.6, -16, 4.6], at: 3, mat: 'lsGate' }, { r: [12, 8, 28, 11, 4], at: 5, hide: 1 }, { r: [40.9, 38, 41.7, 46, 4], at: 6, mat: 'lsGate' }, { r: [66, 8.6, 78, 9.4, 4], at: 7, mat: 'lsGate' },
    { r: [69, -14.3, 77, -13.6, 3.2], at: 8, mat: 'lsGate' }, { r: [133.6, -45.7, 139.3, -42.3, 3.6], at: 10, hide: 1 }, { r: [142.7, -46, 150.6, -42, 3.6], at: 10, hide: 1 },
  ],
  zmSpawnBlock: n => lsSpawnBlock(n), zmLocked: () => false,
  zmBarrels: [[-112, 56], [-128, 26], [-96, 32], [-68, 46], [-69, 12], [-60, -32], [-88, -12], [-44, -30], [-12, -16], [-2, -46], [40, -10], [26, 26], [6, 34], [37, 34], [49, 57], [96, 16], [62, 17], [61, -10], [54, -56], [80, -54], [94, -46], [146, -20], [128, -18], [146, -56], [154, -34], [172, -54]],
  zmCinePan: [[-152, 13, 84], [-140, 10, 72], [-128, 5.4, 54], [-122, 3, 46]],
  noDecor: () => true, noWallDecal: () => true, noCity: true, noMount: true,
  theme: { tex: { wall: 'wall_plaster', wall2: 'wall_brick', ground: 'ground_sand', concrete: 'concrete', crate: 'crate', container: 'container' },
    albedo: { wall: 0.4, wall2: 0.36, concrete: 0.38, ground: 0.34 }, sun: 0xffbe7c, sunI: 1.7, hemi: [0x94a2aa, 0x5e4c36, 0.56], fog: 0x8c7352, fogD: 0.0066, sunDir: [0.74, 0.5, 0.34],
    sky: { zen: [0.15, 0.2, 0.26], hor: [0.62, 0.49, 0.34], gnd: [0.38, 0.29, 0.19], glow: [1, 0.72, 0.4], glowI: 0.65, cld: [0.34, 0.3, 0.26], cldLit: [0.84, 0.66, 0.46], cldK: 0.9 } },
  build: buildLiusha,
};

// ---------------------------------------------------------------------
//  材質:曬褪色的灰泥、風吹上去的沙;借用古城的蓋房子工具,換成乾燥版的材質
// ---------------------------------------------------------------------
function lsAge(m, k = 1) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 gP; varying vec3 gN;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { mat4 gm = modelMatrix;
      #ifdef USE_INSTANCING
        gm = modelMatrix * instanceMatrix;
      #endif
      gP = (gm * vec4(position, 1.0)).xyz; gN = mat3(gm) * normal; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 gP; varying vec3 gN;
      float gH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float gV(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gH(i), gH(i + vec2(1.0, 0.0)), f.x), mix(gH(i + vec2(0.0, 1.0)), gH(i + 1.0), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float a = gP.x + gP.z * 0.83, n = gV(vec2(a * 0.7, gP.y * 0.8)) * 0.6 + gV(vec2(a * 2.6, gP.y * 2.1)) * 0.4;
        vec3 sand = vec3(0.40, 0.275, 0.15) * (0.8 + 0.35 * n);
        float low = 1.0 - smoothstep(0.05, 0.35 + 1.1 * n, gP.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, sand, low * 0.7 * ${k.toFixed(2)});
        diffuseColor.rgb *= 1.0 - 0.24 * smoothstep(0.55, 0.9, gV(vec2(a * 2.2, gP.y * 0.2))) * (0.4 + 0.6 * n);
        diffuseColor.rgb *= 0.88 + 0.24 * gV(vec2(a * 0.16, gP.y * 0.2 + gP.z * 0.05));
        vec3 q = normalize(gN); diffuseColor.rgb = mix(diffuseColor.rgb, sand, smoothstep(0.55, 0.9, q.y) * 0.8 * ${k.toFixed(2)});
        diffuseColor.rgb = mix(diffuseColor.rgb, sand * 1.1, smoothstep(0.3, 1.0, q.x) * 0.22 * ${k.toFixed(2)}); }`);
  };
  m.customProgramCacheKey = () => 'lsAge' + k; return m;
}
const LS_GC = ['gcSand', 'gcRub', 'gcMudb', 'gcMudc', 'gcPave', 'gcTrim', 'gcBand', 'gcWood', 'gcDark'];
function lsMats() {
  zmMats(); ylMats(); extraMats(); containerMats(); const M = MATS;
  const ph = (k, id, col, tint, o = {}, ag = 1) => { if (M[k]) return M[k]; const m = M[k] = std(Object.assign({ color: col, roughness: 0.95 }, o)); if (ag) lsAge(m, ag); if (location.protocol !== 'file:') PH.loadSet(id).then(ok => { if (!ok) return; m.map = PH.t(id, 'diff'); m.normalMap = PH.t(id, 'nor'); m.color.set(tint).convertSRGBToLinear(); m.needsUpdate = true; }); return m; };
  ph('ls_gcSand', 'sandstone_blocks_05', 0xc2a878, 0xe8cfa2); ph('ls_gcRub', 'rough_block_wall', 0xb7a07a, 0xdcc49a); ph('ls_gcMudb', 'plastered_wall', 0xd0bd98, 0xd8c29c); ph('ls_gcMudc', 'plastered_wall', 0xb89a70, 0xd8b890); ph('ls_gcPave', 'sandstone_blocks_05', 0xb09870, 0xb8a37c, {}, 0.3);
  ph('lsPlas', 'plastered_wall', 0xd8d2c0, 0xf6efe0, {}, 0.5); ph('lsConc', 'concrete_wall_003', 0xa8a294, 0xe0d8c6, {}, 0.7); ph('lsIron', 'corrugated_iron', 0x9a8670, 0xd8c0a0, { metalness: 0.3, roughness: 0.75, side: THREE.DoubleSide }, 0.6); ph('lsBrick', 'red_brick_03', 0x946a50, 0xd8b498, {}, 0.8); ph('lsRoad', 'asphalt_02', 0x6a6256, 0xb8a88c, { roughness: 0.95 }, 0.35); ph('lsFloor', 'concrete_wall_003', 0x8c8474, 0xb8ac94, { roughness: 0.8 }, 0);
  if (!M.lsGround) {   // 細沙:風吹出來的波紋、一點點碎貝殼與小石子
    const S = 512, h = new Float32Array(S * S), W = (x, y) => { const u = x / S * TAU, v = y / S * TAU, q = Math.sin(u + Math.sin(v) * 1.1) * 0.9 + Math.sin(v * 2 + u) * 0.5; return Math.sin(v * 15 + q * 2.6 + Math.sin(u * 3 + v) * 0.7); };
    const m = rfPaint('lsSandP', S, S, c => { const im = c.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = W(x, y), n = Math.random(), i = (y * S + x) * 4, u = x / S * TAU, v = y / S * TAU, l = 0.9 + 0.055 * k + 0.09 * (n - 0.5) + 0.04 * Math.sin(u * 2 + Math.sin(v * 3)) * Math.sin(v * 2); h[y * S + x] = 0.5 + 0.2 * k + 0.12 * n; im.data[i] = 206 * l; im.data[i + 1] = 162 * l; im.data[i + 2] = 104 * l; im.data[i + 3] = 255; } c.putImageData(im, 0, 0); for (let i = 0; i < 240; i++) { c.fillStyle = i % 3 ? '#8a6c4470' : '#f6e4c080'; c.beginPath(); c.ellipse(Math.random() * S, Math.random() * S, 0.6 + Math.random() * 1.6, 0.5 + Math.random(), 0, 0, TAU); c.fill(); } }, false, { roughness: 1 });
    m.normalMap = canvasTex(heightToNormalCanvas(h, S, 1.6)); m.vertexColors = true; M.lsGround = m; M.lsDrift = m;
  }
  M.ls_gcTrim = M.ls_gcTrim || lsAge(std({ color: 0xb8a684, roughness: 0.92 }), 0.8); M.ls_gcBand = M.ls_gcBand || lsAge(std({ color: 0x4d7f8c, roughness: 0.6 }), 0.6); M.ls_gcWood = M.ls_gcWood || std({ color: 0x6b5138, roughness: 0.95 }); M.ls_gcDark = M.ls_gcDark || std({ color: 0x1c150e, roughness: 1 });
  M.lsBlack = M.lsBlack || std({ color: 0x1c1a18, metalness: 0.35, roughness: 0.65 }); M.lsRust = M.lsRust || lsAge(std({ color: 0x74432a, metalness: 0.3, roughness: 0.85 }), 0.6); M.lsRail = M.lsRail || std({ color: 0x8c7c6c, metalness: 0.7, roughness: 0.45 }); M.lsWood = M.lsWood || lsAge(std({ color: 0x7d6446, roughness: 0.95 }), 0.4); M.lsMirror = M.lsMirror || std({ color: 0xcfe0ea, metalness: 1, roughness: 0.05, envMapIntensity: 1.6, side: THREE.DoubleSide }); M.lsLamp = M.lsLamp || new THREE.MeshBasicMaterial({ color: 0xffe2a8 });
  if (!M.lsCeil) { M.lsCeil = rfPaint('lsCeilP', 256, 256, c => { c.fillStyle = '#b3a184'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 26; i++) { const x = srand() * 256, y = srand() * 256, q = 10 + srand() * 34, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, '#6e563630'); g.addColorStop(0.85, '#6e563628'); g.addColorStop(1, '#6e563600'); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); } c.fillStyle = '#7d6c5080'; for (let y = 0; y < 256; y += 32) c.fillRect(0, y, 256, 2); }, false, { roughness: 1 });
    M.lsPaper = std({ color: 0xd8cfb8, roughness: 1 }); M.lsGreen = lsAge(std({ color: 0x55695a, metalness: 0.2, roughness: 0.7 }), 0.5); M.lsSkin = std({ color: 0x7a4f34, roughness: 0.8 }); }
  if (!M.lsPlank) M.lsPlank = rfPaint('lsPlankP', 256, 256, c => { c.fillStyle = '#7c6040'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 380; i++) { c.fillStyle = ['#94784f50', '#4c382260', '#a88a5a40'][i % 3]; c.fillRect(srand() * 256, srand() * 256, 30 + srand() * 160, 1 + srand() * 3); } }, false, { roughness: 0.95 });
  M.lsGate = M.lsGate || (() => { const m = rfPaint('lsGateP', 256, 256, c => { c.fillStyle = '#5d7276'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { c.fillStyle = ['#7c8f9030', '#6e452c60', '#8c5a3650', '#38484a40'][i & 3]; c.beginPath(); c.ellipse(srand() * 256, srand() * 256, 2 + srand() * 14, 2 + srand() * 24, 0, 0, TAU); c.fill(); } c.fillStyle = '#2c3638'; for (const q of [0, 84, 168, 250]) c.fillRect(q, 0, 6, 256); for (const y of [0, 124, 250]) c.fillRect(0, y, 256, 6); c.fillStyle = '#c8a040'; c.fillRect(0, 200, 256, 22); c.fillStyle = '#1c1a16'; for (let i = -1; i < 9; i++) { c.beginPath(); c.moveTo(i * 32, 222); c.lineTo(i * 32 + 16, 222); c.lineTo(i * 32 + 32, 200); c.lineTo(i * 32 + 16, 200); c.fill(); } }, false, { metalness: 0.1, roughness: 0.75 }); m.color.setScalar(1.7); m.emissive.setHex(0x3c464a); m.emissiveIntensity = 0.35; m.emissiveMap = m.map; return lsAge(m, 0.4); })();
  // 市集的布棚:曬褪色的條紋
  for (const [k, a, b] of [['A', '#a8583c', '#dcc8a0'], ['B', '#3f7280', '#dcd0b0'], ['C', '#a88434', '#e4d6b4'], ['D', '#6c4a5a', '#d8c4a4']]) if (!M['lsCloth' + k]) M['lsCloth' + k] = rfPaint('lsClothP' + k, 128, 128, c => { c.fillStyle = b; c.fillRect(0, 0, 128, 128); c.fillStyle = a; for (let i = 0; i < 4; i++) c.fillRect(i * 32, 0, 16, 128); for (let i = 0; i < 900; i++) { c.fillStyle = i % 2 ? '#fff2d018' : '#5a401c1c'; c.fillRect(srand() * 128, srand() * 128, 1 + srand() * 10, 1); } }, false, { side: THREE.DoubleSide, roughness: 1 });
}
// 牌子:深底淺字 (字不隨距離糊掉)
const lsSign = (key, w, h, lines, bg = '#1f4a58', fg = '#f0e6cc') => rfPaint('lsS_' + key, w, h, c => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = fg; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [t, x, y, s, col] of lines) { c.fillStyle = col || fg; c.font = `bold ${s}px "PingFang TC","Microsoft JhengHei",sans-serif`; c.fillText(t, x, y, w - 24); } for (let i = 0; i < w * 3; i++) { c.fillStyle = i % 2 ? '#c8a47020' : '#6a4a2826'; c.fillRect(srand() * w, srand() * h, 1 + srand() * 6, 1 + srand() * 3); } const g = c.createLinearGradient(0, h * 0.5, 0, h); g.addColorStop(0, '#c09c6800'); g.addColorStop(1, '#c09c6890'); c.fillStyle = g; c.fillRect(0, h * 0.5, w, h * 0.5); }, false, { roughness: 0.85 });

// 合批過的材質會打開頂點顏色,單獨放的零件也要有,不然會變成黑色
const lsWhite = g => { if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
// 沙丘的高度 (可以走的地方 = 0)
function lsDune(x, z) {
  let d = 1e9; for (const r of LS_WALK) d = Math.min(d, Math.hypot(Math.max(0, r[0] - x, x - r[2]), Math.max(0, r[1] - z, z - r[3])));
  if (d <= 0) return [0, 0];
  const a = Math.sin(x * 0.045 + Math.sin(z * 0.03) * 1.6) * Math.cos(z * 0.052 + Math.sin(x * 0.02)), b = Math.sin(x * 0.17 + z * 0.09) * Math.sin(z * 0.2 - x * 0.05);
  let h = sst(0, 6, d) * (2 + b * 0.5 + a * 0.5) + sst(10, 46, d) * (6 + 5 * a + b) + sst(50, 130, d) * 9;
  h *= 1 - 0.94 * sst(4.4, 2.4, Math.abs(z - LS_TZ)) * (x > 149 ? 1 : 0);                          // 鐵路切過沙丘
  const sea = clamp(sst(-146, -176, x) + sst(58, 84, z) * sst(-82, -112, x), 0, 1), flat = clamp(sst(-128, -150, x) + sst(54, 62, z) * sst(-82, -100, x), 0, 1);
  h = h * (1 - flat * 0.93); return [h - sea * 5, d];
}

function buildLiusha() {
  BLOCK_Y = 0; lsMats(); const M = MATS, R = ckRnd(1717), rr = (a, b) => a + R() * (b - a), keep = {}; for (const k of LS_GC) { keep[k] = M[k]; M[k] = M['ls_' + k]; } gcN = 0;
  try { lsBuild(M, R, rr); } finally { for (const k of LS_GC) if (keep[k]) M[k] = keep[k]; else delete M[k]; }
}
function lsBuild(M, R, rr) {
  const solid = (x1, z1, x2, z2, y, h, m = 'concrete') => boxes.push({ min: { x: x1, y, z: z1 }, max: { x: x2, y: y + h, z: z2 }, mat: m });
  const wall = (x1, z1, x2, z2, y, h, m, mat) => { solid(x1, z1, x2, z2, y, h, mat); gcBox(x1, y, z1, x2, y + h, z2, m); };
  const bx = (x, y, z, w, h, d, m, ry = 0) => gcFrame(x, y, z, ry)(new THREE.BoxGeometry(w, h, d), m, 0, h / 2, 0);
  const cyl = (x, y, z, r0, r1, h, m, seg = 16) => gcFrame(x, y, z)(new THREE.CylinderGeometry(r1, r0, h, seg), m, 0, h / 2, 0);
  const pipe = (a, b, r, m) => { const A = new V3(...a), B = new V3(...b), L = A.distanceTo(B), g = new THREE.CylinderGeometry(r, r, L, 10); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize()))); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); addStatic(g, m); };
  const flat = (x1, z1, x2, z2, m, y = 0.012, s = 4) => gcFrame((x1 + x2) / 2, y, (z1 + z2) / 2)(gcUv(new THREE.PlaneGeometry(x2 - x1, z2 - z1), (x2 - x1) / s, (z2 - z1) / s), m, 0, 0, 0, -Math.PI / 2);
  const sign = (x, y, z, w, h, s, m) => { const p = rfFace(DECOR, x, y, z, w, h, m); p.rotation.y = GC_RY[s]; p.receiveShadow = true; };
  const inst = (geo, mat, L, shadow = true) => { if (!L.length) return; lsWhite(geo); const m = new THREE.InstancedMesh(geo, mat, L.length), o = new THREE.Object3D(); L.forEach((q, i) => { o.position.set(q[0], q[1], q[2]); o.rotation.set(q[7] || 0, q[3] || 0, q[8] || 0); o.scale.set(q[4] == null ? 1 : q[4], q[5] == null ? 1 : q[5], q[6] == null ? 1 : q[6]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const drifts = [], drift = (x, z, a, b, h, ry = 0) => drifts.push([x, -0.03, z, ry, a, h, b]);

  // ===== 地面:一整片沙,風吹出來的紋路 =====
  {
    const S = LITE ? 3 : 2, X0 = -330, Z0 = -230, NX = Math.round(760 / S), NZ = Math.round(460 / S), P = new Float32Array((NX + 1) * (NZ + 1) * 3), C = new Float32Array(P.length), U = new Float32Array((NX + 1) * (NZ + 1) * 2), I = [];
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const x = X0 + i * S, z = Z0 + j * S, k = j * (NX + 1) + i, [h] = lsDune(x, z); P.set([x, h, z], k * 3); U.set([x / 4.5, z / 4.5], k * 2);
      const w = 0.5 + 0.5 * Math.sin(x * 0.21 + Math.sin(z * 0.13) * 2) * Math.cos(z * 0.19), wet = clamp(sst(0.4, -0.8, h) + sst(-138, -150, x) * 0.6, 0, 1), q = (0.86 + 0.16 * w) * (1 - 0.45 * wet); C.set([q, q * 0.985, q * (0.95 + 0.06 * wet)], k * 3);
      if (i < NX && j < NZ) I.push(k, k + NX + 1, k + 1, k + 1, k + NX + 1, k + NX + 2);
    }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.BufferAttribute(U, 2)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); G.setIndex(I); G.computeVertexNormals();
    const m = new THREE.Mesh(G, M.lsGround); m.receiveShadow = true; m.renderOrder = -2; m.userData.lsGround = 1; scene.add(m);
    const far = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2), M.lsFar || (M.lsFar = std({ color: 0xb49468, roughness: 1 }))); far.position.y = -2.4; scene.add(far);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 1400).rotateX(-Math.PI / 2), LOOK.water(0x2c6a72)); sea.position.set(-560, -0.5, 0); scene.add(sea); const s2 = new THREE.Mesh(new THREE.PlaneGeometry(420, 500).rotateX(-Math.PI / 2), sea.material); s2.position.set(-300, -0.5, 340); scene.add(s2);
  }
  // 公路:柏油被沙蓋掉一半
  flat(-112, 33, -60, 41, M.lsRoad, 0.01, 6); flat(-77, -6, -69, 33, M.lsRoad, 0.011, 6); flat(16, 11, 24, 30, M.lsRoad, 0.011, 6);
  for (let i = 0; i < 9; i++) bx(-108 + i * 5.4, 0, 37, 2.2, 0.018, 0.16, M.ls_gcTrim); for (let i = 0; i < 7; i++) bx(-73, 0, -3 + i * 5, 0.16, 0.02, 2.2, M.ls_gcTrim);
  // 廣場與市集的石板
  { const S = []; for (const r of [[-48, -34, -6, -12], [-6, -50, 44, 6]]) for (let x = r[0] + 1; x < r[2]; x += 1.9) for (let z = r[1] + 0.9; z < r[3]; z += 1.7) { if (LS_PIT.some(p => Math.hypot((x - p[0]) / (p[2] + 1), (z - p[1]) / (p[3] + 1)) < 1) || R() < (r[0] < -10 ? 0.12 : 0.42)) continue; S.push([x, 0.004, z, rr(-0.04, 0.04), rr(1.6, 1.82), 1, rr(1.35, 1.6), rr(-0.01, 0.01), rr(-0.01, 0.01)]); } inst(new THREE.BoxGeometry(1, 0.05, 1), M.ls_gcPave, S, false); }

  // ===== 房間:牆、門洞、屋頂都是真的 =====
  const room = (K, m, roof, o = {}) => {
    const { r: [x1, z1, x2, z2], h, d, w = [] } = LS_ROOM[K], T = 0.4;
    for (const s of 'nsew') { const ax = s === 'n' || s === 's', a = ax ? x1 : z1, b = ax ? x2 : z2, D = d.filter(q => q[0] === s).sort((p, q) => p[1] - q[1]); let c = a; const seg = (u, v, y, H) => { if (v - u < 0.05) return; if (ax) { const z = s === 'n' ? z1 : z2 - T; wall(u, z, v, z + T, y, H, m); } else { const x = s === 'w' ? x1 : x2 - T; wall(x, u, x + T, v, y, H, m); } };
      for (const [, u, v] of D) { seg(c, u, 0, h); seg(u, v, 2.9, h - 2.9); c = v; } seg(c, b, 0, h);
      if (o.win !== 0) for (let q = a + 2.6; q < b - 2; q += 4.4) { if (D.some(e => q > e[1] - 1.4 && q < e[2] + 1.4)) continue; for (const f of [-1, 1]) { const off = f * (T / 2 + 0.012), p = gcFrame(ax ? q : (s === 'w' ? x1 + T / 2 : x2 - T / 2) + off, 2.05, ax ? (s === 'n' ? z1 + T / 2 : z2 - T / 2) + off : q, ax ? (f > 0 ? 0 : Math.PI) : (f > 0 ? Math.PI / 2 : -Math.PI / 2)); p(new THREE.BoxGeometry(1.5, 1.2, 0.04), M.ls_gcWood); p(new THREE.PlaneGeometry(1.3, 1), M.lsLamp, 0, 0, 0.024); for (const e of [-0.32, 0, 0.32]) p(new THREE.BoxGeometry(0.05, 1, 0.04), M.lsBlack, e, 0, 0.03); } } }
    for (const [a, b, c, e] of w) wall(a, b, c, e, 0, h, M.lsPlas);
    solid(x1, z1, x2, z2, h, 0.3); gcBox(x1 - 0.25, h, z1 - 0.25, x2 + 0.25, h + 0.3, z2 + 0.25, roof); flat(x1 + T, z1 + T, x2 - T, z2 - T, M.lsFloor, 0.014, 3.4); gcFrame((x1 + x2) / 2, h - 0.01, (z1 + z2) / 2)(gcUv(new THREE.PlaneGeometry(x2 - x1 - T, z2 - z1 - T), (x2 - x1) / 4, (z2 - z1) / 4), M.lsCeil, 0, 0, 0, Math.PI / 2);
    for (let x = x1 + 3; x < x2 - 1; x += 4) gcBox(x - 0.12, h - 0.3, z1 + T, x + 0.12, h, z2 - T, M.ls_gcWood);
    for (const [s, u, v] of d) { const c = (u + v) / 2, ax = s === 'n' || s === 's', zz = s === 'n' ? z1 : s === 's' ? z2 : c, xx = s === 'w' ? x1 : s === 'e' ? x2 : c; drift(xx + (ax ? (v - u) / 2 : 0), zz + (ax ? 0 : (v - u) / 2), 1.5, 1.4, 0.3); }
  };
  // 室內的東西:長椅、行李、檔案櫃、櫃台、布簾
  const bench = (x, z, L = 3, ry = 0) => { const p = gcFrame(x, 0, z, ry), ax = Math.abs(Math.sin(ry)) > 0.5; p(new THREE.BoxGeometry(0.5, 0.06, L), M.lsWood, 0, 0.45, 0); for (const y of [0.66, 0.86]) p(new THREE.BoxGeometry(0.05, 0.13, L), M.lsWood, -0.27, y, 0); for (const e of [-L / 2 + 0.3, L / 2 - 0.3]) { p(new THREE.BoxGeometry(0.5, 0.43, 0.06), M.lsBlack, 0, 0.21, e); p(new THREE.BoxGeometry(0.05, 0.5, 0.06), M.lsBlack, -0.25, 0.68, e); } solid(x - (ax ? L / 2 : 0.35), z - (ax ? 0.35 : L / 2), x + (ax ? L / 2 : 0.35), z + (ax ? 0.35 : L / 2), 0, 0.7, 'wood'); };
  const bags = (x, z, n, sp = 1) => { for (let i = 0; i < n; i++) { const p = gcFrame(x + rr(-sp, sp), 0, z + rr(-sp, sp), rr(0, 3)), k = i % 3, m = [M.lsSkin, M.lsGreen, M.lsClothA, M.lsClothD][i % 4]; if (k === 0) { p(new THREE.BoxGeometry(0.62, 0.42, 0.2), m, 0, 0.21, 0); p(new THREE.BoxGeometry(0.2, 0.05, 0.04), M.lsBlack, 0, 0.45, 0); for (const e of [-0.2, 0.2]) p(new THREE.BoxGeometry(0.04, 0.43, 0.21), M.lsBlack, e, 0.215, 0); } else if (k === 1) p(new THREE.SphereGeometry(0.3, 12, 8), m, 0, 0.17, 0, 0, 0, 0, 1.25, 0.65, 0.8); else { p(new THREE.BoxGeometry(0.8, 0.14, 0.52), m, 0, 0.07, 0); p(new THREE.BoxGeometry(0.3, 0.012, 0.21), M.lsPaper, 0.6, 0.02, 0.2); } } };
  const cab = (x, z, ry, n = 1) => { const p = gcFrame(x, 0, z, ry), ax = Math.abs(Math.sin(ry)) > 0.5, W = n * 0.56; for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * 0.56; p(new THREE.BoxGeometry(0.54, 1.5, 0.56), M.lsGreen, u, 0.75, 0); for (let j = 0; j < 4; j++) { const o = (i * 3 + j) % 5 === 1 ? 0.22 : 0.015; p(new THREE.BoxGeometry(0.48, 0.32, 0.03 + o), M.lsGreen, u, 0.22 + j * 0.365, 0.28 + o / 2); p(new THREE.BoxGeometry(0.12, 0.03, 0.03), M.lsRail, u, 0.28 + j * 0.365, 0.31 + o); if (o > 0.1) p(new THREE.BoxGeometry(0.42, 0.04, 0.18), M.lsPaper, u, 0.39 + j * 0.365, 0.38); } } solid(x - (ax ? 0.3 : W / 2), z - (ax ? W / 2 : 0.3), x + (ax ? 0.3 : W / 2), z + (ax ? W / 2 : 0.3), 0, 1.5, 'metal'); };
  const paper = (x, z, n, sp) => { for (let i = 0; i < n; i++) flatP.push([x + rr(-sp, sp), 0.022 + i * 0.0004, z + rr(-sp, sp), rr(0, 6)]); }, flatP = [];
  const desk = (x, z, ry) => { const p = gcFrame(x, 0, z, ry), ax = Math.abs(Math.sin(ry)) > 0.5; p(new THREE.BoxGeometry(1.7, 0.06, 0.8), M.lsWood, 0, 0.76, 0); for (const e of [-0.62, 0.62]) p(new THREE.BoxGeometry(0.4, 0.74, 0.7), M.ls_gcWood, e, 0.37, 0); for (let i = 0; i < 4; i++) p(new THREE.BoxGeometry(0.21, 0.02 + (i % 3) * 0.04, 0.3), M.lsPaper, -0.6 + i * 0.38, 0.81, rr(-0.18, 0.18), 0, rr(-0.4, 0.4), 0); p(new THREE.BoxGeometry(0.46, 0.05, 0.46), M.lsWood, 0.1, 0.46, 0.86); for (const a of [-0.19, 0.19]) for (const b of [-0.19, 0.19]) p(new THREE.BoxGeometry(0.04, 0.46, 0.04), M.lsWood, 0.1 + a, 0.23, 0.86 + b); p(new THREE.BoxGeometry(0.46, 0.5, 0.04), M.lsWood, 0.1, 0.74, 1.08); solid(x - (ax ? 0.42 : 0.86), z - (ax ? 0.86 : 0.42), x + (ax ? 0.42 : 0.86), z + (ax ? 0.86 : 0.42), 0, 0.8, 'wood'); };
  const curtain = (x, z, L) => { pipe([x, 2.15, z - L / 2], [x, 2.15, z + L / 2], 0.018, M.lsRail); const g = new THREE.PlaneGeometry(L * 0.7, 1.7, 26, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(P.getX(i) * 13) * 0.06); g.computeVertexNormals(); gcFrame(x, 1.27, z + L * 0.14, Math.PI / 2)(g, M.lsCurt || (M.lsCurt = std({ color: 0x8fa8a0, roughness: 1, side: THREE.DoubleSide }))); };
  const lamp = (x, y, z, L = 1.4) => { bx(x, y, z, L, 0.05, 0.16, M.lsLamp); bx(x, y + 0.05, z, L + 0.1, 0.05, 0.24, M.lsBlack); };
  const blood = (x, z, s = 1.6) => { const p = rfFace(DECOR, x, 0.024, z, s * 1.5, s, M.lsBlood || (M.lsBlood = new THREE.MeshStandardMaterial({ map: ckTex(256, 256, c => { for (let i = 0; i < 70; i++) { const a = srand() * TAU, q = Math.pow(srand(), 1.6) * 110; c.fillStyle = `rgba(${52 + srand() * 26 | 0},${8 + srand() * 8 | 0},6,${0.35 + srand() * 0.4})`; c.beginPath(); c.ellipse(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, 4 + srand() * 24 * (1 - q / 140), 3 + srand() * 14, srand() * 3, 0, TAU); c.fill(); } }), transparent: true, depthWrite: false, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -3 }))); p.rotation.set(-Math.PI / 2, 0, rr(0, 6)); };
  const jug = [], jugs = (x, z, n, dx, dz) => { for (let i = 0; i < n; i++) jug.push([x + dx * i + rr(-0.05, 0.05), 0.2, z + dz * i + rr(-0.05, 0.05), rr(0, 3)]); };   // 排隊等水的水桶

  // 哨站
  room('post', M.ls_gcMudb, M.lsConc); { const [x1, , x2, z2] = LS_ROOM.post.r; bx(x2 - 1.2, 0, z2 - 2.4, 0.8, 0.78, 2.4, M.lsWood); solid(x2 - 1.6, z2 - 3.6, x2 - 0.8, z2 - 1.2, 0, 0.8, 'wood'); bx(x1 + 1.4, 0, z2 - 1.3, 2, 0.45, 0.9, M.lsWood); bx(x1 + 1.4, 0.45, z2 - 1.3, 1.9, 0.14, 0.8, M.lsClothB); lamp(-76.5, 2.8, 46.4);
    sign(-76.5, 1.9, z2 - 0.43, 2.6, 1.3, 'n', lsSign('rule', 512, 256, [['防沙守則', 256, 44, 40, '#ffd27a'], ['風向塔響，立刻進屋', 256, 104, 36], ['沙暴裡看不見人', 256, 152, 34], ['只聽得見聲音', 256, 198, 34]], '#3a3a30'));
    for (let i = 0; i < 6; i++) { cyl(-83.4 + 0.02 * i, 0, 34 + i * 0.34, 0.02, 0.02, 1.6, M.lsWood, 6); } }
  sign(-77, 2.4 + 0.9, 42.96, 3.2, 0.7, 'n', lsSign('post', 512, 112, [['第一防沙哨站', 256, 58, 60]]));
  // 水務所
  room('water', M.ls_gcMudc, M.lsConc); { sign(-79.5, 3.42, -27.97, 5, 0.8, 's', lsSign('water', 640, 104, [['沙蘭港水務所', 320, 54, 62]]));
    for (let i = 0; i < 4; i++) { const x = -89 + i * 2.1; cyl(x, 0, -38.6, 0.62, 0.62, 2.5, i % 2 ? M.lsRust : M.lsGate, 20); solid(x - 0.6, -39.4, x + 0.6, -38, 0, 2.5, 'metal'); pipe([x, 2.5, -38.6], [x, 3.4, -38.6], 0.09, M.lsRust); } pipe([-90, 3.4, -38.6], [-68, 3.4, -38.6], 0.12, M.lsRust);
    bx(-70, 0, -35, 1, 0.9, 5, M.lsWood); solid(-70.5, -37.5, -69.5, -32.5, 0, 0.9, 'wood'); for (let i = 0; i < 6; i++) bx(-70 + rr(-0.2, 0.2), 0.9, -37 + i * 0.8, 0.34, rr(0.05, 0.3), 0.26, i % 2 ? M.ls_gcTrim : M.lsClothA); sign(-67.43, 2.1, -34, 4.4, 2.2, 'w', lsSign('map', 640, 320, [['配水圖', 320, 36, 40, '#8fd8e8'], ['沙漠  ══ 鐵路 ══▶  車站  ─ 廣場 ─ 市集', 320, 120, 30], ['每週二　實驗室列車供水', 320, 200, 36, '#ffd27a'], ['0001 — 0212 戶　憑手環領水', 320, 260, 32]], '#26343a')); lamp(-79, 3.5, -34); lamp(-72, 3.5, -34); jugs(-88.4, -29.4, 8, 0.62, 0); blood(-76, -31, 2);
    desk(-88.6, -32.6, Math.PI / 2); cab(-90.2, -35.4, Math.PI / 2, 3); cab(-74.4, -39.2, 0, 4); desk(-73.6, -29.6, Math.PI); bags(-85, -30.4, 4, 0.8); paper(-82, -34, 26, 4); paper(-72, -31, 14, 2); bench(-68.2, -30, 3, Math.PI); for (let i = 0; i < 4; i++) { const x = -89 + i * 2.1, p = gcFrame(x, 1.5, -37.94); p(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 18).rotateX(Math.PI / 2), M.lsPaper); p(new THREE.TorusGeometry(0.17, 0.02, 6, 20), M.lsBlack, 0, 0, 0.03); p(new THREE.BoxGeometry(0.02, 0.13, 0.01), M.lsClothA, -0.03, 0.03, 0.04, 0, 0, 0.9); p(new THREE.TorusGeometry(0.2, 0.025, 6, 18), M.lsClothA, 0, -0.8, 0.12); } }
  // 水塔
  { const x = -61.5, z = -25; for (const [a, b] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) { pipe([x + a * 1.1, 0, z + b * 1.1], [x + a * 0.8, 7, z + b * 0.8], 0.14, M.lsRust); } for (const y of [2.4, 4.8]) for (const s of [-1.35, 1.35]) { pipe([x - 1.4, y, z + s], [x + 1.4, y, z + s], 0.06, M.lsRust); pipe([x + s, y, z - 1.4], [x + s, y, z + 1.4], 0.06, M.lsRust); } cyl(x, 7, z, 2.4, 2.4, 3.2, M.lsIron, 28); cyl(x, 10.2, z, 2.5, 0.2, 0.9, M.lsRust, 28); for (const [a, b] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) solid(x + a - 0.25, z + b - 0.25, x + a + 0.25, z + b + 0.25, 0, 3, 'metal'); }

  // ===== 有頂市集:木樑、布棚、排隊的水桶 =====
  {
    const [x1, z1, x2, z2] = LS_BAZ, H = 5.2; for (const z of [z1 + 5.6, z2 - 5.6]) for (let x = x1 + 3; x < x2; x += 6) { gcColumn(x, z, H, 0.3, { solid: true }); }
    for (let x = x1; x < x2; x += 6) { gcBox(x + 2.8, H, z1, x + 3.2, H + 0.35, z2, M.ls_gcWood); } for (let z = z1 + 0.6; z < z2; z += 1.25) for (let k = 0; k < 4; k++) { if (R() < 0.2) continue; const a = x1 + k * 10; gcBox(a, H + 0.35, z, a + 10, H + 0.42, z + 1.1, M.lsWood); }
    solid(x1, z1, x2, z2, H, 0.45, 'wood');
    const cl = [M.lsClothA, M.lsClothB, M.lsClothC, M.lsClothD]; let q = 0;
    for (const [z, s] of [[z1 + 1.6, 1], [z2 - 1.6, -1]]) for (let x = x1 + 3.4; x < x2 - 2; x += 5.6, q++) {
      if (q % 6 === 4) { drift(x, z - s * 0.6, 2.6, 1.8, 0.9); continue; } const ruin = q % 5 === 2; bx(x, 0, z, 4, 0.86, 1.3, M.lsWood, ruin ? 0.14 : 0); solid(x - 2, z - 0.65, x + 2, z + 0.65, 0, 0.9, 'wood');
      for (const e of [-1.9, 1.9]) cyl(x + e, 0, z + s * 0.6, 0.05, 0.05, 2.6, M.ls_gcWood, 6); gcFrame(x, 2.5, z + s * 0.2, 0)(gcUv(new THREE.PlaneGeometry(4.3, 2.4, 6, 3), 3, 1), cl[q % 4], 0, 0, 0, -Math.PI / 2 + s * 0.26);
      for (let i = 0; i < 7; i++) { const k = (q + i) % 4, px = x - 1.6 + i * 0.52, pz = z + rr(-0.35, 0.35); if (k === 0) gcFrame(px, 0.98, pz)(new THREE.SphereGeometry(0.16, 10, 8), M.lsClothC); else if (k === 1) cyl(px, 0.86, pz, 0.12, 0.15, 0.3, M.ls_gcMudc, 10); else if (k === 2) bx(px, 0.86, pz, 0.4, 0.22, 0.34, M.lsWood, rr(0, 1)); else gcFrame(px, 0.98, pz)(new THREE.SphereGeometry(0.2, 10, 6, 0, TAU, 0, 1.5), cl[(q + 1) % 4], 0, -0.1, 0); }
      jugs(x - 1.5, z + s * 1.25, 6, 0.6, 0);
    }
    for (const x of [-40, -27, -14]) { pipe([x, H, -23], [x, 3.9, -23], 0.015, M.lsBlack); cyl(x, 3.6, -23, 0.2, 0.14, 0.32, M.lsLamp, 10); } pointLights(LITE ? [[-27, 3.6, -23]] : [[-38, 3.6, -23], [-16, 3.6, -23]], 0xffc070, 1.3, 22);
    sign(-47.9, 5.3, -24, 7, 1, 'w', lsSign('baz', 768, 112, [['沙蘭老市集', 384, 58, 72]], '#6a3020')); sign(-5.9, 5.1, -23, 7, 1, 'e', lsSign('baz', 768, 112, []));
    // 小孩畫的火車
    sign(-13.6, 1.7, z1 + 0.05, 3.2, 1.6, 's', rfPaint('lsKid', 512, 256, c => { c.fillStyle = '#d8c8a4'; c.fillRect(0, 0, 512, 256); c.lineWidth = 7; c.lineCap = 'round'; c.strokeStyle = '#2f6a8c'; c.strokeRect(150, 90, 130, 80); c.strokeRect(300, 100, 120, 70); c.strokeRect(70, 80, 66, 90); for (const x of [90, 180, 250, 330, 390]) { c.beginPath(); c.arc(x, 186, 14, 0, TAU); c.stroke(); } c.strokeStyle = '#a8442c'; c.beginPath(); c.arc(215, 126, 24, 0, TAU); c.stroke(); c.beginPath(); c.arc(215, 128, 12, 0.3, 2.8); c.stroke(); c.fillStyle = '#3c90c0'; c.beginPath(); c.moveTo(360, 108); c.quadraticCurveTo(386, 146, 360, 158); c.quadraticCurveTo(334, 146, 360, 108); c.fill(); c.strokeStyle = '#c89a30'; c.beginPath(); c.arc(450, 50, 24, 0, TAU); c.stroke(); }, false, { roughness: 1 }));
  }
  // 防沙門的門柱、城牆
  for (const z of [-32.6, -15.4]) { wall(-53.4, z - 0.6, -50.6, z + 0.6, 0, 5.6, M.ls_gcSand); } gcBox(-53, 5, -32, -51, 5.9, -16, M.ls_gcSand);

  // ===== 廣場:風向塔、乾掉的噴泉、木板路 =====
  for (const [x1, z1, x2, z2] of LS_PLANK) { const ax = x2 - x1 > z2 - z1, L = ax ? x2 - x1 : z2 - z1, W = ax ? z2 - z1 : x2 - x1, P = []; for (let q = 0.2; q < L; q += 0.42) P.push([ax ? x1 + q : (x1 + x2) / 2, 0.06, ax ? (z1 + z2) / 2 : z1 + q, rr(-0.03, 0.03), ax ? 0.36 : W, 1, ax ? W : 0.36]); inst(new THREE.BoxGeometry(1, 0.07, 1), M.lsPlank, P, false); }
  { const x = 14, z = -26; const p = gcFrame(x + 1, 0, z - 1.4); p(new THREE.CylinderGeometry(1.7, 1.9, 0.6, 24), M.ls_gcTrim, 0, 0.3, 0); p(new THREE.CylinderGeometry(1.45, 1.45, 0.1, 24), M.lsDrift, 0, 0.58, 0); p(new THREE.CylinderGeometry(0.24, 0.34, 1.9, 14), M.ls_gcTrim, 0, 1.2, 0); p(new THREE.CylinderGeometry(0.9, 0.3, 0.3, 20), M.ls_gcBand, 0, 2.1, 0); solid(x - 0.7, z - 3.1, x + 2.7, z + 0.3, 0, 1); }
  // 領水站:長長的隊伍只剩下水桶、遮陽傘、欄杆
  { const T = (x, z, c, a = 0) => { const p = gcFrame(x, 0, z, a); for (const [u, v] of [[-1.9, -1.4], [1.9, -1.4], [-1.9, 1.4], [1.9, 1.4]]) p(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 6), M.lsBlack, u, 1.25, v); p(gcUv(new THREE.ConeGeometry(3.1, 0.9, 4, 1, true), 3, 1), c, 0, 2.9, 0, 0, Math.PI / 4, 0, 1, 1, 0.8); solid(x - 2, z - 1.5, x - 1.8, z - 1.3, 0, 2.4, 'metal'); solid(x + 1.8, z + 1.3, x + 2, z + 1.5, 0, 2.4, 'metal'); bx(x, 0, z, 2.6, 0.85, 0.8, M.lsPlank, a); solid(x - 1.3, z - 0.5, x + 1.3, z + 0.5, 0, 0.9, 'wood'); };
    T(-0.6, -15.4, M.lsClothB); T(14.6, -7, M.lsClothA); T(33, -20, M.lsClothC); T(0.4, -39, M.lsClothD); T(23.6, -45.6, M.lsClothB); T(29, 2, M.lsClothA);
    jugs(-2.4, -13, 7, 0.1, 1.1); jugs(16.8, -7, 12, 0.9, 0.1); jugs(10.6, -24.4, 10, 1.05, 0); jugs(34.6, -23.6, 9, 0.4, -0.9); jugs(3.4, -41, 10, 0.9, -0.15); jugs(27.6, -46.4, 9, 0.9, 0.2);
    ckCar(36.6, -12, 1.1); ckCar(2.2, 1.6, 0.3); ckCar(12, -48, 0.1); for (const [x, z, a, b, h] of [[36, -11, 2.6, 1.7, 0.8], [3.2, 2.2, 2.4, 1.7, 0.9], [13, -26, 3.4, 2.4, 0.5], [41.5, -47, 3.6, 2.6, 1.4], [42, 4, 3.4, 2.4, 1.3], [-4, 4.4, 3, 2.2, 1.2], [-4.4, -48.5, 2.6, 2.2, 1.2], [42.4, -34, 1.8, 4, 1]]) drift(x, z, a, b, h);
    for (const [x, z] of [[14.6, -17], [31, -8], [16, -37], [26.4, -27.6]]) { bx(x, 0, z, 1.1, 0.02, 1.1, M.lsPlank, 0.4); cyl(x, 0, z, 0.05, 0.05, 1.5, M.lsRust, 6); sign(x, 1.5, z + 0.04, 0.9, 0.6, 's', lsSign('qs', 192, 128, [['危險', 96, 44, 48, '#ffd27a'], ['流沙', 96, 92, 44]], '#8c2c1c')); sign(x, 1.5, z - 0.04, 0.9, 0.6, 'n', lsSign('qs', 192, 128, [])); }
    blood(9, -22, 2); blood(26, -21, 2.6); blood(-1, -28, 2); }
  { const [x, z] = LS_TOWER; gcBox(x - 1.6, 0, z - 1.6, x + 1.6, 13, z + 1.6, M.ls_gcMudb); gcBox(x - 1.8, 13, z - 1.8, x + 1.8, 13.4, z + 1.8, M.ls_gcTrim); for (const [a, b] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) cyl(x + a, 13.4, z + b, 0.14, 0.14, 2.4, M.ls_gcTrim, 8); cyl(x, 15.8, z, 2.3, 0.1, 1.4, M.ls_gcBand, 20); for (let i = 0; i < 4; i++) { const p = gcFrame(x, 14.4, z, i * Math.PI / 2); p(new THREE.CylinderGeometry(0.16, 0.6, 1.2, 16, 1, true), M.lsRust, 0, 0, 1.1, Math.PI / 2 * -1); } sign(x - 1.62, 9.4, z, 2.2, 2.2, 'w', lsSign('vane', 256, 256, [['風向塔', 128, 80, 62], ['WIND', 128, 170, 54]], '#7a3424')); }
  // 街道:騎樓
  { const [x1, z1, x2, z2] = LS_ARC; for (let z = z1; z <= z2; z += 4) gcColumn(x2, z, 3.4, 0.24, {}); gcBox(x1 - 0.4, 3.4, z1 - 0.6, x2 + 0.5, 3.8, z2 + 0.6, M.ls_gcTrim); solid(x1 - 0.4, z1 - 0.6, x2 + 0.5, z2 + 0.6, 3.4, 0.4); jugs(13.2, 14, 14, 0, 0.72); }
  // 衛生所
  room('clinic', M.lsPlas, M.lsConc); { sign(20, 3.5, 29.97, 6, 0.9, 'n', lsSign('clin', 640, 100, [['沙蘭港衛生所', 320, 52, 62]], '#e8e2d2', '#a02c20')); for (const x of [8, 20, 32]) lamp(x, 3.75, 36); for (const x of [8, 24, 34]) lamp(x, 3.75, 48);
    const bed = (x, z, ry = 0) => { const p = gcFrame(x, 0, z, ry), W = M.lsPlas; p(new THREE.BoxGeometry(0.95, 0.08, 2), M.lsBlack, 0, 0.48, 0); p(new THREE.BoxGeometry(0.88, 0.16, 1.9), W, 0, 0.6, 0); p(new THREE.BoxGeometry(0.6, 0.12, 0.36), W, 0, 0.72, -0.7); for (const a of [-0.42, 0.42]) for (const b of [-0.95, 0.95]) p(new THREE.CylinderGeometry(0.02, 0.02, 0.95, 6), M.lsBlack, a, 0.48, b); p(new THREE.CylinderGeometry(0.014, 0.014, 1.9, 6), M.lsBlack, 0.7, 0.95, -0.8); p(new THREE.BoxGeometry(0.16, 0.26, 0.05), M.lsMirror, 0.62, 1.7, -0.8); solid(x - 0.55, z - 1, x + 0.55, z + 1, 0, 0.7, 'metal'); };
    for (let i = 0; i < 5; i++) if (i !== 3) bed(4.6 + i * 2.6, 52, Math.PI); for (let i = 0; i < 4; i++) bed(26.4 + i * 2.7, 52, Math.PI); for (const x of [4.2, 7, 35]) bed(x, 38.8); blood(12, 49, 2.6); blood(29, 47, 2); blood(20, 33, 1.8);
    bx(9, 0, 33.6, 5, 1.05, 0.9, M.lsWood); solid(6.5, 33.1, 11.5, 34.1, 0, 1.05, 'wood'); sign(12, 2.3, 41.12, 0.01, 0.01, 's', M.lsPlas); sign(20, 2.2, 41.13, 5, 1.5, 's', lsSign('batch', 768, 232, [['沙蘭港　第零批', 384, 50, 52, '#ffcf8a'], ['0001 — 0212　第九天　全數發病', 384, 122, 40], ['下一組：0213', 384, 186, 44, '#ff8a70']], '#2c3230')); jugs(28, 32.4, 12, 0.7, 0);
    for (const x of [5.9, 8.5, 11.1, 27.7, 30.4, 33.1]) curtain(x, 52, 2.4); cab(3, 34.4, Math.PI / 2, 4); cab(38.9, 50.4, -Math.PI / 2, 3); cab(37.4, 45.1, 0, 3); bench(17, 40.2, 3.4, -Math.PI / 2); bench(24, 40.2, 3.4, -Math.PI / 2); bench(33.4, 36, 3.4, Math.PI); bench(36.6, 36, 3.4, Math.PI); desk(29.5, 43.2, 0); bags(24, 36, 6, 1.4); bags(35, 33, 4, 1); paper(20, 45, 30, 5); paper(10, 36, 18, 3); paper(31, 46, 16, 2.5);
    for (const [x, z] of [[15.4, 52.6], [23.4, 52.6]]) { const p = gcFrame(x, 0, z); p(new THREE.BoxGeometry(0.8, 0.04, 0.5), M.lsRail, 0, 0.8, 0); p(new THREE.BoxGeometry(0.8, 0.04, 0.5), M.lsRail, 0, 0.3, 0); for (const a of [-0.36, 0.36]) for (const b of [-0.21, 0.21]) p(new THREE.CylinderGeometry(0.015, 0.015, 0.8, 6), M.lsRail, a, 0.4, b); for (let i = 0; i < 5; i++) p(new THREE.CylinderGeometry(0.035, 0.035, 0.14, 8), i % 2 ? M.lsClothD : M.lsSkin, -0.3 + i * 0.14, 0.89, rr(-0.15, 0.15)); solid(x - 0.4, z - 0.25, x + 0.4, z + 0.25, 0, 0.85, 'metal'); } }
  // 定日鏡場:集熱塔、控制室
  room('hut', M.lsPlas, M.lsConc); sign(71, 3.0, 41.03, 0.01, 0.01, 's', M.lsPlas); lamp(71, 3, 37); bx(74.6, 0, 37, 0.9, 0.95, 4.6, M.lsBlack); solid(74.1, 34.7, 75.2, 39.3, 0, 1, 'metal');
  { const [x, z] = LS_SOL; for (const [a, b] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) { pipe([x + a, 0, z + b], [x + a * 0.6, 22, z + b * 0.6], 0.16, M.lsBlack); solid(x + a - 0.24, z + b - 0.24, x + a + 0.24, z + b + 0.24, 0, 4, 'metal'); } for (let i = 0; i < 9; i++) { const y = i * 2.4, k = 1.6 - y / 22 * 0.64, k2 = 1.6 - (y + 2.4) / 22 * 0.64; for (const [a, b, c, e] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { pipe([x + a * k, y, z + b * k], [x + c * k2, y + 2.4, z + e * k2], 0.05, M.lsBlack); if (i) pipe([x + a * k, y, z + b * k], [x + c * k, y, z + e * k], 0.05, M.lsBlack); } } gcBox(x - 1.8, 21.6, z - 1.8, x + 1.8, 22, z + 1.8, M.lsConc); cyl(x, 25, z, 1.8, 1.8, 0.4, M.lsBlack, 20); }
  // 車站
  room('station', M.ls_gcMudb, M.lsConc); { sign(72, 4.5, 4.03, 7, 1.3, 's', lsSign('sta', 768, 144, [['沙蘭車站', 384, 74, 92]], '#1f4a58')); sign(73, 4.3, -14.03, 6, 1, 'n', lsSign('sta', 768, 144, [])); for (const x of [63, 72]) lamp(x, 4.9, -5); lamp(86, 4.9, -8);
    sign(79.96, 3.3, -11, 4.6, 2.4, 'w', lsSign('time', 640, 336, [['發　車', 320, 40, 44, '#ffd27a'], ['09:00　沙漠　取消', 320, 100, 32, '#8a948c'], ['12:00　沙漠　取消', 320, 144, 32, '#8a948c'], ['15:00　沙漠　取消', 320, 188, 32, '#8a948c'], ['──:──　沙漠', 320, 240, 36], ['等 0213 到', 320, 292, 40, '#ff9a6a']], '#12181a'));
    for (const [x, z] of [[62, -9], [62, -4], [66, -9]]) { bx(x, 0.4, z, 0.6, 0.08, 3, M.lsWood); bx(x - 0.3, 0.45, z, 0.06, 0.6, 3, M.lsWood); for (const e of [-1.2, 1.2]) bx(x, 0, z + e, 0.5, 0.42, 0.1, M.lsBlack); solid(x - 0.4, z - 1.5, x + 0.4, z + 1.5, 0, 0.7, 'wood'); } bx(60, 0, 1.4, 2.6, 1.1, 1, M.lsWood); solid(58.6, 0.9, 61.3, 1.9, 0, 1.1, 'wood'); jugs(77.5, -1.6, 9, 0, 0.6); blood(66, -1, 2); blood(84, -5, 2);
    for (const [x, z] of [[66, -4], [79, -11.4]]) bench(x, z, 3, x > 70 ? Math.PI : 0); bench(64, 3, 3.2, Math.PI / 2); bags(63.8, -6.6, 9, 1.5); bags(67.6, -8.6, 6, 1.1); bags(65, 0.6, 5, 1); bags(77.2, -11.4, 5, 0.7); paper(70, -5, 44, 7); paper(85, -8, 24, 3.5);
    // 售票窗
    gcBox(58.4, 0, -13.6, 61, 1.1, -10.9, M.ls_gcWood); gcBox(58.4, 1.1, -11.1, 61, 2.9, -10.95, M.lsPlas); solid(58.4, -13.6, 61, -10.9, 0, 2.9, 'wood'); sign(59.7, 1.9, -10.93, 1.7, 1, 's', lsSign('tkt', 320, 190, [['售　票', 160, 46, 50, '#ffd27a'], ['沙漠線　免費', 160, 110, 34], ['憑手環上車', 160, 154, 34]], '#23343a')); cab(82.4, 3.2, Math.PI, 3); cab(85.4, -3.2, Math.PI, 4); cab(91, -5, -Math.PI / 2, 2); desk(82.6, -11.8, Math.PI); bench(88.6, 1.6, 3, Math.PI / 2); bags(86, 1, 5, 1.2); jugs(81.4, 3, 8, 0.6, 0);
    // 牆上的路線圖、孩子們的手印
    sign(58.44, 2.6, -5, 5.2, 2.2, 'e', lsSign('rt', 760, 320, [['沙漠線', 380, 44, 50, '#ffd27a'], ['沙蘭 ●━━━━ 鹽井 ●━━━━ 第七號水井 ●', 380, 130, 34], ['●━━━━━━ 終點站　不對外開放', 380, 190, 34, '#ff9a6a'], ['每週二發車', 380, 262, 38]], '#1f4a58'));
    for (const [x, z] of [[62, -11.4], [72.8, 2.2]]) { cyl(x, 0, z, 0.3, 0.24, 0.6, M.ls_gcMudc, 14); for (let i = 0; i < 7; i++) gcFrame(x, 0.6, z, i * 0.9)(new THREE.ConeGeometry(0.05, 1 + (i % 3) * 0.3, 5), M.lsDry || (M.lsDry = std({ color: 0x8a7444, roughness: 1 })), 0.18, 0.4, 0, 0, 0, -0.4); }
    bx(90.6, 0, -11.6, 1.2, 2, 2.4, M.lsWood); solid(90, -12.8, 91.4, -10.4, 0, 2, 'wood'); }
  // 月台與遮雨棚
  flat(58, -20.2, 126, -14, M.lsFloor, 0.013, 3.4); flat(58, -20.2, 126, -19.8, M.lsClothC, 0.02, 1); { const [x1, z1, x2, z2] = LS_CAN; for (let x = x1 + 4; x < x2; x += 9) { cyl(x, 0, -16.2, 0.12, 0.12, 3.8, M.lsRust, 12); solid(x - 0.2, -16.4, x + 0.2, -16, 0, 3.8, 'metal'); pipe([x, 2.9, -16.2], [x, 3.8, -18.8], 0.05, M.lsRust); } gcBox(x1, 3.8, z1 + 0.8, x2, 3.92, z2, M.lsIron); solid(x1, z1 + 0.8, x2, z2, 3.8, 0.15, 'metal'); for (const x of [76, 112]) sign(x, 3.1, -16.2, 3, 0.7, 'n', lsSign('p1', 512, 120, [['一號月台　往　沙漠', 256, 62, 48]])); for (let x = 66; x < 122; x += 14) lamp(x, 3.6, -17.5); jugs(64, -15.2, 9, 0.7, 0); jugs(104, -15.2, 18, 0.8, 0); }
  // 調車場:鐵軌、枕木、車廂
  { const tie = [], rail = []; for (const [a, b, z] of LS_TRACK) { for (let x = a; x < Math.min(b, LITE ? 260 : 420); x += 0.95) tie.push([x, 0.005, z, rr(-0.03, 0.03)]); for (const s of [-0.72, 0.72]) rail.push([(a + b) / 2, 0.1, z + s, 0, b - a, 1, 1]); } inst(new THREE.BoxGeometry(0.26, 0.1, 2.5), M.lsWood, tie, false); inst(new THREE.BoxGeometry(1, 0.13, 0.08), M.lsRail, rail, false); }
  for (const [x, z, k] of LS_WAG) lsWagon(gcFrame(x, 0, z), k, M), solid(x - 5.2, z - 1.35, x + 5.2, z + 1.35, 0, k ? 2.9 : 3.5, 'metal');
  room('box', M.lsBrick, M.lsConc); lamp(110, 2.8, -56);
  // 轉車台
  { const [x, z, r] = LS_TT; const p = gcFrame(x, 0.02, z); p(new THREE.RingGeometry(r - 0.5, r + 0.5, 48).rotateX(-Math.PI / 2), M.lsConc); p(new THREE.RingGeometry(r - 0.16, r, 48).rotateX(-Math.PI / 2), M.lsRail, 0, 0.02, 0); p(new THREE.CircleGeometry(r - 0.5, 40).rotateX(-Math.PI / 2), M.lsRust, 0, -0.002, 0); solid(x - 1.6, z - 1.6, x + 1.6, z + 1.6, 0, 3.4, 'metal'); }
  inst(new THREE.PlaneGeometry(0.21, 0.3).rotateX(-Math.PI / 2), M.lsPaper, flatP, false);
  // 機車庫
  room('shed', M.lsBrick, M.lsIron); { sign(149.96, 5, -44, 7, 1.1, 'w', lsSign('shed', 640, 100, [['沙蘭機車庫', 320, 52, 66]], '#6a3020')); for (const [x, z] of [[157, -38], [168, -38], [157, -50], [168, -50]]) lamp(x, 5.8, z, 2); for (const s of [-0.72, 0.72]) gcBox(150, 0, -44 + s - 0.04, 175, 0.1, -44 + s + 0.04, M.lsRail);
    lsWagon(gcFrame(166, 0, -54.6), 2, M); solid(160.8, -56.1, 171.2, -53.2, 0, 3.6, 'metal'); bx(156, 0, -56.6, 5, 0.9, 1.1, M.lsWood); solid(153.5, -57.2, 158.5, -56, 0, 0.95, 'wood'); bx(171, 0, -31.2, 6, 2.2, 0.8, M.lsBlack); solid(168, -31.7, 174, -30.8, 0, 2.2, 'metal'); for (let i = 0; i < 5; i++) { cyl(153 + i * 0.8, 0, -32 + (i % 2) * 0.7, 0.3, 0.3, 0.9, i % 2 ? M.lsRust : M.lsGate, 14); } solid(152.6, -32.4, 156.8, -31, 0, 0.9, 'metal');
    // 一整排小孩尺寸的手環
    bx(175.4, 1.5, -40, 0.06, 0.12, 9, M.lsWood); const B = []; for (let i = 0; i < 40; i++) for (let j = 0; j < 2; j++) if (i < 39 || j) B.push([175.28, 1.42 - j * 0.3, -44.3 + i * 0.22, Math.PI / 2 + rr(-0.3, 0.3)]); inst(new THREE.TorusGeometry(0.055, 0.012, 6, 14), M.lsLamp2 || (M.lsLamp2 = std({ color: 0xdce8ec, roughness: 0.4 })), B, false); sign(175.57, 2.1, -40, 5, 0.6, 'w', lsSign('ring', 640, 80, [['已上車　　　　　　　　　0213', 320, 42, 44]], '#26343a')); blood(160, -47, 2); }

  // ===== 街景:蓋在沙丘裡的房子、棕櫚、電線桿 =====
  const HS = [   // x1, z1, x2, z2, 高, 面, 選項
    [-104, 50, -95, 59, 5.4, 'n'], [-94, 50.6, -84, 60, 7, 'n', { wind: 1 }], [-69, 50, -60.5, 58, 6, 'n', { dome: 1 }], [-104, 19, -94, 28, 6.4, 's', { dome: 1 }], [-93, 18.4, -81, 28, 5.2, 'se'],
    [-60, 30, -50, 39, 7.4, 'w', { wind: 1 }], [-60, 40, -51, 49, 5.6, 'w'], [-66, 18, -56, 28, 6.4, 'w'], [-66, 7, -57, 17, 5.2, 'w', { dome: 1 }], [-66, -5, -57, 6, 7, 'ws', { wind: 1 }], [-90, 9, -80, 18, 5.6, 'e', { ruin: 1 }], [-90, -5, -80, 8, 6.6, 'es'],
    [-101, -20, -92, -8, 6, 'e', { dome: 1 }], [-101, -32, -92, -21, 5, 'e', { ruin: 1 }], [-64, -49, -56, -40, 5.8, 's'],
    [-48, -43, -38, -34, 7, 's', { wind: 1 }], [-37, -42, -27, -34, 6.4, 's'], [-26, -43, -16, -34, 7.4, 's', { dome: 1 }], [-46, -12, -36, -3, 6.6, 'n'], [-35, -12, -24, -3, 7.2, 'n', { wind: 1 }], [-23, -12, -13, -3, 6.4, 'n'],
    [-15, -50, -6, -42, 6.4, 'e'], [-15, -41, -6.2, -34, 7.6, 'e', { wind: 1 }], [-4, -60, 7, -50, 6.8, 's', { dome: 1 }], [8, -59, 19, -50, 5.6, 's', { ruin: 1 }], [20, -60, 31, -50, 7.4, 's', { wind: 1 }], [32, -59, 43, -50, 6, 's'], [-15, -11.6, -6, -2, 6, 'e'], [-15, -1, -6, 7, 7, 'e', { dome: 1 }], [-5, 6, 5, 15, 6.4, 'n', { wind: 1 }], [6, 6, 12, 13, 5.4, 'ne'], [28, 6, 36, 14, 7, 'nw', { dome: 1 }], [37, 6, 45, 14, 5.8, 'n'], [44, -14, 50, -6, 6.4, 'w'], [44, -5, 51, 5, 5.4, 'w', { ruin: 1 }], [44, -36, 50, -26, 7, 'we', { wind: 1 }], [44, -48, 50, -38, 6, 'we'],
    [2, 16, 12, 30, 6.4, 'e'], [28, 15, 38, 30, 7.4, 'w', { wind: 1 }],
    [93, -13.6, 104, -5, 6.4, 'n', { dome: 1 }], [106, -14, 117, -5, 7, 'n', { wind: 1 }], [119, -14, 130, -5, 5.6, 'n', { ruin: 1 }], [132, -14, 143, -4, 6.6, 'n'], [48, -14, 57.8, -5, 6.2, 'n'], [79, 4.4, 90, 13.6, 6, 's'], [54, 4.4, 65.6, 13.6, 6.8, 's', { dome: 1 }],
  ];
  for (const [x1, z1, x2, z2, h, s, o] of HS) gcHouse(R, x1, z1, x2, z2, h, s, Object.assign({ col: false }, o));
  for (let i = 0; i < 46; i++) { const x = rr(-128, 40), z = R() < 0.5 ? rr(-86, -54) : rr(66, 92); if (z > 60 && x < -84) continue; const w = rr(6, 11), d = rr(6, 10), [h0] = lsDune(x, z), h = h0 + rr(0.8, 4.2); gcHouse(R, x - w / 2, z - d / 2, x + w / 2, z + d / 2, h, '', { col: false, dome: i % 3 === 0, wind: i % 4 === 1 }); }   // 遠處只剩屋頂
  // 門牌
  for (const [x, y, z, s, t] of [[-79.96, 2.9, 14.5, 'e', '0088'], [-66.03, 2.9, 12, 'w', '0089'], [-66.03, 2.9, 23, 'w', '0090'], [-60.03, 2.9, 34, 'w', '0061'], [12.03, 2.9, 26, 'e', '0143'], [27.96, 2.9, 22, 'w', '0144'], [-5.96, 2.9, -46, 'e', '0121']]) sign(x, y, z, 0.7, 0.34, s, lsSign('n' + t, 128, 64, [[t, 64, 34, 44]], '#d8d0b8', '#8c2c1c'));
  // 棕櫚 (枯了一半)
  { const T = [], F = []; const palm = (x, z, h) => { const [g] = lsDune(x, z), a = rr(-0.12, 0.12), b = rr(-0.12, 0.12); T.push([x + b * -h / 2, g + h / 2 - 0.4, z + a * h / 2, 0, 1, h, 1, a, b]); for (let i = 0; i < 9; i++) F.push([x - b * h, g + h - 0.5, z + a * h, i / 9 * TAU + rr(-0.2, 0.2), rr(0.8, 1.15), 1, 1, 0, 0]); if (g < 0.1) solid(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0, 3, 'wood'); };
    for (const [x, z] of [[-101, 30], [-90, 30.4], [-68, 30.6], [-81.4, 20], [-109, 57], [-124, 22], [-142, 40], [1, 3], [28, 3.4], [42.6, -28], [-4.6, -30], [48, 16.5], [97, 58], [63, 58], [96, 35], [84, 58], [-62, 53], [-54, 24], [-94, 3], [40, 60], [14, 60], [108, 10], [122, 6]]) palm(x, z, rr(5, 8));
    const fr = new THREE.PlaneGeometry(0.62, 3.2, 1, 6); { const P = fr.attributes.position; for (let i = 0; i < P.count; i++) { const v = 1.6 - P.getY(i); P.setXYZ(i, P.getX(i) * (1 - v / 3.9) * (v < 0.3 ? 0.5 : 1), 0.5 * Math.sin(v * 0.9) - v * v * 0.2, v + 0.1); } fr.computeVertexNormals(); } inst(new THREE.CylinderGeometry(0.15, 0.24, 1, 8), M.ls_gcWood, T); inst(fr, M.lsFrond || (M.lsFrond = std({ color: 0x8a7c42, roughness: 1, side: THREE.DoubleSide })), F); }
  // 電線桿:沿著公路一路通到車站
  { const P = [[-108, 31], [-86, 31], [-66.4, 29], [-66.6, 4], [-57, -14.4], [-49, -12.4]]; P.forEach(([x, z], i) => { cyl(x, 0, z, 0.14, 0.1, 7.4, M.ls_gcWood, 8); bx(x, 6.7, z, 1.8, 0.12, 0.12, M.ls_gcWood, i > 1 ? 0 : Math.PI / 2); solid(x - 0.16, z - 0.16, x + 0.16, z + 0.16, 0, 6, 'wood'); if (i) { const q = P[i - 1]; for (let k = 0; k < 6; k++) { const u = k / 6, v = (k + 1) / 6, s = w => 6.8 - Math.sin(w * Math.PI) * 0.9; pipe([ckL(q[0], x, u), s(u), ckL(q[1], z, u)], [ckL(q[0], x, v), s(v), ckL(q[1], z, v)], 0.018, M.lsBlack); } } }); }
  // 海灘:防波塊、擱淺的小船、海關棚、路牌
  { const L = []; for (let z = 18; z < 62; z += 2.1) L.push([-151 + rr(-0.5, 0.4), 0.55, z, rr(0, 3), 1, 1, 1, rr(-0.5, 0.5), rr(-0.4, 0.4)]); for (let x = -149; x < -103; x += 2.1) L.push([x, 0.5, 61 + rr(-0.3, 0.6), rr(0, 3), 1, 1, 1, rr(-0.5, 0.5), rr(-0.4, 0.4)]); const g = mergeGeos([[0, 1, 0], [0.94, -0.33, 0], [-0.47, -0.33, 0.82], [-0.47, -0.33, -0.82]].map(v => { const c = new THREE.CylinderGeometry(0.26, 0.42, 1.25, 8); c.translate(0, 0.62, 0); c.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), new V3(...v).normalize()))); return c; })); inst(g, M.lsConc, L);
    const [x1, z1, x2, z2] = LS_SAFE[10]; for (const x of [x1 + 0.3, x2 - 0.3]) for (const z of [z1 + 0.3, z2 - 0.3]) { cyl(x, 0, z, 0.1, 0.1, 2.9, M.lsRust, 8); solid(x - 0.14, z - 0.14, x + 0.14, z + 0.14, 0, 2.9, 'metal'); } gcBox(x1 - 0.3, 2.9, z1 - 0.3, x2 + 0.3, 3, z2 + 0.3, M.lsIron); solid(x1 - 0.3, z1 - 0.3, x2 + 0.3, z2 + 0.3, 2.9, 0.12, 'metal'); wall(x1, z1, x2, z1 + 0.25, 0, 2.9, M.lsIron, 'metal'); wall(x2 - 0.25, z1, x2, z2, 0, 2.9, M.lsIron, 'metal'); bx(-139, 0, 24.6, 2.6, 0.95, 0.9, M.lsWood); solid(-140.3, 24.1, -137.7, 25.1, 0, 0.95, 'wood');
    scene.add(ckFishing(-112, 0.35, 25, 0.5, 9, 1)); solid(-116, 22.6, -108, 27.4, 0, 1.6, 'wood'); scene.add(ckFishing(-166, -0.2, 34, 1.9, 10, 0));
    bx(-107, 0, 42.4, 0.14, 1.9, 0.14, M.lsBlack); bx(-107, 0, 44.6, 0.14, 1.9, 0.14, M.lsBlack); solid(-107.1, 42.3, -106.9, 44.7, 0, 2.2, 'metal'); sign(-107.09, 1.35, 43.5, 3, 1.5, 'w', lsSign('town', 512, 256, [['沙蘭港', 256, 80, 96], ['人口 840', 256, 176, 56]], '#1f4a58')); drift(-107.6, 43.5, 1.2, 2.4, 0.9); }
  // 停在路上的車、沙包、路障
  for (const [x, z, ry] of [[-92, 38.6, 0.2], [-73.6, 20, 1.7], [-70.6, 3, 1.4], [21, 14, 1.75], [52, 32, 0.6], [84, 47, 2.2]]) { ckCar(x, z, ry); drift(x + 0.9, z + 0.6, 2.4, 1.7, 0.75, ry); }
  addSandbags(-86.4, 34, -85.8, 40); addSandbags(84, -25, 90, -24.4); addSandbags(108, -25, 114, -24.4); addSandbags(124, -46, 124.6, -40); flushBags();
  for (const [x, z, s] of [[-131, 34, 1.1], [-100, 46, 1.2], [-82, -10, 1.2], [-86, -20, 1.1], [40, -20, 1.2], [36, -48, 1.1], [94, 52, 1.2], [60, 30, 1.1], [56, -24.5, 1.2], [132, -56.5, 1.2], [146, -34, 1.2], [160, -36, 1.2], [168, -41, 1.1]]) crate(x, z, s);
  inst(new THREE.CylinderGeometry(0.15, 0.15, 0.4, 10), M.lsJug || (M.lsJug = std({ color: 0x4f94b4, roughness: 0.35, transparent: false })), jug);

  // 沙堆:牆腳、街角都積了沙
  for (const r of LS_WALK) for (const s of 'nsew') { const ax = s === 'n' || s === 's', a = ax ? r[0] : r[1], b = ax ? r[2] : r[3]; for (let q = a + 2; q < b - 2; q += rr(3.2, 7.5)) { const x = ax ? q : s === 'w' ? r[0] : r[2], z = ax ? (s === 'n' ? r[1] : r[3]) : q; if (LS_WALK.some(w => w !== r && lsIn(w, x + (s === 'w' ? -1 : s === 'e' ? 1 : 0), z + (s === 'n' ? -1 : s === 's' ? 1 : 0))) || Object.values(LS_ROOM).some(o => lsIn(o.r, x, z, 0.6)) || (s === 'e' && Math.abs(z - LS_TZ) < 4)) continue; drift(x, z, ax ? rr(2, 4.6) : rr(1, 1.9), ax ? rr(1, 1.9) : rr(2, 4.6), rr(0.35, 1.1)); } }
  { const g = new THREE.SphereGeometry(1, 20, 8, 0, TAU, 0, Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const r = Math.hypot(P.getX(i), P.getZ(i)); P.setY(i, Math.pow(1 - Math.min(1, r), 1.35)); } g.computeVertexNormals(); { const U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i), P.getZ(i)); } inst(g, M.lsDrift, drifts, false); }
}
// 停放的車廂:0 篷車、1 水罐車、2 機車頭
function lsWagon(put, k, M) {
  const box = (w, h, d, m, x, y, z, rx = 0, rz = 0) => put(new THREE.BoxGeometry(w, h, d), m, x, y, z, rx, 0, rz), cy = (r0, r1, L, ax, m, x, y, z, s = 20) => put(new THREE.CylinderGeometry(r1, r0, L, s), m, x, y, z, ax === 'z' ? Math.PI / 2 : 0, 0, ax === 'x' ? Math.PI / 2 : 0);
  box(10, 0.26, 2.3, M.lsBlack, 0, 0.98, 0); for (const x of [-3.6, 3.6]) for (const q of [-0.85, 0.85]) { for (const s of [-0.76, 0.76]) cy(0.45, 0.45, 0.13, 'z', M.lsRail, x + q, 0.58, s); cy(0.07, 0.07, 1.5, 'z', M.lsBlack, x + q, 0.58, 0, 8); } for (const x of [-3.6, 3.6]) for (const s of [-0.95, 0.95]) box(2.7, 0.3, 0.1, M.lsBlack, x, 0.66, s); for (const x of [-5.15, 5.15]) for (const s of [-0.7, 0.7]) cy(0.16, 0.16, 0.36, 'x', M.lsBlack, x, 0.98, s, 12);
  if (k === 0) { box(9.8, 2.2, 2.5, M.lsRust, 0, 2.2, 0); put(new THREE.CylinderGeometry(1.32, 1.32, 9.9, 20, 1, false, 0, Math.PI), M.lsIron, 0, 3.24, 0, 0, 0, Math.PI / 2, 1, 1, 1); for (const s of [-1, 1]) { box(2.2, 2, 0.08, M.lsGate, 0.6, 2.2, s * 1.28); box(5, 0.08, 0.1, M.lsBlack, 1.4, 3.26, s * 1.28); for (let x = -4.7; x < 4.8; x += 1.05) box(0.1, 2.2, 0.06, M.lsBlack, x, 2.2, s * 1.26); } }
  else if (k === 1) { cy(1.12, 1.12, 9.2, 'x', M.lsTank || (M.lsTank = lsAge(ckPaint(0x9fb8bc, 0.3, 0.5, 0.7).clone(), 0.5)), 0, 2.26, 0, 30); for (const x of [-4.6, 4.6]) put(new THREE.SphereGeometry(1.12, 24, 12), M.lsTank, x, 2.26, 0, 0, 0, 0, 0.36, 1, 1); for (const x of [-3, 0, 3]) put(new THREE.TorusGeometry(1.14, 0.035, 6, 30), M.lsBlack, x, 2.26, 0, 0, Math.PI / 2); cy(0.4, 0.4, 0.34, 'y', M.lsBlack, 0, 3.5, 0); for (const s of [-0.5, 0.5]) box(8, 0.04, 0.34, M.lsBlack, 0, 3.36, s); for (let y = 1.1; y < 3.4; y += 0.32) cy(0.02, 0.02, 0.5, 'x', M.lsBlack, 1.3, y, 1.22, 6); box(2.2, 0.44, 0.02, M.ls_gcTrim, -2.2, 2.3, 1.13); }
  else { box(5.6, 1.9, 1.9, M.lsRust, 1.8, 2.05, 0); box(3, 2.7, 2.6, M.lsRust, -3.3, 2.45, 0); box(3.3, 0.16, 2.9, M.lsBlack, -3.3, 3.86, 0); for (const s of [-1, 1]) { box(1.6, 0.9, 0.04, M.ls_gcDark, -3.3, 2.9, s * 1.31); for (let i = 0; i < 6; i++) box(0.6, 1.1, 0.05, M.lsBlack, -0.5 + i * 0.8, 2.05, s * 0.97); ckRodPut(put, [-4.8, 1.8, s * 1.36], [4.7, 1.8, s * 1.1], M.lsRail); } box(0.05, 1.5, 1.6, M.lsBlack, 4.62, 2.1, 0); cy(0.2, 0.2, 0.1, 'x', M.ls_gcTrim, 4.68, 2.8, 0); cy(0.2, 0.24, 0.5, 'y', M.lsBlack, 1.4, 3.2, 0); box(0.3, 0.5, 2.5, M.lsClothC, 4.95, 0.95, 0); }
}
function ckRodPut(put, a, b, m) { const A = new V3(...a), B = new V3(...b), g = new THREE.CylinderGeometry(0.025, 0.025, A.distanceTo(B), 6); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize()))); put(g, m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); }
