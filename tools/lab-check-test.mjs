#!/usr/bin/env node
// Tests for the gate tools/lab-check.mjs puts in front of every Lab change (a pull request and tools/stage.sh).
// Each case copies the repo's lab/ and the Lab's tools into a scratch repo, changes one thing, and runs the check.
// Usage, from the repo root: node --test tools/lab-check-test.mjs
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const repo = new URL('..', import.meta.url).pathname;
// The fixture lesson: the last shipped lesson in syllabus order that passes the gate itself, is not owed and is no
// lesson's prerequisite. Taking it out of the syllabus then renumbers no shipped lesson the check holds to its
// number. Chosen from the data, not named, because the syllabus grows past whichever lesson was last when this was written.
const KIT_LESSON = (() => {
  const lab = p => JSON.parse(fs.readFileSync(path.join(repo, 'lab', p), 'utf8'));
  const owedNow = fs.existsSync(path.join(repo, 'tools/lab-owed.json')) ? JSON.parse(fs.readFileSync(path.join(repo, 'tools/lab-owed.json'), 'utf8')) : {};
  const shipped = new Set(lab('apps.json').map(a => a.slug));
  const plans = [...shipped].filter(s => fs.existsSync(path.join(repo, 'lab', s, 'plan.json')));
  const prereqs = new Set(plans.flatMap(s => lab(`${s}/plan.json`).prerequisites || []));
  const passes = s => spawnSync(process.execPath, [path.join(repo, 'tools/lab-check.mjs'), s], { cwd: repo }).status === 0;
  const pick = lab('syllabus.json').modules.map(m => m.slug).reverse()
    .find(s => shipped.has(s) && !(s in owedNow) && plans.includes(s) && !prereqs.has(s) && passes(s));
  if (!pick) throw new Error('no shipped, unowed lesson that passes the gate and is no prerequisite: the fixture needs one');
  return pick;
})();

// Each case works on its own copy of the Lab (about 13 MB), and the copy goes when the case ends: one at a time on disk.
const copies = [];
afterEach(() => copies.splice(0).forEach(d => fs.rmSync(d, { recursive: true, force: true })));

function scratch() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-check-'));
  copies.push(dir);
  fs.cpSync(path.join(repo, 'lab'), path.join(dir, 'lab'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'tools'));
  for (const n of fs.readdirSync(path.join(repo, 'tools'))) {
    if (/^lab-(check|index|shell|atlas)\.mjs$|^lab-owed\.json$/.test(n)) fs.copyFileSync(path.join(repo, 'tools', n), path.join(dir, 'tools', n));
  }
  const git = (...a) => execFileSync('git', a, { cwd: dir, stdio: 'pipe' });
  git('init', '-q'); git('add', '-A');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'base');
  return dir;
}
const run = (dir, ...args) => spawnSync(process.execPath, [path.join(dir, 'tools/lab-check.mjs'), ...args], { cwd: dir, encoding: 'utf8' });
const json = (dir, p) => JSON.parse(fs.readFileSync(path.join(dir, p), 'utf8'));
const save = (dir, p, v) => fs.writeFileSync(path.join(dir, p), JSON.stringify(v, null, 2) + '\n');
const owed = dir => fs.existsSync(path.join(dir, 'tools/lab-owed.json')) ? json(dir, 'tools/lab-owed.json') : {};

