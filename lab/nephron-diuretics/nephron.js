// The Nephron and Diuretics · The Lab · the nephron picture
// One drawing shared by the lesson, Clinical values and Explore freely, drawn on the Lab's illustration
// library (lab/kit/art/): kidney tissue (cortex over a medulla that grows saltier with depth), one
// juxtamedullary nephron from kidney.js walledTubule (renal corpuscle with afferent and efferent
// arterioles, proximal tubule with a brush border, thin limbs, thick ascending limb whose end touches its
// own corpuscle, distal tubule, and a collecting duct shared with other nephrons), the peritubular
// capillary and vasa recta that arise from the efferent arteriole, and transport arrows that run from
// each segment's wall to that blood. Every picture is an SVG string 480 wide and at most 420 tall.
//
// Expected behaviour:
//   - Sizes come from the model (model.js) through vis(): arrow shaft widths, urine bar heights, the blood
//     volume level and how salty the medulla stays (g). Nothing here carries a reference number.
//   - Every anchor (arrow tails and tips, block glyphs, the salt particles' track, label targets) is
//     derived from the geometry GEOM, so moving a segment moves everything that belongs to it.
//   - Hooks kept for the smoke tests and the kit: data-arrow on every arrow (live and ghost), data-bars
//     and data-bars="normal", class="ghost" data-ghost="normal", data-block="<drug>", data-flow,
//     and the data-part names the captions use.
//   - Salt is the Na+ glyph (an amber circle) and water the pale blue drop, as everywhere in the Lab;
//     potassium is the green triangle and its arrow is green. No hex colours here: every colour is a P
//     entry from lab/kit/art/core.js.
import { f, clamp, lerp, text, part } from '/lab/kit/draw.js';
import { P, mix, smooth, samplePath, sampleAlong, tube, leader, textWidth, artGhost, chevron } from '/lab/kit/art/core.js';
import { walledTubule, nephronGeometry } from '/lab/kit/art/kidney.js';
import { ion, water, messenger } from '/lab/kit/art/molecules.js';
import { rbcMark } from '/lab/kit/art/blood.js';

export const SALT = P.na, WATER = P.water, POT = P.k;

