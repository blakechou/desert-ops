'use strict';
// 兩條樓梯共用北環站的樓層高度，起點在兩股軌道之間。
MAPDEFS.aquarium={
  name:'閉館之後',sub:'北環海生館',zmOnly:true,floorY:-4.8,navStep:1,
  walk:[[-66,54,-18,78],[-40,36,-28,54],[-66,0,-10,36],
    [-62,-24,-52,0],[-28,-24,-18,0],[-66,-58,-10,-24],[-10,-46,14,-34],
    [14,-68,66,-20],[36,-20,48,54],[24,54,68,78]],
  sites:{A:{x1:-60,z1:2,x2:-16,z2:32,plant:[-38,18]},B:{x1:18,z1:-62,x2:60,z2:-26,plant:[40,-42]}},
  spawn:{T:{x:-46,z:66},CT:{x:52,z:66}},hostages:[],hostageRoom:[-46,66],rescue:{x:52,z:66,r:8},
  pts:{tsp:[-46,66],ctsp:[52,66],A:[-38,18],B:[40,-42]},
  zmRoute:[[-46,66],[-34,66],[-34,30],[-38,18],[-40,-40],[20,-40],[40,-36],[42,-14],[42,28]],
  zmGate:[36,-6.4,48,-5.6,5.6],zmRoom:{cx:52,cz:66,rot:3},
  noDecor:()=>true,noCity:true,blockH:()=>11,theme:MAPDEFS.tunnel.theme,build:buildAquarium
};
function buildAquarium(){
  const steel=MATS.metalCap,mat=(k,c)=>MATS[k] ||= std({color:c});
  const teal=mat('aqTeal',0x166267),bone=mat('aqBone',0xe8d5af),gold=mat('aqGold',0xdf9431);
  const glow=MATS.aqIce ||= new THREE.MeshBasicMaterial({color:0x61ecff});
  const warn=MATS.aqRed ||= new THREE.MeshBasicMaterial({color:0xff4c22});
  const box=(x,y,z,w,h,d,m=steel)=>lb(DECOR,w,h,d,m,x,y,z);
  const line=(a,b,r,m=steel)=>rod(DECOR,new V3(...a),new V3(...b),r,m);
  const wall=(x1,z1,x2,z2,h,y=0,m='concrete')=>addBlock(x1,z1,x2,z2,h,m,y,{ao:false});
  function board(x,y,z,angle,title,en,w=5){
    const key='aq_'+title;
    if(!MATS[key]){
      const cv=makeCanvas(768,168),ctx=cv.getContext('2d');
      ctx.fillStyle='#09232b';ctx.fillRect(0,0,768,168);
      ctx.fillStyle='#43c7c4';ctx.fillRect(0,156,768,12);
      ctx.fillStyle='#ffcd77';ctx.font='bold 77px sans-serif';ctx.fillText('06',22,108);
      ctx.fillStyle='#fff2d7';ctx.font='bold 66px sans-serif';ctx.fillText(title,151,82,604);
      ctx.font='bold 33px sans-serif';ctx.fillStyle='#9fd6db';ctx.fillText(en,154,135,596);
      MATS[key]=new THREE.MeshBasicMaterial({map:canvasTex(cv,{srgb:true,repeat:false})});
    }
    const g=campaignGroup(DECOR,x,y,z);g.rotation.y=angle;
    lb(g,w+.15,w*.22+.12,.15,steel,0,0,0);
    for(const d of [-1,1]){
      const p=new THREE.Mesh(new THREE.PlaneGeometry(w,w*.22),MATS[key]);
      p.rotation.y=d<0?Math.PI:0;p.position.z=.082*d;g.add(p);
      const roof=z>=54?1:z>36?5.4:9.4;
      lb(g,.04,roof-y,.04,steel,d*w*.4,(roof-y)/2,0);
    }
  }
  wall(-72,-80,72,36,.4,-.4);
  // 警衛室，保留東向門洞，軌道與前章對齊。
  for(const z of [62,70])wall(-49.3,z-.12,-42.7,z+.12,3.1,-4.8);
  wall(-49.3,62,-49.06,70,3.1,-4.8);
  for(const z of [62,67])wall(-42.94,z,-42.7,z+3,3.1,-4.8);
  wall(-42.94,65,-42.7,67,.7,-2.4);slab(-49.3,62,-42.7,70,-1.54,.16);
  box(-46,-1.74,66,1.6,.07,.22,glow);
  for(const z of [57.4,74.6]){
    for(let x=-65;x<-18;x+=.9)box(x,-4.76,z,.23,.08,2.8,MATS.wood);
    for(const s of [-1,1])box(-42,-4.68,z+s*.75,48,.14,.12);
  }
  for(const [x1,x2] of [[-66,-18],[24,68]])slab(x1,54,x2,78,1.45,.4);
  for(const x of [-34,42]){
    slab(x-6,36,x+6,54,5.8,.4);
    wall(x-6,36,x+6,36.4,4.4,5.4);
    wall(x-6,53.6,x+6,54,4.7,1.05);
    for(let i=0;i<20;i++){
      const y=-.24*(i+1),z=36+i*.8+(i>=10?2:0);
      wall(x-6,z,x+6,z+.8,.35,y-.35);
      box(x,y+.012,z+.73,11.98,.02,.11,gold);
    }
    wall(x-6,44,x+6,46,.35,-2.75);
    for(const s of [-5.7,5.7])line([x+s,1,36],[x+s,-3.8,54],.064,glow);
  }
  for(const [x,z,X,Z] of MAPDEFS.aquarium.walk)if(Z<=36||z===-20)slab(x,z,X,Math.min(Z,36),9.8,.4);
  board(-34,-1.22,56,0,'海生館  ↑','STAFF ENTRANCE  /  B2');
  board(-34,4,33,0,'鯨落大廳','WHALE HALL',7);
  board(-40,4.2,.32,0,'北環海生館','NORTH LOOP   /   OCEANARIUM',12);
  for(const x of [-49,-46,-34,-31]){
    box(x,4.7,.19,2.5,9.4,.32,teal);
    box(x,2,.4,2.5,.12,.14,glow);
    for(let i=0;i<5;i++)box(x,1+i*.11,.41,2,.05,.1,gold);
  }
  // 兩翼設置掩體，保留中央光路與通往病房的動線。
  for(const [x,z] of [[-55,19],[-20,19],[25,-37],[55,-36],[35,-56],[47,-56]]){
    wall(x-2.3,z-.7,x+2.3,z+.7,1.05,0,'metalCap');
    box(x,1.12,z,4.7,.14,1.48,teal);
    for(const side of [-1,1]){
      box(x,.87,z+side*.705,4.55,.08,.04,gold);
      for(let i=-1;i<=1;i++)box(x+1.48*i,.46,z+side*.71,1.35,.55,.05,teal);
    }
  }
  board(-57,3.8,1,0,'標本庫','SPECIMENS');
  board(-23,3.8,1,0,'隔離病房','ISOLATION');
  board(0,3.7,-40,Math.PI/2,'深水觀測池','DEEP TANK');
  board(42,4,-19,0,'海底隧道','OCEAN TUBE');
  board(42,3.5,34,0,'救生艙  ↓','EMERGENCY LOCK');
  board(43,-1.25,66,Math.PI/2,'氣密室','AIRLOCK  /  B2');
  // 吊掛鯨骨。逐節收窄脊椎與肋弓。
  for(let i=0;i<29;i++){
    const x=-52+i,r=3.3*Math.sin((i+2)*.112),y=7.3+.45*Math.sin(i*.2);
    line([x,y,18],[x+1,y+.09*Math.cos(i*.2),18],.12+r*.055,bone);
    box(x,y+.32,18,.24,.8,.16,bone);
    if(i%6===0)line([x,y,18],[x,9.4,18],.023);
    for(const s of [-1,1]){
      if(i>=5&&i<22){
        const pts=[[x,y,18],[x+.1,y-.4,18+s*r*.85],[x+.22,y-1.5,18+s*r],[x+.55,y-r,18+s*r*.58],[x+.72,y-r-.1,18+s*r*.24]];
        for(let j=1;j<pts.length;j++)line(pts[j-1],pts[j],.12-j*.012,bone);
      }
      if(i<5)line([x,y,18],[x-3,y-.9,18+s*(.4+i*.36)],.33,bone);
    }
  }
  for(const s of [-1,1]){
    line([-55,6.3,18+s*.4],[-47,5.3,18+s*1.95],.21,bone);
    line([-45,6,18+s*2],[-42,4.3,18+s*6],.24,bone);
    for(let i=0;i<5;i++)line([-42,4.3,18+s*6],[-39+i*.48,4,18+s*(6+i*.45)],.076,bone);
  }
  // 左側標本架，右側棄置病床。兩條走廊在冷藏庫匯合。
  for(let z=-3;z>-24;z-=5){
    wall(-62,z-1.7,-60.5,z+1.7,2.65,0,'metalCap');
    for(let j=0;j<4;j++){
      box(-60.44,.38+j*.61,z,.14,.51,3.18,teal);
      box(-60.33,.4+j*.61,z,.1,.055,.5,bone);
    }
    wall(-20.5,z-.6,-18,z+.6,.67,0,'metalCap');
    box(-19.25,.74,z,2.46,.15,1.16,bone);box(-18.45,.9,z,.55,.22,.88,teal);
    line([-20,.7,z+.51],[-20,2.2,z+.51],.032);box(-20,1.94,z+.51,.22,.37,.11,warn);
  }
  for(const x of [-60,-49,-32,-18])for(const z of [-48,-32]){
    wall(x-1.6,z-1,x+1.6,z+1,2.8,0,'metalCap');
    for(let j=-1;j<=1;j++)for(const s of [-1,1]){
      box(x+j,1.37,z+s*1.01,.94,2.64,.09,teal);box(x+j,1.8,z+s*1.07,.5,.11,.03,bone);
    }
  }
  // 觀測窗、透光隧道與下沉式氣閘。
  // 玻璃池的碰撞範圍獨立於半透明外殼。
  boxes.push({min:{x:36,y:0,z:-47},max:{x:44,y:8,z:-39},mat:'concrete'});
  const sea=MATS.aqSea ||= aquariumGlass();
  for(const [x,z,w] of [[-65.8,18,34],[-10.2,18,34],[14.2,-55,20],[65.8,-44,46],[36.13,15,41],[47.87,15,41]]){
    box(x,4.35,z,.16,8.7,w,sea);
    for(let i=-w/2;i<=w/2;i+=4)box(x,4.4,z+i,.45,9,.15);
    for(const h of [.6,8.4])box(x,h,z,.48,.16,w,glow);
  }
  box(40,4.4,-67.8,51.8,8.8,.2,sea);
  for(let x=16;x<=64;x+=4)box(x,4.4,-67.6,.16,9,.3);
  for(let z=-4;z<36;z+=4){
    for(let i=0;i<16;i++){
      const v=a=>[42+5.95*Math.cos(a*Math.PI/16),1.9+5.95*Math.sin(a*Math.PI/16),z];
      line(v(i),v(i+1),.15);
      line(v(i),v(i+1),.052,glow).position.z+=.15;
    }
    for(const x of [36.45,47.55])box(x,.18,z+2,.34,.36,4,teal);
  }
  box(42,8.15,15,11.8,.1,42,sea);
  for(const [x,z] of [[-57,10],[-57,26],[-19,10],[-19,26],[26,-56],[54,-56],[26,-28],[54,-28],[30,60],[60,74]]){
    const y=z>54?-4.8:0,h=z>54?5.85:9.4;
    wall(x-.72,z-.72,x+.72,z+.72,h,y);
    for(const off of [.28,1.44,h-.48])box(x,y+off,z,1.51,.13,1.51,off===1.44?glow:teal);
  }
  for(const [x,z] of [[-34,56],[-38,17],[-41,-40],[42,-42],[42,12],[42,60]]){
    const y=z>=54?-1.45:3.85;
    pointLights([[x,y,z]],z===-40?0xff6431:0x3dddee,2.8,20);
  }
  for(const z of [-53,-26])for(let x=-62;x<-10;x+=6)box(x,3.5,z,5.6,.13,.16,warn);
}
function aquariumGlass(){
  const cv=makeCanvas(1024,512),g=cv.getContext('2d'),grad=g.createLinearGradient(0,0,0,512);
  grad.addColorStop(0,'#228c9a');grad.addColorStop(.35,'#084356');grad.addColorStop(1,'#021322');
  g.fillStyle=grad;g.fillRect(0,0,1024,512);
  for(let i=0;i<64;i++){
    const x=Math.random()*1200;
    g.fillStyle='rgba(128,245,240,.032)';g.beginPath();g.moveTo(x,0);g.lineTo(x-280,512);g.lineTo(x-150,0);g.fill();
  }
  for(let i=0;i<160;i++){
    const x=Math.random()*1024,y=60+Math.random()*400,r=1+Math.random()*9;
    g.fillStyle='#021722aa';g.beginPath();g.ellipse(x,y,1.7*r,.52*r,-.12,0,Math.PI*2);g.fill();
    g.beginPath();g.moveTo(x-r,y);g.lineTo(x-r*2.5,y-r*.7);g.lineTo(x-r*2.5,y+r*.7);g.fill();
  }
  const map=canvasTex(cv,{srgb:true,repeat:false});
  return new THREE.MeshBasicMaterial({map});
}

