// The pictures of Lesson 39: a capillary and the tissue round it, at three magnifications.
//   far    the whole bed: arteriole, capillaries, venule                          (step 1)
//   along  one capillary from end to end, cut open, with the forces across it     (steps 3 to 7, 13, 14, 17)
//   close  one join in the wall: two lining cells, the gap, the sugar-coat filter (steps 2 and 16)
// and two more views: the tissue with its lymph vessel (steps 10, 11, 15) and the skin of a swollen leg (step 12).
//
// Expected behaviour:
//   - One code throughout: a push is a dark arrow, a protein's pull is a green arrow beside the green proteins, water
//     is the small pale-blue drops. Bright blue marks only what a step has changed.
//   - Arrow lengths, the curves and the amount of tissue fluid all come from model.js. A number is printed only where
//     clinical-values.json cites it.
//   - Every loop is seamless: drops, cells and proteins repeat after a whole number of turns.
import { svg, text, f, clamp, lerp, ease, span, path } from '/lab/kit/draw.js';
import { P, fill, mix, blob, smooth, samplePath, artGhost, arrowFixed, leader } from '/lab/kit/art/core.js';
import { vessel, capillaryBed } from '/lab/kit/art/vessels.js';
import { cellBody } from '/lab/kit/art/cell.js';
import { rbc, rbcMark } from '/lab/kit/art/blood.js';
import { betweenFill, curve } from '/lab/kit/art/chart.js';
import { NORMAL } from './model.js';

const INK = P.ui.ink, BLUE = P.ui.blue, GREEN = P.ui.green, AMBER = P.ui.amber, WHITE = P.ui.white;
const frac = x => x - Math.floor(x);
const hash = i => frac(Math.sin(i * 12.9898 + 4.1) * 43758.5453);
const part = (name, body) => `<g data-part="${name}">${body}</g>`;
const op = (a, body) => a <= 0.02 ? '' : a >= 1 ? body : `<g opacity="${f(a)}">${body}</g>`;
const bump = u => Math.min(1, u / 0.12, (1 - u) / 0.12);

/* ---------- small things ---------- */
const drop = (x, y, r = 3.4, a = 1) => a <= 0.03 ? '' : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${P.water.base}" stroke="${P.water.line}" stroke-width="1"${a < 1 ? ` opacity="${a.toFixed(2)}"` : ''}/>`;
// Albumin, the main protein of plasma: a lobed globule.
const ALB = blob(0, 0, 10, { lobes: 3, wobble: 0.14, seed: 2 });
const albumin = (x, y, r = 6, a = 1, rot = 0) => a <= 0.03 ? '' : `<path d="${ALB}" transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${(r / 10).toFixed(2)})" fill="${P.protein.base}" stroke="${P.protein.line}" stroke-width="${f(12 / r)}"${a < 1 ? ` opacity="${a.toFixed(2)}"` : ''}/>`;
const albuminGone = (x, y, r = 6, a = 1) => a <= 0.03 ? '' : `<path d="${ALB}" transform="translate(${f(x)} ${f(y)}) scale(${(r / 10).toFixed(2)})" fill="${P.ui.panel}" fill-opacity=".5" stroke="${P.ui.muted}" stroke-width="${f(12 / r)}" stroke-dasharray="${f(22 / r)} ${f(18 / r)}" opacity="${a.toFixed(2)}"/>`;
// A force: a thick arrow with a white edge, so it reads over cells.
const force = (a, b, col = INK, w = 5) => { const l = Math.max(12, w * 1.5), hw = Math.max(8, w * 1.15); return Math.hypot(b[0] - a[0], b[1] - a[1]) < 9 ? '' : arrowFixed(a, b, { col: WHITE, w: w + 4, head: { l: l + 3, w: hw + 3 } }) + arrowFixed(a, b, { col, w, head: { l, w: hw } }); };
const ghostForce = ([ax, ay], [bx, by]) => { const a = [ax - 14, ay], b = [bx - 14, by], s = Math.sign(b[1] - a[1]) || 1; return artGhost(`M${f(a[0] - 4)} ${f(a[1])} V${f(b[1] - s * 12)} H${f(b[0] - 9)} L${f(b[0])} ${f(b[1])} L${f(b[0] + 9)} ${f(b[1] - s * 12)} H${f(a[0] + 4)} V${f(a[1])} Z`, { dash: '4 3' }); };
const wavy = (y, amp, seed, x0 = -8, x1 = 488, n = 9) => Array.from({ length: n + 1 }, (_, i) => [lerp(x0, x1, i / n), y + (hash(seed + i) - 0.5) * 2 * amp]);

/* ---------- along: one capillary from end to end ---------- */
// The lumen runs y 214 to 278; its wall is 9 thick, so the tissue starts at 205. thick is the tissue's height above it.
const LUM = { y0: 214, y1: 278, cy: 246 }, WALL = 9, TOP = LUM.y0 - WALL, CLEFTS = [66, 162, 258, 354, 450];
const XA = 20, XV = 460, xOf = u => lerp(XA, XV, u);
const thickOf = v => 82 + 62 * clamp((v - 1) / 1.2, 0, 1);
const tissueTop = v => TOP - thickOf(v);

