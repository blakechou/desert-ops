'use strict';
// ======================================================================
//  介面:輸入、購買/無線電選單、HUD (真實擴散準星)、雷達、玩家控制、觀戰、主迴圈、啟動
// ======================================================================
const keys = {};
const mouse = { left: false, right: false, leftEdge: false, rightEdge: false, dx: 0, dy: 0 };
// 效能:依實際幀時間自動調整 (人很多或手機時,遠處士兵少畫、少算)
const PERF = { ft: 1 / 60, cullR: 240, fn: 0, lv: 0 };
// 手機分級:0 = 一般  1 = 關掉環境光遮蔽與光束  2 = 再降解析度 (人多時一開始就從 1 起跳)
function perfApply(lv) {
  if (lv === PERF.lv) return;
  const was = PERF.lv; PERF.lv = lv;
  if (typeof POST !== 'undefined') POST.aoOn = lv < 1;
  if (lv >= 2 && was < 2) { renderer.setPixelRatio(renderer.getPixelRatio() * 0.75); fitView(true); }
  else if (lv < 2 && was >= 2) { setQuality(game.quality); fitView(true); }
}
let triggerHeld = false, eEdge = false, specTarget = null, deathCamT = 0, specFirst = false, specHidden = null;
const inGame = () => game.state !== 'menu' && game.state !== 'boot' && game.state !== 'over';
function locked() { return document.pointerLockElement === canvas || (typeof TOUCH !== 'undefined' && TOUCH.playing()); }

// ---------- 無線電、聊天、語音 ----------
function speak(text, pitch = 0.8) {
  try {
    if (!window.speechSynthesis) return;
    if (speechSynthesis.pending) speechSynthesis.cancel();
    if (!GOLD.voice(text)) Snd.play('squelch', { vol: 0.7, rev: 0 });
    const vb = GOLD.voice(text); if (vb) { Snd.playBuf(vb, { vol: 0.95, rev: 0, jitter: 0 }); return; }
    const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 1.1; u.pitch = pitch; u.volume = Math.min(1, Snd.vol * 1.2);
    setTimeout(() => speechSynthesis.speak(u), 110);
  } catch (e) { /* 忽略 */ }
}
function announce(text) { NET.ev({ t: 'an', s: text }); setTimeout(() => speak(text, 0.65), 300); }
function chat(html) {
  const el = document.createElement('div'); el.innerHTML = html; $('chat').appendChild(el);
  setTimeout(() => el.remove(), 9000);
  while ($('chat').children.length > 7) $('chat').firstChild.remove();
}
function radioSay(a, text, voice, delay = 0, fromNet) {
  if (!a || !player) return;
  if (NET.client && !fromNet) return;
  if (NET.host) NET.ev({ t: 'ra', a: a.nid, s: text, v: voice ? 1 : 0, d: delay });
  if (a.team !== player.team || game.mode === 'br') return;
  setTimeout(() => {
    if (!a.alive && a !== player) return;
    chat(`<span class="c${a.team}">${a.name}</span> <span class="rad">(無線電)</span>: ${text}`);
    if (voice) speak(text, a === player ? 0.9 : 0.75 + (a.name.charCodeAt(0) % 5) * 0.06);
  }, delay * 1000);
}
const RADIO = {
  1: { title: '無線電指令 (Z)', items: [['Cover me!', 'cover', '掩護我'], ['You take the point.', 'point', '你打頭陣'], ['Hold this position.', 'hold', '守住這個位置'], ['Regroup team.', 'regroup', '全隊集合'], ['Follow me.', 'follow', '跟我來'], ['Taking fire, need assistance!', 'assist', '遭到攻擊,需要支援']] },
  2: { title: '團隊指令 (X)', items: [['Go go go!', 'go', '上上上'], ['Team, fall back!', 'fallback', '全隊撤退'], ['Stick together, team.', 'stick', '大家靠在一起'], ['Get in position and wait for my go.', 'wait', '就位等待'], ['Storm the front!', 'storm', '衝鋒'], ['Report in, team.', 'report', '回報狀況']] },
  3: { title: '回應 (V)', items: [['Affirmative.', 'yes', '收到'], ['Enemy spotted.', 'spotted', '發現敵人'], ['Need backup.', 'backup', '需要支援'], ['Sector clear.', 'clear', '區域安全'], ["I'm in position.", 'inpos', '我已就位'], ['Reporting in.', 'reporting', '回報中'], ["She's gonna blow!", 'blow', '炸彈要爆了'], ['Negative.', 'no', '否定'], ['Enemy down.', 'down', '擊倒敵人']] },
};
const RadioUI = {
  open: 0,
  show(n) { if (!player || !player.alive) return; BuyUI.close(); this.open = n; this.render(); $('radioMenu').classList.remove('hide'); },
  close() { this.open = 0; $('radioMenu').classList.add('hide'); },
  render() {
    const m = RADIO[this.open]; let h = `<h3>${m.title}</h3>`;
    m.items.forEach((it, i) => { h += `<div class="it" data-i="${i + 1}"><span>${i + 1}. ${it[0]}</span><span class="pr">${it[2]}</span></div>`; });
    h += `<div class="it" data-i="0"><span>0. 離開</span></div>`;
    $('radioMenu').innerHTML = h;
    $('radioMenu').querySelectorAll('.it').forEach(el => el.onclick = () => this.key(+el.dataset.i));
  },
  key(n) {
    const m = RADIO[this.open]; if (!m) return;
    if (n === 0) { this.close(); return; }
    const it = m.items[n - 1]; if (!it) return;
    if (NET.client) NET.send({ t: 'ra', s: it[0], c: it[1] }); else { radioSay(player, it[0], true); applyRadioCommand(it[1]); }
    this.close();
  },
};

// ---------- 輸入 ----------
addEventListener('keydown', e => {
  if (e.code === 'Tab') e.preventDefault();
  if (!inGame()) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'F1'].includes(e.code)) e.preventDefault();
  if (e.ctrlKey && ['KeyW', 'KeyS', 'KeyD', 'KeyA', 'KeyR', 'KeyE'].includes(e.code)) e.preventDefault();
  if (keys[e.code]) return;
  keys[e.code] = true;
  if (game.paused || (NET.active && !locked())) return;
  const dig = /^Digit\d$/.test(e.code) ? +e.code.slice(5) : -1;
  if (RadioUI.open && dig >= 0) { RadioUI.key(dig); return; }
  if (BuyUI.open && dig >= 0) { BuyUI.key(dig); return; }
  if (e.code === 'Escape') { BuyUI.close(); RadioUI.close(); return; }
  if (e.code === 'Minus' || e.code === 'Equal') { volStep(e.code === 'Minus' ? -1 : 1); return; }
  if (e.code === 'Comma') { ammoKey(0); return; }
  if (e.code === 'Period') { ammoKey(1); return; }
  if (e.code === 'KeyB') { RadioUI.close(); if (BuyUI.open) BuyUI.close(); else BuyUI.show(); return; }
  if (e.code === 'KeyZ' || e.code === 'KeyX' || e.code === 'KeyV') { const n = { KeyZ: 1, KeyX: 2, KeyV: 3 }[e.code]; if (RadioUI.open === n) RadioUI.close(); else RadioUI.show(n); return; }
  if (e.code === 'Tab') { $('scoreboard').classList.remove('hide'); HUD.scoreboard(); }
  if (!player) return;
  if (!player.alive) { if (e.code === 'Space') { specFirst = !specFirst; HUD.hint(specFirst ? '第一人稱觀戰' : '第三人稱觀戰', 1.2); } return; }
  if (e.code === 'KeyR') startReload(player);
  if (dig >= 1 && dig <= 5) switchSlot(player, dig - 1);
  if (e.code === 'KeyQ') switchSlot(player, player.weapons[player.lastSlot] ? player.lastSlot : bestSlot(player));
  if (e.code === 'KeyG') { const w = curW(player); if (w && w.def.type !== 'knife' && w.def.type !== 'rpg') { if (NET.client) NET.send({ t: 'd', s: player.slot }); else dropWeapon(player, player.slot); } }
  if (e.code === 'KeyE') eEdge = true;
  if (e.code === 'KeyN' && player.nvg) { player.nvgOn = !player.nvgOn; Snd.play(GOLD.ready ? (player.nvgOn ? 'nvgOn' : 'nvgOff') : 'zoom', { vol: 0.6, rev: 0, rate: GOLD.ready ? 1 : 0.7 }); }
  if (e.code === 'Space' && player.onGround && game.state !== 'freeze') Snd.play('jump', { vol: 0.35, rev: 0 });
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Tab') $('scoreboard').classList.add('hide'); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.left = mouse.right = false; $('scoreboard').classList.add('hide'); });
canvas.addEventListener('mousedown', e => {
  Snd.resume();
  if (!inGame()) return;
  if (!locked()) { requestLock(); return; }
  if (e.button === 0) { mouse.left = true; mouse.leftEdge = true; }
  if (e.button === 2) { mouse.right = true; mouse.rightEdge = true; }
});
addEventListener('mouseup', e => { if (e.button === 0) { mouse.left = false; triggerHeld = false; } if (e.button === 2) mouse.right = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (locked()) { mouse.dx += e.movementX || 0; mouse.dy += e.movementY || 0; } });
addEventListener('wheel', e => {
  if (!player || !player.alive || !inGame() || !locked()) return;
  const order = [0, 1, 2, 3, 4].filter(s => player.weapons[s]); if (!order.length) return;
  let i = order.indexOf(player.slot); i = (i + (e.deltaY > 0 ? 1 : -1) + order.length) % order.length;
  switchSlot(player, order[i]);
}, { passive: true });
// 單機才真的暫停;連線對戰時遊戲照常進行,只是暫時放開滑鼠
function showPause() {
  if (!NET.active) game.paused = true;
  $('pauseTitle').textContent = NET.active ? '連線對戰中' : '已暫停';
  $('pauseSub').textContent = NET.active ? '遊戲不會暫停 — 點擊下方按鈕回到戰場' : '點擊下方按鈕繼續遊戲';
  $('roomBtn').classList.toggle('hide', !NET.active);
  $('pause').classList.remove('hide');
}
function requestLock() { if (typeof TOUCH !== 'undefined' && TOUCH.on) { TOUCH.resume(); return; } try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* 忽略 */ } }
document.addEventListener('pointerlockchange', () => {
  if (locked()) { game.paused = false; $('pause').classList.add('hide'); Snd.resume(); }
  else if (inGame()) { showPause(); for (const k in keys) keys[k] = false; mouse.left = mouse.right = false; if (!NET.active) Snd.suspend(); }
});
document.addEventListener('pointerlockerror', () => HUD.hint('無法鎖定滑鼠,請再點一次畫面', 2));
addEventListener('beforeunload', e => { if (inGame()) { e.preventDefault(); e.returnValue = ''; } });
// 畫面尺寸:手機轉向 / 進入全螢幕時 resize 事件常常比實際尺寸早到 (iOS 尤其),
// 所以每一格都比對畫布實際顯示的大小,不一致就重設,避免畫面被拉伸或壓扁
let viewW = 0, viewH = 0;
function fitView(force) {
  const c = renderer.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight;
  if (!force && w === viewW && h === viewH) return;
  viewW = w; viewH = h;
  renderer.setSize(w, h, false); POST.resize();
  camera.aspect = vmCam.aspect = w / h; camera.updateProjectionMatrix(); vmCam.updateProjectionMatrix();
  setPSScale();
}
addEventListener('resize', () => fitView(true));
addEventListener('orientationchange', () => { for (const t of [100, 300, 700]) setTimeout(() => fitView(true), t); });
if (window.visualViewport) visualViewport.addEventListener('resize', () => fitView(true));
document.addEventListener('fullscreenchange', () => setTimeout(() => fitView(true), 50));

