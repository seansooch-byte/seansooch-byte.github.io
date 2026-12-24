// Lesson 45: Aortic regurgitation. The kit (/lab/kit/kit.js) runs the page; /lab/kit/valves.js holds the heart, the
// tracings and the two tabs this lesson shares with Lessons 43 and 44; this file holds the lesson's own pictures.
//
// Expected behaviour (lab-check and lab-walk are its tests; the beat's are tools/lab-leftbeat-test.mjs):
//   - Every picture is one moment, or one whole beat, of the shared left-heart model: the jet back through the aortic
//     valve, the pressures, the filling and the murmur are all read off the same numbers.
//   - The jet and its murmur are there only in diastole, strongest just after the valve should have shut, and they fade
//     as the aorta's pressure falls toward the ventricle's.
//   - Each change starts from the heart before it (dashed), names what moved in blue, and lists the directions below.
//   - The leaking hearts' settings come from clinical-values.json. No reference value lives in this file.
import { lesson } from '/lab/kit/kit.js';
import { valveTabs, heart, closeUp, graph, sound, phaseBracket, volumes, blocks, tag, plate, blueArrow, aorticFace, still, beating, changing, scen, sweep, leftBeat, way, mL, fade, text, f, clamp, leader, artGhost, P } from '/lab/kit/valves.js';
import { heartExterior } from '/lab/kit/art/heart.js';

const beatOf = x => leftBeat(scen(x));
const r0 = x => Math.round(x);
const LEAKING = 0.58;                                   // the moment most pictures stop at: early in diastole
const ALL = { max: 160, ticks: [0, 80, 160] };
const rowsFor = (b, g, more = []) => [
  ['Leaks back each beat', way(b.values.leakA, g.values.leakA, 0.02), mL(b.values.leakA, g.values.leakA)], ['Goes forward each beat', way(b.values.forward, g.values.forward, 0.02), mL(b.values.forward, g.values.forward)], ...more];
const PULSE = (b, g) => ['Pulse pressure', way(b.values.pp, g.values.pp), `near ${r0(b.values.pp)} mmHg in this model`];

