#!/usr/bin/env node
// Node tests for lab/kit/art/body.js (never shipped: tools/ is export-ignore).
//   node tools/art-tests/body.test.mjs          every test
//   node tools/art-tests/body.test.mjs places   only tests whose name contains "places"
// No dependencies; same style as tools/lab-art-test.mjs.
//
// What is tested, and why:
//   organs     brain, thyroid, liver, stomach, pancreas, bladder and torso are Arts (svg, box, at, outline) that honour
//              x, y, s, keep their stroke weight at scale, and draw inside the box they report.
//   sides      a front view: the liver's large lobe is at the reader's left, the stomach's body at the right.
//   figure     bodyFigure is 1000 x 800, every PLACES entry has a point on it, and each point is on what it names.
//   lints      unique ids, no nested data-part (the lens is an inset, a picture within the picture), every url(#) resolves, no hex and no dash in body.js.
import fs from 'node:fs';

const root = new URL('../..', import.meta.url).pathname;
const only = process.argv[2] || '';
const tests = [];
const test = (name, fn) => tests.push([name, fn]);
class Fail extends Error {}
const ok = (cond, msg) => { if (!cond) throw new Fail(msg); };
const core = await import(root + 'lab/kit/art/core.js');
const body = await import(root + 'lab/kit/art/body.js');
const ORGANS = ['brain', 'thyroid', 'liver', 'stomach', 'pancreas', 'bladder', 'torso'];

function scan(markup) {
  const stack = [], ids = [], refs = [], nested = [];
  for (const m of markup.matchAll(/<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g)) {
    const [, close, , attrs, self] = m;
    if (close) { stack.pop(); continue; }
    const part = (/\sdata-part="([^"]*)"/.exec(attrs) || [])[1];
    if (part && stack.some(s => s && s !== 'inset')) nested.push(`${part} inside ${stack.filter(Boolean).join(' > ')}`);
    for (const x of attrs.matchAll(/\sid="([^"]+)"/g)) ids.push(x[1]);
    for (const r of attrs.matchAll(/url\(#([^)]+)\)|href="#([^"]+)"/g)) refs.push(r[1] || r[2]);
    if (!self) stack.push(part || null);
  }
  return { ids, refs, nested };
}
const inside = ([x, y], [bx, by, bw, bh], pad = 0) => x >= bx - pad && x <= bx + bw + pad && y >= by - pad && y <= by + bh + pad;

for (const name of ORGANS) test(`organs: ${name} is an Art that honours x, y and s`, () => {
  const a = body[name]({ key: 'a' }), b = body[name]({ x: 100, y: 50, s: 2, key: 'b' });
  ok(typeof a.svg === 'string' && a.box.length === 4 && a.box.every(Number.isFinite) && Object.keys(a.at).length, 'svg, box and at');
  ok(core.samplePath(a.outline(), 12).every(p => inside(p, a.box, 3)), `the outline leaves the box ${a.box}`);
  ok(Object.entries(a.at).every(([, p]) => inside(p, a.box)), 'an anchor is outside the box');
  ok(Math.abs(b.box[2] - 2 * a.box[2]) < 0.1 && Math.abs(b.box[0] - (100 + 2 * a.box[0])) < 0.1, `placed box ${b.box} from ${a.box}`);
  const [k, p] = Object.entries(a.at)[0];
  ok(Math.hypot(b.at[k][0] - (100 + 2 * p[0]), b.at[k][1] - (50 + 2 * p[1])) < 0.1, 'anchors move with it');
  ok(b.svg.includes(`stroke-width="${core.SW.outline / 2}"`) || b.svg.includes(`stroke-width="${core.f(core.SW.outline / 2)}"`), 'the outline keeps its weight at scale 2');
});
test('sides: a front view, the reader facing the patient', () => {
  ok(body.liver().at['right-lobe'][0] < 0, 'the right lobe of the liver is at the reader\'s left');
  ok(body.stomach().at.body[0] > 0, 'the stomach lies toward the reader\'s right');
  ok(body.pancreas().at.head[0] < body.pancreas().at.tail[0], 'the pancreas has its head at the reader\'s left');
});
test('figure: every place has a point on the plate, on its own side', () => {
  const b = body.bodyFigure();
  ok(b.box.join() === '0,0,1000,800', `plate is ${b.box}`);
  for (const [id, p] of Object.entries(body.PLACES)) {
    ok(b.at[id], `${id} has no point`);
    ok(inside(b.at[id], b.box), `${id} is off the plate`);
    ok(p.name && body.ORGANS[p.organ], `${id} needs a name and an organ of ORGANS`);
    if (p.side === 'cell') ok(Math.hypot(b.at[id][0] - b.lens.x, b.at[id][1] - b.lens.y) < b.lens.r && p.seat?.length === 3, `${id} is under the lens and has a seat`);
    else ok(['left', 'right'].includes(p.side), `${id} needs a side`);
  }
  for (const o of Object.keys(body.ORGANS)) ok(Object.values(body.PLACES).some(p => p.organ === o), `organ ${o} has no place`);
});
test('figure: the heart sits left of the midline of the body, the liver right of it', () => {
  const b = body.bodyFigure(), mid = b.at.brain[0] - 28;
  ok(b.at.pump[0] > mid && b.at.liver[0] < mid && b.at.stomach[0] > mid, 'the organs are on the wrong side');
  ok(b.at.adrenal[1] < b.at.kidneys[1] && b.at.brain[1] < b.at.thyroid[1] && b.at.thyroid[1] < b.at.pump[1], 'the organs are out of order from head to foot');
});
test('lints: ids, parts and references', () => {
  const { ids, refs, nested } = scan(body.bodyFigure().svg), shared = new Set(Object.keys(core.P));
  ok(new Set(ids).size === ids.length, `an id is used twice: ${ids.filter((x, i) => ids.indexOf(x) !== i)[0]}`);
  ok(!nested.length, nested[0]);
  const lost = refs.filter(r => !ids.includes(r) && !(r.startsWith('ax-') && shared.has(r.slice(3))));
  ok(!lost.length, `url(#${lost[0]}) resolves to nothing`);
});
test('lints: body.js names its colours and holds no dash', () => {
  const s = fs.readFileSync(root + 'lab/kit/art/body.js', 'utf8');
  ok(!/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/.test(s), 'a hex colour outside core.js');
  ok(![0x2013, 0x2014].some(c => s.includes(String.fromCharCode(c))), 'an en or em dash');
});

let pass = 0, fail = 0;
for (const [name, fn] of tests) {
  if (only && !name.includes(only)) continue;
  try { await fn(); pass++; console.log(`ok    ${name}`); }
  catch (e) { fail++; console.log(`FAIL  ${name}\n      ${e instanceof Fail ? e.message : e.stack}`); }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
