// Guards the website version: it has no server, so nothing in it may depend on one.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('the built site is self-contained and works from a subfolder', async () => {
  const out = await fs.mkdtemp(path.join(os.tmpdir(), 'oddball-site-'));
  try {
    execFileSync(process.execPath, [fileURLToPath(new URL('../tools/build-site.mjs', import.meta.url)), out]);
    const files = (await fs.readdir(out, { recursive: true })).filter(f => /\.(m?js|html|css|webmanifest)$/.test(f)); assert.ok(files.length > 25);
    for (const f of files) {
      const s = await fs.readFile(path.join(out, f), 'utf8');
      assert.doesNotMatch(s, /from ['"]node:/, `${f} uses a Node-only module`);
      assert.doesNotMatch(s, /(?:href|src)="\/(?!\/)|['"`]\/(?:api|js|lib)\//, `${f} uses a path that breaks under /oddball/`);
      for (const [, dep] of s.matchAll(/^\s*(?:import|export)\b[^'"\n]*from ['"](\.[^'"]+)['"]/gm)) await fs.access(path.join(out, path.dirname(f), dep));
    }
    assert.match(await fs.readFile(path.join(out, 'index.html'), 'utf8'), /<html lang="en" data-static>/);
  } finally { await fs.rm(out, { recursive: true, force: true }); }
});
test('unknown requests get an error, not a crash', async () => {
  const { answer } = await import('../lib/routes.mjs');
  assert.equal((await answer('nope', new URLSearchParams())).status, 404); assert.equal((await answer('constructor', new URLSearchParams())).status, 404);
  assert.equal((await answer('scores', new URLSearchParams('league=../x'))).status, 400);
});
