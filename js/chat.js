'use strict';
// ======================================================================
//  打字聊天:Enter / Y 對所有人、U 只給隊友;連線房間裡也能聊
//  主機轉發:客人送 cm → 主機檢查長度與頻率 → 發給該看到的人 (包含發話者自己)
//  這個檔案要最先載入:打字時先攔下按鍵,才不會邊打字邊移動、換槍
// ======================================================================
const CHAT = {
  MAX: 100, on: false, team: false, wasLocked: false,
  clean(s) { return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, this.MAX); },
  can() { return inGame() && !this.on && !!player && (NET.active || !game.paused) && !(isZm() && zmCine()); },
  open(team) {
    if (!this.can()) return false;
    this.on = true; this.team = !!team && game.mode !== 'zm'; this.wasLocked = locked();
    for (const k in keys) keys[k] = false; mouse.left = mouse.right = false;
    BuyUI.close(); RadioUI.close();
    $('chatTo').textContent = this.team ? '隊伍' : '全部';
    const el = $('chatIn'); el.value = ''; $('chatBox').classList.remove('hide'); el.focus();
    return true;
  },
  close() { if (!this.on) return; this.on = false; $('chatBox').classList.add('hide'); $('chatIn').blur(); },
  send(text, team) {
    const s = this.clean(text); if (!s) return;
    if (NET.client) NET.send({ t: 'cm', s, q: team ? 1 : 0 });
    else this.relay(NET.host ? NET.name : (player && player.name) || '你', player && inGame() ? player.team : optVal('team'), s, team);
  },
  // 主機 / 單機:顯示並轉發
  relay(name, team, s, only) {
    const mine = player && inGame() ? player.team : optVal('team');
    if (!only || mine === team) this.show(name, team, s, only);
    if (NET.host) for (const m of NET.members) if (!only || (m.actor ? m.actor.team : m.team) === team) NET.sendTo(m.conn, { t: 'cm', n: name, tm: team, s, q: only ? 1 : 0 });
  },
  // 主機收到客人的訊息:5 秒內最多 5 則
  fromMember(m, d) {
    const t = performance.now(), L = m.chatT = (m.chatT || []).filter(x => t - x < 5000);
    if (L.length >= 5) return;
    const s = this.clean(d.s); if (!s) return;
    L.push(t); this.relay(m.name, m.actor ? m.actor.team : m.team, s, !!d.q);
  },
  // 電腦隊友回報 (合作解謎用),只由主機產生
  bot(b, s) { if (!NET.client) this.relay(b.name, b.team, s, false); },
  show(name, team, s, only) {
    const tm = team === 'T' ? 'T' : 'CT', html = `${only ? '<span class="chTm">(隊伍)</span> ' : ''}<span class="c${tm}">${esc(name)}</span>:${esc(s)}`;
    const el = document.createElement('div'); el.className = 'say'; el.innerHTML = html;
    $('chat').appendChild(el); setTimeout(() => el.remove(), 14000);
    while ($('chat').children.length > 7) $('chat').firstChild.remove();
    const L = $('lobChatLog'); if (L) { const r = document.createElement('div'); r.innerHTML = html; L.appendChild(r); while (L.children.length > 40) L.firstChild.remove(); L.scrollTop = L.scrollHeight; }
    if (typeof Snd !== 'undefined' && inGame()) Snd.play('pin', { vol: 0.25, rate: 1.5, rev: 0 });
  },
  init() {
    const $ = id => document.getElementById(id);   // core.js 還沒載入
    const el = $('chatIn'), lob = $('lobChatIn');
    el.addEventListener('blur', () => { if (this.on) this.close(); });
    document.addEventListener('pointerlockchange', () => { if (this.on && this.wasLocked && !locked()) this.close(); });
    // 選字中的 Enter 是在確認注音 / 拼音,不能當成送出
    const ime = e => e.isComposing || e.keyCode === 229;
    addEventListener('keydown', e => {
      if (this.on) {
        e.stopImmediatePropagation();
        if (ime(e)) return;
        if (e.key === 'Enter') { e.preventDefault(); const s = el.value, q = this.team; this.close(); this.send(s, q); }
        else if (e.key === 'Escape') { e.preventDefault(); this.close(); }
        else if (e.key === 'Tab') e.preventDefault();
        return;
      }
      const f = document.activeElement; if (f && (f.tagName === 'INPUT' || f.tagName === 'TEXTAREA')) {
        if (f === lob) { e.stopImmediatePropagation(); if (e.key === 'Enter' && !ime(e)) { e.preventDefault(); this.send(lob.value, false); lob.value = ''; } }
        return;
      }
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Enter' || e.code === 'KeyY' || e.code === 'KeyU') { if (this.open(e.code === 'KeyU')) { e.preventDefault(); e.stopImmediatePropagation(); } }
    }, true);
    addEventListener('keyup', e => { if (this.on) e.stopImmediatePropagation(); }, true);
    $('lobChatGo').onclick = () => { this.send(lob.value, false); lob.value = ''; lob.focus(); };
  },
};
CHAT.init();
