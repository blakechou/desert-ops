'use strict';
// ======================================================================
//  特效:粒子系統 (自訂著色器、可旋轉/縮放/淡出)、彈孔與血跡貼花、移動曳光彈
// ======================================================================
// 煙塵受環境光影響:夜裡、坑道裡的煙不會自己發亮
const FX_LUM = { value: 1 };
function fxLum() { FX_LUM.value = isZm() ? clamp(hemi.intensity * .55 + sun.intensity * .2 * (1 - ENV.indoor), .2, 1) : BSPW ? 1 : clamp(hemi.intensity * .6 + sun.intensity * .22 * (1 - ENV.indoor * .5), .6, 1); }
const PS_VS = `
uniform float scale; attribute float size; attribute float alpha; attribute vec3 pcolor; attribute float rot;
varying float vA; varying vec3 vC; varying float vR;
void main(){ vA = alpha; vC = pcolor; vR = rot; vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv; gl_PointSize = size * scale / max(0.05, -mv.z); }`;
const PS_FS = `
uniform sampler2D map; uniform float lum; varying float vA; varying vec3 vC; varying float vR;
void main(){ if (vA < 0.003) discard; vec2 p = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR);
  p = vec2(c * p.x - s * p.y, s * p.x + c * p.y) + 0.5; vec4 t = texture2D(map, p);
  gl_FragColor = vec4(vC * t.rgb * lum, t.a * vA);${LIN_OUT} }`;

