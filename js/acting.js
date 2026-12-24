'use strict';
// ======================================================================
//  演技:倖存者的表情 (眨眼、轉眼珠、皺眉、喊叫)、抵肩架槍、投擲手榴彈、
//  自己包紮的動作 (第一人稱與旁觀者都看得到),以及誤傷隊友時的喊話
// ======================================================================
const ACT_BL = 0.44;                                    // 抵肩時上半身側轉的角度 (左肩在前)
const _aY = new V3(0, 1, 0), _aq = new THREE.Quaternion(), _aq2 = new THREE.Quaternion(), _aA = new V3(), _aB = new V3(), _aC = new V3(), _aD = new V3(), _aE = new V3(), _aZ = new V3(0, 0, -1);

// ---------- 臉:替倖存者的頭多算四組變形,眼皮是另外一片會轉動的弧面 ----------
//  變形:0 張嘴 1 齜牙 (原本就有) 2 眼珠左右 3 眼珠上下 4 皺眉 5 嘴角
const EYE_R = 0.0153, EYE_Z = -0.094, eyeY = n => n === 's1' ? 0.1005 : 0.1425;
function actMorphs(n, D) {
  if (D.acted || !/^([st]\d|(us|de)44[bc]?|h0)$/.test(n)) return; D.acted = true;
  const g = D.head, P = g.attributes.position.array, I = g.index.array, N = P.length / 3, cy = eyeY(n), cz = EYE_Z;
  const gx = new Float32Array(N * 3), gy = gx.slice(), brow = gx.slice(), smile = gx.slice(), ga = (d, s) => Math.exp(-d * d / (2 * s * s));
  // 眼球是獨立的一塊:整塊頂點都落在同一個球面上
  const par = Int32Array.from({ length: N }, (_, i) => i), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, seen = new Map();
  for (let i = 0; i < N; i++) { const k = Math.round(P[i * 3] * 2e4) + ',' + Math.round(P[i * 3 + 1] * 2e4) + ',' + Math.round(P[i * 3 + 2] * 2e4); if (seen.has(k)) par[find(i)] = find(seen.get(k)); else seen.set(k, i); }
  for (let i = 0; i < I.length; i += 3) { par[find(I[i])] = find(I[i + 1]); par[find(I[i + 1])] = find(I[i + 2]); }
  const bad = new Set(), rr = i => Math.hypot(Math.abs(P[i * 3]) - 0.035, P[i * 3 + 1] - cy, P[i * 3 + 2] - cz); for (let i = 0; i < N; i++) if (Math.abs(rr(i) - EYE_R) > 0.0007) bad.add(find(i));
  for (let i = 0; i < N; i++) if (!bad.has(find(i))) { const o = i * 3, x = P[o] - Math.sign(P[o]) * 0.035, y = P[o + 1] - cy, z = P[o + 2] - cz; gx[o] = -z * 0.32; gx[o + 2] = x * 0.32; gy[o + 1] = -z * 0.26; gy[o + 2] = y * 0.26; }
  for (let i = 0; i < N; i++) {
    const o = i * 3, x = P[o], y = P[o + 1] - cy, z = P[o + 2], ax = Math.abs(x), s = Math.sign(x) || 1; if (z > -0.05) continue;
    if (y > 0.008 && y < 0.05) { const w = ga(ax - 0.017, 0.012) * ga(y - 0.022, 0.009); brow[o] -= s * 0.0036 * w; brow[o + 1] -= 0.0062 * w; brow[o + 2] -= 0.0016 * w; const q = ga(ax - 0.046, 0.011) * ga(y - 0.024, 0.009); brow[o + 1] += 0.0022 * q; }
    const m = ga(ax - 0.026, 0.0095) * ga(y + 0.068, 0.0095); smile[o] += s * 0.0042 * m; smile[o + 1] += 0.0048 * m; smile[o + 2] += 0.002 * m;
    const ck = ga(ax - 0.04, 0.012) * ga(y + 0.036, 0.012); smile[o + 1] += 0.0022 * ck; smile[o + 2] -= 0.0012 * ck;
  }
  const M = g.morphAttributes.position; for (const a of [gx, gy, brow, smile]) M.push(new THREE.BufferAttribute(a, 3));
}
// 眼皮:兩片繞著眼球轉的弧面,下緣有一道睫毛;顏色取自上眼皮的貼圖
const LID = {};
function actLids(n, D, face) {
  if (n === 's2' || n === 't2') return null;             // 戴防毒面具、雪鏡,看不到
  if (!LID[n]) {
    const P = D.head.attributes.position.array, U = D.head.attributes.uv.array, cy = eyeY(n), im = D.map.image, c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d', { willReadFrequently: true }), C = [0, 0, 0]; let k = 0;
    for (let i = 0; i < P.length / 3 && k < 40; i++) { const dx = Math.abs(Math.abs(P[i * 3]) - 0.035), dy = P[i * 3 + 1] - cy, dz = P[i * 3 + 2] - EYE_Z; if (dx > 0.012 || dy < 0.011 || dy > 0.019 || dz > -0.012) continue; const v = D.map.flipY ? 1 - U[i * 2 + 1] : U[i * 2 + 1]; x.drawImage(im, U[i * 2] * im.width, v * im.height, 1, 1, 0, 0, 1, 1); const q = x.getImageData(0, 0, 1, 1).data; for (let j = 0; j < 3; j++) C[j] += q[j]; k++; }
    const col = k ? new THREE.Color(C[0] / k / 255, C[1] / k / 255, C[2] / k / 255).convertSRGBToLinear().multiplyScalar(0.8) : new THREE.Color(0.5, 0.32, 0.24), pos = [], cl = [], ix = [], R = EYE_R + 0.0005, NU = 14, TH = [0, 0.05, 0.09, 0.3, 0.6, 0.9, 1.2, 1.5];
    for (const s of [-1, 1]) { const o = pos.length / 3; TH.forEach((t, j) => { for (let i = 0; i <= NU; i++) { const f = (i / NU - 0.5) * 2.7, r = j === 0 ? R + 0.0005 : R; pos.push(s * 0.035 + r * Math.sin(f), r * Math.cos(f) * Math.sin(t), -r * Math.cos(f) * Math.cos(t)); const m = j < 2 ? 0.12 : 1; cl.push(col.r * m, col.g * m, col.b * m); if (j && i) { const a = o + (j - 1) * (NU + 1) + i - 1, b = a + NU + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } } }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(ix); g.computeVertexNormals();
    LID[n] = { g, m: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, envMapIntensity: 0.5 }) };
  }
  const m = new THREE.Mesh(LID[n].g, LID[n].m); m.position.set(0, eyeY(n), EYE_Z); m.rotation.x = 0.4; face.add(m); return m;
}
function actSet(u, V, blink) {
  const M = u.sface.morphTargetInfluences; M[0] = V[0]; M[1] = V[1]; for (let i = 2; i < 6; i++) M[i] = V[i + 1];
  if (u.lid) u.lid.rotation.x = 0.52 - (u.lid.position.y > 0.12 ? 1.24 : 1.06) * Math.max(V[2], blink);
}
function actFace(a, u, dt) {
  const f = u.sface, M = f && f.morphTargetInfluences; if (!M || M.length < 6) return;
  const t = game.time, F = u.af || (u.af = { bl: t + rand(0.5, 4), gz: 0, gx: 0, gy: 0, tx: 0, ty: 0, v: [0, 0, 0.2, 0, 0, 0, 0], sd: Math.random() * 9 }), V = F.v;
  if (!a.alive) { V[2] += (0.75 - V[2]) * Math.min(1, dt * 3); V[0] += (0.35 - V[0]) * Math.min(1, dt * 3); for (const i of [1, 3, 4, 5, 6]) V[i] *= 0.9; actSet(u, V, 0); return; }
  // 眼神:每隔一兩秒換一個注視點;有目標就盯著看
  if (t > F.gz) { const c = a.target || t - (a.animShot || -9) < 1.5; F.gz = t + (c ? rand(0.4, 1.1) : rand(0.6, 2.6)); F.tx = c ? rand(-0.2, 0.2) : rand(-1, 1); F.ty = c ? rand(-0.1, 0.1) : rand(-0.45, 0.4); if (Math.abs(F.tx - F.gx) > 0.9) F.bl = Math.min(F.bl, t); }
  const q = Math.min(1, dt * 22); F.gx += (F.tx - F.gx) * q; F.gy += (F.ty - F.gy) * q;
  if (t > F.bl + 0.16) F.bl = t + (Math.random() < 0.15 ? 0.12 : rand(1.8, 5));
  const bk = t >= F.bl ? Math.sin(clamp((t - F.bl) / 0.16, 0, 1) * Math.PI) : 0;
  const shot = t - (a.animShot || -9), hurt = t - (a.hitAt || -9), low = a.hp < 35 || a.downed || a.zmPin, busy = a.zHeal || a.zAct || a.reloading;
  const fire = shot < 0.5 ? 1 : shot < 3 ? 0.55 : a.target ? 0.45 : 0, pain = hurt < 0.7 ? 1 - hurt / 0.7 : a.zmPin ? 0.9 : low ? 0.4 : 0, say = t < (a.sayT || 0) ? 1 : 0;
  const talk = say * (0.3 + 0.5 * Math.abs(Math.sin(t * 13 + F.sd)) * (0.6 + 0.4 * Math.sin(t * 7.3)));
  const G = [Math.max(talk, 0.32 * pain + 0.05 * (0.5 + 0.5 * Math.sin(t * 1.7 + F.sd)) + (a.vel && Math.hypot(a.vel.x, a.vel.z) > 4 ? 0.1 : 0)), clamp(0.6 * pain + 0.12 * fire, 0, 0.7), clamp(0.2 + 0.2 * fire + 0.35 * pain + (busy ? 0.18 : 0), 0, 0.75), F.gx, busy ? -0.75 : F.gy, clamp(0.2 + 0.7 * fire + 0.9 * pain + 0.5 * say + (busy ? 0.25 : 0) + 0.12 * Math.sin(t * 0.6 + F.sd), -0.4, 1.2), clamp(0.25 * Math.sin(t * 0.37 + F.sd * 2) + 0.1 - 0.5 * fire - 0.8 * pain, -0.9, 0.5)];
  const k = Math.min(1, dt * 9); for (let i = 0; i < 7; i++) V[i] += (G[i] - V[i]) * (i === 3 || i === 4 ? q : i === 0 && say ? Math.min(1, dt * 25) : k);
  actSet(u, V, bk);
  if (!a.zmPin && fire < 0.5 && !busy) { u.head.rotation.y -= F.gx * 0.1; u.head.rotation.x += F.gy * 0.06; }   // 頭跟著眼神微微轉
}

