// Lesson 23: what each step draws. One idea to a picture; t (0 to 1) is the only clock.
//   Steps 1 to 10 build the system: what calcium is in blood, who watches it, and the three places it is taken from.
//   Steps 11 to 14 break one part each. Those four keep the same three blood readings in the same places, with a dashed
//   ring where each usually sits, so any two can be compared; step 15 sets all four side by side.
import { svg, text, path, ease, span, lerp, clamp, arrowFixed, C } from '/lab/kit/draw.js';
import { P, leader, samplePath } from '/lab/kit/art/core.js';
import { kidneySection, tubuleCellRow } from '/lab/kit/art/kidney.js';
import { gpcr } from '/lab/kit/art/cell.js';
import { liver } from '/lab/kit/art/body.js';
import { rbcMark } from '/lab/kit/art/blood.js';
import { ca, po4, pth, vitD, part, ride, blood, albumin, partner, neck, chief, boneFace, villi, follicles, reading, opened } from './pictures.js';
import { mapPicture } from './map.js';
import { solve } from './model.js';

// The healthy calcium band is one third of a reading's line either side of the middle; the numbers it stands for are in
// clinical-values.json and appear on that tab. Without the file the band is not drawn.
let banded = false;
export function setBands(cv) { banded = !!cv?.values?.find(v => v.id === 'total_ca'); }

const up = (t, a, b) => ease.inOut(span(t, a, b));
const start = (x, y, s, cls) => text(x, y, s, cls, 'start');
const name = (x, y, a, b, anchor = 'start', cls = 'sm b') => text(x, y, a, cls, anchor) + (b ? text(x, y + 21, b, 'xs muted', anchor) : '');
const line = (from, to) => leader(from, to, { elbow: false });
const arrow = (a, b, col = C.ink, w = 2) => arrowFixed(`M${a[0]} ${a[1]} L${b[0]} ${b[1]}`, col, w);

/* ---------- 1: three forms, one of them active ---------- */
const bloodForms = () => {
  let b = `<rect x="12" y="12" width="456" height="250" rx="4" fill="${P.plasma.base}"/>` + [[40, 40], [226, 30], [444, 236], [214, 236], [452, 60]].map(([x, y], i) => rbcMark(x, y, { rx: 15, angle: i * 47, opacity: 0.4 })).join('');
  b += part('albumin', albumin(88, 92, 40, 5) + albumin(116, 196, 38, 12)) + part('bound-calcium', [[126, 70], [50, 74], [98, 132], [116, 104], [152, 180], [80, 214], [118, 236], [96, 170]].map(([x, y]) => ca(x, y, 1.45)).join(''));
  b += part('ionized-calcium', [[232, 80], [268, 126], [300, 62], [226, 152], [300, 186], [330, 122], [252, 206], [286, 238]].map(([x, y]) => ca(x, y, 1.7)).join(''));
  b += part('complexed', [[408, 96], [402, 186]].map(([x, y]) => ca(x - 9, y, 1.45) + partner(x + 11, y + 3)).join(''));
  const col = (x, a, c, d, cls = 'sm b') => text(x, 288, a, cls) + text(x, 309, c, 'xs muted') + (d ? text(x, 330, d, 'xs muted') : '');
  b += col(88, 'on albumin', 'carried, inactive') + col(272, 'free, or ionized', 'the active form', '', 'sm b green') + col(406, 'paired', 'with small ions');
  b += path('M20 338 V346 H460 V338', C.ink, 1.5) + text(240, 372, 'total calcium counts all three', 'sm b');
  return svg('Blood plasma holding calcium in three forms. At the left, eight calcium ions ride on two green albumin proteins. In the middle, eight drift free. At the right, two are paired with small negative ions. A bracket below joins all three as total calcium.', b, { h: 384 });
};