// ---------- 購買 ----------
function ammoKey(slot) {
  if (!player || !player.alive) return;
  if (!canBuyNow(player)) { HUD.hint(!inBuyZone(player) ? '你不在購買區內' : '購買時間已過', 1.5); Snd.play('deny', { vol: 0.6 }); return; }
  if (NET.client) { NET.send({ t: 'am', s: slot }); return; }
  const w = player.weapons[slot], before = w ? w.res : 0, err = buyAmmo(player, slot, false);
  if (err) { HUD.hint(err, 1.5); Snd.play('deny', { vol: 0.6 }); return; }
  HUD.hint(`購買 ${w.def.name} 彈藥 +${w.res - before} 發 (-$${AMMO[w.def.ammo].price})`, 1.8);
  Snd.play('ammoLoad', { vol: 0.75, rev: 0.02, jitter: 0.02 });
  if (BuyUI.open) BuyUI.render();
}
const BuyUI = {
  open: false, page: 'main',
  show() {
    if (!player || !player.alive) return;
    if (!canBuyNow(player)) { HUD.hint(!inBuyZone(player) ? '你不在購買區內' : '購買時間已過', 1.5); Snd.play('deny', { vol: 0.6 }); return; }
    this.open = true; this.page = 'main'; this.render(); $('buyMenu').classList.remove('hide');
  },
  close() { this.open = false; $('buyMenu').classList.add('hide'); },
  ammoCost(slot) { const w = player.weapons[slot]; if (!w || !w.def.mag) return null; const am = AMMO[w.def.ammo]; return Math.ceil((w.def.res - w.res) / am.pack) * am.price; },
  render() {
    const pg = BUYMENU[this.page]; let h = `<h3>${pg.title} <span style="float:right;color:#7fe07f">$${player.money}</span></h3>`;
    pg.items.forEach((it, i) => {
      if (this.page === 'main') {
        const [label, to] = it; let pr = '';
        if (to[0] === '#') { const c = this.ammoCost(to === '#ammo1' ? 0 : 1); pr = c == null ? '—' : c === 0 ? '已滿' : '$' + c; }
        h += `<div class="it" data-i="${i + 1}"><span>${i + 1}. ${label}</span><span class="pr">${pr}</span></div>`;
      } else {
        const s = SHOP[it]; let price = s.price; if (it === 'kevlarhelm' && player.armor >= 100 && !player.helmet) price = 350;
        const dis = s.disabled || (s.team && s.team !== player.team) || player.money < price;
        const tag = s.team && s.team !== player.team ? ` <small>(${s.team === 'T' ? '恐怖分子限定' : '反恐小組限定'})</small>` : '';
        h += `<div class="it${dis ? ' dis' : ''}" data-i="${i + 1}"><span>${i + 1}. ${s.name}${tag}</span><span class="pr">$${price}</span></div>`;
      }
    });
    const w0 = player.weapons[0], w1 = player.weapons[1];
    h += `<div class="it" data-i="0"><span>0. ${this.page === 'main' ? '離開' : '返回'}</span></div><div class="ft">數字鍵選擇 · B 關閉<br>&lt; 買一盒主武器子彈${w0 && w0.def.mag ? ` ($${AMMO[w0.def.ammo].price})` : ''} · &gt; 買一盒副武器子彈${w1 && w1.def.mag ? ` ($${AMMO[w1.def.ammo].price})` : ''}</div>`;
    $('buyMenu').innerHTML = h;
    $('buyMenu').querySelectorAll('.it').forEach(el => el.onclick = () => this.key(+el.dataset.i));
  },
  key(n) {
    if (!canBuyNow(player)) { this.close(); return; }
    if (n === 0) { if (this.page === 'main') this.close(); else { this.page = 'main'; this.render(); } return; }
    const it = BUYMENU[this.page].items[n - 1]; if (!it) return;
    if (this.page === 'main') { const to = it[1]; if (to[0] === '#') this.doBuy(to.slice(1)); else { this.page = to; this.render(); } }
    else if (this.doBuy(it)) this.close();
  },
  doBuy(id) {
    if (NET.client) { NET.send({ t: 'b', id }); return true; }
    const err = buy(player, id);
    if (err) { HUD.hint(err, 1.5); Snd.play('deny', { vol: 0.6 }); this.render(); return false; }
    Snd.play(id.startsWith('ammo') ? 'ammoLoad' : 'pickup', { vol: 0.75 }); HUD.showWeapons(); this.render(); return true;
  },
};

// ---------- HUD ----------
const radarCtx = $('radar').getContext('2d');
let radarImg = null;
function buildRadarImage() {
  if (BSPW) { radarImg = bspRadarImage(); return; }
  const s = 4, W = (MAP.maxX - MAP.minX + 4) * s, H = (MAP.maxZ - MAP.minZ + 4) * s, c = makeCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#2b281f'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#9c8c68';
  for (let z = 0; z < LAYOUT.h; z++) for (let x = 0; x < LAYOUT.w; x++) if (LAYOUT.cells[z * LAYOUT.w + x]) g.fillRect((LAYOUT.x0 + x - MAP.minX + 2) * s, (LAYOUT.z0 + z - MAP.minZ + 2) * s, s, s);
  for (const b of boxes) {
    if (b.floor || b.max.y - b.min.y > 6) continue;
    const nb = LAYOUT.navBase ? LAYOUT.navBase(b.min.x, (b.min.z + b.max.z) / 2) : 0;
    g.fillStyle = b.min.y - nb > 3 ? 'rgba(40,36,28,.45)' : b.max.y - nb < 0.6 ? 'rgba(200,185,150,.6)' : '#5c4a32';
    g.fillRect((b.min.x - MAP.minX + 2) * s, (b.min.z - MAP.minZ + 2) * s, (b.max.x - b.min.x) * s, (b.max.z - b.min.z) * s);
  }
  g.font = 'bold 40px Arial'; g.fillStyle = 'rgba(255,220,120,.9)';
  for (const k of ['A', 'B']) { if (SITES[k].hide) continue; const p = SITES[k].plant; g.fillText(k, (p[0] - MAP.minX + 2) * s - 12, (p[1] - MAP.minZ + 2) * s + 14); }
  radarImg = c;
}
function drawRadar() {
  const c = radarCtx, W = 180, R = W / 2;
  c.clearRect(0, 0, W, W);
  const v = player.alive ? player : (specTarget || player), yaw = v === player && !player.alive ? camera.rotation.y : v.yaw;
  c.save(); c.beginPath(); c.arc(R, R, R - 2, 0, TAU); c.clip();
  c.fillStyle = 'rgba(15,20,12,.6)'; c.fillRect(0, 0, W, W);
  c.translate(R, R); c.rotate(yaw); c.scale(1.45, 1.45); c.translate(-v.pos.x, -v.pos.z);
  c.globalAlpha = 0.8; c.drawImage(radarImg, MAP.minX - 2, MAP.minZ - 2, MAP.maxX - MAP.minX + 4, MAP.maxZ - MAP.minZ + 4); c.globalAlpha = 1;
  for (const a of actors) {
    if (!a.alive || a === v || a.isHostage) continue;
    const mate = !isEnemy(a, player) && game.mode !== 'br';
    if (a.drop === 'plane') continue;
    if (!mate && game.time > a.spottedUntil) continue;
    c.fillStyle = mate ? (a.team === 'CT' ? '#5fb0ff' : '#ffb070') : '#ff2a1a';
    c.beginPath(); c.arc(a.pos.x, a.pos.z, 1.6, 0, TAU); c.fill();
  }
  if (game.mode === 'cs') {
    c.strokeStyle = 'rgba(90,255,120,.8)'; c.lineWidth = 0.8; c.beginPath(); c.arc(RESCUE.x, RESCUE.z, RESCUE.r, 0, TAU); c.stroke();
    for (const h of actors) if (h.isHostage && h.alive && !h.rescued) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(h.pos.x, h.pos.z, 1.3, 0, TAU); c.fill(); }
  }
  if (player.team === 'T' && bomb.state !== 'none') {
    const bp = bomb.state === 'carried' && bomb.carrier ? bomb.carrier.pos : bomb.state === 'dropped' && bomb.item ? bomb.item.pos : bomb.pos;
    if (bomb.state !== 'carried' || bomb.carrier !== v) { c.fillStyle = bomb.state === 'planted' ? (game.time % 0.6 < 0.3 ? '#ff3020' : '#ffd040') : '#ff9020'; c.fillRect(bp.x - 1.6, bp.z - 1.2, 3.2, 2.4); }
  }
  brRadar(c); warRadar(c); zmRadar(c);
  c.restore();
  c.strokeStyle = 'rgba(255,172,0,.6)'; c.lineWidth = 2; c.beginPath(); c.arc(R, R, R - 2, 0, TAU); c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(R, R - 6); c.lineTo(R - 4, R + 4); c.lineTo(R + 4, R + 4); c.closePath(); c.fill();
}
const HUD = {
  cache: {}, cmEnd: 0, hintEnd: 0, dmgT: 0, hitT: 0, wlT: 0, flashUntil: 0, flashDur: 1, ch: 4,
  set(id, v) { if (this.cache[id] !== v) { this.cache[id] = v; $(id).textContent = v; } },
  html(id, v) { if (this.cache[id] !== v) { this.cache[id] = v; $(id).innerHTML = v; } },
  center(a, b, dur, color) { $('centerMsg').textContent = a; $('centerMsg').style.color = color || '#fff'; $('subMsg').textContent = b || ''; this.cmEnd = dur ? game.time + dur : 0; },
  hint(s, dur) { $('hint').textContent = s; this.hintEnd = game.time + dur; },
  moneyPop(s) { const el = $('moneyPop'); el.textContent = s; el.style.opacity = 1; clearTimeout(this._mp); this._mp = setTimeout(() => el.style.opacity = 0, 1500); },
  flash(dur) { this.flashUntil = Math.max(this.flashUntil, game.time + dur); this.flashDur = Math.max(1.2, dur * 0.45); },
  showWeapons() { this.wlT = game.time + 1.8; },
  damage(att, dmg) {
    this.dmgT = Math.min(1, 0.35 + dmg / 60);
    if (att && att !== player) { const ang = angDiff(player.yaw, yawTo(att.pos.x - player.pos.x, att.pos.z - player.pos.z)); $('hitArc').parentElement.style.transform = `rotate(${-ang}rad)`; this.hitT = 1.2; }
  },
  killfeed(k, v, wid, hs, down) {
    const el = document.createElement('div');
    if (k === player || v === player) el.className = 'me';
    const wn = wid === 'he' ? 'HE' : wid === 'bomb' ? 'C4' : wid === 'fall' ? '墜落' : wid === 'gas' ? '毒圈' : wid === 'bleed' ? '流血' : wid === 'car' ? '撞擊' : wid === 'veh' ? '車輛爆炸' : wid === 'tank' ? '坦克砲' : wid === 'rpg' ? '火箭筒' : wid === 'air' ? '空襲' : wid === 'arty' ? '砲擊' : wid === 'mine' ? '地雷' : wid === 'barrel' ? '油桶爆炸' : (WEAPONS[wid] ? WEAPONS[wid].name : wid);
    const kn = k && k !== v ? `<span class="c${k.team}">${k.name}</span>` : '';
    el.innerHTML = `${kn}<span class="w">[${wn}]</span>${hs ? '<span class="hs">✛爆頭</span>' : ''}${down ? '<span class="hs" style="color:#ffb36a">擊倒</span>' : ''}<span class="c${v.team}">${v.name}</span>`;
    $('killfeed').appendChild(el); setTimeout(() => el.remove(), 7000); if (!down) HUD15.killfeed(k, v, wid, hs);
    while ($('killfeed').children.length > 6) $('killfeed').firstChild.remove();
  },
  scoreboard() {
    const row = a => `<tr class="${a.alive ? '' : 'dead'} ${a === player ? 'me' : ''}"><td class="c${a.team}">${a.name}${a.alive ? '' : ' (陣亡)'}${bomb.carrier === a && player.team === 'T' ? ' <b style="color:#ff9020">[C4]</b>' : ''}${a.hasKit && a.team === player.team ? ' <small>[拆彈器]</small>' : ''}</td><td>${a.kills}</td><td>${a.deaths}</td><td>$${a === player || a.team === player.team ? a.money : '—'}</td><td>${a.isBot ? 'BOT' : NET.active ? NET.pingOf(a) : Math.floor(rand(20, 40))}</td></tr>`;
    const tbl = team => { const list = actors.filter(a => a.team === team).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths); return `<table><tr><th class="c${team}">${TEAM_NAME[team]} — ${game.score[team]} 勝 (${list.filter(a => a.alive).length} 存活)</th><th>擊殺</th><th>死亡</th><th>金錢</th><th>延遲</th></tr>${list.map(row).join('')}</table>`; };
    if (game.mode === 'br') {
      const list = actors.filter(a => !a.isHostage).sort((a, b) => (b.alive - a.alive) || ((a.brPlace || 0) - (b.brPlace || 0)) || b.kills - a.kills);
      $('scoreboard').innerHTML = `<h2>吃雞模式 — ${MAPDEFS[game.map] ? MAPDEFS[game.map].name : ''} · 存活 ${list.filter(a => a.alive).length} / ${list.length}</h2><table><tr><th>玩家</th><th>擊殺</th><th>狀態</th><th>延遲</th></tr>${list.map(a => `<tr class="${a.alive ? '' : 'dead'} ${a === player ? 'me' : ''}"><td>${esc(a.name)}</td><td>${a.kills}</td><td>${a.alive ? (a.drop === 'plane' ? '飛機上' : a.drop ? '跳傘中' : '存活') : '第 ' + (a.brPlace || '?') + ' 名'}</td><td>${a.isBot ? 'BOT' : (a.ping | 0)}</td></tr>`).join('')}</table>`;
      return;
    }
    if (game.mode === 'war' && typeof warScoreboard === 'function') { $('scoreboard').innerHTML = warScoreboard(); return; }
    if (game.mode === 'zm') { $('scoreboard').innerHTML = zmScoreboard(); return; }
    $('scoreboard').innerHTML = `<h2>沙漠2 — 第 ${game.round} 回合 · ${game.wins} 勝制 · ${game.mode === 'cs' ? '人質救援模式' : '炸彈拆除模式'}</h2>${tbl('CT')}${tbl('T')}`;
  },
  update(dt) {
    HUD15.draw(dt);
    const p = player, t = game.time, alive = p.alive;
    this.set('hp', String(Math.max(0, p.hp))); $('hp').className = p.hp <= 25 ? 'low' : '';
    this.set('ar', String(p.armor) + (p.helmet ? '+' : ''));
    const planted = bomb.state === 'planted';
    const rem = game.state === 'freeze' ? ROUND_TIME : Math.max(0, game.roundEnd - t), rs = Math.ceil(game.state === 'end' || game.state === 'over' ? 0 : rem);
    this.set('timer', planted ? '--:--' : Math.floor(rs / 60) + ':' + String(rs % 60).padStart(2, '0'));
    $('timerBox').className = 'hud' + ((rem < 15 && game.state === 'live') || planted ? ' low' : '') + (game.mode === 'zm' && !ZM.finEnd ? ' hide' : '');
    this.set('money', String(p.money));
    $('buyIcon').style.display = canBuyNow(p) ? '' : 'none';
    const carrying = alive && bomb.carrier === p, site = carrying && inSite(p);
    $('bombIcon').style.display = carrying || (planted && p.team === 'T') ? '' : 'none';
    $('bombIcon').style.opacity = site || planted ? (t % 0.6 < 0.3 ? 1 : 0.35) : 1;
    $('bombIcon').style.color = planted ? '#ff4a3a' : '#7dff6a';
    $('kitIcon').style.display = alive && p.hasKit ? '' : 'none';
    $('nvgIcon').style.display = alive && p.nvg ? '' : 'none'; $('nvgIcon').style.opacity = p.nvgOn ? 1 : 0.45;
    if (game.mode === 'cs') { const hs = actors.filter(a => a.isHostage); this.set('hostIcon', `人質 ${hs.filter(h => h.rescued).length} 救出 / ${hs.filter(h => h.alive && !h.rescued).length} 待救 / ${hs.filter(h => !h.alive && !h.rescued).length} 死亡`); }
    $('hostIcon').style.display = game.mode === 'cs' && !HUD15.neo() ? '' : 'none';
    const nv = alive && p.nvg && p.nvgOn; if (nv !== this._nv) { this._nv = nv; canvas.style.filter = nv ? 'grayscale(1) brightness(1.35) contrast(1.2) sepia(1) hue-rotate(55deg) saturate(2.6)' : ''; $('nvgNoise').classList.toggle('hide', !nv); }
    const w = curW(p);
    if (w && w.def.mag) { this.set('clip', String(w.clip)); this.set('res', String(w.res)); $('ammoSep').style.display = ''; $('res').style.display = ''; }
    else { this.set('clip', w && w.def.type === 'grenade' ? String(p.nades[w.def.id]) : ''); $('ammoSep').style.display = 'none'; $('res').style.display = 'none'; }
    this.set('wname', w ? w.def.name + (w.sil ? ' (滅音)' : '') + (w.burst ? ' (三連發)' : '') + (p.reloading ? ' · 換彈中' : '') + (t < p.silEnd ? ' · 安裝中' : '') : '');
    this.set('scCT', String(game.score.CT)); this.set('scT', String(game.score.T)); this.set('scRound', '第 ' + game.round + ' 回合');
    $('hpBox').style.visibility = $('ammoBox').style.visibility = alive && !HUD15.on ? 'visible' : 'hidden';
    if (this.cmEnd && t > this.cmEnd) this.center('', '', 0);
    if (this.hintEnd && t > this.hintEnd) { $('hint').textContent = ''; this.hintEnd = 0; }
    this.dmgT = Math.max(0, this.dmgT - dt * 1.4); $('dmgFlash').style.opacity = this.dmgT;
    this.hitT = Math.max(0, this.hitT - dt); $('hitArc').style.opacity = Math.min(1, this.hitT);
    $('flashWhite').style.opacity = clamp((this.flashUntil - t) / this.flashDur, 0, 1) * (alive ? 1 : 0);
    $('smokeFog').style.opacity = smokeDensityAt(camera.position) * 0.95;
    // 進度條 (安裝 / 拆除)
    let prog = -1, label = '';
    if (p.planting) { prog = (t - p.planting.t0) / PLANT_TIME; label = '安裝 C4 中…'; }
    else if (alive && p.nadeCh) { prog = (t - p.nadeCh) / 1.2; label = prog >= 1 ? '最大力道 — 放開投擲' : '蓄力中… 放開投擲'; }
    else if (bomb.defuser === p) { prog = (t - bomb.defuseStart) / (bomb.defuseEnd - bomb.defuseStart); label = p.hasKit ? '拆除中 (拆彈器)…' : '拆除中…'; }
    else if (game.mode === 'zm') { const h = zmHoldBar(p); if (h) [prog, label] = h; }
    $('progress').classList.toggle('hide', prog < 0);
    if (prog >= 0) { $('progBar').style.width = (clamp(prog, 0, 1) * 100).toFixed(1) + '%'; this.set('progLabel', label); }
    // 準星:直接顯示真實子彈擴散範圍
    const zoomed = alive && p.zoom > 0, scope = zoomed && w && w.def.zoom === 'scope';
    $('scope').classList.toggle('hide', !scope);
    const showCh = alive && !scope && !(w && w.def.zoom === 'scope') && !(w && w.def.type === 'c4');
    $('crosshair').classList.toggle('hide', !showCh);
    if (showCh) {
      const sp = w && w.def.mag ? spreadOf(p, w.def, w) : 0.012;
      const focal = innerHeight / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
      const target = Math.max(2, Math.tan(sp) * focal * 0.85);
      this.ch += (target - this.ch) * Math.min(1, dt * (target > this.ch ? 30 : 9));
      const gap = Math.round(this.ch), L = Math.round(clamp(innerHeight / 130, 4, 11));
      const st = (id, x, y, ww, hh) => { const s = $(id).style; s.left = x + 'px'; s.top = y + 'px'; s.width = ww + 'px'; s.height = hh + 'px'; };
      st('chL', -gap - L, -1, L, 2); st('chR', gap, -1, L, 2); st('chT', -1, -gap - L, 2, L); st('chB', -1, gap, 2, L);
    }
    // 武器欄位列表
    const showWl = alive && t < this.wlT;
    $('wlist').classList.toggle('hide', !showWl);
    if (showWl) {
      const rows = [0, 1, 2, 3, 4].map(s => {
        let name = '';
        if (s === 3) name = NADES.filter(k => p.nades[k]).map(k => WEAPONS[k].name + (p.nades[k] > 1 ? ' ×' + p.nades[k] : '')).join(' · ');
        else name = p.weapons[s] ? p.weapons[s].def.name : '';
        return name ? `<div class="${p.slot === s ? 'on' : ''}"><b>${s + 1}</b>${name}</div>` : '';
      }).join('');
      this.html('wlist', rows);
    }
    if (!alive) this.set('deadInfo', specTarget ? `觀戰中:${specTarget.name}  ❤ ${specTarget.hp}  — 左鍵切換 · 空白鍵切換視角` : game.mode === 'zm' ? '你陣亡了 — 隊友抵達下一個補給點時你會歸隊' : game.mode === 'war' ? '你陣亡了 — ' + (WAR.deadAt ? Math.max(0, Math.ceil(warRespOf(player) - (game.time - WAR.deadAt))) + ' 秒後重生' : '即將重生') : '你已陣亡,等待下一回合');
    if (!$('scoreboard').classList.contains('hide') && (this._sbT = (this._sbT || 0) + dt) > 0.5) { this._sbT = 0; this.scoreboard(); }
    if (BuyUI.open && !canBuyNow(p)) BuyUI.close();
  },
};

