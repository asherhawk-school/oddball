import { streak, rowsOf, mmss } from '../analyze.mjs';
import { num } from '../normalize.mjs';
import { slim, wpSeries } from './basketball.mjs';

const norm = s => String(s || '').toLowerCase().replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g, '').replace(/[^a-z]/g, '');
export function football(L, G, K, { other, tn, final }) {
  const { ev, wp } = G, H = ev.home.id, A = ev.away.id, NFL = L.key === 'nfl';
  // Play text names players as "P.Mahomes" or "Patrick Mahomes"; map both back to ids.
  const idx = {}; for (const a of Object.values(G.ath)) { idx[a.tm + norm(a.name)] = a.id; const parts = a.name.split(' '); const k = a.tm + norm(parts[0][0] + parts.slice(1).join('')); idx[k] = k in idx ? null : a.id; }
  const find = (tm, n) => idx[tm + norm(n)] || null;
  const secs = c => { const m = String(c || '0').split(':'); return num(m[0]) * 60 + num(m[1]); };
  const pl = p => p > 4 ? (p > 5 ? p - 4 : '') + 'OT' : 'Q' + p;
  const drives = [...(G.raw.drives?.previous || [])]; const cur = G.raw.drives?.current; if (cur && !drives.some(d => d.id === cur.id)) drives.push(cur);
  let last = null; const plays = [], seen = new Set();
  const D = drives.map(d => {
    const tm = String(d.team?.id || '');
    for (const p of d.plays || []) {
      if (seen.has(p.id)) continue; seen.add(p.id);
      const w = wp.get(String(p.id)), dl = w != null && last != null ? w - last : 0; if (w != null) last = w;
      const per = p.period?.number || 1, left = secs(p.clock?.displayValue), text = p.text || '', type = p.type?.text || '';
      const x = { id: String(p.id), t: text, ty: type, p: per, pl: pl(per), c: p.clock?.displayValue || '', left, el: (per - 1) * 900 + 900 - left, as: p.awayScore, hs: p.homeScore, sc: !!p.scoringPlay, v: p.scoreValue || 0, tm, a: [], wp: w ?? null, d: dl, wall: p.wallclock || null, yds: p.statYardage ?? 0, dn: p.start?.down || 0, dist: p.start?.distance || 0, drive: d.id };
      const pm = text.match(/([A-Z][A-Za-z'.-]*\.[A-Z][A-Za-z'-]+(?: (?:Jr|Sr|II|III|IV)\.?)?) pass/) || text.match(/^(?:\([^)]*\)\s*)*([A-Z][\w'.-]+(?: [A-Z][\w'.-]+){1,3}?) pass/);
      const isPass = /pass|interception/i.test(type) || /\bpass\b/.test(text); x.pass = isPass && !/penalty/i.test(type) && !/no play/i.test(text); x.passer = pm ? find(tm, pm[1]) : null; if (x.passer) x.a.push(x.passer);
      x.inc = /incomplet/i.test(type) || /pass (?:\w+ )?incomplete/i.test(text); x.int = /intercept/i.test(type + text) && !/no play/i.test(text); x.sack = /sack/i.test(type) || / sacked /i.test(text); x.comp = x.pass && !x.inc && !x.int && !x.sack;
      const rush = text.match(/^(?:\([^)]*\)\s*)*(?:\w[\w.' -]*reported in as eligible\.\s*)?([A-Z][A-Za-z'.-]*\.?[A-Z][A-Za-z'-]+)/); if (!x.pass && rush) { const id = find(tm, rush[1]); if (id) x.a.push(id); }
      const to = text.match(/ (?:to|intended for) ([A-Z][A-Za-z'.-]*\.?[A-Z][A-Za-z'-]+)/); if (x.pass && to) { const id = find(tm, to[1]); if (id && id !== x.passer) x.a.push(id); }
      if (!/timeout|end period|end of|two-minute|kickoff$/i.test(type) || x.sc) { let b = 0; if (x.sc) b += /touchdown/i.test(type + text) ? 2.5 : .8; if (x.int || /fumble/i.test(type)) b += 1.5; if (x.sack) b += .5; if (x.yds >= 40) b += 2; else if (x.yds >= 20) b += 1; if (x.dn === 4 && !/punt|field goal/i.test(type)) b += 1; x.r = K.playScore(dl, b); }
      plays.push(x);
    }
    return { id: d.id, tm, desc: d.description || '', res: d.displayResult || d.result || '', yds: d.yards ?? 0, n: d.offensivePlays ?? 0, sc: !!d.isScore, from: d.start?.text || '', yl: d.start?.yardLine ?? null, ey: d.end?.yardLine ?? null, p: d.start?.period?.number || 1, time: d.timeElapsed?.displayValue || '', live: d === cur && !final };
  });

  // ---- players ----
  const fp = {}, pf = (id, v) => { fp[id] = (fp[id] || 0) + v; };
  for (const r of rowsOf(G, /^passing/)) {
    const [c, a] = r.pair('completions/passingAttempts'), y = r.get('passingYards'), td = r.get('passingTouchdowns'), it = r.get('interceptions'), rt = r.get('QBRating'), n = K.name(r.id), o = { ath: r.id }, [sk] = r.pair('sacks');
    if (a >= 8) pf(r.id, y / 25 + 4 * td - 3 * it - sk * .6 + 2);
    if (y >= 500) K.badge('legendary', '500 through the air', `${n} threw for ${y} yards.`, { ...o, key: 'py' + r.id }); else if (y >= 400) K.badge('epic', '400 through the air', `${n} threw for ${y} yards.`, { ...o, key: 'py' + r.id }); else if (y >= 300) K.badge('common', '300 through the air', `${n} threw for ${y} yards.`, { ...o, key: 'py' + r.id });
    if (td >= 6) K.badge('legendary', `${td} touchdown passes`, `${n} could not be stopped.`, o); else if (td >= 5) K.badge('epic', '5 touchdown passes', `${n} threw five.`, o); else if (td === 4) K.badge('rare', '4 touchdown passes', `${n} threw four.`, o);
    if (NFL && rt >= 158.3 && a >= 10) K.badge('legendary', 'Perfect passer rating', `${n} posted a 158.3, the highest possible.`, o);
    if (a >= 10 && rt && rt < 39.6 && NFL) K.badge('cursed', 'Worse than spiking it', `${n}'s ${rt} rating is below the 39.6 you get for throwing every pass into the dirt.`, o);
    if (it >= 5) K.badge('cursed', 'Pick party', `${n} threw ${it} interceptions.`, o); else if (it >= 3) K.badge('cursed', 'Generous', `${n} threw ${it} interceptions.`, o);
    if (a >= 15 && c / a >= .85) K.badge('epic', 'Laser guided', `${n} completed ${c} of ${a}.`, o); if (a >= 15 && c / a <= .4) K.badge('cursed', 'Fresh-air frenzy', `${n} completed ${c} of ${a}.`, o);
    if (a >= 55) K.badge('rare', 'Ice that arm', `${n} threw it ${a} times.`, o); if (sk >= 7) K.badge('cursed', 'Human piñata', `${n} was sacked ${sk} times.`, o);
    if (a >= 5) K.cut('Yards per completion', c ? (y / c).toFixed(1) : '0', n, { ath: r.id, odd: 1.4 });
  }
  const tds = {};
  for (const r of rowsOf(G, /^rushing/)) { const y = r.get('rushingYards'), c = r.get('rushingAttempts'), td = r.get('rushingTouchdowns'), lg = r.get('longRushing'), n = K.name(r.id), o = { ath: r.id }; pf(r.id, y / 10 + 6 * td); tds[r.id] = (tds[r.id] || 0) + td; if (y >= 200) K.badge('legendary', '200 on the ground', `${n} ran for ${y}.`, { ...o, key: 'ry' + r.id }); else if (y >= 150) K.badge('epic', '150 on the ground', `${n} ran for ${y}.`, { ...o, key: 'ry' + r.id }); else if (y >= 100) K.badge('common', '100 on the ground', `${n} ran for ${y}.`, { ...o, key: 'ry' + r.id }); if (lg >= 70) K.badge('epic', 'House call', `${n} broke a ${lg}-yard run.`, o); if (c >= 10 && y / c <= 1.5) K.badge('cursed', 'Brick wall', `${n}: ${c} carries, ${y} yards.`, o); if (c >= 30) K.badge('rare', 'Workhorse', `${n} carried it ${c} times.`, o); if (c >= 8 && y / c >= 9) K.badge('epic', 'Fast lane', `${n} averaged ${(y / c).toFixed(1)} per carry.`, o); }
  for (const r of rowsOf(G, /^receiving/)) { const y = r.get('receivingYards'), c = r.get('receptions'), t = r.get('receivingTargets'), td = r.get('receivingTouchdowns'), n = K.name(r.id), o = { ath: r.id }; pf(r.id, y / 10 + 6 * td + .4 * c); tds[r.id] = (tds[r.id] || 0) + td; if (y >= 200) K.badge('legendary', '200 receiving', `${n} caught ${c} for ${y}.`, { ...o, key: 'wy' + r.id }); else if (y >= 150) K.badge('epic', '150 receiving', `${n} caught ${c} for ${y}.`, { ...o, key: 'wy' + r.id }); else if (y >= 100) K.badge('common', '100 receiving', `${n} caught ${c} for ${y}.`, { ...o, key: 'wy' + r.id }); if (c >= 13) K.badge('epic', 'Target hog', `${n} caught ${c} passes.`, o); if (t >= 7 && c === t) K.badge('rare', 'Never let it hit the turf', `${n} caught all ${c} targets.`, o); if (t >= 7 && c / t <= .25) K.badge('cursed', 'Ships in the night', `${n} caught ${c} of ${t} targets.`, o); if (c >= 2 && c <= 4 && y / c >= 35) K.badge('rare', 'Home run hitter', `${n}: ${c} catches, ${y} yards.`, o); }
  for (const [id, n] of Object.entries(tds)) if (n >= 4) K.badge('legendary', `${n} touchdowns`, `${K.name(id)} found the end zone ${n} times.`, { ath: id }); else if (n === 3) K.badge('rare', 'Touchdown hat trick', `${K.name(id)} scored three.`, { ath: id });
  for (const r of rowsOf(G, /^defensive/)) { const t = r.get('totalTackles'), s = r.get('sacks'), tfl = r.get('tacklesForLoss'), pd = r.get('passesDefended'), td = r.get('defensiveTouchdowns'), n = K.name(r.id), o = { ath: r.id }; pf(r.id, t * .9 + s * 4 + tfl * 1.2 + pd * 1.6 + td * 6 + 1); if (s >= 4) K.badge('legendary', `${s} sacks`, `${n} lived in the backfield.`, o); else if (s >= 3) K.badge('epic', 'Sack hat trick', `${n} had ${s} sacks.`, o); if (t >= 15) K.badge('epic', 'Everywhere at once', `${n} made ${t} tackles.`, o); if (pd >= 4) K.badge('rare', 'No fly zone', `${n} broke up ${pd} passes.`, o); }
  for (const r of rowsOf(G, /^interceptions/)) { const i = r.get('interceptions'); pf(r.id, i * 5); if (i >= 3) K.badge('legendary', '3 interceptions', `${K.name(r.id)} was the best receiver on the field.`, { ath: r.id }); else if (i === 2) K.badge('rare', 'Double agent', `${K.name(r.id)} picked off two.`, { ath: r.id }); }
  for (const r of rowsOf(G, /^kicking/)) { const [m, a] = r.pair('fieldGoalsMade'), lg = r.get('longFieldGoalMade'), [xm, xa] = r.pair('extraPointsMade'), n = K.name(r.id), o = { ath: r.id }; pf(r.id, m * 3.4 + xm - (a - m) * 3 - (xa - xm) * 2 + 3); if (lg >= 60) K.badge('legendary', `${lg}-yard field goal`, `${n} hit from ${lg}.`, o); else if (lg >= 55) K.badge('rare', `${lg}-yard field goal`, `${n} hit from ${lg}.`, o); if (a - m >= 2) K.badge('cursed', 'Wide right', `${n} missed ${a - m} field goals.`, o); if (xa - xm >= 1) K.badge('cursed', 'Point after disaster', `${n} missed ${xa - xm} extra point${xa - xm > 1 ? 's' : ''}.`, o); if (m >= 5) K.badge('epic', 'One-man offense', `${n} made ${m} field goals.`, o); }
  for (const r of rowsOf(G, /^punting/)) { const n = r.get('punts'), av = r.get('grossAvgPuntYards'), i20 = r.get('puntsInside20'); if (i20 >= 4) K.badge('rare', 'Coffin corner', `${K.name(r.id)} pinned ${i20} punts inside the 20.`, { ath: r.id }); if (n >= 9) K.badge('cursed', 'Punter\'s paradise', `${K.name(r.id)} punted ${n} times.`, { ath: r.id }); if (n) K.cut('Punting average', av, `${K.name(r.id)}, ${n} punt${n > 1 ? 's' : ''}`, { ath: r.id, odd: 1.2 }); }
  for (const [id, v] of Object.entries(fp)) K.rate(id, v, 9, 6);

  // ---- streaks ----
  const passers = {}; for (const p of plays) if (p.pass && p.passer && !p.sack) (passers[p.passer] ||= []).push(p);
  for (const [id, l] of Object.entries(passers)) { const c = streak(l, p => p.comp), x = streak(l, p => !p.comp); if (c.n >= 10) K.badge(c.n >= 18 ? 'legendary' : c.n >= 14 ? 'epic' : 'rare', `${c.n} straight completions`, `${K.name(id)} did not miss for a while.`, { ath: id, key: 'cmp' + id, v: c.n, play: c.last }); if (x.n >= 5) K.badge('cursed', `${x.n} straight incompletions`, `${K.name(id)} could not find anyone.`, { ath: id, key: 'inc' + id, v: x.n, play: x.last }); if (l.length >= 8) K.cut('Completion streak', c.n, `${K.name(id)}, longest of the game`, { ath: id, odd: c.n / 3 }); }
  for (const t of [A, H]) {
    const dr = D.filter(d => d.tm === t && !d.live && d.n); if (!dr.length) continue;
    const bad = d => d.n <= 3 && /punt/i.test(d.res), s = streak(dr, bad), three = dr.filter(bad).length; K.cut('Three-and-outs', three, `${tn(t)}, of ${dr.length} drives`, { tm: t, odd: three }); if (s.n >= 4) K.badge('cursed', `${s.n} straight three-and-outs`, `The ${tn(t)} offense went missing.`, { tm: t, key: '3o' + t, v: s.n });
    const long = dr.slice().sort((a, b) => b.n - a.n)[0]; K.cut('Longest drive', `${long.n} plays`, `${tn(t)}, ${long.yds} yards in ${long.time}, ${String(long.res).toLowerCase()}`, { tm: t, odd: long.n / 5 }); if (long.n >= 16) K.badge('epic', 'The long march', `The ${tn(t)} ran a ${long.n}-play drive that took ${long.time}.`, { tm: t, v: long.n });
    const far = dr.find(d => d.yds >= 95 && d.sc); if (far) K.badge('epic', `${far.yds}-yard drive`, `The ${tn(t)} went the length of the field.`, { tm: t });
    const quick = dr.filter(d => d.sc && /touchdown/i.test(d.res) && secs(d.time) <= 40 && d.yds >= 50)[0]; if (quick) K.badge('rare', 'Blink and miss it', `The ${tn(t)} went ${quick.yds} yards in ${quick.time}.`, { tm: t });
    const sc = streak(dr, d => d.sc); if (sc.n >= 5) K.badge(sc.n >= 7 ? 'legendary' : 'epic', `Scored on ${sc.n} straight drives`, `The ${tn(t)} could not be stopped.`, { tm: t, key: 'sd' + t, v: sc.n });
    const pp = plays.filter(p => p.tm === t && p.dn && !/timeout|two-minute|^end |penalty/i.test(p.ty)), third = pp.filter(p => p.dn === 3), big = pp.filter(p => p.yds >= 20 && !/kick|punt/i.test(p.ty)).length, neg = pp.filter(p => p.yds < 0 && !/penalty/i.test(p.ty)).length;
    if (third.length) K.cut('Average third down', `3rd & ${(third.reduce((a, p) => a + p.dist, 0) / third.length).toFixed(1)}`, tn(t), { tm: t, odd: 2 }); K.cut('Explosive plays', big, `${tn(t)}, 20+ yards`, { tm: t, odd: big / 2 }); K.cut('Plays that went backwards', neg, tn(t), { tm: t, odd: neg / 3 });
    const p1 = pp.filter(p => p.dn === 1), run = p1.filter(p => !p.pass && !p.sack).length; if (p1.length >= 6) K.cut('First-down run rate', `${Math.round(100 * run / p1.length)}%`, tn(t), { tm: t, odd: 1.5 });
    const pts = num(t === H ? ev.home.score : ev.away.score); K.cut('Points per drive', (pts / dr.length).toFixed(2), tn(t), { tm: t, odd: 1.6 });
    const g4 = pp.filter(p => p.dn === 4 && !/punt|field goal|penalty|timeout/i.test(p.ty)); if (g4.length >= 2) K.cut('Fourth-down gambles', g4.length, tn(t), { tm: t, odd: g4.length });
  }
  // ---- rare events ----
  for (const s of G.raw.scoringPlays || []) {
    const text = s.text || '', tm = String(s.team?.id || ''), play = { id: String(s.id), pl: pl(s.period?.number || 1), c: s.clock?.displayValue };
    const two = text.match(/^(.+?) \d+ Y(?:ar)?d.*\((.*?)(?:for )?Two-Point Conver/i); if (two) { const sc = norm(two[1]), pr = norm(two[2].replace(/.*pass to /i, '')); if (pr.includes(sc)) K.badge('legendary', 'Octopus', `${two[1]} scored the touchdown and the two-point conversion, all 8 points.`, { ath: find(tm, two[1]), tm, play }); }
    const yd = +(text.match(/(\d+) Y(?:ar)?d/i)?.[1] || 0);
    if (/safety/i.test(s.type?.text || '') || /\bsafety\b/i.test(text)) K.badge('epic', 'Safety!', text, { tm, play }); if (/intercep/i.test(s.type?.text || '') || /interception return/i.test(text)) K.badge('epic', 'Pick six', text, { tm, play, key: 'p6' + s.id }); if (/(kickoff|punt) return/i.test(text)) K.badge('epic', 'To the house', text, { tm, play, key: 'ret' + s.id }); if (/blocked/i.test(text)) K.badge('epic', 'Blocked and scored', text, { tm, play });
    if (yd >= 80 && !/field goal|return/i.test(text)) K.badge('epic', `${yd}-yard touchdown`, text, { tm, play }); if (/defensive (?:two|pat|extra)/i.test(text)) K.badge('legendary', 'Defensive two points', text, { tm, play });
  }
  const ms = plays.filter(p => p.hs != null); if (ms.length) {
    const def = { [H]: 0, [A]: 0 }; for (const p of ms) { const m = p.hs - p.as; def[H] = Math.max(def[H], -m); def[A] = Math.max(def[A], m); }
    const w = ev.home.win ? H : ev.away.win ? A : null; if (final && w && def[w] >= 14) { K.badge(def[w] >= 24 ? 'legendary' : def[w] >= 17 ? 'epic' : 'rare', `${def[w]}-point comeback`, `The ${tn(w)} trailed by ${def[w]} and won.`, { tm: w, key: 'comeback', v: def[w] }); if (def[w] >= 17) K.badge('cursed', 'Collapse', `The ${tn(other(w))} led by ${def[w]} and lost.`, { tm: other(w) }); }
    if (final && [ev.home, ev.away].some(t => num(t.score) === 0)) { const z = num(ev.home.score) === 0 ? ev.home : ev.away; K.badge('epic', 'Goose egg', `The ${z.short} were shut out.`, { tm: z.id }); }
    const hs = num(ev.home.score), as = num(ev.away.score); if (final && [hs, as].some(s => [2, 4, 5, 8, 11, 18].includes(s))) { const o = [2, 4, 5, 8, 11, 18].includes(hs) ? ev.home : ev.away; K.badge('rare', 'Weird number club', `Hardly anyone finishes a football game with ${o.score}. The ${o.short} did.`, { tm: o.id }); }
    const sw = plays.slice().sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0]; if (sw && Math.abs(sw.d) > .05) K.cut('Biggest swing', `${Math.round(Math.abs(sw.d) * 100)} pts`, `win probability, ${sw.pl} ${sw.c}`, { odd: Math.abs(sw.d) * 12 });
  }
  const pen = G.teamStats.find(s => /penal/i.test(s.k)); if (pen) for (const [s, t] of [['a', ev.away], ['h', ev.home]]) { const [n, y] = String(pen[s]).split('-').map(num); if (n >= 12) K.badge('cursed', 'Laundry day', `The ${t.short} drew ${n} flags for ${y} yards.`, { tm: t.id }); }
  return { plays: plays.filter(p => p.t).map(p => ({ ...slim(p), dn: p.dn ? `${p.dn}&${p.dist}` : null })), charts: { wp: wpSeries(plays), len: 3600, pLen: 900 }, drives: D };
}
