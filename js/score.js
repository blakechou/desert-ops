'use strict';
// ======================================================================
//  屍潮求生的配樂:片頭 (theme)、探索 (tense)、等撤離載具 (finale)、結尾 (ending)
//  音樂檔放在 assets/music/,把檔名填進 SCORE_FILES 就會播;沒有填的段落維持原本的環境音
//  屍潮來的時候讓位給戰鼓 (HordeMusic)
// ======================================================================
const SCORE_FILES = { theme: 'theme-v1.mp3', tense: 'tense-v1.mp3', train: 'train-v1.mp3', finale: 'finale-v1.mp3', ending: 'ending-v1.mp3' };   // tense、finale 已剪成頭尾相接的循環
const SCORE_VOL = { theme: 0.45, tense: 0.1, train: 0.12, finale: 0.2, ending: 0.42 }, SCORE_LOOP = { tense: 1, train: 1, finale: 1 };
const scoreExp = () => ((isZm() && inGame() ? ZM.ch : +optVal('zmch')) == 18 ? 'train' : 'tense');   // 探索音樂:第十八章整章在列車上,用自己的一首
const Score = {
  buf: {}, busy: {}, now: null, want: null, node: null,
  raw: {}, retry: {},
  // 先把檔案抓下來放著 (壓縮檔,很小);要播之前才解碼
  warm(k) { if (!this.raw[k]) { this.raw[k] = fetch('assets/music/' + SCORE_FILES[k]).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }); this.raw[k].catch(() => { this.raw[k] = null; }); } return this.raw[k]; },
  async load(k) {
    if (SAFE || this.buf[k] || this.busy[k] || !SCORE_FILES[k] || !Snd.ready || Date.now() < (this.retry[k] || 0)) return; this.busy[k] = 1;
    try { this.buf[k] = await sndDecode((await this.warm(k)).slice(0)); } catch (e) { this.retry[k] = Date.now() + 15000; console.warn('配樂載入失敗', k, e); }
    this.busy[k] = 0;
  },
  // 解碼後每段佔 15~35 MB:只留正在播的和接下來要用的
  keep(...ks) { for (const k in this.buf) if (k !== this.now && !ks.includes(k)) delete this.buf[k]; for (const k of ks) this.load(k); },
  fade(sec) { const n = this.node; if (!n) return; this.node = null; const t = Snd.ctx.currentTime, g = n.g.gain, v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); g.linearRampToValueAtTime(0, t + sec); n.s.stop(t + sec + 0.05); },
  set(k, duck = 1) {
    if (!Snd.ready) return; if (k && !SCORE_FILES[k]) k = null;
    if (k !== this.now) { if (k && !this.buf[k]) { this.load(k); if (this.now) { this.fade(1.5); this.now = null; } return; } this.fade(k ? 1.8 : 1.2); this.now = k; if (k) { const c = Snd.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf[k]; s.loop = !!SCORE_LOOP[k]; g.gain.value = 0; s.connect(g); g.connect(Snd.master); s.onended = () => { s.disconnect(); g.disconnect(); }; s.start(); this.node = { s, g }; } }
    if (this.node) this.node.g.gain.setTargetAtTime(SCORE_VOL[k] * duck, Snd.ctx.currentTime, duck < 0.5 ? 0.25 : k === 'theme' && !ZM.cine ? 1.5 : SCORE_LOOP[k] && k !== 'finale' ? 0.8 : 0.3);
  },
  tick() {
    if (!isZm()) return this.set(null);
    const X = scoreExp(), live = game.state === 'live', last = ZM.pts && ZM.stage >= ZM.pts.length - 1;
    // 片頭只有幾秒,主題曲延續到開場後約 40 秒;屍潮來了或已經推進到第二個檢查點就讓給探索音樂
    if (ZM.cine) this.t0 = game.time;
    const intro = live && !ZM.cine && this.now === 'theme' && ZM.stage < 2 && !ZM.hordeOn && game.time - this.t0 < 38;
    if (ZM.outro || !live) this.keep('ending'); else if (ZM.cine || intro) LITE ? this.keep('theme') : this.keep('theme', X); else if (last) LITE ? this.keep('finale') : this.keep('finale', 'ending'); else if (ZM.stage >= ZM.pts.length - 2) LITE ? this.keep(X) : this.keep(X, 'finale'); else this.keep(X);
    this.set(ZM.outro ? 'ending' : ZM.cine || intro ? 'theme' : !live ? (this.now === 'ending' && ZM.win ? 'ending' : null) : last ? 'finale' : X, live && ZM.hordeOn && !last ? 0.25 : intro ? 0.5 : 1);
  },
};
// 選單選到屍潮求生就先抓片頭和探索的音樂,開場才來得及
setInterval(() => { if (Snd.ready && (isZm() || optVal('mode') === 'zm')) { if (SAFE) return; Score.warm('theme'); Score.warm(scoreExp()); if (isZm() && inGame()) { Score.warm('finale'); Score.warm('ending'); } } }, 1500);
