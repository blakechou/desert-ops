'use strict';
// 北環站 B1 是兩條相通的轉乘走廊。樓梯與 B2 使用實際高度，沒有傳送點。
function buildMetroStation(roof, rails, lights) {
  const bottom = FLOOR.max.y, steel = MATS.metalCap;
  const trim = (x,y,z,w,h,d,m=steel) => lb(DECOR,w,h,d,m,x,y,z);
  const paint = MATS.metroPaint ||= std({color:0x176870,roughness:0.55});
  const amber = MATS.metroAmber ||= std({color:0xd59532,roughness:0.65});
  const tile = MATS.metroTile ||= std({color:0x9aa69e,roughness:0.48});
  // 先把舊隧道接到大廳。上層樓板留出整個樓梯井。
  addBlock(-82,-202,82,36,0.34,'concrete',-0.34,{ao:false});
  roof(-28,4,4,14,5.5); rails(-28,7.2,4,10.8,false);
  roof(4,-18,68,32,7); roof(4,-70,68,-42,6);
  for(const x of [10,48]) roof(x,-42,x+14,-18,4.65);
  roof(48,32,58,54,5.2); roof(-68,54,68,78,1.5);
  // 站名牌，兩條路線以不同色帶區隔。
  function sign(x,y,z,yaw,title,en,line='B1') {
    const key='station_'+title;
    if (!MATS[key]) {
      const c=makeCanvas(768,160), g=c.getContext('2d');
      g.fillStyle='#10191d'; g.fillRect(0,0,768,160);
      g.fillStyle=line==='B1'?'#197d83':'#c67d24'; g.fillRect(0,0,146,160); g.fillRect(0,151,768,9);
      g.fillStyle='#f9edcb'; g.font='bold 76px sans-serif';g.fillText(line,18,105,110);
      g.font='bold 62px sans-serif';g.fillText(title,176,81,568);
      g.font='bold 31px sans-serif';g.fillStyle='#bfcac6';g.fillText(en,180,130,550);
      MATS[key]=new THREE.MeshBasicMaterial({map:canvasTex(c,{srgb:true,repeat:false})});
    }
    const holder=new THREE.Group(); holder.position.set(x,y,z); holder.rotation.y=yaw; DECOR.add(holder);
    lb(holder,5.22,1.12,0.16,steel,0,0,0);
    for(const d of [-1,1]) {
      const board=new THREE.Mesh(new THREE.PlaneGeometry(5.1,1.06),MATS[key]);
      board.position.z=d*0.086; board.rotation.y=d<0?Math.PI:0; holder.add(board);
    }
    const ceiling=z>=54?1.1:z<=-42?5.6:z< -18?4.25:x<4?5.1:6.6;
    for(const dx of [-2,2]) lb(holder,0.045,ceiling-y,0.045,steel,dx,(ceiling-y)/2,0);
  }
  sign(-9,3.5,9,Math.PI/2,'北環站','NORTH LOOP   /   TRANSFER');
  sign(17,3.6,-14,0,'一號月台','PLATFORM  01    •    WEST PASSAGE');
  sign(55,3.6,-14,0,'一號月台','PLATFORM  01    •    EAST PASSAGE');
  sign(32,3.75,-56,0,'行控室','SIGNAL CONTROL');
  sign(53,3.65,30,0,'下行樓梯','LOWER TRACK   /   STAFF ONLY','B2');
  sign(51,-1.25,57,0,'二號線','LINE  02    •    NIGHT SERVICE','B2');
  sign(13,-1.35,66,Math.PI/2,'西側分岔','WEST JUNCTION    /    59 m','B2');
  sign(-41.9,-1.02,66,Math.PI/2,'警衛室','SECURITY   /   SAFE ROOM','B2');
  // 票閘、列柱、售票機、候車椅。低矮模型和碰撞共用尺寸。
  for(const x of [9,25,40,62]) for(const z of [-10,18]) {
    addBlock(x-0.58,z-0.58,x+0.58,z+0.58,6.6,'concrete');
    for(const [y,h,m] of [[0.2,0.4,steel],[1.5,0.45,paint],[5.95,0.22,tile]]) trim(x,y,z,1.2,h,1.2,m);
  }
  for(const x of [11,14,20,23,49,52,58,61]) {
    addBlock(x-0.31,-7.2,x+0.31,-5,1.05,'metalCap');
    trim(x,1.07,-6.1,0.64,0.08,2.3,tile); trim(x,1.14,-5.35,0.28,0.08,0.32,MATS.emerg);
  }
  for(const x of [26,30,34,38,42]) {
    addBlock(x-1.25,-18,x+1.25,-16.9,2.85,'metalCap');
    trim(x,1.52,-16.85,1.93,1.44,0.12,paint);trim(x,1.7,-16.76,1.23,0.56,0.08,MATS.glass);
    trim(x,1.11,-16.75,0.84,0.1,0.18,steel);trim(x,2.53,-16.8,1.82,0.1,0.15,MATS.neon);
  }
  for(const z of [22,-47]) for(const x of [14,31,44,61]) {
    addBlock(x-2,z-0.39,x+2,z+0.39,0.5,'metalCap');
    for(let i=-1.5;i<=1.5;i++) {
      trim(x+i,0.52,z,0.94,0.09,0.75,paint); trim(x+i,0.84,z+0.33,0.94,0.63,0.1,paint);
    }
  }
  // 停駛的月台邊，一列黑掉的車窗。
  rails(4,-66,68,-62,false);
  addBlock(12,-65.8,58,-62.2,3.3,'metalCap');
  for(let x=13.5;x<58;x+=3) {
    trim(x,1.94,-62.15,2.54,1.21,0.14,MATS.glass);
    trim(x,1.94,-62.06,0.05,1.21,0.04,steel);
    trim(x,0.97,-62.14,3,0.27,0.15,paint);
  }
  trim(36,0.013,-60,64,0.025,0.37,amber);
  for(const x of [10,22,44,60]) addBlock(x-0.55,-55.6,x+0.55,-54.4,5.6,'concrete');
  for(const x of [10,48]) for(const side of [0.11,13.89]) {
    trim(x+side,1.45,-30,0.24,2.9,24,tile);
    trim(x+side,1.65,-30,0.26,0.31,24,paint);
    for(let z=-41;z< -18;z+=2) trim(x+side,1.45,z,0.27,2.9,0.03,steel);
  }
  cratesAt([[28,6,1.3],[29.3,6,1.3],[43,12,1.4],[23,-32,1.3],[49,-25,1.1],[50,-25,1.1],[8,-49,1.1],[39,-58,1.3]]);
  // 兩跑階梯，中間有平台，外側連續扶手。
  for(let i=0;i<20;i++) {
    const y=(i+1)*bottom/20, z=36+i*0.8+(i>=10?2:0);
    addBlock(48,z,58,z+0.8,0.35,'concrete',y-0.35,{ao:false});
    trim(53,y+0.012,z+0.73,9.94,0.022,0.105,amber);
    for(const x of [48.3,57.7]) if(!(i%2)) trim(x,y+0.55,z,0.055,1.1,0.055);
  }
  addBlock(48,44,58,46,0.35,'concrete',-2.75);
  for(const x of [48.3,57.7]) for(const [a,b,y,h] of [[36,44,1,-1.4],[44,46,-1.4,-1.4],[46,54,-1.4,-3.8]])
    rod(DECOR,new V3(x,y,a),new V3(x,h,b),0.052,steel);
  // 下層軌枕與轉轍點，兩股鐵路繞過警衛室。
  for(let x=67;x>=-67;x-=0.85) {
    const split=clamp((-x-19)/17,0,1);
    for(const dir of split>0?[-1,1]:[1]) {
      const z=66+dir*split*8.6;
      trim(x,bottom+0.04,z,0.23,0.08,2.78,MATS.wood);
      for(const d of [-0.75,0.75]) {
        const dz=split>0 && split<1 ? 0.43*dir : 0;
        rod(DECOR,new V3(x+0.44,bottom+0.13,z+d-dz/2),new V3(x-0.44,bottom+0.13,z+d+dz/2),0.088,MATS.rail);
      }
    }
  }
  for(let x=-20;x<41;x+=6) {
    trim(x,0.68,66,0.36,0.48,12);
    for(const z of [60.22,71.78]) trim(x,-2.05,z,0.37,5.5,0.42);
    trim(x,-1.55,60.37,0.19,0.38,0.21,MATS.emerg);
  }
  for(const z of [61.4,61.9,70.6]) trim(10,0.18,z,60,0.17,0.19,steel);
  for(const z of [57.5,74.5]) addBlock(-67,z-1.8,-61,z+1.8,3.1,'container',bottom);
  for(const x of [-29, -38]) for(const z of [60,72]) {
    trim(x,-3.12,z,0.13,3.36,0.13);trim(x,-1.53,z,0.48,0.84,0.34);
    trim(x+0.25,-1.4,z,0.09,0.24,0.23,MATS.emerg);
  }
  for(const x of [16,54]) for(const z of [-25,-38]) trim(x,4.12,z,3.8,0.08,0.24,MATS.neon);
  for(const x of [12,34,56]) for(const z of [3,25,-51]) trim(x,z<0?5.36:6.38,z,4.8,0.1,0.24,MATS.neon);
  // 封站告示、時刻板與路線色帶皆在建圖時合批。
  const display=(key,x,y,z,yaw,w,h,draw)=>{
    if(!MATS[key]){
      const c=makeCanvas(768,384),g=c.getContext('2d');draw(g);
      for(let i=0;i<5200;i++) {g.fillStyle=i%2?'#12160935':'#cebb8e18';g.fillRect(srand()*768,srand()*384,srand()*5,1+srand()*3);}
      MATS[key]=new THREE.MeshBasicMaterial({map:canvasTex(c,{srgb:true,repeat:false})});
    }
    const frame=new THREE.Group();frame.position.set(x,y,z);frame.rotation.y=yaw;DECOR.add(frame);
    lb(frame,w+0.16,h+0.16,0.14,steel,0,0,0);
    const face=new THREE.Mesh(new THREE.PlaneGeometry(w,h),MATS[key]);face.position.z=0.08;frame.add(face);
  };
  const schedule=g=>{
    g.fillStyle='#0c1619';g.fillRect(0,0,768,384);g.fillStyle='#c67d24';g.fillRect(0,0,768,72);
    g.fillStyle='#fff1cf';g.font='bold 41px sans-serif';g.fillText('北環站    NIGHT SERVICE',24,52);
    for(const [i,name] of ['西岔    WEST JCT','霧港    HARBOUR','環城    LOOP'].entries()){
      const y=148+i*91;
      g.fillStyle='#293336';g.fillRect(16,y+17,736,2);
      g.fillStyle='#aec6bb';g.fillText(name,191,y);g.fillStyle='#ffc25b';
      g.fillText(['02:13','02:17','02:25'][i],28,y);g.fillText('停駛',630,y);
    }
  };
  const notice=g=>{
    g.fillStyle='#bbb298';g.fillRect(0,0,768,384);g.fillStyle='#812e20';g.fillRect(16,18,736,93);
    g.fillStyle='#ffefd0';g.font='900 58px sans-serif';g.fillText('緊急封站   CLOSED',43,85);
    g.fillStyle='#292921';g.font='bold 38px sans-serif';g.fillText('地面出口已封閉　請勿折返',48,176);
    g.fillText('B2　西岔警衛室  /  SECURITY',48,244);
    for(let i=0;i<13;i++){g.fillRect(20+i*56,298,33,52);}
  };
  display('nightTable',34,4.02,-17.8,0,7.4,3.6,schedule);
  display('nightTable',33,2.1,-61.85,0,4.4,2.2,schedule);
  for(const x of [16,54]) for(const z of [-34,-26]) {
    display('closedStation',x-5.56,1.85,z,Math.PI/2,3.6,1.8,notice);
    trim(x-5.72,0.21,z,0.15,0.4,7.96,steel);
  }
  for(const x of [9,25,40,62]) {
    trim(x,5.84,4,0.28,0.36,28,steel);
    trim(x+0.56,5.9,4,0.17,0.2,28,paint);
  }
  // 失物與行李架，讓兩條轉乘通道有不同輪廓。
  for(const [x,z] of [[12,-27],[21,-39],[35,21],[17,-48],[47,23],[56,-46],[59,-32]]) {
    for(let i=0;i<3;i++) {
      const px=x+i*0.66,pz=z+srand()*0.65,h=0.32+srand()*0.54;
      trim(px,h/2,pz,0.58,h,0.42,i===0?paint:i===1?MATS.olive:steel);
      trim(px,h+0.046,pz,0.23,0.092,0.07,steel);
      trim(px,h/2,pz,0.074,h+0.01,0.44,MATS.grille);
    }
  }
  // 警衛室的窗柵、交班桌和監視牆，避開中間的門扇與隊員集合點。
  for(const z of [63.57,68.43]){
    trim(-42.62,-3.25,z,0.2,1.24,2.28,steel);
    trim(-42.49,-3.25,z,0.08,1.02,2.06,MATS.glass);
    for(let j=-3;j<=3;j++)trim(-42.4,-3.25,z+j*0.31,0.048,1.07,0.044,steel);
    trim(-42.55,-2.31,z,0.33,0.12,2.4,amber);
    trim(-42.55,-4.55,z,0.3,0.5,2.45,paint);
  }
  trim(-42.42,-2.05,66,0.4,0.075,1.76,MATS.neon);
  trim(-48.48,-4.04,66,0.8,0.11,2.54,MATS.wood);
  for(const z of [65,67])trim(-48.48,-4.4,z,0.65,0.8,0.06,steel);
  for(const z of [65.4,66.6]){
    trim(-48.73,-3.57,z,0.26,0.72,1.13,steel);
    trim(-48.56,-3.57,z,0.1,0.57,1,paint);
    trim(-48.28,-3.96,z,0.27,0.045,0.76,MATS.grille);
  }
  display('closedStation',-48.88,-2.57,66,Math.PI/2,1.9,0.93,notice);
  for(const z of [55.2,76.8])for(let x=-61;x<=-26;x+=7){
    trim(x,-1.85,z,0.44,5.88,0.5,steel);
    trim(x,-3.23,z,0.46,0.34,0.54,amber);
    trim(x,0.47,z,6.98,0.3,0.55,steel);
  }
  lights([[-11,4,9],[16,3.8,-34],[54,3.8,-23],[53,1,45],[4,-1,65]],0xe87739,1.4,19);
  lights([[18,5,6],[52,5,19],[34,5,-54],[53,-0.6,66],[-36,-0.6,66]],0x92c6dc,1.7,25);
}