const AQUA_TRIALS={
  prism:{n:3,radius:11,title:'鯨骨下的光路',hint:'按 E 讓稜鏡轉四分之一圈。把藍光從 A 引到 B、C，最後照進金色接收環。'},
  listen:{n:2,radius:14,title:'池底的聲音',hint:'在兩座水聽器旁各按一次 E，原地站穩三秒。可以分頭錄音，移動只會中斷自己的錄音。'}
};
const AQ_DIR=[[1,0],[0,1],[-1,0],[0,-1]],AQ_TARGET=[3,0,1];
function aquaItems(P){
  const prism=P.kind==='prism';
  const coords=prism?[[-44,24],[-44,12],[-32,12]]:[[30,-43],[50,-43]];
  return coords.map(([x,z],i)=>({x,y:0,z,on:0,d:i,read:prism?(AQ_TARGET[i]+pick([1,2,3]))%4:0}));
}
function aquaLabel(Z,c){
  return Z.k==='prism'?'轉動稜鏡 '+'ABC'[c.d]:'錄音 '+'左右'[c.d]+'池';
}
function aquaNext(Z){
  return Z.items.find(c=>Z.k==='prism'?c.read!==AQ_TARGET[c.d]:!c.read);
}
function aquaTop(Z){
  if(Z.k==='prism')return '藍光路徑　A → B → C → 金環　｜　已接通 '+(aquaNext(Z)?.d??3)+'/3　·　按 E 轉向';
  return '水聽器　'+Z.items.map(c=>'左右'[c.d]+'池 '+(c.read?'已完成':c.on?'保持靜止 '+Math.max(0,c.on-game.time).toFixed(1)+' 秒':'按 E 開始')).join('　｜　');
}
function aquaBuildTrial(Z){
  Z.root=campaignGroup(scene);
  const dark=std({color:0x243941,metalness:.54}),gold=std({color:0xd29443});
  for(const c of Z.items){
    const g=campaignGroup(Z.root,c.x,0,c.z);
    c.lamp=new THREE.MeshBasicMaterial({color:0xffb03a});
    c.tag=metroLabel(g,aquaLabel(Z,c),2.55,'#9bfdff',2.55);
    c.ring=campaignRing(g,1.1,.034,c.lamp,0,.046,0);c.ring.rotation.x=Math.PI/2;
    lb(g,1,.2,1,dark,0,.1,0);lb(g,.55,1.26,.55,dark,0,.76,0);
    for(const y of [.26,1.23])lb(g,.64,.08,.64,gold,0,y,0);
    if(Z.k==='prism'){
      c.head=campaignGroup(g,0,1.59,0);
      lb(c.head,.75,.52,.12,c.lamp,0,0,0).rotation.y=.785;
      campaignRing(c.head,.43,.048,gold,0,0,0);
      c.ray=lb(c.head,.07,.07,12,c.lamp,0,0,6);
      c.halo=lb(c.head,.26,.26,12,new THREE.MeshBasicMaterial({color:0x53edff,transparent:true,opacity:.12,depthWrite:false}),0,0,6);
    }else{
      for(let i=0;i<4;i++)campaignRing(g,.3-i*.04,.032,c.lamp,0,1.5+i*.12,0).rotation.x=Math.PI/2;
      lb(g,.55,.21,.62,c.lamp,0,1,0);
      rod(g,new V3(0,.16,0),new V3(c.d?-7:7,.14,0),.05,gold);
    }
  }
  aquaTrialTick(Z);
}
function aquaUse(Z,c,a){
  if(Z.k==='prism'){
    if(game.time<(c.wait||0))return false;
    c.wait=game.time+.17;c.read=(c.read+1)%4;
    Snd.play('pickup',{rate:.72+c.d*.18,vol:.5});
    aquaTrialTick(Z);
    if(!aquaNext(Z)){zmPuzDone();return true;}
  }else{
    if(c.on||c.read)return false;
    c.on=game.time+3;c.owner=a;c.start=a.pos.clone();
    Snd.play('metroChime',{rate:1.34,vol:.35});
  }
  zmPuzSend();return true;
}
function aquaTrialTick(Z){
  let live=true;
  for(const c of Z.items){
    if(Z.k==='prism'){
      c.head.rotation.y=(1-c.read)*Math.PI/2;
      c.ray.visible=c.halo.visible=live;
      c.lamp.color.setHex(live?0x56efff:0x997542);
      live=live&&c.read===AQ_TARGET[c.d];
    }else{
      if(!NET.client&&c.on){
        const a=c.owner;
        if(!a||!zmStanding(a)||a.pos.distanceTo(c.start)>.32){
          c.on=0;c.owner=null;
          const msg='腳步聲蓋過錄音，回到水聽器按 E 重試。';
          if(a)hintA(a,msg,2);
          NET.ev({t:'hi',s:msg,d:2});zmPuzSend();
        }else if(game.time>=c.on){
          c.read=1;c.on=0;c.owner=null;
          aquaKnock();
          if(!aquaNext(Z)){zmPuzDone();return;}
          ZM.hordeT=Math.min(ZM.hordeT,game.time+4);zmPuzSend();
        }
      }
      c.lamp.color.setHex(c.read?0x60ff99:c.on?0x4feeff:0xffad53);
      c.ring.scale.setScalar(c.on?1+Math.sin(game.time*6)*.12:1);
      c.tag.visible=!c.read;
    }
  }
}
function aquaKnock(){
  for(const delay of [0,.47,1.31])Snd.play('impMetal',{delay,rate:.38,vol:.7,rev:.8});
}
function aquaScene(){
  const root=campaignGroup(scene),C=ZM.campaign={root,shade:.86};
  const amber=new THREE.MeshBasicMaterial({color:0xffb142});
  const receiver=campaignRing(root,.85,.11,amber,-32,1.59,24);
  lb(root,.27,1,.27,std({color:0x6c4c35}),-32,.5,24);
  const label=metroLabel(receiver,'光學接收環',1.45,'#ffc051');

  const tank=campaignGroup(root,40,0,-43);
  const metal=std({color:0x263d4b,metalness:.67});
  const glass=new THREE.Mesh(new THREE.CylinderGeometry(4,4,8,48,1,true),new THREE.MeshBasicMaterial({color:0x0b8097,transparent:true,opacity:.42,depthWrite:false,side:THREE.DoubleSide}));
  glass.position.y=4;tank.add(glass);
  for(let i=0;i<=4;i++)campaignRing(tank,4.02,.09,metal,0,i*2+.06,0).rotation.x=Math.PI/2;
  for(const h of [.24,7.89]){
    const band=new THREE.Mesh(new THREE.CylinderGeometry(4.14,4.14,.48,48),metal);
    band.position.y=h;tank.add(band);
    campaignRing(tank,4.15,.042,amber,0,h,0).rotation.x=Math.PI/2;
  }
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    lb(tank,.11,8,.11,metal,4*Math.cos(a),4,4*Math.sin(a));
  }
  const phantom=campaignGroup(tank,0,2,0),black=new THREE.MeshBasicMaterial({color:0x000811});
  for(const s of [-1,1]){
    const limb=(a,b,r)=>rod(phantom,new V3(...a),new V3(...b),r,black);
    limb([s*.16,.1,0],[s*.19,-.91,.06],.11);
    limb([s*.27,.72,0],[s*.56,.43,.1],.082);
    limb([s*.56,.43,.1],[s*.63,.96,.28],.077);
  }
  for(const [y,r,h] of [[1.03,.21,.26],[.4,.31,.55]]){
    const m=new THREE.Mesh(new THREE.SphereGeometry(r,16,10),black);m.position.y=y;m.scale.y=h/r;phantom.add(m);
  }
  const particles=new THREE.BufferGeometry(),coords=[];
  for(let i=0;i<240;i++)coords.push(Math.sin(i*173)*2.5,Math.random()*7,Math.cos(i*4)*2.5);
  particles.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
  const bubbles=new THREE.Points(particles,new THREE.PointsMaterial({size:.066,color:0x79efff,transparent:true,opacity:.55}));
  tank.add(bubbles);
  const lamp=new THREE.PointLight(0x43dfff,2.9,17);lamp.position.set(0,4,0);tank.add(lamp);
  // 弧頂外游過的巨影，魚尾獨立擺動。
  const fish=campaignGroup(root,42,7.99,16);
  const body=new THREE.Mesh(new THREE.SphereGeometry(1,24,12),black);
  body.scale.set(1.06,.11,4);fish.add(body);
  const tail=campaignGroup(fish,0,0,-3.5);
  for(const side of [-1,1]){
    const fin=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),black);
    fin.scale.set(2.8,.06,.63);fin.rotation.y=side*.49;fin.position.x=side*1.2;fish.add(fin);
    const fluke=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),black);
    fluke.scale.set(.95,.048,.34);fluke.rotation.y=side*.74;fluke.position.set(side*.53,0,-.45);tail.add(fluke);
  }
  // 撞擊來自玻璃另一側，警報後留下一個空缸。
  C.animate=t=>{
    if(C.last!==ZM.stage){
      C.last=ZM.stage;C.since=t;
      if([1,2,5,7].includes(C.last))Snd.play('aquaCall',{vol:.67,rev:.77,delay:.55});
      if(C.last===8&&!NET.client){ZM.hordeT=t+1.8;ZM.hordeSpot=null;ZM.hordeLeft+=5;}
      if([0,4,8].includes(C.last))aquaKnock();
      if([3,6,7].includes(C.last))Snd.play('metroRumble',{vol:.72,rev:.68,rate:.67});
      if(C.last===8)Snd.play('zFar',{delay:1.4,vol:.78,rev:.82});
    }
    fish.position.z=36-((t-C.since)*4.7)%46;
    fish.rotation.y=Math.PI+.09*Math.sin(t*2);
    tail.rotation.y=.46*Math.sin(t*3.2);
    fish.visible=ZM.stage>=7&&fish.position.z>1&&fish.position.z<31;
    amber.color.setHex(ZM.stage>=3?0x69ffc8:0xffb142);
    label.visible=ZM.stage===2;
    phantom.visible=ZM.stage<6;phantom.position.y=2.6+.31*Math.sin(t*.93);
    phantom.rotation.y=t*.51;phantom.rotation.z=.21*Math.sin(t*.78);
    const p=particles.attributes.position;
    for(let i=0;i<p.count;i++)p.setY(i,(coords[i*3+1]+t*(.32+i%4*.13))%7.9);
    p.needsUpdate=true;
    lamp.intensity=2.4+Math.sin(t*2)*.34;
    C.shade=.83+.035*Math.sin(t*.7)-([3,6,8].includes(ZM.stage) ? .41*Math.max(0,1-(t-C.since)/2.8):0);
  };
}

// 水下的長音隨水壓下沉，再從另一側傳回較短的應答。
SFX.aquaCall=[1,sr=>{
  const out=sN(sr,5,{type:'lp',f0:160,f1:62,attack:1,hold:1,decay:1.4});
  for(const [start,len,pitch,gain] of [[0,3.4,1,.53],[2.85,2.1,.73,.29]]){
    let phase=0;
    for(let j=0;j<Math.floor(sr*len);j++){
      const t=j/sr,u=t/len;
      phase+=Math.PI*2*pitch*(98+85*Math.sin(u*3.6)+3*Math.sin(t*15))/sr;
      out[Math.floor(start*sr)+j]+=gain*Math.sin(Math.PI*u)**2*(Math.sin(phase)+.3*Math.sin(phase*2.01)+.14*Math.sin(phase*3));
    }
  }
  return DSP.fade(DSP.norm(out,.76),sr,.25);
}];