// ---------- 玩家 ----------
let scanT = 0, useItem = null, useHost = null;
function updatePlayer(dt) {
  const p = player, t = game.time;
  const w0 = curW(p), d0 = w0 && w0.def;
  const zoomK = p.zoom === 2 ? 0.18 : p.zoom === 1 ? (d0 && d0.zoom === 'aug' ? 0.7 : 0.45) : 1, k = game.sens * 0.022 * Math.PI / 180 * zoomK;
  if (p.alive && !(p.gun && BR.mapOpen && warMapAimMove(mouse.dx, mouse.dy))) { p.yaw -= mouse.dx * k; p.pitch = clamp(p.pitch - mouse.dy * k, -1.5, 1.5); }
  VM.swayX = clamp(VM.swayX - mouse.dx * 0.00012, -0.03, 0.03); VM.swayY = clamp(VM.swayY + mouse.dy * 0.00012, -0.03, 0.03);
  if (!p.alive) { if (mouse.leftEdge) cycleSpec(); mouse.dx = mouse.dy = 0; mouse.leftEdge = mouse.rightEdge = false; eEdge = false; return; }
  mouse.dx = mouse.dy = 0;
  if (p.drop && game.mode === 'br') { brPlayerAir(p, dt); mouse.leftEdge = mouse.rightEdge = false; eEdge = false; return; }
  if (p.veh && vehPlayer(p, dt)) { mouse.leftEdge = mouse.rightEdge = false; eEdge = false; return; }
  if (p.gun && warGunPlayer(p, dt)) { mouse.leftEdge = mouse.rightEdge = false; eEdge = false; return; }
  if (game.mode === 'zm' && p.zTur >= 0 && zxGunPlayer(p, dt)) { mouse.leftEdge = mouse.rightEdge = false; eEdge = false; return; }
  if (game.mode === 'zm' && cvPlayer(p, dt)) { mouse.leftEdge = mouse.rightEdge = false; return; }
  const inVeh = !!p.veh;
  const frozen = game.state === 'freeze';
  // 拆彈 (按住 E)
  const nearBomb = bomb.state === 'planted' && p.team === 'CT' && Math.hypot(p.pos.x - bomb.pos.x, p.pos.z - bomb.pos.z) < 1.7 && Math.abs(p.pos.y - bomb.pos.y) < 1.5;
  if (keys.KeyE && nearBomb) { if (bomb.defuser !== p) startDefuse(p); }
  else if (bomb.defuser === p) cancelDefuse();
  // 安裝 C4 (拿著 C4 在包點內按住左鍵)
  if (p.slot === 4 && mouse.left && !frozen && p.onGround && inSite(p) && !BuyUI.open) {
    if (!p.planting) { p.planting = { t0: t, nextKey: t + 0.15 }; HUD.hint('安裝中…不要移動', 1.5); }
    if (t >= p.planting.nextKey) { Snd.play('c4key', { vol: 0.6, rev: 0, jitter: 0 }); p.planting.nextKey += 0.42; }
    if (t - p.planting.t0 >= PLANT_TIME) plantBomb(p);
  } else {
    if (p.planting) p.planting = null;
    if (p.slot === 4 && mouse.leftEdge && !inSite(p)) HUD.hint('必須在 A 或 B 包點內才能安裝 C4', 1.6);
  }
  const busy = !!p.planting || bomb.defuser === p || !!p.reviving || !!p.revFlag || !!p.zmPin || !!p.zHeal || !!p.zAct, down = !!p.downed, cine = game.mode === 'zm' && zmCine();
  setCrouch(p, !!(keys.KeyC || keys.ControlLeft || keys.ControlRight) || busy || down || inVeh);
  let fw = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), st = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  if (TOUCH.mx || TOUCH.my) { fw = -TOUCH.my; st = TOUCH.mx; }
  if (frozen || busy || inVeh || cine) fw = st = 0;
  const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
  let wx = -sy * fw + cy * st, wz = -cy * fw - sy * st; const wl = Math.hypot(wx, wz); if (wl > 0) { wx /= wl; wz /= wl; }
  const walking = keys.ShiftLeft || keys.ShiftRight || (TOUCH.walk && (TOUCH.mx || TOUCH.my));
  const maxSpd = (d0 ? d0.speed || 6.3 : 6.3) * (walking ? 0.52 : 1) * (p.crouch ? 0.34 : 1) * (down ? 0.5 : 1) * (p.zoom && d0 && d0.zoom === 'scope' ? 0.72 : 1) * zxSpd(p);
  if (p.onGround) {
    const spd = Math.hypot(p.vel.x, p.vel.z);
    if (spd > 0) { const drop = Math.max(spd, 2.54) * 4 * dt, ns = Math.max(0, spd - drop) / spd; p.vel.x *= ns; p.vel.z *= ns; }
    accelerate(p, wx, wz, wl > 0 ? maxSpd : 0, 10, dt);
  } else accelerate(p, wx, wz, wl > 0 ? Math.min(maxSpd, 0.76) : 0, 10, dt);
  if (keys.Space && p.onGround && !lsStuck(p) && !frozen && !busy && !down && !inVeh) { p.vel.y = JUMP_V; p.onGround = false; }
  for (const o of actors) {
    if (o === p || !o.alive) continue;
    const dx = p.pos.x - o.pos.x, dz = p.pos.z - o.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.8 && d > 0.001 && Math.abs(p.pos.y - o.pos.y) < 1.5) { p.vel.x += dx / d * (0.8 - d) * 60 * dt; p.vel.z += dz / d * (0.8 - d) * 60 * dt; }
  }
  if (!inVeh) { if (bkOn()) bkMove(p, dt); else if (tcOn()) tcMove(p, dt); else if (lsOn()) lsMove(p, dt); else if (rlOn()) rlMove(p, dt); else moveActor(p, dt); }
  // 武器操作
  const w = curW(p);
  if (w && !BuyUI.open && !RadioUI.open && !busy && !cine && (!down || game.mode === 'zm')) {
    const d = w.def;
    if (d.type === 'grenade') {
      // 按住蓄力 (最多 1.2 秒),放開才丟;蓄越久丟越遠
      if (mouse.left) { if (!p.nadeCh && t >= p.nextFire && t >= p.switchEnd) p.nadeCh = t; }
      else if (p.nadeCh) { p.nadePow = clamp((t - p.nadeCh) / 1.2, 0, 1); p.nadeCh = 0; if (!fireWeapon(p)) p.nadePow = null; }
    } else if (mouse.left && d.type !== 'c4') {
      if (d.auto || d.type === 'knife') fireWeapon(p);
      else if (!triggerHeld) { if (fireWeapon(p) || d.type === 'grenade') triggerHeld = true; }
    }
    const zmSv2 = game.mode === 'zm' && d.zoom !== 'scope' && !d.melee;   // 武士刀 / 斧頭:右鍵是直劈,推擊用 V   // 屍潮:右鍵推開殭屍 (狙擊槍仍是開鏡,可用 V 推)
    if (zmSv2 && mouse.rightEdge) zmShoveKey();
    if (!zmSv2 && mouse.rightEdge && t >= p.switchEnd && t >= p.silEnd) {
      if (d.zoom === 'scope' && !p.reloading) { p.zoom = (p.zoom + 1) % 3; p.rezoomAt = 0; Snd.play('zoom', { vol: 0.6, rev: 0 }); }
      else if (d.zoom === 'aug' && !p.reloading) { p.zoom = p.zoom ? 0 : 1; Snd.play('zoom', { vol: 0.5, rev: 0 }); }
      else if (d.silencer && !p.reloading) {
        const dur = d.type === 'pistol' ? 1.6 : 2.0; p.silEnd = t + dur; VM.silT = dur; VM.silDur = dur; if (VM.gold) VM.anim(w.sil ? 'detach' : 'attach'); else Snd.play('silencer', { vol: 0.7, rev: 0 });
        p.sched.push({ t: t + dur * 0.55, fn: () => { w.sil = !w.sil; if (curW(p) === w) VM.setSil(w.sil); HUD.hint(w.sil ? '已裝上滅音器' : '已拆下滅音器', 1.2); NET.send({ t: 'sil', s: p.slot, v: w.sil ? 1 : 0 }); } });
      } else if (d.burst) { w.burst = !w.burst; NET.send({ t: 'bu', v: w.burst ? 1 : 0 }); Snd.play('burst', { vol: 0.6, rev: 0 }); HUD.hint(w.burst ? '切換為三連發模式' : '切換為半自動模式', 1.3); }
      else if (d.type === 'knife' && t >= p.nextFire) knifeAttack(p, true);
    }
    if (d.mag && w.clip === 0 && w.res > 0 && !p.reloading && !mouse.left) startReload(p);
  }
  mouse.leftEdge = mouse.rightEdge = false;
  if (p.onGround && Math.hypot(p.vel.x, p.vel.z) > 4.2 && !p.crouch) { p.stepT -= dt; if (p.stepT <= 0) { p.stepT = 0.36; Snd.step(surfaceUnder(p), null, 0.3); Snd.play('gear', { vol: 0.14, rev: 0.02, jitter: 0.12 }); hearNoise(p, p.pos, 14); } }
  if (p.hp <= 25) { p.heartT -= dt; if (p.heartT <= 0) { p.heartT = 0.9; Snd.play('heart', { vol: 0.7, rev: 0 }); } }
  // 掃描準星目標、地上裝備、提示
  scanT -= dt;
  if (scanT <= 0) {
    scanT = 0.1;
    const o = eyePos(p), f = fwd(p.yaw + p.punchY, p.pitch + p.punchP), res = traceShot(p, o, f, 120), el = $('targetName');
    if (res.hit) { const a = res.hit.actor, mate = !isEnemy(a, p); el.innerHTML = a.isHostage ? `<span class="cH">${a.name} ❤ ${a.hp}</span>` : `<span class="c${a.team}">${mate ? '隊友' : '敵人'}:${a.name}${mate ? ' ❤ ' + a.hp : ''}</span>`; } else el.textContent = '';
    for (const e of actors) { if (!e.alive || !isEnemy(e, p) || e.isHostage) continue; if (Math.abs(angDiff(p.yaw, yawTo(e.pos.x - o.x, e.pos.z - o.z))) < 1.0 && los(o.x, o.y, o.z, e.pos.x, e.pos.y + e.height - 0.2, e.pos.z)) e.spottedUntil = t + 1.2; }
    useItem = null; let bestS = 1e9;
    for (const it of items) {
      const dx = it.pos.x - p.pos.x, dz = it.pos.z - p.pos.z, dd = Math.hypot(dx, dz);
      if (dd > 1.9 || Math.abs(it.pos.y - p.pos.y) > 1.6) continue;
      const ang = Math.abs(angDiff(p.yaw, yawTo(dx, dz)));
      if (dd > 1.1 && ang > 0.9) continue;
      if (game.mode === 'zm' && !zmWants(p, it)) continue;
      const sc = dd + ang; if (sc < bestS) { bestS = sc; useItem = it; }
    }
    useHost = null; let bh = 1e9;
    for (const h of actors) {
      if (!h.isHostage || !h.alive || h.rescued) continue;
      const dx = h.pos.x - p.pos.x, dz = h.pos.z - p.pos.z, dd = Math.hypot(dx, dz);
      if (dd < 2 && Math.abs(angDiff(p.yaw, yawTo(dx, dz))) < 1.0 && dd < bh) { bh = dd; useHost = h; }
    }
    let prompt = '';
    if (useHost && p.team === 'CT') prompt = useHost.leader === p ? '按 E 讓人質停下' : '按 E 帶領人質';
    else if (nearBomb && bomb.defuser !== p) prompt = '按住 E 拆除 C4' + (p.hasKit ? ' (有拆彈器 5 秒)' : ' (10 秒)');
    else if (useItem) { const cur = useItem.kind === 'weapon' ? p.weapons[useItem.w.def.slot] : null; prompt = useItem.kind === 'c4' && p.team !== 'T' ? '' : `${game.mode === 'zm' ? '按住' : '按'} E 撿起 ${itemLabel(useItem)}` + (cur ? `(替換 ${cur.def.name})` : ''); }
    else if (bomb.carrier === p && inSite(p) && p.slot !== 4) prompt = '你在包點內 — 按 5 拿出 C4';
    else if (p.slot === 4 && inSite(p) && !p.planting) prompt = '按住左鍵安裝 C4';
    $('usePrompt').textContent = prompt;
  }
  if (zGrab) { zmGrabTick(p); eEdge = false; }
  if (eEdge && (game.mode === 'br' || game.mode === 'war' || game.mode === 'zm') && (p.downed || brReviveCand(p))) eEdge = false;
  if (eEdge && game.mode === 'zm' && !p.downed && (p.zCan || (!useItem && zmCanNear(p)))) { eEdge = false; if (!p.zCan) zmGrabStart(p, 'can', zmCanNear(p)); else if (NET.client) NET.send({ t: 'zcn' }); else zmCanUse(p); }
  if (eEdge && game.mode === 'zm' && !useItem && !p.downed && zmPuzNear(p)) { eEdge = false; if (NET.client) NET.send({ t: 'zpu' }); else zmPuzUse(p); }
  if (eEdge && game.mode === 'zm' && !useItem && !p.downed && zxGunNear(p)) { eEdge = false; zxGunUse(p); }
  if (eEdge && game.mode === 'zm' && !p.downed && cvNear(p)) { eEdge = false; const k = cvNear(p); if (NET.client) NET.send({ t: 'zcv', k }); else cvUse(p, k); }
  if (eEdge && game.mode === 'zm' && !p.downed && bdNear(p)) { eEdge = false; bdKey(p); }
  if (eEdge && game.mode === 'zm' && !useItem && !p.downed && zyLeverNear(p)) { eEdge = false; zyUse(p); }
  if (eEdge && game.mode === 'zm' && !useItem && !p.downed && !p.zCan && ydNear(p) && !(zmActNear(p) || zmPuzNear(p))) { eEdge = false; ydUse(p); }
  if (eEdge && game.mode === 'zm' && !useItem && !p.downed && !p.zCan && qtNear(p) && !(zmActNear(p) || zmPuzNear(p))) { eEdge = false; qtUse(p); }
  if (eEdge && game.mode === 'zm' && !useItem && !p.downed && !p.zCan && bkNear(p) && !(zmActNear(p) || zmPuzNear(p))) { eEdge = false; bkUse(p); }
  if (eEdge && game.mode === 'zm' && !useItem && !p.downed && !p.zCan && dqNear(p) && !(zmActNear(p) || zmPuzNear(p))) { eEdge = false; dqUse(p); }
  if (eEdge && game.mode === 'zm' && !useItem && !p.downed && !p.zCan && tcNear(p) && !(zmActNear(p) || zmPuzNear(p))) { eEdge = false; tcUse(p); }
  if (eEdge && game.mode === 'zm' && !useItem && !p.downed && lsNear(p)) { eEdge = false; lsUse(p); }
  if (eEdge && game.mode === 'zm' && !useItem && !p.downed && zmActNear(p)) { eEdge = false; if (NET.client) NET.send({ t: 'zo' }); else zmActStart(p); }
  if (eEdge && game.mode === 'zm' && !useItem && zmCageNear(p)) { eEdge = false; if (NET.client) NET.send({ t: 'zcgo' }); else zmCageOpen(zmCageNear(p), p); }
  if (eEdge && game.mode === 'zm' && !useItem && zmCrateNear(p)) { eEdge = false; zmGrabStart(p, 'crate', zmCrateNear(p)); }
  if (eEdge && game.mode === 'zm' && !useItem && !p.downed && zmDoorNear(p)) { eEdge = false; if (NET.client) NET.send({ t: 'zd' }); else zmDoorToggle(p); }
  if (eEdge && game.mode === 'zm' && TOUCH.on && !useItem && p.zKits > 0 && (p.hp < 100 || zmHealTarget(p))) { eEdge = false; zmHealKey(); }   // 手機:沒東西可撿時,使用鍵 = 急救包
  if (eEdge && game.mode === 'zm' && useItem && !p.downed) { eEdge = false; if (items.includes(useItem)) zmGrabStart(p, 'item', useItem); }   // 屍潮:按住才撿
  if (eEdge && game.mode === 'br' && p.veh) eEdge = false;
  if (eEdge && game.mode === 'war' && !p.veh && warGunUse(p)) eEdge = false;
  if (eEdge && game.mode === 'war' && p.veh) eEdge = false;
  if (eEdge && NET.client) { eEdge = false; if (!nearBomb && (useItem || useHost)) NET.send({ t: 'u' }); }
  if (eEdge && useHost && p.team === 'CT') { eEdge = false; useHostage(p, useHost); }
  if (eEdge) { eEdge = false; if (!nearBomb && useItem && items.includes(useItem)) { if (useItem.kind !== 'c4' || p.team === 'T') swapPickup(p, useItem); useItem = null; } }
}
function accelerate(a, wx, wz, wishSpd, accel, dt) {
  const add = wishSpd - (a.vel.x * wx + a.vel.z * wz);
  if (add <= 0) return;
  const as = Math.min(accel * Math.max(wishSpd, 1) * dt, add);
  a.vel.x += as * wx; a.vel.z += as * wz;
}
function updateWeaponState(a, dt) {
  const t = game.time;
  runSched(a);
  const w = curW(a);
  if (a.reloading && t >= a.reloadEnd) {
    if (a.shellReload) {
      if (w && w.def.mag && w.clip < w.def.mag && w.res > 0) {
        w.clip++; w.res--;
        if (a === player) { if (VM.gold) VM.anim('insert'); else Snd.play('shellIn', { vol: 0.8, rev: 0.03 }); } else if (nearCam(a.pos, 15)) Snd.play('shellIn', { pos: a.pos.clone(), range: 4, curve: 2 });
        if (w.clip < w.def.mag && w.res > 0) a.reloadEnd = t + w.def.reload; else a.reloading = false;
      } else a.reloading = false;
    } else { if (w && w.def.mag) { const n = Math.min(w.def.mag - w.clip, w.res); w.clip += n; w.res -= n; } a.reloading = false; }
  }
  if (a.burstQueue > 0 && t >= a.burstNextT) { if (w && w.burst && w.clip > 0) { shootOnce(a, w); a.burstQueue--; a.burstNextT = t + 0.055; } else a.burstQueue = 0; }
  if (a.rezoomAt && t >= a.rezoomAt) { if (w && w.def.zoom === 'scope' && !a.reloading && a.alive) a.zoom = a.rezoom; a.rezoomAt = 0; }
  if (w && w.def.rate && t - a.lastShot > w.def.rate + 0.06) a.accum = Math.max(0, a.accum - dt * (w.def.recover || 7));
  const rec = t - a.lastShot > 0.12 ? 7 : 2.2;
  a.punchP -= a.punchP * Math.min(1, dt * rec); a.punchY -= a.punchY * Math.min(1, dt * rec);
  a.eyeH += ((a.crouch ? CROUCH_EYE : STAND_EYE) - lsDip(a) - a.eyeH) * Math.min(1, dt * 12);
  if (a.flashT > 0) a.flashT -= dt;
  if (a !== player && !a.isHostage && !a.zkind && a.alive && a.onGround && !a.crouch && Math.hypot(a.vel.x, a.vel.z) > 4.2) {
    a.stepT -= dt;
    if (a.stepT <= 0) { a.stepT = 0.37; const s = surfaceUnder(a); Snd.step(s, a.pos.clone(), 0.9); Snd.play('gear', { pos: a.pos.clone().setY(a.pos.y + 1), vol: 0.5, range: 3.5, curve: 2, sos: false, rev: 0.03, jitter: 0.12 }); if (s === 'sand' && nearCam(a.pos, 35)) fxStepDust(a.pos); }
  }
}
function actorShadow(a, on) {
  if (!a._noSh === on) return;
  a._noSh = !on;
  const u = a.model.userData; if (!u._sh) { u._sh = []; a.model.traverse(o => { if (o.isMesh && o.castShadow) u._sh.push(o); }); }
  for (const o of u._sh) o.castShadow = on;
}
// 爆頭:把頭部骨頭縮到看不見 (頭盔、臉一起消失),重生時恢復
function headBurst(v, dir) {
  const u = (v.model && v.model.userData) || {};
  const d = dir ? new V3(dir.x, 0, dir.z).normalize() : new V3(-Math.sin(v.yaw), 0, -Math.cos(v.yaw)).multiplyScalar(-1);
  fxHeadBurst(new V3(v.pos.x, v.pos.y + (v.crouch ? 1.15 : 1.62), v.pos.z), d);
  if (u.head && !u.gold) { v.headGone = true; u.head.scale.setScalar(0.001); }
}
function animateModel(a, dt) {
  const m = a.model, u = m.userData;
  if (a.headGone && a.alive && u.head) {
    a.headGone = false;
    if (a.zkind === 'bloater') u.head.scale.set(.81,1,.8);
    else u.head.scale.setScalar(1);
  }
  const low = (a.downed || a.zCrawl || a.zFake === 1) && a.alive;
  m.position.set(a.pos.x, a.pos.y + (low ? (a.downed ? 0.2 : 0.14) : 0), a.pos.z);
  if (u.gold) { animateGold(a, dt); return; }
  if (!a.alive) { animDeath(a, u, m, dt); return; }
  m.rotation.order = 'YXZ'; m.rotation.set(a.drop === 'fall' ? -1.25 : low ? -1.38 : 0, a.veh && a.seat === 0 ? a.veh.yaw : a.yaw, 0);
  for (const g of u.guns) g.visible = true;
  // ---- 步態:依「相對身體」的移動方向決定 (前進 / 後退 / 側移),下半身轉向移動方向、上半身維持瞄準 ----
  const spd = Math.hypot(a.vel.x, a.vel.z), sy = Math.sin(a.yaw), cy = Math.cos(a.yaw);
  const vf = -a.vel.x * sy - a.vel.z * cy, vr = a.vel.x * cy - a.vel.z * sy, back = vf < -0.35 * spd && spd > 0.3;
  const run = clamp((spd - 3.2) / 2.2, 0, 1);
  a.walkPhase += dt * spd * (1.75 - 0.3 * run) * (back ? -1 : 1);
  const amp = Math.min(1, spd / 3) * (0.5 + 0.28 * run), s = Math.sin(a.walkPhase);
  let ly = spd > 0.6 && a.onGround ? Math.atan2(vr, Math.abs(vf) + 0.15) : 0; if (back) ly = -ly;
  a._ly = (a._ly || 0) + (clamp(ly, -0.85, 0.85) - (a._ly || 0)) * Math.min(1, dt * 8);
  // 落地緩衝 (依落下速度蹲一下再站起) 與空中縮腿
  if (a.onGround && a._air) { a.landT = game.time; a.landV = clamp(-(a._vy || 0) / 7, 0.15, 1); }
  a._air = !a.onGround; a._vy = a.vel.y;
  const lt = game.time - (a.landT || -9), land = lt < 0.35 ? (a.landV || 0) * Math.sin(Math.min(1, lt / 0.35) * Math.PI) * 0.5 : 0;
  u.crouchK += ((a.zPin ? 0.44 : a.crouch ? 1 : 0) - u.crouchK) * Math.min(1, dt * 10);
  const ck = Math.min(1, u.crouchK + land), air = a.onGround ? 0 : 1, kn = 0.9 + 0.5 * run;
  // 蹲下時依骨盆下降量解出屈膝角度，縮短步幅，避免小腿折入大腿。
  const bend = ck > 0 ? Math.acos(1 - 0.47 * ck / 0.79) : 0;
  const stride = amp * (1 - 0.78 * ck), flex = 0.08 * (1 - ck) + 2 * bend;
  u.legs.L.thigh.rotation.x = s * stride + bend + (0.75 - clamp(a.vel.y / 8, -0.5, 0.5)) * air * (1 - ck);
  u.legs.R.thigh.rotation.x = -s * stride + bend + 0.25 * air * (1 - ck);
  u.legs.L.knee.rotation.x = -flex - (Math.max(0, -Math.sin(a.walkPhase - 0.6)) * kn * amp + 1.1 * air) * (1 - ck);
  u.legs.R.knee.rotation.x = -flex - (Math.max(0, Math.sin(a.walkPhase - 0.6)) * kn * amp + 0.5 * air) * (1 - ck);
  u.legs.L.ankle.rotation.x = u.legs.R.ankle.rotation.x = bend;
  // 側移時兩腿外展、交叉
  const strafe = clamp(Math.abs(vr) / Math.max(1, spd), 0, 1) * amp;
  u.legs.L.thigh.rotation.z = -0.06 - s * 0.12 * strafe; u.legs.R.thigh.rotation.z = 0.06 - s * 0.12 * strafe;
  const bob = Math.abs(Math.cos(a.walkPhase)) * (0.025 + 0.03 * run) * Math.min(1, spd / 4);
  u.hips.position.y = 0.92 - 0.47 * ck - bob; u.spine.position.y = 0.92 - 0.47 * ck - bob;
  u.hips.rotation.set(0.08 * run, a._ly, Math.sin(a.walkPhase) * 0.07 * amp);
  // 上身:奔跑前傾、轉向時側傾、肩膀與骨盆反向扭轉、靜止時呼吸
  const yr = clamp(angDiff(a.yaw, a._pyaw == null ? a.yaw : a._pyaw) / Math.max(dt, 1e-3), -6, 6); a._pyaw = a.yaw;
  a._lean = (a._lean || 0) + (clamp(-vr * 0.022 - yr * 0.02, -0.16, 0.16) - (a._lean || 0)) * Math.min(1, dt * 6);
  const breathe = Math.sin(game.time * 1.7 + (a.nid || 0)) * 0.014 * (1 - Math.min(1, spd));
  u.spine.rotation.set(-0.25 * ck - (back ? 0 : 0.15 * run) + breathe, -Math.sin(a.walkPhase) * 0.07 * amp, a._lean);
  u.arms.rotation.set(a.pitch + 0.25 * ck + Math.sin(a.walkPhase * 2) * 0.025 * amp, 0, 0); u.head.rotation.set(a.pitch * 0.5 + 0.2 * ck, 0, -a._lean * 0.5);
  // 中彈抽動:上身往後一震、朝中彈側扭,爆頭時頭往後甩
  { const ht = game.time - (a.hitAt || -9);
    if (ht < 0.4) { const e = ht < 0.05 ? ht / 0.05 : Math.exp(-(ht - 0.05) * 9), hs = a.hitPart === 'head', lg = a.hitPart === 'legs';
      u.spine.rotation.x += (lg ? -0.12 : 0.22) * e; u.spine.rotation.y += 0.2 * e * (a.hitSide || 1); u.arms.rotation.x += 0.16 * e;
      if (hs) u.head.rotation.x += 0.5 * e; if (lg) { u.legs.L.knee.rotation.x -= 0.5 * e; u.hips.position.y -= 0.06 * e; } } }
  const w = curW(a), id = a.isHostage ? 'none' : a.zkind ? 'claw' + (a.zPose | 0) : w ? w.def.id : 'knife';
  setActorGun(m, id, !!(w && w.sil));
  u.flash.visible = a.flashT > 0;
  if (u.flash.visible) { u.flash.material.rotation = Math.random() * TAU; u.flash.position.copy(a.alt ? u.muzzle2 : u.muzzle).add(new V3(0, 0, -0.06)); }
  if (a.planting || bomb.defuser === a) u.arms.rotation.x = -0.9;
  // 第三人稱小刀:揮砍時上身扭轉、手臂橫掃;突刺時先後拉再往前送
  { const kt = game.time - (a.knifeAt || -9), w = curW(a);
    if (kt < 0.9 && w && w.def.type === 'knife' && !w.def.melee) {
      if (a.knifeStab) { const k = kt < 0.3 ? -sst(0, 0.3, kt) : kt < 0.4 ? -1 + 2.2 * sst(0.3, 0.4, kt) : 1.2 * (1 - sst(0.5, 0.9, kt)); u.arms.rotation.x += k * 0.5; u.spine.rotation.x -= Math.max(0, k) * 0.12; }
      else if (kt < 0.45) { const s = a.knifeDir || 1, k = kt < 0.1 ? sst(0, 0.1, kt) : kt < 0.24 ? 1 - 2 * sst(0.1, 0.24, kt) : -1 + sst(0.24, 0.45, kt); u.arms.rotation.y += k * 0.8 * s; u.spine.rotation.y += k * 0.35 * s; u.arms.rotation.x += Math.abs(k) * -0.15; }
    } }
  tpHandling(a, u, w);
  if (u.legs.L.ankle) {   // 各模式共用同一套走路、跑步步態
    a._backStep = back;
    u.hips.position.z = u.spine.position.z = 0;
    zmGait(a, u, dt, spd, ck);
    // zmGait 已依站立比例混合步態，補回蹲姿對應的腳踝角度。
    u.legs.L.ankle.rotation.x += bend * ck;
    u.legs.R.ankle.rotation.x += bend * ck;
    if (a.zkind) zmAnim(a, u);
  }
  if (!a.zkind) actPose(a, u, dt);   // 倖存者:表情、抵肩架槍、投擲、包紮 (acting.js)
}

