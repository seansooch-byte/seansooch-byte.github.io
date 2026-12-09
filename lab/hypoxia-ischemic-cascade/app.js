// Lesson 38: Hypoxia and the ischemic cascade. The kit (/lab/kit/kit.js) runs the page; this file holds the
// pictures, drawn with the shared art library (/lab/kit/art/), and the Clinical values and Explore freely tabs.
//
// Expected behaviour (a single lesson has no test runner: lab-check and lab-walk are its tests):
//   - Every picture is 480 wide and at most 420 tall, set in the kit's text classes, with no two labels
//     overlapping at any moment.
//   - Colour means one thing: oxygen is the red dumbbell, glucose the yellow hexagon, ATP the nucleotide
//     glyph, lactate a short bead chain, sodium the amber circle, potassium the green triangle, calcium the
//     teal square, water the pale drop, an oxygen radical a red sphere with a spiky rim. Kit blue is only
//     ever a change: an arrow, or the words that name it. Red marks harm: the clot, the point of no return.
//   - Two kinds of picture show the model: the whole cell beside its capillary, and a close-up of its
//     membrane. Both take every number from model.js at a minute of a run, and the bars under them are the
//     same numbers as a share of normal, over a dashed tick at normal.
//   - The "What changes it" steps morph from normal (or, for reflow, from the ischemic cell before it) to
//     the changed state, over a dashed ghost of the normal cell or membrane.
//   - No reference number lives in this file: the Clinical values anchors come from clinical-values.json.
import { lesson } from '/lab/kit/kit.js';
import { svg, text, f, clamp, lerp, ease, span, readout, esc } from '/lab/kit/draw.js';
import { P, mix, blob, artGhost, arrowFixed, leader } from '/lab/kit/art/core.js';
import { cellBody, bilayer, channel, transporter, enzyme } from '/lab/kit/art/cell.js';
import { ion, o2, glucose, water, atp } from '/lab/kit/art/molecules.js';
import { rbc } from '/lab/kit/art/blood.js';
import { simulate, at as stateAt, SETTINGS, PARAMS } from './model.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const BLUE = P.ui.blue, INK = P.ui.ink, RED = P.ui.red;
const at = (g, x, y, extra = '') => `<g transform="translate(${f(x)} ${f(y)})"${extra}>${g}</g>`;
const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;
const frac = x => x - Math.floor(x);
const arrowB = (a, b, w = 3) => arrowFixed(a, b, { col: BLUE, w, head: { l: 10, w: 6 } });

/* ---------- The model runs the pictures use ---------- */
const RUN = Object.fromEntries(Object.entries(SETTINGS).map(([k, s]) => [k, simulate(s)]));
const NORMAL = RUN.normal.samples[0];
// How far the blood has moved, and how many pump cycles have run, by each sample: both slow as flow and ATP fall.
function withClocks(run) {
  let flowed = 0, pumped = 0;
  for (const s of run.samples) { s.flowed = flowed; s.pumped = pumped; flowed += s.flow * run.every; pumped += s.A * run.every; }
  return run;
}
Object.values(RUN).forEach(withClocks);

/* ---------- Glyphs (each drawn once at the origin, then moved with translate) ---------- */
const O2G = o2({ s: 1.15 }).svg;
const GLU = glucose({ s: 0.95 }).svg;
const ATPG = atp({ s: 0.55 }).svg;
const NA = ion('na').svg, K = ion('k', { s: 0.85 }).svg, CA = ion('ca', { s: 0.9 }).svg;
const DROP = water({ s: 1.1 }).svg;
// Lactate: a short three-carbon chain (lesson-local; the library has no lactate glyph).
const LAC_FILL = mix(P.glucose.base, P.ui.white, 0.45), LAC_LINE = P.glucose.line;
const LAC = `<g data-part="lactate"><path d="M-6.5 2.5 L0 -2.5 L6.5 2.5" fill="none" stroke="${LAC_LINE}" stroke-width="1.6"/>${[[-6.5, 2.5], [0, -2.5], [6.5, 2.5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.7" fill="${LAC_FILL}" stroke="${LAC_LINE}" stroke-width="1.1"/>`).join('')}</g>`;
// An oxygen radical: an oxygen sphere with its unpaired electron (the dot) and a spiky rim.
const RAD = `<g data-part="radicals">${[0, 1, 2, 3].map(i => { const a = (i + 0.5) * Math.PI / 2; return `<path d="M${f(7.5 * Math.cos(a))} ${f(7.5 * Math.sin(a))} L${f(11 * Math.cos(a))} ${f(11 * Math.sin(a))}" stroke="${RED}" stroke-width="1.8" stroke-linecap="round"/>`; }).join('')}<circle r="5.4" fill="${P.oxygen.base}" stroke="${P.oxygen.line}" stroke-width="1.2"/><circle cx="2" cy="-2.2" r="1.7" fill="${INK}"/></g>`;
// A mitochondrion: outer membrane, matrix and cristae; dim greys it as it is harmed.
function mitoG(x, y, { L = 38, H = 17, rot = 0, dim = 0 } = {}) {
  const cr = Array.from({ length: 5 }, (_, j) => { const xx = -L / 2 + (j + 1) * L / 6; return `M${f(xx)} ${f(-H / 2 + 3)} L${f(xx + 1.5)} ${f(H / 2 - 3)}`; }).join(' ');
  let g = `<rect x="${f(-L / 2)}" y="${f(-H / 2)}" width="${L}" height="${H}" rx="${f(H / 2)}" fill="${P.mito.hi}" stroke="${P.mito.line}" stroke-width="1.4"/>`
    + `<rect x="${f(-L / 2 + 2.5)}" y="${f(-H / 2 + 2.5)}" width="${f(L - 5)}" height="${f(H - 5)}" rx="${f(H / 2 - 2.5)}" fill="${P.mito.base}"/><path d="${cr}" stroke="${P.mito.lo}" stroke-width="1.3" stroke-linecap="round"/>`;
  if (dim > 0.01) g += `<rect x="${f(-L / 2)}" y="${f(-H / 2)}" width="${L}" height="${H}" rx="${f(H / 2)}" fill="${P.ui.muted}" fill-opacity="${f(0.5 * clamp(dim, 0, 1))}"/>`;
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot})">${g}</g>`;
}

/* ---------- Small helpers ---------- */
function rng(seed) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Points spread at random in a box, each a minimum distance from the others.
function spread(seed, n, [bx, by, bw, bh], minD) {
  const r = rng(seed), pts = [];
  for (let tries = 0; pts.length < n && tries < n * 400; tries++) {
    const p = [bx + r() * bw, by + r() * bh];
    if (pts.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) >= minD)) pts.push(p);
  }
  return pts;
}
const inBox = ([x, y], [bx, by, bw, bh], pad = 0) => x > bx - pad && x < bx + bw + pad && y > by - pad && y < by + bh + pad;

/* ---------- Level bars under a picture: the model as a share of normal ---------- */
// rows: [{ name, v (0..1 of the bar), ghost (where normal sits), col, word, wordCls, mark (a red tick), markPart }]
const MB = { x: 180, w: 120 };
function meters(rows, y0) {
  let s = '';
  rows.forEach((r, i) => {
    const y = y0 + i * 28, v = clamp(r.v, 0, 1), x0 = MB.x, w = MB.w;
    s += text(16, y, r.name, 'xs b', 'start');
    s += `<rect x="${x0}" y="${y - 13}" width="${w}" height="14" rx="3" fill="${P.ui.paper}" stroke="${P.ui.rule}" stroke-width="1.25"/>`;
    if (v > 0.004) s += `<rect x="${x0}" y="${y - 13}" width="${f(Math.max(3, w * v))}" height="14" rx="3" fill="${r.col}"/>`;
    if (r.mark != null) s += `<g${r.markPart ? ` data-part="${r.markPart}"` : ''}><path d="M${f(x0 + w * r.mark)} ${y - 19} V${y + 5}" stroke="${RED}" stroke-width="3" stroke-linecap="round"/></g>`;
    if (r.ghost != null) {
      s += artGhost(`M${f(x0 + w * r.ghost)} ${y - 19} V${y + 5}`);
      if (Math.abs(v - r.ghost) > (r.minArrow ?? 0.06)) s += arrowFixed([x0 + w * r.ghost, y - 6], [x0 + w * v, y - 6], { col: BLUE, w: 2.5, head: { l: 8, w: 5 } });
    }
    if (r.word) s += text(312, y, r.word, r.wordCls || 'xs b blue', 'start');
  });
  return s;
}
const METER_COL = { O: P.oxygen.base, A: P.po4.base, L: LAC_FILL, s: P.na.base, k: P.k.base, c: P.ca.base, D: RED, vol: P.cytoplasm.lo };
const DMAX = 1.25;   // the damage bar runs to 1.25 times the point of no return
// A change word, only once the level has moved.
const moved = (v, g, up, down) => v > g + 0.06 ? up : v < g - 0.06 ? down : '';
const meterRow = {
  O: (st, word) => ({ name: 'oxygen', v: st.O, ghost: 1, col: METER_COL.O, word }),
  A: (st, word) => ({ name: 'ATP', v: st.A, ghost: 1, col: METER_COL.A, word }),
  L: (st, word) => ({ name: 'lactate', v: clamp(st.L / 3.6, 0, 1), ghost: 0, col: METER_COL.L, word }),
  s: (st, word) => ({ name: 'sodium inside', v: st.s, ghost: 0, col: METER_COL.s, word }),
  k: (st, word) => ({ name: 'potassium outside', v: st.s, ghost: 0, col: METER_COL.k, word }),
  c: (st, word) => ({ name: 'calcium inside', v: st.c, ghost: 0, col: METER_COL.c, word }),
  vol: (st, word) => ({ name: 'cell size', v: (st.vol - 0.8) / 0.6, ghost: 1 / 3, col: METER_COL.vol, word }),
  D: (st, word, part) => ({ name: 'damage', v: st.D / DMAX, ghost: 0, col: METER_COL.D, mark: 1 / DMAX, markPart: part, word, wordCls: st.D >= 1 ? 'xs b red' : 'xs b blue' }),
};

