// Lesson 22's own drawings, made from the shared art library (/lab/kit/art/) and its palette.
//   head(o)        the head cut down the middle, facing left: brain, brainstem, cerebellum, hypothalamus, pituitary
//   gland(o)       the hypothalamus and pituitary close up: nerve cells that make ADH, the stalk, the back lobe, a capillary
//   wall(o)        the wall of the collecting duct: urine above, two cells, blood below, with ADH, receptors and water channels
//   jar(o)         a jar of fluid with dissolved particles in it: how much there is, and how crowded
//   sodiumScale(o) the blood sodium line with its healthy band and one marker
//   glass(o)       a drinking glass, tilted to pour
// Every function is pure and keyed, so a picture can be drawn again for every frame. No hex here: colours are P entries.
import { f, clamp, lerp, ease, text } from '/lab/kit/draw.js';
import { P, SW, mix, smooth, uid, volumeGradient, cutGradient, spec, sampleAlong, fill } from '/lab/kit/art/core.js';
import { tubuleCellRow } from '/lab/kit/art/kidney.js';
import { peptide, water, species, messenger } from '/lab/kit/art/molecules.js';
import { gpcr } from '/lab/kit/art/cell.js';

const at = (op, body) => op <= 0.02 ? '' : op >= 0.99 ? body : `<g opacity="${f(op)}">${body}</g>`;
export const drop = (x, y, s = 1, op = 1) => at(op, water({ x, y, s, part: false }).svg);
export const adhBead = (x, y, s = 0.8, op = 1, rot = 0) => at(op, peptide({ kind: 'adh', x, y, s, rot, part: false }).svg);
export const adhDot = (x, y, r = 4, op = 1) => at(op, messenger('adh', { x, y, r, part: false }).svg);
export const sodium = (x, y, r = 6, op = 1) => at(op, species('na', { x, y, r, part: false }).svg);

// n things riding a path, phase 0..1, fading in and out at its ends.
export function along(d, n, phase, draw, { fade = 6 } = {}) {
  const q = sampleAlong(d, 80), L = q.length - 1;
  let s = '';
  for (let i = 0; i < n; i++) {
    const u = (((phase + i / n) % 1) + 1) % 1, k = u * L, j = Math.min(L - 1, Math.floor(k)), t = k - j;
    s += draw(lerp(q[j][0], q[j + 1][0], t), lerp(q[j][1], q[j + 1][1], t), Math.min(1, u * fade, (1 - u) * fade), i);
  }
  return s;
}

