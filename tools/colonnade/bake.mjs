#!/usr/bin/env node
// node tools/colonnade/bake.mjs [day|night|both] [samples, 384] : works out the light and writes v5/light/. Needs clang and cwebp.
// node tools/colonnade/bake.mjs print : writes only v5/light/light.json, after a change to the printing in looks.mjs.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync as sh } from 'node:child_process';
import { ROOT, load } from './scene.mjs'; import { LOOKS } from './looks.mjs';
const which = process.argv[2] || 'both', samples = +(process.argv[3] || 384), OUT = ROOT + 'v5/light/', HERE = ROOT + 'tools/colonnade/';
const { S, mesh } = load(), { kit, stand } = mesh(), json = fs.existsSync(OUT + 'light.json') ? JSON.parse(fs.readFileSync(OUT + 'light.json', 'utf8')) : {};
const r4 = a => a.map(x => +x.toFixed(4));
function bounds(reach) { const p = S.numerals.flatMap(n => [[0, 0], [n.w, 0], [0, -S.DEPTH], [n.w, -S.DEPTH]].map(([x, z]) => S.turner(n).at(x, 0, z))), xs = p.map(q => q[0]), zs = p.map(q => q[2]);
  return r4([Math.min(...xs) - reach.x0, Math.min(...zs) - reach.z0, Math.max(...xs) + reach.x1, Math.max(...zs) + reach.z1]); }
function triangles() { const rows = [];
  for (const s of stand) { const k = kit[s.c], T = S.turner(s.n), P = i => T.at(k.pos[i * 3] + s.x, k.pos[i * 3 + 1], k.pos[i * 3 + 2]), Nn = i => T.n(k.nor.slice(i * 3, i * 3 + 3));
    for (let i = 0; i < k.idx.length; i += 3) { const t = [...k.idx.slice(i, i + 3)]; if (k.nor[t[0] * 3 + 1] < -.9 && k.pos[t[0] * 3 + 1] < .05) { rows.push([...t.flatMap(P), ...t.flatMap(Nn), -1, 0, 0, 0, 0, 0, 0]); continue; } rows.push([...t.flatMap(P), ...t.flatMap(Nn), ...t.flatMap(j => [k.uv[j * 2] + s.u, k.uv[j * 2 + 1] + s.v]), 0]); }
    const hid = (q, n) => rows.push([...q.flatMap(p => T.at(p[0] + s.x, p[1] + S.LIFT, p[2])), ...[0, 1, 2].flatMap(() => T.n(n)), -1, 0, 0, 0, 0, 0, 0]);
    for (let i = 0; i < k.back.length; i += 3) hid(k.back.slice(i, i + 3).reverse().map(p => [p[0], p[1], -S.DEPTH]), [0, 0, -1]);
    for (const [a, b] of k.under) { const D = -S.DEPTH; hid([[a[0], 0, 0], [b[0], 0, D], [b[0], 0, 0]], [0, -1, 0]); hid([[a[0], 0, 0], [a[0], 0, D], [b[0], 0, D]], [0, -1, 0]); } }
  const { z, h } = S.WALL, L = 300; for (const q of [[[-L, 0, z], [L, 0, z], [L, h, z]], [[-L, 0, z], [L, h, z], [-L, h, z]]]) rows.push([...q.flat(), 0, 0, 1, 0, 0, 1, 0, 0, 1, -1, 0, 0, 0, 0, 0, 1]); return rows; }
fs.mkdirSync(OUT, { recursive: true });
for (const name of which === 'print' ? [] : which === 'both' ? ['day', 'night'] : [which]) { const b = LOOKS[name].bake, box = bounds(b.reach), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'colonnade-')), rows = triangles();
  try { sh('clang', ['-O3', '-ffast-math', '-mcpu=native', HERE + 'bake.c', '-o', dir + '/bake'], { stdio: 'inherit' }); fs.writeFileSync(dir + '/scene', new Float32Array(rows.flat()));
    const w = box[2] - box[0], d = box[3] - box[1], fit = n => { const k = Math.sqrt(n / (w * d)); return [Math.round(w * k), Math.round(d * k)]; }, sun = fit(7.0e6), sky = fit(1.5e6);
    fs.writeFileSync(dir + '/scene.txt', [rows.length, S.ATLAS.w, S.ATLAS.h, ...sun, ...sky, ...box].join(' '));
    const t0 = Date.now(), said = JSON.parse(sh(dir + '/bake', [dir + '/scene', dir + '/l', samples, ...b.dir, ...b.sun, ...b.sky, b.radius].map(String)).toString());
    for (const [k, q] of [['atlas', ['-q', '92', '-sharp_yuv']], ['sky', ['-q', '92', '-sharp_yuv']], ['sun', ['-q', '80']]]) sh('cwebp', ['-quiet', '-m', '6', ...q, dir + `/l-${k}.` + (k === 'sun' ? 'pgm' : 'ppm'), '-o', OUT + `${name}-${k}.webp`]);
    json[name] = { dir: r4(b.dir), ...said, box }; console.log(name, rows.length, 'triangles', ((Date.now() - t0) / 1000).toFixed(0) + ' s', 'sun', sun.join('x'), 'sky', sky.join('x'), ['atlas', 'sun', 'sky'].map(k => k + ' ' + (fs.statSync(OUT + `${name}-${k}.webp`).size / 1024).toFixed(0) + ' KB').join(', ')); }
  finally { fs.rmSync(dir, { recursive: true, force: true }); } }
for (const name in LOOKS) { const { maps, print } = LOOKS[name], from = json[maps || name]; if (from) { const { dir, open, sun, box } = from; json[name] = { ...(maps && { maps }), dir, open, sun, box, ...print, wb: r4(open.map((v, i) => 1 / (v + sun[i]))) }; } }
fs.writeFileSync(OUT + 'light.json', JSON.stringify(json));
fs.writeFileSync(HERE + 'numerals.json', JSON.stringify(Object.fromEntries(S.NUM.map(n => [n, { width: Math.round(S.spell(n).w * 1000), height: 1000, d: S.svgPath(n) }])), null, 1) + '\n'); // the same letters, for tools/edition_test.py to hold the page's own numerals to
