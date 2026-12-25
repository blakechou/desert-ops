'use strict';
// ======================================================================
//  持槍與近戰動作:有手指關節的雙手、逐把槍的換彈流程、武士刀 / 斧頭的揮砍軌跡
//  座標 (槍):原點 = 右手握把,槍口朝 -z、上方 +y、右側 +x
// ======================================================================
// ---------- 真實錄音音效庫 (CC0,見 assets/handling-v1.txt):[起點, 長度] 秒 ----------
const FOLEY = {
  bank: {"magOut":[[0.05,0.38],[0.49,0.4]],"magIn":[[0.95,0.3756],[1.3856,0.3549]],"magTap":[[1.8005,0.16],[2.0205,0.225]],"boltBack":[[2.3055,0.2195],[2.5849,0.16]],"boltFwd":[[2.8049,0.3557],[3.2206,0.3214]],"boltCatch":[[3.6021,0.2692]],"pMagOut":[[3.9313,0.23]],"pMagIn":[[4.2213,0.29],[4.5713,0.2762]],"slideBack":[[4.9075,0.145]],"slideRel":[[5.1125,0.305],[5.4775,0.2905]],"shellIn":[[5.828,0.265],[6.153,0.32],[6.533,0.25]],"pump":[[6.843,0.49],[7.393,0.43]],"awpBoltBack":[[7.883,0.4478]],"awpBoltFwd":[[8.3907,0.5109]],"clipPush":[[8.9616,0.3]],"ping":[[9.3216,0.7]],"boxOpen":[[10.0816,0.48]],"boxClose":[[10.6216,0.65]],"belt":[[11.3316,0.424]],"magDrop":[[11.8156,0.3248],[12.2004,0.267]],"pouch":[[12.5274,0.26],[12.8474,0.3]],"grab":[[13.2074,0.14],[13.4074,0.16]],"swKatana":[[13.6274,0.2591],[13.9465,0.2569],[14.2634,0.2909]],"swKatanaV":[[14.6143,0.3573],[15.0316,0.3909]],"swAxe":[[15.4825,0.5187],[16.0612,0.5087]],"swAxeV":[[16.6299,0.639]],"swWind":[[17.329,0.32],[17.709,0.28]],"grip":[[18.049,0.1]]}, ready: false, loading: false, retry: 0,
  async load() {
    if (this.ready || this.loading || !Snd.ready || Date.now() < this.retry) return;
    this.loading = true;
    try {
      const res = await fetch('assets/handling-v1.mp3'); if (!res.ok) throw Error(res.status);
      const all = await Snd.ctx.decodeAudioData(await res.arrayBuffer()), sr = all.sampleRate, src = all.getChannelData(0);
      for (const k in this.bank) Snd.buf[k] = this.bank[k].map(([at, len]) => {
        const i = Math.round(at * sr), n = Math.round((len + 0.02) * sr), b = Snd.ctx.createBuffer(1, n, sr); b.getChannelData(0).set(src.subarray(i, i + n)); return b;
      });
      this.ready = true;
    } catch (e) { this.retry = Date.now() + 15000; console.warn('持槍音效載入失敗,改用合成音效', e); } finally { this.loading = false; }
  }
};
setInterval(() => FOLEY.load(), 700);

// ---------- 手:掌面朝 +y、手指朝 -z、拇指在 -x 側 (左手;右手為鏡像) ----------
const D2R = Math.PI / 180;
// 手指彎曲角 [根, 中, 末] × 食中無小;拇指 [方向 xyz, 中節, 末節]
const CURL = {
  open: [[14, 16, 10], [10, 14, 10], [12, 16, 10], [18, 20, 12], [-0.75, 0.25, -0.6, 8, 8]],
  cradle: [[42, 50, 30], [50, 52, 32], [54, 54, 34], [58, 54, 34], [-0.62, 0.72, -0.3, 14, 18]],
  mag: [[62, 62, 30], [66, 66, 34], [66, 66, 34], [64, 62, 34], [-0.35, 0.86, -0.38, 18, 26]],
  fist: [[74, 82, 44], [78, 84, 46], [80, 84, 46], [80, 82, 46], [-0.1, 0.82, -0.56, 30, 44]],
  grip: [[20, 30, 16], [74, 78, 40], [78, 78, 42], [78, 76, 42], [-0.42, 0.72, -0.55, 14, 16]],
  support: [[60, 58, 32], [64, 60, 34], [66, 60, 34], [66, 58, 34], [-0.35, 0.5, -0.8, 8, 10]],
  hook: [[58, 72, 40], [62, 74, 42], [66, 74, 42], [70, 72, 42], [-0.3, 0.8, -0.5, 24, 30]],
  pinch: [[48, 52, 26], [54, 56, 30], [66, 66, 40], [74, 72, 44], [-0.12, 0.9, -0.42, 12, 16]],
  flat: [[4, 6, 4], [3, 5, 4], [4, 6, 4], [8, 8, 6], [-0.8, 0.12, -0.55, 4, 4]],
};
for (const k in CURL) { const c = CURL[k], a = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) a.push(c[i][j] * D2R); const t = new V3(c[4][0], c[4][1], c[4][2]).normalize(); a.push(t.x, t.y, t.z, c[4][3] * D2R, c[4][4] * D2R); CURL[k] = a; }
const _hx = new V3(), _hy = new V3(), _hz = new V3(), _hm = new THREE.Matrix4();
// 掌面方向 (手掌貼向哪裡) + 手指方向 → 旋轉
function handQ(palm, fing, out = new THREE.Quaternion()) {
  _hz.set(-fing[0], -fing[1], -fing[2]).normalize(); _hy.set(palm[0], palm[1], palm[2]); _hy.addScaledVector(_hz, -_hy.dot(_hz)).normalize(); _hx.crossVectors(_hy, _hz);
  return out.setFromRotationMatrix(_hm.makeBasis(_hx, _hy, _hz));
}
const HP = (p, palm, fing, curl) => ({ p: new V3(p[0], p[1], p[2]), q: handQ(palm, fing), c: CURL[curl] });
const thumbBasis = (x, y, z) => { _hz.set(-x, -y, -z).normalize(); _hy.set(0.55, 0.75, 0); _hy.addScaledVector(_hz, -_hy.dot(_hz)).normalize(); _hx.crossVectors(_hy, _hz); return _hm.makeBasis(_hx, _hy, _hz); };
class VMHand {
  constructor(side, team, si) {
    this.side = side; this.g = new THREE.Group(); const flip = new THREE.Group(); if (side > 0) flip.scale.x = -1; this.g.add(flip); this.item = new THREE.Group(); this.g.add(this.item);
    const bare = SKINS[team][si]; if (bare && bare.ww2 && CAST.hand) { this.bare(flip, team); return; }
    const root = new THREE.Bone(), bones = [root], parts = [[]], el = (b, w, h, d, x, y, z, r = 'glove', p = 2.6, rx = 0, ry = 0) => parts[b].push(PART(superEll(w / 2, h / 2, d / 2, p, 14, 10), r, x, y, z, rx, ry));
    // 掌:手背、掌心肉、手腕、指節護片
    el(0, 0.080, 0.030, 0.094, 0, -0.015, 0.0); el(0, 0.034, 0.030, 0.062, -0.026, -0.006, 0.014, 'glove', 2.2, 0, 0.35); el(0, 0.026, 0.024, 0.066, 0.027, -0.006, 0.012, 'glove', 2.2);
    el(0, 0.060, 0.040, 0.050, 0, -0.016, 0.050, 'glove', 2.2); el(0, 0.066, 0.045, 0.020, 0, -0.016, 0.060, 'gear', 2.6); el(0, 0.066, 0.010, 0.026, 0, -0.030, -0.030, 'gear', 3); el(0, 0.040, 0.007, 0.030, 0, -0.031, 0.006, 'gear', 3);
    const FX = [-0.0295, -0.0098, 0.0100, 0.0288], FZ = [-0.040, -0.044, -0.041, -0.034], FL = [0.96, 1.06, 1.0, 0.80], FR = [0.0104, 0.0106, 0.0102, 0.0092], SEG = [0.044, 0.028, 0.024];
    const cap = (b, r, len, k) => { parts[b].push(PART(new THREE.SphereGeometry(r * 1.03, 12, 9), 'glove', 0, 0, 0)); const c = new THREE.CylinderGeometry(r * k, r, len, 12, 1, true); parts[b].push(PART(c, 'glove', 0, 0, -len / 2, -Math.PI / 2)); };
    this.f = [];
    for (let i = 0; i < 4; i++) {
      let par = root; const ch = [];
      for (let j = 0; j < 3; j++) {
        const b = new THREE.Bone(), n = bones.push(b) - 1; parts.push([]); par.add(b); ch.push(b);
        if (!j) b.position.set(FX[i], -0.013, FZ[i]); else b.position.set(0, 0, -SEG[j - 1] * FL[i]);
        const r = FR[i] * (1 - j * 0.07), L = SEG[j] * FL[i]; cap(n, r, L, 0.95);
        if (j < 2) el(n, r * 1.7, r * 0.7, L * 0.5, 0, -r * 0.82, -L * 0.5, 'gear', 3); else el(n, r * 1.9, r * 1.86, r * 2.1, 0, 0, -L, 'glove', 2.1);
        par = b;
      }
      this.f.push(ch);
    }
    this.th = []; let par = root; const TL = [0.040, 0.032, 0.025];
    for (let j = 0; j < 3; j++) { const b = new THREE.Bone(), n = bones.push(b) - 1; parts.push([]); par.add(b); this.th.push(b); if (!j) b.position.set(-0.028, -0.008, 0.026); else b.position.set(0, 0, -TL[j - 1]); const r = 0.0128 - j * 0.0012; cap(n, r, TL[j], 0.95); if (j === 2) el(n, r * 1.9, r * 1.8, r * 2, 0, 0, -TL[j], 'glove', 2.1); par = b; }
    const G = parts.map(p => p.length ? mergeParts(p) : null); let N = 0; for (const g of G) if (g) N += g.attributes.position.count;
    const geo = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(N * s); let o = 0; for (const g of G) if (g) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } geo.setAttribute(k, new THREE.BufferAttribute(a, s)); }
    const I = new Uint16Array(N * 4), W = new Float32Array(N * 4); let o = 0; G.forEach((g, i) => { if (g) for (let k = 0; k < g.attributes.position.count; k++, o++) { I[o * 4] = i; W[o * 4] = 1; } });
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
    const m = handMat(team, si).clone(); m.skinning = true; const sk = new THREE.SkinnedMesh(geo, m); sk.frustumCulled = false; sk.add(root); sk.updateMatrixWorld(true); sk.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4()); flip.add(sk);
    this.arm = vmDynArm(0.031, 0.047, team, si); this.arm.frustumCulled = false; this.sh = new V3();
    this.p = new V3(); this.q = new THREE.Quaternion(); this.c = CURL.open.slice();
  }
  // 裸手:人體底模的真手 (cast.js 載入),關節位置跟著模型走
  bare(flip, team) {
    const C = CAST.hand, bones = [new THREE.Bone()], inv = [new THREE.Matrix4()], root = bones[0], v = player && CAST.ww2Var(player.name) || 0; this.f = []; this.th = [];
    C.joints.forEach((J, i) => {
      let par = root, prev = null; const ch = [], R = new THREE.Matrix4(); if (i === 4) R.copy(thumbBasis(C.th[0], C.th[1], C.th[2]));
      const Ri = R.clone().invert();
      for (let j = 0; j < 3; j++) {
        const b = new THREE.Bone(), p = new V3(J[j][0], J[j][1], J[j][2]); b.position.copy(p); if (prev) b.position.sub(prev).applyMatrix4(Ri);
        inv.push(new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(R).invert()); par.add(b); bones.push(b); ch.push(b); par = b; prev = p;
      }
      if (i < 4) this.f.push(ch); else this.th = ch;
    });
    const skin = team === 'CT' ? [0xffffff, 0x7d6a60, 0xf2dccb][v] : [0xffffff, 0xfff0e8, 0xe6d2c4][v], cloth = team === 'CT' ? [0x74734c, 0xb49a62, 0xb8a06c][v] : [0x656e60, 0x717043, 0x827a60][v];
    const m = CAST.mat('hand', null, { skinning: true, color: new THREE.Color(skin).convertSRGBToLinear() }), sk = new THREE.SkinnedMesh(C.hand, m); sk.frustumCulled = false; sk.add(root); sk.updateMatrixWorld(true); sk.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4()); flip.add(sk);
    this.arm = new THREE.Mesh(C.arm, CAST.mat('arm', null, { color: new THREE.Color(cloth).convertSRGBToLinear() })); this.arm.frustumCulled = false; this.sh = new V3();
    this.p = new V3(); this.q = new THREE.Quaternion(); this.c = CURL.open.slice();
  }
  pose(H) {
    this.g.position.copy(H.p); this.g.quaternion.copy(H.q); const c = H.c;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) this.f[i][j].rotation.set(c[i * 3 + j], 0, j ? 0 : (i - 1.5) * -0.0);
    _hz.set(-c[12], -c[13], -c[14]); _hy.set(0.55, 0.75, 0); _hy.addScaledVector(_hz, -_hy.dot(_hz)).normalize(); _hx.crossVectors(_hy, _hz); this.th[0].quaternion.setFromRotationMatrix(_hm.makeBasis(_hx, _hy, _hz));
    this.th[1].rotation.set(c[15], 0, 0); this.th[2].rotation.set(c[16], 0, 0);
  }
}

