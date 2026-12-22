// Turns the feed's many shapes into the few the app uses.
import { byKey } from './leagues.mjs';
export const num = v => { if (typeof v === 'number') return v; const n = parseFloat(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : 0; };
export const headshot = (L, id) => L.kind === 'team' ? null : `https://a.espncdn.com/i/headshots/${L.shots}/players/full/${id}.png`;
const rec = c => (c.records?.find(r => /total|overall|ytd/i.test(r.type || r.name || '')) || c.records?.[0])?.summary || (Array.isArray(c.record) ? c.record.find(r => r.type === 'total')?.displayValue || c.record[0]?.displayValue : null) || null;
const scoreOf = s => s == null ? null : typeof s === 'object' ? (s.displayValue ?? String(s.value ?? '')) : String(s);

function side(c) {
  const t = c.team || {}, rk = c.curatedRank?.current ?? c.rank;
  return {
    id: String(t.id ?? c.id), abbr: t.abbreviation || t.shortDisplayName || t.name || '?', name: t.displayName || t.name || 'TBD', short: t.shortDisplayName || t.name || t.displayName || 'TBD',
    logo: t.logo || t.logos?.[0]?.href || null, color: t.color || null, alt: t.alternateColor || null,
    score: scoreOf(c.score), rec: rec(c), rank: rk && rk <= 25 ? rk : null, win: !!c.winner,
    lines: (c.linescores || []).map(l => l.displayValue ?? String(l.value ?? '')), agg: c.aggregateScore ?? null, so: c.shootoutScore ?? null,
  };
}
export function oddsOf(o) {
  if (!o) return null;
  const ml = s => o.moneyline?.[s]?.close?.odds ?? o.moneyline?.[s]?.open?.odds ?? (o[s + 'TeamOdds']?.moneyLine != null ? String(o[s + 'TeamOdds'].moneyLine) : null);
  const clean = v => v == null || /off/i.test(v) ? null : /even/i.test(v) ? 100 : parseInt(v, 10) || null;
  const r = { line: o.details || null, ou: o.overUnder ?? null, spread: o.spread ?? null, home: clean(ml('home')), away: clean(ml('away')), draw: clean(o.drawOdds?.moneyLine) };
  return r.line || r.ou || r.home ? r : null;
}
const status = (st = {}) => ({ state: st.type?.state || 'pre', status: st.type?.name || '', detail: st.type?.shortDetail || st.type?.detail || '', long: st.type?.detail || '', period: st.period || 0, clock: st.displayClock || '' });

export function teamEvent(L, e) {
  const c = e.competitions?.[0]; if (!c) return null;
  const cs = c.competitors || [];
  const home = cs.find(x => x.homeAway === 'home') || cs[0], away = cs.find(x => x.homeAway === 'away') || cs[1];
  if (!home || !away) return null;
  const si = c.situation;
  return {
    id: String(e.id), lg: L.key, kind: 'team', date: e.date || c.date, name: e.name, ...status(c.status || e.status), tbd: c.timeValid === false,
    home: side(home), away: side(away), venue: c.venue?.fullName || null, city: [c.venue?.address?.city, c.venue?.address?.state].filter(Boolean).join(', ') || null,
    tv: c.broadcast || c.broadcasts?.flatMap(b => b.names || []).join(', ') || c.geoBroadcasts?.map(b => b.media?.shortName).filter(Boolean).slice(0, 2).join(', ') || null,
    note: c.notes?.[0]?.headline || null, odds: oddsOf(c.odds?.[0]), neutral: !!c.neutralSite,
    sit: si ? {
      last: si.lastPlay?.text || null, lastId: si.lastPlay?.id || null, wp: si.lastPlay?.probability?.homeWinPercentage ?? null,
      down: si.shortDownDistanceText || si.downDistanceText || null, at: si.possessionText || null, poss: si.possession || null, rz: !!si.isRedZone, yl: si.yardLine ?? null,
      balls: si.balls ?? null, strikes: si.strikes ?? null, outs: si.outs ?? null, on: si.outs != null ? [!!si.onFirst, !!si.onSecond, !!si.onThird] : null,
      batter: si.batter?.athlete?.shortName || null, pitcher: si.pitcher?.athlete?.shortName || null,
    } : null,
    leaders: (c.leaders || cs.flatMap(x => (Array.isArray(x.leaders) ? x.leaders : []).slice(0, 3).map(l => ({ ...l, tm: x.team?.id })))).slice(0, 6).map(l => {
      const a = l.leaders?.[0]; return a?.athlete ? { cat: l.shortDisplayName || l.displayName || l.name, v: a.displayValue, id: a.athlete.id, name: a.athlete.shortName || a.athlete.displayName, img: a.athlete.headshot || null, tm: l.tm || a.team?.id || null } : null;
    }).filter(Boolean),
  };
}
const person = (L, c) => ({ id: String(c.id), name: c.athlete?.displayName || c.team?.displayName || c.roster?.displayName || '?', short: c.athlete?.shortName || c.athlete?.displayName || c.roster?.shortDisplayName || c.team?.displayName || '?', flag: c.athlete?.flag?.href || null, country: c.athlete?.flag?.alt || null, img: headshot(L, c.id), win: !!c.winner });

export function fieldEvent(L, e, full) {
  const comps = e.competitions || [], st = e.status || comps.at(-1)?.status || {};
  const base = { id: String(e.id), lg: L.key, kind: L.kind, date: e.date, end: e.endDate || e.date, name: e.name, short: e.shortName || e.name, ...status(st), venue: e.circuit?.fullName || e.venues?.[0]?.fullName || comps[0]?.venue?.fullName || null, city: [e.circuit?.address?.city, e.circuit?.address?.country].filter(Boolean).join(', ') || null };
  if (L.kind === 'golf') {
    const c = comps[0]; if (!c) return { ...base, players: [] };
    Object.assign(base, status(c.status || st));
    base.players = (c.competitors || []).slice().sort((a, b) => a.order - b.order).map((p, i, arr) => {
      const lines = (p.linescores || []).filter(l => l.value != null || l.linescores?.length);
      const tie = arr.some((q, j) => j !== i && scoreOf(q.score) === scoreOf(p.score));
      const first = arr.findIndex(q => scoreOf(q.score) === scoreOf(p.score));
      const cur = lines.at(-1);
      const o = { ...person(L, p), pos: (tie ? 'T' : '') + (first + 1), order: p.order, score: scoreOf(p.score), today: cur?.displayValue ?? null, thru: cur?.linescores ? (cur.linescores.length === 18 ? 'F' : String(cur.linescores.length)) : null, rounds: lines.map(l => ({ n: l.period, v: l.value, d: l.displayValue })) };
      if (full) o.holes = lines.map(l => ({ n: l.period, h: (l.linescores || []).map(h => [h.period, h.value, h.scoreType?.displayValue === 'E' ? 0 : h.scoreType?.displayValue === 'OTHER' ? 4 : num(h.scoreType?.displayValue)]) }));
      return o;
    });
    base.n = base.players.length; if (!full) base.players = base.players.slice(0, 5);
  } else if (L.kind === 'race') {
    base.sessions = comps.map(c => ({ id: c.id, name: c.type?.abbreviation || c.type?.text || 'Session', date: c.date, ...status(c.status), order: (c.competitors || []).slice().sort((a, b) => a.order - b.order).map(p => ({ ...person(L, p), order: p.order })) }));
    const live = base.sessions.find(s => s.state === 'in'), done = base.sessions.filter(s => s.state === 'post').at(-1), next = base.sessions.find(s => s.state === 'pre');
    base.now = (live || (next && !done ? next : done) || next)?.name || null; base.next = next ? { name: next.name, date: next.date } : null;
    if (live) base.state = 'in';
    if (!full) { base.top = (live || done)?.order.slice(0, 5) || []; base.sessions = base.sessions.map(s => ({ ...s, order: s.order.slice(0, 1) })); }
  } else if (L.kind === 'mma') {
    base.bouts = comps.map(c => ({ id: c.id, date: c.date, weight: c.type?.abbreviation || c.type?.text || '', ...status(c.status), rounds: c.format?.regulation?.periods || 3, how: (c.details || []).map(d => d.type?.text || '').find(t => /winner/i.test(t))?.replace(/unofficial winner\s*/i, '') || null, a: { ...person(L, c.competitors?.[0] || {}), rec: c.competitors?.[0]?.records?.[0]?.summary }, b: { ...person(L, c.competitors?.[1] || {}), rec: c.competitors?.[1]?.records?.[0]?.summary } })).reverse();
    base.state = base.bouts.some(b => b.state === 'in') ? 'in' : base.bouts.length && base.bouts.every(b => b.state === 'post') ? 'post' : base.bouts.some(b => b.state === 'post') ? 'in' : base.state;
    base.n = base.bouts.length; if (!full) base.bouts = base.bouts.slice(0, 1);
  }
  return base;
}
export function tennisMatches(L, e) {
  const out = [];
  for (const g of e.groupings || []) for (const c of g.competitions || []) {
    const [a, b] = (c.competitors || []).slice().sort((x, y) => x.order - y.order); if (!a || !b) continue;
    const s = x => ({ ...person(L, x), rank: x.curatedRank?.current || null, sets: (x.linescores || []).map(l => ({ v: l.value, tb: l.tiebreak ?? null, w: !!l.winner })), srv: !!x.possession });
    out.push({ id: String(c.id), lg: L.key, kind: 'match', ev: String(e.id), tour: e.name, major: !!e.major, draw: g.grouping?.displayName || '', round: c.round?.displayName || c.notes?.[0]?.text?.slice(0, 0) || '', date: c.date, ...status(c.status), court: c.venue?.court || null, bestOf: c.format?.regulation?.periods || 3, a: s(a), b: s(b), note: c.notes?.[0]?.text || null });
  }
  return out;
}
export function eventsOf(L, sb) {
  if (L.kind === 'team') return (sb.events || []).map(e => teamEvent(L, e)).filter(Boolean);
  if (L.kind === 'tennis') return (sb.events || []).map(e => ({ id: String(e.id), lg: L.key, kind: 'tennis', name: e.name, date: e.date, end: e.endDate, major: !!e.major, venue: e.venue?.displayName || null, ...status(e.status), matches: tennisMatches(L, e) }));
  return (sb.events || []).map(e => fieldEvent(L, e, false));
}

/** Box score, plays and team stats for a head-to-head game. */
export function game(L, s) {
  const h = s.header || {}, c = h.competitions?.[0] || {};
  const ev = teamEvent(L, { id: h.id, date: c.date, name: '', competitions: [{ ...c, odds: s.pickcenter?.length ? s.pickcenter : s.odds, venue: s.gameInfo?.venue, broadcast: s.broadcasts?.map(b => b.media?.shortName).filter(Boolean).slice(0, 2).join(', ') }] });
  if (!ev) return null;
  ev.note = h.gameNote || c.notes?.[0]?.headline || null; ev.season = h.season?.year; ev.stype = h.season?.type; ev.week = h.week || null;
  const ath = {};
  const add = (a, tm, x = {}) => { if (!a?.id) return; const id = String(a.id); ath[id] = { id, name: a.displayName || a.fullName, short: a.shortName || (a.displayName ? a.displayName.replace(/^(\S)\S*\s/, '$1. ') : '?'), img: a.headshot?.href || (L.sport === 'soccer' ? null : `https://a.espncdn.com/i/headshots/${L.path.split('/')[1]}/players/full/${id}.png`), pos: a.position?.abbreviation || x.pos || '', no: a.jersey || x.jersey || '', tm: String(tm), ...(ath[id] || {}) }; };
  const box = [];
  for (const t of s.boxscore?.players || []) {
    const tm = String(t.team?.id);
    const groups = (t.statistics || []).filter(g => g.athletes?.length).map(g => {
      g.athletes.forEach(a => add(a.athlete, tm));
      return { name: g.name || g.type || '', labels: g.labels || [], keys: g.keys || [], descs: g.descriptions || [], totals: g.totals || [], rows: g.athletes.map(a => ({ id: String(a.athlete.id), st: !!a.starter, dnp: a.didNotPlay ? a.reason || 'DNP' : !a.stats?.length ? 'DNP' : null, s: a.stats || [], on: !!a.active })) };
    });
    box.push({ tm, groups });
  }
  let lineups = null;
  if (L.sport === 'soccer' && s.rosters?.length) {
    lineups = s.rosters.filter(r => r.team).map(r => ({ tm: String(r.team.id), formation: r.formation || null, rows: (r.roster || []).map(p => { add(p.athlete, r.team.id, { pos: p.position?.abbreviation, jersey: p.jersey }); return { id: String(p.athlete.id), st: !!p.starter, in: !!p.subbedIn, out: !!p.subbedOut, place: +p.formationPlace || 0, stats: Object.fromEntries((p.stats || []).map(x => [x.name, num(x.value)])) }; }) }));
    const K = [['totalGoals', 'G'], ['goalAssists', 'A'], ['totalShots', 'SH'], ['shotsOnTarget', 'ST'], ['foulsCommitted', 'FC'], ['foulsSuffered', 'FA'], ['yellowCards', 'YC'], ['redCards', 'RC'], ['saves', 'SV']];
    for (const r of lineups) box.push({ tm: r.tm, groups: [{ name: 'players', labels: K.map(k => k[1]), keys: K.map(k => k[0]), descs: K.map(k => k[0]), totals: [], rows: r.rows.map(p => ({ id: p.id, st: p.st, dnp: p.st || p.in ? null : 'Unused sub', s: K.map(k => String(p.stats[k[0]] ?? 0)) })) }] });
  }
  const flat = t => (t?.statistics || []).flatMap(x => x.stats ? x.stats.map(y => ({ ...y, g: x.name })) : [x]);
  const T = s.boxscore?.teams || [], hs = flat(T.find(t => String(t.team?.id) === ev.home.id) || T[1]), as = flat(T.find(t => String(t.team?.id) === ev.away.id) || T[0]);
  const teamStats = as.map(a => { const o = hs.find(x => x.name === a.name && x.g === a.g); return { k: a.name, g: a.g || null, label: a.label || a.displayName || a.name, a: a.displayValue ?? '', h: o?.displayValue ?? '' }; }).filter(x => x.a !== '' || x.h !== '');
  const wp = new Map((s.winprobability || []).map(w => [String(w.playId), w.homeWinPercentage]));
  return { ev, ath, box, lineups, teamStats, wp, raw: s };
}
