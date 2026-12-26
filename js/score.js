'use strict';
// ======================================================================
//  屍潮求生的配樂:片頭 (theme)、探索 (tense)、等撤離載具 (finale)、結尾 (ending)
//  音樂檔放在 assets/music/,把檔名填進 SCORE_FILES 就會播;沒有填的段落維持原本的環境音
//  屍潮來的時候讓位給戰鼓 (HordeMusic)
// ======================================================================
const SCORE_FILES = {};   // 例:{ theme: 'theme-v1.mp3', tense: 'tense-v1.mp3', finale: 'finale-v1.mp3', ending: 'ending-v1.mp3' }
const SCORE_VOL = { theme: 0.32, tense: 0.13, finale: 0.3, ending: 0.36 }, SCORE_LOOP = { tense: 1, finale: 1 };
const Score = {
  buf: {}, busy: {}, now: null, want: null, node: null,
  async load(k) {
    if (this.buf[k] || this.busy[k] || !SCORE_FILES[k] || !Snd.ready) return; this.busy[k] = 1;
    try { const r = await fetch('assets/music/' + SCORE_FILES[k]); if (!r.ok) throw Error(r.status); this.buf[k] = await Snd.ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.warn('配樂載入失敗', k, e); }
  },
  fade(sec) { const n = this.node; if (!n) return; this.node = null; const t = Snd.ctx.currentTime, g = n.g.gain, v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); g.linearRampToValueAtTime(0, t + sec); n.s.stop(t + sec + 0.05); },
  set(k, duck = 1) {
    if (!Snd.ready) return; if (k && !SCORE_FILES[k]) k = null;
    if (k !== this.now) { if (k && !this.buf[k]) { this.load(k); if (this.now) { this.fade(1.5); this.now = null; } return; } this.fade(k ? 1.8 : 1.2); this.now = k; if (k) { const c = Snd.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf[k]; s.loop = !!SCORE_LOOP[k]; g.gain.value = 0; s.connect(g); g.connect(Snd.master); s.onended = () => { s.disconnect(); g.disconnect(); }; s.start(); this.node = { s, g }; } }
    if (this.node) this.node.g.gain.setTargetAtTime(SCORE_VOL[k] * duck, Snd.ctx.currentTime, duck < 1 ? 0.25 : 0.8);
  },
  tick() {
    if (!isZm()) return this.set(null);
    const live = game.state === 'live', last = ZM.pts && ZM.stage >= ZM.pts.length - 1;
    this.set(ZM.outro ? 'ending' : ZM.cine ? 'theme' : !live ? (this.now === 'ending' && ZM.win ? 'ending' : null) : last ? 'finale' : 'tense', live && ZM.hordeOn && !last ? 0.25 : 1);
  },
};