/* ---------- Geometry (native units; the nephron is placed at OX, OY) ---------- */
export const OX = 8, OY = 8;
const arcPts = (cx, cy, r, from, to, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
const joinPts = (...ps) => ps.reduce((all, p, i) => all.concat(i ? p.slice(1) : p), []);
export const GEOM = Object.freeze({
  W: 330, H: 388, medullaTop: 204, innerTop: 292,
  glom: [70, 74], capsuleR: 28, vascularPole: [91.45, 56], urinaryPole: [48.55, 92],
  radial: [[7, 204], [7, 0]],
  afferent: [[7, 24], [26, 22], [50, 26], [70, 36], [83, 47], [88, 53]],
  efferent: [[93, 59], [106, 63], [124, 63], [144, 68]],
  pt: [[48.55, 92], [36, 104], [18, 110], [12, 126], [22, 141], [48, 147], [78, 147], [98, 139], [108, 126], [118, 136], [117, 160], [116, 182], [116, 204]],
  desc: [[116, 204], [116, 334]],
  thin: joinPts(arcPts(161, 334, 45, 180, 0, 16), [[206, 334], [206, 292]]),
  tal: [[206, 292], [206, 120], [203, 90], [188, 66], [162, 52], [134, 46], [112, 45], [98, 48]],
  dct: [[98, 48], [91, 39], [94, 25], [112, 15], [146, 11], [190, 12], [234, 18], [270, 32], [294, 56], [304, 86]],
  cd: [[304, 86], [304, 200], [304, 300], [304, 374]],
  cdAbove: [[304, 0], [304, 86]],
  others: [[[330, 30], [318, 34], [304, 44]], [[330, 142], [318, 146], [304, 156]]],
  peritubular: [[144, 68], [151, 100], [149, 140], [140, 172], [120, 188], [88, 193], [54, 193], [22, 189]],
  vasaRecta: [[144, 68], [155, 94], [158, 130], [158, 330], ...arcPts(163, 330, 5, 180, 0, 6).slice(1), [168, 130], [170, 112]],
});
// A second capillary from the same efferent arteriole, past the distal tubule and down beside the
// collecting duct (it is cut at the bottom edge, where it drains on).
const VB = [[144, 68], [170, 84], [206, 80], [236, 72], [256, 86], [262, 120], [262, 200], [262, 384]];
const NG = nephronGeometry(GEOM);
export const ORDER = NG.order;
const at = p => [p[0] + OX, p[1] + OY];
const segD = {}, segPts = {};
for (const k of ORDER) { segD[k] = NG.seg[k]; segPts[k] = samplePath(NG.seg[k], 400).map(at); }
const vesselPts = {
  pc: samplePath(smooth(GEOM.peritubular), 300).map(at),
  vr: samplePath(smooth(GEOM.vasaRecta), 400).map(at),
  vb: samplePath(smooth(VB), 400).map(at),
};
// Where a polyline crosses x (or y): the crossing nearest a hint on the other axis.
const crossX = (pts, x, hint) => pts.filter(p => Math.abs(p[0] - x) < .9).sort((a, b) => Math.abs(a[1] - hint) - Math.abs(b[1] - hint))[0];
const crossY = (pts, y, hint) => pts.filter(p => Math.abs(p[1] - y) < .9).sort((a, b) => Math.abs(a[0] - hint) - Math.abs(b[0] - hint))[0];
const HALF = { pt: 8, desc: 4, thin: 4, tal: 6.75, dct: 6, cd: 9 }, VHALF = { pc: 3.25, vr: 3.5, vb: 3.25 };

export const trackAt = s => at(NG.track(s));
export const SPAN = NG.span;

/* ---------- Transport arrows: from each segment's wall to the blood ---------- */
// kind: salt, water or k. Each arrow is { a: tail, b: tip }; vertical ones by x, horizontal ones by y.
function vArrow(seg, vessel, x, segHint, vesHint, down = true) {
  const s = crossX(segPts[seg], x, segHint), v = crossX(vesselPts[vessel], x, vesHint), g = 1.5;
  return down ? { a: [x, s[1] + HALF[seg] + g], b: [x, v[1] - VHALF[vessel] - g] } : { a: [x, s[1] - HALF[seg] - g], b: [x, v[1] + VHALF[vessel] + g] };
}
function hArrow(seg, vessel, y, segHint, vesHint) {
  const s = crossY(segPts[seg], y, segHint), v = crossY(vesselPts[vessel], y, vesHint), g = 1.5, d = Math.sign(v[0] - s[0]);
  return { a: [s[0] + d * (HALF[seg] + g), y], b: [v[0] - d * (VHALF[vessel] + g), y] };
}
const cdX = GEOM.cd[0][0] + OX, vbX = 262 + OX;
export const ARROWS = {
  ptSalt: { ...vArrow('pt', 'pc', 44, 150, 200), kind: 'salt', seg: 'pt' },
  ptWater: { ...vArrow('pt', 'pc', 84, 150, 200), kind: 'water', seg: 'pt' },
  descWater: { ...hArrow('desc', 'vr', 268, 124, 166), kind: 'water', seg: 'desc' },
  talSalt: { ...hArrow('tal', 'vr', 236, 214, 176), kind: 'salt', seg: 'tal' },
  dctSalt: { ...vArrow('dct', 'vb', 246, 26, 82), kind: 'salt', seg: 'dct' },
  cdSalt: { ...hArrow('cd', 'vb', 234, cdX, vbX), kind: 'salt', seg: 'cd' },
  cdWater: { ...hArrow('cd', 'vb', 330, cdX, vbX), kind: 'water', seg: 'cd' },
  // potassium goes the other way: from the blood side into the duct's lumen
  cdK: { a: [vbX + VHALF.vb + 1.5, 176], b: [cdX - 9 - 6, 176], kind: 'k', seg: 'cd' },
};
export const ALL = Object.keys(ARROWS);
const ARROW_PART = { ptSalt: 'proximal', ptWater: 'proximal', descWater: 'loop', talSalt: 'loop tal carrier', dctSalt: 'distal', cdSalt: 'collecting aldosterone', cdWater: 'collecting adh', cdK: 'potassium' };
const MAT = { salt: SALT, water: WATER, k: POT };
// A block arrow whose shaft is exactly w wide (the model's amount), with a rounded tail and a head of a
// steady size, so a thin arrow still reads as an arrow.
function arrowD(k, w) {
  const { a, b } = ARROWS[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  const hw = w / 2, hl = Math.min(L * .55, 8 + w * .2), hh = Math.max(hw + 3.2, 6.5);
  const P_ = (s, c) => `${f(a[0] + ux * s - uy * c)} ${f(a[1] + uy * s + ux * c)}`;
  const base = L - hl;
  return `M${P_(0, -hw)} L${P_(base, -hw)} L${P_(base, -hh)} L${P_(L, 0)} L${P_(base, hh)} L${P_(base, hw)} L${P_(0, hw)} A${f(hw)} ${f(hw)} 0 0 1 ${P_(0, -hw)} Z`;
}
function arrowShape(k, w, { ghost = false, faded = false } = {}) {
  if (!(w > .3)) return '';
  const d = arrowD(k, w), m = MAT[ARROWS[k].kind];
  if (ghost) return `<g data-arrow="${k}">${artGhost(d)}</g>`;
  return `<path data-arrow="${k}" d="${d}" fill="${m.base}" stroke="${m.line}" stroke-width="1.25" stroke-linejoin="round"${faded ? ' opacity=".32"' : ''}/>`;
}
export const arrows = (v, keys, opt = {}) => keys.map(k => opt.ghost || opt.faded ? arrowShape(k, v[k], opt) : part(ARROW_PART[k], arrowShape(k, v[k], opt))).join('');
export const arrowEnd = k => ARROWS[k].b;
export const arrowMid = k => { const { a, b } = ARROWS[k]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };

/* ---------- Tissue, vessels and the nephron ---------- */
// One lobe of the kidney: a slab of cortex under the capsule, and hanging from it a medullary pyramid that
// tapers to the papilla, where the collecting duct opens. The pyramid's side is drawn; the lobe's right edge
// is the cut. g: how salty the medulla is kept (1 normal; a loop diuretic washes it toward 0).
const LOBE = (() => {
  const L = OX, R = OX + GEOM.W, T = OY, M = OY + GEOM.medullaTop, B = OY + GEOM.H + 2;
  const side = `C132 ${B} 107 372 107 336 V268 C107 238 92 ${M + 4} 58 ${M}`;
  return {
    cortex: `M${L} ${T} H${R} V${M} H${L + 7} Q${L} ${M} ${L} ${M - 7} Z`,
    medulla: `M${R} ${M} V${B} H172 ${side} Z`,
    edge: `M${R} ${B} H172 ${side} H${L + 7} Q${L} ${M} ${L} ${M - 7} V${T}`,
    capsule: `M${L} ${T} H${R}`, border: `M58 ${M} H${R}`, top: M, bottom: B,
  };
})();
function tissue(g = 1) {
  const S = P.space, gg = clamp(g, 0, 1);
  return `<defs><linearGradient id="ax-ndmed" gradientUnits="userSpaceOnUse" x1="0" y1="${LOBE.top}" x2="0" y2="${LOBE.bottom}"><stop offset="0" stop-color="${mix(S.renalCortex, S.renalOuter, .35 + .65 * gg)}"/><stop offset="1" stop-color="${mix(S.renalCortex, S.renalInner, .15 + .85 * gg)}"/></linearGradient></defs>`
    + `<path d="${LOBE.cortex}" fill="${S.renalCortex}"/>`
    + part('medulla', `<path d="${LOBE.medulla}" fill="url(#ax-ndmed)"/>`)
    + `<path d="${LOBE.border}" stroke="${S.renalEdge}" stroke-width="1.1" stroke-dasharray="6 5"/>`
    + `<path d="${LOBE.edge}" fill="none" stroke="${S.renalEdge}" stroke-width="1.5" stroke-linejoin="round"/>`
    + `<path d="${LOBE.capsule}" fill="none" stroke="${mix(S.renalEdge, P.ui.ink, .25)}" stroke-width="3" stroke-linecap="round"/>`;
}
function vesselB(phase = 0) {
  const d = smooth(VB.map(at)), C = P.capillary, lum = mix(P.oxy.base, P.deoxy.base, .3);
  const cells = sampleAlong(d, 26).slice(1, -1).filter((_, i) => (i + Math.floor(((phase % 1) + 1) % 1 * 2)) % 2 === 0)
    .map(([x, y, a]) => rbcMark(x, y, { rx: 1.9, ry: 1.2, angle: a })).join('');
  return `<g data-part="capillary">${tube(d, { wall: C, lumen: { base: lum, lo: mix(lum, P.ui.ink, .3) }, w: 6.5, lumenW: 4, highlight: false, cut: 'end' }).svg}<g class="ax-d2">${cells}</g></g>`;
}
// focus: segment keys taught by the step ('glom' for the corpuscle); the rest dim.
export function base({ g = 1, focus = [], phase = 0 } = {}) {
  const fx = focus.length ? [...focus, 'capillary', 'vasa'] : [];
  const neph = walledTubule({ x: OX, y: OY, geom: GEOM, tissue: false, focus: fx, phase, key: 'nd' });
  return tissue(g) + vesselB(phase) + neph.svg;
}
// Label targets on the drawing (picture coordinates).
export const AT = (() => {
  const n = walledTubule({ x: OX, y: OY, geom: GEOM, tissue: false, key: 'nd-at' }).at;
  const on = (k, s) => { const q = NG.along(k, s); return at([q[0], q[1]]); };
  return { ...n, glomerulus: n.glomerulus, pt: on('pt', .62), desc: on('desc', .45), thin: on('thin', .5), tal: on('tal', .2), dct: on('dct', .62), cd: on('cd', .5), papilla: at(GEOM.cd[GEOM.cd.length - 1]), vb: at([262, 140]) };
})();

/* ---------- Glyphs on the drawing ---------- */
const NA = ion('na', { s: .78, part: false }).svg, NA_BIG = ion('na', { part: false }).svg;
const DROP = water({ s: 1.05, part: false }).svg, DROP_BIG = water({ s: 1.3, part: false }).svg;
const MANNITOL = messenger(P.ui.muted, { r: 4.4, part: false }).svg;
const HCO3 = ion('hco3', { s: .85, part: false }).svg;
const put = (svg, x, y, op = 1) => `<g transform="translate(${f(x)} ${f(y)})"${op < 1 ? ` opacity="${f(op)}"` : ''}>${svg}</g>`;
export const saltIcon = (x, y, big = false, op = 1) => put(big ? NA_BIG : NA, x, y, op);
export const dropIcon = (x, y, big = false, op = 1) => put(big ? DROP_BIG : DROP, x, y, op);

// A carrier (two sage lobes), a channel (lilac subunits round a pore), a water channel (hourglass) and
// the enzyme carbonic anhydrase, small enough to sit on a tubule wall. Lesson-local (section 4.0a).
const lobe = (x, y, w, h, m) => `<rect x="${f(x - w / 2)}" y="${f(y - h / 2)}" width="${f(w)}" height="${f(h)}" rx="${f(Math.min(w, h) / 2.4)}" fill="${m.base}" stroke="${m.line}" stroke-width="1.1"/>`;
export function carrierGlyph(x, y, { rot = 0 } = {}) {
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})">${lobe(-3.3, 0, 6, 13, P.protein)}${lobe(3.3, 0, 6, 13, P.protein)}</g>`;
}
export function channelGlyph(x, y, { rot = 0 } = {}) {
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})">${lobe(-4.6, 0, 4.4, 13, P.protein2)}${lobe(0, -1.2, 3.2, 9, P.protein2)}${lobe(4.6, 0, 4.4, 13, P.protein2)}</g>`;
}
export function aquaporinGlyph(x, y, { rot = 0 } = {}) {
  const m = P.protein2;
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><path d="M-6 -6.5 L-2.4 -6.5 L-1 0 L-2.4 6.5 L-6 6.5 Z M6 -6.5 L2.4 -6.5 L1 0 L2.4 6.5 L6 6.5 Z" fill="${m.base}" stroke="${m.line}" stroke-width="1.1" stroke-linejoin="round"/></g>`;
}
export function enzymeGlyph(x, y, R = 7) {
  const m = P.protein2, pts = Array.from({ length: 10 }, (_, k) => { const a = k * 36 * Math.PI / 180, r = R + (k % 2 ? .9 : -.5); return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
  return `<path d="${smooth(pts, { closed: true })}" fill="${m.base}" stroke="${m.line}" stroke-width="1.1"/><path d="M${f(x - 2)} ${f(y - R)} Q${f(x + 1)} ${f(y - R / 3.5)} ${f(x - 2)} ${f(y + R / 7)}" fill="none" stroke="${m.line}" stroke-width="1.1"/>`;
}
// Where each drug acts: the target protein on the segment wall (picture coordinates).
const wallPoint = (k, s) => { const q = NG.along(k, s); return at([q[0], q[1]]); };
export const TARGET = {
  loop: { at: wallPoint('tal', .02).map((v, i) => v + (i ? 26 : 0)), rot: 90, glyph: 'carrier' },
  thiazide: { at: wallPoint('dct', .58), rot: 0, glyph: 'carrier' },
  ksp: { at: [cdX - 9, 270], rot: 90, glyph: 'channel' },
  ca: { at: wallPoint('pt', .42), rot: 0, glyph: 'enzyme' },
};
// TAL carriers, a row of three on the limb, for step 7 and the loop diuretic.
export const TAL_CARRIERS = [204, 226, 248].map(y => [GEOM.tal[0][0] + OX, y]);
TARGET.loop.at = TAL_CARRIERS[0];
export function targetGlyph(drug) {
  const T = TARGET[drug], [x, y] = T.at;
  if (drug === 'loop') return TAL_CARRIERS.map(([cx, cy]) => carrierGlyph(cx, cy, { rot: 90 })).join('');
  return T.glyph === 'carrier' ? carrierGlyph(x, y, { rot: T.rot }) : T.glyph === 'channel' ? channelGlyph(x, y, { rot: T.rot }) : enzymeGlyph(x, y, 9);
}
const redBar = (x, y, r = 10, w = 3.5) => `<path d="M${f(x - r)} ${f(y + r)} L${f(x + r)} ${f(y - r)}" stroke="${P.ui.panel}" stroke-width="${f(w + 3)}" stroke-linecap="round"/><path d="M${f(x - r)} ${f(y + r)} L${f(x + r)} ${f(y - r)}" stroke="${P.ui.red}" stroke-width="${f(w)}" stroke-linecap="round"/>`;
const flip = (x, y, r, w) => redBar(x, y, r, w).replaceAll(`M${f(x - r)} ${f(y + r)} L${f(x + r)} ${f(y - r)}`, `M${f(x - r)} ${f(y - r)} L${f(x + r)} ${f(y + r)}`);
// the cross is smaller than the enzyme, so the enzyme it blocks still shows round it
const redCross = (x, y, r = 5.5, w = 2.8) => redBar(x, y, r, w) + flip(x, y, r, w);
// The blocked mark: drawn on the target protein itself, a red bar across a carrier or channel, a red
// cross on the enzyme.
export function blocker(drug, a = 1) {
  if (!(a > 0) || !TARGET[drug]) return '';
  const marks = drug === 'loop' ? TAL_CARRIERS.map(([x, y]) => redBar(x, y, 9)).join('') : drug === 'ca' ? redCross(...TARGET.ca.at) : redBar(...TARGET[drug].at, 10);
  return `<g data-block="${drug}" data-part="block" opacity="${f(a)}">${targetGlyph(drug)}${marks}</g>`;
}

/* ---------- Salt on the move ----------
   N particles travel the tube once per cycle (phase 0..1). Each has a fixed number u in 0..1, and the
   shares the model gives each segment decide its fate: taken back in that segment (it leaves along that
   segment's salt arrow into the blood, and fades there) or carried on into the urine. */
const FATE = { pt: 'ptSalt', tal: 'talSalt', dct: 'dctSalt', cd: 'cdSalt' }, FATE_SEG = Object.keys(FATE);
const trackDense = Array.from({ length: 601 }, (_, i) => [i / 600, trackAt(i / 600)]);
const nearestS = p => trackDense.reduce((best, [s, q]) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return d < best[1] ? [s, d] : best; }, [0, 1e9])[0];
const EXIT_S = Object.fromEntries(FATE_SEG.map(k => [k, nearestS(ARROWS[FATE[k]].a)]));
const frac = x => x - Math.floor(x);
export function saltFlow(shares, phase, { n = 40, mannitol = 0, bicarb = 0 } = {}) {
  const cum = [];
  let acc = 0;
  for (const k of FATE_SEG) { acc += (shares[k] || 0) / 100; cum.push(acc); }
  const ure = URETER.pts;
  const toUrine = (q, glyph) => { const p = ure[Math.min(ure.length - 1, Math.round(q * (ure.length - 1)))]; return glyph(p[0], p[1], clamp(1.4 - 1.4 * q, 0, 1)); };
  let s = '';
  for (let i = 0; i < n; i++) {
    const u = frac(i * .6180339887 + .31), spread = frac(i * .41421356 + .17);
    const fate = cum.findIndex(c => u < c), k = fate < 0 ? 'out' : FATE_SEG[fate];
    const pos = frac(phase + i / n) * 1.14;            // along the tube to 1, then down the ureter
    if (k === 'out') {
      if (pos <= 1) { const [x, y] = trackAt(pos); s += saltIcon(x, y); }
      else s += toUrine((pos - 1) / .14, (x, y, op) => saltIcon(x, y, false, op));
      continue;
    }
    const exit = clamp(EXIT_S[k] + (spread - .5) * .012, 0, 1);
    if (pos <= exit) { const [x, y] = trackAt(pos); s += saltIcon(x, y); continue; }
    const q = (pos - exit) / .05;
    if (q >= 1) continue;
    const { a, b } = ARROWS[FATE[k]], [x0, y0] = trackAt(exit);
    const x = q < .3 ? lerp(x0, a[0], q / .3) : lerp(a[0], b[0], (q - .3) / .7), y = q < .3 ? lerp(y0, a[1], q / .3) : lerp(a[1], b[1], (q - .3) / .7);
    s += saltIcon(x, y, false, q < .75 ? 1 : (1 - q) / .25);
  }
  // Mannitol and (with a carbonic anhydrase inhibitor) bicarbonate are not taken back: they ride the
  // whole tube into the urine.
  const riders = (m, glyph, off) => {
    let o = '';
    for (let i = 0; i < m; i++) {
      const pos = frac(phase + i / m + off) * 1.14;
      if (pos <= 1) { const [x, y] = trackAt(pos); o += glyph(x, y, 1); }
      else o += toUrine((pos - 1) / .14, glyph);
    }
    return o;
  };
  let out = n ? `<g data-flow data-part="sodium">${s}</g>` : '';
  if (mannitol > 0) out += `<g data-part="mannitol" opacity="${f(mannitol)}">${riders(16, (x, y, op) => put(MANNITOL, x, y, op), .03)}</g>`;
  if (bicarb > 0) out += `<g data-part="bicarbonate" opacity="${f(bicarb)}">${riders(8, (x, y, op) => put(HCO3, x, y, op), .55)}</g>`;
  return out;
}

/* ---------- Urine: a ureter from the papilla to a graduated cup holding a salt bar and a water bar ---------- */
export const UB = { x: 354, w: 114, top: 268, base: 366 };
const URETER_D = `M${f(AT.papilla[0])} ${f(AT.papilla[1] - 2)} C${f(AT.papilla[0])} 396 ${f(UB.x - 22)} 398 ${f(UB.x - 14)} 360 S${f(UB.x - 4)} ${f(UB.top - 14)} ${f(UB.x + 18)} ${f(UB.top - 6)}`;
const URETER = { d: URETER_D, pts: samplePath(URETER_D, 80) };
const BAR_X = { salt: UB.x + 16, water: UB.x + 66 }, BAR_W = 30;
export function urineCup({ label = 'urine' } = {}) {
  const PV = P.pelvis, { x, w, top, base } = UB, lip = 4;
  const glass = `M${x} ${top} L${x + 4} ${base + 4} Q${x + 5} ${base + 10} ${x + 12} ${base + 10} L${x + w - 12} ${base + 10} Q${x + w - 5} ${base + 10} ${x + w - 4} ${base + 4} L${x + w} ${top}`;
  const ticks = [0, 1, 2, 3, 4].map(i => { const y = base - i * 24; return `<path d="M${x + 6} ${f(y)} H${x + (i % 2 ? 12 : 16)}" stroke="${P.ui.muted}" stroke-width="1.1"/>`; }).join('');
  return part('urine', tube(URETER_D, { wall: PV, lumen: { base: P.space.filtrate, lo: PV.lo }, w: 9, lumenW: 4.6, highlight: false }).svg
    + `<path d="${glass} Z" fill="${P.space.paper}"/>${ticks}`
    + `<path d="${glass}" fill="none" stroke="${P.ui.muted}" stroke-width="1.75" stroke-linejoin="round"/>`
    + `<path d="M${x - lip} ${top} H${x + 6} M${x + w - 6} ${top} H${x + w + lip}" stroke="${P.ui.muted}" stroke-width="1.75" stroke-linecap="round"/>`)
    + text(BAR_X.salt + BAR_W / 2, 395, 'salt', 'xs b amber') + text(BAR_X.water + BAR_W / 2, 395, 'water', 'xs b')
    + (label ? text(x + w / 2, top - 22, label, 'sm b') : '');
}
const barD = (x, h, inset = 0) => { const y = UB.base - h, r = Math.min(5, h / 2, (BAR_W - 2 * inset) / 2), x0 = x + inset, x1 = x + BAR_W - inset; return `M${f(x0)} ${UB.base} L${f(x0)} ${f(y + r)} Q${f(x0)} ${f(y)} ${f(x0 + r)} ${f(y)} L${f(x1 - r)} ${f(y)} Q${f(x1)} ${f(y)} ${f(x1)} ${f(y + r)} L${f(x1)} ${UB.base} Z`; };
export function urineBars(v, { outline = false } = {}) {
  const bar = (x, h, m) => outline ? artGhost(barD(x, h, 0)) : `<path d="${barD(x, h)}" fill="${m.base}" stroke="${m.line}" stroke-width="1.25"/>`;
  return `<g data-bars${outline ? '="normal" class="ghost" data-ghost="normal"' : ''}>${bar(BAR_X.salt, v.uSalt, SALT)}${bar(BAR_X.water, v.uWater, WATER)}</g>`;
}
export const barTop = (k, v) => [BAR_X[k] + BAR_W / 2, UB.base - v[k === 'salt' ? 'uSalt' : 'uWater']];

/* ---------- Blood volume: a graduated cylinder of blood with a meniscus ---------- */
export const GA = { x: 356, y: 36, w: 48, h: 118 };
export const gaugeY = level => GA.y + GA.h - 6 - level * (GA.h - 14);
export function gauge(v, ghost = null) {
  const { x, y, w, h } = GA, ly = gaugeY(v.level), O = P.oxy;
  const ticks = [0, 1, 2, 3, 4, 5].map(i => { const ty = y + h - 6 - i * (h - 14) / 5; return `<path d="M${x + w} ${f(ty)} h${i % 2 ? -6 : -10}" stroke="${P.ui.muted}" stroke-width="1.1"/>`; }).join('');
  let s = text(346, 24, 'blood volume', 'sm b', 'start');
  s += `<defs><linearGradient id="ax-ndbv" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${O.hi}"/><stop offset=".45" stop-color="${O.base}"/><stop offset="1" stop-color="${O.lo}"/></linearGradient></defs>`;
  s += `<path d="M${x} ${y} V${y + h - 8} Q${x} ${y + h} ${x + 8} ${y + h} H${x + w - 8} Q${x + w} ${y + h} ${x + w} ${y + h - 8} V${y}" fill="${P.space.paper}"/>`;
  s += part('blood-volume', `<path d="M${x + 2} ${f(ly)} V${y + h - 8} Q${x + 2} ${y + h - 2} ${x + 8} ${y + h - 2} H${x + w - 8} Q${x + w - 2} ${y + h - 2} ${x + w - 2} ${y + h - 8} V${f(ly)} Z" fill="url(#ax-ndbv)"/>`
    + `<ellipse cx="${x + w / 2}" cy="${f(ly)}" rx="${w / 2 - 2}" ry="3.2" fill="${O.hi}" stroke="${O.line}" stroke-width="1.1"/>`);
  s += ticks + `<path d="M${x} ${y} V${y + h - 8} Q${x} ${y + h} ${x + 8} ${y + h} H${x + w - 8} Q${x + w} ${y + h} ${x + w} ${y + h - 8} V${y}" fill="none" stroke="${P.ui.muted}" stroke-width="1.75"/>`
    + `<path d="M${x - 4} ${y} H${x + 6} M${x + w - 6} ${y} H${x + w + 4}" stroke="${P.ui.muted}" stroke-width="1.75" stroke-linecap="round"/>`;
  if (ghost) s += `<g class="ghost" data-ghost="normal">${artGhost(`M${x - 8} ${f(gaugeY(ghost.level))} H${x + w + 8}`)}</g>`;
  return s;
}

