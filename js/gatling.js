'use strict';
// ======================================================================
//  格林機槍的射擊感與聲音 (第十、十一章;架設、上下機槍台、電腦操作在 zmplus.js)
//   一發子彈 = 一次傷害判定 + 一次火光 + 一次後座 + 一聲槍響,全部用同一個射速 (ZX_GUN_RATE)
//   聲音是一段事先合成、剛好 16 發的無縫循環:開火就播、放開立刻收,再接最後一發的回音
// ======================================================================
const GAT = { N: 16, SPIN: 0.62, loop: null, tail: null, whir: null, cas: null };

// ---------- 聲音 ----------
function gatSoundInit() {
  if (GAT.loop || !Snd.ready) return !!GAT.loop;
  const c = Snd.ctx, sr = c.sampleRate, n = Math.round(GAT.N * ZX_GUN_RATE * sr);
  const buf = a => { const b = c.createBuffer(1, a.length, sr); b.getChannelData(0).set(a); return b; };
  // 每一發:短而重的爆裂 + 胸口感的低頻 + 一點機件聲;尾音留短,連發才聽得出一發一發
  const P = { dur: 0.42, crack: 0.8, blast: 1.0, bf: 4300, bd: 0.012, boom: 0.9, of: 250, od: 0.024, body: 0.95, yf: 78, yd: 0.026, mech: 0.12, mf: 0.8, mt: 0.026, tail: 0.13, tf: 1100, td: 0.07, drive: 2.6 };
  const L = new Float32Array(n);
  for (let i = 0; i < GAT.N; i++) {
    const p = Object.assign({}, P); for (const q of ['bf', 'of', 'yf', 'tf']) p[q] *= rand(0.95, 1.05);
    const s = gunRecipe(p)(sr), at = Math.round(i * ZX_GUN_RATE * sr), amp = rand(0.92, 1);
    for (let k = 0; k < s.length; k++) L[(at + k) % n] += s[k] * amp;      // 尾音繞回開頭,循環沒有接縫
  }
  // 每一發之間讓出空隙:爆裂聲後快速收小,連發才是「噠噠噠」而不是糊成一片
  DSP.drive(DSP.norm(L), 1.3); const per = ZX_GUN_RATE * sr; for (let k = 0; k < n; k++) L[k] *= 0.24 + 0.76 * Math.exp(-(k % per) / sr / 0.016);
  GAT.loop = buf(DSP.norm(L, 0.95));
  // 收尾:最後一發 + 傳遠再彈回來的回音
  GAT.tail = buf(gunRecipe({ dur: 1.7, crack: 0.5, blast: 0.8, bf: 3600, bd: 0.03, boom: 1.0, of: 200, od: 0.09, body: 0.8, yf: 66, yd: 0.07, mech: 0.1, mf: 0.7, mt: 0.05, tail: 0.62, tf: 800, td: 0.36, drive: 2.4 })(sr));
  // 槍管轉動:齒輪與軸承的摩擦聲 (只用噪音,不用電子音)
  const W = Math.round(sr * 1), X = Math.round(sr * 0.15), a = DSP.noise(sr, 1.15 + 0.01, { type: 'bp', f0: 620, q: 2.2, decay: 99 }), b2 = DSP.noise(sr, 1.15 + 0.01, { type: 'bp', f0: 1900, q: 3, decay: 99 }), w = new Float32Array(W);
  const mixd = i => (a[i] + b2[i] * 0.35) * (0.6 + 0.4 * Math.pow(0.5 + 0.5 * Math.sin(TAU * 36 * i / sr), 3));
  for (let i = 0; i < W; i++) { const k = i < X ? i / X : 1; w[i] = mixd(i) * k + (k < 1 ? mixd(W + i) * (1 - k) : 0); }
  GAT.whir = buf(DSP.norm(w, 0.8));
  return true;
}
// 持續播放的聲音:每格延長一點壽命,遊戲暫停、換章、離開時會自己停,不會卡住一直響
function gatVoice(b, pos, rev) {
  const c = Snd.ctx, src = c.createBufferSource(), g = c.createGain(); src.buffer = b; src.loop = true; g.gain.value = 0; src.connect(g);
  let pn = null, out = g;
  if (pos) { pn = c.createPanner(); pn.panningModel = 'HRTF'; pn.rolloffFactor = 0; if (pn.positionX) { pn.positionX.value = pos.x; pn.positionY.value = pos.y; pn.positionZ.value = pos.z; } else pn.setPosition(pos.x, pos.y, pos.z); g.connect(pn); out = pn; }
  out.connect(Snd.master);
  if (rev) { const s = c.createGain(); s.gain.value = rev; g.connect(s); s.connect(Snd.rev); }
  const v = { src, g, pos: !!pos, t0: c.currentTime, live: true }; src.onended = () => { v.live = false; };
  src.start(v.t0); src.stop(v.t0 + 0.4); return v;
}
const gatKeep = v => { try { v.src.stop(Snd.ctx.currentTime + 0.4); } catch (e) { v.live = false; } };
function gatSound(G, fire, mine) {
  if (!Snd.ready || Snd.ctx.state !== 'running' || !gatSoundInit()) { G.sL = G.sW = null; return; }
  const c = Snd.ctx, now = c.currentTime, o = zxGunMuzzle(G)[0], d = Snd.lp.distanceTo(o), att = mine ? 1 : Math.pow(1 / (1 + d / 30), 1.1);
  for (const k of ['sL', 'sW']) if (G[k] && (!G[k].live || G[k].pos === mine)) { if (G[k].live) G[k].g.gain.setTargetAtTime(0, now, 0.01); G[k] = null; }
  // 槍聲
  if (fire) {
    if (!G.sL) { G.sL = gatVoice(GAT.loop, mine ? null : o, mine ? 0.16 : 0.3); G.sL.g.gain.setValueAtTime((mine ? 0.8 : 1) * att, now); }
    else { gatKeep(G.sL); if (!mine) G.sL.g.gain.setTargetAtTime(att, now, 0.05); }
  } else if (G.sL) {
    // 在下一發響起之前收掉,最後聽到的一發就是最後打出去的那一發
    const ph = (now - G.sL.t0) % ZX_GUN_RATE, end = now + clamp(ZX_GUN_RATE - ph - 0.006, 0.004, 0.045), g = G.sL.g.gain;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, end); try { G.sL.src.stop(end + 0.01); } catch (e) { /* 已經停了 */ }
    G.sL = null; Snd.playBuf(GAT.tail, { pos: mine ? null : o.clone(), vol: mine ? 0.55 : 0.75, range: 30, curve: 1.1, rev: 0.4, jitter: 0.04 });
  }
  // 槍管轉動聲
  if (G.spin > 0.03 && (mine || d < 25)) {
    if (!G.sW) G.sW = gatVoice(GAT.whir, mine ? null : o, 0.03); else gatKeep(G.sW);
    G.sW.g.gain.setTargetAtTime((fire ? 0.1 : 0.2) * G.spin * att, now, 0.03); G.sW.src.playbackRate.setTargetAtTime(0.35 + 0.85 * G.spin, now, 0.03);
  } else if (G.sW) { G.sW.g.gain.setTargetAtTime(0, now, 0.03); G.sW = null; }
}