// 死亡:腿先軟下去 (爆頭幾乎當場癱倒)、身體依重力加速倒地並稍微回彈;被炸死會被拋飛
function animDeath(a, u, m, dt) {
  if (a.rlSit && a.zkind) { hdSitDeath(a, u, m, dt); return; }
  if (!a.deathT || a.zKnees == null) a.zKnees = a.zkind && !a.zCrawl && !a.deathHS && !a.deathBlast && Math.random() < 0.38 ? 1 : 0;   // 有些會先跪下,停一拍再往前倒
  a.deathT += dt; if (u.sface) actFace(a, u, dt); if (u.bandG) u.bandG.visible = false;
  const T = a.deathT, kn = a.zKnees, dd = kn ? -1 : a.deathDir || 1, hs = a.deathHS, bl = a.deathBlast, rr = a.deathRoll || 0;
  const buck = sst(0, hs ? 0.12 : 0.3, T), t0 = hs ? 0.06 : bl ? 0.02 : kn ? 0.85 : 0.2, dur = bl ? 0.85 : 0.55;
  let f = clamp((T - t0) / dur, 0, 1); f *= f;
  const tb = T - t0 - dur, bounce = tb > 0 ? Math.exp(-tb * 8) * Math.abs(Math.sin(tb * 20)) * 0.08 : 0, fall = f - bounce;
  m.rotation.order = 'YXZ';
  m.rotation.set(Math.PI / 2 * 0.97 * fall * dd, a.yaw + rr * 0.6 * fall, rr * 0.5 * fall);
  let y = a.pos.y + 0.13 * fall;
  if (bl) {
    const k = Math.min(1, T / 0.85), fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw);
    if (a._bd == null) { const h = rayWorld(new V3(a.pos.x, a.pos.y + 0.6, a.pos.z), new V3(-fx * dd, 0, -fz * dd), 3); a._bd = h ? Math.max(0, h.t - 0.6) : 2.4; }
    const dist = Math.min(2.4, a._bd) * Math.sin(k * Math.PI / 2);
    m.position.x = a.pos.x - fx * dd * dist; m.position.z = a.pos.z - fz * dd * dist; y += Math.sin(k * Math.PI) * 1.0;
  }
  m.position.y = y;
  const relax = Math.exp(-dt * 10);
  u.legs.L.ankle.rotation.x *= relax; u.legs.R.ankle.rotation.x *= relax;
  if (a.zkind) {
    u.hips.position.z *= relax; u.spine.position.z *= relax;
    if (u.face) u.face.morphTargetInfluences.forEach((v,i,m) => { m[i] = v * relax; });
  }
  const up = 1 - fall, lim = 1 - Math.min(1, T / 1.2);
  u.hips.position.y = u.spine.position.y = 0.92 - 0.4 * buck * up * (kn ? 1.12 : hs ? 1.2 : 0.85);
  u.hips.rotation.set(0, 0, 0);
  u.legs.L.thigh.rotation.set(0.8 * buck * up + (0.15 + rr * 0.3) * fall * dd, 0, -0.08 - 0.1 * fall);
  u.legs.R.thigh.rotation.set(0.6 * buck * up + (0.05 - rr * 0.3) * fall * dd, 0, 0.08 + 0.12 * fall);
  u.legs.L.knee.rotation.x = -1.5 * buck * up - (0.35 + rr * 0.3) * fall;
  u.legs.R.knee.rotation.x = -1.2 * buck * up - (0.15 - rr * 0.2) * fall;
  if (kn && up > 0) { u.legs.L.thigh.rotation.x = 0.06 * buck * up + 0.1 * fall * dd; u.legs.R.thigh.rotation.x = -0.04 * buck * up; u.legs.L.knee.rotation.x = -1.75 * buck * up - 0.3 * fall; u.legs.R.knee.rotation.x = -1.62 * buck * up - 0.12 * fall; }
  if (a.zkind && T < 3.4 && fall > 0.9) { const j = Math.max(0, Math.sin(T * 7.3 + rr * 9)) ** 8 * (1 - T / 3.4); u.legs.L.knee.rotation.x -= 0.55 * j; u.legs.R.thigh.rotation.x += 0.2 * j; }   // 倒地後的神經抽動
  u.spine.rotation.set(-0.4 * buck * up + 0.08 * fall * dd, rr * 0.5 * fall, rr * 0.25 * fall);
  const flail = bl ? Math.sin(T * 14) * 0.5 * lim : 0;
  u.arms.rotation.x += ((dd > 0 ? -1.5 : 1.25) + flail - u.arms.rotation.x) * Math.min(1, dt * (hs ? 10 : 6));
  u.head.rotation.set(-0.35 * buck * up - 0.25 * dd * fall, rr * 0.9 * fall, 0);
  for (const g of u.guns) g.visible = false; u.flash.visible = false;
}