/* ---------- 2: the four glands ---------- */
const glands = () => {
  const N = neck({ x: -196, y: 8, s: 1.8, key: 'glands', out: 0 }), a = N.at.gland;
  const b = N.svg + name(366, 106, 'parathyroid', 'four small') + start(366, 148, 'glands', 'xs muted') + line([360, 100], [a[1][0] + 15, a[1][1] - 2]) + line([360, 112], [a[3][0] + 14, a[3][1] - 8])
    + name(8, 44, 'thyroid', 'from behind') + line([76, 38], [N.at.lobe[0] + 14, N.at.lobe[1] - 62]) + start(366, 34, 'windpipe', 'sm b') + line([360, 28], [262, 32]) + name(8, 268, 'veins', 'to the blood') + line([56, 262], [N.at.veinL[0] - 9, N.at.veinL[1] - 20]);
  return svg('The neck organs seen from behind: two dark red lobes of the thyroid with the windpipe between them. Four small golden parathyroid glands sit on the back of the lobes, two above and two below. A vein leaves each lobe.', b, { h: 312 });
};

/* ---------- 3: the glands sense calcium ---------- */
const sense = { duration: 6, stages: [[0, 'enough calcium'], [0.2, 'calcium falls'], [0.5, 'the glands release PTH']], render(t) {
  const k = up(t, 0.14, 0.5), out = up(t, 0.42, 0.9), c = chief({ calcium: 1 - k, out, phase: t * 1.7, key: 'sense' }), [sx, sy] = c.at.sensor;
  const b = c.svg + start(14, 22, 'blood', 'sm b') + (k > 0.5 ? text(466, 22, '↓ calcium', 'sm b blue', 'end') : text(466, 22, 'calcium', 'sm b', 'end'))
    + text(sx - 1, sy + 60, 'calcium', 'xs b') + text(sx - 1, sy + 80, 'sensor', 'xs b') + start(14, 374, 'a parathyroid cell', 'sm b') + (out > 0.45 ? text(466, 374, '↑ PTH released', 'sm b blue', 'end') : text(466, 374, 'PTH, stored', 'sm b amber', 'end'));
  return svg('One parathyroid cell with blood above it. Three calcium sensors stand in the skin of the cell, each holding a calcium ion. As calcium in the blood thins out the sensors empty, and granules inside the cell move up, open and pour violet PTH into the blood.', b, { h: 386 });
} };

/* ---------- 4: bone ---------- */
const bone = { duration: 7, stages: [[0, 'PTH arrives'], [0.25, 'the builders pass it on'], [0.45, 'bone is broken down'], [0.7, 'calcium reaches the blood']], render(t) {
  const h = up(t, 0, 0.2), m = up(t, 0.2, 0.35) , d = up(t, 0.35, 0.9), o = up(t, 0.42, 0.8), B = boneFace({ dig: d, out: o, hormone: 0.4 + 0.6 * h, message: m, phase: t * 1.8, key: 'bone' });
  const b = B.svg + start(14, 22, 'blood', 'sm b') + (o > 0.5 ? text(466, 22, '↑ calcium', 'sm b blue', 'end') : text(150, 22, 'PTH', 'sm b amber'))
    + name(14, 372, 'osteoblasts', 'build bone') + name(466, 372, 'osteoclast', 'breaks bone down', 'end');
  return svg('The surface of bone, with calcium set into it, and a blood vessel above. PTH leaves the blood and lands on a row of small bone-building cells, the osteoblasts. They send a message to one large cell with many nuclei, the osteoclast, which digs a pit; calcium from the pit rises into the blood.', b, { h: 404 });
} };