// ---------- 彈殼 (一個批次畫完) ----------
function gatCasings(root) {
  const N = 48, m = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.017, 0.02, 0.13, 7), std({ color: 0xc89a45, metalness: 0.85, roughness: 0.3 }), N);
  m.frustumCulled = false; m.castShadow = false; const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < N; i++) m.setMatrixAt(i, z);
  root.add(m); GAT.cas = { m, i: 0, on: 0, L: Array.from({ length: N }, () => ({ p: new V3(), v: new V3(), r: new THREE.Euler(), w: new V3(), t: 0, y: 0 })) };
}
function gatEject(G) {
  const C = GAT.cas; if (!C) return; const q = C.L[C.i++ % C.L.length], r = new V3(Math.cos(G.yaw), 0, -Math.sin(G.yaw)), f = fwd(G.yaw, 0), P = zxGunPivot(G);
  q.p.copy(P).addScaledVector(r, 0.34).addScaledVector(f, 0.35); q.v.copy(r).multiplyScalar(rand(1.5, 2.7)).addScaledVector(f, rand(-0.3, 0.8)); q.v.y = rand(2.1, 3.3);
  q.r.set(rand(0, 6), rand(0, 6), rand(0, 6)); q.w.set(rand(-18, 18), rand(-18, 18), rand(-18, 18)); q.t = 3; q.y = G.y + 0.02;
}
const _gatM = new THREE.Matrix4(), _gatQ = new THREE.Quaternion(), _gatS = new V3(1, 1, 1), _gat0 = new V3(0, 0, 0);
function gatCasingTick(dt) {
  const C = GAT.cas; if (!C || !C.m.parent) return; let any = false;
  C.L.forEach((q, i) => {
    if (q.t <= 0) return; any = true; q.t -= dt;
    q.v.y -= 9.8 * dt; q.p.addScaledVector(q.v, dt); q.r.x += q.w.x * dt; q.r.y += q.w.y * dt; q.r.z += q.w.z * dt;
    if (q.p.y < q.y && q.v.y < 0) { q.p.y = q.y; if (q.v.y < -0.8) { q.v.y *= -0.32; q.v.x *= 0.5; q.v.z *= 0.5; q.w.multiplyScalar(0.4); } else { q.v.set(0, 0, 0); q.w.set(0, 0, 0); q.r.x = Math.PI / 2; } }
    C.m.setMatrixAt(i, _gatM.compose(q.p, _gatQ.setFromEuler(q.r), q.t > 0 ? _gatS : _gat0));
  });
  if (any) C.m.instanceMatrix.needsUpdate = true;
}