/* ---------- The whole cell beside its capillary ---------- */
const WC = { cx: 192, cy: 144, rx: 114, ry: 76, vc: 286, lum: 12 };
const NORMAL_OUTLINE = cellBody({ shape: 'round', w: 2 * WC.rx, h: 2 * WC.ry, x: WC.cx, y: WC.cy, organelles: false, nucleus: false }).outline();
// Places inside the cell, in normal-size units from its centre; they spread out as it swells.
const MITO_AT = [[14, -34, 18], [63, -4, -28], [23, 38, 8]];
const ATP_AT = [[-8, -2], [-30, -48], [58, 36], [30, 16]];
const LAC_AT = [[-64, 42], [-34, 50], [-8, 58], [-90, -12], [-62, -40]];
// Oxygen goes from the capillary to a mitochondrion; glucose into the cell's fluid.
const O2_PATH = [[-10, 0], [40, 1], [84, 2], [120, 1]];
const GLU_PATH = [[-62, [-20, 26]], [6, [6, 24]], [66, [40, 60]]];
function cellPic(st, o = {}) {
  const { cx, cy, vc, lum } = WC, k = Math.sqrt(st.vol), rx = WC.rx * k, ry = WC.ry * k;
  const ph = o.ph ?? 0, P_ = (u, v) => [cx + u * k, cy + v * k];
  let b = '';
  // the capillary, its red cells, and a clot when flow is stopped by one
  if (o.vessel !== false) {
    const top = vc - lum - 4;
    b += `<g data-part="capillary"><rect x="16" y="${top}" width="448" height="${2 * lum + 8}" rx="${lum + 4}" fill="${P.capillary.base}" stroke="${P.capillary.line}" stroke-width="1.6"/><rect x="18" y="${vc - lum}" width="444" height="${2 * lum}" rx="${lum}" fill="${P.plasma.base}"/></g>`;
    const ox = st.flow > 0 ? st.o2 : 0.35 + 0.65 * st.O;
    for (let i = 0; i < 7; i++) {
      const x = 30 + frac(i / 7 + (o.travel ?? 0)) * 420;
      if (o.clot && x < 86) continue;
      b += rbc({ x, y: vc, r: 9, ox }).svg;
    }
    if (o.clot) {
      b += `<g data-part="clot"><path d="${blob(54, vc, 15, { lobes: 3, wobble: 0.12, seed: 4 })}" fill="${mix(P.oxy.lo, P.fibrin.base, 0.2)}" stroke="${P.oxy.line}" stroke-width="1.4"/><path d="M42 ${vc - 6} L66 ${vc + 7} M44 ${vc + 7} L64 ${vc - 7} M54 ${vc - 11} L55 ${vc + 11}" stroke="${P.fibrin.base}" stroke-width="1.6"/></g>`;
      b += text(30, top - 10, 'clot', 'xs b red', 'start');
    }
    if (o.flowWord) b += text(464, top - 10, o.flowWord, o.flowCls || 'xs b', 'end');
  }
  // the cell: cytoplasm, nucleus, membrane (a failing membrane breaks into pieces)
  const failing = st.mem > 0.001;
  const cell = cellBody({ shape: 'round', w: 2 * rx, h: 2 * ry, x: cx, y: cy, membrane: failing ? 'line' : 'band', organelles: false, nucleus: { r: 22 * k, dx: -55 * k, dy: 4 * k } });
  b += cell.svg;
  if (failing) {
    const d = cell.outline(), gap = 16 * st.mem;
    b += `<g data-part="membrane"><path d="${d}" fill="none" stroke="${P.bilayerCore.line}" stroke-width="5" stroke-dasharray="${f(26 - gap)} ${f(gap)}"/><path d="${d}" fill="none" stroke="${P.bilayerCore.base}" stroke-width="2.4" stroke-dasharray="${f(26 - gap)} ${f(gap)}"/></g>`;
  }
  b += `<g data-part="mito">${MITO_AT.map(([u, v, r]) => mitoG(...P_(u, v), { rot: r, dim: clamp(st.D, 0, 1) })).join('')}</g>`;
  // lactate builds up where it is made unless flow carries it away
  const nLac = Math.round(clamp(st.L / 3.6, 0, 1) * LAC_AT.length);
  b += LAC_AT.slice(0, nLac).map(([u, v]) => at(LAC, ...P_(u, v))).join('');
  b += ATP_AT.slice(0, Math.round(st.A * ATP_AT.length)).map(([u, v]) => at(ATPG, ...P_(u, v))).join('');
  // oxygen and glucose on their way in, as many as the supply brings
  if (o.vessel !== false) {
    const nO = st.O * O2_PATH.length;
    O2_PATH.forEach(([sx, m], i) => {
      if (i >= Math.ceil(nO - 0.05)) return;
      const op = clamp(nO - i, 0, 1), u = frac(ph * 1.3 + i * 0.27), [tx, ty] = P_(MITO_AT[m][0], MITO_AT[m][1] + 12);
      const x = lerp(cx + sx, tx, u), y = lerp(vc - lum - 6, ty, u);
      b += at(O2G, x, y, ` ${fade(op * Math.min(1, (1 - u) * 5))}`);
    });
    const nG = st.flow * GLU_PATH.length;
    GLU_PATH.forEach(([sx, [u0, v0]], i) => {
      if (i >= Math.ceil(nG - 0.05)) return;
      const u = frac(ph + i * 0.33 + 0.15), [tx, ty] = P_(u0, v0);
      b += at(GLU, lerp(cx + sx, tx, u), lerp(vc - lum - 6, ty, u), ` ${fade(Math.min(1, (1 - u) * 4))}`);
    });
  }
  // oxygen radicals where returning oxygen meets a calcium-loaded cell
  const nR = Math.round(clamp(st.ros / 0.06, 0, 1) * 4);
  [[0, -16, -6], [1, -2, -18], [2, 10, 4], [0, 26, 10]].slice(0, nR).forEach(([m, du, dv]) => {
    const [x, y] = P_(MITO_AT[m][0] + du, MITO_AT[m][1] + dv - 14);
    b += at(RAD, x, y);
  });
  // contents spilling out of a failed membrane
  if (failing) {
    let sp = '';
    for (let i = 0; i < 9; i++) {
      const a = (110 + i * 26) * Math.PI / 180, d = 6 + 26 * st.mem;
      const x = cx + (rx + d) * Math.cos(a), y = cy + (ry + d) * Math.sin(a);
      sp += `<circle cx="${f(x)}" cy="${f(y)}" r="${i % 3 ? 3.4 : 4.6}" fill="${P.cytoplasm.lo}" stroke="${P.cytoplasm.line}" stroke-width="1.1"/>`;
    }
    b += `<g data-part="spill" ${fade(st.mem * 2)}>${sp}</g>`;
  }
  if (o.ghost) b += `<g data-ghost="normal">${artGhost(NORMAL_OUTLINE)}</g>`;
  // the key, in the column right of the cell
  (o.key || []).forEach(([g, words], i) => { b += at(g, 362, 46 + i * 28) + text(384, 52 + i * 28, words, 'xs b', 'start'); });
  if (o.head) b += text(16, 26, o.head, o.headCls || 'sm b', 'start');
  if (o.meters) b += meters(o.meters, cellY0(o));
  return b;
}
const cellY0 = o => o.meters.length > 3 ? 326 : 338;
const cellH = o => o.meters ? cellY0(o) + 28 * (o.meters.length - 1) + 10 : 328;

