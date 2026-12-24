#!/usr/bin/env node
// Check every Lab lesson against lab/FORMAT.md: the parts a script can check without a browser.
// Never shipped (tools/ is export-ignore). Usage, from the repo root:
//   node tools/lab-check.mjs                 every lesson in lab/apps.json, plus the course files
//   node tools/lab-check.mjs <slug>...       only these lessons
//   node tools/lab-check.mjs --base <ref>    everything, and refuse an owed list that grew since <ref>
// Prints one line per problem and exits 1 if there are any.
//
// It is the gate in front of every Lab change: a pull request runs it (.github/workflows/lab-check.yml, with
// --base) and tools/stage.sh refuses a deploy it fails. Expected behaviour (tests: tools/lab-check-test.mjs):
//   - A shipped lesson must be placed in lab/syllabus.json and built on the kit. A lesson that is not is reported,
//     and the rest of its problems are still listed, so one run names everything a pull request has to fix.
//   - Every folder under lab/ but kit/ is a lesson in lab/apps.json, and every ledger entry has its folder.
//   - tools/lab-owed.json names lessons that went live before this gate and do not yet follow the format, with
//     what each owes. Their problems print as notes, not failures. The list only shrinks: an owed lesson that
//     passes must leave it, and with --base a slug added to it since <ref> is a failure, so a new lesson can
//     never ship by owing.
//   - Atlas (December 2026) raised the floor, because lessons had begun to pass with captions of fifteen words, three
//     defined terms and one drawing imported and never drawn. A lesson's captions average at least 35 words and define
//     at least 15 terms; what it imports from the art library it draws; it carries
//     none of the old look's colours or faces; its head asks for today's kit; its module has a place on the course
//     page's body and its pictures are taken. How much of it moves can only be seen in a browser: tools/lab-walk.mjs.
//   - The Terms list on a lesson's Summary is a glossary. Each term's definition is its data-def or, without one, the
//     sentence that first uses it, as the kit reads it: at least six words, no two the same in one lesson, and never a
//     sentence that only points back ("This is diastole.").
//   - Pressure is written mmHg everywhere, except inside a quotation, which keeps its source's spelling.
//   - A picture on the course page may name its step (plate) and the moment in it (plateAt, 0 to 1); both must exist.
//   - A lesson is read by someone other than its builder. A first build that is not cannot ship. A revision that is not
//     says "reviewer": null in lab/apps.json, and every run prints that lesson as owed a reading by a second tool or by
//     Sean, and counts it, until its last revision names a second reader. An earlier reading does not count for a later
//     revision. It does not fail the run, so nobody has a reason to write down a reading that never happened; with
//     --base a lesson new since <ref> can not ship this way.
import fs from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { shell } from './lab-shell.mjs';

const root = new URL('..', import.meta.url).pathname;
const read = p => fs.readFileSync(root + p, 'utf8');
const exists = p => fs.existsSync(root + p);
const problems = [];
const bad = (where, what) => problems.push(`${where}: ${what}`);

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const EM = String.fromCharCode(0x2014); // a code, so this file holds none
// A dose: a number with a mass or unit-per-weight. Lab units in clinical-values.json (mg/dL) are not checked here.
const DOSE = /\b\d+(?:[.,]\d+)?\s?(?:mg|mcg|µg|μg|micrograms?|milligrams?|grams?|IU|units?)\b(?!\s?\/\s?(?:dL|L|mL|min|h)\b)|\/\s?kg\b|\bper kilogram\b/i;
// The look before Atlas, each colour with the one that took its place (lab/kit/ATLAS.md).
const OLD_HEX = { '#171916': '#111d29', '#254dff': '#0a6ebd', '#d1d8fd': '#d6e7f6', '#53584d': '#5b554c', '#8a8f84': '#8c887e', '#babeb3': '#cfc6b8', '#ecefe5': '#ffffff', '#f7f7f2': '#fffaf1' };
const OLD_FACE = /Space Grotesk|\bAnton\b/;
const MEAN_CAPTION = 35, TERMS = 15;
const DEFINES = 6, POINTS_BACK = /^(?:This|That|These|Those|It|Its|They|Their|Here|There|Then|So)\b/;
const MM_HG = /\bmm Hg\b/, QUOTED = /“[^”]*”|"[^"]*"/g;
const LAZY = /\b(all|none|both) of the above\b|\b(?:choice|option|answer) [A-F]\b|\b[A-F] (?:and|or) [A-F]\b/i;

