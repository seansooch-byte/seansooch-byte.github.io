// Lesson 34: Oxidative phosphorylation. The kit (/lab/kit/kit.js) runs the page; this file holds the
// pictures, drawn with the shared art library (/lab/kit/art/), and the Clinical values and Explore freely tabs.
//
// Expected behaviour (a single lesson has no test runner: lab-check and lab-walk are its tests):
//   - Every picture is 480 wide and at most 420 tall, set in the kit's text classes, with no two labels
//     overlapping at any moment.
//   - Colour means one thing: electrons are small yellow beads with a minus sign, protons the pink H+
//     circles, oxygen the red dumbbell, water the pale drop, ATP the nucleotide glyph, the chain's proteins
//     sage, ATP synthase lavender, drugs purple. Kit blue is only ever a change: an arrow, or the words
//     that name it. Red marks a block.
//   - The membrane pictures (steps 3 to 17 and both reference tabs) show one stretch of the inner
//     membrane, seen edge-on: the intermembrane space above, the matrix below. The shaded band above the
//     membrane is the proton gradient; its height, the electrons' speed, the pumps, the rotor, the ATP made
//     and the heat all come from model.js.
//   - A "What changes it" step starts on the normal picture and morphs to the model's new balance, over a
//     dashed line at the normal gradient and dashed bars at normal, and names what moved in words.
//   - No reference number lives in this file. The saturation baseline comes from clinical-values.json; if
//     it cannot load, the lesson runs and the Clinical values tab says the file did not load.
import { lesson } from '/lab/kit/kit.js';
import { svg, text, f, clamp, lerp, ease, span, readout, esc } from '/lab/kit/draw.js';
import { P, mix, artGhost, arrowFixed, leader } from '/lab/kit/art/core.js';
import { cellBody, bilayer, membraneBand } from '/lab/kit/art/cell.js';
import { ion, o2, water, atp } from '/lab/kit/art/molecules.js';
import { solve, NORMAL, CHANGES } from './model.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const BLUE = P.ui.blue, INK = P.ui.ink, WHITE = P.ui.white;

/* ---------- Small helpers ---------- */
const at = (g, x, y, extra = '') => `<g transform="translate(${f(x)} ${f(y)})"${extra}>${g}</g>`;
const rrect = (x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); return `M${f(x + r)} ${f(y)} H${f(x + w - r)} A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(y + r)} V${f(y + h - r)} A${f(r)} ${f(r)} 0 0 1 ${f(x + w - r)} ${f(y + h)} H${f(x + r)} A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + h - r)} V${f(y + r)} A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)} Z`; };
const circleD = (x, y, r) => `M${f(x - r)} ${f(y)} A${f(r)} ${f(r)} 0 1 0 ${f(x + r)} ${f(y)} A${f(r)} ${f(r)} 0 1 0 ${f(x - r)} ${f(y)} Z`;
const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;
const arrowB = (a, b, w = 3, op = 1) => arrowFixed(a, b, { col: BLUE, w, head: { l: 10, w: 6 }, attrs: op < 1 ? ` opacity="${f(op)}"` : '' });
function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function segDist(p, a, z) {
  const dx = z[0] - a[0], dy = z[1] - a[1], k = clamp(((p.x - a[0]) * dx + (p.y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(p.x - a[0] - k * dx, p.y - a[1] - k * dy);
}
// A point a share u (0..1) of the way along a polyline.
function along(pts, u) {
  const segs = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), L = segs.reduce((a, b) => a + b, 0);
  let d = clamp(u, 0, 1) * L;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i] || i === segs.length - 1) { const k = segs[i] ? clamp(d / segs[i], 0, 1) : 0; return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]; }
    d -= segs[i];
  }
  return pts[pts.length - 1];
}
const shareAt = (pts, idx) => { let a = 0, L = 0; for (let i = 1; i < pts.length; i++) { const s = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L += s; if (i <= idx) a += s; } return a / L; };

/* ---------- Glyphs (drawn once at the origin, moved with translate) ---------- */
const H_RES = ion('h', { s: 1.3, parts: { hydrogen: 'proton gradient' } }).svg;
const H_PUMP = ion('h', { s: 1.3, parts: { hydrogen: 'proton pumps' } }).svg;
const H_BACK = ion('h', { s: 1.3, parts: { hydrogen: 'proton rotor' } }).svg;
const H_LEAK = ion('h', { s: 1.3, parts: { hydrogen: 'proton leak' } }).svg;
const H_MAT = ion('h', { s: 1.3, parts: { hydrogen: 'proton' } }).svg;
const OXY = o2({ s: 1.7 }).svg;
const DROP = water({ s: 1.5 }).svg;
const ATP_G = atp({ s: 0.95 }).svg;
const ATP_BIG = atp({ s: 1.15 }).svg;
const ELECTRON = `<g data-part="electron"><circle r="5" fill="${P.conduction.base}" stroke="${P.conduction.line}" stroke-width="1.2"/><path d="M-2.4 0 H2.4" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/></g>`;
const PILL = `<rect x="-10" y="-5" width="20" height="10" rx="5" fill="${P.drug.base}" stroke="${P.drug.line}" stroke-width="1.4"/><path d="M-6 -2 H3" stroke="${P.drug.hi}" stroke-width="1.4" stroke-linecap="round"/>`;
const CROSS = (x, y) => `<path d="M${f(x - 6)} ${f(y - 6)} l12 12 m0 -12 l-12 12" stroke="${P.ui.red}" stroke-width="3" stroke-linecap="round"/>`;