// ---------- 第三人稱:握法 (models.js setActorGun 呼叫) ----------
//  回傳 [握把, 左手, 側轉角];座標在手臂骨架裡,已經把側轉算進去
function actGrip(d, type, T) {
  if (d.type === 'rpg' || T.rpg) return null;
  const Y = p => p.applyAxisAngle(_aY, ACT_BL);
  // 槍托頂在右肩窩,握把離托底約 0.28 m;左手扶在護木下 (太遠就往回扶)
  const smg = type === 'smg', g = new V3(0.108, -0.045, smg ? -0.235 : -0.262), l = g.clone().add(new V3(T.lh[0], T.lh[1] - 0.022, Math.max(T.lh[2], -0.235)));
  return [Y(g), Y(l), ACT_BL];
}
const actGripQ = new THREE.Quaternion();
// 每格最後呼叫 (animateModel)
function actPose(a, u, dt) {
  if (u.gold) return; actFace(a, u, dt);
  if (!a.alive || a.isHostage) return;
  const t = game.time, w = curW(a), d = w && w.def, bl = u.bl || 0, idle = 1 - Math.min(1, Math.hypot(a.vel.x, a.vel.z) / 1.6);
  const heal = a.zHeal && !a.downed;
  if (bl && !heal) {
    // 沒有在打的時候槍口放低一點;一開火就抬起來
    const hot = a.reloading || t - (a.animShot || -9) < 2.2 || a.target || a === player ? 0 : 1; u.rdy = (u.rdy || 0) + (hot - (u.rdy || 0)) * Math.min(1, dt * (hot ? 3 : 14));
    const e = u.arms.rotation; e.x -= 0.2 * u.rdy;
    _aq.setFromEuler(e); _aq2.setFromAxisAngle(_aY, bl); u.arms.quaternion.copy(_aq2).multiply(_aq).multiply(_aq2.invert());   // 俯仰以槍的方向為準
    u.spine.rotation.y -= bl; u.head.rotation.y += bl * 0.94; u.head.rotation.z -= 0.07 * (1 - u.rdy); u.head.rotation.x -= 0.07 * (1 - u.rdy);   // 臉貼近槍托
    if (idle > 0 && a.onGround && !a.crouch && !a.downed) { u.hips.rotation.y -= bl * 0.5 * idle; u.legs.L.thigh.rotation.x += 0.17 * idle; u.legs.L.knee.rotation.x -= 0.15 * idle; u.legs.R.thigh.rotation.x -= 0.05 * idle; u.legs.R.knee.rotation.x -= 0.13 * idle; }
  }
  if (d && d.type === 'grenade' && !heal && u.guns.length) {
    // 平時右手握在胸前、左手扣著拉環;蓄力往後拉;出手由上往前甩
    const g = u.guns[0], th = t - (a.animShot || -9), ch = a.nadeCh ? sst(0, 0.35, t - a.nadeCh) : 0; let H = _aA.set(0.11, -0.13, -0.3), L = _aB.set(0.02, -0.13, -0.31);
    if (ch) { H.lerp(_aC.set(0.42, 0.1, -0.06), ch); L.lerp(_aC.set(-0.12, 0.02, -0.5), ch); u.spine.rotation.y -= 0.35 * ch; u.head.rotation.y += 0.33 * ch; }
    if (th < 0.4) { const k = th < 0.12 ? sst(0, 0.12, th) : 1; H.set(0.36, 0.18, -0.06).lerp(_aC.set(0.05, -0.02, -0.52), k); if (th > 0.2) H.lerp(_aC.set(-0.02, -0.28, -0.36), sst(0.2, 0.4, th)); L.set(-0.24, -0.26, -0.2); u.spine.rotation.y += 0.3 * Math.sin(Math.min(1, th / 0.3) * Math.PI); u.spine.rotation.x -= 0.14 * Math.sin(Math.min(1, th / 0.4) * Math.PI); }
    g.visible = th > 0.4 || th < 0.08; g.position.copy(H).add(_aC.set(-0.01, 0.045, -0.03)); tpPlace(u, 1, H); tpPlace(u, -1, L); u.tpN = 1;
  }
  actBandageTP(a, u, heal, t);
}
// 旁觀者看到的包紮:左前臂橫在胸前,右手拿繃帶一圈一圈繞
function actBandageTP(a, u, heal, t) {
  let B = u.bandG;
  if (!heal) { if (B && B.visible) { B.visible = false; for (const g of u.guns) g.visible = true; u.gunKey = null; } return; }
  if (!B) {
    const M = actMats(); B = u.bandG = new THREE.Group(); u.arms.add(B);
    B.userData = { wrap: new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.053, 1, 14, 6), M.band), roll: new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.07, 14), M.band), tail: new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.003, 1), M.band) };
    B.add(B.userData.wrap, B.userData.roll, B.userData.tail);
  }
  B.visible = true; for (const g of u.guns) g.visible = false; u.flash.visible = false;
  const X = B.userData, f = clamp((t - a.zHeal) / ZM_HEAL_T, 0, 1), on = a.zHealOn, ph = t * 7.2, L = _aA, R = _aB;
  u.arms.rotation.set(on ? -0.12 : 0, 0, 0); u.spine.rotation.x -= on ? 0.28 : 0.1; u.head.rotation.x = on ? -0.25 : -0.42; u.head.rotation.y = on ? 0 : 0.12;
  if (on) {   // 幫隊友:兩手在前面繞
    L.set(-0.08, -0.12, -0.46); R.set(0.05 + Math.cos(ph) * 0.07, -0.12 + Math.sin(ph) * 0.07, -0.46); tpPlace(u, -1, L); tpPlace(u, 1, R);
    X.wrap.visible = false; X.roll.position.copy(R).add(_aC.set(0, 0.02, -0.05)); X.roll.rotation.set(0, 0, Math.PI / 2); _aD.set(0, -0.12, -0.55);
  } else {
    L.set(0.1, -0.2, -0.33); tpPlace(u, -1, L); const E = u.armM['f-1'].position; _aC.copy(E).lerp(L, 0.86 - 0.34 * f);   // 目前纏到的位置
    _aE.subVectors(L, E).normalize(); _aD.set(0, 1, 0).addScaledVector(_aE, -_aE.y).normalize(); const S = _aZ.clone().cross(_aE).cross(_aE).normalize();
    const c = Math.cos(ph), s = Math.sin(ph); R.copy(_aC).addScaledVector(_aD, s * 0.1).addScaledVector(S, c * 0.1); R.z -= 0.01; tpPlace(u, 1, R);
    const len = 0.03 + 0.12 * f; X.wrap.visible = f > 0.05; X.wrap.scale.set(1, len, 1); X.wrap.position.copy(E).lerp(L, 0.86 - 0.17 * f); X.wrap.quaternion.setFromUnitVectors(_aY, _aE);
    X.roll.position.copy(R).addScaledVector(_aE, 0.02); X.roll.quaternion.copy(X.wrap.quaternion); _aD.copy(_aC);
  }
  { const T = X.tail, P = X.roll.position; T.position.copy(P).lerp(_aD, 0.5); T.scale.z = Math.max(0.02, P.distanceTo(_aD)); _aC.subVectors(_aD, P).normalize(); T.quaternion.setFromUnitVectors(_aE.set(0, 0, 1), _aC); }
}
const actMats = () => actMats.M || (actMats.M = { band: std({ map: rfPaint('actBand', 128, 128, c => { c.fillStyle = '#e9e4d6'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#c9c2ae'; c.lineWidth = 1; for (let i = 0; i < 128; i += 5) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 128); c.moveTo(0, i); c.lineTo(128, i); c.stroke(); } c.fillStyle = '#b8b09a'; for (let i = 0; i < 128; i += 32) c.fillRect(0, i, 128, 2); }).map, roughness: 0.95 }), core: std({ color: 0xb59a6a, roughness: 0.9 }) });

// ---------- 第一人稱包紮 ----------
const ActVM = {
  g: null, k: 0,
  build() {
    this.key = player.team + player.skin; if (this.g) vmScene.remove(this.g); this.nm = null; this.nid = null;   // 換了外觀就重建雙手,手榴彈也要重新掛上,不然手會是空的
    this.g = new THREE.Group(); this.g.scale.setScalar(0.75); vmScene.add(this.g); this.L = new VMHand(-1, player.team, player.skin); this.R = new VMHand(1, player.team, player.skin);
    for (const h of [this.L, this.R]) this.g.add(h.g, h.arm);
    const M = actMats(); this.wraps = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05 + i * 0.0012, 0.0512 + i * 0.0012, 0.05, 20, 1, true), M.band); m.material.side = THREE.DoubleSide; this.g.add(m); this.wraps.push(m); }
    this.roll = new THREE.Group(); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.055, 18), M.band), q = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.0565, 10), M.core); this.roll.add(r, q); this.g.add(this.roll);
    this.tail = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.0016, 1), M.band); this.g.add(this.tail);
  },
  parts(heal) { for (const m of this.wraps) m.visible = false; this.roll.visible = this.tail.visible = false; if (this.nm) this.nm.visible = !heal; },
  // 手榴彈:右手握住、左手拉插銷、後拉蓄力、往前甩出
  nade(dt, p) {
    const t = game.time, id = VM.curId, ch = p.nadeCh ? t - p.nadeCh : -1, th = t - (p.animShot || -9), S = this.ns || (this.ns = { R: new V3(0.16, -0.5, -0.36), L: new V3(-0.2, -0.5, -0.3), rp: 0 });
    if (this.nid !== id) { if (this.nm) this.g.remove(this.nm); this.nm = GUN_T[id].clone(); this.g.add(this.nm); this.nid = id; }
    VM.root.visible = false; this.g.visible = true; const dr = 1 - VM.drawT, bob = Math.min(1, (VM.pace || 0) / 6) * 0.012;
    this.g.position.set(VM.swayX + Math.cos(VM.bob) * bob, VM.swayY + Math.sin(t * 1.6) * 0.002 - (0.5 - 0.5 * Math.cos(VM.bob * 2)) * bob - dr * 0.25, 0);
    const R = _aA.set(0.17, -0.19, -0.42), L = _aB.set(-0.22, -0.46, -0.28); let rp = 0, k = 13, curl = 'mag';
    if (ch >= 0) { const pull = sst(0.1, 0.24, ch), back = sst(0.2, 0.6, ch); if (ch < 0.34) L.set(0.075 - 0.2 * pull, -0.135 - 0.05 * pull, -0.47); R.lerp(_aD.set(0.27 + Math.sin(t * 21) * 0.001, -0.04, -0.3), back); rp = 0.55 * back; k = 20; }
    if (th < 0.45) { k = 26; if (th < 0.15) { R.set(0.06, 0.0, -0.62); rp = -0.9; } else { R.set(-0.04, -0.42, -0.5); rp = -1.3; } if (th > 0.05) curl = 'open'; }
    const q = 1 - Math.exp(-dt * k); S.R.lerp(R, q); S.L.lerp(L, 1 - Math.exp(-dt * 22)); S.rp += (rp - S.rp) * q;
    const c = Math.cos(S.rp), s = Math.sin(S.rp);
    this.hand(this.R, S.R, [-0.94, 0.12 * c, -0.3], [-0.24, 0.55 * c + 0.8 * s, 0.55 * s - 0.8 * c], curl); this.arm(this.R, S.R, _aD.set(0.36, -0.5, -0.02));
    this.hand(this.L, S.L, [0.55, -0.5, -0.4], [0.8, 0.35, -0.35], 'pinch'); this.arm(this.L, S.L, _aD.set(-0.36, -0.56, -0.05));
    const h = this.R; this.nm.visible = th > 0.42 || th < 0.09; this.nm.quaternion.copy(h.q); this.nm.rotateX(-1.35); this.nm.rotateZ(Math.PI / 2 * 0); this.nm.position.set(-0.004, 0.036, -0.052).applyQuaternion(h.q).add(h.p);
  },
  arm(h, W, E) { h.arm.position.copy(W); _aC.subVectors(E, W); const L = _aC.length(); h.arm.quaternion.setFromUnitVectors(_vmZ, _aC.multiplyScalar(1 / L)); h.arm.scale.set(1, 1, L); },
  hand(h, W, palm, fing, curl) { handQ(palm, fing, h.q); h.p.copy(W).sub(_aC.set(0, -0.015, 0.058).applyQuaternion(h.q)); for (let j = 0; j < 17; j++) h.c[j] = CURL[curl][j]; h.pose(h); },
  tick(dt) {
    const p = player, on = !!(p && p.alive && p.zHeal && !p.downed && game.mode === 'zm'); this.k += ((on ? 1 : 0) - this.k) * Math.min(1, dt * (on ? 9 : 14)); if (!on && this.k < 0.03) this.k = 0;
    const u = VM.cur && VM.cur.userData, nade = !on && !this.k && p && p.alive && u && !u.gold && WEAPONS[VM.curId].type === 'grenade';
    if (!on && !this.k && !nade) { if (this.was) { VM.root.visible = true; if (this.was === 1) VM.drawT = 0; this.was = 0; } if (this.g) this.g.visible = false; return; }
    if (!this.g || this.key !== p.team + p.skin) this.build();
    if (nade) { if (this.was === 1) VM.drawT = 0; this.was = 2; this.parts(false); this.nade(dt, p); return; }
    if (this.was !== 1) { this.was = 1; this.parts(true); }
    VM.root.visible = false; this.g.visible = true;
    const t = game.time, f = on ? (this.f = clamp((t - p.zHeal) / ZM_HEAL_T, 0, 1)) : this.f || 0, other = on ? (this.o = !!p.zHealOn) : this.o, low = (1 - this.k) * 0.4, ph = f * ZM_HEAL_T * 7.2, c = Math.cos(ph), s = Math.sin(ph), sw = Math.sin(t * 2.1) * 0.004;
    this.g.position.set(0, -low, 0); const W = new V3(0.12, -0.075 + sw, -0.52), E = new V3(-0.34, -0.3, -0.38), RW = new V3(), C = new V3();
    if (other) { W.set(-0.13, -0.17 + sw, -0.55); E.set(-0.34, -0.5, -0.15); }
    const A = W.clone().sub(E).normalize(), U = new V3(0, 1, 0).addScaledVector(A, -A.y).normalize(), N = A.clone().cross(U).normalize(); if (N.z < 0) N.negate();   // U 上、N 朝自己
    if (other) this.hand(this.L, W, [0.7, 0.3, -0.5], [0.45, 0.35, -0.8], 'pinch'); else this.hand(this.L, W, [0.1, 0.55, 0.8], [A.x, A.y + 0.12, A.z], f > 0.85 ? 'open' : 'fist');
    this.arm(this.L, W, E);
    // 右手繞著前臂轉;最後拉緊、按住
    const end = sst(0.86, 0.94, f), rad = 0.115 * (1 - end * 0.35); if (other) C.set(0.02, -0.12, -0.62); else C.copy(W).lerp(E, 0.15 + 0.29 * Math.min(f / 0.86, 1));
    const ro = C.clone().addScaledVector(U, s * rad * (1 - end) + rad * 0.62 * end).addScaledVector(N, c * rad * (1 - end) + rad * 0.5 * end);
    RW.copy(ro).add(_aD.set(0.075, -0.045, 0.06)); const inw = C.clone().sub(ro).normalize();
    this.hand(this.R, RW, [inw.x - 0.35, inw.y * 0.6 - 0.1, inw.z * 0.6 - 0.2], [-0.62, 0.42, -0.62], end > 0.5 ? 'flat' : 'mag'); this.arm(this.R, RW.clone(), new V3(0.4, -0.52, -0.12));
    const n = other ? 0 : Math.min(6, f / 0.86 * 6); _aq.setFromUnitVectors(_aY, A);
    this.wraps.forEach((m, i) => { const v = clamp(n - i, 0, 1); m.visible = v > 0.02; m.quaternion.copy(_aq); m.rotateOnAxis(_aY, i * 0.8); m.rotateX((i % 2 ? 1 : -1) * 0.1); m.position.copy(W).lerp(E, 0.15 + 0.29 * (i + 0.5) / 6); m.scale.set(0.9 + 0.1 * v, 1, 0.9 + 0.1 * v); });
    this.roll.visible = this.tail.visible = end < 0.5; this.roll.position.copy(ro); this.roll.quaternion.copy(_aq); this.roll.rotateOnAxis(_aY, -ph * 2); this.roll.scale.set(1.15 - 0.55 * f, 1, 1.15 - 0.55 * f);
    // 拉直的繃帶:從卷軸連到手臂表面
    const tan = C.clone().addScaledVector(U, Math.sin(ph - 0.9) * 0.05).addScaledVector(N, Math.cos(ph - 0.9) * 0.05), T = this.tail; T.position.copy(ro).lerp(tan, 0.5); const dz = tan.clone().sub(ro), l = dz.length() || 0.01; dz.multiplyScalar(1 / l);
    const xx = A.clone().addScaledVector(dz, -A.dot(dz)).normalize(), yy = dz.clone().cross(xx); T.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, yy, dz)); T.scale.set(1, 1, l);
    if (on && t > (this.snd || 0) && f < 0.86) { this.snd = t + 0.87; Snd.play('pickup', { vol: 0.16, rate: 0.55 + Math.random() * 0.12, rev: 0 }); }
  },
};