// ---------- 攝影機 / 觀戰 / 第一人稱模型 ----------
function resetSpectator() { specTarget = null; deathCamT = 0; if (specHidden) { specHidden.model.visible = true; specHidden = null; } }
function cycleSpec() {
  const list = actors.filter(a => a.alive && a !== player && !a.isHostage), mates = list.filter(a => game.mode === 'br' ? a.squad === player.squad : a.team === player.team), pool = mates.length ? mates : list;
  if (specHidden) { specHidden.model.visible = true; specHidden = null; }
  if (!pool.length) { specTarget = null; return; }
  specTarget = pool[(pool.indexOf(specTarget) + 1) % pool.length];
}
function onPlayerDeath(k) {
  if (game.mode === 'war') WAR.deadAt = game.time;
  deathCamT = 0; specTarget = null; BuyUI.close(); RadioUI.close();
  player.model.visible = true; player.planting = null;
  $('deadInfo').classList.remove('hide'); $('usePrompt').textContent = '';
  HUD.hint(k && k !== player ? '你被 ' + k.name + ' 擊殺' : '你陣亡了', 3);
}
function zoomFov(p) {
  const w = curW(p), d = w && w.def;
  if (!d || !p.zoom) return 74;
  if (d.zoom === 'aug') return 52;
  return p.zoom === 2 ? (d.id === 'awp' ? 10 : 15) : 38;
}
let camWasG = true, camAirVy = 0, camDip = 0, camDipV = 0, camBobT = 0;
function updateCamera(dt) {
  const p = player;
  if (game.mode === 'zm' && zmCineCam(dt)) return;
  if (game.mode === 'br' && brCamera(p, dt)) return;
  if (game.mode === 'war' && p.alive && p.veh) { vehCamera(p); return; }
  if (game.mode === 'war' && p.alive && p.gun) { warGunCamera(p); return; }
  if (game.mode === 'zm' && p.alive && p.zTur >= 0 && zxGunCamera(p)) return;
  if (game.mode === 'zm' && p.alive && p.zTk === 2 && cvCamera(p)) return;
  if (p.alive) {
    // 落地時視角下沉、跑動時輕微起伏
    if (!camWasG && p.onGround) camDipV = clamp(-camAirVy * 0.13, 0, 1.3);
    camWasG = p.onGround; if (!p.onGround) camAirVy = p.vel.y;
    camDip += camDipV * dt; camDipV -= (camDip * 140 + camDipV * 17) * dt; camDip = clamp(camDip, 0, 0.16);
    const cspd = p.onGround ? Math.hypot(p.vel.x, p.vel.z) : 0; camBobT += dt * cspd * 1.6;
    const cbob = Math.sin(camBobT * 2) * 0.011 * Math.min(1, cspd / 6) * (p.zoom ? 0.2 : 1);
    camera.position.set(p.pos.x, p.pos.y + p.eyeH - camDip + cbob, p.pos.z);
    camera.rotation.set(p.pitch + p.punchP + camDip * 0.25 + VMH.view.p, p.yaw + p.punchY, VMH.view.r);
    const fov = zoomFov(p);
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); setPSScale(); }
  } else {
    if (camera.fov !== 74) { camera.fov = 74; camera.updateProjectionMatrix(); setPSScale(); }
    deathCamT += dt;
    if (deathCamT < 2.2) {
      const k = Math.min(1, deathCamT / 0.6);
      camera.position.set(p.pos.x, p.pos.y + STAND_EYE - (STAND_EYE - 0.35) * k, p.pos.z);
      camera.rotation.set(p.pitch * (1 - k) - 0.3 * k, p.yaw, 0.5 * k);
    } else {
      if (!specTarget || !specTarget.alive) cycleSpec();
      if (specTarget) {
        const tg = specTarget, eye = new V3(tg.pos.x, tg.pos.y + tg.eyeH, tg.pos.z);
        if (specFirst) {
          if (specHidden !== tg) { if (specHidden) specHidden.model.visible = true; tg.model.visible = false; specHidden = tg; }
          camera.position.copy(eye); camera.rotation.set(tg.pitch, tg.yaw, 0);
        } else {
          if (specHidden) { specHidden.model.visible = true; specHidden = null; }
          const back = fwd(tg.yaw, -0.3).negate(), hit = rayWorld(eye, back, 3.2), dist = hit ? Math.max(0.3, hit.t - 0.25) : 3.2;
          camera.position.lerp(eye.clone().addScaledVector(back, dist).add(new V3(0, 0.2, 0)), Math.min(1, dt * 8));
          camera.lookAt(eye.x, eye.y + 0.1, eye.z);
        }
      } else { camera.position.set(0, 60, 40); camera.lookAt(0, 0, 0); }
    }
  }
  if (shake > 0) { camera.rotation.x += rand(-1, 1) * shake * 0.05; camera.rotation.y += rand(-1, 1) * shake * 0.05; shake = Math.max(0, shake - dt * 1.2); }
}
function updateVM(dt) {
  const p = player, m = VM.cur, t = game.time;
  VM.updateCasings(dt);
  if (!m) return;
  { const fv = m.userData.gold ? 74 : 62; if (vmCam.fov !== fv) { vmCam.fov = fv; vmCam.updateProjectionMatrix(); } }
  if (m.userData.gold) { updateGoldVM(dt, m.userData); return; }
  const u = m.userData, b = u.base, spd = p.onGround ? Math.hypot(p.vel.x, p.vel.z) : 0;
  VM.pace = (VM.pace || 0) + (spd - (VM.pace || 0)) * (1 - Math.exp(-dt * 12));
  VM.bob += dt * VM.pace * 1.6;
  const bobA = Math.min(1, VM.pace / 6) * 0.011;
  VM.kick = Math.max(0, VM.kick - dt * 9); VM.drawT = Math.min(1, VM.drawT + dt * 3.2);
  VM.swayX *= Math.max(0, 1 - dt * 6); VM.swayY *= Math.max(0, 1 - dt * 6);
  VM.swing = Math.max(0, VM.swing - dt * 3.5); VM.throwT = Math.max(0, VM.throwT - dt);
  VM.silT = Math.max(0, VM.silT - dt); VM.pumpT = Math.max(0, VM.pumpT - dt); VM.shellT = Math.max(0, VM.shellT - dt);
  const gp = VMH.tick(dt), mel = VMH.cur && VMH.cur.k === 'melee';   // 換彈動作 (handling.js)
  const sil = VM.silT > 0 ? Math.sin(Math.PI * (1 - VM.silT / (VM.silDur || 2))) : 0;
  const plant = p.planting ? 0.5 + Math.sin(t * 9) * 0.02 : 0, defuse = bomb.defuser === p ? 1 : 0;
  const draw = 1 - VM.drawT, breathe = Math.sin(t * 1.6) * 0.0015, kickMul = u.dual ? 0.6 : 1;
  const svk = game.mode === 'zm' && player.zShoveAt ? (k => k < 0 ? 0 : k < 0.12 ? sst(0, 0.12, k) : 1 - sst(0.12, 0.4, k))(game.time - player.zShoveAt) : 0;   // 推擊:槍往前左撞出去
  VM.root.position.set(b[0] + VM.swayX + Math.cos(VM.bob) * bobA - sil * 0.05, b[1] + VM.swayY + breathe - (0.5 - 0.5 * Math.cos(VM.bob * 2)) * bobA - draw * 0.25 - VM.throwT * 0.3 - sil * 0.06 - plant * 0.05 - defuse * 0.5, b[2] + VM.kick * 0.045 * kickMul - svk * 0.2); VM.root.position.x -= svk * 0.09; VM.root.position.y += svk * 0.03;
  VM.root.rotation.set(VM.kick * 0.09 * kickMul - draw * 0.6 + VM.throwT * 2 + plant * 0.3, VM.swing * 1.2 + sil * 0.6, VM.swing * -0.6 + sil * 0.3 + svk * 0.7); VM.root.rotation.y += svk * 0.45;
  if (mel) VM.root.position.x -= b[0], VM.root.position.y -= b[1], VM.root.position.z -= b[2]; else { VM.root.position.x += gp[0]; VM.root.position.y += gp[1]; VM.root.position.z += gp[2]; VM.root.rotation.x += gp[3]; VM.root.rotation.y += gp[4]; VM.root.rotation.z += gp[5]; }
  {   // 走動時槍身的擺動
    VM.root.rotation.z += Math.sin(VM.bob + 0.4) * bobA * 1.45;
    VM.root.rotation.x += Math.sin(VM.bob * 2 - 0.65) * bobA * 0.52 + breathe * 0.9;
    VM.root.position.z += Math.cos(VM.bob * 2 + 0.4) * bobA * 0.42;
  }
  if (VM.kn) {
    // 命中時短暫頓一下 (刀卡進去的感覺),之後照常收刀
    const kn = VM.kn; if (kn.slow > 0) { kn.slow -= dt; kn.t += dt * 0.15; } else kn.t += dt;
    if (!mel) { const P = VM.knifePose(_knP);
      VM.root.position.x += P[0]; VM.root.position.y += P[1]; VM.root.position.z += P[2];
      VM.root.rotation.x += P[3]; VM.root.rotation.y += P[4]; VM.root.rotation.z += P[5]; }
  }
  if (mel) VMH.melee(dt);
  VMH.arms();
  vmTrailTick(dt);
  if (u.pump) u.pump.position.z = Math.sin(clamp(VM.pumpT / 0.35, 0, 1) * Math.PI) * 0.07;
  VM.flashT -= dt;
  const on = VM.flashT > 0 && u.curFlash;
  for (const F of [u.f1, u.f2]) if (F) { const vis = on && F === u.curFlash; F.star.visible = vis; F.sides.forEach(s => s.visible = vis); }
  vmFlashLight.intensity = on ? 2.2 : 0;
  if (on) vmFlashLight.position.copy(u.curFlash.star.position).applyMatrix4(u.inner.matrixWorld);
}

