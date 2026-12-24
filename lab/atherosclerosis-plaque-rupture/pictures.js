// Lesson 47: every picture. One artery, seen three ways: across (a ring) and along (the whole passage), which are the kit's
// (/lab/kit/plaque.js), and close (the lower wall alone, large enough to see cells in), which is this lesson's.
import { svg, text, ease, span, readout } from '/lab/kit/draw.js';
import { P, f, mix, leader, blob, arrowFixed, artGhost } from '/lab/kit/art/core.js';
import { rbcMark } from '/lab/kit/art/blood.js';
import { heartExterior } from '/lab/kit/art/heart.js';
import { TEAR, HEALTHY, ALONG, BLOOD, MUSCLE, ringAt, surface, coreTop, clotSize, room, along, across, ghostOf, roomBar, spindles, ldlDot, plateletAt, muscleCell, frac, hash, part, op, poly, range } from '/lab/kit/plaque.js';
import { plaque } from './model.js';

const INK = P.ui.ink, BLUE = P.ui.blue, RED = P.ui.red, WHITE = P.ui.white;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mixS = (a, b, t) => Object.fromEntries(Object.keys(a).map(k => [k, lerp(a[k], b[k], t)]));
const tag = (x, y, words, to, { anchor = 'middle', cls = 'sm b', from } = {}) => leader(from || [x, y + (to[1] > y ? 7 : -17)], to, { elbow: false }) + text(x, y, words, cls, anchor);
const blue = (x, y, words, a = 1, anchor = 'middle') => op(a, `<g data-delta>${text(x, y, words, 'sm b blue', anchor)}</g>`);
const point = (a, b, col = BLUE) => Math.hypot(b[0] - a[0], b[1] - a[1]) < 12 ? '' : arrowFixed(a, b, { col: WHITE, w: 7, head: { l: 15, w: 12 } }) + arrowFixed(a, b, { col, w: 3.5, head: { l: 12, w: 9 } });

/* ---------- small things ---------- */
const bean = (x, y, r, a = 0) => `<path transform="translate(${f(x)} ${f(y)}) rotate(${a}) scale(${f(r / 10)})" d="M-5 -3 C-3 -7 5 -7 6 -1 C7 4 3 6 1 4 C0 2.6 -1 2.6 -2 4 C-5 5 -7 1 -5 -3 Z" fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width="1.1"/>`;
// A white cell: thin = squeezing between two lining cells; fat = 0 to 1, how many droplets it has swallowed.
function whiteCell(x, y, r, { thin = 0, spread = 0, fat = 0, seed = 1 } = {}) {
  const push = clamp(fat * 3), nx = 0.52 * r * push, ny = -0.5 * r * push, nr = r * lerp(0.95, 0.6, push), spots = Array.from({ length: Math.round(fat * 20) }, (_, i) => { const a = i * 2.4 + 2.2, q = r * 0.8 * Math.sqrt((i + 0.5) / 20), x = q * Math.cos(a), y = q * Math.sin(a); return Math.hypot(x - nx, y - ny) < nr * 0.62 + r * 0.15 ? '' : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.155)}"/>`; }).join('');
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(1 - 0.5 * thin)} ${f(1 + 0.45 * thin)})"><path d="${blob(0, 0, r, { lobes: 0, wobble: 0.03 + 0.13 * spread, seed, n: 14 })}" fill="${mix(P.neutrophil.base, P.macrophage.base, spread)}" stroke="${P.macrophage.line}" stroke-width="1.7"/>`
    + `${bean(nx, ny, nr, 20)}<g fill="${P.lipid.hi}" stroke="${P.lipid.line}" stroke-width=".9">${spots}</g></g>`;
}

const flowWords = text(14, 24, 'blood flows →', 'sm b', 'start');

