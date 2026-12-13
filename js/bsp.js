'use strict';
// ======================================================================
//  原版地圖 de_dust2.bsp (GoldSrc BSP v30)
//  解析:材質 (BSP 內嵌 + WAD3)、光照貼圖、碰撞 hull (clipnodes)、實體 (重生點、炸彈點、購買區、太陽)
//  啟用時取代內建地圖的碰撞/射線/導航/電腦路線,關閉時完整還原。
// ======================================================================
const BS = 0.0254; // 1 金源單位 = 1 英吋
const BSP_HIDETEX = /^(sky|aaatrigger|clip|origin|null|hint|skip|bevel|black_hidden|translucent)$/;
const BSP_SOLIDENT = /^(func_wall|func_wall_toggle|func_door|func_door_rotating|func_breakable|func_pushable|func_button|func_rot_button|func_rotating|func_plat|func_train|func_tracktrain|func_conveyor|func_guntarget|momentary_door|func_vehicle)$/;
const BSP_DRAWENT = /^(func_wall|func_wall_toggle|func_door|func_door_rotating|func_breakable|func_pushable|func_button|func_rot_button|func_rotating|func_plat|func_train|func_tracktrain|func_conveyor|func_guntarget|momentary_door|func_vehicle|func_illusionary|func_water)$/;
let BSPDATA = null; // 解析後快取

// ---------- WAD3 ----------
function wadIndex() {
  const idx = new Map();
  for (const [p, buf] of GOLD.files) {
    if (!p.endsWith('.wad')) continue;
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x33444157) continue; // "WAD3"
    const n = dv.getInt32(4, true), ofs = dv.getInt32(8, true);
    for (let i = 0; i < n; i++) {
      const o = ofs + i * 32; if (o + 32 > buf.byteLength) break;
      let nm = ''; for (let k = 0; k < 16; k++) { const c = dv.getUint8(o + 16 + k); if (!c) break; nm += String.fromCharCode(c); }
      if (dv.getUint8(o + 12) !== 0x43 || dv.getUint8(o + 13)) continue;
      nm = nm.toLowerCase(); if (!idx.has(nm)) idx.set(nm, { buf, pos: dv.getInt32(o, true) });
    }
  }
  return idx;
}
// miptex (BSP 或 WAD 內) → three 材質貼圖
function mipTexture(buf, base, name) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), w = dv.getUint32(base + 16, true), h = dv.getUint32(base + 20, true), o0 = dv.getUint32(base + 24, true), o3 = dv.getUint32(base + 36, true);
  if (!w || !h || !o0 || w > 4096 || h > 4096) return null;
  const pal = base + o3 + (w >> 3) * (h >> 3) + 2, px = base + o0, masked = name[0] === '{';
  if (pal + 768 > buf.byteLength) return null;
  const c = makeCanvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const k = u8[px + i];
    im.data[i * 4] = u8[pal + k * 3]; im.data[i * 4 + 1] = u8[pal + k * 3 + 1]; im.data[i * 4 + 2] = u8[pal + k * 3 + 2]; im.data[i * 4 + 3] = masked && k === 255 ? 0 : 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return { map: t, w, h, masked };
}
function checkerTex() {
  const c = makeCanvas(64, 64), g = c.getContext('2d'); g.fillStyle = '#8a7d66'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#6f6452'; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; return { map: t, w: 64, h: 64, masked: false };
}

// ---------- 解析 ----------
function parseBSP(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf);
  if (dv.getInt32(0, true) !== 30) return null;
  const L = i => ({ o: dv.getInt32(4 + i * 8, true), n: dv.getInt32(8 + i * 8, true) });
  const I = o => dv.getInt32(o, true), F = o => dv.getFloat32(o, true), S = o => dv.getInt16(o, true), U = o => dv.getUint16(o, true);
  const B = {};
  // 實體
  { const l = L(0); let s = ''; for (let i = 0; i < l.n && u8[l.o + i]; i++) s += String.fromCharCode(u8[l.o + i]); B.ents = parseEntities(s); }
  { const l = L(1), n = l.n / 20; B.pn = new Float32Array(n * 4); B.pt = new Int8Array(n); for (let i = 0; i < n; i++) { for (let j = 0; j < 4; j++) B.pn[i * 4 + j] = F(l.o + i * 20 + j * 4); B.pt[i] = I(l.o + i * 20 + 16); } }
  { const l = L(3), n = l.n / 12; B.vert = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) B.vert[i] = F(l.o + i * 4); }
  { const l = L(12), n = l.n / 4; B.edge = new Uint16Array(n * 2); for (let i = 0; i < n * 2; i++) B.edge[i] = U(l.o + i * 2); }
  { const l = L(13), n = l.n / 4; B.sedge = new Int32Array(n); for (let i = 0; i < n; i++) B.sedge[i] = I(l.o + i * 4); }
  { const l = L(6), n = l.n / 40; B.tinfo = []; for (let i = 0; i < n; i++) { const o = l.o + i * 40, v = []; for (let j = 0; j < 8; j++) v.push(F(o + j * 4)); B.tinfo.push({ v, tex: I(o + 32), flags: I(o + 36) }); } }
  { const l = L(8); B.light = new Uint8Array(buf, l.o, l.n); }
  { const l = L(2), n = I(l.o); B.mip = [];
    for (let i = 0; i < n; i++) {
      const off = I(l.o + 4 + i * 4);
      if (off < 0) { B.mip.push({ name: '', embedded: false }); continue; }
      const base = l.o + off; let nm = ''; for (let k = 0; k < 16 && u8[base + k]; k++) nm += String.fromCharCode(u8[base + k]);
      B.mip.push({ name: nm.toLowerCase(), base, embedded: I(base + 24) !== 0, w: I(base + 16), h: I(base + 20) });
    } }
  { const l = L(10), n = l.n / 28; B.leafC = new Int32Array(n); for (let i = 0; i < n; i++) B.leafC[i] = I(l.o + i * 28); }
  { const l = L(5), n = l.n / 24; B.nodeFace = new Uint16Array(n * 2); const plane = new Int32Array(n), child = new Int32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const o = l.o + i * 24; plane[i] = I(o);
      for (let k = 0; k < 2; k++) { const c = S(o + 4 + k * 2); if (c >= 0) child[i * 2 + k] = c; else { let ct = B.leafC[-c - 1]; if (ct === -6) ct = -2; else if (ct !== -2) ct = -1; child[i * 2 + k] = ct; } }
      B.nodeFace[i * 2] = U(o + 20); B.nodeFace[i * 2 + 1] = U(o + 22);
    }
    B.H0 = { plane, child }; }
  { const l = L(9), n = l.n / 8, plane = new Int32Array(n), child = new Int32Array(n * 2);
    for (let i = 0; i < n; i++) { const o = l.o + i * 8; plane[i] = I(o); child[i * 2] = S(o + 4); child[i * 2 + 1] = S(o + 6); }
    B.H1 = { plane, child }; }
  { const l = L(7), n = l.n / 20; B.face = [];
    for (let i = 0; i < n; i++) { const o = l.o + i * 20; B.face.push({ plane: U(o), side: S(o + 2), fe: I(o + 4), ne: S(o + 8), ti: S(o + 10), style: u8[o + 12], lofs: I(o + 16) }); } }
  { const l = L(14), n = l.n / 64; B.models = [];
    for (let i = 0; i < n; i++) { const o = l.o + i * 64; B.models.push({ mins: [F(o), F(o + 4), F(o + 8)], maxs: [F(o + 12), F(o + 16), F(o + 20)], head: [I(o + 36), I(o + 40), I(o + 44), I(o + 48)], ff: I(o + 56), nf: I(o + 60) }); } }
  // 每個面的頂點、平面法線、光照貼圖範圍
  for (const f of B.face) {
    const vs = [];
    for (let k = 0; k < f.ne; k++) { const e = B.sedge[f.fe + k], vi = e >= 0 ? B.edge[e * 2] : B.edge[-e * 2 + 1]; vs.push(B.vert[vi * 3], B.vert[vi * 3 + 1], B.vert[vi * 3 + 2]); }
    f.v = vs; const p = f.plane * 4, s = f.side ? -1 : 1; f.n = [B.pn[p] * s, B.pn[p + 1] * s, B.pn[p + 2] * s];
    // 頂點繞向 (Newell 法線與平面法線比較)
    let nx = 0, ny = 0, nz = 0; const c = vs.length / 3;
    for (let k = 0; k < c; k++) { const a = k * 3, b = ((k + 1) % c) * 3; nx += (vs[a + 1] - vs[b + 1]) * (vs[a + 2] + vs[b + 2]); ny += (vs[a + 2] - vs[b + 2]) * (vs[a] + vs[b]); nz += (vs[a] - vs[b]) * (vs[a + 1] + vs[b + 1]); }
    f.wind = nx * f.n[0] + ny * f.n[1] + nz * f.n[2] < 0 ? -1 : 1;
    const ti = B.tinfo[f.ti], V = ti.v; let s0 = 1e9, s1 = -1e9, t0 = 1e9, t1 = -1e9;
    for (let k = 0; k < vs.length; k += 3) {
      const ss = vs[k] * V[0] + vs[k + 1] * V[1] + vs[k + 2] * V[2] + V[3], tt = vs[k] * V[4] + vs[k + 1] * V[5] + vs[k + 2] * V[6] + V[7];
      s0 = Math.min(s0, ss); s1 = Math.max(s1, ss); t0 = Math.min(t0, tt); t1 = Math.max(t1, tt);
    }
    f.bs = Math.floor(s0 / 16); f.bt = Math.floor(t0 / 16); f.lw = Math.ceil(s1 / 16) - f.bs + 1; f.lh = Math.ceil(t1 / 16) - f.bt + 1;
    const m = B.mip[ti.tex]; f.tex = m ? m.name : '';
  }
  return B;
}
function parseEntities(s) {
  const out = [], re = /\{([^}]*)\}/g; let m;
  while ((m = re.exec(s))) {
    const e = {}, kv = /"([^"]*)"\s*"([^"]*)"/g; let k;
    while ((k = kv.exec(m[1]))) e[k[1].toLowerCase()] = k[2];
    out.push(e);
  }
  return out;
}

