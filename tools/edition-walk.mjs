#!/usr/bin/env node
// Walk the edition's pages in a real browser and check what a reader would meet.
// Never shipped (tools/ is export-ignore). Needs an installed Chrome and playwright-core, looked for in
// ~/aa-main/node_modules (set PLAYWRIGHT_FROM to a node_modules folder that has it to look elsewhere).
//   node tools/edition-walk.mjs <base>        e.g. node tools/edition-walk.mjs http://localhost:8105
//
// On a wide screen (1280 x 900) and two phones at the heights Safari really gives them (393 x 659, 375 x 553):
//   - every page loads with no script error, never scrolls sideways, and every image in view has arrived;
//     every link and button has a name, and no control is under 24 px tall;
//   - the front page is its index and nothing else: it asks no other host for anything and downloads no picture;
//   - each numeral opens its chapter alone, at its top, with its title and its heading in focus; Back returns to the
//     index, to the line that was pressed; the link at a chapter's end leads through all seven and round again;
//   - each room of every chapter opens its picture, which loads. Wide: beside the list, level with its top, and the list
//     does not move. On a phone: under its own line, the line stays under the finger, and a second press closes it. The
//     address follows without filling the history. The arrow keys move along a list and Enter opens;
//   - an address to a room, or to a name an earlier edition used, opens the chapter that holds it, also after a reload;
//   - "More about it" shows each kept edition's picture, none is fetched before that, and a picture that needs a note
//     (made-up patients) carries it;
//   - with motion allowed the numeral travels from the index to its chapter and nothing is left named after it;
//   - ink, soft and red read at 4.5 to 1 on the stone as it is drawn, in every ground, where the stone is darkest
//     (lightest at night);
//   - without scripts every chapter and every room is on the page, and no control that needs a script;
//   - "Plain language" swaps both tellings, survives a reload, and switches back;
//   - on a phone the status table's marks and figures fit the screen;
//   - "Ask them all again" asks again, and the slowest address is called by its name;
//   - "/" or the Search button opens the index, typing filters it, the arrows move the choice, Enter or a click goes
//     to the entry, Escape closes it, and "/" typed in its field is a slash;
//     on every page the index finds a lesson, which it reads from the Lab's ledger and not from the page;
//   - an address with a broken percent sign in it does not stop the page's scripts;
//   - a film opens in its dialog with its own file and lets go of it on close;
//   - the foot sets the ground (ivory, night, USA) and the browser's bar follows. With USA posted both photographs
//     arrive, it survives a reload, and every page at every size still loads whole and never scrolls sideways;
//     unposted, no photograph is fetched;
//   - a lesson the ledger adds after the build is counted in the Lab's room, appears in the printed index in its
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

const base = (process.argv[2] || '').replace(/\/$/, '');
if (!base) { console.error('usage: node tools/edition-walk.mjs <base>'); process.exit(2); }
const problems = [];
let checks = 0;
const ok = (cond, where, what) => { checks++; if (!cond) problems.push(`${where}: ${what}`); return !!cond; };

const SIZES = [['wide', 1280, 900, false], ['phone', 393, 659, true], ['small phone', 375, 553, true]];
const PAGES = [['home', '/'], ['record', '/record/'], ['paper', '/two-stories/'], ['lab', '/lab/'], ['status', '/status/'], ['not found', '/404.html']];
const browser = await chromium.launch({ channel: 'chrome', headless: true });
// Each part opens its own window with its own storage, so parts can run side by side: AT_ONCE of them, the longest first.
const jobs = [], AT_ONCE = 4;
const job = (weight, run) => jobs.push({ weight, run });

