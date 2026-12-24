// Lesson 15's own drawings, built from the shared art library (lab/kit/art/) and its palette P.
// The library holds the primitives with three or more lesson users (art direction section 4.0a); the
// drawings here have one or two users so far and are drawn to the same spec from core.js helpers:
//   brainBase(o)      the base of the brain in midline section: hypothalamus around the floor of the third
//                     ventricle, optic chiasm in front, the stalk (infundibulum) down to the pituitary in its
//                     bony cup (sella turcica), anterior lobe in front of the posterior lobe. CRH runs down the
//                     front of the stalk in the portal vessels to the anterior lobe.
//   adrenalGland(o)   the right adrenal (pyramidal) cut open: a golden cortex wrapping a red-brown medulla all
//                     the way round, the central adrenal vein leaving at the hilum. Every hormone the gland
//                     makes leaves through that vein, never out through the capsule.
//   leftAdrenal(o)    the left adrenal (a crescent on the kidney's upper medial border), cut open.
//   torso(o)          a trunk from the front with the spine, aorta, vena cava, both kidneys (hila facing the
//                     midline, the right kidney lower) and both adrenals (right pyramidal, left crescentic).
//   liver(o), muscleBundle(o), skinSection(o), cortexCell(o): the step 3, 4 and 2 tissues.
//   meter(o)          a level bar: usual band, dashed normal tick, the level's marker, measured words.
//   tablet(o)         a steroid tablet (taken by mouth: it is drawn outside the blood, with an arrow in).
// Every function is pure: the same options give the same markup (ids are keyed), so pictures can be redrawn
// every frame. No hex here: every colour is a P entry or a mix of one.
import { P, SW, D2, D3, f, pt, mix, uid, smooth, samplePath, sampleAlong, pathLength, areaOf, cutGradient, volumeGradient,
  rim, spec, tube, blob, textWidth, magnifier, clamp, lerp } from '/lab/kit/art/core.js';
import { kidneySection } from '/lab/kit/art/kidney.js';
import { rbcMark } from '/lab/kit/art/blood.js';
import * as organs from '/lab/kit/art/body.js';
import { flowArrow } from '/lab/kit/art/vessels.js';
import { steroid, glucose, messenger } from '/lab/kit/art/molecules.js';
import { nucleus } from '/lab/kit/art/cell.js';

const UI = P.ui;
const text = (x, y, s, cls = '', anchor = 'middle', extra = '') => `<text x="${f(x)}" y="${f(y)}" text-anchor="${anchor}" class="${cls}"${extra ? ' ' + extra : ''}>${s}</text>`;
const closed = pts => smooth(pts, { closed: true });
const tr = (x, y, s = 1) => `translate(${f(x)} ${f(y)})${s !== 1 ? ` scale(${f(s)})` : ''}`;
const centroidOf = pts => { const n = pts.length; return [pts.reduce((a, p) => a + p[0], 0) / n, pts.reduce((a, p) => a + p[1], 0) / n]; };
// A closed outline grown (d > 0) or shrunk (d < 0) along its normals: sampled, so any smooth shape works.
function grow(d, by, n = 72) {
  const pts = samplePath(d, n), A = areaOf(pts), sg = A > 0 ? 1 : -1;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n], tx = b[0] - a[0], ty = b[1] - a[1], L = Math.hypot(tx, ty) || 1;
    return [p[0] + sg * (ty / L) * by, p[1] - sg * (tx / L) * by];
  });
}

/* =====================================================================================================
   Glyphs: the steroid family, and the peptides of the axis
   ===================================================================================================== */
// A steroid glyph (6-6-6-5) at a point, without its own part (the caller's group names it).
export const steroidAt = (kind, x, y, s = 0.55, op = 1) => op <= 0.02 ? '' : `<g${op < 1 ? ` opacity="${f(op)}"` : ''}>${steroid({ kind, x, y, s, part: false }).svg}</g>`;
// CRH and ACTH are peptides: small spheres in their messenger colours (too small here for a bead chain).
export const peptideAt = (key, x, y, r = 3.6, op = 1) => op <= 0.02 ? '' : `<g${op < 1 ? ` opacity="${f(op)}"` : ''}>${messenger(key, { x, y, r, part: false }).svg}</g>`;
export const glucoseAt = (x, y, s = 1, op = 1) => op <= 0.02 ? '' : `<g${op < 1 ? ` opacity="${f(op)}"` : ''}>${glucose({ x, y, s, part: false }).svg}</g>`;
// Along a path: n glyphs at phase ph (loops every 1), faded in and out at the ends.
export function along(d, n, ph, draw) {
  const q = sampleAlong(d, 64), L = q.length - 1;
  let s = '';
  for (let i = 0; i < n; i++) {
    const u = (((ph + i / n) % 1) + 1) % 1, k = u * L, j = Math.min(L - 1, Math.floor(k)), t = k - j;
    const x = lerp(q[j][0], q[j + 1][0], t), y = lerp(q[j][1], q[j + 1][1], t);
    s += draw(x, y, Math.min(1, u * 6, (1 - u) * 6), i);
  }
  return s;
}

