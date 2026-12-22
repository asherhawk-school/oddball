// Oddball server. No dependencies: run `node server.mjs` and open the address it prints.
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { answer, Bad } from './lib/routes.mjs';
import { connect, restore } from './lib/live.mjs';

const ROOT = fileURLToPath(new URL('./public/', import.meta.url));
const PORT = +(process.env.PORT || 4848), PHONE = process.argv.includes('--phone'), HOST = PHONE ? '0.0.0.0' : '127.0.0.1';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };

// The Moments feed survives restarts in data/feed.json.
const FEED = fileURLToPath(new URL('./data/feed.json', import.meta.url)); await fs.mkdir(path.dirname(FEED), { recursive: true }).catch(() => {});
restore(await fs.readFile(FEED, 'utf8').catch(() => '[]'), text => { fs.writeFile(FEED, text).catch(() => {}); });

const RULES = "default-src 'self'; img-src 'self' data: https://*.espncdn.com https://*.espn.com https://*.akamaized.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'";
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), q = u.searchParams; res.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new Bad('GET only', 405);
    if (!PHONE && !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host || '')) throw new Bad('Unknown host', 403);
    if (u.pathname === '/api/stream') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' }); res.write('retry: 2000\n\n');
      return void res.on('close', connect((ev, d) => res.write(`event: ${ev}\ndata: ${JSON.stringify(d)}\n\n`), (q.get('watch') || '').split(',')));
    }
    if (u.pathname.startsWith('/api/')) {
      const r = await answer(u.pathname.slice(5), q), body = Buffer.from(JSON.stringify(r.body)), gz = /gzip/.test(req.headers['accept-encoding'] || '') && body.length > 2000;
      res.writeHead(r.status, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store', ...(gz ? { 'Content-Encoding': 'gzip' } : {}) }); return res.end(gz ? zlib.gzipSync(body, { level: 4 }) : body);
    }
    const file = path.normalize(path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname))); if (!file.startsWith(ROOT)) throw new Bad('Not found', 404);
    const data = await fs.readFile(file).catch(() => { throw new Bad('Not found', 404); }); res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Content-Security-Policy': RULES }); res.end(data);
  } catch (e) { const s = e instanceof Bad ? e.status : 500; if (s === 500) console.error(u.pathname, e); if (!res.headersSent) res.writeHead(s, { 'Content-Type': MIME['.json'] }); res.end(JSON.stringify({ error: s === 500 ? 'Something broke on our side' : e.message })); }
});
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is taken. Oddball may already be running: http://localhost:${PORT}` : e.message); process.exit(1); });
server.listen(PORT, HOST, () => { console.log(`Oddball is live at http://localhost:${PORT}`); if (PHONE) for (const i of Object.values(os.networkInterfaces()).flat()) if (i.family === 'IPv4' && !i.internal) console.log(`On your phone (same Wi-Fi): http://${i.address}:${PORT}`); });
