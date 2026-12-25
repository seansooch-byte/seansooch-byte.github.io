// A small server for looking and for shooting: the repository as it stands, never cached; a file that git holds but this checkout left out comes from git.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { ROOT } from './scene.mjs';
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2', mp4: 'video/mp4' };
export const serve = port => new Promise(ok => { const s = http.createServer((q, a) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, path.normalize(p)); let b = null;
  if (f.startsWith(ROOT)) { try { b = fs.readFileSync(f); } catch { try { b = execFileSync('git', ['-C', ROOT, 'show', 'HEAD:' + path.relative(ROOT, f)], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }); } catch {} } }
  a.writeHead(b ? 200 : 404, { 'Content-Type': TYPE[path.extname(p).slice(1)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); a.end(b || 'not found'); }); s.listen(port, '127.0.0.1', () => ok(s)); });
if (process.argv[1] === fileURLToPath(import.meta.url)) serve(+(process.argv[2] || 8541));