// A vessel along d, opened lengthwise. The plasma is a pale rose so that the small coloured hormones stand out on it;
// what makes it blood is the red cells, each one drawn, which drift with the flow. ox: 1 arterial, about .55 venous.
const PLASMA = { base: mix(P.plasma.hi, P.oxy.hi, 0.12) };
const WALL = { artery: ['artery', 5], vein: ['vein', 3.6], capillary: ['capillary', 2.6] };
export function bloodVessel(d, { lumen = 22, kind = 'vein', cells, phase = 0, part = 'blood', ox = kind === 'artery' ? 1 : 0.6, rx } = {}) {
  const [wall, th] = WALL[kind], n = cells ?? Math.max(1, Math.round(pathLength(d) / 74)), r = rx ?? Math.min(8.5, lumen * 0.33);
  let o = tube(d, { wall, lumen: PLASMA, w: lumen + 2 * th, lumenW: lumen }).svg;
  if (n) {
    const q = sampleAlong(d, 160), L = q.length - 1, e = Math.min(0.2, r / pathLength(d));   // e keeps a whole cell inside each end
    for (let i = 0; i < n; i++) {
      const u = ((phase + i / n) % 1 + 1) % 1, [x, y, a] = q[Math.round((e + u * (1 - 2 * e)) * L)], off = lumen > 12 ? ((i * 7) % 3 - 1) * lumen * 0.2 : 0, t = a * Math.PI / 180;
      o += rbcMark(x - Math.sin(t) * off, y + Math.cos(t) * off, { ox, rx: r, angle: a + (i % 2 ? 14 : -10), opacity: f(Math.min(1, u * 12, (1 - u) * 12)) });
    }
  }
  return `<g${part ? ` data-part="${part}"` : ''}>${o}</g>`;
}

// Where a smaller vessel opens into the top edge of a level one at (x, y): the walls between them give way.
export const mouth = (x, y, w) => `<path d="M${f(x)} ${f(y - 5)} V${f(y + 4)}" stroke="${PLASMA.base}" stroke-width="${w}"/>`;

/* =====================================================================================================
   brainBase: the hypothalamus and pituitary in a lens, a section down the middle of the head (front to the left)
   ===================================================================================================== */
// Picture coordinates (the axis picture's layout). LENS is the round frame; everything is clipped to it.
export const LENS = { x: 178, y: 90, r: 86 };
const BR = {
  // the underside of the brain: the frontal lobe's base (left), the floor of the hypothalamus between the optic chiasm
  // and the mammillary body, then the midbrain and the pons's bulge down to the right
  brain: 'M80 -10 V80 C92 90 104 93 116 92 C128 91 138 90 146 92 C156 96 164 98 171 101 L183 101 C190 99 197 97 204 98 C210 92 214 94 216 100 C216 106 212 112 211 120 C208 134 214 150 226 158 C234 164 238 172 240 190 H280 V-10 Z',
  sulci: ['M92 62 C104 56 112 66 124 60 C132 56 134 48 128 40', 'M94 38 C102 40 108 34 104 24', 'M112 84 C116 76 126 78 132 74'],
  callosum: 'M124 54 C112 40 118 20 144 13 C176 5 220 6 246 22 C258 30 262 44 252 50 C244 54 240 44 230 36 C206 22 168 22 148 30 C138 34 136 44 140 52 C142 60 130 62 124 54 Z',
  septum: 'M148 32 C168 23 204 23 226 35 C214 38 198 36 184 40 C172 44 164 52 158 60 C150 56 144 44 148 32 Z',
  thalamus: [[166, 62], [174, 50], [190, 44], [208, 46], [220, 56], [218, 68], [206, 75], [190, 74], [176, 72]],
  // below the thalamus: from the optic chiasm in front to the mammillary body behind, its floor drawn down into the stalk
  hypo: 'M152 90 C150 80 154 68 164 64 C172 72 184 76 198 77 C206 78 211 84 210 92 C206 97 198 98 190 100 L183 102 H171 C164 99 156 97 152 90 Z',
  chiasm: [149, 92], mammillary: [203, 96],
  stalk: 'M170 99 C173 107 174 113 173 124 H184 C184 113 184 107 187 99 Z',
  ant: [[139, 134], [143, 125], [153, 121], [165, 121], [173, 126], [176, 135], [173, 146], [164, 152], [151, 151], [142, 145]],
  post: [[176, 124], [184, 121], [193, 124], [197, 132], [195, 143], [187, 150], [178, 148], [174, 137]],
  // the sphenoid bone: its flat roof in front, the saddle-shaped hollow that holds the gland, the back wall behind
  bone: 'M80 104 C98 106 112 106 124 108 C132 110 134 118 134 128 C134 146 144 158 164 159 C184 160 200 154 203 140 C205 130 203 122 206 116 C210 112 216 116 216 124 C216 140 220 156 232 168 L240 190 H80 Z',
  hypoAt: [160, 84], antAt: [156, 136], antBottom: [158, 153], postAt: [187, 137], thalAt: [196, 60],
};
// CRH: from the front of the hypothalamus down the portal vessels on the stalk into the anterior lobe.
const CRH_D = 'M172 82 C174 94 175 104 172 112 C170 118 166 122 162 130';
/* brainBase({ key, dim 0..1 (the brain greyed, for a step that only looks at the pituitary), crh: { w, phase, n },
   tumor 0..1, fail 0..1 }) -> { svg, at, crhD }.
   Parts: hypothalamus (the region), pituitary (both lobes and the stalk), crh (the portal flow), tumor, damage. */