// ---------- 碰撞:hull 追蹤 (Quake / GoldSrc SV_RecursiveHullCheck) ----------
const TR = { frac: 1, ex: 0, ey: 0, ez: 0, nx: 0, ny: 0, nz: 0, allsolid: true, startsolid: false, node: -1 };
let _H = null, _head = 0;
const HULL_EXT = [[0, 0, 0], [16, 16, 36], [32, 32, 32], [16, 16, 18]];
function bspPC(H, num, x, y, z) {
  const pn = BSPW.pn, pt = BSPW.pt;
  while (num >= 0) {
    const pl = H.plane[num], o = pl * 4, t = pt[pl];
    const d = (t === 0 ? x : t === 1 ? y : t === 2 ? z : pn[o] * x + pn[o + 1] * y + pn[o + 2] * z) - pn[o + 3];
    num = d < 0 ? H.child[num * 2 + 1] : H.child[num * 2];
  }
  return num;
}
function bspHullCheck(num, p1f, p2f, x1, y1, z1, x2, y2, z2) {
  if (num < 0) { if (num !== -2) TR.allsolid = false; else TR.startsolid = true; return true; }
  const H = _H, pn = BSPW.pn, pl = H.plane[num], o = pl * 4, t = BSPW.pt[pl];
  let t1, t2;
  if (t < 3) { t1 = (t === 0 ? x1 : t === 1 ? y1 : z1) - pn[o + 3]; t2 = (t === 0 ? x2 : t === 1 ? y2 : z2) - pn[o + 3]; }
  else { t1 = pn[o] * x1 + pn[o + 1] * y1 + pn[o + 2] * z1 - pn[o + 3]; t2 = pn[o] * x2 + pn[o + 1] * y2 + pn[o + 2] * z2 - pn[o + 3]; }
  const c0 = H.child[num * 2], c1 = H.child[num * 2 + 1];
  if (t1 >= 0 && t2 >= 0) return bspHullCheck(c0, p1f, p2f, x1, y1, z1, x2, y2, z2);
  if (t1 < 0 && t2 < 0) return bspHullCheck(c1, p1f, p2f, x1, y1, z1, x2, y2, z2);
  let frac = t1 < 0 ? (t1 + 0.03125) / (t1 - t2) : (t1 - 0.03125) / (t1 - t2);
  if (frac < 0) frac = 0; if (frac > 1) frac = 1;
  let midf = p1f + (p2f - p1f) * frac, mx = x1 + frac * (x2 - x1), my = y1 + frac * (y2 - y1), mz = z1 + frac * (z2 - z1);
  const side = t1 < 0 ? 1 : 0, cs = side ? c1 : c0, co = side ? c0 : c1;
  if (!bspHullCheck(cs, p1f, midf, x1, y1, z1, mx, my, mz)) return false;
  if (bspPC(H, co, mx, my, mz) !== -2) return bspHullCheck(co, midf, p2f, mx, my, mz, x2, y2, z2);
  if (TR.allsolid) return false;
  const sg = side ? -1 : 1; TR.nx = pn[o] * sg; TR.ny = pn[o + 1] * sg; TR.nz = pn[o + 2] * sg;
  while (bspPC(H, _head, mx, my, mz) === -2) {
    frac -= 0.1;
    if (frac < 0) { TR.frac = midf; TR.ex = mx; TR.ey = my; TR.ez = mz; TR.node = num; return false; }
    midf = p1f + (p2f - p1f) * frac; mx = x1 + frac * (x2 - x1); my = y1 + frac * (y2 - y1); mz = z1 + frac * (z2 - z1);
  }
  TR.frac = midf; TR.ex = mx; TR.ey = my; TR.ez = mz; TR.node = num;
  return false;
}
// 對世界 + 實心筆刷實體追蹤;h = 0 點、1 站立、3 蹲下
function bspTrace(h, x1, y1, z1, x2, y2, z2) {
  const R = { frac: 1, ex: x2, ey: y2, ez: z2, nx: 0, ny: 0, nz: 1, allsolid: false, startsolid: false, node: -1, model: 0 };
  const E = HULL_EXT[h], lo = [Math.min(x1, x2) - E[0], Math.min(y1, y2) - E[1], Math.min(z1, z2) - E[2]], hi = [Math.max(x1, x2) + E[0], Math.max(y1, y2) + E[1], Math.max(z1, z2) + E[2]];
  for (const mi of BSPW.solid) {
    const M = BSPW.models[mi];
    if (mi && (hi[0] < M.mins[0] || lo[0] > M.maxs[0] || hi[1] < M.mins[1] || lo[1] > M.maxs[1] || hi[2] < M.mins[2] || lo[2] > M.maxs[2])) continue;
    _H = h ? BSPW.H1 : BSPW.H0; _head = M.head[h];
    TR.frac = 1; TR.allsolid = true; TR.startsolid = false; TR.ex = x2; TR.ey = y2; TR.ez = z2; TR.node = -1;
    bspHullCheck(_head, 0, 1, x1, y1, z1, x2, y2, z2);
    if (TR.allsolid) { TR.startsolid = true; TR.frac = 0; TR.ex = x1; TR.ey = y1; TR.ez = z1; }
    if (TR.allsolid) { R.allsolid = true; R.startsolid = true; R.frac = 0; R.ex = x1; R.ey = y1; R.ez = z1; return R; }
    if (TR.startsolid) R.startsolid = true;
    if (TR.frac < R.frac) { R.frac = TR.frac; R.ex = TR.ex; R.ey = TR.ey; R.ez = TR.ez; R.nx = TR.nx; R.ny = TR.ny; R.nz = TR.nz; R.node = TR.node; R.model = mi; }
  }
  return R;
}
function bspSolidAt(h, x, y, z) {
  const E = HULL_EXT[h];
  for (const mi of BSPW.solid) {
    const M = BSPW.models[mi];
    if (mi && (x + E[0] < M.mins[0] || x - E[0] > M.maxs[0] || y + E[1] < M.mins[1] || y - E[1] > M.maxs[1] || z + E[2] < M.mins[2] || z - E[2] > M.maxs[2])) continue;
    if (bspPC(h ? BSPW.H1 : BSPW.H0, M.head[h], x, y, z) === -2) return true;
  }
  return false;
}
// 命中點所在的面 (取材質名稱 / 光照)
function bspFaceAt(node, x, y, z) {
  if (node < 0) return null;
  const B = BSPW, f0 = B.nodeFace[node * 2], nf = B.nodeFace[node * 2 + 1];
  let first = null;
  for (let i = f0; i < f0 + nf; i++) {
    const f = B.face[i], v = f.v, n = f.n, cnt = v.length / 3; if (!first) first = f;
    let inside = true;
    for (let k = 0; k < cnt && inside; k++) {
      const a = k * 3, b = ((k + 1) % cnt) * 3;
      const ex = v[b] - v[a], ey = v[b + 1] - v[a + 1], ez = v[b + 2] - v[a + 2], px = x - v[a], py = y - v[a + 1], pz = z - v[a + 2];
      const cx = ey * pz - ez * py, cy = ez * px - ex * pz, cz = ex * py - ey * px;
      if ((cx * n[0] + cy * n[1] + cz * n[2]) * (f.wind || 1) < -0.5) inside = false;
    }
    if (inside) return f;
  }
  return first;
}
// materials.txt (原版材質類別:C 混凝土、M 金屬、D 泥土、V 通風管、G 格柵、T 磁磚、W 木頭、Y 玻璃…)
let MATTYPES = null;
function texMatChar(name) {
  if (!MATTYPES) {
    MATTYPES = new Map();
    const b = GOLD.files.get('sound/materials.txt');
    if (b) for (const line of new TextDecoder('latin1').decode(b).split(/\r?\n/)) { const m = /^\s*([A-Za-z])\s+(\S+)/.exec(line); if (m && !line.trim().startsWith('//')) MATTYPES.set(m[2].toUpperCase().slice(0, 12), m[1].toUpperCase()); }
  }
  let n = name.toUpperCase();
  if ((n[0] === '-' || n[0] === '+') && n.length > 2) n = n.slice(2);
  if (n[0] === '{' || n[0] === '!' || n[0] === '~' || n[0] === ' ') n = n.slice(1);
  n = n.slice(0, 12);
  const c = MATTYPES.get(n); if (c) return c;
  if (/WOOD|CRATE|DOOR|BOX|PLANK|BEAM/.test(n)) return 'W';
  if (/METAL|GRATE|PIPE|VENT|STEEL|IRON|TIN/.test(n)) return 'M';
  if (/SAND|DIRT|DUST|GROUND|GRAVEL/.test(n)) return 'D';
  return 'C';
}
const bulletMat = c => c === 'W' ? 'wood' : 'MVGP'.includes(c) ? 'container' : c === 'D' ? 'sand' : 'concrete';
const stepMat = c => c === 'D' ? 'sand' : 'MVGP'.includes(c) ? 'metal' : c === 'W' || c === 'T' ? 'wood' : 'concrete';
// 三維座標轉換:three (x, y↑, z) ⇄ 金源 (x, y, z↑)
const tg = v => [v.x / BS, -v.z / BS, v.y / BS];

