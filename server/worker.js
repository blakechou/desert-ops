// ======================================================================
//  房間列表 + 中繼金鑰 (Cloudflare Worker + Durable Object)
//   GET  /rooms  公開房間列表
//   POST /room   開房的人登記 / 更新 (每 20 秒一次,75 秒沒更新就下架)
//   POST /close  關房
//   GET  /ice    發一組會過期的中繼金鑰 (真正的金鑰只存在 Cloudflare 的 secret)
//  POST 內容用 text/plain 的 JSON,瀏覽器就不用先送預檢
// ======================================================================
const ROOM_TTL = 75e3, MAX_ROOMS = 200, ICE_TTL = 12 * 3600, ICE_IP_HOUR = 30, ICE_DAY = 1000, ROOM_IP = 5;

const allowed = env => (env.ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
const json = (d, status, origin) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': origin, vary: 'Origin' } });
const text = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, '').trim().slice(0, n);
const int = (v, a, b) => Math.min(b, Math.max(a, Math.floor(Number(v)) || 0));

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '', path = new URL(req.url).pathname;
    if (!allowed(env).includes(origin)) return new Response('forbidden', { status: 403 });
    const lobby = env.LOBBY.get(env.LOBBY.idFromName('main')), ip = req.headers.get('CF-Connecting-IP') || '?';
    try {
      if (req.method === 'GET' && path === '/rooms') return json({ rooms: await lobby.list() }, 200, origin);
      if (req.method === 'GET' && path === '/ice') {
        if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return json({ error: 'no-turn' }, 503, origin);
        if (!await lobby.takeIce(ip)) return json({ error: 'limit' }, 429, origin);
        const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, { method: 'POST', headers: { authorization: 'Bearer ' + env.TURN_KEY_API_TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ ttl: ICE_TTL }) });
        if (!r.ok) return json({ error: 'turn-' + r.status }, 502, origin);
        const d = await r.json(); return json({ iceServers: [].concat(d.iceServers || []), ttl: ICE_TTL }, 200, origin);
      }
      if (req.method === 'POST' && (path === '/room' || path === '/close')) {
        const s = await req.text(); if (s.length > 2000) return json({ error: 'big' }, 413, origin);
        let d; try { d = JSON.parse(s); } catch (e) { return json({ error: 'json' }, 400, origin); }
        if (!d || !/^[A-Z0-9]{5}$/.test(d.code) || typeof d.key !== 'string' || !/^[a-z0-9-]{16,64}$/.test(d.key)) return json({ error: 'bad' }, 400, origin);
        const e = path === '/close' ? await lobby.close(d.code, d.key) : await lobby.put({ code: d.code, name: text(d.name, 12) || '玩家', mode: text(d.mode, 12), info: text(d.info, 40), diff: text(d.diff, 8), n: int(d.n, 1, 10), max: int(d.max, 1, 10), ing: d.ing ? 1 : 0, ver: int(d.ver, 0, 99999) }, d.key, ip);
        return e ? json({ error: e }, 409, origin) : json({ ok: 1 }, 200, origin);
      }
      return json({ error: 'not-found' }, 404, origin);
    } catch (e) { console.error(e); return json({ error: 'server' }, 500, origin); }
  },
};

// 房間與次數都存在 storage:物件閒置時會被收掉,記憶體不可靠
import { DurableObject } from 'cloudflare:workers';
export class Lobby extends DurableObject {
  async rooms() {
    const now = Date.now(), out = [];
    for (const [k, r] of await this.ctx.storage.list({ prefix: 'r:' })) if (now - r.t > ROOM_TTL) await this.ctx.storage.delete(k); else out.push(r);
    return out;
  }
  async list() { return (await this.rooms()).sort((a, b) => b.t0 - a.t0).map(r => r.pub); }
  async put(pub, key, ip) {
    const all = await this.rooms(), old = all.find(r => r.pub.code === pub.code);
    if (old && old.key !== key) return 'taken';
    if (!old && (all.length >= MAX_ROOMS || all.filter(r => r.ip === ip).length >= ROOM_IP)) return 'full';
    await this.ctx.storage.put('r:' + pub.code, { pub, key, ip, t0: old ? old.t0 : Date.now(), t: Date.now() }); return '';
  }
  async close(code, key) { const r = await this.ctx.storage.get('r:' + code); if (r && r.key === key) await this.ctx.storage.delete('r:' + code); return ''; }
  // 每個來源每小時、全站每天都有上限,避免有人拿中繼去做別的事
  async takeIce(ip) {
    const now = Date.now(), h = Math.floor(now / 36e5), d = Math.floor(now / 864e5); let c = await this.ctx.storage.get('ice');
    if (!c || c.h !== h) c = { h, d, day: c && c.d === d ? c.day : 0, ip: {} };
    if (c.day >= ICE_DAY || (c.ip[ip] || 0) >= ICE_IP_HOUR) return false;
    c.ip[ip] = (c.ip[ip] || 0) + 1; c.day++; await this.ctx.storage.put('ice', c); return true;
  }
}
