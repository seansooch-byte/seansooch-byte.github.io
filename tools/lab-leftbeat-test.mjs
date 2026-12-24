#!/usr/bin/env node
// Node tests for lab/kit/leftbeat.js, the left-heart beat behind lessons 43 to 45 (never shipped: tools/ is
// export-ignore). Standalone, no dependencies: node --test tools/lab-leftbeat-test.mjs
// They check that the model behaves the way the cited sources say these hearts do (directions, timing and shape),
// and that it keeps its own books: blood in equals blood out. They do not check it against patient numbers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const { leftBeat, sweep, between, SETTINGS } = await import(root + 'lab/kit/leftbeat.js');
const V = s => leftBeat(s).values;
const scan = (b, n = 2000) => Array.from({ length: n }, (_, i) => b.at(i / n * b.T));
const sum = (b, fn, n = 2000) => scan(b, n).reduce((a, m) => a + fn(m), 0) * b.T / n;
// the settings the lessons themselves use, by name
const lessonFile = (slug, name) => fs.readFileSync(`${root}lab/${slug}/${name}`, 'utf8');
const settingsOf = slug => Object.fromEntries(Object.entries(JSON.parse(lessonFile(slug, 'clinical-values.json')).modelBaseline.scenarios).map(([k, v]) => [k, v.settings]));
const MR = settingsOf('mitral-regurgitation'), AR = settingsOf('aortic-regurgitation');
const LEAKY = { mitralLeak: 0.35, lvRemodel: 0.5, laRemodel: 0.5 }, NARROW = { mitralArea: 1, laRemodel: 0.8 }, BACK = { aorticLeak: 0.25, lvRemodel: 0.7 };

