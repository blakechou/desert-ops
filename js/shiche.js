'use strict';
// ======================================================================
//  第十八章的機制:行駛中的列車、停靠第七號水井站、失控、脫鉤與翻車 (結尾)
//   列車不動,沙漠往 -x 捲:速度只由幾個時間點決定,主機和客人各自算出一樣的結果
//   車頂:會被風往後推;橫樑掃過來要蹲下;掉下車會被拉回最近的車廂並受傷。感染者會從車頂邊緣、車窗爬進來,也會摔下去
//   ZM.rl = { ar 停穩的時間, dp 開車的時間, go 站門打開, fr 站外的火燒進來, rw 開始失控, br 拉下煞車, bw/bx 橫樑通過的時間與位置, bs 列車長 nid, V 畫面 }
// ======================================================================
const RL_V = 22, RL_TB = 12, RL_WAIT = 20, RL_CH = 480;
const rlOn = () => game.mode === 'zm' && CUR_MAP === 'lieche' && !!ZM.rl;
const rlStop = () => { const Y = ZM.rl; return !!Y && !!Y.ar && game.time >= Y.ar && !Y.dp; };
function rlSpeed(t = game.time) {
  const Y = ZM.rl; let v = RL_V; if (Y.ar) { if (Y.dp) v = Math.min(RL_V, 1.8 * Math.max(0, t - Y.dp)); else v = RL_V * clamp((Y.ar - t) / RL_TB, 0, 1); }
  if (Y.rw) v += 17 * sst(0, 12, t - Y.rw); if (Y.br) { const u = t - Y.br; v += -15 * sst(0, 2.2, u) * (1 - sst(4.5, 9, u)) + 6 * sst(5, 12, u); } return v;
}
function rlStnX(t = game.time) {   // 車站離停車位置還有多遠 (+ = 在前方)
  const Y = ZM.rl; if (!Y.ar) return 1e4; if (Y.dp) { const u = t - Y.dp, m = RL_V / 1.8; return -(u < m ? 0.9 * u * u : 0.9 * m * m + RL_V * (u - m)); } const u = Y.ar - t; return u <= 0 ? 0 : u <= RL_TB ? RL_V * u * u / (2 * RL_TB) : RL_V * RL_TB / 2 + RL_V * (u - RL_TB);
}
const rlBossA = z => { const S = z.zkind === 'common' && SKINS.T[z.skin]; return !!(S && S.wear && S.wear.boss); };
const rlAboard = a => Math.abs(a.pos.z) < 2.75 && a.pos.y > 0.9;
const rlWait = () => zmSv().filter(a => zmUp(a) && !rlAboard(a));
const rlBossUp = () => { const Y = ZM.rl, z = Y && Y.bs != null ? actors.find(a => a.nid === Y.bs) : null; return !!z && z.alive && rlBossA(z); };
function rlOkAt(N) { if (!rlOn() || !N) return true; const i = ZM.pts.indexOf(N); return i >= 6 && i <= 8 ? rlStop() : i === 9 ? rlStop() && !rlWait().length : i === 12 ? !!ZM.rl.bk && !rlBossUp() : true; }
const rlHeliIn = a => { const C = rlC('crew'); return a.pos.x > C.x1 + 1.3 && a.pos.x < C.x2 + 0.1 && Math.abs(a.pos.z) < 2.7 && a.pos.y > 0.9 && a.pos.y < RL_R - 0.4; };
const rlRoofed = a => a.pos.y > RL_R - 0.4 && Math.abs(a.pos.z) < 3.2;
const rlHurt = (v, part) => rlOn() && rlBossA(v) ? (part === 'head' ? 0.45 : 0.9) : 1;   // 列車長:爆頭也不會一下就倒
function rlSpawnBlock(n) { return n.z > 2.7 || n.x < 1 || n.x > rlC('loco').x1 - 1 || rlNeed(n.x, n.z) > (ZM.stage | 0); }

SFX.rlRoll = [2, sr => { const o = DSP.arr(sr, 2.8); DSP.mix(o, sN(sr, 2.8, { type: 'lp', f0: 190, attack: 0.4, hold: 1.8, decay: 0.6 }), 0, 1); DSP.mix(o, sN(sr, 2.8, { type: 'bp', f0: 520, q: 1.4, attack: 0.5, hold: 1.6, decay: 0.7 }), 0, 0.18); for (const t of [0.3, 0.44, 1.35, 1.49, 2.3]) DSP.mix(o, sM(sr, 0.3, [[88, 0.09, 1], [176, 0.05, 0.6], [640, 0.03, 0.25]]), t * sr, 0.8); return DSP.fade(DSP.norm(o, 0.75), sr, 0.4); }];
SFX.rlSqueal = [2, sr => { const o = DSP.arr(sr, 3.2); for (const [f, a] of [[1720, 1], [2580, 0.6], [3490, 0.35]]) DSP.mix(o, sN(sr, 3, { type: 'bp', f0: f, f1: f * 0.9, q: 34, attack: 0.25, hold: 1.7, decay: 1 }), 0, a); DSP.mix(o, sN(sr, 3, { type: 'hp', f0: 3000, attack: 0.2, hold: 1.6, decay: 1 }), 0, 0.14); return DSP.fade(DSP.norm(o, 0.6), sr, 0.5); }];
SFX.rlGlass = [2, sr => { const o = DSP.arr(sr, 1); DSP.mix(o, sN(sr, 0.3, { type: 'hp', f0: 2600, decay: 0.09, attack: 0.001 }), 0, 1); DSP.mix(o, sGR(sr, 0.9, { count: 44, glen: 0.02, f0: 2600, f1: 6800, spread: 0.8 }), 0.03 * sr, 0.7); return DSP.fade(DSP.norm(o, 0.75), sr, 0.2); }];
SFX.rlCrash = [1, sr => { const o = DSP.arr(sr, 4); DSP.mix(o, sN(sr, 3.6, { type: 'lp', f0: 420, f1: 90, attack: 0.004, hold: 0.5, decay: 2.6 }), 0, 1); for (let i = 0; i < 12; i++) DSP.mix(o, sM(sr, 0.9, [[70 + i * 13, 0.3, 1], [310 + i * 47, 0.16, 0.5], [1130 + i * 90, 0.07, 0.3]]), (0.02 + i * 0.17) * sr, 0.8 - i * 0.045); return DSP.fade(DSP.norm(o, 0.95), sr, 0.9); }];
SFX.rlBreath = [1, sr => { const o = DSP.arr(sr, 2.6); DSP.mix(o, sN(sr, 1, { type: 'bp', f0: 420, f1: 760, q: 1.2, attack: 0.5, decay: 0.45 }), 0, 0.7); DSP.mix(o, sN(sr, 1.3, { type: 'bp', f0: 620, f1: 300, q: 1.2, attack: 0.3, decay: 0.9 }), 1.15 * sr, 0.8); return DSP.fade(DSP.norm(o, 0.5), sr, 0.2); }];

function rlSwap(add, del) { let n = 0; for (const b of del) { const i = boxes.indexOf(b); if (i >= 0) { boxes.splice(i, 1); n++; } } for (const b of add) if (!boxes.includes(b)) { boxes.push(b); n++; } if (n) buildCollisionGrid(); }
function rlClear() {
  if (CUR_MAP === 'lieche' && RLX.stn.length) rlSwap(RLX.stn, RLX.doors.concat(RLX.gate));   // 還原成剛建好的樣子 (放補給品時要有月台)
  for (const a of actors) { a.rlU = 0; a.rlF = 0; a.rlW = 0; a.zFire = 0; rlFree0(a); } const e = $('rlBar'); if (e) e.style.display = 'none'; const s = $('rlRed'); if (s) s.style.opacity = 0; ZM.rl = null;
}
function rlMove(p, dt) {   // 車頂的風
  const live = !p.zmPin && !p.downed && game.state === 'live' && !zmCine(), w = live && rlRoofed(p) ? (p.crouch ? 0.14 : 0.55) * rlSpeed() / RL_V : 0; if (!w) return moveActor(p, dt);
  p.vel.x -= w; const ax = p.vel.x; moveActor(p, dt); if (Math.abs(p.vel.x - ax) < 0.01) p.vel.x += w;
}