// ---------- 彈藥小零件:橋夾、散彈 ----------
function clipMesh(n) {
  const g = new THREE.Group(), a = new THREE.CylinderGeometry(0.0055, 0.0055, 0.05, 8), b = new THREE.CylinderGeometry(0.0015, 0.0042, 0.02, 8);
  for (let i = 0; i < n; i++) { const c = new THREE.Mesh(a, GM.brass), t = new THREE.Mesh(b, GM.steel2); c.rotation.x = t.rotation.x = -Math.PI / 2; c.position.set((i & 1) * 0.004 - 0.002, -i * 0.0105, 0); t.position.set(c.position.x, c.position.y, -0.035); g.add(c, t); }
  const s = new THREE.Mesh(new THREE.BoxGeometry(0.014, n * 0.0105 + 0.006, 0.006), GM.steel2); s.position.set(0, -(n - 1) * 0.00525, 0.022); g.add(s); return g;
}
function shellMesh() { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(0.0098, 0.0098, 0.05, 12), GM.shell), b = new THREE.Mesh(new THREE.CylinderGeometry(0.0106, 0.0106, 0.013, 12), GM.brass); a.rotation.x = b.rotation.x = Math.PI / 2; a.position.z = -0.012; b.position.z = 0.018; g.add(a, b); return g; }

// ---------- 每把槍的換彈方式 ----------
// k 流程;s 拉柄在哪一側 (R/L/T 上方);rock 彈匣要先往前勾再扣上;catch 空倉靠釋放鈕上膛;slap HK 式拍柄;tr 拉柄行程
const HCFG = {
  ak47: { rock: 1, s: 'R' }, sg552: { rock: 1, s: 'R' }, m4a1: { catch: 1 }, aug: { s: 'L' }, mp5: { rock: 0.5, s: 'L', slap: 1 }, ump45: { s: 'L' }, mac10: { s: 'T' }, tmp: { s: 'T' }, p90: { k: 'top', s: 'L' },
  g3sg1: { rock: 0.6, s: 'L', slap: 1 }, sg550: { rock: 1, s: 'R' }, scout: { k: 'bolt' }, awp: { k: 'bolt' }, m249: { k: 'belt', s: 'R' }, mg42: { k: 'belt', s: 'R' }, mg08: { k: 'belt', s: 'R' },
  garand: { k: 'clip', n: 8, enb: 1 }, k98: { k: 'clip', n: 5 }, k98s: { k: 'clip', n: 5, sc: 1 }, springfield: { k: 'clip', n: 5, sc: 1 }, lee: { k: 'clip', n: 5 }, gew98: { k: 'clip', n: 5 }, smles: { k: 'clip', n: 5, sc: 1 }, gew98s: { k: 'clip', n: 5, sc: 1 },
  thompson: { s: 'R' }, mp40: { s: 'R' }, stg44: { rock: 0.6, s: 'L' }, bar: { s: 'L' }, lewis: { s: 'L' }, m3: { k: 'shell' }, xm1014: { k: 'shell' }, rpg: { k: 'rocket' }, bazooka: { k: 'tube' }, pschreck: { k: 'tube' },
};
const hkind = d => (HCFG[d.id] && HCFG[d.id].k) || (d.dual ? 'dual' : d.type === 'pistol' ? 'pistol' : 'mag');
const hcfg = d => HCFG[d.id] || {};

