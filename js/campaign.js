'use strict';
// 以實際的街道、橋面和室內入口定線，保留每局的撤離落點。
const CAMPAIGN_PATH = {
  1:[[38,60],[54,31],[55,0],[49,-47],[0,-62],[-36,-48]],
  2:[[-41,9],[-43,45]],
  '2b':[[-31,-22],[5,-5],[46,46],[54,2],[59,-30]],
  3:[[-61,38],[-13,53],[0,0],[16,-50],[-50,-42],[-48,-61]],
  4:[[-16,-64],[36,-33],[-18,-35],[-26,-4],[54,17],[26,68]]
};
const CAMPAIGN_TRIALS={...AQUA_TRIALS,...COOP_TRIALS,
  lights:{n:3,title:'熄燈令',hint:'靠近燈柱按 E。每個開關會同時切換自己和左右相鄰的燈。熄滅全部三盞。'},
  tune:{n:1,title:'救援頻道',hint:'站在接收器旁，指針進入綠色區域時按 E。分三次鎖定訊號，失誤會保留已鎖定的段落。'},
  valve:{n:4,title:'泵站過載',hint:'按 E 開關閥門，讓開啟的流量總和等於目標。超壓會鳴笛，關小流量就能繼續。'},
  guest:{n:6,title:'最後一名住客',hint:'先讀櫃檯的登記簿與酒吧的留言，再從四個寄物箱中選出站長的房號。'}
};
function campaignSpot(x,z,comp,used=[],r=0.92){
  let best=null,dist=Infinity;
  for(const n of NAV.nodes){
    const d=(n.x-x)**2+(n.z-z)**2;
    if(n.c!==comp || d>=dist || zmInRoomXZ(n.x,n.z,2) || !areaFree(n.x,n.z,r,n.y))continue;
    if(used.some(c=>Math.hypot(c.x-n.x,c.z-n.z)<4.2))continue;
    best=n;dist=d;
  }
  return best;
}
function campaignRoute(start,end,comp){
  const route=CAMPAIGN_PATH[ZM.ch];
  if(!route)return null;
  const path=route.map(([x,z])=>{
    const n=campaignSpot(x,z,comp);
    return n?[n.x,n.z]:[x,z];
  });
  if(ZM.ch==='2')end=((MAPDEFS[CUR_MAP]||{}).zmExit||[-12,68]).slice();
  return [start,...path,end];
}
// 只在主機抽題。d 存題面、read 存操作結果、on 存目標值或調頻冷卻時間。
function campaignItems(P){
  if(COOP_TRIALS[P.kind])return coopItems(P);
  if(AQUA_TRIALS[P.kind])return aquaItems(P);
  const {x,z,kind}=P;
  const layout={
    lights:[[x,z+7],[x,z],[x,z-7]],
    tune:[[x,z]],
    valve:[[x-8,z-3],[x-2,z+6],[x+6,z+4],[x+4,z-7]],
    guest:[[-18,-37],[-30,-41],[-25,-27],[-17,-25],[-5,-29],[-6,-37]]
  };
  const items=[],comp=zmComp(x,z),mask=pick([1,2,4,5]),target=pick([5,7,8,9,10,12]),room=pick([211,212,311,312]);
  const values=shuffle([2,3,5,7]);
  for(const [i,[tx,tz]] of layout[kind].entries()){
    const n=campaignSpot(tx,tz,comp,items,0.7);
    const c={x:n.x,y:n.y,z:n.z,on:0,read:0,d:i};
    if(kind==='lights') c.read=(mask>>i)&1;
    if(kind==='valve'){ c.d=values[i];c.on=target; }
    if(kind==='guest') c.d=i===0?Math.floor(room/100):i===1?room%10:[211,212,311,312][i-2];
    if(kind==='tune') c.d=Math.floor(Math.random()*4);
    items.push(c);
  }
  return items;
}
const pumpSum=Z=>Z.items.reduce((s,c)=>s+c.d*c.read,0);
const guestRoom=Z=>100*Z.items[0].d+10+Z.items[1].d;
function campaignDial(c,t){
  const phase=(t+c.d*0.43)*1.52;
  const needle=0.5+0.49*Math.sin(phase),goal=[0.33,0.72,0.48][c.read];
  return {needle,goal,match:Math.abs(needle-goal)<=0.16 && t>=c.on};
}
function campaignTop(Z){
  if(COOP_TRIALS[Z.k])return coopTop(Z);
  if(AQUA_TRIALS[Z.k])return aquaTop(Z);
  const [a,b]=Z.items;
  if(Z.k==='lights')return '熄滅探照燈　'+Z.items.map((c,i)=>'ABC'[i]+(c.read?' ☀ 亮':' ○ 暗')).join('　')+'　·　開關會連動鄰燈';
  if(Z.k==='valve')return '泵壓 '+pumpSum(Z)+' / '+a.on+'　·　'+Z.items.map(c=>(c.read?'●':'○')+c.d).join('　')+'　·　按 E 開關閥門';
  if(Z.k==='guest')return '登記簿 '+(a.read?a.d+' 樓':'？')+'　·　酒吧留言 '+(b.read?b.d===1?'單號':'雙號':'？')+'　·　'+(a.read&&b.read?'推算站長房號，開啟對應寄物箱':'先找兩份紀錄');
  const dial=campaignDial(a,game.time);
  const bar=Array.from({length:21},(_,i)=>i===Math.round(dial.needle*20)?'▼':Math.abs(i/20-dial.goal)<0.16?'<span style="color:#94ff9d">━</span>':'─').join('');
  return '鎖定 '+a.read+'/3　<b style="font-family:monospace;color:'+(dial.match?'#94ff9d':'#ffd782')+'">'+bar+'</b>　'+(dial.match?'現在按 E':'等指針進入綠區');
}
function campaignLabel(Z,c){
  if(COOP_TRIALS[Z.k])return coopLabel(Z,c);
  if(AQUA_TRIALS[Z.k])return aquaLabel(Z,c);
  if(Z.k==='lights')return '燈柱 '+'ABC'[c.d];
  if(Z.k==='valve')return '流量 +'+c.d;
  if(Z.k==='tune')return '救援接收器';
  return ['櫃檯登記簿','酒吧留言'][Z.items.indexOf(c)]||c.d+' 號箱';
}
function campaignNear(Z,a){
  if(COOP_TRIALS[Z.k])return coopNear(Z,a);
  return Z.items.find((c,i)=>!((Z.k==='guest'&&i<2||Z.k==='listen')&&c.read) && Math.abs(c.y-a.pos.y)<1.45 &&
    Math.hypot(c.x-a.pos.x,c.z-a.pos.z)<2 && los(a.pos.x,a.pos.y+1.3,a.pos.z,c.x,c.y+1,c.z));
}
function campaignUse(Z,c,a){
  if(COOP_TRIALS[Z.k])return coopUse(Z,c,a);
  if(AQUA_TRIALS[Z.k])return aquaUse(Z,c,a);
  const i=Z.items.indexOf(c),t=game.time;
  if(t<(Z.nextUse||0))return false;
  Z.nextUse=t+0.18;
  let wrong='',done=false;
  if(Z.k==='lights'){
    for(const [j,l] of Z.items.entries())if(Math.abs(i-j)<=1) l.read^=1;
    done=Z.items.every(l=>!l.read);
  }else if(Z.k==='tune'){
    if(t<c.on)return false;
    if(campaignDial(c,t).match)done=++c.read===3;
    else wrong='只收到雜訊。等綠色提示再按 E。';
    c.on=t+0.72;
  }else if(Z.k==='valve'){
    c.read^=1;const total=pumpSum(Z);
    done=total===c.on;
    if(total>c.on && c.read)wrong='超壓！關掉一個閥門再試。';
  }else if(i<2){
    c.read=1;
    const line=i===0?'登記簿上的站長住在 '+c.d+' 樓。':'「站長只住'+(c.d===1?'單':'雙')+'號房。他說另一側的鏡子有問題。」';
    hintA(a,line,4);NET.ev({t:'hi',s:line,d:4});
  }else{
    if(!Z.items[0].read||!Z.items[1].read){hintA(a,'先查櫃檯和酒吧的紀錄。',2);return false;}
    done=c.d===guestRoom(Z);
    if(!done)wrong='錯房了！寄物箱裡的鬧鐘響了。';
  }
  if(wrong){
    hintA(a,wrong,2);NET.ev({t:'hi',s:wrong,d:2});
    if(t>=(Z.scare||0)){
      Z.scare=t+10;ZM.hordeT=Math.min(ZM.hordeT,t+3);
      Snd.play('zAlarm',{vol:0.38,rate:0.72});
    }
  }else Snd.play('pickup',{vol:0.48,rate:0.74+i*0.08});
  if(done)zmPuzDone();else zmPuzSend();
  return true;
}
// 沒有站立的真人時才讓電腦接手。枚舉最多 16 種開關狀態，選操作最少的組合。
function campaignNext(Z){
  if(COOP_TRIALS[Z.k])return coopNext(Z);
  if(AQUA_TRIALS[Z.k])return aquaNext(Z);
  const items=Z.items;
  if(Z.k==='tune')return items[0];
  if(Z.k==='guest')return items.slice(0,2).find(q=>!q.read)||items.find(q=>q.d===guestRoom(Z));
  let best=Infinity,first;
  for(let mask=1;mask<(1<<items.length);mask++){
    const changes=items.filter((_,i)=>mask&(1<<i));
    if(changes.length>=best)continue;
    const result=items.map((q,i)=>q.read^(changes.filter(l=>Z.k==='lights'?Math.abs(l.d-i)<=1:l===q).length%2));
    if(Z.k==='lights'?result.every(v=>!v):result.reduce((s,v,i)=>s+v*items[i].d,0)===items[0].on){
      first=changes.find(l=>l.read)||changes[0];best=changes.length;
    }
  }
  return first;
}
function campaignBot(Z,b){
  if(COOP_TRIALS[Z.k])return coopBot(Z,b);
  const standing=zmSv().filter(zmStanding);
  if(standing.some(a=>!a.isBot)||standing[0]!==b)return false;
  const c=campaignNext(Z); if(!c)return false;
  if(campaignNear(Z,b)===c){
    if(Z.k!=='tune'||campaignDial(c,game.time).match)zmPuzUse(b);
    b.path=null;
  }else if(b.curGoal?.pc!==c||!b.path){b.curGoal={p:[c.x,c.z],pc:c};setBotGoal(b,c.x,c.z,c.y);}
  return true;
}