/* ---------- 5: the kidney keeps calcium ---------- */
const kidneyStep = { duration: 6, stages: [[0, 'some calcium is lost'], [0.3, 'PTH docks'], [0.55, 'more is taken back']], render(t) {
  const h = up(t, 0.15, 0.45), k = up(t, 0.4, 0.85), X = 12, Y = 32, W = 456, H = 300, ph = t * 1.5;
  const row = tubuleCellRow({ x: X, y: Y, w: W, h: H, s: 1.6, n: 3, segment: 'dct', apical: [], basolateral: [], ions: false, phase: 0, key: 'kid', parts: { lumen: 'urine', capillary: 'blood', epithelium: 'tubule', interstitium: 'gap' } });
  const cw = W / 3, bY = Y + H - 56 - 1.6 * 22, blY = Y + H - 24;
  let b = row.svg, rec = '', dock = '';
  for (let i = 0; i < 3; i++) { const x = X + cw * (i + 0.74); rec += `<g transform="rotate(180 ${x} ${bY})">${gpcr({ x, y: bY, s: 0.72, key: `kidr${i}`, part: false }).svg.replace(/ data-part="[^"]*"/g, '')}</g>`; const q = clamp(h * 1.6 - i * 0.3, 0, 1); dock += pth(x, lerp(blY, bY + 22, q), 1.1, q); }
  b += part('receptor', rec) + part('pth', dock) + ride('pth', [[X, blY + 6], [X + W, blY + 6]], 5 * h, ph, { k: 1.05, spread: 8 });
  const lose = lerp(6, 1.2, k), keep = lerp(1.5, 8, k);
  b += ride('ca', [[X + 2, Y + 20], [X + W - 2, Y + 20]], lose, ph * 0.7, { k: 1.2, spread: 11 });
  for (let i = 0; i < 3; i++) { const cx = X + cw * (i + 0.3); b += ride('ca', [[cx - 60, Y + 24], [cx - 12, Y + 34], [cx, Y + 76], [cx + 4, bY - 10], [cx + 12, blY - 6], [cx + 40, blY - 4]], clamp(keep - i * 0.6, 0, 8) / 3 + (i ? 0 : 0.3), ph + i * 0.37, { k: 1.2 }); }
  b += start(14, 22, 'inside the tubule', 'sm b') + text(466, 22, 'on to urine →', 'xs muted', 'end') + start(14, 354, 'blood', 'sm b') + (k > 0.5 ? text(466, 354, '↑ calcium kept', 'sm b blue', 'end') : text(466, 354, h > 0.4 ? 'PTH docks' : 'calcium', `sm b ${h > 0.4 ? 'amber' : ''}`, 'end'));
  return svg('Three cells in the wall of a kidney tubule, with the fluid that becomes urine above and blood below. At first most calcium flows on toward the urine. PTH lands on receptors on the blood side of the cells, and then most of the calcium turns down through the cells into the blood.', b, { h: 366 });
} };

