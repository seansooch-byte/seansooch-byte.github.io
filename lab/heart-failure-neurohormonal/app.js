// Lesson 49: Heart failure, the neurohormonal spiral. The kit (/lab/kit/kit.js) runs the page; this file
// holds the pictures, drawn with the shared art library (/lab/kit/art/), and the Clinical values and
// Explore freely tabs.
//
// Expected behaviour (a single lesson has no test runner: lab-check and lab-walk are its tests):
//   - Every picture is 480 wide and at most 420 tall, set in the kit's text classes, with no two labels
//     overlapping at any moment.
//   - Colour means one thing: kit blue is a change (an arrow, the word that names it, the live marker);
//     red is a block or harm; the organs take their tissue colours from the art library.
//   - The four-meter dashboard (step 3, every "What changes it" step and both reference tabs) is drawn
//     from model.js: output, ejection fraction, heart rate and blood volume, each a marker that moves over
//     a dashed healthy tick. A change step morphs from its "before" frame (t = 0) to its changed frame
//     (t = 1); the dashed tick is always the healthy value.
//   - No reference number lives in this file. The model's anchors come from clinical-values.json
//     (modelBaseline); if it cannot load, the pictures run on the unitless drive and shares only.
import { lesson } from '/lab/kit/kit.js';
import { nameSources } from '/lab/kit/sources.js';
import { svg, text, f, clamp, lerp, ease, span, readout, esc, line, circle } from '/lab/kit/draw.js';
import { P, mix, artGhost, arrowFixed, leader } from '/lab/kit/art/core.js';
import { heartSection, heartExterior } from '/lab/kit/art/heart.js';
import { kidneySection } from '/lab/kit/art/kidney.js';
import { brain } from '/lab/kit/art/body.js';
import { lungsFrontal } from '/lab/kit/art/lung.js';
import { ion, water } from '/lab/kit/art/molecules.js';
import { solve, anchorsFrom, SCENARIOS } from './model.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const BLUE = P.ui.blue, INK = P.ui.ink, RED = P.ui.red, MUTED = P.ui.muted;
const at = (g, x, y, extra = '') => `<g transform="translate(${f(x)} ${f(y)})"${extra}>${g}</g>`;
const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;
const DROP = water({ s: 1.2 }).svg;
const NA = ion('na', { s: 0.9 }).svg;

/* ---------- The model ---------- */
let anchors = null, cv = null;
const DRUG_OF = { acearb: 'acearb', arni: 'arni', beta: 'beta', mra: 'mra', sglt2: 'sglt2' };
// Explore/clinical params for a scenario at strength s (0..1): healthy ignores s; hfref uses it as severity;
// a drug scenario keeps a full-strength failing heart and scales the drug.
function paramsFor(sc, s) {
  if (sc === 'healthy') return { disease: 'healthy' };
  if (sc === 'hfref') return { disease: 'hfref', sev: s };
  return { disease: 'hfref', sev: 1, [DRUG_OF[sc]]: 1, strength: s };
}
const frameOf = m => ({ co: m.co, lvef: m.lvef, hr: m.hr, volume: m.volume, na: m.na, k: m.k });
const healthyFrame = () => frameOf(solve(anchors, { disease: 'healthy' }));

