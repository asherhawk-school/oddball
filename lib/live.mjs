// The live engine. Watches scoreboards, digs through every live game, and pushes news to connected screens.
import { LEAGUES, byKey } from './leagues.mjs';
import { SITE, get, tryGet } from './espn.mjs';
import { eventsOf, game, num } from './normalize.mjs';
import { analyze } from './analyze.mjs';
import { priors, careerBadges, specFor } from './careers.mjs';

const clients = new Set(), boards = new Map(), seen = new Set(), ctx = new Map(), state = new Map();
let feed = [], dirty = false, keep = null, paused = false;
/** How hard to work. The website version turns this down, since it runs on the visitor's phone or laptop. */
const pace = { board: 3000, bigBoard: 3000, idle: 90000, game: 14000, gap: 0, history: true, backfill: 16 };
export const tune = o => Object.assign(pace, o);
export const pause = on => { paused = on; };
/** Bring back a saved feed, and say how to save it from now on. */
export function restore(text, save) { try { feed = JSON.parse(text).filter(f => Date.now() - f.ts < 4 * 864e5); feed.forEach(f => seen.add(f.key)); } catch {} keep = save; }
setInterval(() => { if (dirty && keep) { dirty = false; keep(JSON.stringify(feed.slice(0, 600))); } }, 15000).unref?.();

export const getFeed = () => feed;
export const DEEP = new Set(['basketball', 'football', 'baseball', 'hockey', 'soccer']);
/** Attach a screen. `send(event, data)` delivers to it and `watch` lists the games it has open. Returns the way to detach it. */
export function connect(send, watch) { const c = { send, watch: new Set(watch.filter(k => /^\w+:[\w-]+$/.test(k)).slice(0, 6)) }; clients.add(c); post(c, 'hello', { t: Date.now() }); setTimeout(tick, 50); return () => clients.delete(c); }
const post = (c, ev, d) => { try { c.send(ev, d); } catch { clients.delete(c); } };
const push = (ev, d, only) => { for (const c of clients) if (!only || only(c)) post(c, ev, d); };
setInterval(() => push('ping', { t: Date.now() }), 25000).unref?.();

export function addFeed(item, quiet) { if (seen.has(item.key)) return false; seen.add(item.key); feed.push(item); feed.sort((a, b) => b.ts - a.ts); if (feed.length > 600) feed.length = 600; dirty = true; if (!quiet) push('feed', item); return true; }
const gameCard = ev => ({ id: ev.id, lg: ev.lg, a: ev.away.abbr, h: ev.home.abbr, al: ev.away.logo, hl: ev.home.logo, as: ev.away.score, hs: ev.home.score, d: ev.detail, ac: ev.away.color, hc: ev.home.color, st: ev.state });