// ---------------------------------------------------------------------
//  火焰
// ---------------------------------------------------------------------
function rlFlameMat(k = 1) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, a: { value: 1 }, w: { value: k } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float t, a, w; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main(){ vec2 p = vec2(vUv.x * w, vUv.y * 2.6); float k = n(p * vec2(1., 1.) - vec2(0., t * 1.5)) * .55 + n(p * 2.3 - vec2(t * .3, t * 2.7)) * .3 + n(p * 5.1 - vec2(0., t * 4.4)) * .15;
        float f = smoothstep(.0, .5, k * 1.35 - vUv.y * .95 + .02) * smoothstep(0., .03, vUv.y); vec3 c = mix(vec3(.55, .06, .01), vec3(1.25, .36, .05), f); c = mix(c, vec3(1.45, .68, .16), smoothstep(.72, 1., f) * (1. - vUv.y)); gl_FragColor = vec4(c * f * a, f * a); }` });
}

function rlBodyFlame() {   // 包住一個人的火 (每一團用自己的位置錯開)
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying float vS; void main(){ vUv = uv; vS = fract(modelMatrix[3].x * .13 + modelMatrix[3].z * .07) * 20.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float t; varying vec2 vUv; varying float vS;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main(){ vec2 p = vec2(vUv.x * 3.4 + floor(vS), vUv.y * 4.); float k = n(p - vec2(0., t * 3.2)) * .55 + n(p * 2.2 - vec2(0., t * 5.4)) * .3 + n(p * 4.6 - vec2(0., t * 8.)) * .15, d = abs(vUv.x - .5) * 2.;
        float f = smoothstep(.12, .62, k * 1.5 - d * d * 1.25 - vUv.y * .62 + .1) * smoothstep(0., .06, vUv.y) * smoothstep(1., .8, d); vec3 c = mix(vec3(.7, .1, .01), vec3(1.3, .5, .08), f); c = mix(c, vec3(1.6, 1.05, .4), smoothstep(.75, 1., f) * (1. - vUv.y)); gl_FragColor = vec4(c * f * .85, f * .85); }` });
}
// ---------------------------------------------------------------------
//  場景
// ---------------------------------------------------------------------
function liecheScene() {
  const root = campaignGroup(scene), M = rlMats(); for (const o of scene.children) if (o.isMesh && (o.renderOrder === -2 || o.renderOrder === -1) && !o.userData.lsGround && o.geometry && o.geometry.type === 'PlaneGeometry') o.visible = false;   // 內建的地面和地面陰影都不要,沙漠自己會動
  const Y = ZM.rl = { ar: 0, dp: 0, go: 0, fr: 0, rw: 0, br: 0, bw: 0, bx: 0, bs: null, bk: 0 }, V = Y.V = { root, D: 0 };
  // 車廂:每節一組,原點放在車廂中央 (結尾要翻)
  V.cars = RL_CAR.map(C => { const g = new THREE.Group(), cx = (C.x1 + C.x2) / 2; rlCar(C, g, null); const m = ckMerge(g), o = campaignGroup(root, cx, 0, 0); m.position.x = -cx; o.add(m); o.userData.C = C; return o; });
  V.door = RL_SD.map(x => { const o = campaignGroup(root, x, RL_F, 0); for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.08), M.rlDoor); d.position.set(s * 0.55, 1.1, 2.63); d.userData.s = s; d.castShadow = true; o.add(d); } return o; });
  { const g = new THREE.Group(); rlStation(g, null); V.stn = campaignGroup(root); V.stn.add(ckMerge(g)); V.gate = [-1, 1].map(s => { const h = campaignGroup(V.stn, RL_ST0.cx + 4 + s * 2.4, RL_F, RL_ST0.z2 + 0.2), d = new THREE.Mesh(new THREE.BoxGeometry(2.36, 3.9, 0.12), M.rlDoor); d.position.set(-s * 1.18, 1.95, 0); d.castShadow = true; h.add(d); h.userData.s = s; return h; });
    V.fm = rlFlameMat(16); V.fire = campaignGroup(V.stn); const FX = RL_RD.x, fl = (x, z, w, h, r) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), V.fm); m.position.set(x, h / 2, z); m.rotation.y = r; m.renderOrder = 4; V.fire.add(m); };
    for (const [z, h, w] of LITE ? [[67, 9, 90], [80, 19, 150]] : [[66, 7, 80], [71, 11, 100], [79, 17, 130], [92, 27, 180]]) fl(FX + (z % 7) - 3, z, w, h, 0); for (const q of [-1, 1]) for (const [d, h] of LITE ? [[15, 11]] : [[13.5, 7.5], [21, 14]]) fl(FX + q * d, 57 + d * 0.4, 34 + d, h, q * Math.PI / 2);   // 盡頭和兩側
    V.bm = rlBodyFlame(); V.bf = Array.from({ length: LITE ? 6 : 14 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.7).translate(0, 1.2, 0), V.bm); m.visible = false; m.renderOrder = 5; root.add(m); return m; }); if (!LITE) { V.bl = new THREE.PointLight(0xff7a28, 0, 11, 1.8); root.add(V.bl); }
    V.ff = rlFlameMat(20); V.front = new THREE.Mesh(new THREE.PlaneGeometry(RL_ST0.x2 - RL_ST0.x1, 2.6), V.ff); V.front.position.set(RL_ST0.cx, RL_F + 1.3, 24); V.front.renderOrder = 4; V.front.visible = false; for (const [z, h] of LITE ? [[4, 1.5]] : [[2.5, 1.25], [6, 1.6], [12, 2.1]]) { const m = new THREE.Mesh(V.front.geometry, V.ff); m.position.set(z % 3 - 1, (h - 1) * 1.3, z); m.scale.y = h; m.renderOrder = 4; V.front.add(m); } V.stn.add(V.front);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0xff6a20, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.32, fog: false })); gl.position.set(RL_ST0.cx, 11, 96); gl.scale.set(250, 80, 1); V.stn.add(gl); V.stn.visible = false; }
  { const g = new THREE.Group(); rlTerminal(g); V.term = campaignGroup(root, RL_LEN + 100, 0, 0); V.term.add(ckMerge(g)); V.tf = rlFlameMat(7); V.boom = campaignGroup(V.term); for (const [x, z, w, h, r] of [[2, 3, 16, 9, 0.3], [8, -3, 20, 13, -0.2], [-2, 0, 12, 7, 1.4], [12, 6, 18, 10, 0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), V.tf); m.position.set(x, h / 2, z); m.rotation.y = -Math.PI / 2 + r; m.renderOrder = 4; V.boom.add(m); } V.term.visible = V.boom.visible = false; }
  // 沙漠:地面和軌道靠貼圖捲動,沙丘、電桿、廢屋整段搬
  { const sand = rfPaint('rlSandP', 512, 512, c => { c.fillStyle = '#86704e'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 260; i++) { const x = srand() * 512, y = srand() * 512, r = 20 + srand() * 70; for (const o of [-512, 0, 512]) for (const q of [-512, 0, 512]) { const g = c.createRadialGradient(x + o, y + q, 0, x + o, y + q, r); g.addColorStop(0, i % 2 ? 'rgba(70,52,30,.16)' : 'rgba(190,160,115,.1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x + o - r, y + q - r, r * 2, r * 2); } } for (let i = 0; i < 700; i++) { c.fillStyle = i % 3 ? '#5a442a55' : '#d8bc8840'; c.fillRect(srand() * 512, srand() * 512, 1 + srand() * 5, 1 + srand() * 3); } }, false, { roughness: 1 }); sand.map.wrapS = sand.map.wrapT = THREE.RepeatWrapping;
    const mk = (w, d, z, y, m, u, v) => { const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * w / u, U.getY(i) * d / v); const o = new THREE.Mesh(g, m); o.position.set(RL_LEN / 2, y, z); o.receiveShadow = true; o.renderOrder = -2; o.userData.lsGround = 1; return o; };
    V.gm = sand.clone(); V.gm.map = sand.map.clone(); V.gm.map.needsUpdate = true; V.scn = campaignGroup(root); V.scn.add(mk(1100, 620, 0, -0.03, V.gm, 9, 9));
    const tr = rfPaint('rlTrackP', 256, 512, c => { c.fillStyle = '#4c4238'; c.fillRect(0, 0, 256, 512); for (let i = 0; i < 5200; i++) { c.fillStyle = ['#6b5e4e', '#352d25', '#857560', '#574a3c'][i & 3]; c.fillRect(srand() * 256, srand() * 512, 2 + srand() * 6, 2 + srand() * 6); } for (let i = 0; i < 4; i++) { c.fillStyle = '#2c2119'; c.fillRect(12 + i * 64, 96, 30, 320); } for (const y of [168, 336]) { c.fillStyle = '#7a7068'; c.fillRect(0, y, 256, 9); c.fillStyle = '#c0b8ac'; c.fillRect(0, y + 2, 256, 3); } const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, 'rgba(0,0,0,0)'); }, false, { roughness: 0.9 }); tr.map.wrapS = THREE.RepeatWrapping;
    V.tm = tr; V.scn.add(mk(1100, 7.4, 0, 0.0, tr, 3, 7.4));
    const IT = []; let k = new THREE.Group(), p = rlPen(k, null); const k0 = k, p0 = p, f = rlRnd(5), side = (s, x, z, r) => { if (s < 0) { k = k0; p = p0; } else { k = new THREE.Group(); p = rlPen(k, null); IT.push({ k, x, z, r }); } }, dm = rfPaint('rlDuneP', 256, 256, c => { c.fillStyle = '#9c8058'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 5) { c.fillStyle = y % 10 ? '#7a603c40' : '#c4a47238'; for (let x = 0; x < 256; x += 4) c.fillRect(x, y + Math.sin(x * 0.0982) * 2, 4, 2); } }, false, { roughness: 1 });
    for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, d = i < 20 ? f(26, 52) : f(60, 190), w = f(14, 34) * (d > 60 ? 1.8 : 1), h = f(1.6, 5.4) * (d > 60 ? 2.1 : 1), g = new THREE.SphereGeometry(1, 22, 9, 0, TAU, 0, Math.PI / 2), P = g.attributes.position, U = g.attributes.uv; for (let j = 0; j < P.count; j++) { const x = P.getX(j), z = P.getZ(j), r = Math.min(1, Math.hypot(x, z)); P.setY(j, Math.pow(1 - r, 0.9) * (1 + 0.3 * Math.sin(x * 4 + i))); U.setXY(j, x * w / 5, z * w / 6); } g.computeVertexNormals(); const dx = f(0, RL_CH); side(s, dx, d - w * 0.15, w * 1.02); const m = ckMesh(k, g, dm, dx, -0.25, s * (d + w * 0.7)); m.scale.set(w, h, w * 0.8); m.rotation.y = f(-0.5, 0.5); m.castShadow = false; }
    side(-1); V.pole = []; for (let i = 0; i < 10; i++) { const x = 24 + i * 48; V.pole.push(x); p.c(0.13, 7.6, 'y', M.rlDark, x, 3.8, -7.4, 8); p.b(0.1, 0.1, 2.4, M.rlDark, x, 7.3, -7); p.b(0.6, 0.14, 0.36, ckLit(0xffa858, 1.5), x, 7.1, -5.9); for (const y of [6.6, 7.6]) p.rod([x, y, -7.4], [x + 48, y - 0.0, -7.4], 0.02, M.rlDark); }
    for (let i = 0; i < 30; i++) { const s = i % 2 ? 1 : -1, x = f(0, RL_CH), z = s * f(9, 24), q = i % 5; side(s, x, 5, 11); if (q < 2) { const m = ckMesh(k, new THREE.DodecahedronGeometry(f(0.4, 1.3), 0), dm, x, 0.1, z); m.scale.y = 0.6; } else if (q === 2) for (let j = 0; j < 5; j++) { p.c(0.05, 1.2, 'y', M.rlRust, x + j * 2.2, 0.6, z, 6); if (j) p.rod([x + j * 2.2 - 2.2, 0.95, z], [x + j * 2.2, 0.95, z], 0.02, M.rlRust); } else if (q === 3) { p.c(0.06, 2.4, 'y', M.rlSt, x, 1.2, s * 5.4, 8); p.face(x, 2.2, s * 5.36, 0.9, 0.9, s > 0 ? Math.PI : 0, rlSign('km' + i, 128, 128, [['' + (i * 7 + 21), 64, 66, 66]], '#26343a')); } else { p.v(x, 0, z + s * 4, x + 6, f(1.6, 3), z + s * 4 + 0.4, M.rlConc); p.v(x, 0, z + s * 4, x + 0.4, f(2, 3.4), z + s * 9, M.rlConc); p.v(x + 5.6, 0, z + s * 4, x + 6, f(1, 2.6), z + s * 8, M.rlConc); } }
    // 送水管沿著鐵路一直到沙漠裡
    side(-1); p.rod([0, 0.9, 6.6], [RL_CH, 0.9, 6.6], 0.34, M.rlBlu); for (let i = 0; i < 40; i++) p.v(i * 12, 0, 6.3, i * 12 + 0.4, 0.8, 6.9, M.rlConc);
    // 靠車站那一側的沙丘、廢屋:平常併成一塊;車站在附近時改成一個一個放,會蓋到車站和街道的就不放
    const all = new THREE.Group(), g = ckMerge(k0); IT.forEach(q => { q.k = ckMerge(q.k); all.add(q.k.clone()); }); const g2 = ckMerge(all); V.ch = [0, 1].map(() => { const o = campaignGroup(V.scn), n = o.userData.near = new THREE.Group(); o.add(g.clone(), o.userData.far = g2.clone(), n); for (const q of IT) { const m = q.k.clone(); m.userData.q = q; n.add(m); } n.visible = false; return o; }); }
  // 燈:車內跟著鏡頭換位置的幾盞、路過的路燈 / 火光、車頭燈
  V.L = Array.from({ length: LITE ? 2 : 4 }, () => { const l = new THREE.PointLight(0xffc488, 0, 12, 1.7); root.add(l); return l; }); V.spots = []; for (const C of RL_CAR) { if (C.top || C.k === 'flat') continue; for (let x = C.x1 + 4; x < C.x2 - 2; x += 5) if (!rlDead(C, x)) V.spots.push([x, 3.75, 0]); } V.spots.push([1.5, 3.2, 0], [10, 3.2, 0]);
  V.out = new THREE.PointLight(0xffa858, 0, 26, 1.6); root.add(V.out); V.head = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0xffe8b8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.7, fog: false })); V.head.scale.setScalar(9); V.head.position.set(RL_LEN + 2.6, 1.8, 0); root.add(V.head);
  // 車頂上的橫樑 (低矮的號誌架)
  { const k = new THREE.Group(), p = rlPen(k, null), y = RL_R + 1.42; for (const s of [-1, 1]) { p.c(0.18, y + 1.4, 'y', M.rlRust, 0, (y + 1.4) / 2, s * 4.6, 12); p.rod([0, y - 1.2, s * 4.6], [0, y + 0.1, s * 3], 0.09, M.rlRust); } p.v(-0.25, y, -4.8, 0.25, y + 0.3, 4.8, M.rlYel, 1); p.v(-0.18, y + 0.9, -4.8, 0.18, y + 1.1, 4.8, M.rlRust, 2); for (let i = 0; i < 9; i++) p.rod([0, y + 0.3, -4.4 + i], [0, y + 0.9, -3.9 + i], 0.05, M.rlRust); for (const z of [-2.4, 0, 2.4]) p.b(0.5, 0.22, 0.22, ckLit(0xff3018, 2.2), -0.2, y + 0.45, z); V.beam = campaignGroup(root); V.beam.add(ckMerge(k)); V.beam.visible = false; }
  // 風裡的沙
  { const n = LITE ? 300 : 900, P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = Math.random(); V.dg = P; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); V.dust = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xa8977c, transparent: true, opacity: 0.2, depthWrite: false })); V.dust.frustumCulled = false; root.add(V.dust); }
  // 三個光點 (彩蛋):很遠的沙丘上
  V.eye = [[0, 5], [-3.4, 0], [3.4, 0]].map(([x, y]) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ydGlow(), color: 0xcfe0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); s.position.set(x, 24 + y, -180); s.scale.setScalar(3.4); root.add(s); return s; });
  ZM.truck = campaignGroup(root); ZM.truckVis = null; V.att = null;
  for (const z of actors) if (rlBossA(z)) z.name = '列車長';
  root.traverse(o => { if (o.geometry && o.material && o.material.vertexColors) lsWhite(o.geometry); }); return { root, get shade() { return 0.98 - 0.4 * ENV.indoor; }, animate() {} };
}