/* ---------- The four-meter dashboard ---------- */
const MX0 = 172, MX1 = 452;
const ROWS = [98, 172, 246, 320];
const METRICS = [
  { key: 'co', name: 'output', dom: [0, 8], dec: 2, suf: 'L/min', up: 'higher', down: 'lower', eps: 0.05 },
  { key: 'lvef', name: 'ejection', dom: [0, 70], dec: 0, suf: '%', up: 'recovers', down: 'falls', eps: 0.5 },
  { key: 'hr', name: 'rate', dom: [50, 130], dec: 0, suf: 'bpm', up: 'climbs', down: 'slows', eps: 1 },
  { key: 'volume', name: 'volume', dom: [4, 8], dec: 2, suf: 'L', up: 'rises', down: 'falls', eps: 0.05 },
];
const mx = (dom, v) => f(MX0 + clamp((v - dom[0]) / (dom[1] - dom[0]), 0, 1) * (MX1 - MX0));
const diamond = (x, y, col) => `<path d="M${f(x)} ${f(y - 5)} L${f(x + 5)} ${f(y)} L${f(x)} ${f(y + 5)} L${f(x - 5)} ${f(y)} Z" fill="${P.ui.panel}" stroke="${col}" stroke-width="2"/>`;
// Every change step morphs the blue marker from the healthy (normal) value at t = 0 to the state's value
// at t = 1, over a dashed healthy tick. opts.ref (an untreated-failure frame) adds a muted diamond for the
// untreated comparison on treatment steps; the named-change arrow is then drawn from untreated to treated
// (the treatment effect), otherwise from healthy (the disease change).
function metersBody(from, to, healthy, t, opts = {}) {
  const tc = clamp(t, 0, 1), ref = opts.ref || null;
  let b = artGhost('M14 42 H42') + text(48, 46, ref ? 'dashed = healthy' : 'dashed tick: healthy (normal)', 'xs muted', 'start');
  if (ref) b += diamond(240, 42, MUTED) + text(250, 46, '= untreated failure', 'xs muted', 'start');
  for (let i = 0; i < METRICS.length; i++) {
    const M = METRICS[i], y = ROWS[i];
    // A treatment step animates in two phases: healthy to untreated (failure develops), then untreated to
    // treated (the drug acts), so the second, treatment phase moves the same way its arrow and caption say.
    const cur = ref
      ? (tc < 0.45 ? lerp(from[M.key], ref[M.key], ease.inOut(span(tc, 0, 0.45))) : lerp(ref[M.key], to[M.key], ease.inOut(span(tc, 0.45, 1))))
      : lerp(from[M.key], to[M.key], ease.inOut(tc));
    b += line(MX0, y, MX1, y, mix(INK, P.ui.panel, 0.25), 1.5);
    b += artGhost(`M${mx(M.dom, healthy[M.key])} ${y - 12} V${y + 12}`);
    if (ref) b += diamond(mx(M.dom, ref[M.key]), y, MUTED);
    const base = ref || from;
    if (Math.abs(to[M.key] - base[M.key]) > M.eps) {
      const xa = mx(M.dom, base[M.key]), xb = mx(M.dom, to[M.key]), xm = (+xa + +xb) / 2;
      const arrowOp = ref ? span(t, 0.5, 0.95) : span(t, 0.3, 0.92);   // the treatment arrow appears in phase two
      b += `<g ${fade(arrowOp)}>${arrowFixed([xa, y - 16], [xb, y - 16], { col: BLUE, w: 3, head: { l: 9, w: 6 } })}`;
      b += text(xm, y - 22, to[M.key] > base[M.key] ? M.up : M.down, 'xs b blue') + '</g>';
    }
    b += circle(mx(M.dom, cur), y, 5.5, BLUE, P.ui.panel, 1.6);
    b += text(14, y - 3, M.name, 'sm b', 'start');
    b += text(14, y + 16, `${cur.toFixed(M.dec)} ${M.suf}`, 'xs muted', 'start');
  }
  return b;
}
const METER_H = 360;
const mDir = (a, b, eps) => b > a + eps ? 'up' : b < a - eps ? 'down' : 'same';
function meterRows(from, to) {
  return METRICS.map(M => {
    const d = mDir(from[M.key], to[M.key], M.eps);
    return [M.name.replace(/^\w/, c => c.toUpperCase()), d, d === 'up' ? M.up : d === 'down' ? M.down : 'no change'];
  });
}

