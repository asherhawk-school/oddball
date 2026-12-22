import { api, esc, $, ymd } from '../util.js';
import { STATIC } from '../backend.js';
import { S, LG, put, live, isFav, payCards } from '../store.js';
import { evCard, feedItem, load, empty, mile, chips, lgName } from '../ui.js';
let feed = [], filt = 'all';
const score = e => (e.state === 'in' ? 1000 : e.state === 'pre' ? 300 : 100) + (e.kind === 'team' && (isFav('favT', e.lg, e.home.id) || isFav('favT', e.lg, e.away.id)) ? 2000 : 0) + (LG.by[e.lg]?.major ? 50 : 0) + (e.home?.rank || e.away?.rank ? 25 : 0) + (LG.by[e.lg]?.college ? -20 : 0) - (e.state === 'pre' ? Math.max(0, (new Date(e.date) - Date.now()) / 36e5) : 0);
const show = f => filt === 'all' ? true : filt === 'mine' ? S.favP.some(p => p.id === f.p?.id) || S.favT.some(t => t.lg === f.g?.lg && (t.id === f.tm || [f.g.a, f.g.h].includes(t.abbr))) : filt === 'play' ? f.type === 'play' : f.tier === filt;
export const list = () => { const l = feed.filter(show).slice(0, 80); return l.map(feedItem).join('') || empty(filt === 'mine' ? 'Nothing from your favorites yet' : 'Nothing here yet', filt === 'mine' ? 'Follow teams and players from their pages and their moments land here.' : 'New moments show up the second they are found.'); };
const F = [['all', 'Everything'], ['mine', 'Favorites'], ['legendary', 'Legendary'], ['epic', 'Epic'], ['cursed', 'Cursed'], ['play', 'Big plays']];
export async function render(main) {
  main.innerHTML = `<div class="stack"><h1>Right now</h1><div id="strip">${load(1)}</div><div class="split"><section class="stack"><div class="row between wrap"><h2>Moments</h2></div><div class="chips" id="ff">${F.map(([k, n]) => `<button class="chip" data-act="feed-filter" data-k="${k}" aria-pressed="${k === filt}">${n}</button>`).join('')}</div><div class="stack" id="feed" style="gap:10px">${load(5)}</div></section><aside class="stack" id="side">${load(2)}</aside></div></div>`;
  api('day').then(d => { const ev = d.leagues.flatMap(l => l.events.flatMap(e => e.matches ? e.matches : [e])).map(put), ten = {}; const top = ev.sort((a, b) => score(b) - score(a)).filter(e => e.kind !== 'match' || (ten[e.lg] = (ten[e.lg] || 0) + 1) <= 2).slice(0, 18); if ($('#strip')) $('#strip').innerHTML = top.length ? `<div class="strip">${top.map(e => evCard(e, 1)).join('')}</div>` : empty('No games today', 'Pick another date on the Scores page.'); }).catch(e => { if ($('#strip')) $('#strip').innerHTML = empty('Scores did not load', e.message); });
  api('feed').then(d => { feed = d.items; payCards(feed); draw(); }).catch(() => {});
  const wl = ['nba', 'nfl', 'nhl', 'mlb'].filter(k => k !== 'mlb' || [2, 3, 4, 5, 6, 7, 8].includes(new Date().getMonth()));
  Promise.all([Promise.all(wl.map(k => api('watch?league=' + k + (STATIC ? '&top=14' : '')).then(r => r.items.map(m => ({ ...m, lg: k }))).catch(() => []))), api('news').catch(() => ({ news: [] }))]).then(([w, n]) => { const el = $('#side'); if (!el) return; const near = w.flatMap(x => x.filter(m => m.tier !== 'common').slice(0, 3)).sort((a, b) => a.eta - b.eta).slice(0, 7); el.innerHTML = `${near.length ? `<section class="card"><div class="row between"><h2>Milestone watch</h2><a class="sm mute" href="#/badges/watch/nba">All</a></div>${near.map(mile).join('')}</section>` : ''}<section class="card stack" style="gap:12px"><h2>Headlines</h2>${n.news.slice(0, 8).map(news).join('')}</section>`; });
}
export const news = a => `<a class="row" style="align-items:flex-start" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer"><span class="grow"><b class="sm" style="display:block;line-height:1.3">${esc(a.h)}</b><span class="mute xs">${esc(a.lg ? lgName(a.lg) : '')}</span></span></a>`;
export function draw() { const el = $('#feed'); if (el) el.innerHTML = list(); }
export function onFeed(f) { const i = feed.findIndex(x => x.key === f.key); if (i >= 0) feed[i] = f; else feed.unshift(f); feed.sort((a, b) => b.ts - a.ts); draw(); }
export function refresh() { if ($('#feed')) api('feed').then(d => { feed = d.items; draw(); }).catch(() => {}); }
export function setFilter(k, btn) { filt = k; btn.parentElement.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', b === btn)); draw(); }
