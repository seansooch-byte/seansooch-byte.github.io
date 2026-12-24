#!/usr/bin/env node
// Node tests for lesson 48, lab/acs-troponin. Never shipped: tools/ is export-ignore.
//   node --test tools/lab-troponin-test.mjs
//
// What is tested, and why:
//   model     the event behind every picture tells the three syndromes apart the way the cited sources do: short of blood
//             with no dead muscle; dead muscle in the inner wall with no ST elevation; dead muscle through the wall with
//             ST elevation. The inner layer dies first. Troponin follows dead muscle, late: it is still under its limit
//             when the artery has only just closed, over it within six hours, and still over it after three days. Unstable
//             angina is a shortage that passes (Merck Manual: "transient"); an infarction's goes on
//   the rule  step 6 teaches that the ST segment lifts only when the wall runs short of blood through its whole thickness.
//             So in every picture the outermost row of cells is dusky or dead only while the ST segment is raised, and the
//             words "short of blood" point at a cell that is
//   pictures  every step draws at the start, middle and end of its motion, at every setting of Explore and in every
//             clinical state: a label a screen reader can use, no NaN, no repeated id, no part inside a part
//   page      every part a caption points to is in that step's picture; the published value, its source and its excerpt are
//             the ones this address has always shown; the steps, their order and the questions' ids are the published ones,
//             so old links and saved answers still work
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
const root = new URL('..', import.meta.url).pathname, dir = 'lab/acs-troponin';
registerHooks({ resolve: (s, c, next) => next(s.startsWith('/lab/') ? new URL(`file://${root}${s.slice(1)}`).href : s, c) });
const { eventAt, nameOf, shortAt, EVENTS } = await import(`../${dir}/model.js`);
const html = fs.readFileSync(`${root}${dir}/index.html`, 'utf8'), read = f => JSON.parse(fs.readFileSync(`${root}${dir}/${f}`, 'utf8')), cv = read('clinical-values.json'), plan = read('plan.json');
const HOURS = [0, 0.5, 1, 2, 3, 6, 12, 24, 48, 72];

