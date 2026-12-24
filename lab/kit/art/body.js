// The body from the front, and the simple organs the rest of the library does not draw: brain, thyroid, liver,
// stomach, pancreas, bladder and a torso to put them in. bodyFigure() is the course's index plate (/lab/): the
// Lab's own heart, lungs, kidneys and cell in their places, with a named point for every place a lesson can teach.
//
// Expected behaviour:
//   - Every organ is an Art { svg, box, at, outline } with the common options { x, y, s, rot, flip, parts, key }
//     and one or two leaf parts, no text and no hex of its own (docs/LIBRARY-API.md, section 0).
//   - Organs are front views, the reader's left being the body's right: the liver sits at the reader's left, the
//     stomach and the heart's apex at the reader's right.
//   - bodyFigure() draws on a 1000 x 800 plate. at holds one point per PLACES entry, inside the thing it names.
//   - PLACES is the one list of places: the course page's labels, the syllabus's "place" values and the gate's
//     check of them all read it (tools/lab-atlas.mjs writes it out as lab/kit/atlas/body.json).
import { P, SW, D2, f, pt, mix, uid, artOf, placer, partAttr, smooth, blob, volumeGradient, spec, tube, magnifier } from './core.js';
import { heartExterior } from './heart.js';
import { lungsFrontal } from './lung.js';
import { kidneySection } from './kidney.js';
import { cellBody } from './cell.js';

