import { streak, rowsOf, ord } from '../analyze.mjs';
import { num } from '../normalize.mjs';
import { slim } from './basketball.mjs';

const HIT = { single: 1, 'bunt-single': 1, double: 2, 'ground-rule-double': 2, triple: 3, 'home-run': 4 };
export function baseball(L, G, K, { other, tn, final }) {
  const { ev, wp } = G, H = ev.home.id, A = ev.away.id, raw = G.raw.plays || [], plays = [], ab = {}, batters = {}, pitchers = {}, pitches = [];
  let last = null, n = 0;
  const who = (p, t) => { const x = p.participants?.find(q => q.type === t)?.athlete?.id; return x ? String(x) : null; };
  for (const p of raw) {
    const ty = p.type?.type || '', inn = p.period?.number || 1, half = p.period?.type === 'Bottom' ? 'Bot' : 'Top', alt = (p.alternativeType?.type || ty), text = p.text || '';
    const w = wp.get(String(p.id)); const bat = who(p, 'batter'), pit = who(p, 'pitcher');
    if (p.atBatId && p.summaryType === 'P') { const a = ab[p.atBatId] ||= { n: 0, foul: 0, bat, pit, inn, half }; a.n++; if (/foul-ball|bunted-foul/.test(ty)) a.foul++; if (p.pitchVelocity) pitches.push({ v: p.pitchVelocity, k: p.pitchType?.text || 'pitch', pit, inn, half }); }
    if (ty !== 'play-result') continue; n++;
    const d = w != null && last != null ? w - last : 0; if (w != null) last = w;
    const x = { id: String(p.id), t: text, ty: p.alternativeType?.text || '', p: inn, pl: `${half} ${ord(inn)}`, c: `${p.outs ?? 0} out`, el: n, as: p.awayScore, hs: p.homeScore, sc: !!p.scoringPlay, v: p.scoreValue || 0, tm: half === 'Top' ? A : H, a: [bat, pit].filter(Boolean), wp: w ?? null, d, wall: p.wallclock || null, alt, inn, half, bat, pit, ab: p.atBatId, hit: p.hitCoordinate || null };
    x.batter = /strike-|single|double|triple|home-run|out$|out-|walk|hit-by|choice|error|sacrifice|play|interference|^ball/.test(alt) && !/stolen|caught|wild|passed|lineup|pick|balk/.test(alt) && !/ (stole|caught stealing|picked off|to (second|third|home) on wild)/.test(text);
    x.k = /struck out/i.test(text); x.hr = alt === 'home-run' || / homered/.test(text); x.h = HIT[alt] || (/ (singled|doubled|tripled|homered)/.test(text) ? { s: 1, d: 2, t: 3, h: 4 }[text.match(/ (s|d|t|h)(?:ingled|oubled|ripled|omered)/)?.[1]] : 0) || 0;
    x.out = x.k || / (grounded|flied|lined|popped|fouled) (out|into)|sacrificed|hit sacrifice|fouled out|into double play/i.test(text);
    let b = 0; if (x.hr) b += 2.5 + (x.v >= 4 ? 2 : 0); else if (x.h >= 2) b += .8; if (x.k) b += .3; if (/double play/i.test(text)) b += 1; if (/triple play/i.test(text)) b += 5; if (/stole/.test(text)) b += .6; if (x.v) b += .4; x.r = K.playScore(d, b);
    plays.push(x); if (x.batter && bat) (batters[bat] ||= []).push(x); if (x.batter && pit) (pitchers[pit] ||= []).push(x);
  }
  const score = {};
  for (const r of rowsOf(G, /batting/)) {
    const h = r.get('hits'), abn = r.get('atBats'), hr = r.get('homeRuns'), rbi = r.get('RBIs'), run = r.get('runs'), bb = r.get('walks'), k = r.get('strikeouts'), pt = r.get('pitches'), nme = K.name(r.id), o = { ath: r.id }, mine = batters[r.id] || [], tb = mine.reduce((a, p) => a + (p.h || 0), 0) || h + hr * 3;
    score[r.id] = Math.max(score[r.id] ?? -99, tb * 1.5 + rbi + run + bb * .9 - k * .6 - (abn - h) * .15);
    if (hr >= 4) K.badge('legendary', '4-homer game', `${nme} hit four home runs. It has happened about 20 times in MLB history.`, o); else if (hr === 3) K.badge('epic', '3-homer game', `${nme} went deep three times.`, o); else if (hr === 2) K.badge('rare', 'Two-homer game', `${nme} went deep twice.`, o);
    if (h >= 6) K.badge('legendary', `${h}-hit game`, `${nme} went ${h}-for-${abn}.`, o); else if (h === 5) K.badge('epic', '5-hit game', `${nme} went 5-for-${abn}.`, o); else if (h === 4) K.badge('rare', '4-hit game', `${nme} went 4-for-${abn}.`, o);
    const kinds = new Set(mine.map(p => p.h).filter(Boolean)); if (kinds.size === 4) K.badge('legendary', 'Hit for the cycle', `${nme}: single, double, triple, homer.`, o); else if (kinds.size === 3 && h >= 3) K.badge('common', `A ${['', 'single', 'double', 'triple', 'homer'][[1, 2, 3, 4].find(x => !kinds.has(x))]} short`, `${nme} was one hit from the cycle.`, o);
    if (rbi >= 7) K.badge('legendary', `${rbi} RBI`, `${nme} drove in ${rbi}.`, o); else if (rbi >= 5) K.badge('epic', `${rbi} RBI`, `${nme} drove in ${rbi}.`, o);
    if (k >= 5) K.badge('cursed', 'Platinum sombrero', `${nme} struck out ${k} times.`, o); else if (k === 4) K.badge('cursed', 'Golden sombrero', `${nme} struck out four times.`, o); if (abn >= 6 && !h) K.badge('cursed', `0-for-${abn}`, `${nme} went hitless in ${abn} at-bats.`, o); if (bb >= 4) K.badge('rare', 'Taking the walk', `${nme} walked ${bb} times.`, o); if (pt >= 32) K.badge('rare', 'Pitch count assassin', `${nme} saw ${pt} pitches.`, o);
  }
  const staff = { [H]: [], [A]: [] };
  for (const r of rowsOf(G, /pitching/)) {
    const ipS = r.raw('fullInnings.partInnings') || '0.0', [f, pt] = String(ipS).split('.').map(num), outs = f * 3 + (pt || 0), h = r.get('hits'), er = r.get('earnedRuns'), run = r.get('runs'), bb = r.get('walks'), k = r.get('strikeouts'), hr = r.get('homeRuns'), pc = r.get('pitches') || r.pair('pitches-strikes')[0], nme = K.name(r.id), o = { ath: r.id };
    staff[r.tm]?.push({ outs, h, bb, run, id: r.id }); const gs = 50 + outs + 2 * Math.max(0, f - 4) + k - 2 * h - 4 * er - 2 * (run - er) - bb; if (outs) { K.rate(r.id, outs >= 9 ? gs : 50 + (gs - 50) * 1.6, 52, 14); if (outs >= 12) K.cut('Game Score', Math.round(gs), `${nme}, Bill James formula`, { ath: r.id, odd: gs / 25 }); }
    if (k >= 15) K.badge('legendary', `${k} strikeouts`, `${nme} fanned ${k}.`, o); else if (k >= 12) K.badge('epic', `${k} strikeouts`, `${nme} fanned ${k}.`, o); else if (k >= 10) K.badge('rare', 'Double-digit Ks', `${nme} fanned ${k}.`, o);
    if (outs >= 27 && !run && pc < 100) K.badge('legendary', 'The Maddux', `${nme}: complete-game shutout on ${pc} pitches.`, o); else if (outs >= 27) K.badge('epic', 'Complete game', `${nme} finished what they started.`, o);
    if (outs >= 18 && h <= 1) K.badge('epic', 'Untouchable', `${nme} allowed ${h} hit${h === 1 ? '' : 's'} in ${ipS}.`, o); if (run >= 8) K.badge('cursed', 'Wear it', `${nme} allowed ${run} runs.`, o); if (hr >= 4) K.badge('cursed', 'Launch pad', `${nme} gave up ${hr} homers.`, o); if (!outs && run >= 3) K.badge('cursed', 'Infinite ERA', `${nme} allowed ${run} runs without getting an out.`, o); if (bb >= 6) K.badge('cursed', 'Where\'s the zone?', `${nme} walked ${bb}.`, o);
    const seq = pitchers[r.id] || [], ret = streak(seq, p => p.out), ks = streak(seq, p => p.k); if (ret.n >= 12) K.badge(ret.n >= 21 ? 'legendary' : ret.n >= 16 ? 'epic' : 'rare', `Retired ${ret.n} straight`, `${nme} set down ${ret.n} batters in a row.`, { ...o, key: 'ret' + r.id, v: ret.n, play: ret.last }); if (ks.n >= 5) K.badge(ks.n >= 8 ? 'legendary' : 'epic', `${ks.n} straight strikeouts`, `${nme} struck out ${ks.n} in a row.`, { ...o, key: 'ks' + r.id, v: ks.n, play: ks.last }); if (ret.n >= 6) K.cut('Batters retired in a row', ret.n, nme, { ath: r.id, odd: ret.n / 4 });
    const byInn = {}; for (const p of seq) (byInn[p.inn] ||= []).push(p); for (const [i, l] of Object.entries(byInn)) if (l.length === 3 && l.every(p => p.k)) { const t = l.reduce((a, p) => a + (ab[p.ab]?.n || 0), 0); if (t === 9) K.badge('legendary', 'Immaculate inning', `${nme} struck out the side on nine pitches in the ${ord(+i)}.`, { ...o, play: l[2] }); else if (t && t <= 11) K.badge('rare', 'Struck out the side', `${nme} needed ${t} pitches in the ${ord(+i)}.`, { ...o, play: l[2], key: 'sos' + r.id + i }); }
  }
  for (const [id, v] of Object.entries(score)) if (!(id in K.perf) || v > 6) K.rate(id, v, 3.6, 2.9);
  for (const t of [H, A]) { const s = staff[t], outs = s.reduce((a, p) => a + p.outs, 0), h = s.reduce((a, p) => a + p.h, 0), bb = s.reduce((a, p) => a + p.bb, 0); if (outs >= 24 && !h) { if (final) K.badge('legendary', !bb && s.length === 1 ? 'Perfect game' : s.length > 1 ? 'Combined no-hitter' : 'No-hitter', `The ${tn(other(t))} never got a hit.`, { tm: t, ath: s.length === 1 ? s[0].id : null }); } else if (outs >= 18 && !h && !final) K.badge('epic', 'No-hitter alert', `The ${tn(t)} have not allowed a hit through ${Math.floor(outs / 3)}.`, { tm: t }); }
  // ---- cuts ----
  const hrs = plays.filter(p => p.hr).map(p => ({ ...p, ft: +(p.t.match(/\((\d+) feet/)?.[1] || 0) })).sort((a, b) => b.ft - a.ft);
  if (hrs[0]?.ft) { K.cut('Longest homer', `${hrs[0].ft} ft`, K.name(hrs[0].bat), { ath: hrs[0].bat, odd: (hrs[0].ft - 330) / 20 }); if (hrs[0].ft >= 460) K.badge('legendary', `${hrs[0].ft}-foot homer`, `${K.name(hrs[0].bat)} sent one into orbit.`, { ath: hrs[0].bat, play: hrs[0] }); else if (hrs[0].ft >= 440) K.badge('epic', `${hrs[0].ft}-foot homer`, `${K.name(hrs[0].bat)} crushed it.`, { ath: hrs[0].bat, play: hrs[0] }); const s = hrs.filter(p => p.ft).at(-1); if (s.ft <= 345) K.cut('Cheapest homer', `${s.ft} ft`, K.name(s.bat), { ath: s.bat, odd: 5 }); }
  for (const p of hrs) if (p.v >= 4) K.badge('epic', 'Grand slam', `${K.name(p.bat)} cleared the bases.`, { ath: p.bat, play: p });
  for (const p of plays) if (/triple play/i.test(p.t)) K.badge('legendary', 'Triple play', p.t, { tm: other(p.tm), play: p });
  const lastSc = plays.filter(p => p.sc).at(-1); if (final && lastSc && lastSc.half === 'Bot' && lastSc.inn >= 9 && ev.home.win && lastSc === plays.filter(p => p.batter || p.sc).at(-1)) K.badge('legendary', lastSc.hr ? 'Walk-off homer' : 'Walk-off', lastSc.t, { ath: lastSc.bat, tm: H, play: lastSc });
  if (pitches.length) { const f = pitches.reduce((a, b) => b.v > a.v ? b : a), s = pitches.reduce((a, b) => b.v < a.v ? b : a); K.cut('Fastest pitch', `${f.v} mph`, `${K.name(f.pit)}, ${f.k.toLowerCase()}`, { ath: f.pit, odd: (f.v - 90) / 2.4 }); K.cut('Slowest pitch', `${s.v} mph`, `${K.name(s.pit)}, ${s.k.toLowerCase()}`, { ath: s.pit, odd: (85 - s.v) / 5 }); if (f.v >= 102) K.badge('epic', `${f.v} mph heat`, `${K.name(f.pit)} lit up the gun.`, { ath: f.pit }); if (s.v <= 55) K.badge('rare', 'Eephus', `${K.name(s.pit)} floated one in at ${s.v} mph.`, { ath: s.pit }); }
  const abs = Object.values(ab), la = abs.sort((a, b) => b.n - a.n)[0], fl = abs.slice().sort((a, b) => b.foul - a.foul)[0];
  if (la) { K.cut('Longest at-bat', `${la.n} pitches`, `${K.name(la.bat)} vs. ${K.name(la.pit)}`, { ath: la.bat, odd: la.n / 3 }); if (la.n >= 12) K.badge(la.n >= 15 ? 'legendary' : 'epic', `${la.n}-pitch at-bat`, `${K.name(la.bat)} would not go away against ${K.name(la.pit)}.`, { ath: la.bat, v: la.n }); }
  if (fl?.foul >= 4) K.cut('Most fouls in one at-bat', fl.foul, K.name(fl.bat), { ath: fl.bat, odd: fl.foul / 2 });
  const one = abs.filter(a => a.n === 1).length; if (abs.length) K.cut('First-pitch outcomes', one, 'at-bats that lasted one pitch', { odd: 1.5 });
  const bt = plays.filter(p => p.batter); const kr = streak(bt, p => p.k); if (kr.n >= 4) K.cut('Strikeouts in a row, any pitcher', kr.n, `ending ${kr.last.pl}`, { odd: kr.n / 1.5 });
  for (const t of [A, H]) { const s = bt.filter(p => p.tm === t); const sl = streak(s, p => !p.h && p.alt !== 'walk'); if (sl.n >= 8) K.cut('Hitless stretch', `${sl.n} batters`, tn(t), { tm: t, odd: sl.n / 5 }); const e = G.teamStats.find(x => x.k === 'errors'); if (e) { const v = num(t === H ? e.h : e.a); if (v >= 4) K.badge('cursed', 'Bad news gloves', `The ${tn(t)} made ${v} errors.`, { tm: t }); } }
  const inn = Math.max(0, ...plays.map(p => p.inn)); if (inn >= 13) K.badge('epic', 'Free baseball', `This one went ${inn} innings.`, { key: 'extras', v: inn });
  return { plays: plays.filter(p => p.t && p.alt !== 'lineup-change').map(slim), shots: plays.filter(p => p.hit && p.bat).map(p => ({ a: p.bat, tm: p.tm, m: p.h ? 1 : 0, x: p.hit.x, y: p.hit.y, v: p.h, p: p.inn, t: p.t })), charts: { wp: plays.filter(p => p.wp != null).map(p => [p.el, p.wp, p.pl, p.as, p.hs]), len: n, innings: 1 } };
}
