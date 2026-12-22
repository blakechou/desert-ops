'use strict';
// ======================================================================
//  雲嶺水庫 (屍潮求生第十一章專用,344 × 230 m,上下兩層)
//   山谷 (地面 0 m):坍方山路 → 溪橋 → 茶村老街 → 林務站 → 纜車山下站
//   壩頂 (22 m):纜車壩頂站 → 大壩 → 管理站、取水塔 → 溢洪道 → 東岸廣場、發電廠、閘控室 → 雲頂纜車
//  兩層的步行區在平面上不重疊;中間是大壩的斜面,只有纜車上得去
//  新機制:搭纜車 (cable)、洩洪 (flood)
// ======================================================================
const YL_UP = 22, YL_CH = 18, YL_RIV = -2.6, YL_LAKE = 20.7;
const YL_SPILL = [62, 82];                       // 溢洪道 (壩頂) 與溪谷 (山谷) 的東西範圍
const YL_CAR = { x: -130, z0: 108, z1: -12, x2: -137.5 };   // 纜車:山下站、壩頂站的停靠點
const YL_END = [164, 0], YL_END_Z = 4.6;
const YL_RIDE = 46, YL_STOP = [18, 27];          // 全程秒數、中途停電的時段
const YL_FLUSH = { lead: 1.4, dur: 3.6, cd: 20 };
const ylUpper = z => z < 38;

MAPDEFS.yunling = {
  name: '滿水位', sub: '雲嶺水庫', zmOnly: true, navStep: 2,
  walk: [
    // ---- 山谷 ----
    [92, 136, 156, 150],     // 坍方的山路 (起點)
    [104, 112, 114, 136],    // 往壩頂的路 (被土石埋住)
    [54, 138, 92, 148],      // 溪橋
    [-150, 138, 54, 148],    // 村口大路
    [-20, 48, -12, 166],     // 茶村老街
    [-64, 48, -56, 166],     // 竹巷
    [-104, 66, -98, 166],    // 林務站前路
    [20, 56, 26, 160],       // 東巷
    [48, 48, 56, 160],       // 溪邊步道
    [-150, 158, 56, 166],    // 茶園路
    [-104, 100, 56, 106],    // 廟前路
    [-104, 66, 56, 73],      // 上村路
    [-64, 48, 56, 54],       // 壩下步道
    [-52, 106, -24, 134],    // 雲嶺宮廟埕
    [-52, 73, -24, 97],      // 茶園
    [-12, 110, 6, 126],      // 雲嶺茶行 (室內)
    [30, 76, 46, 96],        // 製茶廠後院
    [-94, 76, -72, 94],      // 林務站 (室內)
    [-98, 82, -94, 88],
    [-150, 100, -104, 134],  // 纜車山下站
    [-124, 134, -112, 138],
    // ---- 壩頂 ----
    [-152, -34, -110, 8],    // 纜車壩頂站
    [-110, -2, 48, 8],       // 大壩壩頂
    [-32, 8, 2, 20],         // 壩頂管理站
    [-64, -34, -58, -2],     // 往取水塔的步橋
    [-72, -50, -50, -34],    // 取水塔
    [48, -4, 96, 10],        // 溢洪道 (兩側樓梯、中間 18 m 的洩槽)
    [88, -16, 110, 22],      // 東岸廣場、閘控室
    [110, -4, 158, 6],       // 東岸道路
    [112, -34, 146, -12],    // 發電廠 (室內)
    [126, -12, 132, -4],
    [102, 22, 110, 34], [110, 26, 156, 34], [148, 6, 156, 26],   // 山邊環道
    [116, 10, 140, 22], [124, 6, 130, 10],                       // 員工停車場
    [158, -8, 172, 8],       // 雲頂纜車站
  ],
  layout: { x0: -164, z0: -56, w: 344, h: 230, sx: [-110, 48, 62, 82, 88, 172], sz: [-2, 8, 10, 36, 40] },
  bounds: { minX: -162, maxX: 178, minZ: -54, maxZ: 172 },
  navBase: (x, z) => ylUpper(z) ? YL_UP : 0,
  blockH: (x1, z1, w, h, H0) => ylBlock(x1, z1, w, h, H0),
  sites: { A: { x1: -52, z1: 106, x2: -24, z2: 134, plant: [-38, 120] }, B: { x1: 88, z1: -4, x2: 110, z2: 20, plant: [98, 8] } },
  spawn: { T: { x: 122, z: 143 }, CT: { x: 98, z: 8 } }, hostages: [], hostageRoom: [122, 143], rescue: { x: 98, z: 8, r: 8 },
  pts: { tsp: [122, 143], ctsp: [98, 8], A: [-38, 120], B: [98, 8] },
  zmRoute: [[122, 143], [-3, 118], [-83, 85], [-112, 124], [-121, 110], [-15, 13], [-61, -42], [129, -17], [97, -9]],
  zmTruck: { E: YL_END.slice() },
  zmSpot: { key: [[-83, 90.4], [-61, -46.4]], cable: [-122.4, 103.6], flood: [92.6, -9.4], truck: [168.6, -2.6] },
  zmGuns: [{ x: 91.4, z: 15, y: YL_UP + 1.2, yaw: Math.PI / 2 }],
  zmCoop: { sync: [[119, -21], [129, -21], [139, -21]] },
  zmCoopTxt: { sync: { title: '三機併聯', hint: '三部水輪發電機要同時運轉才推得動洩洪閘門。每部機組都要有人按 E 顧著，累積 24 秒。', tag: ['一號機', '二號機', '三號機'], use: '啟動機組並顧著', need: 24 } },
  zmGates: [{ r: [46.6, -2, 47.4, 8, 3.6], y: YL_UP, at: 6 }],
  zmSpawnBlock: n => ylSpawnBlock(n),
  zmLocked: (x, z) => ylUpper(z),                    // 保險絲只會出現在山谷
  zmBarrels: [
    [96, 148], [150, 138], [60, 139.5], [40, 146], [12, 139.5], [-17, 154], [-14, 132], [-60, 128], [-61, 60], [-50, 131], [-26, 108],
    [22, 118], [24, 72], [50, 84], [53, 52], [-100, 118], [-99, 72], [-88, 146], [-140, 140], [-146, 130], [-110, 102], [44, 78],
    [-148, 4], [-114, -30], [-92, 6], [-70, 0], [-34, 6], [8, 0], [28, 6], [-70, -48],
    [51, 8], [90, 20], [107, 20], [120, 4], [140, -2], [114, -32], [144, -14], [150, 30], [118, 32], [138, 20], [118, 12],
  ],
  zmLore: [
    { p: [72, 143], r: 8, t: [['江予', '溪水只剩這麼一點……上游的水全被水庫擋住了。抬頭看，那就是壩體。']] },
    { p: [-16, 104], r: 8, t: [['江予', '紅燈籠還亮著。有人在牠們來之前，正準備辦廟會。']] },
    { p: [-38, 120], r: 9, t: [['廣播', '（廟口喇叭）「各位鄉親，水庫一切正常。請留在家裡，等待通知。」'], ['江予', '……這段錄音，三天沒有停過。']] },
    { p: [-3, 118], r: 5, t: [['江予', '（茶行帳本）「老魏沒下來拿茶葉，第三天了。壩頂的電話也沒人接。」']] },
    { p: [-70, 3], r: 9, t: [['江予', '你們看水面，再五十公分就要越過壩頂了。沒有人在放水。']] },
    { p: [30, 3], r: 8, t: [['江予', '前面柵門後面就是溢洪道。乾的時候可以走過去，放水的時候……千萬不要站在裡面。']] },
    { p: [72, 3], r: 9, t: [['江予', '左手邊那三扇閘門後面，是整座水庫。走快一點。']] },
    { p: [129, 16], r: 8, t: [['江予', '員工停車場。車都還在，人一個都沒走。']] },
  ],
  zmCinePan: [[139.5, 1.5, 145.6], [133, 3.2, 139.4], [100, 5, 141.5], [148, 1.5, 142.2]],
  noDecor: (x, z) => ylUpper(z) || (x > 56 && x < 90) || (x < -104 && z < 136) || x > 90,
  noCity: true,
  theme: { tex: { wall: 'wall_town', wall2: 'wall_brick', ground: 'ground_asphalt', concrete: 'concrete', crate: 'crate', container: 'container' },
    albedo: { wall: 0.5, wall2: 0.42, concrete: 0.46 }, sun: 0xe8ecf0, sunI: 1.6, hemi: [0xb4c4cc, 0x5c6654, 0.8], fog: 0x8d9ba0, fogD: 0.0036, sunDir: [-0.5, 0.5, 0.5] },
  build: buildYunling,
};