// One closed organ: a shaded body, its outline, and what is drawn on it.
function organ({ d, mat, box, name, at = {}, over = '', under = '' }, opts = {}) {
  const { parts = {}, key } = opts, id = uid(name, key), m = placer(opts), c = P[mat];
  const svg = `<g ${partAttr(parts, name)}>${under}${volumeGradient(id, mat, box)}<path d="${d}" fill="url(#${id})" stroke="${c.line}" stroke-width="${f(SW.outline / m.s)}" stroke-linejoin="round"/>${over}</g>`;
  return artOf(m.identity ? svg : m.wrap(svg), m.boxOf(box), Object.fromEntries(Object.entries({ centre: [box[0] + box[2] / 2, box[1] + box[3] / 2], ...at }).map(([k, p]) => [k, m.map(p)])), () => m.mapD(d));
}
const fine = (d, mat, s = 1, w = SW.internal, extra = '') => `<path d="${d}" fill="none" stroke="${P[mat].line}" stroke-width="${f(w / s)}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
const mirror = pts => pts.map(([x, y]) => [-x, y]);

/** The brain from the front, on its stem, with the pituitary hanging below it. Box 100 x 96, anchor the top centre.
 *  Parts: brain, brainstem, pituitary. at: cortex, stem, pituitary. */
export function brain(opts = {}) {
  const { parts = {}, s = 1 } = opts, m = placer(opts), id = uid('brain', opts.key), w = t => f(SW[t] / s);
  const half = [[0, 2], [17, 0], [34, 8], [45, 24], [49, 42], [45, 57], [34, 65], [21, 63], [10, 58], [0, 57]];
  const lobe = smooth([...half, ...mirror(half.slice(1, -1)).reverse()], { closed: true });
  const folds = ['M6 11C13 17 20 8 27 16', 'M33 12C30 20 40 25 37 32', 'M7 24C15 20 20 31 28 25', 'M6 37C14 33 19 43 27 38C33 34 38 42 46 40', 'M9 49C16 45 23 53 30 48C35 45 39 50 42 54'];
  const stem = 'M-12 54C-13 68 -8 76 -7 96L7 96C8 76 13 68 12 54Z';
  const svg = `<g ${partAttr(parts, 'brainstem')}><path d="${stem}" fill="${P.whiteMatter.base}" stroke="${P.whiteMatter.line}" stroke-width="${w('outline')}" stroke-linejoin="round"/></g>`
    + `<g ${partAttr(parts, 'brain')}>${volumeGradient(id, 'grey', [-50, 0, 100, 68])}<path d="${lobe}" fill="url(#${id})" stroke="${P.grey.line}" stroke-width="${w('outline')}"/>`
    + `<path d="M0 3C-1.500 24 1.500 40 0 56" fill="none" stroke="${P.grey.line}" stroke-width="${w('outline')}" stroke-linecap="round"/>`
    + `<g class="${D2}">${folds.map(d => fine(d, 'grey', s) + `<g transform="scale(-1 1)">${fine(d, 'grey', s)}</g>`).join('')}</g></g>`
    + `<g ${partAttr(parts, 'pituitary')}><ellipse cx="0" cy="72" rx="5.500" ry="4.500" fill="${P.pitAnterior.base}" stroke="${P.pitAnterior.line}" stroke-width="${w('internal')}"/></g>`;
  const at = { cortex: [30, 22], stem: [0, 88], pituitary: [0, 73] };
  return artOf(m.identity ? svg : m.wrap(svg), m.boxOf([-50, 0, 100, 96]), Object.fromEntries(Object.entries(at).map(([k, p]) => [k, m.map(p)])), () => m.mapD(lobe));
}

/** The thyroid from the front: two lobes joined across the windpipe. Box 56 x 46, anchor the middle of the isthmus.
 *  parathyroids: true shows the four small glands that lie behind it, as rings. Parts: thyroid, parathyroid.
 *  at: lobe (reader's right), isthmus, parathyroid (reader's left, lower). */
export function thyroid(opts = {}) {
  const { parts = {}, s = 1, parathyroids = false } = opts, m = placer(opts), id = uid('thyroid', opts.key);
  const half = [[0, -5], [8, -6], [12, -18], [20, -26], [27, -14], [26, 4], [20, 17], [12, 18], [8, 7], [0, 5]];
  const d = smooth([...half, ...mirror(half.slice(1, -1)).reverse()], { closed: true });
  const glands = [[18, -13], [18, 9], [-18, -13], [-18, 9]];
  const svg = `<g ${partAttr(parts, 'thyroid')}>${volumeGradient(id, 'thyroid', [-28, -27, 56, 46])}<path d="${d}" fill="url(#${id})" stroke="${P.thyroid.line}" stroke-width="${f(SW.outline / s)}" stroke-linejoin="round"/>${spec(-18, -12, 3, 6, 12)}</g>`
    + (parathyroids ? `<g ${partAttr(parts, 'parathyroid')}>${glands.map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="3.600" ry="4.400" fill="${P.parathyroid.base}" stroke="${P.parathyroid.line}" stroke-width="${f(SW.internal / s)}"/>`).join('')}</g>` : '');
  const at = { lobe: [20, -4], isthmus: [0, 0], parathyroid: [-18, 9] };
  return artOf(m.identity ? svg : m.wrap(svg), m.boxOf([-28, -27, 56, 46]), Object.fromEntries(Object.entries(at).map(([k, p]) => [k, m.map(p)])), () => m.mapD(d));
}

/** The liver from the front: the large right lobe at the reader's left, the thin left lobe crossing the midline.
 *  Box 170 x 96, anchor the top of the notch between the lobes. Parts: liver. at: right-lobe, left-lobe. */
export const liver = (opts = {}) => organ({
  name: 'liver', mat: 'liver', box: [-104, -12, 170, 96],
  d: smooth([[0, 0], [-26, -9], [-58, -11], [-86, 2], [-102, 28], [-102, 58], [-92, 80], [-70, 78], [-44, 63], [-16, 50], [12, 38], [40, 24], [64, 8], [58, -1], [32, -3]], { closed: true }),
  at: { 'right-lobe': [-66, 30], 'left-lobe': [26, 14] },
  over: fine('M0 1C-3 14 -7 32 -11 47', 'liver', opts.s, SW.internal, ' stroke-opacity=".7"') + spec(-70, 14, 15, 6, -18),
}, opts);

/** The stomach from the front: the dome and body at the reader's right, narrowing to the outlet near the midline.
 *  Box 104 x 122, anchor where the food pipe enters. Parts: stomach. at: body, outlet, dome. */