export function brainBase(o = {}) {
  const { key = 'b', dim = 0, tumor = 0, fail = 0 } = o, id = n => uid(`hpa-${n}`, key), G = P.grey, W = P.whiteMatter, B = P.boneTrabecular;
  const cut = id('bcut'), ag = id('ant'), pg = id('post'), tk = clamp(tumor, 0, 1), fk = clamp(fail, 0, 1);
  // the anterior lobe swells a little to hold a tumor
  const ac = centroidOf(BR.ant), sw = 1 + 0.12 * tk, antD = closed(BR.ant.map(([x, y]) => [ac[0] + (x - ac[0]) * sw, ac[1] + (y - ac[1]) * sw])), postD = closed(BR.post);
  const defs = `<defs>${cutGradient(cut, [180, 60], 130, mix(G.hi, UI.panel, 0.25), G.base)}${volumeGradient(ag, 'pitAnterior', [138, 120, 40, 34])}${volumeGradient(pg, 'pitPosterior', [174, 120, 24, 32])}</defs>`;
  let brain = `<path d="${BR.brain}" fill="url(#${cut})" stroke="${G.line}" stroke-width="${SW.outline}"/>`;
  brain += `<g fill="none" stroke-linecap="round">${BR.sulci.map(d => `<path d="${d}" stroke="${G.lo}" stroke-opacity=".55" stroke-width="3"/><path d="${d}" stroke="${G.line}" stroke-opacity=".8" stroke-width="1.1"/>`).join('')}<path d="M222 104 C230 112 232 130 246 140 M226 92 C236 96 246 96 258 92" stroke="${G.lo}" stroke-width="1.1" class="${D2}"/></g>`;
  brain += `<path d="${BR.septum}" fill="${P.space.ecf}" stroke="${G.line}" stroke-opacity=".6" stroke-width="1"/><path d="${BR.callosum}" fill="${W.base}" stroke="${W.line}" stroke-width="1.25"/><path d="M158 60 C166 48 178 41 192 40" fill="none" stroke="${W.line}" stroke-width="4.6" stroke-linecap="round"/><path d="M158 60 C166 48 178 41 192 40" fill="none" stroke="${W.base}" stroke-width="2.8" stroke-linecap="round"/>`;
  brain += `<path d="${closed(BR.thalamus)}" fill="${mix(G.base, G.lo, 0.22)}" stroke="${G.line}" stroke-opacity=".7" stroke-width="1.1"/><circle cx="194" cy="59" r="5" fill="${mix(G.base, G.lo, 0.55)}" stroke="${G.line}" stroke-opacity=".7" stroke-width="1"/>`;
  const hypo = `<g data-part="hypothalamus"><path d="${BR.hypo}" fill="${mix(P.adrenalCortex.hi, G.lo, 0.62)}" stroke="${G.line}" stroke-width="1.5" stroke-linejoin="round"/></g>`;
  const nerves = `<ellipse cx="${BR.chiasm[0]}" cy="${BR.chiasm[1]}" rx="9" ry="5" transform="rotate(12 ${BR.chiasm[0]} ${BR.chiasm[1]})" fill="${P.nerve.base}" stroke="${P.nerve.line}" stroke-width="1.1"/><circle cx="${BR.mammillary[0]}" cy="${BR.mammillary[1]}" r="5" fill="${W.base}" stroke="${G.line}" stroke-width="1.1"/>`;
  const bone = `<path d="${BR.bone}" fill="${B.base}" stroke="${B.line}" stroke-width="${SW.outline}" stroke-linejoin="round"/><path d="M80 109 C98 111 112 111 121 113 C128 115 129 122 129 130 C129 150 142 163 164 164 C188 165 206 158 208 141" fill="none" stroke="${P.boneCortical.hi}" stroke-width="3"/>`
    + `<g class="${D2}" fill="${P.boneCortical.lo}" fill-opacity=".6">${[[100, 122, 2.4], [112, 136, 3], [118, 152, 2.2], [104, 146, 2], [138, 168, 2.6], [160, 171, 2.2], [186, 170, 2.8], [206, 162, 2.2], [214, 150, 1.8], [98, 134, 1.6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;
  // stalk and posterior lobe (nerve tissue, one piece), the anterior lobe (gland) in front, and the portal vessels: a
  // capillary bed at the top of the stalk, small veins down its front, a second bed in the anterior lobe
  const pit = `<path d="${BR.stalk}" fill="${P.pitPosterior.base}" stroke="${P.pitPosterior.line}" stroke-width="${SW.internal}"/><path d="${postD}" fill="url(#${pg})" stroke="${P.pitPosterior.line}" stroke-width="${SW.outline}"/><path d="${antD}" fill="url(#${ag})" stroke="${P.pitAnterior.line}" stroke-width="${SW.outline}"/>${spec(150, 128, 6, 3, -20)}`
    + `<g fill="none" stroke="${P.oxy.lo}" stroke-opacity=".75" stroke-width="1.2" stroke-linecap="round"><path d="M165 97 c3 -4 5 4 8 0 s5 -4 8 0"/><path d="M171 100 C172 108 171 114 166 122 M175 100 C176 108 175 116 169 124"/><path d="M146 134 c4 -3 7 3 11 0 s7 -3 11 0 M147 142 c4 -3 7 3 11 0 s7 -3 10 0"/></g>`;
  let marks = '';
  if (tk > 0) {
    // an adenoma: a rounded growth inside the anterior lobe
    const r = 4 + 7 * tk;
    marks += `<g data-part="tumor" opacity="${f(Math.min(1, tk * 2.5))}"><path d="${blob(153, 138, r, { wobble: 0.09, seed: 6 })}" fill="${mix(P.pitAnterior.hi, UI.red, 0.4)}" stroke="${UI.red}" stroke-width="2.2"/>${spec(150, 134, r * 0.34, r * 0.2, -25)}</g>`;
  }
  if (fk > 0) {
    const hid = id('hatch');
    marks += `<g data-part="damage" opacity="${f(fk)}"><clipPath id="${hid}"><path d="${antD}"/></clipPath><g clip-path="url(#${hid})"><path d="${antD}" fill="${UI.ghost}" fill-opacity=".6"/><path d="${Array.from({ length: 9 }, (_, i) => `M${128 + i * 7} 158 L${148 + i * 7} 116`).join(' ')}" stroke="${UI.muted}" stroke-width="1.2"/></g>${cross(150, 132, 4.5)}${cross(163, 142, 4.5)}</g>`;
  }
  let crh = '';
  if (o.crh) {
    crh = o.crh.w > 0.3 ? flowArrow({ d: CRH_D, w: o.crh.w, col: 'crh', phase: o.crh.n ? o.crh.phase : null, head: { l: 11, w: 17 }, attrs: 'data-part="crh" data-flow="crh"' }).svg : '';
    if (o.crh.n) crh += `<g data-part="crh">${along(CRH_D, o.crh.n, o.crh.phase || 0, (x, y, a) => peptideAt('crh', x, y, 3, a))}</g>`;
  }
  const body = `<circle cx="${LENS.x}" cy="${LENS.y}" r="${LENS.r + 1}" fill="${UI.panel}"/><g${dim ? ` opacity="${f(1 - 0.7 * dim)}"` : ''}>${brain}${hypo}${nerves}</g>${bone}<g data-part="pituitary">${pit}</g>${marks}`;
  const lens = magnifier({ from: { x: LENS.x, y: LENS.y - 1, r: 1 }, to: LENS, body: defs + body, id: id('lens'), lines: false }).svg;
  return { svg: lens + crh, crhD: CRH_D, at: { hypo: BR.hypoAt, ant: BR.antAt, antBottom: BR.antBottom, post: BR.postAt } };
}
export const cross = (x, y, r = 5, w = 2.6) => `<path d="M${f(x - r)} ${f(y - r)} L${f(x + r)} ${f(y + r)} M${f(x + r)} ${f(y - r)} L${f(x - r)} ${f(y + r)}" stroke="${UI.red}" stroke-width="${w}" stroke-linecap="round"/>`;

/* =====================================================================================================
   adrenalGland: the right adrenal cut open, on the kidney's upper pole
   ===================================================================================================== */
// Native: the ridge at (0, 0), 84 wide, the base a hollow that sits on the kidney's upper pole at y about 46. Cut open: the
// medulla is a thin fixed core and the cortex is that core grown outward by its thickness, so a cortex that thins
// (atrophy, destruction) shrinks the gland round an unchanged medulla. The central vein drains the whole gland, cortex
// first and then medulla, and leaves by the hilum at the front of the base.
const MED = [[0, 11], [6, 17], [14, 25], [25, 33], [33, 40], [22, 38], [10, 33], [0, 30], [-11, 32], [-22, 37], [-34, 40], [-26, 32], [-15, 25], [-6, 17]];
export const ADRENAL = { hilum: [13, 49], top: [0, 2] };
/* adrenalGland({ x, y (ridge), s, key, cortex 0..1 (thickness, 1 healthy), pale 0..1 (loss of the cortex's colour),
   zones = true (faint unlabelled banding), vein = true, parts }) -> { svg, at }.
   Parts: "adrenal cortex" (the cortex band and capsule), medulla (the core and the vein inside it). */
export function adrenalGland(o = {}) {
  const { x = 0, y = 0, s = 1, key = 'a', zones = true, parts = {} } = o, id = n => uid(`hpa-${n}`, key), cg = id('ac'), rg = id('ar'), mg = id('am');
  const tk = 9 * clamp(o.cortex ?? 1, 0.2, 1.2), pale = clamp(o.pale ?? 0, 0, 1), C = P.adrenalCortex, M = P.adrenalMedulla, V = P.vein;
  const medD = closed(MED), outD = closed(grow(medD, tk).filter((_, i) => i % 3 === 0)), name = n => (parts[n] || n);
  const col = mix(C.base, UI.panel, 0.55 * pale), lo = mix(mix(C.base, C.lo, 0.5), UI.panel, 0.55 * pale);
  let svg = `<defs>${cutGradient(cg, [0, 24], 46, col, lo)}${volumeGradient(rg, C, [-44, 0, 88, 52])}${cutGradient(mg, [0, 26], 34, M.base, M.lo)}</defs>`;
  svg += `<g data-part="${name('adrenal')} ${name('cortex')}">${rim(outD, C, rg, { w: 1.6, s })}<path d="${outD}" fill="url(#${cg})"/>`;
  if (zones) {
    // the cells of the cortex stand in columns between the capsule and the medulla
    const a = samplePath(closed(grow(medD, tk * 0.94).filter((_, i) => i % 3 === 0)), 58), b = samplePath(closed(grow(medD, tk * 0.3).filter((_, i) => i % 3 === 0)), 58);
    svg += `<path class="${D2}" d="${a.map((q, i) => `M${pt(q)} L${pt(b[i])}`).join(' ')}" stroke="${C.lo}" stroke-opacity="${f(0.5 * (1 - pale))}" stroke-width="${f(0.8 / s)}" stroke-linecap="round"/>`;
  }
  svg += `</g><g data-part="${name('medulla')}"><path d="${medD}" fill="url(#${mg})" stroke="${M.line}" stroke-width="${f(SW.internal / s)}"/>`;
  if (o.vein !== false) {
    const run = 'M-13 28 C-6 24 4 24 8 30 C11 35 12 42 13 50', st = (c, w) => `<path d="${run}" fill="none" stroke="${c}" stroke-width="${f(w)}" stroke-linecap="butt"/>`;
    svg += st(V.line, 5 + 1.6 / s) + st(V.base, 5) + st(P.deoxy.hi, 2.6);
  }
  svg += `</g>`;
  const T = v => [x + v[0] * s, y + v[1] * s];
  return { svg: `<g transform="${tr(x, y, s)}">${svg}</g>`, at: { hilum: T(ADRENAL.hilum), apex: T([0, 2]), cortexL: T([-24, 26]), cortexR: T([24, 25]), cortexTop: T([0, 6]), medulla: T([-20, 34]), right: T([40, 40]), left: T([-40, 42]) } };
}

/* kidneyPole({ x, y, w, h, key }): the upper pole of a kidney from the front, its capsule surface lit from the
   upper left; (x, y) is the top of the pole, the shape runs down to y + h (cropped flat there by the caller). */
export function kidneyPole({ x, y, w = 110, h = 80, key = 'kp' }) {
  const id = uid('hpa-pole', key), K = P.kidneyCortex;
  const d = `M${f(x - w / 2)} ${f(y + h)} C${f(x - w / 2)} ${f(y + h * 0.3)} ${f(x - w * 0.28)} ${f(y)} ${f(x)} ${f(y)} C${f(x + w * 0.28)} ${f(y)} ${f(x + w / 2)} ${f(y + h * 0.3)} ${f(x + w / 2)} ${f(y + h)}`;
  return `<defs>${volumeGradient(id, K, [x - w / 2, y, w, h * 1.6])}</defs><path d="${d} Z" fill="url(#${id})" stroke="none"/><path d="${d}" fill="none" stroke="${K.line}" stroke-width="${SW.outline}"/>`
    + spec(x - w * 0.2, y + h * 0.28, w * 0.13, h * 0.12, -30);
}

/* bodyBack({ x, y, s, key }) -> { svg, at }: the library's head and trunk with the two kidneys in place, each with its
   adrenal: hila to the midline, the right kidney (the reader's left) lower, the great vein and artery between them.
   Anchor: the crown; 344 wide at s 1. Part: adrenal (both glands). */
export function bodyBack({ x = 0, y = 0, s = 0.42, key = 't', height = 760 } = {}) {
  const bare = m => m.replace(/ data-part="[^"]*"/g, ''), T = v => [x + v[0] * s, y + v[1] * s];
  let b = bare(organs.torso({ s: 1, height, key }).svg);
  const kp = { cortex: 'kidney-cortex', medulla: 'kidney-medulla', 'renal-artery': 'kidney-vessel', 'renal-vein': 'kidney-vessel', pelvis: 'kidney-pelvis', ureter: 'ureter', kidney: 'kidney-body' };
  const kr = kidneySection({ x: -58, y: 528, s: 0.56, side: 'right', adrenal: true, parts: kp, key: `${key}kr` }), kl = kidneySection({ x: 58, y: 512, s: 0.56, side: 'left', adrenal: true, parts: kp, key: `${key}kl` });
  // the great vein on the body's right, the great artery on its left, each dividing low in the belly; the renal vessels
  // join them at the kidneys' hila (the library's colours: blue vein, red artery)
  const run = (wall, lumen, ds, w) => ds.map(d => tube(d, { wall, lumen, w, lumenW: w - 5, highlight: false }).svg).join('');
  const rv = kr.at['renal-vein'], ra = kr.at['renal-artery'], lv = kl.at['renal-vein'], la = kl.at['renal-artery'];
  b += run('artery', 'oxy', [`M${pt(ra)} L12 ${f(ra[1] - 8)}`, `M${pt(la)} L12 ${f(la[1] - 8)}`], 10) + run('vein', 'deoxy', [`M${pt(rv)} L-12 ${f(rv[1] - 6)}`, `M${pt(lv)} L-12 ${f(lv[1] - 6)}`], 11);
  b += run('vein', 'deoxy', ['M-12 606 C-14 634 -34 654 -48 684', 'M-12 606 C-8 640 26 660 42 690'], 13) + run('vein', 'deoxy', ['M-13 372 V618'], 21);
  b += run('artery', 'oxy', ['M12 592 C10 622 -16 642 -34 672', 'M12 592 C14 622 40 642 54 672'], 12) + run('artery', 'oxy', ['M12 372 V604'], 19);
  b += kr.svg + kl.svg;
  return { svg: `<g transform="${tr(x, y, s)}">${b}</g>`, at: { rightAdrenal: T(kr.at.adrenal), leftAdrenal: T(kl.at.adrenal), rightKidney: T(kr.at.cortex), leftKidney: T(kl.at.cortex) } };
}

/* =====================================================================================================
   meter: one level bar
   ===================================================================================================== */
/* meter({ key, x0, x1, y, pos(rel) -> x, band: [lo, hi] (as x), rel, ghost (x or null), name, nameCls, word, short,
   wordCls, col (a P row name: the marker's colour), part })
   The name sits above the bar at its left; the word above it at its right, measured: when the full word would meet
   the name, the short form is used. data-level and data-rel ride on the marker. A level past the bar's end pins
   the marker to the end and draws a double chevron beyond it (off the scale). */
export function meter(o) {
  const { key, x0, x1, y, rel, name, nameCls, wordCls = 'xs muted' } = o;
  const c = P[o.col] || P.cortisol;
  const room = x1 - x0 - textWidth(name, nameCls) - 5;
  const word = !o.word ? '' : textWidth(o.word, wordCls) <= room ? o.word : o.short || o.word;
  let s = text(x0, y - 14, name, nameCls, 'start');
  if (word) s += text(x1, y - 14, word, wordCls, 'end');
  s += `<rect x="${f(x0)}" y="${f(y - 5)}" width="${f(x1 - x0)}" height="10" rx="5" fill="${P.space.paper}" stroke="${UI.ghost}" stroke-width="1.1"/>`;
  s += `<rect x="${f(o.band[0])}" y="${f(y - 5)}" width="${f(o.band[1] - o.band[0])}" height="10" fill="${mix(UI.green, P.space.paper, 0.68)}" stroke="${UI.green}" stroke-width="1"/>`;
  if (o.ghost != null) s += `<g class="ghost" data-ghost="normal"><rect x="${f(o.ghost - 5.5)}" y="${f(y - 9.5)}" width="11" height="19" rx="3" fill="none" stroke="${UI.panel}" stroke-opacity=".85" stroke-width="3"/><rect x="${f(o.ghost - 5.5)}" y="${f(y - 9.5)}" width="11" height="19" rx="3" fill="none" stroke="${UI.muted}" stroke-width="1.6" stroke-dasharray="3 2.5"/></g>`;
  const x = o.pos(rel), lo = x0 + 6, hi = x1 - 6;
  const off = x >= hi - 0.01 ? 1 : x <= lo + 0.01 ? -1 : 0;
  s += `<rect data-level="${key}" data-rel="${(+rel).toFixed(3)}" x="${f(x - 5)}" y="${f(y - 9)}" width="10" height="18" rx="3" fill="${c.base}" stroke="${c.line}" stroke-width="1.25"/>`;
  s += `<path d="M${f(x - 2.5)} ${f(y - 7)} V${f(y + 1)}" stroke="${UI.white}" stroke-opacity=".45" stroke-width="1.5" stroke-linecap="round"/>`;
  return `<g data-part="${o.part || key}">${s}</g>`;
}

/* =====================================================================================================
   tablet: a steroid tablet, taken by mouth (never inside a vessel)
   ===================================================================================================== */
export function tablet(x, y, { kind = 'glucocorticoid', key = 'tab' } = {}) {
  // A round tablet seen at an angle: a lit top face with a score line, its edge below. The drug is purple
  // (the kit's drug colour); the face is tinted toward the hormone it copies.
  const id = uid('hpa-tab', key), D = P.drug, tint = kind === 'mineralocorticoid' ? P.aldosterone.base : P.cortisol.base;
  const face = mix(mix(D.hi, UI.white, 0.55), tint, 0.18);
  return `<defs><radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${f(x - 7)}" cy="${f(y - 4)}" r="24"><stop offset="0" stop-color="${UI.white}"/><stop offset=".55" stop-color="${face}"/><stop offset="1" stop-color="${mix(face, D.base, 0.35)}"/></radialGradient></defs>`
    + `<path d="M${f(x - 18)} ${f(y)} V${f(y + 5)} A18 7.5 0 0 0 ${f(x + 18)} ${f(y + 5)} V${f(y)}" fill="${mix(face, D.base, 0.55)}" stroke="${D.line}" stroke-width="${SW.outline}"/>`
    + `<ellipse cx="${f(x)}" cy="${f(y)}" rx="18" ry="7.5" fill="url(#${id})" stroke="${D.line}" stroke-width="${SW.outline}"/>`
    + `<path d="M${f(x - 10)} ${f(y + 0.5)} H${f(x + 10)}" stroke="${D.line}" stroke-opacity=".7" stroke-width="1.25" stroke-linecap="round"/>`;
}

