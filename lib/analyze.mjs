// Finds achievements ("badges"), oddball stats ("cuts"), play ratings and player ratings in one game.
import { num } from './normalize.mjs';
import { basketball } from './sports/basketball.mjs';
import { football } from './sports/football.mjs';
import { baseball } from './sports/baseball.mjs';
import { hockey } from './sports/hockey.mjs';
import { soccer } from './sports/soccer.mjs';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const logistic = (x, mid, scale) => 10 / (1 + Math.exp(-(x - mid) / scale));
export const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export const ord = n => { const v = n % 100; return n + (['th', 'st', 'nd', 'rd'][(v - 20) % 10] || ['th', 'st', 'nd', 'rd'][v] || 'th'); };

/** Helpers each sport module gets: add a badge, add a cut, rate a play, rate a player. */
export function kit(L, G) {
  const badges = [], cuts = [], perf = {}, seen = new Set();
  const name = id => G.ath[id]?.name || 'Someone';
  return {
    badges, cuts, perf, name,
    badge(tier, title, desc, o = {}) {
      const key = o.key || `${title}|${o.ath || o.tm || ''}`; if (seen.has(key)) return; seen.add(key);
      badges.push({ key, tier, title, desc, ath: o.ath || null, tm: o.tm || G.ath[o.ath]?.tm || null, v: o.v ?? null, play: o.play?.id || null, when: o.play ? `${o.play.pl} ${o.play.c || ''}`.trim() : null, wall: o.play?.wall || null });
    },
    cut(title, value, sub, o = {}) { if (value == null || value === '') return; cuts.push({ title, value: String(value), sub: sub || '', ath: o.ath || null, tm: o.tm || null, odd: o.odd ?? 1 }); },
    rate(id, x, mid, scale) { perf[id] = Math.round(clamp(logistic(x, mid, scale), 0.1, 10) * 10) / 10; },
    playScore(delta, bonus = 0) { return Math.round(clamp(10 * (1 - Math.exp(-Math.abs(delta) / 0.12)) + bonus, 0, 10) * 10) / 10; },
  };
}
/** Longest run of one outcome in a list. Returns length, whether it is still going, and the last item in it. */
export function streak(list, test) {
  let best = 0, cur = 0, at = null, start = null, s0 = null;
  for (const x of list) { if (test(x)) { if (!cur) s0 = x; cur++; if (cur > best) { best = cur; at = x; start = s0; } } else cur = 0; }
  return { n: best, active: cur > 0 && cur === best, cur, last: at, first: start };
}
export const rowsOf = (G, re) => G.box.flatMap(t => t.groups.filter(g => !re || re.test(g.name)).flatMap(g => g.rows.filter(r => !r.dnp).map(r => ({ id: r.id, tm: t.tm, st: r.st, on: r.on, get: k => { const i = g.keys.indexOf(k); return i < 0 ? 0 : num(r.s[i]); }, pair: k => { const i = g.keys.findIndex(x => x.startsWith(k)); return i < 0 ? [0, 0] : String(r.s[i]).split(/[-/]/).map(num); }, raw: k => r.s[g.keys.indexOf(k)] }))));

const ENGINES = { basketball, football, baseball, hockey, soccer };
export function analyze(L, G) {
  const K = kit(L, G), other = tm => tm === G.ev.home.id ? G.ev.away.id : G.ev.home.id;
  const tn = id => id === G.ev.home.id ? G.ev.home.short : id === G.ev.away.id ? G.ev.away.short : '';
  let r = {};
  try { r = ENGINES[L.sport]?.(L, G, K, { other, tn, final: G.ev.state === 'post' }) || {}; } catch (e) { console.error('analyze', L.key, G.ev.id, e.message); }
  const order = { legendary: 0, epic: 1, cursed: 2, rare: 3, common: 4 };
  K.badges.sort((a, b) => order[a.tier] - order[b.tier]);
  K.cuts.sort((a, b) => b.odd - a.odd);
  return { badges: K.badges, cuts: K.cuts, perf: K.perf, plays: r.plays || [], shots: r.shots || null, charts: r.charts || {}, drives: r.drives || null };
}
