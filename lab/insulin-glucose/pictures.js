// Lesson 13's own drawings, built from the shared art library (/lab/kit/art/). Section 4.0a of the art
// direction: structures with fewer than three lesson users (pancreas, islet, liver, hepatocyte, glycogen,
// villus, stomach, insulin receptor, beta cell, brain, muscle bundle, fat, skin, pen, torso) are drawn here
// from core.js helpers and the palette P. Every function is a pure function of its arguments and returns
// markup (a string) or { svg, at } with leader targets in picture coordinates. No text is drawn here.
import { P, f, mix, clamp, lerp, smooth, blob, spec, volumeGradient, uid, tube, sampleAlong, samplePath, pathLength, magnifier } from '/lab/kit/art/core.js';
import { rbcMark } from '/lab/kit/art/blood.js';
import { nucleus } from '/lab/kit/art/cell.js';
import { glucose, peptide, ion, drug } from '/lab/kit/art/molecules.js';
import * as body from '/lab/kit/art/body.js';
import { kidneySection } from '/lab/kit/art/kidney.js';

const op = a => (a >= 0.999 ? '' : ` opacity="${f(clamp(a))}"`);
const TAU = Math.PI * 2;

/* ---------- molecules: one vocabulary in every step ---------- */
// glucose: the library's pyranose ring; insulin: two chains joined by two disulfides (teal-green, never
// blue); glucagon: a red-brown bead chain; GLP-1: an olive bead chain.
export const glu = (x, y, a = 1, s = 0.78) => a <= 0.01 ? '' : `<g${op(a)}>${glucose({ x, y, s, part: false }).svg}</g>`;
export const ins = (x, y, a = 1, s = 0.6, rot = 0) => a <= 0.01 ? '' : `<g${op(a)}>${peptide({ kind: 'insulin', n: [4, 5], x, y, s, rot, part: false }).svg}</g>`;
export const gcg = (x, y, a = 1, s = 0.55, rot = 0) => a <= 0.01 ? '' : `<g${op(a)}>${peptide({ kind: 'glucagon', n: 7, x, y, s, rot, part: false }).svg}</g>`;
export const glp = (x, y, a = 1, s = 0.6, rot = 0) => a <= 0.01 ? '' : `<g${op(a)}>${peptide({ kind: 'glp1', n: 6, x, y, s, rot, part: false }).svg}</g>`;
export const ionG = (key, x, y, a = 1, s = 0.8) => a <= 0.01 ? '' : `<g${op(a)}>${ion(key, { x, y, s, part: false }).svg}</g>`;
export const drugG = (family, x, y, s = 1, a = 1) => a <= 0.01 ? '' : `<g${op(a)}>${drug({ family, x, y, s, part: false }).svg}</g>`;

// Riders along a path: n glyphs, phase in cycles, each faded in and out at the ends.
export function ride(d, n, phase, draw, { from = 0, to = 1 } = {}) {
  const pts = samplePath(d, 120);
  let s = '';
  for (let i = 0; i < n; i++) {
    const u = ((phase + i / n) % 1 + 1) % 1, v = lerp(from, to, u), p = pts[Math.min(pts.length - 1, Math.round(v * (pts.length - 1)))];
    s += draw(p[0], p[1], Math.min(1, u * 6, (1 - u) * 6), i, u);
  }
  return s;
}

/* ---------- blood vessels ---------- */
// A vessel along d, opened lengthwise. The plasma is a pale rose so that everything the lesson is about (amber
// glucose, dark green insulin, the hormones, the drugs) stands out on it; what makes it blood is the red cells,
// each one drawn, which drift with the flow. ox: 1 arterial red cells, about .5 venous ones. Part "blood".
const PLASMA = { base: mix(P.plasma.hi, P.oxy.hi, 0.12) };
const WALL = { artery: ['artery', 5], vein: ['vein', 3.6], venule: ['vein', 2.8], capillary: ['capillary', 2.4] };
export function bloodVessel(d, { lumen = 22, kind = 'artery', cells, phase = 0, part = 'blood', ox = 1, rx } = {}) {
  const [wall, th] = WALL[kind] || WALL.artery;
  let o = tube(d, { wall, lumen: PLASMA, w: lumen + 2 * th, lumenW: lumen }).svg;
  const n = cells ?? Math.max(1, Math.round(pathLength(d) / 74)), r = rx ?? Math.min(8.5, lumen * 0.33);
  if (n) {
    const q = sampleAlong(d, 160), L = q.length - 1, e = Math.min(0.2, r / pathLength(d));   // e keeps a whole cell inside each end
    for (let i = 0; i < n; i++) {
      const u = ((phase + i / n) % 1 + 1) % 1, [x, y, a] = q[Math.round((e + u * (1 - 2 * e)) * L)], off = lumen > 12 ? ((i * 7) % 3 - 1) * lumen * 0.2 : 0, t = a * Math.PI / 180;
      o += rbcMark(x - Math.sin(t) * off, y + Math.cos(t) * off, { ox, rx: r, angle: a + (i % 2 ? 14 : -10), opacity: f(Math.min(1, u * 12, (1 - u) * 12)) });
    }
  }
  return `<g data-part="${part}">${o}</g>`;
}

// A vessel that opens off another: draw .under before the parent and .mouth after it, so the two share one lumen.
export function branch(d, { reach = 20, lumen = 9, kind = 'capillary', ...o } = {}) {
  const L = pathLength(d), q = samplePath(d, 40), n = Math.max(2, Math.ceil(reach / L * 39)), back = Math.max(1, Math.floor((reach - 9) / L * 39));
  return { under: bloodVessel(d, { kind, lumen, ...o }), mouth: `<path d="M${q.slice(back, n + 1).map(v => `${f(v[0])} ${f(v[1])}`).join(' L')}" fill="none" stroke="${PLASMA.base}" stroke-width="${lumen}"/>` };
}

/* ---------- a gauge: track, healthy band, amber needle ---------- */
export function gauge({ x, y, w, value, band, range, ghost = null }) {
  const pos = v => x + clamp((v - range[0]) / (range[1] - range[0])) * w, nx = pos(value);
  let s = `<rect x="${f(x)}" y="${f(y - 5)}" width="${f(w)}" height="10" rx="5" fill="${P.ui.paper}" stroke="${P.ui.ghost}" stroke-width="1.1"/>`;
  s += `<rect x="${f(pos(band[0]))}" y="${f(y - 5)}" width="${f(pos(band[1]) - pos(band[0]))}" height="10" fill="${mix(P.ui.green, P.ui.paper, 0.68)}" stroke="${P.ui.green}" stroke-width="1.25"/>`;
  if (ghost != null) s += `<path d="M${f(pos(ghost))} ${f(y - 9)} V${f(y + 9)}" stroke="${P.ui.muted}" stroke-width="1.6" stroke-dasharray="3 2"/>`;
  return s + `<path d="M${f(nx)} ${f(y + 5)} L${f(nx - 7)} ${f(y + 17)} L${f(nx + 7)} ${f(y + 17)} Z M${f(nx)} ${f(y - 5)} L${f(nx - 7)} ${f(y - 17)} L${f(nx + 7)} ${f(y - 17)} Z" fill="${P.glucose.base}" stroke="${P.glucose.line}" stroke-width="1.25" stroke-linejoin="round"/><path d="M${f(nx)} ${f(y - 6)} V${f(y + 6)}" stroke="${P.glucose.line}" stroke-width="2.5"/>`;
}
// A stoppered tube of drawn blood with glucose in it (the key measure, step 11). Anchor: top-left; 22 wide.
export function bloodTube({ x, y, h = 66 }) {
  const w = 22, L = P.cartilage;
  let o = `<path d="M${x + 2} ${y + 8} V${y + h - 9} A9 9 0 0 0 ${x + w - 2} ${y + h - 9} V${y + 8} Z" fill="${L.hi}" stroke="${L.line}" stroke-width="1.5"/>`;
  o += `<path d="M${x + 4.5} ${y + 22} H${x + w - 4.5} V${y + h - 9} A6.5 6.5 0 0 1 ${x + 4.5} ${y + h - 9} Z" fill="${P.oxy.base}"/><path d="M${x + 7} ${y + 14} V${y + h - 12}" stroke="#ffffff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>`.replace('#ffffff', P.ui.white);
  o += `<rect x="${x}" y="${y}" width="${w}" height="10" rx="2.5" fill="${P.ui.blue}"/>`;
  return o + glu(x + 12, y + 33, 1, 0.62) + glu(x + 10, y + 49, 1, 0.62);
}

