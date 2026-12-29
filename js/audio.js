'use strict';
// ======================================================================
//  音效引擎:分層合成 + HRTF 3D 定位 + 戶外殘響 + 音速延遲 + 空氣吸收
// ======================================================================
const DSP = {
  wn: () => Math.random() * 2 - 1,
  arr: (sr, d) => new Float32Array(Math.max(1, Math.floor(sr * d))),
  norm(a, p = 1) { let m = 0; for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > m) m = v; } if (m > 0) { const k = p / m; for (let i = 0; i < a.length; i++) a[i] *= k; } return a; },
  mix(out, src, at, amp) { at = Math.floor(at); for (let i = 0; i < src.length && at + i < out.length; i++) if (at + i >= 0) out[at + i] += src[i] * amp; return out; },
  drive(a, k) { const n = Math.tanh(k); for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i] * k) / n; return a; },
  fade(a, sr, d) { const n = Math.min(a.length, Math.floor(sr * d)); for (let i = 0; i < n; i++) a[a.length - 1 - i] *= i / n; return a; },
  // 濾波噪音:type lp / hp / bp,截止頻率可由 f0 掃到 f1
  noise(sr, dur, o) {
    const a = DSP.arr(sr, dur), n = a.length, q1 = 1 / (o.q || 0.8), sw = o.sweep || dur, hold = o.hold || 0;
    let y1 = 0, y2 = 0, low = 0, band = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, x = DSP.wn();
      const fc = o.f1 ? o.f0 * Math.pow(o.f1 / o.f0, Math.min(1, t / sw)) : o.f0;
      let y;
      if (o.type === 'bp') { const f = Math.min(1.25, 2 * Math.sin(Math.PI * Math.min(fc, sr / 6.5) / sr)); low += f * band; const hi = x - low - q1 * band; band += f * hi; y = band; }
      else { const c = 1 - Math.exp(-TAU * fc / sr); y1 += c * (x - y1); y2 += c * (y1 - y2); y = o.type === 'hp' ? x - y2 : y2; }
      const env = (o.attack ? Math.min(1, t / o.attack) : 1) * (t < hold ? 1 : Math.exp(-(t - hold) / o.decay));
      a[i] = y * env;
    }
    return DSP.norm(a);
  },
  // 衰減正弦 (金屬/木頭共振);glide:起始音高倍率
  modes(sr, dur, list, o = {}) {
    const a = DSP.arr(sr, dur);
    for (const [f, dec, amp] of list) {
      let ph = Math.random() * TAU; const g0 = o.glide || 1, gT = o.glideT || 0.02;
      for (let i = 0; i < a.length; i++) { const t = i / sr, ff = f * (1 + (g0 - 1) * Math.exp(-t / gT)); ph += TAU * ff / sr; a[i] += Math.sin(ph) * Math.exp(-t / dec) * amp; }
    }
    return DSP.norm(a);
  },
  // 顆粒 (沙粒、碎屑)
  grains(sr, dur, o) {
    const a = DSP.arr(sr, dur);
    for (let k = 0; k < o.count; k++) {
      const g = DSP.noise(sr, o.glen * rand(0.6, 1.4), { type: 'bp', f0: rand(o.f0, o.f1), q: o.q || 1.4, decay: o.glen * 0.3, attack: 0.0004 });
      const t = (o.start || 0) + Math.pow(Math.random(), o.pow || 1) * o.spread;
      DSP.mix(a, g, t * sr, rand(0.3, 1) * (o.tail ? Math.exp(-t / o.tail) : 1));
    }
    return DSP.norm(a);
  },
};