// 換彈腳本。g 槍身 [時間比例, 位移xyz, 旋轉xyz];L/R 手 [時間, 位置, 緩動];m 彈匣狀態;b 拉柄/滑套 [時間, 0~1];ev 音效 [時間, 名稱, 提前秒數, 音量, 變調]
const RL = {
  mag(d, e) {
    const c = hcfg(d), r = c.rock || 0, R = c.s === 'R', rk = r ? 'magRock' : 'magLow';
    const T = {
      g: [[0, 0, 0, 0, 0, 0, 0], [0.10, -0.045, 0.045, 0.045, 0.24, 0.16, -0.34], [0.17, -0.045, 0.035, 0.045, 0.21, 0.17, -0.38], [0.23, -0.05, 0.06, 0.05, 0.28, 0.18, -0.36], [0.44, -0.05, 0.045, 0.055, 0.25, 0.20, -0.42], [0.535, -0.05, 0.035, 0.05, 0.22, 0.18, -0.38], [0.565, -0.05, 0.072, 0.048, 0.29, 0.17, -0.36], [0.62, -0.045, 0.048, 0.045, 0.24, 0.16, -0.34]],
      m: [[0, 'gun'], [0.165, 'L'], [0.33, 'none'], [0.37, 'L'], [0.56, 'gun']], b: [[0, 0]],
      ev: [[0.02, 'grip', 0], [0.15, 'magOut', 0.05], [0.30, 'pouch', 0], [0.56, 'magIn', 0.12]],
    };
    if (!e) {   // 還有子彈:收好舊彈匣 → 換新的 → 拍一下確認卡榫,不用拉槍機
      T.L = [[0, 'rest'], [0.10, 'mag', 'o'], [0.165, 'mag'], [0.215, rk, 'i'], [0.33, 'pouch', 'i'], [0.375, 'pouch'], [0.49, rk, 'o'], [0.515, rk], [0.56, 'mag', 'i'], [0.60, 'mag'], [0.665, 'tapLow', 'o'], [0.70, 'tap', 'i'], [0.72, 'tap'], [0.88, 'rest', 's']];
      T.g.push([0.69, -0.045, 0.045, 0.045, 0.23, 0.16, -0.34], [0.705, -0.045, 0.062, 0.045, 0.27, 0.15, -0.33], [0.76, -0.035, 0.04, 0.035, 0.2, 0.12, -0.26], [0.92, 0, -0.006, 0, -0.02, 0, 0.02], [1, 0, 0, 0, 0, 0, 0]); T.ev.push([0.70, 'magTap', 0.02], [0.84, 'grab', 0]);
    } else {
      // 打空了:舊彈匣直接丟掉,插好新的再上膛
      T.m = r ? [[0, 'gun'], [0.13, 'L'], [0.215, 'drop'], [0.31, 'L'], [0.495, 'gun']] : [[0, 'gun'], [0.115, 'drop'], [0.29, 'L'], [0.495, 'gun']];
      T.L = r ? [[0, 'rest'], [0.085, 'mag', 'o'], [0.13, 'mag'], [0.20, rk, 'i'], [0.30, 'pouch', 's'], [0.33, 'pouch'], [0.43, rk, 'o'], [0.45, rk], [0.495, 'mag', 'i'], [0.525, 'mag']] : [[0, 'rest'], [0.10, 'magAway', 'o'], [0.28, 'pouch', 's'], [0.31, 'pouch'], [0.43, rk, 'o'], [0.45, rk], [0.495, 'mag', 'i'], [0.525, 'mag']];
      for (const k of T.g) if (k[0] > 0.3) k[0] -= 0.065;
      T.ev = [[0.02, 'grip', 0], [0.12, 'magOut', 0.05], [0.26, 'pouch', 0], [0.495, 'magIn', 0.12], [0.36, 'magDrop', 0, 0.55]];
      if (c.slap) {   // HK:拉柄先鎖在後面,最後用手掌往下拍
        T.b = [[0, 0], [0.55, 0], [0.62, 0], [0.70, 1], [0.795, 1], [0.815, 0]];
        T.L.push([0.60, 'bolt', 'o'], [0.62, 'bolt'], [0.70, 'bolt', 'i'], [0.755, 'boltUp', 'o'], [0.775, 'boltUp'], [0.81, 'boltSlap', 'i'], [0.92, 'rest', 's']);
        T.g.push([0.64, -0.04, 0.02, 0.03, 0.12, 0.10, -0.30], [0.71, -0.035, 0.018, 0.05, 0.15, 0.10, -0.32], [0.79, -0.035, 0.03, 0.03, 0.13, 0.08, -0.27], [0.82, -0.035, 0.0, 0.035, 0.05, 0.08, -0.25], [0.95, 0, 0, 0, 0, 0, 0.01], [1, 0, 0, 0, 0, 0, 0]);
        T.ev.push([0.69, 'boltBack', 0.09], [0.81, 'boltFwd', 0.06]);
      } else if (c.catch) {   // M4:左掌拍下槍機釋放鈕
        T.b = [[0, 0]]; T.L.push([0.62, 'catchFar', 'o'], [0.665, 'catchFar'], [0.70, 'catch', 'i'], [0.725, 'catch'], [0.88, 'rest', 's']);
        T.g.push([0.65, -0.04, 0.03, 0.04, 0.17, 0.12, -0.24], [0.70, -0.032, 0.03, 0.04, 0.17, 0.08, -0.18], [0.73, -0.03, 0.022, 0.05, 0.2, 0.07, -0.16], [0.92, 0, -0.005, 0, -0.015, 0, 0.015], [1, 0, 0, 0, 0, 0, 0]);
        T.ev.push([0.70, 'boltCatch', 0.03], [0.84, 'grab', 0]);
      } else {   // 伸手拉槍機到底再放開,彈簧帶回去
        T.b = [[0, 0], [0.66, 0], [0.74, 1, 'o'], [0.765, 1], [0.79, 0, 'i']];
        T.L.push([0.585, 'boltFar', 's'], [0.64, 'bolt', 'o'], [0.66, 'bolt'], [0.74, 'bolt', 'o'], [0.765, 'bolt'], [0.80, 'boltOff', 'o'], [0.94, 'rest', 's']);
        const z = R ? 0.42 : c.s === 'L' ? -0.2 : 0.05;
        T.g.push([0.60, -0.05, 0.02, 0.05, 0.12, 0.05, z * 0.7], [0.66, -0.05, 0.015, 0.045, 0.1, 0.03, z], [0.745, -0.045, 0.01, 0.075, 0.16, 0.02, z * 1.08], [0.775, -0.045, 0.012, 0.07, 0.14, 0.02, z], [0.795, -0.045, 0.012, 0.035, 0.07, 0.02, z * 0.9], [0.95, 0, -0.004, 0, -0.015, 0, -0.01], [1, 0, 0, 0, 0, 0, 0]);
        T.ev.push([0.73, 'boltBack', 0.1], [0.785, 'boltFwd', 0.045], [0.90, 'grab', 0]);
      }
    }
    return T;
  },
  pistol(d, e) {
    const T = {
      g: [[0, 0, 0, 0, 0, 0, 0], [0.11, -0.055, 0.055, 0.075, 0.30, 0.22, -0.36], [0.15, -0.055, 0.05, 0.08, 0.27, 0.23, -0.42], [0.42, -0.06, 0.055, 0.085, 0.30, 0.24, -0.40], [0.50, -0.06, 0.045, 0.085, 0.27, 0.22, -0.36], [0.53, -0.06, 0.08, 0.08, 0.35, 0.2, -0.34], [0.58, -0.055, 0.06, 0.08, 0.3, 0.18, -0.3]],
      m: [[0, 'gun'], [0.13, 'drop'], [0.25, 'L'], [0.52, 'gun']],
      L: [[0, 'rest'], [0.10, 'magAway', 'o'], [0.24, 'pouch', 's'], [0.28, 'pouch'], [0.43, 'pmagLow', 'o'], [0.46, 'pmagLow'], [0.52, 'pmag', 'i'], [0.56, 'pmag']],
      ev: [[0.12, 'pMagOut', 0.01], [0.22, 'pouch', 0], [0.52, 'pMagIn', 0.08], [0.37, 'magDrop', 0, 0.4, 1.25]],
    };
    if (e) {   // 滑套停在後面 → 左手從上方抓住往後一拉放開
      T.b = [[0, 0.86], [0.70, 0.86], [0.76, 1, 'o'], [0.785, 1], [0.805, 0, 'i']];
      T.L.push([0.645, 'slideFar', 's'], [0.695, 'slide', 'o'], [0.71, 'slide'], [0.765, 'slide', 'o'], [0.80, 'slideOff', 'o'], [0.94, 'rest', 's']);
      T.g.push([0.70, -0.06, 0.035, 0.06, 0.12, 0.2, -0.12], [0.765, -0.06, 0.032, 0.085, 0.17, 0.2, -0.12], [0.805, -0.055, 0.035, 0.04, 0.07, 0.15, -0.1], [0.95, 0, -0.004, 0, -0.02, 0, 0.01], [1, 0, 0, 0, 0, 0, 0]); T.ev.push([0.76, 'slideBack', 0.08], [0.80, 'slideRel', 0.015]);
    } else { T.b = [[0, 0]]; T.L.push([0.60, 'pmagLow', 'o'], [0.64, 'pmag', 'i'], [0.66, 'pmag'], [0.86, 'rest', 's']); T.g.push([0.63, -0.05, 0.055, 0.075, 0.28, 0.17, -0.28], [0.65, -0.05, 0.072, 0.075, 0.32, 0.16, -0.27], [0.90, 0, -0.005, 0, -0.02, 0, 0.02], [1, 0, 0, 0, 0, 0, 0]); T.ev.push([0.64, 'magTap', 0.02, 0.5], [0.82, 'grab', 0]); }
    return T;
  },
  dual(d, e) { return { g: [[0, 0, 0, 0, 0, 0, 0], [0.09, 0, 0.05, 0.07, 0.62, 0, 0], [0.16, 0, 0.055, 0.07, 0.66, 0, 0], [0.30, 0, -0.32, 0.12, 0.35, 0, 0], [0.62, 0, -0.32, 0.12, 0.35, 0, 0], [0.76, 0, 0.03, 0.05, 0.42, 0, 0], [0.84, 0, 0.03, 0.05, 0.40, 0, 0], [0.87, 0, 0.02, 0.03, 0.26, 0, 0], [1, 0, 0, 0, 0, 0, 0]], m: [[0, 'gun'], [0.10, 'drop'], [0.45, 'gun']], b: e ? [[0, 0.86], [0.85, 0.86], [0.868, 0, 'i']] : [[0, 0]], ev: [[0.09, 'pMagOut', 0], [0.125, 'pMagOut', 0], [0.20, 'magDrop', 0, 0.4], [0.33, 'pouch', 0], [0.44, 'pMagIn', 0.08], [0.60, 'pMagIn', 0.08]].concat(e ? [[0.86, 'slideRel', 0.015], [0.875, 'slideRel', 0]] : []) }; },
  top() { return null; },
  bolt(d, e) {   // 狙擊槍:換彈匣;打空時右手再拉一次槍栓
    const T = RL.mag({ id: '_' }, false), c = 0.80; if (!e) return T;
    for (const k of T.g) k[0] *= c; for (const k of T.L) k[0] *= c; for (const k of T.m) k[0] *= c; for (const k of T.ev) k[0] *= c; T.g.pop(); T.g.pop(); T.ev.pop();
    T.L[T.L.length - 1][0] = 0.70; T.R = [[0, 'grip'], [0.60, 'grip'], [0.68, 'bh', 'o'], [0.70, 'bh'], [0.74, 'bh'], [0.80, 'bh'], [0.83, 'bh'], [0.89, 'bh'], [0.92, 'bh'], [1, 'grip', 's']];
    T.b = [[0, 0], [0.69, 0], [0.73, 0.35, 'o'], [0.80, 1, 'o'], [0.825, 1], [0.88, 0.35, 'i'], [0.915, 0, 'o']]; T.g.push([0.66, -0.02, 0.01, 0.03, 0.08, 0.02, 0.10], [0.73, -0.02, 0.012, 0.03, 0.09, 0.02, 0.16], [0.81, -0.018, 0.01, 0.05, 0.13, 0.0, 0.14], [0.89, -0.015, 0.008, 0.015, 0.05, 0, 0.12], [1, 0, 0, 0, 0, 0, 0]);
    T.ev.push([0.70, 'awpBoltBack', 0.02], [0.84, 'awpBoltFwd', 0.02]); return T;
  },
  belt(d, e) {   // 機槍:掀蓋 → 拆彈箱 → 掛新彈箱 → 放彈鏈 → 蓋上 → 拉柄
    return {
      g: [[0, 0, 0, 0, 0, 0, 0], [0.07, -0.06, 0.0, 0.03, 0.10, 0.12, -0.10], [0.14, -0.06, 0.012, 0.03, 0.14, 0.13, -0.14], [0.24, -0.06, 0.05, 0.035, 0.2, 0.18, -0.30], [0.48, -0.06, 0.045, 0.035, 0.18, 0.18, -0.32], [0.515, -0.06, 0.075, 0.035, 0.23, 0.17, -0.29], [0.60, -0.06, 0.01, 0.03, 0.05, 0.13, -0.12], [0.735, -0.06, 0.012, 0.03, 0.06, 0.12, -0.1], [0.755, -0.055, -0.015, 0.03, 0.0, 0.11, -0.08], [0.83, -0.04, 0.0, 0.035, 0.07, 0.05, 0.12], [0.885, -0.04, 0.0, 0.06, 0.12, 0.05, 0.14], [0.91, -0.035, 0, 0.02, 0.04, 0.04, 0.1], [1, 0, 0, 0, 0, 0, 0]],
      L: [[0, 'rest'], [0.075, 'cover', 'o'], [0.095, 'cover'], [0.145, 'cover', 's'], [0.20, 'mag', 's'], [0.225, 'mag'], [0.27, 'magLow', 'i'], [0.36, 'pouch', 'i'], [0.39, 'pouch'], [0.47, 'magLow', 'o'], [0.51, 'mag', 'i'], [0.535, 'mag'], [0.585, 'belt', 's'], [0.65, 'belt2', 's'], [0.70, 'cover', 's'], [0.75, 'cover', 'i'], [0.775, 'cover'], [0.90, 'rest', 's']],
      R: [[0, 'grip'], [0.76, 'grip'], [0.82, 'br', 'o'], [0.835, 'br'], [0.88, 'br'], [0.905, 'br'], [1, 'grip', 's']],
      m: [[0, 'gun'], [0.225, 'L'], [0.36, 'none'], [0.385, 'L'], [0.51, 'gun']], b: [[0, 0], [0.835, 0], [0.88, 1, 'o'], [0.905, 0, 'i']], cv: [[0, 0], [0.095, 0], [0.145, 1, 'o'], [0.70, 1], [0.75, 0, 'i']],
      ev: [[0.095, 'boxOpen', 0.02], [0.22, 'magOut', 0.03, 0.8, 0.85], [0.33, 'pouch', 0], [0.51, 'magIn', 0.12, 0.8, 0.85], [0.59, 'belt', 0], [0.75, 'boxClose', 0.27], [0.875, 'boltBack', 0.08], [0.90, 'boltFwd', 0.045]],
    };
  },
  clip(d, e) {   // 橋夾:右手拉開槍栓 → 從上方壓入子彈 → 推回槍栓
    const c = hcfg(d), s = c.enb;
    return {
      g: [[0, 0, 0, 0, 0, 0, 0], [0.09, -0.07, -0.01, 0.05, 0.10, 0.10, 0.10], [0.17, -0.07, -0.005, 0.07, 0.15, 0.10, 0.14], [0.30, -0.09, -0.01, 0.05, 0.08, 0.14, 0.10], [0.50, -0.09, -0.015, 0.05, 0.06, 0.14, 0.08], [0.60, -0.09, -0.04, 0.05, 0.0, 0.14, 0.08], [0.68, -0.08, -0.01, 0.05, 0.07, 0.11, 0.12], [0.80, -0.06, -0.01, 0.02, 0.03, 0.08, 0.12], [1, 0, 0, 0, 0, 0, 0]],
      L: [[0, 'rest'], [1, 'rest']], R: s ? [[0, 'grip'], [0.09, 'bh', 'o'], [0.17, 'bh', 'o'], [0.32, 'rpouch', 's'], [0.36, 'rpouch'], [0.48, 'clipHi', 'o'], [0.51, 'clipHi'], [0.60, 'clipIn', 'i'], [0.62, 'clipIn'], [0.67, 'clipHi', 'o'], [0.84, 'grip', 's']] : [[0, 'grip'], [0.08, 'bh', 'o'], [0.17, 'bh', 's'], [0.31, 'rpouch', 's'], [0.35, 'rpouch'], [0.47, 'clipHi', 'o'], [0.50, 'clipHi'], [0.60, 'clipIn', 'i'], [0.62, 'clipIn'], [0.70, 'bh', 's'], [0.82, 'bh', 's'], [0.94, 'grip', 's'], [1, 'grip']],
      it: [[0, 0], [0.335, 1], [0.615, 0]], b: s ? [[0, e ? 1 : 0], [0.10, e ? 1 : 0], [0.17, 1, 'o'], [0.645, 1], [0.668, 0, 'i']] : [[0, 0], [0.085, 0], [0.115, 0.35, 'o'], [0.17, 1, 'o'], [0.715, 1], [0.785, 0.35, 'i'], [0.82, 0, 'o']],
      ev: s ? [[0.15, 'awpBoltBack', 0.1], [0.29, 'pouch', 0], [0.52, 'clipPush', 0], [0.665, 'boltFwd', 0.05]] : [[0.09, 'awpBoltBack', 0.02], [0.29, 'pouch', 0], [0.51, 'clipPush', 0], [0.75, 'awpBoltFwd', 0.08]],
    };
  },
  rocket() {
    return {
      g: [[0, 0, 0, 0, 0, 0, 0], [0.14, -0.10, -0.03, 0.26, 0.18, 0.45, 0.12], [0.55, -0.10, -0.04, 0.26, 0.15, 0.46, 0.12], [0.62, -0.10, -0.035, 0.32, 0.18, 0.44, 0.12], [0.72, -0.10, -0.035, 0.28, 0.16, 0.42, 0.10], [1, 0, 0, 0, 0, 0, 0]],
      L: [[0, 'rest'], [0.20, 'pouch', 's'], [0.28, 'pouch'], [0.50, 'warLow', 'o'], [0.53, 'warLow'], [0.62, 'war', 'i'], [0.68, 'war'], [0.90, 'rest', 's']], m: [[0, 'none'], [0.26, 'L'], [0.62, 'gun']], b: [[0, 0]],
      ev: [[0.10, 'grip', 0], [0.20, 'pouch', 0], [0.61, 'magIn', 0.12, 0.8, 0.75], [0.70, 'magTap', 0.02, 0.6, 0.8]],
    };
  },
  tube() { return { g: [[0, 0, 0, 0, 0, 0, 0], [0.16, -0.04, -0.12, 0.16, -0.30, 0.2, 0.25], [0.58, -0.04, -0.13, 0.17, -0.32, 0.2, 0.26], [0.63, -0.04, -0.12, 0.12, -0.27, 0.2, 0.25], [0.72, -0.04, -0.125, 0.16, -0.3, 0.2, 0.25], [1, 0, 0, 0, 0, 0, 0]], L: [[0, 'rest'], [0.2, 'pouch', 's'], [0.75, 'pouch'], [0.92, 'rest', 's']], m: [[0, 'gun']], b: [[0, 0]], ev: [[0.10, 'grip', 0], [0.24, 'pouch', 0], [0.46, 'boxOpen', 0, 0.6], [0.63, 'magIn', 0.12, 0.8, 0.7], [0.76, 'boxClose', 0.25, 0.6]] }; },
};
RL.top = function (d, e) {   // P90:彈匣平放在槍身上方,往後上方掀起
  const T = RL.mag({ id: '_' }, e); T.g = [[0, 0, 0, 0, 0, 0, 0], [0.10, -0.06, -0.015, 0.03, 0.08, 0.10, -0.10], [0.17, -0.06, -0.01, 0.03, 0.11, 0.10, -0.12], [0.45, -0.06, -0.02, 0.03, 0.06, 0.12, -0.12], [0.50, -0.06, -0.045, 0.03, 0.0, 0.12, -0.1], [0.58, -0.05, -0.015, 0.03, 0.06, 0.10, -0.10]].concat(T.g.filter(k => k[0] > 0.58).map(k => [k[0], k[1], k[2] * 0.4, k[3], k[4] * 0.5, k[5], k[6] * 0.5]));
  T.m = [[0, 'gun'], [0.15, 'L'], [0.31, 'none'], [0.33, 'L'], [0.50, 'gun']]; T.ev = T.ev.filter(v => v[1] !== 'magDrop'); const tail = T.L.filter(k => k[0] > (e ? 0.55 : 0.61)); T.L = [[0, 'rest'], [0.10, 'mag', 'o'], [0.15, 'mag'], [0.21, 'magTop', 'o'], [0.31, 'pouch', 'i'], [0.335, 'pouch'], [0.44, 'magTop', 'o'], [0.50, 'mag', 'i'], [0.53, 'mag']].concat(tail.map(k => k[1] === 'tapLow' ? [k[0], 'topFar', k[2]] : k[1] === 'tap' ? [k[0], 'topTap', k[2]] : k)); return T;
};
const RLC = {};
function rlScript(d, empty) { const k = d.id + (empty ? 1 : 0); return RLC[k] || (RLC[k] = (RL[hkind(d)] || (() => null))(d, empty)); }
// 換彈音效:時間點來自動作腳本,看到什麼就聽到什麼
function reloadSounds(a, d, w) {
  const S = rlScript(d, w.clip === 0); if (!S) return; const me = a === player;
  for (const [f, n, lead, v, r] of S.ev) schedule(a, game.time + Math.max(0, f * d.reload - lead), n, Object.assign(me ? { vol: 0.8 * (v || 1), rev: 0.04 } : { vol: 0.85 * (v || 1) }, r ? { rate: r } : {}), 'r');
}

