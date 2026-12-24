#!/usr/bin/env node
// node tools/colonnade/shoot.mjs [first-wide|first-tall]... : takes the six stills again (or those whose names begin so), from
// the home page itself when it holds the scene, else from stage.html.
// Needs an installed Chrome, playwright-core (looked for in ~/aa-main/node_modules, or PLAYWRIGHT_FROM) and cwebp.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { ROOT, load } from './scene.mjs'; import { serve } from './serve.mjs';
const { chromium } = createRequire((process.env.PLAYWRIGHT_FROM || path.join(os.homedir(), 'aa-main/node_modules')) + '/')('playwright-core');
const { S } = load(), OUT = ROOT + 'v5/light/', from = (fs.readFileSync(ROOT + 'index.html', 'utf8').includes('colonnade.js') ? '/' : '/tools/colonnade/stage.html');
const only = process.argv.slice(2), SHOTS = [['wide', 'light', 'first-wide', 1344, 2.2, 78], ['tall', 'light', 'first-tall', 900, 2, 74], ['wide', 'dark', 'first-wide-night', 1344, 2.2, 78], ['tall', 'dark', 'first-tall-night', 900, 2, 74], ['wide', 'usa', 'first-wide-usa', 1344, 2.2, 78], ['tall', 'usa', 'first-tall-usa', 900, 2, 74]]; // frame, look, file, width in css px, density, quality
const server = await serve(0), base = 'http://127.0.0.1:' + server.address().port, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'colonnade-')), browser = await chromium.launch({ channel: 'chrome', headless: true });
try { for (const [frame, look, file, w, density, q] of SHOTS.filter(s => !only.length || only.some(o => s[2].startsWith(o)))) { const [, , fw, fh] = S.STILL[frame], h = Math.round(w * fh / fw), upright = frame === 'tall', ctx = await browser.newContext({ viewport: { width: w, height: upright ? w : h }, deviceScaleFactor: density }), page = await ctx.newPage();
  await page.goto(base + from); await page.waitForFunction(() => window.Colonnade?.place?.done, null, { timeout: 60000 });
  // the upright still is wider than tall, but the window it is for is not: the panels there carry their chapters' names
  await page.addStyleTag({ content: '*{visibility:hidden!important;transition:none!important}canvas{visibility:visible!important;opacity:1!important;position:fixed!important;inset:0!important;width:100vw!important;height:' + h + 'px!important;clip-path:none!important;transform:none!important}:has(>canvas){position:fixed!important;inset:0!important;width:100vw!important;height:' + h + 'px!important;clip-path:none!important}' });
  await page.evaluate(async ([frame, look, w, h]) => { const p = Colonnade.place; await p.look(look); p.size(w, h); p.paint(null); await p.home(); p.jump(p.still(frame)); await new Promise(r => setTimeout(r, 900)); while (!p.done) await new Promise(r => setTimeout(r, 60)); }, [frame, look, w, h]);
  const png = path.join(tmp, file + '.png'); await page.screenshot({ path: png, clip: { x: 0, y: 0, width: w, height: h } }); await ctx.close(); execFileSync('cwebp', ['-quiet', '-m', '6', '-sharp_yuv', '-q', String(q), png, '-o', OUT + file + '.webp']); console.log(file, Math.round(w * density) + ' x ' + Math.round(h * density), (fs.statSync(OUT + file + '.webp').size / 1024).toFixed(0) + ' KB'); }
} finally { await browser.close(); server.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