// ---------- 槍聲配方:爆裂聲 + 膛口衝擊 + 低頻轟鳴 + 槍身共振 + 機械動作 + 尾音 ----------
function gunRecipe(p) {
  return sr => {
    const o = DSP.arr(sr, p.dur);
    DSP.mix(o, DSP.noise(sr, 0.03, { type: 'hp', f0: 2200, decay: 0.0014 }), 0, p.crack);
    DSP.mix(o, DSP.noise(sr, p.bd * 7, { type: 'lp', f0: p.bf, f1: p.bf * 0.16, sweep: p.bd * 4, decay: p.bd, attack: 0.0003 }), 0, p.blast);
    DSP.mix(o, DSP.noise(sr, p.od * 7, { type: 'lp', f0: p.of, f1: p.of * 0.5, decay: p.od, attack: 0.0008 }), 0, p.boom);
    DSP.mix(o, DSP.modes(sr, p.yd * 7, [[p.yf, p.yd, 1], [p.yf * 1.53, p.yd * 0.6, 0.4], [p.yf * 2.7, p.yd * 0.35, 0.2]], { glide: 2.3, glideT: 0.011 }), 0, p.body);
    if (p.mech) DSP.mix(o, DSP.modes(sr, 0.1, [[2300 * p.mf, 0.018, 1], [3650 * p.mf, 0.013, 0.7], [5400 * p.mf, 0.009, 0.5], [1150 * p.mf, 0.025, 0.5]]), p.mt * sr, p.mech);
    DSP.mix(o, DSP.noise(sr, p.td * 6, { type: 'lp', f0: p.tf, f1: p.tf * 0.35, decay: p.td, attack: 0.012 }), 0.01 * sr, p.tail);
    // 近距離牆面回彈 (slapback)
    DSP.mix(o, DSP.noise(sr, 0.2, { type: 'lp', f0: p.tf * 1.4, f1: p.tf * 0.5, decay: 0.03, attack: 0.002 }), rand(0.045, 0.07) * sr, p.tail * 0.6);
    DSP.drive(o, p.drive); DSP.norm(o, 0.97);
    return DSP.fade(o, sr, 0.08);
  };
}
const GUN_SND = {
  ak:     { dur: 1.0, crack: 0.55, blast: 1.0, bf: 5200, bd: 0.028, boom: 0.85, of: 320, od: 0.07, body: 0.75, yf: 92, yd: 0.06, mech: 0.13, mf: 1.0, mt: 0.05, tail: 0.32, tf: 1300, td: 0.17, drive: 2.4 },
  m4:     { dur: 0.9, crack: 0.7, blast: 1.0, bf: 6800, bd: 0.022, boom: 0.6, of: 380, od: 0.055, body: 0.55, yf: 118, yd: 0.045, mech: 0.12, mf: 1.15, mt: 0.042, tail: 0.28, tf: 1600, td: 0.14, drive: 2.1 },
  smg:    { dur: 0.6, crack: 0.4, blast: 0.95, bf: 4800, bd: 0.017, boom: 0.42, of: 420, od: 0.038, body: 0.42, yf: 150, yd: 0.03, mech: 0.2, mf: 1.3, mt: 0.03, tail: 0.2, tf: 1800, td: 0.09, drive: 1.9 },
  glock:  { dur: 0.7, crack: 0.55, blast: 0.9, bf: 6200, bd: 0.019, boom: 0.45, of: 400, od: 0.042, body: 0.45, yf: 165, yd: 0.032, mech: 0.16, mf: 1.45, mt: 0.035, tail: 0.24, tf: 1700, td: 0.11, drive: 1.9 },
  usp:    { dur: 0.75, crack: 0.45, blast: 0.95, bf: 5200, bd: 0.023, boom: 0.55, of: 330, od: 0.05, body: 0.5, yf: 140, yd: 0.04, mech: 0.15, mf: 1.25, mt: 0.04, tail: 0.27, tf: 1450, td: 0.13, drive: 2.0 },
  deagle: { dur: 1.2, crack: 0.85, blast: 1.0, bf: 4200, bd: 0.038, boom: 1.0, of: 230, od: 0.09, body: 0.9, yf: 78, yd: 0.08, mech: 0.2, mf: 1.0, mt: 0.06, tail: 0.42, tf: 1050, td: 0.24, drive: 2.9 },
  awp:    { dur: 1.7, crack: 1.0, blast: 1.0, bf: 3800, bd: 0.05, boom: 1.1, of: 190, od: 0.12, body: 1.0, yf: 62, yd: 0.1, mech: 0, mf: 1, mt: 0, tail: 0.6, tf: 850, td: 0.34, drive: 3.2 },
  p228:   { dur: 0.75, crack: 0.6, blast: 0.95, bf: 5800, bd: 0.022, boom: 0.5, of: 360, od: 0.045, body: 0.5, yf: 150, yd: 0.035, mech: 0.15, mf: 1.35, mt: 0.038, tail: 0.26, tf: 1600, td: 0.12, drive: 2.0 },
  elites: { dur: 0.7, crack: 0.55, blast: 0.9, bf: 6000, bd: 0.02, boom: 0.48, of: 390, od: 0.044, body: 0.45, yf: 160, yd: 0.033, mech: 0.17, mf: 1.4, mt: 0.035, tail: 0.25, tf: 1650, td: 0.11, drive: 1.9 },
  fiveseven: { dur: 0.65, crack: 0.8, blast: 0.85, bf: 7500, bd: 0.016, boom: 0.35, of: 450, od: 0.035, body: 0.35, yf: 190, yd: 0.028, mech: 0.14, mf: 1.5, mt: 0.03, tail: 0.22, tf: 2000, td: 0.1, drive: 1.8 },
  m3:     { dur: 1.4, crack: 0.7, blast: 1.0, bf: 3200, bd: 0.05, boom: 1.1, of: 200, od: 0.1, body: 1.0, yf: 70, yd: 0.09, mech: 0, mf: 1, mt: 0, tail: 0.5, tf: 900, td: 0.3, drive: 3.0 },
  xm:     { dur: 1.2, crack: 0.65, blast: 1.0, bf: 3600, bd: 0.045, boom: 1.0, of: 220, od: 0.09, body: 0.9, yf: 75, yd: 0.08, mech: 0.15, mf: 0.9, mt: 0.07, tail: 0.45, tf: 1000, td: 0.26, drive: 2.8 },
  mac10:  { dur: 0.55, crack: 0.45, blast: 0.95, bf: 5200, bd: 0.015, boom: 0.45, of: 380, od: 0.035, body: 0.45, yf: 140, yd: 0.028, mech: 0.22, mf: 1.2, mt: 0.028, tail: 0.2, tf: 1700, td: 0.09, drive: 2.0 },
  tmp:    { dur: 0.4, crack: 0, blast: 0.5, bf: 1400, bd: 0.012, boom: 0.35, of: 300, od: 0.025, body: 0.4, yf: 180, yd: 0.02, mech: 0.5, mf: 1.3, mt: 0.02, tail: 0.05, tf: 800, td: 0.05, drive: 1.4 },
  ump:    { dur: 0.65, crack: 0.4, blast: 0.95, bf: 4400, bd: 0.02, boom: 0.55, of: 330, od: 0.045, body: 0.5, yf: 120, yd: 0.035, mech: 0.2, mf: 1.15, mt: 0.035, tail: 0.22, tf: 1500, td: 0.11, drive: 2.0 },
  p90:    { dur: 0.55, crack: 0.6, blast: 0.9, bf: 6500, bd: 0.014, boom: 0.38, of: 430, od: 0.032, body: 0.38, yf: 170, yd: 0.026, mech: 0.2, mf: 1.35, mt: 0.027, tail: 0.2, tf: 1900, td: 0.09, drive: 1.9 },
  sg552:  { dur: 0.9, crack: 0.7, blast: 1.0, bf: 6200, bd: 0.024, boom: 0.65, of: 360, od: 0.058, body: 0.6, yf: 110, yd: 0.048, mech: 0.12, mf: 1.1, mt: 0.042, tail: 0.3, tf: 1500, td: 0.15, drive: 2.2 },
  aug:    { dur: 0.9, crack: 0.65, blast: 1.0, bf: 6000, bd: 0.024, boom: 0.65, of: 350, od: 0.058, body: 0.6, yf: 105, yd: 0.05, mech: 0.13, mf: 1.05, mt: 0.043, tail: 0.3, tf: 1450, td: 0.15, drive: 2.2 },
  scout:  { dur: 1.4, crack: 0.95, blast: 1.0, bf: 5000, bd: 0.035, boom: 0.8, of: 260, od: 0.08, body: 0.75, yf: 85, yd: 0.07, mech: 0, mf: 1, mt: 0, tail: 0.5, tf: 1100, td: 0.28, drive: 2.6 },
  g3:     { dur: 1.3, crack: 0.85, blast: 1.0, bf: 4200, bd: 0.038, boom: 0.95, of: 230, od: 0.085, body: 0.85, yf: 80, yd: 0.075, mech: 0.14, mf: 0.9, mt: 0.06, tail: 0.45, tf: 1000, td: 0.25, drive: 2.8 },
  sg550:  { dur: 1.2, crack: 0.85, blast: 1.0, bf: 5200, bd: 0.032, boom: 0.8, of: 280, od: 0.07, body: 0.7, yf: 95, yd: 0.06, mech: 0.13, mf: 1.05, mt: 0.05, tail: 0.4, tf: 1200, td: 0.22, drive: 2.6 },
  m249:   { dur: 1.0, crack: 0.6, blast: 1.0, bf: 4800, bd: 0.03, boom: 0.8, of: 300, od: 0.07, body: 0.7, yf: 90, yd: 0.06, mech: 0.12, mf: 0.95, mt: 0.05, tail: 0.32, tf: 1300, td: 0.17, drive: 2.5 },
  m4s:    { dur: 0.45, crack: 0, blast: 0.55, bf: 1700, bd: 0.014, boom: 0.4, of: 280, od: 0.03, body: 0.5, yf: 150, yd: 0.025, mech: 0.55, mf: 1.2, mt: 0.022, tail: 0.06, tf: 900, td: 0.05, drive: 1.5 },
  usps:   { dur: 0.4, crack: 0, blast: 0.5, bf: 1500, bd: 0.012, boom: 0.35, of: 300, od: 0.025, body: 0.45, yf: 170, yd: 0.02, mech: 0.5, mf: 1.4, mt: 0.02, tail: 0.05, tf: 800, td: 0.05, drive: 1.4 },
};
const sN = (sr, d, o) => DSP.noise(sr, d, o), sM = (sr, d, l, o) => DSP.modes(sr, d, l, o), sGR = (sr, d, o) => DSP.grains(sr, d, o);
function clack(sr, k = 1, dur = 0.3) {
  const o = DSP.arr(sr, dur);
  DSP.mix(o, sN(sr, 0.015, { type: 'hp', f0: 2000, decay: 0.003 }), 0, 0.7);
  DSP.mix(o, sM(sr, dur, [[1350 * k, 0.03, 1], [2250 * k, 0.025, 0.8], [3800 * k, 0.015, 0.6], [620 * k, 0.045, 0.8]]), 0, 1);
  return DSP.norm(o, 0.85);
}
const SFX = {
  stepConcrete: [5, sr => {
    const a = sN(sr, 0.23, { type: 'lp', f0: 410, f1: 95, attack: 0.002, decay: 0.028 });
    DSP.mix(a, sM(sr, 0.16, [[rand(90, 115), 0.035, 1], [235, 0.014, 0.36]]), sr * 0.003, 0.55);
    DSP.mix(a, sN(sr, 0.13, { type: 'bp', f0: 1600, f1: 530, attack: 0.004, decay: 0.023 }), rand(0.032, 0.055) * sr, 0.45);
    return DSP.norm(a, 0.8);
  }],
  stepSand: [6, sr => { const o = DSP.arr(sr, 0.2); DSP.mix(o, sN(sr, 0.08, { type: 'lp', f0: 220, decay: 0.02, attack: 0.002 }), 0, 0.55); DSP.mix(o, sGR(sr, 0.15, { count: 16, spread: 0.07, glen: 0.006, f0: 1800, f1: 5200, q: 1.2, pow: 1.6 }), 0.004 * sr, 0.7); return DSP.norm(o, 0.8); }],
  stepWood: [4, sr => { const o = DSP.arr(sr, 0.2); DSP.mix(o, sM(sr, 0.15, [[rand(170, 200), 0.04, 1], [rand(390, 450), 0.025, 0.6], [rand(900, 1100), 0.012, 0.35]]), 0, 0.8); DSP.mix(o, sN(sr, 0.02, { type: 'hp', f0: 2000, decay: 0.003 }), 0, 0.3); return DSP.norm(o, 0.8); }],
  stepMetal: [3, sr => { const o = DSP.arr(sr, 0.3); DSP.mix(o, sM(sr, 0.3, [[rand(380, 420), 0.08, 1], [rand(1050, 1150), 0.05, 0.5], [2300, 0.03, 0.3]]), 0, 0.8); DSP.mix(o, sN(sr, 0.03, { type: 'lp', f0: 400, decay: 0.01 }), 0, 0.5); return DSP.norm(o, 0.7); }],
  land: [3, sr => { const o = DSP.arr(sr, 0.3); DSP.mix(o, sN(sr, 0.15, { type: 'lp', f0: 150, decay: 0.045, attack: 0.002 }), 0, 1); DSP.mix(o, sGR(sr, 0.25, { count: 26, spread: 0.12, glen: 0.007, f0: 1500, f1: 5000, pow: 1.8 }), 0.005 * sr, 0.6); DSP.mix(o, sM(sr, 0.1, [[1900, 0.012, 1], [3100, 0.008, 0.6]]), 0.03 * sr, 0.12); return DSP.norm(o, 0.9); }],
  gear: [5, sr => { const o = DSP.arr(sr, 0.16); DSP.mix(o, sN(sr, 0.05, { type: 'bp', f0: 2600, q: 1.2, decay: 0.012, attack: 0.002 }), 0, 0.7); DSP.mix(o, sN(sr, 0.06, { type: 'bp', f0: 4200, q: 1.4, decay: 0.01, attack: 0.002 }), rand(0.03, 0.07) * sr, 0.5); DSP.mix(o, sN(sr, 0.1, { type: 'lp', f0: 420, decay: 0.03, attack: 0.006 }), 0.01 * sr, 0.45); return DSP.norm(o, 0.5); }],
  jump: [2, sr => DSP.norm(sN(sr, 0.18, { type: 'bp', f0: 900, f1: 2600, q: 0.8, decay: 0.05, attack: 0.02 }), 0.4)],
  dry: [2, sr => DSP.norm(sM(sr, 0.06, [[3200, 0.006, 1], [5100, 0.005, 0.6], [1900, 0.008, 0.5]]), 0.5)],
  magOut: [2, sr => { const o = DSP.arr(sr, 0.25); DSP.mix(o, sM(sr, 0.05, [[2800, 0.008, 1], [4300, 0.006, 0.6]]), 0, 0.6); DSP.mix(o, sN(sr, 0.12, { type: 'bp', f0: 2200, f1: 900, q: 1.5, decay: 0.05, attack: 0.01 }), 0.015 * sr, 0.6); DSP.mix(o, sM(sr, 0.06, [[650, 0.02, 1], [1400, 0.012, 0.5]]), 0.09 * sr, 0.35); return DSP.norm(o, 0.7); }],
  magIn: [2, sr => { const o = DSP.arr(sr, 0.25); DSP.mix(o, sN(sr, 0.02, { type: 'hp', f0: 2500, decay: 0.003 }), 0, 0.6); DSP.mix(o, sM(sr, 0.15, [[1700, 0.025, 1], [2650, 0.02, 0.7], [4300, 0.012, 0.5], [420, 0.035, 0.7]]), 0, 1); DSP.mix(o, sM(sr, 0.05, [[3300, 0.008, 1], [5200, 0.006, 0.6]]), 0.07 * sr, 0.45); return DSP.norm(o, 0.8); }],
  pMagOut: [2, sr => { const o = DSP.arr(sr, 0.2); DSP.mix(o, sM(sr, 0.04, [[3500, 0.006, 1], [5600, 0.005, 0.6]]), 0, 0.6); DSP.mix(o, sN(sr, 0.08, { type: 'bp', f0: 2800, f1: 1400, q: 1.5, decay: 0.03, attack: 0.008 }), 0.012 * sr, 0.5); return DSP.norm(o, 0.65); }],
  pMagIn: [2, sr => { const o = DSP.arr(sr, 0.2); DSP.mix(o, sM(sr, 0.12, [[2300, 0.02, 1], [3600, 0.015, 0.7], [5600, 0.01, 0.5], [600, 0.03, 0.5]]), 0, 1); return DSP.norm(o, 0.75); }],
  boltBack: [2, sr => { const o = DSP.arr(sr, 0.25); DSP.mix(o, sN(sr, 0.1, { type: 'bp', f0: 1300, f1: 2800, q: 2, decay: 0.06, attack: 0.03 }), 0, 0.6); DSP.mix(o, sM(sr, 0.06, [[3000, 0.01, 1], [4700, 0.007, 0.6], [1500, 0.015, 0.5]]), 0.085 * sr, 0.8); return DSP.norm(o, 0.75); }],
  boltFwd: [2, sr => clack(sr, 1)],
  slideRel: [2, sr => clack(sr, 1.4, 0.2)],
  awpBoltBack: [1, sr => { const o = DSP.arr(sr, 0.35); DSP.mix(o, sM(sr, 0.04, [[2400, 0.008, 1], [3800, 0.006, 0.6]]), 0, 0.7); DSP.mix(o, sN(sr, 0.12, { type: 'bp', f0: 900, f1: 2200, q: 2, decay: 0.07, attack: 0.03 }), 0.05 * sr, 0.6); DSP.mix(o, sM(sr, 0.05, [[2900, 0.008, 1], [4500, 0.006, 0.6]]), 0.17 * sr, 0.7); return DSP.norm(o, 0.75); }],
  awpBoltFwd: [1, sr => { const o = DSP.arr(sr, 0.35); DSP.mix(o, sN(sr, 0.1, { type: 'bp', f0: 2200, f1: 1000, q: 2, decay: 0.05, attack: 0.02 }), 0, 0.5); DSP.mix(o, clack(sr, 0.82, 0.3), 0.08 * sr, 1); DSP.mix(o, sM(sr, 0.04, [[3100, 0.007, 1]]), 0.2 * sr, 0.5); return DSP.norm(o, 0.85); }],
  deploy: [2, sr => { const o = DSP.arr(sr, 0.3); DSP.mix(o, sN(sr, 0.15, { type: 'bp', f0: 700, f1: 2200, q: 0.9, decay: 0.05, attack: 0.03 }), 0, 0.5); DSP.mix(o, sM(sr, 0.08, [[2600, 0.012, 1], [4100, 0.009, 0.6]]), 0.08 * sr, 0.45); return DSP.norm(o, 0.6); }],
  knifeDeploy: [1, sr => { const o = DSP.arr(sr, 0.5); DSP.mix(o, sN(sr, 0.15, { type: 'bp', f0: 2500, f1: 8000, q: 2, decay: 0.06, attack: 0.02 }), 0, 0.5); DSP.mix(o, sM(sr, 0.45, [[5400, 0.25, 1], [7600, 0.18, 0.5], [3300, 0.22, 0.3]]), 0.03 * sr, 0.3); return DSP.norm(o, 0.55); }],
  slash: [3, sr => DSP.norm(sN(sr, 0.3, { type: 'bp', f0: rand(450, 550), f1: rand(2300, 2900), sweep: 0.12, q: 1.2, attack: 0.07, decay: 0.06 }), 0.55)],
  stab: [2, sr => { const o = DSP.arr(sr, 0.3); DSP.mix(o, sN(sr, 0.15, { type: 'lp', f0: 700, f1: 150, decay: 0.05, attack: 0.002 }), 0, 1); DSP.mix(o, sN(sr, 0.08, { type: 'bp', f0: 1100, q: 2.5, decay: 0.03 }), 0.01 * sr, 0.6); DSP.mix(o, sM(sr, 0.1, [[90, 0.05, 1]]), 0, 0.6); return DSP.norm(o, 0.85); }],
  knifeWall: [2, sr => { const o = DSP.arr(sr, 0.35); DSP.mix(o, sM(sr, 0.3, [[2900, 0.07, 1], [4500, 0.05, 0.7], [6200, 0.035, 0.5], [1700, 0.06, 0.4]]), 0, 0.8); DSP.mix(o, sN(sr, 0.1, { type: 'bp', f0: 3000, q: 1.5, decay: 0.04 }), 0, 0.5); return DSP.norm(o, 0.7); }],
  impStone: [4, sr => { const o = DSP.arr(sr, 0.25); DSP.mix(o, sN(sr, 0.02, { type: 'hp', f0: 2500, decay: 0.0015 }), 0, 0.8); DSP.mix(o, sN(sr, 0.12, { type: 'lp', f0: 3200, f1: 650, decay: 0.018, attack: 0.0004 }), 0, 1); DSP.mix(o, sGR(sr, 0.2, { count: 9, spread: 0.12, start: 0.012, glen: 0.005, f0: 2000, f1: 5500, pow: 1.5 }), 0, 0.35); return DSP.norm(o, 0.8); }],
  impWood: [3, sr => { const o = DSP.arr(sr, 0.25); DSP.mix(o, sM(sr, 0.2, [[rand(220, 260), 0.045, 1], [rand(500, 560), 0.03, 0.7], [rand(1100, 1250), 0.015, 0.5]]), 0, 1); DSP.mix(o, sN(sr, 0.015, { type: 'hp', f0: 2000, decay: 0.002 }), 0, 0.6); DSP.mix(o, sGR(sr, 0.15, { count: 6, spread: 0.08, glen: 0.004, f0: 2500, f1: 6000 }), 0, 0.25); return DSP.norm(o, 0.8); }],
  impMetal: [3, sr => { const o = DSP.arr(sr, 0.5); DSP.mix(o, sM(sr, 0.5, [[rand(1150, 1350), 0.16, 1], [rand(2600, 2850), 0.11, 0.6], [rand(3900, 4100), 0.08, 0.5], [5650, 0.05, 0.3]]), 0, 1); DSP.mix(o, sN(sr, 0.01, { type: 'hp', f0: 3000, decay: 0.0015 }), 0, 0.7); return DSP.norm(o, 0.7); }],
  // 刀斧砍進肉裡:低沉的撞擊 + 濕黏的撕裂聲 + 一點骨頭碎裂
  chop: [3, sr => { const o = DSP.arr(sr, 0.5); DSP.mix(o, sM(sr, 0.2, [[rand(62, 74), 0.09, 1], [rand(118, 130), 0.05, 0.5]]), 0, 1); DSP.mix(o, sN(sr, 0.18, { type: 'lp', f0: 1100, f1: 110, decay: 0.07, attack: 0.001 }), 0, 0.9); DSP.mix(o, sN(sr, 0.14, { type: 'bp', f0: rand(1200, 1600), q: 1.1, decay: 0.05 }), Math.floor(0.012 * sr), 0.65); DSP.mix(o, sM(sr, 0.05, [[rand(1700, 1900), 0.012, 1], [rand(2600, 2900), 0.009, 0.6]]), Math.floor(0.004 * sr), 0.3); DSP.mix(o, sN(sr, 0.22, { type: 'bp', f0: 520, q: 1.5, decay: 0.09 }), Math.floor(0.06 * sr), 0.35); return DSP.norm(o, 0.95); }],
  impFlesh: [3, sr => { const o = DSP.arr(sr, 0.25); DSP.mix(o, sN(sr, 0.15, { type: 'lp', f0: 600, f1: 150, decay: 0.045, attack: 0.001 }), 0, 1); DSP.mix(o, sN(sr, 0.08, { type: 'bp', f0: rand(800, 1000), q: 2, decay: 0.025 }), 0, 0.5); DSP.mix(o, sM(sr, 0.12, [[95, 0.05, 1]]), 0, 0.5); return DSP.norm(o, 0.85); }],
  helmet: [2, sr => { const o = DSP.arr(sr, 0.6); DSP.mix(o, sM(sr, 0.6, [[rand(2100, 2200), 0.22, 1], [3170, 0.16, 0.65], [4850, 0.1, 0.4], [6900, 0.06, 0.25]]), 0, 1); DSP.mix(o, sN(sr, 0.01, { type: 'hp', f0: 3000, decay: 0.002 }), 0, 0.6); return DSP.norm(o, 0.8); }],
  kevlar: [2, sr => { const o = DSP.arr(sr, 0.2); DSP.mix(o, sN(sr, 0.08, { type: 'bp', f0: 1100, q: 1.5, decay: 0.02 }), 0, 0.8); DSP.mix(o, sN(sr, 0.15, { type: 'lp', f0: 280, decay: 0.05 }), 0, 1); return DSP.norm(o, 0.8); }],
  whiz: [3, sr => { const o = DSP.arr(sr, 0.3), w = sN(sr, 0.3, { type: 'bp', f0: rand(3600, 4600), f1: rand(1000, 1300), sweep: 0.22, q: 4, decay: 1 }); for (let i = 0; i < w.length; i++) { const t = i / sr; w[i] *= Math.exp(-(((t - 0.07) / 0.045) ** 2)); } DSP.mix(o, DSP.norm(w), 0, 1); DSP.mix(o, sN(sr, 0.01, { type: 'hp', f0: 3000, decay: 0.0009 }), 0.06 * sr, 0.7); return DSP.norm(o, 0.8); }],
  casing: [4, sr => { const o = DSP.arr(sr, 0.35); let t = 0, a = 1; for (let k = 0; k < 3; k++) { DSP.mix(o, sM(sr, 0.08, [[rand(3800, 4500), 0.03, 1], [rand(6000, 6700), 0.02, 0.6], [rand(8000, 9200), 0.014, 0.4]]), t * sr, a); t += rand(0.06, 0.1); a *= 0.45; } return DSP.norm(o, 0.4); }],
  casingBig: [2, sr => { const o = DSP.arr(sr, 0.45); let t = 0, a = 1; for (let k = 0; k < 3; k++) { DSP.mix(o, sM(sr, 0.1, [[rand(2600, 3000), 0.04, 1], [rand(4300, 4700), 0.03, 0.6], [6400, 0.02, 0.4]]), t * sr, a); t += rand(0.08, 0.12); a *= 0.45; } return DSP.norm(o, 0.45); }],
  pin: [1, sr => { const o = DSP.arr(sr, 0.4); DSP.mix(o, sM(sr, 0.3, [[3400, 0.12, 1], [5200, 0.08, 0.6], [2100, 0.05, 0.4]]), 0, 0.8); DSP.mix(o, sM(sr, 0.1, [[1800, 0.03, 1], [2900, 0.02, 0.6]]), 0.12 * sr, 0.6); return DSP.norm(o, 0.55); }],
  throw: [2, sr => DSP.norm(sN(sr, 0.35, { type: 'bp', f0: 400, f1: 1800, sweep: 0.15, q: 1, attack: 0.08, decay: 0.08 }), 0.5)],
  grenBounce: [3, sr => { const o = DSP.arr(sr, 0.2); DSP.mix(o, sM(sr, 0.15, [[rand(560, 660), 0.04, 1], [rand(1250, 1400), 0.025, 0.5]]), 0, 0.8); DSP.mix(o, sN(sr, 0.05, { type: 'lp', f0: 400, decay: 0.012 }), 0, 0.6); return DSP.norm(o, 0.7); }],
  explosion: [2, sr => {
    const o = DSP.arr(sr, 3.2);
    DSP.mix(o, sN(sr, 0.02, { type: 'hp', f0: 1800, decay: 0.002 }), 0, 0.8);
    DSP.mix(o, sN(sr, 2.2, { type: 'lp', f0: 4500, f1: 70, sweep: 0.8, decay: 0.28, attack: 0.001 }), 0, 1);
    DSP.mix(o, sM(sr, 2.0, [[50, 0.45, 1], [78, 0.3, 0.4]], { glide: 2.5, glideT: 0.05 }), 0, 0.9);
    DSP.mix(o, sN(sr, 3.0, { type: 'lp', f0: 260, f1: 110, decay: 0.9, attack: 0.02 }), 0, 0.7);
    DSP.mix(o, sGR(sr, 2.2, { count: 70, spread: 1.8, start: 0.15, glen: 0.006, f0: 1500, f1: 6000, pow: 1.3, tail: 0.9 }), 0, 0.22);
    DSP.drive(o, 3.2); DSP.norm(o, 0.98); return DSP.fade(o, sr, 0.3);
  }],
  ring: [1, sr => { const o = DSP.arr(sr, 2.6); for (let i = 0; i < o.length; i++) { const t = i / sr; o[i] = (Math.sin(TAU * 3700 * t) + 0.6 * Math.sin(TAU * 3712 * t)) * Math.exp(-t / 0.9) * Math.min(1, t / 0.05); } return DSP.norm(o, 0.22); }],
  bodyFall: [2, sr => { const o = DSP.arr(sr, 0.4); DSP.mix(o, sN(sr, 0.2, { type: 'lp', f0: 180, decay: 0.07, attack: 0.003 }), 0, 1); DSP.mix(o, sGR(sr, 0.25, { count: 18, spread: 0.12, glen: 0.006, f0: 1500, f1: 4500, pow: 1.6 }), 0, 0.4); DSP.mix(o, sN(sr, 0.15, { type: 'lp', f0: 260, decay: 0.05 }), 0.14 * sr, 0.6); DSP.mix(o, sM(sr, 0.06, [[1800, 0.02, 1], [2600, 0.015, 0.6]]), 0.1 * sr, 0.15); return DSP.norm(o, 0.9); }],
  heart: [1, sr => { const o = DSP.arr(sr, 0.6); const b = sM(sr, 0.3, [[55, 0.07, 1]], { glide: 1.5, glideT: 0.02 }); DSP.mix(o, b, 0, 1); DSP.mix(o, b, 0.26 * sr, 0.7); return DSP.norm(o, 0.75); }],
  pickup: [2, sr => { const o = DSP.arr(sr, 0.35); DSP.mix(o, sN(sr, 0.15, { type: 'bp', f0: 800, f1: 2000, q: 0.9, decay: 0.05, attack: 0.02 }), 0, 0.5); DSP.mix(o, sM(sr, 0.15, [[1700, 0.025, 1], [2650, 0.02, 0.7], [420, 0.035, 0.6]]), 0.09 * sr, 0.8); return DSP.norm(o, 0.65); }],
  zoom: [1, sr => { const o = DSP.arr(sr, 0.1); DSP.mix(o, sM(sr, 0.05, [[2600, 0.012, 1], [4100, 0.008, 0.5]]), 0, 0.8); DSP.mix(o, sN(sr, 0.04, { type: 'bp', f0: 3000, q: 1.5, decay: 0.01 }), 0, 0.4); return DSP.norm(o, 0.45); }],
  squelch: [1, sr => DSP.norm(sN(sr, 0.18, { type: 'bp', f0: 1800, q: 0.8, hold: 0.11, decay: 0.015 }), 0.28)],
  deny: [1, sr => DSP.norm(sM(sr, 0.25, [[440, 0.12, 1], [880, 0.08, 0.3]]), 0.3)],
  // 買子彈:子彈盒裡的彈殼碰撞聲 + 一發一發壓進彈匣的「喀、喀」聲 + 拍彈匣
  ammoLoad: [3, sr => {
    const o = DSP.arr(sr, 1.45);
    for (let k = 0; k < 14; k++) DSP.mix(o, sM(sr, 0.06, [[rand(4200, 6800), 0.012, 1], [rand(7000, 9500), 0.008, 0.6]]), rand(0, 0.2) * sr, rand(0.15, 0.4));
    DSP.mix(o, sN(sr, 0.2, { type: 'bp', f0: 2500, q: 0.9, decay: 0.06, attack: 0.01 }), 0.02 * sr, 0.25);
    for (let k = 0; k < 7; k++) {
      const t = 0.27 + k * rand(0.12, 0.14), up = 1 + k * 0.035;
      DSP.mix(o, sN(sr, 0.04, { type: 'bp', f0: 1700 * up, f1: 900 * up, q: 1.6, decay: 0.012, attack: 0.002 }), t * sr, 0.45);
      DSP.mix(o, sM(sr, 0.06, [[2650 * up, 0.011, 1], [4150 * up, 0.008, 0.6], [1350 * up, 0.016, 0.5]]), (t + 0.018) * sr, 0.9);
      DSP.mix(o, sN(sr, 0.04, { type: 'lp', f0: 320, decay: 0.012 }), (t + 0.018) * sr, 0.35);
    }
    const tm = 1.26;
    DSP.mix(o, sN(sr, 0.02, { type: 'hp', f0: 2500, decay: 0.003 }), tm * sr, 0.5);
    DSP.mix(o, sM(sr, 0.15, [[1700, 0.025, 1], [2650, 0.02, 0.7], [4300, 0.012, 0.5], [420, 0.035, 0.7]]), tm * sr, 0.9);
    return DSP.norm(o, 0.8);
  }],
  pump: [2, sr => { const o = DSP.arr(sr, 0.4); DSP.mix(o, sN(sr, 0.09, { type: 'bp', f0: 900, f1: 2000, q: 1.8, decay: 0.05, attack: 0.02 }), 0, 0.6); DSP.mix(o, clack(sr, 0.7, 0.2), 0.08 * sr, 0.9); DSP.mix(o, sN(sr, 0.08, { type: 'bp', f0: 2000, f1: 1000, q: 1.8, decay: 0.04, attack: 0.015 }), 0.16 * sr, 0.5); DSP.mix(o, clack(sr, 0.85, 0.2), 0.23 * sr, 1); return DSP.norm(o, 0.85); }],
  shellIn: [3, sr => { const o = DSP.arr(sr, 0.2); DSP.mix(o, sN(sr, 0.06, { type: 'bp', f0: 1200, f1: 2600, q: 1.5, decay: 0.03, attack: 0.01 }), 0, 0.5); DSP.mix(o, sM(sr, 0.08, [[1900, 0.02, 1], [3100, 0.015, 0.6], [700, 0.025, 0.5]]), 0.05 * sr, 0.8); return DSP.norm(o, 0.7); }],
  boxOpen: [1, sr => clack(sr, 0.75, 0.25)],
  boxClose: [1, sr => clack(sr, 0.65, 0.3)],
  silencer: [1, sr => { const o = DSP.arr(sr, 1.2); for (let k = 0; k < 7; k++) DSP.mix(o, sN(sr, 0.06, { type: 'bp', f0: rand(2500, 4000), q: 2.5, decay: 0.02, attack: 0.01 }), (0.05 + k * 0.13) * sr, 0.5); DSP.mix(o, sM(sr, 0.1, [[3400, 0.02, 1], [5100, 0.015, 0.6]]), 1.0 * sr, 0.8); return DSP.norm(o, 0.6); }],
  burst: [1, sr => DSP.norm(sM(sr, 0.06, [[2800, 0.008, 1], [4600, 0.006, 0.6]]), 0.45)],
  c4beep: [1, sr => { const o = DSP.arr(sr, 0.16); for (let i = 0; i < o.length; i++) { const t = i / sr; o[i] = (Math.sin(TAU * 2200 * t) * 0.8 + Math.sin(TAU * 4400 * t) * 0.25) * Math.min(1, t / 0.003) * Math.exp(-t / 0.05); } return DSP.norm(o, 0.7); }],
  c4key: [6, sr => { const f1 = pick([697, 770, 852, 941]), f2 = pick([1209, 1336, 1477]), o = DSP.arr(sr, 0.1); for (let i = 0; i < o.length; i++) { const t = i / sr; o[i] = (Math.sin(TAU * f1 * t) + Math.sin(TAU * f2 * t)) * Math.min(1, t / 0.004) * (t < 0.07 ? 1 : Math.exp(-(t - 0.07) / 0.01)); } return DSP.norm(o, 0.45); }],
  c4plant: [1, sr => { const o = DSP.arr(sr, 0.5); DSP.mix(o, sN(sr, 0.2, { type: 'lp', f0: 300, decay: 0.05, attack: 0.002 }), 0, 0.8); DSP.mix(o, clack(sr, 0.9, 0.3), 0.02 * sr, 0.7); DSP.mix(o, sM(sr, 0.3, [[2200, 0.12, 1]]), 0.2 * sr, 0.4); return DSP.norm(o, 0.85); }],
  defuse: [1, sr => { const o = DSP.arr(sr, 0.7); DSP.mix(o, clack(sr, 1.1, 0.2), 0, 0.7); DSP.mix(o, sN(sr, 0.15, { type: 'bp', f0: 1800, f1: 3500, q: 1.5, decay: 0.06, attack: 0.02 }), 0.12 * sr, 0.5); DSP.mix(o, sM(sr, 0.1, [[4200, 0.01, 1], [6300, 0.008, 0.6]]), 0.4 * sr, 0.8); return DSP.norm(o, 0.75); }],
  bombExplode: [1, sr => {
    const o = DSP.arr(sr, 4.5);
    DSP.mix(o, sN(sr, 0.03, { type: 'hp', f0: 1500, decay: 0.003 }), 0, 0.8);
    DSP.mix(o, sN(sr, 3.0, { type: 'lp', f0: 3800, f1: 50, sweep: 1.2, decay: 0.45, attack: 0.001 }), 0, 1);
    DSP.mix(o, sM(sr, 3.0, [[38, 0.8, 1], [61, 0.5, 0.5]], { glide: 2.8, glideT: 0.07 }), 0, 1);
    DSP.mix(o, sN(sr, 4.4, { type: 'lp', f0: 220, f1: 90, decay: 1.4, attack: 0.03 }), 0, 0.8);
    DSP.mix(o, sGR(sr, 3.5, { count: 110, spread: 3, start: 0.2, glen: 0.006, f0: 1200, f1: 6000, pow: 1.4, tail: 1.2 }), 0, 0.25);
    DSP.drive(o, 3.5); DSP.norm(o, 0.99); return DSP.fade(o, sr, 0.4);
  }],
  flashPop: [1, sr => { const o = DSP.arr(sr, 1.2); DSP.mix(o, sN(sr, 0.02, { type: 'hp', f0: 1200, decay: 0.003 }), 0, 1); DSP.mix(o, sN(sr, 0.6, { type: 'lp', f0: 5000, f1: 300, sweep: 0.2, decay: 0.08 }), 0, 0.9); DSP.mix(o, sN(sr, 1.1, { type: 'bp', f0: 3500, q: 0.8, decay: 0.3, attack: 0.02 }), 0.02 * sr, 0.25); DSP.drive(o, 2.5); return DSP.norm(o, 0.95); }],
  smokePop: [1, sr => { const o = DSP.arr(sr, 3.2); DSP.mix(o, sN(sr, 0.15, { type: 'lp', f0: 600, decay: 0.03 }), 0, 0.8); DSP.mix(o, sN(sr, 3.1, { type: 'bp', f0: 2600, f1: 1800, q: 0.7, hold: 1.4, decay: 0.6, attack: 0.15 }), 0.05 * sr, 0.7); return DSP.norm(o, 0.6); }],
};

