'use strict';
// ======================================================================
//  畫面後製 (HDR):場景先畫到浮點緩衝,再做泛光、太陽眩光、曝光適應、ACES 色調映射、調色、暗角、底片顆粒
//  另外:環境偵測 (室內/戶外,畫面曝光與音效殘響共用)、空氣中的浮塵與貼地飄沙
// ======================================================================
const ENV = { indoor: 0, roof: 0, close: 0, t: 0, sunVis: 1 };
const _envO = new V3(), _envDirs = [0, 1, 2, 3, 4, 5].map(i => new V3(Math.cos(i * TAU / 6), 0.12, Math.sin(i * TAU / 6)).normalize()), _up = new V3(0, 1, 0);
function updateEnv(dt) {
  ENV.t -= dt;
  if (ENV.t <= 0) {
    ENV.t = 0.2; _envO.copy(camera.position);
    const up = rayWorld(_envO, _up, 14); ENV.roof = up ? 1 : 0;
    let c = 0; for (const d of _envDirs) { const h = rayWorld(_envO, d, 16); c += h ? 1 - h.t / 16 : 0; }
    ENV.close = c / 6;
    ENV.target = ENV.roof ? 0.55 + 0.45 * ENV.close : 0.3 * ENV.close * ENV.close;
    ENV.sunT = rayWorld(_envO, SUN_DIR, 300) ? 0 : 1;
  }
  ENV.indoor += ((ENV.target || 0) - ENV.indoor) * Math.min(1, dt * 3);
  ENV.sunVis += ((ENV.sunT == null ? 1 : ENV.sunT) - ENV.sunVis) * Math.min(1, dt * 9);
}
// 空氣中的浮塵 (陽光下的微粒) 與貼地飄沙
let _moteT = 0, _wispT = 0;
const WIND = new V3(0.9, 0, 0.35).normalize(), _ap = new V3(), _av = new V3();
function updateAtmos(dt) {
  if (!PS.soft) return;
  const c = camera.position, out = 1 - ENV.roof * 0.8;
  _moteT += dt * 16 * out;
  while (_moteT > 1) {
    _moteT -= 1;
    _ap.set(c.x + rand(-9, 9), c.y + rand(-1.3, 2.6), c.z + rand(-9, 9));
    _av.copy(WIND).multiplyScalar(rand(0.1, 0.45)); _av.y = rand(-0.05, 0.08);
    PS.soft.spawn(_ap, _av, [1.0, 0.93, 0.78], rand(3, 6), 0.03, 0.05, rand(0.06, 0.13), 0, 0, rand(-0.5, 0.5));
  }
  if (BSPW) return;
  _wispT += dt * 1.3 * out;
  while (_wispT > 1) {
    _wispT -= 1;
    const a = rand(0, TAU), r = rand(7, 30);
    _ap.set(c.x + Math.cos(a) * r, 0.12, c.z + Math.sin(a) * r);
    if (!boxFree(_ap.x, _ap.z, 0.6, 0.1, 0.8)) continue;
    _av.copy(WIND).multiplyScalar(rand(1.6, 3.4)); _av.y = rand(0.05, 0.3);
    PS.soft.spawn(_ap, _av, [0.86, 0.76, 0.58], rand(2.2, 3.8), 0.9, 3.2, rand(0.03, 0.055), 0, 0.15, rand(-0.4, 0.4));
  }
}

