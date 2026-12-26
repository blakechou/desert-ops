'use strict';
// ======================================================================
//  核心:常數、工具、CS 1.5 武器資料、購買選單、渲染器與燈光
// ======================================================================
if (!window.THREE) {
  document.getElementById('err').style.display = 'block';
  document.getElementById('loadMsg').textContent = '';
  throw new Error('Three.js 載入失敗');
}

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const G = 20, JUMP_V = 6.86, STEP = 0.45, PR = 0.38;
const STAND_H = 1.8, CROUCH_H = 1.2, STAND_EYE = 1.64, CROUCH_EYE = 1.06;
const MAP = { minX: -71, maxX: 71, minZ: -79, maxZ: 79 };
const ROUND_TIME = 135, FREEZE_TIME = 5, BUY_TIME = 45, MAX_MONEY = 16000;
const C4_TIME = 35, PLANT_TIME = 3.2, DEFUSE_TIME = 10, DEFUSE_KIT_TIME = 5;
const TEAM_NAME = { CT: '反恐小組', T: '恐怖分子' };

const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
function fwd(yaw, pitch, out = new V3()) { const cp = Math.cos(pitch); return out.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp); }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// 手機 / 平板:Safari 的網頁記憶體上限很低,圖片、音效都改用小一號的 (判斷方式與 touch.js 相同)
const LITE = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 1 && !matchMedia('(pointer: fine)').matches) || /[?&]touch=1/.test(location.search);
// 當機紀錄:每到一個階段就記下來,正常離開會清掉;下次開啟時還在 = 上次當掉 → 改用最省的設定
const GUARD = {
  bad: 0, last: '',
  read() { try { const o = JSON.parse(localStorage.getItem('doRun') || 'null'); this.bad = +(localStorage.getItem('doBad') || 0); if (o && Date.now() - o.t < 6e5) { this.last = o.s; this.bad = Math.min(3, this.bad + 1); localStorage.setItem('doBad', this.bad); } localStorage.removeItem('doRun'); } catch (e) { /* 忽略 */ } },
  mark(s) { this.cur = s; try { localStorage.setItem('doRun', JSON.stringify({ s, t: Date.now() })); } catch (e) { /* 忽略 */ } },
  end() { try { localStorage.removeItem('doRun'); } catch (e) { /* 忽略 */ } },
  ok() { this.bad = 0; try { localStorage.removeItem('doBad'); } catch (e) { /* 忽略 */ } }
};
if (LITE) { GUARD.read(); addEventListener('pagehide', () => GUARD.end()); document.addEventListener('visibilitychange', () => { if (document.hidden) GUARD.end(); else if (GUARD.cur) GUARD.mark(GUARD.cur); }); GUARD.mark('載入'); }
const SAFE = LITE && GUARD.bad > 0;
function liteImg(im, max) {   // 手機:大圖縮小後放掉原圖
  if (!LITE || !im.width || im.width <= max) return im;
  const c = document.createElement('canvas'); c.width = max; c.height = Math.max(1, Math.round(im.height * max / im.width)); const g = c.getContext('2d'); if (!g) return im;
  g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); im.onload = im.onerror = null; im.src = ''; return c;
}
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
// 可重現的亂數 (地圖裝飾每次載入都一樣)
let _seed = 1337;
const srand = () => { _seed = (_seed * 16807) % 2147483647; return (_seed - 1) / 2147483646; };
const srange = (a, b) => a + srand() * (b - a);

