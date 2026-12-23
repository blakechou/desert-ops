'use strict';
// 屍潮街景。立面只用原有的外牆區段，所有物件由章節的 weather 一併回收。
// 對戰模式 (拆彈、人質…) 用同一套立面,但沒有災後痕跡:不破窗、不釘木板、不塗鴉、白天不亮燈
const CITY = { batches: [], key: '' }, CITY_MAPS = ['dust', 'town', 'harbor'];
// 牆上的彈孔、血跡要貼在新立面外側 (立面比碰撞牆突出幾公分)
function facadeLift(p, n) {
  if (!(CITY.key || (ZM.weather && CUR_MAP !== 'aquarium')) || Math.abs(n.y) > 0.5) return 0;
  const k = Math.abs(n.x) > 0.5 ? 'x' : 'z', o = k === 'x' ? 'z' : 'x', f = (n[k] > 0 ? '+' : '-') + k;
  for (const s of streetFronts) if (s.face === f && Math.abs((n[k] > 0 ? s.b.max : s.b.min)[k] - p[k]) < 0.03 && p[o] >= s.a0 && p[o] <= s.a1) return 0.06;
  return 0;
}
function cityClear() { for (const m of CITY.batches) { scene.remove(m); m.geometry.dispose(); if (m.material.map) m.material.map.dispose(); m.material.dispose(); m.dispose(); } CITY.batches = []; CITY.key = ''; }
function cityDress() {
  const ok = !BSPW && !['zm', 'br', 'war'].includes(game.mode) && CITY_MAPS.includes(CUR_MAP), key = ok ? CUR_MAP + game.quality : '';
  if (key === CITY.key) return; cityClear(); if (!ok) return; CITY.key = key;
  let seed = 12761; const o = new THREE.Object3D(), col = new THREE.Color(), random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const batch = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.setColorAt(0, col.setRGB(1, 1, 1)); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; scene.add(m); CITY.batches.push(m); return m; };
  const place = (m, x, y, z, yaw, sx, sy, sz, shade = 1) => { if (m.count >= m.instanceMatrix.count) return; o.position.set(x, y, z); o.rotation.set(0, yaw, 0); o.scale.set(sx, sy, sz); o.updateMatrix(); m.setMatrixAt(m.count, o.matrix); m.setColorAt(m.count++, col.setRGB(shade, shade, shade)); };
  zmStreets(batch, place, random, [], true);
  { const out = []; for (const m of CITY.batches) { out.push(...cullSplit(m)); scene.remove(m); m.dispose(); } out.forEach(m => scene.add(m)); CITY.batches = out; }
}
function zmStreets(batch, place, random, signs, clean = false) {
  const low = game.quality === 'low', tunnel = CUR_MAP === 'tunnel';
  const texture = (w, h, paint, wear = true) => {
    const c = makeCanvas(w, h), g = c.getContext('2d');
    paint(g);
    if (wear) {
      g.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < w * h / 14; i++) {
        g.fillStyle = random() < 0.55 ? '#130e0952' : '#f7dfbd2b';
        g.fillRect(random() * w, random() * h, 1 + random() * 3, 1 + random() ** 5 * 12);
      }
    }
    return canvasTex(c, { srgb: true, repeat: false });
  };
  const plane = () => new THREE.PlaneGeometry(1, 1);
  const panel = (map, n, lit = false) => batch(plane(), lit ? new THREE.MeshBasicMaterial({map}) : std({map}), n);
  const front = streetFronts.reduce((n, f) => n + f.a1 - f.a0, 0), cap = k => Math.min(30000, Math.ceil(front * k * (low ? 0.6 : 1)) + 40);
  const frame = batch(new THREE.BoxGeometry(), std({color: 0xffffff, roughness: 0.83, map: ckGrime(0)}), cap(5.5) + 700);
  const boards = batch(new THREE.BoxGeometry(), std({color: 0xab8961, map: texture(256, 32, g => {
    g.fillStyle = '#e2ddd0'; g.fillRect(0, 0, 256, 32);
    for (let i = 0; i < 70; i++) { g.fillStyle = '#502f1533'; g.fillRect(random() * 210, random() * 32, random() * 120, 1); }
    g.fillStyle = '#231e19'; for (const x of [19, 235]) for (const y of [7, 24]) g.fillRect(x, y, 3, 3);
  })}), cap(0.5));
  const lamp = batch(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({color:new THREE.Color(4, 2.3, 0.76)}), 240);
  const glow = floor => {
    const map = texture(128, 128, g => {
      const f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      f.addColorStop(0, '#ffce80e6'); f.addColorStop(0.37, '#ffa03e70'); f.addColorStop(1, '#ff812900');
      g.fillStyle = f; g.fillRect(0, 0, 128, 128);
    }, false);
    return batch(floor ? plane().rotateX(-Math.PI / 2) : plane(), new THREE.MeshBasicMaterial({
      map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }), 400);
  };
  const halo = glow(false), pool = glow(true);
  const pipe = batch(new THREE.CylinderGeometry(0.5, 0.5, 1, 8), std({color:0x74655a, metalness:0.45}), cap(0.9));
  const grime = texture(256, 256, g => {
    const f = g.createLinearGradient(0, 0, 0, 256);
    f.addColorStop(0, '#17171100'); f.addColorStop(0.8, '#1b171538'); f.addColorStop(1, '#130f0de0');
    g.fillStyle = f; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 950; i++) {
      g.fillStyle = '#21140f37'; g.fillRect(random()*256, 256, 1 + random()*3, -(random()**4)*90);
    }
  });
  const dirt = batch(plane(), new THREE.MeshBasicMaterial({map:grime,transparent:true,depthWrite:false}), cap(0.6));
  const floorDirt = batch(plane().rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshBasicMaterial({
    map:grime.clone(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  }), cap(0.6));
  floorDirt.material.map.needsUpdate = true;
  ckFacades({ batch, place, random, signs, texture, frame, boards, lamp, halo, pool, pipe, dirt, floorDirt, low, cap, clean });
  if (clean) { dirt.material.opacity = floorDirt.material.opacity = 0.5; return; }
  // 煞車痕沿廢車的車軸排列，凹凸地面與牆面會自行遮住貼花。
  const rubber = texture(256,512,g=>{
    for(const x of [54,202]) {
      for(let y=0;y<510;y+=2) {
        g.fillStyle = 'rgba(19,16,14,' + (0.48*Math.sin(y*Math.PI/512)*(0.6+random()*0.4)) + ')';
        for(let k=-2;k<=2;k++) g.fillRect(x+k*4+23*Math.sin(y*0.0061),y,3+random(),3);
      }
    }
    for(let j=0;j<580;j++){
      g.fillStyle='#17151466'; g.fillRect(120+random()*44,300+random()*135,random()*4,random()*3);
    }
  },false);
  const skids = batch(plane().rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({
    map:rubber,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2
  }),72);
  for (const b of boxes) if (Number.isFinite(b.carYaw)) {
    const yaw=b.carYaw, x=(b.min.x+b.max.x)/2, z=(b.min.z+b.max.z)/2;
    place(skids,x+Math.sin(yaw)*2.6,0.015,z+Math.cos(yaw)*2.6,yaw,2.76,1,7+random()*3);
  }
  const litter = batch(new THREE.DodecahedronGeometry(1,0),std({color:0x303331,roughness:0.5,flatShading:true}),460);
  for(const {x,z,nx,nz} of signs) {
    for(let j=0;j<5;j++) {
      const r=0.16+random()*0.16, offset=random()*1.45-0.72, out=0.35+random()*0.38;
      const px=x+nx*out+nz*offset, pz=z+nz*out-nx*offset;
      place(litter,px,r*0.83,pz,random()*TAU,r,r*1.18,r,0.5+random()*0.52);
      place(litter,px,r*2.01,pz,random()*TAU,r*0.31,r*0.32,r*0.3);
    }
  }
  if (tunnel) {
    for (let z=-78;z<-6;z+=4) {
      place(frame,-63,4.93,z,0,9.1,0.34,0.28,0.18);
      for(const x of [-67.45,-58.55]) {
        place(frame,x,2.42,z,0,0.22,4.84,0.23,0.24);
        place(frame,x,1.12,z,0,0.24,0.15,4,0.7);
      }
      if ((z+78)%12===0) {
        place(lamp,-60.4,4.72,z,0,1.64,0.09,0.18);
        place(halo,-60.4,4.64,z,Math.PI,4.7,1.65,1,0.37);
        place(pool,-60.4,0.019,z,0,5.8,1,7.6,0.16);
      }
    }
    for(const x of [-59,-59.34,-66.95]) place(frame,x,4.52,-43,0,0.24,0.23,74,0.32);
  }
}

