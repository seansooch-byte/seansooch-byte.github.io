#!/usr/bin/env node
// Walk Lab lessons in a real browser and check what a reader would see (lab/FORMAT.md).
// Never shipped (tools/ is export-ignore). Needs playwright-core and an installed Chrome.
//   node tools/lab-walk.mjs <base> [slug ...]      e.g. node tools/lab-walk.mjs http://localhost:8097 acid-base
// For every lesson, on a wide screen (1280 x 900) and a phone (375 x 553):
//   - no page errors or console errors; the kit reports ready;
//   - every step opens from its address (#step-N) with a picture: one SVG, 480 wide, at most 420 tall;
//   - with its prediction pending, a moving step holds at "before" and hides its caption;
//   - at the end of each picture, no two labels overlap, none runs past the picture's edge (it would be cut off) and,
//     on the phone, none renders under 12 px;
//   - on the phone, no label runs past the edge at nine moments on the way there either: a word that shows only in the middle of
//     a motion is cut off just the same (a letter or two on a cell that is drifting in from outside is not a word);
//   - where a picture brackets the phases of the beat it shows, the player's word is the name on that bracket all the way
//     along the scrubber (wide screen);
//   - on the phone, the site's name, the way back over the title and every link in the foot answer to a finger over 44 px;
//   - at least two steps in five move: a lesson is a set of processes, and a still for each is a slide deck;
//   - the page never scrolls sideways;
//   - the quiz lists every question, an answer gets its explanation and a link to a real step, and the
//     summary lists the takeaways and at least one term, each with a link to its step that a finger can hit (44 px);
//   - in Explore freely, a starting point stays chosen once chosen. If the menu jumps to "Custom", the tab has no control for
//     something the starting point sets, and shows another heart than the one it names.
// Then, once per lesson, a new reader opens it and presses Next to the last step. Opening it writes nothing down; at the end
// every step is seen, the course page marks the lesson done, and its card offers the next lesson that is not.
// A lesson not yet on the kit (tools/lab-owed.json, the gate's own list) is walked only for what binds every
// lesson: it loads, reports ready, logs no errors and never scrolls sideways. The run names it. An
// exception inside one lesson is reported as that lesson's problem and the walk goes on to the next.
// Prints one line per problem; exit 1 if any.
import { createRequire } from 'module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const require = createRequire(path.join(process.env.PLAYWRIGHT_FROM || path.join(os.homedir(), 'aa-main', 'node_modules'), '/'));
const { chromium } = require('playwright-core');

const [base, ...only] = process.argv.slice(2);
if (!base) { console.error('usage: node tools/lab-walk.mjs <base> [slug ...]'); process.exit(2); }
const apps = await (await fetch(`${base}/lab/apps.json`)).json();
const slugs = only.length ? only : apps.map(a => a.slug);
const problems = [];
let checks = 0, controlled = false;
const bad = (where, what) => problems.push(`${where}: ${what}`);
const ok = (cond, where, what) => { checks++; if (!cond) bad(where, what); return cond; };
const owed = JSON.parse(fs.readFileSync(new URL('lab-owed.json', import.meta.url), 'utf8')), MOVING = 0.4;

const browser = await chromium.launch({ channel: 'chrome' });
const SIZES = [{ name: 'wide', width: 1280, height: 900 }, { name: 'phone', width: 375, height: 553, isMobile: true, hasTouch: true }];

