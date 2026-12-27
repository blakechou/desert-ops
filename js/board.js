'use strict';
// ======================================================================
//  結尾上車 (第十一章的纜車、第十二章的履帶車、第十三章的電車、第十四章的船)
//   車準備好之後:走到車邊碰到車門就會上車,或在 3.6 m 內按 E;在車上還可以走動、開槍,殭屍打不到
//   隊友:電腦會自己跑過來上車,倒地的人只要車上有人就會被拉上去,出發前還在黃圈裡的也會一起帶走
//   a.zBd = 0/1 在車上;a.zBl = { x, z } 站在車上的位置 (相對車子中心)
// ======================================================================
//  hx/hz 車子外緣的一半;in 可以站的範圍 [x0, x1, z0, z1];y 地板高度 (相對 ZM.truck);off 下車的位置;hb 後側 (+z) 的外緣,不對稱時才寫 (深潛艇:整個水池邊都能上)
const BD_DEF = {
  yunling: { hx: 2.95, hz: 1.85, in: [-2.3, 2.3, -1.3, 1.3], y: 0.02, off: [0, -3.2], name: '纜車' },
  yunding: { hx: 3.4, hz: 1.75, in: [-2.35, -0.3, -0.95, 0.95], y: 1.88, off: [-1.4, -3], name: '履帶車' },
  jingcheng: { hx: 6.1, hz: 1.3, in: [-4.4, 4.4, -0.75, 0.75], y: 0.7, off: [0, -3], name: '電車' },
  shenting: { hx: 6.8, hz: 2.55, hb: 6.1, in: [-2.2, 0.6, -0.5, 0.5], y: 1.42, off: [-0.6, -4.6], name: '深潛艇' },
  beian: { hx: 5.6, hz: 4, in: [-5.2, 5, -2.4, 3.1], y: 0.8, off: [0, 6.6], name: '船' },
  liusha: { hx: 4.4, hz: 1.7, in: [-3.8, 3.8, -1.05, 1.05], y: 1.12, off: [0, 3.4], name: '補給列車' },
  tuichao: { hx: 5.6, hz: 5.6, in: [-5.2, 5, -2.4, 3.1], y: 0.8, off: [0, 9], name: '船' },
};
const BD_R = 3.6, BD_PULL = 7.5;
const bdDef = () => game.mode === 'zm' ? BD_DEF[CUR_MAP] : null;
const bdOn = () => !!bdDef() && zmEvK() === 'truck' && !!ZM.truck;
const bdReady = () => bdOn() && zmHeliLanded() && !ZM.outro;
const bdDist = a => { const D = bdDef(), g = ZM.truck.position; return Math.abs(a.pos.y - ZM.pts[ZM.pts.length - 1].y) > 2.4 ? 99 : Math.hypot(Math.max(0, Math.abs(a.pos.x - g.x) - D.hx), Math.max(0, Math.abs(a.pos.z - g.z) - (D.hb && a.pos.z > g.z ? D.hb : D.hz))); };
const bdList = () => zmSv().filter(a => a.alive && a.zBd);
function bdClear() { for (const a of actors) { a.zBd = 0; a.zBl = null; a.bdIn = 0; a.bdOff = 0; } }

