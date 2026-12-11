'use strict';
// ======================================================================
//  戰爭模式 (佔領):荒野島嶼上兩軍對戰,5 個據點
//  · 每隊有兵力分數,陣亡扣 1;佔領據點比對方多,對方兵力會持續流失 → 先歸零的一方輸
//  · 陣亡 6 秒後在己方基地或最前線的己方據點重生,有固定裝備
//  · 兩邊基地和各據點有吉普車,車被炸毀一段時間後會在原地重新出現
// ======================================================================
const WAR_FLAGS = [['A', '軍事基地', -97, -97], ['B', '港口', 95, -92], ['C', '中央鎮', 0, 0], ['D', '農莊', -98, 94], ['E', '小村', 103, 100]];
const WAR_BASE = { CT: [-140, -160], T: [157, 166] };
const WAR_TK = 200, WAR_RESP = 6, WAR_CAP_R = 12, WAR_TIME = 20 * 60;
const WAR = { flags: [], tk: { CT: WAR_TK, T: WAR_TK }, bleedT: 0, capT: 0, vehT: 0, meshes: [], endT: 0, winner: null, deadAt: 0, base: {} };
const isWar = () => game.mode === 'war';
const islandMode = () => game.mode === 'br' || game.mode === 'war';
const teamName = t => t === 'CT' ? '反恐小組' : '恐怖分子';
const teamCol = t => t === 'CT' ? '#6fb0ff' : t === 'T' ? '#ff7a5a' : '#e8e8e8';

// ---------------------------------------------------------------------
//  組隊:每隊 N 人,真人留在自己選的陣營,四人一個小隊 (一起上車)
// ---------------------------------------------------------------------
function warSetupActors() {
  const names = shuffle(BOT_NAMES.slice()), n = clamp(game.warN || 12, 4, 16);
  const pskin = game.skin >= 0 ? game.skin : Math.floor(Math.random() * 4);
  for (const team of ['CT', 'T']) {
    const hum = [];
    if (game.team === team) hum.push({ me: 1 });
    if (NET.host) for (const m of NET.members) if (m.ok && m.team === team) hum.push({ m });
    for (let i = 0; i < Math.max(n, hum.length); i++) {
      const h = hum[i]; let a;
      if (h && h.me) a = player = makeActor(NET.active ? NET.name : '你', team, false, pskin);
      else { a = makeActor(names.pop() || 'Bot' + team + i, team, true, Math.floor(Math.random() * 4)); if (h) a.reservedFor = h.m; }
      a.squad = (team === 'CT' ? 0 : 100) + Math.floor(i / 4); a.warIdx = i;
      actors.push(a);
    }
  }
  for (const a of actors) { a.skill = DIFF[game.diff]; a.alive = false; }
  return pskin;
}