// ---------- 第一人稱換彈 / 持槍 ----------
const _E = { i: u => u * u, o: u => 1 - (1 - u) * (1 - u), s: u => u * u * u * (u * (u * 6 - 15) + 10), l: u => u };
const _tA = { p: new V3(), q: new THREE.Quaternion(), c: null }, _tB = { p: new V3(), q: new THREE.Quaternion(), c: null }, _mq = new THREE.Quaternion(), _mv = new V3(), _meu = new THREE.Euler();
// 一維或多維關鍵格:單調三次曲線 (速度連續、不會衝過頭)
function pchip(K, t, out, o0 = 1) {
  const n = K.length; if (t <= K[0][0]) { for (let j = 0; j < out.length; j++) out[j] = K[0][j + o0]; return out; } if (t >= K[n - 1][0]) { for (let j = 0; j < out.length; j++) out[j] = K[n - 1][j + o0]; return out; }
  let i = 0; while (t > K[i + 1][0]) i++;
  const A = K[i], B = K[i + 1], h = B[0] - A[0], u = (t - A[0]) / h, P = K[i - 1], Q = K[i + 2];
  for (let j = 0; j < out.length; j++) {
    const c = j + o0, s = (B[c] - A[c]) / h; let m0 = 0, m1 = 0;
    if (P) { const s0 = (A[c] - P[c]) / (A[0] - P[0]); if (s0 * s > 0) m0 = 2 * s0 * s / (s0 + s); } if (Q) { const s1 = (Q[c] - B[c]) / (Q[0] - B[0]); if (s1 * s > 0) m1 = 2 * s1 * s / (s1 + s); }
    const u2 = u * u, u3 = u2 * u; out[j] = A[c] * (2 * u3 - 3 * u2 + 1) + m0 * h * (u3 - 2 * u2 + u) + B[c] * (3 * u2 - 2 * u3) + m1 * h * (u3 - u2);
  }
  return out;
}
function step1(K, t) { let v = K[0][1]; for (const k of K) if (t >= k[0]) v = k[1]; return v; }
function ramp(K, t) { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const A = K[i - 1], B = K[i], u = (t - A[0]) / (B[0] - A[0]); return A[1] + (B[1] - A[1]) * (_E[B[2]] || _E.s)(u); } return K[K.length - 1][1]; }

