#!/usr/bin/env node
// The travertine behind every page of Vol. 05, drawn once and kept as pictures. Never shipped (tools/ is export-ignore).
// Needs cwebp on the PATH; no network and no packages.
//
//   node tools/stone.mjs [out dir]        writes v5/stone/<name>-wide.webp, <name>-tall.webp and grain.webp
//
// Expected behaviour:
//   - The formula is Sean Sooch's, from the prototype this edition was built on (Ivory.html, December 2026): layered noise, bent
//     into beds, with pits, on a warm ground. There it ran in the reader's browser on every visit and every resize, a
//     pixel at a time; here it runs once, so a phone has the stone with the first paint and without scripts.
//   - The same seed gives the same stone, so running this again changes nothing.
//   - It is cut twice, for a wide window and a tall one, because the prototype stretched one bed over whatever window it had.
//   - The grain is a tile of its own, laid over the bed by the sheet: pixel noise is what a picture format stores worst.
//   - One cut for each appearance: the ground colour and how hard each channel follows the bed. No other stone is drawn.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const out = path.resolve(process.argv[2] || new URL('../v5/stone', import.meta.url).pathname);
const CUTS = {
  ivory: { ground: [246, 239, 226], follow: [1, 1.2, 1.45] },
  night: { ground: [20, 25, 31], follow: [.42, .4, .36], up: true },
  usa: { ground: [243, 246, 250], follow: [1.25, 1.05, .8] },
};
const SIZES = { wide: [1900, 1188], tall: [780, 1688] };

const r = new Float32Array(65536);
let seed = 56;
for (let i = 0; i < r.length; i++) r[i] = (seed = seed * 16807 % 2147483647) / 2147483647 - .5;
function noise(x, y) {
  const a = Math.floor(x), b = Math.floor(y), i = (a + 256 * b) & 65535;
  x -= a; y -= b; x *= x * (3 - 2 * x); y *= y * (3 - 2 * y);
  return (r[i] * (1 - x) + r[(i + 1) & 65535] * x) * (1 - y) + (r[(i + 256) & 65535] * (1 - x) + r[(i + 257) & 65535] * x) * y;
}
// How far a point of the bed is from the ground colour. The prototype's own numbers, less the grain (0 to 7, less 4).
function bed(x, y) {
  let z = 0;
  for (let f = 1; f <= 256; f *= 2) z += noise(x * f, y * f) / f ** .86;
  const t = y * 16 + z * 2 + noise(x * 2, y * 12) * .65;
  return 5 * z + noise(x * 6, t * 6) * 10 + noise(x * 3, t) * 7 - Math.max(0, noise(x * 86, y * 235) - .29) * 160 - 9 * Math.abs(Math.sin(t)) ** 18;
}

fs.mkdirSync(out, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stone-'));
const kb = f => `${path.basename(f)} ${(fs.statSync(f).size / 1024).toFixed(1)} KB`;
const pam = (file, w, h, depth, bytes) => fs.writeFileSync(file, Buffer.concat([
  Buffer.from(depth === 3 ? `P6\n${w} ${h}\n255\n` : `P7\nWIDTH ${w}\nHEIGHT ${h}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`), bytes]));

for (const [size, [w, h]] of Object.entries(SIZES)) {
  const v = new Float32Array(w * h);
  for (let j = 0, p = 0; j < h; j++) for (let i = 0; i < w; i++) v[p++] = bed(i / w * 4, j / h * 4);
  for (const [name, { ground, follow, up }] of Object.entries(CUTS)) {
    const px = Buffer.alloc(w * h * 3);
    // The grain only darkens, so the bed sits 3 lighter. At night the beds are what light catches, and a pit stays dark.
    for (let p = 0; p < v.length; p++) for (let c = 0; c < 3; c++) {
      const d = up ? (v[p] < -22 ? v[p] * .35 : -v[p]) : v[p] + 3;
      px[p * 3 + c] = Math.max(0, Math.min(255, Math.round(ground[c] + d * follow[c])));
    }
    const src = path.join(tmp, 'bed.ppm'), dst = path.join(out, `${name}-${size}.webp`);
    pam(src, w, h, 3, px);
    execFileSync('cwebp', ['-quiet', '-q', '62', '-m', '6', '-sharp_yuv', src, '-o', dst]);
    console.log(kb(dst));
  }
}
{
  const n = 168, px = Buffer.alloc(n * n * 4);
  for (let i = 0; i < n * n; i++) px[i * 4 + 3] = Math.floor((seed = seed * 16807 % 2147483647) / 2147483647 * 8);      // black, 0 to 7 of 255
  const src = path.join(tmp, 'grain.pam'), dst = path.join(out, 'grain.webp');
  pam(src, n, n, 4, px);
  execFileSync('cwebp', ['-quiet', '-lossless', '-exact', '-m', '6', src, '-o', dst]);
  console.log(kb(dst));
}
fs.rmSync(tmp, { recursive: true });