const apps = JSON.parse(read('lab/apps.json'));
const syllabus = JSON.parse(read('lab/syllabus.json'));
const mods = syllabus.modules || [];
const units = syllabus.units || [];
const index = Object.fromEntries(mods.map((m, i) => [m.slug, i]));
const readOwed = text => { const o = JSON.parse(text); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; };
const owed = exists('tools/lab-owed.json') ? readOwed(read('tools/lab-owed.json')) : {};

const args = process.argv.slice(2);
const at = args.indexOf('--base');
const base = at < 0 ? null : args[at + 1];
if (at >= 0 && !base) { console.log('lab-check: --base needs a git ref'); process.exit(2); }
const only = at < 0 ? args : args.filter((_, i) => i !== at && i !== at + 1);

/* ---------- Who has read a lesson ---------- */
// A reading is of the lesson as it stands: its last revision, or its first build if it has none. It counts when the
// reader is not the tool that built it: { tool, model }, or { person } when Sean reads it himself. A first build must
// have one before it ships. A revision may name no reader yet, but it has to say so ("reviewer": null), and then the
// gate prints the lesson as owed a reading until someone else has read it.
const unread = [];
const readerOf = r => r?.person || r?.tool || null;
function reading(entry) {
  const revs = entry.revisions || [], last = revs.at(-1) || entry, maker = readerOf(last.builder), by = readerOf(last.reviewer);
  for (const v of revs) if (!('reviewer' in v)) return { fault: `its ${v.date} revision does not say who read it: name the reviewer, or write null if nobody has` };
  if (!maker) return { fault: 'nobody is named as its builder' };
  if (by && by !== maker) return {};
  if (last === entry) return { fault: `${by ? `only ${maker}, which built it, has read it` : 'nobody has read it'}: a second tool has to read a lesson before it ships` };
  return { owes: `a reading by a second tool or by Sean, since its ${last.date} revision (built by ${maker}, ${last.builder.model || 'model not named'}; ${by ? 'only its builder has read it since' : 'nobody has read it since'})` };
}
let builtBefore = null;                                // the lessons in the ledger at --base
if (base) try { builtBefore = new Set(JSON.parse(execFileSync('git', ['show', `${base}:lab/apps.json`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })).map(a => a.slug)); } catch { /* no ledger at the base */ }

/* ---------- The ledger and the folders ---------- */
const ledger = new Set(apps.map(a => a.slug));
for (const e of fs.readdirSync(root + 'lab', { withFileTypes: true })) {
  if (e.isDirectory() && e.name !== 'kit' && !ledger.has(e.name)) bad(`lab/${e.name}`, 'is not in lab/apps.json: a lesson ships with its ledger entry, or the folder goes');
}
for (const slug of Object.keys(owed)) {
  if (!ledger.has(slug)) bad('tools/lab-owed.json', `${slug} is not a shipped lesson: delete its entry`);
  else if (!owed[slug]?.owes) bad('tools/lab-owed.json', `${slug} needs "owes": what it lacks, in a sentence`);
}
if (base) {
  let before = {};
  try { before = readOwed(execFileSync('git', ['show', `${base}:tools/lab-owed.json`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })); } catch { /* none at the base */ }
  for (const slug of Object.keys(owed)) if (!(slug in before)) bad('tools/lab-owed.json', `adds ${slug}: the list only shrinks. A new lesson is placed in lab/syllabus.json and built on the kit before it ships`);
}