const Snd = {
  ctx: null, master: null, rev: null, buf: {}, vol: 0.7, mus: null, musVol: 1, voices: 0, ready: false, lp: new V3(), wind: null,
  async boot() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.vol; this.mus = c.createGain(); this.mus.gain.value = this.musVol; this.mus.connect(this.master);   // 配樂走自己的一條,可以單獨調
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.25;
    // 主輸出低通:爆炸/閃光彈後的短暫耳悶
    this.mfl = c.createBiquadFilter(); this.mfl.type = 'lowpass'; this.mfl.frequency.value = 20000; this.mfl.Q.value = 0.5;
    this.master.connect(this.mfl); this.mfl.connect(comp); comp.connect(c.destination);
    // 殘響匯流排:戶外 (長、開闊) 與室內 (短、密) 兩組脈衝響應,依所在環境交叉混合
    this.rev = c.createGain();
    const ro = c.createConvolver(); ro.buffer = this.makeIR(); this.gOut = c.createGain(); this.gOut.gain.value = 0.9; this.rev.connect(ro); ro.connect(this.gOut); this.gOut.connect(this.master);
    const ri = c.createConvolver(); ri.buffer = this.makeRoomIR(); this.gIn = c.createGain(); this.gIn.gain.value = 0; this.rev.connect(ri); ri.connect(this.gIn); this.gIn.connect(this.master);
    const sr = c.sampleRate;
    const mk = arr => { const b = c.createBuffer(1, arr.length, sr); b.getChannelData(0).set(arr); return b; };
    // 優先生成每種聲音的第一個樣本。額外變化分散到空閒時間。
    const extra=[];
    const register=(name,n,make)=>{
      const list=this.buf[name]=[make()]; if(LITE)n=Math.min(n,2);   // 手機:每種聲音少存幾個變化
      for(let i=1;i<n;i++)extra.push(()=>list.push(make()));
    };
    let mark=performance.now();
    const breathe=async()=>{if(performance.now()-mark>18){await new Promise(resolve=>setTimeout(resolve,0));mark=performance.now();}};
    for (const k in GUN_SND) {
      await breathe();
      register('gun_'+k,3,()=>{
        const p=Object.assign({},GUN_SND[k]);
        for(const q of ['bf','of','yf','tf'])p[q]*=rand(.94,1.06);
        return mk(gunRecipe(p)(sr));
      });
    }
    for(const [key,[n,fn]] of Object.entries(SFX)){
      await breathe();
      register(key,n,()=>mk(fn(sr)));
    }
    const more=()=>{
      const start=performance.now();
      while(extra.length && performance.now()-start<5)extra.shift()();
      if(extra.length){
        if(window.requestIdleCallback)window.requestIdleCallback(more);
        else setTimeout(more,60);
      }
    };
    setTimeout(more,150);
    this.windBuf = this.makeWind();
    this.ready = true;
  },
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume(); },
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); },
  // 有人進房的提示音:兩個往上的鈴聲,不經過 3D 定位;同時進來好幾個人只響一次
  chime() {
    const c = this.ctx, now = performance.now(); if (!c || c.state !== 'running' || now - (this.chimeT || -1e4) < 400) return; this.chimeT = now;
    this.setVol(+$('vol').value);
    [[659.3, 0], [987.8, 0.13]].forEach(([f, d]) => { for (const [k, v] of [[1, 0.3], [2, 0.07], [3, 0.025]]) {
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + 0.01 + d; o.frequency.value = f * k;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7 / k); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.75);
    } });
  },
  setMus(v) { this.musVol = v; if (this.mus) this.mus.gain.value = v; },
  setVol(v) { this.vol = v; if (this.master) this.master.gain.value = v; },
  // 室內殘響:密集的早期反射 + 約 0.6 秒的短尾音
  makeRoomIR() {
    const c = this.ctx, sr = c.sampleRate, n = Math.floor(sr * 0.75), b = c.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let y = 0;
      for (let i = 0; i < n; i++) { const t = i / sr, cc = 1 - Math.exp(-TAU * (9000 * Math.exp(-t / 0.25) + 900) / sr); y += cc * (DSP.wn() - y); d[i] = y * Math.exp(-t / 0.1) * Math.min(1, t / 0.004) * 0.6; }
      for (let k = 0; k < 14; k++) { const at = Math.floor(sr * (0.004 + Math.random() * 0.045)), amp = (Math.random() < 0.5 ? -1 : 1) * (0.9 - k * 0.04); for (let i = 0; i < sr * 0.002 && at + i < n; i++) d[at + i] += DSP.wn() * amp * Math.exp(-i / (sr * 0.0005)); }
    }
    return b;
  },
  // 依環境調整:室內殘響、風聲被牆擋住
  setEnv(indoor) {
    if (!this.ready) return; const t = this.ctx.currentTime;
    this.gOut.gain.setTargetAtTime(0.9 * (1 - 0.7 * indoor), t, 0.25); this.gIn.gain.setTargetAtTime(1.5 * indoor, t, 0.25);
    if (this.windG) { this.windG.gain.setTargetAtTime(0.16 * (1 - 0.6 * indoor), t, 0.4); this.windF.frequency.setTargetAtTime(20000 * Math.pow(0.04, indoor), t, 0.4); }
  },
  // 爆炸震波:高頻瞬間消失,幾秒內慢慢恢復
  deafen(k) {
    if (!this.ready || k <= 0.05) return; const f = this.mfl.frequency, t = this.ctx.currentTime;
    f.cancelScheduledValues(t); f.setValueAtTime(Math.max(320, 2600 - 2300 * Math.min(1, k)), t); f.exponentialRampToValueAtTime(20000, t + 1.0 + 3.5 * Math.min(1, k));
  },
  // 戶外殘響:建築牆面的早期反射 + 逐漸變暗的擴散尾音
  makeIR() {
    const c = this.ctx, sr = c.sampleRate, n = Math.floor(sr * 2.4), b = c.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let k = 0; k < 18; k++) {
        const t = rand(0.01, 0.17), at = Math.floor(t * sr), amp = rand(0.25, 0.85) * Math.exp(-t / 0.12);
        let y = 0; const cc = 1 - Math.exp(-TAU * rand(2000, 6000) / sr);
        for (let i = 0; i < sr * 0.006 && at + i < n; i++) { y += cc * (DSP.wn() - y); d[at + i] += y * amp * Math.exp(-i / (sr * 0.0015)); }
      }
      let y1 = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, fc = 7000 * Math.exp(-t / 0.45) + 450, cc = 1 - Math.exp(-TAU * fc / sr);
        y1 += cc * (DSP.wn() - y1);
        d[i] += y1 * 0.4 * Math.exp(-t / 0.55) * Math.min(1, t / 0.03);
      }
    }
    return b;
  },
  // 沙漠風聲 (無縫循環)
  makeWind() {
    const c = this.ctx, sr = c.sampleRate, L = 12, X = 1.5, n = Math.floor(sr * (L + X)), nl = Math.floor(sr * L), b = c.createBuffer(2, nl, sr);
    for (let ch = 0; ch < 2; ch++) {
      const tmp = new Float32Array(n), ph = [Math.random() * TAU, Math.random() * TAU, Math.random() * TAU];
      let l1 = 0, l2 = 0, lo = 0, bd = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, x = DSP.wn();
        const gust = 0.55 + 0.25 * Math.sin(TAU * t / 7.3 + ph[0]) + 0.15 * Math.sin(TAU * t / 2.9 + ph[1]) + 0.05 * Math.sin(TAU * t / 1.3 + ph[2]);
        const c1 = 1 - Math.exp(-TAU * (260 + 180 * gust) / sr); l1 += c1 * (x - l1); l2 += c1 * (l1 - l2);
        const f = 2 * Math.sin(Math.PI * (700 + 400 * gust) / sr); lo += f * bd; const hi = x - lo - 0.08 * bd; bd += f * hi;
        tmp[i] = l2 * gust * 3 + bd * 0.004 * gust * gust;
      }
      const d = b.getChannelData(ch), xn = Math.floor(sr * X);
      for (let i = 0; i < nl; i++) d[i] = tmp[i];
      for (let i = 0; i < xn; i++) { const k = i / xn; d[i] = tmp[i] * k + tmp[nl + i] * (1 - k); }
      DSP.norm(d, 0.5);
    }
    return b;
  },
  // 雙聲道雨幕，零散水滴疊在低沉雨聲上，循環接縫保留底噪。
  makeRain() {
    const c = this.ctx, sr = c.sampleRate, b = c.createBuffer(2, sr * 6, sr);
    for (let ch = 0; ch < 2; ch++) {
      const a = b.getChannelData(ch);
      let low = 0, mid = 0;
      for (let i = 0; i < a.length; i++) {
        const x = DSP.wn();
        low += 0.043 * (x - low); mid += 0.37 * (x - mid);
        a[i] = low * 0.8 + mid * 0.22 + x * 0.035;
      }
      DSP.mix(a, sGR(sr, 6, { count: 240, spread: 5.95, glen: 0.026, f0: 650, f1: 4800, q: 3 }), 0, 0.46);
    }
    return b;
  },
  setRain(on) {
    if (!this.wind || !!this.rain === on) return;
    const c = this.ctx, t = c.currentTime;
    if (on) {
      const src = this.rain = c.createBufferSource(), g = this.rainGain = c.createGain();
      src.buffer = this.rainBuf ||= this.makeRain(); src.loop = true;
      g.gain.value = 0; g.gain.setTargetAtTime(0.69, t, 0.42);
      src.connect(g); g.connect(this.windF); src.start();
    } else {
      this.rainGain.gain.setTargetAtTime(0, t, 0.08);
      this.rain.stop(t + 0.45); this.rain = this.rainGain = null;
    }
  },
  startWind() {
    if (!this.ready || this.wind) return;
    const s = this.ctx.createBufferSource(); s.buffer = this.windBuf; s.loop = true;
    const g = this.windG = this.ctx.createGain(); g.gain.value = 0.16; const f = this.windF = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 20000; s.connect(f); f.connect(g); g.connect(this.master); s.start();
    this.wind = s;
  },
  stopWind() { this.setRain(false); if (this.wind) { try { this.wind.stop(); } catch (e) { /* 忽略 */ } this.wind = null; } },
  listen(cam) {
    if (!this.ready) return;
    const L = this.ctx.listener, p = cam.position; this.lp.copy(p);
    const f = new V3(0, 0, -1).applyQuaternion(cam.quaternion), u = new V3(0, 1, 0).applyQuaternion(cam.quaternion);
    if (L.positionX) {
      L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z;
      L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = u.x; L.upY.value = u.y; L.upZ.value = u.z;
    } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
  },
  // o: {pos, vol, range, curve, rev, air, sos(音速延遲), delay, rate}
  lastSample: Object.create(null),
  groups: Object.create(null),
  play(name, o = {}) {
    if (!this.ready || this.ctx.state !== 'running') return;
    const gb = GOLD.ready ? GOLD.sfx(name) : null, list = this.buf[name];
    if (!gb && !list) return;
    if (gb) return this.playBuf(gb, o);
    const prev = this.lastSample[name], skip = prev != null && list.length > 1;
    let i = Math.floor(Math.random() * (list.length - (skip ? 1 : 0)));
    if (skip && i >= prev) i++;
    this.lastSample[name] = i;
    this.playBuf(list[i], o);
  },
  playBuf(b, o = {}) {
    if (!this.ready || this.ctx.state !== 'running' || !b) return;
    const c = this.ctx;
    let gain = o.vol == null ? 1 : o.vol, delay = o.delay || 0, d = 0;
    if (o.pos && !isFinite(o.pos.x + o.pos.y + o.pos.z)) return;
    if (o.pos) {
      d = this.lp.distanceTo(o.pos);
      if (!isFinite(d)) return;
      gain *= Math.pow(1 / (1 + d / (o.range || 10)), o.curve || 1.6);
      if (gain < 0.004) return;
      if (o.sos !== false) delay += d / 343;
    }
    if (this.voices > 80 && gain < 0.35) return;
    const group = o.group;
    if (group && (this.groups[group] || 0) >= o.limit) return;
    const src = c.createBufferSource(); src.buffer = b;
    src.playbackRate.value = (o.rate || 1) * (1 + (Math.random() * 2 - 1) * (o.jitter == null ? 0.03 : o.jitter));
    let node = src, fc = o.pos && d > 6 ? Math.max(650, 20000 * Math.exp(-(d - 6) / (o.air || 35))) : 20000;
    // 遮蔽:聲源被牆擋住時變小聲、變悶 (只剩繞射過來的低頻)
    if (o.pos && d > 2.5 && o.occ !== false && typeof game !== 'undefined' && game.state !== 'menu' && game.state !== 'boot') {
      const L = this.lp, k = Math.min(0.5, 0.4 / d);
      if (!los(L.x, L.y, L.z, o.pos.x + (L.x - o.pos.x) * k, o.pos.y + 0.25 + (L.y - o.pos.y - 0.25) * k, o.pos.z + (L.z - o.pos.z) * k, true)) { gain *= 0.5; fc = Math.min(fc, Math.max(500, 1700 - d * 14)); }
    }
    if (fc < 19000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = fc; node.connect(f); node = f; }
    const g = c.createGain(); g.gain.value = gain; node.connect(g);
    if (o.pos) {
      const pn = c.createPanner(); pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = 1; pn.rolloffFactor = 0;
      if (pn.positionX) { pn.positionX.value = o.pos.x; pn.positionY.value = o.pos.y; pn.positionZ.value = o.pos.z; } else pn.setPosition(o.pos.x, o.pos.y, o.pos.z);
      g.connect(pn); pn.connect(this.master);
    } else g.connect(this.master);
    const rv = o.rev == null ? 0.12 : o.rev;
    if (rv > 0) { const s = c.createGain(); s.gain.value = rv * (o.pos ? 1 + Math.min(2, d / 35) : 1); g.connect(s); s.connect(this.rev); }
    src.start(c.currentTime + delay); this.voices++;
    if (group) this.groups[group] = (this.groups[group] || 0) + 1;
    src.onended = () => { this.voices--; if (group) this.groups[group]--; };
    return src;
  },
  gun(kind, pos, quiet) {
    if (quiet) this.play('gun_' + kind, pos ? { pos, vol: 0.9, range: 5, curve: 1.8, rev: 0.08 } : { vol: 0.75, rev: 0.06, jitter: 0.02 });
    else this.play('gun_' + kind, pos ? { pos, vol: 1, range: 14, curve: 1.35, rev: 0.32, air: 45 } : { vol: 0.85, rev: 0.28, jitter: 0.02 });
  },
  step(surface, pos, vol, rate = 1) {
    const k = surface === 'wood' ? 'stepWood' : surface === 'metal' ? 'stepMetal' : surface === 'concrete' ? 'stepConcrete' : 'stepSand';
    this.play(k, pos ? { pos, rate, vol: vol || 1, range: 6, curve: 2, rev: 0.04, sos: false } : { vol: vol || 0.3, rev: 0.02, jitter: 0.08 });
  },
};