// ---------------------------------------------------------------------
//  據點與基地的實際位置 (挑附近車子開得到的空地)
// ---------------------------------------------------------------------
function warOpen(x, z) {
  vehGrid();
  const c = vgNearestOk(...vgCell(x, z));
  return c ? [VG.x0 + (c[0] + 0.5) * VG.cell, VG.z0 + (c[1] + 0.5) * VG.cell] : [x, z];
}
function warBuildFlags() {
  warHideMeshes();
  WAR.flags = WAR_FLAGS.map(([id, name, x, z], i) => {
    const [fx, fz] = warOpen(x, z);
    return { i, id, name, x: fx, z: fz, y: terrainH(fx, fz), own: null, prog: 0, cap: null, mesh: null };
  });
  for (const t of ['CT', 'T']) WAR.base[t] = warOpen(...WAR_BASE[t]);
  const poleG = new THREE.CylinderGeometry(0.07, 0.09, 8, 8).translate(0, 4, 0);
  const clothG = new THREE.PlaneGeometry(1.8, 1.1).translate(0.9, 0, 0);
  const ringG = new THREE.RingGeometry(WAR_CAP_R - 0.35, WAR_CAP_R, 64).rotateX(-Math.PI / 2);
  const poleM = std({ color: 0xb8bcc0, roughness: 0.4, metalness: 0.7 });
  for (const f of WAR.flags) {
    const g = new THREE.Group(); g.position.set(f.x, f.y, f.z);
    const pole = new THREE.Mesh(poleG, poleM); pole.castShadow = true; g.add(pole);
    const cm = new THREE.MeshStandardMaterial({ color: 0xeeeeee, side: THREE.DoubleSide, roughness: 0.8, emissive: 0x111111 });
    const cloth = new THREE.Mesh(clothG, cm); cloth.position.y = 7.3; g.add(cloth);
    const rm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
    const ring = new THREE.Mesh(ringG, rm); ring.position.y = 0.25; g.add(ring);
    // 地形起伏:圈子用短柱分段顯示會更準,這裡簡單地讓圈跟著中心高度
    f.mesh = { g, cloth, cm, rm }; scene.add(g); WAR.meshes.push(g);
  }
  // 基地旗
  for (const t of ['CT', 'T']) {
    const [x, z] = WAR.base[t], g = new THREE.Group(); g.position.set(x, terrainH(x, z), z);
    g.add(new THREE.Mesh(poleG, poleM));
    const c = new THREE.Mesh(clothG, new THREE.MeshStandardMaterial({ color: t === 'CT' ? 0x3a7bff : 0xff4a2a, side: THREE.DoubleSide, emissive: t === 'CT' ? 0x0a1a40 : 0x401008 }));
    c.position.y = 7.3; g.add(c); scene.add(g); WAR.meshes.push(g);
  }
}
function warHideMeshes() {
  for (const g of WAR.meshes) { scene.remove(g); g.traverse(o => { if (o.material && o.material.dispose) o.material.dispose(); }); }
  WAR.meshes = [];
}
function warHide() {
  const tip = document.querySelector('.brMapTip'); if (tip && tip._w) { tip._w = 0; tip.textContent = tip._br; }
  warHideMeshes(); WAR.flags = []; WAR.winner = null;
  const w = $('warBar'); if (w) w.classList.add('hide');
}

