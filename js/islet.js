'use strict';
// ======================================================================
//  鷺嶼 (屍潮求生第九章專用,204 × 136 m,六個分區,四面是海、起霧)
//   0 燈塔山 → 1 漁村 → 2 舊坑道 → 3 海纜登陸站 → 4 檢疫站 → 5 南碼頭
//  區與區之間只有一條通道,都有閘門:拿鑰匙、聯絡長汐艦、推礦車、炸纜井、兩人驗血
// ======================================================================
const IL_LIGHT = [-70, 54];          // 燈塔
const IL_PAD = [-86, 47];            // 直升機放人的停機坪
MAPDEFS.islet = {
  name: '驗明正身', sub: '鷺嶼', zmOnly: true, navStep: 2,
  walk: [
    [-98, 20, -56, 62],     // 0 燈塔山
    [-82, 16, -74, 20],     // 下山閘門
    [-98, -30, -40, 16],    // 1 漁村
    [-40, -6, -34, 2],      // 坑道口
    [-34, -8, 30, 4],       // 2 舊坑道
    [-10, 4, 6, 14],        //   礦工休息洞
    [10, -18, 22, -8],      //   崩塌的支坑
    [30, -6, 36, 2],        // 坑道 → 登陸站
    [36, -30, 98, 30],      // 3 海纜登陸站
    [76, -36, 84, -30],     // 纜井旁的棧道 (被壓垮,炸開才能過)
    [38, -62, 98, -36],     // 4 檢疫站 (整區都在屋頂下)
    [32, -54, 38, -46],     // 檢疫站 → 碼頭
    [-64, -66, 32, -40],    // 5 南碼頭
  ],
  layout: { x0: -104, z0: -72, w: 208, h: 140 }, bounds: { minX: -102, maxX: 102, minZ: -70, maxZ: 66 },
  blockH: (x1, z1, w, h) => (z1 + h <= -66 ? 0.9 : 8),
  sites: { A: { x1: -80, z1: -20, x2: -60, z2: 0, plant: [-70, -10] }, B: { x1: 50, z1: -20, x2: 80, z2: 10, plant: [60, 0] } },
  spawn: { T: { x: IL_PAD[0], z: IL_PAD[1] }, CT: { x: -10, z: -60 } }, hostages: [], hostageRoom: IL_PAD, rescue: { x: -10, z: -60, r: 8 },
  pts: { tsp: IL_PAD, ctsp: [-10, -60], A: [-70, -10], B: [60, 0] },
  zmRoute: [IL_PAD, [-64, 29], [-52, -24], [-29, -2], [57, -3], [80, -27], [52, -42], [69, -50]],
  zmDock: [-10, -65],
  zmCart: [[-31, -2], [27, -2]],
  zmCoop: { duo: [[45, -50], [93, -50]] },
  zmCoopTxt: { duo: { title: '雙人驗血', hint: '掃描台在大廳兩端。各站一個人按 E 握住手把，兩台同時撐 6 秒。離開就要重來！', tag: ['西掃描台', '東掃描台'], use: '握住掃描手把', need: 6 } },
  zmBlast: [[78, -31.2], [80, -31.2], [82, -31.2]],
  zmBlastName: '纜井',
  zmBlastIntro: ['纜井的蓋板焊死了', '登陸站附近還有 3 桶油 — 分頭搬 (E) 到纜井前堆好，搬的人不能開槍，其他人要掩護'],
  zmGates: [
    { r: [-82, 17.6, -74, 18.4, 4.4], at: 1 }, { r: [-37.4, -6, -36.6, 2, 4.4], at: 2 }, { r: [32.6, -6, 33.4, 2, 4.4], at: 3 },
    { r: [76, -33.4, 84, -32.6, 4.6], at: 5, rubble: 1 }, { r: [34.6, -54, 35.4, -46, 4.4], at: 7 },
  ],
  zmZone: ilZone, zmLocked: (x, z) => ilZone(x, z) !== zmZoneOpen(),
  zmBarrels: [
    [-92, 28], [-91, 29], [-60, 58],
    [-96, -24], [-95, -25], [-66, 14], [-42, -12], [-43, -13], [-84, -28], [-70, -20],
    [-17, 3], [0, -7.2], [14, -16], [24, 3],
    [40, 26], [41, 25], [96, 4], [95, 5], [62, 24], [90, -20], [48, -24], [70, 14],
    [-58, -46], [-57, -47], [-30, -42], [8, -64], [9, -63], [26, -44], [-62, -64],
  ],
  zmLore: [
    { p: [-70, 46], r: 7, t: [['廣播', '（燈塔的擴音器）「請靠岸，這裡很安全。」'], ['江予', '是燈塔的舊廣播……廣播塔都關了，它怎麼還在響？']] },
    { p: [-72, -4], t: [['長汐艦', '島上原本有兩百多個居民，三天前全部集中到檢疫站。之後就沒有人回報了。']] },
    { p: [-2, 10], r: 6, t: [['林澈', '（牆上的錄音機）第六天。海纜上有人在喊我的名字。我把坑道封起來，可是牠不用走坑道。']] },
    { p: [66, 20], t: [['長汐艦', '艦上的內線電話透過這條海纜接回本島。牠剛才就是從這裡打進來的。']] },
    { p: [80, -42], t: [['廣播', '「下一位。請兩位一起上台。」'], ['江予', '掃描台還在叫號……裡面已經沒有人在排隊了。']] },
    { p: [-30, -56], t: [['江予', '霧笛在碼頭盡頭。一拉，整座島都聽得到，牠們也聽得到。']] },
  ],
  zmCinePan: [[-150, 18, 96], [-118, 13, 74], [-94, 7, 58], [-66, 9, 30]],
  noDecor: () => true, noCity: true,
  theme: { tex: { wall: 'wall_block', wall2: 'wall_block', ground: 'ground_cobble', concrete: 'concrete', crate: 'crate', container: 'container' },
    albedo: { wall: 0.4, wall2: 0.4, concrete: 0.46, ground: 0.4 }, sun: 0xdfe8ee, sunI: 1.45,
    hemi: [0xbccad4, 0x6a6a62, 1.08], fog: 0x9eabb2, fogD: 0.0098, sunDir: [-0.35, 0.5, -0.8],
    sky: { zen: [0.34, 0.4, 0.45], hor: [0.64, 0.69, 0.72], gnd: [0.3, 0.31, 0.31], glow: [0.92, 0.94, 0.96], glowI: 0.22,
      cld: [0.5, 0.54, 0.57], cldLit: [0.82, 0.84, 0.86], cldK: 1.15 } },
  build: buildIslet,
};
function ilZone(x, z) {
  if (x < -56 && z > 18) return 0;
  if (x < -37 && z > -35) return 1;
  if (x < 33 && z > -20) return 2;
  if (x >= 33 && z > -33) return 3;
  return x > 35 ? 4 : 5;
}

