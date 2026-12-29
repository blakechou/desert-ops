'use strict';
// ======================================================================
//  自訂快捷鍵:最先載入,在其他程式看到按鍵之前,把玩家自己設定的鍵換成遊戲認得的預設鍵
//  滑鼠中鍵與側鍵也能綁 (轉成 Mouse1 / Mouse3 / Mouse4)
// ======================================================================
const KB = {
  // [代號, 名稱, 遊戲內部用的鍵, 預設鍵…]
  LIST: [
    ['移動', [['fw', '前進', 'KeyW', 'KeyW'], ['bk', '後退', 'KeyS', 'KeyS'], ['lf', '往左', 'KeyA', 'KeyA'], ['rt', '往右', 'KeyD', 'KeyD'], ['jump', '跳躍 / 跳傘', 'Space', 'Space'], ['duck', '蹲下', 'KeyC', 'KeyC', 'ControlLeft'], ['walk', '靜步走', 'ShiftLeft', 'ShiftLeft', 'ShiftRight']]],
    ['戰鬥', [['rl', '換彈', 'KeyR', 'KeyR'], ['s1', '主武器', 'Digit1', 'Digit1'], ['s2', '手槍', 'Digit2', 'Digit2'], ['s3', '刀', 'Digit3', 'Digit3'], ['s4', '投擲物', 'Digit4', 'Digit4'], ['s5', 'C4', 'Digit5', 'Digit5'], ['last', '上一把武器', 'KeyQ', 'KeyQ'], ['drop', '丟棄武器', 'KeyG', 'KeyG'], ['shove', '推開殭屍 / 無線電 3', 'KeyV', 'KeyV']]],
    ['動作', [['use', '使用 / 撿東西 / 救人', 'KeyE', 'KeyE'], ['heal', '急救包', 'KeyH', 'KeyH'], ['adr', '腎上腺素', 'KeyT', 'KeyT'], ['car', '手電筒 / 上下車', 'KeyF', 'KeyF'], ['nvg', '夜視鏡', 'KeyN', 'KeyN'], ['buy', '購買選單 / 呼叫空襲', 'KeyB', 'KeyB'], ['am1', '買主武器子彈', 'Comma', 'Comma'], ['am2', '買手槍子彈', 'Period', 'Period']]],
    ['溝通與畫面', [['talk', '按住說話 (語音)', 'VoiceTalk', 'KeyK'], ['chat', '打字聊天', 'Enter', 'Enter', 'KeyY'], ['tchat', '隊伍聊天', 'KeyU', 'KeyU'], ['ra1', '無線電 1', 'KeyZ', 'KeyZ'], ['ra2', '無線電 2', 'KeyX', 'KeyX'], ['map', '大地圖', 'KeyM', 'KeyM'], ['score', '計分板', 'Tab', 'Tab'], ['vold', '音量變小', 'Minus', 'Minus'], ['volu', '音量變大', 'Equal', 'Equal']]],
  ],
  BAN: /^(Escape|F\d+|Meta|Alt|ContextMenu|PrintScreen|CapsLock|Unbound)/,
  bind: {}, map: {}, held: {}, cap: null, custom: false,
  all() { return this.LIST.flatMap(g => g[1]); },
  def() { const o = {}; for (const a of this.all()) o[a[0]] = [a[3], a[4] || '']; return o; },
  load() {
    this.bind = this.def();
    try { const s = JSON.parse(localStorage.getItem('dust15keys') || '{}'); for (const k in this.bind) if (Array.isArray(s[k])) this.bind[k] = [0, 1].map(i => typeof s[k][i] === 'string' && !this.BAN.test(s[k][i]) ? s[k][i].slice(0, 24) : ''); } catch (e) { /* 用預設值 */ }
    this.build();
  },
  build() {
    this.map = {}; for (const a of this.all()) for (const c of this.bind[a[0]]) if (c) this.map[c] = a[2];
    this.canon = new Set(this.all().map(a => a[2])); this.custom = JSON.stringify(this.bind) !== JSON.stringify(this.def());
  },
  save() { this.build(); try { localStorage.setItem('dust15keys', JSON.stringify(this.bind)); } catch (e) { /* 忽略 */ } this.help(); this.watch(); },
  name(c) {
    const N = { Space: '空白鍵', Enter: 'Enter', Tab: 'Tab', ShiftLeft: '左 Shift', ShiftRight: '右 Shift', ControlLeft: '左 Ctrl', ControlRight: '右 Ctrl', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`', Backspace: '退格', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Mouse1: '滑鼠中鍵', Mouse3: '滑鼠側鍵 1', Mouse4: '滑鼠側鍵 2' };
    return !c ? '未設定' : N[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, '數字鍵盤 ');
  },
  // 遊戲內部的鍵 → 玩家目前設定的鍵名
  label(canon) { const a = this.all().find(x => x[2] === canon); if (!a) return this.name(canon); const b = this.bind[a[0]]; return this.name(b[0] || b[1]); },
  typing() { const f = document.activeElement; return !!f && (f.tagName === 'TEXTAREA' || f.tagName === 'INPUT' && !/^(range|checkbox|file|button)$/.test(f.type)); },
  // 選單開著或陣亡時,數字鍵固定用來選項目
  digits() { try { return inGame() && (BuyUI.open || RadioUI.open || !!player && !player.alive); } catch (e) { return false; } },
  to(c) { if (/^Digit/.test(c) && this.digits()) return c; return this.map[c] || (this.canon.has(c) ? 'Unbound' : c); },
  key(e) {
    if (this.cap && e.type === 'keydown') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.captured(e.code); return; }
    if (e.type === 'keydown' && e.code === 'Escape') for (const [id, fn] of [['keyBox', () => this.close()], ['voiceDlg', () => VOICE.hide()]]) if (!document.getElementById(id).classList.contains('hide')) { e.preventDefault(); e.stopImmediatePropagation(); fn(); return; }
    let c;
    if (e.type === 'keyup') { c = this.held[e.code]; delete this.held[e.code]; if (!c) c = this.typing() ? e.code : this.to(e.code); }
    else { if (this.typing()) return; c = this.held[e.code] || (this.held[e.code] = this.to(e.code)); }
    if (c !== e.code) { if (e.code === 'Tab' || e.code === 'Space') e.preventDefault(); Object.defineProperty(e, 'code', { value: c }); }
  },
  mouse(e) {
    if (e.button !== 1 && e.button !== 3 && e.button !== 4) return;
    const c = 'Mouse' + e.button, d = e.type === 'mousedown'; if (this.cap && d) { e.preventDefault(); this.captured(c); return; }
    if (!this.map[c]) return; e.preventDefault(); if (e.type !== 'auxclick') dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, bubbles: true, cancelable: true }));
  },

  // ---------------- 設定視窗 ----------------
  open() { const el = document.getElementById('keyBox'); this.note(''); this.draw(); el.classList.remove('hide'); },
  close() { this.cap = null; document.getElementById('keyBox').classList.add('hide'); },
  note(s) { document.getElementById('keyNote').textContent = s || '點一下按鍵,再按你想用的新鍵。滑鼠中鍵和側鍵也可以。按 Esc 取消,按 Delete 清空。'; },
  draw() {
    document.getElementById('keyList').innerHTML = this.LIST.map(g => `<section><h3>${g[0]}</h3>${g[1].map(a => `<div class="kr"><span>${a[1]}</span>${[0, 1].map(i => { const on = this.cap && this.cap[0] === a[0] && this.cap[1] === i, v = this.bind[a[0]][i]; return `<button type="button" data-a="${a[0]}" data-i="${i}" class="${on ? 'cap' : v ? '' : 'nil'}" aria-label="${a[1]} ${i ? '第二個按鍵' : '按鍵'}">${on ? '請按鍵…' : v ? this.name(v).replace('<', '&lt;') : '—'}</button>`; }).join('')}</div>`).join('')}</section>`).join('');
  },
  captured(c) {
    const [id, i] = this.cap; this.cap = null;
    if (c === 'Escape') { this.note(''); this.draw(); return; }
    if (c === 'Delete') { this.bind[id][i] = ''; this.save(); this.note('已清空。'); this.draw(); return; }
    if (this.BAN.test(c) || !c) { this.note('這個鍵被瀏覽器或系統保留,請換一個。'); this.draw(); return; }
    // 這個鍵已經有人用:兩邊互換,不會有動作突然沒有按鍵
    const old = this.bind[id][i]; let took = null; if (old === c) { this.note(''); this.draw(); return; }
    for (const a of this.all()) for (const j of [0, 1]) if (this.bind[a[0]][j] === c) { this.bind[a[0]][j] = a[0] === id ? '' : old; if (a[0] !== id) took = a; }
    this.bind[id][i] = c; this.save();
    this.note(!took ? `已設定為「${this.name(c)}」。` : `「${this.name(c)}」原本是「${took[1]}」${old ? `,已互換:「${took[1]}」改用「${this.name(old)}」。` : this.bind[took[0]].some(Boolean) ? ',已改給這個動作。' : `,已改給這個動作。「${took[1]}」現在沒有按鍵,記得補設。`}`); this.draw();
  },
  // 選單的操作說明跟著設定走
  help() {
    const el = document.getElementById('keyHelp'); if (!el) return; const L = c => this.label(c).replace('<', '&lt;');
    el.innerHTML = [[`${L('KeyW')} ${L('KeyA')} ${L('KeyS')} ${L('KeyD')}`, '移動'], ['滑鼠', '瞄準'], ['左鍵', '開火'], ['右鍵', '開鏡 / 滅音器'], ['滾輪', '切換武器']].concat(this.all().slice(4).map(a => [L(a[2]), a[1]]), [['Esc', '暫停']]).map(x => `<div><b>${x[0]}</b>${x[1]}</div>`).join('');
  },

  // ---------------- 畫面上的「按 E」提示跟著換 ----------------
  ROOTS: ['hint', 'centerMsg', 'subMsg', 'usePrompt', 'warBar', 'brInfo', 'zmUse', 'zmBar', 'zmTitle', 'gmBar', 'deadInfo', 'brMap', 'buyMenu', 'progress'],
  seen: new WeakMap(), obs: new Map(),
  sub(k) { const c = 'Key' + k; return this.canon.has(c) ? this.label(c) : k; },
  text(n) {
    if (this.seen.get(n) === n.data) return; let s = n.data; const p = n.parentNode, b = p && /^(B|KBD)$/.test(p.tagName) && /^[A-Z]$/.test(s.trim());
    if (b && (p.tagName === 'KBD' || /按住?\s*$/.test((p.previousSibling && p.previousSibling.textContent) || ''))) s = this.sub(s.trim());
    else s = s.replace(/(按住?\s*)([A-Z])(?![A-Za-z0-9])/g, (m, a, k) => a + this.sub(k)).replace(/([·(（]\s*|^\s*)([A-Z])(?=\s+(?:下車|上車|離開|放下|關閉|煞車|取消))/g, (m, a, k) => a + this.sub(k)).replace(/\(([BEFHM])\)/g, (m, k) => '(' + this.sub(k) + ')');
    if (s !== n.data) n.data = s; this.seen.set(n, s);
  },
  scan(el) { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); while (w.nextNode()) this.text(w.currentNode); },
  watch() {
    for (const id of this.ROOTS) {
      const el = document.getElementById(id); if (!this.custom || !el || this.obs.has(id)) continue;
      const o = new MutationObserver(() => { if (!this.custom) return; this.scan(el); o.takeRecords(); }); o.observe(el, { childList: true, subtree: true, characterData: true }); this.obs.set(id, o); this.scan(el);
    }
  },
  init() {
    this.load();
    for (const t of ['keydown', 'keyup']) addEventListener(t, e => this.key(e), true);
    for (const t of ['mousedown', 'mouseup', 'auxclick']) addEventListener(t, e => this.mouse(e), true);
    addEventListener('blur', () => { this.held = {}; });
    const $ = id => document.getElementById(id);
    $('keyList').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; b.blur(); this.cap = [b.dataset.a, +b.dataset.i]; this.note('請按下新的按鍵…'); this.draw(); });
    $('keyReset').onclick = () => { this.cap = null; this.bind = this.def(); this.save(); this.note('已全部恢復預設。'); this.draw(); };
    $('keyDone').onclick = () => this.close(); for (const id of ['keyOpen', 'keyOpen2']) $(id).onclick = () => this.open();
    this.help(); this.watch(); setInterval(() => this.watch(), 1500);
  },
};
KB.init();
