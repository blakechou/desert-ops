'use strict';
// ======================================================================
//  把屍潮求生的畫面風格帶到其他模式:腳下的接觸陰影、手上武器跟著太陽與室內外變化、
//  死者身下的血泊、牆腳的碎石與紙屑、較淡的底片調色。只有畫面,不影響碰撞與連線。
// ======================================================================
const LOOK = {
  shadow: null, o: new THREE.Object3D(), inv: new THREE.Quaternion(), base: null, bits: [], key: '',
  // 底片調色的強度 (原版 BSP 地圖有自己的光照圖,減半)
  film() { return isZm() ? 1 : BSPW ? 0.5 : 0.95; },
  // 各地圖的電影天光:低角度的太陽、長影子、染色的雲與霧。太陽多半從側面 (東西向) 來,兩隊都不會一直逆光
  MOOD: {
    dust: { sun: 0xffb070, sunI: 3.0, hemi: [0xa6b8d6, 0x84664e, 0.86], fog: 0xb08a6c, fogD: 0.0042, sunDir: [-0.82, 0.47, 0.34], haze: 0.34,   // 沙漠黃昏
      sky: { zen: [0.16, 0.26, 0.46], hor: [0.9, 0.62, 0.42], gnd: [0.45, 0.35, 0.26], glow: [1, 0.6, 0.28], glowI: 1.2, cld: [0.44, 0.4, 0.46], cldLit: [1, 0.7, 0.44], cldK: 0.5 } },
    town: { sun: 0xffc791, sunI: 2.7, hemi: [0xa6bad6, 0x6c6258, 0.84], fog: 0xa5a5a8, fogD: 0.0058, sunDir: [0.8, 0.44, 0.36], haze: 0.36,   // 起薄霧的清晨
      sky: { zen: [0.26, 0.36, 0.52], hor: [0.86, 0.74, 0.62], gnd: [0.38, 0.36, 0.34], glow: [1, 0.74, 0.46], glowI: 1.2, cld: [0.56, 0.58, 0.64], cldLit: [1, 0.84, 0.66], cldK: 0.62 } },
    harbor: { sun: 0xffa266, sunI: 2.6, hemi: [0x9cb0cc, 0x5c5858, 1.04], fog: 0x77787f, fogD: 0.0058, sunDir: [-0.8, 0.4, 0.4], haze: 0.3,   // 港口的冷色暮光
      sky: { zen: [0.12, 0.18, 0.3], hor: [0.7, 0.5, 0.42], gnd: [0.26, 0.26, 0.28], glow: [1, 0.52, 0.26], glowI: 1.3, cld: [0.28, 0.3, 0.36], cldLit: [0.95, 0.6, 0.42], cldK: 0.78 } },
    yard: { sun: 0xffa964, sunI: 3.0, hemi: [0xa2b2d0, 0x86664a, 0.8], fog: 0xb58f70, fogD: 0.0046, sunDir: [0.74, 0.6, 0.32], haze: 0.22,   // 悶熱的傍晚
      sky: { zen: [0.2, 0.28, 0.46], hor: [0.95, 0.64, 0.4], gnd: [0.46, 0.36, 0.27], glow: [1, 0.58, 0.26], glowI: 1.0, cld: [0.48, 0.42, 0.46], cldLit: [1, 0.7, 0.42], cldK: 0.6 } },
    island: { sun: 0xffba7c, sunI: 2.8, hemi: [0xa2b8da, 0x7c664e, 0.82], fog: 0xa8988c, fogD: 0.0021, sunDir: [-0.78, 0.42, 0.38], haze: 0.2,   // 吃雞島:傍晚
      sky: { zen: [0.16, 0.27, 0.48], hor: [0.84, 0.64, 0.48], gnd: [0.42, 0.35, 0.28], glow: [1, 0.64, 0.32], glowI: 1.4, cld: [0.44, 0.43, 0.5], cldLit: [1, 0.74, 0.5], cldK: 0.55 } },
    valley: { sun: 0xffc58a, sunI: 2.6, hemi: [0xa4bad8, 0x5c6444, 0.8], fog: 0x9ea6a8, fogD: 0.0019, sunDir: [0.8, 0.4, 0.34], haze: 0.22,   // 山谷日出、晨霧
      sky: { zen: [0.2, 0.32, 0.52], hor: [0.84, 0.7, 0.56], gnd: [0.36, 0.37, 0.33], glow: [1, 0.72, 0.42], glowI: 1.4, cld: [0.5, 0.52, 0.58], cldLit: [1, 0.8, 0.58], cldK: 0.55 } },
    normandy: { sun: 0xdfe2e2, sunI: 1.7, hemi: [0x9fb0bf, 0x545a4a, 0.86], fog: 0x87929a, fogD: 0.0023, sunDir: [-0.66, 0.46, 0.42], haze: 0.06,   // 登陸日:鉛灰色的厚雲、海霧
      sky: { zen: [0.3, 0.35, 0.4], hor: [0.62, 0.66, 0.68], gnd: [0.33, 0.35, 0.34], glow: [0.95, 0.9, 0.8], glowI: 0.45, cld: [0.36, 0.4, 0.45], cldLit: [0.78, 0.79, 0.78], cldK: 1.0 } },
    somme: { haze: 0.24 }
  },
  // 會起伏反光的水面:shoreZ 給海岸線的 z,靠岸處有一道道浪花 (只有外觀)
  water(color, shoreZ = null) {
    const m = std({ color, roughness: .2, metalness: .02, envMapIntensity: 1 });
    m.onBeforeCompile = s => {
      s.uniforms.wT = SKY_U.skyTime;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwP = (modelMatrix * vec4(position, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 wP; uniform float wT;
        float wH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float wN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wH(i), wH(i + vec2(1.0, 0.0)), f.x), mix(wH(i + vec2(0.0, 1.0)), wH(i + 1.0), f.x), f.y); }
        float wW(vec2 p){ return wN(p * 0.13 + vec2(wT * 0.10, -wT * 0.22)) * 1.5 + wN(p * 0.41 + vec2(-wT * 0.3, -wT * 0.42)) * 0.62 + wN(p * 1.3 + vec2(wT * 0.7, -wT * 0.5)) * 0.2; }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float d = length(wP - cameraPosition), k = 1.0 / (1.0 + d * 0.010), e = 0.22 + d * 0.006; float h0 = wW(wP.xz);
          vec3 n = normalize(vec3((h0 - wW(wP.xz + vec2(e, 0.0))) / e * 0.55 * k, 1.0, (h0 - wW(wP.xz + vec2(0.0, e))) / e * 0.55 * k)); normal = normalize((viewMatrix * vec4(n, 0.0)).xyz); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        { float h = wW(wP.xz); diffuseColor.rgb *= 0.7 + h * 0.34; float fo = smoothstep(1.62, 1.95, h + wN(wP.xz * 2.6) * 0.22) * 0.5;
          ${shoreZ === null ? '' : `float q = wP.z - ${shoreZ.toFixed(1)}; float r = fract(q * 0.085 + wT * 0.07 + wN(wP.xz * vec2(0.05, 0.02)) * 0.9); fo += smoothstep(0.72, 0.98, r) * smoothstep(1.0, 0.985, r) * smoothstep(62.0, 6.0, q) * (0.35 + 0.65 * wN(wP.xz * 1.7));`}
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.66, 0.66), clamp(fo, 0.0, 0.85)); }`);
    };
    return m;
  },
  theme(th, id) { const m = !isZm() && this.MOOD[id]; return m ? Object.assign({}, th, m) : th; },
  init() {
    if (this.shadow) return;
    const c = makeCanvas(64, 64), g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    f.addColorStop(0, '#000000a8'); f.addColorStop(0.46, '#00000060'); f.addColorStop(1, '#00000000'); g.fillStyle = f; g.fillRect(0, 0, 64, 64);
    const m = this.shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: canvasTex(c, { repeat: false }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 96);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; scene.add(m);
  },
  // 每格畫面 (屍潮以外的模式)
  view() {
    this.init(); const S = this.shadow, o = this.o; S.visible = true; S.count = 0;
    for (const a of actors) {
      if (S.count >= 96) break;
      if (a === player || !a.model.visible || !a.onGround || a.veh || a.drop || !nearCam(a.pos, 36)) continue;
      o.position.copy(a.pos); o.position.y += 0.014; o.rotation.set(0, a.yaw, 0); o.scale.set(0.92, 1, a.downed || !a.alive ? 2.55 : 1.14); o.updateMatrix(); S.setMatrixAt(S.count++, o.matrix);
    }
    S.instanceMatrix.needsUpdate = true;
    if (BSPW) return this.rest();                         // 原版地圖有自己的光照圖
    if (!this.base) this.base = { p: vmSun.position.clone(), c: vmSun.color.clone(), i: vmSun.intensity, fc: vmFill.color.clone(), fi: vmFill.intensity };
    vmSun.position.copy(SUN_DIR).applyQuaternion(this.inv.copy(camera.quaternion).invert());
    vmSun.color.copy(sun.color); vmSun.intensity = sun.intensity * (0.19 + 0.94 * ENV.sunVis) * (1 - 0.6 * ENV.indoor);
    vmFill.color.copy(hemi.color).lerp(this.base.fc, 0.42); vmFill.intensity = 0.48 + 0.14 * ENV.indoor;
  },
  // 還原手上武器的燈光 (回選單、進屍潮、載入原版地圖)
  rest() { const b = this.base; if (!b) return; this.base = null; vmSun.position.copy(b.p); vmSun.color.copy(b.c); vmSun.intensity = b.i; vmFill.color.copy(b.fc); vmFill.intensity = b.fi; },
  off() { this.rest(); if (this.shadow) this.shadow.visible = false; },
  tick(dt) { fxLum(); for (const p of CINE.pools) if (p.t < 7) { p.t += dt; const k = 1 - Math.exp(-p.t * .55); p.m.scale.set(p.s * k, p.s * k * .86, 1); } },
  // 牆腳的碎石與紙屑
  litter() {
    const ok = !BSPW && !isZm(), key = ok ? CUR_MAP + game.quality : ''; if (key === this.key) return; this.key = key;
    for (const m of this.bits) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose(); } this.bits = []; if (!ok) return;
    let seed = 40127; const R = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296), cap = game.quality === 'low' ? 260 : 900, col = new THREE.Color(), o = this.o;
    const mk = (g, m, n) => { const q = new THREE.InstancedMesh(g, m, n); q.setColorAt(0, col.setRGB(1, 1, 1)); q.count = 0; q.receiveShadow = true; return q; };
    const put = (q, x, y, z, sx, sy, sz, s) => { if (q.count >= q.instanceMatrix.count) return; o.position.set(x, y, z); o.rotation.set(0, R() * TAU, 0); o.scale.set(sx, sy, sz); o.updateMatrix(); q.setMatrixAt(q.count, o.matrix); q.setColorAt(q.count++, col.setRGB(s, s, s)); };
    const stone = mk(new THREE.DodecahedronGeometry(1, 0), std({ color: 0xa89a88, roughness: 1, flatShading: true }), cap), pg = new THREE.PlaneGeometry(1, 1, 3, 2); pg.rotateX(-Math.PI / 2);
    for (let j = 0, v = pg.attributes.position; j < v.count; j++) v.setY(j, R() * 0.018 + (j === 3 ? 0.038 : 0)); pg.computeVertexNormals();
    const paper = mk(pg, std({ color: 0xb9b09c, side: THREE.DoubleSide }), 150), W = boxes.filter(b => ['wall', 'wall2', 'concrete'].includes(b.mat) && b.max.y - b.min.y >= 2.3), S = [];
    for (const b of W) for (let j = 0; j < 4; j++) {
      const ax = j < 2, r = j % 2, k = ax ? 'x' : 'z', len = b.max[k] - b.min[k]; if (len < 4) continue;
      const nx = ax ? 0 : r ? 1 : -1, nz = ax ? r ? 1 : -1 : 0, x = ax ? b.min.x + 1.4 + R() * (len - 2.8) : r ? b.max.x : b.min.x, z = ax ? r ? b.max.z : b.min.z : b.min.z + 1.4 + R() * (len - 2.8);
      const y = groundAt(x + nx * .6, z + nz * .6, b.min.y + 1); if (Math.abs(y - b.min.y) < 1 && boxFree(x + nx, z + nz, 0.6, y + 0.1, y + 2.2)) S.push([x, z, nx, nz, y]);
    }
    for (let i = S.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [S[i], S[j]] = [S[j], S[i]]; }
    for (const [x, z, nx, nz, y] of S) {
      for (let j = 0; j < 6; j++) { const l = (R() - .5) * 3, u = .11 + R() ** 2 * 1.1, r = .022 + R() ** 2 * .07; put(stone, x + nz * l + nx * u, y + .12 * r, z - nx * l + nz * u, r, r * .47, r * .74, .55 + R() * .45); }
      if (R() < .22) { const u = .5 + R() * 2.5, l = (R() - .5) * 3; put(paper, x + nx * u + nz * l, y + .008, z + nz * u - nx * l, .2, 1, .28, .5 + R() * .45); }
    }
    const all = [stone, paper]; if (WALLHOLES.length) this.houses(all, mk, R, col);
    for (const q of all) { if (q.count) for (const m of cullSplit(q)) { scene.add(m); this.bits.push(m); } q.dispose(); }
  },
  // 可進入的房屋:窗框、窗台、百葉、門框、敞開的門板、雨棚、落水管、樓層線腳、牆角污漬
  houses(all, mk, R, col) {
    const o = this.o, tex = (w, h, f, rep) => { const c = makeCanvas(w, h); f(c.getContext('2d')); return canvasTex(c, { srgb: true, repeat: !!rep }); };
    const wear = (g, w, h, n) => { for (let i = 0; i < n; i++) { g.fillStyle = R() < .6 ? 'rgba(30,22,14,.22)' : 'rgba(255,245,220,.16)'; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() ** 4 * 14); } };
    const paint = tex(128, 128, g => { g.fillStyle = '#e8e4da'; g.fillRect(0, 0, 128, 128); wear(g, 128, 128, 700); });
    const louv = tex(128, 256, g => { g.fillStyle = '#d8d4ca'; g.fillRect(0, 0, 128, 256); for (let y = 16; y < 240; y += 13) { g.fillStyle = '#6d675c'; g.fillRect(12, y, 104, 4); g.fillStyle = '#f4f0e6'; g.fillRect(12, y + 4, 104, 3); } g.fillStyle = '#8a857a'; g.fillRect(10, 124, 108, 9); wear(g, 128, 256, 900); });
    const leaf = tex(128, 256, g => { g.fillStyle = '#d8d2c6'; g.fillRect(0, 0, 128, 256); for (let x = 0; x < 128; x += 21) { g.fillStyle = '#5b5348'; g.fillRect(x, 0, 2, 256); } g.fillStyle = '#aaa294'; for (const y of [22, 120, 216]) g.fillRect(4, y, 120, 18); g.fillStyle = '#2b2824'; g.fillRect(106, 128, 9, 18); wear(g, 128, 256, 900); });
    const tin = tex(128, 64, g => { for (let x = 0; x < 128; x++) { const v = 150 + 60 * Math.sin(x / 128 * TAU * 8) | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, 64); } for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(120,58,24,.35)'; g.fillRect(R() * 128, R() * 64, 2 + R() * 9, 1 + R() * 5); } });
    const soil = tex(256, 128, g => { const f = g.createLinearGradient(0, 128, 0, 0); f.addColorStop(0, 'rgba(38,28,18,.62)'); f.addColorStop(.35, 'rgba(44,33,22,.28)'); f.addColorStop(1, 'rgba(44,33,22,0)'); g.fillStyle = f; g.fillRect(0, 0, 256, 128); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(36,26,16,${R() * .16})`; g.beginPath(); g.arc(R() * 256, 128 - R() ** 2 * 90, 2 + R() * 9, 0, TAU); g.fill(); } }, true);
    const drip = tex(128, 128, g => { for (let i = 0; i < 46; i++) { const x = 10 + R() * 108, l = 30 + R() * 94, f = g.createLinearGradient(0, 0, 0, l); f.addColorStop(0, `rgba(30,23,16,${.14 + R() * .24})`); f.addColorStop(1, 'rgba(30,23,16,0)'); g.fillStyle = f; g.fillRect(x, 0, 1 + R() * 5, l); } });
    const flat = () => new THREE.PlaneGeometry(1, 1), film = m => new THREE.MeshStandardMaterial({ map: m, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const n = WALLHOLES.reduce((k, w) => k + w.holes.length, 0), W = WALLHOLES.length, box = () => new THREE.BoxGeometry();
    const trim = mk(box(), std({ map: paint, roughness: .85 }), n * 9 + W * 8), shut = mk(box(), std({ map: louv, roughness: .8 }), n * 2 + 4), door = mk(box(), std({ map: leaf, roughness: .8 }), W * 2 + 4), awn = mk(box(), std({ map: tin, roughness: .7, metalness: .2 }), W * 2 + 4);
    const pipe = mk(new THREE.CylinderGeometry(.5, .5, 1, 8), std({ color: 0x74695c, roughness: .6, metalness: .4 }), W * 2 + 4), foot = mk(flat(), film(soil), W * 14 + n * 4), run = mk(flat(), film(drip), n + 4);
    for (const q of [trim, shut, door, awn, pipe]) q.castShadow = true;
    const PAINT = [0x2f5d62, 0x5b6f4a, 0x7a3a2c, 0x3f5878, 0x8a7a5c, 0x4a4038], c2 = new THREE.Color();
    for (const w of WALLHOLES) {
      const ax = w.axis === 'x', dir = Math.sign(w.c - (ax ? w.box.z : w.box.x)) || 1, F = w.c + dir * w.t / 2, yaw = ax ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2), barn = w.box.kind === 'barn';
      if (!w.box.paint) { w.box.paint = PAINT[R() * PAINT.length | 0]; w.box.trim = [0xf1ead8, 0xcfc4ac, 0xb9a88c][R() * 3 | 0]; }
      // a 沿牆、y 高度、out 離牆
      const put = (q, a, y, out, sa, sy, so, hex, s = 1, yw = 0, pitch = 0) => { if (q.count >= q.instanceMatrix.count) return; const d = F + dir * out; o.position.set(ax ? a : d, w.y + y, ax ? d : a); o.rotation.set(pitch, yaw + yw, 0, 'YXZ'); o.scale.set(sa, sy, so); o.updateMatrix(); q.setMatrixAt(q.count, o.matrix); q.setColorAt(q.count++, c2.set(hex).convertSRGBToLinear().multiplyScalar(s)); };
      const len = w.a2 - w.a1, mid = (w.a1 + w.a2) / 2, doors = w.holes.filter(h => h[2] < .1).sort((p, q) => p[0] - q[0]), sg = ax ? dir : -dir;   // sg:牆面座標的右方對應沿牆的正負
      // 牆腳潮濕的污漬 (避開門洞)
      { let a = w.a1; for (const e of [...doors.map(h => [h[0], h[1]]), [w.a2, w.a2]]) { if (e[0] - a > .2) for (let p = a; p < e[0] - .05;) { const k = Math.min(5, e[0] - p); put(foot, p + k / 2, .62, .012, k, 1.24, 1, 0xffffff); p += k; } a = e[1]; } }
      if (!barn && w.H > 5) for (let y = 3.3; y < w.H - 1; y += 3.3) put(trim, mid, y, .035, len + .1, .16, .1, w.box.trim, .9);
      put(trim, mid, w.H - .1, .04, len + .12, .2, .1, w.box.trim, .82);
      for (const a of [w.a1, w.a2]) put(trim, a + (a === w.a1 ? .13 : -.13), w.H / 2, .02, .3, w.H, .06, w.box.trim, .78);
      if (!barn && ax) put(pipe, w.a2 - .42, w.H / 2, .1, .1, w.H, .1, 0xffffff);
      for (const [h0, h1, y0, y1] of w.holes) {
        const cw = h1 - h0, cx = (h0 + h1) / 2, isD = y0 < .1, f = isD ? .14 : .1, hex = isD ? w.box.paint : w.box.trim;
        for (const s of [-1, 1]) put(trim, cx + s * (cw / 2 + f / 2), (y0 + y1) / 2, .03, f, y1 - y0, .1, hex);
        put(trim, cx, y1 + f / 2, .035, cw + f * 2, f, .12, hex);
        if (!isD) {
          put(trim, cx, y0 - .05, .08, cw + .34, .09, .22, w.box.trim, .9); put(run, cx, y0 - .62, .014, cw + .2, 1.05, 1, 0xffffff);
          if (!barn) { put(trim, cx, y1 + .24, .06, cw + .3, .1, .16, w.box.trim, .95); if (cw < 1.6 && R() < .78) for (const s of [-1, 1]) if (R() < .93 && cx + s * (cw + .3) > w.a1 + .4 && cx + s * (cw + .3) < w.a2 - .4) put(shut, cx + s * (cw / 2 + .1 + cw * .25), (y0 + y1) / 2, .05, cw * .5, y1 - y0 + .06, .045, w.box.paint, .85 + R() * .3); }
        } else if (cw < 2.6) {
          const L = cw * .96, fit = q => { const e = cx + q * (cw / 2 + .16), g = e + q * L, lo = Math.min(e, g), hi = Math.max(e, g); return lo > w.a1 + .3 && hi < w.a2 - .3 && !w.holes.some(k => k[2] < y1 && k[1] + .1 > lo && k[0] - .1 < hi && k[0] !== h0); }, s = [-1, 1].find(fit);   // 門板靠哪一側才不會蓋住窗戶
          if (s) put(door, cx + s * (cw / 2 + .16 + L / 2), y1 / 2, .07, L, y1 - .04, .055, w.box.paint);
          put(awn, cx, y1 + .52, .5, cw + .9, .035, 1.05, 0xffffff, .9, 0, .24); for (const q of [-1, 1]) put(trim, cx + q * (cw / 2 + .3), y1 + .34, .4, .045, .045, .85, w.box.paint, .8, 0, .62);
        }
      }
    }
    all.push(trim, shut, door, awn, pipe, foot, run);
  },
  // 雙螺旋槳運輸機:流線機身、後掠尾翼、會轉的螺旋槳
  plane(hex = 0x8b9488, stripes = false) {
    const g = new THREE.Group(), N = 24, S = [[-9.8, .06, -.45], [-9.4, .62, -.4], [-8.5, 1.12, -.25], [-7.2, 1.5, -.05], [-5.6, 1.7, 0], [2.5, 1.7, 0], [5, 1.42, .28], [7.4, .92, .75], [9.4, .42, 1.15], [10.2, .1, 1.3]], P = [], U = [], I = [];
    S.forEach(([z, r, y], j) => { for (let i = 0; i <= N; i++) { const a = i / N * TAU; P.push(Math.sin(a) * r, y + Math.cos(a) * r * 1.06, z); U.push(i / N, 1 - (z + 9.8) / 20); if (j && i < N) { const b = j * (N + 1) + i; I.push(b - N - 1, b, b - N, b, b + 1, b - N); } } });
    const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); body.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); body.setIndex(I); body.computeVertexNormals();
    const base = '#' + new THREE.Color(hex).getHexString(), pan = (w, h, f) => { const c = makeCanvas(w, h), q = c.getContext('2d'); q.fillStyle = base; q.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { q.fillStyle = Math.random() < .5 ? 'rgba(20,20,16,.09)' : 'rgba(255,255,245,.08)'; q.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 22, 1 + Math.random() * 3); } q.strokeStyle = 'rgba(20,22,20,.35)'; q.lineWidth = 1; f(q); return canvasTex(c, { srgb: true, repeat: false }); };
    const skin = pan(1024, 1024, q => {
      for (let y = 40; y < 1024; y += 62) { q.beginPath(); q.moveTo(0, y); q.lineTo(1024, y); q.stroke(); } for (let x = 0; x < 1024; x += 85) { q.beginPath(); q.moveTo(x, 0); q.lineTo(x, 1024); q.stroke(); }
      q.fillStyle = 'rgba(0,0,0,.16)'; q.fillRect(410, 0, 204, 1024);
      for (const x of [205, 819]) for (let y = 250; y < 640; y += 52) { q.fillStyle = '#20282c'; q.beginPath(); q.ellipse(x, y, 15, 12, 0, 0, TAU); q.fill(); q.strokeStyle = 'rgba(230,230,220,.5)'; q.stroke(); }
      for (const [a, b] of [[0, 178], [846, 1024]]) { q.fillStyle = '#1b2429'; q.fillRect(a, 58, b - a, 46); q.fillStyle = base; for (let x = a; x < b; x += 44) q.fillRect(x, 58, 6, 46); }
      for (const x of [196, 790]) { q.strokeStyle = 'rgba(15,16,15,.7)'; q.lineWidth = 3; q.strokeRect(x, 676, 40, 76); }
      if (stripes) for (let k = 0; k < 5; k++) { q.fillStyle = k % 2 ? '#191919' : '#e4e2da'; q.fillRect(0, 760 + k * 18, 1024, 18); }
    });
    const wingT = pan(512, 256, q => { for (let x = 0; x < 512; x += 42) { q.beginPath(); q.moveTo(x, 0); q.lineTo(x, 256); q.stroke(); } q.beginPath(); q.moveTo(0, 190); q.lineTo(512, 190); q.stroke(); q.fillStyle = 'rgba(12,12,10,.3)'; for (const x of [205, 260]) q.fillRect(x, 60, 26, 196); if (stripes) for (let k = 0; k < 5; k++) { q.fillStyle = k % 2 ? '#191919' : '#e4e2da'; q.fillRect(290 + k * 16, 0, 16, 256); } });
    const M = std({ map: skin, roughness: .5, metalness: .3 }), WM = std({ map: wingT, roughness: .55, metalness: .3 }), dk = std({ color: 0x23272a, roughness: .55, metalness: .5 }), add = (geo, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = true; g.add(q); return q; };
    add(body, M);
    // 翼剖面沿翼展漸縮:s 翼展、c0/c1 根部與尖端弦長、sw 後掠、di 上反
    const foil = (s, c0, c1, th, sw, di) => { const A = [[0, 0], [.08, .55], [.3, 1], [.65, .62], [1, .04], [.65, -.28], [.3, -.45], [.08, -.32]], V = [], T = [], J = [], K = 7; for (let k = 0; k <= K; k++) { const t = k / K, c = (c0 + (c1 - c0) * t) * (k === K ? .72 : 1); for (let i = 0; i <= A.length; i++) { const [u, v] = A[i % A.length]; V.push(s * t, v * th * (k === K ? .3 : 1 - .45 * t) + di * t, -c0 * .4 + sw * t + (c0 - c0 * .6) * t * .3 + u * c); T.push(t, i === A.length ? 1 : u); if (k && i < A.length) { const b = k * 9 + i; J.push(b - 9, b, b - 8, b, b + 1, b - 8); } } } const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); e.setIndex(J); e.computeVertexNormals(); return e; };
    const wm = WM.clone(); wm.side = THREE.DoubleSide; const wing = foil(14, 3.9, 1.7, .34, .5, .85), tail = foil(4.8, 2.3, 1.1, .16, .5, .15);
    for (const s of [-1, 1]) { const a = add(wing, wm, s * .9, -.55, -1.2), b = add(tail, wm, s * .2, 1.25, 8.4); a.scale.x = b.scale.x = s; }
    { const f = add(foil(4.1, 3.1, 1.5, .16, 1.3, 0), wm, 0, 1.2, 8.1); f.rotation.z = Math.PI / 2; }
    const nac = new THREE.LatheGeometry([[0, -2.5], [.5, -2.45], [.86, -2.1], [.92, -1.3], [.84, 0], [.55, 1.5], [.06, 2.7]].map(p => new THREE.Vector2(p[0], p[1])), 20).rotateX(Math.PI / 2), blade = new THREE.BoxGeometry(.24, 2.0, .06).translate(0, 1.05, 0).rotateY(.45), disc = new THREE.CircleGeometry(2.05, 28), dm = new THREE.MeshBasicMaterial({ color: 0x8d9296, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false });
    for (const s of [-1, 1]) {
      add(nac, M, s * 4.7, -.22, -2.6); add(new THREE.CylinderGeometry(.72, .72, .1, 20).rotateX(Math.PI / 2), dk, s * 4.7, -.22, -5.02);
      const p = new THREE.Group(); p.position.set(s * 4.7, -.22, -5.25); for (let k = 0; k < 3; k++) { const q = new THREE.Mesh(blade, dk); q.rotation.z = k * TAU / 3; p.add(q); } const c = new THREE.Mesh(new THREE.ConeGeometry(.24, .5, 14).rotateX(-Math.PI / 2), dk); c.position.z = -.12; p.add(c, new THREE.Mesh(disc, dm)); p.userData.prop = true; g.add(p);
    }
    return g;
  }
};