/* ---------- the head, cut down the middle ---------- */
// Native box 330 x 330, front of the head to the left. at: hypothalamus, pituitary, blood.
const HEAD = 'M330 330 C322 300 322 268 316 244 C338 206 340 150 322 104 C300 46 244 10 178 10 C112 10 62 44 48 96 C42 118 44 132 40 146 C36 160 20 176 18 186 C17 193 25 196 34 197 C37 204 34 209 30 213 C34 217 36 220 33 226 C30 231 34 236 38 239 C36 252 40 262 54 264 C76 266 96 262 108 266 C120 276 122 306 118 330 Z';
const CEREBRUM = [[72, 154], [60, 122], [68, 88], [92, 58], [130, 38], [176, 32], [224, 40], [266, 64], [292, 102], [300, 142], [290, 172], [262, 180], [236, 172], [214, 160], [190, 158], [172, 164], [150, 172], [122, 180], [96, 178]];
const CEREBELLUM = [[222, 188], [238, 178], [262, 182], [284, 188], [292, 206], [282, 226], [258, 236], [234, 230], [220, 214]];
const STEM = 'M186 148 C186 160 178 168 172 178 C164 190 166 210 178 218 C188 226 192 246 194 330 L220 330 C220 280 218 246 220 224 C224 206 222 188 216 172 C212 162 210 154 208 146 Z';
const FOLDS = ['M84 160 C92 148 86 136 96 128', 'M80 118 C92 120 96 108 108 108', 'M100 74 C104 86 118 84 120 96', 'M140 46 C136 58 150 64 146 76', 'M180 38 C174 50 188 58 182 70', 'M220 46 C212 56 224 66 216 76', 'M256 66 C244 72 250 86 238 92', 'M282 100 C268 100 268 114 254 116', 'M292 138 C278 132 270 144 256 140', 'M270 168 C264 158 250 160 244 150', 'M112 172 C118 160 132 164 138 154'];
export function head({ x = 0, y = 0, s = 1, key = 'hd', lit = 0, skin = true } = {}) {
  const id = uid('adh-cut', key), G = P.grey, W = P.whiteMatter, w = t => f(SW[t] / s);
  const hypo = smooth([[142, 148], [156, 142], [172, 146], [178, 158], [170, 168], [158, 171], [146, 164]], { closed: true });
  const body = `<defs>${cutGradient(id, [178, 110], 150, G.hi, mix(G.base, G.lo, 0.25))}</defs>`
    + (skin ? `<path d="${HEAD}" fill="${P.epidermis.hi}" stroke="${P.epidermis.line}" stroke-width="${w('outline')}" stroke-linejoin="round"/>` : '')
    + `<g data-part="brain"><path d="${STEM}" fill="${W.base}" stroke="${W.line}" stroke-width="${w('outline')}"/>`
    + `<path d="${smooth(CEREBELLUM, { closed: true })}" fill="${mix(G.base, G.lo, 0.35)}" stroke="${G.line}" stroke-width="${w('outline')}"/>`
    + `<path class="ax-d2" d="M224 208 C240 206 256 204 284 206 M246 205 C250 196 258 190 266 188 M250 205 C256 216 262 224 270 228 M236 206 C238 196 240 190 244 184 M238 207 C242 216 244 224 248 231" fill="none" stroke="${W.base}" stroke-width="${f(2.4 / s)}" stroke-linecap="round"/>`
    + `<path d="${smooth(CEREBRUM, { closed: true })}" fill="url(#${id})" stroke="${G.line}" stroke-width="${w('outline')}"/>`
    + `<g class="ax-d2">${FOLDS.map(d => `<path d="${d}" fill="none" stroke="${G.line}" stroke-opacity=".75" stroke-width="${w('internal')}" stroke-linecap="round"/>`).join('')}</g>`
    // the great cable between the halves, the fluid space under it, the thalamus
    + `<path d="M122 140 C108 136 106 116 122 108 C152 92 208 92 238 114 C250 124 252 138 244 142 C238 140 236 130 224 122 C198 106 156 106 134 120 C126 126 130 134 122 140 Z" fill="${W.base}" stroke="${W.line}" stroke-width="${w('internal')}"/>`
    + `<ellipse cx="190" cy="136" rx="30" ry="17" fill="${mix(G.base, G.lo, 0.3)}" stroke="${G.line}" stroke-width="${w('internal')}"/></g>`
    + `<g data-part="hypothalamus"><path d="${hypo}" fill="${lit > 0 ? mix(mix(G.base, G.lo, 0.6), P.ui.blue, 0.75 * clamp(lit, 0, 1)) : mix(G.base, G.lo, 0.6)}" stroke="${lit > 0.5 ? P.ui.blue : G.line}" stroke-width="${f((lit > 0.5 ? 2 : 1.1) / s)}"/></g>`
    + `<g data-part="pituitary"><path d="M156 170 C155 178 153 182 152 188" fill="none" stroke="${P.pitPosterior.line}" stroke-width="7"/><path d="M156 169 C155 178 153 182 152 189" fill="none" stroke="${P.pitPosterior.base}" stroke-width="5"/>`
    + `<ellipse cx="143" cy="197" rx="11" ry="9" fill="${P.pitAnterior.base}" stroke="${P.pitAnterior.line}" stroke-width="${w('internal')}"/><ellipse cx="156" cy="197" rx="7.500" ry="8.500" fill="${P.pitPosterior.base}" stroke="${P.pitPosterior.line}" stroke-width="${w('internal')}"/></g>`;
  const m = ([a, b]) => [x + a * s, y + b * s];
  return { svg: `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})">${body}</g>`, at: { hypothalamus: m([160, 157]), pituitary: m([151, 197]), cortex: m([180, 60]) } };
}