/* ---------- A close-up of the membrane: outside above, the cell's inside below ---------- */
const MM = { y: 150, inTop: 176, inBot: 292 };
const OUT_POOL = spread(31, 60, [26, 44, 428, 58], 22);
const IN_POOL = spread(32, 90, [26, MM.inTop, 428, MM.inBot - MM.inTop], 20);
// o: { y (membrane midline), ghost, leakNa, leakK, pump, capump (x of each, or null), ph, pumpPh, caPh,
// er: { x, y, held 0..1 }, enz: { x, y, glow }, mito: { x, y, dim }, nNaOut, nNaIn, nKIn, nKOut, nCaOut,
// nCaIn, drops (0..1), snip (0..1), holes (0..1), atpN, labels, meters, head }
function memPic(o) {
  const my = o.y ?? MM.y;
  let b = `<rect x="16" y="16" width="448" height="${f(my - 16)}" rx="12" fill="${P.space.ecf}"/>`;
  b += `<rect x="16" y="${f(my)}" width="448" height="${f(MM.inBot + 12 - my)}" rx="12" fill="${P.cytoplasm.base}"/>`;
  const prot = [];
  if (o.leakNa != null) prot.push(o.leakNa);
  if (o.leakK != null) prot.push(o.leakK);
  if (o.pump != null) prot.push(o.pump);
  if (o.capump != null) prot.push(o.capump);
  // keep-out boxes: proteins, organelles, labels
  const keep = prot.map(x => [x - 34, 0, 68, 400]);
  if (o.er) keep.push([o.er.x - 70, o.er.y - 34, 140, 68]);
  if (o.enz) keep.push([o.enz.x - 34, o.enz.y - 30, 68, 60]);
  if (o.mito) keep.push([o.mito.x - 30, o.mito.y - 20, 60, 40]);
  // the corner labels, the minute and any labels the step adds
  keep.push([16, 18, 180, 28], [16, MM.inBot - 20, 160, 28]);
  if (o.head) keep.push([270, 18, 194, 28]);
  (o.keep || []).forEach(k => keep.push(k));
  const free = p => !keep.some(k => inBox(p, k, 8));
  const outPts = OUT_POOL.filter(p => free(p) && p[1] < my - 26), inPts = IN_POOL.filter(p => free(p) && p[1] > my + 24);
  // outside: sodium and calcium crowd it; potassium that leaked out joins them
  let i = 0;
  const put = (g, pts, n) => { let s = ''; for (let j = 0; j < n && i < pts.length; j++, i++) s += at(g, ...pts[i]); return s; };
  b += put(NA, outPts, o.nNaOut ?? 9) + put(CA, outPts, o.nCaOut ?? 0) + put(K, outPts, o.nKOut ?? 1);
  i = 0;
  b += put(K, inPts, o.nKIn ?? 8) + put(NA, inPts, o.nNaIn ?? 1) + put(CA, inPts, o.nCaIn ?? 0);
  // organelles in the cell's fluid
  if (o.mito) {
    b += `<g data-part="mito">${mitoG(o.mito.x, o.mito.y, { L: 46, H: 20, rot: -8, dim: o.mito.dim || 0 })}</g>`;
    const nA = o.atpN ?? 0;
    for (let j = 0; j < nA; j++) b += at(ATPG, o.mito.x - 30 + j * 34 - (j > 1 ? 68 : 0), o.mito.y + (j > 1 ? -30 : 30));
  }
  if (o.er) {
    const { x, y } = o.er;
    b += `<g data-part="er"><path d="M${x - 64} ${y} C${x - 54} ${y - 30} ${x + 54} ${y - 30} ${x + 64} ${y} C${x + 54} ${y + 30} ${x - 54} ${y + 30} ${x - 64} ${y} Z" fill="${P.er.base}" stroke="${P.er.line}" stroke-width="1.6"/><path d="M${x - 50} ${y} C${x - 40} ${y - 16} ${x + 40} ${y - 16} ${x + 50} ${y} C${x + 40} ${y + 16} ${x - 40} ${y + 16} ${x - 50} ${y} Z" fill="${mix(P.er.base, P.ui.white, 0.45)}"/></g>`;
    const held = Math.round(clamp(o.er.held ?? 1, 0, 1) * 4);
    for (let j = 0; j < held; j++) b += at(CA, x - 33 + j * 22, y);
  }
  if (o.enz) b += enzyme({ x: o.enz.x, y: o.enz.y, s: 0.85, glow: o.enz.glow }).svg;
  // the membrane, its proteins, and what moves through them
  const clear = prot.map(x => [x - 16, 26]);
  const n = Math.round((448) / 7), snipped = [];
  const want = Math.round(clamp(o.snip ?? 0, 0, 1) * 14);
  for (let j = 0; j < want; j++) snipped.push((7 + j * 17) % n);
  const holes = clamp(o.holes ?? 0, 0, 1);
  if (holes > 0) [72, 168, 262, 360].forEach(x => clear.push([x - 16, 4 + 14 * holes]));
  b += bilayer({ x1: 16, y1: my, x2: 464, y2: my, clear, snipped }).svg;
  if (holes > 0) b += [72, 168, 262, 360].map(x => `<rect x="${f(x - 2 - 12 * holes)}" y="${f(my - 12)}" width="${f(4 + 24 * holes)}" height="24" fill="${mix(P.space.ecf, P.cytoplasm.base, 0.5)}"/>`).join('');
  if (want > 0) b += `<g data-part="damage">${snipped.map(j => { const x = 16 + (j + 0.5) * 448 / n; return clear.some(([u, h]) => Math.abs(x - 16 - u) < h) ? '' : `<path d="M${f(x - 4)} ${f(my + 3)} l8 8 m0 -8 l-8 8" stroke="${RED}" stroke-width="2.2" stroke-linecap="round"/>`; }).join('')}</g>`;
  const ph = o.ph ?? 0;
  if (o.leakNa != null) b += channel({ kind: 'generic', open: 1, ion: 'na', dir: 'in', phase: frac(ph * 1.5), x: o.leakNa, y: my, parts: { channel: 'leak' } }).svg;
  if (o.leakK != null) b += channel({ kind: 'generic', open: 1, ion: 'k', dir: 'out', phase: frac(ph * 1.5 + 0.5), x: o.leakK, y: my, parts: { channel: 'leak' } }).svg;
  if (o.pump != null) b += transporter({ kind: 'pump', atp: true, phase: frac(o.pumpPh ?? ph), x: o.pump, y: my }).svg;
  if (o.capump != null) b += transporter({ kind: 'pump', atp: true, mat: 'protein2', cargo: [{ key: 'ca', dir: 'out', n: 1 }], phase: frac(o.caPh ?? ph), x: o.capump, y: my, parts: { pump: 'capump' } }).svg;
  // water following sodium in, through the membrane
  if ((o.drops ?? 0) > 0.02) {
    for (const x of o.dropsAt || [150, 330]) {
      const u = frac(ph * 2 + x / 97);
      b += at(DROP, x, lerp(my - 40, my + 34, u), ` ${fade(o.drops * Math.min(1, (1 - u) * 4, u * 4))}`);
      b += `<g ${fade(o.drops)}>${arrowB([x + 14, my - 30], [x + 14, my + 26], 2.5)}</g>`;
    }
  }
  if (o.ghost) b += `<g data-ghost="normal">${artGhost(`M16 ${MM.y - 12} H464 M16 ${MM.y + 12} H464`)}</g>`;
  if (o.shiftWord) b += o.shiftWord;
  b += text(24, 38, 'outside the cell', 'xs b muted', 'start');
  b += text(24, MM.inBot + 2, 'inside the cell', 'xs b muted', 'start');
  (o.labels || []).forEach(l => { b += l; });
  if (o.head) b += text(456, 38, o.head, o.headCls || 'xs b', 'end');
  if (o.meters) b += meters(o.meters, memY0(o));
  return b;
}
const memY0 = o => o.meters.length > 3 ? 326 : 336;
const memH = o => o.meters ? memY0(o) + 28 * (o.meters.length - 1) + 10 : 312;
// A label above the membrane with a leader down to a protein's top.
const protLabel = (x, words, tx, ty, anchor = 'middle', cls = 'xs b') => text(tx, ty, words, cls, anchor) + leader([anchor === 'end' ? tx + 4 : anchor === 'start' ? tx - 4 : tx, ty + 6], [x, MM.y - 30], { elbow: false });

/* ---------- Building steps ---------- */
const KEY_SUPPLY = [[O2G, 'oxygen'], [GLU, 'glucose']];
function supplyScene() {
  return {
    duration: 4200, loop: true, rest: 0.4,
    render(t) {
      const st = { ...NORMAL, flow: 1, o2: 1 };
      let b = cellPic(st, { ph: t, travel: t, key: KEY_SUPPLY, flowWord: 'blood flows' });
      b += text(WC.cx, WC.vc + 44, 'capillary', 'xs b');
      b += text(WC.cx - 92, 34, 'one cell', 'sm b', 'start');
      return svg('One cell, with its nucleus and three mitochondria, sits above a capillary that runs across the bottom. Red blood cells flow along the capillary; red oxygen molecules and yellow glucose rings leave it and travel into the cell.', b, { h: 340 });
    },
  };
}