/* ---------- tissues fed by glucose (step 1) ---------- */
// The brain from its left side: frontal pole at the reader's left, the lateral sulcus with the temporal lobe
// under it, the central sulcus, the cerebellum with its folia under the occipital pole, and the brainstem.
// Anchor: centre; native 120 x 100.
export function brain({ x, y, s = 1, key = 'br' }) {
  const id = uid('ig-brain', key), G = P.grey, w = 1.75 / s, t = 1.15 / s;
  const cer = smooth([[-56, 6], [-59, -10], [-51, -27], [-35, -40], [-14, -47], [10, -46], [32, -38], [49, -24], [58, -6], [57, 9], [48, 17], [34, 17], [24, 20], [12, 27], [-6, 31], [-22, 31], [-33, 25], [-33, 17], [-46, 15]], { closed: true });
  const cbl = smooth([[24, 21], [36, 18], [50, 19], [54, 27], [47, 38], [32, 41], [20, 36], [17, 28]], { closed: true });
  const stem = 'M8 24 C12 32 14 40 13 53 L26 53 C27 44 26 36 25 26 Z';
  const lateral = 'M-33 17 C-22 13 -12 7 0 4 S22 -4 30 -10';
  const central = 'M4 -47 C0 -38 8 -33 2 -24 C-2 -16 2 -10 -4 -3';
  const gyri = ['M-14 -46 C-20 -36 -10 -32 -16 -22 C-20 -14 -14 -8 -18 0', 'M22 -42 C16 -34 26 -28 20 -18 C18 -12 22 -8 20 -3', 'M-36 -39 C-40 -30 -28 -26 -33 -16 C-36 -8 -28 -4 -32 4', 'M-54 -22 C-46 -18 -46 -10 -38 -8', 'M-57 -2 C-50 -4 -46 2 -40 3',
    'M40 -31 C34 -24 42 -18 36 -10', 'M54 -16 C46 -14 48 -6 40 -4', 'M57 2 C48 0 44 6 34 4', 'M-24 24 C-12 20 -4 18 6 14 S24 8 32 8', 'M-16 30 C-6 27 4 24 12 21'];
  let o = `<defs>${volumeGradient(id, 'grey', [-58, -47, 116, 78])}</defs>`;
  o += `<path d="${stem}" fill="${P.whiteMatter.base}" stroke="${G.line}" stroke-width="${f(w)}" stroke-linejoin="round"/>`;
  o += `<path d="${cbl}" fill="${mix(G.base, G.lo, 0.45)}" stroke="${G.line}" stroke-width="${f(w)}"/>`;
  o += `<path d="M19 27 C30 22 42 22 53 25 M18 31 C30 27 42 27 52 30 M21 36 C30 32 40 32 49 35" stroke="${G.line}" stroke-width="${f(t * 0.8)}" class="ax-d2" fill="none"/>`;
  o += `<path d="${cer}" fill="url(#${id})" stroke="${G.line}" stroke-width="${f(w)}"/>`;
  o += `<g fill="none" stroke-linecap="round">${gyri.map(g => `<path d="${g}" stroke="${G.lo}" stroke-width="${f(2.6 / s)}" stroke-opacity=".55" class="ax-d2"/><path d="${g}" stroke="${G.line}" stroke-width="${f(t)}" stroke-opacity=".8"/>`).join('')}`;
  o += `<path d="${central}" stroke="${G.line}" stroke-width="${f(t * 1.2)}"/><path d="${lateral}" stroke="${G.line}" stroke-width="${f(1.9 / s)}"/></g>`;
  o += spec(-28, -31, 13, 5, -24);
  return { svg: `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})">${o}</g>`, at: { centre: [x, y], top: [x, y - 47 * s] } };
}

// Skeletal muscle: three striated fibres side by side, cut ends toward the viewer (round profiles).
// Anchor: centre; native about 104 x 64.
export function muscleBundle({ x, y, s = 1, key = 'mu' }) {
  const id = uid('ig-mus', key), w = 1.75 / s;
  let o = `<defs>${volumeGradient(id, 'skeletal', [-52, -32, 104, 64])}</defs>`;
  const fib = [[-6, -20], [4, 0], [-4, 20]];
  for (const [dx, dy] of fib) {
    const L = 84, r = 11, x0 = -L / 2 + dx, y0 = dy;
    o += `<path d="M${x0} ${y0 - r} H${x0 + L} A${r * 0.45} ${r} 0 0 1 ${x0 + L} ${y0 + r} H${x0} Z" fill="url(#${id})" stroke="${P.skeletal.line}" stroke-width="${f(w)}"/>`;
    let st = '';
    for (let k = 6; k < L - 2; k += 5) st += `M${x0 + k} ${y0 - r + 1.5} V${y0 + r - 1.5} `;
    o += `<path d="${st}" stroke="${P.skeletal.lo}" stroke-width="${f(0.9 / s)}" stroke-opacity=".55" class="ax-d2"/>`;
    o += `<ellipse cx="${x0}" cy="${y0}" rx="${f(r * 0.45)}" ry="${r}" fill="${P.skeletal.hi}" stroke="${P.skeletal.line}" stroke-width="${f(w)}"/>`;
    o += `<g class="ax-d2" fill="${P.skeletal.base}">${[[-1.5, -5], [1.5, 0], [-1, 5]].map(([a, b]) => `<ellipse cx="${x0 + a}" cy="${y0 + b}" rx="1.6" ry="2.6"/>`).join('')}</g>`;
  }
  return { svg: `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})">${o}</g>`, at: { centre: [x, y], top: [x, y - 31 * s] } };
}

// Fat: a cluster of adipocytes, each one large lipid droplet in a thin rim of cytoplasm with a flattened
// (crescent) nucleus at the edge. Anchor: centre; native about 100 x 70.
export function fatCluster({ x, y, s = 1 }) {
  const cells = [[-30, -12, 20], [8, -16, 22], [40, -6, 17], [-16, 18, 18], [20, 18, 18]];
  let o = '';
  cells.forEach(([cx, cy, r], i) => {
    const d = blob(cx, cy, r, { wobble: 0.07, seed: i + 3 });
    o += `<path d="${d}" fill="${P.cytoplasm.base}" stroke="${P.lipid.line}" stroke-width="${f(1.5 / s)}"/>`;
    o += `<path d="${blob(cx + 0.5, cy + 0.5, r - 3, { wobble: 0.05, seed: i + 9 })}" fill="${P.lipid.base}" stroke="${P.lipid.lo}" stroke-width="${f(0.9 / s)}"/>`;
    o += spec(cx - r * 0.35, cy - r * 0.4, r * 0.32, r * 0.18, -25);
    const a = [2.2, 3.6, 5.2, 0.6, 4.4][i], nx = cx + (r - 1.6) * Math.cos(a), ny = cy + (r - 1.6) * Math.sin(a);
    o += `<ellipse cx="${f(nx)}" cy="${f(ny)}" rx="4.6" ry="1.7" transform="rotate(${f(a * 180 / Math.PI + 90)} ${f(nx)} ${f(ny)})" fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width="${f(0.9 / s)}"/>`;
  });
  return { svg: `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})">${o}</g>`, at: { centre: [x, y], top: [x, y - 36 * s] } };
}