/* ---------- close to the lower wall ---------- */
const TOP = 34, SKIN = 150, ELASTIC = 246, CELL = 60;  // the top of the picture, the lining, the elastic layer, one lining cell's length
function close({ lift = 0, gaps = {}, inBlood = '', inWall = '', flow = 0 } = {}) {
  const y = x => SKIN - lift * 15 * Math.max(0, Math.cos((x - 240) / 480 * Math.PI)) ** 1.5; let cells = '', reds = '';
  for (let i = -1; i < 9; i++) { const x = i * CELL + 6, l = (gaps[i] || 0) * 5, r = (gaps[i + 1] || 0) * 5, a = x + 1.5 + l, b = x + CELL - 1.5 - r, m = (a + b) / 2; cells += `<path d="M${f(a)} ${f(y(a) + 1)} Q${f(m)} ${f(y(m) - 13)} ${f(b)} ${f(y(b) + 1)} Q${f(m)} ${f(y(m) + 12)} ${f(a)} ${f(y(a) + 1)} Z" fill="${P.capillary.base}" stroke="${P.capillary.line}" stroke-width="1.6"/><ellipse cx="${f(m)}" cy="${f(y(m) - 1)}" rx="10" ry="3.8" fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width="1"/>`; }
  for (let i = 0; i < 9; i++) reds += rbcMark(frac((i + 0.6 * hash(i + 21)) / 9 + flow) * 540 - 30, 52 + 62 * frac(i * 0.618 + 0.2), { rx: 14, ry: 9, angle: hash(i + 33) * 60 - 30 });
  const fibres = Array.from({ length: 16 }, (_, i) => { const x = hash(i + 90) * 470, yy = 174 + 62 * hash(i + 140); return `M${f(x)} ${f(yy)} q22 ${f(-8 + 16 * hash(i))} 46 0`; }).join(' ');
  return part('lumen', `<rect x="0" y="${TOP}" width="480" height="${SKIN - TOP + 8}" fill="${BLOOD}"/>${reds}`)
    + part('intima', `<path d="${poly(range(0, 480, 24).map(x => [x, y(x)]))} L480 ${ELASTIC} L0 ${ELASTIC} Z" fill="${P.intima.lo}"/><path d="${fibres}" fill="none" stroke="${P.adventitia.lo}" stroke-width="1.4"/>`)
    + part('media', `<rect x="0" y="${ELASTIC}" width="480" height="52" fill="${MUSCLE}"/>${spindles(-10, 500, ELASTIC + 2, ELASTIC + 52, 5)}`)
    + part('coat', `<rect x="0" y="${ELASTIC + 52}" width="480" height="20" fill="${P.adventitia.base}"/>`) + part('lining', cells)
    + `<path d="M0 ${ELASTIC} ${range(0, 480, 32).map((x, i) => `Q${x + 7} ${ELASTIC + (i % 2 ? 4 : -4)} ${x + 15} ${ELASTIC}`).join(' ')}" fill="none" stroke="${P.elastic.base}" stroke-width="3.4"/>` + inBlood + inWall;
}
const LDL_AT = [[66, 196], [128, 218], [196, 190], [262, 222], [330, 194], [398, 216], [232, 206], [296, 180]];
const joint = i => i * CELL + 6;                       // where lining cell i begins: the only way through
const via = (pts, t) => { const n = pts.length - 1, q = clamp(t) * n, i = Math.min(n - 1, Math.floor(q)), k = q - i; return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]; };

/* ---------- the steps ---------- */
const FOOT = 320, SIZE = 0.6, STABLE = plaque({ type: 'stable' }), WEAK = plaque({ type: 'vulnerable' }), TORN = plaque({ type: 'vulnerable', torn: true }), CALM = plaque({ type: 'vulnerable', drug: 'statin' }), HELD = plaque({ type: 'vulnerable', torn: true, drug: 'antiplatelet' });
const share = r => { const n = Math.round(r * 20) * 5; return `about ${n}% of a healthy artery’s`; };

