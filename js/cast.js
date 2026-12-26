'use strict';
// ======================================================================
//  寫實角色:Blender 以 CC0 人體底模雕塑、布料模擬並烘焙的殭屍與倖存者。
//  載入失敗時 buildActorModel 會退回程式產生的舊模型。
// ======================================================================
const CAST = {
  V: 5, names: ['m1', 'f1', 'm2', 'f2', 'riot', 'leaper', 'bloater', 'spitter', 'screamer', 'shocker', 'brute', 'mutant', 's0', 's1', 's2', 's3', 't0', 't1', 't2', 't3', 'us44', 'us44b', 'us44c', 'de44', 'de44b', 'de44c', 'h0', 'hand'],
  data: {}, mats: {}, job: null, corpses: null,
  // 一般感染者:八種服裝輪流套在四個體型上
  common: ['m1', 'm2', 'f1', 'f2', 'm2', 'f1', 'm1', 'f2'],
  // 一次最多四個角色,失敗會再試 (手機網路或伺服器忙線時不會少載)
  load() {
    if (this.job) return this.job;
    const q = this.names.slice(), work = async () => {
      for (let n; (n = q.shift());) for (let k = 0; k < 4; k++) {
        try { await this.one(n); break; } catch (e) { if (k === 3) console.warn('角色載入失敗', n, e); else await new Promise(r => setTimeout(r, 300 << k)); }
      }
    };
    return this.job = Promise.all([work(), work(), work(), work()]);
  },
  // 第一人稱的裸手與袖子 (手與袖子共用一張貼圖)
  async loadHand() {
    const base = 'assets/cast/hand', q = '?v=' + this.V, img = k => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = base + '_' + k + '.webp' + q; });
    const [buf, color, normal, mask] = await Promise.all([fetch(base + '.bin' + q).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), img('c'), img('n'), img('m')]);
    const L = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, L))), at = 4 + L;
    const geo = d => {
      const o = new THREE.BufferGeometry(), F = (T, r, k) => Float32Array.from(new T(buf, at + r[0], r[1]), x => x * k);
      o.setAttribute('position', new THREE.BufferAttribute(F(Int16Array, d.p, 1 / 32000), 3)); o.setAttribute('normal', new THREE.BufferAttribute(F(Int8Array, d.n, 1 / 127), 3)); o.setAttribute('uv', new THREE.BufferAttribute(F(Uint16Array, d.uv, 1 / 65535), 2));
      o.setIndex(new THREE.BufferAttribute(Uint16Array.from(new Uint16Array(buf, at + d.i[0], d.i[1])), 1)); return o;
    };
    const hand = geo(h.hand), arm = geo(h.arm), n = hand.attributes.position.count, I = new Uint16Array(n * 4), W = new Float32Array(n * 4), b = new Uint8Array(buf, at + h.hand.b[0], n * 3), w = new Uint8Array(buf, at + h.hand.w[0], n * 3);
    for (let i = 0; i < n; i++) { const s = w[i * 3] + w[i * 3 + 1] + w[i * 3 + 2] || 1; for (let k = 0; k < 3; k++) { I[i * 4 + k] = b[i * 3 + k]; W[i * 4 + k] = w[i * 3 + k] / s; } }
    hand.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); hand.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
    // 手腕以上收進袖子裡,轉手腕時才不會穿出來
    { const P = hand.attributes.position; for (let i = 0; i < n; i++) { const z = P.getZ(i); if (z > .056) { const k = 1 - .5 * sst(.056, .080, z); P.setXYZ(i, P.getX(i) * k, -.012 + (P.getY(i) + .012) * k, Math.min(z, .084)); } } }
    const span = [this.span(hand), this.span(arm)]; arm.scale(1, 1, 1 / h.al);
    const fit = im => { if (im.width <= 1024 || !matchMedia('(pointer: coarse)').matches) return im; const c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d').drawImage(im, 0, 0, 1024, 1024); return c; };
    const tex = (im, srgb) => { const t = new THREE.Texture(fit(im)); if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.needsUpdate = true; return t; }, T = { map: tex(color, 1), normal: tex(normal), mask: tex(mask) };
    this.data.hand = Object.assign({ span }, T); this.data.arm = Object.assign({ span: [span[1], span[1]] }, T);
    this.hand = { hand, arm, joints: h.joints, th: h.th };
  },
  // 二戰角色每人的長相與軍服:依名字固定分配,連線的每一台看到的都一樣
  ww2Var(name) { let h = 7; for (const c of name || '') h = (h * 31 + c.codePointAt(0)) >>> 0; return h % 3; },
  async one(n) {
    if (n === 'hand') return this.loadHand();
    const base = 'assets/cast/' + n, q = '?v=' + this.V;
    const img = k => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = base + '_' + k + '.webp' + q; });
    const [buf, color, normal, mask] = await Promise.all([fetch(base + '.bin' + q).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), img('c'), img('n'), img('m')]);
    const L = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, L))), at = 4 + L;
    const T = { i2: Int16Array, u2: Uint16Array, i1: Int8Array, u1: Uint8Array }, g = r => new T[r[2]](buf, at + r[0], r[1]);
    const geo = d => {
      const o = new THREE.BufferGeometry(), F = (r, k) => Float32Array.from(g(r), x => x * k);
      o.setAttribute('position', new THREE.BufferAttribute(F(d.p, 1 / 12000), 3));
      o.setAttribute('normal', new THREE.BufferAttribute(F(d.nr, 1 / 127), 3));
      o.setAttribute('uv', new THREE.BufferAttribute(F(d.uv, 1 / 65535), 2));
      o.setIndex(new THREE.BufferAttribute(Uint16Array.from(g(d.i)), 1));
      return o;
    };
    const head = geo(h.head), body = geo(h.body), n4 = h.body.n * 4, si = new Uint8Array(n4), sw = new Float32Array(n4), b = g(h.body.b), w = g(h.body.w);
    head.morphTargetsRelative = true;
    head.morphAttributes.position = [h.head.jo, h.head.sn].map(r => new THREE.BufferAttribute(Float32Array.from(g(r), x => x / 20000), 3));
    for (let i = 0; i < h.body.n; i++) { si[i * 4] = b[i * 2]; si[i * 4 + 1] = b[i * 2 + 1]; const s = w[i * 2] + w[i * 2 + 1] || 1; sw[i * 4] = w[i * 2] / s; sw[i * 4 + 1] = w[i * 2 + 1] / s; }
    body.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); body.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    body.setAttribute('color', new THREE.BufferAttribute(new Float32Array(h.body.n * 3).fill(1), 3));   // 斷肢碎塊沿用同一組欄位
    // 手機把 2048 的貼圖縮成一半,省記憶體
    const fit = im => { if (im.width <= 1024 || !matchMedia('(pointer: coarse)').matches) return im; const c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d').drawImage(im, 0, 0, 1024, 1024); return c; };
    const tex = (im, srgb) => { const t = new THREE.Texture(fit(im)); if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.needsUpdate = true; return t; };
    this.data[n] = { head, body, map: tex(color, 1), normal: tex(normal), mask: tex(mask), span: [this.span(body), this.span(head)] };
  },
  // 近看才看得到的細節:RG 是皮膚毛孔與細紋、BA 是布料斜紋織法的法線 (可無縫拼貼)
  detail() {
    if (this.det) return this.det;
    const N = 256, H = [new Float32Array(N * N), new Float32Array(N * N)], R = (i => () => (i = Math.imul(i ^ i >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, ((i ^ i >>> 13) >>> 0) / 4294967296))(77);
    const G = 26, cell = []; for (let i = 0; i < G * G; i++) cell.push([R(), R(), .5 + R() * .5]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N * G, v = y / N * G; let a = 9, b = 9, k = 1;
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
        const cx = Math.floor(u) + i, cy = Math.floor(v) + j, c = cell[(cx + G) % G + (cy + G) % G * G], d = Math.hypot(cx + c[0] - u, cy + c[1] - v);
        if (d < a) { b = a; a = d; k = c[2]; } else if (d < b) b = d;
      }
      H[0][y * N + x] = Math.min(1, (b - a) * 3.2) * .55 - Math.exp(-a * a * 26) * .8 * k;             // 細紋之間的小島,中央一個毛孔
      const p = x / N * 32, q = y / N * 32, w = ((Math.floor(p) - Math.floor(q)) % 4 + 4) % 4 < 2;       // 2/2 斜紋
      H[1][y * N + x] = w ? Math.sin((p % 1) * Math.PI) : .75 * Math.sin((q % 1) * Math.PI);
    }
    const D = new Uint8Array(N * N * 4), at = (h, x, y) => h[(y & 255) * N + (x & 255)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 0; k < 2; k++) {
      const h = H[k], s = k ? 60 : 100, o = (y * N + x) * 4 + k * 2;
      D[o] = 128 + Math.max(-127, Math.min(127, (at(h, x - 1, y) - at(h, x + 1, y)) * s)); D[o + 1] = 128 + Math.max(-127, Math.min(127, (at(h, x, y - 1) - at(h, x, y + 1)) * s));
    }
    const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return this.det = t;
  },
  // 貼圖座標走 1 單位等於幾公尺 (細節貼圖才能維持真實大小)
  span(g) {
    const p = g.attributes.position.array, u = g.attributes.uv.array, I = g.index.array; let A = 0, B = 0;
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i], b = I[i + 1], c = I[i + 2], e = [0, 1, 2].map(k => p[b * 3 + k] - p[a * 3 + k]), f = [0, 1, 2].map(k => p[c * 3 + k] - p[a * 3 + k]);
      A += Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]);
      B += Math.abs((u[b * 2] - u[a * 2]) * (u[c * 2 + 1] - u[a * 2 + 1]) - (u[c * 2] - u[a * 2]) * (u[b * 2 + 1] - u[a * 2 + 1]));
    }
    return Math.sqrt(A / Math.max(B, 1e-6));
  },
  nameOf(team, si, v) {
    const sk = SKINS[team] && SKINS[team][si]; if (!sk) return null;
    if (sk.zkind) {
      if (sk.zmut) return 'mutant'; if (sk.zvar === 'riot') return 'riot';
      if (sk.zkind !== 'common') return sk.zkind; if (sk.cast) return sk.cast;
      return this.common[ZK.common.skins.indexOf(si) & 7];
    }
    if (team === 'H') return 'h0';
    return si === 4 ? (team === 'CT' ? 'us44' : 'de44') + ['', 'b', 'c'][v || 0] : si < 4 ? (team === 'CT' ? 's' : 't') + si : null;
  },
  mat(n, sk, o) {
    const D = this.data[n], lin = c => new THREE.Color(c[0], c[1], c[2]).convertSRGBToLinear();
    const tint = c => { const t = lin(c).multiplyScalar(1.75); t.r += .05; t.g += .05; t.b += .052; const m = Math.max(t.r, t.g, t.b); if (m > .42) t.multiplyScalar((.42 + (m - .42) * .3) / m); return t; };
    const m = std({ map: D.map, normalMap: D.normal, normalScale: new THREE.Vector2(1, 1), roughness: 1, envMapIntensity: .55 });
    Object.assign(m, o);
    const z = !!(sk && sk.zkind), sh = z ? tint(sk.shirt.color) : new THREE.Color(1, 1, 1), pa = z ? tint(sk.pants.color) : new THREE.Color(1, 1, 1);
    const eye = z ? new THREE.Color(sk.eye || 0x8a8a78).convertSRGBToLinear().multiplyScalar(sk.eye ? 1.5 : .35) : new THREE.Color(0, 0, 0);
    const U = { uMask: { value: D.mask }, uShirt: { value: sh }, uPants: { value: pa }, uEye: { value: eye }, uDet: { value: this.detail() }, uSss: { value: z ? .5 : 1 }, uSpan: { value: D.span[o && o.morphTargets ? 1 : 0] },
      uBurn: { value: sk && sk.burn || 0 }, uHide: { value: new THREE.Vector3(...(sk && sk.wear && sk.wear.skin === 2 ? [.34, .23, .14] : sk && sk.wear && sk.wear.skin ? [.42, .56, .55] : [1, 1, 1])) }, uGore: { value: new THREE.Vector3(z && !(sk && sk.burn) ? 1 : 0, (sk && sk.stainSeed || 0) * .37 % 50, o && o.morphTargets ? 1 : 0) } };
    { const F = sk && sk.wear, c = F && (F.camo || F.camoPants) && FIT_CAMO[F.camo || F.camoPants]; U.uCamA = { value: c ? tint(c[1]) : new THREE.Color() }; U.uCamB = { value: c ? tint(c[2]) : new THREE.Color() }; U.uCamK = { value: new THREE.Vector3(F && F.camo ? 1 : 0, c ? 1 : 0, F && F.band || 0) }; }   // 迷彩 (上衣、褲子)、反光條
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 castP;').replace('#include <begin_vertex>', '#include <begin_vertex>\ncastP = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D uMask; uniform vec3 uShirt, uPants, uEye; uniform sampler2D uDet; uniform float uSpan, uSss; float castSkin = 0.0; varying vec3 castP; uniform vec3 uCamA, uCamB, uCamK, uGore, uHide; uniform float uBurn; float castWet = 0.0, castEmb = 0.0;
        float castH(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float castV(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(castH(i), castH(i + vec3(1,0,0)), f.x), mix(castH(i + vec3(0,1,0)), castH(i + vec3(1,1,0)), f.x), f.y), mix(mix(castH(i + vec3(0,0,1)), castH(i + vec3(1,0,1)), f.x), mix(castH(i + vec3(0,1,1)), castH(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
        // 皮下散射:明暗交界往暗面延伸,並透出血色
        .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('float dotNL = saturate( dot( geometry.normal, directLight.direction ) );', `float castNL = dot( geometry.normal, directLight.direction ); float dotNL = saturate( castNL );
          { vec3 sss = max(vec3(0.0), saturate((castNL + vec3(.26, .10, .06)) / vec3(1.26, 1.10, 1.06)) - dotNL);
            reflectedLight.directDiffuse += castSkin * uSss * sss * directLight.color * material.diffuseColor; }`))
        .replace('#include <normal_fragment_maps>', `
          vec3 castN = texture2D(normalMap, vUv).xyz, mapN = vec3((castN.xy * 2.0 - 1.0) * normalScale, 0.0);
          castSkin = smoothstep(.68, .92, castN.z) * (1.0 - castE); float castCloth = smoothstep(.22, .40, castN.z) * (1.0 - smoothstep(.60, .78, castN.z)) * (1.0 - castE);
          vec4 dt = texture2D(uDet, vUv * uSpan / mix(.052, .034, castSkin)) * 2.0 - 1.0;
          mapN.xy += dt.rg * castSkin * .34 * (1.0 - castM.b * .5) + dt.ba * castCloth * .42;
          mapN.z = sqrt(max(.05, 1.0 - min(.95, dot(mapN.xy, mapN.xy))));
          normal = perturbNormal2Arb(-vViewPosition, normal, mapN, faceDirection);`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 castM = texture2D(uMask, vUv).rgb; float castE = smoothstep(.45, .8, min(castM.r, castM.g)); castM.rg = smoothstep(0.0, .45, castM.rg);
        vec3 castS = uShirt, castT = uPants;
        if (uCamK.y > 0.5) { float n1 = castV(castP * vec3(17.0, 12.0, 17.0)) + .35 * castV(castP * 41.0), n2 = castV(castP * vec3(15.0, 11.0, 15.0) + 9.3) + .35 * castV(castP * 37.0 + 4.1);
          vec3 cm = mix(uPants, uCamA, smoothstep(.72, .76, n1)); cm = mix(cm, uCamB, smoothstep(.86, .9, n2)); castT = cm; if (uCamK.x > 0.5) castS = cm; }
        if (uCamK.z > 0.5) { float y = castP.y, bd = step(abs(y - 1.13), .024) + step(abs(y - 1.27), .024) * step(1.5, uCamK.z) + step(abs(y - .3), .024) + step(abs(abs(castP.x) - .345), .02) * step(1.1, y); bd = min(1.0, bd); vec3 rf = uCamK.z > 1.5 ? vec3(.62, .66, .12) : vec3(.6, .62, .6); castS = mix(castS, rf, bd); castT = mix(castT, rf, bd); }
        diffuseColor.rgb *= mix(mix(mix(vec3(1.0), castS, castM.r), castT, castM.g), vec3(1.0), castE);
        diffuseColor.rgb *= mix(uHide, vec3(1.0), max(castE, max(castM.r, castM.g)));   // 乾屍的皮革色、溺者的青灰色
        if (uGore.x > 0.5) {   // 血:嘴邊往下巴流、胸口、袖口;每一種外觀的位置不同
          vec3 q = castP + vec3(uGore.y); float n = castV(q * 9.0) * .6 + castV(q * 27.0) * .4, m;
          if (uGore.z > 0.5) m = (1.0 - smoothstep(.02, .13, castP.y)) * (1.0 - smoothstep(-.06, .0, castP.z)) * .62 + .1;
          else m = .2 + .34 * smoothstep(.95, 1.35, castP.y) * (1.0 - smoothstep(-.05, .06, castP.z)) + .3 * smoothstep(.42, .62, abs(castP.x)) + .16 * (1.0 - smoothstep(.1, .5, castP.y));
          float run = castV(vec3(q.x * 34.0, q.y * 5.0, q.z * 34.0)); float g = smoothstep(.69, .80, n * .72 + run * .26 + m * .46) * (1.0 - castE);
          castWet = g * smoothstep(.35, .6, castV(q * 5.0)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.030, .009, .006), vec3(.055, .004, .004), castWet) * (.5 + .9 * n), g * .9);   // 乾掉的偏褐、還濕的偏紅
        }
        if (uBurn > 0.5) {   // 焦屍:碳化的皮、裂縫裡露出的紅肉、還沒熄的餘燼
          float n = castV(castP * 13.0) * .6 + castV(castP * 38.0) * .4, k = 1.0 - smoothstep(.0, .022, abs(castV(castP * 19.0 + 5.0) * .7 + castV(castP * 43.0) * .3 - .5)); float lum = dot(diffuseColor.rgb, vec3(.33));
          vec3 ch = mix(vec3(.022, .018, .016), vec3(.085, .074, .066), smoothstep(.35, .75, n)) * (.7 + 1.2 * lum); ch = mix(ch, vec3(.15, .026, .015), smoothstep(.60, .72, castV(castP * 7.0 + 3.0) * .7 + n * .3) * .85); castWet = .4 * smoothstep(.6, .72, castV(castP * 7.0 + 3.0)); diffuseColor.rgb = mix(ch, diffuseColor.rgb, castE);
          castEmb = k * .55 * smoothstep(.58, .82, castV(castP * 5.0 + 2.0)) * (1.0 - castE);
        }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.92, .26, castM.b), .36, castWet);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uEye * castE * dot(diffuseColor.rgb, vec3(1.2)) + vec3(1.5, .26, .03) * castEmb;')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float nv = saturate(dot(normal, normalize(vViewPosition)));
          reflectedLight.indirectDiffuse *= 1.25;
          float glint = pow(saturate(dot(reflect(-normalize(vViewPosition), normal), normalize(vec3(-.28, .55, .78)))), 260.0);   // 眼球上的高光點
          reflectedLight.directSpecular += castE * glint * (reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(.03)) * 1.6 + .05); reflectedLight.indirectDiffuse += diffuseColor.rgb * pow(1.0 - nv, 2.8) * vec3(.22, .24, .28); }`);
    };
    m.customProgramCacheKey = () => 'cast4' + (m.skinning ? 's' : '') + (m.morphTargets ? 'm' : '');
    m.clone = () => this.mat(n, sk, Object.assign({}, o, { skinning: false }));   // three 的 clone 不會帶走著色器修改
    return m;
  },
  get(team, si, v) {
    const n = this.nameOf(team, si, v), D = n && this.data[n]; if (!D) return null;
    const k = team + si + (v || ''), sk = SKINS[team][si];
    if (!this.mats[k]) this.mats[k] = { skin: this.mat(n, sk, { skinning: true }), head: this.mat(n, sk, { morphTargets: true }) };
    return { name: n, body: D.body, headGeo: D.head, skinM: this.mats[k].skin, headM: this.mats[k].head };
  },
  bodies() {
    if (this.corpses) return this.corpses;
    const T = SKINS.T, z = i => T[ZK.common.skins[i]], V = (x, y, z) => new THREE.Vector3(x, y, z), R = [];
    const arm = (sk, s, x, y, zz) => solveArm(sk.armM['u' + s], sk.armM['f' + s], V(s * .205, 0, 0), V(x, y, zz), s);
    const P = {
      back: (sk, r) => { r.rotation.x = Math.PI / 2; sk.legs.L.thigh.rotation.set(.12, 0, -.16); sk.legs.R.thigh.rotation.set(.45, 0, .34); sk.legs.R.knee.rotation.x = -.8; sk.head.rotation.set(-.12, .7, .15); arm(sk, 1, .62, .12, .02); arm(sk, -1, -.34, -.40, .03); },
      belly: (sk, r) => { r.rotation.x = -Math.PI / 2; sk.legs.L.thigh.rotation.set(0, 0, -.12); sk.legs.R.thigh.rotation.set(.35, 0, .4); sk.legs.R.knee.rotation.x = -.7; sk.head.rotation.set(.05, -1.0, .1); arm(sk, 1, .38, .50, -.05); arm(sk, -1, -.52, -.10, -.02); },
      side: (sk, r) => { r.rotation.set(Math.PI / 2, 0, 0); sk.spine.rotation.set(-.15, .35, .22); sk.legs.L.thigh.rotation.set(.7, 0, -.2); sk.legs.L.knee.rotation.x = -1.3; sk.legs.R.thigh.rotation.set(.3, 0, .1); sk.legs.R.knee.rotation.x = -.5; sk.head.rotation.set(-.3, -.6, -.2); arm(sk, 1, .30, -.35, -.22); arm(sk, -1, -.55, .22, .02); }
    };
    for (const [n, pose, sk] of [['m2', 'back', z(4)], ['f1', 'belly', z(2)], ['s0', 'back', SKINS.CT[0]], ['m1', 'side', z(0)], ['s3', 'belly', SKINS.CT[3]]]) {
      const g = this.corpse(n, P[pose]); if (g) R.push({ geo: g, mat: this.mat(n, sk, {}) });
    }
    return this.corpses = R;
  },
  // 地上的屍體:把蒙皮模型擺成倒地姿勢後烤成靜態網格 (供 Dread 以 InstancedMesh 使用)
  corpse(kind, pose) {
    const D = this.data[kind]; if (!D) return null;
    const root = new THREE.Group(), sk = buildSkeleton(root); root.updateMatrixWorld(true);
    const S = new THREE.Skeleton(sk.order), body = new THREE.SkinnedMesh(D.body, new THREE.MeshBasicMaterial()); root.add(body); body.bind(S);
    pose(sk, root); root.updateMatrixWorld(true); S.update();
    const v = new THREE.Vector3(), nB = D.body.attributes.position.count, nH = D.head.attributes.position.count, P = new Float32Array((nB + nH) * 3), uv = new Float32Array((nB + nH) * 2);
    for (let i = 0; i < nB; i++) { v.fromBufferAttribute(D.body.attributes.position, i); body.boneTransform(i, v); v.applyMatrix4(body.matrixWorld).toArray(P, i * 3); }
    const jaw = D.head.morphAttributes.position[0];
    for (let i = 0; i < nH; i++) { v.fromBufferAttribute(D.head.attributes.position, i); v.x += jaw.getX(i) * .5; v.y += jaw.getY(i) * .5; v.z += jaw.getZ(i) * .5; v.applyMatrix4(sk.head.matrixWorld).toArray(P, (nB + i) * 3); }
    uv.set(D.body.attributes.uv.array); uv.set(D.head.attributes.uv.array, nB * 2);
    let lo = 1e9; for (let i = 1; i < P.length; i += 3) lo = Math.min(lo, P[i]); for (let i = 1; i < P.length; i += 3) P[i] -= lo;
    const g = new THREE.BufferGeometry(), a = Array.from(D.body.index.array), b = D.head.index.array; for (let i = 0; i < b.length; i++) a.push(b[i] + nB);
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(a); g.computeVertexNormals(); g.computeBoundingSphere();
    return g;
  }
};
CAST.load();