/* ---------- The six "What changes it" steps and the dashboard intro ---------- */
// Each change step's end state (to) and, for a treatment, the untreated-failure reference (ref). Every step
// morphs the blue marker from the healthy (normal) value at t = 0 to `to` at t = 1, over the dashed healthy
// tick; a treatment step also marks untreated failure with a diamond and names the change from it.
const CHANGE = {
  meters: { to: 'hfref', ref: null, head: 'Compared with normal' },
  activation: { to: 'hfref', ref: null, head: 'Compared with normal' },
  acearb: { to: 'acearb', ref: 'hfref', head: 'Compared with untreated failure' },
  arni: { to: 'arni', ref: 'hfref', head: 'Compared with untreated failure' },
  beta: { to: 'beta', ref: 'hfref', head: 'Compared with untreated failure' },
  mra: { to: 'mra', ref: 'hfref', head: 'Compared with untreated failure' },
  sglt2: { to: 'sglt2', ref: 'hfref', head: 'Compared with untreated failure' },
};
function meterScene(kind, { animate = true } = {}) {
  const c = CHANGE[kind];
  const label = {
    meters: 'A dashboard of four readings: output, ejection fraction, heart rate and blood volume, each a blue marker on a track over a dashed healthy tick. The markers slide from a healthy heart to an untreated failing one: output and ejection fall, rate and volume rise.',
    activation: 'The four readings move from a healthy heart to an untreated failing one: output and ejection fraction fall below their dashed healthy ticks, while heart rate and blood volume rise above theirs.',
    acearb: 'Each reading first slides from its dashed healthy tick to the untreated-failure diamond, then moves to a failing heart on an ACE inhibitor or ARB. A blue arrow from the diamond shows that second, treatment step: output lifts and blood volume falls back toward normal, ejection fraction rises and the rate eases.',
    arni: 'Each reading first slides from its dashed healthy tick to the untreated-failure diamond, then moves to a failing heart on an ARNI. A blue arrow from the diamond shows output lifting a little more than with an ACE inhibitor or ARB and blood volume falling toward normal.',
    beta: 'Each reading first slides from its dashed healthy tick to the untreated-failure diamond, then moves to a failing heart on a beta-blocker. A blue arrow from the diamond shows the heart rate dropping sharply and the ejection fraction climbing, while output and volume barely move.',
    mra: 'Each reading first slides from its dashed healthy tick to the untreated-failure diamond, then moves to a failing heart on a mineralocorticoid receptor antagonist. A blue arrow from the diamond shows blood volume falling back toward normal, while output, ejection fraction and rate barely move.',
    sglt2: 'Each reading first slides from its dashed healthy tick to the untreated-failure diamond, then moves to a failing heart on an SGLT2 inhibitor. A blue arrow from the diamond shows blood volume falling back toward normal, while output, ejection fraction and rate barely move.',
  }[kind];
  const render = t => {
    if (!anchors) return svg(label, text(240, 180, 'Model values unavailable', 'sm muted'), { h: METER_H });
    const healthy = healthyFrame();
    const to = frameOf(solve(anchors, paramsFor(c.to, 1)));
    const ref = c.ref ? frameOf(solve(anchors, paramsFor(c.ref, 1))) : null;
    return { svg: svg(label, metersBody(healthy, to, healthy, t, { ref }), { h: METER_H }), readout: readout(meterRows(ref || healthy, to), c.head) };
  };
  const stages = c.ref ? [[0, 'failure develops'], [0.45, 'the drug acts']] : undefined;
  return animate ? { duration: 3800, stages, render } : () => render(1).svg;
}

/* ---------- Step 1: the heart as a pump ---------- */
function pumpStill() {
  const h = heartSection({ x: 118, y: 60, s: 0.98, volume: { lv: 1.08, rv: 1 }, valves: { mitral: 1, aortic: 0.2 } });
  let b = h.svg;
  b += text(452, 150, 'left ventricle', 'sm b', 'end') + leader([372, 158], h.at.lv);
  b += arrowFixed([h.at.aorta[0], h.at.aorta[1] - 2], [h.at.aorta[0], 24], { col: INK, w: 3.5, head: { l: 10, w: 7 } });
  b += text(h.at.aorta[0] + 12, 22, 'cardiac output', 'xs b', 'start');
  return svg('A cut-away heart. The left ventricle, the thick-walled lower-left chamber, is labelled; an ink arrow leaves the aorta at the top, marked cardiac output, the blood pumped out to the body each minute.', b, { h: 352 });
}