// 第九章:海纜還連著長汐艦 — 先把線斷了,再證明自己是人
const ZM_CHAPTER_9 = {
  map: 'islet', atmos: 'map', cineT: 'sea', near: true, gate: true, shock: true, launch: true, next: null,
  tag: '第九章', name: '驗明正身', start: '燈塔山停機坪', end: ['boat', '南碼頭'], win: '駛向長汐艦',
  route: [['key', '燈塔看守室'], ['radio', '漁會無線電'], ['cart', '舊坑道礦車'], ['cp', '海纜登陸站'], ['blast', '纜井'], ['cp', '檢疫站大廳'], ['duo', '驗血掃描台']],
  open: [['江予', '鷺嶼到了。我只能放你們下來，剩下的油要留著飛回艦上。'], ['長汐艦', '飛行員，艦上的內線電話剛才響了。是你們的聲音。訊號從鷺嶼的海纜登陸站進來。'], ['江予', '牠還在線上……先去燈塔看守室，拿下山閘門的鑰匙。']],
  story: [null,
    { goal: '到燈塔旁的看守室，拿下山閘門的鑰匙', act: '拿走閘門鑰匙', done: ['看守日誌　第四天', '「海纜站的人說，半夜線上有人喊救命。我們把下山的閘門鎖上了。」'],
      talk: [['江予', '閘門下去就是漁村。漁會有一台無線電，跟長汐艦說你們到了。']] },
    { goal: '穿過漁村，到漁會用無線電呼叫長汐艦', act: '呼叫長汐艦', done: ['「長汐艦收到。」', '海纜登陸站在島的另一側。漁村後面的舊坑道直通過去。', '#a6d8ff'],
      talk: [['長汐艦', '坑道裡停著一台礦車，上面載著發電機。登陸站停電了，防爆門要靠它才打得開。'], ['長汐艦', '礦車很重，至少兩個人一起推。其他人顧好前面。']] },
    { goal: '至少兩人貼著礦車，把發電機推過舊坑道', done: ['發電機接上了', '登陸站的防爆門打開了。'],
      talk: [['江予', '聽得到嗎？坑道裡訊號很差……你們剛剛有叫我嗎？'], ['江予', '……沒有？那就快一點。']] },
    { goal: '進入海纜登陸站，在機房補給', done: ['海纜登陸站　09:51', '螢幕上是海底電纜的監聽畫面。每一段波形，都是一個人的聲音。'],
      talk: [['林澈', '（錄音）水聽器的資料從這裡上岸。牠不在線的另一頭，牠就在線裡。'], ['長汐艦', '把纜井炸掉。只要線斷了，牠就到不了船上。'], ['江予', '纜井在南邊被壓垮的棧道底下。炸開剛好能過去檢疫站。']] },
    { goal: '搬三桶油到纜井前，退後開槍引爆', done: ['海纜斷了', '長汐艦的內線電話安靜下來。棧道也炸通了，往南去檢疫站。', '#ffb06a'],
      talk: [['長汐艦', '內線恢復正常。……但是規定不能改，上艦前每個人都要驗。'], ['江予', '牠學得會聲音，學不會兩個人同時在場。去檢疫站吧。']] },
    { goal: '穿過炸開的棧道，到檢疫站大廳補給', done: ['鷺嶼檢疫站', '公告：「掃描台須兩人同時使用。模仿者無法同時出現在兩個地方。」'],
      talk: [['長汐艦', '掃描台在大廳兩端。兩個人同時站上去，系統才會發通行碼。']] },
    { goal: '兩人分站大廳兩端的掃描台，同時握住手把', done: ['驗明正身', '「生命徵象：人類。」通往碼頭的閘門打開了。', '#9fe86a'],
      talk: [['長汐艦', '收到通行碼。交通艇出發，到南碼頭接人。'], ['江予', '霧太濃了，他們看不到碼頭。到了先拉霧笛。']] },
    { goal: '到南碼頭拉響霧笛，守到交通艇靠岸', act: '拉響霧笛' },
  ],
  boatTxt: { name: '交通艇', on: ['霧笛響了!', '交通艇 {s} 秒後靠岸 — 霧笛把整座島的屍群都引過來了,守住碼頭!'], hold: '交通艇還有 {s} 秒靠岸 — 守住碼頭!',
    ready: ['交通艇靠岸了!', '所有活著的隊友快上船 (站到碼頭邊) — 30 秒後就開船'], outro: '交通艇駛進霧裡,長汐艦的探照燈一盞一盞亮起…' },
  cine: ['09:22　直升機降在鷺嶼。長汐艦不讓沒有檢疫的人登艦。', '「檢疫站在島的南邊。驗完，交通艇就來接你們。」'],
  intro: '先到燈塔旁的看守室拿閘門鑰匙。每一區都要合作才能過去。',
};