/* =====================================================================================================
   liver (anterior view), skeletal muscle bundle, skin in section, a steroid-making cortex cell
   ===================================================================================================== */
/* The liver is the library's (lab/kit/art/body.js). Anchor: the notch between its lobes; box 170 x 96 from (-104, -12). */
export function liver({ x = 0, y = 0, s = 1, key = 'lv' } = {}) {
  const T = (a, b) => [x + a * s, y + b * s], L = organs.liver({ x, y, s, key: `hpa-${key}` });
  return { svg: L.svg, at: { right: T(-66, 30), left: T(26, 14), under: T(-30, 58), edge: T(-90, 60) } };
}

/* muscleBundle({ x, y, w, h, key }): a fusiform skeletal muscle with fine striations, tendon ends. */
export function muscleBundle(o = {}) {
  const { x = 0, y = 0, w = 120, h = 46, key = 'm' } = o;
  const id = uid('hpa-mus', key), M = P.skeletal, cx = x + w / 2, cy = y + h / 2;
  const top = [[x, cy], [x + w * 0.18, y + h * 0.18], [cx, y], [x + w * 0.82, y + h * 0.18], [x + w, cy]], bot = [[x + w * 0.82, y + h * 0.82], [cx, y + h], [x + w * 0.18, y + h * 0.82]];
  const D = closed([...top, ...bot]);
  let b = `<defs>${volumeGradient(id, M, [x, y, w, h])}</defs>`;
  b += `<path d="M${f(x - 14)} ${f(cy)} H${f(x + 6)} M${f(x + w - 6)} ${f(cy)} H${f(x + w + 14)}" stroke="${P.valve.line}" stroke-width="7" stroke-linecap="round"/><path d="M${f(x - 14)} ${f(cy)} H${f(x + 6)} M${f(x + w - 6)} ${f(cy)} H${f(x + w + 14)}" stroke="${P.valve.base}" stroke-width="4.6" stroke-linecap="round"/>`;
  b += `<path d="${D}" fill="url(#${id})" stroke="${M.line}" stroke-width="${SW.outline}"/>`;
  let st = '';
  for (let i = 1; i < 6; i++) { const yy = y + h * i / 6; st += `M${f(x + w * 0.12)} ${f(yy)} Q${f(cx)} ${f(yy + (i - 3) * 1.2)} ${f(x + w * 0.88)} ${f(yy)} `; }
  b += `<path class="${D2}" d="${st}" fill="none" stroke="${M.lo}" stroke-opacity=".5" stroke-width="${SW.detail}"/>`;
  let cs = '';
  for (let i = 0; i < 14; i++) { const xx = x + w * (0.2 + 0.6 * i / 13); cs += `M${f(xx)} ${f(y + h * 0.24)} V${f(y + h * 0.76)} `; }
  b += `<path class="${D3}" d="${cs}" fill="none" stroke="${M.hi}" stroke-opacity=".45" stroke-width="${SW.detail}"/>`;
  b += spec(x + w * 0.38, y + h * 0.3, w * 0.18, h * 0.12, -4);
  return { svg: b, at: { centre: [cx, cy], right: [x + w, cy], top: [cx, y + 6], left: [x + 10, cy] } };
}