// ---------- 取代內建地圖的世界查詢 ----------
function bspBoxFree(x, z, r, y0, y1) {
  if (r < 0.3) return !bspSolidAt(0, x / BS, -z / BS, (y0 + y1) / 2 / BS);
  const h = y1 - y0 > 1.25 ? 1 : 3;
  return !bspSolidAt(h, x / BS, -z / BS, y0 / BS + HULL_EXT[h][2] + 0.5);
}
function bspGroundAt(x, z, y) {
  const gx = x / BS, gy = -z / BS, gz = (y + 0.05) / BS, tr = bspTrace(0, gx, gy, gz, gx, gy, gz - 2400);
  if (tr.startsolid) return y;
  return tr.frac < 1 ? tr.ez * BS : y - 60;
}
function bspSurface(a) {
  const gx = a.pos.x / BS, gy = -a.pos.z / BS, gz = a.pos.y / BS + 4, tr = bspTrace(0, gx, gy, gz, gx, gy, gz - 24);
  if (tr.frac >= 1) return 'concrete';
  const f = bspFaceAt(tr.node, tr.ex, tr.ey, tr.ez);
  return f ? stepMat(texMatChar(f.tex)) : 'concrete';
}
function bspRay(o, d, maxT) {
  const x1 = o.x / BS, y1 = -o.z / BS, z1 = o.y / BS, L = maxT / BS;
  const tr = bspTrace(0, x1, y1, z1, x1 + d.x * L, y1 - d.z * L, z1 + d.y * L);
  if (tr.frac >= 1) return null;
  if (tr.startsolid) return { t: 0, n: d.clone().negate(), box: { mat: 'concrete', bsp: true } };
  const f = bspFaceAt(tr.node, tr.ex, tr.ey, tr.ez);
  if (f && /^sky/.test(f.tex)) return null;
  return { t: tr.frac * maxT, n: new V3(tr.nx, tr.nz, -tr.ny), box: { mat: f ? bulletMat(texMatChar(f.tex)) : 'concrete', bsp: true, tex: f ? f.tex : '' } };
}
function bspLos(x1, y1, z1, x2, y2, z2) { const tr = bspTrace(0, x1 / BS, -z1 / BS, y1 / BS, x2 / BS, -z2 / BS, y2 / BS); return tr.frac >= 1 && !tr.startsolid; }
function bspTopGround(x, z) {
  let top = null, near = null, nd = 1e9;
  for (const n of NAV.nodes) {
    const d = Math.hypot(n.x - x, n.z - z);
    if (d < 1.3 && (!top || n.y > top.y)) top = n;
    if (d < nd) { nd = d; near = n; }
  }
  return top ? top.y : near ? near.y : bspGroundAt(x, z, 50);
}
// 子彈穿牆:沿射線往前找出口
function bspPenetrate(o, d, tIn, level, mat) {
  const m = PEN_MAT[mat] || PEN_MAT.concrete, maxT = m[0] * level, step = 0.02;
  const p = o.clone().addScaledVector(d, tIn);
  for (let s = step; s <= maxT; s += step) {
    const q = p.clone().addScaledVector(d, s);
    if (!bspSolidAt(0, q.x / BS, -q.z / BS, q.y / BS)) {
      const cost = Math.max(1, Math.ceil(s / m[0])); if (cost > level) return null;
      const back = bspRay(q.clone().addScaledVector(d, 0.01), d.clone().negate(), s + 0.05);
      return { thick: s, cost, keep: Math.pow(m[1], cost), n: back ? back.n : d.clone() };
    }
  }
  return null;
}
// 手榴彈反彈
function bspGrenadeHit(gr, prev) {
  const a = tg(prev), b = tg(gr.pos), tr = bspTrace(0, a[0], a[1], a[2], b[0], b[1], b[2]);
  if (tr.frac >= 1 && !tr.startsolid) return;
  if (tr.startsolid) { gr.pos.copy(prev); gr.vel.multiplyScalar(-0.3); return; }
  const n = new V3(tr.nx, tr.nz, -tr.ny), spd = gr.vel.length(), vn = gr.vel.dot(n);
  gr.pos.set(tr.ex * BS, tr.ez * BS, -tr.ey * BS).addScaledVector(n, 0.02);
  gr.vel.addScaledVector(n, -vn); gr.vel.multiplyScalar(0.72); gr.vel.addScaledVector(n, -vn * 0.4);
  if (spd > 2.5 && gr.bounceT <= 0) { Snd.play('grenBounce', { pos: gr.pos.clone(), vol: Math.min(1, spd / 10), range: 6, curve: 1.8 }); gr.bounceT = 0.08; }
}