/* ---------- The course ---------- */
const unitIds = new Set(units.map(u => u.id));
for (const u of units) {
  if (!SLUG.test(u.id || '')) bad('syllabus.json', `unit id "${u.id}" is not a plain slug`);
  if (!u.title || !u.summary) bad('syllabus.json', `unit ${u.id} needs a title and a summary`);
}
let lastUnit = null;
const closed = new Set();
for (const m of mods) {
  if (!unitIds.has(m.unit)) bad('syllabus.json', `${m.slug} has unit "${m.unit}", which is not in units`);
  if (m.unit !== lastUnit) {
    if (closed.has(m.unit)) bad('syllabus.json', `unit ${m.unit} is split: its modules must sit together`);
    if (lastUnit) closed.add(lastUnit);
    lastUnit = m.unit;
  }
}

// Where each lesson stands on the course page's body, and that the body is what the art library draws.
const places = new Set(JSON.parse(read('lab/kit/atlas/body.json')).places.map(p => p.id));
for (const m of mods) if (!places.has(m.place)) bad('syllabus.json', `${m.slug} has place "${m.place ?? ''}", which is not on the body: give one of ${[...places].join(', ')}`);
const atlas = spawnSync(process.execPath, [`${root}tools/lab-atlas.mjs`, '--check'], { encoding: 'utf8' });
if (atlas.status) bad('lab/kit/atlas', (atlas.stdout + atlas.stderr).trim().split('\n').join('; '));

// What an older sync from outside this repo leaves behind (it happened on 2026-10-28 and 2026-11-07): name it here,
// so it is deleted or restored before it ships.
if (exists('lab/lab.css')) bad('lab/lab.css', "is not part of the site. The course page's sheet is v5/lab.css, written in this repo: delete this file and refresh the pipeline's copies from main");
if (!read('tools/lab-index.mjs').includes('build.py')) bad('tools/lab-index.mjs', 'is not the wrapper that asks tools/build.py for the course page: restore it from main');