// 主機決定各班次位置，沿用謎題封包的 d 與 read，重連後不重抽。
function metroItems(kind) {
  const positions = {
    switch:[[-58,7],[-48,27],[-32,14]],
    signal:[[14,-58],[36,-45],[57,-57]],
    code:[[13,20],[37,-10],[63,7]]
  };
  const minutes=[13,17,25];
  for(let i=2;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [minutes[i],minutes[j]]=[minutes[j],minutes[i]];
  }
  return positions[kind].map(([x,z],i)=>({x,z,y:topGround(x,z),on:0,read:0,
    d:kind==='signal'?minutes[i]:Math.floor(Math.random()*10)}));
}
function metroLabel(g, text, y, color='#a6e8ed', width=2.3) {
  const c=makeCanvas(512,112), ink=c.getContext('2d');
  ink.fillStyle='#101b20'; ink.fillRect(0,0,512,112);
  ink.fillStyle=color; ink.font='bold 65px sans-serif'; ink.textAlign='center';
  ink.fillText(text,256,79,476); ink.fillRect(0,104,512,8);
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:canvasTex(c,{srgb:true,repeat:false})}));
  s.scale.set(width,width*112/512,1); s.position.y=y; g.add(s);
  return s;
}
function metroSignal(Z,c,a) {
  const next=Math.min(...Z.items.filter(q=>!q.read).map(q=>q.d));
  if(c.d!==next) {
    for(const q of Z.items) q.read=0;
    const msg='班次順序錯誤，號誌重置！先找最早發車的班次。';
    hintA(a,msg,3); NET.ev({t:'hi',s:msg,d:3});
    ZM.hordeT=Math.min(ZM.hordeT,game.time+3);
    Snd.play('zAlarm',{vol:0.45,rate:0.72});
  } else {
    c.read=1;
    Snd.play('pickup',{vol:0.65});
    if(Z.items.every(q=>q.read)) { zmPuzDone(); return true; }
  }
  zmPuzSend(); return true;
}
function metroBuildGate() {
  const g=zmAddMesh(new THREE.Group());
  g.position.set(53,0,33);
  const M=zmCageMats();
  for(let i=0;i<20;i++) {
    const slat=new THREE.Mesh(M.box,i%3?M.bar:M.lock);
    slat.scale.set(10,0.16,0.3); slat.position.y=0.12+i*0.24; g.add(slat);
  }
  const b={min:{x:48,y:0,z:32.85},max:{x:58,y:4.8,z:33.15},mat:'metal'};
  boxes.push(b); buildCollisionGrid();
  const panel=zmAddMesh(new THREE.Group()); panel.position.set(49,0,29);
  lb(panel,0.26,1.3,0.24,M.bar,0,0.65,0);
  lb(panel,0.7,0.72,0.45,M.lock,0,1.36,0);
  lb(panel,0.48,0.2,0.49,MATS.emerg,0,1.43,0);
  const label=metroLabel(panel,'緊急開門  ⚠',2.12,'#ff9565');
  ZM.metro={g,b,label,panel,release:ZM.pts.findIndex(p=>p.kind==='code'),event:-1};
}
function metroClear() {
  const m=ZM.metro;if(!m)return;
  const i=boxes.indexOf(m.b); if(i>=0){boxes.splice(i,1);buildCollisionGrid();}
  m.label.material.map.dispose(); m.label.material.dispose();
  ZM.metro=null;
}
function metroBlocked(n,pad=0) {
  return ZM.metro && ((!ZM.gate?.open && n.x > -27-pad) ||
    (ZM.metro.g.visible && (n.z>=54 || (n.z>32-pad && n.x>0))));
}
function metroTick() {
  const m=ZM.metro;if(!m)return;
  const t=game.time,Z=ZM.puz;
  if(Z && Z.bypass && !NET.client && t>=Z.bypass) zmPuzDone();
  if(ZM.stage>=m.release && m.g.visible) {
    m.g.visible=false; m.panel.visible=false;
    const idx=boxes.indexOf(m.b);if(idx>=0){boxes.splice(idx,1);buildCollisionGrid();}
    Snd.play('zDoor',{pos:m.g.position.clone(),vol:0.86,rate:0.68});
  }
  if(m.event!==ZM.stage) {
    m.event=ZM.stage; m.at=t;
    const kind=ZM.pts[ZM.stage]?.kind;
    if(kind==='signal' || ZM.stage===4) Snd.play('metroChime',{vol:0.42,rev:0.6,rate:kind==='signal'?0.76:1});
    if(ZM.stage===7) Snd.play('metroRumble',{vol:0.62,rev:0.55});
    if(kind==='radio' || kind==='code') {
      for(let i=0;i<3;i++) Snd.play('zDoor',{vol:0.31,rate:0.7+i*0.04,delay:i*0.57,rev:0.52});
      Snd.play('zFar',{delay:2,vol:0.57,rev:0.7,rate:0.68});
    }
  }
  // 返回票廳時，從隊伍選擇的走廊另一頭傳來近距離聲音。
  if (ZM.stage===5 && !m.echo && player?.alive && player.pos.z > -39 && player.pos.z < -21) {
    m.echo=true;
    const back=new V3(player.pos.x,1.3,player.pos.z-5);
    Snd.play('zGroan',{pos:back,rate:0.72,range:12,vol:0.83,rev:0.46});
    Snd.play('zSweep',{pos:back,delay:1.6,range:12,vol:0.54});
  }
  const age=t-m.at;
  // 斷電後短暫壓暗，保留手電筒和疏散燈。
  const blackout=ZM.stage===5 || ZM.stage===8;
  m.light=blackout && age<4 ? 0.42+0.58*sst(2.6,4,age) : 1;
  hemi.intensity=blackout && age<4 ? 0.12+0.32*sst(2.6,4,age) : 0.44;
  if (Z?.bypass && !m.alarm) {
    m.alarm=true; Snd.play('zAlarm',{pos:m.panel.position.clone(),vol:0.55,range:18,rate:0.8});
  }
  if (ZM.stage===8 && !NET.client && !m.rush) {
    m.rush=true; ZM.hordeSpot=null; ZM.hordeT=t+2; ZM.hordeLeft+=6;
  }
}

// 失真的報站提示音和另一條軌道傳來的滾動聲。
SFX.metroChime=[1,sr=>{
  const a=DSP.arr(sr,3.6);
  for(const [i,f] of [659,494,523,329].entries()) {
    const note=sM(sr,2,[[f,0.54,1],[f*1.008,0.42,0.53],[f*2.03,0.22,0.2]]);
    for(let j=0;j<note.length;j++)note[j]*=Math.min(1,j/(sr*0.013));
    DSP.mix(a,note,i*0.48*sr,0.67);
  }
  return DSP.fade(DSP.norm(a,0.66),sr,0.18);
}];
SFX.metroRumble=[1,sr=>{
  const a=sN(sr,5,{type:'lp',f0:145,f1:56,attack:1.3,hold:2,decay:0.9});
  const clank=sM(sr,0.4,[[92,0.08,1],[450,0.06,0.39],[940,0.11,0.17]]);
  for(let j=0;j<12;j++)for(const dt of [0,0.085])DSP.mix(a,clank,(j*0.37+dt)*sr,0.36*Math.sin(j*Math.PI/12));
  return DSP.fade(DSP.norm(a,0.81),sr,0.25);
}];
