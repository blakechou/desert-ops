'use strict';
// ======================================================================
//  多人連線:WebRTC 點對點 (PeerJS),主機權威
//  · 主機跑完整模擬 (回合、電腦、傷害、炸彈、地上裝備),每秒 20 次把狀態送給朋友
//  · 朋友的移動、開槍火光與聲音先在自己電腦上跑 (不延遲),命中與傷害由主機判定
//  · 朋友中途加入會接手一名同隊電腦;斷線時該角色交還給電腦
// ======================================================================
const PEER_OPT = { debug: 1, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } };
const NET = {
  VER: 47, PREFIX: 'dust15-mp-',
  role: null, peer: null, code: '', name: '', hostConn: null, started: false,
  members: [],      // 主機:{ conn, name, team, skin, actor, started, rtt }
  lobby: [],        // 客戶端:主機送來的成員清單
  nid: 0, gid: 0, sq: 0, iq: 0, kb: '', fast: null, loading: null, loadTok: 0, w: null, snapT: 0, inT: 0, pingT: 0, lastSlotT: 0, applying: false, worker: null,
  get active() { return !!this.role; },
  get host() { return this.role === 'host'; },
  get client() { return this.role === 'client'; },

  // ---------------- 介面 ----------------
  status(s, err) { const el = $('netInfo'); if (el) { el.innerHTML = s; el.style.color = err ? '#ff8a6a' : '#cfc29a'; } },
  nameVal() { const n = ($('netName').value || '').trim().slice(0, 12); try { localStorage.setItem('dust15name', n); } catch (e) { /* 忽略 */ } return n || '玩家' + Math.floor(Math.random() * 90 + 10); },
  link() { return location.origin + location.pathname + '?room=' + this.code; },
  ui() {
    const on = this.active;
    $('netHost').classList.toggle('hide', on); $('netJoin').classList.toggle('hide', on); $('netCode').classList.toggle('hide', on);
    $('netLeave').classList.toggle('hide', !on); $('netName').disabled = on;
    if (on) {
      this.status(`你在房間 <b style="color:#ffd36a;letter-spacing:2px">${this.code}</b> 裡 <button class="btn" id="netOpen" type="button" style="padding:3px 12px;font-size:13px">開啟房間視窗</button>`);
      $('netOpen').onclick = () => this.showLobby(true);
    }
    if (this.host) { $('startBtn').textContent = this.cooperative() ? '開始合作任務' : '開始連線對戰'; $('startBtn').disabled = false; }
    else if (this.client) { $('startBtn').textContent = '等待主機開始'; $('startBtn').disabled = true; }
    else { $('startBtn').textContent = '開始遊戲'; $('startBtn').disabled = false; }
    for (const k of ['mode', 'map', 'diff', 'size', 'wins']) { const g = document.querySelector(`.opt[data-k="${k}"]`); if (g) g.style.opacity = this.client ? 0.45 : ''; if (g) g.style.pointerEvents = this.client ? 'none' : ''; }
    $('mapBsp').style.display = on ? 'none' : '';
    if (game.state==='boot') $('startBtn').disabled=true;
    ROOMS.draw(); this.renderLobby();
  },

  // ---------------- 房間視窗 (左 CT / 右 T) ----------------
  lobbyShown: false,
  showLobby(on) { this.lobbyShown = on && this.active; $('lobby').classList.toggle('hide', !this.lobbyShown); if (this.lobbyShown) this.renderLobby(); },
  settingsText() {
    const lab = k => { const b = document.querySelector(`.opt[data-k="${k}"] button.on`); return b ? (b.querySelector('b') || b).textContent.replace(/\s*\(.*\)$/, '') : ''; };
    const m = optVal('mode');
    if (m === 'zm') { const C = zmChOf(optVal('zmch')); return { zm: C.tag + '《' + C.name + '》', map: '', mode: '屍潮求生', size: 4, wins: 1, diff: lab('diff') }; }
    return { map: lab('map'), mode: m === 'cs' ? '人質救援' : m === 'br' ? '吃雞模式' : m === 'war' ? '戰爭模式' : '炸彈拆除', size: m === 'br' ? Math.ceil(+optVal('brn') / 2) : m === 'war' ? +optVal('warn') : +optVal('size'), wins: m === 'br' || m === 'war' ? 1 : +optVal('wins'), diff: lab('diff'), br: m === 'br' ? +optVal('brn') : 0, bt: m === 'br' ? +optVal('brteam') || 1 : 0 };
  },
  hostList() {
    const ing = inGame();
    return [{ name: this.name, team: this.myTeam(), host: 1, me: 1, st: 1 }].concat(this.members.map(m => ({ name: m.name, team: this.cooperative() ? 'CT' : ing && m.actor ? m.actor.team : m.team, st: ing && m.actor ? 1 : 0 })));
  },
  cooperative() { return this.client ? !!this.set?.zm : (inGame() ? game.mode : optVal('mode')) === 'zm'; },
  myTeam() { return this.cooperative() ? 'CT' : this.host ? optVal('team') : (this.lobby.find(x => x.me) || {}).team || optVal('team'); },
  pickTeam(team) {
    if (!this.active || this.cooperative()) return;
    if (this.host && inGame()) return;
    if (this.client && this.started && game.state !== 'over') return;
    const b = document.querySelector(`.opt[data-k="team"] button[data-v="${team}"]`); if (b && !b.classList.contains('on')) b.click();
    if (this.client) { const me = this.lobby.find(x => x.me); if (me) me.team = team; this.renderLobby(); }
  },
  renderLobby() {
    if (!this.active || !$('lobby')) return;
    const list = this.host ? this.hostList() : this.lobby, S = this.host ? this.settingsText() : (this.set || {});
    // 客人的背景跟著房主選的模式
    if (this.client && this.set) KeyArt.show(S.zm ? 'zm' : { '人質救援': 'cs', '吃雞模式': 'br', '戰爭模式': 'war', '炸彈拆除': 'de' }[S.mode]);
    const ing = this.host ? inGame() : !!this.ing, mine = this.myTeam();
    const fixed = this.host ? inGame() : (this.started && game.state !== 'over' && game.state !== 'menu');
    $('lobCode').textContent = this.code;
    const coop = !!S.zm, squad = $('squad');
    $('lobby').querySelector('.lobCols').classList.toggle('hide', coop);
    squad.classList.toggle('hide', !coop);
    if (coop) {
      const bots = Math.max(0,4-list.length), n = Math.max(4, list.length), hard = zmScaleTxt(n);
      squad.innerHTML = '<div class="squadHead">倖存者小隊 <small>真人 '+list.length+' / '+ZM_MAXP+(hard?' · <b class="sqHard">難度提高：'+hard+'</b>':'')+'</small></div><div class="squadGrid">' +
        Array.from({length:ZM_MAXP},(_,i)=>{
          const x=list[i], open=!x&&i>=4;
          return '<div class="slot'+(open?' open':!x?' bot':x.me?' self':'')+'"><i>0'+(i+1)+'</i><div><b>'+ (x?esc(x.name):open?'空位':'電腦隊友')+'</b><small>'+
            (x?[x.host?'房主':'隊員',x.me?'你':'',ing&&!x.st?'待加入':''].filter(Boolean).join(' · '):open?'可再加入一名玩家':'等待玩家加入')+'</small></div></div>';
        }).join('')+'</div>';
      $('lobSet').innerHTML = '<b>屍潮求生　'+esc(S.zm)+'</b>　難度 '+esc(S.diff||'')+'　'+(bots?'電腦補位 '+bots+' 人':n>=ZM_MAXP?'小隊已滿':'')+(hard?'　<span class="sqHard">'+n+' 人出擊，'+hard+'、特殊殭屍更快、巨屍更硬</span>':'');
      $('lobSub').textContent = ing ? '任務進行中，加入後會接手一名電腦隊友。' : this.host ? '分享邀請連結給隊友，最多 '+ZM_MAXP+' 人。不足 4 人由電腦補位；超過 4 人難度會跟著提高。' : '已加入小隊，等待房主開始任務。';
      const go=$('lobGo');
      go.textContent=ing?(this.host||this.started?'返回任務':'加入任務'):this.host?'開始任務':'等待房主開始';
      go.disabled=!ing&&!this.host;
      $('lobMenu').classList.toggle('hide',!this.host||ing);
      return;
    }
    squad.replaceChildren();
    for (const team of ['CT', 'T']) {
      const col = $('lob' + team), ppl = list.filter(x => x.team === team);
      col.classList.toggle('mine', mine === team);
      const bots = Math.max(0, (S.size || 5) - ppl.length);
      col.querySelector('.lobList').innerHTML = ppl.map(x => `<div class="lobP${x.me ? ' me' : ''}">${esc(x.name)}${x.host ? ' <small>主機</small>' : ''}${x.me ? ' <small>你</small>' : ''}${ing && !x.st ? ' <small>選陣營中</small>' : ''}</div>`).join('') + (bots ? `<div class="lobBot">＋ 電腦 × ${bots}</div>` : '');
      col.querySelector('.lobPick').textContent = mine === team ? '✓ 你在這一隊' : fixed ? '比賽中不能換隊' : '換到這一隊';
      col.style.cursor = fixed ? 'default' : '';
    }
    $('lobSet').innerHTML = S.zm ? `<b>屍潮求生</b> · <b>${esc(S.zm)}</b> · 4~8 人合作,不足 4 人由電腦補上 · 難度 <b>${esc(S.diff || '')}</b>` : S.br ? `地圖:<b>${esc(S.map || '')}</b> · 模式:<b>吃雞模式</b> · 共 <b>${S.br}</b> 人 (含電腦) · ${S.bt > 1 ? `<b>${S.bt === 2 ? '雙排' : '四排'}</b>:選同一邊顏色的玩家同一隊 ·` : '單人:各自為戰,陣營只影響外觀 ·'} 電腦難度 <b>${esc(S.diff || '')}</b>` : `地圖:<b>${esc(S.map || '')}</b> · 模式:<b>${esc(S.mode || '')}</b> · 每隊 <b>${S.size || ''}</b> 人 · <b>${S.wins || ''}</b> 勝制 · 電腦難度 <b>${esc(S.diff || '')}</b>`;
    const go = $('lobGo');
    if (this.host) {
      $('lobSub').textContent = ing ? '比賽進行中。新加入的朋友選好陣營就會直接進場。' : '把邀請連結傳給朋友。點左邊或右邊選陣營,空位由電腦補上,人到齊後按「開始對戰」。';
      go.textContent = ing ? '回到戰場' : '開始對戰'; go.disabled = false; $('lobMenu').classList.toggle('hide', ing);
    } else {
      const joined = this.started && game.state !== 'over' && game.state !== 'menu';
      $('lobSub').textContent = ing ? '比賽正在進行中:選好陣營後按「加入戰局」。' : '點左邊或右邊選陣營,等主機開始對戰。';
      go.textContent = ing ? (joined ? '回到戰場' : '加入戰局') : '等待主機開始…'; go.disabled = !ing; $('lobMenu').classList.add('hide');
    }
  },
  lobbyGo() {
    if (this.host) { if (inGame()) { this.showLobby(false); requestLock(); } else $('startBtn').click(); return; }
    if (!this.client || !this.ing) return;
    if (this.started && inGame()) { this.showLobby(false); requestLock(); return; }
    $('lobGo').disabled = true; $('lobGo').textContent = '進場中…';
    this.send({ t: 'join', team: this.myTeam(), skin: +optVal('skin') });
  },

  // ---------------- 建立 / 加入 / 離開 ----------------
  pingOf(a) { const v = this.host ? (a === player ? 0 : a.netm ? a.netm.rtt : -1) : a.ping; return v === 0 ? '主機' : v > 0 ? v : '—'; },
  async hostRoom() {
    if (this.role || this.peer || this.opening) return;
    Snd.resume();   // 趁這次點擊解開瀏覽器的靜音限制,之後才放得出進房提示音
    if (game.state === 'boot') { this.status('請等遊戲載入完成再建立房間', true); return; }
    if (typeof Peer === 'undefined') { this.status('連線元件載入失敗,請確認網路後重新整理', true); return; }
    this.name = this.nameVal();
    if (optVal('map') === 'bsp') document.querySelector('.opt[data-k="map"] button[data-v="dust"]').click();
    const code = Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
    this.status('正在建立房間…'); this.opening = true;
    const opt = await ROOMS.peerOpt(); this.opening = false;
    const peer = this.peer = new Peer(this.PREFIX + code, opt);
    peer.on('open', () => {
      if (this.role) return;                                   // 重新連上配對服務也會觸發 open
      this.role = 'host'; this.code = code; ROOMS.newKey(); this.startWorker(); this.ui(); this.showLobby(true); VOICE.start();
      // 心跳:15 秒沒有任何訊息就當作斷線,角色交還電腦
      let hb0 = performance.now();
      this.hb = setInterval(() => { ROOMS.tick(); const now = performance.now(), froze = now - hb0 > 4000; hb0 = now;   // 自己剛停住過 (載入地圖):訊息還在排隊,先不要判定對方斷線
        for (const m of this.members.slice()) if (froze) m.lastRx = now; else if (now - (m.lastRx || now) > (m.ready === false ? 90000 : 15000)) { try { m.conn.close(); } catch (e) { /* 忽略 */ } this.drop(m); } }, 1000);
    });
    peer.on('connection', c => this.onConn(c));
    peer.on('call', c => VOICE.onCall(c));
    peer.on('disconnected', () => { if (this.host) setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch (e) { /* 忽略 */ } }, 1500); });
    peer.on('error', e => {
      if (e.type === 'unavailable-id' && !this.role) { peer.destroy(); this.peer = null; this.hostRoom(); return; }
      if (!this.role) { peer.destroy(); this.peer = null; this.status('建立房間失敗:' + e.type + ' (請確認網路連線)', true); }
      else console.warn('peer', e.type);
    });
  },
  async joinRoom(code) {
    if (this.role || this.peer || this.opening) return;
    Snd.resume();
    if (game.state === 'boot') { this.status('請等遊戲載入完成再加入房間', true); return; }
    if (typeof Peer === 'undefined') { this.status('連線元件載入失敗,請確認網路後重新整理', true); return; }
    code = (code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{4,6}$/.test(code)) { this.status('請輸入 5 碼房間代碼', true); return; }
    this.name = this.nameVal(); this.status('連線中…'); this.opening = true;
    const opt = await ROOMS.peerOpt(); this.opening = false;
    const peer = this.peer = new Peer(opt);
    const fail = s => { if (this.role) return; try { peer.destroy(); } catch (e) { /* 忽略 */ } this.peer = null; this.status(s, true); };
    const to = setTimeout(() => fail('連不上房間:對方可能已關閉,' + (ROOMS.ice ? '或網路擋住了連線 (可換個網路再試)' : '或兩邊網路不允許點對點連線 (可換個網路再試)')), ROOMS.ice ? 25000 : 15000);
    peer.on('open', () => {
      const c = peer.connect(this.PREFIX + code, { reliable: true, serialization: 'json' });
      c.on('open', () => {
        clearTimeout(to); this.role = 'client'; this.hostConn = c; this.code = code; this.lastRx = performance.now(); this.world(); this.iq = 0;
        this.fast = WIRE.lane(c, d => { if (this.hostConn === c && !this.loading) this.onFast(d); });
        let hb0 = performance.now();
        this.hb = setInterval(() => { const now = performance.now(); if (now - hb0 > 4000 || this.loading) this.lastRx = now; hb0 = now; this.send({ t: 'pi', c: now }); if (now - this.lastRx > 15000) this.lost('主機沒有回應,連線中斷了'); }, 1000);
        c.send({ t: 'hello', v: this.VER, name: this.name, team: optVal('team'), skin: +optVal('skin') });
        this.lobby = [{ name: this.name, team: optVal('team'), me: 1 }]; this.status('正在同步房間…');
      });
      c.on('data', d => { try { this.clientRecv(d); } catch (e) { console.error(e); } });
      c.on('close', () => this.lost('與主機的連線中斷了'));
      c.on('error', () => this.lost('與主機的連線發生錯誤'));
    });
    peer.on('error', e => { clearTimeout(to); if (this.role) { if (e.type !== 'peer-unavailable') console.warn('peer', e.type); return; } fail(e.type === 'peer-unavailable' ? '找不到這個房間代碼 (主機關閉了或代碼打錯)' : '連線錯誤:' + e.type); });
  },
  leave() {
    VOICE.stop();
    if (this.host) ROOMS.unlist();
    const p = this.peer; this.peer = null; this.role = null; this.hostConn = null; this.started = false; this.fast = null; this.loadTok++; this.loading = null; WIRE.bar('');
    for (const m of this.members) if (m.actor) this.toBot(m.actor, true);
    this.members = []; this.lobby = []; this.set = null; this.ing = false; KeyArt.show(optVal('mode'));
    if (p) try { p.destroy(); } catch (e) { /* 忽略 */ }
    if (this.worker) { this.worker.terminate(); this.worker = null; }
    clearInterval(this.hb); this.hb = 0;
    this.status(''); this.ui(); this.showLobby(false);
  },
  lost(msg) {
    if (!this.client) return;
    const mid = !!this.loading; this.leave(); HUD.center('', '', 0);
    if (mid || inGame() || game.state === 'over') backToMenu();
    this.status(msg, true);
  },

  // ---------------- 傳送 ----------------
  sendTo(c, m) { try { if (c && c.open) c.send(m); } catch (e) { /* 忽略 */ } },
  // 可能很大的訊息 (開局、第一次完整狀態):連線元件單筆上限 16 KB,超過會斷線,所以切開送
  sendBig(c, m) {
    const s = JSON.stringify(m); if (s.length < 5000) { this.sendTo(c, m); return; }
    const n = Math.ceil(s.length / 4000); for (let i = 0; i < n; i++) this.sendTo(c, { t: 'pt', i, n, s: s.slice(i * 4000, i * 4000 + 4000) });
  },
  send(m) { if (this.client) this.sendTo(this.hostConn, m); },
  // 事件之後一定跟著一次狀態更新 (dirty):朋友收到事件後,要等到下一次狀態才會重新套用,不會被舊狀態蓋回去
  ev(m) { if (this.host) for (const x of this.members) if (x.started) { x.dirty = 1; if (m.t === 'rd') this.sendBig(x.conn, m); else this.sendTo(x.conn, m); } },
  toA(a, m) { if (this.host && a && a.netm && a.netm.started) { a.netm.dirty = 1; this.sendTo(a.netm.conn, m); } },
  hintTeam(team, s, d) { if (player && player.team === team) HUD.hint(s, d); for (const x of this.members) if (x.started && x.team === team) { x.dirty = 1; this.sendTo(x.conn, { t: 'hi', s, d }); } },
  lobbyCast() {
    if (!this.host) return;
    const list = this.hostList().map(x => Object.assign({}, x, { me: 0 })), set = this.settingsText(), ing = inGame() ? 1 : 0;
    this.members.forEach((x, i) => this.sendTo(x.conn, { t: 'lob', list: list.map((y, k) => k === i + 1 ? Object.assign({}, y, { me: 1 }) : y), set, ing }));
    this.ui();
  },

  // ---------------- 主機:成員 ----------------
  onConn(c) {
    const m = { conn: c, name: '?', team: 'CT', skin: -1, actor: null, started: false, rtt: 0, ok: false, iq: 0 };
    c.on('open', () => { m.fast = WIRE.lane(c, d => { if (m.ok && typeof d === 'string') this.hostRecv(m, JSON.parse(d)); }); });
    c.on('data', d => { try { this.hostRecv(m, d); } catch (e) { console.error(e); } });
    c.on('close', () => this.drop(m));
    c.on('error', () => this.drop(m));
  },
  // 有人進房:提示音,遊戲中再加一行提示 (大廳直接看得到名單)
  greet(name) { Snd.chime(); if (inGame()) HUD.hint(name + ' 進入了房間', 2.5); },
  drop(m) {
    const i = this.members.indexOf(m); if (i < 0) return;
    this.members.splice(i, 1); VOICE.hangup(m);
    if (m.actor) { this.toBot(m.actor); chat(`<span class="c${m.team}">${esc(m.name)}</span> 離開了遊戲,由電腦接手`); this.ev({ t: 'ro', ro: this.roster() }); }
    this.lobbyCast();
  },
  number() { actors.forEach((a, i) => { a.nid = i; }); },
  roster() { return actors.map(a => [a.name, a.team, a.skin, (a.isBot ? 1 : 0) | (a.isHostage ? 2 : 0) | (a.isRemote ? 4 : 0) | (a === player ? 8 : 0), a.spot || 0, a.squad | 0]); },
  assign(m) {
    if (game.mode === 'zm') m.team = 'CT';                       // 屍潮求生:所有真人都是倖存者
    const skin = game.mode === 'war' && warWW2() ? 4 : m.skin >= 0 && m.skin < 4 ? m.skin : Math.floor(Math.random() * 4);
    let a = actors.find(b => b.isBot && b.reservedFor === m) || actors.find(b => b.isBot && !b.isHostage && !b.zkind && b.team === m.team && b.alive) || actors.find(b => b.isBot && !b.isHostage && !b.zkind && b.team === m.team);
    if (a) {
      scene.remove(a.model); a.model = buildActorModel(m.team, skin, m.name); a.model.visible = a.alive; a.model.position.copy(a.pos); a.model.rotation.set(0, a.yaw, 0);
      a.skin = skin; a.isBot = false;
      if (bomb.defuser === a) cancelDefuse();
      a.planting = null; a.path = null; a.goals = []; a.target = null; a.order = null; a.curGoal = null; a.pickGoal = null;
    } else {
      a = makeActor(m.name, m.team, false, skin); a.skill = DIFF[game.diff]; a.alive = false; a.model.visible = false; actors.push(a);
    }
    a.isRemote = true; a.name = m.name; a.netm = m; a.inp = null; a.tp = (a.tp | 0) + 1; m.actor = a;
    this.number();
  },
  assignAll() {
    if (!this.host) return;
    player.name = this.name;
    for (const m of this.members) { m.actor = null; m.started = false; }
    this.number();
    for (const m of this.members) this.assign(m);
    for (const m of this.members) this.sendStart(m);
    this.showLobby(false); this.lobbyCast();
  },
  sendStart(m) {
    if (!m.actor) return;
    this.sendBig(m.conn, { t: 'st', map: CUR_MAP || 'dust', mode: game.mode, wins: game.wins, gt: game.time, st: game.state, rd: game.round, sc: [game.score.CT, game.score.T], you: m.actor.nid, ro: this.roster(), br: game.mode === 'br' && BR.plane ? brNetStart() : undefined, zr: game.mode === 'zm' ? zmNetStart() : undefined, wr: game.mode === 'war' && WAR.flags.length ? warNetStart() : undefined, dr: m.actor.drop || null });
    m.started = true; m.ready = false; m.ldT = performance.now(); m.base = m.bme = null;
  },
  toBot(a, quiet) {
    a.isBot = true; a.isRemote = false; a.netm = null; a.inp = null; a.skill = DIFF[game.diff] || DIFF.normal;
    if (!quiet && !/\(BOT\)$/.test(a.name)) a.name += ' (BOT)';
    a.planting = null; a.path = null; a.goals = []; a.target = null; a.curGoal = null;
    if (bomb.defuser === a) cancelDefuse();
    if (a.alive && inGame()) { try { botPlan(a); if (bomb.carrier === a) aiOnBecameCarrier(a); } catch (e) { /* 忽略 */ } }
  },

  // ---------------- 主機:收訊 ----------------
  hostRecv(m, d) {
    if (!d || typeof d !== 'object') return;
    m.lastRx = performance.now();
    if (d.t === 'hello') {
      if (d.v !== this.VER) { this.sendTo(m.conn, { t: 'rej', s: '版本不同:請兩邊都重新整理網頁' }); setTimeout(() => m.conn.close(), 500); return; }
      if (this.cooperative() && this.members.length >= ZM_MAXP - 1) { this.sendTo(m.conn,{t:'rej',s:'倖存者小隊已滿（最多 '+ZM_MAXP+' 人）'}); setTimeout(()=>m.conn.close(),500); return; }
      // 任務進行中:只能接手電腦隊友;小隊都是真人時,等這一章結束再加入
      if (game.mode === 'zm' && inGame() && actors.filter(b => b.isBot && b.team === 'CT' && !b.zkind && !b.isHostage).length <= this.members.filter(x => !x.actor).length) { this.sendTo(m.conn,{t:'rej',s:'任務進行中，小隊沒有電腦隊友可以接手了。請等這一章結束再加入'}); setTimeout(()=>m.conn.close(),500); return; }
      if (this.members.length >= 9) { this.sendTo(m.conn, { t: 'rej', s: '房間已滿 (最多 10 人)' }); setTimeout(() => m.conn.close(), 500); return; }
      let name = String(d.name || '玩家').slice(0, 12); while (name === this.name || this.members.some(x => x.name === name)) name += '2';
      m.name = name; m.team = !this.cooperative() && d.team === 'T' ? 'T' : 'CT'; m.skin = d.skin | 0; m.ok = true;
      this.members.push(m); this.lobbyCast(); this.greet(name);
      return;
    }
    if (!m.ok) return;
    if (VOICE.hostRecv(m, d)) return;
    if (d.t === 'pref') { if (!(m.actor && inGame())) { m.team = !this.cooperative() && d.team === 'T' ? 'T' : 'CT'; m.skin = d.skin | 0; } this.lobbyCast(); return; }
    if (d.t === 'join') {
      if (!inGame() || (m.actor && m.started)) return;
      m.team = !this.cooperative() && d.team === 'T' ? 'T' : 'CT'; m.skin = d.skin | 0;
      this.assign(m); this.sendStart(m); this.ev({ t: 'ro', ro: this.roster() });
      chat(`<span class="c${m.team}">${esc(m.name)}</span> 加入了${game.mode === 'zm' ? '倖存者小隊' : m.team === 'CT' ? '反恐小組' : '恐怖分子'}`); this.lobbyCast();
      return;
    }
    if (d.t === 'pi') { this.sendTo(m.conn, { t: 'po2', c: d.c }); return; }
    if (d.t === 'rtt') { m.rtt = d.ms | 0; return; }
    if (d.t === 'rdy') { m.ready = true; m.base = m.bme = null; m.dirty = 1; return; }   // 朋友載入完成:從這裡開始送,第一次送完整狀態
    if (d.t === 'cm') { CHAT.fromMember(m, d); return; }
    const a = m.actor; if (!a || !m.started || !inGame()) return;
    const t = d.t;
    if (t === 'i') {
      if (d.q <= m.iq) return; m.iq = d.q;                       // 快的通道不保證順序:舊的丟掉
      if (!a.alive || d.tp !== a.tp) return;
      if (a.zTk) { if (d.rl && a.zL) { a.zL.x = clamp(+d.rl[0] || 0, CV_BED.x0, CV_BED.x1); a.zL.z = clamp(+d.rl[1] || 0, -CV_BED.z, CV_BED.z); } } else if (a.zBd && a.zBl && bdOn()) { const q = bdDef().in; if (d.rl) { a.zBl.x = clamp(+d.rl[0] || 0, q[0], q[1]); a.zBl.z = clamp(+d.rl[1] || 0, q[2], q[3]); } } else a.pos.set(+d.x || 0, +d.y || 0, +d.z || 0); a.vel.set(+d.vx || 0, +d.vy || 0, +d.vz || 0);
      a.yaw = +d.yw || 0; a.pitch = +d.pt || 0;
      const c = !!d.c; if (c !== a.crouch) { a.crouch = c; a.height = c ? CROUCH_H : STAND_H; }
      a.onGround = !!d.g; a.zoom = d.zm | 0; a.inp = d;
      if (d.vs) vehApplyInput(a, d.vs);
      if (game.mode === 'br' && a.drop) { const nd = [null, 'plane', 'fall', 'chute'][d.dr | 0] || null; if (nd !== 'plane') a.drop = nd; }
      return;
    }
    if (t === 'vh') { if (islandMode()) vehToggle(a); return; }
    if (t === 'ra') { radioSay(a, String(d.s || '').slice(0, 60), true); if (d.c) applyRadioCommand(d.c, a); return; }
    if (t === 'b' || t === 'am') {
      let err;
      if (!canBuyNow(a)) err = !inBuyZone(a) ? '你不在購買區內' : '購買時間已過';
      else err = t === 'b' ? buy(a, String(d.id)) : buyAmmo(a, d.s ? 1 : 0, false);
      m.dirty = 1; this.sendTo(m.conn, { t: 'br', id: t === 'b' ? d.id : 'ammo', e: err || null });
      return;
    }
    if (game.mode === 'war' && warNetIn(a, d)) return;
    if (game.mode === 'zm' && zmNetIn(a, d)) return;
    if (!a.alive) return;
    if (t === 'f') {
      const w = curW(a); if (!w || !w.def.mag || w.def.id !== d.w) return;
      if (a.reloading) { a.reloading = false; cancelSched(a, 'r'); }
      a.yaw = +d.y || 0; a.pitch = +d.p || 0; a.punchY = a.punchP = 0;
      shootOnce(a, w);
    } else if (t === 'kn') { if (curW(a) && curW(a).def.type === 'knife') { a.yaw = +d.y || 0; a.pitch = +d.p || 0; knifeAttack(a, !!d.s); } }
    else if (t === 'g') {
      const n = d.n; if (!NADES.includes(n) || !a.nades[n]) return;
      a.yaw = +d.y || 0; a.pitch = +d.p || 0; a.nadeSel = n; syncNades(a); a.slot = 3; a.nadePow = +d.w || 0; throwGrenade(a);
    } else if (t === 'r') startReload(a);
    else if (t === 'w') { if (NADES.includes(d.n) && a.nades[d.n]) { a.nadeSel = d.n; syncNades(a); } if (a.weapons[d.s] && a.slot !== d.s) switchSlot(a, d.s, true); }
    else if (t === 'sil') { const w = a.weapons[d.s]; if (w && w.def.silencer) w.sil = !!d.v; }
    else if (t === 'bu') { const w = curW(a); if (w && w.def.burst) w.burst = !!d.v; }
    else if (t === 'd') { const w = a.weapons[d.s]; if (w && w.def.type !== 'knife') dropWeapon(a, d.s); }
    else if (t === 'u') this.useFor(a, d.i);
    else if (t === 'fa') applyDamage(a, null, Math.min(200, +d.d || 0), 'chest', 'fall', 1);
  },
  useFor(a, nid) {
    if (game.mode === 'zm') { const it = items.find(x => x.nid === nid); if (it && a.alive && !a.downed && !a.zmPin && Math.hypot(it.pos.x - a.pos.x, it.pos.z - a.pos.z) < 2.6 && Math.abs(it.pos.y - a.pos.y) < 1.8) swapPickup(a, it); return; }
    let host = null, bh = 1e9;
    if (a.team === 'CT') for (const h of actors) {
      if (!h.isHostage || !h.alive || h.rescued) continue;
      const dx = h.pos.x - a.pos.x, dz = h.pos.z - a.pos.z, dd = Math.hypot(dx, dz);
      if (dd < 2.2 && Math.abs(angDiff(a.yaw, yawTo(dx, dz))) < 1.1 && dd < bh) { bh = dd; host = h; }
    }
    if (host) { useHostage(a, host); return; }
    let it = null, bs = 1e9;
    for (const x of items) {
      const dx = x.pos.x - a.pos.x, dz = x.pos.z - a.pos.z, dd = Math.hypot(dx, dz);
      if (dd > 2.1 || Math.abs(x.pos.y - a.pos.y) > 1.6) continue;
      const ang = Math.abs(angDiff(a.yaw, yawTo(dx, dz))); if (dd > 1.2 && ang > 1.0) continue;
      const sc = dd + ang; if (sc < bs) { bs = sc; it = x; }
    }
    if (it && (it.kind !== 'c4' || a.team === 'T')) swapPickup(a, it);
  },
  // 遠端玩家每格:安裝 C4、拆彈、腳步聲讓電腦聽見
  remoteTick(a, dt) {
    const inp = a.inp; if (!inp) return;
    const t = game.time, frozen = game.state === 'freeze';
    const nearBomb = bomb.state === 'planted' && a.team === 'CT' && Math.hypot(a.pos.x - bomb.pos.x, a.pos.z - bomb.pos.z) < 1.9 && Math.abs(a.pos.y - bomb.pos.y) < 1.6;
    if (inp.e && nearBomb) { if (bomb.defuser !== a) startDefuse(a); } else if (bomb.defuser === a) cancelDefuse();
    if (a.slot === 4 && inp.l && !frozen && a.onGround && inSite(a)) {
      if (!a.planting) a.planting = { t0: t };
      if (t - a.planting.t0 >= PLANT_TIME) plantBomb(a);
    } else a.planting = null;
    if (a.onGround && !a.crouch && Math.hypot(a.vel.x, a.vel.z) > 4.2) { a.netStepT = (a.netStepT || 0) - dt; if (a.netStepT <= 0) { a.netStepT = 0.36; hearNoise(a, a.pos, 14); } }
    if (t > (a.spotScanT || 0)) {
      a.spotScanT = t + 0.15; const o = eyePos(a);
      for (const e of actors) { if (!e.alive || !isEnemy(e, a) || e.isHostage || e === a) continue; if (Math.abs(angDiff(a.yaw, yawTo(e.pos.x - o.x, e.pos.z - o.z))) < 1.0 && los(o.x, o.y, o.z, e.pos.x, e.pos.y + e.height - 0.2, e.pos.z)) e.spottedUntil = t + 1.2; }
    }
  },

  // ---------------- 主機:每格 ----------------
  hostTick(dt) {
    if (!this.members.length) return;
    this.pingT -= dt;
    this.snapT += dt; if (this.snapT < 0.05) return; this.snapT = Math.min(this.snapT - 0.05, 0.02);
    const live = this.members.filter(m => m.started && m.actor && m.ready); if (!live.length) return;
    const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, q = ++this.sq, V = islandMode() ? vehNet() : null;
    const [rows, vr] = WIRE.collect(q, V), P = WIRE.H.rows;
    const A = actors.map((a, i) => {
      const w = curW(a), f = (a.alive ? 1 : 0) | (a.planting ? 16 : 0) | (w && w.sil ? 32 : 0) | (a.rescued ? 64 : 0) | (a.hasKit ? 128 : 0) | (a.helmet ? 256 : 0) | (a.drop === 'plane' ? 512 : a.drop === 'fall' ? 1024 : a.drop === 'chute' ? 2048 : 0) | (a.downed ? 4096 : 0) | (a.reviving ? 8192 : 0);
      return [f, a.hp, w ? w.def.id : '', a.money | 0, a.kills | 0, a.deaths | 0, a.armor | 0, a.tp | 0, a.netm ? a.netm.rtt : a === player ? 0 : -1, P[i][6]];
    });
    const I = {}; for (const it of items) I[it.nid] = [it.nid, it.kind, it.id, r2(it.pos.x), r2(it.pos.y), r2(it.pos.z), it.w && it.w.sil ? 1 : 0, it.w ? it.w.clip : 0, it.w ? it.w.res : 0];
    const G = grenades.map(g => [g.gid, g.type, r2(g.pos.x), r2(g.pos.y), r2(g.pos.z)]);
    const b = bomb, B = [b.state, r2(b.pos.x), r2(b.pos.y), r2(b.pos.z), b.carrier ? b.carrier.nid : -1, b.defuser ? b.defuser.nid : -1, b.explodeAt || 0, b.defuseStart || 0, b.defuseEnd || 0, b.site || '', b.item ? b.item.nid : -1];
    const Vs = {}; for (const r of V || []) { const c = r.slice(); for (const k of WIRE.VM) c[k] = 0; Vs[r[0]] = c; }   // 會動的欄位走快的通道
    const S = JSON.parse(JSON.stringify({ st: game.state, rd: game.round, sc: [game.score.CT, game.score.T], fe: game.freezeEnd, re: game.roundEnd, be: game.buyEnd, ts: game.tSite, A, I, b: B, z: game.mode === 'br' ? brZoneNet() : undefined, V: V ? Vs : undefined, W: game.mode === 'war' ? warNet() : undefined, Z: game.mode === 'zm' ? zmNet() : undefined }));
    const now = performance.now(), gt = game.time, buf = WIRE.pack(q, gt, now, rows, G.length || vr.length ? JSON.stringify([G, vr]) : ''), memo = new Map(); let txt = null;
    for (const m of live) {
      const a = m.actor, dc = m.conn.dataChannel;
      if (!dc || dc.bufferedAmount < 49152) {                      // 這位朋友塞車時先不送,通了再一次送最新的差異
        const me = JSON.parse(JSON.stringify({ w: a.weapons.map(w => w ? [w.def.id, w.clip, w.res, w.sil ? 1 : 0, w.burst ? 1 : 0] : 0), n: [a.nades.he, a.nades.flash, a.nades.smoke], ns: a.nadeSel, s: a.slot, nv: a.nvg ? 1 : 0 }));
        if (!memo.has(m.base)) memo.set(m.base, m.base ? WIRE.diff(m.base, S) : S);
        const p = memo.get(m.base), pm = m.bme ? WIRE.diff(m.bme, me) : me;
        if (p !== undefined || pm !== undefined || m.dirty || q % 20 === 0) {
          const old = m.base && m.base.A, pr = []; S.A.forEach((r, i) => { if (!old || !old[i] || old[i][9] !== r[9]) pr.push([i, P[i]]); });
          this[m.base ? 'sendTo' : 'sendBig'](m.conn, { t: 's', q, gt: r3(gt), p, me: pm, P: pr.length ? pr : undefined }); m.base = S; m.bme = me; m.dirty = 0;
        }
      }
      if (WIRE.up(m.fast)) WIRE.push(m.fast, buf);
      else if (!dc || dc.bufferedAmount < 16384) this.sendTo(m.conn, { t: 'f', b: txt || (txt = WIRE.b64(buf)) });
    }
  },

  // ---------------- 客戶端:收訊 ----------------
  clientRecv(d) {
    if (!d || typeof d !== 'object') return;
    this.lastRx = performance.now();
    if (d.t === 'pt') { if (!d.i) this.parts = ''; this.parts += d.s; if (d.i === d.n - 1) { const s = this.parts; this.parts = ''; this.clientRecv(JSON.parse(s)); } return; }
    const t = d.t, A = i => (i >= 0 ? actors[i] : null) || null;
    if (t === 'rej') { this.status(d.s, true); this.leave(); this.status(d.s, true); return; }
    if (t === 'lob') { const first=!this.set, old = new Set(this.lobby.map(x => x.name)), came = first ? null : (d.list || []).find(x => !x.me && !old.has(x.name)); this.lobby = d.list || []; if (came) this.greet(came.name); this.set = d.set || {}; if(this.set.br || this.set.mode==="戰爭模式")prepareTerrain(); this.ing = !!d.ing; this.ui(); if(first&&!inGame())this.showLobby(true); if(first)VOICE.start(); return; }
    if (VOICE.clientRecv(d)) return;
    if (t === 'cm') { CHAT.show(String(d.n || '').slice(0, 24), d.tm, CHAT.clean(d.s), !!d.q); return; }
    if (t === 'po2') { const ms = Math.round(performance.now() - d.c); this.send({ t: 'rtt', ms }); return; }
    if (t === 'st') { this.onStart(d); return; }
    if (this.loading && !this.loading.run) { if (t !== 's' && t !== 'f') this.loading.q.push(d); return; }   // 載入中:事件先排隊,載入完照順序補上
    if (!this.started) return;
    if (t === 's') { this.onSlow(d); return; }
    if (t === 'f') { this.onFast(WIRE.unb64(d.b)); return; }
    this.w.ok = false;                                             // 事件剛改了狀態:等主機下一次狀態來了再套用
    if (t === 'ro') { this.onRoster(d.ro); return; }
    if (t === 'sh') { const a = A(d.a); if (!a || a === player || !a.alive) return; this.weap(a, d.w, d.s); const w = curW(a); if (!w) return; const y0 = a.yaw, p0 = a.pitch; a.yaw = d.y; a.pitch = d.p; a.punchY = a.punchP = 0; w.clip = 99; shootOnce(a, w); a.yaw = y0; a.pitch = p0; a.animShot = game.time; return; }
    if (t === 'kn') { const a = A(d.a); if (!a || a === player) return; { const cw = curW(a); if (!cw || cw.def.type !== 'knife') this.weap(a, 'knife'); } const y0 = a.yaw, p0 = a.pitch; a.yaw = d.y; a.pitch = d.p; knifeAttack(a, !!d.s); a.yaw = y0; a.pitch = p0; return; }
    if (t === 'th') { const a = A(d.a); if (!a || a === player) return; a.animShot = game.time; if (nearCam(a.pos, 20)) Snd.play('throw', { pos: a.pos.clone(), range: 5 }); return; }
    if (t === 'he') { const o = A(d.o) || player; explodeHE({ pos: new V3(d.x, d.y, d.z), owner: o }); this.dropGren(d.g); return; }
    if (t === 'fl') { flashBang(new V3(d.x, d.y, d.z)); this.dropGren(d.g); return; }
    if (t === 'sm') { spawnSmoke(new V3(d.x, d.y, d.z)); Snd.play('smokePop', { pos: new V3(d.x, d.y, d.z), range: 10, curve: 1.4, rev: 0.2 }); this.dropGren(d.g); return; }
    if (t === 'k') { this.onKill(d); return; }
    if (t === 'hu') {
      const att = A(d.a); HUD.damage(att, d.d); if (game.mode === 'war') ww2Hurt(d.d);
      if (att && att.zkind) zmContactSound(att, player, att.zPin === player || att.zBite);
      else Snd.play(d.w === 'fall' ? 'land' : d.ar ? 'kevlar' : 'impFlesh', { vol: 0.85, rev: 0.02 });
      player.punchP += rand(0.01, 0.03) * Math.min(1, d.d / 30); player.punchY += rand(-0.02, 0.02);
      if (player.onGround) { player.vel.x *= 0.5; player.vel.z *= 0.5; }
      return;
    }
    if (t === 'pl') { this.onPlant(d); return; }
    if (t === 'df') { const a = A(d.a); Snd.play('defuse', a === player ? { vol: 0.8 } : { pos: bomb.pos.clone(), range: 6, curve: 2 }); if (a === player) HUD.hint(d.k ? '使用拆彈器拆除中…(5 秒)' : '拆除中…(沒有拆彈器需要 10 秒)', 2); return; }
    if (t === 'bx') { bombExplode(); return; }
    if (t === 'rd') { this.onRound(d); return; }
    if (t === 'er') {
      const win = d.w === player.team;
      HUD.center((d.w === 'CT' ? '反恐小組' : '恐怖分子') + ' 獲勝!', d.r + (win ? ` — 本回合勝利 +$${d.b}` : ''), 5, d.w === 'CT' ? '#8fc3ff' : '#ff9a72');
      game.state = 'end'; BuyUI.close(); RadioUI.close(); return;
    }
    if (t === 'bre') { game.state = 'end'; (d.pl || []).forEach((v, i) => { if (actors[i]) actors[i].brPlace = v; }); brShowWinner(d.w >= 0 ? actors[d.w] : null); return; }
    if (t === 'bgo') { brGameOver(); return; }
    if (t === 'bf' || t === 'bxp') { barrelNetEv(d); return; }
    if (t === 'tf' || t === 'tb') { tankNetEv(d); return; }
    if ((t === 'as' || t === 'wsec' || t === 'smt' || t === 'smb' || t === 'sma' || t === 'mpk' || t === 'mpx' || t === 'gs' || t === 'gpd' || t === 'wcl') && warNetEv(d)) return;
    if (t === 'ww2a' && ww2NetEv(d)) return;
    if (t === 'wend') { WAR.tk.CT = d.tk[0]; WAR.tk.T = d.tk[1]; WAR.winner = d.w || null; if (warLeader()) WAR.leaderKill = d.s || ''; HUD.center(d.w ? teamName(d.w) + ' 獲勝!' : '平手', d.s || `兵力 ${teamName('CT')} ${d.tk[0]} : ${d.tk[1]} ${teamName('T')}`, 5, '#ffcf6a'); return; }
    if (t === 'wgo') { WAR.tk.CT = d.tk[0]; WAR.tk.T = d.tk[1]; if (d.ss) warStatsApply(d.ss); warShowOver(d.w || null); return; }
    if (t === 'vx') { const v = VEH.list.find(x => x.id === d.id); if (v && !v.dead) vehBoomFx(v); return; }
    if (game.mode === 'zm' && /^(z|yds$|qtw$|bkc$|dq|tc|ls|rl)/.test(t) && zmNetEv(d)) return;   // 各章自己的事件也要送進去 (以前只收 z 開頭的)
    if (t === 'dn') { const v = actors[d.v]; if (v) brDownFx(v, d.k >= 0 ? actors[d.k] : null, d.w, d.hs); return; }
    if (t === 'rv') { const v = actors[d.v]; if (v) { v.hp = game.mode === 'war' ? WAR_REV_HP : 30; if (game.mode === 'zm') v.downed = false; brReviveFx(v, d.r >= 0 ? actors[d.r] : null); } return; }
    if (t === 'go') { game.score.CT = d.sc[0]; game.score.T = d.sc[1]; gameOver(); return; }
    if (t === 'an') { announce(d.s); return; }
    if (t === 'ra') { const a = A(d.a); if (a) radioSay(a, d.s, !!d.v, d.d || 0, true); return; }
    if (t === 'po') { HUD.moneyPop(d.s); return; }
    if (t === 'ffs') { ffSay(A(d.i)); return; }
    if (t === 'hi') { HUD.hint(d.s, d.d || 2); return; }
    if (t === 'pk') { Snd.play(d.k === 'weapon' ? 'pickup' : 'pin', { vol: 0.7 }); HUD.showWeapons(); HUD.hint(d.s, d.k === 'c4' ? 3 : 1.6); return; }
    if (t === 'br') {
      if (d.e) { HUD.hint(d.e, 1.5); Snd.play('deny', { vol: 0.6 }); }
      else { Snd.play(d.id === 'ammo' || String(d.id).startsWith('ammo') ? 'ammoLoad' : 'pickup', { vol: 0.75 }); HUD.showWeapons(); }
      return;
    }
  },
  dropGren(gid) { this.w.gone.add(gid); const i = grenades.findIndex(g => g.gid === gid); if (i >= 0) { scene.remove(grenades[i].mesh); grenades.splice(i, 1); } },
  weap(a, id, sil) {
    const d = WEAPONS[id]; if (!d) return;
    let w = a.weapons[d.slot]; if (!w || w.def !== d) w = a.weapons[d.slot] = { def: d, clip: 99, res: 0, sil: false, burst: false };
    if (sil != null) w.sil = !!sil; a.slot = d.slot;
  },
  makeActors(ro) {
    ro.forEach((r, i) => {
      let a = actors[i];
      const [name, team, skin, f, spot, squad] = r;
      if (a && (a.team !== team || (a.skin !== skin && !(f & 2)) || (skin === 4 && CAST.ww2Var(a.name) !== CAST.ww2Var(name)))) { scene.remove(a.model); a.model = buildActorModel(team, skin, name); a.skin = skin; a.team = team; a.model.visible = a !== player; }
      if (!a) { a = makeActor(name, team, !!(f & 1), skin); a.alive = false; a.model.visible = a !== player; a.netBuf = []; a.tp = -1; actors[i] = a; }
      a.nid = i; a.name = name; a.isBot = !!(f & 1); a.isHostage = !!(f & 2); a.isRemote = !!(f & 4) || !!(f & 8); a.spot = spot; a.squad = squad | 0; a.skill = DIFF.normal;
      if (a.isHostage) a.weapons = [null, null, null, null, null];
      const zs = team === 'T' && SKINS.T[skin]; a.zkind = zs && zs.zkind || null;
      if (a.zkind) { zmInitLook(a, skin); zmInitSeed(a, i); }
    });
  },
  // 進場:分段載入,中間讓畫面更新、讓訊息送得出去
  async onStart(d) {
    const tok = ++this.loadTok, L = this.loading = { q: [], run: false }, step = async (txt, k) => { WIRE.bar(txt, k); await WIRE.breathe(); return tok === this.loadTok; };
    this.started = true; this.world();
    try {
      $('over').classList.add('hide'); $('menu').classList.add('hide'); $('pause').classList.add('hide'); this.showLobby(false);
      if (!await step('建立地圖', 8)) return;
      if (ZM.weather) zmClear();
      game.mode = d.mode; game.map = d.map; game.wins = d.wins;
      game.quality = optVal('quality'); game.sens = +$('sens').value; game.diff = 'normal';
      prepareView();
      setWorld('builtin'); loadBuiltinMap(d.map);
      if (!await step('佈置街景', 30)) return;
      cityDress(); buildRadarImage();
      if (!await step('準備人物', 42)) return;
      for (const a of actors) scene.remove(a.model);
      actors = []; this.makeActors(d.ro);
      player = actors[d.you]; player.isBot = false; player.isRemote = false; player.tp = -1; game.team = player.team; player.model.visible = false;
      clearDecals(); clearRoundObjects(); resetSpectator();
      if (!await step('準備裝備', 55)) return;
      VM.build(player.team, player.skin);
      if (!await step('準備任務', 65)) return;
      game.time = d.gt; game.state = d.st === 'menu' ? 'freeze' : d.st; game.round = d.rd; game.score = { CT: d.sc[0], T: d.sc[1] }; game.paused = false;
      camera.fov = 74; camera.updateProjectionMatrix();
      Snd.resume(); Snd.setVol(+$('vol').value); Snd.startWind();
      showHUD(true); $('deadInfo').classList.add('hide');
      const again = L.q.some(m => m.t === 'rd');                   // 新的一局已經開始了:佈置交給那則訊息,不要做兩次
      brHideWorld();
      if (game.mode === 'war') { if (!again) warClientStart(d.wr); HUD.center('已加入戰爭模式', '點一下畫面開始操作 · 你是 ' + teamName(player.team), 4, '#ffcf6a'); }
      else if (game.mode === 'zm') { if (!again) zmClientStart(d.zr); for (const a of actors) if (a.zkind) a.model.visible = false; HUD.center('已加入屍潮求生', '點一下畫面開始操作 · 和隊友一起抵達撤離點', 4, '#a6f07a'); }
      else if (game.mode === 'br') { if (!again) brClientStart(d.br, d.dr); HUD.center('已加入吃雞模式', player.drop === 'plane' ? '點一下畫面開始操作 · 按空白鍵跳傘' : '點一下畫面開始操作', 4, '#9fe8b0'); }
      else HUD.center('已加入連線對戰', '點一下畫面開始操作 · 你是 ' + teamName(player.team), 4, player.team === 'CT' ? '#8fc3ff' : '#ff9a72');
      if (again) HUD.center('', '', 0);                             // 新一局有自己的標題,不要疊在一起
      this.drain(L);
      if (!await step('準備光影', 76)) return;
      // 先把整張地圖的著色器和貼圖準備好,不要等轉頭第一次看到才做;上一張地圖的顯示記憶體也在這之後釋放
      camera.position.copy(player.pos); camera.position.y += STAND_EYE; GPUMEM.due = 0; try { updateSun(camera.position); } catch (e) { /* 忽略 */ }
      if (!await gpuWarmSlow(k => step('準備光影', Math.round(76 + k * 20)))) return;
      GPUMEM.due = 2; try { render(); } catch (e) { console.error(e); }
      if (!await step('完成', 100)) return;
      this.drain(L);
    } catch (e) { console.error(e); }
    if (tok !== this.loadTok) return;
    this.loading = null; WIRE.bar(''); this.lastRx = performance.now(); this.send({ t: 'rdy' });
    if (!locked()) showPause();
  },
  drain(L) { L.run = true; const q = L.q; L.q = []; for (const m of q) try { this.clientRecv(m); } catch (e) { console.error(e); } L.run = false; },
  world() { this.w = { S: null, me: null, pos: [], G: [], V: {}, ok: false, fq: -1, sq: -1, gone: new Set(), off: null, jit: 12, dly: 110 }; },
  // 穩的通道:狀態的差異
  onSlow(d) {
    const w = this.w;
    if (d.p !== undefined) w.S = WIRE.patch(w.S, d.p);
    if (d.me !== undefined) w.me = WIRE.patch(w.me, d.me);
    for (const [i, r] of d.P || []) w.pos[i] = WIRE.un(r);
    if (!w.S) return;
    w.sq = d.q; w.ok = true; this.onSnap(this.compose(d.gt, false));
  },
  // 快的通道:位置。慢到的、次別不對的 (重生或傳送前的位置) 都丟掉
  onFast(buf) {
    const w = this.w, d = WIRE.unpack(buf); if (!this.started || !w.S || d.q <= w.fq || d.q < w.sq) return;
    w.fq = d.q;
    // 用主機送出的時間排列,不用收到的時間:網路忽快忽慢時,別人的動作還是平順的
    const est = performance.now() - d.ht;
    if (w.off === null || Math.abs(est - w.off) > 400) { w.off = est; w.jit = 12; }
    else { const e = est - w.off; w.off += e * (e < 0 ? 0.25 : 0.04); w.jit += (Math.abs(e) - w.jit) * 0.05; }
    w.dly += (100 + Math.min(170, w.jit * 2.5) - w.dly) * 0.03; w.t = d.ht + w.off;
    const seen = new Set();
    for (const [i, r] of d.rows) { const s = w.S.A[i]; if (s && s[9] === r[6]) { w.pos[i] = WIRE.un(r); seen.add(i); } }
    w.G = d.tail ? d.tail[0].filter(g => !w.gone.has(g[0])) : [];
    if (d.tail) for (const r of d.tail[1]) w.V[r[0]] = r.slice(1);
    if (w.ok) { this.onSnap(this.compose(d.gt, true)); return; }
    actors.forEach((a, i) => { if (a !== player && w.pos[i]) this.posIn(a, w.pos[i]); });
  },
  compose(gt, fast) {
    const w = this.w, S = w.S;
    return Object.assign({}, S, { gt, fast, me: w.me, G: w.G, I: Object.values(S.I),
      A: S.A.map((r, i) => { const p = w.pos[i] || [0, 0, 0, 0, 0, 0]; return [p[0], p[1], p[2], p[3], p[4], r[0] | p[5], ...r.slice(1, 9)]; }),
      V: S.V ? Object.values(S.V).map(r => { const m = w.V[r[0]]; if (!m) return null; const c = r.slice(); WIRE.VM.forEach((k, j) => { c[k] = m[j]; }); return c; }).filter(Boolean) : undefined });
  },
  posIn(a, p) {
    if (!a.netBuf) a.netBuf = []; const B = a.netBuf, n = B.length; let t = this.w.t || performance.now();
    if (n && t <= B[n - 1].t) { if (n === 1) B[0].t = t - 1; else t = B[n - 1].t + 1; }
    B.push({ t, x: p[0], y: p[1], z: p[2], yw: p[3], pt: p[4] }); if (n > 14) B.shift();
  },
  onRoster(ro) { this.makeActors(ro); if (player) { player.isBot = false; player.isRemote = false; } },
  onRound(d) {
    game.round = d.rd; game.tSite = d.ts; game.state = 'freeze';
    clearRoundObjects(); if (decals.length > 140) clearDecals();
    resetSpectator();
    d.sp.forEach((s, i) => {
      const a = actors[i]; if (!a) return;
      const [x, y, z, yw, al, tp] = s;
      a.tp = tp; a.alive = !!al; a.deathT = 0; a.hp = 100; a.planting = null; a.reloading = false; a.zoom = 0; a.vel.set(0, 0, 0);
      a.pos.set(x, y, z); a.yaw = yw; a.pitch = 0; a.punchP = a.punchY = 0; a.crouch = false; a.height = STAND_H; a.eyeH = STAND_EYE; a.onGround = true;
      a.netBuf = [{ t: performance.now(), x, y, z, yw, pt: 0 }];
      a.model.rotation.set(0, yw, 0); a.model.position.copy(a.pos);
      if (a.isHostage) { a.rescued = false; a.model.visible = true; }
      else a.model.visible = a !== player && (!a.zkind || a.alive);
    });
    const p = player;
    p.sched = []; p.blindUntil = 0; p.accum = 0; p.nextFire = 0; p.switchEnd = 0; p.silEnd = 0; p.burstQueue = 0; p.rezoomAt = 0;
    camera.fov = 74;
    $('deadInfo').classList.add('hide');
    if (d.wr) {
      game.state = 'live'; $('over').classList.add('hide'); for (const a of actors) a.kills = 0;
      warClientStart(d.wr); if (player.alive) { switchSlot(player, 0, true); }
      HUD.center('戰爭模式', '佔領據點 A–E,讓敵軍兵力歸零!F 上車 · M 地圖', 6, '#ffcf6a'); return;
    }
    if (d.zr) {
      game.state = 'live'; $('over').classList.add('hide'); for (const a of actors) { a.kills = 0; a.zSpec = 0; a.revives = 0; }
      zmClientStart(d.zr); if (player.alive) switchSlot(player, 0, true); if (!zmCine()) zmIntro(); return;
    }
    if (d.br) {
      game.state = 'live'; for (const a of actors) { a.drop = a.alive ? 'plane' : null; a.model.visible = false; a.brPlace = 0; a.kills = 0; }
      brClientStart(d.br, 'plane'); VM.set('knife'); VM.setSil(false);
      HUD.center('吃雞模式', '按 空白鍵 從飛機跳傘 · 落地後撿武器,待在安全區內,活到最後!', 6, '#9fe8b0'); return;
    }
    if (actors[d.c] === p) HUD.center('第 ' + game.round + ' 回合', '你攜帶著 C4!前往 A 或 B 包點,按 5 拿出炸彈並按住左鍵安裝', FREEZE_TIME + 2, '#9cff7a');
    else if (game.mode === 'cs') HUD.center('第 ' + game.round + ' 回合', p.team === 'CT' ? '人質救援:找到人質,按 E 帶他們回 CT 重生區' : '人質救援:守住人質,別讓 CT 救走', FREEZE_TIME + 2);
    else HUD.center('第 ' + game.round + ' 回合', '購買時間 — 按 B 開啟購買選單,按 < > 購買子彈', FREEZE_TIME);
  },
  onKill(d) {
    const v = actors[d.v], k = d.k >= 0 ? actors[d.k] : null; if (!v) return;
    v.alive = false; v.hp = 0; v.deathT = 0; v.vel.set(0, 0, 0); v.reloading = false; v.zoom = 0; v.planting = null; v.sched = [];
    v.deathDir = d.dd || 1; v.deathRoll = d.dr || 0; v.deathHS = !!d.hs; v.deathBlast = WW2_BOOM.has(d.w); v._bd = null;
    if (d.cut && v.zkind) InfectedDamage.finish(v, d.cut);
    if (!v.isHostage && !v.drop && !v.veh) CINE.pool(v.pos, d.cut ? 2 : 1.45);
    if (k === player && v !== player) HUD15.hit(true);
    if (d.hs && !v.isHostage) headBurst(v, null);
    if (!v.isHostage) Snd.play('bodyFall', { pos: v.pos.clone(), vol: 0.9, delay: 0.35, range: 6, curve: 1.8, rev: 0.05 });
    if (game.mode === 'war' && !v.isHostage) ww2OnKill(v, d.w, d.hs, null);
    if (v.zkind !== 'common') HUD.killfeed(k, v, d.w, d.hs);
    if (v === player) onPlayerDeath(k);
  },
  makeBombMesh(yaw) {
    if (bomb.mesh) scene.remove(bomb.mesh);
    bomb.mesh = itemMesh('c4planted'); bomb.mesh.position.copy(bomb.pos); bomb.mesh.rotation.y = yaw || 0; scene.add(bomb.mesh);
    if (!bomb.led) bomb.led = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.spark, color: 0xff2010, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    bomb.led.position.copy(bomb.pos).add(new V3(0, 0.1, 0)); bomb.led.scale.setScalar(0.25); bomb.led.visible = false; scene.add(bomb.led);
    bomb.nextBeep = game.time + 0.6; bomb.ledT = 0;
  },
  onPlant(d) {
    bomb.state = 'planted'; bomb.wasPlanted = true; bomb.carrier = null; bomb.site = d.s; bomb.explodeAt = d.ea;
    bomb.pos.set(d.x, d.y, d.z); this.makeBombMesh(d.yw);
    Snd.play('c4plant', { pos: bomb.pos.clone(), range: 8, curve: 1.6 });
    HUD.center('C4 炸彈已安裝!', bomb.site + ' 包點 — ' + (player.team === 'CT' ? '快去拆除!' : '守住炸彈!'), 3, '#ff6a4a');
  },
  onSnap(s) {
    const now = performance.now();
    // 對時只看快的通道 (補送的狀態可能是好一會兒以前的);太久沒有時才用穩的
    if (s.fast) this.w.ft = now;
    if (s.fast || now - (this.w.ft || 0) > 1000) { if (Math.abs(game.time - s.gt) > 0.35) game.time = s.gt; else game.time += (s.gt - game.time) * 0.15; }
    const prev = game.state;
    if (game.state !== 'over') game.state = s.st;
    game.round = s.rd; game.score.CT = s.sc[0]; game.score.T = s.sc[1];
    game.freezeEnd = s.fe; game.roundEnd = s.re; game.buyEnd = s.be; game.tSite = s.ts;
    if (prev === 'freeze' && s.st === 'live') HUD.center('', '', 0);
    if (s.z) brZoneFromNet(s.z);
    if (s.V) vehFromNet(s.V);
    if (s.W) warFromNet(s.W);
    if (s.Z) zmFromNet(s.Z);
    const p = player, money0 = p.money;
    s.A.forEach((r, i) => {
      const a = actors[i]; if (!a) return;
      const [x, y, z, yw, pt, f, hp, wid, mo, ki, de, ar, tp, ping] = r;
      a.hp = hp; a.money = mo; a.kills = ki; a.deaths = de; a.armor = ar; a.ping = ping; a.hasKit = !!(f & 128); a.helmet = !!(f & 256);
      const alive = !!(f & 1);
      if (a !== p) a.drop = f & 512 ? 'plane' : f & 1024 ? 'fall' : f & 2048 ? 'chute' : null;
      a.downed = !!(f & 4096); a.revFlag = f & 8192 ? (a.revFlag || game.time) : 0;
      if (a === p) {
        if (tp !== p.tp) {
          p.tp = tp; p.pos.set(x, y, z); p.vel.set(0, 0, 0); p.yaw = yw; p.pitch = 0; p.onGround = true; p.crouch = false; p.height = STAND_H;
          if (alive && !p.alive) { if (game.mode === 'war') ww2Corpse(p); p.alive = true; p.deathT = 0; p.model.visible = false; $('deadInfo').classList.add('hide'); resetSpectator(); }
        }
        if (!alive && p.alive) { p.alive = false; p.hp = 0; onPlayerDeath(null); }
        return;
      }
      if (alive && !a.alive) { if (a.zDamage) InfectedDamage.restore(a); if (game.mode === 'war') ww2Corpse(a); a.alive = true; a.deathT = 0; a.netBuf = []; if (specHidden !== a && !a.rescued) a.model.visible = true; }
      else if (!alive && a.alive) { a.alive = false; a.deathT = 0; }
      if (tp !== a.tp) { a.tp = tp; a.netBuf = []; }
      if (s.fast || !a.netBuf || !a.netBuf.length) this.posIn(a, r);
      a.crouch = !!(f & 2); a.height = a.crouch ? CROUCH_H : STAND_H; a.onGround = !!(f & 4); a.reloading = !!(f & 8);
      a.planting = f & 16 ? (a.planting || { t0: game.time }) : null;
      if (a.isHostage) { a.rescued = !!(f & 64); if (a.model.visible === a.rescued && specHidden !== a) a.model.visible = !a.rescued; }
      else if (wid) this.weap(a, wid, f & 32);
    });
    // 自己的武器與裝備 (主機為準;剛開槍 / 換彈中的彈數以本機預測為準)
    const me = s.me;
    if (me) {
      this.applying = true;
      const recent = now - this.lastSlotT < 600;
      let curChanged = false;
      for (const sl of [0, 1, 2, 4]) {
        const hw = me.w[sl], lw = p.weapons[sl];
        if (!hw) { if (lw) { p.weapons[sl] = null; if (sl === p.slot) curChanged = true; } continue; }
        if (!lw || lw.def.id !== hw[0]) { p.weapons[sl] = { def: WEAPONS[hw[0]], clip: hw[1], res: hw[2], sil: !!hw[3], burst: !!hw[4] }; if (sl === p.slot) curChanged = true; }
        else {
          if (game.time - p.lastShot > 0.5 && !p.reloading && game.time > p.switchEnd) { lw.clip = hw[1]; lw.res = hw[2]; }
          if (game.time > p.silEnd + 0.3) { if (lw.sil !== !!hw[3] && sl === p.slot) VM.setSil(!!hw[3]); lw.sil = !!hw[3]; }
        }
      }
      const n0 = p.nades;
      p.nades = { he: me.n[0], flash: me.n[1], smoke: me.n[2] };
      if (!recent && p.nades[me.ns]) p.nadeSel = me.ns;
      const had3 = !!p.weapons[3]; syncNades(p);
      if (p.slot === 3 && !!p.weapons[3] !== had3) curChanged = true;
      p.nvg = !!me.nv; if (!p.nvg) p.nvgOn = false;
      if (!p.weapons[p.slot]) switchSlot(p, p.weapons[me.s] ? me.s : bestSlot(p), true);
      else if (me.s !== p.slot && p.weapons[me.s] && !recent && game.time > p.nextFire) switchSlot(p, me.s, true);
      else if (curChanged) switchSlot(p, p.slot, true);
      if (n0.he !== p.nades.he || n0.flash !== p.nades.flash || n0.smoke !== p.nades.smoke) HUD.showWeapons();
      this.applying = false;
    }
    if (BuyUI.open && money0 !== p.money) BuyUI.render();
    // 地上的裝備
    const seen = new Set();
    for (const r of s.I) {
      const [nid, kind, id, x, y, z, sil, clip, res] = r; seen.add(nid);
      let it = items.find(q => q.nid === nid);
      if (!it) {
        const w = kind === 'weapon' && WEAPONS[id] ? { def: WEAPONS[id], clip, res, sil: !!sil, burst: false } : undefined;
        it = spawnItem(kind, id, new V3(x, y, z), new V3(), null, w); it.nid = nid; it.rest = true;
        if (jyHang(it)) { /* 掛在牆上 */ }
        else if (it.mesh.userData.gold) { it.mesh.rotation.x = 0; it.mesh.rotation.z = 0; }
        else if (kind === 'weapon') { it.mesh.rotation.x = 0; it.mesh.rotation.z = Math.PI / 2; }
        else if (kind === 'nade') it.mesh.rotation.x = Math.PI / 2;
      }
      it.pos.set(x, y, z); it.mesh.position.copy(it.pos); if (kind === 'nade') it.mesh.position.y += NADE_LIFT; if (it.w) { it.w.clip = clip; it.w.res = res; }
    }
    for (let i = items.length - 1; i >= 0; i--) if (!seen.has(items[i].nid)) removeItem(items[i]);
    // 飛行中的投擲物
    const gs = new Set();
    for (const r of s.G) {
      const [gid, type, x, y, z] = r; gs.add(gid);
      let g = grenades.find(q => q.gid === gid);
      if (!g) { const mesh = nadeMesh(type, 1.5); scene.add(mesh); g = { gid, type, pos: new V3(x, y, z), tgt: new V3(x, y, z), mesh }; grenades.push(g); mesh.position.copy(g.pos); }
      g.tgt.set(x, y, z);
    }
    for (let i = grenades.length - 1; i >= 0; i--) if (!gs.has(grenades[i].gid)) { scene.remove(grenades[i].mesh); grenades.splice(i, 1); }
    // C4
    const B = s.b;
    if (bomb.state !== 'exploded' || B[0] === 'none') bomb.state = B[0];
    bomb.carrier = B[4] >= 0 ? actors[B[4]] : null; bomb.defuser = B[5] >= 0 ? actors[B[5]] : null;
    bomb.explodeAt = B[6]; bomb.defuseStart = B[7]; bomb.defuseEnd = B[8]; bomb.site = B[9] || null;
    bomb.item = B[10] >= 0 ? items.find(q => q.nid === B[10]) || null : null;
    if (bomb.state === 'planted') { if (!bomb.mesh) { bomb.pos.set(B[1], B[2], B[3]); this.makeBombMesh(0); } }
    else if (bomb.state !== 'exploded') bomb.pos.set(B[1], B[2], B[3]);
  },

  // ---------------- 客戶端:每格 ----------------
  clientTick(dt) {
    const rt = performance.now() - this.w.dly;
    for (const a of actors) {
      if (a === player || !a.netBuf || !a.netBuf.length) continue;
      const B = a.netBuf; let s0 = B[B.length - 1], s1 = s0, k = 0;
      if (rt <= B[0].t) s0 = s1 = B[0];
      else for (let i = B.length - 1; i > 0; i--) if (B[i - 1].t <= rt) { s0 = B[i - 1]; s1 = B[i]; k = s1.t > s0.t ? clamp((rt - s0.t) / (s1.t - s0.t), 0, 1) : 1; break; }
      const px = a.pos.x, pz = a.pos.z;
      a.pos.set(s0.x + (s1.x - s0.x) * k, s0.y + (s1.y - s0.y) * k, s0.z + (s1.z - s0.z) * k);
      a.yaw = s0.yw + angDiff(s0.yw, s1.yw) * k; a.pitch = s0.pt + (s1.pt - s0.pt) * k;
      if (a.alive && dt > 0) {
        let vx = (a.pos.x - px) / dt, vz = (a.pos.z - pz) / dt; if (Math.hypot(vx, vz) > 14) vx = vz = 0;
        const q = Math.min(1, dt * 8); a.vel.x += (vx - a.vel.x) * q; a.vel.z += (vz - a.vel.z) * q;
      }
    }
    for (const g of grenades) { if (!g.tgt) continue; g.pos.lerp(g.tgt, Math.min(1, dt * 14)); g.mesh.position.copy(g.pos); g.mesh.rotation.x += dt * 8; g.mesh.rotation.z += dt * 5; }
    // 送出自己的狀態 (每秒 30 次)
    this.inT += dt;
    const p = player;
    if (this.inT >= 1 / 30 && p.alive) {
      this.inT = 0;
      const r3 = v => Math.round(v * 1000) / 1000, r2 = v => Math.round(v * 100) / 100;
      const busyMenu = BuyUI.open || RadioUI.open;
      const msg = { t: 'i', q: ++this.iq, tp: p.tp, x: r3(p.pos.x), y: r3(p.pos.y), z: r3(p.pos.z), vx: r2(p.vel.x), vy: r2(p.vel.y), vz: r2(p.vel.z), yw: r3(p.yaw), pt: r3(p.pitch), c: p.crouch ? 1 : 0, g: p.onGround ? 1 : 0, zm: p.zoom | 0, l: mouse.left && !busyMenu && !p.drop ? 1 : 0, e: keys.KeyE ? 1 : 0, h: keys.KeyH || (TOUCH.on && keys.KeyE) ? 1 : 0, dr: p.drop === 'plane' ? 1 : p.drop === 'fall' ? 2 : p.drop === 'chute' ? 3 : 0, vs: islandMode() ? vehInputState() : undefined, rl: p.zTk && p.zL ? [r2(p.zL.x), r2(p.zL.z)] : p.zBd && p.zBl ? [r2(p.zBl.x), r2(p.zBl.z)] : undefined };
      // 位置掉了沒關係;按鍵一有變化就另外走一次保證送到的通道
      const kb = [msg.l, msg.e, msg.h, msg.c, msg.dr, msg.zm, msg.tp, msg.vs ? msg.vs[12] : ''].join(), ok = WIRE.up(this.fast);
      if (ok) WIRE.push(this.fast, JSON.stringify(msg));
      if (!ok || kb !== this.kb) { this.kb = kb; this.send(msg); }
    }
  },

  // 主機分頁切到背景時瀏覽器會停掉畫面更新;用 Worker 計時讓模擬繼續跑,朋友才不會卡住
  startWorker() {
    if (this.worker) return;
    try {
      this.worker = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' })));
      this.worker.onmessage = () => {
        // 有些瀏覽器在視窗被整個蓋住時,不說自己是背景,但畫面已經停了:超過 0.3 秒沒有畫格也算
        if ((!document.hidden && performance.now() - (frame.at || 0) < 300) || !this.host || !inGame() || game.state === 'over' || game.paused) return;
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; frameDt = dt;
        game.time += dt; update(dt);
      };
    } catch (e) { /* 忽略 */ }
  },
};
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
// 只傳給某位玩家的提示 (主機本人直接顯示)
function popA(a, s) { if (a === player) HUD.moneyPop(s); else NET.toA(a, { t: 'po', s }); }
function hintA(a, s, d) { if (a === player) HUD.hint(s, d); else NET.toA(a, { t: 'hi', s, d }); }
