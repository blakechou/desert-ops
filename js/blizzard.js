'use strict';
// ======================================================================
//  第十二章的機制:失溫與火盆、暴風雪、自毀倒數 (讀取研究紀錄之後)、引雷、雪地履帶車 (結尾)
//   ZM.yd = { g0 暴風雪開始的時間, gn 下一陣, fire[] 每個火盆燒到什麼時候, si/st 正在充電的避雷塔與開始時間, sl 上次落雷, ds 自毀啟動的時間, full 實驗室爆炸的時間 }
//   a.zCold 0~100;主機計算,客人從連線資料拿到
//  暴風雪的強弱、落雷的時刻只由時間決定,每台電腦算出來都一樣
// ======================================================================
const YD_GUST = 17, YD_BURN = 110, YD_CHG = 3.8, YD_CD = 9, YD_R = 9, YD_FR = 4.6;
const ydOn = () => CUR_MAP === 'yunding' && !!ZM.yd;
const ydRun = () => ydOn() && !!ZM.yd.ds && !ZM.yd.full && !ZM.outro;      // 自毀倒數中
const ydLeft = () => Math.max(0, ZM.yd.ds + zmCh().destruct.sec - game.time);
const ydIn = (x, z) => ydInLab(x, z) || YD_INDOOR.some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
const ydLit = i => ZM.yd.fire[i] > game.time;
function ydGustK(t) { const Y = ZM.yd; if (!Y || !Y.g0) return 0; const k = t - Y.g0; return k < 0 || k > YD_GUST ? 0 : clamp(k / 3.5, 0, 1) * clamp((YD_GUST - k) / 3.5, 0, 1); }
const ydWarm = a => ydIn(a.pos.x, a.pos.z) || YD_FIRES.some((f, i) => ydLit(i) && Math.hypot(a.pos.x - f[0], a.pos.z - f[1]) < YD_FR);
const ydSpd = a => a.zCold > 75 && ydOn() ? 1 - (a.zCold - 75) / 25 * 0.2 : 1;

// ---------- 聲音 (都是濾過的雜訊,沒有電子音) ----------
SFX.yThunder = [2, sr => { const a = DSP.arr(sr, 4.6); DSP.mix(a, sN(sr, 0.35, { type: 'hp', f0: 1500, attack: 0.001, decay: 0.12 }), 0, 1); DSP.mix(a, sN(sr, 0.7, { type: 'lp', f0: 2600, f1: 300, attack: 0.002, decay: 0.3 }), 0.02 * sr, 1); for (let i = 0; i < 7; i++) DSP.mix(a, sN(sr, 1.7, { type: 'lp', f0: rand(130, 260), f1: 60, attack: rand(0.05, 0.25), decay: 0.6 }), (0.1 + i * rand(0.25, 0.42)) * sr, 1.1 - i * 0.1); return DSP.fade(DSP.norm(a, 0.95), sr, 0.4); }];
SFX.yGust = [2, sr => { const a = sN(sr, 4.4, { type: 'bp', f0: 380, f1: 620, q: 1.6, attack: 1.4, hold: 1.2, decay: 1.3 }); DSP.mix(a, sN(sr, 4.4, { type: 'bp', f0: 900, f1: 700, q: 3, attack: 1.8, hold: 0.8, decay: 1.3 }), 0, 0.4); DSP.mix(a, sN(sr, 4.4, { type: 'lp', f0: 170, attack: 1, hold: 1.6, decay: 1.4 }), 0, 0.9); return DSP.fade(DSP.norm(a, 0.8), sr, 0.5); }];
SFX.yFire = [2, sr => { const o = sN(sr, 2.6, { type: 'lp', f0: 420, attack: 0.5, hold: 1.2, decay: 0.8 }); for (let i = 0; i < 26; i++) DSP.mix(o, sN(sr, 0.03, { type: 'hp', f0: rand(1200, 3600), attack: 0.0005, decay: rand(0.003, 0.012) }), rand(0.05, 2.4) * sr, rand(0.4, 1.6)); return DSP.fade(DSP.norm(o, 0.6), sr, 0.3); }];
SFX.yArc = [2, sr => { const o = DSP.arr(sr, 1.3); for (let i = 0; i < 60; i++) DSP.mix(o, sN(sr, 0.02, { type: 'hp', f0: rand(1800, 5200), attack: 0.0004, decay: rand(0.002, 0.007) }), Math.pow(Math.random(), 0.6) * 1.2 * sr, rand(0.4, 1)); return DSP.norm(o, 0.6); }];

