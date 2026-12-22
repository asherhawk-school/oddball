// Where data comes from. On your own computer that is the Oddball server. On the website there is no server,
// so the same engine runs in a background worker in this browser and reads the public feeds directly.
export const STATIC = document.documentElement.hasAttribute('data-static');
let worker, n = 0; const waiting = new Map(), streams = new Map(), KEEP = 'oddball-feed';
if (STATIC) {
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data: m }) => {
    if (m.type === 'answer') { waiting.get(m.id)?.(m); waiting.delete(m.id); }
    if (m.type === 'event') streams.get(m.id)?.dispatchEvent(new MessageEvent(m.ev, { data: m.data }));
    if (m.type === 'save') try { localStorage.setItem(KEEP, m.text); } catch {}
  };
  worker.onerror = e => { e.preventDefault(); console.error('Oddball engine stopped', e.message); for (const f of waiting.values()) f({ status: 500, body: { error: 'This browser could not start the stats engine. Try a newer browser.' } }); waiting.clear(); };
  let saved = '[]'; try { saved = localStorage.getItem(KEEP) || '[]'; } catch {}
  worker.postMessage({ type: 'start', saved });
  // A hidden tab stops polling, unless you asked for alerts.
  const rest = () => worker.postMessage({ type: 'pause', on: document.hidden && !('Notification' in window && Notification.permission === 'granted') });
  document.addEventListener('visibilitychange', rest); rest();
}
/** Ask for data, for example `scores?league=nba`. */
export async function api(p) {
  if (!STATIC) { const r = await fetch('api/' + p), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Request failed'); return j; }
  const id = ++n, m = await new Promise(done => { waiting.set(id, done); worker.postMessage({ type: 'ask', id, p }); });
  if (m.status !== 200) throw new Error(m.body.error); return m.body;
}
/** Same surface as EventSource, fed by the worker. */
class LocalStream extends EventTarget {
  constructor(watch) { super(); this.readyState = 1; this.id = ++n; streams.set(this.id, this); worker.postMessage({ type: 'open', id: this.id, watch }); this.off = () => this.onerror?.(); addEventListener('offline', this.off); }
  close() { this.readyState = 2; streams.delete(this.id); removeEventListener('offline', this.off); worker.postMessage({ type: 'close', id: this.id }); }
}
export const openStream = watch => STATIC ? new LocalStream(watch) : new EventSource('api/stream' + (watch ? '?watch=' + watch : ''));