// 原版 v_ 模型:動作由模型動畫負責,這裡只加上走路晃動與槍口火光
function updateGoldVM(dt, u) {
  const p = player, spd = p.onGround ? Math.hypot(p.vel.x, p.vel.z) : 0;
  VM.bob += dt * spd * 1.6; const bobA = Math.min(1, spd / 6) * 0.008;
  VM.swayX *= Math.max(0, 1 - dt * 6); VM.swayY *= Math.max(0, 1 - dt * 6); VM.drawT = 1; VM.kick = 0;
  if (p.planting && u.act !== 'plant') GVM.play(u, 'plant', true);
  else if (!p.planting && u.act === 'plant') GVM.play(u, 'idle', true);
  if (u.wasShell && !p.reloading) GVM.play(u, 'afterReload');
  u.wasShell = p.reloading && p.shellReload;
  GVM.update(u, dt);
  VM.root.position.set(VM.swayX * 0.6 + Math.cos(VM.bob) * bobA, VM.swayY * 0.6 - Math.abs(Math.sin(VM.bob)) * bobA - (bomb.defuser === p ? 0.4 : 0), 0);
  VM.root.rotation.set(0, 0, 0);
  VM.flashT -= dt;
  const on = VM.flashT > 0 && !!u.curFlash;
  u.star.visible = on;
  if (on) {
    if (!u.gold.attachLocal(u.dual && u.alt ? 1 : 0, u.star.position)) u.star.position.set(0.02, -0.06, -0.6);
    u.star.material.rotation = Math.random() * TAU; u.star.scale.setScalar(rand(0.1, 0.17));
    VM.root.updateMatrixWorld(true); u.star.getWorldPosition(vmFlashLight.position);
  }
  vmFlashLight.intensity = on ? 2.2 : 0;
}