async function measure(page, n) {
  return page.evaluate(n => {
    const st = document.querySelector(`[data-step="${n}"][data-step-title]`);
    const svgs = st ? [...st.querySelectorAll('.visual svg:not(.lx-player svg)')] : [];
    const svg = svgs[0];
    if (!svg) return { svgs: 0 };
    const vb = svg.viewBox.baseVal, scale = svg.getBoundingClientRect().width / vb.width;
    // A label counts only if it can be seen: its opacity, times every group's above it, is above 0.05.
    const seen = t => { let a = 1; for (let n = t; n && n !== svg; n = n.parentElement) { a *= parseFloat(n.getAttribute('opacity') ?? 1) * parseFloat(getComputedStyle(n).opacity); } return a > .05; };
    const texts = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim() && getComputedStyle(t).display !== 'none' && seen(t));
    const boxes = texts.map(t => { const b = t.getBBox(), m = t.getCTM(), r = svg.getCTM().inverse().multiply(m); return { x: b.x + r.e, y: b.y + r.f, w: b.width, h: b.height, s: t.textContent.trim().slice(0, 24) }; });
    const overlaps = [];
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (ix > 3 && iy > 3 && ix * iy > 0.15 * Math.min(a.w * a.h, b.w * b.h)) overlaps.push(`"${a.s}" / "${b.s}"`);
    }
    // A label's ink against the picture's edge, in the picture's units: what the letters themselves cover, since a line
    // of type has a box taller than its ink. Every label keeps at least one unit clear of the top and the foot.
    const pen = document.createElement('canvas').getContext('2d'), frame = svg.getBoundingClientRect();
    const past = t => {
      const cs = getComputedStyle(t), m = svg.getCTM().inverse().multiply(t.getCTM());
      if (Math.abs(m.b) > 0.01) { const b = t.getBoundingClientRect(); return b.left < frame.left - scale || b.right > frame.right + scale || b.top < frame.top - scale || b.bottom > frame.bottom + scale; }
      pen.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const s = t.textContent.trim(), ink = pen.measureText(s), box = t.getBBox(), at = t.getStartPositionOfChar(0), y = v => m.f + m.d * v, x = v => m.e + m.a * v;
      return x(box.x) < vb.x - 0.5 || x(box.x + box.width) > vb.x + vb.width + 0.5 || y(at.y - ink.actualBoundingBoxAscent) < vb.y + 1 || y(at.y + ink.actualBoundingBoxDescent) > vb.y + vb.height - 1;
    };
    const cut = texts.filter(past).map(t => `"${t.textContent.trim().slice(0, 32)}"`);
    const sizes = texts.map(t => parseFloat(getComputedStyle(t).fontSize) * scale);
    return {
      svgs: svgs.length, w: vb.width, h: vb.height, label: svg.getAttribute('aria-label') || '',
      minPx: sizes.length ? Math.min(...sizes) : 99, overlaps, cut,
      player: !!st.querySelector('.lx-player'), anim: st.querySelector('.visual')?.dataset.anim,
      capHidden: !!st.querySelector('.caption')?.hidden, check: !!st.querySelector('.lx-check'),
      scrollW: document.documentElement.scrollWidth, innerW: innerWidth,
    };
  }, n);
}

// Drag a moving picture's scrubber from end to end: wherever its blue line stands under a bracket that names a phase of the
// beat (kit/valves.js, phaseBracket), the word on the player is that name. Returns the stretches where it is not.
const phasesApart = (page, n) => page.evaluate(n => {
  const st = document.querySelector(`[data-step="${n}"][data-step-title]`), r = st.querySelector('.lx-player input'), when = st.querySelector('.lx-when'), wrong = [];
  if (!r || !st.querySelector('[data-phase]') || !st.querySelector('[data-now]') || /% of the cycle$/.test(when.textContent)) return null;
  for (let v = 0; v <= 1000; v += 5) {
    r.value = v; r.dispatchEvent(new Event('input', { bubbles: true }));
    const now = st.querySelector('[data-now]').getBoundingClientRect(), x = (now.left + now.right) / 2;
    const under = [...st.querySelectorAll('[data-phase]')].find(p => { const b = p.getBoundingClientRect(); return x > b.left + 1 && x < b.right - 1; })?.dataset.phase, said = when.textContent;
    if (!under || said === under) continue;
    const last = wrong.at(-1);
    if (last && last.said === said && last.under === under && last.to === v - 5) last.to = v; else wrong.push({ said, under, from: v, to: v });
  }
  return wrong.map(w => `"${w.said}" under the ${w.under} bracket from ${w.from / 10}% to ${w.to / 10}%`);
}, n);

// How tall the spot is on which a tap reaches each link: what lies under a finger, not the box the browser reports.
const tapHeights = (page, sel) => page.$$eval(sel, links => links.map(a => {
  a.scrollIntoView({ block: 'center' });
  const b = a.getClientRects()[0], x = b.left + b.width / 2, mid = b.top + b.height / 2, hit = y => a.contains(document.elementFromPoint(x, y));
  let up = 0, down = 0;
  while (up < 60 && hit(mid - up - 1)) up++;
  while (down < 60 && hit(mid + down + 1)) down++;
  return { name: a.textContent.trim(), px: up + down + 1 };
}));

