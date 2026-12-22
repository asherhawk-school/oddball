// Career milestones, season highs and game-to-game streaks. Works for live games and for any past game.
import { WEB, tryGet, memoize } from './espn.mjs';
import { num } from './normalize.mjs';
import { ord } from './analyze.mjs';

// stat: how to read it from career totals (c), a game-log row (l) and tonight's box score (b). `step` is the milestone spacing.
const first = s => num(String(s ?? '').split(/[-/]/)[0]), second = s => num(String(s ?? '').split(/[-/]/)[1]);
const S = (key, name, step, tiers, src, o = {}) => ({ key, name, step, tiers, ...src, ...o });
const same = (k, box = k, cat) => ({ c: r => num(r(k, cat)), l: r => num(r(k)), b: r => num(r(box)) });
const FG = 'fieldGoalsMade-fieldGoalsAttempted', T3 = 'threePointFieldGoalsMade-threePointFieldGoalsAttempted', FT = 'freeThrowsMade-freeThrowsAttempted';
const HOOPS = (k) => [
  S('pts', 'points', k ? 500 : 1000, k ? [1000, 1500, 2000] : [5000, 10000, 20000], same('points')),
  S('reb', 'rebounds', k ? 250 : 1000, k ? [500, 1000, 1250] : [4000, 8000, 10000], { c: r => num(r('totalRebounds')), l: r => num(r('totalRebounds')), b: r => num(r('rebounds') ?? r('totalRebounds')) }),
  S('ast', 'assists', k ? 250 : 1000, k ? [500, 750, 1000] : [3000, 6000, 10000], same('assists')),
  S('stl', 'steals', k ? 100 : 250, k ? [200, 300, 400] : [1000, 1500, 2000], same('steals')),
  S('blk', 'blocks', k ? 100 : 250, k ? [200, 300, 400] : [1000, 1500, 2000], same('blocks')),
  S('3pm', 'made threes', k ? 100 : 250, k ? [200, 300, 400] : [1000, 2000, 3000], { c: r => first(r(T3)), l: r => first(r(T3)), b: r => first(r(T3)) }),
  S('miss', 'missed shots', k ? 500 : 1000, [3000, 6000, 10000], { c: r => second(r(FG)) - first(r(FG)), l: r => second(r(FG)) - first(r(FG)), b: r => second(r(FG)) - first(r(FG)) }, { cursed: 1 }),
  S('ftx', 'missed free throws', k ? 100 : 500, [1000, 2000, 3000], { c: r => second(r(FT)) - first(r(FT)), l: r => second(r(FT)) - first(r(FT)), b: r => second(r(FT)) - first(r(FT)) }, { cursed: 1 }),
  S('to', 'turnovers', k ? 100 : 500, [2000, 3000, 4000], same('turnovers'), { cursed: 1 }),
  S('pf', 'personal fouls', k ? 100 : 500, [2000, 3000, 4000], same('fouls'), { cursed: 1 }),
];
export const SPEC = {
  basketball: HOOPS(false), college: HOOPS(true),
  football: [
    S('py', 'passing yards', 5000, [20000, 40000, 60000], same('passingYards')), S('ptd', 'touchdown passes', 25, [100, 250, 400], same('passingTouchdowns', undefined, 'passing')), S('cmp', 'completions', 500, [2000, 4000, 6000], { c: r => num(r('completions')), l: r => num(r('completions')), b: r => first(r('completions/passingAttempts')) }),
    S('int', 'interceptions thrown', 25, [100, 150, 200], { c: r => num(r('interceptions', 'passing')), l: r => num(r('interceptions')), b: r => num(r('interceptions', 'passing')) }, { cursed: 1, only: 'passingYards' }),
    S('ry', 'rushing yards', 1000, [5000, 8000, 12000], same('rushingYards')), S('rtd', 'rushing touchdowns', 10, [50, 75, 100], same('rushingTouchdowns', undefined, 'rushing')),
    S('wy', 'receiving yards', 1000, [5000, 8000, 12000], same('receivingYards')), S('rec', 'receptions', 100, [500, 800, 1000], same('receptions')), S('wtd', 'receiving touchdowns', 10, [50, 75, 100], same('receivingTouchdowns', undefined, 'receiving')),
    S('sck', 'sacks', 10, [50, 100, 150], { c: r => num(r('sacks', 'defensive')), l: r => num(r('sacks')), b: r => num(r('sacks', 'defensive')) }, { only: 'totalTackles' }), S('tkl', 'tackles', 100, [500, 800, 1000], same('totalTackles')),
  ],
  baseball: [
    S('hr', 'home runs', 50, [200, 300, 500], same('homeRuns', undefined, 'batting'), { only: 'atBats' }), S('rbi', 'RBI', 100, [500, 1000, 1500], same('RBIs')), S('h', 'hits', 250, [1000, 2000, 3000], same('hits', undefined, 'batting'), { only: 'atBats' }), S('r', 'runs', 100, [500, 1000, 1500], same('runs', undefined, 'batting'), { only: 'atBats' }),
    S('bb', 'walks drawn', 100, [500, 1000, 1500], same('walks', undefined, 'batting'), { only: 'atBats' }), S('k', 'times struck out', 250, [1000, 1500, 2000], same('strikeouts', undefined, 'batting'), { only: 'atBats', cursed: 1 }), S('sb', 'stolen bases', 50, [200, 300, 400], { c: r => num(r('stolenBases')), l: r => num(r('stolenBases')), b: () => 0 }, { only: 'atBats' }),
    S('pk', 'strikeouts on the mound', 250, [1000, 2000, 3000], same('strikeouts', undefined, 'pitching'), { only: 'innings' }), S('w', 'wins', 25, [100, 150, 200], { c: r => num(r('wins')), l: r => num(r('wins')), b: () => 0 }, { only: 'innings' }), S('sv', 'saves', 50, [200, 300, 400], { c: r => num(r('saves')), l: r => num(r('saves')), b: () => 0 }, { only: 'innings' }),
  ],
  hockey: [
    S('g', 'goals', 50, [200, 400, 600], same('goals')), S('a', 'assists', 100, [300, 600, 900], same('assists')), S('p', 'points', 100, [500, 1000, 1500], { c: r => num(r('points')), l: r => num(r('points')), b: r => num(r('goals')) + num(r('assists')) }), S('pim', 'penalty minutes', 100, [500, 800, 1000], same('penaltyMinutes'), { cursed: 1 }), S('ppg', 'power-play goals', 25, [100, 150, 200], { c: r => num(r('powerPlayGoals')), l: r => num(r('powerPlayGoals')), b: () => 0 }), S('gwg', 'game-winning goals', 10, [50, 75, 100], { c: r => num(r('gameWinningGoals')), l: r => num(r('gameWinningGoals')), b: () => 0 }),
  ],
};
export const specFor = L => SPEC[L.college && L.sport === 'basketball' ? 'college' : L.sport] || [];
const tierOf = (s, v) => s.cursed ? 'cursed' : v >= s.tiers[2] ? 'legendary' : v >= s.tiers[1] ? 'epic' : v >= s.tiers[0] ? 'rare' : 'common';
export const fmt = n => Math.round(n).toLocaleString('en-US');

