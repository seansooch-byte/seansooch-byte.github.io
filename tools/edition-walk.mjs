#!/usr/bin/env node
// Walk the edition's pages in a real browser and check what a reader would meet.
// Never shipped (tools/ is export-ignore). Needs an installed Chrome and playwright-core, looked for in
// ~/aa-main/node_modules (set PLAYWRIGHT_FROM to a node_modules folder that has it to look elsewhere).
//   node tools/edition-walk.mjs <base> [part]...      e.g. node tools/edition-walk.mjs http://localhost:8105 'walk, wide'
// <base> must serve the videos too: node tools/colonnade/serve.mjs 8105 does. A part is named by how its name begins.
//
// On a wide screen (1280 x 900) and two phones at the heights Safari really gives them (393 x 659, 375 x 553):
//   - every page loads with no script error, never scrolls sideways, and every image in view has arrived; every link and
//     button has a name, and what a finger presses most is 44 px each way;
//   - the front page opens on its front, with the seven chapters along the foot of the window. It asks no host but the
//     faces' for anything, and fetches no film;
//   - each numeral leads to its chapter's top, with its title and its heading in focus, and its own works on the panels;
//     each work pointed at says its sentence and is the way in on the front panel; opened, it stands alone on the column
//     with its way back. Every such press is one step in the history, and Back or Escape returns to the line it left;
//   - scrolled to, a chapter rests with its head at the top, whichever way the reader came, and the address follows;
//   - the arrow keys go across the chapters and along a list, Enter opens, Escape closes;
//   - an address to a work, or to a name an earlier edition used, opens it where it stands: from another page, reloaded,
//     typed into the open page, and through Search from the front or from another work;
//   - the kept editions' pictures are fetched when a work is opened and not before, and a picture that needs a note
//     (made-up patients) carries it;
//   - the front's words are clear of each other, of the numerals and of the edges in windows of every shape, and the bar
//     names its chapters wherever they fit; the panels carry their chapter's name in an upright window and in no other; in lower windows the chosen work's sentence is still above the bar;
//   - where the scene cannot be drawn, or its card cannot hold the picture or is lost for good, or the light for a look does not come, the page is a
//     list of every work with its picture, from where the reader was; a card that comes back brings the scene back;
//   - a look picked while another is loading, or while the scene opens, is the one that is worn;
//   - with motion a second press wins over the first, and a resize that changes nothing cuts no walk short;
//   - a window that is turned or made another size keeps the reader at their chapter, on the column as in the scene;
//   - what comes late (a picture, the end of loading) does not undo what the reader has done since;
//   - what is written over the scene reads at 4.5 to 1 (large type 3 to 1) where the scene is least kind to it, in the
//     three looks; words on paper read at 4.5 to 1;
//   - the page is drawn at once when the faces' host is silent, and without scripts every work has its picture, its
//     sentence and its way in, and no control that needs a script shows;
//   - "Plain language" swaps both tellings, survives a reload, and switches back;
//   - on a phone the status table's marks and figures fit the screen;
//   - "Ask them all again" asks again, and the slowest address is called by its name;
//   - "/" or the Search button opens the index, typing filters it, the arrows move the choice, Enter or a click goes
//     to the entry, Escape closes it, and "/" typed in its field is a slash;
//     on every page the index finds a lesson, which it reads from the Lab's ledger and not from the page;
//   - an address with a broken percent sign in it does not stop the page's scripts;
//   - a film opens in its dialog with its own file, from the list and from the panel, and lets go of it on close;
//   - the foot sets the look (ivory, night, USA) and the browser's bar follows. With USA posted both photographs
//     arrive, it survives a reload, and every page at every size still loads whole and never scrolls sideways;
//     unposted, no photograph is fetched;
//   - a lesson the ledger adds after the build is counted in the Lab's entry, appears in the printed index in its
//     alphabetical place and in the searched index, as text; a bad slug, a day that does not exist, a title that is not
//     text and a second copy are dropped; a title that looks like markup stays text;
//   - the Lab's course page draws a reader's progress, the resume card and a mixed review of ten questions;
//   - the paper keeps its four part addresses and its table scrolls inside its own frame on a phone.
// A planted defect (a 2,000 px element) must trip the sideways-scroll check, or the walk itself is broken.
// Prints one line per problem and exits 1 if there is any.
import { createRequire } from 'module';
import os from 'node:os';
import path from 'node:path';
const require = createRequire(path.join(process.env.PLAYWRIGHT_FROM || path.join(os.homedir(), 'aa-main', 'node_modules'), '/'));
const { chromium } = require('playwright-core');

const base = (process.argv[2] || '').replace(/\/$/, ''), only = process.argv.slice(3);
if (!base) { console.error('usage: node tools/edition-walk.mjs <base> [part]...'); process.exit(2); }
const problems = [];
let checks = 0;
const ok = (cond, where, what) => { checks++; if (!cond) problems.push(`${where}: ${what}`); return !!cond; };

const SIZES = [['wide', 1280, 900, false], ['phone', 393, 659, true], ['small phone', 375, 553, true]];
const PAGES = [['home', '/'], ['record', '/record/'], ['paper', '/two-stories/'], ['lab', '/lab/'], ['status', '/status/'], ['not found', '/404.html']];
const browser = await chromium.launch({ channel: 'chrome', headless: true });
// Each part opens its own window with its own storage, so parts can run side by side: AT_ONCE of them, the longest first.
const jobs = [], AT_ONCE = 3;
const job = (name, weight, run) => { if (!only.length || only.some(part => name.startsWith(part))) jobs.push({ name, weight, run }); };

