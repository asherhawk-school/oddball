// The Oddball engine for the website version. It runs off the main thread so the page stays smooth.
import { answer } from '../lib/routes.mjs';
import { connect, restore, pause, tune } from '../lib/live.mjs';
// Gentler than the desktop server: this may be a phone on mobile data.
tune({ board: 5000, bigBoard: 12000, idle: 120000, game: 45000, gap: 2500, history: false, backfill: 3 });
const open = new Map();
addEventListener('message', async ({ data: m }) => {
  if (m.type === 'start') restore(m.saved, text => postMessage({ type: 'save', text }));
  if (m.type === 'pause') pause(m.on);
  if (m.type === 'open') open.set(m.id, connect((ev, d) => postMessage({ type: 'event', id: m.id, ev, data: JSON.stringify(d) }), [m.watch || '']));
  if (m.type === 'close') { open.get(m.id)?.(); open.delete(m.id); }
  if (m.type === 'ask') { const [path, qs] = m.p.split('?'); postMessage({ type: 'answer', id: m.id, ...await answer(path, new URLSearchParams(qs || '')) }); }
});