const ydGlow = () => TEX.ydGlow || (TEX.ydGlow = canvasTex(radialTex(64, [[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,255,255,.75)'], [0.5, 'rgba(255,255,255,.18)'], [1, 'rgba(255,255,255,0)']]), { repeat: false }));

function ydClear() {
  const Y = ZM.yd; if (Y) { if (Y.V) { hemi.intensity = Y.V.hemi; ydDrop(Y.V); } scene.fog.density = CUR_THEME ? CUR_THEME.fogD : scene.fog.density; scene.fog.color.copy(FOG_COLOR); }
  for (const a of actors) { a.zCold = 0; a.ydWarm = null; }
  const f = $('ydFrost'); if (f) f.style.opacity = 0;
  ZM.yd = null;
}
function ydDrop(V) { if (V.bolt) { V.root.remove(V.bolt); V.bolt.geometry.dispose(); V.bolt = null; } }
// 出生點只抽倖存者附近的 (整張圖很長,亂數大多抽到太遠的地方)
function ydNodes() {
  if (!ydOn()) return null; const Y = ZM.yd, t = game.time;
  if (!Y.N || t > Y.nt) { Y.nt = t + 2; const sv = zmSv().filter(zmUp); Y.N = NAV.nodes.filter(n => n.n.length && sv.some(s => Math.abs(n.x - s.pos.x) < 62 && Math.abs(n.z - s.pos.z) < 62) && !zmBlocked(n)); }
  return Y.N.length ? Y.N : null;
}

// ---------------------------------------------------------------------
//  場景
// ---------------------------------------------------------------------
function yundingScene() {
  const root = campaignGroup(scene), t = game.time;
  for (const o of scene.children) if (o.isMesh && ((o.renderOrder === -2 && o.geometry && o.geometry.type === 'PlaneGeometry') || (o.renderOrder === -1 && o.material && o.material.blending === THREE.CustomBlending))) o.visible = false;
  zmMats();
  const Y = ZM.yd = { g0: 0, gn: 0, fire: YD_FIRES.map(f => f[2] ? 1e9 : 0), si: -1, st: 0, sl: 0, as: 0, ds: 0, full: 0, hit: false };
  const V = Y.V = { root, hemi: hemi.intensity, wind: 0, far: t + 12, fl: 0, flA: 0 };
  // 火盆:鐵桶、木柴、火光 (真正的燈只有三盞,跟著最近的火走)
  V.fires = YD_FIRES.map(([x, z]) => {
    const g = campaignGroup(root, x, topGround(x, z), z), b = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.75, 14, 1, true), ckPaint(0x5a3626, 0.4, 0.7, 1)); b.material.side = THREE.DoubleSide; b.position.y = 0.42; b.castShadow = true; g.add(b);
    for (const y of [0.12, 0.76]) { const r = new THREE.Mesh(new THREE.TorusGeometry(y < 0.4 ? 0.36 : 0.43, 0.03, 6, 20), ckBlack()); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
    for (let i = 0; i < 4; i++) { const w = lb(g, 0.1, 0.1, 0.78, MATS.ydWood, 0, 0.66 + i * 0.05, 0); w.rotation.set(0.25, i * 0.8, 0); }
    const em = new THREE.Mesh(new THREE.CircleGeometry(0.36, 16), new THREE.MeshBasicMaterial({ color: 0xff7a2a, toneMapped: false })); em.rotation.x = -Math.PI / 2; em.position.y = 0.62; g.add(em);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0xff7a2a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 })); s.position.y = 1.1; s.scale.setScalar(2.6); g.add(s);
    const ring = new THREE.Mesh(new THREE.RingGeometry(YD_FR - 0.07, YD_FR, 56), new THREE.MeshBasicMaterial({ color: 0xff8a30, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
    return { g, em, s, ring, p: g.position };
  });
  V.fl3 = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xff9040, 0, 15, 2); root.add(l); return l; });
  // 發射塔:會斜、會倒
  {
    const [x, z] = YD_ANT, g = campaignGroup(root, x + 2, YD_UP + 0.8, z), T = new THREE.Group(), red = ckPaint(0xb03a22, 0.3, 0.5, 0.6), wh = ckPaint(0xcfd2d0, 0.2, 0.5, 0.6), st = ckSteel(), H = 34; g.position.x = x;
    for (let h = 0; h < H; h += 2.4) {
      const a = 1.7 * (1 - 0.72 * h / H), b = 1.7 * (1 - 0.72 * Math.min(H, h + 2.4) / H), m = (h / 2.4 | 0) % 2 ? wh : red, y1 = Math.min(H, h + 2.4);
      for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { ckRod(T, [p[0] * a, h, p[1] * a], [p[0] * b, y1, p[1] * b], 0.1, m); ckRod(T, [p[0] * a, h, p[1] * a], [q[0] * b, y1, q[1] * b], 0.04, m); ckRod(T, [p[0] * b, y1, p[1] * b], [q[0] * b, y1, q[1] * b], 0.045, m); }
    }
    ckRod(T, [0, H, 0], [0, H + 6, 0], 0.07, st);
    for (const [h, a] of [[14, 0.4], [19, 2.6], [24, 4.4], [28, 1.2]]) { const c = Math.cos(a) * 1.5, s = Math.sin(a) * 1.5, d = new THREE.Mesh(new THREE.SphereGeometry(1.0, 18, 8, 0, TAU, 0, 1.1), wh); d.position.set(c, h, s); d.rotation.set(Math.PI / 2, 0, a + Math.PI / 2, 'YXZ'); d.material.side = THREE.DoubleSide; T.add(d); lb(T, 0.3, 0.9, 0.3, st, c * 0.7, h, s * 0.7); }
    for (const h of [4.2, 5]) for (const a of [0, 1.6, 3.2, 4.8]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 14, 1, true), st); c.position.set(Math.cos(a) * 1.7, h, Math.sin(a) * 1.7); c.rotation.z = Math.PI / 2; c.rotation.y = -a + Math.PI; c.rotation.order = 'YXZ'; T.add(c); }
    g.add(ckMerge(T)); V.ant = g; const L = V.antL = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0xff2a1a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); L.position.y = H + 0.6; L.scale.setScalar(2.4); g.add(L);
  }
  // 避雷塔:藍圈、尖端的藍光;落雷用的燈
  V.masts = YD_MASTS.map(([x, z]) => {
    const g = campaignGroup(root, x, YD_UP, z), ring = new THREE.Mesh(new THREE.RingGeometry(YD_R - 0.3, YD_R, 72), new THREE.MeshBasicMaterial({ color: 0x3ab4ff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })), disc = new THREE.Mesh(new THREE.CircleGeometry(YD_R - 0.3, 48), new THREE.MeshBasicMaterial({ color: 0x1a80ff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    for (const m of [ring, disc]) { m.rotation.x = -Math.PI / 2; m.position.y = 0.07; g.add(m); }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0x7ad0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); s.position.y = 17; s.scale.setScalar(3); g.add(s);
    lb(g, 0.5, 0.9, 0.3, ckPaint(0x2f5a78, 0.4, 0.5, 0.4), 0, 1.0, 1.0); const h = lb(g, 0.07, 0.4, 0.07, ckPaint(0xc03020, 0.2, 0.5, 0.2), 0.12, 1.35, 1.2);
    return { g, ring, disc, s, h };
  });
  V.boltL = new THREE.PointLight(0xbfe0ff, 0, 70, 1.6); root.add(V.boltL);
  // 天文圓頂:開著一道縫,望遠鏡跟著天上的東西慢慢轉
  {
    const g = V.dome = campaignGroup(root, 109, YD_UP + 7.5, 3), wh = ckPaint(0xd4dade, 0.25, 0.45, 0.5), dk = ckPaint(0x2a3238, 0.4, 0.5, 0.4), T = new THREE.Group(), R = 5.7, gap = 0.44;
    const shell = (r, m) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 44, 18, gap / 2, TAU - gap, 0, Math.PI / 2), m); o.castShadow = true; g.add(o); return o; };
    shell(R, wh); shell(R - 0.12, new THREE.MeshStandardMaterial({ color: 0x39434a, side: THREE.BackSide, roughness: 0.8 }));
    for (const r of [R + 0.06]) { const o = new THREE.Mesh(new THREE.TorusGeometry(r, 0.2, 8, 60), dk); o.rotation.x = Math.PI / 2; g.add(o); }
    for (let i = 1; i < 9; i++) { const a = gap / 2 + (TAU - gap) * i / 9, o = new THREE.Mesh(new THREE.TorusGeometry(R + 0.02, 0.045, 5, 20, Math.PI / 2), dk); o.rotation.y = -a + Math.PI; g.add(o); }
    for (const e of [-1, 1]) { const o = new THREE.Mesh(new THREE.TorusGeometry(R + 0.03, 0.11, 6, 22, Math.PI / 2), dk); o.rotation.y = Math.PI + e * gap / 2; g.add(o); }
    ckCyl(T, 0.95, 0.95, 7.4, 'y', wh, 0, 2.6, 0, 26); ckCyl(T, 1.08, 1.08, 0.5, 'y', dk, 0, 6.2, 0, 26); ckCyl(T, 1.05, 1.05, 0.4, 'y', dk, 0, 1.2, 0, 26); ckCyl(T, 0.24, 0.24, 6, 'y', dk, 1.1, 2.4, 0.4, 12);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.9, 26), new THREE.MeshBasicMaterial({ color: 0x2a5a7a })); lens.rotation.x = -Math.PI / 2; lens.position.y = 6.46; T.add(lens); T.rotation.z = 0.86; g.add(T);
  }
  ydLabDome(root, V);
  // 自毀程式的紅色警示燈
  V.beac = [[98, 4.6, -37.2], [110, 4.6, -37.2], [94, 3.4, -77], [92, 3.4, -57], [104, 3.4, -53], [124, 3.4, -59.4], [112, 6, -61], [103.2, 5.2, 8], [148.2, 5.6, -6], [148.2, 5.6, 8.6], [80, 1.6, -7], [118, 3.2, 21]].map(([x, y, z]) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0xff2414, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); o.position.set(x, YD_UP + y, z); o.scale.setScalar(3.2); root.add(o); return o; });
  // 遠處打雷的時候,雲裡面有東西
  {
    const g = V.ufo = campaignGroup(root, -30, 175, -330), m = new THREE.Mesh(new THREE.CircleGeometry(92, 3, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0, fog: false, depthWrite: false })); g.add(m); g.rotation.x = 0.5; V.ufoM = m; g.visible = false;
    V.ufoL = [0, 1, 2].map(i => { const a = Math.PI / 2 + i * TAU / 3, o = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0xbfe8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); o.position.set(Math.cos(a) * 74, Math.sin(a) * 74, 1); o.scale.setScalar(15); g.add(o); return o; });
  }
  // 雲海
  {
    const m = MATS.ydCloud || rfPaint('ydCloud', 512, 512, c => { c.fillStyle = '#76849a'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 260; i++) { const x = srand() * 512, y = srand() * 512, r = 18 + srand() * 70, k = i % 3 ? '#b6c4d6' : '#4a5870'; for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); g.addColorStop(0, k + '40'); g.addColorStop(1, k + '00'); c.fillStyle = g; c.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } } }, false, { roughness: 1 });
    const g = new THREE.PlaneGeometry(1000, 1000, 70, 70); g.rotateX(-Math.PI / 2); const P = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, Math.sin(x * 0.045 + z * 0.02) * 2.4 + Math.sin(z * 0.06 - x * 0.013) * 2.2 + Math.sin(x * 0.13 + z * 0.11)); u.setXY(i, x / 90, z / 90); } g.computeVertexNormals();
    V.cloud = new THREE.Mesh(g, m); V.cloud.position.y = -27; root.add(V.cloud);
  }
  // 往上爬的燈火:依高度排好,關卡越後面看得到越高的
  {
    const L = []; for (let k = 0; k < 6000 && L.length < 210; k++) { const x = rand(-180, 200), z = rand(-120, 130), y = ydHillH(x, z); if (y < -2.5 && y > -24) L.push([x, y + 1.1, z]); } L.sort((a, b) => a[1] - b[1]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([].concat(...L), 3));
    V.climb = new THREE.Points(g, new THREE.PointsMaterial({ map: ydGlow(), color: 0xffc070, size: 1.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); V.climb.frustumCulled = false; V.climbN = L.length; root.add(V.climb);
  }
  // 屍群手上的燈、岑在窗邊的燈
  V.lamps = Array.from({ length: 14 }, () => { const g = campaignGroup(root); lb(g, 0.13, 0.2, 0.13, new THREE.MeshBasicMaterial({ color: 0xffc070 }), 0, 0, 0); lb(g, 0.17, 0.04, 0.17, ckBlack(), 0, 0.12, 0); lb(g, 0.17, 0.04, 0.17, ckBlack(), 0, -0.12, 0); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.spark, color: 0xffb060, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(1.1); g.add(s); g.visible = false; g.userData = { b: g.children[0], s }; return g; });
  V.sig = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.spark, color: 0xfff0c0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); V.sig.scale.setScalar(3.4); root.add(V.sig);
  // 飛雪:跟著鏡頭走的一盒雪花;暴風雪時整片變白
  {
    const n = game.quality === 'high' ? 3600 : game.quality === 'mid' ? 2000 : 900, p = new Float32Array(n * 3), r = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * 34; p[i * 3 + 1] = Math.random() * 18; p[i * 3 + 2] = Math.random() * 34; r[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(r, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { off: { value: new V3() }, k: { value: 0 }, px: { value: 500 }, t: { value: 0 } },
      vertexShader: `uniform vec3 off; uniform float k, px, t; attribute float seed; varying float a;
        void main() { vec3 span = vec3(34., 18., 34.); vec3 p = position + off * (0.8 + 0.4 * seed); p.x += sin(t * 1.3 + seed * 40.) * 0.35; p.z += cos(t * 1.1 + seed * 31.) * 0.35;
          vec3 o = mod(p - cameraPosition, span) - span * 0.5; float d = length(o);
          a = (0.45 + 0.4 * k) * (1.0 - smoothstep(11., 17., d)) * smoothstep(0.5, 1.8, d) * step(seed, 0.42 + 0.58 * k);
          vec4 mv = viewMatrix * vec4(cameraPosition + o, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = min(14., px * (0.022 + 0.03 * fract(seed * 7.)) * (1. + 0.5 * k) / max(0.4, -mv.z)); }`,
      fragmentShader: `varying float a; void main() { float d = length(gl_PointCoord - 0.5) * 2.; float e = a * (1. - smoothstep(0.3, 1., d)); if (e < 0.01) discard; gl_FragColor = vec4(0.62, 0.68, 0.76, e); }` });
    V.snow = new THREE.Points(g, m); V.snow.frustumCulled = false; V.snow.renderOrder = 7; root.add(V.snow);
    V.veil = new THREE.Mesh(new THREE.SphereGeometry(300, 20, 12), new THREE.MeshBasicMaterial({ color: 0x56657a, side: THREE.BackSide, transparent: true, opacity: 0, fog: false, depthWrite: false })); V.veil.frustumCulled = false; V.veil.renderOrder = -1; root.add(V.veil);
  }
  // 來時的纜車、履帶車
  { const c = zyCarMesh(0x8c2f26, '3'); c.position.set(-137.4, 0.05, 1); c.userData.set(1); root.add(c); }
  ZM.truck = ydCatMesh(); root.add(ZM.truck); ZM.truckOff = YD_TRUCK_Z; ZM.truckVis = null;
  return { root, shade: 0.98, animate() {} };
}
// 雪地履帶車 (朝 +x)
function ydCatMesh() {
  const g = new THREE.Group(), red = ckPaint(0xc4461e, 0.3, 0.42, 0.5), blk = ckBlack(), st = ckSteel(), rub = ckRubber(), gl = ckFlat(0x1a262c, 0.7, 0.15);
  for (const s of [-1, 1]) {
    for (const [x, r] of [[-2.2, 0.42], [-1.1, 0.34], [0, 0.34], [1.1, 0.34], [2.2, 0.42]]) { ckCyl(g, r, r, 0.62, 'z', blk, x, r + 0.1, s * 1.2, 18); ckCyl(g, r * 0.5, r * 0.5, 0.66, 'z', st, x, r + 0.1, s * 1.2, 12); }
    lb(g, 4.6, 0.09, 0.8, rub, 0, 0.06, s * 1.2); lb(g, 4.4, 0.09, 0.8, rub, 0, 0.93, s * 1.2); for (const e of [-1, 1]) { const q = lb(g, 0.09, 0.72, 0.8, rub, e * 2.6, 0.5, s * 1.2); q.rotation.z = -e * 0.12; }
    for (let i = 0; i < 15; i++) { lb(g, 0.07, 0.1, 0.84, st, -2.2 + i * 0.32, 0.03, s * 1.2); lb(g, 0.07, 0.1, 0.84, st, -2.1 + i * 0.3, 1.0, s * 1.2); }
  }
  lb(g, 5.0, 0.55, 1.6, blk, 0, 0.72, 0); lb(g, 5.2, 0.16, 2.9, red, -0.1, 1.12, 0);
  lb(g, 1.9, 0.75, 2.2, red, 1.1, 1.55, 0); lb(g, 1.7, 0.7, 2.2, red, 1.1, 2.55, 0); lb(g, 1.84, 0.75, 2.1, gl, 1.1, 2.05, 0); for (const z of [-1.08, 1.08]) for (const x of [0.2, 1.1, 2.0]) lb(g, 0.09, 0.9, 0.07, red, x, 2.05, z); { const w = lb(g, 0.05, 1.0, 2.0, gl, 2.08, 2.1, 0); w.rotation.z = 0.12; }
  lb(g, 2.6, 0.7, 2.5, red, -1.35, 1.5, 0); for (const z of [-1.22, 1.22]) { lb(g, 2.6, 0.08, 0.08, st, -1.35, 2.3, z); for (const x of [-2.6, -1.35, -0.1]) lb(g, 0.06, 0.5, 0.06, st, x, 2.08, z); } lb(g, 2.5, 0.06, 2.3, blk, -1.35, 1.87, 0);
  // 推雪鏟、車頂燈、排氣管
  for (let i = 0; i < 5; i++) { const b = lb(g, 0.09, 0.3, 3.7, red, 3.25 + Math.abs(i - 2) * 0.09, 0.2 + i * 0.24, 0); b.rotation.z = (i - 2) * -0.22; } for (const z of [-0.7, 0.7]) ckRod(g, [2.4, 0.7, z], [3.25, 0.6, z], 0.07, blk);
  const li = MATS.ydHead || (MATS.ydHead = new THREE.MeshBasicMaterial({ color: 0xfff2cc })); for (const z of [-0.8, -0.3, 0.3, 0.8]) lb(g, 0.12, 0.17, 0.26, li, 1.98, 3.02, z); lb(g, 0.12, 0.05, 2.0, blk, 1.9, 2.93, 0); ckCyl(g, 0.07, 0.07, 1.1, 'y', blk, 0.0, 2.9, -1.0);
  const out = new THREE.Group(); out.add(ckMerge(g)); return out;
}
function ydEndTick(dt) {
  const P = ZM.pts[ZM.pts.length - 1], g = ZM.truck, t = game.time, run = ZM.stage >= ZM.pts.length - 1; if (!g || !P) return;
  let q = 0; if (ZM.outro) { const u = Math.max(0, t - ZM.outro.t0 - 1.1); q = u * u * 0.8; }
  const e = Math.max(0, P.x + q - 169); g.visible = true; g.position.set(P.x + q, YD_UP + 0.02 - e * 0.3 + (run ? Math.sin(t * 33) * 0.012 : 0), P.z + YD_TRUCK_Z); g.rotation.z = -Math.min(0.29, e * 0.08);
  if (run && Math.random() < 0.4) PS.soft.spawn(new V3(g.position.x, g.position.y + 3.5, g.position.z - 1), new V3(rand(-1.5, -0.4), rand(0.6, 1.4), rand(-0.3, 0.3)), [0.4, 0.42, 0.45], rand(0.6, 1.2), 0.3, 1.8, 0.45, 0, 0.6);
  if (ZM.outro) for (const s of zmSv()) if (s.model) s.model.visible = false;   // 都在車上了
  if (ZM.outro && q > 0.2) for (let i = 0; i < 3; i++) PS.soft.spawn(new V3(g.position.x - 2.6, g.position.y + 0.3, g.position.z + rand(-1.6, 1.6)), new V3(rand(-4, -1), rand(0.8, 2.6), rand(-1, 1)), [0.72, 0.78, 0.86], rand(0.5, 1), 0.3, 2, 0.6, 0.3, 0.5);
  if (run && t > (ZM.truckSnd || 0) && nearCam(g.position, 90)) { ZM.truckSnd = t + 0.9; Snd.play('zRotor', { pos: g.position.clone(), vol: 0.95, rate: ZM.outro ? 0.46 : 0.3, range: 45, curve: 1 }); }
}