test('a normal beat is an ordinary one', () => {
  const v = V({});
  assert.ok(v.sys > 110 && v.sys < 130 && v.dia > 70 && v.dia < 85, `${v.sys}/${v.dia}`);
  assert.ok(v.edv > 105 && v.edv < 135 && v.ef > 52 && v.ef < 72, `${v.edv}, ${v.ef}%`);
  assert.ok(v.laMean > 3 && v.laMean < 12 && v.gradient < 4, `${v.laMean}, ${v.gradient}`);
  assert.equal(Math.round(v.leakM + v.leakA), 0);
});
test('blood in equals blood out, in every state', () => {
  for (const s of [{}, LEAKY, NARROW, BACK, { mitralLeak: 0.4 }, { aorticLeak: 0.35 }, { ...NARROW, hr: 110, atrial: 0 }]) {
    const b = leftBeat(s), across = sum(b, m => m.qm), out = sum(b, m => m.qa);
    assert.ok(Math.abs(across - out) < 1.5, `${JSON.stringify(s)}: ${across} in, ${out} out`);
    assert.ok(Math.abs(b.values.stroke - (b.values.edv - b.values.esv)) < 9, 'the stroke is the change in volume');
  }
});
test('blood only ever runs down a pressure, give or take its own momentum', () => {
  for (const s of [LEAKY, BACK]) for (const m of scan(leftBeat(s))) {
    if (m.qm < -8) assert.ok(m.lv > m.la - 6, 'a mitral leak needs a higher ventricle');
    if (m.qa < -8) assert.ok(m.ao > m.lv - 6, 'an aortic leak needs a higher aorta');
  }
});
test('mitral regurgitation: leaks before the aortic valve opens and after it shuts, with a tall late atrial wave', () => {
  const b = leftBeat({ mitralLeak: 0.35 }), n = leftBeat({}), before = b.at(b.ev.ao * 0.7), after = b.at(b.ev.ac + 0.02);
  assert.ok(before.qm < -10 && before.qa <= 1, 'leaks before ejection');
  assert.ok(after.qm < -10 && after.qa <= 1, 'still leaks after the aortic valve shuts');
  assert.ok(b.values.laPeak > n.values.laPeak * 1.5, 'v wave');
  const peak = scan(b).reduce((p, m) => m.la > p.la ? m : p); assert.ok(peak.t > b.ev.ac * 0.8 && peak.t < b.ev.mo + 0.03, 'the wave peaks around the end of systole');
  assert.ok(b.values.forward < n.values.forward && b.values.stroke > n.values.stroke && b.values.edv > n.values.edv && b.values.ef > n.values.ef);
});
test('mitral regurgitation: arteries that relax send more forward and less back; tight ones the reverse', () => {
  const a = V(LEAKY), lo = V({ ...LEAKY, arteries: 0.75 }), hi = V({ ...LEAKY, arteries: 1.4 });
  assert.ok(lo.forward > a.forward && lo.leakM < a.leakM && hi.forward < a.forward && hi.leakM > a.leakM);
});
test('mitral regurgitation: a stretched atrium takes the same leak at a lower pressure', () => assert.ok(V({ mitralLeak: 0.35 }).laPeak > V(LEAKY).laPeak * 1.2));
test('mitral stenosis: a gradient all through filling, a high atrium, an underfilled ventricle', () => {
  const b = leftBeat(NARROW), v = b.values, n = V({});
  assert.ok(v.gradient > 5 && n.gradient < 3 && v.laMean > n.laMean + 5 && v.edv < n.edv && v.forward < n.forward);
  assert.ok(b.at(b.T - 0.2).la > b.at(b.T - 0.2).lv + 3, 'still a gradient late in diastole');
});
test('mitral stenosis: the smaller the opening the steeper the gradient; a faster rate raises it and drops output', () => {
  const g = [2, 1.5, 1, 0.8].map(mitralArea => V({ mitralArea }).gradient);
  assert.ok(g.every((x, i) => !i || x > g[i - 1]), g.join());
  const a = V(NARROW), f = V({ ...NARROW, hr: 115 });
  assert.ok(f.gradient > a.gradient && f.laMean > a.laMean && f.output < a.output && f.fillTime < a.fillTime);
});
test('mitral stenosis: without the atrial squeeze the ventricle fills less and the atrium runs higher', () => {
  const a = V(NARROW), q = V({ ...NARROW, atrial: 0 });
  assert.ok(q.edv < a.edv && q.laMean > a.laMean);
});
test('aortic regurgitation: the leak starts at its strongest and fades; diastolic pressure falls, systolic rises', () => {
  const b = leftBeat(BACK), v = b.values, n = V({}), early = b.at(b.ev.ac + 0.12), late = b.at(b.T - 0.03);
  assert.ok(early.qa < late.qa && late.qa < -5, `${early.qa} then ${late.qa}`);
  assert.ok(v.dia < n.dia && v.sys > n.sys && v.pp > n.pp && v.edv > n.edv && v.stroke > n.stroke);
});
test('aortic regurgitation: sudden, it lifts filling pressure past the atrium before the next beat', () => {
  const a = leftBeat({ aorticLeak: 0.35 }), c = V({ aorticLeak: 0.35, lvRemodel: 0.8 });
  assert.ok(a.values.edp > c.edp * 1.8 && a.values.pp < c.pp && a.values.forward < V({}).forward);
  assert.ok(a.at(a.T - 0.02).lv > a.at(a.T - 0.02).la, 'the mitral valve is pushed shut early');
});
test('aortic regurgitation: relaxed arteries leak less; a slower rate leaks more each beat, about the same each minute', () => {
  const a = V(BACK), lo = V({ ...BACK, arteries: 0.75 }), slow = V({ ...BACK, hr: 50 });
  assert.ok(lo.leakA < a.leakA && lo.forward > a.forward && slow.leakA > a.leakA * 1.15);
  assert.ok(Math.abs(slow.leakA * 50 / (a.leakA * 72) - 1) < 0.15);
});
test('a sweep starts and ends on the two beats it joins, and moves without a jump', () => {
  const w = sweep({}, LEAKY); assert.equal(w(0), leftBeat(between({}, LEAKY, 0))); assert.equal(w(1), leftBeat(between({}, LEAKY, 1)));
  let last = null; for (let i = 0; i <= 200; i++) { const x = w(i / 200).values.leakM; if (last != null) assert.ok(Math.abs(x - last) < 3, `jump at ${i / 200}`); last = x; }
  assert.deepEqual(Object.keys(between({}, {}, 0.5)), Object.keys(SETTINGS));
});