/* ---------- 6: the kidney switches vitamin D on ---------- */
const activate = { duration: 7, stages: [[0, 'vitamin D comes in'], [0.2, 'the liver changes it once'], [0.55, 'PTH reaches the kidney'], [0.7, 'the kidney changes it again']], render(t) {
  const L = liver({ x: 214, y: 34, s: 0.86, key: 'act' }), K = kidneySection({ x: 356, y: 268, s: 0.98, side: 'right', key: 'act' }), kc = K.at.cortex || [330, 220];
  const one = up(t, 0.26, 0.34), two = up(t, 0.72, 0.8), hz = up(t, 0.5, 0.7);
  const road = [[56, 66], [120, 66], [196, 78], [270, 70], [356, 66], [352, 120], [344, 206], [286, 262], [196, 268], [112, 268]], T = [0, 0.16, 0.28, 0.38, 0.48, 0.56, 0.7, 0.8, 0.92, 1];
  let i = 1; while (i < T.length - 1 && T[i] < t) i++; const q = clamp((t - T[i - 1]) / (T[i] - T[i - 1]), 0, 1), x = lerp(road[i - 1][0], road[i][0], q), y = lerp(road[i - 1][1], road[i][1], q);
  let b = part('liver', L.svg.replace(/ data-part="[^"]*"/g, '')) + part('kidney', K.svg.replace(/ data-part="[^"]*"/g, ''));
  b += arrow([78, 66], [118, 66], C.ink, 2) + arrow([294, 66], [334, 66], C.ink, 2) + arrow([356, 94], [356, 150], C.ink, 2) + arrow([252, 268], [146, 268], two > 0.5 ? C.blue : C.ink, two > 0.5 ? 3 : 2);
  b += part('pth', '') + ride('pth', [[472, 178], [442, 196], [412, 226], [386, 250]], 3.4 * hz, t * 1.6, { k: 1.15 });
  b += part('vitamin-d', vitD(56, 64, 1.5, 0, t < 0.05 ? 0 : 0.55)) + part('stored-d', vitD(356, 64, 1.5, 1, t > 0.6 ? 0.7 : 0)) + part('calcitriol', vitD(112, 266, 1.9, 2, t > 0.97 ? 0 : 0.0) + (two > 0.5 ? vitD(x, y, lerp(1.6, 1.95, two), 2) : ''));
  if (two <= 0.5) b += part(one > 0.5 ? 'stored-d' : 'vitamin-d', vitD(x, y, 1.6, one > 0.5 ? 1 : 0));
  b += text(56, 100, 'vitamin D', 'sm b') + text(56, 121, 'skin, food', 'xs muted') + text(214, 124, 'liver', 'sm b') + text(372, 34, '25-OH vitamin D', 'sm b') + name(470, 162, 'PTH', '', 'end', 'sm b amber') + text(366, 386, 'kidney', 'sm b') + text(108, 304, two > 0.5 ? '↑ calcitriol' : 'calcitriol', `sm b ${two > 0.5 ? 'blue' : ''}`) + text(108, 325, 'the active form', 'xs muted');
  return svg('Vitamin D, a pale triangle, comes from skin and food and passes through the liver, which adds one red knob and makes 25-OH vitamin D. It goes on to the kidney. When PTH reaches the kidney a second knob is added, and the triangle leaves in full gold as calcitriol, the active form.', b, { h: 398 });
} };

/* ---------- 7: the gut takes calcium in ---------- */
const gut = { duration: 6, stages: [[0, 'little calcitriol'], [0.25, 'calcitriol arrives'], [0.55, 'more calcium crosses']], render(t) {
  const s = up(t, 0.12, 0.5), k = up(t, 0.42, 0.88), v = villi({ take: lerp(0.28, 1, k), signal: s, phase: t * 1.7, key: 'gut' });
  const b = v.svg + start(14, 22, 'inside the gut', 'sm b') + text(466, 22, 'calcium from food', 'sm b', 'end') + start(14, 374, 'blood vessels', 'sm b')
    + (k > 0.5 ? text(466, 374, '↑ calcium taken in', 'sm b blue', 'end') : text(466, 374, s > 0.4 ? 'calcitriol arrives' : 'most passes by', `sm b ${s > 0.4 ? 'amber' : 'muted'}`, 'end'));
  return svg('Two finger-like folds of the gut lining, called villi, with a loop of blood vessel inside each. Calcium from food falls through the space between them. Gold triangles of calcitriol arrive in the vessels and reach the lining, and then much more calcium crosses the lining into the blood.', b, { h: 386 });
} };

/* ---------- 8: the loop switches itself off ---------- */
const feedback = { duration: 8, stages: [[0, 'calcium low, PTH high'], [0.3, 'bone, kidney and gut refill the blood'], [0.65, 'calcium healthy again'], [0.8, 'PTH falls']], render(t) {
  const k = up(t, 0.15, 0.68), off = up(t, 0.62, 0.92), lo = solve({ diet: 0.35 });
  return mapPicture({ ca: lerp(-0.62, 0, k), po4: 1, f: Object.fromEntries(Object.entries({ pthBlood: 2, pthBone: 2, pthKidney: 2, caBone: 1.9, caKidney: 1.7, calcitriol: 1.8, caGut: 1.7, diet: 1.4, caUrine: 0.3, phUrine: 0 }).map(([a, v]) => [a, lerp(v, ({ caUrine: 0.8, diet: 1.2, caKidney: 0.9 })[a] ?? (a === 'phUrine' ? 0 : 0.5), off)])), brake: off, clock: t * 6, key: 'fb', banded,
    words: [off > 0.5 ? ['pt', '↓ PTH', 'blue'] : ['pt', '↑ PTH', 'blue'], ...(k > 0.75 ? [] : [['blood', '↓ calcium', 'blue']])] },
  'The whole system. Four parathyroid glands at the top, a vessel of blood across the middle, and bone, kidney and gut below. At first calcium in the blood is low and much PTH flows; calcium comes in from all three organs until the blood is back in its healthy band. Then a red bar closes on the glands and the flow of PTH thins.');
} };

