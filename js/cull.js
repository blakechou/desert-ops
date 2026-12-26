'use strict';
// ======================================================================
//  看不到的就不畫:把整張地圖一批的小零件、合併過的大網格,依位置切成一格一格。
//  鏡頭外的格子由顯示卡前面就略過;太遠、小到看不出來的小東西也不畫。只影響畫面,不影響碰撞與連線。
// ======================================================================
const CULL = { list: [], n: 0, cell: 80 };
const cullBig = () => MAP.maxX - MAP.minX > 260 || MAP.maxZ - MAP.minZ > 260;
const cullKey = (x, z, c) => Math.floor(x / c) + ',' + Math.floor(z / c);
// 共用頂點資料、但有自己包圍球的幾何 (InstancedMesh 用原本的包圍球會被誤判成看不到)
function cullGeo(src, sphere) { const g = new THREE.BufferGeometry(); g.index = src.index; for (const k in src.attributes) g.attributes[k] = src.attributes[k]; for (const q of src.groups) g.addGroup(q.start, q.count, q.materialIndex); g.boundingSphere = sphere; return g; }
const _cuB = new THREE.Box3(), _cuA = new THREE.Box3(), _cuM = new THREE.Matrix4(), _cuS = new THREE.Vector3();
function cullSphere(geo, mats) {   // 全部擺放位置合起來的包圍球 + 平均大小
  if (!geo.boundingBox) geo.computeBoundingBox(); _cuA.makeEmpty(); let dim = 0;
  for (const m of mats) { _cuB.copy(geo.boundingBox).applyMatrix4(m); _cuA.union(_cuB); _cuB.getSize(_cuS); dim += Math.max(_cuS.x, _cuS.y, _cuS.z); }
  const s = _cuA.getBoundingSphere(new THREE.Sphere()); s.radius += 0.3; return [s, dim / mats.length];
}
// 小東西的可見距離:大約小於 4 個像素就不畫
const cullFar = dim => dim > 4 ? Infinity : clamp(dim * 170, 60, 700);
function cullAdd(m, sphere, far) { m.frustumCulled = true; if (far < 600) CULL.list.push({ m, c: sphere.center, r: sphere.radius, far }); }
// 把一個 InstancedMesh 切成好幾格;回傳新的網格清單 (原本那個要由呼叫的人移掉)
function cullSplit(im, cell = CULL.cell) {
  const n = im.count; if (!n) return [];
  const g = im.geometry, tri = (g.index ? g.index.count : g.attributes.position.count) / 3, by = new Map();
  for (let i = 0; i < n; i++) { const e = im.instanceMatrix.array, k = tri * n < 2500 ? '' : cullKey(e[i * 16 + 12], e[i * 16 + 14], cell); let l = by.get(k); if (!l) by.set(k, l = []); l.push(i); }
  const out = [];
  for (const l of by.values()) {
    const ms = l.map(i => _cuM.clone().fromArray(im.instanceMatrix.array, i * 16)), [s, dim] = cullSphere(g, ms), o = new THREE.InstancedMesh(cullGeo(g, s), im.material, l.length);
    ms.forEach((m, j) => o.setMatrixAt(j, m));
    if (im.instanceColor) { const c = new Float32Array(l.length * 3); l.forEach((i, j) => { for (let q = 0; q < 3; q++) c[j * 3 + q] = im.instanceColor.array[i * 3 + q]; }); o.instanceColor = new THREE.InstancedBufferAttribute(c, 3); }
    o.castShadow = im.castShadow; o.receiveShadow = im.receiveShadow; o.renderOrder = im.renderOrder; o.matrixAutoUpdate = false; cullAdd(o, s, cullFar(dim)); out.push(o);
  }
  return out;
}
function cullTick() {
  if (CULL.n++ % 6) return;
  const p = camera.position, z = Math.tan(37 * Math.PI / 180) / Math.max(0.02, Math.tan(camera.fov * Math.PI / 360)); let dead = false;   // 開鏡時看得比較遠
  for (const q of CULL.list) { const u = q.m.parent; if (!u || (u !== scene && !u.parent)) { dead = true; continue; } q.m.visible = p.distanceTo(q.c) - q.r < q.far * z; }
  if (typeof BARREL !== 'undefined') for (const o of BARREL.list) o.mesh.visible = p.distanceToSquared(o.pos) < (120 * z) ** 2;
  for (const it of items) if (it.mesh) it.mesh.visible = p.distanceToSquared(it.pos) < (75 * z) ** 2;   // 地上的槍與補給
  if (dead) CULL.list = CULL.list.filter(q => q.m.parent && (q.m.parent === scene || q.m.parent.parent));
}
// ---------- 顯示卡記憶體:換地圖、重新開局時,把畫面上已經沒在用的模型與貼圖釋放 (之後再用到會自動重新上傳) ----------
const GPUMEM = { g: new Set(), t: new Set(), map: '' };
for (const [P, S] of [[THREE.BufferGeometry.prototype, GPUMEM.g], [THREE.Texture.prototype, GPUMEM.t]]) {   // 第一次上傳時 three 會掛上 dispose 事件,藉此知道哪些在顯示卡裡
  const a = P.addEventListener, r = P.removeEventListener;
  P.addEventListener = function (e, f) { if (e === 'dispose') S.add(this); return a.call(this, e, f); };
  P.removeEventListener = function (e, f) { if (e === 'dispose') S.delete(this); return r.call(this, e, f); };
}
// 手機:離開那一章後,用不到的畫布貼圖縮成一半 (只縮一次;共用的底圖與會重畫的看板不動)
function liteShrink(t, live) {
  const c = t.image; if (!c || c.tagName !== 'CANVAS' || c._lite || t.version > 1 || c.width < 128 || c.width * c.height < 40000) return;
  for (const k in PHOTO.img) if (PHOTO.img[k] === c) return; for (const k in PH.img) if (PH.img[k] === c) return; for (const k in TEX) if (TEX[k] && Object.values(TEX[k]).includes(t)) return;
  for (const q of live) if (q.image === c) return;
  const s = document.createElement('canvas'), w = c.width >> 1, h = Math.max(1, c.height >> 1); s.width = w; s.height = h; s.getContext('2d').drawImage(c, 0, 0, w, h); s._lite = 1;
  t.image = s;   // 原本的畫布沒人用就會被回收
}
function gpuSweep() {
  const at = new Set(), tx = new Set(), mats = new Set();
  const uni = v => { if (!v) return; if (v.isTexture) tx.add(v); else if (Array.isArray(v)) v.forEach(uni); };
  for (const S of [scene, vmScene]) {
    uni(S.background); uni(S.environment);
    S.traverse(o => { if (o.geometry) { const g = o.geometry; at.add(g); if (g.index) at.add(g.index); for (const k in g.attributes) at.add(g.attributes[k]); } if (o.skeleton) uni(o.skeleton.boneTexture); for (const m of [].concat(o.material || [])) mats.add(m); });
  }
  for (const m of mats) { for (const k in m) if (m[k] && m[k].isTexture) tx.add(m[k]); if (m.uniforms) for (const k in m.uniforms) uni(m.uniforms[k] && m.uniforms[k].value); }
  let ng = 0, nt = 0;
  // 頂點資料可能被好幾個模型共用:只要有一份還在畫面上就不能釋放
  for (const g of [...GPUMEM.g]) if (!at.has(g) && !at.has(g.index) && !Object.values(g.attributes).some(q => at.has(q))) { g.dispose(); ng++; }
  if (GPUMEM.map !== CUR_MAP || GPUMEM.t.size > 450) { for (const t of [...GPUMEM.t]) if (!tx.has(t)) { t.dispose(); nt++; if (LITE) liteShrink(t, tx); } GPUMEM.map = CUR_MAP; }
  return [ng, nt];
}
// 同樣的事分成小段做 (朋友進場時用):每段最多約 50 毫秒就讓出來,畫面和連線不會停住。go() 回傳 false 就中止
async function gpuWarmSlow(go) {
  const jobs = [], tex = new Set(), seen = new Set();
  for (const S of [scene, vmScene]) {
    let cur = null; const part = Object.create(S); part.traverse = f => f(cur);   // 只編譯指定的物件,燈光與霧仍用整個場景的
    S.traverse(o => {
      let fresh = false;
      for (const m of [].concat(o.material || [])) {
        const k = [m.uuid, o.isInstancedMesh ? 1 + !!o.instanceColor : 0, o.isSkinnedMesh ? 1 : 0, o.receiveShadow ? 1 : 0].join();   // 同一個材質用在不同種類的物件上,著色器不一樣
        if (!seen.has(k)) { seen.add(k); fresh = true; }
        for (const k2 of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'alphaMap']) { const t = m[k2]; if (t && t.isTexture && t.image) tex.add(t); }
      }
      if (fresh) jobs.push(() => { cur = o; renderer.setRenderTarget(POST.ok ? (POST.rtS && POST.aoOn !== false ? POST.rtS : POST.rt) : null); renderer.compile(part, camera); renderer.setRenderTarget(null); });
    });
  }
  for (const t of tex) jobs.push(() => renderer.initTexture(t));
  for (let i = 0; i < jobs.length;) {
    const t0 = performance.now();
    while (i < jobs.length && performance.now() - t0 < 50) { try { jobs[i](); } catch (e) { renderer.setRenderTarget(null); } i++; }
    if (!await go(i / jobs.length)) return false;
  }
  return true;
}
// 開局先把整張地圖會用到的著色器編好、貼圖傳好,不要等到轉彎第一次看到才做 (會頓一下)
function gpuWarm() {
  try {
    renderer.setRenderTarget(POST.ok ? (POST.rtS && POST.aoOn !== false ? POST.rtS : POST.rt) : null);   // 著色器會依輸出緩衝而不同,要用真正的那一個
    renderer.compile(scene, camera); renderer.setRenderTarget(null);
    const seen = new Set(); scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'alphaMap']) { const t = m[k]; if (t && t.isTexture && t.image && !seen.has(t)) { seen.add(t); renderer.initTexture(t); } } });
  } catch (e) { renderer.setRenderTarget(null); console.warn('預先編譯失敗', e); }
}