/* ---------- the hypothalamus and pituitary, close up ---------- */
// Native box 330 x 340, front to the left. out 0..1: how much ADH leaves; made 0..1: how much is made in the cells;
// ghost 0..1: dashed rings where ADH is missing;
// phase moves the ADH down the nerves and into the blood. at: cell, stalk, back, front, blood, bloodOut.
const FLOOR = 'M10 14 C60 4 250 4 322 14 L322 78 C300 104 262 112 232 118 C212 122 206 136 204 150 L168 150 C166 134 160 124 142 118 C96 110 44 100 10 74 Z';
const NEURONS = [
  { c: [122, 60], d: 'M130 72 C150 92 172 110 178 146 C184 190 200 222 222 246' },
  { c: [186, 48], d: 'M186 62 C184 92 186 116 188 148 C192 190 212 216 240 236' },
  { c: [248, 60], d: 'M240 72 C222 92 202 112 198 148 C200 186 222 212 246 262' },
];
const BACK = [[204, 214], [226, 204], [252, 206], [270, 226], [272, 256], [258, 282], [234, 290], [214, 280], [204, 258], [200, 236]];
const FRONT = [[88, 238], [104, 214], [134, 204], [168, 206], [192, 214], [202, 236], [204, 262], [192, 284], [164, 296], [126, 294], [98, 278], [86, 258]];
const VEIN = 'M300 110 C288 150 306 190 304 236 C302 276 290 302 292 336';
export function gland({ x = 0, y = 0, s = 1, key = 'gl', out = 1, made = 1, phase = 0, cells = true, ghost = 0, lit = 0 } = {}) {
  const id = n => uid(`adh-${n}`, key), G = P.grey, ap = P.pitAnterior, pp = P.pitPosterior, w = t => f(SW[t] / s);
  const backD = smooth(BACK, { closed: true }), frontD = smooth(FRONT, { closed: true });
  const vesselW = 26;
  let o = `<defs>${cutGradient(id('floor'), [166, 40], 200, G.hi, G.base)}${volumeGradient(id('ant'), 'pitAnterior', [86, 204, 118, 92])}${volumeGradient(id('post'), 'pitPosterior', [200, 204, 72, 86])}</defs>`
    // the capillary behind the gland
    + `<g data-part="capillary"><path d="${VEIN}" fill="none" stroke="${P.capillary.line}" stroke-width="${vesselW + 6}"/><path d="${VEIN}" fill="none" stroke="${P.capillary.base}" stroke-width="${vesselW + 3}"/><path d="${VEIN}" fill="none" stroke="${P.plasma.base}" stroke-width="${vesselW}"/></g>`
    + `<g data-part="hypothalamus"><path d="${FLOOR}" fill="url(#${id('floor')})" stroke="${lit ? P.ui.blue : G.line}" stroke-width="${w('outline')}" stroke-linejoin="round"/></g>`
    // the stalk runs into the back lobe: one piece of nerve tissue
    + `<g data-part="back-lobe"><path d="M168 148 C168 176 186 200 200 222 L236 210 C216 194 206 176 204 148 Z" fill="${pp.base}" stroke="${pp.line}" stroke-width="${w('outline')}"/><path d="${backD}" fill="url(#${id('post')})" stroke="${pp.line}" stroke-width="${w('outline')}"/><path d="M200 222 L236 210 L240 226 L206 236 Z" fill="${pp.base}"/></g>`
    + `<g data-part="front-lobe"><path d="${frontD}" fill="url(#${id('ant')})" stroke="${ap.line}" stroke-width="${w('outline')}"/>${spec(124, 226, 18, 9, -15)}</g>`;
  if (cells) for (const n of NEURONS) {
    const [cx, cy] = n.c, C = P.nerve;
    o += `<path d="${n.d}" fill="none" stroke="${C.line}" stroke-width="7" stroke-linecap="round"/><path d="${n.d}" fill="none" stroke="${C.base}" stroke-width="4.600" stroke-linecap="round"/>`
      + `<path d="${smooth([[cx - 22, cy - 6], [cx - 10, cy - 18], [cx + 8, cy - 19], [cx + 22, cy - 8], [cx + 18, cy + 8], [cx + 4, cy + 17], [cx - 14, cy + 13]], { closed: true })}" fill="${C.base}" stroke="${C.line}" stroke-width="${w('outline')}"/>`
      + `<circle cx="${cx}" cy="${cy - 3}" r="7.500" fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width="${w('internal')}"/>`;
  }
  // ADH: packed in the cells, riding down the nerves, waiting in the back lobe, leaving into the blood
  let a = '';
  if (cells && made > 0.02) NEURONS.forEach((n, i) => {
    [[-14, 3], [12, -8], [10, 7]].forEach(([dx, dy], j) => { a += adhDot(n.c[0] + dx, n.c[1] + dy, 3.6, clamp(made * 3 - j, 0, 1)); });
    a += along(n.d, 4, phase + i * 0.31, (px, py, op, j) => adhDot(px, py, 3.6, op * clamp(made * 4 - j, 0, 1)));
  });
  [[222, 246], [240, 236], [246, 262], [228, 266], [254, 246], [236, 278], [216, 230], [258, 268]].forEach(([px, py], i) => { a += adhDot(px, py, 4, clamp(made * 8 - i, 0, 1)); });
  const RELEASE = ['M262 228 C276 226 290 236 303 262', 'M266 252 C278 254 290 268 296 296', 'M258 276 C272 282 284 296 292 326'];
  RELEASE.forEach((d, i) => { a += along(d, 3, phase + i * 0.37, (px, py, op, j) => adhDot(px, py, 4.2, op * clamp(out * 3 - j, 0, 1))); });
  // where ADH usually rides in the blood, dashed, once it is missing
  if (ghost > 0.02) a += `<g opacity="${f(ghost)}">${[[303, 190], [298, 214], [307, 240], [297, 262], [302, 288], [294, 312]].map(([px, py]) => `<circle cx="${px}" cy="${py}" r="5" fill="none" stroke="${P.ui.muted}" stroke-width="1.900" stroke-dasharray="3 2.600"/>`).join('')}</g>`;
  o += `<g data-part="adh">${a}</g>`;
  const m = ([p, q]) => [x + p * s, y + q * s];
  return { svg: `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})">${o}</g>`,
    at: { cell: m([122, 60]), cellR: m([248, 60]), stalk: m([186, 170]), back: m([236, 250]), front: m([130, 262]), blood: m([298, 160]), bloodOut: m([293, 306]), outline: backD } };
}