function campaignGroup(parent,x=0,y=0,z=0){
  const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g;
}
function campaignDispose(holder){
  if(!holder?.root)return;
  const mats=new Set();
  holder.root.traverse(m=>{
    if(m.isMesh||m.isPoints)m.geometry.dispose();
    if(m.material)mats.add(m.material);
  });
  for(const m of mats){m.map?.dispose();m.dispose();}
  holder.root.parent?.remove(holder.root);holder.root=null;
}
function campaignRing(g,r,t,m,x,y,z){
  const ring=new THREE.Mesh(new THREE.TorusGeometry(r,t,6,24),m);
  ring.position.set(x,y,z);g.add(ring);return ring;
}
function campaignBuildTrial(Z,preview=false){
  if(COOP_TRIALS[Z.k])return coopBuild(Z);
  if(AQUA_TRIALS[Z.k])return aquaBuildTrial(Z);
  if(!preview){
    campaignDispose(ZM.campaign.preview);
    ZM.campaign.preview=null;
  }
  const root=Z.root=campaignGroup(scene);
  const steel=std({color:0x404b4b,metalness:.5}),edge=std({color:0xd49135}),dark=std({color:0x171c21});
  for(const [i,c] of Z.items.entries()){
    const g=campaignGroup(root,c.x,c.y,c.z),lamp=c.lamp=new THREE.MeshBasicMaterial();
    const note=Z.k==='guest'&&i<2;
    c.tag=metroLabel(g,campaignLabel(Z,c),Z.k==='lights'?4:note?1.82:2.15,'#ffdc92',1.85);
    c.ring=campaignRing(g,.72,.026,lamp,0,.05,0);c.ring.rotation.x=Math.PI/2;
    lb(g,.8,.12,.66,dark,0,.06,0);
    lb(g,.55,1,.44,steel,0,.6,0);
    lb(g,.58,.07,.48,lamp,0,1.08,0);
    if(Z.k==='lights'){
      lb(g,.14,2.2,.14,steel,0,2,0);
      lb(g,.48,.48,.22,edge,0,1,.23);
      lb(g,.19,.27,.09,dark,0,1,.38).rotation.x=.35;
      for(const s of [-1,1]){
        const h=campaignGroup(g,s*.35,3,0); h.rotation.set(.52,s*.42,0);
        lb(h,.69,.56,.42,dark,0,0,0);lb(h,.58,.42,.04,lamp,0,0,.22);
        for(const j of [-1,0,1])lb(h,.65,.024,.1,steel,0,j*.12,.25);
      }
      const cone=new THREE.ConeGeometry(1.8,5.8,24,8,true),shade=[];
      for(let j=0;j<cone.attributes.position.count;j++){
        const v=cone.attributes.uv.getY(j)**2;shade.push(v,v*.9,v*.63);
      }
      cone.setAttribute('color',new THREE.Float32BufferAttribute(shade,3));
      c.beam=new THREE.Mesh(cone,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.21,blending:THREE.AdditiveBlending,depthWrite:false}));
      c.beam.position.set(0,1.6,2.5);c.beam.rotation.x=-1.05;g.add(c.beam);
    }else if(Z.k==='valve'){
      const red=std({color:0xba3821});
      for(const s of [-1,1]){
        rod(g,new V3(s*.47,0,0),new V3(s*.47,1.45,0),.13,steel);
        for(const h of [.28,1.16])campaignRing(g,.145,.035,edge,s*.47,h,0).rotation.x=Math.PI/2;
      }
      rod(g,new V3(-.47,1.39,0),new V3(.47,1.39,0),.13,steel);
      const w=c.wheel=campaignGroup(g,0,1.18,.39);
      campaignRing(w,.36,.045,red,0,0,0);
      for(let j=0;j<3;j++)lb(w,.7,.044,.05,red,0,0,0).rotation.z=j*Math.PI/3;
      lb(w,.09,.09,.18,edge,0,.35,.08);
    }else if(Z.k==='tune'){
      for(const s of [-1,1])rod(g,new V3(.2*s,1,0),new V3(.82*s,2.7,0),.015,steel);
      lb(g,1.38,.53,.68,dark,0,1.35,0);
      lb(g,1.28,.18,.7,lamp,0,1.42,0);
      c.needle=lb(g,.03,.21,.73,dark,0,1.42,0);
      for(let j=-4;j<=4;j++)lb(g,.055,.09,.75,steel,j*.125,1.21,0);
    }else if(note){
      lb(g,1.23,.08,.8,edge,0,1.15,0);
      const paper=campaignGroup(g,0,1.37,.1);paper.rotation.x=-.7;
      lb(paper,.55,.43,.02,std({color:0xffebb9}),0,0,0);
      for(let j=0;j<5;j++)lb(paper,.36,.013,.01,dark,0,j*.05-.11,.015);
    }else{
      lb(g,.8,1.7,.56,dark,0,.9,0);
      for(let j=0;j<3;j++){
        lb(g,.73,.49,.59,steel,0,.37+j*.54,0);
        lb(g,.28,.08,.62,j===2?lamp:edge,0,.41+j*.54,0);
      }
    }
  }
  if(preview){
    ZM.campaign.root.add(root);
    for(const c of Z.items){
      c.tag.visible=c.ring.visible=false;
      c.lamp.color.setHex(c.beam?0xffedbb:0x504135);
    }
  }else campaignTrialTick(Z);
}
// 解開後保留實體設備，撤下互動提示，交給本章統一清理。
function campaignFinish(Z){
  if(!Z?.root||!ZM.campaign)return;
  for(const c of Z.items){
    c.tag.visible=c.ring.visible=false;
    if(c.beam)c.beam.visible=false;
    if(c.ray){c.ray.visible=c.halo.visible=false;c.head.rotation.y=(1-AQ_TARGET[c.d])*Math.PI/2;}
    if(c.wheel)c.wheel.rotation.z=c.read?-1.57:0;
    c.lamp.color.setHex(c.beam?0x1c2023:0x65c59a);
  }
  ZM.campaign.root.add(Z.root);Z.root=null;
}
function campaignTrialTick(Z){
  if(COOP_TRIALS[Z.k])return coopTick(Z);
  if(AQUA_TRIALS[Z.k])return aquaTrialTick(Z);
  for(const [i,c] of Z.items.entries()){
    let color=c.read?0x72fbb2:0xffbd50;
    if(c.beam){c.beam.visible=!!c.read;color=c.read?0xffedbb:0x607280;}
    if(c.wheel)c.wheel.rotation.z+=((c.read?-1.57:0)-c.wheel.rotation.z)*.15;
    if(c.needle){
      const dial=campaignDial(c,game.time);
      c.needle.position.x=(dial.needle-.5)*1.22;
      if(dial.match&&!c.match)Snd.play('pickup',{pos:new V3(c.x,c.y+1,c.z),range:10,vol:.32,rate:1.2});
      c.match=dial.match;color=c.match?0x65ff91:0xf19a37;
    }
    if(Z.k==='guest'&&i<2)c.tag.visible=!c.read;
    c.lamp.color.setHex(color);
  }
}
function campaignBuild(){
  const C=ZM.campaign={root:campaignGroup(scene),shade:1};
  campaignDecor(C);
  const P=ZM.pts.find(p=>CAMPAIGN_TRIALS[p.kind]);
  if(P){
    C.preview={P,k:P.kind,items:campaignItems(P)};
    campaignBuildTrial(C.preview,true);
  }
}
function campaignTick(C){
  C.animate(game.time);
  if(ZM.ch==='6')return;
  if(C.preview && ZM.stage>=C.preview.P.i){
    campaignFinish(C.preview);C.preview=null;
  }
  if(C.stage===ZM.stage)return;
  C.stage=ZM.stage;
  const kind=ZM.pts[ZM.stage]?.kind;
  if(kind==='valve')C.drain=game.time;
  if(kind==='lights'||kind==='valve'||kind==='radio'&&ZM.ch==='1'){
    for(let i=0;i<3;i++)Snd.play('impMetal',{vol:.54,rate:.44+i*.04,delay:.5+i*.61,rev:.65});
    Snd.play('zFar',{delay:2.6,vol:.6,rev:.6});
  }
  if(kind==='guest'||kind==='tune'||kind==='key'&&ZM.ch==='3')Snd.play('metroChime',{rate:kind==='guest' ? .68:1,rev:.63,vol:.6});
  if(kind==='alarm')Snd.play('metroRumble',{rate:.76,rev:.4,vol:.59});
}