// ---------------------------------------------------------------------
//  裝備:每個人一套固定兵種 (步槍 / 衝鋒槍 / 狙擊 / 散彈 / 機槍)
// ---------------------------------------------------------------------
const WAR_KITS = { CT: ['m4a1', 'm4a1', 'm4a1', 'mp5', 'scout', 'm4a1', 'm3', 'm249', 'aug', 'm4a1', 'awp', 'p90', 'm4a1', 'mp5', 'scout', 'm4a1'], T: ['ak47', 'ak47', 'ak47', 'mac10', 'scout', 'ak47', 'm3', 'm249', 'sg552', 'ak47', 'awp', 'p90', 'ak47', 'ump45', 'scout', 'ak47'] };
function warLoadout(a) {
  a.weapons = [null, null, null, null, null];
  giveWeapon(a, 'knife');
  const kit = a === player || !a.isBot ? (a.team === 'CT' ? 'm4a1' : 'ak47') : WAR_KITS[a.team][(a.warIdx | 0) % 16];
  const w = giveWeapon(a, kit); w.res = Math.max(w.res, (w.def.mag || 30) * 4);
  giveWeapon(a, a.team === 'CT' ? 'usp' : 'glock');
  a.nades = { he: 1, flash: 0, smoke: 0 }; syncNades(a);
  a.armor = 100; a.helmet = true; a.hasKit = false; a.money = 0;
  a.slot = 0; a.lastSlot = 1;
}
// 重生點:基地,或離前線最近、附近沒有敵人的己方據點
function warSpawnPt(team) {
  const own = WAR.flags.filter(f => f.own === team && !actors.some(e => e.alive && e.team !== team && Math.hypot(e.pos.x - f.x, e.pos.z - f.z) < 30));
  const front = WAR.flags.filter(f => f.own !== team);
  let pt = WAR.base[team];
  if (own.length && Math.random() < 0.7) {
    let best = null, bd = 1e9;
    for (const f of own) { const d = front.length ? Math.min(...front.map(g => Math.hypot(g.x - f.x, g.z - f.z))) : 0; if (d < bd) { bd = d; best = f; } }
    if (best) pt = [best.x, best.z];
  }
  for (let k = 0; k < 30; k++) {
    const a = Math.random() * TAU, r = rand(2, 9), x = pt[0] + Math.cos(a) * r, z = pt[1] + Math.sin(a) * r, y = groundAt(x, z, terrainH(x, z) + 3);
    if (boxFree(x, z, PR, y + 0.05, y + STAND_H)) return [x, y, z];
  }
  return [pt[0], terrainH(pt[0], pt[1]), pt[1]];
}
function warSpawn(a) {
  const [x, y, z] = warSpawnPt(a.team);
  warLoadout(a);
  const tgt = WAR.flags.find(f => f.own !== a.team) || WAR.flags[2];
  a.pos.set(x, y, z); a.vel.set(0, 0, 0); a.tp = (a.tp | 0) + 1; a.inp = null; a.yaw = tgt ? yawTo(tgt.x - x, tgt.z - z) : 0; a.pitch = 0; a.punchP = a.punchY = 0;
  a.hp = 100; a.alive = true; a.crouch = false; a.height = STAND_H; a.eyeH = STAND_EYE; a.onGround = true; a.drop = null; a.downed = false;
  a.reloading = false; a.zoom = 0; a.nextFire = 0; a.switchEnd = 0; a.silEnd = 0; a.accum = 0; a.deathT = 0; a.sched = []; a.burstQueue = 0;
  a.blindUntil = 0; a.planting = null; a.target = null; a.targetVis = false; a.path = null; a.goals = []; a.holdUntil = 0; a.curGoal = null; a.pickGoal = null; a.order = null;
  a.warRespT = 0; a.spawnProt = game.time + 2;
  a.model.visible = a !== player; a.model.position.copy(a.pos); a.model.rotation.set(0, a.yaw, 0);
  if (a === player) {
    resetSpectator(); $('deadInfo').classList.add('hide'); WAR.deadAt = 0;
    switchSlot(player, 0, true); VM.setSil(false);
  }
}