/* ---------- the wall of the collecting duct ---------- */
// A water channel: two hourglass halves around a pore, upright in a membrane. s 1 is 26 x 26.
const half = sg => `M${f(-13 * sg)} -13 L${f(-5.2 * sg)} -13 L${f(-1.8 * sg)} 0 L${f(-5.2 * sg)} 13 L${f(-13 * sg)} 13 Z`;
export const aquaporin = (x, y, s = 1, op = 1, rot = 0) => at(op, `<g transform="translate(${f(x)} ${f(y)})${rot ? ` rotate(${f(rot)})` : ''} scale(${f(s)})">${[1, -1].map(sg => `<path d="${half(sg)}" fill="${fill('protein2')}" stroke="${P.protein2.line}" stroke-width="${f(1.3 / s)}" stroke-linejoin="round"/>`).join('')}</g>`);
// The bubble a channel waits in, inside the cell.
const bubble = (x, y, r, op) => at(op, `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${P.bilayerCore.base}" stroke="${P.bilayerCore.line}" stroke-width="1.8"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r - 4)}" fill="${P.tubuleCd.hi}" stroke="${P.bilayerCore.line}" stroke-width="1.1"/>`);
/* wall({ y, h, s, adh 0..1 (hormone in the blood), dock 0..1 (receptors holding it), ins 0..1 (channels in the membrane),
   ghostIns 0..1 (where they normally sit, dashed), flow 0..1 (water crossing), block 0..1 (the signal cut inside the cell),
   phase }) Two cells, urine above and blood below. at: urine, blood, channel, bubble, receptor, hormone, lumenY, bloodY. */
