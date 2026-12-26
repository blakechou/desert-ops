'use strict';
// ======================================================================
//  屍潮求生:4~8 名倖存者合作 (真人少於 4 由電腦補滿;超過 4 人難度跟著提高),從起點穿過屍群,經過補給點抵達撤離點,撐到救援抵達
//  普通殭屍成群追人;特殊殭屍:撲咬者 (撲倒壓制)、爆裂者 (爆開噴屍液引來屍群)、
//  酸液者 (遠處吐酸液)、巨屍 (血厚、重拳擊飛)。倒地可用手槍自保,隊友按住 E 救起
//  連線:殭屍是一池固定數量的角色,死了就回收、在看不到的地方重生 (快照照常同步)
// ======================================================================
const isZm = () => game.mode === 'zm';
const ZM_MAPS = ['dust', 'town', 'harbor'];
// 難度:普通殭屍抓一下的傷害、撲咬每下傷害、屍潮數量與間隔、平時遊蕩的數量、巨屍血量倍率、警報要撐的秒數、特殊殭屍重生間隔
const ZM_D = {
  easy: { dmg: 2, pin: 3, horde: 14, gap: [100, 140], amb: 10, bruteHp: 0.7, fin: 35, sp: [40, 60] },
  normal: { dmg: 3, pin: 5, horde: 20, gap: [80, 115], amb: 14, bruteHp: 1, fin: 45, sp: [28, 45] },
  hard: { dmg: 6, pin: 8, horde: 28, gap: [65, 90], amb: 18, bruteHp: 1.5, fin: 55, sp: [20, 32] },
};
const ZM_MAXP = 8;
// 小隊人數:真人少於 4 由電腦補滿,所以最少 4;每多 1 人,屍潮更大更頻繁、特殊殭屍更快回來、巨屍更硬、警報撐更久
const zmN = () => clamp(zmSv().length, 4, ZM_MAXP);
const zmScale = (n = zmN()) => n - 4;
const ZM_DC = {};
function zmD() {
  const e = zmScale(), ez = ZM_CH[ZM.ch] && ZM_CH[ZM.ch].ease || 1, k = (game.diff || 'normal') + e + '/' + ez;
  let B = ZM_D[game.diff] || ZM_D.normal;
  if (ez !== 1 && ZM_DC[k]) return ZM_DC[k];
  if (ez !== 1) { B = Object.assign({}, B, { horde: Math.round(B.horde * ez), gap: B.gap.map(g => Math.round(g / ez)), amb: Math.round(B.amb * ez), sp: B.sp.map(s => Math.round(s / ez)), bruteHp: B.bruteHp * (0.5 + ez * 0.5) * 0.9 }); if (!e) return (ZM_DC[k] = B); }   // 特別長的章節:每一段的壓力小一點
  if (!e) return B;
  return ZM_DC[k] || (ZM_DC[k] = Object.assign({}, B, {
    horde: Math.round(B.horde * (1 + 0.25 * e)), gap: B.gap.map(g => Math.round(g / (1 + 0.1 * e))), amb: Math.round(B.amb * (1 + 0.2 * e)),
    bruteHp: B.bruteHp * (1 + 0.25 * e), fin: B.fin + 5 * e, sp: B.sp.map(s => Math.round(s / (1 + 0.15 * e))),
  }));
}
// 給畫面看的:難度提高了多少 (以屍潮數量計)
const zmScaleTxt = n => n > 4 ? '屍潮 +' + (n - 4) * 25 + '%' : '';
const ZK = {
  common: { name: '殭屍', hp: 50, run: 5.6, walk: 1.0, reach: 1.4, rate: 1.0, wid: '抓咬', skins: [] },
  leaper: { name: '撲咬者', hp: 250, run: 6.6, walk: 2.5, reach: 1.4, rate: 0.9, wid: '撲咬', skin: 0 },
  bloater: { name: '爆裂者', hp: 60, run: 3.0, walk: 1.2, reach: 2.0, rate: 1.2, wid: '屍液', skin: 0 },
  spitter: { name: '酸液者', hp: 120, run: 5.0, walk: 1.6, reach: 1.4, rate: 1.0, wid: '酸液', skin: 0 },
  screamer: { name: '尖叫者', hp: 90, run: 6.2, walk: 1.5, reach: 1.4, rate: 1.0, wid: '抓咬', skin: 0 },
  shocker: { name: '電擊者', hp: 160, run: 5.3, walk: 1.4, reach: 1.4, rate: 1.0, wid: '電擊', skin: 0 },
  brute: { name: '巨屍', hp: 3200, run: 5.9, walk: 3.0, reach: 2.4, rate: 1.5, wid: '巨屍重拳', skin: 0 },
};
// 普通殭屍的變種:防暴屍 (正面有防彈護具,要打背後或腿)、爬行者 (腿斷了在地上爬)、狂奔者 (跑很快但比較脆)
const ZV = { riot: { name: '防暴屍', hp: 110, run: 5.0 }, crawler: { name: '爬行者', hp: 50, run: 3.4 }, runner: { name: '狂奔者', hp: 40, run: 7.4 } };
const ZM_SPECIALS = ['leaper', 'bloater', 'spitter', 'screamer', 'shocker'];
const ZM_HEAL_T = 4, ZM_REV_T = 4, ZM_KITMAX = 3, ZM_ACT_T = 2;
const ZM_TIER = [['m3', 'ump45', 'p90'], ['ak47', 'm4a1', 'xm1014', 'scout'], ['m249', 'awp', 'sg552', 'aug']];
const ZM = { pts: [], stage: 0, finEnd: 0, finT0: 0, cpT: 0, hordeT: 0, hordeLeft: 0, hordeSpT: 0, hordeSpot: null, hordeSpotT: 0, ambT: 0, spT: {}, spec: {}, brute: null, brute1: false, brute2: false, brute3: false, pools: [], spits: [], meshes: [], room: null, win: false, endMsg: '', farT: 0, sirenT: 0 };
const zmSv = () => actors.filter(a => a.team === 'CT' && !a.isHostage);
const zmStanding = s => s.alive && !s.downed && !s.zmPin && !s.zCaged;

// ---------------------------------------------------------------------
//  外觀:殭屍皮膚、衣服沾血 (加在 T 陣營外觀清單後面,選單不會列出;第一次用到才產生貼圖)
// ---------------------------------------------------------------------
{
  const B = SKINS.T.length, PALE = [0.5, 0.5, 0.46], GRAY = [0.45, 0.47, 0.42], BLUE = [0.43, 0.46, 0.49];
  const zs = (o) => { const sk = o.skin || PALE; return Object.assign({ zkind: 'common', face: 'zombie', head: 'none', noVest: true, gore: true, vest: [0.3, 0.3, 0.3], gear: [0.2, 0.18, 0.15], hair: [0.1, 0.09, 0.08], boots: [0.12, 0.1, 0.08], skin: sk }, o, { glove: sk, hat: o.hat || sk }); };
  const pl = c => ({ color: c, plain: true });
  const list = [
    zs({ name: '殭屍 (上班族)', collar: true, tie: true, tucked: true, shirt: pl([0.62, 0.6, 0.52]), pants: pl([0.17, 0.17, 0.2]) }),
    zs({ name: '殭屍 (工人)', shirt: pl([0.22, 0.3, 0.42]), pants: pl([0.26, 0.3, 0.38]), skin: GRAY, hair: [0.3, 0.22, 0.12] }),
    zs({ name: '殭屍 (路人)', shortSleeve: true, shirt: pl([0.48, 0.34, 0.24]), pants: pl([0.3, 0.27, 0.2]), skin: BLUE }),
    zs({ name: '殭屍 (醫護)', shortSleeve: true, shirt: pl([0.42, 0.6, 0.58]), pants: pl([0.4, 0.58, 0.56]), skin: PALE, hair: [0.25, 0.18, 0.1] }),
    zs({ name: '殭屍 (囚犯)', shirt: pl([0.78, 0.4, 0.12]), pants: pl([0.74, 0.38, 0.12]), skin: GRAY, hair: [0.02, 0.02, 0.02] }),
    zs({ name: '殭屍 (病患)', shirt: pl([0.7, 0.74, 0.76]), pants: pl([0.62, 0.66, 0.68]), skin: BLUE, hair: [0.35, 0.33, 0.3] }),
    zs({ name: '殭屍 (警察)', collar: true, tucked: true, shortSleeve: true, shirt: pl([0.13, 0.16, 0.27]), pants: pl([0.1, 0.11, 0.16]), skin: PALE, boots: [0.04, 0.04, 0.04] }),
    zs({ name: '殭屍 (西裝)', collar: true, tucked: true, tie: true, shirt: pl([0.09, 0.09, 0.1]), pants: pl([0.08, 0.08, 0.09]), skin: GRAY, hair: [0.2, 0.2, 0.2] }),
    zs({ name: '防暴屍', zvar: 'riot', shirt: pl([0.1, 0.12, 0.17]), pants: pl([0.09, 0.1, 0.13]), noVest: false, vest: [0.1, 0.1, 0.11], gear: [0.08, 0.08, 0.09], head: 'helmet', hat: [0.1, 0.1, 0.12], skin: BLUE, boots: [0.04, 0.04, 0.04] }),
    zs({ zkind: 'leaper', name: '撲咬者', shirt: pl([0.16, 0.17, 0.19]), pants: pl([0.12, 0.12, 0.14]), skin: [0.42, 0.42, 0.4], head: 'hood', hat: [0.15, 0.16, 0.18], eye: 0xff5030 }),
    zs({ zkind: 'bloater', name: '爆裂者', shirt: pl([0.5, 0.48, 0.32]), pants: pl([0.3, 0.26, 0.2]), skin: [0.52, 0.52, 0.36], scale: [1.38, 1.0, 1.42] }),
    zs({ zkind: 'spitter', name: '酸液者', shirt: pl([0.34, 0.2, 0.3]), pants: pl([0.2, 0.15, 0.2]), skin: [0.48, 0.5, 0.34], hair: [0.35, 0.3, 0.12], eye: 0xb8ff40 }),
    zs({ zkind: 'screamer', name: '尖叫者', shirt: pl([0.76, 0.76, 0.72]), pants: pl([0.6, 0.6, 0.58]), skin: [0.58, 0.58, 0.56], hair: [0.03, 0.03, 0.03], eye: 0xffffff }),
    zs({ zkind: 'shocker', name: '電擊者', shirt: pl([0.1, 0.11, 0.13]), pants: pl([0.08, 0.09, 0.11]), skin: [0.36, 0.44, 0.54], hair: [0.02, 0.02, 0.03], eye: 0x70e0ff }),
    zs({ zkind: 'brute', name: '巨屍', shirt: pl([0.48, 0.44, 0.4]), pants: pl([0.22, 0.2, 0.18]), skin: [0.48, 0.44, 0.4], scale: 1.45, eye: 0xff3018 }),
    zs({ zkind: 'brute', zmut: 1, name: '變種巨屍', shirt: pl([0.34, 0.16, 0.14]), pants: pl([0.14, 0.11, 0.09]), skin: [0.6, 0.36, 0.32], hair: [0.05, 0.03, 0.03], scale: 1.8, eye: 0xffa020 }),
  ];
  SKINS.T.push(...list);
  list.forEach((sk, i) => {
    sk.portrait = i % 2 ? 'face_b' : 'face_a';
    sk.stainSeed = 17 * i;
    sk.lip = sk.portrait === 'face_a' ? 27.5 / 42 : 30.5 / 42;
    if (sk.zmut) ZK.mutSkin = B + i; else if (sk.zkind === 'common') ZK.common.skins.push(B + i); else ZK[sk.zkind].skin = B + i;
  });
  ZK.riotSkin = B + list.findIndex(sk => sk.zvar === 'riot');
  ZK.common.skins = ZK.common.skins.filter(i => i !== ZK.riotSkin);
}
const zmScaleOf = sk => !sk || !sk.scale ? 1 : Array.isArray(sk.scale) ? sk.scale[1] : sk.scale;

// ---------------------------------------------------------------------
//  音效:喪屍的嗓音全部來自真人 / 動物錄音 (CC0,見 assets/undead-v1.txt),不用電子合成
//  assets/undead-v1.mp3 是一條音軌,VOX 記錄每段的 [起點, 長度] 秒數
// ---------------------------------------------------------------------
const VOX = {"zGroan":[[0.06,3.0624],[3.1824,3.0914],[6.3338,2.7484],[9.1422,1.6038],[10.8061,3.6363],[14.5024,3.5251],[18.0875,2.9288],[21.0763,3.2528],[24.3891,2.2588]],"zAlert":[[26.7079,1.0905],[27.8585,1.0905],[29.009,1.1086],[30.1776,1.1676],[31.4051,1.2108]],"zAttack":[[32.676,0.8432],[33.5792,1.0323],[34.6715,1.021],[35.7526,0.8432],[36.6558,0.5879],[37.3037,1.0323],[38.396,1.021]],"zDie":[[39.4771,1.1324],[40.6694,1.1895],[41.9189,2.0802],[44.0592,1.1509],[45.2701,1.5494]],"zPain":[[46.8795,0.33],[47.2694,0.4732],[47.8027,0.5794],[48.442,0.573],[49.0751,0.4964]],"zScream":[[49.6315,3.8],[53.4915,3.8],[57.3515,3.8]],"zFar":[[61.2115,3.3702],[64.6417,4.1927],[68.8945,3.4402],[72.3947,3.4478]],"call_leaper":[[75.9025,1.4075],[77.37,1.4075],[78.8375,1.4075]],"zLeap":[[80.305,0.9421],[81.3071,0.9421],[82.3092,0.9421]],"call_bloater":[[83.3112,2.6824],[86.0536,2.0857],[88.1993,2.0868]],"call_spitter":[[90.3461,1.7805],[92.1866,1.7805],[94.0271,1.7805]],"call_screamer":[[95.8675,2.0184],[97.9459,1.8579]],"zShriek":[[99.8638,1.7689],[101.6927,1.5416]],"call_shocker":[[103.2942,2.4634],[105.8176,1.6795],[107.5571,1.8643]],"zZapC":[[109.4813,0.98],[110.5213,0.98]],"call_brute":[[111.5613,3.4644],[115.0858,3.721],[118.8668,3.3677]],"zRoar":[[122.2945,3.3595],[125.714,4.0758]],"zBruteAtk":[[129.8498,1.4349],[131.3447,1.4394],[132.8441,1.4349]],"zSplat":[[134.339,1.7409],[136.1399,1.7409],[137.9408,1.7409]],"zSpit":[[139.7417,0.5527],[140.3544,0.7857],[141.2,0.4694]],"zGore":[[141.7295,0.4095],[142.199,0.3824],[142.6414,0.6651],[143.3665,0.4904],[143.9168,0.5474],[144.5243,0.6666]]};
SFX.zSweep = [4, sr => {
  const a = sN(sr, 0.32, { type: 'bp', f0: 420, f1: 2100, attack: 0.14, hold: 0.14, decay: 0.042 });
  DSP.mix(a, sGR(sr, 0.15, { count: 14, spread: 0.09, glen: 0.018, f0: 800, f1: 3200 }), sr * 0.105, 0.27);
  return DSP.fade(DSP.norm(a, 0.72), sr, 0.03);
}];
SFX.zBite = [4, sr => {
  const a = sN(sr, 0.33, { type: 'lp', f0: 550, f1: 93, attack: 0.002, decay: 0.047 });
  DSP.mix(a, sGR(sr, 0.12, { count: 13, spread: 0.065, glen: 0.009, f0: 1000, f1: 4100, pow: 2 }), 0, 0.72);
  DSP.mix(a, sGR(sr, 0.26, { count: 25, spread: 0.19, glen: 0.034, f0: 280, f1: 1170, q: 3, tail: 0.14 }), sr * 0.035, 0.65);
  return DSP.norm(a, 0.9);
}];
SFX.zAcid = [1, sr => { const o = DSP.arr(sr, 1.2); DSP.mix(o, sGR(sr, 1.1, { count: 60, spread: 1, glen: 0.02, f0: 600, f1: 2600 }), 0, 1); DSP.mix(o, sN(sr, 1.1, { type: 'hp', f0: 3000, decay: 0.5 }), 0, 0.4); return DSP.norm(o, 0.7); }];
// 機械式防空警報:馬達帶動的轉子切過氣孔,慢慢爬升再滑落,低沉帶顫,像從城裡遠處傳來
SFX.zAlarm = [1, sr => {
  const D = 4.6, a = DSP.arr(sr, D); let p1 = 0, p2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < a.length; i++) {
    const t = i / sr, k = 0.5 - 0.5 * Math.cos(Math.min(1, t / 3.1) * Math.PI * (t < 3.1 ? 1 : 1)), f = 215 + 235 * k - 120 * Math.max(0, t - 3.1) / 1.5 + 1.6 * Math.sin(t * 31);
    p1 += f / sr; p2 += f * 1.2 / sr;
    const s1 = (p1 % 1) * 2 - 1, s2 = (p2 % 1) * 2 - 1, w = (s1 * 0.62 + s2 * 0.44) * (1 + 0.07 * DSP.wn());
    const c = 1 - Math.exp(-TAU * (900 + 900 * k) / sr); y1 += c * (w - y1); y2 += c * (y1 - y2);
    a[i] = y2 * Math.min(1, t / 0.5, (D - t) / 1.3);
  }
  return DSP.norm(a, 0.8);
}];
SFX.zDoor = [1, sr => { const o = DSP.arr(sr, 1.2); DSP.mix(o, sM(sr, 1.1, [[92, 0.35, 1], [180, 0.25, 0.6], [410, 0.12, 0.4], [1230, 0.05, 0.2]]), 0, 1); DSP.mix(o, sN(sr, 0.3, { type: 'lp', f0: 700, decay: 0.08, attack: 0.002 }), 0, 0.8); return DSP.norm(o, 0.95); }];
// 依角色存活狀態觸發,連線客人與主機共用,不額外傳送音訊事件。
const InfectedAudio = {
  kinds: ['leaper', 'bloater', 'spitter', 'screamer', 'shocker', 'brute'],
  live: new Set(), all: new Set(), queue: [], sources: new Set(), ready: false,
  next: 0, retry: 0, loading: false,
  async prepare() {
    if (!Snd.ready || this.loading || this.ready || Date.now() < this.retry) return;
    this.loading = true;
    try {
      const res = await fetch('assets/undead-v1.mp3');
      if (!res.ok) throw Error(res.status);
      const bank = await Snd.ctx.decodeAudioData(await res.arrayBuffer()), sr = bank.sampleRate, src = bank.getChannelData(0);
      for (const k in VOX) Snd.buf[k] = VOX[k].map(([at, len]) => {
        const i = Math.round(at * sr), n = Math.round((len + 0.03) * sr), c = Snd.ctx.createBuffer(1, n, sr);
        c.getChannelData(0).set(src.subarray(i, i + n)); return c;
      });
      this.ready = true;
    } catch (err) {
      this.retry = Date.now() + 15000;
      console.warn('喪屍叫聲載入失敗', err);
    } finally { this.loading = false; }
  },
  clear() {
    this.live.clear(); this.all.clear(); this.queue.length = 0; this.next = 0;
    for (const source of this.sources) { try { source.stop(); } catch (e) { /* 已結束 */ } }
    this.sources.clear();
  },
  voice(a, name, o) {
    const pos = a.pos.clone(); pos.y += a.zCrawl ? 0.4 : 1.45 * (a.zScale || 1);
    const src = Snd.play(name, Object.assign({ pos }, o));
    if (src) { this.sources.add(src); src.addEventListener('ended', () => this.sources.delete(src), { once: true }); }
    return src;
  },
  tick() {
    if (game.state !== 'live') { this.clear(); return; }
    if (!this.ready) this.prepare();
    for (const a of actors) {
      if (!a.zkind) continue;
      if (!a.alive) {
        // 死亡:最後一口氣。爆頭、斷頭就發不出聲音
        if (this.all.delete(a) && !a.deathHS && !(a.zDamage && !a.model.userData.head.visible) && nearCam(a.pos, 30) && Math.random() < 0.75)
          this.voice(a, a.zkind === 'brute' ? 'zRoar' : 'zDie', { vol: 0.8, range: 7, curve: 1.5, rate: a.zkind === 'brute' ? 0.85 : 1, jitter: 0.09, rev: 0.12, group: 'zDie', limit: 3 });
        if (this.live.delete(a)) this.queue = this.queue.filter(z => z !== a);
        continue;
      }
      this.all.add(a);
      if (a.zkind === 'common' || this.live.has(a)) continue;
      this.live.add(a); this.queue.push(a);
    }
    if (!this.ready || !this.queue.length || Snd.ctx.state !== 'running' || Snd.ctx.currentTime < this.next) return;
    // 特殊感染者出場:只有牠自己的叫聲,從所在位置傳來
    const a = this.queue.shift();
    this.voice(a, 'call_' + a.zkind, { vol: 1.15, range: a.zkind === 'brute' ? 95 : 60, curve: 1, air: 90, jitter: 0.04, occ: false, sos: false, rev: 0.34 });
    this.next = Snd.ctx.currentTime + 1.6;
    a.zCallAt = game.time + 5;
  }
};
function zmSnd(a, name, vol = 0.8, range = 9) {
  if (!nearCam(a.pos, range * 6)) return;
  const chatter = name === 'zGroan' || name === 'zAlert', close = nearCam(a.pos, 7);
  const group = chatter ? 'groans' : name === 'zAttack' || name === 'zSweep' ? name : null;
  const rate = a.zkind === 'brute' ? 0.95 : a.zkind === 'leaper' ? 1.12 : 0.91 + 0.18 * ((a.zSeed || 0) % 1);
  const pos = a.pos.clone(); pos.y += a.zCrawl ? 0.45 : a.zkind === 'brute' ? 2 : 1.5;
  if (chatter && a.zkind !== 'common') {
    if (game.time < (a.zCallAt || 0) || InfectedAudio.queue.includes(a)) return;
    a.zCallAt = game.time + 5;
    Snd.play('call_' + a.zkind, { pos, vol: vol * 0.8, range: 14, air: 26, jitter: 0.07, group: 'infectedCalls', limit: 2, rev: 0.2 });
    return;
  }
  if (a.zkind === 'brute' && name === 'zAttack') name = 'zBruteAtk';
  Snd.play(name, { pos, vol, range, curve: 1.5, air: 18, rev: close ? 0.07 : 0.19,
    rate: group ? rate : 1, group, limit: close ? 5 : 3 });
}
function zmAttackSound(z) {
  if (!z.zBite && !z.zPin) zmSnd(z, 'zSweep', 0.44, 5);
  if (z.zkind === 'brute' || Math.random() < 0.66) zmSnd(z, 'zAttack', 0.74, 8);
}
function zmContactSound(z, victim, bite) {
  const self = victim === player;
  if (!self && !nearCam(victim.pos, 12)) return;
  const pos = victim.pos.clone(); pos.y += 1.1;
  Snd.play(bite ? 'zBite' : 'impFlesh', { pos: self ? null : pos, vol: self ? 0.91 : 0.52,
    range: 4, rate: z.zkind === 'brute' ? 0.61 : bite ? 1 : 0.84, rev: 0.035, jitter: 0.08 });
}


// ---------------------------------------------------------------------
//  角色:倖存者 (CT) + 殭屍池 (T)
// ---------------------------------------------------------------------
function zmMake(kind, zvar) {
  const K = ZK[kind], skin = zvar === 'riot' ? ZK.riotSkin : kind === 'common' ? pick(K.skins) : K.skin;
  const a = makeActor(zvar ? ZV[zvar].name : K.name, 'T', true, skin);
  zmInitLook(a, skin); a.zBornVar = zvar || ''; a.squad = 100; a.model.visible = false; a.weapons = [null, null, null, null, null];
  actors.push(a); return a;
}
// 依外觀設定殭屍種類與體型 (主機和客人都用這個,結果一致)
function zmInitLook(a, skin) {
  const sk = SKINS.T[skin], sc = sk.scale;
  a.zkind = sk.zkind; a.zMut = !!sk.zmut; a.zScale = zmScaleOf(sk); a.zW = Array.isArray(sc) ? sc[0] : a.zScale; a.zVar = sk.zvar || '';
}
// 編號決定的個性 (主機和客人一致):種子、手勢
function zmInitSeed(a, n = a.nid | 0) {
  a.zSeed = n * 7.31 + 3.7;
  a.zPose = a.zkind === 'brute' ? 0 : a.zkind !== 'common' ? 0 : (n * 5 + 1) % 4;
}
function zmSetupActors() {
  const names = shuffle(BOT_NAMES.slice()), hum = [{ me: 1 }];
  if (NET.host) for (const m of NET.members) if (m.ok) hum.push({ m });
  const pskin = game.skin >= 0 && game.skin < 4 ? game.skin : Math.floor(Math.random() * 4);
  for (let i = 0; i < clamp(hum.length, 4, ZM_MAXP); i++) {
    const h = hum[i]; let a;
    if (h && h.me) a = player = makeActor(NET.active ? NET.name : '你', 'CT', false, pskin);
    else { const cn = ZMC.carry && ZMC.carry[i] && ZMC.carry[i].name; a = makeActor(cn || names.pop() || 'Bot' + i, 'CT', true, i % 4); if (h) a.reservedFor = h.m; }
    a.squad = 0; actors.push(a);
  }
  const e = zmScale(clamp(hum.length, 4, ZM_MAXP)), nC = typeof TOUCH !== 'undefined' && TOUCH.on ? 26 + 3 * e : 36 + 5 * e + (zmCh().siege ? 18 : 0);   // 人多,同時在場的殭屍也多
  for (let i = 0; i < nC; i++) zmMake('common', i % 9 === 4 ? 'riot' : i % 9 === 7 ? 'crawler' : i % 9 === 2 ? 'runner' : '');
  for (const k of ZM_SPECIALS.concat('brute')) ZM.spec[k] = zmMake(k);
  ZM.brute = ZM.spec.brute; ZM.mut = zxMakeMut();
  NET.number();
  for (const a of actors) { a.skill = DIFF[game.diff]; a.alive = false; if (a.zkind) zmInitSeed(a); }
  return pskin;
}
function zmLoadout(a, prim) {
  a.weapons = [null, null, null, null, null];
  giveWeapon(a, 'knife'); const pw = giveWeapon(a, 'usp'); pw.res = 120;
  if (prim) { const w = giveWeapon(a, prim); w.res = (w.def.mag || 30) * 5; }
  a.nades = { he: 1, flash: 0, smoke: 0 }; a.nadeSel = 'he'; syncNades(a);
  a.armor = 0; a.helmet = false; a.hasKit = false; a.money = 0; a.zKits = 1;
  a.slot = prim ? 0 : 1; a.lastSlot = 1;
}
function zmSpawnSurv(a, x, z, yaw, hp, prim) {
  const y = topGround(x, z);
  a.pos.set(x, y, z); a.vel.set(0, 0, 0); a.tp = (a.tp | 0) + 1; a.inp = null; a.yaw = yaw; a.pitch = 0; a.punchP = a.punchY = 0;
  a.hp = hp; a.alive = true; a.downed = false; a.crouch = false; a.height = STAND_H; a.eyeH = STAND_EYE; a.onGround = true; a.drop = null;
  a.reloading = false; a.zoom = 0; a.nextFire = 0; a.switchEnd = 0; a.silEnd = 0; a.accum = 0; a.deathT = 0; a.sched = []; a.burstQueue = 0;
  a.blindUntil = 0; a.planting = null; a.target = null; a.targetVis = false; a.path = null; a.goals = []; a.holdUntil = 0; a.curGoal = null; a.pickGoal = null; a.order = null;
  a.zCaged = null; a.zmPin = null; a.zHeal = 0; a.zHealOn = null; a.zAct = 0; a.zCan = null; a.zCanGoal = null; a.zAboard = false; a.zDowns = 0; a.zBile = 0; a.zBleed = 0; a.revivedBy = null; a.reviving = null; a.downEnd = 0; a.downBy = null;
  if (prim !== undefined) zmLoadout(a, prim);
  a.model.visible = a !== player; a.model.position.copy(a.pos); a.model.rotation.set(0, a.yaw, 0);
  switchSlot(a, bestSlot(a), true);
  if (a === player) { resetSpectator(); $('deadInfo').classList.add('hide'); VM.setSil(false); }
}

// ---------------------------------------------------------------------
//  路線:起點 → 前進點 → 補給點 1 → 警報點 (撐到警報停) → 前進點 → 補給點 2 → 安全屋
//  點從地圖的具名位置與路網挑,每段 32~80 m,後面的點不會落在前面走過的路上
// ---------------------------------------------------------------------
// 章節:每章有自己的路線、任務、過場與結局
//  done:抵達 / 完成時的大字與說明 ({next} 會換成下一步目標)
const ZM_CH = {
  1: {
    map:'dust', atmos:'dusk', cineT:'truck', next:'2',
    tag:'第一章', name:'熄燈令', start:'隔離營南門', end:['end','西區掩體'], win:'熄燈，保持安靜。',
    route:[['key','東哨值勤桌'],['cp','檢疫棚'],['lights','探照燈陣列'],['alarm','升降機控制箱'],['radio','北牆電台'],['cp','野戰醫護站']],
    story:[
      null,
      {goal:'沿東側車道找到失守的哨站', act:'取下哨兵的識別卡', done:['哨兵的最後一筆紀錄','「牠們不追人，牠們追的是影子。把檢疫棚後面的燈關了。」']},
      {goal:'穿過雙門，進檢疫棚補給',done:['隔離名單','最後四張床，寫著你們的名字。名單上已經蓋了死亡章。']},
      {goal:'沿東牆找到三座聯動探照燈',done:['營地陷入黑暗','牆上的人影消失了。升降機底下卻傳來了撞擊聲。']},
      {goal:'啟動升降機，守住東北平台',act:'升起通訊天線',on:['天線卡在半空','馬達還要轉 {s} 秒。守住平台，留意兩側入口！'],off:['接收到求救頻道','穿過北牆缺口，去電台回話。']},
      {goal:'穿過北牆，回覆求救訊號',act:'接通北牆電台',done:['「收到，天亮後到城裡匯合。」','你放下話筒，裡面卻還有你的聲音。然後是三聲敲擊。','#a6d8ff']},
      {goal:'往西通過雙門，到醫護站拿補給',done:['醫護帳篷','護士把鑰匙留在門上。先把人帶進掩體。']},
      {goal:'全員進入西區掩體，清空屋內後按 E 關安全門'},
    ],
    cine:['感染第 3 天，日落前十二分鐘。','「車燈關掉！哨塔上那個人，剛才已經死過一次了。」'],
    intro:'沿東側車道去哨站。熄滅探照燈，今晚只能躲進西區掩體。',
  },
  2: {
    map:'dust', atmos:'dawn', cineT:'pan', fromRoom:true, next:'2b', seamless:true,
    tag:'第二章', name:'空頻道', start:'西區掩體', end:['exit','南側逃生口'], win:'離開隔離營',
    route:[['cp','地下車庫'],['key','廢棄調度亭']],
    story:[null,
      {goal:'沿西側下穿道撤到地下車庫',done:['有人把收音機留在車庫','每隔幾秒就有人在報你的位置。調度亭還有一把後門鑰匙。']},
      {goal:'到調度亭取得車道鑰匙',act:'拿走車道鑰匙',done:['調度員的字條','「只有短促的三聲鈴是真的。聽見自己說話，千萬別回答。」']},
      {goal:'在南側逃生口集合，等所有生還者到齊'},
    ],
    cine:['天亮了。門外沒有腳印。','「那三聲是從掩體裡面傳來的。快走！」'],
    intro:'由西線下穿道離開營地，穿過城鎮找回救援頻道。',
  },
  '2b': {
    map:'town', atmos:'dawn', cineT:'fade', next:'3',
    tag:'第二章', name:'空頻道', start:'西城入口', end:['heli','屋外停機坪'], win:'搭上救援二號',
    route:[['cp','運河麵包店'],['fuel','噴泉發電站'],['tune','教堂中繼站'],['radio','修道院花園'],['cp','坡道急救站']],
    story:[null,
      {goal:'沿西邊階梯巷走到運河麵包店',done:['今天的麵包還是熱的','櫃檯壓著鎮公所的通知。廣播系統改用噴泉廣場的備用電源。']},
      {goal:'到噴泉廣場，找回四桶燃料',done:['街上的喇叭同時響了','雜訊蓋住了求救聲。去教堂中繼站鎖定頻道。']},
      {goal:'經上坡巷或花園，到教堂廣場調頻',done:['救援二號，聽見了嗎？','三聲鈴。這次是活人。去修道院花園的發話機回覆。']},
      {goal:'到花園呼叫救援二號',act:'確認直升機接應',done:['「在北面的空地等我。」','駕駛說只有一個人，背景卻有兩個人在呼吸。']},
      {goal:'沿坡道街補給，準備守住停機坪',done:['急救站','駕駛要求先打信號。他沒說自己被咬了多久。']},
      {goal:'在停機坪發出信號，守到直升機降落',act:'發出接應信號'},
    ],
    intro:'沿西側階梯巷找麵包店，繞過失守的大街。',
  },
  3: {
    map:'harbor', atmos:'storm', cineT:'pilot', wreck:true, next:'4',
    tag:'第三章', name:'黑潮倒灌', start:'墜機卸貨道', end:['boat','南岸巡邏艇'], win:'離開淹水港區',
    route:[['cp','鐵路調車場'],['valve','排水泵群'],['fuse','中央倉庫'],['alarm','吊車操控台'],['key','冷藏市場'],['cp','西側棧橋']],
    story:[null,
      {goal:'離開殘骸，沿鐵路進入調車場',done:['港區防汛警報','抽水泵過載，地下倉庫正在進水。去貨櫃堆場調整壓力。']},
      {goal:'穿過堆場，重新分配泵壓',done:['水位開始下降','抽水聲停了。貨櫃裡的敲擊聲卻越來越密。']},
      {goal:'從北巷進入倉庫，裝回三枚保險絲',done:['吊車通電','通往冷藏市場的貨道上，吊著一只不停搖晃的貨櫃。']},
      {goal:'穿過倉庫南門，啟動碼頭吊車',act:'升起貨櫃',on:['有人在貨櫃裡！','吊索還要拉 {s} 秒。別讓屍群從堆場包圍你們。'],off:['吊索停了','沿海側貨道往西，進冷藏市場找船鑰匙。']},
      {goal:'去冷藏市場拿船鑰匙',act:'取出巡邏艇鑰匙',done:['鑰匙上掛著飯店行李牌','「霧港大飯店，凌晨兩點十三分退房。」收音機裡響起地鐵的報站鈴。']},
      {goal:'繞到西側棧橋做最後補給',done:['海上只剩一盞燈','碼頭快要被淹沒了。沿岸找巡邏艇。']},
      {goal:'發動巡邏艇，抵擋引擎聲引來的屍群',act:'發動引擎'},
    ],
    cine:['救援二號飛入暴風雨。駕駛的袖口一直在滴血。','「鬆手！下面是港口……抓緊！」'],
    intro:'穿過鐵路調車場，排水、恢復供電，再往南岸逃生。',
  },
  4: {
    map:'portcity', atmos:'dawn', cineT:'dock', dock:true, gate:true, next:'5',
    tag:'第四章', name:'無人退房', start:'渡輪碼頭', end:['train','末班車月台'], win:'末班車已離站',
    route:[['radio','海濱失物台'],['cp','封鎖漁市場'],['guest','霧港大飯店'],['key','中庭寄物處'],['alarm','電車總站'],['cp','舊城廣場']],
    story:[null,
      {goal:'沿海堤到失物台，播放留言',act:'播放最後一則留言',done:['「請替我保管行李。」','留言來自飯店夜班站長。那把車站鑰匙，沒跟他一起上船。']},
      {goal:'穿過連環車禍旁的漁市場',done:['魚攤上的交班單','站長住在霧港大飯店。從市場後巷進去。']},
      {goal:'在飯店查明站長的房號，取回寄物牌',done:['寄物牌上有一行刻字','「中庭等我，別坐最後一班。」背後印著你們四個人的名字。']},
      {goal:'穿過後門，去中庭領取車站鑰匙',act:'打開寄物櫃',done:['總站鑰匙','遠處電車的鈴聲響了三次。沿軌道繞過出軌車廂。']},
      {goal:'到電車總站升起鐵捲門',act:'啟動總站電源',on:['整條街都亮了','守住總站 {s} 秒，等鐵捲門升起！'],off:['北大道已開放','沿階梯走上舊城廣場。']},
      {goal:'前往舊城廣場補給',done:['末班車公告','02:13，北環站。有人把所有回程時刻都刮掉了。']},
      {goal:'沿地鐵站街下樓，呼叫末班車',act:'按下月台呼叫鈕'},
    ],
    cine:['霧港的燈還亮著。旅館每天都有人入住。','「渡輪的名冊上，沒有一個人退房。」'],
    intro:'沿海堤找失物台。循著行李牌，查清末班車的來歷。',
  },
  5: {
    map: 'tunnel', atmos: 'underground', cineT: 'tunnel', near: true, gate: true, shock: true, next: '6',
    tag: '第五章', name: '末班回音', start: '迫停列車', end: ['end','西岔警衛室'], win: '西岔警衛室已封閉',
    route: [['cp','檢修庫'],['switch','配電室'],['alarm','防爆門'],['cp','北環站票廳'],['signal','一號月台行控台'],['code','樓梯門禁'],['cp','B2 二號線'],['radio','軌旁通話機']],
    story: [
      null,
      { goal:'沿翻覆車廂旁的窄道進檢修庫', done:['站務日誌　02:13','「地面出口全部封死。末班車已經開走了，為什麼月台上還有人在敲窗？」'] },
      { goal:'進配電室，分頭接通三組斷路器', done:['備用電源接通','防爆門有電了。門後的廣播一直在報同一班車。'] },
      { goal:'啟動防爆門，守住檢修庫', act:'啟動防爆門', on:['門軸卡住了','再守 {s} 秒。別讓牠們從倉庫繞到背後！'], off:['防爆門升起','沿軌道穿過維修隧道，進入北環站票廳。'] },
      { goal:'沿維修軌道進入 B1 票廳', done:['北環轉乘站　02:13','廣播又響了。「請乘客趕快上車。」月台上那列車，車門焊死了。'] },
      { goal:'走東廊或西廊，到一號月台行控台', done:['找到末班車的值勤記錄','「別等車。西岔還有一間警衛室，從票廳另一端下 B2。」'] },
      { goal:'回票廳東側，解除 B2 門禁', done:['下行樓梯已開','樓下傳來三聲敲擊。你們停下來，它也跟著停了。'] },
      { goal:'沿黃色階梯下到 B2 二號線', done:['二號線　停駛中','牆上的通話機亮著。電纜一路伸向西岔。'] },
      { goal:'沿二號線往西，接聽軌旁通話機', act:'接聽通話機', done:['「門沒鎖，快進來。」','是你自己的聲音。前面兩條岔軌中間有燈，快跑！'] },
      { goal:'進入兩股岔軌中間的警衛室，全員入內後按 E 關安全門' },
    ],
    cine:['02:13　北環站前，末班車突然失去動力。','「司機呢？……別開那扇門！從旁邊的維修道下車！」'],
    intro:'沿著翻覆車廂旁的窄道前進。找到配電室，恢復車站供電。',
  },
  6:{
    map:'aquarium',atmos:'underground',cineT:'watch',near:true,gate:true,next:'7',
    tag:'第六章',name:'閉館之後',start:'B2 西岔警衛室',end:['end','救生艙氣密室'],win:'氣密室已封閉',
    route:[['radio','西岔值班電話'],['cp','海生館員工入口'],['prism','鯨骨大廳'],['key','冷藏標本庫'],['cp','深水池急救站'],['listen','水下錄音台'],['alarm','隧道防水閘'],['radio','救生艙對講機']],
    story:[null,
      {goal:'從警衛室東門出發，接起岔軌旁的電話',act:'接起值班電話',done:['「請替我辦理退房。」','站長的聲音。背景傳來鯨鳴。沿藍色扶手上樓，找海生館的員工入口。']},
      {goal:'走上岔軌旁的階梯，到員工入口補給',done:['閉館第 19 天','值班簿記著最後四位訪客。每個簽名都是同一個字跡，入館時間都是 02:13。']},
      {goal:'到鯨骨下方，轉動三座稜鏡接通光路',done:['展館的燈亮了','鯨骨在晃。左邊是標本庫，右邊是隔離病房，兩條路都能到冷藏庫。']},
      {goal:'穿過標本庫或病房，拿到冷藏庫的工作證',act:'取下站長的工作證',done:['標本 0213　聲音模仿','「牠會重複溺水者最後一句話。閉館後，請拔掉所有電話。」']},
      {goal:'沿橫廊進入深水觀測池，補給後再靠近玻璃',done:['玻璃裡有人','工作證上的人正浮在水裡。兩支水聽器還通著電，別讓腳步聲蓋過錄音。']},
      {goal:'到觀測池中央，在兩側水聽器分別錄音',done:['錄音比現在早了三分鐘','耳機裡是你們撞門求救的聲音。再抬頭，池子已經空了。']},
      {goal:'啟動防水閘，守住海底隧道入口',act:'啟動緊急排水',on:['玻璃開始裂了','還有 {s} 秒！背靠閘門，別讓牠們從觀測池兩側包過來。'],off:['防水閘已開','穿過藍色隧道，去盡頭的對講機呼叫救生艙。']},
      {goal:'穿過海底隧道，到盡頭呼叫救生艙',act:'呼叫救生艙',done:['「確認，五名乘客。」','只有四個人。別回頭數。下樓，進右邊的氣密室關門！']},
      {goal:'下樓至 B2，所有人進入救生艙氣密室後按 E 關門'}
    ],
    cine:['02:14　西岔警衛室。牆上的鐘終於走了一格。','「那支電話的線斷了。它怎麼還在響？」'],
    intro:'出東門接電話，循藍色扶手進入閉館的海生館。'
  },
  7:{
    map:'ferry',atmos:'sunrise',cineT:'sea',near:true,gate:true,shock:true,next:'8',
    tag:'第七章',name:'最後一班渡輪',start:'船尾甲板',end:['heli','船艏直升機甲板'],win:'霧港號，全員退房',
    route:[['cp','車輛甲板'],['valve','壓艙泵室'],['key','事務長櫃台'],['alarm','艦橋'],['cp','船艏甲板']],
    story:[null,
      {goal:'沿船尾放下的跳板，進入車輛甲板',done:['車輛甲板　06:04','每輛車的鑰匙都還插著，引擎蓋是溫的。廣播：「本船即將靠港，請旅客回到座位。」']},
      {goal:'船身往左舷傾斜，到壓艙泵室把船身調平',done:['船身慢慢扶正','走廊盡頭的服務鈴響了。一聲，兩聲，三聲。']},
      {goal:'穿過事務長大廳，到櫃台替最後一位乘客辦理退房',act:'替站長辦理退房',done:['退房完成　06:13','登記簿最後一行，簽上了站長的名字。第五個聲音輕輕說了聲「謝謝」，然後再也沒有響過。','#ffd9a0']},
      {goal:'穿過客艙走廊上艦橋，拉響汽笛呼叫海巡',act:'拉響汽笛',on:['汽笛聲傳遍整片海面','整艘船的屍群都醒了！守住艦橋 {s} 秒，等海巡回應！'],off:['海巡回應了','「看到你們了。船艏甲板，直升機三分鐘到。」防水門開了。']},
      {goal:'穿過防水門，到船艏甲板做最後補給',done:['船艏甲板','直升機的燈出現在霧港上空。這一次，機上只有駕駛一個人。']},
      {goal:'在直升機甲板點燃信號彈，守到直升機降落',act:'點燃信號彈'},
    ],
    cine:['06:02　救生艙浮出海面。霧散了，霧港就在北邊的海平線上。','「旁邊那艘……是霧港號。渡輪的名冊上，從來沒有人下過船。」'],
    intro:'從船尾跳板登船。找到事務長櫃台，替最後一位乘客辦理退房。'
  },
};
ZM_CH[8] = ZM_CHAPTER_8;   // 設定在 refinery.js
ZM_CH[9] = ZM_CHAPTER_9;   // 設定在 islet.js
ZM_CH[10] = ZM_CHAPTER_10; // 設定在 strait.js
ZM_CH[11] = ZM_CHAPTER_11; // 設定在 yunling.js,纜車與洩洪在 ropeway.js
ZM_CH[12] = ZM_CHAPTER_12; // 設定在 summit.js,失溫、暴風雪、引雷在 blizzard.js
ZM_CH[13] = ZM_CHAPTER_13; // 設定在 jingcheng.js,噪音、鐘聲、歌劇院在 hush.js
ZM_CH[14] = ZM_CHAPTER_14; // 設定在 beian.js,歌聲、探照燈、引船在 siren.js
ZM_CHAPTER_9.next = '10'; ZM_CHAPTER_10.next = '11'; ZM_CHAPTER_11.next = '12'; ZM_CHAPTER_12.next = '13'; ZM_CHAPTER_13.next = '14'; ZM_CHAPTER_14.next = '15';
ZM_CH[15] = ZM_CHAPTER_15; // 設定在 shenting.js,氧氣、進水、注水、反相在 deepsea.js
ZM_CHAPTER_15.next = '16'; ZM_CH[16] = ZM_CHAPTER_16; // 設定在 tuichao.js,回頭浪、爛泥、標本、漲潮在 ebb.js
const zmChOf = k => ZM_CH[k] || ZM_CH[1];
const ZMC = { carry: null, room: null };   // 跨章節延續:倖存者的裝備、第一章的地下掩體位置
const zmBlastN = () => (MAPDEFS[CUR_MAP] || {}).zmBlastName || '坍塌管架';
const ZM_COLL = { fuel: { n: 4, item: '油桶', tgt: '發電機', heavy: true, col: 0xb8241c }, fuse: { n: 3, item: '保險絲', tgt: '配電箱', heavy: false, col: 0xe8c020 }, blast: { n: 3, item: '油桶', tgt: '坍塌管架', heavy: true, col: 0xb8241c }, parts: { n: 4, item: '零件', tgt: '軍用卡車', heavy: true, col: 0x5a6266 } };
const zmEvac = k => k === 'heli' || k === 'boat' || k === 'train' || k === 'truck';
const zmCh = () => zmChOf(ZM.ch);
const ZM_ACTK = { key: 1, alarm: 1, radio: 1, heli: 1, boat: 1, train: 1, truck: 1, bridge: 1, cable: 1, flood: 1, storm: 1, show: 1 };
const zmActText = (P, ing) => { const S = P && zmCh().story[P.i]; return S && S.act ? (ing ? S.act.replace(/^拿起/, '拿取') : S.act) : ''; };
const zmFullRes = (w, s) => s ? 120 : (w.def.mag || 30) * 5;
const zmSegD = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1, k = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L, 0, 1); return Math.hypot(a[0] + dx * k - p[0], a[1] + dz * k - p[1]); };
function zmComp(x, z) { const n = nearestNode(x, z, topGround(x, z)); return n ? n.c : -1; }
function zmBuildRoute(E0, S0) {
  const S = S0 || PTS.tsp, R = ZM.room, E = E0 || [R.ex, R.ez], comp = zmComp(S[0], S[1]);
  // 候選點:地圖具名位置 + 每 10 m 取一個路網點 (要空曠、和起點連通、不在安全屋裡)
  const cand = [];
  for (const k in PTS) if (k !== 'tsp') cand.push(PTS[k]);
  for (const n of NAV.nodes) if (Math.round(n.x) % 10 === 0 && Math.round(n.z) % 10 === 0) cand.push([n.x, n.z]);
  const C = cand.filter(p => !zmInRoomXZ(p[0], p[1], 3) && zmComp(p[0], p[1]) === comp && areaFree(p[0], p[1], 1.2, topGround(p[0], p[1])));
  let best = campaignRoute(S,E,comp), bs = -1e9;
  const FR = (MAPDEFS[CUR_MAP] || {}).zmRoute;   // 線性地圖:路線固定
  if (!best && FR && FR.length === zmCh().route.length + 1) best = FR.map(p => p.slice()).concat([E]);
  for (let tr = 0; tr < (best ? 0 : 500); tr++) {
    const r = [S]; let ok = true;
    for (let k = 0; k < zmCh().route.length && ok; k++) {
      const prev = r[r.length - 1], last = k === zmCh().route.length - 1;
      const opts = C.filter(p => { const d = Math.hypot(p[0] - prev[0], p[1] - prev[1]); if (d < 32 || d > 80) return false; if (r.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 26)) return false; const de = Math.hypot(p[0] - E[0], p[1] - E[1]); return last ? de > 28 && de < 80 : de > 30; });
      if (!opts.length) ok = false; else r.push(pick(opts));
    }
    if (!ok) continue;
    r.push(E);
    let len = 0, bad = 0;
    for (let k = 1; k < r.length; k++) { len += Math.hypot(r[k][0] - r[k - 1][0], r[k][1] - r[k - 1][1]); for (let m = k + 1; m < r.length; m++) if (zmSegD(r[m], r[k - 1], r[k]) < 14) bad++; }
    const sc = len - bad * 400 + rand(0, 40); if (sc > bs) { bs = sc; best = r; }
  }
  if (!best) {      // 找不到就退回舊路線 (包點 → 包點 → 安全屋)
    best = [S].concat(['A', 'B'].map(k => PTS[k]).filter(Boolean), [E]);
    while (best.length < zmCh().route.length + 2) best.splice(best.length - 1, 0, best[best.length - 2]);
  }
  ZM.pts = best.map((p, i) => {
    const C = zmCh(), k = i === 0 ? ['start', C.start] : i === best.length - 1 ? C.end : C.route[i - 1];
    return { x: p[0], z: p[1], kind: k[0], name: k[1] };
  });
  zmPtsInit();
  for (const P of ZM.pts) if (P.act || ZM_COLL[P.kind] || ZM_PUZ[P.kind]) zmActSpot(P);
}
function zmBuildRouteNoRoom(P) {
  ZM.room = { cx: P[0], cz: P[1], ex: P[0], ez: P[1], fake: true };
  zmBuildRoute(); ZM.room = null;
}
function zmPtsInit() {
  // 補給量跟著人數
  ZM.pts.forEach((P, i) => { P.i = i; P.y = P.kind === 'end' && ZM.room ? ZM.room.y : topGround(P.x, P.z); P.kits = Math.round((P.kind === 'end' ? 4 : 8) * zmN() / 4); P.act = !!ZM_ACTK[P.kind] && !(P.kind === 'truck' && zmCh().convoy); if (P.ox == null) { P.ox = P.x; P.oz = P.z; } });
  let cp = 0; for (const P of ZM.pts) if (P.kind === 'cp') P.tier = ++cp;
}

// ---------------------------------------------------------------------
//  安全屋:鋼筋水泥小屋 + 可以開關的鐵門 (關門時門是一塊碰撞方塊)
//  rot 0:門在 -z 面;1:門在 +x 面;2:門在 +z 面;3:門在 -x 面
// ---------------------------------------------------------------------
const ZM_RW = 8.2, ZM_RD = 6.6, ZM_RH = 3.1, ZM_RT = 0.28, ZM_DW = 1.9, ZM_DH = 2.4;
function zmRoomAxes(rot) {   // 門的外側方向 (fx,fz) 與沿牆方向 (sx,sz)
  return [[0, -1, 1, 0], [1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1]][rot];
}
function zmRoomHalf(rot) { return rot % 2 ? [ZM_RD / 2, ZM_RW / 2] : [ZM_RW / 2, ZM_RD / 2]; }
function zmRoomFits(cx, cz, rot) {
  const [hx, hz] = zmRoomHalf(rot), y = topGround(cx, cz), m = 1.6;
  for (let x = cx - hx - m; x <= cx + hx + m + 0.01; x += 1) for (let z = cz - hz - m; z <= cz + hz + m + 0.01; z += 1) {
    if (!isWalkCell(x, z)) return false;
    if (Math.abs(groundAt(x, z, y + 1) - y) > 0.3) return false;
    if (!boxFree(x, z, 0.3, y + 0.1, y + ZM_RH + 0.6)) return false;
  }
  const [fx, fz] = zmRoomAxes(rot), dd = (rot % 2 ? hx : hz);
  for (let k = 1; k <= 4; k++) { const x = cx + fx * (dd + k), z = cz + fz * (dd + k); if (!isWalkCell(x, z) || !areaFree(x, z, 0.8, y)) return false; }
  return { y };
}
function zmFindRoom() {
  const S = PTS.tsp, out = [];
  let far = 0; for (const n of NAV.nodes) far = Math.max(far, Math.hypot(n.x - S[0], n.z - S[1]));
  const st = NAV.step || 2, x0 = MAP.minX + 1, z0 = MAP.minZ + 1;
  for (let k = 0; k < NAV.nodes.length; k += 3) {
    const n = NAV.nodes[k], d = Math.hypot(n.x - S[0], n.z - S[1]);
    if (d < far * 0.55) continue;
    for (const rot of [0, 1, 2, 3]) {
      // 門的中心對齊路網格線,門口一定有路網節點穿過
      const [fx, fz, sx] = zmRoomAxes(rot);
      let cx = n.x, cz = n.z;
      if (sx) cx = x0 + Math.round((cx - x0) / st) * st; else cz = z0 + Math.round((cz - z0) / st) * st;
      const f = zmRoomFits(cx, cz, rot); if (f) out.push({ cx, cz, rot, y: f.y, d });
    }
  }
  out.sort((a, b) => b.d - a.d);
  return out.length ? pick(out.slice(0, 8)) : null;
}
function zmRoomMats() {
  const M = zmMats();
  if (!M.door) {
    const c = makeCanvas(128, 160), g = c.getContext('2d');
    g.fillStyle = '#3a4a3c'; g.fillRect(0, 0, 128, 160);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${90 + Math.random() * 60 | 0},${40 + Math.random() * 30 | 0},20,${Math.random() * 0.25})`; g.fillRect(Math.random() * 128, Math.random() * 160, 2 + Math.random() * 5, 1 + Math.random() * 3); }
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 3; g.strokeRect(6, 6, 116, 148); g.strokeRect(14, 14, 100, 60); g.strokeRect(14, 86, 100, 60);
    g.fillStyle = 'rgba(235,235,220,.85)'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.fillText('安全屋', 64, 54);
    M.door = std({ map: canvasTex(c, { srgb: true, repeat: false }), roughness: 0.55, metalness: 0.55 });
    M.lamp = new THREE.MeshBasicMaterial({ color: 0x8cff9a, toneMapped: false });
    M.lampOff = new THREE.MeshBasicMaterial({ color: 0xff5a40, toneMapped: false });
    M.cot = std({ color: 0x4d5a3c, roughness: 0.9 });
  }
  return M;
}
// 建造 (主機、客人都跑這個):碰撞方塊加進世界,重建碰撞格與路網
function zmBuildRoom(R) {
  const M = zmRoomMats(), [fx, fz, sx, sz] = zmRoomAxes(R.rot), [hx, hz] = zmRoomHalf(R.rot), y = R.y, t = ZM_RT;
  R.boxes = []; R.hx = hx; R.hz = hz;
  const box = (x1, z1, x2, z2, y1, y2, mat, vis = true) => {
    const b = { min: { x: Math.min(x1, x2), y: y1, z: Math.min(z1, z2) }, max: { x: Math.max(x1, x2), y: y2, z: Math.max(z1, z2) }, mat: 'concrete' };
    boxes.push(b); R.boxes.push(b);
    if (vis) { const w = b.max.x - b.min.x, h = y2 - y1, d = b.max.z - b.min.z, cx = (b.min.x + b.max.x) / 2, cy = (y1 + y2) / 2, cz = (b.min.z + b.max.z) / 2, geo = mapGeo(w, h, d, cx, cy, cz, TEXSCALE.concrete || 3, false); geo.translate(cx, cy, cz); const m = zmAddMesh(new THREE.Mesh(geo, mat)); m.castShadow = true; m.receiveShadow = true; }
    return b;
  };
  const wm = MATS.concrete || MATS.wall, X0 = R.cx - hx, X1 = R.cx + hx, Z0 = R.cz - hz, Z1 = R.cz + hz, top = y + ZM_RH;
  // 四面牆 (門那面留一個門洞) + 屋頂
  const walls = [['-z', X0, Z0, X1, Z0 + t], ['+z', X0, Z1 - t, X1, Z1], ['-x', X0, Z0, X0 + t, Z1], ['+x', X1 - t, Z0, X1, Z1]];
  const doorSide = ['-z', '+x', '+z', '-x'][R.rot], half = ZM_DW / 2;
  for (const [side, a, b, c, d] of walls) {
    if (side !== doorSide) { box(a, b, c, d, y, top, wm); continue; }
    if (sx) { box(a, b, R.cx - half, d, y, top, wm); box(R.cx + half, b, c, d, y, top, wm); box(R.cx - half, b, R.cx + half, d, y + ZM_DH, top, wm); }
    else { box(a, b, c, R.cz - half, y, top, wm); box(a, R.cz + half, c, d, y, top, wm); box(a, R.cz - half, c, R.cz + half, y + ZM_DH, top, wm); }
  }
  box(X0 - 0.15, Z0 - 0.15, X1 + 0.15, Z1 + 0.15, top, top + 0.25, wm);
  // 門:鉸鏈在門洞一側,開門時往外轉 100°
  const wallC = sx ? (R.rot === 0 ? Z0 + t / 2 : Z1 - t / 2) : (R.rot === 1 ? X1 - t / 2 : X0 + t / 2);
  const dx = sx ? R.cx : wallC, dz = sx ? wallC : R.cz;
  R.door = { x: dx, z: dz, closed: false, ang: 0 };
  R.door.box = sx ? { min: { x: R.cx - half, y, z: wallC - 0.08 }, max: { x: R.cx + half, y: y + ZM_DH, z: wallC + 0.08 }, mat: 'metal' } : { min: { x: wallC - 0.08, y, z: R.cz - half }, max: { x: wallC + 0.08, y: y + ZM_DH, z: R.cz + half }, mat: 'metal' };
  const hinge = new THREE.Group(); hinge.position.set(dx - sx * half, y, dz - sz * half); hinge.rotation.y = Math.atan2(-sz, sx); R.door.baseY = hinge.rotation.y; R.door.ang = 1.75; hinge.rotation.y -= 1.75;
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(ZM_DW - 0.06, ZM_DH - 0.04, 0.09), M.door); leaf.position.set((ZM_DW - 0.06) / 2, ZM_DH / 2, 0); leaf.castShadow = true; hinge.add(leaf);
  const knob = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.25, 0.14), M.canM); knob.position.set(ZM_DW - 0.25, 1.05, 0); hinge.add(knob);
  zmAddMesh(hinge); R.door.hinge = hinge;
  // 門上方的燈:沒關門紅燈,關上變綠燈
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.14), M.lampOff); lamp.position.set(dx + fx * 0.25, y + ZM_DH + 0.3, dz + fz * 0.25); zmAddMesh(lamp); R.door.lamp = lamp;
  // 室內:行軍床、暖色燈
  const bk = ZM_RD / 2 - 1.25;
  for (const k of [-2.6, -1.4]) { const cot = new THREE.Mesh(new THREE.BoxGeometry(sx ? 0.8 : 1.9, 0.42, sx ? 1.9 : 0.8), M.cot); cot.position.set(R.cx - fx * bk + sx * k, y + 0.21, R.cz - fz * bk + sz * k); cot.receiveShadow = true; zmAddMesh(cot); }
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false })); bulb.position.set(R.cx, top - 0.25, R.cz); zmAddMesh(bulb);
  const pl = new THREE.PointLight(0xffc890, 1.6, 10, 1.6); pl.position.set(R.cx, top - 0.45, R.cz); zmAddMesh(pl);
  // 室內中心 (目標點) 與門外一點
  R.ix = R.cx; R.iz = R.cz; R.ex = R.cx; R.ez = R.cz;
  buildCollisionGrid();
  NAV.nodes = []; NAV.grid = []; buildNav();
}
function zmRemoveRoom() {
  const R = ZM.room; if (!R) return;
  const rm = new Set(R.boxes); if (R.door && R.door.closed) rm.add(R.door.box);
  for (let i = boxes.length - 1; i >= 0; i--) if (rm.has(boxes[i])) boxes.splice(i, 1);
  ZM.room = null;
  buildCollisionGrid(); NAV.nodes = []; NAV.grid = []; buildNav();
}
function zmInRoomXZ(x, z, pad = 0) { const R = ZM.room; return !!R && Math.abs(x - R.cx) < R.hx - ZM_RT + pad && Math.abs(z - R.cz) < R.hz - ZM_RT + pad; }
function zmInRoom(a) { const R = ZM.room; return !!R && zmInRoomXZ(a.pos.x, a.pos.z, -0.15) && Math.abs(a.pos.y - R.y) < 1.5; }
function zmDoorNear(a) { const D = ZM.room && ZM.room.door; return D && Math.hypot(a.pos.x - D.x, a.pos.z - D.z) < 2.1 && Math.abs(a.pos.y - ZM.room.y) < 1.6 ? D : null; }
// 開關門 (只有主機改狀態);門口有人或殭屍擋著就關不上
function zmDoorToggle(a, want) {
  const R = ZM.room, D = R && R.door; if (!D) return false;
  const close = want == null ? !D.closed : !!want; if (close === D.closed) return false;
  if (close) {
    const b = D.box;
    for (const o of actors) if (o.alive && o.pos.x + 0.4 > b.min.x && o.pos.x - 0.4 < b.max.x && o.pos.z + 0.4 > b.min.z && o.pos.z - 0.4 < b.max.z && Math.abs(o.pos.y - R.y) < 1.5) { if (a) hintA(a, '門口有' + (o.zkind ? '殭屍' : '人') + '擋住,關不上', 1.5); return false; }
  }
  zmDoorSet(close, a);
  NET.ev({ t: 'zdr', c: close ? 1 : 0, a: a ? a.nid : -1 });
  return true;
}
function zmDoorSet(close, a) {
  const R = ZM.room, D = R && R.door; if (!D || D.closed === close) return;
  D.closed = close;
  { const i = boxes.indexOf(D.box); if (close && i < 0) boxes.push(D.box); if (!close && i >= 0) boxes.splice(i, 1); buildCollisionGrid(); }
  D.lamp.material = close ? zmRoomMats().lamp : zmRoomMats().lampOff;
  Snd.play('zDoor', { pos: new V3(D.x, R.y + 1.2, D.z), vol: 1, range: 14, curve: 1.3, rev: 0.15 });
  if (a && a !== player && nearCam(new V3(D.x, R.y, D.z), 40)) HUD.hint(a.name + (close ? ' 關上了安全屋的門' : ' 打開了安全屋的門'), 2);
}
function zmDoorAnim(dt) {
  const D = ZM.room && ZM.room.door; if (!D) return;
  D.ang += ((D.closed ? 0 : 1.75) - D.ang) * Math.min(1, dt * 6);
  D.hinge.rotation.y = D.baseY - D.ang;
}

// 補給箱 (彈藥箱 + 急救包)、警報器、目標光柱
let ZM_GEO = null;
function zmMats() {
  if (ZM_GEO) return ZM_GEO;
  const c = makeCanvas(64, 64), g = c.getContext('2d');
  g.fillStyle = '#e8e6df'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#c4161c'; g.fillRect(24, 10, 16, 44); g.fillRect(10, 24, 44, 16);
  const column = makeCanvas(4, 128), cg = column.getContext('2d'), fade = cg.createLinearGradient(0,0,0,128);
  fade.addColorStop(0,'#ffffff00'); fade.addColorStop(0.54,'#ffffff7d'); fade.addColorStop(1,'#ffffff');
  cg.fillStyle=fade; cg.fillRect(0,0,4,128);
  ZM_GEO = {
    can: new THREE.BoxGeometry(0.42, 0.26, 0.22), kit: new THREE.BoxGeometry(0.34, 0.12, 0.26), crate: new THREE.BoxGeometry(1.1, 0.5, 0.7),
    canM: std({ color: 0x4a5236, roughness: 0.6, metalness: 0.4 }), crateM: std({ color: 0x5b4a33, roughness: 0.9 }),
    kitM: std({ map: canvasTex(c, { srgb: true, repeat: false }), roughness: 0.6 }),
    beam: new THREE.CylinderGeometry(0.55, 0.55, 40, 16, 1, true),
    beamM: new THREE.MeshBasicMaterial({ map: canvasTex(column, {repeat:false}), color: 0xffb27a, transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    pool: new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2),
    poolM: new THREE.MeshBasicMaterial({ color: 0x8cff2a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: false }),
    spitM: new THREE.SpriteMaterial({ map: TEX.spark, color: 0x9cff3a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }),
    sirenM: new THREE.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false }), poleM: std({ color: 0x55585c, roughness: 0.5, metalness: 0.6 }),
  };
  return ZM_GEO;
}
function zmAddMesh(m) { scene.add(m); ZM.meshes.push(m); return m; }
function zmCrateAt(P, x, z, ry) {
  const M = zmMats(), y = topGround(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
  const cr = new THREE.Mesh(M.crate, M.crateM); cr.position.y = 0.25; g.add(cr);
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(M.can, M.canM); m.position.set(-0.32 + (i % 2) * 0.62, 0.63, (i < 2 ? -0.13 : 0.13)); g.add(m); }
  const kits = [];
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(M.kit, M.kitM); m.position.set(-0.36 + i * 0.24, 0.81 + (i % 2) * 0.01, 0); m.rotation.y = rand(-0.2, 0.2); g.add(m); kits.push(m); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  zmAddMesh(g); P.crate = { x, y, z, g, kits };
}
// 地鐵列車模型 (長 L、寬 W,車門在 +z 側;dxs = 車門的 x)
function zmTrainMesh(L, W, dxs, o) {
  const T = ckMetro(L, W, dxs, Object.assign({ open: true }, o)), g = ckMerge(T.g);
  zmAddMesh(g);
  return { g, doors: dxs.slice().sort((a, b) => a - b).map(x => ({ x, l: T.leaf.find(q => q[0] === x && q[1] < 0)[2], r: T.leaf.find(q => q[0] === x && q[1] > 0)[2] })) };
}
// 第五章:停在隧道裡的列車 (前面被翻覆的車廂擋住)
function zmStopTrainBuild() {
  const D = (MAPDEFS[CUR_MAP] || {}).zmStopTrain; ZM.stopTrain = null; if (!D || zmCh().cineT !== 'tunnel') return;
  const TM = zmTrainMesh(D.L - 1, D.W - 0.2, [-12, -4, 4, 12], { bogie: true, wreck: true }), g = TM.g, zc = D.zf - D.L / 2;
  g.rotation.y = Math.PI / 2; g.position.set(D.x, 0.74, zc);
  for (const d of TM.doors) { d.l.position.x = d.x - 1.4; d.r.position.x = d.x + 1.4; }
  ZM.stopTrain = { g, x: D.x, zc, L: D.L };
}
// 第五章結尾:軍方卡車 (墨綠色、帆布車斗)
function zmMilTruck(open) {
  const M = zmMats();
  if (!M.milB) { M.milB = std({ color: 0x4a5236, roughness: 0.7, metalness: 0.2 }); M.milT = std({ color: 0x5b5f45, roughness: 0.95 }); M.milK = std({ color: 0x161616, roughness: 0.9 }); M.milL = std({ color: 0xfff2c8, emissive: 0xfff0b0, emissiveIntensity: 3 }); }
  const g = ckMilTruck(open);
  zmAddMesh(g); return g;
}
function zmTruckTick(dt) {
  if (zmCh().parked) { zxTruckTick(dt); return; }
  const P = ZM.pts[ZM.pts.length - 1], H = ZM.heli; if (!P) return;
  if (!H) { if (ZM.truck) ZM.truck.visible = false; return; }
  const g = ZM.truck || (ZM.truck = zmMilTruck()), t = game.time, k = t - H.t0, u = clamp(k / zmLandT(), 0, 1), e = 1 - Math.pow(1 - u, 3);
  let x = P.x - 130 * (1 - e);
  if (ZM.outro) { const q = Math.max(0, t - ZM.outro.t0 - 0.6); x = P.x + q * q * 3.5; }
  g.visible = true; g.position.set(x, P.y + Math.sin(t * 9) * 0.015 * (u < 1 || ZM.outro ? 1 : 0), P.z); g.rotation.y = 0;
  if ((u < 1 || ZM.outro) && Math.random() < 0.5) PS.soft.spawn(new V3(x - 3.6, P.y + 0.3, P.z + rand(-1, 1)), new V3(rand(-1, 0), rand(0.3, 0.8), rand(-0.3, 0.3)), [0.55, 0.5, 0.45], rand(0.6, 1.1), 0.4, 2, 0.4, 0, 0.6);
  if (t > (H.sndT || 0) && nearCam(g.position, 120)) { H.sndT = t + 0.9; Snd.play('zRotor', { pos: g.position.clone(), vol: 1, rate: 0.35, range: 50, curve: 1 }); }
}
// 地鐵 (第四章):月台門擋住軌道,列車進站停穩後車門、月台門一起打開,倖存者走進車廂
const zmTrainDef = () => { const d = MAPDEFS[CUR_MAP]; return d && d.zmTrain && zmCh().end[0] === 'train' ? d.zmTrain : null; };
function zmTrainZone(x, z) { const T = zmTrainDef(); return !!T && z > T.z1 - 0.8 && z < T.dz + 0.1; }
function zmInTrain(a) { const T = zmTrainDef(), R = ZM.train; return !!T && !!R && R.open && a.pos.x > T.x1 + 0.2 && a.pos.x < T.x2 - 0.2 && a.pos.z > T.z1 - 0.1 && a.pos.z < T.z2 + 0.15 && a.pos.y < 1; }
function zmTrainBuild() {
  const T = zmTrainDef(); if (!T) return;
  const M = zmMats();
  if (!M.psdLeaf) M.psdLeaf = std({ color: 0x8fb0c0, metalness: 0.3, roughness: 0.1, transparent: true, opacity: 0.55 });
  const R = ZM.train = { psd: [], open: false, ends: [], f: 0 };
  // 月台門門片 (碰撞盒在車門打開前擋住門洞)
  for (const d of T.doors) {
    const b = { min: { x: d - 0.95, y: 0, z: T.dz - 0.12 }, max: { x: d + 0.95, y: 2.4, z: T.dz + 0.12 }, mat: 'metal' }; boxes.push(b);
    const g = new THREE.Group(); g.position.set(d, 0, T.dz);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.36, 0.06), M.psdLeaf), r = l.clone(); l.position.set(-0.475, 1.18, 0); r.position.set(0.475, 1.18, 0); g.add(l, r);
    zmAddMesh(g); R.psd.push({ b, l, r });
  }
  buildCollisionGrid();
  const L = T.x2 - T.x1, W = T.z2 - T.z1, cx = (T.x1 + T.x2) / 2, TM = zmTrainMesh(L, W, T.doors.map(d => d - cx)), g = TM.g, doors = TM.doors;
  g.position.set(cx, 0, (T.z1 + T.z2) / 2); g.visible = false;
  R.mesh = g; R.doors = doors; R.cx = cx; R.L = L;
}
function zmTrainClear() { const R = ZM.train; if (!R) return; let ch = false; for (const b of R.psd.map(p => p.b).concat(R.ends)) { const i = boxes.indexOf(b); if (i >= 0) { boxes.splice(i, 1); ch = true; } } if (ch) buildCollisionGrid(); ZM.train = null; }
function zmTrainOpen() {
  const T = zmTrainDef(), R = ZM.train; if (!R || R.open) return;
  R.open = true;
  for (const p of R.psd) { const i = boxes.indexOf(p.b); if (i >= 0) boxes.splice(i, 1); }
  for (const x of [T.x1 - 0.25, T.x2 + 0.25]) { const b = { min: { x: x - 0.2, y: 0, z: T.z1 - 0.3 }, max: { x: x + 0.2, y: 2.7, z: T.dz }, mat: 'metal' }; boxes.push(b); R.ends.push(b); }
  buildCollisionGrid();
  Snd.play('zDoor', { pos: new V3(R.cx, 1.2, T.dz), vol: 0.9, range: 30, curve: 1, rate: 1.4 });
}
function zmTrainTick(dt) {
  const T = zmTrainDef(), R = ZM.train, H = ZM.heli; if (!T || !R) return;
  const t = game.time, g = R.mesh;
  if (!H) { g.visible = false; return; }
  const k = t - H.t0, u = clamp(k / 7, 0, 1), e = 1 - Math.pow(1 - u, 3);
  let x = R.cx - 120 * (1 - e), f = clamp((k - 7.3) / 1.1, 0, 1);
  if (ZM.outro) { const q = t - ZM.outro.t0; f = Math.min(f, 1 - clamp(q / 1, 0, 1)); x = R.cx + Math.max(0, q - 1.3) ** 2 * 3.2; }
  g.visible = x - R.L / 2 < -10; g.position.x = x; g.position.y = Math.sin(t * 23) * 0.004 * (u < 1 || ZM.outro ? 1 : 0);
  if (f > 0.55 && !R.open) zmTrainOpen();
  R.f = f;
  for (const d of R.doors) { d.l.position.x = d.x - 0.475 - f * 0.9; d.r.position.x = d.x + 0.475 + f * 0.9; }
  for (const p of R.psd) { p.l.position.x = -0.475 - f * 0.9; p.r.position.x = 0.475 + f * 0.9; }
  const moving = u < 1 || (ZM.outro && t - ZM.outro.t0 > 1.3);
  if (moving && g.visible && t > (R.sndT || 0)) { R.sndT = t + 0.5; Snd.play('zRotor', { pos: new V3(x, 1, T.dz), vol: 1.1, rate: 0.28, range: 45, curve: 0.9 }); }
}
// ---------------------------------------------------------------------
//  解謎任務點:同步斷路器 (三個開關要同時合上)、密碼鎖 (找紙條湊出密碼)
// ---------------------------------------------------------------------
const ZM_PUZ = { ...CAMPAIGN_TRIALS, switch: { n: 3, hold: 15 }, code: { n: 3 }, signal: { n: 3 } };
function zmPuzStart(P) {
  const K = ZM_PUZ[P.kind], comp = zmComp(P.x, P.z), lock = (MAPDEFS[CUR_MAP] || {}).zmLocked || (() => false);
  const N = NAV.nodes.filter(n => { const d = Math.hypot(n.x - P.x, n.z - P.z); return d > 12 && d < 36 && n.c === comp && !lock(n.x, n.z) && !zmInRoomXZ(n.x, n.z, 1); });
  const items = CAMPAIGN_TRIALS[P.kind] ? campaignItems(P) : CUR_MAP === 'tunnel' ? metroItems(P.kind) : [];
  for (let k = 0; k < 600 && items.length < K.n; k++) {
    const n = pick(N); if (!n) break; const y = n.y != null ? n.y : topGround(n.x, n.z);
    if (items.some(c => Math.hypot(c.x - n.x, c.z - n.z) < (k < 300 ? 11 : 7))) continue;
    items.push({ x: n.x, y, z: n.z, on: 0, read: 0, d: (Math.random() * 10) | 0 });
  }
  while (items.length < K.n) items.push({ x: P.x + rand(-5, 5), y: P.y, z: P.z + rand(-5, 5), on: 0, read: 0, d: (Math.random() * 10) | 0 });
  ZM.puz = { P, k: P.kind, items };
  if (P.kind === 'switch' || (!ZM.metro && !CAMPAIGN_TRIALS[P.kind])) ZM.hordeT = game.time + 8;
  zmPuzBuild(); zmPuzFx(); zmPuzSend();
}
function zmPuzData() { const Z = ZM.puz; if (!Z) return null; return { bypass:Z.bypass||0, t: 'zpz', i: ZM.pts.indexOf(Z.P), k: Z.k, it: Z.items.map(c => [r2n(c.x), r2n(c.y), r2n(c.z), c.on ? r2n(c.on) : 0, c.read | 0, c.d]) }; }
function zmPuzSend() { if (ZM.puz) NET.ev(zmPuzData()); }
function zmPuzFromNet(d) {
  if (d.done) { campaignFinish(ZM.puz); zmPuzClear(); return; }
  const Z = ZM.puz, P = ZM.pts[d.i]; if (!P) return;
  if (!Z || Z.P !== P) { zmPuzClear(); ZM.puz = { P, k: d.k, bypass:d.bypass, items: d.it.map(r => ({ x: r[0], y: r[1], z: r[2], on: r[3], read: r[4], d: r[5] })) }; zmPuzBuild(); zmPuzFx(); return; }
  Z.bypass = d.bypass;
  d.it.forEach((r, i) => { const c = Z.items[i]; if (c) { c.on = r[3]; c.read = r[4]; } });
}
function zmPuzFx() {
  const Z = ZM.puz; if (!Z) return;
  const trial=COOP_TRIALS[Z.k]?coopK(Z.k):CAMPAIGN_TRIALS[Z.k];
  if (trial) HUD.center(trial.title,trial.hint,7,'#ffda96');
  else if (Z.k === 'switch') HUD.center('斷路器跳掉了!', `附近有 ${Z.items.length} 個斷路器 (藍色光柱) — 合上後 ${ZM_PUZ.switch.hold} 秒就會跳開,要同時全部合上才行,分頭行動!`, 6, '#7ad8ff');
  else if (Z.k === 'signal') HUD.center('停駛列車仍在報站','按 E 依發車時間從早到晚確認三班車。按錯會重置，警報會引來屍群。',7,'#7ad8ff');
  else if (CUR_MAP === 'tunnel') HUD.center('樓梯門禁鎖死','找齊三張值班密碼條，回到保險箱取門卡。也能按樓梯旁的紅色開關，守住 24 秒。',7,'#ffd27a');
  else HUD.center('保險箱上了密碼鎖!', `密碼的 ${Z.items.length} 個數字寫在附近的紙條上 (黃色光柱) — 找到紙條按 E 查看,湊齊後回保險箱輸入`, 6, '#ffd27a');
  Snd.play('pickup', { vol: 0.6 });
}
function zmPuzBuild() {
  const Z = ZM.puz, M = zmMats(); if (!Z) return;
  if(CAMPAIGN_TRIALS[Z.k]) { campaignBuildTrial(Z); return; }
  if (!M.brk) {
    M.brk = std({ color: 0x59626b, metalness: 0.55, roughness: 0.5 }); M.brkH = std({ color: 0x1c1c1c, roughness: 0.6 }); M.brkK = std({ color: 0xc02a20, roughness: 0.5 });
    M.desk = std({ color: 0x6a4a30, roughness: 0.8 });
    M.beamB = new THREE.MeshBasicMaterial({ color: 0x5ac8ff, transparent: true, opacity: 0.2, depthWrite: false }); M.beamY = new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.2, depthWrite: false });
  }
  for (const c of Z.items) {
    const g = new THREE.Group(); g.position.set(c.x, c.y, c.z); g.rotation.y = Math.random() * TAU;
    const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    if (Z.k === 'signal') {
      box(0.96,1.2,0.6,M.brk,0,0.6,0); box(1.12,0.52,0.72,M.brkH,0,1.38,0);
      box(0.86,0.3,0.76,MATS.neon,0,1.38,0);
      c.label=metroLabel(g,'02:'+c.d,2.1);
    } else if (Z.k === 'switch') {
      box(0.08, 1.5, 0.08, M.brk, -0.22, 0.75, -0.1); box(0.08, 1.5, 0.08, M.brk, 0.22, 0.75, -0.1);
      box(0.62, 0.8, 0.3, M.brk, 0, 1.15, 0); box(0.52, 0.06, 0.32, M.brkH, 0, 1.56, 0);
      const pv = new THREE.Group(); pv.position.set(-0.08, 1.12, 0.17); g.add(pv); c.lever = pv;
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.06), M.brkH); h.position.y = 0.18; pv.add(h);
      const k = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.07), M.brkK); k.position.y = 0.36; pv.add(k);
      c.lamp = box(0.1, 0.1, 0.04, std({ color: 0xff3020, emissive: 0xff2010, emissiveIntensity: 2 }), 0.18, 1.4, 0.16);
    } else {
      box(0.9, 0.06, 0.6, M.desk, 0, 0.75, 0); for (const sx of [-0.4, 0.4]) for (const sz of [-0.25, 0.25]) box(0.05, 0.75, 0.05, M.desk, sx, 0.375, sz);
      c.paper = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.32), std({ color: 0xf2e6b0, emissive: 0xffe070, emissiveIntensity: 0.6, side: THREE.DoubleSide }));
      c.paper.rotation.x = -Math.PI / 2; c.paper.rotation.z = rand(-0.5, 0.5); c.paper.position.set(rand(-0.2, 0.2), 0.785, 0); g.add(c.paper);
    }
    const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 14, 10, 1, true), Z.k === 'switch' ? M.beamB : M.beamY); bm.position.y = 7; g.add(bm); c.beam = bm;
    c.g = zmAddMesh(g);
  }
}
function zmPuzClear() {
  const Z = ZM.puz; if (!Z) return;
  if(Z.root) campaignDispose(Z);
  for (const c of Z.items) if (c.g) { if(c.label){c.label.material.map.dispose();c.label.material.dispose();} scene.remove(c.g); const i = ZM.meshes.indexOf(c.g); if (i >= 0) ZM.meshes.splice(i, 1); }
  ZM.puz = null;
}
function zmPuzTick() {
  const Z = ZM.puz; if (!Z) return;
  const t = game.time;
  if(CAMPAIGN_TRIALS[Z.k]) { campaignTrialTick(Z); return; }
  for (const c of Z.items) {
    if (Z.k === 'switch') {
      const on = c.on > t; if (c.lever) c.lever.rotation.x = on ? -2.4 : -0.5;
      if (c.lamp) { const m = c.lamp.material, left = c.on - t; m.color.setHex(on ? 0x40ff60 : 0xff3020); m.emissive.setHex(on ? 0x20ff40 : 0xff2010); m.emissiveIntensity = on && left < 4 ? (Math.sin(t * 18) > 0 ? 2.5 : 0.3) : 2; }
      if (c.beam) c.beam.visible = !on;
      if (c.wasOn != null && c.wasOn !== on) {
        Snd.play('ammoLoad', { pos: new V3(c.x, c.y + 1, c.z), vol: 0.9, rate: on ? 0.55 : 0.4, range: 16 });
        if (!on && nearCam(new V3(c.x, c.y, c.z), 40)) HUD.hint('有一個斷路器跳開了!', 1.6);
      }
      c.wasOn = on;
    } else {
      if (c.label) c.label.visible=!c.read;
      if (c.paper) c.paper.material.emissiveIntensity = c.read ? 0.05 : 0.5 + 0.4 * Math.sin(t * 4);
      if (c.beam) c.beam.visible = !c.read;
    }
  }
}
function zmPuzNear(a) {
  const Z = ZM.puz; if (!Z || !a || !a.alive || a.downed || game.state !== 'live') return null;
  const t = game.time;
  if (Z.bypass || a.zmPin || a.zCaged) return null;
  if(CAMPAIGN_TRIALS[Z.k])return campaignNear(Z,a);
  if (ZM.metro && Z.k==='code' && a.pos.distanceTo(ZM.metro.panel.position)<2.1) return 'override';
  if (Z.k === 'code' && Z.items.every(c => c.read)) return Math.hypot(a.pos.x - Z.P.ox, a.pos.z - Z.P.oz) < 2.3 && Math.abs(a.pos.y - Z.P.y) < 1.6 ? 'pad' : null;
  for (const c of Z.items) { if (Z.k === 'switch' ? c.on > t : c.read) continue; if (Math.hypot(c.x - a.pos.x, c.z - a.pos.z) < 1.9 && Math.abs(c.y - a.pos.y) < 1.6) return c; }
  return null;
}
function zmPuzUse(a) {
  const Z = ZM.puz, c = zmPuzNear(a); if (!Z || !c) return false;
  const t = game.time;
  if(CAMPAIGN_TRIALS[Z.k])return campaignUse(Z,c,a);
  if (c === 'override') {
    Z.bypass=t+24; ZM.hordeSpot=null; ZM.hordeT=t+2; ZM.hordeLeft+=8;
    zmPuzSend(); return true;
  }
  if (Z.k==='signal') return metroSignal(Z,c,a);
  if (c === 'pad') {
    const code = Z.items.map(x => x.d).join('');
    hintA(a, '輸入密碼 ' + code + ' — 喀!保險箱開了', 2); NET.ev({ t: 'hi', s: a.name + ' 輸入了密碼 ' + code, d: 2 });
    Snd.play('ammoLoad', { pos: a.pos.clone(), vol: 0.9, rate: 1.4, range: 10 }); zmPuzDone(); return true;
  }
  if (Z.k === 'switch') {
    c.on = t + ZM_PUZ.switch.hold;
    const n = Z.items.filter(x => x.on > t).length;
    if (n >= Z.items.length) { zmPuzDone(); return true; }
    const m = `合上了斷路器 (${n}/${Z.items.length})`; hintA(a, m + ' — 其他的要在 ' + ZM_PUZ.switch.hold + ' 秒內合上', 2); NET.ev({ t: 'hi', s: a.name + ' ' + m, d: 1.6 });
  } else {
    c.read = 1; const i = Z.items.indexOf(c);
    hintA(a, `紙條上寫著:密碼第 ${i + 1} 碼是「${c.d}」`, 3); NET.ev({ t: 'hi', s: `${a.name} 找到紙條:密碼第 ${i + 1} 碼是「${c.d}」`, d: 3 });
    Snd.play('pickup', { pos: a.pos.clone(), vol: 0.7, range: 8 });
  }
  zmPuzSend(); return true;
}
function zmPuzDone() { const Z = ZM.puz; if (!Z) return; const P = Z.P; campaignFinish(Z); zmPuzClear(); NET.ev({ t: 'zpz', done: 1 }); zmAdvance(P, null); }
function zmPuzTop() {
  const Z = ZM.puz, t = game.time, N = Z.items.length;
  if(CAMPAIGN_TRIALS[Z.k])return campaignTop(Z);
  if (Z.k === 'switch') { const on = Z.items.filter(c => c.on > t).length; return `<b style="color:#7ad8ff">合上斷路器 (${on}/${N})</b> · 合上後 ${ZM_PUZ.switch.hold} 秒會跳開,要同時全部合上`; }
  if (Z.k==='signal') return '<b style="color:#7ad8ff">依發車時間由早到晚按 E</b>　'+Z.items.filter(c=>c.read).length+'/3　·　月台兩端與中央各一台';
  if (Z.bypass) return '<b style="color:#ff9955">緊急開門中，守住樓梯 '+Math.max(0,Math.ceil(Z.bypass-t))+' 秒</b>';
  const r = Z.items.filter(c => c.read).length, code = Z.items.map(c => c.read ? c.d : '_').join(' ');
  if (ZM.metro && r<N) return '門卡密碼 '+code+'　·　搜尋票廳三張紙條，或按樓梯旁紅色開關迎戰屍潮';
  return r >= N ? `<b style="color:#ffd27a">密碼是 ${Z.items.map(c => c.d).join('')} — 回保險箱輸入</b>` : `<b style="color:#ffd27a">找出寫著密碼的紙條 (${r}/${N})</b> · 密碼:${code}`;
}
// 電腦:分頭去不同的斷路器 / 紙條;斷路器跳開了就再合上
function zmBotPuz(b) {
  const Z = ZM.puz; if (!Z || b.downed || b.zmPin || b.zHeal) return false;
  const t = game.time;
  if(CAMPAIGN_TRIALS[Z.k])return campaignBot(Z,b);
  if (Z.bypass) {
    if(!b.curGoal?.watch) {
      const p=[Z.P.x+rand(-4,4), Z.P.z+rand(-3,3)];
      b.curGoal={p,watch:1,hold:3}; setBotGoal(b,...p);
    }
    return true;
  }
  if (Z.k==='signal') {
    // 有真人時由玩家選擇班次，電腦掩護，不代解。
    if(zmSv().some(o=>!o.isBot && zmStanding(o))) return false;
    const q=Z.items.filter(o=>!o.read).sort((a,b)=>a.d-b.d)[0];
    if(!q)return false;
    if(Math.hypot(b.pos.x-q.x,b.pos.z-q.z)<1.6) zmPuzUse(b);
    else if(b.curGoal?.pc!==q || !b.path) { b.curGoal={p:[q.x,q.z],pc:q}; setBotGoal(b,q.x,q.z); }
    return true;
  }
  if (Z.k === 'code' && Z.items.every(c => c.read)) {
    if (ZM.metro && zmSv().some(o=>!o.isBot && zmStanding(o))) return false;
    if (Math.hypot(b.pos.x - Z.P.ox, b.pos.z - Z.P.oz) < 1.8) { zmPuzUse(b); b.curGoal = null; b.path = null; return true; }
    if (!b.curGoal || !b.curGoal.pad) { b.curGoal = { p: [Z.P.ox, Z.P.oz], pad: 1 }; setBotGoal(b, Z.P.ox, Z.P.oz); }
    return true;
  }
  const taken = q => zmSv().some(o => o !== b && o.zPuzGoal === q && zmStanding(o));
  let c = b.zPuzGoal;
  if (!c || !Z.items.includes(c) || (Z.k === 'code' && c.read) || taken(c)) {
    c = null; let bd = 1e9;
    for (const q of Z.items) { if ((Z.k === 'code' && q.read) || taken(q)) continue; const d = Math.hypot(q.x - b.pos.x, q.z - b.pos.z); if (d < bd) { bd = d; c = q; } }
    b.zPuzGoal = c;
  }
  if (!c) return false;
  if (Math.hypot(b.pos.x - c.x, b.pos.z - c.z) < 1.6) { if (Z.k !== 'switch' || c.on <= t) zmPuzUse(b); b.curGoal = { p: [c.x, c.z], pc: c, at: 1 }; b.path = null; return true; }
  if (!b.curGoal || b.curGoal.pc !== c || b.curGoal.at || (!b.path && t > (b.zPuzRp || 0))) { b.zPuzRp = t + 1.5; b.curGoal = { p: [c.x, c.z], pc: c }; setBotGoal(b, c.x, c.z); }
  return true;
}
function zmPuzProp(P) {
  const M = zmMats(), y = topGround(P.ox, P.oz), g = new THREE.Group(); g.position.set(P.ox, y, P.oz); g.rotation.y = Math.atan2(P.x - P.ox, P.z - P.oz);
  if (!M.safe) { M.safe = std({ color: 0x3a3f44, metalness: 0.7, roughness: 0.4 }); M.pad = std({ color: 0x9fe0a0, emissive: 0x40c050, emissiveIntensity: 0.8 }); }
  const box = (w, h, d, m, x, yy, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, yy, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  if (P.kind === 'code') {
    box(0.9, 0.9, 0.7, M.safe, 0, 0.45, 0); box(0.74, 0.74, 0.04, M.safe, 0, 0.45, 0.36); box(0.18, 0.24, 0.03, M.pad, 0.2, 0.56, 0.39);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 16), M.pad); w.rotation.x = Math.PI / 2; w.position.set(-0.15, 0.45, 0.4); g.add(w);
  } else {
    box(1.4, 2.0, 0.45, M.safe, 0, 1.0, 0); for (let i = 0; i < 4; i++) box(0.18, 0.3, 0.05, M.pad, -0.45 + i * 0.3, 1.3, 0.24); box(1.2, 0.08, 0.05, M.safe, 0, 0.7, 0.24);
  }
  zmAddMesh(g); P.prop = g;
}

// ---------------------------------------------------------------------
//  電擊者 (第五章):被隧道高壓電軌電過的感染者,靠近會蓄電放出範圍電擊,死掉時也會放電
// ---------------------------------------------------------------------
// 蓄力的抽搐喘息是真人錄音 (VOX.zZapC);放電只剩一記悶響與零星火花,不用電子音
SFX.zZap = [2, sr => {
  const a = sN(sr, 0.5, { type: 'lp', f0: 900, f1: 90, decay: 0.09, attack: 0.002 });
  DSP.mix(a, sN(sr, 0.4, { type: 'lp', f0: 240, f1: 70, decay: 0.13 }), 0, 1);
  DSP.mix(a, sGR(sr, 0.3, { count: 9, spread: 0.22, glen: 0.004, f0: 1800, f1: 4200, q: 0.7, tail: 0.08 }), 0, 0.3);
  return DSP.fade(DSP.norm(a, 0.9), sr, 0.05);
}];
function zmShocker(z, tg, d, dy, dt) {
  const t = game.time;
  if (z.shT) {
    z.vel.x *= 0.75; z.vel.z *= 0.75; moveActor(z, dt);
    z.yaw += clamp(angDiff(z.yaw, yawTo(tg.pos.x - z.pos.x, tg.pos.z - z.pos.z)), -5 * dt, 5 * dt);
    if (t >= z.shT) { z.shT = 0; z.shCD = t + rand(5, 8); zmShockBlast(z, 6.5, 14); zmShockFx(z, 1); NET.ev({ t: 'zsh', i: z.nid, d: 1 }); }
    return true;
  }
  if (z.see && d < 5.5 && Math.abs(dy) < 2 && t > (z.shCD || 0)) { z.shT = t + 1.0; zmShockFx(z, 0); NET.ev({ t: 'zsh', i: z.nid, d: 0 }); return true; }
  return false;
}
// 主機:範圍內看得到的倖存者受傷、被震開;旁邊的殭屍也會被電到
function zmShockBlast(z, R, dmg) {
  const t = game.time, ox = z.pos.x, oy = z.pos.y + 1.2, oz = z.pos.z;
  for (const s of actors) {
    if (!s.alive || s === z || s.isHostage || (!s.zkind && s.team !== 'CT') || (s.zkind && !s.model.visible) || s.zCaged) continue;
    const dd = Math.hypot(s.pos.x - ox, s.pos.z - oz); if (dd > R || Math.abs(s.pos.y - z.pos.y) > 2.5) continue;
    if (!los(ox, oy, oz, s.pos.x, s.pos.y + 1.2, s.pos.z, true)) continue;
    const dir = new V3(s.pos.x - ox, 0, s.pos.z - oz); if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0); dir.normalize();
    applyDamage(s, z, s.zkind ? 45 : Math.round(dmg * (1 - dd / R * 0.5)), 'chest', '電擊', 1, dir, true);
    if (!s.alive) continue;
    if (!s.zkind) { s.vel.x += dir.x * 3.5; s.vel.z += dir.z * 3.5; s.zShockT = t + 2.2; }
    else s.stunT = Math.max(s.stunT || 0, t + 1.2);
  }
}
// 兩邊都跑:蓄電 (k=0)、放電 (1)、死掉時放電 (2)
function zmShockFx(z, k) {
  const t = game.time;
  if (!k) { z.zShCh = t + 1.0; z.zAtkAt = t; zmSnd(z, 'zZapC', 1.1, 16); if (nearCam(z.pos, 22)) HUD.hint('電擊者在蓄電!快拉開距離或打死牠', 1.6); return; }
  z.zShCh = 0; zmSnd(z, 'zZap', 1.2, 24); zmSnd(z, 'zShriek', 0.7, 16);
  const R = k === 2 ? 4.5 : 6.5, o = new V3(z.pos.x, z.pos.y + 1.2, z.pos.z);
  ZM.shockFlashT = t; ZM.shockFlashP = o.clone();
  if (!ZM.arcMat) ZM.arcMat = new THREE.LineBasicMaterial({ color: 0xcff0ff, transparent: true, opacity: 0.95 });
  for (const s of actors) {
    if (!s.alive || s === z || s.isHostage || (!s.zkind && s.team !== 'CT') || (s.zkind && !s.model.visible) || s.zCaged) continue;
    const e = new V3(s.pos.x, s.pos.y + 1.1, s.pos.z); if (e.distanceTo(o) > R) continue;
    const pts = [o.clone()]; for (let i = 1; i < 7; i++) { const p = o.clone().lerp(e, i / 7); p.x += rand(-0.35, 0.35); p.y += rand(-0.35, 0.35); p.z += rand(-0.35, 0.35); pts.push(p); } pts.push(e);
    const L = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ZM.arcMat); scene.add(L); (ZM.arcs || (ZM.arcs = [])).push({ L, end: t + 0.22 });
  }
  if (nearCam(o, 60)) for (let i = 0; i < 26; i++) PS.soft.spawn(new V3(o.x + rand(-0.3, 0.3), o.y + rand(-0.6, 0.6), o.z + rand(-0.3, 0.3)), new V3(rand(-5, 5), rand(-1, 4), rand(-5, 5)), [0.65, 0.88, 1], rand(0.2, 0.4), 0.09, 0.02, 1, 0, 2);
  if (player && player.alive && player.team === 'CT' && Math.hypot(player.pos.x - o.x, player.pos.z - o.z) < R && Math.abs(player.pos.y - z.pos.y) < 2.5) {
    player.zShockT = t + 2.2; shake = Math.max(shake, 0.45);
    let F = $('scrShock'); if (!F) { F = document.createElement('div'); F.id = 'scrShock'; F.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:40;opacity:0;background:radial-gradient(ellipse at center,rgba(225,245,255,.8) 0%,rgba(140,200,255,.5) 55%,rgba(60,120,220,.35) 100%)'; document.body.appendChild(F); }
    F.style.transition = 'none'; F.style.opacity = 1; void F.offsetWidth; F.style.transition = 'opacity .9s ease-out'; F.style.opacity = 0;
    HUD.hint('被電到了!手電筒短路了', 1.6);
  }
}
function zmShockTick(dt) {
  const t = game.time;
  if (ZM.arcs && ZM.arcs.length) ZM.arcs = ZM.arcs.filter(a => { if (t < a.end) { a.L.visible = Math.random() < 0.8; return true; } scene.remove(a.L); a.L.geometry.dispose(); return false; });
  if (zmCh().shock && (!ZM.shockL || !ZM.shockL.parent)) { ZM.shockL = new THREE.PointLight(0x8fd0ff, 0, 12, 2); scene.add(ZM.shockL); }
  const L = ZM.shockL; if (!L || !L.parent) return;
  const z = ZM.spec && ZM.spec.shocker; let I = 0;
  if (z && z.alive && z.model.visible) {
    L.position.set(z.pos.x, z.pos.y + 1.3, z.pos.z);
    const ch = t < (z.zShCh || 0); I = ch ? 2 + Math.random() * 2 : 0.45 + (Math.random() < 0.08 ? 1.4 : 0);
    if (nearCam(z.pos, 40) && Math.random() < (ch ? 0.9 : 0.15)) PS.soft.spawn(new V3(z.pos.x + rand(-0.4, 0.4), z.pos.y + rand(0.4, 1.8), z.pos.z + rand(-0.4, 0.4)), new V3(rand(-1.2, 1.2), rand(0, 1.6), rand(-1.2, 1.2)), [0.6, 0.85, 1], rand(0.15, 0.3), 0.06, 0.01, 1, 0, 1);
  }
  const f = t - (ZM.shockFlashT ?? -9); if (f < 0.35 && f >= 0) { I = Math.max(I, 9 * (1 - f / 0.35)); if (ZM.shockFlashP) L.position.copy(ZM.shockFlashP); }
  L.intensity = I;
}

// 鐵捲門 (第四章):擋住往北的路,電車總站的警報撐完才會升起
function zmGateBuild() {
  const G = (MAPDEFS[CUR_MAP] || {}).zmGate; if (!G || !zmCh().gate) return;
  const [x1, z1, x2, z2, h] = G, b = { min: { x: x1, y: 0, z: z1 }, max: { x: x2, y: h, z: z2 }, mat: 'metal' };
  boxes.push(b); buildCollisionGrid();
  const M = zmCageMats(), g = new THREE.Group(), inner = new THREE.Group(), w = x2 - x1, d = z2 - z1;
  g.position.set((x1 + x2) / 2, h, (z1 + z2) / 2); g.add(inner);
  const sm = M.shut || (M.shut = std({ color: 0x7a8088, metalness: 0.55, roughness: 0.5 }));
  for (let y = 0.15; y < h; y += 0.3) { const o = new THREE.Mesh(M.box, y % 0.6 < 0.3 ? sm : M.bar); o.scale.set(w > d ? w : w * 0.5, 0.28, w > d ? d * 0.5 : d); o.position.set(0, -h + y, 0); o.castShadow = true; inner.add(o); }
  const bar = new THREE.Mesh(M.box, M.lock); bar.scale.set(w > d ? w : w * 0.7, 0.12, w > d ? d * 0.7 : d); bar.position.set(0, -h + 0.06, 0); inner.add(bar);
  zmAddMesh(g); ZM.gate = { b, g, h, open: false, t0: 0 };
}
function zmGateOpen() {
  const G = ZM.gate; if (!G || G.open) return;
  G.open = true; G.t0 = game.time;
  const i = boxes.indexOf(G.b); if (i >= 0) { boxes.splice(i, 1); buildCollisionGrid(); }
  Snd.play('zDoor', { pos: G.g.position.clone(), vol: 1, range: 40, curve: 1, rate: 0.6, rev: 0.3 });
}
function zmGateTick() {
  const G = ZM.gate; if (!G) return;
  if (!G.open) { const ai = ZM.pts.findIndex(p => p.kind === 'alarm'); if (ai >= 0 && ZM.stage >= ai && !ZM.finEnd) zmGateOpen(); return; }
  const k = clamp((game.time - G.t0) / 3.2, 0, 1); G.g.scale.y = Math.max(0.06, 1 - k * 0.94);
}
function zmBuildProps() {
  const M = zmMats(); ZM.gate = null; zmGateBuild(); if(CUR_MAP==='tunnel') metroBuildGate(); zmGatesBuild(); zmTrainBuild(); zmStopTrainBuild(); ZM.truck = null;
  for (const P of ZM.pts) {
    if (P.kind === 'cp') {
      // 補給箱放在旁邊不擋路的空地
      let x = P.x, z = P.z;
      for (let k = 0; k < 30; k++) { const a = Math.random() * TAU, r = rand(2, 4.5), xx = P.x + Math.cos(a) * r, zz = P.z + Math.sin(a) * r, yy = topGround(xx, zz); if (Math.abs(yy - P.y) < 0.4 && boxFree(xx, zz, 0.9, yy + 0.05, yy + 1.4)) { x = xx; z = zz; break; } }
      zmCrateAt(P, x, z, rand(0, TAU));
    } else if (P.kind === 'end' && ZM.room) {
      const R = ZM.room, [fx, fz, sx, sz] = zmRoomAxes(R.rot), bk = ZM_RD / 2 - 0.9, sd = ZM_RW / 2 - 1.3;      // 安全屋裡靠牆放一個補給箱
      zmCrateAt(P, R.cx - fx * bk + sx * sd, R.cz - fz * bk + sz * sd, Math.atan2(sx, sz));
    }
    if (P.act) zmActProp(P);
    if (P.kind === 'start' && zmCh().wreck) zmWreckAt(P);
    if (ZM_COLL[P.kind]) zmGenProp(P);
    if (ZM_PUZ[P.kind] && !CAMPAIGN_TRIALS[P.kind]) zmPuzProp(P);
    if (zmEvac(P.kind)) { const ring = new THREE.Mesh(new THREE.RingGeometry(4.6, 5.2, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); ring.position.set(P.x, P.y + 0.04, P.z); zmAddMesh(ring); }
    if (P.kind === 'alarm') {
      // 警報器:鐵柱 + 會轉的紅燈
      const g = new THREE.Group(), y = topGround(P.x, P.z); g.position.set(P.ox + 1.2, y, P.oz + 1.2);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 10), M.poleM); pole.position.y = 1.6; g.add(pole);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 0.3), M.poleM); box.position.y = 1.2; g.add(box);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 12), M.sirenM); lamp.position.y = 3.3; g.add(lamp);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 12, 1, true), M.poleM); horn.rotation.z = Math.PI / 2; horn.position.set(0.25, 2.9, 0); g.add(horn);
      zmAddMesh(g); P.siren = lamp;
    }
  }
  if(CUR_MAP==='aquarium')aquaScene();
  else if(CUR_MAP==='refinery')ZM.campaign=refineryScene();
  else if(CUR_MAP==='islet')ZM.campaign=isletScene();
  else if(CUR_MAP==='strait')ZM.campaign=straitScene();
  else if(CUR_MAP==='yunling')ZM.campaign=yunlingScene();
  else if(CUR_MAP==='yunding')ZM.campaign=yundingScene();
  else if(CUR_MAP==='jingcheng')ZM.campaign=jingchengScene();
  else if(CUR_MAP==='beian')ZM.campaign=beianScene();
  else if(CUR_MAP==='shenting')ZM.campaign=shentingScene();
  else if(CUR_MAP==='tuichao')ZM.campaign=tuichaoScene();
  else if(CAMPAIGN_PATH[ZM.ch]) campaignBuild();
  else if(ZM.pts.some(p=>CAMPAIGN_TRIALS[p.kind])) ZM.campaign={root:campaignGroup(scene),shade:1,animate(){}};   // 第七章等:沒有固定佈景,但謎題需要掛載點
  ZM.beam = zmAddMesh(new THREE.Mesh(M.beam, M.beamM)); ZM.beam.renderOrder = 5;
  zxExitDoor();
}
// 任務物件:桌上的鑰匙卡、閘門電源箱、無線電
function zmActSpot(P) {
  if (NET.client || CAMPAIGN_TRIALS[P.kind]) return;
  { const SP = (MAPDEFS[CUR_MAP] || {}).zmSpot; let s = SP && SP[P.kind]; if (s) { if (Array.isArray(s[0])) s = s.reduce((a, b) => Math.hypot(b[0] - P.x, b[1] - P.z) < Math.hypot(a[0] - P.x, a[1] - P.z) ? b : a); P.ox = s[0]; P.oz = s[1]; return; } }
  if (CUR_MAP === 'tunnel') { P.ox = P.x + 1.25; P.oz = P.z; return; }
  for (let k = 0; k < 40; k++) { const a = Math.random() * TAU, r = rand(1.5, 3.5), x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r, y = topGround(x, z); if (Math.abs(y - P.y) < 0.4 && boxFree(x, z, 0.9, y + 0.05, y + 1.6) && isWalkCell(x, z) && los(P.x,P.y+1.3,P.z,x,y+1,z)) { P.ox = x; P.oz = z; return; } }
}
function zmActProp(P) {
  if (zxActProp(P)) return;
  const M = zmMats(), y = topGround(P.ox, P.oz), g = new THREE.Group(); g.position.set(P.ox, y, P.oz); g.rotation.y = Math.atan2(P.x - P.ox, P.z - P.oz);
  const box = (w, h, d, m, x, yy, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, yy, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  if (!M.desk) { M.desk = std({ color: 0x5a4430, roughness: 0.8 }); M.card = new THREE.MeshBasicMaterial({ color: 0xffd23a, toneMapped: false }); M.radio = std({ color: 0x39432c, roughness: 0.6, metalness: 0.3 }); M.led = new THREE.MeshBasicMaterial({ color: 0x5aff6a, toneMapped: false }); M.panel = std({ color: 0x6a6e60, roughness: 0.5, metalness: 0.5 }); }
  let hot;
  if (P.kind === 'key') {
    box(1.3, 0.06, 0.7, M.desk, 0, 0.74, 0); for (const sx of [-0.6, 0.6]) for (const sz of [-0.3, 0.3]) box(0.06, 0.74, 0.06, M.desk, sx, 0.37, sz);
    box(0.4, 0.02, 0.3, M.kitM, -0.3, 0.78, 0.05); hot = box(0.09, 0.01, 0.055, M.card, 0.25, 0.775, 0); hot.rotation.y = 0.4;
  } else if (P.kind === 'radio') {
    box(1.0, 0.06, 0.6, M.desk, 0, 0.74, 0); for (const sx of [-0.45, 0.45]) for (const sz of [-0.25, 0.25]) box(0.06, 0.74, 0.06, M.desk, sx, 0.37, sz);
    box(0.5, 0.3, 0.3, M.radio, 0, 0.92, 0); box(0.02, 0.9, 0.02, M.panel, 0.2, 1.5, 0.08); hot = box(0.06, 0.04, 0.01, M.led, -0.12, 0.98, -0.155);
  } else if (P.kind === 'heli') {
    if (!M.flareBox) M.flareBox = std({ color: 0xd8701a, roughness: 0.6 });
    box(0.7, 0.3, 0.45, M.flareBox, 0, 0.15, 0); hot = box(0.06, 0.06, 0.32, M.card, 0.1, 0.33, 0);
  } else {
    box(0.8, 1.5, 0.4, M.panel, 0, 0.75, 0); box(0.08, 0.3, 0.08, M.radio, 0.2, 1.05, -0.22); hot = box(0.14, 0.14, 0.02, M.sirenM, -0.15, 1.15, -0.21);
  }
  zmAddMesh(g); P.prop = g; P.hot = hot;
}
// 第三章:直升機殘骸 (在起點後方),找一塊放得下的空地
function zmWreckAt(S) {
  const N = ZM.pts[1], a0 = Math.atan2(S.x - N.x, S.z - N.z); let best = null;
  for (let k = 0; k < 24 && !best; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.floor(k / 2) * 0.35, r = 9; const x = S.x + Math.sin(a) * r, z = S.z + Math.cos(a) * r; if (isWalkCell(x, z) && areaFree(x, z, 3, topGround(x, z))) best = [x, z]; }
  if (!best) best = [S.x + Math.sin(a0) * 9, S.z + Math.cos(a0) * 9];
  const w = zmHeliMesh(true); w.position.set(best[0], topGround(best[0], best[1]) - 0.25, best[1]); w.rotation.order = 'YXZ'; w.rotation.set(0.12, a0 + 1.2, 0.32); S.wreck = w;
}
function zmGenProp(P) {
  if (P.kind === 'parts') return;
  if (P.kind === 'fuse') {   // 配電箱:灰色鐵櫃 + 三個保險絲座
    const M = zmMats(), y = topGround(P.ox, P.oz), g = new THREE.Group(); g.position.set(P.ox, y, P.oz); g.rotation.y = Math.atan2(P.x - P.ox, P.z - P.oz);
    if (!M.fbox) M.fbox = std({ color: 0x5a6068, roughness: 0.6, metalness: 0.5 });
    const box = (w, h, d, m, x, yy, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, yy, z); o.castShadow = true; g.add(o); return o; };
    box(1.2, 1.8, 0.5, M.fbox, 0, 0.9, 0); for (let i = 0; i < 3; i++) box(0.22, 0.14, 0.06, M.poleM, -0.35 + i * 0.35, 1.2, 0.27);
    box(0.1, 0.1, 0.02, M.sirenM, 0.45, 1.65, 0.26);
    P.hot = box(0.14, 0.14, 0.02, M.sirenM, 0.45, 1.65, 0.27); zmAddMesh(g); P.prop = g; return;
  }
  const M = zmMats(), y = topGround(P.ox, P.oz), g = new THREE.Group(); g.position.set(P.ox, y, P.oz); g.rotation.y = Math.atan2(P.x - P.ox, P.z - P.oz);
  if (!M.gen) M.gen = std({ color: 0xc8a02a, roughness: 0.6, metalness: 0.4 });
  const box = (w, h, d, m, x, yy, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, yy, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  box(1.4, 0.9, 0.8, M.gen, 0, 0.45, 0); box(0.6, 0.3, 0.6, M.poleM, -0.3, 1.05, 0); box(0.12, 0.6, 0.12, M.poleM, 0.5, 1.2, 0.2);
  P.hot = box(0.14, 0.14, 0.02, M.sirenM, 0.4, 0.7, -0.41);
  zmAddMesh(g); P.prop = g;
}
function zmActNear(a) {
  const N = ZM.pts[ZM.stage + 1];
  return N && N.act && !ZM.finEnd && game.state === 'live' && tcOkAt(N) && Math.hypot(a.pos.x - N.ox, a.pos.z - N.oz) < 2.2 && Math.abs(a.pos.y - N.y) < 1.6 ? N : null;
}
function zmActStart(a) {
  const N = zmActNear(a); if (!N || !a.alive || a.downed || a.zmPin || a.zHeal || a.zAct) return false;
  a.zAct = game.time; a.reloading = false; a.zoom = 0;
  if (a === player) Snd.play('boxOpen', { vol: 0.5 });
  return true;
}
function zmActTick(s) {
  const N = ZM.pts[ZM.stage + 1];
  if (!N || !N.act || s.downed || s.zmPin || !s.alive || Math.hypot(s.pos.x - N.ox, s.pos.z - N.oz) > 2.6) { s.zAct = 0; return; }
  if (!zmHeld(s, 'e', s.zAct)) { s.zAct = 0; hintA(s, '已取消 — 要一直按住才會完成', 1.2); return; }
  s.vel.x *= 0.5; s.vel.z *= 0.5;
  if (game.time - s.zAct >= ZM_ACT_T) { for (const o of zmSv()) o.zAct = 0; zmAdvance(N, s); }
}
function zmCrateKits(P) { if (P.crate) P.crate.kits.forEach((m, i) => { m.visible = i < P.kits; }); }
// 雨絲使用同一批線段，依世界座標循環，轉動鏡頭時不會跟著畫面移動。
function zmRain() {
  const count = game.quality === 'high' ? 2200 : game.quality === 'mid' ? 1100 : 480;
  const geo = new THREE.BufferGeometry(), points = new Float32Array(count * 6);
  for (let i = 0; i < points.length; i += 6) {
    points[i] = points[i + 3] = Math.random() * 30;
    points[i + 1] = points[i + 4] = Math.random() * 14;
    points[i + 2] = points[i + 5] = Math.random() * 30;
  }
  const ends = new Float32Array(count * 2);
  for (let i = 1; i < ends.length; i += 2) ends[i] = 1;
  geo.setAttribute('position', new THREE.BufferAttribute(points, 3));
  geo.setAttribute('tail', new THREE.BufferAttribute(ends, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { clock: { value: 0 }, amount: { value: 0 } },
    vertexShader: `
      uniform float clock, amount;
      attribute float tail;
      varying float opacity;
      void main() {
        float speed = 0.88 + 0.25 * fract(position.x * 13.7);
        vec3 wind = vec3(2.6, -13.0, 0.85) * speed;
        vec3 span = vec3(30., 14., 30.);
        vec3 offset = mod(position + wind * clock - cameraPosition, span) - span * 0.5;
        float dist = length(offset);
        opacity = amount * (1.0 - smoothstep(8., 14., dist)) * smoothstep(0.65, 2.4, dist)
                * (1.0 - smoothstep(5., 7., abs(offset.y))) * (1.0 - tail * 0.92);
        gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + offset - wind * tail * 0.021, 1.);
      }`,
    fragmentShader: `varying float opacity;
      void main(){ gl_FragColor = vec4(0.61, 0.71, 0.82, opacity); }`
  });
  const rain = new THREE.LineSegments(geo, mat);
  rain.frustumCulled = false;
  return zmAddMesh(rain);
}
// 只在開局擺放碎石、散落的公告與隔離區標誌。同一張地圖使用相同配置，不改變碰撞與導航。
function zmStreetDetails(w) {
  let seed = 12761;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const count = game.quality === 'low' ? 280 : 840, matrix = new THREE.Object3D();
  const batch = (geo, mat, n) => {
    const m = zmAddMesh(new THREE.InstancedMesh(geo, mat, n));
    // Three r128 依目前 count 配置 instanceColor，必須在清空數量之前建立。
    m.setColorAt(0, new THREE.Color(1, 1, 1));
    m.count = 0; m.frustumCulled = false; m.receiveShadow = true; w.batches.push(m);
    return m;
  };
  const place = (m, x, y, z, yaw, sx, sy, sz, shade = 1) => {
    if (m.count >= m.instanceMatrix.count) return;
    matrix.position.set(x, y, z); matrix.rotation.set(0, yaw, 0); matrix.scale.set(sx, sy, sz); matrix.updateMatrix();
    m.setMatrixAt(m.count, matrix.matrix);
    m.setColorAt(m.count++, new THREE.Color(shade, shade, shade));
  };
  if(CUR_MAP!=='aquarium')zmStreetProps(batch,place,random,count);
  { const old = new Set(w.batches), out = []; for (const m of w.batches) { out.push(...cullSplit(m)); scene.remove(m); m.dispose(); } ZM.meshes = ZM.meshes.filter(m => !old.has(m)); out.forEach(zmAddMesh); w.batches = out; }   // 街景零件切格,看不到的不畫
  const canvas = makeCanvas(64, 64), c = canvas.getContext('2d'), fade = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, '#000000a8'); fade.addColorStop(0.46, '#00000060'); fade.addColorStop(1, '#00000000');
  c.fillStyle = fade; c.fillRect(0, 0, 64, 64);
  w.shadow = batch(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    map: canvasTex(canvas, { repeat: false }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2
  }), 96);
  w.shadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  w.matrix = matrix;
}
function zmStreetProps(batch,place,random,count){
  const stone = batch(new THREE.DodecahedronGeometry(1, 0), std({ color: 0x99897a, flatShading: true }), count);
  const print = makeCanvas(256, 320), ink = print.getContext('2d');
  ink.fillStyle = '#c4bba6'; ink.fillRect(0, 0, 256, 320);
  ink.fillStyle = '#622c22'; ink.fillRect(14, 16, 228, 38);
  ink.fillStyle = '#dcd5bf'; ink.font = 'bold 23px sans-serif'; ink.fillText('EVACUATION', 34, 44);
  ink.fillStyle = '#48413a';
  for (let j = 0; j < 20; j++) ink.fillRect(18, 77 + j * 11, 120 + random() * 96, 4);
  const sheet = new THREE.PlaneGeometry(1, 1, 3, 2); sheet.rotateX(-Math.PI / 2);
  const verts = sheet.attributes.position;
  for (let j = 0; j < verts.count; j++) verts.setY(j, random() * 0.018 + (j === 3 ? 0.038 : 0));
  sheet.computeVertexNormals();
  const paper = batch(sheet, std({ map: canvasTex(print, { srgb: true }), side: THREE.DoubleSide }), 180);
  const sign = makeCanvas(512, 256), ctx = sign.getContext('2d');
  ctx.fillStyle = '#211f19'; ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#c59a4c'; ctx.fillRect(7, 7, 498, 242);
  ctx.fillStyle = '#241f19'; ctx.textAlign = 'center'; ctx.font = '900 57px sans-serif'; ctx.fillText('QUARANTINE', 256, 92);
  ctx.fillRect(18, 110, 476, 88); ctx.fillStyle = '#e2d9bc'; ctx.font = 'bold 46px sans-serif'; ctx.fillText('封 鎖 區', 256, 170);
  ctx.fillStyle = '#241f19';
  for (let x = -10; x < 510; x += 42) { ctx.beginPath(); ctx.moveTo(x, 244); ctx.lineTo(x + 22, 207); ctx.lineTo(x + 42, 207); ctx.lineTo(x + 20, 244); ctx.fill(); }
  for (let i = 0; i < 3600; i++) { ctx.fillStyle = random() < 0.5 ? '#1b19154a' : '#eed9ac30'; ctx.fillRect(random() * 512, random() * 256, random() * 4, random() * 6); }
  const boards = batch(new THREE.PlaneGeometry(1, 1), std({ map: canvasTex(sign, { srgb: true, repeat: false }), roughness: 0.74 }), 28);
  const sites = [];
  for (const b of boxes) {
    if (!['wall','wall2','concrete'].includes(b.mat) || b.min.y > 0.1 || b.max.y < 2.7) continue;
    for (let j = 0; j < 4; j++) {
      const alongX = j < 2, right = j % 2, axis = alongX ? 'x' : 'z', len = b.max[axis] - b.min[axis];
      if (len < 4) continue;
      const nx = alongX ? 0 : right ? 1 : -1, nz = alongX ? right ? 1 : -1 : 0;
      const x = alongX ? b.min.x + 1.4 + random() * (len - 2.8) : right ? b.max.x : b.min.x;
      const z = alongX ? right ? b.max.z : b.min.z : b.min.z + 1.4 + random() * (len - 2.8);
      if (!boxFree(x + nx, z + nz, 0.6, 0.1, 2.6) || Math.abs(x) > 100 || Math.abs(z) > 100) continue;
      if(CUR_MAP==='tunnel' && z>27) continue;
      sites.push({x, z, nx, nz});
    }
  }
  for (let i = sites.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1)); [sites[i], sites[j]] = [sites[j], sites[i]];
  }
  const selected = [];
  for (const s of sites) {
    const {x, z, nx, nz} = s;
    if (selected.length < 28 && selected.every(p => Math.hypot(p.x - x, p.z - z) > 23)) {
      selected.push(s); place(boards, x + nx * 0.045, 1.88, z + nz * 0.045, Math.atan2(nx, nz), 1.48, 0.74, 1);
    }
    for (let j = 0; j < 8 && stone.count < count; j++) {
      const sideways = (random() - 0.5) * 3, out = 0.11 + random() ** 2 * 1.1;
      const px = x + nz * sideways + nx * out, pz = z - nx * sideways + nz * out;
      const r = 0.035 + random() ** 2 * 0.14;
      place(stone, px, 0.12 * r, pz, random() * TAU, r, r * 0.47, r * 0.74, 0.35 + random() * 0.66);
    }
    if (random() < 0.48) for (let j = 0; j < 3; j++) {
      const out = 0.75 + random() * 4.5, l = (random() - 0.5) * 3;
      place(paper, x + nx * out + nz * l, 0.008, z + nz * out - nx * l, random() * TAU, 0.23, 1, 0.31, 0.46 + random() * 0.5);
    }
  }
  zmStreets(batch, place, random, selected);
}
function zmContact(w) {
  const shadow = w.shadow, o = w.matrix; shadow.count = 0;
  for (const a of actors) {
    if (a === player || !a.model.visible || !a.onGround || !nearCam(a.pos, 36) || shadow.count >= 96) continue;
    const low = a.zCrawl || a.downed || !a.alive, size = a.zScale || 1;
    o.position.copy(a.pos); o.position.y += 0.014;
    o.rotation.set(0, a.yaw, 0); o.scale.set(size * 0.92, 1, size * (low ? 2.55 : 1.14));
    o.updateMatrix(); shadow.setMatrixAt(shadow.count++, o.matrix);
  }
  shadow.instanceMatrix.needsUpdate = true;
}
function zmWeatherStart() {
  LOOK.off();
  InfectedAudio.prepare();
  // 只在屍潮求生模式預備音樂，不延長主選單載入。
  if(!HordeMusic.buffer)setTimeout(()=>{if(isZm() && inGame())HordeMusic.prepare();},350);
  const storm = zmCh().atmos === 'storm';
  ZM.weather = { rain: storm ? zmRain() : null, batches: [], inv: new THREE.Quaternion(),
    sunColor: vmSun.color.clone(), sunPosition: vmSun.position.clone(), sunPower: vmSun.intensity,
    fillColor: vmFill.color.clone(), fillPower: vmFill.intensity };
  zmStreetDetails(ZM.weather);
  if (storm) {
    MATS.ground.onBeforeCompile = zmWetAsphalt;
    MATS.ground.needsUpdate = true;
  }
}
// 沿用柏油的法線、粗糙度與天空反射，讓積水集中在不規則的低窪處。
function zmWetAsphalt(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
    vec2 road = vUv * 3.7;
    float pools = sin(road.x + 1.2 * sin(road.y)) + sin(road.y * 1.43 + 0.6 * sin(road.x * 2.3));
    float water = smoothstep(-0.65, 0.52, pools * 0.44 + (0.52 - roughnessFactor) * 1.9);
    diffuseColor.rgb *= mix(0.78, 0.46, water);
    roughnessFactor = mix(roughnessFactor * 0.78, 0.135, water);
  `).replace('#include <normal_fragment_maps>', `vec3 dryNormal = normal;
    #include <normal_fragment_maps>
    normal = normalize(mix(normal, dryNormal, water * 0.86));
  `);
}
function zmWeatherView() {
  const w = ZM.weather;
  if (!w) return;
  zmContact(w);
  // 以相機空間的日照方向取代固定棚燈，遮蔽強度跟隨室內外曝光漸變。
  w.inv.copy(camera.quaternion).invert();
  vmSun.position.copy(SUN_DIR).applyQuaternion(w.inv);
  vmSun.color.copy(sun.color);
  vmSun.intensity = sun.intensity * (0.19 + 0.94 * ENV.sunVis) * (1 - 0.6 * ENV.indoor);
  vmFill.color.copy(hemi.color).lerp(w.fillColor, 0.42);
  vmFill.intensity = 0.48 + 0.14 * ENV.indoor;
  if (w.rain) {
    w.rain.material.uniforms.clock.value = game.time;
    w.rain.material.uniforms.amount.value = ENV.roof ? 0 : 0.19;
    w.rain.visible = !ENV.roof;
  }
}
function zmWeatherClear() {
  const w = ZM.weather;
  if (!w) return;
  vmSun.position.copy(w.sunPosition); vmSun.color.copy(w.sunColor); vmSun.intensity = w.sunPower;
  vmFill.color.copy(w.fillColor); vmFill.intensity = w.fillPower;
  for (const m of w.batches) {
    m.geometry.dispose(); if (m.material.map) m.material.map.dispose(); m.material.dispose(); m.dispose();
  }
  if (w.rain) {
    w.rain.geometry.dispose(); w.rain.material.dispose();
    delete MATS.ground.onBeforeCompile;
    MATS.ground.needsUpdate = true;
  }
  ZM.weather = null;
}
function zmClear() {
  Dread.clear(); CINE.clear();
  zxClear();
  InfectedDamage.clear();
  InfectedAudio.clear();
  ZM.hordeOn=false;
  HordeMusic.set(false);
  Snd.setRain(false);
  campaignDispose(ZM.campaign); ZM.campaign=null;
  metroClear(); zmGatesClear(); barrelClear(); ZM.blast = null; ZM.talk = null; ZM.talkT = 0; ZM.lore = null;
  zmWeatherClear();
  zmCageClear(); zmRemoveRoom(); zmPuzClear(); ZM.shockSeen = 0;
  zmTrainClear();
  if (ZM.gate) { const i = boxes.indexOf(ZM.gate.b); if (i >= 0) { boxes.splice(i, 1); buildCollisionGrid(); } ZM.gate = null; } zmGlintClear(); for (const g of ZM.canMeshes || []) scene.remove(g); ZM.fuel = null; ZM.cans = []; ZM.canMeshes = []; ZM.canKind = null; ZM.heli = null; ZM.outro = null; if (ZM.cine) { ZM.cine = null; zmCineUI(false); }
  for (const m of ZM.meshes) scene.remove(m); ZM.meshes = [];
  for (const p of ZM.pools) scene.remove(p.mesh); ZM.pools = [];
  for (const s of ZM.spits) scene.remove(s.mesh); ZM.spits = [];
  ZM.beam = null;
  const b = $('zmBar'); if (b) b.classList.add('hide'); const ti = $('zmTitle'); if (ti) ti.classList.remove('on'); const us = $('zmUse'); if (us) us.innerHTML = us._h = ''; document.documentElement.classList.remove('zmplay'); const tp = $('zmTeam'); if (tp) tp.classList.add('hide'); const bl = $('zmBile'); if (bl) bl.style.opacity = 0;
}
// 黃昏、起霧:整張地圖暗下來
// 白天的地圖也要有末日感:厚雲、低彩度、壓低的天光,只留一道殘陽
function zmMood(th) {
  const G = {
    beian: { sun: 0x9db4dc, sunI: 0.8, hemi: [0x7f95b4, 0x434a54, 0.62], fog: 0x1b2632, fogD: 0.0092, sunDir: [-0.4, 0.5, 0.55],
      sky: { zen: [0.035, 0.055, 0.095], hor: [0.17, 0.22, 0.29], gnd: [0.09, 0.12, 0.16], glow: [0.55, 0.66, 0.85], glowI: 0.35, cld: [0.08, 0.105, 0.15], cldLit: [0.27, 0.33, 0.42], cldK: 1.05 } },
    jingcheng: { sun: 0xf0d8c0, sunI: 1.0, hemi: [0xa0aebe, 0x575650, 0.68], fog: 0x68727c, fogD: 0.0135, sunDir: [0.75, 0.3, -0.35],
      sky: { zen: [0.24, 0.29, 0.36], hor: [0.5, 0.52, 0.54], gnd: [0.28, 0.3, 0.32], glow: [1, 0.78, 0.56], glowI: 0.5, cld: [0.32, 0.36, 0.41], cldLit: [0.68, 0.64, 0.6], cldK: 1.1 } },
    yunding: { sun: 0xa8c0ea, sunI: 0.95, hemi: [0x8ea8cc, 0x566478, 0.6], fog: 0x232e3e, fogD: 0.0068, sunDir: [-0.45, 0.5, 0.42],
      sky: { zen: [0.05, 0.075, 0.13], hor: [0.2, 0.26, 0.36], gnd: [0.12, 0.15, 0.2], glow: [0.6, 0.72, 0.95], glowI: 0.3, cld: [0.11, 0.14, 0.2], cldLit: [0.34, 0.42, 0.55], cldK: 1.05 } },
    yunling: { sun: 0xdfe6ea, sunI: 1.15, hemi: [0xa4b4bc, 0x545c4c, 0.72], fog: 0x394347, fogD: 0.0036, sunDir: [-0.5, 0.42, 0.5],
      sky: { zen: [0.34, 0.4, 0.45], hor: [0.6, 0.66, 0.68], gnd: [0.36, 0.4, 0.4], glow: [0.9, 0.88, 0.8], glowI: 0.3, cld: [0.42, 0.47, 0.5], cldLit: [0.74, 0.77, 0.77], cldK: 1.15 } },
    strait: { sun: 0xffa466, sunI: 1.45, hemi: [0x8a9db4, 0x4c453f, 0.52], fog: 0x33282a, fogD: 0.0042, sunDir: [0.55, 0.24, -0.6],
      sky: { zen: [0.11, 0.14, 0.19], hor: [0.58, 0.38, 0.29], gnd: [0.18, 0.18, 0.19], glow: [1, 0.45, 0.2], glowI: 0.95, cld: [0.21, 0.22, 0.26], cldLit: [0.78, 0.44, 0.29], cldK: 1.0 } },
    islet: { sunI: 0.75, hemi: [0x93a4b0, 0x4b4d49, 0.62], fog: 0x59666e, fogD: 0.0128,
      sky: { zen: [0.16, 0.2, 0.24], hor: [0.35, 0.4, 0.43], gnd: [0.2, 0.21, 0.22], glow: [0.6, 0.64, 0.68], glowI: 0.2, cld: [0.24, 0.27, 0.3], cldLit: [0.44, 0.47, 0.5], cldK: 1.15 } },
    refinery: { sun: 0xff9550, sunI: 1.6, hemi: [0x8fa3bf, 0x554a43, 0.54], fog: 0x5b4c47, fogD: 0.0078,
      sky: { zen: [0.08, 0.12, 0.19], hor: [0.62, 0.36, 0.24], gnd: [0.2, 0.19, 0.19], glow: [1, 0.4, 0.13], glowI: 1.05, cld: [0.17, 0.18, 0.22], cldLit: [0.88, 0.43, 0.23], cldK: 1.0 } }
  }[CUR_MAP];
  return G ? Object.assign({}, th, G) : th;
}
function zmAtmos() {
  zmWeatherStart();
  const def = MAPDEFS[CUR_MAP] || MAPDEFS.dust, th = def.theme, sd = th.sunDir;
  if (zmCh().atmos === 'map') { applyTheme(zmMood(th)); return; }   // 地圖自己的天色,再壓上陰沉的雲層
  if (zmCh().atmos === 'underground') {
    applyTheme(Object.assign({}, th, { sunI:0.05, hemi:[0x718995,0x393e47,0.44], fog:0x14212a, fogD:0.023 }));
    return;
  }
  if (zmCh().atmos === 'storm') {   // 第三章:暴風雨前的港口,鉛灰色天空、濃霧
    applyTheme(Object.assign({}, th, {
      sun: 0x9fb0c8, sunI: 0.42, hemi: [0x879db4, 0x3d454e, 0.60], fog: 0x18212a, fogD: 0.017, sunDir: [sd[0], 0.35, sd[2]],
      sky: { zen: [0.12, 0.14, 0.17], hor: [0.34, 0.36, 0.38], gnd: [0.16, 0.17, 0.18], glow: [0.7, 0.75, 0.85], glowI: 0.3, cld: [0.24, 0.26, 0.29], cldLit: [0.5, 0.52, 0.56], cldK: 0.95 },
    }));
    return;
  }
  if (zmCh().atmos === 'sunrise') {   // 第七章:海上日出,金色的低角度陽光、淡淡的海霧
    applyTheme(Object.assign({}, th, {
      sun: 0xffa868, sunI: 1.5, hemi: [0x93a6c0, 0x4e453f, 0.5], fog: 0x6d5a50, fogD: 0.0062,
      sky: { zen: [0.13, 0.18, 0.27], hor: [0.72, 0.43, 0.29], gnd: [0.2, 0.2, 0.22], glow: [1, 0.55, 0.26], glowI: 1.0, cld: [0.30, 0.29, 0.33], cldLit: [0.92, 0.54, 0.34], cldK: 0.8 },
    }));
    return;
  }
  if (zmCh().atmos === 'dawn') {   // 第二章:陰天的清晨,灰藍色的霧
    applyTheme(Object.assign({}, th, {
      sun: 0xffbd92, sunI: 0.95, hemi: [0x90a5c0, 0x544c46, 0.54], fog: 0x3b444f, fogD: 0.0135, sunDir: [-sd[0], 0.28, -sd[2]],
      sky: { zen: [0.24, 0.29, 0.37], hor: [0.66, 0.6, 0.56], gnd: [0.3, 0.29, 0.28], glow: [1, 0.66, 0.42], glowI: 0.6, cld: [0.52, 0.54, 0.58], cldLit: [0.95, 0.72, 0.55], cldK: 0.85 },
    }));
    return;
  }
  applyTheme(Object.assign({}, th, {
    sun: 0xff8a50, sunI: 1.05, hemi: [0x7f98bd, 0x4a3d42, 0.56], fog: 0x1a1d26, fogD: 0.016, sunDir: [sd[0], 0.2, sd[2]],
    sky: { zen: [0.07, 0.10, 0.17], hor: [0.46, 0.25, 0.20], gnd: [0.13, 0.11, 0.11], glow: [1, 0.36, 0.16], glowI: 0.85, cld: [0.16, 0.16, 0.20], cldLit: [0.80, 0.34, 0.22], cldK: 0.78 },
  }));
}
// 第二章撤離點:遠離起點、平坦、頭上沒有遮蔽的空地 (直升機才降得下來)
function zmFindHeliSpot() {
  const S = PTS.tsp, out = [], up = new V3(0, 1, 0), comp = zmComp(S[0], S[1]);
  let far = 0; for (const n of NAV.nodes) far = Math.max(far, Math.hypot(n.x - S[0], n.z - S[1]));
  for (let k = 0; k < NAV.nodes.length; k += 2) {
    const n = NAV.nodes[k], d = Math.hypot(n.x - S[0], n.z - S[1]); if (d < far * 0.55 || n.c !== comp) continue;
    const y = n.y != null ? n.y : topGround(n.x, n.z); let ok = true;
    for (const [dx, dz] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, 3], [3, -3], [-3, -3]]) {
      const x = n.x + dx, z = n.z + dz;
      if (!isWalkCell(x, z) || Math.abs(groundAt(x, z, y + 1) - y) > 0.4 || !areaFree(x, z, 0.6, y) || rayWorld(new V3(x, y + 2.2, z), up, 40)) { ok = false; break; }
    }
    if (ok) out.push({ x: n.x, z: n.z, d });
  }
  out.sort((a, b) => b.d - a.d);
  const p = out.length ? pick(out.slice(0, 8)) : null;
  if (p) return [p.x, p.z];
  const B = PTS.B || PTS.A; return [B[0], B[1]];
}
// 第二章前半:離起點 (地下掩體) 最遠、空曠的地方當作營地後門
function zmFindExit(S) {
  const comp = zmComp(S[0], S[1]), out = [];
  for (let k = 0; k < NAV.nodes.length; k += 2) {
    const n = NAV.nodes[k]; if (n.c !== comp || zmInRoomXZ(n.x, n.z, 3)) continue;
    const y = n.y != null ? n.y : topGround(n.x, n.z); if (!areaFree(n.x, n.z, 1.5, y)) continue;
    out.push({ x: n.x, z: n.z, d: Math.hypot(n.x - S[0], n.z - S[1]) });
  }
  out.sort((a, b) => b.d - a.d);
  const p = out.length ? pick(out.slice(0, 6)) : null; return p ? [p.x, p.z] : [PTS.tsp[0], PTS.tsp[1]];
}
// 第三章:碼頭邊 (南側海面) 找一段空地停巡邏艇
function zmFindDockSpot() {
  if (MAPDEFS[CUR_MAP] && MAPDEFS[CUR_MAP].zmDock) return MAPDEFS[CUR_MAP].zmDock.slice();
  if (!MAPDEFS[CUR_MAP] || !MAPDEFS[CUR_MAP].seaSouth) return zmFindHeliSpot();
  const out = [], z = (MAP.minZ || -72) + 4.5;
  for (let x = -34; x <= 34; x += 2) { const y = topGround(x, z); if (isWalkCell(x, z) && areaFree(x, z, 2.2, y) && isWalkCell(x, z + 6)) out.push([x, z]); }
  return out.length ? pick(out) : [0, z];
}
// 跨章節:記下每個倖存者的狀態 (陣亡的下一章才復活)
function zmSaveCarry(mid) {
  ZMC.carry = zmSv().map(a => zmUp(a) ? { name: a.name, hp: Math.max(40, Math.round(a.downed ? 40 : a.hp)), armor: a.armor | 0, helmet: !!a.helmet, kits: a.zKits | 0, nades: Object.assign({}, a.nades), w: a.weapons.map(w => w && w.def ? [w.def.id, w.clip | 0, w.res | 0] : null), slot: a.slot } : { name: a.name, dead: 1, stay: mid ? 1 : 0 });
}
function zmApplyCarry(a, c) {
  a.weapons = [null, null, null, null, null];
  for (const e of c.w || []) if (e && WEAPONS[e[0]] && WEAPONS[e[0]].slot !== 3 && WEAPONS[e[0]].slot !== 4) { const w = giveWeapon(a, e[0]); if (w) { w.clip = e[1]; w.res = e[2]; } }
  if (!a.weapons[2]) giveWeapon(a, 'knife'); if (!a.weapons[1]) { const pw = giveWeapon(a, 'usp'); pw.res = 60; }
  a.nades = Object.assign({ he: 0, flash: 0, smoke: 0 }, c.nades || {}); a.nadeSel = 'he'; syncNades(a);
  a.armor = c.armor | 0; a.helmet = !!c.helmet; a.zKits = c.kits | 0; a.money = 0; a.hasKit = false;
  switchSlot(a, a.weapons[c.slot] && c.slot < 3 ? c.slot : bestSlot(a), true);
}
function zmLoot(P, list, r0 = 1.5, r1 = 5) {
  for (const [kind, id0] of list) {
    const id = id0 || kind; if (kind === 'nade' && !WEAPONS[id]) continue;
    let x = P.x, z = P.z;
    for (let k = 0; k < 20; k++) { const a = Math.random() * TAU, r = rand(r0, r1), xx = P.x + Math.cos(a) * r, zz = P.z + Math.sin(a) * r, yy = topGround(xx, zz); if (Math.abs(yy - (P.y != null ? P.y : yy)) < 0.6 && boxFree(xx, zz, 0.3, yy + 0.05, yy + 1) && !zmInRoomXZ(xx, zz, 0.5)) { x = xx; z = zz; break; } }
    spawnItem(kind, id, new V3(x, topGround(x, z) + 0.4, z), new V3(0, -1, 0), null);
  }
}
// 每段路中間撒一些彈藥、急救包、防彈衣
function zmRouteLoot() {
  for (let i = 0; i + 1 < ZM.pts.length; i++) {
    const A = ZM.pts[i], B = ZM.pts[i + 1], path = findPath(A.x, A.z, B.x, B.z, A.y, B.y);
    if (!path || path.length < 4) continue;
    for (const f of [0.33, 0.66]) {
      const n = path[Math.floor(path.length * f)], r = Math.random();
      const it = f < 0.5 ? ['ammo'] : r < 0.45 ? ['ammo'] : r < 0.7 ? ['med'] : r < 0.88 ? ['armor', 'kev'] : ['nade', 'he'];
      zmLoot({ x: n.x, z: n.z, y: n.y != null ? n.y : topGround(n.x, n.z) }, [it], 0.5, 2.5);
    }
  }
  zxRouteLoot();
}
function zmGroundItems(P, list) {
  for (const id of list) {
    const d = WEAPONS[id]; if (!d) continue;
    let x = P.x, z = P.z;
    for (let k = 0; k < 20; k++) { const a = Math.random() * TAU, r = rand(1.5, 5), xx = P.x + Math.cos(a) * r, zz = P.z + Math.sin(a) * r, yy = topGround(xx, zz); if (Math.abs(yy - P.y) < 0.6 && boxFree(xx, zz, 0.3, yy + 0.05, yy + 1)) { x = xx; z = zz; break; } }
    spawnItem('weapon', id, new V3(x, topGround(x, z) + 0.4, z), new V3(), null, { def: d, clip: d.mag || 0, res: d.mag ? d.mag * 4 : 0, sil: false, burst: false });
  }
}

// ---------------------------------------------------------------------
//  開局
// ---------------------------------------------------------------------
function zmStart() {
  game.round = 1;
  clearRoundObjects(); if (decals.length > 140) clearDecals();
  zmClear(); ZM.ch = ZM_CH[game.zmCh] ? String(game.zmCh) : '1'; zmAtmos();
  const C0 = zmCh(), ek = C0.end[0];
  if (ek === 'heli') { ZM.room = null; const HP = (MAPDEFS[CUR_MAP] || {}).zmHeli; zmBuildRoute(HP ? HP.slice() : zmFindHeliSpot()); }
  else if (ek === 'boat') { ZM.room = null; zmBuildRoute(zmFindDockSpot()); }
  else if (ek === 'truck') { ZM.room = null; const D = MAPDEFS[CUR_MAP].zmTruck; zmBuildRoute(D ? D.E.slice() : zmFindHeliSpot()); }
  else if (ek === 'train') { ZM.room = null; const T = zmTrainDef(); zmBuildRoute(T ? T.E.slice() : zmFindHeliSpot()); }
  else if (ek === 'exit') {   // 從第一章的地下掩體出發,走到地圖另一頭的出口
    let R = ZMC.room && ZMC.room.map === CUR_MAP ? ZMC.room : {...MAPDEFS.dust.zmRoom, y:0};
    if (R && !zmRoomFits(R.cx, R.cz, R.rot)) R = null;
    if (!R) R = zmFindRoom();
    const FX = (MAPDEFS[CUR_MAP] || {}).zmExit;
    if (R) { ZM.room = Object.assign({}, R); zmBuildRoom(ZM.room); const [fx, fz] = zmRoomAxes(R.rot), dd = (R.rot % 2 ? zmRoomHalf(R.rot)[0] : zmRoomHalf(R.rot)[1]); zmBuildRoute(FX ? FX.slice() : zmFindExit([R.cx + fx * (dd + 2), R.cz + fz * (dd + 2)]), [R.cx + fx * (dd + 2.5), R.cz + fz * (dd + 2.5)]); }
    else { ZM.room = null; zmBuildRoute(FX ? FX.slice() : zmFindExit(PTS.tsp)); }
  } else {
    const ZR = (MAPDEFS[CUR_MAP] || {}).zmRoom, zf = ZR && zmRoomFits(ZR.cx, ZR.cz, ZR.rot);
    const R = zf ? Object.assign({}, ZR, { y: zf.y }) : zmFindRoom();
    if (R) { ZM.room = R; R.map = CUR_MAP; ZMC.room = { cx: R.cx, cz: R.cz, rot: R.rot, y: R.y, map: CUR_MAP }; zmBuildRoom(R); zmBuildRoute(); }
    else { ZM.room = null; zmBuildRouteNoRoom(PTS.B || PTS.A); }
  }
  zmBuildProps(); barrelSpawnZm(); Dread.build(); CINE.build();
  const t = game.time, D = zmD();
  Object.assign(ZM, { stage: 0, finEnd: 0, finT0: 0, cpT: 0, hordeT: t + rand(50, 70), hordeLeft: 0, hordeSpT: 0, hordeSpot: null, ambT: t + 2, brute1: false, brute2: false, brute3: false, cine: null, win: false, endMsg: '', over: false, farT: t + 6, sirenT: 0, inT: 0 });
  ZM.hordeT += ZM_CINE_T; ZM.spT = { leaper: t + rand(30, 40), bloater: t + rand(40, 55), spitter: t + rand(55, 75), screamer: t + rand(70, 95), shocker: t + rand(25, 35) };
  const S = ZM.pts[0], sv = zmSv(), C = zmCh();
  let sp = spawnPoints('T');
  if (C.cineT === 'truck') sp = zmTruckSpawns(sp, S, ZM.pts[1]);
  if (C.fromRoom && ZM.room) { const R = ZM.room; sp = [[R.cx - 1.5, R.cz - 1.2], [R.cx + 1.5, R.cz - 1.2], [R.cx - 1.5, R.cz + 1.2], [R.cx + 1.5, R.cz + 1.2], [R.cx, R.cz], [R.cx - 0.8, R.cz], [R.cx + 0.8, R.cz], [R.cx, R.cz - 1.2], [R.cx, R.cz + 1.2]]; }
  else if (C.wreck || C.dock || C.near || ZM.ch === '2b') sp = [[S.x - 1.5, S.z - 1.5], [S.x + 1.5, S.z - 1.5], [S.x - 1.5, S.z + 1.5], [S.x + 1.5, S.z + 1.5], [S.x, S.z]];
  // 第 6 人以後:找起點附近能站的導航點,不要亂數掉進牆裡
  for (let i = sp.length; i < sv.length; i++) { const a = i * 2.4, n = nearestNode(sp[0][0] + Math.cos(a) * 2.6, sp[0][1] + Math.sin(a) * 2.6, topGround(sp[0][0], sp[0][1])); sp.push(n && Math.hypot(n.x - sp[0][0], n.z - sp[0][1]) < 7 ? [n.x, n.z] : [sp[0][0], sp[0][1]]); }
  const face = yawTo(ZM.pts[1].x - S.x, ZM.pts[1].z - S.z);
  sv.forEach((a, i) => {
    a.kills = 0; a.deaths = 0; a.revives = 0; a.zSpec = 0; const p = sp[i] || [S.x + rand(-3, 3), S.z + rand(-3, 3)], c = ZMC.carry && ZMC.carry[i];
    if (c && c.stay) { zmSpawnSurv(a, p[0], p[1], face, 100, 'mp5'); a.alive = false; a.hp = 0; a.deathT = game.time; a.model.visible = false; }   // 同一章裡陣亡的,換地圖也不會復活
    else if (c && !c.dead) { zmSpawnSurv(a, p[0], p[1], face, c.hp); zmApplyCarry(a, c); }
    else zmSpawnSurv(a, p[0], p[1], face, 100, a.isBot ? pick(['mp5', 'm3', 'ump45', 'tmp']) : 'mp5');
  });
  for (const z of actors) if (z.zkind) { z.alive = false; z.model.visible = false; z.zDeadT = -99; z.kills = 0; z.deaths = 0; }
  zmGroundItems(S, ZM_TIER[0].concat(shuffle(['mac10', 'tmp', 'deagle', 'fiveseven', 'elites', 'mp5']).slice(0, 3)));
  zmLoot(S, [['armor', 'kev'], ['armor', 'kev'], ['armor', 'helm'], ['ammo'], ['ammo'], ['ammo'], ['med'], ['nade', 'he'], ['nade', 'he']]);
  zmGroundItems(S, ['katana', 'axe']);
  zmRouteLoot();
  if (NET.host) NET.ev({ t: 'rd', rd: 1, ts: 'A', c: -1, sp: actors.map(a => [r2n(a.pos.x), r2n(a.pos.y), r2n(a.pos.z), r2n(a.yaw), a.alive ? 1 : 0, a.tp | 0]), zr: zmNetStart() });
  game.state = 'live'; game.freezeEnd = t; game.buyEnd = t; game.roundEnd = t + 3600;
  resetSpectator();
  zmCineStart();
  $('deadInfo').classList.add('hide');
}
// 章節片頭字卡
function zmTitleCard(tag, name, intro) {
  const el = zmEl('zmTitle', ''); clearTimeout(el._t);
  const keys = [['按住 H', '急救包'], ['按住 E', '拿東西'], ['右鍵', '推開'], ['F', '手電筒'], ['按住 E', '救人'], ['T', '腎上腺素']];
  el.innerHTML = `<div class="t">${tag}</div><div class="n">${name}</div><div class="l"></div><div class="i">${intro}</div><div class="k">${keys.map(k => `<kbd>${k[0]}</kbd>${k[1]}`).join('')}</div>`;
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
  el._t = setTimeout(() => el.classList.remove('on'), 7500);
}
function zmIntro() {
  const C = zmCh();
  if (!ZM.stage) zmTalk(C.open, true);
  zmTitleCard(C.tag, C.name, C.intro);
}

// ---------------------------------------------------------------------
//  殭屍:重生、思考、移動、攻撃
// ---------------------------------------------------------------------
function zmHiddenSpot(minD, maxD, ahead) {
  const sv = zmSv().filter(zmUp), N = zyNodes() || ydNodes() || qtNodes() || NAV.nodes; if (!sv.length || !N.length) return null;
  { const q = zyHordeSpot() || bkSeaSpot(minD, maxD) || dqSeaSpot(minD, maxD); if (q) return q; }
  const obj = ZM.pts[Math.min(ZM.stage + 1, ZM.pts.length - 1)];
  const objD = Math.min(...sv.map(s => Math.hypot(s.pos.x - obj.x, s.pos.z - obj.z)));
  for (let k = 0; k < 45; k++) {
    const n = N[(Math.random() * N.length) | 0]; let dmin = 1e9;
    for (const s of sv) dmin = Math.min(dmin, Math.hypot(n.x - s.pos.x, n.z - s.pos.z));
    if (zmBlocked(n)) continue;
    if (dmin < minD || dmin > maxD || zmInRoomXZ(n.x, n.z, 1) || zmTrainZone(n.x, n.z)) continue;
    if (ahead && k < 30 && Math.hypot(n.x - obj.x, n.z - obj.z) > objD + 6) continue;   // 多半出現在前進方向
    const y = n.y != null ? n.y : topGround(n.x, n.z);
    if (sv.some(s => los(s.pos.x, s.pos.y + s.eyeH, s.pos.z, n.x, y + 1.5, n.z) || los(s.pos.x, s.pos.y + s.eyeH, s.pos.z, n.x, y + 0.4, n.z))) continue;
    return { x: n.x, y, z: n.z };
  }
  return null;
}
function zmSpawnAt(z, P, rush) {
  if (!P || z.alive) return false;
  InfectedDamage.restore(z);
  const K = ZK[z.zkind], t = game.time;
  let x = P.x + rand(-1.5, 1.5), zz = P.z + rand(-1.5, 1.5), y = groundAt(x, zz, P.y + 1.5);
  if (Math.abs(y - P.y) > 0.6 || !boxFree(x, zz, PR, y + 0.05, y + STAND_H)) { x = P.x; zz = P.z; y = P.y; }
  z.pos.set(x, y, zz); z.vel.set(0, 0, 0); z.tp = (z.tp | 0) + 1; z.inp = null; z.yaw = rand(0, TAU); z.pitch = 0;
  z.model.userData.pace = 0; z.model.userData.stepPhase = z.zSeed % 1;
  z.zSwing = z.nid % 3; z.zAtkAt = -10; z.zBite = false; z.zHand = z.nid % 2 ? 1 : -1;
  z.zCrawl = z.zBornVar === 'crawler';
  const V = ZV[z.zBornVar || z.zVar];
  z.hp = V ? V.hp : Math.round(K.hp * (z.zkind === 'brute' ? zmD().bruteHp : 1)); z.alive = true; z.downed = false; z.crouch = false; z.height = STAND_H; z.eyeH = STAND_EYE; z.onGround = true;
  z.deathT = 0; z.sched = []; z.target = null; z.targetVis = false; z.path = null; z.zst = rush ? 'chase' : 'idle'; z.zRush = !!rush; z.lp = 0; z.zPin = null;
  z.atkT = t + 0.4; z.scT = 0; z.scCD = t + rand(3, 6); z.zTwT = t + rand(0.5, 2); z.zHitAt = 0; z.stunT = 0; z.wanderT = 0; z.thinkT = rand(0, 0.3); z.zDeadT = 0; z.deathHS = false; z.lpCD = t + 2; z.spCD = t + rand(2, 4); z.groanT = t + rand(1, 6);
  z.lastPos.copy(z.pos); z.stuckCheckT = t + 1; z.stuckT = 0;
  z.model.visible = true; z.model.position.copy(z.pos); z.model.rotation.set(0, z.yaw, 0); z.bkUp = 0; if (P.sea != null) bkClimb(z); z.dqTank = 0; z.dqUp = 0; z.tcUp = 0; if (P.mud) { if (tcOn()) tcRise(z); else dqRise(z); }
  return true;
}
// 從池子裡找一隻可以用的普通殭屍 (死掉最久的;沒有就把遠處閒晃的收回來)
function zmFreeCommon() {
  let best = null, bt = 1e9;
  for (const z of actors) if (z.zkind === 'common' && !z.alive && (z.zDeadT || -99) < bt) { bt = z.zDeadT || -99; best = z; }
  if (best && game.time - (best.zDeadT || -99) > (cvOn() ? 0.9 : 1.5)) return best;
  const sv = zmSv().filter(s => s.alive);
  for (const z of actors) {
    if (z.zkind !== 'common' || !z.alive || z.zst === 'chase') continue;
    if (sv.every(s => Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) > 45)) { zmRecycle(z); return z; }
  }
  return null;
}
function zmRecycle(z) { z.alive = false; z.hp = 0; z.zDeadT = game.time - 30; z.model.visible = false; z.tp = (z.tp | 0) + 1; z.pos.y = -60; }
function zmLive(kind) { let n = 0; for (const z of actors) if (z.zkind === kind && z.alive) n++; return n; }
function zmAggro(z, s) {
  if (z.zst !== 'chase') { z.zst = 'chase'; if (Math.random() < 0.55) { zmSnd(z, Math.random() < 0.5 ? 'zAlert' : 'zGroan', 0.9, 11); NET.ev({ t: 'zal', i: z.nid }); } }
  if (s) z.target = s;
}
// 開槍、腳步聲:附近的殭屍會被吸引過來
function zmHear(src, pos, radius) {
  if (qtHear(src, pos, radius)) return;                          // 第十三章:鐘聲蓋過槍聲
  const r = radius * 0.6;
  for (const z of actors) if (z.zkind && z.alive && z.zst !== 'chase' && Math.hypot(z.pos.x - pos.x, z.pos.z - pos.z) < r) zmAggro(z, src && src.team === 'CT' ? src : null);
}
function zmOnHurt(z, att, part) {
  if (!z.zkind) return;
  zmAggro(z, att && att.team === 'CT' ? att : null);
  if (z.hp > 0 && nearCam(z.pos, 26) && game.time > (z.zPainAt || 0)) { z.zPainAt = game.time + 0.9; if (z.zkind === 'brute') InfectedAudio.voice(z, 'zBruteAtk', { vol: 0.7, range: 12, group: 'zPain', limit: 3 }); else InfectedAudio.voice(z, 'zPain', { vol: 0.7, range: 6, curve: 1.6, jitter: 0.1, group: 'zPain', limit: 3 }); }
  if (z.zkind === 'common') z.stunT = game.time + 0.12;          // 中彈會踉蹌一下
  // 腿被打斷:倒在地上用爬的繼續追
  if (z.zkind === 'common' && part === 'legs' && !z.zCrawl && z.hp > 0 && z.zVar !== 'riot' && Math.random() < 0.45) { z.zCrawl = true; z.stunT = game.time + 0.6; zmSnd(z, 'zAlert', 1, 9); }
}
// 防暴屍:正面有護具,子彈打在身體、頭盔正面幾乎無效
function zmArmor(v, att, part) {
  if (v.zVar !== 'riot' || !att || part === 'legs') return 1;
  const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), dx = att.pos.x - v.pos.x, dz = att.pos.z - v.pos.z, d = Math.hypot(dx, dz) || 1;
  if ((fx * dx + fz * dz) / d < 0.35) return 1;                 // 從側面、背後打
  if (nearCam(v.pos, 30)) Snd.play('kevlar', { pos: new V3(v.pos.x, v.pos.y + 1.3, v.pos.z), vol: 0.7, range: 6, curve: 1.6 });
  return part === 'head' ? 0.25 : 0.1;
}
function zmPickTarget(z) {
  const t = game.time; let best = null, bd = 1e9;
  for (const s of actors) {
    if (s.team !== 'CT' || !s.alive || s.isHostage || s.zCaged) continue;
    if (z.zkind === 'leaper' && s.zmPin) continue;
    let d = Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z);
    if (s.zTk === 2) d += 7;   // 駕駛坐在車廂裡
    if (s.zBd) d += 40;        // 已經上車的打不到
    if (s.downed) d += 4; if (s.zBile > t) d -= 30; if (tcHeld(s)) d -= 10; if (z.zkind === 'leaper' && !s.downed) d -= 3;
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}
function zmSees(z, s) { return los(z.pos.x, z.pos.y + 1.6 * (z.zScale || 1), z.pos.z, s.pos.x, s.pos.y + (s.crouch || s.downed ? 0.7 : 1.4), s.pos.z); }
function zmThink(z) {
  if (zmCine()) return;
  const t = game.time, tg = ydLure(z) || qtLure(z) || tcLure(z) || zmPickTarget(z);
  if (!tg) { z.zst = 'idle'; z.target = null; return; }
  const d = Math.hypot(tg.pos.x - z.pos.x, tg.pos.z - z.pos.z);
  if (z.zst !== 'chase') {
    if (qtOn() ? qtWakes(z, tg, d) : d < 8 || tg.zBile > t || z.zkind !== 'common' || (d < 26 && zmSees(z, tg))) zmAggro(z, tg); else return;
  }
  z.target = tg;
  z.see = d < 45 && zmSees(z, tg);
  z.direct = d < 40 && Math.abs(tg.pos.y - z.pos.y) < 1.3 && sweepFree(z.pos.x, z.pos.z, tg.pos.x, tg.pos.z, 0.34, z.pos.y);
  if (!z.direct) {
    const end = z.path && z.path[z.path.length - 1];
    if (!z.path || t > z.repathT || (end && Math.hypot(end.x - tg.pos.x, end.z - tg.pos.z) > 4)) {
      z.path = findPath(z.pos.x, z.pos.z, tg.pos.x, tg.pos.z, z.pos.y, tg.pos.y); z.pathIdx = 0; z.repathT = t + rand(1, 1.8);
    }
  } else z.path = null;
  if (t > z.groanT) { z.groanT = t + rand(4, 9); if (Math.random() < 0.6) zmSnd(z, 'zGroan', 0.7, 9); }
}
function zmDmg(z) {
  const D = zmD();
  return z.zkind === 'brute' ? Math.round(D.dmg * 7 + 4) : z.zkind === 'common' ? D.dmg : Math.round(D.dmg * 1.5);
}
function zmZombie(z, dt) {
  const t = game.time, K = ZK[z.zkind];
  if (z.zPin) { zmPinTick(z, dt); return; }
  z.thinkT -= dt;
  if (z.thinkT <= 0) { z.thinkT = (0.2 + Math.random() * 0.15) * (actors.length > 40 && typeof TOUCH !== 'undefined' && TOUCH.on ? 1.5 : 1); zmThink(z); }
  const tg = z.target;
  let wx = 0, wz = 0, spd = 0, face = null, crouch = false;
  // 打一下的判定 (出手後 0.22 秒)
  if (z.zHitAt && t >= z.zHitAt) {
    z.zHitAt = 0; const v = z.zHitV;
    if (v && v.alive && Math.hypot(v.pos.x - z.pos.x, v.pos.z - z.pos.z) < K.reach + 0.5 && Math.abs(v.pos.y - z.pos.y) < 1.8) {
      const dir = new V3(v.pos.x - z.pos.x, 0, v.pos.z - z.pos.z).normalize();
      applyDamage(v, z, zmDmg(z), 'chest', K.wid, 1, dir, true);
      if (z.zkind === 'brute' && v.alive) { v.vel.x += dir.x * 9; v.vel.z += dir.z * 9; v.vel.y = 4; v.onGround = false; if (v === player) shake = Math.max(shake, 0.6); }
      zmContactSound(z, v, z.zBite);
      if (v === player) { shake = Math.max(shake, 0.12); }
    }
  }
  if (t < z.stunT) { /* 踉蹌 */ }
  else if (z.zst === 'chase' && tg && tg.alive) {
    const dx = tg.pos.x - z.pos.x, dz = tg.pos.z - z.pos.z, d = Math.hypot(dx, dz) || 0.01, dy = tg.pos.y - z.pos.y;
    if (z.zkind === 'leaper' && zmLeaper(z, tg, d, dx, dz, dy, dt)) return;
    if (z.zkind === 'screamer' && zmScreamer(z, tg, d, dt)) return;
    if (z.zkind === 'shocker' && zmShocker(z, tg, d, dy, dt)) return;
    if (z.zMut && zxMutant(z, tg, d, dx, dz, dy, dt)) return;
    if (z.zkind === 'bloater' && d < 1.9 && Math.abs(dy) < 1.6) { killActor(z, null, '自爆'); return; }
    let keep = 0;
    if (z.zkind === 'spitter' || z.zkind === 'screamer') {
      if (z.zkind === 'spitter' && z.see && d < 30 && t > z.spCD) { z.spCD = t + rand(6, 9); zmSpit(z, tg); }
      if (z.see && d < 11) keep = -1; else if (z.see && d < 24) keep = 0.0001;
    }
    if (d < K.reach && Math.abs(dy) < 1.6 && !keep && !tg.lure) {
      face = yawTo(dx, dz);
      if (t >= z.atkT) {
        z.atkT = t + K.rate * rand(0.85, 1.15);
        z.zAtkAt = t; z.zHitAt = t + 0.22; z.zHitV = tg;
        z.zHand = -(z.zHand || 1);
        z.zSwing = (z.zSwing + 1) % 3;
        z.zBite = !z.zCrawl && z.zkind === 'common' && d < 1.13 && z.zHand > 0;
        NET.ev({ t: 'za', i: z.nid, hand: z.zHand, swing: z.zSwing, bite: z.zBite });
        zmAttackSound(z);
      }
      if (d > 0.9) { wx = dx / d; wz = dz / d; spd = 1.5; }
    } else if (keep < 0) { wx = -dx / d; wz = -dz / d; spd = K.run * 0.7; face = yawTo(dx, dz); }
    else if (keep > 0) { face = yawTo(dx, dz); wx = Math.cos(face) * Math.sin(t * 0.7 + z.zSeed); wz = -Math.sin(face) * Math.sin(t * 0.7 + z.zSeed); spd = 1.4; }
    else {
      spd = zmRun(z) * (z.zMut ? 0.72 : 1) * bkSlow(z) * dqSlow(z) * tcSlow(z);
      const wp = !z.direct && z.path && z.path[z.pathIdx];
      if (wp) {
        const ex = wp.x - z.pos.x, ez = wp.z - z.pos.z, ed = Math.hypot(ex, ez);
        if (ed < 1.1 && z.pathIdx < z.path.length - 1) z.pathIdx++;
        if (ed > 0.01) { wx = ex / ed; wz = ez / ed; }
      } else { wx = dx / d; wz = dz / d; }
    }
  } else {
    // 閒晃:慢慢走一段,停一下
    if (t > z.wanderT) { z.wanderT = t + rand(2, 6); z.wanderA = Math.random() < (qtOn() ? 0.85 : 0.45) ? null : rand(0, TAU); }
    if (z.wanderA != null) { wx = Math.sin(z.wanderA) * -1; wz = -Math.cos(z.wanderA); spd = K.walk; if (!areaFree(z.pos.x + wx * 0.8, z.pos.z + wz * 0.8, 0.4, z.pos.y)) z.wanderA = null; }
  }
  if (face == null && (wx || wz)) face = yawTo(wx, wz);
  if (face != null) z.yaw += clamp(angDiff(z.yaw, face), -7 * dt, 7 * dt);
  // 互相推開
  for (const o of actors) {
    if (o === z || !o.alive) continue;
    const dx = z.pos.x - o.pos.x, dz = z.pos.z - o.pos.z;
    if (Math.abs(dx) > 1 || Math.abs(dz) > 1) continue;
    const d = Math.hypot(dx, dz), r = o.team === 'CT' ? 0.75 : 0.8 * Math.max(z.zScale || 1, o.zScale || 1);
    if (d < r && d > 0.001 && Math.abs(z.pos.y - o.pos.y) < 1.5) { wx += dx / d * (r - d) * 2.5; wz += dz / d * (r - d) * 2.5; if (!spd) spd = 1.5; }
  }
  setCrouch(z, crouch);
  const k = Math.min(1, dt * (z.onGround ? 9 : 1.2)), wl = Math.hypot(wx, wz);
  if (wl > 1) { wx /= wl; wz /= wl; }
  z.vel.x += (wx * spd - z.vel.x) * k; z.vel.z += (wz * spd - z.vel.z) * k;
  moveActor(z, dt);
  // 卡住:跳一下,再卡就重新找路
  if (t > z.stuckCheckT) {
    const moved = Math.hypot(z.pos.x - z.lastPos.x, z.pos.z - z.lastPos.z);
    if (spd > 2 && moved < 0.35) { z.stuckT++; if (z.onGround) z.vel.y = JUMP_V * 0.95; if (z.stuckT >= 3) { z.stuckT = 0; z.direct = false; z.path = null; z.repathT = 0; } } else z.stuckT = 0;
    z.lastPos.copy(z.pos); z.stuckCheckT = t + 0.6;
  }
  if (z.pos.y < -30) zmRecycle(z);
}
function zmRun(z) {
  if (z.zCrawl) return ZV.crawler.run;
  const V = ZV[z.zBornVar || z.zVar]; if (V) return V.run * (0.95 + 0.1 * (z.zSeed % 1));
  return ZK[z.zkind].run * (z.zkind === 'common' ? 0.92 + 0.16 * (z.zSeed % 1) : 1);
}
// 尖叫者:遠遠看到倖存者就停下來尖叫,引來一大群殭屍;要趁牠叫完之前打死
function zmScreamer(z, tg, d, dt) {
  const t = game.time;
  if (z.scT) {
    z.vel.x *= 0.7; z.vel.z *= 0.7; moveActor(z, dt);
    z.yaw += clamp(angDiff(z.yaw, yawTo(tg.pos.x - z.pos.x, tg.pos.z - z.pos.z)), -6 * dt, 6 * dt);
    if (t >= z.scT) { z.scT = 0; z.scCD = t + rand(14, 20); ZM.hordeLeft += 14; ZM.hordeSpot = null; zmScreamFx(z, true); NET.ev({ t: 'zsc', i: z.nid, d: 1 }); }
    return true;
  }
  if (z.see && d > 7 && d < 38 && t > z.scCD) { z.scT = t + 2.2; z.zAtkAt = t; zmScreamFx(z, false); NET.ev({ t: 'zsc', i: z.nid, d: 0 }); return true; }
  return false;
}
function zmScreamFx(z, done) {
  if (!done) { zmSnd(z, 'zShriek', 1.2, 30); if (nearCam(z.pos, 60)) HUD.hint('尖叫者在尖叫!快打死牠,不然會引來屍群', 2.2); }
  else HUD.center('', '尖叫者引來了屍群!', 2.5, '#ff8a5a');
}
// 撲咬者:蹲低蓄力,往目標撲過去;撲中就壓住不放,要隊友把它打死
function zmLeaper(z, tg, d, dx, dz, dy, dt) {
  const t = game.time;
  if (z.lp === 0) {
    if (d > 3 && d < 15 && z.onGround && t > z.lpCD && z.see && Math.abs(dy) < 3) { z.lp = 1; z.lpT = t + 0.55; zmSnd(z, 'zLeap', 1, 12); NET.ev({ t: 'zlp', i: z.nid }); }
    return false;
  }
  if (z.lp === 1) {
    setCrouch(z, true); z.yaw += clamp(angDiff(z.yaw, yawTo(dx, dz)), -9 * dt, 9 * dt);
    z.vel.x *= 0.8; z.vel.z *= 0.8; moveActor(z, dt);
    if (t >= z.lpT) {
      setCrouch(z, false);
      const T = 0.55, vh = clamp(d / T, 7, 22);
      z.vel.set(dx / d * vh, 5.5 + dy / T * 0.6, dz / d * vh); z.onGround = false; z.lp = 2; z.lpT = t + 1.6;
    }
    return true;
  }
  // 空中:碰到倖存者就撲倒
  moveActor(z, dt);
  for (const s of actors) {
    if (s.team !== 'CT' || !s.alive || s.zmPin) continue;
    if (Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) < 1.15 && Math.abs(s.pos.y - z.pos.y) < 1.6) { zmPin(z, s); return true; }
  }
  if ((z.onGround && t > z.lpT - 1.35) || t > z.lpT) { z.lp = 0; z.lpCD = t + rand(2.5, 4); }
  return true;
}
function zmPin(z, s) {
  z.zPin = s; s.zmPin = z; z.lp = 0; z.vel.set(0, 0, 0); z.atkT = game.time + 0.3;
  brStopRevive(s); s.zHeal = 0; s.reloading = false; s.zoom = 0; s.planting = null; s.burstQueue = 0; s.path = null;
  NET.ev({ t: 'zpn', z: z.nid, s: s.nid });
  zmPinFx(z, s);
}
function zmPinFx(z, s) {
  z.zPinAt = game.time;
  if (s === player) HUD.center('被撲咬者壓住了!', '動不了也不能開槍 — 等隊友把它打掉', 2.5, '#ff7a5a');
  else if (s.team === player.team) HUD.hint(s.name + ' 被撲咬者壓住了!快把它打掉', 2.5);
  Snd.play('bodyFall', { pos: s.pos.clone(), vol: 0.8, range: 6, curve: 1.8 });
}
function zmPinTick(z, dt) {
  const s = z.zPin, t = game.time;
  if (!s || !s.alive || s.zmPin !== z) { if (s && s.zmPin === z) s.zmPin = null; z.zPin = null; NET.ev({ t: 'zpn', z: z.nid, s: -1 }); return; }
  const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
  z.pos.set(s.pos.x + fx * 0.5, s.pos.y, s.pos.z + fz * 0.5); z.vel.set(0, 0, 0); z.onGround = true;
  z.yaw = yawTo(s.pos.x - z.pos.x, s.pos.z - z.pos.z); setCrouch(z, true);
  if (!s.isRemote) { s.vel.x = 0; s.vel.z = 0; }
  if (t >= z.atkT) { z.atkT = t + 0.45; z.zAtkAt = t; NET.ev({ t: 'za', i: z.nid, bite: true }); zmContactSound(z, s, true); applyDamage(s, z, zmD().pin, 'chest', '撲咬', 1, null, true); if (Math.random() < 0.4) zmSnd(z, 'zAttack', 0.9, 8); }
}
// 酸液者:吐一團酸液,落地變成一灘會持續傷害的酸池
function zmSpit(z, tg) {
  const o = new V3(z.pos.x, z.pos.y + 1.55, z.pos.z), P = new V3(tg.pos.x + tg.vel.x * 0.4, tg.pos.y + 0.2, tg.pos.z + tg.vel.z * 0.4);
  const dx = P.x - o.x, dz = P.z - o.z, dy = P.y - o.y, d = Math.hypot(dx, dz), T = clamp(d / 15, 0.6, 1.8), g = 12;
  const v = new V3(dx / T, (dy + 0.5 * g * T * T) / T, dz / T);
  zmSpitAdd(o, v, true);
  NET.ev({ t: 'zsp', o: [r2n(o.x), r2n(o.y), r2n(o.z)], v: [r2n(v.x), r2n(v.y), r2n(v.z)] });
  zmSnd(z, 'zSpit', 0.9, 10);
}
function zmSpitAdd(o, v, host) {
  const sp = new THREE.Sprite(zmMats().spitM); sp.scale.setScalar(0.55); sp.position.copy(o); scene.add(sp);
  ZM.spits.push({ p: o.clone(), v: v.clone(), mesh: sp, host, t0: game.time });
}
function zmSpitTick(dt) {
  for (let i = ZM.spits.length - 1; i >= 0; i--) {
    const s = ZM.spits[i], p0 = s.p.clone();
    s.v.y -= 12 * dt; s.p.addScaledVector(s.v, dt); s.mesh.position.copy(s.p);
    if (Math.random() < 0.5) PS.soft.spawn(s.p, new V3(rand(-0.2, 0.2), rand(-0.2, 0.2), rand(-0.2, 0.2)), [0.35, 0.6, 0.12], 0.35, 0.12, 0.3, 0.5, 0, 1);
    const seg = s.p.clone().sub(p0), L = seg.length(), hit = L > 0 ? rayWorld(p0, seg.clone().normalize(), L) : null;
    let land = hit ? p0.clone().addScaledVector(seg.normalize(), hit.t) : null;
    if (!land) { const gy = groundAt(s.p.x, s.p.z, p0.y + 0.5); if (s.p.y <= gy) land = new V3(s.p.x, gy, s.p.z); }
    if (!land) for (const a of actors) if (a.team === 'CT' && a.alive && Math.hypot(a.pos.x - s.p.x, a.pos.z - s.p.z) < 0.6 && s.p.y > a.pos.y && s.p.y < a.pos.y + 1.9) { land = new V3(s.p.x, a.pos.y, s.p.z); break; }
    if (land || game.time - s.t0 > 4) {
      scene.remove(s.mesh); ZM.spits.splice(i, 1);
      if (land && s.host) { const gy = groundAt(land.x, land.z, land.y + 0.6); zmPoolAdd(land.x, gy, land.z, 2.8, 7); }
    }
  }
}
function zmPoolAdd(x, y, z, r, dur, fromNet) {
  const m = new THREE.Mesh(zmMats().pool, zmMats().poolM.clone()); m.position.set(x, y + 0.04, z); m.scale.setScalar(0.3); scene.add(m);
  ZM.pools.push({ x, y, z, r, end: game.time + dur, t0: game.time, mesh: m, tick: 0 });
  if (nearCam(new V3(x, y, z), 40)) Snd.play('zAcid', { pos: new V3(x, y + 0.3, z), vol: 0.8, range: 8, curve: 1.6 });
  if (!fromNet && !NET.client) NET.ev({ t: 'zac', x: r2n(x), y: r2n(y), z: r2n(z), r, d: dur });
}
function zmPoolTick(dt) {
  const t = game.time;
  for (let i = ZM.pools.length - 1; i >= 0; i--) {
    const P = ZM.pools[i], age = t - P.t0, left = P.end - t;
    if (left <= 0) { scene.remove(P.mesh); ZM.pools.splice(i, 1); continue; }
    P.mesh.scale.setScalar(P.r * Math.min(1, 0.3 + age * 2)); P.mesh.material.opacity = 0.5 * Math.min(1, left / 1.5) * (0.85 + 0.15 * Math.sin(t * 6 + i));
    if (Math.random() < dt * 14) { const a = Math.random() * TAU, r = Math.random() * P.r * 0.9; PS.soft.spawn(new V3(P.x + Math.cos(a) * r, P.y + 0.08, P.z + Math.sin(a) * r), new V3(0, rand(0.3, 0.8), 0), [0.3, 0.5, 0.1], rand(0.5, 1), 0.1, 0.35, 0.45, 0, 0.5); }
    if (NET.client) continue;
    P.tick -= dt; if (P.tick > 0) continue; P.tick = 0.5;
    for (const s of actors) if (s.team === 'CT' && s.alive && Math.hypot(s.pos.x - P.x, s.pos.z - P.z) < P.r && Math.abs(s.pos.y - P.y) < 1.4) applyDamage(s, null, Math.round(3 + Math.min(age, 4) * 1.5), 'chest', '酸液', 1, null, true);
  }
}
// 爆裂者爆開:附近的人被噴到屍液 (畫面變綠、屍群會一直衝著他來),還會引來一小波屍潮
function zmBile(P, hits) {
  for (let i = 0; i < 40; i++) PS.soft.spawn(new V3(P.x, P.y + 1.1, P.z), new V3(rand(-4, 4), rand(0.5, 4), rand(-4, 4)), [0.32, 0.42, 0.1], rand(0.6, 1.4), 0.3, rand(1.2, 2.2), 0.7, 0.4, 1.5);
  for (let i = 0; i < 4; i++) addDecal(new V3(P.x + rand(-2, 2), P.y + 0.03, P.z + rand(-2, 2)), new V3(0, 1, 0), 'blood', rand(1, 1.8));
  if (nearCam(P, 60)) Snd.play('zSplat', { pos: new V3(P.x, P.y + 1, P.z), vol: 1.1, range: 14, curve: 1.3, rev: 0.2 });
  for (const s of hits) { s.zBile = game.time + 14; if (s === player) { HUD.center('被屍液噴到了!', '屍群會一直衝著你來', 2.5, '#b8f06a'); shake = Math.max(shake, 0.4); } }
}
function zmBileHost(z) {
  const P = z.pos.clone(), hits = [];
  for (const s of actors) if (s.team === 'CT' && s.alive && Math.hypot(s.pos.x - P.x, s.pos.z - P.z) < 4.5 && Math.abs(s.pos.y - P.y) < 2 && los(P.x, P.y + 1, P.z, s.pos.x, s.pos.y + 1, s.pos.z)) { hits.push(s); applyDamage(s, null, 5, 'chest', '屍液', 1, null, true); }
  zmBile(P, hits);
  NET.ev({ t: 'zbl', x: r2n(P.x), y: r2n(P.y), z: r2n(P.z), h: hits.map(s => s.nid) });
  if (hits.length) { ZM.hordeLeft += 10; ZM.hordeSpot = null; }
}

// ---------------------------------------------------------------------
//  導演:平時的零星殭屍、定時屍潮、特殊殭屍、巨屍
// ---------------------------------------------------------------------
function zmDirector(dt) {
  const t = game.time, D = zmD(), sv = zmSv().filter(zmUp);
  if (!sv.length || cvDirector(t)) return;
  // 零星殭屍
  if (t > ZM.ambT) {
    ZM.ambT = t + rand(1.5, 3);
    const live = zmLive('common'), cap = Math.round(D.amb * (ZM.finEnd ? 0.5 : qtQuiet() ? 1.6 : 1));
    if (live < cap) {
      const P = zmHiddenSpot(24, 55, true);
      if (P) for (let i = 0, n = Math.min(3, cap - live, 1 + (Math.random() * 3 | 0)); i < n; i++) { const z = zmFreeCommon(); if (!z || !zmSpawnAt(z, P, false)) break; }
    }
  }
  // 屍潮
  if (t > ZM.hordeT) {
    const cab = ZM.finEnd && ZM.pts[ZM.stage].kind === 'cable';   // 第十一章守月台:還有半章要打,壓力小一點
    ZM.hordeT = t + (cab ? rand(17, 22) : ZM.finEnd || ZM.heli ? rand(15, 20) : ZM.fuel ? rand(26, 34) : rand(D.gap[0], D.gap[1]));
    ZM.hordeLeft += Math.round(D.horde * (cab ? 0.7 : ZM.finEnd ? 1.25 : 1)); ZM.hordeSpot = null;
    zmHordeFx(); NET.ev({ t: 'zhd' });
  }
  if (ZM.hordeLeft > 0 && t > ZM.hordeSpT && !cvFull()) {
    ZM.hordeSpT = t + (cvSiege() ? 0.2 : 0.3);
    if (!ZM.hordeSpot || t > ZM.hordeSpotT) { ZM.hordeSpot = cvHordeSpot() || zmHiddenSpot(26, 60, Math.random() < 0.6); ZM.hordeSpotT = t + (cvSiege() ? 1.4 : 2.5); }
    for (let k = 0; k < 2 && ZM.hordeLeft > 0; k++) { const z = zmFreeCommon(); if (!z || !zmSpawnAt(z, ZM.hordeSpot, true)) break; ZM.hordeLeft--; }
  }
  // 屍體:過一陣子、離鏡頭遠了就收掉
  // 特殊殭屍
  for (const k of ZM_SPECIALS) {
    const z = ZM.spec[k]; if (!z || z.alive || t < ZM.spT[k]) continue;
    if (k === 'shocker' && !zmCh().shock) continue;
    if (zmSpawnAt(z, zmHiddenSpot(22, 45, true), true)) { ZM.spT[k] = 1e9; if (k === 'shocker' && !ZM.shockSeen) { ZM.shockSeen = 1; const m = '新的感染者:電擊者 — 會蓄電放出範圍電擊,別讓牠靠近!'; HUD.center('', m, 4, '#7ad8ff'); NET.ev({ t: 'hi', s: m, d: 4 }); } } else ZM.spT[k] = t + 3;
  }
  // 巨屍:抵達第一個補給點之後一陣子,以及撤離倒數的一半
  if (!ZM.brute1 && ZM.stage >= (zmCh().bruteAt || 1) && ZM.cpT && t > ZM.cpT + (zmCh().bruteAt ? 8 : 40) && !ZM.finEnd) { if (zmBruteSpawn()) ZM.brute1 = true; }
  if (ZM.finEnd && !ZM.brute2 && !cvSiege() && ZM.pts[ZM.stage].kind !== 'cable' && !(zmCh().bruteAt && ZM.stage >= ZM.pts.length - 1) && t > (ZM.finT0 + ZM.finEnd) / 2) { if (zmBruteSpawn()) ZM.brute2 = true; }
  if (!ZM.brute3 && !zmCh().bruteAt && ZM.stage === ZM.pts.length - 2 && t > ZM.cpT + 30) { if (zmBruteSpawn()) ZM.brute3 = true; }
  zxDirector(dt);
}
function zmBruteSpawn() {
  const z = ZM.brute; if (!z || z.alive) return true;
  if (!zmSpawnAt(z, zmHiddenSpot(30, 55, true), true)) return false;
  zmBruteFx(); NET.ev({ t: 'zbr' }); return true;
}
function zmHordeFx() {
  HUD.center('', '屍潮來襲!', 3, '#ff8a5a');
  Snd.play('zScream', { vol: 0.9, rev: 0.4 });
}
function zmBruteFx() {
  HUD.center('巨屍出現了!', '血很厚、拳頭會把人打飛 — 集中火力,邊打邊退', 4, '#ff5a3a');
  shake = Math.max(shake, 0.35);
}

// ---------------------------------------------------------------------
//  倖存者:倒地、流血、急救包、補給、抵達補給點 / 撤離點
// ---------------------------------------------------------------------
function zmTryDown(v, att, wid, hs) {
  if (!isZm() || v.team !== 'CT' || v.downed) return false;
  if ((v.zDowns | 0) >= 2) return false;                          // 第三次倒地就直接死亡
  if (!zmSv().some(o => o !== v && o.alive && !o.downed)) return false;
  v.downed = true; v.hp = 300; v.downBy = att && att !== v ? att : null; v.downW = wid; v.downT = game.time; v.zBleed = 0;
  brStopRevive(v); v.revivedBy = null; v.zHeal = 0;
  v.reloading = false; v.zoom = 0; v.planting = null; v.burstQueue = 0; v.target = null; v.path = null; v.reviveWant = false; v.curGoal = null; setCrouch(v, true);
  if (v.weapons[1] && v.slot !== 1) switchSlot(v, 1, true);
  NET.ev({ t: 'dn', v: v.nid, k: v.downBy ? v.downBy.nid : -1, w: wid, hs: 0 });
  brDownFx(v, v.downBy, wid, false);
  return true;
}
function zmCrateNear(a) {
  for (const P of ZM.pts) if (P.crate && P.i <= ZM.stage && Math.hypot(a.pos.x - P.crate.x, a.pos.z - P.crate.z) < 2.3 && Math.abs(a.pos.y - P.crate.y) < 1.6) return P;
  return null;
}
function zmUse(a) {
  const P = zmCrateNear(a); if (!P || !a.alive || a.downed) return false;
  let msg = [];
  for (const s of [0, 1]) { const w = a.weapons[s]; if (w && w.def.mag) { const full = (w.def.mag || 30) * (s ? 4 : 5); if (w.res < full) { w.res = full; msg.push('彈藥'); } } }
  if (!a.nades.he) { a.nades.he = 1; syncNades(a); msg.push('手榴彈'); }
  let got = 0; while ((a.zKits | 0) < ZM_KITMAX && P.kits > 0) { a.zKits = (a.zKits | 0) + 1; P.kits--; got++; }
  if (got) { zmCrateKits(P); msg.push('急救包 ×' + got); NET.ev({ t: 'zkt', i: P.i, n: P.kits }); }
  msg = [...new Set(msg)];
  hintA(a, msg.length ? '補充了 ' + msg.join('、') : '彈藥已滿' + ((a.zKits | 0) >= ZM_KITMAX ? ' · 急救包已滿 (3)' : (P.kits ? '' : ' · 補給箱沒有急救包了')), 1.6);
  if (msg.length) { if (a === player) { Snd.play('ammoLoad', { vol: 0.7 }); HUD.showWeapons(); } else Snd.play('ammoLoad', { pos: a.pos.clone(), vol: 0.6, range: 5 }); }
  return true;
}
// 急救包:H 用在自己身上,對著受傷的隊友按住 H 幫他包紮;中途放開就取消
function zmHealTarget(a) {
  let best = null, bs = 1e9;
  for (const o of zmSv()) {
    if (o === a || !o.alive || o.downed || o.hp >= 100) continue;
    const dx = o.pos.x - a.pos.x, dz = o.pos.z - a.pos.z, d = Math.hypot(dx, dz), ang = Math.abs(angDiff(a.yaw, yawTo(dx, dz)));
    if (d < 2.3 && ang < 0.7 && Math.abs(o.pos.y - a.pos.y) < 1.4 && d + ang < bs) { bs = d + ang; best = o; }
  }
  return best;
}
// 有沒有持續按著:h = 急救包 (H;手機是使用鍵)、e = 使用鍵。剛開始的 0.25 秒不檢查,等朋友的按鍵狀態傳到
const ZM_HOLD_GRACE = 0.25;
function zmHeld(a, k, t0) {
  if (a.isBot || game.time - t0 < ZM_HOLD_GRACE && a !== player) return true;
  if (a === player) return k === 'h' ? !!(keys.KeyH || (TOUCH.on && keys.KeyE)) : !!keys.KeyE;
  return !a.inp || !!a.inp[k];
}
function zmHealStop(s, msg) {
  const o = s.zHealOn; s.zHeal = 0; s.zHealOn = null; if (o && o.isBot) o.holdUntil = 0;
  if (msg) hintA(s, msg, 1.2);
}
// 拿東西:按住 E 到時間才拿到,放開或走遠就取消。k = item 地上物品 / can 油桶零件 / crate 補給箱
const ZM_GRAB_T = { item: 0.6, can: 0.9, crate: 1.2 };
let zGrab = null;
function zmGrabName(p, k, o) { return k === 'item' ? '撿起 ' + itemLabel(o) : k === 'crate' ? '拿取補給' : ZM.fuel && ZM.fuel.P.kind === 'parts' ? '搬起' + zxPartName(o) : ZM.fuel && ZM.fuel.P.kind === 'fuse' ? '撿起保險絲' : '搬起油桶'; }
function zmGrabStart(p, k, o) {
  if (zGrab || p.zHeal || p.zAct || p.zmPin || p.downed) return;
  zGrab = { k, o, nid: o.nid, t0: game.time, s: zmGrabName(p, k, o) }; Snd.play('pouch', { vol: 0.5, rev: 0.02 });
}
// 地上的東西對這個人有沒有用 (彈藥滿了、急救包滿了就不必顯示)
const zmWants = (p, it) => it.kind === 'weapon' || canTake(p, it);
function zmGrabTick(p) {
  const G = zGrab; if (!G) return;
  if (!isZm() || game.time < G.t0 - 1 || !p.alive || p.downed || p.zmPin || p.zHeal || p.zAct || p.reviving || p.revFlag) { zGrab = null; return; }
  if (!keys.KeyE) { zGrab = null; HUD.hint('已取消', 0.8); return; }
  const o = G.k === 'item' ? items.find(i => i === G.o) : G.k === 'crate' ? zmCrateNear(p) : !p.zCan && zmCanNear(p);
  if (!o || (G.k === 'item' && (Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z) > 2.05 || Math.abs(o.pos.y - p.pos.y) > 1.6))) { zGrab = null; HUD.hint('拿取中斷了', 0.8); return; }
  if (game.time - G.t0 < ZM_GRAB_T[G.k]) return;
  zGrab = null;
  if (G.k === 'item') { if (NET.client) NET.send({ t: 'u', i: o.nid }); else swapPickup(p, o); }
  else if (G.k === 'crate') { if (NET.client) NET.send({ t: 'zu' }); else zmUse(p); }
  else if (NET.client) NET.send({ t: 'zcn' }); else zmCanUse(p);
}
// 畫面中央的進度條:[比例, 說明]
function zmHoldBar(p) {
  const t = game.time, touch = TOUCH.on;
  if (!p.alive || p.downed) return null;
  if (p.zHeal) return [(t - p.zHeal) / ZM_HEAL_T, (p.zHealOn ? '幫 ' + p.zHealOn.name + ' 包紮中' : '使用急救包中') + (touch ? ' — 放開取消' : ' — 放開 H 取消')];
  if (p.zAct) return [(t - p.zAct) / ZM_ACT_T, zmActText(ZM.pts[ZM.stage + 1], 1) + (touch ? ' — 放開取消' : ' — 放開 E 取消')];
  if (zGrab) return [(t - zGrab.t0) / ZM_GRAB_T[zGrab.k], zGrab.s + (touch ? ' — 放開取消' : ' — 放開 E 取消')];
  return null;
}
function zmHealStart(a, o) {
  if (!a.alive || a.downed || a.zmPin || !(a.zKits > 0) || a.zHeal) return false;
  if (o === a) o = null;
  if (o && (!o.alive || o.downed || o.hp >= 100 || Math.hypot(o.pos.x - a.pos.x, o.pos.z - a.pos.z) > 2.6)) o = null;
  if (!o && a.hp >= 100) { hintA(a, '血量是滿的 — 對著受傷的隊友按住 H 可以幫他包紮', 1.6); return false; }
  a.zHeal = game.time; a.zHealOn = o; a.reloading = false; a.zoom = 0;
  if (o) { hintA(o, a.name + ' 正在幫你包紮', 2); if (o.isBot) { o.vel.set(0, o.vel.y, 0); o.holdUntil = game.time + ZM_HEAL_T; o.path = null; } }
  if (a === player) Snd.play('boxOpen', { vol: 0.6 });
  return true;
}
function zmSurvivors(dt) {
  const t = game.time;
  for (const s of zmSv()) {
    if (!s.alive) continue;
    const pw = s.weapons[1]; if (pw && pw.res < 60) pw.res = 120;                 // 手槍子彈無限
    if (s.downed) {
      if (s.weapons[1] && s.slot !== 1 && s.slot !== 3) switchSlot(s, 1, true);
      if (!s.revivedBy && !s.zmPin) { s.zBleed += dt * 3; if (s.zBleed >= 1) { const n = Math.floor(s.zBleed); s.zBleed -= n; s.hp -= n; if (s.hp <= 0) { killActor(s, s.downBy || null, '流血'); continue; } } }
    }
    if (s.zHeal) {
      const o = s.zHealOn, tg = o || s;
      if (s.downed || s.zmPin || !(s.zKits > 0) || (o && (!o.alive || o.downed || Math.hypot(o.pos.x - s.pos.x, o.pos.z - s.pos.z) > 2.8))) zmHealStop(s, o && o.alive ? '包紮中斷了' : '');
      else if (!zmHeld(s, 'h', s.zHeal)) zmHealStop(s, '已取消包紮 — 要一直按住才會完成');
      else if (t - s.zHeal >= ZM_HEAL_T) {
        tg.hp = Math.min(100, tg.hp + Math.round((100 - tg.hp) * 0.8)); tg.zDowns = 0; s.zKits--; s.zHeal = 0; s.zHealOn = null;
        if (o) { hintA(s, '幫 ' + o.name + ' 包紮好了', 1.5); hintA(o, s.name + ' 幫你包紮好了', 1.8); s.zHelp = (s.zHelp | 0) + 1; } else hintA(s, '已使用急救包', 1.5);
        if (s === player || o === player) Snd.play('pickup', { vol: 0.7 });
      }
    }
    if (s.zmPin || s.zHeal) { s.vel.x *= 0.5; s.vel.z *= 0.5; }
    // 電腦:經過補給箱自動補給
    if (s.isBot && !s.downed && t > (s.zUseT || 0)) {
      s.zUseT = t + 1;
      const P = zmCrateNear(s);
      if (P) { const w = s.weapons[0]; if ((w && w.res < (w.def.mag || 30) * 3) || ((s.zKits | 0) < ZM_KITMAX && P.kits) || !s.nades.he) zmUse(s); }
    }
  }
  // 警報:撐到時間到
  if (ZM.finEnd && t >= ZM.finEnd) { ZM.finEnd = 0; if (zmEvac(ZM.pts[ZM.stage].kind)) zmHeliStart(); else zmAlarmOff(); }
  // 抵達下一個目標 (安全屋要走進屋裡)
  const N = ZM.pts[ZM.stage + 1];
  for (const s of zmSv()) if (s.zAct) zmActTick(s);
  const hit = N && !N.act && !ZM.finEnd && tcOkAt(N) && zmSv().some(s => zmStanding(s) && (N.kind === 'end' && ZM.room ? zmInRoom(s) : Math.hypot(s.pos.x - N.x, s.pos.z - N.z) < (AQUA_TRIALS[N.kind]?.radius ?? 7) && Math.abs(s.pos.y - N.y) < 3));
  if (hit) { if (ZM_COLL[N.kind]) { if (!ZM.fuel && !ZM.blast) zmFuelStart(N); } else if (ZM_PUZ[N.kind]) { if (!ZM.puz) zmPuzStart(N); } else zmAdvance(N, null); }
  zmFuelTick(); zmBlastTick();
  if (ZM.heli) zmHeliHost();
}
function zmAdvance(N, by) {
  const t = game.time;
  {
    ZM.stage++; ZM.cpT = t;
    if (N.kind === 'alarm') { ZM.finT0 = t; ZM.finEnd = t + zmChFin(); ZM.hordeT = t + 3; ZM.hordeLeft += 6; if (cvSiege()) zmLoot(N, [['ammo'], ['ammo'], ['ammo'], ['ammo'], ['med'], ['nade', 'he'], ['nade', 'he']], 2, 7); }
    if (zmEvac(N.kind) && N.kind === 'truck' && cvOn()) cvBoardStart();
    else if (zmEvac(N.kind)) { ZM.finT0 = t; ZM.finEnd = t + (N.kind === 'truck' && zmCh().parked ? (zmCh().bruteAt ? 32 : 42) + 4 * zmScale(zmN()) : zmD().fin + (N.kind === 'heli' || N.kind === 'truck' ? 30 : N.kind === 'train' ? 20 : 15)); ZM.hordeT = t + 4; ZM.hordeLeft += 10; }
    if (N.kind === 'bridge') { ZM.finT0 = t; ZM.finEnd = t + zxBridgeSec(); ZM.hordeT = t + 3; ZM.hordeLeft += Math.round(zmD().horde * 1.6); ZM.hordeSpot = null; if (cvOn()) cvBridgeStart(); }
    zyAdvance(N, t); ydAdvance(N, t); qtAdvance(N, t); bkAdvance(N, t); dqAdvance(N, t); tcAdvance(N, t, by);
    if (N.kind === 'end') { ZM.hordeLeft += Math.round(zmD().horde * 0.8); ZM.hordeSpot = null; }
    if (N.kind === 'cp') { zmGroundItems(N, ZM_TIER[Math.min(ZM_TIER.length - 1, N.tier || 1)]); if (Math.random() < 0.6) zmGroundItems(N, [pick(['katana', 'axe'])]); zmLoot(N, N.tier === 2 ? [['med'], ['med'], ['armor', 'kev'], ['ammo'], ['ammo'], ['nade', 'he']] : [['armor', 'helm'], ['armor', 'kev'], ['ammo'], ['ammo'], ['ammo'], ['nade', 'he'], ['nade', 'he']]); }
    if (by) NET.ev({ t: 'hi', s: by.name + ' ' + zmActText(N), d: 2 });
    // 陣亡的隊友要到下一章才會歸隊
    zmStageFx(ZM.stage, ZM.finEnd);
    NET.ev({ t: 'zst', s: ZM.stage, f: ZM.finEnd ? r2n(ZM.finEnd) : 0 });
  }
}
const zmNextTxt = st => { const nx = zmCh().story[st + 1]; return nx ? '下一步:' + nx.goal : ''; };
function zmAlarmOff() {
  const P = ZM.pts[ZM.stage];
  if (P && zmEvac(P.kind)) { zmHeliFx(); return; }
  zmGateOpen(); if (P) { zyAlarmOff(P); ydAlarmOff(P); qtAlarmOff(P); }
  const S = zmCh().story[ZM.stage] || {}, o = S.off || ['警報停了', '{next}']; zmTalk(S.offTalk, true);
  HUD.center(o[0], o[1].replace('{next}', zmNextTxt(ZM.stage)), 4, '#a6f07a');
  Snd.play('pickup', { vol: 0.6 });
}
function zmStageFx(st, fin) {
  ZM.stage = st;
  const P = ZM.pts[st]; if (!P) return;
  const next = zmNextTxt(st), S = zmCh().story[st] || {};
  ZM.blast = null; zmTalk(S.talk, true);
  if (P.hot) P.hot.visible = P.kind !== 'key';
  if (P.kind === 'alarm') { ZM.finEnd = fin; ZM.finT0 = game.time; const on = S.on || ['警報響了!', '撐住 {s} 秒']; HUD.center(on[0], on[1].replace('{s}', Math.round(fin - game.time)), 5, '#ff8a5a'); ZM.sirenT = 0; Snd.play('zScream', { vol: 0.8, rev: 0.4 }); return; }
  if (P.kind === 'boat') { ZM.finEnd = fin; ZM.finT0 = game.time; { const B = zmBoatTxt(); HUD.center(B.on[0], B.on[1].replace('{s}', Math.round(fin - game.time)), 5, '#ff6a4a'); } Snd.play('zScream', { vol: 0.8, rev: 0.4 }); return; }
  if (P.kind === 'bridge') { zxBridgeFx(fin); return; }
  if (zyStageFx(P, fin, S) || ydStageFx(P, fin) || qtStageFx(P, fin)) return;
  if (P.kind === 'truck' && cvOn()) { if (NET.client) cvBoardFx(); return; }
  if (P.kind === 'truck' && zmTruckTxt().on) { ZM.finEnd = fin; ZM.finT0 = game.time; const T = zmTruckTxt(); HUD.center(T.on[0], T.on[1].replace('{s}', Math.round(fin - game.time)), 5, '#ff6a4a'); Snd.play('zScream', { vol: 0.8, rev: 0.5 }); return; }
  if (P.kind === 'truck') { ZM.finEnd = fin; ZM.finT0 = game.time; HUD.center('聯絡上軍方了!', `「撐住,車隊 ${Math.round(fin - game.time)} 秒後到!」 — 無線電的雜訊聲把屍群全引過來了,守住檢查站!`, 5, '#ff6a4a'); Snd.play('zScream', { vol: 0.8, rev: 0.5 }); return; }
  if (P.kind === 'train') { ZM.finEnd = fin; ZM.finT0 = game.time; HUD.center('列車呼叫成功!', `廣播說列車 ${Math.round(fin - game.time)} 秒後進站 — 廣播聲把屍群全引過來了,守住月台!`, 5, '#ff6a4a'); Snd.play('zScream', { vol: 0.8, rev: 0.5 }); return; }
  if (P.kind === 'exit') { HUD.center('到營地後門了!', '等所有活著的隊友到齊 (倒地的要先救起來) 就出發', 4, '#ffd27a'); return; }
  if (P.kind === 'heli') { ZM.finEnd = fin; ZM.finT0 = game.time; HUD.center('信號彈升空了!', `直升機 ${Math.round(fin - game.time)} 秒後抵達 — 守住撤離點,屍群全被引過來了!`, 5, '#ff6a4a'); Snd.play('zScream', { vol: 0.8, rev: 0.4 }); Snd.play('explosion', { vol: 0.35, rev: 0.6 }); return; }
  if (P.kind === 'end') { HUD.center('進入' + P.name + '！', '等所有活著的隊友都進來 (倒地的要先救起來),再按 E 把安全門關上 — 屋裡不能有殭屍', 5, '#ffd27a'); Snd.play('pickup', { vol: 0.6 }); return; }
  const d = S.done || ['抵達' + P.name, '{next}'];
  HUD.center(d[0], d[1].replace('{next}', next), 6, d[2] || '#a6f07a');
  Snd.play('pickup', { vol: 0.6 });
}
// 勝利:安全屋的門關上,站著的倖存者都在屋裡,屋裡沒有殭屍
function zmRoomState() {
  const R = ZM.room, sv = zmSv(), st = sv.filter(zmStanding);
  const inside = st.filter(zmInRoom), out = sv.filter(s => zmUp(s) && !(zmStanding(s) && zmInRoom(s)));
  const zin = actors.filter(z => z.zkind && z.alive && zmInRoom(z)).length;
  return { R, inside, out, zin, closed: !!(R && R.door && R.door.closed) };
}
function zmCheckEnd() {
  if (game.state !== 'live') return;
  const sv = zmSv();
  if (!sv.some(zmStanding)) { zmFinish(false, sv.some(s => s.alive) ? '所有倖存者都倒下了' : '所有倖存者都陣亡了'); return; }
  if (ZM.stage < ZM.pts.length - 1) return;
  const EK = ZM.pts[ZM.stage].kind;
  if (EK === 'exit') {
    const P = ZM.pts[ZM.stage], al = sv.filter(zmUp), at = al.filter(a => zmStanding(a) && Math.hypot(a.pos.x - P.x, a.pos.z - P.z) < 7);
    if (at.length && at.length === al.length) zmTransit();
    return;
  }
  if (zmEvac(EK)) {
    if (!zmHeliLanded()) return;
    const al = sv.filter(zmUp), inn = al.filter(a => zmStanding(a) && zmHeliIn(a)), V = EK === 'boat' ? zmBoatTxt().name : EK === 'train' ? '列車' : EK === 'truck' ? zmTruckTxt().name || '軍方卡車' : '直升機';
    if (inn.length && inn.length === al.length) { const left = sv.length - inn.length; zmFinish(true, `${inn.length} 名倖存者搭上了${V}` + (left ? ` · ${left} 名隊友沒能撐到這裡` : ' · 全員到齊')); return; }
    if (ZM.heli.gone) { if (inn.length) zmFinish(true, `${V}出發了 — ${inn.length} 名倖存者撤離成功,${sv.length - inn.length} 名沒趕上`); else zmFinish(false, V + '等不到人,離開了'); }
    return;
  }
  if (!ZM.room) { zmFinish(true, `${sv.filter(zmStanding).length} 名倖存者成功抵達`); return; }
  const S = zmRoomState();
  if (S.closed && S.inside.length && S.out.length && game.time > (ZM.inT || 0)) { ZM.inT = game.time + 4; const m = S.out.some(o => o.downed || o.zmPin) ? '還有倒地的隊友在外面 — 開門把他救進來' : '還有隊友在外面 — 所有活著的人都進來才能關門結算'; HUD.hint(m, 2.5); NET.ev({ t: 'hi', s: m, d: 2.5 }); }
  if (S.closed && S.inside.length && !S.out.length) {
    if (S.zin) { if (game.time > (ZM.inT || 0)) { ZM.inT = game.time + 4; HUD.hint('安全屋裡還有殭屍!把牠解決掉', 2); NET.ev({ t: 'hi', s: '安全屋裡還有殭屍!把牠解決掉', d: 2 }); } return; }
    const left = sv.length - S.inside.length;
    zmFinish(true, `${S.inside.length} 名倖存者抵達${ZM.pts[ZM.stage].name}` + (left ? ` · ${left} 名隊友沒能撐到這裡` : ' · 全員到齊'));
  }
}
// 第二章前半 → 後半:畫面淡出,帶著裝備換到城鎮地圖
function zmTransit() {
  if (game.state !== 'live' || NET.client) return;
  game.state = 'end'; game.endAt = game.time + 999; ZM.win = true;
  zmSaveCarry(true); zmFade(true, '前往城鎮…'); NET.ev({ t: 'ztr' });
  const nx = zmCh().next;
  setTimeout(() => { game.zmCh = nx; startMatch(); game.paused = false; }, 1600);
}
function zmFade(on, txt) {
  const el = zmEl('zmFade', 'position:fixed;inset:0;z-index:31;pointer-events:none;background:#000;opacity:0;transition:opacity 1.2s;display:flex;align-items:center;justify-content:center;color:#ddd;font:600 22px system-ui;letter-spacing:6px');
  el.textContent = txt || ''; el.style.display = 'flex';
  requestAnimationFrame(() => { el.style.opacity = on ? 1 : 0; });
}
function zmFinish(win, msg) {
  if (game.state !== 'live') return;
  ZM.win = win; ZM.endMsg = msg; game.state = 'end'; game.endAt = game.time + 5;
  if (win && !NET.client) zmSaveCarry();
  if (win && ZM.heli) zmOutroStart();
  HUD.center(win ? zmCh().win : '全員陣亡', msg, 5, win ? '#9fe86a' : '#ff6a5a');
  NET.ev({ t: 'zend', w: win ? 1 : 0, s: msg, o: win && ZM.heli ? 1 : 0 });
  if (win) for (const z of actors) if (z.zkind && z.alive && z.zst !== 'chase') zmRecycle(z);
}
function zmGameOver() {
  game.state = 'over';
  NET.ev({ t: 'zgo', w: ZM.win ? 1 : 0, s: ZM.endMsg, st: zmSv().map(a => [a.nid, a.kills | 0, a.zSpec | 0, a.revives | 0, a.deaths | 0]) });
  zmShowOver(ZM.win);
}
function zmShowOver(win) {
  InfectedAudio.clear();
  HordeMusic.set(false);
  game.state = 'over';
  $('overTitle').textContent = win ? zmCh().tag + ' ' + zmCh().name + ' — ' + zmCh().win : '全員陣亡';
  $('overTitle').style.color = win ? '#7fe07f' : '#ff7a6a';
  const rows = zmSv().sort((a, b) => b.kills - a.kills).map(a => `<tr${a === player ? ' style="color:#ffd27a"' : ''}><td style="text-align:left">${esc(a.name)}</td><td>${a.kills | 0}</td><td>${a.zSpec | 0}</td><td>${a.revives | 0}</td><td>${a.alive ? (a.downed ? '倒地' : '存活') : '陣亡'}</td></tr>`).join('');
  $('overSub').innerHTML = `${esc(ZM.endMsg || '')}<br><table style="margin:10px auto;border-collapse:collapse;font-size:14px;min-width:420px"><tr style="color:#aaa"><th style="text-align:left">倖存者</th><th>殺殭屍</th><th>特殊殭屍</th><th>救援</th><th>狀態</th></tr>${rows}</table>`;
  $('over').querySelector('.panel').style.maxWidth = '640px';
  zmCineUI(false); ZM.outro = null;
  ZM.nextCh = win && zmCh().next ? zmCh().next : 0;
  if (win && !zmCh().next) $('overTitle').textContent = (zmCh().tbc ? '未完待續 — ' : '全劇終 — ') + zmCh().win;
  if (win && ZM.ch==='6') $('overSub').insertAdjacentHTML('beforeend','<p>02:17　艙外的水位已經淹過舷窗。第五個聲音從艙內響起。「請替我辦理退房。」</p>');
  if (win && ZM.ch==='7') $('overSub').insertAdjacentHTML('beforeend','<p>06:21　直升機飛過霧港上空。渡輪的名冊上，終於有四個人辦好了退房。廣播最後響了一次：「本船已靠港，感謝您的搭乘。」</p><p>江予敲了敲油表。「油管被打穿了。前面有座煉油廠……等等，廣播怎麼還在響？」</p>');
  if (win && ZM.ch==='8') $('overSub').insertAdjacentHTML('beforeend','<p>08:00　三千一百二十人的船隊轉向外海。霧港的喇叭全部安靜。江予把無線電關掉，又打開，確認裡面什麼聲音都沒有。</p><p>長汐艦：「飛行員，未經檢疫的人不能登艦。往北二十海里，鷺嶼有一座檢疫站。」</p>');
  if (win && ZM.ch==='10') $('overSub').insertAdjacentHTML('beforeend','<p>11:58　軍卡開上往內陸的公路。收音機裡斷斷續續傳來陸軍的呼叫：「東岸營區，還有人嗎？」</p><p>江予伸手要回答，又停住了。那個聲音，和三天前霧港的廣播一模一樣。</p>');
  if (win && ZM.ch==='11') $('overSub').insertAdjacentHTML('beforeend','<p>17:46　纜車停在雲層上面。氣象站的門沒有鎖，桌上的無線電開著，旁邊放著一盞還溫熱的手提燈。</p><p>江予拿起燈，亮了兩下。山谷對面，乾掉的湖底，有上百盞燈同時亮了兩下。</p>');
  if (win && ZM.ch==='12') $('overSub').insertAdjacentHTML('beforeend','<p>05:50　履帶車停在北坡的林線旁。東邊的雲亮了。十九天來，整座島第一次沒有任何聲音叫你們留在屋裡。</p><p>江予把無線電打開，只有雜訊。過了很久，有個很小的聲音：「……這裡是外海救援隊，還有人在嗎？」江予沒有馬上回答，先聽了三次換氣。每一次，都不一樣。</p>');
  if (win && ZM.ch==='13') $('overSub').insertAdjacentHTML('beforeend','<p>07:04　電車穿過隧道，海的味道從敞開的車窗吹進來。沒有人說話，也沒有人需要說話。</p><p>無線電亮了。「這裡是北岸碼頭。我們看到車燈了。」江予數著換氣，一次、兩次、三次。岑卻盯著月台的方向：碼頭上站滿了人，每一個，都摀著耳朵。</p>');
  if (win && ZM.ch==='15') $('overSub').insertAdjacentHTML('beforeend','<p>01:26　深度計一公尺一公尺地往上爬。沒有人說話，也沒有人敢哼歌。海燕號的燈在頭頂慢慢變大，像一顆很低的星星。</p><p>岑翻開從監聽室帶出來的最後一張聲紋。二十二個人的聲音疊在一起，底下還有一條線，比所有的歌都低、都慢。「我們以為是它在唱給我們聽。」江予把紙轉過來，「……它是在找回音。十九天了，今天第一次，有人回答它。」</p><p style="color:#8fb8c0">海面上，所有的船鐘同時響了一聲。</p>');
  if (win && ZM.ch==='16') $('overSub').insertAdjacentHTML('beforeend','<p>08:40　海燕號浮在原來的地方，底下是四十公尺深的水。沙瑪爾的鐘在水裡又響了一次，很悶，像是有人隔著一道門在敲。</p><p>江予把無線電從頭轉到尾，每一個頻道都是空的，沒有人唱歌，也沒有人模仿誰。岑把神殿的浮雕拓在海圖背面：一隻眼睛，一把刀，一隊駱駝，還有三個發光的罐子。「監聽站一塊，運送船一塊。」江予數到第三個，停了下來，「……這一塊，三千年前就被帶走了。」</p><p style="color:#e8c48a">浮雕的盡頭沒有海，只有沙丘。「他們建了兩座城。一座沉在海裡，另一座埋在沙漠底下。」　— 未完待續 —</p>');
  if (win && ZM.ch==='14') $('overSub').insertAdjacentHTML('beforeend','<p>21:12　燈塔的光最後一次掃過甲板，然後被霧收了回去。大廳裡的人一個一個把手放下來，像是第一次發現，原來自己還聽得見。</p><p>船長把航海日誌推過來，翻到十九天前那一頁：「03:00　海底監聽站回報，水下有歌聲。03:05　監聽站，開始跟著唱。」岑看著海圖上那個紅圈。「它不是沉下去的。它是回家了。」</p>');
  if (win && ZM.ch==='9') $('overSub').insertAdjacentHTML('beforeend','<p>10:31　交通艇駛出霧區。長汐艦的檢疫官一個一個點名，每一聲「到」都只有一個人回答。</p><p>海纜斷掉的那一刻，霧港最後一支電話也安靜了。</p>');
  if (win && ZM.metro) $('overSub').insertAdjacentHTML('beforeend','<p>02:13　警衛室的時鐘停了。門外，又響起三聲敲擊。</p>');
  $('againBtn').disabled = NET.client; $('againBtn').textContent = NET.client ? '等待主機開始下一局…' : (ZM.nextCh ? '進入' + zmChOf(ZM.nextCh).tag : '再來一次') + (NET.host ? ' (所有人)' : '');
  $('overMenuBtn').textContent = NET.client ? '離開房間' : '回到主選單'; $('over').classList.remove('hide');
  if (document.pointerLockElement) document.exitPointerLock();
}
function zmOnKill(v, k) {
  const t = game.time;
  if (v.team === 'CT') {
    v.downed = false; brStopRevive(v); v.revivedBy = null; v.zHeal = 0;
    if (v.zmPin) { const z = v.zmPin; v.zmPin = null; if (z.zPin === v) z.zPin = null; }
    if (v !== player && v.team === player.team) HUD.hint(v.name + ' 陣亡了 — 抵達下一個補給點或安全屋時會歸隊', 3);
    return;
  }
  v.zDeadT = t;
  if (v.zPin) { const s = v.zPin; if (s.zmPin === v) s.zmPin = null; v.zPin = null; NET.ev({ t: 'zpn', z: v.nid, s: -1 }); }
  if (k && k.team === 'CT' && v.zkind !== 'common') k.zSpec = (k.zSpec | 0) + 1;
  // 掉落:普通殭屍偶爾掉彈藥,特殊殭屍常掉補給
  if (k && k.team === 'CT') {
    const r = Math.random(), sp = v.zkind !== 'common', drop = v.zkind === 'brute' ? [['ammo'], ['ammo'], ['nade', 'he'], ['armor', 'helm']].concat(r < 0.4 ? [['med']] : []) : sp ? (r < 0.5 ? [['ammo']] : r < 0.6 ? [['med']] : r < 0.78 ? [['nade', 'he']] : r < 0.9 ? [['armor', 'kev']] : []) : r < 0.07 ? [['ammo']] : r < 0.075 ? [['med']] : r < 0.09 ? [['nade', 'he']] : [];
    for (const [kind, id] of drop) spawnItem(kind, id || kind, new V3(v.pos.x, v.pos.y + 0.8, v.pos.z), new V3(rand(-1.5, 1.5), 2.5, rand(-1.5, 1.5)), null);
  }
  if (v.zkind === 'bloater') zmBileHost(v);
  if (v.zkind === 'spitter') zmPoolAdd(v.pos.x, v.pos.y, v.pos.z, 1.8, 4);
  if (v.zkind === 'shocker') { zmShockBlast(v, 4.5, 10); zmShockFx(v, 2); NET.ev({ t: 'zsh', i: v.nid, d: 2 }); }
  if (v.zkind === 'brute' && !v.zMut) { HUD.center('', '巨屍倒下了!', 3, '#ffd27a'); NET.ev({ t: 'hi', s: '巨屍倒下了!', d: 3 }); }
  zxOnKill(v, k);
  if (ZM.spec[v.zkind] === v) { const D = zmD(); ZM.spT[v.zkind] = t + rand(D.sp[0], D.sp[1]); }
}

// ---------------------------------------------------------------------
//  電腦倖存者:跟著真人走 (沒有真人就照路線前進)、救人、補血、優先打壓人的撲咬者
// ---------------------------------------------------------------------
function zmBotOverride(b, dt) {
  const t = game.time;
  if (b.zTk === 2) { b.target = null; b.targetVis = false; b.yaw = -Math.PI / 2; b.pitch = 0; moveActor(b, dt); return true; }
  if (zmCine() || b.zCaged) { b.target = null; b.targetVis = false; b.vel.x = b.vel.z = 0; moveActor(b, dt); return true; }
  if (b.zTur >= 0 && zxBotGun(b, dt)) return true;
  if (b.zmPin || b.zHeal || b.zAct) { setCrouch(b, !!b.zmPin); b.vel.x *= 0.5; b.vel.z *= 0.5; moveActor(b, dt); return true; }
  if (!b.downed) {
    if (b.zCan || tcHeld(b)) { b.target = null; b.targetVis = false; }   // 搬油桶:不管殭屍,直接走
    // 電腦:殭屍貼臉或隊友被撲咬者壓住時推開
    if (t >= (b.zShoveT || 0) && t > (b.zSvScan || 0)) {
      b.zSvScan = t + 0.2;
      const z = actors.find(z => z.zkind && z.alive && ((z.zPin && z.zPin !== b && Math.hypot(z.pos.x - b.pos.x, z.pos.z - b.pos.z) < 2.2) || (!z.zPin && z.zkind !== 'brute' && Math.hypot(z.pos.x - b.pos.x, z.pos.z - b.pos.z) < 1.4 && t >= (z.stunT || 0))));
      if (z) { b.yaw = yawTo(z.pos.x - b.pos.x, z.pos.z - b.pos.z); b.zShoveT = t + ZM_SHOVE_CD * rand(1.2, 2); zmShoveFx(b); zmShove(b); }
    }
    return false;
  }
  // 倒地:用手槍打靠近的殭屍
  setCrouch(b, true); b.vel.x *= 0.8; b.vel.z *= 0.8; moveActor(b, dt);
  if (t > (b.zdScan || 0)) {
    b.zdScan = t + 0.3; let best = null, bd = 16;
    for (const z of actors) if (z.zkind && z.alive) { const d = Math.hypot(z.pos.x - b.pos.x, z.pos.z - b.pos.z); if (d < bd && los(b.pos.x, b.pos.y + 0.8, b.pos.z, z.pos.x, z.pos.y + 1.3, z.pos.z)) { bd = d; best = z; } }
    b.zdT = best;
  }
  const z = b.zdT, w = curW(b);
  if (z && z.alive && w) {
    const dx = z.pos.x - b.pos.x, dz = z.pos.z - b.pos.z, d = Math.hypot(dx, dz), gy = yawTo(dx, dz), gp = Math.atan2(z.pos.y + 1.2 - (b.pos.y + b.eyeH), d);
    b.yaw += clamp(angDiff(b.yaw, gy), -4 * dt, 4 * dt); b.pitch += clamp(gp - b.pitch, -4 * dt, 4 * dt);
    if (Math.abs(angDiff(b.yaw, gy)) < 0.12 && t >= (b.zdFire || 0)) { if (w.clip === 0) startReload(b); else if (fireWeapon(b)) b.zdFire = t + rand(0.25, 0.55); }
  }
  return true;
}
function zmLead(b) {
  return zmSv().filter(s => s !== b && zmStanding(s) && !s.isBot).sort((p, q) => Math.hypot(p.pos.x - b.pos.x, p.pos.z - b.pos.z) - Math.hypot(q.pos.x - b.pos.x, q.pos.z - b.pos.z))[0] || null;
}
// 邊打邊移動:殭屍沒有貼身時,繼續沿路徑跟上隊伍
function zmPush(b, d) { if (b.zCan || tcHeld(b) || (b.curGoal && b.curGoal.zxRun)) return true; return d > 3.5 && !!b.curGoal && !b.curGoal.revive && !ZM.finEnd && !b.curGoal.door; }
function zmBotThink(b) {
  const t = game.time;
  const g = b.curGoal;
  // 跟隨真人:離太遠就直接找路追上 (交戰中也會邊打邊走)
  if (!b.downed && (zmBotRoom(b) || zmBotHeli(b) || zmBotCage(b))) return;
  if (zxBotThink(b)) return;
  const lead = !b.downed && !(g && g.revive) && zmLead(b);
  if (lead && !ZM.finEnd && !ZM.fuel && !ZM.puz && !(ZM.room && zmInRoom(lead))) {
    const d = Math.hypot(lead.pos.x - b.pos.x, lead.pos.z - b.pos.z);
    if (d > 8 && (!g || !g.follow || Math.hypot(lead.pos.x - g.p[0], lead.pos.z - g.p[1]) > 5 || !b.path)) {
      const a = Math.random() * TAU, r = rand(1.5, 3); b.curGoal = { p: [lead.pos.x + Math.cos(a) * r, lead.pos.z + Math.sin(a) * r], follow: lead }; setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]);
    }
  }
  // 補血
  const calm = !actors.some(z => z.zkind && z.alive && Math.hypot(z.pos.x - b.pos.x, z.pos.z - b.pos.z) < 7);
  if (b.zKits > 0 && !b.zHeal && !b.downed && calm) {
    if (b.hp < 40) zmHealStart(b);
    else { const o = zmSv().find(o => o !== b && o.alive && !o.downed && o.hp < 35 && !(o.zKits > 0) && !o.zHeal && Math.hypot(o.pos.x - b.pos.x, o.pos.z - b.pos.z) < 2.3); if (o) { b.yaw = yawTo(o.pos.x - b.pos.x, o.pos.z - b.pos.z); zmHealStart(b, o); } }
  }
  // 救倒地的隊友 (附近沒有殭屍貼身時)
  if (!(g && g.revive) && t > (b.zRevScan || 0)) {
    b.zRevScan = t + 0.6;
    let dv = null, dd = 35;
    for (const o of actors) if (o !== b && o.team === 'CT' && o.alive && o.downed && !o.zmPin && (!o.revivedBy || o.revivedBy === b)) { const d = Math.hypot(o.pos.x - b.pos.x, o.pos.z - b.pos.z); if (d < dd) { dd = d; dv = o; } }
    const close = actors.filter(z => z.zkind && z.alive && Math.hypot(z.pos.x - b.pos.x, z.pos.z - b.pos.z) < 3).length >= 3;   // 被三隻以上包圍時先打
    if (dv && !close) { b.curGoal = { p: [dv.pos.x, dv.pos.z], revive: dv }; setBotGoal(b, dv.pos.x, dv.pos.z); }
  }
  if (!(b.curGoal && b.curGoal.revive) && !b.downed) { if (!zmBotFuel(b)) zmBotPuz(b); }
}
// 收集油桶:電腦分頭去撿最近、沒人要的油桶,再拿去發電機
function zmBotFuel(b) {
  const F = ZM.fuel; if (!F || b.downed || b.zmPin || b.zHeal) return false;
  const P = F.P, lost = !b.path && game.time > (b.zFuRe || 0); if (lost) b.zFuRe = game.time + 1.5;   // 打鬥後路徑會被清掉:重新找路
  if (b.zCan) {
    if (zmAtGen(b)) { zmCanUse(b); b.curGoal = null; b.path = null; return true; }
    if (!b.curGoal || !b.curGoal.gen || lost) { b.curGoal = { p: [P.ox, P.oz], fuel: 1, gen: 1 }; setBotGoal(b, P.ox, P.oz); }
    return true;
  }
  let c = b.zCanGoal;
  if (!c || !zmCanFree(c)) {
    c = null; let bd = 1e9;
    for (const q of ZM.cans) if (!q.carrier && !zmSv().some(o => o !== b && o.zCanGoal === q)) { const d = Math.hypot(q.x - b.pos.x, q.z - b.pos.z); if (d < bd) { bd = d; c = q; } }
    b.zCanGoal = c;
  }
  if (!c) return false;
  if (Math.hypot(b.pos.x - c.x, b.pos.z - c.z) < 1.5) { zmCanUse(b); b.zCanGoal = null; b.curGoal = null; b.path = null; return true; }
  if (!b.curGoal || !b.curGoal.fuel || b.curGoal.gen || lost || Math.hypot(b.curGoal.p[0] - c.x, b.curGoal.p[1] - c.z) > 1) { b.curGoal = { p: [c.x, c.z], fuel: 1 }; setBotGoal(b, c.x, c.z); }
  return true;
}
// 直升機降落後:往直升機跑,到了就待著
function zmBotHeli(b) {
  if (bdOn()) return bdBot(b);
  if (!zmHeliLanded() || b.downed || b.zmPin) return false;
  const P = ZM.pts[ZM.pts.length - 1];
  if (zmHeliIn(b)) { b.curGoal = null; b.path = null; b.holdUntil = game.time + 1; return true; }
  if (zmEvK() === 'train') { const T = zmTrainDef(); if (T && (!b.curGoal || !b.curGoal.heli || (!b.path && game.time > (b.zTrRe || 0)))) { b.zTrRe = game.time + 1.5; const d = pick(T.doors); b.curGoal = { p: [d + rand(-1.6, 1.6), (T.z1 + T.z2) / 2], heli: 1 }; setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]); } return true; }
  if (!b.curGoal || !b.curGoal.heli || (!b.path && game.time > (b.zTrRe || 0))) { b.zTrRe = game.time + 1.5; const a = Math.random() * TAU; b.curGoal = { p: [P.x + Math.cos(a) * 2.5, P.z + Math.sin(a) * 2.5], heli: 1 }; setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]); }
  return true;
}
// 最後一段:跟著進安全屋;大家都進來了就關門,被關在外面就開門
function zmRoomGoal(b) { const R = ZM.room, a = Math.random() * TAU, r = rand(0, 1.6); return [R.cx + Math.cos(a) * r, R.cz + Math.sin(a) * r]; }
function zmBotRoom(b) {
  const R = ZM.room; if (!R || !R.door || zmCh().end[0] !== 'end' || ZM.stage < ZM.pts.length - 2 || b.zmPin || b.zHeal) return false;
  if (zmSv().some(o => o !== b && o.alive && (o.downed || o.zmPin) && !zmInRoom(o))) return false;   // 外面還有倒地的隊友:先去救
  const g = b.curGoal; if (g && g.revive) return false;
  const t = game.time, D = R.door, inMe = zmInRoom(b), S = zmRoomState(), lead = zmLead(b);
  const leadIn = !lead || zmInRoom(lead) || Math.hypot(lead.pos.x - R.cx, lead.pos.z - R.cz) < 14 || ZM.stage === ZM.pts.length - 1;
  if (!leadIn) return false;
  if (inMe) {
    if ((ZM.metro || ZM.campaign) && zmSv().some(o=>!o.isBot && zmStanding(o)) && !S.out.length) {
      if (!g || !g.room) { b.curGoal={p:zmRoomGoal(b),room:1}; setBotGoal(b,...b.curGoal.p); }
      return true;
    }
    if (!D.closed && !S.out.length && !S.zin) {      // 都到齊了:去關門
      if (zmDoorNear(b)) { if (t > (b.zDoorT || 0)) { b.zDoorT = t + 1; zmDoorToggle(b, true); } return true; }
      const [fx, fz] = zmRoomAxes(R.rot), p = [D.x - fx * 0.9, D.z - fz * 0.9];
      if (!g || !g.door) { b.curGoal = { p, door: 1 }; setBotGoal(b, p[0], p[1]); }
      return true;
    }
    if (!g || !g.room) { b.curGoal = { p: zmRoomGoal(b), room: 1, hold: rand(2, 4) }; setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]); }
    return true;
  }
  if (D.closed && zmDoorNear(b)) { if (t > (b.zDoorT || 0)) { b.zDoorT = t + 1.5; zmDoorToggle(b, false); } return true; }
  if (!g || !g.room) { b.curGoal = { p: zmRoomGoal(b), room: 1 }; setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]); }
  return true;
}
// ---------------------------------------------------------------------
//  鐵籠:陣亡的隊友等隊伍往前推進一段後,會出現在前方路上的鐵籠裡 (還活著!)
//  打開籠門 (E) 就能救回來 — 開鎖的聲音會引來一小波殭屍
//  關在籠子裡的人:不會受傷、殭屍不理他,也不算在撤離 / 安全屋的人數裡
// ---------------------------------------------------------------------
const ZM_CG = 1.15, ZM_CGH = 2.35;
const zmUp = s => s.alive && !s.zCaged;
let ZM_CGM = null;
function zmCageMats() {
  if (!ZM_CGM) ZM_CGM = {
    bar: std({ color: 0x3d4044, metalness: 0.65, roughness: 0.5 }),
    rust: std({ color: 0x5b3a25, metalness: 0.3, roughness: 0.9 }),
    lock: std({ color: 0xb8902a, metalness: 0.75, roughness: 0.35 }),
    bulb: new THREE.MeshBasicMaterial({ color: 0xff3a20, toneMapped: false }),
    bulbOff: new THREE.MeshBasicMaterial({ color: 0x3a1410 }),
    box: new THREE.BoxGeometry(1, 1, 1),
  };
  return ZM_CGM;
}
function zmCageFits(cx, cz) {
  const y = topGround(cx, cz), m = ZM_CG + 0.5;
  for (let x = cx - m; x <= cx + m + 0.01; x += 0.55) for (let z = cz - m; z <= cz + m + 0.01; z += 0.55) {
    if (!isWalkCell(x, z)) return null;
    if (Math.abs(groundAt(x, z, y + 1) - y) > 0.25) return null;
    if (!boxFree(x, z, 0.2, y + 0.1, y + ZM_CGH + 0.3)) return null;
  }
  return y;
}
// 位置:剛抵達的檢查點附近 7~20 m (偏向下一個目標那一側),籠門朝著檢查點
function zmCageSpot() {
  const K = ZM.pts[ZM.stage], N = ZM.pts[Math.min(ZM.stage + 1, ZM.pts.length - 1)]; if (!K || !N) return null;
  const cx = K.x, cz = K.z, dN = Math.hypot(N.x - cx, N.z - cz);
  const out = NAV.nodes.filter(n => {
    const dt = Math.hypot(n.x - cx, n.z - cz), dn = Math.hypot(n.x - N.x, n.z - N.z);
    if (zmBlocked(n,2)) return false;
    if (dt < 7 || dt > 20 || dn > dN + 6) return false;
    if (ZM.pts.some(P => Math.hypot(n.x - P.x, n.z - P.z) < 5)) return false;
    if (ZM.room && Math.hypot(n.x - ZM.room.cx, n.z - ZM.room.cz) < 9) return false;
    return !(ZM.cages || []).some(c => Math.hypot(n.x - c.x, n.z - c.z) < 7);
  });
  out.sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz));
  for (const n of out.slice(0, 120)) {
    const y = zmCageFits(n.x, n.z); if (y == null) continue;
    let rot = 0, best = -9; const tx = cx - n.x, tz = cz - n.z, L = Math.hypot(tx, tz) || 1;
    for (const r of [0, 1, 2, 3]) { const [fx, fz] = zmRoomAxes(r), d = (fx * tx + fz * tz) / L; if (d > best) { best = d; rot = r; } }
    const [fx, fz] = zmRoomAxes(rot); if (!areaFree(n.x + fx * (ZM_CG + 1), n.z + fz * (ZM_CG + 1), 0.6, y)) continue;
    return { x: n.x, z: n.z, y, rot };
  }
  return null;
}
// 建造 (主機、客人都跑這個):欄杆用 InstancedMesh,籠門掛在鉸鏈上可以轉開
function zmBuildCage(C) {
  const M = zmCageMats(), h = ZM_CG, H = ZM_CGH, [fx, fz] = zmRoomAxes(C.rot), th = Math.atan2(-fx, -fz), co = Math.cos(th), si = Math.sin(th);
  const g = new THREE.Group(); g.position.set(C.x, C.y, C.z); g.rotation.y = th; scene.add(g); C.g = g;
  const bars = [], dbars = [], mtx = new THREE.Matrix4(), q = new THREE.Quaternion();
  const B = (list, x, y, z, w, hh, d) => list.push(mtx.compose(new V3(x, y, z), q, new V3(w, hh, d)).clone());
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(bars, sx * h, H / 2, sz * h, 0.08, H, 0.08);                 // 四根角柱
  for (const s of [-1, 1]) { B(bars, 0, H, s * h, 2 * h, 0.07, 0.07); B(bars, s * h, H, 0, 0.07, 0.07, 2 * h); }     // 頂框
  for (let x = -h + 0.3; x < h; x += 0.3) B(bars, x, H, 0, 0.035, 0.035, 2 * h);                                    // 頂上的鐵條
  for (let k = -h + 0.2; k < h - 0.05; k += 0.2) { B(bars, k, H / 2, h, 0.03, H, 0.03); B(bars, -h, H / 2, k, 0.03, H, 0.03); B(bars, h, H / 2, k, 0.03, H, 0.03); }   // 三面鐵條
  for (const y of [0.12, 1.15]) { B(bars, 0, y, h, 2 * h, 0.05, 0.05); B(bars, -h, y, 0, 0.05, 0.05, 2 * h); B(bars, h, y, 0, 0.05, 0.05, 2 * h); }
  const im = new THREE.InstancedMesh(M.box, M.bar, bars.length); bars.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; g.add(im);
  const fl = new THREE.Mesh(M.box, M.rust); fl.scale.set(2 * h + 0.1, 0.05, 2 * h + 0.1); fl.position.y = 0.025; fl.receiveShadow = true; g.add(fl);
  // 籠門:鉸鏈在 -x 那根角柱上,往外轉開
  const door = new THREE.Group(); door.position.set(-h, 0, -h); g.add(door); C.door = door;
  for (let x = 0.2; x < 2 * h - 0.05; x += 0.2) B(dbars, x, H / 2, 0, 0.03, H - 0.1, 0.03);
  for (const y of [0.12, 1.15, H - 0.08]) B(dbars, h, y, 0, 2 * h - 0.06, 0.05, 0.05);
  B(dbars, 2 * h - 0.04, H / 2, 0, 0.06, H - 0.1, 0.06);
  const dm = new THREE.InstancedMesh(M.box, M.bar, dbars.length); dbars.forEach((m, i) => dm.setMatrixAt(i, m)); dm.castShadow = true; door.add(dm);
  const lock = new THREE.Mesh(M.box, M.lock); lock.scale.set(0.12, 0.15, 0.07); lock.position.set(2 * h - 0.06, 1.05, -0.07); door.add(lock); C.lock = lock;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), M.bulb); bulb.position.set(0, H + 0.1, 0); g.add(bulb); C.bulb = bulb;
  // 碰撞:三面牆 + 關著的籠門
  const W = (x1, z1, x2, z2) => { const a = [C.x + co * x1 + si * z1, C.z - si * x1 + co * z1], b = [C.x + co * x2 + si * z2, C.z - si * x2 + co * z2]; return { min: { x: Math.min(a[0], b[0]), y: C.y, z: Math.min(a[1], b[1]) }, max: { x: Math.max(a[0], b[0]), y: C.y + H, z: Math.max(a[1], b[1]) }, mat: 'metal' }; };
  C.boxes = [W(-h - 0.05, h - 0.05, h + 0.05, h + 0.05), W(-h - 0.05, -h, -h + 0.05, h), W(h - 0.05, -h, h + 0.05, h)];
  C.doorBox = W(-h, -h - 0.05, h, -h + 0.05);
  for (const b of C.boxes) boxes.push(b); boxes.push(C.doorBox); buildCollisionGrid();
  C.dx = C.x + fx * (h + 0.75); C.dz = C.z + fz * (h + 0.75);      // 開門要站的位置 (門外)
}
function zmCageClear() {
  for (const C of ZM.cages || []) {
    if (C.g) scene.remove(C.g);
    for (const b of (C.boxes || []).concat(C.doorBox ? [C.doorBox] : [])) { const i = boxes.indexOf(b); if (i >= 0) boxes.splice(i, 1); }
    if (C.who && C.who.zCaged === C) C.who.zCaged = null;
  }
  if ((ZM.cages || []).length) buildCollisionGrid();
  ZM.cages = [];
}
function zmCageMake(P, s) {
  const C = Object.assign({ i: (ZM.cageN = (ZM.cageN | 0) + 1), who: s, open: false }, P);
  zmBuildCage(C); (ZM.cages || (ZM.cages = [])).push(C);
  const [fx, fz] = zmRoomAxes(C.rot);
  zmSpawnSurv(s, C.x - fx * 0.3, C.z - fz * 0.3, yawTo(fx, fz), 50, s.isBot ? pick(['mp5', 'ump45', 'm3']) : 'mp5');
  s.zCaged = C;
  zmCageNews(C);
  NET.ev({ t: 'zcg', i: C.i, x: r2n(C.x), y: r2n(C.y), z: r2n(C.z), r: C.rot, a: s.nid });
}
function zmCageNews(C) {
  const s = C.who;
  if (s === player) HUD.center('你還活著!', '你被關在檢查點附近的鐵籠裡 — 等隊友來打開籠門', 5, '#7ad8ff');
  else HUD.center(s.name + ' 還活著!', '他被關在這個檢查點附近的鐵籠裡 — 找到籠子,按 E 打開籠門救他出來 (開鎖聲會引來殭屍)', 5, '#7ad8ff');
  Snd.play('pickup', { vol: 0.6 });
}
function zmCageNear(a) {
  if (!a.alive || a.downed || a.zCaged || a.zmPin) return null;
  for (const C of ZM.cages || []) if (!C.open && Math.hypot(a.pos.x - C.dx, a.pos.z - C.dz) < 1.5 && Math.abs(a.pos.y - C.y) < 1.5) return C;
  return null;
}
function zmCageOpenFx(C) {
  C.open = true; C.openT = game.time;
  const i = boxes.indexOf(C.doorBox); if (i >= 0) { boxes.splice(i, 1); buildCollisionGrid(); }
  if (C.bulb) C.bulb.material = zmCageMats().bulbOff;
  const p = new V3(C.x, C.y + 1.1, C.z);
  Snd.play('impMetal', { pos: p, vol: 1, range: 16, rate: 0.7 }); Snd.play('zDoor', { pos: p, vol: 0.9, range: 18, curve: 1.3, rate: 1.25 });
  if (C.who) C.who.zCaged = null;
}
function zmCageOpen(C, a) {
  if (!C || C.open) return false;
  zmCageOpenFx(C);
  const s = C.who, m = (a ? a.name + ' 打開了籠門 — ' : '') + (s ? s.name + ' 歸隊了!' : '');
  HUD.hint(m, 2.5); NET.ev({ t: 'zco', i: C.i, s: m });
  ZM.hordeLeft += 5; ZM.hordeSpot = null;          // 開鎖的聲音引來一小波
  if (s && s.isBot) { s.curGoal = null; s.path = null; }
  return true;
}
// 籠門轉開的動畫、燈泡閃爍
function zmCageAnim() {
  for (const C of ZM.cages || []) {
    if (!C.door) continue;
    if (C.open) { const k = clamp((game.time - C.openT) / 0.7, 0, 1), e = 1 - (1 - k) * (1 - k) * (1 - k); C.door.rotation.y = e * 1.9; if (C.lock) C.lock.visible = k < 0.2; }
    else if (C.bulb) C.bulb.visible = Math.sin(game.time * 6 + C.i) > -0.4;
  }
}
// 主機:隊友陣亡後,等隊伍抵達下一個檢查點,才在那個檢查點附近出現關著他的鐵籠
function zmCageTick() {
  const t = game.time;
  for (const s of zmSv()) {
    if (s.alive) { s.zDeadSt = null; s.zCgT0 = 0; continue; }
    if (s.zDeadSt == null) { s.zDeadSt = ZM.stage; s.zDeadT = t; continue; }
    if (ZM.stage >= ZM.pts.length - 1 || ZM.finEnd || ZM.heli || zmCine()) continue;
    if (ZM.stage <= s.zDeadSt) continue;
    if (t < (s.zCgTry || 0)) continue;
    s.zCgTry = t + 3;
    const P = zmCageSpot(); if (P) zmCageMake(P, s); else if (t - (s.zCgT0 || (s.zCgT0 = t)) > 20) { s.zDeadSt = ZM.stage; s.zCgT0 = 0; }   // 這個檢查點附近擺不下:等下一個
  }
}
// 電腦:附近有鎖著的籠子就去開
function zmBotCage(b) {
  if (b.downed || b.zmPin || b.zHeal || b.zCan || b.zCaged || ZM.finEnd) return false;
  let C = null, bd = 30;
  for (const c of ZM.cages || []) if (!c.open) { const d = Math.hypot(c.dx - b.pos.x, c.dz - b.pos.z); if (d < bd) { bd = d; C = c; } }
  if (!C) return false;
  const lead = zmLead(b); if (lead && Math.hypot(lead.pos.x - C.x, lead.pos.z - C.z) > 12) return false;   // 有真人:跟著真人,到了籠子附近才幫忙開
  if (zmCageNear(b) === C) { b.yaw = yawTo(C.x - b.pos.x, C.z - b.pos.z); zmCageOpen(C, b); b.curGoal = null; b.path = null; return true; }
  const g = b.curGoal; if (!g || g.cage !== C) { b.curGoal = { p: [C.dx, C.dz], cage: C }; setBotGoal(b, C.dx, C.dz); }
  return true;
}
function zmNextGoal(b) {
  const t = game.time, sv = zmSv();
  if (zmBotHeli(b) || zmBotFuel(b) || zmBotPuz(b) || zmBotCage(b)) return;
  if (zmBotRoom(b)) { if (b.curGoal && b.curGoal.room && zmInRoom(b)) { b.curGoal = null; b.path = null; b.holdUntil = t + rand(1.5, 3); b.holdYaw = rand(0, TAU); } return; }
  // 警報中:守在警報點附近
  if (ZM.finEnd) { const E = ZM.pts[ZM.stage], a = Math.random() * TAU, r = rand(1, 5); b.curGoal = { p: [E.x + Math.cos(a) * r, E.z + Math.sin(a) * r], hold: rand(3, 6) }; setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]); return; }
  const lead = sv.filter(s => s !== b && zmStanding(s) && !s.isBot).sort((p, q) => Math.hypot(p.pos.x - b.pos.x, p.pos.z - b.pos.z) - Math.hypot(q.pos.x - b.pos.x, q.pos.z - b.pos.z))[0];
  if (lead) {
    const d = Math.hypot(lead.pos.x - b.pos.x, lead.pos.z - b.pos.z);
    if (d > 6) { const a = Math.random() * TAU, r = rand(1.5, 3.5); b.curGoal = { p: [lead.pos.x + Math.cos(a) * r, lead.pos.z + Math.sin(a) * r], follow: lead }; setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]); }
    else { b.curGoal = null; b.path = null; b.holdUntil = t + rand(0.8, 1.6); b.holdYaw = lead.yaw + rand(-1.2, 1.2); }
    return;
  }
  // 沒有真人:照路線走,太前面就等一下落後的隊友;到了任務點就自己動手
  const N = ZM.pts[Math.min(ZM.stage + 1, ZM.pts.length - 1)], me = Math.hypot(N.x - b.pos.x, N.z - b.pos.z);
  if (N.act && !ZM.finEnd) { if (zmActNear(b)) { zmActStart(b); b.curGoal = null; b.path = null; b.holdUntil = t + ZM_ACT_T + 0.3; return; } b.curGoal = { p: [N.ox, N.oz] }; setBotGoal(b, N.ox, N.oz); return; }
  const slow = sv.filter(s => zmStanding(s) && s !== b).reduce((m, s) => Math.max(m, Math.hypot(N.x - s.pos.x, N.z - s.pos.z)), 0);
  if (slow > me + 14) { b.curGoal = null; b.path = null; b.holdUntil = t + 1.5; b.holdYaw = yawTo(N.x - b.pos.x, N.z - b.pos.z); return; }
  b.curGoal = { p: [N.x + rand(-3, 3), N.z + rand(-3, 3)] }; setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]);
}

// ---------------------------------------------------------------------
//  每格
// ---------------------------------------------------------------------
// 特殊感染者也會使用 zRush，但只有屍潮生成的普通感染者計入波次。
function zmHordeActive(){
  return ZM.hordeLeft>0 || actors.some(z=>z.alive && z.zkind==='common' && z.zRush);
}
function zmTick(dt) {
  if (!isZm() || !inGame()) return;
  InfectedDamage.tick(dt); Dread.tick(dt); CINE.tick(dt);
  zmSpitTick(dt); zmPoolTick(dt);
  // 屍體:倒地超過 15 秒、離鏡頭遠了就收掉 (主機和客人各自處理)
  for (const z of actors) if (z.zkind && !z.alive && z.model.visible && (z.deathT > 9 && !nearCam(z.pos, 20) || z.deathT > 4 && !nearCam(z.pos, 45))) z.model.visible = false;
  if(ZM.campaign) campaignTick(ZM.campaign);
  metroTick(); zmDoorAnim(dt); zmCageAnim(); zmGateTick(); zmGatesTick(); zmTalkTick(); zmPuzTick(); zmShockTick(dt); zmAmbience(dt); zmGlints(); zmCineTick(dt); zmCanVis(); zmHeliVis(dt); zxVis(dt);
  { const N = ZM.pts[ZM.stage + 1]; if (N && N.hot) N.hot.visible = Math.sin(game.time * 8) > -0.3; }
  if (ZM.beam) {
    const P = ZM.pts[Math.min(ZM.stage + 1, ZM.pts.length - 1)];
    ZM.beam.visible = !!P && !CAMPAIGN_TRIALS[ZM.puz?.k] && game.state === 'live' && !zmCine() && !(ZM.exitDoor && P.kind === 'exit'); if (P) ZM.beam.position.set(P.act ? P.ox : P.x, P.y + 20, P.act ? P.oz : P.z);
    ZM.beam.material.opacity = 0.12 + 0.06 * Math.sin(game.time * 2.5);
  }
  if (game.state !== 'live') { InfectedAudio.clear(); HordeMusic.set(false); return; }
  if (NET.client) { InfectedAudio.tick(); HordeMusic.set(ZM.hordeOn); return; }
  if (!zmCine()) zmDirector(dt);
  zmSurvivors(dt); zxHost(dt); zmCageTick();
  brReviveTick();
  zmCheckEnd();
  InfectedAudio.tick();
  ZM.hordeOn=game.state==='live' && zmHordeActive();
  HordeMusic.set(ZM.hordeOn);
}

// 地上的裝備:表面隔一陣子閃一下白光 (天黑也看得到);材質複製一份,不影響手上的槍
function zmGlints() {
  const t = game.time, G = ZM.glintMap || (ZM.glintMap = new Map()), live = new Set(items);
  for (const [it, ms] of G) if (!live.has(it)) { ms.forEach(m => m.dispose()); G.delete(it); }
  for (const it of items) {
    let ms = G.get(it);
    if (!ms) {
      ms = []; const ph = Math.random() * 3;
      it.mesh.traverse(o => { if (o.isMesh && o.material && o.material.emissive) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xffffff); o.material.emissiveIntensity = 0; ms.push(o.material); } });
      ms.ph = ph; G.set(it, ms);
    }
    // 每 2.6 秒閃一次 (0.35 秒亮起又退掉),平時留一點點底光
    const q = ((t + ms.ph) % 2.6) / 0.35, k = q < 1 ? Math.sin(q * Math.PI) : 0, v = 0.012 + 0.16 * k;
    for (const m of ms) m.emissiveIntensity = v;
  }
}
function zmGlintClear() { if (ZM.glintMap) { for (const ms of ZM.glintMap.values()) ms.forEach(m => m.dispose()); ZM.glintMap.clear(); } }

// ---------------------------------------------------------------------
//  開場過場:營地失守,軍用卡車衝進大門 (約 5 秒,按 E / 空白鍵 / 點畫面可跳過)
// ---------------------------------------------------------------------
const ZM_CINE_T = 5.5, ZM_TRUCK_BACK = 6;
// 卡車沒有碰撞盒。保留出生點的隨機順序，排除車身及下車空間。
function zmTruckSpawns(points, start, next) {
  const dx = next.x - start.x, dz = next.z - start.z;
  const scale = ZM_TRUCK_BACK / (Math.hypot(dx, dz) || 1);
  const x = start.x - dx * scale, z = start.z - dz * scale;
  return points.filter(p => Math.hypot(p[0] - x, p[1] - z) > 3.5);
}
function zmCine() { return (!!ZM.cine && game.time < ZM.cine.end) || !!ZM.outro; }
function zmCineStart(left = ZM_CINE_T) {
  const S = ZM.pts[0], N = ZM.pts[1], T = zmCh().cineT; if (!S || !N) return;
  zmFade(false);
  if (!T || T === 'fade') { zmCineUI(false); zmIntro(); return; }
  // 卡車從起點後方開進來,停在起點後面一點
  let fx = N.x - S.x, fz = N.z - S.z; const L = Math.hypot(fx, fz) || 1; fx /= L; fz /= L;
  let back = 26; while (back > 8 && !sweepFree(S.x - fx * ZM_TRUCK_BACK, S.z - fz * ZM_TRUCK_BACK, S.x - fx * back, S.z - fz * back, 1.2, S.y)) back -= 2;
  const A = new V3(S.x - fx * back, 0, S.z - fz * back), B = new V3(S.x - fx * ZM_TRUCK_BACK, 0, S.z - fz * ZM_TRUCK_BACK);
  const t = game.time;
  ZM.cine = { t0: t - (ZM_CINE_T - left), end: t + left, A, B, fx, fz, yaw: yawTo(fx, fz), shown: {}, hidden: [] };
  if (T === 'pilot') {
    // 第三章:直升機飛到港口上空,駕駛屍變,失控打轉墜毀在起點旁
    const W = S.wreck ? S.wreck.position : new V3(S.x, S.y, S.z), K = { x: W.x, y: W.y, z: W.z, wreck: S.wreck }, sx = -fz, sz = fx;
    ZM.cine.heli = zmHeliMesh(false); ZM.cine.K = K; ZM.cine.pilot = 1;
    ZM.cine.H = [new V3(W.x - fx * 110 + sx * 20, W.y + 42, W.z - fz * 110 + sz * 20), new V3(W.x - fx * 30 - sx * 10, W.y + 30, W.z - fz * 30 - sz * 10), new V3(W.x, W.y + 1.2, W.z)];
    if (S.wreck) S.wreck.visible = false;
  } else if (T === 'sea') {
    // 第七章:救生艙浮出海面,鏡頭從海面拉上渡輪船尾
    ZM.cine.pan = (MAPDEFS[CUR_MAP].zmCinePan || []).map(p => new V3(p[0], p[1], p[2]));
    Snd.play('zRotor', { vol: 0.35, rate: 0.3, rev: 0.6 });
  } else if (T === 'watch') {
    ZM.cine.pan=[new V3(-48,-3.2,66),new V3(-40,-3.1,66),new V3(-34,-3.7,60),new V3(-34,-3.3,66)];
    Snd.play('zFar',{rate:.8,rev:.7,vol:.45,delay:1.5});
  } else if (T === 'tunnel') {
    // 第五章:列車在隧道裡緊急煞車,停在翻覆的車廂前
    ZM.cine.tt = ZM.stopTrain;
  } else if (T === 'dock') {
    // 第四章:巡邏艇從霧裡的海面駛進港口城市,靠上渡輪碼頭
    const bz = (MAP.minZ || -76) - 3.4, bx = S.x + 4;
    ZM.cine.boat = zmBoatMesh(); ZM.cine.dock = [new V3(bx + 22, 0, bz - 95), new V3(bx, 0, bz)];
  } else if (T === 'pan') {
    // 第二章:地下掩體的門打開,鏡頭從屋裡推出去,外面是灰濛濛的清晨
    const R = ZM.room, ax = R ? zmRoomAxes(R.rot) : [0, 0]; ZM.cine.pan = R ? [new V3(R.cx - ax[0] * 1.5, R.y + 1.6, R.cz - ax[1] * 1.5), new V3(S.x + ax[0] * 3, S.y + 2.4, S.z + ax[1] * 3), new V3(N.x, N.y + 2, N.z), new V3(S.x + ax[0] * 20, S.y + 1.8, S.z + ax[1] * 20)] : [new V3(S.x, S.y + 1.7, S.z), new V3(S.x + fx * 8, S.y + 4, S.z + fz * 8), new V3(N.x, N.y + 2, N.z)];
  } else { const truck = vehMesh(0x46502f, 'jeep'); truck.scale.setScalar(1.15); zmAddMesh(truck); ZM.cine.truck = truck; }
  for (const s of zmSv()) if (s !== player && s.model.visible) { s.model.visible = false; ZM.cine.hidden.push(s); }
  zmCineUI(true);
  // 營地裡的殭屍 (主機)
  if (!NET.client) for (let k = 0; k < 9; k++) {
    const z = zmFreeCommon(); if (!z) break;
    const a = rand(-1.2, 1.2) + Math.atan2(fz, fx), r = rand(12, 26), P = { x: S.x + Math.cos(a) * r, z: S.z + Math.sin(a) * r }; P.y = topGround(P.x, P.z);
    if (isWalkCell(P.x, P.z)) zmSpawnAt(z, P, false);
  }
}
function zmCineUI(on) {
  const el = zmEl('zmCine', 'position:fixed;inset:0;z-index:30;pointer-events:none;font-family:system-ui,sans-serif;color:#fff;text-align:center');
  if (!$('zmCineCss')) { const st = document.createElement('style'); st.id = 'zmCineCss'; st.textContent = 'html.zmcine body > *:not(#view):not(#zmCine){visibility:hidden!important}'; document.head.appendChild(st); }
  document.documentElement.classList.toggle('zmcine', !!on);
  if (!on) { el.innerHTML = ''; el.style.display = 'none'; return; }
  el.style.display = 'block';
  el.innerHTML = '<div style="position:absolute;left:0;right:0;top:0;height:11vh;background:#000"></div><div style="position:absolute;left:0;right:0;bottom:0;height:11vh;background:#000"></div>' +
    `<div id="zmCineT" style="position:absolute;left:0;right:0;top:30vh;opacity:0;transition:opacity .6s"><div style="font-size:14px;letter-spacing:10px;color:#e4584a">${zmCh().tag}</div><div class="n" style="font-size:clamp(36px,8vh,76px);font-weight:900;letter-spacing:.22em;text-indent:.22em;text-shadow:0 4px 34px #000">${zmCh().name}</div></div>` +
    '<div id="zmCineS" style="position:absolute;left:0;right:0;bottom:13vh;font-size:17px;text-shadow:0 1px 4px #000;opacity:0;transition:opacity .4s"></div>' +
    '<div style="position:absolute;right:16px;bottom:3vh;font-size:12px;color:#aaa">按 空白鍵 跳過</div>' +
    '<div id="zmCineF" style="position:absolute;inset:0;background:#000;opacity:1;transition:opacity .5s"></div>';
  requestAnimationFrame(() => { const f = $('zmCineF'); if (f) f.style.opacity = 0; });
}
function zmCineTick(dt) {
  const C = ZM.cine; if (!C) return;
  const t = game.time, k = t - C.t0;
  if (t >= C.end) { zmCineEnd(); return; }
  const sh = (id, f) => { if (!C.shown[id]) { C.shown[id] = 1; f(); } }, L = zmCh().cine;
  if (C.truck) {
    // 卡車:0.6 秒開始開,4.4 秒剎車停下
    const u = clamp((k - 0.6) / 3.8, 0, 1), e = 1 - Math.pow(1 - u, 2.4), P = C.A.clone().lerp(C.B, e), gy = groundAt(P.x, P.z, 5);
    C.truck.position.set(P.x, gy + Math.sin(k * 23) * 0.015 * (1 - u), P.z); C.truck.rotation.set(-0.02 * (u < 1 ? 1 : 0) + (u > 0.96 && u < 1 ? 0.04 : 0), C.yaw, Math.sin(k * 9) * 0.01 * (1 - u));
    if (k > 3.6) sh('door', () => Snd.play('zDoor', { pos: C.B.clone(), vol: 0.6, range: 30 }));
  }
  if (C.tt && C.tt.g) {
    const S = C.tt, u = clamp(k / 4.4, 0, 1), e = 1 - Math.pow(1 - u, 2.2), z = S.zc - 70 * (1 - e);
    S.g.position.z = z; S.g.position.y = 0.74 + (u < 1 ? Math.sin(k * 31) * 0.01 : 0);
    if (u < 1 && u > 0.3) for (let i = 0; i < 3; i++) PS.soft.spawn(new V3(S.x + rand(-1.6, 1.6), 0.15, z + S.L / 2 - rand(0, 4)), new V3(rand(-1.5, 1.5), rand(0.5, 2), rand(-3, -1)), [1, 0.62, 0.25], rand(0.08, 0.18), 0.35, 0.5, 0.9, 0.4, 0);
    if (k > (C.sndT || 0) && u < 1) { C.sndT = k + 0.6; Snd.play('zRotor', { pos: S.g.position.clone(), vol: 1, rate: 0.26, range: 50, curve: 0.9 }); }
    if (u > 0.35 && !C.brk) { C.brk = 1; Snd.play('zScream', { vol: 0.5, rate: 1.12, rev: 0.6 }); }
  }
  if (C.boat) {
    const [A, B] = C.dock, u = clamp(k / 4.6, 0, 1), e = 1 - Math.pow(1 - u, 3), x = A.x + (B.x - A.x) * e, z = A.z + (B.z - A.z) * e, g = C.boat, vx = (B.x - A.x), vz = (B.z - A.z);
    g.position.set(x, 0.15 + Math.sin(k * 1.3) * 0.08, z); g.rotation.set(Math.sin(k * 0.9) * 0.02 - (1 - e) * 0.05, Math.atan2(vx, vz) * (1 - e * e), Math.sin(k * 1.1) * 0.03);
    if (u < 1 && Math.random() < 0.7) PS.soft.spawn(new V3(x + rand(-1, 1), 0.3, z - 4.6), new V3(rand(-0.8, 0.8), rand(0.2, 0.6), -rand(0.5, 1.5)), [0.85, 0.88, 0.9], rand(0.8, 1.4), 0.5, 2, 0.5, -0.02, 0.4);
    if (k > (C.sndT || 0)) { C.sndT = k + 1.1; Snd.play('zRotor', { pos: g.position.clone(), vol: 0.9, rate: 0.45, range: 40, curve: 1 }); }
  }
  if (C.pan && k > 0.4) sh('door', () => Snd.play('zDoor', { vol: 0.7 }));
  if (C.heli) {
    // 直升機:沿曲線飛,2.4 秒駕駛屍變開始打轉,4 秒墜地爆炸
    const u = clamp(k / 4, 0, 1), [P0, P1, P2] = C.H, q = 1 - u, g = C.heli;
    const pos = new V3().addScaledVector(P0, q * q).addScaledVector(P1, 2 * q * u).addScaledVector(P2, u * u);
    const vel = new V3().addScaledVector(P1.clone().sub(P0), 2 * q).addScaledVector(P2.clone().sub(P1), 2 * u);
    if (u < 1) {
      const sp = k > 2.4 ? (k - 2.4) * (k - 2.4) * 5 : 0;
      g.visible = true; g.position.copy(pos); g.rotation.order = 'YXZ'; g.rotation.set(-0.2 - (k > 2.4 ? 0.35 : 0.05) * u, yawTo(vel.x, vel.z) + sp + Math.sin(k * 3) * 0.08, Math.sin(k * 7) * (k > 2.4 ? 0.35 : 0.04));
      if (k > 2.4) sh('turn', () => { Snd.play('zRoar', { vol: 0.9, rev: 0.4 }); Snd.play('zScream', { vol: 0.7, rev: 0.3 }); });
      g.userData.rotor.rotation.y += dt * 25 + 0.4; g.userData.tr.rotation.x += 0.5;
      if (k > 2.4) { PS.soft.spawn(pos.clone(), new V3(rand(-1, 1), rand(0, 1), rand(-1, 1)), [0.07, 0.07, 0.07], rand(1.5, 2.5), 1, 3.5, 0.7, -0.05, 0.3); if (Math.random() < 0.5) PS.fire.spawn(pos.clone(), new V3(), [1, 0.5, 0.15], 0.3, 0.6, 0.2, 1, 0, 0); }
      if (k > (C.sndT || 0)) { C.sndT = k + 0.9; Snd.play('zRotor', { pos: pos.clone(), vol: 1, range: 80, curve: 0.8 }); }
    } else sh('crash', () => {
      g.visible = false; const K = C.K, p = new V3(K.x, K.y + 1, K.z);
      if (K.wreck) K.wreck.visible = true;
      for (let i = 0; i < 40; i++) PS.fire.spawn(p, new V3(rand(-6, 6), rand(1, 8), rand(-6, 6)), [1, 0.55, 0.2], rand(0.5, 1.2), rand(1, 2.5), 0.2, 1, 0.3, 1);
      for (let i = 0; i < 20; i++) PS.soft.spawn(p, new V3(rand(-3, 3), rand(2, 6), rand(-3, 3)), [0.1, 0.09, 0.08], rand(2, 4), 2, 6, 0.6, -0.1, 0.5);
      Snd.play('explosion', { pos: p.clone(), vol: 1.3, range: 120, curve: 0.6, rev: 0.7 }); shake = Math.max(shake, 0.25);
    });
  }
  sh('a', () => { Snd.play('zScream', { vol: 0.7, rev: 0.5 }); });
  if (k > 0.3) sh('t', () => { const el = $('zmCineT'); if (el) el.style.opacity = 1; });
  const k1 = C.pilot ? 1.2 : 2.2, k2 = C.pilot ? 2.4 : 3.8;
  if (k > k1) sh('t2', () => { const el = $('zmCineT'); if (el) el.style.opacity = 0; const s = $('zmCineS'); if (s) { s.textContent = L[0]; s.style.opacity = 1; } });
  if (k > k2) sh('s2', () => { const s = $('zmCineS'); if (s) s.textContent = L[1]; });
  if (k > ZM_CINE_T - 0.5) sh('f', () => { const f = $('zmCineF'); if (f) f.style.opacity = 1; });
}
function zmCineCam(dt) {
  if (ZM.outro) return zmOutroCam(dt);
  const C = ZM.cine; if (!C || !zmCine()) return false;
  const k = game.time - C.t0, S = ZM.pts[0], sx = -C.fz, sz = C.fx;
  if (C.heli) {   // 跟拍直升機:從斜後方追著飛,墜毀後停在原地看殘骸燒
    const g = C.heli, tgt = g.visible ? g.position : new V3(C.K.x, C.K.y + 2, C.K.z);
    if (g.visible) { const [P0, , P2] = C.H, d = P2.clone().sub(P0).setY(0).normalize(); C.camP = new V3(g.position.x - d.x * 16 - d.z * 6, g.position.y + 5, g.position.z - d.z * 16 + d.x * 6); const gy = topGround(C.camP.x, C.camP.z) + 2; if (C.camP.y < gy) C.camP.y = gy; }
    C.look = C.look ? C.look.lerp(tgt, Math.min(1, dt * 6 + 0.05)) : tgt.clone();
    camera.position.copy(C.camP); camera.lookAt(C.look);
    return true;
  }
  if (C.tt && C.tt.g) {   // 鏡頭在列車前方的步道上,看著列車煞車滑過來
    const S = C.tt, g = S.g.position; camera.position.set(S.x + 4.3, 2.1, S.zc + S.L / 2 + 9); camera.lookAt(g.x, 1.9, g.z + S.L / 2 - 2); return true;
  }
  if (C.boat) {   // 從船尾斜後方跟拍,快靠岸時鏡頭抬高看向城市
    const g = C.boat.position, q = clamp((k - 2.8) / 2, 0, 1), e = q * q * (3 - 2 * q);
    camera.position.set(g.x + 7 - 3 * e, 3.2 + 5 * e, g.z - 15 + 4 * e); camera.lookAt(g.x - 2 * e, 1.5 + 4 * e, g.z + 12 + 30 * e); return true;
  }
  if (C.pan) { const [A, B, L, D] = C.pan, u = sst(0, 1, clamp((k - 0.6) / 3.4, 0, 1)); camera.position.copy(A).lerp(B, u); C.look = C.look || D.clone(); C.look.lerp(k > 3.6 ? L : D, Math.min(1, dt * 1.6)); camera.lookAt(C.look); return true; }
  const tr = C.truck.position;
  if (k < 2.3) {   // 高空慢慢推近營地
    const q = k / 2.3, h = 16 - 5 * q;
    camera.position.set(S.x - C.fx * (4 + 4 * q) + sx * (12 - 4 * q), S.y + h, S.z - C.fz * (4 + 4 * q) + sz * (12 - 4 * q));
    camera.lookAt(S.x + C.fx * 12, S.y + 1, S.z + C.fz * 12);
  } else {         // 低角度跟拍卡車
    camera.position.set(tr.x + sx * 4.2 + C.fx * 3.5, tr.y + 1.3, tr.z + sz * 4.2 + C.fz * 3.5);
    camera.lookAt(tr.x - C.fx * 0.5, tr.y + 1.1, tr.z - C.fz * 0.5);
  }
  return true;
}
// 結尾:撤離載具帶著倖存者離開 (約 6 秒),然後結算
function zmOutroStart() {
  if (ZM.outro) return;
  const k = zmEvK(); ZM.outro = { t0: game.time, kind: k }; game.endAt = game.time + 7;
  for (const s of zmSv()) if (s.alive && zmHeliIn(s)) { const bed = cvOn() && s.zTk === 1; s.model.visible = bed; s.zAboard = !bed; }
  zmCineUI(true);
  const T = $('zmCineT'); if (T) T.style.display = 'none';
  const S = $('zmCineS'); if (S) { S.textContent = k === 'truck' ? zmTruckTxt().outro : k === 'train' ? '列車關上車門,駛進黑暗的隧道,把整座城的屍群甩在身後…' : k === 'boat' ? zmBoatTxt().outro : (ZM.ch === '7' ? '直升機迎著日出,飛離了漂流的霧港號…' : ZM.ch === '8' ? '直升機飛過熄滅的廣播塔。船隊正在外海轉向,這一次,沒有人再叫他們回頭。' : '直升機載著倖存者,飛離了這座死城…'); setTimeout(() => { S.style.opacity = 1; }, 600); }
}
function zmOutroCam(dt) {
  const O = ZM.outro, P = ZM.pts[ZM.pts.length - 1]; if (!O || !P) return false;
  if (dqOn() && O.kind === 'truck') { if (game.time - O.t0 > 6.2 && !O.f) { O.f = 1; const f = $('zmCineF'); if (f) f.style.opacity = 1; } return dqOutroCam(O); }
  if (tcOn() && O.kind === 'truck') { if (game.time - O.t0 > 6.2 && !O.f) { O.f = 1; const f = $('zmCineF'); if (f) f.style.opacity = 1; } return tcOutroCam(O); }
  const k = game.time - O.t0;
  if (k > 6.2 && !O.f) { O.f = 1; const f = $('zmCineF'); if (f) f.style.opacity = 1; }
  if (cvOn() && ZM.cv) { const C = ZM.cv; O.cx = O.cx || C.x + 19; camera.position.set(O.cx, 2.1, 75.6); camera.lookAt(C.x, 1.9, C.z); return true; }
  if (O.kind === 'truck') { const g = ZM.truck ? ZM.truck.position : new V3(P.x, 1, P.z); if (CUR_MAP === 'yunling') camera.position.set(P.x - 4.2, P.y + 2.3, P.z - 3.4); else if (CUR_MAP === 'yunding') { camera.position.set(P.x + 23, P.y + 4.6, P.z - 13); { const k = Math.min(g.x, P.x + 12); camera.lookAt(k * 0.6 + YD_ANT[0] * 0.4, P.y + 5, g.z * 0.6 + YD_ANT[1] * 0.4); } return true; } else if (CUR_MAP === 'beian') { camera.position.set(P.x + 27, 5.2, P.z + 2.6); camera.lookAt(Math.min(g.x + 8, P.x + 62), 1.6, g.z - 1); return true; } else if (CUR_MAP === 'jingcheng') { camera.position.set(P.x + 15, 2.5, P.z - 1.2); camera.lookAt(Math.min(g.x, P.x + 40), 1.9, g.z); return true; } else camera.position.set(P.x - 4, P.y + 3.2, P.z + 9); camera.lookAt(g.x, g.y + 1.4, g.z); return true; }
  if (O.kind === 'train') { const T = zmTrainDef(), g = ZM.train && ZM.train.mesh ? ZM.train.mesh.position : new V3(-48, 0, 24); camera.position.set(T.E[0] - 9, 1.9, T.dz + 6.5); camera.lookAt(g.x + 4, 1.4, (T.z1 + T.z2) / 2); return true; }
  if (O.kind === 'boat') { const b = P.boat ? P.boat.position : new V3(P.x, 0, P.z - 8); camera.position.set(P.x + 9, P.y + 4.5, P.z + 5); camera.lookAt(b.x, b.y + 1.5, b.z); return true; }
  const H = ZM.heli, g = H && H.mesh ? H.mesh.position : new V3(P.x, P.y + 3, P.z);
  const a = (ZM.heli && ZM.heli.ang) || 0; camera.position.set(P.x + Math.cos(a) * 16, P.y + 2.2, P.z - Math.sin(a) * 16); camera.lookAt(g.x, g.y + 1.5, g.z); return true;
}
function zmCineEnd() {
  const C = ZM.cine; if (!C) return;
  ZM.cine = null; zmCineUI(false);
  for (const s of C.hidden) if (s.alive) s.model.visible = true;
  if (C.truck) { C.truck.position.set(C.B.x, groundAt(C.B.x, C.B.z, 5), C.B.z); C.truck.rotation.set(0, C.yaw, 0); }
  if (C.heli) { C.heli.visible = false; if (C.K && C.K.wreck) C.K.wreck.visible = true; }
  if (C.tt && C.tt.g) { C.tt.g.position.set(C.tt.x, 0.74, C.tt.zc); }
  if (C.boat) { const B = C.dock[1]; C.boat.position.set(B.x, 0.15, B.z); C.boat.rotation.set(0, 0, 0); }
  if (player && player.alive) { player.yaw = C.yaw; player.pitch = 0; }
  zmIntro();
}
addEventListener('keydown', e => { if (isZm() && ZM.cine && zmCine() && (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Escape')) { e.preventDefault(); e.stopPropagation(); ZM.cine.end = game.time; } }, true);
addEventListener('pointerdown', () => { if (isZm() && ZM.cine && zmCine() && game.time - ZM.cine.t0 > 0.8) ZM.cine.end = game.time; }, true);

// 氣氛:遠處的哀嚎、警報器的笛聲與紅燈
function zmAmbience(dt) {
  Snd.setRain(zmCh().atmos === 'storm');
  const t = game.time;
  if (game.state === 'live' && t > ZM.farT) {
    ZM.farT = t + rand(7, 16);
    const a = Math.random() * TAU, d = rand(25, 45), c = camera.position;
    Snd.play(Math.random() < 0.3 ? 'zScream' : 'zFar', { pos: new V3(c.x + Math.cos(a) * d, c.y, c.z + Math.sin(a) * d), vol: rand(0.35, 0.6), range: 60, curve: 0.8, rev: 0.6 });
  }
  for (const P of ZM.pts) {
    if (P.wreck && P.wreck.visible && nearCam(P.wreck.position, 70) && Math.random() < 0.5) { const w = P.wreck.position; PS.fire.spawn(new V3(w.x + rand(-1, 1), w.y + rand(1, 2), w.z + rand(-1.5, 1.5)), new V3(rand(-0.3, 0.3), rand(1, 2), rand(-0.3, 0.3)), [1, 0.55, 0.2], rand(0.4, 0.8), rand(0.5, 1), 0.1, 1, 0, 0); PS.soft.spawn(new V3(w.x, w.y + 2.5, w.z), new V3(rand(-0.5, 0.5), rand(2, 3), rand(-0.5, 0.5)), [0.08, 0.08, 0.08], rand(2, 4), 1, 4, 0.5, -0.1, 0.4); }
    if (P.kind === 'heli' && ZM.stage === ZM.pts.length - 1 && game.state === 'live' && Math.random() < 0.7) PS.soft.spawn(new V3(P.ox, P.y + 0.4, P.oz), new V3(rand(-0.4, 0.4), rand(1.5, 2.5), rand(-0.4, 0.4)), [0.9, 0.15, 0.1], rand(2, 3.5), 0.4, 2.5, 0.6, -0.05, 0.3);
  }
  for (const P of ZM.pts) if (P.siren) {
    const on = ZM.finEnd && ZM.pts[ZM.stage] === P;
    P.siren.material.color.setHex(on && Math.sin(t * 12) > 0 ? 0xff2a1a : 0x4a1410);
    if (on && t > ZM.sirenT) { ZM.sirenT = t + 4; Snd.play('zAlarm', { pos: new V3(P.x, P.y + 3, P.z), vol: 0.53, range: 45, curve: 0.9, rev: 0.3 }); }
  }
}

// ---------------------------------------------------------------------
//  動畫:駝背、手往前伸、出手時揮爪
// ---------------------------------------------------------------------
// 腳踝在支撐期相對身體向後走，擺動期抬起並收回。由腳踝解出大腿和膝蓋角度。
function zmStep(leg, phase, stride, rise, drop, blend, drag) {
  const p = phase - Math.floor(phase), support = 0.56;
  const swing = clamp((p - support) / (1 - support), 0, 1);
  const lift = Math.sin(swing * Math.PI) ** 2;
  const z = stride * (p < support ? 1 - 2 * p / support : 2 * sst(0, 1, swing) - 1);
  const y = 0.79 - drop - rise * lift * (1 - drag);
  const bend = Math.acos(clamp((z * z + y * y - 0.44 ** 2 - 0.35 ** 2) / (2 * 0.44 * 0.35), -1, 1));
  const hip = Math.atan2(z, y) + Math.atan2(0.35 * Math.sin(bend), 0.44 + 0.35 * Math.cos(bend));
  leg.thigh.rotation.x += (hip - leg.thigh.rotation.x) * blend;
  leg.knee.rotation.x += (-bend - leg.knee.rotation.x) * blend;
  leg.ankle.rotation.x = (bend - hip - lift * (0.32 + drag) * (1 - swing)) * blend;
}
function zmGait(a, u, dt, speed, crouch) {
  const sd = a.zSeed || 0, limp = a.zkind === 'common' ? 0.18 + 0.28 * (sd % 1) : 0;
  const moving = a.onGround && !a.downed && !a.zCrawl;
  const ease = 1 - Math.exp(-dt * 13);
  u.pace = (u.pace || 0) + ((moving ? speed : 0) - (u.pace || 0)) * ease;
  const v = u.pace, run = sst(2, 5.4, v), weight = sst(0, 0.85, v);
  const cycle = 1.05 + 1.85 * run + 0.36 * sst(0, 2.3, v);
  const prev = u.stepPhase ?? (sd % 1), next = prev + dt * v / cycle * (a._backStep ? -1 : 1);
  const phase = u.stepPhase = (next + 1) % 1;
  if (a.zkind && moving && a.alive && v > 0.5 && Math.floor(prev * 2) !== Math.floor(next * 2) && nearCam(a.pos, 17)) {
    const heavy = a.zkind === 'brute', ground = surfaceUnder(a);
    Snd.step(ground, a.pos.clone(), heavy ? 0.88 : 0.24 + run * 0.21, heavy ? 0.64 : phase < 0.5 ? 0.85 : 1);
    if (ground === 'sand' && run > 0.6) fxStepDust(a.pos);
  }
  const blend = (1 - crouch) * (moving ? 1 : 0);
  const sway = Math.sin(phase * TAU), load = 0.5 + 0.5 * Math.cos(phase * TAU * 2);
  const stride = (0.245 + 0.157 * run) * weight;
  const drop = 0.012 + weight * (0.016 + load * (0.043 + run * 0.053) + limp * 0.035 * (1 + sway));
  const rise = (0.105 + run * 0.16) * weight;
  zmStep(u.legs.L, phase, stride, rise, drop, blend, limp);
  zmStep(u.legs.R, phase + 0.5, stride, rise, drop, blend, 0);
  u.hips.position.y += (0.92 - drop - u.hips.position.y) * blend;
  u.spine.position.y = u.hips.position.y;
  u.hips.position.x = u.spine.position.x = -sway * (0.024 + limp * 0.048) * weight * blend;
  u.hips.rotation.y += sway * 0.105 * weight * blend;
  u.spine.rotation.y -= sway * 0.10 * weight * blend;
  u.spine.rotation.z += sway * limp * 0.18 * weight * blend;
  if (!a.zkind) {
    const breath = Math.sin(game.time * 1.72 + (a.nid || 0) * 2.1);
    const sinceShot = game.time - (a.animShot ?? -10);
    const recoil = sinceShot >= 0 && sinceShot < .22 && !a.reloading && sinceShot < game.time - (a.knifeAt ?? -10)
      ? Math.sin(Math.min(1, sinceShot / .066)*1.57) * (1-sst(.05,.22,sinceShot)) : 0;
    const scan = Math.sin(game.time*.83+(a.nid||0)*1.7);
    u.head.rotation.y += .23 * scan ** 5 * (1-weight) * sst(.35,1.25,sinceShot);
    u.spine.rotation.x += .048 * recoil - .074 * run * blend;
    u.arms.rotation.x += .056 * recoil;
    u.head.rotation.x += (0.11 * run - 0.015 * breath) * blend;
    u.head.rotation.y += sway * 0.065 * weight;
    u.arms.rotation.z += weight * Math.sin(phase * TAU + 0.45) * 0.036;
    u.arms.rotation.x += run * 0.10 + 0.008 * breath;
  }
}
const ZM_SHOULDERS = [new V3(-0.205, 0, 0), new V3(0.205, 0, 0)], ZM_HAND = new V3();
// 左右臂各自解算，手腕的軌跡依步相、抓擊方向與接觸時間而變。
function zmHands(a, u, phase, run, wind, reach, follow, bite, pin, scream) {
  const pose = a.zPose | 0, sd = a.zSeed || 0, t = game.time;
  for (let i = 0; i < 2; i++) {
    const side = i * 2 - 1, wave = side * Math.sin(phase + 0.5);
    const low = pose === 2 || (pose === 1 && i === 0);
    let x = side * (0.235 + 0.045 * Math.sin(t * 1.7 + sd + i));
    let y = (low ? -0.49 : pose === 3 ? 0.11 : -0.13) + wave * (0.035 + run * 0.115) + 0.033 * Math.sin(t * 2.6 + i + sd);
    let z = (low ? -0.13 : -0.44) + wave * (0.045 + run * 0.15);
    if (a.zCrawl) {
      x = side * 0.27; y = 0.24 + 0.20 * wave; z = -0.40 + 0.09 * Math.max(0, Math.cos(phase) * side);   // 手掌輪流往前扒地
    }
    if (!a.zCrawl) {
      if (a.zkind === 'bloater') { x=side*.33; y=-.36+.05*wave; z=-.31; }
      if (a.zkind === 'leaper') { x=side*.42; y=-.31+.12*wave; z=-.33+.14*wave; }
      if (a.zkind === 'brute') { x=side*.36; y=-.44+.08*wave; z=-.21+.2*wave; }
    }
    const active = bite || a.zSwing === 2 || side === a.zHand || a.zkind === 'brute';
    const prep = active ? wind : wind * 0.3, k = active ? reach : reach * 0.40;
    x += side * prep * 0.19;
    y += prep * (0.26 - y); z += prep * (-0.19 - z);
    x += (side * (bite ? 0.17 : 0.065) - x) * k - side * follow * (bite ? 0 : 0.21);
    y += ((a.zCrawl ? 0.50 : 0.12) - y) * k - follow * 0.24;
    z += ((a.zCrawl ? -0.12 : -0.56) - z) * k;
    // 三條軌跡都在同一個傷害判定時間伸到目標。
    if (active && !bite && !a.zCrawl) {
      if (a.zSwing === 0) {
        x -= side*.21*wind; y += .28*wind+.09*reach-.15*follow;
      } else if (a.zSwing === 1) {
        x += side*(.18*wind-.19*follow); y += .22*follow-.25*wind;
      } else if (a.zSwing === 2) {
        x += side*(.1*reach+.25*follow); y -= .52*wind+.19*reach;
      }
    }
    if (pin) { x = side * 0.205; y = -0.11 + wave * 0.04; z = -0.40; }
    y += scream * (0.38 - y); x += side * scream * 0.13;
    solveArm(i ? u.armM.u1 : u.armM['u-1'], i ? u.armM.f1 : u.armM['f-1'], ZM_SHOULDERS[i], ZM_HAND.set(x, y, z), side);
  }
}
function zmAnim(a, u) {
  const t = game.time, sd = a.zSeed || 0, phase = (u.stepPhase || 0) * TAU;
  const run = sst(1.7, 5.5, u.pace), stride = sst(0, 1, u.pace);
  const at = t - (a.zAtkAt ?? -10), pin = !!a.zPin;
  const bite = pin || (a.zBite && at < 0.6);
  const scream = a.zkind === 'screamer' ? sst(0, 0.23, at) * (1 - sst(1.95, 2.3, at)) : 0;
  // 撲咬者每 0.45 秒咬合；一般抓咬在出手後 0.22 秒接觸。
  const pinAt = a.zPinAt ?? t;
  const lastBite = a.zAtkAt >= pinAt ? a.zAtkAt : pinAt - 0.15;
  const beat = pin ? (t - lastBite + 0.45) % 0.45 : 0;
  const wind = pin ? 0 : sst(0, 0.105, at) * (1 - sst(0.105, 0.22, at));
  const reach = pin ? 0.5 + 0.5 * Math.cos(beat * TAU / 0.45) : sst(0.09, 0.22, at) * (1 - sst(0.24, 0.56, at));
  const follow = pin ? 0 : sst(0.22, 0.34, at) * (1 - sst(0.34, 0.59, at));
  const open = pin ? Math.sin(beat * Math.PI / 0.45) ** 2 : sst(0, 0.135, at) * (1 - sst(0.15, 0.235, at));
  const twitch = sst(0.89, 0.99, Math.sin(t * 0.83 + sd)) * Math.sin(t * 21 + sd);
  const sway = Math.sin(phase) * stride, tilt = (sd % 1 - 0.5) * 0.24;
  if (u.face) {
    const morph = u.face.morphTargetInfluences;
    morph[0] = clamp(0.09 + 0.055 * Math.sin(t * 3 + sd) + open * (bite ? 0.91 : 0.36) + scream * 0.83, 0, 1);
    if (morph.length > 1) morph[1] = Math.min(1-morph[0], .18+.13*Math.sin(t*2+sd)+.58*wind+.46*reach+.23*Math.abs(twitch));
  }
  if (a.zCrawl) {
    u.arms.rotation.set(0, 0, 0);
    u.spine.rotation.x += 0.34 + 0.16 * reach;
    u.head.rotation.x += 0.78 + 0.14 * reach;
    u.spine.rotation.y += Math.sin(a.walkPhase) * 0.12;
    u.spine.position.y += reach * 0.11;
    u.legs.L.thigh.rotation.x *= 0.16; u.legs.R.thigh.rotation.x *= 0.16;
    for (const L of [u.legs.L, u.legs.R]) { L.thigh.rotation.x += 0.10; L.knee.rotation.x *= 0.14; L.ankle.rotation.x = -0.9; }   // 兩腿拖在地上
  } else {
    const lean = a.zkind === 'leaper' ? .24 : a.zkind === 'bloater' ? -.1 : a.zkind === 'brute' ? .1 : 0;
    const hunch = 0.16 + lean + 0.08 * run + 0.09 * (sd % 1) + 0.032 * sway;
    const lunge = reach * (bite ? 0.43 : a.zSwing === 2 ? .31 : .19);
    u.spine.rotation.x += -hunch + wind * 0.13 - lunge + scream * 0.26;
    u.spine.rotation.y += (a.zHand || 1) * (bite ? .6 : a.zSwing === 1 ? 1.36 : a.zSwing === 2 ? .16 : 1) * (wind * 0.30 - reach * 0.22 - follow * 0.17);
    u.spine.rotation.z += 0.54 * tilt + 0.035 * Math.sin(t * 1.6 + sd);
    // 讓骨盆一同前移，避免彎腰時把上衣從腰帶拉開。
    u.hips.position.z = -reach * (bite ? 0.132 : 0.057) + wind * 0.025;
    u.spine.position.z = u.hips.position.z - reach * 0.025;
    u.head.rotation.x += hunch * 0.65 + run * 0.12 + lunge * 0.74 + 0.12 * open + 0.49 * scream;
    u.head.rotation.z += tilt + 0.09 * Math.sin(t * 1.3 + sd) + 0.21 * twitch + (bite ? follow * 0.29 : 0);
    u.head.rotation.y += 0.09 * Math.sin(t * 0.86 + sd) + 0.12 * twitch;
    u.arms.rotation.set(hunch + lunge + run * 0.13, 0, 0.055 * sway);
    if (pin) {
      u.spine.rotation.x = -0.17 - reach * 0.24;
      u.hips.position.z = u.spine.position.z = 0.105 - reach * 0.028;
      u.head.rotation.x = 0.255 + 0.17 * reach;
      u.arms.rotation.x = -u.spine.rotation.x;
    }
  }
  zmHands(a, u, a.zCrawl ? a.walkPhase : phase, run, wind, reach, follow, bite, pin, scream);
}

// ---------------------------------------------------------------------
//  畫面:目標、隊友狀態、倒地 / 壓制 / 治療提示、屍液濾鏡
// ---------------------------------------------------------------------
function zmEl(id, css) {
  let el = $(id);
  if (!el) { el = document.createElement('div'); el.id = id; el.style.cssText = css; document.body.appendChild(el); }
  return el;
}
function zmHUD() {
  const bar = zmEl('zmBar', ''), team = zmEl('zmTeam', ''), use = zmEl('zmUse', '');
  const bile = zmEl('zmBile', 'position:fixed;inset:0;z-index:4;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,rgba(90,140,20,.15) 30%,rgba(70,120,10,.75) 100%);transition:opacity .4s');
  const on = isZm() && inGame() && !!ZM.pts.length; document.documentElement.classList.toggle('zmplay', on);
  if (!on) { use.innerHTML = use._h = ''; bar.classList.add('hide'); team.classList.add('hide'); bile.style.opacity = 0; return; }
  bar.classList.remove('hide'); team.classList.remove('hide');
  $('moneyBox').classList.add('hide'); $('scoreTop').classList.add('hide');
  const p = player, t = game.time;
  bile.style.opacity = p.alive && p.zBile > t ? Math.min(1, (p.zBile - t) / 4) : 0;
  const N = ZM.pts[Math.min(ZM.stage + 1, ZM.pts.length - 1)], v = p.alive ? p : (specTarget || p);
  const segs = ZM.pts.length - 1, seg = `<span class="tag">${zmCh().tag}　${Math.min(segs, ZM.stage + 1)} / ${segs}</span>`;
  let top;
  const curK = (ZM.pts[ZM.stage] || {}).kind;
  if (ZM.finEnd && curK === 'heli') top = `<b style="color:#ff8a5a">直升機還有 ${Math.max(0, Math.ceil(ZM.finEnd - t))} 秒抵達 — 守住撤離點!</b>`;
  else if (ZM.finEnd && curK === 'boat') top = `<b style="color:#ff8a5a">${zmBoatTxt().hold.replace('{s}', Math.max(0, Math.ceil(ZM.finEnd - t)))}</b>`;
  else if (ZM.finEnd && curK === 'truck') top = `<b style="color:#ff8a5a">${zmTruckTxt().hold.replace('{s}', Math.max(0, Math.ceil(ZM.finEnd - t)))}</b>`;
  else if (ZM.heli && curK === 'truck') { const al = zmSv().filter(zmUp); top = zmHeliLanded() ? `<b style="color:#9fe86a">${zmTruckTxt().board || '卡車到了!所有活著的隊友快上車'} (${al.filter(a => zmStanding(a) && zmHeliIn(a)).length}/${al.length}) — ${Math.max(0, Math.ceil(ZM.heli.leave - t))} 秒後出發</b>` : `<b style="color:#ffd27a">${zmTruckTxt().come || (zmTruckTxt().name || '軍方卡車') + '開過來了…'}</b>`; }
  else if (ZM.finEnd && curK === 'train') top = `<b style="color:#ff8a5a">列車還有 ${Math.max(0, Math.ceil(ZM.finEnd - t))} 秒進站 — 守住月台!</b>`;
  else if (ZM.heli && curK === 'train') { const al = zmSv().filter(zmUp); top = zmHeliLanded() ? `<b style="color:#9fe86a">列車進站了!快進車廂 (${al.filter(a => zmStanding(a) && zmHeliIn(a)).length}/${al.length}) — ${Math.max(0, Math.ceil(ZM.heli.leave - t))} 秒後發車</b>` : '<b style="color:#ffd27a">列車正在進站…</b>'; }
  else if (ZM.heli && curK === 'boat') { const al = zmSv().filter(zmUp); top = `<b style="color:#9fe86a">快上船!(${al.filter(a => zmStanding(a) && zmHeliIn(a)).length}/${al.length}) — ${Math.max(0, Math.ceil(ZM.heli.leave - t))} 秒後開船</b>`; }
  else if (ZM.heli) { const st = zmSv().filter(zmUp); top = zmHeliLanded() ? `<b style="color:#9fe86a">直升機降落了!所有活著的隊友快到直升機旁 (${st.filter(a => zmStanding(a) && zmHeliIn(a)).length}/${st.length}) — ${Math.max(0, Math.ceil(ZM.heli.leave - t))} 秒後起飛</b>` : '<b style="color:#ffd27a">直升機正在降落…</b>'; }
  else if (ZM.puz) top = zmPuzTop();
  else if (ZM.blast) top = '<b style="color:#ffb06a">退到 12 公尺外，開槍引爆' + zmBlastN() + '前的油桶！</b>';
  else if (ZM.fuel && ZM.fuel.P.kind === 'blast') top = `<b style="color:#ffb06a">把油桶搬到${zmBlastN()} (${ZM.fuel.got}/${ZM.fuel.need})</b> · 雷達上的紅點是油桶`;
  else if (ZM.fuel) top = ZM.fuel.P.kind === 'fuse' ? `<b style="color:#ffd24a">找保險絲裝進配電箱 (${ZM.fuel.got}/${ZM.fuel.need})</b> · 黃色保險絲在附近` : `<b style="color:#ffb06a">找油桶加進發電機 (${ZM.fuel.got}/${ZM.fuel.need})</b> · 紅色油桶在附近`;
  else if (ZM.finEnd) top = `<b style="color:#ff8a5a">警報響起!撐住 ${Math.max(0, Math.ceil(ZM.finEnd - t))} 秒</b>`;
  else if (ZM.stage >= ZM.pts.length - 1 && ZM.room) {
    const S = zmRoomState();
    top = S.closed ? (S.out.length ? `<b style="color:#ff9a7a">還有 ${S.out.length} 名隊友在門外!</b>` : S.zin ? '<b style="color:#ff9a7a">安全屋裡還有殭屍!</b>' : '<b style="color:#9fe86a">門關好了</b>') : S.out.length ? `<b style="color:#ffd27a">等隊友進安全屋 (還有 ${S.out.length} 人在外面)</b>` : '<b style="color:#9fe86a">全員到齊 — 按 E 關上安全屋的門!</b>';
  } else top = seg + `<b class="goal">${(zmCh().story[N.i] || {}).goal || N.name}</b><span class="dist">${N.name}　${Math.round(Math.hypot(N.x - v.pos.x, N.z - v.pos.z))} m</span>`;
  top = zxHudTop(top, curK);
  for (const C of ZM.cages || []) if (!C.open && C.who && C.who !== p) top += ` · <b style="color:#7ad8ff">救出 ${esc(C.who.name)}</b> ${Math.round(Math.hypot(C.x - v.pos.x, C.z - v.pos.z))} m`;
  if (ZM.metro && ZM.stage===5 && !ZM.puz && v.pos.z < -18) top += ' · 沿任一通道返回票廳';
  if (ZM.hordeOn) top += '<b style="display:block;color:#ff5a40;letter-spacing:4px">屍潮來襲</b>';
  let sub = '';
  if (p.alive) {
    if (p.zCaged) sub = '<b style="color:#7ad8ff;font-size:16px">你被關在鐵籠裡</b> — 等隊友來打開籠門';
    else if (p.zmPin) sub = '<b style="color:#ff7a5a;font-size:16px">被撲咬者壓住了!等隊友把它打掉</b>';
    else if (p.downed) sub = `<b style="color:#ff8a6a;font-size:16px">你倒地了!</b> 用手槍自保,等隊友按住 E 救你 · 流血 ${Math.max(0, p.hp)}` + ((p.zDowns | 0) >= 1 ? ' · <span style="color:#ff6a5a">再倒下一次就會死亡</span>' : '');
    else if (p.zHeal || p.zAct || zGrab) sub = '';   // 中央進度條已經顯示
    else if (p.reviving || p.revFlag) { const t0 = p.reviving ? p.reviving.t0 : p.revFlag; sub = `<b style="color:#9fe8b0">救援中… ${Math.min(100, Math.floor((t - t0) / ZM_REV_T * 100))}%</b> (持續按住 E)`; }
    else {
      const bits = [];
      if (brReviveCand(p)) bits.push('<b style="color:#9fe8b0">按住 E 救起隊友</b>');
      const fz = ZM.fuel && ZM.fuel.P.kind === 'fuse';
      if (p.zCan && ZM.fuel && ZM.fuel.P.kind === 'parts') bits.push(zmAtGen(p) ? `<b style="color:#ffd27a">按 E 把${zxPartName(p.zCan)}裝上卡車</b>` : `<b style="color:#ffb06a">搬著${zxPartName(p.zCan)} (不能開槍)</b> · E 放下`);
      else if (p.zCan) bits.push(zmAtGen(p) ? (fz ? '<b style="color:#ffd27a">按 E 裝上保險絲</b>' : `<b style="color:#ffd27a">按 E ${ZM.fuel.P.kind === 'blast' ? '把油桶堆在' + zmBlastN() + '前' : '把油倒進發電機'}</b>`) : fz ? '<b style="color:#ffd24a">拿著保險絲</b> · E 放下' : '<b style="color:#ffb06a">搬著油桶 (不能開槍)</b> · E 放下');
      else if (zmCanNear(p) && ZM.fuel.P.kind === 'parts') bits.push(`<b style="color:#ffd27a">按住 E 搬起${zxPartName(zmCanNear(p))}</b>`);
      else if (zmCanNear(p)) bits.push(fz ? '<b style="color:#ffd27a">按住 E 撿起保險絲</b>' : '<b style="color:#ffd27a">按住 E 搬起油桶</b>');
      { const pz = zmPuzNear(p); if (pz) bits.push(`<b style="color:#7ad8ff">按 E ${CAMPAIGN_TRIALS[ZM.puz.k] ? campaignLabel(ZM.puz,pz) : pz === 'override' ? '緊急開門（引來屍潮）' : ZM.puz.k==='signal' ? '確認 02:'+pz.d : pz === 'pad' ? '輸入密碼' : ZM.puz.k === 'switch' ? '合上斷路器' : '查看紙條'}</b>`); }
      if (zmActNear(p) && !p.zAct) bits.push(`<b style="color:#ffd27a">按住 E ${zmActText(ZM.pts[ZM.stage + 1])}</b>`);
      { const C = zmCageNear(p); if (C) bits.push(`<b style="color:#7ad8ff">按 E 打開籠門,救出 ${esc(C.who ? C.who.name : '隊友')}</b>`); }
      if (zmCrateNear(p)) bits.push('<b style="color:#ffd27a">按住 E 拿補給</b>');
      else if (zmDoorNear(p)) bits.push(`<b style="color:#ffd27a">按 E ${ZM.room.door.closed ? '開門' : '關門'}</b>`);
      const ht = p.zKits > 0 && zmHealTarget(p);
      if (p.zKits > 0) bits.push(ht ? `<b style="color:#9fe8b0">按住 H 幫 ${esc(ht.name)} 包紮</b>` : p.hp < 100 ? '<b>按住 H</b> 用急救包' : '');
      if ((p.zDowns | 0) >= 2) bits.push('<span style="color:#ff6a5a">瀕死:再倒下就會死亡,快用急救包</span>');
      zxHudBits(p, bits);
      sub = bits.filter(Boolean).join(' · ');
    }
  }
  if (bar._h !== top) { bar._h = top; bar.innerHTML = top; }
  if (use._h !== sub) { use._h = sub; use.innerHTML = sub; }
  // 隊友
  const big = zmSv().length > 5;   // 人多:血條排緊一點
  const rows = zmSv().map(a => {
    const hp = Math.max(0, a.hp), st = !a.alive ? '陣亡' : a.zmPin ? '被壓制' : a.downed ? '倒地' : a.zHeal ? '治療中' : '';
    const pc = Math.min(100, a.downed ? hp / 3 : hp), col = !a.alive ? '#555' : a.downed || a.zmPin ? '#ff4a3a' : hp > 60 ? '#e9e2d8' : hp > 30 ? '#e0a040' : '#e2402c';
    const bad = a.alive && (a.downed || a.zmPin);
    return `<div class="m${a === p ? ' me' : ''}${bad ? ' bad' : ''}${a.alive ? '' : ' dead'}"><div class="r"><span>${esc(a.name)}${a.zKits > 0 ? ' <span style="color:#ff6a5a">' + '✚'.repeat(a.zKits) + '</span>' : ''}${(a.zDowns | 0) >= 2 && a.alive ? ' <span style="color:#ff6a5a">瀕死</span>' : ''}</span><span class="v">${st || hp}</span></div><div class="h"><i style="width:${a.alive ? pc : 0}%;background:${col}"></i></div></div>`;
  }).join('');
  team.classList.toggle('big', big);
  if (team._h !== rows) { team._h = rows; team.innerHTML = rows; }
}
function zmRadar(c) {
  if (!isZm() || !ZM.pts.length) return;
  const N = ZM.pts[Math.min(ZM.stage + 1, ZM.pts.length - 1)];
  c.strokeStyle = 'rgba(120,255,140,.9)'; c.lineWidth = 0.9; c.beginPath(); c.arc(N.x, N.z, N.kind === 'end' ? 9 : 7, 0, TAU); c.stroke();
  for (const P of ZM.pts) if (P.crate && P.i <= ZM.stage) { c.fillStyle = '#ffd27a'; c.fillRect(P.crate.x - 1.2, P.crate.z - 1.2, 2.4, 2.4); }
  for (const C of ZM.cages || []) if (!C.open) { c.fillStyle = '#7ad8ff'; c.fillRect(C.x - 1.8, C.z - 1.8, 3.6, 3.6); }
  if (ZM.puz) { const t = game.time; for (const q of ZM.puz.items) { if (CAMPAIGN_TRIALS[ZM.puz.k] ? (ZM.puz.k==='guest'||ZM.puz.k==='listen') && q.read : ZM.puz.k === 'switch' ? q.on > t : q.read) continue; c.fillStyle = ZM.puz.k === 'switch' ? '#5ac8ff' : '#ffd24a'; c.fillRect(q.x - 1.6, q.z - 1.6, 3.2, 3.2); } }
  if (ZM.fuel) { c.fillStyle = ZM.fuel.P.kind === 'fuse' ? '#ffd24a' : '#ff4a3a'; for (const q of ZM.cans) { const o = q.carrier ? q.carrier.pos : q; c.fillRect(o.x - 1.4, o.z - 1.4, 2.8, 2.8); } }
  const R = ZM.room; if (R && R.boxes) { c.strokeStyle = 'rgba(255,210,122,.95)'; c.lineWidth = 1.2; c.strokeRect(R.cx - R.hx, R.cz - R.hz, R.hx * 2, R.hz * 2); }
  for (const P of ZM.pools) { c.fillStyle = 'rgba(140,255,40,.6)'; c.beginPath(); c.arc(P.x, P.z, P.r, 0, TAU); c.fill(); }
}
function zmScoreboard() {
  const rows = zmSv().map(a => `<tr class="${a.alive ? '' : 'dead'} ${a === player ? 'me' : ''}"><td class="cCT">${esc(a.name)}</td><td>${a.kills | 0}</td><td>${a.zSpec | 0}</td><td>${a.revives | 0}</td><td>${!a.alive ? '陣亡' : a.downed ? '倒地' : a.zmPin ? '被壓制' : '❤ ' + a.hp}</td><td>${a.ping != null && a.ping >= 0 ? a.ping + ' ms' : a.isBot ? 'BOT' : ''}</td></tr>`).join('');
  const left = actors.filter(z => z.zkind && z.alive).length;
  return `<h2>屍潮求生 — ${MAPDEFS[game.map] ? MAPDEFS[game.map].name : ''} · ${ZM.finEnd ? '警報倒數 ' + Math.max(0, Math.ceil(ZM.finEnd - game.time)) + ' 秒' : '前往 ' + (ZM.pts[ZM.stage + 1] || {}).name} · 附近殭屍 ${left}</h2><table><tr><th>倖存者</th><th>殺殭屍</th><th>特殊殭屍</th><th>救援</th><th>狀態</th><th>延遲</th></tr>${rows}</table>`;
}
function zmHealKey() { const o = zmHealTarget(player); if (NET.client) NET.send({ t: 'zh', o: o ? o.nid : -1 }); else zmHealStart(player, o); }
// ---------------------------------------------------------------------
//  第二章:加油站收集油桶、撤離點直升機
// ---------------------------------------------------------------------
SFX.zRotor = [1, sr => { const o = DSP.arr(sr, 1.2); for (let k = 0; k < 11; k++) DSP.mix(o, sN(sr, 0.09, { type: 'lp', f0: 260, decay: 0.05, attack: 0.004 }), Math.floor(k * 0.109 * sr), 1); DSP.mix(o, sN(sr, 1.2, { type: 'bp', f0: 900, q: 0.8, decay: 1.2, attack: 0.1 }), 0, 0.12); return DSP.norm(o, 0.9); }];
function zmCanMesh(kind) {
  if (kind.startsWith('p_')) return zxPartMesh(kind.slice(2));
  const M = zmMats();
  if (kind === 'fuse') {
    if (!M.fuse) { M.fuse = std({ color: 0xe8c020, roughness: 0.4, metalness: 0.3 }); M.fuse.emissive = new THREE.Color(0xffffff); M.fuse.emissiveIntensity = 0; }
    const g = new THREE.Group(), m = M.fuse.clone(), b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 12).rotateZ(Math.PI / 2), m); b.position.y = 0.07; g.add(b);
    for (const x of [-0.14, 0.14]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.04, 12).rotateZ(Math.PI / 2), M.canM); c.position.set(x, 0.07, 0); g.add(c); }
    g.userData.m = m; scene.add(g); return g;
  }
  if (!M.can2) { M.can2 = std({ color: 0xb8241c, roughness: 0.5, metalness: 0.4 }); M.can2.emissive = new THREE.Color(0xffffff); M.can2.emissiveIntensity = 0; }
  const g = new THREE.Group(), m = M.can2.clone();
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.17), m); b.position.y = 0.22; b.castShadow = true; g.add(b);
  const h = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.05), m); h.position.set(-0.04, 0.47, 0); g.add(h);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 8), M.canM); c.position.set(0.12, 0.47, 0); g.add(c);
  g.userData.m = m; scene.add(g); return g;
}
function zmFuelStart(P) {
  if (P.kind === 'parts' && zxPartsStart(P)) return;
  const t = game.time, comp = zmComp(P.x, P.z), cans = [];
  const N = NAV.nodes.filter(n => { const d = Math.hypot(n.x - P.x, n.z - P.z); return d > 14 && d < 38 && n.c === comp && !zmInRoomXZ(n.x, n.z, 1) && !((MAPDEFS[CUR_MAP] || {}).zmLocked || (() => false))(n.x, n.z); });
  for (let k = 0; k < 400 && cans.length < ZM_COLL[P.kind].n; k++) {
    const n = pick(N); if (!n) break;
    if (cans.some(c => Math.hypot(c.x - n.x, c.z - n.z) < 10)) continue;
    cans.push({ x: n.x, y: n.y != null ? n.y : topGround(n.x, n.z), z: n.z, carrier: null });
  }
  const NC = ZM_COLL[P.kind].n;
  while (cans.length < NC) cans.push({ x: P.x + rand(-6, 6), y: P.y, z: P.z + rand(-6, 6), carrier: null });
  ZM.fuel = { P, need: cans.length, got: 0 }; ZM.cans = cans;
  ZM.hordeT = t + 6;
  zmFuelFx();
}
function zmFuelFx() { const K = ZM.fuel && ZM.fuel.P.kind; if (K === 'parts') { HUD.center('卡車少了零件!', '修車廠有發動機、營區倉庫有輪胎、加油站有兩桶汽油 — 搬到卡車旁按 E 裝上 · 搬的時候不能開槍', 7, '#ffd27a'); Snd.play('zScream', { vol: 0.6, rev: 0.4 }); return; } if (K === 'fuse') HUD.center('配電箱的保險絲被拆光了!', '附近散落著 3 個保險絲 (黃色) — 撿起來 (E) 拿到配電箱裝上去', 6, '#ffd24a'); else if (K === 'blast') HUD.center(...((MAPDEFS[CUR_MAP] || {}).zmBlastIntro || ['路被管架壓住了', '油槽區還有 3 桶沒用完的油 — 分頭搬 (E) 到管架前堆好，搬的人不能開槍，其他人要掩護']), 6, '#ffb06a'); else HUD.center('發電機沒油了!', '附近散落著 4 桶油 (紅色) — 撿起來 (E) 拿到發電機倒進去,搬油桶時不能開槍', 6, '#ffb06a'); Snd.play('zScream', { vol: 0.6, rev: 0.4 }); }
function zmCanFree(c) { return ZM.cans.includes(c) && !c.carrier; }
function zmCanNear(a) {
  if (!ZM.fuel || !a.alive || a.downed) return null;
  if (a.zCan) return a.zCan;
  let best = null, bd = 1.8;
  for (const c of ZM.cans) if (!c.carrier) { const d = Math.hypot(c.x - a.pos.x, c.z - a.pos.z); if (d < bd && Math.abs(c.y - a.pos.y) < 1.6) { bd = d; best = c; } }
  return best;
}
const zmCanHeavy = a => tcHeld(a) || !!a.zCan && !(ZM.fuel && ZM.fuel.P.kind === 'fuse');
const zmAtGen = a => !!ZM.fuel && Math.hypot(a.pos.x - ZM.fuel.P.ox, a.pos.z - ZM.fuel.P.oz) < 2.4;
function zmCanUse(a) {
  const F = ZM.fuel; if (!F || !a.alive || a.downed || a.zmPin) return false;
  if (a.zCan) {
    const c = a.zCan;
    if (zmAtGen(a)) {
      a.zCan = null; ZM.cans.splice(ZM.cans.indexOf(c), 1); F.got++;
      Snd.play('ammoLoad', { pos: a.pos.clone(), vol: 0.9, rate: 0.6, range: 10 });
      const msg = (F.P.kind === 'parts' ? (ZX_PART[c.type] || ZX_PART.fuel)[1] : F.P.kind === 'fuse' ? '裝上了保險絲' : F.P.kind === 'blast' ? '堆好了油桶' : '倒進了油桶') + ` (${F.got}/${F.need})`; hintA(a, msg, 1.6); NET.ev({ t: 'hi', s: a.name + ' ' + msg, d: 1.6 });
      if (F.got >= F.need) { ZM.fuel = null; ZM.cans = []; for (const o of zmSv()) o.zCan = null; if (F.P.kind === 'blast') zmBlastStart(F.P); else zmAdvance(F.P, a); }
      return true;
    }
    zmCanDrop(a); return true;
  }
  const c = zmCanNear(a); if (!c) return false;
  c.carrier = a; a.zCan = c; a.reloading = false; a.zoom = 0;
  hintA(a, F.P.kind === 'parts' ? '搬起' + zxPartName(c) + ' — 拿到卡車旁按 E 裝上 (E 也可以放下)' : F.P.kind === 'fuse' ? '撿起保險絲 — 拿到配電箱按 E 裝上去' : F.P.kind === 'blast' ? '搬起油桶 — 拿到' + zmBlastN() + '前按 E 堆好 (E 也可以放下)' : '撿起油桶 — 拿到發電機按 E 倒進去 (E 也可以放下)', 2);
  if (a === player) Snd.play('pickup', { vol: 0.6 });
  return true;
}
function zmCanDrop(a) {
  const c = a.zCan; if (!c) return; a.zCan = null; c.carrier = null;
  const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw); let x = a.pos.x + fx * 0.6, z = a.pos.z + fz * 0.6;
  if (!boxFree(x, z, 0.2, a.pos.y + 0.1, a.pos.y + 0.6)) { x = a.pos.x; z = a.pos.z; }
  c.x = x; c.z = z; c.y = groundAt(x, z, a.pos.y + 0.5);
}
function zmFuelTick() {
  if (!ZM.fuel) return;
  for (const s of zmSv()) if (s.zCan && (!s.alive || s.downed || s.zmPin)) zmCanDrop(s);
}
// 畫面:油桶跟著搬的人、平時閃白光
function zmCanVis() {
  const L = ZM.cans || [], M = ZM.canMeshes || (ZM.canMeshes = []);
  const kind = ZM.fuel ? ZM.fuel.P.kind : 'fuel', key = kind === 'parts' ? 'parts:' + L.map(c => c.type).join() : kind;
  if (ZM.canKind !== key) { for (const g of M) scene.remove(g); M.length = 0; ZM.canKind = key; }
  while (M.length < L.length) M.push(zmCanMesh(kind === 'parts' ? 'p_' + L[M.length].type : kind));
  while (M.length > L.length) { const g = M.pop(); scene.remove(g); }
  const t = game.time;
  L.forEach((c, i) => {
    const g = M[i], a = c.carrier;
    if (a && a.alive) {
      const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), sx = -fz, sz = fx, me = a === player;
      g.position.set(a.pos.x + fx * (me ? 0.42 : 0.3) + sx * (me ? 0.2 : 0.32), a.pos.y + (me ? a.eyeH - 0.62 : 0.55), a.pos.z + fz * (me ? 0.42 : 0.3) + sz * (me ? 0.2 : 0.32));
      g.rotation.set(0, a.yaw, 0); g.userData.m.emissiveIntensity = 0;
    } else {
      g.position.set(c.x, c.y, c.z); g.rotation.set(0, i * 1.3, 0);
      const q = ((t + i * 0.7) % 2.2) / 0.35; g.userData.m.emissiveIntensity = 0.06 + (q < 1 ? 0.45 * Math.sin(q * Math.PI) : 0);
    }
  });
}

// 撤離點:信號彈 → 撐住 → 直升機降落 → 所有站著的人上機
function zmHeliMesh(wreck) {
  const M = zmMats();
  if (!M.heli) { M.heli = std({ color: 0x3e4a34, roughness: 0.55, metalness: 0.35 }); M.heliDk = std({ color: 0x1b1c1c, roughness: 0.8 }); M.heliGl = std({ color: 0x1c2a33, roughness: 0.08, metalness: 0.6 }); M.burnt = std({ color: 0x151311, roughness: 1 }); }
  const g = new THREE.Group(), body = wreck ? M.burnt : M.heli;
  const box = (w, h, d, m, x, y, z, p = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; };
  box(2.2, 1.9, 4.4, body, 0, 1.55, 0); box(1.9, 1.3, 1.4, wreck ? M.burnt : M.heliGl, 0, 1.7, -2.8); box(1.6, 0.9, 0.6, body, 0, 1.15, -3.3);
  const tail = box(0.5, 0.55, 6, body, 0, 2.0, 5.0); box(0.12, 1.5, 1.0, body, 0, 2.65, 7.8); box(1.6, 0.1, 0.5, body, 0, 2.0, 7.4);
  box(1.3, 0.35, 1.8, body, 0, 2.65, 0.6);
  for (const sx of [-1.15, 1.15]) { box(0.1, 0.1, 4.2, M.heliDk, sx, 0.08, -0.2); box(0.08, 0.6, 0.08, M.heliDk, sx, 0.38, -1.3); box(0.08, 0.6, 0.08, M.heliDk, sx, 0.38, 0.9); }
  const rotor = new THREE.Group(); rotor.position.set(0, 2.95, 0.6); g.add(rotor);
  box(0.3, 0.05, 11, M.heliDk, 0, 0, 0, rotor); box(11, 0.05, 0.3, M.heliDk, 0, 0, 0, rotor); box(0.3, 0.25, 0.3, M.heliDk, 0, -0.1, 0, rotor);
  const tr = new THREE.Group(); tr.position.set(0.15, 2.65, 7.9); g.add(tr); box(0.04, 1.5, 0.18, M.heliDk, 0, 0, 0, tr);
  g.userData.rotor = rotor; g.userData.tr = tr;
  if (wreck) { rotor.rotation.set(0.25, 0.6, 0.15); tail.rotation.y = 0.3; }
  zmAddMesh(g); return g;
}
function zmHeliHost() {
  const H = ZM.heli, t = game.time; if (!H) return;
  if (t >= H.leave && !H.gone) { bdLast(); H.gone = true; }
}
// 搭船撤離的字幕 (章節可以換成自己的船與台詞)
const zmBoatTxt = () => Object.assign({ name: '巡邏艇', on: ['引擎發動了!', '巡邏艇要暖機 {s} 秒 — 引擎聲把屍群全引過來了,守住碼頭!'], hold: '引擎暖機中 {s} 秒 — 守住碼頭!', ready: ['引擎暖機完成!', '所有活著的隊友快上船 (站到巡邏艇旁的碼頭邊) — 30 秒後就開船'], outro: '巡邏艇駛出港口,身後的城市燒成一片火海…' }, zmCh().boatTxt);
const zmEvK = () => (ZM.pts[ZM.pts.length - 1] || {}).kind;
const zmLandT = () => zmEvK() === 'truck' && zmCh().parked ? 0.6 : zmEvK() === 'boat' ? 1 : zmEvK() === 'train' ? 8.6 : 8;
function zmHeliFx() {
  const t = game.time; if (!ZM.heli) ZM.heli = { t0: t, leave: t + zmLandT() + 30 };
  if (zmEvK() === 'boat') { HUD.center(...zmBoatTxt().ready, 5, '#9fe86a'); Snd.play('zRotor', { vol: 0.6, rate: 0.5 }); return; }
  if (cvOn()) return;
  if (zmEvK() === 'truck') { HUD.center(...zmTruckTxt().ready, 5, '#9fe86a'); return; }
  if (zmEvK() === 'train') { HUD.center('列車來了!', '聽到隧道裡的聲音了 — 車門一開,所有活著的隊友快進車廂 — 30 秒後就發車', 5, '#9fe86a'); return; }
  HUD.center('直升機來了!', '等它降落後,所有活著的隊友跑到直升機旁邊 — 降落 30 秒後就會起飛', 5, '#9fe86a');
  Snd.play('zRotor', { vol: 0.8 });
}
function zmHeliStart() { if (!ZM.heli) { zmHeliFx(); NET.ev({ t: 'zhe', t0: r2n(ZM.heli.t0) }); } }
const zmHeliLanded = () => !!ZM.heli && game.time - ZM.heli.t0 >= zmLandT();
function zmHeliIn(a) { if (cvOn()) return !!a.zTk; if (bdOn()) return !!a.zBd; if (zmEvK() === 'train') return zmInTrain(a); const P = ZM.pts[ZM.pts.length - 1]; return Math.hypot(a.pos.x - P.x, a.pos.z - P.z) < (zmEvK() === 'boat' ? 4.5 : 5.5) && Math.abs(a.pos.y - P.y) < 2; }
function zmBoatMesh() { zmMats(); const g = ckLaunch(); zmAddMesh(g); return g; }
function zmHeliVis(dt) {
  const H = ZM.heli, P = ZM.pts[ZM.pts.length - 1]; if (!P) return;
  if (P.kind === 'train') { zmTrainTick(dt); return; }
  if (P.kind === 'truck') { zmTruckTick(dt); return; }
  if (P.kind === 'boat') {   // 巡邏艇一直停在碼頭邊,上船後往南開走
    if (!P.boat) { zmMats(); P.boat = zmBoatMesh(); }
    const t = game.time, g = P.boat, bz = (MAP.minZ || -72) - 3.2; let z = bz, x = P.x;
    if (ZM.outro) { const u = Math.max(0, t - ZM.outro.t0 - 0.8); z = bz - u * u * 2.2; }
    else if (zmCh().launch && !H) { g.visible = !!ZM.finEnd && ZM.stage === ZM.pts.length - 1; const u = ZM.finEnd ? clamp((t - ZM.finT0) / Math.max(1, ZM.finEnd - ZM.finT0), 0, 1) : 0; z = bz - 150 * Math.pow(1 - u, 1.6); x = P.x + 30 * Math.pow(1 - u, 2); }
    else g.visible = true;
    g.position.set(x, 0.15 + Math.sin(t * 1.3) * 0.08, z); g.rotation.set(Math.sin(t * 0.9) * 0.02, Math.PI, Math.sin(t * 1.1) * 0.03);
    if (H && Math.random() < 0.5) PS.soft.spawn(new V3(x + rand(-0.3, 0.3), 0.6, z + 4.8), new V3(rand(-0.3, 0.3), rand(0.5, 1), 0.5), [0.25, 0.25, 0.27], rand(0.5, 1), 0.6, 1.8, 0.4, -0.05, 0.3);
    if (H && t > (H.sndT || 0) && nearCam(g.position, 80)) { H.sndT = t + 1.1; Snd.play('zRotor', { pos: g.position.clone(), vol: 0.8, rate: 0.45, range: 30, curve: 1.2 }); }
    return;
  }
  if (!H) return;
  if (!H.mesh) H.mesh = zmHeliMesh(false);
  const t = game.time, k = t - H.t0, g = H.mesh, a0 = H.ang != null ? H.ang : (H.ang = Math.atan2(P.x - ZM.pts[0].x, P.z - ZM.pts[0].z));
  let x = P.x, y = P.y, z = P.z, pitch = 0;
  if (k < 8) { const u = k / 8, e = 1 - Math.pow(1 - u, 3); x = P.x + Math.sin(a0) * 90 * (1 - e); z = P.z + Math.cos(a0) * 90 * (1 - e); y = P.y + 40 * (1 - e) * (1 - e); pitch = -0.18 * (1 - u); }
  else if (ZM.outro) { H.left = H.left || t; const u = Math.max(0, t - H.left - 1) / 5; y = P.y + u * u * 50; x = P.x - Math.sin(a0) * u * u * 90; z = P.z - Math.cos(a0) * u * u * 90; pitch = 0.15 * Math.min(1, u * 3); }
  g.position.set(x, y + Math.sin(t * 2) * (k < 8 ? 0.15 : 0.03), z); g.rotation.order = 'YXZ'; g.rotation.set(pitch, a0, 0);
  g.userData.rotor.rotation.y += dt * 28; g.userData.tr.rotation.x += dt * 40;
  if (t > (H.sndT || 0) && nearCam(g.position, 140)) { H.sndT = t + 1.05; Snd.play('zRotor', { pos: g.position.clone(), vol: 1.1, range: 60, curve: 0.9 }); }
  if (k > 6 && k < 9 && Math.random() < 0.6) PS.soft.spawn(new V3(P.x + rand(-5, 5), P.y + 0.2, P.z + rand(-5, 5)), new V3(rand(-4, 4), 0.5, rand(-4, 4)), [0.55, 0.5, 0.42], rand(0.6, 1.2), 0.5, 2.2, 0.35, 0, 1.5);
}

// 推擠 (右鍵 / V):用槍托或手肘把面前的殭屍推開、短暫打暈;也能把壓住隊友的撲咬者撞下來
const ZM_SHOVE_CD = 0.75;
function zmShoveKey() {
  const p = player; if (!p || !p.alive || p.downed || p.zmPin || p.zHeal || p.zAct || zmCine() || game.time < (p.zShoveT || 0)) return;
  p.zShoveT = game.time + ZM_SHOVE_CD; zmShoveFx(p);
  if (NET.client) NET.send({ t: 'zsv', y: r2n(p.yaw) }); else zmShove(p);
}
function zmShoveFx(a) {
  a.zShoveAt = game.time;
  if (a === player) { a.punchP -= 0.035; a.punchY += rand(-0.02, 0.02); Snd.play('slash', { vol: 0.3, rate: 0.55 }); }
  else if (nearCam(a.pos, 25)) Snd.play('slash', { pos: a.pos.clone(), vol: 0.25, rate: 0.55, range: 6, curve: 1.8 });
}
// 推擊打中:拳頭 / 槍托撞到肉的悶響
SFX.zPunch = [3, sr => { const o = DSP.arr(sr, 0.25); DSP.mix(o, sM(sr, 0.14, [[rand(70, 90), 0.07, 1], [rand(140, 170), 0.04, 0.5]]), 0, 1); DSP.mix(o, sN(sr, 0.12, { type: 'lp', f0: rand(900, 1200), f1: 160, decay: 0.035, attack: 0.001 }), 0, 0.9); DSP.mix(o, sN(sr, 0.03, { type: 'bp', f0: rand(1800, 2400), q: 1.5, decay: 0.012, attack: 0.001 }), 0, 0.35); return DSP.norm(o, 0.95); }];
function zmPunchSnd(a) {
  if (a === player) Snd.play('zPunch', { vol: 1 }); else if (nearCam(a.pos, 30)) Snd.play('zPunch', { pos: a.pos.clone(), vol: 0.9, range: 8, curve: 1.6 });
}
function zmShove(a) {
  const t = game.time, fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw); let n = 0;
  for (const z of actors) {
    if (!z.zkind || !z.alive) continue;
    const dx = z.pos.x - a.pos.x, dz = z.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 0.01;
    // 壓在隊友身上的撲咬者:撞下來
    if (z.zPin && z.zPin !== a && d < 2.4) { const s = z.zPin; s.zmPin = null; z.zPin = null; z.lp = 0; z.lpCD = t + 3; NET.ev({ t: 'zpn', z: z.nid, s: -1 }); z.stunT = t + 1.2; z.vel.set(dx / d * 6, 2, dz / d * 6); z.onGround = false; hintA(a, '把撲咬者撞開了!', 1.2); n++; continue; }
    if (d > 2.1 || Math.abs(z.pos.y - a.pos.y) > 1.5 || (dx * fx + dz * fz) / d < 0.45) continue;
    const big = z.zkind === 'brute', f = big ? 1.5 : 7.5;
    z.vel.x = dx / d * f; z.vel.z = dz / d * f; if (!big) { z.vel.y = 2.2; z.onGround = false; }
    z.stunT = t + (big ? 0.15 : z.zkind === 'common' ? 1.0 : 0.7); z.zHitAt = 0; z.atkT = Math.max(z.atkT, t + 1.1);
    if (z.zkind === 'leaper') { z.lp = 0; z.lpCD = t + 2.5; }
    if (z.zkind === 'screamer' && z.scT) z.scT = t + 2.2;
    applyDamage(z, a, big ? 3 : 8, 'chest', '推擊', 1, new V3(dx / d, 0, dz / d), true);
    n++;
  }
  if (n) { zmPunchSnd(a); if (a === player) shake = Math.max(shake, 0.1); }
  NET.ev({ t: 'zsx', i: a.nid, h: n ? 1 : 0 });
  return n;
}
// 按鍵:H 急救包
addEventListener('keydown', e => {
  if (!isZm() || !inGame() || e.repeat || !player || !player.alive) return;
  if (e.code === 'KeyV') { e.preventDefault(); zmShoveKey(); return; }
  if (e.code === 'KeyH') { e.preventDefault(); if (!(player.zKits > 0)) { HUD.hint('沒有急救包 — 補給箱按住 E 拿,或在路上撿', 1.5); return; } zmHealKey(); }
}, true);

// ---------------------------------------------------------------------
//  連線
// ---------------------------------------------------------------------
function zmNetStart() { const R = ZM.room; return { bl: barrelZmNet(), puzzle:zmPuzData(), p: ZM.pts.map(P => [r2n(P.x), r2n(P.z), P.kind, P.crate ? [r2n(P.crate.x), r2n(P.crate.z)] : 0, P.kits, P.name, r2n(P.ox), r2n(P.oz)]), ch: ZM.ch, st: ZM.stage, ce: zmCine() ? r2n(ZM.cine.end - game.time) : 0, f: ZM.finEnd ? r2n(ZM.finEnd) : 0, r: R && R.boxes ? [r2n(R.cx), r2n(R.cz), R.rot, r2n(R.y), R.door.closed ? 1 : 0] : 0 }; }
function zmClientStart(d) {
  zmClear(); ZM.ch = d && d.ch ? String(d.ch) : '1'; zmAtmos(); zmFade(false); if (!d) return;
  if (d.r) { const [cx, cz, rot, y, cl] = d.r; ZM.room = { cx, cz, rot, y }; zmBuildRoom(ZM.room); if (cl) zmDoorSet(true); ZM.room.door.ang = cl ? 0 : 1.75; }
  ZM.pts = d.p.map(([x, z, kind, cr, kits, name, ox, oz], i) => ({ x, z, kind, ox, oz, name: name || (kind === 'start' ? '起點' : kind === 'end' ? '安全屋' : '補給點') }));
  zmPtsInit(); d.p.forEach((q, i) => { ZM.pts[i].kits = q[4]; });
  zmBuildProps(); barrelZmApply(d.bl); Dread.build(); CINE.build();
  // 補給箱位置以主機為準
  d.p.forEach((q, i) => { const P = ZM.pts[i], cr = q[3]; if (P.crate && cr) { P.crate.x = cr[0]; P.crate.z = cr[1]; P.crate.y = topGround(cr[0], cr[1]); P.crate.g.position.set(P.crate.x, P.crate.y, P.crate.z); } zmCrateKits(P); });
  ZM.stage = d.st | 0; ZM.finEnd = d.f || 0; ZM.hordeOn = false; ZM.farT = game.time + 6;
  for (let i = 1; i <= ZM.stage; i++) if (ZM.pts[i].hot && ZM.pts[i].kind === 'key') ZM.pts[i].hot.visible = false;
  if (d.puzzle) zmPuzFromNet(d.puzzle);
  if (d.ce > 0.5) zmCineStart(d.ce);
  for (const a of actors) { a.zSpec = 0; a.revives = 0; }
}
// 快照:[關卡, 撤離時間, 屍潮中, 每個倖存者 [編號, 急救包, 治療開始, 倒地次數, 屍液到期, 壓住他的撲咬者]]
function zmNet() {
  const t = game.time;
  return [ZM.stage, ZM.finEnd ? r2n(ZM.finEnd) : 0, ZM.hordeOn ? 1 : 0,
    zmSv().map(a => [a.nid, a.zKits | 0, a.zHeal ? r2n(a.zHeal) : 0, a.zDowns | 0, a.zBile > t ? r2n(a.zBile) : 0, a.zmPin ? a.zmPin.nid : -1, a.zSpec | 0, a.revives | 0, a.zHealOn ? a.zHealOn.nid : -1, a.zAct ? r2n(a.zAct) : 0, a.zHelp | 0, ...zxRowOut(a)]),
    actors.filter(z => z.zCrawl && z.alive).map(z => z.nid), ZM.room && ZM.room.door && ZM.room.door.closed ? 1 : 0,
    ZM.fuel ? [ZM.fuel.need, ZM.fuel.got, ZM.cans.map(c => [r2n(c.x), r2n(c.y), r2n(c.z), c.carrier ? c.carrier.nid : -1, c.type || 0])] : 0,
    ZM.heli ? [r2n(ZM.heli.t0), r2n(ZM.heli.leave)] : 0, zxNet()];
}
function zmFromNet(Z) {
  if (!Z) return;
  if (Z[0] !== ZM.stage) zmStageFx(Z[0], Z[1]);
  if (ZM.finEnd && !Z[1] && game.state === 'live') zmAlarmOff();
  ZM.finEnd = Z[1] || 0;
  for (const z of actors) if (z.zkind === 'leaper') z.zPin = null;
  const cr = new Set(Z[4] || []); for (const a of actors) if (a.zkind) a.zCrawl = cr.has(a.nid);
  if (ZM.room && ZM.room.door && !!Z[5] !== ZM.room.door.closed) zmDoorSet(!!Z[5]);
  const F = Z[6];
  if (F) {
    if (!ZM.fuel) { ZM.fuel = { P: ZM.pts[ZM.stage + 1], need: F[0], got: F[1] }; zmFuelFx(); }
    ZM.fuel.got = F[1]; ZM.cans = F[2].map(([x, y, z, cn, ty]) => ({ x, y, z, carrier: cn >= 0 ? actors[cn] || null : null, type: ty || undefined }));
  } else if (ZM.fuel) { ZM.fuel = null; ZM.cans = []; }
  for (const a of zmSv()) a.zCan = null; for (const c of ZM.cans) if (c.carrier) c.carrier.zCan = c;
  if (Z[7] && !ZM.heli) { ZM.heli = { t0: Z[7][0], leave: Z[7][1] }; zmHeliFx(); } if (ZM.finEnd) game.roundEnd = ZM.finEnd;
  ZM.hordeOn = !!Z[2];
  for (const r of Z[3] || []) {
    const a = actors[r[0]]; if (!a) continue;
    a.zKits = r[1] | 0; a.zHealOn = r[8] >= 0 ? actors[r[8]] || null : null; a.zAct = r[9] || 0; a.zHelp = r[10] | 0; a.zHeal = r[2] || 0; a.zDowns = r[3]; a.zBile = r[4] || 0; a.zmPin = r[5] >= 0 ? actors[r[5]] || null : null; a.zSpec = r[6]; a.revives = r[7];
    if (a.zmPin) { a.zmPin.zPin = a; a.zmPin.zPinAt ??= game.time; }
    zxRowIn(a, r);
  }
  zxFromNet(Z[8]);
}
// 主機收到客人的請求
function zmNetIn(a, d) {
  if (zxNetIn(a, d)) return true;
  if (d.t === 'zh') { zmHealStart(a, d.o >= 0 ? actors[d.o] : null); return true; }
  if (d.t === 'zo') { zmActStart(a); return true; }
  if (d.t === 'zcn') { zmCanUse(a); return true; }
  if (d.t === 'zpu') { zmPuzUse(a); return true; }
  if (d.t === 'zsv') { if (a.alive && !a.downed && !a.zmPin && game.time >= (a.zShoveT || 0) - 0.2) { a.zShoveT = game.time + ZM_SHOVE_CD; if (d.y != null) a.yaw = d.y; zmShoveFx(a); zmShove(a); } return true; }
  if (d.t === 'zu') { zmUse(a); return true; }
  if (d.t === 'zcgo') { const C = zmCageNear(a); if (C) zmCageOpen(C, a); return true; }
  if (d.t === 'zd') { if (zmDoorNear(a) && a.alive && !a.downed) zmDoorToggle(a); return true; }
  return false;
}
// 客人收到主機的事件
function zmNetEv(d) {
  if (zxNetEv(d)) return true;
  const A = i => actors[i] || null;
  if (d.t === 'zspray') {
    InfectedDamage.spray(new V3().fromArray(d.p), new V3().fromArray(d.d), d.h ? 'head' : 'body');
    return true;
  }
  if (d.t === 'za') { const z = A(d.i); if (z) { z.zAtkAt = game.time; z.zBite = !!d.bite; z.zHand = d.hand || 1; z.zSwing = d.swing || 0; if (z.alive) zmAttackSound(z); } return true; }
  if (d.t === 'zal') { const z = A(d.i); if (z && z.alive) zmSnd(z, Math.random() < 0.5 ? 'zAlert' : 'zGroan', 0.9, 11); return true; }
  if (d.t === 'zsh') { const z = A(d.i); if (z) zmShockFx(z, d.d); return true; }
  if (d.t === 'zpz') { zmPuzFromNet(d); return true; }
  if (d.t === 'zbs') { zmBlastFx(ZM.pts[d.i], d.l); return true; }
  if (d.t === 'zsc') { const z = A(d.i); if (z) { if (!d.d) z.zAtkAt = game.time; zmScreamFx(z, !!d.d); } return true; }
  if (d.t === 'zcg') { const C = { i: d.i, x: d.x, y: d.y, z: d.z, rot: d.r, who: A(d.a), open: false }; zmBuildCage(C); (ZM.cages || (ZM.cages = [])).push(C); if (C.who) { C.who.zCaged = C; zmCageNews(C); } return true; }
  if (d.t === 'zco') { const C = (ZM.cages || []).find(c => c.i === d.i); if (C && !C.open) zmCageOpenFx(C); if (d.s) HUD.hint(d.s, 2.5); return true; }
  if (d.t === 'zdr') { zmDoorSet(!!d.c, A(d.a)); return true; }
  if (d.t === 'zhe') { if (!ZM.heli) { ZM.heli = { t0: d.t0, leave: d.t0 + zmLandT() + 30 }; zmHeliFx(); } return true; }
  if (d.t === 'zsx') { const a = A(d.i); if (a) { if (a !== player) zmShoveFx(a); if (d.h) zmPunchSnd(a); } return true; }
  if (d.t === 'zlp') { const z = A(d.i); if (z) zmSnd(z, 'zLeap', 1, 12); return true; }
  if (d.t === 'zpn') { const z = A(d.z), s = d.s >= 0 ? A(d.s) : null; if (z) { z.zPin = s; if (s) { s.zmPin = z; zmPinFx(z, s); } } return true; }
  if (d.t === 'zsp') { zmSpitAdd(new V3(d.o[0], d.o[1], d.o[2]), new V3(d.v[0], d.v[1], d.v[2]), false); Snd.play('zSpit', { pos: new V3(d.o[0], d.o[1], d.o[2]), vol: 0.9, range: 10, curve: 1.5 }); return true; }
  if (d.t === 'zac') { zmPoolAdd(d.x, d.y, d.z, d.r, d.d, true); return true; }
  if (d.t === 'zbl') { zmBile(new V3(d.x, d.y, d.z), (d.h || []).map(A).filter(Boolean)); return true; }
  if (d.t === 'zhd') { zmHordeFx(); return true; }
  if (d.t === 'zbr') { zmBruteFx(); return true; }
  if (d.t === 'zkt') { const P = ZM.pts[d.i]; if (P) { P.kits = d.n; zmCrateKits(P); } return true; }
  if (d.t === 'zst') { zmStageFx(d.s, d.f); return true; }
  if (d.t === 'ztr') { game.state = 'end'; zmFade(true, '前往城鎮…'); return true; }
  if (d.t === 'zend') { ZM.win = !!d.w; ZM.endMsg = d.s; game.state = 'end'; if (d.o) zmOutroStart(); HUD.center(d.w ? zmCh().win : '全員陣亡', d.s, 5, d.w ? '#9fe86a' : '#ff6a5a'); return true; }
  if (d.t === 'zgo') { ZM.win = !!d.w; ZM.endMsg = d.s; for (const r of d.st || []) { const a = A(r[0]); if (a) { a.kills = r[1]; a.zSpec = r[2]; a.revives = r[3]; a.deaths = r[4]; } } zmShowOver(!!d.w); return true; }
  return false;
}