// ---------- 一發子彈 ----------
// 命中的回饋:噴血、中彈反應、命中提示、牆上彈孔 (主機連同傷害一起,客人只做自己看得到的部分)
function gatBullet(G, dmg) {
  const [o, d] = zxGunMuzzle(G), t = game.time, mine = G.user === player; d.x += rand(-0.018, 0.018); d.y += rand(-0.014, 0.014); d.z += rand(-0.018, 0.018); d.normalize();
  const r = traceShot(G.user, o, d, 130), near = camera.position.distanceToSquared(r.end) < 3600;
  if (r.hit && r.hit.actor.zkind) {
    const z = r.hit.actor;
    if (dmg) {
      if (t > (z.zgSpray || 0)) { z.zgSpray = t + 0.16; InfectedDamage.spray(r.end, d, r.hit.part); if (NET.host) NET.ev({ t: 'zspray', p: r.end.toArray().map(r2n), d: d.toArray().map(r2n), h: r.hit.part === 'head' }); }
      applyDamage(z, G.user, ZX_GUN_DMG * (r.hit.part === 'head' ? 1.6 : 1), r.hit.part, '格林機槍', 1, d, true);
      z.hitAt = t; z.hitPart = r.hit.part; z.hitSide = Math.random() < 0.5 ? -1 : 1;
    }
    if (near) fxBlood(r.end, d, 0.7);
    if (mine) { HUD15.hit(false); if (t > (G.hitS || 0)) { G.hitS = t + 0.11; Snd.play('impFlesh', { pos: r.end.clone(), vol: 0.8, range: 14, rev: 0.05 }); } }
  } else if (r.wall) {
    const n = r.wall.n || new V3(0, 1, 0), mat = r.wall.box && r.wall.box.mat;
    if (dmg && r.wall.box && r.wall.box.barrel) barrelHit(r.wall.box.barrel, ZX_GUN_DMG, G.user);
    if (near && Math.random() < 0.55) { fxImpact(r.end.clone(), n, mat); addDecal(r.end, n, mat === 'crate' || mat === 'wood' ? 'holeWood' : 'hole', 0.16); if (Math.random() < 0.35) impactSound(r.end, mat); }
  }
  if ((G.nT = (G.nT || 0) + 1) % 3) addTracer(o.clone(), r.end);
}
// 槍口火光、後座、彈殼、煙 (主機與客人都做)
function gatShotFx(G, mine) {
  const [o, d] = zxGunMuzzle(G), t = game.time;
  G.flT = 0.042; G.flash.material.rotation = Math.random() * TAU; G.flash.scale.setScalar(rand(1.1, 1.75)); G.flame.scale.set(rand(0.35, 0.55), 1, rand(1.1, 1.9));
  G.rec = 1; G.jy = rand(-1, 1); G.jx = rand(-1, 1);
  if (mine) { G.kick = Math.min(1.6, G.kick + 0.75); G.climb = Math.min(1, G.climb + 0.05); }
  if (mine || camera.position.distanceToSquared(o) < 900) { muzzleLight.position.copy(o); muzzleLight.intensity = 9; gatEject(G); }
  if (mine && t > (G.casS || 0)) { G.casS = t + 0.17; Snd.play('casingBig', { vol: 0.16, rev: 0.02, delay: rand(0.35, 0.5) }); }
  if (Math.random() < 0.6) PS.soft.spawn(o.clone(), d.clone().multiplyScalar(rand(0.8, 2.4)).add(new V3(rand(-0.3, 0.3), rand(0.3, 0.8), rand(-0.3, 0.3))), [0.6, 0.58, 0.55], rand(0.4, 0.8), 0.22, 1.3, 0.5, -0.02, 1.2);
  if (Math.random() < 0.5) PS.add.spawn(o.clone(), d.clone().multiplyScalar(rand(8, 16)).add(rv3(2)), [1, 0.7, 0.3], rand(0.05, 0.12), 0.05, 0.02, 1, 0.3, 1);
}