// Step 2: a mitochondrion takes in oxygen and fuel and sends out ATP.
function mitoScene() {
  return {
    duration: 3600, loop: true, rest: 0.45,
    render(t) {
      const cx = 240, cy = 190;
      let b = `<rect x="16" y="56" width="448" height="268" rx="14" fill="${P.cytoplasm.base}" stroke="${P.cytoplasm.line}" stroke-width="1.25"/>`;
      b += `<g data-part="mito">${mitoG(cx, cy, { L: 190, H: 92 })}</g>`;
      for (let i = 0; i < 3; i++) {
        const u = frac(t + i / 3);
        b += at(O2G, lerp(40, cx - 100, u), 116 + i * 34, ` ${fade(Math.min(1, (1 - u) * 5))}`);
        b += at(GLU, lerp(44, cx - 100, frac(u + 0.5)), 252 + (i % 2) * 30, ` ${fade(Math.min(1, (1 - frac(u + 0.5)) * 5))}`);
        const w = frac(t + i / 3 + 0.17);
        b += at(ATPG, lerp(cx + 104, 430, w), 128 + i * 46, ` ${fade(Math.min(1, w * 5))}`);
      }
      b += text(24, 86, 'oxygen in', 'xs b', 'start') + text(24, 316, 'fuel from glucose in', 'xs b', 'start');
      b += text(456, 86, 'ATP out', 'xs b', 'end');
      b += text(cx, 290, 'mitochondrion', 'sm b');
      b += text(240, 34, 'inside the cell', 'xs b muted');
      return svg('A large bean-shaped mitochondrion with folded inner membranes fills the middle of the cell. Oxygen molecules and glucose fuel drift in from the left, and ATP molecules stream out to the right.', b, { h: 336 });
    },
  };
}

// Step 3: glycolysis with and without oxygen. A qualitative comparison: the ATP glyphs are not a per-glucose count.
function glycolysisStill() {
  const row = (y, title, withO2) => {
    let s = text(16, y - 46, title, 'sm b', 'start');
    s += at(GLU, 36, y);
    s += arrowFixed([50, y], [84, y], { col: INK, w: 2.5 });
    s += `<g data-part="glyco"><rect x="90" y="${y - 20}" width="118" height="40" rx="10" fill="${P.ui.paper}" stroke="${P.ui.muted}" stroke-width="1.5"/></g>${text(149, y + 6, 'glycolysis', 'xs b')}`;
    s += at(ATPG, 130, y + 40) + text(170, y + 46, 'a little ATP', 'xs muted', 'start');
    if (withO2) {
      s += arrowFixed([210, y], [252, y], { col: INK, w: 2.5 }) + at(O2G, 230, y - 18);
      s += `<g data-part="mito">${mitoG(300, y, { L: 84, H: 36 })}</g>`;
      for (let j = 0; j < 6; j++) s += at(ATPG, 376 + (j % 2) * 52, y - 34 + Math.floor(j / 2) * 30);
      s += text(402, y + 62, 'much more ATP', 'xs b', 'middle');
    } else {
      s += arrowFixed([210, y], [252, y], { col: INK, w: 2.5 });
      s += at(LAC, 272, y) + text(290, y + 6, 'lactate', 'xs b', 'start');
      s += arrowFixed([362, y], [430, y], { col: P.ui.muted, w: 2.5 }) + text(456, y + 30, 'carried off by blood', 'xs muted', 'end');
    }
    return s;
  };
  let b = row(92, 'with oxygen', true) + `<path d="M16 172 H464" stroke="${P.ui.rule}" stroke-width="1.25"/>` + row(262, 'without oxygen', false);
  b += text(16, 340, 'ATP glyphs are not drawn to scale: with oxygen,', 'xs muted', 'start') + text(16, 364, 'far more ATP is made from each glucose', 'xs b', 'start');
  return svg('Two rows, a comparison not drawn to scale. With oxygen, glucose is split by glycolysis, which makes a little ATP, and its products go on to a mitochondrion, which makes much more. Without oxygen, glycolysis still makes its little ATP but ends in lactate, which is carried off by the blood.', b, { h: 376 });
}

// Steps 4 and 5: the pump, then the leaks it keeps pace with.
const NA_KEY = (x, y) => at(NA, x, y) + text(x + 14, y + 6, 'sodium', 'xs b amber', 'start');
const K_KEY = (x, y) => at(K, x, y) + text(x + 14, y + 6, 'potassium', 'xs b green', 'start');
function pumpScene() {
  return {
    duration: 3000, loop: true, rest: 0.25,
    render(t) {
      const labels = [protLabel(240, 'sodium-potassium pump', 240, 74, 'middle', 'sm b'), text(456, MM.y + 6, 'membrane', 'xs b', 'end')];
      let b = memPic({ pump: 240, ph: t, pumpPh: t, labels, nNaIn: 1, nKOut: 1, keep: [[120, 54, 240, 30], [380, MM.y - 14, 84, 28], [300, 236, 164, 50]] });
      b += NA_KEY(316, 274) + K_KEY(316, 250);
      return svg('A close-up of the cell membrane, outside above and inside below. Amber sodium circles crowd the outside and green potassium triangles the inside. The sodium-potassium pump in the membrane rocks back and forth, spending ATP to carry three sodium out and two potassium in on each cycle.', b, { h: memH({}) });
    },
  };
}
function leakScene() {
  return {
    duration: 3200, loop: true, rest: 0.3,
    render(t) {
      const labels = [protLabel(100, 'leak channel', 100, 74), protLabel(380, 'leak channel', 380, 74), protLabel(240, 'pump', 240, 74)];
      const b = memPic({ leakNa: 100, leakK: 380, pump: 240, ph: t, pumpPh: t, labels, nNaIn: 1, nKOut: 1, keep: [[40, 56, 400, 26]] });
      return svg('The membrane close-up with two leak channels and the pump between them. Through the left channel a sodium circle seeps in; through the right one a potassium triangle seeps out. The pump keeps rocking, moving sodium back out and potassium back in, so the levels hold steady.', b, { h: memH({}) });
    },
  };
}

// Step 6: water follows sodium in, and the cell swells past its normal outline (illustrative, on its own).
function waterScene() {
  const run = RUN.ischemia;
  return {
    duration: 3600,
    render(t) {
      const st = { ...stateAt(run, lerp(0, 24, ease.inOut(t))) };
      const show = { ...NORMAL, s: st.s, vol: st.vol, flow: 1 };
      let b = cellPic(show, { vessel: false, ghost: true, meters: [meterRow.s(st, moved(st.s, 0, 'builds up', '')), meterRow.vol(st, moved((st.vol - 0.8) / 0.6, 1 / 3, 'swells', ''))] });
      // sodium inside, and water drops following it in
      const nNa = Math.round(st.s * 8), k = Math.sqrt(st.vol);
      const NA_AT = [[-20, -30], [40, -50], [-40, 40], [70, 20], [-10, 30], [86, -28], [-80, -40], [40, 60]];
      b += NA_AT.slice(0, nNa).map(([u, v]) => at(NA, WC.cx + u * k, WC.cy + v * k)).join('');
      // three drops, each with a blue arrow from outside to the membrane
      const op = clamp(st.s * 3, 0, 1), rx = WC.rx * k, ry = WC.ry * k;
      for (const ang of [-2.6, -0.5, 1.1]) {
        const ex = WC.cx + Math.cos(ang) * rx, ey = WC.cy + Math.sin(ang) * ry;
        const sx = WC.cx + Math.cos(ang) * (rx + 46), sy = WC.cy + Math.sin(ang) * (ry + 40);
        b += `<g data-part="water" ${fade(op)}>${arrowB([sx, sy], [lerp(ex, sx, 0.25), lerp(ey, sy, 0.25)], 3)}${at(DROP, sx, sy - 14)}</g>`;
      }
      b += NA_KEY(360, 46);
      b += at(DROP, 362, 80) + text(376, 86, 'water', 'xs b', 'start');
      return svg('One cell over a dashed outline of its normal size. Amber sodium circles build up inside it; blue arrows show water drops moving in after them, and the cell swells past the dashed outline. Bars below: sodium inside builds up, cell size grows.', b, { h: cellH({ meters: [1, 2] }) });
    },
  };
}

