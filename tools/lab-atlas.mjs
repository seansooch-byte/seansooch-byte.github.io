#!/usr/bin/env node
// Write the course page's figure from the art library: lab/kit/atlas/body.svg, the drawing, and lab/kit/atlas/body.json,
// where each place on it is. Never shipped (tools/ is export-ignore). Usage, from the repo root:
//   node tools/lab-atlas.mjs            write both, after a change to the art library (tools/lab-index.mjs runs it)
//   node tools/lab-atlas.mjs --check    write nothing; exit 1 if either file is not what the library draws now
//
// Expected behaviour (tests: tools/lab-check-test.mjs):
//   - The drawing is one self-contained SVG with no words, no styles and no script: the page adds the labels, so they
//     are real links, read aloud and set at a readable size.
//   - Path coordinates are written to a tenth of a unit, which is finer than a pixel at any size the page shows.
//   - tools/build.py reads body.json and never the art library: the site is built with Python alone.
//   - The same library gives the same bytes.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { artDefs } = await import(root + 'lab/kit/art/core.js');
const { bodyFigure, PLACES, ORGANS } = await import(root + 'lab/kit/art/body.js');

const tenth = s => s.replace(/ d="[^"]*"/g, d => d.replace(/-?\d*\.\d{2,}/g, n => ` ${+(+n).toFixed(1)}`).replace(/([" MLCQSTZ,]) +/g, '$1'));
const b = bodyFigure(), [, , w, h] = b.box;
const files = {
  'lab/kit/atlas/body.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${artDefs(b.svg)}</defs>${tenth(b.svg.replace(/ (?:data-part|class)="[^"]*"/g, ''))}</svg>\n`,
  'lab/kit/atlas/body.json': JSON.stringify({
    w, h, lens: b.lens, crop: b.crop,
    places: Object.entries(PLACES).map(([id, p]) => ({ id, ...p, at: b.at[id] })),
    organs: Object.entries(ORGANS).map(([name, place]) => ({ name, at: b.at[place] })),
  }, null, 1) + '\n',
};
const late = Object.entries(files).filter(([p, s]) => !fs.existsSync(root + p) || fs.readFileSync(root + p, 'utf8') !== s);
if (process.argv.includes('--check')) {
  if (late.length) { console.log(`stale: ${late.map(([p]) => p).join(', ')}\nrun: node tools/lab-index.mjs`); process.exit(1); }
} else {
  fs.mkdirSync(root + 'lab/kit/atlas', { recursive: true });
  for (const [p, s] of late) fs.writeFileSync(root + p, s);
  console.log(`lab atlas: ${late.length ? `wrote ${late.map(([p]) => p).join(' and ')}` : 'up to date'}`);
}