/* ---------- The membrane picture: one stretch of the inner membrane, edge-on ---------- */
// The intermembrane space runs from y 48 to the membrane (centre 160), the matrix from the membrane to 300.
const MEM_Y = 160, IMS_FILL = mix(P.mito.base, WHITE, 0.62), MATRIX_FILL = mix(P.mito.base, WHITE, 0.25);
const LVL = g => 148 - 90 * g;   // the top of the proton band, for a gradient g (0..1)
const NG = NORMAL.g;
// Electrons: NADH, complex I's matrix arm, complex I, ubiquinone, complex III, cytochrome c, complex IV, oxygen.
const E_PATH = [[30, 262], [57, 226], [66, 160], [125, 160], [180, 152], [231, 124], [281, 152], [296, 214]];
const U_I = shareAt(E_PATH, 2), U_IV = shareAt(E_PATH, 6);
const PUMP_X = [86, 192, 268], SYN_X = 426, LEAK_X = 336, LEVEL_X = 469;
const CPX_I = [rrect(38, 138, 66, 40, 10), rrect(40, 172, 34, 60, 10)];
const CPX_III = rrect(152, 134, 56, 56, 16), CPX_IV = rrect(258, 136, 46, 52, 14);
const MAT_H = [[116, 214], [166, 252], [214, 206], [150, 288]];
// Where protons sit in the band: rows from the membrane up, clear of the labels, the lanes and the proteins.
const SPOTS = (() => {
  const r = rng(7), out = [];
  for (let row = 0; row < 6; row++) {
    const y0 = 140 - row * 13;
    for (let x0 = 20 + (row % 2) * 13; x0 < 452; x0 += 26) {
      const p = { x: x0 + (r() - 0.5) * 8, y: y0 + (r() - 0.5) * 4 };
      const lane = xs => xs.some(x => Math.abs(p.x - x) < 14);
      if (p.x < 180 && p.y < 82) continue;                          // "intermembrane space"
      if (p.x > 240 && p.y < 82) continue;                          // drug names
      if (p.x > 338 && p.y < 106) continue;                         // "ATP synthase"
      if (p.x > 448) continue;                                       // the gradient arrow's lane
      if (p.y > 100 && lane([...PUMP_X, SYN_X, LEAK_X])) continue;   // pumps, synthase, leak
      if (Math.hypot(p.x - 231, p.y - 124) < 20) continue;           // cytochrome c
      if (segDist(p, E_PATH[4], E_PATH[5]) < 13 || segDist(p, E_PATH[5], E_PATH[6]) < 13) continue;
      if (p.y > 127 && [[30, 112], [144, 216], [250, 312], [364, 452]].some(([a, b]) => p.x > a && p.x < b)) continue;
      out.push(p);
    }
  }
  return out;
})();

function complexes(onlyI = false) {
  let s = CPX_I.map(d => `<path d="${d}" fill="none" stroke="${P.protein.line}" stroke-width="3.5" stroke-linejoin="round"/>`).join('')
    + CPX_I.map(d => `<path d="${d}" fill="${P.protein.base}"/>`).join('') + text(71, 165, 'I', 'sm b');
  if (onlyI) return `<g data-part="chain">${s}</g>`;
  s += `<path d="M${E_PATH.map(p => p.join(' ')).join(' L')}" fill="none" stroke="${P.conduction.line}" stroke-opacity=".5" stroke-width="1.6" stroke-dasharray="3 4"/>`;
  for (const d of [CPX_III, CPX_IV]) s += `<path d="${d}" fill="${P.protein.base}" stroke="${P.protein.line}" stroke-width="1.75" stroke-linejoin="round"/>`;
  s += `<circle cx="125" cy="160" r="7" fill="${P.lipid.base}" stroke="${P.lipid.line}" stroke-width="1.4"/>`;
  s += `<circle cx="231" cy="124" r="9" fill="${P.protein2.base}" stroke="${P.protein2.line}" stroke-width="1.4"/>`;
  s += text(180, 168, 'III', 'sm b') + text(281, 168, 'IV', 'sm b');
  return `<g data-part="chain">${s}</g>`;
}
// ATP synthase: the rotor (c-ring and central stalk) turns; the stator (a subunit, side stalk, head) holds.
function synthaseArt(rot) {
  const L = P.protein2.line;
  let rotor = `<path d="${rrect(374, 146, 52, 28, 9)}" fill="${P.protein2.base}" stroke="${L}" stroke-width="1.75"/>`;
  for (let i = 0; i < 10; i++) {
    const a = (i * 36 + rot) * Math.PI / 180, c = Math.cos(a);
    if (c > 0.05) { const x = 400 + 22 * Math.sin(a); rotor += `<path d="M${f(x)} 149 V171" stroke="${L}" stroke-width="1.25" stroke-opacity="${f(0.3 + 0.7 * c)}"/>`; }
  }
  rotor += `<rect x="396.5" y="172" width="7" height="42" fill="${P.protein2.lo}" stroke="${L}" stroke-width="1.1"/>`;
  rotor += `<ellipse cx="${f(400 + 5 * Math.sin(rot * Math.PI / 180))}" cy="198" rx="5" ry="3" fill="${L}"/>`;
  const side = 'M436 176 V214 Q436 222 428 224';
  let stator = `<path d="${rrect(426, 144, 20, 32, 6)}" fill="${P.protein2.lo}" stroke="${L}" stroke-width="1.75"/>`;
  stator += `<path d="${side}" fill="none" stroke="${L}" stroke-width="7.5" stroke-linecap="round"/><path d="${side}" fill="none" stroke="${P.protein2.base}" stroke-width="4.5" stroke-linecap="round"/>`;
  stator += `<ellipse cx="400" cy="236" rx="30" ry="25" fill="${P.protein2.lo}" stroke="${L}" stroke-width="1.75"/>`;
  for (let k = 0; k < 6; k++) {
    const a = (k * 60 + 30) * Math.PI / 180;
    stator += `<circle cx="${f(400 + 17 * Math.cos(a))}" cy="${f(236 + 12.75 * Math.sin(a))}" r="11.5" fill="${k % 2 ? P.protein2.hi : P.protein2.base}" stroke="${L}" stroke-width="1.1"/>`;
  }
  return `<g data-part="rotor synthase">${rotor}</g><g data-part="synthase">${stator}</g>`;
}
function electrons(eCum, jam, uMax = 1, n = 6) {
  const us = Array.from({ length: n }, (_, i) => (((i / n + eCum) % 1) + 1) % 1);
  const rank = us.map((u, i) => [u, i]).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
  let s = '';
  rank.forEach((i, r) => {
    let u = us[i] * uMax;
    if (jam > 0) u = lerp(u, U_IV - 0.025 - r * 0.032, jam);
    const [x, y] = along(E_PATH, u);
    s += at(ELECTRON, x, y);
  });
  return s;
}
// The four bars under a picture: oxygen use, the gradient, ATP made and heat, each over a dashed normal.
const BAR = { x: 176, perNormal: 100, cap: 270 };   // perNormal: bar length at the normal value
function bars(fr) {
  const rows = [
    ['oxygen use', fr.rel.flow, 1, P.conduction.base, P.conduction.line, 'bar-flow'],
    ['proton gradient', fr.rel.gradient, 1, mix(P.h.base, WHITE, 0.35), P.h.line, 'bar-gradient'],
    ['ATP made', fr.rel.atp, 1, P.po4.base, P.po4.line, 'bar-atp'],
    ['heat', fr.heatOfFlow, NORMAL.leak / NORMAL.flow, mix(P.ui.amber, WHITE, 0.35), P.ui.amber, 'bar-heat'],
  ];
  let s = `<path d="M8 306 H472" stroke="${P.ui.rule}" stroke-width="1.25"/>`;
  rows.forEach(([name, v, norm, col, line, part], i) => {
    const y = 330 + i * 24, w = Math.min(BAR.cap, v * BAR.perNormal), w0 = norm * BAR.perNormal;
    s += text(12, y, name, 'xs b', 'start');
    s += `<g data-part="${part}">`;
    if (w > 0.5) s += `<rect x="${BAR.x}" y="${y - 13}" width="${f(w)}" height="14" fill="${col}" stroke="${line}" stroke-width="1.2"/>`;
    if (v * BAR.perNormal > BAR.cap) s += `<path d="M${BAR.x + BAR.cap + 2} ${y - 14} l9 8 l-9 8 z" fill="${line}"/>`;
    s += `</g><rect x="${BAR.x}" y="${y - 13}" width="${f(Math.max(w0, 2))}" height="14" fill="none" stroke="${P.ui.muted}" stroke-width="1.5" stroke-dasharray="5 4"/>`;
  });
  return s;
}