class PSys {
  constructor(max, map, additive) {
    this.max = max; this.idx = 0;
    const F = n => new Float32Array(n);
    Object.assign(this, { pos: F(max * 3), vel: F(max * 3), col: F(max * 3), size: F(max), alpha: F(max), rot: F(max), life: F(max), maxl: F(max), s0: F(max), s1: F(max), a0: F(max), rv: F(max), grav: F(max), drag: F(max) });
    for (let i = 0; i < max; i++) this.pos[i * 3 + 1] = -500;
    const g = new THREE.BufferGeometry();
    const at = (arr, n) => new THREE.BufferAttribute(arr, n).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', at(this.pos, 3)); g.setAttribute('size', at(this.size, 1)); g.setAttribute('alpha', at(this.alpha, 1));
    g.setAttribute('pcolor', at(this.col, 3)); g.setAttribute('rot', at(this.rot, 1));
    this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, scale: { value: 600 }, lum: additive ? { value: 1 } : FX_LUM }, vertexShader: PS_VS, fragmentShader: PS_FS, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.mesh = new THREE.Points(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 6 : 5;
    scene.add(this.mesh); this.active = 0;
  }
  spawn(p, v, c, life, s0, s1, a0, grav = 0, drag = 0, rv = 0) {
    const i = this.idx; this.idx = (i + 1) % this.max;
    this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
    this.vel[i * 3] = v.x; this.vel[i * 3 + 1] = v.y; this.vel[i * 3 + 2] = v.z;
    this.col[i * 3] = c[0]; this.col[i * 3 + 1] = c[1]; this.col[i * 3 + 2] = c[2];
    this.life[i] = this.maxl[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a0; this.grav[i] = grav; this.drag[i] = drag;
    this.rv[i] = rv; this.rot[i] = Math.random() * TAU; this.size[i] = s0; this.alpha[i] = 0;
    this.active = 1;
  }
  update(dt) {
    if (!this.active) return;
    let any = 0;
    const P = this.pos, Vv = this.vel;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.alpha[i] = 0; P[i * 3 + 1] = -500; continue; }
      any = 1;
      const t = 1 - this.life[i] / this.maxl[i], k = Math.max(0, 1 - this.drag[i] * dt);
      Vv[i * 3 + 1] -= G * this.grav[i] * dt;
      Vv[i * 3] *= k; Vv[i * 3 + 1] *= k; Vv[i * 3 + 2] *= k;
      P[i * 3] += Vv[i * 3] * dt; P[i * 3 + 1] += Vv[i * 3 + 1] * dt; P[i * 3 + 2] += Vv[i * 3 + 2] * dt;
      if (P[i * 3 + 1] < 0.02 && this.grav[i] > 0) { P[i * 3 + 1] = 0.02; Vv[i * 3 + 1] *= -0.2; Vv[i * 3] *= 0.5; Vv[i * 3 + 2] *= 0.5; }
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * (1 - (1 - t) * (1 - t));
      this.alpha[i] = this.a0[i] * Math.min(1, t / 0.06) * Math.pow(1 - t, 1.3);
      this.rot[i] += this.rv[i] * dt;
    }
    const a = this.mesh.geometry.attributes;
    a.position.needsUpdate = a.size.needsUpdate = a.alpha.needsUpdate = a.pcolor.needsUpdate = a.rot.needsUpdate = true;
    if (!any) this.active = 0;
  }
}
const PS = {};
function setPSScale() {
  const s = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  for (const k in PS) PS[k].mat.uniforms.scale.value = s;
}
const _fv = new V3();
const rv3 = (k) => _fv.set(rand(-k, k), rand(-k, k), rand(-k, k));
function fxImpact(p, n, mat) {
  const wood = mat === 'crate' || mat === 'wood', metal = mat === 'barrel' || mat === 'container';
  const dust = wood ? [0.5, 0.37, 0.24] : mat === 'concrete' || mat === 'trim' ? [0.68, 0.66, 0.62] : mat === 'burlap' ? [0.6, 0.52, 0.38] : [0.82, 0.71, 0.55];
  for (let i = 0; i < 3; i++) { const v = rv3(0.35).addScaledVector(n, rand(0.4, 1.4)); v.y += 0.15; PS.soft.spawn(p, v, dust, rand(0.7, 1.3), 0.07, rand(0.35, 0.65), 0.55, -0.01, 2.2, rand(-1, 1)); }
  const chunk = wood ? [0.45, 0.3, 0.16] : [dust[0] * 0.55, dust[1] * 0.55, dust[2] * 0.55];
  for (let i = 0; i < 7; i++) { const v = rv3(2.2).addScaledVector(n, rand(1, 3.5)); v.y += 1; PS.chunk.spawn(p, v, chunk, rand(0.5, 0.9), 0.025, 0.02, 1, 1, 0.4); }
  if (!wood && mat !== 'burlap') for (let i = 0; i < (metal ? 8 : 3); i++) { const v = rv3(2.5).addScaledVector(n, rand(2, 5)); PS.add.spawn(p, v, [1, 0.78, 0.4], rand(0.08, 0.22), 0.05, 0.015, 1, 0.5, 1); }
}
function fxBlood(p, d, k = 1) {
  // 血霧 (往子彈方向噴開) + 噴濺的血滴 (出口方向一道、入口反彈一些)
  for (let i = 0; i < 5 * k; i++) { const v = rv3(0.5).addScaledVector(d, rand(0.6, 2.2)); v.y += rand(0, 0.4); PS.soft.spawn(p, v, [rand(0.24, 0.36), 0.008, 0.008], rand(0.4, 0.85), 0.1, rand(0.5, 0.95), 0.85, 0.08, 3); }
  for (let i = 0; i < 20 * k; i++) { const v = rv3(0.9).addScaledVector(d, rand(1.5, 5.5)); v.y += rand(0.2, 1.6); PS.chunk.spawn(p, v, [rand(0.3, 0.45), 0.005, 0.005], rand(0.5, 0.9), rand(0.02, 0.035), 0.015, 1, 1, 0.25); }
  for (let i = 0; i < 5 * k; i++) { const v = rv3(1.2).addScaledVector(d, -rand(0.5, 2)); v.y += rand(0.3, 1.4); PS.chunk.spawn(p, v, [0.38, 0.01, 0.01], rand(0.4, 0.7), 0.025, 0.015, 1, 1, 0.3); }
}
// 刀斧砍中:血沿著刀口的方向成扇形噴出 (動脈噴血),地上、牆上留下大片血跡,很近時濺到畫面上
function fxSlashBlood(p, d, cut, k = 1, dist = 9) {
  for (let i = 0; i < 26 * k; i++) {
    const s = rand(-0.25, 0.25), o = p.clone().addScaledVector(cut, s), v = rv3(0.7).addScaledVector(cut, rand(1.5, 5.5)).addScaledVector(d, rand(0.5, 2.5)); v.y += rand(0.4, 2.6);
    PS.chunk.spawn(o, v, [rand(0.28, 0.45), 0.005, 0.005], rand(0.5, 1.1), rand(0.025, 0.05), 0.015, 1, 1, 0.2);
  }
  for (let i = 0; i < 9 * k; i++) { const v = rv3(0.6).addScaledVector(cut, rand(0.8, 2.6)).addScaledVector(d, rand(0.3, 1.2)); v.y += rand(0.1, 0.6); PS.soft.spawn(p.clone().addScaledVector(cut, rand(-0.2, 0.2)), v, [rand(0.36, 0.5), 0.01, 0.01], rand(0.4, 0.8), 0.12, rand(0.55, 0.95), 0.85, 0.08, 3); }
  if (typeof addDecal === 'function' && typeof rayWorld === 'function') {
    const down = rayWorld(p, new V3(0, -1, 0), 3);
    if (down) { const g = p.y - down.t + 0.02; for (let i = 0; i < 2 + k; i++) { const f = rand(0.3, 2.2), q = p.clone().addScaledVector(cut, f * 0.6).addScaledVector(d, f); addDecal(new V3(q.x, g, q.z), down.n, 'blood', rand(0.4, 0.95)); } }
    const side = cut.clone().multiplyScalar(0.7).add(d).normalize(), w = rayWorld(p, side, 3); if (w) addDecal(p.clone().addScaledVector(side, w.t), w.n, 'blood', rand(0.6, 1.1));
  }
  if (dist < 2 && Math.random() < 0.45) fxScreenBlood(0.5 + Math.random() * 0.4);
}
function fxScreenBlood(a) {
  let el = document.getElementById('scrBlood');
  if (!el) {
    el = document.createElement('div'); el.id = 'scrBlood';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;opacity:0;transition:opacity 1.4s ease-out';
    document.body.appendChild(el);
  }
  // 真的血漬照片剪出來的噴濺,隨機轉向、貼在畫面邊緣,慢慢往下流掉
  if (typeof GORETEX !== 'undefined' && GORETEX.ready) {
    if (!el._u) el._u = [4, 7, 3].map(i => GORETEX.list[i].image.toDataURL('image/webp', 0.7));
    el.innerHTML = ''; el.style.background = 'none'; const n = 2 + (Math.random() * 3 | 0);
    for (let i = 0; i < n; i++) { const d = document.createElement('div'), q = rand(22, 46), side = Math.random() < 0.5 ? rand(-14, 18) : rand(60, 92); d.style.cssText = `position:absolute;left:${side}%;top:${rand(-12, 66)}%;width:${q}vmax;height:${q}vmax;background:url(${el._u[Math.random() * 3 | 0]}) center/contain no-repeat;transform:rotate(${rand(-60, 60) | 0}deg);filter:brightness(.62) blur(1.6px)`; el.appendChild(d); }
    el.style.transition = 'none'; el.style.opacity = Math.min(0.9, a); el.style.transform = 'none';
    requestAnimationFrame(() => { el.style.transition = 'opacity 2.6s ease-in, transform 2.6s ease-in'; el.style.opacity = 0; el.style.transform = 'translateY(3vh)'; });
    return;
  }
  const blobs = []; const n = 4 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) { const x = rand(5, 95), y = rand(10, 95), r = rand(3, 9); blobs.push(`radial-gradient(circle at ${x}% ${y}%, rgba(150,8,6,.92) 0, rgba(125,4,4,.78) ${r * 0.55}%, rgba(110,0,0,.35) ${r * 0.8}%, rgba(110,0,0,0) ${r}%)`); }
  el.style.background = blobs.join(','); el.style.transition = 'none'; el.style.opacity = a;
  requestAnimationFrame(() => { el.style.transition = 'opacity 1.6s ease-in'; el.style.opacity = 0; });
}
// 爆頭:頭部炸開 (大片血霧、碎塊、地上一灘血)
function fxHeadBurst(p, d) {
  fxBlood(p, d, 2);
  for (let i = 0; i < 10; i++) { const v = rv3(1.6).addScaledVector(d, rand(0.5, 2.5)); v.y += rand(0.3, 1.2); PS.soft.spawn(p, v, [rand(0.32, 0.45), 0.02, 0.015], rand(0.7, 1.3), 0.18, rand(0.9, 1.6), 0.8, 0.12, 2.2, rand(-1, 1)); }
  for (let i = 0; i < 26; i++) {
    const v = rv3(3.2).addScaledVector(d, rand(1, 5)); v.y = Math.abs(v.y) * 0.8 + rand(1, 3.5);
    const r = Math.random(), c = r < 0.15 ? [0.85, 0.8, 0.72] : r < 0.4 ? [0.55, 0.18, 0.2] : [0.3, 0.01, 0.01];   // 少量骨片、粉色組織、深色血
    PS.chunk.spawn(p, v, c, rand(0.7, 1.4), rand(0.03, 0.06), rand(0.02, 0.04), 1, 1, 0.15);
  }
  if (typeof addDecal === 'function' && typeof rayWorld === 'function') {
    const down = rayWorld(p, new V3(0, -1, 0), 3);
    if (down) addDecal(p.clone().setY(p.y - down.t + 0.02), down.n, 'blood', rand(0.9, 1.4));
    const back = rayWorld(p, d, 3); if (back) addDecal(p.clone().addScaledVector(d, back.t), back.n, 'blood', rand(0.7, 1.1));
  }
}
function fxMuzzleSmoke(p, d) {
  const v = _fv.copy(d).multiplyScalar(rand(0.6, 1.4)); v.y += 0.25;
  PS.soft.spawn(p, v, [0.82, 0.82, 0.8], rand(0.7, 1.1), 0.05, rand(0.35, 0.6), 0.22, -0.015, 2.5, rand(-0.6, 0.6));
}
function fxStepDust(p) {
  const v = rv3(0.25); v.y = rand(0.1, 0.3);
  PS.soft.spawn(_pv2.set(p.x, p.y + 0.05, p.z), v, [0.8, 0.7, 0.54], rand(0.5, 0.8), 0.08, 0.32, 0.18, 0, 2);
}
const _pv2 = new V3();
function fxExplosion(p, k = 1) {
  if (typeof boomFx === 'function') boomFx(p, k);
  for (let i = 0; i < 14; i++) { const v = rv3(1).normalize().multiplyScalar(rand(1, 4)); v.y = Math.abs(v.y) * 1.5 + 1; const l = rand(0.16, 0.28); PS.soft.spawn(p, v, [l, l * 0.95, l * 0.9], rand(2.5, 4.5), rand(0.8, 1.4), rand(4, 7) * k, 0.55, -0.04, 1.4, rand(-0.5, 0.5)); }
  for (let i = 0; i < 30; i++) { const v = rv3(1).normalize().multiplyScalar(rand(5, 15)); v.y = Math.abs(v.y) + 2; PS.chunk.spawn(p, v, [0.25, 0.21, 0.17], rand(0.8, 1.6), 0.04, 0.035, 1, 1, 0.2); }
}