/* ---------- The working valve ---------- */
function exitBeat(phi, t) {
  const h = heart(leftBeat({}), 0.2, { x: 14, y: 10, s: 1.5, key: 'exit', drift: t * 3 }), X = 330;
  let s = h.svg + tag(['aorta,', 'to the body'], X, 54, h.pic([140, 50]), { part: 'aorta' }) + tag(['mitral valve,', 'shut'], X, 178, h.at['mitral-posterior'], { part: 'mitral' }) + tag('left ventricle', X, 318, h.blood(), { part: 'ventricle' });
  s += `<g data-part="aortic">${text(12, 356, 'aortic valve,', 'sm b', 'start')}${text(12, 379, 'open', 'sm b', 'start')}${leader([46, 338], h.at.aortic, { elbow: false })}</g>`;
  return { s: s + text(330, 382, 'systole: the ventricle squeezing', 'xs muted'), h: 396 };
}
const swing = t => clamp(Math.sin(Math.PI * clamp((t - 0.06) / 0.5, 0, 1)) * 1.6, 0, 1);
function cuspsBeat(phi, t) {
  const k = swing(t), a = aorticFace(136, 166, 104, { open: k }), b = leftBeat({}), c = heart(b, k > 0.5 ? 0.2 : 0.62, { x: 371 - (106 - 58) * 3, y: 166 - (128 - 17) * 3, s: 3, key: 'cus', state: { aortic: k, outflow: k, inflow: 0, mitral: k > 0.5 ? 0 : 1 }, drift: t * 2 });
  let s = `<clipPath id="ax-frame-cus"><rect x="268" y="46" width="206" height="240"/></clipPath>` + a.svg + `<g clip-path="url(#ax-frame-cus)">${c.svg}</g><rect x="268" y="46" width="206" height="240" fill="none" stroke="${P.ui.rule}" stroke-width="1.5"/>`;
  s += text(136, 34, 'from above', 'sm b') + text(371, 34, 'cut from the side', 'sm b') + `<g data-part="cusp">${text(136, 316, k > 0.5 ? 'three cusps pushed apart' : 'three cusps, edges touching', 'sm b')}</g>`;
  return { s: s + text(240, 344, k > 0.5 ? 'systole: blood flows out' : 'diastole: the cusps fill and shut', 'xs muted'), h: 356 };
}
function pulseBeat(phi) {
  const b = leftBeat({}), v = b.values, h = heart(b, phi, { x: 8, y: 4, s: 0.86, key: 'pul' });
  const g = graph(b, { x1: 372, y: 238, h: 128, max: 140, min: 60, ticks: [60, 80, 100, 120, 140], keys: ['ao'], now: phi, id: 'pul' }), x = 382, top = g.Y(v.sys), low = g.Y(v.dia);
  let s = h.svg + `<g data-part="sys">${text(230, 60, 'the top: systolic pressure', 'sm b', 'start')}</g><g data-part="dia">${text(230, 92, 'the bottom: diastolic', 'sm b', 'start')}</g><g data-part="pp">${text(230, 124, 'the gap: pulse pressure', 'sm b blue', 'start')}</g>`;
  s += g.svg + `<g data-part="sys"><path d="M${g.x0} ${f(top)} H${x + 6}" stroke="${P.ui.ghost}" stroke-width="1.4" stroke-dasharray="4 4"/></g><g data-part="dia"><path d="M${g.x0} ${f(low)} H${x + 6}" stroke="${P.ui.ghost}" stroke-width="1.4" stroke-dasharray="4 4"/></g>`;
  s += `<g data-part="pp"><path d="M${x} ${f(top)} h8 V${f(low)} h-8" fill="none" stroke="${P.ui.blue}" stroke-width="2"/>${text(x + 16, (top + low) / 2 - 4, 'pulse', 'xs b blue', 'start')}${text(x + 16, (top + low) / 2 + 16, 'pressure', 'xs b blue', 'start')}</g>`;
  return { s, h: g.bottom, beat: b };
}
function holdBeat(phi) {
  const b = leftBeat({}), c = closeUp(b, phi, { h: 184, s: 2.3, focus: 'aortic', key: 'hold', shift: [-20, -22] });
  const g = graph(b, { y: 234, h: 134, max: 140, ticks: [0, 40, 80, 120], keys: ['ao', 'lv'], wash: 'held', now: phi, id: 'hold' }), t = 0.72 * b.T, m = b.at(t);
  return { s: c.svg + g.svg + `<g data-part="push">${text(g.X(t), g.Y((m.ao + m.lv) / 2) - 4, 'held back', 'sm b blue')}${text(g.X(t), g.Y((m.ao + m.lv) / 2) + 18, 'by the valve', 'sm b blue')}</g>`, h: g.bottom, beat: b };
}

/* ---------- When it leaks ---------- */
function leakBeat(phi, t) {
  const b = beatOf('leak'), c = closeUp(b, LEAKING, { h: 332, s: 3, focus: 'aortic', key: 'leak', drift: t * 5, shift: [-46, -18] });
  let s = c.svg + plate('aorta', ...c.pic([84, 84])) + `<g data-part="jet">${plate('the jet', 236, 292)}${leader([222, 276], c.pic([100.5, 142]), { elbow: false })}</g>`;
  s += plate('left atrium', ...c.pic([150, 96])) + `<g data-part="aortic">${plate('cusps that', 60, 262)}${plate('do not meet', 60, 284)}${leader([92, 244], c.at.aortic, { elbow: false })}</g>`;
  return { s: s + text(240, 356, 'diastole: two streams fill the ventricle', 'sm b'), h: 368 };
}
function causesStill() {
  const R = 58, y = 92, row = [[78, { gap: 0.5, torn: true }, ['a damaged', 'cusp'], 'cusp'], [240, { gap: 0.75, ring: 1.22 }, ['a stretched', 'root'], 'root'], [402, { gap: 0.55, cusps: 2 }, ['two cusps,', 'not three'], 'bicuspid']];
  let s = '';
  for (const [x, o, w, part] of row) {
    const a = aorticFace(x, y, R, o);
    s += `<g data-part="${part}">${a.svg}${part === 'root' ? `<circle cx="${x}" cy="${y}" r="${R}" fill="none" stroke="${P.ui.white}" stroke-width="4"/><circle cx="${x}" cy="${y}" r="${R}" fill="none" stroke="${P.ui.ghost}" stroke-width="2" stroke-dasharray="6 5"/>` : ''}${text(x, 204, w[0], 'sm b')}${text(x, 227, w[1], 'sm b')}</g>`;
  }
  const h = heart(beatOf('leak'), LEAKING, { x: 20, y: 240, s: 0.74, key: 'cau' });
  s += h.svg + `<g data-part="root">${text(230, 292, 'the root: the first part', 'sm b', 'start')}${text(230, 315, 'of the aorta, which the', 'sm b', 'start')}${text(230, 338, 'cusps hang from', 'sm b', 'start')}${leader([222, 300], h.pic([90, 112]), { elbow: false })}</g>`;
  return { s: s + text(230, 376, 'dashed: its size before', 'xs muted', 'start'), h: 416 };
}
function murmurBeat(phi) {
  const b = beatOf('leak'), c = closeUp(b, phi, { h: 178, s: 2.2, focus: 'aortic', key: 'mur', shift: [-10, -30] });
  const g = graph(b, { y: 226, h: 74, ...ALL, keys: ['ao', 'lv'], wash: 'aortic', now: phi, id: 'mur', phases: false }), sn = sound(b, { y: 350, amp: 24, kind: 'aorticLeak', now: phi, part: 'murmur' }), X = sn.X, y = 380;
  return { s: c.svg + g.svg + sn.svg + phaseBracket(b, X, 466, y), h: 412, beat: b };
}