function buildIslet() {
  MAPDEFS.islet.noMount = true;
  const M = (k, o) => MATS[k] || (MATS[k] = std(o));
  M('ilDark', { color: 0x22272a, metalness: 0.4, roughness: 0.7 }); M('ilRust', { color: 0x74462e, metalness: 0.3, roughness: 0.8 });
  M('ilSteel', { color: 0x8a9496, metalness: 0.6, roughness: 0.45 }); M('ilWood', { color: 0x5e4630, roughness: 0.85 });
  M('ilWhite', { color: 0xdad8d0, roughness: 0.65 }); M('ilRed', { color: 0xa63326, roughness: 0.6 }); M('ilYel', { color: 0xd09a2c, roughness: 0.55, metalness: 0.2 });
  M('ilCable', { color: 0x141618, roughness: 0.5, metalness: 0.2 }); M('ilTarp', { color: 0x4d6a7a, roughness: 0.9 });
  M('ilRack', { color: 0x2a3034, metalness: 0.45, roughness: 0.55 }); M('ilBed', { color: 0xb9c1c2, roughness: 0.8 });
  const glow = (k, c, o) => MATS[k] || (MATS[k] = new THREE.MeshBasicMaterial(Object.assign({ color: c }, o)));
  const warm = glow('ilWarm', 0xffd9a0), cold = glow('ilCold', 0xd6f0ff), red = glow('ilLamp', 0xff3a20), green = glow('ilGreen', 0x56ff9a);
  const curtain = glow('ilCurtain', 0xcfe6e2, { transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const box = (x, y, z, w, h, d, m) => { const o = new THREE.Mesh(unit, m); o.scale.set(w, h, d); o.position.set(x, y, z); DECOR.add(o); return o; };
  const line = (a, b, r, m = MATS.ilSteel) => rod(DECOR, new V3(...a), new V3(...b), r, m);
  const cyl = (x, y, z, r0, r1, h, m, seg = 24) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const solid = (x1, z1, x2, z2, h, m = 'metal') => boxes.push({ min: { x: x1, y: 0, z: z1 }, max: { x: x2, y: h, z: z2 }, mat: m });
  const round = (x, z, r, h) => { for (const [a, b] of [[1, 0.38], [0.92, 0.6], [0.75, 0.75], [0.6, 0.92], [0.38, 1]]) solid(x - r * a, z - r * b, x + r * a, z + r * b, h); };
  const flat = (x, z, w, d, m, y = 0.035, u = 1, v = 1) => { const p = rfFace(DECOR, x, y, z, w, d, m, u, v); p.rotation.x = -Math.PI / 2; return p; };
  const sign = (x, y, z, ry, title, en, w = 4, bg = '#14262c') => {
    const mat = rfPaint('ilSign' + title, 768, 180, c => {
      c.fillStyle = bg; c.fillRect(0, 0, 768, 180); c.fillStyle = '#e0962a'; c.fillRect(0, 0, 18, 180);
      c.fillStyle = '#fff3dc'; c.font = 'bold 74px sans-serif'; c.fillText(title, 44, 92, 700);
      c.font = 'bold 34px sans-serif'; c.fillStyle = '#a9c4c8'; c.fillText(en, 46, 148, 700);
    }, true);
    rfFace(DECOR, x, y, z, w, w * 180 / 768, mat).rotation.y = ry;
  };
  // ---- 手繪材質:岩壁、灰泥、草地、水泥碼頭、海面、波浪鐵皮 ----
  const noise = (c, w, h, n, a, b) => { for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(srand() * w, srand() * h, 2 + srand() * 3, 2 + srand() * 2); } };
  const rock = rfPaint('ilRock2', 512, 512, c => {
    c.fillStyle = '#57554e'; c.fillRect(0, 0, 512, 512);
    // 一塊塊不規則的岩面:亮的上緣、暗的下緣
    for (let i = 0; i < 230; i++) {
      const x = srand() * 512, y = srand() * 512, r = 14 + srand() * 46, n = 5 + (srand() * 3 | 0), tone = 70 + srand() * 40 | 0;
      const pts = []; for (let k = 0; k < n; k++) { const a = k / n * TAU + srand() * 0.5, q = r * (0.6 + srand() * 0.5); pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q * 0.7]); }
      for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
        c.beginPath(); pts.forEach(([px, py], k) => k ? c.lineTo(px + dx, py + dy) : c.moveTo(px + dx, py + dy)); c.closePath();
        const g = c.createLinearGradient(0, y - r + dy, 0, y + r + dy); g.addColorStop(0, `rgb(${tone + 30},${tone + 28},${tone + 22})`); g.addColorStop(1, `rgb(${tone - 24},${tone - 25},${tone - 28})`);
        c.fillStyle = g; c.globalAlpha = 0.55; c.fill(); c.globalAlpha = 1; c.strokeStyle = '#2b2a2666'; c.lineWidth = 1.5; c.stroke();
      }
    }
    for (let i = 0; i < 40; i++) { c.strokeStyle = '#25241f88'; c.lineWidth = 1 + srand() * 2; c.beginPath(); let x = srand() * 512, y = srand() * 512; c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (srand() - 0.5) * 50; y += srand() * 40; c.lineTo(x, y); } c.stroke(); }
    for (let i = 0; i < 70; i++) { c.fillStyle = '#4a5a3266'; c.beginPath(); c.ellipse(srand() * 512, 300 + srand() * 212, 8 + srand() * 34, 4 + srand() * 12, 0, 0, TAU); c.fill(); }
    const moss = c.createLinearGradient(0, 380, 0, 512); moss.addColorStop(0, '#3f4a3000'); moss.addColorStop(1, '#3d4a2cbb'); c.fillStyle = moss; c.fillRect(0, 380, 512, 132);
    noise(c, 512, 512, 12000, '#ffffff12', '#1a1a1a20');
  }, false, { roughness: 0.96 });
  const hallWall = rfPaint('ilHall', 512, 512, c => {
    c.fillStyle = '#d9ddd6'; c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#2f6d72'; c.fillRect(0, 330, 512, 182); c.fillStyle = '#e8b33a'; c.fillRect(0, 322, 512, 8);
    for (let x = 0; x < 512; x += 128) { c.fillStyle = '#9aa29e'; c.fillRect(x, 0, 2, 512); }
    c.fillStyle = '#7b2a22'; c.font = 'bold 40px sans-serif'; c.fillText('檢疫區　QUARANTINE', 40, 160);
    noise(c, 512, 512, 6000, '#ffffff22', '#30302a1c');
  }, false, { roughness: 0.8, emissive: 0x2a2c2a });
  const plaster = (k, col) => rfPaint('ilPl' + k, 256, 256, c => { c.fillStyle = col; c.fillRect(0, 0, 256, 256); noise(c, 256, 256, 3000, '#ffffff22', '#20202022'); const g = c.createLinearGradient(0, 180, 0, 256); g.addColorStop(0, '#00000000'); g.addColorStop(1, '#3a3a3040'); c.fillStyle = g; c.fillRect(0, 180, 256, 76); }, false, { roughness: 0.85 });
  const walls = [plaster('a', '#a8977a'), plaster('b', '#7f9799'), plaster('c', '#b08a66'), plaster('d', '#9a8f84')];
  const roofM = rfPaint('ilRoof', 256, 256, c => { c.fillStyle = '#5b3a2e'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 16) { c.fillStyle = '#3f271e'; c.fillRect(0, y, 256, 3); } noise(c, 256, 256, 2500, '#ffffff12', '#00000020'); }, false, { roughness: 0.8 });
  const roofB = rfPaint('ilRoofB', 256, 256, c => { c.fillStyle = '#3b4f5a'; c.fillRect(0, 0, 256, 256); for (let x = 0; x < 256; x += 12) { c.fillStyle = '#2a3940'; c.fillRect(x, 0, 3, 256); } noise(c, 256, 256, 2500, '#ffffff14', '#00000020'); }, false, { roughness: 0.6, metalness: 0.3 });
  const grass = rfPaint('ilGrass', 512, 512, c => { c.fillStyle = '#4c5a3a'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { c.fillStyle = ['#5d6c44', '#3f4a2f', '#6a734c', '#56603e'][i % 4]; c.fillRect(srand() * 512, srand() * 512, 2, 4 + srand() * 5); } }, false, { roughness: 1 });
  const quay = rfPaint('ilQuay', 512, 512, c => { c.fillStyle = '#7d7f7a'; c.fillRect(0, 0, 512, 512); for (let x = 0; x < 512; x += 128) { c.fillStyle = '#5c5e5a'; c.fillRect(x, 0, 3, 512); c.fillRect(0, x, 512, 3); } for (let i = 0; i < 40; i++) { c.fillStyle = '#4a4c4860'; c.beginPath(); c.ellipse(srand() * 512, srand() * 512, 10 + srand() * 40, 6 + srand() * 20, srand(), 0, TAU); c.fill(); } noise(c, 512, 512, 9000, '#ffffff16', '#20201c22'); }, false, { roughness: 0.9 });
  const tin = rfPaint('ilTin', 256, 256, c => { for (let x = 0; x < 256; x += 8) { c.fillStyle = x % 16 ? '#7c8a8c' : '#5f6c6e'; c.fillRect(x, 0, 8, 256); } const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#00000000'); g.addColorStop(1, '#6a3c2266'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); }, false, { roughness: 0.6, metalness: 0.35 });
  const sea = rfPaint('ilSea', 512, 512, c => {
    c.fillStyle = '#3b4f55'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4200; i++) { const x = srand() * 512, y = srand() * 512, w = 2 + srand() * 50; c.fillStyle = i % 13 ? (i % 2 ? '#22363d70' : '#7d929640') : '#c8d4d460'; c.fillRect(x, y, w, 1.6); c.fillRect(x - 512, y, w, 1.6); }
  }, false, { roughness: 0.28, metalness: 0.2 });
  const screen = rfPaint('ilScreen', 512, 256, c => {
    c.fillStyle = '#04110f'; c.fillRect(0, 0, 512, 256);
    for (let k = 0; k < 4; k++) { c.strokeStyle = ['#5cffb0', '#7ad8ff', '#ffd27a', '#ff8a7a'][k]; c.lineWidth = 2; c.beginPath(); for (let x = 0; x < 512; x += 3) { const y = 34 + k * 60 + Math.sin(x * 0.07 + k) * 6 * (1 + srand() * 2.4) * (x > 300 && k === 3 ? 2.4 : 1); x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
    c.fillStyle = '#5cffb0'; c.font = 'bold 18px monospace'; c.fillText('HYDROPHONE LINK  CH-0213  ACTIVE', 12, 250);
  }, true);

  // ===== 四面的海 =====
  flat(0, -72 - 260, 1300, 520, sea, 0.05, 30, 12); flat(0, 68 + 260, 1300, 520, sea, 0.05, 30, 12);
  flat(-104 - 300, -2, 600, 140, sea, 0.05, 14, 3.3); flat(104 + 300, -2, 600, 140, sea, 0.05, 14, 3.3);
  // 外圍礁石
  for (let i = 0; i < 46; i++) {
    const a = srand() * TAU, r = 120 + srand() * 60, x = Math.cos(a) * r * 1.1, z = Math.sin(a) * r * 0.85, s = 1.5 + srand() * 5;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), MATS.ilDark); m.position.set(x, s * 0.2, z); m.rotation.set(srand(), srand(), srand()); m.scale.y = 0.6; DECOR.add(m);
  }

  // 島的外緣:岩壁朝海的一面、崖腳的大石頭
  for (const [x, z, ry, w] of [[0, -72.03, Math.PI, 208], [0, 68.03, 0, 208], [-104.03, -2, -Math.PI / 2, 140], [104.03, -2, Math.PI / 2, 140]]) {
    const h = z < -70 ? 0.9 : 8; rfFace(DECOR, x, h / 2, z, w, h, rock, w / 9, h / 9).rotation.y = ry;
  }
  for (let i = 0; i < 70; i++) {
    const side = i % 4, u = srand() * 2 - 1, s = 1.6 + srand() * 3.4;
    const x = side < 2 ? u * 104 : (side === 2 ? -1 : 1) * (105 + srand() * 3), z = side < 2 ? (side ? 69 + srand() * 3 : -73.5 - srand() * 3) : -2 + u * 70;
    if (side === 0 && Math.abs(x + 10) < 30) continue;   // 交通艇靠岸的地方留空
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), MATS.ilDark); m.position.set(x, s * 0.25, z); m.rotation.set(srand() * 3, srand() * 3, 0); m.scale.y = 0.7; DECOR.add(m);
  }
  // ===== 面向通道的岩壁 / 檢疫站內牆 =====
  // 直接掃格子:每一段「牆格 ↔ 走得到的格子」的交界都貼上一面 (短的牆段也不漏)
  { const { w, h, x0, z0, cells } = LAYOUT, W = (cx, cz) => cx >= 0 && cz >= 0 && cx < w && cz < h && cells[cz * w + cx] === 1;
    const put = (face, X, a0, a1, low) => {
      const H = low ? 0.9 : 8, L = a1 - a0, mid = (a0 + a1) / 2, px = face[1] === 'x' ? X : mid, pz = face[1] === 'x' ? mid : X;
      const hall = !low && px > 37 && px < 99 && pz > -63 && pz < -35, g = wallGroup(face, X, mid, 0);
      rfFace(g, 0, H / 2, 0.03, L, H, hall ? hallWall : rock, hall ? L / 8 : L / 12, hall ? 1 : H / 12);
    };
    for (const [face, dx, dz] of [['+z', 0, 1], ['-z', 0, -1], ['+x', 1, 0], ['-x', -1, 0]]) {
      const alongX = dx === 0, N = alongX ? h : w, M = alongX ? w : h;
      for (let i = 0; i < N; i++) {
        let st = -1;
        for (let k = 0; k <= M; k++) {
          const cx = alongX ? k : i, cz = alongX ? i : k, edge = k < M && !W(cx, cz) && W(cx + dx, cz + dz);
          if (edge && st < 0) st = k;
          if (!edge && st >= 0) {
            const X = alongX ? z0 + i + (dz > 0 ? 1 : 0) : x0 + i + (dx > 0 ? 1 : 0), off = alongX ? x0 : z0;
            put(face, X, off + st, off + k, alongX && z0 + i < -66); st = -1;
          }
        }
      }
    }
  }

  // ===== 0 燈塔山 =====
  flat(-77, 41, 42, 42, grass, 0.03, 5, 5);
  { const p = new THREE.Mesh(new THREE.CircleGeometry(6.5, 40), MATS.ilDark); p.rotation.x = -Math.PI / 2; p.position.set(IL_PAD[0], 0.045, IL_PAD[1]); DECOR.add(p);
    const r = new THREE.Mesh(new THREE.RingGeometry(5.8, 6.2, 40), MATS.ilYel); r.rotation.x = -Math.PI / 2; r.position.set(IL_PAD[0], 0.05, IL_PAD[1]); DECOR.add(r);
    for (const [w, d, x] of [[0.6, 4, -1.3], [0.6, 4, 1.3], [2.2, 0.6, 0]]) box(IL_PAD[0] + x, 0.055, IL_PAD[1], w, 0.01, d, MATS.ilYel); }
  // 燈塔:白塔紅環、外走廊、燈室、圓頂
  { const [x, z] = IL_LIGHT, H = 20;
    cyl(x, 0, z, 3.4, 2.6, H, MATS.ilWhite, 28); round(x, z, 3.4, H);
    for (const y of [4, 10, 16]) cyl(x, y, z, 3.4 - y * 0.04 + 0.04, 3.4 - (y + 2) * 0.04 + 0.04, 2, MATS.ilRed, 28);
    cyl(x, H, z, 3.6, 3.6, 0.3, MATS.ilDark, 28);
    for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; line([x + Math.cos(a) * 3.5, H + 0.3, z + Math.sin(a) * 3.5], [x + Math.cos(a) * 3.5, H + 1.3, z + Math.sin(a) * 3.5], 0.04, MATS.ilDark); }
    rfHoop(DECOR, x, H + 1.3, z, 3.5, 0.05, MATS.ilDark, 28).rotation.x = Math.PI / 2;
    cyl(x, H + 0.3, z, 1.9, 1.9, 2.4, warm, 16); cyl(x, H + 2.7, z, 2.1, 0.4, 1.4, MATS.ilRed, 16);
    box(x + 2.62, 1.2, z, 0.1, 2.4, 1.2, MATS.ilWood); sign(x + 2.9, 3, z, Math.PI / 2, '鷺嶼燈塔', 'EGRET ISLET LIGHT', 3.2); }
  // 看守室 (石屋,西側開門)
  holeWall('x', 24, -72, -58, [[-66, -64, 1.0, 2.2]], 3.4, 'wall2', 0.35); holeWall('x', 34, -72, -58, [[-66, -63, 1.0, 2.2]], 3.4, 'wall2', 0.35);
  holeWall('z', -72, 24, 34, [[27, 31, 0, 2.6]], 3.4, 'wall2', 0.35); holeWall('z', -58, 24, 34, [[28, 30, 1.0, 2.2]], 3.4, 'wall2', 0.35);
  ilRoof(-72, 24, -58, 34, 3.4, roofM, box);
  sign(-72.2, 3.0, 29, -Math.PI / 2, '燈塔看守室', 'KEEPER\'S HOUSE', 2.8);
  addBlock(-59.6, 30, -58.4, 33.4, 1.8, 'ilWood', 0); box(-60.5, 0.4, 25.2, 2.4, 0.8, 0.9, MATS.ilWood);
  pointLights([[-65, 3, 29]], 0xffd9a0, 1.2, 10);
  // 山頂的石欄、長椅、碎石
  for (let x = -96; x < -58; x += 4) { box(x, 0.5, 61.4, 0.35, 1, 0.35, MATS.ilWhite); line([x, 0.85, 61.4], [x + 4, 0.85, 61.4], 0.05, MATS.ilDark); }
  for (const [x, z, s] of [[-94, 24, 1.6], [-60, 44, 1.2], [-96, 58, 2.0], [-76, 23, 1.0], [-58, 58, 1.4]]) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), MATS.ilDark); m.position.set(x, s * 0.5, z); m.rotation.set(srand(), srand(), 0); DECOR.add(m); solid(x - s * 0.7, z - s * 0.7, x + s * 0.7, z + s * 0.7, s); }
  cratesAt([[-95, 34, 1.2], [-93.7, 34, 1.0], [-62, 60, 1.2]]);
  sign(-78, 2.6, 19.6, 0, '漁村', 'FISHING VILLAGE ▼', 3.4);

  // ===== 1 漁村:一排排斜屋頂的民房,主街直通坑道口 =====
  flat(-69, -7, 58, 46, quay, 0.025, 8, 6);
  const house = (x1, z1, x2, z2, h, k, door) => {
    solid(x1, z1, x2, z2, h + 1);
    box((x1 + x2) / 2, h / 2, (z1 + z2) / 2, x2 - x1, h, z2 - z1, walls[k % 4]);
    ilRoof(x1, z1, x2, z2, h, k % 2 ? roofM : roofB, box);
    for (const [f, X, a, b] of [['-z', z1, x1, x2], ['+z', z2, x1, x2], ['-x', x1, z1, z2], ['+x', x2, z1, z2]]) {
      for (let p = a + 2; p < b - 1.5; p += 3.5) { if (f === door && Math.abs(p - (a + b) / 2) < 1.6) continue; addWindow(f, X, p, 1.8); }
      if (f === door) addDoor(f, X, (a + b) / 2, 1.3, 2.2);
    }
  };
  house(-97, 4, -87, 12, 3.6, 0, '-z'); house(-72, 5, -62, 13, 3.8, 1, '-z'); house(-56, 6, -46, 13, 3.4, 2, '-z');
  house(-97, -16, -87, -7, 3.6, 3, '+z'); house(-81, -14, -71, -7, 3.4, 0, '+z'); house(-97, -28.5, -86, -21, 3.2, 1, '+x');
  // 漁會 (南側大棚,北面開門)
  holeWall('x', -16, -62, -44, [[-56, -50, 0, 2.9]], 4.2, 'concrete', 0.4); holeWall('z', -62, -30, -16, [], 4.2, 'concrete', 0.4); holeWall('z', -44, -30, -16, [[-24, -20, 0, 2.7]], 4.2, 'concrete', 0.4);
  slab(-62.2, -30, -43.8, -15.8, 4.5, 0.25, 'concrete');
  sign(-53, 3.6, -15.75, 0, '鷺嶼漁會', 'FISHERMEN\'S ASSOCIATION', 4.2);
  pointLights([[-53, 3.8, -23]], 0xffd9a0, 1.4, 14);
  for (const [x, z] of [[-60, -27], [-46, -27]]) { addBlock(x - 1, z - 0.6, x + 1, z + 0.6, 1.0, 'ilWood', 0); }
  // 曬魚架、漁網、翻過來的小船
  for (const [x, z] of [[-88, -1], [-64, 15], [-46, -3]]) { for (const s of [-1.6, 1.6]) line([x + s, 0, z], [x + s, 2, z], 0.05, MATS.ilWood); for (let k = 0; k < 3; k++) line([x - 1.6, 1.3 + k * 0.3, z], [x + 1.6, 1.3 + k * 0.3, z], 0.02, MATS.ilDark); }
  ilBoat(-80, 0.6, -24, 0.3, MATS.ilWhite, MATS.ilRed, box); solid(-84, -26, -76, -22, 1.4);
  ilBoat(-66, 0.6, -26, -0.2, MATS.ilTarp, MATS.ilWhite, box); solid(-70, -28, -62, -24, 1.4);
  cratesAt([[-60, 14, 1.2], [-58.8, 14, 1.0], [-96, -4, 1.2], [-42, 12, 1.2], [-44, -28, 1.0]]); addCar(-90, -19, 0.1);
  for (const [x, z] of [[-86, 2], [-66, -4], [-46, 4]]) { line([x, 0, z], [x, 4.2, z], 0.07, MATS.ilDark); box(x, 4.2, z + 0.4, 0.3, 0.2, 0.8, cold); }
  pointLights([[-86, 4, 2], [-66, 4, -4], [-46, 4, 4]], 0xd6f0ff, 1.1, 14);
  sign(-40.3, 3.2, -2, -Math.PI / 2, '舊坑道', 'OLD MINE ▶', 3.4);

  // ===== 2 舊坑道:木頭支架、礦車軌道、吊燈 =====
  slab(-34, -8, 30, 4, 5.0, 0.4, 'concrete'); slab(-10, 4, 6, 14, 4.4, 0.4, 'concrete'); slab(10, -18, 22, -8, 4.4, 0.4, 'concrete');
  flat(-2, -2, 64, 12, rock, 4.58, 12, 2).rotation.x = Math.PI / 2;
  for (let x = -32; x <= 28; x += 6) {
    for (const z of [-7.7, 3.7]) { addBlock(x - 0.17, z - 0.17, x + 0.17, z + 0.17, 4.6, 'ilWood', 0); }
    box(x, 4.45, -2, 0.36, 0.3, 11.8, MATS.ilWood);
    if ((x + 32) % 12 === 0) { line([x, 4.3, -2], [x, 3.6, -2], 0.015, MATS.ilDark); box(x, 3.55, -2, 0.16, 0.2, 0.16, warm); }
  }
  const dirt = rfPaint('ilDirt', 256, 256, c => { c.fillStyle = '#3a342c'; c.fillRect(0, 0, 256, 256); noise(c, 256, 256, 5000, '#5a503f55', '#1c181355'); }, false, { roughness: 1 });
  flat(-2, -2, 64, 12, dirt, 0.04, 16, 3); flat(-2, 9, 16, 10, dirt, 0.04, 4, 3); flat(16, -13, 12, 10, dirt, 0.04, 3, 3);
  for (const z of [-2.55, -1.45]) line([-33, 0.12, z], [30, 0.12, z], 0.05, MATS.ilSteel);
  for (let x = -33; x < 30; x += 0.8) box(x, 0.05, -2, 0.18, 0.08, 1.7, MATS.ilWood);
  pointLights([[-26, 3.5, -2], [-8, 3.5, -2], [10, 3.5, -2], [26, 3.5, -2], [-2, 3.5, 10]], 0xffb070, 1.7, 13);
  // 休息洞:桌椅、錄音機;支坑:崩落的碎石
  addBlock(-4, 9, 0, 11, 0.9, 'ilWood', 0); box(-2, 1.0, 10, 0.5, 0.3, 0.4, MATS.ilDark); box(-2.3, 1.2, 10, 0.1, 0.1, 0.1, red);
  for (const [x, z, s] of [[18, -16, 1.4], [12, -15, 1.0], [20, -12, 0.9], [14, -17, 1.2]]) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), MATS.ilDark); m.position.set(x, s * 0.4, z); DECOR.add(m); }
  cratesAt([[-30, 3, 1.0], [24, -7, 1.2], [4, 12.5, 1.0]]);
  sign(29.7, 3.2, -6.5, -Math.PI / 2, '海纜登陸站', 'CABLE STATION ▶', 3.2);

  // ===== 3 海纜登陸站 =====
  flat(67, 0, 62, 60, quay, 0.025, 8, 8);
  holeWall('z', 44, -14, 8, [[-6, 0, 0, 2.9]], 5, 'concrete', 0.4); holeWall('z', 70, -14, 8, [[-4, 2, 0, 2.9]], 5, 'concrete', 0.4);
  holeWall('x', -14, 44, 70, [[56, 62, 0, 2.9]], 5, 'concrete', 0.4); holeWall('x', 8, 44, 70, [[52, 55, 1.2, 2.6], [60, 63, 1.2, 2.6]], 5, 'concrete', 0.4);
  slab(43.8, -14.2, 70.2, 8.2, 5.3, 0.3, 'concrete');
  box(57, 5.5, -3, 26.6, 0.2, 22.6, roofB);
  for (const x of [48, 52, 62, 66]) { addBlock(x - 0.8, 5.6, x + 0.8, 7.6, 2.2, 'ilRack', 0); for (let y = 0.4; y < 2; y += 0.3) box(x, y, 5.58, 1.4, 0.04, 0.02, y % 0.6 < 0.3 ? green : cold); }
  for (const [x, z, r] of [[48, -12.5, 0], [66, -12.5, 0]]) { addBlock(x - 1.8, z - 0.6, x + 1.8, z + 0.6, 1.0, 'ilDark', 0); const s = rfFace(DECOR, x, 1.7, z - 0.05, 3, 1.4, screen); s.rotation.y = r; }
  pointLights([[50, 4.6, -8], [64, 4.6, -8], [50, 4.6, 3], [64, 4.6, 3]], 0xd6f0ff, 1.3, 15);
  sign(43.75, 3.9, -8, -Math.PI / 2, '海纜登陸站', 'SUBSEA CABLE STATION', 4.4);
  // 海纜:從機房東門拉到纜井,再往東沉進海裡
  line([70.4, 0.25, -1], [80, 0.25, -1], 0.24, MATS.ilCable); line([80, 0.25, -1], [80, 0.25, -26], 0.24, MATS.ilCable);
  line([80, 0.25, -26], [97.6, 0.25, -26], 0.24, MATS.ilCable); line([70.4, 0.18, 1], [97.6, 0.18, 1], 0.16, MATS.ilCable);
  // 纜井:水泥井口、黃色護欄
  box(80, 0.04, -27, 5, 0.06, 4, MATS.ilDark);
  for (const [a, b] of [[[77.5, -29], [82.5, -29]], [[77.5, -25], [82.5, -25]], [[77.5, -29], [77.5, -25]], [[82.5, -29], [82.5, -25]]]) line([a[0], 1, a[1]], [b[0], 1, b[1]], 0.05, MATS.ilYel);
  for (const [x, z] of [[77.5, -29], [82.5, -29], [77.5, -25], [82.5, -25]]) line([x, 0, z], [x, 1.05, z], 0.06, MATS.ilYel);
  sign(80, 2.2, -24.9, 0, '纜井', 'CABLE VAULT · DANGER', 3);
  // 天線桅杆、油槽、貨櫃
  { const x = 88, z = 18; for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { line([x + sx * 2, 0, z + sz * 2], [x + sx * 0.3, 24, z + sz * 0.3], 0.1, MATS.ilRed); solid(x + sx * 2 - 0.3, z + sz * 2 - 0.3, x + sx * 2 + 0.3, z + sz * 2 + 0.3, 3); } box(x, 24.5, z, 0.4, 0.4, 0.4, red); }
  cyl(42, 0, 20, 3, 3, 4.5, MATS.ilWhite, 22); round(42, 20, 3, 4.5);
  container(56, 24, true); container(94, -10, false); container(94, -10, false, 1); addCar(78, 14, 1.4);
  cratesAt([[46, 26, 1.2], [47.3, 26, 1.0], [96, 28, 1.2], [38, -28, 1.2], [92, -28, 1.0]]);
  pointLights([[60, 5, -22], [88, 5, 6]], 0xd6f0ff, 1.1, 16);
  sign(80, 2.6, -29.2, Math.PI, '檢疫站', 'QUARANTINE ▼', 3.2);

  // ===== 4 檢疫站:整區屋頂下的大廳、隔簾、病床、兩端的掃描台 =====
  slab(38, -62, 98, -36, 5.0, 0.3, 'concrete');
  flat(68, -49, 60, 26, quay, 0.025, 6, 3);
  const tiles = rfPaint('ilCeil', 256, 256, c => { c.fillStyle = '#c9cec8'; c.fillRect(0, 0, 256, 256); for (let k = 0; k < 256; k += 64) { c.fillStyle = '#8e948e'; c.fillRect(k, 0, 2, 256); c.fillRect(0, k, 256, 2); } noise(c, 256, 256, 1500, '#ffffff30', '#40403a20'); }, false, { roughness: 0.9, emissive: 0x3a3c3a });
  flat(68, -49, 60, 26, tiles, 4.68, 15, 6.5).rotation.x = Math.PI / 2; flat(57, -3, 26, 22, tiles, 4.98, 6.5, 5.5).rotation.x = Math.PI / 2; flat(-53, -23, 18, 14, tiles, 4.23, 4.5, 3.5).rotation.x = Math.PI / 2;
  holeWall('z', 60, -62, -36, [[-56, -42, 0, 3.0]], 5, 'concrete', 0.3); holeWall('z', 76, -62, -36, [[-56, -42, 0, 3.0]], 5, 'concrete', 0.3);
  for (const x of [66, 70]) for (let z = -60; z < -38; z += 4.5) { const c = rfFace(DECOR, x, 1.3, z, 3.6, 2.6, curtain); c.rotation.y = Math.PI / 2; line([x, 2.65, z - 1.8], [x, 2.65, z + 1.8], 0.02, MATS.ilSteel); }
  for (const [x, z] of [[84, -40], [88, -40], [92, -40], [84, -60], [88, -60], [92, -60], [48, -60], [52, -60]]) { addBlock(x - 0.5, z - 1, x + 0.5, z + 1, 0.6, 'ilBed', 0); box(x, 0.68, z - 0.7, 0.8, 0.12, 0.4, MATS.ilWhite); }
  for (const [x, z] of [[45, -50], [93, -50]]) {
    box(x, 0.06, z, 2.4, 0.1, 2.4, MATS.ilDark); const r = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.05, 32), green); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.12, z); DECOR.add(r);
    for (const s of [-1, 1]) line([x + s * 1.2, 0, z - 1.2], [x + s * 1.2, 3, z - 1.2], 0.06, MATS.ilSteel);
    line([x - 1.2, 3, z - 1.2], [x + 1.2, 3, z - 1.2], 0.06, MATS.ilSteel); box(x, 2.6, z - 1.2, 1.6, 0.3, 0.12, cold);
  }
  sign(45, 3.6, -46.5, Math.PI, '西掃描台', 'SCANNER WEST', 2.4); sign(93, 3.6, -46.5, Math.PI, '東掃描台', 'SCANNER EAST', 2.4);
  pointLights([[46, 4.6, -44], [56, 4.6, -52], [68, 4.6, -49], [84, 4.6, -44], [92, 4.6, -54]], 0xe8f6ff, 1.25, 16);
  for (const [x, z] of [[46, -44], [56, -52], [68, -49], [84, -44], [92, -54]]) box(x, 4.82, z, 2.4, 0.06, 0.4, cold);
  sign(38.1, 3.4, -50, -Math.PI / 2, '碼頭', 'PIER ◀', 2.4);

  // ===== 5 南碼頭:倉庫、漁船、繫纜樁、霧笛台 =====
  flat(-16, -53, 96, 26, quay, 0.03, 12, 4);
  const shed = (x1, z1, x2, z2, h) => { addBlock(x1, z1, x2, z2, h, 'ilRack', 0, { noCollide: true, ao: false }); solid(x1, z1, x2, z2, h + 0.5); for (const [f, X, a, b] of [['-z', z1, x1, x2], ['+z', z2, x1, x2], ['-x', x1, z1, z2], ['+x', x2, z1, z2]]) { const g = wallGroup(f, X, (a + b) / 2, 0); rfFace(g, 0, h / 2, 0.04, b - a, h, tin, (b - a) / 4, 1); } ilRoof(x1, z1, x2, z2, h, roofB, box); };
  shed(-56, -52, -42, -44, 4.2); shed(-4, -50, 10, -43, 4.2); shed(14, -62, 26, -56, 3.6);
  ilBoat(-34, 0.6, -50, Math.PI / 2, MATS.ilWhite, MATS.ilTarp, box); solid(-36, -54, -32, -46, 1.4);
  for (let x = -60; x <= 30; x += 6) if (Math.abs(x + 10) > 4) bollard(x, -65.2);
  for (const [x, z] of [[-48, -60], [-24, -44], [6, -58], [22, -46]]) { line([x, 0, z], [x, 4.2, z], 0.07, MATS.ilDark); box(x, 4.2, z + 0.4, 0.3, 0.2, 0.8, warm); }
  pointLights([[-48, 4, -60], [-24, 4, -44], [6, 4, -58], [22, 4, -46]], 0xffd9a0, 1.2, 15);
  // 霧笛台
  { const x = -15, z = -63.5; addBlock(x - 1, z - 1, x + 1, z + 1, 1.0, 'concrete', 0); line([x, 1, z], [x, 3.4, z], 0.12, MATS.ilYel);
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.7, 1.6, 16, 1, true), MATS.ilRed); horn.rotation.x = Math.PI / 2; horn.position.set(x, 3.6, z - 0.6); DECOR.add(horn);
    sign(x, 1.6, z + 1.05, 0, '霧笛', 'FOG HORN', 1.8); }
  sign(-10, 2.4, -66.2, 0, '南碼頭', 'SOUTH PIER · LAUNCH', 3.4);
  cratesAt([[-60, -42, 1.2], [-58.7, -42, 1.0], [28, -42, 1.2], [-30, -64, 1.0], [12, -46, 1.2]]); container(-20, -44, true);
  // 霧裡的長汐艦 (遠景剪影)
  { const sh = MATS.ilShip || (MATS.ilShip = new THREE.MeshBasicMaterial({ color: 0x55636a })); box(30, 4, -170, 110, 8, 16, sh); box(40, 11, -170, 34, 8, 12, sh); box(44, 20, -170, 4, 12, 4, sh); box(-10, 9, -170, 10, 4, 10, sh); }
}
// 斜屋頂 (屋脊沿長邊),順便補兩面山牆
function ilRoof(x1, z1, x2, z2, h, mat, box) {
  const alongX = x2 - x1 >= z2 - z1, L = alongX ? x2 - x1 : z2 - z1, S = alongX ? z2 - z1 : x2 - x1, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
  const g = new THREE.Group(); g.position.set(cx, h, cz); g.rotation.y = alongX ? 0 : Math.PI / 2; DECOR.add(g);
  const a = 0.48, half = S / 2 + 0.35, len = half / Math.cos(a), rise = (S / 2) * Math.tan(a);
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(L + 0.6, 0.16, len), mat); m.rotation.x = s * a; m.position.set(0, rise / 2 + 0.05, s * half / 2); m.castShadow = true; g.add(m); }
  const sh = new THREE.Shape([new THREE.Vector2(-S / 2, 0), new THREE.Vector2(S / 2, 0), new THREE.Vector2(0, rise)]);
  const gab = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: L - 0.1, bevelEnabled: false }), MATS.ilDark || mat);
  gab.rotation.y = Math.PI / 2; gab.position.set(-(L - 0.1) / 2, 0, 0); g.add(gab);
}
// 小漁船 (放在岸上當掩體)
function ilBoat(x, y, z, ry, hull, trim, box) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; DECOR.add(g);
  const b = (w, h, d, m, px, py, pz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(px, py, pz); o.castShadow = true; g.add(o); return o; };
  b(6.4, 1.1, 2.6, hull, 0, 0, 0); b(6.5, 0.18, 2.7, trim, 0, 0.5, 0);
  const sh = new THREE.Shape([new THREE.Vector2(-1.3, 0), new THREE.Vector2(1.3, 0), new THREE.Vector2(0, 1.8)]);
  const bow = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 1.1, bevelEnabled: false }), hull); bow.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); bow.position.set(3.2, 0.55, 0); g.add(bow);
  b(1.8, 1.2, 1.8, MATS.ilWhite, -1.2, 1.1, 0); b(1.9, 0.12, 1.9, trim, -1.2, 1.76, 0);
  for (const s of [-1, 1]) b(0.3, 0.6, 0.3, MATS.ilDark, s * 2, -0.75, 0);
}