// ---------- 原版玩家移動 (PM_WalkMove / PM_FlyMove:滑牆、上階梯、貼地下坡) ----------
function pmClip(V, n) { const b = V[0] * n[0] + V[1] * n[1] + V[2] * n[2]; for (let i = 0; i < 3; i++) { V[i] -= n[i] * b; if (Math.abs(V[i]) < 0.1) V[i] = 0; } }
function pmSlide(h, P, V, time) {
  const planes = [], V0 = V.slice();
  for (let bump = 0; bump < 4 && time > 0; bump++) {
    if (!V[0] && !V[1] && !V[2]) break;
    const tr = bspTrace(h, P[0], P[1], P[2], P[0] + V[0] * time, P[1] + V[1] * time, P[2] + V[2] * time);
    if (tr.allsolid) { V[0] = V[1] = V[2] = 0; return true; }
    if (tr.frac > 0) { P[0] = tr.ex; P[1] = tr.ey; P[2] = tr.ez; }
    if (tr.frac >= 1) break;
    time -= time * tr.frac;
    planes.push([tr.nx, tr.ny, tr.nz]);
    let ok = false;
    for (let i = 0; i < planes.length; i++) {
      V[0] = V0[0]; V[1] = V0[1]; V[2] = V0[2]; pmClip(V, planes[i]);
      ok = true; for (let j = 0; j < planes.length; j++) if (j !== i && V[0] * planes[j][0] + V[1] * planes[j][1] + V[2] * planes[j][2] < 0) { ok = false; break; }
      if (ok) break;
    }
    if (!ok) {
      if (planes.length !== 2) { V[0] = V[1] = V[2] = 0; break; }
      const a = planes[0], b = planes[1], c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], d = c[0] * V[0] + c[1] * V[1] + c[2] * V[2];
      V[0] = c[0] * d; V[1] = c[1] * d; V[2] = c[2] * d;
    }
    if (V[0] * V0[0] + V[1] * V0[1] <= 0 && !V[2]) { V[0] = V[1] = V[2] = 0; break; }
  }
  return false;
}
function bspMoveActor(a, dt) {
  const h = a.crouch ? 3 : 1, half = HULL_EXT[h][2], wasG = a.onGround, vyBefore = a.vel.y;
  const P = [a.pos.x / BS, -a.pos.z / BS, a.pos.y / BS + half], V = [a.vel.x / BS, -a.vel.z / BS, a.vel.y / BS];
  // 卡在牆裡時往上推出來
  if (bspSolidAt(h, P[0], P[1], P[2])) { for (let k = 1; k <= 12; k++) if (!bspSolidAt(h, P[0], P[1], P[2] + k * 6)) { P[2] += k * 6; break; } }
  if (wasG && V[2] <= 0) {
    V[2] = 0;
    const PA = P.slice(), VA = V.slice(); pmSlide(h, PA, VA, dt);
    const PB = P.slice(), VB = V.slice();
    let tr = bspTrace(h, PB[0], PB[1], PB[2], PB[0], PB[1], PB[2] + 18); PB[2] = tr.ez;
    pmSlide(h, PB, VB, dt);
    tr = bspTrace(h, PB[0], PB[1], PB[2], PB[0], PB[1], PB[2] - 18);
    let useB = !tr.allsolid && !(tr.frac < 1 && tr.nz < 0.7);
    if (useB) { PB[0] = tr.ex; PB[1] = tr.ey; PB[2] = tr.ez; }
    const dA = (PA[0] - P[0]) ** 2 + (PA[1] - P[1]) ** 2, dB = (PB[0] - P[0]) ** 2 + (PB[1] - P[1]) ** 2;
    if (useB && dB > dA + 0.01) { P[0] = PB[0]; P[1] = PB[1]; P[2] = PB[2]; V[0] = VB[0]; V[1] = VB[1]; V[2] = VA[2]; }
    else { P[0] = PA[0]; P[1] = PA[1]; P[2] = PA[2]; V[0] = VA[0]; V[1] = VA[1]; V[2] = VA[2]; }
  } else {
    V[2] -= G / BS * dt;
    pmSlide(h, P, V, dt);
  }
  // 判斷是否站在地上 (法線 z ≥ 0.7);走路時貼地下樓梯/下坡
  a.onGround = false;
  if (V[2] <= 180) {
    let tr = bspTrace(h, P[0], P[1], P[2], P[0], P[1], P[2] - 2);
    if (tr.frac < 1 && tr.nz >= 0.7) { P[2] = tr.ez; a.onGround = true; }
    else if (wasG && V[2] <= 0) { tr = bspTrace(h, P[0], P[1], P[2], P[0], P[1], P[2] - 19); if (tr.frac < 1 && tr.nz >= 0.7 && !tr.startsolid) { P[2] = tr.ez; a.onGround = true; } }
    if (a.onGround && V[2] < 0) V[2] = 0;
  }
  a.pos.set(P[0] * BS, (P[2] - half) * BS, -P[1] * BS);
  a.vel.set(V[0] * BS, V[2] * BS, -V[1] * BS);
  if (!wasG && a.onGround && vyBefore < -6) {
    if (a === player) Snd.play('land', { vol: 0.55, rev: 0.03 }); else Snd.play('land', { pos: a.pos.clone(), range: 6, curve: 2, sos: false, rev: 0.03 });
    if (vyBefore < -11) applyDamage(a, null, (-vyBefore - 11) * 11, 'chest', 'fall', 1);
  }
  if (a.pos.y < BSPW.minY - 20) { a.vel.set(0, 0, 0); if (a.alive) applyDamage(a, null, 999, 'chest', 'fall', 1); }
}

