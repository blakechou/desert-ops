'use strict';
// ======================================================================
//  寫實爆炸:立體火球 (雜訊位移的球體,由白熱 → 橘紅 → 黑煙並逐漸溶解)、
//  衝擊波、往上噴的土柱、會彈跳翻滾的碎石、持續上升的煙柱
// ======================================================================
const BOOM = { puffs: [], shocks: [], rocks: null, rk: [], ready: false };
const BOOM_NOISE = `
float bh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float bn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(bh(i), bh(i + vec3(1,0,0)), f.x), mix(bh(i + vec3(0,1,0)), bh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(bh(i + vec3(0,0,1)), bh(i + vec3(1,0,1)), f.x), mix(bh(i + vec3(0,1,1)), bh(i + vec3(1,1,1)), f.x), f.y), f.z); }
float bfbm(vec3 p){ return bn(p) * 0.55 + bn(p * 2.03) * 0.28 + bn(p * 4.1) * 0.17; }`;
const BOOM_VS = `
uniform float seed, tt; varying vec3 vP; varying vec3 vN; varying vec3 vV;
${BOOM_NOISE}
void main(){
  vec3 p = position; float d = bfbm(p * 1.6 + seed + vec3(0.0, -tt * 0.6, 0.0));
  p += normal * (d - 0.45) * 0.8;
  vP = position; vN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(p, 1.0); vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp; }`;
const BOOM_FS = `
uniform float seed, tt, heat, diss, alpha, dark, lum; uniform vec3 sunD, amb, sunC; varying vec3 vP; varying vec3 vN; varying vec3 vV;
${BOOM_NOISE}
void main(){
  float n = bfbm(vP * 2.2 + seed + vec3(0.0, -tt * 0.9, 0.0));
  float fres = clamp(dot(normalize(vN), vV), 0.0, 1.0);
  float a = smoothstep(diss, diss + 0.3, n * 0.55 + fres * 0.65) * smoothstep(0.02, 0.55, fres) * alpha;
  if (a < 0.01) discard;
  // 火:中心 (正對鏡頭) 越熱越白,雜訊的亮處更亮
  float h = clamp(heat * (0.55 + n * 0.9) * (0.5 + fres * 0.7), 0.0, 1.0);
  vec3 fire = mix(vec3(2.2, 0.55, 0.08), vec3(4.0, 2.6, 1.1), smoothstep(0.4, 1.0, h)) * smoothstep(0.05, 0.35, h);
  // 煙:受陽光照的一面較亮,被火從裡面照亮時帶橘色
  float lit = clamp(dot(normalize(vN), sunD) * 0.5 + 0.5, 0.0, 1.0);
  vec3 smoke = vec3(dark * 1.05, dark, dark * 0.92) * (0.75 + 0.45 * lit) * (0.75 + n * 0.45) * lum + vec3(0.6, 0.22, 0.05) * heat * 0.8;
  vec3 c = mix(smoke, fire, smoothstep(0.12, 0.45, h));
  gl_FragColor = vec4(c, a);${LIN_OUT} }`;
const BOOM_SHOCK_FS = `
uniform float alpha; varying vec3 vP; varying vec3 vN; varying vec3 vV;
void main(){ float fres = 1.0 - clamp(dot(normalize(vN), vV), 0.0, 1.0); float a = pow(fres, 6.0) * alpha; if (a < 0.01) discard;
  gl_FragColor = vec4(vec3(1.0, 0.9, 0.75) * 0.9, a);${LIN_OUT} }`;