// 固定佈景依材質合併。活動吊索、天線、燈光留在獨立群組。
function campaignDecor(C){
  const g=campaignGroup(C.root),ch=ZM.ch;
  const metal=std({color:0x394348,metalness:.55}),rust=std({color:0x983e2c}),brass=std({color:0xb79159,metalness:.48});
  const cloth=std({color:0xaea897}),red=new THREE.MeshBasicMaterial({color:0xff3b16}),warm=new THREE.MeshBasicMaterial({color:0xffcf83});
  const box=(...args)=>lb(g,...args);
  const wire=(a,b,r=.025,m=metal)=>rod(g,new V3(...a),new V3(...b),r,m);
  const sign=(x,y,z,angle,text,w)=>{
    const cv=makeCanvas(1024,192),ctx=cv.getContext('2d');
    ctx.fillStyle='#201f1c';ctx.fillRect(0,0,1024,192);ctx.strokeStyle=ctx.fillStyle='#ffcf82';
    ctx.lineWidth=5;ctx.strokeRect(10,10,1004,172);ctx.font='bold 106px sans-serif';ctx.textAlign='center';ctx.fillText(text,512,134,968);
    for(let i=0;i<850;i++){ctx.fillStyle='rgba(5,4,3,.36)';ctx.fillRect(Math.random()*1024,Math.random()*192,2,Math.random()*13);}
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(w,w*192/1024),new THREE.MeshBasicMaterial({map:canvasTex(cv,{srgb:true,repeat:false})}));
    plane.position.set(x,y,z);plane.rotation.y=angle;g.add(plane);
  };
  const alarm=ZM.pts.find(p=>p.kind==='alarm');
  const lift=()=>ZM.stage<alarm.i?0:ZM.stage>alarm.i||!ZM.finEnd?1:clamp(1-(ZM.finEnd-game.time)/zmD().fin,0,1);
  if(ch==='1'){
    for(const [x,z] of [[54,30],[-36,-48]]){
      for(const s of [-1,1]){
        for(const end of [-1,1])box(.09,3.1,.09,metal,x+s*3,1.55,z+end*2.9);
        box(3.35,.09,6.3,cloth,x+s*1.55,3.54,z).rotation.z=-s*.29;
        box(6.2,.55,.1,rust,x,2.98,z+s*3);
        box(1,.06,1.9,metal,x+s*2,.51,z);
        box(.87,.23,1.84,cloth,x+s*2,.66,z);
        for(const end of [-1,1])box(.82,.5,.07,metal,x+s*2,.25,z+end*.8);
        box(.85,.03,.15,rust,x+s*2,.79,z);
      }
      sign(x,3,z+3.06,0,x>0?'隔離區  /  04':'野戰醫護站',3.4);
      box(1.8,.05,.18,warm,x,3.23,z);
    }
    const mast=campaignGroup(C.root,alarm.x+3,alarm.y,alarm.z);
    for(const s of [-1,1]){
      lb(mast,.09,6,.09,metal,s*.4,3,0);
      for(let i=0;i<6;i++)rod(mast,new V3(s*.4,i,0),new V3(-s*.4,i+1,0),.03,metal);
    }
    lb(mast,3,.08,.1,metal,0,5.6,0);lb(mast,.18,.22,.18,red,0,6.1,0);
    C.animate=t=>{mast.scale.y=.42+lift();C.shade=ZM.stage>=3?.73:.92;};
  }else if(ch==='2'||ch==='2b'){
    const town=ch==='2b',x=town?46:-42,z=town?46:8,h=town?6:2.9,r=town?6:3.5;
    for(const s of [-1,1]){
      const px=x+r*s;
      box(.16,h,.16,metal,px,h/2,z);
      box(.25,.22,.25,red,px,h,z);
      for(const dir of [-1,1]){
        const horn=new THREE.Mesh(new THREE.CylinderGeometry(.46,.12,.75,16,1,true),std({color:0xbeb7a1,side:THREE.DoubleSide}));
        horn.rotation.x=dir*1.8;horn.position.set(px,h-.68,z+dir*.44);g.add(horn);
        box(.32,.32,.34,metal,px,h-.59,z);
      }
    }
    for(let i=-8;i<8;i++){
      const y=j=>h-.8+.7*(j/8)**2;
      wire([x+i*r/8,y(i),z],[x+(i+1)*r/8,y(i+1),z]);
      if(i%3!==1)box(.31,.53,.025,i%2?rust:cloth,x+i*r/8,y(i)-.27,z).rotation.z=i*.034;
    }
    if(town){
      for(let j=-2;j<=2;j++){
        const px=49+j*3;
        box(2.7,8,.4,metal,px,5,73.7);
        box(1.4,4,.1,warm,px,5.5,73.45);
        for(const s of [-1,1])box(.16,4,.2,metal,px+s*.32,5.5,73.33);
        box(1.55,.19,.17,metal,px,5.68,73.32);
      }
      box(15.6,.35,.75,brass,49,9,73.56);
      box(15.5,.23,.7,brass,49,3.35,73.56);
      for(let j=-2;j<=2;j++){
        const px=49+j*3;
        for(const s of [-1,1])box(.2,1.54,.26,brass,px+s*.54,7.44,73.24).rotation.z=s*.62;
        box(1.75,.2,.27,brass,px,4.16,73.24);
      }
      sign(49,2.62,73.2,Math.PI,'緊急廣播  FM 102.1',6);
    }else sign(-42,2.5,4.2,Math.PI,'南向車道  ↑',3.5);
    C.animate=t=>{C.shade=ZM.puz?.k==='tune' ? .78+.045*Math.sin(t*5):.88;};
  }else if(ch==='3'){
    const water=std({color:0x233d49,metalness:.38,roughness:.19,transparent:true,opacity:.67,depthWrite:false});
    const pools=campaignGroup(C.root);
    for(let j=0;j<21;j++){
      const m=new THREE.Mesh(new THREE.CircleGeometry(1,24),water);
      m.position.set(-14+Math.sin(j*4)*10,.012+j*.0006,52+Math.cos(j*7)*8);
      m.rotation.x=-Math.PI/2;m.scale.set(1.8+Math.sin(j),3.7,1);pools.add(m);
    }
    for(const z of [45,60]){
      wire([-24,3.8,z],[-5,3.8,z],.23,rust);
      for(let x=-24;x<=-5;x++)if(x%3===0)campaignRing(g,.25,.045,brass,x,3.8,z).rotation.y=Math.PI/2;
      for(const x of [-24,-5])wire([x,0,z],[x,3.85,z],.22,rust);
      box(3,.1,.2,warm,-14,3.5,z);
    }
    sign(-14,3.13,45.28,0,'P-03  排水泵站',4.6);
    const load=campaignGroup(C.root,alarm.x,4,alarm.z);
    lb(load,7,2.6,2.55,rust,0,0,0);
    for(let j=-8;j<=8;j++)lb(load,.13,2.48,2.65,rust,.39*j,0,0);
    for(const s of [-1,1]){
      lb(load,7.1,.1,2.74,brass,0,1.27*s,0);
      for(const d of [-1,1])rod(load,new V3(s*3.4,1.3,d*1.2),new V3(0,6,0),.042,metal);
      box(.4,16,.5,metal,alarm.x+s*6,8,alarm.z);
      box(.35,.22,.42,red,alarm.x+s*6,16.2,alarm.z);
    }
    box(13,.6,.8,brass,alarm.x,15.6,alarm.z);
    const cable=lb(C.root,.07,1,.07,metal,alarm.x,13,alarm.z);
    C.animate=t=>{
      load.position.y=4+5*lift();load.rotation.z=.042*Math.sin(t*1.6);
      cable.scale.y=15.6-load.position.y-6;cable.position.y=15.6-cable.scale.y/2;
      if(ZM.stage>=2)pools.position.y=-.04*clamp((t-(C.drain??0))/7,0,1);
      C.shade=.9;
    };
  }else if(ch==='4'){
    const velvet=std({color:0x65182c});
    box(30,.012,3,velvet,-13,.046,-32);
    for(const s of [-1,1])box(30,.014,.065,brass,-13,.048,-32+s*1.37);
    for(const x of [-4,-21,-30]){
      wire([x,3.7,-32],[x,2.94,-32],.038,brass);
      campaignRing(g,.78,.05,brass,x,2.94,-32).rotation.x=Math.PI/2;
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4,px=x+.78*Math.sin(a),pz=-32+.78*Math.cos(a);
        box(.12,.32,.12,warm,px,3.08,pz);wire([x,3.45,-32],[px,2.94,pz],.018,brass);
      }
    }
    sign(-18,3.02,-43.7,0,'霧港大飯店   02:13',6);
    sign(2.42,3.46,-32,Math.PI/2,'HOTEL   霧港',4.3);
    for(let j=0;j<10;j++){
      const x=-22+j*.83;
      box(.78,1.8,.28,brass,x,1.16,-43.7);
      for(let k=0;k<3;k++)box(.68,.48,.3,metal,x,.61+k*.55,-43.64);
    }
    for(const [x,z,y] of [[-2,-32,.5],[-7,-27,.5],[-16,-66,0],[-27,-4,0]]){
      for(const s of [-1,1]){
        box(.85,.61,.4,s===1?rust:metal,x+s*.48,y+.32,z);
        box(.28,.12,.12,brass,x+s*.48,y+.66,z);
        for(const d of [-1,1])box(.05,.63,.42,brass,x+s*.48+d*.26,y+.32,z);
      }
    }
    // 酒吧鏡面前的人影在讀到字條後消失。
    const figure=campaignGroup(C.root,-27,0,-43.55);
    const shadow=new THREE.MeshBasicMaterial({color:0x090b0e});
    const head=new THREE.Mesh(new THREE.SphereGeometry(.16,12,10),shadow);
    head.scale.y=1.3;head.position.set(.13,1.82,0);figure.add(head);
    lb(figure,.45,.69,.23,shadow,0,1.33,0).rotation.z=-.09;
    for(const s of [-1,1])rod(figure,new V3(s*.22,1.6,0),new V3(s*.36,1.02,.23),.072,shadow);
    C.animate=()=>{
      const gone=ZM.stage>=3 || ZM.puz?.items[1]?.read;
      if(figure.visible && gone && ZM.puz)Snd.play('zDoor',{rate:.54,rev:.65,vol:.52});
      figure.visible=!gone;
      C.shade=ZM.puz?.k==='guest' ? .82 : .91;
    };
  }
  const batches=new Map();
  for(const m of g.children.slice()){
    m.updateMatrix();m.geometry.applyMatrix4(m.matrix);
    if(!batches.has(m.material))batches.set(m.material,[]);
    batches.get(m.material).push(m.geometry);g.remove(m);
  }
  for(const [material,list] of batches){
    const m=new THREE.Mesh(mergeGeos(list),material);m.receiveShadow=true;g.add(m);
    list.forEach(geo=>geo.dispose());
  }
}
