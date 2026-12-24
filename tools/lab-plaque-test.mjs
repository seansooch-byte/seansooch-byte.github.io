#!/usr/bin/env node
// Node tests for lesson 47, lab/atherosclerosis-plaque-rupture, and the plaque it draws, lab/kit/plaque.js. Never shipped: tools/ is export-ignore.
//   node --test tools/lab-plaque-test.mjs
//
// What is tested, and why:
//   model     the plaque behind Explore moves the way the cited reviews say: a bigger plaque leaves less room, a
//             vulnerable one has a bigger core and a thinner cap and no less room, a tear costs room, a statin shrinks the
//             core and thickens the cap, and an antiplatelet drug keeps the clot smaller without taking it away
//   pictures  every step draws at the start, middle and end of its motion, at every setting of Explore and in every
//             clinical state: a label a screen reader can use, no NaN, no repeated id, no part inside a part
//   page      every part a caption points to is in that step's picture; every value and arrow names a source it lists
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
const root = new URL('..', import.meta.url).pathname, dir = 'lab/atherosclerosis-plaque-rupture';
registerHooks({ resolve: (s, c, next) => next(s.startsWith('/lab/') ? new URL(`file://${root}${s.slice(1)}`).href : s, c) });
const { room, surface, coreTop, capAt, HEALTHY } = await import('../lab/kit/plaque.js');
const { plaque } = await import(`../${dir}/model.js`);
const { scenes, exploreOf, stateOf } = await import(`../${dir}/pictures.js`);
const html = fs.readFileSync(`${root}${dir}/index.html`, 'utf8'), cv = JSON.parse(fs.readFileSync(`${root}${dir}/clinical-values.json`, 'utf8'));
const TYPES = ['stable', 'vulnerable'], DRUGS = ['none', 'statin', 'antiplatelet'];

test('a healthy artery is all room, and a bigger plaque leaves less of it', () => {
  assert.ok(Math.abs(room(HEALTHY) - 1) < 0.02);
  for (const type of TYPES) { let was = 2; for (const size of [0, 0.25, 0.5, 0.75, 1]) { const r = room(plaque({ type, size })); assert.ok(r < was, `${type} ${size}`); was = r; } }
});
test('a vulnerable plaque of the same size: bigger core, thinner cap, no less room', () => {
  for (const size of [0.4, 0.6, 1]) {
    const a = plaque({ type: 'stable', size }), b = plaque({ type: 'vulnerable', size });
    assert.ok(coreTop(0, b) > coreTop(0, a) && capAt(b) < 0.4 * capAt(a));
    assert.ok(Math.abs(room(a) - room(b)) < 0.005);
  }
});
test('the core always lies inside the plaque, under its cap', () => {
  for (const type of TYPES) for (const drug of DRUGS) for (const size of [0, 0.2, 0.6, 1]) { const s = plaque({ type, size, drug }); for (let u = -1; u <= 1; u += 0.05) assert.ok(coreTop(u, s) <= surface(u, s), `${type} ${drug} ${size} ${u}`); }
});
test('a tear costs room; the bigger the core it opens, the more', () => {
  const left = type => room(plaque({ type, size: 0.6, torn: true }));
  for (const type of TYPES) assert.ok(left(type) < room(plaque({ type, size: 0.6 })) - 0.1);
  assert.ok(left('vulnerable') < left('stable'));
});
test('a statin shrinks the core and thickens the cap; it does not touch a clot', () => {
  for (const type of TYPES) {
    const a = plaque({ type, size: 0.6 }), b = plaque({ type, size: 0.6, drug: 'statin' });
    assert.ok(coreTop(0, b) < coreTop(0, a) && capAt(b) > capAt(a) && b.ldl < a.ldl && b.size <= a.size);
  }
});
test('an antiplatelet drug keeps the clot smaller and takes nothing else away', () => {
  for (const type of TYPES) {
    const a = plaque({ type, size: 0.6, torn: true }), b = plaque({ type, size: 0.6, torn: true, drug: 'antiplatelet' });
    assert.ok(b.clot > 0 && b.clot < 0.6 * a.clot && room(b) > room(a) && b.core === a.core && b.cap === a.cap);
  }
});

function lint(name, markup) {
  const ids = [], stack = [];
  assert.ok(!/NaN|undefined|Infinity/.test(markup), `${name}: ${(/.{60}(?:NaN|undefined|Infinity).{20}/.exec(markup) || [])[0]}`);
  assert.ok(((/aria-label="([^"]*)"/.exec(markup) || [])[1] || '').length > 60, `${name}: its label is too short to stand for the picture`);
  assert.ok(+/viewBox="0 0 480 ([\d.]+)"/.exec(markup)[1] <= 420, `${name}: taller than 420`);
  for (const [, close, tag, attrs, self] of markup.matchAll(/<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g)) {
    if (close) { stack.pop(); continue; }
    const part = / data-part="/.test(attrs), id = / id="([^"]+)"/.exec(attrs);
    assert.ok(!part || !stack.some(Boolean), `${name}: a part inside a part (${tag}${attrs.slice(0, 80)})`);
    if (id) ids.push(id[1]);
    if (!self) stack.push(part);
  }
  assert.equal(new Set(ids).size, ids.length, `${name}: an id is used twice`);
}
const partsIn = m => new Set([...m.matchAll(/data-part="([^"]+)"/g)].flatMap(x => x[1].split(/\s+/)));
const drawn = (s, t) => { const out = (typeof s === 'function' ? s : s.render)(t); return typeof out === 'string' ? out : out.svg; };
const steps = [...html.matchAll(/<article data-step="(\d+)"[^>]*data-kind="([^"]+)"[\s\S]*?<\/article>/g)].map(m => ({ no: m[1], kind: m[2], body: m[0] }));
for (const { no, kind, body } of steps) test(`step ${no}, ${kind}: draws, and holds every part its caption points to`, () => {
  for (const t of [0, 0.3, 0.5, 0.8, 1]) lint(`${kind} at ${t}`, drawn(scenes[kind], t));
  const has = partsIn(drawn(scenes[kind], 1));
  for (const [, p] of body.matchAll(/<dfn data-part="([^"]+)"/g)) assert.ok(p.split(/\s+/).some(x => has.has(x)), `the picture has no part "${p}"`);
});
test('Explore draws at every setting, and so does every clinical state', () => {
  for (const type of TYPES) for (const drug of DRUGS) for (const torn of [false, true]) for (const size of [0, 0.5, 1]) lint(`explore ${type} ${drug} ${torn} ${size}`, exploreOf({ type, drug, torn, size }));
  for (const id of ['', ...cv.states.map(s => s.id)]) lint(`state ${id || 'healthy'}`, stateOf(id));
});
test('every value and arrow names a source the page lists, and the LDL number is the one this page has always shown', () => {
  for (const v of [...cv.values, ...cv.states.flatMap(s => Object.values(s.arrows))]) assert.ok(cv.sources[v.source] && v.where && (v.excerpt || v.says), JSON.stringify(v));
  const ldl = cv.values.find(v => v.id === 'ldl');
  assert.deepEqual([ldl.high, ldl.unit], [100, 'mg/dL']);
});