function bdPlace(a) {
  const D = bdDef(), g = ZM.truck.position, L = a.zBl || (a.zBl = { x: (D.in[0] + D.in[1]) / 2, z: 0 });
  a.pos.set(g.x + L.x, g.y + D.y, g.z + L.z); a.onGround = true; a.vel.y = 0;
}
function bdRideMove(a, dt) {
  const D = bdOn() && bdDef(); if (!D) { a.zBd = 0; return false; }
  const L = a.zBl || (a.zBl = { x: 0, z: 0 }); L.x = clamp(L.x + a.vel.x * dt, D.in[0], D.in[1]); L.z = clamp(L.z + a.vel.z * dt, D.in[2], D.in[3]); bdPlace(a); return true;
}
// 'in' 可以上車、'out' 可以下車
function bdNear(p) {
  if (!bdReady() || !p.alive || p.downed || p.zmPin || p.zCaged) return null;
  return p.zBd ? 'out' : bdDist(p) < BD_R ? 'in' : null;
}
function bdSeat(a) {                                       // 主機
  const D = bdDef(), n = bdList().filter(o => o !== a).length, q = [[0.8, 0.2], [0.2, 0.8], [0.8, 0.8], [0.2, 0.2], [0.5, 0.5], [0.5, 0], [0.5, 1], [0, 0.5]][n % 8];
  if (a.downed) brRevive(a, null);
  const g = ZM.truck.position, me = !a.isBot && bdDist(a) < BD_R;   // 真人從哪裡上車就站在哪裡
  a.zBd = 1; a.zBl = me ? { x: clamp(a.pos.x - g.x, D.in[0], D.in[1]), z: clamp(a.pos.z - g.z, D.in[2], D.in[3]) } : { x: ckL(D.in[0], D.in[1], q[0]), z: ckL(D.in[2], D.in[3], q[1]) }; a.zHeal = 0; a.zAct = 0; a.path = null; a.curGoal = null; a.vel.set(0, 0, 0); a.reviveWant = false; brStopRevive(a); setCrouch(a, false);
  bdPlace(a); Snd.play('land', { pos: a.pos.clone(), vol: 0.7, range: 9, rate: 0.8 });
}
function bdUse(a, k) {                                     // 主機
  const q = bdNear(a); if (!q || (k && k !== q)) return false;
  if (q === 'in') { bdSeat(a); hintA(a, `上${CUR_MAP === 'beian' || CUR_MAP === 'tuichao' ? '船' : CUR_MAP === 'shenting' ? '艇' : '車'}了 — 等大家到齊就出發,在上面可以掩護隊友`, 2.4); return true; }
  const D = bdDef(), g = ZM.truck.position; a.zBd = 0; a.zBl = null; a.bdOff = game.time + 4; a.bdIn = 0;
  a.pos.set(g.x + D.off[0], ZM.pts[ZM.pts.length - 1].y + 0.02, g.z + D.off[1]); a.vel.set(0, 0, 0); a.tp = (a.tp | 0) + 1; return true;
}
const bdKey = p => { const k = bdNear(p); if (NET.client) NET.send({ t: 'zbd', k }); else bdUse(p, k); };
function bdHost() {
  if (!bdReady() || game.state !== 'live') return; const t = game.time, H = ZM.heli, on = bdList().length;
  const P = ZM.pts[ZM.pts.length - 1];
  for (const a of zmSv()) {
    if (!a.alive || a.zCaged) { a.zBd = 0; continue; } if (a.zBd) continue;
    const d = bdDist(a);
    if (a.downed) {                                        // 倒在車邊:車上的人把他拉上來
      if (on && d < BD_PULL && !a.zmPin && !a.revivedBy) { if (!a.bdIn) a.bdIn = t; else if (t - a.bdIn > 1.8) { bdSeat(a); const m = a.name + ' 被拉上' + bdDef().name; HUD.hint(m, 2); NET.ev({ t: 'hi', s: m, d: 2 }); } } else a.bdIn = 0; continue;
    }
    if (a.zmPin || a.zHeal || a.reviving) { a.bdIn = 0; continue; }
    if (a.isBot && t > H.t0 + zmLandT() + 15 && !(a.curGoal && a.curGoal.revive)) { bdSeat(a); continue; }   // 電腦被纏住走不過來:直接算趕上
    // 碰到車身就上車;站在黃圈裡沒按 E 的,等一下也會被叫上車
    const lim = d < 0.62 ? 0.3 : !a.isBot && Math.hypot(a.pos.x - P.x, a.pos.z - P.z) < 5.5 ? 9 : 0;
    if (!lim || t < (a.bdOff || 0)) { a.bdIn = 0; continue; }
    if (!a.bdIn) a.bdIn = t; else if (t - a.bdIn > lim && !bdUse(a, 'in')) bdSeat(a);   // 黃圈比按 E 的距離大一點:圈裡的一樣上得去
  }
}
// 立刻要走的時候 (第十二章倒數歸零):還在車邊、黃圈裡的全部帶上
function bdLast() { if (!bdOn()) return; const P = ZM.pts[ZM.pts.length - 1], on = bdList().length; for (const a of zmSv()) if (zmUp(a) && !a.zBd && (zmStanding(a) || on) && (bdDist(a) < BD_R || Math.hypot(a.pos.x - P.x, a.pos.z - P.z) < 5.5)) { if (a.zmPin) continue; bdSeat(a); } }