// One new reader, who opens the lesson and presses Next to the end; then the course page.
async function readThrough(slug) {
  const where = `${slug} [read with Next]`, ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' }), page = await ctx.newPage();
  const kept = () => page.evaluate(s => { const l = JSON.parse(localStorage.getItem('lab-progress-v1') || '{"lessons":{}}').lessons[s]; return l ? { step: l.step, seen: [...l.seen].sort((a, b) => a - b) } : null; }, slug);
  try {
    await page.goto(`${base}/lab/${slug}/`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.documentElement.dataset.lesson === 'ready', null, { timeout: 15000 });
    const n = await page.$$eval('[data-step][data-step-title]', a => a.length);
    // Away to another tab and back: still only opened.
    await page.click('#tab-quiz'); await page.click('#tab-lesson');
    ok(await kept() === null, where, 'opening the lesson already moved the reader\'s place');
    for (let i = 1; i < n; i++) await page.click('[data-step-next]');
    const got = await kept(), missing = Array.from({ length: n }, (_, i) => i).filter(i => !got?.seen.includes(i)).map(i => i + 1);
    ok(got?.step === n - 1, where, `the reader's place is step ${(got?.step ?? -1) + 1} of ${n}`);
    ok(!missing.length, where, `read to the end, and step ${missing.join(', ')} is not counted as seen`);
    await page.goto(`${base}/lab/`, { waitUntil: 'load' });
    await page.waitForFunction(() => !!document.querySelector('[data-lab-resume] .what'), null, { timeout: 15000 });
    const at = await page.evaluate(s => {
      const rows = [...document.querySelectorAll('.lesson[data-slug]')], row = rows.find(r => r.dataset.slug === s), dots = [...document.querySelectorAll(`[data-lab-dot="${s}"]`)], other = rows.find(r => r.dataset.slug !== s);
      return { done: row?.classList.contains('is-done'), state: row?.querySelector('.state')?.textContent, dots: dots.length, open: dots.filter(d => !d.classList.contains('is-done')).length, label: document.querySelector('[data-lab-resume] .label')?.textContent, go: document.querySelector('[data-lab-resume] .go')?.getAttribute('href'), next: `/lab/${other?.dataset.slug}/` };
    }, slug);
    ok(at.done && at.state === `All ${n} steps seen`, where, `the course page's row says "${at.state}"`);
    ok(at.dots > 0 && !at.open, where, `${at.open} of ${at.dots} numbers on the body are not marked done`);
    ok(at.label === 'Next in the course' && at.go === at.next, where, `the card says "${at.label}" and leads to ${at.go}; expected ${at.next}`);
  } catch (e) { bad(where, `stopped: ${String(e.message || e).split('\n')[0]}`); }
  await ctx.close();
}