/* ---------- pancreas and islet (steps 3, 4, 8, 10, 12, 18) ---------- */
// The pancreas from the front with its head in the C of the duodenum: head, neck, body and a tail that rises toward
// the spleen (not drawn). Lobulated, with the main duct running its length into the duodenum. Anchor: top-left;
// native 240 x 120. Part: pancreas.
export function pancreasOrgan({ x, y, s = 1, key = 'pa', part = 'pancreas' }) {
  const id = uid('ig-pan', key), w = 1.75 / s, t = 1 / s, N = P.pancreas, M = P.muscularis;
  const duoC = 'M58 14 C36 10 20 26 18 54 C16 84 30 106 58 108 C78 109 92 104 104 98';
  const stroke = (col, wd) => `<path d="${duoC}" fill="none" stroke="${col}" stroke-width="${f(wd)}" stroke-linecap="butt"/>`;
  let folds = '';
  sampleAlong(duoC, 26).slice(1, -1).forEach(([px, py, a]) => { folds += `M${f(px - 8 * Math.sin(-a * Math.PI / 180))} ${f(py - 8 * Math.cos(a * Math.PI / 180))} L${f(px + 3 * Math.sin(-a * Math.PI / 180))} ${f(py + 3 * Math.cos(a * Math.PI / 180))} `; });
  const pan = smooth([[31, 48], [36, 34], [47, 28], [56, 32], [66, 27], [77, 32], [88, 38], [100, 36], [111, 40], [124, 36], [137, 37], [149, 30], [162, 29], [174, 21], [187, 19], [199, 11], [212, 9], [224, 5], [234, 10], [233, 20], [222, 26], [212, 33], [200, 36], [190, 44], [176, 47], [164, 54], [150, 55], [138, 61], [124, 60], [110, 65], [98, 63], [90, 71], [84, 82], [74, 90], [62, 92], [50, 90], [40, 82], [33, 70], [29, 59]], { closed: true });
  const lob = ['M47 29 C50 40 44 50 50 60', 'M66 28 C70 40 64 52 70 62 C72 72 66 80 68 90', 'M34 62 C44 66 52 62 60 68', 'M88 38 C92 46 86 54 92 64', 'M111 40 C114 48 108 56 112 64', 'M137 37 C140 45 134 52 138 60', 'M162 29 C166 38 160 46 164 53', 'M187 19 C191 28 185 36 190 43', 'M212 10 C216 18 210 26 213 32'];
  let o = `<defs>${volumeGradient(id, 'pancreas', [20, 0, 220, 100])}</defs><g data-part="${part}">`;
  o += stroke(M.line, 23) + stroke(M.base, 23 - 2 * w) + `<path d="${duoC}" fill="none" stroke="${M.hi}" stroke-opacity=".7" stroke-width="5" transform="translate(-3 -2.5)"/>`;
  o += `<path d="${folds}" stroke="${M.lo}" stroke-opacity=".7" stroke-width="${f(t)}" class="ax-d2"/>`;
  o += `<path d="${pan}" fill="url(#${id})" stroke="${N.line}" stroke-width="${f(w)}" stroke-linejoin="round"/>`;
  o += lob.map(l => `<path d="${l}" fill="none" stroke="${N.lo}" stroke-width="${f(2.4 / s)}" stroke-opacity=".5" stroke-linecap="round"/><path d="${l}" fill="none" stroke="${N.line}" stroke-opacity=".6" stroke-width="${f(t)}" stroke-linecap="round" class="ax-d2"/>`).join('');
  // the main pancreatic duct, opening into the duodenum
  const duct = 'M226 15 C196 27 164 41 130 48 C104 53 86 54 72 62 C58 70 44 74 29 72';
  o += `<path d="${duct}" fill="none" stroke="${N.line}" stroke-width="${f(3.6 / s)}" stroke-linecap="round"/><path d="${duct}" fill="none" stroke="${N.hi}" stroke-width="${f(1.6 / s)}" stroke-linecap="round"/>`;
  o += spec(150, 36, 16, 3.4, -18) + spec(52, 40, 9, 4.5, -30) + '</g>';
  const P2 = (px, py) => [x + px * s, y + py * s];
  return { svg: `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})">${o}</g>`, at: { head: P2(52, 62), body: P2(130, 50), tail: P2(212, 20), duodenum: P2(18, 70), top: P2(112, 38) } };
}