/* skinSection({ x0, x1, yTop, bump (0..1, the swelling), key }) -> { svg, surface, at }. The epidermis over the
   dermis; the surface rises in a smooth swelling of height bump * SWELL centred at cx. surface(bump) is the
   outline the ghost draws. */
export const SWELL = 46;               // the tallest swelling, in picture units
export function skinSurface(x0, x1, yTop, bump, cx) {
  const pts = [];
  for (let i = 0; i <= 40; i++) { const xx = lerp(x0, x1, i / 40), u = (xx - cx) / 78; pts.push([xx, yTop - SWELL * bump * Math.exp(-u * u * 1.6)]); }
  return pts;
}
export function skinSection({ x0, x1, yTop, yBot, bump = 0, cx, key = 'sk' }) {
  const id = n => uid(`hpa-${n}`, key), E = P.epidermis, De = P.dermis;
  const top = skinSurface(x0, x1, yTop, bump, cx), base = Array.from({ length: 81 }, (_, i) => { const q = top[Math.floor(i / 2)], r = top[Math.min(40, Math.ceil(i / 2))]; return [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2 + 15 + 3.6 * Math.sin(i * 1.45)]; });
  const epiD = `M${top.map(pt).join(' L')} L${base.slice().reverse().map(pt).join(' L')} Z`;
  const derD = `M${base.map(pt).join(' L')} L${f(x1)} ${f(yBot)} L${f(x0)} ${f(yBot)} Z`;
  let b = `<defs><linearGradient id="${id('der')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${De.base}"/><stop offset="1" stop-color="${mix(De.base, De.lo, 0.5)}"/></linearGradient></defs>`;
  b += `<path d="${derD}" fill="url(#${id('der')})"/>`;
  // collagen fibres in the dermis (detail)
  let col = '';
  for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) { const xx = x0 + 24 + i * (x1 - x0 - 40) / 7 + (r % 2) * 22, yy = yTop + 34 + r * 26; col += `M${f(xx)} ${f(yy)} q8 -4 16 0 t16 0 `; }
  b += `<path class="${D2}" d="${col}" fill="none" stroke="${P.collagen.base}" stroke-width="2.2" stroke-linecap="round"/>`;
  b += `<path d="${epiD}" fill="${E.base}" stroke="${E.line}" stroke-width="${SW.internal}"/>`;
  b += `<path d="M${top.map(pt).join(' L')}" fill="none" stroke="${P.corneum.base}" stroke-width="3"/>`;
  b += `<path d="M${base.map(pt).join(' L')}" fill="none" stroke="${E.lo}" stroke-width="2"/>`;
  b += `<path d="M${top.map(pt).join(' L')}" fill="none" stroke="${E.line}" stroke-width="${SW.outline}"/>`;
  return { svg: b, surfaceD: `M${top.map(pt).join(' L')}`, top };
}
// A neutrophil: pale granular cytoplasm and a nucleus of three to four lobes.
export function neutrophil(x, y, r = 9, op = 1, squeeze = 0) {
  const N = P.neutrophil, k = 1 - 0.35 * squeeze;
  const lobes = [[-0.38, -0.12], [0.02, 0.22], [0.4, -0.08]].map(([u, v]) => `<circle cx="${f(x + u * r * k)}" cy="${f(y + v * r)}" r="${f(r * 0.3)}"/>`).join('');
  return `<g opacity="${f(op)}"><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * k)}" ry="${f(r / Math.sqrt(k))}" fill="${N.base}" stroke="${N.line}" stroke-width="${SW.internal}"/>`
    + `<g fill="${N.granule}" class="${D2}">${[[-0.5, 0.45], [0.5, 0.4], [-0.1, -0.55], [0.55, -0.45]].map(([u, v]) => `<circle cx="${f(x + u * r * k)}" cy="${f(y + v * r)}" r="1"/>`).join('')}</g>`
    + `<g fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width=".9">${lobes}</g></g>`;
}