/* ---------- Labels ---------- */
// A label with a 1.25 ink leader from 6 units off its text box to a dot on the target; the leader leaves
// from the side of the box that faces the target.
const sizeOf = cls => / sm /.test(` ${cls} `) ? 18 : / xs /.test(` ${cls} `) ? 17 : / lg /.test(` ${cls} `) ? 24 : 20;
export function textBox(words, cls, x, y, anchor) {
  const w = textWidth(words, cls), h = sizeOf(cls), x0 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  return [x0, y - h * .74, w, h * .96];
}
export function tag(words, cls, x, y, anchor, to, { elbow = true, angle = 45, lines = [] } = {}) {
  let s = text(x, y, words, cls, anchor);
  let [bx, by, bw, bh] = textBox(words, cls, x, y, anchor);
  lines.forEach(([w2, c2], i) => {
    const yy = y + (i + 1) * (sizeOf(cls) + 4);
    s += text(x, yy, w2, c2, anchor);
    const b = textBox(w2, c2, x, yy, anchor), x1 = Math.min(bx, b[0]), x2 = Math.max(bx + bw, b[0] + b[2]);
    bx = x1; bw = x2 - x1; bh = b[1] + b[3] - by;
  });
  if (!to) return s;
  const my = by + Math.min(bh, 20) / 2;
  const from = to[0] > bx + bw ? [bx + bw + 6, my] : to[0] < bx ? [bx - 6, my] : to[1] < by ? [to[0], by - 4] : [to[0], by + bh + 4];
  return s + leader(from, to, { elbow, angle });
}

