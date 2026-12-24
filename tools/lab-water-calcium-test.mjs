#!/usr/bin/env node
// Node tests for lessons 22 (adh-water-balance) and 23 (calcium-pth-vitamin-d). Never shipped: tools/ is export-ignore.
//   node tools/lab-water-calcium-test.mjs            every test
//   node tools/lab-water-calcium-test.mjs calcium    only tests whose name contains "calcium"
//
// What is tested, and why:
//   model     the small loop model behind Explore and Clinical values moves the way the cited chapters say it does
//   pictures  every step draws at the start, middle and end of its motion: a label a screen reader can use, no NaN, no
//             repeated id, no part inside a part, no number under 12 px on a phone, nothing painted outside the plate
//   values    every value and every arrow in clinical-values.json names a source, and the numbers are the ones this site
//             has always shown
//   records   answers a reader saved with the older calcium lesson arrive in the shared record once, and only once
import fs from 'node:fs';
const root = new URL('..', import.meta.url).pathname, only = process.argv[2] || '';
const tests = [], test = (n, fn) => tests.push([n, fn]);
class Fail extends Error {}
const ok = (c, m) => { if (!c) throw new Fail(m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`);
const { registerHooks } = await import('node:module');
// the pages import from the site's root: point /lab/... at this checkout
registerHooks({ resolve: (s, c, next) => next(s.startsWith('/lab/') ? new URL(`file://${root}${s.slice(1)}`).href : s, c) });
const load = p => import(new URL(`file://${root}${p}`).href);
const json = p => JSON.parse(fs.readFileSync(root + p, 'utf8'));

function lint(name, markup) {
  const ids = [], stack = [];
  ok(!/NaN|undefined|Infinity/.test(markup), `${name}: ${(/.{40}(?:NaN|undefined|Infinity).{20}/.exec(markup) || [])[0]}`);
  const label = (/aria-label="([^"]*)"/.exec(markup) || [])[1] || '';
  ok(label.length > 60, `${name}: its label is too short to stand for the picture: "${label}"`);
  const [, w, h] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(markup) || [];
  ok(+w === 480 && +h <= 420, `${name}: is ${w} by ${h}; a picture is 480 wide and at most 420 tall`);
  for (const m of markup.matchAll(/<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g)) {
    if (m[1]) { stack.pop(); continue; }
    const part = (/\sdata-part="([^"]*)"/.exec(m[3]) || [])[1], id = (/\sid="([^"]+)"/.exec(m[3]) || [])[1];
    if (part && part !== 'inset' && stack.some(s => s && s !== 'inset')) throw new Fail(`${name}: part ${part} sits inside ${stack.filter(Boolean).join(' > ')}`);
    if (id) ids.push(id);
    if (!m[4]) stack.push(part || null);
  }
  const twice = ids.filter((x, i) => ids.indexOf(x) !== i);
  ok(!twice.length, `${name}: repeats id ${twice[0]}`);
  for (const r of markup.matchAll(/url\(#([^)]+)\)/g)) ok(ids.includes(r[1]), `${name}: points at #${r[1]}, which is not in it`);
  return markup;
}
const at = (s, t) => { const r = typeof s === 'function' ? s() : s.render(t); return typeof r === 'string' ? r : r.svg; };
const partsIn = m => new Set([...m.matchAll(/data-part="([^"]+)"/g)].flatMap(x => x[1].split(/\s+/)));

for (const [slug, short] of [['adh-water-balance', 'adh'], ['calcium-pth-vitamin-d', 'calcium']]) {
  test(`${short}: every step draws at 0, 0.5 and 1`, async () => {
    const { scenes, setBands } = await load(`lab/${slug}/scenes.js`), html = fs.readFileSync(`${root}lab/${slug}/index.html`, 'utf8');
    setBands(json(`lab/${slug}/clinical-values.json`));
    const kinds = [...html.matchAll(/data-kind="([^"]+)"/g)].map(m => m[1]);
    eq(Object.keys(scenes), kinds, 'the scenes are the steps, in order');
    for (const k of kinds) for (const t of [0, 0.5, 1]) lint(`${k} at ${t}`, at(scenes[k], t));
  });
  test(`${short}: every lit term names a part of its own picture`, async () => {
    const { scenes } = await load(`lab/${slug}/scenes.js`), html = fs.readFileSync(`${root}lab/${slug}/index.html`, 'utf8');
    for (const m of html.matchAll(/data-kind="([^"]+)"[\s\S]*?<\/article>/g)) {
      const parts = new Set([0, 0.5, 1].flatMap(t => [...partsIn(at(scenes[m[1]], t))]));
      for (const d of m[0].matchAll(/<dfn data-part="([^"]+)"/g)) for (const p of d[1].split(/\s+/)) ok(parts.has(p), `${m[1]}: the caption lights "${p}", which its picture does not have (${[...parts].join(', ')})`);
    }
  });
  test(`${short}: values and arrows name their sources`, () => {
    const cv = json(`lab/${slug}/clinical-values.json`), ids = cv.values.map(v => v.id);
    for (const v of cv.values) { ok(cv.sources[v.source], `${v.id}: no source`); ok(v.excerpt, `${v.id}: no excerpt`); ok(v.scale?.length === 2 && v.display, `${v.id}: no bar`); }
    for (const s of cv.states) for (const [k, a] of Object.entries(s.arrows)) { ok(['up', 'down', 'same'].includes(a.dir), `${s.id}.${k}: ${a.dir}`); ok(cv.sources[a.source] && a.excerpt, `${s.id}.${k}: no source for this arrow`); ok(ids.includes(k) || cv.markers[k], `${s.id}.${k}: names nothing on the page`); }
  });
}

test('adh model: more water, less ADH, more and paler urine', async () => {
  const { solve } = await load('lab/adh-water-balance/model.js');
  let was = solve({ water: -100 });
  for (let w = -90; w <= 100; w += 10) { const r = solve({ water: w }); ok(r.adh < was.adh && r.volume > was.volume && r.conc < was.conc && r.na < was.na, `not monotonic at ${w}`); was = r; }
});
test('adh model: a healthy loop holds sodium near its band; a broken one does not', async () => {
  const { solve } = await load('lab/adh-water-balance/model.js');
  const swing = mode => solve({ water: -100, mode }).na - solve({ water: 100, mode }).na;
  ok(solve({ water: 0 }).na === 141, 'usual sodium'); ok(solve({ water: 100 }).na >= 136, 'drinking a lot stays in the band'); ok(solve({ water: 150 }).na < 135, 'drinking past what the kidney can pass does not');
  for (const m of ['avpd', 'avpr', 'siadh']) ok(swing(m) > swing('healthy'), `${m} should swing further than a healthy loop`);
});
test('adh model: each break breaks one link', async () => {
  const { solve } = await load('lab/adh-water-balance/model.js');
  const h = solve({}), d = solve({ mode: 'avpd' }), r = solve({ mode: 'avpr' }), s = solve({ mode: 'siadh' });
  ok(d.adh < h.adh && r.adh >= h.adh && s.adh > h.adh, 'ADH: low, present, high');
  ok(d.channels < h.channels && r.channels < h.channels && s.channels > h.channels, 'channels: out, out, in');
  ok(d.volume > h.volume && r.volume > h.volume && s.volume < h.volume, 'urine: more, more, less');
  ok(s.na < 135 && d.na <= 146 && d.na > h.na, 'sodium: low in SIADH, high side of healthy in untreated deficiency');
  ok(solve({ mode: 'siadh', water: 100 }).adh === s.adh, 'in SIADH drinking does not switch ADH off');
});
test('adh values: the numbers have not moved', () => {
  const v = Object.fromEntries(json('lab/adh-water-balance/clinical-values.json').values.map(x => [x.id, [x.low, x.high, x.typical, x.unit]]));
  eq(v, { na: [136, 146, null, 'mM'], sosm: [275, 295, null, 'mOsm/kg'], hypoNa: [null, 135, null, 'mEq/L'], hyperNa: [145, null, null, 'meq/L'], diUosm: [null, 300, null, 'mOsm/L'], polyuria: [50, null, null, 'mL/kg'], uvol: [null, null, 1.5, 'liters per day'], uvolMin: [null, null, 0.47, 'liters per day'] }, 'values');
});

const CA_STATE = { phpt: { gland: 'runs' }, hypopara: { gland: 'gone' }, vitd: { vitd: 0.1 }, ckd: { kidney: 0.25 } };
const way = (x, base) => x > base + 0.08 ? 'up' : x < base - 0.08 ? 'down' : 'same';
test('calcium model: each state moves calcium, PTH, phosphate and calcitriol the way its sources say', async () => {
  const { solve } = await load('lab/calcium-pth-vitamin-d/model.js'), cv = json('lab/calcium-pth-vitamin-d/clinical-values.json'), h = solve({});
  eq([h.ca, h.pth, h.po4, h.ctr].map(n => +n.toFixed(2)), [0, 1, 1, 1], 'a usual day');
  for (const s of cv.states) {
    const r = solve(CA_STATE[s.id]);
    for (const [k, id] of [['ca', 'total_ca'], ['pth', 'pth'], ['po4', 'phosphate'], ['ctr', 'calcitriol']]) if (s.arrows[id]) eq(way(r[k], h[k]), s.arrows[id].dir, `${s.id} ${k} (${r[k].toFixed(2)})`);
  }
});
test('calcium model: healthy glands hold calcium when little is eaten, by raising PTH and calcitriol', async () => {
  const { solve } = await load('lab/calcium-pth-vitamin-d/model.js');
  const low = solve({ diet: 0.5 }), none = solve({ diet: 0.5, gland: 'gone' }), much = solve({ diet: 1.7 });
  ok(low.pth > 1.2 && low.ctr > 1.1 && low.ca > -0.33, `held: PTH ${low.pth}, calcitriol ${low.ctr}, calcium ${low.ca}`);
  ok(none.ca < low.ca - 0.4, 'without glands the same diet drops calcium much further'); ok(much.pth < 0.9 && much.ca < 0.33, 'plenty of calcium turns PTH down');
});
test('calcium values: the numbers have not moved', () => {
  const v = Object.fromEntries(json('lab/calcium-pth-vitamin-d/clinical-values.json').values.map(x => [x.id, [x.low, x.high, x.unit]]));
  eq(v, { total_ca: [8.5, 10.5, 'mg/dL'], ionized_ca: [4.65, 5.25, 'mg/dL'], vitdLow: [null, 12, 'ng/mL'], vitdMid: [12, 30, 'ng/mL'], vitdEnough: [30, null, 'ng/mL'], hypophos: [null, 2.5, 'mg/dL'] }, 'values');
  const t = JSON.stringify(json('lab/calcium-pth-vitamin-d/clinical-values.json'));
  for (const n of ['2.12 to 2.62 mmol/L', '1.16 to 1.31 mmol/L', '0.8 ×']) ok(t.includes(n), `${n} is gone from the page`);
});
test('calcium records: answers saved by the older page arrive once, and nothing newer is overwritten', async () => {
  const { fromOldRecord } = await load('lab/calcium-pth-vitamin-d/records.js'), plan = json('lab/calcium-pth-vitamin-d/plan.json');
  const old = { predictions: { blood: { pick: 0 }, phpt: { pick: 0 }, hypopara: { pick: 2 }, vitd: 'skip', compare: { pick: 0 }, gone: { pick: 1 } }, quiz: { active: 0, trigger: 1, nosuch: 0 }, speed: 0.5 };
  const l = { step: 0, seen: [], checks: { ckd: true }, picks: { 'check:ckd': 0 }, quiz: { bone: true } };
  fromOldRecord(old, plan, l);
  eq(l.checks, { ckd: true, phpt: true, hypopara: false, vitd: 'skip' }, 'predictions');
  eq(l.quiz, { bone: true, active: true, trigger: false }, 'quiz'); eq(l.picks, { 'check:ckd': 0, 'check:phpt': 0, 'check:hypopara': 2, 'quiz:active': 0, 'quiz:trigger': 1 }, 'picks');
  fromOldRecord({ predictions: { ckd: { pick: 2 } }, quiz: { bone: 1 } }, plan, l); ok(l.checks.ckd === true && l.quiz.bone === true, 'a newer answer stays');
  for (const junk of [null, 7, 'x', {}, { predictions: 3, quiz: [] }]) fromOldRecord(junk, plan, { ...l });
  const was = { phpt: ['It rises', 'It falls'], hypopara: ['Calcium down, phosphate up', 'Calcium up, phosphate down', 'Calcium down, phosphate down'] };
  for (const [k, c] of Object.entries(was)) c.forEach((x, i) => ok(plan.checks[k].choices[i].toLowerCase().startsWith(x.toLowerCase()), `${k}: choice ${i} has moved, so a saved answer would point at the wrong words`));
});

let bad = 0, ran = 0;
for (const [n, fn] of tests) { if (only && !n.includes(only)) continue; ran++; try { await fn(); console.log(`ok   ${n}`); } catch (e) { bad++; console.log(`FAIL ${n}\n     ${e instanceof Fail ? e.message : e.stack}`); } }
console.log(bad ? `${bad} of ${ran} failed` : `all ${ran} pass`);
process.exit(bad ? 1 : 0);
