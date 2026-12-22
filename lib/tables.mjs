// Season-long stat tables for every player and team, plus the oddball stats computed from them.
import { WEB, SITE3, CORE, SITE, V2, get, tryGet, memoize } from './espn.mjs';
import { num, headshot } from './normalize.mjs';

const SORTS = {
  basketball: [['offensive.points', 250], ['general.rebounds', 150], ['offensive.assists', 120], ['defensive.steals', 100], ['defensive.blocks', 100], ['offensive.threePointFieldGoalsMade', 100], ['offensive.turnovers', 60], ['general.fouls', 60]],
  football: [['passing.passingYards', 90], ['rushing.rushingYards', 130], ['receiving.receivingYards', 200], ['defensive.totalTackles', 200], ['defensive.sacks', 100], ['defensiveInterceptions.interceptions', 60], ['kicking.fieldGoalsMade', 45], ['punting.puntYards', 40], ['returning.kickReturnYards', 40]],
  hockey: [['offensive.points', 400], ['penalties.penaltyMinutes', 100], ['defensive.saves', 80]],
};
// College football only fills in a category when it is asked for by name.
const CFB_CAT = { passing: 'offense:passing', rushing: 'offense:rushing', receiving: 'offense:receiving', defensive: 'defense', defensiveInterceptions: 'defense', returning: 'specialTeams:returning', kicking: 'specialTeams:kicking', punting: 'specialTeams:punting', scoring: 'scoring' };
const trimPlayer = L => j => ({
  season: j.requestedSeason?.year || j.currentSeason?.year, label: j.requestedSeason?.displayName, stype: j.requestedSeason?.type?.type ?? null,
  cats: (j.categories || []).map(c => ({ name: c.name, keys: c.names || [], labels: c.labels || [], names: c.displayNames || [], descs: c.descriptions || [] })),
  rows: (j.athletes || []).map(a => ({ id: String(a.athlete.id), name: a.athlete.displayName, short: a.athlete.shortName, img: a.athlete.headshot?.href || headshot(L, a.athlete.id), pos: a.athlete.position?.abbreviation || '', age: a.athlete.age || null, debut: a.athlete.debutYear || null, tm: a.athlete.teamId ? String(a.athlete.teamId) : null, tmA: a.athlete.teamShortName || '', logo: a.athlete.teamLogos?.[0]?.href || null, color: a.athlete.teams?.[0]?.color || null, flag: a.athlete.flag?.href || null, c: Object.fromEntries((a.categories || []).map(c => [c.name, c.values || []])) })),
});
const RATE = /avg|Pct|Per|avg|ERA|WHIP|OPS|slug|onBase|Rating|QBR|production|Attempted$|scoringAverage|strokes|yardsPerDrive|Efficiency|rangeFactor|percent/i;
const LOW = new Set(['ERA', 'WHIP', 'avgGoalsAgainst', 'scoringAverage', 'strokesPerHole']);

/** One flat table: columns with a stable key, rows with one value per column. */
function flatten(parts, own = true) {
  const cols = [], at = {}, rows = new Map();
  const cats = parts.flatMap(p => p.cats);
  for (const c of cats) c.keys.forEach((k, i) => { const key = c.name + '.' + k; if (key in at) return; at[key] = cols.length; cols.push({ k: key, id: k, l: c.labels[i] || k, n: c.names[i] || c.labels[i] || k, d: c.descs[i] || '', g: c.name, low: LOW.has(k) ? 1 : 0, r: RATE.test(k) ? 1 : 0 }); });
  for (const p of parts) for (const r of p.rows) {
    let row = rows.get(r.id); if (!row) { row = { ...r, v: Array(cols.length).fill(null) }; delete row.c; rows.set(r.id, row); }
    for (const c of p.cats) (r.c[c.name] || []).forEach((v, i) => { const n = at[c.name + '.' + c.keys[i]]; if (n != null && row.v[n] == null && v != null) row.v[n] = v; });
  }
  return { cols, rows: [...rows.values()] };
}

