'use strict';
// ======================================================================
//  原版 CS 1.5 / 1.6 素材 (GoldSrc)
//  讀取玩家自己電腦上的 Counter-Strike 安裝資料夾:.mdl 模型 (第一人稱 v_、第三人稱 p_、地上 w_、
//  角色 player/*)、.wav 音效與無線電語音。素材只存在玩家自己瀏覽器的 IndexedDB,不隨遊戲散布。
//  沒有載入時,遊戲照常使用程式生成的模型與合成音效。
// ======================================================================
const GOLD_KEEP = /^(sprites\/(hud\.txt|640hud\d+\.spr|weapon_[a-z0-9]+\.txt|radar640\.spr|radaropaque640\.spr)|maps\/de_dust2\.bsp|sound\/materials\.txt|(?!decals|gfx|fonts|cached|tempdecal|pldecal|spraypaint)[^/]+\.wad|sound\/(weapons|radio|player|items|hostage|common|debris)\/[^/]+\.wav|models\/(v_|p_|w_|hostage)[^/]*\.mdl|models\/player\/[^/]+\/[^/]+\.mdl)$/;
const GOLD_SKIPDIR = /^(cstrike_hd|valve_hd|czero|czeror|cstrike_addon|valve_addon|cstrike_downloads|valve_downloads|cstrike_lv|valve_lv|bshift|gearbox|dmc|ricochet|tfc|dod)$/;
// 武器 id → 原版檔名
const GOLD_NAME = { glock: 'glock18', elites: 'elite', he: 'hegrenade', flash: 'flashbang', smoke: 'smokegrenade' };
const goldName = id => GOLD_NAME[id] || id;
const GOLD_SKIN = { CT: ['urban', 'gsg9', 'sas', 'gign'], T: ['terror', 'leet', 'arctic', 'guerilla'] };
const GOLD_WMDL = { c4: 'w_backpack', c4planted: 'w_c4', kit: 'w_thighpack' };
// 第三人稱持槍動作 (原版 m_szAnimExtention)
const GOLD_PEXT = { knife: 'knife', glock: 'onehanded', usp: 'onehanded', p228: 'onehanded', deagle: 'onehanded', fiveseven: 'onehanded', elites: 'dualpistols', mac10: 'onehanded', tmp: 'onehanded', m3: 'shotgun', xm1014: 'm249', mp5: 'mp5', ump45: 'carbine', p90: 'carbine', ak47: 'ak47', sg552: 'mp5', m4a1: 'rifle', aug: 'carbine', scout: 'rifle', awp: 'rifle', g3sg1: 'mp5', sg550: 'rifle', m249: 'm249', he: 'grenade', flash: 'grenade', smoke: 'grenade', c4: 'c4' };

// 遊戲內音效名稱 → 原版 wav (依序找第一個存在的;陣列內全部存在者隨機挑選)
const W_ = s => 'sound/weapons/' + s + '.wav', P_ = s => 'sound/player/' + s + '.wav', R_ = s => 'sound/radio/' + s + '.wav', I_ = s => 'sound/items/' + s + '.wav';
const GOLD_SND = {
  gun_glock: [W_('glock18-1'), W_('glock18-2')], gun_usp: [W_('usp_unsil-1')], gun_usps: [W_('usp1'), W_('usp2')], gun_p228: [W_('p228-1')],
  gun_deagle: [W_('deagle-1'), W_('deagle-2')], gun_elites: [W_('elite_fire')], gun_fiveseven: [W_('fiveseven-1')],
  gun_m3: [W_('m3-1')], gun_xm: [W_('xm1014-1')], gun_mac10: [W_('mac10-1')], gun_tmp: [W_('tmp-1'), W_('tmp-2')], gun_smg: [W_('mp5-1'), W_('mp5-2')],
  gun_ump: [W_('ump45-1')], gun_p90: [W_('p90-1')], gun_ak: [W_('ak47-1'), W_('ak47-2')], gun_sg552: [W_('sg552-1'), W_('sg552-2')],
  gun_m4: [W_('m4a1_unsil-1'), W_('m4a1_unsil-2')], gun_m4s: [W_('m4a1-1')], gun_aug: [W_('aug-1')], gun_scout: [W_('scout_fire-1')],
  gun_awp: [W_('awp1')], gun_g3: [W_('g3sg1-1')], gun_sg550: [W_('sg550-1')], gun_m249: [W_('m249-1'), W_('m249-2')],
  dry: [W_('dryfire_rifle')], dryPistol: [W_('dryfire_pistol')], knifeDeploy: [W_('knife_deploy1')], pin: [W_('pinpull')],
  slash: [W_('knife_slash1'), W_('knife_slash2')], stab: [W_('knife_hit1'), W_('knife_hit2'), W_('knife_hit3'), W_('knife_hit4')], stabHard: [W_('knife_stab')], knifeWall: [W_('knife_hitwall1')],
  kevlar: [P_('bhit_kevlar-1')], helmet: [P_('bhit_helmet-1')], headshot: [P_('headshot1'), P_('headshot2'), P_('headshot3')],
  impFlesh: [P_('bhit_flesh-1'), P_('bhit_flesh-2'), P_('bhit_flesh-3')], bodyFall: [P_('die1'), P_('die2'), P_('die3'), P_('death6')],
  land: [P_('pl_jumpland2'), P_('pl_step1')], grenBounce: [W_('he_bounce-1'), W_('grenade_hit1'), W_('grenade_hit2'), W_('grenade_hit3')],
  explosion: [W_('hegrenade-1'), W_('hegrenade-2')], flashPop: [W_('flashbang-1'), W_('flashbang-2')], smokePop: [W_('sg_explode')],
  c4plant: [W_('c4_plant')], c4key: [W_('c4_click')], defuse: [W_('c4_disarm')], c4beep: [W_('c4_beep1')], bombExplode: [W_('c4_explode1')],
  pickup: [I_('gunpickup2')], ammoLoad: [I_('9mmclip1')], zoom: [W_('zoom')], nvgOn: [I_('nvg_on')], nvgOff: [I_('nvg_off')],
  deny: ['sound/common/wpn_denyselect.wav'], pump: [W_('m3_pump')], shellIn: [W_('m3_insertshell')],
  casing: [P_('pl_shell1'), P_('pl_shell2'), P_('pl_shell3')], casingBig: [P_('pl_shell1'), P_('pl_shell2'), P_('pl_shell3')], casingShell: [W_('sshell1'), W_('sshell2'), W_('sshell3')],
  ric: [W_('ric1'), W_('ric2'), W_('ric3'), W_('ric4'), W_('ric5')], impStone: [W_('ric_conc-1'), W_('ric_conc-2'), W_('ric1'), W_('ric2')], impMetal: [W_('ric_metal-1'), W_('ric_metal-2')],
  stepSand: [P_('pl_dirt1'), P_('pl_dirt2'), P_('pl_dirt3'), P_('pl_dirt4')], stepWood: [P_('pl_tile1'), P_('pl_tile2'), P_('pl_tile3'), P_('pl_tile4')],
  stepMetal: [P_('pl_metal1'), P_('pl_metal2'), P_('pl_metal3'), P_('pl_metal4')], stepConcrete: [P_('pl_step1'), P_('pl_step2'), P_('pl_step3'), P_('pl_step4')],
};
// 無線電 / 系統語音 (以去除標點的小寫英文對應)
const GOLD_VOICE = {
  'cover me': ['ct_coverme', 'coverme'], 'you take the point': ['takepoint'], 'hold this position': ['position'], 'regroup team': ['regroup'],
  'follow me': ['followme'], 'taking fire need assistance': ['fireassis'], 'go go go': ['com_go', 'go'], 'team fall back': ['fallback'],
  'stick together team': ['sticktog'], 'get in position and wait for my go': ['com_getinpos'], 'storm the front': ['stormfront'], 'report in team': ['com_reportin'],
  'affirmative': ['ct_affirm', 'roger'], 'roger that': ['roger', 'ct_affirm'], 'enemy spotted': ['ct_enemys'], 'need backup': ['ct_backup'], 'sector clear': ['clear'],
  'im in position': ['ct_inpos'], 'reporting in': ['ct_reportingin'], 'shes gonna blow': ['blow'], 'negative': ['negative'], 'enemy down': ['enemydown'],
  'fire in the hole': ['ct_fireinhole'], 'lets move out': ['moveout', 'letsgo', 'locknload'], 'the bomb has been planted': ['bombpl'],
  'bomb has been defused': ['bombdef'], 'counterterrorists win': ['ctwin'], 'terrorists win': ['terwin'], 'round draw': ['rounddraw'],
  'hostage has been rescued': ['rescued'], 'hostage down': ['hosdown'],
};
const GOLD_HOSTAGE_LINES = ['okay lets go', 'lets get out of here', 'im coming'];
const voiceKey = t => t.toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();

