import { streak, rowsOf, mmss, ord } from '../analyze.mjs';
import { num } from '../normalize.mjs';

export function basketball(L, G, K, { other, tn, final }) {
  const { ev, wp } = G, [reg, len] = L.periods, OT = 300, H = ev.home.id, A = ev.away.id;
  const pLen = p => p <= reg ? len : OT, base = p => { let t = 0; for (let i = 1; i < p; i++) t += pLen(i); return t; };
  const pl = p => p > reg ? (p - reg > 1 ? p - reg : '') + 'OT' : reg === 2 ? p + 'H' : 'Q' + p;
  const secs = c => { const m = String(c || '0').split(':'); return m.length > 1 ? num(m[0]) * 60 + num(m[1]) : num(m[0]); };
  let last = null; const plays = [];
  for (const p of G.raw.plays || []) {
    const text = (p.text || '').replace(/\s+/g, ' ').replace(/ 's /g, "'s "), type = (p.type?.text || '').replace(/\s+/g, ' '), per = p.period?.number || 1, left = secs(p.clock?.displayValue);
    const ft = /free throw/i.test(type + text) || p.pointsAttempted === 1, fg = !!p.shootingPlay && !ft;
    const w = wp.get(String(p.id)), d = w != null && last != null ? w - last : 0; if (w != null) last = w;
    const dist = +(text.match(/(\d+)-foot/)?.[1] ?? NaN), made = !!p.scoringPlay;
    const x = { id: String(p.id), t: text, ty: type, p: per, pl: pl(per), c: p.clock?.displayValue || '', left, el: base(per) + pLen(per) - left, as: p.awayScore, hs: p.homeScore, sc: made, v: p.scoreValue || 0, tm: p.team?.id ? String(p.team.id) : null, a: (p.participants || []).map(q => String(q.athlete?.id)), wp: w ?? null, d, wall: p.wallclock || null };
    x.heave = fg && /heave/i.test(type); // the NBA charges missed end-of-quarter heaves to the team, not the shooter
    x.fg = fg && !(x.heave && !made); x.ft = ft; x.made = made; x.three = fg && (p.pointsAttempted === 3 || /three point|3-?pt|three pointer/i.test(text) || (made && p.scoreValue === 3)); x.dist = Number.isFinite(dist) ? dist : null;
    x.dunk = /dunk/i.test(type + text); x.block = / blocks /i.test(text); x.ast = made && / assists\)/i.test(text) ? x.a[1] : null;
    x.xy = p.coordinate && Math.abs(p.coordinate.x) < 100 ? [p.coordinate.x, p.coordinate.y] : null;
    if (fg || made || /steal|turnover|block/i.test(type + text)) {
      let b = 0; if (made && x.dunk) b += 1.3; if (/alley/i.test(type)) b += .5; if (made && x.three) b += .7; if (made && x.dist >= 30) b += 1.5; if (x.block) b += 1; if (made && fg && left < 1) b += 2.5; if (made && /putback|tip/i.test(type)) b += .4;
      x.r = K.playScore(d, b);
    }
    plays.push(x);
  }
  const rows = rowsOf(G), fgs = plays.filter(p => p.fg && p.a[0]), fts = plays.filter(p => p.ft && p.a[0]);
  const by = (list, f) => list.reduce((m, x) => ((m[f(x)] ||= []).push(x), m), {});

  // ---- box score badges ----
  const NM = L.college || L.key === 'wnba' ? { p1: 25, p2: 30, p3: 40, r1: 15, r2: 20, a1: 10, a2: 15 } : { p1: 30, p2: 40, p3: 50, r1: 16, r2: 20, a1: 13, a2: 17 };
  for (const r of rows) {
    const pts = r.get('points'), reb = r.get('rebounds') || r.get('totalRebounds'), ast = r.get('assists'), stl = r.get('steals'), blk = r.get('blocks'), to = r.get('turnovers'), pf = r.get('fouls'), pm = r.get('plusMinus'), min = r.get('minutes');
    const [fm, fa] = r.pair('fieldGoalsMade'), [tm3, ta3] = r.pair('threePointFieldGoalsMade'), [ftm, fta] = r.pair('freeThrowsMade'), or = r.get('offensiveRebounds'), dr = r.get('defensiveRebounds');
    if (!min && !pts && !fa) continue;
    K.rate(r.id, pts + .4 * fm - .7 * fa - .4 * (fta - ftm) + .7 * or + .3 * dr + stl + .7 * ast + .7 * blk - .4 * pf - to, 6.5, 8.5);
    const o = { ath: r.id }, n = K.name(r.id), cats = [pts, reb, ast, stl, blk], dd = cats.filter(v => v >= 10).length;
    if (dd >= 4) K.badge('legendary', 'Quadruple-double', `${n} hit double digits in four categories: ${pts} points, ${reb} rebounds, ${ast} assists, ${stl} steals, ${blk} blocks.`, o);
    else if (dd === 3) K.badge('epic', 'Triple-double', `${n}: ${pts} points, ${reb} rebounds, ${ast} assists.`, o);
    else if (dd === 2) K.badge('common', 'Double-double', `${n}: ${[['points', pts], ['rebounds', reb], ['assists', ast], ['steals', stl], ['blocks', blk]].filter(v => v[1] >= 10).map(v => v[1] + ' ' + v[0]).join(', ')}.`, o);
    if (dd === 2 && !final) { const near = [['rebounds', reb], ['assists', ast], ['points', pts]].find(v => v[1] >= 8 && v[1] < 10); if (near) K.badge('common', 'Triple-double watch', `${n} is ${10 - near[1]} ${near[0]} away.`, o); }
    if (cats.every(v => v >= 5)) K.badge('legendary', 'Five-by-five', `${n} had at least 5 in every major category.`, o);
    if (pts >= 60) K.badge('legendary', `${Math.floor(pts / 10) * 10}-piece`, `${n} scored ${pts}.`, { ...o, key: 'pts' + r.id });
    else if (pts >= NM.p3) K.badge('epic', `${NM.p3}-point game`, `${n} scored ${pts} on ${fm}-of-${fa} shooting.`, { ...o, key: 'pts' + r.id });
    else if (pts >= NM.p2) K.badge('rare', `${NM.p2}-point game`, `${n} scored ${pts} on ${fm}-of-${fa} shooting.`, { ...o, key: 'pts' + r.id });
    else if (pts >= NM.p1) K.badge('common', `${NM.p1}-point game`, `${n} scored ${pts}.`, { ...o, key: 'pts' + r.id });
    if (reb >= NM.r2) K.badge('epic', 'Glass eater', `${n} grabbed ${reb} rebounds.`, o); else if (reb >= NM.r1) K.badge('rare', 'Board room', `${n} grabbed ${reb} rebounds.`, o);
    if (ast >= NM.a2) K.badge('epic', 'Point god', `${n} handed out ${ast} assists.`, o); else if (ast >= NM.a1) K.badge('rare', 'Table setter', `${n} handed out ${ast} assists.`, o);
    if (ast >= 8 && !to) K.badge('epic', 'Clean hands', `${n}: ${ast} assists, zero turnovers.`, o);
    if (blk >= 7) K.badge('epic', 'No-fly zone', `${n} blocked ${blk} shots.`, o); else if (blk >= 5) K.badge('rare', 'Rim closed', `${n} blocked ${blk} shots.`, o);
    if (stl >= 7) K.badge('epic', 'Grand larceny', `${n} had ${stl} steals.`, o); else if (stl >= 5) K.badge('rare', 'Pickpocket', `${n} had ${stl} steals.`, o);
    if (fa >= 7 && fm === fa) K.badge('epic', 'Perfect night', `${n} went ${fm}-for-${fa} from the field.`, o);
    if (ta3 >= 4 && tm3 === ta3) K.badge('epic', 'Perfect from deep', `${n} went ${tm3}-for-${ta3} on threes.`, o);
    if (tm3 >= 10) K.badge('legendary', 'Three-point barrage', `${n} made ${tm3} threes.`, o); else if (tm3 >= 7) K.badge('rare', 'Splash zone', `${n} made ${tm3} threes.`, o);
    if (fta >= 12 && ftm === fta) K.badge('epic', 'Automatic', `${n} went ${ftm}-for-${fta} at the line.`, o);
    if (pts >= 20 && fa <= 8) K.badge('rare', 'Efficiency expert', `${n} needed only ${fa} shots to score ${pts}.`, o);
    if (or >= 7) K.badge('rare', 'Second-chance artist', `${n} had ${or} offensive rebounds.`, o);
    if (pm >= 30) K.badge('rare', 'Tide lifter', `${n}'s team outscored opponents by ${pm} with them on the floor.`, o);
    if (pm <= -30) K.badge('cursed', 'Tide taker', `${n} finished ${pm}.`, o);
    if (fa - fm >= 18) K.badge('cursed', 'Brick mason', `${n} missed ${fa - fm} shots.`, o); else if (fa - fm >= 14) K.badge('cursed', 'Brick layer', `${n} missed ${fa - fm} shots.`, o);
    if (fa >= 7 && !fm) K.badge('cursed', 'Oh-fer', `${n} went 0-for-${fa} from the field.`, o);
    if (ta3 >= 7 && !tm3) K.badge('cursed', 'Lid on the rim', `${n} went 0-for-${ta3} from three.`, o);
    if (fta >= 6 && ftm / fta <= .4) K.badge('cursed', 'Free throw meltdown', `${n} went ${ftm}-for-${fta} at the line.`, o);
    if (to >= 9) K.badge('cursed', 'Turnover factory', `${n} coughed it up ${to} times.`, o); else if (to >= 7) K.badge('cursed', 'Butterfingers', `${n} had ${to} turnovers.`, o);
    if (pf >= (L.key === 'nba' || L.key === 'wnba' ? 6 : 5)) K.badge('cursed', 'Fouled out', `${n} picked up ${pf} fouls${min ? ` in ${min} minutes` : ''}.`, o);
    if (final && min >= 1 && !pts && !reb && !ast && !stl && !blk && !to && !pf && !fa && !fta) K.badge(min >= 5 ? 'epic' : 'rare', `${min} trillion`, `${n} played ${min} minute${min > 1 ? 's' : ''} and recorded absolutely nothing. A box score line of ${min} followed by zeros.`, { ...o, key: 'tril' + r.id, v: min });
    if (final && min >= 20 && pts === 0) K.badge('cursed', 'Cardio session', `${n} played ${min} minutes without scoring.`, o);
    if (pts >= 15 && !reb && !ast && !stl && !blk) K.badge('rare', 'Pure bucket', `${n} scored ${pts} and did nothing else on the stat sheet.`, o);
  }

  // ---- streaks from play-by-play ----
  const live = !final, tail = s => live && s.active ? ' and counting' : '';
  for (const [id, list] of Object.entries(by(fgs, p => p.a[0]))) {
    const n = K.name(id), miss = streak(list, p => !p.made), make = streak(list, p => p.made);
    if (miss.n >= 6) K.badge('cursed', `${miss.n} straight misses`, `${n} missed ${miss.n} shots in a row${tail(miss)}.`, { ath: id, key: 'miss' + id, v: miss.n, play: miss.last });
    if (make.n >= 6) K.badge(make.n >= 11 ? 'legendary' : make.n >= 8 ? 'epic' : 'rare', `${make.n} straight makes`, `${n} hit ${make.n} shots in a row${tail(make)}.`, { ath: id, key: 'make' + id, v: make.n, play: make.last });
    const t = list.filter(p => p.three), tmake = streak(t, p => p.made), tmiss = streak(t, p => !p.made);
    if (tmake.n >= 4) K.badge(tmake.n >= 7 ? 'legendary' : tmake.n >= 5 ? 'epic' : 'rare', `${tmake.n} straight threes`, `${n} made ${tmake.n} threes in a row${tail(tmake)}.`, { ath: id, key: 't3m' + id, v: tmake.n, play: tmake.last });
    if (tmiss.n >= 7 && miss.n < tmiss.n) K.badge('cursed', `${tmiss.n} straight missed threes`, `${n} could not buy one from deep.`, { ath: id, key: 't3x' + id, v: tmiss.n, play: tmiss.last });
    const sc = plays.filter(p => p.made && p.a[0] === id); let best = 0, bp;
    for (let i = 0; i < sc.length; i++) { let s = 0; for (let j = i; j < sc.length && sc[j].el - sc[i].el <= 180; j++) { s += sc[j].v; if (s > best) { best = s; bp = sc[j]; } } }
    if (best >= 11) K.badge(best >= 15 ? 'legendary' : best >= 13 ? 'epic' : 'rare', 'Microwave', `${n} scored ${best} points inside three minutes.`, { ath: id, v: best, play: bp });
    for (const [per, q] of Object.entries(by(sc, p => p.p))) { const s = q.reduce((a, p) => a + p.v, 0); if (s >= (reg === 2 ? 22 : 18)) K.badge(s >= 25 ? 'legendary' : 'epic', `${s}-point ${reg === 2 ? 'half' : 'quarter'}`, `${n} scored ${s} in ${q[0].pl}.`, { ath: id, key: `q${per}${id}`, v: s, play: q.at(-1) }); }
  }
  for (const [id, list] of Object.entries(by(fts, p => p.a[0]))) { const m = streak(list, p => p.made), x = streak(list, p => !p.made); if (m.n >= 12) K.badge('rare', `${m.n} straight free throws`, `${K.name(id)} is ice at the line.`, { ath: id, key: 'ftm' + id, v: m.n, play: m.last }); if (x.n >= 4) K.badge('cursed', `${x.n} straight missed free throws`, `${K.name(id)} left ${x.n} free points on the floor in a row.`, { ath: id, key: 'ftx' + id, v: x.n, play: x.last }); }

  // ---- team flow ----
  const sc = plays.filter(p => p.made && p.v);
  if (sc.length > 6) {
    let run = { tm: null, n: 0 }, bestRun = { n: 0 }, solo = { id: null, n: 0 }, bestSolo = { n: 0 };
    let leads = 0, ties = 0, lead = 0, lastLead = 0, maxDef = { [H]: 0, [A]: 0 }, leadTime = { [H]: 0, [A]: 0, tie: 0 }, prevEl = 0, prevM = 0;
    const lastScore = { [H]: 0, [A]: 0 }, drought = { [H]: { n: 0 }, [A]: { n: 0 } }, lastFg = { [H]: 0, [A]: 0 }, noFg = { [H]: { n: 0 }, [A]: { n: 0 } };
    for (const p of sc) {
      if (p.tm === run.tm) run.n += p.v; else run = { tm: p.tm, n: p.v, from: p }; if (run.n > bestRun.n) bestRun = { ...run, to: p };
      if (p.a[0] && p.a[0] === solo.id) solo.n += p.v; else if (p.tm === solo.tm || p.a[0]) { if (p.tm === solo.tm || p.a[0] !== solo.id) solo = { id: p.a[0], tm: p.tm, n: p.v }; } if (solo.n > bestSolo.n) bestSolo = { ...solo, to: p };
      const m = p.hs - p.as; leadTime[prevM > 0 ? H : prevM < 0 ? A : 'tie'] += Math.max(0, p.el - prevEl); prevEl = p.el; prevM = m;
      maxDef[H] = Math.max(maxDef[H], -m); maxDef[A] = Math.max(maxDef[A], m); if (!m) ties++; else { if (lastLead && Math.sign(m) !== lastLead) leads++; lastLead = Math.sign(m); }
      if (p.tm in lastScore) { const g = p.el - lastScore[p.tm]; if (g > drought[p.tm].n) drought[p.tm] = { n: g, to: p }; lastScore[p.tm] = p.el; if (p.fg) { const f = p.el - lastFg[p.tm]; if (f > noFg[p.tm].n) noFg[p.tm] = { n: f, to: p }; lastFg[p.tm] = p.el; } }
    }
    const end = plays.at(-1).el; leadTime[prevM > 0 ? H : prevM < 0 ? A : 'tie'] += Math.max(0, end - prevEl);
    if (bestRun.n >= 10) K.badge(bestRun.n >= 20 ? 'legendary' : bestRun.n >= 15 ? 'epic' : 'rare', `${bestRun.n}-0 run`, `The ${tn(bestRun.tm)} scored ${bestRun.n} straight points.`, { tm: bestRun.tm, key: 'run', v: bestRun.n, play: bestRun.to });
    if (bestSolo.n >= 9) K.badge(bestSolo.n >= 13 ? 'legendary' : 'epic', 'One-person run', `${K.name(bestSolo.id)} scored ${bestSolo.n} consecutive points in the game.`, { ath: bestSolo.id, v: bestSolo.n, play: bestSolo.to });
    for (const t of [H, A]) {
      if (noFg[t].n >= 300) K.badge('cursed', 'Field goal drought', `The ${tn(t)} went ${mmss(noFg[t].n)} without making a shot.`, { tm: t, v: noFg[t].n, play: noFg[t].to });
      K.cut('Longest scoring drought', mmss(drought[t].n), `${tn(t)}, no points of any kind`, { tm: t, odd: drought[t].n / 60 });
    }
    if (leads >= 20) K.badge('epic', 'Seesaw', `${leads} lead changes.`, { key: 'seesaw', v: leads });
    if (final) {
      const w = ev.home.win ? H : ev.away.win ? A : null;
      if (w && maxDef[w] >= 15) K.badge(maxDef[w] >= 25 ? 'legendary' : maxDef[w] >= 20 ? 'epic' : 'rare', `${maxDef[w]}-point comeback`, `The ${tn(w)} trailed by ${maxDef[w]} and won.`, { tm: w, key: 'comeback', v: maxDef[w] });
      if (w && maxDef[w] >= 15) K.badge('cursed', 'Collapse', `The ${tn(other(w))} led by ${maxDef[w]} and lost.`, { tm: other(w), key: 'collapse', v: maxDef[w] });
      if (w && !maxDef[w]) K.badge('rare', 'Wire to wire', `The ${tn(w)} never trailed.`, { tm: w });
      const gw = sc.filter(p => p.tm === w).at(-1); if (w && gw && gw.fg && gw.left <= 1.5 && gw.p >= reg && Math.abs(gw.hs - gw.as) <= gw.v) K.badge('legendary', 'Buzzer beater', `${gw.t} with ${gw.c} left.`, { ath: gw.a[0], play: gw });
      const m = Math.abs(num(ev.home.score) - num(ev.away.score)); if (m >= 40) K.badge('epic', 'Demolition', `Decided by ${m} points.`, { tm: w, v: m });
    }
    K.cut('Lead changes', leads, `${ties} ties`, { odd: leads / 3 });
    K.cut('Time in the lead', `${mmss(leadTime[H])} / ${mmss(leadTime[A])}`, `${ev.home.abbr} / ${ev.away.abbr}, tied for ${mmss(leadTime.tie)}`, { odd: 2 });
    K.cut('Biggest unanswered run', `${bestRun.n}-0`, tn(bestRun.tm), { tm: bestRun.tm, odd: bestRun.n / 3 });
  }
  // ---- cuts ----
  if (fgs.length) {
    const d = fgs.filter(p => p.dist != null), made = d.filter(p => p.made), far = made.slice().sort((a, b) => b.dist - a.dist)[0], bz = plays.filter(p => p.fg && p.made && p.left <= 1.5);
    if (far) { K.cut('Longest make', `${far.dist} ft`, `${K.name(far.a[0])}, ${far.pl} ${far.c}`, { ath: far.a[0], odd: far.dist / 6 }); if (far.dist >= 40) K.badge('legendary', 'From the parking lot', `${K.name(far.a[0])} hit from ${far.dist} feet.`, { ath: far.a[0], play: far }); else if (far.dist >= 32) K.badge('rare', 'Logo range', `${K.name(far.a[0])} hit from ${far.dist} feet.`, { ath: far.a[0], play: far }); }
    for (const p of bz) if (p.p !== reg) K.badge('rare', 'Beat the horn', `${K.name(p.a[0])} scored with ${p.c} left in ${p.pl}.`, { ath: p.a[0], play: p, key: 'horn' + p.id });
    for (const t of [A, H]) {
      const s = fgs.filter(p => p.tm === t), dd = s.filter(p => p.dist != null); if (!s.length) continue;
      if (dd.length > 10) K.cut('Average shot distance', `${(dd.reduce((a, p) => a + p.dist, 0) / dd.length).toFixed(1)} ft`, tn(t), { tm: t, odd: 3 });
      const made = s.filter(p => p.made), as = made.filter(p => p.ast).length; if (made.length) K.cut('Assisted buckets', `${Math.round(100 * as / made.length)}%`, `${tn(t)}, ${as} of ${made.length} makes`, { tm: t, odd: 2.5 });
      const pts = made.reduce((a, p) => a + (p.three ? 3 : 2), 0); K.cut('Points per shot', (pts / s.length).toFixed(2), tn(t), { tm: t, odd: 1.5 });
      const mid = s.filter(p => !p.three && p.dist >= 10); K.cut('Midrange', `${mid.filter(p => p.made).length}/${mid.length}`, `${tn(t)}, 10 feet to the arc`, { tm: t, odd: 2 });
    }
    const duo = {}; for (const p of plays) if (p.ast) { const k = p.ast + '>' + p.a[0]; duo[k] = (duo[k] || 0) + 1; }
    const bd = Object.entries(duo).sort((a, b) => b[1] - a[1])[0]; if (bd && bd[1] >= 3) { const [x, y] = bd[0].split('>'); K.cut('Best connection', `${bd[1]}×`, `${K.name(x)} to ${K.name(y)}`, { ath: x, odd: bd[1] * 1.1 }); if (bd[1] >= 7) K.badge('epic', 'Telepathy', `${K.name(x)} assisted ${K.name(y)} ${bd[1]} times.`, { ath: x }); }
    const bl = {}; for (const p of plays) if (p.block) bl[p.a[0]] = (bl[p.a[0]] || 0) + 1; const mb = Object.entries(bl).sort((a, b) => b[1] - a[1])[0]; if (mb && mb[1] >= 2) { K.cut('Most rejected', `${mb[1]}×`, `${K.name(mb[0])} had ${mb[1]} shots blocked`, { ath: mb[0], odd: mb[1] * 1.6 }); if (mb[1] >= 5) K.badge('cursed', 'Return to sender', `${K.name(mb[0])} had ${mb[1]} shots blocked.`, { ath: mb[0] }); }
    const cl = plays.filter(p => p.p >= reg && p.left <= 300 && p.made && Math.abs((p.hs - p.as) - (p.tm === H ? p.v : -p.v)) <= 5), cp = {}; for (const p of cl) if (p.a[0]) cp[p.a[0]] = (cp[p.a[0]] || 0) + p.v;
    const c1 = Object.entries(cp).sort((a, b) => b[1] - a[1])[0]; if (c1) { K.cut('Clutch points', c1[1], `${K.name(c1[0])}, last 5 minutes, within 5`, { ath: c1[0], odd: c1[1] / 1.8 }); if (c1[1] >= 10) K.badge(c1[1] >= 14 ? 'legendary' : 'epic', 'Ice in the veins', `${K.name(c1[0])} scored ${c1[1]} clutch points.`, { ath: c1[0], v: c1[1] }); }
    const hv = plays.filter(p => p.heave); if (hv.length) K.cut('Heaves', `${hv.filter(p => p.made).length}/${hv.length}`, 'end-of-quarter prayers, both teams', { odd: 2 + hv.filter(p => p.made).length * 6 });
    const dk = plays.filter(p => p.dunk && p.made).length; K.cut('Dunks', dk, 'both teams', { odd: dk / 5 });
    const heat = streak(fgs, p => !p.made); if (heat.n >= 7) K.cut('Consecutive misses, both teams', heat.n, `ending ${heat.last.pl} ${heat.last.c}`, { odd: heat.n / 1.6 });
  }
  // team efficiency from box
  const ts = Object.fromEntries(G.teamStats.map(s => [s.k, s])), pr = (s, side) => String(s?.[side] || '0-0').split('-').map(num);
  for (const [side, t] of [['a', ev.away], ['h', ev.home]]) {
    const [m, a] = pr(ts['fieldGoalsMade-fieldGoalsAttempted'], side), [, fa] = pr(ts['freeThrowsMade-freeThrowsAttempted'], side), or = num(ts.offensiveRebounds?.[side]), to = num(ts.totalTurnovers?.[side] ?? ts.turnovers?.[side]), poss = a + .44 * fa - or + to, pts = num(t.score);
    if (poss > 30) K.cut('Points per 100 possessions', (100 * pts / poss).toFixed(1), `${t.short}, about ${Math.round(poss)} possessions`, { tm: t.id, odd: 2.2 });
    const [t3m, t3a] = pr(ts['threePointFieldGoalsMade-threePointFieldGoalsAttempted'], side); if (t3a >= 20 && t3m / t3a >= .5) K.badge('epic', 'Can\'t miss from deep', `The ${t.short} shot ${t3m}-for-${t3a} on threes.`, { tm: t.id }); if (t3a >= 25 && t3m / t3a <= .2) K.badge('cursed', 'Team-wide brick party', `The ${t.short} shot ${t3m}-for-${t3a} on threes.`, { tm: t.id });
    if (a && pts) K.cut('Points from three', `${Math.round(100 * 3 * t3m / pts)}%`, `${t.short}, share of all points`, { tm: t.id, odd: 1.8 });
  }
  return { plays: plays.filter(p => p.t).map(slim), shots: fgs.filter(p => p.xy).map(p => ({ a: p.a[0], tm: p.tm, m: p.made ? 1 : 0, x: p.xy[0], y: p.xy[1], v: p.three ? 3 : 2, p: p.p, d: p.dist, t: p.t })), charts: { wp: wpSeries(plays), flow: sc.map(p => [p.el, p.hs - p.as]), len: base(reg + 1), pLen: len } };
}
export const slim = p => ({ id: p.id, t: p.t, p: p.p, pl: p.pl, c: p.c, as: p.as, hs: p.hs, sc: p.sc ? 1 : 0, v: p.v, tm: p.tm, a: p.a, r: p.r ?? null, d: p.d ? Math.round(p.d * 1000) / 1000 : 0, wp: p.wp, wall: p.wall });
export function wpSeries(plays) { const a = plays.filter(p => p.wp != null), step = Math.max(1, Math.floor(a.length / 220)); return a.filter((_, i) => i % step === 0 || i === a.length - 1).map(p => [p.el ?? 0, Math.round(p.wp * 1000) / 1000, `${p.pl} ${p.c}`, p.as, p.hs]); }