export function wall({ x = 12, y = 12, w = 456, h = 320, s = 1.7, key = 'w', adh = 0.5, dock = adh, ins = 0.5, ghostIns = null, flow = ins, block = 0, phase = 0, n = 6, receptors = true } = {}) {
  const V = h / s, a = Math.min(34, V * 0.2) * s, capH = Math.min(36, V * 0.2) * s, bm = h - capH - 22 * s, cw = w / 2;
  const row = tubuleCellRow({ x, y, w, h, s, n: 2, segment: 'principal', apical: [], basolateral: [{ kind: 'aqp', cell: 0, at: 0.76 }, { kind: 'aqp', cell: 1, at: 0.76 }], ions: false, phase: 0, key, parts: { lumen: 'urine', capillary: 'blood', epithelium: 'duct-cell' } });
  const gs = s / 1.7, memY = u => y + a - 4 * s * Math.sin(Math.PI * ((u % cw) / cw));
  const per = n / 2, slots = Array.from({ length: n }, (_, i) => { const c = Math.floor(i / per), j = i % per; return x + c * cw + cw * (j + 0.75) / (per + 0.5); });
  const order = [1, 4, 0, 5, 2, 3, 6, 7].filter(i => i < n);
  let ch = '', gh = '', wat = '';
  slots.forEach((sx, i) => {
    const k = clamp(ins * n - order.indexOf(i), 0, 1), my = memY(sx - x), deep = my + (58 + (i % 2) * 16) * gs;
    const rise = ease.inOut(clamp(k / 0.75, 0, 1)), set = clamp((k - 0.75) / 0.25, 0, 1), cy = lerp(deep, my + 14 * gs, rise);
    ch += `<g data-slot="${i}">${bubble(sx, lerp(cy, my, set), 19 * gs, 1 - set)}${aquaporin(sx, lerp(cy, my, set), lerp(0.62, 1, set) * gs)}</g>`;
    if (ghostIns != null && order.indexOf(i) < Math.round(ghostIns * n) && k < 0.6) gh += `<rect x="${f(sx - 14 * gs)}" y="${f(my - 15 * gs)}" width="${f(28 * gs)}" height="${f(30 * gs)}" rx="4" fill="none" stroke="${P.ui.muted}" stroke-width="1.800" stroke-dasharray="5 4"/>`;
    // water: from the urine, through this channel, across the cell to the blood
    if (flow > 0.02 && set > 0.5) {
      const c = Math.floor(i / per), out = x + c * cw + cw * 0.76, d = `M${f(sx)} ${f(y + 10 * gs)} L${f(sx)} ${f(my + 26 * gs)} C${f(sx)} ${f(y + bm * 0.62)} ${f(out)} ${f(y + bm * 0.6)} ${f(out)} ${f(y + bm - 14 * gs)} L${f(out)} ${f(y + h - 16 * gs)}`;
      wat += along(d, 3, phase + i * 0.29, (px, py, op, j) => drop(px, py, 1.25 * gs, op * clamp(flow * 3 - j * 0.5, 0, 1)));
    }
  });
  // receptors on the blood side, and the hormone in the blood
  const recX = [x + cw * 0.3, x + cw * 1.3], recY = y + bm, bloodY = y + h - capH / 2;
  let rec = '', docked = '';
  if (receptors) recX.forEach((rx, i) => {
    rec += gpcr({ x: rx, y: recY, s: 0.72 * gs, rot: 180, key: `${key}-r${i}`, parts: { gprotein: 'receptor' } }).svg;
    docked += adhBead(rx + 1, lerp(bloodY, recY + 19 * gs, ease.inOut(clamp(dock * 2 - i * 0.25, 0, 1))), 0.95 * gs, clamp(dock * 2.5 - i * 0.5, 0, 1), -20);
  });
  let horm = '';
  const free = Math.round(clamp(adh, 0, 1.4) * 8);
  for (let i = 0; i < 11; i++) {
    const op = clamp(adh * 8 - i, 0, 1); if (op <= 0.02) continue;
    const u = ((i * 0.618 + 0.09 + phase * 0.12) % 1), px = x + 18 + u * (w - 36);
    horm += adhBead(px, bloodY + (i % 2 ? 8 : -7) * gs, 0.85 * gs, op * Math.min(1, u * 14, (1 - u) * 14), (i * 47) % 60 - 30);
  }
  let blk = '';
  if (block > 0.02) recX.forEach(rx => { const bx = rx, by = recY - 38 * gs, r = 10 * gs; blk += `<g opacity="${f(block)}"><path d="M${f(bx - r)} ${f(by - r)} L${f(bx + r)} ${f(by + r)} M${f(bx + r)} ${f(by - r)} L${f(bx - r)} ${f(by + r)}" stroke="${P.ui.white}" stroke-width="8" stroke-linecap="round"/><path d="M${f(bx - r)} ${f(by - r)} L${f(bx + r)} ${f(by + r)} M${f(bx + r)} ${f(by - r)} L${f(bx - r)} ${f(by + r)}" stroke="${P.ui.red}" stroke-width="4" stroke-linecap="round"/></g>`; });
  const first = order[0];
  return { svg: `${row.svg}${rec}<g data-part="aquaporin">${ch}${gh}</g><g data-part="adh">${docked}${horm}</g><g data-part="water">${wat}</g>${blk}`,
    at: { urine: [x + 14, y + a * 0.5], blood: [x + 14, bloodY], channel: [slots[first], memY(slots[first] - x)], channelR: [slots[n - 1], memY(slots[n - 1] - x)], receptor: [recX[0], recY], receptorR: [recX[1], recY], bloodY, memY: y + a, bm: recY, slots, free } };
}