/* ---------- What it does to the beat ---------- */
function twoWaysBeat(phi) {
  const b = beatOf('leak'), n = leftBeat({}), h = heart(b, phi, { x: 8, y: 4, s: 1.05, key: 'two' });
  const g = graph(b, { y: 286, h: 92, max: 240, ticks: [0, 100, 200], keys: ['v'], unit: 'mL', ghost: n, now: phi, id: 'two', note: 'dashed: normal' });
  const s = h.svg + `<g data-part="atrial">${text(266, 40, '1. from the lungs,', 'sm b', 'start')}${text(266, 63, 'through the mitral valve', 'xs muted', 'start')}</g><g data-part="jet">${text(266, 104, '2. back from the aorta,', 'sm b', 'start')}${text(266, 127, 'through the leak', 'xs muted', 'start')}</g><g data-part="full">${text(266, 178, 'so the ventricle', 'sm b', 'start')}${text(266, 201, 'starts far fuller', 'sm b', 'start')}</g>`;
  return { s: s + g.svg, h: g.bottom, beat: b };
}
function strokeStill() {
  // the model's own volumes, so this count is the one the later steps and Explore freely give for the same heart
  const b = beatOf('leak'), h = heart(b, 0.2, { x: 6, y: 40, s: 1.24, key: 'str' }), all = r0(b.values.stroke), on = r0(b.values.forward), back = r0(b.values.leakA);
  let s = text(16, 24, `one squeeze: ${all} mL leaves the ventricle`, 'sm b', 'start') + h.svg + blocks(284, 60, on / 10, `${on} mL stays out`, 'and reaches the body', 'forward') + blocks(284, 226, back / 10, `${back} mL comes back`, 'before the next squeeze', 'back', 0.5);
  return { s: s + `<g data-part="fraction">${text(16, 366, `${back} of ${all}: about ${r0(b.values.fracA)}%`, 'sm b', 'start')}</g>`, h: 378 };
}
function wideBeat(phi) {
  const b = beatOf('leak'), n = leftBeat({}), v = b.values, w = n.values, h = heart(b, phi, { x: 8, y: 4, s: 0.86, key: 'wid' });
  const g = graph(b, { x1: 372, y: 238, h: 134, max: 160, min: 40, ticks: [40, 80, 120, 160], keys: ['ao'], ghost: n, now: phi, id: 'wid', note: 'dashed: normal' }), x = 382, top = g.Y(v.sys), low = g.Y(v.dia);
  let s = h.svg + `<g data-part="sys">${text(230, 50, 'higher top:', 'sm b', 'start')}${text(230, 72, 'a bigger squeeze', 'xs muted', 'start')}</g><g data-part="dia">${text(230, 112, 'lower bottom:', 'sm b', 'start')}${text(230, 134, 'blood runs out both ends', 'xs muted', 'start')}</g>`;
  s += g.svg + `<g data-part="pp"><path d="M${x} ${f(top)} h8 V${f(low)} h-8" fill="none" stroke="${P.ui.ink}" stroke-width="2"/>${text(x + 16, (top + low) / 2 - 4, 'pulse', 'xs b', 'start')}${text(x + 16, (top + low) / 2 + 16, 'pressure', 'xs b', 'start')}</g>`;
  return { s, h: g.bottom, beat: b };
}
function coronaryBeat(phi) {
  const b = beatOf('leak'), n = leftBeat({}), m = b.at(phi * b.T), ex = heartExterior({ x: 34, y: 2, s: 0.92, beat: clamp(m.sq, 0, 1), sa: false, key: 'cor', parts: { coronary: 'coronary' } });
  const g = graph(b, { y: 264, h: 112, ...ALL, keys: ['ao', 'lv'], ghost: n, ghostKeys: ['ao'], wash: 'aortic', now: phi, id: 'cor', note: 'dashed: normal' });
  let s = ex.svg + `<g data-part="coronary">${text(268, 60, 'coronary arteries', 'sm b', 'start')}${text(268, 83, 'start at the aorta\'s root', 'xs muted', 'start')}${leader([260, 56], ex.at.coronary, { elbow: false })}</g><g data-part="push">${text(268, 142, 'shaded: the push that', 'sm b blue', 'start')}${text(268, 165, 'fills them, shrinking', 'sm b blue', 'start')}</g>`;
  return { s: s + g.svg, h: g.bottom, beat: b };
}