// ---------------------------------------------------------------------
//  開局
// ---------------------------------------------------------------------
function warStart() {
  game.round = 1;
  clearRoundObjects(); if (decals.length > 140) clearDecals();
  warBuildFlags();
  WAR.tk = { CT: WAR_TK, T: WAR_TK }; WAR.bleedT = 3; WAR.capT = 0; WAR.vehT = 0; WAR.winner = null; WAR.endT = game.time + WAR_TIME;
  // 一開始兩邊各自擁有離基地最近的據點
  WAR.flags[0].own = 'CT'; WAR.flags[0].prog = 1; WAR.flags[4].own = 'T'; WAR.flags[4].prog = -1;
  for (const a of actors) { a.kills = 0; a.deaths = 0; a.alive = false; warSpawn(a); }
  warSpawnVehicles(); barrelSpawnAll();
  if (NET.host) NET.ev({ t: 'rd', rd: 1, ts: 'A', c: -1, sp: actors.map(a => [r2n(a.pos.x), r2n(a.pos.y), r2n(a.pos.z), r2n(a.yaw), 1, a.tp | 0]), wr: warNetStart() });
  game.state = 'live'; game.freezeEnd = game.time; game.buyEnd = game.time; game.roundEnd = WAR.endT;
  resetSpectator();
  HUD.center('戰爭模式', `佔領據點 A–E,讓敵軍兵力 (${WAR_TK}) 歸零!陣亡 ${WAR_RESP} 秒後重生 · F 上車 · M 地圖`, 6, '#ffcf6a');
  $('deadInfo').classList.add('hide');
}
function warSpawnVehicles() {
  vehClear();
  // 往外找一個空地:車身不撞東西、離別台車 6 m 以上、前方 10 m 開得出去
  const put = (x, z, yaw, kind = 'jeep') => {
    let best = null; const K = VK[kind], gap = kind === 'tank' ? 9 : 6;
    for (let r = 0; r <= 30 && !best; r += 2) for (let k = 0; k < Math.max(1, r * 2); k++) {
      const a = k / Math.max(1, r * 2) * TAU, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, gy = terrainH(px, pz);
      const fake = { pos: new V3(px, gy, pz), K };
      if (vehBlocked(fake, px, pz, yaw, gy) || VEH.list.some(o => Math.hypot(o.pos.x - px, o.pos.z - pz) < (o.K.tank ? 9 : gap))) continue;
      // 前方 10 m 每 0.5 m 檢查一次 (薄牆也抓得到),轉一圈也不能卡到
      const clear = y => { if (vehFeel(fake, y, 10) < 9.9) return false; for (let d = 0.5; d <= 10; d += 0.5) if (vehBlocked(fake, px - Math.sin(y) * d, pz - Math.cos(y) * d, y, gy)) return false; return true; };
      let yy = [yaw, yaw + 1.2, yaw - 1.2, yaw + Math.PI].find(clear); if (yy == null) continue;
      if (kind === 'tank' && [0.8, 1.6, 2.4, -0.8, -1.6].some(o => vehBlocked(fake, px, pz, yy + o, gy))) continue;
      best = [px, pz, yy]; break;
    }
    if (!best) return null;
    const v = vehSpawn(best[0], best[1], best[2], undefined, kind); v.home = [...best, kind]; return v;
  };
  for (const t of ['CT', 'T']) {
    const [bx, bz] = WAR.base[t], yaw = t === 'CT' ? yawTo(1, 1) : yawTo(-1, -1);
    for (let i = 0; i < 2; i++) put(bx + (i - 0.5) * 10 * Math.cos(yaw) - 8 * Math.sin(yaw), bz - (i - 0.5) * 10 * Math.sin(yaw) - 8 * Math.cos(yaw), yaw, 'tank');   // 兩台坦克在前排
    for (let i = 0; i < 3; i++) put(bx + (i - 1) * 5.5 * Math.cos(yaw), bz - (i - 1) * 5.5 * Math.sin(yaw), yaw);
  }
  for (const f of WAR.flags) put(f.x + 10, f.z + 6, rand(0, TAU));
}
function vehRemove(v) {
  scene.remove(v.mesh); const ms = new Set(); v.mesh.traverse(o => { if (o.material) ms.add(o.material); }); ms.forEach(m => m.dispose());
  const i = VEH.list.indexOf(v); if (i >= 0) VEH.list.splice(i, 1);
  for (const a of actors) if (a.veh === v) { a.veh = null; a.seat = -1; }
}

