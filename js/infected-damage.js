'use strict';
// 僅死亡時分離。主機選擇部位，客人接收同一個代碼，碎片只在本地模擬。
function infectedWound() {
  const geo = new THREE.SphereGeometry(1,16,10);
  const p = geo.attributes.position, colors = [];
  for (let i=0; i<p.count; i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    const grain=Math.sin(12*x+5*y)*Math.cos(17*z-6*x);
    const r=1+.12*grain+.07*Math.sin(8*z+2*y);
    p.setXYZ(i,x*r,y*(.76+.37*grain)+.17*Math.sin(8*x),z*r);
    const light=.6+.32*grain+.18*Math.sin(x*23+z*9);
    colors.push(.21*light,.006*light,.009*light);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  return geo;
}
const InfectedDamage = {
  fragments: [], cuts: new WeakMap(), staticMats: new WeakMap(),
  wound: infectedWound(),
  red: std({color:0x6a5a58, vertexColors:true, roughness:.5}),
  // 水平揮砍以準星高度、與瞄準線的橫向距離決定接觸點。傷害值另計。
  blade(v, origin, f, hit) {
    const dx=v.pos.x-origin.x, dz=v.pos.z-origin.z, sc=v.zScale || 1;
    const along=Math.max(0,Math.hypot(dx,dz)-.14);
    const y=hit ? hit.y : origin.y+along*f.y/Math.max(.12,Math.hypot(f.x,f.z));
    const across = dx*f.z-dz*f.x;
    const side = -across*(Math.cos(v.yaw)*f.z+Math.sin(v.yaw)*f.x < 0 ? -1 : 1);
    const height=(y-v.pos.y)/sc;
    if (v.zCrawl) return hit ? ({head:'head',chest:'armR',stomach:'waist',legs:'legL'}[hit.part]) : 'waist';
    if (height<.88) return side<0?'legL':'legR';
    if (height<1.23) return 'waist';
    if (height>1.51 && Math.abs(across)<.2*sc) return 'head';
    return side<0?'armL':'armR';
  },
  shot(part, wid) {
    const w=WEAPONS[wid];
    if (!w || w.type==='knife') return;
    const heavy=w.pellets || w.type==='sniper';
    if (Math.random() < (heavy ? .34 : .12)) return 'burst';
    if (part!=='head' && Math.random() < (heavy ? .38 : .13))
      return (part==='legs'?'leg':'arm') + (Math.random()<.5?'L':'R');
  },
  spray(p, dir, part) {
    if (!nearCam(p,40)) return;
    const back=dir.clone().multiplyScalar(-1);
    back.y+=.23;
    fxBlood(p,back,part==='head'?1.1:.65);
    const drop=rayWorld(p,new V3(0,-1,0),3.3);
    if (drop) addDecal(p.clone().setY(p.y-drop.t),drop.n,'blood',rand(.24,.51));
  },
  // 按靜止姿勢的骨頭權重分區。只切換索引，不更動其他共用同一套蒙皮的敵人。
  partition(g, part) {
    if (!this.cuts.has(g)) this.cuts.set(g,new Map());
    const variants=this.cuts.get(g);
    if (variants.has(part)) return variants.get(part);
    const {skinIndex:bi,skinWeight:bw,position:p}=g.attributes;
    const arm=part==='armL'||part==='armR', left=part.endsWith('L');
    const bone=arm ? (left?BONE.foreL:BONE.foreR) : (left?BONE.kneeL:BONE.kneeR);
    const ankle=left?BONE.ankleL:BONE.ankleR;
    const selected=i=>{
      if(part==='waist') return p.getY(i)>1.035 || bi.getX(i)>=BONE.arms && bi.getX(i)<BONE.ankleL;
      const b=bw.getX(i)>=.5 ? bi.getX(i) : bi.getY(i);
      return b===bone || (!arm && b===ankle);
    };
    const keep=[],take=[],indices=g.index.array;
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i], b=indices[i+1], c=indices[i+2];
      const bucket=selected(a)+selected(b)+selected(c)>=2 ? take : keep;
      bucket.push(a,b,c);
    }
    const rest=new THREE.BufferGeometry();
    for(const name in g.attributes)rest.setAttribute(name,g.attributes[name]);
    rest.setIndex(keep);rest.boundingSphere=g.boundingSphere;
    const result={rest,take};
    variants.set(part,result);
    return result;
  },
  bake(body,indices,origin) {
    const g=new THREE.BufferGeometry(), src=body.geometry.attributes, v=new V3();
    const pos=[],uv=[],color=[],map=new Map(),tri=[];
    for(const i of indices){
      if(!map.has(i)){
        map.set(i,map.size);
        body.boneTransform(i,v).applyMatrix4(body.matrixWorld).sub(origin);
        pos.push(v.x,v.y,v.z);uv.push(src.uv.getX(i),src.uv.getY(i));
        color.push(src.color.getX(i),src.color.getY(i),src.color.getZ(i));
      }
      tri.push(map.get(i));
    }
    g.setIndex(tri);
    for(const [key,arr,size] of [['position',pos,3],['uv',uv,2],['color',color,3]])
      g.setAttribute(key,new THREE.Float32BufferAttribute(arr,size));
    g.computeVertexNormals();
    const m=body.material;
    if(!this.staticMats.has(m)){
      const copy=m.clone();copy.skinning=false;copy.side=THREE.DoubleSide;
      this.staticMats.set(m,copy);
    }
    return new THREE.Mesh(g,this.staticMats.get(m));
  },
  detach(a,part,dir) {
    const u=a.model.userData, body=u.body, sc=a.zScale||1;
    const joint=({head:u.head,waist:u.spine,armL:u.armM['f-1'],armR:u.armM.f1,
      legL:u.legs.L.knee,legR:u.legs.R.knee})[part];
    if(!joint || !body || !body.isSkinnedMesh)return;
    const waist=part==='waist', head=part==='head', arm=part.startsWith('arm');
    const origin=joint.localToWorld(new V3(0,waist ? .115:0,0));
    const chunk=new THREE.Group();
    if(!head){
      const {rest,take}=this.partition(body.geometry,part);
      chunk.add(this.bake(body,take,origin));
      body.geometry=rest;
    }
    if(head||waist){
      for(const o of u.head.children)if(o.isMesh && o.visible){
        const mesh=new THREE.Mesh(o.geometry,o.material);
        o.matrixWorld.decompose(mesh.position,mesh.quaternion,mesh.scale);
        mesh.position.sub(origin);
        if(o.morphTargetInfluences)mesh.morphTargetInfluences=o.morphTargetInfluences.slice();
        chunk.add(mesh);
      }
      u.head.visible=false;
    }
    const radius=waist ? .145:head ? .055:arm ? .051:.069;
    const cap=new THREE.Mesh(this.wound,this.red);
    cap.scale.set(waist ? .171:radius,waist ? .047:radius*.55,waist ? .119:radius);
    cap.position.y=waist ? .115:0;
    joint.add(cap);a.zDamage.caps.push(cap);
    const edge=cap.clone();edge.position.set(0,0,0);edge.quaternion.copy(joint.getWorldQuaternion(new THREE.Quaternion()));edge.scale.multiplyScalar(sc);chunk.add(edge);
    const center=new THREE.Box3().setFromObject(chunk).getCenter(new V3());
    for(const child of chunk.children)child.position.sub(center);
    chunk.position.copy(origin).add(center);scene.add(chunk);
    const vel=dir.clone().multiplyScalar(waist?1.4:2.7);
    vel.x+=rand(-1.6,1.6);vel.z+=rand(-1.6,1.6);vel.y=waist?1.5:rand(2,3.4);
    const spin=new V3(rand(-6,6),rand(-5,5),rand(-7,7));
    this.fragments.push({chunk,vel,spin,age:0,floor:a.pos.y,r:(waist ? .19:head ? .11:radius)*sc,geo:head?null:chunk.children[0].geometry});
    while(this.fragments.length>(window.IS_TOUCH?8:20))this.remove(0);
    fxBlood(origin,vel.clone().normalize(),1.2);
    Snd.play('zGore',{pos:origin,vol:.95,range:7,curve:1.5,rev:.06,jitter:.12,group:'gore',limit:4});
  },
  finish(a,code,dir) {
    if(!code || a.zDamage || !a.zkind || !nearCam(a.pos,38))return;
    const u=a.model.userData;
    if(!u.body || !u.head)return;
    if(code===a.hdMaim)code=code==='armL'?'armR':'armL';   // 已經斷掉的手不會再斷一次
    if(code==='burst'&&a.hdMaim==='armR')code='legL';
    a.model.updateMatrixWorld(true);
    a.zDamage={original:u.body.geometry,caps:[]};
    const d=dir || new V3(Math.sin(a.yaw),0,Math.cos(a.yaw));
    if(code==='burst'){
      this.detach(a,'armR',d);
      this.detach(a,'legL',d);
      if(!a.deathHS)this.detach(a,'head',d);
      fxHeadBurst(a.pos.clone().add(new V3(0,1.16*(a.zScale||1),0)),d);
    }else this.detach(a,code,d);
  },
  restore(a) {
    if(!a.zDamage)return;
    const u=a.model.userData;
    u.body.geometry=a.zDamage.original;u.head.visible=true;
    for(const cap of a.zDamage.caps)cap.parent.remove(cap);
    a.zDamage=null;
  },
  remove(i) {
    const f=this.fragments.splice(i,1)[0];
    scene.remove(f.chunk);
    if(f.geo)f.geo.dispose();
  },
  tick(dt) {
    for(let i=this.fragments.length-1;i>=0;i--){
      const f=this.fragments[i],p=f.chunk.position;
      f.age+=dt;
      if(f.age>6){this.remove(i);continue;}
      if(f.age>5)f.chunk.scale.setScalar(6-f.age);
      if(f.rest)continue;
      f.vel.y-=G*dt;
      const step=f.vel.clone().multiplyScalar(dt),len=step.length();
      const hit=len>0 && rayWorld(p,step.divideScalar(len),len+f.r);
      if(hit && f.vel.dot(hit.n)<0){
        f.vel.reflect(hit.n).multiplyScalar(.27);f.spin.multiplyScalar(.43);
        if(hit.n.y>.55){
          f.floor=p.y+step.y*hit.t;
          if(!f.stained){addDecal(p.clone().addScaledVector(step,hit.t),hit.n,'blood',f.r*4);f.stained=true;}
          if(f.vel.length()<.8)f.rest=true;
        }
      }
      p.addScaledVector(f.vel,dt);
      if(p.y<f.floor+f.r){p.y=f.floor+f.r;f.vel.y=Math.abs(f.vel.y)*.24;f.vel.multiplyScalar(.6);if(f.vel.length()<.5)f.rest=true;}
      f.chunk.rotateOnAxis(f.spin.clone().normalize(),f.spin.length()*dt);
      if(f.rest) p.y+=f.floor-new THREE.Box3().setFromObject(f.chunk).min.y;
    }
  },
  clear() {
    while(this.fragments.length)this.remove(0);
    for(const a of actors)if(a.zDamage)this.restore(a);
  }
};