// ---------- 主機:扣扳機 → 槍管先轉起來 (約 0.15 秒) → 開火 ----------
function zxGunHost(dt) {
  const t = game.time;
  for (const G of ZM.guns || []) {
    const u = G.user;
    if (u && (!u.alive || u.downed || u.zmPin || u.zTur !== G.i)) { if (u.zTur === G.i) u.zTur = -1; G.user = null; }
    if (G.user && G.user.isRemote) { G.firing = !!G.user.zTurF; if (t - (G.user.zTurSeen || 0) > 1.2) G.firing = false; }
    if (G.user === player) G.firing = !!player.zTurF;
    if (!G.user || t < G.over) G.firing = false;
    G.trig = G.firing;                                    // 扳機;槍管還沒轉夠快時不出彈
    if (G.spin < GAT.SPIN) G.firing = false;
    if (G.firing) {
      if (!G.was) G.acc = ZX_GUN_RATE;                    // 第一發馬上出去,跟聲音一起
      else G.acc += dt;
      while (G.acc >= ZX_GUN_RATE - 1e-6) {
        G.acc -= ZX_GUN_RATE; G.heat += 0.0115; gatBullet(G, true);
        if (G.heat >= 1) { G.heat = 1; G.over = t + 2.6; G.firing = G.trig = false; if (G.user) hintA(G.user, '槍管過熱了!等它冷卻…', 1.6); break; }
      }
    } else G.acc = 0;
    G.was = G.firing;
    if (!G.firing) G.heat = Math.max(0, G.heat - dt * (t < G.over ? 0.36 : 0.3));
  }
}
// ---------- 每格畫面 (主機與客人) ----------
function zxGunVis(dt) {
  const t = game.time;
  gatCasingTick(dt);
  for (const G of ZM.guns || []) {
    const mine = G.user === player && player.zTur === G.i && player.alive, far = NET.client && !mine;
    const trig = game.state === 'live' && t >= G.over && (mine ? !!player.zTurF : far ? G.firing : !!G.user && G.trig);
    if (!G.user && !trig) { G.yaw += angDiff(G.yaw, G.D.yaw) * Math.min(1, dt * 1.5); G.pitch *= 1 - Math.min(1, dt * 1.5); }
    G.spin = clamp(G.spin + (trig ? dt * (far ? 20 : 4.2) : -dt * 0.9), 0, 1);
    const fire = trig && G.spin >= GAT.SPIN;
    // 這一格打了幾發
    let n = 0;
    if (fire) { G.vAcc = G.vWas ? G.vAcc + dt : ZX_GUN_RATE; while (G.vAcc >= ZX_GUN_RATE - 1e-6) { G.vAcc -= ZX_GUN_RATE; n++; } }
    G.vWas = fire;
    gatSound(G, fire, mine);
    if (n) { gatShotFx(G, mine); if (NET.client) for (let i = 0; i < n; i++) gatBullet(G, false); }
    // 槍身:每發往後頂、左右抖;槍口火光只亮在出彈的那一瞬間
    G.rec = Math.max(0, G.rec - dt * 17); G.flT -= dt;
    G.yawG.rotation.y = G.yaw + (G.jy * 0.007) * G.rec; G.pitchG.rotation.x = G.pitch + (0.012 + G.jx * 0.006) * G.rec; G.pitchG.position.z = 0.055 * G.rec;
    G.barrels.rotation.z += dt * 34 * G.spin;
    G.heatM.opacity = Math.max(0, G.heat - 0.3) * 1.2;
    G.flash.visible = G.flame.visible = G.flT > 0;
    // 鏡頭:每發一頂,停火就回正
    G.kick *= Math.exp(-dt * 15); if (!fire) G.climb *= Math.exp(-dt * 5);
    // 停火後槍管冒煙
    if (!fire && G.heat > 0.3 && t > (G.smT || 0)) { G.smT = t + 0.07; PS.soft.spawn(zxGunMuzzle(G)[0], new V3(rand(-0.1, 0.1), rand(0.5, 0.9), rand(-0.1, 0.1)), [0.72, 0.71, 0.69], rand(0.7, 1.2), 0.08, 0.5, 0.4 * G.heat, -0.03, 0.5, rand(-1, 1)); }
  }
}
function zxGunCamera(p) {
  const G = ZM.guns && ZM.guns[p.zTur]; if (!G) return false;
  const P = zxGunPivot(G), d = fwd(G.yaw, G.pitch), f0 = fwd(G.yaw, 0), k = G.kick, bk = 1.7 + 0.05 * k;
  camera.position.set(P.x - f0.x * bk, P.y + 1.35 - d.y * 0.5 + G.jx * 0.006 * k, P.z - f0.z * bk);
  camera.lookAt(P.x + d.x * 60, P.y + d.y * 60 + 0.5, P.z + d.z * 60);
  camera.rotateX(0.0055 * k + 0.006 * G.climb + G.jx * 0.0022 * k); camera.rotateY(G.jy * 0.0034 * k); camera.rotateZ(G.jy * 0.004 * k);
  if (shake > 0) { camera.rotateX(rand(-1, 1) * shake * 0.05); camera.rotateY(rand(-1, 1) * shake * 0.05); shake = Math.max(0, shake - 0.02); }
  const fov = 74 - 3.5 * G.climb; if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); setPSScale(); }
  return true;
}
