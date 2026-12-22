// The achievement rules, on made-up games so the right answer is known. Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, streak } from '../lib/analyze.mjs';
import { careerBadges } from '../lib/careers.mjs';
import { byKey } from '../lib/leagues.mjs';

const P = (i, made, o = {}) => ({ id: String(i), text: `Al Brick ${made ? 'makes' : 'misses'} 20-foot jumper`, type: { text: 'Jump Shot' }, period: { number: 1 + Math.floor(i / 30) }, clock: { displayValue: `${11 - Math.floor((i % 30) / 3)}:${String(59 - (i % 3) * 20).padStart(2, '0')}` }, shootingPlay: true, scoringPlay: made, scoreValue: made ? 2 : 0, homeScore: 0, awayScore: 0, team: { id: '1' }, participants: [{ athlete: { id: '7' } }], ...o });
const hoops = (outcomes, state = 'post') => ({
  ev: { id: 'x', state, home: { id: '1', short: 'Homers', abbr: 'HOM', score: '0' }, away: { id: '2', short: 'Roadies', abbr: 'RD', score: '0' } },
  ath: { 7: { id: '7', name: 'Al Brick', tm: '1' } }, box: [], teamStats: [], wp: new Map(), raw: { plays: outcomes.map((m, i) => P(i, m)) },
});
const has = (r, title) => r.badges.find(b => b.title === title);

test('12 straight misses is a cursed badge with the right player and count', () => {
  const r = analyze(byKey.nba, hoops([true, ...Array(12).fill(false), true])), b = has(r, '12 straight misses');
  assert.ok(b); assert.equal(b.tier, 'cursed'); assert.equal(b.ath, '7'); assert.equal(b.v, 12);
});
test('a make breaks the streak', () => {
  const r = analyze(byKey.nba, hoops([...Array(7).fill(false), true, ...Array(5).fill(false)]));
  assert.ok(has(r, '7 straight misses')); assert.ok(!has(r, '12 straight misses'));
});
test('a live streak says it is still going', () => {
  assert.match(has(analyze(byKey.nba, hoops([true, ...Array(8).fill(false)], 'in')), '8 straight misses').desc, /counting/);
  assert.doesNotMatch(has(analyze(byKey.nba, hoops([true, ...Array(8).fill(false)])), '8 straight misses').desc, /counting/);
});
test('free throws do not count as missed shots', () => {
  const g = hoops(Array(5).fill(false)); g.raw.plays.push(...[5, 6, 7].map(i => P(i, false, { type: { text: 'Free Throw - 1 of 2' }, text: 'Al Brick misses free throw 1 of 2' })));
  assert.ok(!analyze(byKey.nba, g).badges.some(b => /straight misses/.test(b.title)));
});
test('a missed heave is not charged to the shooter', () => {
  const g = hoops(Array(5).fill(false)); g.raw.plays.push(P(5, false, { type: { text: 'Heave Jump Shot' }, text: 'Al Brick misses heave jump shot' }));
  assert.ok(!analyze(byKey.nba, g).badges.some(b => /straight misses/.test(b.title)));
});
test('streak counts the longest run, not the latest', () => { const s = streak([1, 1, 1, 0, 1], x => x); assert.equal(s.n, 3); assert.equal(s.active, false); });

const rbi = (before, tonight) => careerBadges(byKey.mlb, { car: { rbi: before }, names: [], before: [], gp: 0 }, '7', 'Al Brick', k => k === 'RBIs' ? String(tonight) : undefined);
test('1,000th career RBI fires the night it is crossed, and only then', () => {
  for (const [a, n, want] of [[999, 1, true], [997, 4, true], [998, 1, false], [1000, 2, false], [999, 0, false]]) assert.equal(rbi(a, n).some(b => b.title === '1,000th career RBI'), want, `${a} + ${n}`);
  const b = rbi(997, 4)[0]; assert.equal(b.tier, 'epic'); assert.match(b.desc, /1,001 career RBI/);
});
test('postseason stats never move a regular-season career total', () => assert.equal(careerBadges(byKey.mlb, { car: { rbi: 999 }, names: [], before: [], gp: 0 }, '7', 'Al', k => k === 'RBIs' ? '3' : undefined, { reg: false }).length, 0));
test('game-to-game streaks include tonight', () => {
  const p = { car: {}, names: ['points'], before: Array.from({ length: 5 }, () => ({ v: ['24'] })), gp: 5 }, b = careerBadges(byKey.nba, p, '7', 'Al', k => k === 'points' ? '21' : undefined);
  assert.ok(b.some(x => x.title === '6 straight 20-point games')); assert.ok(!careerBadges(byKey.nba, p, '7', 'Al', k => k === 'points' ? '19' : undefined).some(x => /20-point/.test(x.title)));
});
