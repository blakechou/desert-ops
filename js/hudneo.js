'use strict';
// ======================================================================
//  各模式共用的介面 (與屍潮求生同一套):細字血量與彈藥、上方目標列、左側隊友列、
//  雷達、擊殺訊息、武器列。「原版 CS 1.6」樣式仍可在設定裡選
// ======================================================================
const NEO = { F: '"DIN Alternate","Helvetica Neue","Segoe UI",Arial,sans-serif', C: '"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif', ink: '#f1ece6', dim: 'rgba(214,205,195,.8)', red: '#ff4834', CT: '#8fbdf2', T: '#ff8a6c' };
Object.assign(HUD15, {
  cs: false,
  style(v) { this.cs = v === 'cs'; this.setOn(v !== 'plus'); },
  neo() { return this.on && (!this.cs || isZm()); },
  unit() { return Math.max(this.cv.width / 1280, this.cv.height / 1100, .5); },
  drawNeo(dt) {
    const p = player, w = curW(p), g = this.g, W = this.cv.width, H = this.cv.height, q = 330 * this.unit();
    // 兩個下角加一層淡淡的暗底,亮的地面上也看得清楚
    if (p.alive) for (const x of [0, W]) { const G = g.createRadialGradient(x, H, 0, x, H, q); G.addColorStop(0, 'rgba(0,0,0,.6)'); G.addColorStop(.55, 'rgba(0,0,0,.26)'); G.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = G; g.fillRect(x ? W - q : 0, H - q, q, q); }
    this.neoRadar(); this.neoDeaths();
    if (p.alive) { this.drawVitals(dt); if (game.mode !== 'zm') this.neoExtras(dt, w); this.drawCrosshair(dt, w); this.neoBuckets(); } else this.lastMoney = null;
    if (game.mode === 'zm' && ZM.finEnd) this.neoTimer();
  },
  neoTimer() {
    const g = this.g, u = this.unit(), rem = Math.max(0, game.roundEnd - game.time), s = Math.ceil(rem); g.save(); g.textAlign = 'center'; g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 8 * u; g.font = `700 ${30 * u}px ${NEO.F}`; g.fillStyle = rem < 15 ? NEO.red : NEO.ink;
    g.fillText(Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), this.cv.width / 2, this.cv.height - 34 * u); g.restore();
  },
  // 護甲、金錢與身上的任務物品
  neoExtras(dt, w) {
    const g = this.g, W = this.cv.width, H = this.cv.height, u = this.unit(), p = player, t = game.time, bx = 30 * u, by = H - 34 * u, war = game.mode === 'war';
    g.save(); g.textBaseline = 'alphabetic'; g.shadowColor = 'rgba(0,0,0,.9)';
    if (p.armor > 0) {
      g.fillStyle = 'rgba(255,255,255,.17)'; g.fillRect(bx, by + 7 * u, 210 * u, 2.5 * u); g.fillStyle = '#9fb4c4'; g.fillRect(bx, by + 7 * u, 210 * u * clamp(p.armor / 100, 0, 1), 2.5 * u);
      g.shadowBlur = 6 * u; g.textAlign = 'right'; g.font = `600 ${13 * u}px ${NEO.C}`; g.fillStyle = 'rgba(176,197,212,.95)'; g.fillText((p.helmet ? '護甲・頭盔 ' : '護甲 ') + Math.ceil(p.armor), bx + 210 * u, by - 14 * u);
    }
    if (!war && game.mode !== 'br') {
      if (this.mP !== p) { this.mP = p; this.lastMoney = null; this.mDeltaT = 0; }
      if (this.lastMoney != null && p.money !== this.lastMoney) { this.mDelta = p.money - this.lastMoney; this.mDeltaT = 1.8; }
      this.lastMoney = p.money; this.mDeltaT = Math.max(0, this.mDeltaT - dt);
      const tc = TOUCH.active, y = by - (tc ? 38 : 86) * u, x = tc ? bx + 210 * u : W - 30 * u; g.shadowBlur = 6 * u; g.textAlign = 'right'; g.font = `600 ${22 * u}px ${NEO.F}`; g.fillStyle = '#d9cfa6'; g.fillText('$ ' + p.money, x, y);
      if (this.mDeltaT > 0) { g.globalAlpha = Math.min(1, this.mDeltaT); g.font = `600 ${16 * u}px ${NEO.F}`; g.fillStyle = this.mDelta > 0 ? '#a9e08a' : NEO.red; g.fillText((this.mDelta > 0 ? '+' : '−') + Math.abs(this.mDelta), x, y - 24 * u); g.globalAlpha = 1; }
    }
    const L = [];
    if (canBuyNow(p)) L.push(['購買區', '#a9e08a', 'B']);
    if (bomb.carrier === p) { const s = inSite(p); L.push([s ? '可以安裝 C4' : '攜帶 C4', s && t % .6 < .3 ? '#fff' : '#ffb06a']); }
    if (p.hasKit) L.push(['拆彈器', '#8fbdf2']);
    let y = by - 70 * u; g.textAlign = 'left'; g.font = `600 ${13 * u}px ${NEO.C}`;
    for (const [s, c, k] of L) { const tw = g.measureText(s).width + (k ? 10 * u + g.measureText(KB.label('Key' + k)).width : 0); g.shadowBlur = 0; g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(bx, y - 15 * u, tw + 20 * u, 21 * u); g.fillStyle = c; g.fillRect(bx, y - 15 * u, 2 * u, 21 * u); g.fillText(s, bx + 10 * u, y); if (k) { g.fillStyle = NEO.dim; g.fillText(KB.label('Key' + k), bx + tw + 1 * u, y); } y -= 26 * u; }
    g.restore();
  },
  neoRadar() {
    const g = this.g, u = this.unit(), R = Math.max(56, 82 * u), cx = R + 14, cy = R + 14, p = player, v = p.alive ? p : (specTarget || p), yaw = v.yaw, zm = game.mode === 'zm', rng = islandMode() ? 60 : 40, k = R / rng;
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.save(); g.clip(); g.fillStyle = 'rgba(8,9,10,.58)'; g.fillRect(cx - R, cy - R, R * 2, R * 2);
    if (typeof radarImg !== 'undefined' && radarImg && !zm) { g.save(); g.translate(cx, cy); g.rotate(yaw); g.scale(k, k); g.translate(-v.pos.x, -v.pos.z); g.globalAlpha = .34; g.filter = 'grayscale(.8)'; g.drawImage(radarImg, MAP.minX - 2, MAP.minZ - 2, MAP.maxX - MAP.minX + 4, MAP.maxZ - MAP.minZ + 4); g.restore(); }
    // 任務點、油桶、毒圈、撤離區 (世界座標)
    if (zm || game.mode === 'br' || game.mode === 'cs') { g.save(); g.translate(cx, cy); g.rotate(yaw); g.scale(k, k); g.translate(-v.pos.x, -v.pos.z); if (zm) zmRadar(g); else if (game.mode === 'br') brRadar(g); else { g.strokeStyle = 'rgba(169,224,138,.8)'; g.lineWidth = 1; g.beginPath(); g.arc(RESCUE.x, RESCUE.z, RESCUE.r, 0, TAU); g.stroke(); } g.restore(); }
    g.fillStyle = 'rgba(241,236,230,.07)'; const fa = .64; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, -Math.PI / 2 - fa, -Math.PI / 2 + fa); g.fill();
    g.strokeStyle = 'rgba(241,236,230,.10)'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R / 2, 0, TAU); g.stroke(); g.restore();
    g.strokeStyle = 'rgba(241,236,230,.26)'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
    { const a = -Math.PI / 2 + yaw; g.fillStyle = 'rgba(224,112,95,.95)'; g.font = `700 ${Math.max(9, 11 * u)}px ${NEO.F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', cx + Math.cos(a) * (R - 9 * u), cy + Math.sin(a) * (R - 9 * u)); }
    const c = Math.cos(yaw), s = Math.sin(yaw), put = (x, z, y, col, big, lab) => {
      const dx = x - v.pos.x, dz = z - v.pos.z; let rx = (dx * c - dz * s) * k, ry = (dx * s + dz * c) * k; const L = Math.hypot(rx, ry), m = R - 7 * u, far = L > m; if (far) { rx *= m / L; ry *= m / L; }
      const px = cx + rx, py = cy + ry, r = (big ? 6.5 : 2.7) * Math.max(.8, u); g.globalAlpha = far && !big ? .45 : 1; g.fillStyle = col;
      if (big) { g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill(); g.fillStyle = '#101214'; g.font = `700 ${r * 1.5}px ${NEO.F}`; g.fillText(lab, px, py + r * .08); }
      else if (Math.abs(y - v.pos.y) > 1.8) { const q = y > v.pos.y ? -1 : 1; g.beginPath(); g.moveTo(px - r, py - q * r * .6); g.lineTo(px + r, py - q * r * .6); g.lineTo(px, py + q * r); g.fill(); }
      else { g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
    };
    if (isWar()) for (const f of WAR.flags) if (warOpenFlag(f)) put(f.x, f.z, v.pos.y, f.own === 'CT' ? NEO.CT : f.own === 'T' ? NEO.T : '#dcd6cd', 1, f.id);
    for (const a of actors) {
      if (!a.alive || a === v) continue;
      if (a.isHostage) { if (game.mode === 'cs' && !a.rescued) put(a.pos.x, a.pos.z, a.pos.y, '#ffd27a'); continue; }
      if (game.mode === 'br' ? a.squad !== p.squad : a.team !== p.team) continue;
      put(a.pos.x, a.pos.z, a.pos.y, a.downed ? NEO.red : bomb.carrier === a ? '#ffb06a' : (isWar() || game.mode === 'br') && a.squad === p.squad ? '#a9e08a' : '#f1ece6');
    }
    if (p.team === 'T' && (bomb.state === 'planted' || bomb.state === 'dropped')) { const b = bomb.state === 'planted' ? bomb.pos : bomb.item && bomb.item.pos; if (b && (bomb.state !== 'planted' || game.time % .6 < .35)) put(b.x, b.z, b.y, NEO.red, 1, 'C'); }
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx, cy - 6 * u); g.lineTo(cx + 4.2 * u, cy + 4.5 * u); g.lineTo(cx, cy + 2.2 * u); g.lineTo(cx - 4.2 * u, cy + 4.5 * u); g.fill();
    g.restore(); this.rBottom = cy + R; this.rRight = cx + R;
  },
  neoDeaths() {
    const g = this.g, u = Math.max(.62, this.unit()) * (1 + .18 * NAMEK.v), now = performance.now(), W = this.cv.width; this.deaths = this.deaths.filter(d => now - d.t < 6000); let y = (TOUCH.active ? 70 : 22) * u;
    const X = { he: '手榴彈', bomb: 'C4', fall: '墜落', gas: '毒圈', bleed: '流血', car: '撞擊', veh: '車輛爆炸', tank: '坦克砲', air: '空襲', rpg: '火箭筒' }, col = a => a.team === 'CT' ? NEO.CT : a.team === 'T' ? NEO.T : '#e6e0d8';
    g.save(); g.textBaseline = 'middle'; g.textAlign = 'left';
    for (const d of this.deaths) {
      const age = (now - d.t) / 1000, a = Math.min(1, (6 - age) * 1.6), me = d.k === player || d.v === player, parts = [], f1 = `600 ${14 * u}px ${NEO.C}`, f2 = `500 ${12 * u}px ${NEO.C}`;
      if (d.k && d.k !== d.v) parts.push([d.k.name, f1, col(d.k)]); parts.push([X[d.wid] || (WEAPONS[d.wid] ? WEAPONS[d.wid].name : '擊殺'), f2, NEO.dim]); if (d.hs) parts.push(['爆頭', f2, NEO.red]); parts.push([d.v.name, f1, col(d.v)]);
      let w = 0; for (const q of parts) { g.font = q[1]; q[3] = g.measureText(q[0]).width; w += q[3] + 9 * u; }
      const x0 = W - 16 * u - w - 6 * u + 26 * u * Math.max(0, 1 - age * 6), h = 24 * u, G = g.createLinearGradient(x0 - 30 * u, 0, W, 0); G.addColorStop(0, 'rgba(0,0,0,0)'); G.addColorStop(.3, me ? 'rgba(74,14,8,.72)' : 'rgba(0,0,0,.55)'); G.addColorStop(1, me ? 'rgba(74,14,8,.72)' : 'rgba(0,0,0,.55)');
      g.globalAlpha = a; g.fillStyle = G; g.fillRect(x0 - 30 * u, y, W - x0 + 30 * u - 12 * u, h); g.fillStyle = me ? NEO.red : 'rgba(255,255,255,.3)'; g.fillRect(W - 14 * u, y, 2 * u, h);
      let x = x0; for (const q of parts) { g.font = q[1]; g.fillStyle = q[2]; g.fillText(q[0], x, y + h / 2 + .5 * u); x += q[3] + 9 * u; } y += h + 4 * u;
    }
    g.restore();
  },
  // 切換武器時,右下角彈藥上方依序列出身上的武器
  neoBuckets() {
    const p = player, left = HUD.wlT - game.time; if (left < 0) return;
    const g = this.g, u = this.unit(), W = this.cv.width, x = W - 30 * u, rows = [];
    for (let s = 0; s < 5; s++) { const n = s === 3 ? NADES.filter(k => p.nades[k]).map(k => [WEAPONS[k].name + (p.nades[k] > 1 ? ' ×' + p.nades[k] : ''), p.slot === 3 && p.nadeSel === k]) : p.weapons[s] ? [[p.weapons[s].def.name, p.slot === s]] : []; for (const [name, on] of n) rows.push([s + 1, name, on]); }
    let y = this.cv.height - (game.mode === 'de' || game.mode === 'cs' ? 176 : 140) * u - (rows.length - 1) * 27 * u; if (TOUCH.active) y = this.cv.height * .2;
    g.save(); g.globalAlpha = Math.min(1, left * 3); g.textBaseline = 'middle'; g.textAlign = 'right';
    for (const [n, name, on] of rows) { const G = g.createLinearGradient(x - 200 * u, 0, x, 0); G.addColorStop(0, 'rgba(0,0,0,0)'); G.addColorStop(1, on ? 'rgba(125,28,18,.85)' : 'rgba(0,0,0,.55)'); g.fillStyle = G; g.fillRect(x - 200 * u, y - 12 * u, 200 * u, 24 * u); g.fillStyle = on ? NEO.red : 'rgba(255,255,255,.3)'; g.fillRect(x, y - 12 * u, 2 * u, 24 * u); g.font = `${on ? 700 : 500} ${14 * u}px ${NEO.C}`; g.fillStyle = on ? '#fff' : NEO.dim; g.fillText(name, x - 28 * u, y); g.font = `600 ${13 * u}px ${NEO.F}`; g.fillStyle = on ? '#fff' : 'rgba(214,205,195,.55)'; g.fillText(n, x - 9 * u, y); y += 27 * u; }
    g.restore();
  }
});
// 上方目標列 (拆彈、人質) 與左側隊友列 (吃雞、戰爭的小隊;拆彈、人質的隊伍)
function gmHUD() {
  const live = inGame() && !!player, neo = live && HUD15.neo(), H = document.documentElement; const cl = live && (neo || isZm()); if (gmHUD.on !== cl) { gmHUD.on = cl; H.classList.toggle('neoplay', cl); }
  const bar = zmEl('gmBar', ''), team = zmEl('gmTeam', ''), M = game.mode, p = player;
  const showBar = neo && (M === 'de' || M === 'cs'); bar.classList.toggle('hide', !showBar);
  if (showBar) {
    const t = game.time, planted = bomb.state === 'planted', rem = Math.ceil(game.state === 'freeze' ? ROUND_TIME : game.state === 'live' ? Math.max(0, game.roundEnd - t) : 0), al = k => actors.filter(a => a.team === k && a.alive && !a.isHostage).length;
    let goal; if (M === 'cs') { const hs = actors.filter(a => a.isHostage), in_ = hs.filter(h => h.rescued).length, wait = hs.filter(h => h.alive && !h.rescued).length, dead = hs.length - in_ - wait; goal = (p.team === 'CT' ? '救出人質並帶回撤離區' : '看守人質,阻止救援') + `<span class="dist">已救出 ${in_}　待救 ${wait}${dead ? '　死亡 ' + dead : ''}</span>`; }
    else goal = planted ? `<b class="hot">${p.team === 'CT' ? 'C4 已安裝 — 快去拆除!' : 'C4 已安裝 — 守住炸彈!'}</b>` : p.team === 'CT' ? '守住 A、B 兩個包點' : bomb.carrier === p ? '把 C4 裝在 A 或 B 包點' : bomb.state === 'dropped' ? '<b class="hot">C4 掉在地上,快去撿回來</b>' : '掩護隊友安裝 C4';
    const side = k => `<span class="sd ${k}"><i>${k === 'CT' ? '反恐小組' : '恐怖分子'}</i><b>${game.score[k]}</b></span>`, dots = k => `<span class="pips ${k}">${Array.from({ length: actors.filter(a => a.team === k && !a.isHostage).length }, (_, i) => `<i class="${i < al(k) ? 'on' : ''}"></i>`).join('')}</span>`;
    const h = `<span class="tag">第 ${game.round} 回合　先得 ${game.wins} 勝</span><div class="sc">${dots('CT')}${side('CT')}<span class="clk${rem < 15 && game.state === 'live' || planted ? ' hot' : ''}">${planted ? 'C4' : Math.floor(rem / 60) + ':' + String(rem % 60).padStart(2, '0')}</span>${side('T')}${dots('T')}</div><span class="goal">${goal}</span>`;
    if (bar._h !== h) bar.innerHTML = bar._h = h;
  }
  const S = live && p.squad, L = !neo || M === 'zm' || p.drop ? [] : M === 'br' ? (game.brTeam || 1) > 1 ? actors.filter(a => a.squad === S) : [] : M === 'war' ? actors.filter(a => a.team === p.team && a.squad === S && !a.isHostage).slice(0, 5) : actors.filter(a => a.team === p.team && !a.isHostage);
  L.sort((a, b) => (b === p) - (a === p)); const show = L.length > 1 && $('buyMenu').classList.contains('hide') && $('radioMenu').classList.contains('hide') && (!BR.mapOpen || !islandMode()); team.classList.toggle('hide', !show); if (!show) return;
  const tc = TOUCH.active; team.style.top = tc ? '8px' : Math.round(HUD15.rBottom + 12) + 'px'; team.style.left = tc ? Math.round(HUD15.rRight + 8) + 'px' : '';   // 觸控:放在雷達右邊,不擋左側開火鍵
  const h = L.map(a => {
    const hp = a.alive ? Math.max(0, Math.round(a.hp)) : 0, st = !a.alive ? '陣亡' : a.downed ? '倒地' : hp, col = !a.alive ? '#666' : a.downed ? NEO.red : M === 'br' ? brMateCol(a) : hp <= 30 ? '#ff8a5a' : '#e9e2d8', note = M === 'war' ? warC(a.warCls).name : bomb.carrier === a && p.team === 'T' ? 'C4' : '';
    return `<div class="m${a === p ? ' me' : ''}${a.alive && (a.downed || hp <= 30) ? ' bad' : ''}${a.alive ? '' : ' dead'}"><div class="r"><span>${esc(a.name)}${note ? ` <small>${note}</small>` : ''}</span><span class="v">${st}</span></div><div class="h"><i style="width:${a.downed ? 100 : Math.min(100, hp)}%;background:${col}"></i></div></div>`;
  }).join('');
  if (team._h !== h) team.innerHTML = team._h = h;
}