/* ---------- Step 2: a weak ventricle ---------- */
function weakScene() {
  return {
    duration: 3200,
    stages: [[0, 'the ventricle fills'], [0.4, 'a weak squeeze']],
    render(t) {
      const e = ease.inOut(span(t, 0.1, 0.9));
      // diastole (full) to a poor systole: the cavity barely shrinks
      const lv = lerp(1.22, 0.98, e), sq = e;
      const h = heartSection({ x: 118, y: 60, s: 0.98, volume: { lv, rv: 1 }, squeeze: sq, valves: { mitral: lerp(1, 0, e), aortic: lerp(0, 1, e) } });
      let b = h.svg;
      // the small dashed outline a healthy ventricle would squeeze down to at end systole (lv area 0.4)
      b += `<g transform="translate(118 60) scale(0.98)">${artGhost(h.outline({ volume: { lv: 0.4 } }))}</g>`;
      b += text(240, 30, 'a weak ventricle empties poorly', 'sm b');
      b += `<g ${fade(span(t, 0.55, 0.9))}>${text(240, 392, 'much blood stays: low ejection fraction', 'sm b blue')}</g>`;
      b += text(452, 150, 'still full', 'sm b blue', 'end') + leader([372, 158], h.at.lv);
      return svg('A cut-away heart beating. The left ventricle fills, then gives a weak squeeze that leaves much of its blood behind: a small dashed outline shows how far down a healthy ventricle would have squeezed, well inside the blood still filling this one. So little is ejected: a low ejection fraction.', b, { h: 410 });
    },
  };
}

/* ---------- Step 3 and the change steps share the dashboard ---------- */

/* ---------- Step 4: the body reads the shortfall ---------- */
function senseStill() {
  const hx = heartExterior({ x: 48, y: 232, s: 0.62, beat: 0.2 });
  const br = brain({ x: 300, y: 36, s: 0.92 });
  let b = br.svg + hx.svg;
  // low output arrow leaving the heart
  b += arrowFixed([120, 250], [120, 300], { col: RED, w: 3.5, head: { l: 9, w: 6 } });
  b += text(120, 322, 'low output', 'xs b red');
  // an artery with a baroreceptor sensor, reporting up to the brain
  b += `<path d="M150 150 C210 150 250 150 300 120" fill="none" stroke="${P.artery.base}" stroke-width="9" stroke-linecap="round"/>`;
  b += `<path d="M150 150 C210 150 250 150 300 120" fill="none" stroke="${P.oxy.base}" stroke-width="4.5" stroke-linecap="round"/>`;
  b += circle(222, 150, 7, P.ui.blueWash, BLUE, 2);
  b += text(222, 134, 'baroreceptors', 'xs b', 'middle');
  b += arrowFixed([250, 130], [292, 92], { col: INK, w: 2.6, head: { l: 8, w: 5 } });
  b += text(240, 206, 'the brain reads too little flow', 'sm b');
  b += text(96, 352, 'heart', 'xs muted');
  return svg('A small heart at the lower left sends a red low-output arrow downward. An artery runs up to the brain at the top right; a blue dot on it marks the baroreceptors, pressure sensors, which report the sagging pressure up to the brain.', b, { h: 372 });
}

/* ---------- Step 5: sympathetic drive ---------- */
function sympatheticStill() {
  const hx = heartExterior({ x: 150, y: 58, s: 0.92, beat: 0.6, saGlow: 0.9, activation: { atria: 0.7, ventricles: 0.5 } });
  let b = hx.svg;
  b += text(240, 30, 'sympathetic drive: faster and harder', 'sm b');
  b += text(150, 96, 'pacemaker', 'xs b blue', 'end') + leader([156, 98], hx.at.sa);
  // a tightening artery at each side
  for (const x of [60, 420]) {
    b += `<path d="M${x} 150 V 300" fill="none" stroke="${P.artery.base}" stroke-width="14" stroke-linecap="round"/>`;
    b += `<path d="M${x} 150 V 300" fill="none" stroke="${P.oxy.base}" stroke-width="4.5" stroke-linecap="round"/>`;
  }
  b += text(240, 334, 'arteries tighten: afterload up', 'sm b blue');
  return svg('A heart seen from the front, its pacemaker and walls washed blue as sympathetic drive speeds and strengthens it. A narrowed artery runs down each side; a label notes that the arteries tighten, raising the afterload the ventricle pumps against.', b, { h: 360 });
}