// ---------------------------------------------------------------------
//  每一格 (主機 + 客人):畫面與聲音
// ---------------------------------------------------------------------
function ydVis(dt) {
  if (!ydOn()) return; const Y = ZM.yd, V = Y.V, t = game.time, k = ydGustK(t), cp = camera.position; if (!V) return;
  // 火盆
  const near = [];
  V.fires.forEach((F, i) => {
    const on = ydLit(i), left = Y.fire[i] - t; F.em.visible = F.s.visible = F.ring.visible = on; if (!on) return;
    const fade = clamp(left / 12, 0.35, 1), d = cp.distanceTo(F.p); near.push([d, F, fade]);
    F.s.material.opacity = (0.4 + 0.12 * Math.sin(t * 13 + i)) * fade; F.ring.material.opacity = d < 26 ? 0.4 * fade : 0;
    if (d < 55) for (let q = 0; q < (d < 22 ? 2 : 1); q++) if (Math.random() < 0.7) PS.fire.spawn(new V3(F.p.x + rand(-0.2, 0.2), F.p.y + 0.75, F.p.z + rand(-0.2, 0.2)), new V3(rand(-0.2, 0.2) + k * 1.6, rand(0.9, 1.7), rand(-0.2, 0.2)), [1, 0.62, 0.28], rand(0.35, 0.65), rand(0.45, 0.7) * fade, 0.12, 0.9, 0, 0.4);
    if (d < 30 && Math.random() < 0.12) PS.add.spawn(new V3(F.p.x, F.p.y + 0.9, F.p.z), new V3(rand(-0.6, 0.6) + k * 3, rand(1.2, 2.6), rand(-0.6, 0.6)), [1, 0.6, 0.25], rand(0.5, 1.1), 0.04, 0.01, 1, -0.05, 0.4);
    if (d < 22 && t > (F.sT || 0)) { F.sT = t + 2.2; Snd.play('yFire', { pos: F.p.clone().add(new V3(0, 0.7, 0)), vol: 0.5, range: 9, curve: 1, rate: rand(0.9, 1.1) }); }
  });
  near.sort((a, b) => a[0] - b[0]); V.fl3.forEach((l, i) => { const n = near[i]; if (!n) { l.intensity = 0; return; } l.position.set(n[1].p.x, n[1].p.y + 1.5, n[1].p.z); l.intensity = (2.3 + 0.35 * Math.sin(t * 11 + i * 2) + 0.25 * Math.sin(t * 23)) * n[2]; });
  // 雪、霧
  const ind = Math.max(ENV.roof ? 0.75 : 0, ENV.indoor), u = V.snow.material.uniforms; V.snow.visible = !ENV.roof;
  u.k.value = k; u.t.value = t; u.px.value = renderer.domElement.height * 0.9; u.off.value.x += dt * (1.2 + 15 * k); u.off.value.y -= dt * (1.5 + 2.4 * k); u.off.value.z += dt * (0.5 + 5 * k);
  if (u.off.value.x > 3400) u.off.value.set(0, 0, 0);
  const kf = k * (1 - ind * 0.8), base = CUR_THEME.fogD * (ZM.outro ? 0.7 : 1); scene.fog.density = base + 0.04 * kf; V.fc = V.fc || new THREE.Color(0x56657a).convertSRGBToLinear(); scene.fog.color.copy(FOG_COLOR).lerp(V.fc, kf * 0.9); V.veil.position.copy(cp); V.veil.material.color.copy(scene.fog.color); V.veil.material.opacity = kf; V.veil.visible = kf > 0.01;
  if (k > 0.05 && t > (V.gs || 0)) { V.gs = t + 2.1; Snd.play('yGust', { vol: 0.85 * k * (1 - ind * 0.65), rate: rand(0.85, 1.15), rev: 0.2 }); }
  if (Y.g0 && Y.g0 !== V.gSeen) { V.gSeen = Y.g0; if (t < Y.g0 + 2 && !zmCine()) { HUD.hint('暴風雪來了 — 找火盆或進屋,在外面會很快失溫', 4); Snd.play('yGust', { vol: 0.7, rate: 0.7, rev: 0.4 }); } }
  // 雲海、爬上來的燈:牠們只會閃兩下
  V.cloud.material.map.offset.set(t * 0.0016 % 1, t * 0.0009 % 1);
  const two = p => { const q = (t + p) % 3.4; return q < 0.35 || (q > 0.7 && q < 1.05); }, three = () => { const q = t % 4.2; return q < 0.35 || (q > 0.7 && q < 1.05) || (q > 1.4 && q < 1.75); };
  V.climb.visible = !Y.full; V.climb.geometry.setDrawRange(0, Math.floor(V.climbN * clamp(0.3 + ZM.stage * 0.1, 0, 1))); V.climb.material.opacity = (two(0) ? 1 : 0.16) * (1 - kf);
  let n = 0; for (const a of actors) { if (n >= V.lamps.length) break; if (a.zkind !== 'common' || !a.alive || a.nid % 4 || !a.model || !a.model.visible || a.zCrawl || ZM.stage < 3 || Y.full) continue; const L = V.lamps[n++], f = two(a.nid * 0.01); L.visible = true; L.position.set(a.pos.x - Math.sin(a.yaw) * 0.38 + Math.cos(a.yaw) * 0.32, a.pos.y + 0.92 + Math.sin(t * 5 + a.nid) * 0.04, a.pos.z - Math.cos(a.yaw) * 0.38 - Math.sin(a.yaw) * 0.32); L.userData.b.visible = f; L.userData.s.material.opacity = f ? 0.95 : 0.12; }
  for (; n < V.lamps.length; n++) V.lamps[n].visible = false;
  const sg = ZM.stage === 3 ? [41.6, 2, 27.4] : ZM.stage === 4 || ZM.stage === 5 ? [95.4, YD_UP + 2.1, -37.7] : null; V.sig.visible = !!sg && three(); if (sg) V.sig.position.set(...sg);
  ydBoltVis(dt, t, V, Y);
  // 結霜的畫面
  const p = player, el = zmEl('ydFrost', 'position:fixed;inset:0;z-index:4;pointer-events:none;opacity:0;transition:opacity .4s;background:radial-gradient(ellipse at center,rgba(200,225,245,0) 42%,rgba(205,228,246,.55) 82%,rgba(232,243,252,.9) 100%)');
  el.style.opacity = p && p.alive && inGame() && !zmCine() && !ZM.outro ? clamp((p.zCold - 40) / 60, 0, 1) * 0.85 : 0;
  if (p && p.alive && p.zCold > 55 && Math.random() < dt * 1.2) { const f = new V3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)); for (let i = 0; i < 3; i++) PS.soft.spawn(new V3(p.pos.x + f.x * 0.5, p.pos.y + p.eyeH - 0.12, p.pos.z + f.z * 0.5), new V3(f.x * 0.5 + rand(-0.1, 0.1), rand(0, 0.15), f.z * 0.5), [0.8, 0.85, 0.9], 1, 0.06, 0.4, 0.16, 0, 1); }
}
// 閃電:充電 → 落雷 → 光慢慢退 (亮度有上限,不連續頻閃)
function ydBoltVis(dt, t, V, Y) {
  const armed = !!Y.ds && !Y.full;
  V.masts.forEach((M, i) => {
    const c = Y.si === i && Y.st && t < Y.st + YD_CHG ? (t - Y.st) / YD_CHG : -1; M.s.material.opacity = c >= 0 ? 0.5 + 0.5 * c : armed ? 0.25 + 0.1 * Math.sin(t * 3 + i) : 0; M.s.scale.setScalar(c >= 0 ? 3 + c * 4 : 2.4);
    M.ring.material.opacity = c >= 0 ? 0.55 + 0.35 * c : ydRun() ? 0.12 : 0; M.disc.material.opacity = c >= 0 ? 0.16 + 0.26 * c : 0; M.h.rotation.x = armed ? 0.7 : 0;
    if (c >= 0) { const g = M.g.position; for (let q = 0; q < 2; q++) PS.add.spawn(new V3(g.x + rand(-0.8, 0.8), g.y + rand(1, 17), g.z + rand(-0.8, 0.8)), new V3(rand(-2, 2), rand(-1, 2), rand(-2, 2)), [0.55, 0.82, 1], rand(0.12, 0.3), 0.09, 0.02, 1, 0, 1); if (t > (V.arc || 0)) { V.arc = t + 0.9; Snd.play('yArc', { pos: new V3(g.x, g.y + 2, g.z), vol: 0.9, range: 30, rate: rand(0.9, 1.15) }); } }
  });
  if (Y.si >= 0 && Y.st && t >= Y.st + YD_CHG && Y.sl < Y.st) { Y.sl = t; const [x, z] = YD_MASTS[Y.si]; ydBolt(new V3(x, YD_UP + 17, z), 1); }
  // 遠處的雷光
  if (t > V.far && !Y.full) { V.far = t + rand(11, 24); if (!ydRun()) { V.flA = 0.35; V.fl = t; V.ufT = t; Snd.play('yThunder', { vol: 0.32, rate: rand(0.5, 0.7), delay: rand(0.8, 2), rev: 0.6 }); } }
  const q = t - V.fl, f = q >= 0 && q < 0.7 ? Math.exp(-q * 6) * V.flA : 0; hemi.intensity = V.hemi * (1 + 1.5 * f); V.boltL.intensity = V.flA > 0.6 ? 5 * f : 0;
  { const u = t - (V.ufT || -9), o = u < 1.1 ? Math.sin(clamp(u / 1.1, 0, 1) * Math.PI) : 0; V.ufo.visible = o > 0.01 && ZM.stage >= 2; if (V.ufo.visible) { V.ufoM.material.opacity = 0.5 * o; V.ufoL.forEach(l => { l.material.opacity = 0.55 * o; }); } }
  V.dome.rotation.y = 0.35 + 0.4 * Math.sin(t * 0.03); V.dome2.rotation.y = -1.9 + 0.35 * Math.sin(t * 0.025); ydDsVis(t, V, Y, f);
  if (V.bolt) { V.bolt.material.opacity = clamp(1 - (t - V.bt) / 0.38, 0, 1); if (t > V.bt + 0.38) ydDrop(V); }
  // 發射塔:紅燈 → 起火、傾斜 → 結尾倒下
  const A = V.ant, w = Y.full ? t - Y.full : 0; V.antL.visible = !Y.full && Math.sin(t * 2.4) > 0;
  const fall = ZM.outro ? clamp((t - ZM.outro.t0 - 1.9) / 4, 0, 1) : 0; A.rotation.z = Y.full ? 0.05 * clamp(w / 5, 0, 1) + fall * fall * 1.35 : 0;
  if (Y.full && nearCam(A.position, 120)) for (let i = 0; i < 2; i++) { const h = rand(6, 30), s = Math.sin(A.rotation.z), c = Math.cos(A.rotation.z), o = new V3(A.position.x - s * h + rand(-0.8, 0.8), A.position.y + c * h, A.position.z + rand(-0.8, 0.8)); if (Math.random() < 0.5) PS.fire.spawn(o, new V3(rand(-0.3, 0.3), rand(1, 2), rand(-0.3, 0.3)), [1, 0.6, 0.25], rand(0.4, 0.8), 1.1, 0.3, 0.8, 0, 0.3); else if (Math.random() < 0.3) PS.soft.spawn(o, new V3(1, 1.6, 0.3), [0.1, 0.1, 0.12], 2.2, 0.8, 3.4, 0.5, -0.03, 0.3); if (Math.random() < 0.08) PS.add.spawn(o, new V3(rand(-2, 2), 0, rand(-2, 2)), [1, 0.7, 0.35], 1.2, 0.09, 0.03, 1, 0.5, 0.3); }
}
// 自毀倒數:警示燈、警報、廣播報時;時間到或開車離開之後爆炸
function ydDsVis(t, V, Y, f) {
  const D = zmCh().destruct, on = ydRun(); for (const [i, b] of V.beac.entries()) b.material.opacity = on ? 0.15 + 0.85 * Math.max(0, Math.sin(t * 5 + i)) ** 2 : 0;
  if (on) {
    const left = ydLeft(); if (V.flA <= 0.6 || f < 0.05) { V.boltL.color.setHex(0xff3018); V.boltL.position.set(clamp(camera.position.x, 86, 150), YD_UP + 6.5, clamp(camera.position.z, -24, 24)); V.boltL.intensity = 1.5 * Math.max(0, Math.sin(t * 5)) ** 2; } else V.boltL.color.setHex(0xbfe0ff);
    if (!V.dsOn) { V.dsOn = 1; V.left = D.left.filter(o => o[0] < left - 1); }
    if (!V.dsC && t > Y.ds + 5.2) { V.dsC = 1; if (left > 30) HUD.center('自毀程式啟動', `實驗室 ${Math.ceil(left)} 秒後爆炸 — 解開三個鎖控箱,開履帶車離開`, 5, '#ff5a3a'); }
    if (t > (V.sir || 0)) { V.sir = t + (left < 30 ? 2.6 : 4.4); Snd.play('zAlarm', { vol: left < 30 ? 0.42 : 0.26, rate: left < 30 ? 1.15 : 0.94, rev: 0.4 }); }
    while (V.left.length && left <= V.left[0][0]) zmTalk(V.left.shift()[1], true);
    if (left < 25) shake = Math.max(shake, 0.05 + 0.12 * (1 - left / 25));
  } else if (V.dsOn && V.flA <= 0.6) V.boltL.color.setHex(0xffa050);
  if (ZM.outro && Y.ds && !Y.full && t > ZM.outro.t0 + 1.7) Y.full = t;
  if (!Y.full || t > Y.full + 7) return;
  if (!V.bm) { V.bm = [[104, 3, -46, 0, 2.6], [124, 10, -76, 0.25, 3.2], [92, 4, -66, 0.6, 2.8], [130, 4, -46, 1.3, 2.6], [109, 8, 3, 0.45, 2.6], [96, 1, 12, 0.8, 1.6], [121, 6, -8, 1.1, 2], [84, 2, 24, 1.5, 1.6], [126, 2, 18, 1.8, 1.8], [100, 3, -8, 2.3, 2.4], [134, 1, -22, 2.7, 1.7]]; Snd.play('explosion', { vol: 1, rate: 0.55, rev: 0.7 }); Snd.play('yThunder', { vol: 1, rate: 0.6, rev: 0.6 }); }
  while (V.bm.length && t >= Y.full + V.bm[0][3]) { const [x, y, z, , k] = V.bm.shift(), P = new V3(x, YD_UP + y, z); fxExplosion(P, k); V.fl = t; V.flA = 0.55; V.boltL.color.setHex(0xffa050); V.boltL.position.copy(P); Snd.play('explosion', { pos: P, vol: 1, range: 150, curve: 0.5, rate: rand(0.6, 0.85), rev: 0.6 }); shake = Math.max(shake, 0.7); for (let i = 0; i < 26; i++) PS.fire.spawn(P.clone().add(rv3(2.5 * k)), new V3(rand(-3, 3), rand(2, 9), rand(-3, 3)), [1, 0.55, 0.2], rand(0.6, 1.4), rand(1.6, 3) * k, 0.4, 0.9, -0.05, 0.6); if (x === 109) V.dome.visible = false; }
  V.boltL.intensity = 5 * Math.max(0.25, 1 - (t - V.fl) * 1.4);
  for (let i = 0; i < 3; i++) { const P = new V3(rand(82, 136), YD_UP + rand(0, 4), rand(-30, 30)); PS.fire.spawn(P, new V3(rand(-0.4, 0.4), rand(2, 5), rand(-0.4, 0.4)), [1, 0.5, 0.2], rand(0.6, 1.2), rand(1.6, 3), 0.4, 0.85, -0.05, 0.4); if (i === 0) PS.soft.spawn(P, new V3(2, 4, 0), [0.09, 0.08, 0.09], 3, 1.6, 7, 0.55, -0.04, 0.4); }
}
function ydBolt(p, big) {
  const V = ZM.yd.V, t = game.time; ydDrop(V);
  const g = [], top = new V3(p.x + rand(-26, 26), p.y + 85, p.z + rand(-26, 26)), seg = (a, b, r) => { const d = b.clone().sub(a), L = d.length(), c = new THREE.CylinderGeometry(r, r, L, 5, 1, true); c.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()), new V3(1, 1, 1))); g.push(c); };
  let a = top; for (let i = 1; i <= 15; i++) { const u = i / 15, b = top.clone().lerp(p, u); if (i < 15) b.add(new V3(rand(-3, 3), rand(-1, 1), rand(-3, 3))); seg(a, b, (0.16 + 0.1 * u) * big); if (i % 4 === 2) { let c = b; for (let j = 0; j < 4; j++) { const e = c.clone().add(new V3(rand(-5, 5), rand(-6, -2), rand(-5, 5))); seg(c, e, 0.07 * big); c = e; } } a = b; }
  const G = mergeGeos(g); G.deleteAttribute('color'); V.bolt = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ color: 0xd8ecff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); V.bolt.frustumCulled = false; V.root.add(V.bolt); V.bt = t;
  V.fl = t; V.flA = big > 1 ? 1.2 : 1; V.boltL.color.setHex(0xbfe0ff); V.boltL.position.set(p.x, YD_UP + 6, p.z);
  Snd.play('yThunder', { pos: new V3(p.x, YD_UP + 6, p.z), vol: 1, range: 90, curve: 0.6, rate: big > 1 ? 0.8 : rand(0.95, 1.1), rev: 0.5 });
  const d = Math.hypot(camera.position.x - p.x, camera.position.z - p.z); shake = Math.max(shake, clamp(0.7 - d / 60, 0.1, 0.6) * big);
  for (let i = 0; i < 46; i++) { const r = rand(0, TAU), q = rand(3, 13); PS.add.spawn(new V3(p.x, YD_UP + rand(0.2, 2), p.z), new V3(Math.cos(r) * q, rand(1, 8), Math.sin(r) * q), [0.7, 0.88, 1], rand(0.2, 0.6), 0.1, 0.02, 1, 0.8, 0.6); }
  for (let i = 0; i < 14; i++) { const r = rand(0, TAU); PS.soft.spawn(new V3(p.x + Math.cos(r) * 2, YD_UP + 0.4, p.z + Math.sin(r) * 2), new V3(Math.cos(r) * 5, rand(0.6, 2), Math.sin(r) * 5), [0.7, 0.76, 0.84], rand(0.7, 1.4), 0.6, 3, 0.55, 0, 1); }
}