export const stomach = (opts = {}) => organ({
  name: 'stomach', mat: 'mucosa', box: [-44, -26, 104, 122],
  d: `M-7 -26C-6 -12 -6 -4 -4 2C2 -16 26 -28 43 -14C60 0 60 30 50 54C40 80 14 96 -10 92C-24 90 -34 86 -44 86L-44 70C-32 70 -20 72 -11 68C2 62 5 48 0 34C-5 22 -16 12 -17 0C-17 -8 -17 -16 -17 -26Z`,
  at: { body: [30, 34], outlet: [-36, 78], dome: [30, -6] },
  over: `<g class="${D2}">${fine('M20 -8C32 8 34 32 24 52', 'mucosa', opts.s, SW.internal, ' stroke-opacity=".55"')}${fine('M34 -4C46 12 45 36 34 56', 'mucosa', opts.s, SW.internal, ' stroke-opacity=".55"')}</g>` + spec(40, 0, 5, 10, -24),
}, opts);

/** The pancreas from the front: head at the reader's left, tail rising to the right. Box 124 x 46, anchor the neck.
 *  Parts: pancreas. at: head, body, tail. */
export const pancreas = (opts = {}) => organ({
  name: 'pancreas', mat: 'pancreas', box: [-44, -24, 124, 46],
  d: smooth([[-40, -4], [-34, -14], [-18, -15], [0, -9], [22, -12], [44, -19], [66, -24], [79, -18], [74, -8], [54, -2], [30, 5], [8, 8], [-10, 9], [-18, 20], [-32, 20], [-42, 10]], { closed: true }),
  at: { head: [-26, 2], body: [16, -2], tail: [62, -15] },
  over: `<g class="${D2}">${fine('M-26 4C-10 -4 18 0 60 -14', 'pancreas', opts.s)}${[[-14, -9], [2, -4], [20, -8], [36, -10], [52, -16]].map(([x, y]) => fine(`M${x} ${y}q4 4 1 8`, 'pancreas', opts.s, SW.detail)).join('')}</g>`,
}, opts);

/** The bladder from the front. Box 74 x 58, anchor the centre. Parts: bladder. at: wall. */
export const bladder = (opts = {}) => organ({
  name: 'bladder', mat: 'pelvis', box: [-37, -27, 74, 58],
  d: smooth([[0, -26], [22, -21], [35, -4], [29, 14], [9, 25], [4, 31], [-4, 31], [-9, 25], [-29, 14], [-35, -4], [-22, -21]], { closed: true }),
  at: { wall: [18, 0] }, over: spec(-14, -10, 8, 5, -24),
}, opts);

/** A head and trunk to put organs in: a quiet outline with a pale ground, the arms cut across the muscle. Anchor the
 *  crown of the head; 344 wide, and as tall as height. Parts: body, muscle. at: arm, shoulder, flank, thigh, armpit. */