// ======================================================================
//  立面:長牆依寬度拆成一棟棟房子,每棟有自己的牆材、顏色、窗型、店面、陽台、屋頂。
//  每張地圖一套風格:沙漠舊城、歐洲舊城、碼頭倉庫、海濱城市、海峽老街。
//  配置由固定亂數決定 (連線時每個人看到的一樣),不改變碰撞與導航。
// ======================================================================
const CK_STYLES = {
  dust: { w: [8, 14], kinds: [['plaster', [0xd8bd92, 0xc7a37a, 0xe3cfa8, 0xb48a62, 0xcdb59a]], ['stone', [0xe0c49a, 0xc9ab84]], ['rubble', [0xcbb18a]]], trim: [0xd9c39c, 0x9c7f5c, 0xe8dcc0], win: ['arch', 'lattice', 'bars', 'sash'], bay: 3.4, roof: ['crenel', 'dome', 'flat', 'hut', 'crenel'], balcony: 0.12, box: 0.3, awn: [0x9c3f2c, 0x2f6a62, 0xb88a34, 0x6a4a72], shut: [0x2f6474, 0x6b4a2c, 0x3f6a4a], shop: ['茶館|TEA HOUSE', '香料行|SPICES', '地毯|CARPETS', '修車|GARAGE', '五金|HARDWARE', '麵包窯|BAKERY'], shopP: 0.3 },
  town: { w: [7, 12], kinds: [['plaster', [0xe2c086, 0xd18e6c, 0xc9d2bd, 0xe8dcc6, 0x9db0b8, 0xc77f62]], ['brick', [0xffffff, 0xd0b0a0]], ['stone', [0xd9d0be, 0xbcb3a2]]], trim: [0xe9e0cc, 0xc9bca4, 0x8d8270], win: ['sash', 'casement', 'arch', 'casement'], bay: 2.9, roof: ['tile', 'tile', 'mansard', 'cornice', 'tile'], balcony: 0.3, awn: [0x8c2f28, 0x2c5a48, 0xb9853a, 0x34506e], shut: [0x3f6a58, 0x6b3a2c, 0x3c566c, 0x7d7460], shop: ['CAFÉ CENTRAL|', 'FARMACIA|', 'RIALTO BAR|', 'LIBRERIA|', 'PANETTERIA|', 'SARTORIA|', 'OROLOGI|'], shopP: 0.45 },
  harbor: { w: [11, 19], kinds: [['brick', [0xd8b8a8, 0xa89084]], ['corr', [0x6f8794, 0x8a5a44, 0x6c7c62, 0xa8a49a]], ['concrete', [0xc9c6be, 0xa3a39e]], ['corr', [0x4f6a7c, 0x9a8a5a]]], trim: [0x8d8d88, 0x5f6468, 0xb0a894], win: ['grid', 'grid', 'ribbon'], bay: 4.6, roof: ['saw', 'tank', 'vents', 'flat'], balcony: 0, awn: [0x5a6468, 0x7a4a34], shut: [0x4a5a62], shop: ['冷凍倉儲|COLD STORAGE', '大西洋貨運|ATLANTIC FREIGHT', '九號碼頭|PIER 09', '船塢機械|DOCKWORKS', '報關行|CUSTOMS', '繩纜行|ROPE & TACKLE'], shopP: 0.42, garage: true },
  portcity: { w: [8, 14], kinds: [['plaster', [0xecd2a0, 0x9fc0bc, 0xdc9a80, 0xcdbdd2, 0xeee8da, 0xe4c37a]], ['tile', [0xdfe8e8, 0x7fa9b8, 0xe6d6bc]], ['brick', [0xe8c8b8, 0xb49a8e]], ['concrete', [0xd9d4c8]]], trim: [0xf0ebde, 0xcfc6b2, 0x6f7f84], win: ['casement', 'ribbon', 'sash', 'arch', 'slide'], bay: 3.0, roof: ['cornice', 'billboard', 'hut', 'tile', 'tank', 'cornice'], balcony: 0.42, awn: [0xb8392c, 0x2f7d74, 0xd9a63a, 0x3a5f8a], shut: [0x3d7a7c, 0x7a4a34, 0x54708a, 0xd8d2c0], shop: ['海景酒吧|HARBOUR BAR', '霧港藥局|PHARMACY', '老船長海產|SEAFOOD', '夜貓咖啡|NIGHT CAFÉ', '金莎唱片|RECORDS', '永豐銀樓|JEWELLER', '濱海旅社|SEASIDE INN'], vert: ['旅社', '海產', '酒吧', '電器', '理髮'], shopP: 0.55 },
  yunling: { w: [6, 10], kinds: [['brick', [0xc87a5a, 0xb0684c, 0xd8a083]], ['rubble', [0xa8a090, 0x8c8a7c]], ['plaster', [0xe6dcc4, 0xcfc4a6, 0xb8c0ac]], ['tile', [0xd6dccd, 0xb9c8b6]], ['stone', [0xa9a490]]], trim: [0x6b4a34, 0x8f8470, 0xc8bda4], win: ['lattice', 'sash', 'cage', 'casement', 'slide'], bay: 2.8, roof: ['tile', 'tile', 'hut', 'tile', 'tank'], balcony: 0.2, awn: [0x7a2c22, 0x2f5a3c, 0xa88a4a, 0x5a4636], shut: [0x4a5a44, 0x6b3a2c, 0x5a5a50], shop: ['高山烏龍茶|OOLONG TEA', '雲嶺柑仔店|GROCERY', '阿水伯豆花|TOFU PUDDING', '山腳小吃|EATERY', '明德中藥|HERBS', '竹藝工坊|BAMBOO', '登山民宿|GUESTHOUSE'], vert: ['茶', '民宿', '小吃', '茶葉', '山產'], shopP: 0.5, ac: 0.16 },
  strait: { w: [6, 11], kinds: [['tile', [0xd9dccb, 0xc7d6cf, 0xe2c9b8, 0xe9e4d4, 0xa9bcb4]], ['concrete', [0xc4c0b4, 0x9f9d96]], ['plaster', [0xd8cdb4, 0xc2a88c, 0xa8b8b2]], ['brick', [0xe2b8a4]]], trim: [0xd4cfc0, 0x9a978c, 0x7b6a58], win: ['slide', 'slide', 'cage', 'ribbon', 'sash'], bay: 2.8, roof: ['tank', 'hut', 'billboard', 'tank', 'flat'], balcony: 0.4, awn: [0x2f6a4c, 0x35597c, 0x8c3a2c, 0x9a9484], shut: [0x5a6a62], shop: ['澄灣麵店|NOODLES', '順發五金|HARDWARE', '阿嬤冰店|SHAVED ICE', '建成藥房|DRUGSTORE', '永興機車行|MOTORS', '第一銀行|FIRST BANK', '好運彩券|LOTTERY', '海風理髮|BARBER'], vert: ['當舖', '診所', '麵', '網咖', '補習班', '旅社'], shopP: 0.62, ac: 0.4 },
};
// 牆材:世界座標貼圖,同一種材質不論方塊多大都不會被拉長
function ckWallMat(kind) {
  const id = { plaster: 'plastered_wall', brick: 'red_brick_03', stone: 'sandstone_blocks_05', rubble: 'rustic_stone_wall_02', concrete: 'concrete_wall_003', corr: 'corrugated_iron' }[kind];
  const photo = { plaster: 'wall_plaster', brick: 'wall_brick', stone: 'wall_sandstone', rubble: 'wall_town', concrete: 'concrete', corr: 'wall_metal' }[kind];
  const m = std({ color: 0xffffff, roughness: 0.92 }), S = { value: { plaster: 0.4, brick: 0.5, stone: 0.42, rubble: 0.36, concrete: 0.33, corr: 0.4, tile: 0.55 }[kind] };
  const set = t => { if (!t || m.userData.dead) return; m.map = t.map; m.normalMap = t.normalMap || null; m.roughnessMap = t.roughnessMap || null; const f = clamp((kind === 'brick' ? 0.5 : 0.8) / (t.mean || 0.6), 0.6, 1.7); m.color.setScalar(Math.pow(f, 2.2)); if (kind === 'corr') m.metalness = 0.35; m.needsUpdate = true; };
  if (kind === 'tile') {
    set(ckM('tileSet', () => { const n = 512, h = new Float32Array(n * n), r = ckRnd(4), map = ckTex(n, n, g => { g.fillStyle = '#9d9a90'; g.fillRect(0, 0, n, n); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = 206 + r() * 34 | 0; g.fillStyle = r() < 0.012 ? '#7c776a' : `rgb(${v},${v},${v - 4})`; g.fillRect(x * 32 + 1.5, y * 32 + 1.5, 29, 29); } for (let i = 0; i < 40; i++) { const x = r() * n, y = r() * n, l = 40 + r() * 180, q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, '#4a403440'); q.addColorStop(1, '#4a403400'); g.fillStyle = q; g.fillRect(x, y, 2 + r() * 10, l); } }, true); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = x % 32 < 2 || y % 32 < 2 ? 0.3 : 0.6; return { map, normalMap: canvasTex(heightToNormalCanvas(h, n, 2)), mean: 0.82 }; })); m.roughness = 0.45;
  } else {
    set(photoTex(photo, 'wall'));
    if (location.protocol !== 'file:') { if (PH.sets[id]) set(PH.sets[id]); else PH.loadSet(id).then(ok => { if (ok) set(phBuild(id)); }); }
  }
  const wear = CK.wear || (CK.wear = facadeWear());
  m.onBeforeCompile = sh => {
    wear(sh); sh.uniforms.ckS = S;
    sh.vertexShader = 'uniform float ckS;\n' + sh.vertexShader.replace('(modelMatrix * vec4(position, 1.0)).xyz', '(instanceMatrix * vec4(position, 1.0)).xyz')
      .replace('#include <uv_vertex>', `vec3 ckP = (instanceMatrix * vec4(position, 1.0)).xyz, ckN = abs(mat3(instanceMatrix) * normal);
      vUv = ckS * (ckN.x > ckN.y && ckN.x > ckN.z ? ckP.zy : ckN.y > ckN.z ? ckP.xz : ckP.xy);`);
  };
  return m;
}
// 窗戶貼圖:0 暗、1 窗簾 / 百葉、2 亮燈
function ckWinPaint(g, type, k, r, clean) {
  const W = 192, H = 224, q = g.createLinearGradient(0, 0, 60, H); q.addColorStop(0, k === 2 ? '#ffd68a' : '#5b6c78'); q.addColorStop(1, k === 2 ? '#8f4526' : '#0a0f13'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  if (k) { const c = k === 2 ? '#5a2f1c' : ['#8a7d66', '#5d6b66', '#7a5a50'][r() * 3 | 0]; g.fillStyle = c; if (type === 'slide' || type === 'ribbon' || type === 'cage') { const n = 5 + r() * 14 | 0; for (let j = 0; j < n; j++) { g.fillStyle = j % 2 ? c : '#0008'; g.fillRect(0, j * 9, W, 8); } } else for (const s of [0, 1]) for (let j = 0; j < 6; j++) { g.fillStyle = j % 2 ? c : '#00000060'; g.fillRect(s ? W - 58 + j * 10 : j * 10, 0, 9, H); } }
  const hole = (x, y, w, h) => { g.fillStyle = '#050606'; g.beginPath(); g.moveTo(x, y + h); for (let i = 0; i <= 7; i++) g.lineTo(x + i * w / 7, y + h * (0.1 + r() ** 1.4 * 0.7)); g.lineTo(x + w, y + h); g.fill(); };
  const bars = (nx, ny, lw, col) => { for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) if (r() < (clean ? 0 : k === 2 ? 0.12 : 0.26)) hole(x * W / nx, y * H / ny, W / nx, H / ny); g.fillStyle = col; for (let x = 0; x <= nx; x++) g.fillRect(x * W / nx - lw / 2, 0, lw, H); for (let y = 0; y <= ny; y++) g.fillRect(0, y * H / ny - lw / 2, W, lw); g.fillStyle = '#ffffff30'; for (let x = 0; x <= nx; x++) g.fillRect(x * W / nx - lw / 2, 0, 1.5, H); };
  if (type === 'sash') bars(2, 4, 8, '#cfc6b0'); else if (type === 'casement') { bars(2, 3, 9, '#e0d8c4'); g.fillStyle = '#8b816c'; g.fillRect(W / 2 - 2, 0, 4, H); } else if (type === 'arch') bars(2, 3, 9, '#6a4c30'); else if (type === 'grid') bars(6, 5, 5, '#3b4244'); else if (type === 'ribbon') bars(4, 1, 7, '#9ba1a2'); else if (type === 'slide') { bars(2, 1, 9, '#a9adab'); g.fillStyle = '#a9adab'; g.fillRect(0, H * 0.28, W, 7); }
  else if (type === 'cage') { bars(2, 1, 8, '#a9adab'); g.strokeStyle = '#33302c'; g.lineWidth = 4; for (let x = 8; x < W; x += 20) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 26; y < H; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } }
  else if (type === 'bars') { bars(1, 1, 12, '#6b5136'); g.fillStyle = '#231f1b'; for (let x = 20; x < W; x += 30) g.fillRect(x, 0, 7, H); g.fillRect(0, H / 2, W, 7); }
  else if (type === 'lattice') { g.fillStyle = '#4a321e'; g.fillRect(0, 0, W, H); g.fillStyle = k === 2 ? '#e0943c' : '#0d0b09'; for (let y = 0; y < 14; y++) for (let x = 0; x < 12; x++) { g.beginPath(); g.moveTo(x * 16 + 8, y * 16 + 2); g.lineTo(x * 16 + 14, y * 16 + 8); g.lineTo(x * 16 + 8, y * 16 + 14); g.lineTo(x * 16 + 2, y * 16 + 8); g.fill(); } g.fillStyle = '#6b4a2c'; for (const x of [0, 60, 124, 184]) g.fillRect(x, 0, 8, H); for (const y of [0, 108, 216]) g.fillRect(0, y, W, 8); }
  const sh = g.createLinearGradient(0, 0, 0, 46); sh.addColorStop(0, '#000000c0'); sh.addColorStop(1, '#00000000'); g.fillStyle = sh; g.fillRect(0, 0, W, 46);
}
// 店面貼圖:0 櫥窗 1 鐵捲門 2 木門 + 櫥窗 3 釘死 4 住家大門 5 車庫 / 裝卸門
function ckShopPaint(g, k, r, clean) {
  const W = 512, H = 384, glass = (x, y, w, h, smash) => { const q = g.createLinearGradient(x, y, x + w * 0.6, y + h); q.addColorStop(0, '#5d6d74'); q.addColorStop(0.5, '#1c2529'); q.addColorStop(1, '#080b0c'); g.fillStyle = q; g.fillRect(x, y, w, h); if (clean) { const l = g.createLinearGradient(x, y, x + w * 0.6, y + h); l.addColorStop(0, '#a9bcc4'); l.addColorStop(0.5, '#6f8088'); l.addColorStop(1, '#4b575c'); g.fillStyle = l; g.fillRect(x, y, w, h); } g.fillStyle = clean ? '#39424680' : '#0a0a0ac0'; for (let i = 0; i < 6; i++) g.fillRect(x + 10 + i * w / 6, y + h * (0.45 + r() * 0.3), w / 9, h); g.fillStyle = '#6a5a4060'; g.fillRect(x, y + h * 0.7, w, 5); g.fillStyle = '#ffffff16'; g.beginPath(); g.moveTo(x + w * 0.3, y); g.lineTo(x + w * 0.5, y); g.lineTo(x + w * 0.2, y + h); g.lineTo(x, y + h); g.fill();
    if (smash && !clean) { g.fillStyle = '#020303'; g.beginPath(); const cx = x + w * (0.3 + r() * 0.4), cy = y + h * 0.5; for (let i = 0; i < 15; i++) { const a = i / 15 * TAU, R = (0.2 + r() * 0.35); g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * R * w * 0.8, cy + Math.sin(a) * R * h * 1.2); } g.fill(); g.strokeStyle = '#d6e2e480'; for (let i = 0; i < 16; i++) { const a = r() * TAU; g.beginPath(); g.moveTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40); g.lineTo(cx + Math.cos(a) * 160, cy + Math.sin(a) * 160); g.stroke(); } } };
  const door = (x, w, col) => { g.fillStyle = col; g.fillRect(x, 40, w, 344); g.fillStyle = '#0006'; g.fillRect(x + 12, 60, w - 24, 150); glass(x + 16, 64, w - 32, 142); g.strokeStyle = '#0007'; g.lineWidth = 4; g.strokeRect(x + 14, 230, w - 28, 130); g.fillStyle = '#c9a85a'; g.fillRect(x + w - 22, 215, 8, 34); };
  g.fillStyle = '#2b2824'; g.fillRect(0, 0, W, H);
  if (k === 0) { glass(14, 40, 300, 264, true); door(332, 150, '#4b4238'); g.fillStyle = '#5c5346'; g.fillRect(14, 304, 300, 80); g.fillStyle = '#d9d2ba90'; g.font = 'bold 30px sans-serif'; if (!clean) g.fillText('CLOSED', 60, 96); }
  else if (k === 1) { for (let y = 0; y < H; y += 11) { g.fillStyle = '#6a6e6b'; g.fillRect(0, y, W, 11); g.fillStyle = '#a9aca2'; g.fillRect(0, y, W, 2); g.fillStyle = '#2d2d2b'; g.fillRect(0, y + 9, W, 2); } if (!clean) { g.save(); g.translate(250, 220); g.rotate(-0.1); g.globalAlpha = 0.75; g.font = '900 62px sans-serif'; g.textAlign = 'center'; g.fillStyle = ['#d9d0b4', '#8c2a18', '#2a5a78'][r() * 3 | 0]; g.fillText(['裡面有人', 'KEEP OUT', '已撤離', 'DEAD INSIDE', '往北走'][r() * 5 | 0], 0, 0); g.restore(); } }
  else if (k === 2) { glass(12, 40, 150, 250); glass(350, 40, 150, 250, true); door(180, 76, '#5a3324'); door(258, 76, '#5a3324'); g.fillStyle = '#4a2c20'; g.fillRect(12, 290, 150, 94); g.fillRect(350, 290, 150, 94); }
  else if (k === 3) { glass(14, 30, 484, 354); for (let y = 0; y < 7; y++) { g.save(); g.translate(256, 60 + y * 48); g.rotate((r() - 0.5) * 0.09); const v = 110 + r() * 60 | 0; g.fillStyle = `rgb(${v},${v * 0.78 | 0},${v * 0.55 | 0})`; g.fillRect(-250, -18, 500, 38); g.fillStyle = '#2a1c1040'; for (let i = 0; i < 12; i++) g.fillRect(-250 + r() * 400, -18 + r() * 36, 120, 1.5); g.fillStyle = '#1a1a1a'; for (const x of [-236, 232]) g.fillRect(x, -4, 5, 5); g.restore(); } g.font = '900 66px sans-serif'; g.fillStyle = '#8c1f14d0'; g.textAlign = 'center'; g.fillText(r() < 0.5 ? '不要進來' : 'NO FOOD', 256, 220); g.textAlign = 'left'; }
  else if (k === 4) { g.fillStyle = '#8d8778'; g.fillRect(0, 0, W, H); g.fillStyle = '#1b1a18'; g.fillRect(136, 24, 240, 360); door(146, 108, '#3b4a44'); door(258, 108, '#3b4a44'); g.fillStyle = '#b9b9b0'; g.fillRect(410, 170, 44, 70); g.fillStyle = '#333'; for (let i = 0; i < 6; i++) g.fillRect(416 + i % 2 * 18, 178 + (i >> 1) * 18, 11, 9); for (let i = 0; i < 6; i++) { g.fillStyle = ['#7d8a86', '#9a8a64', '#6b5a50'][i % 3]; g.fillRect(28 + i % 2 * 44, 150 + (i >> 1) * 40, 38, 32); g.fillStyle = '#1a1a1a'; g.fillRect(34 + i % 2 * 44, 158 + (i >> 1) * 40, 26, 4); } }
  else { for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) { g.fillStyle = '#5f6668'; g.fillRect(x * 128 + 2, y * 77 + 2, 124, 73); g.strokeStyle = '#2c3032'; g.lineWidth = 3; g.strokeRect(x * 128 + 12, y * 77 + 12, 104, 53); if (y === 1) glass(x * 128 + 14, y * 77 + 14, 100, 49, r() < 0.3); } g.fillStyle = '#c79a2c'; for (let x = -40; x < W; x += 44) { g.beginPath(); g.moveTo(x, 384); g.lineTo(x + 24, 352); g.lineTo(x + 46, 352); g.lineTo(x + 22, 384); g.fill(); } }
  for (let i = 0; i < 90; i++) { const x = r() * W, l = r() ** 2 * 200; g.fillStyle = '#4a2a1640'; g.fillRect(x, r() * 100, 1 + r() * 5, l); } const m = g.createLinearGradient(0, H, 0, H - 120); m.addColorStop(0, '#15110de0'); m.addColorStop(1, '#15110d00'); g.fillStyle = m; g.fillRect(0, H - 120, W, 120);
  const t = g.createLinearGradient(0, 0, 0, 60); t.addColorStop(0, '#000000d0'); t.addColorStop(1, '#00000000'); g.fillStyle = t; g.fillRect(0, 0, W, 60);
}
function ckFacades(K) {
  const { batch, place, random, signs, texture, frame, boards, lamp, halo, pool, pipe, dirt, floorDirt, low, cap, clean } = K;
  const C = CK_STYLES[CUR_MAP] || CK_STYLES.town, lean = low || cap(1) > 3000, noDecor = MAPDEFS[CUR_MAP].noDecor, tmp = new THREE.Color(), bs = {};
  const B = (key, make) => bs[key] || (bs[key] = { make, L: [] });   // 先收集,最後依實際數量建立
  const flat = () => new THREE.PlaneGeometry(1, 1), merge = l => { const g = mergeGeos(l); g.deleteAttribute('color'); return g; }, bx = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const white = (o = {}) => std(Object.assign({ color: 0xffffff, roughness: 0.8, map: ckGrime(0).clone() }, o)), plainM = o => { const m = white(o); m.map.needsUpdate = true; return m; };
  const skin = k => B('skin' + k, () => [new THREE.BoxGeometry(), ckWallMat(k)], cap(0.45));
  const win = (t, k) => B('win' + t + k, () => [t === 'arch' ? ckArchGeo() : flat(), k === 2 ? new THREE.MeshBasicMaterial({ map: texture(192, 224, g => ckWinPaint(g, t, k, random, clean)) }) : std({ map: texture(192, 224, g => ckWinPaint(g, t, k, random, clean)), roughness: 0.22, metalness: 0.25, envMapIntensity: 0.9 })], cap(k === 2 ? 0.16 : 0.5));
  const shop = k => B('shop' + k, () => [flat(), std({ map: texture(512, 384, g => ckShopPaint(g, k, random, clean), !clean), roughness: 0.5, metalness: 0.12 })], cap(0.12));
  const fascia = i => B('fas' + i, () => [flat(), std({ roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.12, map: texture(512, 96, g => { const [a, b] = C.shop[i].split('|'), p = [['#74362b', '#f4e5bf'], ['#1f4d4a', '#efe3c2'], ['#263f55', '#f0e8d2'], ['#d8cfae', '#6d2a20'], ['#2a2a28', '#e0b256'], ['#7d6432', '#f6ecd0'], ['#e4dfd2', '#23485e'], ['#5a2440', '#f2dcc6']][(i * 3 + CUR_MAP.length) % 8]; g.fillStyle = p[0]; g.fillRect(0, 0, 512, 96); g.strokeStyle = p[1]; g.lineWidth = 3; if (i % 2) g.strokeRect(7, 7, 498, 82); g.fillStyle = p[1]; g.textAlign = 'center'; g.font = (i % 3 === 1 ? '900 ' : 'bold ') + (b ? 50 : 56) + 'px ' + (i % 2 ? 'serif' : 'sans-serif'); g.fillText(a, 256, b ? 57 : 68, 480); if (b) { g.font = 'bold 21px sans-serif'; g.fillText(b, 256, 84, 480); } }) })], cap(0.05));
  const vsign = i => B('v' + i, () => [new THREE.BoxGeometry(), std({ roughness: 0.55, emissive: 0xffffff, emissiveIntensity: 0.16, map: texture(128, 384, g => { g.fillStyle = ['#9c2a20', '#22546c', '#d6cba4', '#256048', '#c98a28', '#4a2f5e'][i]; g.fillRect(0, 0, 128, 384); g.strokeStyle = '#f3e6c4'; g.lineWidth = 5; g.strokeRect(8, 8, 112, 368); const s = C.vert[i], n = s.length; g.fillStyle = i === 2 ? '#8c2418' : '#f6ecd2'; g.textAlign = 'center'; g.font = '900 ' + Math.min(92, 300 / n) + 'px sans-serif'; for (let q = 0; q < n; q++) g.fillText(s[q], 64, 384 * (q + 0.5) / n + 32); }) })], cap(0.03));
  const shutter = () => B('shut', () => [new THREE.BoxGeometry(), std({ color: 0xffffff, roughness: 0.75, map: texture(64, 160, g => { g.fillStyle = '#d8d8d4'; g.fillRect(0, 0, 64, 160); for (let y = 12; y < 150; y += 8) { g.fillStyle = '#5c5c58'; g.fillRect(9, y, 46, 3); g.fillStyle = '#f2f2ee'; g.fillRect(9, y + 3, 46, 2); } g.fillStyle = '#c4c4be'; g.fillRect(0, 76, 64, 9); }) })], cap(0.5));
  const balc = () => B('balc', () => { const l = [bx(2.2, 0.14, 0.95, 0, 0, 0.48), bx(2.2, 0.05, 0.05, 0, 1.02, 0.92), bx(2.2, 0.03, 0.03, 0, 0.2, 0.92)]; for (let i = 0; i <= 14; i++) l.push(bx(0.022, 0.95, 0.022, -1.08 + i * 2.16 / 14, 0.55, 0.92)); for (const s of [-1, 1]) { l.push(bx(0.04, 0.04, 0.9, s * 1.08, 1.02, 0.47), bx(0.12, 0.34, 0.5, s * 0.8, -0.2, 0.25)); for (let i = 0; i < 5; i++) l.push(bx(0.022, 0.95, 0.022, s * 1.08, 0.55, 0.1 + i * 0.18)); } return [merge(l), std({ color: 0xffffff, roughness: 0.6, metalness: 0.4 })]; }, cap(0.12));
  const solidBalc = () => B('sbalc', () => [merge([bx(2.4, 1.0, 0.1, 0, 0.5, 0.9), bx(2.4, 0.14, 0.95, 0, 0, 0.47), bx(0.1, 1.0, 0.9, -1.15, 0.5, 0.45), bx(0.1, 1.0, 0.9, 1.15, 0.5, 0.45), bx(2.5, 0.07, 0.18, 0, 1.03, 0.9)]), plainM()], cap(0.1));
  const acU = () => B('ac', () => [merge([bx(0.9, 0.62, 0.36, 0, 0, 0.2), bx(0.05, 0.05, 0.42, -0.34, -0.33, 0.2), bx(0.05, 0.05, 0.42, 0.34, -0.33, 0.2)]), std({ roughness: 0.55, metalness: 0.2, map: texture(128, 96, g => { g.fillStyle = '#cfccc0'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#2b2d2d'; g.beginPath(); g.arc(80, 48, 34, 0, TAU); g.fill(); g.strokeStyle = '#a4a398'; g.lineWidth = 2; for (let q = 6; q < 34; q += 7) { g.beginPath(); g.arc(80, 48, q, 0, TAU); g.stroke(); } g.fillStyle = '#77766c'; for (let y = 16; y < 84; y += 8) g.fillRect(8, y, 30, 3); }) })], cap(0.16));
  const awning = () => B('awn', () => { const g = new THREE.BufferGeometry(), P = [], U = [], q = (a, b, c, d, v0, v1) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); U.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1); }; const a = [-0.5, 0, 0], b = [0.5, 0, 0], c = [0.5, -0.42, 1.25], d = [-0.5, -0.42, 1.25]; q(d, c, b, a, 0.2, 1); q([-0.5, -0.66, 1.26], [0.5, -0.66, 1.26], c, d, 0, 0.2); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return [g, std({ color: 0xffffff, roughness: 0.92, side: THREE.DoubleSide, map: texture(256, 128, g2 => { for (let x = 0; x < 256; x += 32) { g2.fillStyle = x / 32 % 2 ? '#f2efe4' : '#9a9a9a'; g2.fillRect(x, 0, 32, 128); } g2.fillStyle = '#0003'; g2.fillRect(0, 100, 256, 3); g2.fillStyle = '#0a0a0a'; for (let i = 0; i < 3; i++) { g2.beginPath(); g2.ellipse(random() * 256, random() * 90, 6 + random() * 12, 3 + random() * 5, random() * 3, 0, TAU); g2.fill(); } }) })]; }, cap(0.08));
  const prism = () => B('prism', () => { const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-1, 1), new THREE.Vector2(-1, 0)]), g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); g.rotateY(-Math.PI / 2); return [g, std({ color: 0xffffff, roughness: 0.85, map: ckRoofTex() })]; }, cap(0.08));
  const tank = () => B('tank', () => { const l = [new THREE.CylinderGeometry(0.75, 0.75, 1.5, 16).translate(0, 1.75, 0), new THREE.CylinderGeometry(0.2, 0.75, 0.25, 16).translate(0, 2.62, 0)]; for (const y of [1.2, 1.7, 2.2]) l.push(new THREE.CylinderGeometry(0.78, 0.78, 0.05, 16).translate(0, y, 0)); for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) l.push(bx(0.07, 1.05, 0.07, x, 0.5, z)); l.push(bx(1.3, 0.08, 1.3, 0, 0.98, 0)); return [merge(l), std({ color: 0xffffff, metalness: 0.55, roughness: 0.4 })]; }, cap(0.05));
  const ant = () => B('ant', () => { const l = [bx(0.035, 2.6, 0.035, 0, 1.3, 0)]; for (let i = 0; i < 6; i++) l.push(bx(0.9 - i * 0.09, 0.018, 0.018, 0, 2.5 - 0.02 * i, -0.45 + i * 0.18)); l.push(bx(0.02, 0.02, 1.1, 0, 2.5, 0)); return [merge(l), std({ color: 0x55585a, metalness: 0.5, roughness: 0.5 })]; }, cap(0.06));
  const dome = () => B('dome', () => [new THREE.SphereGeometry(1, 20, 9, 0, TAU, 0, Math.PI / 2), plainM()], cap(0.03));
  const cloth = () => B('cloth', () => { const g = new THREE.PlaneGeometry(1, 1, 5, 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, 0.05 * Math.sin(P.getX(i) * 9) * (0.6 - P.getY(i))); g.computeVertexNormals(); return [g, std({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide })]; }, cap(0.14));
  const bill = i => B('bill' + i, () => [flat(), std({ roughness: 0.7, emissive: 0xffffff, emissiveIntensity: 0.05, map: texture(512, 224, g => { g.fillStyle = ['#c9b78a', '#234c5a', '#8f3428'][i]; g.fillRect(0, 0, 512, 224); g.fillStyle = i ? '#f2e8d0' : '#7a2a1e'; g.font = '900 62px sans-serif'; g.fillText(['海風汽水', '遠汐航運', '安心保險'][i], 28, 96); g.font = 'bold 28px sans-serif'; g.fillText(['SEA BREEZE SODA', 'YUAN HSI LINES', 'REST ASSURED'][i], 30, 146); g.fillStyle = '#ffffff30'; g.beginPath(); g.arc(420, 116, 74, 0, TAU); g.fill(); g.fillStyle = '#1a1612'; for (let q = 0; q < 5; q++) { g.beginPath(); const x = random() * 512, y = random() * 224; g.moveTo(x, y); g.lineTo(x + 60, y + random() * 40); g.lineTo(x + 20, y + 60); g.fill(); } }) })], cap(0.02));
  const poster = i => B('post' + i, () => [flat(), std({ roughness: 0.95, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, map: texture(256, 256, g => { if (i === 0) { g.fillStyle = '#d8d0b8'; g.fillRect(20, 10, 96, 130); g.fillRect(132, 30, 100, 134); g.fillStyle = '#c4b89a'; g.fillRect(60, 120, 104, 126); g.fillStyle = '#8c2a1c'; g.font = '900 30px sans-serif'; g.fillText('尋人', 36, 46); g.fillText('MISSING', 138, 66, 90); g.fillText('撤離', 80, 160); g.fillStyle = '#2a2622'; g.fillRect(44, 60, 48, 56); g.fillRect(154, 78, 54, 56); for (let y = 0; y < 6; y++) g.fillRect(72, 176 + y * 10, 80, 3); } else { g.font = '900 ' + [0, 74, 60, 66][i] + 'px sans-serif'; g.fillStyle = ['', '#8c1a10', '#d8d4c4', '#1c4a5c'][i]; g.translate(128, 130); g.rotate(-0.12); g.textAlign = 'center'; g.fillText(['', '別回頭', 'GO NORTH', '活著'][i], 0, 0, 250); if (i === 1) for (let q = 0; q < 8; q++) g.fillRect(-90 + q * 26, 4, 4, 20 + random() * 70); if (i === 2) { g.fillRect(-90, 26, 150, 10); g.beginPath(); g.moveTo(60, 8); g.lineTo(100, 31); g.lineTo(60, 54); g.fill(); } } }, i === 0) })], cap(0.05));
  const lay = (m, q) => { const n = m.count; place(m, ...q.slice(0, 8)); if (q[8] !== null && m.count > n) { tmp.setHex(q[8]).convertSRGBToLinear().multiplyScalar(q[7]); m.setColorAt(n, tmp); } };
  const flush = () => { for (const k in bs) if (bs[k].L.length) { const m = batch(...bs[k].make(), bs[k].L.length); for (const q of bs[k].L) lay(m, q); } };
  if (MAPDEFS[CUR_MAP].euro) { euFacades({ C, B, place, random, signs, skin, awning, balc, shutter, prism, poster, texture, boards, lamp, halo, pool, dirt, floorDirt, low, cap, clean, lay, merge, bx }); flush(); return; }   // 歐洲舊城 (europe.js)
  let shopN = 0, lastKind = -1, lastTint = -1, lotN = 0;
  for (const { b, face, a0, a1, occupied } of streetFronts) {
    const side = face[1] === 'x', dir = face[0] === '+' ? 1 : -1, edge = (dir === 1 ? b.max : b.min)[face[1]], h = b.max.y, thick = b.max[face[1]] - b.min[face[1]];
    const nx = side ? dir : 0, nz = side ? 0 : dir, yaw = Math.atan2(nx, nz), len = a1 - a0, lots = [];
    // 拆成一棟棟
    { let p = a0; while (p < a1 - 0.01) { let w = C.w[0] + random() * (C.w[1] - C.w[0]); if (a1 - p - w < C.w[0] * 0.75) w = a1 - p; w = Math.min(w, a1 - p); lots.push([p, p + w]); p += w; } }
    for (const [p0, p1] of lots) {
      const W = p1 - p0, pc = (p0 + p1) / 2; let bad = false;
      if (noDecor) for (let i = 0; i <= 4; i++) { const q = p0 + 0.2 + (W - 0.4) * i / 4; if (noDecor(side ? edge : q, side ? q : edge)) bad = true; }
      if (clean) { let roofed = 0; for (const q of [0.2, 0.5, 0.8]) { const t = p0 + W * q, e = edge + dir * 1.2; if (rayWorld(new V3(side ? e : t, 1.5, side ? t : e), new V3(0, 1, 0), 14)) roofed++; } if (roofed > 1) bad = true; }   // 室內與棚下的牆保持原樣
      if (bad) continue;
      const cx = side ? edge : pc, cz = side ? pc : edge; lotN++;
      let ki = random() * C.kinds.length | 0; const kind = C.kinds[ki]; let ti = random() * kind[1].length | 0; if (ki === lastKind && ti === lastTint) { ti = (ti + 1) % kind[1].length; if (kind[1].length < 2) ki = (ki + 1) % C.kinds.length; } lastKind = ki; lastTint = ti;
      const KD = C.kinds[ki], wall = KD[1][ti % KD[1].length], trim = C.trim[random() * C.trim.length | 0], wt = C.win[random() * C.win.length | 0], roof = C.roof[random() * C.roof.length | 0], shut = C.shut[random() * C.shut.length | 0], awn = C.awn[random() * C.awn.length | 0], hasShut = (wt === 'casement' || wt === 'sash') && random() < 0.75, balStyle = random() < 0.5, balLot = random() < C.balcony * 1.7, dim = 0.78 + random() * 0.3;
      // 以牆面為準的局部座標:dx 沿牆、out 離牆
      const put = (m, dx, y, out, w, hh, d, shade = 1, col = null, yw = 0) => { const q = [cx + nx * out + nz * dx, y, cz + nz * out - nx * dx, yaw + yw, w, hh, d, shade, col]; m.L ? m.L.push(q) : lay(m, q); };
      const bar = (dx, y, out, w, hh, d, shade = 1, col = trim) => put(frame, dx, y, out, w, hh, d, shade, col);
      const maxUp = Math.max(0.2, Math.min(1, thick / 4)), up = h < 5 ? 0.35 : [0.4, 0.8, 1.2, 3.1, 0.5][random() * 5 | 0] * (roof === 'tile' || roof === 'mansard' ? 0.4 : maxUp), top = h + up, dep = Math.max(0.4, Math.min(5, thick * 0.5 - 0.05)), S = skin(KD[0]);
      put(S, 0, h / 2, 0.0, W - 0.02, h, 0.044, dim, wall); put(S, 0, h + up / 2 - 0.02, -dep / 2 + 0.022, W - 0.02, up + 0.04, dep, dim, wall);
      const base = [0.35, 0.6, 0.9][random() * 3 | 0]; bar(0, base / 2, 0.022, W - 0.04, base, 0.05, 0.5, KD[0] === 'corr' ? 0x8a8a84 : trim);
      // 屋頂線腳
      const corn = roof === 'cornice' || roof === 'mansard' || random() < 0.4;
      if (roof === 'crenel') { for (let q = -W / 2 + 0.45; q < W / 2 - 0.2; q += 0.95) put(S, q, top + 0.22, -0.13, 0.52, 0.46, 0.3, dim, wall); } else { bar(0, top + 0.05, corn ? 0.1 : 0.02, W + (corn ? 0.1 : 0), 0.13, corn ? 0.5 : 0.34, 0.95); if (corn) { bar(0, top - 0.1, 0.1, W, 0.16, 0.24, 0.85); bar(0, top - 0.42, 0.05, W, 0.09, 0.1, 0.8); if (!lean) for (let q = -W / 2 + 0.3; q < W / 2; q += 0.62) bar(q, top - 0.25, 0.1, 0.16, 0.16, 0.2, 0.75); } }
      if (dep > 1.2) {
        const rx = (random() - 0.5) * W * 0.5, back = -dep * 0.5;
        if (roof === 'tile' || roof === 'mansard') { put(prism(), 0, top + 0.08, 0.32, W + 0.12, roof === 'mansard' ? 2.6 : Math.min(2.6, dep * 0.62), roof === 'mansard' ? 1.5 : dep + 0.3, 0.9, roof === 'mansard' ? 0x59606a : [0xa85a3c, 0x8f4a34, 0xb56a48][random() * 3 | 0], 0); if (random() < 0.7) { put(skin('brick'), rx, top + 1.5, back, 0.75, 2.8, 0.6, 0.8, 0xcfb0a0); bar(rx, top + 2.95, back, 0.9, 0.14, 0.75); for (const s of [-0.18, 0.18]) put(pipe, rx + s, top + 3.2, back, 0.2, 0.42, 0.2); } if (roof === 'mansard') for (let q = -W / 2 + 1.6; q < W / 2 - 1; q += 3) { put(S, q, top + 0.95, -0.35, 1.15, 1.5, 1.1, dim, wall); put(win('sash', 0), q, top + 0.95, 0.21, 0.8, 1.05, 1, 0.8); bar(q, top + 1.74, -0.3, 1.4, 0.12, 1.3); } }
        if (roof === 'dome') { put(S, rx, top + 0.5, back, 3, 1, Math.min(3, dep), dim, wall); put(dome(), rx, top + 1, back, 1.45, 1.35, Math.min(1.45, dep / 2), dim, wall); put(pipe, rx, top + 2.6, back, 0.08, 0.7, 0.08); }
        if (roof === 'hut') { put(S, rx, top + 1.15, back, 2.6, 2.3, Math.min(2.4, dep), dim * 0.9, wall); bar(rx, top + 2.35, back, 2.9, 0.14, Math.min(2.8, dep)); put(win(wt === 'arch' ? 'sash' : wt, 0), rx, top + 1.3, back + Math.min(1.2, dep / 2) + 0.02, 0.9, 0.9, 1, 0.8); }
        if (roof === 'tank' || random() < 0.12) for (let q = 0; q < (random() < 0.4 ? 2 : 1); q++) put(tank(), rx + q * 1.9, top - 0.05, back, 1, 1, 1, 0.9, CUR_MAP === 'strait' ? 0xb8bfc2 : 0x7d6a52);
        if (roof === 'billboard' && W > 6.5) { const bi = random() * 3 | 0, y = top + 2.0; put(bill(bi), 0, y, -0.18, 5.4, 2.36, 1, 0.9); bar(0, y, -0.25, 5.6, 2.55, 0.08, 0.3); for (const s of [-2, 0, 2]) { bar(s, top + 1.4, -0.5, 0.1, 2.9, 0.1, 0.35); bar(s, top + 0.5, -1.0, 0.08, 0.08, 1.2, 0.35); } }
        if (roof === 'saw') for (let q = -W / 2 + 1.5; q < W / 2 - 1; q += 3.2) { put(prism(), q + 1.5, top, -Math.min(dep, 4) / 2, Math.min(dep, 4), 1.7, 3, 0.7, 0x767c7c, Math.PI / 2); }
        if (roof === 'vents') for (let q = -W / 2 + 1.6; q < W / 2 - 1; q += 3.4) { put(pipe, q, top + 0.5, back, 0.7, 1.1, 0.7, 0.9); put(pipe, q, top + 1.15, back, 1.05, 0.22, 1.05, 0.8); }
        if (random() < 0.45) put(ant(), -rx, top, back * 0.7, 1, 1, 1, 1, 0x8a8c8c);
      }
      // 樓層線、壁柱、隅石、落水管
      const n = Math.max(1, Math.round(W / C.bay)), bay = W / n, floors = []; for (let y = 4.85; y < top - 1.15; y += 3.1) floors.push(y);
      if (h > 5.5) { bar(0, 3.36, 0.06, W, 0.18, 0.16); for (const y of floors.slice(1)) if (random() < 0.5) bar(0, y - 1.5, 0.045, W, 0.1, 0.1, 0.9); }
      if (KD[0] === 'concrete' || (random() < 0.3 && KD[0] !== 'corr')) for (let j = 0; j <= n; j++) bar(clamp(-W / 2 + j * bay, -W / 2 + 0.18, W / 2 - 0.18), h / 2, 0.05, 0.34, h, 0.12, 0.9);
      else if (!lean && (KD[0] === 'brick' || KD[0] === 'plaster') && random() < 0.4) for (const s of [-1, 1]) for (let y = 0.5, i = 0; y < h - 0.3; y += 0.5, i++) bar(s * (W / 2 - (i % 2 ? 0.2 : 0.3)), y, 0.045, i % 2 ? 0.36 : 0.56, 0.42, 0.07, 0.9);
      { const off = -W / 2 + 0.12; put(pipe, off, top / 2, 0.15, 0.12, top, 0.12, 0.9); for (let y = 0.8; y < top; y += 2.6) put(pipe, off, y, 0.15, 0.17, 0.08, 0.17); }
      const groundKind = random();
      for (let j = 0; j < n; j++) {
        const dx = -W / 2 + (j + 0.5) * bay, wx = cx + nz * dx, wz = cz - nx * dx, along = side ? wz : wx;
        put(dirt, dx, 0.92, 0.05, bay, 1.85, 1); put(floorDirt, dx, 0.011, 0.68, bay, 1, 1.36, 0.74);
        const clear = y => !occupied.some(o => Math.abs(o.p - along) < 1.95 && (o.high ? y > 2 && y < 5.8 : y < 4.3)) && !(y < 3 && signs.some(s => Math.hypot(wx - s.x, wz - s.z) < 2.48));
        const windowAt = (y, t, boarded) => {
          const w = Math.min(bay - 0.5, { sash: 1.15, casement: 1.25, arch: 1.2, lattice: 1.5, bars: 0.95, grid: 3.0, ribbon: bay - 0.45, slide: 1.8, cage: 1.7 }[t]), hh = { sash: 1.85, casement: 1.9, arch: 2.0, lattice: 1.7, bars: 1.1, grid: 1.9, ribbon: 1.25, slide: 1.35, cage: 1.35 }[t], lit = !boarded && random() < 0.11 && !clean, k = lit ? 2 : random() < 0.5 ? 0 : 1, o = t === 'lattice' ? 0.36 : 0.034;
          put(win(t, k), dx, y, o, w, hh, 1, lit ? 0.85 : 0.6 + random() * 0.4);
          if (t === 'lattice') { bar(dx, y - hh / 2 - 0.08, 0.19, w + 0.14, 0.16, 0.42, 0.5, 0x7a5636); bar(dx, y + hh / 2 + 0.08, 0.2, w + 0.24, 0.16, 0.5, 0.5, 0x7a5636); for (const s of [-1, 1]) bar(dx + s * (w / 2 + 0.03), y, 0.18, 0.08, hh, 0.36, 0.45, 0x7a5636); }
          else { const fw = t === 'grid' ? 0.1 : 0.13; if (t !== 'arch') bar(dx, y + hh / 2 + fw / 2, 0.075, w + fw * 2 + (t === 'sash' ? 0.2 : 0), fw * (t === 'sash' ? 1.6 : 1), 0.15); for (const s of [-1, 1]) bar(dx + s * (w / 2 + fw / 2), y - (t === 'arch' ? hh * 0.16 : 0), 0.065, fw, hh * (t === 'arch' ? 0.68 : 1), 0.13); bar(dx, y - hh / 2 - 0.05, 0.12, w + 0.42, 0.1, 0.26); if (t === 'arch') for (let q = 0; q < 7; q++) { const a = (q + 0.5) / 7 * Math.PI; bar(dx + Math.cos(a) * (w / 2 + 0.07), y + hh / 2 - w / 2 + Math.sin(a) * (w / 2 + 0.07), 0.06, 0.2, 0.2, 0.12); } }
          if (hasShut && !boarded && (t === 'sash' || t === 'casement') && bay > w * 2 + 0.5) for (const s of [-1, 1]) if (random() < 0.88) put(shutter(), dx + s * (w * 0.75 + 0.15), y, 0.08, w * 0.5, hh, 0.05, 0.75 + random() * 0.25, shut);
          if (boarded) for (let q = 0; q < 3; q++) put(boards, dx + random() * 0.14 - 0.07, y - 0.54 + q * 0.51 + random() * 0.13, 0.17, w + 0.4, 0.19 + random() * 0.08, 0.05, 0.5 + random() * 0.48);
          if (!boarded && C.ac && t !== 'ribbon' && random() < C.ac) put(acU(), dx + (random() < 0.5 ? -1 : 1) * Math.min(bay / 2 - 0.5, 0.5), y - hh / 2 - 0.55, 0.02, 0.95, 0.95, 1, 0.75 + random() * 0.25);
          else if (!boarded && C.awn && random() < 0.07 && t !== 'grid') put(awning(), dx, y + hh / 2 + 0.15, 0.05, w + 0.4, 0.7, 0.6, 0.8, awn);
        };
        floors.forEach((y, fi) => {
          if (!clear(y)) return; const bal = balLot && bay > 2.3 && y < h - 1 && boxFree(wx + nx * 0.6, wz + nz * 0.6, 0.35, y - 1.4, y + 0.4); if (bal) { const q = Math.min(1.25, (bay - 0.2) / 2.3); put(balStyle ? balc() : solidBalc(), dx, y - 1.15, 0.02, q, 1, 1, 0.9, balStyle ? 0x2c3032 : wall); if (random() < 0.5) for (let c = 0; c < 3; c++) put(cloth(), dx - 0.7 + c * 0.62, y - 0.3 - random() * 0.1, balStyle ? 1.0 : 1.02, 0.5, 0.62 + random() * 0.3, 1, 0.8, [0xc9c2b0, 0x7a3a34, 0x3f5e74, 0xb79a5a, 0x5e6e5a][random() * 5 | 0]); }
          if (random() < 0.93) windowAt(bal ? y + 0.05 : y, wt, false);
        });
        if (!boxFree(wx + nx * 0.65, wz + nz * 0.65, 0.44, 0.2, 2.8) || !clear(1.7)) { continue; }
        const isShop = groundKind < C.shopP ? random() < 0.85 : random() < 0.1;
        if (isShop && bay > 2.4) {
          const k = C.garage ? [5, 1, 5, 4][random() * 4 | 0] : (clean ? [0, 1, 2, 0, 2, 0] : [0, 1, 2, 3, 1, 0])[random() * 6 | 0], sw = Math.min(bay - 0.36, 3.6), fi = shopN++ % C.shop.length;
          put(shop(k), dx, 1.31, 0.057, sw, 2.6, 1, (clean ? 1.15 : 0.75) + random() * 0.3); for (const s of [-1, 1]) bar(dx + s * (sw / 2 + 0.07), 1.4, 0.09, 0.15, 2.8, 0.2, 0.7); bar(dx, 0.05, 0.14, sw + 0.2, 0.1, 0.3, 0.5, 0x9a968c);
          if (j % 2 === 0 || n < 3 || random() < 0.4) { bar(dx, 2.98, 0.14, sw + 0.3, 0.62, 0.26, 0.4); put(fascia(fi), dx, 2.98, 0.276, sw + 0.1, 0.52, 1, 0.95); if (random() < 0.5) { bar(dx, 2.62, 0.24, sw * 0.7, 0.07, 0.2, 0.15); if (!clean) { put(lamp, dx, 2.58, 0.3, sw * 0.62, 0.05, 0.07); put(halo, dx, 2.5, 0.36, 3.6, 1.1, 1, 0.38); put(halo, dx, 1.9, 0.075, 3, 2.6, 1, 0.2); put(pool, dx, 0.018, 0.85, 4.4, 1, 3.4, 0.13); } } else if (!C.garage && random() < 0.75) put(awning(), dx, 2.72, 0.05, sw + 0.1, clean ? 0.7 : 1, clean ? 0.7 : 1, 0.9, awn); }
          else bar(dx, 2.86, 0.1, sw + 0.3, 0.34, 0.2, 0.6);
          if (C.vert && random() < 0.4 && h > 6) { const vi = random() * C.vert.length | 0; put(vsign(vi), dx + bay * 0.42, 4.7, 0.66, 0.85, 2.5, 0.16, 0.95, null, Math.PI / 2); for (const y of [3.7, 5.7]) bar(dx + bay * 0.42, y, 0.3, 0.05, 0.05, 0.6, 0.3); }
        } else if (random() < 0.2 && bay > 2) { put(shop(4), dx, 1.3, 0.057, Math.min(bay - 0.3, 2.9), 2.5, 1, 0.8 + random() * 0.2); bar(dx, 0.07, 0.24, 1.7, 0.14, 0.46, 0.6); bar(dx, 2.7, 0.3, 2.2, 0.1, 0.6, 0.7); }
        else if (random() < 0.7) windowAt(1.75, wt === 'lattice' || wt === 'ribbon' ? 'bars' : wt, random() < 0.62 && !clean);
        else if (random() < 0.75 && !clean) { const pi = random() * 4 | 0; put(poster(pi), dx, 1.55, 0.06, pi ? 2.1 : 1.5, pi ? 1.9 : 1.5, 1, 0.8); }
        else { bar(dx, 1.35, 0.1, 0.5, 0.72, 0.18, 0.7, 0x8f9794); put(pipe, dx, 2.6, 0.1, 0.05, 1.8, 0.05); }
      }
    }
  }
  flush();
}
// 拱窗:下方直邊、上緣半圓 (單位大小)
function ckArchGeo() { const s = new THREE.Shape(); s.moveTo(-0.5, -0.5); s.lineTo(0.5, -0.5); s.lineTo(0.5, 0.2); s.absellipse(0, 0.2, 0.5, 0.3, 0, Math.PI, false); s.lineTo(-0.5, -0.5); const g = new THREE.ShapeGeometry(s, 10), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) + 0.5, P.getY(i) + 0.5); return g; }
const ckRoofTex = () => { const r = ckRnd(21), t = ckTex(256, 256, g => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = 150 + r() * 90 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x * 16, y * 16, 16, 16); g.fillStyle = '#00000070'; g.fillRect(x * 16, y * 16, 2, 16); g.fillRect(x * 16, y * 16 + 13, 16, 3); g.fillStyle = '#ffffff30'; g.fillRect(x * 16 + 6, y * 16, 4, 13); } }, true); t.repeat.set(1.2, 1.2); return t; };
