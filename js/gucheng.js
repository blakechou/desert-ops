'use strict';
// ======================================================================
//  沙瑪爾古城 (第十六章的城區):三千年前沉進海裡的沙漠古城
//   城門 → 市集大道 → 海神殿 → 鐘塔廣場 → 地下水宮,中央是階梯神塔
//  砂岩、泥磚、藍釉磚;拱門是真的挖空,靠近地面的牆會長藻、積沙 (在材質裡算)
//  碰撞與動線跟 tuichao.js 的 TC_* 對齊;零件都進靜態合批
// ======================================================================
const GC_RY = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };

// 泡過三千年的石頭:腳邊長藻、雨痕一樣的水漬、朝上的面積沙
function gcAge(m, k = 1) {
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
        float low = (1.0 - smoothstep(0.0, 1.3 + 2.6 * n, gP.y)) * ${k.toFixed(2)};
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.45, 0.50, 0.34), low * 0.85);
        diffuseColor.rgb *= 1.0 - 0.34 * smoothstep(0.52, 0.86, gV(vec2(a * 2.2, gP.y * 0.22))) * (0.4 + 0.6 * n);
        diffuseColor.rgb *= 0.86 + 0.28 * gV(vec2(a * 0.16, gP.y * 0.2 + gP.z * 0.05));
        float up = smoothstep(0.55, 0.9, normalize(gN).y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.40, 0.29, 0.17) * (0.65 + 0.5 * n), up * 0.6); }`);
  };
  m.customProgramCacheKey = () => 'gcAge' + k; return m;
}

// 浮雕:同一個圖形畫三次 (亮邊、暗邊、本體)
function gcEmboss(c, draw, base, d = 2.5) { for (const [o, col] of [[-d, '#f2dcb0'], [d, '#46341f'], [0, base]]) { c.save(); c.translate(o, o); c.fillStyle = c.strokeStyle = col; draw(c); c.restore(); } }
const gcFig = {
  man(c, x, y, s, arm = 0) { c.beginPath(); c.arc(x, y - s * 0.86, s * 0.1, 0, TAU); c.fill(); c.fillRect(x - s * 0.09, y - s * 1.06, s * 0.18, s * 0.13); c.beginPath(); c.moveTo(x - s * 0.13, y - s * 0.74); c.lineTo(x + s * 0.13, y - s * 0.74); c.lineTo(x + s * 0.2, y); c.lineTo(x - s * 0.2, y); c.fill(); c.lineWidth = s * 0.07; c.beginPath(); c.moveTo(x, y - s * 0.66); c.lineTo(x + s * 0.3, y - s * (0.6 + arm)); c.stroke(); },
  bow(c, x, y, s) { c.beginPath(); c.ellipse(x, y - s * 0.2, s * 0.34, s * 0.2, 0, Math.PI, 0); c.fill(); c.beginPath(); c.arc(x + s * 0.4, y - s * 0.14, s * 0.1, 0, TAU); c.fill(); c.fillRect(x + s * 0.2, y - s * 0.05, s * 0.5, s * 0.05); },
  palm(c, x, y, s) { c.fillRect(x - s * 0.04, y - s, s * 0.08, s); c.lineWidth = s * 0.06; for (let i = 0; i < 7; i++) { const a = Math.PI + i / 6 * Math.PI; c.beginPath(); c.moveTo(x, y - s); c.quadraticCurveTo(x + Math.cos(a) * s * 0.3, y - s + Math.sin(a) * s * 0.34, x + Math.cos(a) * s * 0.5, y - s * 0.86 + Math.sin(a) * s * 0.06); c.stroke(); } },
  camel(c, x, y, s, jar = 0) { c.beginPath(); c.ellipse(x, y - s * 0.58, s * 0.36, s * 0.17, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(x - s * 0.02, y - s * 0.76, s * 0.15, s * 0.14, 0, 0, TAU); c.fill(); for (const q of [-0.28, -0.18, 0.18, 0.28]) c.fillRect(x + q * s - s * 0.03, y - s * 0.52, s * 0.06, s * 0.52); c.lineWidth = s * 0.1; c.beginPath(); c.moveTo(x + s * 0.3, y - s * 0.58); c.quadraticCurveTo(x + s * 0.54, y - s * 0.5, x + s * 0.52, y - s * 0.92); c.stroke(); c.fillRect(x + s * 0.48, y - s, s * 0.22, s * 0.1); if (jar) { c.beginPath(); c.ellipse(x, y - s * 0.98, s * 0.11, s * 0.17, 0, 0, TAU); c.fill(); c.fillRect(x - s * 0.05, y - s * 1.2, s * 0.1, s * 0.1); } },
  lion(c, x, y, s) { c.beginPath(); c.ellipse(x, y - s * 0.5, s * 0.46, s * 0.16, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(x + s * 0.46, y - s * 0.62, s * 0.2, 0, TAU); c.fill(); c.fillRect(x + s * 0.56, y - s * 0.64, s * 0.2, s * 0.12); for (const [a, b] of [[-0.36, -0.44], [-0.2, -0.1], [0.24, 0.16], [0.36, 0.5]]) { c.lineWidth = s * 0.09; c.beginPath(); c.moveTo(x + a * s, y - s * 0.45); c.lineTo(x + b * s, y); c.stroke(); } c.lineWidth = s * 0.05; c.beginPath(); c.moveTo(x - s * 0.44, y - s * 0.54); c.quadraticCurveTo(x - s * 0.74, y - s * 0.4, x - s * 0.66, y - s * 0.86); c.stroke(); },
  eye(c, x, y, s) { c.beginPath(); c.moveTo(x - s, y); c.quadraticCurveTo(x, y - s * 0.95, x + s, y); c.quadraticCurveTo(x, y + s * 0.95, x - s, y); c.fill(); },
};
// 楔形文字 (自己編的,沒有意思)
function gcGlyphs(c, x, y, w, h, n) { const cw = w / n; for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = x + i * cw + cw * (0.15 + srand() * 0.5), b = y + h * (0.12 + srand() * 0.6), v = srand() < 0.5, l = (v ? h : cw) * (0.25 + srand() * 0.25); c.beginPath(); if (v) { c.moveTo(a - h * 0.07, b); c.lineTo(a + h * 0.07, b); c.lineTo(a, b + l); } else { c.moveTo(a, b - h * 0.07); c.lineTo(a, b + h * 0.07); c.lineTo(a + l, b); } c.fill(); } }

function gcMats() {
  const M = MATS, P = (k, id, col, tint, o = {}, ag = 1) => { if (M[k]) return; const m = M[k] = gcAge(std(Object.assign({ color: col, roughness: 0.94 }, o)), ag); if (location.protocol !== 'file:') PH.loadSet(id).then(ok => { if (!ok) return; m.map = PH.t(id, 'diff'); m.normalMap = PH.t(id, 'nor'); m.color.set(tint).convertSRGBToLinear(); m.needsUpdate = true; }); };
  P('gcSand', 'sandstone_blocks_05', 0xb39a72, 0xf6dfb8); P('gcRub', 'rustic_stone_wall_02', 0xa58d68, 0xeed2a4); P('gcMudb', 'plastered_wall', 0xb5966a, 0xc9ae88); P('gcMudc', 'plastered_wall', 0xa2805a, 0xb59b78); P('gcPave', 'sandstone_blocks_05', 0xa08a66, 0xd9c29c, { roughness: 0.7 }, 0.45); P('gcVault', 'rustic_stone_wall_02', 0x94805f, 0xd2ba92, { side: THREE.DoubleSide });
  M.gcDark = M.gcDark || std({ color: 0x17120c, roughness: 1 }); M.gcWood = M.gcWood || std({ color: 0x4a3826, roughness: 0.95 }); M.gcBrz = M.gcBrz || std({ color: 0x5f6e4e, metalness: 0.55, roughness: 0.55 }); M.gcClay = M.gcClay || gcAge(std({ color: 0x7d563b, roughness: 0.9 }), 0.6);
  const G = (k, w, h, draw, o = {}, ag = 0.8) => { if (M[k]) return M[k]; const m = rfPaint(k, w, h, draw, false, Object.assign({ roughness: 0.92 }, o)); m.bumpMap = m.map; m.bumpScale = 0.03; return gcAge(m, ag); };
  const grain = (c, W, H, n = 7000) => { for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? '#fff0c81c' : '#2a1c0c24'; c.fillRect(srand() * W, srand() * H, 1 + srand() * 4, 1 + srand() * 3); } for (let i = 0; i < 9; i++) { c.strokeStyle = '#3a2a1870'; c.lineWidth = 1 + srand() * 2; let x = srand() * W, y = srand() * H; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += srand() * 60 - 30; y += srand() * 50; c.lineTo(x, y); } c.stroke(); } };
  // 打磨過的石灰岩:柱子、石像、拱框 (細小的蝕孔與層紋)
  G('gcTrim', 512, 512, c => { c.fillStyle = '#bba47c'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 260; i++) { c.fillStyle = i % 2 ? '#d6c09618' : '#7e694718'; c.beginPath(); c.ellipse(srand() * 512, srand() * 512, 20 + srand() * 70, 5 + srand() * 18, 0, 0, TAU); c.fill(); } for (let i = 0; i < 900; i++) { const x = srand() * 512, y = srand() * 512, r = 0.6 + Math.pow(srand(), 4) * 5; c.fillStyle = '#e0cca040'; c.beginPath(); c.arc(x - 1, y - 1, r * 1.3, 0, TAU); c.fill(); c.fillStyle = '#4e3d2670'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } for (let i = 0; i < 34; i++) { c.fillStyle = i % 3 ? '#5c4a2e26' : '#4a553c30'; c.fillRect(srand() * 512, srand() * 200, 3 + srand() * 16, 80 + srand() * 260); } grain(c, 512, 512, 9000); }, { color: 0xd2c0a0 }, 1.15);
  // 只有磚與花邊的藍釉 (窄的門柱)
  G('gcTile', 256, 512, c => { c.fillStyle = '#1a2c3c'; c.fillRect(0, 0, 256, 512); for (let j = 0; j < 26; j++) for (let i = -1; i < 7; i++) { const v = (i * 53 + j * 31 + i * j * 7) % 37; c.fillStyle = srand() < 0.12 ? '#8a7450' : `rgb(${20 + v},${66 + v},${104 + v * 1.4})`; c.fillRect(i * 42 + (j % 2) * 21 + 1.5, j * 19.7 + 1.5, 39, 16.7); } c.fillStyle = '#a5803a'; for (const x of [0, 240]) c.fillRect(x, 0, 16, 512); for (let y = 64; y < 512; y += 128) { c.fillStyle = '#e4d6ae'; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; c.beginPath(); c.ellipse(128 + Math.cos(a) * 32, y + Math.sin(a) * 32, 15, 7, a, 0, TAU); c.fill(); } c.fillStyle = '#b98c36'; c.beginPath(); c.arc(128, y, 17, 0, TAU); c.fill(); } grain(c, 256, 512, 5000); }, { roughness: 0.42 }, 0.7);
  // 藍釉磚:城門、神殿、鐘塔的帶狀裝飾
  G('gcBlue', 512, 512, c => {
    c.fillStyle = '#1a2c3c'; c.fillRect(0, 0, 512, 512); for (let j = 0; j < 26; j++) for (let i = -1; i < 13; i++) { const v = (i * 53 + j * 31 + i * j * 7) % 37, w = srand() < 0.09; c.fillStyle = w ? '#8a7450' : `rgb(${20 + v},${66 + v},${104 + v * 1.4})`; c.fillRect(i * 42 + (j % 2) * 21 + 1.5, j * 19.7 + 1.5, 39, 16.7); }
    for (const y of [0, 472]) { c.fillStyle = '#a5803a'; c.fillRect(0, y, 512, 40); c.fillStyle = '#1c4a68'; c.fillRect(0, y + 6, 512, 28); for (let x = 20; x < 512; x += 43) { c.fillStyle = '#e4d6ae'; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; c.beginPath(); c.arc(x + Math.cos(a) * 7, y + 20 + Math.sin(a) * 7, 4.2, 0, TAU); c.fill(); } c.fillStyle = '#b98c36'; c.beginPath(); c.arc(x, y + 20, 4, 0, TAU); c.fill(); } }
    gcEmboss(c, q => gcFig.lion(q, 246, 400, 270), '#c69a4c', 3.5); c.strokeStyle = '#6e4c1c'; c.lineWidth = 3; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(370, 233, 22 + i * 3.4, 1 + i * 0.4, 2.4 + i * 0.4); c.stroke(); } grain(c, 512, 512);
  }, { roughness: 0.42 }, 0.7);
  // 連續的藍釉花邊
  G('gcBand', 512, 64, c => { c.fillStyle = '#a5803a'; c.fillRect(0, 0, 512, 64); c.fillStyle = '#1d5270'; c.fillRect(0, 8, 512, 48); for (let x = 32; x < 512; x += 64) { c.fillStyle = '#e4d6ae'; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; c.beginPath(); c.arc(x + Math.cos(a) * 11, 32 + Math.sin(a) * 11, 6.4, 0, TAU); c.fill(); } c.fillStyle = '#b98c36'; c.beginPath(); c.arc(x, 32, 6, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x + 32, 12); c.lineTo(x + 40, 32); c.lineTo(x + 32, 52); c.lineTo(x + 24, 32); c.fill(); } grain(c, 512, 64, 1600); }, { roughness: 0.45 }, 0.5);
  // 楔形文字石帶
  G('gcText', 1024, 128, c => { c.fillStyle = '#b89c70'; c.fillRect(0, 0, 1024, 128); c.fillStyle = '#5a452b'; c.fillRect(0, 8, 1024, 4); c.fillRect(0, 62, 1024, 3); c.fillRect(0, 116, 1024, 4); c.fillStyle = '#3e2d1a'; gcGlyphs(c, 0, 12, 1024, 48, 22); gcGlyphs(c, 0, 66, 1024, 48, 22); grain(c, 1024, 128, 5000); });
  // 朝貢隊伍浮雕 (牆上重複)
  G('gcRel', 1024, 512, c => { c.fillStyle = '#b89c70'; c.fillRect(0, 0, 1024, 512); c.fillStyle = '#a08458'; c.fillRect(0, 34, 1024, 210); c.fillRect(0, 278, 1024, 200); for (let r = 0; r < 2; r++) { const y = r ? 470 : 236; for (let i = 0; i < 6; i++) { const x = 70 + i * 170 + r * 40, k = (i + r * 2) % 4; gcEmboss(c, q => k === 0 ? gcFig.palm(q, x, y, 165) : k === 1 ? gcFig.camel(q, x, y, 130, i % 2) : (gcFig.man(q, x - 34, y, 150, 0.05), gcFig.man(q, x + 40, y, 150, 0.12)), '#c4a878'); } } c.fillStyle = '#4a3822'; gcGlyphs(c, 0, 248, 1024, 28, 40); grain(c, 1024, 512, 14000); });
  // 神殿的主浮雕:跪拜、祭壇、切下一塊、駱駝隊把它帶進沙漠 (沙漠上空的三個光點是彩蛋)
  G('gcMural', 2048, 720, c => {
    c.fillStyle = '#b2966a'; c.fillRect(0, 0, 2048, 720); c.fillStyle = '#9c8054'; c.fillRect(30, 40, 1988, 610);
    gcEmboss(c, q => { q.lineWidth = 9; for (let j = 0; j < 5; j++) { q.beginPath(); for (let x = 40; x <= 1180; x += 10) q.lineTo(x, 520 + j * 26 + Math.sin(x * 0.045 + j) * 11); q.stroke(); } }, '#6f8a84');
    gcEmboss(c, q => gcFig.eye(q, 560, 300, 270), '#c8aa74', 5); c.fillStyle = '#7a4a22'; c.beginPath(); c.arc(560, 300, 104, 0, TAU); c.fill(); c.fillStyle = '#1a120a'; c.beginPath(); c.ellipse(560, 300, 24, 96, 0, 0, TAU); c.fill(); c.strokeStyle = '#d8a850'; c.lineWidth = 6; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; c.beginPath(); c.moveTo(560 + Math.cos(a) * 50, 300 + Math.sin(a) * 50 * 1.3); c.lineTo(560 + Math.cos(a) * 98, 300 + Math.sin(a) * 98); c.stroke(); }
    for (let i = 0; i < 4; i++) { gcEmboss(c, q => gcFig.bow(q, 100 + i * 74, 505, 100), '#c4a878'); } gcEmboss(c, q => { gcFig.man(q, 900, 505, 230, 0.3); q.lineWidth = 9; q.beginPath(); q.moveTo(960, 300); q.lineTo(860, 210); q.stroke(); gcFig.man(q, 1030, 505, 220, 0.02); q.beginPath(); q.ellipse(1112, 380, 30, 46, 0, 0, TAU); q.fill(); }, '#c8ac7c', 4); c.fillStyle = '#58b8a4'; c.beginPath(); c.ellipse(1112, 380, 17, 28, 0, 0, TAU); c.fill();
    gcEmboss(c, q => { q.beginPath(); q.moveTo(1190, 645); q.quadraticCurveTo(1400, 540, 1600, 620); q.quadraticCurveTo(1800, 500, 2016, 600); q.lineTo(2016, 648); q.lineTo(1190, 648); q.fill(); }, '#c89c58'); gcEmboss(c, q => { q.beginPath(); q.arc(1850, 170, 62, 0, TAU); q.fill(); q.lineWidth = 9; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; q.beginPath(); q.moveTo(1850 + Math.cos(a) * 76, 170 + Math.sin(a) * 76); q.lineTo(1850 + Math.cos(a) * 112, 170 + Math.sin(a) * 112); q.stroke(); } }, '#d8a850', 4);
    gcEmboss(c, q => { q.fillRect(440, 488, 240, 26); q.fillRect(470, 462, 180, 26); for (const x of [490, 560, 630]) { q.beginPath(); q.arc(x, 440, 22, 0, TAU); q.fill(); } }, '#d2b684', 4);
    gcEmboss(c, q => { q.lineWidth = 5; q.beginPath(); q.moveTo(1440, 76); q.lineTo(1388, 168); q.lineTo(1492, 168); q.closePath(); q.stroke(); for (const x of [1404, 1440, 1476]) { q.beginPath(); q.moveTo(x, 186); q.lineTo(x, 262); q.stroke(); } }, '#c4a870', 3); c.fillStyle = '#7fe0d4'; for (const [x, y] of [[1440, 82], [1394, 164], [1486, 164]]) { c.beginPath(); c.arc(x, y, 7, 0, TAU); c.fill(); }
    for (let i = 0; i < 3; i++) gcEmboss(c, q => gcFig.camel(q, 1310 + i * 230, 585 - (i === 1 ? -12 : i * 9), 190, 1), '#caa874', 4); c.fillStyle = '#58b8a4'; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(1310 + i * 230, 399 - (i === 1 ? -12 : i * 9), 10, 17, 0, 0, TAU); c.fill(); }
    c.fillStyle = '#3e2d1a'; gcGlyphs(c, 30, 4, 1988, 34, 60); gcGlyphs(c, 30, 662, 1988, 48, 52); grain(c, 2048, 720, 26000);
  }, {}, 0.3);
  // 石閘門板
  G('gcGate', 512, 512, c => { c.fillStyle = '#9c8258'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) gcEmboss(c, q => { q.beginPath(); q.arc(64 + i * 128, 64 + j * 128, 42, 0, TAU); q.fill(); }, '#ae9264', 4); c.fillStyle = '#5f6e4e'; for (const y of [0, 124, 252, 380, 500]) c.fillRect(0, y, 512, 12); for (let i = 0; i < 16; i++) for (let j = 0; j < 5; j++) { c.fillStyle = '#93a07a'; c.beginPath(); c.arc(16 + i * 32, 6 + j * 125, 4, 0, TAU); c.fill(); } grain(c, 512, 512); }, {}, 0.6);
}

// ---- 零件 ----
const gcBox = (x1, y1, z1, x2, y2, z2, m = MATS.gcSand, s = 3) => { const w = x2 - x1, h = y2 - y1, d = z2 - z1, a = (x1 + x2) / 2, b = (y1 + y2) / 2, c = (z1 + z2) / 2, g = mapGeo(w, h, d, a, b, c, s, y1 < 1); g.translate(a, b, c); addStatic(g, m); };
function gcFrame(x, y, z, ry = 0, s = 1) {   // 局部座標的小工具:放零件、直接進合批
  const B = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new V3(s, s, s));
  const put = (g, m, px = 0, py = 0, pz = 0, rx = 0, r2 = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { g.applyMatrix4(new THREE.Matrix4().compose(new V3(px, py, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, r2, rz)), new V3(sx, sy, sz)).premultiply(B)); addStatic(g, m); };
  return put;
}
const gcUv = (g, a, b = a) => { const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * a, U.getY(i) * b); return g; };
// 拱:k = 'p' 拋物線拱 (兩河流域的樣子)、'r' 圓拱、0 平楣
function gcHole(P, x, y, w, h, k, o = 0) { const a = w / 2 + o, r0 = k === 'p' ? w * 0.72 : k === 'v' ? h * 0.42 : k ? w / 2 : 0, rise = r0 + (k ? o : 0), top = y + h - (k ? r0 : -o); P.moveTo(x - a, y); P.lineTo(x + a, y); P.lineTo(x + a, top); if (k) for (let i = 1; i < 12; i++) { const t = i / 12 * Math.PI; P.lineTo(x + Math.cos(t) * a, top + Math.pow(Math.sin(t), k === 'p' ? 0.86 : 1) * rise); } P.lineTo(x - a, top); P.closePath(); return P; }
// 一面有開口的牆,正面在 z = 0,往後厚 dep;holes = [x, y, w, h, 拱]
function gcPanel(put, L, H, dep, holes, m, trim = MATS.gcTrim) {
  const S = new THREE.Shape(); S.moveTo(-L / 2, 0); S.lineTo(L / 2, 0); S.lineTo(L / 2, H); S.lineTo(-L / 2, H); S.closePath(); for (const q of holes) S.holes.push(gcHole(new THREE.Path(), q[0], Math.max(0.001, q[1]), q[2], q[3], q[4]));
  put(gcUv(new THREE.ExtrudeGeometry(S, { depth: dep, bevelEnabled: false, curveSegments: 6 }), 1 / 3), m, 0, 0, -dep);
  if (trim) for (const q of holes) { const T = gcHole(new THREE.Shape(), q[0], q[1], q[2], q[3], q[4], Math.min(0.34, q[2] * 0.16)); T.holes.push(gcHole(new THREE.Path(), q[0], q[1] + 0.001, q[2], q[3], q[4])); put(gcUv(new THREE.ExtrudeGeometry(T, { depth: 0.12, bevelEnabled: false }), 1 / 2), trim, 0, 0, -0.03); }
}
const gcMerlon = (put, x, y, z, m, s = 1) => { for (const [w, h, b] of [[1, 0.36, 0], [0.66, 0.36, 0.36], [0.32, 0.36, 0.72]]) put(gcUv(new THREE.BoxGeometry(w * s, h * s, 0.42), 0.3), m, x, y + (b + h / 2) * s, z); };
function gcColumn(x, z, h, r, o = {}) {
  const put = gcFrame(x, o.y || 0, z, o.ry || 0), m = o.m || MATS.gcTrim, brk = o.broken; put(gcUv(new THREE.BoxGeometry(r * 2.9, 0.34, r * 2.9), 0.5), m, 0, 0.17, 0); put(gcUv(new THREE.CylinderGeometry(r * 1.12, r * 1.36, 0.34, 20), 2, 0.2), m, 0, 0.5, 0);
  const H = h - 0.6 - (brk ? 0 : r * 2.2), g = new THREE.CylinderGeometry(r * 0.84, r, H, 32, Math.max(1, Math.round(H / 1.1))), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), q = Math.hypot(P.getX(i), P.getZ(i)); if (q < 0.01) continue; const f = 1 - 0.05 * (0.5 + 0.5 * Math.cos(a * 16)), top = brk && P.getY(i) > H / 2 - 0.05 ? Math.sin(a * 2 + x) * 0.34 + Math.sin(a * 5 + z) * 0.14 : 0; P.setXYZ(i, P.getX(i) * f, P.getY(i) + top, P.getZ(i) * f); } g.computeVertexNormals(); put(gcUv(g, 2, H / 3), m, 0, 0.6 + H / 2, 0);
  if (!brk) { const y = 0.6 + H; put(gcUv(new THREE.LatheGeometry([[0.84, 0], [0.98, 0.1], [0.86, 0.22], [1.05, 0.7], [1.5, 1.35], [1.56, 1.5]].map(q => new THREE.Vector2(q[0] * r, q[1] * r)), 24), 3, 0.5), m, 0, y, 0); put(gcUv(new THREE.TorusGeometry(r * 0.92, r * 0.09, 6, 24), 2, 0.2), MATS.gcBand, 0, y + r * 0.1, 0, Math.PI / 2); put(gcUv(new THREE.BoxGeometry(r * 3, r * 0.7, r * 3), 0.5), m, 0, y + r * 1.85, 0); }
  if (o.solid !== false) boxes.push({ min: { x: x - r, y: o.y || 0, z: z - r }, max: { x: x + r, y: (o.y || 0) + h, z: z + r }, mat: 'concrete' });
}
// 倒在地上的柱子 (L 段)
function gcFallen(x, z, ry, n, r, col = true) { const put = gcFrame(x, 0, z, ry); for (let i = 0; i < n; i++) { const g = new THREE.CylinderGeometry(r * 0.96, r, 1.15, 20); put(gcUv(g, 2, 0.5), MATS.gcTrim, (i - (n - 1) / 2) * 1.32, r * 0.86, Math.sin(i * 2.3 + x) * 0.16, 0, 0, Math.PI / 2 + Math.sin(i * 1.7) * 0.07); } if (col) { const a = Math.abs(Math.cos(ry)) > 0.7, L = n * 0.66; boxes.push({ min: { x: x - (a ? L : r), y: 0, z: z - (a ? r : L) }, max: { x: x + (a ? L : r), y: r * 1.8, z: z + (a ? r : L) }, mat: 'concrete' }); } }
// 石像的頭:長鬍子、高冠
function gcHead(put, m, x, y, z, s) {
  put(gcUv(new THREE.SphereGeometry(0.5, 24, 18), 1), m, x, y, z, 0, 0, 0, s * 0.86, s * 1.1, s * 0.92); put(new THREE.ConeGeometry(0.1, 0.32, 5), m, x, y - 0.02 * s, z + 0.47 * s, -0.25, 0, 0, s);
  for (const q of [-1, 1]) { put(new THREE.SphereGeometry(0.1, 12, 8), MATS.gcDark, x + q * 0.17 * s, y + 0.1 * s, z + 0.385 * s, 0, 0, 0, s, s * 0.55, s * 0.5); put(new THREE.SphereGeometry(0.075, 12, 8), m, x + q * 0.17 * s, y + 0.1 * s, z + 0.4 * s, 0, 0, 0, s, s * 0.6, s * 0.7); put(new THREE.BoxGeometry(0.24, 0.055, 0.12), m, x + q * 0.18 * s, y + 0.21 * s, z + 0.41 * s, 0, 0, q * -0.16, s); put(new THREE.SphereGeometry(0.12, 8, 8), m, x + q * 0.44 * s, y + 0.02 * s, z - 0.02 * s, 0, 0, 0, s * 0.5, s, s * 0.8); }
  put(new THREE.BoxGeometry(0.24, 0.05, 0.08), m, x, y - 0.24 * s, z + 0.43 * s, 0, 0, 0, s); { const g = new THREE.CylinderGeometry(0.36, 0.26, 0.86, 22, 9), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getX(i), P.getZ(i)), k = 1 + 0.07 * Math.sin(a * 14) * Math.sin(P.getY(i) * 36); P.setXYZ(i, P.getX(i) * k, P.getY(i), P.getZ(i) * k * 0.72); } g.computeVertexNormals(); put(g, m, x, y - 0.68 * s, z + 0.16 * s, 0, 0, 0, s); }
  for (const [r0, r1, h, b] of [[0.5, 0.48, 0.2, 0.42], [0.45, 0.44, 0.36, 0.66], [0.49, 0.52, 0.12, 0.9]]) put(gcUv(new THREE.CylinderGeometry(r1, r0, h, 22), 2, 0.3), b > 0.8 ? MATS.gcBand : m, x, y + b * s, z - 0.05 * s, 0, 0, 0, s);
}
// 守門的人面飛牛
function gcGuard(x, z, ry, s = 1) {
  const put = gcFrame(x, 0, z, ry, s), m = MATS.gcTrim; put(gcUv(new THREE.BoxGeometry(1.7, 0.5, 4.2), 0.6), m, 0, 0.25, 0); put(gcUv(new THREE.SphereGeometry(1, 22, 14), 2), m, 0, 2.25, -0.2, 0, 0, 0, 0.62, 0.72, 1.6); put(gcUv(new THREE.SphereGeometry(0.8, 18, 12), 2), m, 0, 2.6, 1, 0, 0, 0, 0.84, 1.1, 0.8);
  for (const a of [-0.36, 0.36]) for (const b of [-1.25, 1.2]) { put(new THREE.CylinderGeometry(0.24, 0.17, 1.6, 12), m, a, 1.3, b); put(new THREE.CylinderGeometry(0.2, 0.25, 0.26, 12), m, a, 0.62, b + 0.05); }
  for (const q of [-1, 1]) for (let i = 0; i < 8; i++) { const L = 1.1 + i * 0.2; put(new THREE.BoxGeometry(0.09, 0.24, L), m, q * (0.6 + i * 0.022), 2.35 + i * 0.21, 0.35 - L / 2, 0.32 + i * 0.055); }
  gcHead(put, m, 0, 4.0, 1.25, 1.15); put(new THREE.CylinderGeometry(0.4, 0.62, 1, 16), m, 0, 3.25, 1.12, 0.12); put(new THREE.CylinderGeometry(0.06, 0.1, 1.5, 8), m, 0, 1.6, -1.75, -0.2);
}

// 泥磚房子:厚牆挖出門窗,露出來的木樑,階梯狀的垛口;o: dome 圓頂、wind 風塔、ruin 塌掉的上緣、col 碰撞
let gcN = 0;
function gcHouse(R, x1, z1, x2, z2, h, sides, o = {}) {
  const n0 = gcN++, m = [MATS.gcMudb, MATS.gcSand, MATS.gcMudc, MATS.gcRub][n0 % 4], T = 0.55, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, has = s => sides.includes(s), y0 = o.y || 0;
  if (o.col !== false) boxes.push({ min: { x: x1, y: 0, z: z1 }, max: { x: x2, y: h, z: z2 }, mat: 'concrete' });
  gcBox(x1 + (has('w') ? T : 0), y0, z1 + (has('n') ? T : 0), x2 - (has('e') ? T : 0), h, z2 - (has('s') ? T : 0), m);
  for (const s of sides) {
    const ax = s === 'n' || s === 's', L = ax ? x2 - x1 : z2 - z1, put = gcFrame(ax ? cx : s === 'e' ? x2 : x1, y0, ax ? (s === 's' ? z2 : z1) : cz, GC_RY[s]), k = Math.max(1, Math.round(L / 4.4)), w = L / k, holes = [], H = h - y0;
    for (let i = 0; i < k; i++) { const u = -L / 2 + (i + 0.5) * w, q = (n0 * 3 + i * 5) % 7, big = q === 1 || q === 4; holes.push([u + (big ? 0 : (R() - 0.5) * 0.8), 0, big ? Math.min(2.7, w * 0.62) : 1.25, big ? 3.05 : 2.45, big ? 'p' : q === 2 ? 0 : 'r']); if (H > 4.9) for (const e of w > 3.6 ? [-0.24, 0.24] : [0]) if (R() < 0.85) holes.push([u + e * w, 3.55, 0.62, 1.05, q % 2 ? 'r' : 0]); }
    gcPanel(put, L, H, T, holes, m); for (const q of holes) put(new THREE.PlaneGeometry(q[2] * 1.2, q[3] * 1.1), q[1] === 0 && q[4] !== 'p' && R() < 0.45 ? MATS.gcWood : MATS.gcDark, q[0], q[1] + q[3] / 2, -T + 0.03);
    for (let u = -L / 2 + 0.7; u < L / 2 - 0.4; u += 1.15) if (R() < 0.82) put(new THREE.CylinderGeometry(0.085, 0.1, 0.5 + R() * 0.35, 7), MATS.gcWood, u, H - 0.62, 0.2, Math.PI / 2);
    if (n0 % 5 === 0) put(gcUv(new THREE.PlaneGeometry(L, 0.5), L / 4, 1), MATS.gcBand, 0, H - 0.18, 0.02);
    if (o.ruin) { for (let u = -L / 2 + 0.6; u < L / 2; u += 1.2) { const q = R() * 1.3 * (0.4 + Math.abs(u) / L * 1.6); if (q > 0.25) put(gcUv(new THREE.BoxGeometry(1.15, q, 0.56), 0.4), m, u, H + q / 2, -0.28); } } else for (let u = -L / 2 + 0.75; u < L / 2 - 0.3; u += 1.5) if (R() < 0.86) gcMerlon(put, u, H, -0.24, m);
  }
  const put = gcFrame(cx, h, cz), r = Math.min(x2 - x1, z2 - z1) * 0.36;
  if (o.dome) { put(gcUv(new THREE.CylinderGeometry(r * 1.06, r * 1.1, 0.9, 28), 3, 0.3), m, 0, 0.45, 0); put(gcUv(new THREE.LatheGeometry([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => { const t = i / 10 * Math.PI / 2; return new THREE.Vector2(Math.cos(t) * r, Math.pow(Math.sin(t), 0.9) * r * 1.12); }), 32), 5, 2), n0 % 3 ? m : MATS.gcTrim, 0, 0.9, 0); }
  if (o.wind) { const q = 1.9, H = 3.8, px = (x2 - x1) * 0.22; for (const s of [0, 1, 2, 3]) { const pp = gcFrame(cx + px + [0, q / 2, 0, -q / 2][s], h, cz + [q / 2, 0, -q / 2, 0][s], [0, Math.PI / 2, Math.PI, -Math.PI / 2][s]); gcPanel(pp, q, H, 0.3, [[-0.55, 1.5, 0.32, 1.7, 0], [0, 1.5, 0.32, 1.7, 0], [0.55, 1.5, 0.32, 1.7, 0]], m, null); } gcBox(cx + px - 0.62, h, cz - 0.62, cx + px + 0.62, h + H - 0.1, cz + 0.62, MATS.gcDark, 0); gcBox(cx + px - 1.1, h + H, cz - 1.1, cx + px + 1.1, h + H + 0.24, cz + 1.1, m); }
}

// 有斜面的台 (階梯神塔、城樓)
function gcTaper(x1, z1, x2, z2, y, h, k, m = MATS.gcSand) { const w = x2 - x1, d = z2 - z1, g = new THREE.BoxGeometry(w, h, d, Math.ceil(w / 4), Math.ceil(h / 2), Math.ceil(d / 4)), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { const t = (P.getY(i) + h / 2) / h * k, X = P.getX(i), Z = P.getZ(i), Y = P.getY(i); U.setXY(i, (Math.abs(N.getX(i)) > 0.5 ? Z : X) / 3, (Math.abs(N.getY(i)) > 0.5 ? Z : Y) / 3); P.setXYZ(i, X - Math.sign(X) * t * Math.min(1, Math.abs(X) / (w / 2) * 1.0001), Y, Z - Math.sign(Z) * t * Math.min(1, Math.abs(Z) / (d / 2) * 1.0001)); } g.computeVertexNormals(); g.translate((x1 + x2) / 2, y + h / 2, (z1 + z2) / 2); addStatic(g, m); }

// ======================================================================
//  城區本體。H:buildTuichao 借過來的工具
// ======================================================================
function buildGucheng(H) {
  const { R, rr, solid, stairs, inst, lit, cyl, line, rubbleOk, relics, stub } = H, M = MATS; gcN = 0;
  const wall = (x1, z1, x2, z2, y, h, m = M.gcSand) => { solid(x1, z1, x2, z2, y, h, 'concrete'); gcBox(x1, y, z1, x2, y + h, z2, m); }, plane = (x, y, z, w, h, s, m, u, v = 1) => gcFrame(x, y, z, GC_RY[s])(gcUv(new THREE.PlaneGeometry(w, h), u, v), m);
  const jars = [], jar = (x, y, z, s = 1, lie = 0) => jars.push([x, y + (lie ? 0.2 * s : 0), z, R() * TAU, s, s, lie ? 1.45 : (R() - 0.5) * 0.12, 0]);
  // 掛在柱子上的青銅油燈:火盆點著之後,油槽裡的火會一路燒過來
  const bulb = (x, y, z) => { const p = gcFrame(x, y, z); p(new THREE.CylinderGeometry(0.2, 0.08, 0.14, 14), M.gcBrz, 0, 0, 0); p(new THREE.ConeGeometry(0.07, 0.24, 8), M.tcBulb || (M.tcBulb = new THREE.MeshBasicMaterial({ color: 0x2a2620 })), 0, 0.18, 0); for (let i = 0; i < 3; i++) p(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 4), M.gcBrz, Math.cos(i * 2.1) * 0.09, 0.22, Math.sin(i * 2.1) * 0.09, 0, 0, 0); };

  // ===== 石板地 (爛泥被潮水沖開的地方露出來) =====
  { const S = []; for (const r of [[-88, -76, -66, -32], [-66, -58, -62, -50], [-62, -64, 4, -44], [4, -58, 6, -50], [42, -76, 80, -32], [38, -58, 42, -50], [80, -58, 86, -48], [-48, -76, -42, -64], [-42, -76, -16, -70], [-40, -44, -34, -32], [-34, -38, -12, -32]]) for (let x = r[0] + 0.9; x < r[2] - 0.3; x += 1.85) for (let z = r[1] + 0.8; z < r[3] - 0.3; z += 1.6) if (R() < 0.66 && !TC_MUD.some(q => Math.hypot((x - q[0]) / q[2], (z - q[1]) / q[3]) < 0.95)) S.push([x + rr(-0.12, 0.12), 0.012, z + rr(-0.1, 0.1), rr(-0.05, 0.05), rr(1.5, 1.78), 1, rr(-0.012, 0.012), rr(-0.012, 0.012), rr(1.2, 1.5)]); inst(new THREE.BoxGeometry(1, 0.05, 1), M.gcPave, S, false); }

  // ===== 城門:兩座城樓夾一座藍釉拱門 =====
  for (const [z1, z2] of [[-64.4, -58], [-50, -43.6]]) {
    solid(-66, z1, -62, z2, 0, 12, 'concrete'); gcTaper(-66.2, z1 - 0.2, -61.8, z2 + 0.2, 0, 12, 0.35); for (const [x, s] of [[-66.23, 'w'], [-61.77, 'e']]) { const put = gcFrame(x, 0, (z1 + z2) / 2, GC_RY[s]); for (const [y, w, h, m, u] of [[5, 5.4, 5.2, M.gcBlue, 1], [8.6, 5.3, 0.8, M.gcText, 0.6], [10.2, 5.2, 0.6, M.gcBand, 1.2]]) put(gcUv(new THREE.PlaneGeometry(w, h), u, 1), m, 0, y, -0.029 * y + 0.02, -0.029); }
    for (const [x, ry] of [[-65.6, -Math.PI / 2], [-62.4, Math.PI / 2]]) { const put = gcFrame(x, 12, (z1 + z2) / 2, ry); for (const u of [-2.3, -0.77, 0.77, 2.3]) gcMerlon(put, u, 0, 0, M.gcSand, 1.1); } gcBox(-66.3, 11.6, z1 - 0.3, -61.7, 12, z2 + 0.3, M.gcTrim);
  }
  { solid(-65.4, -58, -62.6, -50, 4.6, 5.4, 'concrete'); for (const [x, s] of [[-65.4, 'w'], [-62.6, 'e']]) { const put = gcFrame(x, 0, -54, GC_RY[s]); gcPanel(put, 8.1, 10, 1.3, [[0, 0, 7.4, 7.4, 'r']], M.gcSand); put(gcUv(new THREE.PlaneGeometry(7.6, 0.7), 2, 1), M.gcBand, 0, 8.4, 0.03); put(gcUv(new THREE.PlaneGeometry(7.6, 0.75), 0.9, 1), M.gcText, 0, 9.3, 0.03); for (const u of [-3, -1, 1, 3]) gcMerlon(put, u, 10, -0.3, M.gcSand, 1.2); } gcBox(-64.3, 4.6, -58, -63.7, 8, -50, M.gcRub); }
  gcGuard(-67.4, -60.6, -Math.PI / 2, 1.18); gcGuard(-67.4, -47.4, -Math.PI / 2, 1.18); for (const z of [-60.6, -47.4]) solid(-69.6, z - 0.9, -66, z + 0.9, 0, 5.4, 'concrete');
  // 城牆
  for (const [z1, z2, h] of [[-112, -76, 8], [-76, -64.4, 8.4], [-43.6, -32, 8.4], [-32, -8, 7]]) { if (z1 >= -76 && z2 <= -32) solid(-65.9, z1, -62, z2, 0, h, 'concrete'); gcTaper(-66, z1, -61.9, z2, 0, h, 0.2, M.gcRub); gcBox(-65.95, h - 0.3, z1, -61.95, h, z2, M.gcTrim); const put = gcFrame(-65.5, h, (z1 + z2) / 2, -Math.PI / 2), L = z2 - z1; for (let u = -L / 2 + 0.8; u < L / 2; u += 1.7) if (R() < 0.85) gcMerlon(put, u, 0, 0, M.gcRub, 1.1); }
  // 絞盤
  for (const z of [-68, -40]) { gcBox(-69, 0, z - 0.7, -67.8, 1.3, z + 0.7, M.gcTrim); solid(-69, z - 0.7, -67.8, z + 0.7, 0, 1.4); const put = gcFrame(-68.4, 1.75, z); put(new THREE.CylinderGeometry(0.42, 0.42, 1.0, 18), M.gcWood, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 4; i++) put(new THREE.BoxGeometry(0.08, 1.9, 0.08), M.gcBrz, 0, 0, 0.56, 0, 0, i * Math.PI / 4); }
  gcHouse(R, -100, -82, -89, -62, 5.6, 'e', { dome: 1 }); gcHouse(R, -100, -44, -89, -30, 5.2, 'e', { wind: 1 });

  // ===== 市集大道 =====
  gcHouse(R, -62, -76, -48, -64, 6.8, 's', { dome: 1 }); gcHouse(R, -42, -70, -22, -64, 5.8, 'sn', { wind: 1 }); gcHouse(R, -16, -76, 4, -64, 7.2, 's', { ruin: 1, dome: 1 }); gcHouse(R, -42, -81, -16, -76, 5.4, 's');
  gcHouse(R, -62, -44, -40, -34, 6.2, 'n', { ruin: 1 }); gcHouse(R, -34, -44, -18, -38, 5.6, 'n'); gcHouse(R, -12, -44, 4, -34, 6.8, 'n', { dome: 1 }); gcHouse(R, -34, -32, -12, -27, 5, 'n'); gcHouse(R, -42, -32, -34, -27, 5.2, 'n', { wind: 1 });
  // 列柱:有的斷了;柱子上掛著青銅油燈
  const posts = [[-58, -62.6], [-40, -62.6], [-20, -62.6], [1, -62.6], [-56, -45.4], [-38, -45.4], [-14, -45.4], [1, -45.4], [-86, -48.6], [-86, -59.4], [-70.4, -73.6], [-70.4, -34.6], [44, -48], [78, -61], [58, -74]];
  posts.forEach(([x, z], i) => { const b = i % 5 === 3, y = b ? 3.4 : 6; gcColumn(x, z, y, 0.46, { broken: b }); const s = z < -54 ? 1 : -1; line([x, Math.min(4.6, y - 0.4), z], [x, Math.min(4.6, y - 0.4) + 0.05, z + s * 0.95], 0.03); bulb(x, Math.min(4.6, y - 0.4) - 0.26, z + s * 0.95); });
  { const y = 4.1; for (const [a, b] of [[-58, -40], [-40, -20], [-20, 1]]) gcBox(a + 0.5, y, -63.1, b - 0.5, y + 0.14, -62.9, M.gcBrz); }   // 柱子之間的青銅油槽
  // 街心的凱旋拱 (塌了一角)
  { const x = -39.2; for (const z of [-59.4, -48.6]) { solid(x - 0.9, z - 0.9, x + 0.9, z + 0.9, 0, 8, 'concrete'); } solid(x - 0.8, -60.2, x + 0.8, -47.8, 6.6, 2, 'concrete'); for (const [q, s] of [[-0.8, 'w'], [0.8, 'e']]) { const put = gcFrame(x + q, 0, -54, GC_RY[s]); gcPanel(put, 12.6, 8.6, 0.8, [[0, 0, 9, 7.2, 'r']], M.gcTrim, M.gcSand); put(gcUv(new THREE.PlaneGeometry(12, 0.7), 1.6, 1), M.gcText, 0, 8, 0.03); for (const u of [-5.4, 5.4]) put(gcUv(new THREE.PlaneGeometry(1.4, 1.4), 0.26, 0.4), M.gcRel, u, 4.6, 0.03); } gcBox(x - 1.1, 8.6, -60.6, x + 1.1, 9, -50, M.gcSand); for (let i = 0; i < 6; i++) gcBox(x - 0.8, 9, -60 + i * 1.6, x + 0.8, 9.3 + (i * 7 % 5) * 0.22, -58.8 + i * 1.6, M.gcSand); }
  // 石攤位與陶罐
  for (const [x, z] of [[-57, -55], [-8, -48], [-45.6, -48.4], [-24, -60.6]]) { gcBox(x - 1.1, 0, z - 0.45, x + 1.1, 0.82, z + 0.45, M.gcRub); gcBox(x - 1.25, 0.82, z - 0.56, x + 1.25, 0.96, z + 0.56, M.gcTrim); solid(x - 1.2, z - 0.5, x + 1.2, z + 0.5, 0, 0.96, 'concrete'); for (const q of [-0.8, -0.2, 0.6]) jar(x + q, 0.96, z + rr(-0.15, 0.15), rr(0.5, 0.75)); for (const q of [-1.6, 1.7]) jar(x + q, 0, z + 0.2, rr(0.9, 1.2), R() < 0.4); }
  for (const [x, z] of [[-46.8, -63.3], [-30, -63.2], [-27, -63.4], [-9.4, -45], [-30, -45], [-60.6, -49], [-73, -61], [-86.8, -66], [-86, -41], [45, -74.6], [78.6, -47], [79, -34], [43.4, -37], [-18.8, -73], [-36, -40]]) for (let i = 0; i < 4; i++) jar(x + rr(-0.8, 0.8), 0, z + rr(-0.4, 0.4), rr(0.7, 1.25), R() < 0.3);
  gcFallen(-31, -58.8, 0.08, 4, 0.46); gcFallen(-3, -49.8, 0.1, 3, 0.46); gcFallen(-82, -61.6, 0.05, 4, 0.5); gcFallen(-80, -47.2, 0.1, 3, 0.5); gcFallen(74, -49, Math.PI / 2, 3, 0.48); gcFallen(50, -65, 0, 3, 0.48);
  relics([[-60, -61.4, 1.2], [-44.6, -73, 1.1], [-19, -66.8, 1.1], [-37, -35, 1.1], [-15, -41, 1.1], [-84, -56.6, 1.1], [-68, -44.6, 1.2]]); stub(-22, -56.6, -18.4, -55.7);

  // ===== 海神殿 =====
  {
    const [x1, z1, x2, z2] = TC_F, HH = 8.4; wall(x1 - 1, z1 - 1, x2 + 1, z1, 0, HH); wall(x1 - 1, z2, x2 + 1, z2 + 1, 0, HH); for (const [a, b] of [[x1 - 1, x1], [x2, x2 + 1]]) { wall(a, z1, b, -58, 0, HH); wall(a, -50, b, z2, 0, HH); wall(a, -58, b, -50, 4, HH - 4); }
    // 外面:藍釉門框、浮雕、垛口
    for (const [x, s] of [[x1 - 1.02, 'w'], [x2 + 1.02, 'e']]) { const put = gcFrame(x, 0, -54, GC_RY[s]); for (const u of [-5.1, 5.1]) { put(gcUv(new THREE.BoxGeometry(2, 10.4, 0.7), 0.7, 3), M.gcSand, u, 5.2, 0.1); put(gcUv(new THREE.PlaneGeometry(1.8, 7.2), 1, 2), M.gcTile, u, 5.4, 0.47); } put(gcUv(new THREE.BoxGeometry(12.4, 1, 0.9), 3, 0.3), M.gcTrim, 0, 10.6, 0.1); put(gcUv(new THREE.PlaneGeometry(8.2, 1.2), 1.1, 1), M.gcText, 0, 6.2, 0.05); put(gcUv(new THREE.PlaneGeometry(8.2, 0.8), 2, 1), M.gcBand, 0, 4.5, 0.05); put(gcUv(new THREE.BoxGeometry(8.2, 3, 0.5), 2, 1), M.gcSand, 0, 8.7, -0.2); const O = put; for (let u = -5; u < 5.6; u += 1.65) gcMerlon(O, u, 11.1, 0, M.gcTrim, 1.1); for (const u of [-13, 13]) for (let q = -5; q <= 5; q += 1.7) if (Math.abs(q + u) < 17) gcMerlon(O, u + q, HH, -0.5, M.gcSand, 1.1); }
    // 裡面:浮雕牆
    for (const [z, s] of [[z1 + 0.02, 's'], [z2 - 0.02, 'n']]) plane(22, 4.6, z, 32, 6.2, s, M.gcRel, 2.6, 1); for (const [x, s] of [[x1 + 0.02, 'e'], [x2 - 0.02, 'w']]) { plane(x, 4.6, -66, 15.6, 6.2, s, M.gcRel, 1.27, 1); plane(x, 4.6, -44, 11.6, 6.2, s, M.gcRel, 0.94, 1); plane(x, 6.4, -54, 8, 2.2, s, M.gcText, 1, 1); }
    gcFrame(22, 0.012, -56)(gcUv(new THREE.PlaneGeometry(32, 36), 10, 11), M.gcPave, 0, 0, 0, -Math.PI / 2);
    // 祭壇與主浮雕
    const [sx1, sz1, sx2, sz2, sh] = TC_STAGE; solid(x1, z1, x2, sz2, 0, sh, 'concrete'); gcBox(x1, 0, z1, x2, sh, sz2, M.gcTrim); stairs([sx1, sz1, sx2, sz2], 's', 22, 32, 'roof', sh);   // 整排的台階,到哪裡都上得去
    plane(22, 4.85, z1 + 0.06, 17, 5.95, 's', M.gcMural, 1); for (const q of [-8.9, 8.9]) gcColumn(22 + q, z1 + 0.75, 6.6, 0.5, { y: sh, solid: false }); gcBox(12, 8, z1, 32, 8.9, z1 + 1.1, M.gcTrim); for (const q of [-12.6, 12.6]) { const put = gcFrame(22 + q, sh, z1 + 1.6, 0, 0.95); put(gcUv(new THREE.BoxGeometry(1.5, 0.7, 1.5), 0.6), M.gcTrim, 0, 0.35, 0); put(gcUv(new THREE.CylinderGeometry(0.5, 0.66, 2.5, 20), 2, 0.8), M.gcTrim, 0, 1.9, 0); put(new THREE.SphereGeometry(0.66, 16, 10), M.gcTrim, 0, 3.1, 0, 0, 0, 0, 1.15, 0.55, 0.8); gcHead(put, M.gcTrim, 0, 4, 0.05, 0.95); solid(22 + q - 0.8, z1 + 0.8, 22 + q + 0.8, z1 + 2.4, sh, 4, 'concrete'); }
    gcBox(20.9, sh, -71.95, 23.1, sh + 0.42, -70.85, M.gcTrim); gcBox(20.75, sh + 0.42, -72.05, 23.25, sh + 0.5, -70.75, M.gcSand);
    // 列柱、斷樑、塌下來的屋頂
    for (const x of [14.5, 29.5]) for (const z of [-60.4, -47.6, -41.4]) { const b = x > 20 && z === -47.6; gcColumn(x, z, b ? 4.2 : HH, 0.66, { broken: b }); }
    for (const z of [-60.4, -41.4]) gcBox(x1, HH, z - 0.7, x2, HH + 0.8, z + 0.7, M.gcTrim); gcBox(x1, HH, -48.2, 19, HH + 0.8, -47, M.gcTrim); for (let i = 0; i < 9; i++) { const z = z1 + 0.6 + i * 1.35; gcBox(x1, HH + 0.8, z, i < 7 ? x2 : 24, HH + 1.05, z + 1.25, M.gcRub); } for (let i = 0; i < 5; i++) gcBox(x1, HH + 0.8, -44 + i * 1.3, 15 + (i * 5 % 7), HH + 1.05, -42.8 + i * 1.3, M.gcRub);
    gcFallen(25, -43.2, 0.12, 3, 0.6); const put = gcFrame(0, 0, 0); for (let i = 0; i < 20; i++) { const s = rr(0.35, 1.1); put(gcUv(new THREE.BoxGeometry(s * 1.6, s * 0.6, s), 0.4), i % 2 ? M.gcTrim : M.gcRub, rr(24, 36), s * 0.2, rr(-49, -39.5), rr(-0.3, 0.3), rr(0, 3), rr(-0.3, 0.3)); }
    for (const [x, z] of [[9, -48.6], [36.9, -60.2]]) { const p = gcFrame(x, 0, z); p(new THREE.CylinderGeometry(0.2, 0.34, 1.1, 12), M.gcBrz, 0, 0.55, 0); p(new THREE.CylinderGeometry(0.62, 0.24, 0.4, 20), M.gcBrz, 0, 1.25, 0); solid(x - 0.45, z - 0.45, x + 0.45, z + 0.45, 0, 1.4); } for (const [x, z] of [[7.4, -62.6], [36.6, -40], [7.6, -39.6], [36.8, -62.4]]) for (let i = 0; i < 4; i++) jar(x + rr(-0.6, 0.6), 0, z + rr(-0.6, 0.6), rr(0.8, 1.3), R() < 0.3);
    pointLights([[22, 5, -68]], 0xffdca0, 1.5, 22); pointLights([[12, 4, -46]], 0xffd2a0, 0.8, 18);
  }

  // ===== 鐘塔廣場 =====
  {
    const x = 61, z = -56, C = gcFrame(x, 0, z); solid(x - 4, z - 4, x + 4, z + 4, 0, 7.4, 'concrete'); solid(x - 3, z - 3, x + 3, z + 3, 7.4, 9, 'concrete'); gcTaper(x - 4.15, z - 4.15, x + 4.15, z + 4.15, 0, 7.4, 0.3); gcBox(x - 4.1, 7.4, z - 4.1, x + 4.1, 7.8, z + 4.1, M.gcTrim);
    for (const s of 'nesw') { const [a, b] = { s: [0, 4.1], n: [0, -4.1], e: [4.1, 0], w: [-4.1, 0] }[s], put = gcFrame(x + a, 0, z + b, GC_RY[s]); put(gcUv(new THREE.PlaneGeometry(7.4, 1), 0.9, 1), M.gcText, 0, 5.2, 0.0); put(gcUv(new THREE.PlaneGeometry(7.3, 0.8), 1.8, 1), M.gcBand, 0, 6.6, -0.1); { const q = (g, m, X = 0, Y = 0, Z = 0, ...r) => put(g, m, X, Y, Z + 0.32, ...r); gcPanel(q, 3.4, 4.2, 0.6, [[0, 0, 1.9, 3.5, 'p']], M.gcSand); q(new THREE.PlaneGeometry(2.1, 3.7), M.gcDark, 0, 1.85, -0.24); } for (const u of [-3, -1, 1, 3]) gcMerlon(put, u, 7.8, -0.35, M.gcTrim, 1); }
    // 盤旋而上的坡道
    for (let i = 0; i < 46; i++) { const a = i / 46 * TAU * 2.1, y = 7.7 + i * 0.18; C(gcUv(new THREE.BoxGeometry(1.35, 0.55, 0.95), 0.4), M.gcTrim, Math.cos(a) * 3.05, y, Math.sin(a) * 3.05, 0, -a, 0); if (i % 3 === 0) C(new THREE.BoxGeometry(0.28, 0.7, 0.4), M.gcTrim, Math.cos(a) * 3.58, y + 0.5, Math.sin(a) * 3.58, 0, -a, 0); } C(gcUv(new THREE.CylinderGeometry(2.4, 3.0, 9, 32, 5), 6, 3), M.gcSand, 0, 12, 0);
    // 鐘室:八根柱、青銅鐘、圓頂
    C(gcUv(new THREE.CylinderGeometry(3, 2.6, 0.6, 32), 5, 0.3), M.gcTrim, 0, 16.7, 0); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; C(gcUv(new THREE.CylinderGeometry(0.24, 0.3, 3.4, 12), 1, 1), M.gcTrim, Math.cos(a) * 2.35, 18.7, Math.sin(a) * 2.35); } C(gcUv(new THREE.CylinderGeometry(2.8, 2.8, 0.6, 32), 5, 1), M.gcBand, 0, 20.6, 0); C(gcUv(new THREE.SphereGeometry(2.55, 30, 14, 0, TAU, 0, Math.PI / 2), 6, 2), M.gcSand, 0, 20.9, 0, 0, 0, 0, 1, 1.15, 1); C(new THREE.ConeGeometry(0.14, 1.6, 8), M.gcBrz, 0, 24.5, 0);
    C(new THREE.LatheGeometry([[1.15, 0], [1.05, 0.14], [0.8, 0.6], [0.66, 1.2], [0.5, 1.55], [0, 1.7]].map(q => new THREE.Vector2(...q)), 28), Object.assign(M.gcBrz, { side: THREE.DoubleSide }), 0, 17.8, 0); C(new THREE.SphereGeometry(0.2, 10, 8), M.gcBrz, 0, 17.8, 0); C(new THREE.CylinderGeometry(0.06, 0.06, 1, 8), M.gcWood, 0, 19.9, 0);
    // 拉鐘的繩索絞盤
    for (const [a, b, r] of [[47, -71.6, 0], [76.6, -60, Math.PI / 2], [62, -34.4, 0]]) { const p = gcFrame(a, 0, b, r); for (const s of [-0.7, 0.7]) p(gcUv(new THREE.BoxGeometry(0.3, 1.5, 0.7), 0.4), M.gcTrim, s, 0.75, 0); p(new THREE.CylinderGeometry(0.32, 0.32, 1.1, 18), M.gcWood, 0, 1.15, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 5; i++) p(new THREE.TorusGeometry(0.35, 0.035, 6, 18), M.gcClay, -0.3 + i * 0.15, 1.15, 0, 0, Math.PI / 2); solid(a - 0.8, b - 0.8, a + 0.8, b + 0.8, 0, 1.5); }
    gcHouse(R, 42, -84, 64, -77, 6, 's'); gcHouse(R, 66, -84, 80, -77, 6.6, 's', { dome: 1 }); gcHouse(R, 41, -31, 58, -25, 5.6, 'n', { wind: 1 }); gcHouse(R, 64, -31, 81, -25, 6.2, 'n', { ruin: 1 }); gcHouse(R, 81, -76, 86, -58.6, 5.4, 'w'); gcHouse(R, 81, -47.4, 86, -32, 5.4, 'w', { ruin: 1 });
    relics([[74, -42, 1.2], [56, -72, 1.1], [44, -66, 1.2]]); stub(68, -51, 72, -50.1); stub(50, -52, 54, -51.1);
  }

  // ===== 地下水宮:列柱、磚拱、中間的水道 =====
  {
    const [x1, z1, x2, z2] = TC_I, cx = (x1 + x2) / 2, L = z2 - z1, W = x2 - x1, cz = (z1 + z2) / 2; for (const [a, b] of [[x1 - 1.4, x1], [x2, x2 + 1.4]]) { solid(a, z1 - 1, b, z2 + 1, 0, 8, 'concrete'); gcBox(a, 0, z1 - 1, b, 4.1, z2 + 1, M.gcSand); } solid(x1 - 1.4, z1 - 1, x2 + 1.4, z2 + 1, 6.6, 1, 'concrete');
    const vault = (r, k, len, seg) => { const g = new THREE.CylinderGeometry(r, r, len, 28, seg, true, 0, Math.PI), P = g.attributes.position, U = g.attributes.uv; g.rotateX(Math.PI / 2); g.rotateZ(Math.PI / 2); for (let i = 0; i < P.count; i++) { P.setY(i, Math.abs(P.getY(i)) * k + 4); U.setXY(i, P.getZ(i) / 3, P.getX(i) / 3); } g.computeVertexNormals(); g.translate(cx, 0, 0); return g; }; { const g = vault(W / 2, 0.36, L + 1.6, 14); g.translate(0, 0, cz); addStatic(g, M.gcVault); }
    for (let z = z1 + 4; z < z2; z += 6.5) { const g = vault(W / 2 - 0.02, 0.33, 0.7, 1); g.translate(0, 0, z); addStatic(g, Object.assign(M.gcRib || (M.gcRib = gcAge(std({ color: 0xb39a72, roughness: 0.9, side: THREE.DoubleSide }))))); for (const x of [x1 + 0.12, x2 - 0.12]) gcColumn(x, z, 4.1, 0.4, { solid: false }); }
    gcFrame(cx, 0.012, cz)(gcUv(new THREE.PlaneGeometry(W, L), 4, 16), M.gcPave, 0, 0, 0, -Math.PI / 2); { const w = H.face(cx + 1.4, 0.03, cz, 2.2, L, 0, M.tcPool, 1, 6); w.rotation.set(-Math.PI / 2, 0, 0); w.renderOrder = 1; } for (const q of [0.15, 2.65]) for (let z = z1 + 1; z < z2; z += 2.1) if (R() < 0.8) gcBox(cx + q - 0.16, 0, z, cx + q + 0.16, 0.1, z + 1.9, M.gcTrim);
    for (const [z, s, o] of [[z1 - 1.3, 'n', 1], [z2 + 1.3, 's', -1]]) { const put = gcFrame(cx, 0, z, GC_RY[s]); gcPanel(put, W + 6, 10, 0.9, [[0, 0, W - 0.6, 6.4, 'v']], M.gcSand); put(gcUv(new THREE.PlaneGeometry(13, 1), 1.5, 1), M.gcText, 0, 8.4, 0.03); put(gcUv(new THREE.PlaneGeometry(19, 0.6), 4, 1), M.gcBand, 0, 9.5, 0.03); for (let u = -9; u <= 9.1; u += 1.8) gcMerlon(put, u, 10, -0.4, M.gcSand, 1.2); void o; }
    const [a, b, c, d] = TC_CAT; H.solid(a, b + 3.2, c, d - 3.2, 0, TC_TOP, 'concrete'); H.slabBox(a, b + 3.2, c, d - 3.2, TC_TOP, 'roof'); stairs([a, b + 3.2, c, d - 3.2], 'n', (a + c) / 2, 2.8, 'roof'); stairs([a, b + 3.2, c, d - 3.2], 's', (a + c) / 2, 2.8, 'roof'); for (const z of [-12, 12]) stairs([a, b, c, d], 'e', z, 4, 'roof');
    // 拱頂上的采光井:天光照下來
    for (const z of [-20, -8, 8, 20]) { const p = gcFrame(cx, 0, z); p(new THREE.CylinderGeometry(0.95, 0.95, 0.12, 26), lit, 0, 6.06, 0); p(new THREE.TorusGeometry(1.02, 0.14, 8, 30), M.gcTrim, 0, 5.98, 0, Math.PI / 2); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.9, 6, 24, 1, true), M.gcShaft || (M.gcShaft = new THREE.MeshBasicMaterial({ color: 0xffdca8, transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))); sh.position.set(cx, 3, z); scene.add(sh); if (Math.abs(z) < 10) pointLights([[cx, 5.2, z]], 0xffd8a0, 1.8, 21); }
    gcFallen(148.6, 10, Math.PI / 2, 4, 0.55); gcFallen(145.2, 23.4, 0, 3, 0.55); gcFallen(149.4, -20, Math.PI / 2, 3, 0.55); relics([[150.6, -4, 1.1], [150.6, 16, 1.2]]); for (const z of [-15, -1, 6, 20]) for (let i = 0; i < 3; i++) jar(151 + rr(-0.4, 0.2), 0, z + rr(-0.6, 0.6), rr(0.8, 1.2), R() < 0.3);
  }

  // ===== 走不到的地方:階梯神塔、傾倒的巨像、遠處的屋頂 =====
  {
    const X = 30, Z = -3; let y = 0; for (const [w, d, h] of [[56, 38, 7], [42, 27, 5.6], [29, 18, 4.6], [16, 11, 4]]) { solid(X - w / 2 + 1, Z - d / 2 + 1, X + w / 2 - 1, Z + d / 2 - 1, y, h, 'concrete'); gcTaper(X - w / 2, Z - d / 2, X + w / 2, Z + d / 2, y, h, 1.1, y ? M.gcSand : M.gcRub); for (const [s, L, a, b] of [['s', w, 0, d / 2], ['n', w, 0, -d / 2], ['e', d, w / 2, 0], ['w', d, -w / 2, 0]]) { const put = gcFrame(X + a, y, Z + b, GC_RY[s]); for (let u = -L / 2 + 2.2; u < L / 2 - 1.6; u += 3.4) if (Math.abs(u) > 4) put(gcUv(new THREE.BoxGeometry(1.2, h * 0.94, 0.7), 0.4, h / 3), M.gcSand, u, h * 0.47, -0.55, -1.1 / h); put(gcUv(new THREE.PlaneGeometry(L - 2.6, 0.7), L / 5, 1), y ? M.gcBand : M.gcText, 0, h - 0.45, -1, -0.15); for (let u = -L / 2 + 2; u < L / 2 - 1.4; u += 1.9) if (R() < 0.72) gcMerlon(put, u, h, -1.4, M.gcSand, 1.1); } y += h; }
    for (const s of [-1, 1]) { const n = 34; for (let i = 0; i < n; i++) { const u = i / n; gcBox(X - 3, 0, Z + s * (27 - u * 20) - 0.36, X + 3, 0.4 + u * 17, Z + s * (27 - u * 20) + 0.36, M.gcTrim); } }
    for (const s of 'nesw') { const put = gcFrame(X + ({ e: 4, w: -4 }[s] || 0), y, Z + ({ s: 3, n: -3 }[s] || 0), GC_RY[s]), a = s === 'n' || s === 's'; gcPanel(put, a ? 8 : 6, 4.6, 0.7, [[0, 0, 2.4, 3.6, 'p']], M.gcSand); for (let u = a ? -3.4 : -2.4; u < 3.6; u += 1.6) gcMerlon(put, u, 4.6, -0.3, M.gcTrim, 1); } gcBox(X - 3.4, y, Z - 2.4, X + 3.4, y + 4.4, Z + 2.4, M.gcDark, 0);
  }
  // 埋了半截的巨像頭
  for (const [x, y, z, ry, s] of [[-92, 1.7, 30, -1, 5.5], [100, 1.5, 22, 0.5, 4.6], [-84, 1.6, -88, 0.4, 5]]) { const put = gcFrame(x, y, z, ry); const tilt = new THREE.Matrix4().makeRotationZ(0.34); gcHead((g, m, a, b, c, d, e, f, p, q, r) => { const t = new THREE.Matrix4().compose(new V3(a, b, c), new THREE.Quaternion().setFromEuler(new THREE.Euler(d || 0, e || 0, f || 0)), new V3(p == null ? 1 : p, q == null ? (p == null ? 1 : p) : q, r == null ? (p == null ? 1 : p) : r)); g.applyMatrix4(t.premultiply(tilt)); put(g, m); }, M.gcTrim, 0, 0, 0, s); }
  // 遠處的房子、沿路的斷柱
  [[-58, -98, -44, -88, 7, 's', { dome: 1 }], [-34, -100, -18, -90, 8.4, 's', { wind: 1 }], [-8, -98, 8, -88, 7.6, 's', { dome: 1 }], [16, -100, 34, -90, 9, 's', { ruin: 1 }], [46, -102, 62, -94, 8, 's', { wind: 1 }], [70, -104, 88, -94, 9.4, 's', { dome: 1 }], [-60, -22, -44, -12, 6.6, 'ne', { dome: 1 }], [-38, -20, -24, -10, 7.4, 'ns', { wind: 1 }], [-20, -8, -6, 4, 6.8, 'ns', { ruin: 1 }], [-56, 6, -40, 18, 6.4, 's', { dome: 1 }], [-30, 12, -14, 24, 5.8, 's', { ruin: 1 }], [70, -14, 84, -4, 7, 'nsw', { dome: 1 }], [94, -16, 110, -6, 7.8, 'n', { wind: 1 }], [88, 4, 102, 14, 6.6, 's', { ruin: 1 }], [116, -14, 130, -4, 6.4, 'n', { dome: 1 }], [112, 8, 128, 18, 6.4, 's', { dome: 1 }], [-82, -20, -70, -8, 6, 'nw', { ruin: 1 }]].forEach(q => gcHouse(R, q[0], q[1], q[2], q[3], q[4], q[5], Object.assign({ col: false }, q[6])));
  for (const [x, z, h, b] of [[-88, 35.4, 7, 0], [-80, 35.6, 4, 1], [-72, 35.4, 7, 0], [-64, 35.6, 7, 0], [-56, 35.4, 3.4, 1], [-20, 35.4, 7, 0], [-12, 35.6, 5, 1], [6, 35.4, 7, 0], [15.4, 41, 4.6, 1], [15.4, 32, 7, 0], [88, 25.6, 7, 0], [96, 25.4, 4, 1], [112, 25.6, 7, 0], [120, 25.4, 5, 1], [-92, -20, 6.4, 1], [-88, -10, 7, 0]]) gcColumn(x, z, h + 1, 0.62, { broken: b, solid: false });
  gcFallen(-48, 37, 0.1, 5, 0.6, false); gcFallen(104, 27, 0.2, 4, 0.6, false);
  // 陶罐
  { const g = new THREE.LatheGeometry([[0, 0], [0.09, 0.01], [0.13, 0.08], [0.25, 0.34], [0.27, 0.5], [0.2, 0.68], [0.09, 0.78], [0.085, 0.88], [0.13, 0.93], [0.1, 0.93]].map(q => new THREE.Vector2(...q)), 16); const L = [g]; for (const s of [-1, 1]) { const h = new THREE.TorusGeometry(0.1, 0.022, 6, 10, Math.PI); h.rotateZ(s > 0 ? -Math.PI / 2 : Math.PI / 2); h.translate(s * 0.13, 0.76, 0); L.push(h); } inst(mergeGeos(L), M.gcClay, jars); }
}