// ---------- 貼花 ----------
const decals = [], DECAL_MAX = 180, DMAT = {};
let decalGeo = null;
function initDecals() {
  decalGeo = new THREE.PlaneGeometry(1, 1);
  const mk = (map, x = {}) => std(Object.assign({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, roughness: 1, envMapIntensity: 0.4 }, x));
  DMAT.hole = mk(TEX.hole); DMAT.holeWood = mk(TEX.holeWood); DMAT.blood = mk(TEX.blood, { roughness: 0.35 }); DMAT.scorch = mk(TEX.scorch);
}
function addDecal(p, n, kind, size) {
  let m;
  if (decals.length >= DECAL_MAX) m = decals.shift();
  else { m = new THREE.Mesh(decalGeo, DMAT.hole); m.receiveShadow = true; scene.add(m); }
  // 血跡依落點選樣式:牆上往下流、地面濺開
  const gore = kind === 'blood' && typeof GORETEX !== 'undefined' && GORETEX.ready, wall = Math.abs(n.y) < 0.5;
  const gi = gore ? (wall ? (Math.random() < 0.7 ? 3 : 4) : Math.random() < 0.72 ? 7 : 0) : 0, k = gore ? (gi === 0 ? 1.1 : 1.75) : 1;
  m.material = gore ? GORETEX.mat(gi) : DMAT[kind]; m.scale.set(size * k, size * k, 1);
  m.position.copy(p).addScaledVector(n, 0.012 + facadeLift(p, n) + (gore ? Math.random() * 0.006 : 0)); m.lookAt(_fv.copy(m.position).add(n)); if (!(gore && wall)) m.rotateZ(Math.random() * TAU);
  decals.push(m);
}
function clearDecals() { for (const m of decals) scene.remove(m); decals.length = 0; }