test('the repo as committed passes, with what it owes printed as notes', () => {
  const r = run(scratch());
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('a shipped lesson the syllabus does not place fails, and its other problems are still listed', () => {
  const dir = scratch();
  const s = json(dir, 'lab/syllabus.json');
  s.modules = s.modules.filter(m => m.slug !== KIT_LESSON);
  save(dir, 'lab/syllabus.json', s);
  const page = path.join(dir, `lab/${KIT_LESSON}/index.html`);
  fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace(/<link rel="stylesheet" href="\/lab\/kit\/kit\.css[^>]*>/, ''));
  const r = run(dir);
  assert.equal(r.status, 1);
  assert.match(r.stdout, new RegExp(`${KIT_LESSON}: not in lab/syllabus.json`));
  assert.match(r.stdout, new RegExp(`${KIT_LESSON}: index.html lacks the kit stylesheet`));
});

test('a lesson folder the ledger does not list fails, and so does a ledger entry with no folder', () => {
  const dir = scratch();
  fs.mkdirSync(path.join(dir, 'lab/new-lesson'));
  fs.writeFileSync(path.join(dir, 'lab/new-lesson/index.html'), '<p>hi</p>');
  const a = json(dir, 'lab/apps.json');
  a.push({ slug: 'gone-lesson', title: 'Gone', date: '2026-11-14' });
  save(dir, 'lab/apps.json', a);
  const r = run(dir);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /lab\/new-lesson: is not in lab\/apps\.json/);
  assert.match(r.stdout, /gone-lesson: missing index\.html/);
});

test('an owed lesson that now follows the format must leave the owed list', () => {
  const dir = scratch();
  save(dir, 'tools/lab-owed.json', { ...owed(dir), [KIT_LESSON]: { since: '2026-11-14', owes: 'test' } });
  const r = run(dir);
  assert.equal(r.status, 1);
  assert.match(r.stdout, new RegExp(`${KIT_LESSON}: is in tools/lab-owed.json but follows lab/FORMAT.md now`));
});

test('the owed list only shrinks: a pull request that adds to it fails against its base', () => {
  const dir = scratch();
  const s = json(dir, 'lab/syllabus.json');
  s.modules = s.modules.filter(m => m.slug !== KIT_LESSON);
  save(dir, 'lab/syllabus.json', s);
  save(dir, 'tools/lab-owed.json', { ...owed(dir), [KIT_LESSON]: { since: '2026-11-14', owes: 'a unit' } });
  assert.equal(run(dir, KIT_LESSON).status, 0, 'without a base the owed entry stands');
  const r = run(dir, KIT_LESSON, '--base', 'HEAD');
  assert.equal(r.status, 1);
  assert.match(r.stdout, new RegExp(`tools/lab-owed.json: adds ${KIT_LESSON}`));
});

/* ---------- the gate as raised for Atlas (December 2026) ---------- */
// One change to one lesson that passes, and the one line the gate must say about it.
const page = (dir, change, name = 'index.html') => {
  const p = path.join(dir, `lab/${KIT_LESSON}/${name}`), was = fs.readFileSync(p, 'utf8'), now = change(was);
  assert.notEqual(now, was, 'the test changed nothing');
  fs.writeFileSync(p, now);
};
const refuses = (dir, line) => {
  const r = run(dir, KIT_LESSON);
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, line);
};
test('the fixture passes before anything is changed', () => assert.equal(run(scratch(), KIT_LESSON).status, 0));

test('a head that does not ask for today\'s kit fails, and one command mends it', () => {
  const dir = scratch();
  fs.appendFileSync(path.join(dir, 'lab/kit/kit.css'), '\n/* a change to the kit */\n');
  refuses(dir, /its head asks for an older kit/);
  assert.equal(spawnSync(process.execPath, [path.join(dir, 'tools/lab-shell.mjs')], { cwd: dir }).status, 0);
  assert.equal(run(dir, KIT_LESSON).status, 0, 'lab-shell did not mend it');
});

test('the look the course had before Atlas does not come back: its colours and its faces', () => {
  const dir = scratch();
  page(dir, s => `${s}\n.old{color:#254dff;font-family:'Space Grotesk'}\n`, 'style.css');
  refuses(dir, /style\.css uses #254dff, .*#0a6ebd/);
  refuses(dir, /style\.css names the old face Space Grotesk/);
});

test('thin captions and too few terms fail', () => {
  const dir = scratch();
  page(dir, s => s.replace(/<p class="caption">[\s\S]*?<\/p>/g, '<p class="caption">The heart fills, then it empties.</p>'));
  refuses(dir, /captions average 6 words/);
  refuses(dir, /defines 0 terms/);
});

// The Terms list is each term's data-def or, without one, the sentence it stands in (lab/kit/kit.js, glossary()).
const firstDfn = (s, fn) => s.replace(/<dfn([^>]*)>([\s\S]*?)<\/dfn>/, (_, a, t) => fn(a.replace(/ data-def="[^"]*"/, ''), t));
test('a term defined in five words, or by a sentence that only points back, fails', () => {
  const dir = scratch();
  page(dir, s => firstDfn(s, (a, t) => `<dfn${a} data-def="A part of the heart.">${t}</dfn>`));
  refuses(dir, /defines "[^"]+" in 5 words/);
  page(dir, s => s.replace(/<p class="caption">/, '<p class="caption">This opening here is the so-called <dfn>test pore</dfn>. '));
  refuses(dir, /"test pore" has no definition of its own/);
});

test('two terms with one definition fail', () => {
  const dir = scratch();
  page(dir, s => s.replace(/<p class="caption">/, '<p class="caption">A long wide tube, the <dfn>first thing</dfn>, meets a <dfn>second thing</dfn>. '));
  refuses(dir, /"first thing" and "second thing" have the same definition/);
});

test('one spelling of the unit: mmHg, but in a quotation as its source has it', () => {
  const dir = scratch(), at = `lab/${KIT_LESSON}/clinical-values.json`, cv = json(dir, at);
  cv.values[0].excerpt = 'a pressure of 40 mm Hg';
  cv.values[0].where = 'Section 2: “falls to 40 mm Hg”';
  save(dir, at, cv);
  allows(dir);
  cv.values[0].note = 'The model gives 40 mm Hg.';
  save(dir, at, cv);
  refuses(dir, /clinical-values\.json writes "mm Hg"/);
});

test('a lesson\'s picture may name its step and its moment, and both must exist', () => {
  const dir = scratch(), s = json(dir, 'lab/syllabus.json'), m = s.modules.find(x => x.slug === KIT_LESSON);
  Object.assign(m, { plate: 'no-such-step', plateAt: 1.4 });
  save(dir, 'lab/syllabus.json', s);
  refuses(dir, /has plate "no-such-step", which is not one of its steps/);
  refuses(dir, /has plateAt 1\.4: give the moment/);
});

test('art that is asked for and never drawn fails', () => {
  const dir = scratch();
  page(dir, s => `import { heartExterior as neverDrawn } from '/lab/kit/art/heart.js';\n${s}`, 'app.js');
  refuses(dir, /imports neverDrawn from the art library and never uses it/);
});

/* ---------- who has read a lesson: a second tool, or Sean ---------- */
const ONE = { tool: 'One tool', model: 'm' }, TWO = { tool: 'Another tool', model: 'm' };
// The fixture's ledger entry with this first reviewer and these revisions, all built by One tool.
const ledger = (dir, reviewer, revisions = []) => {
  const a = json(dir, 'lab/apps.json'), me = a.find(x => x.slug === KIT_LESSON);
  Object.assign(me, { builder: ONE, reviewer, revisions: revisions.map(r => ({ what: 'Rebuilt.', builder: ONE, ...r })) });
  save(dir, 'lab/apps.json', a);
};
const OWED_LINE = date => new RegExp(`owed:  ${KIT_LESSON}: a reading by a second tool or by Sean, since its ${date} revision \\(built by One tool, `);
const allows = (dir, ...args) => { const r = run(dir, KIT_LESSON, ...args); assert.equal(r.status, 0, r.stdout); return r.stdout; };

test('a new lesson that only its builder has read cannot ship', () => {
  const dir = scratch();
  ledger(dir, ONE); refuses(dir, /only One tool, which built it, has read it/);
  ledger(dir, null); refuses(dir, /nobody has read it/);
  ledger(dir, TWO); assert.doesNotMatch(allows(dir), /owed/);
});

test('a rebuilt lesson nobody else has read is printed as owed a reading, and not counted as read', () => {
  const dir = scratch();
  ledger(dir, TWO, [{ date: '2026-12-22', reviewer: null }]);
  const out = allows(dir);
  assert.match(out, OWED_LINE('2026-12-22'));
  assert.match(out, /nobody has read it since/);
  assert.match(out, /lab-check: 1 lesson follows lab\/FORMAT\.md; 1 is owed a second reading \(lab\/apps\.json\)\./);
});

test('a builder reading its own revision does not pay the debt; an earlier second reader does not either', () => {
  const dir = scratch();
  ledger(dir, TWO, [{ date: '2026-11-06', reviewer: TWO }, { date: '2026-12-22', reviewer: ONE }]);
  const out = allows(dir);
  assert.match(out, OWED_LINE('2026-12-22'));
  assert.match(out, /only its builder has read it since/);
});

test('a second tool, or Sean, pays it', () => {
  const dir = scratch();
  for (const reviewer of [TWO, { person: 'Sean Sooch' }]) {
    ledger(dir, ONE, [{ date: '2026-12-22', reviewer }]);
    assert.doesNotMatch(allows(dir), /owed/);
  }
});

test('a revision that does not say who read it fails: a name, or null', () => {
  const dir = scratch();
  ledger(dir, TWO, [{ date: '2026-12-22' }]);
  refuses(dir, /its 2026-12-22 revision does not say who read it/);
});

test('a lesson new since the base cannot ship owing a reading by way of a revision', () => {
  const dir = scratch(), all = json(dir, 'lab/apps.json');
  save(dir, 'lab/apps.json', all.filter(a => a.slug !== KIT_LESSON));
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qam', 'before the lesson'], { cwd: dir });
  save(dir, 'lab/apps.json', all);
  ledger(dir, TWO, [{ date: '2026-12-22', reviewer: null }]);
  allows(dir);
  const r = run(dir, KIT_LESSON, '--base', 'HEAD');
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, new RegExp(`${KIT_LESSON}: is new since HEAD and is owed a reading`));
});

test('a module needs a place on the body, and a shipped lesson its pictures', () => {
  const dir = scratch(), s = json(dir, 'lab/syllabus.json');
  s.modules.find(m => m.slug === KIT_LESSON).place = 'left-elbow';
  save(dir, 'lab/syllabus.json', s);
  fs.unlinkSync(path.join(dir, `lab/${KIT_LESSON}/plate-s.webp`));
  refuses(dir, /has place "left-elbow", which is not on the body/);
  refuses(dir, /missing plate-s\.webp/);
});

test('a figure the art library no longer draws fails', () => {
  const dir = scratch();
  fs.appendFileSync(path.join(dir, 'lab/kit/atlas/body.svg'), '<!-- old -->');
  refuses(dir, /lab\/kit\/atlas: .*body\.svg/);
});
