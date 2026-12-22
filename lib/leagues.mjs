// Every league the app covers. `sport` picks the analyzer, `kind` picks the screen layout.
const L = (key, short, name, path, sport, kind, extra = {}) => ({ key, short, name, path, sport, kind, ...extra });
const logo = s => `https://a.espncdn.com/i/teamlogos/leagues/500/${s}.png`;

export const LEAGUES = [
  L('nba', 'NBA', 'NBA', 'basketball/nba', 'basketball', 'team', { major: 1, table: 1, teamTable: 1, career: 1, periods: [4, 720], logo: logo('nba') }),
  L('nfl', 'NFL', 'NFL', 'football/nfl', 'football', 'team', { major: 1, table: 1, teamTable: 1, career: 1, periods: [4, 900], logo: logo('nfl') }),
  L('cbb', 'CBB', "Men's College Basketball", 'basketball/mens-college-basketball', 'basketball', 'team', { major: 1, college: 1, table: 1, teamTable: 1, career: 1, periods: [2, 1200], q: 'groups=50&limit=400', polls: 1 }),
  L('cfb', 'CFB', 'College Football', 'football/college-football', 'football', 'team', { major: 1, college: 1, table: 1, teamTable: 1, career: 1, periods: [4, 900], q: 'groups=80&limit=400', polls: 1 }),
  L('wcbb', 'WCBB', "Women's College Basketball", 'basketball/womens-college-basketball', 'basketball', 'team', { major: 1, college: 1, table: 1, teamTable: 1, career: 1, periods: [4, 600], q: 'groups=50&limit=400', polls: 1 }),
  L('wnba', 'WNBA', 'WNBA', 'basketball/wnba', 'basketball', 'team', { major: 1, table: 1, teamTable: 1, career: 1, periods: [4, 600], logo: logo('wnba') }),
  L('mlb', 'MLB', 'MLB', 'baseball/mlb', 'baseball', 'team', { major: 1, table: 1, teamTable: 1, career: 1, logo: logo('mlb') }),
  L('nhl', 'NHL', 'NHL', 'hockey/nhl', 'hockey', 'team', { major: 1, table: 1, teamTable: 1, career: 1, periods: [3, 1200], logo: logo('nhl') }),
  L('pga', 'PGA', 'PGA Tour', 'golf/pga', 'golf', 'golf', { major: 1, table: 1, shots: 'golf' }),
  L('f1', 'F1', 'Formula 1', 'racing/f1', 'racing', 'race', { major: 1, shots: 'f1' }),
  L('epl', 'EPL', 'Premier League', 'soccer/eng.1', 'soccer', 'team', { major: 1, leaders: 1 }),
  L('ucl', 'UCL', 'Champions League', 'soccer/uefa.champions', 'soccer', 'team', { major: 1, leaders: 1 }),
  L('ufc', 'UFC', 'UFC', 'mma/ufc', 'mma', 'mma', { major: 1, rankings: 1, shots: 'mma' }),
  L('atp', 'ATP', 'ATP Tennis', 'tennis/atp', 'tennis', 'tennis', { major: 1, rankings: 1, shots: 'tennis' }),
  L('wta', 'WTA', 'WTA Tennis', 'tennis/wta', 'tennis', 'tennis', { major: 1, rankings: 1, shots: 'tennis' }),
  L('mls', 'MLS', 'MLS', 'soccer/usa.1', 'soccer', 'team', { leaders: 1 }),
  L('nwsl', 'NWSL', 'NWSL', 'soccer/usa.nwsl', 'soccer', 'team', { leaders: 1 }),
  L('laliga', 'La Liga', 'La Liga', 'soccer/esp.1', 'soccer', 'team', { leaders: 1 }),
  L('bund', 'Bundesliga', 'Bundesliga', 'soccer/ger.1', 'soccer', 'team', { leaders: 1 }),
  L('seriea', 'Serie A', 'Serie A', 'soccer/ita.1', 'soccer', 'team', { leaders: 1 }),
  L('ligue1', 'Ligue 1', 'Ligue 1', 'soccer/fra.1', 'soccer', 'team', { leaders: 1 }),
  L('wc', 'World Cup', 'FIFA World Cup', 'soccer/fifa.world', 'soccer', 'team', { leaders: 1 }),
  L('lpga', 'LPGA', 'LPGA Tour', 'golf/lpga', 'golf', 'golf', { shots: 'golf' }),
  L('liv', 'LIV', 'LIV Golf', 'golf/liv', 'golf', 'golf', { shots: 'golf' }),
  L('nascar', 'NASCAR', 'NASCAR Cup', 'racing/nascar-premier', 'racing', 'race', { shots: 'nascar' }),
  L('indy', 'IndyCar', 'IndyCar', 'racing/irl', 'racing', 'race', { shots: 'rpm' }),
];
export const byKey = Object.fromEntries(LEAGUES.map(l => [l.key, l]));
export const byPath = Object.fromEntries(LEAGUES.map(l => [l.path, l]));
