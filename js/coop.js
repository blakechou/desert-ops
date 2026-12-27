'use strict';
// ======================================================================
//  合作解謎 (第八章):一個人做不完,要分工、回報、同時動手
//   duo   雙人門禁:兩個鑰匙座同時有人
//   sync  三泵同步:三座泵浦都有人顧,累積 20 秒
//   relay 讀表配壓:只有站在壓力表前的人看得到目標,其他人去轉閥門
//   sever 剪斷饋線:每個配線箱只寫著「下一條」是誰,要在時限內照順序剪
//   cart  推礦車 (第九章):至少兩人貼著礦車才會沿軌道前進,殭屍擋在前面就停
//  地圖可以用 MAPDEFS.zmCoopTxt 換掉謎題的名稱、說明、崗位名稱與秒數
//  狀態都放在 items 的 on / read / d 裡,沿用原本謎題的連線格式
// ======================================================================
const COOP_TRIALS = {
  duo: { n: 2, need: 4, title: '雙人門禁', hint: '兩個鑰匙座隔得很遠。各站一個人按 E 轉住鑰匙，同時撐 4 秒。', tag: ['左鑰匙座', '右鑰匙座'], use: '轉住鑰匙' },
  sync: { n: 3, need: 20, title: '三泵同步', hint: '三座泵浦都要有人按 E 顧著，累積 20 秒。離開就會停機！', tag: ['一號泵', '二號泵', '三號泵'], use: '啟動泵浦並顧著' },
  relay: { n: 4, title: '讀表配壓', hint: '一個人到壓力表前讀目標值，用打字 (Enter) 告訴隊友；其他人轉閥門。到位後由讀表的人按 E 確認。', tag: ['壓力表', '紅閥', '黃閥', '藍閥'] },
  sever: { n: 4, title: '剪斷饋線', hint: '每個配線箱只寫著下一條是誰。分頭站好、互相回報，從「起點」開始依序剪。', tag: ['A 箱', 'B 箱', 'C 箱', 'D 箱'] },
  cart: { n: 1, title: '推礦車', hint: '礦車載著發電機。至少兩個人貼在礦車旁才推得動；殭屍擋在前面它就會停下，先清掉。', tag: ['礦車'] },
};
const coopK = k => { const o = ((MAPDEFS[CUR_MAP] || {}).zmCoopTxt || {})[k]; return o ? Object.assign({}, COOP_TRIALS[k], o) : COOP_TRIALS[k]; };
const COOP_COL = [0xd8dfe2, 0xe0402c, 0xf0c030, 0x3a8cff], COOP_R = 2.3;
const coopUp = () => zmSv().filter(zmStanding);
const coopAt = (a, c) => Math.hypot(a.pos.x - c.x, a.pos.z - c.z) < COOP_R && Math.abs(a.pos.y - c.y) < 1.5;
const coopHold = Z => Z.k === 'duo' || Z.k === 'sync';
// 站著的人比崗位少時降低門檻,不會因為有人陣亡就卡關
const coopNeed = Z => Math.min(Z.items.length, Math.max(1, coopUp().length));
const coopMan = c => (c.read ? actors[c.read - 1] : null) || null;
const coopTgt = (Z, i) => Math.floor(Z.items[0].d / [0, 100, 10, 1][i]) % 10;
const coopOK = Z => [1, 2, 3].every(i => Z.items[i].read === coopTgt(Z, i));
const coopCuts = Z => Z.items.filter(c => c.read).length;
const coopNextBox = c => c.d % 10;                       // 9 = 最後一條
function coopTurn(Z) {                                    // 現在該剪哪一箱
  let i = Z.items.findIndex(c => c.d >= 10);
  for (let k = 0; k < 4 && i >= 0 && i < 4; k++) { if (!Z.items[i].read) return i; i = coopNextBox(Z.items[i]); }
  return -1;
}
const coopLimit = () => coopUp().length >= 4 ? 16 : 45;