// The tissue: cells in fluid. As the fluid grows the cells keep their size and drift apart.
const CELLS = Array.from({ length: 16 }, (_, i) => ({ row: i % 2, x: -14 + 68 * Math.floor(i / 2) + (i % 2) * 33 + (hash(i) - 0.5) * 8, dy: (hash(i + 40) - 0.5) * 5, w: 62 + hash(i + 7) * 6 }));
const SEEDCELL = '<defs><g id="ax-tcell">' + cellBody({ shape: 'polygon', w: 64, h: 33, organelles: false, nucleus: { r: 7 }, key: 'tcell' }).svg + '</g></defs>';
const cellAt = (x, y, k = 1, kh = k) => `<use href="#ax-tcell" transform="translate(${f(x)} ${f(y)}) scale(${k.toFixed(2)} ${kh.toFixed(2)})"/>`;
function tissue(v, { below = true } = {}) {
  const th = thickOf(v), top = TOP - th, gap = (th - 82) / 3;
  const edge = wavy(top, 4, 3), low = wavy(318, 3, 23);
  let s = SEEDCELL + `<path d="${smooth(edge)} L488 ${TOP} L-8 ${TOP} Z" fill="${P.space.ecf}"/>`;
  if (below) s += `<path d="${smooth(low)} L488 ${LUM.y1 + WALL} L-8 ${LUM.y1 + WALL} Z" fill="${P.space.ecf}"/>`;
  // fine collagen threads between the cells
  s += `<g fill="none" stroke="${P.collagen.base}" stroke-width="1.6" stroke-linecap="round">${[0, 1, 2, 3, 4].map(i => { const y = TOP - 6 - (i + 0.3) * (th - 10) / 5; return `<path d="${smooth(wavy(y, 5, 60 + i * 11, -8, 488, 7))}" stroke-opacity=".75"/>`; }).join('')}</g>`;
  s += CELLS.map((c, i) => {
    const y = c.row ? TOP - 6 - 16 - gap : TOP - 6 - 16 - 2 * gap - 38;
    const x = 240 + (c.x - 240) * (1 + (v - 1) * 0.06);
    return cellAt(x, y + c.dy, (i % 3 === 1 ? -1 : 1) * c.w / 64, 1);
  }).join('');
  if (below) s += Array.from({ length: 7 }, (_, i) => cellAt(12 + i * 76, 303 + (hash(i + 90) - 0.5) * 3, 0.92, 0.62)).join('');
  return part('tissue', s);
}
// The capillary wall seen in section: one flat lining cell after another, thin gaps between them.
function lining(gap = 3) {
  const cell = (x0, x1, y, dir) => { const a = x0 + gap / 2, b = x1 - gap / 2, m = (a + b) / 2, o = y + dir * WALL; return `<path d="M${f(a + 2)} ${y} L${f(b - 2)} ${y} Q${f(b)} ${y} ${f(b)} ${f(y + dir * 3)} Q${f(b - 1)} ${f(o)} ${f(b - 8)} ${f(o)} L${f(m + 20)} ${f(o)} Q${f(m + 12)} ${f(o + dir * 4)} ${f(m)} ${f(o + dir * 4)} Q${f(m - 12)} ${f(o + dir * 4)} ${f(m - 20)} ${f(o)} L${f(a + 8)} ${f(o)} Q${f(a + 1)} ${f(o)} ${f(a)} ${f(y + dir * 3)} Q${f(a)} ${y} ${f(a + 2)} ${y} Z" fill="${P.capillary.base}" stroke="${P.capillary.line}" stroke-width="1.5"/><ellipse cx="${f(m)}" cy="${f(y + dir * 6.5)}" rx="13" ry="3.6" fill="${P.nucleus.base}"/>`; };
  const edges = [-30, ...CLEFTS, 546];
  return part('wall', edges.slice(1).map((x1, i) => cell(edges[i], x1, LUM.y0, -1) + cell(edges[i], x1, LUM.y1, 1)).join(''));
}
const blood = (phase, dim = 0) => { const v = vessel({ d: `M-40 ${LUM.cy} L520 ${LUM.cy}`, kind: 'capillary', lumen: 66, blood: [1, 0], cells: { n: 4, phase }, parts: { capillary: 'capillary' }, key: 'along' }); return dim ? `<g opacity="${f(1 - dim)}">${v.svg}</g>` : v.svg; };
// Plasma proteins, carried along with the blood. keep: the share still there (the rest are drawn as ghosts).
const SEATS = [[0.03, 224], [0.09, 268], [0.14, 238], [0.21, 270], [0.28, 223], [0.33, 262], [0.4, 247], [0.46, 269], [0.53, 224], [0.59, 266], [0.65, 241], [0.71, 270], [0.78, 224], [0.83, 259], [0.9, 268], [0.96, 236]];
const LEAVE = [1, 4, 6, 9, 11, 14, 3];
function plasmaProteins(phase, { lost = 0 } = {}) {
  return part('albumin', SEATS.map(([u, y], i) => {
    const w = frac(u + phase), x = -10 + 500 * w, n = LEAVE.indexOf(i), gone = n < 0 ? 0 : clamp(lost * LEAVE.length - n, 0, 1);
    return albuminGone(x, y, 6, gone * 0.9) + albumin(x, y, 6, 1 - gone, i * 50);
  }).join(''));
}
// Water through the gaps. net(u): how strongly it leaves (positive) or enters (negative) a fraction u along.
function waterThrough(phase, net, { m = 6, reach = 62 } = {}) {
  let s = '';
  CLEFTS.forEach((cx, i) => {
    const k = clamp(net((cx - XA) / (XV - XA)), -1.4, 1.4), n = Math.round(Math.abs(k) * m * 10) / 10;
    for (let j = 0; j < Math.ceil(n); j++) {
      const u0 = frac(phase + j / Math.ceil(n) + i * 0.37), u = k > 0 ? u0 : 1 - u0, a = bump(u0) * Math.min(1, n - j);
      const y = LUM.y0 + 22 - u * (reach + 22), d = y > LUM.y0 ? (y - LUM.y0) / 22 : y < TOP ? (TOP - y) / reach : 0;
      const side = hash(i * 13 + j) - 0.5;
      s += drop(cx + side * 46 * Math.pow(d, 0.8), y, 3.4, a);
    }
  });
  return part('water', s);
}
const ends = (y = 344) => text(12, y, 'arteriole end', 'sm b', 'start') + text(468, y, 'venule end', 'sm b', 'end');
const PX = 2.1, PUSH_X = [0.1, 0.32, 0.54, 0.76, 0.94].map(xOf).map(x => x - 6), PULL_X = PUSH_X.map(x => x + 0);
const pushArrow = (x, p, col = INK) => force([x, LUM.y0 + 8], [x, LUM.y0 + 8 - PX * p - 4], col);
const pullArrow = (x, p, col = GREEN) => force([x, TOP - 2 - PX * p + 8], [x, LUM.y0 + 12], col);
const uOf = x => (x - XA) / (XV - XA);

/* ---------- close: one join in the wall ---------- */
// The lining cells fill y 150 to 196; the gap between them winds from the blood (below) to the tissue (above) at x 250.
const CL = { top: 150, bot: 196, x: 250 };
function closeUp({ gap = 5, phase = 0, through = 0, out = 0.5, back = 0.35, coat = 1 }) {
  const mid = k => 5 * Math.sin(k * Math.PI * 1.6);   // the gap's winding
  const edge = side => Array.from({ length: 9 }, (_, i) => { const k = i / 8, flare = 7 * Math.pow(Math.abs(k - 0.5) * 2, 3); return [CL.x + side * (gap / 2 + flare) + mid(k), lerp(CL.top + 2, CL.bot - 2, k)]; });
  const L = edge(-1), R = edge(1);
  const cell = (pts, x) => `M${x} ${CL.top + 4} L${f(pts[0][0] + (x < 0 ? -12 : 12))} ${CL.top} Q${f(pts[0][0])} ${CL.top} ${f(pts[1][0])} ${f(pts[1][1])} ${smooth(pts.slice(1, 8)).replace(/^M[^C]*/, '')} Q${f(pts[8][0])} ${CL.bot} ${f(pts[8][0] + (x < 0 ? -12 : 12))} ${CL.bot} L${x} ${CL.bot} Z`;
  let s = `<path d="${smooth(wavy(62, 4, 5))} L488 ${CL.bot} L-8 ${CL.bot} Z" fill="${P.space.ecf}"/>`;
  s += `<g fill="none" stroke="${P.collagen.base}" stroke-width="2.4" stroke-linecap="round">${[78, 98, 122, 138].map((y, i) => `<path d="${smooth(wavy(y, 8, 70 + 9 * i, -8, 488, 6))}" stroke-opacity=".8"/>`).join('')}</g>`;
  s += part('tissue', cellBody({ shape: 'polygon', w: 150, h: 62, x: 84, y: 98, organelles: false, nucleus: { r: 15, dx: -8 }, key: 'c1' }).svg + cellBody({ shape: 'polygon', w: 150, h: 60, x: 424, y: 102, organelles: false, nucleus: { r: 15, dx: 6 }, key: 'c2' }).svg);
  // blood: plasma, with the shoulder of a red cell
  s += `<path d="M-8 ${CL.bot - 6} H488 V356 H-8 Z" fill="${P.plasma.hi}"/>`;
  s += `<clipPath id="ax-closeb"><rect x="-8" y="${CL.bot}" width="496" height="160"/></clipPath><g clip-path="url(#ax-closeb)">${part('rbc', rbc({ x: 96 + 6 * Math.sin(phase * 2 * Math.PI), y: 354, r: 62, view: 'face', key: 'cr' }).svg)}</g>`;
  s += part('wall', `<path d="${cell(L, -10)}" fill="${fill('capillary')}" stroke="${P.capillary.line}" stroke-width="1.75"/><path d="${cell(R, 490)}" fill="${fill('capillary')}" stroke="${P.capillary.line}" stroke-width="1.75"/><ellipse cx="128" cy="173" rx="46" ry="12" fill="${fill('nucleus')}" stroke="${P.nucleus.line}" stroke-width="1.2"/><ellipse cx="402" cy="173" rx="42" ry="11.500" fill="${fill('nucleus')}" stroke="${P.nucleus.line}" stroke-width="1.2"/>`);
  // the sugar coat on the blood side: short branched hairs, thinner where the wall is damaged
  let hairs = '';
  for (let i = 0; i < 74; i++) {
    const x = -4 + i * 6.7, d = Math.abs(x - CL.x), away = clamp((d - gap / 2) / 8, 0, 1), h = (15 + 6 * hash(i + 5)) * lerp(1, coat, clamp(1 - d / 170, 0, 1)) * away;
    if (h < 3) continue;
    const lean = (hash(i + 31) - 0.5) * 6;
    hairs += `M${f(x)} ${CL.bot} q${f(lean * 0.4)} ${f(h * 0.6)} ${f(lean)} ${f(h)} M${f(x + lean * 0.35)} ${f(CL.bot + h * 0.5)} l${f(lean > 0 ? -4 : 4)} ${f(h * 0.32)} `;
  }
  s += part('coat', `<path d="${hairs}" fill="none" stroke="${mix(P.glyco.base, P.lipidHead.line, 0.55)}" stroke-width="1.8" stroke-linecap="round"/>`);
  // water both ways through the gap
  const lane = (u, sd) => { const k = clamp((u - 0.36) / 0.3, 0, 1), y = u < 0.36 ? lerp(300, CL.bot, u / 0.36) : u < 0.66 ? lerp(CL.bot, CL.top, k) : lerp(CL.top, 76, (u - 0.66) / 0.34); const spread = u < 0.36 ? 1 - u / 0.36 : u > 0.66 ? (u - 0.66) / 0.34 : 0; return [CL.x + mid(1 - k) * (spread ? 1 : 1) + sd * (gap * 0.32 * (1 - spread) + 110 * Math.pow(spread, 0.8) * 1), y]; };
  let w = '';
  const N = 13;
  for (let j = 0; j < N; j++) { const u = frac(phase + j / N), [x, y] = lane(u, (hash(j + 3) - 0.5) * 2); w += drop(x, y, 4.4, bump(u) * clamp(out * N - j + 1, 0, 1)); }
  for (let j = 0; j < 6; j++) { const u = 1 - frac(phase + j / 6 + 0.08), [x, y] = lane(u, (hash(j + 53) - 0.5) * 2); w += drop(x, y, 4.4, bump(u) * clamp(back * 6 - j + 1, 0, 1)); }
  s += part('water', w);
  // albumin held back in the blood; some escape when the gap is wide
  let a = '';
  [[168, 238, 0], [206, 270, 1], [262, 246, 2], [312, 268, 3], [356, 240, 4], [410, 262, 5], [452, 238, 6], [250, 306, 7], [340, 312, 8], [420, 316, 9]].forEach(([x, y, i]) => {
    a += albumin(x + 7 * Math.sin(2 * Math.PI * (phase + i * 0.17)), y + 5 * Math.cos(2 * Math.PI * (phase + i * 0.31)), 12.5, 1, 30 * Math.sin(2 * Math.PI * (phase + i / 9)) + i * 40);
  });
  if (through > 0.02) for (let j = 0; j < 4; j++) { const u = frac(phase + j / 4), [x, y] = lane(u, (hash(j + 80) - 0.5) * 1.1); a += albumin(x, y, 12, bump(u) * clamp(through * 4 - j + 0.6, 0, 1), u * 220 + j * 70); }
  s += part('albumin', a);
  return s;
}