// ======================================================================
//  彈藥種類 (CS 1.5:每次購買一盒的價格與數量)
// ======================================================================
const AMMO = {
  '9mm': { price: 20, pack: 30 }, '45acp': { price: 25, pack: 12 }, '357sig': { price: 50, pack: 13 }, '50ae': { price: 40, pack: 7 },
  '57mm': { price: 50, pack: 50 }, 'buck': { price: 65, pack: 8 }, '556': { price: 60, pack: 30 }, '762': { price: 80, pack: 30 }, '338': { price: 125, pack: 10 },
  '792': { price: 80, pack: 30 }, '3006': { price: 80, pack: 30 }, '303': { price: 80, pack: 30 }, '455': { price: 40, pack: 12 },
};
// ======================================================================
//  武器資料 (速度單位 m/s;擴散單位為弧度)
//  spread 站立基礎擴散、move 移動懲罰、air 空中懲罰、spray 連射累積、recover 累積恢復速度
// ======================================================================
const W = o => Object.assign({ wallPen: 1, auto: false, spray: 0.004, recover: 7, recoil: 0.012, maxPunch: 0.12, air: 0.2, move: 0.06, crouch: 0.75, rm: 0.9, pen: 0.6, speed: 6.35, accCap: 12, kill: 300 }, o);
const WEAPONS = {
  katana: { id: 'katana', name: '武士刀', slot: 2, type: 'knife', melee: 1, price: 0, dmg: 90, dmg2: 240, rate: 0.6, rate2: 1.0, range: 3.3, arc: 1.4, cone: 0.62, cleave: 5, cleave2: 2, speed: 6.3, kill: 300 },
  axe: { id: 'axe', name: '消防斧', slot: 2, type: 'knife', melee: 1, price: 0, dmg: 110, dmg2: 300, rate: 0.8, rate2: 1.15, range: 2.6, arc: 1.15, cone: 0.5, cleave: 3, cleave2: 1, speed: 6.0, kill: 300 },
  knife: { id: 'knife', name: 'Knife', slot: 2, type: 'knife', price: 0, dmg: 34, dmg2: 65, rate: 0.42, rate2: 1.0, range: 1.9, speed: 6.5, kill: 300 },
  // ---- 手槍 ----
  glock: W({ id: 'glock', name: 'Glock 18', slot: 1, type: 'pistol', price: 400, dmg: 25, rate: 0.15, mag: 20, res: 120, reload: 2.2, spread: 0.009, move: 0.035, air: 0.15, spray: 0.004, recoil: 0.010, maxPunch: 0.06, pen: 0.525, rm: 0.75, ammo: '9mm', snd: 'glock', burst: true }),
  usp: W({ id: 'usp', name: 'USP .45 Tactical', slot: 1, type: 'pistol', price: 500, dmg: 34, rate: 0.15, mag: 12, res: 100, reload: 2.7, spread: 0.008, move: 0.035, air: 0.15, spray: 0.005, recoil: 0.014, maxPunch: 0.06, pen: 0.5, rm: 0.79, ammo: '45acp', snd: 'usp', silencer: 'usps' }),
  p228: W({ id: 'p228', name: 'P228', slot: 1, type: 'pistol', price: 600, dmg: 40, rate: 0.15, mag: 13, res: 52, reload: 2.7, spread: 0.008, move: 0.035, air: 0.15, spray: 0.006, recoil: 0.016, maxPunch: 0.07, pen: 0.62, rm: 0.8, ammo: '357sig', snd: 'p228' }),
  deagle: W({ id: 'deagle', name: 'Desert Eagle', slot: 1, type: 'pistol', price: 650, dmg: 54, rate: 0.225, mag: 7, res: 35, reload: 2.2, spread: 0.007, move: 0.06, air: 0.2, spray: 0.012, recoil: 0.04, maxPunch: 0.1, pen: 0.75, rm: 0.81, ammo: '50ae', snd: 'deagle' , wallPen: 2}),
  elites: W({ id: 'elites', name: 'Dual Berettas', slot: 1, type: 'pistol', team: 'T', price: 800, dmg: 45, rate: 0.12, mag: 30, res: 120, reload: 4.5, spread: 0.011, move: 0.04, air: 0.15, spray: 0.005, recoil: 0.012, maxPunch: 0.07, pen: 0.525, rm: 0.75, ammo: '9mm', snd: 'elites', dual: true }),
  fiveseven: W({ id: 'fiveseven', name: 'Five-Seven', slot: 1, type: 'pistol', team: 'CT', price: 750, dmg: 25, rate: 0.15, mag: 20, res: 100, reload: 2.7, spread: 0.008, move: 0.035, air: 0.15, spray: 0.004, recoil: 0.01, maxPunch: 0.06, pen: 0.75, rm: 0.885, ammo: '57mm', snd: 'fiveseven' }),
  // ---- 霰彈槍 (pellets 顆彈丸,逐發裝填) ----
  m3: W({ id: 'm3', name: 'M3 Super 90', slot: 0, type: 'shotgun', price: 1700, dmg: 26, pellets: 9, rate: 0.88, mag: 8, res: 32, reload: 0.5, shell: true, speed: 5.84, spread: 0.0675, move: 0.02, air: 0.1, spray: 0, recoil: 0.06, maxPunch: 0.12, pen: 0.5, rm: 0.62, ammo: 'buck', snd: 'm3', pump: true }),
  xm1014: W({ id: 'xm1014', name: 'XM1014', slot: 0, type: 'shotgun', price: 3000, dmg: 22, pellets: 6, rate: 0.25, mag: 7, res: 32, reload: 0.35, shell: true, speed: 6.1, spread: 0.0725, move: 0.02, air: 0.1, spray: 0, recoil: 0.04, maxPunch: 0.12, pen: 0.5, rm: 0.62, ammo: 'buck', snd: 'xm' , speed: 6.1}),
  // ---- 衝鋒槍 ----
  mac10: W({ id: 'mac10', name: 'MAC-10', slot: 0, type: 'smg', team: 'T', price: 1400, auto: true, dmg: 29, rate: 0.07, mag: 30, res: 100, reload: 3.1, spread: 0.014, move: 0.03, air: 0.15, spray: 0.004, recoil: 0.009, maxPunch: 0.09, pen: 0.47, rm: 0.82, ammo: '45acp', snd: 'mac10' }),
  tmp: W({ id: 'tmp', name: 'TMP', slot: 0, type: 'smg', team: 'CT', price: 1250, auto: true, dmg: 26, rate: 0.07, mag: 30, res: 120, reload: 2.1, spread: 0.012, move: 0.03, air: 0.15, spray: 0.0035, recoil: 0.007, maxPunch: 0.08, pen: 0.5, rm: 0.84, ammo: '9mm', snd: 'tmp', silent: true }),
  mp5: W({ id: 'mp5', name: 'MP5 Navy', slot: 0, type: 'smg', price: 1500, auto: true, dmg: 26, rate: 0.075, mag: 30, res: 120, reload: 2.6, spread: 0.011, move: 0.03, air: 0.15, spray: 0.003, recoil: 0.007, maxPunch: 0.08, pen: 0.5, rm: 0.84, ammo: '9mm', snd: 'smg' }),
  ump45: W({ id: 'ump45', name: 'UMP45', slot: 0, type: 'smg', price: 1700, auto: true, dmg: 30, rate: 0.1, mag: 25, res: 100, reload: 3.5, spread: 0.011, move: 0.03, air: 0.15, spray: 0.0035, recoil: 0.009, maxPunch: 0.09, pen: 0.5, rm: 0.82, ammo: '45acp', snd: 'ump' }),
  p90: W({ id: 'p90', name: 'P90', slot: 0, type: 'smg', price: 2350, auto: true, dmg: 26, rate: 0.066, mag: 50, res: 100, reload: 3.4, speed: 6.22, spread: 0.012, move: 0.03, air: 0.15, spray: 0.0032, recoil: 0.007, maxPunch: 0.08, pen: 0.75, rm: 0.885, ammo: '57mm', snd: 'p90' }),
  // ---- 步槍 ----
  ak47: W({ id: 'ak47', name: 'AK-47', slot: 0, type: 'rifle', team: 'T', price: 2500, auto: true, dmg: 36, rate: 0.0955, mag: 30, res: 90, reload: 2.45, speed: 5.61, spread: 0.004, move: 0.09, air: 0.25, spray: 0.005, recoil: 0.016, maxPunch: 0.2, pen: 0.775, rm: 0.98, ammo: '762', snd: 'ak' , wallPen: 2}),
  sg552: W({ id: 'sg552', name: 'SG552 Commando', slot: 0, type: 'rifle', team: 'T', price: 3500, auto: true, dmg: 33, rate: 0.0825, mag: 30, res: 90, reload: 3.0, speed: 5.97, spread: 0.0038, move: 0.08, air: 0.25, spray: 0.0045, recoil: 0.014, maxPunch: 0.17, pen: 0.7, rm: 0.955, ammo: '556', snd: 'sg552', zoom: 'aug' , wallPen: 2}),
  m4a1: W({ id: 'm4a1', name: 'M4A1 Carbine', slot: 0, type: 'rifle', team: 'CT', price: 3100, auto: true, dmg: 33, rate: 0.09, mag: 30, res: 90, reload: 3.05, speed: 5.84, spread: 0.004, move: 0.08, air: 0.25, spray: 0.004, recoil: 0.012, maxPunch: 0.16, pen: 0.7, rm: 0.97, ammo: '556', snd: 'm4', silencer: 'm4s' , speed: 5.84}),
  aug: W({ id: 'aug', name: 'Steyr AUG', slot: 0, type: 'rifle', team: 'CT', price: 3500, auto: true, dmg: 32, rate: 0.0825, mag: 30, res: 90, reload: 3.3, speed: 6.1, spread: 0.0038, move: 0.08, air: 0.25, spray: 0.0042, recoil: 0.013, maxPunch: 0.16, pen: 0.7, rm: 0.96, ammo: '556', snd: 'aug', zoom: 'aug' , wallPen: 2}),
  scout: W({ id: 'scout', name: 'Scout', slot: 0, type: 'sniper', price: 2750, dmg: 75, rate: 1.25, mag: 10, res: 90, reload: 2.0, speed: 6.6, spread: 0.001, move: 0.12, air: 0.03, spray: 0, recoil: 0.05, maxPunch: 0.08, pen: 0.85, rm: 0.98, ammo: '762', snd: 'scout', zoom: 'scope', unscoped: 0.05, bolt: true , wallPen: 3}),
  awp: W({ id: 'awp', name: 'AWP', slot: 0, type: 'sniper', price: 4750, dmg: 115, rate: 1.45, mag: 10, res: 30, reload: 3.6, speed: 5.33, spread: 0.0008, move: 0.2, air: 0.4, spray: 0, recoil: 0.06, maxPunch: 0.1, pen: 0.975, rm: 0.99, ammo: '338', snd: 'awp', zoom: 'scope', unscoped: 0.07, bolt: true , wallPen: 3}),
  g3sg1: W({ id: 'g3sg1', name: 'G3/SG-1', slot: 0, type: 'sniper', team: 'T', price: 5000, dmg: 80, rate: 0.25, mag: 20, res: 90, reload: 3.5, speed: 5.33, spread: 0.0015, move: 0.15, air: 0.35, spray: 0.012, recover: 4, recoil: 0.03, maxPunch: 0.1, pen: 0.825, rm: 0.98, ammo: '762', snd: 'g3', zoom: 'scope', unscoped: 0.06 , wallPen: 3}),
  sg550: W({ id: 'sg550', name: 'SG550', slot: 0, type: 'sniper', team: 'CT', price: 4200, dmg: 70, rate: 0.25, mag: 30, res: 90, reload: 3.35, speed: 5.33, spread: 0.0015, move: 0.15, air: 0.35, spray: 0.011, recover: 4, recoil: 0.028, maxPunch: 0.1, pen: 0.725, rm: 0.98, ammo: '556', snd: 'sg550', zoom: 'scope', unscoped: 0.06 , wallPen: 2}),
  // ---- 機槍 ----
  m249: W({ id: 'm249', name: 'M249 Para', slot: 0, type: 'mg', price: 5750, auto: true, dmg: 35, rate: 0.1, mag: 100, res: 200, reload: 4.7, speed: 5.59, spread: 0.008, move: 0.1, air: 0.3, spray: 0.006, accCap: 16, recoil: 0.016, maxPunch: 0.2, pen: 0.8, rm: 0.97, ammo: '556', snd: 'm249' , wallPen: 2}),
  // ---- 投擲物與 C4 ----
  he: { id: 'he', name: 'HE Grenade', slot: 3, type: 'grenade', price: 300, max: 1, rate: 1.0, speed: 6.4 },
  flash: { id: 'flash', name: 'Flashbang', slot: 3, type: 'grenade', price: 200, max: 2, rate: 1.0, speed: 6.4 },
  smoke: { id: 'smoke', name: 'Smoke Grenade', slot: 3, type: 'grenade', price: 300, max: 1, rate: 1.0, speed: 6.4 },
  c4: { id: 'c4', name: 'C4 Explosive', slot: 4, type: 'c4', price: 0, speed: 6.35 },
  rpg: W({ id: 'rpg', name: 'RPG 火箭筒', slot: 4, type: 'rpg', price: 0, dmg: 0, rate: 1.1, mag: 1, res: 4, reload: 2.8, speed: 5.4, spread: 0.002, move: 0.03, air: 0.1, spray: 0, recoil: 0, ammo: 'rocket' }),
  // ---- 二戰 1944 (諾曼第地圖專用;vel = 槍口初速 m/s,用來算子彈下墜) ----
  garand: W({ id: 'garand', name: 'M1 加蘭德', slot: 0, type: 'rifle', era: 'ww2', price: 0, dmg: 58, rate: 0.17, mag: 8, res: 64, reload: 2.4, speed: 5.6, spread: 0.0016, move: 0.08, air: 0.25, spray: 0.004, recoil: 0.03, maxPunch: 0.12, pen: 0.85, rm: 0.985, ammo: '3006', snd: 'g3', wallPen: 3, vel: 850, range: 600 }),
  k98: W({ id: 'k98', name: 'Kar98k 毛瑟', slot: 0, type: 'sniper', era: 'ww2', price: 0, dmg: 88, rate: 1.15, mag: 5, res: 60, reload: 2.6, speed: 5.6, spread: 0.0011, move: 0.1, air: 0.3, spray: 0, recoil: 0.05, maxPunch: 0.1, pen: 0.88, rm: 0.99, ammo: '792', snd: 'scout', bolt: true, wallPen: 3, vel: 760, range: 700 }),
  k98s: W({ id: 'k98s', name: 'Kar98k 狙擊型', slot: 0, type: 'sniper', era: 'ww2', price: 0, dmg: 96, rate: 1.3, mag: 5, res: 40, reload: 2.8, speed: 5.4, spread: 0.0007, move: 0.15, air: 0.35, spray: 0, recoil: 0.055, maxPunch: 0.1, pen: 0.9, rm: 0.99, ammo: '792', snd: 'scout', zoom: 'scope', unscoped: 0.05, bolt: true, wallPen: 3, vel: 760, range: 900 }),
  springfield: W({ id: 'springfield', name: 'M1903A4 春田', slot: 0, type: 'sniper', era: 'ww2', price: 0, dmg: 96, rate: 1.3, mag: 5, res: 40, reload: 2.8, speed: 5.4, spread: 0.0007, move: 0.15, air: 0.35, spray: 0, recoil: 0.055, maxPunch: 0.1, pen: 0.9, rm: 0.99, ammo: '3006', snd: 'scout', zoom: 'scope', unscoped: 0.05, bolt: true, wallPen: 3, vel: 850, range: 900 }),
  thompson: W({ id: 'thompson', name: 'M1A1 湯普森', slot: 0, type: 'smg', era: 'ww2', price: 0, auto: true, dmg: 31, rate: 0.086, mag: 30, res: 150, reload: 3.1, spread: 0.012, move: 0.03, air: 0.15, spray: 0.0038, recoil: 0.009, maxPunch: 0.09, pen: 0.5, rm: 0.8, ammo: '45acp', snd: 'ump', vel: 285, range: 260 }),
  mp40: W({ id: 'mp40', name: 'MP40', slot: 0, type: 'smg', era: 'ww2', price: 0, auto: true, dmg: 28, rate: 0.109, mag: 32, res: 160, reload: 2.8, spread: 0.011, move: 0.03, air: 0.15, spray: 0.003, recoil: 0.007, maxPunch: 0.08, pen: 0.5, rm: 0.82, ammo: '9mm', snd: 'smg', vel: 400, range: 260 }),
  stg44: W({ id: 'stg44', name: 'StG 44', slot: 0, type: 'rifle', era: 'ww2', price: 0, auto: true, dmg: 34, rate: 0.109, mag: 30, res: 150, reload: 2.9, speed: 5.6, spread: 0.005, move: 0.08, air: 0.25, spray: 0.0048, recoil: 0.014, maxPunch: 0.17, pen: 0.72, rm: 0.97, ammo: '792k', snd: 'ak', wallPen: 2, vel: 685, range: 450 }),
  bar: W({ id: 'bar', name: 'M1918 BAR', slot: 0, type: 'rifle', era: 'ww2', price: 0, auto: true, dmg: 46, rate: 0.12, mag: 20, res: 160, reload: 3.0, speed: 5.1, spread: 0.0045, move: 0.1, air: 0.3, spray: 0.0052, recoil: 0.02, maxPunch: 0.2, pen: 0.85, rm: 0.985, ammo: '3006', snd: 'ak', wallPen: 3, vel: 820, range: 600 }),
  mg42: W({ id: 'mg42', name: 'MG42 機槍', slot: 0, type: 'mg', era: 'ww2', price: 0, auto: true, dmg: 40, rate: 0.05, mag: 50, res: 300, reload: 4.6, speed: 4.9, spread: 0.008, move: 0.12, air: 0.3, spray: 0.0055, accCap: 18, recoil: 0.011, maxPunch: 0.2, pen: 0.85, rm: 0.985, ammo: '792', snd: 'm249', wallPen: 3, vel: 755, range: 650 }),
  colt: W({ id: 'colt', name: 'M1911 柯特', slot: 1, type: 'pistol', era: 'ww2', price: 0, dmg: 36, rate: 0.16, mag: 7, res: 49, reload: 2.3, spread: 0.009, move: 0.035, air: 0.15, spray: 0.006, recoil: 0.016, maxPunch: 0.07, pen: 0.5, rm: 0.78, ammo: '45acp', snd: 'usp', vel: 250 }),
  // 一戰 (索姆河 1916)
  lee: W({ id: 'lee', name: 'SMLE 李-恩菲爾德', slot: 0, type: 'sniper', era: 'ww2', price: 0, dmg: 86, rate: 0.95, mag: 10, res: 70, reload: 3.0, speed: 5.6, spread: 0.0012, move: 0.1, air: 0.3, spray: 0, recoil: 0.05, maxPunch: 0.1, pen: 0.88, rm: 0.99, ammo: '303', snd: 'scout', bolt: true, wallPen: 3, vel: 740, range: 700 }),
  gew98: W({ id: 'gew98', name: 'Gewehr 98', slot: 0, type: 'sniper', era: 'ww2', price: 0, dmg: 90, rate: 1.15, mag: 5, res: 60, reload: 2.6, speed: 5.6, spread: 0.001, move: 0.1, air: 0.3, spray: 0, recoil: 0.05, maxPunch: 0.1, pen: 0.88, rm: 0.99, ammo: '792', snd: 'scout', bolt: true, wallPen: 3, vel: 780, range: 700 }),
  smles: W({ id: 'smles', name: 'SMLE 狙擊型', slot: 0, type: 'sniper', era: 'ww2', price: 0, dmg: 92, rate: 1.2, mag: 10, res: 40, reload: 3.0, speed: 5.4, spread: 0.0008, move: 0.15, air: 0.35, spray: 0, recoil: 0.055, maxPunch: 0.1, pen: 0.9, rm: 0.99, ammo: '303', snd: 'scout', zoom: 'scope', unscoped: 0.05, bolt: true, wallPen: 3, vel: 740, range: 900 }),
  gew98s: W({ id: 'gew98s', name: 'Gewehr 98 狙擊型', slot: 0, type: 'sniper', era: 'ww2', price: 0, dmg: 96, rate: 1.3, mag: 5, res: 40, reload: 2.8, speed: 5.4, spread: 0.0007, move: 0.15, air: 0.35, spray: 0, recoil: 0.055, maxPunch: 0.1, pen: 0.9, rm: 0.99, ammo: '792', snd: 'scout', zoom: 'scope', unscoped: 0.05, bolt: true, wallPen: 3, vel: 780, range: 900 }),
  lewis: W({ id: 'lewis', name: 'Lewis 輕機槍', slot: 0, type: 'mg', era: 'ww2', price: 0, auto: true, dmg: 44, rate: 0.11, mag: 47, res: 235, reload: 3.8, speed: 5.0, spread: 0.006, move: 0.12, air: 0.3, spray: 0.0055, accCap: 16, recoil: 0.016, maxPunch: 0.2, pen: 0.85, rm: 0.985, ammo: '303', snd: 'ak', wallPen: 3, vel: 740, range: 600 }),
  mg08: W({ id: 'mg08', name: 'MG08/15 機槍', slot: 0, type: 'mg', era: 'ww2', price: 0, auto: true, dmg: 42, rate: 0.12, mag: 100, res: 300, reload: 5.0, speed: 4.7, spread: 0.007, move: 0.13, air: 0.3, spray: 0.005, accCap: 16, recoil: 0.013, maxPunch: 0.2, pen: 0.85, rm: 0.985, ammo: '792', snd: 'm249', wallPen: 3, vel: 780, range: 650 }),
  webley: W({ id: 'webley', name: 'Webley 左輪', slot: 1, type: 'pistol', era: 'ww2', price: 0, dmg: 42, rate: 0.3, mag: 6, res: 36, reload: 3.2, spread: 0.009, move: 0.035, air: 0.15, spray: 0.007, recoil: 0.024, maxPunch: 0.08, pen: 0.5, rm: 0.78, ammo: '455', snd: 'deagle', vel: 200 }),
  luger: W({ id: 'luger', name: 'Luger P08', slot: 1, type: 'pistol', era: 'ww2', price: 0, dmg: 30, rate: 0.15, mag: 8, res: 48, reload: 2.4, spread: 0.009, move: 0.035, air: 0.15, spray: 0.005, recoil: 0.013, maxPunch: 0.06, pen: 0.5, rm: 0.78, ammo: '9mm', snd: 'p228', vel: 350 }),
  p38: W({ id: 'p38', name: 'Walther P38', slot: 1, type: 'pistol', era: 'ww2', price: 0, dmg: 30, rate: 0.15, mag: 8, res: 48, reload: 2.4, spread: 0.009, move: 0.035, air: 0.15, spray: 0.005, recoil: 0.013, maxPunch: 0.06, pen: 0.5, rm: 0.78, ammo: '9mm', snd: 'p228', vel: 360 }),
  bazooka: W({ id: 'bazooka', name: 'M1 巴祖卡', slot: 4, type: 'rpg', era: 'ww2', price: 0, dmg: 0, rate: 1.1, mag: 1, res: 4, reload: 3.2, speed: 5.2, spread: 0.002, move: 0.03, air: 0.1, spray: 0, recoil: 0, ammo: 'rocket' }),
  pschreck: W({ id: 'pschreck', name: 'Panzerschreck', slot: 4, type: 'rpg', era: 'ww2', price: 0, dmg: 0, rate: 1.1, mag: 1, res: 4, reload: 3.2, speed: 5.0, spread: 0.002, move: 0.03, air: 0.1, spray: 0, recoil: 0, ammo: 'rocket' }),
};
// 換彈加快:彈匣換彈 70%、霰彈槍每發 85%
for (const w of Object.values(WEAPONS)) if (w.reload) w.reload = +(w.reload * (w.shell ? 0.85 : 0.7)).toFixed(2);
const NADES = ['he', 'flash', 'smoke'];
// ======================================================================
//  CS 1.5 購買選單
// ======================================================================
const SHOP = {
  kevlar: { name: 'Kevlar Vest 防彈衣', price: 650 }, kevlarhelm: { name: 'Kevlar + Helmet 防彈衣+頭盔', price: 1000 },
  flash: { name: 'Flashbang 閃光彈', price: 200 }, he: { name: 'HE Grenade 手榴彈', price: 300 }, smoke: { name: 'Smoke Grenade 煙霧彈', price: 300 },
  defuser: { name: 'Defusal Kit 拆彈器', price: 200, team: 'CT' }, nvg: { name: 'Nightvision 夜視鏡 (按 N 開關)', price: 1250 },
};
for (const id in WEAPONS) { const w = WEAPONS[id]; if (w.price && w.type !== 'grenade') SHOP[id] = { name: w.name, price: w.price, team: w.team }; }
const BUYMENU = {
  main: { title: '購買選單', items: [['手槍 Handgun', 'pistols'], ['霰彈槍 Shotgun', 'shotguns'], ['衝鋒槍 Sub-Machine Gun', 'smgs'], ['步槍 Rifle', 'rifles'], ['機槍 Machine Gun', 'mgs'], ['主武器彈藥 Primary Ammo', '#ammo1'], ['副武器彈藥 Secondary Ammo', '#ammo2'], ['裝備 Equipment', 'equip']] },
  pistols: { title: '手槍', items: ['usp', 'glock', 'deagle', 'p228', 'elites', 'fiveseven'] },
  shotguns: { title: '霰彈槍', items: ['m3', 'xm1014'] },
  smgs: { title: '衝鋒槍', items: ['mp5', 'tmp', 'p90', 'mac10', 'ump45'] },
  rifles: { title: '步槍', items: ['ak47', 'sg552', 'm4a1', 'aug', 'scout', 'awp', 'g3sg1', 'sg550'] },
  mgs: { title: '機槍', items: ['m249'] },
  equip: { title: '裝備', items: ['kevlar', 'kevlarhelm', 'flash', 'he', 'smoke', 'defuser', 'nvg'] },
};
const DIFF = {
  easy: { react: 0.8, turn: 3.0, noise: 0.10, settle: 1.3, inacc: 1.8, head: 0.08 },
  normal: { react: 0.45, turn: 5.5, noise: 0.05, settle: 2.4, inacc: 1.25, head: 0.22 },
  hard: { react: 0.24, turn: 9.0, noise: 0.025, settle: 4.0, inacc: 0.9, head: 0.42 },
};