// Step 7: calcium pumped out and packed into the endoplasmic reticulum.
function calciumScene() {
  return {
    duration: 3400, loop: true, rest: 0.3,
    render(t) {
      const labels = [protLabel(140, 'calcium pump', 140, 74, 'middle', 'sm b'), text(456, 248, 'endoplasmic', 'xs b', 'end'), text(456, 270, 'reticulum', 'xs b', 'end')];
      let b = memPic({ capump: 140, ph: t, caPh: t, er: { x: 300, y: 224, held: 1 }, labels, nNaOut: 4, nCaOut: 7, nKIn: 5, nNaIn: 0, nCaIn: 1, keep: [[60, 54, 170, 30], [360, 230, 104, 50], [290, 34, 174, 34]] });
      // one calcium on its way into the store
      const u = frac(t * 1.2);
      b += at(CA, lerp(200, 262, u), lerp(260, 230, u), ` ${fade(Math.min(1, (1 - u) * 5))}`);
      b += at(CA, 330, 52) + text(344, 58, 'calcium', 'xs b teal', 'start');
      return svg('The membrane close-up. Teal calcium squares crowd the outside; inside there is only one. A calcium pump in the membrane carries calcium out, spending ATP, and a calcium square moves into the endoplasmic reticulum, a sac below that holds calcium away from the rest of the cell.', b, { h: memH({}) });
    },
  };
}

// Step 8: calcium rises, enzymes switch on, membrane fats are cut, the mitochondrion is harmed (ischemia, minutes 10 to 32).
function enzymesScene() {
  const run = RUN.ischemia;
  return {
    duration: 4200,
    stages: [[0, 'calcium rises'], [0.45, 'enzymes switch on'], [0.7, 'the membrane is cut']],
    render(t) {
      const st = stateAt(run, lerp(10, 32, ease.inOut(t)));
      const labels = [text(316, 202, 'enzyme', 'xs b', 'start')];
      const meters_ = [meterRow.c(st, moved(st.c, 0, 'rises', '')), meterRow.D(st, moved(st.D / DMAX, 0, 'builds up', ''))];
      const b = memPic({ y: MM.y, ph: t, enz: { x: 270, y: 226, glow: st.c }, mito: { x: 100, y: 236, dim: st.D }, er: null, nNaOut: 5, nCaOut: 5, nKIn: 3, nNaIn: 2, nCaIn: Math.round(st.c * 10), snip: clamp(st.D, 0, 1), labels, keep: [[300, 184, 80, 26]], meters: meters_ });
      return svg('The membrane close-up, inside the cell below. Teal calcium squares build up inside; an enzyme glows as calcium switches it on; red marks appear in the membrane where its fats are cut; the mitochondrion greys. Bars below: calcium inside rises, damage builds up.', b, { h: memH({ meters: meters_ }) });
    },
  };
}

// Step 9: past the point of no return (the ischemia run, minutes 25 to 40).
function pnrScene() {
  const run = RUN.ischemia, tP = run.tPNR;
  return {
    duration: 5200,
    stages: [[0, 'damage builds'], [(tP - 25) / 15, 'point of no return'], [(tP + 1 - 25) / 15, 'the membrane fails']],
    render(t) {
      const m = lerp(25, 40, t), st = stateAt(run, m);
      const meters_ = [meterRow.A(st, ''), meterRow.c(st, ''), meterRow.D(st, st.D >= 1 ? 'point of no return' : 'builds up', 'pnr')];
      let b = cellPic(st, { ghost: true, clot: true, flowWord: 'flow stopped', flowCls: 'xs b red', meters: meters_, head: `minute ${m.toFixed(1)} without flow` });
      if (st.mem > 0.02) b += `<g ${fade(st.mem * 3)}>${text(462, 120, 'membrane fails,', 'xs b red', 'end')}${text(462, 142, 'contents spill', 'xs b red', 'end')}</g>`;
      const now = st.D < 1 ? `its damage bar is climbing toward the red point-of-no-return tick, which it reaches at minute ${tP.toFixed(1)}` : st.mem < 1 ? `its damage bar has passed the red point-of-no-return tick, crossed at minute ${tP.toFixed(1)}, and its membrane is breaking apart` : `its damage bar passed the red point-of-no-return tick at minute ${tP.toFixed(1)}; its membrane has broken into pieces and the cell's contents have spilled out`;
      return svg(`A cell at minute ${m.toFixed(1)} without flow, over a dashed outline of its normal size: ${now}.`, b, { h: cellH({ meters: meters_ }) });
    },
  };
}

// Step 10: two panels, hypoxia (flow, little oxygen) and ischemia (no flow).
function termsScene() {
  const panel = (x0, which, t) => {
    const hyp = which === 'hypoxia', cx = x0 + 112, vc = 236;
    let s = `<g data-part="${which}"><rect x="${x0}" y="44" width="224" height="250" rx="12" fill="none" stroke="${P.ui.rule}" stroke-width="1.5"/>${text(cx, 34, hyp ? 'hypoxia' : 'ischemia', 'sm b')}</g>`;
    s += `<rect x="${x0 + 8}" y="${vc - 14}" width="208" height="28" rx="14" fill="${P.capillary.base}" stroke="${P.capillary.line}" stroke-width="1.4"/><rect x="${x0 + 10}" y="${vc - 10}" width="204" height="20" rx="10" fill="${P.plasma.base}"/>`;
    for (let i = 0; i < 4; i++) {
      const x = x0 + 22 + frac(i / 4 + (hyp ? t : 0)) * 180;
      if (!hyp && x < x0 + 60) continue;
      s += rbc({ x, y: vc, r: 8, ox: hyp ? 0.35 : 0.5 }).svg;
    }
    if (!hyp) s += `<path d="${blob(x0 + 36, vc, 11, { lobes: 3, wobble: 0.12, seed: 4 })}" fill="${mix(P.oxy.lo, P.fibrin.base, 0.2)}" stroke="${P.oxy.line}" stroke-width="1.3"/>`;
    s += cellBody({ shape: 'round', w: 150, h: 96, x: cx, y: 132, membrane: 'band', organelles: false, nucleus: { r: 16, dx: -38 } }).svg;
    s += mitoG(cx + 22, 118, { L: 30, H: 14, rot: 15 }) + mitoG(cx + 34, 148, { L: 30, H: 14, rot: -20 });
    if (hyp) {
      const u = frac(t * 1.4), u2 = frac(t * 1.4 + 0.5);
      s += at(O2G, lerp(cx + 60, cx + 30, u), lerp(vc - 18, 140, u), ` ${fade(Math.min(1, (1 - u) * 4))}`);
      s += at(GLU, lerp(cx - 30, cx - 10, u2), lerp(vc - 18, 150, u2), ` ${fade(Math.min(1, (1 - u2) * 4))}`);
    } else {
      s += at(LAC, cx - 8, 104) + at(LAC, cx + 2, 162) + at(LAC, cx + 58, 124);
    }
    s += text(cx, 278, hyp ? 'flowing, little oxygen' : 'clot: no flow', 'xs b');
    s += text(cx, 318, hyp ? 'glucose still arrives' : 'nothing arrives,', 'xs muted');
    s += text(cx, 340, hyp ? 'and waste is removed' : 'waste stays', 'xs muted');
    return s;
  };
  return {
    duration: 3600, loop: true, rest: 0.4,
    render(t) {
      const b = panel(8, 'hypoxia', t) + panel(248, 'ischemia', t);
      return svg('Two panels. Hypoxia: blood with darker, less oxygenated red cells keeps flowing past a cell, bringing a little oxygen and glucose. Ischemia: a clot blocks the vessel, the red cells stand still, nothing reaches the cell and lactate stays in it.', b, { h: 352 });
    },
  };
}

// Step 11: the clock, from the ischemia run (minutes 0 to 40).
function clockScene() {
  const run = RUN.ischemia, tP = run.tPNR, M = 40;
  const X = m => 56 + m / M * 334, Y = v => 300 - clamp(v, 0, 1.2) / 1.2 * 236;
  const lines = [['A', 'ATP', METER_COL.A, 'atp-line'], ['s', 'sodium', P.ui.amber, 'na-line'], ['c', 'calcium', P.ui.teal, 'ca-line'], ['D', 'damage', RED, 'damage-line']];
  return {
    duration: 5200,
    stages: [[0, 'ATP falls'], [0.25, 'sodium and calcium build up'], [tP / M, 'point of no return']],
    render(t) {
      const mNow = M * t;
      let b = `<path d="M56 64 V300 H390" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
      for (const m of [0, 10, 20, 30, 40]) b += `<path d="M${f(X(m))} 300 V306" stroke="${INK}" stroke-width="1.5"/>` + text(X(m), 326, String(m), 'xs');
      b += text(223, 352, 'minutes after flow stops (model)', 'xs muted');
      b += text(16, 40, 'share of full (model)', 'xs muted', 'start');
      b += text(48, Y(1) + 6, '1', 'xs', 'end') + text(48, Y(0) + 6, '0', 'xs', 'end');
      b += `<path d="M${f(X(tP))} 64 V300" stroke="${RED}" stroke-width="2" stroke-dasharray="6 5"/>`;
      b += `<g data-part="pnr">${text(X(tP), 384, `point of no return: minute ${tP.toFixed(1)}`, 'xs b red')}</g>`;
      b += `<path d="M${f(X(tP))} 306 V362" stroke="${RED}" stroke-width="2" stroke-dasharray="6 5"/>`;
      for (const [key, name, col, part] of lines) {
        // damage leaves the top of the graph rather than running flat along it
        const pts = run.samples.filter(s => s.t <= mNow + 1e-6 && s.t <= M && s[key] <= 1.2).filter((_, i) => i % 3 === 0);
        if (pts.length < 2) continue;
        const d = 'M' + pts.map(s => `${f(X(s.t))} ${f(Y(s[key]))}`).join(' L');
        b += `<g data-part="${part}"><path d="${d}" fill="none" stroke="${col}" stroke-width="3.5" stroke-linejoin="round"/></g>`;
      }
      // names at the right end, where every line has arrived by minute 40
      const end = stateAt(run, M);
      const ys = { A: Y(end.A), s: Y(end.s), c: Y(end.c), D: Y(Math.min(end.D, 1.2)) };
      const place = [['D', 'damage', 'xs b red', ys.D], ['c', 'calcium', 'xs b teal', Math.max(ys.c, ys.D + 22)], ['s', 'sodium', 'xs b amber', Math.max(ys.s, Math.max(ys.c, ys.D + 22) + 22)], ['A', 'ATP', 'xs b', ys.A]];
      b += `<g ${fade(span(t, 0.9, 1))}>${place.map(([, w, cls, y]) => text(398, y + 6, w, cls, 'start')).join('')}</g>`;
      return svg(`A graph over the first 40 minutes after blood flow stops, from the lesson's model. ATP falls from full to almost nothing within about fifteen minutes; sodium and calcium inside the cell climb; damage climbs more slowly and crosses a dashed red line, the point of no return, at minute ${tP.toFixed(1)}.`, b, { h: 396 });
    },
  };
}