// ---------- 模型 (光照貼圖 + 材質) ----------
function buildBSPMesh(B) {
  const wads = wadIndex(), texCache = new Map();
  const getTex = name => {
    if (texCache.has(name)) return texCache.get(name);
    let t = null; const m = B.mip.find(x => x.name === name);
    try {
      if (m && m.embedded) t = mipTexture(GOLD.files.get(B.path), m.base, name);
      else { const w = wads.get(name); if (w) t = mipTexture(w.buf, w.pos, name); }
    } catch (e) { t = null; }
    if (!t) { t = checkerTex(); B.missing = (B.missing || 0) + 1; }
    texCache.set(name, t); return t;
  };
  // 要畫的模型:世界 + 可見筆刷實體
  const draw = [{ mi: 0, ent: null }];
  for (const e of B.ents) if (e.model && e.model[0] === '*' && BSP_DRAWENT.test(e.classname || '')) draw.push({ mi: +e.model.slice(1), ent: e });
  // 光照貼圖打包
  const faces = [];
  for (const d of draw) { const M = B.models[d.mi]; if (!M) continue; for (let i = M.ff; i < M.ff + M.nf; i++) { const f = B.face[i]; if (BSP_HIDETEX.test(f.tex) || /^sky/.test(f.tex)) continue; faces.push({ f, ent: d.ent }); } }
  const AW = 2048; let x = 1, y = 3, rowH = 0;
  const sorted = faces.slice().sort((a, b) => b.f.lh - a.f.lh);
  for (const it of sorted) {
    const f = it.f; if (f.lofs < 0) { f.ax = 0; f.ay = 0; continue; }
    if (x + f.lw + 1 > AW) { x = 1; y += rowH + 1; rowH = 0; }
    f.ax = x; f.ay = y; x += f.lw + 1; rowH = Math.max(rowH, f.lh);
  }
  const AH = Math.pow(2, Math.ceil(Math.log2(y + rowH + 2))), atlas = new Uint8Array(AW * AH * 4);
  atlas[0] = atlas[1] = atlas[2] = atlas[3] = 255; // (0,0) 白色:沒有光照的面
  for (const it of faces) {
    const f = it.f; if (f.lofs < 0) continue;
    for (let j = 0; j < f.lh; j++) for (let i = 0; i < f.lw; i++) {
      const s = f.lofs + (j * f.lw + i) * 3, o = ((f.ay + j) * AW + f.ax + i) * 4;
      atlas[o] = B.light[s] || 0; atlas[o + 1] = B.light[s + 1] || 0; atlas[o + 2] = B.light[s + 2] || 0; atlas[o + 3] = 255;
    }
  }
  const lmTex = new THREE.DataTexture(atlas, AW, AH, THREE.RGBAFormat); lmTex.magFilter = lmTex.minFilter = THREE.LinearFilter; lmTex.needsUpdate = true;
  // 依材質分組成幾何
  const groups = new Map();
  for (const it of faces) {
    const f = it.f, e = it.ent, rm = e ? +(e.rendermode || 0) : 0, key = f.tex + '|' + rm + '|' + (rm ? e.renderamt || '255' : '');
    if (!groups.has(key)) groups.set(key, { tex: f.tex, rm, amt: e ? +(e.renderamt || 255) : 255, pos: [], uv: [], uv2: [] });
    const G = groups.get(key), T = getTex(f.tex), V = B.tinfo[f.ti].v, v = f.v, cnt = v.length / 3;
    const flip = f.wind < 0;
    const push = k => {
      const X = v[k * 3], Y = v[k * 3 + 1], Z = v[k * 3 + 2];
      G.pos.push(X * BS, Z * BS, -Y * BS);
      const s = X * V[0] + Y * V[1] + Z * V[2] + V[3], t = X * V[4] + Y * V[5] + Z * V[6] + V[7];
      G.uv.push(s / T.w, t / T.h);
      if (f.lofs < 0) G.uv2.push(0.5 / AW, 0.5 / AH);
      else G.uv2.push((f.ax + s / 16 - f.bs + 0.5) / AW, (f.ay + t / 16 - f.bt + 0.5) / AH);
    };
    // three 預設逆時針為正面
    for (let k = 1; k + 1 < cnt; k++) { if (flip) { push(0); push(k + 1); push(k); } else { push(0); push(k); push(k + 1); } }
  }
  const root = new THREE.Group(); root.name = 'bspWorld';
  B.mats = [];
  for (const G of groups.values()) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(G.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(G.uv, 2));
    geo.setAttribute('uv2', new THREE.Float32BufferAttribute(G.uv2, 2));
    geo.computeVertexNormals();
    const T = getTex(G.tex);
    const mat = new THREE.MeshBasicMaterial({ map: T.map, lightMap: lmTex, lightMapIntensity: BSP_BRIGHT.v });
    if (T.masked || G.rm === 4) mat.alphaTest = 0.5;
    if (G.rm === 2 || G.rm === 1) { mat.transparent = true; mat.opacity = G.amt / 255; mat.depthWrite = false; }
    if (G.rm === 5) { mat.transparent = true; mat.blending = THREE.AdditiveBlending; mat.opacity = G.amt / 255; mat.depthWrite = false; }
    if (/^!/.test(G.tex)) { mat.transparent = true; mat.opacity = 0.6; }
    B.mats.push(mat);
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = !mat.transparent; mesh.receiveShadow = false; mesh.matrixAutoUpdate = false;
    root.add(mesh);
  }
  B.atlas = atlas; B.AW = AW; B.AH = AH;
  return root;
}
const BSP_BRIGHT = { v: 1.15 };
function setBSPBright(v) { BSP_BRIGHT.v = v; if (BSPDATA && BSPDATA.mats) for (const m of BSPDATA.mats) m.lightMapIntensity = v; }
// 光照貼圖取樣 (角色、第一人稱手臂的明暗)
function bspLightAt(x, y, z) {
  const gx = x / BS, gy = -z / BS, gz = y / BS + 8, tr = bspTrace(0, gx, gy, gz, gx, gy, gz - 160);
  if (tr.frac >= 1) return 1;
  const f = bspFaceAt(tr.node, tr.ex, tr.ey, tr.ez); if (!f || f.lofs < 0 || f.ax == null) return 1;
  const V = BSPW.tinfo[f.ti].v, s = tr.ex * V[0] + tr.ey * V[1] + tr.ez * V[2] + V[3], t = tr.ex * V[4] + tr.ey * V[5] + tr.ez * V[6] + V[7];
  const i = clamp(Math.round(s / 16 - f.bs), 0, f.lw - 1), j = clamp(Math.round(t / 16 - f.bt), 0, f.lh - 1), o = ((f.ay + j) * BSPW.AW + f.ax + i) * 4, A = BSPW.atlas;
  return (A[o] * 0.3 + A[o + 1] * 0.5 + A[o + 2] * 0.2) / 255;
}