const ALL = ['nadh', 'chain', 'electrons', 'oxygen', 'matrixH', 'pumps', 'gradient', 'synthase', 'leak'];
// fr: { g, rel: { flow, gradient, atp, heat }, heatOfFlow, oxy }; o: what to show and how far things have moved.
function membranePicture(fr, o = {}) {
  const show = new Set(o.show || ALL), eCum = o.eCum ?? 0, sCum = o.sCum ?? 0, ph = o.ph ?? 0;
  const flowOp = clamp(fr.rel.flow, 0, 1), atpOp = clamp(fr.rel.atp, 0, 1), leakOp = clamp(fr.heatOfFlow * 4, 0, 1);
  let b = `<rect data-part="ims" x="8" y="48" width="464" height="112" fill="${IMS_FILL}"/><rect data-part="matrix" x="8" y="160" width="464" height="140" fill="${MATRIX_FILL}"/>`;
  const top = LVL(fr.g);
  if (show.has('gradient')) {
    b += `<rect data-part="gradient" x="8" y="${f(top)}" width="464" height="${f(148 - top)}" fill="${P.h.base}" fill-opacity=".16"/>`;
    b += SPOTS.filter(p => p.y - 6 > top).map(p => at(H_RES, p.x, p.y)).join('');
  }
  // the bilayer, with gaps where proteins span it
  const clear = [];
  if (show.has('chain') || show.has('complexI')) clear.push([63, 34]);
  if (show.has('chain')) clear.push([172, 30], [273, 25]);
  if (show.has('synthase')) clear.push([402, 38]);
  b += bilayer({ x1: 8, y1: MEM_Y, x2: 472, y2: MEM_Y, clear, parts: { membrane: 'inner' } }).svg;
  if (show.has('leak')) {
    b += `<g data-part="leak" ${fade(leakOp)}>${arrowFixed([LEAK_X, 104], [LEAK_X, 204], { col: P.h.line, w: 2.5, head: { l: 10, w: 6 } })}</g>`;
    if (leakOp > 0.05) [0, 0.5].forEach(k => { const u = (ph * 2 + k) % 1; b += at(H_LEAK, LEAK_X, lerp(108, 198, u), ` ${fade(leakOp * Math.sin(Math.PI * u))}`); });
    const heat = fr.heatOfFlow, n = heat > 1 ? 3 : heat > 0.3 ? 2 : 1, hop = clamp(0.3 + heat * 1.5, 0, 1);
    let waves = '';
    [LEAK_X, LEAK_X - 18, LEAK_X + 18].slice(0, n).forEach((x, i) => {
      const pts = [];
      for (let y = 284; y >= 232; y -= 4) pts.push(`${f(x + 4 * Math.sin((y + ph * 64 + i * 10) / 8 * Math.PI / 2))} ${y}`);
      waves += `<path d="M${pts.join(' L')}" fill="none" stroke="${P.ui.amber}" stroke-width="2.2" stroke-linecap="round"/>`;
    });
    b += `<g data-part="heat" ${fade(heat > 0.004 ? hop : 0)}>${waves}</g>`;
    if (o.heatLabel || heat > 0.3) b += text(LEAK_X, 298, 'heat', 'xs b amber');
  }
  if (show.has('chain')) b += complexes();
  else if (show.has('complexI')) b += complexes(true);
  if (show.has('synthase')) {
    b += synthaseArt((sCum * 720) % 360);
    b += `<g data-part="proton rotor" ${fade(atpOp)}>${arrowFixed([SYN_X, 104], [SYN_X, 196], { col: P.h.line, w: 2.5, head: { l: 10, w: 6 } })}</g>`;
    if (atpOp > 0.02) [0, 0.5].forEach(k => { const u = (sCum * 2 + k) % 1; b += at(H_BACK, SYN_X, lerp(108, 190, u), ` ${fade(atpOp * Math.sin(Math.PI * u))}`); });
    if (atpOp > 0.02) [0, 0.5].forEach(k => { const u = (sCum * 2 + k) % 1; b += at(ATP_G, lerp(414, 446, u), lerp(262, 284, u), ` ${fade(atpOp * Math.sin(Math.PI * u))}`); });
    b += text(400, 94, 'ATP synthase', 'xs b');
  }
  if (show.has('nadh')) b += `<g data-part="nadh"><path d="${rrect(14, 253, 32, 18, 7)}" fill="${P.adenine.base}" stroke="${P.adenine.line}" stroke-width="1.4"/>${text(50, 268, 'NADH', 'xs b', 'start')}</g>`;
  if (show.has('oxygen')) {
    b += `<g ${fade(fr.oxy)}>${at(OXY, 300, 232)}</g>`;
    if (fr.oxy < 0.95) b += artGhost(circleD(300, 232, 16));
    b += `<g ${fade(flowOp)}>${arrowFixed([290, 246], [268, 264], { col: P.ui.muted, w: 1.5, head: { l: 7, w: 4 } })}${at(DROP, 258, 274)}</g>`;
    b += text(286, 238, 'oxygen', 'xs b', 'end') + text(244, 280, 'water', 'xs b', 'end');
  }
  if (show.has('matrixH')) b += MAT_H.map(([x, y]) => at(H_MAT, x, y)).join('');
  if (show.has('pumps') && flowOp > 0.02) {
    b += `<g data-part="pumps" ${fade(flowOp)}>${PUMP_X.map(x => arrowFixed([x, 214], [x, 108], { col: P.h.line, w: 2.5, head: { l: 10, w: 6 } })).join('')}</g>`;
    PUMP_X.forEach((x, i) => { const u = (eCum * 1.5 + i / 3) % 1; b += at(H_PUMP, x, lerp(206, 116, u), ` ${fade(flowOp * Math.sin(Math.PI * u))}`); });
  }
  if (show.has('electrons')) b += electrons(eCum, clamp(1 - fr.rel.flow, 0, 1));
  if (show.has('electrons1')) b += electrons(eCum, 0, U_I, 3);
  b += blocks(o.blocks || {});
  b += text(12, 64, 'intermembrane space', 'xs muted', 'start') + text(12, 294, 'matrix', 'xs muted', 'start');
  if (o.ghost) {
    b += artGhost(`M16 ${f(LVL(NG))} H448`);
    if (Math.abs(top - LVL(NG)) > 8) b += `<g ${fade(o.wordsOp ?? 1)}>${arrowB([LEVEL_X, LVL(NG)], [LEVEL_X, top + (top < LVL(NG) ? 1 : -1)], 3)}</g>`;
  }
  (o.words || []).forEach(([w, cls], i) => { b += `<g ${fade(o.wordsOp ?? 1)}>${text(12, 22 + i * 20, w, cls, 'start')}</g>`; });
  if (o.bars) b += bars(fr);
  return b;
}
// What a drug or a missing supply looks like on the picture; k (0..1) fades it in.
function blocks(bl) {
  let s = '';
  if (bl.cyanide) s += `<g ${fade(bl.cyanide)}><g data-part="drug">${at(PILL, 300, 192)}</g>${text(316, 198, 'cyanide', 'sm b purple', 'start')}</g>`;
  if (bl.cyanide || bl.stop) s += `<g ${fade(Math.max(bl.cyanide || 0, bl.stop || 0))}>${CROSS(292, 205)}</g>`;
  // carbon monoxide: a partial block on complex IV (a pill on it, no full cross: the chain slows, not stops)
  if (bl.co) s += `<g ${fade(bl.co)}><g data-part="drug">${at(PILL, 281, 148)}</g>${text(300, 64, 'carbon monoxide', 'sm b purple')}</g>`;
  if (bl.uncoupler) s += `<g ${fade(bl.uncoupler)}><g data-part="drug">${at(PILL, LEAK_X, MEM_Y)}</g>${text(290, 64, 'uncoupler', 'sm b purple')}</g>`;
  if (bl.synthase) s += `<g ${fade(bl.synthase)}><g data-part="drug">${at(PILL, SYN_X, 132)}</g>${CROSS(SYN_X, 116)}${text(450, 64, 'oligomycin', 'sm b purple', 'end')}</g>`;
  return s;
}

