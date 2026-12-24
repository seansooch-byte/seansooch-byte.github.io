// Lesson 23: the drawings that are this lesson's own. The kidney, the row of tubule cells, the sensor, the ions and the
// red cells come from the shared library (/lab/kit/art/); the glands on the back of the thyroid, the parathyroid cell,
// the bone surface, the gut's villi and the C cells are drawn here, in the library's palette and line weights.
//
// Expected behaviour:
//   - Each function is pure: the same options give the same markup. Flows take a phase (0 to 1, looping).
//   - A token keeps one shape and one colour everywhere: calcium a teal square marked 2+, PTH a violet hexagon, phosphate
//     a ring, calcitriol a gold triangle, calcitonin a pale square with a dark core.
//   - No part sits inside another, and no group that is scaled holds text.
import { P, f, pt, mix, fill, smooth, cutFace, offsetPath, samplePath, blob, spec, volumeGradient, clamp, lerp, SW, D2, uid } from '/lab/kit/art/core.js';
import { ion } from '/lab/kit/art/molecules.js';
import { gpcr, nucleus } from '/lab/kit/art/cell.js';
import { rbcMark } from '/lab/kit/art/blood.js';
import { text } from '/lab/kit/draw.js';

const frac = x => x - Math.floor(x);
export const at = (op, s) => op <= 0.02 ? '' : op >= 0.99 ? s : `<g opacity="${f(op)}">${s}</g>`;
const poly = pts => `M${pts.map(pt).join(' L')}`;
export const part = (name, s) => s ? `<g data-part="${name}">${s}</g>` : '';