function artery() {
  const F = ringAt(352, 178, 0.76), H = heartExterior({ x: 0, y: 40, s: 1.06, key: 'h', sa: false }), a = [163, 205];
  return svg('The heart from the front, with a coronary artery running down its surface, and beside it that artery cut across and enlarged: a thick ring of wall round a wide open passage full of red blood cells.',
    H.svg + `<path d="M${a[0]} ${a[1] - 9} L330 73 M${a[0] + 4} ${a[1] + 8} L318 278" stroke="${P.space.lensRim}" stroke-width="1.25"/><circle cx="${a[0]}" cy="${a[1]}" r="9.5" fill="none" stroke="${INK}" stroke-width="2"/>`
    + across(F, HEALTHY, { id: 'one' }) + tag(96, 322, 'coronary artery', [158, 214]) + tag(300, 322, 'wall', [306, 268]) + tag(396, 322, 'lumen', [372, 206]) + text(352, 48, 'the artery, cut across', 'xs muted'), { h: 334 });
}
function lining() {
  return svg('The lower wall of an artery cut lengthwise and enlarged. Red blood cells pass above one row of flat lining cells. Under them lies a pale inner layer, then a wavy elastic line, a layer of long muscle cells and a thin outer coat.',
    close() + tag(90, 24, 'lining', [96, 144]) + text(466, 24, 'blood in the lumen', 'sm b', 'end') + tag(74, 350, 'intima', [104, 214]) + tag(236, 350, 'media: muscle', [232, 276]) + tag(414, 350, 'outer coat', [410, 310]), { h: 362 });
}
const ldl = { duration: 4200, render: t => {
  let blood = '', wall = '';
  const alt = span(t, 0.72, 0.95);
  for (let i = 0; i < 6; i++) { const [x, y] = LDL_AT[i], gate = joint(Math.round((x - 6) / CELL)), k = ease.inOut(span(t, 0.04 + i * 0.08, 0.36 + i * 0.08)), p = via([[gate - 110, 62 + 9 * i], [gate - 22, 128], [gate, SKIN + 4], [(gate + x) / 2, 176], [x, y]], k); wall += ldlDot(p[0], p[1], 7.5, alt); }
  for (let i = 0; i < 6; i++) blood += ldlDot(frac((i + 0.5 * hash(i + 50)) / 6 + 0.06 + t * 0.35) * 520 - 20, 50 + 66 * frac(i * 0.618 + 0.55), 7.5);
  return svg('Close to the artery wall. Round yellow LDL particles drift in the blood; six of them slip between the lining cells, stop in the pale inner layer and turn darker, ringed in red.',
    close({ flow: t * 0.2, inBlood: part('ldl', blood), inWall: part('ldl trapped', wall) }) + text(14, 24, 'LDL in the blood', 'sm b', 'start') + blue(466, 24, '↑ LDL in the wall', span(t, 0.3, 0.5), 'end') + op(alt, tag(240, 350, 'trapped, then altered', [262, 230])), { h: 362 });
} };
const immune = { duration: 4600, render: t => {
  let cells = '', gaps = {};
  [[2, 0.02, 162, 206], [4, 0.2, 229, 202], [6, 0.36, 364, 206]].forEach(([j, t0, x1, y1], i) => {
    const k = span(t, t0, t0 + 0.56), gate = joint(j), p = via([[gate - 150, 78], [gate - 34, 128], [gate - 4, 130], [gate, SKIN + 2], [gate + 6, 178], [x1, y1]], ease.inOut(k)), thin = Math.max(0, 1 - Math.abs(p[1] - SKIN - 2) / 24);
    gaps[j] = thin; cells += whiteCell(p[0], p[1], 14 + 5 * span(k, 0.75, 1), { thin, spread: span(k, 0.7, 1), seed: i + 2 });
  });
  return svg('Close to the artery wall. Three white blood cells roll along the lining, squeeze between its flat cells one after another and settle in the inner layer beside the trapped LDL, where they spread out.',
    close({ flow: t * 0.2, gaps, inWall: part('ldl', LDL_AT.slice(0, 6).map(([x, y]) => ldlDot(x, y + 10, 7.5, 1)).join('')) + part('immune-cells', cells) }) + text(14, 24, 'white blood cells arrive', 'sm b', 'start') + op(span(t, 0.7, 0.9), tag(240, 350, 'macrophages, inside the wall', [229, 212])), { h: 362 });
} };
const foam = { duration: 4600, render: t => {
  const homes = [[104, 208], [184, 204], [262, 202], [342, 206], [416, 210]], eat = ease.inOut(span(t, 0.05, 0.7)), lift = ease.inOut(span(t, 0.3, 0.95)); let drops = '', cells = '';
  homes.forEach(([x, y], i) => { const fat = clamp(eat * 1.3 - i * 0.06); cells += whiteCell(x, y - 5 * lift, 18 + 12 * fat, { spread: 1 - 0.7 * fat, fat, seed: i + 2 }); });
  LDL_AT.concat([[78, 226], [158, 180], [366, 226], [440, 184]]).forEach(([x, y], i) => { const [hx, hy] = homes.reduce((a, b) => Math.hypot(a[0] - x, a[1] - y) < Math.hypot(b[0] - x, b[1] - y) ? a : b), k = span(t, 0.03 * i, 0.03 * i + 0.34); if (k < 1) drops += ldlDot(lerp(x, hx, k), lerp(y, hy, k), 7 * (1 - 0.6 * k), 1); });
  return svg('Close to the artery wall. Macrophages in the inner layer swallow the altered LDL around them, swell and fill with droplets of fat, and the lining above them is lifted a little toward the blood.',
    close({ lift, inWall: part('ldl', drops) + part('foam-cells', cells) }) + `<path d="M76 ${SKIN} H404" stroke="${WHITE}" stroke-width="3" stroke-opacity="${f(0.7 * lift)}"/><path d="M76 ${SKIN} H404" stroke="${P.ui.muted}" stroke-width="1.6" stroke-dasharray="5 4" stroke-opacity="${f(lift)}" data-ghost="normal"/>` + op(1 - span(eat, 0.3, 0.5), tag(240, 350, 'macrophages', [262, 212])) + op(span(eat, 0.55, 0.75), tag(240, 350, 'foam cells, full of fat', [262, 214])) + blue(466, 24, '↑ the lining is raised', lift, 'end'), { h: 362 });
} };
const early = { ...HEALTHY, size: 0.24, core: 0, cap: 0 }, soft = { ...HEALTHY, size: 0.56, core: 0.62, cap: 0.05 }, SEATS = [[-0.62, 0.4], [-0.44, 0.5], [-0.26, 0.42], [-0.08, 0.54], [0.12, 0.44], [0.3, 0.54], [0.5, 0.42], [0.66, 0.46]];
const foamIn = (s, left) => part('foam-cells', SEATS.map(([u, q], i) => { const a = clamp(left * 1.5 - (i * 5 % 8) / 16), [x, y] = ALONG.at(u, surface(u, s) * q); return op(i === 0 || i === 7 ? 1 : a, whiteCell(x, y, 5 + 6 * Math.min(1, surface(u, s) / 34), { spread: 0.2, fat: 0.8, seed: i })); }).join(''));
const core = { duration: 4400, render: t => {
  const e = ease.inOut(span(t, 0.08, 0.9)), s = mixS(early, soft, e);
  return svg('The whole artery cut lengthwise. Foam cells in the lower wall die one after another and their fat runs together into a yellow core, while the patch swells upward into the passage.',
    along(s, { flow: t * 0.5, strands: 0, cells: foamIn(s, 1 - span(t, 0.2, 0.8)), extra: ghostOf(ALONG, early) + op(e, point([240, ALONG.at(0, surface(0, early))[1] - 4], [240, ALONG.at(0, surface(0, s))[1] - 5])) }) + flowWords + blue(466, 24, '↑ the plaque bulges in', e, 'end') + tag(130, 352, 'foam cells', [ALONG.at(-0.62, 0)[0], ALONG.at(0, 12)[1]]) + op(e, tag(300, 352, 'lipid core', [262, ALONG.at(0, 16)[1]])), { h: 364 });
} };
const cap = { duration: 4600, render: t => {
  const e = ease.inOut(span(t, 0.35, 0.95)), s = mixS(soft, { ...soft, cap: 0.8, size: 0.6 }, e);
  const men = [[-0.95, -0.5], [-0.8, -0.18], [0.84, 0.2], [0.98, 0.52]].map(([u0, u1], i) => { const k = ease.inOut(span(t, 0.04 + 0.06 * i, 0.5 + 0.06 * i)), a = ALONG.at(u0, -18), b = ALONG.at(u0, surface(u0, s) * 0.5), c = ALONG.at(u1, surface(u1, s) - 9 * lerp(0.4, 1, e)), p = via([a, b, c], k); return op(1 - span(t, 0.9, 1), muscleCell(p[0], p[1], 14, lerp(u0 < 0 ? -28 : 28, 0, k), 0.18)); }).join('');
  return svg('The whole artery cut lengthwise. Muscle cells leave the muscle layer, climb round the yellow core to the top of the plaque and lay down bands of pale fibers, which thicken into a cap between the core and the blood.',
    along(s, { flow: t * 0.5, strands: 0.35 + 0.65 * e, cells: part('muscle-cells', men) }) + flowWords + blue(466, 24, '↑ the cap thickens', e, 'end') + tag(108, 352, 'muscle layer', [96, 286]) + tag(254, 352, 'lipid core', [240, ALONG.at(0, 14)[1]]) + tag(396, 352, 'fibrous cap', [ALONG.at(0.3, 0)[0], ALONG.at(0.3, lerp(coreTop(0.3, s), surface(0.3, s), 0.5))[1]]), { h: 364 });
} };
const clot = { duration: 5200, render: t => {
  const s = { ...WEAK, tear: ease.inOut(span(t, 0.06, 0.24)), clot: 0.5 * ease.inOut(span(t, 0.34, 1)) }, [tx, ty] = ALONG.at(TEAR, surface(TEAR, s)); let fly = '';
  for (let i = 0; i < 16; i++) { const k = span(t, 0.12 + 0.035 * i, 0.36 + 0.035 * i), y0 = 112 + 74 * hash(i + 3), stuck = i < 13, [x, y] = stuck ? via([[-20 - 30 * hash(i), y0], [tx - 90, lerp(y0, ty - 30, 0.5)], [tx + 14 * (hash(i + 8) - 0.5), ty + 6]], ease.inOut(k)) : [frac(hash(i) + t * 0.6) * 480, y0]; if (stuck && k >= 1) continue; fly += plateletAt(x, y, 6, k > 0.8 ? 1 : 0, i); }
  return svg('The whole artery cut lengthwise. The thin cap over a plaque splits. Platelets from the blood stick to the opened core and to each other, threads of fibrin bind them, and a clot grows out of the tear into the passage.',
    along(s, { flow: t * 0.6, extra: part('platelets', fly) }) + flowWords + op(span(t, 0.12, 0.24) * (1 - span(t, 0.4, 0.5)), `<g>${tag(320, 24, 'the cap tears', [tx + 6, ty - 4])}</g>`) + blue(466, 24, '↑ a clot grows into the lumen', span(t, 0.55, 0.75), 'end') + tag(120, 352, 'lipid core', [186, ALONG.at(0, 18)[1]]) + op(span(t, 0.5, 0.7), tag(360, 352, 'platelets and fibrin', [tx + 10, ty - 8])), { h: 364 });
} };

