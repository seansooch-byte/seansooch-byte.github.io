#!/usr/bin/env node
// Take each lesson's own picture for the course page, without its words, in two sizes: lab/<slug>/plate.webp, in the card
// beside the figure, and lab/<slug>/plate-s.webp, beside the lesson's row.
// Never shipped (tools/ is export-ignore). Needs an installed Chrome, cwebp on the PATH and playwright-core, as
// tools/lab-walk.mjs and tools/plates.mjs do. Usage, from the repo root, with the site served at <base>:
//   node tools/lab-plates.mjs <base> [slug ...]     every lesson, or only these
//
// Expected behaviour:
//   - The picture is the one the lesson opens with, at the end of its motion. A lesson says in lab/syllabus.json that
//     another step stands for it better, "plate": "<the step's data-kind>", and that another moment of that step does,
//     "plateAt": 0 to 1. A valve that will not open is a normal valve until the moment it should be open.
//   - The white plate only, never the page round it, drawn in to what the picture shows: 800 px and 288 px wide. Labels
//     would be too small to read at either size, so neither has them.
//   - Day, whatever the machine's own theme. The page dims plates at night itself.
//   - A lesson with no plate still has its row and its number (tools/build.py): the picture is the part left out.
//   - Run it after a lesson ships or its first picture changes, then node tools/lab-index.mjs for the new stamps.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(path.join(process.env.PLAYWRIGHT_FROM || path.join(os.homedir(), 'aa-main', 'node_modules'), '/'));
const { chromium } = require('playwright-core');
const root = fileURLToPath(new URL('..', import.meta.url));
const [base, ...only] = process.argv.slice(2);
if (!base) { console.error('usage: node tools/lab-plates.mjs <base> [slug ...]'); process.exit(2); }

const read = p => JSON.parse(fs.readFileSync(root + p, 'utf8'));
const chosen = Object.fromEntries(read('lab/syllabus.json').modules.map(m => [m.slug, m]));
const slugs = only.length ? only : read('lab/apps.json').map(a => a.slug);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-plates-'));
const browser = await chromium.launch({ channel: 'chrome' });
const failed = [];
for (const slug of slugs) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 2, colorScheme: 'light', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  try {
    await page.goto(`${base}/lab/${slug}/`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.documentElement.dataset.lesson === 'ready', null, { timeout: 15000 });
    const step = await page.evaluate(kind => {
      const all = [...document.querySelectorAll('[data-step][data-step-title]')], at = kind ? all.findIndex(s => s.dataset.kind === kind) : 0;
      return at < 0 ? null : +all[at].dataset.step;
    }, chosen[slug]?.plate);
    if (step === null) throw new Error(`lab/syllabus.json asks for step "${chosen[slug].plate}", which it does not have`);
    await page.evaluate(n => { location.hash = `#step-${n}`; }, step);
    await page.waitForTimeout(200);
    const svg = page.locator(`[data-step="${step}"] .visual svg, main svg[role="img"]:not(.visual svg)`).filter({ visible: true }).first();
    // A question may stand in front of the picture; then its motion runs to the end, or to the moment the lesson names.
    await page.locator(`[data-step="${step}"] .lx-skip`).click({ timeout: 300 }).catch(() => {});
    await page.evaluate(([n, at]) => { const r = document.querySelector(`[data-step="${n}"] .lx-player input`); if (r) { r.value = at * (r.max || 1000); r.dispatchEvent(new Event('input', { bubbles: true })); } }, [step, chosen[slug]?.plateAt ?? 1]);
    await page.addStyleTag({ content: '.visual,.visual svg{border-color:transparent!important;border-radius:0!important;filter:none!important;background:#fff!important}' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);
    await svg.scrollIntoViewIfNeeded();
    const save = async (name, width, q) => {
      const png = path.join(tmp, `${slug}.png`);
      // A hair inside the plate's own edge, so its hairline never shows.
      const b = await svg.boundingBox();
      await page.screenshot({ path: png, clip: { x: b.x + 1.5, y: b.y + 1.5, width: b.width - 3, height: b.height - 3 } });
      execFileSync('cwebp', ['-quiet', '-q', String(q), '-m', '6', '-sharp_yuv', '-resize', String(width), '0', png, '-o', `${root}lab/${slug}/${name}`]);
    };
    // No words, no label lines (straight thin ink strokes and the dots they end in), drawn in to what is left.
    await svg.evaluate(el => {
      const ink = v => ['rgb(17, 29, 41)', '#111d29'].includes(v), shown = n => { for (let e = n; e && e !== el; e = e.parentElement) if (+getComputedStyle(e).opacity < 0.05 || getComputedStyle(e).display === 'none') return false; return getComputedStyle(n).visibility !== 'hidden'; };
      for (const n of el.querySelectorAll('text,line,polyline,path,circle')) {
        const c = getComputedStyle(n), straight = n.matches('line') || /^M[-\d., ]+(?:L[-\d., ]+){1,3}$/.test(n.getAttribute('d') || '');
        if (n.matches('text')) { const b = n.previousElementSibling; if (b?.matches('rect') && b.getAttribute('fill')?.toLowerCase() === '#ffffff') b.style.visibility = 'hidden'; }   // a label's own ground goes with it
        if (n.matches('text') || (straight && ink(c.stroke) && parseFloat(c.strokeWidth) <= 1.6 && c.strokeDasharray === 'none') || (n.matches('circle') && ink(c.fill) && +n.getAttribute('r') <= 2.6)) n.style.visibility = 'hidden';
      }
      const vb = el.viewBox.baseVal, box = el.getBoundingClientRect(), k = vb.width / box.width, frame = [vb.x, vb.y, vb.x + vb.width, vb.y + vb.height];
      let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const n of el.querySelectorAll('path,circle,ellipse,rect,line,polyline,polygon,use,image')) {
        if (n.closest('defs,clipPath,mask') || !shown(n)) continue;
        const r = n.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        x0 = Math.min(x0, vb.x + (r.left - box.left) * k); y0 = Math.min(y0, vb.y + (r.top - box.top) * k);
        x1 = Math.max(x1, vb.x + (r.right - box.left) * k); y1 = Math.max(y1, vb.y + (r.bottom - box.top) * k);
      }
      if (x1 <= x0) return;
      const pad = 10;
      x0 = Math.max(frame[0], x0 - pad); y0 = Math.max(frame[1], y0 - pad); x1 = Math.min(frame[2], x1 + pad); y1 = Math.min(frame[3], y1 + pad);
      el.setAttribute('viewBox', [x0, y0, x1 - x0, y1 - y0].join(' '));
      el.style.cssText += `;width:576px!important;height:432px!important;max-height:none!important;aspect-ratio:auto!important`;
      el.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    });
    await save('plate.webp', 800, 80);
    await save('plate-s.webp', 288, 80);
    process.stdout.write('.');
  } catch (e) { failed.push(`${slug}: ${String(e.message || e).split('\n')[0]}`); }
  await ctx.close();
}
await browser.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\nlab plates: ${slugs.length - failed.length} of ${slugs.length} taken${failed.length ? `\n${failed.join('\n')}` : ''}`);
process.exit(failed.length ? 1 : 0);