// ---------- 誤傷隊友 ----------
const FF_SAY = "Don't shoot me!";
function ffHit(v, att, dmg, wid) {                      // 主機:只算真人開的槍,少量扣血、不會把人打倒
  const d = WEAPONS[wid]; if (v.isHostage || v.zkind || att.zkind || att.isBot || v.downed || !(d ? d.mag && !d.melee : wid === '格林機槍') || game.state !== 'live') return;
  const t = game.time; if (t - (v.ffT || -9) > 0.09) { v.ffT = t; v.ffN = 0; } if (v.ffN >= 4) return;     // 霰彈槍一發最多 4 點
  const n = Math.min(4 - v.ffN, Math.max(1, Math.round(dmg * 0.06)), Math.max(0, v.hp - 1)); v.ffN += n; if (n > 0) { v.hp -= n; if (v.netm) NET.toA(v, { t: 'hu', d: n, a: att.nid, ar: 0, w: wid }); if (v === player) { HUD.damage(att, n); Snd.play('impFlesh', { vol: 0.6, rev: 0.02 }); } }
  v.hitAt = t; if (t > (v.ffSay || 0)) { v.ffSay = t + 2.6; hintA(att, '打到隊友了!' + v.name + ' 受傷', 1.6); ffSay(v); NET.ev({ t: 'ffs', i: v.nid }); }
}
function ffSay(v) {
  if (!v) return; v.sayT = game.time + 1.1; chat(`<span class="c${v.team}">${v.name}</span>: ${FF_SAY}`);
  const me = player && player.pos, far = v === player || !me ? 0 : Math.hypot(v.pos.x - camera.position.x, v.pos.z - camera.position.z), vol = clamp(1.15 - far / 45, 0.15, 1);
  try {
    if (!window.speechSynthesis) return; const u = new SpeechSynthesisUtterance(FF_SAY); u.lang = 'en-US'; const L = speechSynthesis.getVoices().filter(q => /^en/i.test(q.lang)), her = v.skin === 1;
    const pickV = L.find(q => her ? /samantha|zira|female|aria|jenny|karen/i.test(q.name) : /alex|daniel|david|guy|fred|\bmale|aaron|mark/i.test(q.name)); if (pickV) u.voice = pickV;
    u.rate = 1.28; u.pitch = her ? 1.15 : [0.85, 1, 0.7, 0.95][v.skin & 3]; u.volume = Math.min(1, Snd.vol * 3 * vol); if (speechSynthesis.pending) speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch (e) { /* 沒有語音就只顯示文字 */ }
}