// ---------- 曳光彈 (以 420 m/s 飛行的短光條) ----------
const tracers = [];
let tracerMat = null;
// 曳光彈:朝向鏡頭的發光長條 (HDR 顏色會被泛光放大),頭亮尾淡
let tracerTex = null;
const _tq = new V3(), _ts = new V3(), _tm = new V3();
function tracerTexture() {
  const W = 128, H = 16, c = makeCanvas(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / (W - 1), v = Math.abs(y / (H - 1) - 0.5) * 2, core = Math.exp(-v * v * 22), glow = Math.exp(-v * v * 3.5) * 0.45, a = Math.pow(u, 1.4) * Math.min(1, core + glow), j = (y * W + x) * 4;
    d[j] = 255; d[j + 1] = 255 * (0.55 + 0.45 * core * u); d[j + 2] = 255 * (0.3 + 0.7 * core * core * u); d[j + 3] = 255 * a;
  }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); return t;
}
function addTracer(a, b) {
  let tr = tracers.find(t => !t.on);
  if (!tr) {
    if (tracers.length > 50) return;
    if (!tracerMat) { tracerTex = tracerTexture(); tracerMat = new THREE.MeshBasicMaterial({ map: tracerTex, color: new THREE.Color(9, 2.9, 0.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: false }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 1, 0, 1, 1]), 2)); g.setIndex([0, 2, 1, 2, 3, 1]);
    tr = { line: new THREE.Mesh(g, tracerMat), on: false, from: new V3(), dir: new V3(), len: 0, head: 0 };
    tr.line.frustumCulled = false; tr.line.renderOrder = 5; scene.add(tr.line); tracers.push(tr);
  }
  tr.from.copy(a); tr.dir.subVectors(b, a); tr.len = tr.dir.length(); tr.dir.divideScalar(tr.len || 1);
  tr.head = Math.min(3, tr.len * 0.15); tr.on = true; tr.line.visible = true;
}
function updateTracers(dt) {
  for (const tr of tracers) {
    if (!tr.on) continue;
    tr.head += 380 * dt;
    const tail = Math.max(0, tr.head - 6);
    if (tail >= tr.len) { tr.on = false; tr.line.visible = false; continue; }
    const h = Math.min(tr.head, tr.len), arr = tr.line.geometry.attributes.position.array, f = tr.from, d = tr.dir;
    _tq.copy(f).addScaledVector(d, (tail + h) / 2); _tm.subVectors(_tq, camera.position);
    const dist = _tm.length(), w = Math.min(0.16, 0.06 + dist * 0.0026);   // 遠的稍微粗一點才看得到
    _ts.crossVectors(d, _tm).normalize().multiplyScalar(w);
    const tx = f.x + d.x * tail, ty = f.y + d.y * tail, tz = f.z + d.z * tail, hx = f.x + d.x * h, hy = f.y + d.y * h, hz = f.z + d.z * h;
    arr[0] = tx - _ts.x; arr[1] = ty - _ts.y; arr[2] = tz - _ts.z; arr[3] = tx + _ts.x; arr[4] = ty + _ts.y; arr[5] = tz + _ts.z;
    arr[6] = hx - _ts.x; arr[7] = hy - _ts.y; arr[8] = hz - _ts.z; arr[9] = hx + _ts.x; arr[10] = hy + _ts.y; arr[11] = hz + _ts.z;
    tr.line.geometry.attributes.position.needsUpdate = true;
  }
}
function initFX() {
  PS.soft = new PSys(800, TEX.smoke, false);
  PS.chunk = new PSys(700, TEX.chunk, false);
  PS.add = new PSys(500, TEX.spark, true);
  PS.fire = new PSys(160, TEX.smoke, true);
  initDecals(); setPSScale();
}