function coopItems(P) {
  if (P.kind === 'cart') { const p = cartAt(0); return [{ x: p.x, y: topGround(p.x, p.z), z: p.z, on: 0, read: 0, d: 0 }]; }
  const k = P.kind, K = COOP_TRIALS[k], def = ((MAPDEFS[CUR_MAP] || {}).zmCoop || {})[k], comp = zmComp(P.x, P.z), out = [];
  for (let i = 0; i < K.n; i++) {
    const a = i / K.n * TAU, [x, z] = def ? def[i] : [P.x + Math.cos(a) * 8, P.z + Math.sin(a) * 8], n = campaignSpot(x, z, comp, out, 0.7) || { x, z, y: topGround(x, z) };
    out.push({ x: n.x, y: n.y, z: n.z, on: 0, read: 0, d: i });
  }
  if (k === 'relay') {
    const T = [0, 1, 2].map(() => 1 + Math.floor(Math.random() * 4)); out[0].d = T[0] * 100 + T[1] * 10 + T[2];
    for (let i = 1; i < 4; i++) do out[i].read = 1 + Math.floor(Math.random() * 4); while (out[i].read === T[i - 1]);
  }
  if (k === 'sever') { const o = shuffle([0, 1, 2, 3]); o.forEach((q, i) => { out[q].d = (i < 3 ? o[i + 1] : 9) + (i ? 0 : 10); }); }
  return out;
}
function coopTop(Z) {
  if (Z.k === 'cart') return cartTop(Z); if (Z.k === 'guide') return gdTop(Z); if (Z.k === 'phase') return phTop(Z);
  const K = coopK(Z.k), I = Z.items, b = s => `<b style="color:#7ad8ff">${s}</b>`, who = c => { const a = coopMan(c); return a ? esc(a.name) : '<span style="color:#ff9a7a">缺人</span>'; };
  if (coopHold(Z)) return b(`${K.title}　${Math.floor(I[0].on || 0)} / ${K.need} 秒`) + '　' + I.map((c, i) => K.tag[i] + '：' + who(c)).join('　');
  if (Z.k === 'relay') {
    const v = [1, 2, 3].map(i => K.tag[i] + ' ' + I[i].read).join('　');
    if (coopMan(I[0]) === player) return `<b style="color:#ffd27a">目標：紅 ${coopTgt(Z, 1)}　黃 ${coopTgt(Z, 2)}　藍 ${coopTgt(Z, 3)}</b>　·　目前 ${v}　·　Enter 打字告訴隊友，到位後按 E 確認`;
    return b(K.title) + `　目前 ${v}　·　${K.tag[0]}：${who(I[0])}`;
  }
  const n = coopCuts(Z), me = player && player.alive && I.find(c => !c.read && coopAt(player, c)), left = I[0].on ? Math.max(0, Math.ceil(I[0].on - game.time)) : 0;
  return b(`${K.title}　${n} / 4`) + (left ? `　<b style="color:#ff9a7a">剩 ${left} 秒</b>` : '') + '　·　' + (me ? `<b style="color:#ffd27a">${coopClue(Z, me)}</b>` : '站到配線箱旁看線索');
}
function coopClue(Z, c) {
  const T = COOP_TRIALS.sever.tag, nx = coopNextBox(c);
  return `${T[Z.items.indexOf(c)]}${c.d >= 10 ? '是起點' : ''}，${nx === 9 ? '它是最後一條' : '下一條是 ' + T[nx]}`;
}
function coopLabel(Z, c) {
  const i = Z.items.indexOf(c), K = coopK(Z.k);
  if (Z.k === 'cart') return K.tag[0]; if (Z.k === 'guide' || Z.k === 'phase') return K.tag[i];
  if (coopHold(Z)) return K.use;
  if (Z.k === 'relay') return i ? `轉動${K.tag[i]}（目前 ${c.read}）` : c.on ? K.ok || '確認壓力' : K.read || '讀壓力表';
  return '剪斷 ' + K.tag[i];
}
function coopNear(Z, a) {
  if (Z.k === 'cart') return null;
  return Z.items.find((c, i) => coopAt(a, c) && !((coopHold(Z) || Z.k === 'sever') && c.read) && !(Z.k === 'relay' && !i && c.read && c.read !== a.nid + 1)) || null;
}
function coopSay(a, s, d = 2.5) { hintA(a, s, d); NET.ev({ t: 'hi', s, d }); }
function coopFail(Z, a, s) {
  coopSay(a, s, 3); const t = game.time;
  if (t >= (Z.scare || 0)) { Z.scare = t + 10; ZM.hordeT = Math.min(ZM.hordeT, t + 3); Snd.play('zFar', { vol: 0.85, rev: 0.5 }); }
}
function coopUse(Z, c, a) {
  const i = Z.items.indexOf(c), t = game.time;
  if (Z.k === 'cart') return false; if (Z.k === 'guide') return gdUse(Z, i, a); if (Z.k === 'phase') return phUse(Z, i, a);
  if (t < (a.zCoopT || 0)) return false; a.zCoopT = t + 0.25;
  if (coopHold(Z)) { for (const o of Z.items) if (o.read === a.nid + 1) o.read = 0; c.read = a.nid + 1; }
  else if (Z.k === 'relay') {
    if (i) c.read = c.read % 4 + 1;
    else if (!c.read) { c.read = a.nid + 1; c.on = 1; }
    else if (coopOK(Z)) { zmPuzDone(); return true; }
    else coopFail(Z, a, coopK('relay').bad || '壓力不對，安全閥洩壓了！再核對一次三個閥門。');
  } else {
    if (coopTurn(Z) !== i) { for (const q of Z.items) q.read = 0; Z.items[0].on = 0; coopFail(Z, a, '剪錯順序，備援線路重新接通了！從起點重來。'); zmPuzSend(); return true; }
    if (!coopCuts(Z)) Z.items[0].on = t + coopLimit();
    c.read = 1;
    if (coopCuts(Z) === 4) { zmPuzDone(); return true; }
  }
  Snd.play('ammoLoad', { pos: new V3(c.x, c.y + 1, c.z), vol: 0.8, rate: 0.6 + i * 0.08, range: 14 });
  zmPuzSend(); return true;
}
// 主機每格:崗位有沒有人、累積時間、時限
function coopHostTick(Z) {
  const t = game.time, dt = Math.min(0.1, Math.max(0, t - (Z.lt ?? t))), I = Z.items; Z.lt = t;
  let dirty = false;
  if (Z.k === 'cart') return cartHostTick(Z, dt);
  if (coopHold(Z) || Z.k === 'relay') for (const c of coopHold(Z) ? I : [I[0]]) {
    const a = coopMan(c); if (c.read && (!a || !zmStanding(a) || !coopAt(a, c))) { c.read = 0; if (Z.k === 'relay') c.on = 0; dirty = true; }
  }
  if (coopHold(Z)) {
    const need = coopK(Z.k).need, full = I.filter(c => c.read).length >= coopNeed(Z), was = Math.floor(I[0].on || 0);
    if (full && !Z.ran) { Z.ran = 1; if (Z.k === 'sync') { ZM.hordeT = Math.min(ZM.hordeT, t + 2); ZM.hordeLeft += 6; } }
    I[0].on = full ? (I[0].on || 0) + dt : Math.max(0, (I[0].on || 0) - dt * (Z.k === 'duo' ? 4 : 0.5));
    if (I[0].on >= need) { zmPuzDone(); return false; }
    if (Math.floor(I[0].on) !== was) dirty = true;
  }
  if (Z.k === 'sever' && I[0].on && t > I[0].on) {
    for (const q of I) q.read = 0; I[0].on = 0; coopFail(Z, player, '時間到，備援線路重新接通了！從起點重來。'); dirty = true;
  }
  if (dirty) zmPuzSend();
  return true;
}
function coopTick(Z) {
  if (Z.k === 'guide') { gdTick(Z); return; }
  if (Z.k === 'phase') { phTick(Z); return; }
  if (!NET.client && !coopHostTick(Z)) return;
  const t = game.time;
  if (Z.k === 'cart') { cartTick(Z); return; }
  for (const [i, c] of Z.items.entries()) {
    const busy = Z.k === 'relay' ? (i ? false : !!c.read) : !!c.read;
    c.lamp.color.setHex(busy ? 0x62ffa0 : Z.k === 'relay' && i ? COOP_COL[i] : Math.sin(t * 5) > 0 ? 0xffc04a : 0x9a6a20);
    if (c.ring) c.ring.visible = !busy;
    if (c.wheel && c.wheel.userData.x) { if (busy) c.wheel.rotation.x -= 0.035; }
    else if (c.wheel) c.wheel.rotation.z += ((Z.k === 'relay' ? -c.read * 1.1 : busy ? c.wheel.rotation.z - 0.5 : 0) - c.wheel.rotation.z) * 0.15;
    if (c.pips) c.pips.forEach((p, k) => { p.visible = k < c.read; });
  }
}
function coopBuild(Z) {
  if (Z.k === 'cart') { cartBuild(Z); return; }
  const K = coopK(Z.k), root = Z.root = campaignGroup(scene);
  const steel = std({ color: 0x4a5356, metalness: 0.55, roughness: 0.5 }), dark = std({ color: 0x15191c, roughness: 0.7 }), edge = std({ color: 0xd9962e, roughness: 0.55 });
  for (const [i, c] of Z.items.entries()) {
    const g = campaignGroup(root, c.x, c.y, c.z); g.rotation.y = yawTo(Z.P.x - c.x, Z.P.z - c.z) + Math.PI;
    const lamp = c.lamp = new THREE.MeshBasicMaterial(), col = Z.k === 'relay' ? std({ color: COOP_COL[i], roughness: 0.5 }) : edge;
    c.tag = metroLabel(g, K.tag[i], 2.75, '#ffdc92', 1.7);
    c.ring = campaignGroup(g);
    campaignRing(c.ring, 0.95, 0.03, lamp, 0, 0.05, 0).rotation.x = Math.PI / 2;
    c.ring.add(rigBeam(Z.k === 'relay' ? COOP_COL[i] : 0x7ad8ff, 8));
    if (ancOn()) { ancPost(g, c, Z, i, K); continue; }
    if (rigCoop(g, c, Z, i, lamp)) continue;
    lb(g, 0.95, 0.12, 0.7, dark, 0, 0.06, -0.45); lb(g, 0.7, 1.05, 0.42, steel, 0, 0.6, -0.5);
    lb(g, 0.74, 0.08, 0.46, col, 0, 1.14, -0.5); lb(g, 0.5, 0.06, 0.04, lamp, 0, 1.0, -0.27);
    if (Z.k === 'sync' || (Z.k === 'relay' && i)) {
      const w = c.wheel = campaignGroup(g, 0, 1.52, -0.3); lb(g, 0.16, 0.6, 0.16, steel, 0, 1.42, -0.5); lb(g, 0.12, 0.12, 0.3, steel, 0, 1.52, -0.42);
      campaignRing(w, 0.36, 0.045, col, 0, 0, 0); for (let j = 0; j < 3; j++) lb(w, 0.7, 0.045, 0.05, col, 0, 0, 0).rotation.z = j * Math.PI / 3;
      if (Z.k === 'relay') c.pips = [0, 1, 2, 3].map(k => lb(g, 0.1, 0.1, 0.03, lamp, -0.21 + k * 0.14, 0.8, -0.27));
    } else if (Z.k === 'relay') {
      lb(g, 1.5, 0.95, 0.12, dark, 0, 1.75, -0.55);
      for (let j = 0; j < 3; j++) { const r = campaignRing(g, 0.19, 0.025, std({ color: COOP_COL[j + 1] }), -0.46 + j * 0.46, 1.78, -0.47); r.rotation.z = 0.4; lb(g, 0.02, 0.15, 0.02, lamp, -0.46 + j * 0.46, 1.83, -0.46).rotation.z = 0.5 - j * 0.4; }
    } else if (Z.k === 'duo') { lb(g, 0.32, 0.42, 0.1, dark, 0, 1.42, -0.42); lb(g, 0.06, 0.2, 0.08, edge, 0, 1.42, -0.33); }
    else { lb(g, 0.8, 0.95, 0.3, dark, 0, 1.65, -0.55); for (let j = 0; j < 4; j++) lb(g, 0.06, 0.75, 0.05, std({ color: [0xc83a2a, 0xe0b030, 0x3a78c8, 0xcfd4d4][j] }), -0.24 + j * 0.16, 1.65, -0.38); }
  }
  coopTick(Z);
}
// 電腦隊友:補空的崗位,把只有自己看得到的資訊打字說出來;永遠留位置給站著的真人
function coopBot(Z, b) {
  const t = game.time, up = coopUp(), hum = up.filter(a => !a.isBot), bots = up.filter(a => a.isBot), I = Z.items, K = coopK(Z.k);
  if (Z.k === 'cart') return cartBot(Z, b, bots); if (Z.k === 'guide') return gdBot(Z, b); if (Z.k === 'phase') return phBot(Z, b);
  const cap = hum.length ? Math.max(0, coopNeed(Z) - hum.length) : I.length;
  if (bots.indexOf(b) < 0 || bots.indexOf(b) >= cap) { b.zPuzGoal = null; return false; }   // 沒輪到的人不能佔著崗位
  const turn = Z.k === 'sever' ? coopTurn(Z) : -1, humAt = c => hum.some(a => coopAt(a, c));
  const held = c => bots.some((o, i) => o !== b && i < cap && o.zPuzGoal === c), vacant = I.filter(c => !held(c) && !humAt(c) && !(Z.k === 'sever' && c.read));
  // 還有事要做的崗位優先 (人手不夠時要跑好幾個點)
  const todo = c => { const i = I.indexOf(c); return Z.k === 'relay' ? (i ? c.read !== coopTgt(Z, i) : true) : Z.k === 'sever' ? (up.length < 4 ? i === turn : true) : true; };
  let c = b.zPuzGoal;
  const open = vacant.filter(q => q !== c && todo(q));
  if (!c || !I.includes(c) || held(c) || (Z.k === 'sever' && c.read) || (humAt(c) && open.length) || (!todo(c) && open.length)) {
    const L = open.length ? open : vacant; if (!L.length) return false;
    c = b.zPuzGoal = Z.k === 'relay' && L.includes(I[0]) ? I[0] : L.slice().sort((p, q) => Math.hypot(p.x - b.pos.x, p.z - b.pos.z) - Math.hypot(q.x - b.pos.x, q.z - b.pos.z))[0];
    b.zCoopArr = 0; b.curGoal = null;
  }
  const i = I.indexOf(c);
  if (!(Math.hypot(b.pos.x - c.x, b.pos.z - c.z) < 1.5 && coopAt(b, c))) {
    if (b.curGoal?.pc !== c || b.curGoal.at || (!b.path && t > (b.zPuzRp || 0))) { b.zPuzRp = t + 1.5; b.curGoal = { p: [c.x, c.z], pc: c }; setBotGoal(b, c.x, c.z, c.y); }
    return true;
  }
  b.curGoal = { p: [c.x, c.z], pc: c, at: 1 }; b.path = null;
  if (!b.zCoopArr) b.zCoopArr = t;
  const wait = t - b.zCoopArr, talk = (s, gap) => { if (t > (b.zCoopSay || 0)) { b.zCoopSay = t + gap; CHAT.bot(b, s); } };
  if (coopHold(Z)) {
    if (!c.read) zmPuzUse(b);
    const miss = I.findIndex(q => !q.read); if (miss >= 0 && wait > 6 && I.filter(q => q.read).length < coopNeed(Z) && !Z.items.some(q => bots.some(o => o.zPuzGoal === q && !q.read))) talk(`我顧著${K.tag[i]}，${K.tag[miss]}還缺人！`, 14);
  } else if (Z.k === 'relay') {
    const g = coopMan(I[0]);
    if (!i) {
      if (c.read !== b.nid + 1) { zmPuzUse(b); return true; }
      if (wait > 1) { if (!coopOK(Z)) talk(`${coopK('relay').tag[0]}：紅 ${coopTgt(Z, 1)}、黃 ${coopTgt(Z, 2)}、藍 ${coopTgt(Z, 3)}`, 18); Z.told = Z.told || t; }
      if (coopOK(Z) && wait > 3 && t > (Z.okT = Z.okT || t + 1.5)) { CHAT.bot(b, '三個都到位了，確認！'); zmPuzUse(b); } else if (!coopOK(Z)) Z.okT = 0;
    } else {
      if (g && !g.isBot) Z.told = Z.told || t + 4;         // 真人讀表:給他時間開口
      if (Z.told && t > Z.told + 1 && c.read !== coopTgt(Z, i) && t > (b.zPuzT || 0)) { b.zPuzT = t + 1.2; zmPuzUse(b); if (c.read === coopTgt(Z, i)) CHAT.bot(b, `${K.tag[i]}轉到 ${c.read} 了`); }
    }
  } else {
    if (wait > 0.5 && !c.said) { c.said = 1; CHAT.bot(b, coopClue(Z, c)); }
    const ready = coopCuts(Z) > 0 || !hum.length || up.length < 4 || I.every(q => humAt(q) || bots.some(o => coopAt(o, q)));
    if (turn === i && ready && wait > 2 && t > (Z.botCut || 0)) { Z.botCut = t + 1.2; zmPuzUse(b); if (c.read) CHAT.bot(b, `${K.tag[i]}剪了${coopNextBox(c) === 9 ? '' : '，換 ' + K.tag[coopNextBox(c)]}！`); }
    else if (!ready && wait > 8) { const m = I.findIndex(q => !humAt(q) && !bots.some(o => coopAt(o, q))); if (m >= 0) talk(`${K.tag[m]}還缺人`, 15); }
  }
  return true;
}
// 沒有隊友可回報時,讓測試與電腦都能問「下一步」
const coopNext = Z => Z.k === 'cart' ? Z.items[0] : Z.k === 'sever' ? Z.items[coopTurn(Z)] : Z.items.find((c, i) => Z.k === 'relay' ? i && c.read !== coopTgt(Z, i) : !c.read) || Z.items[0];