/* ---------- Step 6: the renin axis ---------- */
function reninStill() {
  const kid = kidneySection({ x: 40, y: 96, s: 0.82, side: 'left', adrenal: true });
  let b = kid.svg;
  b += text(240, 30, 'the renin axis holds salt and water', 'sm b');
  b += text(96, 356, 'the kidneys', 'xs b', 'middle');
  // the chain, as three labelled beads left to right
  const chain = [[168, 110, 'renin', P.ui.purple], [268, 110, 'angiotensin II', mix(P.oxy.base, INK, 0.2)], [372, 110, 'aldosterone', P.ui.green]];
  let px = 150, py = 150;
  chain.forEach(([x, y, w, col], i) => {
    if (i) b += arrowFixed([chain[i - 1][0] + 20, y], [x - 20, y], { col: INK, w: 2.6, head: { l: 8, w: 5 } });
    b += circle(x, y, 13, mix(col, P.ui.panel, 0.55), col, 2.2);
    b += text(x, y + 34, w, 'xs b', 'middle');
  });
  b += arrowFixed([168, 128], [120, 150], { col: INK, w: 2.4, head: { l: 7, w: 5 } });
  b += text(168, 92, 'kidney releases it', 'xs muted');
  // salt and water held, flowing back to the vessels
  b += at(NA, 356, 196) + at(DROP, 384, 196) + text(372, 220, 'salt and water held', 'xs b blue');
  b += text(372, 240, 'blood volume up', 'xs b blue');
  return svg('A cut kidney at the left. A labelled chain runs across the top: renin, then angiotensin II, then aldosterone. Below, a sodium particle and a water drop are marked held, with the note that blood volume rises.', b, { h: 372 });
}

/* ---------- Step 7: antidiuretic hormone ---------- */
function adhStill() {
  const br = brain({ x: 150, y: 40, s: 1.0 });
  let b = br.svg;
  b += text(330, 60, 'pituitary gland', 'sm b', 'start') + leader([326, 64], br.at.pituitary);
  b += text(240, 30, 'antidiuretic hormone holds free water', 'sm b');
  // drops of free water falling toward a tubule, no salt among them
  const drops = [[150, 200], [182, 230], [210, 205], [240, 240], [270, 210], [300, 236], [330, 208]];
  b += `<g data-part="free-water">${drops.map(([x, y]) => at(DROP, x, y)).join('')}</g>`;
  b += arrowFixed([150, 150], [150, 190], { col: BLUE, w: 3, head: { l: 8, w: 6 } });
  b += text(240, 286, 'free water held: no salt with it', 'sm b blue');
  b += at(NA, 96, 320) + text(112, 326, 'sodium stays the same amount', 'xs b amber', 'start');
  b += text(240, 356, 'so the blood is diluted: sodium drifts down', 'sm b blue');
  return svg('The brain and the pituitary gland hanging below it at the top. Blue water drops, free water with no sodium among them, fall toward the kidney. A note reads that the held water dilutes the blood, so the sodium concentration drifts down.', b, { h: 372 });
}

/* ---------- Step 8: the spiral ---------- */
const SPIRAL_NODES = [
  { x: 240, y: 76, w: 'low output', part: null, col: RED },
  { x: 406, y: 196, w: 'drive turns on', part: null, col: BLUE },
  { x: 322, y: 338, w: 'load rises', part: 'preload', col: BLUE },
  { x: 158, y: 338, w: 'pump burdened', part: null, col: RED },
  { x: 74, y: 196, w: 'output still low', part: null, col: RED },
];
function spiralStill() {
  let b = text(240, 212, 'a loop that feeds itself', 'xs muted');
  // arrows around the ring
  for (let i = 0; i < SPIRAL_NODES.length; i++) {
    const a = SPIRAL_NODES[i], z = SPIRAL_NODES[(i + 1) % SPIRAL_NODES.length];
    const ang = Math.atan2(z.y - a.y, z.x - a.x);
    const ax = a.x + Math.cos(ang) * 46, ay = a.y + Math.sin(ang) * 46;
    const zx = z.x - Math.cos(ang) * 46, zy = z.y - Math.sin(ang) * 46;
    b += arrowFixed([ax, ay], [zx, zy], { col: mix(BLUE, INK, 0.2), w: 2.6, head: { l: 9, w: 6 } });
  }
  for (const n of SPIRAL_NODES) {
    const g = `${circle(n.x, n.y, 40, mix(n.col, P.ui.panel, 0.82), n.col, 2.2)}${text(n.x, n.y + 5, n.w, 'xs b', 'middle')}`;
    b += n.part ? `<g data-part="${n.part}">${g}</g>` : g;
  }
  return svg('Five labelled circles in a ring, joined by arrows that run one way around it: low output, the drive turns on, the load rises (afterload, preload and rate), the pump is burdened more, output is still low, so the drive stays on, a loop that feeds itself.', b, { h: 404 });
}