// ---------------------------------------------------------------------
//  主機
// ---------------------------------------------------------------------
function ydHost(dt) {
  if (!ydOn()) return; const Y = ZM.yd, t = game.time; if (game.state !== 'live' || zmCine()) return;
  if (!Y.gn) Y.gn = t + 45;
  if (t > Y.gn && !Y.full) { Y.g0 = t; Y.gn = t + YD_GUST + rand(34, 50); if (Math.random() < 0.5 && !ZM.finEnd) { ZM.hordeT = Math.min(ZM.hordeT, t + 6); } }
  // 體溫:在外面慢慢掉,暴風雪掉得快;進屋或靠近火回暖。太冷會扣血,但不會直接凍死
  const g = ydGustK(t);
  for (const s of zmSv()) {
    if (!s.alive || s.zCaged) { s.zCold = 0; continue; }
    const w = ydWarm(s), r = w ? -13 : (0.62 + 2.1 * g) * (s.isBot ? 0.55 : 1) * (Y.full ? 0.5 : 1) * (zxAdrOn(s) ? 0 : 1); s.zCold = clamp((s.zCold || 0) + r * dt, 0, s.isBot ? 80 : 100);
    if (s.zCold >= 100 && !s.downed && t > (s.zColdT || 0)) { s.zColdT = t + 1.6; if (s.hp > 18) applyDamage(s, null, 3, 'chest', '失溫', 1, new V3(0, 0, 1)); }
  }
  // 落雷
  if (ydRun() && Y.si >= 0 && Y.st && t >= Y.st + YD_CHG && Y.hit !== Y.st) { Y.hit = Y.st; ydStrike(YD_MASTS[Y.si]); }
  if (ydRun() && t > Y.ds + 14 && t > Math.max(Y.st, Y.as) + 19) {      // 沒有人引雷:自己挑殭屍最多、旁邊沒有人的塔
    let b = -1, bn = -1; YD_MASTS.forEach(([x, z], i) => { if (zmSv().some(s => s.alive && Math.hypot(s.pos.x - x, s.pos.z - z) < YD_R + 1)) return; const n = actors.filter(a => a.zkind && a.alive && Math.hypot(a.pos.x - x, a.pos.z - z) < YD_R + 3).length + Math.random() * 0.5; if (n > bn) { bn = n; b = i; } });
    if (b >= 0) ydArm(b, null); else Y.as = t - 14;
  }
  // 時間到:已經在車上的人先走,其他人來不及了
  if (ydRun() && ydLeft() <= 0) { if (ZM.heli && zmHeliLanded() && zmSv().some(s => s.alive && s.zBd)) { if (!Y.go) { Y.go = 1; bdLast(); const lost = zmEvWait(); for (const s of lost) killActor(s, null, '自毀爆炸'); if (lost.length) { const m = lost.map(s => s.name).join('、') + ' 沒來得及離開爆炸範圍'; HUD.hint(m, 4); NET.ev({ t: 'hi', s: m, d: 4 }); } } } else { Y.full = t; Y.dead = t + 1.8; } }
  if (Y.dead && t > Y.dead && game.state === 'live') { Y.dead = 0; zmFinish(false, '自毀程式倒數結束,沒有人來得及離開雪山'); }
}
// 充電的電弧聲會把附近的一般殭屍引過去 (已經貼到人身邊的不理它)
function ydLure(z) {
  const Y = ZM.yd; if (!Y || Y.si < 0 || !Y.st || !Y.by || game.time > Y.st + YD_CHG || z.zkind !== 'common' || !ydRun()) return null;
  const m = YD_MASTS[Y.si], dx = z.pos.x - m[0], dz = z.pos.z - m[1], d = Math.hypot(dx, dz) || 1; if (d > 26 || z.pos.y < YD_UP - 1) return null;
  if (zmSv().some(s => s.alive && Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) < 2.5)) return null;
  z.zst = 'chase'; return { lure: 1, alive: true, zBile: 0, vel: new V3(), pos: new V3(m[0] + dx / d * 2, YD_UP, m[1] + dz / d * 2) };
}
function ydArm(i, by) { const Y = ZM.yd; Y.by = by; Y.si = i; Y.st = game.time; NET.ev({ t: 'yds', i, t0: r2n(Y.st) }); ydArmFx(i); }
function ydArmFx(i) { const [x, z] = YD_MASTS[i], d = player ? Math.hypot(player.pos.x - x, player.pos.z - z) : 99; HUD.hint(d < YD_R + 1 ? '雷要打下來了 — 離開藍圈!' : ['西塔', '北塔', '南塔', '中塔'][i] + '開始充電', 2.2); }
function ydStrike([x, z]) {
  const Y = ZM.yd, by = Y.by && Y.by.alive ? Y.by : null;
  for (const a of actors) {
    if (!a.alive || a.zCaged || a.pos.y < YD_UP - 2) continue; const dx = a.pos.x - x, dz = a.pos.z - z, d = Math.hypot(dx, dz); if (d > YD_R) continue; const dir = new V3(dx / (d || 1), 0.3, dz / (d || 1));
    if (a.team === 'CT') { applyDamage(a, null, 45, 'chest', '雷擊', 1, dir); if (a.alive && !a.downed) { a.vel.x += dir.x * 6; a.vel.z += dir.z * 6; } }
    else if (a.zkind === 'brute' || a.zMut) { applyDamage(a, by, 1100, 'chest', '雷擊', 1, dir, true); a.stunT = game.time + 1.8; }
    else { if (a.zPin) { a.zPin.zmPin = null; a.zPin = null; } killActor(a, by, '雷擊', false, dir); }
  }
}
function ydDirector(t) { if (ydRun() && !ZM.hordeOn && t > (ZM.zxWave || 0) && t > ZM.yd.ds + 9) { ZM.zxWave = t + (ZM.finEnd ? rand(26, 32) : rand(17, 22)); ZM.hordeLeft += Math.round(zmD().horde * 0.55); ZM.hordeSpot = null; ZM.hordeT = Math.min(ZM.hordeT, t + 0.5); } }
function ydAdvance(N, t) {
  if (!ydOn()) return;
  const k = Math.ceil(zmN() / 4), R = (n, x) => Array.from({ length: n }, () => x);
  if (N.kind === 'code') zmLoot(N, [...R(2 * k, ['med']), ...R(2 * k, ['ammo'])], 1.5, 4);
  if (N.kind === 'key' && N.i === 8) { ZM.yd.ds = ZM.yd.as = t; ZM.hordeT = Math.min(ZM.hordeT, t + 5); ZM.hordeLeft += Math.round(zmD().horde * 0.6); ZM.hordeSpot = null; }   // 讀了紀錄:自毀程式啟動
  if (N.kind === 'sync') zmLoot(ZM.pts[ZM.pts.length - 1], [...R(2 * k, ['med']), ...R(3 * k, ['ammo']), ['nade', 'he'], ['nade', 'he']], 2, 5);
}