/* ---------- 9: calcitonin ---------- */
const calcitonin = { duration: 6, stages: [[0, 'calcium runs high'], [0.3, 'C cells release calcitonin'], [0.6, 'calcium comes down']], render(t) {
  const o = up(t, 0.18, 0.5) * (1 - 0.45 * up(t, 0.8, 1)), k = up(t, 0.45, 0.92), F = follicles({ calcium: lerp(1, 0.45, k), out: o, phase: t * 1.6, key: 'ct' });
  const b = F.svg + start(14, 22, 'inside the thyroid', 'sm b') + (o > 0.45 ? text(466, 22, '↑ calcitonin', 'sm b blue', 'end') : text(466, 22, 'C cells', 'sm b', 'end')) + (o > 0.45 ? '' : line([432, 28], [F.at.cell[0] + 118 + 12, F.at.cell[1] + 2]))
    + reading({ y: 322, name: 'calcium', kind: 'ca', v: lerp(0.78, 0.12, k), base: 0.78, band: banded, from: 128, to: 340, ends: true, words: k > 0.6 ? '↓ comes down' : '', wx: 356 });
  return svg('Thyroid tissue close up: round follicles, a blood vessel crowded with calcium between them, and six pale C cells beside it. The C cells light up and send square calcitonin tokens into the blood, and the calcium reading below slides from high back into the healthy band.', b, { h: 372 });
} };

