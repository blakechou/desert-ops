'use strict';
// ======================================================================
//  感染者的穿著:每一章依地點決定屍群穿什麼 (營區的士兵、碼頭工人、地鐵站務員、潛水員…)
//  身體沿用四個寫實底模,衣服換色 / 迷彩 / 反光條由 cast.js 的著色器處理,帽子與背心是掛在頭、背上的小模型
//  章節設定 wear = [[穿著, 比重]…];外觀編號加在 SKINS.T 最後面,主機和客人一致
// ======================================================================
const FIT = { geo: {}, mat: null, idx: {} };
const FIT_CAMO = {
  green: [[0.30, 0.33, 0.20], [0.17, 0.20, 0.12], [0.40, 0.36, 0.25]], dry: [[0.46, 0.41, 0.29], [0.31, 0.28, 0.18], [0.56, 0.51, 0.39]], navy: [[0.22, 0.27, 0.34], [0.12, 0.15, 0.21], [0.33, 0.37, 0.43]],
};
const FIT_LIST = {
  soldier: { n: '士兵', m: 'm1', camo: 'green', head: 'helmet', gear: 'plate' }, soldier2: { n: '士兵', m: 'm2', camo: 'green', head: 'helmet', gear: 'web' },
  soldier3: { n: '士兵', m: 'm1', camo: 'green', head: 'cap', hat: [0.2, 0.23, 0.14], gear: '' }, soldier4: { n: '士兵', m: 'm1', shirt: [0.24, 0.26, 0.17], pants: [0.25, 0.27, 0.17], camoPants: 'green', head: '', gear: 'web' },
  soldierF: { n: '士兵', m: 'f1', camo: 'green', head: 'helmet', gear: 'plate' }, soldierF2: { n: '士兵', m: 'f2', camo: 'green', head: 'cap', hat: [0.2, 0.23, 0.14], gear: 'web' },
  guard: { n: '憲兵', m: 'm1', shirt: [0.24, 0.27, 0.2], pants: [0.19, 0.21, 0.15], head: 'helmet', hat: [0.62, 0.62, 0.58], gear: 'plate' },
  medic: { n: '醫護', m: 'f2', shirt: [0.42, 0.6, 0.58], pants: [0.4, 0.58, 0.56], head: '', gear: '' }, patient: { n: '病患', m: 'm2', shirt: [0.7, 0.74, 0.76], pants: [0.62, 0.66, 0.68], head: '', gear: '' },
  white: { n: '研究員', m: 'm1', shirt: [0.8, 0.8, 0.76], pants: [0.2, 0.22, 0.26], head: '', gear: '' }, whiteF: { n: '研究員', m: 'f1', shirt: [0.8, 0.8, 0.76], pants: [0.24, 0.24, 0.26], head: '', gear: '' },
  docker: { n: '碼頭工人', m: 'm1', shirt: [0.2, 0.27, 0.38], pants: [0.2, 0.22, 0.26], head: 'hard', hat: [0.85, 0.62, 0.1], gear: 'vis', vis: [0.95, 0.42, 0.06] }, docker2: { n: '碼頭工人', m: 'm2', shirt: [0.35, 0.3, 0.24], pants: [0.24, 0.27, 0.34], head: 'beanie', hat: [0.16, 0.2, 0.26], gear: 'vis', vis: [0.7, 0.85, 0.1] },
  sailor: { n: '水手', m: 'm2', shirt: [0.14, 0.18, 0.3], pants: [0.13, 0.16, 0.25], head: 'sailor', hat: [0.8, 0.8, 0.76], gear: '' }, crew: { n: '船員', m: 'm1', shirt: [0.76, 0.76, 0.73], pants: [0.12, 0.14, 0.2], head: 'cap', hat: [0.12, 0.14, 0.2], gear: 'life' },
  pass: { n: '乘客', m: 'f1', shirt: [0.5, 0.3, 0.28], pants: [0.24, 0.24, 0.3], head: '', gear: 'life' }, pass2: { n: '乘客', m: 'm2', shirt: [0.3, 0.38, 0.42], pants: [0.34, 0.3, 0.24], head: '', gear: 'life' },
  metro: { n: '站務員', m: 'm1', shirt: [0.16, 0.24, 0.4], pants: [0.1, 0.11, 0.16], head: 'cap', hat: [0.1, 0.14, 0.24], gear: '' }, track: { n: '軌道工', m: 'm2', shirt: [0.75, 0.36, 0.08], pants: [0.7, 0.34, 0.08], band: 1, head: 'hard', hat: [0.86, 0.86, 0.82], gear: '' },
  keeper: { n: '海生館館員', m: 'f2', shirt: [0.08, 0.42, 0.48], pants: [0.16, 0.18, 0.22], head: 'cap', hat: [0.06, 0.3, 0.36], gear: '' }, diver: { n: '潛水員', m: 'm1', shirt: [0.06, 0.07, 0.09], pants: [0.06, 0.07, 0.09], head: 'hood', hat: [0.05, 0.06, 0.07], gear: 'tank' },
  oil: { n: '煉油工', m: 'm1', shirt: [0.78, 0.33, 0.07], pants: [0.76, 0.32, 0.07], band: 1, head: 'hard', hat: [0.86, 0.86, 0.82], gear: '' }, oil2: { n: '煉油工', m: 'm2', shirt: [0.22, 0.29, 0.4], pants: [0.22, 0.29, 0.4], band: 1, head: 'hard', hat: [0.2, 0.36, 0.6], gear: '' },
  fire: { n: '消防員', m: 'm1', shirt: [0.42, 0.36, 0.22], pants: [0.4, 0.34, 0.2], band: 2, head: 'fire', hat: [0.62, 0.1, 0.07], gear: 'tank' },
  dam: { n: '水庫員工', m: 'm1', shirt: [0.3, 0.42, 0.52], pants: [0.26, 0.3, 0.36], head: 'hard', hat: [0.86, 0.86, 0.82], gear: 'vis', vis: [0.7, 0.85, 0.1] },
  parka: { n: '高山人員', m: 'm1', shirt: [0.62, 0.16, 0.12], pants: [0.14, 0.15, 0.18], head: 'beanie', hat: [0.2, 0.22, 0.26], gear: '' }, parkaF: { n: '高山人員', m: 'f1', shirt: [0.18, 0.34, 0.5], pants: [0.14, 0.15, 0.18], head: 'beanie', hat: [0.7, 0.68, 0.62], gear: '' },
  fisher: { n: '漁民', m: 'm1', shirt: [0.8, 0.62, 0.12], pants: [0.78, 0.6, 0.12], head: 'sou', hat: [0.8, 0.62, 0.12], gear: '' }, fisher2: { n: '漁民', m: 'm2', shirt: [0.2, 0.3, 0.3], pants: [0.16, 0.24, 0.2], head: 'beanie', hat: [0.42, 0.14, 0.1], gear: '' },
  drown: { n: '溺者', m: 'm2', shirt: [0.2, 0.28, 0.22], pants: [0.16, 0.22, 0.18], skin: 1, head: '', gear: 'life' },
  relic: { n: '古城的死者', m: 'm2', shirt: [0.42, 0.36, 0.25], pants: [0.36, 0.3, 0.2], skin: 2, head: 'circlet', hat: [0.42, 0.36, 0.2], gear: 'wrap' }, relic2: { n: '古城的守衛', m: 'm1', shirt: [0.33, 0.27, 0.19], pants: [0.3, 0.25, 0.17], skin: 2, head: 'bronze', hat: [0.3, 0.36, 0.25], gear: 'scale' },
  dune: { n: '沙蘭居民', m: 'm1', shirt: [0.6, 0.53, 0.4], pants: [0.46, 0.4, 0.3], skin: 3, head: 'scarf', hat: [0.7, 0.62, 0.48], gear: '' }, dune2: { n: '沙蘭居民', m: 'm2', shirt: [0.3, 0.36, 0.4], pants: [0.42, 0.37, 0.28], skin: 3, head: 'scarf', hat: [0.34, 0.2, 0.16], gear: '' },
  duneF: { n: '沙蘭居民', m: 'f1', shirt: [0.42, 0.22, 0.18], pants: [0.34, 0.27, 0.2], skin: 3, head: 'scarf', hat: [0.24, 0.36, 0.4], gear: '' },
  waterman: { n: '送水員', m: 'm2', shirt: [0.2, 0.36, 0.48], pants: [0.4, 0.36, 0.28], skin: 3, head: 'cap', hat: [0.16, 0.3, 0.42], gear: 'vis', vis: [0.3, 0.62, 0.8] }, railman: { n: '鐵路工', m: 'm1', shirt: [0.42, 0.34, 0.22], pants: [0.3, 0.26, 0.2], skin: 3, head: 'hard', hat: [0.84, 0.6, 0.14], gear: 'vis', vis: [0.92, 0.44, 0.08] },
  black: { n: '黑衣市民', m: 'f1', shirt: [0.1, 0.1, 0.11], pants: [0.09, 0.09, 0.1], head: '', gear: '' },
  conductor: { n: '列車長', m: 'm1', shirt: [0.1, 0.13, 0.22], pants: [0.08, 0.1, 0.16], skin: 3, head: 'cap', hat: [0.08, 0.1, 0.2], gear: '', boss: 1 },
  trav: { n: '乘客', m: 'm1', shirt: [0.24, 0.28, 0.34], pants: [0.3, 0.27, 0.22], skin: 3, head: '', gear: '' }, trav2: { n: '乘客', m: 'm2', shirt: [0.5, 0.46, 0.38], pants: [0.2, 0.2, 0.22], skin: 3, head: 'cap', hat: [0.3, 0.26, 0.2], gear: '' },
  travF: { n: '乘客', m: 'f2', shirt: [0.5, 0.34, 0.24], pants: [0.24, 0.22, 0.26], skin: 3, head: '', gear: '' }, travF2: { n: '乘客', m: 'f1', shirt: [0.28, 0.4, 0.38], pants: [0.36, 0.3, 0.24], skin: 3, head: 'scarf', hat: [0.6, 0.5, 0.36], gear: '' },
  police: { base: 6 }, worker: { base: 1 }, walker: { base: 2 }, office: { base: 0 }, suit: { base: 7 }, nurse: { base: 3 },
};
{
  const pl = c => ({ color: c, plain: true }), PALE = [0.5, 0.5, 0.46], BLUE = [0.42, 0.47, 0.5], HIDE = [0.3, 0.23, 0.16], DRY = [0.44, 0.36, 0.26];
  let n = 0;
  for (const k in FIT_LIST) {
    const F = FIT_LIST[k]; if (F.base != null) { FIT.idx[k] = ZK.common.skins[F.base]; continue; }
    const c = F.camo && FIT_CAMO[F.camo], sk = F.skin === 3 ? DRY : F.skin === 2 ? HIDE : F.skin ? BLUE : PALE, s = F.shirt || c[0], p = F.pants || c[0];
    FIT.idx[k] = SKINS.T.length;
    SKINS.T.push({ zkind: 'common', face: 'zombie', head: 'none', noVest: true, gore: true, vest: [0.3, 0.3, 0.3], gear: [0.2, 0.18, 0.15], hair: [0.1, 0.09, 0.08], boots: [0.05, 0.05, 0.045], skin: sk, glove: sk, hat: sk,
      name: '殭屍 (' + F.n + ')', shirt: pl(s), pants: pl(p), portrait: n % 2 ? 'face_b' : 'face_a', stainSeed: 17 * n + 5, lip: n % 2 ? 30.5 / 42 : 27.5 / 42, cast: F.m, wear: F, wearK: k });
    n++;
  }
}
// 章節的穿著清單 → 抽一件 (主機);小隊剛好照比重分,不會整群都一樣
function fitPick(i) {
  const W = zmChOf(game.zmCh).wear; if (!W) return pick(ZK.common.skins);
  if (FIT.key !== game.zmCh || !FIT.bag || !FIT.bag.length || i === 0) { FIT.key = game.zmCh; FIT.bag = shuffle(W.flatMap(([k, w]) => Array.from({ length: w }, () => k))); }
  if (i === 0 && zmChOf(game.zmCh).boss) return FIT.idx[zmChOf(game.zmCh).boss];   // 這一章的頭目 (列車長) 固定用第一隻
  return FIT.idx[FIT.bag.pop()] ?? pick(ZK.common.skins);
}