/* ---------- the tissue with its lymph vessel ---------- */
// A leaking capillary runs along the bottom (lumen y 330 to 374); a lymph capillary starts blind in the tissue above it
// and runs off to the right through a one-way valve. v is the amount of tissue fluid: it lifts the lymph vessel and
// parts the cells. open: how far the flaps stand open. blocked 0..1: the way out is shut.
const LY = { x0: 132, h: 27, hinge: [176, 236, 296] };
const lyY = v => 176 - 44 * clamp((v - 1) / 1.2, 0, 1);
const DRAIN_CELLS = [[34, 0.16], [58, 0.62], [92, 0.9], [150, 0.8], [216, 0.86], [282, 0.8], [348, 0.88], [412, 0.8], [468, 0.88], [414, -0.46], [348, -0.52], [282, -0.46], [216, -0.52], [150, -0.46], [84, -0.5], [18, -0.46], [480, -0.52]];
function drainage({ v = 1, phase = 0, open = 0.4, out = 1, carry = 1, blocked = 0, left = 0, valve = 1 }) {
  const cy = lyY(v), top = cy - 86 + 6 * clamp(v - 1, 0, 1), floor = 321, y0 = cy - LY.h, y1 = cy + LY.h;
  let s = SEEDCELL + `<path d="${smooth(wavy(top, 4, 11))} L488 ${floor} L-8 ${floor} Z" fill="${P.space.ecf}"/>`;
  const room = floor - y1 - 14;
  s += `<g fill="none" stroke="${P.collagen.base}" stroke-width="1.6" stroke-linecap="round">${[0.16, 0.4, 0.64, 0.88].map((k, i) => `<path d="${smooth(wavy(lerp(y1 + 8, floor - 6, k), 6, 130 + i * 11, -8, 488, 7))}" stroke-opacity=".75"/>`).join('')}${[24, 46, 68].map((d, i) => `<path d="${smooth(wavy(y0 - d * 0.9, 4, 170 + i * 11, -8, 488, 7))}" stroke-opacity=".6"/>`).join('')}</g>`;
  s += part('tissue', DRAIN_CELLS.map(([x, k], i) => cellAt(x, k >= 0 ? (x < 100 && k < 0.7 ? lerp(y0 - 4, floor - 20, k) : lerp(y1 + 20 + 0.3 * room, floor - 22, clamp((k - 0.78) / 0.1, 0, 1) * 0.5 + 0.5)) : y0 + k * 92, i % 2 ? 0.98 : -0.98, 0.94)).join(''));
  // the lymph capillary: pale lymph inside, a wall of lapped lining cells
  const lum = `M${LY.x0 + 24} ${f(y0)} H500 V${f(y1)} H${LY.x0 + 24} C${LY.x0 - 10} ${f(y1)} ${LY.x0 - 10} ${f(y0)} ${LY.x0 + 24} ${f(y0)} Z`;
  let ly = `<path d="${lum}" fill="${P.lymph.lo}"/><path d="${lum}" fill="${P.lymph.hi}" fill-opacity=".45" transform="translate(0 ${f(cy * 0.4)}) scale(1 .6)"/>`;
  const plate = (x0, x1, y, dir, swing) => {   // hinged at x1; the free end at x0 swings into the vessel
    const t = 7, d = `M${f(x1)} ${f(y)} C${f(lerp(x1, x0, 0.4))} ${f(y)} ${f(lerp(x1, x0, 0.6))} ${f(y - dir * swing * 0.35)} ${f(x0)} ${f(y - dir * (swing + 3))} L${f(x0 + 2)} ${f(y - dir * (swing + 3) + dir * t * 0.8)} C${f(lerp(x1, x0, 0.6))} ${f(y - dir * swing * 0.35 + dir * t)} ${f(lerp(x1, x0, 0.4))} ${f(y + dir * t)} ${f(x1)} ${f(y + dir * t)} Z`;
    return `<path d="${d}" fill="${P.intima.base}" stroke="${P.capillary.line}" stroke-width="1.5" stroke-linejoin="round"/><ellipse cx="${f(lerp(x1, x0, 0.3))}" cy="${f(y + dir * 3.6)}" rx="10" ry="2.8" fill="${P.nucleus.base}"/>`;
  };
  const swing = 15 * open, xs = [...LY.hinge, 356];
  // the rounded end is one cell
  ly += `<path d="M${LY.x0 + 50} ${f(y0 - 7)} H${LY.x0 + 24} C${LY.x0 - 20} ${f(y0 - 7)} ${LY.x0 - 20} ${f(y1 + 7)} ${LY.x0 + 24} ${f(y1 + 7)} H${LY.x0 + 50} V${f(y1)} H${LY.x0 + 24} C${LY.x0 - 10} ${f(y1)} ${LY.x0 - 10} ${f(y0)} ${LY.x0 + 24} ${f(y0)} H${LY.x0 + 50} Z" fill="${P.intima.base}" stroke="${P.capillary.line}" stroke-width="1.5" stroke-linejoin="round"/><ellipse cx="${LY.x0 - 5.5}" cy="${f(cy)}" rx="2.8" ry="10" fill="${P.nucleus.base}"/>`;
  for (const [y, dir] of [[y0, -1], [y1, 1]]) for (let i = 0; i < 3; i++) ly += plate(xs[i] - 2, xs[i + 1] + 8, y, dir, swing);
  ly += [[y0 - 7, y0], [y1, y1 + 7]].map(([a, b], i) => `<path d="M356 ${f(a)} H500 V${f(b)} H356 Z" fill="${P.intima.base}" stroke="${P.capillary.line}" stroke-width="1.5"/><ellipse cx="${i ? 424 : 440}" cy="${f((a + b) / 2)}" rx="10" ry="2.8" fill="${P.nucleus.base}"/>`).join('');
  s += part('lymph', ly);
  // threads from the flaps' edges out into the tissue
  s += part('threads', `<g fill="none" stroke="${P.adventitia.line}" stroke-width="1.5" stroke-linecap="round">${LY.hinge.flatMap(x => [[y0 - 7, -1], [y1 + 7, 1]].map(([y, d]) => `<path d="M${x + 4} ${f(y)} q${-6} ${d * 12} ${-18} ${d * 20} M${x + 7} ${f(y)} q2 ${d * 14} 8 ${d * 24} M${x + 5} ${f(y)} q-1 ${d * 12} -6 ${d * 26}"/>`)).join('')}</g>`);
  // the one-way valve
  const vx = 392, vo = LY.h * (0.06 + 0.62 * valve);
  s += part('valve', [-1, 1].map(d => `<path d="M${vx} ${f(cy + d * LY.h)} Q${vx + 8} ${f(cy + d * lerp(vo, LY.h, 0.4))} ${vx + 36} ${f(cy + d * vo)} Q${vx + 18} ${f(cy + d * lerp(vo, LY.h, 0.72))} ${vx + 15} ${f(cy + d * LY.h)} Z" fill="${P.valve.base}" stroke="${P.valve.line}" stroke-width="1.5" stroke-linejoin="round"/>`).join(''));
  if (blocked > 0.02) s += op(blocked, `<path d="${blob(452, cy, 26, { lobes: 5, wobble: 0.1, seed: 4 })}" fill="${P.adventitia.lo}" stroke="${P.adventitia.line}" stroke-width="1.75"/><g fill="none" stroke="${P.adventitia.line}" stroke-width="1.6" stroke-linecap="round"><path d="M436 ${f(cy - 9)} q14 -7 30 2 M434 ${f(cy + 2)} q16 -6 36 0 M438 ${f(cy + 12)} q12 -5 28 -1"/></g>`);
  // the capillary along the bottom
  s += part('capillary', vessel({ d: 'M-40 352 L520 352', kind: 'capillary', lumen: 44, blood: [1, 0], cells: { n: 7, phase }, key: 'low' }).svg);
  const lc = [-26, 70, 166, 262, 358, 454, 550];
  s += lc.slice(1).map((x1, i) => { const a = lc[i] + 1.5, b = x1 - 1.5, m = (a + b) / 2; return `<path d="M${a} 330 H${b} L${b - 5} 322.500 H${m + 18} Q${m} 316 ${m - 18} 322.500 H${a + 5} Z" fill="${P.capillary.base}" stroke="${P.capillary.line}" stroke-width="1.4" stroke-linejoin="round"/><ellipse cx="${m}" cy="324.500" rx="12" ry="3.200" fill="${P.nucleus.base}"/>`; }).join('');
  // fluid: out of the capillary, across the tissue, in under a flap, along and away
  const N = 30, route = (j, u) => {
    const gx = [70, 166, 262, 358][j % 4], door = [0, 1, 2][j % 3], hx = LY.hinge[door] + 1, wob = (hash(j) - 0.5) * 30;
    const P1 = [[gx + wob * 0.2, 344], [gx + wob * 0.3, 318], [lerp(gx, hx, 0.45) + wob, lerp(floor, y1, 0.42)], [hx - 5, y1 + 13], [hx + 12, y1 - 6], [hx + 60, cy + (hash(j + 9) - 0.5) * 24], [vx + 30, cy + (hash(j + 9) - 0.5) * 10], [500, cy + (hash(j + 19) - 0.5) * 26]];
    const T = [0, 0.09, 0.32, 0.48, 0.54, 0.7, 0.86, 1]; let i = 1; while (i < 7 && u > T[i]) i++;
    const k = (u - T[i - 1]) / (T[i] - T[i - 1]);
    return [lerp(P1[i - 1][0], P1[i][0], k), lerp(P1[i - 1][1], P1[i][1], k)];
  };
  let w = '';
  for (let j = 0; j < N; j++) {
    const u = frac(phase + j / N), [x, y] = route(j, u), early = u < 0.42 ? clamp(out * N * 0.55 - (j * 7) % N + 1, 0, 1) : clamp(carry * N * 0.55 - (j * 7) % N + 1, 0, 1);
    w += drop(x, y, 3.8, bump(u) * early);
  }
  // fluid that has nowhere to go
  const pool = clamp((v - 1) / 1.1, 0, 1);
  for (let j = 0; j < 34; j++) { const x = 14 + 452 * hash(j + 200), y = lerp(y1 + 16, floor - 8, hash(j + 300)); w += drop(x + 2 * Math.sin(2 * Math.PI * (phase + hash(j))), y, 3.8, clamp(pool * 34 - j, 0, 1) * 0.95); }
  s += part('water', w);
  // proteins that lymph would have carried away
  s += part('albumin', Array.from({ length: 9 }, (_, j) => albumin(46 + 398 * frac(0.13 + j * 0.383), lerp(y1 + 22, floor - 16, frac(0.3 + j * 0.61)), 6.5, clamp(left * 9 - j, 0, 1), j * 55)).join(''));
  return s;
}