/* ---------- 10: phosphate goes the other way ---------- */
const phosphate = { duration: 6, stages: [[0, 'usual'], [0.25, 'PTH arrives'], [0.5, 'calcium kept, phosphate shed']], render(t) {
  const h = up(t, 0.1, 0.4), k = up(t, 0.35, 0.85), K = kidneySection({ x: 150, y: 176, s: 1.42, side: 'right', key: 'ph' }), A = K.at, ph = t * 1.6;
  const art = A['renal-artery'], vein = A['renal-vein'], ur = A.ureter, ar = `M${art[0] - 4} ${art[1] + 1} C${art[0] + 30} ${art[1] - 6} 390 ${art[1] - 40} 484 ${art[1] - 46}`, ve = `M${vein[0] - 4} ${vein[1]} C340 ${vein[1] + 8} 400 ${vein[1] - 4} 484 ${vein[1] - 10}`, down = `M${ur[0]} ${ur[1] - 4} C${ur[0] + 4} ${ur[1] + 20} ${ur[0] + 2} 360 ${ur[0] + 2} 400`;
  let b = part('kidney', K.svg.replace(/ data-part="[^"]*"/g, '')) + part('vessels', opened(ar, 13, 32, P.oxy) + opened(ve, 14, 34, P.deoxy)) + part('ureter', opened(down, 13, 30, P.pelvis, P.space.filtrate));
  b += ride('pth', samplePath(ar, 20).reverse(), 5 * h, ph, { k: 1.1 }) + ride('ca', ve, lerp(2.4, 5, k), ph, { k: 1.2 }) + ride('po4', [[ur[0] - 26, ur[1] - 44], [ur[0] - 4, ur[1] - 18], ...samplePath(down, 10).slice(1)], lerp(1.6, 6, k), ph, { k: 1.25 });
  b += name(470, art[1] - 74, 'PTH', '', 'end', 'sm b amber') + text(470, vein[1] + 34, k > 0.5 ? '↑ calcium kept' : 'calcium', `sm b ${k > 0.5 ? 'blue' : ''}`, 'end') + text(470, vein[1] + 55, 'back to the blood', 'xs muted', 'end') + start(ur[0] + 30, 352, k > 0.5 ? '↑ phosphate shed' : 'phosphate', `sm b ${k > 0.5 ? 'blue' : ''}`) + start(ur[0] + 30, 373, 'out in urine', 'xs muted') + start(14, 386, 'kidney', 'sm b');
  return svg('A kidney cut open. PTH arrives in the artery. More calcium then leaves by the vein, back to the blood, while more phosphate leaves by the ureter, out in the urine: the same hormone sends the two minerals opposite ways.', b, { h: 400 });
} };

/* ---------- 11 to 14: what changes it ---------- */
const spanOf = s => ({ ca: s.ca, pth: clamp(s.pth > 1 ? (s.pth - 1) * 0.6 : (s.pth - 1) * 0.85, -1, 1), po4: clamp((s.po4 - 1) * 2.1, -1, 1) });
const STATES = { phpt: spanOf(solve({ gland: 'runs' })), hypopara: spanOf(solve({ gland: 'gone' })), vitd: spanOf(solve({ vitd: 0.1 })), ckd: spanOf(solve({ kidney: 0.25 })) };
// The three readings, always in these places: PTH moves with k.pth, calcium with k.ca, phosphate with k.po4.
function readings(id, k, words) {
  const v = STATES[id];
  return [['ca', 'calcium', 286], ['pth', 'PTH', 326], ['po4', 'phosphate', 366]].map(([n, label, y]) => reading({ y, name: label, kind: n, v: v[n] * k[n], band: n === 'ca' && banded, words: k[n] > 0.5 ? words[n] : '' })).join('');
}
const SHELF = { x: 12, y: 196, w: 456, h: 50 };
const phpt = { duration: 7, stages: [[0, 'usual'], [0.15, 'one gland grows'], [0.4, 'PTH pours out'], [0.65, 'calcium climbs']], render(t) {
  const g = up(t, 0.08, 0.35), h = up(t, 0.25, 0.55), c = up(t, 0.45, 0.8), p = up(t, 0.6, 0.95);
  const N = neck({ x: -152, y: 2, s: 1.27, key: 'phpt', size: [1, 1, 1, lerp(1, 2.1, g)], out: lerp(0.5, 1.15, h), phase: t * 2, lit: g > 0.4 ? [3] : [] }), a = N.at.gland[3];
  const b = blood({ ...SHELF, wall: 'top', key: 'phpt', phase: t, k: 1.25, n: { ca: lerp(6, 12, c), pth: lerp(1.5, 5, h) } }) + N.svg
    + (g > 0.5 ? name(300, 96, 'one gland grows', 'and ignores calcium', 'start', 'sm b blue') + line([294, 100], [a[0] + 26, a[1] - 4]) : name(300, 96, 'four glands', 'watching calcium') + line([294, 100], [a[0] + 14, a[1] - 4])) + text(470, 184, 'blood', 'xs muted', 'end')
    + readings('phpt', { ca: c, pth: h, po4: p }, { ca: '↑ too high', pth: '↑ stays high', po4: '↓ shed' });
  return svg('The thyroid from behind above a stretch of blood. One of the four parathyroid glands swells and pours out PTH. The blood fills with PTH and calcium. Below, calcium moves above its healthy band, PTH is high and phosphate is low.', b, { h: 388 });
} };
const hypopara = { duration: 7, stages: [[0, 'usual'], [0.15, 'the glands are lost'], [0.35, 'PTH fades'], [0.55, 'calcium falls, phosphate rises']], render(t) {
  const g = up(t, 0.08, 0.32), h = up(t, 0.22, 0.48), c = up(t, 0.42, 0.78), p = up(t, 0.55, 0.92);
  const N = neck({ x: -152, y: 2, s: 1.27, key: 'hypo', size: Array(4).fill(lerp(1, 0.02, g)), ghost: g, out: 0.5 * (1 - h), phase: t * 2 }), a = N.at.gland[3];
  const b = blood({ ...SHELF, wall: 'top', key: 'hypo', phase: t, k: 1.25, n: { ca: lerp(6, 2, c), po4: lerp(2.4, 7, p), pth: 1.5 * (1 - h) } }) + N.svg
    + (g > 0.5 ? name(300, 96, 'glands missing', 'often after surgery', 'start', 'sm b blue') : name(300, 96, 'four glands', 'watching calcium')) + line([294, 100], [a[0] + 14, a[1] - 4]) + text(470, 184, 'blood', 'xs muted', 'end')
    + readings('hypopara', { ca: c, pth: h, po4: p }, { ca: '↓ too low', pth: '↓ missing', po4: '↑ kept' });
  return svg('The thyroid from behind above a stretch of blood. The four parathyroid glands vanish, leaving dashed outlines, and no PTH leaves. Calcium in the blood thins out and phosphate gathers. Below, calcium moves under its healthy band, PTH is almost gone and phosphate is high.', b, { h: 388 });
} };
const vitd = { duration: 7, stages: [[0, 'usual'], [0.15, 'vitamin D runs short'], [0.35, 'less calcium crosses'], [0.6, 'PTH rises to answer']], render(t) {
  const g = up(t, 0.08, 0.35), c = up(t, 0.3, 0.62), h = up(t, 0.55, 0.8), p = up(t, 0.65, 0.95), v = villi({ x: 12, y: 32, w: 456, h: 204, take: lerp(0.85, 0.16, c), signal: 0.8 * (1 - g), phase: t * 1.7, key: 'vitd' });
  const b = v.svg + start(14, 22, 'the gut lining', 'xs muted') + (c > 0.5 ? text(466, 22, '↓ less calcium crosses', 'sm b blue', 'end') : text(466, 22, g > 0.5 ? '↓ little vitamin D' : 'calcium crosses', `sm b ${g > 0.5 ? 'blue' : ''}`, 'end'))
    + readings('vitd', { ca: c, pth: h, po4: p }, { ca: '↓ too low', pth: '↑ answers it', po4: '↓ falls too' });
  return svg('Two villi of the gut. The gold calcitriol in their vessels disappears, and calcium from food now passes them by instead of crossing the lining. Below, calcium moves under its healthy band, PTH rises to answer it and phosphate falls.', b, { h: 388 });
} };
const ckd = { duration: 7, stages: [[0, 'usual'], [0.15, 'the kidney fails slowly'], [0.4, 'phosphate builds up'], [0.6, 'calcium drifts down'], [0.75, 'PTH climbs']], render(t) {
  const g = up(t, 0.08, 0.4), p = up(t, 0.3, 0.6), c = up(t, 0.5, 0.78), h = up(t, 0.65, 0.95), o = { x: 122, y: 122, s: 0.98, side: 'right' }, K = kidneySection({ ...o, key: 'ckd', shrink: 0.62 * g, scar: 0.85 * g }), A = K.at, ur = A.ureter;
  const ve = `M${A['renal-vein'][0] - 2} ${A['renal-vein'][1]} C250 ${A['renal-vein'][1] + 2} 262 96 300 96`, down = `M${ur[0]} ${ur[1] - 3} V262`;
  let b = part('kidney', K.svg.replace(/ data-part="[^"]*"/g, '')) + part('vessels', opened(ve, 10, 24, P.deoxy)) + part('ureter', opened(down, 9, 22, P.pelvis, P.space.filtrate));
  if (g > 0.05) b += `<path d="${kidneySection({ ...o, key: 'ckdg' }).outline({ shrink: 0, scar: 0 })}" fill="none" stroke="${P.ui.muted}" stroke-width="1.8" stroke-dasharray="5 4" opacity="${g.toFixed(2)}"/>`;
  b += blood({ x: 300, y: 62, w: 168, h: 84, wall: true, key: 'ckd', phase: t, cells: 4, k: 1.2, n: { ca: lerp(5, 2.4, c), po4: lerp(2, 9, p) } });
  b += ride('po4', [[ur[0] - 18, ur[1] - 30], [ur[0], ur[1]], [ur[0], 258]], lerp(3.4, 0.8, p), t * 1.4, { k: 1 });
  b += text(384, 46, 'blood', 'sm b') + text(384, 176, p > 0.5 ? '↑ phosphate stays' : 'phosphate', `sm b ${p > 0.5 ? 'blue' : ''}`) + (g > 0.6 ? text(384, 220, '↓ less calcitriol', 'sm b blue') + text(384, 241, 'made by the kidney', 'xs muted') : '') + start(ur[0] + 16, 250, 'urine', 'xs muted')
    + readings('ckd', { ca: c, pth: h, po4: p }, { ca: '↓ too low', pth: '↑ climbs', po4: '↑ builds up' });
  return svg('A kidney shrinks and scars inside its dashed usual outline. Phosphate that used to leave in the urine stays in the blood. Below, phosphate is high, calcium moves under its healthy band and PTH climbs to answer it.', b, { h: 388 });
} };

/* ---------- 15: four patients, three readings ---------- */
const compare = { duration: 8, stages: [[0, 'four patients'], [0.12, 'read calcium'], [0.4, 'read PTH'], [0.66, 'read phosphate'], [0.9, 'four patterns']], render(t) {
  const cols = [['a gland', 'runs on'], ['glands', 'missing'], ['too little', 'vitamin D'], ['kidneys', 'failing']], X = i => 158 + i * 90, rows = [['calcium', 'ca', 158, [1, -1, -1, -1], 0.1], ['PTH', 'pth', 238, [1, -1, 1, 1], 0.38], ['phosphate', 'po4', 318, [-1, 1, -1, 1], 0.64]];
  let b = '';
  cols.forEach(([a, c], i) => { b += (i ? path(`M${X(i) - 45} 16 V360`, C.rule, 1.2) : '') + text(X(i), 82, a, 'xs b') + text(X(i), 102, c, 'xs b'); });
  // the part at fault, small, over each column
  const n1 = neck({ x: X(0) - 240 * 0.38, y: 6, s: 0.38, key: 'cmp1', out: 0, size: [1, 1, 1, 2.6] }), n2 = neck({ x: X(1) - 240 * 0.38, y: 6, s: 0.38, key: 'cmp2', out: 0, size: [0, 0, 0, 0], ghost: 1 });
  b += part('one-gland', n1.svg.replace(/ data-part="[^"]*"/g, '')) + part('no-glands', n2.svg.replace(/ data-part="[^"]*"/g, '')) + part('short-vitamin-d', vitD(X(2), 34, 2.5, 0) + path(`M${X(2) - 20} 54 L${X(2) + 20} 12`, C.red, 3.4)) + part('failing-kidney', kidneySection({ x: X(3) - 2, y: 33, s: 0.3, side: 'right', key: 'cmpk', shrink: 0.6, scar: 0.8 }).svg.replace(/ data-part="[^"]*"/g, ''));
  for (const [label, kind, y, dirs, t0] of rows) {
    b += path(`M14 ${y - 40} H466`, C.rule, 1.2) + part(`row-${kind}`, { ca, pth, po4 }[kind](26, y - 14, 1.5) + start(14, y + 20, label, 'sm b'));
    dirs.forEach((d, i) => { const k = up(t, t0 + i * 0.045, t0 + 0.09 + i * 0.045); if (k > 0.02) b += `<g opacity="${k.toFixed(2)}">${arrow([X(i), y + d * 23], [X(i), y - d * 23], C.blue, 4.5)}</g>`; });
  }
  return svg('A table of four patients and three blood readings, filled in one row at a time. A gland that runs on: calcium up, PTH up, phosphate down. Glands missing: calcium down, PTH down, phosphate up. Too little vitamin D: calcium down, PTH up, phosphate down. Kidneys failing: calcium down, PTH up, phosphate up.', b, { h: 372 });
} };

export const scenes = { blood: bloodForms, glands, sense, bone, kidney: kidneyStep, activate, gut, feedback, calcitonin, phosphate, phpt, hypopara, vitd, ckd, compare };