export function torso(opts = {}) {
  const { parts = {}, s = 1, height = 780 } = opts, m = placer(opts), id = uid('torso', opts.key);
  // half of the outline, from the crown down the reader's right
  const right = `M0 0C34 0 52 24 52 58C52 74 50 84 47 94C43 116 26 140 0 142`;
  const neck = 'M31 126C31 146 31 158 36 168C52 184 96 190 126 200C154 210 168 236 171 272C174 316 173 352 171 396';
  const arm = 'M123 396C122 356 121 322 116 296', flank = 'M116 296C112 356 98 396 98 438C98 486 122 532 126 592C128 660 118 720 112 ' + height;
  const inner = `M22 ${height}C20 720 14 664 0 640`;
  const skin = mix(P.dermis.base, P.ui.panel, 0.62), line = mix(P.dermis.line, P.ui.panel, 0.18), w = f(SW.outline / s);
  const seg = d => d.replace(/^M[-\d.]+ [-\d.]+/, '');
  const side = k => `<g${k < 0 ? ' transform="scale(-1 1)"' : ''}><path d="${neck}L123 396${seg(arm)}${seg(flank)}L22 ${height}${seg(inner)}L0 126Z" fill="${skin}"/></g>`;
  const ink = k => `<g${k < 0 ? ' transform="scale(-1 1)"' : ''} fill="none" stroke="${line}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="${neck}"/><path d="${arm}"/><path d="${flank}"/><path d="${inner}"/><path d="M47 62C58 56 58 82 46 88"/><path d="M14 178C34 184 74 188 112 196" stroke-opacity=".45"/></g>`;
  const cut = k => `<g ${partAttr(parts, 'muscle')}${k < 0 ? ' transform="scale(-1 1)"' : ''}><ellipse cx="147" cy="396" rx="24.500" ry="9" fill="${P.dermis.hi}" stroke="${line}" stroke-width="${w}"/><ellipse cx="147" cy="396" rx="20" ry="6.600" fill="${P.skeletal.base}" stroke="${P.skeletal.line}" stroke-width="${f(SW.internal / s)}"/><ellipse cx="147" cy="396" rx="6" ry="2.800" fill="${P.boneCortical.hi}" stroke="${P.boneCortical.line}" stroke-width="${f(SW.internal / s)}"/></g>`;
  const biceps = 'M-152 234C-168 262 -168 330 -152 372C-138 336 -132 268 -152 234Z';
  const head = `${right}${seg('M0 142C-26 140 -43 116 -47 94C-50 84 -52 74 -52 58C-52 24 -34 0 0 0')}Z`;
  const svg = `<g ${partAttr(parts, 'body')}>${side(1)}${side(-1)}<path d="${head}" fill="${skin}" stroke="${line}" stroke-width="${w}"/>${ink(1)}${ink(-1)}</g>`
    + `<g ${partAttr(parts, 'muscle')}>${volumeGradient(id, 'skeletal', [-168, 234, 36, 138])}<path d="${biceps}" fill="url(#${id})" stroke="${P.skeletal.line}" stroke-width="${f(SW.internal / s)}"/><g class="${D2}">${[-159, -152, -145].map((x, i) => fine(`M${-152 + (i - 1) * 2} 246C${x - 2 + i} 280 ${x - 2 + i} 326 ${-152 + (i - 1) * 2} 360`, 'skeletal', s, SW.detail, ' stroke-opacity=".6"')).join('')}</g></g>` + cut(1) + cut(-1);
  const at = { arm: [-152, 344], shoulder: [-128, 214], flank: [112, 556], thigh: [-70, 700], armpit: [-112, 300] };
  return artOf(m.identity ? svg : m.wrap(svg), m.boxOf([-172, 0, 344, height]), Object.fromEntries(Object.entries(at).map(([k, p]) => [k, m.map(p)])), () => m.mapD(head));
}

