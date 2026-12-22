'use strict';
// ======================================================================
//  原版 CS 1.6 HUD 與準心
//  版面依原版客戶端:左下血量/護甲、下方中間計時、右下金錢與彈藥、左側狀態圖示、右上擊殺訊息、左上雷達
//  有原版素材時使用 sprites/hud.txt + 640hud*.spr;沒有時用向量繪製同風格的數字與圖示
// ======================================================================
const HUDCOL = { normal: [255, 160, 0], low: [250, 0, 0], green: [0, 160, 0], red: [250, 0, 0], ch: [50, 250, 50] };
// 原版準心參數 (iDistance, iDeltaDistance)
const CH_DIST = { p228: [8, 3], he: [8, 3], smoke: [8, 3], fiveseven: [8, 3], usp: [8, 3], glock: [8, 3], awp: [8, 3], flash: [8, 3], deagle: [8, 3], mp5: [6, 2], m3: [8, 6], g3sg1: [6, 4], ak47: [4, 4], tmp: [7, 3], knife: [7, 3], p90: [7, 3], xm1014: [9, 4], mac10: [9, 3], aug: [3, 3], c4: [6, 3], ump45: [6, 3], m249: [6, 3], scout: [5, 3], sg550: [5, 3], sg552: [5, 3] };
const ACC_AIR = 1, ACC_SPEED = 2, ACC_DUCK = 4, ACC_14 = 8, ACC_14B = 16;
function chAccFlags(id, w) {
  switch (id) {
    case 'aug': case 'm249': case 'sg552': case 'ak47': case 'p90': return ACC_AIR | ACC_SPEED;
    case 'p228': case 'fiveseven': case 'deagle': return ACC_AIR | ACC_SPEED | ACC_DUCK;
    case 'glock': return w && w.burst ? ACC_AIR | ACC_SPEED | ACC_DUCK : ACC_AIR | ACC_SPEED | ACC_DUCK | ACC_14;
    case 'mac10': case 'ump45': case 'mp5': case 'tmp': return ACC_AIR;
    case 'm4a1': return w && w.sil ? ACC_AIR | ACC_SPEED | ACC_14 : ACC_AIR | ACC_SPEED;
    case 'usp': return w && w.sil ? ACC_AIR | ACC_SPEED | ACC_DUCK : ACC_AIR | ACC_SPEED | ACC_DUCK | ACC_14B;
  }
  return 0;
}
// 擊殺圖示 / 彈藥圖示 (hud.txt 名稱)
const D_ICON = { glock: 'd_glock18', usp: 'd_usp', p228: 'd_p228', deagle: 'd_deagle', elites: 'd_elite', fiveseven: 'd_fiveseven', m3: 'd_m3', xm1014: 'd_xm1014', mac10: 'd_mac10', tmp: 'd_tmp', mp5: 'd_mp5navy', ump45: 'd_ump45', p90: 'd_p90', ak47: 'd_ak47', sg552: 'd_sg552', m4a1: 'd_m4a1', aug: 'd_aug', scout: 'd_scout', awp: 'd_awp', g3sg1: 'd_g3sg1', sg550: 'd_sg550', m249: 'd_m249', knife: 'd_knife', he: 'd_grenade', bomb: 'd_skull', fall: 'd_skull' };
const AMMO_ICON = { '9mm': 'ammo_9mm', '45acp': 'ammo_45acp', '357sig': 'ammo_357sig', '50ae': 'ammo_50ae', '57mm': 'ammo_57mm', buck: 'ammo_buckshot', '556': 'ammo_556', '762': 'ammo_762', '338': 'ammo_338', '556box': 'ammo_556box' };