// ======================================================================
//  渲染器 (PBR + ACES 色調映射 + 柔和陰影)
// ======================================================================
const canvas = $('view');
// 有後製時畫面最後只是貼一張圖,畫布本身不需要多重取樣 (高解析度螢幕上很浪費)
const CANVAS_AA = (() => { try { const g = document.createElement('canvas').getContext('webgl2'), ok = g && g.getExtension('EXT_color_buffer_float'); const x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return !ok; } catch (e) { return true; } })();
const renderer = new THREE.WebGLRenderer({ canvas, antialias: CANVAS_AA, powerPreference: 'high-performance' });
// 顯示卡暫時掉線 (手機切 App、記憶體不足) 時允許恢復,不要一直黑 / 白畫面
canvas.addEventListener('webglcontextlost', e => e.preventDefault());
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
// HDR 後製可用時 (WebGL2 + 浮點緩衝),材質輸出線性 HDR,色調映射改在後製階段做 (見 post.js)
const HDR_OK = renderer.capabilities.isWebGL2 && !!renderer.getContext().getExtension('EXT_color_buffer_float');
const LIN_OUT = HDR_OK ? ' gl_FragColor.rgb = pow(max(gl_FragColor.rgb, 0.0), vec3(2.2));' : '';
renderer.toneMapping = HDR_OK ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.autoClear = false;
const MAX_ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
const FOG_COLOR = new THREE.Color(0xb7c3cc);
scene.fog = new THREE.FogExp2(FOG_COLOR, 0.0032);
const camera = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, 0.05, 1000);
camera.rotation.order = 'YXZ';
const vmScene = new THREE.Scene();
const vmCam = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.01, 10);