// ---------- 導航網格 (多樓層:用站立 hull 往下掃描找地板) ----------
function bspBuildNav(B) {
  const W = B.models[0], step = 1.2, S = step / BS;
  const x0 = W.mins[0] + 16, x1 = W.maxs[0] - 16, y0 = W.mins[1] + 16, y1 = W.maxs[1] - 16, zTop = W.maxs[2] - 8, zBot = W.mins[2] - 64;
  const nodes = [], cols = Math.floor((x1 - x0) / S) + 1, rows = Math.floor((y1 - y0) / S) + 1, cell = new Map();
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const gx = x0 + i * S, gy = y0 + j * S; let z = zTop, guard = 0;
    while (z > zBot && guard++ < 40) {
      while (z > zBot && bspSolidAt(1, gx, gy, z)) z -= 16;
      if (z <= zBot) break;
      const tr = bspTrace(1, gx, gy, z, gx, gy, zBot);
      if (tr.frac >= 1 || tr.allsolid) break;
      if (tr.nz >= 0.7) {
        const n = { x: gx * BS, z: -gy * BS, y: (tr.ez - 36) * BS, i: nodes.length, n: [], gx, gy, gz: tr.ez, ci: i, cj: j };
        nodes.push(n); const k = j * cols + i; if (!cell.has(k)) cell.set(k, []); cell.get(k).push(n);
      }
      z = tr.ez - 40;
    }
  }
  // 兩點能否走過去 (可上 18 單位台階、可往下跳 3 公尺)
  const walk = (a, b) => {
    let cx = a.gx, cy = a.gy, cz = a.gz;
    for (let s = 1; s <= 2; s++) {
      const tx = a.gx + (b.gx - a.gx) * s / 2, ty = a.gy + (b.gy - a.gy) * s / 2;
      if (bspSolidAt(1, cx, cy, cz + 18)) return false;
      let tr = bspTrace(1, cx, cy, cz + 18, tx, ty, cz + 18);
      if (tr.frac < 1) return false;
      tr = bspTrace(1, tx, ty, cz + 18, tx, ty, cz - 120);
      if (tr.frac >= 1 || tr.nz < 0.7 || tr.startsolid) return false;
      cx = tx; cy = ty; cz = tr.ez;
    }
    return Math.abs(cz - b.gz) < 3;
  };
  for (const a of nodes) for (const [di, dj] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
    const L = cell.get((a.cj + dj) * cols + a.ci + di); if (!L) continue;
    for (const b of L) {
      if (Math.abs(a.gz - b.gz) > 130) continue;
      const c = Math.hypot(a.x - b.x, a.z - b.z, (a.y - b.y) * 2);
      if (walk(a, b)) a.n.push([b.i, c]);
      if (walk(b, a)) b.n.push([a.i, c]);
    }
  }
  return nodes;
}
// 只保留從雙方重生點走得到的節點 (去掉屋頂等到不了的地方)
function bspPruneNav(nodes, seeds) {
  const keep = new Uint8Array(nodes.length), q = [];
  for (const s of seeds) if (s && !keep[s.i]) { keep[s.i] = 1; q.push(s.i); }
  while (q.length) { const i = q.pop(); for (const [j] of nodes[i].n) if (!keep[j]) { keep[j] = 1; q.push(j); } }
  const map = new Int32Array(nodes.length).fill(-1), out = [];
  nodes.forEach((n, i) => { if (keep[i]) { map[i] = out.length; out.push(n); } });
  for (const n of out) { n.n = n.n.filter(([j]) => map[j] >= 0).map(([j, c]) => [map[j], c]); }
  out.forEach((n, i) => { n.i = i; });
  return out;
}
function nearestIn(nodes, x, z, y) {
  let best = null, bd = 1e18;
  for (const n of nodes) { const d = (n.x - x) ** 2 + (n.z - z) ** 2 + (y == null ? 0 : ((n.y - y) * 2) ** 2); if (d < bd) { bd = d; best = n; } }
  return best;
}
function bspAstar(nodes, s, t, pen) {
  const n = nodes.length, g = new Float32Array(n).fill(1e9), came = new Int32Array(n).fill(-1), closed = new Uint8Array(n), heap = [];
  const push = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  g[s.i] = 0; push(0, s.i);
  while (heap.length) {
    const [, i] = pop(); if (closed[i]) continue; closed[i] = 1; if (i === t.i) break;
    for (const [j, c] of nodes[i].n) { if (closed[j]) continue; const ng = g[i] + c + (pen ? pen[j] : 0); if (ng < g[j]) { g[j] = ng; came[j] = i; push(ng + Math.hypot(nodes[j].x - t.x, nodes[j].z - t.z), j); } }
  }
  if (came[t.i] < 0 && s !== t) return [s.i];
  const p = []; let i = t.i; while (i !== -1) { p.push(i); i = came[i]; } return p.reverse();
}