/* ---------- the index plate ---------- */
// Every place a lesson can teach: its name as the plate prints it, the organ it belongs to on a small screen, and the
// side its label stands on. The order down each side is the order of the points themselves. Round the lens the labels have
// seats of their own: [x, y, 'over' (numbers under the name) or 'beside'].
export const PLACES = Object.freeze({
  brain: { name: 'Brain and pituitary', organ: 'Head', side: 'right' },
  thyroid: { name: 'Thyroid', organ: 'Neck', side: 'right' },
  parathyroid: { name: 'Parathyroids', organ: 'Neck', side: 'left' },
  nerves: { name: 'Nerves', organ: 'Nerves, muscle', side: 'left' },
  muscle: { name: 'Muscle', organ: 'Nerves, muscle', side: 'left' },
  nodes: { name: 'Lymph nodes', organ: 'Lymph nodes', side: 'left' },
  lungs: { name: 'Lungs', organ: 'Lungs', side: 'left' },
  rhythm: { name: 'Heart rhythm', organ: 'Heart', side: 'left' },
  coronary: { name: 'Coronary arteries', organ: 'Heart', side: 'right' },
  valves: { name: 'Heart valves', organ: 'Heart', side: 'right' },
  pump: { name: 'Heart as a pump', organ: 'Heart', side: 'right' },
  stomach: { name: 'Stomach', organ: 'Stomach, pancreas', side: 'right' },
  pancreas: { name: 'Pancreas', organ: 'Stomach, pancreas', side: 'right' },
  liver: { name: 'Liver', organ: 'Liver', side: 'left' },
  adrenal: { name: 'Adrenals', organ: 'Kidneys, adrenals', side: 'left' },
  kidneys: { name: 'Kidneys', organ: 'Kidneys, adrenals', side: 'left' },
  blood: { name: 'Blood', organ: 'Blood, vessels', side: 'left' },
  arteries: { name: 'Arteries', organ: 'Blood, vessels', side: 'left' },
  capillaries: { name: 'Capillaries', organ: 'Blood, vessels', side: 'left' },
  bladder: { name: 'Bladder and prostate', organ: 'Bladder', side: 'left' },
  membrane: { name: 'Cell membrane', organ: 'One cell', side: 'cell', seat: [712, 420, 'over'] },
  nucleus: { name: 'Nucleus', organ: 'One cell', side: 'cell', seat: [882, 592, 'over'] },
  mitochondria: { name: 'Mitochondria', organ: 'One cell', side: 'cell', seat: [882, 512, 'over'] },
  enzymes: { name: 'Enzymes', organ: 'One cell', side: 'cell', seat: [700, 760, 'beside'] },
  cell: { name: 'Whole cell', organ: 'One cell', side: 'cell', seat: [882, 672, 'over'] },
  bacteria: { name: 'Bacteria', organ: 'One cell', side: 'cell', seat: [540, 760, 'beside'] },
});

// The same places by organ, for a screen too narrow for a label to each: a short name and the place its line runs to.
// On paper the order is head to foot, then the vessels and the one cell.
export const ORGANS = Object.freeze({
  Head: 'brain', Neck: 'thyroid', 'Nerves, muscle': 'muscle', Lungs: 'lungs', Heart: 'pump', 'Lymph nodes': 'nodes', Liver: 'liver',
  'Stomach, pancreas': 'stomach', 'Kidneys, adrenals': 'kidneys', 'Blood, vessels': 'arteries', Bladder: 'bladder', 'One cell': 'cell',
});

const X0 = 368, LENS = { x: 748, y: 606, r: 122, from: { x: X0 + 112, y: 560, r: 7 } };

/** The course's index plate, 1000 x 800: the torso with every organ in place and one cell under a lens. at holds a
 *  point for each entry of PLACES; crop is the box of the body alone; lens is the round picture and the small circle it
 *  is seen from, whose two lines the page draws (the small screen puts the lens somewhere else). Options: { key }. */