const POST_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const POST_BRIGHT = `
uniform sampler2D t; uniform vec2 px; uniform float thr; varying vec2 vUv;
void main(){
  vec3 c = (texture2D(t, vUv + px * vec2(-0.5, -0.5)).rgb + texture2D(t, vUv + px * vec2(0.5, -0.5)).rgb + texture2D(t, vUv + px * vec2(-0.5, 0.5)).rgb + texture2D(t, vUv + px * vec2(0.5, 0.5)).rgb) * 0.25;
  c = min(c, vec3(24.0));
  float l = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(c * max(0.0, l - thr) / max(l, 1e-4), 1.0);
}`;
const POST_BLUR = `
uniform sampler2D t; uniform vec2 dir; varying vec2 vUv;
void main(){
  vec3 c = texture2D(t, vUv).rgb * 0.227027;
  c += (texture2D(t, vUv + dir * 1.3846).rgb + texture2D(t, vUv - dir * 1.3846).rgb) * 0.316216;
  c += (texture2D(t, vUv + dir * 3.2308).rgb + texture2D(t, vUv - dir * 3.2308).rgb) * 0.070270;
  gl_FragColor = vec4(c, 1.0);
}`;
const POST_COPY = `uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb, 1.0); }`;
const POST_FINAL = `
uniform sampler2D tMain, tB1, tB2, tB3; uniform float exposure, bloom, time, hurt, sat, aspect, sunI; uniform vec3 sunPos; uniform vec2 res; varying vec2 vUv;
vec3 RRTAndODTFit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 color){
  const mat3 IN = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 OUT = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  color = IN * color; color = RRTAndODTFit(color); color = OUT * color; return clamp(color, 0.0, 1.0);
}
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 d = vUv - 0.5; float ca = 0.0012 + hurt * 0.012;
  vec3 c = vec3(texture2D(tMain, vUv + d * ca).r, texture2D(tMain, vUv).g, texture2D(tMain, vUv - d * ca).b);
  vec3 b = texture2D(tB1, vUv).rgb * 0.5 + texture2D(tB2, vUv).rgb * 0.3 + texture2D(tB3, vUv).rgb * 0.25;
  c += b * bloom;
  // 太陽眩光:光暈 + 橫向拉絲 + 整體泛白
  vec2 sd = vUv - sunPos.xy; sd.x *= aspect; float r = length(sd);
  float g = exp(-r * r * 60.0) * 1.1 + exp(-r * 5.5) * 0.2 + exp(-abs(sd.y) * 70.0) * exp(-abs(sd.x) * 2.5) * 0.22;
  c += vec3(1.0, 0.88, 0.68) * g * sunPos.z * sunI;
  c = aces(c * exposure / 0.6);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, sat);
  c = (c - 0.5) * 1.05 + 0.5;
  c *= mix(vec3(1.0), vec3(1.035, 1.0, 0.955), smoothstep(0.15, 0.8, l));   // 亮部偏暖
  c += vec3(-0.004, 0.0, 0.012) * (1.0 - smoothstep(0.0, 0.35, l));          // 暗部微偏冷
  c *= 1.0 - smoothstep(0.25, 0.95, dot(d, d) * 1.9) * 0.42;                 // 暗角
  c = mix(c, vec3(c.r * 1.2, c.g * 0.55, c.b * 0.5), hurt * smoothstep(0.08, 0.5, dot(d, d)) * 0.55);
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  c += (hash(vUv * res + fract(time) * 91.7) - 0.5) * 0.022;
  gl_FragColor = vec4(c, 1.0);
}`;