// ---------------------------------------------------------------------
//  互動:點火盆、引雷
// ---------------------------------------------------------------------
function ydNear(p) {
  if (!ydOn() || !p.alive || p.downed) return null;
  let i = YD_FIRES.findIndex((f, k) => ZM.yd.fire[k] < game.time + 25 && Math.hypot(p.pos.x - f[0], p.pos.z - f[1]) < (p.isBot ? 5 : 2)); if (i >= 0) return { k: 'f', i };
  if (ydRun()) { i = YD_MASTS.findIndex(m => Math.hypot(p.pos.x - m[0], p.pos.z - m[1]) < 2.7); if (i >= 0) return { k: 'm', i }; }
  return null;
}
const ydCdLeft = () => { const Y = ZM.yd; return Math.max(0, Math.max(Y.st ? Y.st + YD_CHG + YD_CD : 0) - game.time); };
function ydUse(p) { if (NET.client) NET.send({ t: 'ydu' }); else ydDo(p); }
function ydDo(a) {
  const N = ydNear(a); if (!N) return false;
  if (N.k === 'f') { ZM.yd.fire[N.i] = game.time + YD_BURN; const f = YD_FIRES[N.i]; Snd.play('yFire', { pos: new V3(f[0], topGround(f[0], f[1]) + 0.8, f[1]), vol: 1, range: 16, rate: 0.8 }); hintA(a, '火點起來了,靠近就會回暖', 1.8); return true; }
  if (ydCdLeft() > 0) { hintA(a, `避雷塔還在放電,${Math.ceil(ydCdLeft())} 秒後可以再引雷`, 1.5); return false; }
  ydArm(N.i, a); return true;
}

