#!/usr/bin/env node
// Node tests for lab/mitral-stenosis/lungs.js, step 13 of Lesson 44. Never shipped (tools/ is export-ignore).
//   node --test tools/lab-lungs-test.mjs
//
// The picture prints a pressure beside the fluid it causes, so the two have to agree with the source: the lesson once
// drew an air sac filling at 16 mmHg. The pressures at which fluid leaves the vessels and reaches the air sacs are read from
// clinical-values.json, where each stands with its citation; these tests hold the drawing and the model to them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { leftBeat, sweep, closing } from '../lab/kit/leftbeat.js';
import { fluidAt, closed, STAGES } from '../lab/mitral-stenosis/lungs.js';

const cv = JSON.parse(fs.readFileSync(new URL('../lab/mitral-stenosis/clinical-values.json', import.meta.url), 'utf8'));
const cited = id => cv.referenceValues.find(v => v.id === id), WALLS = cited('lung-walls').low, SACS = cited('lung-sacs').low;
const S = Object.fromEntries(Object.entries(cv.modelBaseline.scenarios).map(([k, v]) => [k, v.settings]));
const lungAt = (() => { const s = sweep({}, S.backed, 10, closing); return t => s(closed(t)).values.lung; })();
const fluid = p => fluidAt(p, WALLS, SACS);

test('the thresholds are cited, and in the order fluid moves', () => {
  for (const id of ['lung-normal', 'lung-walls', 'lung-sacs']) { const v = cited(id); assert.ok(v && cv.sources[v.source] && v.where, id); }
  assert.ok(cited('lung-normal').high < WALLS && WALLS >= 18 && SACS >= 25 && WALLS < SACS);
});
test('no fluid below the first pressure, and a dry air sac below the second', () => {
  for (const p of [6, 11, 16, WALLS]) assert.deepEqual(fluid(p), { walls: 0, sacs: 0 }, `${p} mmHg`);
  for (const p of [WALLS + 1, SACS - 1, SACS]) assert.ok(fluid(p).walls > 0 && fluid(p).sacs === 0, `${p} mmHg`);
  assert.ok(fluid(SACS + 1).sacs > 0 && fluid(SACS + 1).walls === 1);
});
test('the step starts healthy and ends past the second pressure, with the air sac drawn as full as it gets', () => {
  assert.ok(lungAt(0) >= cited('lung-normal').low && lungAt(0) <= cited('lung-normal').high, `starts at ${lungAt(0)}`);
  assert.ok(lungAt(1) > SACS + 1.5, `ends at ${lungAt(1)}`); assert.equal(fluid(lungAt(1)).sacs, 1);
});
test('the other narrow valves of the lesson keep the lungs dry', () => { for (const k of ['narrow', 'tight', 'fast', 'fibrillation']) assert.equal(fluid(leftBeat(S[k]).values.lung).walls, 0, k); });
test('the pressure climbs evenly and never falls back', () => {
  const s = sweep({}, S.backed, 10, closing), p = Array.from({ length: 21 }, (_, i) => s(i / 20).values.lung), steps = p.slice(1).map((x, i) => x - p[i]);
  assert.ok(steps.every(d => d > 0), p.join()); assert.ok(Math.max(...steps) < 0.12 * (p.at(-1) - p[0]), `largest step ${Math.max(...steps)}`);
});
test('each stage is named when the model gets there, within a fiftieth of the motion, and never early', () => {
  const when = at => { for (let t = 0; t <= 1; t += 0.0005) if (lungAt(t) > at) return t; return null; };
  for (const [name, at] of [['fluid leaves the vessels', WALLS], ['fluid in the air sacs', SACS]]) {
    const said = STAGES.find(([, w]) => w === name)[0], real = when(at);
    assert.ok(said >= real && said - real < 0.02, `"${name}" is said at ${said}; the model is there at ${real?.toFixed(3)}`);
  }
});
test('the caption gives the same two pressures as the scale', () => {
  const cap = fs.readFileSync(new URL('../lab/mitral-stenosis/index.html', import.meta.url), 'utf8').match(/data-kind="pulmonary"[\s\S]*?<p class="caption">([\s\S]*?)<\/p>/)[1];
  assert.match(cap, new RegExp(`Above about ${WALLS} mmHg, fluid starts to leave`)); assert.match(cap, new RegExp(`Above about ${SACS} it reaches the air sacs`));
});