/* ---------- What a stethoscope hears (lab/kit/valves.js, loudness and hears) ---------- */
// The timing and the shape are what the murmur steps teach, so they are tested against the drawn heart sounds.
const { loudness, HEARD, jetSeen } = await import(root + 'lab/kit/valves.js');
const heard = (b, kind, from, to, n = 1200) => Array.from({ length: n }, (_, i) => { const t = from + (to - from) * i / (n - 1); return { t, l: loudness(b, kind, t) }; });
const top = run => run.reduce((p, x) => x.l > p.l + 1e-9 ? x : p);
const FAST = { aorticLeak: 0.35, hr: 96, arteries: 1.3, grip: 0.6 };
test('aortic leak: the murmur starts at the second sound, is loudest there and only fades', () => {
  for (const s of [BACK, { aorticLeak: 0.25 }, FAST, { ...BACK, hr: 50 }]) {
    const b = leftBeat(s), run = heard(b, 'aorticLeak', b.ev.ac - 0.05, b.T), first = run.find(x => x.l > 0.02), peak = top(run);
    assert.ok(first.t >= b.ev.ac && first.t <= b.ev.ac + HEARD.s2, `starts ${Math.round((first.t - b.ev.ac) * 1000)} ms after S2 begins`);
    assert.ok(peak.t - b.ev.ac < 0.03 + HEARD.s2 && peak.l > 0.4, `loudest ${Math.round((peak.t - b.ev.ac) * 1000)} ms after S2 begins, at ${peak.l}`);
    const after = run.filter(x => x.t >= peak.t); assert.ok(after.every((x, i) => !i || x.l <= after[i - 1].l + 1e-6), 'never swells again');
    assert.ok(after.at(-1).l < peak.l * 0.75, `fades from ${peak.l} to ${after.at(-1).l}`);
  }
});
test('mitral leak: the murmur runs from the first sound to just past the second, and the drawn jet comes and goes with it', () => {
  for (const s of [LEAKY, { mitralLeak: 0.35 }, ...Object.values(MR)]) {
    const b = leftBeat(s), all = heard(b, 'mitralLeak', 0, b.T), run = all.filter(x => x.l > 0.02), ends = Math.round((run.at(-1).t - b.ev.ac) * 1000);
    assert.ok(run[0].t < 0.05, `starts at ${run[0].t}`);
    assert.ok(ends >= 0 && ends < HEARD.s2 * 2000 + 4, `ends ${ends} ms after S2 begins`);
    // the same moments, within a hundredth of a second: no silent jet, and no sound without one
    const seen = all.filter(x => jetSeen(b.set, b.at(x.t)) > 0.06);
    assert.ok(Math.abs(seen[0].t - run[0].t) < 0.01 && Math.abs(seen.at(-1).t - run.at(-1).t) < 0.01, `the jet is drawn from ${seen[0].t} to ${seen.at(-1).t}, the murmur from ${run[0].t} to ${run.at(-1).t}`);
  }
});
test('mitral leak: the v wave peaks as systole ends, before the valve opens', () => {
  // the wave before the squeeze is the atrium's own: look only from the first sound to the middle of filling
  const after = s => { const b = leftBeat(s), pk = scan(b).filter(m => m.t < b.T * 0.6).reduce((p, m) => m.la > p.la ? m : p); assert.ok(pk.t > b.ev.ac && pk.t <= b.ev.mo, 'between the two valves'); return pk.t - b.ev.ac; };
  for (const s of Object.values(MR)) after(s);
  assert.ok(after(MR.sudden) < 0.05, 'the step that draws the wave');
});
test('narrow mitral valve: the second sound, the snap, and only then the rumble, louder again with the atrial kick', () => {
  for (const s of [NARROW, { ...NARROW, mitralArea: 0.8 }]) {
    const b = leftBeat(s), snapEnds = b.ev.mo + HEARD.snapAt + HEARD.snap, run = heard(b, 'mitralFlow', b.ev.ac, b.T), first = run.find(x => x.l > 0.02);
    assert.ok(b.ev.mo + HEARD.snapAt > b.ev.ac + HEARD.s2, 'the snap is clear of the second sound');
    assert.ok(first.t >= snapEnds, `the rumble starts ${Math.round((first.t - snapEnds) * 1000)} ms after the snap ends`);
    const late = top(heard(b, 'mitralFlow', b.T - 0.16, b.T)), dip = heard(b, 'mitralFlow', b.T - 0.3, b.T - 0.16).reduce((p, x) => x.l < p.l ? x : p);
    assert.ok(late.l > dip.l * 1.05, 'swells before the next first sound');
    assert.equal(loudness(leftBeat({ ...NARROW, atrial: 0 }), 'mitralFlow', b.ev.ac + 0.02), 0);
  }
});
test('the ventricle relaxes in the time a heart takes: 60 to 100 ms from the second sound to filling', () => {
  for (const s of [{}, NARROW, BACK, LEAKY, { mitralLeak: 0.35 }, ...Object.values(MR), AR.leak]) { const b = leftBeat(s), ms = (b.ev.mo - b.ev.ac) * 1000; assert.ok(ms > 60 && ms < 100, `${ms} ms`); }
});

