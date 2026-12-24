'use strict';
// ======================================================================
//  歐洲舊城立面 (古城巷戰 / 屍潮第二章城鎮)
//  木筋屋、荷蘭山牆屋、巴黎石造公寓、粉彩灰泥屋,加上教堂、飯店、市集與麵包店門面。
//  只有外觀:不改變碰撞、導航與固定亂數的地圖配置。
// ======================================================================
const EU_SHOPC = ['#1f4a38', '#6a1f24', '#21385a', '#c9b98f', '#262422', '#2f6668'], EU_SHOPH = [0x1f4a38, 0x6a1f24, 0x21385a, 0xc9b98f, 0x262422, 0x2f6668];
const EU_SHOPS = ['CAFÉ CENTRAL', 'LIBRERIA', 'OROLOGERIA', 'BOULANGERIE', 'ANTIQUITÉS', 'APOTHEKE', 'FLEURISTE', 'WEINSTUBE', 'CHOCOLATIER', 'SCHUHMACHER', 'FROMAGERIE', 'TRATTORIA'];
// 教堂正門所在的牆面,以及地圖上 A/B 標誌的位置 (窗戶要讓開)
const EU_CHURCH = [40, 58], EU_KEEP = [[66, 52], [30, 42], [-68, -52]];

// 窗戶:french 高窗、cross 十字窗、lead 菱格鉛窗、arch 拱窗。k:0 暗 1 窗簾 2 亮燈
function euWinPaint(g, type, k, r, clean) {
  const W = 192, H = 288, q = g.createLinearGradient(0, 0, 70, H), lit = k === 2;
  q.addColorStop(0, lit ? '#ffdc98' : clean ? '#8fa6b4' : '#566570'); q.addColorStop(0.5, lit ? '#e09a4c' : clean ? '#43525c' : '#222b31'); q.addColorStop(1, lit ? '#8f4a26' : '#12181c'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  if (k) for (const s of [0, 1]) for (let j = 0; j < 7; j++) { const w = 60 - j * 0.5, x = s ? W - w + j * 8 : j * 8; g.fillStyle = lit ? (j % 2 ? '#a8683a' : '#7c4726') : j % 2 ? '#cfc8b8' : '#a49c8c'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 9, 0); g.lineTo(s ? x + 9 : x + 7 - j, H); g.lineTo(s ? x + j : x, H); g.fill(); }
  if (!clean) for (let i = 0; i < (r() < 0.5 ? 2 : 0); i++) { const x = r() * 130, y = 30 + r() * 190; g.fillStyle = '#040505'; g.beginPath(); for (let a = 0; a < 9; a++) { const t = a / 9 * TAU, R = 16 + r() * 34; g[a ? 'lineTo' : 'moveTo'](x + 30 + Math.cos(t) * R, y + Math.sin(t) * R); } g.fill(); }
  const col = type === 'lead' ? '#4a3524' : type === 'cross' ? '#ece6d8' : '#f1ece0', line = (x, y, w, h) => { g.fillStyle = '#0006'; g.fillRect(x + 2, y + 2, w, h); g.fillStyle = col; g.fillRect(x, y, w, h); };
  if (type === 'lead') { g.strokeStyle = '#2b2620'; g.lineWidth = 3; g.beginPath(); for (let i = -H; i < W + H; i += 27) { g.moveTo(i, 0); g.lineTo(i + H * 0.62, H); g.moveTo(i, 0); g.lineTo(i - H * 0.62, H); } g.stroke(); }
  const F = type === 'lead' ? 13 : 10; line(0, 0, F, H); line(W - F, 0, F, H); line(0, 0, W, F); line(0, H - F - 3, W, F + 3); line(W / 2 - F * 0.7, 0, F * 1.4, H);
  if (type === 'cross') { line(0, H * 0.36, W, 11); for (const y of [0.18, 0.57, 0.78]) line(0, H * y, W, 5); for (const x of [0.25, 0.75]) line(W * x - 2, 0, 5, H); }
  else if (type !== 'lead') { line(0, H * 0.25, W, 8); for (const y of [0.49, 0.73]) line(0, H * y, W, 5); g.fillStyle = '#a98d4e'; g.fillRect(W / 2 - 2, H * 0.55, 4, 20); }
  else line(0, H * 0.32, W, 9);
  const sh = g.createLinearGradient(0, 0, 0, 50); sh.addColorStop(0, '#000000a0'); sh.addColorStop(1, '#00000000'); g.fillStyle = sh; g.fillRect(0, 0, W, 50);
}
// 木造店面:左右櫥窗 + 中央店門,下方鑲板、金色細線
function euShopPaint(g, i, r, clean) {
  const W = 512, H = 384, c = EU_SHOPC[i], pale = i === 3, gold = pale ? '#7a5a2a' : '#c9a450';
  g.fillStyle = c; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 3) { g.fillStyle = r() < 0.5 ? '#ffffff08' : '#0000000e'; g.fillRect(0, y, W, 2); }
  const glass = (x, y, w, h, smash) => {
    const q = g.createLinearGradient(x, y, x + w * 0.7, y + h); q.addColorStop(0, clean ? '#a5b7bf' : '#5b6970'); q.addColorStop(0.55, clean ? '#57666e' : '#1c2428'); q.addColorStop(1, '#1b1f20'); g.fillStyle = '#0008'; g.fillRect(x - 4, y - 4, w + 8, h + 8); g.fillStyle = q; g.fillRect(x, y, w, h);
    g.fillStyle = '#6d5638'; g.fillRect(x, y + h * 0.72, w, 5); g.fillRect(x, y + h * 0.44, w, 4);
    for (let j = 0; j < 12; j++) { const by = y + h * (j % 2 ? 0.72 : 0.44), s = 10 + r() * 16; g.fillStyle = ['#b9843c', '#8c3a30', '#d8c79a', '#4f6a58', '#6f5a7c'][r() * 5 | 0] + (clean ? '' : '90'); g.fillRect(x + 6 + (j >> 1) * (w - 24) / 6, by - s, 13, s); }
    g.fillStyle = '#ffffff20'; g.beginPath(); g.moveTo(x + w * 0.35, y); g.lineTo(x + w * 0.62, y); g.lineTo(x + w * 0.2, y + h); g.lineTo(x, y + h); g.lineTo(x, y + h * 0.75); g.fill();
    if (smash) { g.fillStyle = '#050606'; g.beginPath(); for (let a = 0; a < 13; a++) { const t = a / 13 * TAU, R = 0.2 + r() * 0.3; g[a ? 'lineTo' : 'moveTo'](x + w * (0.5 + Math.cos(t) * R), y + h * (0.5 + Math.sin(t) * R)); } g.fill(); }
    g.strokeStyle = c; g.lineWidth = 7; g.strokeRect(x, y, w, h); g.beginPath(); g.moveTo(x, y + h * 0.2); g.lineTo(x + w, y + h * 0.2); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h * 0.2); g.lineWidth = 5; g.stroke();
  };
  const pnl = (x, y, w, h) => { g.strokeStyle = '#0007'; g.lineWidth = 4; g.strokeRect(x, y, w, h); g.strokeStyle = '#ffffff2c'; g.lineWidth = 2; g.strokeRect(x + 4, y + 4, w - 4, h - 4); g.strokeStyle = gold; g.lineWidth = 1.5; g.strokeRect(x + 10, y + 10, w - 20, h - 20); };
  for (const x of [22, 344]) { glass(x, 26, 146, 238, !clean && r() < 0.5); pnl(x, 284, 146, 78); }
  g.fillStyle = '#0009'; g.fillRect(186, 14, 140, 370); g.fillStyle = c; g.fillRect(192, 20, 128, 364); glass(208, 38, 96, 196, false); pnl(208, 256, 96, 104); g.fillStyle = '#d2ac55'; g.fillRect(300, 226, 8, 32);
  const m = g.createLinearGradient(0, H, 0, H - 70); m.addColorStop(0, '#15110db0'); m.addColorStop(1, '#15110d00'); g.fillStyle = m; g.fillRect(0, H - 70, W, 70);
}
// 住家大門:雙開鑲板木門 (拱形幾何)
function euDoorPaint(g, i, r) {
  const W = 256, H = 384, c = ['#5a3420', '#24483c', '#6b2420', '#2b3f58'][i]; g.fillStyle = c; g.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 3) { g.fillStyle = r() < 0.5 ? '#ffffff0a' : '#00000014'; g.fillRect(x, 0, 2, H); }
  g.fillStyle = '#26323a'; g.beginPath(); g.ellipse(128, 104, 108, 84, 0, Math.PI, 0); g.fill(); g.strokeStyle = c; g.lineWidth = 7; for (let a = 1; a < 6; a++) { g.beginPath(); g.moveTo(128, 104); g.lineTo(128 - Math.cos(a / 6 * Math.PI) * 112, 104 - Math.sin(a / 6 * Math.PI) * 88); g.stroke(); }
  g.fillStyle = '#0005'; g.fillRect(0, 106, W, 7); g.fillRect(125, 106, 6, H);
  for (const x of [20, 144]) for (const [y, h] of [[128, 92], [234, 40], [288, 78]]) { g.strokeStyle = '#0008'; g.lineWidth = 5; g.strokeRect(x, y, 92, h); g.strokeStyle = '#ffffff30'; g.lineWidth = 2; g.strokeRect(x + 5, y + 5, 86, h - 4); }
  g.fillStyle = '#c9a04a'; for (const x of [112, 144]) { g.beginPath(); g.arc(x, 244, 6, 0, TAU); g.fill(); }
}
function euFacades(K) {
  let random = K.random;   // 每面牆、每棟房子各用自己位置的亂數:不論畫質,連線時大家看到的街景相同
  const reseed = (x, z) => { random = ckRnd(x * 131 + z * 1777); random(); random(); random(); };
  const { C, B, place, signs, skin, awning, balc, shutter, prism, poster, texture, boards, lamp, halo, pool, dirt, floorDirt, low, cap, clean, lay, merge, bx } = K, pick = a => a[random() * a.length | 0];
  const flat = () => new THREE.PlaneGeometry(1, 1), solid = (pts, uv) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); if (uv) { const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { if (Math.abs(N.getZ(i)) > 0.7) U.setXY(i, P.getX(i), P.getY(i) * 0.1); else U.setXY(i, P.getZ(i) + 0.5, uv(P.getX(i), P.getY(i))); } } return g; };
  const plain = o => std(Object.assign({ color: 0xffffff, roughness: 0.85 }, o));
  const roofM = () => plain({ map: ckRoofTex() });
  const trimB = () => B('euTrim', () => [new THREE.BoxGeometry(), plain({ map: texture(128, 128, g => { g.fillStyle = '#eeebe4'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 500; i++) { g.fillStyle = random() < 0.5 ? '#fff4' : '#8b80701c'; g.fillRect(random() * 128, random() * 128, 1 + random() * 3, 1 + random() * 5); } }, !clean) })]);
  const beamB = () => B('euBeam', () => [new THREE.BoxGeometry(), plain({ map: texture(64, 256, g => { g.fillStyle = '#d8d0c4'; g.fillRect(0, 0, 64, 256); for (let i = 0; i < 120; i++) { g.fillStyle = random() < 0.6 ? '#3a281c38' : '#ffffff26'; g.fillRect(random() * 64, random() * 256, 1 + random() * 1.5, 20 + random() * 120); } }, false) })]);
  const diagB = () => B('euDiag', () => [solid([[-0.5, -0.5], [-0.34, -0.5], [0.5, 0.5], [0.34, 0.5]]), plain({ color: 0xd8d0c4 })]);
  const triS = k => B('euTri' + k, () => [solid([[-0.5, 0], [0.5, 0], [0, 1]]), ckWallMat(k)]);
  const bellS = k => B('euBell' + k, () => { const p = []; const S = [[0.5, 0], [0.5, 0.1], [0.44, 0.13], [0.36, 0.2], [0.3, 0.32], [0.265, 0.46], [0.25, 0.6], [0.25, 0.7], [0.3, 0.72], [0.3, 0.77], [0.23, 0.79], [0.18, 0.87], [0.1, 0.94], [0, 0.97]]; for (const [x, y] of S) p.push([x, y]); for (const [x, y] of S.slice(0, -1).reverse()) p.push([-x, y]); return [solid(p), ckWallMat(k)]; });
  const vRoof = () => B('euV', () => [solid([[-0.5, 0], [-0.5, -0.05], [0, 0.94], [0.5, -0.05], [0.5, 0], [0, 1]].reverse(), (x) => Math.abs(x) * 2), roofM()]);
  const ridge = () => B('euRidge', () => [solid([[-0.5, 0], [0.5, 0], [0, 1]], x => Math.abs(x) * 2), roofM()]);
  const mans = () => B('euMans', () => [solid([[-0.5, 0], [0.5, 0], [0.42, 0.72], [0.18, 1], [-0.18, 1], [-0.42, 0.72]], (x, y) => y * 0.7), roofM()]);
  const vee = () => B('euVee', () => [solid([[-0.5, 0], [-0.5, -0.09], [0, 0.9], [0.5, -0.09], [0.5, 0], [0, 1]].reverse()), plain({ color: 0xffffff })]);
  const pedi = () => B('euPedi', () => [solid([[-0.5, 0], [0.5, 0], [0, 1]]), plain({ color: 0xffffff })]);
  const spire = () => B('euSpire', () => [new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed(), plain({ map: ckRoofTex(), flatShading: true })]);
  const win = (t, k) => B('euW' + t + k, () => { const map = texture(192, 288, g => euWinPaint(g, t, k, random, clean), false); return [t === 'arch' ? ckArchGeo() : flat(), k === 2 ? new THREE.MeshBasicMaterial({ map }) : std({ map, roughness: 0.25, metalness: 0.15, envMapIntensity: 0.8 })]; });
  const shop = i => B('euS' + i, () => [flat(), std({ roughness: 0.5, map: texture(512, 384, g => euShopPaint(g, i, random, clean), !clean) })]);
  const door = i => B('euD' + i, () => [ckArchGeo(), std({ roughness: 0.6, map: texture(256, 384, g => euDoorPaint(g, i, random), !clean) })]);
  const label = (key, text, bg, fg) => B('euL' + key, () => [flat(), std({ roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.06, map: texture(768, 96, g => { g.fillStyle = bg; g.fillRect(0, 0, 768, 96); g.strokeStyle = fg; g.lineWidth = 2; g.strokeRect(8, 8, 752, 80); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 58px Georgia, "Times New Roman", serif'; g.fillText(text, 384, 51, 700); }, !clean) })]);
  const fascia = i => label(i, EU_SHOPS[i], EU_SHOPC[i % 6], i % 6 === 3 ? '#4a3018' : '#e6c87c');
  const lantern = () => B('euLan', () => { const l = [bx(0.05, 0.5, 0.03, 0, 0, 0.02), bx(0.035, 0.035, 0.52, 0, 0.18, 0.27), bx(0.03, 0.03, 0.34, 0, 0.02, 0.18), bx(0.025, 0.12, 0.025, 0, 0.12, 0.5), bx(0.24, 0.03, 0.24, 0, -0.42, 0.5), new THREE.ConeGeometry(0.22, 0.17, 4).rotateY(Math.PI / 4).translate(0, 0.02, 0.5), bx(0.3, 0.03, 0.3, 0, -0.07, 0.5)]; for (const x of [-0.12, 0.12]) for (const z of [-0.12, 0.12]) l.push(bx(0.025, 0.36, 0.025, x, -0.24, 0.5 + z)); return [merge(l), std({ color: 0xffffff, metalness: 0.5, roughness: 0.55 })]; });
  const lanGlass = () => B('euLanG', () => [new THREE.BoxGeometry(), std({ color: 0xf6ead0, emissive: 0xffd9a0, emissiveIntensity: clean ? 0.12 : 0.05, roughness: 0.3 })]);
  const hang = i => B('euH' + i, () => [new THREE.CircleGeometry(0.5, 20), std({ side: THREE.DoubleSide, roughness: 0.55, map: texture(128, 128, g => { g.fillStyle = ['#1f3f34', '#5a1f22', '#e2d4b0', '#22324c'][i]; g.fillRect(0, 0, 128, 128); g.strokeStyle = g.fillStyle = i === 2 ? '#5a3418' : '#e2bd62'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 56, 0, TAU); g.stroke(); g.beginPath();
    if (i === 0) { g.fillRect(40, 50, 40, 32); g.arc(82, 64, 11, -1.5, 1.5); g.stroke(); g.fillRect(32, 88, 56, 5); for (const x of [50, 62, 74]) g.fillRect(x - 5, 32, 3, 12); } else if (i === 1) { g.arc(64, 64, 34, 0, TAU); g.moveTo(64, 64); g.lineTo(64, 40); g.moveTo(64, 64); g.lineTo(82, 72); g.stroke(); } else if (i === 2) { g.ellipse(64, 66, 38, 22, 0, 0, TAU); g.fill(); g.strokeStyle = '#e2d4b0'; for (const x of [48, 64, 80]) { g.beginPath(); g.moveTo(x - 6, 54); g.lineTo(x + 4, 74); g.stroke(); } } else { g.fillRect(55, 30, 18, 68); g.fillRect(30, 55, 68, 18); } }, false) })]);
  const leaf = () => B('euLeaf', () => { const r = ckRnd(5), l = []; for (let i = 0; i < 9; i++) l.push(new THREE.IcosahedronGeometry(0.1 + r() * 0.05, 0).scale(1, 0.85, 0.8).translate(-0.46 + i * 0.115, r() * 0.07 - (i % 3 === 0 ? 0.08 : 0), (r() - 0.4) * 0.12)); return [merge(l), plain({ roughness: 1, flatShading: true })]; });
  const bloom = () => B('euBloom', () => { const r = ckRnd(9), l = []; for (let i = 0; i < 15; i++) l.push(new THREE.OctahedronGeometry(0.036 + r() * 0.022, 0).translate(-0.48 + i * 0.069, 0.05 + r() * 0.1 - (i % 4 === 1 ? 0.14 : 0), 0.05 + r() * 0.1)); return [merge(l), plain({ roughness: 0.9, flatShading: true })]; });
  const ivy = () => B('euIvy', () => { const m = std({ roughness: 1, alphaTest: 0.5, map: texture(256, 512, g => { g.clearRect(0, 0, 256, 512); for (let s = 0; s < 11; s++) { let x = 90 + random() * 76, y = 512; const top = random() * 210; while (y > top) { y -= 5; x = clamp(x + (random() - 0.5) * 15 + (s - 5) * 0.32, 14, 242); for (let q = 0; q < 2; q++) { const v = random(); g.fillStyle = clean ? `rgb(${40 + v * 42 | 0},${72 + v * 60 | 0},${30 + v * 22 | 0})` : `rgb(${66 + v * 50 | 0},${62 + v * 44 | 0},${36 + v * 20 | 0})`; g.beginPath(); g.ellipse(x + (random() - 0.5) * 32, y + random() * 8, 4 + random() * 6, 4 + random() * 4, random() * 3, 0, TAU); g.fill(); } } } }, false) }); return [flat(), m]; });
  const roseW = () => B('euRose', () => [new THREE.CircleGeometry(0.5, 40), std({ roughness: 0.35, emissive: 0xffffff, emissiveIntensity: 0.05, map: texture(512, 512, g => { g.fillStyle = '#2a2622'; g.fillRect(0, 0, 512, 512); const cs = ['#8c2430', '#27507e', '#b98a2e', '#2f6a52', '#5b3a78']; for (let ring = 0; ring < 3; ring++) { const n = [8, 12, 24][ring], R = [62, 134, 212][ring], s = [24, 32, 24][ring]; for (let i = 0; i < n; i++) { const a = i / n * TAU; g.fillStyle = cs[(i + ring) % 5]; g.beginPath(); g.ellipse(256 + Math.cos(a) * R, 256 + Math.sin(a) * R, s * 1.25, s, a, 0, TAU); g.fill(); } } g.fillStyle = '#d8b04a'; g.beginPath(); g.arc(256, 256, 28, 0, TAU); g.fill(); g.strokeStyle = '#cfc6b2'; g.lineWidth = 7; for (const R of [34, 96, 176, 248]) { g.beginPath(); g.arc(256, 256, R, 0, TAU); g.stroke(); } for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU; g.beginPath(); g.moveTo(256 + Math.cos(a) * 96, 256 + Math.sin(a) * 96); g.lineTo(256 + Math.cos(a) * 248, 256 + Math.sin(a) * 248); g.stroke(); } }, false) })]);
  const clockF = () => B('euClock', () => [new THREE.CircleGeometry(0.5, 36), std({ roughness: 0.5, map: texture(256, 256, g => { g.fillStyle = '#efe8d4'; g.fillRect(0, 0, 256, 256); g.strokeStyle = g.fillStyle = '#23201c'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 120, 0, TAU); g.stroke(); g.font = 'bold 27px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((s, i) => g.fillText(s, 128 + Math.sin(i / 12 * TAU) * 94, 128 - Math.cos(i / 12 * TAU) * 94)); g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(92, 84); g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(128, 128); g.lineTo(166, 58); g.stroke(); }, false) })]);

  const FLOW = clean ? [0xc22a2f, 0xd8486a, 0xe8e2da, 0xd98a2c, 0x8a4aa0] : [0x7a3a30, 0x86604a, 0x8f8672], IRON = 0x23272a;
  // 以牆面為準的局部座標:dx 沿牆、out 離牆
  const face = (cx, cz, nx, nz) => {
    const yaw = Math.atan2(nx, nz), put = (m, dx, y, out, w, h, d, shade = 1, col = null, yw = 0) => { const q = [cx + nx * out + nz * dx, y, cz + nz * out - nx * dx, yaw + yw, w, h, d, shade, col]; m.L ? m.L.push(q) : lay(m, q); };
    const F = { put, tr: (dx, y, out, w, h, d, col, shade = 1) => put(trimB(), dx, y, out, w, h, d, shade, col), bm: (dx, y, out, w, h, d, col, shade = 1) => put(beamB(), dx, y, out, w, h, d, shade, col) };
    F.diag = (dx, y, w, h, dir, col, out = 0.05) => put(diagB(), dx, y, out, w, h, 0.09, 1, col, dir > 0 ? 0 : Math.PI);
    F.flowers = (dx, y, w, out = 0.2) => { F.bm(dx, y, out, w, 0.18, 0.2, 0x5a3d28); const fc = pick(FLOW); put(leaf(), dx, y + 0.14, out, w, 1, 1, 0.8 + random() * 0.3, clean ? 0x3f6b2e : 0x6a5f38); if (!low) put(bloom(), dx, y + 0.15, out + 0.02, w, 1.15, 1.15, 1, fc); };
    F.lantern = (dx, y) => { put(lantern(), dx, y, 0, 1.15, 1.15, 1.15, 1, IRON); if (!clean && random() < 0.3) { put(lamp, dx, y - 0.28, 0.575, 0.19, 0.34, 0.19); put(halo, dx, y - 0.3, 0.62, 2.6, 2.2, 1, 0.34); put(pool, dx, 0.018, 0.9, 4, 1, 3.4, 0.13); } else put(lanGlass(), dx, y - 0.28, 0.575, 0.21, 0.36, 0.21); };
    // 一扇窗:外框、窗台、上緣裝飾
    F.window = (t, dx, y, w, h, o) => {
      const lit = !clean && random() < 0.09, k = lit ? 2 : random() < 0.4 ? 0 : 1, c = o.trim, f = o.fw || 0.14;
      put(win(t, k), dx, y, 0.034, w, h, 1, lit ? 0.9 : 0.8 + random() * 0.2);
      if (t === 'arch') { for (const s of [-1, 1]) F.tr(dx + s * (w / 2 + f / 2), y - h * 0.15, 0.06, f, h * 0.7, 0.13, c); for (let q = 0; q < 9; q++) { const a = (q + 0.5) / 9 * Math.PI; F.tr(dx + Math.cos(a) * (w / 2 + f / 2), y + h * 0.2 + Math.sin(a) * (h * 0.3 + f / 2), 0.06, 0.2, 0.17, 0.13, c, q === 4 ? 1.1 : 0.95 + q % 2 * 0.06); } F.tr(dx, y + h / 2 + 0.08, 0.09, 0.2, 0.34, 0.18, c); }
      else { for (const s of [-1, 1]) F.tr(dx + s * (w / 2 + f / 2), y, 0.06, f, h, 0.13, c); F.tr(dx, y + h / 2 + f / 2, 0.06, w + f * 2, f, 0.14, c);
        if (o.head === 'pedi') { F.tr(dx, y + h / 2 + f + 0.09, 0.11, w + 0.5, 0.09, 0.26, c); put(pedi(), dx, y + h / 2 + f + 0.13, 0.1, w + 0.5, 0.3, 0.2, 1, c); } else if (o.head === 'hood') { F.tr(dx, y + h / 2 + f + 0.08, 0.12, w + 0.46, 0.1, 0.27, c); for (const s of [-1, 1]) F.tr(dx + s * (w / 2 + 0.08), y + h / 2 + f - 0.08, 0.1, 0.11, 0.26, 0.18, c, 0.92); } else if (o.head === 'key') F.tr(dx, y + h / 2 + 0.12, 0.09, 0.22, 0.32, 0.16, c, 1.05); }
      F.tr(dx, y - h / 2 - 0.05, 0.12, w + 0.4, 0.1, 0.26, c, 0.95);
    };
    F.arcDoor = (dx, w, h, c, base = 0) => { put(door(random() * 4 | 0), dx, base + h / 2, 0.072, w, h, 1, 0.95); for (const s of [-1, 1]) { F.tr(dx + s * (w / 2 + 0.13), base + h * 0.35, 0.1, 0.26, h * 0.7, 0.2, c); F.tr(dx + s * (w / 2 + 0.13), base + h * 0.7, 0.12, 0.34, 0.13, 0.26, c); } for (let q = 0; q < 11; q++) { const a = (q + 0.5) / 11 * Math.PI; F.tr(dx + Math.cos(a) * (w / 2 + 0.12), base + h * 0.7 + Math.sin(a) * (h * 0.3 + 0.12), 0.09, 0.25, 0.23, 0.19, c, 0.92 + q % 2 * 0.1); } F.tr(dx, base + h + 0.14, 0.13, 0.28, 0.42, 0.26, c); F.tr(dx, base + 0.06, 0.26, w + 0.5, 0.12, 0.5, 0xb8b0a0, 0.8); };
    return F;
  };
  const chimney = (F, dx, y, out, h) => { F.put(skin('brick'), dx, y + h / 2, out, 0.8, h, 0.6, 0.85, 0xc98a72); F.tr(dx, y + h, out, 0.96, 0.14, 0.76, 0xb9b0a0); for (const s of [-0.2, 0.2]) F.bm(dx + s, y + h + 0.22, out, 0.2, 0.34, 0.2, 0xb5653f); };

  let shopN = 0, last = '';
  const TYPES = ['timber', 'stucco', 'dutch', 'haus', 'timber', 'stucco', 'dutch'];
  for (const { b, face: fc, a0, a1 } of streetFronts) {
    const ax = fc[1], side = ax === 'x', dir = fc[0] === '+' ? 1 : -1, edge = (dir === 1 ? b.max : b.min)[ax], back = (dir === 1 ? b.min : b.max)[ax], h = b.max.y, thick = b.max[ax] - b.min[ax], nx = side ? dir : 0, nz = side ? 0 : dir, lots = []; reseed(edge + (side ? 500 : 0), a0 + dir * 0.4);
    const outer = Math.abs(back) >= (side ? 68 : 75), church = fc === '-z' && edge > 73 && a0 < EU_CHURCH[0] && a1 > EU_CHURCH[1] - 0.1;
    const split = (p, e) => { while (p < e - 0.01) { let w = 6 + random() * 3.6; if (e - p - w < 5) w = e - p > 10 ? (e - p) / 2 : e - p; w = Math.min(w, e - p); lots.push([p, p + w]); p += w; } };
    if (church) { split(a0, EU_CHURCH[0]); split(EU_CHURCH[1], a1); euChurch(face((EU_CHURCH[0] + EU_CHURCH[1]) / 2, edge, nx, nz), { skin, triS, vRoof, spire, win, roseW, clockF, vee }); } else if (fc === '+x' && edge === -68 && a0 < -36 && a1 > -36) { split(a0, -36); split(-36, a1); } else split(a0, a1);
    for (const [p0, p1] of lots) {
      const W = p1 - p0, pc = (p0 + p1) / 2, cx = side ? edge : pc, cz = side ? pc : edge; if (MAPDEFS[CUR_MAP].euSkip && MAPDEFS[CUR_MAP].euSkip(cx, cz)) continue;
      if (clean) { let roofed = 0; for (const q of [0.2, 0.5, 0.8]) { const t = p0 + W * q, e = edge + dir * 1.2; const X = side ? e : t, Z = side ? t : e; if (rayWorld(new V3(X, groundAt(X, Z, 2.2) + 1.2, Z), new V3(0, 1, 0), 14)) roofed++; } if (roofed > 1) continue; }   // 室內與棚下的牆保持原樣
      reseed(cx + nx * 0.4, cz + nz * 0.4); const F = face(cx, cz, nx, nz), { put, tr, bm, diag } = F;
      let T = pick(TYPES); if (T === last) T = TYPES[(TYPES.indexOf(T) + 1 + (random() * 3 | 0)) % TYPES.length]; if (W > 9.7 && (T === 'timber' || T === 'dutch')) T = random() < 0.5 ? 'haus' : 'stucco'; if (W < 3) T = 'stucco'; last = T;
      const gable = (T === 'timber' || T === 'dutch') && W > 4.4, dim = 0.92 + random() * 0.12, dep = outer ? 6 : Math.max(0.4, Math.min(6, thick * 0.5 - 0.05)), up = h < 9 ? 0.3 + random() * 1.5 : random() * 0.9, top = h + up;
      const kind = { timber: 'plaster', stucco: 'plaster', dutch: random() < 0.72 ? 'brick' : 'plaster', haus: 'stone' }[T];
      const wall = T === 'timber' ? pick([0xf4ead2, 0xefdcb0, 0xf1ece2, 0xe6c290, 0xdfb9a0]) : T === 'haus' ? pick([0xf0e4c8, 0xe6d8ba, 0xeae2d0]) : kind === 'brick' ? pick([0xffffff, 0xd9a48c, 0xb98270]) : T === 'dutch' ? pick([0x8fa9b2, 0xe8dcc0, 0x7f9a86, 0xc96f52]) : pick([0xf0cf86, 0xeab29a, 0xb9d0c0, 0xf2e6cc, 0xb4c6da, 0xe0946e, 0xe9c3b8]);
      const white = 0xf3eee2, trim = T === 'haus' ? 0xe9dfc8 : white, wood = pick(clean ? [0x4a3122, 0x382820, 0x5c3a26, 0x6a3024] : [0x6e4a34, 0x5c4436, 0x7c5236, 0x8a4434]), S = skin(kind), G = T === 'timber' ? skin(random() < 0.6 ? 'stone' : 'plaster') : S, gWall = T === 'timber' ? 0xd9cbb0 : wall;
      put(S, 0, (3.3 + top) / 2, 0, W - 0.02, top - 3.3, 0.044, dim, wall); put(G, 0, 1.66, 0, W - 0.02, 3.32, 0.044, dim, gWall);
      put(S, 0, h + up / 2 - 0.02, -dep / 2 + 0.02, W - 0.02, up + 0.04, dep, dim, wall);
      tr(0, 0.3, 0.03, W - 0.04, 0.6, 0.07, 0xb4aa98, 0.75);
      const n = Math.max(1, Math.round(W / 2.45)), bay = W / n, floors = []; for (let y = 4.75; y < top - 1.1; y += 2.95) floors.push(y);
      const fl = i => 3.32 + i * 2.95, bEdge = j => clamp(-W / 2 + j * bay, -W / 2 + 0.11, W / 2 - 0.11);
      // ---- 屋頂與山牆 ----
      const tile = pick([0xb4593a, 0x9a4a34, 0xa8644a]), slate = 0x59626d; let gh = 0;
      if (gable) {
        gh = W * (T === 'timber' ? 0.62 : 0.6);
        if (T === 'timber') {
          put(triS(kind), 0, top, -0.14, W - 0.05, gh, 0.324, dim, wall); put(vRoof(), 0, top + 0.12, -dep / 2 + 0.22, W + 0.6, gh + 0.14, dep + 0.6, 1, tile); put(vee(), 0, top + 0.1, 0.5, W + 0.62, gh + 0.12, 0.07, 1, wood);
          bm(0, top + 0.06, 0.06, W, 0.22, 0.14, wood); bm(0, top + gh * 0.45, 0.05, W * 0.55 - 0.1, 0.17, 0.1, wood); bm(0, top + gh * 0.72, 0.05, 0.16, gh * 0.5, 0.1, wood);
          for (const s of [-1, 1]) { bm(s * W * 0.17, top + gh * 0.24, 0.05, 0.16, gh * 0.42, 0.1, wood); diag(s * W * 0.27, top + gh * 0.19, W * 0.16, gh * 0.3, -s, wood); }
          F.window('lead', 0, top + gh * 0.25, 0.95, Math.min(1.2, gh * 0.34), { trim: wood, fw: 0.1 });
        } else if (random() < 0.6) {
          const N = 6, sh = gh / N * 1.08; for (let i = 0; i < N; i++) { const w = W * (1 - i / N) - 0.02 - (i ? 0.25 : 0); put(S, 0, top + (i + 0.5) * sh, -0.16, Math.max(0.7, w), sh + 0.02, 0.36, dim, wall); const pw = Math.max(0.7, w), nw = i < N - 1 ? Math.max(0.7, W * (1 - (i + 1) / N) - 0.27) : 0, cw = nw ? (pw - nw) / 2 + 0.08 : pw + 0.12; for (const s of nw ? [-1, 1] : [0]) tr(s * (pw / 2 - cw / 2 + 0.05), top + (i + 1) * sh + 0.05, -0.13, cw, 0.11, 0.46, white); if (kind === 'brick') tr(0, top + (i + 0.5) * sh, 0.025, pw - 0.04, 0.08, 0.05, white, 0.95); }
          put(vRoof(), 0, top - 0.05, -dep / 2 - 0.3, W - 0.3, gh * 0.95, Math.max(0.2, dep - 0.5), 1, tile);
          if (gh > 3) F.window('cross', 0, top + gh * 0.24, 1.0, 1.3, { trim: white }); put(clean ? win('arch', 0) : win('arch', 0), 0, top + gh * 0.62, 0.06, 0.6, 0.8, 1, 0.9);
        } else {
          put(bellS(kind), 0, top, -0.16, W - 0.02, gh * 1.15, 0.36, dim, wall); put(vRoof(), 0, top - 0.05, -dep / 2 - 0.3, W - 0.3, gh * 0.74, Math.max(0.2, dep - 0.5), 1, tile);
          tr(0, top + gh * 0.87, -0.1, W * 0.63, 0.12, 0.52, white); put(pedi(), 0, top + gh * 1.1, -0.1, W * 0.3, 0.45, 0.5, 1, white); for (const s of [-1, 1]) { tr(s * (W / 2 - 0.28), top + gh * 0.13, -0.1, 0.6, 0.12, 0.5, white); put(spire(), s * (W / 2 - 0.3), top + gh * 0.13 + 0.05, -0.1, 0.32, 1.1, 0.32, 1, white); }
          if (gh > 3) F.window('cross', 0, top + gh * 0.27, 1.05, 1.4, { trim: white, head: 'pedi' }); bm(0, top + gh * 0.72, 0.4, 0.14, 0.18, 0.95, wood);
        }
        if (random() < 0.5 && dep > 2.5) chimney(F, W * 0.27, top + gh * 0.25, -dep * 0.55, gh * 0.62);
      } else {
        tr(0, top + 0.05, 0.14, W + 0.05, 0.14, 0.6, trim); tr(0, top - 0.1, 0.1, W, 0.16, 0.36, trim, 0.96); tr(0, top - 0.46, 0.05, W, 0.1, 0.12, trim); if (!low) for (let q = -W / 2 + 0.22; q < W / 2 - 0.1; q += 0.46) tr(q, top - 0.27, 0.12, 0.16, 0.18, 0.24, trim, 0.92);
        if (T === 'haus') { const mh = 2.7; put(mans(), 0, top + 0.1, -dep / 2 - 0.02, dep, mh, W - 0.04, 1, slate, Math.PI / 2); if (dep > 1.2) for (let j = 0; j < n; j++) { const dx = -W / 2 + (j + 0.5) * bay; put(S, dx, top + 0.95, -0.28, 1.15, 1.6, 0.75, dim, wall); put(win('french', random() * 2 | 0), dx, top + 0.95, 0.105, 0.76, 1.2, 1, 0.9); for (const s of [-1, 1]) tr(dx + s * 0.48, top + 0.95, 0.1, 0.14, 1.5, 0.1, trim); tr(dx, top + 1.76, -0.22, 1.4, 0.1, 0.95, trim); put(pedi(), dx, top + 1.8, -0.22, 1.4, 0.42, 0.9, 1, trim); } }
        else { const rh = Math.min(2.6, dep * 0.42); put(ridge(), 0, top + 0.08, -dep / 2 + 0.2, dep + 0.7, rh, W + 0.04, 1, tile, Math.PI / 2); if (W > 6 && dep > 3 && random() < 0.6) for (const dx of W > 8 ? [-W * 0.24, W * 0.24] : [0]) { put(S, dx, top + 0.7, -0.75, 1.2, 1.3, 1.1, dim, wall); put(win('french', 0), dx, top + 0.72, -0.18, 0.75, 0.95, 1, 0.9); put(vRoof(), dx, top + 1.32, -0.75, 1.6, 0.62, 1.5, 1, tile); put(triS('plaster'), dx, top + 1.3, -0.3, 1.2, 0.5, 0.2, dim, wall); } }
        if (dep > 1.5) chimney(F, (random() < 0.5 ? -1 : 1) * W * 0.36, top + 0.4, -dep * 0.55, 2.7);
      }
      // ---- 樓層線、木筋、隅石、石帶 ----
      if (T === 'timber') {
        for (let i = 0; fl(i) < top - 0.4; i++) { const y = fl(i), y2 = Math.min(top, y + 2.95); bm(0, y, 0.08, W, 0.26, 0.17, wood); if (!low) for (let q = -W / 2 + 0.3; q < W / 2 - 0.1; q += 0.6) bm(q, y - 0.2, 0.09, 0.15, 0.15, 0.2, wood, 0.85); for (let j = 0; j <= n; j++) bm(bEdge(j), (y + y2) / 2, 0.055, 0.2, y2 - y, 0.1, wood); if (y2 - y > 2) { bm(0, y + 0.62, 0.05, W, 0.13, 0.09, wood); bm(0, y + 2.38, 0.05, W, 0.13, 0.09, wood); } }
      } else {
        tr(0, 3.36, 0.07, W, 0.2, 0.18, trim); tr(0, 3.5, 0.1, W, 0.07, 0.25, trim);
        if (T === 'haus') { for (let y = 0.95; y < 3.2; y += 0.42) tr(0, y, 0.016, W - 0.04, 0.035, 0.03, 0x6d6554, 0.8); for (const s of [-1, 1]) tr(s * (W / 2 - 0.2), (3.5 + top - 0.5) / 2, 0.05, 0.36, top - 4, 0.12, trim); }
        else if (T === 'stucco' || random() < 0.4) { for (const s of [-1, 1]) for (let y = 0.85, i = 0; y < top - 0.6; y += 0.46, i++) tr(s * (W / 2 - (i % 2 ? 0.18 : 0.26)), y, 0.045, i % 2 ? 0.34 : 0.5, 0.4, 0.07, trim, 0.92 + i % 2 * 0.08); }
        if (T === 'dutch' && kind === 'brick') for (const y of floors) for (const e of [-0.62, 0.62]) tr(0, y + e, 0.024, W - 0.04, 0.09, 0.05, white, 0.95);
      }
      // ---- 窗戶 ----
      const wt = T === 'timber' ? 'lead' : T === 'dutch' ? 'cross' : T === 'haus' ? 'french' : random() < 0.25 ? 'arch' : 'french', ww = Math.min(bay - 0.7, T === 'timber' ? 1.2 : 1.12), wh = T === 'timber' ? 1.5 : 1.85, head = T === 'haus' ? pick(['pedi', 'hood']) : T === 'stucco' ? pick(['hood', 'key', 'pedi']) : 'key', shutC = pick([0x3f6a52, 0x7a2f26, 0x37587a, 0x6b7a5a, 0x8a6a42]), hasShut = T === 'stucco' && wt !== 'arch' && random() < 0.8, fline = random() < 0.65, balF = T === 'haus' ? 0 : random() < 0.25 && T === 'stucco' ? 0 : -1, shopLot = random() < 0.52, si = shopN;
      const along = dx => side ? cz - nx * dx : cx + nz * dx, blocked = (dx, y) => { const wx = cx + nz * dx, wz = cz - nx * dx; return EU_KEEP.some(k => Math.hypot(wx - k[0], wz - k[1]) < 2.3) && y > 1.5 && y < 5.6 || (y < 3 && signs.some(s => Math.hypot(wx - s.x, wz - s.z) < 2.3)); };
      const doorBay = random() * n | 0;
      for (let j = 0; j < n; j++) {
        const dx = -W / 2 + (j + 0.5) * bay, wx = cx + nz * dx, wz = cz - nx * dx;
        put(dirt, dx, 0.8, 0.085, bay, 1.6, 1, 0.8); put(floorDirt, dx, 0.011, 0.68, bay, 1, 1.36, 0.74);
        floors.forEach((y, fi) => {
          if (blocked(dx, y) || ww < 0.4) return; const free = boxFree(wx + nx * 0.6, wz + nz * 0.6, 0.35, y - 1.4, y + 0.4), bal = fi === balF && free && bay > 2;
          const yy = T === 'timber' ? fl(fi) + 1.5 : y; F.window(wt, dx, yy, ww, wh, { trim: T === 'timber' ? wood : trim, fw: T === 'timber' ? 0.1 : 0.14, head: T === 'timber' ? '' : head });
          if (T === 'timber') { const g2 = (bay - ww) / 2 - 0.2; if (g2 > 0.3) for (const s of [-1, 1]) diag(dx + s * (ww / 2 + 0.1 + g2 / 2), fl(fi) + 1.5, g2, 1.65, (j + (s > 0)) % 2 ? 1 : -1, wood); for (const s of [-1, 1]) diag(dx, fl(fi) + 0.35, bay - 0.25, 0.42, s, wood, 0.045); }
          if (hasShut && bay > ww * 2 + 0.35) for (const s of [-1, 1]) if (clean || random() < 0.86) put(shutter(), dx + s * (ww * 0.75 + 0.17), y, 0.1, ww * 0.48, wh, 0.05, 0.95, shutC);
          if (bal) put(balc(), dx, y - 1.06, 0.02, (bay - (T === 'haus' ? 0 : 0.3)) / 2.2, 0.95, 0.8, 1, IRON);
          if (free && fline && (T !== 'haus' || fi === 0) && (fi < 2) && random() < 0.85) F.flowers(dx, yy - wh / 2 - (bal ? 0.02 : 0.03), ww + 0.25, bal ? 0.68 : 0.26);
        });
        if (!boxFree(wx + nx * 0.65, wz + nz * 0.65, 0.44, 0.2, 2.8) || blocked(dx, 1.7)) continue;
        // ---- 一樓 ----
        if (j === doorBay) { F.arcDoor(dx, 1.45, 2.65, T === 'timber' ? 0xb9ab92 : trim); if (n > 1 || !shopLot) F.lantern(dx + Math.min(bay / 2 - 0.05, 1.15), 2.75); }
        else if (shopLot) {
          const fi = shopN++ % EU_SHOPS.length, sc = fi % 6, col = EU_SHOPH[sc], sw = bay - 0.34;
          put(shop(sc), dx, 1.3, 0.072, sw, 2.56, 1, 1); for (const s of [-1, 1]) { bm(dx + s * (sw / 2 + 0.03), 1.42, 0.1, 0.2, 2.84, 0.2, col, 1.1); bm(dx + s * (sw / 2 + 0.03), 0.2, 0.12, 0.25, 0.4, 0.26, col, 0.9); bm(dx + s * (sw / 2 + 0.03), 2.72, 0.13, 0.26, 0.16, 0.28, col, 1.2); }
          bm(dx, 2.92, 0.12, sw + 0.28, 0.42, 0.22, col); bm(dx, 3.17, 0.16, sw + 0.4, 0.09, 0.36, col, 1.15); put(fascia(fi), dx, 2.92, 0.235, sw + 0.1, 0.35, 1, 1); tr(dx, 0.05, 0.16, sw + 0.2, 0.1, 0.32, 0x9a9284, 0.8);
          if (!clean && random() < 0.3) for (let q = 0; q < 4; q++) put(boards, dx, 0.7 + q * 0.5, 0.16, sw - 0.2, 0.2, 0.05, 0.6 + random() * 0.4);
          else if (random() < 0.5) put(awning(), dx, 2.7, 0.06, sw, 0.8, 0.75, 1, pick(C.awn));
          if (random() < 0.55) { const sx = dx + sw / 2 + 0.03; bm(sx, 3.62, 0.42, 0.035, 0.035, 0.84, IRON); bm(sx, 3.5, 0.16, 0.03, 0.2, 0.03, IRON); put(hang(fi === 3 ? 2 : fi === 2 ? 1 : fi === 5 ? 3 : [0, 2, 1][fi % 3]), sx, 3.26, 0.52, 0.62, 0.62, 1, 1, null, Math.PI / 2); }
        } else if (bay > 1.7) { F.window(T === 'timber' ? 'lead' : wt, dx, 1.85, ww, Math.min(1.7, wh), { trim: T === 'timber' ? 0xb9ab92 : trim, head: T === 'timber' ? '' : head === 'pedi' ? 'hood' : head });
          if (!clean && random() < 0.45) for (let q = 0; q < 3; q++) put(boards, dx + random() * 0.14 - 0.07, 1.35 + q * 0.5, 0.19, ww + 0.4, 0.2, 0.05, 0.6 + random() * 0.4); else if (random() < 0.7) F.flowers(dx, 0.94, ww + 0.25, 0.27); if (!clean && random() < 0.16) put(poster(random() * 4 | 0), dx + bay * 0.42, 1.6, 0.07, 1.1, 1.1, 1, 0.8); }
      }
      if (n > 1 && !shopLot && random() < 0.2) { const s = doorBay * 2 < n ? 1 : -1; put(ivy(), s * (W / 2 - 1.05), 2.9, 0.15, 2.3, 5.8, 1, 0.95); }
    }
  }
  // ---- 可進入的建築:飯店、市集、麵包店 (門窗洞口保持暢通) ----
  const hall = (fc, c, a0, a1, H, holes, o) => {
    const side = fc[1] === 'x', dir = fc[0] === '+' ? 1 : -1, nx = side ? dir : 0, nz = side ? 0 : dir, mid = (a0 + a1) / 2, F = face(side ? c : mid, side ? mid : c, nx, nz), sg = side ? -nx : nz, L = p => (p - mid) * sg, open = (p, y) => boxFree(side ? c + dir * 0.6 : p, side ? p : c + dir * 0.6, 0.3, y - 0.5, y + 0.5) && !rayWorld(new V3(side ? c + dir * 0.6 : p, y, side ? p : c + dir * 0.6), new V3(0, 1, 0), 12);
    const cuts = [...new Set([a0, a1, ...holes.flatMap(q => [q[0], q[1]])])].sort((p, q) => p - q);
    for (let i = 0; i < cuts.length - 1; i++) { const a = cuts[i], b = cuts[i + 1], m = (a + b) / 2, hs = holes.filter(q => q[0] <= m && q[1] >= m).sort((p, q) => p[2] - q[2]); let y = 0; const seg = (y0, y1) => { if (y1 - y0 > 0.02) F.put(skin(o.kind), L(m), (y0 + y1) / 2, 0, b - a, y1 - y0, 0.044, 1, o.wall); }; for (const q of hs) { seg(y, q[2]); y = Math.max(y, q[3]); } seg(y, H); }
    for (const q of holes) { const m = (q[0] + q[1]) / 2, w = q[1] - q[0]; if (!open(m, Math.max(1.5, (q[2] + q[3]) / 2))) continue; for (const s of [-1, 1]) F.tr(L(m) + s * (w / 2 + 0.11), (q[2] + q[3]) / 2, 0.06, 0.22, q[3] - q[2], 0.13, o.trim); F.tr(L(m), q[3] + 0.11, 0.07, w + 0.5, 0.22, 0.16, o.trim); F.tr(L(m), q[3] + 0.26, 0.12, w + 0.66, 0.09, 0.27, o.trim); if (q[2] > 0.5) { F.tr(L(m), q[2] - 0.06, 0.12, w + 0.4, 0.12, 0.26, o.trim); F.flowers(L(m), q[2] - 0.12, w, 0.3); } }
    for (let p = a0 + 0.5; p < a1; p += 1) if (open(p, 1.5)) { F.tr(L(p), 0.3, 0.03, 1, 0.6, 0.07, 0xb4aa98, 0.75); F.tr(L(p), H - 0.1, 0.1, 1, 0.2, 0.3, o.trim); F.tr(L(p), H + 0.04, 0.16, 1, 0.09, 0.45, o.trim); }
    return Object.assign(F, { L });
  };
  if (MAPDEFS[CUR_MAP].euHalls) { MAPDEFS[CUR_MAP].euHalls({ hall, face, skin, triS, vRoof, spire, win, roseW, clockF, vee, pedi, mans, label, chimney }); return; }   // 其他歐式地圖:自己的特別建築
  { // 飯店:兩層樓粉彩門面 + 孟莎式屋頂
    const F = hall('-z', 18, -14, 2, 6.6, [[-9, -6, 0, 2.9], [-13, -11, 1.0, 2.4], [-3.5, -1.5, 1.0, 2.4], [-13.5, -10.5, 4.6, 5.7], [-5, -2, 4.6, 5.7]], { kind: 'plaster', wall: 0xf0cf86, trim: 0xf3eee2 }), L = F.L;
    for (const p of [-8.9, -6.1, 0.6]) F.window('french', L(p), 5.0, 1.05, 1.85, { trim: 0xf3eee2, head: 'pedi' }); F.window('french', L(0.4), 1.75, 1.05, 1.7, { trim: 0xf3eee2, head: 'hood' });
    F.tr(L(-6), 3.95, 0.07, 16, 0.18, 0.18, 0xf3eee2); F.bm(L(-7.5), 3.52, 0.12, 5.4, 0.56, 0.2, 0x6a1f24); F.put(label('hotel', 'HOTEL  EUROPA', '#6a1f24', '#e6c87c'), L(-7.5), 3.52, 0.225, 5.2, 0.48, 1, 1); for (const p of [-9.7, -5.3]) F.lantern(L(p), 2.7);
    for (const p of [-13.75, 1.75]) for (let y = 0.85, i = 0; y < 6.3; y += 0.46, i++) F.tr(L(p), y, 0.045, i % 2 ? 0.34 : 0.5, 0.4, 0.07, 0xf3eee2);
    F.put(mans(), L(-6), 6.65, -2.6, 5.2, 2.9, 15.9, 1, 0x59626d, Math.PI / 2); for (const p of [-12, -9, -6, -3, 0]) { F.put(skin('plaster'), L(p), 7.55, -0.35, 1.2, 1.7, 0.8, 1, 0xf0cf86); F.put(win('french', 1), L(p), 7.55, 0.06, 0.8, 1.25, 1, 0.95); F.put(pedi(), L(p), 8.4, -0.3, 1.5, 0.45, 0.95, 1, 0xf3eee2); }
  }
  { // 室內市集:石造門面
    const o = { kind: 'stone', wall: 0xeee0c4, trim: 0xf3eee2 };
    let F = hall('+z', -35.7, -68, -56, 7, [[-64, -60, 0, 3.0], [-67.5, -65.5, 1.1, 2.5], [-58.8, -56.8, 1.1, 2.5]], o); F.bm(F.L(-62), 3.95, 0.12, 5.4, 0.6, 0.2, 0x1f4a38); F.put(label('mk', 'MERCATO  COPERTO', '#1f4a38', '#e6c87c'), F.L(-62), 3.95, 0.225, 5.2, 0.5, 1, 1); for (const p of [-64.7, -59.3]) F.lantern(F.L(p), 2.9);
    F = hall('+x', -29.7, -66, -56, 7, [[-63, -59, 0, 3.0], [-65.8, -64.2, 1.1, 2.5], [-57.8, -56.3, 1.1, 2.5]], o); F.bm(F.L(-61), 3.95, 0.12, 5.4, 0.6, 0.2, 0x1f4a38); F.put(label('mk'), F.L(-61), 3.95, 0.225, 5.2, 0.5, 1, 1);
  }
  { // 麵包店:木筋小屋
    const F = hall('+z', -13.75, -34, -22, 3.45, [[-30, -27, 0, 2.9], [-33.5, -31.8, 1.1, 2.3], [-25.5, -23.5, 1.1, 2.3]], { kind: 'plaster', wall: 0xf4ead2, trim: 0x4a3122 }), w = 0x4a3122;
    for (const p of [-33.85, -31.3, -26.3, -22.8, -22.15]) F.bm(F.L(p), 1.75, 0.05, 0.18, 3.4, 0.1, w); for (const [p, s] of [[-31, 1], [-26, -1]]) F.diag(F.L(p), 1.6, 0.7, 1.9, s, w);
    F.bm(F.L(-28.5), 3.2, 0.16, 3.4, 0.4, 0.14, 0x6a1f24); F.put(label('bk', 'BOULANGERIE', '#6a1f24', '#e6c87c'), F.L(-28.5), 3.2, 0.24, 3.2, 0.34, 1, 1);
  }
}
// 教堂正面 (A 點廣場北側,門廊台階上方):石造中殿、玫瑰窗、三層拱門、鐘塔與尖頂
function euChurch(F, M) {
  const { put, tr } = F, st = 0xe9dcc0, tm = 0xf1e9d6, sl = 0x4f5a66, S = M.skin('stone'), n = -2.9, t = 6.2;   // n:中殿中心,t:鐘塔中心
  put(S, 0, 6, 0, 18, 12, 0.044, 1, st); put(S, n, 12.6, -0.3, 11.9, 1.6, 0.66, 1, st); put(M.triS('stone'), n, 13.4, -0.3, 11.9, 6.2, 0.66, 1, st); put(M.vRoof(), n, 13.3, -6.2, 12.3, 6.4, 12, 1, sl); put(M.vee(), n, 13.45, 0.1, 12.5, 6.5, 0.3, 1, tm); tr(n, 20.4, 0, 0.14, 1.7, 0.14, tm); tr(n, 20.7, 0, 0.8, 0.14, 0.14, tm);
  for (const y of [5.9, 12.0, 13.3]) { tr(n, y, 0.1, 11.9, 0.2, 0.24, tm); tr(n, y - 0.17, 0.06, 11.9, 0.12, 0.14, tm, 0.9); } for (let q = -5.7; q < 5.8; q += 0.75) tr(n + q, 11.68, 0.08, 0.34, 0.4, 0.2, tm, 0.94);
  for (const s of [-1, 1]) { tr(n + s * 5.6, 6.5, 0.12, 0.8, 11, 0.28, st, 0.95); tr(n + s * 3.0, 6.5, 0.08, 0.5, 11, 0.2, st, 0.98); put(M.spire(), n + s * 5.6, 14.9, -0.2, 0.8, 2.6, 0.8, 1, tm); put(S, n + s * 5.6, 12.9, -0.2, 0.9, 1.6, 0.9, 1, st); }
  F.arcDoor(n, 2.5, 3.9, tm, 1.0); for (let k = 1; k < 3; k++) { const w = 2.5 + k * 0.75, h = 3.9 + k * 0.38; for (const s of [-1, 1]) tr(n + s * (w / 2 + 0.12), 1 + h * 0.35, 0.1 + k * 0.05, 0.22, h * 0.7, 0.2 + k * 0.1, k % 2 ? st : tm); for (let q = 0; q < 17; q++) { const a = (q + 0.5) / 17 * Math.PI; tr(n + Math.cos(a) * (w / 2 + 0.12), 1 + h * 0.7 + Math.sin(a) * (h * 0.3 + 0.12), 0.1 + k * 0.05, 0.3, 0.26, 0.2 + k * 0.1, k % 2 ? st : tm, 0.94 + q % 2 * 0.08); } }
  put(M.roseW(), n, 8.9, 0.05, 4, 4, 1, 1.1); for (let q = 0; q < 28; q++) { const a = q / 28 * TAU; tr(n + Math.cos(a) * 2.16, 8.9 + Math.sin(a) * 2.16, 0.1, 0.42, 0.42, 0.22, tm, 0.92 + q % 2 * 0.1); } put(M.win('arch', 0), n, 15.6, 0.06, 1.1, 2.2, 1, 0.8);
  for (const s of [-1, 1]) F.window('arch', n + s * 4.3, 8.6, 1.1, 4, { trim: tm }), F.window('arch', n + s * 4.3, 3.6, 0.9, 2.2, { trim: tm });
  // 鐘塔
  put(S, t, 13, -2.4, 5.2, 26, 5.2, 1, st); for (const y of [5.9, 12.0, 17.6, 25.8]) { tr(t, y, -2.35, 5.6, 0.28, 5.6, tm); tr(t, y - 0.24, -2.38, 5.4, 0.18, 5.4, tm, 0.9); } for (const s of [-1, 1]) tr(t + s * 2.35, 13, 0.24, 0.6, 25, 0.14, st, 0.94);
  put(M.clockF(), t, 15, 0.27, 2.6, 2.6, 1, 1); for (let q = 0; q < 24; q++) { const a = q / 24 * TAU; tr(t + Math.cos(a) * 1.4, 15 + Math.sin(a) * 1.4, 0.27, 0.34, 0.34, 0.16, tm, 0.95); }
  const T = (dx, y, w, h) => { put(M.win('arch', 0), dx, y, 0.27, w, h, 1, 0.45); for (const s of [-1, 1]) tr(dx + s * (w / 2 + 0.1), y - h * 0.15, 0.27, 0.2, h * 0.7, 0.18, tm); for (let q = 0; q < 9; q++) { const a = (q + 0.5) / 9 * Math.PI; tr(dx + Math.cos(a) * (w / 2 + 0.1), y + h * 0.2 + Math.sin(a) * (h * 0.3 + 0.1), 0.27, 0.24, 0.2, 0.18, tm); } };
  for (const s of [-1, 1]) T(t + s * 1.05, 21.4, 1.2, 4.6); T(t, 8.8, 1.1, 3.6); T(t, 3.8, 1.0, 2.4);
  put(M.spire(), t, 31.4, -2.4, 5.7, 11, 5.7, 1, sl); for (const a of [-1, 1]) for (const b of [-1, 1]) put(M.spire(), t + a * 2.4, 27.2, -2.4 + b * 2.4, 0.8, 2.6, 0.8, 1, tm); tr(t, 37.5, -2.4, 0.14, 1.9, 0.14, 0xb8923e); tr(t, 37.8, -2.4, 0.9, 0.14, 0.14, 0xb8923e);
}
// 遠景:斜屋頂民宅與教堂尖塔 (取代現代方樓)
const euFarM = () => ({ r: MATS.euRoof || (MATS.euRoof = std({ color: 0x8a4c38, roughness: 0.95 })), s: MATS.euSlate || (MATS.euSlate = std({ color: 0x4c5762, roughness: 0.9 })) });
function euFar(x, z, w, d, h, slate) {
  const M = euFarM(), g = mapGeo(w, h, d, x, h / 2, z, 4, false); g.translate(x, h / 2, z); addStatic(g, MATS.far);
  const along = w > d, L = along ? w : d, D = (along ? d : w) + 0.8, H = Math.min(6.5, D * 0.42), r = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, H)]), { depth: L, bevelEnabled: false }); r.translate(0, 0, -L / 2); if (along) r.rotateY(Math.PI / 2); r.translate(x, h, z); addStatic(r, slate ? M.s : M.r);
}
function euFarSpire(x, z) {
  const M = euFarM(), t = new THREE.BoxGeometry(6, 26, 6); t.translate(x, 13, z); addStatic(t, MATS.far); const c = new THREE.ConeGeometry(4.6, 15, 4).rotateY(Math.PI / 4); c.translate(x, 33.5, z); addStatic(c, M.s);
}