/* ---------- a jar of fluid ---------- */
// level 0..1 of its height; ghost: the usual level, dashed; tint: the fluid's colour; bits: how many particles;
// kind: 'na' (sodium) or 'waste' (what the urine carries out); part and bitsPart name the two for the captions. The particles keep their number as the level moves.
export function jar({ x, y, w = 110, h = 190, level = 0.6, ghost = null, tint = P.plasma.base, edge = P.plasma.line, bits = 12, kind = 'na', r = 6, key = 'j', part = 'plasma', bitsPart = 'solute' }) {
  const lv = clamp(level, 0, 1), top = y + h - 6 - lv * (h - 22), wl = x + 4, wr = x + w - 4, bottom = y + h - 4;
  const glass = `M${f(x + 2)} ${f(y)} L${f(x + 2)} ${f(y + h - 16)} Q${f(x + 2)} ${f(y + h)} ${f(x + 18)} ${f(y + h)} L${f(x + w - 18)} ${f(y + h)} Q${f(x + w - 2)} ${f(y + h)} ${f(x + w - 2)} ${f(y + h - 16)} L${f(x + w - 2)} ${f(y)}`;
  const clip = uid('adh-jar', key);
  const fluid = `<clipPath id="${clip}"><path d="${glass} Z"/></clipPath><g clip-path="url(#${clip})"><rect x="${f(x)}" y="${f(top)}" width="${f(w)}" height="${f(bottom - top + 6)}" fill="${tint}"/><ellipse cx="${f(x + w / 2)}" cy="${f(top)}" rx="${f(w / 2 - 2)}" ry="4.500" fill="${mix(tint, P.ui.white, 0.45)}" stroke="${edge}" stroke-width="1.1"/></g>`;
  // the particles sit on a loose grid, so they crowd evenly as the level drops
  const cols = Math.max(2, Math.round(w / 30)), rows = Math.ceil(bits / cols);
  let dots = '';
  const spots = [];
  for (let i = 0; i < bits; i++) {
    const c = i % cols, q = Math.floor(i / cols), jx = Math.sin(i * 12.9) * 0.2, jy = Math.sin(i * 7.7 + 1) * 0.22;
    const px = lerp(wl + r + 3, wr - r - 3, clamp((c + 0.5 + jx + (q % 2 ? 0.12 : -0.12)) / cols, 0, 1)), py = lerp(top + r + 6, bottom - r - 2, clamp((q + 0.5 + jy) / rows, 0, 1));
    spots.push([px, py]);
    dots += kind === 'na' ? sodium(px, py, r) : `<circle cx="${f(px)}" cy="${f(py)}" r="${f(r * 0.72)}" fill="${P.fibrin.line}" stroke="${mix(P.fibrin.line, P.ui.ink, 0.45)}" stroke-width="1"/>`;
  }
  const gy = ghost == null ? null : y + h - 6 - ghost * (h - 22);
  return { svg: `<g data-part="${part}">${fluid}</g><g data-part="${bitsPart}">${dots}</g><path d="${glass}" fill="none" stroke="${P.ui.ghost}" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/><path d="M${f(x - 4)} ${f(y)} H${f(x + w + 4)}" stroke="${P.ui.ghost}" stroke-width="3" stroke-linecap="round"/><path class="ax-d2" d="M${f(x + 11)} ${f(y + 12)} V${f(y + h - 26)}" stroke="${P.ui.white}" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/>`
    + (gy == null || Math.abs(gy - top) < 5 ? '' : `<path d="M${f(x - 10)} ${f(gy)} H${f(x + w + 10)}" stroke="${P.ui.muted}" stroke-width="2" stroke-dasharray="6 5" stroke-linecap="round"/>`),
    at: { spots, top, ghost: gy, cx: x + w / 2, bottom: y + h, right: x + w, left: x } };
}
// Urine goes from pale and watery (0) to deep and concentrated (1).
export const urineTint = k => mix(P.space.filtrate, P.cortisol.base, 0.08 + 0.72 * clamp(k, 0, 1));