/* ---------- What changes it ---------- */
function chronicChange(e, w) {
  const b = sweep(scen('fresh'), scen('leak'))(e), g = beatOf('fresh'), h = heart(b, 0, { x: 96, y: 6, s: 1.36, key: 'chr', state: { aorticBack: 0, inflow: 0 } }), g0 = heart(g, 0, { x: 96, y: 6, s: 1.36, key: 'chr0' });
  let s = h.svg + artGhost(g0.outline(g.at(0).v));
  s += `<g ${fade(w)}><g data-part="ventricle">${text(336, 214, 'ventricle', 'sm b blue', 'start')}${text(336, 238, 'widens and', 'sm b blue', 'start')}${text(336, 262, 'adds muscle', 'sm b blue', 'start')}${blueArrow(h.pic([176, 172]), h.pic([200, 166]))}</g></g>`;
  return { s: s + text(240, 352, 'full, just before the squeeze (dashed: when the leak began)', 'xs muted'), h: 364, head: 'Compared with when the leak began', rows: [['Ventricle when full', way(b.values.edv, g.values.edv), 'larger'], ['Its pressure when full', way(b.values.edp, g.values.edp), 'the larger ventricle gives more'], ['Goes forward each beat', way(b.values.forward, g.values.forward, 0.02), 'kept up'], PULSE(b, g)] };
}
function acuteChange(e, w, t) {
  const b = sweep(scen({}), scen('sudden'))(e), n = leftBeat({}), h = heart(b, LEAKING + 0.1, { x: 8, y: 4, s: 1.05, key: 'acu', drift: t * 3 });
  const g = graph(b, { y: 286, h: 92, max: 56, ticks: [0, 25, 50], keys: ['lv', 'la'], ghost: n, id: 'acu', note: 'dashed: normal' });
  let s = h.svg + `<g ${fade(w)}><g data-part="ventricle">${text(262, 34, 'ventricle: no time to', 'sm b blue', 'start')}${text(262, 57, 'grow, pressure leaps', 'sm b blue', 'start')}</g><g data-part="lungs">${text(262, 122, 'backs up into', 'sm b blue', 'start')}${text(262, 145, 'the lungs', 'sm b blue', 'start')}${blueArrow([218, 92], [254, 112])}</g><g data-part="forward">${text(262, 206, 'less goes forward', 'sm b blue', 'start')}</g></g>`;
  return { s: s + g.svg, h: g.bottom, rows: rowsFor(b, n, [['Ventricle\'s pressure when full', way(b.values.edp, n.values.edp), `near ${r0(b.values.edp)} mmHg in this model`], ['Pressure in the lung veins', way(b.values.lung, n.values.lung), `near ${r0(b.values.lung)} mmHg in this model, on average`]]) };
}
function dilateChange(e, w, t) {
  const b = sweep(scen('leak'), scen('relaxed'))(e), n = beatOf('leak'), h = heart(b, LEAKING, { x: 8, y: 4, s: 1.05, key: 'dil', drift: t * 4 });
  const g = graph(b, { y: 286, h: 92, ...ALL, keys: ['ao', 'lv'], ghost: n, ghostKeys: ['ao'], wash: 'aortic', id: 'dil', note: 'dashed: before' });
  const s = h.svg + `<g ${fade(w)}>${text(250, 40, 'small arteries widen', 'sm b blue', 'start')}</g>` + volumes([{ words: 'stays out, to the body', now: b.values.forward, was: n.values.forward, part: 'forward' }, { words: 'comes back', now: b.values.leakA, was: n.values.leakA, part: 'back', back: true }], { x: 250, y: 92, w: 214, max: 110, gap: 62 });
  return { s: s + g.svg, h: g.bottom, head: 'Compared with before', rows: rowsFor(b, n, [['Pressure in the aorta', way(b.values.map, n.values.map), 'on average']]) };
}
function slowChange(e, w, t) {
  const b = sweep(scen('leak'), scen('slow'), 10)(e), n = beatOf('leak'), h = heart(b, LEAKING, { x: 8, y: 4, s: 1.05, key: 'slo', drift: t * 4 });
  const g = graph(b, { y: 280, h: 92, ...ALL, keys: ['ao', 'lv'], ghost: n, ghostKeys: ['ao'], wash: 'aortic', win: [-0.05, 2.15], phases: false, id: 'slo', note: 'dashed: before' });
  const s = h.svg + `<g ${fade(w)}>${text(250, 40, 'longer between beats', 'sm b blue', 'start')}</g>` + volumes([{ words: 'comes back, each beat', now: b.values.leakA, was: n.values.leakA, part: 'back', back: true }, { words: 'comes back, each second', now: b.values.leakA * b.set.hr / 60, was: n.values.leakA * n.set.hr / 60, part: 'second', back: true }], { x: 250, y: 92, w: 214, max: 110, gap: 62 });
  return { s: s + g.svg + text(g.x0, g.bottom + 20, 'about two seconds', 'xs muted', 'start') + text(g.x1, g.bottom + 20, `${r0(b.set.hr)} beats a minute`, 'xs b', 'end'), h: g.bottom + 30, head: 'Compared with a faster rate', rows: [['Leaks back each beat', way(b.values.leakA, n.values.leakA), 'more time to leak'], ['Leaks back each minute', way(b.values.leakA * b.set.hr, n.values.leakA * n.set.hr, 0.1), 'about the same'], ['Lowest pressure in the aorta', way(b.values.dia, n.values.dia), 'it drains for longer']] };
}