// ---------- 原版 sprite ----------
function parseSPR(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf);
  if (dv.getUint32(0, true) !== 0x50534449) return null; // IDSP
  const ver = dv.getInt32(4, true); if (ver !== 2) return null;
  const fmt = dv.getInt32(12, true), nf = dv.getInt32(28, true);
  let o = 40; const pc = dv.getInt16(o, true); o += 2; const pal = u8.subarray(o, o + pc * 3); o += pc * 3;
  if (nf < 1 || dv.getInt32(o, true) !== 0) return null; o += 4;
  const w = dv.getInt32(o + 8, true), h = dv.getInt32(o + 12, true); o += 16;
  const c = makeCanvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const k = u8[o + i]; let r, gg, b, a = 255;
    if (fmt === 2) { r = pal[765]; gg = pal[766]; b = pal[767]; a = k; } else { r = pal[k * 3]; gg = pal[k * 3 + 1]; b = pal[k * 3 + 2]; if (fmt === 3 && k === 255) a = 0; }
    im.data[i * 4] = r; im.data[i * 4 + 1] = gg; im.data[i * 4 + 2] = b; im.data[i * 4 + 3] = a;
  }
  g.putImageData(im, 0, 0);
  return { c, add: fmt === 1 || fmt === 0, fmt };
}
const HSPR = {
  ready: false, defs: {}, files: {}, tint: new Map(),
  load() {
    this.ready = false; this.defs = {}; this.files = {}; this.tint.clear();
    if (!GOLD.ready) return;
    const txt = GOLD.files.get('sprites/hud.txt'); if (!txt) return;
    const parse = s => { for (const line of new TextDecoder('latin1').decode(s).split(/\r?\n/)) { const p = line.trim().split(/\s+/); if (p.length >= 7 && p[1] === '640' && !this.defs[p[0]]) this.defs[p[0]] = { file: p[2].toLowerCase(), x: +p[3], y: +p[4], w: +p[5], h: +p[6] }; } };
    parse(txt);
    for (const [k, b] of GOLD.files) if (/^sprites\/weapon_[a-z0-9]+\.txt$/.test(k)) { const id = k.slice(15, -4); for (const line of new TextDecoder('latin1').decode(b).split(/\r?\n/)) { const p = line.trim().split(/\s+/); if (p.length >= 7 && p[1] === '640') this.defs[id + ':' + p[0]] = { file: p[2].toLowerCase(), x: +p[3], y: +p[4], w: +p[5], h: +p[6] }; } }
    this.ready = !!this.defs.number_0 && !!this.sprite('number_0');
  },
  sprite(name) {
    const d = this.defs[name]; if (!d) return null;
    if (!(d.file in this.files)) { const b = GOLD.files.get('sprites/' + d.file + '.spr'); this.files[d.file] = b ? parseSPR(b) : null; }
    const s = this.files[d.file]; return s ? { s, d } : null;
  },
  // 依顏色上色後的圖 (加色混合)
  img(name, col) {
    const key = name + '|' + col.join(',');
    if (this.tint.has(key)) return this.tint.get(key);
    const sp = this.sprite(name); let out = null;
    if (sp) {
      const { s, d } = sp, c = makeCanvas(d.w, d.h), g = c.getContext('2d');
      g.drawImage(s.c, d.x, d.y, d.w, d.h, 0, 0, d.w, d.h);
      const im = g.getImageData(0, 0, d.w, d.h);
      for (let i = 0; i < im.data.length; i += 4) { im.data[i] = im.data[i] * col[0] / 255; im.data[i + 1] = im.data[i + 1] * col[1] / 255; im.data[i + 2] = im.data[i + 2] * col[2] / 255; }
      g.putImageData(im, 0, 0); out = { c, w: d.w, h: d.h, add: s.add };
    }
    this.tint.set(key, out); return out;
  },
};