/* ---------- Model to picture sizes ---------- */
const aw = v => Math.min(24, 2.5 + 2.3 * Math.sqrt(Math.max(0, v)));
const bar = v => Math.max(3, 96 * Math.min(1, Math.sqrt(Math.max(0, v) / 25)));
export function vis(m) {
  return {
    ptSalt: aw(m.s.pt), ptWater: aw(m.w.pt), descWater: aw(m.w.desc), talSalt: aw(m.s.tal),
    dctSalt: aw(m.s.dct), cdSalt: aw(m.s.cd), cdWater: aw(m.w.cd),
    cdK: Math.min(18, 2 + 4.5 * Math.sqrt(m.kDrive)),
    uSalt: bar(m.saltOut), uWater: bar(m.waterOut),
    level: clamp(.72 - (1 - m.bv) * 2.8, .12, .92),
    g: m.gradient,
    shares: { pt: m.s.pt, tal: m.s.tal, dct: m.s.dct, cd: m.s.cd },
  };
}
export function lerpVis(a, b, t) {
  const o = {};
  for (const k in a) o[k] = typeof a[k] === 'number' ? lerp(a[k], b[k], t) : a[k];
  o.shares = Object.fromEntries(Object.keys(a.shares).map(k => [k, lerp(a.shares[k], b.shares[k], t)]));
  return o;
}