// ======================================================================
//  煙霧彈:大量柔和煙霧精靈,持續約 18 秒,會擋住電腦的視線
// ======================================================================
const smokes = [];
function spawnSmoke(p) {
  const s = { pos: p.clone(), age: 0, life: 18, sprites: [], r: 0 };
  for (let i = 0; i < 36; i++) {
    const mat = new THREE.SpriteMaterial({ map: TEX.smoke, color: new THREE.Color(0xb9b9b6).convertSRGBToLinear(), transparent: true, depthWrite: false, opacity: 0 });
    const sp = new THREE.Sprite(mat), ang = rand(0, TAU), rad = Math.sqrt(Math.random()) * 3.6;
    sp.userData = { off: new V3(Math.cos(ang) * rad, rand(0.3, 3.3), Math.sin(ang) * rad), size: rand(3.0, 4.8), rs: rand(-0.08, 0.08), delay: rand(0, 1.6) };
    sp.position.copy(p); mat.rotation = rand(0, TAU); scene.add(sp); s.sprites.push(sp);
  }
  smokes.push(s);
}
function updateSmokes(dt) {
  for (let i = smokes.length - 1; i >= 0; i--) {
    const s = smokes[i]; s.age += dt;
    const fade = s.age > s.life - 3 ? Math.max(0, (s.life - s.age) / 3) : 1;
    s.r = 4.3 * clamp(s.age / 2.2, 0, 1) * Math.min(1, fade / 0.35);
    for (const sp of s.sprites) {
      const u = sp.userData, k = clamp((s.age - u.delay) / 1.4, 0, 1);
      sp.position.set(s.pos.x + u.off.x * (0.3 + 0.7 * k), s.pos.y + u.off.y * (0.4 + 0.6 * k) + s.age * 0.02, s.pos.z + u.off.z * (0.3 + 0.7 * k));
      sp.scale.setScalar(u.size * (0.35 + 0.65 * k));
      sp.material.opacity = 0.92 * k * fade; sp.material.rotation += u.rs * dt;
    }
    if (s.age >= s.life) { for (const sp of s.sprites) { scene.remove(sp); sp.material.dispose(); } smokes.splice(i, 1); }
  }
}
const _sc = new V3();
function smokeBlocks(o, d, len) {
  for (const s of smokes) {
    if (s.r < 1.5) continue;
    _sc.set(s.pos.x - o.x, s.pos.y + 1.5 - o.y, s.pos.z - o.z);
    const t = clamp(_sc.dot(d), 0, len), dx = _sc.x - d.x * t, dy = _sc.y - d.y * t, dz = _sc.z - d.z * t;
    if (dx * dx + dy * dy * 0.6 + dz * dz < (s.r * 0.85) ** 2) return true;
  }
  return false;
}
function smokeDensityAt(p) {
  let m = 0;
  for (const s of smokes) { if (s.r < 0.5) continue; const d = Math.hypot(p.x - s.pos.x, (p.y - s.pos.y - 1.5) * 1.3, p.z - s.pos.z); m = Math.max(m, clamp(1 - d / s.r, 0, 1)); }
  return m;
}
function clearSmokes() { for (const s of smokes) for (const sp of s.sprites) { scene.remove(sp); sp.material.dispose(); } smokes.length = 0; }
