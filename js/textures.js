'use strict';
// ======================================================================
//  程序化材質 (可無縫拼接的雜訊 + 法線貼圖 + 粗糙度貼圖)
// ======================================================================
const TEX = {};
const LATT = new Float32Array(256 * 256);
for (let i = 0; i < LATT.length; i++) LATT[i] = Math.random();

// 週期性 value noise (Px、Py 必須是 2 的次方,且 ≤ 256)
function vn(x, y, Px, Py, o) {
  const xi = x | 0, yi = y | 0, xf = x - xi, yf = y - yi, mx = Px - 1, my = Py - 1;
  const x0 = ((xi & mx) + o) & 255, x1 = (((xi + 1) & mx) + o) & 255;
  const y0 = (((yi & my) + o * 3) & 255) << 8, y1 = ((((yi + 1) & my) + o * 3) & 255) << 8;
  const a = LATT[y0 + x0], b = LATT[y0 + x1], c = LATT[y1 + x0], d = LATT[y1 + x1];
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// u,v ∈ [0,1);P = 基礎頻率;Py 可設定不同的垂直頻率 (拉長的紋理)
function fbm(u, v, P, oct, seed, Py) {
  Py = Py || P;
  let s = 0, a = 1, n = 0, f = 1;
  for (let i = 0; i < oct; i++) { s += a * vn(u * P * f, v * Py * f, P * f, Py * f, (seed * 53 + i * 29) & 255); n += a; a *= 0.5; f *= 2; }
  return s / n;
}
function texBuf(S) { return { S, col: new Float32Array(S * S * 3), h: new Float32Array(S * S), r: new Float32Array(S * S).fill(0.9) }; }
function canvasTex(c, opt = {}) {
  const t = new THREE.CanvasTexture(c);
  if (opt.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = MAX_ANISO;
  if (opt.srgb) t.encoding = THREE.sRGBEncoding;
  return t;
}
function bake(tb, nStr, opt = {}) {
  const S = tb.S, out = {};
  const c = makeCanvas(S, S), g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data;
  for (let i = 0, j = 0; i < S * S; i++, j += 4) { d[j] = tb.col[i * 3] * 255; d[j + 1] = tb.col[i * 3 + 1] * 255; d[j + 2] = tb.col[i * 3 + 2] * 255; d[j + 3] = 255; }
  g.putImageData(img, 0, 0);
  out.map = canvasTex(c, { srgb: true, repeat: opt.repeat });
  out.canvas = c;
  if (nStr) {
    const cn = makeCanvas(S, S), gn = cn.getContext('2d'), im = gn.createImageData(S, S), dn = im.data, h = tb.h;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const l = h[y * S + ((x - 1 + S) % S)], r = h[y * S + ((x + 1) % S)];
      const u = h[((y - 1 + S) % S) * S + x], w = h[((y + 1) % S) * S + x];
      let nx = -(r - l) * nStr, ny = (w - u) * nStr, nz = 1; const L = Math.hypot(nx, ny, nz);
      const j = (y * S + x) * 4; dn[j] = (nx / L * 0.5 + 0.5) * 255; dn[j + 1] = (ny / L * 0.5 + 0.5) * 255; dn[j + 2] = (nz / L * 0.5 + 0.5) * 255; dn[j + 3] = 255;
    }
    gn.putImageData(im, 0, 0);
    out.normalMap = canvasTex(cn, { repeat: opt.repeat });
  }
  const cr = makeCanvas(S, S), gr = cr.getContext('2d'), ir = gr.createImageData(S, S), dr = ir.data;
  for (let i = 0, j = 0; i < S * S; i++, j += 4) { const v = tb.r[i] * 255; dr[j] = dr[j + 1] = dr[j + 2] = v; dr[j + 3] = 255; }
  gr.putImageData(ir, 0, 0);
  out.roughnessMap = canvasTex(cr, { repeat: opt.repeat });
  return out;
}
function put(tb, i, r, g, b) { tb.col[i * 3] = r; tb.col[i * 3 + 1] = g; tb.col[i * 3 + 2] = b; }

// ---------- 沙岩磚牆 (3m × 3m) ----------
function genWall(S, base, plasterAmt, seed) {
  const tb = texBuf(S), rows = 8, rh = S / rows, rowB = [], rowT = [];
  for (let k = 0; k < rows; k++) {
    const ws = []; let acc = 0;
    while (acc < S) { const w = rand(S * 0.16, S * 0.34); ws.push(w); acc += w; }
    const sc = S / acc; let p = Math.random() * S; const b = [];
    for (const w of ws) { b.push(p % S); p += w * sc; }
    b.sort((a, c) => a - c); rowB.push(b); rowT.push(b.map(() => rand(0.85, 1.13)));
  }
  for (let y = 0; y < S; y++) {
    const k = Math.floor(y / rh), yy = y - k * rh, dyb = Math.min(yy, rh - yy), B = rowB[k], v = y / S;
    for (let x = 0; x < S; x++) {
      let bi = B.length - 1; for (let q = 0; q < B.length; q++) { if (B[q] <= x) bi = q; else break; }
      let dl = x - B[bi]; if (dl < 0) dl += S; let dr = B[(bi + 1) % B.length] - x; if (dr <= 0) dr += S;
      const u = x / S, i = y * S + x;
      const jit = (fbm(u, v, 16, 2, seed) - 0.5) * 6;
      const de = Math.min(dl, dr, dyb) + jit;
      const block = sst(1.0, 3.6, de);
      const surf = fbm(u, v, 32, 3, seed + 1), large = fbm(u, v, 4, 3, seed + 2);
      const pits = sst(0.64, 0.74, fbm(u, v, 16, 3, seed + 3));
      const streak = fbm(u, v, 32, 2, seed + 4, 2);
      const plaster = plasterAmt > 0 ? sst(1 - plasterAmt - 0.12, 1 - plasterAmt + 0.12, fbm(u, v, 4, 3, seed + 5)) * 0.85 : 0;
      const tint = rowT[k][bi];
      let f = tint * (0.8 + 0.4 * surf) * (0.88 + 0.24 * large) - pits * 0.22;
      const mort = 0.72 * (0.9 + 0.2 * surf);
      f = f * block + mort * (1 - block);
      const pl = 0.94 + 0.08 * large + (surf - 0.5) * 0.1;
      f = f * (1 - plaster) + pl * plaster;
      f *= 1 - Math.max(0, streak - 0.5) * 0.3;
      const grey = (1 - block) * (1 - plaster) * 0.08;
      put(tb, i, base[0] * f + grey, base[1] * f + grey * 0.9, base[2] * f + grey * 0.7);
      let h = block * (0.72 + surf * 0.22 - pits * 0.4) + (1 - block) * 0.2;
      tb.h[i] = h * (1 - plaster) + (0.86 + surf * 0.06) * plaster;
      tb.r[i] = 0.93 - block * 0.05;
    }
  }
  return bake(tb, 5);
}
// ---------- 沙地 (4m × 4m) ----------
function genGround(S) {
  const tb = texBuf(S), ph = new Float32Array(S * S), pc = new Float32Array(S * S).fill(1);
  for (let k = 0; k < 320; k++) {
    const cx = Math.random() * S, cy = Math.random() * S, r = rand(1.2, k < 40 ? 6 : 3.5), shade = rand(0.55, 1.25);
    for (let dy = -Math.ceil(r) - 1; dy <= Math.ceil(r) + 1; dy++) for (let dx = -Math.ceil(r) - 1; dx <= Math.ceil(r) + 1; dx++) {
      const d = Math.hypot(dx, dy) / r; if (d > 1.25) continue;
      const x = ((Math.floor(cx) + dx) % S + S) % S, y = ((Math.floor(cy) + dy) % S + S) % S, i = y * S + x;
      if (d < 1) { const dome = Math.sqrt(1 - d * d) * r / 5; if (dome > ph[i]) { ph[i] = dome; pc[i] = shade * (0.85 + 0.15 * (1 - d)); } }
      else pc[i] = Math.min(pc[i], 0.85);
    }
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = y * S + x;
    const large = fbm(u, v, 4, 4, 11), med = fbm(u, v, 16, 3, 12), fine = fbm(u, v, 64, 2, 13);
    const rip = Math.sin((v * 9 + u * 2 + (fbm(u, v, 8, 3, 14) - 0.5) * 2.2) * TAU) * 0.5 + 0.5;
    const patch = sst(0.6, 0.72, fbm(u, v, 4, 3, 15));
    let f = (0.86 + 0.26 * large) * (0.92 + (med - 0.5) * 0.3) * (0.95 + (fine - 0.5) * 0.25) * (1 + (Math.random() - 0.5) * 0.07);
    f *= 1 - patch * 0.12; f *= pc[i];
    const warm = (large - 0.5) * 0.06;
    put(tb, i, 0.77 * f + warm, 0.63 * f, 0.44 * f - warm);
    tb.h[i] = rip * 0.18 + med * 0.25 + fine * 0.12 + ph[i];
    tb.r[i] = ph[i] > 0.02 ? 0.8 : 0.96;
  }
  return bake(tb, 3.5);
}
// ---------- 混凝土 (3m) ----------
function genConcrete(S) {
  const tb = texBuf(S), ties = [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = y * S + x;
    const large = fbm(u, v, 4, 4, 21), med = fbm(u, v, 16, 3, 22), fine = fbm(u, v, 64, 2, 23);
    const streak = fbm(u, v, 32, 2, 24, 2), ridge = 1 - Math.abs(fbm(u, v, 8, 4, 25) * 2 - 1);
    const crack = sst(0.972, 0.992, ridge) * 0.6;
    const seam = (x < 2 || x > S - 3 || y < 2 || y > S - 3) ? 1 : 0;
    let tie = 0; for (const [tx, ty] of ties) { const d = Math.hypot(u - tx, v - ty) * S; if (d < 5) tie = Math.max(tie, 1 - d / 5); }
    const pore = Math.random() < 0.012 ? 1 : 0;
    let f = (0.84 + 0.28 * large) * (0.93 + (med - 0.5) * 0.25) * (0.96 + (fine - 0.5) * 0.18);
    f *= 1 - Math.max(0, streak - 0.5) * 0.45; f *= 1 - crack * 0.45 - seam * 0.35 - tie * 0.6 - pore * 0.3;
    put(tb, i, 0.66 * f, 0.63 * f, 0.58 * f);
    tb.h[i] = 0.6 + med * 0.15 + fine * 0.1 - crack * 0.3 - seam * 0.4 - tie * 0.5 - pore * 0.2;
    tb.r[i] = 0.88;
  }
  return bake(tb, 4);
}
// ---------- 木紋共用 ----------
function woodColor(across, along, seed, tint, horiz, u, v) {
  const g1 = fbm(u, v, 4, 3, seed);
  const ring = across * 22 + g1 * 5 + seed * 1.7;
  const gr = 0.5 + 0.5 * Math.sin(ring * TAU);
  const streak = horiz ? fbm(u, v, 2, 2, seed + 40, 64) : fbm(u, v, 64, 2, seed + 40, 2);
  const dark = gr * gr * 0.6 + streak * 0.4;
  return { f: tint * (1.06 - dark * 0.5), gr };
}
// ---------- 木箱 ----------
function genCrate(S) {
  const tb = texBuf(S), fw = Math.round(S * 0.09), bw = Math.round(S * 0.09), nPl = 5, plH = (S - 2 * fw) / nPl;
  const tints = Array.from({ length: 12 }, () => rand(0.82, 1.15));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = y * S + x;
    let board, across, edge, raised, horiz;
    const inV = x < fw || x >= S - fw, inH = !inV && (y < fw || y >= S - fw);
    if (inV) { board = x < fw ? 0 : 1; across = (x < fw ? x : x - (S - fw)); edge = Math.min(across, fw - across, y < 2 ? y : 99, S - 1 - y); raised = 1; horiz = false; }
    else if (inH) { board = y < fw ? 2 : 3; across = (y < fw ? y : y - (S - fw)); edge = Math.min(across, fw - across, x - fw, S - fw - x); raised = 1; horiz = true; }
    else {
      const dl = Math.abs(x + y - S) / Math.SQRT2;
      if (dl < bw / 2) { board = 4; across = dl; edge = bw / 2 - dl; raised = 0.92; horiz = true; }
      else { const k = Math.min(nPl - 1, Math.floor((y - fw) / plH)); board = 5 + k; across = (y - fw) - k * plH; edge = Math.min(across, plH - across); raised = 0.68; horiz = true; }
    }
    const w = woodColor(across / S, 0, board + 20, tints[board % 12], horiz, u, v);
    const ed = sst(0, 4, edge);
    let f = w.f * (0.55 + 0.45 * ed) * (0.82 + 0.3 * fbm(u, v, 4, 3, 77));
    if (edge < 1.2) f *= 0.4;
    put(tb, i, 0.64 * f, 0.45 * f, 0.26 * f);
    tb.h[i] = edge < 1.2 ? 0.05 : raised * 0.9 + w.gr * 0.05 - (1 - ed) * 0.25;
    tb.r[i] = 0.78;
  }
  // 釘子
  const nails = [];
  for (const a of [fw / 2, S - fw / 2]) for (const b of [fw * 0.5, S * 0.33, S * 0.67, S - fw * 0.5]) { nails.push([a, b]); nails.push([b, a]); }
  for (const [nx, ny] of nails) for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
    const d = Math.hypot(dx, dy); if (d > 4.5) continue;
    const x = Math.round(nx + dx), y = Math.round(ny + dy); if (x < 0 || y < 0 || x >= S || y >= S) continue;
    const i = y * S + x, l = 0.22 + 0.25 * (1 - d / 4.5) * (dx < 0 && dy < 0 ? 1.5 : 1);
    put(tb, i, l, l * 0.95, l * 0.9); tb.h[i] = 1.05 - d * 0.02; tb.r[i] = 0.45;
  }
  // 噴漆字樣 (有磨損)
  const tc = makeCanvas(S, S), tg = tc.getContext('2d');
  tg.fillStyle = '#000'; tg.font = `bold ${Math.round(S * 0.075)}px Arial`; tg.textAlign = 'center';
  tg.fillText('THIS SIDE UP', S / 2, S * 0.3); tg.font = `bold ${Math.round(S * 0.06)}px Arial`; tg.fillText('FRAGILE  ▲', S / 2, S * 0.78);
  const td = tg.getImageData(0, 0, S, S).data;
  for (let i = 0; i < S * S; i++) {
    const a = td[i * 4 + 3] / 255; if (a < 0.1) continue;
    const u = (i % S) / S, v = Math.floor(i / S) / S, wear = sst(0.35, 0.55, fbm(u, v, 16, 3, 88));
    const k = 1 - a * 0.7 * wear; tb.col[i * 3] *= k; tb.col[i * 3 + 1] *= k; tb.col[i * 3 + 2] *= k;
  }
  return bake(tb, 4, { repeat: false });
}
// ---------- 木板 / 油漆木門 ----------
function genPlanks(S, opt) {
  const tb = texBuf(S), n = opt.n || 5, pw = S / n, tints = Array.from({ length: n + 2 }, () => rand(0.85, 1.12));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = y * S + x;
    let k = Math.floor(x / pw), across = x - k * pw, edge = Math.min(across, pw - across), raised = 0.8, horiz = false, board = k;
    if (opt.brace) {
      for (const [a, b] of [[0.1, 0.2], [0.8, 0.9]]) if (v >= a && v < b) { board = n + (a < 0.5 ? 0 : 1); across = y - a * S; edge = Math.min(across, (b - a) * S - across); raised = 1; horiz = true; }
    }
    const w = woodColor(across / S, 0, board + 5, tints[board], horiz, u, v);
    const ed = sst(0, 3, edge);
    let f = w.f * (0.6 + 0.4 * ed) * (0.85 + 0.25 * fbm(u, v, 4, 3, 9));
    if (edge < 1) f *= 0.35;
    let r = 0.62 * f, g = 0.44 * f, b = 0.27 * f, h = edge < 1 ? 0.05 : raised * 0.85 + w.gr * 0.05 - (1 - ed) * 0.2, ro = 0.8;
    if (opt.paint) {
      const chip = sst(0.56, 0.62, fbm(u, v, 8, 4, 31) + (1 - ed) * 0.08), fade = 0.8 + 0.3 * fbm(u, v, 4, 3, 32);
      const P = opt.paint;
      r = r * chip + P[0] * fade * (1 - chip); g = g * chip + P[1] * fade * (1 - chip); b = b * chip + P[2] * fade * (1 - chip);
      h += (1 - chip) * 0.06; ro = 0.7 + chip * 0.15;
    }
    put(tb, i, r, g, b); tb.h[i] = h; tb.r[i] = ro;
  }
  return bake(tb, 3);
}
// ---------- 油桶 ----------
function genBarrel(S, paint, seed) {
  const tb = texBuf(S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = y * S + x;
    const large = fbm(u, v, 4, 3, seed), rust = sst(0.55, 0.66, fbm(u, v, 8, 4, seed + 1) + v * 0.14);
    const scratch = fbm(u, v, 64, 2, seed + 2, 4) > 0.74 ? 1 : 0;
    const rf = 0.7 + 0.6 * fbm(u, v, 32, 3, seed + 3);
    const band = Math.min(Math.abs(v - 0.33), Math.abs(v - 0.67)) < 0.012 ? 0.72 : 1;
    const rim = (v < 0.03 || v > 0.97) ? 0.7 : 1;
    let pr = paint[0] * (0.85 + 0.25 * large), pg = paint[1] * (0.85 + 0.25 * large), pb = paint[2] * (0.85 + 0.25 * large);
    if (scratch) { pr = pg = pb = 0.5; }
    const k = band * rim;
    put(tb, i, (pr * (1 - rust) + 0.38 * rf * rust) * k, (pg * (1 - rust) + 0.2 * rf * rust) * k, (pb * (1 - rust) + 0.1 * rf * rust) * k);
    tb.h[i] = 0.6 - rust * 0.15 * rf - scratch * 0.05; tb.r[i] = 0.45 + rust * 0.5;
  }
  return bake(tb, 2.5);
}
// ---------- 麻布 (沙包) ----------
function genBurlap(S) {
  const tb = texBuf(S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = y * S + x;
    const w = (Math.sin(x * Math.PI / 2) * 0.5 + 0.5) * 0.6 + (Math.sin(y * Math.PI / 2) * 0.5 + 0.5) * 0.4;
    const f = (0.72 + 0.28 * w) * (0.82 + 0.32 * fbm(u, v, 8, 4, 41));
    put(tb, i, 0.62 * f, 0.52 * f, 0.35 * f); tb.h[i] = w * 0.5 + fbm(u, v, 16, 3, 42) * 0.4; tb.r[i] = 0.97;
  }
  return bake(tb, 3);
}
// ---------- 迷彩布料 ----------
function genCamo(S, pal, seed) {
  const tb = texBuf(S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = y * S + x;
    let c = pal[0];
    if (fbm(u, v, 4, 4, seed) > 0.56) c = pal[1];
    if (fbm(u, v, 8, 3, seed + 1) > 0.6) c = pal[2];
    if (fbm(u, v, 4, 4, seed + 2) < 0.37) c = pal[3];
    const weave = ((x + y) % 2 ? 0.93 : 1) * (0.92 + 0.12 * fbm(u, v, 64, 2, seed + 3));
    put(tb, i, c[0] * weave, c[1] * weave, c[2] * weave);
  }
  return bake(tb, 0).map;
}
// ---------- 槍托木材 ----------
function genGunWood(S) {
  const tb = texBuf(S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = y * S + x;
    const w = woodColor(v, 0, 3, 1, true, u, v);
    const f = w.f * (0.9 + 0.15 * fbm(u, v, 8, 3, 5));
    put(tb, i, 0.36 * f, 0.17 * f, 0.075 * f);
  }
  return bake(tb, 0).map;
}
// ---------- 臉部 ----------
function genFace(team) {
  const S = 128, c = makeCanvas(S, S), g = c.getContext('2d');
  if (team === 'CT') {
    const gr = g.createLinearGradient(0, 0, S, 0);
    gr.addColorStop(0, '#9c6e52'); gr.addColorStop(0.25, '#c99a7a'); gr.addColorStop(0.75, '#c99a7a'); gr.addColorStop(1, '#9c6e52');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(60,40,30,.25)'; g.fillRect(0, 84, S, 44);
    g.fillStyle = '#3a2618'; g.fillRect(26, 40, 30, 6); g.fillRect(72, 40, 30, 6);
    for (const ex of [41, 87]) { g.fillStyle = '#f2ece4'; g.beginPath(); g.ellipse(ex, 54, 10, 5, 0, 0, TAU); g.fill(); g.fillStyle = '#3d2a1c'; g.beginPath(); g.arc(ex, 54, 4, 0, TAU); g.fill(); }
    const ng = g.createLinearGradient(56, 0, 72, 0); ng.addColorStop(0, 'rgba(90,60,45,.5)'); ng.addColorStop(1, 'rgba(90,60,45,0)');
    g.fillStyle = ng; g.fillRect(56, 56, 14, 26);
    g.fillStyle = 'rgba(80,50,40,.45)'; g.fillRect(56, 80, 18, 5);
    g.fillStyle = '#7a3f34'; g.fillRect(48, 98, 32, 5);
  } else {
    g.fillStyle = '#1b1b1b'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '70,70,70'},.35)`; g.fillRect(Math.random() * S, Math.random() * S, 1, 2); }
    for (let x = 0; x < S; x += 4) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, 0, 1, S); }
    g.fillStyle = '#b07e5e'; g.beginPath(); g.roundRect ? g.roundRect(18, 38, 92, 28, 12) : g.rect(18, 38, 92, 28); g.fill();
    for (const ex of [42, 86]) { g.fillStyle = '#efe8df'; g.beginPath(); g.ellipse(ex, 52, 10, 5, 0, 0, TAU); g.fill(); g.fillStyle = '#2c1d12'; g.beginPath(); g.arc(ex, 52, 4, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(40,20,10,.5)'; g.fillRect(18, 38, 92, 4);
  }
  return canvasTex(c, { srgb: true, repeat: false });
}
// ---------- 2D 小材質 ----------
function radialTex(S, stops) {
  const c = makeCanvas(S, S), g = c.getContext('2d'), gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return c;
}
function genHole(wood) {
  const S = 128, c = radialTex(S, wood
    ? [[0, 'rgba(8,4,2,1)'], [0.14, 'rgba(20,10,4,1)'], [0.24, 'rgba(60,35,15,.85)'], [0.4, 'rgba(150,110,70,.35)'], [1, 'rgba(0,0,0,0)']]
    : [[0, 'rgba(0,0,0,1)'], [0.17, 'rgba(10,8,6,1)'], [0.26, 'rgba(40,35,30,.95)'], [0.36, 'rgba(90,80,66,.7)'], [0.52, 'rgba(225,210,185,.38)'], [1, 'rgba(0,0,0,0)']]);
  const g = c.getContext('2d');
  g.strokeStyle = wood ? 'rgba(170,125,80,.7)' : 'rgba(25,20,15,.65)'; g.lineWidth = wood ? 2.5 : 1.3;
  for (let k = 0; k < (wood ? 7 : 9); k++) {
    const a = Math.random() * TAU, r0 = S * 0.12, r1 = S * rand(0.26, 0.44);
    g.beginPath(); g.moveTo(S / 2 + Math.cos(a) * r0, S / 2 + Math.sin(a) * r0);
    const am = a + rand(-0.25, 0.25); g.lineTo(S / 2 + Math.cos(am) * (r0 + r1) / 2, S / 2 + Math.sin(am) * (r0 + r1) / 2); g.lineTo(S / 2 + Math.cos(a) * r1, S / 2 + Math.sin(a) * r1); g.stroke();
  }
  return canvasTex(c, { srgb: true, repeat: false });
}
function genBlood() {
  const S = 128, c = makeCanvas(S, S), g = c.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const r = rand(3, i < 6 ? 22 : 9), a = Math.random() * TAU, d = i < 6 ? rand(0, 14) : rand(15, 55);
    g.fillStyle = `rgba(${rand(80, 120) | 0},${rand(0, 8) | 0},${rand(0, 6) | 0},${rand(0.7, 0.95)})`;
    g.beginPath(); g.arc(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, r, 0, TAU); g.fill();
  }
  for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(95,4,2,.8)'; const x = S / 2 + rand(-20, 20); g.fillRect(x, S / 2, rand(2, 4), rand(20, 50)); }
  return canvasTex(c, { srgb: true, repeat: false });
}
function genSmoke() {
  const S = 128, c = makeCanvas(S, S), g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x / S - 0.5, dy = y / S - 0.5, r = Math.hypot(dx, dy) * 2;
    const n = fbm(x / S, y / S, 4, 4, 61);
    const a = (1 - sst(0.25, 1, r + (n - 0.5) * 0.5)) * (0.45 + 0.75 * n);
    const j = (y * S + x) * 4; const l = 200 + 55 * n; d[j] = d[j + 1] = d[j + 2] = l; d[j + 3] = clamp(a, 0, 1) * 255;
  }
  g.putImageData(img, 0, 0);
  return canvasTex(c, { repeat: false });
}
function genFlash() {
  const S = 128, c = makeCanvas(S, S), g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  const n = 5 + (Math.random() * 3 | 0);
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + rand(-0.2, 0.2), L = S * rand(0.32, 0.5), w = rand(5, 9);
    const gr = g.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L);
    gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.4, 'rgba(255,170,60,.85)'); gr.addColorStop(1, 'rgba(255,90,0,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(Math.cos(a + 1.57) * w, Math.sin(a + 1.57) * w); g.lineTo(Math.cos(a) * L, Math.sin(a) * L); g.lineTo(Math.cos(a - 1.57) * w, Math.sin(a - 1.57) * w); g.fill();
  }
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, S * 0.3);
  gr.addColorStop(0, 'rgba(255,255,235,1)'); gr.addColorStop(0.35, 'rgba(255,200,100,.9)'); gr.addColorStop(1, 'rgba(255,120,20,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, S * 0.3, 0, TAU); g.fill();
  return canvasTex(c, { repeat: false });
}
function genFlashSide() {
  const W = 128, H = 48, c = makeCanvas(W, H), g = c.getContext('2d');
  for (let k = 0; k < 4; k++) {
    const gr = g.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, 'rgba(255,245,210,1)'); gr.addColorStop(0.35, 'rgba(255,180,70,.8)'); gr.addColorStop(1, 'rgba(255,90,0,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, H / 2 - rand(6, 10)); g.quadraticCurveTo(W * 0.4, H / 2 + rand(-16, 16), W * rand(0.7, 1), H / 2 + rand(-6, 6)); g.quadraticCurveTo(W * 0.4, H / 2 + rand(-16, 16), 0, H / 2 + rand(6, 10)); g.fill();
  }
  return canvasTex(c, { repeat: false });
}
function genCloth() {
  const S = 256, c = makeCanvas(S, S), g = c.getContext('2d');
  for (let x = 0; x < S; x += 32) { g.fillStyle = (x / 32) % 2 ? '#d9cdb2' : '#8e3a2c'; g.fillRect(x, 0, 32, S); }
  const img = g.getImageData(0, 0, S, S), d = img.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const j = (y * S + x) * 4, f = (0.75 + 0.35 * fbm(x / S, y / S, 8, 4, 71)) * (0.92 + 0.08 * Math.sin(x * 0.4));
    d[j] *= f; d[j + 1] *= f; d[j + 2] *= f;
  }
  g.putImageData(img, 0, 0);
  return canvasTex(c, { srgb: true });
}
function genScorch() {
  const S = 256, c = makeCanvas(S, S), g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const r = Math.hypot(x / S - 0.5, y / S - 0.5) * 2, n = fbm(x / S, y / S, 8, 4, 81);
    const a = (1 - sst(0.2, 1, r + (n - 0.5) * 0.6)) * 0.9, j = (y * S + x) * 4;
    d[j] = 15; d[j + 1] = 12; d[j + 2] = 10; d[j + 3] = a * 255;
  }
  g.putImageData(img, 0, 0);
  return canvasTex(c, { srgb: true, repeat: false });
}

// 依序生成 (分段執行讓畫面有機會更新)
const TEX_JOBS = [
  ['wall', () => genWall(512, [0.82, 0.68, 0.49], 0.22, 1)],
  ['wall2', () => genWall(512, [0.74, 0.6, 0.42], 0.38, 7)],
  ['ground', () => genGround(512)],
  ['concrete', () => genConcrete(512)],
  ['crate', () => genCrate(512)],
  ['door', () => genPlanks(256, { n: 4, brace: true, paint: [0.2, 0.4, 0.43] })],
  ['wood', () => genPlanks(256, { n: 5 })],
  ['barrelR', () => genBarrel(256, [0.5, 0.11, 0.08], 3)],
  ['barrelB', () => genBarrel(256, [0.12, 0.25, 0.45], 5)],
  ['burlap', () => genBurlap(256)],
  ['misc', () => {
    TEX.gunWood = genGunWood(256);
    TEX.hole = genHole(false); TEX.holeWood = genHole(true); TEX.blood = genBlood();
    TEX.smoke = genSmoke(); TEX.flash = genFlash(); TEX.flashSide = genFlashSide();
    TEX.spark = canvasTex(radialTex(32, [[0, 'rgba(255,255,240,1)'], [0.3, 'rgba(255,210,120,.9)'], [1, 'rgba(255,140,30,0)']]), { repeat: false });
    TEX.chunk = canvasTex(radialTex(16, [[0, 'rgba(255,255,255,1)'], [0.6, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]), { repeat: false });
    TEX.cloth = genCloth(); TEX.scorch = genScorch();
    return null;
  }],
];

// ======================================================================
//  角色貼圖集 (每個角色外觀一張 1024×1024:衣服、褲子、戰術背心、頭部、皮膚、靴子…)
//  有照片材質時:制服與背心使用 Codex 生成的布料照片,臉部使用真人臉部照片
// ======================================================================
const ATL_S = 1024;
const ATL = { shirt: [0, 0, 512, 512], pants: [512, 0, 512, 512], vest: [0, 512, 256, 256], head: [256, 512, 256, 256], skin: [512, 512, 256, 256], boots: [768, 512, 256, 256], gear: [0, 768, 256, 256], hat: [256, 768, 256, 256], glove: [512, 768, 256, 256], dark: [768, 768, 256, 256] };
// 臉部照片校準:py = c - ky·cosθ、px = 0.5 + kx·sin(a)·sinθ (θ 由頭頂起算、a 由正面起算)
const FACE_CAL = { face_a: { c: 0.52, ky: 0.52, kx: 0.36 }, face_b: { c: 0.49, ky: 0.49, kx: 0.36 } };
const FACEINFO = {};
function faceInfo(k) {
  if (FACEINFO[k]) return FACEINFO[k];
  const N = 256, d = typeof photoPixels === 'function' ? photoPixels(k, N) : null; if (!d) return null;
  const avg = (x0, y0, x1, y1) => { const s = [0, 0, 0]; let n = 0; for (let y = y0 * N | 0; y < y1 * N; y++) for (let x = x0 * N | 0; x < x1 * N; x++) { const j = (y * N + x) * 4; s[0] += d[j]; s[1] += d[j + 1]; s[2] += d[j + 2]; n++; } return s.map(c => c / n / 255); };
  const mix = (a, b) => a.map((c, i) => (c + b[i]) / 2);
  const bg = mix(mix(avg(0, 0.4, 0.05, 0.6), avg(0.95, 0.4, 1, 0.6)), mix(avg(0, 0.05, 0.04, 0.15), avg(0.96, 0.05, 1, 0.15)));
  const skin = mix(avg(0.3, 0.56, 0.36, 0.62), avg(0.64, 0.56, 0.7, 0.62));
  const hair = avg(0.42, 0.015, 0.58, 0.05);
  return (FACEINFO[k] = { d, N, bg, skin, hair, cal: FACE_CAL[k] || FACE_CAL.face_a });
}
function facePixel(fi, px, py) {
  const N = fi.N, x = clamp(px * N, 0, N - 1.001), y = clamp(py * N, 0, N - 1.001), x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, d = fi.d;
  const g = (xx, yy, c) => d[(yy * N + xx) * 4 + c] / 255, x1 = Math.min(N - 1, x0 + 1), y1 = Math.min(N - 1, y0 + 1);
  return [0, 1, 2].map(c => (g(x0, y0, c) * (1 - fx) + g(x1, y0, c) * fx) * (1 - fy) + (g(x0, y1, c) * (1 - fx) + g(x1, y1, c) * fx) * fy);
}
function photoFaceKey(sk, team) {
  if (sk.zkind && typeof PHOTO !== 'undefined' && PHOTO.has(sk.portrait)) return sk.portrait;
  return (sk.face === 'skin' || sk.face === 'beard') && typeof PHOTO !== 'undefined' && PHOTO.has(team === 'T' ? 'face_b' : 'face_a') ? (team === 'T' ? 'face_b' : 'face_a') : null;
}
// 以照片保留鼻翼、嘴唇與皮膚紋理。病斑與衣服使用每套外觀各自的種子。
function infectedPortrait(sk, p, x, y, u, v) {
  const seed = sk.stainSeed, lum = p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11;
  const mottling = fbm(u, v, 16, 3, seed), grain = fbm(u, v, 64, 2, seed + 2);
  const socket = Math.hypot((Math.abs(x - 0.5) - 0.137) / 0.103, (y - (sk.portrait === 'face_a' ? 0.47 : 0.44)) / 0.068);
  const shade = (0.44 + 0.56 * sst(0.35, 1.38, socket)) * (0.79 + 0.31 * mottling + 0.11 * grain);
  const bruise = sst(0.54, 0.78, mottling + 0.14 * (grain - 0.5));
  const mouth = Math.hypot((x - 0.5) / 0.135, (y - (sk.portrait === 'face_a' ? 0.76 : 0.81)) / 0.075);
  const stain = (1 - sst(0.48, 1.54, mouth + (grain - 0.5) * 0.83)) * sst(0.26, 0.76, mottling);
  const vein = (1 - sst(0.002, 0.024, Math.abs(fbm(u, v, 16, 3, seed + 9) - 0.5))) * bruise;
  const l = lum * shade * (1 - 0.36 * vein) * (sk.portrait === 'face_a' ? 1.48 : 1.85);
  return [l * sk.skin[0] * (1 - 0.21 * bruise) + 0.038 * stain,
    l * sk.skin[1] * (1 - 0.48 * bruise) * (1 - 0.62 * stain),
    l * sk.skin[2] * (1 - 0.32 * bruise) * (1 - 0.57 * stain)];
}
function headWrap(sk, team) {
  const f = sk.face, fk = photoFaceKey(sk, team), fi = fk ? faceInfo(fk) : null;
  if (fi) {
    const hair = sk.zkind ? sk.hair : fi.hair, skin = sk.zkind ? sk.skin : fi.skin, bg = fi.bg, cal = fi.cal;
    return (u, v) => {
      // 抵消 mergeParts 在頭部圖塊四周預留的 6 像素。
      const faceU = (u * ATL.head[2] - 6) / (ATL.head[2] - 12);
      const faceV = clamp((v * ATL.head[3] - 6) / (ATL.head[3] - 12), 0, 1);
      const a = (faceU - (faceU < 0.25 ? -0.25 : 0.75)) * TAU, th = faceV * Math.PI, n = 0.94 + 0.08 * fbm(u, v, 8, 3, 71), aa = Math.abs(a);
      if (sk.zkind && aa < 0.49) {
        // 上下牙列跟著下顎的兩圈頂點分離。
        const edge = Math.sqrt(1 - (a / 0.49) ** 2), lip = (faceV - sk.lip + 0.004 * (1 - edge)) / edge;
        if (Math.abs(lip) < 0.023) {
          const tooth = (a + 0.5) * 9 + (lip > 0 ? 0.46 : 0);
          const enamel = (.27+.11*Math.sin(Math.floor(tooth)*13+sk.stainSeed))*edge;
          const rim = .018+.003*Math.cos(Math.floor(tooth)*4);
          if (Math.abs(lip) > 0.009 && Math.abs(lip) < rim && tooth % 1 > 0.10 && edge > 0.48)
            return [enamel, enamel * 0.91, enamel * 0.73];
          return Math.abs(lip) < 0.012 ? [0.062, 0.022, 0.023] : [0.21, 0.072, 0.058];
        }
      }
      // 背面與側面:頭髮 + 皮膚
      const hl = .293 + .122*sst(.52,1.48,aa) + .26*sst(1.38,2.73,aa) + .018*Math.sin(17*a) + .23*(n-.98);
      const scalp=1-sst(hl-.041,hl+.023,faceV);
      const fiber=fbm(u,v,48,2,72);
      const tone=sk.zkind ? .59+.32*fbm(u,v,16,3,sk.stainSeed) : .88;
      let col=skin.map((c,i)=>c*n*tone*(1-scalp)+hair[i]*(.7+.48*fiber)*scalp);
      let w = 1 - sst(0.64, 1.34, aa);
      if (w > 0) {
        const px = 0.5 + cal.kx * Math.sin(a) * Math.sin(th), py = cal.c - cal.ky * Math.cos(th) - (sk.zkind && fk === 'face_b' ? 0.062 * sst(0.58, 0.72, faceV) : 0);
        const p = facePixel(fi, px, py);
        const db = Math.abs(p[0] - bg[0]) + Math.abs(p[1] - bg[1]) + Math.abs(p[2] - bg[2]);
        w *= sst(0.06, 0.16, db);
        const portrait = sk.zkind ? infectedPortrait(sk, p, px, py, u, v) : p;
        if (sk.zkind && aa < 0.61 && Math.abs(faceV - 0.47) < 0.04) {
          const socket = Math.hypot((aa - 0.39) / 0.182, (faceV - 0.47) / 0.039);
          const k = 0.32 + 0.68 * sst(0.55, 1, socket);
          for (let i = 0; i < 3; i++) portrait[i] *= k;
        }
        col = col.map((c, i) => c * (1 - w) + portrait[i] * w);
      }
      if(aa<1.36 && faceV>.25 && faceV<.91) {
        const jaw=sst(.56,.72,faceV), side=sst(.33,1.12,aa);
        const pore=fbm(u,v,96,2,41);
        const stubble=sk.zkind ? .06 : sk.face==='beard' ? .34 : .096;
        const hollow=sst(.47,.67,aa)*(1-sst(.68,1.21,aa));
        const cheek=Math.exp(-(((faceV-.614)/.055)**2))*hollow;
        const shade=(1-.15*side-.23*cheek-stubble*jaw*(.33+pore))*(.95+.1*pore);
        const blend=sst(.25,.34,faceV)*(1-sst(.81,.91,faceV))*(1-sst(1,1.36,aa));
        for(let i=0;i<3;i++)col[i]*=1+blend*(shade-1);
      }
      return col;
    };
  }
  return (u, v, x, y) => {
    const n = 0.92 + 0.1 * fbm(u, v, 8, 3, 71);
    u = (u * ATL.head[2] - 6) / (ATL.head[2] - 12);
    v = (v * ATL.head[3] - 6) / (ATL.head[3] - 12);
    const du = u < 0.25 ? u + 0.25 : u - 0.75;
    let col;
    const masked = f === 'balaclava' || f === 'arctic' || f === 'gasmask';
    if (masked) {
      const base = f === 'arctic' ? [0.85, 0.86, 0.88] : [0.075, 0.075, 0.08], knit = 0.88 + 0.12 * Math.sin(x * 1.7) * Math.sin(y * 0.9);
      col = base.map(c => c * knit * n);
      if (f !== 'gasmask') {
        const rim = (du / 0.116) ** 4 + ((v - 0.465) / 0.061) ** 2;
        if (rim < 1) col = sk.skin.map(c => c * n * (0.87 - 0.41 * rim));
        else if (rim < 1.48) col = col.map(c => c * (rim < 1.23 ? 0.5 : 1.4));
      }
    } else {
      col = sk.skin.map(c => c * n);
      if (Math.abs(du) > 0.17) col = col.map(c => c * (0.93 - 0.05 * Math.min(1, (Math.abs(du) - 0.17) * 4)));
      const hairLine = 0.32 + 0.11 * (1 - Math.cos(du * TAU));
      if (v < hairLine) col = sk.hair.map(c => c * (0.75 + 0.35 * fbm(u, v, 32, 2, 72)));
      if (f === 'beard' && v > 0.56 && Math.abs(du) < 0.21) col = sk.hair.map(c => c * (0.8 + 0.3 * fbm(u, v, 32, 2, 73)));
      else if (v > 0.58 && Math.abs(du) < 0.16) col = col.map(c => c * 0.93);
    }
    if (f !== 'gasmask') {
      for (const s of [-1, 1]) {
        const ex = du - s * 0.06, ey = v - 0.47 + s * ex * 0.12;
        const r = (ex / 0.026) ** 2 + (ey / 0.014) ** 2;
        if (r < 1) {
          const iris = (ex / 0.011) ** 2 + (ey / 0.018) ** 2;
          col = iris < 0.32 ? [0.035, 0.028, 0.02] : iris < 1 ? [0.24, 0.16, 0.09] : [0.68, 0.62, 0.56];
        } else if (r < 6) col = col.map(c => c * (0.28 + 0.72 * sst(1, 6, r)));
        if (Math.abs(ex) < 0.038 && Math.abs(v - 0.426 + s * ex * 0.21 - 6 * ex * ex) < 0.01)
          col = sk.hair.map(c => c * 0.69);
      }
      if (!masked) {
        if (Math.abs(du) < 0.013 && v > 0.45 && v < 0.55) col = col.map(c => c * 0.84);
        if (f === 'zombie') {
          if (Math.abs(fbm(u, v, 9, 3, 81) - 0.5) < 0.018) col = col.map((c, i) => c * [0.6, 0.5, 0.68][i]);   // 浮出的血管
          if (fbm(u, v, 6, 3, 79) > 0.64) col = col.map((c, i) => c * [0.55, 0.42, 0.4][i]);          // 瘀青、腐爛斑
          for (const s of [-1, 1]) if (Math.abs(du - s * 0.06) < 0.007 && v > 0.489 && v < 0.49 + 0.14 * fbm(u * 3, 0.3, 6, 2, 83 + s)) col = [0.3, 0.02, 0.02];   // 眼睛流下的血
          // 右臉頰被撕開:露出牙齒和血肉
          const ck = ((du - 0.085) ** 2) / (0.05 * 0.05) + ((v - 0.6) ** 2) / (0.035 * 0.035);
          if (ck < 1) col = Math.abs(v - 0.615) < 0.009 && Math.floor(du * 260) % 2 === 0 ? [0.78, 0.74, 0.6] : [0.36 + 0.1 * fbm(u, v, 40, 2, 84), 0.05, 0.04];
          const mo = (du * du) / (0.05 * 0.05) + ((v - 0.625) ** 2) / (0.03 * 0.03);
          if (mo < 1) col = mo < 0.45 ? [0.05, 0.01, 0.01] : Math.abs(v - 0.607) < 0.006 || Math.abs(v - 0.643) < 0.006 ? [0.72, 0.68, 0.55] : [0.4, 0.05, 0.04];   // 張大的嘴、參差的牙
          else if (v > 0.6 && Math.abs(du) < 0.1 && fbm(u, v, 14, 3, 77) > 0.46) col = [0.28 + 0.1 * fbm(u, v, 30, 2, 78), 0.02, 0.02];   // 嘴邊、下巴的血
        } else if (Math.abs(du) < 0.032 && Math.abs(v - 0.615) < 0.0065 && f !== 'beard') col = [0.38, 0.16, 0.14];
      }
    }
    return col;
  };
}
// 照片布料取樣 (可平鋪);回傳 {rgb, k:亮度相對平均}
const FABRIC = {};
function fabricPhoto(k) {
  if (FABRIC[k]) return FABRIC[k];
  if (typeof PHOTO === 'undefined' || !PHOTO.has(k)) return null;
  const N = 256, d = photoPixels(k, N); let m = 0;
  for (let i = 0; i < N * N; i++) m += d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
  m /= N * N;
  return (FABRIC[k] = { N, d, m, at(u, v, rep = 1) { const x = ((u * rep * N) % N + N) % N | 0, y = ((v * rep * N) % N + N) % N | 0, j = (y * N + x) * 4; const r = d[j] / 255, g = d[j + 1] / 255, b = d[j + 2] / 255; return { rgb: [r, g, b], k: (d[j] * 0.299 + d[j + 1] * 0.587 + d[j + 2] * 0.114) / m }; } });
}
function genCharAtlas(sk, team = 'CT', only = null) {   // only:只算這幾塊 (第一人稱的手不需要臉、褲子、靴子)
  const S = ATL_S, c = makeCanvas(S, S), g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data;
  const bump = new Float32Array(S * S).fill(0.5), bumpOn = new Uint8Array(S * S);
  const fill = (rect, fn, bumpy) => {
    if (only && !only.includes(rect)) return;
    const [x0, y0, w, h] = rect;
    const cloth = rect === ATL.shirt || rect === ATL.pants;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const col = fn(x / w, y / h, x >> 1, y >> 1), i = (y0 + y) * S + x0 + x, j = i * 4;
      d[j] = clamp(col[0], 0, 1) * 255; d[j + 1] = clamp(col[1], 0, 1) * 255; d[j + 2] = clamp(col[2], 0, 1) * 255; d[j + 3] = 255;
      if (bumpy) {
        // 染料、污漬不應像浮雕，布紋與車縫線另外給高度。
        let height = (col[0] * 0.3 + col[1] * 0.59 + col[2] * 0.11) * (cloth ? 0.22 : 0.41);
        if (cloth) {
          const seam = sk.zkind && rect === ATL.pants ? Math.abs((x%128)-64) : Math.abs(Math.abs(x - 256) - 125);
          height += ((x + (y >> 1)) % 6 < 3 ? 0.012 : -0.012) + (seam < 2 ? -0.035 : seam < 6 ? 0.023 : 0);
        }
        bump[i] = height; bumpOn[i] = 1;
      }
    }
  };
  const uni = fabricPhoto(team === 'T' ? 'fabric_t' : 'fabric_ct'), vestP = fabricPhoto(team === 'T' ? 'fabric_vest_tan' : 'fabric_vest');
  const fabric = (spec, seed) => (u, v, x, y) => {
    let col = spec.color;
    if (spec.camo && !(uni && spec.direct)) { const p = spec.camo; col = p[0]; if (fbm(u, v, 4, 4, seed) > 0.56) col = p[1]; if (fbm(u, v, 8, 3, seed + 1) > 0.6) col = p[2]; if (fbm(u, v, 4, 4, seed + 2) < 0.37) col = p[3]; }
    // 主縫位於兩側，雙排短針腳。褶皺在肘、膝及袖口附近加深。
    const dist = sk.zkind && spec === sk.pants ? Math.abs((x%64)-32) : Math.abs(Math.abs(x - 128) - 62);
    const seam = dist < 1 ? 0.65 : dist === 2 && y % 5 < 3 ? 1.21 : dist < 4 ? 0.92 : 1;
    const crease = 0.5 + 0.5 * Math.sin(46 * v + 4 * Math.sin(u * TAU * 2 + seed) + 1.7 * Math.sin(21 * v + TAU * u));
    const strain = 0.46 + 0.54 * Math.cos(v * 11.5) ** 2;
    const fold = 1.03 - 0.24 * strain * crease ** 4;
    const weave = ((x + (y >> 1)) % 3 ? 0.976 : 1.04) * seam * fold * (sk.zkind ? .87 : 1);
    if (uni && (!spec.plain || sk.zkind)) {
      const s = uni.at(u, v, 1);
      if (spec.direct) return [s.rgb[0] * weave, s.rgb[1] * weave, s.rgb[2] * weave];
      const k = (1 + (s.k - 1) * (sk.zkind ? 0.18 : spec.camo ? 0.38 : 0.23)) * weave;
      return [col[0] * k, col[1] * k, col[2] * k];
    }
    const k = weave * (0.92 + 0.12 * fbm(u, v, 64, 2, seed + 4));
    return [col[0] * k, col[1] * k, col[2] * k];
  };
  const webbing = (base, rep) => vestP ? (u, v) => { const s = vestP.at(u, v, rep), kk = 0.55 + 0.45 * Math.min(2.2, s.k); return [base[0] * kk, base[1] * kk, base[2] * kk]; } : null;
  const noisy = (col, seed, a = 0.25) => (u, v) => { const n = 1 - a / 2 + a * fbm(u, v, 8, 3, seed); return [col[0] * n, col[1] * n, col[2] * n]; };
  const fk = photoFaceKey(sk, team), fi = fk ? faceInfo(fk) : null, skinCol = fi && !sk.zkind ? fi.skin : sk.skin;
  // 殭屍:衣服沾滿血跡、髒污、破洞
  const gore = (fn, base) => !sk.gore ? fn : (u, v, x, y) => {
    const seed = base + (sk.stainSeed || 0);
    let col = fn(u, v, x, y); const b = fbm(u, v, 8, 4, seed, 4), dirt = fbm(u, v, 4, 3, seed + 5);
    col = col.map(c => c * (0.75 + 0.3 * dirt));
    const chest = sst(0.15, 0.55, v) * (1 - sst(0.7, 0.95, v));   // 胸口、腹部最多血
    if (b > 0.48 - 0.08 * chest) {
      const grain = fbm(u, v, 64, 3, seed + 7);
      const k = sst(.578-.052*chest,.785-.055*chest,b+(grain-.5)*.28);
      col = col.map((c, i) => c * (1 - 0.87 * k) + [0.235, 0.044, 0.029][i] * k * (0.48 + 0.82 * grain));
    }
    return col;
  };
  fill(ATL.shirt, gore(fabric(sk.shirt, 11), 13), true);
  fill(ATL.pants, gore(fabric(sk.pants, 21), 23), true);
  fill(ATL.vest, webbing(sk.vest, 1) || ((u, v, x, y) => { const cc = sk.vest, band = (y % 16) < 10 ? 1 : 0.72, st = ((y % 16) === 1 || (y % 16) === 8) && (x % 6 < 3) ? 0.7 : 1, n = 0.85 + 0.25 * fbm(u, v, 8, 3, 31), k = band * st * n; return [cc[0] * k, cc[1] * k, cc[2] * k]; }), true);
  // 低強度皮膚細節，避免把血跡與眼窩烘成凸起的形狀。
  if(!only)fill(ATL.head,headWrap(sk,team));
  const [hx,hy,hw,hh]=ATL.head;
  if(!only)for(let y=8;y<hh-8;y++)for(let x=8;x<hw-8;x++){
    const i=(hy+y)*S+hx+x;
    bump[i]=.5+.012*Math.sin(x*31.13+y*46.71+Math.sin(x*y));
    bumpOn[i]=1;
  }
  fill(ATL.skin, sk.zkind ? (u,v) => {
    const n=fbm(u,v,16,3,sk.stainSeed+11), k=.51+.36*n;
    return skinCol.map((c,i)=>c*k*(i ? 1-.37*sst(.59,.82,n) : 1));
  } : noisy(skinCol.map(c=>c*.86),41,.16));
  fill(ATL.boots, (u, v, x, y) => {
    // 鞋舌、交叉鞋帶、金屬孔及鞋頭縫線與鞋筒展開圖對齊。
    const a = Math.abs(x - 64), row = (y + 4) % 9, n = fbm(u, v, 32, 2, 51);
    let k = 0.88 + 0.29 * n;
    if (y < 56 && a < 13) {
      k *= a < 9 ? 0.67 : 1.16;
      if (Math.abs(row - 4 - a * 0.45) < 1.1 || Math.abs(row - 4 + a * 0.45) < 1.1) k = 1.52;
      if ((a - 10) ** 2 + (Math.min(row, 9 - row)) ** 2 < 3) k = 2.3;
    }
    if (Math.abs(y - 83 - 0.018 * a * a) < 1.4 && a < 32) k *= x % 4 < 2 ? 1.42 : 0.65;
    if (y > 114) k *= 0.68;
    return [sk.boots[0] * k + 0.018 * n, sk.boots[1] * k + 0.014 * n, sk.boots[2] * k + 0.011 * n];
  }, true);
  fill(ATL.gear, webbing(sk.gear, 2) || ((u, v, x, y) => { const cc = sk.gear, flap = y < 44 ? 1.12 : 1, seam = (y === 44 || y === 45) ? 0.55 : 1, snap = Math.hypot(x - 64, y - 30) < 5 ? 0.5 : 1, n = 0.85 + 0.25 * fbm(u, v, 8, 3, 61), k = flap * seam * snap * n; return [cc[0] * k, cc[1] * k, cc[2] * k]; }), true);
  fill(ATL.hat, sk.fur ? (u, v) => { const n = 0.7 + 0.45 * fbm(u, v, 64, 2, 81); return [sk.hat[0] * n, sk.hat[1] * n, sk.hat[2] * n]; } : noisy(sk.hat, 82, 0.2), true);
  fill(ATL.glove, sk.zkind ? (u, v) => {
    const blot = fbm(u, v, 8, 4, sk.stainSeed), fine = fbm(u, v, 32, 3, 89);
    const k = sst(0.51, 0.78, blot + fine * 0.09);
    return sk.skin.map((c, i) => c * (0.63 + 0.27 * fine) * (1 - k * (i ? 0.81 : 0.35)));
  } : noisy(sk.glove, 91, 0.25), true);
  fill(ATL.dark, noisy([0.05, 0.05, 0.055], 95, 0.3));
  g.putImageData(img, 0, 0);
  const map = canvasTex(c, { srgb: true, repeat: false });
  let normalMap = null;
  if (typeof heightToNormalCanvas === 'function') {
    const H = typeof blurWrap === 'function' ? blurWrap(bump, S, 1) : bump;
    normalMap = canvasTex(heightToNormalCanvas(H, S, 6, (x, y) => bumpOn[y * S + x] === 1), { repeat: false });
  }
  return { map, normalMap };
}
// 牆上噴漆字 (包點 A/B、方向箭頭)
function genSign(text, color) {
  const W = 256, H = 256, c = makeCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = color; g.font = 'bold 190px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, W / 2, H / 2 + 8);
  const img = g.getImageData(0, 0, W, H), d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const j = (y * W + x) * 4; if (!d[j + 3]) continue;
    const wear = sst(0.3, 0.55, fbm(x / W, y / H, 16, 3, 99));
    d[j + 3] *= 0.88 * wear;
  }
  g.putImageData(img, 0, 0);
  for (let k = 0; k < 7; k++) { g.globalAlpha = 0.5; g.fillStyle = color; g.fillRect(rand(70, 186), rand(150, 200), 3, rand(15, 50)); }
  return canvasTex(c, { srgb: true, repeat: false });
}
// 貨櫃 (波浪鐵皮 + 褪色油漆 + 鏽斑)
function genContainer(S, paint) {
  const tb = texBuf(S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = y * S + x;
    const rib = Math.sin(u * 16 * TAU) * 0.5 + 0.5;
    const rust = sst(0.6, 0.7, fbm(u, v, 8, 4, 141) + (v > 0.85 ? 0.12 : 0));
    const fade = 0.8 + 0.3 * fbm(u, v, 4, 3, 142), streak = 1 - Math.max(0, fbm(u, v, 32, 2, 143, 2) - 0.5) * 0.5;
    const k = fade * streak * (0.82 + 0.18 * rib);
    put(tb, i, (paint[0] * (1 - rust) + 0.4 * rust) * k, (paint[1] * (1 - rust) + 0.22 * rust) * k, (paint[2] * (1 - rust) + 0.1 * rust) * k);
    tb.h[i] = rib * 0.8 - rust * 0.1; tb.r[i] = 0.5 + rust * 0.45;
  }
  return bake(tb, 6);
}
TEX_JOBS.push(['container', () => genContainer(256, [0.16, 0.3, 0.45])]);
TEX_JOBS.push(['carPaint', () => genBarrel(256, [0.55, 0.45, 0.3], 9)]);