/* ---------- One lesson ---------- */
function strip(html) { return html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); }
function checkLesson(slug) {
  const dir = `lab/${slug}`;
  for (const f of ['index.html', 'app.js', 'plan.json', 'clinical-values.json', 'plate.webp', 'plate-s.webp']) if (!exists(`${dir}/${f}`)) bad(slug, `missing ${f}${f.startsWith('plate') ? ' (its picture on the course page: node tools/lab-plates.mjs <served base> ' + slug + ')' : ''}`);
  if (!exists(`${dir}/index.html`)) return;
  const html = read(`${dir}/index.html`);
  const n = index[slug];
  const mod = mods[n];
  // Not placed: say so and keep going, so one run lists everything the lesson still needs.
  if (mod === undefined) bad(slug, 'not in lab/syllabus.json: a lesson is placed in a unit (its module added to the syllabus in the same pull request) before it ships');

  // Head and shell
  const need = [
    [/<link rel="stylesheet" href="\/lab\/kit\/kit\.css(\?v=[\w.]+)?">/, 'the kit stylesheet'],
    [/<script type="module" src="app\.js(\?v=[\w.]+)?"><\/script>/, 'app.js as a module'],
    [`<main id="main" data-slug="${slug}">`, `main[data-slug="${slug}"]`],
    ['data-lx-plan', 'the plan box (data-lx-plan)'],
    ['Educational, not for clinical use', 'the "Educational, not for clinical use" note'],
    [`<link rel="canonical" href="https://seansooch.dev/lab/${slug}/">`, 'its canonical address'],
    ['<header class="site-top">', 'the site top bar'],
  ];
  for (const [s, what] of need) if (!(s instanceof RegExp ? s.test(html) : html.includes(s))) bad(slug, `index.html lacks ${what}`);
  if (shell(slug, html) !== html) bad(slug, 'its head asks for an older kit, or for more than the kit: run node tools/lab-index.mjs');
  if (mod) {
    const unitNo = units.findIndex(u => u.id === mod.unit) + 1, unit = units[unitNo - 1];
    const crumb = `<a href="/lab/">The Lab</a> / <a href="/lab/#${mod.unit}">Unit ${unitNo}: ${unit?.title}</a> / Lesson ${n + 1}</p>`;
    if (!html.includes(crumb)) bad(slug, `the eyebrow should read: The Lab / Unit ${unitNo}: ${unit?.title} / Lesson ${n + 1}`);
    if (!html.includes(`Lesson ${n + 1} of The Lab`)) bad(slug, `the footer should say Lesson ${n + 1} of The Lab`);
  }
  const tabs = [...html.matchAll(/<button type="button" role="tab" id="tab-([a-z]+)" aria-controls="([a-z]+)"/g)].map(m => [m[1], m[2]]);
  const want = ['lesson', 'quiz', 'summary', 'clinical', 'explore'];
  if (tabs.map(t => t[0]).join() !== want.join() || tabs.some(([a, b]) => a !== b)) bad(slug, `tabs must be ${want.join(', ')} (id tab-X controlling #X), found ${tabs.map(t => t[0]).join(', ') || 'none'}`);
  for (const id of want) if (!new RegExp(`<section id="${id}" role="tabpanel" aria-labelledby="tab-${id}"`).test(html)) bad(slug, `missing <section id="${id}" role="tabpanel" aria-labelledby="tab-${id}">`);
  if (/class="replay"/.test(html)) bad(slug, 'a Replay button is left over: the kit player replaces it');
  for (const m of html.matchAll(/<(?:script|link)\b([^>]*?)(?:src|href)="(?:https?:)?\/\/([^/"]+)/g)) if (!/rel="canonical"/.test(m[0]) && !/fonts\.(googleapis|gstatic)\.com$/.test(m[2])) bad(slug, `third-party request to ${m[2]}`);

  // Steps
  const steps = [...html.matchAll(/<article data-step="(\d+)" data-step-title="([^"]*)" data-kind="([^"]*)"(?: hidden)?>([\s\S]*?)<\/article>/g)]
    .map(m => ({ no: +m[1], title: m[2], kind: m[3], body: m[4] }));
  const raw = (html.match(/<article\b[^>]*data-step=/g) || []).length;
  if (raw !== steps.length) bad(slug, `${raw - steps.length} step(s) do not match <article data-step="N" data-step-title="..." data-kind="..."[ hidden]>`);
  if (steps.length < 10 || steps.length > 24) bad(slug, `${steps.length} steps; a lesson has 12 to 22`);
  const kinds = new Set();
  const stageOf = s => strip((s.body.match(/<p class="eyebrow">([\s\S]*?)<\/p>/) || [])[1] || '');
  steps.forEach((s, i) => {
    const at = `${slug} step ${s.no}`;
    if (s.no !== i + 1) bad(at, `numbered ${s.no}, expected ${i + 1}`);
    if (kinds.has(s.kind)) bad(at, `kind "${s.kind}" is used twice`);
    kinds.add(s.kind);
    if ((i === 0) === /^\s*<article[^>]*hidden/.test(s.body)) { /* the first step shows, the rest are hidden: checked below */ }
    const h2 = strip((s.body.match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [])[1] || '');
    if (h2 !== strip(s.title)) bad(at, `data-step-title "${s.title}" differs from its heading "${h2}"`);
    if (!/<div class="visual" data-visual><\/div>/.test(s.body)) bad(at, 'needs an empty <div class="visual" data-visual></div>');
    const cap = (s.body.match(/<p class="caption">([\s\S]*?)<\/p>/) || [])[1];
    if (!cap) bad(at, 'needs a <p class="caption">');
    else if (strip(cap).split(' ').length > 75) bad(at, `caption is ${strip(cap).split(' ').length} words; keep it under 75`);
    if (!stageOf(s)) bad(at, 'needs a stage eyebrow');
  });
  const hiddenOk = [...html.matchAll(/<article data-step="(\d+)"[^>]*?( hidden)?>/g)].every(m => (m[1] === '1') !== !!m[2]);
  if (!hiddenOk) bad(slug, 'step 1 shows and every later step carries hidden');
  const changeSteps = steps.filter(s => /^What changes/i.test(stageOf(s)));
  if (!changeSteps.length) bad(slug, 'no step has the stage "What changes it"');
  if (steps.length && changeSteps.length && steps.indexOf(changeSteps[0]) + changeSteps.length !== steps.length) bad(slug, 'the "What changes it" steps must be the last stage');
  const parts = (html.match(/<dfn data-part="/g) || []).length;
  if (parts < 3) bad(slug, `${parts} caption terms light a part of the picture (dfn data-part); give at least 3`);
  const words_ = steps.map(s => strip((s.body.match(/<p class="caption">([\s\S]*?)<\/p>/) || [])[1] || '').split(' ').filter(Boolean).length);
  const mean = words_.reduce((a, b) => a + b, 0) / (words_.length || 1);
  if (mean < MEAN_CAPTION) bad(slug, `its captions average ${Math.round(mean)} words; a caption that teaches runs to ${MEAN_CAPTION} or more on average`);
  const terms = (html.match(/<dfn\b/g) || []).length;
  if (terms < TERMS) bad(slug, `defines ${terms} terms (dfn); a lesson defines at least ${TERMS}, each in the sentence that first uses it`);

  // The Terms list, read as lab/kit/kit.js reads it (glossary())
  const defs = new Map(), seen = new Set();
  for (const s of steps) {
    const cap = (s.body.match(/<p class="caption">([\s\S]*?)<\/p>/) || [])[1] || '';
    const sentences = strip(cap).replace(/([.!?])\s+(?=[A-Z0-9])/g, '$1\n').split('\n');
    for (const [, attrs, inner] of cap.matchAll(/<dfn\b([^>]*)>([\s\S]*?)<\/dfn>/g)) {
      const term = strip(inner), key = term.toLowerCase();
      if (!term || seen.has(key)) continue;
      seen.add(key);
      const own = (attrs.match(/ data-def="([^"]*)"/) || [])[1], def = (own || sentences.find(x => x.includes(term)) || '').trim(), n = def.split(/\s+/).length;
      if (!own && POINTS_BACK.test(def)) bad(`${slug} step ${s.no}`, `"${term}" has no definition of its own, and its sentence points back to the one before: give its dfn a data-def`);
      else if (n < DEFINES) bad(`${slug} step ${s.no}`, `defines "${term}" in ${n} words: give its dfn a data-def of ${DEFINES} words or more`);
      if (defs.has(def.toLowerCase())) bad(`${slug} step ${s.no}`, `"${defs.get(def.toLowerCase())}" and "${term}" have the same definition: give each dfn its own data-def`);
      else defs.set(def.toLowerCase(), term);
    }
  }

  // The step and the moment its picture on the course page is taken at
  if (mod?.plate && !kinds.has(mod.plate)) bad('syllabus.json', `${slug} has plate "${mod.plate}", which is not one of its steps' data-kind`);
  if (mod && 'plateAt' in mod && !(mod.plateAt >= 0 && mod.plateAt <= 1)) bad('syllabus.json', `${slug} has plateAt ${mod.plateAt}: give the moment as a share of the step's motion, 0 to 1`);

  // One spelling of mmHg. A quotation keeps its source's: “...” anywhere, and an excerpt or a quote's text in JSON.
  const loose = (v, key) => typeof v === 'string' ? key !== 'excerpt' && key !== 'text' && MM_HG.test(v.replace(QUOTED, '')) : !!v && typeof v === 'object' && Object.entries(v).some(([k, x]) => loose(x, Array.isArray(v) ? key : k));
  for (const e of fs.readdirSync(root + dir)) {
    if (!/\.(?:html|js|json)$/.test(e)) continue;
    const src = read(`${dir}/${e}`);
    let hit = false;
    if (e.endsWith('.json')) { try { hit = loose(JSON.parse(src)); } catch { /* reported where the file is read */ } } else hit = MM_HG.test(src.replace(/“[^”]*”/g, ''));
    if (hit) bad(slug, `${e} writes "mm Hg": the Lab writes mmHg, except inside a quotation`);
  }

  // Its own files: what they draw with, and none of the old look
  const own = fs.readdirSync(root + dir, { withFileTypes: true }).filter(e => e.isFile() && /\.(?:html|css|js)$/.test(e.name)).map(e => e.name);
  for (const n of own) {
    const src = read(`${dir}/${n}`), low = src.toLowerCase();
    for (const [was, now] of Object.entries(OLD_HEX)) if (low.includes(was)) bad(slug, `${n} uses ${was}, a colour from before Atlas; the kit's is ${now}`);
    if (OLD_FACE.test(src)) bad(slug, `${n} names the old face ${src.match(OLD_FACE)[0]}: the kit's faces come with kit.css`);
    if (!n.endsWith('.js')) continue;
    const rest = src.replace(/^\s*import\b[\s\S]*?from\s*['"][^'"]+['"];?/gm, '');
    for (const m of src.matchAll(/^\s*import\s*\{([^}]*)\}\s*from\s*['"][^'"]*\/kit\/art\/[\w-]+\.js['"]/gm)) {
      const names = m[1].split(',').map(x => x.trim().split(/\s+as\s+/).pop()).filter(Boolean);
      for (const x of names) if (!new RegExp(`(^|[^\\w$.])${x.replace(/\$/g, '\\$')}(?![\\w$])`).test(rest)) bad(slug, `${n} imports ${x} from the art library and never uses it: draw it or drop it`);
    }
  }
  // who has read it as it stands
  const entry = apps.find(a => a.slug === slug);
  if (entry) {
    const { fault, owes } = reading(entry);
    if (fault) bad(slug, `${fault} (lab/apps.json)`);
    else if (owes && builtBefore && !builtBefore.has(slug)) bad(slug, `is new since ${base} and is owed a reading: ${owes}. A new lesson is read by a second tool before it ships`);
    else if (owes) unread.push(`${slug}: ${owes}`);
  }

  // app.js
  if (exists(`${dir}/app.js`)) {
    const js = read(`${dir}/app.js`);
    if (!/from '\/lab\/kit\/kit\.js'/.test(js) || !/\blesson\(\{/.test(js)) bad(slug, "app.js must import { lesson } from '/lab/kit/kit.js' and call lesson({...})");
    // A scene key may be written k: ..., 'k': ..., or as shorthand { k, ... }; or set as scenes['k'] = ...
    const keyed = k => new RegExp(`(^|[\\s{,'"])${k.replace(/[-]/g, '\\-')}['"]?\\s*:`, 'm').test(js)
      || (/^[a-zA-Z_$][\\w$]*$/.test(k) && new RegExp(`[{,]\\s*${k}\\s*[,}]`).test(js));
    for (const k of kinds) if (!keyed(k) && !js.includes(`scenes['${k}']`) && !js.includes(`scenes["${k}"]`) && !js.includes(`[${JSON.stringify(k)}]`)) bad(slug, `app.js seems to have no scene for kind "${k}"`);
  }

  // plan.json
  let plan = null;
  try { plan = JSON.parse(read(`${dir}/plan.json`)); } catch (e) { bad(slug, `plan.json does not parse: ${e.message}`); }
  if (plan) {
    const p = `${slug} plan.json`;
    if (!Number.isInteger(plan.minutes) || plan.minutes < 10 || plan.minutes > 60) bad(p, 'minutes must be a whole number from 10 to 60');
    if (!Array.isArray(plan.prerequisites)) bad(p, 'prerequisites must be a list');
    else for (const q of plan.prerequisites) {
      if (index[q] === undefined) bad(p, `prerequisite ${q} is not in the syllabus`);
      else if (mod && index[q] >= n) bad(p, `prerequisite ${q} is not an earlier lesson`);
    }
    const objs = plan.objectives || [];
    if (objs.length < 3 || objs.length > 5) bad(p, `${objs.length} goals; give 3 to 5`);
    const checks = plan.checks || {};
    for (const s of changeSteps) if (!checks[s.kind]) bad(p, `step ${s.no} (${s.kind}) is a "What changes it" step with no prediction`);
    for (const [k, c] of Object.entries(checks)) {
      if (!kinds.has(k)) bad(p, `prediction for "${k}", which is not a step kind`);
      if (!c.prompt || !c.why) bad(p, `prediction ${k} needs a prompt and a why`);
      if (!Array.isArray(c.choices) || c.choices.length < 3 || c.choices.length > 4) bad(p, `prediction ${k} needs 3 or 4 choices`);
      else if (new Set(c.choices).size !== c.choices.length) bad(p, `prediction ${k} repeats a choice`);
      if (!Number.isInteger(c.answer) || c.answer < 0 || c.answer >= (c.choices || []).length) bad(p, `prediction ${k} answer is out of range`);
      if ([c.prompt, c.why, ...(c.choices || [])].some(t => LAZY.test(t))) bad(p, `prediction ${k} uses "of the above" or a letter`);
    }
    const quiz = plan.quiz || [];
    if (quiz.length < 6 || quiz.length > 10) bad(p, `${quiz.length} quiz questions; give 6 to 10`);
    const ids = new Set(), covered = new Set();
    for (const q of quiz) {
      const at = `${p} quiz ${q.id}`;
      if (!SLUG.test(q.id || '')) bad(at, 'id must be a short slug');
      if (ids.has(q.id)) bad(at, 'id is used twice');
      ids.add(q.id);
      if (!Number.isInteger(q.objective) || q.objective < 1 || q.objective > objs.length) bad(at, `objective ${q.objective} is not a goal number`);
      else covered.add(q.objective);
      if (!kinds.has(q.step)) bad(at, `step "${q.step}" is not a step kind`);
      if (!q.stem || !q.why) bad(at, 'needs a stem and a why');
      if (!Array.isArray(q.choices) || q.choices.length !== 4) bad(at, 'needs exactly 4 choices');
      else if (new Set(q.choices).size !== 4) bad(at, 'repeats a choice');
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) bad(at, 'answer must be 0 to 3');
      if ([q.stem, q.why, ...(q.choices || [])].some(t => LAZY.test(t))) bad(at, 'uses "of the above" or a letter');
    }
    for (let i = 1; i <= objs.length; i++) if (!covered.has(i)) bad(p, `goal ${i} has no quiz question`);
    const tk = plan.takeaways || [];
    if (tk.length < 5 || tk.length > 8) bad(p, `${tk.length} takeaways; give 5 to 8`);
    const text = JSON.stringify(plan);
    const dose = text.match(DOSE);
    if (dose) bad(p, `looks like a dose: "${dose[0]}"`);
  }

  // Words on the page
  const words = strip(html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, ''));
  const dose = words.match(DOSE);
  if (dose) bad(slug, `index.html: looks like a dose: "${dose[0]}"`);
}

