import { api, esc, $, addDay, fromYmd, wk, dayL, dayS, etDay } from '../util.js';
import { LG, S, put, isFav } from '../store.js';
import { evCard, load, empty, chips } from '../ui.js';
const order = { in: 0, pre: 1, post: 2 };
export const strip = (d, h) => `<div class="date"><a class="icon" href="${h(addDay(d, -7))}" aria-label="Back one week">‹</a><div class="days">${[-3, -2, -1, 0, 1, 2, 3].map(n => { const x = addDay(d, n), t = fromYmd(x); return `<a href="${h(x)}" ${n ? '' : 'aria-current="date"'}>${x === LG.today ? 'Today' : wk(t)}<b>${t.getDate()}</b>${t.toLocaleString([], { month: 'short' })}</a>`; }).join('')}</div><a class="icon" href="${h(addDay(d, 7))}" aria-label="Forward one week">›</a><input type="date" aria-label="Jump to any date" value="${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}" data-act="date" data-h="${esc(h('YMD'))}"></div>`;
export async function render(main, [lg = 'all', date]) {
  const d = /^\d{8}$/.test(date || '') ? date : LG.today, h = x => `#/scores/${lg}/${x}`;
  main.innerHTML = `<div class="stack"><div class="row between wrap"><h1>Scores</h1><span class="mute">${dayL(fromYmd(d))}</span></div>${chips([['all', 'All', `#/scores/all/${d}`], ...LG.list.map(l => [l.key, l.short, `#/scores/${l.key}/${d}`, LG.live[l.key]])], lg)}${strip(d, h)}<div id="list" class="stack">${load(4)}</div></div>`;
  const got = lg === 'all' ? (await api(`day?all=1&date=${d}`)).leagues : [{ key: lg, events: (await api(`scores?league=${lg}&date=${d}`)).events }]; const el = $('#list'); if (!el) return;
  const sec = got.filter(g => g.events.length).map(g => { const L = LG.by[g.key], ev = g.events.flatMap(e => e.matches ? e.matches : [e]).map(put).sort((a, b) => order[a.state] - order[b.state] || (a.kind === 'team' && (Math.min(a.home.rank || 99, a.away.rank || 99) - Math.min(b.home.rank || 99, b.away.rank || 99))) || new Date(a.date) - new Date(b.date)), cap = lg === 'all' ? 8 : 400; return { n: ev.filter(e => e.state === 'in').length, h: `<section class="stack" style="gap:10px"><div class="row between"><h2><a href="#/league/${g.key}">${esc(L.name)}</a></h2>${ev.length > cap ? `<a class="sm" href="#/scores/${g.key}/${d}"><b>All ${ev.length}</b></a>` : `<span class="mute sm">${ev.length} ${ev.length === 1 ? 'event' : 'events'}</span>`}</div><div class="grid">${ev.slice(0, cap).map(e => evCard(e)).join('')}</div></section>` }; }).sort((a, b) => (b.n > 0) - (a.n > 0));
  if (sec.length) { el.innerHTML = sec.map(s => s.h).join(''); return; }
  const near = lg === 'all' ? '' : await closest(lg, d); if (!$('#list')) return;
  el.innerHTML = empty('Nothing on this date', lg === 'all' ? 'Try another day.' : near ? `${LG.by[lg].name} plays on other days. Jump to the closest ones.` : `${LG.by[lg].name} has no events on this day.`, lg === 'all' ? '' : `<div class="row wrap" style="justify-content:center">${near}<a class="btn alt" href="#/league/${lg}/schedule">Open the calendar</a></div>`);
}
/** Buttons for the nearest game days before and after a date. */
async function closest(lg, d) {
  const c = await api(`calendar?league=${lg}`).catch(() => ({})), all = [...new Set([...(c.days || []).map(etDay), ...(c.events || []).filter(e => e.a).map(e => etDay(e.a))])].sort(), prev = all.filter(x => x < d).pop(), next = all.find(x => x > d), b = (x, t) => x ? `<a class="btn" href="#/scores/${lg}/${x}">${t}: ${dayS(fromYmd(x))}</a>` : '';
  return b(prev, 'Before') + b(next, 'Next');
}