/* ---------- What changes it ---------- */
const KEY_CELL = [[O2G, 'oxygen'], [GLU, 'glucose'], [ATPG, 'ATP'], [LAC, 'lactate']];
// A change starts from normal at t = 0; these maps pass quickly through the early minutes. knots: [[t, minute]].
function timeMap(knots) {
  const fn = t => { for (let i = 1; i < knots.length; i++) if (t <= knots[i][0]) return lerp(knots[i - 1][1], knots[i][1], (t - knots[i - 1][0]) / (knots[i][0] - knots[i - 1][0])); return knots[knots.length - 1][1]; };
  fn.inv = m => { for (let i = 1; i < knots.length; i++) if (m <= knots[i][1]) return lerp(knots[i - 1][0], knots[i][0], (m - knots[i - 1][1]) / (knots[i][1] - knots[i - 1][1])); return 1; };
  return fn;
}
const REFLOW_T = timeMap([[0, 0], [0.3, 24], [1, 37]]);
const CALC_T = timeMap([[0, 0], [0.25, 10], [1, 40]]);
// A minute-driven whole-cell change: run, minutes from..to, meter rows, words.
// minute(t) may be given instead of from..to, to pass quickly through early minutes.
function cellChange({ run, from, to, minute, rows, head, label, clot = () => false, flowWord, key = KEY_CELL, stages, duration = 4600, extra }) {
  return {
    duration, stages,
    render(t) {
      const m = minute ? minute(t) : lerp(from, to, t), st = stateAt(run, m);
      const meters_ = rows(st);
      const fw = flowWord(st);
      let b = cellPic(st, { ph: t * 3, travel: st.flowed * 0.12, ghost: true, clot: clot(st, m), flowWord: fw[0], flowCls: fw[1], key, meters: meters_, head: head(m, st) });
      if (extra) b += extra(st, m, t);
      return { svg: svg(label, b, { h: cellH({ meters: meters_ }) }), readout: readout(compareRows(st)) };
    },
  };
}
// "Compared with normal", from the same moment the picture draws.
function compareRows(st) {
  const dir = (v, g, tol = 0.03) => v > g + tol ? 'up' : v < g - tol ? 'down' : 'same';
  const row = (k, v, g, up, down) => { const d = dir(v, g); return [k, d, d === 'up' ? up : d === 'down' ? down : 'no change']; };
  return [
    row('Oxygen in the cell', st.O, 1, 'higher', 'lower'),
    row('ATP', st.A, 1, 'higher', 'lower'),
    row('Sodium inside', st.s, 0, 'builds up', 'lower'),
    row('Calcium inside', st.c, 0, 'builds up', 'lower'),
    row('Cell size', st.vol, 1, 'swollen', 'smaller'),
    ['Damage', st.D >= 1 ? 'up' : st.D > 0.03 ? 'up' : 'same', st.D >= 1 ? 'past the point of no return' : st.D > 0.03 ? 'building, below the point of no return' : 'none'],
  ];
}
const describe = st => compareRows(st).map(([k, , w]) => `${k.toLowerCase()}: ${w}`).join('; ');

const scenes = {
  supply: supplyScene(),
  mito: mitoScene(),
  glycolysis: glycolysisStill,
  pump: pumpScene(),
  leak: leakScene(),
  water: waterScene(),
  calcium: calciumScene(),
  enzymes: enzymesScene(),
  pnr: pnrScene(),
  terms: termsScene(),
  clock: clockScene(),
  ischemia: cellChange({
    run: RUN.ischemia, from: 0, to: 10, duration: 4400,
    stages: [[0, 'flow stops'], [0.2, 'oxygen used up'], [0.5, 'ATP runs down']],
    rows: st => [meterRow.O(st, moved(st.O, 1, '', 'used up')), meterRow.A(st, moved(st.A, 1, '', st.A < 0.2 ? 'most gone' : 'falls')), meterRow.L(st, moved(clamp(st.L / 3.6, 0, 1), 0, 'builds up', ''))],
    head: m => m < 0.05 ? 'normal flow' : `minute ${m.toFixed(1)} without flow`,
    clot: (st, m) => m > 0.05, flowWord: (st) => st.t > 0.05 ? ['flow stopped', 'xs b red'] : ['blood flows', 'xs b'],
    label: 'A cell beside its capillary, over a dashed outline of its normal size. A clot blocks the capillary and the red cells stop. Oxygen and glucose stop arriving, the ATP inside the cell runs down and lactate builds up. Bars below: oxygen used up, ATP mostly gone by minute 10, lactate builds up.',
  }),
  hypoxia: cellChange({
    run: RUN.hypoxia, from: 0, to: 30, duration: 4600,
    stages: [[0, 'less oxygen arrives'], [0.3, 'ATP settles at about half']],
    rows: st => [meterRow.O(st, moved(st.O, 1, '', 'about a third')), meterRow.A(st, moved(st.A, 1, '', 'about half')), { ...meterRow.L(st, 'stays low'), wordCls: 'xs b', minArrow: 0.2 }],
    head: m => m < 0.05 ? 'normal flow' : `minute ${m.toFixed(1)}: flow on, little oxygen`,
    flowWord: () => ['blood still flows', 'xs b'],
    label: 'A cell beside its capillary, over a dashed outline of its normal size. The red cells keep flowing but are darker, carrying less oxygen; fewer oxygen molecules reach the cell, while glucose keeps arriving. Bars below: oxygen falls to about a third, ATP to about half and holds, lactate stays low because flow carries it away.',
  }),
  pumpfail: pumpFailScene(),
  calciumload: calciumLoadScene(),
  reperfusion: cellChange({
    run: RUN.reperfusion, minute: t => REFLOW_T(t), duration: 6400,
    stages: [[0, 'ischemia'], [REFLOW_T.inv(28), 'flow returns'], [REFLOW_T.inv(RUN.reperfusion.tPNR), 'point of no return']],
    rows: st => [meterRow.O(st, st.t >= 28 ? 'returns' : ''), meterRow.A(st, ''), meterRow.D(st, st.D >= 1 ? `crossed: minute ${RUN.reperfusion.tPNR.toFixed(0)}` : st.ros > 0.005 ? 'radicals add to it' : '', 'pnr')],
    head: m => m < 0.05 ? 'normal flow' : m < 28 ? `minute ${m.toFixed(1)} without flow` : `minute ${m.toFixed(1)}: flow back since 28`,
    clot: (st, m) => m > 0.05 && m < 28, flowWord: st => st.t >= 28 ? ['flow returns', 'xs b blue'] : st.t > 0.05 ? ['flow stopped', 'xs b red'] : ['blood flows', 'xs b'],
    key: [[O2G, 'oxygen'], [GLU, 'glucose'], [ATPG, 'ATP'], [RAD, 'radicals']],
    extra: (st) => st.t >= 28 ? text(462, 204, `no reflow: minute ${RUN.ischemia.tPNR.toFixed(1)}`, 'xs muted', 'end') : '',
    label: 'A cell beside its capillary, over a dashed outline of its normal size. A clot stops the flow and the cell swells as its ATP runs down. At minute 28 the clot clears and blood flows again; oxygen returns, and spiky red oxygen radicals form by the mitochondria. The damage bar climbs past the red point-of-no-return tick at minute 31, sooner than the 33.5 it would take with no reflow, and the membrane then breaks apart.',
  }),
};