const BEFORE = 'filling ends';                          // what the player says until the squeeze shuts the mitral valve
const scenes = {
  exit: beating('The left heart cut open while it squeezes. Blood streams from the left ventricle through the open aortic valve into the aorta and round its arch. The mitral valve behind is shut. Labels name each part.', exitBeat, { rest: 0.4, duration: 3600 }),
  cusps: beating('The aortic valve seen from above and cut from the side, opening and closing. Open, its three cusps lie against the wall and leave a wide hole. Shut, they fill like cups and their edges meet in a three-pointed star.', cuspsBeat, { rest: 0.78, duration: 4200 }),
  pulse: beating('Pressure in the aorta through one healthy beat. It climbs to a top of about 120 in systole and drifts down to about 80 before the next. A bracket marks the gap between the two: the pulse pressure.', pulseBeat, { before: BEFORE, rest: 0.3 }),
  hold: beating('The shut aortic valve enlarged, above the pressures of one beat. In diastole the aorta\'s red line stays near 90 while the ventricle\'s dark line falls almost to zero. The wide band between them is shaded: what the valve holds back.', holdBeat, { before: BEFORE, rest: 0.7 }),
  leak: beating('The aortic valve enlarged while the ventricle fills. Its cusps leave a gap, and a narrow jet of blood falls back from the aorta into the ventricle, beside the ordinary stream coming through the open mitral valve.', leakBeat, { rest: 0.35, duration: 3600 }),
  causes: still('Three aortic valves seen from above, each with a hole in the middle: one with a damaged cusp, one whose root has stretched past its dashed old size so the cusps cannot reach, and one with two cusps. Below, the heart, with the root marked.', causesStill),
  murmur: beating('The leaking aortic valve enlarged, above the pressures and the sound of one beat. The amber murmur starts loud right at the second heart sound and tapers away through diastole, as the shaded gap between aorta and ventricle narrows.', murmurBeat, { before: BEFORE, rest: 0.55 }),
  filling: beating('The left heart filling from two sides, through one beat: a stream from the lungs through the mitral valve and a jet back from the aorta. Below, the volume of the ventricle rises far above its dashed normal line.', twoWaysBeat, { before: BEFORE, rest: 0.6 }),
  stroke: still('The left heart squeezing beside twelve blocks of 10 millilitres. Seven blocks, 70 millilitres, stay out and reach the body. Five paler blocks, 50 millilitres, come back before the next squeeze: about 42 percent.', strokeStill),
  wide: beating('Pressure in the aorta through one beat with a leaking valve, against a dashed normal beat. The peak is higher and the low point much lower, so the bracket between them, the pulse pressure, is much taller.', wideBeat, { before: BEFORE, rest: 0.3 }),
  coronary: beating('The heart from the outside, with coronary arteries branching over it from the root of the aorta. Below, the aorta\'s pressure sinks below its dashed normal line as diastole goes on, so the shaded push that fills those arteries shrinks.', coronaryBeat, { before: BEFORE, rest: 0.75 }),
  chronic: changing('The left heart, full, just before it squeezes. Over years of leaking the ventricle grows well past the dashed outline of its size when the leak began, and its wall gains muscle.', chronicChange, { stages: [[0, 'when the leak began'], [0.1, 'years pass'], [0.8, 'a larger ventricle']] }),
  acute: changing('The left heart as a large leak appears at once. The ventricle has had no years to grow, so the extra blood stretches it tight and its pressure in diastole climbs steeply past the dashed normal line, up to and beyond the atrium\'s. Blue words follow the pressure back into the lungs.', acuteChange, { stages: [[0, 'healthy'], [0.1, 'the valve gives way'], [0.8, 'pressure leaps']] }),
  dilate: changing('The left heart with a leaking aortic valve as the small arteries widen. The bar of blood that stays out grows past its dashed outline and the bar that comes back shrinks. Below, the aorta\'s pressure settles under its dashed line.', dilateChange, { stages: [[0, 'before'], [0.1, 'arteries widen'], [0.8, 'less comes back']] }),
  slow: changing('Two seconds of pressures with a leaking aortic valve, as the heart slows. The beats spread out and the aorta\'s pressure drains lower before each one. The bar of blood leaked per beat grows; the bar for each second hardly changes.', slowChange, { stages: [[0, '72 a minute'], [0.1, 'the heart slows'], [0.8, 'longer to leak']] }),
};

