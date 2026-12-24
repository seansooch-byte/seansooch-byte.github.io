// The Lab kit: one plaque in one artery wall. Lesson 47 grows it and tears it; lesson 48 follows its clot to the heart muscle.
//
// A plaque is { size, core, cap, tear, clot, ldl }, each 0 to 1 except ldl (1 is the usual amount). It is measured in the
// artery's own units: u runs across the plaque (0 its middle, -1 and 1 its edges) and depth runs from the elastic layer
// under the intima toward the blood. A frame bends the same u and depth along a wall (alongFrame) or round a ring (ringAt),
// so no two views of a plaque can disagree.
//
// Expected behaviour (tests: tools/lab-plaque-test.mjs, tools/lab-troponin-test.mjs):
//   - surface, coreTop and clotSize give its shape, room the share of the passage it leaves for blood
//   - along(s) is the artery cut lengthwise; with a small frame it is the same drawing, small, with fewer and larger red
//     cells for its size so that they still read. across(frame, s) is the artery cut across
//   - each structure is one data-part: artery, lumen, lining, intima plaque, core plaque, cap, tear, clot
import { text } from './draw.js';
import { P, f, mix, smooth, artGhost } from './art/core.js';
import { rbcMark } from './art/blood.js';

const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const frac = x => x - Math.floor(x), hash = i => frac(Math.sin(i * 12.9898 + 4.1) * 43758.5453);
export const part = (name, body) => body ? `<g data-part="${name}">${body}</g>` : '';
export const op = (a, body) => a <= 0.02 || !body ? '' : a >= 0.99 ? body : `<g opacity="${f(a)}">${body}</g>`;
export const poly = pts => 'M' + pts.map(p => `${f(p[0])} ${f(p[1])}`).join(' L');
export const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
/** The blood of a passage seen from outside its cells, and the wall's muscle and cap. */
export const BLOOD = mix(P.oxy.base, P.plasma.base, 0.42), MUSCLE = mix(P.artery.base, P.smooth.base, 0.62);
const CAP = P.valve.hi, WHITE = P.ui.white, RED = P.ui.red;

/* ---------- its shape ---------- */
export const RADIUS = 104, REST = 9, RISE = 92, TURN = 1.45, TEAR = 0.16;   // the ring's inner wall, the healthy intima, the tallest plaque, radians per u, where a cap tears
export const HEALTHY = { size: 0, core: 0, cap: 0, tear: 0, clot: 0, ldl: 1 };

const bump = u => Math.abs(u) >= 1 ? 0 : Math.cos(u * Math.PI / 2) ** 1.6;
export const surface = (u, s) => REST + s.size * RISE * bump(u);
/** The cap's thickness over the middle of the core. */
export const capAt = s => surface(0, s) - coreTop(0, s);
export const coreHalf = s => s.core <= 0.02 ? 0 : 0.3 + 0.44 * s.core;
/** How high the core reaches at u; 4 is its floor. */
export function coreTop(u, s) {
  const half = coreHalf(s), lid = lerp(3.5, 26, s.cap), tall = Math.max(0, surface(0, s) - lid - 4) * clamp(0.25 + 1.4 * s.core);
  return !half || Math.abs(u) >= half ? 4 : 4 + Math.min(tall * Math.sqrt(1 - (u / half) ** 2), Math.max(0, surface(u, s) - lid * 0.9 - 4));
}
/** The clot stands on the tear: how far it reaches across the passage, and how far along it. */
export function clotSize(s) {
  const gap = 2 * RADIUS - surface(TEAR, s) - REST, tall = s.clot * gap;
  return { tall, wide: s.clot > 0 ? 12 + 0.62 * tall : 0 };
}
/** The room left for blood, as a share of a healthy artery's, counted on the cut across. */
export function room(s) {
  const N = 60, a0 = Math.PI / 2 - TEAR * TURN, r0 = RADIUS - surface(TEAR, s), [tx, ty] = [r0 * Math.cos(a0), r0 * Math.sin(a0)], c = clotSize(s);
  let open = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = (2 * (i + 0.5) / N - 1) * RADIUS, y = (2 * (j + 0.5) / N - 1) * RADIUS;
    let a = Math.PI / 2 - Math.atan2(y, x); if (a > Math.PI) a -= 2 * Math.PI;
    if (Math.hypot(x, y) > RADIUS - surface(a / TURN, s)) continue;
    const along = (tx - x) * Math.cos(a0) + (ty - y) * Math.sin(a0), across = -(x - tx) * Math.sin(a0) + (y - ty) * Math.cos(a0);
    if (c.tall && (along / c.tall) ** 2 + (across / c.wide) ** 2 < 1) continue;
    open++;
  }
  return open * (2 * RADIUS / N) ** 2 / (Math.PI * (RADIUS - REST) ** 2);
}