const league = async L => {
  const sb = await get(`${SITE}${L.path}/scoreboard${L.q ? '?' + L.q : ''}`, 2.5); return { day: sb.day?.date || null, season: sb.leagues?.[0]?.season?.year || null, events: eventsOf(L, sb) };
};
const flat = b => b.events.flatMap(e => e.matches || [e]);
/** Poll one scoreboard and push whatever changed. */
async function pollBoard(L) {
  const st = state.get(L.key) || { next: 0 }; if (Date.now() < st.next || st.busy) return; st.busy = true; state.set(L.key, st);
  try {
    const b = await league(L), prev = boards.get(L.key), evs = flat(b), old = new Map((prev ? flat(prev) : []).map(e => [e.id, JSON.stringify(e)]));
    const changed = evs.filter(e => old.get(e.id) !== JSON.stringify(e)); boards.set(L.key, b); if (prev && changed.length) push('scores', { lg: L.key, events: changed });
    const live = evs.filter(e => e.state === 'in').length, soon = evs.some(e => e.state === 'pre' && Math.abs(new Date(e.date) - Date.now()) < 15 * 60e3);
    st.next = Date.now() + (live ? (L.q ? pace.bigBoard : pace.board) : soon ? 15000 : pace.idle); st.live = live;
    if (prev) for (const e of changed) { const o = prev && flat(prev).find(x => x.id === e.id); if (e.kind === 'team' && o?.state === 'in' && e.state === 'post') addFeed({ key: 'final' + e.id, type: 'final', ts: Date.now(), g: gameCard(e), title: `${(e.away.win ? e.away : e.home).short} win`, desc: `${e.away.abbr} ${e.away.score}, ${e.home.abbr} ${e.home.score}`, tier: null }); }
  } catch (e) { st.next = Date.now() + 20000; } finally { st.busy = false; }
}
/** Read one game, find new badges and big plays. */
export async function dig(L, id, { ttl = 4, history = false, quiet = false } = {}) {
  const raw = await get(`${SITE}${L.path}/summary?event=${id}`, ttl), G = game(L, raw); if (!G) return null; const a = analyze(L, G);
  if (history && L.career) await careerPass(L, G, a);
  const k = `${L.key}:${id}`, card = gameCard(G.ev), now = Date.now(), at = b => b.wall ? Date.parse(b.wall) : G.ev.state === 'post' ? Math.min(now, Date.parse(G.ev.date) + 9e6) : now;
  if (G.ev.state !== 'pre' && now - Date.parse(G.ev.date) < 3 * 864e5) {
    for (const b of a.badges) if (b.tier !== 'common') { const at0 = G.ath[b.ath], x = { key: `${k}:${b.key}`, type: 'badge', ts: at(b), tier: b.tier, title: b.title, desc: b.desc, g: card, p: at0 ? { id: at0.id, name: at0.name, img: at0.img } : null, tm: b.tm, v: b.v }; const ex = b.v != null && feed.find(f => f.key === x.key); if (ex) { if (ex.v !== b.v && num(b.v) > num(ex.v)) { Object.assign(ex, x); dirty = true; if (!quiet) push('feed', x); } } else addFeed(x, quiet || now - x.ts > 6e5); }
    for (const p of a.plays) if (p.r >= (L.sport === 'soccer' ? 7.2 : L.sport === 'hockey' ? 7.5 : 8.6)) { const at0 = G.ath[p.a?.[0]]; addFeed({ key: `${k}:p${p.id}`, type: 'play', ts: p.wall ? Date.parse(p.wall) : at(p), r: p.r, title: p.t, desc: `${p.pl} ${p.c}`.trim(), g: { ...card, as: String(p.as ?? card.as), hs: String(p.hs ?? card.hs) }, p: at0 ? { id: at0.id, name: at0.name, img: at0.img } : null, tm: p.tm, d: p.d }, quiet || !p.wall || now - Date.parse(p.wall) > 6e5); }
  }
  return { G, a };
}
/** Career milestones for everyone who is playing. History is loaded once per game, then checked instantly on each update. */
async function careerPass(L, G, a) {
  const k = `${L.key}:${G.ev.id}`; let c = ctx.get(k); if (!c) { c = { p: {}, t: Date.now() }; ctx.set(k, c); if (ctx.size > 60) ctx.delete(ctx.keys().next().value); }
  const lines = {}; for (const t of G.box) for (const g of t.groups) for (const r of g.rows) if (!r.dnp) (lines[r.id] ||= []).push({ g, r });
  const read = id => (key, cat) => { for (const { g, r } of lines[id]) { if (cat && !g.name.startsWith(cat)) continue; const i = g.keys.indexOf(key); if (i >= 0) return r.s[i]; } return undefined; };
  const ids = Object.keys(lines).sort((x, y) => (a.perf[y] || 0) - (a.perf[x] || 0)).slice(0, L.sport === 'football' ? 36 : 26), need = ids.filter(i => !(i in c.p));
  await Promise.all(need.map(async i => { c.p[i] = null; const p = await priors(L, i, G.ev.season, G.ev.date, 'slow').catch(() => null); c.p[i] = p; }));
  for (const i of ids) if (c.p[i]) for (const b of careerBadges(L, c.p[i], i, G.ath[i].name, read(i), { reg: G.ev.stype === 2 || !G.ev.stype })) { b.tm = G.ath[i].tm; if (!a.badges.some(x => x.key === b.key)) a.badges.push({ play: null, when: null, wall: null, ...b }); }
  const order = { legendary: 0, epic: 1, cursed: 2, rare: 3, common: 4 }; a.badges.sort((x, y) => (order[x.tier] - order[y.tier]) || ((y.career || 0) - (x.career || 0)));
}
const lastDig = new Map(); let digging = 0, lastSide = 0;
async function digLive() {
  const watched = new Set([...clients].flatMap(c => [...c.watch])), jobs = [];
  for (const [lk, b] of boards) { const L = byKey[lk]; if (!DEEP.has(L.sport)) continue; for (const e of b.events) { const k = `${lk}:${e.id}`, w = watched.has(k), last = lastDig.get(k) || 0; if (e.state === 'in' && Date.now() - last > (w ? 3500 : pace.game)) jobs.push({ L, id: e.id, k, w, last }); else if (e.state === 'post' && last && !lastDig.get(k + ':final')) { lastDig.set(k + ':final', 1); jobs.push({ L, id: e.id, k, w: true, last }); } } }
  jobs.sort((a, b) => (b.w - a.w) || (byKey[b.L.key].major || 0) - (byKey[a.L.key].major || 0) || a.last - b.last);
  for (const j of jobs.slice(0, 8)) { if (digging > 9) break; if (!j.w && pace.gap) { if (Date.now() - lastSide < pace.gap) break; lastSide = Date.now(); } digging++; lastDig.set(j.k, Date.now()); dig(j.L, j.id, { ttl: 3, history: j.L.career && !j.L.college && (pace.history || j.w) }).then(r => { if (r && j.w) push('game', { key: j.k }, c => c.watch.has(j.k)); }).catch(() => {}).finally(() => digging--); }
}
let backfilled = 0;
/** Fill the feed from games that already ended, so it is never empty. */
async function backfill() {
  if (Date.now() - backfilled < 36e5) return; backfilled = Date.now(); const jobs = [];
  for (const L of LEAGUES.filter(l => DEEP.has(l.sport) && l.major)) { const b = boards.get(L.key) || await league(L).catch(() => null); for (const e of (b?.events || []).filter(e => e.state === 'post' && Date.now() - Date.parse(e.date) < 3 * 864e5).slice(0, L.college ? Math.min(14, pace.backfill) : pace.backfill)) jobs.push([L, e.id]); }
  let i = 0; await Promise.all(Array.from({ length: 4 }, async () => { while (i < jobs.length) { const [L, id] = jobs[i++]; await dig(L, id, { ttl: 3600, quiet: true }).catch(() => {}); } })); push('refresh', {});
}
let lastTick = 0;
export function tick() { if (paused || !clients.size || Date.now() - lastTick < 900) return; lastTick = Date.now(); for (const L of LEAGUES) pollBoard(L); digLive(); if (boards.size > 4) backfill(); }
setInterval(tick, 1000).unref?.();
export const liveCounts = () => Object.fromEntries([...boards].map(([k, b]) => [k, flat(b).filter(e => e.state === 'in').length]));
export const board = k => boards.get(k);