// 第十一章:山路坍方,只能穿過茶村搭纜車上水庫;把水放掉,把整個山谷的屍群一起沖走
const ZM_CHAPTER_11 = {
  map: 'yunling', atmos: 'map', cineT: 'sea', near: true, gate: true, shock: true, hot: true, parked: true, bruteAt: 5, ease: 0.76, next: null, tbc: true,
  tag: '第十一章', name: '滿水位', start: '雲嶺山路', end: ['truck', '雲頂纜車站'], win: '登上雲頂',
  route: [['cp', '雲嶺茶行'], ['key', '林務工作站'], ['fuse', '山下站配電箱'], ['cable', '纜車山下站'], ['cp', '壩頂管理站'], ['key', '取水塔'], ['sync', '水力發電廠'], ['flood', '洩洪閘控室']],
  open: [['江予', '前面整片山坡都滑下來了，軍卡過不去。無線電先關掉，誰叫都不要回。'], ['江予', '山谷裡有條纜車，可以上到水庫壩頂。壩頂還有另一條，通到山頂的氣象站。'], ['江予', '……剛剛那聲巨響把整個村子都吵醒了。準備！']],
  story: [null,
    { goal: '過溪橋進茶村，到老街的雲嶺茶行補給', done: ['雲嶺茶行', '牆上的公告：「纜車停駛。機房鑰匙由林務工作站保管。」'],
      talk: [['江予', '村子的廣播一直在放同一段話。聽起來像真人，但是換氣的地方每次都一樣。'], ['江予', '林務站在村子西邊，穿過廟埕就到。']] },
    { goal: '到村子西邊的林務工作站，拿纜車機房鑰匙', act: '拿走纜車機房鑰匙', done: ['纜車機房鑰匙', '值班日誌：「山下站的保險絲又被拔走了。拔的人說，不要讓任何東西上去。」'],
      talk: [['江予', '有人故意讓纜車停下來。保險絲應該還丟在村子裡，找三條。']] },
    { goal: '到纜車山下站，找三條保險絲裝進配電箱', done: ['纜車站有電了', '控制台的燈亮了。壩頂那頭的紅燈，也跟著閃了兩下。'],
      talk: [['江予', '你們看到了嗎？壩頂有燈在閃。兩下，停，兩下。上面還有人！'], ['守壩人', '（閃燈）· ·　（江予：他說，不要用無線電，牠在學。）']] },
    { goal: '拉下運轉桿啟動纜車，守到車廂升壓完成', act: '拉下運轉桿', on: ['纜車開始升壓!', '還要 {s} 秒 — 馬達聲把整個村子的屍群都引過來了!'], off: ['可以上車了!', '所有人進車廂 — 到齊就發車'],
      talk: [['江予', '這台馬達比廟會還吵。守住月台，別讓牠們擠進車廂！']] },
    { goal: '沿著壩頂往東，到管理站補給', done: ['壩頂管理站', '水位表：滿水位 245.0 m，目前 244.5 m。', '#a6d8ff'],
      talk: [['江予', '再不放水，水會從壩頂翻過去，整座壩都撐不住。'], ['江予', '洩洪閘要鑰匙，鑰匙掛在取水塔。就是湖中間那座。']] },
    { goal: '走過步橋，到湖中的取水塔拿洩洪閘鑰匙', act: '拿走洩洪閘鑰匙', done: ['洩洪閘鑰匙', '守壩人魏伯的日誌，最後一頁停在三天前。溢洪道的柵門打開了。', '#ffb06a'],
      talk: [['江予', '這是魏伯的日誌……「牠學會我的燈號了。」日期是三天前。'], ['江予', '那剛才在壩頂閃燈的，是誰？'], ['守壩人', '（廣播）「小心走。溢洪道是乾的，我幫你們開門了。」']] },
    { goal: '穿過溢洪道到東岸發電廠，併聯三部發電機', done: ['三機併聯完成', '洩洪閘門有電了。閘控室就在廣場旁邊。'],
      talk: [['守壩人', '（廣播）「很好。把水放掉吧。放得越乾淨越好。」'], ['江予', '不管他是誰，這件事我們本來就要做。山谷裡的屍群正沿著壩頂追過來。']] },
    { goal: '到閘控室開啟洩洪閘 — 先派人上機槍台', act: '開啟洩洪閘', off: ['洩洪閘全開!', '整座水庫衝下山谷 · {next}'],
      talk: [['江予', '全開要九十秒，但是拉桿可以先放一小股。等牠們走進溢洪道，再拉！']], offTalk: [['江予', '……整個茶村都不見了。'], ['守壩人', '（廣播）「謝謝你們。水退了，我就能上去了。」'], ['江予', '上纜車。現在就走！']] },
    { goal: '到東岸盡頭啟動雲頂纜車，守到可以出發', act: '啟動雲頂纜車' },
  ],
  truckTxt: { name: '雲頂纜車', on: ['雲頂纜車啟動了!', '絞盤要 {s} 秒才能把鋼索拉緊 — 山上的屍群全下來了!'], hold: '鋼索拉緊中 {s} 秒 — 守住纜車!',
    board: '纜車可以走了!所有活著的隊友快上車', ready: ['可以出發了!', '所有活著的隊友快到纜車旁 (黃圈) 上車 — 30 秒後就出發'], outro: '纜車升進雲裡。腳下的水庫一公尺一公尺往下降，露出了湖底的屋頂…' },
  cine: ['14:20　雲嶺山路坍方。軍卡在最後一個彎道停了下來。', '「往回走就是澄灣。往上走，要先過水庫。」'],
  intro: '穿過茶村搭纜車上水庫。拿到鑰匙、併聯發電機，把整座水庫的水放進山谷。',
};