function boomInit() {
  if (BOOM.ready) return;
  BOOM.ready = true;
  const geo = new THREE.IcosahedronGeometry(1, 3), shGeo = new THREE.SphereGeometry(1, 24, 14);
  const base = new THREE.ShaderMaterial({
    uniforms: { seed: { value: 0 }, tt: { value: 0 }, heat: { value: 1 }, diss: { value: 0 }, alpha: { value: 1 }, dark: { value: 0.2 }, lum: FX_LUM, sunD: { value: SUN_DIR }, amb: { value: new V3(0.45, 0.47, 0.5) }, sunC: { value: new V3(0.9, 0.85, 0.75) } },
    vertexShader: BOOM_VS, fragmentShader: BOOM_FS, transparent: true, depthWrite: false,
  });
  for (let i = 0; i < 44; i++) {
    const m = new THREE.Mesh(geo, base.clone()); m.visible = false; m.frustumCulled = false; m.renderOrder = 4; scene.add(m);
    BOOM.puffs.push({ m, life: 0, L: 1, vel: new V3(), s0: 1, s1: 2, h0: 1, hT: 0.35, delay: 0, dark: 0.2, rise: 0 });
  }
  const shMat = new THREE.ShaderMaterial({ uniforms: { alpha: { value: 0 }, seed: { value: 0 }, tt: { value: 0 } }, vertexShader: BOOM_VS.replace('p += normal * (d - 0.45) * 0.8;', ''), fragmentShader: BOOM_SHOCK_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(shGeo, shMat.clone()); m.visible = false; m.renderOrder = 6; scene.add(m); BOOM.shocks.push({ m, t: 1 }); }
  // 碎石:一個實例化網格
  const rg = new THREE.IcosahedronGeometry(1, 0), rm = std({ color: 0x5a5048, roughness: 0.95 });
  BOOM.rocks = new THREE.InstancedMesh(rg, rm, 140); BOOM.rocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  BOOM.rocks.castShadow = true; BOOM.rocks.frustumCulled = false; BOOM.rocks.count = 0; scene.add(BOOM.rocks);
  for (let i = 0; i < 140; i++) BOOM.rk.push({ p: new V3(), v: new V3(), r: new THREE.Euler(), w: new V3(), s: 0.05, life: 0, gy: 0 });
}
// 地圖切換會清掉場景物件:重建前先確認還在場景裡
function boomEnsure() {
  if (BOOM.ready && BOOM.rocks.parent === scene) return;
  if (BOOM.ready) { for (const p of BOOM.puffs) scene.add(p.m); for (const s of BOOM.shocks) scene.add(s.m); scene.add(BOOM.rocks); return; }
  boomInit();
}
function boomPuff(p, o) {
  const P = BOOM.puffs.find(q => q.life <= 0) || BOOM.puffs.reduce((a, b) => (a.life / a.L < b.life / b.L ? a : b));
  P.m.position.copy(p); P.vel.copy(o.v); P.L = P.life = o.L; P.s0 = o.s0; P.s1 = o.s1; P.h0 = o.h; P.hT = o.hT || 0.35; P.delay = o.delay || 0; P.dark = o.dark || 0.2; P.rise = o.rise || 0;
  const U = P.m.material.uniforms; U.seed.value = Math.random() * 50; U.dark.value = P.dark;
  P.m.scale.setScalar(o.s0); P.m.rotation.set(Math.random() * 6, Math.random() * 6, 0); P.m.visible = P.delay <= 0;
}
// 對外:在 p 產生一次爆炸 (k = 規模)
function boomFx(p, k = 1) {
  boomEnsure(); for (const q of BOOM.puffs) q.m.material.uniforms.lum = FX_LUM;   // 複製材質時會斷開共用
  const gy = groundAt(p.x, p.z, p.y + 0.5), onGround = p.y - gy < 1.5, q = new V3();
  // 火球:幾團互相重疊、往外往上推開
  const nf = Math.round(7 * k + 1);
  for (let i = 0; i < nf; i++) {
    const v = new V3(rand(-1, 1), rand(0.1, 1.3), rand(-1, 1)).normalize().multiplyScalar(rand(3, 8) * k);
    q.copy(p).add(new V3(rand(-0.5, 0.5), rand(0, 0.6), rand(-0.5, 0.5)).multiplyScalar(k));
    boomPuff(q, { v, L: rand(2.2, 3.2), s0: 0.45 * k, s1: rand(1.5, 2.3) * k, h: 1, hT: rand(0.5, 0.8), dark: rand(0.45, 0.58), rise: 1.2 });
  }
  // 之後慢慢上升、越飄越大的煙柱
  for (let i = 0; i < Math.round(4 * k); i++) {
    q.copy(p).add(new V3(rand(-0.8, 0.8), rand(0.5, 1.5), rand(-0.8, 0.8)));
    boomPuff(q, { v: new V3(rand(-0.4, 0.4), rand(1.2, 2.6), rand(-0.4, 0.4)), L: rand(6, 9), s0: 1.0 * k, s1: rand(4, 5.5) * k, h: 0.35, hT: 0.6, delay: rand(0.15, 0.5), dark: rand(0.55, 0.68), rise: 0.4 });
  }
  // 衝擊波
  const S = BOOM.shocks.find(s => s.t >= 1) || BOOM.shocks[0]; S.t = 0; S.k = k; S.m.position.copy(p); S.m.visible = true;
  // 白熱閃光 + 火花
  PS.fire.spawn(p, new V3(), [1, 0.92, 0.75], 0.12, 1.2 * k, 5.5 * k, 1, 0, 0);
  for (let i = 0; i < 40; i++) { const v = rv3(1).normalize().multiplyScalar(rand(8, 22)); v.y = Math.abs(v.y) + 2; PS.add.spawn(p, v, [1, 0.7, 0.3], rand(0.3, 0.9), 0.07, 0.02, 1, 0.9, 0.3); }
  if (onGround) {
    // 土柱:往上噴的泥土 (再落下) + 貼地往外推的塵浪
    for (let i = 0; i < 26; i++) { const v = new V3(rand(-2.5, 2.5), rand(7, 15), rand(-2.5, 2.5)).multiplyScalar(k); const l = rand(0.2, 0.32); PS.soft.spawn(p, v, [l * 1.1, l * 0.95, l * 0.75], rand(1.4, 2.4), 0.4 * k, rand(1.6, 2.6) * k, 0.9, 0.9, 0.6, rand(-1, 1)); }
    for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, v = new V3(Math.cos(a) * rand(7, 11), rand(0.3, 1.2), Math.sin(a) * rand(7, 11)).multiplyScalar(k); PS.soft.spawn(_pv2.set(p.x, gy + 0.3, p.z), v, [0.7, 0.62, 0.5], rand(1.5, 2.6), 0.6 * k, rand(2.5, 3.8) * k, 0.55, 0, 2.2); }
    // 碎石
    let n = Math.round(24 * k);
    for (const r of BOOM.rk) {
      if (n <= 0) break; if (r.life > 0) continue; n--;
      r.p.set(p.x + rand(-0.4, 0.4), gy + 0.2, p.z + rand(-0.4, 0.4)); r.v.set(rand(-1, 1), rand(0.6, 1.6), rand(-1, 1)).normalize().multiplyScalar(rand(5, 13) * k);
      r.w.set(rand(-15, 15), rand(-15, 15), rand(-15, 15)); r.s = rand(0.04, 0.13) * Math.sqrt(k); r.life = rand(2.5, 4); r.gy = gy;
    }
  }
}
const _boM = new THREE.Matrix4(), _boQ = new THREE.Quaternion(), _boS = new V3();
function boomTick(dt) {
  if (!BOOM.ready) return;
  for (const P of BOOM.puffs) {
    if (P.life <= 0) continue;
    if (P.delay > 0) { P.delay -= dt; if (P.delay <= 0) P.m.visible = true; continue; }
    P.life -= dt; if (P.life <= 0) { P.m.visible = false; continue; }
    const age = P.L - P.life, t = age / P.L, U = P.m.material.uniforms;
    P.vel.multiplyScalar(Math.max(0, 1 - dt * 2.2)); P.vel.y += P.rise * dt;
    P.m.position.addScaledVector(P.vel, dt);
    P.m.scale.setScalar(P.s0 + (P.s1 - P.s0) * (0.75 * (1 - Math.exp(-age * 7)) + 0.25 * t));
    P.m.rotation.y += dt * 0.2;
    U.tt.value = age; U.heat.value = P.h0 * (1 - sst(P.hT * 0.35, P.hT, age));
    U.diss.value = -0.25 + Math.pow(t, 1.4) * 1.15; U.alpha.value = Math.min(1, age / 0.05) * (0.8 - 0.4 * t);
  }
  for (const S of BOOM.shocks) {
    if (S.t >= 1) continue;
    S.t = Math.min(1, S.t + dt / 0.22); S.m.scale.setScalar((0.5 + 7 * Math.sqrt(S.t)) * S.k); S.m.material.uniforms.alpha.value = (1 - S.t) * (1 - S.t) * 0.22;
    if (S.t >= 1) S.m.visible = false;
  }
  let k = 0; const R = BOOM.rocks;
  for (const r of BOOM.rk) {
    if (r.life <= 0) continue;
    r.life -= dt; r.v.y -= G * dt; r.p.addScaledVector(r.v, dt);
    if (r.p.y < r.gy + r.s) { r.p.y = r.gy + r.s; r.v.y *= -0.35; r.v.x *= 0.6; r.v.z *= 0.6; r.w.multiplyScalar(0.6); }
    r.r.x += r.w.x * dt; r.r.y += r.w.y * dt; r.r.z += r.w.z * dt;
    const s = r.s * Math.min(1, r.life / 0.5);
    _boM.compose(r.p, _boQ.setFromEuler(r.r), _boS.set(s, s * 0.7, s * 0.9)); R.setMatrixAt(k++, _boM);
  }
  R.count = k; if (k) R.instanceMatrix.needsUpdate = true;
}
function boomClear() { for (const P of BOOM.puffs) { P.life = 0; P.m.visible = false; } for (const S of BOOM.shocks) { S.t = 1; S.m.visible = false; } for (const r of BOOM.rk) r.life = 0; if (BOOM.rocks) BOOM.rocks.count = 0; }