async function open(size, path, extra = {}) {
  const [name, width, height, mobile] = size;
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce', ...extra });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // A dropped connection is reported by the network layer as a console error; a missing or failing file is caught by its status below.
  page.on('console', m => { if (m.type() === 'error' && m.location().url.startsWith(base) && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
  page.on('response', r => { if (r.url().startsWith(base) && r.status() >= 400 && !r.url().includes('/favicon.ico')) errors.push(`${r.status()} ${r.url()}`); });
  // A file the server dropped (python's http.server does, when many ask at once) leaves a page half dressed: say so by name.
  page.on('requestfailed', r => { if (r.url().startsWith(base) && !/ERR_ABORTED/.test(r.failure()?.errorText || '')) problems.push(`${name} ${path}: the server dropped ${r.url()} (${r.failure()?.errorText})`); });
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
    job(label === 'home' ? 4 : 1, async () => {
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
    const small = await page.evaluate(() => [...document.querySelectorAll('.bar a, .turn a, .front nav a, .foot a, .foot button, .open, .btn')]
      .filter(e => e.offsetParent).map(e => e.getBoundingClientRect()).filter(r => r.height < 24).length);
    ok(small === 0, where, `${small} controls are under 24 px tall`);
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
    job(label === 'home' ? 6 : 3, async () => {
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

// ---------- the home page's controls, wide and phone
for (const size of [SIZES[0], SIZES[1]]) {
  job(9, async () => {
  const { ctx, page, errors, name } = await open(size, '/404.html');
  const where = `home, ${name}`, asked = [];
  page.on('request', r => { if (!r.url().startsWith(base) || r.url().includes('/plates/') || r.url().includes('/videos/')) asked.push(r.url()); });
  await page.goto(base + '/', { waitUntil: 'load' });
  const total = await page.locator('.front nav a').count();

  // the index
  const here = () => page.evaluate(() => ({ at: document.documentElement.dataset.at, seen: [...document.querySelectorAll('.front, .chapter')].filter(e => e.offsetParent).map(e => e.id || 'top'), y: scrollY, title: document.title, hash: location.hash, focus: document.activeElement.closest('[id], a')?.id || document.activeElement.getAttribute('href'), history: history.length }));
  ok(total === 7, where, `the index lists ${total} chapters`);
  ok((await here()).seen.join() === 'top', where, `the front page opens on ${(await here()).seen.join()}`);
  await page.waitForTimeout(400);
  ok(asked.length === 0, where, `the index fetched ${asked.slice(0, 3).join(', ')}`);
  if (name === 'wide') ok(await page.evaluate(() => document.querySelector('.front nav').getBoundingClientRect().bottom <= innerHeight), where, 'the index does not fit the screen');
  const front = await page.title();

  // every chapter, every room
  const list = await page.evaluate(() => [...document.querySelectorAll('.chapter')].map(c => [c.id, c.dataset.name, [...c.querySelectorAll('.rooms > li')].map(l => l.id)]));
  for (const [id, title, rooms] of list) {
    const at = `${where}, ${id}`;
    await page.locator(`.front nav a[href="#${id}"]`).click();
    await page.waitForFunction(i => document.documentElement.dataset.at === i, id, { timeout: 3000 }).catch(() => {});
    let now = await here();
    ok(now.seen.join() === id && now.y === 0 && now.title === `Sean Sooch · ${title}` && now.focus === `${id}-h`, at, `the chapter did not open alone at its top, named and in focus: ${JSON.stringify(now)}`);
    for (const room of rooms) {
      const line = page.locator(`#${room} > .room`);
      if (name !== 'wide' && room === rooms[0]) await line.click();       // open already on a phone: this closes it
      await line.scrollIntoViewIfNeeded();
      const top = await line.evaluate(e => e.getBoundingClientRect().top), first = await page.evaluate(i => document.querySelector(`#${i} .room`).getBoundingClientRect().top, id);
      await line.click();
      await page.waitForFunction(i => { const m = document.querySelector(`#${i} .shot img`); return !m || (m.complete && m.naturalWidth > 0); }, room, { timeout: 10000 }).catch(() => {});
      const r = await page.evaluate(([c, i]) => {
        const li = document.getElementById(i), shot = li.querySelector('.shot'), img = shot.querySelector('img'), box = shot.getBoundingClientRect(), lines = [...document.querySelectorAll(`#${c} .room`)];
        return { on: [...document.querySelectorAll(`#${c} .rooms > li`)].filter(l => l.querySelector('.show').offsetParent).map(l => l.id), said: lines.filter(l => l.getAttribute('aria-expanded') === 'true').map(l => l.parentNode.id),
          loaded: img ? img.naturalWidth > 0 && img.getBoundingClientRect().width > 250 : !!shot.querySelector('.sheet').offsetParent, top: box.top, left: box.left, right: box.right, list: lines[0].getBoundingClientRect(), line: li.querySelector('.room').getBoundingClientRect(), way: !!li.querySelector('.open:not(noscript *)').offsetParent, wide: innerWidth,
          over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      }, [id, room]);
      ok(r.on.join() === room && r.said.join() === room, at, `pressing ${room} opened ${r.on.join() || 'nothing'} and said ${r.said.join() || 'nothing'}`);
      ok(r.loaded && r.way, at, `${room}: its picture did not load, or it offers no way in`);
      ok(r.over <= 0, at, `${room} makes the page scroll sideways`);
      ok((await here()).hash === '#' + room, at, `the address did not follow to ${room}`);
      if (name === 'wide') {
        ok(Math.abs(r.top - r.list.top) <= 1.5 && r.right < r.list.left, at, `${room}: its picture is not beside the list, level with its top`);
        ok(Math.abs(r.list.top - first) <= 1, at, `${room}: the list moved by ${r.list.top - first} px`);
      } else {
        ok(r.top >= r.line.bottom && r.top - r.line.bottom < 40, at, `${room}: its picture is not under its own line`);
        ok(Math.abs(r.line.top - top) <= 1.5 || (await here()).y === 0, at, `${room}: its line moved from under the finger by ${r.line.top - top} px`);
      }
    }
    if (name !== 'wide') {
      await page.locator(`#${rooms.at(-1)} > .room`).click();
      ok(await page.evaluate(i => !document.querySelector(`#${i} .show`).offsetParent, rooms.at(-1)), at, 'a second press did not close the room');
    }
    ok((await here()).history === now.history, at, 'looking through the rooms filled the history');
    await page.goBack();
    await page.waitForFunction(() => document.documentElement.dataset.at === 'top', null, { timeout: 3000 }).catch(() => {});
    now = await here();
    ok(now.seen.join() === 'top' && now.title === front && now.focus === '#' + id, at, `Back did not return to the index at its line: ${JSON.stringify(now)}`);
  }
  await page.locator('.front nav a').first().click();
  const round = [];
  for (let i = 0; i < 7; i++) {
    await page.waitForFunction(() => [...document.querySelectorAll('.turn a')].some(a => a.offsetParent), null, { timeout: 3000 });
    const from = (await here()).at;
    await page.locator(`#${from} .turn a:last-child`).click();
    await page.waitForFunction(f => document.documentElement.dataset.at !== f, from, { timeout: 3000 }).catch(() => {});
    round.push((await here()).at);
  }
  ok(round.join() === 'II,III,IV,V,VI,VII,I', where, `the link at a chapter's end leads through ${round.join()}`);

  // by keyboard
  await page.locator('#step2 > .room').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  ok((await page.evaluate(() => document.activeElement.parentNode.id)) === 'lab', where, 'two presses of the down arrow did not reach the third room');
  await page.keyboard.press('Enter');
  ok((await here()).hash === '#lab', where, 'Enter did not open the room');
  const lessons = (await (await fetch(base + '/lab/apps.json')).json()).length;
  await page.waitForFunction(() => !document.querySelector('[data-lessons]').hidden, null, { timeout: 5000 }).catch(() => {});
  ok((await page.locator('[data-lessons]').innerText()).trim() === `${lessons} lessons`, where, `the Lab's room counts "${await page.locator('[data-lessons]').innerText()}" of ${lessons}`);

  // by address
  for (const [id, chapter, room] of [['edge', 'IV', 'edge'], ['three-roads-from-here', 'VI', 'three-roads-from-here'], ['tccc', 'II', 'tccc'], ['world-military', 'II', 'warrior'], ['ch4', 'VI', 'graph'], ['III', 'III', 'agi']]) {
    await page.goto('about:blank');
    await page.goto(base + '/#' + id, { waitUntil: 'load' });
    for (const again of ['', ', reloaded']) {
      if (again) await page.reload({ waitUntil: 'load' });
      const now = await here(), on = await page.evaluate(c => document.querySelector(`#${c} .is-on`)?.id, chapter);
      ok(now.seen.join() === chapter && on === room, where, `/#${id}${again} opened ${now.seen.join()} at ${on}`);
      ok(await page.evaluate(([i, w]) => { const r = document.querySelector(`#${i} > .room`).getBoundingClientRect(); return w ? scrollY === 0 : r.top >= 0 && r.top < innerHeight; }, [room, name === 'wide']), where, `/#${id}${again} did not arrive in view`);
    }
  }

  // the rest of a room, folded
  await page.goto('about:blank');
  await page.goto(base + '/#agi', { waitUntil: 'load' });
  const kept = () => page.evaluate(() => performance.getEntriesByType('resource').filter(e => /-e\d+(-720)?\.webp/.test(e.name)).length);
  ok(await kept() === 0, where, 'an earlier edition\'s picture was fetched before anyone asked');
  for (const id of ['agi', 'handoff']) {
    if (id === 'handoff') await page.goto(base + '/#handoff', { waitUntil: 'load' });
    await page.waitForFunction(i => document.getElementById(i).classList.contains('is-on'), id, { timeout: 3000 }).catch(() => {});
    await page.locator(`#${id} summary`).click();
    await page.locator(`#${id} .before`).scrollIntoViewIfNeeded();
    await page.waitForFunction(i => [...document.querySelectorAll(`#${i} .before img`)].every(x => x.complete && x.naturalWidth > 0), id, { timeout: 15000 }).catch(() => {});
    ok(await page.evaluate(i => { const m = [...document.querySelectorAll(`#${i} .before img`)]; return m.length >= 1 && m.every(x => x.naturalWidth > 0 && x.getBoundingClientRect().width > 100); }, id), where, `${id}: an earlier edition's picture did not load`);
  }
  const noted = await page.evaluate(() => [...document.querySelectorAll('#handoff figcaption')].map(c => c.textContent));
  ok(noted.length >= 1 && noted.every(t => t.includes('Synthetic patients')), where, `the handoff tracker's earlier picture reads: ${noted.join(' | ') || 'nothing'}`);
  ok(await sideways(page) <= 0, where, 'the opened room makes the page scroll sideways');

  // plain language
  await page.goto('about:blank');
  await page.goto(base + '/#step2', { waitUntil: 'load' });
  await page.locator('#step2 summary').click();
  const shown = () => page.evaluate(() => { const p = document.querySelector('#step2 .say'); return { t: !!p.querySelector('.t').offsetParent, p: !!p.querySelector('.p').offsetParent }; });
  ok((await shown()).t && !(await shown()).p, where, 'the technical telling is not the one shown first');
  await page.locator('[data-voice-toggle]').first().click();
  ok(!(await shown()).t && (await shown()).p, where, '"Plain language" did not swap the telling');
  await page.reload({ waitUntil: 'load' });
  await page.locator('#step2 summary').click();
  ok(!(await shown()).t && (await shown()).p, where, 'plain language was forgotten on reload');
  ok(await page.locator('[data-voice-toggle]').first().getAttribute('aria-pressed') === 'true', where, 'the button does not say plain language is on');
  await page.locator('[data-voice-toggle]').first().click();
  ok((await shown()).t, where, 'the technical telling did not come back');

  // index
  await page.keyboard.press('/');
  ok(await page.evaluate(() => document.getElementById('palette').open), where, '"/" did not open the index');
  await page.keyboard.type('risk');
  const hits = await page.locator('#palette-list li').allInnerTexts();
  ok(hits.some(h => h.includes('The Frontier AI Risk Stack')), where, `"risk" found: ${hits.slice(0, 3).join(' / ')}`);
  await page.keyboard.type('/');
  ok(await page.locator('#palette-q').inputValue() === 'risk/', where, '"/" typed in the index field was not a slash');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  ok(await page.evaluate(() => !document.getElementById('palette').open && location.hash === '#the-frontier-ai-risk-stack' && document.documentElement.dataset.at === 'VI' && document.getElementById('the-frontier-ai-risk-stack').classList.contains('is-on')), where, 'Enter did not open the entry in its chapter');
  await page.locator('[data-palette-open]').first().click();
  ok(await page.evaluate(() => document.getElementById('palette').open && document.activeElement.id === 'palette-q'), where, 'the Search button did not open the index with its field ready');
  await page.keyboard.type('edition');
  const chosen = () => page.evaluate(() => [...document.querySelectorAll('#palette-list li')].findIndex(li => li.getAttribute('aria-selected') === 'true'));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  ok(await chosen() === 2, where, `two presses of the down arrow chose entry ${await chosen()}`);
  await page.keyboard.press('ArrowUp');
  ok(await chosen() === 1 && await page.evaluate(() => document.getElementById('palette-q').getAttribute('aria-activedescendant') === 'palette-1'), where, 'the up arrow did not move the choice back, or the field does not say which entry is chosen');
  await page.keyboard.press('Escape');
  ok(await page.evaluate(() => !document.getElementById('palette').open), where, 'Escape did not close the index');
  await page.locator('[data-palette-open]').first().click();
  await page.keyboard.type('record');
  const entry = page.locator('#palette-list li', { hasText: 'Counted and measured' });
  await entry.click();
  await page.waitForURL('**/record/#record', { timeout: 5000 }).catch(() => {});
  ok(await page.evaluate(() => location.pathname === '/record/' && location.hash === '#record'), where, 'a click on an entry on another page did not go to it');
  await page.goto(base + '/#VII', { waitUntil: 'load' });

  // films
  await page.locator('[data-film]').first().scrollIntoViewIfNeeded();
  await page.locator('[data-film]').first().click();
  const want = await page.locator('[data-film]').first().getAttribute('data-film');
  ok(await page.evaluate(w => document.getElementById('film-dialog').open && document.querySelector('#film-dialog video').src.endsWith(w), want), where, 'the film did not open with its own file');
  await page.locator('[data-film-close]').click();
  const letGo = () => !document.getElementById('film-dialog').open && !document.querySelector('#film-dialog video').getAttribute('src');
  await page.waitForFunction(letGo, null, { timeout: 3000 }).catch(() => {});   // the dialog's close event is a task later
  ok(await page.evaluate(letGo), where, 'the film was not let go on close');

  // theme
  await page.locator('[data-theme-set=dark]').scrollIntoViewIfNeeded();
  await page.locator('[data-theme-set=dark]').click();
  ok(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor) === 'rgb(20, 25, 31)', where, '"Night" did not darken the ground');
  await page.reload({ waitUntil: 'load' });
  ok(await page.evaluate(() => document.documentElement.getAttribute('data-theme') === 'dark' && document.querySelector('[data-theme-set=dark]').getAttribute('aria-pressed') === 'true'), where, 'night was forgotten on reload');
  await page.locator('[data-theme-set=light]').click();
  ok(await page.evaluate(() => !document.documentElement.hasAttribute('data-theme')), where, '"Ivory" left a theme set');
  ok(errors.length === 0, where, `errors: ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
  });
}

// ---------- the record page: its measure, and the anchors the home page sends on to it
for (const size of [SIZES[0], SIZES[1]]) {
  job(6, async () => {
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
  await page.locator('[data-ask]').first().click();
  ok(await page.evaluate(() => document.querySelectorAll('.dot.is-asking').length > 0 || /…/.test(document.querySelector('[data-answered]').textContent)), where, '"Ask them all again" did not ask again');
  await page.waitForFunction(() => !document.querySelector('.dot.is-asking'), null, { timeout: 100000 }).catch(() => {});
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
job(6, async () => {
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
job(6, async () => {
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
  await page.locator('.front nav a').nth(1).click();
  await page.waitForFunction(() => document.documentElement.dataset.at === 'II', null, { timeout: 3000 }).catch(() => {});
  ok(await page.evaluate(() => document.documentElement.dataset.at) === 'II' && errors.length === 0, 'home, broken address', `an address with a broken percent sign stopped the page: ${errors.slice(0, 2).join(' | ') || 'the index does not answer'}`);
  await ctx.close();
});

// ---------- the Lab's course page: progress, resume, review
for (const size of [SIZES[0], SIZES[2]]) {
  job(3, async () => {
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
job(3, async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage(), held = [];
  await ctx.route(u => !u.href.startsWith(base), r => { held.push(r); });      // every other host is left waiting
  await page.goto(base + '/record/', { waitUntil: 'load' });
  const state = () => page.locator('[data-state=step2]').innerText();
  await page.waitForFunction(() => document.querySelector('[data-state=step2]').textContent === 'asking', null, { timeout: 5000 }).catch(() => {});
  ok(await state() === 'asking' && held.length > 0, 'record, waiting', `an address that has not answered reads "${await state()}"`);
  await held.find(r => r.request().url().includes('step2-ck.pages.dev')).abort();
  await page.waitForFunction(() => document.querySelector('[data-state=step2]').textContent === 'no answer', null, { timeout: 5000 }).catch(() => {});
  ok(await state() === 'no answer' && await page.locator('.dot.is-no[data-dot=step2]').count() === 1, 'record, waiting', `an address that did not answer reads "${await state()}"`);
  await ctx.close();
});

// ---------- with no scripts at all
job(3, async () => {
  const bare = await browser.newContext({ viewport: { width: 1280, height: 900 }, javaScriptEnabled: false }), page = await bare.newPage();
  await page.goto(base + '/', { waitUntil: 'load' });
  const seen = await page.locator('.chapter').evaluateAll(c => c.filter(e => e.offsetParent).length).catch(() => -1);
  ok(seen === 7 && await page.locator('.front').isVisible(), 'home, no scripts', `${seen} chapters show`);
  const shut = await page.locator('.show').evaluateAll(l => l.filter(e => !e.offsetParent).map(e => e.id));
  ok(shut.length === 0, 'home, no scripts', `rooms out of reach: ${shut.join(', ')}`);
  ok(await page.locator('.js-only').evaluateAll(l => l.every(e => !e.offsetParent)), 'home, no scripts', 'a control that needs a script shows');
  ok(await page.locator('#VII noscript a.open').count() === 6 || await page.locator('#VII a.open[href$=".mp4"]').count() === 6, 'home, no scripts', 'a film cannot be opened');
  await bare.close();
});

// ---------- with motion: the numeral travels, and is let go
job(2, async () => {
  const { ctx, page, errors } = await open(SIZES[0], '/', { reducedMotion: 'no-preference' });
  await page.locator('.front nav a[href="#III"]').click();
  await page.waitForFunction(() => document.documentElement.dataset.at === 'III', null, { timeout: 3000 }).catch(() => {});
  ok(await page.evaluate(() => document.querySelector('#III h2 i').style.viewTransitionName) === 'numeral', 'home, motion', 'the numeral is not the one that was pressed');
  await page.waitForTimeout(900);
  await page.goBack();
  await page.waitForTimeout(1200);
  ok(await page.evaluate(() => document.documentElement.dataset.at === 'top' && ![...document.querySelectorAll('b, i')].some(e => e.style.viewTransitionName)), 'home, motion', 'something is still named after the numeral');
  await page.locator('.front nav a[href="#I"]').click();                 // two presses, the second before the first has landed
  await page.evaluate(() => { location.hash = 'VI'; });
  await page.waitForTimeout(1200);
  ok(await page.evaluate(() => document.documentElement.dataset.at) === 'VI' && errors.length === 0, 'home, motion', `a second address during the motion was lost: ${errors.slice(0, 2).join(' | ')}`);
  await ctx.close();
});

// ---------- what is written on the stone can be read where the stone is least kind to it
job(3, async () => {
  const { ctx, page } = await open(SIZES[0], '/');
  const worst = await page.evaluate(async () => {
    const root = document.documentElement, out = [];
    const load = src => new Promise((r, x) => { const i = new Image(); i.onload = () => r(i); i.onerror = x; i.src = src; });
    const lin = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, lum = (r, g, b) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    for (const theme of ['light', 'dark', 'usa']) {
      if (theme === 'light') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', theme);
      const css = getComputedStyle(root);
      for (const which of ['--wide', '--tall']) {
        const stone = await load('/v5/' + /stone\/[a-z-]+\.webp/.exec(css.getPropertyValue(which))[0]), grain = await load('/v5/stone/grain.webp');
        const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight;
        const x = c.getContext('2d'); x.drawImage(stone, 0, 0, c.width, c.height);
        for (let a = 0; a < c.width; a += 112) for (let b = 0; b < c.height; b += 112) x.drawImage(grain, a, b, 112, 112);
        const d = x.getImageData(0, 0, c.width, c.height).data, all = [];
        for (let i = 0; i < d.length; i += 4) all.push(lum(d[i], d[i + 1], d[i + 2]));
        all.sort((a, b) => a - b);
        const ground = all[Math.floor(all.length * (theme === 'dark' ? .99 : .01))];
        for (const ink of ['--ink', '--soft', '--mark']) { const l = lum(...rgb(css.getPropertyValue(ink).trim())); out.push([theme, which, ink, +((Math.max(l, ground) + .05) / (Math.min(l, ground) + .05)).toFixed(2)]); }
      }
    }
    return out;
  });
  ok(worst.length === 18, 'stone', 'CONTROL: not every ground was read');
  for (const [theme, which, ink, r] of worst) ok(r >= 4.5, 'stone', `${theme}${which}: ${ink} reads at ${r} to 1`);
  await ctx.close();
});

// ---------- the Astra view, on Vol. 04's files, and the way back
job(3, async () => {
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
  job(3, async () => {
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
  for (let next; (next = jobs.shift());) await next.run().catch(e => problems.push(`the walk itself stopped at line ${/edition-walk\.mjs:(\d+)/.exec(e.stack || '')?.[1] || '?'}: ${e.message.split('\n').slice(0, 3).join(' ')}`));
}));

await browser.close();
for (const p of problems) console.log(p);
console.log(`${checks} checks, ${problems.length} problem${problems.length === 1 ? '' : 's'}`);
process.exit(problems.length ? 1 : 0);
