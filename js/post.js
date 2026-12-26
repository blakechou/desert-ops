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
  if (!PS.soft || (isZm() && zmCh().atmos === 'storm')) return;
  const c = camera.position, out = 1 - ENV.roof * 0.8;
  _moteT += dt * 16 * out;
  while (_moteT > 1) {
    _moteT -= 1;
    _ap.set(c.x + rand(-9, 9), c.y + rand(-1.3, 2.6), c.z + rand(-9, 9));
    _av.copy(WIND).multiplyScalar(rand(0.1, 0.45)); _av.y = rand(-0.05, 0.08);
    PS.soft.spawn(_ap, _av, [1.0, 0.93, 0.78], rand(3, 6), 0.03, 0.05, rand(0.06, 0.13), 0, 0, rand(-0.5, 0.5));
  }
  if (BSPW) return;
  const mist = isZm() && zmCh().atmos === 'dawn';
  _wispT += dt * 1.3 * out;
  while (_wispT > 1) {
    _wispT -= 1;
    const a = rand(0, TAU), r = rand(7, 30);
    _ap.set(c.x + Math.cos(a) * r, 0.12, c.z + Math.sin(a) * r);
    if (!boxFree(_ap.x, _ap.z, 0.6, 0.1, 0.8)) continue;
    _av.copy(WIND).multiplyScalar(rand(1.6, 3.4)); _av.y = rand(0.05, 0.3);
    PS.soft.spawn(_ap, _av, mist ? [0.59, 0.67, 0.75] : [0.86, 0.76, 0.58], rand(2.2, 3.8), 0.9, mist ? 5 : 3.2, rand(0.03, 0.055), 0, 0.15, rand(-0.4, 0.4));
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
uniform sampler2D tMain, tB1, tB2, tB3; uniform float exposure, bloom, time, hurt, sat, aspect, sunI, cine, grit; uniform vec3 sunPos; uniform vec2 res; uniform float fxAll; varying vec2 vUv;
float luma(vec3 c){ return dot(min(c, vec3(4.0)), vec3(0.299, 0.587, 0.114)); }
vec3 RRTAndODTFit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 color){
  const mat3 IN = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 OUT = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  color = IN * color; color = RRTAndODTFit(color); color = OUT * color; return clamp(color, 0.0, 1.0);
}
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 d = vUv - 0.5; float ca = 0.00006 + hurt * 0.010 + cine * dot(d, d) * 0.0042;
  vec3 c = vec3(texture2D(tMain, vUv + d * ca).r, texture2D(tMain, vUv).g, texture2D(tMain, vUv - d * ca).b);
  // 手和槍的邊緣抗鋸齒 (alpha = 1 的地方;場景在合成時已經做過)。取代很吃顯示卡的 4 倍多重取樣
  vec2 px = 1.0 / res;
  vec4 NW = texture2D(tMain, vUv + vec2(-1.0, -1.0) * px), NE = texture2D(tMain, vUv + vec2(1.0, -1.0) * px), SW = texture2D(tMain, vUv + vec2(-1.0, 1.0) * px), SE = texture2D(tMain, vUv + px), MM = texture2D(tMain, vUv);
  if (max(fxAll, max(MM.a, max(max(NW.a, NE.a), max(SW.a, SE.a)))) > 0.5) {
    float a = luma(NW.rgb), b = luma(NE.rgb), e = luma(SW.rgb), f = luma(SE.rgb), m = luma(MM.rgb), lo = min(m, min(min(a, b), min(e, f))), hi = max(m, max(max(a, b), max(e, f)));
    if (hi - lo > max(0.012, hi * 0.11)) {
      vec2 dir = vec2(-((a + b) - (e + f)), (a + e) - (b + f)); dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + max((a + b + e + f) * 0.03125, 0.0078125)), -8.0, 8.0) * px;
      vec3 A = 0.5 * (texture2D(tMain, vUv - dir / 6.0).rgb + texture2D(tMain, vUv + dir / 6.0).rgb), B = A * 0.5 + 0.25 * (texture2D(tMain, vUv - dir * 0.5).rgb + texture2D(tMain, vUv + dir * 0.5).rgb);
      float l = luma(B); c = (l < lo || l > hi) ? A : B;
    }
  }
  vec3 b = texture2D(tB1, vUv).rgb * 0.5 + texture2D(tB2, vUv).rgb * 0.3 + texture2D(tB3, vUv).rgb * 0.25;
  c += b * bloom + texture2D(tB2, vUv).rgb * vec3(0.12, 0.03, 0.0) * bloom;   // 底片暈光 (亮部外圍泛紅)
  if (cine > 0.0) {   // 變形鏡頭的橫向拉絲
    vec3 sk = vec3(0.0); for (int i = -5; i <= 5; i++) { float o = float(i); sk += max(texture2D(tB2, vUv + vec2(o * 0.022, 0.0)).rgb - 0.05, 0.0) * exp(-o * o * 0.09); }
    c += sk * vec3(0.045, 0.062, 0.10) * cine * bloom;
  }
  // 太陽眩光:光暈 + 橫向拉絲 + 整體泛白
  vec2 sd = vUv - sunPos.xy; sd.x *= aspect; float r = length(sd);
  float g = exp(-r * r * 60.0) * 1.1 + exp(-r * 5.5) * 0.2 + exp(-abs(sd.y) * 70.0) * exp(-abs(sd.x) * 2.5) * 0.22;
  c += vec3(1.0, 0.88, 0.68) * g * sunPos.z * sunI;
  c = aces(c * exposure / 0.66);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, sat);
  // 電影調色:柔和 S 曲線 + 暗部青綠、亮部琥珀的分離色調 + 稍微抬起的黑位
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.20);
  c *= mix(vec3(1.0), vec3(1.028, 1.0, 0.965), smoothstep(0.2, 0.85, l));
  c *= mix(vec3(0.96, 1.015, 1.07), vec3(1.0), smoothstep(0.0, 0.4, l));
  if (cine > 0.0) {
    // 屍潮求生底片:壓低中間調彩度但保留血紅,暗部偏冷青、皮膚與火光偏暖,對比更重
    float L = dot(c, vec3(0.2126, 0.7152, 0.0722)), red = smoothstep(0.03, 0.22, c.r - max(c.g, c.b) * 1.25);
    vec3 g = mix(vec3(L), c, mix(mix(0.74, 0.62, grit), mix(1.16, 1.22, grit), red));
    g = mix(g, g * g * (3.0 - 2.0 * g), 0.42 + 0.16 * grit * smoothstep(0.04, 0.3, L));
    g *= mix(vec3(0.80, 1.0, 1.12), vec3(1.07, 1.0, 0.90), smoothstep(0.02, 0.42, L));
    if (grit > 0.0) {   // 戰地底片 (屍潮求生):漂白效果 — 銀鹽留在底片上,反差硬、顏色淡;亮部壓下來一點
      float L2 = dot(g, vec3(0.2126, 0.7152, 0.0722)); vec3 ov = mix(2.0 * g * L2, 1.0 - 2.0 * (1.0 - g) * (1.0 - L2), step(0.5, L2));
      g = mix(g, ov, 0.26 * grit * smoothstep(0.03, 0.3, L2)); g += vec3(0.006, 0.0085, 0.0105) * grit * (1.0 - smoothstep(0.0, 0.12, L2));   // 暗部留一點細節,不要壓成純黑
      g = mix(g, g / (1.0 + 0.16 * g), grit);
    }
    c = mix(c, g, cine);
  }
  c = c * 0.991 + 0.004;
  c *= 1.0 - smoothstep(0.25, 0.95, dot(d, d) * 1.9) * (0.28 + cine * 0.26);                 // 暗角
  c = mix(c, vec3(c.r * 1.2, c.g * 0.55, c.b * 0.5), hurt * smoothstep(0.08, 0.5, dot(d, d)) * 0.55);
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  c += (hash(vUv * res + fract(time) * 91.7) - 0.5) * (0.005 + cine * 0.030 * (1.0 - smoothstep(0.0, 0.7, l)));
  gl_FragColor = vec4(c, 1.0);
}`;

// ---- 環境光遮蔽 (SAO):由深度重建位置與法線,在半徑內取樣,牆角、接地處、物體下方變暗 ----
const POST_AO = `
uniform sampler2D tDepth; uniform mat4 projInv; uniform vec2 res; uniform float rad, projScale, inten; varying vec2 vUv;
vec3 vpos(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 p = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  float d0 = texture2D(tDepth, vUv).x;
  if (d0 >= 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 P = vpos(vUv);
  vec2 px = 1.0 / res;
  vec3 pr = vpos(vUv + vec2(px.x, 0.0)) - P, pl = P - vpos(vUv - vec2(px.x, 0.0));
  vec3 pu = vpos(vUv + vec2(0.0, px.y)) - P, pd = P - vpos(vUv - vec2(0.0, px.y));
  vec3 dx = abs(pr.z) < abs(pl.z) ? pr : pl, dy = abs(pu.z) < abs(pd.z) ? pu : pd;
  vec3 N = normalize(cross(dx, dy));
  float ssR = rad * projScale / -P.z;          // 取樣半徑 (像素)
  float R = rad * min(1.0, 90.0 / ssR); ssR = min(ssR, 90.0);
  float ang = hash(gl_FragCoord.xy) * 6.2831853, sum = 0.0;
  const int NS = 12;
  for (int i = 0; i < NS; i++) {
    float a = (float(i) + 0.5) / float(NS);
    float th = a * 6.2831853 * 3.0 + ang;      // 三圈螺旋
    vec2 off = vec2(cos(th), sin(th)) * a * ssR * px;
    vec2 suv = vUv + off; if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) continue;
    vec3 v = vpos(suv) - P;
    float vv = dot(v, v), vn = dot(v, N);
    float f = max(R * R - vv, 0.0);
    sum += f * f * f * max((vn - 0.035 - 0.004 * -P.z) / (0.01 + vv), 0.0);
  }
  float ao = max(0.0, 1.0 - sum * inten * 5.0 / (pow(R, 6.0) * float(NS)));
  ao = mix(ao, 1.0, smoothstep(45.0, 110.0, -P.z));   // 遠處不做
  gl_FragColor = vec4(vec3(ao), 1.0);
}`;
// 保留邊緣的模糊 (深度差大就不混)
const POST_AOBLUR = `
uniform sampler2D tAO, tDepth; uniform vec2 dir; uniform float near, far; varying vec2 vUv;
float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
void main(){
  float z0 = lin(texture2D(tDepth, vUv).x), sum = 0.0, wsum = 0.0;
  for (int i = -3; i <= 3; i++) {
    vec2 uv = vUv + dir * float(i) * 1.5;
    float w = exp(-float(i * i) / 8.0) * exp(-abs(lin(texture2D(tDepth, uv).x) - z0) / (0.08 * z0 + 0.05) * 3.0);
    sum += texture2D(tAO, uv).r * w; wsum += w;
  }
  gl_FragColor = vec4(vec3(sum / max(wsum, 1e-4)), 1.0);
}`;
// 太陽光束:從畫面上每一點朝太陽方向走,累積沿途「看得到天空」的比例 (被樹葉、建築遮住的地方就形成光柱)
const POST_RAYS = `
uniform sampler2D tDepth; uniform vec2 sunUv; uniform float aspect; varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 dl = (sunUv - vUv); float L = length(dl * vec2(aspect, 1.0));
  const int NS = 28; vec2 st = dl / float(NS) * 0.85;
  vec2 uv = vUv + st * hash(gl_FragCoord.xy); float sum = 0.0, dec = 1.0;
  for (int i = 0; i < NS; i++) { uv += st; sum += (texture2D(tDepth, uv).x >= 0.99999 ? 1.0 : 0.0) * dec; dec *= 0.96; }
  float r = sum / float(NS) * exp(-L * 2.2);
  gl_FragColor = vec4(vec3(r), 1.0);
}`;
// 合成:場景 × AO,順便做 FXAA (場景緩衝沒有多重取樣)
const POST_AOMIX = `
uniform sampler2D tScene, tAO, tRays, tDepth; uniform vec2 px; uniform float useAO, rayI, hazeI; uniform vec3 sunCol, sunV; uniform mat4 projInv; varying vec2 vUv;
float luma(vec3 c){ return dot(min(c, vec3(4.0)), vec3(0.299, 0.587, 0.114)); }
void main(){
  vec3 rgbM = texture2D(tScene, vUv).rgb;
  vec3 rgbNW = texture2D(tScene, vUv + vec2(-1.0, -1.0) * px).rgb, rgbNE = texture2D(tScene, vUv + vec2(1.0, -1.0) * px).rgb;
  vec3 rgbSW = texture2D(tScene, vUv + vec2(-1.0, 1.0) * px).rgb, rgbSE = texture2D(tScene, vUv + vec2(1.0, 1.0) * px).rgb;
  float lNW = luma(rgbNW), lNE = luma(rgbNE), lSW = luma(rgbSW), lSE = luma(rgbSE), lM = luma(rgbM);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  vec3 c = rgbM;
  if (lMax - lMin > max(0.018, lMax * 0.125)) {
    vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
    float rd = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
    dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + rd), -8.0, 8.0) * px;
    vec3 A = 0.5 * (texture2D(tScene, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tScene, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
    vec3 B = A * 0.5 + 0.25 * (texture2D(tScene, vUv - dir * 0.5).rgb + texture2D(tScene, vUv + dir * 0.5).rgb);
    float lB = luma(B); c = (lB < lMin || lB > lMax) ? A : B;
  }
  // 利用抗鋸齒已讀取的鄰點，僅在低反差區補回紋理，避免亮邊。
  vec3 detail = rgbM - (rgbNW + rgbNE + rgbSW + rgbSE) * 0.25;
  float mask = 1.0 - smoothstep(0.08, 0.32, (lMax-lMin) / (lMax + 0.05));
  c = max(vec3(0.0), c + clamp(detail,-0.06,0.06)*mask*0.28);
  float ao = useAO > 0.5 ? texture2D(tAO, vUv).r : 1.0;
  // 避免接觸陰影把暗處的布料壓成純黑。
  c *= mix(0.34, 1.0, ao);
  // 大氣散射:越遠、越朝太陽方向,越被陽光染成暖色霧氣
  float dz = texture2D(tDepth, vUv).x; vec4 vp = projInv * vec4(vUv * 2.0 - 1.0, dz * 2.0 - 1.0, 1.0); vp.xyz /= vp.w;
  float dist = dz >= 0.99999 ? 0.0 : length(vp.xyz); vec3 vd = normalize(vp.xyz);
  float mu = max(dot(vd, sunV), 0.0);
  c += sunCol * (pow(mu, 6.0) * 0.9 + 0.08) * (1.0 - exp(-dist * 0.0035)) * hazeI;
  c += sunCol * texture2D(tRays, vUv).r * rayI;
  gl_FragColor = vec4(c, 0.0);   // alpha 0 = 場景 (已抗鋸齒),手和槍畫上去會變成 1
}`;

const _sunS = new V3();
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
    this.m.ao = mk(POST_AO, { tDepth: { value: null }, projInv: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2() }, rad: { value: 1.0 }, projScale: { value: 500 }, inten: { value: 1.5 } });
    this.m.aoBlur = mk(POST_AOBLUR, { tAO: { value: null }, tDepth: { value: null }, dir: { value: new THREE.Vector2() }, near: { value: 0.05 }, far: { value: 1000 } });
    this.m.aoMix = mk(POST_AOMIX, { tScene: { value: null }, tAO: { value: null }, tRays: { value: null }, tDepth: { value: null }, px: { value: new THREE.Vector2() }, useAO: { value: 1 },
      rayI: { value: 0 }, hazeI: { value: 0.6 }, sunCol: { value: new V3() }, sunV: { value: new V3() }, projInv: { value: new THREE.Matrix4() } });
    this.m.rays = mk(POST_RAYS, { tDepth: { value: null }, sunUv: { value: new THREE.Vector2() }, aspect: { value: 1 } });
    this.m.final = mk(POST_FINAL, { tMain: { value: null }, tB1: { value: null }, tB2: { value: null }, tB3: { value: null }, exposure: { value: 1 }, bloom: { value: 0.55 }, time: { value: 0 }, hurt: { value: 0 }, sat: { value: 1.08 }, aspect: { value: 1 }, sunI: { value: 1 }, cine: { value: 0 }, grit: { value: 0 }, sunPos: { value: new V3(0.5, 0.5, 0) }, res: { value: new THREE.Vector2() }, fxAll: { value: 0 } });
    this.ok = true;
    this.resize();
  },
  resize() {
    if (!this.ok) return;
    const s = renderer.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(8, s.x), h = Math.max(8, s.y), gl = renderer.getContext();
    if (this.rt) { this.rt.dispose(); for (const l of this.lv) { l.a.dispose(); l.b.dispose(); } }
    const opt = d => ({ type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: d, stencilBuffer: false });
    const tryRT = make => { const r = make(); renderer.setRenderTarget(r); const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); renderer.setRenderTarget(null); if (st === gl.FRAMEBUFFER_COMPLETE) return r; r.dispose(); return null; };
    this.rt = tryRT(() => new THREE.WebGLRenderTarget(w, h, Object.assign(opt(true), { stencilBuffer: true }))) || tryRT(() => new THREE.WebGLRenderTarget(w, h, opt(true)));   // 帶 stencil 才會配到 24 位元深度 (預設 16 位元,中低畫質遠處會閃爍)
    if (!this.rt) { const o = opt(true); o.type = THREE.UnsignedByteType; this.rt = new THREE.WebGLRenderTarget(w, h, o); this.ldr = true; }
    // 場景緩衝 (帶深度貼圖,給 AO 用);視角模型另外畫在 this.rt 上 (邊緣在 final 做抗鋸齒)
    if (this.rtS) { this.rtS.dispose(); this.rtS.depthTexture && this.rtS.depthTexture.dispose(); this.aoA.dispose(); this.aoB.dispose(); }
    this.rtS = null;
    if (this.hi && !this.ldr) {
      const r = new THREE.WebGLRenderTarget(w, h, opt(true)); r.depthTexture = new THREE.DepthTexture(w, h); r.depthTexture.type = THREE.FloatType;
      this.rtS = tryRT(() => r);
      const ao = { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false };
      this.aoA = new THREE.WebGLRenderTarget(Math.max(4, w >> 1), Math.max(4, h >> 1), ao); this.aoB = new THREE.WebGLRenderTarget(Math.max(4, w >> 1), Math.max(4, h >> 1), ao);
    }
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
    if (this.rtS && this.aoOn !== false) {
      // 1. 場景 → 帶深度的緩衝  2. 半解析度 AO + 保邊模糊  3. 合成 (含 FXAA) 到 this.rt  4. 視角模型疊上去
      R.setRenderTarget(this.rtS); R.clear(); R.render(scene, camera);
      const A = m.ao.uniforms, aw = this.aoA.width, ah = this.aoA.height;
      A.tDepth.value = this.rtS.depthTexture; A.projInv.value.copy(camera.projectionMatrixInverse); A.res.value.set(aw, ah);
      A.projScale.value = ah / (2 * Math.tan(camera.fov * Math.PI / 360)) * camera.zoom;
      this.pass(m.ao, this.aoA);
      const B = m.aoBlur.uniforms; B.tDepth.value = this.rtS.depthTexture; B.near.value = camera.near; B.far.value = camera.far;
      B.tAO.value = this.aoA.texture; B.dir.value.set(1 / aw, 0); this.pass(m.aoBlur, this.aoB);
      B.tAO.value = this.aoB.texture; B.dir.value.set(0, 1 / ah); this.pass(m.aoBlur, this.aoA);
      // 光束 (半解析度,寫到 aoB)
      const sp = _sunS.copy(camera.position).addScaledVector(SUN_DIR, 500).project(camera), facing = sp.z < 1 ? clamp(1.6 - Math.max(Math.abs(sp.x), Math.abs(sp.y)), 0, 1) : 0;
      const Rr = m.rays.uniforms; Rr.tDepth.value = this.rtS.depthTexture; Rr.sunUv.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5); Rr.aspect.value = aw / ah;
      if (facing > 0) this.pass(m.rays, this.aoB);
      const X = m.aoMix.uniforms; X.tScene.value = this.rtS.texture; X.tAO.value = this.aoA.texture; X.px.value.set(1 / this.w, 1 / this.h);
      const indoor = inGame() && player ? ENV.indoor : 0;
      X.tRays.value = this.aoB.texture; X.tDepth.value = this.rtS.depthTexture; X.projInv.value.copy(camera.projectionMatrixInverse);
      X.rayI.value = facing * 0.55 * (1 - indoor); X.hazeI.value = (BSPW ? 0.15 : (MAPDEFS[CUR_MAP] || {}).haze ?? ((!isZm() && CUR_THEME && CUR_THEME.haze) || 0.55)) * (1 - indoor * 0.7);   // 長地圖 (haze) 要壓低,不然遠處全部變灰白
      X.sunCol.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity * 0.42);
      X.sunV.value.copy(SUN_DIR).transformDirection(camera.matrixWorldInverse);
      this.pass(m.aoMix, this.rt);
      if (drawVM) { R.setRenderTarget(this.rt); R.clearDepth(); R.render(vmScene, vmCam); }
    } else {
      R.setRenderTarget(this.rt); R.clear();
      R.render(scene, camera);
      if (drawVM) { R.clearDepth(); R.render(vmScene, vmCam); }
    }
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
    const infected = playing && isZm(), film = playing ? LOOK.film() : 0;
    const tgt = playing ? (BSPW ? clamp(0.8 / Math.max(0.2, _vmLight), 0.95, 1.6) : (infected ? 1.52 : 1.34) + 0.38 * ENV.indoor) : 1;
    this.exposure += (tgt - this.exposure) * Math.min(1, dt * (tgt > this.exposure ? 0.9 : 2.2));
    const dead = playing && !player.alive, low = playing && player.alive && player.hp <= 25;
    const st = dead ? 0.35 : low ? 0.72 : playing && !BSPW ? 0.93 : playing ? 0.98 : 1.01; this.sat += (st - this.sat) * Math.min(1, dt * 3);
    // 太陽在畫面上的位置
    const sp = U.sunPos.value; sp.copy(camera.position).addScaledVector(SUN_DIR, 500).project(camera);
    const front = sp.z < 1 && Math.abs(sp.x) < 1.6 && Math.abs(sp.y) < 1.6;
    sp.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5, front ? (playing ? ENV.sunVis : 1) : 0);
    U.tMain.value = this.rt.texture; U.tB1.value = this.lv[0].a.texture; U.tB2.value = this.lv[1].a.texture; U.tB3.value = this.lv[2].a.texture;
    U.bloom.value = this.hi ? (playing && !BSPW ? 0.62 : playing ? 0.5 : 0.42) : 0; U.exposure.value = this.exposure * (infected && ZM.metro ? 0.69 * (ZM.metro.light ?? 1) : infected ? (ZM.campaign?.shade ?? 1) : 1); U.sat.value = this.sat; U.time.value = performance.now() / 1000;
    U.hurt.value = playing ? HUD.dmgT : 0; U.aspect.value = this.w / this.h; U.res.value.set(this.w, this.h); U.fxAll.value = this.hi && !(this.rtS && this.aoOn !== false) ? 1 : 0;
    U.cine.value = film; U.grit.value = infected ? 1 : 0; U.sunI.value = (camera.fov < 40 ? 0.4 : 0.76) * SKY_U.glowI.value;
    this.pass(m.final, null);
  },
};
