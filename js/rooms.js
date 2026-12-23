'use strict';
// ======================================================================
//  公開房間列表與中繼 (伺服器程式在 server/worker.js)
//   · 開房的人勾了「公開」就每 20 秒登記一次;關房或關網頁就下架
//   · 連線前先拿一組會過期的中繼金鑰:能直連就直連,不行才走中繼
//   · 小服務沒設定或連不到時,照舊只用代碼與直連
// ======================================================================
const ROOMS = {
  api: 'https://desert-ops-rooms.desert-ops-play.workers.dev',   // 小服務網址;空白 = 列表與中繼都停用
  key: '', list: [], state: '', beat: 0, iceT: 0, ice: null, listed: '', busy: false,
  get on() { return !!this.api; },
  get pub() { const c = $('netPub'); return !!c && c.checked; },
  async call(path, body, ms = 5000) {
    const ac = new AbortController(), to = setTimeout(() => ac.abort(), ms);
    try { const r = await fetch(this.api + path, body ? { method: 'POST', body: JSON.stringify(body), signal: ac.signal } : { signal: ac.signal }); const d = await r.json(); d.status = r.status; return d; } finally { clearTimeout(to); }
  },

  // ---------- 中繼 ----------
  async peerOpt() {
    const base = PEER_OPT.config.iceServers;
    if (this.on && (!this.ice || Date.now() - this.iceT > 3 * 36e5)) {
      try { const d = await this.call('/ice', null, 4000); if (d.iceServers) { this.ice = d.iceServers.map(s => Object.assign({}, s, { urls: [].concat(s.urls).filter(u => !/:53(\?|$)/.test(u)) })).filter(s => s.urls.length); this.iceT = Date.now(); } else console.warn('中繼金鑰', d.error); }
      catch (e) { console.warn('中繼服務沒有回應,只用直連'); }
    }
    return Object.assign({}, PEER_OPT, { config: { iceServers: this.ice ? base.concat(this.ice) : base } });
  },
  // 這條連線走直連還是中繼
  async via(conn) {
    try { const st = await conn.peerConnection.getStats(); let pair = null; st.forEach(r => { if (r.type === 'transport' && r.selectedCandidatePairId) pair = st.get(r.selectedCandidatePairId); }); if (!pair) st.forEach(r => { if (r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded') pair = r; });
      if (!pair) return ''; const l = st.get(pair.localCandidateId), m = st.get(pair.remoteCandidateId); return (l && l.candidateType === 'relay') || (m && m.candidateType === 'relay') ? '中繼' : '直連'; } catch (e) { return ''; }
  },

  // ---------- 主機:登記 ----------
  // 每秒叫一次
  tick() {
    if (!this.on || !NET.host) return;
    const now = Date.now();
    if (this.ice && now - this.iceT > 3 * 36e5 && !this.busy) { this.busy = true; const p = NET.peer; this.peerOpt().then(o => { if (p) p.options.config = o.config; if (now - this.iceT > 3 * 36e5) this.iceT = now - 3 * 36e5 + 3e5; }).finally(() => { this.busy = false; }); }
    if (!this.pub) { if (this.listed) this.unlist(); return; }
    const d = this.info(), sig = JSON.stringify(d);
    if (now - this.beat < (sig !== this.sig ? 3000 : 20000)) return;
    this.beat = now; this.sig = sig; const code = NET.code; this.listed = code;
    this.call('/room', d).then(r => { if (NET.host && NET.code === code) { const bad = !r.ok; if (bad !== this.bad) { this.bad = bad; if (bad) HUDless('房間列表暫時登記不上,朋友仍可用代碼加入'); } } if (!NET.host || NET.code !== code || !this.pub) this.drop(code, d.key); }).catch(() => { this.sig = ''; });
  },
  info() {
    const S = NET.settingsText(), n = NET.members.length + 1, zm = !!S.zm;
    return { code: NET.code, key: this.key, name: NET.name, mode: S.mode || '', info: S.zm || S.map || '', diff: S.diff || '', n, max: zm ? ZM_MAXP : 10, ing: inGame() ? 1 : 0, ver: NET.VER };
  },
  newKey() { this.key = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); this.beat = 0; this.sig = ''; this.bad = false; },
  drop(code, key = this.key) { try { fetch(this.api + '/close', { method: 'POST', body: JSON.stringify({ code, key }), keepalive: true }).catch(() => {}); } catch (e) { /* 忽略 */ } },
  unlist() { if (this.listed) this.drop(this.listed); this.listed = ''; this.beat = 0; this.sig = ''; },

  // ---------- 列表 ----------
  shown() { const m = $('menu'); return this.on && !NET.active && !document.hidden && m && !m.classList.contains('hide') && m.style.display !== 'none'; },
  async refresh() {
    if (!this.on || this.loading) return; this.loading = true; $('roomRe').disabled = true;
    try { const d = await this.call('/rooms'); if (!Array.isArray(d.rooms)) throw 0; this.list = d.rooms; this.state = 'ok'; } catch (e) { this.state = 'err'; }
    this.loading = false; $('roomRe').disabled = false; this.draw();
  },
  draw() {
    const el = $('roomList'); if (!el) return;
    $('roomBox').classList.toggle('hide', !this.on || NET.active); $('netPubL').classList.toggle('hide', !this.on || NET.client);
    if (this.state === 'err') { el.innerHTML = '<div class="roomNone">讀不到房間列表,請按重新整理,或用代碼加入</div>'; return; }
    if (!this.list.length) { el.innerHTML = '<div class="roomNone">' + (this.state ? '目前沒有公開的房間,開一間吧' : '讀取中…') + '</div>'; return; }
    const no = r => r.ver !== NET.VER || r.n >= r.max ? 1 : 0;
    el.replaceChildren(...this.list.slice().sort((a, b) => no(a) - no(b)).map(r => {
      const old = r.ver !== NET.VER, full = r.n >= r.max, b = document.createElement('button'); b.type = 'button'; b.className = 'roomRow'; b.disabled = old || full;
      b.innerHTML = `<span><b>${esc(r.name)} 的房間</b><small>${esc([r.mode, r.info, r.diff].filter(Boolean).join(' · '))}</small></span><span class="roomN">${r.n | 0} / ${r.max | 0}<small>${old ? '版本不同' : full ? '已滿' : r.ing ? '進行中' : '等待中'}</small></span>`;
      b.onclick = () => { $('netCode').value = r.code; NET.joinRoom(r.code); }; return b;
    }));
  },
  init() {
    const c = $('netPub'); try { c.checked = localStorage.getItem('dust15pub') !== '0'; } catch (e) { /* 忽略 */ }
    c.onchange = () => { try { localStorage.setItem('dust15pub', c.checked ? '1' : '0'); } catch (e) { /* 忽略 */ } this.beat = 0; this.tick(); };
    $('roomRe').onclick = () => this.refresh(); addEventListener('pagehide', () => this.unlist());
    let last = 0; setInterval(() => { if (this.shown() && Date.now() - last > 10000) { last = Date.now(); this.refresh(); } }, 1000);
    this.draw();
  },
};
const HUDless = s => { if (inGame()) HUD.hint(s, 4); else console.warn(s); };