/* ---------- Frames and motion ---------- */
// oxy: oxygen reaching the mitochondria. Carbon monoxide's hemoglobin effect (m.sat) only sets the Clinical
// values saturation marker; the model does not feed it into the chain, so the picture does not either.
const frameOf = (m, oxygen = 1) => ({ g: m.g, rel: m.rel, heatOfFlow: m.heatOfFlow, oxy: oxygen });
const N_FRAME = frameOf(solve());
const lerpFrame = (a, b, e) => ({
  g: lerp(a.g, b.g, e), heatOfFlow: lerp(a.heatOfFlow, b.heatOfFlow, e), oxy: lerp(a.oxy, b.oxy, e),
  rel: Object.fromEntries(Object.keys(a.rel).map(k => [k, lerp(a.rel[k], b.rel[k], e)])),
});
// How far a flow has carried things by t, when its speed ramps from normal (1) to r between t = A and B.
const A_T = 0.15, B_T = 0.7;
function travelled(t, r) {
  if (t <= A_T) return t;
  const d = B_T - A_T;
  if (t <= B_T) return t + (r - 1) * (t - A_T) ** 2 / (2 * d);
  return B_T + (r - 1) * d / 2 + r * (t - B_T);
}
const pc = v => `${Math.round(v * 100)}%`;
function compareRows(rel, heatOfFlow) {
  const word = (v, up, down, none) => v < 0.01 ? ['down', none] : v > 1.02 ? ['up', `${up}, ${pc(v)} of normal`] : v < 0.98 ? ['down', `${down}, ${pc(v)} of normal`] : ['same', 'normal'];
  const heat = rel.heat < 0.01 ? ['down', 'none'] : rel.heat > 2 ? ['up', `${rel.heat.toFixed(rel.heat < 10 ? 1 : 0)} times normal`] : word(rel.heat, 'more', 'less', 'none');
  return [
    ['Oxygen use', ...word(rel.flow, 'faster', 'slower', 'stops')],
    ['Proton gradient', ...word(rel.gradient, 'larger', 'smaller', 'drained')],
    ['ATP made', ...word(rel.atp, 'more', 'less', 'stops')],
    ['Heat from leaking protons', ...heat],
  ];
}
const describe = (rel, h) => compareRows(rel, h).map(([k, , w]) => `${k.toLowerCase()}: ${w}`).join('; ');