// The islet's cells, laid out once in a unit circle: a tessellation of cells packed against each other, as in a
// section, with the capillary's channel left open between them. In a human islet the kinds are intermingled: beta
// cells the majority, alpha cells scattered all through, a few delta cells.
const CAP_U = 'M-1.3 -0.66 C-0.92 -0.6 -0.72 -0.32 -0.44 -0.26 C-0.14 -0.2 0.12 -0.28 0.2 -0.02 C0.27 0.2 -0.04 0.32 -0.02 0.62 C0 0.8 0 1 0 1.4';
const TESS = (() => {
  const rnd = k => { const v = Math.sin(k * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  const cap = Array.from(samplePath(CAP_U, 90)).filter(p => Math.hypot(p[0], p[1]) < 1.02), seeds = [], gap = 0.335;
  let k = 0;
  for (let r = -3; r <= 3; r++) for (let c = -4; c <= 4; c++) {
    k++;
    const u = (c + (r & 1 ? 0.5 : 0)) * gap + (rnd(k) - 0.5) * 0.1, v = r * gap * 0.88 + (rnd(k + 90) - 0.5) * 0.1;
    if (Math.hypot(u, v) > 0.9 || cap.some(p => Math.hypot(p[0] - u, p[1] - v) < 0.15)) continue;
    seeds.push([u, v]);
  }
  const all = [...seeds, ...cap.filter((_, i) => i % 5 === 0)];
  const clip = (poly, a, b) => {
    // keep the side of the perpendicular bisector of ab that holds a
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = b[0] - a[0], ny = b[1] - a[1], side = p => (p[0] - mx) * nx + (p[1] - my) * ny, out = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
      if (sp <= 0) out.push(p);
      if (sp * sq < 0) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    });
    return out;
  };
  const disc = Array.from({ length: 36 }, (_, i) => [0.99 * Math.cos(i * TAU / 36), 0.99 * Math.sin(i * TAU / 36)]);
  return seeds.map((a, i) => {
    let poly = disc;
    for (const b of all) if (b !== a) poly = clip(poly, a, b);
    // drop the arc's many short edges, then find the centroid and an even radius
    poly = poly.filter((p, j) => { const q = poly[(j + 1) % poly.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
    let A = 0, cx = 0, cy = 0;
    poly.forEach((p, j) => { const q = poly[(j + 1) % poly.length], z = p[0] * q[1] - q[0] * p[1]; A += z; cx += (p[0] + q[0]) * z; cy += (p[1] + q[1]) * z; });
    cx /= 3 * A; cy /= 3 * A;
    const kind = i % 11 === 5 ? 'd' : (i * 7 + 3) % 10 < 3 ? 'a' : 'b';
    return { c: [cx, cy], r: Math.sqrt(Math.abs(A) / 2 / Math.PI), poly, kind, i };
  });
})();
// A polygon with its corners rounded, shrunk a little toward its centre so that neighbours keep a thin gap.
const rounded = (poly, c, k, map) => {
  const q = poly.map(p => map([c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k])), n = q.length, L = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return q.map((p, i) => { const a = L(p, q[(i - 1 + n) % n], 0.32), b = L(p, q[(i + 1) % n], 0.32); return `${i ? 'L' : 'M'}${f(a[0])} ${f(a[1])} Q${f(p[0])} ${f(p[1])} ${f(b[0])} ${f(b[1])}`; }).join(' ') + ' Z';
};
// Acini: the enzyme-making tissue round every islet. Each is a rosette of wedge cells about a tiny lumen, nuclei at
// the outside, enzyme granules toward the lumen.
function acinus(x, y, r, seed) {
  const N = P.pancreas, n = 7;
  let o = `<path d="${blob(x, y, r, { wobble: 0.07, seed })}" fill="${N.base}" stroke="${N.line}" stroke-width="1.25"/>`, sp = '', nu = '', gr = '';
  for (let i = 0; i < n; i++) {
    const a = (i + (seed % 5) * 0.2) / n * TAU, b = a + Math.PI / n, c = Math.cos, d = Math.sin;
    sp += `M${f(x + r * 0.2 * c(a))} ${f(y + r * 0.2 * d(a))} L${f(x + r * 0.94 * c(a))} ${f(y + r * 0.94 * d(a))} `;
    nu += `<circle cx="${f(x + r * 0.7 * c(b))}" cy="${f(y + r * 0.7 * d(b))}" r="${f(r * 0.14)}"/>`;
    gr += [0.34, 0.46].map((k, j) => `<circle cx="${f(x + r * k * c(b + (j ? 0.16 : -0.12)))}" cy="${f(y + r * k * d(b + (j ? 0.16 : -0.12)))}" r="${f(Math.max(0.8, r * 0.05))}"/>`).join('');
  }
  o += `<path d="${sp}" stroke="${N.lo}" stroke-width="1"/><g fill="${P.nucleus.base}">${nu}</g><g fill="${N.line}" fill-opacity=".7" class="ax-d2">${gr}</g><circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.13)}" fill="${P.ui.panel}" stroke="${N.line}" stroke-width=".9"/>`;
  return o;
}
// An islet of Langerhans in section, in the acinar tissue that surrounds it. r: the islet's radius; field: how far the
// acini reach (for a lens, its radius). glowBeta, glowAlpha 0..1: those cells answer (washed and rimmed in blue).
// dimBeta, dimAlpha 0..1: those cells rest. lost 0..1: beta cells lose their granules and fade to empty outlines while
// alpha cells stay. tcells 0..1: lymphocytes move in from the rim. phase: the red cells drift.
// Anchor: centre. Parts: islet, beta, alpha, blood (its capillary), attack. at.pick(kind, [ux, uy]): the centre of the
// cell of that kind lying furthest along a direction, for a leader.
export function islet({ x, y, r = 70, field, glowBeta = 0, glowAlpha = 0, dimBeta = 0, dimAlpha = 0, lost = 0, tcells = 0, phase = 0, key = 'is', capillary = true }) {
  const I = P.islet, U = P.ui, R = field ?? r * 1.34, ra = Math.max(8, r * 0.2), w = r > 40 ? 1.4 : 1.1, map = ([u, v]) => [x + u * r, y + v * r];
  let ac = `<circle cx="${f(x)}" cy="${f(y)}" r="${f(R + 2)}" fill="${mix(P.pancreas.hi, U.panel, 0.45)}"/>`, k = 0;
  for (let q = r + ra * 1.02; q < R + ra; q += ra * 1.86) {
    const n = Math.round(TAU * q / (ra * 2.06));
    for (let i = 0; i < n; i++) { const a = (i + (k % 2) * 0.5) / n * TAU; ac += acinus(x + q * Math.cos(a), y + q * Math.sin(a), ra * 0.97, 3 + i + k * 5); }
    k++;
  }
  ac += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${mix(I.base, U.panel, 0.35)}" stroke="${I.line}" stroke-width="1.5"/>`;
  const cells = { b: '', a: '', d: '' };
  for (const c of TESS) {
    const d = rounded(c.poly, c.c, 0.93, map), [cx, cy] = map(c.c), cr = c.r * r;
    const horm = c.kind === 'b' ? P.insulin : c.kind === 'a' ? P.glucagon : null, glow = c.kind === 'b' ? glowBeta : c.kind === 'a' ? glowAlpha : 0, dim = c.kind === 'b' ? dimBeta : c.kind === 'a' ? dimAlpha : 0;
    const gone = c.kind === 'b' ? clamp(lost * 1.5 - (c.i % 5) * 0.12) : 0;
    let base = horm ? mix(I.base, horm.base, c.kind === 'b' ? 0.2 : 0.24) : mix(I.base, U.muted, 0.12), line = horm ? mix(horm.line, horm.base, 0.45) : U.muted;
    if (glow > 0.01) { base = mix(base, mix(U.blueWash, horm.base, 0.12), glow); line = mix(line, U.blue, glow); }
    let g = `<path d="${d}" fill="${gone > 0.02 ? mix(base, U.panel, 0.85 * gone) : base}" stroke="${mix(line, U.muted, gone)}" stroke-width="${f(w + 1.1 * glow)}"${gone > 0.5 ? ' stroke-dasharray="3 2.5"' : ''} stroke-linejoin="round"/>`;
    const inner = `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(cr * 0.36)}" fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width="${r > 40 ? 1 : 0.8}"/>`
      + (horm ? `<g fill="${horm.base}">${Array.from({ length: r > 40 ? 9 : 5 }, (_, j) => { const a = j * 2.4 + c.i, q = cr * (0.56 + 0.16 * (j % 3)); return `<circle cx="${f(cx + q * Math.cos(a))}" cy="${f(cy + q * Math.sin(a))}" r="${f(Math.max(1.1, cr * 0.105))}"/>`; }).join('')}</g>` : '');
    g += gone > 0.98 ? '' : `<g${op(1 - gone)}>${inner}</g>`;
    cells[c.kind] += `<g${op(1 - 0.6 * dim)}>${g}</g>`;
  }
  const uPts = samplePath(CAP_U, 40).map(map).filter(p => Math.hypot(p[0] - x, p[1] - y) < R + 6), capD = smooth(uPts.filter((_, i) => i % 2 === 0 || i === uPts.length - 1));
  const cap = capillary ? bloodVessel(capD, { kind: 'capillary', lumen: Math.max(4.5, r * 0.11), cells: r > 40 ? 5 : 2, phase, rx: Math.max(2.4, r * 0.055) }) : '';
  let tc = '';
  if (tcells > 0.01) {
    [[-0.86, 0.42], [0.72, -0.62], [0.88, 0.34], [-0.36, 0.86], [-0.3, -0.92], [0.42, 0.62], [-0.62, -0.02], [0.3, -0.52]].forEach(([u, v], i) => {
      const kk = clamp(tcells * 1.5 - i * 0.07), m = lerp(1.5, 0.98, kk), tr = Math.max(5.5, r * 0.125), cx = x + u * r * m, cy = y + v * r * m;
      tc += `<g${op(clamp(kk * 2.5))}><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(tr)}" fill="${P.lymphocyte.base}" stroke="${U.red}" stroke-width="1.8"/><circle cx="${f(cx + 0.5)}" cy="${f(cy + 0.4)}" r="${f(tr * 0.66)}" fill="${P.nucleus.lo}" stroke="${P.nucleus.line}" stroke-width=".9"/></g>`;
    });
  }
  const svg = `<g data-part="islet">${ac}${cells.d}</g><g data-part="beta">${cells.b}</g><g data-part="alpha">${cells.a}</g>${cap}${tc ? `<g data-part="attack">${tc}</g>` : ''}`;
  const pick = (kind, [ux, uy]) => { const kd = kind[0], best = TESS.filter(c => c.kind === kd).reduce((m, c) => { const q = c.c[0] * ux + c.c[1] * uy; return q > m.q ? { q, c } : m; }, { q: -9 }).c, [cx, cy] = map(best.c); return [cx + ux * best.r * r * 0.62, cy + uy * best.r * r * 0.62]; };
  return { svg, at: { centre: [x, y], pick, capD, capIn: uPts[0], out: uPts[uPts.length - 1], top: [x, y - r] } };
}
// The same islet seen in a lens (a round frame); from: the small circle on the organ it is enlarged from.
export function isletLens({ x, y, r, R = r * 1.3, from = null, key = 'il', ...o }) {
  const isl = islet({ x, y, r, field: R, key, ...o });
  return { svg: magnifier({ from: from || { x, y: y - 1, r: 1 }, to: { x, y, r: R }, body: isl.svg, id: uid('ig-lens', key), lines: !!from }).svg, at: { ...isl.at, left: [x - R, y], right: [x + R, y], bottom: [x, y + R] } };
}

/* ---------- liver, hepatocyte, glycogen (steps 6, 8, 15) ---------- */
// The liver is the library's (lab/kit/art/body.js): large right lobe at the reader's left. Anchor: the notch between
// the lobes; box 170 x 96 from (-104, -12). Part: liver.
export const liverOrgan = ({ x, y, s = 1, key = 'lv', part = 'liver' }) => body.liver({ x, y, s, key: `ig-${key}`, parts: { liver: part } });

// Glycogen: a branched granule. A central protein (glycogenin) with chains of glucose units, a branch
// every few units; `size` 0..1 shows that fraction of the units, innermost first (it grows outward and is
// broken down from the outside in). Anchor: centre; units are small hexagons.
const GLY = (() => {
  // build a branching tree once: each unit [x, y, depth order, parent]
  const units = [], q = [];
  const step = 6.2;
  for (let i = 0; i < 5; i++) q.push({ x: 0, y: 0, a: i / 5 * TAU + 0.3, gen: 0, run: 0 });
  let order = 0;
  while (q.length && units.length < 64) {
    const c = q.shift(), nx = c.x + step * Math.cos(c.a), ny = c.y + step * Math.sin(c.a);
    units.push([nx, ny, order++, c.x, c.y]);
    if (c.run < 3) q.push({ x: nx, y: ny, a: c.a + (c.run % 2 ? 0.18 : -0.18), gen: c.gen, run: c.run + 1 });
    if (c.run === 2 && c.gen < 2) q.push({ x: nx, y: ny, a: c.a + 0.85, gen: c.gen + 1, run: 0 });
  }
  return units;
})();
export function glycogen({ x, y, size = 1, s = 1 }) {
  const n = Math.round(clamp(size) * GLY.length);
  let bonds = '', hexes = '';
  const hx = (cx, cy, r) => 'M' + Array.from({ length: 6 }, (_, i) => `${f(cx + r * Math.cos(i * Math.PI / 3))} ${f(cy + r * Math.sin(i * Math.PI / 3))}`).join(' L') + ' Z';
  for (let i = 0; i < n; i++) {
    const [ux, uy, , px, py] = GLY[i];
    bonds += `M${f(x + px * s)} ${f(y + py * s)} L${f(x + ux * s)} ${f(y + uy * s)} `;
    hexes += hx(x + ux * s, y + uy * s, 2.9 * s) + ' ';
  }
  return `<g data-part="glycogen">${n ? `<path d="${bonds}" stroke="${P.glucose.line}" stroke-width="1.1"/><path d="${hexes}" fill="${P.glucose.base}" stroke="${P.glucose.line}" stroke-width="0.9"/>` : ''}<circle cx="${f(x)}" cy="${f(y)}" r="${f(3.6 * s)}" fill="${P.protein.base}" stroke="${P.protein.line}" stroke-width="1.1"/></g>`;
}

// Liver cells under a lens: a sinusoid (the liver's leaky capillary, its thin lining full of gaps) runs across the top;
// under it one whole hepatocyte, its neighbours cropped round it, a bile canaliculus where two of them meet. The
// hepatocyte's upper membrane faces the blood across a narrow space. Anchor: the lens centre; R its radius.
// Returns the lens body (to clip) and at: glycogen, nucleus, top (the membrane facing the blood), blood (the
// sinusoid's midline height), src (a clear patch of cytoplasm for making glucose).
export function liverPlate({ x, y, R, glyco = 1, phase = 0, key = 'hp' }) {
  const id = uid('ig-hep', key), Cy = { hi: P.cytoplasm.hi, base: mix(P.cytoplasm.base, P.liver.hi, 0.14), lo: mix(P.cytoplasm.lo, P.liver.hi, 0.2) }, k = R / 100;
  const T = ([u, v]) => [x + u * k, y + v * k], poly = pts => rounded(pts, [0, 0], 1, T);
  const by = y - 66 * k, my = y - 36 * k;
  const cell = (pts, wd = 1.5) => `<path d="${poly(pts)}" fill="url(#${id})" stroke="${P.cytoplasm.line}" stroke-width="${wd}" stroke-linejoin="round"/>`;
  const nuc = (u, v, r) => nucleus({ x: x + u * k, y: y + v * k, r: r * k, key: `${key}${u}` }).svg.replace(/data-part="[^"]*"/g, '');
  let o = `<defs>${volumeGradient(id, Cy, [x - 70 * k, y - 40 * k, 140 * k, 130 * k])}</defs><circle cx="${f(x)}" cy="${f(y)}" r="${f(R + 2)}" fill="${mix(P.cytoplasm.line, P.ui.panel, 0.55)}"/>`;
  // neighbours, then the whole cell
  o += cell([[-130, -36], [-74, -36], [-66, 8], [-80, 52], [-130, 60]], 1.2) + cell([[130, -36], [78, -36], [70, 4], [84, 50], [130, 60]], 1.2) + cell([[-78, 56], [-62, 50], [-20, 76], [-24, 130], [-120, 130]], 1.2) + cell([[82, 54], [60, 50], [-14, 76], [-18, 130], [120, 130]], 1.2);
  o += nuc(-104, 14, 17) + nuc(108, 10, 17) + nuc(34, 96, 16);
  o += `<g data-part="liver">${cell([[-70, -36], [74, -36], [66, 4], [79, 49], [54, 47], [-17, 72], [-60, 47], [-76, 50], [-62, 6]])}</g>`;
  // the bile canaliculus: a small sealed channel between three cells
  o += `<circle cx="${f(x - 70 * k)}" cy="${f(y + 52 * k)}" r="${f(5 * k)}" fill="${P.gallbladder.base}" fill-opacity=".75" stroke="${P.gallbladder.line}" stroke-width="1.1"/><circle cx="${f(x + 80 * k)}" cy="${f(y + 52 * k)}" r="${f(5 * k)}" fill="${P.gallbladder.base}" fill-opacity=".75" stroke="${P.gallbladder.line}" stroke-width="1.1"/>`;
  // the sinusoid: plasma, red cells, a lining with gaps
  o += `<g data-part="blood"><rect x="${f(x - R - 2)}" y="${f(by - 26 * k)}" width="${f(2 * R + 4)}" height="${f(48 * k)}" fill="${PLASMA.base}"/>`;
  for (const yy of [by - 26 * k, by + 22 * k]) o += `<path d="M${f(x - R)} ${f(yy)} H${f(x + R)}" stroke="${P.capillary.line}" stroke-width="4.6" stroke-dasharray="${f(22 * k)} ${f(5 * k)}"/><path d="M${f(x - R)} ${f(yy)} H${f(x + R)}" stroke="${P.capillary.base}" stroke-width="2.2" stroke-dasharray="${f(22 * k)} ${f(5 * k)}"/>`;
  for (let i = 0; i < 3; i++) { const u = ((phase + i / 3) % 1 + 1) % 1; o += rbcMark(x - R + u * 2 * R, by + (i % 2 ? 7 : -8) * k, { ox: 0.8, rx: 8 * k, angle: i % 2 ? 14 : -10 }); }
  o += '</g>';
  o += nuc(-44, 14, 18);
  const gp = [x + 32 * k, y + 16 * k];
  o += glycogen({ x: gp[0], y: gp[1], size: glyco, s: k * 0.86 });
  return { svg: o, at: { glycogen: gp, nucleus: T([-44, 14]), top: [x, my], blood: by, src: T([-24, 48]), k } };
}

/* ---------- membrane pieces (steps 5, 6, 13, 14) ---------- */
// The insulin receptor, a receptor tyrosine kinase: two alpha subunits outside the cell form the binding
// pocket, two beta subunits cross the membrane and end in kinase domains inside, which carry phosphate
// marks once insulin has bound. Anchor: membrane midline at the receptor's axis; native about 44 x 96
// (outside up). bound 0..1 drops an insulin into the pocket; phospho 0..1 lights the kinase phosphates.
export function receptor({ x, y, s = 1, bound = 0, phospho = 0, mw = 12, insulinFrom = 46, lit = 0 }) {
  const c = P.protein, c2 = P.protein2, w = 1.5 / s, h = mw / 2;
  let o = '';
  // beta subunits: stalks through the membrane, kinase blocks below
  for (const sg of [-1, 1]) {
    o += `<rect x="${sg < 0 ? -9 : 3}" y="${-h - 6}" width="6" height="${mw + 14}" rx="2.5" fill="${c.base}" stroke="${c.line}" stroke-width="${f(w)}"/>`;
    o += `<rect x="${sg < 0 ? -17 : 2}" y="${h + 8}" width="15" height="18" rx="5" fill="${c.base}" stroke="${c.line}" stroke-width="${f(w)}"/>`;
    o += `<rect x="${sg < 0 ? -15 : 4}" y="${h + 10}" width="5" height="7" rx="2.5" fill="${c.hi}" class="ax-d2"/>`;
  }
  // alpha subunits: two cupped lobes outside, the pocket between them
  const lobe = sg => `M${sg * 3} ${-h - 4} C${sg * 3} ${-h - 14} ${sg * 20} ${-h - 14} ${sg * 21} ${-h - 26} C${sg * 22} ${-h - 36} ${sg * 12} ${-h - 40} ${sg * 7} ${-h - 32} C${sg * 5} ${-h - 26} ${sg * 6} ${-h - 20} ${sg * 2} ${-h - 16} Z`;
  if (lit > 0.01) o += [-1, 1].map(sg => `<path d="${lobe(sg)}" fill="none" stroke="${P.ui.blueWash}" stroke-width="${f(6 * lit)}" stroke-linejoin="round"/>`).join('');
  o += [-1, 1].map(sg => `<path d="${lobe(sg)}" fill="${c2.base}" stroke="${c2.line}" stroke-width="${f(w)}" stroke-linejoin="round"/>`).join('');
  o += `<path d="M-3 ${-h - 12} L3 ${-h - 12}" stroke="${P.sulfur.base}" stroke-width="2" class="ax-d2"/>`;
  // phosphates on the kinase domains
  if (phospho > 0.01) o += [[-13, h + 30], [13, h + 30], [-21, h + 18], [21, h + 18]].map(([px, py]) => `<g${op(phospho)}><circle cx="${px}" cy="${py}" r="4.2" fill="${P.po4.base}" stroke="${P.po4.line}" stroke-width="${f(1.1 / s)}"/><circle cx="${px}" cy="${py}" r="1.6" fill="${P.ui.paper}"/></g>`).join('');
  let insul = '';
  if (bound > 0.01) insul = ins(x, y + (-h - 30 - (1 - bound) * insulinFrom) * s, Math.min(1, bound * 3), 0.5 * s, 90);
  return { svg: `<g data-part="receptor"><g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})">${o}</g></g>` + (insul ? `<g data-part="insulin">${insul}</g>` : ''), at: { pocket: [x, y + (-h - 28) * s], kinase: [x, y + (h + 18) * s], top: [x, y + (-h - 40) * s], bottom: [x, y + (h + 28) * s] } };
}

// A cell membrane, horizontal, centred on y, mw thick: two leaflets of lipids, heads out and tails in, on a golden core.
export function membrane(x0, x1, y, mw = 12) {
  const c = P.lipidHead, h = mw / 2, r = Math.min(2.3, mw * 0.17), step = r * 2.25;
  let heads = '', tails = '';
  for (let hx = x0 + r + 0.6; hx < x1 - r; hx += step) {
    for (const k of [-1, 1]) {
      const hy = y + k * (h - r);
      heads += `M${f(hx + r)} ${f(hy)} A${f(r)} ${f(r)} 0 1 1 ${f(hx + r)} ${f(hy - 0.01)} Z `;
      tails += `M${f(hx - r * 0.45)} ${f(hy - k * r)} L${f(hx - r * 0.35)} ${f(y + k * 0.7)} M${f(hx + r * 0.45)} ${f(hy - k * r)} L${f(hx + r * 0.55)} ${f(y + k * 0.7)} `;
    }
  }
  return `<g data-part="membrane"><rect x="${f(x0)}" y="${f(y - h + r)}" width="${f(x1 - x0)}" height="${f(mw - 2 * r)}" fill="${P.bilayerCore.base}"/><path d="${tails}" stroke="${P.lipidTail.line}" stroke-width=".9" class="ax-d2"/><path d="${heads}" fill="${c.base}" stroke="${c.line}" stroke-width=".9"/></g>`;
}

// GLUT4, a 12-helix uniporter, as a transmembrane barrel: two rounded half-cylinders with a channel
// between them. Anchor: membrane midline. open 0..1 lights the channel. part given by the caller.
export function glut({ x, y, s = 1, mw = 12, a = 1, lit = 0 }) {
  if (a <= 0.01) return '';
  const c = P.protein, w = 1.5 / s, H = mw + 16;
  let o = '';
  if (lit > 0.01) o += `<rect x="-14" y="${-H / 2 - 2}" width="28" height="${H + 4}" rx="9" fill="none" stroke="${P.ui.blueWash}" stroke-width="${f(6 * lit)}"/>`;
  o += `<rect x="-2.4" y="${-H / 2 + 2}" width="4.8" height="${H - 4}" fill="${P.space.ecf}"/>`;
  for (const sg of [-1, 1]) {
    o += `<rect x="${sg < 0 ? -12 : 2.6}" y="${-H / 2}" width="9.4" height="${H}" rx="4.7" fill="${c.base}" stroke="${c.line}" stroke-width="${f(w)}"/>`;
    o += `<path d="M${sg < 0 ? -7.3 : 7.3} ${-H / 2 + 3} V${H / 2 - 3}" stroke="${c.lo}" stroke-width="${f(0.9 / s)}" class="ax-d2"/>`;
    o += `<rect x="${sg < 0 ? -10.5 : 4}" y="${-H / 2 + 2}" width="2.6" height="${H * 0.45}" rx="1.3" fill="${c.hi}" class="ax-d2"/>`;
  }
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})"${op(a)}>${o}</g>`;
}

/* ---------- the small intestine wall (steps 2, 4, 19) ---------- */
// The lining of the small intestine in section: finger-shaped villi, each covered by one layer of tall absorbing cells
// with their brush border toward the food, a capillary loop close under them, and crypts between the villi. The loops
// drain into a vein along the base, which leaves at the right. n villi in a box w x h; anchor top-left. lCell: the villus
// whose right side holds an enteroendocrine L cell (GLP-1), lit 0..1. Parts: gut, blood, glp1.
// at: tips, mids (the tip of each capillary loop), venY, lcell, epi(k): a point on villus k's left side.
export function villusWall({ x, y, w = 200, h = 120, n = 3, lCell = -1, lit = 0, phase = 0, key = 'vi', part = 'gut', venW = 10, ox = 0.55 }) {
  const M = P.mucosa, e = Math.min(11, w / n * 0.17), pitch = w / n, hw = pitch * 0.36, venY = y + h - venW / 2 - 9, base = venY - venW / 2 - 14, top = y + 2, crypt = base - 2, tipR = hw * 1.02;
  // the surface: down into each crypt and up over each villus
  const pts = [[x, crypt - 4]];
  const cxs = Array.from({ length: n }, (_, i) => x + (i + 0.5) * pitch), tops = cxs.map((_, i) => top + (i % 2 ? 9 : 0));
  cxs.forEach((cx, i) => {
    const t = tops[i];
    pts.push([cx - hw * 0.96, crypt - 16], [cx - hw * 0.9, (t + crypt) / 2], [cx - tipR, t + hw * 1.05], [cx - tipR * 0.68, t + hw * 0.26], [cx, t], [cx + tipR * 0.68, t + hw * 0.26], [cx + tipR, t + hw * 1.05], [cx + hw * 0.9, (t + crypt) / 2], [cx + hw * 0.96, crypt - 16]);
    if (i < n - 1) pts.push([cx + pitch / 2, crypt]);
  });
  pts.push([x + w, crypt - 4]);
  const surf = smooth(pts), S = sampleAlong(surf, Math.round(pathLength(surf) / 7.2)), nrm = S.map(([, , a]) => [-Math.sin(a * Math.PI / 180), Math.cos(a * Math.PI / 180)]);
  const inn = S.map(([px, py], i) => [px + nrm[i][0] * e, py + nrm[i][1] * e]);
  const id = uid('ig-vil', key), box = [x, top, w, h];
  const line = q => 'M' + q.map(p => `${f(p[0])} ${f(p[1])}`).join(' L');
  let o = `<defs>${volumeGradient(id, { hi: mix(M.hi, P.ui.panel, 0.45), base: mix(M.base, P.ui.panel, 0.5), lo: mix(M.base, P.ui.panel, 0.22) }, box)}</defs>`;
  o += `<path d="${line(S)} L${f(x + w)} ${f(y + h)} L${f(x)} ${f(y + h)} Z" fill="url(#${id})"/>`;
  // the muscle layer under it
  o += `<rect x="${f(x)}" y="${f(y + h - 6)}" width="${f(w)}" height="6" fill="${P.smooth.base}"/><path d="M${f(x)} ${f(y + h - 6)} H${f(x + w)} M${f(x)} ${f(y + h)} H${f(x + w)}" stroke="${P.smooth.line}" stroke-width="1.1"/>`;
  // the covering cells: a band, its cell borders, a nucleus low in each, the brush border
  o += `<path d="${line(S)} L${line([...inn].reverse()).slice(1)} Z" fill="${M.base}"/>`;
  o += `<path d="${S.map(([px, py], i) => `M${f(px)} ${f(py)} L${f(inn[i][0])} ${f(inn[i][1])}`).join(' ')}" stroke="${M.lo}" stroke-width=".9"/>`;
  o += `<g fill="${P.nucleus.base}">${S.slice(0, -1).map(([px, py], i) => { const [qx, qy] = S[i + 1], mx = (px + qx) / 2 + (nrm[i][0] + nrm[i + 1][0]) / 2 * e * 0.68, my = (py + qy) / 2 + (nrm[i][1] + nrm[i + 1][1]) / 2 * e * 0.68; return `<circle cx="${f(mx)}" cy="${f(my)}" r="${f(e * 0.17)}"/>`; }).join('')}</g>`;
  o += `<path d="${line(inn)}" fill="none" stroke="${M.line}" stroke-opacity=".75" stroke-width="1"/>`;
  o += `<path d="${line(S)}" fill="none" stroke="${M.line}" stroke-width="3.6" stroke-linejoin="round"/><path d="${line(S)}" fill="none" stroke="${M.hi}" stroke-width="1.8" stroke-dasharray="1.6 1.1"/>`;
  // a capillary loop in each villus, both limbs close under the cells; they drain into the vein below
  let caps = '';
  const mids = [];
  cxs.forEach((cx, i) => {
    const g = hw - e - 4.5, t = tops[i] + e + 5.5;
    caps += bloodVessel(`M${f(cx - g)} ${f(venY)} V${f(t + g)} C${f(cx - g)} ${f(t - g * 0.32)} ${f(cx + g)} ${f(t - g * 0.32)} ${f(cx + g)} ${f(t + g)} V${f(venY)}`, { kind: 'capillary', lumen: 4.6, cells: 6, phase: phase + i * 0.3, rx: 2.7, ox: 0.8 });
    mids.push([cx, t]);
  });
  caps += bloodVessel(`M${f(x + 5)} ${f(venY)} H${f(x + w)}`, { kind: 'venule', lumen: venW, phase, ox });
  let lc = '', lAt = null;
  if (lCell >= 0 && lCell < n) {
    // an L cell among the covering cells on the villus's right side: open to the food by a thin neck, its granules at
    // the base, next to the capillary
    const tx = cxs[lCell] + hw * 0.9, ty = (tops[lCell] + crypt) / 2, i0 = S.reduce((b, p, i) => { const d = Math.hypot(p[0] - tx, p[1] - ty); return d < b[0] ? [d, i] : b; }, [1e9, 0])[1];
    const [sx, sy] = S[i0], [nx, ny] = nrm[i0], tan = [-ny, nx], q = (a, b) => `${f(sx + nx * a * e + tan[0] * b * e)} ${f(sy + ny * a * e + tan[1] * b * e)}`;
    const d = `M${q(-0.12, -0.22)} C${q(0.3, -0.3)} ${q(0.5, -1)} ${q(1.02, -1.05)} C${q(1.25, -0.4)} ${q(1.25, 0.4)} ${q(1.02, 1.05)} C${q(0.5, 1)} ${q(0.3, 0.3)} ${q(-0.12, 0.22)} Z`;
    const col = mix(mix(P.cytoplasm.base, P.glp1.base, 0.25), P.ui.blueWash, 0.7 * lit);
    lc = `<path d="${d}" fill="${col}" stroke="${mix(P.glp1.line, P.ui.blue, 0.8 * lit)}" stroke-width="${f(1.5 + lit)}" stroke-linejoin="round"/>` + [[0.98, -0.55], [1.02, 0], [0.98, 0.55], [0.8, -0.3], [0.8, 0.3]].map(([a, b]) => `<circle cx="${q(a, b).split(' ')[0]}" cy="${q(a, b).split(' ')[1]}" r="${f(e * 0.14)}" fill="${P.glp1.base}"/>`).join('');
    lAt = [sx + nx * e * 0.8, sy + ny * e * 0.8];
  }
  const epi = k => [cxs[k] - hw * 0.9 + e * 0.5, (tops[k] + crypt) / 2 - 6];
  return { svg: `<g data-part="${part}">${o}</g>${caps}${lc ? `<g data-part="glp1">${lc}</g>` : ''}`, at: { tips: cxs.map((cx, i) => [cx, tops[i]]), mids, cxs, venY, lcell: lAt, epi, hw, loop: hw - e - 4.5, out: [x + w, venY] } };
}

/* ---------- props: pen, tablet ---------- */
// An injection pen, pointing down-left by rot: a barrel with a cartridge window, dose knob and needle.
// col: the medicine's colour in the window. Anchor: needle tip.
export function pen({ x, y, rot = -40, s = 1, col = P.insulin.base, level = 1 }) {
  const w = 1.5 / s, d = P.drug;
  let o = `<path d="M0 0 V-14" stroke="${P.ui.muted}" stroke-width="${f(1.4 / s)}"/>`;
  o += `<rect x="-4" y="-22" width="8" height="8" rx="1.5" fill="${P.ui.paper}" stroke="${d.line}" stroke-width="${f(w)}"/>`;
  o += `<rect x="-8" y="-86" width="16" height="64" rx="5" fill="${P.ui.paper}" stroke="${d.line}" stroke-width="${f(w)}"/>`;
  o += `<rect x="-4.5" y="${f(-34 - 26 * level)}" width="9" height="${f(26 * level)}" rx="2" fill="${col}"/><rect x="-4.5" y="-60" width="9" height="26" rx="2" fill="none" stroke="${d.line}" stroke-width="${f(1 / s)}"/>`;
  o += `<rect x="-6" y="-100" width="12" height="14" rx="3" fill="${d.base}" stroke="${d.line}" stroke-width="${f(w)}"/>`;
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(s)})">${o}</g>`;
}
// A tablet: a white oval with a score line and a drug-purple outline. Anchor: centre.
export const tablet = (x, y, s = 1, a = 1) => a <= 0.01 ? '' : `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})"${op(a)}><ellipse cx="0" cy="0" rx="13" ry="8" fill="${P.ui.paper}" stroke="${P.drug.line}" stroke-width="${f(1.6 / s)}"/><path d="M0 -7 V7" stroke="${P.drug.line}" stroke-width="${f(1.1 / s)}"/><ellipse cx="-5" cy="-3" rx="4" ry="2" fill="${P.ui.white}" fill-opacity=".7"/></g>`;