// ---------------------------------------------------------------------
//  主機
// ---------------------------------------------------------------------
function rlSay(L, clear) { zmTalk(L, clear); NET.ev({ t: 'rls', l: L }); }
function rlSync() {   // 停穩:開側門、放上月台的碰撞;開車:收起來
  const Y = ZM.rl, k = rlStop() ? (Y.go ? 2 : 1) : 0; if (Y.sk === k) return; const k0 = Y.sk; Y.sk = k; rlSwap(k ? RLX.stn.concat(k === 1 ? RLX.gate : []) : RLX.doors, k ? RLX.doors.concat(k === 2 ? RLX.gate : []) : RLX.stn.concat(RLX.gate));
  if (k && !k0) { Snd.play('zDoor', { vol: 0.8, rate: 0.7 }); if (game.state === 'live') HUD.center('停車了', '側門打開了 — 下車補給', 3.4, '#ffd27a'); }
}
function rlRescue(a) {   // 掉下車:拉回最近、而且已經走得到的車廂
  let b = null, bd = 1e9; for (const n of NAV.nodes) { if (n.z > 2.5 || rlNeed(n.x, n.z) > ZM.stage || n.x < 1) continue; const d = Math.abs(n.x - a.pos.x) + Math.abs(n.z) * 0.6 + (n.x > a.pos.x ? 1.5 : 0); if (d < bd) { bd = d; b = n; } } if (!b) return;
  a.pos.set(b.x, b.y + 0.03, b.z); a.vel.set(0, 0, 0); a.path = null; a.rlF = 0; if (!a.isBot) a.tp = (a.tp | 0) + 1; if (!a.downed) { applyDamage(a, null, 22, 'chest', '墜車', 1, new V3(0, -1, 0)); hintA(a, '差點掉下車 — 你抓住欄杆爬了回來', 2.2); }
}
// ---------------------------------------------------------------------
//  乘客:列車上的感染者本來就在車上 — 坐在位子上、躺在病床和臥鋪上、站在走道裡。車廂在有人走近以前就先坐滿
//   rlRs 1 = 車上的乘客、rlX = { p 座位, q 站起來以後的位置 }、rlR 靠多近會醒、rlWk 幾點會醒
// ---------------------------------------------------------------------
const rlFree0 = a => { a.rlRs = 0; a.rlX = null; a.rlWk = 0; a.rlSit = 0; };
const RL_FULL = { coachA: 11, coachB: 11, diner: 8, sleep: 7, bag: 5, gen: 4, coachC: 11, med: 9, crew: 6 };   // 每一節有幾個
// 位置 [x, y, z, 面向, 姿勢 (0 站 1 躺 3 坐), 起身後的 x, z]
function rlSlots(C) {
  const o = [], F = RL_F, E = -Math.PI / 2, W = Math.PI / 2, x = C.x1, st = (dx, z, yaw = rand(0, TAU)) => o.push([x + dx, F, z, yaw, 0]);
  for (const k in RLX.seat) { const [sx, s] = RLX.seat[k]; if (sx > C.x1 && sx < C.x2) o.push([sx - 0.02, F, s * (Math.random() < 0.5 ? 1.84 : 2.2), E, 3, sx + 0.7, s * 1.02]); }
  if (C.k === 'diner') { for (let i = 0; i < 6; i++) for (const q of [-0.85, 0.85]) o.push([x + 3 + i * 3 + q, F, -2.02, q < 0 ? E : W, 3, x + 3 + i * 3 + q, -1.05]); for (const d of [12, 15, 18]) st(d, 1.15, Math.PI); }
  else if (C.k === 'sleep') for (let i = 0; i < 4; i++) { const a = x + 1.2 + i * 4.3, m = Math.round(a + 2.2); for (const b of [a + 0.5, a + 3.8]) if (!(i === 2 && b > m)) o.push([b, F + 0.52, -0.78, 0, 1, m, -1.3]); st(m - x, -1.5, Math.PI); }
  else if (C.k === 'med') { for (const [d, s] of [[2.6, 1], [5.6, 1], [8.6, 1], [11.6, 1], [17.4, 1], [5.6, -1], [8.8, -1], [17.6, -1]]) o.push([x + d + 0.85, F + 0.66, s * 2.1, W, 1, x + d, s * 1.1]); st(10, 0.3); st(15, -0.6); }
  else if (C.k === 'crew') { o.push([x + 18.7, F + 0.54, -2.15, W, 1, x + 17, -1.2]); for (const d of [9, 12, 14, 20, 23]) st(d, rand(-0.8, 0.8)); }
  else if (C.k === 'bag') for (const d of [9, 12, 15, 18, 21, 24]) st(d, rand(-0.7, 0.7)); else if (C.k === 'gen') for (const d of [4, 8.5, 12, 16, 21]) st(d, rand(-0.5, 0.5));
  const seat = shuffle(o.filter(q => q[4] && boxFree(q[5], q[6], 0.3, RL_F + 0.4, RL_F + 1.7))), up = shuffle(o.filter(q => !q[4]));
  if (/^coach/.test(C.k)) for (const d of [6, 12, 19]) up.push([x + d + rand(-1, 1), F, rand(-0.7, 0.7), rand(0, TAU), 0]);
  const q = clamp(actors.filter(a => a.zkind === 'common').length / 38, 0.5, 1.25) * ({ easy: 0.8, hard: 1.15 }[game.diff] || 1), n = Math.round(RL_FULL[C.k] * q), ns = Math.min(seat.length, Math.ceil(n * 0.75));
  return seat.slice(0, ns).concat(up.slice(0, Math.max(1, n - ns)));
}
function rlSeatFill(sv) {   // 有人靠近之前先把車廂坐滿;看得到的位置不放
  const Y = ZM.rl, t = game.time, S = sv.filter(a => a.alive && !a.zCaged), open = !Y.s0 || zmCine(); if (!S.length || t < (Y.sT || 0)) return; Y.sT = t + 0.25; Y.s0 = 1; Y.sq = Y.sq || {}; const lead = Math.max(...S.map(a => a.pos.x));
  for (const C of RL_CAR) {
    if (!RL_FULL[C.k] || lead < C.x1 - 50 || lead > C.x2) continue; const L = Y.sq[C.k] = Y.sq[C.k] || rlSlots(C);
    for (let i = L.length - 1; i >= 0; i--) {
      const q = L[i], d = Math.min(...S.map(a => Math.hypot(a.pos.x - q[0], a.pos.z - q[2]))); if (d < 9 && !open) { L.splice(i, 1); continue; }
      if (!open && S.some(a => los(a.pos.x, a.pos.y + a.eyeH, a.pos.z, q[0], q[1] + 1.1, q[2]))) continue;
      let z = null; for (const a of actors) if (a.zkind === 'common' && !a.alive && !rlBossA(a) && !(q[4] && a.zBornVar === 'crawler') && t - (a.zDeadT || -99) > 1.5 && (!z || (a.zDeadT || -99) < (z.zDeadT || -99))) z = a; if (!z) break;
      if (!zmSpawnAt(z, { x: q[0], y: q[1], z: q[2] }, false)) continue; L.splice(i, 1); if (q[4] || !boxFree(z.pos.x, z.pos.z, 0.36, RL_F + 0.05, RL_F + 1.8)) z.pos.set(q[0], q[1], q[2]); z.yaw = q[3]; z.lastPos.copy(z.pos); z.model.position.copy(z.pos);
      rlFree0(z); z.rlRs = 1; if (q[4]) { z.rlX = { p: [q[0], q[1], q[2]], q: [q[5], RL_F, q[6]] }; z.zCrawl = false; hdSet(z, q[4]); z.rlR = q[4] === 1 ? rand(2, 4.5) : rand(2, 7.5); }
    }
  }
}
const rlHold = z => !!z.rlRs && rlOn() && rlNeed(z.pos.x, z.pos.z) > ZM.stage;                      // 門還沒開:裡面的不會醒
const rlKeep = z => !!z.rlRs && rlOn() && zmSv().some(a => a.alive) && z.pos.x > Math.max(...zmSv().filter(a => a.alive).map(a => a.pos.x)) - 12;   // 前面車廂的乘客不要收走
const rlNudge = (z, a, b) => { const t = game.time + rand(a, b); if (!z.rlWk || t < z.rlWk) z.rlWk = t; };
function rlWakeTick(sv) {
  const Y = ZM.rl, t = game.time, st = ZM.stage;
  if (Y.st0 !== st) { const a = Y.st0; Y.st0 = st; if (a != null && [2, 5, 9, 11].includes(st)) { const L = actors.filter(z => z.alive && z.rlRs && rlNeed(z.pos.x, z.pos.z) === st).sort((p, q) => p.pos.x - q.pos.x); L.slice(0, 5).forEach(z => rlNudge(z, 0.5, 2.6)); if (L.length) zmSnd(L[0], 'zScream', 0.7, 26); } }   // 門一開,離門最近的先衝出來
  for (const z of actors) if (z.rlWk && t > z.rlWk) { z.rlWk = 0; if (z.alive && z.zst !== 'chase' && !rlHold(z)) zmAggro(z, zmPickTarget(z)); }
}
function rlRouse() {   // 屍潮:附近的乘客先站起來,不夠的才從車外爬進來
  const S = zmSv().filter(zmUp), L = actors.filter(z => z.alive && z.rlRs && z.zst !== 'chase' && !rlHold(z) && S.some(s => Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) < 26)); L.forEach(z => rlNudge(z, 0.3, 5)); ZM.hordeLeft = Math.max(5, ZM.hordeLeft - L.length);
}
function rlWoke(z) {   // 醒來:記下起身的時間,旁邊的有時也會跟著醒
  if (!z.rlX) return; z.rlT0 = game.time; for (const a of actors) if (a !== z && a.alive && a.rlX && a.zFake && !rlHold(a) && Math.hypot(a.pos.x - z.pos.x, a.pos.z - z.pos.z) < 3.4 && Math.random() < 0.3) rlNudge(a, 0.4, 1.6);
}
function rlSeatMove(z) {   // 坐著不動;醒來以後從座位走到走道
  const X = z.rlX; if (!X) return false; z.vel.set(0, 0, 0); z.onGround = true; if (z.zFake) { z.pos.set(X.p[0], X.p[1], X.p[2]); return true; }
  const u = sst(0.3, 1, (game.time - (z.rlT0 || 0)) / HD.UP), p = X.p, q = X.q; z.pos.set(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u); if (u >= 1) z.rlX = null; return true;
}
function rlHost(dt) {
  if (!rlOn()) return; const Y = ZM.rl, t = game.time, st = ZM.stage; if (game.state !== 'live' || ZM.outro) return; const sv = zmSv(); rlSeatFill(sv); if (zmCine()) return; rlWakeTick(sv);
  for (const a of actors) {
    if (!a.alive || a.isHostage) continue; if (a.pos.y < 0.98 && !(a.pos.y < -30)) { if (a.zkind) { if (rlBossA(a)) { a.pos.set(rlC('loco').x2 - 5, RL_F + 0.05, 0); a.vel.set(0, 0, 0); } else killActor(a, null, '墜車'); } else if (!a.zCaged) { a.rlF = (a.rlF || 0) + dt; if (a.rlF > 0.5) rlRescue(a); } } else a.rlF = 0;
  }
  // 站外的火燒進月台
  if (Y.fr && !Y.dp && t > (Y.bT || 0)) { Y.bT = t + 0.5; const z = rlFront(); for (const a of actors) if (a.alive && !a.zCaged && a.pos.z > z - 0.6) if (a.zkind === 'common') { if (!a.zFire && !rlBossA(a)) rlIgnite(a); } else applyDamage(a, null, a.zkind ? 6 : a.isBot ? 2 : 4, 'chest', '火焰', 1, new V3(0, 0, -1), true); }
  if (t > (Y.zT || 0)) { Y.zT = t + 0.5; for (const z of actors) if (z.zFire && z.alive && t > z.zFireT + 15) applyDamage(z, null, 12, 'chest', '火焰', 1, new V3(0, 1, 0), true); }   // 燒太久自己也會倒
  // 橫樑
  const zone = st === 3 ? 0 : st === 10 ? 1 : -1, up = zone >= 0 ? sv.filter(a => zmStanding(a) && rlRoofed(a)) : [];
  if (Y.bw && t > Y.bw + 5) Y.bw = 0; if (!up.length) { if (!Y.bw) Y.bn = 0; } else if (!Y.bw) { if (!Y.bn) Y.bn = t + (st === 3 ? 7 : 5); else if (t > Y.bn) { Y.bx = up.reduce((s, a) => s + a.pos.x, 0) / up.length; Y.bw = t + 4; Y.bn = t + rand(st === 3 ? 13 : 9, st === 3 ? 18 : 13); Y.bl = null; NET.ev({ t: 'rlb', w: r2n(Y.bw), x: r2n(Y.bx) }); } }
  if (Y.bw) { const x = rlBeamX(), px = Y.bl == null ? x : Y.bl; Y.bl = x; for (const a of actors) { if (!a.alive || a.pos.x > px || a.pos.x <= x || a.pos.y < RL_R - 0.3 || a.pos.y + a.height < RL_R + 1.42) continue; if (a.zkind) { if (a.zkind === 'common') killActor(a, null, '橫樑', false, new V3(-1, 0, 0)); else applyDamage(a, null, 160, 'chest', '橫樑', 1, new V3(-1, 0, 0)); } else if (!a.isBot && !a.downed && !a.zCaged) { applyDamage(a, null, 30, 'chest', '橫樑', 1, new V3(-1, 0, 0)); a.vel.x = -7; hintA(a, '被橫樑掃到了 — 看到紅燈就蹲下', 2.2); } } }
  // 列車長:沿著走廊等在駕駛室
  if (st >= 11 && !Y.bk) { const z = actors.find(a => rlBossA(a)); if (!z) Y.bk = 1; else { if (z.alive) zmRecycle(z); if (zmSpawnAt(z, { x: rlC('loco').x2 - 5, y: RL_F, z: 0 }, false)) { z.hp = 1800 + 650 * zmN(); z.zCrawl = false; Y.bk = 1; Y.bs = z.nid; z.yaw = Math.PI; } } }
  if (Y.bs != null && !Y.bd && Y.bk && !rlBossUp()) { Y.bd = 1; rlSay([['岑博士', '他胸前的名牌……編號 0000。'], ['江予', '先別管那個，煞車！紅色的手把！']]); }
  // 失控後的對話
  if (Y.rw && !Y.r1 && t > Y.rw + 9) { Y.r1 = 1; if (st === 10) rlSay([['江予', '車在加速！窗外的燈都連成一條線了。'], ['岑博士', '不是他在加速。是他倒在油門上了。']]); }
}
const rlFront = () => { const Y = ZM.rl; const u = game.time - Y.fr; return !Y.fr ? 99 : 66 - 41 * clamp((u - 3) / 27, 0, 1) - 13 * sst(30, 78, u); };   // 從路的盡頭一路燒到月台
const rlBeamX = () => { const Y = ZM.rl; return Y.bx + Math.max(18, rlSpeed()) * (Y.bw - game.time); };
function rlAdvance(N, t) {
  if (!rlOn()) return; const Y = ZM.rl, i = ZM.pts.indexOf(N), k = Math.ceil(zmN() / 4), R = (n, x) => Array.from({ length: n }, () => x);
  if (['duo', 'sync'].includes(N.kind) || N.kind === 'key' && i !== 7) zmLoot({ x: N.ox == null || N.kind !== 'key' ? N.x : N.ox - 2, y: RL_F, z: 0 }, [...R(k, ['med']), ...R(2 * k, ['ammo'])], 0.5, 2.6);
  if (i === 5) { Y.ar = t + RL_WAIT; ZM.hordeT = Math.max(ZM.hordeT, t + RL_WAIT + 16); }
  if (i === 7) { Y.go = t; ZM.hordeT = Math.max(ZM.hordeT, t + 40); }
  if (i === 8) { Y.fr = t; ZM.hordeT = t + 1.6; ZM.hordeLeft += 16 + 3 * zmN(); }
  if (i === 9) { Y.dp = t; for (const z of actors) if (z.zkind && z.alive && z.pos.z > 2.72) zmRecycle(z); ZM.hordeSpot = null; }
  if (i === 10) { Y.rw = t; ZM.hordeT = Math.min(ZM.hordeT, t + 16); }
  if (i === 12) { Y.br = t; ZM.hordeT = t + 6; }
  if (i === 13) zmLoot({ x: N.x - 3, y: RL_F, z: 0 }, [...R(2 * k, ['med']), ...R(3 * k, ['ammo']), ['nade', 'he']], 0.5, 3);
  if ([5, 7, 8, 9, 10, 12].includes(i)) NET.ev({ t: 'rlt', s: rlNet() });
}
// 從哪裡冒出來:車頂邊緣 (1)、車窗 (2)、車站圍牆 (3)
function rlSpot(minD, maxD) {
  if (!rlOn()) return null; const S = zmSv().filter(zmStanding); if (!S.length) return null; const s = pick(S), st = ZM.stage;
  if (rlRoofed(s)) { for (let i = 0; i < 24; i++) { const x = s.pos.x + rand(6, 17) * (Math.random() < 0.62 ? 1 : -1), z = Math.random() < 0.5 ? -1.4 : 1.4; if (!rlTopX(x) || rlNeed(x, 0) > st || Math.abs(groundAt(x, z, RL_R + 0.3) - RL_R) > 0.1 || !boxFree(x, z, 0.42, RL_R + 0.05, RL_R + 1.8)) continue; return { x, y: RL_R, z, sea: 1 }; } return null; }
  if (s.pos.z > 2.9 || (rlStop() && Math.random() < 0.6 && st >= 6)) { if (!rlStop()) return null; if (!ZM.rl.fr && s.pos.z > 25) { for (let i = 0; i < 24; i++) { const x = RL_RD.x + (Math.random() < 0.5 ? -1 : 1) * (RL_RD.w - 1), z = clamp(s.pos.z + rand(-14, 14), 27, 47); if (S.some(a => Math.hypot(a.pos.x - x, a.pos.z - z) < 7) || !boxFree(x, z, 0.45, RL_F + 0.05, RL_F + 1.8)) continue; return { x, y: RL_F, z, sea: 3 }; } return null; }
    if (rlFront() > 23.6 && ZM.rl.fr) { for (let i = 0; i < 24; i++) { const x = RL_RD.x + rand(-1, 1) * (RL_RD.w - 1), z = clamp(rlFront() + 1, 25.4, 60.4); if (S.some(a => Math.hypot(a.pos.x - x, a.pos.z - z) < 5) || !boxFree(x, z, 0.45, RL_F + 0.05, RL_F + 1.8)) continue; return { x, y: RL_F, z, sea: 6 }; } return null; }
    for (let i = 0; i < 24; i++) { const e = ZM.rl.fr ? 1 : Math.random() < 0.5 ? 0 : 1, x = e ? rand(RL_ST0.x1 + 2, RL_ST0.x2 - 2) : (Math.random() < 0.5 ? RL_ST0.x1 + 1 : RL_ST0.x2 - 1), z = e ? Math.min(RL_ST0.z2 - 1, rlFront() + 1) : rand(6, 20); if (S.some(a => Math.hypot(a.pos.x - x, a.pos.z - z) < 7) || !boxFree(x, z, 0.45, RL_F + 0.05, RL_F + 1.8)) continue; return { x, y: RL_F, z, sea: ZM.rl.fr ? 6 : 3 }; } return null; }
  const far = (x, z) => S.every(a => Math.hypot(a.pos.x - x, a.pos.z - z) > 4.5), W = Object.values(RLX.win).filter(([x, w]) => Math.abs(x - s.pos.x) < 18 && rlNeed(x, 0) <= st && !rlStep(x, 0) && far(x, w) && !(rlStop() && w > 0) && boxFree(x, w, 0.42, RL_F + 0.05, RL_F + 1.8));
  if (s.pos.x < 17 && Math.random() < 0.6) for (let i = 0; i < 12; i++) { const x = rand(1.5, 13), z = Math.random() < 0.5 ? -1.6 : 1.6; if (far(x, z) && boxFree(x, z, 0.42, RL_F + 0.05, RL_F + 1.8)) return { x, y: RL_F, z, sea: 5 }; }   // 平車:翻過欄杆
  if (W.length) { const [x, z] = pick(W); return { x, y: RL_F, z, sea: 2 }; }
  for (let i = 0; i < 24; i++) { const x = s.pos.x + rand(-30, 30), z = Math.random() < 0.5 ? -1.4 : 1.4; if (!rlTopX(x) || rlNeed(x, 0) > st || Math.abs(groundAt(x, z, RL_R + 0.3) - RL_R) > 0.1 || !boxFree(x, z, 0.42, RL_R + 0.05, RL_R + 1.8)) continue; return { x, y: RL_R, z, sea: 1 }; }   // 沒有窗的車廂:爬上車頂,再從逃生口下來
  return null;
}
const RL_CT = { 1: 1.05, 2: 1.35, 5: 1.35 };   // 爬上來要多久
function rlClimb(z, k) { z.stunT = Math.max(z.stunT || 0, game.time + (RL_CT[k] || (k === 4 || k === 6 ? 0.1 : 0.8))); if (k === 6) { z.hp = Math.min(z.hp, 70); z.yaw = 0; } z.zst = 'chase'; if (RL_CT[k]) z.yaw = z.pos.z > 0 ? 0 : Math.PI; rlClimbFx(z, k); NET.ev({ t: 'rlc', i: z.nid, k }); }
function rlClimbFx(z, k) {
  z.rlU = game.time; z.rlK = k; z.rlG = 0; z.zFire = k === 6 ? 1 : 0; z.zFireT = game.time; if (k !== 2) rlClimbHit(z, k);
}
function rlIgnite(z) { z.zFire = 1; z.zFireT = game.time; z.hp = Math.min(z.hp, 70); rlClimbHit(z, 6); NET.ev({ t: 'rlc', i: z.nid, k: 6 }); }   // 被火牆追上的:著火,繼續跑
function rlClimbHit(z, k) {   // 玻璃碎、鐵皮響
  if (!nearCam(z.pos, 40)) return; const p = z.pos, s = Math.sign(p.z) || 1;
  if (k === 6) { Snd.play('yFire', { pos: p.clone(), vol: 0.9, range: 16, rate: 1.3 }); if (Math.random() < 0.6) zmSnd(z, 'zScream', 0.8, 30); for (let i = 0; i < 14; i++) PS.fire.spawn(new V3(p.x + rand(-0.4, 0.4), p.y + rand(0.2, 1.8), p.z + rand(-0.3, 0.6)), new V3(rand(-1.5, 1.5), rand(0.5, 3), rand(-3, 1)), [1, 0.5, 0.12], rand(0.4, 0.9), 0.09, 0.02, 1, 0, 0.5); return; }
  if (k === 2) { const q = new V3(p.x, RL_F + 1.5, s * 2.5); Snd.play('rlGlass', { pos: q, vol: 1, range: 24 }); for (let i = 0; i < 22; i++) PS.chunk.spawn(new V3(q.x + rand(-0.6, 0.6), q.y + rand(-0.4, 0.4), q.z), new V3(rand(-1.4, 1.4), rand(-0.5, 2), -s * rand(1, 4.5)), [0.62, 0.72, 0.76], rand(0.6, 1.1), 0.03, 0.02, 0.9, 1, 0.3); }
  else if (k === 1) { Snd.play('zDoor', { pos: p.clone(), vol: 0.55, rate: rand(1.4, 1.9), range: 20 }); for (let i = 0; i < 6; i++) PS.add.spawn(new V3(p.x + rand(-0.3, 0.3), RL_R, s * 2.65), new V3(rand(-6, -2), rand(0.5, 2.4), rand(-0.6, 0.6)), [1, 0.7, 0.3], 0.35, 0.04, 0.01, 1, 0.6, 0.3); }
}
function rlBot(b) {   // 火燒進來了:電腦隊友自己跑回車上,不要讓大家等 (卡住太久就直接拉上車)
  if (!rlOn() || ZM.stage !== 8 || !rlStop() || b.downed || b.zmPin) return false; const C = rlC('coachC'), i = actors.indexOf(b), x = C.x1 + 8 + (i % 6) * 1.6, t = game.time;
  if (rlAboard(b)) { b.rlW = 0; return false; } b.rlW = b.rlW || t; if (t - b.rlW > 32) { b.rlW = 0; b.pos.set(x, RL_F + 0.03, 0); b.vel.set(0, 0, 0); b.path = null; b.curGoal = null; return true; }
  if (!b.path || t > (b.rlG || 0)) { b.rlG = t + 2; b.curGoal = { p: [x, 0] }; setBotGoal(b, x, 0, RL_F); } return true;
}