/* ---------- Step 9: congestion ---------- */
function congestionStill() {
  const lungs = lungsFrontal({ x: 240, y: 40, s: 0.86 });
  let b = lungs.svg;
  b += text(240, 28, 'held fluid backs up: congestion', 'sm b');
  // fluid pooling low in the lungs
  const pool = [[196, 250], [222, 262], [250, 254], [278, 266], [206, 276], [262, 282]];
  b += `<g data-part="fluid">${pool.map(([x, y]) => at(DROP, x, y)).join('')}</g>`;
  b += text(240, 320, 'fluid in the lungs: breathlessness', 'sm b blue');
  b += text(240, 352, 'and swelling in the tissues', 'sm b blue');
  b += text(240, 388, 'a loop diuretic drains it, but the spiral runs on', 'xs b');
  return svg('The two lungs seen from the front. Blue water drops pool low in them, marking the fluid that backs up behind a failing heart: congestion, the breathlessness and swelling of heart failure. A note says a loop diuretic drains it but does not stop the spiral.', b, { h: 410 });
}

/* ---------- Scenes, one per step kind ---------- */
const scenes = {
  pump: pumpStill,
  weak: weakScene(),
  meters: meterScene('meters'),
  sense: senseStill,
  sympathetic: sympatheticStill,
  renin: reninStill,
  adh: adhStill,
  spiral: spiralStill,
  congestion: congestionStill,
  activation: meterScene('activation'),
  acearb: meterScene('acearb'),
  arni: meterScene('arni'),
  beta: meterScene('beta'),
  mra: meterScene('mra'),
  sglt2: meterScene('sglt2'),
};

/* ---------- Explore freely ---------- */
const ui = () => ({ scenario: $('#scenario'), strength: $('#strength') });
const exploreParams = () => { const u = ui(); return paramsFor(u.scenario.value, +u.strength.value / 100); };
const model = () => solve(anchors, exploreParams());
const scenarioName = () => $('#scenario').selectedOptions[0]?.textContent || '';
function renderExplore() {
  if (!anchors) return;
  const u = ui(), m = model(), to = frameOf(m), healthy = healthyFrame();
  const label = `The four readings for ${scenarioName().toLowerCase()}, drawn over the dashed healthy ticks. Output ${to.co.toFixed(2)} litres a minute, ejection fraction ${to.lvef.toFixed(0)} percent, heart rate ${to.hr.toFixed(0)}, blood volume ${to.volume.toFixed(2)} litres.`;
  $('#explore-visual').innerHTML = svg(label, metersBody(healthy, to, healthy, 1), { h: METER_H }) + readout(meterRows(healthy, to), 'Compared with normal');
  const drug = !['healthy', 'hfref'].includes(u.scenario.value);
  $('#strength-out').textContent = u.scenario.value === 'healthy' ? 'not applicable' : drug ? `${u.strength.value}% of full effect` : `${u.strength.value}% severity`;
  // the failure drive relative to the untreated full spiral (100%), so healthy is 0% and the untreated
  // failing heart is 100%; drive is a model index, not a measured quantity
  const driveRef = solve(anchors, { disease: 'hfref' }).drive;
  const drivePct = driveRef > 0 ? m.drive / driveRef * 100 : 0;
  const parts = [
    `output ${to.co.toFixed(2)} L/min`, `ejection fraction ${to.lvef.toFixed(0)}%`, `heart rate ${to.hr.toFixed(0)} bpm`,
    `blood volume ${to.volume.toFixed(2)} L`, `sodium ${to.na.toFixed(0)} mM`, `potassium ${to.k.toFixed(1)} mM`,
    `failure drive ${drivePct.toFixed(0)}% of the untreated spiral`,
  ];
  $('#model-results').innerHTML = `<b>${esc(scenarioName())}.</b> ` + esc(parts.join(' · ')) + '.';
}
function presetStrength() {
  const u = ui();
  u.strength.disabled = u.scenario.value === 'healthy';
}
function wireExplore() {
  const u = ui();
  u.scenario.addEventListener('change', () => { presetStrength(); syncClinicalSelect(); update(); });
  u.strength.addEventListener('input', () => { syncClinicalSelect(); update(); });
  $('#reset').addEventListener('click', () => { u.scenario.value = 'healthy'; u.strength.value = 100; presetStrength(); syncClinicalSelect(); update(); });
}