function bdBot(b) {
  const t = game.time, H = ZM.heli, P = ZM.pts[ZM.pts.length - 1]; if (b.downed || b.zmPin || ZM.stage < ZM.pts.length - 1) return false;
  const go = (x, z) => { if (!b.curGoal || !b.curGoal.bd || (!b.path && t > (b.zxRe || 0))) { b.zxRe = t + 1; b.curGoal = { p: [x, z], bd: 1, zxRun: 1 }; setBotGoal(b, x, z); } return true; };
  if (!bdReady()) { if (H || (ZM.finEnd && ZM.finEnd - t < 9 && !(b.curGoal && b.curGoal.revive) && Math.hypot(b.pos.x - P.x, b.pos.z - P.z) > 9)) return go(P.x + (b.nid % 3 - 1) * 1.6, P.z + (b.nid % 2 ? 1 : -1)); return false; }
  // 有人倒在外面:還沒上車的電腦先去救;全都上車了就派最近的下去
  {
    const v = zmSv().find(o => o !== b && zmUp(o) && o.downed && bdDist(o) >= BD_PULL && !(o.revivedBy && o.revivedBy !== b));
    if (v) { if (!b.zBd) return false; const st = zmSv().filter(s => s.isBot && zmStanding(s)); if (!st.some(s => !s.zBd) && st.sort((p, q) => Math.hypot(p.pos.x - v.pos.x, p.pos.z - v.pos.z) - Math.hypot(q.pos.x - v.pos.x, q.pos.z - v.pos.z))[0] === b) { bdUse(b, 'out'); return false; } }
  }
  if (b.zBd) { b.curGoal = null; b.path = null; b.holdUntil = t + 0.6; b.holdYaw = Math.sin(t * 0.4 + b.nid) * 1.1; return true; }
  if (bdDist(b) < BD_R - 0.4) { bdUse(b, 'in'); return true; }
  return go(P.x + (b.nid % 3 - 1) * 1.4, P.z + 0.6);
}
// 每格 (主機 + 客人):跟著車子走
function bdVis() { if (!bdOn() || ZM.outro) return; for (const a of actors) if (a.zBd) { if (!a.alive) { a.zBd = 0; continue; } if (a !== player && NET.client && a.zBn) { a.zBl.x += (a.zBn.x - a.zBl.x) * 0.2; a.zBl.z += (a.zBn.z - a.zBl.z) * 0.2; } bdPlace(a); if (a.model && a !== player) a.model.position.copy(a.pos); } }
function bdHudBits(p, bits) {
  if (!bdReady()) return; const k = bdNear(p), n = bdDef().name;
  if (k === 'in') bits.unshift(`<b style="color:#9fe86a">按 E 上${n}</b>`); else if (k === 'out') bits.push(`<b style="color:#9fe86a">已上${n}</b> · 等隊友到齊 · E 下${n === '船' ? '船' : n === '深潛艇' ? '艇' : '車'}`); else if (p.alive && !p.downed) bits.unshift(`<b style="color:#9fe86a">${n}在 ${Math.round(bdDist(p))} 公尺外 — 走到旁邊就會上去</b>`);
}
const bdNet = () => bdOn() ? bdList().map(a => [a.nid, r2n(a.zBl.x), r2n(a.zBl.z)]) : 0;
function bdFromNet(X) {
  if (!X || !bdOn()) return; const on = new Set();
  for (const [id, x, z] of X) { const a = actors[id]; if (!a) continue; on.add(a); if (!a.zBd || !a.zBl) a.zBl = { x, z }; a.zBd = 1; a.zBn = { x, z }; }
  for (const a of actors) if (a.zBd && !on.has(a)) { a.zBd = 0; a.zBl = a.zBn = null; }
}
function bdNetIn(a, d) { if (d.t !== 'zbd') return false; bdUse(a, d.k === 'out' ? 'out' : 'in'); return true; }