function tabPicture(b, n, phi) {
  const v = b.values, h = heart(b, phi, { x: 8, y: 4, s: 1.05, key: 'tab' }), g = graph(b, { y: 286, h: 92, max: 180, ticks: [0, 80, 160], keys: ['ao', 'lv'], ghost: n, ghostKeys: ['ao'], wash: 'aortic', now: phi, id: 'tab', note: 'dashed: normal' });
  const s = h.svg + volumes([{ words: 'stays out, to the body', now: v.forward, was: n.values.forward }, { words: 'comes back', now: v.leakA, back: true }, { words: 'ventricle, when full', now: v.edv, was: n.values.edv }], { x: 250, y: 46, w: 214, max: 260, gap: 66 });
  return { s: s + g.svg, h: g.bottom, label: 'The left heart of the teaching model at one moment of the beat. Bars compare the blood that stays out, the blood that comes back through the aortic valve and the size of the full ventricle with a normal valve. Below, pressures in the aorta and ventricle through the beat.' };
}
const results = b => { const v = b.values; return [
  ['Aorta', `${r0(v.sys)}/${r0(v.dia)} mmHg`], ['Pulse pressure', `${r0(v.pp)} mmHg`], ['Leaves the ventricle', `${r0(v.stroke)} mL a beat`], ['Comes back', `${r0(v.leakA)} mL (${r0(v.fracA)}%)`], ['Goes forward', `${r0(v.forward)} mL a beat`], ['Output', `${v.output.toFixed(1)} L/min`], ['Ventricle, full', `${r0(v.edv)} mL at ${r0(v.edp)} mmHg`], ['Lung veins, average', `${r0(v.lung)} mmHg`]]; };
lesson({ scenes, ...valveTabs({ picture: tabPicture, results, moment: LEAKING, needs: ['leak', 'fresh', 'sudden', 'relaxed', 'slow'] }) });
