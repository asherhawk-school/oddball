export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const url = s => /^https:\/\/([\w-]+\.)*(espncdn\.com|espn\.com|akamaized\.net)\//.test(s || '') ? esc(s) : '';
/** Ask ESPN's image service for a small version, so lists load fast. */
export const img = (s, w = 80) => { const u = url(s); if (!u) return ''; const m = (s || '').match(/^https:\/\/a\d?\.espncdn\.com(\/(?:i|media|guid)\/[^?]+)$/); return m ? `https://a.espncdn.com/combiner/i?img=${encodeURIComponent(m[1])}&amp;w=${w * 2}&amp;h=${w * 2}&amp;scale=crop&amp;cquality=80` : u; };
export const num = v => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : 0; };
export async function api(p) { const r = await fetch('/api/' + p); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Request failed'); return j; }
export const hex = (c, d = '3a3f58') => '#' + (/^[0-9a-f]{6}$/i.test(c || '') ? c : d);
const lum = h => { const n = parseInt(h.slice(1), 16), f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255); };
/** A team color dark enough for white text. */
export const deep = (c, alt) => { let h = hex(c); if (lum(h) > .3 && alt && lum(hex(alt)) < .3) h = hex(alt); let n = parseInt(h.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255; while (lum('#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)) > .17) { r = r * .9 | 0; g = g * .9 | 0; b = b * .9 | 0; } if (r + g + b < 60) { r += 34; g += 36; b += 48; } return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1); };
const dfmt = o => { const f = new Intl.DateTimeFormat([], o); return d => { const x = new Date(d); return isNaN(x) ? '' : f.format(x); }; };
export const time = dfmt({ hour: 'numeric', minute: '2-digit' }), dayS = dfmt({ month: 'short', day: 'numeric' }), dayL = dfmt({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }), dayY = dfmt({ month: 'short', day: 'numeric', year: 'numeric' }), wk = dfmt({ weekday: 'short' });
export const ymd = d => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`, fromYmd = s => new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)), addDay = (s, n) => { const d = fromYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
export const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? `${s / 60 | 0} min ago` : s < 86400 ? `${s / 3600 | 0} hr ago` : dayS(t); };
export const ord = n => { const v = n % 100; return n + (v > 10 && v < 14 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'); };
export const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
/** Format one stat the way its sport writes it. */
export function stat(c, v) {
  if (v == null) return '–'; if (c.money || /amount|officialAmount/i.test(c.id || c.k)) return '$' + Math.round(v).toLocaleString(); const id = c.id || c.k.split('.').pop();
  if (/timeOnIcePerGame|^production$/.test(id) && v > 60) return mmss(v); if (/^(avg|onBasePct|slugAvg|OPS|opponentAvg|fieldingPct|savePct)$/.test(id) && v <= 5) return v.toFixed(3).replace(/^0/, '');
  if (c.dp != null) return v.toLocaleString(undefined, { minimumFractionDigits: c.dp, maximumFractionDigits: c.dp }); if (Number.isInteger(v)) return v.toLocaleString(); return v.toLocaleString(undefined, { maximumFractionDigits: /ERA|WHIP|GoalsAgainst/.test(id) ? 2 : 1, minimumFractionDigits: 1 });
}
export const q = o => Object.entries(o).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
/** The US Eastern calendar day of an instant, which is how the feeds file their games. */
export const etDay = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(d)).replace(/-/g, '');
/** Dates for all-day events. Feeds stamp them midnight US Eastern, which is still the day before further west. */
const allDay = d => { const h = new Date(d).toISOString().slice(11, 16); return h === '04:00' || h === '05:00' || h === '03:59' || h === '04:59'; };
const inEast = (d, o) => new Intl.DateTimeFormat(undefined, { timeZone: 'America/New_York', ...o }).format(new Date(d));
export const evDay = (d, year) => !d ? '' : allDay(d) ? inEast(d, { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}) }) : year ? dayY(d) : dayS(d);