test('a healthy heart: full flow, no dead muscle, a flat ST segment, troponin under its limit, at any hour', () => {
  for (const h of HOURS) { const e = eventAt({ block: 0 }, h); assert.ok(e.flow === 1 && e.short === 0 && e.dead === 0 && Math.abs(e.st) < 0.01 && e.troponin < 0.6, `${h} h`); }
});
test('a mild narrowing costs the resting muscle nothing', () => { assert.equal(eventAt(EVENTS.mild, 24).short, 0); });
test('unstable angina: short of blood in spells that pass, no dead muscle, no ST elevation, troponin under its limit throughout', () => {
  for (let h = 0; h <= 72; h += 0.1) { const e = eventAt(EVENTS.angina, h); assert.ok(e.dead === 0 && e.st <= 0 && e.troponin < 1, `${h} h`); }
  const spell = eventAt(EVENTS.angina, EVENTS.angina.spells[0][0] + 0.2), between = eventAt(EVENTS.angina, 24);
  assert.ok(spell.short > 0.15 && spell.st < -0.1, 'a spell'); assert.ok(between.short === 0 && Math.abs(between.st) < 0.01 && between.flow > spell.flow, 'between spells');
  assert.equal(nameOf(spell), 'angina'); assert.ok(EVENTS.angina.spells.length > 1 && EVENTS.angina.spells.every(([a, b]) => b - a < 3));
  for (const h of HOURS) for (const ev of [EVENTS.nstemi, EVENTS.stemi]) assert.ok(eventAt(ev, h).short > 0.7, 'the shortage of an infarction goes on');
});
test('the inner layers run short first; the outermost only when the ST segment is raised', () => {
  let was = -1;
  for (let block = 0; block <= 1.0001; block += 0.005) {
    const e = eventAt({ block: Math.min(1, block) }, 0); let last = 1;
    for (let d = 0; d <= 1; d += 0.05) { const s = shortAt(e, d); assert.ok(s <= last + 1e-9 && s >= 0, `at ${block.toFixed(3)} the wall is shorter of blood at depth ${d.toFixed(2)} than inside it`); last = s; }
    assert.equal(shortAt(e, 1) > 0, e.st > 0, `${(100 * block).toFixed(1)}% closed: outermost layer ${shortAt(e, 1).toFixed(2)}, ST ${e.st.toFixed(2)}`);
    assert.ok(e.short >= was); was = e.short;
  }
  for (const h of HOURS) { const e = eventAt(EVENTS.nstemi, h); assert.equal(shortAt(e, 1), 0, 'the outer layer of an NSTEMI has enough'); assert.ok(e.dead < 0.6); }
});
test('NSTEMI: the inner wall dies, not all of it; no ST elevation at any hour; troponin goes over its limit', () => {
  for (const h of HOURS) assert.ok(eventAt(EVENTS.nstemi, h).st <= 0, `${h} h`);
  const e = eventAt(EVENTS.nstemi, 24); assert.ok(e.dead > 0.2 && e.dead < 0.75 && e.troponin > 1); assert.equal(nameOf(e), 'nstemi');
});
test('STEMI: ST elevation at once, before troponin; in time the whole thickness dies, and more troponin leaves than in NSTEMI', () => {
  const early = eventAt(EVENTS.stemi, 0.5), late = eventAt(EVENTS.stemi, 24);
  assert.ok(early.st > 0.5 && early.troponin < 1, 'the ECG comes first'); assert.ok(late.dead > 0.9); assert.equal(nameOf(late), 'stemi');
  assert.ok(late.troponin > 1.3 * eventAt(EVENTS.nstemi, 24).troponin);
});
test('dead muscle only grows, from the inner layer out; troponin follows it, late, and lasts for days', () => {
  for (const ev of [EVENTS.nstemi, EVENTS.stemi]) {
    let was = -1; for (const h of HOURS) { const e = eventAt(ev, h); assert.ok(e.dead >= was); was = e.dead; }
    assert.ok(eventAt(ev, 1).dead > 0 && eventAt(ev, 1).troponin < 1, 'an hour in, muscle has died and the test does not show it');
    assert.ok(eventAt(ev, 6).troponin > 1, 'within six hours it does'); assert.ok(eventAt(ev, 72).troponin > 1, 'and still does after three days');
    assert.ok(eventAt(ev, 72).troponin < eventAt(ev, 24).troponin, 'by then it is falling');
  }
});
test('reopening: flow returns and the dying stops, the dead stay dead, and earlier saves more', () => {
  const never = eventAt(EVENTS.stemi, 24), soon = eventAt({ ...EVENTS.stemi, open: 1 }, 24), late = eventAt({ ...EVENTS.stemi, open: 6 }, 24);
  assert.ok(soon.flow > 0.8 && soon.short === 0); assert.ok(soon.dead > 0 && soon.dead < late.dead && late.dead < never.dead);
  assert.equal(soon.dead, eventAt({ ...EVENTS.stemi, open: 1 }, 1).dead, 'what had died by then is what is dead later');
  assert.ok(soon.troponin > 1 && soon.troponin < never.troponin); assert.ok(Math.abs(soon.st) < 0.1);
});
test('a reopened artery washes its troponin out sooner: the peak comes earlier', () => {
  const peak = ev => { let best = 0, at = 0; for (let h = 0; h <= 72; h += 0.5) { const q = eventAt(ev, h).troponin; if (q > best) [best, at] = [q, h]; } return at; };
  assert.ok(peak({ ...EVENTS.stemi, open: 2 }) < peak(EVENTS.stemi) - 1);
});
test('antithrombotic drugs: a smaller clot, more flow, less dead muscle, and nothing that had died comes back', () => {
  const a = eventAt(EVENTS.nstemi, 24), b = eventAt(EVENTS.treated, 24); assert.ok(EVENTS.treated.block < EVENTS.nstemi.block && b.flow > a.flow && b.dead < a.dead);
});