// ---- raw player data ----
const trimStats = j => ({ cats: (j.categories || []).map(c => ({ name: c.name, title: c.displayName, labels: c.labels, names: c.names, descs: c.displayNames, totals: c.totals || [], rows: (c.statistics || []).map(s => ({ y: s.season?.year, label: s.season?.displayName, tm: s.teamId ? String(s.teamId) : null, slug: s.teamSlug || '', v: s.stats || [] })) })), teams: Object.fromEntries(Object.values(j.teams || {}).map(t => [t.id, { a: t.abbreviation, l: t.logos?.[0]?.href || t.logo || null, n: t.displayName }])) });
const trimLog = j => {
  const ev = j.events || {}, out = [];
  for (const s of j.seasonTypes || []) { const reg = /regular/i.test(s.displayName || ''), po = /post|play-?off/i.test(s.displayName || ''); for (const c of s.categories || []) if (c.type !== 'total') for (const e of c.events || []) { const x = ev[e.eventId]; if (!x || !e.stats) continue; out.push({ id: String(e.eventId), date: x.gameDate, reg, po, opp: x.opponent?.abbreviation || '', oppId: x.opponent?.id || null, logo: x.opponent?.logo || null, at: x.atVs || '', res: x.gameResult || '', score: x.score || '', note: x.eventNote || '', v: e.stats }); } }
  out.sort((a, b) => new Date(b.date) - new Date(a.date));
  return { names: j.names || [], labels: j.labels || [], descs: j.displayNames || [], games: out, seasons: (j.filters?.find(f => f.name === 'season')?.options || []).map(o => ({ v: o.value, n: o.displayValue })), season: j.filters?.find(f => f.name === 'season')?.value || null };
};
export async function careerStats(L, id, lane = 'fast') {
  if (L.sport === 'baseball') { const [a, b] = await Promise.all(['batting', 'pitching'].map(c => tryGet(`${WEB}${L.path}/athletes/${id}/stats?category=${c}`, 3600, { pick: trimStats, lane }))); if (!a && !b) return null; const has = x => x?.cats?.some(c => /^career|^regular/i.test(c.name) && c.totals.length); return { cats: [...(has(a) ? a.cats : []), ...(has(b) && b.cats.some(c => /pitch/i.test(c.name)) ? b.cats : [])], teams: { ...a?.teams, ...b?.teams } }; }
  return tryGet(`${WEB}${L.path}/athletes/${id}/stats`, 3600, { pick: trimStats, lane });
}
export const gameLog = (L, id, season, lane = 'fast') => tryGet(`${WEB}${L.path}/athletes/${id}/gamelog${season ? `?season=${season}` : ''}`, 300, { pick: trimLog, lane });