/* ---------- What the player calls the moment ---------- */
const { graph, phaseAt, START } = await import(root + 'lab/kit/valves.js');
test('the player says systole exactly while the blue line is under the systole bracket, in every heart of the three lessons', () => {
  const states = [{}, ...['mitral-regurgitation', 'mitral-stenosis', 'aortic-regurgitation'].flatMap(s => Object.values(settingsOf(s)))];
  for (const s of states) {
    const b = leftBeat(s), box = {};
    for (let i = 0; i < 1000; i++) {
      const phi = i / 1000 + START, g = graph(b, { now: phi }), x = +/data-now d="M([\d.]+)/.exec(g.svg)[1], said = phaseAt(b, phi, 'before');
      for (const [, name, a, z] of g.svg.matchAll(/data-phase="(\w+)" d="M([\d.]+) [\d.]+ v6 H([\d.]+)/g)) box[name] = [+a, +z];
      const under = Object.keys(box).find(k => x > box[k][0] + 0.1 && x < box[k][1] - 0.1);
      if (under) assert.equal(said, under, `${JSON.stringify(s)} at ${i / 10}%`); else assert.ok(said !== 'systole' || x < box.systole[0] + 0.2 || x > box.systole[1] - 0.2, `${said} outside its bracket at ${i / 10}%`);
    }
    assert.ok(box.systole[1] - box.systole[0] > 80 && box.diastole[1] > box.diastole[0], 'both are drawn');
  }
});

/* ---------- The mitral valve between two squeezes ---------- */
// It once swung shut in late diastole, with the ventricle relaxed and still filling, under the words "shut: nothing gets back".
const { mitralShut } = await import(root + 'lab/kit/valves.js');
test('while the ventricle rests the mitral leaflets float half open: only a ventricle that pushes back shuts them', () => {
  const pushed = [];
  for (const [name, s] of [['healthy', {}], ...['mitral-regurgitation', 'mitral-stenosis', 'aortic-regurgitation'].flatMap(x => Object.entries(settingsOf(x)).map(([k, v]) => [`${x} ${k}`, v]))]) {
    const b = leftBeat(s), rest = scan(b, 1000).filter(m => m.t > b.ev.mo + 0.03 && m.sq < 1e-6 && m.t < b.T - 0.012);
    const level = t => [0, 0.02, 0.04, 0.06, 0.08].every(d => { const m = b.at(t - d); return m.lv < m.la + 0.5; });   // and has been: a leaflet takes time to swing back
    for (const m of rest) { if (level(m.t)) assert.ok(m.om > 0.2, `${name} at ${(100 * m.t / b.T).toFixed(1)}%: ${m.om.toFixed(2)} open, with ${(m.lv - m.la).toFixed(2)} mmHg against it`); if (m.om < 0.1) pushed.push(name); }
  }
  assert.ok(!pushed.includes('healthy') && pushed.includes('aortic-regurgitation sudden'), `pushed shut early: ${[...new Set(pushed)].join(', ')}`);
});
test('the word on the mitral valve is "shut" from the moment it shuts to the moment it opens, and at no other', () => {
  const b = leftBeat({}), T = b.T;
  for (let i = 0; i < 1000; i++) { const phi = i / 1000 + START, t = ((phi % 1) + 1) % 1 * T; assert.equal(mitralShut(b, phi), t >= (b.ev.mc || 0) && t < b.ev.mo, `${i / 10}%`); if (mitralShut(b, phi)) assert.ok(b.at(t).om < 0.55, `called shut while ${b.at(t).om.toFixed(2)} open`); else assert.ok(b.at(t).om > 0.2 || t > T - 0.012, `called open while ${b.at(t).om.toFixed(2)} open, at ${i / 10}%`); }
});

/* ---------- What the lessons say of their own hearts ---------- */
const caption = (slug, kind) => lessonFile(slug, 'index.html').match(new RegExp(`data-kind="${kind}"[\\s\\S]*?<p class="caption">([\\s\\S]*?)</p>`))[1].replace(/<[^>]+>/g, '');
test('one leak, one set of numbers: the counting steps give the volumes the model gives everywhere else', () => {
  const m = V(MR.leak), a = V(AR.leak), r = Math.round;
  assert.match(caption('mitral-regurgitation', 'split'), new RegExp(`${r(m.stroke)} mL leave and ${r(m.leakM)} go back: about ${r(m.fracM)} percent\\. Only the other ${r(m.forward)},`));
  assert.match(caption('aortic-regurgitation', 'stroke'), new RegExp(`${r(a.stroke)} mL leave and ${r(a.leakA)} come back, so the ventricle pumps ${r(a.stroke)} to deliver ${r(a.forward)}\\.`));
  for (const x of [m.forward, m.leakM, a.forward, a.leakA]) assert.equal(r(x) % 10, 0, 'whole blocks of 10 mL');
  assert.equal(r(m.forward) + r(m.leakM), r(m.stroke)); assert.equal(r(a.forward) + r(a.leakA), r(a.stroke));
});
test('a sudden leak lifts the lungs past the pressure at which Lesson 44 floods them; a slow one keeps them dry', () => {
  const cited = id => JSON.parse(lessonFile('mitral-stenosis', 'clinical-values.json')).referenceValues.find(v => v.id === id).low, n = V({});
  for (const s of [MR.sudden, AR.sudden]) { const v = V(s); assert.ok(v.lung > cited('lung-sacs') + 1, `${v.lung} mmHg`); assert.ok(v.forward < n.forward * 0.95, 'less goes forward'); }
  for (const s of [MR.leak, MR.late, AR.leak]) assert.ok(V(s).lung < cited('lung-walls') / 2, 'a stretched heart');
  assert.equal(MR.sudden.mitralLeak, MR.late.mitralLeak, 'the same leak, years later');
  assert.ok(V(AR.sudden).pp < V(AR.leak).pp - 5, 'the pulse pressure widens less than in a slow leak');
});
test('secondary regurgitation: the ventricle is weak, and its ejection fraction says so', () => {
  const v = V(MR.secondary), low = JSON.parse(lessonFile('mitral-regurgitation', 'clinical-values.json')).referenceValues.reduce((m, r) => Math.min(m, r.low), 99);
  assert.ok(v.ef < V({}).ef - 10 && v.ef < low - 5 && v.edv > V({}).edv * 1.5, `${v.ef}%, ${v.edv} mL`);
});
test('Explore freely has a control for everything a starting point sets, and lands on it exactly', () => {
  for (const slug of ['mitral-regurgitation', 'mitral-stenosis', 'aortic-regurgitation']) {
    const html = lessonFile(slug, 'index.html'), inputs = Object.fromEntries([...html.matchAll(/<input[^>]*data-set="(\w+)"[^>]*>/g)].map(([tag, k]) => [k, Object.fromEntries(['min', 'max', 'step'].map(a => [a, +tag.match(new RegExp(` ${a}="([\\d.]+)"`))?.[1]]))]));
    const all = [...Object.entries(settingsOf(slug)), ...JSON.parse(lessonFile(slug, 'clinical-values.json')).states.filter(s => s.scenario && typeof s.scenario === 'object').map(s => [s.id, s.scenario])];
    for (const [name, s] of all) for (const [k, v] of Object.entries(s)) {
      const c = inputs[k]; assert.ok(c, `${slug}, ${name}: no control for ${k}`);
      if (!Number.isFinite(c.step)) continue;                 // a checkbox or a pair of choices
      const steps = (v - c.min) / c.step; assert.ok(v >= c.min && v <= c.max && Math.abs(steps - Math.round(steps)) < 1e-6, `${slug}, ${name}: ${k} cannot be set to ${v}`);
    }
  }
});