const POST = {
  ok: false, hi: true, rt: null, lv: [], scene: null, cam: null, quad: null, exposure: 1, sat: 1, m: {},
  init() {
    if (!HDR_OK) return;
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const mk = (fs, u) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: POST_VS, fragmentShader: fs, depthTest: false, depthWrite: false });
    this.m.bright = mk(POST_BRIGHT, { t: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: 2.3 } });
    this.m.blur = mk(POST_BLUR, { t: { value: null }, dir: { value: new THREE.Vector2() } });
    this.m.copy = mk(POST_COPY, { t: { value: null } });
    this.m.final = mk(POST_FINAL, { tMain: { value: null }, tB1: { value: null }, tB2: { value: null }, tB3: { value: null }, exposure: { value: 1 }, bloom: { value: 0.55 }, time: { value: 0 }, hurt: { value: 0 }, sat: { value: 1.08 }, aspect: { value: 1 }, sunI: { value: 1 }, sunPos: { value: new V3(0.5, 0.5, 0) }, res: { value: new THREE.Vector2() } });
    this.ok = true;
    this.resize();
  },
  resize() {
    if (!this.ok) return;
    const s = renderer.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(8, s.x), h = Math.max(8, s.y), gl = renderer.getContext();
    if (this.rt) { this.rt.dispose(); for (const l of this.lv) { l.a.dispose(); l.b.dispose(); } }
    const opt = d => ({ type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: d, stencilBuffer: false });
    const tryRT = make => { const r = make(); renderer.setRenderTarget(r); const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); renderer.setRenderTarget(null); if (st === gl.FRAMEBUFFER_COMPLETE) return r; r.dispose(); return null; };
    this.rt = (this.hi && tryRT(() => { const r = new THREE.WebGLMultisampleRenderTarget(w, h, opt(true)); r.samples = 4; return r; })) || tryRT(() => new THREE.WebGLRenderTarget(w, h, opt(true)));
    if (!this.rt) { const o = opt(true); o.type = THREE.UnsignedByteType; this.rt = new THREE.WebGLRenderTarget(w, h, o); this.ldr = true; }
    this.lv = [];
    for (let i = 0; i < 3; i++) {
      const lw = Math.max(4, w >> (i + 2)), lh = Math.max(4, h >> (i + 2)), o = opt(false); if (this.ldr) o.type = THREE.UnsignedByteType;
      this.lv.push({ a: new THREE.WebGLRenderTarget(lw, lh, o), b: new THREE.WebGLRenderTarget(lw, lh, o), w: lw, h: lh });
    }
    const o = opt(false); if (this.ldr) o.type = THREE.UnsignedByteType;
    if (this.half) this.half.dispose();
    this.half = new THREE.WebGLRenderTarget(Math.max(4, w >> 1), Math.max(4, h >> 1), o);
    this.w = w; this.h = h;
  },
  pass(mat, target) { this.quad.material = mat; renderer.setRenderTarget(target); renderer.render(this.scene, this.cam); },
  render(drawVM, dt) {
    const R = renderer, m = this.m;
    R.setRenderTarget(this.rt); R.clear();
    R.render(scene, camera);
    if (drawVM) { R.clearDepth(); R.render(vmScene, vmCam); }
    const U = m.final.uniforms, playing = inGame() && player;
    if (this.hi) {
      // 泛光:亮部 → 逐級縮小並模糊
      m.bright.uniforms.t.value = this.rt.texture; m.bright.uniforms.px.value.set(1 / this.w, 1 / this.h); this.pass(m.bright, this.half);
      let src = this.half.texture;
      for (const l of this.lv) {
        m.copy.uniforms.t.value = src; this.pass(m.copy, l.a);
        m.blur.uniforms.t.value = l.a.texture; m.blur.uniforms.dir.value.set(1 / l.w, 0); this.pass(m.blur, l.b);
        m.blur.uniforms.t.value = l.b.texture; m.blur.uniforms.dir.value.set(0, 1 / l.h); this.pass(m.blur, l.a);
        src = l.a.texture;
      }
    }
    // 曝光適應:進入室內/暗處時慢慢變亮
    const tgt = playing ? (BSPW ? clamp(0.8 / Math.max(0.2, _vmLight), 0.95, 1.6) : 1 + 0.38 * ENV.indoor) : 1;
    this.exposure += (tgt - this.exposure) * Math.min(1, dt * (tgt > this.exposure ? 0.9 : 2.2));
    const dead = playing && !player.alive, low = playing && player.alive && player.hp <= 25;
    const st = dead ? 0.35 : low ? 0.72 : 1.08; this.sat += (st - this.sat) * Math.min(1, dt * 3);
    // 太陽在畫面上的位置
    const sp = U.sunPos.value; sp.copy(camera.position).addScaledVector(SUN_DIR, 500).project(camera);
    const front = sp.z < 1 && Math.abs(sp.x) < 1.6 && Math.abs(sp.y) < 1.6;
    sp.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5, front ? (playing ? ENV.sunVis : 1) : 0);
    U.tMain.value = this.rt.texture; U.tB1.value = this.lv[0].a.texture; U.tB2.value = this.lv[1].a.texture; U.tB3.value = this.lv[2].a.texture;
    U.bloom.value = this.hi ? 0.55 : 0; U.exposure.value = this.exposure; U.sat.value = this.sat; U.time.value = performance.now() / 1000;
    U.hurt.value = playing ? HUD.dmgT : 0; U.aspect.value = this.w / this.h; U.res.value.set(this.w, this.h);
    U.sunI.value = camera.fov < 40 ? 0.5 : 1;
    this.pass(m.final, null);
  },
};
