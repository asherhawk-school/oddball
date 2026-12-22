// Builds the website version into _site: the same app, with the engine running in the visitor's browser.
// Usage: node tools/build-site.mjs [output folder]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url)), out = path.resolve(process.argv[2] || path.join(root, '_site'));
if (out === path.resolve(root) || path.resolve(root).startsWith(out + path.sep)) throw new Error('Pick an output folder inside or outside the project, not the project itself');
await fs.cp(path.join(root, 'public'), out, { recursive: true });
await fs.cp(path.join(root, 'lib'), path.join(out, 'lib'), { recursive: true });
const page = path.join(out, 'index.html'), CSP = "default-src 'self'; img-src 'self' data: https://*.espncdn.com https://*.espn.com https://*.akamaized.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; connect-src 'self' https://site.api.espn.com https://site.web.api.espn.com https://sports.core.api.espn.com; object-src 'none'; base-uri 'none'";
const html = await fs.readFile(page, 'utf8'), done = html.replace('<html lang="en">', '<html lang="en" data-static>').replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`);
if (!done.includes('data-static') || !done.includes('Content-Security-Policy')) throw new Error('index.html changed shape, so the website version could not be built');
await fs.writeFile(page, done); await fs.writeFile(path.join(out, '.nojekyll'), '');
console.log(`Website version built in ${path.relative(process.cwd(), out) || out}`);