/* ---------- small things ---------- */
export const ldlDot = (x, y, r = 6, altered = 0) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${mix(P.lipid.base, P.lipid.lo, altered)}" stroke="${P.lipid.line}" stroke-width="1.6"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.42)}" fill="${P.lipid.line}" fill-opacity=".55"/>`
  + (altered > 0.05 ? `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r + 2.6)}" fill="none" stroke="${RED}" stroke-width="2.4" stroke-dasharray="1.8 3.1" stroke-opacity="${f(altered)}"/>` : '');
export function plateletAt(x, y, r = 5, on = 0, seed = 0) {
  if (on < 0.5) return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r)}" ry="${f(r * 0.62)}" transform="rotate(${f(hash(seed) * 90 - 45)} ${f(x)} ${f(y)})" fill="${P.platelet.base}" stroke="${P.platelet.line}" stroke-width="1.3"/>`;
  const k = 9, a0 = hash(seed) * 6; return `<path d="M${Array.from({ length: 2 * k }, (_, i) => { const a = a0 + i * Math.PI / k, q = i % 2 ? r * 0.72 : r * 1.25; return `${f(x + q * Math.cos(a))} ${f(y + q * Math.sin(a))}`; }).join(' L')} Z" fill="${P.platelet.base}" stroke="${P.platelet.line}" stroke-width="1.1" stroke-linejoin="round"/>`;
}
export const muscleCell = (x, y, l, a = 0, w = 0.2) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})"><path d="M${f(-l)} 0 Q0 ${f(-l * w * 2)} ${f(l)} 0 Q0 ${f(l * w * 2)} ${f(-l)} 0 Z" fill="${P.smooth.base}" stroke="${P.smooth.line}" stroke-width="1.2"/><ellipse rx="${f(l * 0.26)}" ry="${f(l * w * 0.5)}" fill="${P.nucleus.base}"/></g>`;

/* ---------- the frames ---------- */
// A frame says where the artery stands. at(u, depth) is a point of the picture.
// along: the whole passage, from x0 to x1, its plaque at cx. k is its scale (0.86 fills a picture), iel the lower elastic layer.
export function alongFrame({ cx = 240, iel = 268, k = 0.86, x0 = 0, x1 = 480 } = {}) {
  const q = k / 0.86, half = 168 * q, small = q < 0.7;
  return {
    kind: 'along', k, q, cx, half, x0, x1, iel, roof: iel - 172 * q, top: iel - 234 * q, coat: [iel + 38 * q, iel + 52 * q],
    ends: x0 === 0 && x1 === 480 && !small ? [-1.46, 1.46] : [(x0 - cx) / half - 0.03, (x1 - cx) / half + 0.03], n: small ? 150 : 80,
    reds: small ? { n: Math.round((x1 - x0) / 11), rx: 5.2, ry: 3.6, pad: 6, foot: 3, least: 11 } : { n: 34, rx: 7.4, ry: 5, pad: 9, foot: 5, least: 19 },
    at: (u, d) => [cx + u * half, iel - d * k],
  };
}
export const ALONG = alongFrame();
export const ringAt = (cx, cy, k = 1) => ({ kind: 'ring', k, cx, cy, ends: [-Math.PI / TURN, Math.PI / TURN], at: (u, d) => { const a = Math.PI / 2 - u * TURN, r = (RADIUS - d) * k; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; } });
export const edge = (F, fn, a, b, n = 56) => range(a, b, n).map(u => F.at(u, fn(u)));
export const band = (F, low, high, a, b, n) => `${poly([...edge(F, high, a, b, n), ...edge(F, low, a, b, n).reverse()])} Z`;