/* ---------- tokens ---------- */
const regular = (x, y, r, n, a0) => Array.from({ length: n }, (_, i) => { const a = a0 + i * 2 * Math.PI / n; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
function solid(pts, c, k) {
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return `<path d="${poly(pts)} Z" fill="${c.base}" stroke="${c.line}" stroke-width="1.3" stroke-linejoin="round"/><path d="${poly(pts.map(([x, y]) => [cx + (x - cx) * 0.45 - 1.2 * k, cy + (y - cy) * 0.45 - 1.4 * k]))} Z" fill="${mix(c.base, P.ui.white, 0.42)}" fill-opacity=".55"/>`;
}
export const ca = (x, y, k = 1, op = 1) => at(op, ion('ca', { x, y, s: 0.86 * k, part: false }).svg);
export const po4 = (x, y, k = 1, op = 1) => at(op, ion('po4', { x, y, s: 0.86 * k, part: false }).svg);
export const pth = (x, y, k = 1, op = 1) => at(op, solid(regular(x, y, 7.6 * k, 6, Math.PI / 6), P.pth, k));
export const ct = (x, y, k = 1, op = 1) => { const s = 7 * k, c = 2.8 * k; return at(op, `<rect x="${f(x - s)}" y="${f(y - s)}" width="${f(2 * s)}" height="${f(2 * s)}" fill="${mix(P.calcitonin.base, P.ui.white, 0.62)}" stroke="${P.calcitonin.line}" stroke-width="1.6"/><rect x="${f(x - c)}" y="${f(y - c)}" width="${f(2 * c)}" height="${f(2 * c)}" fill="${P.calcitonin.base}" stroke="${P.calcitonin.line}" stroke-width=".9"/>`); };
// Vitamin D: a triangle that gains a corner knob each time it is changed, and full colour with the second. on 0, 1 or 2.
export function vitD(x, y, k = 1, on = 2, op = 1) {
  const c = on >= 2 ? P.calcitriol : { base: mix(P.calcitriol.base, P.ui.white, on ? 0.45 : 0.75), line: P.calcitriol.line }, t = regular(x, y + 1.6 * k, 9 * k, 3, -Math.PI / 2);
  const knob = ([a, b]) => `<circle cx="${f(a)}" cy="${f(b)}" r="${f(3 * k)}" fill="${P.oxygen.base}" stroke="${P.oxygen.line}" stroke-width="1"/>`;
  return at(op, solid(t, c, k) + (on >= 1 ? knob(t[2]) : '') + (on >= 2 ? knob(t[1]) : ''));
}
const TOKEN = { ca, po4, pth, ct, ctr: (x, y, k, op) => vitD(x, y, k, 2, op) };
export const PART = { ca: 'calcium', po4: 'phosphate', pth: 'pth', ct: 'calcitonin', ctr: 'calcitriol' };
// n tokens riding a list of points (or a path) at a phase, fading in at the start and out at the end. count may be a fraction.
export function ride(kind, road, count, phase, { k = 1, op = 1, name = PART[kind], spread = 0 } = {}) {
  const pts = typeof road === 'string' ? samplePath(road, 24) : road, cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const N = Math.ceil(count - 0.02); let s = '';
  for (let j = 0; j < N; j++) {
    const u = frac(phase + j / Math.max(N, 1)), L = u * cum[cum.length - 1]; let i = 1; while (i < cum.length - 1 && cum[i] < L) i++;
    const q = (L - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), a = pts[i - 1], b = pts[i], side = spread ? (j % 2 ? spread : -spread) : 0;
    s += TOKEN[kind](lerp(a[0], b[0], q) + side, lerp(a[1], b[1], q) + side * 0.4, k, op * clamp(count - j, 0, 1) * Math.min(1, u * 8, (1 - u) * 8));
  }
  return part(name, s);
}

/* ---------- where things sit in blood ---------- */
const SEATS = [[0.06, 0.3], [0.2, 0.72], [0.33, 0.28], [0.47, 0.6], [0.6, 0.8], [0.74, 0.7], [0.88, 0.34], [0.13, 0.78], [0.27, 0.5], [0.4, 0.8], [0.54, 0.24], [0.67, 0.55], [0.81, 0.24], [0.94, 0.74], [0.02, 0.6], [0.985, 0.4]];
// blood({ x, y, w, h, n: { ca, po4, pth }, phase }) one stretch of vessel, its wall above (or none), and what is in it.
export function blood({ x, y, w, h, n = {}, phase = 0, wall = true, key = 'b', rows = 1, k = 1, cells = 5 }) {
  const C = P.capillary; let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${P.plasma.base}"/>`;
  for (let i = 0; i < cells; i++) s += rbcMark(x + frac((i + 0.35) / cells + phase * 0.06) * w, y + h * (i % 2 ? 0.3 : 0.7), { rx: 6.4, angle: i * 50, opacity: 0.55 });
  if (wall) for (const [wy, on] of [[y, wall !== 'bottom'], [y + h, wall !== 'top']]) if (on) s += `<rect x="${x}" y="${f(wy - 3)}" width="${w}" height="6" fill="${C.base}" stroke="${C.line}" stroke-width="1.1"/>`;
  s = part('blood', s);
  let seat = 0;
  for (const [kind, count] of Object.entries(n)) {
    let g = '';
    for (let i = 0; i < Math.ceil(count - 0.02); i++, seat++) { const [u, v] = SEATS[(seat * 5) % SEATS.length]; g += TOKEN[kind](x + 14 + u * (w - 28) + 4 * Math.sin(6.283 * phase + seat), y + 6 + h * 0.12 + v * (h * 0.66), k, clamp(count - i, 0, 1)); }
    s += part(PART[kind], g);
  }
  return s;
}

/* ---------- 1: the three forms ---------- */
export function albumin(x, y, r, seed = 5) {
  return `<path d="${blob(x, y, r, { lobes: 4, wobble: 0.13, seed, n: 16 })}" fill="${fill('protein')}" stroke="${P.protein.line}" stroke-width="1.75"/><path class="${D2}" d="${blob(x, y, r * 0.56, { lobes: 3, wobble: 0.2, seed: seed + 4, n: 10 })}" fill="none" stroke="${P.protein.lo}" stroke-opacity=".5" stroke-width=".9"/>${spec(x - r * 0.36, y - r * 0.46, r * 0.32, r * 0.2, -20)}`;
}
export const partner = (x, y) => `<circle cx="${x}" cy="${y}" r="7.5" fill="${P.ui.ghost}" stroke="${P.ui.muted}" stroke-width="1.3"/><path d="M${x - 3.6} ${y} L${x + 3.6} ${y}" stroke="${P.ui.white}" stroke-width="1.9" stroke-linecap="round"/>`;

/* ---------- the glands on the back of the thyroid ---------- */
const LOBE_L = [[206, 16], [218, 24], [227, 44], [231, 72], [229, 98], [220, 116], [202, 124], [186, 118], [177, 98], [178, 66], [188, 36]], mirror = pts => pts.map(([x, y]) => [480 - x, y]);
const GLANDS = [[203, 60], [277, 60], [198, 104], [282, 104]], VEINS = ['M201 118 C200 130 199 140 199 154', 'M279 118 C280 130 281 140 281 154'];
/* neck({ x, y, s, size: [4], fade 0..1, ghost 0..1, out 0..2 (PTH leaving), phase }) The thyroid from behind, the windpipe
   between its lobes, four parathyroid glands on it, and the two veins that leave below. Native x 176 to 304, y 4 to 154. */
export function neck({ x = 0, y = 0, s = 1, key = 'n', size = [1, 1, 1, 1], fade = 0, ghost = 0, out = 1, phase = 0, lit = [] } = {}) {
  const w = t => f((SW[t] ?? t) / s), id = n => uid(`ca-${n}`, key), dL = smooth(LOBE_L, { closed: true }), dR = smooth(mirror(LOBE_L), { closed: true }), T = P.thyroid, C = P.cartilage, G = P.parathyroid;
  const septa = [[[186, 54], [204, 62], [222, 52]], [[182, 82], [204, 86], [226, 80]], [[188, 106], [206, 108], [222, 102]]];
  let o = `<defs>${volumeGradient(id('thy'), 'thyroid', [176, 14, 128, 112])}</defs>`;
  o += part('veins', VEINS.map(d => `<path d="${d}" fill="none" stroke="${P.vein.line}" stroke-width="13"/><path d="${d}" fill="none" stroke="${P.vein.base}" stroke-width="${f(13 - 2.4 / s)}"/><path d="${d}" fill="none" stroke="${P.plasma.base}" stroke-width="8.500"/>`).join(''));
  o += part('thyroid', [dL, dR].map(d => `<path d="${d}" fill="url(#${id('thy')})" stroke="${T.line}" stroke-width="${w('outline')}"/>`).join('') + `<g class="${D2}">${[...septa, ...septa.map(mirror)].map(p => `<path d="${smooth(p)}" fill="none" stroke="${T.lo}" stroke-opacity=".5" stroke-width="${w('detail')}"/>`).join('')}</g>${spec(196, 42, 6, 11, 12)}${spec(258, 42, 6, 11, 12)}`);
  const x0 = 222, x1 = 258, y0 = 4, y1 = 142, memb = mix(C.lo, P.smooth.base, 0.45);
  let rings = '', fib = '';
  for (let v = y0 + 7; v < y1 - 2; v += 9) rings += `M${x0} ${v} L${x0 + 8} ${v + 1.5} M${x1} ${v} L${x1 - 8} ${v + 1.5} `;
  for (let u = x0 + 11; u < x1 - 9; u += 4.5) fib += `M${u} ${y0 + 2} L${u} ${y1 - 2} `;
  o += part('windpipe', `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="${C.base}" stroke="${C.line}" stroke-width="${w('outline')}"/><rect x="${x0 + 7}" y="${y0}" width="${x1 - x0 - 14}" height="${y1 - y0}" fill="${memb}"/><g class="${D2}"><path d="${rings}" stroke="${C.line}" stroke-width="${w('internal')}" stroke-linecap="round"/><path d="${fib}" stroke="${P.smooth.lo}" stroke-opacity=".35" stroke-width="${w('detail')}"/></g>${cutFace(240, y0 + 1, 18, 4.5, { wall: 'cartilage', lumen: { base: P.space.air, lo: mix(P.space.air, C.lo, 0.5) } }).svg}`);
  let g = '';
  GLANDS.forEach(([a, b], i) => {
    const k = size[i], rx = 9 * k, ry = 7 * k, tone = c => mix(c, P.ui.rule, 0.8 * fade);
    if (k > 0.05) g += `${lit.includes(i) ? `<ellipse cx="${a}" cy="${b}" rx="${f(rx + 4)}" ry="${f(ry + 4)}" fill="${P.ui.blueWash}" stroke="${P.ui.blue}" stroke-width="${w(1.6)}"/>` : ''}<ellipse cx="${f(a + 0.8)}" cy="${f(b + 1.3)}" rx="${f(rx)}" ry="${f(ry)}" fill="${T.lo}" opacity=".35"/><ellipse cx="${a}" cy="${b}" rx="${f(rx)}" ry="${f(ry)}" fill="${tone(G.base)}" stroke="${tone(G.line)}" stroke-width="${w('outline')}"/><ellipse cx="${f(a - rx * 0.3)}" cy="${f(b - ry * 0.35)}" rx="${f(rx * 0.4)}" ry="${f(ry * 0.32)}" fill="${tone(G.hi)}"/>`;
    if (ghost > 0.02) g += `<ellipse cx="${a}" cy="${b}" rx="9" ry="7" fill="none" stroke="${P.ui.white}" stroke-width="${w(4)}" opacity="${f(ghost * 0.8)}"/><ellipse cx="${a}" cy="${b}" rx="9" ry="7" fill="none" stroke="${P.ui.ink}" stroke-width="${w(1.7)}" stroke-dasharray="${f(5 / s)} ${f(3.5 / s)}" opacity="${f(ghost)}"/>`;
  });
  o += part('parathyroid', g);
  const road = i => [GLANDS[i], i % 2 ? [279, 122] : [201, 122], i % 2 ? [281, 154] : [199, 154]], each = out * 1.3;
  let tok = ''; for (let i = 0; i < 4; i++) tok += ride('pth', road(i), (size[i] > 1.3 ? each * 2.4 : each) * (size[i] > 0.05 ? 1 : 0), phase + i * 0.29, { k: 0.95 / s, name: '' }).replace(/^<g data-part="">|<\/g>$/g, '');
  o += part('pth', tok);
  const m = ([p, q]) => [x + p * s, y + q * s];
  return { svg: `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})">${o}</g>`, at: { gland: GLANDS.map(m), lobe: m([182, 80]), lobeR: m([298, 80]), pipe: m([240, 18]), veinL: m([199, 154]), veinR: m([281, 154]) } };
}

/* ---------- one parathyroid cell ---------- */
/* chief({ x, y, w, h, calcium 0..1 (in the blood), out 0..1 (PTH leaving), phase }) Blood above, the cell below with its
   calcium sensors in the skin that faces the blood. */
export function chief({ x = 12, y = 32, w = 456, h = 316, calcium = 1, out = 0, phase = 0, key = 'c' }) {
  const bh = 88, mem = y + bh + 42, id = uid('ca-chief', key), seat = i => x + w * [0.17, 0.5, 0.83][i];
  let s = `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id})"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${P.space.ecf}"/>`;
  const dome = u => mem - 8 * Math.sin(Math.PI * (u - x) / w), top = []; for (let u = x - 6; u <= x + w + 6; u += 18) top.push([u, dome(u)]);
  s += part('chief-cell', `<path d="${smooth(top)} L${x + w + 6} ${y + h + 6} L${x - 6} ${y + h + 6} Z" fill="${fill('cytoplasm')}"/><path d="${smooth(top)}" fill="none" stroke="${P.bilayerCore.line}" stroke-width="8"/><path d="${smooth(top)}" fill="none" stroke="${P.bilayerCore.base}" stroke-width="4.500"/>`);
  s += part('nucleus', nucleus({ x: x + w * 0.79, y: y + h - 66, r: 44, key: `${key}-n`, part: false }).svg.replace(/ data-part="[^"]*"/g, ''));
  s += blood({ x, y, w, h: bh, n: {}, phase, wall: 'bottom', cells: 6 });
  // calcium in the blood, and one held in each sensor while there is enough of it
  const n = lerp(3, 13, calcium); let free = '';
  for (let i = 0; i < Math.ceil(n); i++) { const [u, v] = SEATS[(i * 5) % SEATS.length]; free += ca(x + 18 + u * (w - 36) + 4 * Math.sin(6.283 * phase + i), y + 14 + v * 54, 1.25, clamp(n - i, 0, 1)); }
  let rec = '', bound = '';
  for (let i = 0; i < 3; i++) {
    const rx = seat(i), ry = dome(rx), held = clamp(calcium * 3.2 - i * 0.9, 0, 1);
    rec += gpcr({ x: rx, y: ry, s: 1.05, key: `${key}-r${i}`, part: false }).svg.replace(/ data-part="[^"]*"/g, '');
    bound += ca(rx - 1, lerp(ry - 62, ry - 26, held), 1.25, held);
  }
  // granules full of PTH: with little calcium they reach the membrane and empty into the blood
  const G = [[0.33, 0.64, 0.385], [0.07, 0.87, 0.275], [0.47, 0.8, 0.61], [0.62, 0.64, 0.715], [0.24, 0.89, 0.7], [0.56, 0.92, 0.62]];
  let gr = '';
  G.forEach(([u, v, door], i) => {
    const go = i < 4 ? clamp(out * 1.6 - i * 0.2, 0, 1) : 0, gx = lerp(x + u * w, x + door * w, go), gy = lerp(y + v * h, dome(gx) + 20, go), r = 17, open = clamp(go * 5 - 4, 0, 1);
    gr += `<circle cx="${f(gx)}" cy="${f(gy)}" r="${r}" fill="${open > 0.5 ? P.space.ecf : mix(P.cytoplasm.hi, P.ui.white, 0.5)}" stroke="${P.bilayerCore.line}" stroke-width="1.8"/>` + (open < 1 ? [[-6, -4], [6, -3], [0, 7]].map(([a, b]) => pth(gx + a, gy + b, 0.72, 1 - open)).join('') : '');
    if (open > 0.5) gr += `<path d="M${f(gx - 9)} ${f(gy - r - 6)} H${f(gx + 9)} L${f(gx + 9)} ${f(gy - r + 5)} H${f(gx - 9)} Z" fill="${P.space.ecf}"/>`;
  });
  let sent = ''; if (out > 0.4) for (const [i, door] of [0.385, 0.61, 0.275, 0.715].entries()) for (let j = 0; j < 2; j++) { const u = frac(phase * 1.3 + i * 0.27 + j * 0.5), px = x + door * w; sent += pth(px + (i % 2 ? 26 : -18) * u, lerp(dome(px) + 4, y + 24, u), 1, clamp((out - 0.4) * 2.4 - i * 0.2, 0, 1) * Math.min(1, u * 6, (1 - u) * 6)); }
  s += part('calcium-sensor', rec) + part('pth', gr + sent) + part('calcium', free + bound) + '</g>';
  return { svg: s + `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${P.ui.rule}" stroke-width="1"/>`, at: { sensor: [seat(0), mem], sensorR: [seat(1), mem], granule: [x + 0.22 * w, y + 0.88 * h], nucleus: [x + w * 0.79, y + h - 66] } };
}

/* ---------- the surface of bone ---------- */
/* boneFace({ dig 0..1 (the pit), out 0..1 (calcium leaving), hormone 0..1, phase }) */
export function boneFace({ x = 12, y = 32, w = 456, h = 316, dig = 0, out = 0, hormone = 0, message = 0, phase = 0, key = 'bo' }) {
  const id = uid('ca-bone', key), ys = y + h * 0.65, p0 = x + w * 0.5, p1 = x + w * 0.965, pc = (p0 + p1) / 2, dp = 8 + 58 * dig, bh = 58, B = P.boneCortical;
  const surf = u => u < p0 || u > p1 ? ys : ys + dp * Math.pow(Math.sin(Math.PI * (u - p0) / (p1 - p0)), 0.6) * (1 - 0.1 * Math.abs(Math.sin(3 * Math.PI * (u - p0) / (p1 - p0))));
  const top = []; for (let u = x - 4; u <= x + w + 4; u += 4) top.push([u, surf(u)]);
  let s = `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id})"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${P.space.ecf}"/>`;
  // the matrix: layers, the small spaces its cells live in, and calcium set into it
  let lam = '', lac = '', set = '';
  for (const off of [24, 48, 72, 96]) lam += `${poly(top.map(([a, b]) => [a, Math.max(b, ys) + off - (b - ys) * (off < 40 ? 0.6 : off < 60 ? 0.35 : 0.12)]))} `;
  for (const [a, b] of [[40, 34], [118, 58], [196, 30], [84, 84], [232, 88], [330, 98], [430, 92]]) lac += `<ellipse cx="${x + a}" cy="${f(ys + b)}" rx="9" ry="3.600"/>`;
  for (let i = 0; i < 22; i++) { const a = x + 16 + (i % 11) * 42 + (i > 10 ? 20 : 0), b = ys + (i > 10 ? 66 : 24) + (i * 7) % 13; if (b > surf(a) + 12 && b < y + h - 8 && a < x + w - 8) set += ca(a, b, 0.92, 0.62); }
  s += part('bone', `<path d="${poly(top)} L${x + w + 4} ${y + h + 4} L${x - 4} ${y + h + 4} Z" fill="${B.base}" stroke="${B.line}" stroke-width="1.75"/><g class="${D2}"><path d="${lam}" fill="none" stroke="${B.lo}" stroke-width="1"/><g fill="${B.lo}">${lac}</g></g>`);
  s += blood({ x, y, w, h: bh, phase, wall: 'bottom', cells: 6 });
  // the builders: a row of cells on a strip of new bone
  const oc = mix(P.cytoplasm.base, P.nucleus.hi, 0.42); let ob = `<rect x="${x}" y="${f(ys - 7)}" width="${f(p0 - x - 14)}" height="8" fill="${mix(P.collagen.base, B.hi, 0.4)}"/>`;
  for (let i = 0; i < 4; i++) { const c = x + 32 + i * 50; ob += `<path d="${smooth([[c - 22, ys - 8], [c - 23, ys - 44], [c - 14, ys - 54], [c + 12, ys - 55], [c + 22, ys - 44], [c + 22, ys - 8]], { closed: true })}" fill="${oc}" stroke="${P.nucleus.line}" stroke-width="1.75"/><circle cx="${c}" cy="${f(ys - 38)}" r="10.500" fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width="1.1"/><circle cx="${c - 3}" cy="${f(ys - 41)}" r="2.600" fill="${P.nucleolus.base}"/>`; }
  s += part('osteoblast', ob);
  // the breaker: one large cell, many nuclei, a ruffled edge pressed into the pit it digs
  const bot = []; for (let u = p0 + 5; u <= p1 - 5; u += 5) bot.push([u, surf(u) - 3 - 4 * (Math.round((u - p0) / 5) % 2)]);
  const oy = ys - 92, d = `M${pt(bot[0])} C${f(p0 - 12)} ${f(ys - 46)} ${f(p0 + 22)} ${f(oy)} ${f(pc)} ${f(oy)} C${f(p1 - 20)} ${f(oy)} ${f(p1 + 10)} ${f(ys - 44)} ${pt(bot[bot.length - 1])} L${bot.slice().reverse().map(pt).join(' L')} Z`;
  s += part('osteoclast', `<path d="${d}" fill="${mix(P.cytoplasm.base, P.marrow.hi, 0.36)}" stroke="${mix(P.cytoplasm.line, P.marrow.line, 0.5)}" stroke-width="1.75" stroke-linejoin="round"/>${spec(pc - 44, oy + 20, 26, 8, -12)}` + [[-52, -44], [-18, -60], [18, -58], [50, -42], [0, -30]].map(([a, b]) => `<ellipse cx="${f(pc + a)}" cy="${f(ys + b)}" rx="13.500" ry="10.500" fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width="1.1"/><circle cx="${f(pc + a - 3)}" cy="${f(ys + b - 2)}" r="2.800" fill="${P.nucleolus.base}"/>`).join(''));
  s += part('calcium-store', set);
  s += ride('pth', [[x + 40, y + 16], [x + 82, y + 44], [x + 76, y + 82], [x + 82, ys - 62]], 4 * hormone, phase, { k: 1.05, spread: 26 });
  if (message > 0.02) s += part('message', `<g opacity="${f(message)}">${[0, 1, 2, 3].map(i => { const u = frac(phase * 1.5 + i / 4); return `<circle cx="${f(lerp(x + 190, p0 + 34, u))}" cy="${f(ys - 74 - 14 * Math.sin(Math.PI * u))}" r="5.600" fill="${P.ui.green}" opacity="${f(Math.min(1, u * 6, (1 - u) * 6))}"/>`; }).join('')}</g>`);
  s += ride('ca', [[p0 + 26, ys + dp * 0.5], [p0 - 2, ys - 30], [p0 + 16, ys - 96], [p0 + 34, y + 26]], 4 * out, phase, { k: 1.15 }) + ride('ca', [[p1 - 24, ys + dp * 0.5], [p1 + 4, ys - 34], [p1 - 6, ys - 100], [p1 - 26, y + 26]], 3.4 * out, phase + 0.15, { k: 1.15 });
  return { svg: s + `</g><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${P.ui.rule}" stroke-width="1"/>`, at: { ob: [x + 82, ys - 8], oc: [pc, ys - 84], blood: [x + 30, y + 30] } };
}

/* ---------- two villi of the small intestine ---------- */
/* villi({ x, y, w, h, take 0..1 (calcium crossing), signal 0..1 (calcitriol at the lining), food, phase }) */
export function villi({ x = 12, y = 32, w = 456, h = 316, take = 0.5, signal = 0, food = 1, phase = 0, key = 'v' }) {
  const id = uid('ca-gut', key), M = P.mucosa, xs = [x + w * 0.24, x + w * 0.76], r = w * 0.145, b = y + h + 14, t0 = y + h * 0.12;
  let s = `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id})"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${P.space.gutLumen}"/>`, v = '', c = '';
  for (const cx of xs) {
    const shape = (hw, top) => smooth([[cx - hw * 1.08, b], [cx - hw, lerp(top, b, 0.55)], [cx - hw * 0.86, lerp(top, b, 0.18)], [cx - hw * 0.44, top + (b - top) * 0.03], [cx, top], [cx + hw * 0.44, top + (b - top) * 0.03], [cx + hw * 0.86, lerp(top, b, 0.18)], [cx + hw, lerp(top, b, 0.55)], [cx + hw * 1.08, b]]);
    const O = shape(r, t0), I = shape(r * 0.56, t0 + r * 0.5), q = samplePath(O, 34), qi = samplePath(I, 34); let walls = '', nuc = '';
    for (let i = 1; i < 33; i++) { walls += `M${pt(q[i])} L${pt(qi[i])} `; const a = [(q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2], e = [(qi[i][0] + qi[i + 1][0]) / 2, (qi[i][1] + qi[i + 1][1]) / 2]; nuc += `<circle cx="${f(lerp(a[0], e[0], 0.66))}" cy="${f(lerp(a[1], e[1], 0.66))}" r="4"/>`; }
    v += `<path d="${O} Z" fill="${fill('mucosa')}" stroke="${M.line}" stroke-width="1.75"/><path d="${offsetPath(O, -2.4, 60)}" fill="none" stroke="${M.lo}" stroke-width="4" stroke-dasharray="1.4 1.8"/><path d="${walls}" stroke="${M.line}" stroke-opacity=".5" stroke-width="1"/><g fill="${P.nucleus.base}">${nuc}</g><path d="${I} Z" fill="${P.dermis.base}" stroke="${M.line}" stroke-opacity=".6" stroke-width="1.1"/>`;
    const e = r * 0.24, cap = `M${f(cx - e)} ${b} L${f(cx - e)} ${f(t0 + r * 1.25)} Q${cx} ${f(t0 + r * 0.72)} ${f(cx + e)} ${f(t0 + r * 1.25)} L${f(cx + e)} ${b}`;
    c += `<path d="${cap}" fill="none" stroke="${P.capillary.line}" stroke-width="17"/><path d="${cap}" fill="none" stroke="${P.capillary.base}" stroke-width="14.500"/><path d="${cap}" fill="none" stroke="${P.plasma.base}" stroke-width="10.500"/>`;
  }
  s += part('villus', v) + part('blood', c);
  const mid = x + w / 2, e = r * 0.24, inner = [[xs[0], 1], [xs[1], -1]];
  // food's calcium comes down the space between; some crosses, the rest goes on
  s += ride('ca', [[mid - 18, y + 4], [mid - 10, y + h * 0.5], [mid - 14, y + h - 4]], 3.4 * food * (1.25 - 0.8 * take), phase * 0.8, { k: 1.2 }) + ride('ca', [[mid + 26, y + 4], [mid + 14, y + h * 0.6], [mid + 18, y + h - 4]], 3.2 * food * (1.25 - 0.8 * take), phase * 0.8 + 0.2, { k: 1.2 });
  inner.forEach(([cx, sg], i) => { for (const [j, q] of [0.36, 0.58].entries()) s += ride('ca', [[mid - sg * (mid - x) * 0 + (i ? 14 : -14), y + h * (q - 0.16)], [cx + sg * r * 1.02, y + h * q], [cx + sg * r * 0.5, y + h * (q + 0.04)], [cx + sg * e, y + h * (q + 0.08)], [cx + sg * e, y + h + 6]], 2.6 * food * take, phase + i * 0.4 + j * 0.27, { k: 1.15 }); });
  if (signal > 0.02) inner.forEach(([cx, sg], i) => { s += ride('ctr', [[cx - sg * e, y + h + 4], [cx - sg * e, y + h * 0.5], [cx + sg * r * 0.3, y + h * 0.36], [cx + sg * r * 0.72, y + h * 0.34]], 3.4 * signal, phase * 0.9 + i * 0.5, { k: 1.2 }); });
  return { svg: s + `</g><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${P.ui.rule}" stroke-width="1"/>`, at: { villus: [xs[1] + r * 0.6, y + h * 0.14], lumen: [mid, y + 20], blood: [xs[0], y + h] } };
}

/* ---------- the thyroid's C cells ---------- */
/* follicles({ calcium 0..1, out 0..1 (calcitonin leaving), phase }) Thyroid tissue: round follicles, a capillary between them,
   and the paler C cells tucked beside it. */
export function follicles({ x = 12, y = 32, w = 456, h = 232, calcium = 1, out = 0, phase = 0, key = 'fo' }) {
  const id = uid('ca-fol', key), T = P.thyroid, X = u => x + u * w, Y = v => y + v * h;
  let s = `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id})"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${mix(T.hi, P.ui.panel, 0.62)}"/>`;
  const F = [[0.13, 0.15, 58], [0.42, 0.08, 50], [0.68, 0.12, 54], [0.95, 0.1, 56], [0.05, 0.96, 56], [0.31, 1.0, 58], [0.6, 0.98, 54], [0.88, 0.99, 60]]; let g = '';
  for (const [u, v, r] of F) {
    const cx = X(u), cy = Y(v), n = Math.round(r / 2.8), inn = r - 13; let walls = '', nuc = '';
    for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, a2 = a + Math.PI / n; walls += `M${f(cx + inn * Math.cos(a))} ${f(cy + inn * Math.sin(a))} L${f(cx + r * Math.cos(a))} ${f(cy + r * Math.sin(a))} `; nuc += `<circle cx="${f(cx + (r - 5.6) * Math.cos(a2))}" cy="${f(cy + (r - 5.6) * Math.sin(a2))}" r="3"/>`; }
    g += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${r}" fill="${mix(T.hi, P.cytoplasm.base, 0.45)}" stroke="${T.line}" stroke-width="1.5"/><circle cx="${f(cx)}" cy="${f(cy)}" r="${inn}" fill="${P.colloid.base}" stroke="${P.colloid.line}" stroke-width="1.1"/><path d="${walls}" stroke="${T.line}" stroke-opacity=".5" stroke-width="1"/><g fill="${P.nucleus.base}">${nuc}</g>`;
  }
  s += part('follicle', g);
  const cap = `M${x - 10} ${f(Y(0.55))} C${f(X(0.2))} ${f(Y(0.6))} ${f(X(0.32))} ${f(Y(0.46))} ${f(X(0.52))} ${f(Y(0.53))} C${f(X(0.7))} ${f(Y(0.6))} ${f(X(0.84))} ${f(Y(0.48))} ${x + w + 10} ${f(Y(0.55))}`, q = samplePath(cap, 30);
  s += part('blood', `<path d="${cap}" fill="none" stroke="${P.capillary.line}" stroke-width="45"/><path d="${cap}" fill="none" stroke="${P.capillary.base}" stroke-width="42"/><path d="${cap}" fill="none" stroke="${P.plasma.base}" stroke-width="37"/>` + [3, 11, 17, 24].map((i, j) => rbcMark(q[i][0], q[i][1] + (j % 2 ? 7 : -7), { rx: 6.4, angle: j * 50, opacity: 0.6 })).join(''));
  let inBlood = ''; const n = lerp(4, 15, calcium);
  for (let i = 0; i < Math.ceil(n); i++) { const [a, b] = q[1 + (i * 11) % 28], u = SEATS[i % 16][1]; inBlood += ca(a + 5 * Math.sin(6.283 * phase + i), b - 11 + u * 24, 1.1, clamp(n - i, 0, 1)); }
  s += part('calcium', inBlood);
  const CC = [[0.275, 0.37], [0.555, 0.325], [0.815, 0.35], [0.18, 0.77], [0.455, 0.75], [0.745, 0.79]]; let c = '', tok = '';
  CC.forEach(([u, v], i) => { const cx = X(u), cy = Y(v); c += `${out > 0.05 ? `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="24" ry="19" fill="${P.ui.blueWash}" opacity="${f(out)}"/>` : ''}<path d="${blob(cx, cy, 16.5, { lobes: 3, wobble: 0.1, seed: i + 3 })}" fill="${mix(P.cytoplasm.hi, P.ui.white, 0.4)}" stroke="${P.cytoplasm.line}" stroke-width="1.75"/><circle cx="${f(cx + 1)}" cy="${f(cy)}" r="6" fill="${P.nucleus.hi}" stroke="${P.nucleus.line}" stroke-width="1.1"/>${[[-9, -5], [-7, 6], [8, 8]].map(([a, b]) => `<rect x="${f(cx + a - 2.4)}" y="${f(cy + b - 2.4)}" width="4.800" height="4.800" fill="${P.calcitonin.base}"/>`).join('')}`;
    const near = q.reduce((a, b) => Math.hypot(b[0] - cx - 40, b[1] - cy) < Math.hypot(a[0] - cx - 40, a[1] - cy) ? b : a); tok += ride('ct', [[cx, cy], [cx + 18, lerp(cy, near[1], 0.6)], near], 2 * out, phase + i * 0.23, { k: 1, name: '' }).replace(/^<g data-part="">|<\/g>$/g, ''); });
  s += part('c-cell', c) + part('calcitonin', tok);
  return { svg: s + `</g><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${P.ui.rule}" stroke-width="1"/>`, at: { cell: [X(0.555), Y(0.325)], cellL: [X(0.18), Y(0.77)] } };
}

/* ---------- a blood reading: one line, low to high ---------- */
/* reading({ y, name, kind, v -1..1, ghost, words, band, ends }) The dashed ring is the usual place; blue is how far it moved.
   The green band is where calcium is healthy; PTH and phosphate have only a usual place, because no range is cited for them. */
export function reading({ x = 14, y, name, kind, v = 0, ghost = true, words = '', band = false, base = 0, from = 128, to = 326, ends = false, wx = 350 }) {
  const X = n => (from + to) / 2 + clamp(n, -1, 1) * (to - from) / 2, m = X(v), u = X(base), gap = m - u, draw = TOKEN[kind];
  return `<g data-part="reading-${PART[kind]}">${text(x, y + 6, name, 'sm b', 'start')}${band ? `<rect x="${f(X(-1 / 3))}" y="${y - 10}" width="${f(X(1 / 3) - X(-1 / 3))}" height="20" rx="3" fill="${P.ui.green}" fill-opacity=".2"/>` : ''}<path d="M${from} ${y} H${to}" stroke="${P.ui.ink}" stroke-width="2" stroke-linecap="round"/>`
    + (band ? [-1 / 3, 1 / 3].map(n => `<path d="M${f(X(n))} ${y - 10} V${y + 10}" stroke="${P.ui.green}" stroke-width="2"/>`).join('') : `<path d="M${f(u)} ${y - 7} V${y + 7}" stroke="${P.ui.muted}" stroke-width="1.6"/>`)
    + (ghost && Math.abs(gap) > 14 ? `<circle cx="${f(u)}" cy="${y}" r="9" fill="${P.ui.white}" stroke="${P.ui.muted}" stroke-width="1.8" stroke-dasharray="4 3"/>` : '')
    + (Math.abs(gap) > 36 ? `<path d="M${f(u + Math.sign(gap) * 11)} ${y} H${f(m - Math.sign(gap) * 12)}" stroke="${P.ui.blue}" stroke-width="4"/>` : '')
    + draw(m, y, 1.35, 1) + (ends ? text(from, y + 28, 'low', 'xs muted', 'start') + text(to, y + 28, 'high', 'xs muted', 'end') + (band ? text(X(0), y + 28, 'healthy', 'xs green') : '') : '') + (words ? text(wx, y + 6, words, 'sm b blue', 'start') : '') + '</g>';
}

/* ---------- a vessel opened along its length ---------- */
/* opened(d, w0, w1, wall, inside) A tube that starts w0 wide, where it leaves an organ, and widens to w1 so what rides in it
   can be seen. */
export function opened(d, w0, w1, wall, inside = P.plasma.base) {
  const q = samplePath(d, 40), side = (inset, sg) => q.map(([x, y], i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = Math.min(1, i / 14), w = lerp(w0, w1, k * k * (3 - 2 * k)) / 2 - inset * (0.4 + 0.6 * k); return [x - sg * (b[1] - a[1]) / L * w, y + sg * (b[0] - a[0]) / L * w]; });
  const ring = inset => `${poly([...side(inset, 1), ...side(inset, -1).reverse()])} Z`;
  return `<path d="${ring(0)}" fill="${wall.base}" stroke="${wall.line}" stroke-width="1.6" stroke-linejoin="round"/><path d="${ring(4.6)}" fill="${inside}"/>`;
}