// ---------- 向量備用圖形 (沒有原版素材時) ----------
// 原版數字字形 20x24 的近似:粗筆畫七段式,斜角收邊
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
const DIGIT_BITS = {
  0: [' ######## ', '##########', '###    ###', '###    ###', '###    ###', '###    ###', '###    ###', '###    ###', '###    ###', '###    ###', '##########', ' ######## '],
  1: ['   ####   ', '  #####   ', ' ######   ', '   ####   ', '   ####   ', '   ####   ', '   ####   ', '   ####   ', '   ####   ', '   ####   ', '   ####   ', '   ####   '],
  2: [' ######## ', '##########', '       ###', '       ###', '       ###', ' #########', '######### ', '###       ', '###       ', '###       ', '##########', '##########'],
  3: ['######### ', '##########', '       ###', '       ###', '       ###', '  ########', '  ########', '       ###', '       ###', '       ###', '##########', '######### '],
  4: ['###    ###', '###    ###', '###    ###', '###    ###', '###    ###', '##########', '##########', '       ###', '       ###', '       ###', '       ###', '       ###'],
  5: ['##########', '##########', '###       ', '###       ', '###       ', '######### ', ' #########', '       ###', '       ###', '       ###', '##########', '######### '],
  6: [' #########', '##########', '###       ', '###       ', '###       ', '######### ', '##########', '###    ###', '###    ###', '###    ###', '##########', ' ######## '],
  7: ['##########', '##########', '       ###', '       ###', '       ###', '       ###', '       ###', '       ###', '       ###', '       ###', '       ###', '       ###'],
  8: [' ######## ', '##########', '###    ###', '###    ###', '###    ###', ' ######## ', '##########', '###    ###', '###    ###', '###    ###', '##########', ' ######## '],
  9: [' ######## ', '##########', '###    ###', '###    ###', '###    ###', '##########', ' #########', '       ###', '       ###', '       ###', '##########', '######### '],
};
function vDigit(g, x, y, n, col, a) {
  const B = DIGIT_BITS[n]; if (!B) return;
  g.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${a})`;
  for (let r = 0; r < 12; r++) { const row = B[r]; let c0 = -1; for (let c = 0; c <= 10; c++) { const on = row[c] === '#'; if (on && c0 < 0) c0 = c; if (!on && c0 >= 0) { g.fillRect(x + c0 * 2, y + r * 2, (c - c0) * 2, 2); c0 = -1; } } }
}
function vDigitSeg(g, x, y, n, col, a) {
  const t = 5, W = 16, H = 22, hx = x + 2, hy = y + 1, segs = SEG[n] || '';
  g.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${a})`;
  const hz = (x0, y0) => { g.beginPath(); g.moveTo(x0 + 1, y0); g.lineTo(x0 + W - 1, y0); g.lineTo(x0 + W - 1 - t / 2, y0 + t / 2); g.lineTo(x0 + W - 1, y0 + t); g.lineTo(x0 + 1, y0 + t); g.lineTo(x0 + 1 + t / 2, y0 + t / 2); g.closePath(); g.fill(); };
  const vt = (x0, y0, len) => { g.beginPath(); g.moveTo(x0, y0 + 1); g.lineTo(x0 + t, y0 + 1 + t / 2); g.lineTo(x0 + t, y0 + len - 1 - t / 2); g.lineTo(x0, y0 + len - 1); g.closePath(); g.fill(); };
  const vt2 = (x0, y0, len) => { g.beginPath(); g.moveTo(x0 + t, y0 + 1); g.lineTo(x0 + t, y0 + len - 1); g.lineTo(x0, y0 + len - 1 - t / 2); g.lineTo(x0, y0 + 1 + t / 2); g.closePath(); g.fill(); };
  const half = (H - t) / 2;
  if (segs.includes('a')) hz(hx, hy);
  if (segs.includes('g')) hz(hx, hy + half);
  if (segs.includes('d')) hz(hx, hy + H - t);
  const L = half + t / 2 + 1;
  if (segs.includes('f')) vt(hx, hy + t / 2 - 1, L);
  if (segs.includes('e')) vt(hx, hy + half, L);
  if (segs.includes('b')) vt2(hx + W - t, hy + t / 2 - 1, L);
  if (segs.includes('c')) vt2(hx + W - t, hy + half, L);
}
function vIcon(g, name, x, y, col, a) {
  g.fillStyle = g.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${a})`; g.lineWidth = 3;
  const R = (x0, y0, w, h) => g.fillRect(x + x0, y + y0, w, h);
  switch (name) {
    case 'cross': R(8, 1, 8, 22); R(1, 8, 22, 8); break;
    case 'suit_empty': case 'suit_full': case 'suithelmet_full':
      g.beginPath(); g.moveTo(x + 2, y + 3); g.lineTo(x + 22, y + 3); g.lineTo(x + 22, y + 13); g.quadraticCurveTo(x + 22, y + 21, x + 12, y + 24); g.quadraticCurveTo(x + 2, y + 21, x + 2, y + 13); g.closePath();
      if (name === 'suit_empty') { g.lineWidth = 2; g.stroke(); } else g.fill();
      if (name === 'suithelmet_full') { g.fillStyle = '#000'; R(8, 7, 8, 3); }
      break;
    case 'stopwatch': g.lineWidth = 3; g.beginPath(); g.arc(x + 12, y + 14, 9, 0, TAU); g.stroke(); R(9, 0, 6, 3); R(11, 8, 2, 7); R(11, 13, 6, 2); break;
    case 'dollar': g.font = 'bold 24px Arial'; g.textBaseline = 'top'; g.fillText('$', x + 2, y); break;
    case 'buyzone': g.lineWidth = 2; g.strokeRect(x + 3, y + 5, 22, 11); R(0, 2, 6, 2); g.beginPath(); g.arc(x + 8, y + 21, 2.5, 0, TAU); g.arc(x + 21, y + 21, 2.5, 0, TAU); g.fill(); break;
    case 'c4': R(2, 5, 26, 14); g.fillStyle = '#000'; R(6, 8, 10, 4); R(18, 8, 6, 8); break;
    case 'defuser': g.lineWidth = 3; g.beginPath(); g.moveTo(x + 4, y + 20); g.lineTo(x + 20, y + 4); g.stroke(); R(18, 1, 7, 7); break;
    default: if (name.startsWith('ammo')) { R(3, 6, 5, 16); R(10, 6, 5, 16); R(17, 6, 5, 16); g.beginPath(); for (const xx of [3, 10, 17]) { g.moveTo(x + xx, y + 6); g.lineTo(x + xx + 2.5, y + 1); g.lineTo(x + xx + 5, y + 6); } g.fill(); }
  }
}
const ICON_W = { cross: 24, suit_empty: 24, suit_full: 24, suithelmet_full: 24, stopwatch: 24, dollar: 18, buyzone: 28, c4: 30, defuser: 26 };

// ---------- HUD 繪製 ----------
const HUD15 = {
  on: true, cv: null, g: null, S: 1, hpFade: 0, arFade: 0, amFade: 0, lastHp: -1, lastAr: -1, lastAm: '', lastMoney: null, mDelta: 0, mDeltaT: 0, deaths: [],
  chDist: 0, chAlpha: 255, chLastShot: 0, chAcc: 0, radarImg: null,
  init() {
    this.cv = document.createElement('canvas'); this.cv.id = 'hud15'; this.cv.className = 'hud';
    Object.assign(this.cv.style, { left: '0', top: '0', width: '100vw', height: '100vh', zIndex: 5 });
    document.body.insertBefore(this.cv, $('killfeed')); this.g = this.cv.getContext('2d');
  },
  setOn(on) {
    this.on = on;
    for (const id of ['hpBox', 'timerBox', 'moneyBox', 'ammoBox', 'scoreTop', 'radar', 'crosshair', 'wlist', 'killfeed', 'moneyPop']) $(id).style.visibility = on ? 'hidden' : '';
    this.cv.style.display = on ? '' : 'none';
  },
  resize() { const W = innerWidth, H = innerHeight; if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; } this.S = clamp(H / 768, 0.6, 2); },
  // 數字:右對齊在 n 位寬度內 (原版 DHN_3DIGITS 等)
  num(x, y, v, digits, col, a, drawZero = true) {
    const g = this.g, s = String(Math.max(0, Math.floor(v))), S = this.S, DW = 20;
    let cx = x + (digits - s.length) * DW * S;
    if (!drawZero && v === 0) return x + digits * DW * S;
    for (const ch of s) { this.glyph('number_' + ch, cx, y, col, a, () => vDigit(g, 0, 0, +ch, col, 1)); cx += DW * S; }
    return cx;
  },
  glyph(name, x, y, col, a, vec) {
    const g = this.g, S = this.S;
    const im = HSPR.ready && HSPR.img(name, col);
    g.save(); g.globalAlpha = a;
    if (im) { g.globalCompositeOperation = im.add ? 'lighter' : 'source-over'; g.imageSmoothingEnabled = false; g.drawImage(im.c, x, y, im.w * S, im.h * S); g.restore(); return im.w * S; }
    g.globalCompositeOperation = 'lighter'; g.translate(x, y); g.scale(S, S); vec(); g.restore();
    return (ICON_W[name] || 24) * S;
  },
  icon(name, x, y, col, a) { return this.glyph(name, x, y, col, a, () => vIcon(this.g, name, 0, 0, col, 1)); },
  killfeed(k, v, wid, hs) { this.deaths.push({ k, v, wid, hs, t: performance.now() }); if (this.deaths.length > 4) this.deaths.shift(); },
  draw(dt) {
    if (!this.on) return;
    this.resize();
    const g = this.g, W = this.cv.width, H = this.cv.height, S = this.S, p = player;
    g.clearRect(0, 0, W, H);
    if (!inGame() || !p) return;
    const t = game.time, FH = 24 * S, y = H - FH * 1.5, alive = p.alive, MIN = 100 / 255;
    this.drawRadar(); this.drawDeaths();
    if (alive && isZm()) { this.drawVitals(dt); this.drawCrosshair(dt, curW(p)); }
    else if (alive) {
      // ---- 血量 ----
      if (p.hp !== this.lastHp) { this.hpFade = 1; this.lastHp = p.hp; }
      this.hpFade = Math.max(0, this.hpFade - dt * 0.5);
      const hc = p.hp > 25 ? HUDCOL.normal : HUDCOL.low, ha = Math.min(1, MIN + this.hpFade * (1 - MIN) + (p.hp <= 25 ? 0.4 : 0));
      this.icon('cross', 12 * S, y, hc, ha);
      let x = this.num((24 + 10) * S, y, p.hp, 3, hc, ha);
      g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(${hc.join(',')},${ha})`; g.fillRect(x + 10 * S, y, 2 * S, FH); g.restore();
      // ---- 護甲 ----
      if (p.armor !== this.lastAr) { this.arFade = 1; this.lastAr = p.armor; }
      this.arFade = Math.max(0, this.arFade - dt * 0.5);
      const aa = MIN + this.arFade * (1 - MIN); x = W / 5;
      const iw = this.icon('suit_empty', x, y, HUDCOL.normal, aa);
      if (p.armor > 0) { g.save(); const fh = FH * clamp(p.armor / 100, 0, 1); g.beginPath(); g.rect(x, y + FH - fh, iw, fh); g.clip(); this.icon(p.helmet ? 'suithelmet_full' : 'suit_full', x, y, HUDCOL.normal, aa); g.restore(); }
      this.num(x + iw, y, p.armor, 3, HUDCOL.normal, aa);
      // ---- 彈藥 ----
      const w = curW(p);
      if (w && (w.def.mag || w.def.type === 'grenade')) {
        const key = w.def.mag ? w.clip + '/' + w.res : String(p.nades[w.def.id]);
        if (key !== this.lastAm) { this.amFade = 1; this.lastAm = key; }
        this.amFade = Math.max(0, this.amFade - dt * 0.5);
        const am = MIN + this.amFade * (1 - MIN), icn = w.def.mag ? AMMO_ICON[w.def.ammo === '556' && w.def.id === 'm249' ? '556box' : w.def.ammo] || 'ammo_9mm' : 'ammo_' + ({ he: 'hegrenade', flash: 'flashbang', smoke: 'smokegrenade' }[w.def.id]);
        let ax = W - 8 * S - 24 * S;
        const iy = y;
        this.icon(icn, ax, iy, HUDCOL.normal, am);
        if (w.def.mag) {
          ax -= 3 * 20 * S + 4 * S; this.num(ax, y, w.res, 3, HUDCOL.normal, am);
          g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(255,160,0,${am})`; g.fillRect(ax - 12 * S, y, 2 * S, FH); g.restore();
          ax -= 3 * 20 * S + 22 * S; this.num(ax, y, w.clip, 3, w.clip === 0 ? HUDCOL.low : HUDCOL.normal, am);
        } else { ax -= 2 * 20 * S + 4 * S; this.num(ax, y, p.nades[w.def.id], 2, HUDCOL.normal, am); }
      }
      // ---- 狀態圖示 (左側中間) ----
      let sy = H / 2 - 20 * S;
      const carrying = bomb.carrier === p;
      if (canBuyNow(p)) { this.icon('buyzone', 5 * S, sy, [0, 160, 0], 1); sy += 30 * S; }
      if (carrying) { const site = inSite(p); this.icon('c4', 5 * S, sy, site && t % 0.5 < 0.25 ? HUDCOL.red : [0, 160, 0], 1); sy += 30 * S; }
      if (p.hasKit) { this.icon('defuser', 5 * S, sy, [0, 160, 0], 1); sy += 30 * S; }
      this.drawCrosshair(dt, w);
    }
    // ---- 計時 (下方中間) ----
    const planted = bomb.state === 'planted', rem = game.state === 'freeze' ? ROUND_TIME : Math.max(0, game.roundEnd - t);
    if (!planted && !(game.mode === 'zm' && !ZM.finEnd)) {
      const rs = Math.ceil(game.state === 'end' || game.state === 'over' ? 0 : rem), mm = Math.floor(rs / 60), ss = rs % 60;
      const tc = rem < 15 && game.state === 'live' ? HUDCOL.low : HUDCOL.normal, ta = tc === HUDCOL.low ? (t % 1 < 0.5 ? 1 : 0.5) : MIN + 0.15;
      let x = W / 2 - (24 + 20 * 3 + 10) * S / 2;
      x += this.icon('stopwatch', x, y, tc, ta) + 4 * S;
      x = this.num(x, y, mm, 1, tc, ta);
      g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(${tc.join(',')},${ta})`; g.fillRect(x + 3 * S, y + 6 * S, 3 * S, 3 * S); g.fillRect(x + 3 * S, y + 15 * S, 3 * S, 3 * S); g.restore();
      x += 10 * S; this.num(x, y, ss < 10 ? 0 : Math.floor(ss / 10), 1, tc, ta); this.num(x + 20 * S, y, ss % 10, 1, tc, ta);
    }
    // ---- 金錢 (右下,彈藥上方) ----
    if (game.mode === 'zm') { this.drawBuckets(); return; }          // 屍潮求生沒有金錢
    if (this.lastMoney !== null && p.money !== this.lastMoney) { this.mDelta = p.money - this.lastMoney; this.mDeltaT = 1.5; }
    this.lastMoney = p.money; this.mDeltaT = Math.max(0, this.mDeltaT - dt);
    const my = H - FH * 3, mcol = this.mDeltaT > 0 ? (this.mDelta > 0 ? [0, 220, 0] : HUDCOL.red) : HUDCOL.normal, ma = this.mDeltaT > 0 ? 1 : MIN + 0.15;
    const mx = W - 8 * S - 5 * 20 * S;
    this.icon('dollar', mx - 18 * S, my, mcol, ma);
    this.num(mx, my, p.money, 5, mcol, ma);
    if (this.mDeltaT > 0) {
      const dy = my - FH * 1.2, dc = this.mDelta > 0 ? [0, 220, 0] : HUDCOL.red, da = Math.min(1, this.mDeltaT);
      g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(${dc.join(',')},${da})`; g.fillRect(mx - 16 * S, dy + 10 * S, 12 * S, 4 * S); if (this.mDelta > 0) g.fillRect(mx - 12 * S, dy + 6 * S, 4 * S, 12 * S); g.restore();
      this.num(mx, dy, Math.abs(this.mDelta), 5, dc, da);
    }
    this.drawBuckets();
  },
  // 原版動態準心 (CHudAmmo::DrawCrosshair)
  drawCrosshair(dt, w) {
    const p = player, d = w && w.def; if (!d) return;
    if ((d.type === 'sniper' && (d.zoom === 'scope' || !d.era)) || (p.zoom > 0 && d.zoom === 'scope') || d.type === 'c4') return;
    const id = d.id, [base, delta] = CH_DIST[id] || [4, 3], flags = chAccFlags(id, w);
    let dist = base;
    if (flags) {
      if (p.onGround || !(flags & ACC_AIR)) {
        if (p.crouch && (flags & ACC_DUCK)) dist *= 0.5;
        else { const lim = ['aug', 'm249', 'm4a1', 'sg552', 'ak47'].includes(id) ? 140 : id === 'p90' ? 170 : 0; if (Math.hypot(p.vel.x, p.vel.z) / 0.0254 > lim && (flags & ACC_SPEED)) dist *= 1.5; }
      } else dist *= 2;
      if (flags & ACC_14) dist *= 1.4;
      if (flags & ACC_14B) dist *= 1.4;
    }
    // 原版以每畫格執行 (約 100 fps),這裡用固定 100 Hz 步進
    const shots = game.shotsFired || 0;
    if (shots > this.chLastShot) { this.chDist = Math.min(15, this.chDist + delta * (shots - this.chLastShot)); this.chAlpha = Math.max(120, this.chAlpha - 40); }
    this.chLastShot = shots;
    this.chAcc += dt; while (this.chAcc > 0.01) { this.chAcc -= 0.01; this.chDist -= this.chDist * 0.013 + 0.1; this.chAlpha = Math.min(255, this.chAlpha + 2); }
    if (dist > this.chDist) this.chDist = dist;
    const W = this.cv.width, H = this.cv.height, baseW = W <= 640 ? 1024 : W <= 1024 ? 800 : 640, k = W / baseW;
    const bar = Math.floor(((this.chDist - dist) * 0.5 + 5) * k * 0.75), gap = this.chDist * k * 0.85;
    const g = this.g, x0 = Math.floor(W / 2), y0 = Math.floor(H / 2), c = HUDCOL.ch, lw = Math.max(1, Math.round(k * 0.5));
    g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(${c.join(',')},${this.chAlpha / 255})`;
    g.fillRect(Math.round(x0 - gap - bar + 1), y0, bar, lw); g.fillRect(Math.round(x0 + gap), y0, bar, lw);
    g.fillRect(x0, Math.round(y0 - gap - bar + 1), lw, bar); g.fillRect(x0, Math.round(y0 + gap), lw, bar);
    g.restore();
  },
  // 原版雷達:半透明圓盤,不顯示地圖,只有隊友/炸彈/人質的點
  drawRadar() {
    const g = this.g, S = this.S, R = 64 * S, cx = R + 6 * S, cy = R + 6 * S, p = player;
    const v = p.alive ? p : (specTarget || p), yaw = v.yaw;
    const sp = HSPR.ready && (HSPR.sprite('radar') || null);
    g.save();
    const rimg = GOLD.ready && this.radarSprite();
    if (rimg) { g.globalAlpha = 0.8; g.drawImage(rimg, cx - R, cy - R, R * 2, R * 2); }
    else {
      g.fillStyle = 'rgba(30,40,30,.45)'; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(160,190,160,.35)'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke(); g.beginPath(); g.arc(cx, cy, R * 0.5, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
    }
    void sp;
    const scale = R / 40; // 半徑約 40 公尺
    const put = (wx, wz, wy, col, sq) => {
      const dx = wx - v.pos.x, dz = wz - v.pos.z, c = Math.cos(yaw), s = Math.sin(yaw);
      let rx = (dx * c - dz * s) * scale, ry = (dx * s + dz * c) * scale; const L = Math.hypot(rx, ry);
      if (L > R - 3 * S) { rx *= (R - 3 * S) / L; ry *= (R - 3 * S) / L; }
      const px = cx + rx, py = cy + ry, z = 2 * S, dy = wy - v.pos.y;
      g.fillStyle = col;
      if (dy > 1.5) { g.fillRect(px - z, py - z, z * 2, S); g.fillRect(px - S / 2, py - z, S, z * 2); }
      else if (dy < -1.5) { g.fillRect(px - z, py + z - S, z * 2, S); g.fillRect(px - S / 2, py - z, S, z * 2); }
      else if (sq) g.fillRect(px - z, py - z, z * 2, z * 2);
      else { g.beginPath(); g.arc(px, py, z, 0, TAU); g.fill(); }
    };
    for (const a of actors) {
      if (!a.alive || a === v) continue;
      if (a.isHostage) { if (game.mode === 'cs' && !a.rescued) put(a.pos.x, a.pos.z, a.pos.y, 'rgba(110,160,255,.95)'); continue; }
      if (game.mode === 'br' ? a.squad !== player.squad : a.team !== player.team) continue;
      put(a.pos.x, a.pos.z, a.pos.y, bomb.carrier === a && player.team === 'T' ? 'rgba(255,60,40,.95)' : 'rgba(255,255,255,.9)');
    }
    if (player.team === 'T' && (bomb.state === 'planted' || bomb.state === 'dropped')) { const bp = bomb.state === 'planted' ? bomb.pos : bomb.item ? bomb.item.pos : null; if (bp && (bomb.state !== 'planted' || game.time % 0.6 < 0.35)) put(bp.x, bp.z, bp.y, 'rgba(255,40,30,.95)', true); }
    g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(cx - S, cy - 3 * S, 2 * S, 6 * S); g.fillRect(cx - 3 * S, cy - S, 6 * S, 2 * S);
    g.restore();
  },
  radarSprite() {
    if (this._rs !== undefined) return this._rs;
    const b = GOLD.files.get('sprites/radar640.spr') || GOLD.files.get('sprites/radaropaque640.spr'), s = b && parseSPR(b);
    return (this._rs = s ? s.c : null);
  },
  // 擊殺訊息:兇手 [武器圖示] [爆頭] 死者
  drawDeaths() {
    const g = this.g, S = this.S, now = performance.now(), W = this.cv.width;
    this.deaths = this.deaths.filter(d => now - d.t < 6000);
    let y = 32 * S;
    g.save(); g.font = `bold ${Math.round(13 * S)}px Verdana, Arial`; g.textBaseline = 'middle';
    const tc = a => a.team === 'CT' ? 'rgb(153,204,255)' : a.team === 'T' ? 'rgb(255,63,63)' : 'rgb(230,230,230)';
    for (const d of this.deaths) {
      const vn = d.v.name, kn = d.k && d.k !== d.v ? d.k.name : '', ic = HSPR.ready && HSPR.img(D_ICON[d.wid] || 'd_skull', [255, 80, 0]), hs = d.hs && HSPR.ready && HSPR.img('d_headshot', [255, 80, 0]);
      const iw = ic ? ic.w * S : g.measureText(' ' + (WEAPONS[d.wid] ? WEAPONS[d.wid].name : d.wid === 'he' ? 'HE' : 'X') + ' ').width, hw = d.hs ? (hs ? hs.w * S : g.measureText('HS ').width) : 0;
      let x = W - 8 * S - g.measureText(vn).width;
      g.fillStyle = tc(d.v); g.fillText(vn, x, y + 8 * S);
      if (hw) { x -= hw + 2 * S; if (hs) { g.globalCompositeOperation = 'lighter'; g.drawImage(hs.c, x, y, hs.w * S, hs.h * S); g.globalCompositeOperation = 'source-over'; } else { g.fillStyle = 'rgb(255,80,0)'; g.fillText('HS', x, y + 8 * S); } }
      x -= iw + 4 * S;
      if (ic) { g.globalCompositeOperation = 'lighter'; g.drawImage(ic.c, x, y, ic.w * S, ic.h * S); g.globalCompositeOperation = 'source-over'; }
      else { g.fillStyle = 'rgb(255,80,0)'; g.fillText(' ' + (WEAPONS[d.wid] ? WEAPONS[d.wid].name : d.wid === 'he' ? 'HE' : 'X') + ' ', x, y + 8 * S); }
      if (kn) { x -= g.measureText(kn).width + 4 * S; g.fillStyle = tc(d.k); g.fillText(kn, x, y + 8 * S); }
      y += 20 * S;
    }
    g.restore();
  },
  // 屍潮求生:細字血量、殘彈與命中回饋
  drawVitals(dt) {
    const g = this.g, W = this.cv.width, H = this.cv.height, u = Math.max(W / 1280, H / 1100, .5), p = player, w = curW(p), t = game.time;
    const F = '"DIN Alternate","Helvetica Neue","Segoe UI",Arial,sans-serif', bx = 30 * u, by = H - 34 * u, hp = Math.max(0, p.hp), low = hp <= 30;
    this.hpEase = this.hpEase == null ? hp : this.hpEase + (hp - this.hpEase) * Math.min(1, dt * 3);
    g.save(); g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 8 * u; g.textBaseline = 'alphabetic';
    const beat = low ? .72 + .28 * Math.sin(t * 7) : 1;
    g.fillStyle = low ? `rgba(255,72,52,${beat})` : '#f1ece6'; g.font = `700 ${46 * u}px ${F}`; g.textAlign = 'left'; g.fillText(hp, bx, by - 12 * u);
    const nw = g.measureText(String(hp)).width; g.font = `600 ${13 * u}px "PingFang TC","Noto Sans TC",sans-serif`; g.fillStyle = 'rgba(214,205,195,.8)'; g.fillText(p.downed ? '倒地' : low ? '重傷' : '生命', bx + nw + 9 * u, by - 14 * u);
    g.shadowBlur = 0; const bw = 210 * u, bh = 4 * u, m = p.downed ? 300 : 100;
    g.fillStyle = 'rgba(255,255,255,.17)'; g.fillRect(bx, by, bw, bh); g.fillStyle = '#7d1c12'; g.fillRect(bx, by, bw * clamp(this.hpEase / m, 0, 1), bh); g.fillStyle = low ? '#ff4834' : '#e9e2d8'; g.fillRect(bx, by, bw * clamp(hp / m, 0, 1), bh);
    if (w && (w.def.mag || w.def.type === 'grenade' || w.def.type === 'knife')) {
      const rx = W - 30 * u; g.shadowBlur = 8 * u; g.textAlign = 'right';
      if (w.def.mag) {
        const dry = w.clip <= Math.ceil(w.def.mag * .2);
        g.font = `500 ${22 * u}px ${F}`; g.fillStyle = 'rgba(214,205,195,.8)'; const rs = '/ ' + w.res; g.fillText(rs, rx, by - 12 * u); const rw = g.measureText(rs).width;
        g.font = `700 ${46 * u}px ${F}`; g.fillStyle = dry ? '#ff5a40' : '#f1ece6'; g.fillText(w.clip, rx - rw - 10 * u, by - 12 * u); g.shadowBlur = 0;
        const n = Math.min(40, w.def.mag), gw = 210 * u / n;
        for (let i = 0; i < n; i++) { g.fillStyle = i / n < w.clip / w.def.mag ? (dry ? '#ff5a40' : '#e9e2d8') : 'rgba(255,255,255,.17)'; g.fillRect(rx - 210 * u + i * gw, by, Math.max(1, gw - 1.5 * u), bh); }
      } else if (w.def.type === 'grenade') { g.font = `700 ${46 * u}px ${F}`; g.fillStyle = '#f1ece6'; g.fillText('×' + (p.nades[w.def.id] | 0), rx, by - 12 * u); }
      g.shadowBlur = 6 * u; g.font = `600 ${13 * u}px "PingFang TC","Noto Sans TC",sans-serif`; g.fillStyle = 'rgba(214,205,195,.8)'; g.fillText(w.def.name, rx, by - (w.def.type === 'knife' ? 10 : 58) * u);
    }
    // 命中:白色斜線;擊殺:紅色並向外彈開
    const h = this.hitFx; if (h && (h.t += dt) < h.d) {
      const k = h.t / h.d, a = 1 - k * k, r0 = (h.kill ? 8 + 10 * k : 7) * u, r1 = r0 + (h.kill ? 13 : 8) * u;
      g.shadowBlur = 0; g.globalAlpha = a; g.strokeStyle = h.kill ? '#ff3a26' : '#fff'; g.lineWidth = (h.kill ? 3 : 2) * u; g.beginPath();
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) { g.moveTo(W / 2 + sx * r0, H / 2 + sy * r0); g.lineTo(W / 2 + sx * r1, H / 2 + sy * r1); }
      g.stroke();
    }
    g.restore();
  },
  hit(kill) { const h = this.hitFx; if (h && h.kill && !kill && h.t < h.d) return; this.hitFx = { t: 0, d: kill ? .34 : .16, kill }; },
  // 武器欄位 (切換武器時顯示)
  drawBuckets() {
    const p = player; if (!p.alive || game.time > HUD.wlT) return;
    const g = this.g, S = this.S, x0 = 150 * S, y0 = 10 * S, BW = 20 * S, col = HUDCOL.normal;
    g.save(); g.font = `bold ${Math.round(11 * S)}px Verdana, Arial`; g.textBaseline = 'top';
    let x = x0;
    for (let s = 0; s < 5; s++) {
      const has = s === 3 ? NADES.some(k => p.nades[k]) : !!p.weapons[s];
      g.fillStyle = `rgba(${col.join(',')},${p.slot === s ? 0.9 : has ? 0.45 : 0.2})`; g.fillRect(x, y0, BW, BW);
      g.fillStyle = '#000'; g.fillText(String(s + 1), x + 6 * S, y0 + 4 * S);
      if (p.slot === s) {
        let yy = y0 + BW + 4 * S;
        const list = s === 3 ? NADES.filter(k => p.nades[k]) : [p.weapons[s] && p.weapons[s].def.id].filter(Boolean);
        for (const id of list) {
          const im = HSPR.ready && (HSPR.img(goldName(id) + ':weapon_s', col) || HSPR.img(goldName(id) + ':weapon', col));
          if (im) { g.globalCompositeOperation = 'lighter'; g.drawImage(im.c, x, yy, im.w * S, im.h * S); g.globalCompositeOperation = 'source-over'; yy += im.h * S + 4 * S; }
          else { g.strokeStyle = `rgba(${col.join(',')},.9)`; g.strokeRect(x, yy, 170 * S, 45 * S); g.fillStyle = `rgba(${col.join(',')},.9)`; g.fillText(WEAPONS[id].name + (s === 3 && p.nades[id] > 1 ? ' x' + p.nades[id] : ''), x + 8 * S, yy + 16 * S); yy += 49 * S; }
        }
      }
      x += BW + 4 * S;
    }
    g.restore();
  },
};
