'use strict';
// ======================================================================
//  照片材質 (由 Codex 生圖產生,內嵌於 assets.js 的 PHOTO_DATA)
//  - 載入後轉成 Three.js 貼圖,並由亮度推算法線貼圖與粗糙度貼圖
//  - 若沒有 assets.js 則自動退回程式生成的材質
// ======================================================================
const PHOTO = { img: {}, cache: {}, px: {} };
PHOTO.has = k => !!PHOTO.img[k];
PHOTO.load = () => {
  const src = typeof PHOTO_DATA !== 'undefined' ? PHOTO_DATA : {};
  const keys=Object.keys(src).length?Object.keys(src):['face_a','face_b','fabric_ct','fabric_t','fabric_vest','fabric_vest_tan',...Object.keys(PHOTO_SURF)];
  return Promise.all(keys.map(k => new Promise(res => {
    const im = new Image();
    im.onload = () => { PHOTO.img[k] = liteImg(im, 512); res(); };
    im.onerror = () => res();
    im.src = src[k] || 'assets/jpg/'+k+'.jpg';
  })));
};
// 取得縮放後的像素 (RGBA)
function photoPixels(k, w, h = w) {
  const key = k + ':' + w + 'x' + h;
  if (PHOTO.px[key]) return PHOTO.px[key];
  const im = PHOTO.img[k]; if (!im) return null;
  const c = makeCanvas(w, h), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data; if (LITE && w > 256) return d;   // 手機不留大張的像素
  return (PHOTO.px[key] = d);
}
// 各材質的凹凸強度 / 粗糙度 / 金屬度
const PHOTO_SURF = {
  wall_sandstone: { n: 5, r: [0.82, 0.98], rep: 0.7 }, wall_plaster: { n: 3.5, r: [0.85, 0.98] }, wall_town: { n: 5, r: [0.8, 0.97], rep: 0.85 },
  wall_brick: { n: 5, r: [0.78, 0.96], rep: 1.7 }, wall_block: { n: 4, r: [0.8, 0.96], rep: 1.4 }, wall_metal: { n: 4, r: [0.62, 0.86] },
  ground_sand: { n: 3, r: [0.88, 1.0] }, ground_cobble: { n: 6, r: [0.7, 0.95], rep: 1.6 }, ground_asphalt: { n: 3, r: [0.75, 0.95] },
  concrete: { n: 2.5, r: [0.8, 0.95] }, crate: { n: 3.5, r: [0.72, 0.92] }, container: { n: 4, r: [0.6, 0.85] },
};
function lumaArray(d, n) {
  const L = new Float32Array(n);
  for (let i = 0; i < n; i++) L[i] = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255;
  return L;
}
// 亮度 → 高度 → 法線 (可平鋪:邊緣環繞取樣)
function heightToNormalCanvas(H, S, str, mask) {
  const c = makeCanvas(S, S), g = c.getContext('2d'), im = g.createImageData(S, S), d = im.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const j = (y * S + x) * 4;
    if (mask && !mask(x, y)) { d[j] = d[j + 1] = 128; d[j + 2] = 255; d[j + 3] = 255; continue; }
    const xl = (x - 1 + S) % S, xr = (x + 1) % S, yu = (y - 1 + S) % S, yd = (y + 1) % S;
    const dx = (H[y * S + xr] - H[y * S + xl]) + 0.5 * (H[yu * S + xr] - H[yu * S + xl] + H[yd * S + xr] - H[yd * S + xl]);
    const dy = (H[yd * S + x] - H[yu * S + x]) + 0.5 * (H[yd * S + xl] - H[yu * S + xl] + H[yd * S + xr] - H[yu * S + xr]);
    let nx = -dx * str, ny = dy * str, nz = 1; const l = Math.hypot(nx, ny, nz);
    d[j] = (nx / l * 0.5 + 0.5) * 255; d[j + 1] = (ny / l * 0.5 + 0.5) * 255; d[j + 2] = (nz / l * 0.5 + 0.5) * 255; d[j + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return c;
}
// 簡單盒狀模糊 (可平鋪)
function blurWrap(A, S, r) {
  const T = new Float32Array(S * S), O = new Float32Array(S * S), k = 2 * r + 1;
  for (let y = 0; y < S; y++) { let s = 0; for (let i = -r; i <= r; i++) s += A[y * S + ((i + S) % S)]; for (let x = 0; x < S; x++) { T[y * S + x] = s / k; s += A[y * S + ((x + r + 1) % S)] - A[y * S + ((x - r + S) % S)]; } }
  for (let x = 0; x < S; x++) { let s = 0; for (let i = -r; i <= r; i++) s += T[((i + S) % S) * S + x]; for (let y = 0; y < S; y++) { O[y * S + x] = s / k; s += T[((y + r + 1) % S) * S + x] - T[((y - r + S) % S) * S + x]; } }
  return O;
}
function photoTex(k, slot) {
  if (!PHOTO.img[k]) return null;
  if (PHOTO.cache[k]) return PHOTO.cache[k];
  const im = PHOTO.img[k], S = Math.min(1024, im.width), surf = PHOTO_SURF[k] || { n: 3, r: [0.8, 0.95] };
  const d = photoPixels(k, S), n = S * S;
  const c = makeCanvas(S, S); c.getContext('2d').drawImage(im, 0, 0, S, S);
  const out = { map: canvasTex(c, { srgb: true, repeat: slot !== 'crate' }) };
  // 高度:亮度去掉大尺度明暗 (避免整片傾斜),再輕微模糊
  const L = lumaArray(d, n); let mean = 0; for (let i = 0; i < n; i++) mean += L[i]; out.mean = mean / n;
  const low = blurWrap(L, S, Math.max(4, S >> 6)), Hh = new Float32Array(n);
  for (let i = 0; i < n; i++) Hh[i] = L[i] - low[i] * 0.85;
  const H = blurWrap(Hh, S, 1);
  out.normalMap = canvasTex(heightToNormalCanvas(H, S, surf.n * (S / 512)), { repeat: slot !== 'crate' });
  // 粗糙度:凹處 (暗) 較粗糙
  const cr = makeCanvas(S, S), gr = cr.getContext('2d'), ir = gr.createImageData(S, S), dr = ir.data, [r0, r1] = surf.r;
  for (let i = 0; i < n; i++) { const v = (r1 - (r1 - r0) * clamp(L[i] * 1.2, 0, 1)) * 255; dr[i * 4] = dr[i * 4 + 1] = dr[i * 4 + 2] = v; dr[i * 4 + 3] = 255; }
  gr.putImageData(ir, 0, 0);
  out.roughnessMap = canvasTex(cr, { repeat: slot !== 'crate' });
  if (surf.rep) for (const t of [out.map, out.normalMap, out.roughnessMap]) t.repeat.set(surf.rep, surf.rep);
  return (PHOTO.cache[k] = out);
}