/* ---------- a glass of water ---------- */
// Anchor: the lip that pours. tilt in degrees (0 upright, positive tips toward the right); level 0..1.
export function glass({ x, y, s = 1, tilt = 0, level = 0.7, key = 'g' }) {
  const id = uid('adh-glass', key), a = tilt * Math.PI / 180, wh = 74 * (1 - level);
  const shell = 'M-50 0 L-42 74 L-8 74 L0 0';
  // the water's surface stays flat while the glass tips
  const c = [-25, wh], u = [Math.cos(-a), Math.sin(-a)], n = [-u[1], u[0]], p = k => [c[0] + u[0] * k, c[1] + u[1] * k], q = k => [p(k)[0] + n[0] * 120, p(k)[1] + n[1] * 120];
  const pt = z => `${f(z[0])} ${f(z[1])}`;
  return `<g data-part="glass" transform="translate(${f(x)} ${f(y)}) rotate(${f(tilt)}) scale(${f(s)})"><clipPath id="${id}"><path d="${shell} Z"/></clipPath><path d="${shell} Z" fill="${P.ui.white}" fill-opacity=".7"/><g clip-path="url(#${id})"><path d="M${pt(p(-90))} L${pt(p(90))} L${pt(q(90))} L${pt(q(-90))} Z" fill="${mix(P.water.base, P.ui.white, 0.35)}"/><path d="M${pt(p(-90))} L${pt(p(90))}" stroke="${P.water.line}" stroke-width="1.500"/></g><path d="${shell}" fill="none" stroke="${P.ui.muted}" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round"/></g>`;
}

/* ---------- blood sodium ---------- */
// The healthy band is a cited range: app.js reads it from clinical-values.json and hands it over before anything is drawn.
export const BAND = { lo: null, hi: null };
// v is in the band's own unit, drawn on a line from 120 to 160; ghost: where it started; words: the change, in blue.
export function sodiumScale({ x = 40, y, w = 400, v = 141, ghost = null, words = '', label = 'blood sodium' }) {
  const X = n => x + (n - 120) / 40 * w, mark = X(clamp(v, 121, 159)), { lo, hi } = BAND, from = ghost == null ? mark : X(ghost), gap = mark - from;
  return `<g data-part="sodium-scale">${text(x, y - 20, label, 'sm b', 'start')}${words ? text(x + w, y - 20, words, 'sm b blue', 'end') : ''}`
    + (lo == null ? '' : `<rect x="${f(X(lo))}" y="${f(y - 9)}" width="${f(X(hi) - X(lo))}" height="18" rx="3" fill="${P.ui.green}" fill-opacity=".2"/>`)
    + `<path d="M${f(x)} ${f(y)} H${f(x + w)}" stroke="${P.ui.ink}" stroke-width="2" stroke-linecap="round"/>`
    + (lo == null ? '' : [lo, hi].map(n => `<path d="M${f(X(n))} ${f(y - 9)} V${f(y + 9)}" stroke="${P.ui.green}" stroke-width="2"/>`).join('') + text((X(lo) + X(hi)) / 2, y + 28, 'healthy', 'xs green'))
    + text(x, y + 28, 'low', 'xs muted', 'start') + text(x + w, y + 28, 'high', 'xs muted', 'end')
    + (Math.abs(gap) > 12 ? `<circle cx="${f(from)}" cy="${f(y)}" r="9" fill="${P.ui.white}" stroke="${P.ui.muted}" stroke-width="1.800" stroke-dasharray="4 3"/>` : '')
    + (Math.abs(gap) > 34 ? `<path d="M${f(from + Math.sign(gap) * 11)} ${f(y)} H${f(mark - Math.sign(gap) * 13)}" stroke="${P.ui.blue}" stroke-width="4"/>` : '')
    + sodium(mark, y, 10) + '</g>';
}
