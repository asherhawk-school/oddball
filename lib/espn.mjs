// Data client: short-lived cache, one request per URL at a time, a cap on parallel calls, stale fallback on errors.
export const SITE = 'https://site.api.espn.com/apis/site/v2/sports/';
export const SITE3 = 'https://site.api.espn.com/apis/site/v3/sports/';
export const V2 = 'https://site.api.espn.com/apis/v2/sports/';
export const WEB = 'https://site.web.api.espn.com/apis/common/v3/sports/';
export const SEARCH = 'https://site.web.api.espn.com/apis/common/v3/search';
export const CORE = 'https://sports.core.api.espn.com/v2/sports/';

const cache = new Map(), inflight = new Map();
const MAX_ENTRIES = 500;
const lanes = { fast: { max: 12, active: 0, q: [] }, slow: { max: 5, active: 0, q: [] }, bulk: { max: 8, active: 0, q: [] } };

function run(lane, job) {
  const l = lanes[lane];
  return new Promise((res, rej) => {
    const go = () => { l.active++; job().then(res, rej).finally(() => { l.active--; l.q.shift()?.(); }); };
    l.active < l.max ? go() : l.q.push(go);
  });
}

export class FeedError extends Error { constructor(status, url) { super(status ? `Feed answered ${status}` : 'Feed unreachable'); this.status = status; this.url = url; } }

// Browsers send their own User-Agent, and setting one would make every request ask permission first.
const HEADERS = { Accept: 'application/json', ...(globalThis.process?.versions?.node ? { 'User-Agent': 'Mozilla/5.0' } : {}) };
async function load(url) {
  const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(20000) }).catch(() => { throw new FeedError(0, url); }); // offline, timed out or blocked
  if (!r.ok) throw new FeedError(r.status, url);
  return r.json();
}

/** Get JSON. `ttl` in seconds. `pick` trims the payload before it is cached, which keeps memory small. */
export async function get(url, ttl = 30, { lane = 'fast', pick, key = url } = {}) {
  const hit = cache.get(key), now = Date.now();
  if (hit && now - hit.t < ttl * 1000) { cache.delete(key); cache.set(key, hit); return hit.v; }
  if (inflight.has(key)) return inflight.get(key);
  const p = run(lane, () => load(url)).then(j => {
    const v = pick ? pick(j) : j;
    cache.delete(key); cache.set(key, { t: Date.now(), v });
    while (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
    return v;
  }).catch(e => { if (hit) return hit.v; throw e; }).finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}
export const tryGet = (url, ttl, o) => get(url, ttl, o).catch(() => null);

/** Cache an expensive computed value the same way. */
const memo = new Map(), memoFlight = new Map();
export function memoize(key, ttl, fn) {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.t < ttl * 1000) return Promise.resolve(hit.v);
  if (memoFlight.has(key)) return memoFlight.get(key);
  const p = fn().then(v => { memo.set(key, { t: Date.now(), v }); if (memo.size > 200) memo.delete(memo.keys().next().value); return v; })
    .catch(e => { if (hit) return hit.v; throw e; }).finally(() => memoFlight.delete(key));
  memoFlight.set(key, p);
  return p;
}