/* ---------- stomach (step 18), skin (step 14) ---------- */
// The stomach is the library's, with the start of the duodenum added at its outlet. Anchor: where the food pipe
// enters; box 104 x 122 from (-44, -26). at.out: the outlet, where the sphincter sits.
export function stomachOrgan({ x, y, s = 1, key = 'st', part = 'stomach' }) {
  const st = body.stomach({ x, y, s, key: `ig-${key}`, parts: { stomach: part } }), M = P.mucosa, Q = (a, b) => [x + a * s, y + b * s];
  const duo = `M${Q(-40, 78).map(f).join(' ')} C${Q(-56, 78).map(f).join(' ')} ${Q(-68, 84).map(f).join(' ')} ${Q(-70, 104).map(f).join(' ')}`;
  const tubeD = `<path d="${duo}" fill="none" stroke="${M.line}" stroke-width="${f(19 * s)}"/><path d="${duo}" fill="none" stroke="${M.base}" stroke-width="${f(19 * s - 3.4)}"/>`;
  const ring = `<path d="M${Q(-44, 67).map(f).join(' ')} V${f(y + 89 * s)}" stroke="${M.line}" stroke-width="${f(6 * s)}" stroke-linecap="round"/><path d="M${Q(-44, 68).map(f).join(' ')} V${f(y + 88 * s)}" stroke="${M.lo}" stroke-width="${f(6 * s - 2.4)}" stroke-linecap="round"/>`;
  return { svg: `<g data-part="${part}">${tubeD}</g>${st.svg}<g data-part="${part}">${ring}</g>`, at: { ...st.at, out: Q(-44, 78), duo } };
}