const VMH = {
  L: null, R: null, cur: null, w: 0, gp: [0, 0, 0, 0, 0, 0], fireAt: -9, boltAt: -9, last: null, seen: null, drops: [], view: { p: 0, y: 0, r: 0, vp: 0, vr: 0 },
  uses(id) { const d = WEAPONS[id]; return !d.dual && (!!d.melee || !['knife', 'grenade', 'c4'].includes(d.type)) && id !== 'kit'; },
  build(team, si) { this.L = new VMHand(-1, team, si); this.R = new VMHand(1, team, si); this.team = team; this.cur = null; for (const m of this.drops) m.m.parent && m.m.parent.remove(m.m); this.drops = []; },
  // 把有名字的零件收進可獨立移動的群組,支點放在彈匣插入口
  split(gun) {
    const P = {};
    for (const n of ['mag', 'bolt', 'slide', 'cover']) {
      const ch = gun.children.filter(c => c.name === n); if (!ch.length) continue;
      const bb = new THREE.Box3(), t = new THREE.Box3(); for (const c of ch) { c.updateMatrix(); if (!c.geometry.boundingBox) c.geometry.computeBoundingBox(); bb.union(t.copy(c.geometry.boundingBox).applyMatrix4(c.matrix)); }
      const g = new THREE.Group(), pv = n === 'mag' ? new V3(0, bb.max.y, (bb.min.z + bb.max.z) / 2) : n === 'cover' ? new V3(0, bb.min.y, bb.min.z) : new V3(0, 0, 0);
      for (const c of ch) { gun.remove(c); c.position.sub(pv); g.add(c); } g.position.copy(pv); gun.add(g); P[n] = { g, pv, bb };
    }
    return P;
  },
  // 依槍的尺寸算出每個手的位置
  poses(id, u) {
    const d = WEAPONS[id], T = GUN_T[id].userData, c = hcfg(d), P = u.parts, L = T.lh, k = hkind(d), A = {};
    A.grip = HP([id === 'awp' || id === 'scout' ? 0.046 : 0.0185, -0.048, 0.030], [-1, 0.0, -0.12], [-0.05, -0.30, -0.95], 'grip');
    if (d.type === 'pistol') A.rest = HP([-0.024, -0.060, 0.020], [1, 0.05, -0.25], [0.12, -0.32, -0.94], 'support');
    else if (['tmp', 'aug', 'rpg', 'bazooka', 'pschreck'].includes(id)) A.rest = HP([-0.018, L[1] + 0.005, L[2] + 0.018], [1, 0, -0.1], [0.1, 0.05, -1], 'fist');
    else A.rest = HP([-0.004, L[1] - (['mp40'].includes(id) ? 0.0 : 0.008), L[2] + 0.015], [0.18, 1, 0.0], [0.86, 0.0, -0.5], 'cradle');
    const mg = P.mag;
    if (mg) {
      const b = mg.bb, h = b.max.y - b.min.y, big = k === 'belt', cy = b.max.y - Math.min(h * 0.62, 0.115), cz = u.magZ ? u.magZ(cy) : (b.min.z + b.max.z) / 2;
      const rel = (p, palm, fing, curl) => { const H = HP(p, palm, fing, curl); H.p.sub(mg.pv); return H; };   // 相對彈匣支點
      A.mag = k === 'top' ? rel([-0.005, b.max.y + 0.002, b.max.z - 0.07], [0.1, -1, 0], [0.75, 0, -0.66], 'cradle') : big ? rel([b.min.x - 0.002, cy, cz + 0.01], [1, 0.15, 0], [0.15, -0.35, -0.92], 'cradle') : k === 'pistol' ? rel([-0.004, b.min.y - 0.002, b.max.z - 0.018], [0.12, 1, -0.18], [0.55, 0.1, -0.83], 'open')
        : k === 'rocket' ? rel([-0.03, 0.03, -0.80], [0.75, 0.66, 0], [0.5, 0.1, -0.86], 'cradle') : rel([-0.0175, cy, cz + 0.022], [1, 0.05, -0.18], [0.12, -0.12, -0.98], 'mag');
      A.magBase = k === 'top' ? rel([0, b.max.y + 0.002, (b.min.z + b.max.z) / 2 + 0.05], [0, -1, 0], [0.7, 0, -0.7], 'flat') : rel([0, b.min.y - 0.002, u.magZ ? u.magZ(b.min.y) : cz], [0, 1, -0.1], [0.75, 0.05, -0.65], 'flat');
    }
    const bl = P.bolt;
    if (bl) {
      const b = bl.bb, s = c.s, x = s === 'R' ? b.max.x : s === 'L' ? b.min.x : 0, y = s === 'T' ? b.max.y : (b.min.y + b.max.y) / 2, z = k === 'bolt' || k === 'clip' ? (b.min.z + b.max.z) / 2 : s === 'R' ? b.min.z + 0.01 : (b.min.z + b.max.z) / 2;
      A.boltP = new V3(x, y, z);
      if (k === 'bolt' || (k === 'clip')) A.bh = HP([b.max.x + 0.014, y - 0.012, z + 0.030], [-0.62, -0.05, -0.78], [-0.62, 0.55, 0.45], 'hook');
      else if (k === 'belt') A.br = HP([x + 0.012, y - 0.012, z + 0.018], [-0.55, 0.15, -0.8], [-0.7, 0.45, 0.5], 'hook');
      else if (s === 'R') A.bolt = HP([x - 0.034, y + 0.046, z - 0.026], [0.25, -0.72, 0.62], [0.86, -0.38, -0.3], 'hook');      // 左手從槍上方跨過去勾住右側拉柄
      else if (s === 'L') A.bolt = HP([x - 0.030, y + 0.004, z - 0.010], [0.75, 0.05, 0.62], [0.72, 0.28, -0.62], 'hook');
      else A.bolt = HP([-0.028, y + 0.030, z - 0.012], [0.45, -0.75, 0.45], [0.78, -0.1, -0.6], 'pinch');
      if (A.bolt) { A.boltFar = hpOff(A.bolt, s === 'R' ? [-0.035, 0.04, 0.0] : [-0.06, 0.0, 0.0], 'open'); A.boltOff = hpOff(A.bolt, s === 'R' ? [-0.015, 0.03, 0.05] : [-0.055, 0.0, 0.04], 'open'); A.boltUp = HP([x - 0.04, y + 0.055, z + 0.05], [0.35, -0.9, 0.1], [0.75, 0.2, -0.6], 'flat'); A.boltSlap = HP([x - 0.045, y - 0.012, z + 0.045], [0.35, -0.9, 0.1], [0.75, -0.05, -0.6], 'flat'); }
    }
    A.catch = HP([-0.025, 0.0, -0.045], [1, 0, 0], [0.05, 0.35, -0.93], 'flat'); A.catchFar = hpOff(A.catch, [-0.085, -0.01, 0.02], 'flat');
    if (P.slide) { const b = P.slide.bb, y = b.max.y; A.slide = HP([-0.022, y + 0.012, 0.004], [0.5, -0.85, 0.05], [0.88, -0.28, -0.36], 'hook'); A.slideFar = hpOff(A.slide, [-0.055, 0.022, 0.0], 'open'); A.slideOff = hpOff(A.slide, [-0.045, 0.018, 0.07], 'open'); }
    if (P.cover) { const b = P.cover.bb; A.cover = HP([-0.012, b.max.y + 0.012, b.max.z - 0.02], [0.2, -1, 0.1], [0.8, 0, -0.6], 'cradle'); A.belt = HP([-0.06, b.min.y + 0.015, (b.min.z + b.max.z) / 2 + 0.02], [0.5, -0.8, 0], [0.8, 0.1, -0.55], 'pinch'); A.belt2 = hpOff(A.belt, [0.045, 0.004, 0], 'pinch'); }
    if (k === 'clip') { const y = (c.sc ? 0.045 : 0.05), z = -0.045; A.clipIn = HP([0.022, y + 0.032, z + 0.03], [-0.55, -0.8, -0.2], [-0.45, -0.1, -0.88], 'pinch'); A.clipHi = hpOff(A.clipIn, [0.008, 0.055, 0.012], 'pinch'); }
    return A;
  },
  set(id) {   // 換槍:把手掛到新的槍上
    const m = VM.models[id], u = m && m.userData; this.cur = null; this.seen = null; if (!this.L) return;
    for (const h of [this.L, this.R]) { if (h.g.parent) h.g.parent.remove(h.g); if (h.arm.parent) h.arm.parent.remove(h.arm); h.item.clear(); }
    if (!u || u.gold || !this.uses(id)) { this.cur = u && !u.gold && u.parts ? { id, u, d: WEAPONS[id], noHands: true, k: hkind(WEAPONS[id]) } : null; this.w = 0; return; }
    const d = WEAPONS[id]; if (!u.hp) u.hp = d.melee ? {} : this.poses(id, u);
    this.cur = { id, u, d, k: d.melee ? 'melee' : hkind(d), A: u.hp }; this.w = 0; this.boltAt = -9; this.fireAt = -9; for (const h of [this.L, this.R]) { u.inner.add(h.g); m.add(h.arm); }
    if (this.cur.k === 'clip') { const c = clipMesh(hcfg(d).n); this.R.item.add(c); c.position.set(0.002, 0.034, -0.048); this.clipO = c; c.visible = false; }
    if (this.cur.k === 'shell') { const c = shellMesh(); this.L.item.add(c); this.shellO = c; c.visible = false; }
    this.rest(); this.arms();
  },
  rest() { const C = this.cur; if (!C || C.noHands || C.k === 'melee') return; this.L.pose(C.A.rest); this.R.pose(C.A.grip); },
  // 名稱 → 目前這一格的手部姿勢 (會跟著彈匣、拉柄移動)
  at(n, o, bt) {
    const C = this.cur, A = C.A, P = C.u.parts, k = C.k; let H = A[n];
    const mg = P.mag, onMag = (H, dy, rock, dz = 0) => { const t = C.d.type === 'pistol' ? 0.33 : 0; _meu.set(rock, 0, 0); _mq.setFromEuler(_meu); o.p.copy(H.p).applyQuaternion(_mq).add(mg.pv); o.p.y += dy; o.p.z += dz - dy * t; o.q.copy(_mq).multiply(H.q); o.c = H.c; return o; };
    switch (n) {
      case 'mag': case 'war': case 'pmag': return onMag(A.mag, 0, 0);
      case 'magLow': case 'pmagLow': return k === 'belt' ? (onMag(A.mag, -0.07, 0), o.p.x -= 0.07, o) : onMag(A.mag, k === 'pistol' ? -0.115 : -0.12, 0);
      case 'magRock': return onMag(A.mag, -0.045, 0.62 * (hcfg(C.d).rock || 1), -0.012);
      case 'magTop': onMag(A.mag, 0.06, -0.35, 0.03); o.p.x -= 0.03; return o;
      case 'warLow': return onMag(A.mag, -0.01, 0, -0.16);
      case 'magAway': onMag(A.mag, k === 'pistol' ? -0.10 : -0.06, 0); o.p.x -= 0.05; o.c = CURL.open; return o;
      case 'tap': case 'topTap': return onMag(A.magBase, 0, 0);
      case 'tapLow': return onMag(A.magBase, -0.06, 0);
      case 'topFar': return onMag(A.magBase, 0.06, 0);
      case 'pouch': case 'rpouch': {   // 胸前彈匣袋:固定在畫面外左下 / 右下
        const s = n === 'pouch' ? -1 : 1; _mv.set(s * (s < 0 ? 0.15 : 0.22), -0.40, -0.20); vmCam.localToWorld(_mv); C.u.inner.worldToLocal(_mv); o.p.copy(_mv); handQ([-s * 0.8, 0.3, 0.3], [-s * 0.5, -0.3, -0.8], o.q); o.c = k === 'clip' ? CURL.pinch : k === 'belt' || k === 'rocket' || k === 'top' ? CURL.cradle : k === 'pistol' ? CURL.open : CURL.mag; return o;
      }
      case 'bolt': case 'br': o.p.copy(H.p); o.p.z += bt * this.trav(); break;
      case 'bh': { const lift = Math.min(1, bt / 0.35), back = Math.max(0, (bt - 0.35) / 0.65), en = hcfg(C.d).enb; o.p.copy(H.p); if (!en) { const a = lift * 1.05, cx = 0, cy = 0.034, x = o.p.x - cx, y = o.p.y - cy; o.p.x = cx + x * Math.cos(a) - y * Math.sin(a); o.p.y = cy + x * Math.sin(a) + y * Math.cos(a); o.p.z += back * 0.075; } else o.p.z += bt * 0.06; break; }
      case 'boltOff': o.p.copy(H.p); o.p.z += 0.03; break;
      case 'slide': o.p.copy(H.p); o.p.z += bt * 0.036; break;
      case 'cover': { const g = P.cover, a = -(this.cv || 0) * 0.95; _meu.set(a, 0, 0); _mq.setFromEuler(_meu); o.p.copy(H.p).sub(g.pv).applyQuaternion(_mq).add(g.pv); o.q.copy(_mq).multiply(H.q); o.c = H.c; return o; }
      default: if (!H) H = A.rest; o.p.copy(H.p);
    }
    o.q.copy(H.q); o.c = H.c; return o;
  },
  trav() { const C = this.cur; return C.k === 'belt' ? 0.075 : C.d.type === 'smg' ? 0.055 : 0.07; },
  track(K, t, h, bt) {
    let i = 0; while (i < K.length - 1 && t >= K[i + 1][0]) i++;
    const A = K[i], B = K[i + 1]; this.at(A[1], _tA, bt); h.p.copy(_tA.p); h.q.copy(_tA.q); for (let j = 0; j < 17; j++) h.c[j] = _tA.c[j];
    if (B) { const r = (t - A[0]) / (B[0] - A[0]), u = (_E[B[2]] || _E.s)(r); this.at(B[1], _tB, bt); h.p.lerp(_tB.p, u); h.q.slerp(_tB.q, u); const uc = Math.min(1, u * 1.15); for (let j = 0; j < 17; j++) h.c[j] += (_tB.c[j] - h.c[j]) * uc; }
  },
  dropMag(P, gun) {   // 空彈匣受重力掉下去
    if (!P.mag) return; gun.updateMatrixWorld(true); const src = P.mag.g, c = src.clone(); src.updateMatrixWorld(true); src.matrixWorld.decompose(c.position, c.quaternion, c.scale); c.visible = true; vmScene.add(c);
    this.drops.push({ m: c, v: new V3(rand(-0.12, -0.02), -0.25, rand(0, 0.1)), w: new V3(rand(-2.5, -1), rand(-1, 1), rand(-2, 2)), t: 0 }); if (this.drops.length > 4) vmScene.remove(this.drops.shift().m);
  },
  arms() {   // 前臂從手腕連到畫面外的手肘;手舉高時手肘往兩側張開,不會擋住視線
    const C = this.cur; if (!C || C.noHands) return; const m = VM.cur; m.updateWorldMatrix(true, true); vmCam.updateMatrixWorld();
    for (const h of [this.L, this.R]) {
      const s = h.side; _vmA.set(0, -0.015, 0.058); h.g.localToWorld(_vmA); _vmB.copy(_vmA); vmCam.worldToLocal(_vmB); const k = sst(-0.13, 0.1, _vmB.y), k2 = C.k === 'melee' ? sst(-0.02, 0.13, _vmB.y) : 0, kx = clamp(_vmB.x - s * 0.15, -0.35, 0.35);
      _vmB.set(s * (0.24 + 0.20 * k + 0.24 * k2) + kx * 0.35, -0.44 + 0.17 * k + 0.33 * k2, 0.12 + 0.05 * k2); vmCam.localToWorld(_vmB); m.worldToLocal(_vmA); m.worldToLocal(_vmB); _vmB.sub(_vmA); const L = _vmB.length();
      h.arm.position.copy(_vmA); h.arm.quaternion.setFromUnitVectors(_vmZ, _vmB.multiplyScalar(1 / L)); h.arm.scale.set(1, 1, L);
    }
  },
  // 每格更新:回傳槍身的附加位移 / 旋轉
  tick(dt) {
    const C = this.cur, p = player, t = game.time, V = this.view, gp = this.gp;
    for (let i = this.drops.length - 1; i >= 0; i--) { const o = this.drops[i]; o.t += dt; o.v.y -= 3.6 * dt; o.m.position.addScaledVector(o.v, dt); o.m.rotation.x += o.w.x * dt; o.m.rotation.z += o.w.z * dt; if (o.t > 0.9) { vmScene.remove(o.m); this.drops.splice(i, 1); } }
    V.p += V.vp * dt; V.r += V.vr * dt; V.vp += (-V.p * 260 - V.vp * 22) * dt; V.vr += (-V.r * 260 - V.vr * 22) * dt;
    if (!C || C.k === 'melee') { gp.fill(0); return gp; }
    const w = curW(p), d = C.d, u = C.u, P = u.parts, A = C.A; if (!w || w.def.id !== C.id) { gp.fill(0); return gp; }
    let S = null, f = 0, bt = 0, goal = null; this.cv = 0;
    if (p.reloading && !p.shellReload) {
      f = clamp(1 - (p.reloadEnd - t) / d.reload, 0, 1);
      if (this.seen !== p.reloadEnd) { this.seen = p.reloadEnd; this.S = rlScript(d, w.clip === 0); this.ms = null; } S = this.S;
    } else this.seen = null;
    const lock = P.slide && w.clip === 0 ? 0.86 : 0;
    if (S) {
      bt = S.b ? ramp(S.b, f) : 0; this.cv = S.cv ? ramp(S.cv, f) : 0; pchip(S.g, f, gp); this.w = 1;
      if (A) { this.track(S.L, f, this.L, bt); if (S.R) this.track(S.R, f, this.R, bt); else this.at('grip', _tA, 0), this.R.p.copy(_tA.p), this.R.q.copy(_tA.q), this.R.c.splice(0, 17, ..._tA.c); }
      const ms = step1(S.m || [[0, 'gun']], f); if (ms !== this.ms) { if (ms === 'drop') { this.dropMag(P, u.gun); if (u.parts2) this.dropMag(u.parts2, u.gun2); } if (ms === 'gun' && this.ms) { V.vp += 0.35; V.vr -= 0.12; } this.ms = ms; }
      if (this.clipO) this.clipO.visible = !!(S.it && step1(S.it, f));
    } else {
      this.ms = 'gun'; const k = Math.exp(-dt * 14); for (let j = 0; j < 6; j++) gp[j] *= k; this.w *= k; bt = lock;
      if (this.clipO && this.clipO.parent) this.clipO.visible = false;
      const since = t - this.fireAt; if (since < 0.09 && !d.bolt && !d.pump) bt = Math.max(bt, Math.sin(clamp(since / 0.09, 0, 1) * Math.PI));   // 開火時滑套 / 拉柄來回一次
      if (A) {
        this.tgt(this.L, 'rest', dt); const bs = t - this.boltAt;
        if (d.bolt && bs < 1.15) {   // 栓動步槍:每發之後右手拉槍栓
          const B = [[0, 0], [0.46, 0], [0.54, 0.35, 'o'], [0.68, 1, 'o'], [0.76, 1], [0.90, 0.35, 'i'], [0.98, 0, 'o']]; bt = ramp(B, bs); this.track([[0, 'grip'], [0.28, 'grip'], [0.44, 'bh', 'o'], [0.46, 'bh'], [0.98, 'bh'], [1.0, 'bh'], [1.15, 'grip', 's']], bs, this.R, bt);
          const k2 = Math.sin(clamp((bs - 0.3) / 0.8, 0, 1) * Math.PI); gp[5] = 0.13 * k2; gp[3] = 0.05 * k2 + 0.05 * sst(0.54, 0.68, bs) * (1 - sst(0.76, 0.9, bs)); gp[2] = 0.03 * sst(0.54, 0.68, bs) * (1 - sst(0.76, 0.9, bs)); gp[0] = -0.02 * k2;
        } else this.tgt(this.R, 'grip', dt);
        if (C.k === 'shell') this.shell(dt, w, d, gp, t);
        const pt = clamp(VM.pumpT / 0.35, 0, 1); if (u.pump && pt > 0) this.L.p.z += Math.sin(pt * Math.PI) * 0.07;
      }
    }
    if (d.bolt || (C.k === 'clip')) { const g = P.bolt && P.bolt.g; if (g) { const en = hcfg(d).enb, li = Math.min(1, bt / 0.35), back = Math.max(0, (bt - 0.35) / 0.65), a = en ? 0 : li * 1.05, cy = 0.034; g.rotation.z = a; g.position.set(cy * Math.sin(a), cy - cy * Math.cos(a), en ? bt * 0.06 : back * 0.075); } }
    else if (P.bolt) P.bolt.g.position.z = bt * this.trav(); if (P.slide) P.slide.g.position.z = bt * 0.036; if (u.parts2 && u.parts2.slide) u.parts2.slide.g.position.z = bt * 0.036;
    if (P.cover) P.cover.g.rotation.x = -this.cv * 0.95;
    if (A) { this.L.pose(this.L); this.R.pose(this.R); }
    // 彈匣:在槍上、在手上、或還沒拿出來
    if (P.mag) {
      const g = P.mag.g, ms = C.k === 'rocket' && !S ? (w.clip > 0 ? 'gun' : 'none') : S ? this.ms : 'gun'; g.visible = ms === 'gun' || ms === 'L'; if (u.parts2) u.parts2.mag.g.visible = g.visible;
      if (ms === 'L' && A) { _mq.copy(A.mag.q).invert(); _mq.premultiply(this.L.q); g.quaternion.copy(_mq); _mv.copy(A.mag.p).applyQuaternion(_mq); g.position.copy(this.L.p).sub(_mv); } else { g.position.copy(P.mag.pv); g.quaternion.set(0, 0, 0, 1); }
    }
    return gp;
  },
  tgt(h, n, dt) { this.at(n, _tA, 0); const k = 1 - Math.exp(-dt * 13); h.p.lerp(_tA.p, k); h.q.slerp(_tA.q, k); for (let j = 0; j < 17; j++) h.c[j] += (_tA.c[j] - h.c[j]) * k; },
  snap() { if (!this.cur || !this.cur.A || this.cur.k === 'melee') return; for (const [h, n] of [[this.L, 'rest'], [this.R, 'grip']]) { this.at(n, _tA, 0); h.p.copy(_tA.p); h.q.copy(_tA.q); for (let j = 0; j < 17; j++) h.c[j] = _tA.c[j]; } this.gp.fill(0); },
  // 霰彈槍:一發一發從下方推進彈倉
  shell(dt, w, d, gp, t) {
    const p = player, on = p.reloading && p.shellReload, xm = d.id === 'xm1014', PZ = -0.075; this.sk = (this.sk || 0) + ((on ? 1 : 0) - (this.sk || 0)) * (1 - Math.exp(-dt * 11)); const k = this.sk; if (k < 0.004) { this.shellO.visible = false; if (this.shOn) this.shOn = false; return; }
    gp[0] = -0.05 * k; gp[1] = 0.045 * k; gp[2] = 0.05 * k; gp[3] = 0.24 * k; gp[4] = 0.16 * k; gp[5] = -0.42 * k;
    if (!on) { this.shellO.visible = false; if (this.shOn) { this.shOn = false; if (this.shEmpty && d.pump && t - p.lastShot > 0.3) { schedule(p, t + 0.16, 'pump', { vol: 0.75, rev: 0.03 }, 'r'); p.sched.push({ t: t + 0.2, tag: 'r', fn: () => { VM.pumpT = 0.35; } }); } else if (this.shEmpty && xm) schedule(p, t + 0.1, 'boltFwd', { vol: 0.7, rev: 0.03 }, 'r'); } return; }
    if (!this.shOn) { this.shOn = true; this.shEmpty = w.clip === 0; this.sh1 = p.reloadEnd; }
    let f = clamp(1 - (p.reloadEnd - t) / d.reload, 0, 1); if (this.sh1 === p.reloadEnd) f = Math.max(f, 0.42);   // 第一發:先伸手到腰間拿彈
    const load = HP([-0.012, -0.052, PZ + 0.03], [0.25, 1, 0.1], [0.35, 0.1, -0.93], 'pinch'), low = hpOff(load, [-0.07, -0.17, 0.07], 'pinch'), push = hpOff(load, [0, 0.014, -0.035], 'pinch');
    let a = low, b = load, u = 0; if (f < 0.42) { a = push; b = low; u = _E.s(f / 0.42); } else if (f < 0.78) u = _E.o((f - 0.42) / 0.36); else { a = load; b = push; u = _E.i((f - 0.78) / 0.22); }
    _tA.p.copy(a.p).lerp(b.p, u); _tA.q.copy(a.q); const kk = Math.min(1, k * 1.1); this.L.p.lerp(_tA.p, kk); this.L.q.slerp(_tA.q, kk); for (let j = 0; j < 17; j++) this.L.c[j] += (CURL.pinch[j] - this.L.c[j]) * kk;
    this.shellO.visible = f > 0.3 && f < 0.97; this.shellO.position.set(0.004, 0.034, -0.052); gp[1] += (f > 0.9 ? (f - 0.9) * 0.10 : f < 0.15 ? (0.15 - f) * 0.07 : 0) * k;
  },
};
function hpOff(H, d, curl) { return { p: H.p.clone().add(new V3(d[0], d[1], d[2])), q: H.q.clone(), c: curl ? CURL[curl] : H.c }; }