/* ---------- the skin of a swollen leg ---------- */
// dent: how deep the skin is pressed in (0 to 1); finger: where the fingertip is (0 away, 1 pressing).
function skin({ dent = 0, finger = 0, phase = 0, squeeze = 0 }) {
  const X = 240, sag = (x, k) => 40 * dent * k * Math.exp(-Math.pow((x - X) / 50, 2));
  const layer = (y, k) => Array.from({ length: 25 }, (_, i) => { const x = -8 + i * 20.7; return [x, y + sag(x, k) + 1.5 * Math.sin(i * 1.3)]; });
  const fillTo = (a, b) => `${smooth(a)} L${f(b[b.length - 1][0])} ${f(b[b.length - 1][1])} ${smooth(b.slice().reverse()).replace(/^M/, 'L')} Z`;
  const l0 = layer(128, 1), l1 = layer(134, 1), l2 = layer(146, 0.98), l3 = layer(192, 0.86), bone = layer(334, 0).map(([x], i) => [x, 338 + 2 * Math.sin(i)]);
  let s = part('subcutis', `<path d="${fillTo(l3, bone)}" fill="${P.space.ecf}"/>`);
  // fat lobules, pushed apart by fluid; under the finger the fluid between them is squeezed away
  let fat = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) {
    const i = r * 9 + c, x0 = 14 + c * 57 + (r % 2) * 26, d = (x0 - X) / 60, y = 220 + r * 42 + sag(x0, 0.75 - 0.24 * r), x = x0 - 0;
    fat += `<path d="${blob(x, y, 18.5, { lobes: 0, wobble: 0.09, seed: i + 2 })}" transform="translate(${f(x)} ${f(y)}) scale(1.24 ${f(0.96 - 0.12 * dent * Math.exp(-d * d))}) translate(${f(-x)} ${f(-y)})" fill="${P.lipid.base}" stroke="${P.lipid.line}" stroke-width="1.4"/>`;
  }
  s += part('fat', fat);
  s += part('bone', `<path d="${smooth(bone)} L488 364 L-8 364 Z" fill="${P.boneCortical.base}" stroke="${P.boneCortical.line}" stroke-width="1.75"/>`);
  // the fluid: drops between the lobules, forced sideways from under the finger
  let w = '';
  for (let j = 0; j < 60; j++) {
    const r = j % 3, c = Math.floor(9 * hash(j + 400)), x0 = 14 + c * 57 + (r % 2) * 26 + 28.5 + 7 * (hash(j + 500) - 0.5), y0 = 220 + r * 42 + 34 * (hash(j + 600) - 0.5), near = Math.exp(-Math.pow((x0 - X) / 64, 2));
    const x = x0 + Math.sign(x0 - X || 1) * 74 * near * squeeze;
    w += drop(x + 1.6 * Math.sin(2 * Math.PI * (phase + hash(j))), y0 + sag(x0, 0.5), 3.8);
  }
  s += part('water', w);
  s += part('dermis', `<path d="${fillTo(l2, l3)}" fill="${fill('dermis')}" stroke="none"/><path d="${smooth(l3)}" fill="none" stroke="${P.dermis.line}" stroke-width="1.2"/><g fill="none" stroke="${P.collagen.base}" stroke-width="1.8" stroke-linecap="round">${[158, 170, 182].map((y, i) => `<path d="${smooth(layer(y, 0.95 - i * 0.03).map(([x, yy], k) => [x, yy + 3 * Math.sin(k * 2 + i)]))}"/>`).join('')}</g>`);
  s += part('epidermis', `<path d="${fillTo(l1, l2)}" fill="${P.epidermis.base}"/><path d="${fillTo(l0, l1)}" fill="${P.corneum.base}"/><path d="${smooth(l0)}" fill="none" stroke="${P.epidermis.line}" stroke-width="1.75"/>`);
  if (finger > 0.01) {
    const y = lerp(28, 127 + 40 * dent, finger), h = 170;
    s += part('finger', op(clamp(finger * 5, 0, 1), `<path d="M${X - 30} ${f(y - h)} V${f(y - 34)} C${X - 30} ${f(y - 8)} ${X - 17} ${f(y)} ${X} ${f(y)} C${X + 17} ${f(y)} ${X + 30} ${f(y - 8)} ${X + 30} ${f(y - 34)} V${f(y - h)} Z" fill="${fill('epidermis')}" stroke="${P.epidermis.line}" stroke-width="1.75"/><path d="M${X + 30} ${f(y - 66)} C${X + 25} ${f(y - 62)} ${X + 24} ${f(y - 40)} ${X + 22} ${f(y - 14)} C${X + 29} ${f(y - 20)} ${X + 32} ${f(y - 34)} ${X + 32} ${f(y - 64)} Z" fill="${P.corneum.base}" fill-opacity=".45" stroke="${P.epidermis.line}" stroke-width="1.2"/><path d="M${X - 24} ${f(y - 62)} q10 5 22 2" fill="none" stroke="${P.epidermis.line}" stroke-width="1.2" stroke-linecap="round"/>`));
  }
  return s;
}

