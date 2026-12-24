// The insulin lesson's pictures, held to its own sources: node --test tools/lab-insulin-test.mjs
//
// Expected behaviour: wherever lab/insulin-glucose/clinical-values.json cites a direction for a drug or a disease
// (blood glucose, fasting glucose), the teaching model moves the same way, and far enough that the lesson's readout
// says so. The readout calls a change of less than SAME (4%) "about the same", which is how a DPP-4 inhibitor came to
// be shown leaving the fasting sugar alone.
//   And in the sulfonylurea step, the label of the calcium channel reads as that: "calcium" once stood level with the insulin
// molecules, in their green, and read as their name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
const lab = new URL('../lab/insulin-glucose/', import.meta.url), require = createRequire(import.meta.url);
const GM = require(new URL('model.js', lab).pathname);
const cited = JSON.parse(fs.readFileSync(new URL('clinical-values.json', lab), 'utf8')).states;
const SAME = 0.04, FROM = { type1: ['normal'], type2: ['normal'], insulin: ['type1'], metformin: ['type2'], sulfonylurea: ['type2'], sglt2: ['type2'], glp1: ['type2'], dpp4: ['type2'] };
for (const s of cited.filter(s => FROM[s.id])) {
  test(`${s.label}: the model moves blood glucose the way the source says, enough to read`, () => {
    const ref = GM.simulate(GM.build(...FROM[s.id])), now = GM.simulate(GM.DISEASE[s.id] ? GM.build(s.id) : GM.build(FROM[s.id][0], [s.id]));
    for (const [key, was, is] of [['glucose', ref.peak.G, now.peak.G], ['fasting', ref.fasting.G, now.fasting.G]]) {
      if (!s.shifts[key]) continue;
      const change = is / was - 1;
      assert.equal(change > SAME ? 'up' : change < -SAME ? 'down' : 'about the same', s.shifts[key], `${key}: ${was.toFixed(1)} to ${is.toFixed(1)}`);
    }
  });
}
test('a normal body starts and ends inside the range the lesson quotes', () => {
  const r = GM.simulate(GM.build('normal'));
  assert.ok(r.fasting.G > 70 && r.fasting.G < 100, String(r.fasting.G));
  assert.ok(Math.abs(r.at(240).G - r.fasting.G) < 12);
});

// The pictures live in app.js, which hands them to the kit: stand in for the kit and take them, and for the page it wires.
const root = new URL('..', import.meta.url).pathname;
registerHooks({ resolve: (x, c, next) => x === '/lab/kit/kit.js' ? { url: 'data:text/javascript,export const lesson = o => { globalThis.LESSON = o; };', shortCircuit: true } : next(x.startsWith('/lab/') ? new URL(`file://${root}${x.slice(1)}`).href : x, c) });
const page = new Proxy(() => {}, { get: () => page, apply: () => page, set: () => true });
globalThis.window = { GlucoseModel: GM }; globalThis.document = { querySelector: () => page, querySelectorAll: () => [] };
await import(new URL('app.js', lab).href);
const { textWidth } = await import(new URL('../lab/kit/art/core.js', import.meta.url).href);
test('step 16 names the calcium channel at the channel, apart from the insulin and out of its colour', () => {
  const CHANNEL = 196, scene = globalThis.LESSON.scenes.sulfonylurea;             // cx in siteOf('sulfonylurea')
  for (const t of [0, 0.4, 0.6, 0.8, 1]) {
    const out = scene.render(t), svg = out.svg || out, labels = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"([^>]*)>([^<]*calcium[^<]*)</g)].map(m => ({ x: +m[1], y: +m[2], attrs: m[3], words: m[4] }));
    assert.equal(labels.length, 1); const [l] = labels, w = textWidth(l.words, 'xs b'), left = /text-anchor="start"/.test(l.attrs) ? l.x : l.x - w / 2;
    assert.equal(l.words, 'calcium channel');
    assert.ok(!/teal|green/.test(l.attrs), `in the insulin's colour: ${l.attrs}`);
    assert.ok(left - 4 <= CHANNEL && left + w >= CHANNEL, `it stands at ${Math.round(left)} to ${Math.round(left + w)}, the channel at ${CHANNEL}`);
    // every insulin molecule on its way out, by where it is put
    const insulin = [...svg.matchAll(/translate\(([\d.]+) ([\d.]+)\) scale\(0\.45 0\.45\)/g)].map(m => [+m[1], +m[2]]);
    if (t > 0.5) assert.ok(insulin.length, 'insulin is drawn');
    for (const [x, y] of insulin) assert.ok(x - 14 > left + w || Math.abs(y - (l.y - 6)) > 20, `an insulin molecule at ${x}, ${y} stands beside the word`);
  }
});