async function open(size, path, extra = {}) {
  const [name, width, height, mobile] = size;
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce', ...extra });
  // steps counts what the page adds to the history: Chrome's own count stops at fifty, and Back does not lower it
  await ctx.addInitScript(() => { window.steps = 0; const push = history.pushState; history.pushState = function (...a) { window.steps++; return push.apply(this, a); }; });
  // lettered holds what the page writes on the pictures it draws for the panels
  await ctx.addInitScript(() => { window.lettered = []; for (const c of [window.OffscreenCanvasRenderingContext2D, window.CanvasRenderingContext2D]) if (c) { const write = c.prototype.fillText; c.prototype.fillText = function (t, ...a) { window.lettered.push(t); return write.call(this, t, ...a); }; } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // A dropped connection is reported by the network layer as a console error; a missing or failing file is caught by its status below.
  page.on('console', m => { if (m.type() === 'error' && m.location().url.startsWith(base) && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
  page.on('response', r => { if (r.url().startsWith(base) && r.status() >= 400 && !r.url().includes('/favicon.ico')) errors.push(`${r.status()} ${r.url()}`); });
  // A file the server dropped (python's http.server does, when many ask at once) leaves a page half dressed: say so by name.
  page.on('requestfailed', r => { if (r.url().startsWith(base) && !/ERR_ABORTED|ERR_BLOCKED/.test(r.failure()?.errorText || '')) problems.push(`${name} ${path}: the server dropped ${r.url()} (${r.failure()?.errorText})`); });
  await page.goto(base + path, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  return { ctx, page, errors, name };
}
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const walkDown = page => page.evaluate(async () => {
  for (let y = 0; y < document.documentElement.scrollHeight; y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); }
  scrollTo(0, 0);
  const due = [...document.images].filter(i => i.offsetParent && !i.closest('details:not([open])'));      // a folded picture is not due
  await Promise.all(due.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; setTimeout(r, 8000); })));
  return due.filter(i => !i.naturalWidth).map(i => i.getAttribute('src'));
});

// ---------- every page at every size
for (const size of SIZES) {
  for (const [label, path] of PAGES) {
    job(`pages, ${label}, ${size[0]}`, label === 'home' ? 4 : 1, async () => {
    const { ctx, page, errors, name } = await open(size, path);
    const where = `${label}, ${name}`;
    ok(await page.evaluate(() => document.documentElement.classList.contains('js')), where, 'scripts did not start');
    const broken = await walkDown(page);
    ok(broken.length === 0, where, `images did not load: ${broken.join(', ')}`);
    ok(await sideways(page) <= 0, where, `the page scrolls sideways by ${await sideways(page)} px`);
    ok(await page.locator('h1').count() === 1, where, 'not exactly one h1');
    const unnamed = await page.evaluate(() => [...document.querySelectorAll('a[href], button')]
      .filter(e => e.offsetParent && !e.closest('[aria-hidden=true]') && !(e.textContent.trim() || e.getAttribute('aria-label') || [...e.querySelectorAll('img')].some(i => i.alt)))
      .map(e => e.outerHTML.slice(0, 80)));
    ok(unnamed.length === 0, where, `links or buttons with no name: ${unnamed.slice(0, 3).join(' | ')}`);
    const small = await page.evaluate(() => [...document.querySelectorAll('.bar a, .numerals a, .rest a, .me, .foot nav a, .foot button, .open, .btn')]
      .filter(e => e.offsetParent && getComputedStyle(e).visibility === 'visible').filter(e => { const r = e.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).map(e => e.textContent.trim().slice(0, 20)));
    ok(small.length === 0, where, `under a finger's 44 px: ${small.join(', ')}`);
    if (label === 'status') {      // the table sits in a box that may scroll, so the page's own width would not show this
      const cut = await page.evaluate(() => [...document.querySelectorAll('.uptime [data-spark], .uptime td')].filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth).length);
      ok(cut === 0, where, `${cut} cells of the status table run off the screen`);
    }
    if (label === 'not found') ok(await page.locator('.lost-links a[href^="/#"]').count() === 7, where, 'a reader who is lost is not offered the seven chapters');
    if (label === 'home' && name !== 'wide') {
      // control: the check above must be able to fail
      await page.evaluate(() => { const d = document.createElement('div'); d.id = 'planted'; d.style.cssText = 'width:2000px;height:1px'; document.body.append(d); });
      ok(await sideways(page) > 0, where, 'CONTROL: a planted 2,000 px element did not trip the sideways-scroll check');
      await page.evaluate(() => document.getElementById('planted').remove());
    }
    ok(errors.length === 0, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
    await ctx.close();
    });
  }
}

// ---------- the USA theme, posted, on every page at every size
for (const size of SIZES) {
  for (const [label, path] of PAGES) {
    job(`posted, ${label}, ${size[0]}`, label === 'home' ? 6 : 3, async () => {
    const { ctx, page, errors, name } = await open(size, '/404.html');
    const where = `${label}, ${name}, USA`;
    const fetched = [];
    page.on('request', r => { if (r.url().includes('/v4/usa/')) fetched.push(r.url()); });
    await page.goto(base + path, { waitUntil: 'load' });
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(300);
    ok(fetched.length === 0, where, `unposted, the page fetched ${fetched.length} of the theme's photographs`);
    ok(await page.evaluate(() => !document.querySelector('.posted').offsetParent && !document.querySelector('.when-posted').offsetParent), where, 'unposted, the theme shows');
    await page.locator('[data-theme-set=usa]').click();
    ok(await page.evaluate(() => document.documentElement.getAttribute('data-theme') === 'usa' && getComputedStyle(document.documentElement).backgroundColor === 'rgb(243, 246, 250)'), where, 'the button did not post the theme, or the ground is not white');
    ok(await page.locator('[data-theme-set=usa]').getAttribute('aria-pressed') === 'true' && await page.locator('[data-theme-set=light]').getAttribute('aria-pressed') === 'false', where, 'the buttons do not say the theme is posted');
    ok(await page.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].every(m => m.content === '#f3f6fa')), where, "the browser's bar did not follow");
    await page.waitForFunction(() => [...document.querySelectorAll('.jet img')].every(i => i.complete && i.naturalWidth > 0), null, { timeout: 8000 }).catch(() => {});
    ok(await page.evaluate(() => { const i = [...document.querySelectorAll('.jet img')]; return i.length === 2 && i.every(x => x.naturalWidth > 0 && x.getBoundingClientRect().height >= 120); }), where, 'a photograph did not arrive');
    await page.reload({ waitUntil: 'load' });
    ok(await page.evaluate(() => document.documentElement.getAttribute('data-theme') === 'usa'), where, 'the theme was forgotten on reload');
    await page.evaluate(() => document.querySelector('.jet').scrollIntoView());      // they are asked for when a reader comes near
    await page.waitForFunction(() => [...document.querySelectorAll('.jet img')].every(i => i.complete && i.naturalWidth > 0), null, { timeout: 8000 }).catch(() => {});
    ok(await page.evaluate(() => [...document.querySelectorAll('.jet img')].every(i => i.naturalWidth > 0)), where, 'after a reload a photograph did not arrive');
    const broken = await walkDown(page);
    ok(broken.length === 0, where, `images did not load: ${broken.join(', ')}`);
    ok(await sideways(page) <= 0, where, `the page scrolls sideways by ${await sideways(page)} px`);
    ok(await page.evaluate(() => { const c = document.querySelector('.foot'); return [...c.querySelectorAll('.when-posted')].every(e => e.offsetParent) && c.textContent.includes('does not imply or constitute'); }), where, 'the imagery notice does not show');
    await page.locator('[data-theme-set=light]').click();
    ok(await page.evaluate(() => !document.documentElement.hasAttribute('data-theme') && !document.querySelector('.posted').offsetParent && [...document.querySelectorAll('meta[name="theme-color"]')].every(m => m.content === '#f6efe3')), where, '"Ivory" did not take the theme down');
    ok(errors.length === 0, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
    await ctx.close();
    });
  }
}

// ---------- the front page as a walk: its numerals, its works, its addresses, wide and phone
const scene = page => page.waitForFunction(() => !document.documentElement.classList.contains('place') || document.querySelector('.stage canvas').classList.contains('on'), null, { timeout: 30000 });
const done = page => page.waitForFunction(() => window.Colonnade.place.done, null, { timeout: 30000 });
const still = (page, frames = 12) => page.evaluate(n => new Promise(rest => { let y = -1, same = 0; const look = () => { same = scrollY === y ? same + 1 : 0; y = scrollY; if (same > n) rest(); else requestAnimationFrame(look); }; look(); }), frames);
// What a reader has in front of them. "top" is how far the head of the chapter is from where it should rest: the top of the
// window, or the lower edge of the picture in a tall one.
const here = page => page.evaluate(() => {
  const root = document.documentElement, at = root.dataset.at, c = document.getElementById(at), focus = document.activeElement, r = focus.getBoundingClientRect();
  const cut = root.classList.contains('place') && parseFloat(getComputedStyle(root).scrollPaddingTop) || 0, bar = document.querySelector('.numerals').getBoundingClientRect().top;
  const back = c && c.querySelector('.back'), way = c && c.querySelector('.is-on .open'), press = document.querySelector('.press');
  return { at, hash: location.hash.slice(1), title: document.title, y: Math.round(scrollY), steps: window.steps, current: (document.querySelector('.numerals [aria-current]')?.hash || '').slice(1),
    top: Math.round((c || document.querySelector('.front')).getBoundingClientRect().top - (c ? cut : 0)), tall: !!c && c.offsetHeight > innerHeight - cut + 1, on: c?.querySelector('.is-on')?.id || '', open: c?.querySelector('.is-open')?.id || '',
    focus: focus.id || focus.closest('[id]')?.id || focus.tagName, seen: r.top >= cut - 1 && r.bottom <= bar + 1, back: back && back.offsetParent ? Math.round(back.getBoundingClientRect().top - cut) : null,
    press: press && !press.hidden && !!way && press.href === way.href };
});
const told = now => JSON.stringify(now);
const search = async (page, words) => { await page.keyboard.press('/'); await page.keyboard.type(words); await page.keyboard.press('Enter'); await still(page); };

for (const size of [SIZES[0], SIZES[1]]) {
  job(`walk, ${size[0]}`, 12, async () => {
  const { ctx, page, errors, name } = await open(size, '/404.html');
  const where = `home, ${name}`, wide = name === 'wide', asked = [];
  page.on('request', r => { if (!r.url().startsWith(base) || /\/videos\/.*mp4/.test(r.url())) asked.push(r.url()); });
  await page.goto(base + '/', { waitUntil: 'load' });
  await scene(page);
  let now = await here(page);
  ok(now.at === 'top' && now.y === 0 && !now.current, where, `the page does not open on its front: ${told(now)}`);
  ok(await page.evaluate(() => !!window.Colonnade.place), where, 'CONTROL: the scene did not open in this browser, so the walk was not checked');
  ok(asked.every(u => /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u)), where, `the front asked for ${asked.slice(0, 3).join(', ')}`);
  ok(await page.evaluate(() => document.querySelectorAll('.numerals a').length === 7 && document.querySelector('.numerals').getBoundingClientRect().bottom <= innerHeight + 1), where, 'the seven chapters are not at the foot of the window');

  // every chapter by its numeral, every work by its name
  const list = await page.evaluate(() => [...document.querySelectorAll('.chapter')].map(c => [c.id, c.dataset.name, [...c.querySelectorAll('.work')].map(l => l.id)]));
  for (const [id, title, works] of list) {
    const at = `${where}, ${id}`, was = (await here(page)).steps;
    await page.locator(`.numerals a[href="#${id}"]`).click();
    await still(page);
    now = await here(page);
    ok(now.at === id && now.hash === id && now.top === 0 && now.title === `${title} · Sean Sooch` && now.focus === `${id}-h` && now.seen && now.current === id && now.steps === was + 1, at, `its numeral did not lead to its top, named and in focus: ${told(now)}`);
    await page.waitForFunction(n => window.Colonnade.place.boxes().filter(b => b.kind === 'panel').length === n, Math.min(4, works.length), { timeout: 8000 }).catch(() => {});      // a film's still may take its time
    const stands = await page.evaluate(() => { const b = window.Colonnade.place.boxes(); return { panels: b.filter(x => x.kind === 'panel').map(x => x.seat).sort().join(''), chapters: [...new Set(b.filter(x => x.kind === 'panel').map(x => x.ch))].join() }; });
    ok(stands.panels === '0123'.slice(0, works.length) && stands.chapters === String(list.findIndex(c => c[0] === id)), at, `the panels in front of it are ${told(stands)}`);
    for (const work of works) {
      if (wide) await page.locator(`#${work} .name`).hover(); else { await page.locator(`#${work}`).evaluate(e => e.scrollIntoView()); await still(page); }
      if (wide) await page.waitForFunction(i => { const p = document.querySelector('.press'); return !p.hidden && p.href === document.querySelector(`#${i} .open`).href; }, work, { timeout: 5000 }).catch(() => {});
      now = await here(page);
      const said = await page.evaluate(i => { const c = document.getElementById(i).closest('.works'), bar = document.querySelector('.numerals').getBoundingClientRect().top, l = document.querySelector(`#${i} .line`).getBoundingClientRect(); return { shown: getComputedStyle(document.querySelector(`#${i} .line`)).visibility === 'visible', over: Math.round(l.bottom - bar), apart: c.classList.contains('is-few') || [...c.querySelectorAll('.line')].filter(x => getComputedStyle(x).visibility === 'visible').length === 1 }; }, work);
      if (wide) ok(now.on === work && now.press && said.shown && said.apart && said.over <= 0, at, `${work}, pointed at, is not the one in front with its sentence said: ${told([now, said])}`);
      else ok(said.shown, at, `${work} does not say its sentence`);
      const before = now.steps;
      await page.locator(`#${work} .name`).click();
      await still(page);
      now = await here(page);
      ok(now.hash === work && now.open === work && now.on === work && now.focus === work && now.seen && now.back >= 0 && now.top === 0 && now.steps === before + 1, at, `${work} did not open on the column with its way back: ${told(now)}`);
      const shown = await page.evaluate(i => { const w = document.getElementById(i), b = w.querySelector('.open').getBoundingClientRect(); return { alone: [...w.closest('.works').children].filter(l => l.offsetParent).length === 1, way: b.height >= 44 && b.width > 60, more: !w.querySelector('.more') || [...w.querySelectorAll('.more > :not(summary)')].some(e => e.offsetParent), over: document.documentElement.scrollWidth - document.documentElement.clientWidth }; }, work);
      ok(shown.alone && shown.way && shown.more && shown.over <= 0, at, `${work}, opened, lacks its way in or the rest about it, or runs off the side: ${told(shown)}`);
      if (wide) await page.keyboard.press('Escape'); else await page.goBack();
      await still(page);
      now = await here(page);
      ok(now.hash === id && !now.open && now.focus === work && now.seen, at, `leaving ${work} did not return to it in the list: ${told(now)}`);
    }
  }
  await page.locator('.numerals a[href="#II"]').click();
  await page.locator('.numerals a[href="#V"]').click();
  await page.goBack();
  await still(page);
  now = await here(page);
  ok(now.at === 'II' && now.top === 0 && now.focus === 'II-h', where, `Back did not return to the chapter before: ${told(now)}`);

  // scrolled to, a chapter rests with its head at the top, whichever way the reader came
  if (wide) for (const [from, way, rest] of [['VII', -1, ['VI', 'V', 'IV', 'III', 'II', 'I']], ['I', 1, ['II', 'III', 'IV', 'V', 'VI', 'VII']]]) {
    await page.locator(`.numerals a[href="#${from}"]`).click();
    await still(page);
    await page.mouse.move(300, 300);
    for (const id of rest) {
      await page.mouse.wheel(0, way * 700);                             // more than half a window: less is left, and the page goes back to where it was
      await still(page, 25);
      now = await here(page);
      ok(now.at === id && (now.top === 0 || now.tall && now.top < 0), where, `scrolled ${way < 0 ? 'up' : 'down'} to ${id}, the page rests at ${now.at}, ${now.top} px from its head`);
    }
    await page.waitForTimeout(350);
    ok((await here(page)).hash === rest.at(-1), where, 'the address did not follow the scroll');
  }

  // by keyboard: across the chapters, along a list, into a work and out
  await page.locator('.numerals a[href="#I"]').click();
  await still(page);
  await page.keyboard.press('ArrowRight');
  await still(page);
  ok((await here(page)).at === 'II', where, 'the right arrow did not lead to the next chapter');
  await page.keyboard.press('ArrowLeft');
  await still(page);
  await page.locator('#step2 .name').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  now = await here(page);
  ok(now.focus === list[0][2][2] && now.on === now.focus && now.seen, where, `two presses of the down arrow did not reach the third work: ${told(now)}`);
  await page.keyboard.press('Enter');
  await still(page);
  ok((await here(page)).open === list[0][2][2], where, 'Enter did not open the work');
  await page.keyboard.press('Escape');

  // by address: from another page, reloaded, typed into the open page, and through the index
  const lessons = (await (await fetch(base + '/lab/apps.json')).json()).length;
  for (const [id, chapter, work] of [['lab', 'I', 'lab'], ['handoff', 'I', 'handoff'], ['three-roads-from-here', 'VI', 'three-roads-from-here'], ['tccc', 'II', 'tccc'], ['world-military', 'II', ''], ['ch4', 'VI', ''], ['III', 'III', '']]) {
    await page.goto('about:blank');
    await page.goto(base + '/#' + id, { waitUntil: 'load' });
    for (const how of ['opened', 'reloaded', 'typed']) {
      if (how === 'reloaded') await page.reload({ waitUntil: 'load' });
      if (how === 'typed') { await page.evaluate(() => { location.hash = 'V'; }); await still(page); await page.evaluate(i => { location.hash = i; }, id); }
      await page.waitForTimeout(60);
      await still(page);
      now = await here(page);
      ok(now.at === chapter && now.open === work && now.top === 0 && (!work || now.back >= 0), where, `/#${id}, ${how}, led to ${told(now)}`);
      if (how === 'typed') ok(now.focus === (work || chapter + '-h') && now.seen, where, `/#${id}, typed, left the focus on ${now.focus}`);
    }
    if (id === 'lab') {
      await page.waitForFunction(() => !document.querySelector('[data-lessons]').hidden, null, { timeout: 5000 }).catch(() => {});
      ok((await page.locator('[data-lessons]').innerText()).trim() === `${lessons} lessons`, where, `the Lab counts "${await page.locator('[data-lessons]').innerText()}" of ${lessons}`);
    }
  }
  for (const [from, words, chapter, work] of [['/', 'patient handoff', 'I', 'handoff'], ['/#handoff', 'patient handoff', 'I', 'handoff'], ['/', 'great books', 'V', 'greatbooks'], ['/#III', 'risk stack', 'VI', 'the-frontier-ai-risk-stack']]) {
    await page.goto('about:blank');
    await page.goto(base + from, { waitUntil: 'load' });
    await search(page, words);
    await page.waitForTimeout(60);
    await still(page);
    now = await here(page);
    ok(now.at === chapter && now.open === work && now.top === 0 && now.back >= 0 && now.focus === work && now.seen, where, `searched for "${words}" from ${from}, the page is at ${told(now)}`);
  }

  // the rest about a work: its kept editions, fetched only when it is opened
  await page.goto('about:blank');
  await page.goto(base + '/#III', { waitUntil: 'load' });
  await scene(page);
  ok(await page.evaluate(() => performance.getEntriesByType('resource').filter(e => /-e\d+(-720)?\.webp/.test(e.name)).length) === 0, where, 'an earlier edition\'s picture was fetched before anyone asked');
  for (const id of ['agi', 'handoff']) {
    await page.evaluate(i => { location.hash = i; }, id);
    await page.waitForFunction(i => document.getElementById(i).classList.contains('is-open'), id, { timeout: 3000 }).catch(() => {});
    await page.locator(`#${id} .before`).scrollIntoViewIfNeeded();
    await page.waitForFunction(i => [...document.querySelectorAll(`#${i} .before img`)].every(x => x.complete && x.naturalWidth > 0), id, { timeout: 15000 }).catch(() => {});
    ok(await page.evaluate(i => { const m = [...document.querySelectorAll(`#${i} .before img`)]; return m.length >= 1 && m.every(x => x.naturalWidth > 0 && x.getBoundingClientRect().width > 100); }, id), where, `${id}: an earlier edition's picture did not load`);
  }
  const noted = await page.evaluate(() => [...document.querySelectorAll('#handoff figcaption')].map(c => c.textContent));
  ok(noted.length >= 1 && noted.every(t => t.includes('Synthetic patients')), where, `the handoff tracker's earlier picture reads: ${noted.join(' | ') || 'nothing'}`);
  ok(await sideways(page) <= 0, where, 'the opened work makes the page scroll sideways');

  // plain language
  await page.goto('about:blank');
  await page.goto(base + '/#step2', { waitUntil: 'load' });
  const shown = () => page.evaluate(() => { const p = document.querySelector('#step2 .say'); return { t: !!p.querySelector('.t').offsetParent, p: !!p.querySelector('.p').offsetParent }; });
  ok((await shown()).t && !(await shown()).p, where, 'the technical telling is not the one shown first');
  await page.locator('[data-voice-toggle]').first().click();
  ok(await page.evaluate(() => document.documentElement.dataset.voice === 'plain'), where, '"Plain language" did not swap the telling');
  const again = async () => { await page.goto('about:blank'); await page.goto(base + '/#step2', { waitUntil: 'load' }); };      // the button is in the foot, and the address has followed the reader there
  await again();
  ok(!(await shown()).t && (await shown()).p, where, 'plain language was not shown, or was forgotten by the next visit');
  ok(await page.locator('[data-voice-toggle]').first().getAttribute('aria-pressed') === 'true', where, 'the button does not say plain language is on');
  await page.locator('[data-voice-toggle]').first().click();
  await again();
  ok((await shown()).t, where, 'the technical telling did not come back');

  // the index
  await page.keyboard.press('/');
  ok(await page.evaluate(() => document.getElementById('palette').open), where, '"/" did not open the index');
  await page.keyboard.type('risk');
  const hits = await page.locator('#palette-list li').allInnerTexts();
  ok(hits.some(h => h.includes('The Frontier AI Risk Stack')), where, `"risk" found: ${hits.slice(0, 3).join(' / ')}`);
  await page.keyboard.type('/');
  ok(await page.locator('#palette-q').inputValue() === 'risk/', where, '"/" typed in the index field was not a slash');
  await page.keyboard.press('Escape');
  ok(await page.evaluate(() => !document.getElementById('palette').open), where, 'Escape did not close the index');
  await page.locator('[data-palette-open]').first().click();
  ok(await page.evaluate(() => document.getElementById('palette').open && document.activeElement.id === 'palette-q'), where, 'the Search button did not open the index with its field ready');
  await page.keyboard.type('edition');
  const chosen = () => page.evaluate(() => [...document.querySelectorAll('#palette-list li')].findIndex(li => li.getAttribute('aria-selected') === 'true'));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  ok(await chosen() === 2, where, `two presses of the down arrow chose entry ${await chosen()}`);
  await page.keyboard.press('ArrowUp');
  ok(await chosen() === 1 && await page.evaluate(() => document.getElementById('palette-q').getAttribute('aria-activedescendant') === 'palette-1'), where, 'the up arrow did not move the choice back, or the field does not say which entry is chosen');
  await page.locator('#palette-q').fill('record');
  await page.locator('#palette-list li', { hasText: 'Counted and measured' }).click();
  await page.waitForURL('**/record/#record', { timeout: 5000 }).catch(() => {});
  ok(await page.evaluate(() => location.pathname === '/record/' && location.hash === '#record'), where, 'a click on an entry on another page did not go to it');

  // films: from the list, and from the panel in front of the numeral
  await page.goto(base + '/#VII', { waitUntil: 'load' });
  await scene(page);
  await page.waitForFunction(() => !document.querySelector('.press').hidden, null, { timeout: 8000 }).catch(() => {});
  const want = await page.locator('#VII .open').first().getAttribute('data-film'), film = 'the film did not open with its own file';
  const playing = () => page.evaluate(w => document.getElementById('film-dialog').open && document.querySelector('#film-dialog video').src.endsWith(w) && location.pathname === '/', want);
  const letGo = () => !document.getElementById('film-dialog').open && !document.querySelector('#film-dialog video').getAttribute('src');
  for (const from of ['#VII .open', '.press']) {
    await page.mouse.move(2, 2);                                              // a list under the pointer would choose another film
    await page.locator('#VII .name').first().focus();
    await page.waitForTimeout(400);
    await page.locator(from).first().click({ timeout: 5000 });
    ok(await playing(), where, `${from}: ${film}`);
    if (await page.evaluate(() => document.getElementById('film-dialog').open)) await page.locator('[data-film-close]').click();
    await page.waitForFunction(letGo, null, { timeout: 3000 }).catch(() => {});   // the dialog's close event is a task later
    ok(await page.evaluate(letGo), where, 'the film was not let go on close');
  }

  // the looks
  await page.locator('[data-theme-set=dark]').click();
  ok(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor) === 'rgb(17, 29, 41)', where, '"Night" did not darken the ground');
  await page.reload({ waitUntil: 'load' });
  ok(await page.evaluate(() => document.documentElement.getAttribute('data-theme') === 'dark' && document.querySelector('[data-theme-set=dark]').getAttribute('aria-pressed') === 'true'), where, 'night was forgotten on reload');
  await page.locator('[data-theme-set=light]').click();
  ok(await page.evaluate(() => !document.documentElement.hasAttribute('data-theme')), where, '"Ivory" left a theme set');
  ok(errors.length === 0, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
  });
}

// ---------- the front in windows of every shape: its words clear of each other, of the numerals and of the edges
job('front, shapes', 6, async () => {
  for (const [w, h] of [[2560, 1300], [1440, 900], [1024, 768], [932, 430], [844, 390], [820, 1180], [768, 1024], [690, 500], [667, 375], [640, 360], [430, 932], [375, 667], [320, 568]]) {
    const { ctx, page, errors } = await open([`${w} x ${h}`, w, h, false], '/'), where = `front, ${w} x ${h}`;
    await scene(page);
    const written = await page.evaluate(() => [...document.querySelectorAll('.numerals .named')].filter(n => window.lettered.includes(n.textContent)).length);
    ok(written === (w > h ? 0 : 7), where, `${written} panels were lettered with their chapter's name; an upright window letters all seven and a wide one none`);
    const seen = await page.evaluate(() => {
      const text = [], it = document.createTreeWalker(document.querySelector('.front'), NodeFilter.SHOW_TEXT), bad = [], bar = document.querySelector('.numerals').getBoundingClientRect();
      while (it.nextNode()) if (it.currentNode.data.trim()) { const g = document.createRange(), size = parseFloat(getComputedStyle(it.currentNode.parentElement).fontSize); g.selectNodeContents(it.currentNode); for (const r of g.getClientRects()) if (r.width > 1) text.push({ t: it.currentNode.data.trim(), x0: r.left, x1: r.right, y0: r.top + (r.height - .75 * size) / 2, y1: r.bottom - (r.height - .75 * size) / 2 }); }      // the letters, not their line
      const meet = (a, b) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1;
      text.forEach((a, i) => { text.slice(i + 1).forEach(b => { if (meet(a, b)) bad.push(`"${a.t}" lies on "${b.t}"`); }); if (a.x0 < 0 || a.x1 > innerWidth || a.y0 < 0 || a.y1 > bar.top) bad.push(`"${a.t}" runs out of the window`); });
      if (window.Colonnade.place) for (const b of window.Colonnade.place.boxes()) for (const a of text) if (meet(a, b)) bad.push(`"${a.t}" lies on ${b.kind} ${b.ch + 1}`);
      const named = [...document.querySelectorAll('.numerals a')].map(a => [a.querySelector('.num').getBoundingClientRect(), a.querySelector('.named').getBoundingClientRect()]).map(([n, t]) => [n.left, Math.max(n.right, t.width > 2 ? t.right : 0)]);
      named.forEach(([l, r], i) => { if (l < 0 || r > innerWidth || i && l < named[i - 1][1] + 6) bad.push(`the bar's ${i + 1} is crowded or cut`); });
      return { bad, words: text.length, names: document.querySelector('.named').getBoundingClientRect().width > 2, over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    ok(seen.words >= 4 && !seen.bad.length && seen.over <= 0, where, seen.bad.join('; ') || told(seen));
    ok(seen.names === (w >= 768), where, seen.names ? 'the bar names its chapters where there is no room' : 'the bar has room for the chapters\' names and leaves them out');
    ok(errors.length === 0, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
});

// ---------- in a lower window the sentence of the chosen work is still above the bar, in the chapters that say the most
job('chapters, heights', 5, async () => {
  const { ctx, page } = await open(['heights', 1440, 900, false], '/#I');
  await scene(page);
  for (const [w, h] of [[1440, 900], [1440, 840], [1440, 789], [1366, 657], [1280, 600], [1024, 768], [2560, 1300], [1920, 940]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const id of ['I', 'III', 'V', 'VI', 'VII']) {
      await page.evaluate(i => { location.hash = i; }, id);
      await page.waitForFunction(i => document.documentElement.dataset.at === i, id, { timeout: 3000 }).catch(() => {});
      await still(page, 3);
      const r = await page.evaluate(i => { const c = document.getElementById(i), bar = document.querySelector('.numerals').getBoundingClientRect().top; return { tall: c.offsetHeight - innerHeight, over: Math.max(...[...c.querySelectorAll('.line')].map(l => { const g = document.createRange(); g.selectNodeContents(l); return g.getBoundingClientRect().bottom; })) - bar }; }, id);
      ok(r.tall <= 0 && r.over <= 0, `${id}, ${w} x ${h}`, `the last sentence ends ${Math.round(r.over)} px past the bar, and the chapter is ${r.tall} px taller than the window`);
    }
  }
  await ctx.close();
});

// ---------- where the scene cannot be drawn the page is a list, and every address still leads to its own work
job('no scene', 5, async () => {
  const none = () => { HTMLCanvasElement.prototype.getContext = (get => function (kind, ...more) { return kind === 'webgl2' ? null : get.call(this, kind, ...more); })(HTMLCanvasElement.prototype.getContext); };
  const poor = () => { const make = WebGL2RenderingContext.prototype.renderbufferStorageMultisample; WebGL2RenderingContext.prototype.renderbufferStorageMultisample = function (to, samples, ...a) { if (samples < 2) make.call(this, to, samples, ...a); }; };
  for (const [label, prepare] of [['the card refuses', none], ['no WebGL2 at all', () => { delete window.WebGL2RenderingContext; }], ['the card opens and cannot hold the picture', poor]]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' }), page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await ctx.addInitScript(prepare);
    const where = `home, ${label}`, top = id => page.evaluate(i => Math.round(document.getElementById(i).getBoundingClientRect().top), id);
    for (const id of ['handoff', 'masters', 'skubal-farewell', 'III']) {
      await page.goto('about:blank');
      await page.goto(base + '/#' + id, { waitUntil: 'load' });
      await page.waitForFunction(() => !document.documentElement.classList.contains('place'), null, { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(300);
      ok(await page.evaluate(() => !document.documentElement.classList.contains('place') && [...document.querySelectorAll('.work')].every(w => w.offsetParent && w.querySelector('.shot').offsetParent)), where, `/#${id}: the page is not a list of every work with its picture`);
      ok(await top(id) >= -1 && await top(id) < 60, where, `/#${id} left the work ${await top(id)} px from the top of the window`);
    }
    await page.goto('about:blank');                                           // from the plain address: by itself, without a script, Chrome goes back to a hash and not to the place
    await page.goto(base + '/', { waitUntil: 'load' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('place'), null, { timeout: 8000 }).catch(() => {});
    await page.mouse.move(600, 400);
    await page.mouse.wheel(0, 2500);                                          // a place Chrome writes down: one a reader scrolled to
    await page.waitForTimeout(1500);
    const left = await page.evaluate(() => scrollY);
    await page.locator('.numerals a[href="#VI"]').click();
    await still(page);
    ok(await top('VI') >= -1 && await top('VI') < 60, where, 'a numeral does not lead to its chapter in the list');
    await page.goBack();
    await page.waitForTimeout(200);
    await still(page);
    ok(left > 0 && Math.abs(await page.evaluate(() => scrollY) - left) < 5, where, `Back returned to ${await page.evaluate(() => scrollY)} px, not to where the reader was (${left})`);
    await page.evaluate(() => { location.hash = 'editions'; });
    await page.waitForURL('**/record/#editions', { timeout: 5000 }).catch(() => {});
    ok(await page.evaluate(() => location.pathname) === '/record/', where, 'an anchor that moved was not sent on to the record');
    ok(errors.length === 0, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
});

// ---------- a graphics card that is lost: the scene comes back as it was, or the page becomes the list
job('lost card', 4, async () => {
  const lose = page => page.evaluate(() => { window.card = document.querySelector('.stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); window.card.loseContext(); });
  {
    const { ctx, page, errors } = await open(SIZES[0], '/#III'), where = 'home, lost card';
    await scene(page);
    await lose(page);
    await page.waitForTimeout(200);
    await page.locator('.numerals a[href="#V"]').click();
    await page.evaluate(() => window.card.restoreContext());
    await page.waitForFunction(() => window.Colonnade.place.done && document.querySelector('.stage canvas').classList.contains('on'), null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(500);
    const back = await page.evaluate(() => ({ panels: window.Colonnade.place.boxes().filter(b => b.kind === 'panel').length, on: document.querySelector('.stage canvas').classList.contains('on'), at: document.documentElement.dataset.at }));
    ok(back.on && back.at === 'V' && back.panels === 4, where, `the card came back to ${told(back)}`);
    ok(errors.length === 0, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
  const { ctx, page, errors } = await open(SIZES[0], '/#masters'), where = 'home, card lost for good';
  await scene(page);
  await lose(page);
  await page.waitForFunction(() => !document.documentElement.classList.contains('place'), null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => !document.documentElement.classList.contains('place')), where, 'the page still waits for a scene that is gone');
  ok(await page.evaluate(() => { const t = document.getElementById('masters').getBoundingClientRect().top; return t >= -1 && t < 60; }), where, 'the reader lost their place');
  ok(await page.evaluate(() => !document.querySelector('.numerals [aria-current]') && !document.title.includes('·')), where, `the list still says it is at one place: ${await page.title()}`);
  ok(errors.length === 0, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
});

// ---------- the looks when the light is slow, fails, or is changed while the scene opens
job('looks, slow', 4, async () => {
  const state = page => page.evaluate(() => ({ on: document.querySelector('.stage canvas').classList.contains('on'), still: [...document.querySelectorAll('.still img')].filter(i => i.offsetWidth).map(i => i.currentSrc.replace(/.*\/|\?.*/g, '')).join(), place: document.documentElement.classList.contains('place') }));
  const night = page => page.evaluate(() => { document.querySelector('[data-theme-set=dark]').click(); });
  const lightOf = page => page.evaluate(() => { const c = document.querySelector('.stage canvas'), k = document.createElement('canvas'), x = k.getContext('2d'); k.width = k.height = 4; return new Promise(r => requestAnimationFrame(() => { window.Colonnade.place.paint(null); requestAnimationFrame(() => { x.drawImage(c, 0, 0, 4, 4); r(x.getImageData(0, 0, 1, 1).data[0]); }); })); });
  {
    const { ctx, page, errors } = await open(SIZES[0], '/'), where = 'home, slow night';
    await scene(page);
    let let_ = null; const held = new Promise(r => { let_ = r; });
    await page.route('**/v5/light/night-*', async r => { await held; await r.continue(); });
    await night(page);
    await page.waitForTimeout(250);
    let now = await state(page);
    ok(!now.on && now.still === 'first-wide-night.webp', where, `while the night's light is on its way the front shows ${told(now)}`);
    let_();
    await scene(page);
    now = await state(page);
    ok(now.on && await lightOf(page) < 80, where, 'the night did not arrive in the scene');
    ok(errors.length === 0, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
  {
    const { ctx, page, errors } = await open(SIZES[0], '/#II'), where = 'home, night fails';
    await scene(page);
    await page.route('**/v5/light/night-*', r => r.abort('blockedbyclient'));
    await night(page);
    await page.waitForFunction(() => !document.documentElement.classList.contains('place'), null, { timeout: 8000 }).catch(() => {});
    const now = await state(page);
    ok(!now.place && !now.on, where, `without the night's light the page shows ${told(now)}`);
    ok(errors.length === 0, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
  const { ctx, page, errors } = await open(SIZES[0], '/404.html'), where = 'home, night chosen while the scene opens';
  let let_ = null; const held = new Promise(r => { let_ = r; });
  await page.route('**/v5/light/day-*', async r => { await held; await r.continue(); });
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.waitForTimeout(300);
  await night(page);
  let_();
  await page.waitForFunction(() => window.Colonnade.place, null, { timeout: 15000 }).catch(() => {});
  await scene(page);
  ok(await lightOf(page) < 80, where, 'the page is night and the scene is day');
  ok(errors.length === 0, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
});

// ---------- with motion: a second press before the first has landed wins, and a resize that changes nothing cuts no walk short
job('motion', 3, async () => {
  const { ctx, page, errors } = await open(SIZES[1], '/', { reducedMotion: 'no-preference' }), where = 'home, motion';
  await scene(page);
  const numeral = i => page.evaluate(n => window.Colonnade.place.boxes().find(b => b.kind === 'numeral' && b.ch === n).x0, i);
  await page.locator('.numerals a[href="#III"]').click();
  await page.waitForTimeout(150);
  const a = await numeral(2);
  await page.evaluate(() => dispatchEvent(new Event('resize')));
  await page.waitForTimeout(40);
  const b = await numeral(2);
  await done(page);
  const c = await numeral(2);
  ok(Math.abs(a - c) > 40 && Math.abs(b - c) > 25, where, `a resize that changed nothing cut the walk short: III stood at ${Math.round(a)}, then ${Math.round(b)}, and ends at ${Math.round(c)}`);
  await page.locator('.numerals a[href="#I"]').click();
  await page.locator('.numerals a[href="#VI"]').click();
  await done(page);
  const now = await here(page);
  ok(now.at === 'VI' && now.top === 0 && now.focus === 'VI-h', where, `a second press during the walk led to ${told(now)}`);
  ok(errors.length === 0, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
});

// ---------- a window that is turned or made another size keeps the reader at their chapter, on the column as in the scene
job('turned', 3, async () => {
  const shown = page => page.evaluate(() => { // the chapter on the column, by where it lies, beside the one the page says it is at
    const cut = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0, line = cut ? cut + 110 : innerHeight / 2;
    const on = [...document.querySelectorAll('.chapter')].filter(c => c.getBoundingClientRect().top < line).pop();
    return { column: on ? on.id : 'top', at: document.documentElement.dataset.at, bar: (document.querySelector('.numerals [aria-current]')?.hash || '').slice(1), title: document.title };
  });
  for (const [path, id, mobile, ...shapes] of [['/#III', 'III', true, [390, 844], [844, 390], [390, 844]], ['/#ncaat', 'IV', true, [390, 844], [844, 390], [390, 844]], ['/#V', 'V', false, [1280, 900], [680, 900], [1440, 789]], ['/#VI', 'VI', false, [2000, 1200], [1000, 640], [768, 1024]]]) {
    const { ctx, page, errors } = await open([`turned ${path}`, ...shapes[0], mobile], path), before = await page.title();
    await scene(page);
    for (const [width, height] of shapes.slice(1)) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(400);
      await still(page, 6);
      const now = await shown(page);
      ok(now.column === id && now.at === id && now.bar === id && now.title === before, `home, ${path} turned to ${width} x ${height}`, `the reader was at ${id}: ${told(now)}`);
    }
    ok(errors.length === 0, `home, ${path} turned`, `errors: ${errors.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
});

// ---------- what comes late does not undo what the reader has done since
job('late', 3, async () => {
  {
    const { ctx, page } = await open(SIZES[0], '/404.html'), where = 'home, a slow picture';
    let let_ = null; const held = new Promise(r => { let_ = r; });
    await page.route('**/plates/step2-720.webp*', async r => { await held; await r.continue(); });
    const colour = () => page.evaluate(() => { // the middle of the front panel, as the scene has drawn it
      const c = document.querySelector('.stage canvas'), p = document.querySelector('.press').getBoundingClientRect(), k = document.createElement('canvas'), x = k.getContext('2d'), z = c.width / c.clientWidth; k.width = k.height = 8;
      return new Promise(r => requestAnimationFrame(() => { window.Colonnade.place.paint(0); requestAnimationFrame(() => { x.drawImage(c, (p.left + p.width * .3) * z, (p.top + p.height * .3) * z, p.width * .4 * z, p.height * .4 * z, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data, sum = [0, 0, 0]; d.forEach((v, i) => { if (i % 4 < 3) sum[i % 4] += v / 64; }); r(sum.map(Math.round)); }); }));
    });
    await page.goto(base + '/#I', { waitUntil: 'commit' });
    await page.waitForFunction(() => window.Colonnade?.place, null, { timeout: 15000 });
    await page.locator('#ekg .name').hover();
    await page.waitForTimeout(500);
    let_();
    await page.waitForTimeout(300);
    await page.waitForLoadState('networkidle');
    await done(page);
    await page.waitForTimeout(500);
    const late = await colour();
    await page.locator('#lab .name').hover();
    await page.waitForTimeout(700);
    await page.locator('#ekg .name').hover();
    await page.waitForTimeout(900);
    await done(page);
    const right = await colour();
    ok(late.every((v, i) => Math.abs(v - right[i]) < 12), where, `the front panel shows ${late} where the work pointed at is ${right}`);
    await ctx.close();
  }
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }), page = await ctx.newPage();
  let let_ = null; const held = new Promise(r => { let_ = r; });
  await ctx.route('https://fonts.googleapis.com/**', async r => { await held; await r.abort('blockedbyclient'); });
  await page.goto(base + '/#I', { waitUntil: 'commit' });
  await page.waitForFunction(() => window.Colonnade?.place, null, { timeout: 15000 });
  await page.mouse.move(200, 600);
  await page.mouse.wheel(0, 700);
  await still(page);
  const y = await page.evaluate(() => scrollY), ready = await page.evaluate(() => document.readyState);
  let_();
  await page.waitForFunction(() => document.readyState === 'complete');
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => scrollY);
  ok(ready !== 'complete' && y > 500 && Math.abs(after - y) < 5, 'home, a late load', `the reader had scrolled to ${y} px, the page was ${ready}, and it then went to ${after} px`);
  await ctx.close();
});

// ---------- the faces' host does not answer: the page is there at once, in the faces the reader has
job('faces held', 2, async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' }), page = await ctx.newPage();
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, () => { /* never answered */ });
  await page.goto(base + '/', { waitUntil: 'commit' });
  const drawn = await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime, null, { timeout: 4000 }).then(h => h.jsonValue()).catch(() => null);
  ok(drawn !== null && drawn < 2500, 'home, faces held', `with the faces' host silent the page was first drawn at ${drawn} ms`);
  await ctx.close();
});

// ---------- with no scripts at all
job('no scripts', 3, async () => {
  const bare = await browser.newContext({ viewport: { width: 1280, height: 900 }, javaScriptEnabled: false }), page = await bare.newPage(), where = 'home, no scripts';
  await page.goto(base + '/', { waitUntil: 'load' });
  const seen = await page.locator('.chapter').evaluateAll(c => c.filter(e => e.offsetParent).length).catch(() => -1);
  ok(seen === 7 && await page.locator('.front').isVisible() && await page.locator('.still.day img').isVisible(), where, `${seen} chapters show, or the front has no picture`);
  const lacking = await page.locator('.work').evaluateAll(l => l.filter(w => ![w, ...['.shot', '.name', '.line', '.open'].map(s => w.querySelector(s))].every(e => e && e.offsetParent)).map(w => w.id));
  ok(lacking.length === 0, where, `without its picture, its sentence or its way in: ${lacking.join(', ')}`);
  ok(await page.locator('.js-only').evaluateAll(l => l.every(e => !e.offsetParent)), where, 'a control that needs a script shows');
  ok(await page.locator('#VII .open[href$=".mp4"]').evaluateAll(l => l.filter(e => e.offsetParent).length) === await page.locator('#VII .work').count(), where, 'a film cannot be opened');
  await bare.close();
});

// ---------- what is written over the scene can be read where the scene is least kind to it, in the three looks
for (const [size, chapters] of [[SIZES[0], ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII']], [SIZES[2], ['', 'I', 'II', 'III', 'VII']]]) {
  job(`ink, ${size[0]}`, 6, async () => {
  const { ctx, page } = await open(size, '/');
  let read = 0;
  for (const theme of ['light', 'dark', 'usa']) {
    await page.evaluate(t => localStorage.setItem('theme', t), theme);
    for (const id of chapters) {
      await page.goto('about:blank');
      await page.goto(base + '/' + (id && '#' + id), { waitUntil: 'load' });
      await scene(page);
      await done(page);
      const words = await page.evaluate(() => [...document.querySelectorAll('.front > h1, .front > p, .me')].filter(e => { const s = getComputedStyle(e); return s.visibility === 'visible' && s.display !== 'none' && e.getBoundingClientRect().bottom > 0; }).map(e => { const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); return { t: e.textContent, ink: getComputedStyle(e).color, x: r.x, y: r.y, w: r.width, h: r.height }; }));
      const hide = await page.addStyleTag({ content: '.front,.me{opacity:0!important}' });
      const png = (await page.screenshot()).toString('base64');
      await hide.evaluate(e => e.remove());
      const least = await page.evaluate(async ([png, words]) => {
        const b = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob()), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d'), k = b.width / innerWidth;
        x.drawImage(b, 0, 0);
        const lin = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, lum = (r, g, b) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
        return words.map(w => { const d = x.getImageData(w.x * k, w.y * k, w.w * k, w.h * k).data, l = lum(...w.ink.match(/[\d.]+/g).map(Number)), all = []; for (let i = 0; i < d.length; i += 4) { const g = lum(d[i], d[i + 1], d[i + 2]); all.push((Math.max(l, g) + .05) / (Math.min(l, g) + .05)); } all.sort((a, b) => a - b); return [w.t, +all[Math.floor(all.length * .005)].toFixed(2)]; });
      }, [png, words]);
      ok(least.length === (id ? 1 : 4), `ink, ${size[0]}, ${theme}, ${id || 'front'}`, `CONTROL: ${least.length} pieces of text were read over the scene`);
      for (const [t, r] of least) { read++; ok(r >= 4.5, `ink, ${size[0]}, ${theme}, ${id || 'front'}`, `"${t}" reads at ${r} to 1`); }
    }
  }
  ok(read > 0, `ink, ${size[0]}`, 'CONTROL: nothing was read');
  await ctx.close();
  });
}

// ---------- the record page: its measure, and the anchors the home page sends on to it
for (const size of [SIZES[0], SIZES[1]]) {
  job(`record, ${size[0]}`, 6, async () => {
  const { ctx, page, errors, name } = await open(size, '/record/');
  const where = `record, ${name}`;
  const total = await page.evaluate(() => JSON.parse(document.getElementById('probes').textContent).length);
  await page.waitForFunction(() => !document.querySelector('.dot.is-asking'), null, { timeout: 100000 }).catch(() => {});
  ok(/\d/.test(await page.locator('[data-answered]').innerText()), where, 'the record does not say how many answered');
  const slowest = await page.locator('[data-slowest-name]').innerText();
  ok(await page.evaluate(n => [...document.querySelectorAll('th a[href^="/#"]')].some(a => n.startsWith(a.textContent)), slowest), where, `the slowest address is called "${slowest}", which is no work's name`);
  const states = await page.evaluate(() => [...document.querySelectorAll('[data-state]')].map(e => e.textContent));
  ok(states.length === total && states.every(t => t !== 'not asked yet'), where, `the status table has ${states.length} rows for ${total} addresses, or one was never asked`);
  await page.locator('[data-ask]').first().scrollIntoViewIfNeeded();
  await page.evaluate(() => { window.asked = false; new MutationObserver(() => { if (document.querySelector('.dot.is-asking')) window.asked = true; }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] }); });      // the answers may all be back before the next look
  await page.locator('[data-ask]').first().click();
  await page.waitForFunction(() => window.asked && !document.querySelector('.dot.is-asking'), null, { timeout: 100000 }).catch(() => {});
  ok(await page.evaluate(() => window.asked), where, '"Ask them all again" did not ask again');
  ok(/\d/.test(await page.locator('[data-answered]').innerText()), where, 'after asking again the record does not say how many answered');
  for (const a of ['editions', 'record', 'index', 'vol3', 'appa']) {
    await page.goto(base + '/#' + a, { waitUntil: 'load' });
    ok(await page.evaluate(x => location.pathname === '/record/' && location.hash === '#' + x && !!document.getElementById(x), a), where, `/#${a} was not sent on to /record/#${a}`);
  }
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.evaluate(() => { location.hash = 'editions'; });
  await page.waitForURL('**/record/#editions', { timeout: 5000 }).catch(() => {});
  ok(await page.evaluate(() => location.pathname === '/record/'), where, 'a hash changed to #editions on an open home page was not sent on');
  await page.goto('about:blank');
  await page.goto(base + '/#work', { waitUntil: 'load' });
  ok(await page.evaluate(() => location.pathname === '/' && location.hash === '#work'), where, 'an anchor the home page keeps was sent away');
  ok(errors.length === 0, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
  });
}

// ---------- a ledger that has moved on, and is not to be trusted
job('ledger', 6, async () => {
  const { ctx, page, errors } = await open(SIZES[0], '/404.html');
  const where = 'home, moved ledger';
  const real = await (await fetch(base + '/lab/apps.json')).json();
  const hostile = [...real, 'a string', null,
    { slug: 'a-new-lesson', title: '<img src=x onerror="window.pwned=1">A new lesson', date: '2026-12-01', description: 'x' },
    { slug: 'a-new-lesson', title: 'The same lesson again', date: '2026-12-02' },
    { slug: 'constructor', title: 'Constructor', date: '2026-12-01' },     // a plain slug that is also a name every object has
    { slug: 'zebra-stripes', title: 'Zebra stripes', date: '2026-12-01', description: 'quagga' },
    { slug: '../evil', title: 'Bad slug', date: '2026-12-01' },
    { slug: 'no-date', title: 'No date', date: 'soon' },
    { slug: 'no-such-day', title: 'No such day', date: '2026-02-31' },
    { slug: 'no-title', title: 5, date: '2026-12-01' }];
  const good = ['a-new-lesson', 'constructor', 'zebra-stripes'];
  await page.route('**/lab/apps.json', r => r.fulfill({ json: hostile }));
  await page.goto(base + '/#lab', { waitUntil: 'load' });
  await page.waitForFunction(() => !document.querySelector('[data-lessons]').hidden, null, { timeout: 8000 }).catch(() => {});
  const home = await page.evaluate(() => ({ said: document.querySelector('[data-lessons]').textContent.trim(), pwned: !!window.pwned }));
  // The record page types no lesson into its printed index: the ledger brings every one, the hostile entries left out.
  await page.goto(base + '/record/', { waitUntil: 'load' });
  const before = await page.evaluate(async () => {
    const built = new DOMParser().parseFromString(await (await fetch(location.href)).text(), 'text/html');
    return { ix: built.querySelectorAll('a.ix').length, said: +built.querySelector('[data-ix-n]').textContent, lessons: built.querySelectorAll('a.ix[href^="/lab/"]:not([href="/lab/"])').length };
  });
  ok(before.ix === before.said && before.ix > 0 && before.lessons === 0, where, `as built, the record's index prints ${before.ix} entries, says ${before.said}, and types ${before.lessons} lessons`);
  await page.waitForFunction(() => document.querySelector('a.ix[href="/lab/zebra-stripes/"]'), null, { timeout: 8000 }).catch(() => {});
  const got = await page.evaluate(() => {
    const key = t => t.toLowerCase().replace(/^(the|a) /, '');
    const groups = [...document.querySelectorAll('.ix-g')];
    return {
      img: document.querySelectorAll('.ix-cols img').length, pwned: !!window.pwned,
      ix: [...document.querySelectorAll('a.ix')].map(a => [a.getAttribute('href'), a.textContent]),
      ixSaid: +document.querySelector('[data-ix-n]').textContent,
      letters: groups.map(g => g.querySelector('h3').textContent),
      inOrder: groups.every(g => { const k = [...g.querySelectorAll('a.ix')].map(a => key(a.textContent)); return k.every((x, i) => !i || k[i - 1] <= x); }),
      underLetter: groups.every(g => [...g.querySelectorAll('a.ix')].every(a => { const c = key(a.textContent)[0]; return (c.toUpperCase() !== c.toLowerCase() ? c.toUpperCase() : '#') === g.querySelector('h3').textContent; })),
    };
  });
  ok(home.said === `${real.length + good.length} lessons`, where, `the Lab's room says "${home.said}"; wanted ${real.length + good.length}`);
  ok(got.ix.some(([h, t]) => h === '/lab/a-new-lesson/' && t.includes('<img')), where, 'a lesson added after the build did not appear as text');
  ok(!home.pwned && got.img === 0 && !got.pwned, where, 'a title became markup');
  ok([...real.map(a => a.slug), ...good].every(g => got.ix.filter(([h]) => h === `/lab/${g}/`).length === 1), where, 'the printed index did not take each lesson once');
  ok(got.ix.length === before.ix + real.length + good.length && got.ixSaid === got.ix.length, where, `the printed index holds ${got.ix.length} entries and says ${got.ixSaid}; it was built with ${before.ix}`);
  ok(got.inOrder && got.underLetter && got.letters.join() === [...got.letters].sort().join(), where, `the printed index is out of order after the new lessons (letters ${got.letters.join('')})`);
  ok(got.letters.includes('Z'), where, 'CONTROL: no letter had to be added for the new lessons, so adding one was not checked');
  await page.keyboard.press('/');
  await page.keyboard.type('quagga');
  await page.waitForFunction(() => document.querySelectorAll('#palette-list li').length === 1, null, { timeout: 5000 }).catch(() => {});
  const found = await page.locator('#palette-list li').allInnerTexts();
  ok(found.length === 1 && found[0].includes('Zebra stripes (lesson)'), where, `the index, asked for a new lesson by a word of its description, found: ${found.join(' / ') || 'nothing'}`);
  const lessonsFor = async words => { await page.locator('#palette-q').fill(words); return (await page.locator('#palette-list li').allInnerTexts()).filter(t => t.includes('(lesson)')); };
  for (const words of ['constructor', 'new lesson']) ok((await lessonsFor(words)).length === 1, where, `the index, asked for "${words}", found ${(await lessonsFor(words)).length} lessons`);
  for (const words of ['bad slug', 'no date', 'no such day', 'same lesson again']) ok((await lessonsFor(words)).length === 0, where, `the index lists "${words}", which is not a lesson`);
  ok(await page.locator('#palette-list img').count() === 0, where, 'a title became markup in the index');
  ok(errors.length === 0, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
});

// ---------- the index reads the ledger on every page, and a broken address stops nothing
job('index', 6, async () => {
  const lesson = (await (await fetch(base + '/lab/apps.json')).json())[0];
  for (const [label, path] of PAGES) {
    const { ctx, page, errors } = await open(SIZES[0], path);
    const where = `${label}, index`;
    const typed = await page.evaluate(() => JSON.parse(document.getElementById('index-data').textContent).filter(e => /^\/lab\/[^/]+\/$/.test(e.h)).length);
    ok(typed === 0, where, `${typed} lessons are typed into the page's index, so a new lesson would leave the page stale`);
    await page.keyboard.press('/');
    await page.keyboard.type(lesson.title);
    await page.waitForFunction(() => [...document.querySelectorAll('#palette-list li')].some(li => li.textContent.includes('(lesson)')), null, { timeout: 5000 }).catch(() => {});
    const hits = await page.locator('#palette-list li').allInnerTexts();
    ok(hits.some(h => h.includes(`${lesson.title} (lesson)`)), where, `asked for "${lesson.title}", the index found: ${hits.slice(0, 3).join(' / ') || 'nothing'}`);
    if (label === 'paper') {
      await page.keyboard.press('Enter');
      await page.waitForURL(`**/lab/${lesson.slug}/`, { timeout: 8000 }).catch(() => {});
      ok(new URL(page.url()).pathname === `/lab/${lesson.slug}/`, where, `Enter on a lesson went to ${page.url()}`);
    } else {
      ok(errors.length === 0, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
    }
    await ctx.close();
  }
  const { ctx, page, errors } = await open(SIZES[0], '/#%E0%A4%A');
  await page.locator('.numerals a').nth(1).click();
  await page.waitForFunction(() => document.documentElement.dataset.at === 'II', null, { timeout: 3000 }).catch(() => {});
  ok(await page.evaluate(() => document.documentElement.dataset.at) === 'II' && errors.length === 0, 'home, broken address', `an address with a broken percent sign stopped the page: ${errors.slice(0, 2).join(' | ') || 'the index does not answer'}`);
  await ctx.close();
});

// ---------- the Lab's course page: progress, resume, review
for (const size of [SIZES[0], SIZES[2]]) {
  job(`lab, ${size[0]}`, 3, async () => {
  const { ctx, page, errors, name } = await open(size, '/404.html');
  const where = `lab, ${name}`;
  const first = await page.evaluate(async () => (await (await fetch('/lab/apps.json')).json())[0].slug);
  await page.evaluate(slug => localStorage.setItem('lab-progress-v1', JSON.stringify({ v: 1, lessons: { [slug]: { step: 2, seen: [0, 1, 2], checks: {}, quiz: {}, at: Date.now() } } })), first);
  await page.goto(base + '/lab/', { waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelector('[data-lab-resume] .card'), null, { timeout: 8000 }).catch(() => {});
  const row = page.locator(`.lesson[data-slug="${first}"]`);
  ok(/^Step 3 of \d+/.test(await row.locator('.state').innerText()), where, `a started lesson reads "${await row.locator('.state').innerText()}"`);
  ok(await row.evaluate(r => parseFloat(r.querySelector('.bar i').style.width) > 0 && r.querySelector('.bar i').getBoundingClientRect().width > 0), where, 'its progress bar did not fill');
  ok(await page.evaluate(s => document.querySelector(`[data-lab-dot="${s}"]`).classList.contains('is-started'), first), where, 'its dot on the course map is not half filled');
  ok((await page.locator('[data-lab-resume] .label').innerText()).includes('Pick up'), where, 'the resume card does not offer the lesson in progress');
  ok((await page.locator('[data-lab-resume] .go').getAttribute('href')).endsWith('#step-3'), where, 'the resume card does not open at the step left');
  const rows = await page.locator('.lesson[data-slug]').count();
  ok(rows === (await (await fetch(base + '/lab/apps.json')).json()).length, where, `${rows} lesson rows`);
  await page.locator('[data-lab-review-start]').scrollIntoViewIfNeeded();
  await page.locator('[data-lab-review-start]').click();
  await page.waitForFunction(() => document.querySelectorAll('.rv-qs > li').length > 0, null, { timeout: 15000 }).catch(() => {});
  ok(await page.locator('.rv-qs > li').count() === 10, where, `the mixed review drew ${await page.locator('.rv-qs > li').count()} questions`);
  await page.locator('.rv-qs > li').first().locator('.lx-choices button').first().click();
  ok(await page.locator('.rv-qs > li').first().locator('.rv-verdict').count() === 1, where, 'an answer got no verdict');
  ok(await page.locator('.rv-qs > li').first().locator('.rv-link a').count() === 1, where, 'an answer got no link back to its step');
  ok(await sideways(page) <= 0, where, 'the review makes the page scroll sideways');
  ok(errors.length === 0, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
  });
}

// ---------- an address that does not answer, on the record page
job('waiting', 3, async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage(), held = [];
  await ctx.route(u => !u.href.startsWith(base), r => { held.push(r); });      // every other host is left waiting, the faces' too
  await page.goto(base + '/record/', { waitUntil: 'domcontentloaded' });
  const state = () => page.locator('[data-state=step2]').innerText();
  await page.waitForFunction(() => document.querySelector('[data-state=step2]').textContent === 'asking', null, { timeout: 5000 }).catch(() => {});
  ok(await state() === 'asking' && held.length > 0, 'record, waiting', `an address that has not answered reads "${await state()}"`);
  await held.find(r => r.request().url().includes('step2-ck.pages.dev')).abort();
  await page.waitForFunction(() => document.querySelector('[data-state=step2]').textContent === 'no answer', null, { timeout: 5000 }).catch(() => {});
  ok(await state() === 'no answer' && await page.locator('.dot.is-no[data-dot=step2]').count() === 1, 'record, waiting', `an address that did not answer reads "${await state()}"`);
  await ctx.close();
});

// ---------- the Astra view, on Vol. 04's files, and the way back
job('astra', 3, async () => {
  const { ctx, page, errors } = await open(SIZES[0], '/astra/');
  ok(await sideways(page) <= 0 && await page.locator('[data-entry]').count() >= 20, 'astra', 'the view does not list the work');
  await page.locator('[data-edition=opus]').first().click();
  await page.waitForURL(u => new URL(u).pathname === '/', { timeout: 8000 }).catch(() => {});
  ok(await page.evaluate(() => location.pathname === '/' && !!document.querySelector('.front')), 'astra', '"Opus view" did not come back to this edition');
  await page.goto(base + '/', { waitUntil: 'load' });
  ok(await page.evaluate(() => location.pathname) === '/', 'astra', 'the choice was forgotten: the front page went back to Astra');
  await page.evaluate(() => localStorage.setItem('edition-view', 'fable'));      // what a reader of Vol. 04 may have kept
  await page.goto(base + '/', { waitUntil: 'load' });
  ok(await page.evaluate(() => location.pathname) === '/', 'astra', 'a reader who had chosen Vol. 04 was sent away');
  await page.goto(base + '/?view=astra', { waitUntil: 'load' });
  ok(await page.evaluate(() => location.pathname) === '/astra/', 'astra', 'choosing Astra did not go to it');
  ok(errors.length === 0, 'astra', `errors: ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
});

// ---------- the paper
for (const size of [SIZES[0], SIZES[2]]) {
  job(`paper, ${size[0]}`, 3, async () => {
  const { ctx, page, errors, name } = await open(size, '/two-stories/#table43');
  const where = `paper, ${name}`;
  ok(await page.evaluate(() => ['part1', 'table43', 'part2', 'sources'].every(id => document.getElementById(id))), where, 'a part address is missing');
  ok(await page.locator('.para').count() === 31, where, `${await page.locator('.para').count()} paragraphs`);
  ok(await page.locator('table.two tbody tr').count() === 11, where, 'the comparison does not have eleven rows');
  if (name !== 'wide') ok(await page.evaluate(() => { const w = document.querySelector('#table43 .table-wrap'); return w.scrollWidth > w.clientWidth; }), where, 'the table does not scroll inside its own frame');
  ok(await sideways(page) <= 0, where, 'the page scrolls sideways');
  ok(await page.evaluate(() => { const r = document.getElementById('table43').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; }), where, 'the address #table43 did not land in view');
  ok(errors.length === 0, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
  });
}

jobs.sort((a, b) => b.weight - a.weight);
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let next; (next = jobs.shift());) await next.run().catch(e => problems.push(`${next.name}: the walk itself stopped at line ${/edition-walk\.mjs:(\d+)/.exec(e.stack || '')?.[1] || '?'}: ${e.message.split('\n').slice(0, 3).join(' ')}`));
}));

await browser.close();
for (const p of problems) console.log(p);
console.log(`${checks} checks, ${problems.length} problem${problems.length === 1 ? '' : 's'}`);
process.exit(problems.length ? 1 : 0);