// ---------- 載入與切換 ----------
const BSP_MAP_PATH = 'maps/de_dust2.bsp';
function bspAvailable() { return GOLD.ready && GOLD.files.has(BSP_MAP_PATH); }
function loadBSP() {
  if (BSPDATA) return BSPDATA;
  const buf = GOLD.files.get(BSP_MAP_PATH); if (!buf) return null;
  const B = parseBSP(buf); if (!B) return null;
  B.path = BSP_MAP_PATH;
  BSPW = B; // 追蹤函式需要
  // 實心模型:世界 + 實心筆刷實體
  B.solid = [0];
  for (const e of B.ents) if (e.model && e.model[0] === '*' && BSP_SOLIDENT.test(e.classname || '')) B.solid.push(+e.model.slice(1));
  B.mesh = buildBSPMesh(B);
  B.minY = B.models[0].mins[2] * BS;
  // 實體
  const org = e => { const v = (e.origin || '0 0 0').split(/\s+/).map(Number); return v; };
  const box = e => { const M = B.models[+e.model.slice(1)]; return M ? { x1: M.mins[0] * BS, x2: M.maxs[0] * BS, z1: -M.maxs[1] * BS, z2: -M.mins[1] * BS, y1: M.mins[2] * BS, y2: M.maxs[2] * BS } : null; };
  B.spawns = { CT: [], T: [] };
  for (const e of B.ents) {
    const cn = e.classname;
    if (cn === 'info_player_start' || cn === 'info_player_deathmatch') {
      const o = org(e), ang = (e.angles || '0 0 0').split(/\s+/).map(Number), yawDeg = e.angle != null ? +e.angle : ang[1];
      B.spawns[cn === 'info_player_start' ? 'CT' : 'T'].push({ x: o[0] * BS, z: -o[1] * BS, y: (o[2] - 36) * BS, yaw: yawDeg * Math.PI / 180 - Math.PI / 2 });
    }
  }
  B.targets = B.ents.filter(e => e.classname === 'func_bomb_target' && e.model).map(box).filter(Boolean);
  B.buyzones = B.ents.filter(e => e.classname === 'func_buyzone' && e.model).map(e => Object.assign(box(e) || {}, { team: e.team === '1' ? 'T' : e.team === '2' ? 'CT' : null }));
  const le = B.ents.find(e => e.classname === 'light_environment');
  if (le) {
    const ang = (le.angles || '0 0 0').split(/\s+/).map(Number), pitch = (le.pitch != null ? +le.pitch : ang[0]) * Math.PI / 180, yaw = (le.angle != null ? +le.angle : ang[1]) * Math.PI / 180;
    const dx = Math.cos(pitch) * Math.cos(yaw), dy = Math.cos(pitch) * Math.sin(yaw), dz = Math.sin(pitch);
    B.sun = new V3(-dx, -dz, dy).normalize(); if (B.sun.y < 0.15) B.sun.y = 0.15; B.sun.normalize();
  }
  // 重生點貼地
  for (const k of ['CT', 'T']) for (const s of B.spawns[k]) s.y = bspGroundAt(s.x, s.z, s.y + 0.5);
  // 導航
  let nodes = bspBuildNav(B);
  const seeds = ['CT', 'T'].flatMap(k => B.spawns[k].map(s => nearestIn(nodes, s.x, s.z, s.y)));
  nodes = bspPruneNav(nodes, seeds);
  B.nav = nodes;
  BSPW = null;
  return (BSPDATA = B);
}
// 內建地圖資料備份 (切回時還原)
let BUILTIN = null, BUILTIN_OBJS = [];
function snapshotBuiltin() {
  BUILTIN = {
    PTS: JSON.parse(JSON.stringify(PTS)), T_ROUTES: JSON.parse(JSON.stringify(T_ROUTES)), SITE_ENTRANCES: JSON.parse(JSON.stringify(SITE_ENTRANCES)),
    SITES: JSON.parse(JSON.stringify(SITES)), SPAWN: JSON.parse(JSON.stringify(SPAWN)), MAP: Object.assign({}, MAP), SUN: SUN_DIR.clone(),
    NAV: { nodes: NAV.nodes, step: NAV.step, cols: NAV.cols, rows: NAV.rows, grid: NAV.grid },
  };
}
let worldMode = 'builtin';
function setWorld(mode) {
  if (mode === 'bsp' && !bspAvailable()) mode = 'builtin';
  if (mode === worldMode) return worldMode;
  if (mode === 'bsp') snapshotBuiltin();
  if (mode === 'bsp') {
    const B = loadBSP(); if (!B) return worldMode;
    BSPW = B;
    for (const o of BUILTIN_OBJS) o.visible = false;
    if (!B.mesh.parent) scene.add(B.mesh); B.mesh.visible = true;
    Object.assign(NAV, { nodes: B.nav, step: 1.2, cols: 0, rows: 0, grid: [] });
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const n of B.nav) { x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x); z0 = Math.min(z0, n.z); z1 = Math.max(z1, n.z); }
    Object.assign(MAP, { minX: Math.floor(x0 - 2), maxX: Math.ceil(x1 + 2), minZ: Math.floor(z0 - 2), maxZ: Math.ceil(z1 + 2) });
    if (B.sun) SUN_DIR.copy(B.sun);
    if (typeof setSkyPalette === 'function') setSkyPalette(null);
    bspPlanAI(B);
  } else {
    BSPW = null; resetVMLights();
    if (BSPDATA && BSPDATA.mesh) BSPDATA.mesh.visible = false;
    for (const o of BUILTIN_OBJS) o.visible = true;
    const S = BUILTIN;
    replaceObj(PTS, JSON.parse(JSON.stringify(S.PTS))); replaceObj(T_ROUTES, JSON.parse(JSON.stringify(S.T_ROUTES))); replaceObj(SITE_ENTRANCES, JSON.parse(JSON.stringify(S.SITE_ENTRANCES)));
    replaceObj(SITES, JSON.parse(JSON.stringify(S.SITES))); replaceObj(SPAWN, JSON.parse(JSON.stringify(S.SPAWN))); Object.assign(MAP, S.MAP); SUN_DIR.copy(S.SUN);
    Object.assign(NAV, S.NAV);
  }
  worldMode = mode;
  for (const l of vmScene.children) if (l.isLight && l.userData.base == null) l.userData.base = l.intensity;
  buildRadarImage();
  return worldMode;
}
// 依原版地圖自動規劃電腦路線 (取代內建地圖的命名點)
function bspPlanAI(B) {
  applyAIConfig(null);
  const N = B.nav, sp = k => { const L = B.spawns[k]; const c = L.reduce((s, p) => [s[0] + p.x / L.length, s[1] + p.z / L.length, s[2] + p.y / L.length], [0, 0, 0]); return nearestIn(N, c[0], c[1], c[2]); };
  const tN = sp('T'), cN = sp('CT'), pt = n => [n.x, n.z, n.y], at = (p, f) => N[p[Math.min(p.length - 1, Math.max(0, Math.round(f * (p.length - 1))))]];
  // 炸彈點:東邊 (x 較大) 為 A
  const T = B.targets.slice().sort((a, b) => (b.x1 + b.x2) - (a.x1 + a.x2));
  const sites = {};
  ['A', 'B'].forEach((k, i) => {
    const s = T[Math.min(i, T.length - 1)] || { x1: tN.x - 3, x2: tN.x + 3, z1: tN.z - 3, z2: tN.z + 3, y1: -99, y2: 99 };
    const cx = (s.x1 + s.x2) / 2, cz = (s.z1 + s.z2) / 2;
    let plant = null, bd = 1e18;
    for (const n of N) { if (n.x < s.x1 || n.x > s.x2 || n.z < s.z1 || n.z > s.z2 || n.y < s.y1 - 1 || n.y > s.y2 + 1) continue; const d = (n.x - cx) ** 2 + (n.z - cz) ** 2; if (d < bd) { bd = d; plant = n; } }
    plant = plant || nearestIn(N, cx, cz);
    sites[k] = { x1: s.x1 - 0.5, z1: s.z1 - 0.5, x2: s.x2 + 0.5, z2: s.z2 + 0.5, y1: s.y1, y2: s.y2, plant: pt(plant), node: plant };
  });
  const P = { tsp: pt(tN), ctsp: pt(cN), A: sites.A.plant, B: sites.B.plant };
  const mid = bspAstar(N, tN, cN);
  P.midTop = pt(at(mid, 0.25)); P.mid = pt(at(mid, 0.5)); P.midDoors = pt(at(mid, 0.65)); P.ctMid = pt(at(mid, 0.85));
  const inS = (n, s) => n.x > s.x1 && n.x < s.x2 && n.z > s.z1 && n.z < s.z2;
  const entrance = (p, s) => { let k = p.findIndex(i => inS(N[i], s)); if (k < 0) k = p.length - 1; return N[p[Math.max(0, k - 5)]]; };
  const routes = {}, ents = {};
  for (const k of ['A', 'B']) {
    const S = sites[k], r0 = bspAstar(N, tN, S.node), pen = new Float32Array(N.length);
    const mark = new Set(r0.slice(Math.floor(r0.length * 0.15), Math.floor(r0.length * 0.85)));
    for (const n of N) for (const i of mark) { const m = N[i]; if (Math.abs(m.x - n.x) < 5 && Math.abs(m.z - n.z) < 5) { pen[n.i] = 25; break; } }
    const r1 = bspAstar(N, tN, S.node, pen), list = [];
    [r0, r1].forEach((r, ri) => {
      const keys = [0.2, 0.4, 0.6, 0.8].map((f, j) => { const key = `${k}${ri}_${j}`; P[key] = pt(at(r, f * 0.85)); return key; });
      const e = `${k}${ri}_e`; P[e] = pt(entrance(r, S)); keys.push(e, k); list.push(keys);
    });
    routes[k] = list;
    const ct = bspAstar(N, cN, S.node); ents[k] = pt(entrance(ct, S));
  }
  Object.assign(P, {
    longOut: P.A0_0, longDoors: P.A0_1, longMid: P.A0_2, longTop: P.A0_e, catBottom: P.A1_1, cat: P.A1_2, catTop: P.A1_e,
    tunOut: P.B0_0, upTun: P.B0_2, bExit: P.B0_e, lowTun: P.B1_2, ctA: ents.A, bDoors: ents.B,
  });
  let far = sites.B.node, fd = -1; for (const n of N) if (inS(n, sites.B)) { const d = Math.hypot(n.x - P.bExit[0], n.z - P.bExit[1]); if (d > fd) { fd = d; far = n; } }
  P.Bback = pt(far);
  replaceObj(PTS, P);
  replaceObj(T_ROUTES, routes);
  replaceObj(SITE_ENTRANCES, { A: ['ctA', 'A0_e', 'A1_e'], B: ['bDoors', 'B0_e', 'B1_e'] });
  replaceObj(SITES, { A: sites.A, B: sites.B });
  for (const k of ['A', 'B']) delete SITES[k].node;
  const c = t => { const L = B.spawns[t]; return { x: L.reduce((s, p) => s + p.x, 0) / L.length, z: L.reduce((s, p) => s + p.z, 0) / L.length }; };
  replaceObj(SPAWN, { T: B.spawns.T.length ? c('T') : { x: tN.x, z: tN.z }, CT: B.spawns.CT.length ? c('CT') : { x: cN.x, z: cN.z } });
}
function bspSpawnPoints(team) { return shuffle(BSPW.spawns[team].map(s => [s.x, s.z, s.y, s.yaw])); }
function bspInBuy(a) {
  const Z = BSPW.buyzones.filter(z => z.team === a.team || !z.team);
  if (Z.length) return Z.some(z => a.pos.x > z.x1 && a.pos.x < z.x2 && a.pos.z > z.z1 && a.pos.z < z.z2 && a.pos.y > z.y1 - 1 && a.pos.y < z.y2 + 1);
  return BSPW.spawns[a.team].some(s => Math.hypot(a.pos.x - s.x, a.pos.z - s.z) < 12);
}
function bspRadarImage() {
  const s = 4, W = (MAP.maxX - MAP.minX + 4) * s, H = (MAP.maxZ - MAP.minZ + 4) * s, c = makeCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#2b281f'; g.fillRect(0, 0, W, H);
  let y0 = 1e9, y1 = -1e9; for (const n of NAV.nodes) { y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y); }
  const L = NAV.nodes.slice().sort((a, b) => a.y - b.y), cs = NAV.step * s + 1;
  for (const n of L) { const k = (n.y - y0) / Math.max(1, y1 - y0); g.fillStyle = `rgb(${120 + k * 70 | 0},${108 + k * 64 | 0},${80 + k * 48 | 0})`; g.fillRect((n.x - MAP.minX + 2) * s - cs / 2, (n.z - MAP.minZ + 2) * s - cs / 2, cs, cs); }
  g.font = 'bold 40px Arial'; g.fillStyle = 'rgba(255,220,120,.9)';
  for (const k of ['A', 'B']) { const p = SITES[k].plant; g.fillText(k, (p[0] - MAP.minX + 2) * s - 12, (p[1] - MAP.minZ + 2) * s + 14); }
  return c;
}
// 依地圖光照調整角色與第一人稱手臂的亮度
let _lightT = 0, _vmLight = 1;
function bspLightTick(dt) {
  _lightT -= dt;
  const p = player;
  if (p && p.alive) { const L = clamp(bspLightAt(p.pos.x, p.pos.y + 0.1, p.pos.z) * 1.35, 0.22, 1.1); _vmLight += (L - _vmLight) * Math.min(1, dt * 5); }
  for (const l of vmScene.children) if (l.isLight && l.userData.base != null) l.intensity = l.userData.base * _vmLight;
  if (_lightT > 0) return; _lightT = 0.2;
  for (const a of actors) {
    const u = a.model.userData; if (!u.gold || !u.gold.own) continue;
    const L = clamp(bspLightAt(a.pos.x, a.pos.y + 0.1, a.pos.z) * 1.35, 0.22, 1.1);
    for (const inst of [u.gold, u.pInst]) if (inst && inst.own) for (const m of inst.mesh.material) m.color.setScalar(L);
  }
}
function resetVMLights() { for (const l of vmScene.children) if (l.isLight && l.userData.base != null) l.intensity = l.userData.base; _vmLight = 1; }