// ---------------------------------------------------------------------
//  每一格 (主機 + 客人)
// ---------------------------------------------------------------------
function rlClimbVis() {   // 在人物動畫之後才套用,不然會被蓋掉
  if (!rlOn()) return; const t = game.time;
  // 爬上來的動作 (隊友端:動作可能比「活著」的消息先到)
  for (const z of actors) if (z.rlU && z.model) {
    const k = z.rlK, u = Math.max(0, (t - z.rlU) / (RL_CT[k] || 0.85)), m = z.model; if (u >= 1 || (!z.alive && !(NET.client && u < 0.4))) { z.rlU = 0; continue; } if (!z.alive) continue;
    const q = (1 - u) * (1 - u), d = Math.sign(z.pos.z) || 1;
    if (k === 1) { m.position.y = z.pos.y - 2.3 * q; m.position.z = z.pos.z + d * 1.35 * q; m.rotation.x = -0.7 * Math.sin(u * Math.PI); }
    else if (k === 3) m.position.y = z.pos.y + 2.6 * q;
    else if (k === 2 || k === 5) {   // 從車外撐上來 → 上半身探進來 → 翻進走道
      if (k === 2 && !z.rlG && u > 0.36) { z.rlG = 1; rlClimbHit(z, 2); } const w = 2.95 - Math.abs(z.pos.z), a = sst(0, 0.4, u), b = sst(0.38, 0.64, u), c = sst(0.62, 1, u), h = k === 2 ? 0.98 : 1.05;
      m.position.y = z.pos.y - 2 * (1 - a) - 0.15 * a * (1 - b) + h * b * (1 - c); m.position.z = z.pos.z + d * (w - 0.35 * b) * (1 - c); m.rotation.x = -1.25 * b * (1 - c);
    }
  }
}
function rlSideVis(s) {
  const V = ZM.rl.V, on = V.stn.visible; for (const o of V.ch) { const { near, far } = o.userData; near.visible = on; far.visible = !on; if (!on) continue; for (const m of near.children) { const { x, z, r } = m.userData.q, w = o.position.x + x - s; m.visible = !(Math.abs(w - RL_RD.x) < r + 17 && z < 68 || Math.abs(w - RL_ST0.cx) < r + 25 && z < 25); } }
}
function rlFireVis(s, dt) {   // 火海:繞過公車才燒起來;著火的感染者身上的火
  const Y = ZM.rl, V = Y.V, t = game.time, cp = camera.position, u = Y.fr ? t - Y.fr : -1, x = RL_RD.x; V.bm.uniforms.t.value = t; { const q = sst(0, 1.8, u); V.fire.scale.y = 0.1 + 0.9 * q; V.fm.uniforms.a.value = 0.4 + 0.24 * q; }
  if (Y.fr && V.fb !== Y.fr) { V.fb = Y.fr; if (u < 3) { Snd.play('explosion', { vol: 1.3, rev: 0.7 }); shake = Math.max(shake, 0.9); for (const [a, b, k] of [[-6, 69, 2.6], [8, 72, 3], [0, 78, 3.4]]) fxExplosion(new V3(x + a, 3, b), k); boomLight.color.setHex(0xff8a3a); boomLight.position.set(x, 6, 62); boomLight.intensity = 9; } }
  if (Y.fr && !V.fb2 && u > 1.3 && u < 5) { V.fb2 = 1; Snd.play('explosion', { vol: 1, rate: 0.8 }); fxExplosion(new V3(x + 13, 3, 58), 2.4); shake = Math.max(shake, 0.6); }
  if (V.stn.visible && Math.abs(s) < 1 && !Y.dp && cp.z > 3) { if (Math.random() < dt * (cp.z > 24 ? 26 : 8)) PS.fire.spawn(new V3(cp.x + rand(-9, 9), cp.y + rand(-1, 4), cp.z + rand(2, 12)), new V3(rand(-1, 1), rand(0.2, 1.4), rand(-3, -1)), [1, 0.5, 0.15], rand(1, 2.2), 0.035, 0.01, 1, 0, 0.3); if (t > (V.fs || 0)) { V.fs = t + 2.1; Snd.play('yFire', { vol: (Y.fr ? 0.75 : 0.3) * clamp((cp.z + 10) / 45, 0.25, 1), rate: rand(0.8, 1) }); } }
  let n = 0, near = null, nd = 1e9; for (const z of actors) {
    if (!z.zFire) continue; if (!z.alive && t - z.zFireT > 3 && (z.deathT || 0) > 2.5) { z.zFire = 0; continue; } if (!z.model || !z.model.visible) continue; const q = z.model.position, d = Math.hypot(q.x - cp.x, q.z - cp.z); if (d > 75) continue;
    if (n < V.bf.length) { const m = V.bf[n++], k = z.alive ? 1 : 0.42; m.visible = true; { const e = Math.min(0.42, d * 0.25) / Math.max(d, 0.1); m.position.set(q.x + (cp.x - q.x) * e, q.y - 0.05, q.z + (cp.z - q.z) * e); } m.rotation.y = Math.atan2(cp.x - q.x, cp.z - q.z); m.scale.set(z.alive ? 1 : 1.25, k * (z.alive ? 1 : Math.max(0.1, 1 - (z.deathT || 0) / 3)), 1); }
    if (d < nd && z.alive) { nd = d; near = q; } if (d < 34 && Math.random() < dt * 22) { const p = new V3(q.x + rand(-0.25, 0.25), q.y + rand(0.7, 1.9), q.z + rand(-0.25, 0.25)); if (Math.random() < 0.6) PS.fire.spawn(p, new V3(rand(-0.4, 0.4), rand(0.8, 2), rand(-0.4, 0.4)), [1, 0.45, 0.1], rand(0.3, 0.8), 0.06, 0.015, 1, 0, 0.5); else PS.soft.spawn(p, new V3(rand(-0.2, 0.2), rand(0.8, 1.5), rand(-0.2, 0.2)), [0.05, 0.045, 0.04], rand(0.8, 1.5), 0.2, 0.9, 0.45, -0.03, 0.6); }
  }
  for (; n < V.bf.length; n++) V.bf[n].visible = false; if (V.bl) { V.bl.intensity = near ? (1.8 + 0.5 * Math.sin(t * 19) + 0.3 * Math.sin(t * 31)) * clamp(1.6 - nd / 22, 0, 1) : 0; if (near) V.bl.position.set(near.x, near.y + 1.5, near.z); }
}
function rlVis(dt) {
  if (!rlOn()) return; const Y = ZM.rl, V = Y.V, t = game.time, cp = camera.position, st = ZM.stage, p = player, live = game.state === 'live' && !zmCine(), O = ZM.outro, inC = !!ENV.roof;
  if (!O) rlSync(); const v = O ? (V.ov == null ? rlSpeed() : V.ov) : rlSpeed(), run = Y.rw ? sst(0, 10, t - Y.rw) : 0; V.D += v * dt;
  V.gm.map.offset.x = (V.D / 9) % 1; V.tm.map.offset.x = (V.D / 3) % 1; { const b = Math.floor((cp.x + V.D) / RL_CH - 0.5) * RL_CH - V.D; V.ch[0].position.x = b; V.ch[1].position.x = b + RL_CH; }
  if (!O) { V.scn.rotation.x = v / RL_V * (0.0035 * Math.sin(t * 2.1) + 0.002 * Math.sin(t * 5.3)) * (1 + run); for (const c of V.cars) { const C = c.userData.C; c.visible = cp.x > C.x1 - 105 && cp.x < C.x2 + 105 || Math.abs(cp.z) > 5; } }
  // 車站、側門、站門
  const s = O ? 1e4 : rlStnX(); V.stn.visible = Math.abs(s) < 230; V.stn.position.x = V.stn.visible ? s : 0; V.fm.uniforms.t.value = V.ff.uniforms.t.value = V.tf.uniforms.t.value = t; V.dq = clamp((V.dq || 0) + (rlStop() ? dt : -dt * 2), 0, 1); for (const g of V.door) for (const d of g.children) d.position.x = d.userData.s * (0.55 + 1.08 * V.dq); V.gq = clamp((V.gq || 0) + (Y.go ? dt / 1.1 : 0), 0, 1); for (const h of V.gate) h.rotation.y = h.userData.s * -1.5 * V.gq * (2 - V.gq); rlSideVis(s); V.front.visible = !!Y.fr; if (Y.fr) { V.front.position.z = rlFront(); V.ff.uniforms.a.value = 0.7 * sst(1, 4, t - Y.fr); } rlFireVis(s, dt);
  rlAttach(s); rlBodies(v, dt);
  // 燈
  { const L = V.spots, near = L.map(q => [Math.abs(q[0] - cp.x) + (O ? 0 : 0), q]).sort((a, b) => a[0] - b[0]), red = run > 0.3 && st < 13 || O, fl = Math.sin(t * 41) > 0.93 && Math.sin(t * 1.7) > 0.3 ? 0.25 : 1, pw = red ? 0.35 + 0.65 * Math.max(0, Math.sin(t * 4.2)) : st < 5 || Y.ar ? 1 : 1; V.L.forEach((l, i) => { const q = near[i * (LITE ? 1 : 1)][1]; l.position.set(q[0], q[1] - 0.25, 0); l.color.setHex(red ? 0xff3420 : 0xffc488); l.intensity = V.lo != null ? V.lo : (red ? 1.5 : 0.95) * pw * fl; }); if (RLX.lit) RLX.lit.color.setHex(red ? 0xff4a30 : 0xffd9a0).multiplyScalar(0.25 + 0.75 * pw * fl); }
  if (!O) { if (V.stn.visible && s < 90 && s > -70) { V.out.color.setHex(0xff6a20); V.out.position.set(clamp(cp.x, RL_ST0.x1, RL_ST0.x2) * 0.5 + (RL_ST0.cx + s) * 0.5, 7, cp.z > 21 ? Math.min(rlFront(), cp.z + 17) : Math.min(rlFront(), 24)); V.out.distance = 46; V.out.intensity = (2.4 + 0.5 * Math.sin(t * 13) + 0.4 * Math.sin(t * 7.7)) * sst(90, 30, Math.abs(s)); } else { let b = 1e9, x = 0; for (const c of V.ch) for (const q of V.pole) { const w = c.position.x + q; if (Math.abs(w - cp.x) < Math.abs(b)) { b = w - cp.x; x = w; } } V.out.color.setHex(0xffa050); V.out.position.set(x, 6.6, -5.6); V.out.distance = 21; V.out.intensity = 2.6 * sst(23, 12, Math.abs(b)); } }
  // 橫樑
  { const x = Y.bw ? rlBeamX() : 0, on = !!Y.bw && !O && Math.abs(x - cp.x) < 190; V.beam.visible = on; if (on) { V.beam.position.x = x; if (V.bs !== Y.bw) { V.bs = Y.bw; Snd.play('bkHorn', { vol: 0.8, rate: 1.7, rev: 0.3 }); } if (Math.abs(x - cp.x) < 5 && V.bz !== Y.bw && cp.y > RL_R) { V.bz = Y.bw; Snd.play('throw', { vol: 1, rate: 0.5 }); shake = Math.max(shake, 0.2); } } }
  // 風沙
  { const m = V.dust, on = !inC && !O; m.visible = on; if (on) { V.dx = (V.dx || 0) + dt * (4 + v); const P = m.geometry.attributes.position, A = P.array, S = V.dg, n = S.length / 3, L = 0.05 + v * 0.03; m.material.opacity = 0.12 + 0.12 * v / RL_V; for (let i = 0; i < n; i++) { const x = cp.x - 14 + (((S[i * 3] * 28 - V.dx * (0.8 + S[i * 3 + 1] * 0.4) - cp.x) % 28) + 28) % 28, y = cp.y - 3 + S[i * 3 + 1] * 6, z = cp.z - 12 + (((S[i * 3 + 2] * 24 - cp.z) % 24) + 24) % 24, o = i * 6, h = Math.abs(z) < 2.9 && y < RL_R ? -9 : y; A[o] = x; A[o + 1] = h; A[o + 2] = z; A[o + 3] = x + L; A[o + 4] = h; A[o + 5] = z; } P.needsUpdate = true; } }
  { const e = Math.sin(t * 0.05 + 2), a = st >= 3 && st < 6 ? clamp((e - 0.55) * 3, 0, 1) * 0.5 : 0; V.eye.forEach((q, i) => { q.material.opacity = a; q.position.x = cp.x + 60 - ((t * 1.4) % 120) + [0, -3.4, 3.4][i]; }); }
  // 火花:停車、拉煞車
  const bk = Y.br && t - Y.br < 7 ? 1 : Y.ar && !Y.dp && t < Y.ar && t > Y.ar - RL_TB ? 0.6 : 0; if (bk && !O) for (let i = 0; i < 3; i++) { const x = cp.x + rand(-26, 26), z = (Math.random() < 0.5 ? -1 : 1) * rand(1.2, 3); PS.add.spawn(new V3(x, 0.3, z), new V3(rand(-14, -5), rand(0.5, 3), rand(-1, 1) + Math.sign(z)), [1, 0.62, 0.22], rand(0.3, 0.6), 0.05, 0.01, 1, 0.8, 0.3); }
  // 聲音
  if (game.state === 'live' && !O) { if (v > 1 && t > (V.sr || 0)) { V.sr = t + 2.1; Snd.play('rlRoll', { vol: (0.34 + 0.3 * run) * clamp(v / RL_V, 0.3, 1.4) * (inC ? 0.8 : 1.1), rate: 0.7 + 0.32 * v / RL_V, rev: 0.05 }); } if (!inC && v > 6 && t > (V.sw || 0)) { V.sw = t + 2.3; Snd.play('yGust', { vol: 0.45 * v / RL_V, rate: rand(0.9, 1.15), rev: 0.05 }); } if (bk && t > (V.sq || 0)) { V.sq = t + 2.2; Snd.play('rlSqueal', { vol: 0.5 * bk + 0.15, rate: rand(0.85, 1.05), rev: 0.2 }); } if (run > 0.5 && t > (V.sh || 0)) { V.sh = t + rand(7, 11); Snd.play('bkHorn', { vol: 0.42, rate: 1.42, rev: 0.4 }); } if (run > 0.4) shake = Math.max(shake, 0.05 + 0.04 * Math.random()); }
  rlBar(v);
}
function rlAttach(s) {   // 月台上的補給箱、機關、掉落物要跟著車站一起來、一起走
  const V = ZM.rl.V, gone = !!ZM.rl.dp; if (!V.att) { V.att = []; const h = [6, 7, 8].map(i => ZM.pts[i]).filter(Boolean); for (const o of ZM.meshes || []) if (o && o.position && o.position.z > 3) V.att.push([o, o.position.x]); for (const P of h) if (P.crate && !V.att.some(q => q[0] === P.crate.g)) V.att.push([P.crate.g, P.crate.g.position.x]); }
  const on = Math.abs(s) < 200; for (const [o, x] of V.att) { o.position.x = x + (on ? s : 0); o.position.y = o.userData.rly == null ? (o.userData.rly = o.position.y) : on ? o.userData.rly : -80; }
  for (const it of items) if (it.pos.z > 2.76) { if (gone && !NET.client) { it.pos.y = -50; it.rest = true; } else if (!NET.client && it.rest && it.pos.y > 0) it.pos.y = Math.max(it.pos.y, RL_F + 0.03); it.mesh.position.x = it.pos.x + (on ? s : 0); it.mesh.visible = on && !gone; } else if (it.mesh.visible === false) it.mesh.visible = true;
}
function rlBodies(v, dt) { for (const a of actors) { if (a.alive || !a.model || !a.model.visible) continue; if (a.pos.y < 0.98) { a.model.position.x -= v * Math.min(4, a.deathT || 0); if ((a.deathT || 0) > 1.6) a.model.visible = false; } else if (a.pos.z > 2.76 && ZM.rl.dp) a.model.visible = false; } }
function rlBar(v) {
  const el = zmEl('rlBar', 'position:fixed;left:50%;top:min(150px,23vh);transform:translateX(-50%);z-index:6;pointer-events:none;text-align:center;font:700 20px/1.5 system-ui,sans-serif;color:#ffe08a;text-shadow:0 1px 4px #000,0 0 14px #000a;white-space:nowrap'), Y = ZM.rl, t = game.time, p = player, live = p && p.alive && inGame() && game.state === 'live' && !zmCine(); let s = '';
  if (live) {
    if (Y.bw && rlRoofed(p) && t < Y.bw + 0.6) { const u = (rlBeamX() - p.pos.x) / Math.max(18, rlSpeed()); if (u > -0.2) s = `<span style="color:${p.crouch ? '#9fe86a' : '#ff6a4a'};font-size:26px">${p.crouch ? '蹲好 — 橫樑要過去了' : '橫樑！快蹲下'} ${Math.max(0, u).toFixed(1)}</span>`; }
    if (!s && Y.ar && t < Y.ar) s = `列車進站中 — ${Math.ceil(Y.ar - t)} 秒後停車`;
    else if (!s && Y.fr && !Y.dp && p.pos.z > 2.8) s = `<span style="color:#ff8a5a">${p.pos.z > 24.3 ? '火燒過來了 — 往車站跑，回到車上！' : '火燒進月台了 — 回到車上！'}</span>`;
    else if (!s && Y.bk && Y.bs != null && ZM.stage === 11 && rlBossUp()) { const z = actors.find(a => a.nid === Y.bs); if (z && Math.abs(z.pos.x - p.pos.x) < 26 && p.pos.x > rlC('crew').x2 - 4) s = '<span style="color:#ff6a4a">列車長</span>'; }
  }
  el.style.display = s ? 'block' : 'none'; if (el._s !== s) { el._s = s; el.innerHTML = s; }
}
function rlHudBits(p, bits) {
  if (!rlOn()) return; const v = Math.round(rlSpeed() * 3.6), N = ZM.pts[ZM.stage + 1], i = N ? ZM.pts.indexOf(N) : 0; bits.push(`<span style="color:${v > 100 ? '#ff6a4a' : v ? '#c8d0d8' : '#9fe86a'}">時速 ${v} 公里</span>`);
  if (i === 9 && !ZM.finEnd) { const w = rlWait(); if (w.length) bits.unshift('<b style="color:#ff9a6a">還沒上車：' + w.map(a => esc(a.name) + (a.downed ? ' (倒地)' : '')).join('、') + '</b>'); } if (i === 12 && rlBossUp()) bits.unshift('<b style="color:#ff9a6a">列車長擋在煞車前面</b>');
}
const rlNet = () => { const Y = ZM.rl; return Y ? [Y.ar, Y.dp, Y.fr, Y.rw, Y.br, Y.bw, Y.bx].map(r2n).concat([Y.bs == null ? -1 : Y.bs, Y.bk, r2n(Y.go)]) : 0; };
function rlFromNet(X) { const Y = ZM.rl; if (!X || !Y) return;[Y.ar, Y.dp, Y.fr, Y.rw, Y.br, Y.bw, Y.bx] = X; Y.bs = X[7] < 0 ? null : X[7]; Y.bk = X[8]; Y.go = X[9] || 0; }
function rlNetEv(d) { if (d.t === 'rlt') { rlFromNet(d.s); return true; } if (d.t === 'rlb') { if (ZM.rl) { ZM.rl.bw = d.w; ZM.rl.bx = d.x; } return true; } if (d.t === 'rls') { zmTalk(d.l); return true; } if (d.t === 'rlc') { const z = actors[d.i]; if (z && ZM.rl) rlClimbFx(z, d.k); return true; } return false; }