// ---------------------------------------------------------------------
//  推礦車:礦車沿 MAPDEFS.zmCart 的軌道走,進度 (公尺) 放在 items[0].on,
//  read = 1 前進中、2 被殭屍擋住、0 人不夠。每台電腦用進度自己算出礦車位置
// ---------------------------------------------------------------------
const CART_R = 4.2;
const cartPath = () => (MAPDEFS[CUR_MAP] || {}).zmCart || [[0, 0], [1, 0]];
function cartLen() { const L = cartPath(); let s = 0; for (let i = 1; i < L.length; i++) s += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); return s; }
function cartAt(s) {
  const L = cartPath();
  for (let i = 1; i < L.length; i++) {
    const [ax, az] = L[i - 1], [bx, bz] = L[i], d = Math.hypot(bx - ax, bz - az) || 1;
    if (s <= d || i === L.length - 1) { const u = clamp(s / d, 0, 1); return { x: ax + (bx - ax) * u, z: az + (bz - az) * u, dx: (bx - ax) / d, dz: (bz - az) / d }; }
    s -= d;
  }
}
const cartNear = c => coopUp().filter(a => Math.hypot(a.pos.x - c.x, a.pos.z - c.z) < CART_R && Math.abs(a.pos.y - c.y) < 2);
const cartNeed = () => Math.min(2, Math.max(1, coopUp().length));
function cartBlocked(c) {
  const p = cartAt(c.on || 0), fx = c.x + p.dx * 2, fz = c.z + p.dz * 2;
  return actors.some(z => z.zkind && z.alive && Math.hypot(z.pos.x - fx, z.pos.z - fz) < 1.7);
}
function cartHostTick(Z, dt) {
  const t = game.time, c = Z.items[0], L = cartLen(), n = cartNear(c).length, ok = n >= cartNeed(), blk = ok && cartBlocked(c);
  const was = Math.floor(c.on * 2), st = ok ? (blk ? 2 : 1) : 0;
  if (st === 1) {
    if (!Z.ran) { Z.ran = 1; ZM.hordeT = Math.min(ZM.hordeT, t + 6); }
    c.on = Math.min(L, c.on + dt * (1.15 + 0.2 * Math.min(2, n - cartNeed())));
    const seg = Math.floor(c.on / 18); if (seg > (Z.seg || 0)) { Z.seg = seg; ZM.hordeT = Math.min(ZM.hordeT, t + 3); ZM.hordeLeft += 4; }
  }
  if (c.on >= L) { zmPuzDone(); return false; }
  if (st !== c.read || Math.floor(c.on * 2) !== was) { if (st === 2 && c.read !== 2) coopSay(player, '殭屍擋住礦車了！先清掉前面的', 2); c.read = st; zmPuzSend(); }
  return true;
}
function cartTop(Z) {
  const c = Z.items[0], n = cartNear(c).length, need = cartNeed();
  const st = c.read === 1 ? '<b style="color:#62ffa0">前進中</b>' : c.read === 2 ? '<b style="color:#ff8a6a">殭屍擋住了礦車！</b>' : `<b style="color:#ffd27a">還差 ${Math.max(1, need - n)} 人貼著礦車</b>`;
  return `<b style="color:#7ad8ff">推礦車　${Math.floor(c.on)} / ${Math.round(cartLen())} m</b>　${st}　·　礦車旁 ${n} 人`;
}
function cartBuild(Z) {
  const c = Z.items[0], root = Z.root = campaignGroup(scene), g = Z.cart = campaignGroup(root, c.x, c.y, c.z);
  const rust = std({ color: 0x6e4a32, roughness: 0.8, metalness: 0.4 }), dark = std({ color: 0x1b1f22, roughness: 0.7, metalness: 0.5 }), yel = std({ color: 0xd0a030, roughness: 0.55, metalness: 0.3 }), grn = std({ color: 0x3e5e4c, roughness: 0.6, metalness: 0.4 });
  // 車斗 (沿 +x 方向前進)
  lb(g, 2.6, 0.18, 1.5, dark, 0, 0.55, 0);
  for (const s of [-1, 1]) { lb(g, 2.6, 0.75, 0.08, rust, 0, 1.0, s * 0.72); lb(g, 0.08, 0.75, 1.5, rust, s * 1.26, 1.0, 0); }
  for (const s of [-1, 1]) lb(g, 2.7, 0.1, 0.12, yel, 0, 1.4, s * 0.74);
  Z.wheels = [];
  for (const sx of [-0.85, 0.85]) for (const sz of [-0.62, 0.62]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 14), dark); w.rotation.x = Math.PI / 2; w.position.set(sx, 0.32, sz); g.add(w); Z.wheels.push(w); }
  // 發電機
  lb(g, 1.7, 0.95, 1.1, grn, -0.1, 1.15, 0); lb(g, 1.74, 0.08, 1.14, dark, -0.1, 1.66, 0);
  for (let j = 0; j < 5; j++) lb(g, 0.04, 0.6, 0.9, dark, -0.7 + j * 0.12, 1.15, 0.0).position.z = 0.56;
  const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 8), dark); ex.position.set(0.55, 2.0, 0.3); g.add(ex);
  lb(g, 0.5, 0.3, 0.04, yel, -0.1, 1.25, -0.57);
  c.lamp = new THREE.MeshBasicMaterial({ color: 0xffc04a }); lb(g, 0.22, 0.16, 0.22, c.lamp, 0.55, 1.75, -0.35);
  c.tag = metroLabel(g, coopK('cart').tag[0], 2.9, '#ffdc92', 1.7);
  c.ring = campaignGroup(g); campaignRing(c.ring, CART_R - 0.4, 0.04, c.lamp, 0, 0.06, 0).rotation.x = Math.PI / 2;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 16, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0x7ad8ff, transparent: true, opacity: 0.17, depthWrite: false })); pole.position.y = 10; c.ring.add(pole);
  c.vis = c.on || 0; cartTick(Z);
}
function cartTick(Z) {
  const c = Z.items[0], g = Z.cart; if (!g) return;
  if (NET.client) c.vis += (c.on - c.vis) * 0.12; else c.vis = c.on;
  const p = cartAt(c.vis), dx = p.x - g.position.x, dz = p.z - g.position.z, mv = Math.hypot(dx, dz);
  c.x = p.x; c.z = p.z; c.y = topGround(p.x, p.z);
  g.position.set(p.x, c.y, p.z); g.rotation.y = Math.atan2(-p.dz, p.dx);
  for (const w of Z.wheels) w.rotation.y -= mv / 0.32;
  const t = game.time;
  c.lamp.color.setHex(c.read === 1 ? 0x62ffa0 : c.read === 2 ? (Math.sin(t * 9) > 0 ? 0xff4030 : 0x501008) : Math.sin(t * 5) > 0 ? 0xffc04a : 0x9a6a20);
  if (c.read === 1 && t > (Z.sndT || 0) && nearCam(g.position, 50)) { Z.sndT = t + 0.55; Snd.play('impMetal', { pos: g.position.clone(), vol: 0.35, rate: 0.42 + Math.random() * 0.1, range: 24 }); }
}
// 電腦:全部跟著礦車,兩兩站在礦車兩側偏後
function cartBot(Z, b, bots) {
  const t = game.time, c = Z.items[0], p = cartAt(c.on || 0), k = Math.max(0, bots.indexOf(b));
  const side = (k % 2 ? 1 : -1) * 1.5, back = -0.6 - 1.3 * Math.floor(k / 2);
  const gx = c.x - p.dz * side + p.dx * back, gz = c.z + p.dx * side + p.dz * back;
  if (Math.hypot(b.pos.x - gx, b.pos.z - gz) > 1.4) {
    if (!b.curGoal?.cart || !b.path || t > (b.zPuzRp || 0)) { b.zPuzRp = t + 0.8; b.curGoal = { p: [gx, gz], cart: 1 }; setBotGoal(b, gx, gz, c.y); }
  } else { b.curGoal = { p: [gx, gz], cart: 1, at: 1 }; b.path = null; }
  return true;
}