// ---------------------------------------------------------------------
//  電腦隊友
// ---------------------------------------------------------------------
const YD_POSTS = [[111, -17.5], [116, -17], [107, -18], [113.5, -10], [110, -21.5], [106, -22], [116.5, -22], [104, -14]];
function ydBot(b) {
  if (!ydOn()) return false; const Y = ZM.yd, t = game.time;
  if (t > (b.ydF || 0)) { b.ydF = t + 1; const n = ydNear(b); if (n && n.k === 'f' && (b.zCold > 15 || ydGustK(t) > 0)) ydDo(b); }
  const go = (x, z, key, r) => { if (Math.hypot(b.pos.x - x, b.pos.z - z) < r) { b.curGoal = null; b.path = null; return true; } if (!b.curGoal || b.curGoal.yd !== key || (!b.path && t > (b.ydRe || 0))) { b.ydRe = t + 1.2; b.curGoal = { p: [x, z], yd: key, zxRun: 1 }; setBotGoal(b, x, z); } return false; };
  if (ydRun()) {
    // 充電中的塔旁邊:先跑開
    if (Y.si >= 0 && t < Y.st + YD_CHG) { const m = YD_MASTS[Y.si], d = Math.hypot(b.pos.x - m[0], b.pos.z - m[1]); if (d < YD_R + 1.5) { const q = YD_POSTS.slice().sort((p, q) => Math.hypot(p[0] - b.pos.x, p[1] - b.pos.z) - Math.hypot(q[0] - b.pos.x, q[1] - b.pos.z))[0]; go(q[0], q[1], 'flee', 1); return true; } }
  }
  // 快凍僵了:附近有火就過去暖一下
  if (!Y.ds && b.zCold > 62 && !b.ydWarm && !ZM.puz && !(b.curGoal && b.curGoal.revive) && !b.zCan) { let bi = -1, bd = 16; YD_FIRES.forEach((f, i) => { const d = Math.hypot(b.pos.x - f[0], b.pos.z - f[1]); if (d < bd && Math.abs(topGround(f[0], f[1]) - b.pos.y) < 2) { bd = d; bi = i; } }); if (bi >= 0) b.ydWarm = { i: bi, t: t + 12 }; }
  if (b.ydWarm) { const f = YD_FIRES[b.ydWarm.i]; if (b.zCold < 12 || t > b.ydWarm.t || ZM.puz || ZM.outro || Y.ds) b.ydWarm = null; else { if (go(f[0], f[1], 'warm', 2.6)) b.holdUntil = t + 0.5; return true; } }
  if (b.curGoal && b.curGoal.yd) { b.curGoal = null; b.path = null; }
  return false;
}