// 會動的佈景:放人下來就飛走的直升機、燈塔的旋轉光束、最後的霧笛
function isletScene() {
  const root = campaignGroup(scene), heli = zmHeliMesh(false), st = { t0: 0, horn: 0 };
  heli.position.set(IL_PAD[0], 3.2, IL_PAD[1]); heli.rotation.y = 0.6;
  const beamGeo = new THREE.ConeGeometry(7, 70, 20, 1, true); beamGeo.translate(0, -35, 0); beamGeo.rotateZ(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Group(); beam.position.set(IL_LIGHT[0], 21.6, IL_LIGHT[1]); root.add(beam);
  for (const s of [0, Math.PI]) { const m = new THREE.Mesh(beamGeo, beamMat); m.rotation.y = s; beam.add(m); }
  return { root, shade: 0.97, animate(t) {
    beam.rotation.y = t * 0.55;
    if (heli.visible) {
      heli.userData.rotor.rotation.y = t * 26; heli.userData.tr.rotation.x = t * 40;
      if (zmCine()) { st.t0 = 0; heli.position.y = 3.2 + Math.sin(t * 2) * 0.12; }
      else {
        const k = t - (st.t0 = st.t0 || t), u = Math.max(0, k - 2.5);
        heli.position.set(IL_PAD[0] - u * u * 0.8, 3.2 + Math.min(50, u * u * 0.9), IL_PAD[1] + u * u * 0.9); heli.rotation.x = -0.14 * Math.min(1, u);
        if (k > 16) heli.visible = false;
      }
      if (t > (st.s || 0) && nearCam(heli.position, 140)) { st.s = t + 1.05; Snd.play('zRotor', { pos: heli.position.clone(), vol: 1, range: 60, curve: 0.9 }); }
    }
    // 拉響霧笛後,每隔幾秒鳴一次
    if (ZM.finEnd && ZM.stage === ZM.pts.length - 1 && !ZM.heli && t > st.horn) { st.horn = t + 7; Snd.play('zAlarm', { vol: 0.9, rate: 0.3, rev: 0.6 }); }
  } };
}