/* ---------- Clinical values ---------- */
const DIRECTION = { up: '↑ Expected to rise', down: '↓ Expected to fall', none: '↔ Expected to stay the same', variable: '↕ Can go either way' };
const fmtV = (v, x) => x.toFixed(v.decimals ?? 0);
const rangeText = v => `${v.display} ${v.unit}`;
function scaleFor(v) {
  if (Array.isArray(v.scale)) return v.scale;
  const lo = v.low ?? v.typical, hi = v.high ?? v.typical, sp = hi - lo || Math.abs(hi) * 0.4;
  const pad = v.low != null && v.high != null ? sp * 1.1 : sp * 0.6;
  return [lo - pad, hi + pad];
}
const posOf = v => { const [lo, hi] = scaleFor(v); return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
function statusFor(v, x) {
  const shown = +fmtV(v, x);
  if (v.low != null && v.high != null) return shown < v.low ? 'below the typical range' : shown > v.high ? 'above the typical range' : 'inside the typical range';
  const rel = (x - v.typical) / v.typical;
  return Math.abs(rel) < 0.02 ? 'close to the typical value' : rel > 0 ? 'above the typical value' : 'below the typical value';
}
// Which cited state the Explore controls are sitting on (so its arrows may be shown); null means a custom
// model with no cited arrows.
function citedStateId() {
  if (!cv) return null;
  const u = ui(), sc = u.scenario.value, s = +u.strength.value;
  const st = cv.states.find(x => x.scenario === sc);
  if (!st) return null;
  if (sc === 'healthy') return st.id;      // the strength control does not apply to a healthy heart
  return s >= 95 ? st.id : null;           // a cited state is the full-strength case; partials are custom
}
function syncClinicalSelect() {
  const sel = $('#clinical-state');
  if (!sel || !cv) return;
  const id = citedStateId();
  sel.value = id && cv.states.some(s => s.id === id) ? id : 'custom';
  $('#clinical-strength').value = ui().strength.value;
  $('#clinical-strength').disabled = ui().scenario.value === 'healthy';
}
// The clinical selector sets the Explore controls to a state's canonical settings (couples the other way).
function applyState(id) {
  const u = ui(), st = cv && cv.states.find(s => s.id === id);
  if (!st) return;
  u.scenario.value = st.scenario;
  u.strength.value = 100;
  presetStrength();
  update();
}
function buildClinical() {
  $('#disclaimer').textContent = cv.disclaimer;
  const sel = $('#clinical-state');
  sel.innerHTML = cv.states.map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('') + '<option value="custom">Custom model (set in Explore freely)</option>';
  sel.addEventListener('change', e => { if (e.target.value !== 'custom') applyState(e.target.value); });
  $('#clinical-strength').addEventListener('input', e => { ui().strength.value = e.target.value; update(); });
  $('#clinical-reset').addEventListener('click', () => applyState('healthy'));
  for (const v of cv.values) {
    const pos = posOf(v), range = v.low != null && v.high != null;
    const row = document.createElement('div');
    row.className = 'value-row'; row.dataset.cv = v.id;
    const left = document.createElement('div');
    left.innerHTML = '<h3></h3><div class="reading"></div><div class="status"></div><div class="direction"></div>';
    left.querySelector('h3').textContent = v.label;
    const rightEl = document.createElement('div');
    const band = range ? `<rect class="band" x="${pos(v.low)}" y="12" width="${f(pos(v.high) - pos(v.low))}" height="22"/><path class="limit" d="M${pos(v.low)} 6 V40 M${pos(v.high)} 6 V40"/>` : `<path class="typical" d="M${pos(v.typical)} 8 V38"/>`;
    rightEl.innerHTML = `<svg class="gauge" viewBox="0 0 400 46" role="img"><path class="track" d="M20 23 H380"/>${band}<line class="marker" x1="20" x2="20" y1="4" y2="42"/></svg><div class="key"></div>`;
    rightEl.querySelector('svg').setAttribute('aria-label', `${v.label}: ${range ? 'the cited range as a shaded band' : 'the cited typical value as a tick'}, and a blue marker for the teaching model`);
    const [lo, hi] = scaleFor(v);
    rightEl.querySelector('.key').textContent = `${range ? `Cited range ${rangeText(v)} (shaded)` : `Cited typical value ${rangeText(v)} (tick)`} · bar runs ${fmtV(v, lo)} to ${fmtV(v, hi)} · blue line: model`;
    const cite = document.createElement('div');
    cite.className = 'citation';
    cite.textContent = `"${v.excerpt}" ${v.where} [${v.source}]${v.note ? ' · ' + v.note : ''}`;
    row.append(left, rightEl, cite);
    $('#value-rows').append(row);
  }
  for (const [id, citation] of Object.entries(cv.sources)) {
    const li = document.createElement('li');
    li.textContent = `[${id}] ${citation}`;
    $('#sources').append(li);
  }
  $$('#clinical select, #clinical button').forEach(el => { el.disabled = false; });
}
function renderClinical() {
  if (!cv || !anchors) return;
  const m = model(), to = frameOf(m), healthy = healthyFrame(), u = ui();
  $('#clinical-visual').innerHTML = svg(`The teaching model now: output ${to.co.toFixed(2)} litres a minute, ejection fraction ${to.lvef.toFixed(0)} percent, heart rate ${to.hr.toFixed(0)}, blood volume ${to.volume.toFixed(2)} litres, over the dashed healthy ticks.`, metersBody(healthy, to, healthy, 1), { h: METER_H });
  const stId = citedStateId();
  const st = cv.states.find(s => s.id === stId);
  $('#clinical-strength').value = u.strength.value;
  $('#clinical-strength-label').textContent = u.scenario.value === 'healthy' ? 'healthy' : `${u.strength.value}%`;
  $('#state-summary').textContent = st ? st.summary : `${scenarioName()} (a custom model set in Explore freely); the markers show its live values, and no cited arrows are shown.`;
  $('#state-evidence').innerHTML = st
    ? (st.evidence || []).map(q => `<p>"${esc(q.excerpt)}" <span>${esc(q.where)} [${esc(q.source)}]</span></p>`).join('')
      + (st.contextNote ? `<p>${esc(st.contextNote)}</p>` : '')
      + (st.unstatedNote ? `<p>${esc(st.unstatedNote)}</p>` : '')
      + `<p>Cited for this state: ${esc(st.where)} [${esc(st.source)}].</p>`
    : '<p>No cited state matches these settings, so no directions are shown. Pick a state above, or set a full-strength state in Explore freely.</p>';
  for (const v of cv.values) {
    const row = document.querySelector(`[data-cv="${v.id}"]`);
    if (!row) continue;
    const x = m.values[v.modelKey];
    row.querySelector('.reading').textContent = `${fmtV(v, x)} ${v.unit}`;
    row.querySelector('.status').textContent = `Model: ${statusFor(v, x)}`;
    const mk = row.querySelector('.marker'), px = posOf(v)(x);
    mk.setAttribute('x1', px); mk.setAttribute('x2', px);
    const dir = row.querySelector('.direction'), d = st?.shifts?.[v.id];
    dir.textContent = !st ? 'Custom model: no cited direction' : d ? `${DIRECTION[d]} (${st.label.toLowerCase()})` : 'No direction stated by the cited sources';
    dir.classList.toggle('quiet', !d);
  }
}
// Keep the Clinical selector and its strength slider in step with the live model after every change,
// whoever made it (Explore controls, the Clinical selector, Reset, or a strength slider).
function update() { renderExplore(); renderClinical(); syncClinicalSelect(); }

/* ---------- Start ---------- */
async function load() {
  $$('#clinical select, #clinical input, #clinical button').forEach(el => { el.disabled = true; });
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    for (const id of ['co', 'lvef', 'hr', 'volume', 'na', 'k']) if (typeof data.modelBaseline?.[id] !== 'number' || !data.values?.some(v => v.id === id)) throw new Error(`no ${id}`);
    cv = data;
    anchors = anchorsFrom(cv);
    buildClinical();
    // the kit names every "[id]" on the reference tabs after its source and links it to the list (sources.js)
    nameSources($('#clinical'), $('#explore'));
  } catch (err) {
    cv = null;
    anchors = null;
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = `The reference file did not load (${err.message}). Reload the page to try again; the lesson pictures need the model's anchors from it.`;
  }
  presetStrength();
  wireExplore();
  syncClinicalSelect();
  update();
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