/* cortexCell({ key }): one large steroid-making cell of the adrenal cortex: a polygonal cell with a two-line
   membrane, a round nucleus, lipid droplets (stored cholesterol) and mitochondria. Picture coordinates. */
// Laid out for step 2: the cell takes x 16 to 310 and y 14 to 206, leaving a label column on the right.
const CM = ([x, y]) => [f(16 + (x - 44) * 0.75), f(14 + (y - 26) * 0.98)];
export const CELL = {
  outline: [[66, 52], [150, 30], [262, 26], [372, 40], [430, 84], [438, 150], [404, 206], [300, 222], [182, 220], [84, 204], [46, 150], [44, 96]].map(CM),
  droplets: [[104, 92, 15], [134, 132, 12], [96, 160, 11], [168, 82, 10], [128, 190, 8], [366, 84, 12], [396, 140, 11], [382, 184, 9]].map(([x, y, r]) => [...CM([x, y]), r * 0.85]),
  mito: [[212, 160, -18], [326, 120, 24], [262, 196, 4]].map(([x, y, a]) => [...CM([x, y]), a]),
  nucleus: [...CM([268, 92]), 27],
};
export function cortexCell({ key = 'cc' } = {}) {
  const id = n => uid(`hpa-${n}`, key), Cy = P.cytoplasm, D = closed(CELL.outline);
  let b = `<defs>${volumeGradient(id('cy'), { hi: Cy.hi, base: mix(Cy.base, P.adrenalCortex.hi, 0.35), lo: mix(Cy.lo, P.adrenalCortex.base, 0.3) }, [16, 14, 300, 196])}</defs>`;
  b += `<path d="${D}" fill="url(#${id('cy')})"/>`;
  // the membrane: a two-line band (a bilayer at this scale)
  b += `<path d="${D}" fill="none" stroke="${P.bilayerCore.line}" stroke-width="7"/><path d="${D}" fill="none" stroke="${P.bilayerCore.base}" stroke-width="4"/>`;
  // smooth ER, faint tubules (detail)
  b += `<path class="${D2}" d="M126 108 c8 -6 16 6 23 0 s16 6 23 0 M210 152 c8 -6 16 6 23 0 s16 6 23 0 M114 180 c6 -5 12 5 18 0" fill="none" stroke="${P.er.line}" stroke-opacity=".55" stroke-width="1.2"/>`;
  let drops = '';
  for (const [x, y, r] of CELL.droplets) drops += `<circle cx="${x}" cy="${y}" r="${r}" fill="${P.lipid.base}" stroke="${P.lipid.line}" stroke-width="${SW.internal}"/><circle cx="${f(x - r * 0.3)}" cy="${f(y - r * 0.32)}" r="${f(r * 0.32)}" fill="${P.lipid.hi}"/>`;
  let mito = '';
  for (const [x, y, a] of CELL.mito) {
    const L = 38, H = 17, cr = Array.from({ length: 4 }, (_, j) => { const xx = -L / 2 + (j + 1) * L / 5; return `M${f(xx)} ${-H / 2 + 3} q3 ${H / 2 - 3} 0 ${H - 6}`; }).join(' ');
    mito += `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="${-L / 2}" y="${-H / 2}" width="${L}" height="${H}" rx="${H / 2}" fill="${P.mito.hi}" stroke="${P.mito.line}" stroke-width="${SW.internal}"/><rect x="${-L / 2 + 2.5}" y="${-H / 2 + 2.5}" width="${L - 5}" height="${H - 5}" rx="${H / 2 - 2.5}" fill="${P.mito.base}"/><path d="${cr}" fill="none" stroke="${P.mito.lo}" stroke-width="1.2" stroke-linecap="round"/></g>`;
  }
  const [nx, ny, nr] = CELL.nucleus;
  b += mito + nucleus({ x: nx, y: ny, r: nr, key: `${key}n` }).svg.replace(/data-part="[^"]*"/g, '');
  return { svg: b, drops, D };
}