/** Career value of one stat, optionally only seasons before `y`. Traded players can have an extra combined row, so keep the larger reading. */
function careerValue(cs, s, y) {
  for (const c of cs?.cats || []) {
    if (/postseason/i.test(c.name) || (s.only && !c.names?.includes(s.only) && !(s.only === 'passingYards' && c.name === 'passing') && !(s.only === 'totalTackles' && c.name === 'defensive') && !(s.only === 'innings' && /pitch/i.test(c.name)) && !(s.only === 'atBats' && /batting/i.test(c.name)))) continue;
    if (/avg|average/i.test(c.name)) continue;
    const at = v => (k, cat) => (cat && L_CAT.has(c.name) && c.name !== cat) || !c.names.includes(k) ? undefined : v[c.names.indexOf(k)];
    const has = [...c.names].some(() => true) && Number.isFinite(s.c(at(c.totals))) && probe(s, c); if (!has) continue;
    if (y == null) return s.c(at(c.totals));
    const by = {}; for (const r of c.rows) if (r.y != null && r.y < y) (by[r.y] ||= []).push(s.c(at(r.v)));
    return Object.values(by).reduce((t, l) => { const sum = l.reduce((a, b) => a + b, 0), max = Math.max(...l); return t + (l.length > 2 && Math.abs(sum - 2 * max) < .5 ? max : sum); }, 0);
  }
  return null;
}
const L_CAT = new Set(['passing', 'rushing', 'receiving', 'defensive', 'scoring']);
function probe(s, c) { let ok = false; s.c((k, cat) => { if (c.names.includes(k) && (!cat || !L_CAT.has(c.name) || cat === c.name)) ok = true; return '0'; }); return ok; }
const reader = (names, v) => k => { const i = names.indexOf(k); return i < 0 ? undefined : v[i]; };
const logHas = (s, names) => { let ok = false; s.l(k => { if (names.includes(k)) ok = true; return '0'; }); return ok && (!s.only || names.includes(s.only)); };