export function bodyFigure({ key = 'body' } = {}) {
  const K = n => `${key}-${n}`, art = [];
  const add = a => { art.push(a); return a; };
  const body = add(torso({ x: X0, y: 24, height: 776, key: K('torso') }));
  // nerves: from the neck across the shoulder to the arm
  const nerve = (d, w) => `<path d="${d}" fill="none" stroke="${P.nerve.line}" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${P.nerve.base}" stroke-width="${f(w - 1.6)}" stroke-linecap="round"/>`;
  const plexus = `M${X0 - 14} 178C${X0 - 40} 214 ${X0 - 100} 218 ${X0 - 126} 262C${X0 - 136} 300 ${X0 - 134} 350 ${X0 - 138} 412`;
  add(`<g data-part="nerve">${nerve(`M${X0 - 135} 312C${X0 - 142} 316 ${X0 - 146} 322 ${X0 - 150} 332`, 3.4)}${nerve(plexus, 5)}${nerve(`M${X0 - 14} 192C${X0 - 44} 226 ${X0 - 92} 226 ${X0 - 126} 262`, 4)}${nerve(`M${X0 - 14} 206C${X0 - 40} 236 ${X0 - 96} 236 ${X0 - 128} 276`, 4)}</g>`);
  const head = add(brain({ x: X0, y: 40, s: 0.94, key: K('brain') }));
  // the great vessels in front of the spine, to the thighs
  const aorta = `M${X0 + 8} 392L${X0 + 8} 580C${X0 + 8} 610 ${X0 + 44} 640 ${X0 + 62} 700L${X0 + 66} 800`, aortaL = `M${X0 + 8} 576C${X0 + 4} 616 ${X0 - 30} 640 ${X0 - 50} 700L${X0 - 54} 800`;
  const cava = `M${X0 - 9} 392L${X0 - 9} 590C${X0 - 9} 622 ${X0 - 44} 646 ${X0 - 63} 702L${X0 - 67} 800`, cavaL = `M${X0 - 9} 586C${X0 - 6} 624 ${X0 + 30} 642 ${X0 + 49} 700L${X0 + 53} 800`;
  const vein = d => tube(d, { wall: 'vein', lumen: 'deoxy', w: 12, lumenW: 8.4, highlight: false }).svg, artery = d => tube(d, { wall: 'artery', lumen: 'oxy', w: 12, lumenW: 8.4, highlight: false }).svg;
  const small = (d, wall, lumen) => tube(d, { wall, lumen, w: 5, lumenW: 3.2, highlight: false }).svg;
  // The right kidney's artery passes behind the vena cava, the left kidney's vein in front of the aorta.
  add(`<g data-part="artery">${small(`M${X0 - 34} 520.5L${X0 + 3} 520.5`, 'artery', 'oxy')}${small(`M${X0 + 34} 510.5L${X0 + 8} 511`, 'artery', 'oxy')}</g>`);
  add(`<g data-part="vein">${vein(cavaL)}${vein(cava)}${small(`M${X0 - 34} 526.5L${X0 - 12} 526.5`, 'vein', 'deoxy')}</g><g data-part="artery">${artery(aortaL)}${artery(aorta)}</g>`);
  add(`<g data-part="vein">${small(`M${X0 + 34} 516.5L${X0 - 8} 517`, 'vein', 'deoxy')}</g>`);
  add(`<path d="M${X0 + 9.4} 300L${X0 + 9.4} 384" stroke="${P.mucosa.line}" stroke-width="8.600"/><path d="M${X0 + 9.4} 300L${X0 + 9.4} 384" stroke="${P.mucosa.base}" stroke-width="5.400"/>`);
  // capillaries in the thigh: an artery's twig, a net, a vein's twig
  const net = [[-92, 716], [-104, 738], [-108, 762]];
  add(`<g data-part="capillary" fill="none" stroke-linecap="round"><path d="M${X0 - 52} 704C${X0 - 72} 702 ${X0 - 84} 706 ${X0 - 92} 716" stroke="${P.oxy.base}" stroke-width="3"/>${net.map(([dx, y], i) => `<path d="M${X0 - 92} 716C${X0 + dx - 6} ${y - 6} ${X0 + dx - 4} ${y + 10} ${X0 - 88} ${776 - (2 - i) * 2}" stroke="${mix(P.oxy.base, P.deoxy.base, 0.5)}" stroke-width="1.8"/>`).join('')}<path d="M${X0 - 92} 716C${X0 - 84} 736 ${X0 - 84} 756 ${X0 - 88} 776" stroke="${mix(P.oxy.base, P.deoxy.base, 0.5)}" stroke-width="1.800"/><path d="M${X0 - 88} 776C${X0 - 82} 784 ${X0 - 76} 782 ${X0 - 67} 780" stroke="${P.deoxy.base}" stroke-width="3"/></g>`);
  // kidneys with the adrenals on them, their ureters running on to the bladder
  const ur = k => `M${X0 + k * 40} ${k < 0 ? 557 : 547}C${X0 + k * 38} 600 ${X0 + k * 30} 640 ${X0 + k * 20} 662`;
  add(`<g data-part="ureter" fill="none" stroke-linecap="round">${[-1, 1].map(k => `<path d="${ur(k)}" stroke="${P.pelvis.line}" stroke-width="5"/><path d="${ur(k)}" stroke="${P.pelvis.base}" stroke-width="3.200"/>`).join('')}</g>`);
  const kr = add(kidneySection({ x: X0 - 48, y: 528, s: 0.4, side: 'right', adrenal: true, key: K('kr') }));
  add(kidneySection({ x: X0 + 48, y: 518, s: 0.4, side: 'left', adrenal: true, key: K('kl') }));
  const urine = add(bladder({ x: X0, y: 680, s: 0.82, key: K('bladder') }));
  const pan = add(pancreas({ x: X0 + 8, y: 462, s: 0.78, key: K('pancreas') }));
  const sto = add(stomach({ x: X0 + 18, y: 392, s: 0.72, key: K('stomach') }));
  const liv = add(liver({ x: X0 + 2, y: 386, s: 0.86, key: K('liver') }));
  const lun = add(lungsFrontal({ x: X0, y: 196, s: 0.72, key: K('lungs') }));
  const hrt = add(heartExterior({ x: X0 - 34, y: 274, s: 0.5, key: K('heart') }));
  const thy = add(thyroid({ x: X0, y: 214, s: 0.8, parathyroids: true, key: K('thyroid') }));
  // lymph nodes in the armpit
  const nodes = [[-104, 306, 7, 5], [-110, 322, 6, 4.4], [-98, 326, 5.4, 4]];
  add(`<g data-part="lymph-node"><path d="M${X0 - 108} 292C${X0 - 100} 306 ${X0 - 116} 320 ${X0 - 98} 340" fill="none" stroke="${P.lymph.line}" stroke-width="1.500"/>${nodes.map(([x, y, a, b]) => `<ellipse cx="${X0 + x}" cy="${y}" rx="${a}" ry="${b}" fill="${P.lymph.lo}" stroke="${P.lymph.line}" stroke-width="1.400"/>`).join('')}</g>`);
  // one cell, under the lens
  const c = cellBody({ x: LENS.x + 4, y: LENS.y - 6, w: 190, h: 166, membrane: 'bilayer', key: K('cell') });
  const rods = [[-66, 84, -24], [-40, 101, -8]].map(([x, y, a]) => `<rect x="-15" y="-6" width="30" height="12" rx="6" transform="translate(${LENS.x + x} ${LENS.y + y}) rotate(${a})" fill="${P.bacterium.base}" stroke="${P.bacterium.line}" stroke-width="1.750"/>`).join('');
  const inside = `<rect x="${LENS.x - LENS.r}" y="${LENS.y - LENS.r}" width="${2 * LENS.r}" height="${2 * LENS.r}" fill="${P.space.ecf}"/>${c.svg}<g data-part="bacterium">${rods}</g>`;
  add(magnifier({ from: LENS.from, to: LENS, body: inside, id: uid('lens', key), lines: false }));

  const h = hrt.at, L = ([dx, dy]) => [LENS.x + dx, LENS.y + dy];
  const at = {
    brain: head.at.cortex, thyroid: thy.at.lobe, parathyroid: thy.at.parathyroid, nerves: [X0 - 96, 224], muscle: body.at.arm,
    nodes: [X0 - 104, 306], lungs: [lun.at.rul[0], 300], rhythm: h.sa, coronary: [h.coronary[0], h.coronary[1]],
    valves: [h['pulmonary-trunk'][0] - 6, h['pulmonary-trunk'][1] + 18], pump: [h.lv[0] + 6, h.lv[1] + 12],
    stomach: sto.at.body, pancreas: pan.at.tail, liver: liv.at['right-lobe'], adrenal: kr.at.adrenal, kidneys: kr.at['cortex-lateral'],
    blood: [X0 - 9, 604], arteries: [X0 - 49, 690], capillaries: [X0 - 104, 744], bladder: urine.at.wall,
    membrane: L([22, -86]), nucleus: L([24, -12]), mitochondria: L([58, -45]), enzymes: L([-52, 34]), cell: L([42, 54]), bacteria: L([-40, 101]),
  };
  return artOf(art.map(String).join(''), [0, 0, 1000, 800], Object.fromEntries(Object.entries(at).map(([k, p]) => [k, p.map(f)])), () => '', { lens: LENS, crop: [X0 - 176, 14, 352, 786] });
}