const slugs = only.length ? only : apps.map(a => a.slug);
// An owed lesson's problems are notes; an owed lesson with none must leave the list.
const notes = [];
for (const s of slugs) {
  const before = problems.length;
  checkLesson(s);
  if (!(s in owed)) continue;
  const mine = problems.splice(before);
  if (mine.length) notes.push(`${s}: owed since ${owed[s].since || '?'} (${owed[s].owes}); ${mine.length} problem${mine.length === 1 ? '' : 's'}, the first: ${mine[0].replace(/^[^:]+: /, '')}`);
  else bad(s, 'is in tools/lab-owed.json but follows lab/FORMAT.md now: delete its entry');
}
// No em dash in any Lab file (lab/FORMAT.md, "Rules that bind every lesson"): every text file under
// lab/ but the lessons this run leaves out, and the Lab's own tools. JSON can also hold one as an escape.
const JSON_EM = String.fromCharCode(92) + 'u2014';
const TEXT = /\.(?:html|js|mjs|css|json|md|svg|txt)$/;
const lessons = new Set(apps.map(a => a.slug));
const walk = dir => fs.readdirSync(root + dir, { withFileTypes: true }).flatMap(e => {
  const p = `${dir}/${e.name}`;
  if (e.isDirectory()) return dir === 'lab' && lessons.has(e.name) && !slugs.includes(e.name) ? [] : walk(p);
  return TEXT.test(e.name) ? [p] : [];
});
const labTools = fs.readdirSync(root + 'tools').filter(n => /^lab-.+\.mjs$/.test(n)).map(n => `tools/${n}`);
for (const f of [...walk('lab'), ...labTools]) {
  const s = read(f);
  if (s.includes(EM) || (f.endsWith('.json') && s.includes(JSON_EM))) bad(f, 'contains an em dash (use a comma, a colon or a spaced en dash)');
}

