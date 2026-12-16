'use strict';
// 屍潮街景。立面只用原有的外牆區段，所有物件由章節的 weather 一併回收。
function zmStreets(batch, place, random, signs) {
  const low = game.quality === 'low', port = CUR_MAP === 'harbor', tunnel = CUR_MAP === 'tunnel';
  const city = CUR_MAP === 'town' || CUR_MAP === 'portcity';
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
  const frame = batch(new THREE.BoxGeometry(), std({color: 0xbeb29c, roughness: 0.83}), low ? 4400 : 9200);
  const boards = batch(new THREE.BoxGeometry(), std({color: 0xab8961, map: texture(256, 32, g => {
    g.fillStyle = '#e2ddd0'; g.fillRect(0, 0, 256, 32);
    for (let i = 0; i < 70; i++) { g.fillStyle = '#502f1533'; g.fillRect(random() * 210, random() * 32, random() * 120, 1); }
    g.fillStyle = '#231e19'; for (const x of [19, 235]) for (const y of [7, 24]) g.fillRect(x, y, 3, 3);
  })}), 750);
  // 破掉的玻璃後面透出百葉、窗簾和室內暗影。
  const windows = [0, 1, 2].map(k => panel(texture(192, 224, g => {
    const fade = g.createLinearGradient(0, 0, 60, 224);
    fade.addColorStop(0, k === 2 ? '#ffda8a' : '#576875');
    fade.addColorStop(1, k === 2 ? '#944326' : '#0b1014');
    g.fillStyle = fade; g.fillRect(0, 0, 192, 224);
    for (let j = 0; j < 24; j++) {
      g.fillStyle = k === 2 ? '#29191196' : '#10192077';
      if (k === 1) g.fillRect(j * 8, 0, random() * 7, 224);
      else g.fillRect(0, j * 9, 192, 4);
    }
    for (let y = 0; y < 3; y++) for (let x = 0; x < 2; x++) {
      const a = x * 96, b = y * 74;
      if (random() < (k === 2 ? 0.22 : 0.46)) {
        g.fillStyle = '#090a0a'; g.beginPath(); g.moveTo(a, b);
        for (let i = 0; i <= 8; i++) g.lineTo(a + i * 12, b + random() ** 2 * 41);
        g.lineTo(a + 96, b + 74); g.lineTo(a + 52, b + 51); g.lineTo(a, b + 74); g.fill();
      }
      g.strokeStyle = '#161719'; g.lineWidth = 7; g.strokeRect(a, b, 96, 74);
      g.strokeStyle = '#baa99266'; g.lineWidth = 1; g.strokeRect(a + 4, b + 4, 88, 66);
    }
  }), 1050, true));
  const shutters = [0,1,2].map(style => panel(texture(384, 320, g => {
    for (let y = 0; y < 320; y += 10) {
      g.fillStyle = y < 20 ? '#252322' : '#585b58'; g.fillRect(0, y, 384, 10);
      g.fillStyle = '#999b90'; g.fillRect(0, y, 384, 2);
      g.fillStyle = '#282725'; g.fillRect(0, y + 8, 384, 2);
    }
    for (let j = 0; j < 180; j++) {
      g.fillStyle = '#49251252'; g.fillRect(random() * 384, 320, random() * 6, -(random() ** 3) * 125);
    }
    g.save(); g.translate(190, 173); g.rotate(-0.13);
    g.globalAlpha = 0.77; g.fillStyle = '#d9d0b4'; g.textAlign = 'center'; g.font = '900 51px sans-serif';
    if (style === 0) g.fillText(port ? 'CUSTOMS' : 'KEEP OUT', 0, 0);
    if (style === 1) {
      g.strokeStyle = '#882614'; g.lineWidth = 17;
      for(const d of [-1,1]) {g.beginPath(); g.moveTo(-75,66*d); g.lineTo(75,-66*d); g.stroke();}
    }
    g.restore();
  }), 300));
  const names = city ? ['RIALTO  •  BAR', 'FARMACIA', 'CAFÉ  CENTRAL', 'MERCATO'] :
    port ? ['COLD STORAGE', 'ATLANTIC  FREIGHT', 'PIER  09', 'DOCKWORKS'] :
    ['MOTOR  POOL', 'GARAGE', 'DEPOT  06', 'TRANSIT'];
  const marquees = names.map((name, i) => panel(texture(512, 96, g => {
    g.fillStyle = ['#74362b','#265552','#324550','#866639'][i]; g.fillRect(0, 0, 512, 96);
    g.lineWidth = 3; g.strokeStyle = '#d8c494'; g.strokeRect(7, 7, 498, 82);
    g.fillStyle = '#f4e5bf'; g.font = '900 51px sans-serif'; g.textAlign = 'center';
    g.fillText(name, 256, 67, 460);
    for (let j = 0; j < 110; j++) {
      g.fillStyle = '#1f171350'; g.fillRect(random() * 512, 0, random() * 8, random() ** 3 * 90);
    }
  }), 110));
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
  const pipe = batch(new THREE.CylinderGeometry(0.5, 0.5, 1, 8), std({color:0x74655a, metalness:0.45}), 1350);
  const grime = texture(256, 256, g => {
    const f = g.createLinearGradient(0, 0, 0, 256);
    f.addColorStop(0, '#17171100'); f.addColorStop(0.8, '#1b171538'); f.addColorStop(1, '#130f0de0');
    g.fillStyle = f; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 950; i++) {
      g.fillStyle = '#21140f37'; g.fillRect(random()*256, 256, 1 + random()*3, -(random()**4)*90);
    }
  });
  const dirt = batch(plane(), new THREE.MeshBasicMaterial({map:grime,transparent:true,depthWrite:false}), 960);
  const floorDirt = batch(plane().rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshBasicMaterial({
    map:grime.clone(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  }), 960);
  floorDirt.material.map.needsUpdate = true;
  let storefront = 0;
  const noDecor = MAPDEFS[CUR_MAP].noDecor;
  for (const {b, face, a0, a1, occupied} of streetFronts) {
    const side = face[1] === 'x', dir = face[0] === '+' ? 1 : -1;
    const edge = (dir === 1 ? b.max : b.min)[face[1]], h = b.max.y;
    const nx = side ? dir : 0, nz = side ? 0 : dir, yaw = Math.atan2(nx,nz);
    const n = Math.max(1, Math.floor((a1 - a0) / (port ? 5.9 : 4.15))), bay = (a1 - a0) / n;
    const tint = 0.32 + random()*0.38;
    for (let j = 0; j < n; j++) {
      const p = a0 + (j + 0.5)*bay, x = side ? edge : p, z = side ? p : edge;
      if (noDecor && noDecor(x,z)) continue;
      const put = (m, dx, y, out, w, height, depth, shade = 1) =>
        place(m, x + nx*out + nz*dx, y, z + nz*out - nx*dx, yaw, w, height, depth, shade);
      const bar = (...args) => put(frame, ...args);
      const free = boxFree(x+nx*0.65,z+nz*0.65,0.44,0.2,2.8);
      put(dirt,0,0.92,0.014,bay,1.85,1);
      put(floorDirt,0,0.011,0.68,bay,1,1.36,0.74);
      bar(0,0.21,0.03,bay,0.42,0.085,tint*0.5);
      bar(0,h-0.43,0.065,bay,0.16,0.15,tint);
      if (h > 6) bar(0,3.42,0.04,bay,0.14,0.14,tint);
      if (j % 3 === 0) {
        const off = -bay/2+0.16;
        put(pipe,off,h*0.5,0.16,0.145,h,0.145,0.76);
        for (let y = 0.64; y < h; y += 2.9) put(pipe,off,y,0.16,0.19,0.095,0.19);
      }
      const clear = y => !occupied.some(o => Math.abs(o.p-p)<2.36 && (o.high ? y>2 && y<5.8 : y<4.3))
        && !(y<3 && signs.some(s=>Math.hypot(x-s.x,z-s.z)<2.48));
      const windowAt = (y, boarded) => {
        const width = port ? 2.65 : 1.57, lit = !boarded && random()<0.13;
        bar(0,y,0.06,width+0.23,1.89,0.14,tint*0.38);
        put(windows[lit ? 2 : random()<0.5 ? 0 : 1],0,y,0.136,width,1.67,1,lit ? 0.94 : 0.54+random()*0.45);
        bar(0,y-0.97,0.135,width+0.42,0.13,0.29,tint);
        if (!low) bar(0,y+0.97,0.095,width+0.35,0.145,0.22,tint);
        if (boarded) for(let k=0;k<3;k++) put(boards,random()*0.14-0.07,y-0.54+k*0.51+random()*0.13,0.2,width+0.43,0.19+random()*0.08,0.075,0.5+random()*0.48);
      };
      for(let y=4.85;y<h-1.22;y+=3.18) if(clear(y) && (city || random()<0.8)) windowAt(y,false);
      if (!free || !clear(1.7)) continue;
      if (j%3===1 || random()<(port ? 0.38 : 0.19)) {
        bar(0,1.49,0.065,3.32,2.98,0.15,0.18);
        put(shutters[storefront++ % 3],0,1.28,0.151,3.04,2.52,1);
        for(const dx of [-1.57,1.57]) bar(dx,1.28,0.155,0.1,2.56,0.14,0.45);
        bar(0,2.91,0.18,3.6,0.76,0.4,0.21);
        put(marquees[storefront % 4],0,2.91,0.386,3.48,0.64,1);
        if(random()<0.78) {
          bar(0,2.53,0.32,2.54,0.1,0.32,0.12);
          put(lamp,0,2.48,0.42,2.31,0.054,0.08);
          put(halo,0,2.46,0.48,3.86,1.18,1,0.42);
          put(halo,0,1.95,0.164,3,2.78,1,0.23);
          put(pool,0,0.018,0.85,4.6,1,3.5,0.14);
        }
      } else if (random()<0.76) windowAt(1.63,true);
    }
  }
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