// Skin in section: the epidermis, its lower edge folded into the dermis; the dermis with its collagen; the fat under it,
// where insulin is injected, with a capillary running through. Anchor: top-left; box w x h. at.capY(x): the capillary's
// height at x.
export function skinCorner({ x, y, w = 160, h = 130, key = 'sk' }) {
  const ep = 15, de = h * 0.3, id = uid('ig-skin', key), n = Math.round(w / 15), E = P.epidermis, D = P.dermis, fy = y + ep + de;
  const wave = Array.from({ length: n * 2 + 1 }, (_, i) => [x + i * w / (n * 2), y + ep + (i % 2 ? 4.5 : -2.5)]), wd = smooth(wave);
  let o = `<clipPath id="${id}"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="3"/></clipPath><g clip-path="url(#${id})"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${P.lipid.lo}"/>`;
  // fat cells, packed
  const r = 13.5;
  for (let q = 0; q * r * 1.72 < h; q++) for (let c = -1; c * r * 2 < w + r; c++) {
    const cx = x + c * r * 2 + (q % 2 ? r : 0) + 4, cy = fy + r * 0.8 + q * r * 1.72;
    if (cy > y + h + r) continue;
    o += `<path d="${blob(cx, cy, r * 1.03, { wobble: 0.05, seed: q * 9 + c + 4 })}" fill="${P.lipid.base}" stroke="${P.lipid.line}" stroke-width="1.1"/>` + spec(cx - 4, cy - 5, 3.6, 2, -25);
  }
  o += `<path d="M${f(x)} ${f(y)} H${f(x + w)} V${f(fy)} C${f(x + w * 0.75)} ${f(fy + 6)} ${f(x + w * 0.5)} ${f(fy - 5)} ${f(x + w * 0.25)} ${f(fy + 4)} L${f(x)} ${f(fy)} Z" fill="${D.base}" stroke="${D.line}" stroke-width="1.1"/>`;
  let col = '';
  for (let i = 0; i < 9; i++) { const cx = x + 4 + (i % 3) * w / 3 + (i > 2 ? 10 : 0) + (i > 5 ? -6 : 0), cy = y + ep + 12 + Math.floor(i / 3) * 9; col += `M${f(cx)} ${f(cy)} q9 -5 18 0 t18 0 `; }
  o += `<path d="${col}" fill="none" stroke="${P.collagen.base}" stroke-width="2.6" stroke-linecap="round"/>`;
  o += `<path d="${wd} L${f(x + w)} ${f(y)} L${f(x)} ${f(y)} Z" fill="${E.base}"/><path d="${wd}" fill="none" stroke="${E.line}" stroke-width="1.1"/><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="4.5" fill="${P.corneum.base}"/>`;
  o += `<g fill="${P.nucleus.base}" fill-opacity=".7">${wave.slice(1, -1).map(([a, b], i) => `<circle cx="${f(a)}" cy="${f(b - 4)}" r="1.4"/>${i % 2 ? `<circle cx="${f(a + 3)}" cy="${f(b - 6)}" r="1.2"/>` : ''}`).join('')}</g></g>`;
  o += `<path d="M${f(x)} ${f(y)} H${f(x + w)}" stroke="${E.line}" stroke-width="1.75"/>`;
  const capY = v => y + h - 13 - 7 * Math.sin((v - x) / w * Math.PI * 1.2), capD = smooth(Array.from({ length: 9 }, (_, i) => [x + i * w / 8, capY(x + i * w / 8)]));
  o += bloodVessel(capD, { kind: 'capillary', lumen: 9, cells: 4, rx: 3.4 });
  return { svg: o, at: { capY, capD, fat: [x + w * 0.4, fy + 20], surface: [x + w * 0.5, y] } };
}

