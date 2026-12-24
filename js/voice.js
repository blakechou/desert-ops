'use strict';
// ======================================================================
//  多人語音:每位客人只跟房主建立一條聲音連線,房主幫每個人混音後送回去
//  · 能進房間就能講話,客人之間不必互相連線
//  · 對戰時只聽得到隊友 (吃雞是同小隊),房主可以改成所有人;房間裡與屍潮求生所有人互通
//  · 沒開麥克風也聽得到別人;每個人可以各自把某人靜音
// ======================================================================
const VOICE = {
  mode: 'ptt', vol: 1, open: false, asked: false, talkKey: false, tgl: false, talk: [], mute: new Set(), all: false,
  ctx: null, mic: null, micSrc: null, gate: null, out: null, me: null, call: null, tries: 0, on: false, err: '',
  load() { try { const s = JSON.parse(localStorage.getItem('dust15voice') || '{}'); if (['ptt', 'open'].includes(s.mode)) this.mode = s.mode; if (s.vol >= 0 && s.vol <= 2) this.vol = +s.vol; this.all = !!s.all; this.want = !!s.want; } catch (e) { /* 忽略 */ } },
  save() { try { localStorage.setItem('dust15voice', JSON.stringify({ mode: this.mode, vol: this.vol, all: this.all, want: this.want })); } catch (e) { /* 忽略 */ } },
  // ---------------- 聲音元件 ----------------
  audio() {
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; this.ctx = new C();
      this.gate = this.ctx.createGain(); this.gate.gain.value = 0; this.an = this.ctx.createAnalyser(); this.an.fftSize = 512; this.pre = this.ctx.createAnalyser(); this.pre.fftSize = 512; this.pre.connect(this.gate); this.gate.connect(this.an);
      this.out = this.ctx.createMediaStreamDestination(); this.gate.connect(this.out); this.el = new Audio(); this.el.autoplay = true;
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    return this.ctx;
  },
  play(stream) { this.el.srcObject = stream; this.el.volume = Math.min(1, this.vol); this.el.play().catch(() => {}); },
  level(an) { const b = this.buf || (this.buf = new Float32Array(512)); an.getFloatTimeDomainData(b); let s = 0; for (let i = 0; i < 512; i++) s += b[i] * b[i]; return Math.sqrt(s / 512); },
  async micOn() {
    if (this.mic || this.asking) return !!this.mic; if (!this.audio()) return false;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { this.err = '這個瀏覽器不支援麥克風'; this.ui(); return false; }
    this.asking = true; this.err = ''; this.ui();
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      this.asking = false; if (!NET.active && !this.open) { s.getTracks().forEach(t => t.stop()); this.ui(); return false; }
      this.mic = s; this.micSrc = this.ctx.createMediaStreamSource(s); this.micSrc.connect(this.pre); s.getAudioTracks()[0].onended = () => this.micOff();
      this.want = true; this.save();
    } catch (e) { this.asking = false; this.err = e.name === 'NotAllowedError' ? '麥克風沒有開放:請在網址列左邊的圖示允許麥克風' : e.name === 'NotFoundError' ? '找不到麥克風' : '麥克風打不開 (可能被其他程式占用)'; }
    this.ui(); return !!this.mic;
  },
  micOff(user) { if (this.mic) { this.mic.getTracks().forEach(t => { t.onended = null; t.stop(); }); this.micSrc.disconnect(); } this.mic = this.micSrc = null; this.tgl = this.talkKey = false; if (user) { this.want = false; this.save(); } this.ui(); },
  sending() { return !!this.mic && NET.active && (this.mode === 'open' || this.talkKey || this.tgl); },
  press(d) {
    if (!NET.active) { if (d && inGame()) HUD.hint('語音只有多人連線時能用', 1.5); return; }
    this.talkKey = d; if (d && !this.mic) { this.say('正在開啟麥克風,請按「允許」'); this.micOn().then(ok => { if (!ok && this.err) this.say(this.err); }); }
  },
  say(s) { if (inGame()) HUD.hint(s, 3); },

  // ---------------- 連線 ----------------
  start() {
    if (this.on) return; this.on = true; this.tries = 0; this.talk = []; if (!this.audio()) return;
    if (NET.host) { this.me = { src: this.an, dst: this.ctx.createMediaStreamDestination(), g: new Map() }; this.play(this.me.dst.stream); } else this.dial();
    this.tm = setInterval(() => this.tick(), 100);
    // 之前開過且已經允許過麥克風的人,進房就直接接上
    if (this.want && navigator.permissions) navigator.permissions.query({ name: 'microphone' }).then(p => { if (p.state === 'granted' && this.on) this.micOn(); }).catch(() => {});
    this.ui();
  },
  stop() {
    if (!this.on) return; this.on = false; clearInterval(this.tm); clearTimeout(this.rt); const c = this.call; this.call = null; if (c) try { c.close(); } catch (e) { /* 忽略 */ }
    if (this.me) { for (const g of this.me.g.values()) g.disconnect(); this.me = null; } if (this.el) this.el.srcObject = null;
    this.micOff(); this.talk = []; this.mute.clear(); this.gate.gain.value = 0; this.ui();
  },
  dial() {   // 客人 → 房主
    if (!this.on || !NET.client || !NET.peer) return; clearTimeout(this.rt);
    if (NET.peer.disconnected && !NET.peer.destroyed) try { NET.peer.reconnect(); } catch (e) { /* 忽略 */ }
    let c = null; try { c = NET.peer.disconnected ? null : NET.peer.call(NET.PREFIX + NET.code, this.out.stream); } catch (e) { /* 下面會重試 */ }
    const again = () => { if (this.call !== c || !this.on) return; this.call = null; this.link = false; this.ui(); if (++this.tries < 6) this.rt = setTimeout(() => this.dial(), 3000); };
    this.call = c; if (!c) { again(); return; }
    this.rt = setTimeout(() => { if (!this.link) { try { c.close(); } catch (e) { /* 忽略 */ } again(); } }, 15000);
    c.on('stream', s => { if (this.call !== c) return; this.link = true; this.tries = 0; clearTimeout(this.rt); this.play(s); this.sendMute(); this.ui(); });
    c.on('close', again); c.on('error', again);
  },
  onCall(c) {   // 房主:只接受房間成員
    const m = NET.members.find(x => x.ok && x.conn.peer === c.peer); if (!m || !this.on || !this.ctx) { try { c.close(); } catch (e) { /* 忽略 */ } return; }
    this.hangup(m); const v = m.vc = { call: c, src: null, dst: this.ctx.createMediaStreamDestination(), g: new Map() };
    c.on('stream', s => {
      if (m.vc !== v || v.src) return;
      v.keep = new Audio(); v.keep.muted = true; v.keep.srcObject = s; v.keep.play().catch(() => {});   // Chrome 要有播放元件才會送出遠端聲音
      v.node = this.ctx.createMediaStreamSource(s); v.src = this.ctx.createAnalyser(); v.src.fftSize = 512; v.node.connect(v.src);
    });
    const end = () => { if (m.vc === v) this.hangup(m); }; c.on('close', end); c.on('error', end); c.answer(v.dst.stream);
  },
  hangup(m) {
    const v = m.vc; if (!v) return; m.vc = null; if (v.node) v.node.disconnect(); if (v.src) v.src.disconnect(); if (v.keep) v.keep.srcObject = null;
    const cut = d => { const g = d && d.g.get(v); if (g) { g.disconnect(); d.g.delete(v); } }; cut(this.me); for (const x of NET.members) cut(x.vc); for (const g of v.g.values()) g.disconnect();
    try { v.call.close(); } catch (e) { /* 忽略 */ }
  },
  // 誰聽得到誰
  hears(from, to) {
    if (!inGame() || this.all || game.mode === 'zm') return true; const A = from ? from.actor : player, B = to ? to.actor : player;
    if (!A || !B) return !A && !B; return game.mode === 'br' ? A.squad === B.squad : A.team === B.team;
  },
  tick() {
    if (!this.on || !this.ctx) return; const t = performance.now(); if (NET.client && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    const s = this.sending(); this.gate.gain.setTargetAtTime(s ? 1 : 0, this.ctx.currentTime, 0.015);
    if (NET.host) {
      const P = [[null, this.me, NET.name]].concat(NET.members.filter(m => m.vc).map(m => [m, m.vc, m.name]));
      for (const [m, v] of P) { if (v.src && this.level(v.src) > 0.008) v.t = t; v.live = !!v.src && t - (v.t || -1e9) < 380; }
      for (const [d, D] of P) {
        const heard = [];
        for (const [f, F, nm] of P) {
          if (f === d || !F.src) continue; const mu = d ? d.vmute && d.vmute.has(nm) : this.mute.has(nm), ok = !mu && this.hears(f, d); let g = D.g.get(F);
          if (!g) { g = this.ctx.createGain(); g.gain.value = 0; F.src.connect(g); g.connect(D.dst); D.g.set(F, g); }
          if (g._on !== ok) { g._on = ok; g.gain.setTargetAtTime(ok ? 1 : 0, this.ctx.currentTime, 0.02); } if (ok && F.live) heard.push(nm);
        }
        const k = heard.join('\n'); if (D.said !== k) { D.said = k; if (d) NET.sendTo(d.conn, { t: 'vo', s: heard }); else this.talk = heard; }
      }
    }
    this.hud(s && (this.mode !== 'open' || this.level(this.an) > 0.008));
    if (this.open) this.meter();
  },
  sendMute() { if (NET.client) NET.send({ t: 'vmu', l: [...this.mute] }); },
  hostRecv(m, d) { if (d.t !== 'vmu') return false; m.vmute = new Set((Array.isArray(d.l) ? d.l : []).slice(0, 12).map(x => String(x).slice(0, 24))); return true; },
  clientRecv(d) { if (d.t !== 'vo') return false; this.talk = (Array.isArray(d.s) ? d.s : []).slice(0, 10).map(x => String(x).slice(0, 24)); return true; },
  talking(name) { return this.talk.length > 0 && this.talk.includes(name); },

  // ---------------- 畫面 ----------------
  hud(mine) {
    const el = $('voiceHud'), h = (mine ? '<div class="me">你正在說話</div>' : '') + this.talk.map(n => `<div>${esc(n)}</div>`).join(''); if (el._h !== h) el.innerHTML = el._h = h;
    const b = $('tMic'); if (b) { b.classList.toggle('hide', !NET.active); b.classList.toggle('lit', this.sending()); }
  },
  meter() { const e = $('vMeter'); if (e) e.style.width = this.mic ? Math.min(100, Math.sqrt(this.level(this.pre)) * 220) + '%' : 0; },
  show() { this.open = true; this.audio(); $('voiceDlg').classList.remove('hide'); this.mt = setInterval(() => { if (!this.on) this.meter(); this.list(); }, 120); this.ui(); },
  hide() { this.open = false; clearInterval(this.mt); $('voiceDlg').classList.add('hide'); if (!NET.active) this.micOff(); },
  list() {
    const names = NET.active ? (NET.host ? NET.hostList() : NET.lobby).filter(x => !x.me).map(x => x.name) : [];
    const h = !NET.active ? '<p>加入或建立房間後,這裡會列出房間裡的人。</p>' : names.length ? names.map(n => `<div class="vp${this.talking(n) ? ' on' : ''}"><span>${esc(n)}</span><button class="btn" type="button" data-n="${esc(n).replace(/"/g, '&quot;')}">${this.mute.has(n) ? '取消靜音' : '靜音'}</button></div>`).join('') : '<p>房間裡還沒有其他人。</p>';
    const el = $('vList'); if (el._h !== h) el.innerHTML = el._h = h;
  },
  ui() {
    const st = this.asking ? '請在瀏覽器跳出的視窗按「允許」…' : this.err ? this.err : this.mic ? (this.mode === 'open' ? '麥克風已開啟,說話就會傳出去' : TOUCH.on ? '麥克風已開啟,點遊戲畫面的「麥克風」鈕說話' : `麥克風已開啟,按住「${KB.label('VoiceTalk')}」說話`) : '麥克風沒開。不開也聽得到別人。';
    $('vState').textContent = st; $('vState').classList.toggle('bad', !!this.err); $('vMic').textContent = this.mic ? '關閉麥克風' : '開啟麥克風'; $('vMic').disabled = !!this.asking;
    for (const b of $('vMode').children) b.classList.toggle('on', b.dataset.v === this.mode); for (const b of $('vAll').children) b.classList.toggle('on', (b.dataset.v === '1') === this.all);
    $('vAllRow').classList.toggle('hide', NET.client); $('vVol').value = this.vol; $('vVolV').textContent = Math.round(this.vol * 100) + '%'; this.list(); if (!this.on) this.hud(false);
  },
  init() {
    this.load(); for (const id of ['vOpen', 'vOpen2', 'vOpen3']) $(id).onclick = () => this.show(); $('vDone').onclick = () => this.hide(); $('vMic').onclick = () => this.mic ? this.micOff(true) : this.micOn();
    $('vMode').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { this.mode = b.dataset.v; this.tgl = false; this.save(); this.ui(); } };
    $('vAll').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { this.all = b.dataset.v === '1'; this.save(); this.ui(); } };
    $('vVol').oninput = e => { this.vol = +e.target.value; if (this.el) this.el.volume = this.vol; $('vVolV').textContent = Math.round(this.vol * 100) + '%'; this.save(); };
    $('vList').onclick = e => { const b = e.target.closest('[data-n]'); if (!b) return; const n = b.dataset.n; if (this.mute.has(n)) this.mute.delete(n); else this.mute.add(n); this.sendMute(); this.list(); };
    addEventListener('keydown', e => { if (e.code === 'VoiceTalk' && !e.repeat && !CHAT.on) { e.preventDefault(); this.press(true); } });
    addEventListener('keyup', e => { if (e.code === 'VoiceTalk') this.talkKey = false; }, true);
    addEventListener('blur', () => { this.talkKey = false; });
    // 手機與部分瀏覽器要有點擊動作才准播放聲音
    for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { if (!this.on || !this.ctx) return; if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); if (this.el.srcObject && this.el.paused) this.el.play().catch(() => {}); }, true);
    this.ui();
  },
};
VOICE.init();