// ---------------------------------------------------------------------
//  每格:佔領、兵力流失、重生、車輛重生、結束
// ---------------------------------------------------------------------
function warTick(dt) {
  if (!WAR.flags.length) return;
  warVisuals(dt);
  if (NET.client || game.state !== 'live') return;
  const t = game.time;
  // 佔領
  WAR.capT -= dt;
  if (WAR.capT <= 0) {
    const st = 0.2; WAR.capT = st;
    for (const f of WAR.flags) {
      let c = 0, r = 0;
      for (const a of actors) if (a.alive && !a.downed && Math.hypot(a.pos.x - f.x, a.pos.z - f.z) < WAR_CAP_R && Math.abs(a.pos.y - f.y) < 8) { if (a.team === 'CT') c++; else r++; }
      f.cap = c && r ? 'both' : c ? 'CT' : r ? 'T' : null;
      const rate = n => st * 0.09 * Math.min(2.2, 1 + (n - 1) * 0.3);
      const before = f.own;
      if (c && !r) f.prog = Math.min(1, f.prog + rate(c));
      else if (r && !c) f.prog = Math.max(-1, f.prog - rate(r));
      else if (!c && !r && f.own) f.prog = f.own === 'CT' ? Math.min(1, f.prog + st * 0.05) : Math.max(-1, f.prog - st * 0.05);
      if (f.own === 'CT' && f.prog <= 0) f.own = null;
      if (f.own === 'T' && f.prog >= 0) f.own = null;
      if (!f.own && f.prog >= 1) f.own = 'CT';
      if (!f.own && f.prog <= -1) f.own = 'T';
      if (before !== f.own) {
        const msg = f.own ? `${teamName(f.own)} 佔領了 ${f.id} ${f.name}` : `${f.id} ${f.name} 已被中立化`;
        HUD.hint(msg, 3); NET.ev({ t: 'hi', s: msg, d: 3 });
        if (f.own) Snd.play(f.own === player.team ? 'pickup' : 'deny', { vol: 0.8 });
      }
    }
  }
  // 兵力流失:據點比較少的一方每 3 秒扣分
  WAR.bleedT -= dt;
  if (WAR.bleedT <= 0) {
    WAR.bleedT = 3;
    const n = { CT: 0, T: 0 }; for (const f of WAR.flags) if (f.own) n[f.own]++;
    if (n.CT > n.T) WAR.tk.T -= (n.CT - n.T) + (n.CT === WAR.flags.length ? 2 : 0);
    else if (n.T > n.CT) WAR.tk.CT -= (n.T - n.CT) + (n.T === WAR.flags.length ? 2 : 0);
  }
  // 重生
  for (const a of actors) if (!a.alive && !a.isHostage && a.warRespT && t >= a.warRespT) {
    if (a.isRemote && !a.netm) continue;
    warSpawn(a);
  }
  // 被炸毀的車 25 秒後在原處重新出現
  WAR.vehT -= dt;
  if (WAR.vehT <= 0) {
    WAR.vehT = 2;
    for (const v of VEH.list.slice()) {
      if (v.dead) { v.deadT = v.deadT || t; if (t - v.deadT > (v.K.tank ? 60 : 25) && v.home) { const h = v.home; vehRemove(v); const nv = vehSpawn(h[0], h[1], h[2], undefined, h[3]); nv.home = h; } }
    }
  }
  // 掉在地上的武器太多就清掉舊的
  if (items.length > 60) for (const it of items.slice(0, items.length - 60)) removeItem(it);
  // 結束
  if (WAR.tk.CT <= 0 || WAR.tk.T <= 0 || t >= WAR.endT) {
    WAR.tk.CT = Math.max(0, WAR.tk.CT); WAR.tk.T = Math.max(0, WAR.tk.T);
    const w = WAR.tk.CT === WAR.tk.T ? null : WAR.tk.CT > WAR.tk.T ? 'CT' : 'T';
    warFinish(w);
  }
}
function warOnKill(v, k) {
  if (v.veh) vehExit(v);
  if (!v.isHostage && WAR.tk[v.team] != null) WAR.tk[v.team] = Math.max(0, WAR.tk[v.team] - 1);
  v.warRespT = game.time + WAR_RESP;
  if (v === player) WAR.deadAt = game.time;
}
function warFinish(w) {
  if (game.state !== 'live') return;
  WAR.winner = w; game.state = 'end'; game.endAt = game.time + 5;
  const s = w ? teamName(w) + ' 獲勝!' : '平手';
  HUD.center(s, `兵力 反恐小組 ${WAR.tk.CT} : ${WAR.tk.T} 恐怖分子`, 5, w ? (w === 'CT' ? '#8fc3ff' : '#ff9a72') : '#fff');
  NET.ev({ t: 'wend', w: w || '', tk: [WAR.tk.CT, WAR.tk.T] });
  announce(w === 'CT' ? 'Counter-Terrorists win!' : w === 'T' ? 'Terrorists win!' : 'Round draw!');
}
function warGameOver() {
  game.state = 'over';
  NET.ev({ t: 'wgo', w: WAR.winner || '', tk: [WAR.tk.CT, WAR.tk.T] });
  warShowOver(WAR.winner);
}
function warShowOver(w) {
  game.state = 'over';
  const win = w === player.team;
  $('overTitle').textContent = !w ? '雙方平手' : win ? '你的軍隊贏得戰爭!' : '你的軍隊戰敗了';
  $('overTitle').style.color = !w ? '#fff' : win ? '#7fe07f' : '#ff7a6a';
  const top = actors.filter(a => !a.isHostage).sort((a, b) => b.kills - a.kills).slice(0, 5);
  $('overSub').innerHTML = `兵力 <span class="cCT">反恐小組 ${WAR.tk.CT}</span> : <span class="cT">${WAR.tk.T} 恐怖分子</span><br>你的戰績:擊殺 ${player.kills} / 死亡 ${player.deaths}<br><span style="font-size:14px;color:#bbb">${top.map(a => `${esc(a.name)} ${a.kills} 殺`).join(' · ')}</span>`;
  $('againBtn').disabled = NET.client; $('againBtn').textContent = NET.client ? '等待主機開始下一局…' : NET.host ? '再來一局 (所有人)' : '再來一局';
  $('over').classList.remove('hide');
  if (document.pointerLockElement) document.exitPointerLock();
}