// ---------- 主迴圈 ----------
let last = performance.now();
function update(dt) {
  if (NET.client) NET.clientTick(dt); else roundLogic();
  if (game.mode === 'br') brTick(dt);
  updatePlayer(dt);
  if (BSPW) bspLightTick(dt);
  updateEnv(dt); updateAtmos(dt); Snd.setEnv(ENV.indoor);
  if (!NET.client) for (const a of actors) { if (a.isBot && a.alive) { if (a.drop) brBotAir(a, dt); else updateBot(a, dt); } else if (a.isHostage && a.alive) updateHostage(a, dt); else if (a.isRemote && a.alive) NET.remoteTick(a, dt); }
  if (islandMode()) { vehTick(dt); barrelTick(dt); } else if (game.mode === 'zm') barrelTick(dt);
  if (game.mode === 'war') warTick(dt);
  if (game.mode === 'zm') zmTick(dt);
  ww2Tick(dt); if (CUR_MAP === 'somme' && typeof smHazeTick === 'function') smHazeTick(dt); FOLI.time.value += dt; grassTick(); knifeTick(); boomTick(dt);
  // 人很多時 (戰爭模式 100v100),太遠的士兵不畫也不算動畫 (霧裡本來就看不清楚)
  const many = actors.length > 70, cullR = many ? PERF.cullR : 0, cx = camera.position.x, cz = camera.position.z;
  const lodR = TOUCH.on ? 35 : 70, shR = TOUCH.on ? 40 : 90;
  for (const a of actors) {
    if (a.alive && !a.drop) updateWeaponState(a, dt);
    if (a.zAboard) { a.model.visible = false; a._culled = 0; continue; }   // 屍潮:已經上直升機 / 船
    if (cullR && a !== player && !a.veh) {
      const d2 = (a.pos.x - cx) ** 2 + (a.pos.z - cz) ** 2;
      if (d2 > cullR * cullR) { if (a.model.visible) a._culled = 1; else if (!a._culled) a._culled = 2; a.model.visible = false; continue; }
      if (a._culled) { if (a._culled === 1 && a !== specHidden) a.model.visible = true; a._culled = 0; }
      // 遠處:不投影子、動畫隔幾格才算一次 (累積時間,動作不會變慢)
      actorShadow(a, d2 < shR * shR);
      a._adt = (a._adt || 0) + dt;
      if (d2 > lodR * lodR && a.alive && (PERF.fn + a.nid) % (d2 > 4 * lodR * lodR ? 4 : 2)) continue;
      animateModel(a, a._adt); a._adt = 0; continue;
    } else if (a._culled) { if (a._culled === 1) a.model.visible = true; a._culled = 0; }
    if (game.mode === 'zm') actorShadow(a, a.alive ? (a.pos.x - cx) ** 2 + (a.pos.z - cz) ** 2 < 1600 : a.deathT < 1.5);   // 屍潮:遠處的、已經倒地的不投影子 (腳下還有接觸陰影)
    else if (a._noSh) actorShadow(a, true);
    a._adt = 0;
    animateModel(a, dt);
  }
  if (game.mode === 'zm') zmRisePose();
  updateGrenades(dt); updateItems(dt); updateBomb(dt); updateSmokes(dt);
  for (const k in PS) PS[k].update(dt);
  updateTracers(dt); if (!isZm()) LOOK.tick(dt);
  muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 50);
  boomLight.intensity = Math.max(0, boomLight.intensity - dt * 14);
  updateCamera(dt); updateVM(dt); ActVM.tick(dt);
  HUD.update(dt);
  if (NET.host) NET.hostTick(dt);
}
function render() {
  sky.position.copy(camera.position);
  SKY_U.skyTime.value = game.time;
  if (!inGame()) LOOK.off(); else if (isZm()) zmWeatherView(); else LOOK.view();
  updateSun(camera.position); cullTick(); if (GPUMEM.due) { if (GPUMEM.due === 3) gpuWarm(); if (!--GPUMEM.due) gpuSweep(); }
  Snd.listen(camera);
  if (POST.ok) { POST.render(inGame() && player && player.alive && !player.drop && !(player.downed && game.mode !== 'zm') && !(game.mode === 'zm' && (zmCine() || zmCanHeavy(player))) && !player.gun && !(player.zTur >= 0) && player.zTk !== 2 && !(player.veh && player.seat === 0) && !(player.zoom > 0 && curW(player) && curW(player).def.zoom === 'scope'), frameDt); return; }
  renderer.clear();
  renderer.render(scene, camera);
  if (inGame() && player && player.alive && !player.drop && !(player.downed && game.mode !== 'zm') && !(game.mode === 'zm' && (zmCine() || zmCanHeavy(player))) && !player.gun && !(player.zTur >= 0) && player.zTk !== 2 && !(player.veh && player.seat === 0) && !(player.zoom > 0 && curW(player) && curW(player).def.zoom === 'scope')) { renderer.clearDepth(); renderer.render(vmScene, vmCam); }
}
let frameDt = 0.016;
function autoResSet(lv) { AUTORES.lv = lv; setQuality(game.quality); fitView(true); if (typeof POST !== 'undefined') POST.aoOn = lv < 3; }
function autoRes(raw) {
  const A = AUTORES; if (raw <= 0 || raw > 0.25 || game.time < 3) { A.sum = A.n = 0; return; }
  A.sum += raw; if (++A.n < 40) return;
  const ft = A.sum / A.n, now = performance.now() / 1000; A.sum = A.n = 0;
  if (A.before) {   // 剛降過:沒有變快就代表不是解析度的問題,還原,一段時間內不再試
    const gain = ft < A.before * 0.95; A.before = 0; if (!gain) { A.hold = now + 45; autoResSet(A.lv - 1); return; }
  }
  if (ft > 1 / 48) { A.good = 0; if (++A.bad >= 2 && now > A.hold && A.lv < A.steps.length - 1) { A.bad = 0; if (now - A.upAt < 20) A.hold2 = now + 120; A.before = ft; autoResSet(A.lv + 1); } }
  else { A.bad = 0; if (ft < 1 / 57 && A.lv > 0 && now > (A.hold2 || 0)) { if (++A.good >= 12) { A.good = 0; A.upAt = now; autoResSet(A.lv - 1); } } else A.good = 0; }
}
function frame(now) {
  requestAnimationFrame(frame); frame.at = performance.now();
  if(game.state==='menu'||NET.loading){last=now;return;}
  fitView();
  const rawDt = Math.max(0, now - last) / 1000, dt = Math.min(0.05, rawDt); last = Math.max(last, now); frameDt = dt;   // 背景代跑 (net.js) 會把 last 推到這一格之後,負的時間會讓所有人穿過地板
  if (rawDt > 0 && rawDt < 0.25) PERF.ft += (rawDt - PERF.ft) * 0.04;
  PERF.fn++;
  if (PERF.fn % 30 === 0 && actors.length > 70) {
    const lo = TOUCH.on ? 70 : 110, hi = TOUCH.on ? 150 : 240;
    if (PERF.ft > 1 / 38) PERF.cullR = Math.max(lo, PERF.cullR - 15); else if (PERF.ft < 1 / 52) PERF.cullR = Math.min(hi, PERF.cullR + 10);
    PERF.cullR = Math.min(PERF.cullR, hi);
  }
  if (!TOUCH.on && inGame() && !game.paused) autoRes(rawDt);
  if (TOUCH.on && PERF.fn % 60 === 0) {
    const base = inGame() && actors.length > 70 ? 1 : 0;
    let lv = Math.max(PERF.lv, base);
    if (inGame() && TOUCH.active && !game.paused && PERF.ft > 1 / 32 && lv < 2) lv++;     // 只往下降級,避免畫質來回跳
    if (!inGame()) lv = 0;
    perfApply(lv);
  }
  if (game.state !== 'boot') {
    // 單一錯誤不能讓整個遊戲停住:記下來,下一格照常跑
    try { if (!game.paused && game.state !== 'over') { const wd = now < HITSTOP.until && !NET.client ? dt * 0.12 : dt; game.time += wd; update(wd); } drawRadar(); if (game.mode === 'br') { brHUD(); brDrawMap(); } else if (game.mode === 'war') { warHUD(); brDrawMap(); } zmHUD(); gmHUD(); brTags(); }
    catch (e) { if (!frame.errN || frame.errN < 5) console.error(e); frame.errN = (frame.errN || 0) + 1; }
  }
  if (game.state !== 'boot') render();
}

// ---------- 選單與啟動 ----------
document.querySelectorAll('.opt').forEach(grp => grp.addEventListener('click', e => {
  const btn = e.target.closest('button'); if (!btn) return;
  if(grp.dataset.k==='mode' && btn.dataset.v==='zm' && NET.host && NET.members.length>ZM_MAXP-1){
    NET.status('屍潮求生最多 '+ZM_MAXP+' 人，請先將房間人數減到 '+ZM_MAXP+' 人。',true);return;
  }
  const previous=grp.querySelector('button.on');
  grp.querySelectorAll('button').forEach(b => b.classList.remove('on')); btn.classList.add('on');
  if (grp.dataset.k === 'quality' || grp.dataset.k === 'hud') {
    try { localStorage.setItem('dust15',JSON.stringify({...JSON.parse(localStorage.getItem('dust15')||'{}'),[grp.dataset.k]:btn.dataset.v})); } catch {}
  }
  if (grp.dataset.k === 'team') renderSkinOptions();
  if (grp.dataset.k === 'map' && btn.dataset.v === 'bsp' && !bspAvailable()) {
    btn.classList.remove('on'); (previous||grp.firstElementChild).classList.add('on');
    $('mapMsg').textContent = '尚未載入原版地圖:需要你電腦上安裝的 Counter-Strike 1.6。請按上方「選擇 CS 1.6 / Half-Life 資料夾」,選擇 Steam / steamapps / common / Half-Life。';
  } else if (grp.dataset.k === 'map') {
    $('mapMsg').textContent = '';
  }
  updateMenuSummary();
  if (grp.dataset.k === 'hud' && HUD15.cv) HUD15.style(btn.dataset.v);
}));
const optVal = k => document.querySelector(`.opt[data-k="${k}"] button.on`).dataset.v;
function updateMenuSummary(){
  const label=k=>{const b=document.querySelector('.opt[data-k="'+k+'"] .on');return (b.querySelector('b')||b).textContent;};
  $('matchSummary').textContent=label('mode')+'　/　'+label(optVal('mode')==='zm'?'zmch':'map');
  $('qualityNote').textContent=label('quality').split(' ')[0]+'畫質';
}
function renderSkinOptions() {
  const team = optVal('mode')==='zm'?'CT':optVal('team'), grp = document.querySelector('.opt[data-k="skin"]'), cur = grp.querySelector('button.on'), sel = cur ? cur.dataset.v : '-1';
  grp.innerHTML = `<button data-v="-1">隨機</button>` + SKINS[team].map((s, i) => s.ww2 || s.zkind ? '' : `<button data-v="${i}">${s.name}</button>`).join('');
  (grp.querySelector(`button[data-v="${sel}"]`) || grp.firstChild).classList.add('on');
}
renderSkinOptions();
// 主視覺跟著模式換:圖片下載完才淡入,連點時只認最後一次
const KeyArt = {
  src: { de: 'assets/key-de-v1.webp', cs: 'assets/key-cs-v1.webp', br: 'assets/key-br-v1.webp', war: 'assets/key-war-v1.webp', zm: 'assets/key-v1.webp' },
  img: {}, cur: '',
  load(m) {
    return this.img[m] || (this.img[m] = new Promise((ok, no) => {
      const im = new Image(); im.onload = () => ok(im); im.onerror = () => { delete this.img[m]; no(Error(m)); }; im.src = this.src[m];
    }));
  },
  async show(m) {
    if (!this.src[m] || m === this.cur) return;
    this.cur = m;
    try { await this.load(m); } catch (e) { if (this.cur === m) this.cur = ''; return; }
    if (this.cur !== m) return;
    // 新圖疊在舊圖上淡入,蓋滿後才拿掉舊圖,中途不會閃黑;第一張直接顯示
    for (const box of document.querySelectorAll('.keyArt')) {
      const el = document.createElement('i'), first = !box.children.length;
      el.dataset.m = m; el.style.backgroundImage = `url("${this.src[m]}")`; if (first) el.className = 'on';
      box.append(el);
      if (!first) { el.getBoundingClientRect(); el.className = 'on'; }
    }
    clearTimeout(this.t);
    this.t = setTimeout(() => { for (const box of document.querySelectorAll('.keyArt')) while (box.children.length > 1) box.firstChild.remove(); }, 1000);
  },
  init() {
    for (const id of ['menu', 'lobby']) { const d = document.createElement('div'); d.className = 'keyArt'; d.setAttribute('aria-hidden', 'true'); $(id).prepend(d); }
    // 其餘模式的圖等空檔再抓,點選時就能立刻切換
    const rest = async () => { for (const m in this.src) await this.load(m).catch(() => {}); };
    addEventListener('load', () => setTimeout(rest, 2500), { once: true });
  }
};
KeyArt.init();
// 吃雞模式:切換選單內容 (只顯示吃雞地圖、隱藏每隊人數 / 勝場)
function syncModeMenu() {
  const war = optVal('mode') === 'war', br = optVal('mode') === 'br' || war, map = optVal('map');
  document.documentElement.classList.toggle('brmode', br && !war); document.documentElement.classList.toggle('warmode', war);
  if (!NET.client) KeyArt.show(optVal('mode'));
  const zm = optVal('mode') === 'zm'; document.documentElement.classList.toggle('zmmode', zm);
  $('matchLabel').textContent=zm?'合作戰役':'對戰設定';
  if(zm)$('displaySettings').append($('skinRow'));
  else document.querySelector('.opt[data-k="diff"]').parentElement.before($('skinRow'));
  renderSkinOptions();
  if(br)prepareTerrain();
  updateMenuSummary();
  $('teamLabel').textContent = br && !war ? '外觀陣營' : '陣營';
  const mb = sel => document.querySelector('.opt[data-k="map"] button[data-v="' + sel + '"]');
  if (zm && !ZM_MAPS.includes(map)) mb('dust').click();
  else if (br && !MAPDEFS[map]?.br) mb('island').click();
  else if (br && !war && MAPDEFS[map]?.war) mb('island').click();
  else if (!br && MAPDEFS[map]?.br) mb('dust').click();
}
document.querySelector('.opt[data-k="mode"]').addEventListener('click', syncModeMenu);
syncModeMenu();
$('sens').oninput = e => { $('sensV').textContent = e.target.value; };
// 音量:主選單和暫停選單各有一組拉桿,互相同步;遊戲中按 - / = 調總音量
const VOLK = { vol: ['vol', 'pVol'], mus: ['mus', 'pMus'] }; let volT = 0;
function setVolume(k, v, save = true) {
  v = Math.round(clamp(+v || 0, 0, k === 'mus' ? 1.5 : 1) * 20) / 20; for (const id of VOLK[k]) { $(id).value = v; $(id + 'V').textContent = Math.round(v * 100) + '%'; }
  if (k === 'mus') Snd.setMus(v); else Snd.setVol(v); if (!save) return v;
  try { localStorage.setItem('dust15', JSON.stringify({ ...JSON.parse(localStorage.getItem('dust15') || '{}'), [k]: v })); } catch (e) { /* 忽略 */ } return v;
}
function volStep(d) { const v = setVolume('vol', +$('vol').value + d * 0.05); HUD.hint('音量 ' + Math.round(v * 100) + '%', 1.2); }
// 單機暫停時聲音是停住的:拉動時先放出來聽,停手一下再停回去
function volPreview() { if (!game.paused || NET.active) return; Snd.resume(); clearTimeout(volT); volT = setTimeout(() => { if (game.paused && inGame() && !NET.active) Snd.suspend(); }, 1500); }
for (const k in VOLK) for (const id of VOLK[k]) $(id).oninput = e => { setVolume(k, e.target.value); volPreview(); };
try {
  const s = JSON.parse(localStorage.getItem('dust15') || '{}');
  for(const k of ['quality','hud']){
    const b=Array.from(document.querySelectorAll('.opt[data-k="'+k+'"] button')).find(o=>o.dataset.v===s[k]);
    if(b)b.click();
  }
  if (s.sens) { $('sens').value = s.sens; $('sensV').textContent = s.sens; }
  setVolume('vol', s.vol != null ? s.vol : 0.7, false); setVolume('mus', s.mus != null ? s.mus : 1, false);
} catch (e) { /* 忽略 */ }
function showHUD(on) { for (const id of ['radar', 'scoreTop', 'hpBox', 'timerBox', 'moneyBox', 'ammoBox', 'vignette']) $(id).classList.toggle('hide', !on); }
$('startBtn').onclick = () => {
  if (NET.client || game.state==='boot') return;
  if(NET.host && optVal('mode')==='zm' && NET.members.length>ZM_MAXP-1)return;
  if (NET.host && optVal('map') === 'bsp') document.querySelector('.opt[data-k="map"] button[data-v="dust"]').click();
  game.team = optVal('team'); game.diff = optVal('diff'); game.size = +optVal('size'); game.wins = +optVal('wins'); game.quality = optVal('quality'); game.skin = +optVal('skin'); game.mode = optVal('mode'); game.zmCh = optVal('zmch') || '1'; if (typeof ZMC !== 'undefined') { ZMC.carry = null; ZMC.room = null; } game.map = optVal('map'); game.brN = +optVal('brn'); game.warN = +optVal('warn') || 12; game.warMode = optVal('warmode') || 'conq'; game.brTeam = +optVal('brteam') || 1;
  if (game.map === 'bsp' && game.mode === 'cs') HUD.hint('原版 de_dust2 沒有人質,人質模式使用內建地圖', 4);
  game.sens = +$('sens').value; Snd.resume(); Snd.setVol(+$('vol').value);
  try { localStorage.setItem('dust15', JSON.stringify({ ...JSON.parse(localStorage.getItem('dust15') || '{}'), sens: game.sens, vol: +$('vol').value, quality:game.quality,hud:optVal('hud') })); } catch (e) { /* 忽略 */ }
  prepareView();
  if(game.map==='bsp'&&!CUR_MAP)loadBuiltinMap('dust');
  $('menu').classList.add('hide');
  camera.fov = 74; camera.updateProjectionMatrix();
  if (game.mode === 'zm') { game.team = 'CT'; if (!ZM_MAPS.includes(game.map)) game.map = 'dust'; }
  startMatch(); game.paused = false; showHUD(true);
  requestLock();
};
$('resumeBtn').onclick = () => { Snd.resume(); requestLock(); };
$('quitBtn').onclick = () => { if (NET.active) NET.leave(); backToMenu(); };
function backToMenu() {
  game.state = 'menu'; game.paused = false; $('pause').classList.add('hide'); $('menu').classList.remove('hide'); showHUD(false);
  for (const id of ['crosshair', 'scope', 'progress', 'wlist']) $(id).classList.add('hide');
  $('usePrompt').textContent = ''; $('smokeFog').style.opacity = 0; $('flashWhite').style.opacity = 0;
  BuyUI.close(); RadioUI.close(); Snd.stopWind(); Snd.resume(); clearRoundObjects();
  $('over').classList.add('hide');
  for (const a of actors) scene.remove(a.model); actors = [];
  brHideWorld(); zmClear();
  if (NET.host) NET.lobbyCast();
}
$('overMenuBtn').onclick = () => { if (NET.client) NET.leave(); backToMenu(); };
$('againBtn').onclick = () => { if (NET.client) return; if (game.mode === 'zm' && !ZM.nextCh && ZMC.carry) ZMC.carry = ZMC.carry.map(c => c && (c.dead || c.stay) ? { name: c.name, dead: 1 } : c);   // 重打這一章:全隊復活
  if (game.mode === 'zm' && ZM.nextCh) { game.zmCh = ZM.nextCh; ZM.nextCh = 0; const cb = document.querySelector('.opt[data-k="zmch"] button[data-v="' + game.zmCh + '"]'); if (cb) cb.click(); } $('over').classList.add('hide'); startMatch(); game.paused = false; requestLock(); };