// ---- 帽子與裝備:每一種合併成一個帶頂點色的模型,所有人共用 ----
function fitMerge(list) {
  const P = [], N = [], C = [], c = new THREE.Color();
  for (const [g0, col, noise] of list) {
    const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i); P.push(x, y, z); N.push(n.getX(i), n.getY(i), n.getZ(i));
      let q = col; if (noise) { const v = Math.sin(x * 41 + y * 17) + Math.sin(z * 37 - y * 29) + Math.sin((x + z) * 53); q = noise[v > 0.7 ? 2 : v < -0.6 ? 1 : 0]; }
      const d = 0.84 + 0.16 * Math.sin(x * 83 + z * 61 + y * 47); c.setRGB(q[0] * d, q[1] * d, q[2] * d).convertSRGBToLinear(); C.push(c.r, c.g, c.b);
    }
  }
  const G = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['normal', N], ['color', C]]) G.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return G;
}
function fitHead(F) {
  const h = F.hat || [0.2, 0.22, 0.14], dk = h.map(v => v * 0.55), blk = [0.06, 0.06, 0.06], L = [], cam = F.camo && F.head === 'helmet' && !F.hat ? FIT_CAMO[F.camo] : null;
  const dome = (rx, ry, rz, y, cut, m = h, no = null, z0 = 0.012) => { const g = new THREE.SphereGeometry(1, 22, 12, 0, TAU, 0, cut); g.scale(rx, ry, rz); g.translate(0, y, z0); L.push([g, m, no]); };
  const ring = (rx, rz, y, t, m, z0 = 0.012) => { const g = new THREE.TorusGeometry(1, t / rx, 6, 26); g.rotateX(Math.PI / 2); g.scale(rx, 1.2 * rx, rz); g.translate(0, y, z0); L.push([g, m]); };
  const box = (w, hh, d, x, y, z, m, rx = 0) => { const g = new THREE.BoxGeometry(w, hh, d); g.rotateX(rx); g.translate(x, y, z); L.push([g, m]); };
  if (F.head === 'helmet') {
    dome(0.137, 0.158, 0.169, 0.135, 1.62, h, cam); ring(0.137, 0.169, 0.13, 0.007, dk); for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(1, 10, 8); g.scale(0.022, 0.05, 0.045); g.translate(s * 0.126, 0.1, 0.03); L.push([g, h, cam]); box(0.006, 0.17, 0.014, s * 0.098, 0.02, -0.02, blk, 0.3); }
    box(0.05, 0.035, 0.02, 0, 0.2, -0.148, blk, -0.3); box(0.18, 0.012, 0.02, 0, -0.062, -0.06, blk);
  } else if (F.head === 'hard') { dome(0.13, 0.15, 0.16, 0.15, 1.57); ring(0.137, 0.168, 0.148, 0.008, h); box(0.2, 0.012, 0.07, 0, 0.148, -0.18, h, 0.12); box(0.03, 0.02, 0.27, 0, 0.296, 0.012, h); }
  else if (F.head === 'cap') { dome(0.119, 0.115, 0.151, 0.175, 1.6); ring(0.12, 0.152, 0.172, 0.006, dk); box(0.16, 0.01, 0.095, 0, 0.17, -0.18, dk, 0.16); }
  else if (F.head === 'beanie') { dome(0.121, 0.135, 0.153, 0.16, 1.75); ring(0.122, 0.153, 0.15, 0.016, dk); }
  else if (F.head === 'scarf') { dome(0.126, 0.145, 0.16, 0.15, 1.72); for (let i = 0; i < 3; i++) ring(0.126 - i * 0.006, 0.158 - i * 0.008, 0.155 + i * 0.026, 0.015, i % 2 ? dk : h); box(0.21, 0.24, 0.02, 0, 0.03, 0.135, h, -0.12); box(0.06, 0.3, 0.016, 0.1, -0.06, 0.1, dk, 0.1); }
  else if (F.head === 'hood') { dome(0.119, 0.15, 0.15, 0.14, 1.95); }
  else if (F.head === 'sailor') { dome(0.118, 0.075, 0.148, 0.2, 1.57); ring(0.121, 0.151, 0.205, 0.022, h); ring(0.123, 0.153, 0.18, 0.005, [0.1, 0.13, 0.24]); }
  else if (F.head === 'circlet') { ring(0.12, 0.152, 0.16, 0.009, h); dome(0.119, 0.12, 0.151, 0.165, 1.5, [0.3, 0.25, 0.17]); for (const s of [-1, 1]) box(0.05, 0.24, 0.012, s * 0.1, 0.06, 0.08, [0.36, 0.3, 0.2], 0.1); }
  else if (F.head === 'bronze') { dome(0.134, 0.21, 0.163, 0.135, 1.6); ring(0.136, 0.166, 0.135, 0.008, dk); box(0.022, 0.12, 0.014, 0, 0.09, -0.152, h); for (const s of [-1, 1]) box(0.012, 0.15, 0.09, s * 0.125, 0.06, -0.03, h); }
  else if (F.head === 'fire' || F.head === 'sou') { dome(0.133, 0.16, 0.165, 0.15, 1.57); const g = new THREE.CylinderGeometry(0.135, 0.185, 0.03, 26, 1, true); g.scale(1, 1, 1.25); g.translate(0, 0.145, 0.03); L.push([g, h]); if (F.head === 'fire') { box(0.02, 0.03, 0.29, 0, 0.305, 0.012, h); box(0.07, 0.08, 0.012, 0, 0.225, -0.155, [0.75, 0.6, 0.2], -0.35); } }
  return L.length ? fitMerge(L) : null;
}
// 座標:脊椎骨 (地面上 0.92 m);臉朝 -z
function fitGear(F) {
  const L = [], g0 = [0.2, 0.22, 0.14], w = [0.27, 0.27, 0.18], blk = [0.07, 0.07, 0.07], cam = F.camo ? FIT_CAMO[F.camo] : null;
  const box = (a, b, d, x, y, z, m, rx = 0, rz = 0, no = null) => { const g = new THREE.BoxGeometry(a, b, d, no ? 5 : 1, no ? 5 : 1, 1); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y - 0.92, z); L.push([g, m, no]); };
  const shell = (rx, rz, y0, y1, a0, a1, m, no = null, z0 = -0.012, t = 1) => { const g = new THREE.CylinderGeometry(t, 1, y1 - y0, 20, 4, true, a0, a1 - a0); g.scale(rx, 1, rz); g.translate(0, (y0 + y1) / 2 - 0.92, z0); L.push([g, m, no]); };
  if (F.gear === 'wrap') {   // 裹屍布:斜纏在身上的布條、垂下來的布頭
    const c = [0.5, 0.44, 0.31], d = [0.36, 0.3, 0.2]; for (let i = 0; i < 6; i++) { const g = new THREE.TorusGeometry(1, 0.13, 4, 24); g.rotateX(Math.PI / 2); g.scale(0.192, 0.17, 0.172); g.rotateZ((i % 2 ? 1 : -1) * (0.24 + i * 0.03)); g.translate(0, 0.12 + i * 0.075, -0.012); L.push([g, i % 2 ? c : d]); } box(0.09, 0.52, 0.012, -0.1, 0.82, -0.15, c, 0.06, 0.1); box(0.07, 0.4, 0.012, 0.12, 0.86, 0.13, d, -0.08, -0.1); box(0.3, 0.05, 0.3, 0, 1.0, -0.01, [0.4, 0.33, 0.16]);
  } else if (F.gear === 'scale') {   // 青銅鱗甲
    const c = [0.3, 0.36, 0.25], d = [0.4, 0.33, 0.18]; for (let r = 0; r < 6; r++) for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const a = (i - 4 + (r % 2) * 0.5) * 0.3, x = Math.sin(a) * 0.194, z = -Math.cos(a) * 0.178 * s; if ((r * 5 + i * 3 + s) % 7 === 0) continue; const g = new THREE.BoxGeometry(0.052, 0.075, 0.01); g.rotateX(0.14 * s); g.rotateY(-a * s); g.translate(x, 0.12 + r * 0.056, z - 0.01); L.push([g, (r + i) % 3 ? c : d]); } for (const s of [-1, 1]) box(0.1, 0.03, 0.29, s * 0.12, 1.43, 0, d); shell(0.198, 0.18, 0.99, 1.05, 0, TAU, [0.28, 0.2, 0.12]);
  } else if (F.gear === 'plate') {
    shell(0.192, 0.172, 1.06, 1.3, 0, TAU, g0, cam); box(0.27, 0.3, 0.05, 0, 1.24, -0.168, g0, 0.06, 0, cam); box(0.28, 0.32, 0.055, 0, 1.25, 0.145, g0, 0, 0, cam);
    for (const x of [-0.1, 0, 0.1]) box(0.075, 0.12, 0.045, x, 1.12, -0.212, w); box(0.1, 0.07, 0.03, 0.07, 1.31, -0.2, blk); box(0.05, 0.13, 0.04, -0.16, 1.3, -0.16, blk); for (const s of [-1, 1]) box(0.055, 0.03, 0.27, s * 0.095, 1.425, 0, g0); box(0.24, 0.26, 0.1, 0, 1.24, 0.215, g0, 0, 0, cam);
  } else if (F.gear === 'web') {
    shell(0.187, 0.165, 1.0, 1.045, 0, TAU, w); for (const s of [-1, 1]) { box(0.035, 0.42, 0.012, s * 0.085, 1.24, -0.158, w, 0.04, s * 0.08); box(0.035, 0.42, 0.012, s * 0.075, 1.24, 0.13, w, 0, -s * 0.12); box(0.09, 0.12, 0.06, s * 0.13, 1.01, -0.165, g0); box(0.08, 0.13, 0.07, s * 0.14, 0.99, 0.13, g0); } box(0.05, 0.035, 0.02, 0, 1.022, -0.18, blk);
  } else if (F.gear === 'vis') {
    const v = F.vis, r = [0.82, 0.84, 0.82]; shell(0.196, 0.178, 1.0, 1.4, 0.55, TAU * 0.5 - 0.12, v, null, -0.01, 0.94); shell(0.196, 0.178, 1.0, 1.4, TAU * 0.5 + 0.12, TAU - 0.55, v, null, -0.01, 0.94); shell(0.196, 0.178, 1.0, 1.4, -0.56, 0.56, v, null, -0.01, 0.94);
    for (const y of [1.09, 1.22]) { shell(0.2, 0.182, y, y + 0.045, 0.02, TAU * 0.5 - 0.13, r, null, -0.01, 0.995); shell(0.2, 0.182, y, y + 0.045, TAU * 0.5 + 0.13, TAU - 0.02, r, null, -0.01, 0.995); } for (const s of [-1, 1]) box(0.07, 0.02, 0.3, s * 0.1, 1.425, 0, v);
  } else if (F.gear === 'life') {
    const v = [0.92, 0.36, 0.05], b = [0.1, 0.1, 0.12]; for (const s of [-1, 1]) { box(0.13, 0.36, 0.075, s * 0.085, 1.24, -0.172, v, 0.04); box(0.06, 0.05, 0.28, s * 0.1, 1.43, 0, v); } box(0.29, 0.36, 0.06, 0, 1.24, 0.15, v); for (const y of [1.12, 1.3]) shell(0.2, 0.2, y, y + 0.03, 0, TAU, b); box(0.07, 0.035, 0.02, 0, 1.135, -0.218, [0.7, 0.7, 0.68]); for (const s of [-1, 1]) box(0.1, 0.03, 0.012, s * 0.085, 1.385, -0.212, [0.82, 0.84, 0.82]);
  } else if (F.gear === 'tank') {
    const y = F.band ? [0.8, 0.72, 0.16] : [0.78, 0.66, 0.1], c = new THREE.CylinderGeometry(0.075, 0.075, 0.42, 16); c.translate(0, 0.32, 0.235); L.push([c, y]); const d = new THREE.SphereGeometry(0.075, 14, 8); d.translate(0, 0.53, 0.235); L.push([d, y]); const v = new THREE.CylinderGeometry(0.022, 0.022, 0.08, 10); v.translate(0, 0.62, 0.235); L.push([v, [0.6, 0.6, 0.58]]);
    box(0.24, 0.36, 0.03, 0, 1.24, 0.14, blk); for (const s of [-1, 1]) { box(0.04, 0.38, 0.014, s * 0.1, 1.25, -0.16, blk, 0.04); box(0.04, 0.02, 0.29, s * 0.1, 1.43, 0, blk); } shell(0.19, 0.17, 1.03, 1.07, 0, TAU, blk);
  }
  return L.length ? fitMerge(L) : null;
}
function fitAttach(root, sk) {
  const F = sk.wear, k = sk.wearK; if (!F) return;
  if (!FIT.mat) FIT.mat = std({ color: 0xffffff, vertexColors: true, roughness: 0.82, metalness: 0.04, side: THREE.DoubleSide });
  const G = FIT.geo[k] || (FIT.geo[k] = { h: F.head ? fitHead(F) : null, g: F.gear ? fitGear(F) : null }), u = root.userData;
  if (G.h) { const o = new THREE.Mesh(G.h, FIT.mat); o.receiveShadow = true; if (F.m[0] === 'f') { o.scale.set(1.04, 0.97, 1.03); o.position.y = -0.028; } u.head.add(o); }
  if (G.g) { const o = new THREE.Mesh(G.g, FIT.mat); o.receiveShadow = true; o.castShadow = true; u.spine.add(o); }
}