// ---------------------------------------------------------------------
//  畫面:旗子、HUD、地圖、雷達
// ---------------------------------------------------------------------
function warVisuals(dt) {
  for (const f of WAR.flags) {
    if (!f.mesh) continue;
    const m = f.mesh, col = f.own ? (f.own === 'CT' ? 0x3a7bff : 0xff4a2a) : 0xeeeeee;
    m.cm.color.setHex(col); m.cm.emissive.setHex(f.own === 'CT' ? 0x0a1a40 : f.own === 'T' ? 0x401008 : 0x222222);
    m.cloth.position.y = 1 + 6.3 * Math.min(1, Math.abs(f.prog));
    m.cloth.rotation.y = Math.sin(game.time * 2 + f.i) * 0.35;
    const rc = f.cap === 'both' ? 0xffd040 : f.cap === 'CT' ? 0x5a9bff : f.cap === 'T' ? 0xff6a4a : f.own === 'CT' ? 0x5a9bff : f.own === 'T' ? 0xff6a4a : 0xffffff;
    m.rm.color.setHex(rc); m.rm.opacity = f.cap ? 0.75 + 0.2 * Math.sin(game.time * 6) : 0.4;
  }
}
function warEnsureBar() {
  let el = $('warBar');
  if (!el) {
    el = document.createElement('div'); el.id = 'warBar';
    el.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:6;pointer-events:none;font:600 14px system-ui,sans-serif;color:#fff;text-align:center;text-shadow:0 1px 2px #000';
    document.body.appendChild(el);
  }
  return el;
}
function warHUD() {
  const el = warEnsureBar();
  const tip = document.querySelector('.brMapTip'); if (tip && !tip._w) { tip._w = 1; tip._br = tip.textContent; tip.textContent = 'M 關閉 · 圓圈:據點 (藍=反恐、紅=恐怖、白=中立) · 亮點:隊友 · 方塊:吉普車'; }
  if (!isWar() || !inGame() || !WAR.flags.length) { el.classList.add('hide'); return; }
  el.classList.remove('hide'); $('brInfo').classList.add('hide');
  const tb = $('tBuy'); if (tb && tb.textContent !== '地圖') tb.textContent = '地圖';
  const p = player, t = game.time;
  const tkBox = (tm) => `<span style="display:inline-block;min-width:74px;padding:3px 8px;border-radius:6px;background:${tm === 'CT' ? 'rgba(40,90,190,.8)' : 'rgba(180,50,30,.8)'}">${tm === 'CT' ? 'CT' : 'T'} <b style="font-size:18px">${WAR.tk[tm]}</b></span>`;
  const flags = WAR.flags.map(f => {
    const bg = f.own === 'CT' ? '#3a7bff' : f.own === 'T' ? '#ff4a2a' : 'rgba(230,230,230,.85)';
    const bd = f.cap === 'both' ? '#ffd040' : f.cap ? teamCol(f.cap) : 'rgba(0,0,0,.5)';
    return `<span style="display:inline-block;width:26px;height:26px;line-height:26px;margin:0 2px;border-radius:50%;background:${bg};border:2px solid ${bd};color:${f.own ? '#fff' : '#222'};font-weight:800">${f.id}</span>`;
  }).join('');
  let sub = `剩餘 ${fmtT(WAR.endT - t)}`;
  if (!p.alive) {
    const left = WAR.deadAt ? Math.max(0, WAR_RESP - (t - WAR.deadAt)) : 0;
    sub = `<b style="color:#ffcf6a">${left > 0 ? Math.ceil(left) + ' 秒後重生' : '即將重生…'}</b>`;
  } else {
    const f = WAR.flags.find(f => Math.hypot(p.pos.x - f.x, p.pos.z - f.z) < WAR_CAP_R && Math.abs(p.pos.y - f.y) < 8);
    if (f) {
      const pr = Math.round(Math.abs(f.prog) * 100), side = f.prog > 0 ? 'CT' : f.prog < 0 ? 'T' : null;
      sub = f.cap === 'both' ? `<b style="color:#ffd040">${f.id} ${f.name} — 爭奪中!</b>` : f.own === p.team && Math.abs(f.prog) >= 1 ? `${f.id} ${f.name} — 已佔領` : `佔領 ${f.id} ${f.name} <b style="color:${teamCol(side)}">${pr}%</b>`;
    }
    if (p.veh && p.veh.K.tank) { const v = p.veh, rl = v.reloadT - game.time; sub += ` · 坦克${p.seat === 0 ? '' : '乘客'} · 裝甲 ${Math.max(0, Math.ceil(v.hp / v.K.hp * 100))}%` + (p.seat === 0 ? ` · 主砲 ${rl > 0 ? '<b style="color:#ff9a50">裝填 ' + rl.toFixed(1) + 's</b>' : '<b style="color:#8f8">就緒</b>'}` : '') + ' · F 下車'; }
    else if (p.veh) sub += ` · ${p.seat === 0 ? '駕駛' : '乘客'} ${Math.round(Math.abs(p.veh.spd) * 3.6)} km/h · 車況 ${Math.max(0, Math.ceil(p.veh.hp))}% · F 下車`;
    else if (vehNear(p)) sub += ' · 按 <b>F</b> 上車';
  }
  const tc = $('tCar'); if (tc) { const on = !!(p.alive && (p.veh || vehNear(p))); tc.classList.toggle('hide', !on); const lab = p.veh ? '下車<br><small>F</small>' : '上車<br><small>F</small>'; if (tc._l !== lab) { tc._l = lab; tc.innerHTML = lab; } }
  const html = `<div>${tkBox('CT')} ${flags} ${tkBox('T')}</div><div style="margin-top:4px;font-size:13px">${sub}</div>`;
  if (el._h !== html) { el._h = html; el.innerHTML = html; }
}
function warDrawMap(g, X, sc) {
  for (const t of ['CT', 'T']) { const [x, z] = WAR.base[t] || [0, 0]; g.fillStyle = t === 'CT' ? 'rgba(58,123,255,.35)' : 'rgba(255,74,42,.35)'; g.beginPath(); g.arc(X(x), X(z), 14 * sc, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 12px system-ui'; g.textAlign = 'center'; g.fillText(t + ' 基地', X(x), X(z) + 4); }
  for (const f of WAR.flags) {
    g.fillStyle = f.own === 'CT' ? '#3a7bff' : f.own === 'T' ? '#ff4a2a' : '#ddd'; g.strokeStyle = f.cap === 'both' ? '#ffd040' : '#000'; g.lineWidth = 2;
    g.beginPath(); g.arc(X(f.x), X(f.z), Math.max(9, WAR_CAP_R * sc), 0, TAU); g.fill(); g.stroke();
    g.fillStyle = f.own ? '#fff' : '#222'; g.font = 'bold 14px system-ui'; g.textAlign = 'center'; g.fillText(f.id, X(f.x), X(f.z) + 5);
  }
  for (const a of actors) if (a !== player && a.alive && a.team === player.team) { g.fillStyle = '#8fd0ff'; g.beginPath(); g.arc(X(a.pos.x), X(a.pos.z), 3, 0, TAU); g.fill(); }
}
function warRadar(c) {
  if (!isWar()) return;
  vehRadar(c);
  for (const f of WAR.flags) {
    c.strokeStyle = f.own === 'CT' ? 'rgba(80,140,255,.95)' : f.own === 'T' ? 'rgba(255,90,60,.95)' : 'rgba(255,255,255,.9)'; c.lineWidth = 1.2;
    c.beginPath(); c.arc(f.x, f.z, WAR_CAP_R, 0, TAU); c.stroke();
  }
}

// ---------------------------------------------------------------------
//  電腦:選據點、到了就守一下、再往下一個推進
// ---------------------------------------------------------------------
function warPickFlag(b) {
  let best = null, bs = -1e9;
  for (const f of WAR.flags) {
    const d = Math.hypot(f.x - b.pos.x, f.z - b.pos.z);
    let s = -d * 0.6 + rand(0, 60);
    if (f.own !== b.team) s += 90;                                   // 進攻
    if (f.own === b.team && f.cap === 'both') s += 120;              // 支援被搶的據點
    if (f.own === b.team && Math.abs(f.prog) < 1) s += 70;
    if (s > bs) { bs = s; best = f; }
  }
  return best;
}
// 坦克要開去的據點
function warTankDest(b) { const f = warPickFlag(b); if (!f) return null; const a = Math.random() * TAU, r = rand(4, 14); return [f.x + Math.cos(a) * r, f.z + Math.sin(a) * r]; }
function warNextGoal(b) {
  const f = warPickFlag(b); if (!f) return;
  const a = Math.random() * TAU, r = rand(2, WAR_CAP_R - 3);
  b.curGoal = { p: [f.x + Math.cos(a) * r, f.z + Math.sin(a) * r], flag: f, hold: f.own === b.team ? rand(4, 10) : rand(8, 16) };
  setBotGoal(b, b.curGoal.p[0], b.curGoal.p[1]);
}
function warThink(b) {
  const t = game.time; if (t < (b.warChkT || 0)) return; b.warChkT = t + 1.5;
  if (b.veh || (b.curGoal && b.curGoal.board)) return;
  const g = b.curGoal;
  // 目標據點已經是自己的,而且沒人在搶 → 換下一個
  if (g && g.flag && g.flag.own === b.team && Math.abs(g.flag.prog) >= 1 && g.flag.cap !== 'both' && Math.random() < 0.5) { b.curGoal = null; b.path = null; b.holdUntil = 0; }
}

// ---------------------------------------------------------------------
//  連線
// ---------------------------------------------------------------------
function warNetStart() { return { b: [WAR.base.CT, WAR.base.T], e: Math.round(WAR.endT), w: warNet(), bb: barrelNetState() }; }
function warNet() { return [WAR.tk.CT, WAR.tk.T, ...WAR.flags.map(f => [f.own === 'CT' ? 1 : f.own === 'T' ? 2 : 0, Math.round(f.prog * 100), f.cap === 'both' ? 3 : f.cap === 'CT' ? 1 : f.cap === 'T' ? 2 : 0])]; }
function warFromNet(W) {
  if (!W || !WAR.flags.length) return;
  WAR.tk.CT = W[0]; WAR.tk.T = W[1];
  WAR.flags.forEach((f, i) => { const r = W[2 + i]; if (!r) return; f.own = [null, 'CT', 'T'][r[0]]; f.prog = r[1] / 100; f.cap = [null, 'CT', 'T', 'both'][r[2]]; });
}
function warClientStart(d) {
  if (!d) return;
  warBuildFlags(); vehClear(); barrelSpawnAll(); barrelApplyState(d.bb);
  WAR.endT = d.e; WAR.winner = null; WAR.deadAt = 0; game.roundEnd = d.e;
  warFromNet(d.w);
}
addEventListener('keydown', e => {
  if (e.code === 'KeyM' && isWar() && inGame() && !e.repeat) { brShowMap(!BR.mapOpen); e.preventDefault(); }
});