// ---------------------------------------------------------------------
//  炸開障礙:把油桶搬過去堆好,退後再開槍引爆
// ---------------------------------------------------------------------
function zmBlastStart(P) {
  const L = (MAPDEFS[CUR_MAP].zmBlast || [[P.ox, P.oz]]).map(([x, z]) => [r2n(x), r2n(topGround(x, z)), r2n(z)]);
  zmBlastFx(P, L); NET.ev({ t: 'zbs', i: P.i, l: L });
}
function zmBlastFx(P, L) {
  ZM.blast = { P, t0: game.time, list: L.map(([x, y, z]) => barrelAdd(x, y, z, 1)) };
  HUD.center('油桶堆好了', '全部退到 12 公尺外，再開槍打油桶，把' + zmBlastN() + '炸開！', 6, '#ffb06a');
}
function zmBlastTick() {
  const B = ZM.blast; if (!B || NET.client) return;
  if (!coopUp().some(a => !a.isBot) && game.time > B.t0 + 6) for (const o of B.list) barrelHit(o, 100, null);   // 沒有真人能開槍:電腦自己引爆
  if (B.list.every(o => o.dead)) { ZM.blast = null; zmAdvance(B.P, null); }
}

// ---------------------------------------------------------------------
//  劇情對白:無線電、廣播、錄音 (每台電腦依關卡進度各自播放)
// ---------------------------------------------------------------------
const TALK_COL = { 你: '#ffffff', 軍醫: '#9fe0c8', 站長: '#e8c89a', 駕駛: '#a6d8ff', 碼頭工人: '#e0b48a', 無線電: '#ff8a7a', 外國電台: '#a6f0b0', 岑: '#ffc8a0', 岑博士: '#ffc8a0', 老站長: '#e8c89a', 海燕號: '#a6f0b0', 江予: '#8fd8ff', 長汐艦: '#a6f0b0', 林澈: '#ffd27a', 廣播: '#ff8a7a', 守壩人: '#d8c08a', 觀測員: '#ffd9a0', 通訊兵: '#c8dc9a', 列車長: '#ff9a6a' };
function zmTalk(lines, clear) { if (!lines) return; if (clear || !ZM.talk) ZM.talk = []; ZM.talk.push(...lines); }
function zmTalkTick() {
  const el = zmEl('zmTalk', 'position:fixed;left:50%;bottom:118px;transform:translateX(-50%);z-index:6;pointer-events:none;max-width:min(680px,86vw);padding:8px 16px;border-radius:6px;background:rgba(8,12,15,.72);font:500 16px/1.5 "Microsoft JhengHei",system-ui,sans-serif;color:#fff;text-align:center;opacity:0;transition:opacity .25s'), t = game.time;
  el.style.bottom = innerHeight < 500 ? '44px' : '150px';   // 避開下方的提示字
  const live = isZm() && inGame() && !zmCine() && !ZM.outro;
  if (live) {
    for (const [i, L] of (zmCh().lore || (MAPDEFS[CUR_MAP] || {}).zmLore || []).entries()) {
      const S = ZM.lore || (ZM.lore = {}); if (S[i] || !player || !player.alive || Math.hypot(player.pos.x - L.p[0], player.pos.z - L.p[1]) > (L.r || 5)) continue;
      S[i] = 1; zmTalk(L.t);
    }
    if (ZM.talk && ZM.talk.length && t > (ZM.talkT || 0)) {
      const [who, s] = ZM.talk.shift(); ZM.talkT = t + 2 + s.length * 0.11;
      el.innerHTML = `<b style="color:${TALK_COL[who] || '#ddd'}">${esc(who)}</b>　${esc(s)}`;
      Snd.play('squelch', { vol: 0.35, rev: 0.1, rate: who === '廣播' ? 0.6 : 1 });
    }
  }
  el.style.opacity = live && t < (ZM.talkT || 0) - 0.15 ? 1 : 0;
}