/* ---------- the plaque, in either frame ---------- */
// Its body and core and cap, the lining over it, the tear and the clot. gap: how open the tear is, 0 to 1.
export function plaqueIn(F, s, { cells = '', strands = 1, id = 'c' } = {}) {
  const k = F.k, half = coreHalf(s), S = u => surface(u, s), T = u => coreTop(u, s), g = 0.075 * s.tear, ring = F.kind === 'ring';
  let o = '';
  o += part('intima plaque', `<path d="${band(F, () => 0, S, ...F.ends, ring ? 120 : F.n)}" fill="${P.intima.lo}"/><path d="${range(0.25, 0.8, 3).map(q => poly(edge(F, u => S(u) * q, -0.98, 0.98, 30))).join(' ')}" fill="none" stroke="${P.adventitia.lo}" stroke-opacity="${f(0.5 * clamp(s.size * 3))}" stroke-width="1.1"/>`);
  if (half) {
    const core = band(F, () => 4, T, -half, half, 40);
    let bits = '';
    for (let i = 0; i < 26; i++) { const u = (hash(i) * 2 - 1) * half * 0.86, d = lerp(6, T(u) - 5, hash(i + 40)); if (T(u) < 14) continue; const [x, y] = F.at(u, d), a = hash(i + 80) * 180; bits += i % 3 ? `<circle cx="${f(x)}" cy="${f(y)}" r="${f((1.6 + 2.4 * hash(i + 9)) * k)}" fill="${P.lipid.hi}" stroke="${P.lipid.line}" stroke-width=".8"/>` : `<path d="M-6 0 L0 -1.3 L6 0 L0 1.3 Z" transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})" fill="${WHITE}" stroke="${P.lipid.line}" stroke-width=".7"/>`; }
    o += part('core plaque', `<path d="${core}" fill="${P.lipid.lo}" stroke="${P.lipid.line}" stroke-width="1.8" stroke-linejoin="round"/>${bits}`);
  }
  if (strands > 0.02 && half && s.size > 0.1) {
    const e = Math.min(0.94, half + 0.14), low = u => Math.max(T(u), S(u) * clamp((Math.abs(u) - half) / 0.14)), rows = Math.max(1, Math.round((S(0) - T(0)) / 6));
    const lay = Array.from({ length: rows }, (_, i) => poly(edge(F, u => lerp(low(u), S(u), (i + 0.5) / rows), -e, e, 44))).join(' ');
    let men = ''; if (S(0) - T(0) > 13) for (const u of [-0.42, -0.1, 0.26, 0.5]) { if (Math.abs(u) > half) continue; const m = (low(u) + S(u)) / 2, [x, y] = F.at(u, m), [x2, y2] = F.at(u + 0.03, (low(u + 0.03) + S(u + 0.03)) / 2); men += muscleCell(x, y, 11 * k, Math.atan2(y2 - y, x2 - x) * 180 / Math.PI, 0.16); }
    o += op(strands, part('cap', `<path d="${band(F, low, S, -e, e, 60)}" fill="${CAP}" stroke="${P.valve.line}" stroke-width="1.4" stroke-linejoin="round"/><path d="${lay}" fill="none" stroke="${P.valve.line}" stroke-opacity=".55" stroke-width="1.1"/>${men}`));
  }
  o += cells;
  // the tear: the cap and the lining part, and blood runs down to the core
  if (s.tear > 0.02) o += part('tear', `<path d="${poly([F.at(TEAR - g, S(TEAR - g) + 5), F.at(TEAR + g, S(TEAR + g) + 5), F.at(TEAR + g * 0.45, T(TEAR) - 6 * s.tear), F.at(TEAR - g * 0.45, T(TEAR) - 6 * s.tear)])} Z" fill="${BLOOD}" stroke="${P.oxy.line}" stroke-width="1.3" stroke-linejoin="round"/>`);
  // the lining: one flat cell after another, each with its nucleus
  const runs = s.tear > 0.02 ? [[F.ends[0], TEAR - g], [TEAR + g, F.ends[1]]] : [F.ends];
  let line = '', nuclei = ''; for (const [a, b] of runs) { const d = poly(edge(F, u => S(u) + 1.5, a, b, ring ? 110 : F.n)); line += `<path d="${d}" fill="none" stroke="${P.capillary.line}" stroke-width="${f(6.4 * k)}"/><path d="${d}" fill="none" stroke="${P.capillary.base}" stroke-width="${f(3.8 * k)}"/>`; }
  for (let u = F.ends[0] + 0.12; u < F.ends[1] - 0.06; u += ring ? 0.33 : 0.265) { if (s.tear > 0.02 && Math.abs(u - TEAR) < g + 0.05) continue; const [x, y] = F.at(u, S(u) + 2.4), [x2, y2] = F.at(u + 0.02, S(u + 0.02) + 2.4); nuclei += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(5.6 * k)}" ry="${f(2.3 * k)}" transform="rotate(${f(Math.atan2(y2 - y, x2 - x) * 180 / Math.PI)} ${f(x)} ${f(y)})" fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width=".8"/>`; }
  o += part('lining', line + nuclei);
  if (s.clot > 0.01) o += clotIn(F, s, id);
  return o;
}
// The clot stands on the tear and reaches across the passage: platelets first, then red cells caught in fibrin.
export function clotIn(F, s, id) {
  const { tall, wide } = clotSize(s), k = F.k, a = F.kind === 'ring' ? Math.PI / 2 - TEAR * TURN : Math.PI / 2, [x0, y0] = F.at(TEAR, surface(TEAR, s) - 5), up = [-Math.cos(a), -Math.sin(a)], side = [Math.sin(a), -Math.cos(a)];
  const spot = (h, v) => [x0 + (up[0] * h * tall + side[0] * v * wide) * k, y0 + (up[1] * h * tall + side[1] * v * wide) * k];
  const mound = smooth([...range(-1, 1, 14).map(v => spot((1 - v * v) ** 0.55 * (1 + 0.05 * Math.sin(v * 9)), v * 0.98)), spot(-0.03, 0.4), spot(-0.03, -0.4)], { closed: true });
  let bits = ''; const step = 9.4 * k;
  for (let i = 0, yy = 0; yy < tall * k + 6; i++, yy += step * 0.88) for (let xx = -wide * k + (i % 2) * step / 2; xx < wide * k; xx += step) { const h = yy / (tall * k), v = xx / (wide * k), n = i * 31 + Math.round(xx); if (v * v + h * h > 1.02) continue; const [x, y] = spot(h, v); bits += h * tall > 46 && hash(n) > 0.45 ? rbcMark(x, y, { rx: 6 * k, ry: 4.6 * k, angle: hash(n + 1) * 180 }) : plateletAt(x, y, 4.7 * k, 1, n); }
  const rim = q => spot(Math.max(0, Math.sin(q * Math.PI)) * 0.97, -Math.cos(q * Math.PI) * 0.95);
  const net = s.clot > 0.2 ? Array.from({ length: Math.round(8 + 14 * s.clot) }, (_, i) => { const q = frac(i * 0.618 + 0.1), [ax, ay] = rim(q), [bx, by] = rim(frac(q + 0.3 + 0.4 * hash(i + 7))), [mx, my] = spot(0.3 + 0.4 * hash(i + 3), 0.7 * hash(i + 13) - 0.35); return `M${f(ax)} ${f(ay)} Q${f(mx)} ${f(my)} ${f(bx)} ${f(by)}`; }).join(' ') : '';
  return part('clot', `<clipPath id="ax-${id}-clot"><path d="${mound}"/></clipPath><path d="${mound}" fill="${P.oxy.lo}" stroke="${P.oxy.line}" stroke-width="1.8"/><g clip-path="url(#ax-${id}-clot)">${bits}<path d="${net}" fill="none" stroke="${P.fibrin.line}" stroke-width="2.2"/><path d="${net}" fill="none" stroke="${P.fibrin.base}" stroke-width="1.2"/></g>`);
}
/** The dashed outline of a plaque as it was: its surface, or its core. */
export const ghostOf = (F, s, what = 'surface') => artGhost(poly(what === 'core' ? edge(F, u => coreTop(u, s), -coreHalf(s), coreHalf(s), 40) : edge(F, u => surface(u, s), -1, 1, 50)));