// Step 14: the membrane over the first 20 minutes of ischemia: the pump slows, sodium and water come in,
// potassium leaks out, the membrane is pushed out past its normal line.
function pumpFailScene() {
  const run = RUN.ischemia, SHIFT = 70;
  return {
    duration: 4800,
    stages: [[0, 'ATP falls'], [0.3, 'the pump slows'], [0.55, 'sodium and water come in']],
    render(t) {
      const m = lerp(0, 20, t), st = stateAt(run, m), y = MM.y - (st.vol - 1) * SHIFT;
      const labels = [protLabel(90, 'leak', 90, 74), protLabel(240, 'pump', 240, 74), protLabel(390, 'leak', 390, 74)];
      const meters_ = [meterRow.A(st, moved(st.A, 1, '', 'falls')), meterRow.s(st, moved(st.s, 0, 'builds up', '')), meterRow.k(st, moved(st.s, 0, 'rises', '')), meterRow.vol(st, moved((st.vol - 0.8) / 0.6, 1 / 3, 'swells', ''))];
      // what moved, named under the membrane: an arrow from the dashed line up to where the membrane now sits
      const pushed = st.vol > 1.04 ? `<g ${fade((st.vol - 1.04) * 12)}>${arrowB([454, MM.y + 12], [454, y + 10], 2.5)}${text(444, MM.y + 52, 'pushed out', 'xs b blue', 'end')}</g>` : '';
      const b = memPic({ y, ghost: true, leakNa: 90, leakK: 390, pump: 240, ph: t * 4, pumpPh: st.pumped * 0.5, nNaOut: 9, nNaIn: 1 + Math.round(st.s * 12), nKIn: 9 - Math.round(st.s * 6), nKOut: 1 + Math.round(st.s * 7), drops: clamp(st.s * 4, 0, 1), dropsAt: [165, 318], labels, keep: [[40, 56, 400, 26], [340, MM.y + 32, 124, 28]], meters: meters_, head: m < 0.05 ? 'normal flow' : `minute ${m.toFixed(1)} without flow`, shiftWord: pushed });
      return { svg: svg('The membrane close-up over the first 20 minutes without flow, over dashed lines where the membrane normally sits. The pump slows as ATP falls, but sodium keeps leaking in through the left channel and potassium out through the right one. Sodium circles build up inside, water drops follow them in, and the membrane is pushed outward past its dashed line as the cell swells.', b, { h: memH({ meters: meters_ }) }), readout: readout(compareRows(st)) };
    },
  };
}

// Step 15: the membrane over the first 40 minutes (quickly through the first 10): calcium builds up, enzymes
// cut, the membrane fails.
function calciumLoadScene() {
  const run = RUN.ischemia, tP = run.tPNR, SHIFT = 70;
  return {
    duration: 6400,
    stages: [[0, 'ATP runs down'], [CALC_T.inv(10), 'calcium builds up'], [CALC_T.inv(tP), 'point of no return'], [CALC_T.inv(tP + 1), 'the membrane fails']],
    render(t) {
      const m = CALC_T(t), st = stateAt(run, m), y = MM.y - (st.vol - 1) * SHIFT;
      const labels = [protLabel(110, 'calcium pump', 110, 74), text(354, 286, 'store', 'xs b', 'start')];
      const meters_ = [meterRow.A(st, ''), meterRow.c(st, moved(st.c, 0, 'builds up', '')), meterRow.D(st, st.D >= 1 ? 'point of no return' : moved(st.D / DMAX, 0, 'builds up', ''))];
      const b = memPic({ y, ghost: true, capump: 110, ph: t * 4, caPh: st.pumped * 0.5, er: { x: 340, y: 236, held: 1 - st.c }, enz: { x: 220, y: 232, glow: st.c }, mito: null, nNaOut: 6, nCaOut: 5, nKIn: 7 - Math.round(st.s * 5), nNaIn: 1 + Math.round(st.s * 6), nKOut: 1 + Math.round(st.s * 4), nCaIn: Math.round(st.c * 10), snip: clamp(st.D, 0, 1), holes: st.mem, labels, keep: [[40, 56, 150, 26], [350, 266, 60, 26]], meters: meters_, head: m < 0.05 ? 'normal flow' : `minute ${m.toFixed(1)} without flow` });
      return { svg: svg(`The membrane close-up over the first 40 minutes without flow, over dashed lines where the membrane normally sits. The calcium pump stops and the store below releases its calcium; teal calcium squares build up inside, an enzyme glows, and red marks spread through the membrane where its fats are cut. The damage bar reaches the red point-of-no-return tick at minute ${tP.toFixed(1)}, then holes open in the membrane.`, b, { h: memH({ meters: meters_ }) }), readout: readout(compareRows(st)) };
    },
  };
}

/* ---------- Explore freely ---------- */
const ui = () => ({ preset: $('#preset'), flow: $('#flow'), o2: $('#o2'), reflow: $('#reflow'), minute: $('#minute') });
const PRESET_UI = {
  normal: { flow: 100, o2: 100, reflow: 61 },
  ischemia: { flow: 0, o2: 100, reflow: 61 },
  hypoxia: { flow: 100, o2: 35, reflow: 61 },
  reperfusion: { flow: 0, o2: 100, reflow: 28 },
};
let cache = { key: '', run: null };
function currentRun() {
  const u = ui(), flow = +u.flow.value / 100, o2v = +u.o2.value / 100, r = +u.reflow.value;
  const key = `${flow}|${o2v}|${r}`;
  if (cache.key !== key) cache = { key, run: withClocks(simulate({ flow, o2: o2v, reflowAt: r > 60 ? null : r })) };
  return cache.run;
}
const pct = x => `${Math.round(x * 100)}%`;
function settingsText() {
  const u = ui(), r = +u.reflow.value;
  return `Blood flow ${u.flow.value}%, oxygen ${u.o2.value}% of normal${r > 60 ? ', no return of flow' : `, normal flow back at minute ${r}`}`;
}
function explorePicture(run, m, h0) {
  const st = stateAt(run, m), u = ui(), r = +u.reflow.value;
  const meters_ = [meterRow.A(st, ''), meterRow.s(st, ''), meterRow.c(st, ''), meterRow.D(st, st.D >= 1 ? 'point of no return' : '', h0 ? 'pnr-cv' : 'pnr-x')];
  const blocked = st.flow < 0.5 && !(r <= 60 && m >= r);
  const b = cellPic(st, { ph: m / 3, travel: st.flowed * 0.12, ghost: true, clot: st.flow === 0, flowWord: st.flow === 0 ? 'flow stopped' : st.flow < 1 ? `flow ${pct(st.flow)}` : 'blood flows', flowCls: blocked ? 'xs b red' : 'xs b', key: KEY_CELL, meters: meters_, head: `minute ${m.toFixed(1)}` });
  return svg(`The teaching model at minute ${m.toFixed(1)}: ${settingsText().toLowerCase()}. Compared with normal: ${describe(st)}.`, b, { h: cellH({ meters: meters_ }) });
}
function renderExplore() {
  const u = ui(), run = currentRun(), m = +u.minute.value, st = stateAt(run, m);
  $('#explore-visual').innerHTML = explorePicture(run, m) + readout(compareRows(st));
  $('#flow-out').textContent = `${u.flow.value}% of normal`;
  $('#o2-out').textContent = `${u.o2.value}% of normal`;
  $('#reflow-out').textContent = +u.reflow.value > 60 ? 'never' : `minute ${u.reflow.value}`;
  $('#minute-out').textContent = m.toFixed(1);
  const fail = run.tPNR;
  const rows = [['ATP', `${pct(st.A)} of normal`], ['Sodium loading', pct(st.s)], ['Calcium loading', pct(st.c)], ['Cell size', `${st.vol >= 1.0005 ? '+' : ''}${Math.round((st.vol - 1) * 100)}%`], ['Damage', `${Math.round(st.D * 100)}% of the point of no return`]];
  let html = `<b>Minute ${esc(m.toFixed(1))}. ${esc(settingsText())}.</b> ` + rows.map(([k, v]) => `${k}: ${v}`).join(' · ') + '. ';
  html += pnrText(fail, m);
  $('#model-results').innerHTML = html;
}
// The point of no return and the failed membrane, told in the past only once the chosen minute has reached them.
function pnrText(fail, m) {
  if (fail == null) return 'Point of no return: not reached within the 60 minutes shown.';
  const done = fail + PARAMS.rupture, F = fail.toFixed(1), Dn = done.toFixed(1), late = done > 60 ? ', after the 60 minutes shown' : '';
  if (m < fail) return `Point of no return: not yet; with these settings the model crosses it at minute ${F}, and its membrane will have failed by minute ${Dn}${late}.`;
  if (m < done) return `Point of no return: crossed at minute ${F}; the membrane is failing and will have failed by minute ${Dn}${late}.`;
  return `Point of no return: crossed at minute ${F}; the membrane failed by minute ${Dn}.`;
}
function applyPreset(name) {
  const p = PRESET_UI[name], u = ui();
  if (!p) return;
  u.flow.value = p.flow; u.o2.value = p.o2; u.reflow.value = p.reflow;
}
function wireExplore() {
  const u = ui();
  u.preset.addEventListener('change', () => { applyPreset(u.preset.value); selectedState = u.preset.value; syncSelect(); update(); });
  for (const el of [u.flow, u.o2, u.reflow]) el.addEventListener('input', () => { u.preset.value = matchPreset(); selectedState = u.preset.value; syncSelect(); update(); });
  u.minute.addEventListener('input', () => { syncMinute(+u.minute.value); update(); });
  $('#reset').addEventListener('click', () => { u.preset.value = 'normal'; applyPreset('normal'); u.minute.value = 30; syncMinute(30); selectedState = 'normal'; syncSelect(); update(); });
}
function matchPreset() {
  const u = ui();
  const hit = Object.entries(PRESET_UI).find(([, p]) => p.flow === +u.flow.value && p.o2 === +u.o2.value && p.reflow === +u.reflow.value);
  return hit ? hit[0] : 'custom';
}

