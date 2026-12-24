#!/usr/bin/env node
// Node tests for lesson 46, lab/coronary-flow-oxygen-demand. Never shipped: tools/ is export-ignore.
//   node --test tools/lab-coronary-test.mjs
//
// Steps 4 and 5 say what the wall is doing in two places: a headline in the picture and a word on the player. They once
// changed at different moments, so the player said "the squeeze" over a picture headed "relaxed", and "flow eases" flashed
// before any blood had rushed in. Expected: the two change together, each says its part once, and flow is said to ease
// only after it has peaked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
const root = new URL('..', import.meta.url).pathname, dir = 'lab/coronary-flow-oxygen-demand';
registerHooks({ resolve: (s, c, next) => next(s.startsWith('/lab/') ? new URL(`file://${root}${s.slice(1)}`).href : s, c) });
const { makeModel } = await import(`../${dir}/model.js`), { makeScenes } = await import(`../${dir}/pictures.js`);
const cv = JSON.parse(fs.readFileSync(`${root}${dir}/clinical-values.json`, 'utf8'));
const value = id => cv.values.find(v => v.id === id), reserve = value('reserve');
const model = makeModel({ ...cv.modelBaseline.beat, reserve: (reserve.low + reserve.high) / 2 }), NORMAL = model.fillIn({});
const settingsOf = id => { const s = cv.modelBaseline.scenarios[id]; return s ? { ...(s.from ? settingsOf(s.from) : NORMAL), ...s.settings } : { ...NORMAL }; };
const { scenes } = makeScenes(model, { settingsOf, most: model.reach({}), extraction: value('extraction').typical / 100 });

const said = (sc, t) => sc.stages.findLast(([from]) => t >= from)[1];
const headline = (sc, t) => { const out = sc.render(t); return /<text[^>]* y="26"[^>]*>([^<]+)</.exec(out.svg || out)[1]; };
const flow = (sc, t) => +(/data-part="flow"><rect[^>]* width="([\d.]+)"/.exec(sc.render(t)) || [])[1];
// The stretches of a picture: each headline with the words the player says while it stands, in the order they come.
const stretches = sc => { const runs = []; for (let i = 0; i <= 1000; i++) { const t = i / 1000, h = headline(sc, t), w = said(sc, t); if (runs.at(-1)?.h !== h) runs.push({ h, words: new Set(), from: t }); runs.at(-1).words.add(w); } return runs; };

for (const kind of ['compression', 'diastole']) test(`${kind}: the headline and the player's word change together, and nothing is said twice`, () => {
  const runs = stretches(scenes[kind]), heads = runs.map(r => r.h), words = runs.flatMap(r => [...r.words]);
  assert.equal(new Set(heads).size, heads.length, `a headline comes back: ${runs.map(r => `${r.from} ${r.h}`).join(' | ')}`);
  assert.equal(new Set(words).size, words.length, `one word stands under two headlines: ${runs.map(r => `"${r.h}": ${[...r.words].join(', ')}`).join(' | ')}`);
  for (const r of runs) assert.ok(r === runs[0] || r.from > 0.05, `"${r.h}" flashes at ${r.from}`);
  runs.forEach((r, i) => assert.ok((runs[i + 1]?.from ?? 1) - r.from > 0.08, `"${r.h}" stands for only ${((runs[i + 1]?.from ?? 1) - r.from).toFixed(3)} of the picture`));
});
test('the picture never calls the wall relaxed once the player says it squeezes', () => {
  const sc = scenes.compression;
  for (let t = 0; t <= 1; t += 0.005) assert.equal(/^relaxed/.test(headline(sc, t)), said(sc, t) === 'relaxed', `${t.toFixed(3)}: "${headline(sc, t)}" and "${said(sc, t)}"`);
});
test('flow is said to ease only after its peak, and to surge while it is near it', () => {
  const sc = scenes.diastole, all = Array.from({ length: 501 }, (_, i) => ({ t: i / 500, q: flow(sc, i / 500) })), peak = all.reduce((a, b) => b.q > a.q ? b : a);
  for (const { t, q } of all) {
    if (/eases/.test(headline(sc, t)) || said(sc, t) === 'flow eases') assert.ok(t > peak.t && q < peak.q * 0.95, `"flow eases" at ${t}; the peak is at ${peak.t}`);
    if (said(sc, t) === 'flow surges') assert.ok(q > peak.q * 0.7, `"flow surges" at ${t}, at ${Math.round(100 * q / peak.q)}% of the peak`);
  }
  assert.equal(said(sc, peak.t), 'flow surges');
});
test('step 4 ends as step 5 begins, with almost no flow: nothing on either says that it stops altogether', () => {
  const last = scenes.compression.stages.at(-1), first = scenes.diastole.stages[0];
  for (const w of [...last.slice(1), ...first.slice(1), scenes.compression.render(1)].flat()) assert.ok(!/\bstops?\b/.test(String(w).replace(/almost stops?/g, '')), String(w).slice(0, 400));
  assert.match(last[1], /almost/); assert.match(last[2], /almost/); assert.match(first[2], /almost/);
});
