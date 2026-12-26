'use strict';
// ======================================================================
//  電影感:血跡貼圖集、手電筒 (真實陰影)、擴散的血泊、受擊鏡頭、上下黑邊
// ======================================================================
const GORETEX = {
  // 0 新鮮血泊 1 乾涸 2 拖行 3 牆面噴濺加流淌 4 斜向噴濺 5 手印 6 腳印 7 碎點
  list: [], ready: false,
  load() {
    const im = new Image();
    im.onload = () => {
      for (let i = 0; i < 8; i++) {
        const c = makeCanvas(512, 512); c.getContext('2d').drawImage(im, (i % 4) * 512, (i >> 2) * 512, 512, 512, 0, 0, 512, 512);
        const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; this.list.push(t);
      }
      this.ready = true;
    };
    im.src = 'assets/blood-v1.webp';
  },
  mats: {},
  mat(i, rough = i === 1 ? .9 : i === 0 ? .16 : .34) {
    return this.mats[i] || (this.mats[i] = std({ map: this.list[i], color: i === 1 ? 0xffffff : 0xa89490, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, roughness: rough, envMapIntensity: .9 }));
  }
};
GORETEX.load();

const CINE = {
  light: null, on: true, pools: [], dir: new V3(0, 0, -1), kick: 0, roll: 0,
  build() {
    if (!this.light) {
      const l = this.light = new THREE.SpotLight(0xfff1dc, 0, 38, .47, .62, 1.35);
      l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = .35; l.shadow.camera.far = 34; l.shadow.bias = -.0009; l.shadow.normalBias = .02;
      scene.add(l, l.target);
    }
    this.light.visible = true; this.light.castShadow = game.quality === 'high'; this.on = true;
    this.clearPools();
  },
  clearPools() { for (const p of this.pools) scene.remove(p.m); this.pools.length = 0; },
  clear() { this.clearPools(); if (this.light) this.light.visible = false; this.bars(0); },
  toggle() { this.on = !this.on; Snd.play('dry', { vol: .35, rev: 0 }); },
  // 屍體底下慢慢擴大的血泊
  pool(p, size = 1.5) {
    if (!GORETEX.ready || !nearCam(p, 45)) return;
    const d = rayWorld(p.clone().add(new V3(0, .5, 0)), new V3(0, -1, 0), 2.5); if (!d || d.n.y < .8) return;
    const m = new THREE.Mesh(decalGeo, GORETEX.mat(0)); m.receiveShadow = true;
    m.position.set(p.x, p.y + .5 - d.t + .014 + Math.random() * .006, p.z); m.rotation.set(-Math.PI / 2, 0, Math.random() * TAU); m.scale.setScalar(.2); scene.add(m);
    this.pools.push({ m, t: 0, s: size * rand(.8, 1.25) });
    if (this.pools.length > (window.IS_TOUCH ? 12 : 30)) scene.remove(this.pools.shift().m);
  },
  tick(dt) {
    fxLum();
    for (const p of this.pools) if (p.t < 7) { p.t += dt; const k = 1 - Math.exp(-p.t * .55); p.m.scale.set(p.s * k, p.s * k * .86, 1); }
    const l = this.light; if (!l || !player) return;
    const at = zmCh().atmos, day = at === 'dawn' ? .6 : at === 'sunrise' ? .45 : 1, lit = Math.min(1, day + ENV.indoor * .5);
    const want = this.on && player.alive && !zmCine() ? lit : 0, shock = game.time < (player.zShockT || 0), flick = shock ? (Math.random() < .2 ? .7 : 0) : Math.sin(game.time * 37) > .985 && Math.sin(game.time * 2.3) > .6 ? .35 : 1;
    // 貼近牆面時眼睛會適應:光圈不要整片爆白
    if (((this.n | 0) & 7) === 0) { const h = rayWorld(camera.position, _cf.set(0, 0, -1).applyQuaternion(camera.quaternion), 9); this.near = h ? clamp(.3 + h.t * .085, .34, 1) : 1; }
    l.intensity += ((want * (this.near || 1) * (ZM.metro && ZM.metro.light < .4 ? 4.2 : 3.7)) * flick - l.intensity) * Math.min(1, dt * 18);
    // 陰影隔格更新;裝置跟不上時再降頻
    this.n = (this.n | 0) + 1; l.shadow.autoUpdate = false; if (l.intensity > .05 && this.n % (PERF.ft > 1 / 45 ? 4 : 2) === 0) l.shadow.needsUpdate = true;
    const f = _cf.set(0, 0, -1).applyQuaternion(camera.quaternion); this.dir.lerp(f, Math.min(1, dt * 13)).normalize();
    _cr.set(1, 0, 0).applyQuaternion(camera.quaternion);
    l.position.copy(camera.position).addScaledVector(_cr, .20).addScaledVector(f, .12); l.position.y -= .16;
    l.target.position.copy(l.position).addScaledVector(this.dir, 10); l.target.updateMatrixWorld();
  },
  bars(k) { const b = document.body; b.classList.toggle('cine', k > 0); }
};
const _cf = new V3(), _cr = new V3();
addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat && isZm() && inGame() && !game.paused && !(document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName))) CINE.toggle(); });
