#!/usr/bin/env node
// Write the shell's part of every lesson page: the block in <head> that asks for the kit, and a stamp on each file.
// Never shipped (tools/ is export-ignore). Usage, from the repo root:
//   node tools/lab-shell.mjs [slug ...]     rewrite the heads that need it (node tools/lab-index.mjs runs this first)
//   node tools/lab-shell.mjs --check        write nothing; name each page that needs it, exit 1 if any
//
// Expected behaviour (tests: tools/lab-check-test.mjs):
//   - Between "<!-- shell -->" and "<!-- /shell -->" a lesson's head holds, in this order: the look script (a reader's
//     Night before the first paint), an import map, and the kit's stylesheet. A page that has no such block gets one
//     where its kit.css link was, and loses what older templates carried: Google Fonts links and preconnects.
//   - Every script and stylesheet a lesson asks for carries ?v=<first 10 hex of its MD5>, the site's own rule
//     (tools/stage.sh). The kit's modules import each other by plain names, so the import map gives each plain name its
//     stamped address: only the modules this lesson reaches, following its imports. A browser that kept yesterday's
//     kit for Cloudflare's four hours then never pairs it with today's page.
//   - The day colour of the browser's own bar is the leaf.
//   - Nothing else in a page is touched, and a second run changes nothing.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const LEAF = '#fffaf1';
const START = '<!-- shell -->', END = '<!-- /shell -->';
const file = url => path.join(root, url.replace(/^\//, ''));
const stamps = new Map();
export function stamp(url) {
  if (!stamps.has(url)) stamps.set(url, fs.existsSync(file(url)) ? crypto.createHash('md5').update(fs.readFileSync(file(url))).digest('hex').slice(0, 10) : null);
  return stamps.get(url);
}
const stamped = url => `${url}?v=${stamp(url)}`;

// Every module a script reaches by static import, as site addresses, itself left out.
function reached(entry) {
  const seen = new Set(), walk = url => {
    if (seen.has(url) || !fs.existsSync(file(url))) return;
    seen.add(url);
    const src = fs.readFileSync(file(url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    for (const m of src.matchAll(/^\s*(?:import|export)\b[^'"]*?(?:\bfrom\s*)?['"]([^'"?]+\.js)['"]/gm)) walk(m[1].startsWith('/') ? m[1] : path.posix.join(path.posix.dirname(url), m[1]));
  };
  walk(entry);
  seen.delete(entry);
  return [...seen].sort();
}

// The page as it should be. slug names the folder; html is the page as it is.
export function shell(slug, html) {
  const dir = `/lab/${slug}`;
  const entry = (html.match(/<script type="module" src="([\w-]+\.js)(?:\?v=[\w.]+)?">/) || [])[1];
  const mods = entry ? reached(`${dir}/${entry}`) : [];
  const block = [START, `<script src="${stamped('/lab/kit/look.js')}"></script>`,
    ...(mods.length ? [`<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(mods.map(u => [u, stamped(u)])) })}</script>`] : []),
    `<link rel="stylesheet" href="${stamped('/lab/kit/kit.css')}">`, END].join('\n');
  let out = html
    .replace(/<link\b[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>\n?/g, '')
    .replace(/<meta name="theme-color" content="[^"]*">/, `<meta name="theme-color" content="${LEAF}">`);
  if (out.includes(START)) out = out.replace(new RegExp(`${START}[\\s\\S]*?${END}`), () => block);
  else if (/<link rel="stylesheet" href="(?:\/lab|\.\.)\/kit\/kit\.css[^"]*">/.test(out)) out = out.replace(/<link rel="stylesheet" href="(?:\/lab|\.\.)\/kit\/kit\.css[^"]*">/, () => block);
  else out = out.replace(/<link rel="stylesheet" href="style\.css/, m => `${block}\n${m}`);
  // The lesson's own files, asked for by relative names.
  return out.replace(/(<(?:script|link)\b[^>]*?(?:src|href)=")((?!https?:|\/)[\w./-]+\.(?:js|css))(?:\?v=[\w.]+)?"/g,
    (all, head, rel) => { const v = stamp(path.posix.join(dir, rel)); return v ? `${head}${rel}?v=${v}"` : all; });
}

export const lessons = () => JSON.parse(fs.readFileSync(path.join(root, 'lab/apps.json'), 'utf8')).map(a => a.slug).filter(s => fs.existsSync(path.join(root, 'lab', s, 'index.html')));

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), check = args.includes('--check'), only = args.filter(a => a !== '--check');
  const late = [];
  for (const slug of only.length ? only : lessons()) {
    const p = path.join(root, 'lab', slug, 'index.html'), was = fs.readFileSync(p, 'utf8'), now = shell(slug, was);
    if (was === now) continue;
    late.push(slug);
    if (!check) fs.writeFileSync(p, now);
  }
  if (check && late.length) { console.log(`stale heads: ${late.join(', ')}\nrun: node tools/lab-index.mjs`); process.exit(1); }
  if (!check) console.log(`lab shell: ${late.length} head${late.length === 1 ? '' : 's'} rewritten`);
}