/* ---------- Clinical values ---------- */
let cv = null, base = null, selectedState = 'normal';
const DIRECTION = { up: '↑ Expected to rise', down: '↓ Expected to fall', none: '↔ Expected to stay the same', variable: '↕ Can go either way' };
const fmtV = (v, x) => x.toFixed(v.decimals ?? 0);
const rangeText = v => `${v.display} ${v.unit}`;
// The model's value for each row, from the data file's baseline.
const modelValue = (key, st) => key === 'pao2' ? base.pao2 * st.o2 : key === 'tissueO2' ? base.tissueO2 * st.O : base.kOut + base.kRise * st.s;
// The span each marker can reach, so a marker is never pinned at the edge of its bar.
const modelSpan = key => key === 'pao2' ? [0, base.pao2] : key === 'tissueO2' ? [0, base.tissueO2] : [base.kOut, base.kOut + base.kRise];
function scaleFor(v) {
  const [a, b] = modelSpan(v.modelKey), lo0 = Math.min(a, v.low ?? v.typical), hi0 = Math.max(b, v.high ?? v.typical), pad = (hi0 - lo0) * 0.08;
  return [Math.max(0, lo0 - pad), hi0 + pad];
}
const posOf = v => { const [lo, hi] = scaleFor(v); return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
function statusFor(v, x) {
  const shown = +fmtV(v, x);
  if (v.low != null && v.high != null) return shown < v.low ? 'below the typical range' : shown > v.high ? 'above the typical range' : 'inside the typical range';
  const rel = (x - v.typical) / v.typical;
  return Math.abs(rel) < 0.02 ? 'on the typical value' : rel > 0 ? 'above the typical value' : 'below the typical value';
}
function syncSelect() { const sel = $('#clinical-state'); if (sel && cv) sel.value = cv.states.some(s => s.id === selectedState) ? selectedState : 'custom'; }
function syncMinute(m) { $('#clinical-minute').value = m; ui().minute.value = m; }
function applyState(id) {
  const st = cv.states.find(s => s.id === id), u = ui();
  if (!st) return;
  const m = st.model || { preset: 'normal', minute: 30 };
  u.preset.value = m.preset; applyPreset(m.preset); syncMinute(m.minute);
  selectedState = id; syncSelect();
  update();
}
function buildClinical() {
  $('#disclaimer').textContent = cv.disclaimer;
  const sel = $('#clinical-state');
  sel.innerHTML = cv.states.map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('') + '<option value="custom">Custom settings from Explore freely</option>';
  sel.addEventListener('change', e => { if (e.target.value !== 'custom') applyState(e.target.value); else { selectedState = 'custom'; update(); } });
  $('#clinical-minute').addEventListener('input', e => { syncMinute(+e.target.value); update(); });
  $('#clinical-reset').addEventListener('click', () => applyState('normal'));
  for (const v of cv.values) {
    const pos = posOf(v), range = v.low != null && v.high != null;
    const row = document.createElement('div');
    row.className = 'value-row'; row.dataset.cv = v.id;
    const left = document.createElement('div');
    left.innerHTML = '<h3></h3><div class="reading"></div><div class="status"></div><div class="direction"></div>';
    left.querySelector('h3').textContent = v.label;
    const right = document.createElement('div');
    const band = range ? `<rect class="band" x="${pos(v.low)}" y="12" width="${f(pos(v.high) - pos(v.low))}" height="22"/><path class="limit" d="M${pos(v.low)} 6 V40 M${pos(v.high)} 6 V40"/>` : `<path class="typical" d="M${pos(v.typical)} 8 V38"/>`;
    right.innerHTML = `<svg class="gauge" viewBox="0 0 400 46" role="img"><path class="track" d="M20 23 H380"/>${band}<line class="marker" x1="20" x2="20" y1="4" y2="42"/></svg><div class="key"></div>`;
    right.querySelector('svg').setAttribute('aria-label', `${v.label}: ${range ? 'the cited range as a shaded band' : 'the cited typical value as a tick'}, and a blue marker for the teaching model`);
    const [lo, hi] = scaleFor(v);
    right.querySelector('.key').textContent = `${range ? `Cited range ${rangeText(v)} (shaded)` : `Cited typical value ${rangeText(v)} (tick; no range given)`} · bar runs ${fmtV(v, lo)} to ${fmtV(v, hi)} · blue line: model`;
    const cite = document.createElement('div');
    cite.className = 'citation';
    cite.textContent = `"${v.excerpt}" ${v.where} [${v.source}]${v.excerptNote ? ' (' + v.excerptNote + ')' : ''}${v.note ? ' · ' + v.note : ''}`;
    row.append(left, right, cite);
    $('#value-rows').append(row);
  }
  for (const [id, citation] of Object.entries(cv.sources)) {
    const li = document.createElement('li');
    li.textContent = `[${id}] ${citation}`;
    $('#sources').append(li);
  }
  $$('#clinical select, #clinical input, #clinical button').forEach(el => { el.disabled = false; });
}
function renderClinical() {
  if (!cv) return;
  const run = currentRun(), m = +ui().minute.value, sv = stateAt(run, m);
  $('#clinical-visual').innerHTML = explorePicture(run, m, true);
  $('#clinical-minute').value = m;
  $('#clinical-minute-label').textContent = m.toFixed(1);
  const st = cv.states.find(s => s.id === selectedState);
  $('#state-summary').textContent = st ? `${st.label}, model at minute ${m.toFixed(1)} (illustrative). ${st.summary}` : `Custom settings from Explore freely, model at minute ${m.toFixed(1)}: ${settingsText()}. No cited state matches, so no directions are shown.`;
  $('#state-evidence').innerHTML = st ? st.evidence.map(q => `<p>"${esc(q.excerpt)}" <span>${esc(q.where)} [${esc(q.source)}]</span></p>`).join('') + (st.unstatedNote ? `<p>${esc(st.unstatedNote)}</p>` : '') : '<p>Custom settings: no cited state matches, so no directions are shown.</p>';
  for (const v of cv.values) {
    const row = document.querySelector(`[data-cv="${v.id}"]`);
    if (!row) continue;
    const x = modelValue(v.modelKey, sv);
    row.querySelector('.reading').textContent = `${fmtV(v, x)} ${v.unit}`;
    row.querySelector('.status').textContent = `Model: ${statusFor(v, x)}`;
    const mk = row.querySelector('.marker'), px = posOf(v)(x);
    mk.setAttribute('x1', px); mk.setAttribute('x2', px);
    const dir = row.querySelector('.direction'), d = st?.shifts?.[v.id];
    dir.textContent = !st ? '' : d ? `${DIRECTION[d]}: ${st.basis ? st.basis : st.label.toLowerCase()}` : st.id === 'normal' ? 'Baseline: the comparison point' : 'Not stated by the cited sources';
    dir.classList.toggle('quiet', !d);
  }
}
function update() { renderExplore(); renderClinical(); }

/* ---------- Start ---------- */
async function load() {
  $$('#clinical select, #clinical input, #clinical button').forEach(el => { el.disabled = true; });
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    for (const id of ['pao2', 'tissueO2', 'kOut']) if (!data.values?.some(v => v.id === id && v.modelKey === id)) throw new Error(`no ${id}`);
    for (const id of ['pao2', 'tissueO2', 'kOut', 'kRise']) if (typeof data.modelBaseline?.[id] !== 'number') throw new Error(`no baseline ${id}`);
    cv = data;
    base = data.modelBaseline;
    buildClinical();
  } catch (err) {
    cv = null;
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = `The reference file did not load (${err.message}). Reload the page to try again; the lesson and Explore freely do not need it.`;
  }
  wireExplore();
  applyPreset('normal');
  update();
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