for (const slug of slugs) {
  const plan = await (await fetch(`${base}/lab/${slug}/plan.json`)).json().catch(() => null);
  if (!ok(plan, slug, 'plan.json does not load')) continue;
  for (const size of SIZES) {
    const where = `${slug} [${size.name}]`;
    const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: !!size.isMobile, hasTouch: !!size.hasTouch });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`${base}/lab/${slug}/`, { waitUntil: 'networkidle' });
    const ready = await page.waitForFunction(() => document.documentElement.dataset.lesson === 'ready', null, { timeout: 15000 }).then(() => true, () => false);
    if (!ok(ready, where, 'the kit never reported ready')) { await ctx.close(); continue; }
    if (owed[slug]) {
      const sw = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      ok(sw[0] <= sw[1], where, `page scrolls sideways (${sw[0]} > ${sw[1]})`);
      ok(!errors.length, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
      await ctx.close();
      continue;
    }
    try {
    const kinds = await page.$$eval('[data-step][data-step-title]', a => a.map(e => e.dataset.kind));
    // Positive control, once per run: plant an overlapping, a too-small and a cut-off label in step 1 and make sure
    // each detector sees its own (a detector that cannot fail proves nothing). The page is reloaded after.
    if (!controlled && size.name === 'phone') {
      controlled = true;
      await page.evaluate(() => { location.hash = '#step-1'; });
      // Plant only into step 1's settled picture, and measure only while all the planted labels are still
      // in it: a re-render after the hash change can replace the SVG and drop them, which once made the
      // control fail at random (round 3: one run in three). Retry a few times before calling it a miss.
      await page.waitForFunction(() => !!document.querySelector('[data-step="1"] .visual svg text'), null, { timeout: 5000 }).catch(() => {});
      // A picture that plays is drawn again on every frame, which wipes what is planted in it: stop it first.
      await page.evaluate(() => document.querySelector('[data-step="1"] .lx-player [data-lx-play][aria-label="Pause"]')?.click());
      const plantedCount = () => page.evaluate(() => document.querySelectorAll('[data-step="1"] .visual svg [data-walk-planted]').length);
      let c = null;
      for (let k = 0; k < 6 && !c; k++) {
        await page.waitForTimeout(120);
        await page.evaluate(() => {
          const svg = document.querySelector('[data-step="1"] .visual svg'), t = svg?.querySelector('text:not([data-walk-planted])');
          if (!t || svg.querySelector('[data-walk-planted]')) return;
          const twin = t.cloneNode(true); twin.setAttribute('data-walk-planted', ''); svg.append(twin);
          const tiny = t.cloneNode(true); tiny.setAttribute('data-walk-planted', ''); tiny.style.fontSize = '9px'; tiny.setAttribute('y', '12'); tiny.textContent = 'planted tiny label'; svg.append(tiny);
          const past = t.cloneNode(true); past.setAttribute('data-walk-planted', ''); past.setAttribute('x', String(svg.viewBox.baseVal.width - 4)); past.setAttribute('y', '60'); past.setAttribute('text-anchor', 'start'); past.textContent = 'planted past the edge'; svg.append(past);
        });
        if (await plantedCount() !== 3) continue;
        const got = await measure(page, 1);
        if (await plantedCount() === 3) c = got;
      }
      if (ok(c, 'walk control', 'could not plant the control labels into a settled step 1 picture')) {
        ok(c.overlaps.length > 0, 'walk control', 'the overlap detector missed a planted duplicate label');
        ok(c.minPx < 11.9, 'walk control', 'the small-text detector missed a planted 9-unit label');
        ok(c.cut.length > 0, 'walk control', 'the edge detector missed a label planted past the edge');
      }
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForFunction(() => document.documentElement.dataset.lesson === 'ready', null, { timeout: 15000 });
    }
    let moving = 0;
    for (let i = 1; i <= kinds.length; i++) {
      const at = `${where} step ${i} (${kinds[i - 1]})`;
      await page.evaluate(i => { location.hash = `#step-${i}`; }, i);
      await page.waitForTimeout(120);
      let m = await measure(page, i);
      if (!ok(m.svgs === 1, at, `${m.svgs} pictures; expected one SVG`)) continue;
      ok(m.w === 480, at, `picture is ${m.w} wide; expected 480`);
      ok(m.h <= 424, at, `picture is ${m.h} tall; at most 420`);
      ok(m.label.length > 30, at, 'the picture needs an aria-label that says what it shows');
      const kind = kinds[i - 1];
      if (plan.checks?.[kind]) {
        ok(m.player, at, 'a step with a prediction must move (it has no player)');
        ok(m.check && m.capHidden, at, 'with its prediction pending, the caption should be hidden behind the question');
        await page.click(`[data-step="${i}"] .lx-skip`).catch(() => bad(at, 'no Skip button on the prediction'));
      }
      if (m.player) {
        moving++;
        if (size.name === 'phone') {
          const cut = new Map();
          for (let v = 100; v < 1000; v += 100) { await page.evaluate(([i, v]) => { const r = document.querySelector(`[data-step="${i}"] .lx-player input`); r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); }, [i, v]); for (const w of (await measure(page, i)).cut) if (w.length > 4) cut.set(w, [...(cut.get(w) || []), v / 10]); }
          ok(!cut.size, at, `labels run past the picture's edge in mid-motion: ${[...cut].slice(0, 3).map(([w, v]) => `${w} at ${v.join(', ')}%`).join('; ')}`);
        }
        await page.evaluate(i => { const r = document.querySelector(`[data-step="${i}"] .lx-player input`); r.value = 1000; r.dispatchEvent(new Event('input', { bubbles: true })); }, i);
        await page.waitForTimeout(60);
        m = await measure(page, i);
        if (size.name === 'wide') { const apart = await phasesApart(page, i); if (apart) ok(!apart.length, at, `the player and the picture name different phases: ${apart.join('; ')}`); }
      }
      ok(!m.overlaps.length, at, `labels overlap: ${m.overlaps.slice(0, 3).join(', ')}`);
      ok(!m.cut.length, at, `labels run past the picture's edge: ${m.cut.slice(0, 3).join(', ')}`);
      if (size.name === 'phone') ok(m.minPx >= 11.9, at, `smallest label renders at ${m.minPx.toFixed(1)} px on a phone; needs 12`);
      ok(m.scrollW <= m.innerW, at, `page scrolls sideways (${m.scrollW} > ${m.innerW})`);
    }
    if (size.name === 'wide') ok(moving >= Math.ceil(kinds.length * MOVING), where, `${moving} of ${kinds.length} steps move; at least ${Math.ceil(kinds.length * MOVING)} should`);
    if (size.name === 'phone') for (const { name, px } of await tapHeights(page, '.site-brand, .intro > .eyebrow a, main > footer a')) ok(px >= 44, where, `"${name}" answers to a tap over ${px} px; a finger needs 44`);
    // Quiz and summary
    await page.click('#tab-quiz');
    const qn = await page.$$eval('#quiz .lx-qs > li', l => l.length);
    ok(qn === plan.quiz.length, where, `quiz shows ${qn} of ${plan.quiz.length} questions`);
    const q = plan.quiz[0];
    await page.locator(`[data-q="${q.id}"] .lx-choices button`, { hasText: q.choices[q.answer] }).first().click();
    const fb = await page.$eval(`[data-q="${q.id}"]`, li => ({ verdict: li.querySelector('.lx-verdict')?.textContent, link: li.querySelector('.lx-review a')?.getAttribute('href') }));
    ok(fb.verdict === 'Right.', where, `answering the first question right shows "${fb.verdict}"`);
    ok(/^#step-\d+$/.test(fb.link || ''), where, 'a quiz answer links back to its step');
    await page.click('#tab-summary');
    const sum = await page.evaluate(() => ({ t: document.querySelectorAll('#summary .lx-takeaways li').length, terms: document.querySelectorAll('#summary .lx-terms dt').length, on: [...document.querySelectorAll('#summary .lx-next a')].map(a => a.getAttribute('href')) }));
    ok(sum.t === plan.takeaways.length, where, `summary shows ${sum.t} of ${plan.takeaways.length} takeaways`);
    ok(sum.terms > 0, where, 'summary lists no terms');
    const nowhere = sum.on.filter(h => h !== '/lab/' && !apps.some(a => h === `/lab/${a.slug}/`));
    ok(sum.on.length && !nowhere.length, where, nowhere.length ? `the summary leads to ${nowhere[0]}, a lesson that is not built` : 'the summary leads nowhere');
    if (size.name === 'phone') {
      const low = await page.$$eval('#summary .lx-terms a', a => a.map(x => Math.round(x.getBoundingClientRect().height)).filter(h => h < 44));
      ok(!low.length, where, `${low.length} links in the summary's terms are under 44 px tall (${low[0]} px)`);
    }
    for (const tab of ['clinical', 'explore']) {
      await page.click(`#tab-${tab}`);
      await page.waitForTimeout(150);
      const sw = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      ok(sw[0] <= sw[1], where, `${tab} tab scrolls sideways (${sw[0]} > ${sw[1]})`);
    }
    if (size.name === 'wide') {
      const left = await page.evaluate(() => [...document.querySelectorAll('#explore select[id$="preset"]')].flatMap(sel => [...sel.options].filter(o => o.value && o.value !== 'custom' && !o.disabled).map(o => o.value).flatMap(v => {
        sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true }));
        return sel.value === v ? [] : [`"${[...sel.options].find(o => o.value === v).textContent}" becomes "${sel.selectedOptions[0]?.textContent}"`];
      })));
      ok(!left.length, where, `a starting point in Explore freely does not stay chosen: ${left.slice(0, 3).join(', ')}`);
    }
    ok(!errors.length, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
    } catch (e) {
      bad(where, `the walk stopped on this lesson: ${String(e.message || e).split('\n')[0]}`);
    }
    await ctx.close();
  }
  if (!owed[slug]) await readThrough(slug);
  process.stdout.write('.');
}
// Chrome is sometimes gone before it says so, and close() would then wait for ever: give it five seconds, then report.
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 5000))]);
console.log('');
const partly = slugs.filter(s => owed[s]);
if (partly.length) console.log(`not on the kit, so walked only for loading, errors and sideways scroll: ${partly.join(', ')}`);
if (problems.length) { console.log(problems.join('\n')); console.log(`\n${problems.length} problems, ${checks} checks.`); process.exit(1); }
console.log(`lab-walk: ${slugs.length} lessons, ${checks} checks, all pass.`);
process.exit(0);