/* ---------- the pictures and the page ---------- */
const { scenes, exploreOf, stateOf } = await import(`../${dir}/pictures.js`);
function lint(name, markup) {
  const ids = [], stack = [];
  assert.ok(!/NaN|undefined|Infinity/.test(markup), `${name}: ${(/.{60}(?:NaN|undefined|Infinity).{20}/.exec(markup) || [])[0]}`);
  assert.ok(((/aria-label="([^"]*)"/.exec(markup) || [])[1] || '').length > 60, `${name}: its label is too short to stand for the picture`);
  assert.ok(+/viewBox="0 0 480 ([\d.]+)"/.exec(markup)[1] <= 420, `${name}: taller than 420`);
  for (const [, close, , attrs, self] of markup.matchAll(/<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g)) {
    if (close) { stack.pop(); continue; }
    const part = / data-part="/.test(attrs), id = / id="([^"]+)"/.exec(attrs);
    assert.ok(!part || !stack.some(Boolean), `${name}: a part inside a part (${attrs.slice(0, 80)})`);
    if (id) ids.push(id[1]);
    if (!self) stack.push(part);
  }
  assert.equal(new Set(ids).size, ids.length, `${name}: an id is used twice`);
}
const partsIn = m => new Set([...m.matchAll(/data-part="([^"]+)"/g)].flatMap(x => x[1].split(/\s+/)));
const drawn = (s, t) => { const out = s.render(t); return typeof out === 'string' ? out : out.svg; };
const steps = [...html.matchAll(/<article data-step="(\d+)"[^>]*data-kind="([^"]+)"[\s\S]*?<\/article>/g)].map(m => ({ no: m[1], kind: m[2], body: m[0] }));
for (const { no, kind, body } of steps) test(`step ${no}, ${kind}: draws, and holds every part its caption points to`, () => {
  for (const t of [0, 0.3, 0.5, 0.8, 1]) lint(`${kind} at ${t}`, drawn(scenes[kind], t));
  const has = new Set([0, 0.5, 1].flatMap(t => [...partsIn(drawn(scenes[kind], t))]));
  for (const [, p] of body.matchAll(/<dfn data-part="([^"]+)"/g)) assert.ok(p.split(/\s+/).some(x => has.has(x)), `the picture has no part "${p}"`);
});
test('Explore draws at every setting, and so does every clinical state', () => {
  for (const block of [0, 0.4, 0.78, 0.92, 1]) for (const open of [Infinity, 1, 12]) for (const h of [0.05, 3, 24, 72]) lint(`explore ${block} ${open} ${h}`, exploreOf({ block, open }, h));
  for (const id of ['', ...cv.states.map(s => s.id)]) lint(`state ${id || 'healthy'}`, stateOf(id));
});
test('the board never calls muscle short of blood once all of it is dead, nor dead while all of it lives', () => {
  for (let t = 0; t <= 1; t += 0.05) {
    const a = drawn(scenes.angina, t), s = drawn(scenes.stemi, t);
    assert.ok(!a.includes('>dead muscle<'), `unstable angina at ${t.toFixed(2)}`);
    if (t > 0.95) assert.ok(!s.includes('>short of blood<') && s.includes('>dead muscle<'), 'the end of STEMI');
  }
});


/* ---------- the rule of step 6, read off the drawings themselves ---------- */
const { P } = await import('../lab/kit/art/core.js');
// Every cell of a wall: where it lies and its color. The sheet's own outermost row is the one nearest the artery.
const LIVE = P.myo.cut, cellsOf = m => [...m.matchAll(/<path transform="translate\(([\d.-]+) ([\d.]+)\) rotate[^>]*? fill="([^"]+)" stroke="[^"]+" stroke-width="1.2"( stroke-dasharray)?/g)].map(([, x, y, fill, dead]) => ({ x: +x, y: +y, ill: fill.toLowerCase() !== LIVE.toLowerCase(), dead: !!dead }));
const outermost = all => { const top = Math.min(...all.map(c => c.y)); return all.filter(c => c.y === top && c.x > 0); };
// How far the drawn ST segment stands above the line between beats, in its own picture. The line is where the tracing begins.
const lifted = m => { const line = +/data-part="ecg"><path d="M[\d.]+ ([\d.]+)/.exec(m)[1], pts = [.../data-part="st"><path d="([^"]+)"/.exec(m)[1].matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map(p => +p[2]); return line - pts[Math.round(pts.length * 0.55)]; };
const boards = [['angina', scenes.angina], ['nstemi', scenes.nstemi], ['stemi', scenes.stemi], ['reperfusion', scenes.reperfusion], ['ecg', scenes.ecg]].flatMap(([k, s]) => Array.from({ length: 101 }, (_, i) => [`${k} at ${i}%`, drawn(s, i / 100)]))
  .concat([0, 40, 66, 70, 78, 80, 84, 88, 92, 94, 96, 98, 100].flatMap(b => [0.05, 1, 3, 12, 72].map(h => [`explore ${b}% ${h} h`, exploreOf({ block: b / 100 }, h)])), ['', ...cv.states.map(s => s.id)].map(id => [`state ${id || 'healthy'}`, stateOf(id)]));
test('a wall is dusky or dead in its outermost row only while the ST segment is raised', () => {
  for (const [name, m] of boards) { if (name.startsWith('reperfusion') || name === 'state reperfusion') continue; const ill = outermost(cellsOf(m)).some(c => c.ill), up = lifted(m); if (ill) assert.ok(up > 0.05, `${name}: the outermost cells are dusky or dead and the ST segment stands ${up.toFixed(1)} above the line`); if (up > 4) assert.ok(ill, `${name}: ST is raised and the outermost cells are pink`); }
  for (const [k, t] of [['ischemia', 1], ['injury', 0], ['injury', 1]]) { const all = cellsOf(drawn(scenes[k], t)); assert.ok(!outermost(all).some(c => c.ill), `step ${k}: a nearly closed artery leaves the outermost cells pink`); assert.ok(all.some(c => c.ill && !c.dead), `step ${k}: and dusky cells under them`); }
});
test('NSTEMI: dead inner cells, dusky ones over them, pink ones outside', () => {
  const all = cellsOf(drawn(scenes.nstemi, 1)).filter(c => c.x > 200 && c.x < 320), rows = [...new Set(all.map(c => c.y))].sort((a, b) => a - b).map(y => { const r = all.filter(c => c.y === y); return r.every(c => c.dead) ? 'dead' : r.some(c => c.ill) ? 'dusky' : 'pink'; });
  assert.deepEqual([...new Set(rows)], ['pink', 'dusky', 'dead'], rows.join(' ')); for (const k of ['pink', 'dusky', 'dead']) assert.ok(rows.filter(r => r === k).length >= 2, rows.join(' '));
});
test('"short of blood" points at a dusky cell, and "dead muscle" at a dead one', () => {
  for (const [name, m] of [...boards, ...[0, 0.5, 1].map(t => [`injury at ${t}`, drawn(scenes.injury, t)])]) for (const [words, want] of [['short of blood', c => c.ill && !c.dead], ['dead muscle', c => c.dead]]) {
    const hit = new RegExp(`(<g opacity="([\\d.]+)">)?<path d="M([\\d.]+) ([\\d.]+) L([\\d.]+) ([\\d.]+)"[^>]*>(?:<circle[^>]*>)?<text[^>]*>${words}`).exec(m); if (!hit || (hit[2] && +hit[2] < 0.95)) continue;
    const [x, y] = [+hit[5], +hit[6]], c = cellsOf(m).reduce((a, b) => Math.hypot((b.x - x) / 3, b.y - y) < Math.hypot((a.x - x) / 3, a.y - y) ? b : a);
    assert.ok(want(c), `${name}: "${words}" points at (${x}, ${y}), a cell that is ${c.dead ? 'dead' : c.ill ? 'dusky' : 'pink'}`);
  }
});
test('step 9: the shortage comes, passes and comes back; the clot, the muscle and the ST segment move together', () => {
  const runs = []; for (let i = 0; i <= 200; i++) { const m = drawn(scenes.angina, i / 200), ill = cellsOf(m).some(c => c.ill), low = lifted(m) < -3; assert.ok(!cellsOf(m).some(c => c.dead)); if (low) assert.ok(ill, `ST is low over pink muscle at ${i / 2}%`); if (runs.at(-1) !== ill) runs.push(ill); }
  assert.deepEqual(runs, [false, true, false, true], 'well, short, well again, short again');
  const said = scenes.angina.stages.map(s => s[1]).join(' | '); assert.match(said, /spell/); assert.match(said, /clears/);
});
test('step 8: every cause acts on one heart, and troponin always leaves from it', () => {
  const beads = m => [.../data-part="troponin"><g[^>]*>([\s\S]*?)<\/g>/.exec(m)[1].matchAll(/cx="([\d.]+)" cy="([\d.]+)"/g)].map(p => [+p[1], +p[2]]), all = [];
  for (let i = 0; i <= 100; i++) { const m = scenes.causes.render(i / 100), [, x, y] = /data-heart="([\d.]+) ([\d.]+)"/.exec(m); assert.match(m, /aria-label="[^"]*[Ee]ach in turn injures heart muscle, which leaks troponin/); for (const [a, b] of beads(m)) { assert.ok(b > +y - 30 && a > +x - 25, `a bead at (${a}, ${b}) has not come from the heart at (${x}, ${y})`); all.push(a); } if (i < 25) assert.ok(!/(<g opacity="0?\.[1-9]\d*"><g data-delta>|<g data-delta>)<text[^>]*>the same result/.test(m), `"the same result" under the first cause, at ${i}%`); }
  assert.ok(Math.min(...all) > 200); assert.match(scenes.causes.render(0.7), /the same result/);
});
test('reopening: the arrows point the way the curves do against an artery that stays shut', () => {
  const { readout } = scenes.reperfusion.render(1), rows = [...readout.matchAll(/<b>([^<]+)<\/b> <span class="(\w+)">([^<]+)/g)].map(m => [m[1], m[2], m[3]]), peak = rows.find(r => /peak/.test(r[0]));
  assert.equal(peak[1], 'down', JSON.stringify(rows)); assert.ok(!rows.some(r => r[0] === 'Troponin' && r[1] === 'up')); assert.match(readout, /over its limit for days/);
  assert.match(cv.states.find(s => s.id === 'reperfusion').arrows.troponin.words, /healthy limit/);
});
test('small words: "no flow" is a closed artery, the healthy heart has no plaque, and fibrinolytics are for STEMI', () => {
  for (const b of [90, 94, 96, 98]) assert.ok(!exploreOf({ block: b / 100 }, 3).includes('>no flow<'), `${b}% closed`); assert.ok(exploreOf({ block: 1 }, 3).includes('>no flow<'));
  assert.ok(!stateOf('').includes('core plaque') && exploreOf({ block: 0 }, 3).includes('core plaque'));
  assert.match(html.replace(/<[^>]+>/g, ''), /STEMI[^.]*fibrinolytic/); assert.match(html.replace(/<[^>]+>/g, ''), /unstable angina[^<]*?spells/i);
});
test('the words in the pictures wait for what they name', () => {
  const at = (s, t) => s.stages.findLast(([from]) => t >= from)[1], dots = m => [...m.matchAll(/<circle cx="([\d.]+)" cy="(1[678]\d(?:\.\d+)?)" r="3.3"/g)].length;
  const over = m => { const y = +/<path d="M60 ([\d.]+) H470"[^>]*stroke-dasharray="2 4"/.exec(m)[1], [, cy] = /<circle cx="[\d.]+" cy="([\d.]+)" r="5"/.exec(m); return +cy < y; };
  let blood = 1, limit = 1;
  for (let t = 0; t <= 1; t += 0.005) { const m = drawn(scenes.troponin, t); if (dots(m) && blood === 1) blood = t; if (over(m) && limit === 1) limit = t; if (Math.abs(t - limit) > 0.011) assert.equal(/over the limit|days/.test(at(scenes.troponin, t)), over(m), `step 7 at ${t.toFixed(3)}: "${at(scenes.troponin, t)}"`); }
  assert.ok(blood < limit, `troponin is over its limit at ${limit.toFixed(2)}, before any has reached the blood at ${blood.toFixed(2)}`);
  for (let t = 0; t <= 1; t += 0.01) { const m = drawn(scenes.stemi, t); if (m.includes('>the whole wall<')) assert.ok(!m.includes('>short of blood<') || t > 0.6, `STEMI at ${t.toFixed(2)}: "the whole wall" while cells beside it are alive`); }
});
test('the address keeps what a reader may have saved: the published steps in their order, and the questions by id', () => {
  assert.deepEqual(steps.map(s => s.kind), ['flow', 'plaque', 'clot', 'ischemia', 'injury', 'ecg', 'troponin', 'causes', 'angina', 'nstemi', 'stemi', 'drugs', 'reperfusion']);
  assert.deepEqual(steps.map(s => +s.no), steps.map((_, i) => i + 1));
  assert.deepEqual(plan.quiz.map(q => [q.id, q.objective, q.step]), [['q1', 1, 'flow'], ['q2', 1, 'clot'], ['q3', 2, 'angina'], ['q4', 2, 'nstemi'], ['q5', 2, 'stemi'], ['q6', 3, 'troponin'], ['q7', 4, 'drugs'], ['q8', 4, 'reperfusion']]);
  assert.deepEqual(Object.keys(plan.checks), ['angina', 'nstemi', 'stemi', 'drugs', 'reperfusion']);
});
test('the troponin limit, its assay, its source and its words are the published ones', () => {
  const [v] = cv.values;
  assert.equal(cv.values.length, 1);
  assert.deepEqual([v.id, v.high, v.low, v.typical, v.unit, v.label, v.source], ['troponin', 14, null, null, 'ng/L', 'Roche Elecsys high-sensitivity cardiac troponin T', 'westwood']);
  assert.equal(v.excerpt, 'Both versions of the assay can detect cTnT in 61% of the reference population and have a recommended 99th percentile cut-off of 14 ng/l, with a CV of < 10%.');
  assert.equal(v.note, 'The 99th percentile is an upper reference limit, not a diagnostic result by itself. Other assays and populations can use different limits.');
  const arrow = (s, k) => cv.states.find(x => x.id === s).arrows[k];
  assert.deepEqual(['angina', 'infarction', 'reperfusion'].map(s => arrow(s, 'troponin').dir), ['same', 'up', 'up']);
  assert.match(arrow('angina', 'troponin').excerpt, /by definition, is < 99th percentile/); assert.match(arrow('infarction', 'troponin').excerpt, /^Non.ST-segment elevation MI/); assert.match(arrow('reperfusion', 'troponin').excerpt, /within 6 hours of a heart attack/);
  for (const x of [...cv.values, ...cv.states.flatMap(s => Object.values(s.arrows))]) assert.ok(cv.sources[x.source] && x.where && x.excerpt, JSON.stringify(x));
  for (const id of Object.keys(cv.sources)) assert.ok(JSON.stringify([cv.values, cv.states]).includes(`"source":"${id}"`), `${id} is listed and never used`);
});