function radio(text) {
  Snd.play('squelch', { vol: 0.8, rev: 0 });
  setTimeout(() => {
    try {
      if (!window.speechSynthesis) return;
      speechSynthesis.cancel();
      const vb = GOLD.voice(text); if (vb) { Snd.playBuf(vb, { vol: 0.95, rev: 0, jitter: 0 }); return; }
      const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 1.08; u.pitch = 0.75; u.volume = Math.min(1, Snd.vol * 1.2);
      speechSynthesis.speak(u);
    } catch (e) { /* 忽略 */ }
  }, 120);
}

// 解碼音效檔。手機改用一半的取樣率解碼,佔的記憶體也少一半 (播放時瀏覽器會自動換算)
function sndDecode(ab){
  if(LITE)try{const C=window.OfflineAudioContext||window.webkitOfflineAudioContext;return new C(1,1,24000).decodeAudioData(ab);}catch(e){/* 舊版不支援就用一般方式 */}
  return Snd.ctx.decodeAudioData(ab);
}
// 屍潮配樂的兩個聲道分別存放戰鼓與管弦樂，同步循環。
const HordeMusic={
  buffer:null, playing:null, loading:false, retryAt:0,
  file:'',
  // 第三部 (第十七章起) 有自己的一首;換章節時把上一首丟掉,不要同時佔兩份記憶體
  want(){return typeof game!=='undefined' && parseInt(game.zmCh)>=17?'assets/horde-p3-v2.mp3':'assets/horde-v7.mp3';},
  async prepare(){
    const f=this.want();if(this.file!==f){if(this.playing)this.set(false);this.buffer=null;this.file=f;this.retryAt=0;}
    if(this.buffer || this.loading || !Snd.ready || Date.now()<this.retryAt)return;
    this.loading=true;
    try{
      const res=await fetch(f);
      if(!res.ok)throw Error(res.status);
      const b=await sndDecode(await res.arrayBuffer());if(this.file===f)this.buffer=b;
    }catch(err){
      this.retryAt=Date.now()+15000;
      console.warn('屍潮配樂載入失敗',err);
    }finally{this.loading=false;}
  },
  set(on){
    if(!Snd.ready || (!on && !this.playing))return;
    const ctx=Snd.ctx, t=ctx.currentTime;
    if(!on){
      const {source,volume}=this.playing;
      this.playing=null;
      const gain=volume.gain, value=gain.value;
      gain.cancelScheduledValues(t);gain.setValueAtTime(value,t);
      gain.linearRampToValueAtTime(0,t+.13);
      source.stop(t+.14);
      return;
    }
    if(!this.buffer || this.file!==this.want()){this.prepare();return;}
    if(!this.playing){
      const source=ctx.createBufferSource(), split=ctx.createChannelSplitter(2);
      const strings=ctx.createGain(), volume=ctx.createGain();
      source.buffer=this.buffer; source.loop=true;
      source.connect(split);
      split.connect(volume,0);
      split.connect(strings,1); strings.connect(volume);
      strings.gain.value=.90;
      volume.gain.setValueAtTime(0,t);
      volume.gain.linearRampToValueAtTime(this.file.includes('-p3-')?.3:.2,t+.025);
      volume.connect(Snd.mus);
      source.onended=()=>{for(const node of [source,split,strings,volume])node.disconnect();};
      source.start(t);
      this.playing={source,volume,strings,nextUpdate:0};
    }
    const mix=this.playing;
    if(t<mix.nextUpdate || !player)return;
    mix.nextUpdate=t+.2;
    let pressure=0;
    for(const z of actors){
      if(!z.alive || !z.zkind)continue;
      const d=Math.hypot(z.pos.x-player.pos.x,z.pos.z-player.pos.z);
      pressure+=Math.max(0,1-d/20);
    }
    const pinned=player.alive && player.zmPin;
    const intensity=pinned ? 1.48 : .90+.35*Math.min(1,pressure/4);
    mix.strings.gain.setTargetAtTime(intensity,t,pinned ? .055 : .32);
  }
};