const SUN_DIR = new V3(-0.42, 0.74, 0.52).normalize();
const hemi = new THREE.HemisphereLight(0xbcd2ec, 0xb08f62, 0.55);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffeeda, 2.7);
sun.castShadow = true;
sun.shadow.mapSize.set(LITE ? 1024 : 4096, LITE ? 1024 : 4096);
Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 280 });
sun.shadow.bias = -0.00025;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
function updateSun(c) {
  const texel = 110 / sun.shadow.mapSize.x;
  const x = Math.round(c.x / texel) * texel, z = Math.round(c.z / texel) * texel;
  sun.target.position.set(x, 0, z);
  sun.position.set(x + SUN_DIR.x * 130, SUN_DIR.y * 130, z + SUN_DIR.z * 130);
}
// 電腦版:跑不順時自動稍微降低 3D 畫面的解析度 (文字與介面不受影響),順了再升回來 (見 ui.js autoRes)
const AUTORES = { q: '', lv: 0, steps: [1, 0.86, 0.74, 0.64], sum: 0, n: 0, bad: 0, good: 0, hold: 0, before: 0, upAt: -99 };
function setQuality(q) {
  const size = LITE ? 1024 : q === 'high' ? 4096 : q === 'low' ? 1024 : 2048;
  if (AUTORES.q !== q) { AUTORES.q = q; if (AUTORES.lv > 2 && typeof POST !== 'undefined') POST.aoOn = true; AUTORES.lv = 0; }
  renderer.setPixelRatio(AUTORES.steps[AUTORES.lv] * (q === 'high' ? Math.min(window.devicePixelRatio || 1, 1.5) : q === 'low' ? Math.min(window.devicePixelRatio || 1, 2) * 0.5 : 1) * (SAFE ? 0.75 : 1));
  const cv = renderer.domElement; renderer.setSize(cv.clientWidth || innerWidth, cv.clientHeight || innerHeight, false);
  if (typeof POST !== 'undefined') { POST.hi = q === 'high'; POST.resize(); }
  if (sun.shadow.mapSize.x !== size) {
    sun.shadow.mapSize.set(size, size);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
}
// 點光源 / 聚光燈:照不到這個像素的燈直接跳過 (three 原本會每盞都算完整反光,再乘以 0)。畫面不變,燈多的地圖省很多
{
  const C = THREE.ShaderChunk, k = 'lights_fragment_begin', re = 'RE_Direct( directLight, geometry, material, reflectedLight );';
  const cut = (from, to, f) => { const i = C[k].indexOf(from), j = C[k].indexOf(to); if (i >= 0 && j > i) C[k] = C[k].slice(0, i) + f(C[k].slice(i, j)) + C[k].slice(j); };
  cut('#if ( NUM_POINT_LIGHTS > 0 )', '#if ( NUM_SPOT_LIGHTS > 0 )', q => q.replace('pointLight = pointLights[ i ];', `pointLight = pointLights[ i ];
		vec3 plV = pointLight.position - geometry.position;
		if ( pointLight.color != vec3( 0.0 ) && ( pointLight.distance <= 0.0 || pointLight.decay <= 0.0 || dot( plV, plV ) < pointLight.distance * pointLight.distance ) ) {`).replace(re, re + '\n\t\t}').replace('vec3 plV = ', 'plV = ').replace('PointLight pointLight;', 'PointLight pointLight;\n\tvec3 plV;'));
  cut('#if ( NUM_SPOT_LIGHTS > 0 )', '#if ( NUM_DIR_LIGHTS > 0 )', q => q.replace(re, 'if ( directLight.visible ) { ' + re + ' }'));
}
const muzzleLight = new THREE.PointLight(0xffb060, 0, 10, 2);
scene.add(muzzleLight);
const boomLight = new THREE.PointLight(0xff8a3a, 0, 40, 2);
scene.add(boomLight);

vmScene.add(new THREE.HemisphereLight(0xe8e6e2, 0x6e5a44, 0.55));
const vmSun = new THREE.DirectionalLight(0xfff0dc, 2.0);
vmSun.position.set(-0.6, 1.2, 0.6);
vmScene.add(vmSun);
const vmFill = new THREE.DirectionalLight(0xc8d8ff, 0.35);
vmFill.position.set(1, 0.3, -0.5);
vmScene.add(vmFill);
const vmFlashLight = new THREE.PointLight(0xffb060, 0, 1.6, 2);
vmScene.add(vmFlashLight);

// r128 不會自動把十六進位顏色從 sRGB 轉成線性空間,這裡統一轉換,避免暗色材質看起來發白
function std(o) {
  const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.9, metalness: 0, envMapIntensity: 0.8 }, o));
  if (o.color !== undefined) m.color.convertSRGBToLinear();
  if (o.emissive !== undefined) m.emissive.convertSRGBToLinear();
  return m;
}
const replaceObj = (dst, src) => { for (const k of Object.keys(dst)) delete dst[k]; Object.assign(dst, src); };
