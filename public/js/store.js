// Everything personal lives in this browser: favorites, karma, picks, cards.
import { ymd } from './util.js';
const KEY = 'oddball', def = { theme: null, favT: [], favP: [], karma: 500, picks: [], cards: {}, paid: [], streak: 0, best: 0, lastDay: null, lastPack: null, won: 0, lost: 0, run: 0, bestRun: 0, alerts: false, lastLg: 'nba' };
export const S = (() => { try { return { ...def, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...def }; } })();
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
export const isFav = (t, lg, id) => S[t].some(f => f.lg === lg && f.id === String(id));
export function toggleFav(t, f) { const i = S[t].findIndex(x => x.lg === f.lg && x.id === f.id); i < 0 ? S[t].push(f) : S[t].splice(i, 1); save(); return i < 0; }
/** Count consecutive days and pay a small bonus. Returns the bonus if today is new. */
export function checkIn() { const t = ymd(new Date()); if (S.lastDay === t) return 0; const y = new Date(); y.setDate(y.getDate() - 1); S.streak = S.lastDay === ymd(y) ? S.streak + 1 : 1; S.best = Math.max(S.best, S.streak); S.lastDay = t; const b = 50 + Math.min(S.streak, 20) * 10; S.karma += b; save(); return b; }
export const LG = { list: [], by: {}, live: {}, today: null };
export const live = new Map(); // newest version of every game we have heard about
export const put = e => { live.set(`${e.lg}:${e.id}`, e); return e; };
export const fresh = e => live.get(`${e.lg}:${e.id}`) || e;
export const PAY = { legendary: 120, epic: 60, rare: 25, common: 10, cursed: -15 };
/** Cards earn karma each time their player earns a badge after you got the card. */
export function payCards(items) { let sum = 0; for (const f of items) { if (f.type !== 'badge' || !f.p) continue; const c = S.cards[`${f.g.lg}:${f.p.id}`]; if (!c || f.ts < c.t || S.paid.includes(f.key)) continue; const v = (PAY[f.tier] || 0) * c.lv; S.paid.push(f.key); c.earned = (c.earned || 0) + v; S.karma = Math.max(0, S.karma + v); sum += v; } if (sum) { S.paid = S.paid.slice(-800); save(); } return sum; }
export const mult = o => o == null ? 1.9 : o > 0 ? 1 + o / 100 : 1 + 100 / -o;