// ---------- 連線對戰 ----------
try { $('netName').value = localStorage.getItem('dust15name') || ''; } catch (e) { /* 忽略 */ }
$('netHost').onclick = () => NET.hostRoom();
$('netJoin').onclick = () => NET.joinRoom($('netCode').value);
$('netCode').onkeydown = e => { if (e.key === 'Enter') NET.joinRoom($('netCode').value); };
$('netLeave').onclick = () => NET.leave();
ROOMS.init();
document.querySelectorAll('.opt[data-k="map"], .opt[data-k="mode"], .opt[data-k="size"], .opt[data-k="wins"], .opt[data-k="diff"], .opt[data-k="brn"], .opt[data-k="brteam"], .opt[data-k="zmch"]').forEach(g => g.addEventListener('click', () => setTimeout(() => { if (NET.host) NET.lobbyCast(); }, 0)));
// 訓練營是 2v2 小場地:選它時每隊人數自動改成 2
{ const yb = document.querySelector('.opt[data-k="map"] button[data-v="yard"]'); if (yb) yb.addEventListener('click', () => { const b = document.querySelector('.opt[data-k="size"] button[data-v="2"]'); if (b && !b.classList.contains('on')) b.click(); }); }
// 房間視窗
$('lobCT').onclick = () => NET.pickTeam('CT');
$('lobT').onclick = () => NET.pickTeam('T');
$('lobGo').onclick = () => NET.lobbyGo();
$('lobClose').onclick = () => NET.showLobby(false);
$('lobMenu').onclick = () => NET.showLobby(false);
$('lobLeave').onclick = () => { const ing = inGame(); NET.leave(); if (ing) backToMenu(); };
$('lobCopy').onclick = () => { const s = NET.link(); (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => { $('lobCopy').textContent = '已複製!'; setTimeout(() => { $('lobCopy').textContent = '複製邀請連結'; }, 1600); }).catch(() => prompt('複製這個連結給朋友:', s)); };
$('roomBtn').onclick = () => NET.showLobby(true);
document.querySelectorAll('.opt[data-k="team"], .opt[data-k="skin"]').forEach(g => g.addEventListener('click', () => setTimeout(() => { if (NET.client) NET.send({ t: 'pref', team: optVal('team'), skin: +optVal('skin') }); else if (NET.host) NET.lobbyCast(); }, 0)));
{ const rc = new URLSearchParams(location.search).get('room'); if (rc) { $('netCode').value = rc.toUpperCase(); NET.status('已帶入房間代碼 ' + esc(rc.toUpperCase()) + ',等載入完成後按「加入房間」'); } }

function prepareView(){
  setQuality(game.quality);
  if(!SKY_U){
    POST.init();
    if(POST.ok)$('vignette').style.opacity=0;
    buildSky();
  }
  setPSScale();
}
function prepareTerrain(){
  if(!PH.loading) PH.loading=PH.load();
  return PH.loading;
}
async function boot(){
  const jobs=TEX_JOBS.slice();
  const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
  const progress=(txt,n)=>{
    $('loadMsg').textContent=txt+'　'+n+'%';
    $('menu').style.setProperty('--loaded',n+'%');
  };
  try{
    progress('載入角色與材質',5);
    const images=PHOTO.load();
    const surfaces=MAPDEFS.dust.theme.tex;
    jobs.sort(([a],[b])=>Number(!!surfaces[a])-Number(!!surfaces[b]));
    // 圖片解碼與備用材質生成同時進行。
    for(let i=0;i<jobs.length;i++){
      const [k,fn]=jobs[i];
      // 有照片可用時，避免在啟動時再算一份用不到的程序材質。
      if(surfaces[k])await images;
      const image=PHOTO.img[surfaces[k]];
      if(image){
        const map=new THREE.Texture(image);
        map.encoding=THREE.sRGBEncoding;map.needsUpdate=true;
        TEX[k]={map};
      }else{
        const r=fn();if(r)TEX[k]=r;
      }
      progress('準備場景',10+Math.floor(42*(i+1)/jobs.length));
      await pause();
    }
    await images;
    progress('準備光影',56);
    buildMaterials();initFX();
    await pause();progress('準備人物',65);
    await Promise.race([CAST.load(),new Promise(r=>setTimeout(r,30000))]);
    buildModelMaterials();buildCharacterMaterials();
    await pause();progress('準備裝備',75);
    buildGunTemplates();
    await pause();progress('準備音效',86);
    await Snd.boot();
    HUD15.init();HUD15.style(optVal('hud'));
    game.state='menu';
    $('startBtn').disabled=false;
    $('loadMsg').textContent=SAFE?'準備完成 — 上次在「'+(GUARD.last||'遊戲中')+'」時網頁當掉,已改用省記憶體模式':'準備完成';if(LITE)GUARD.mark('主選單');
    $('menu').style.setProperty('--loaded','100%');
    GOLD.init().then(()=>{goldStatus();mapStatus();HSPR.load();});
    requestAnimationFrame(frame);
  }catch(err){
    console.error(err);$('loadMsg').textContent='載入失敗，請重新整理再試';
  }
}
// ---------- 原版 CS 素材載入 ----------
function goldStatus() {
  const el = $('goldStat'); if (!el) return;
  if (!GOLD.ready) { el.textContent = '未載入 (使用內建模型與合成音效)'; return; }
  const s = GOLD.stats(); el.textContent = `已載入:第一人稱槍械 ${s.vm} 把、角色 ${s.pl} 套、音效 ${s.w} 個` + (s.map ? '、原版地圖 de_dust2' : '、未找到 de_dust2.bsp');
}
function mapStatus() {
  const ok = bspAvailable(), b = $('mapBsp'); b.style.opacity = ok ? '' : '0.55'; b.title = ok ? '' : '需先載入含 de_dust2.bsp 的原版素材';
  if (!ok && b.classList.contains('on')) { b.classList.remove('on'); document.querySelector('.opt[data-k="map"] button[data-v="dust"]').classList.add('on'); }
}
$('goldBtn').onclick = () => $('goldDir').click();
$('goldDir').onchange = async e => {
  const list = Array.from(e.target.files || []); if (!list.length) return;
  $('goldStat').textContent = '讀取中…'; $('startBtn').disabled = true;
  try {
    const n = await GOLD.importFiles(list, k => { $('goldStat').textContent = `讀取中… ${Math.round(k * 100)}%`; });
    if (!n) $('goldStat').textContent = '找不到原版素材:請選擇 Half-Life 或 cstrike 資料夾';
    else goldStatus();
    mapStatus(); HSPR.load(); HUD15._rs = undefined;
  } catch (err) { console.error(err); $('goldStat').textContent = '讀取失敗:' + err.message; }
  $('startBtn').disabled = false; e.target.value = '';
};
$('goldClr').onclick = async () => { await GOLD.clear(); goldStatus(); mapStatus(); HSPR.load(); HUD15._rs = undefined; };
$('mapBright').oninput = e => { $('mapBrightV').textContent = (+e.target.value).toFixed(2); setBSPBright(+e.target.value); };

boot();

window.__game = {
  game, bomb, loadBuiltinMap, spawnSightCheck, NET, get player() { return player; }, get actors() { return actors; }, get items() { return items; }, NAV, boxes, fireWeapon, setWorld, get BSPW() { return BSPW; }, keys, mouse, VM, Snd, renderer, GOLD,
  // 除錯用:手動推進模擬
  step(sec) { const n = Math.round(sec / 0.016); for (let i = 0; i < n; i++) { game.time += 0.016; update(0.016); } drawRadar(); render(); },
};