/* ---------- what changes it ---------- */
const RING = ringAt(160, 178), atR = (u, d) => RING.at(u, d);
const names = (s, more = '') => tag(330, 262, 'lipid core', atR(0.12, lerp(4, coreTop(0.12, s), 0.4)), { anchor: 'start', from: [324, 257] }) + tag(330, 214, 'fibrous cap', atR(0.42, lerp(coreTop(0.42, s), surface(0.42, s), 0.55)), { anchor: 'start', from: [324, 209] }) + more;
const stable = { duration: 3400, render: t => {
  const e = ease.inOut(span(t, 0.08, 0.85)), s = mixS({ ...STABLE, size: 0 }, STABLE, e), r = room(s);
  return { svg: svg('An artery cut across. From a healthy ring, dashed, a plaque grows in the lower wall: a small yellow core under a thick pale cap. The passage for blood narrows to a rounded crescent.',
    across(RING, s, { id: 'st', extra: ghostOf(RING, HEALTHY) }) + op(e, names(s)) + blue(330, 66, '↑ a thick cap', e, 'start') + blue(330, 118, '↓ less room', e, 'start') + roomBar(338, r), { h: 368 }),
    readout: readout([['Core', 'up', 'small'], ['Cap', 'up', 'thick, holds'], ['Room for blood', 'down', share(r)]], 'Compared with a healthy artery') };
} };
const vulnerable = { duration: 3400, render: t => {
  const e = ease.inOut(span(t, 0.08, 0.85)), s = mixS(STABLE, WEAK, e), r = room(s), d = u => lerp(coreTop(u, s), surface(u, s), 0.5);
  return { svg: svg('An artery cut across. Inside a plaque whose outline stays the same, the yellow core swells past its old edge, dashed, and the pale cap over it thins to a sliver. The passage for blood is unchanged.',
    across(RING, s, { id: 'vu', extra: ghostOf(RING, STABLE, 'core') }) + names(s) + blue(330, 66, '↓ thinner cap', e, 'start') + blue(330, 118, '↑ larger core', e, 'start') + roomBar(338, r, { was: room(STABLE) }), { h: 368 }),
    readout: readout([['Core', 'up', 'large'], ['Cap', 'down', 'thin, easily torn'], ['Room for blood', 'same', 'no less than before']], 'Compared with the stable plaque') };
} };
const rupture = { duration: 5000, render: t => {
  const s = { ...WEAK, tear: ease.inOut(span(t, 0.05, 0.25)), clot: TORN.clot * ease.inOut(span(t, 0.22, 0.95)) }, r = room(s), was = room(WEAK), [tx, ty] = ALONG.at(TEAR, surface(TEAR, s));
  return { svg: svg('The whole artery cut lengthwise. The thin cap splits, and a clot of platelets, fibrin and trapped red cells grows from the tear until it almost fills the passage. The bar for room for blood shrinks to a sliver.',
    along(s, { flow: 0.9 * (t - 0.42 * t * t), id: 'ru', extra: ghostOf(ALONG, WEAK) }) + flowWords + blue(466, 24, '↑ the clot nearly fills it', span(t, 0.4, 0.7), 'end') + roomBar(336, r, { was }), { h: 368 }),
    readout: readout([['Cap', 'down', 'torn'], ['Clot', 'up', 'grows from the tear'], ['Room for blood', 'down', r < 0.15 ? 'almost none' : share(r)]], 'Compared with the plaque before it tore') };
} };
const statin = { duration: 3800, render: t => {
  const e = ease.inOut(span(t, 0.08, 0.9)), s = mixS(WEAK, CALM, e), r = room(s);
  return { svg: svg('An artery cut across. With a statin there are fewer yellow LDL particles in the blood, the core of the plaque shrinks back inside its old edge, dashed, and the pale cap over it grows thicker. The passage widens only a little.',
    across(RING, s, { id: 'sn', ldl: lerp(9, 3, e), reds: 17, extra: ghostOf(RING, WEAK, 'core') }) + names(s) + blue(330, 52, '↓ less LDL', e, 'start') + blue(330, 98, '↓ smaller core', e, 'start') + blue(330, 144, '↑ thicker cap', e, 'start') + roomBar(338, r, { was: room(WEAK) }), { h: 368 }),
    readout: readout([['LDL in the blood', 'down', 'less arrives'], ['Core', 'down', 'smaller'], ['Cap', 'up', 'thicker, harder to tear'], ['Room for blood', 'up', 'only a little more']], 'Compared with the vulnerable plaque') };
} };
const antiplatelet = { duration: 4400, render: t => {
  const g = ease.inOut(span(t, 0.05, 0.9)), s = { ...HELD, clot: HELD.clot * g }, full = { ...TORN, clot: TORN.clot * g }, r = room(s), was = room(full), c = clotSize(full), [x, y] = ALONG.at(TEAR, surface(TEAR, full) - 5);
  const old = c.tall ? artGhost(`${poly(range(-1, 1, 24).map(v => [x + v * c.wide * ALONG.k, y - (1 - v * v) ** 0.55 * c.tall * ALONG.k]))}`) : '';
  return { svg: svg('The whole artery cut lengthwise, with the same tear in the cap. With an antiplatelet drug the clot stays a low mound; a dashed outline shows the clot that would nearly have filled the passage without the drug. More room is left for blood.',
    along(s, { flow: t * 0.6, id: 'ap', extra: old }) + flowWords + blue(466, 24, '↓ the clot grows less', span(t, 0.4, 0.7), 'end') + roomBar(336, r, { was: Math.max(0.015, was) }), { h: 368 }),
    readout: readout([['Clot', 'down', 'smaller, still there'], ['Room for blood', 'up', 'more is left'], ['Cap', 'same', 'torn all the same']], 'Compared with the same tear, no drug') };
} };
export const scenes = { artery, lining, ldl, immune, foam, core, cap, clot, stable, vulnerable, rupture, statin, antiplatelet };

