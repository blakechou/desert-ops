'use strict';
// ======================================================================
//  手機觸控操作:左半邊虛擬搖桿移動、右半邊拖曳轉視角、右側按鈕開火/跳/蹲…
//  觸控事件只改 keys / mouse 這些既有的輸入狀態,遊戲邏輯不用另外寫一套
// ======================================================================
const TOUCH = {
  on: matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 1 && !matchMedia('(pointer: fine)').matches) || /[?&]touch=1/.test(location.search),
  active: false,          // 正在操作 (取代滑鼠鎖定)
  mx: 0, my: 0, walk: false,
  joy: null, looks: new Map(), tSens: 1, assistOn: true, fric: 1, crouchOn: false, el: null, slotT: 0, slotSig: '',
  playing() { return this.on && this.active; },

  init() {
    if (!this.on) return;
    document.documentElement.classList.add('touchdev');
    const d = document.createElement('div'); d.id = 'touchUI'; d.className = 'hide';
    d.innerHTML = `
      <div id="tJoyBase"><div id="tJoyKnob"></div></div>
      <div class="tb big" id="tFire">開火</div>
      <div class="tb" id="tFireL">開火</div>
      <div class="tb hide" id="tMic">麥克風</div>
      <div class="tb" id="tJump">跳</div>
      <div class="tb" id="tCrouch">蹲</div>
      <div class="tb" id="tAlt">瞄準</div>
      <div class="tb" id="tReload">換彈</div>
      <div class="tb" id="tUse">使用<br><small>E</small></div>
      <div class="tb hide" id="tCar">上車<br><small>F</small></div>
      <div class="tb hide" id="tAir">空襲</div>
      <div class="tb hide" id="tShove">推開</div>
      <div class="tb hide" id="tLight">手電筒</div>
      <div class="tb hide" id="tAdr">腎上<br>腺素</div>
      <div class="tb hide" id="tMed">補包<br><small>H</small></div>
      <div id="tTop"><div class="tb s" id="tBuy">購買</div><div class="tb s" id="tDrop">丟棄</div><div class="tb s" id="tRadio">無線電</div><div class="tb s" id="tChat">聊天</div><div class="tb s" id="tScore">計分</div><div class="tb s" id="tPause">Ⅱ</div></div>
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
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (er) { /* 忽略 */ } if (look) this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp, v: 0 }); Snd.resume(); dn(); });
      const end = e => { e.stopPropagation(); b.classList.remove('on'); this.looks.delete(e.pointerId); if (up) up(); };
      b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
      if (look) b.addEventListener('pointermove', e => { e.stopPropagation(); this.lookMove(e); });
    };
    const P = () => player && inGame();
    btn('tFire', () => { mouse.left = true; mouse.leftEdge = true; }, () => { mouse.left = false; triggerHeld = false; }, true);
    btn('tFireL', () => { mouse.left = true; mouse.leftEdge = true; }, () => { mouse.left = false; triggerHeld = false; });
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
    btn('tMed', () => { if (P() && player.alive) warMedThrow(player); });
    btn('tShove', () => { if (P() && player.alive) zmShoveKey(); });
    btn('tLight', () => { if (P() && player.alive && isZm()) CINE.toggle(); });
    btn('tAdr', () => { if (P() && player.alive) zxAdrKey(); });
    btn('tBuy', () => { if (!P()) return; if (islandMode()) { brShowMap(!BR.mapOpen); return; } RadioUI.close(); if (BuyUI.open) BuyUI.close(); else BuyUI.show(); });
    btn('tDrop', () => { if (!P() || !player.alive) return; const w = curW(player); if (w && w.def.type !== 'knife') { if (NET.client) NET.send({ t: 'd', s: player.slot }); else dropWeapon(player, player.slot); } });
    btn('tRadio', () => { if (!P()) return; const n = RadioUI.open ? (RadioUI.open % 3) + 1 : 1; if (RadioUI.open === 3) RadioUI.close(); else RadioUI.show(n); });
    btn('tMic', () => { if (VOICE.mic) { if (VOICE.mode === 'open') VOICE.micOff(true); else VOICE.tgl = !VOICE.tgl; } else VOICE.micOn().then(ok => { if (ok) VOICE.tgl = true; else if (VOICE.err) VOICE.say(VOICE.err); }); });
    btn('tChat', () => {}, () => CHAT.open(false));
    btn('tScore', () => { $('scoreboard').classList.remove('hide'); HUD.scoreboard(); }, () => { $('scoreboard').classList.add('hide'); });
    btn('tPause', () => this.pause());
    $('tSlots').addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-s]'); e.preventDefault(); e.stopPropagation(); if (!b || !P() || !player.alive) return;
      switchSlot(player, +b.dataset.s); HUD.showWeapons();
    });
    // 觸控靈敏度 / 瞄準輔助設定 (存在本機)
    try { const c = JSON.parse(localStorage.getItem('touchAim') || '{}'); if (c.s) this.tSens = c.s; if (c.a != null) this.assistOn = c.a; } catch (er) { /* 忽略 */ }
    const ts = $('tsens'), save = () => { try { localStorage.setItem('touchAim', JSON.stringify({ s: this.tSens, a: this.assistOn })); } catch (er) { /* 忽略 */ } };
    if (ts) { ts.value = this.tSens; $('tsensV').textContent = this.tSens.toFixed(2); ts.oninput = () => { this.tSens = +ts.value; $('tsensV').textContent = this.tSens.toFixed(2); save(); }; }
    document.querySelectorAll('.opt[data-k="aimast"] button').forEach(b => {
      b.classList.toggle('on', (b.dataset.v === '1') === this.assistOn);
      b.addEventListener('click', () => { this.assistOn = b.dataset.v === '1'; save(); });
    });
    // 選單上的觸控字體與畫質預設
    const q = document.querySelector('.opt[data-k="quality"] button[data-v="low"]'); if (q) { let saved; try { saved=JSON.parse(localStorage.getItem('dust15')||'{}').quality; } catch {} if(!saved)q.click(); }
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
    } else this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp, v: 0 });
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
  // 右側滑動瞄準:以螢幕高度換算角度 (不受解析度影響),
  // 慢慢滑 = 精細微調、快速甩 = 大角度轉身;準心壓在敵人身上時自動減速,比較好停在目標上
  lookMove(e) {
    const l = this.looks.get(e.pointerId); if (!l || !this.active) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null, list = evs && evs.length ? evs : [e];
    const H = Math.max(240, Math.min(innerWidth, innerHeight)), unit = 1 / (game.sens * 0.022);
    for (const ev of list) {
      const dx = ev.clientX - l.x, dy = ev.clientY - l.y; l.x = ev.clientX; l.y = ev.clientY;
      const dt = Math.max(4, Math.min(80, ev.timeStamp - l.t)); l.t = ev.timeStamp;
      if (!dx && !dy) continue;
      const v = Math.hypot(dx, dy) / H / (dt / 1000);              // 每秒滑過幾個螢幕高
      l.v += (v - l.v) * 0.35;
      const acc = Math.min(1.75, 0.32 + l.v * 0.45);                 // 0.32 (精細) → 1.75 (甩槍)
      const k = 125 * this.tSens * acc * (this.assistOn ? this.fric : 1) / H * unit;   // 像素 → 度 → 滑鼠單位
      mouse.dx += dx * k; mouse.dy += dy * k * 0.9;
    }
  },
  // 瞄準輔助:找準心附近、看得到的敵人,壓在身上時降低靈敏度
  assistTick() {
    let f = 1;
    if (this.assistOn && player && player.alive && !player.veh) {
      const e0 = eyePos(player), d0 = fwd(player.yaw, player.pitch);
      let best = null, bs = 1;
      for (const a of actors) {
        if (!a.alive || !isEnemy(player, a)) continue;
        const dx = a.pos.x - e0.x, dy = a.pos.y + (a.crouch ? 0.9 : 1.25) - e0.y, dz = a.pos.z - e0.z, d = Math.hypot(dx, dy, dz);
        if (d > 90 || d < 0.5) continue;
        const c = (dx * d0.x + dy * d0.y + dz * d0.z) / d; if (c < 0.9) continue;
        const ang = Math.acos(Math.min(1, c)), rad = Math.atan(0.75 / d) + 0.012;   // 身體寬度 + 一點容差
        const s = ang / rad; if (s < bs) { bs = s; best = a; }
      }
      if (best && los(e0.x, e0.y, e0.z, best.pos.x, best.pos.y + 1.2, best.pos.z)) f = 0.42 + 0.58 * bs * bs;
    }
    this.fric += (f - this.fric) * 0.4;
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
    this.assistTick();
    const alive = player.alive, zm = isZm(), w = curW(player), d = w && w.def;
    // 屍潮求生:多出推開 / 手電筒 / 腎上腺素;「瞄準」只在真的有作用時出現 (狙擊槍開鏡、近戰直劈)
    if (zm !== this.zm) { this.zm = zm; document.documentElement.classList.toggle('zmtouch', zm); for (const k of ['tShove', 'tLight']) $(k).classList.toggle('hide', !zm); }
    const adr = zm && player.zAdr > 0, alt = !zm || (d && d.zoom === 'scope') ? '瞄準' : d && d.melee ? '重劈' : '';
    if (adr !== this.adr) { this.adr = adr; $('tAdr').classList.toggle('hide', !adr); }
    if (alt !== this.alt) { this.alt = alt; $('tAlt').style.visibility = alt ? '' : 'hidden'; if (alt) $('tAlt').textContent = alt; }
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