/* ---------- The whole nephron, for steps 11 to 17 and the reference tabs ----------
   o: { v, ghost, target (the state being morphed to), flow (phase or null), drugs: { key: 0..1 } blocked
        targets, mannitol (0..1), bicarb (0..1), words, cupLabel } */
export function nephron(o) {
  const { v, ghost = null } = o, phase = o.flow ?? 0;
  let s = base({ g: v.g, phase });
  const target = o.target || v;
  // the dashed normal outline only on arrows that move: on an unchanged arrow it would only blur its edge
  const moved = ghost ? ALL.filter(k => Math.abs(target[k] - ghost[k]) > .8) : [];
  s += arrows(v, ALL);
  if (moved.length) s += `<g class="ghost" data-ghost="normal">${arrows(ghost, moved, { ghost: true })}</g>`;
  for (const [k, a] of Object.entries(o.drugs || {})) if (k !== 'osmotic') s += blocker(k, a);
  s += urineCup({ label: o.cupLabel ?? 'urine' });
  if (o.flow !== null && o.flow !== undefined) s += saltFlow(v.shares, o.flow, { mannitol: o.mannitol || 0, bicarb: o.bicarb || 0 });
  s += urineBars(v);
  if (ghost) s += urineBars(ghost, { outline: true });
  s += gauge(v, ghost);
  return s + (o.words || '');
}
export { chevron };