/* ---------- Building pictures (steps 1, 2, 5) ---------- */
function mitoGlyph(x, y, rot, L = 56, H = 26) {
  const cr = Array.from({ length: 5 }, (_, j) => { const xx = -L / 2 + (j + 1) * L / 6; return `M${f(xx)} ${f(-H / 2 + 4)} L${f(xx + 2)} ${f(H / 2 - 4)}`; }).join(' ');
  return `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="${-L / 2}" y="${-H / 2}" width="${L}" height="${H}" rx="${H / 2}" fill="${P.mito.hi}" stroke="${P.mito.line}" stroke-width="1.5"/><rect x="${-L / 2 + 3}" y="${-H / 2 + 3}" width="${L - 6}" height="${H - 6}" rx="${H / 2 - 3}" fill="${P.mito.base}"/><path d="${cr}" stroke="${P.mito.lo}" stroke-width="1.6" stroke-linecap="round"/></g>`;
}
function cellPicture() {
  let b = cellBody({ shape: 'round', w: 250, h: 200, x: 150, y: 190, organelles: false, membrane: 'band', nucleus: { dx: -35, dy: 15 } }).svg;
  b += `<g data-part="mito">${mitoGlyph(205, 135, 20)}${mitoGlyph(215, 245, -20)}${mitoGlyph(100, 122, -10)}</g>`;
  b += at(ATP_BIG, 238, 192);
  b += text(300, 130, 'mitochondria', 'sm b', 'start') + leader([294, 124], [216, 137]);
  b += text(300, 198, 'ATP', 'sm b', 'start') + leader([294, 192], [264, 192], { elbow: false });
  b += text(300, 220, 'energy for every job', 'xs muted', 'start');
  return b;
}
function mitoPicture() {
  const outer = 'M130 70 H350 A100 100 0 0 1 350 270 H130 A100 100 0 0 1 130 70 Z';
  const inner = 'M130 82 H144 V150 A6 6 0 0 0 156 150 V82 H199 V150 A6 6 0 0 0 211 150 V82 H254 V150 A6 6 0 0 0 266 150 V82 H309 V150 A6 6 0 0 0 321 150 V82 H350 A88 88 0 0 1 350 258 H294 V190 A6 6 0 0 0 282 190 V258 H239 V190 A6 6 0 0 0 227 190 V258 H184 V190 A6 6 0 0 0 172 190 V258 H130 A88 88 0 0 1 130 82 Z';
  let b = `<path data-part="ims" d="${outer}" fill="${IMS_FILL}"/>`;
  b += membraneBand({ d: outer, w: 7, parts: { membrane: 'outer' } }).svg;
  b += `<path data-part="matrix" d="${inner}" fill="${MATRIX_FILL}"/>`;
  b += membraneBand({ d: inner, w: 6, parts: { membrane: 'inner' } }).svg;
  b += text(30, 40, 'outer membrane', 'sm b', 'start') + leader([96, 48], [100, 76], { elbow: false });
  b += text(450, 40, 'intermembrane space', 'sm b', 'end') + leader([380, 48], [362, 77], { elbow: false });
  b += text(30, 312, 'inner membrane', 'sm b', 'start') + leader([96, 296], [100, 253], { elbow: false });
  b += text(450, 312, 'matrix', 'sm b', 'end') + leader([410, 296], [330, 215], { elbow: false });
  return b;
}
const STAIRS = [[20, 90, 'NADH'], [100, 150, 'complex I'], [190, 210, 'complex III'], [280, 270, 'complex IV'], [370, 330, 'oxygen']];
const STAIR_PTS = STAIRS.flatMap(([x, y], i) => [[x, y], [i < STAIRS.length - 1 ? STAIRS[i + 1][0] : 460, y]]);
function stairsPicture(t) {
  let b = `<path d="M${STAIR_PTS.map(p => p.join(' ')).join(' L')}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  STAIRS.forEach(([x, y, w], i) => { b += text((x + (i < STAIRS.length - 1 ? STAIRS[i + 1][0] : 460)) / 2, y + 24, w, 'sm b'); });
  // energy given off at the three big steps: after complex I, after complex III and from complex IV to oxygen
  const [ex, ey] = along(STAIR_PTS, t);
  let arrows = '';
  [1, 2, 3].forEach(i => {
    const x = STAIRS[i + 1][0], y0 = STAIRS[i][1], bump = clamp(1 - Math.abs(ex - x) / 40, 0, 1) * (ey > y0 ? 1 : 0.4);
    arrows += arrowB([x + 8, y0 + 46], [x + 44, y0 + 16], 3, 0.35 + 0.65 * bump);
  });
  b += `<g data-part="steps">${arrows}</g>`;
  b += at(ELECTRON, ex, ey - 8);
  b += text(460, 40, 'each step down releases energy', 'sm b blue', 'end');
  b += text(20, 40, 'higher energy', 'xs muted', 'start') + text(20, 360, 'lower energy', 'xs muted', 'start');
  return b;
}

/* ---------- Scenes, one per step kind ---------- */
const BUILD_H = 304, FULL_H = 412;
// A loop of the normal chain: 2 trips round per loop, so the motion joins up seamlessly.
function buildScene(show, words, label, { duration = 4000, extra = {} } = {}) {
  return {
    duration, loop: true, rest: 0.3,
    render: t => svg(label, membranePicture(N_FRAME, { show, eCum: 2 * t, sCum: 2 * t, ph: t, words, ...extra }), { h: extra.bars ? FULL_H : BUILD_H }),
  };
}
const CHANGE = {
  cyanide: {
    stage: 'cyanide binds complex IV', blocks: k => ({ cyanide: k }),
    words: [['↓ ATP stops: complex IV is blocked', 'sm b blue'], ['electrons back up; the gradient drains away', 'xs b']],
    title: 'Cyanide on complex IV',
  },
  carbonmonoxide: {
    stage: 'carbon monoxide binds complex IV', blocks: k => ({ co: k }),
    words: [['↓ complex IV partly blocked (assumed)', 'sm b blue'], ['the chain slows to about 70% of normal', 'xs b']],
    title: 'Carbon monoxide drawn as a partial complex IV block, an illustrative assumption',
  },
  uncoupler: {
    stage: 'protons leak back', blocks: k => ({ uncoupler: k }), heatLabel: true,
    words: [['↑ protons leak back: energy lost as heat', 'sm b blue'], ['↓ gradient and ATP; ↑ oxygen use', 'xs b']],
    title: 'An uncoupler in the inner membrane',
  },
  synthaseblock: {
    stage: 'oligomycin plugs ATP synthase', blocks: k => ({ synthase: k }),
    words: [['↓ ATP stops; ↑ gradient rises a little', 'sm b blue'], ['↓ oxygen use falls almost to nothing', 'xs b']],
    title: 'Oligomycin blocking ATP synthase',
  },
  nooxygen: {
    stage: 'oxygen runs out', blocks: k => ({ stop: k }),
    words: [['↓ no oxygen: nothing takes the electrons', 'sm b blue'], ['the chain stops; the gradient drains; no ATP', 'xs b']],
    title: 'No oxygen reaching the chain',
  },
};
function changeScene(kind) {
  const c = CHANGE[kind], set = CHANGES[kind], fin = frameOf(solve(set), set.oxygen ?? 1);
  // carbon monoxide's words carry the model's own numbers
  const words = c.words || [['↓ less oxygen arrives: the chain slows', 'sm b blue'], [`oxygen use ${pc(fin.rel.flow)}, ATP ${pc(fin.rel.atp)} of normal`, 'xs b']];
  const label = `${c.title}, over a dashed line at the normal gradient and dashed bars at normal. A stretch of the inner membrane with complexes I, III and IV, ATP synthase, the proton band above and oxygen below. At the end, compared with normal: ${describe(fin.rel)}.`;
  return {
    duration: 5200,
    stages: [[0, 'normal'], [A_T, c.stage], [B_T, 'the new balance']],
    render(t) {
      const e = ease.inOut(span(t, A_T, B_T)), fr = lerpFrame(N_FRAME, fin, e), k = span(t, 0.06, A_T + 0.05);
      const pic = membranePicture(fr, {
        eCum: 2.4 * travelled(t, fin.rel.flow), sCum: 2.4 * travelled(t, fin.rel.atp), ph: t * 3,
        blocks: c.blocks(k), ghost: true, bars: true, words, wordsOp: span(t, 0.45, 0.8), heatLabel: c.heatLabel && t > B_T,
      });
      return { svg: svg(label, pic, { h: FULL_H }), readout: readout(compareRows(fr.rel)) };
    },
  };
}
const still = (label, draw, h) => () => svg(label, draw(), { h });
const scenes = {
  cell: still('A round cell with its nucleus and three bean-shaped mitochondria, each with folds inside. An ATP molecule sits beside them, labelled as energy for every job.', cellPicture, 310),
  mito: still('A mitochondrion cut open: a smooth outer membrane, a narrow intermembrane space inside it, and an inner membrane folded into fingers around the matrix, the fluid at the centre.', mitoPicture, 330),
  carriers: buildScene(['nadh', 'complexI', 'electrons1'], [["NADH hands food's electrons to complex I", 'sm b']],
    'One stretch of the inner membrane, edge-on, intermembrane space above, matrix below. NADH in the matrix hands yellow electron beads up into complex I, the first protein in the membrane.'),
  chain: buildScene(['nadh', 'chain', 'electrons', 'oxygen'], [['electrons hop from complex to complex', 'sm b']],
    'The inner membrane with complexes I, III and IV and two small carriers between them. Electron beads travel from NADH through complex I, a carrier in the membrane, complex III, a carrier on the outer side and complex IV, down to oxygen.'),
  downhill: { duration: 4200, loop: true, rest: 0.55, render: t => svg('A staircase falling from NADH through complex I, complex III and complex IV down to oxygen. An electron bead walks down it; at the three big steps blue arrows show energy released.', stairsPicture(t), { h: 370 }) },
  oxygen: buildScene(['nadh', 'chain', 'electrons', 'oxygen', 'matrixH'], [['complex IV hands electrons to oxygen', 'sm b'], ['oxygen picks up protons and becomes water', 'xs b']],
    'The inner membrane and its chain. Electrons leave complex IV for an oxygen molecule in the matrix, which with protons from the matrix becomes a water drop.'),
  pumping: {
    duration: 4200, rest: 1,
    render: t => svg('The chain running, with pink arrows through complexes I, III and IV carrying protons from the matrix up into the intermembrane space, where a band of protons builds up over time.',
      membranePicture({ ...N_FRAME, g: NG * ease.inOut(span(t, 0.05, 0.95)) }, { show: ['nadh', 'chain', 'electrons', 'oxygen', 'matrixH', 'pumps', 'gradient'], eCum: 4 * t, ph: t, words: [['the energy pumps protons out', 'sm b']] }), { h: BUILD_H }),
  },
  gradient: buildScene(['chain', 'electrons', 'oxygen', 'matrixH', 'pumps', 'gradient'], [['many protons outside, few inside', 'sm b'], ['the shaded band is the store of energy', 'xs b']],
    'The inner membrane with a deep shaded band of many protons in the intermembrane space above it and only a few protons in the matrix below: a proton gradient.'),
  synthase: buildScene(['chain', 'electrons', 'oxygen', 'matrixH', 'pumps', 'gradient', 'synthase'], [['protons flow back through ATP synthase', 'sm b'], ['its rotor turns and its head makes ATP', 'xs b']],
    'The chain pumping protons out, and ATP synthase on the right: protons flow back down through it into the matrix, its ring-shaped rotor turns, and ATP molecules leave its head in the matrix.'),
  coupling: buildScene(['nadh', 'chain', 'electrons', 'oxygen', 'matrixH', 'pumps', 'gradient', 'synthase'], [['protons pumped out come back in', 'sm b'], ['most through ATP synthase, a few slip back', 'xs b']],
    'The whole system running: electrons flow from NADH to oxygen and the chain pumps protons out. As many protons come back into the matrix as are pumped out: most flow back through ATP synthase, turning it to make ATP, and a few slip back across the membrane on their own, shown in the next step.'),
  leak: buildScene(ALL, [['a few protons slip back as heat', 'sm b']],
    'The whole system running, plus a thin pink arrow where a few protons leak back across the membrane between complex IV and ATP synthase, with a faint amber wave of heat in the matrix.', { extra: { heatLabel: true } }),
  dials: buildScene(ALL, [['four things to watch, all normal here', 'sm b']],
    'The whole system running normally, with four bars below it: oxygen use, the proton gradient, ATP made and heat, each filling its dashed normal outline.', { extra: { bars: true } }),
  cyanide: changeScene('cyanide'),
  carbonmonoxide: changeScene('carbonmonoxide'),
  uncoupler: changeScene('uncoupler'),
  synthaseblock: changeScene('synthaseblock'),
  nooxygen: changeScene('nooxygen'),
};

/* ---------- Explore freely ---------- */
const SLIDERS = ['oxygen', 'cyanide', 'co', 'uncoupler', 'synthase'];
const DEFAULTS = { oxygen: 100, cyanide: 0, co: 0, uncoupler: 0, synthase: 0 };
let cv = null, base = null;
const settings = () => Object.fromEntries(SLIDERS.map(k => [k, +$(`#${k}`).value / 100]));
function explorePicture() {
  const s = settings(), m = solve(s, base), fr = frameOf(m, s.oxygen);
  const bl = { cyanide: s.cyanide > 0 ? 1 : 0, co: s.co > 0 ? 1 : 0, stop: fr.oxy < 0.02 ? 1 : 0, uncoupler: s.uncoupler > 0 ? 1 : 0, synthase: s.synthase > 0 ? 1 : 0 };
  const label = `The teaching model now, over a dashed line at the normal gradient and dashed bars at normal. Compared with normal: ${describe(fr.rel)}.`;
  return { m, fr, html: svg(label, membranePicture(fr, { eCum: 0.3, sCum: 0.3, ph: 0.3, blocks: bl, ghost: true, bars: true }), { h: FULL_H }) };
}
function renderExplore() {
  const { m, fr, html } = explorePicture();
  $('#explore-visual').innerHTML = html + readout(compareRows(fr.rel));
  for (const k of SLIDERS) {
    const v = +$(`#${k}`).value;
    $(`#${k}-out`).textContent = k === 'oxygen' ? `${v}% of normal` : v === 0 ? 'none' : `${v}% strength`;
  }
  const r = m.rel;
  const rows = [['Oxygen use', `${pc(r.flow)} of normal`], ['Proton gradient', `${pc(r.gradient)} of normal`], ['ATP made', `${pc(r.atp)} of normal`],
    ['Heat from leaking protons', r.heat > 2 ? `${r.heat.toFixed(r.heat < 10 ? 1 : 0)} times normal` : `${pc(r.heat)} of normal`]];
  if (m.values.sao2 != null && cv) rows.push(['Arterial saturation (model)', `${m.values.sao2.toFixed(0)}%`]);
  $('#model-results').innerHTML = rows.map(([k, v]) => `<b>${esc(k)}:</b> ${esc(v)}`).join(' · ') + '.';
}
function wireExplore() {
  for (const k of SLIDERS) $(`#${k}`).addEventListener('input', () => { syncState(); update(); });
  $('#reset').addEventListener('click', () => applyState('baseline'));
}

/* ---------- Clinical values ---------- */
const DIRECTION = { up: '↑ Expected to rise', down: '↓ Expected to fall', none: '↔ Expected to stay the same', variable: '↕ Can go either way' };
const ASSUMED = { up: 'rises', down: 'falls', none: 'stays the same', variable: 'can go either way' };
const fmtV = (v, x) => x.toFixed(v.decimals ?? 0);
const rangeText = v => `${v.display} ${v.unit}`;
function scaleFor(v) {
  const lo = v.low ?? v.typical, hi = v.high ?? v.typical, sp = hi - lo || Math.abs(hi) * 0.4;
  const pad = v.low != null && v.high != null ? sp * 1.1 : sp * 0.6;
  return [lo - pad, hi + pad];
}
const posOf = v => { const [lo, hi] = scaleFor(v); return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
function statusFor(v, x) {
  const shown = +fmtV(v, x);
  if (v.low != null && v.high != null) return shown < v.low ? 'below the typical range' : shown > v.high ? 'above the typical range' : 'inside the typical range';
  const rel = (x - v.typical) / v.typical;
  return Math.abs(rel) < 0.02 ? 'close to the typical value' : rel > 0 ? 'above the typical value' : 'below the typical value';
}
let selectedState = 'baseline';
const stateSettings = st => ({ ...DEFAULTS, ...(st?.model || {}) });
function syncState() {
  if (!cv) return;
  const now = Object.fromEntries(SLIDERS.map(k => [k, +$(`#${k}`).value]));
  const match = cv.states.find(st => { const want = stateSettings(st); return SLIDERS.every(k => want[k] === now[k]); });
  selectedState = match ? match.id : 'custom';
  $('#clinical-state').value = selectedState;
}
function applyState(id) {
  const st = cv?.states.find(s => s.id === id), want = stateSettings(st);
  for (const k of SLIDERS) $(`#${k}`).value = want[k];
  selectedState = st ? id : 'baseline';
  if (cv) $('#clinical-state').value = selectedState;
  update();
}
function buildClinical() {
  $('#disclaimer').textContent = cv.disclaimer;
  const sel = $('#clinical-state');
  sel.innerHTML = cv.states.map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('') + '<option value="custom">Custom settings from Explore freely</option>';
  sel.addEventListener('change', e => { if (e.target.value !== 'custom') applyState(e.target.value); });
  $('#clinical-reset').addEventListener('click', () => applyState('baseline'));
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
    cite.textContent = `"${v.excerpt}" ${v.where} [${v.source}]${v.note ? ' · ' + v.note : ''}`;
    row.append(left, right, cite);
    $('#value-rows').append(row);
  }
  for (const [id, citation] of Object.entries(cv.sources)) {
    const li = document.createElement('li');
    li.textContent = `[${id}] ${citation}`;
    $('#sources').append(li);
  }
  $$('#clinical select, #clinical button').forEach(el => { el.disabled = false; });
}
function renderClinical() {
  if (!cv) return;
  // "Custom settings" is only selectable while the sliders really hold settings no cited state matches.
  const customOpt = $('#clinical-state option[value="custom"]');
  if (customOpt) customOpt.disabled = selectedState !== 'custom';
  const { m, html } = explorePicture();
  $('#clinical-visual').innerHTML = html;
  const st = cv.states.find(s => s.id === selectedState);
  $('#state-summary').textContent = !st ? 'Custom settings from Explore freely: no cited state matches, so no directions are shown.'
    : st.id === 'baseline' ? 'Normal cell: the teaching model sits at its baseline.' : `${st.label}. ${st.summary}`;
  $('#state-evidence').innerHTML = st ? st.evidence.map(q => `<p>"${esc(q.excerpt)}" <span>${esc(q.where)} [${esc(q.source)}]</span></p>`).join('') + (st.unstatedNote ? `<p>${esc(st.unstatedNote)}</p>` : '') : '<p>Custom settings: no cited state matches, so no directions are shown.</p>';
  for (const v of cv.values) {
    const row = document.querySelector(`[data-cv="${v.id}"]`), x = m.values[v.modelKey];
    if (!row || x == null) continue;
    row.querySelector('.reading').textContent = `${fmtV(v, x)} ${v.unit}`;
    row.querySelector('.status').textContent = `Model: ${statusFor(v, x)}`;
    const mk = row.querySelector('.marker'), px = posOf(v)(x);
    mk.setAttribute('x1', px); mk.setAttribute('x2', px);
    const dir = row.querySelector('.direction'), d = st?.shifts?.[v.id], a = st?.modelAssumption?.[v.id];
    // A cited direction gets the arrow; otherwise a model assumption is named as one, never as cited evidence.
    dir.textContent = !st ? '' : d ? `${DIRECTION[d]} (${st.label.toLowerCase()})`
      : a ? `No cited direction. Model assumption: ${ASSUMED[a]}` : 'No direction stated by the cited sources';
    dir.classList.toggle('quiet', !d);
  }
}
function update() { renderExplore(); renderClinical(); }

/* ---------- Start ---------- */
async function load() {
  $$('#clinical select, #clinical button').forEach(el => { el.disabled = true; });
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    if (typeof data.modelBaseline?.sao2 !== 'number' || !data.values?.some(v => v.id === 'sao2')) throw new Error('no sao2');
    cv = data;
    base = cv.modelBaseline;
    buildClinical();
  } catch (err) {
    cv = null;
    base = null;
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = `The reference file did not load (${err.message}). Reload the page to try again; the lesson and Explore freely still run on the teaching model.`;
  }
  wireExplore();
  syncState();
  update();
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