// ---------------------------------------------------------------------
//  任務物件:站門把手、發車繩、煞車、連結銷
// ---------------------------------------------------------------------
function rlActProp(P) {
  if (P.i < 7 || P.i === 8 || P.i === 10) return false; const M = rlMats(), g = new THREE.Group(), k = new THREE.Group(), y = RL_F; g.position.set(P.ox, y, P.oz); zmAddMesh(g); P.prop = g;
  if (P.i === 7) { ckCyl(k, 0.05, 0.05, 1.8, 'x', M.rlYel, 0, 1.1, 0.78, 12); for (const s of [-0.7, 0.7]) lb(k, 0.2, 0.4, 0.14, M.rlSt, s, 1.1, 0.86); P.hot = lb(g, 0.12, 0.06, 0.04, RIG.m().gR, 0, 1.36, 0.76); }
  else if (P.i === 9) { ckCyl(k, 0.02, 0.02, 1.5, 'y', M.rlSeat2, 0, 2, 0, 8); ckMesh(k, new THREE.TorusGeometry(0.12, 0.028, 8, 22), M.rlYel, 0, 1.14, 0).rotation.y = Math.PI / 2; ckCyl(k, 0.16, 0.2, 0.2, 'y', M.rlSt, 0, 2.7, 0, 18); P.hot = lb(g, 0.06, 0.06, 0.06, RIG.m().gR, 0, 1.3, 0); }
  else if (P.i === 12) { g.position.y = y; lb(k, 0.5, 0.9, 0.5, M.rlGrn, 0.4, 0.45, 0); ckCyl(k, 0.2, 0.2, 0.16, 'z', M.rlSt, 0.4, 0.96, 0, 20); const v = P.lev = new THREE.Group(); v.position.set(0.4, 0.96, 0); g.add(v); lb(v, 0.06, 0.8, 0.06, M.rlSt, 0, 0.4, 0); ckCyl(v, 0.06, 0.06, 0.3, 'z', RIG.m().red, 0, 0.8, 0, 14); v.rotation.z = -0.5; P.hot = lb(g, 0.07, 0.05, 0.05, RIG.m().gR, 0.14, 0.86, 0.2); }
  else { lb(k, 0.5, 0.06, 0.5, M.rlYel, 0.3, 0.03, 0); lb(k, 0.2, 0.9, 0.2, M.rlSt, 0.4, 0.45, 0); const v = P.lev = new THREE.Group(); v.position.set(0.4, 0.9, 0); g.add(v); lb(v, 0.06, 0.7, 0.06, RIG.m().red, 0, 0.35, 0); ckMesh(v, new THREE.TorusGeometry(0.12, 0.03, 8, 20), RIG.m().red, 0, 0.78, 0); P.hot = lb(g, 0.07, 0.05, 0.05, RIG.m().gR, 0.28, 0.8, 0); }
  g.add(ckMerge(k)); return true;
}