/* ---------- the body (step 11) ---------- */
// The library's trunk with this lesson's organs in it, each at the place the course's own index figure gives it:
// brain, liver, stomach, pancreas (behind the stomach, so drawn first), kidneys, the coils of the small intestine
// framed by the colon, the great vein and artery, arm muscle, and the fat under the skin. Anchor: the crown; s scales
// the 344-wide figure. at: a point on each organ.
export function wholeBody({ x, y, s = 0.5, height = 760 }) {
  const T = (a, b) => [x + a * s, y + b * s];
  const g = (part, inner) => `<g data-part="${part}">${inner}</g>`, bare = m => m.replace(/ data-part="[^"]*"/g, '');
  const t = body.torso({ s: 1, height, key: 'igw' });
  let o = bare(t.svg);
  // fat under the skin of the flanks and hips
  const fat = k => `<g${k < 0 ? ' transform="scale(-1 1)"' : ''}><path d="M105 392 C95 420 94 452 98 480 C104 520 121 556 124 600 L112 600 C110 560 94 526 90 488 C87 456 90 420 105 392 Z" fill="${P.lipid.base}" stroke="${P.lipid.line}" stroke-width="2"/></g>`;
  o += g('fat', fat(1) + fat(-1));
  // the great vessels in front of the spine
  o += g('blood', bare(bloodVessel('M-13 392 V640', { kind: 'vein', lumen: 15, cells: 0 })) + bare(bloodVessel('M14 392 V640', { lumen: 13, cells: 0 })));
  o += g('kidney', bare(kidneySection({ x: -52, y: 516, s: 0.44, side: 'right', key: 'igwr' }).svg) + bare(kidneySection({ x: 52, y: 502, s: 0.44, side: 'left', key: 'igwl' }).svg));
  // small intestine: coils below
  const coil = 'M-36 566 C-60 566 -62 590 -38 590 S-12 578 4 584 S46 566 54 584 S30 606 12 604 S-40 600 -54 616 S-30 640 -10 632 S30 622 50 632 S40 656 18 656 S-28 650 -46 658 S-30 684 -6 680 S34 672 40 684';
  const gutTube = (d, wd, m) => `<path d="${d}" fill="none" stroke="${m.line}" stroke-width="${wd}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${m.base}" stroke-width="${wd - 3.6}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${m.hi}" stroke-opacity=".6" stroke-width="${wd * 0.2}" stroke-linecap="round" transform="translate(-1.6 -2)"/>`;
  o += g('gut', gutTube(coil, 19, P.mucosa));
  o += g('pancreas', bare(body.pancreas({ x: 8, y: 470, s: 0.84, key: 'igw' }).svg));
  o += g('gut', bare(body.stomach({ x: 18, y: 392, s: 0.72, key: 'igw' }).svg));
  o += g('liver', bare(body.liver({ x: 2, y: 386, s: 0.92, key: 'igw' }).svg));
  o += g('brain', bare(body.brain({ x: 0, y: 14, s: 0.86, key: 'igw' }).svg));
  return { svg: `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})">${o}</g>`, at: { brain: T(30, 34), liver: T(-62, 410), stomach: T(44, 420), gut: T(48, 632), pancreas: T(58, 458), kidneyR: T(-66, 530), kidneyL: T(70, 516), muscle: T(-152, 300), fat: T(-116, 560), fatL: T(116, 560), arm: T(147, 396) } };
}

/* ---------- the beta cell (step 16) ---------- */
// An insulin secretory granule: a dense teal-green core in a pale halo inside a membrane. Anchor: centre.
export const granule = (x, y, r = 6, a = 1) => a <= 0.01 ? '' : `<g${op(a)}><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${P.ui.paper}" stroke="${P.lipidHead.line}" stroke-width="1.25"/><circle cx="${f(x + 0.6)}" cy="${f(y + 0.5)}" r="${f(r * 0.5)}" fill="${P.insulin.base}" stroke="${P.insulin.line}" stroke-width=".9"/></g>`;