// ---- 不能走的格子:山谷是房子,壩頂是山壁或看不見的護欄 ----
function ylBlock(x1, z1, w, h, H0) {
  BLOCK_Y = 0; ylMats();
  const x2 = x1 + w, z2 = z1 + h, none = () => { BLOCK_Y = -60; return 0.05; };
  const guard = (a, b, c, d) => boxes.push({ min: { x: a, y: 0, z: b }, max: { x: c, y: YL_UP + 1.3, z: d }, mat: 'concrete' });
  if (z1 < 36) {
    if (x1 < -110) { if (z1 >= 8) { if (z1 < 10) guard(x1, 8, x2, 8.6); return none(); } ylCliff(x1, z1, x2, z2); return none(); }
    if (x1 >= 172 && z1 >= -2 && z2 <= 10) { guard(172, z1, 172.6, z2); return none(); }
    if (x1 >= 88) { ylCliff(x1, z1, x2, z2); return none(); }
    guard(x1, z1, x2, z2); return none();
  }
  if (z1 < 40) return none();
  if (x1 >= YL_SPILL[0] && x2 <= YL_SPILL[1]) { boxes.push({ min: { x: x1, y: 0, z: z1 }, max: { x: x2, y: 1.6, z: z2 }, mat: 'concrete' }); return none(); }
  if (x1 < -110 && z1 < 100) { boxes.push({ min: { x: x1, y: 0, z: Math.max(z1, 98) }, max: { x: x2, y: 1.5, z: z2 }, mat: 'concrete' }); return none(); }
  if (x1 >= 82 || (x1 < -104 && x2 <= -104)) { ylCliff(x1, z1, x2, z2, 0); return none(); }
  return Math.min(H0, 4.2 + (Math.abs(x1 * 7 + z1 * 13) % 10) * 0.38);
}
function ylCliff(x1, z1, x2, z2, base = YL_UP) {
  const k = Math.abs(x1 * 3.7 + z1 * 5.3) % 3;
  addBlock(x1, z1, x2, z2, base + 3.4 + k, 'ylRock', 0); addBlock(x1 - 0.12, z1 - 0.12, x2 + 0.12, z2 + 0.12, 0.35, 'ylGrassy', base + 3.2 + k, { ao: false, noCollide: true });
  // 山壁上的樹 (只種在靠近邊緣的地方)
  const n = Math.min(5, Math.ceil((x2 - x1) * (z2 - z1) / 70));
  if (Math.min(x2 - x1, z2 - z1) > 2) for (let i = 0; i < n; i++) foliTree(srange(x1 + 1, x2 - 1), base + 3.3 + k, srange(z1 + 1, z2 - 1), srange(6, 10), srand() < 0.7 ? 'pine' : 'oak');
}
function ylMats() {
  if (MATS.ylRock && MATS.ylDam) return;
  TEXSCALE.ylRock = 9; TEXSCALE.ylGrassy = 3.4; TEXSCALE.ylDam = 9; TEXSCALE.ylPlank = 2.4;
  // 岩壁、草地用實拍材質 (沒載到就用單色)
  const ph = (k, id, col, o) => {
    const m = MATS[k] = std(Object.assign({ color: col, roughness: 0.95 }, o, { tint: undefined }));
    if (location.protocol !== 'file:') PH.loadSet(id).then(ok => { if (!ok) return; m.map = PH.t(id, 'diff'); m.normalMap = PH.t(id, 'nor'); m.color.set((o && o.tint) || 0xffffff); m.needsUpdate = true; });
  };
  ph('ylRock', 'cliff_side', 0x5a5a4e, { tint: 0x8f9a98 }); ph('ylGrassy', 'leafy_grass', 0x47552f, { tint: 0xa3b586 }); ph('ylSoil', 'brown_mud_leaves_01', 0x5a4c3a); ph('ylHill', 'leafy_grass', 0x47552f, { vertexColors: true }); ph('ylCobble', 'cobblestone_floor_04', 0x7a786c, { roughness: 0.85 });
  rfPaint('ylDam', 512, 512, c => {
    c.fillStyle = '#8b8b84'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { c.fillStyle = i % 2 ? '#ffffff12' : '#1c1c1812'; c.fillRect(srand() * 512, srand() * 512, 2 + srand() * 5, 1 + srand() * 4); }
    for (let y = 0; y < 512; y += 85) { c.fillStyle = '#4e4e4870'; c.fillRect(0, y, 512, 3); c.fillStyle = '#ffffff18'; c.fillRect(0, y + 3, 512, 2); }
    for (let x = 0; x < 512; x += 256) { c.fillStyle = '#4e4e4880'; c.fillRect(x, 0, 3, 512); }
    for (let i = 0; i < 46; i++) { const x = srand() * 512, y = Math.floor(srand() * 6) * 85, L = 60 + srand() * 190, g = c.createLinearGradient(0, y, 0, y + L); g.addColorStop(0, i % 3 ? '#2e332a66' : '#c9c6b84c'); g.addColorStop(1, '#2e332a00'); c.fillStyle = g; c.fillRect(x, y, 3 + srand() * 14, L); }
  }, false, { roughness: 0.93 });
}
// 這一章不生殭屍的地方:還沒搭纜車 → 只在山谷;搭上來之後 → 只在壩頂;洩洪時只從西邊來
function ylSpawnBlock(n) {
  const C = ZM.cable, F = ZM.flood; if (!C) return false;
  if (C.ph === 3) return true;
  const up = ylUpper(n.z);
  if (C.ph < 3) return up || (C.ph && n.x < -124 && n.z < 114);
  if (!up || n.x < -124) return true;
  if (F && F.full) return n.x < 90;
  if (zyFloodRun()) return n.x > 54;
  return n.x > 46 && zmZoneOpen() < 1;
}

// 纜車的路線:s 是 0~1 的進度
const ylCarPos = (u, x = YL_CAR.x) => new V3(x, YL_UP * u + 8 * Math.sin(Math.PI * u) + 0.04, YL_CAR.z0 + (YL_CAR.z1 - YL_CAR.z0) * u);
function ylCarU(k) {
  const [a, b] = YL_STOP, e = q => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); };
  return k < a ? 0.5 * e(k / a) : k < b ? 0.5 : 0.5 + 0.5 * e((k - b) / (YL_RIDE - b));
}