// ---------------------------------------------------------------------
//  結尾:脫鉤 → 車頭撞進終點站爆炸 → 後面的車廂出軌翻覆 → 在車廂裡昏過去
// ---------------------------------------------------------------------
const RL_OUT = 14.5;
function rlEndTick() { const Y = ZM.rl, P = ZM.pts && ZM.pts[13], q = ZM.pts && ZM.pts[12], w = ZM.pts && ZM.pts[7]; if (!Y) return; if (w && w.prop) w.prop.visible = !Y.go; if (q && q.lev) q.lev.rotation.z = Y.br ? 0.7 : -0.5; if (P && P.lev) P.lev.rotation.z = ZM.stage >= 13 ? 0.8 : 0; }
function rlOutroCam(O) {
  const Y = ZM.rl, V = Y.V, k = game.time - O.t0, c = camera, dt = Math.min(0.05, k - (V.ok || 0)); V.ok = k; const loco = V.cars[14], crew = V.cars[13], C = rlC('crew'), Lx = (rlC('loco').x1 + rlC('loco').x2) / 2, Cx = (C.x1 + C.x2) / 2, once = (n, f) => { V.on = V.on || {}; if (!V.on[n]) { V.on[n] = 1; f(); } };
  const txt = s => { const e = $('zmCineS'); if (e && e.textContent !== s) e.textContent = s; }, fade = (o, sec) => { const f = $('zmCineF'); if (f) { f.style.transition = `opacity ${sec}s`; f.style.opacity = o; } };
  if (!V.o0) { V.o0 = 1; for (const a of actors) if (a.zkind && a.alive && a.model) a.model.visible = false; for (const m of ZM.meshes || []) if (m.position && m.position.x > C.x1 - 2) m.visible = false; const D = scene.children.find(o => o.name === 'Dread'); if (D) D.visible = false; V.head.visible = true; }
  c.up.set(0, 1, 0); const T = V.term.position.x, tw = 3.2, hit = 5.1, off = 6.6, inn = 10.2;
  if (k < tw) {   // 從組員車的前門看著車頭離開
    V.ov = 40; for (const q of V.cars) q.visible = true; const g = Math.max(0, k - 0.9), x = g * g * 3.4; loco.position.x = Lx + x; V.head.position.x = RL_LEN + 2.6 + x; V.out.position.set(C.x2 + 2, 2.4, 0); V.out.color.setHex(0xffb060); V.out.distance = 16; V.out.intensity = k > 0.8 && k < 1.6 ? 3 * Math.random() : 0.7;
    c.position.set(C.x2 - 1.7, RL_F + 1.62, 0.95); c.lookAt(C.x2 + 12, 2.5, 0.7); if (k > 0.85) once('pin', () => { Snd.play('zDoor', { vol: 1.2, rate: 0.6 }); Snd.play('rlSqueal', { vol: 0.6 }); for (let i = 0; i < 40; i++) PS.add.spawn(new V3(C.x2 + 1, 1, rand(-0.6, 0.6)), new V3(rand(-5, 5), rand(1, 5), rand(-3, 3)), [1, 0.7, 0.3], rand(0.4, 0.8), 0.05, 0.01, 1, 0.8, 0.3); }); shake = Math.max(shake, 0.08);
  } else if (k < off) {   // 終點站:車頭衝進來
    V.ov = 0; txt('沙漠中央站。'); V.term.visible = true; for (const q of V.cars) q.visible = q === loco; const u = k - tw, D = 78, e = u / (hit - tw), nose = rlC('loco').x2 + 2 - Lx, x = T - 1 - nose - D * Math.max(0, 1 - e) + (e > 1 ? 9 * (1 - Math.exp(-(e - 1) * 5)) : 0); loco.position.x = x; V.head.position.set(x + nose + 0.6, 1.8, 0); V.head.visible = e < 1; if (e > 1) { const q = 1 - Math.exp(-(k - hit) * 4); loco.rotation.set(0.16 * q, -0.2 * q, 0.13 * q); loco.position.y = 0.9 * q; }
    c.position.set(T - 23, 3.5, 7.4); c.lookAt(T - 9 + 7 * Math.min(1, e), 3.6, 0.6); V.out.position.set(T + 2, 6, 3); V.out.color.setHex(0xff7a28); V.out.distance = 90; V.out.intensity = e > 1 ? 3.4 * Math.exp(-(k - hit) * 0.7) + 1 + 0.6 * Math.random() : 0.9; V.out.position.x = e > 1 ? T + 2 : x + nose + 4;
    if (e >= 1) { once('boom', () => { Snd.play('rlCrash', { vol: 1.5 }); Snd.play('explosion', { vol: 1.4, rev: 0.7 }); shake = 1; V.boom.visible = true; boomLight.color.setHex(0xff8a3a); boomLight.position.set(T - 4, 5, 6); boomLight.intensity = 11; for (let i = 0; i < 4; i++) fxExplosion(new V3(T - 6 + i * 4, 2 + i, rand(-3, 5)), 2.2); }); if (k > hit + 0.5) once('boom2', () => { Snd.play('explosion', { vol: 1.2, rate: 0.8 }); fxExplosion(new V3(T + 6, 5, 2), 2.8); shake = 0.8; boomLight.intensity = 9; }); V.boom.scale.setScalar(0.3 + 0.9 * sst(0, 0.9, k - hit)); V.tf.uniforms.a.value = sst(0, 0.3, k - hit); }
  } else if (k < inn) {   // 後面的車廂:撞上碎片出軌,一節一節翻
    const u = k - off, e = 1 - Math.exp(-u * 0.9); V.ov = 34 * Math.exp(-u * 1.1); txt('後面的車廂沒有煞車。'); V.term.visible = false; loco.visible = V.head.visible = false; rlTip(u); c.position.set(C.x2 + 15 - u * 2.4, 4.6 - u * 0.7, 15.5 - u); c.lookAt(Cx + 5, 1.8, 1.5); V.out.position.set(C.x2 + 26, 7, 6); V.out.color.setHex(0xff7a30); V.out.distance = 70; V.out.intensity = 3.4 + Math.random() * 0.6;
    once('dr', () => { Snd.play('rlCrash', { vol: 1.3, rate: 0.85 }); Snd.play('rlSqueal', { vol: 0.8 }); }); if (u > 1.5) once('dr2', () => { Snd.play('rlCrash', { vol: 1.2, rate: 1.1 }); shake = 0.9; }); shake = Math.max(shake, 0.4 * (1 - e) + 0.06);
    for (let i = 0; i < 7; i++) { const x = rand(C.x1 - 26, C.x2 + 4), z = rand(1, 5); PS.soft.spawn(new V3(x, 0.3, z), new V3(rand(-6, 1), rand(1, 5), rand(1, 5)), [0.34, 0.27, 0.19], rand(0.8, 1.6), 0.6, 3.4, 0.5, 0.1, 0.8); if (i < 4) PS.add.spawn(new V3(x, 0.4, z), new V3(rand(-12, -3), rand(1, 6), rand(0, 6)), [1, 0.6, 0.2], rand(0.4, 0.8), 0.06, 0.01, 1, 0.8, 0.2); }
  } else {   // 車廂裡:天地翻過來,燈一閃一閃,眼睛慢慢閉上
    const u = k - inn; V.ov = 0; txt(u < 1.4 ? '' : '……有人在叫你的名字。'); rlTip(3.6 + u); crew.updateMatrixWorld(true); const q = new V3(-1.5, RL_F + 1.1, 1.5).applyMatrix4(crew.matrixWorld), l = new V3(9, RL_F + 1.35, 0.7).applyMatrix4(crew.matrixWorld); c.position.copy(q); c.lookAt(l); c.rotateZ(-0.35 + 0.12 * Math.sin(u * 1.3)); V.lo = 0; V.out.position.copy(new V3(6, RL_F + 1.4, 0).applyMatrix4(crew.matrixWorld)); V.out.color.setHex(0xff5a28); V.out.distance = 17; V.out.intensity = 1.5 * (Math.sin(u * 9) > -0.3 ? 1 : 0.15) * Math.exp(-u * 0.25);
    once('in', () => { Snd.play('ring', { vol: 0.9, rev: 0 }); Snd.play('rlBreath', { vol: 0.9 }); fade(1, 0.05); setTimeout(() => fade(0, 0.7), 180); }); for (const h of [0.6, 1.7, 2.8]) if (u > h) once('h' + h, () => Snd.play('heart', { vol: 0.7, rev: 0 })); if (u > 1.5) once('b1', () => { fade(0.85, 0.35); setTimeout(() => fade(0.25, 0.6), 420); }); if (u > 2.7) once('b2', () => fade(1, 1)); if (Math.random() < 0.3) PS.soft.spawn(new V3(q.x + rand(1, 6), q.y + rand(-1, 1), q.z + rand(-1, 1)), new V3(rand(-0.2, 0.2), 0.2, 0), [0.2, 0.18, 0.16], 1.6, 0.4, 1.6, 0.3, -0.02, 0.6);
  } return true;
}
function rlTip(u) {   // 每節車廂的翻覆:越前面越早、越歪
  const V = ZM.rl.V; V.cars.forEach((g, i) => { if (i === 14) return; g.visible = i > 5; const d = (13 - i) * 0.32, q = clamp((u - d) / 1.9, 0, 1), e = q * q * (3 - 2 * q), s = i % 2 ? 1 : -1, C = g.userData.C, r = i > 10 ? 1.42 : i > 8 ? 0.9 : 0.22; g.rotation.set(r * e, s * 0.17 * e, 0); g.position.set((C.x1 + C.x2) / 2, 2.5 * Math.sin(r * e) * 0.95 + 0.3 * Math.sin(q * Math.PI), (i > 8 ? 2.4 + (13 - i) * 0.5 : s) * e); });
}
