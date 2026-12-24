#!/usr/bin/env node
// Keep the Lab's two faces on this site instead of asking Google for them. Never shipped (tools/ is export-ignore).
// Usage, from the repo root, once, by someone who wants the files downloaded:
//   node tools/lab-fonts.mjs            download the faces kit.css names into lab/kit/faces/ and point kit.css at them
//   node tools/lab-fonts.mjs --list     download nothing; print what would be downloaded and from where
//
// Expected behaviour:
//   - Reads only the block of kit.css between "faces:start" and "faces:end", and changes only the addresses in it.
//   - Each file is named by its face, style and script (libre-baskerville-normal-latin.woff2) and asked for with a stamp
//     of its bytes, as every other file of the Lab is.
//   - A download that is not a WOFF2 file, or fails, stops the run before kit.css is touched.
//   - Both faces are under the SIL Open Font License, which asks that its text travels with the files: it is saved too.
//   - A second run finds nothing left to do. After it: node tools/lab-index.mjs, for the new stamp of kit.css.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), kit = root + 'lab/kit/kit.css', dir = root + 'lab/kit/faces/';
const LICENCE = face => `https://raw.githubusercontent.com/google/fonts/main/ofl/${face.replaceAll('-', '')}/OFL.txt`;
const css = fs.readFileSync(kit, 'utf8');
const block = css.match(/\/\* faces:start \*\/[\s\S]*?\/\* faces:end \*\//)?.[0];
if (!block) { console.error('lab fonts: kit.css has no block between faces:start and faces:end'); process.exit(2); }

const seen = {}, wanted = [...block.matchAll(/@font-face\{[^}]*\}/g)].map(([rule]) => {
  const url = rule.match(/url\((https:[^)]+)\)/)?.[1], face = rule.match(/font-family:"([^"]+)"/)[1].toLowerCase().replace(/\s+/g, '-');
  const style = rule.match(/font-style:(\w+)/)?.[1] || 'normal', script = /U\+0000-00FF/.test(rule) ? 'latin' : 'latin-ext';
  const key = `${face}-${style}-${script}`;
  seen[key] = (seen[key] || 0) + 1;
  return { url, face, name: `${key}${seen[key] > 1 ? `-${seen[key]}` : ''}.woff2` };
}).filter(w => w.url);

if (!wanted.length) { console.log('lab fonts: every face is already on this site'); process.exit(0); }
const get = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return Buffer.from(await r.arrayBuffer()); };
if (process.argv.includes('--list')) { for (const w of wanted) console.log(`${w.name}  <-  ${w.url}`); process.exit(0); }

const files = [];
for (const w of wanted) {
  const bytes = await get(w.url);
  if (bytes.subarray(0, 4).toString('latin1') !== 'wOF2') throw new Error(`${w.url} is not a WOFF2 file`);
  files.push([w.name, bytes, w.url]);
}
for (const face of new Set(wanted.map(w => w.face))) files.push([`${face}-OFL.txt`, await get(LICENCE(face))]);
fs.mkdirSync(dir, { recursive: true });
let out = block;
for (const [name, bytes, url] of files) {
  fs.writeFileSync(dir + name, bytes);
  if (url) out = out.replace(url, `/lab/kit/faces/${name}?v=${crypto.createHash('md5').update(bytes).digest('hex').slice(0, 10)}`);
  console.log(`${name}  ${(bytes.length / 1024).toFixed(1)} KB`);
}
fs.writeFileSync(kit, css.replace(block, () => out));
console.log('lab fonts: kit.css asks this site for its faces now. Run: node tools/lab-index.mjs');
