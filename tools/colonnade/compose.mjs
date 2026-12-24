#!/usr/bin/env node
// The first picture is drawn first and the plan follows from it. Heights, turns, gaps and widths are in the 1440 by 900 frame of S.HOME.
// node tools/colonnade/compose.mjs --write puts ROW and PLACE into v5/colonnade.js (without it, only shows them); then bake again.
import fs from 'node:fs'; import { ROOT, load } from './scene.mjs';
const { S } = load(), { H, EYE, DEPTH, HOME, PANEL, NUM } = S, F = HOME.f, rad = Math.PI / 180;
const tall = [556, 474, 402, 340, 288, 249, 221], turn = [46, 45, 43, 41, 38, 34, 29], gap = [18, 18, 17, 17, 17, 17], from = 38;
const wide = [230, 197, 166, 156, 152, 151, 151], stand = 180, near = [5, 4, 3, 3, 3, 2], face = 16;
const px = (x, z) => HOME.cx + F * x / -z;
const fit = (corners, left) => { let lo = -60, hi = 60; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; Math.min(...corners(m)) < left ? lo = m : hi = m; } return lo; };
let edge = from; const row = tall.map((h, i) => { const w = S.spell(NUM[i]).w * H, d = F * H / h, c = Math.cos(turn[i] * rad), s = Math.sin(turn[i] * rad), cor = x => [[0, 0], [w, 0], [0, -DEPTH], [w, -DEPTH]].map(([a, b]) => px(x + a * c + b * s, -d - a * s + b * c));
  const x = fit(cor, edge + (i ? gap[i - 1] : 0)), q = cor(x); edge = Math.max(...q); console.error(NUM[i].padEnd(4), 'from', Math.min(...q).toFixed(0), 'to', edge.toFixed(0), 'top', (HOME.cy - F * (H - EYE) / d).toFixed(0), 'foot', (HOME.cy + F * EYE / d).toFixed(0)); return [x, -d, turn[i]]; });
edge = stand; const place = wide.map((w, i) => { const c = Math.cos(face * rad), s = Math.sin(face * rad), left = edge + (i ? near[i - 1] : 0); let d = 40, x = 0; for (let k = 0; k < 60; k++) { x = (left - HOME.cx) * d / F; edge = px(x + PANEL.w * c, -d - PANEL.w * s); d *= (edge - left) / w; }
  console.error('panel', NUM[i].padEnd(4), 'from', left.toFixed(0), 'to', edge.toFixed(0), 'foot', (HOME.cy + F * EYE / d).toFixed(0), 'depth', d.toFixed(1), 'numeral', (-row[i][1]).toFixed(1)); return [x, -d, face]; });
const show = a => '[' + a.map(r => '[' + r.map((v, i) => i < 2 ? v.toFixed(2) : v).join(', ') + ']').join(', ') + ']';
const lines = ['const ROW = ' + show(row) + ';', 'const PLACE = ' + show(place) + '.map(([x, z, d]) => [x, z, d * RAD]);']; console.log(lines.join('\n'));
if (process.argv[2] === '--write') { const f = ROOT + 'v5/colonnade.js', was = fs.readFileSync(f, 'utf8'); fs.writeFileSync(f, was.replace(/^const ROW = .*$/m, () => lines[0]).replace(/^const PLACE = .*$/m, () => lines[1])); }