// ---------------------------------------------------------------------
//  HUD、連線、任務物件
// ---------------------------------------------------------------------
function ydHudTop(top) {
  if (!ydOn()) return top; const t = game.time, Y = ZM.yd;
  if (ydRun()) { const s = Math.ceil(ydLeft()), c = Math.ceil(ydCdLeft()), ch = Y.si >= 0 && t < Y.st + YD_CHG; return `<b style="color:${s <= 60 ? '#ff3a2a' : '#ff8a5a'};font-size:1.25em">實驗室爆炸倒數 ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</b> · ` + (ch ? '<b style="color:#7ad8ff">落雷中,離開藍圈!</b> · ' : '') + top; }
  return top;
}
function ydHudBits(p, bits) {
  if (!ydOn()) return; const c = Math.round(p.zCold || 0), N = ydNear(p), w = ydWarm(p);
  if (N && N.k === 'f') bits.push(`<b style="color:#ffb06a">按 E ${ydLit(N.i) ? '添柴' : '點燃火盆'}</b>`);
  if (N && N.k === 'm') bits.push(ydCdLeft() > 0 ? `避雷塔放電中 ${Math.ceil(ydCdLeft())} 秒` : '<b style="color:#7ad8ff">按 E 引雷到這座塔 — 三秒內跑開</b>');
  if (c >= 100) bits.push('<b style="color:#ff6a4a">凍傷中!快找火盆或進屋</b>'); else if (c > 20) bits.push(`<b style="color:${c > 75 ? '#ff9a6a' : '#a6d8ff'}">失溫 ${c}%</b>${w ? ' · 回暖中' : c > 75 ? ' · 腳步變慢了' : ''}`);
  if (ydGustK(game.time) > 0.3) bits.push('<b style="color:#dcecff">暴風雪</b>');
}
const ydNet = () => { const Y = ZM.yd; return Y ? [r2n(Y.g0), Y.fire.map(f => f > 1e8 ? -1 : f > game.time ? r2n(f) : 0), Y.si, r2n(Y.st), Y.full ? r2n(Y.full) : 0, r2n(Y.ds), zmSv().map(a => [a.nid, Math.round(a.zCold || 0)])] : 0; };
function ydFromNet(X) {
  const Y = ZM.yd; if (!X || !Y) return; Y.g0 = X[0]; X[1].forEach((f, i) => { Y.fire[i] = f < 0 ? 1e9 : f; }); if (X[3] > Y.st + 0.05) { Y.si = X[2]; Y.st = X[3]; } if (X[4] && !Y.full) { Y.full = X[4]; Y.si = -1; }
  if (X[5]) Y.ds = X[5];
  for (const [id, c] of X[6]) { const a = actors[id]; if (a) a.zCold = c; }
}
function ydNetIn(a, d) { if (d.t !== 'ydu') return false; ydDo(a); return true; }
function ydNetEv(d) { if (d.t !== 'yds') return false; const Y = ZM.yd; if (Y && d.t0 > Y.st + 0.05) { Y.si = d.i; Y.st = d.t0; ydArmFx(d.i); } return true; }
function ydActProp(P) {
  if (P.kind === 'truck') { P.prop = null; P.hot = null; return true; }
  if (P.kind !== 'key' || P.i !== 6) return false;
  // 研究紀錄的電腦:螢幕上是樣本的切片,旁邊一罐冰封的組織
  const M = zmMats(), g = new THREE.Group(); g.position.set(P.ox, topGround(P.ox, P.oz), P.oz); g.rotation.y = Math.atan2(P.x - P.ox, P.z - P.oz);
  lb(g, 2.0, 0.08, 0.8, ckPaint(0x5a666a, 0.4, 0.5, 0.4), 0, 0.86, 0); for (const x of [-0.9, 0.9]) lb(g, 0.1, 0.86, 0.7, ckBlack(), x, 0.43, 0); lb(g, 1.0, 0.68, 0.12, ckBlack(), -0.25, 1.32, -0.12); lb(g, 0.6, 0.04, 0.24, ckBlack(), -0.25, 0.92, 0.22);
  const sc = lb(g, 0.92, 0.6, 0.02, rfPaint('ydScreen', 384, 256, c => { c.fillStyle = '#06181c'; c.fillRect(0, 0, 384, 256); c.fillStyle = '#7ff0dc'; c.font = 'bold 30px sans-serif'; c.fillText('樣本 0213', 18, 42); c.font = '22px sans-serif'; c.fillText('來源：不明生物', 18, 76); for (let i = 0; i < 60; i++) { const a = i * 2.4, r = 6 + i * 1.1; c.strokeStyle = i % 3 ? '#2fae98' : '#ff9a6a'; c.lineWidth = 2; c.beginPath(); c.arc(270 + Math.cos(a) * r, 160 + Math.sin(a) * r * 0.8, 5 + i % 5, 0, TAU); c.stroke(); } c.fillStyle = '#ff6a4a'; c.fillText('未授權存取', 18, 230); }, true), -0.25, 1.33, -0.05); void sc;
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 18), new THREE.MeshBasicMaterial({ color: 0x7ff0dc, transparent: true, opacity: 0.5 })); jar.position.set(0.68, 1.16, 0); g.add(jar); const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 1), std({ color: 0x8a4a5a, roughness: 0.4 })); f.position.copy(jar.position); g.add(f);
  P.hot = lb(g, 0.16, 0.05, 0.1, M.sirenM, 0.25, 0.93, 0.2); zmAddMesh(g); P.prop = g; return true;
}