const pct = v => v * 100, safe = (a, b) => b > 0 ? a / b : null;
// [key, label, name, description, formula(g), qualifier(g, maxGames), options]
const ODD = {
  basketball: [
    ['ts', 'TS%', 'True shooting', 'Shooting efficiency counting twos, threes and free throws together.', g => pct(safe(g('points'), 2 * (g('fieldGoalsAttempted') + .44 * g('freeThrowsAttempted')))), g => g('fieldGoalsAttempted') >= 6 * g('gamesPlayed')],
    ['bricks', 'BRICK', 'Bricks per game', 'Missed field goals per game. The league leader in clank.', g => safe(g('fieldGoalsAttempted') - g('fieldGoalsMade'), g('gamesPlayed'))],
    ['stocks', 'STOCK', 'Stocks per game', 'Steals plus blocks per game.', g => safe(g('steals') + g('blocks'), g('gamesPlayed'))],
    ['heave', '3PT%PTS', 'Three-point dependence', 'Share of all points that came from behind the arc.', g => pct(safe(3 * g('threePointFieldGoalsMade'), g('points'))), g => g('points') >= 8 * g('gamesPlayed')],
    ['blackhole', 'BLKHOLE', 'Black hole index', 'Shots taken for every assist. The ball goes in and does not come out.', g => safe(g('fieldGoalsAttempted'), g('assists')), g => g('fieldGoalsAttempted') >= 7 * g('gamesPlayed') && g('assists') > 0],
    ['ato', 'A/TO', 'Assists per turnover', 'How many good passes for each bad one.', g => safe(g('assists'), g('turnovers')), g => g('assists') >= 3 * g('gamesPlayed')],
    ['usage', 'LOAD', 'Ball-dominance load', 'Shots, trips to the line and turnovers used per minute.', g => safe(g('fieldGoalsAttempted') + .44 * g('freeThrowsAttempted') + g('turnovers'), g('minutes')), g => g('minutes') >= 15 * g('gamesPlayed')],
    ['left', 'FTLEFT', 'Points left at the line', 'Total missed free throws.', g => g('freeThrowsAttempted') - g('freeThrowsMade')],
    ['foulmin', 'MIN/PF', 'Minutes per foul', 'How long they can play before hacking somebody.', g => safe(g('minutes'), g('fouls')), g => g('minutes') >= 20 * g('gamesPlayed')],
    ['hack', 'PF/36', 'Hacker rate', 'Fouls per 36 minutes.', g => 36 * safe(g('fouls'), g('minutes')), g => g('minutes') >= 12 * g('gamesPlayed')],
    ['whistle', 'FTR', 'Whistle magnet', 'Free throws attempted per field goal attempted.', g => safe(g('freeThrowsAttempted'), g('fieldGoalsAttempted')), g => g('fieldGoalsAttempted') >= 6 * g('gamesPlayed')],
    ['pointsmin', 'PTS/36', 'Points per 36', 'Scoring rate if everybody played 36 minutes.', g => 36 * safe(g('points'), g('minutes')), g => g('minutes') >= 12 * g('gamesPlayed')],
    ['empty', 'EMPTY', 'Empty calories', 'Points per game minus steals, blocks, rebounds and assists. High means all bucket, nothing else.', g => safe(g('points') - g('rebounds') - g('assists') - g('steals') - g('blocks'), g('gamesPlayed'))],
    ['twos', 'MID+', 'Two-point accuracy', 'Field goal percentage on twos only.', g => pct(safe(g('fieldGoalsMade') - g('threePointFieldGoalsMade'), g('fieldGoalsAttempted') - g('threePointFieldGoalsAttempted'))), g => g('fieldGoalsAttempted') - g('threePointFieldGoalsAttempted') >= 4 * g('gamesPlayed')],
  ],
  football: [
    ['anya', 'ANY/A', 'Adjusted net yards per attempt', 'Passing yards per dropback with touchdowns rewarded, interceptions and sacks punished.', g => safe(g('passingYards') + 20 * g('passingTouchdowns') - 45 * g('interceptions') - g('sackYardsLost'), g('passingAttempts') + g('sacks')), g => g('passingAttempts') >= 12 * g('gamesPlayed')],
    ['pickrate', 'INT%', 'Generosity rate', 'Percent of passes thrown to the other team.', g => pct(safe(g('interceptions'), g('passingAttempts'))), g => g('passingAttempts') >= 12 * g('gamesPlayed')],
    ['tdint', 'TD:INT', 'Touchdowns per pick', 'Passing touchdowns for each interception.', g => safe(g('passingTouchdowns'), Math.max(1, g('interceptions'))), g => g('passingAttempts') >= 12 * g('gamesPlayed')],
    ['checkdown', 'Y/CMP', 'Yards per completion', 'Low means checkdowns, high means bombs.', g => safe(g('passingYards'), g('completions')), g => g('passingAttempts') >= 12 * g('gamesPlayed')],
    ['sackrate', 'SACK%', 'Sack magnet', 'Percent of dropbacks that end on the turf.', g => pct(safe(g('sacks'), g('passingAttempts') + g('sacks'))), g => g('passingAttempts') >= 12 * g('gamesPlayed')],
    ['boom', 'BOOM%', 'Boom rate', 'Percent of carries that go 20+ yards.', g => pct(safe(g('rushingBigPlays'), g('rushingAttempts'))), g => g('rushingAttempts') >= 6 * g('gamesPlayed')],
    ['chains', '1D/RUSH', 'Chain mover', 'Percent of carries that gain a first down.', g => pct(safe(g('rushingFirstDowns'), g('rushingAttempts'))), g => g('rushingAttempts') >= 6 * g('gamesPlayed')],
    ['catch', 'CATCH%', 'Catch rate', 'Percent of targets caught.', g => pct(safe(g('receptions'), g('receivingTargets'))), g => g('receivingTargets') >= 3 * g('gamesPlayed')],
    ['ytgt', 'Y/TGT', 'Yards per target', 'What happens when the ball goes their way.', g => safe(g('receivingYards'), g('receivingTargets')), g => g('receivingTargets') >= 3 * g('gamesPlayed')],
    ['yac', 'YAC/R', 'Yards after catch per catch', 'Catch it, then go.', g => safe(g('receivingYardsAfterCatch'), g('receptions')), g => g('receptions') >= 2 * g('gamesPlayed')],
    ['scrim', 'SCRIM', 'Scrimmage yards', 'Rushing plus receiving.', g => g('rushingYards') + g('receivingYards'), g => g('rushingYards') + g('receivingYards') > 0],
    ['butter', 'FUM/100', 'Butterfingers', 'Fumbles per 100 touches.', g => 100 * safe(g('rushingFumbles') + g('receivingFumbles'), g('rushingAttempts') + g('receptions')), g => g('rushingAttempts') + g('receptions') >= 5 * g('gamesPlayed')],
    ['solo', 'SOLO%', 'Lone wolf', 'Percent of tackles made with no help.', g => pct(safe(g('soloTackles'), g('totalTackles'))), g => g('totalTackles') >= 3 * g('gamesPlayed')],
    ['havoc', 'HAVOC', 'Havoc plays', 'Sacks, tackles for loss, passes broken up, interceptions and forced fumbles.', g => g('sacks', 'defensive') + g('tacklesForLoss') + g('passesDefended') + g('interceptions', 'defensiveinterceptions') + g('fumblesForced'), g => g('totalTackles') > 0],
    ['longk', '50+', 'Bomb squad', 'Field goals made from 50 yards or more.', g => g('fieldGoalsMade50'), g => g('fieldGoalAttempts') > 0],
  ],
  baseball: [
    ['iso', 'ISO', 'Isolated power', 'Slugging minus batting average. Pure pop.', g => g('slugAvg') - g('avg'), g => g('atBats') >= Math.max(30, 2 * g('gamesPlayed', 'batting')), { dp: 3 }],
    ['babip', 'BABIP', 'Batting average on balls in play', 'Average on everything except homers and strikeouts. Partly luck.', g => safe(g('hits', 'batting') - g('homeRuns', 'batting'), g('atBats') - g('strikeouts', 'batting') - g('homeRuns', 'batting')), g => g('atBats') >= Math.max(30, 2 * g('gamesPlayed', 'batting')), { dp: 3 }],
    ['tto', 'TTO%', 'Three true outcomes', 'Percent of trips ending in a homer, walk or strikeout. Nobody else gets involved.', g => pct(safe(g('homeRuns', 'batting') + g('walks', 'batting') + g('strikeouts', 'batting'), g('atBats') + g('walks', 'batting'))), g => g('atBats') >= Math.max(30, 2 * g('gamesPlayed', 'batting'))],
    ['ps', 'P×S', 'Power-speed number', 'Harmonic mean of homers and steals.', g => safe(2 * g('homeRuns', 'batting') * g('stolenBases'), g('homeRuns', 'batting') + g('stolenBases')), g => g('atBats') > 0],
    ['whiff', 'K%', 'Whiff rate', 'Percent of trips that end in a strikeout.', g => pct(safe(g('strikeouts', 'batting'), g('atBats') + g('walks', 'batting'))), g => g('atBats') >= Math.max(30, 2 * g('gamesPlayed', 'batting'))],
    ['abhr', 'AB/HR', 'At-bats per homer', 'Lower is louder.', g => safe(g('atBats'), g('homeRuns', 'batting')), g => g('homeRuns', 'batting') >= 5, { low: 1 }],
    ['hrh', 'HR/H', 'Homer or nothing', 'Percent of hits that leave the yard.', g => pct(safe(g('homeRuns', 'batting'), g('hits', 'batting'))), g => g('atBats') >= Math.max(30, 2 * g('gamesPlayed', 'batting'))],
    ['xbh', 'TB/H', 'Bases per hit', 'Total bases for each hit.', g => safe(g('totalBases'), g('hits', 'batting')), g => g('atBats') >= Math.max(30, 2 * g('gamesPlayed', 'batting')), { dp: 2 }],
    ['kbb', 'K/BB', 'Strikeouts per walk', 'Pitchers: command in one number.', g => safe(g('strikeouts', 'pitching'), Math.max(1, g('walks', 'pitching'))), g => g('innings') >= 20],
    ['fip', 'FIP', 'Fielding independent pitching', 'ERA estimate from only homers, walks and strikeouts.', g => safe(13 * g('homeRuns', 'pitching') + 3 * g('walks', 'pitching') - 2 * g('strikeouts', 'pitching'), g('innings')) + 3.1, g => g('innings') >= 20, { low: 1, dp: 2 }],
    ['luck', 'ERA−FIP', 'Pitching luck', 'ERA minus FIP. Negative means the results beat the process.', g => g('ERA') - (safe(13 * g('homeRuns', 'pitching') + 3 * g('walks', 'pitching') - 2 * g('strikeouts', 'pitching'), g('innings')) + 3.1), g => g('innings') >= 20, { low: 1, dp: 2 }],
    ['gopher', 'HR/9', 'Gopher ball rate', 'Homers allowed per nine innings.', g => 9 * safe(g('homeRuns', 'pitching'), g('innings')), g => g('innings') >= 20, { dp: 2 }],
  ],
  hockey: [
    ['snake', 'S/G', 'Snakebitten', 'Shots needed for each goal.', g => safe(g('shotsTotal'), g('goals')), g => g('goals') >= 2 && g('shotsTotal') >= 30],
    ['selfless', 'A/G', 'Selfless index', 'Assists for each goal.', g => safe(g('assists'), g('goals')), g => g('goals') >= 2 && g('assists') >= 5],
    ['pp', 'PP%', 'Power-play merchant', 'Percent of points scored on the power play.', g => pct(safe(g('powerPlayGoals') + g('powerPlayAssists'), g('points'))), g => g('points') >= 10],
    ['goon', 'PIM/GP', 'Penalty minutes per game', 'Time spent in the box.', g => safe(g('penaltyMinutes'), g('games')), g => g('games') >= 5],
    ['ptg', 'PTS/GP', 'Points per game', 'Goals and assists per game.', g => safe(g('points'), g('games')), g => g('games') >= 5, { dp: 2 }],
    ['clutch', 'GWG%', 'Game-winner share', 'Percent of goals that were the winner.', g => pct(safe(g('gameWinningGoals'), g('goals'))), g => g('goals') >= 5],
    ['volume', 'S/GP', 'Shots per game', 'Trigger happiness.', g => safe(g('shotsTotal'), g('games')), g => g('games') >= 5 && g('shotsTotal') > 0],
    ['robbery', 'SV/GP', 'Saves per game', 'How busy the goalie gets.', g => safe(g('saves'), g('games')), g => g('saves') >= 50],
  ],
  golf: [
    ['paystroke', '$/RD', 'Money per round', 'Dollars earned each time they tee it up.', g => safe(g('amount'), g('roundsPlayed')), g => g('roundsPlayed') >= 12, { dp: 0, money: 1 }],
    ['cutrate', 'CUT%', 'Weekend rate', 'Percent of tournaments where they made the cut.', g => pct(safe(g('cutsMade'), g('tournamentsPlayed'))), g => g('tournamentsPlayed') >= 5],
    ['top10', 'T10%', 'Top-10 rate', 'Percent of starts that end in the top 10.', g => pct(safe(g('topTenFinishes'), g('tournamentsPlayed'))), g => g('tournamentsPlayed') >= 5],
    ['bomb', 'BOMB', 'Bomb and spray', 'Driving distance minus fairways hit. Long and lost.', g => g('yardsPerDrive') - g('driveAccuracyPct'), g => g('yardsPerDrive') > 0],
    ['close', 'WIN/T10', 'Closer rate', 'Percent of top-10s turned into wins.', g => pct(safe(g('wins'), g('topTenFinishes'))), g => g('topTenFinishes') >= 3],
  ],
};
const TEAM_ODD = {
  basketball: [
    ['luck', 'BRICK', 'Bricks per game', 'Missed field goals per game.', g => safe(g('fieldGoalsAttempted') - g('fieldGoalsMade'), g('gamesPlayed'))],
    ['three', '3PT%PTS', 'Three-point dependence', 'Share of points from behind the arc.', g => pct(safe(3 * g('threePointFieldGoalsMade'), g('points')))],
    ['ortg', 'ORTG', 'Points per 100 possessions', 'Offense with pace removed.', g => 100 * safe(g('points'), g('fieldGoalsAttempted') + .44 * g('freeThrowsAttempted') - g('offensiveRebounds') + g('turnovers'))],
    ['pace', 'PACE', 'Possessions per game', 'How fast they play.', g => safe(g('fieldGoalsAttempted') + .44 * g('freeThrowsAttempted') - g('offensiveRebounds') + g('turnovers'), g('gamesPlayed'))],
    ['assisted', 'AST%', 'Ball-sharing', 'Percent of made shots that were assisted.', g => pct(safe(g('assists'), g('fieldGoalsMade')))],
    ['stocks', 'STOCK', 'Stocks per game', 'Steals plus blocks per game.', g => safe(g('steals') + g('blocks'), g('gamesPlayed'))],
    ['left', 'FTLEFT', 'Free points missed per game', 'Missed free throws.', g => safe(g('freeThrowsAttempted') - g('freeThrowsMade'), g('gamesPlayed'))],
  ],
  football: [
    ['yp', 'YD/PT', 'Yards per point', 'Yards needed for each point. Lower means efficient.', g => safe(g('netTotalYards') || g('totalYards'), g('totalPoints')), null, { low: 1 }],
    ['passrate', 'PASS%', 'Pass rate', 'Percent of snaps thrown.', g => pct(safe(g('passingAttempts'), g('passingAttempts') + g('rushingAttempts')))],
    ['flags', 'FLAG/G', 'Flags per game', 'Penalties per game.', g => safe(g('totalPenalties'), g('gamesPlayed'))],
    ['gamble', '4TH/G', 'Riverboat rate', 'Fourth-down attempts per game.', g => safe(g('fourthDownAttempts'), g('gamesPlayed'))],
    ['give', 'GIVE/G', 'Giveaways per game', 'Turnovers handed over.', g => safe(g('totalGiveaways'), g('gamesPlayed'))],
    ['punt', 'PUNT/G', 'Punts per game', 'Surrenders per game.', g => safe(g('punts'), g('gamesPlayed'))],
  ],
  baseball: [
    ['iso', 'ISO', 'Isolated power', 'Slugging minus average.', g => g('slugAvg') - g('avg'), null, { dp: 3 }],
    ['rh', 'R/H', 'Runs per hit', 'Turning hits into runs.', g => safe(g('runs'), g('hits', 'batting')), null, { dp: 2 }],
    ['hrr', 'HR%R', 'Homer reliance', 'Homers for every 100 runs.', g => pct(safe(g('homeRuns', 'batting'), g('runs')))],
    ['whiff', 'K/G', 'Strikeouts per game', 'Batters fanned per game.', g => safe(g('strikeouts', 'batting'), g('gamesPlayed', 'batting'))],
    ['dbl', 'K/BB', 'Staff strikeouts per walk', 'Pitching command.', g => safe(g('strikeouts', 'pitching'), g('walks', 'pitching')), null, { dp: 2 }],
  ],
  hockey: [
    ['pdo', 'PDO', 'PDO', 'Shooting percent plus save percent. Far from 100 usually means luck.', g => { const s = g('shootingPct'), v = g('savePct'); return (s > 1 ? s : s * 100) + (v > 1 ? v : v * 100); }],
    ['shots', 'S/GP', 'Shots per game', 'Volume.', g => safe(g('shotsTotal'), g('games'))],
    ['siege', 'SA/GP', 'Shots faced per game', 'Time under siege.', g => safe(g('shotsAgainst'), g('games'))],
    ['goon', 'PIM/GP', 'Penalty minutes per game', 'Discipline, or not.', g => safe(g('penaltyMinutes'), g('games'))],
    ['ppshare', 'PP%G', 'Power-play reliance', 'Percent of goals on the power play.', g => pct(safe(g('powerPlayGoals'), g('goals')))],
  ],
};
export function addOdd(t, defs = []) {
  const at = {}; t.cols.forEach((c, i) => { at[c.k] = i; if (!(c.id in at)) at[c.id] = i; });
  const out = defs.map(([k, l, n, d, f, q, o = {}]) => ({ col: { k: 'odd.' + k, id: k, l, n, d, g: 'odd', low: o.low || 0, r: 1, dp: o.dp ?? 1, money: o.money || 0 }, f, q }));
  const gp = r => num(r.v[at.gamesPlayed] ?? r.v[at.games] ?? 0), max = Math.max(1, ...t.rows.map(gp));
  for (const r of t.rows) { const g = (k, cat) => { const i = cat ? at[cat + '.' + k] : at[k]; if (i != null) return num(r.v[i]); const a = at['avg' + k[0].toUpperCase() + k.slice(1)]; return a != null ? num(r.v[a]) * gp(r) : 0; }; const vals = out.map(({ f, q }) => { try { if (gp(r) && gp(r) < Math.min(max * .35, 20)) return null; if (q && !q(g, max)) return null; const v = f(g); return Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null; } catch { return null; } }); r.v = [...vals, ...r.v]; }
  t.cols = [...out.map(o => o.col), ...t.cols];
  // Drop columns nobody has a value for.
  const keep = t.cols.map((_, i) => t.rows.some(r => r.v[i] != null && r.v[i] !== 0)); t.cols = t.cols.filter((_, i) => keep[i]); for (const r of t.rows) r.v = r.v.filter((_, i) => keep[i]); return t;
}