// ---------------------------------------------------------------------
//  分區閘門:MAPDEFS.zmGates = [{ r:[x1,z1,x2,z2,h], at:第幾關完成後打開, rubble }]
//  第 i 道門後面是第 i+1 區;還沒開的區域不生殭屍、不放道具
// ---------------------------------------------------------------------
function zmGatesBuild() {
  ZM.gates = [];
  for (const D of (MAPDEFS[CUR_MAP] || {}).zmGates || []) {
    const [x1, z1, x2, z2, h] = D.r, gy = D.y || 0, b = { min: { x: x1, y: gy, z: z1 }, max: { x: x2, y: gy + h, z: z2 }, mat: 'metal' }, w = x2 - x1, d = z2 - z1, g = new THREE.Group(), M = zmCageMats();
    g.position.set((x1 + x2) / 2, gy, (z1 + z2) / 2); boxes.push(b);
    if (D.hide) { /* 外觀由章節自己的場景畫 (沙丘、擋路的機車) */ }
    else if (D.mat && MATS[D.mat]) { const o = new THREE.Mesh(gcUv(new THREE.BoxGeometry(w, h, d), Math.round(Math.max(w, d) / h), 1), MATS[D.mat]); o.position.y = h / 2; o.castShadow = o.receiveShadow = true; g.add(o); }   // 整塊的石閘
    else if (D.rubble) {
      const rust = std({ color: 0x7a4630, roughness: 0.8, metalness: 0.35 }), gray = std({ color: 0x6c7274, roughness: 0.6, metalness: 0.5 }), L = Math.max(w, d);
      for (let i = 0; i < 16; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22 + i % 3 * 0.09, 0.22 + i % 3 * 0.09, L * 0.95, 10), i % 2 ? rust : gray); p.rotation.set(Math.PI / 2 + Math.sin(i * 2.1) * 0.5, 0, Math.sin(i * 1.7) * 0.45); if (w > d) p.rotation.z += Math.PI / 2; p.position.set(Math.sin(i * 3.7) * Math.min(w, 2) * 0.4, 0.3 + i * h / 18, Math.cos(i * 2.9) * 0.6); p.castShadow = true; g.add(p); }
      for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(M.box, i % 2 ? gray : rust); s.scale.set(0.3, 0.3, L * 0.8); s.position.set(Math.sin(i) * 0.7, 0.4 + i * h / 8, 0); s.rotation.set(Math.cos(i * 2) * 0.5, Math.sin(i * 3) * 0.6, 0.3); s.castShadow = true; g.add(s); }
    } else {
      const sm = M.shut || (M.shut = std({ color: 0x7a8088, metalness: 0.55, roughness: 0.5 }));
      for (let y = 0.15; y < h; y += 0.3) { const o = new THREE.Mesh(M.box, y % 0.6 < 0.3 ? sm : M.bar); o.scale.set(w > d ? w : w * 0.5, 0.28, w > d ? d * 0.5 : d); o.position.y = y; o.castShadow = true; g.add(o); }
    }
    zmAddMesh(g); ZM.gates.push({ D, b, g, h, open: false, t0: 0 });
  }
  if (ZM.gates.length) buildCollisionGrid();
}
function zmGatesClear() {
  let n = 0; for (const G of ZM.gates || []) { const i = boxes.indexOf(G.b); if (i >= 0) { boxes.splice(i, 1); n++; } }
  ZM.gates = []; if (n) buildCollisionGrid();
}
function zmGatesTick() {
  for (const G of ZM.gates || []) {
    if (!G.open) {
      if (ZM.stage < G.D.at || (ZM.stage === G.D.at && ZM.finEnd)) continue;
      G.open = true; G.t0 = game.time; const i = boxes.indexOf(G.b); if (i >= 0) { boxes.splice(i, 1); buildCollisionGrid(); }
      if (G.D.rubble) G.g.visible = false; else Snd.play('zDoor', { pos: G.g.position.clone(), vol: 1, range: 45, curve: 1, rate: 0.6, rev: 0.3 });
    } else if (!G.D.rubble) { const k = clamp((game.time - G.t0) / 3.2, 0, 1); G.g.scale.y = Math.max(0.05, 1 - k * 0.95); G.g.position.y = (G.D.y || 0) + G.h * k * 0.95; }
  }
}
const zmZoneOpen = () => (ZM.gates || []).filter(G => G.open).length;
function zmBlocked(n, pad = 0) {
  if (metroBlocked(n, pad)) return true;
  const D = MAPDEFS[CUR_MAP]; if (D && D.zmSpawnBlock && D.zmSpawnBlock(n)) return true;
  return !!(D && D.zmZone && D.zmZone(n.x, n.z) > zmZoneOpen());
}
