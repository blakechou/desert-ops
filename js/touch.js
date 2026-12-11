'use strict';
// ======================================================================
//  手機觸控操作:左半邊虛擬搖桿移動、右半邊拖曳轉視角、右側按鈕開火/跳/蹲…
//  觸控事件只改 keys / mouse 這些既有的輸入狀態,遊戲邏輯不用另外寫一套
// ======================================================================
const TOUCH = {
  on: matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 1 && !matchMedia('(pointer: fine)').matches) || /[?&]touch=1/.test(location.search),
  active: false,          // 正在操作 (取代滑鼠鎖定)
  mx: 0, my: 0, walk: false,
  joy: null, looks: new Map(), lookK: 3.2, crouchOn: false, el: null, slotT: 0, slotSig: '',
  playing() { return this.on && this.active; },

  init() {
    if (!this.on) return;
    document.documentElement.classList.add('touchdev');
    const d = document.createElement('div'); d.id = 'touchUI'; d.className = 'hide';
    d.innerHTML = `
      <div id="tJoyBase"><div id="tJoyKnob"></div></div>
      <div class="tb big" id="tFire">開火</div>
      <div class="tb" id="tJump">跳</div>
      <div class="tb" id="tCrouch">蹲</div>
      <div class="tb" id="tAlt">瞄準</div>
      <div class="tb" id="tReload">換彈</div>
      <div class="tb" id="tUse">使用<br><small>E</small></div>
      <div class="tb hide" id="tCar">上車<br><small>F</small></div>
      <div class="tb hide" id="tAir">空襲</div>
      <div id="tTop"><div class="tb s" id="tBuy">購買</div><div class="tb s" id="tDrop">丟棄</div><div class="tb s" id="tRadio">無線電</div><div class="tb s" id="tScore">計分</div><div class="tb s" id="tPause">Ⅱ</div></div>
      <div id="tSlots"></div>`;
    document.body.appendChild(d); this.el = d;
    // 畫面本身:搖桿 / 轉視角
    d.addEventListener('pointerdown', e => this.down(e));
    d.addEventListener('pointermove', e => this.move(e));
    d.addEventListener('pointerup', e => this.up(e));
    d.addEventListener('pointercancel', e => this.up(e));
    // 按鈕
    const btn = (id, dn, up, look) => {
      const b = $(id);
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (er) { /* 忽略 */ } if (look) this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY }); Snd.resume(); dn(); });
      const end = e => { e.stopPropagation(); b.classList.remove('on'); this.looks.delete(e.pointerId); if (up) up(); };
      b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
      if (look) b.addEventListener('pointermove', e => { e.stopPropagation(); this.lookMove(e); });
    };
    const P = () => player && inGame();
    btn('tFire', () => { mouse.left = true; mouse.leftEdge = true; }, () => { mouse.left = false; triggerHeld = false; }, true);
    btn('tJump', () => {
      if (!P()) return;
      if (!player.alive) { specFirst = !specFirst; HUD.hint(specFirst ? '第一人稱觀戰' : '第三人稱觀戰', 1.2); return; }
      keys.Space = true; if (player.onGround && game.state !== 'freeze') Snd.play('jump', { vol: 0.35, rev: 0 });
    }, () => { keys.Space = false; });
    btn('tCrouch', () => { this.crouchOn = !this.crouchOn; keys.KeyC = this.crouchOn; $('tCrouch').classList.toggle('lit', this.crouchOn); });
    btn('tAlt', () => { mouse.right = true; mouse.rightEdge = true; }, () => { mouse.right = false; }, true);
    btn('tReload', () => { if (P() && player.alive) startReload(player); });
    btn('tUse', () => { keys.KeyE = true; eEdge = true; }, () => { keys.KeyE = false; });
    btn('tCar', () => vehRequest());
    btn('tAir', () => warAirReq());
    btn('tBuy', () => { if (!P()) return; if (islandMode()) { brShowMap(!BR.mapOpen); return; } RadioUI.close(); if (BuyUI.open) BuyUI.close(); else BuyUI.show(); });
    btn('tDrop', () => { if (!P() || !player.alive) return; const w = curW(player); if (w && w.def.type !== 'knife') { if (NET.client) NET.send({ t: 'd', s: player.slot }); else dropWeapon(player, player.slot); } });
    btn('tRadio', () => { if (!P()) return; const n = RadioUI.open ? (RadioUI.open % 3) + 1 : 1; if (RadioUI.open === 3) RadioUI.close(); else RadioUI.show(n); });
    btn('tScore', () => { $('scoreboard').classList.remove('hide'); HUD.scoreboard(); }, () => { $('scoreboard').classList.add('hide'); });
    btn('tPause', () => this.pause());
    $('tSlots').addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-s]'); e.preventDefault(); e.stopPropagation(); if (!b || !P() || !player.alive) return;
      switchSlot(player, +b.dataset.s); HUD.showWeapons();
    });
    // 選單上的觸控字體與畫質預設
    const q = document.querySelector('.opt[data-k="quality"] button[data-v="low"]'); if (q) q.click();
    addEventListener('resize', () => this.orient());
    const loop = () => { requestAnimationFrame(loop); this.sync(); };
    requestAnimationFrame(loop);
  },
  // 開始 / 繼續:取代 requestPointerLock
  resume() {
    this.active = true; game.paused = false; $('pause').classList.add('hide'); Snd.resume();
    const de = document.documentElement;
    try {
      if (!document.fullscreenElement && de.requestFullscreen) de.requestFullscreen({ navigationUI: 'hide' }).then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* 忽略 */ } }).catch(() => {});
    } catch (e) { /* 忽略 */ }
  },
  pause() {
    this.active = false; this.release();
    for (const k in keys) keys[k] = false; mouse.left = mouse.right = false;
    BuyUI.close(); RadioUI.close();
    if (inGame()) showPause();
  },
  release() { this.joy = null; this.looks.clear(); this.mx = this.my = 0; this.walk = false; $('tJoyBase').style.display = 'none'; this.crouchOn = false; keys.KeyC = false; $('tCrouch').classList.remove('lit'); },

  down(e) {
    if (!this.active) return;
    e.preventDefault(); Snd.resume();
    try { this.el.setPointerCapture(e.pointerId); } catch (er) { /* 忽略 */ }
    if (e.clientX < innerWidth * 0.42 && !this.joy) {
      this.joy = { id: e.pointerId, x: e.clientX, y: e.clientY };
      const b = $('tJoyBase'); b.style.display = 'block'; b.style.left = e.clientX + 'px'; b.style.top = e.clientY + 'px'; $('tJoyKnob').style.transform = 'translate(-50%,-50%)';
    } else this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
  },
  move(e) {
    if (this.joy && e.pointerId === this.joy.id) {
      const R = Math.min(innerWidth, innerHeight) * 0.13;
      let dx = e.clientX - this.joy.x, dy = e.clientY - this.joy.y; const L = Math.hypot(dx, dy);
      if (L > R) { dx *= R / L; dy *= R / L; }
      const m = Math.min(1, L / R);
      this.mx = m > 0.15 ? dx / R : 0; this.my = m > 0.15 ? dy / R : 0; this.walk = m < 0.5;
      $('tJoyKnob').style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      return;
    }
    this.lookMove(e);
  },
  lookMove(e) {
    const l = this.looks.get(e.pointerId); if (!l || !this.active) return;
    mouse.dx += (e.clientX - l.x) * this.lookK; mouse.dy += (e.clientY - l.y) * this.lookK;
    l.x = e.clientX; l.y = e.clientY;
  },
  up(e) {
    if (this.joy && e.pointerId === this.joy.id) { this.joy = null; this.mx = this.my = 0; this.walk = false; $('tJoyBase').style.display = 'none'; }
    this.looks.delete(e.pointerId);
  },

  // 依遊戲狀態顯示觸控介面、更新武器欄按鈕
  sync() {
    const show = this.active && inGame() && !game.paused;
    if (show !== !this.el.classList.contains('hide')) { this.el.classList.toggle('hide', !show); if (!show) this.release(); }
    if (!show || !player) return;
    const alive = player.alive;
    this.el.classList.toggle('dead', !alive);
    if ((this.slotT -= 1) > 0) return; this.slotT = 10;
    const names = { 0: '主武器', 1: '手槍', 2: '刀', 3: '投擲', 4: player.weapons[4] && player.weapons[4].def.type === 'rpg' ? '火箭筒' : 'C4' };
    const sig = [0, 1, 2, 3, 4].map(s => player.weapons[s] ? (player.slot === s ? 'A' : 'B') + s : '').join('') + alive;
    if (sig === this.slotSig) return; this.slotSig = sig;
    $('tSlots').innerHTML = alive ? [0, 1, 2, 3, 4].filter(s => player.weapons[s]).map(s => `<div class="tb s${player.slot === s ? ' lit' : ''}" data-s="${s}">${s + 1} ${names[s]}</div>`).join('') : '';
  },
  orient() {
    if (!this.on) return;
    let el = $('tRotate');
    if (!el) { el = document.createElement('div'); el.id = 'tRotate'; el.className = 'overlay hide'; el.innerHTML = '<div class="panel" style="text-align:center;max-width:360px"><div style="font-size:54px">⟲</div><h1 style="font-size:26px">請把手機橫放</h1><div class="sub" style="margin-top:8px">橫向畫面才看得清楚、也比較好操作</div></div>'; el.style.zIndex = 30; document.body.appendChild(el); }
    el.classList.toggle('hide', !(innerHeight > innerWidth && inGame()));
  },
};
TOUCH.init();
setInterval(() => TOUCH.orient(), 800);