// The shared illustration library (art direction section 7, rule 13): every hex lives in core.js; art
// modules are imported unversioned (two spellings make two module instances); fill() names fills only.
// Nested data-part and id checks run on rendered output in tools/lab-art-test.mjs.
if (exists('lab/kit/art')) {
  for (const n of fs.readdirSync(root + 'lab/kit/art').filter(n => n.endsWith('.js'))) {
    const s = read(`lab/kit/art/${n}`);
    if (!['core.js', 'metrics.js'].includes(n) && /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/.test(s)) bad(`lab/kit/art/${n}`, 'has a hex colour: name a P entry from core.js');
    if (/stroke[=:]\s*["'`]?\$?\{?\s*fill\(/.test(s)) bad(`lab/kit/art/${n}`, 'uses fill() on a stroke');
  }
  for (const f of walk('lab')) if (/(?:from|import)\s*\(?\s*['"][^'"]*art\/[\w-]+\.js\?v=/.test(read(f))) bad(f, 'imports a versioned art module: use /lab/kit/art/<name>.js');
}
// No en dash either (art direction section 7, rule 6: ranges are written "to"), in the library, the Lab's
// tools and every lesson already redrawn on it (a lesson whose files import /lab/kit/art/); lessons not
// yet ported keep FORMAT.md's spaced en dash until they are.
const EN = String.fromCharCode(0x2013), JSON_EN = String.fromCharCode(92) + 'u2013';
const ported = new Set([...lessons].filter(l => slugs.includes(l) && exists(`lab/${l}`) && fs.readdirSync(root + `lab/${l}`).some(n => n.endsWith('.js') && read(`lab/${l}/${n}`).includes('/lab/kit/art/'))));
for (const f of [...walk('lab'), ...labTools]) {
  const inLesson = f.split('/')[1], scoped = f.startsWith('lab/kit/art/') || f.startsWith('tools/') || ported.has(inLesson);
  if (scoped && !f.endsWith('clinical-values.json') && (read(f).includes(EN) || (f.endsWith('.json') && read(f).includes(JSON_EN)))) bad(f, 'contains an en dash (the art direction bans them in redrawn lessons: use a hyphen, or "to" for a range)');
}

if (notes.length || unread.length) console.log([...notes, ...unread].map(n => `owed:  ${n}`).join('\n') + '\n');
if (problems.length) {
  console.log(problems.join('\n'));
  console.log(`\n${problems.length} problem${problems.length === 1 ? '' : 's'} in ${slugs.length} lesson${slugs.length === 1 ? '' : 's'}.`);
  process.exit(1);
}
const ok = slugs.length - notes.length;
console.log(`lab-check: ${ok} lesson${ok === 1 ? ' follows' : 's follow'} lab/FORMAT.md${notes.length ? `; ${notes.length} owed (tools/lab-owed.json)` : ''}${unread.length ? `; ${unread.length} ${unread.length === 1 ? 'is' : 'are'} owed a second reading (lab/apps.json)` : ''}.`);