export function playerTable(L, season, stype = 2) {
  return memoize(`pt|${L.key}|${season || ''}|${stype}`, season ? 21600 : 600, async () => {
    const base = `${WEB}${L.path}/statistics/byathlete?`, S = season ? `&season=${season}&seasontype=${stype}` : '', pick = trimPlayer(L); let parts;
    if (L.sport === 'baseball') parts = await Promise.all(['batting', 'pitching', 'fielding'].map(c => tryGet(`${base}limit=${c === 'fielding' ? 200 : 400}&category=${c}&isqualified=false&sort=${c}.${c === 'pitching' ? 'innings' : c === 'batting' ? 'atBats' : 'gamesPlayed'}:desc${S || `&season=${new Date().getFullYear()}&seasontype=2`}`, 600, { pick })));
    else if (L.sport === 'golf') parts = await Promise.all([1, 2].map(p => tryGet(`${base}limit=125&page=${p}${S}`, 600, { pick })));
    else parts = await Promise.all((SORTS[L.sport] || []).map(([s, n]) => tryGet(`${base}limit=${n}&isqualified=false&sort=${s}:desc${L.key === 'cfb' ? `&category=${CFB_CAT[s.split('.')[0]]}` : ''}${S}`, 600, { pick })));
    parts = parts.filter(p => p?.rows?.length); if (!parts.length) return { cols: [], rows: [], season };
    const t = addOdd(flatten(parts), ODD[L.sport]); return { ...t, season: parts[0].season, label: parts[0].label };
  });
}
export function teamTable(L, season, stype = 2) {
  return memoize(`tt|${L.key}|${season || ''}|${stype}`, season ? 21600 : 600, async () => {
    const j = await get(`${WEB}${L.path}/statistics/byteam?limit=400${season ? `&season=${season}&seasontype=${stype}` : ''}`, 600);
    const own = [], opp = []; const seen = {}; const metas = {};
    (j.categories || []).forEach(c => { if (c.names) metas[c.name] ||= c; });
    const cats = Object.values(metas).map(c => ({ name: c.name, keys: c.names, labels: c.labels || [], names: c.displayNames || [], descs: c.descriptions || [] }));
    const oppCats = cats.filter(c => c.name !== 'differential').map(c => ({ ...c, name: 'opp_' + c.name, labels: c.labels.map(l => 'Opp ' + l), names: c.names.map(n => 'Opponent ' + n) }));
    const rows = (j.teams || []).map(t => { const c = {}; for (const x of t.categories || []) { const o = /^opp/i.test(x.displayName || '') || (x.splitId != null && String(x.splitId) === '900') || x.name in c; const k = o ? 'opp_' + x.name : x.name; if (!(k in c)) c[k] = x.values || []; } return { id: String(t.team.id), name: t.team.displayName, short: t.team.shortDisplayName, img: t.team.logos?.[0]?.href || null, tmA: t.team.abbreviation, c }; });
    const hasOpp = rows.some(r => Object.keys(r.c).some(k => k.startsWith('opp_')));
    const t = addOdd(flatten([{ cats: hasOpp ? [...cats, ...oppCats] : cats, rows }]), TEAM_ODD[L.sport]);
    return { ...t, season: j.requestedSeason?.year, label: j.requestedSeason?.displayName };
  });
}
/** Abbreviation and logo for every team in a standings feed. */
const crests = j => { const out = {}, walk = n => { (n.standings?.entries || []).forEach(({ team: t }) => { if (t) out[t.id] = { a: t.abbreviation, l: t.logos?.[0]?.href }; }); (n.children || []).forEach(walk); }; walk(j); return out; };
/** Leagues without full tables (soccer, LPGA): build one from category leader lists. */
export function leaderTable(L, season) {
  return memoize(`lt|${L.key}|${season || ''}`, 1800, async () => {
    const [sport, lg] = L.path.split('/'); let cats = [], yr = season;
    if (sport === 'soccer') {
      if (!yr) { const sb = await tryGet(`${SITE}${L.path}/scoreboard`, 60); yr = sb?.leagues?.[0]?.season?.year || new Date().getFullYear(); }
      const j = await tryGet(`${CORE}${sport}/leagues/${lg}/seasons/${yr}/types/1/leaders?limit=50`, 1800); cats = (j?.categories || []).filter(c => !/^(goals|assists)$/.test(c.name));
      const ids = [...new Set(cats.flatMap(c => c.leaders.map(l => l.athlete?.$ref?.match(/athletes\/(\d+)/)?.[1])).filter(Boolean))].slice(0, 260);
      const tids = new Map(); cats.forEach(c => c.leaders.forEach(l => { const a = l.athlete?.$ref?.match(/athletes\/(\d+)/)?.[1], t = l.team?.$ref?.match(/teams\/(\d+)/)?.[1]; if (a && t) tids.set(a, t); }));
      const [ppl, teams] = await Promise.all([Promise.all(ids.map(id => tryGet(`${CORE}soccer/athletes/${id}`, 86400, { lane: 'bulk', pick: a => ({ id, name: a.displayName, short: a.shortName, pos: a.position?.abbreviation || '', flag: a.flag?.href || null }) }))), tryGet(`${V2}${L.path}/standings`, 86400, { key: `crests:${L.key}`, pick: crests })]);
      const P = Object.fromEntries(ppl.filter(Boolean).map(p => [p.id, p]));
      return shape(cats.map(c => ({ k: c.name, n: c.displayName, l: c.abbreviation || c.shortDisplayName, list: c.leaders.map(l => { const id = l.athlete?.$ref?.match(/athletes\/(\d+)/)?.[1]; const t = tids.get(id); return P[id] && { ...P[id], tm: t, tmA: teams?.[t]?.a || '', logo: teams?.[t]?.l || null, v: l.value }; }).filter(Boolean) })), yr);
    }
    const j = await tryGet(`${SITE3}${L.path}/leaders?limit=${L.sport === 'golf' ? 15 : 50}${yr ? `&season=${yr}` : ''}`, 1800);
    return shape((j?.leaders?.categories || []).map(c => ({ k: c.name, n: c.displayName, l: c.abbreviation || c.shortDisplayName, list: (c.leaders || []).filter(l => l.athlete && num(l.value)).map(l => ({ id: String(l.athlete.id), name: l.athlete.displayName, short: l.athlete.shortName, img: l.athlete.headshot?.href || headshot(L, l.athlete.id), flag: l.athlete.flag?.href || null, tm: l.team?.id || null, tmA: l.team?.abbreviation || '', logo: l.team?.logos?.[0]?.href || null, pos: '', v: l.value })) })), j?.requestedSeason?.year || yr);
  });
}
function shape(cats, season) {
  cats = cats.filter(c => c.list.length); const rows = new Map(); cats.forEach((c, i) => c.list.forEach(({ v, ...p }) => { let r = rows.get(p.id); if (!r) rows.set(p.id, r = { ...p, v: Array(cats.length).fill(null) }); r.v[i] = v; }));
  return { cols: cats.map(c => ({ k: 'lead.' + c.k, id: c.k, l: c.l || c.n, n: c.n, d: '', g: 'leaders', low: LOW.has(c.k) ? 1 : 0, r: RATE.test(c.k) ? 1 : 0 })), rows: [...rows.values()], season };
}
export const tableFor = (L, kind, season) => kind === 'team' ? teamTable(L, season) : L.table ? playerTable(L, season) : leaderTable(L, season);