/* ---------- the scenes ---------- */
// A label on the white plate with a leader to its target.
const tag = (x, y, words, to, { anchor = 'middle', cls = 'sm b', from } = {}) => leader(from || [x, y + (to[1] > y ? 6 : -17)], to, { elbow: false }) + text(x, y, words, cls, anchor);
const lift = (dy, body) => `<g transform="translate(0 ${f(dy)})">${body}</g>`;
const blueWord = (x, y, words, a = 1, anchor = 'middle') => op(a, `<g data-delta>${text(x, y, words, 'sm b blue', anchor)}</g>`);
const mm = p => `${Math.round(p)} mmHg`;

export function makeScenes(m, cv) {
  const S = Object.fromEntries(Object.entries(cv.modelBaseline.scenarios).filter(([k]) => k !== 'about').map(([k, v]) => [k, { ...NORMAL, ...v.settings }]));
  const part_ = (id, e) => { const to = S[id], o = {}; for (const k in NORMAL) o[k] = lerp(NORMAL[k], to[k], e); return o; };
  const net0 = u => (m.pushAt(u) - m.pull(NORMAL)) / 10;
  const P0 = PUSH_X.map(uOf);
  const base = ({ v = 1, phase = 0, pp = {}, gap, net = u => 0.4, below = true, reach }) => tissue(v, { below }) + blood(phase) + plasmaProteins(phase, pp) + lining(gap) + waterThrough(phase * 2, net, reach ? { reach } : {});
  const ghostTop = a => op(a, artGhost(smooth(wavy(tissueTop(1), 4, 3))));

  /* ---- the place ---- */
  // The bed is drawn once; only its red cells move.
  const capillaryScene = {
    duration: 9000, loop: true, rest: 0,
    mount(host) {
      const b = capillaryBed({ x: 6, y: 58, w: 468, h: 262, n: 4, lumens: { arteriole: 15, capillary: 8, venule: 20 }, parts: { arteriole: 'arteriole', capillary: 'capillary', venule: 'venule', tissue: 'tissue' }, key: 'bed' });
      host.innerHTML = svg('A block of tissue seen from the side. A small artery, the arteriole, enters at the upper left and feeds four thin capillaries that cross between the tissue cells and join a venule on the right. The blood darkens from red to blue-purple as it crosses.', b.svg
        + tag(12, 30, 'arteriole', [40, 97], { anchor: 'start', from: [46, 36] }) + tag(240, 30, 'capillary', [240, 146]) + tag(468, 30, 'venule', [440, 99], { anchor: 'end', from: [440, 36] })
        + tag(12, 354, 'tissue cell', [128, 302], { anchor: 'start', from: [112, 338] }) + tag(468, 354, 'interstitial fluid', [B1[0], B1[1]], { anchor: 'end', from: [330, 337] }), { h: 366 });
      const cells = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      host.querySelector('svg').append(cells);
      const routes = [[b.arteriole, 6, 6.4, 1, 1], [b.venule, 5, 6.4, 0, 0], ...b.paths.map(d => [d, 4, 4.6, 1, 0])].map(([d, n, r, k0, k1]) => ({ pts: samplePath(d, 120), n, r, k0, k1 }));
      const render = t => {
        cells.innerHTML = routes.map(({ pts, n, r, k0, k1 }, q) => Array.from({ length: n }, (_, j) => {
          const u = frac(t * (q < 2 ? 2 : 1) + j / n + q * 0.19), i = Math.min(118, Math.floor(u * 119)), a = pts[i], c = pts[i + 1], g = u * 119 - i;
          return rbcMark(lerp(a[0], c[0], g), lerp(a[1], c[1], g), { ox: lerp(k0, k1, u), rx: r, ry: r * 0.62, angle: Math.atan2(c[1] - a[1], c[0] - a[0]) * 180 / Math.PI, opacity: clamp(Math.min(u, 1 - u) / 0.05, 0, 1) });
        }).join('')).join('');
      };
      render(0);
      return { render };
    },
  };
  const B1 = [296, 306];
  const wallScene = {
    duration: 9000, loop: true, rest: 0,
    render(t) {
      return svg('A close view of the capillary wall. Two flat lining cells meet at a narrow gap. A fringe of sugar chains covers their blood side. Water drops pass both ways through the gap; the large albumin proteins stay in the blood.', closeUp({ phase: t, out: 0.55, back: 0.55 })
        + tag(12, 30, 'endothelial cell', [190, 162], { anchor: 'start', from: [140, 36] }) + tag(252, 30, 'gap', [251, 156]) + tag(468, 30, 'interstitial fluid', [322, 118], { anchor: 'end', from: [345, 36] })
        + tag(30, 390, 'red cell', [90, 330], { anchor: 'start', from: [66, 373] }) + tag(214, 390, 'glycocalyx', [200, 209], { from: [196, 373] }) + tag(384, 390, 'albumin', [350, 322], { from: [376, 373] }), { h: 402 });
    },
  };

  /* ---- the four forces ---- */
  const hydrostaticScene = {
    duration: 8000, loop: true, rest: 0,
    render(t) {
      return svg(`One capillary cut open from end to end. Arrows point out through its wall: long at the arteriole end, about ${cv.anchors.arteriole} millimetres of mercury, and shorter toward the venule end, about ${cv.anchors.venule}.`, lift(-68, base({ phase: t, net: u => 0.9 - 0.45 * u })
        + part('push', PUSH_X.map((x, i) => pushArrow(x, m.pushAt(P0[i]))).join('')) + ends())
        + text(12, 32, `about ${mm(cv.anchors.arteriole)}`, 'sm b', 'start') + text(468, 32, `about ${mm(cv.anchors.venule)}`, 'sm b', 'end'), { h: 290 });
    },
  };
  const plasmaScene = {
    duration: 8000, loop: true, rest: 0,
    render(t) {
      return svg(`The same capillary. Green albumin proteins fill the plasma and none are drawn outside. Green arrows of equal length, about ${cv.anchors.plasma} millimetres of mercury, point in through the wall all along it, and water follows them in.`, lift(-68, base({ phase: t, net: () => -0.7 })
        + part('pull', PULL_X.map(x => pullArrow(x, m.pull(NORMAL))).join('')) + ends())
        + text(240, 32, `about ${mm(cv.anchors.plasma)}, all along`, 'sm b green'), { h: 290 });
    },
  };
  // How tissue pressure answers extra fluid: x is fluid, y is pressure. The shape is the model's; no axis numbers.
  const compliance = v => {
    const x = q => lerp(150, 446, (q - 1) / 1.05), y = p => 352 - p * 9.5, pts = [];
    for (let q = 1; q <= 2.05; q += 0.025) pts.push([x(q), y(m.tissueAt(q))]);
    const d = [x(v), y(m.tissueAt(v))];
    return `<path d="M144 288 V372 H460" fill="none" stroke="${INK}" stroke-width="1.5"/><path d="M144 352 H460" stroke="${P.ui.ghost}" stroke-width="1.5" stroke-dasharray="4 4"/>` + curve(pts, { role: 'live', col: INK, extra: 'data-part="tissue-push"' }).replace('stroke-width="4"', 'stroke-width="3"')
      + `<circle cx="${f(d[0])}" cy="${f(d[1])}" r="7" fill="${INK}" stroke="${WHITE}" stroke-width="2"/>` + text(134, 358, 'zero', 'xs muted', 'end') + text(134, 302, 'tissue', 'xs b', 'end') + text(134, 322, 'pressure', 'xs b', 'end') + text(460, 394, 'fluid in the tissue', 'xs b', 'end');
  };
  const tissuepressureScene = {
    duration: 7000, loop: false, stages: [[0, 'healthy tissue'], [0.3, 'fluid builds up'], [0.75, 'it pushes back']],
    render(t) {
      const v = lerp(1, 1.95, ease.inOut(span(t, 0.12, 0.9))), p = m.tissueAt(v), k = clamp(p / 4, 0, 1);
      const arrows = PUSH_X.map(x => force([x, TOP - 12 - 40 * k], [x, TOP + 6], INK)).join('');
      return svg('Tissue beside a capillary, and under it a curve of tissue pressure against tissue fluid. In healthy tissue the pressure sits just below zero. As fluid builds up it climbs to zero quickly, then slowly rises above it, and arrows push in on the capillary wall.', `<clipPath id="ax-tpclip"><rect x="0" y="-20" width="480" height="282"/></clipPath><g clip-path="url(#ax-tpclip)">${lift(-8, tissue(v, { below: false }) + blood(t * 2) + plasmaProteins(t * 2) + lining())}${lift(-8, part('tissue-push', k > 0.08 ? arrows : ''))}</g><rect x="0" y="252" width="480" height="20" fill="${WHITE}"/>`
        + text(240, 30, p < -0.2 ? 'just below zero: no push in' : p < 0.35 ? 'At zero' : 'above zero: it pushes in', 'sm b') + compliance(v), { h: 404 });
    },
  };
  const OUTSIDE = [[121, 0], [326, 1], [222, 0.9], [393, 0], [54, 0], [257, 0], [158, 1], [430, 1], [325, 0], [90, 1], [189, 0], [292, 2], [140, 2], [458, 0]];
  const outsideProteins = (n, v, phase) => part('outside', OUTSIDE.map(([x, k], i) => albumin(x + 4 * Math.sin(2 * Math.PI * (phase + i * 0.21)), TOP - 9 - ((thickOf(v) - 82) / 6 + (k ? 1 : 0) * 0) - k * (36 + (thickOf(v) - 82) / 3), 6.5, clamp(n - i, 0, 1), i * 47)).join(''));
  const outLen = q => 14 + 5.4 * q;
  const outArrow = (x, q, col = GREEN) => force([x, LUM.y0 + 8], [x, LUM.y0 + 8 - WALL - outLen(q)], col);
  const tissueScene = {
    duration: 8000, loop: true, rest: 0,
    render(t) {
      return svg('The same capillary. Three albumin proteins have slipped out among the tissue cells; many more fill the plasma. Short green arrows point out through the wall: a small pull toward the tissue.', lift(-68, base({ phase: t, net: () => 0.3 }) + outsideProteins(3, 1, t)
        + part('outside-pull', PUSH_X.map(x => outArrow(x, m.outside(NORMAL))).join('')) + ends())
        + text(240, 32, 'a small pull outward', 'sm b green'), { h: 290 });
    },
  };

  /* ---- the balance ---- */
  const balanceScene = {
    duration: 9000, loop: true, loopFrom: 0.6, stages: [[0, 'the push'], [0.2, 'the pull'], [0.4, 'what is left'], [0.6, 'water leaves']],
    render(t) {
      const a = cv.anchors, k1 = ease(span(t, 0.02, 0.18)), k2 = ease(span(t, 0.22, 0.38)), k3 = ease(span(t, 0.42, 0.56)), go = clamp(span(t, 0.56, 0.6), 0, 1), ph = t < 0.6 ? 0.1 + t / 6 : 0.2 + (t - 0.6) * 2.5;
      const Q = 3.5, wall = 270, x1 = 92, x2 = 222, x3 = 352, foot = wall + 26;
      const g = `<g transform="translate(-6 -58.5) scale(1.6)">${tissue(1, { below: false })}${blood(ph)}${plasmaProteins(ph)}${lining()}${go > 0 ? op(go, waterThrough(ph * 2, () => 1)) : ''}</g>`;
      return svg(`The wall near the arteriole end, with the forces drawn to one scale. A dark arrow pushes out with ${a.arteriole} millimetres of mercury, a green arrow pulls in with ${a.plasma}, and what is left over is ${a.arteriole - a.plasma} outward, so water leaves.`, `<clipPath id="ax-balclip"><rect x="0" y="62" width="480" height="318"/></clipPath><g clip-path="url(#ax-balclip)">${g}</g>`
        + part('push', force([x1, foot], [x1, foot - Q * a.arteriole * k1], INK, 8)) + part('pull', force([x2, wall - 26 - Q * a.plasma * k2 + 40], [x2, wall + 14], GREEN, 8).replace(/^$/, ''))
        + part('net', force([x3, wall + 2], [x3, wall + 2 - Q * (a.arteriole - a.plasma) * k3], INK, 12))
        + op(k1, text(x1, 28, 'push out', 'sm b') + text(x1, 50, String(a.arteriole), 'sm')) + op(k2, text(x2, 28, 'pull in', 'sm b green') + text(x2, 50, String(a.plasma), 'sm green')) + op(k3, text(x3 + 10, 28, 'left over', 'sm b') + text(x3 + 10, 50, `${a.arteriole - a.plasma} mmHg out`, 'sm')), { h: 380 });
    },
  };
  // The chart under a cut-open capillary, sharing its length. y runs from 10 to 40 mmHg.
  const CX = u => lerp(62, 440, u), CY = p => 372 - (p - 10) * 6.2;
  const line = fn => Array.from({ length: 41 }, (_, i) => [CX(i / 40), CY(fn(i / 40))]);
  const tubeStrip = phase => {
    const v = vessel({ d: 'M-40 86 L520 86', kind: 'capillary', lumen: 40, blood: [1, 0], cells: { n: 7, phase }, key: 'strip' });
    const e = [-34, 62, 156.5, 251, 345.5, 440, 534], lc = (y, d) => e.slice(1).map((b, i) => { const a = e[i] + 1.5, c = b - 1.5, mid = (a + c) / 2; return `<path d="M${a} ${y} H${c} L${c - 5} ${y + d * 7} H${mid + 18} Q${mid} ${y + d * 13} ${mid - 18} ${y + d * 7} H${a + 5} Z" fill="${P.capillary.base}" stroke="${P.capillary.line}" stroke-width="1.4" stroke-linejoin="round"/><ellipse cx="${mid}" cy="${y + d * 5}" rx="11" ry="3" fill="${P.nucleus.base}"/>`; }).join('');
    return part('capillary', v.svg) + lc(66, -1) + lc(106, 1);
  };
  const flowOut = (x, n, a = 1) => Math.abs(n) < 0.6 ? '' : op(a, [[66, -1], [106, 1]].map(([y, d]) => n > 0 ? force([x, y - d * 5], [x, y + d * (11 + 1.9 * n)], INK) : force([x, y + d * (15 - 1.9 * n)], [x, y - d * 5], INK)).join(''));
  const alongScene = {
    duration: 10000, loop: true, rest: 0.13, stages: [[0, 'arteriole end'], [0.36, 'the middle'], [0.62, 'venule end']],
    render(t) {
      const u = 0.5 - 0.5 * Math.cos(Math.PI * clamp(t / 0.9, 0, 1)), a = cv.anchors, push = line(x => m.pushAt(x)), pull = line(() => a.plasma), n = m.pushAt(u) - a.plasma, x = CX(u);
      const mid = push.findIndex(p => p[1] >= CY(a.plasma)), fadeP = Math.min(1, t / 0.04, (1 - t) / 0.05);
      return svg(`A capillary cut open above a chart of the same length. The push falls from ${a.arteriole} to ${a.venule} millimetres of mercury and crosses the steady pull of ${a.plasma} near the middle. Before the crossing water leaves; after it, by these textbook sums, water returns.`, tubeStrip(t * 2)
        + part('filtration', betweenFill(push.slice(0, mid + 1), pull.slice(0, mid + 1), AMBER, 0.2)) + part('absorption', betweenFill(push.slice(mid), pull.slice(mid), GREEN, 0.2))
        + `<path d="M54 176 V376 H452" fill="none" stroke="${INK}" stroke-width="1.5"/>`
        + part('pull', curve(pull, { col: GREEN })) + part('push', curve(push, { col: INK }))
        + op(fadeP, `<path d="M${f(x)} 116 V376" stroke="${P.ui.muted}" stroke-width="1.5" stroke-dasharray="4 4"/>` + `<circle cx="${f(x)}" cy="${f(CY(m.pushAt(u)))}" r="6.500" fill="${INK}" stroke="${WHITE}" stroke-width="2"/>` + part('net', flowOut(x, n)))
        + text(46, CY(a.arteriole) + 6, a.arteriole, 'sm', 'end') + text(46, CY(a.plasma) + 6, a.plasma, 'sm green', 'end') + text(448, CY(a.venule) + 6, a.venule, 'sm', 'start')
        + text(150, 204, 'push out', 'sm b', 'start') + text(452, CY(a.plasma) - 10, 'pull in', 'sm b green', 'end')
        + text(100, CY(a.plasma) + 26, 'water out', 'xs b amber', 'start') + text(356, CY(20.6) + 47, 'water in', 'xs b green', 'middle')
        + text(12, 26, 'arteriole end', 'sm b', 'start') + text(468, 26, 'venule end', 'sm b', 'end') + text(54, 398, 'along the capillary', 'xs muted', 'start') + text(468, 398, 'mmHg', 'xs muted', 'end'), { h: 408 });
    },
  };
  const steadyScene = {
    duration: 9000, loop: true, loopFrom: 0.6, stages: [[0, 'the textbook sum'], [0.25, 'minutes later'], [0.6, 'steady state']],
    render(t) {
      const e = ease.inOut(span(t, 0.22, 0.58)), a = cv.anchors, push = line(x => m.pushAt(x)), classic = line(() => a.plasma), ph = t < 0.6 ? t / 0.6 * 1 : (t - 0.6) * 2.5;
      // The pull that counts across the wall slips below the push wherever water would have come back in.
      const eff = x => lerp(a.plasma, Math.min(a.plasma, m.pushAt(x) - 1.7) - (x < 0.5 ? 0.6 * x : 0.3), e), pull = line(eff), cross = push.findIndex((p, i) => p[1] >= pull[i][1]);
      const out = cross < 0 ? 40 : cross;
      return svg('The same capillary and chart. The classic flat line of the pull is now a dashed ghost. The pull that counts sinks along the second half until it runs just under the push, so a little water leaves all the way along and none comes back in.', tubeStrip(ph)
        + part('filtration', betweenFill(push.slice(0, out + 1), pull.slice(0, out + 1), AMBER, 0.2)) + (cross >= 0 && out < 40 ? betweenFill(push.slice(out), pull.slice(out), GREEN, 0.2) : '')
        + `<path d="M54 176 V376 H452" fill="none" stroke="${INK}" stroke-width="1.5"/>` + op(clamp(e * 3, 0, 1), artGhost(`M${CX(0)} ${CY(a.plasma)} H${CX(1)}`))
        + part('pull', curve(pull, { col: GREEN })) + part('push', curve(push, { col: INK }))
        + part('net', [0.03, 0.25, 0.5, 0.75, 0.97].map(u => flowOut(CX(u), m.pushAt(u) - eff(u))).join(''))
        + text(150, 204, 'push out', 'sm b', 'start') + text(98, CY(a.plasma) + 28, 'pull in', 'sm b green', 'start') + op(e, text(452, CY(a.plasma) - 10, 'the textbook line', 'xs muted', 'end'))
        + text(12, 26, 'arteriole end', 'sm b', 'start') + text(468, 26, 'venule end', 'sm b', 'end') + text(54, 398, 'along the capillary: a pattern, not measurements', 'xs muted', 'start'), { h: 408 });
    },
  };
  const drainageScene = {
    duration: 9000, loop: true, rest: 0.3,
    render(t) {
      const b = 0.5 - 0.5 * Math.cos(2 * Math.PI * t * 2), v = 1 + 0.12 * b;
      return svg('Tissue with a leaking blood capillary along the bottom and a lymph capillary above it. The lymph capillary starts as a blind end. Threads tie its lapped wall cells to the tissue; as fluid builds up the flaps part, fluid slips in and runs right through a one-way valve.', lift(0, drainage({ v, phase: t, open: 0.12 + 0.6 * b, valve: 0.35 + 0.65 * b, out: 0.7, carry: 0.7 }))
        + tag(12, 30, 'lymph capillary', [128, lyY(v) - 14], { anchor: 'start', from: [96, 36] }) + tag(196, 58, 'thread', [173, lyY(v) - LY.h - 20], { from: [190, 64] }) + tag(262, 30, 'flap', [252, lyY(v) - LY.h - 1], { from: [262, 36] }) + tag(468, 30, 'one-way valve', [408, lyY(v) - LY.h + 9], { anchor: 'end', from: [412, 36] })
        + text(12, 402, 'capillary', 'sm b', 'start') + text(468, 402, 'lymph runs on toward the heart', 'sm', 'end'), { h: 412 });
    },
  };
  const meters = (y, leak, drain, limit) => {
    const X = 158, k = 84, row = (yy, words, val, col, name) => text(12, yy + 13, words, 'sm b', 'start') + part(name, `<rect x="${X}" y="${yy}" width="${f(val * k)}" height="16" rx="2" fill="${col}"/>`);
    return row(y, 'leaking out', leak, AMBER, 'filtration') + row(y + 25, 'lymph drains', drain, P.ui.teal, 'drained') + `<path d="M${f(X + limit * k)} ${y + 21} V${y + 47}" stroke="${INK}" stroke-width="2.5"/>` + text(X + limit * k + 8, y + 39, 'its limit', 'xs', 'start');
  };
  const edemaScene = {
    duration: 9000, loop: false, stages: [[0, 'in step'], [0.2, 'lymph keeps up'], [0.45, 'past its limit'], [0.7, 'edema']],
    render(t) {
      const rise = lerp(0, 3, ease.inOut(span(t, 0.12, 0.34))) + lerp(0, 9, ease.inOut(span(t, 0.42, 0.6))), s = { ...NORMAL, rise }, end = m.steady(s).fluid;
      const v = rise <= 3.01 ? end : lerp(m.steady({ ...NORMAL, rise: 3 }).fluid, end, ease.inOut(span(t, 0.46, 0.96)));
      const leak = m.leak(v, s), drain = m.drain(v, s);
      return svg('Tissue between a leaking capillary and a lymph vessel, with two bars above it. At first the leak and the lymph drainage are equal. The leak grows, and lymph keeps up to its limit; past that, fluid stays behind and spreads the cells apart.', lift(28, drainage({ v, phase: t * 3, open: clamp(0.15 + (drain - 1) * 0.6, 0, 1), valve: 1, out: clamp(0.4 + leak * 0.3, 0, 1.6), carry: 0.35 + 0.3 * drain }))
        + `<rect x="0" y="0" width="480" height="60" fill="${WHITE}"/>` + meters(8, leak, drain, m.drain(m.FULL, NORMAL)), { h: 404 });
    },
  };
  const pittingScene = {
    duration: 7000, loop: false, stages: [[0, 'swollen skin'], [0.2, 'press'], [0.6, 'let go'], [0.75, 'the dent stays']],
    render(t) {
      const down = ease.inOut(span(t, 0.16, 0.36)), up = ease.inOut(span(t, 0.58, 0.74)), press = ease.inOut(span(t, 0.3, 0.54)), dent = press * (1 - 0.16 * span(t, 0.6, 1)), finger = down * (1 - up);
      const dents = span(t, 0.74, 0.84);
      return svg('Skin over the shin bone in section, swollen with fluid between the fat lobules. A fingertip presses in and forces the fluid sideways. When it lifts, the dent stays.', skin({ dent, finger, squeeze: press * (1 - 0.12 * span(t, 0.6, 1)), phase: t * 2 })
        + (finger < 0.02 && dent < 0.1 ? tag(12, 60, 'skin', [60, 132], { anchor: 'start', from: [36, 66] }) : '')
        + op(dents, tag(240, 60, 'the dent stays', [240, 160])) + (t < 0.16 ? tag(468, 60, 'fluid between the fat', [404, 241], { anchor: 'end', from: [404, 66] }) : '')
        + (press > 0.1 && t < 0.6 ? part('push', force([196, 262], [196 - 60 * press, 262], INK) + force([284, 262], [284 + 60 * press, 262], INK)) + op(span(press, 0.4, 0.8), text(120, 60, 'fluid is pushed aside', 'sm b')) : '')
        + text(12, 388, 'shin bone', 'sm b', 'start'), { h: 398 });
    },
  };

  /* ---- what changes it ---- */
  const morph = (draw, duration = 9000) => ({ duration, loop: true, loopFrom: 0.5, stages: [[0, 'normal'], [0.12, 'the change'], [0.5, 'afterwards']], render: t => draw(ease.inOut(span(t, 0.08, 0.48)), t < 0.5 ? t * 2 : (t - 0.5) * 2) });
  const hydroScene = morph((e, ph) => {
    const s = part_('hydro', e), v = lerp(1, m.steady(S.hydro).fluid, e);
    return svg('The capillary with pressure backing up into it from the veins. The outward arrows have grown past their dashed normal lengths, most at the venule end, and the tissue above has swollen past its dashed normal edge.', lift(-18, base({ v, phase: ph, net: u => (0.4 + 0.9 * e) * (0.8 + 0.3 * u * e), reach: 80 }) + ghostTop(e)
      + part('push', PUSH_X.map((x, i) => (e > 0.05 ? ghostForce([x, LUM.y0 + 8], [x, LUM.y0 + 4 - PX * m.pushAt(P0[i])]) : '') + force([x + (e > 0.05 ? 0 : 0), LUM.y0 + 8], [x, LUM.y0 + 4 - PX * m.pushAt(P0[i], s)], e > 0.05 ? BLUE : INK)).join('')) + ends())
      + blueWord(240, 26, 'push rises, most at the venule end', clamp(e * 2 - 0.6, 0, 1)) + op(clamp(e * 2 - 0.6, 0, 1), force([468, 350], [396, 350], BLUE)) + blueWord(384, 356, 'backs up from the veins', clamp(e * 2 - 0.6, 0, 1), 'end'), { h: 368 });
  });
  const oncoticScene = morph((e, ph) => {
    const s = part_('oncotic', e), v = lerp(1, m.steady(S.oncotic).fluid, e);
    return svg('The capillary with fewer albumin proteins in its plasma; dashed outlines mark the missing ones. The inward arrows have shortened inside their dashed normal lengths, and the tissue above has swollen.', lift(-18, base({ v, phase: ph, pp: { lost: 0.86 * e }, net: () => 0.35 + 0.9 * e, reach: 80 }) + ghostTop(e)
      + part('pull', PULL_X.map(x => (e > 0.05 ? ghostForce([x, TOP + 6 - PX * m.pull(NORMAL)], [x, LUM.y0 + 12]) : '') + pullArrow(x, m.pull(s), e > 0.05 ? BLUE : GREEN)).join('')) + ends())
      + blueWord(240, 26, 'fewer proteins, weaker pull in', clamp(e * 2 - 0.6, 0, 1)), { h: 340 });
  });
  const lymphScene = morph((e, ph) => {
    const v = lerp(1, m.steady(S.lymph).fluid, e);
    return svg('The tissue with its lymph vessel blocked by scar on the right. The capillary still leaks, but little is carried away. Fluid and the proteins that lymph normally removes stay behind, and the cells are pushed apart.', lift(20, op(e, artGhost(smooth(wavy(lyY(1) - 86, 4, 11)))) + drainage({ v, phase: ph, open: lerp(0.3, 1, e), valve: lerp(0.8, 0.05, e), out: 0.7, carry: lerp(0.7, 0.03, e), blocked: e, left: e }) + op(e, artGhost(smooth(wavy(lyY(1) - 86, 4, 11)))))
      + blueWord(468, 28, 'drainage falls', clamp(e * 2 - 0.6, 0, 1), 'end') + (e > 0.3 ? op(clamp(e * 2 - 0.6, 0, 1), force([452, 40], [452, lyY(v) - 14], BLUE)) : '') + blueWord(12, 28, 'fluid and protein stay', clamp(e * 2 - 1, 0, 1), 'start'), { h: 398 });
  });
  const permeabilityScene = morph((e, ph) => {
    const g = lerp(5, 38, e), ge = [-1, 1].map(sd => smooth(Array.from({ length: 9 }, (_, i) => { const k = i / 8, fl = 7 * Math.pow(Math.abs(k - 0.5) * 2, 3); return [CL.x + sd * (2.5 + fl) + 5 * Math.sin(k * Math.PI * 1.6), lerp(CL.top + 2, CL.bot - 2, k)]; }))).join(' ');
    return svg('The close view of the wall again. The two lining cells have pulled apart, past the dashed outline of the normal narrow gap. The sugar fringe is thin there. Albumin proteins stream out into the tissue and water follows.', closeUp({ gap: g, phase: ph, through: e, out: lerp(0.5, 1, e), back: lerp(0.5, 0.15, e), coat: lerp(1, 0.3, e) }) + op(e, artGhost(ge, { dash: '4 3' }))
      + op(clamp(e * 2 - 0.6, 0, 1), force([CL.x - 26, 173], [CL.x - 62, 173], BLUE) + force([CL.x + 28, 173], [CL.x + 64, 173], BLUE)) + blueWord(12, 34, 'the gap widens', clamp(e * 2 - 0.6, 0, 1), 'start') + blueWord(468, 34, 'protein escapes', clamp(e * 2 - 1, 0, 1), 'end'), { h: 356 });
  });
  const interstitialScene = morph((e, ph) => {
    const s = part_('interstitial', e), v = lerp(1, m.steady(S.interstitial).fluid, e);
    return svg('The capillary with many albumin proteins now lying among the tissue cells. The outward green pull has grown past its dashed normal length, water is drawn out, and the tissue has swollen.', lift(-18, base({ v, phase: ph, net: () => 0.35 + 0.8 * e, reach: 80 }) + ghostTop(e) + outsideProteins(lerp(3, 14, e), v, ph)
      + part('outside-pull', PUSH_X.map(x => (e > 0.05 ? ghostForce([x, LUM.y0 + 8], [x, LUM.y0 + 8 - WALL - outLen(m.outside(NORMAL))]) : '') + outArrow(x, m.outside(s), e > 0.05 ? BLUE : GREEN)).join('')) + ends())
      + blueWord(240, 26, 'more protein outside, stronger pull out', clamp(e * 2 - 0.6, 0, 1)), { h: 340 });
  });

  // The picture for the Clinical values and Explore freely tabs: the chart for any settings, over the normal one,
  // with a strip of tissue whose height is the model's fluid.
  function summaryPicture(s) {
    const r = m.steady(s), n = m.steady(NORMAL), moved = JSON.stringify(s) !== JSON.stringify(NORMAL), ypos = p => 372 - (clamp(p, 0, 52)) * 3.7;
    const ln = fn => Array.from({ length: 41 }, (_, i) => [CX(i / 40), ypos(fn(i / 40))]);
    const push = ln(x => m.pushAt(x, s)), held = r.held - r.outside + n.outside, pull = ln(() => held);
    let areas = '';
    for (let i = 0; i < 40; i++) { const out = push[i][1] + push[i + 1][1] < pull[i][1] + pull[i + 1][1]; areas += betweenFill([push[i], push[i + 1]], [pull[i], pull[i + 1]], out ? AMBER : GREEN, 0.2); }
    const strip = lift(-68 + 62 * 0.62 - 12, `<clipPath id="ax-sumclip"><rect x="0" y="40" width="480" height="${TOP - 40 + 10}"/></clipPath><g clip-path="url(#ax-sumclip)">${tissue(r.fluid, { below: false })}${outsideProteins(clamp(3 + (r.outside - 1) * 1.4, 0, 14), r.fluid, 0)}${lining()}</g>${moved ? artGhost(smooth(wavy(tissueTop(1), 4, 3))) : ''}`);
    return svg(`Above, tissue holding ${r.fluid.toFixed(2)} times its normal fluid. Below, the push out and the net pull in along the capillary in this model${moved ? ', over dashed lines for normal' : ''}.`, strip
      + part('all', areas) + `<path d="M54 188 V376 H452" fill="none" stroke="${INK}" stroke-width="1.5"/>`
      + (moved ? artGhost('M' + ln(x => m.pushAt(x)).map(p => p.map(f).join(' ')).join(' L')) + artGhost(`M${CX(0)} ${ypos(n.held)} H${CX(1)}`) : '')
      + curve(pull, { col: GREEN }) + curve(push, { col: INK }) + text(150, Math.max(196, push[8][1] - 14), 'push out', 'sm b', 'start') + text(76, Math.min(364, pull[0][1] + 24), 'pull in', 'sm b green', 'start')
      + text(54, 398, 'arteriole end', 'xs muted', 'start') + text(452, 398, 'venule end', 'xs muted', 'end'), { h: 408 });
  }
  return {
    summaryPicture,
    scenes: { capillary: capillaryScene, wall: wallScene, hydrostatic: hydrostaticScene, plasma: plasmaScene, tissuepressure: tissuepressureScene, tissue: tissueScene, balance: balanceScene, along: alongScene, steady: steadyScene, drainage: drainageScene, edema: edemaScene, pitting: pittingScene, hydro: hydroScene, oncotic: oncoticScene, lymph: lymphScene, permeability: permeabilityScene, interstitial: interstitialScene },
  };
}