// ---------- IndexedDB ----------
const GIDB = {
  open() { return new Promise((res, rej) => { const r = indexedDB.open('cs15gold', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async all() {
    const db = await this.open();
    return new Promise((res, rej) => {
      const out = new Map(), rq = db.transaction('f').objectStore('f').openCursor();
      rq.onsuccess = () => { const c = rq.result; if (c) { out.set(c.key, c.value); c.continue(); } else { db.close(); res(out); } };
      rq.onerror = () => rej(rq.error);
    });
  },
  async put(entries) {
    const db = await this.open();
    return new Promise((res, rej) => { const tx = db.transaction('f', 'readwrite'), st = tx.objectStore('f'); for (const [k, v] of entries) st.put(v, k); tx.oncomplete = () => { db.close(); res(); }; tx.onerror = () => rej(tx.error); });
  },
  async clear() { const db = await this.open(); return new Promise(res => { const tx = db.transaction('f', 'readwrite'); tx.objectStore('f').clear(); tx.oncomplete = () => { db.close(); res(); }; }); },
};

const GOLD = {
  files: new Map(), ready: false, mdlCache: {}, audio: new Map(), statics: {}, texCache: {},
  // 金源座標 (x 前、y 左、z 上、單位英吋) → three.js (x 右、y 上、-z 前、單位公尺)
  XF: new THREE.Matrix4().set(0, -1, 0, 0, 0, 0, 1, 0, -1, 0, 0, 0, 0, 0, 0, 1).multiply(new THREE.Matrix4().makeScale(0.0254, 0.0254, 0.0254)),
  stats() {
    let m = 0, w = 0; for (const k of this.files.keys()) { if (k.endsWith('.mdl')) m++; else if (k.endsWith('.wav')) w++; }
    const vm = Object.keys(WEAPONS).filter(id => this.files.has('models/v_' + goldName(id) + '.mdl')).length;
    const pl = GOLD_SKIN.CT.concat(GOLD_SKIN.T).filter(n => this.files.has(`models/player/${n}/${n}.mdl`)).length;
    return { m, w, vm, pl, map: this.files.has('maps/de_dust2.bsp') };
  },
  async init() {
    try { const all = await GIDB.all(); if (all.size) { this.files = all; await this.prepare(); } } catch (e) { console.warn('GOLD idb', e); }
    return this.ready;
  },
  // 資料夾路徑 → 遊戲內相對路徑與優先序 (cstrike > valve)
  norm(path) {
    const s = path.replace(/\\/g, '/').toLowerCase().split('/');
    if (s.some(x => GOLD_SKIPDIR.test(x))) return null;
    let i = s.findIndex(x => x === 'cstrike' || x === 'valve'), pri = 2;
    if (i >= 0) pri = s[i] === 'cstrike' ? 3 : 1;
    else { i = s.findIndex(x => x === 'sound' || x === 'models') - 1; if (i < -1) return null; }
    return { p: s.slice(i + 1).join('/'), pri };
  },
  async importFiles(list, prog) {
    const want = new Map(), paks = [];
    for (const f of list) {
      const r = this.norm(f.webkitRelativePath || f.name); if (!r) continue;
      if (/\.pak$/.test(r.p)) { paks.push({ f, pri: r.pri - 0.5 }); continue; }
      if (!GOLD_KEEP.test(r.p)) continue;
      const o = want.get(r.p); if (!o || r.pri > o.pri) want.set(r.p, { f, pri: r.pri });
    }
    // .pak 封裝檔 (舊版 Half-Life / CS 1.5)
    for (const pk of paks) {
      try {
        const hd = new DataView(await pk.f.slice(0, 12).arrayBuffer());
        if (hd.getUint32(0, true) !== 0x4b434150) continue;
        const dofs = hd.getInt32(4, true), dlen = hd.getInt32(8, true), dir = new Uint8Array(await pk.f.slice(dofs, dofs + dlen).arrayBuffer()), dv = new DataView(dir.buffer);
        for (let o = 0; o + 64 <= dlen; o += 64) {
          let nm = ''; for (let k = 0; k < 56 && dir[o + k]; k++) nm += String.fromCharCode(dir[o + k]);
          nm = nm.toLowerCase(); if (!GOLD_KEEP.test(nm)) continue;
          const pos = dv.getInt32(o + 56, true), len = dv.getInt32(o + 60, true), old = want.get(nm);
          if (!old || pk.pri > old.pri) want.set(nm, { f: pk.f.slice(pos, pos + len), pri: pk.pri });
        }
      } catch (e) { console.warn('pak', e); }
    }
    if (!want.size) return 0;
    const out = new Map(); let n = 0;
    for (const [p, o] of want) { out.set(p, await o.f.arrayBuffer()); if (++n % 40 === 0 && prog) prog(n / want.size); }
    try { await GIDB.clear(); await GIDB.put(out); } catch (e) { console.warn('GOLD idb save', e); }
    this.files = out; BSPDATA = null; MATTYPES = null; this.mdlCache = {}; this.statics = {}; this.texCache = {}; this.audio.clear();
    await this.prepare();
    return out.size;
  },
  async clear() { try { await GIDB.clear(); } catch (e) { /* 忽略 */ } this.files = new Map(); this.ready = false; BSPDATA = null; MATTYPES = null; this.mdlCache = {}; this.statics = {}; this.audio.clear(); },
  async prepare() {
    this.ready = this.files.size > 0;
    if (!this.ready || !Snd.ctx) return;
    const jobs = [];
    for (const [p, buf] of this.files) if (p.endsWith('.wav')) jobs.push(this.decode(p, buf));
    await Promise.all(jobs);
  },
  decode(p, buf) {
    return Snd.ctx.decodeAudioData(buf.slice(0)).then(b => { this.audio.set(p, b); }, () => { /* 無法解碼 */ });
  },
  // 依遊戲音效名稱或 '@sound/xxx.wav' 路徑取得原版音效
  sfx(name) {
    if (!this.ready) return null;
    if (name.charCodeAt(0) === 64) return this.audio.get(name.slice(1)) || null;
    const L = GOLD_SND[name]; if (!L) return null;
    const ok = L.map(p => this.audio.get(p)).filter(Boolean);
    return ok.length ? ok[Math.floor(Math.random() * ok.length)] : null;
  },
  voice(text) {
    if (!this.ready) return null;
    const k = voiceKey(text);
    if (GOLD_HOSTAGE_LINES.includes(k)) { const L = [1, 2, 3, 4, 5].map(i => this.audio.get('sound/hostage/hos' + i + '.wav')).filter(Boolean); return L.length ? L[Math.floor(Math.random() * L.length)] : null; }
    const L = GOLD_VOICE[k]; if (!L) return null;
    for (const n of L) { const b = this.audio.get(R_(n)); if (b) return b; }
    return null;
  },
  mdl(path) {
    if (!this.ready) return null;
    if (path in this.mdlCache) return this.mdlCache[path];
    let M = null;
    try { M = this.files.has(path) ? parseGoldMDL(path) : null; } catch (e) { console.warn('MDL 解析失敗', path, e); M = null; }
    return (this.mdlCache[path] = M);
  },
  vmodel(id) { return this.mdl('models/v_' + goldName(id) + '.mdl'); },
  pmodel(id) { return this.mdl('models/p_' + goldName(id) + '.mdl'); },
  wmodel(id) { return this.mdl('models/' + (GOLD_WMDL[id] || 'w_' + goldName(id)) + '.mdl'); },
  playerModel(team, si) {
    if (team === 'H') { for (const p of ['models/hostage.mdl', 'models/hostagea.mdl', 'models/hostage1.mdl']) { const M = this.mdl(p); if (M) return M; } return null; }
    const n = (GOLD_SKIN[team] || [])[si]; return n ? this.mdl(`models/player/${n}/${n}.mdl`) : null;
  },
};

// ======================================================================
//  .mdl 解析 (studiohdr_t version 10)
// ======================================================================
function parseGoldMDL(path) {
  const buf = GOLD.files.get(path), dv = new DataView(buf), u8 = new Uint8Array(buf);
  const str = (o, n) => { let s = ''; for (let i = 0; i < n && u8[o + i]; i++) s += String.fromCharCode(u8[o + i]); return s; };
  const I = o => dv.getInt32(o, true), F = o => dv.getFloat32(o, true), S = o => dv.getInt16(o, true);
  if (str(0, 4) !== 'IDST' || I(4) !== 10) return null;
  const M = { path, dv, bones: [], seqs: [], seqName: {}, attach: [], groups: [null] };
  const nb = I(140), bi = I(144);
  for (let i = 0; i < nb; i++) {
    const o = bi + i * 112, v = [], s = [];
    for (let j = 0; j < 6; j++) { v.push(F(o + 64 + j * 4)); s.push(F(o + 88 + j * 4)); }
    M.bones.push({ name: str(o, 32), parent: I(o + 32), value: v, scale: s });
  }
  const ng = I(172), gi = I(176);
  for (let g = 1; g < ng; g++) {
    const nm = str(gi + g * 104 + 32, 64).toLowerCase().replace(/\\/g, '/'), gb = GOLD.files.get(nm) || GOLD.files.get(nm.replace(/^.*?models\//, 'models/'));
    M.groups[g] = gb ? new DataView(gb) : null;
  }
  const ns = I(164), si = I(168);
  for (let i = 0; i < ns; i++) {
    const o = si + i * 176, ev = [], ne = I(o + 48), ei = I(o + 52);
    for (let k = 0; k < ne; k++) { const e = ei + k * 76; ev.push({ frame: I(e), event: I(e + 4), options: str(e + 12, 64) }); }
    const q = {
      label: str(o, 32).toLowerCase(), fps: F(o + 32) || 30, flags: I(o + 36), events: ev, numframes: Math.max(1, I(o + 56)),
      motiontype: I(o + 68), motionbone: I(o + 72), lm: [F(o + 76), F(o + 80), F(o + 84)],
      numblends: Math.max(1, I(o + 120)), animindex: I(o + 124), blendstart: F(o + 136), blendend: F(o + 144), seqgroup: I(o + 156),
    };
    q.loop = !!(q.flags & 1); q.dur = q.numframes / q.fps;
    M.seqName[q.label] = M.seqs.length; M.seqs.push(q);
  }
  const na = I(212), ai = I(216);
  for (let i = 0; i < na; i++) { const o = ai + i * 88; M.attach.push({ bone: I(o + 36), org: new V3(F(o + 40), F(o + 44), F(o + 48)) }); }
  M.spine = M.bones.findIndex(b => b.name.toLowerCase() === 'bip01 spine'); if (M.spine < 0) M.spine = nb;
  // ---- 材質 (numtextures 為 0 時材質在 xxxT.mdl) ----
  let tdv = dv, tu8 = u8;
  if (I(180) === 0) { const tb = GOLD.files.get(path.replace(/\.mdl$/, 't.mdl')); if (tb) { tdv = new DataView(tb); tu8 = new Uint8Array(tb); } }
  const TI = o => tdv.getInt32(o, true), nt = TI(180), ti = TI(184), nsr = TI(192), ski = TI(200), tex = [];
  for (let i = 0; i < nt; i++) {
    const o = ti + i * 80; let nm = ''; for (let k = 0; k < 64 && tu8[o + k]; k++) nm += String.fromCharCode(tu8[o + k]);
    tex.push({ name: nm.toLowerCase(), flags: TI(o + 64), w: TI(o + 68), h: TI(o + 72), idx: TI(o + 76) });
  }
  const skin = r => (nsr && r < nsr) ? tdv.getInt16(ski + r * 2, true) : r;
  M.tex = tex.map(t => goldTexture(tu8, t));
  // ---- 幾何 (每個 bodypart 取第 0 個 model) ----
  const per = new Map();
  const nbp = I(204), bpi = I(208);
  for (let b = 0; b < nbp; b++) {
    const bo = bpi + b * 76; if (I(bo + 64) < 1) continue;
    const mo = I(bo + 72), nmesh = I(mo + 72), mi = I(mo + 76), vinfo = I(mo + 84), vidx = I(mo + 88), ninfo = I(mo + 96), nidx = I(mo + 100);
    for (let m = 0; m < nmesh; m++) {
      const me = mi + m * 20, ti2 = skin(I(me + 8));
      let p = I(me + 4); const T = tex[ti2] || { w: 64, h: 64 };
      if (!per.has(ti2)) per.set(ti2, { pos: [], nrm: [], uv: [], bone: [] });
      const A = per.get(ti2);
      const pushV = c => {
        const vi = c[0], ni = c[1], bone = u8[vinfo + vi];
        A.pos.push(F(vidx + vi * 12), F(vidx + vi * 12 + 4), F(vidx + vi * 12 + 8));
        // 法線轉到頂點骨骼座標系 (極少數兩者不同,直接沿用)
        A.nrm.push(F(nidx + ni * 12), F(nidx + ni * 12 + 4), F(nidx + ni * 12 + 8));
        A.uv.push(c[2] / T.w, c[3] / T.h); A.bone.push(bone, 0, 0, 0);
        void ninfo;
      };
      for (let guard = 0; guard < 100000; guard++) {
        let n = S(p); p += 2; if (n === 0) break;
        const fan = n < 0; n = Math.abs(n);
        const vs = []; for (let k = 0; k < n; k++) { vs.push([S(p), S(p + 2), S(p + 4), S(p + 6)]); p += 8; }
        for (let k = 0; k + 2 < n; k++) {
          let a, b2, c;
          if (fan) { a = vs[0]; b2 = vs[k + 1]; c = vs[k + 2]; } else if (k & 1) { a = vs[k + 1]; b2 = vs[k]; c = vs[k + 2]; } else { a = vs[k]; b2 = vs[k + 1]; c = vs[k + 2]; }
          pushV(a); pushV(c); pushV(b2);
        }
      }
    }
  }
  const pos = [], nrm = [], uv = [], bone = [], wt = [], geo = new THREE.BufferGeometry(); let start = 0;
  M.matIdx = [];
  for (const [ti2, A] of per) {
    const cnt = A.pos.length / 3; if (!cnt) continue;
    pos.push(...A.pos); nrm.push(...A.nrm); uv.push(...A.uv); bone.push(...A.bone);
    for (let k = 0; k < cnt; k++) wt.push(1, 0, 0, 0);
    geo.addGroup(start, cnt, M.matIdx.length); M.matIdx.push(ti2); start += cnt;
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bone, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wt, 4));
  M.geo = geo;
  fixGoldWinding(M);
  return M;
}
// 8 位元調色盤材質 → three.js 材質
function goldTexture(u8, t) {
  if (!t.w || !t.h || t.idx <= 0 || t.idx + t.w * t.h + 768 > u8.length) return null;
  const c = makeCanvas(t.w, t.h), g = c.getContext('2d'), im = g.createImageData(t.w, t.h), pal = t.idx + t.w * t.h, masked = !!(t.flags & 0x40);
  for (let i = 0; i < t.w * t.h; i++) {
    const k = u8[t.idx + i];
    im.data[i * 4] = u8[pal + k * 3]; im.data[i * 4 + 1] = u8[pal + k * 3 + 1]; im.data[i * 4 + 2] = u8[pal + k * 3 + 2]; im.data[i * 4 + 3] = masked && k === 255 ? 0 : 255;
  }
  g.putImageData(im, 0, 0);
  const pot = n => Math.min(1024, Math.pow(2, Math.ceil(Math.log2(n))));
  let src = c;
  if (pot(t.w) !== t.w || pot(t.h) !== t.h) { src = makeCanvas(pot(t.w), pot(t.h)); const g2 = src.getContext('2d'); g2.imageSmoothingEnabled = !masked; g2.drawImage(c, 0, 0, src.width, src.height); }
  const tx = new THREE.CanvasTexture(src);
  tx.flipY = false; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4;
  if (masked) { tx.magFilter = THREE.NearestFilter; }
  return { map: tx, flags: t.flags };
}
function goldMaterials(M, skinned) {
  const key = skinned ? 'matS' : 'matW';
  if (M[key]) return M[key];
  return (M[key] = M.matIdx.map(ti => {
    const t = M.tex[ti], fl = t ? t.flags : 0;
    const m = new THREE.MeshStandardMaterial({ map: t ? t.map : null, color: t ? 0xffffff : 0x808080, roughness: fl & 2 ? 0.35 : 0.82, metalness: fl & 2 ? 0.55 : 0.05, skinning: skinned, envMapIntensity: 0.6 });
    if (fl & 0x40) m.alphaTest = 0.5;
    if (fl & 0x20) { m.transparent = true; m.blending = THREE.AdditiveBlending; m.depthWrite = false; }
    return m;
  }));
}

// ======================================================================
//  骨架動畫 (RLE 壓縮動畫值、尤拉角→四元數、混合)
// ======================================================================
const _gq1 = new THREE.Quaternion(), _gq2 = new THREE.Quaternion(), _gm = new THREE.Matrix4(), _gv = new V3(), _gs = new V3(1, 1, 1), _gq = new THREE.Quaternion();
const _ga1 = [0, 0, 0], _ga2 = [0, 0, 0], _gp1 = [0, 0, 0], _gp2 = [0, 0, 0];
function goldAngleQuat(a, q) {
  const sy = Math.sin(a[2] * 0.5), cy = Math.cos(a[2] * 0.5), sp = Math.sin(a[1] * 0.5), cp = Math.cos(a[1] * 0.5), sr = Math.sin(a[0] * 0.5), cr = Math.cos(a[0] * 0.5);
  return q.set(sr * cp * cy - cr * sp * sy, cr * sp * cy + sr * cp * sy, cr * cp * sy - sr * sp * cy, cr * cp * cy + sr * sp * sy);
}
// 解出第 k 格與 k+1 格的值
function goldAnimVal(dv, p, k, out, j) {
  const L = dv.byteLength - 2;
  if (p > L) { out[0] = out[1] = 0; return; }
  let valid = dv.getUint8(p), total = dv.getUint8(p + 1);
  while (total <= k) { k -= total; p += (valid + 1) * 2; if (!total || p > L) { out[0] = out[1] = 0; return; } valid = dv.getUint8(p); total = dv.getUint8(p + 1); }
  const v = i => (p + i * 2 <= L ? dv.getInt16(p + i * 2, true) : 0);
  if (valid > k) { out[0] = v(k + 1); out[1] = valid > k + 1 ? v(k + 2) : total > k + 1 ? out[0] : v(valid + 2); }
  else { out[0] = v(valid); out[1] = total > k + 1 ? out[0] : v(valid + 2); }
  void j;
}
const _gv2 = [0, 0];
function goldPoseSingle(M, q, blend, f, P, Q) {
  const nb = M.bones.length, dv = q.seqgroup ? M.groups[q.seqgroup] : M.dv;
  if (!dv) { for (let b = 0; b < nb; b++) { const B = M.bones[b]; P[b * 3] = B.value[0]; P[b * 3 + 1] = B.value[1]; P[b * 3 + 2] = B.value[2]; goldAngleQuat([B.value[3], B.value[4], B.value[5]], _gq1).toArray(Q, b * 4); } return; }
  if (f < 0) f = 0;
  let fi = Math.floor(f), s = f - fi;
  if (fi >= q.numframes - 1) { fi = q.numframes - 1; s = 0; }
  const base = q.animindex + blend * nb * 12;
  for (let b = 0; b < nb; b++) {
    const B = M.bones[b], ao = base + b * 12;
    for (let j = 0; j < 3; j++) {
      const off = dv.getUint16(ao + (j + 3) * 2, true);
      if (!off) { _ga1[j] = _ga2[j] = B.value[j + 3]; }
      else { goldAnimVal(dv, ao + off, fi, _gv2); _ga1[j] = B.value[j + 3] + _gv2[0] * B.scale[j + 3]; _ga2[j] = B.value[j + 3] + _gv2[1] * B.scale[j + 3]; }
      const po = dv.getUint16(ao + j * 2, true);
      if (!po) P[b * 3 + j] = B.value[j];
      else { goldAnimVal(dv, ao + po, fi, _gv2); P[b * 3 + j] = B.value[j] + (_gv2[0] * (1 - s) + _gv2[1] * s) * B.scale[j]; }
    }
    goldAngleQuat(_ga1, _gq1);
    if (s > 0 && (_ga1[0] !== _ga2[0] || _ga1[1] !== _ga2[1] || _ga1[2] !== _ga2[2])) { goldAngleQuat(_ga2, _gq2); _gq1.slerp(_gq2, s); }
    _gq1.toArray(Q, b * 4);
  }
  if (q.motiontype & 7 && q.motionbone >= 0 && q.motionbone < nb) {
    if (q.motiontype & 1) P[q.motionbone * 3] = 0;
    if (q.motiontype & 2) P[q.motionbone * 3 + 1] = 0;
    if (q.motiontype & 4) P[q.motionbone * 3 + 2] = 0;
  }
}
// 含上下瞄準混合 (blend 0..1)
function goldPose(M, si, f, blendT, P, Q, tmpP, tmpQ) {
  const q = M.seqs[si];
  if (q.numblends < 2 || blendT == null) { goldPoseSingle(M, q, 0, f, P, Q); return; }
  const x = clamp(blendT, 0, 1) * (q.numblends - 1), b0 = Math.min(q.numblends - 2, Math.floor(x)), s = x - b0;
  goldPoseSingle(M, q, b0, f, P, Q);
  if (s <= 0.001) return;
  goldPoseSingle(M, q, b0 + 1, f, tmpP, tmpQ);
  goldMix(P, Q, tmpP, tmpQ, s, 0, M.bones.length);
}
function goldMix(P, Q, P2, Q2, s, from, to) {
  for (let b = from; b < to; b++) {
    for (let j = 0; j < 3; j++) P[b * 3 + j] += (P2[b * 3 + j] - P[b * 3 + j]) * s;
    _gq1.fromArray(Q, b * 4); _gq2.fromArray(Q2, b * 4); _gq1.slerp(_gq2, s).toArray(Q, b * 4);
  }
}
function goldMatrices(M, P, Q, mats) {
  for (let b = 0; b < M.bones.length; b++) {
    _gm.compose(_gv.fromArray(P, b * 3), _gq.fromArray(Q, b * 4), _gs);
    const par = M.bones[b].parent;
    if (par >= 0) mats[b].multiplyMatrices(mats[par], _gm); else mats[b].copy(_gm);
  }
}
// 自動判斷三角形繞向 (用第 0 個動作的姿勢比較幾何法線與模型法線)
function fixGoldWinding(M) {
  const nb = M.bones.length; if (!nb || !M.seqs.length) return;
  const P = new Float32Array(nb * 3), Q = new Float32Array(nb * 4), mats = M.bones.map(() => new THREE.Matrix4());
  goldPoseSingle(M, M.seqs[0], 0, 0, P, Q); goldMatrices(M, P, Q, mats);
  const pa = M.geo.attributes.position.array, na = M.geo.attributes.normal.array, ba = M.geo.attributes.skinIndex.array, n = pa.length / 9;
  const v = [new V3(), new V3(), new V3()], nn = new V3(), t1 = new V3(), t2 = new V3(), nm3 = new THREE.Matrix3();
  let good = 0, bad = 0;
  for (let t = 0; t < n; t++) {
    nn.set(0, 0, 0);
    for (let k = 0; k < 3; k++) {
      const i = t * 3 + k, m = mats[ba[i * 4]] || mats[0];
      v[k].set(pa[i * 3], pa[i * 3 + 1], pa[i * 3 + 2]).applyMatrix4(m);
      nm3.setFromMatrix4(m); nn.add(t1.set(na[i * 3], na[i * 3 + 1], na[i * 3 + 2]).applyMatrix3(nm3));
    }
    t1.subVectors(v[1], v[0]); t2.subVectors(v[2], v[0]); t1.cross(t2);
    const d = t1.dot(nn); if (d > 0) good++; else if (d < 0) bad++;
  }
  if (bad > good) {
    for (const key of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) {
      const a = M.geo.attributes[key].array, s = M.geo.attributes[key].itemSize;
      for (let t = 0; t < n; t++) for (let j = 0; j < s; j++) { const i1 = (t * 3 + 1) * s + j, i2 = (t * 3 + 2) * s + j, x = a[i1]; a[i1] = a[i2]; a[i2] = x; }
    }
  }
  M.windingFlipped = bad > good;
}
function goldSeq(M, names) {
  for (const n of names) { const i = M.seqName[n]; if (i != null) return i; }
  return -1;
}

// ======================================================================
//  模型實例:SkinnedMesh + 扁平骨骼 (骨骼矩陣由程式直接計算)
// ======================================================================
class GoldInst {
  constructor(M, parent, own) {
    this.M = M; const nb = M.bones.length;
    this.P = new Float32Array(nb * 3); this.Q = new Float32Array(nb * 4); this.P2 = new Float32Array(nb * 3); this.Q2 = new Float32Array(nb * 4);
    this.P3 = new Float32Array(nb * 3); this.Q3 = new Float32Array(nb * 4);
    this.mats = M.bones.map(() => new THREE.Matrix4());
    this.mesh = new THREE.SkinnedMesh(M.geo, own ? goldMaterials(M, true).map(m => m.clone()) : goldMaterials(M, true)); this.own = !!own;
    this.bones = M.bones.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; this.mesh.add(b); return b; });
    this.mesh.bind(new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
    this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    if (parent) parent.add(this.mesh);
    else { this.root = new THREE.Group(); this.root.matrixAutoUpdate = false; this.root.matrix.copy(GOLD.XF); this.root.add(this.mesh); }
  }
  pose(si, f, blendT) { if (si >= 0) goldPose(this.M, si, f, blendT, this.P, this.Q, this.P2, this.Q2); }
  commit() {
    goldMatrices(this.M, this.P, this.Q, this.mats);
    for (let b = 0; b < this.bones.length; b++) { this.bones[b].matrix.copy(this.mats[b]); this.bones[b].matrixWorldNeedsUpdate = true; }
  }
  // 附件點 (槍口等) 在 root 座標 (公尺,已轉 three 座標)
  attachLocal(i, out) {
    const a = this.M.attach[i]; if (!a) return null;
    return out.copy(a.org).applyMatrix4(this.mats[a.bone] || this.mats[0]).applyMatrix4(GOLD.XF);
  }
}
// 地上物品 (w_ 模型) 烘焙成靜態網格
function goldStaticMesh(id) {
  const M = GOLD.wmodel(id); if (!M) return null;
  if (!GOLD.statics[M.path]) {
    const nb = M.bones.length, P = new Float32Array(nb * 3), Q = new Float32Array(nb * 4), mats = M.bones.map(() => new THREE.Matrix4());
    if (M.seqs.length) goldPoseSingle(M, M.seqs[0], 0, 0, P, Q); goldMatrices(M, P, Q, mats);
    const geo = new THREE.BufferGeometry(), src = M.geo.attributes, n = src.position.count;
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), v = new V3(), nm3 = new THREE.Matrix3(), full = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      full.multiplyMatrices(GOLD.XF, mats[src.skinIndex.array[i * 4]] || mats[0]);
      v.fromBufferAttribute(src.position, i).applyMatrix4(full).toArray(pos, i * 3);
      nm3.getNormalMatrix(full); v.fromBufferAttribute(src.normal, i).applyMatrix3(nm3).normalize().toArray(nrm, i * 3);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.setAttribute('uv', src.uv);
    for (const g of M.geo.groups) geo.addGroup(g.start, g.count, g.materialIndex);
    GOLD.statics[M.path] = geo;
  }
  const mesh = new THREE.Mesh(GOLD.statics[M.path], goldMaterials(M, false)); mesh.castShadow = true;
  const g = new THREE.Group(); g.add(mesh); g.userData.gold = true;
  return g;
}
// 物品模型:有原版 w_ 模型就用,否則用程式生成的槍枝
function itemMesh(id, sil) { return (GOLD.ready && goldStaticMesh(id)) || worldGunMesh(id === 'c4planted' ? 'c4' : id, sil); }

// ======================================================================
//  第一人稱 (v_ 模型):動作狀態機 + 模型事件音效
// ======================================================================
function buildGoldVM(id, M) {
  const g = new THREE.Group(), inst = new GoldInst(M);
  inst.root.matrix.copy(GOLD.XF); g.add(inst.root);
  g.scale.setScalar(1 / 0.75); // 抵銷 VM.root 的 0.75 縮放
  const d = WEAPONS[id], T = GUN_T[id] ? GUN_T[id].userData : {};
  const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.flash, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
  star.scale.setScalar(0.2); star.visible = false; g.add(star);
  const unsil = M.seqs.some(q => q.label.includes('unsil'));
  g.userData = {
    gold: inst, id, base: [0, 0, 0], inner: g, eject: new V3(0.07, -0.08, -0.34), casing: T.casing || null, dual: !!d.dual, alt: 0,
    star, unsil, silOn: false, seq: -1, f: 0, act: 'idle', loopAct: false, gf1: { star, sides: [] }, f1: null, f2: null, sil: null, pump: null,
  };
  return g;
}
const GVM = {
  seqFor(u, act) {
    const M = u.gold.M, suf = u.unsil && !u.silOn ? '_unsil' : '';
    const L = M.seqs.map((q, i) => [q.label, i]);
    const any = names => goldSeq(M, names);
    const rnd = re => { const c = L.filter(([n]) => re.test(n) && (suf ? n.includes('unsil') : !n.includes('unsil'))); return c.length ? pick(c)[1] : -1; };
    switch (act) {
      case 'idle': return any(['idle' + suf, 'idle1' + suf, 'idle', 'idle1', 'idle2']);
      case 'draw': return any(['draw' + suf, 'draw', 'deploy']);
      case 'reload': return any(['reload' + suf, 'reload']);
      case 'shoot': { if (u.dual) { const r = rnd(u.alt ? /^shoot.*left/ : /^shoot.*right/); if (r >= 0) return r; } const r = rnd(/^shoot\d*(_unsil)?$/); return r >= 0 ? r : rnd(/^shoot/); }
      case 'shootEmpty': { const r = any(['shoot_empty' + suf, 'shoot_empty', 'shootlast']); return r >= 0 ? r : this.seqFor(u, 'shoot'); }
      case 'attach': return any(['add_silencer', 'attach_silencer']);
      case 'detach': return any(['detach_silencer']);
      case 'slash': { const c = ['midslash1', 'midslash2', 'slash1', 'slash2'].map(n => M.seqName[n]).filter(i => i != null); return c.length ? pick(c) : -1; }
      case 'stab': return any(['stab', 'stab_miss', 'stabhit']);
      case 'pullpin': return any(['pullpin']);
      case 'throw': return any(['throw']);
      case 'plant': return any(['pressbutton', 'arm', 'drop']);
      case 'startReload': return any(['start_reload']);
      case 'insert': return any(['insert']);
      case 'afterReload': return any(['after_reload']);
    }
    return -1;
  },
  play(u, act, loop, dur) {
    const s = this.seqFor(u, act);
    if (s < 0) { if (act !== 'idle') this.play(u, 'idle', true); return; }
    u.seq = s; u.f = 0; u.act = act; u.loopAct = !!loop;
    { const q = u.gold.M.seqs[s]; u.rate = dur && q.numframes > 1 ? Math.max(1, (q.numframes - 1) / q.fps / dur) : 1; }   // 指定長度 (換彈):動畫加速配合
    if (u.gold.M.seqs[s].events.length) this.fire(u, -1, 0);
  },
  fire(u, f0, f1) {
    const q = u.gold.M.seqs[u.seq];
    for (const e of q.events) if (e.frame > f0 && e.frame <= f1 || (f0 < 0 && e.frame === 0)) {
      if (e.event === 5004 && e.options) Snd.play('@sound/' + e.options.toLowerCase().replace(/\\/g, '/'), { vol: 0.75, rev: 0.02, jitter: 0 });
    }
  },
  update(u, dt) {
    if (u.seq < 0) this.play(u, 'idle', true);
    const q = u.gold.M.seqs[u.seq], f0 = u.f;
    u.f += dt * q.fps * (u.rate || 1);
    if (q.numframes > 1) this.fire(u, f0, u.f);
    if (u.f >= q.numframes - 1) {
      if (u.loopAct || (u.act === 'idle' && q.loop)) { u.f = q.numframes > 1 ? u.f % (q.numframes - 1) : 0; if (q.events.length) this.fire(u, -1, u.f); }
      else if (u.act !== 'idle') this.play(u, 'idle', true);
      else u.f = q.numframes - 1;
    }
    u.gold.pose(u.seq, u.f); u.gold.commit();
  },
};

// ======================================================================
//  第三人稱角色 (player/*.mdl):上半身動作 + 下半身步態 + 上下瞄準混合 + 腿部轉向
// ======================================================================
function goldActorModel(team, si) {
  const M = GOLD.playerModel(team, si); if (!M) return null;
  const root = new THREE.Group(); root.rotation.order = 'YXZ';
  const off = new THREE.Group(); off.position.y = 36 * 0.0254; root.add(off);
  const inst = new GoldInst(M, null, true); off.add(inst.root);
  const flash = new THREE.Sprite(flashSpriteMat); flash.scale.set(0.5, 0.5, 0.5); flash.visible = false; root.add(flash);
  root.userData = { gold: inst, off, team, flash, guns: [], gunKey: null, pInst: null, pMap: null, muzzleW: new V3(), crouchK: 0, gaitF: 0, upSeq: -1, upF: 0, shotAt: -1, deathSeq: -1, deathF: 0, gaitYaw: 0, hostage: team === 'H' };
  scene.add(root);
  return root;
}
function goldSetGun(m, id, sil) {
  const u = m.userData, key = id + (sil ? '_s' : '');
  if (u.gunKey === key) return;
  if (u.pInst) { u.gold.root.remove(u.pInst.mesh); u.pInst = null; }
  u.gunKey = key;
  if (id === 'none') return;
  const P = GOLD.pmodel(id); if (!P) return;
  const pi = new GoldInst(P, u.gold.root, true);
  // p_ 模型骨骼依名稱沿用角色骨骼 (StudioMergeCordinates)
  const names = {}; u.gold.M.bones.forEach((b, i) => { names[b.name.toLowerCase()] = i; });
  u.pMap = P.bones.map(b => { const i = names[b.name.toLowerCase()]; return i == null ? -1 : i; });
  if (P.seqs.length) goldPoseSingle(P, P.seqs[0], 0, 0, pi.P, pi.Q);
  u.pLocal = P.bones.map((b, i) => new THREE.Matrix4().compose(new V3().fromArray(pi.P, i * 3), new THREE.Quaternion().fromArray(pi.Q, i * 4), new V3(1, 1, 1)));
  u.pInst = pi;
}
function goldUpdateGun(u) {
  const pi = u.pInst; if (!pi) return;
  const P = pi.M;
  for (let b = 0; b < P.bones.length; b++) {
    const k = u.pMap[b], par = P.bones[b].parent;
    if (k >= 0) pi.mats[b].copy(u.gold.mats[k]);
    else if (par >= 0) pi.mats[b].multiplyMatrices(pi.mats[par], u.pLocal[b]);
    else pi.mats[b].copy(u.pLocal[b]);
    pi.bones[b].matrix.copy(pi.mats[b]); pi.bones[b].matrixWorldNeedsUpdate = true;
  }
}
const GOLD_DEATH = ['death1', 'death2', 'death3', 'gutshot', 'back', 'forward', 'left', 'right'];
function animateGold(a, dt) {
  const m = a.model, u = m.userData, inst = u.gold, M = inst.M;
  m.rotation.order = 'YXZ'; m.rotation.set(a.drop === 'fall' ? -1.25 : a.downed ? -1.38 : 0, a.veh && a.seat === 0 ? a.veh.yaw : a.yaw, 0);
  if (!a.alive) {
    if (u.pInst) u.pInst.mesh.visible = false;
    u.flash.visible = false;
    if (u.deathSeq < 0) {
      let s = -1;
      if (u.hostage) s = goldSeq(M, M.seqs.map(q => q.label).filter(n => /die|death/.test(n)).slice(0, 4).sort(() => Math.random() - 0.5));
      else if (a.crouch) s = goldSeq(M, ['crouch_die']);
      if (s < 0 && a.deathHS) s = goldSeq(M, ['head']);
      if (s < 0 && !u.hostage) s = goldSeq(M, shuffle(GOLD_DEATH.slice()));
      u.deathSeq = s < 0 ? 0 : s; u.deathF = 0;
    }
    const q = M.seqs[u.deathSeq];
    u.deathF = Math.min(q.numframes - 1, u.deathF + dt * q.fps);
    inst.pose(u.deathSeq, u.deathF); inst.commit();
    return;
  }
  u.deathSeq = -1;
  if (u.pInst) u.pInst.mesh.visible = true;
  const vx = a.vel.x, vz = a.vel.z, spd = Math.hypot(vx, vz), air = !a.onGround;
  u.crouchK += ((a.crouch ? 1 : 0) - u.crouchK) * Math.min(1, dt * 12);
  u.off.position.y = (36 - 18 * u.crouchK) * 0.0254;
  const w = curW(a), id = a.isHostage ? 'none' : w ? w.def.id : 'knife';
  goldSetGun(m, id, !!(w && w.sil));
  // ---- 下半身步態 ----
  let gait;
  if (air && !u.hostage) gait = goldSeq(M, ['jump']);
  else if (a.crouch) gait = goldSeq(M, spd > 0.3 ? ['crouchrun', 'crouch_walk', 'crouchwalk'] : ['crouch_idle', 'crouch']);
  else if (spd > 3.43) gait = goldSeq(M, ['run', 'walk']);
  else if (spd > 0.3) gait = goldSeq(M, ['walk', 'run']);
  else gait = goldSeq(M, ['dummy', 'idle1', 'idle', 'idle2']);
  if (gait < 0) gait = 0;
  // 腿朝移動方向,往後退時倒著播
  let dYaw = 0, dir = 1;
  if (spd > 0.3) { dYaw = angDiff(Math.atan2(-vx, -vz), a.yaw); if (Math.abs(dYaw) > Math.PI * 0.67) { dYaw = angDiff(dYaw + Math.PI, 0); dir = -1; } }
  u.gaitYaw += angDiff(dYaw, u.gaitYaw) * Math.min(1, dt * 8);
  const gq = M.seqs[gait], lm = Math.hypot(gq.lm[0], gq.lm[1]);
  if (lm > 1 && spd > 0.3) u.gaitF += dir * (spd / 0.0254 * dt) / lm * gq.numframes; else u.gaitF += dt * gq.fps;
  const nf = Math.max(1, gq.numframes - 1); u.gaitF = ((u.gaitF % nf) + nf) % nf;
  if (u.hostage) { inst.pose(gait, u.gaitF); inst.commit(); u.gunKey = 'none'; return; }
  // ---- 上半身 ----
  const ext = GOLD_PEXT[id] || 'carbine', pre = a.crouch ? 'crouch_' : 'ref_';
  const lastAct = Math.max(a.lastShot || -9, a.animShot || -9), shotNow = lastAct > u.shotAt + 1e-4 && game.time - lastAct < 0.2;
  if (lastAct > u.shotAt) u.shotAt = lastAct;
  if (shotNow) { u.upSeq = -1; u.shootUntil = 0; }
  let up = -1, act;
  if (a.reloading) act = 'reload';
  else if (a.planting || bomb.defuser === a) act = 'shoot';
  else if (shotNow || game.time < (u.shootUntil || 0)) act = 'shoot';
  else act = 'aim';
  const cand = e => [pre + act + '_' + e, 'ref_' + act + '_' + e];
  up = goldSeq(M, cand(ext).concat(cand('carbine'), cand('onehanded'), [pre + 'aim_' + ext, 'ref_aim_' + ext, 'ref_aim_carbine']));
  if (up < 0) up = gait;
  if (up !== u.upSeq) { u.upSeq = up; u.upF = 0; if (act === 'shoot') u.shootUntil = game.time + M.seqs[up].dur; }
  const uq = M.seqs[up];
  u.upF += dt * uq.fps;
  if (uq.loop || act === 'aim') { const n2 = Math.max(1, uq.numframes - 1); u.upF %= n2; } else u.upF = Math.min(uq.numframes - 1, u.upF);
  // 上下瞄準:blend 由視角仰角決定
  let bl = null;
  if (uq.numblends > 1) { const deg = a.pitch * 180 / Math.PI, rng = uq.blendend - uq.blendstart; bl = Math.abs(rng) < 0.1 ? 0.5 : (deg - uq.blendstart) / rng; }
  inst.pose(up, u.upF, bl);
  // 下半身換成步態 (Bip01 Spine 之前的骨骼)
  goldPose(M, gait, u.gaitF, null, inst.P3, inst.Q3, inst.P2, inst.Q2);
  for (let b = 0; b < M.spine && b < M.bones.length; b++) {
    for (let j = 0; j < 3; j++) inst.P[b * 3 + j] = inst.P3[b * 3 + j];
    for (let j = 0; j < 4; j++) inst.Q[b * 4 + j] = inst.Q3[b * 4 + j];
  }
  inst.commit();
  // 腿部轉向:Spine 之前的骨骼繞骨盆垂直軸旋轉
  if (Math.abs(u.gaitYaw) > 0.01 && M.spine < M.bones.length) {
    const piv = new V3().setFromMatrixPosition(inst.mats[Math.min(1, M.spine - 1)]);
    _gm.makeTranslation(piv.x, piv.y, piv.z).multiply(new THREE.Matrix4().makeRotationZ(u.gaitYaw)).multiply(new THREE.Matrix4().makeTranslation(-piv.x, -piv.y, -piv.z));
    for (let b = 1; b < M.spine; b++) { inst.mats[b].premultiply(_gm); inst.bones[b].matrix.copy(inst.mats[b]); }
  }
  goldUpdateGun(u);
  // 槍口位置 (p_ 模型附件點,沒有則用右手骨骼往前)
  m.updateMatrixWorld(true);
  const pi = u.pInst;
  if (pi && pi.M.attach.length) u.muzzleW.copy(pi.M.attach[0].org).applyMatrix4(pi.mats[pi.M.attach[0].bone] || pi.mats[0]).applyMatrix4(pi.mesh.matrixWorld);
  else { const rh = M.bones.findIndex(b => /r hand/i.test(b.name)); u.muzzleW.set(0, 0, 0).applyMatrix4(inst.mats[rh >= 0 ? rh : 0]).applyMatrix4(inst.mesh.matrixWorld).addScaledVector(fwd(a.yaw, a.pitch), 0.45); }
  u.flash.visible = a.flashT > 0;
  if (u.flash.visible) { u.flash.material.rotation = Math.random() * TAU; u.flash.position.copy(u.muzzleW); m.worldToLocal(u.flash.position); }
}