/* ---------- the two whole views ---------- */
/** Muscle cells side by side, in rows. q makes them smaller with their artery. */
export const spindles = (x0, x1, y0, y1, seed, q = 1) => { let o = ''; for (let r = 0, y = y0 + 9 * q; y < y1 - 3 * q; r++, y += 13 * q) for (let x = x0 + (r % 2) * 26 * q; x < x1; x += 53 * q) o += muscleCell(x + 6 * hash(seed + x), y, 23 * q, 0, 0.1); return o; };
/** The passage cut lengthwise. flow: how far the blood has moved. extra: more, drawn inside its edges. */
export function along(s, { frame: F = ALONG, flow = 0, cells, strands, id = 'a', extra = '' } = {}) {
  const { q, roof, top, x0, x1, half, reds: R } = F, w = x1 - x0, y = u => F.at(u, surface(u, s))[1], c = clotSize(s), clipId = `ax-${id}-bed`, m = Math.max(q, 0.62), thin = Math.max(q, 0.55);
  let reds = ''; for (let i = 0; i < R.n; i++) { const lane = 0.07 + 0.86 * frac(i * 0.618 + 0.13 * hash(i)), x = x0 + frac((i + 0.7 * hash(i)) / R.n + flow * (0.5 + 0.5 * Math.sin(lane * Math.PI))) * (w + 40) - 20, u = (x - F.cx) / half, near = Math.max(0, 1 - Math.abs(u - TEAR) * half / (c.wide * F.k + 26 * q)), foot = y(u) - 6 * q - near * c.tall * F.k * 1.06; if (foot - roof < R.least) continue; reds += rbcMark(x, lerp(roof + R.pad, foot - R.foot, lane), { rx: R.rx, ry: R.ry, angle: hash(i + 60) * 50 - 25 }); }
  const box = (y0, h, col) => `<rect x="${f(x0)}" y="${f(y0)}" width="${f(w)}" height="${f(h)}" fill="${col}"/>`, line = (d, col, sw) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${f(sw)}"/>`;
  return `<defs><clipPath id="${clipId}"><rect x="${f(x0)}" y="${f(top)}" width="${f(w)}" height="${f(F.coat[1] - top)}"/></clipPath></defs><g clip-path="url(#${clipId})">`
    + part('artery', box(top, F.coat[1] - top, P.adventitia.base) + box(top + 12 * q, roof - top - 22 * q, MUSCLE) + box(F.iel, F.coat[0] - F.iel, MUSCLE) + spindles(x0 - 10, x1 + 20, top + 12 * q, roof - 12 * q, 3, m) + spindles(x0 - 10, x1 + 20, F.iel + q, F.coat[0], 9, m) + box(roof - 10 * q, 8 * q, P.intima.lo))
    + part('lumen', box(roof, F.iel - roof, BLOOD) + reds)
    + part('lining', line(`M${f(x0)} ${f(roof - 1)} H${f(x1)}`, P.capillary.line, 5.6 * thin) + line(`M${f(x0)} ${f(roof - 1)} H${f(x1)}`, P.capillary.base, 3.2 * thin))
    + plaqueIn(F, s, { cells, strands, id })
    + line(`M${f(x0)} ${f(F.iel)} ${range(x0, x1, Math.round(w / 10)).map((x, i) => `Q${f(x + 5)} ${f(F.iel + (i % 2 ? 2.4 : -2.4) * thin)} ${f(x + 10)} ${f(F.iel)}`).join(' ')}`, P.elastic.base, 3 * thin) + extra + '</g>';
}
/** The artery cut across, in a ring's frame. */
export function across(F, s, { id = 'r', extra = '', reds = 26, ldl = 0 } = {}) {
  const { cx, cy, k } = F, ring = r => `<circle cx="${cx}" cy="${cy}" r="${f(r * k)}"`;
  let o = part('artery', `${ring(141)} fill="${P.adventitia.base}" stroke="${P.artery.line}" stroke-width="1.75"/><path d="${range(0, 25, 25).map(i => { const a = i / 26 * 6.283, r = (131 + 5 * hash(i)) * k; return `M${f(cx + r * Math.cos(a))} ${f(cy + r * Math.sin(a))} A${f(r)} ${f(r)} 0 0 1 ${f(cx + r * Math.cos(a + 0.19))} ${f(cy + r * Math.sin(a + 0.19))}`; }).join(' ')}" fill="none" stroke="${P.adventitia.lo}" stroke-width="1.2"/>${ring(127)} fill="${MUSCLE}" stroke="${P.smooth.line}" stroke-opacity=".5" stroke-width="1"/>${range(0, 45, 45).map(i => { const a = i / 46 * 6.283, r = (i % 2 ? 110 : 120) * k; return muscleCell(cx + r * Math.cos(a), cy + r * Math.sin(a), 13 * k, a * 180 / Math.PI + 90, 0.12); }).join('')}`);
  let cells = ''; for (let i = 0, n = 0; i < 160 && n < reds; i++) { const a = (i * 2.4 + 0.5 * hash(i + 300)) % 6.283, r = Math.sqrt((i + 0.5) / (reds * 1.25)) * 92; if (r > 92) break; let u = (Math.PI / 2 - a) / TURN; if (u < -Math.PI / TURN) u += 2 * Math.PI / TURN; if (r > RADIUS - surface(u, s) - 13) continue; n++; cells += rbcMark(cx + r * k * Math.cos(a), cy + r * k * Math.sin(a), { rx: 7.6 * k, ry: 5.6 * k, angle: hash(i) * 180 }); }
  for (let i = 0, n = 0; i < 120 && n < ldl; i++) { const a = hash(i + 11) * 6.283, r = Math.sqrt(hash(i + 907)) * 84; let u = (Math.PI / 2 - a) / TURN; if (u < -Math.PI / TURN) u += 2 * Math.PI / TURN; if (r > RADIUS - surface(u, s) - 16) continue; n++; cells += op(clamp(ldl - n + 1), ldlDot(cx + r * k * Math.cos(a), cy + r * k * Math.sin(a), 5)); }
  o += part('lumen', `${ring(RADIUS)} fill="${BLOOD}"/>${cells}`) + plaqueIn(F, s, { id });
  return o + `${ring(RADIUS)} fill="none" stroke="${P.elastic.base}" stroke-width="${f(3 * k)}"/>` + extra;
}
/** How much of the passage is left, as a bar; the dashes are a healthy artery, or the same tear without the drug. */
export const roomBar = (y, r, { was = 1, words = 'room for blood' } = {}) => part('room', text(14, y + 14, words, 'sm b', 'start') + `<rect x="170" y="${y}" width="${f(290 * r)}" height="18" fill="${P.oxy.base}"/>`) + `<rect x="170" y="${y}" width="${f(290 * was)}" height="18" fill="none" stroke="${P.ui.muted}" stroke-width="1.6" stroke-dasharray="5 4"/>`;