function buildYunling() {
  BLOCK_Y = 0; ylMats(); MAPDEFS.yunling.noMount = true;
  const M = (k, o) => MATS[k] || (MATS[k] = std(o)), U = YL_UP;
  M('ylSteel', { color: 0x77827f, metalness: 0.6, roughness: 0.45 }); M('ylDark', { color: 0x23282a, metalness: 0.4, roughness: 0.7 }); M('ylRed', { color: 0x8f2c22, roughness: 0.55, metalness: 0.2 });
  M('ylWhite', { color: 0xd6d5cb, roughness: 0.65 }); M('ylYel', { color: 0xd2a02c, roughness: 0.55, metalness: 0.2 }); M('ylWood', { color: 0x5b432e, roughness: 0.85 }); M('ylGreen', { color: 0x3c5c50, roughness: 0.6, metalness: 0.25 });
  M('ylConc', { color: 0x8d8c85, roughness: 0.92 }); M('ylGlass', { color: 0x22343a, metalness: 0.7, roughness: 0.15 }); M('ylTile', { color: 0x4a3a34, roughness: 0.8 }); M('ylEarth', { color: 0x5a4632, roughness: 1 });
  M('ylBlue', { color: 0x37607a, roughness: 0.5, metalness: 0.35 });
  const glow = (k, c, o) => MATS[k] || (MATS[k] = new THREE.MeshBasicMaterial(Object.assign({ color: c }, o)));
  const warm = glow('ylWarm', 0xffdca8), lantern = glow('ylLantern', 0xe8442a), greenL = glow('ylLampG', 0x56ff9a), redL = glow('ylLampR', 0xff3a20);
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const box = (x, y, z, w, h, d, m) => { const o = new THREE.Mesh(unit, m); o.scale.set(w, h, d); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const cyl = (x, y, z, r0, r1, h, m, seg = 20) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; DECOR.add(o); return o; };
  const line = (a, b, r, m = MATS.ylSteel) => rod(DECOR, new V3(...a), new V3(...b), r, m);
  const solid = (x1, z1, x2, z2, y, h, m = 'metal') => boxes.push({ min: { x: x1, y, z: z1 }, max: { x: x2, y: y + h, z: z2 }, mat: m });
  const flat = (x, z, w, d, m, y = 0.01, u = 1, v = 1) => { const p = rfFace(DECOR, x, y, z, w, d, m, u, v); p.rotation.x = -Math.PI / 2; p.receiveShadow = true; return p; };
  const up = f => { BLOCK_Y = U; f(); BLOCK_Y = 0; };
  const lift = (f, y = U) => { const n = DECOR.children.length, k = boxes.length; f(); for (let i = n; i < DECOR.children.length; i++) DECOR.children[i].position.y += y; for (let i = k; i < boxes.length; i++) { boxes[i].min.y += y; boxes[i].max.y += y; } };
  const noise = (c, n, a, b) => { for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(srand() * 512, srand() * 512, 2 + srand() * 3, 2 + srand() * 2); } };
  const sign = (x, y, z, ry, title, en, w = 4, bg = '#24382e', bar = '#d9a63a') => {
    const mat = rfPaint('ylSign' + title, 768, 180, c => {
      c.fillStyle = bg; c.fillRect(0, 0, 768, 180); c.fillStyle = bar; c.fillRect(0, 160, 768, 20);
      c.fillStyle = '#fff6e0'; c.font = 'bold 76px sans-serif'; c.fillText(title, 32, 92, 704); c.font = 'bold 34px sans-serif'; c.fillStyle = '#cbd6c8'; c.fillText(en, 34, 144, 704);
    }, true);
    const p = rfFace(DECOR, x, y, z, w, w * 180 / 768, mat); p.rotation.y = ry; return p;
  };
  const rail = (x1, z1, x2, z2, y = 0) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / 2.4)); line([x1, y + 1.05, z1], [x2, y + 1.05, z2], 0.04); line([x1, y + 0.55, z1], [x2, y + 0.55, z2], 0.03); for (let i = 0; i <= n; i++) { const t = i / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t; line([x, y, z], [x, y + 1.1, z], 0.035); } };
  // 斜面 (壩體下游面、山腳):上緣 (yT,zT) → 下緣 (yB,zB)
  const slope = (x1, x2, zT, yT, zB, yB, mat, scale = 9) => {
    const L = Math.hypot(yT - yB, zB - zT), g = new THREE.BufferGeometry(), n = new V3(0, zB - zT, yT - yB).normalize();
    g.setAttribute('position', new THREE.Float32BufferAttribute([x1, yT, zT, x1, yB, zB, x2, yB, zB, x1, yT, zT, x2, yB, zB, x2, yT, zT], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([].concat(...Array(6).fill([n.x, n.y, n.z])), 3));
    const a = x1 / scale, b = x2 / scale, v = L / scale; g.setAttribute('uv', new THREE.Float32BufferAttribute([a, v, a, 0, b, 0, a, v, b, 0, b, v], 2));
    const o = new THREE.Mesh(g, mat); o.receiveShadow = true; DECOR.add(o); return o;
  };
  // 有門有窗的房子:牆 (含門洞) + 屋頂;door = [邊, 起, 迄, 高]
  const house = (x1, z1, x2, z2, H, mat, holes, roof = 'concrete') => {
    const T = 0.3, side = (n, a, b, mk) => { let p = a; for (const [, q0, q1, y0, y1] of holes.filter(h => h[0] === n).sort((p, q) => p[1] - q[1])) { if (q0 > p) mk(p, q0, 0, H); if (y0 > 0) mk(q0, q1, 0, y0); if (y1 < H) mk(q0, q1, y1, H); p = q1; } if (b > p) mk(p, b, 0, H); };
    side('n', x1, x2, (a, b, y0, y1) => addBlock(a, z1, b, z1 + T, y1 - y0, mat, y0)); side('s', x1, x2, (a, b, y0, y1) => addBlock(a, z2 - T, b, z2, y1 - y0, mat, y0));
    side('w', z1, z2, (a, b, y0, y1) => addBlock(x1, a, x1 + T, b, y1 - y0, mat, y0)); side('e', z1, z2, (a, b, y0, y1) => addBlock(x2 - T, a, x2, b, y1 - y0, mat, y0));
    slab(x1 - 0.4, z1 - 0.4, x2 + 0.4, z2 + 0.4, H + 0.3, 0.3, roof);
  };

  // ---- 手繪材質 ----
  const asphalt = rfPaint('ylAsph', 512, 512, c => {
    c.fillStyle = '#4b4c4a'; c.fillRect(0, 0, 512, 512); noise(c, 14000, '#ffffff10', '#00000018');
    for (let i = 0; i < 24; i++) { c.strokeStyle = '#2a2c2880'; c.lineWidth = 1 + srand() * 2; c.beginPath(); let x = srand() * 512, y = srand() * 512; c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (srand() - 0.5) * 60; y += (srand() - 0.5) * 60; c.lineTo(x, y); } c.stroke(); }
    for (let i = 0; i < 30; i++) { c.fillStyle = '#4a553018'; c.beginPath(); c.arc(srand() * 512, srand() * 512, 10 + srand() * 34, 0, TAU); c.fill(); }
  }, false, { roughness: 0.78 });
  const stone = rfPaint('ylStone', 512, 512, c => {
    c.fillStyle = '#3e3f3a'; c.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) for (let x = -64; x < 512; x += 96) { const q = 98 + srand() * 34 | 0; c.fillStyle = `rgb(${q},${q - 3},${q - 12})`; c.fillRect(x + (y / 64 % 2) * 48 + 2, y + 2, 92, 60); }
    noise(c, 9000, '#ffffff14', '#1c1c1420'); for (let i = 0; i < 60; i++) { c.fillStyle = '#4c5c3426'; c.beginPath(); c.arc(srand() * 512, srand() * 512, 6 + srand() * 24, 0, TAU); c.fill(); }
  }, false, { roughness: 0.85 });
  const grass = MATS.ylGrassy;
  const crest = rfPaint('ylCrest', 512, 512, c => {
    c.fillStyle = '#5c5d59'; c.fillRect(0, 0, 512, 512); noise(c, 13000, '#ffffff12', '#0000001c');
    c.fillStyle = '#d9d4c0'; c.fillRect(0, 40, 512, 6); c.fillRect(0, 466, 512, 6); c.fillStyle = '#d2a836'; for (let x = 0; x < 512; x += 128) c.fillRect(x, 253, 70, 6);
    c.fillStyle = '#3a3b38'; c.fillRect(0, 0, 4, 512);
  }, false, { roughness: 0.8 });
  const lake = rfPaint('ylLake', 512, 512, c => {
    c.fillStyle = '#23423f'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4200; i++) { const x = srand() * 512, y = srand() * 512, w = 2 + srand() * 44; c.fillStyle = i % 12 ? (i % 2 ? '#152c2a70' : '#5e857c3a') : '#b8d2c848'; c.fillRect(x, y, w, 1.5); c.fillRect(x - 512, y, w, 1.5); }
  }, false, { roughness: 0.18, metalness: 0.3 });

  // ===== 地面 =====
  flat(-51, 105, 226, 138, asphalt, 0.004, 56, 34); flat(131, 105, 98, 138, asphalt, 0.004, 24, 34);     // 溪谷兩岸 (溪在 62~82)
  for (const [x, z, w, d] of [[-16, 107, 8, 118], [-60, 107, 8, 118], [23, 108, 6, 104], [-24, 103, 160, 6], [-38, 120, 28, 28], [-101, 116, 6, 100]]) flat(x, z, w, d, x === -38 ? stone : MATS.ylCobble, 0.008, w / 4, d / 4);
  flat(-38, 85, 28, 24, grass, 0.01, 7, 6); flat(-137, 68, 54, 64, grass, 0.006, 16, 19); flat(-4, 51, 120, 6, grass, 0.009, 30, 1.5); flat(38, 86, 16, 20, stone, 0.01, 4, 5); flat(109, 124, 10, 24, asphalt, 0.012, 2, 5);
  // 溪谷:石砌堤岸、溪床、淺淺的水 (場景會讓它漲起來)
  flat(72, 107, 20, 134, MATS.ylSoil, YL_RIV - 0.5, 6, 34);
  for (const [x, ry] of [[62, Math.PI / 2], [82, -Math.PI / 2]]) { const p = rfFace(DECOR, x, YL_RIV / 2 - 0.2, 107, 134, -YL_RIV + 0.6, stone, 32, 0.8); p.rotation.y = ry; }
  { const s = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), MATS.ylRock, 150), o = new THREE.Object3D(); for (let i = 0; i < 150; i++) { const r = 0.3 + srand() * srand() * 1.7; o.position.set(srange(63, 81), YL_RIV - 0.4 + r * 0.2, srange(42, 172)); o.rotation.set(srand() * 3, srand() * 3, srand() * 3); o.scale.set(r * 1.3, r * 0.7, r); o.updateMatrix(); s.setMatrixAt(i, o.matrix); } s.castShadow = s.receiveShadow = true; scene.add(s); }
  for (const x of [61.7, 82.3]) { rail(x, 42, x, 137.4); rail(x, 148.6, x, 172); }
  // 溪橋
  box(72, -0.45, 143, 21, 0.9, 11, MATS.ylConc); flat(72, 143, 21, 10, asphalt, 0.014, 5, 2.4); for (const z of [137.7, 148.3]) { box(72, 0.5, z, 21, 1.0, 0.35, MATS.ylRed); solid(61, z - 0.2, 83, z + 0.2, 0, 1.6, 'concrete'); }
  for (const x of [67, 77]) box(x, -1.8, 143, 1.2, 2.6, 9, MATS.ylConc);
  sign(60.6, 2.4, 149.2, -Math.PI / 2, '雲嶺橋', 'YUNLING BRIDGE', 2.6);

  // ===== 坍方的山路 (起點):土石、軍卡停在後面 =====
  {
    const n = 90, s = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), MATS.ylRock, n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const r = 0.4 + srand() * 1.7, q = srand(); o.position.set(srange(103, 115), q * 3.2, 113 + srand() * 12 + q * -3); o.rotation.set(srand() * 3, srand() * 3, srand() * 3); o.scale.set(r * 1.2, r * 0.8, r); o.updateMatrix(); s.setMatrixAt(i, o.matrix); } s.castShadow = s.receiveShadow = true; scene.add(s);
    solid(103.5, 112, 114.5, 123.5, 0, 5, 'concrete'); const e = box(109, 0.6, 116, 11, 4.4, 10, MATS.ylEarth); e.rotation.x = 0.35;
    for (const [x, z, a] of [[106, 124, 0.5], [112, 122, -0.8]]) { const t = cyl(x, 0.2, z, 0.28, 0.2, 7, MATS.ylWood, 9); t.rotation.set(1.2, a, 0.4); t.position.y = 1.6; }
    sign(103, 2.6, 135.9, 0, '往 雲嶺水庫 ↑', 'YUNLING RESERVOIR 1.2 KM', 4); for (const x of [105, 113]) { box(x, 0.55, 128, 1.8, 0.5, 0.12, MATS.ylYel); for (const q of [-0.7, 0.7]) line([x + q, 0, 128], [x + q, 0.9, 128], 0.04, MATS.ylDark); }
    solid(141.2, 140.9, 150.6, 143.6, 0, 2.6, 'metal');   // 軍卡 (場景裡會動)
    addCar(98, 139, 0.2); cratesAt([[134, 148.6, 1.2], [135.3, 148.6, 1.1], [93.4, 147.6, 1.2]]); addSandbags(100, 146, 104, 147); addSandbags(117, 137, 121, 138);
  }
  // ===== 村子:車、攤子、燈籠 =====
  addCar(40, 141, Math.PI / 2 + 0.1); addCar(14, 145, -Math.PI / 2); addCar(-40, 141.5, Math.PI / 2 - 0.3); addCar(-80, 145, -Math.PI / 2 + 0.1); addCar(-16, 86, 0.2); addCar(-60, 92, Math.PI); addCar(23, 90, 0.05); addCar(52, 118, 0.1); addCar(-128, 141, Math.PI / 2); addCar(-16, 156, 0.1);
  addCar(38, 69, Math.PI / 2 + 0.2); addCar(-78, 69.5, -Math.PI / 2); addCar(-60, 152, 0.15); addCar(-96, 162, Math.PI / 2); addCar(10, 162, -Math.PI / 2 + 0.2); addCar(40, 51, Math.PI / 2);
  cratesAt([[-13, 74.5, 1.1], [-19, 128, 1.2], [-57, 112, 1.2], [21, 128, 1.1], [54.6, 98, 1.2], [54.6, 96.8, 1.1], [31.4, 95, 1.2], [44.6, 95, 1.2], [44.6, 93.8, 1.2], [-63, 76, 1.2], [-103, 130, 1.2]]);
  addSandbags(-20, 98, -17, 98.9); addSandbags(-64, 136, -60, 136.9); addSandbags(48, 134, 51.5, 134.9);
  for (const [x1, z1, x2, z2, n] of [[-20, 62, -12, 62, 4], [-20, 78, -12, 78, 4], [-20, 94, -12, 94, 4], [-20, 130, -12, 130, 4], [-20, 152, -12, 152, 4], [-64, 84, -56, 84, 4], [-64, 116, -56, 116, 4], [-52, 110, -24, 110, 9], [-52, 126, -24, 126, 9], [20, 84, 26, 84, 3], [20, 114, 26, 114, 3]]) {
    let p = null; for (let i = 0; i <= n; i++) { const t = i / n, q = [x1 + (x2 - x1) * t, 5.2 - Math.sin(t * Math.PI) * 0.9, z1 + (z2 - z1) * t]; if (p) line(p, q, 0.012, MATS.ylDark); if (i && i < n) { const L = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 9), lantern); L.scale.y = 0.86; L.position.set(q[0], q[1] - 0.34, q[2]); DECOR.add(L); box(q[0], q[1] - 0.1, q[2], 0.16, 0.06, 0.16, MATS.ylYel); box(q[0], q[1] - 0.6, q[2], 0.14, 0.06, 0.14, MATS.ylYel); } p = q; }
  }
  // 雲嶺宮:廟埕、香爐、有翹角的廟門
  {
    addBlock(-46, 107, -30, 112, 0.5, 'concrete'); for (const x of [-45, -41, -35, -31]) { addBlock(x - 0.3, 111, x + 0.3, 111.6, 4, 'concrete', 0.5); cyl(x, 0.5, 111.3, 0.36, 0.36, 4, MATS.ylRed, 14); }
    addBlock(-46, 107, -30, 107.6, 4.4, 'wall2', 0.5); box(-38, 4.8, 109.4, 17.4, 0.4, 6, MATS.ylRed);
    for (const s of [-1, 1]) { const r = box(-38, 5.7, 109.4 + s * 1.75, 18.6, 0.22, 4.1, MATS.ylTile); r.rotation.x = s * 0.42; for (const e of [-1, 1]) { const k = box(-38 + e * 9.4, 6.75, 109.4, 1.8, 0.22, 0.4, MATS.ylYel); k.rotation.z = e * 0.5; } }
    box(-38, 6.6, 109.4, 18.2, 0.4, 0.4, MATS.ylYel); sign(-38, 4.0, 111.72, 0, '雲嶺宮', 'YUNLING TEMPLE', 4.4, '#6a1c14', '#e8c23a');
    cyl(-38, 0, 118, 0.9, 1.1, 1.2, MATS.ylYel, 18); solid(-39, 117, -37, 119, 0, 1.3); for (const e of [-1.2, 1.2]) line([-38 + e, 0.8, 118], [-38 + e, 1.6, 118], 0.07, MATS.ylYel);
    for (const [x, z] of [[-48, 130], [-44, 130], [-28, 130], [-28, 122]]) { addBlock(x - 1.2, z - 0.5, x + 1.2, z + 0.5, 0.95, 'crate'); for (const e of [-1.1, 1.1]) line([x + e, 0, z], [x + e, 2.4, z], 0.04, MATS.ylDark); box(x, 2.45, z, 2.9, 0.07, 2, x < -45 ? MATS.ylRed : MATS.ylGreen).rotation.x = 0.12; }
    line([-51, 0, 133], [-51, 5, 133], 0.06, MATS.ylDark); box(-51, 4.8, 132.6, 0.5, 0.4, 0.6, MATS.ylSteel);
    pointLights([[-38, 3.8, 113.5]], 0xffa060, 1.6, 16);
  }
  // 茶園:一排排茶樹
  for (let i = 0; i < 6; i++) { const z = 76 + i * 3.8; for (const [a, b] of [[-50.5, -40.5], [-37, -26]]) { foliHedge(a, z, b, z, -0.15, 0.95); solid(a, z - 0.5, b, z + 0.5, 0, 0.85, 'crate'); } }
  // 雲嶺茶行 (室內)
  {
    addBlock(-12, 110, -11.7, 114.5, 3.6, 'wall2'); addBlock(-12, 121.5, -11.7, 126, 3.6, 'wall2'); addBlock(-12, 114.5, -11.7, 121.5, 0.9, 'wall2', 2.7); slab(-12.3, 110, 6, 126, 3.9, 0.3, 'concrete');
    sign(-12.1, 3.3, 118, -Math.PI / 2, '雲嶺茶行', 'YUNLING TEA HOUSE', 5, '#5a2a1a'); pointLights([[-3, 3.2, 118]], 0xffd8a0, 1.5, 15);
    addBlock(-1, 112, 0, 118, 1.05, 'crate'); for (const z of [110.6, 125.4]) for (let i = 0; i < 3; i++) { const x = -8 + i * 4.6; addBlock(x - 1.5, z - 0.35, x + 1.5, z + 0.35, 2.3, 'crate'); for (let k = 0; k < 12; k++) cyl(x - 1.2 + k % 4 * 0.8, 0.5 + (k / 4 | 0) * 0.7, z + (z < 118 ? 0.42 : -0.42), 0.15, 0.15, 0.34, [MATS.ylRed, MATS.ylGreen, MATS.ylYel][k % 3], 10); }
    cyl(-5.5, 0, 121.5, 0.7, 0.7, 0.75, MATS.ylWood, 16); solid(-6.1, 120.9, -4.9, 122.1, 0, 0.75, 'crate');
  }
  // 製茶廠後院:竹篩
  for (let i = 0; i < 4; i++) { const x = 34 + (i % 2) * 7, z = 81 + (i >> 1) * 7; addBlock(x - 1.4, z - 0.6, x + 1.4, z + 0.6, 1.0, 'crate'); for (const e of [-0.7, 0.7]) cyl(x + e, 1.02, z, 0.55, 0.6, 0.08, MATS.ylYel, 18); }
  sign(38, 3.4, 76.05, 0, '雲嶺製茶廠', 'TEA FACTORY', 4.6, '#2c4a2c');
  // 林務工作站 (室內)
  {
    house(-94, 76, -72, 94, 3.6, 'wall', [['w', 82, 88, 0, 2.7]]); sign(-94.1, 3.2, 85, -Math.PI / 2, '林務工作站', 'FORESTRY STATION', 4.4, '#1f4a34'); pointLights([[-83, 3.1, 85]], 0xffe2b0, 1.4, 15);
    addBlock(-86, 90.8, -80, 92, 1.0, 'crate'); addBlock(-80, 78, -76, 79, 2.1, 'container'); addBlock(-91, 77, -87, 77.8, 2.2, 'crate'); addBlock(-79, 84, -76, 86, 0.85, 'crate');
    box(-83, 2.0, 93.62, 4.6, 1.8, 0.06, MATS.ylDark).material = rfPaint('ylMap', 512, 200, c => { c.fillStyle = '#d8d2b4'; c.fillRect(0, 0, 512, 200); c.strokeStyle = '#6a8a54'; for (let i = 0; i < 9; i++) { c.lineWidth = 2; c.beginPath(); c.ellipse(140, 100, 20 + i * 20, 12 + i * 12, 0.3, 0, TAU); c.stroke(); } c.fillStyle = '#4a86a8'; c.beginPath(); c.ellipse(380, 70, 90, 40, 0.2, 0, TAU); c.fill(); c.fillStyle = '#8a2a1c'; c.font = 'bold 24px sans-serif'; c.fillText('雲嶺水庫', 330, 76); c.fillRect(300, 120, 150, 6); c.fillText('纜車', 210, 170); }, true);
  }
  // ===== 纜車山下站 =====
  const dock = (y, name, en) => {   // 停靠位:三面矮欄 (東側上車)、棚架、鋼架
    const zc = y ? YL_CAR.z1 : YL_CAR.z0;
    for (const x of [YL_CAR.x, YL_CAR.x2]) { const w = 2.05, d = 3; solid(x - w - 0.15, zc - d, x - w + 0.05, zc + d, y, 1.15); solid(x - w, zc - d - 0.1, x + w, zc - d + 0.1, y, 1.15); solid(x - w, zc + d - 0.1, x + w, zc + d + 0.1, y, 1.15); if (x === YL_CAR.x2) solid(x + w - 0.1, zc - d, x + w + 0.1, zc + d, y, 1.15); rail(x - w - 0.05, zc - d, x - w - 0.05, zc + d, y); rail(x - w, zc + d, x + w, zc + d, y); }
    for (const x of [-141, -127.2]) for (const z of [zc - 3.6, zc + 5]) { box(x, y + 4.6, z, 0.45, 9.2, 0.45, MATS.ylGreen); solid(x - 0.25, z - 0.25, x + 0.25, z + 0.25, y, 5); }
    box(-134, y + 9.3, zc + 0.8, 17, 0.35, 12, MATS.ylGreen); box(-134, y + 8.7, zc + 6.7, 17, 1.0, 0.2, MATS.ylYel);
    for (const x of [YL_CAR.x, YL_CAR.x2]) { const w = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.16, 8, 28), MATS.ylSteel); w.position.set(x, y + 6.6, zc + (y ? -5.4 : 5.4)); w.rotation.y = Math.PI / 2; DECOR.add(w); box(x, y + 6.6, zc + (y ? -5.4 : 5.4), 0.3, 2.8, 0.14, MATS.ylDark); }
    sign(-134, y + 8.7, zc + 6.83, 0, name, en, 7.4, '#1d3a4a', '#e0662c');
  };
  dock(0, '雲嶺纜車　山下站', 'YUNLING ROPEWAY · VALLEY');
  {
    flat(-127, 117, 46, 34, stone, 0.012, 11, 8); house(-112, 104, -105, 112, 3.2, 'wall2', [['w', 106.5, 109.5, 0, 2.5]]); sign(-112.1, 2.9, 108, -Math.PI / 2, '機房', 'WINCH ROOM', 2.4);
    addBlock(-148, 126, -142, 130, 2.8, 'wall2'); sign(-145, 2.3, 125.95, Math.PI, '售票處', 'TICKETS', 3); for (const x of [-138, -132, -126]) { addBlock(x - 1.3, 127.6, x + 1.3, 128.2, 0.5, 'crate'); }
    for (const z of [115.5, 119]) { rail(-124, z, -117, z); solid(-124, z - 0.1, -117, z + 0.1, 0, 1.1); }
    pointLights([[-123, 5.4, 112]], 0xffe8c0, 1.7, 20); addCar(-140, 121, 0.4); cratesAt([[-106, 131, 1.2], [-107.3, 131, 1.2], [-147, 113, 1.2]]); addSandbags(-119, 130, -115, 131);
  }
  // 纜車經過的山坡、鐵塔
  slope(-164, -110, 8, U - 0.4, 38, 0, MATS.ylRock, 7); for (let i = 0; i < 22; i++) { const t = srand(), z = 12 + t * 82, y = z < 38 ? (U - 0.4) * (38 - z) / 30 : 0; let x = srange(-162, -112); if (x > -143 && x < -124) x = srand() < 0.5 ? -146 - srand() * 14 : -122 + srand() * 9; foliTree(x, y - 0.2, z, srange(7, 11), srand() < 0.6 ? 'pine' : 'oak'); }
  for (const x of [-143, -124.6]) { for (const e of [-1, 1]) line([x, 0, 62 + e * 2], [x, 30.4, 62 + e * 0.5], 0.16, MATS.ylGreen); for (let y = 4; y < 29; y += 4) line([x, y, 62 - 1.8 + y * 0.045], [x, y + 3, 62 + 1.7 - y * 0.045], 0.05, MATS.ylGreen); }
  box(-133.8, 30.5, 62, 19.6, 0.7, 1.2, MATS.ylGreen);
  for (const x of [YL_CAR.x, YL_CAR.x2]) { let p = null; for (let i = 0; i <= 28; i++) { const q = ylCarPos(i / 28, x), a = [x, q.y + 6.3, q.z]; if (p) { line(p, a, 0.035, MATS.ylDark); } p = a; } }

  // ===== 大壩 =====
  addBlock(-110, -2, 48, 8, U, 'ylDam'); addBlock(-32, 8, 2, 20, U, 'ylDam'); addBlock(-156, -36, -110, 8, U, 'ylDam'); addBlock(48, -4, 56, 10, U, 'ylDam');
  addBlock(-64, -34, -58, -2, 0.7, 'concrete', U - 0.7); addBlock(-72, -50, -50, -34, 6, 'ylDam', U - 6); for (const [x, z] of [[-61, -14], [-61, -26]]) box(x, 16, z, 1.4, 11, 2.4, MATS.ylConc);
  addBlock(88, -36, 176, 36, U, 'ylRock');
  slope(-110, 62, 8, U - 0.5, 40, 0, MATS.ylDam); slope(82, 180, 36, U, 44, 0, MATS.ylRock, 7);
  for (let x = -104; x < 60; x += 14) { const b = box(x, U / 2 - 0.2, 24.2, 0.7, 39, 1.0, MATS.ylDam); b.rotation.x = Math.atan2(32, U); }        // 下游面的扶壁
  flat(-31, 3, 158, 10, crest, U + 0.012, 24, 1); flat(-131, -13, 42, 42, stone, U + 0.012, 10, 10); flat(-15, 14, 34, 12, stone, U + 0.012, 8, 3); flat(-61, -18, 6, 32, MATS.ylConc, U + 0.012); flat(52, 3, 8, 14, stone, U + 0.014, 2, 3.5);
  flat(99, 3, 22, 38, stone, U + 0.012, 5, 9); flat(134, 1, 48, 10, asphalt, U + 0.014, 12, 2.5); flat(165, 0, 14, 16, stone, U + 0.012, 3.5, 4); flat(129, 30, 54, 8, asphalt, U + 0.014, 13, 2); flat(152, 16, 8, 20, asphalt, U + 0.014, 2, 5); flat(128, 16, 24, 12, asphalt, U + 0.014, 6, 3); flat(127, 8, 6, 4, asphalt, U + 0.014);
  // 矮牆、欄杆 (真正擋人的是護欄方塊)
  for (const [x1, z1, x2, z2] of [[-110, -2.2, -64, -2.2], [-58, -2.2, 48, -2.2], [-110, 8.2, -32, 8.2], [2, 8.2, 48, 8.2], [-32, 20.2, 2, 20.2], [48, -4.2, 56, -4.2], [48, 10.2, 56, 10.2]]) { box((x1 + x2) / 2, U + 0.45, z1, x2 - x1, 0.9, 0.34, MATS.ylConc); box((x1 + x2) / 2, U + 0.95, z1, x2 - x1, 0.1, 0.46, MATS.ylWhite); }
  for (const [x1, z1, x2, z2] of [[-64.1, -34, -64.1, -2], [-57.9, -34, -57.9, -2], [-72, -50.1, -50, -50.1], [-72.1, -50, -72.1, -34], [-49.9, -50, -49.9, -34], [-72, -33.9, -64, -33.9], [-58, -33.9, -50, -33.9], [-32.1, 8, -32.1, 20], [2.1, 8, 2.1, 20], [-152, 8.1, -132.4, 8.1], [-127.6, 8.1, -110, 8.1], [172.2, -2, 172.2, 2], [172.2, 7.4, 172.2, 8]]) rail(x1, z1, x2, z2, U);
  // 壩頂:路燈、車、貨櫃 (擋視線)、吊車
  for (let x = -104; x < 46; x += 18) { const z = (x / 18 | 0) % 2 ? -1.7 : 7.7, s = z < 0 ? 1 : -1; if (x > -68 && x < -54) continue; line([x, U, z], [x, U + 6.4, z], 0.07, MATS.ylDark); box(x, U + 6.45, z + s * 0.9, 0.3, 0.14, 1.9, warm); }
  lift(() => { addCar(-98, 5, Math.PI / 2 + 0.1); addCar(-78, 0.6, -Math.PI / 2); addCar(-46, 5.6, Math.PI / 2 - 0.2); addCar(14, 0.4, -Math.PI / 2 + 0.25); addCar(34, 5.6, Math.PI / 2); addCar(122, 14, 0); addCar(127, 18.6, 0.1); addCar(135, 13.4, Math.PI); addCar(142, 3.6, Math.PI / 2 + 0.1); addCar(130, 31.8, -Math.PI / 2); addCar(-120, -28, 0.3); });
  up(() => {
    container(-88, 1.6, true); container(-22, -0.6, true); container(24, 1.4, true); container(-140, -28, true); container(104, 30, false); container(144, 28, true);
    cratesAt([[-70, 6.8, 1.2], [-68.8, 6.8, 1.2], [-6, -1.2, 1.2], [42, 6.6, 1.2], [42, 5.4, 1.2], [-114, 4, 1.2], [-114, 5.2, 1.1], [-52, -47, 1.2], [-52, -45.8, 1.2], [108.6, 12, 1.2], [118, -2.6, 1.2], [154.6, 18, 1.2], [153.4, 28, 1.2]]);
    addSandbags(-40, 1, -39, 5); addSandbags(4, 3, 5, 7.4); addSandbags(-104, -1.6, -103, 2); addSandbags(50, 1, 51, 5);
  });
  // ---- 壩頂站 ----
  dock(U, '雲嶺纜車　壩頂站', 'YUNLING ROPEWAY · DAM CREST');
  up(() => { house(-124, -34, -112, -24, 3.3, 'wall2', [['s', -120, -116, 0, 2.6]]); addBlock(-146, 2, -142, 6, 2.8, 'wall2'); });
  sign(-118, U + 3.0, -23.9, 0, '壩頂機房', 'WINCH ROOM', 3); pointLights([[-123, U + 5, -12]], 0xffe8c0, 1.6, 20);
  // ---- 壩頂管理站 (補給) ----
  up(() => { house(-32, 8.4, 2, 20, 3.5, 'wall', [['n', -19, -11, 0, 2.8], ['n', -30, -23, 1, 2.5], ['n', -7, 0, 1, 2.5], ['s', -28, -20, 1, 2.6], ['s', -10, -2, 1, 2.6]]); addBlock(-30, 17.6, -21, 18.8, 1.0, 'crate'); addBlock(-6, 17.6, 0, 18.6, 1.0, 'crate'); addBlock(-1, 10, 0.6, 14, 2.1, 'container'); });
  sign(-15, U + 3.25, 8.3, Math.PI, '雲嶺水庫管理站', 'RESERVOIR ADMINISTRATION', 6.4, '#1d3a5a'); pointLights([[-15, U + 3, 14]], 0xffe2b0, 1.4, 16);
  box(-15, U + 2, 19.62, 5, 1.7, 0.06, MATS.ylDark).material = rfPaint('ylLevel', 512, 180, c => { c.fillStyle = '#0a1a1c'; c.fillRect(0, 0, 512, 180); c.fillStyle = '#1d6a70'; c.fillRect(20, 34, 200, 126); c.strokeStyle = '#ff5a3a'; c.lineWidth = 4; c.beginPath(); c.moveTo(12, 28); c.lineTo(230, 28); c.stroke(); c.fillStyle = '#ffcf5a'; c.font = 'bold 34px monospace'; c.fillText('水位 244.5 m', 250, 70); c.fillStyle = '#ff7a5a'; c.fillText('滿水 245.0 m', 250, 120); }, true);
  // ---- 取水塔 ----
  up(() => { house(-68, -49, -54, -39, 3.6, 'wall2', [['s', -63, -59, 0, 2.7], ['n', -66, -56, 1, 2.6], ['w', -47, -41, 1, 2.6]]); addBlock(-63, -47.6, -59, -46.8, 1.0, 'crate'); });
  sign(-61, U + 3.2, -38.9, 0, '取水塔', 'INTAKE TOWER', 3.4, '#1d3a5a'); pointLights([[-61, U + 3, -43]], 0xffd8a0, 1.4, 13); box(-61, U + 5, -44, 9, 1.8, 6, MATS.ylDam); cyl(-61, U + 5.9, -44, 0.06, 0.04, 6, MATS.ylSteel, 8);

  // ===== 溢洪道:兩側樓梯、18 m 高的乾洩槽、三扇弧形閘門 =====
  addBlock(56, -4, 88, 10, YL_CH, 'ylDam'); BLOCK_Y = YL_CH; stairs(56, -4, 62, 10, '-x', U - YL_CH); stairs(82, -4, 88, 10, '+x', U - YL_CH); BLOCK_Y = 0;
  flat(72, 3, 20, 14, MATS.ylConc, YL_CH + 0.012);
  for (const x of [62, 68.7, 75.3, 82]) { box(x, 20.6, -6.6, 1.0, 7.4, 6, MATS.ylDam); box(x, 24.5, -6.6, 1.2, 0.4, 6.4, MATS.ylConc); }
  box(72, 24.9, -8.2, 21.4, 0.5, 2.6, MATS.ylConc); rail(61.4, -6.9, 82.6, -6.9, 25.1); for (const x of [65.3, 72, 78.7]) { box(x, 25.7, -8.2, 1.6, 1.2, 1.2, MATS.ylGreen); }
  rail(62, 10.2, 82, 10.2, YL_CH); line([62, 19.6, 9.9], [82, 19.6, 9.9], 0.09, MATS.ylYel);
  slope(62, 82, 10, YL_CH, 40, YL_RIV - 0.4, MATS.ylDam); for (const x of [62, 82]) { const b = box(x, (YL_CH + YL_RIV) / 2 + 0.6, 25, 0.9, 2.6, 37, MATS.ylConc); b.rotation.x = Math.atan2(YL_CH - YL_RIV, 30); }
  sign(56.4, U + 2.6, -3.9, 0, '溢洪道　放水時禁止進入', 'SPILLWAY · KEEP OUT', 5, '#5a1c14', '#ffb02a'); sign(87.6, U + 2.6, -3.9, 0, '溢洪道　放水時禁止進入', 'SPILLWAY · KEEP OUT', 5, '#5a1c14', '#ffb02a');

  // ===== 東岸:閘控室、機槍台、廣場 =====
  up(() => {
    house(90, -15.6, 104, -5, 3.4, 'wall2', [['s', 95, 99.5, 0, 2.7], ['w', -13.5, -6.5, 1, 2.5], ['e', -13, -8, 1, 2.5]]);
    addBlock(99.5, -15, 103.4, -13.8, 1.0, 'crate'); addBlock(90, 13, 92.8, 17, 1.2, 'concrete'); stairs(92.8, 14, 95.2, 16, '-x', 1.2);
    BLOCK_Y = U + 1.2; addSandbags(90, 13, 90.4, 17, 0.5); BLOCK_Y = U; addSandbags(89, 1, 90, 5); addSandbags(89, 7.6, 90, 11); addSandbags(100, 8, 104, 9);
  });
  sign(97.2, U + 3.1, -4.9, 0, '洩洪閘控室', 'SPILLWAY GATE CONTROL', 5, '#5a1c14', '#ffb02a'); pointLights([[97, U + 3, -10]], 0xffe2b0, 1.4, 14);
  box(97, U + 2.1, -15.24, 6, 1.5, 0.06, MATS.ylDark).material = rfPaint('ylPanel', 512, 130, c => { c.fillStyle = '#0c1618'; c.fillRect(0, 0, 512, 130); for (let i = 0; i < 3; i++) { c.strokeStyle = '#4ad8c8'; c.lineWidth = 4; c.strokeRect(24 + i * 164, 18, 136, 70); c.fillStyle = '#1d6a70'; c.fillRect(28 + i * 164, 40, 128, 46); c.fillStyle = '#ffd24a'; c.font = 'bold 22px monospace'; c.fillText('GATE ' + (i + 1), 56 + i * 164, 116); } }, true);
  // ---- 發電廠 ----
  up(() => { house(112, -34, 146, -12, 5.4, 'wall', [['s', 125, 133, 0, 3.4], ['s', 115, 122, 2, 4], ['s', 136, 143, 2, 4]]); });
  for (const x of [119, 129, 139]) solid(x - 2.3, -30.3, x + 2.3, -25.7, U, 3);
  for (const x of [114, 144]) { solid(x - 1, -17, x + 1, -13.4, U, 1.9); box(x, U + 0.95, -15.2, 1.9, 1.9, 3.5, MATS.ylGreen); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { box(x + s * 0.97, U + 1, -16.5 + i * 0.86, 0.04, 1.6, 0.78, MATS.ylSteel); box(x + s * 1.0, U + 1.45, -16.5 + i * 0.86, 0.02, 0.3, 0.42, MATS.ylDark); } }
  for (const x of [119, 129, 139]) { cyl(x, U, -28, 2.3, 2.2, 1.5, MATS.ylBlue, 28); cyl(x, U + 1.5, -28, 1.7, 1.6, 1.1, MATS.ylBlue, 28); cyl(x, U + 2.6, -28, 0.5, 0.45, 0.9, MATS.ylYel, 16); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; cyl(x + Math.cos(a) * 2.05, U + 1.5, -28 + Math.sin(a) * 2.05, 0.07, 0.07, 0.14, MATS.ylSteel, 6); } }
  line([112.6, U + 4.6, -20], [145.4, U + 4.6, -20], 0.14, MATS.ylYel); box(124, U + 4.5, -20, 1.6, 0.5, 1.2, MATS.ylYel);
  sign(129, U + 4.6, -11.9, 0, '雲嶺水力發電廠', 'YUNLING HYDRO POWER STATION', 7.6, '#1d3a5a'); pointLights([[120, U + 4.6, -20], [138, U + 4.6, -20]], 0xf0f0e0, 1.6, 20);
  // ---- 雲頂纜車站 (結尾) ----
  { const [x, z0] = YL_END, z = z0 + YL_END_Z; solid(x - 2.9, z - 1.8, x + 2.9, z + 1.8, U, 2.6); for (const [a, b] of [[159.6, 2.4], [159.6, 7.4], [170.4, 7.4]]) { box(a, U + 4, b, 0.4, 8, 0.4, MATS.ylGreen); solid(a - 0.2, b - 0.2, a + 0.2, b + 0.2, U, 5); } box(165, U + 8.1, 4.8, 12, 0.35, 6.6, MATS.ylGreen); sign(158.9, U + 5.2, 0, -Math.PI / 2, '雲頂氣象站　纜車', 'SUMMIT WEATHER STATION', 6, '#1d3a4a', '#e0662c'); for (const q of [-5, 5]) line([158.9, U, q * 0.62], [158.9, U + 5.8, q * 0.62], 0.08, MATS.ylDark);
    line([156, U + 6.2, z], [172, U + 6.2, z], 0.035, MATS.ylDark); line([172, U + 6.2, z], [330, U + 6.2 + 158 * 0.62, z], 0.035, MATS.ylDark); pointLights([[164, U + 5.4, 0]], 0xffe8c0, 1.6, 18); }
  lift(() => { addPallet(114, 31); addPallet(139, 28); }); for (const [x, z] of [[109.4, 21], [116.4, 21.6], [139.6, 10.6], [157, -3.6], [111, 25.2], [147.4, 6.6]]) { line([x, U, z], [x, U + 6, z], 0.07, MATS.ylDark); box(x, U + 6.05, z, 0.6, 0.16, 0.3, warm); }
  // 山谷路燈
  for (const [x, z] of [[96, 136.4], [56.4, 137.4], [28, 137.6], [-8, 148.3], [-52, 137.6], [-90, 148.3], [-104.4, 98], [-55.6, 108], [19.6, 106.4], [47.6, 74], [-22, 65.6], [-70, 73.4]]) { line([x, 0, z], [x, 5.6, z], 0.06, MATS.ylDark); box(x, 5.65, z, 0.5, 0.16, 0.3, warm); }
  // 街上的樹、竹叢
  for (const [x, z, h] of [[-51, 107.5, 7], [-25, 133, 8], [31, 77, 7], [57.4, 60, 8], [57.6, 126, 8], [90.4, 151.6, 9], [-22, 98.4, 6]]) foliTree(x, 0, z, h, 'oak');

  // ===== 遠景:山、雲海般的杉林、水面 =====
  ylHills();
  { const L = new THREE.Group(); L.name = 'ylLake'; scene.add(L);      // 水庫 (全開洩洪後會慢慢下降)
    for (const [x, z, w, d] of [[10, -214.8, 520, 420], [-31, -3.4, 158, 2.8]]) { const s = rfFace(L, x, YL_LAKE, z, w, d, lake, w / 13, d / 13); s.rotation.x = -Math.PI / 2; s.receiveShadow = true; } }
  for (let i = 0; i < 26; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), MATS.ylYel); b.position.set(30 + i * 2.6, YL_LAKE + 0.1, -40 + Math.sin(i / 25 * Math.PI) * -14); DECOR.add(b); }
  BLOCK_Y = 0;
}
// 四周的山:一張高度場,靠近步行區的地方壓平;上面種成片的杉木
function ylHillH(x, z) {
  const d = (a, b, c, e) => Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - z, 0, z - e)), n = Math.sin(x * 0.031 + z * 0.017) * 0.5 + Math.sin(x * 0.013 - z * 0.041 + 2) * 0.5 + Math.sin(x * 0.09 + z * 0.07) * 0.18;
  const f = (q, base, k) => q <= 0 ? -60 : base + q * k + n * Math.min(q, 60) * 0.42;
  let q = d(-164, 36, 180, 174), h = f(q, -2, 0.62);
  q = d(-156, -36, 176, 40); h = q <= 0 ? -60 : Math.min(h, f(q, 20, 0.7));
  q = d(-104, -260, 118, -4); h = q <= 0 ? -60 : Math.min(h, f(q, 13, 0.62));
  if (x > 172 && Math.abs(z - 4.6) < 26) h = Math.min(h, 17 + (x - 172) * 0.42);
  return Math.min(h, 120 + n * 22);
}
function ylHills() {
  const N = game.quality === 'low' ? 64 : 104, S = 900, g = new THREE.PlaneGeometry(S, S, N, N); g.rotateX(-Math.PI / 2);
  const P = g.attributes.position, col = new Float32Array(P.count * 3), c1 = new THREE.Color(0x8a9a70).convertSRGBToLinear(), c2 = new THREE.Color(0xb0b090).convertSRGBToLinear(), c = new THREE.Color();
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i) - 20; P.setZ(i, z); P.setY(i, ylHillH(x, z)); c.copy(c1).lerp(c2, 0.5 + 0.5 * Math.sin(x * 0.11 + z * 0.07)); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, P.getX(i) / 14, P.getZ(i) / 14); }
  const m = new THREE.Mesh(g, MATS.ylHill); m.receiveShadow = true; scene.add(m);
  const tiers = [[1, 0.42, 0.12], [0.76, 0.4, 0.4], [0.48, 0.38, 0.66]].map(([r, h, y]) => new THREE.ConeGeometry(r, h, 7, 1, true).translate(0, y + h / 2 - 0.02, 0)), geo = mergeGeos(tiers); geo.deleteAttribute('color');
  const K = game.quality === 'low' ? 700 : 2400, im = new THREE.InstancedMesh(geo, MATS.ylCedar || (MATS.ylCedar = std({ color: 0xffffff, roughness: 1, flatShading: true })), K), o = new THREE.Object3D();
  let k = 0; for (let t = 0; t < K * 8 && k < K; t++) { const x = srange(-330, 330), z = srange(-330, 300), y = ylHillH(x, z); if (y < YL_LAKE + 0.5 && z < -4 || y < 1 || y > 105) continue; const h = srange(8, 15); o.position.set(x, y - 0.9, z); o.rotation.y = srand() * 3; o.scale.set(h * 0.24, h, h * 0.24); o.updateMatrix(); im.setMatrixAt(k, o.matrix); const q = srange(0.65, 1.1); im.setColorAt(k++, c.setRGB(0.045 * q, 0.085 * q, 0.05 * q)); }
  im.count = k; im.frustumCulled = false; scene.add(im);
}