/* ---------- Explore freely and Clinical values ---------- */
export function exploreOf(settings) {
  const s = plaque(settings), r = room(s);
  return svg(`An artery cut lengthwise with ${settings.size < 0.05 ? 'hardly any plaque' : `a ${settings.type} plaque`} in its lower wall${settings.torn ? ', its cap torn and a clot standing on the tear' : ', its cap whole'}. The bar below shows the room left for blood beside a healthy artery's.`,
    along(s, { flow: 0.3, id: 'ex', extra: ghostOf(ALONG, HEALTHY) }) + flowWords + text(466, 24, settings.torn ? 'torn cap' : 'whole cap', `sm b${settings.torn ? ' red' : ''}`, 'end') + roomBar(336, r), { h: 368 });
}
const STATES = { '': HEALTHY, stable: STABLE, vulnerable: WEAK, rupture: TORN, statin: CALM, antiplatelet: HELD };
export function stateOf(id) {
  const s = STATES[id] || HEALTHY, F = ringAt(240, 168), clotted = s.clot > 0;
  return svg(`An artery cut across: ${s.size ? `a plaque in its lower wall with a ${s.core > 0.6 ? 'large' : 'small'} yellow core under a ${s.cap > 0.4 ? 'thick' : 'thin'} pale cap${clotted ? `, torn, with a ${s.clot > 0.6 ? 'clot that nearly fills the passage' : 'low clot on the tear'}` : ''}` : 'a ring of wall round a wide open passage, with no plaque'}.`,
    across(F, s, { id: 'cl', ldl: 0 }), { h: 336 });
}