// ======================================================================
//  武士刀 / 消防斧:以「握點 + 刀身方向 (偏航, 仰角) + 刀刃朝向」描述軌跡
//  yaw 正 = 左、pitch 正 = 上;edge 180 = 刃朝下、90 = 朝左、270 = 朝右 (度)
//  [時間, 握點 xyz, yaw, pitch, edge, 雙手間距(斧)];蓄勢 → 腰轉帶動加速 → 過中線最快 → 順勢收住 → 回架勢
// ======================================================================
const MEL = {
  katana: {
    idle: [0.150, -0.205, -0.40, 24, 50, 186, 1], hit: [0.2, 0.32], L: 0.1,
    A: [[0.095, 0.225, -0.075, -0.36, -44, 54, 118, 1], [0.135, 0.235, -0.065, -0.35, -52, 52, 108, 1], [0.20, 0.050, -0.135, -0.47, -4, 13, 98, 1], [0.255, -0.120, -0.190, -0.46, 52, -8, 94, 1], [0.32, -0.160, -0.205, -0.45, 68, -11, 96, 1], [0.41, -0.155, -0.205, -0.45, 70, -9, 104, 1], [0.54, 0.0, -0.215, -0.41, 50, 24, 150, 1]],
    B: [[0.095, -0.165, -0.130, -0.40, 62, 24, 250, 1], [0.135, -0.175, -0.125, -0.40, 70, 22, 262, 1], [0.20, -0.010, -0.150, -0.47, 4, 3, 270, 1], [0.255, 0.160, -0.155, -0.45, -48, 5, 272, 1], [0.32, 0.205, -0.155, -0.42, -64, 8, 268, 1], [0.41, 0.205, -0.160, -0.42, -66, 11, 256, 1], [0.54, 0.190, -0.19, -0.40, -28, 40, 206, 1]],
    V: [[0.17, 0.035, 0.205, -0.32, 4, 100, 182, 1], [0.255, 0.030, 0.245, -0.31, 3, 112, 180, 1], [0.32, 0.015, -0.060, -0.50, 1, 26, 180, 1], [0.365, 0.0, -0.195, -0.50, 0, -2, 180, 1], [0.42, 0.0, -0.205, -0.48, 0, -5, 180, 1], [0.58, 0.005, -0.205, -0.47, 2, -3, 180, 1], [0.76, 0.09, -0.215, -0.43, 14, 26, 183, 1]], end: [0.70, 0.98],
  },
  axe: {
    idle: [0.105, -0.235, -0.40, 26, 44, 176, 1], hit: [0.3, 0.46], L: 0.17,
    A: [[0.17, 0.215, -0.080, -0.38, -44, 48, 116, 1], [0.225, 0.230, -0.070, -0.37, -52, 46, 106, 0.85], [0.30, 0.040, -0.150, -0.46, -3, 9, 96, 0.3], [0.365, -0.110, -0.200, -0.46, 46, -9, 92, 0.1], [0.44, -0.140, -0.210, -0.45, 60, -13, 94, 0.1], [0.55, -0.135, -0.215, -0.45, 60, -10, 104, 0.3], [0.68, 0.0, -0.235, -0.41, 48, 20, 148, 0.8]],
    B: [[0.17, -0.155, -0.120, -0.41, 56, 28, 250, 1], [0.225, -0.170, -0.115, -0.40, 63, 27, 262, 0.85], [0.30, -0.010, -0.160, -0.46, 4, 3, 270, 0.3], [0.365, 0.140, -0.175, -0.45, -44, 0, 272, 0.1], [0.44, 0.180, -0.175, -0.43, -58, 2, 268, 0.1], [0.55, 0.175, -0.185, -0.43, -58, 6, 254, 0.3], [0.68, 0.16, -0.215, -0.40, -22, 34, 204, 0.8]],
    V: [[0.26, 0.050, 0.205, -0.33, 6, 98, 184, 1], [0.38, 0.045, 0.265, -0.31, 5, 110, 181, 0.8], [0.46, 0.015, -0.080, -0.50, 1, 22, 180, 0.2], [0.505, 0.0, -0.220, -0.48, 0, -10, 180, 0.05], [0.56, 0.0, -0.230, -0.46, 0, -15, 180, 0.05], [0.76, 0.005, -0.225, -0.46, 2, -11, 180, 0.2], [0.94, 0.075, -0.24, -0.42, 14, 22, 180, 0.8]], end: [0.86, 1.16],
  },
};
const _mel = [0, 0, 0, 0, 0, 0, 0], _bD = new V3(), _bE = new V3(), _bX = new V3(), _bL = new V3(), _bU = new V3(), _bM = new THREE.Matrix4(), _bR = new THREE.Matrix4(), _bq = new THREE.Quaternion();
const melIdle = k => MEL[k].idle;
function melKeys(kind, k) { const M = MEL[kind], T = k.stab ? M.V : k.dir > 0 ? M.A : M.B; if (k.keys) return k.keys; return k.keys = [[0].concat(k.from || M.idle)].concat(T, [[M.end[k.stab ? 1 : 0]].concat(M.idle)]); }
// 由姿勢算出刀的旋轉。刀的模型:刀身 -z;武士刀刃在 +y、斧刃在 -x
function melQuat(kind, P, out) {
  const y = P[3] * D2R, p = P[4] * D2R, e = P[5] * D2R, cp = Math.cos(p); _bD.set(-Math.sin(y) * cp, Math.sin(p), -Math.cos(y) * cp); _bL.set(-Math.cos(y), 0, Math.sin(y)); _bU.set(Math.sin(y) * Math.sin(p), cp, Math.cos(y) * Math.sin(p));
  _bE.copy(_bU).multiplyScalar(Math.cos(e)).addScaledVector(_bL, Math.sin(e)); _bD.negate();   // +z = 刀身反向
  if (kind === 'katana') { _bX.crossVectors(_bE, _bD); _bM.makeBasis(_bX, _bE, _bD); } else { _bE.negate(); _bX.crossVectors(_bD, _bE); _bM.makeBasis(_bE, _bX, _bD); }
  return out.setFromRotationMatrix(_bM);
}
const MELH = {   // 雙手握柄:[沿柄位置, 掌向, 指向]
  katana: { r: 0.018, R: [-0.045, [1, 0.1, 0], [0.05, 1, 0]], L: [0.085, [-1, 0.1, 0], [-0.05, 1, 0]] },
  axe: { r: 0.018, R: [0, [0, 1, 0], [-1, 0.05, 0]], L: [0.115, [0, -1, 0], [-1, -0.05, 0]] },
};
Object.assign(VMH, {
  mel: MEL.katana.idle.slice(), mv: 0,
  melee(dt) {   // 回傳後 VM.root 已就定位
    const C = this.cur, id = C.id, M = MEL[id], k = VM.kn, t = game.time, V = this.view; let P;
    if (k) { P = pchip(melKeys(id, k), k.t, _mel); if (k.t >= M.end[k.stab ? 1 : 0]) VM.kn = null; } else { P = _mel; for (let j = 0; j < 7; j++) P[j] = this.mel[j] + (M.idle[j] - this.mel[j]) * (1 - Math.exp(-dt * 12)); }
    const spin = dt > 0 ? clamp((P[3] - this.mel[3]) / dt / 1500, -1, 1) : 0, drop = dt > 0 ? clamp((P[4] - this.mel[4]) / dt / 1500, -1, 1) : 0;
    for (let j = 0; j < 7; j++) this.mel[j] = P[j];
    if (dt > 0) { V.vr += spin * dt * 9; V.vp += drop * dt * 7; }   // 揮砍時鏡頭跟著身體微微傾斜
    const G = VM.root, R = G.rotation, idle = k ? 0 : 1; G.position.x += P[0]; G.position.y += P[1]; G.position.z += P[2];
    if (k && k.jar > 0) { k.jar -= dt; const s = Math.sin(k.jar * 95) * k.jar * 0.16; G.position.y += s; G.position.x += s * 0.6; }
    _bq.setFromEuler(R); melQuat(id, P, G.quaternion); G.quaternion.premultiply(_bq);
    const H = MELH[id], a = P[6], rz = id === 'axe' ? -0.24 * a - 0.02 * (1 - a) + 0.03 : H.R[0];   // 斧:蓄勢時右手靠近斧頭,揮出時順著柄滑下來
    for (const [h, q] of [[this.R, H.R], [this.L, H.L]]) { const z = h === this.R ? rz : q[0]; handQ(q[1], q[2], h.q); h.p.set(-q[1][0] * H.r, -q[1][1] * H.r, z + 0.0); for (let j = 0; j < 17; j++) h.c[j] = CURL.fist[j]; h.pose(h); }
  },
});

