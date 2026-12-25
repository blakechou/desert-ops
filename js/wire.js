// ======================================================================
//  連線傳輸:兩條路
//   快:位置、角度 — 掉了就跳過,不補送、不排隊 (下一筆馬上就來),一次掉包不會讓大家停住
//   穩:其他狀態與事件 — 保證送到、照順序,而且只送和上次不同的部分
// ======================================================================
const WIRE = {
  // ---------- 不補送的通道:兩邊用同一個編號各開一半,不需要另外協商 ----------
  lane(c, on) {
    try {
      const ch = c.peerConnection.createDataChannel('fast', { negotiated: true, id: 200, ordered: false, maxRetransmits: 0 });
      ch.binaryType = 'arraybuffer'; ch.onmessage = e => { try { on(e.data); } catch (x) { console.error(x); } }; ch.onerror = () => {};
      return ch;
    } catch (e) { return null; }
  },
  up(ch) { return !!ch && ch.readyState === 'open'; },
  // 塞車時寧可跳過這一筆,也不要排隊送舊位置
  push(ch, data) { if (ch.bufferedAmount > 12000) return; try { ch.send(data); } catch (e) { /* 忽略 */ } },
  b64(buf) { let s = ''; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s); },
  unb64(s) { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b.buffer; },

  // ---------- 差異:一樣就回傳 undefined;{ $: 改到的欄位, d: 拿掉的欄位 } ----------
  diff(a, b) {
    if (a === b) return undefined;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return b;
    const arr = Array.isArray(b); if (arr && a.length !== b.length) return b;
    let o = null, n = 0, d = null;
    for (const k in b) { const r = k in a ? this.diff(a[k], b[k]) : b[k]; if (r !== undefined) { (o || (o = {}))[k] = r; n++; } }
    if (!arr) for (const k in a) if (!(k in b)) (d || (d = [])).push(k);
    if (!o && !d) return undefined;
    if (arr && (b.length <= 3 || n > b.length * 0.7)) return b;
    return d ? { $: o || {}, d } : { $: o };
  },
  patch(a, p) {
    if (!p || typeof p !== 'object' || !p.$) return p;
    const o = Array.isArray(a) ? a.slice() : Object.assign({}, a);
    for (const k in p.$) o[k] = this.patch(o[k], p.$[k]);
    if (p.d) for (const k of p.d) delete o[k];
    return o;
  },

  // ---------- 位置封包:每人 12 位元組 ----------
  // 位置 [x, y, z, 左右角, 俯仰角, 蹲/著地/換彈, 次別];次別在重生、傳送時加一,避免把舊位置接到新位置
  row(a) {
    const k = (a.tp | 0) * 2 + (a.alive ? 1 : 0); if (a._wk !== k) { a._wk = k; a._we = ((a._we | 0) + 1) & 255; }
    const q = (v, m, lim) => Math.max(-lim, Math.min(lim, Math.round(v * m)));
    let y = a.yaw % TAU; if (y < 0) y += TAU;
    return [q(a.pos.x, 32, 32767), q(a.pos.y, 64, 32767), q(a.pos.z, 32, 32767), Math.round(y / TAU * 65535) & 65535, q(a.pitch, 80, 127), (a.crouch ? 2 : 0) | (a.onGround ? 4 : 0) | (a.reloading ? 8 : 0), a._we];
  },
  un(r) { return [r[0] / 32, r[1] / 64, r[2] / 32, r[3] / 65535 * TAU, r[4] / 80, r[5], r[6]]; },
  pack(q, gt, ht, rows, tail) {
    const T = tail ? new TextEncoder().encode(tail) : null, buf = new ArrayBuffer(22 + rows.length * 12 + (T ? T.length : 0)), v = new DataView(buf); let o = 0;
    v.setUint32(o, q); o += 4; v.setFloat64(o, gt); o += 8; v.setFloat64(o, ht); o += 8; v.setUint16(o, rows.length); o += 2;
    for (const [i, r] of rows) { v.setUint8(o, i); v.setInt16(o + 1, r[0]); v.setInt16(o + 3, r[1]); v.setInt16(o + 5, r[2]); v.setUint16(o + 7, r[3]); v.setInt8(o + 9, r[4]); v.setUint8(o + 10, r[5]); v.setUint8(o + 11, r[6]); o += 12; }
    if (T) new Uint8Array(buf).set(T, o);
    return buf;
  },
  unpack(buf) {
    const v = new DataView(buf), n = v.getUint16(20), rows = []; let o = 22;
    for (let k = 0; k < n; k++, o += 12) rows.push([v.getUint8(o), [v.getInt16(o + 1), v.getInt16(o + 3), v.getInt16(o + 5), v.getUint16(o + 7), v.getInt8(o + 9), v.getUint8(o + 10), v.getUint8(o + 11)]]);
    return { q: v.getUint32(0), gt: v.getFloat64(4), ht: v.getFloat64(12), rows, tail: o < buf.byteLength ? JSON.parse(new TextDecoder().decode(new Uint8Array(buf, o))) : null };
  },
  // 車子每格都在變的欄位 (位置、角度、速度、砲塔、裝填倒數)
  VM: [1, 2, 3, 4, 5, 6, 7, 8, 13, 14, 15],

  // ---------- 主機:有動的才送,停下來後多送兩次以防掉包,另外每半秒輪流補一次 ----------
  H: { rows: [], at: [], veh: {}, vat: {} },
  collect(tick, V) {
    const H = this.H, out = [], v = [];
    actors.forEach((a, i) => {
      if (i > 255) return; const r = this.row(a), p = H.rows[i]; H.rows[i] = r;
      if (!p || r.some((x, k) => x !== p[k])) H.at[i] = tick;
      if (tick - H.at[i] < 3 || (tick + i) % 10 === 0) out.push([i, r]);
    });
    H.rows.length = actors.length;
    for (const r of V || []) { const m = this.VM.map(k => r[k]), s = m.join(); if (H.veh[r[0]] !== s) { H.veh[r[0]] = s; H.vat[r[0]] = tick; } if (tick - H.vat[r[0]] < 3 || (tick + r[0]) % 10 === 0) v.push([r[0], ...m]); }
    return [out, v];
  },

  // ---------- 載入畫面 ----------
  bar(txt, k) {
    let el = $('netLoad');
    if (!el) {
      el = document.createElement('div'); el.id = 'netLoad'; el.setAttribute('role', 'status');
      el.style.cssText = 'position:fixed;inset:0;z-index:90;background:#0b0d0f;color:#e9e6df;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font-size:16px;padding:24px;text-align:center';
      el.innerHTML = '<b style="font-size:24px;letter-spacing:2px">正在進入房間</b><span></span><div style="width:min(420px,72vw);height:4px;background:rgba(255,255,255,.16)"><i style="display:block;height:100%;width:0;background:#e9e6df"></i></div>';
      document.body.appendChild(el);
    }
    el.style.display = txt ? 'flex' : 'none'; if (!txt) return;
    el.querySelector('span').textContent = txt + ' ' + k + '%'; el.querySelector('i').style.width = k + '%';
  },
  // 讓瀏覽器有機會把畫面畫出來、把訊息送出去;分頁在背景時不會有 rAF,用計時器保底
  breathe() { return new Promise(r => { let done = 0; const f = () => { if (!done) { done = 1; r(); } }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 120); }); },
};