/** Where a player stood going into a game: career totals, season highs and running streaks. */
export async function priors(L, id, season, date, lane) {
  const [cs, log] = await Promise.all([careerStats(L, id, lane), gameLog(L, id, season, lane)]); if (!log && !cs) return null;
  const spec = specFor(L), t = new Date(date).getTime(), before = (log?.games || []).filter(g => new Date(g.date).getTime() < t - 3600e3), reg = before.filter(g => g.reg || L.college);
  const car = {}; for (const s of spec) { const prior = careerValue(cs, s, season); if (prior == null) continue; const cur = log && logHas(s, log.names) ? reg.reduce((a, g) => a + s.l(reader(log.names, g.v)), 0) : 0; car[s.key] = prior + cur; }
  return { car, names: log?.names || [], before, gp: before.length };
}
const HIGH = {
  basketball: [['points', 'points', 25, 'points'], ['totalRebounds', 'rebounds', 12, 'rebounds'], ['assists', 'assists', 8, 'assists'], ['steals', 'steals', 4, 'steals'], ['blocks', 'blocks', 4, 'blocks'], ['turnovers', 'turnovers', 6, 'turnovers', 1]],
  football: [['passingYards', 'passingYards', 280, 'passing yards'], ['rushingYards', 'rushingYards', 80, 'rushing yards'], ['receivingYards', 'receivingYards', 80, 'receiving yards'], ['receptions', 'receptions', 7, 'catches'], ['totalTackles', 'totalTackles', 9, 'tackles']],
  hockey: [['points', null, 3, 'points'], ['shotsTotal', 'shotsTotal', 6, 'shots']], baseball: [['RBIs', 'RBIs', 4, 'RBI'], ['hits', 'hits', 4, 'hits']],
};
const RUNS = {
  basketball: [['points', 30, 3, '30-point games'], ['points', 20, 6, '20-point games'], ['points', 10, 15, 'games in double figures'], ['totalRebounds', 10, 5, '10-rebound games'], ['assists', 10, 3, '10-assist games'], [T3, 1, 15, 'games with a three'], ['blocks', 1, 15, 'games with a block'], ['steals', 1, 12, 'games with a steal']],
  football: [['passingYards', 300, 2, '300-yard passing games'], ['rushingYards', 100, 2, '100-yard rushing games'], ['receivingYards', 100, 2, '100-yard receiving games'], ['passingTouchdowns', 1, 8, 'games with a touchdown pass'], ['receivingTouchdowns', 1, 3, 'games with a touchdown catch'], ['rushingTouchdowns', 1, 3, 'games with a rushing touchdown']],
  hockey: [['points', 1, 6, 'games with a point'], ['goals', 1, 4, 'games with a goal'], ['assists', 1, 5, 'games with an assist']], baseball: [['hits', 1, 9, 'games with a hit'], ['homeRuns', 1, 3, 'games with a homer'], ['RBIs', 1, 5, 'games with an RBI']],
};
const val = (names, v, k) => first(v[names.indexOf(k)]);
/** Badges that need history: "1,000th career RBI", season highs, "8th straight 20-point game". `box` reads tonight's line. */
export function careerBadges(L, p, id, name, box, { reg = true } = {}) {
  const out = [], push = (tier, title, desc, key, v) => out.push({ key: key + id, tier, title, desc, ath: id, tm: null, v, career: 1 });
  for (const s of specFor(L)) { if (!reg || p.car[s.key] == null) continue; const add = s.b(box); if (!(add > 0)) continue; const a = p.car[s.key], b = a + add, hit = Math.floor(b / s.step) * s.step; if (hit > a && hit > 0) push(tierOf(s, hit), `${ord1(hit)} career ${single(s.name)}`, `${name} now has ${fmt(b)} career ${s.name}.`, 'car-' + s.key, hit); }
  if (p.gp >= 6) for (const [lk, bk, min, label, bad] of HIGH[L.sport] || []) { if (!p.names.includes(lk)) continue; const v = bk ? num(box(bk)) : num(box('goals')) + num(box('assists')), hi = Math.max(...p.before.map(g => val(p.names, g.v, lk))); if (v >= min && v > hi) push(bad ? 'cursed' : 'rare', `Season-high ${v} ${label}`, `${name}'s previous best this season was ${hi}.`, 'high-' + lk, v); }
  const done = new Set();
  for (const [k, min, need, label] of RUNS[L.sport] || []) { if (!p.names.includes(k) || done.has(k)) continue; const bv = k === 'totalRebounds' ? num(box('rebounds') ?? box('totalRebounds')) : k === 'points' && L.sport === 'hockey' ? num(box('goals')) + num(box('assists')) : first(box(k)); if (bv < min) continue; let n = 1; for (const g of p.before) { if (val(p.names, g.v, k) >= min) n++; else break; } if (n >= need) { done.add(k); push(n >= need * 3 ? 'legendary' : n >= need * 2 ? 'epic' : 'rare', `${n} straight ${label}`, `${name} keeps it rolling.`, 'run-' + k + min, n); } }
  return out;
}
const ord1 = n => fmt(n) + ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
const single = s => s === 'RBI' ? s : s.replace(/^times struck out$/, 'strikeout at the plate').replace(/^strikeouts on the mound$/, 'strikeout').replace(/^walks drawn$/, 'walk').replace(/^interceptions thrown$/, 'interception').replace(/^touchdown passes$/, 'touchdown pass').replace(/^passing yards|rushing yards|receiving yards$/, m => m.slice(0, -1)).replace(/^penalty minutes$/, 'penalty minute').replace(/s$/, '');

/** Next milestone for each stat, with a guess at how many games away it is. */
export async function milestones(L, id, { season, lane } = {}) {
  const [cs, log] = await Promise.all([careerStats(L, id, lane), gameLog(L, id, season, lane)]); if (!cs) return [];
  const games = (log?.games || []).filter(g => g.reg || L.college).slice(0, 25), out = [];
  for (const s of specFor(L)) { const v = careerValue(cs, s); if (v == null || v <= 0) continue; const next = (Math.floor(v / s.step) + 1) * s.step, per = games.length && log && logHas(s, log.names) ? games.reduce((a, g) => a + s.l(reader(log.names, g.v)), 0) / games.length : 0; out.push({ key: s.key, name: s.name, now: v, next, left: next - v, per: Math.round(per * 100) / 100, eta: per > 0 ? Math.ceil((next - v) / per) : null, tier: tierOf(s, next), step: s.step }); }
  return out;
}
/** Streaks running right now, from the game log. */
export function activeRuns(L, log) { if (!log) return []; const g = log.games.filter(x => x.reg || x.po || L.college), out = []; for (const [k, min, , label] of RUNS[L.sport] || []) { if (!log.names.includes(k)) continue; let n = 0; for (const x of g) { if (val(log.names, x.v, k) >= min) n++; else break; } let best = 0, c = 0; for (const x of g.slice().reverse()) { c = val(log.names, x.v, k) >= min ? c + 1 : 0; best = Math.max(best, c); } if (best >= 2) out.push({ label, now: n, best }); } return out.sort((a, b) => b.now - a.now); }