// ---------- 第三人稱:別人看到的換彈與揮砍 ----------
const _tp = [0, 0, 0, 0, 0, 0, 0], _tpH = new V3(), _tpK = new V3(), _tpS = { 1: new V3(0.205, 0, 0), '-1': new V3(-0.205, 0, 0) };
function tpPlace(u, side, p) { solveArm(u.armM['u' + side], u.armM['f' + side], _tpS[side], p, side); }
function tpHandling(a, u, w) {
  if (!w || a.zkind || a.isHostage || !u.guns.length || u.gold) return; const d = w.def, t = game.time;
  if (d.melee && MEL[d.id]) {
    const M = MEL[d.id], kt = t - (a.knifeAt || -9), st = !!a.knifeStab, end = M.end[st ? 1 : 0]; let P = M.idle;
    if (kt < end) { if (a._mkT !== a.knifeAt) { a._mkT = a.knifeAt; a._mk = melKeys(d.id, { stab: st, dir: a.knifeDir || 1 }); } P = pchip(a._mk, kt, _tp); const s = Math.sin(P[3] * D2R); u.spine.rotation.y += s * 0.42; u.head.rotation.y -= s * 0.3; u.arms.rotation.y += s * 0.25; if (st) u.spine.rotation.x -= clamp((40 - P[4]) / 80, -0.5, 1) * 0.22; }
    const g = u.guns[0]; g.position.set(P[0] * 0.8, Math.min(P[1], 0.09) + 0.05, P[2] * 0.95 - 0.02); melQuat(d.id, P, g.quaternion); const zR = d.id === 'axe' ? -0.2 * P[6] : -0.04, zL = d.id === 'axe' ? 0.12 : 0.09;
    for (const [s, z] of [[1, zR], [-1, zL]]) { _tpH.set(0, 0, z + 0.0).applyQuaternion(g.quaternion).add(g.position); _tpK.copy(_tpS[s]).sub(_tpH).setLength(0.055); tpPlace(u, s, _tpH.add(_tpK)); } u.tpM = 1; return;
  }
  if (a.reloading) {
    if (!a._rl) { a._rl = 1; a._rlT = t; } const sh = !!d.shell, el = t - a._rlT, dur = d.reload || 2, f = sh ? (el / dur) % 1 : Math.min(1, el / dur), G = u.gripP, L0 = u.lhP; if (!G || !L0) return;
    const e = Math.min(1, el / 0.18, sh ? 1 : Math.max(0, (dur - el) / 0.2)); u.arms.rotation.x += (-0.10 - a.pitch * 0.5) * e; u.head.rotation.x -= 0.30 * e; u.spine.rotation.y += 0.10 * e;
    const pi = d.type === 'pistol', mz = pi ? 0.03 : -0.12, K = sh ? [[0, 0.02, -0.07, -0.08], [0.45, -0.16, -0.30, 0.22], [1, 0.02, -0.07, -0.08]] : [[0.10, -0.01, -0.13, mz], [0.17, -0.01, -0.14, mz], [0.33, -0.20, -0.36, 0.24], [0.38, -0.20, -0.36, 0.24], [0.50, -0.01, -0.20, mz], [0.56, -0.01, -0.12, mz], [0.62, -0.01, -0.13, mz], [0.70, -0.03, 0.06, -0.10], [0.77, -0.03, 0.06, 0.0], [0.80, -0.04, 0.06, -0.02]];
    const v = pchip(K, f, [0, 0, 0]); _tpH.set(v[0], v[1], v[2]); if (u.bl) _tpH.applyAxisAngle(_aY, u.bl); _tpH.add(G); const mix = sh ? e : Math.min(1, f / 0.10) * (1 - sst(0.82, 0.97, f)); _tpH.lerpVectors(L0, _tpH, mix); tpPlace(u, -1, _tpH); u.tpM = 1;
    if (!sh) { const j = Math.exp(-Math.abs(f - 0.56) * 60) * 0.08; u.arms.rotation.x += j; } else u.arms.rotation.x += Math.exp(-f * 14) * 0.05;
  } else { a._rl = 0; if (u.tpM) { u.tpM = 0; if (u.lhP) tpPlace(u, -1, u.lhP); } }
}
