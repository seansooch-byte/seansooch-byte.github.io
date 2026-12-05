// Lesson 35: Glycolysis, lactate and lactic acidosis. The kit (/lab/kit/kit.js) runs the page; this file holds the
// pictures, drawn with the shared art library (/lab/kit/art/), and the Clinical values and Explore freely tabs.
//
// Expected behaviour (a single lesson has no test runner: lab-check and lab-walk are its tests):
//   - Every picture is 480 wide and at most 420 tall, set in the kit's text classes, with no two labels
//     overlapping at any moment.
//   - Colour means one thing: glucose is the yellow hexagon, pyruvate the orange half-hexagon (half a glucose),
//     lactate the coral half-hexagon, oxygen the red dumbbell, bicarbonate the blue trefoil, hydrogen ions the
//     small pink circle, NAD+ the empty capsule and NADH the loaded one. Flow arrows take their molecule's
//     colour and their width from the model; kit blue is only ever a change, red a block.
//   - The cell map (steps 1, 5, 6, 8, 13 to 17 and both reference tabs) is drawn from model.js: how much pyruvate
//     enters the mitochondrion or becomes lactate, how much lactate reaches the blood, and where blood lactate
//     settles on the gauge. A change step morphs the settings first, then lets blood lactate settle, over a
//     dashed ghost of the normal arrows and gauge marker.
//   - No reference number lives in this file. The thresholds on the gauges, the pH band and the model's
//     baseline come from clinical-values.json; if it cannot load, the model runs on a stated illustrative
//     stand-in and the gauges draw no thresholds.
import { lesson } from '/lab/kit/kit.js';
import { svg, text, f, clamp, lerp, ease, span, readout, esc } from '/lab/kit/draw.js';
import { P, mix, smooth, artGhost, arrowFixed, leader, magnifier } from '/lab/kit/art/core.js';
import { cellBody, enzyme } from '/lab/kit/art/cell.js';
import { ion, glucose, atp, o2, co2, drug } from '/lab/kit/art/molecules.js';
import { rbc } from '/lab/kit/art/blood.js';
import { NORMAL, PRESETS, solve, acid, lerpSettings } from './model.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const BLUE = P.ui.blue, INK = P.ui.ink, RED = P.ui.red;

/* ---------- Glyphs (each drawn once at the origin, then moved with translate) ---------- */
const at = (g, x, y, extra = '') => `<g transform="translate(${f(x)} ${f(y)})"${extra}>${g}</g>`;
const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;
const GLU = glucose({ s: 1.4 }).svg;
const PYR = { base: mix(P.glucose.base, P.ui.amber, 0.35), line: mix(P.glucose.line, INK, 0.15) };
const LAC = { base: mix(P.mucosa.base, P.oxy.base, 0.3), line: P.mucosa.line };
// A three-carbon molecule: the lower half of glucose's ring, so two of them read as one glucose split in two.
function third(c, part, s = 1) {
  const r = 11 * s, h = 9 * s, pts = [[-r, -h / 2], [r, -h / 2], [r / 2, h / 2], [-r / 2, h / 2]];
  const d = pts => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L')} Z`;
  const lit = pts.map(([x, y]) => [x * 0.72 - 1.2 * s, y * 0.5 - 1.2 * s]);
  return `<g data-part="${part}"><path d="${d(pts)}" fill="${c.base}"/><path d="${d(lit)}" fill="${mix(c.base, P.ui.white, 0.25)}"/><path d="${d(pts)}" fill="none" stroke="${c.line}" stroke-width="1.5" stroke-linejoin="round"/></g>`;
}
const PYRG = third(PYR, 'pyruvate'), LACG = third(LAC, 'lactate');
const O2G = o2({ s: 1.3 }).svg;
const H_ION = ion('h', { s: 1.4 }).svg, HCO3 = ion('hco3', { s: 1.4 }).svg, CO2G = co2({ s: 1.2 }).svg;
// NAD+: an empty carrier; NADH: the same carrier loaded with two electrons.
function carrier(loaded, s = 1) {
  const w = 22 * s, h = 12 * s;
  const body = `<rect x="${f(-w / 2)}" y="${f(-h / 2)}" width="${f(w)}" height="${f(h)}" rx="${f(h / 2)}" fill="${loaded ? P.adenine.base : P.ui.paper}" stroke="${P.adenine.line}" stroke-width="1.6"/>`;
  const e = loaded ? [-1, 1].map(k => `<circle cx="${f(k * 4 * s)}" cy="0" r="${f(2.3 * s)}" fill="${INK}"/>`).join('') : '';
  return `<g data-part="${loaded ? 'nadh' : 'nad'}">${body}${e}</g>`;
}

/* ---------- Small helpers ---------- */
const rrect = (x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); return `M${f(x + r)} ${f(y)} H${f(x + w - r)} A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(y + r)} V${f(y + h - r)} A${f(r)} ${f(r)} 0 0 1 ${f(x + w - r)} ${f(y + h)} H${f(x + r)} A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + h - r)} V${f(y + r)} A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)} Z`; };
const ellipseD = (cx, cy, rx, ry) => `M${f(cx - rx)} ${f(cy)} A${f(rx)} ${f(ry)} 0 1 0 ${f(cx + rx)} ${f(cy)} A${f(rx)} ${f(ry)} 0 1 0 ${f(cx - rx)} ${f(cy)} Z`;
// A flow arrow: its shaft width carries the amount; the head grows a little with it so it never looks pinched.
const headFor = w => ({ l: 9 + w * 0.55, w: 4.5 + w * 0.55 });
const flow = (a, b, w, col, attrs = '') => arrowFixed(a, b, { col, w, head: headFor(w), attrs });
// The outline of a flow arrow at width w, for the dashed ghost of the normal amount.
function flowOutline(a, b, w) {
  const hd = headFor(w), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(ang), s = Math.sin(ang);
  const base = [b[0] - c * hd.l, b[1] - s * hd.l], off = (p, k) => [p[0] - s * k, p[1] + c * k];
  const pts = [off(a, w / 2), off(base, w / 2), off(base, hd.w), b, off(base, -hd.w), off(base, -w / 2), off(a, -w / 2)];
  return `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L')} Z`;
}
const along = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const wOf = amount => 2 + 8 * amount;

/* ---------- The data file: thresholds, pH band and the model's baseline ---------- */
// If clinical-values.json cannot load, the model runs on this illustrative stand-in (said so on the page) and
// the gauges draw no thresholds. Not shown as reference values.
const STAND_IN = { lactate: 1, hco3: 25, pco2: 40, pK: 6.1, solubility: 0.03 };
let cv = null, base = { ...STAND_IN };
const valueOf = id => cv?.values.find(v => v.id === id) || null;
const thresholds = () => ['lactateHyper', 'lactateAcidosis'].map(valueOf).filter(Boolean).map(v => ({ id: v.id, v: v.typical }));
const phBand = () => { const v = valueOf('ph'); return v ? [v.low, v.high] : null; };
const num = (x, d = 1) => (+x).toFixed(d).replace(/\.0+$/, '');

/* ---------- The cell map ---------- */
// A tissue cell (left) with its nucleus and one mitochondrion, the capillary under it, the liver at its end,
// and a blood lactate gauge along the bottom.
const MAP_H = 418;
const M = {
  glu: [64, 180], pyr: [146, 180], lac: [240, 236],
  // PDH sits inside the matrix: pyruvate crosses the membranes first, then the enzyme converts it
  mito: { cx: 262, cy: 170, rx: 58, ry: 28 }, pdh: [232, 172],
  cap: { x: 12, y: 300, w: 400, h: 30 }, liver: [432, 294],
  gauge: { x0: 150, x1: 456, y: 386, max: 8 },
};
M.glyArrow = [[M.glu[0] + 15, 180], [M.pyr[0] - 14, 180]];
M.mitoArrow = [[M.pyr[0] + 13, 177], [M.pdh[0] - 13, 174]];
M.lacArrow = [[M.pyr[0] + 10, 192], [M.lac[0] - 14, 230]];
M.exitArrow = [[M.lac[0] + 10, 246], [292, 298]];
M.entry = [[M.glu[0], 298], [M.glu[0], 196]];
// the first to stay and the last to go is the one the label points at
M.o2 = [[298, 126], [262, 120], [226, 124]];
let CELL = '';
function cellArt() {
  if (!CELL) CELL = cellBody({ shape: 'round', w: 316, h: 200, x: 170, y: 178, membrane: 'band', organelles: false, nucleus: { r: 17, dx: -70, dy: -66 }, parts: { cell: 'cytoplasm' }, key: 'map' }).svg;
  return CELL;
}
// The mitochondrion: outer membrane, matrix, a few cristae, and the Krebs cycle as a small loop.
function mitoArt({ cx, cy, rx, ry }) {
  // cristae on the right, clear of the enzyme in the left of the matrix and of the Krebs loop
  const folds = [0.56, 0.8].map((k, i) => {
    const x = cx + k * rx, ye = (ry - 4) * Math.sqrt(1 - (k * rx / (rx - 4)) ** 2), top = i === 0;
    return top ? `M${f(x)} ${f(cy - ye)} L${f(x)} ${f(cy + ye * 0.2)}` : `M${f(x)} ${f(cy + ye)} L${f(x)} ${f(cy - ye * 0.2)}`;
  }).join(' ');
  const kx = cx + 10, r = 11, a0 = -0.3, a1 = 4.9;
  const arc = `M${f(kx + r * Math.cos(a0))} ${f(cy + r * Math.sin(a0))} A${r} ${r} 0 1 1 ${f(kx + r * Math.cos(a1))} ${f(cy + r * Math.sin(a1))}`;
  const tip = [kx + r * Math.cos(a1), cy + r * Math.sin(a1)], tng = a1 + Math.PI / 2;
  const head = `M${f(tip[0] + 5 * Math.cos(tng))} ${f(tip[1] + 5 * Math.sin(tng))} L${f(tip[0] - 4 * Math.cos(tng + 0.9))} ${f(tip[1] - 4 * Math.sin(tng + 0.9))} L${f(tip[0] - 4 * Math.cos(tng - 0.9))} ${f(tip[1] - 4 * Math.sin(tng - 0.9))} Z`;
  return `<g data-part="mito"><path d="${ellipseD(cx, cy, rx, ry)}" fill="${P.mito.hi}" stroke="${P.mito.line}" stroke-width="1.75"/><path d="${ellipseD(cx, cy, rx - 4, ry - 4)}" fill="${P.mito.base}" stroke="${P.mito.lo}" stroke-width="1.1"/>`
    + `<path class="ax-d2" d="${folds}" fill="none" stroke="${P.mito.lo}" stroke-width="3" stroke-linecap="round"/>`
    + `<path d="${arc}" fill="none" stroke="${P.mito.line}" stroke-width="2"/><path d="${head}" fill="${P.mito.line}"/></g>`;
}
const LIVER_PTS = [[-44, 6], [-34, -10], [-12, -24], [16, -32], [38, -28], [46, -10], [42, 10], [26, 26], [2, 30], [-22, 22]];
function liverArt(cx, cy, s, health = 1) {
  const map = k => ([x, y]) => [cx + x * s * k, cy + y * s * k];
  const d = smooth(LIVER_PTS.map(map(1)), { closed: true });
  const hi = smooth(LIVER_PTS.map(([x, y]) => [cx + (x * 0.6 - 9) * s, cy + (y * 0.5 - 7) * s]), { closed: true });
  // a liver that clears less is drawn paler, its own tissue showing through less
  const op = 0.4 + 0.6 * clamp(health, 0, 1);
  return `<g data-part="liver"><path d="${d}" fill="${P.ui.paper}"/><path d="${d}" fill="${P.liver.base}" fill-opacity="${f(op)}"/><path d="${hi}" fill="${P.liver.hi}" fill-opacity="${f(0.5 * op)}"/><path d="${d}" fill="none" stroke="${P.liver.line}" stroke-width="1.75"/></g>`;
}
function capillaryArt({ x, y, w, h }) {
  return `<g data-part="plasma"><path d="${rrect(x, y, w, h, h / 2)}" fill="${P.plasma.base}" stroke="${P.capillary.line}" stroke-width="4.5"/><path d="${rrect(x, y, w, h, h / 2)}" fill="none" stroke="${P.capillary.base}" stroke-width="2.2"/></g>`;
}
// Lactate in the blood: as many glyphs as the level, spread over two lanes, drifting toward the liver.
const LANES = (() => { const out = []; for (let i = 0; i < 16; i++) for (const row of [0, 1]) out.push({ x: 26 + i * 22 + row * 11, row }); return out.sort((a, b) => ((a.x * 7 + a.row * 13) % 17) - ((b.x * 7 + b.row * 13) % 17)); })();
function bloodLactate(L, phase = 0, fromX = 26) {
  const n = clamp(Math.round(2.5 * L), 0, LANES.length), { y } = M.cap;
  let s = '';
  for (const p of LANES.slice(0, n)) {
    let x = p.x + phase * 22;
    if (x > 368) x -= 352;
    if (x < fromX) continue;
    s += at(LACG, x, y + 9 + p.row * 12);
  }
  return s;
}
// The blood lactate gauge: thresholds from the data file, a dashed ghost of the normal level, the model's level.
const gx = v => M.gauge.x0 + clamp(v, 0, M.gauge.max) / M.gauge.max * (M.gauge.x1 - M.gauge.x0);
function gaugeArt(L, ghostL = null) {
  const { x0, x1, y } = M.gauge;
  let s = `<g data-part="gauge">${text(16, y + 6, 'blood lactate', 'sm b', 'start')}<path d="M${x0} ${y} H${x1}" stroke="${P.ui.rule}" stroke-width="8" stroke-linecap="round"/>`;
  for (const th of thresholds()) s += `<path d="M${f(gx(th.v))} ${y - 11} V${y + 11}" stroke="${INK}" stroke-width="2"/>${text(gx(th.v), y + 28, num(th.v), 'xs muted')}`;
  s += text(x1, y + 28, 'mmol/L', 'xs muted', 'end') + '</g>';
  const x = gx(L);
  if (ghostL != null) {
    const g0 = gx(ghostL);
    s += artGhost(`M${f(g0)} ${y - 15} V${y + 15}`);
    if (Math.abs(x - g0) > 16) s += arrowFixed([g0 + 4, y], [x - 4, y], { col: BLUE, w: 4, head: { l: 10, w: 6 } });
  }
  s += `<path d="M${f(x)} ${y - 15} V${y + 15}" stroke="${BLUE}" stroke-width="4" stroke-linecap="round"/>`;
  s += text(x > x1 - 40 ? x - 8 : x + 8, y - 14, (+L).toFixed(1), 'xs b blue', x > x1 - 40 ? 'end' : 'start');
  return s;
}
// What is drawn at each stage of the lesson: the map is built up as the steps introduce its parts.
const STAGES = { glucose: 1, mito: 2, lactate: 3, blood: 4, change: 5 };
// fr: a solved model frame (lactate may be a display value that lags the settings); opts: { stage, ghost,
// words, wordsOp, phase, moving }.
function mapPicture(fr, { stage = 'change', ghost = null, words = [], wordsOp = 1, phase = 0 } = {}) {
  const S = STAGES[stage];
  let b = cellArt();
  b += mitoArt(M.mito);
  const pdhPart = S >= 2 ? enzyme({ x: M.pdh[0], y: M.pdh[1], s: 0.42, parts: { enzyme: 'pdh' }, key: 'pdh' }).svg : '';
  b += pdhPart;
  // oxygen above the mitochondrion: as many as the supply allows
  // a slowed enzyme: a red cross over it, stronger the slower it runs
  if (S >= 2 && fr.pdh < 0.97) {
    const k = clamp((1 - fr.pdh) / 0.6, 0, 1), [x, y] = M.pdh;
    b += `<g ${fade(k)}><path d="M${x - 9} ${y - 9} L${x + 9} ${y + 9} M${x + 9} ${y - 9} L${x - 9} ${y + 9}" stroke="${RED}" stroke-width="3.5" stroke-linecap="round"/></g>`;
  }
  if (S >= 2) M.o2.forEach(([x, y], i) => { const op = clamp(fr.oxygen * 3 - i, 0, 1); if (op > 0.02) b += at(O2G, x, y, ` data-part="oxygen" ${fade(op)}`); });
  b += capillaryArt(M.cap);
  if (S >= 4) b += liverArt(M.liver[0], M.liver[1], 0.85, fr.k);
  if (S >= 4 && (+fr.metformin || 0) > 0.01) b += `<g ${fade(+fr.metformin)}>${drug({ family: 'bulky', x: M.liver[0] + 4, y: M.liver[1] - 2, s: 1.1 }).svg}</g>`;
  // glucose: in the blood, crossing into the cell, and inside it
  b += `<g data-part="glucose">${flow(...M.entry, 3, P.glucose.line)}</g>`;
  if (S === 1) {
    [[120, 315], [200, 315], [280, 315], [360, 315]].forEach(([x, y]) => { b += at(GLU, ((x - 26 + phase * 80) % 352) + 26, y); });
    const k = (phase * 1.6) % 1;
    b += at(GLU, M.glu[0], lerp(300, 180, ease.inOut(k)), ` ${fade(Math.min(1, (1 - k) * 6))}`);
  }
  b += at(GLU, ...M.glu);
  // glycolysis, and what becomes of pyruvate
  if (S >= 2) {
    const g = ghost;
    const wG = wOf(fr.G * 0.85), wM = wOf(fr.toMito), wL = wOf(fr.toLac), wE = wOf(fr.made);
    if (g) {
      // a ghost only for the arrows this stage draws
      const gh = [[M.glyArrow, wOf(g.G * 0.85), wG], [M.mitoArrow, wOf(g.toMito), wM], ...(S >= 3 ? [[M.lacArrow, wOf(g.toLac), wL]] : []), ...(S >= 4 ? [[M.exitArrow, wOf(g.made), wE]] : [])];
      b += `<g data-ghost="normal">${gh.filter(([, w0, w]) => Math.abs(w - w0) > 1.2).map(([[a, z], w0]) => artGhost(flowOutline(a, z, w0))).join('')}</g>`;
    }
    b += `<g data-part="glycolysis">${flow(...M.glyArrow, wG, P.glucose.line)}</g>`;
    b += at(PYRG, ...M.pyr);
    b += flow(...M.mitoArrow, wM, PYR.line);
    if (phase && S === 2) { const k = (phase * 2) % 1; b += at(PYRG, ...along(M.mitoArrow[0], M.mitoArrow[1], k), ` ${fade(1 - k * k)}`); }
    if (S >= 3) {
      b += `<g data-part="anaerobic">${flow(...M.lacArrow, wL, LAC.line)}</g>`;
      b += at(LACG, ...M.lac);
    }
    if (S >= 4) {
      b += flow(...M.exitArrow, wE, LAC.line);
      b += bloodLactate(fr.lactate, phase);
      b += flow([372, 315], [402, 315], 3, LAC.line);
    }
  }
  // labels
  b += text(30, 156, 'glucose', 'xs b', 'start');
  b += text(74, 292, 'blood', 'xs b', 'start');
  if (S >= 2) {
    b += text(74, 208, 'glycolysis', 'xs', 'start');
    b += text(124, 156, 'pyruvate', 'xs b', 'start');
    b += text(336, 120, 'oxygen', 'xs b', 'start') + leader([330, 114], [M.o2[0][0] + 10, M.o2[0][1]]);
    b += text(336, 154, 'mitochondrion', 'xs b', 'start') + leader([330, 148], [M.mito.cx + M.mito.rx - 14, M.mito.cy - 8]);
    b += text(336, 216, 'PDH', 'xs b', 'start') + leader([330, 210], [M.pdh[0] + 4, M.pdh[1] + 8]);
  }
  if (S >= 3) b += text(M.lac[0] - 16, 264, 'lactate', 'xs b', 'end');
  if (S >= 4) {
    b += text(M.liver[0], 246, 'liver', 'xs b');
    b += gaugeArt(fr.lactate, ghost ? ghost.lactate : null);
  }
  words.forEach(([w, cls], i) => { b += `<g ${fade(wordsOp)}>${text(16, 24 + i * 24, w, cls, 'start')}</g>`; });
  return b;
}

/* ---------- Glycolysis splits glucose in two (step 2) ---------- */
function splitPicture(t) {
  // the glucose dims as its two halves leave it, but stays, so the picture still reads "this became those"
  const e = ease.inOut(span(t, 0.2, 0.7)), g = 1 - 0.6 * span(t, 0.2, 0.45);
  let b = `<g ${fade(g)}>${glucose({ x: 240, y: 112, s: 3 }).svg}</g>`;
  b += text(240, 40, 'one glucose: 6 carbons', 'sm b');
  const ends = [[136, 226], [344, 226]];
  ends.forEach(([x, y], i) => {
    const sx = 240 + (i ? 14 : -14), p = [lerp(sx, x, e), lerp(122, y, e)];
    b += `<g ${fade(span(t, 0.18, 0.3))}>${at(third(PYR, 'pyruvate', lerp(1.4, 2.4, e)), ...p)}</g>`;
  });
  b += `<g data-part="glycolysis" ${fade(span(t, 0.1, 0.3))}>${flow([214, 152], [162, 198], 4, P.glucose.line)}${flow([266, 152], [318, 198], 4, P.glucose.line)}${text(240, 200, 'glycolysis', 'sm b')}</g>`;
  b += `<g ${fade(span(t, 0.62, 0.85))}>${text(240, 278, 'two pyruvate: 3 carbons each', 'sm b')}</g>`;
  b += text(240, 304, 'in the cytoplasm; no oxygen needed', 'xs muted');
  return b;
}

/* ---------- The payoff: 2 ATP spent, 4 made (step 3) ---------- */
const ATPG = atp({ s: 1.2 }).svg;
function atpPicture(t) {
  let b = at(GLU, 240, 66) + flow([240, 84], [240, 214], 6, P.glucose.line) + at(PYRG, 222, 236) + at(PYRG, 258, 236);
  b += text(240, 34, 'one glucose', 'xs b') + text(240, 270, 'two pyruvate', 'xs b');
  b += text(88, 74, '2 ATP spent', 'sm b');
  [130, 178].forEach((y, i) => { const k = ease.inOut(span(t, 0.08 + i * 0.08, 0.32 + i * 0.08)); b += at(ATPG, lerp(88, 232, k), lerp(y, 110 + i * 14, k), ` ${fade(1 - span(t, 0.3 + i * 0.08, 0.4 + i * 0.08))}`); });
  b += text(392, 74, '4 ATP made', 'sm b');
  [110, 152, 194, 236].forEach((y, i) => { const k = ease.out(span(t, 0.42 + i * 0.07, 0.62 + i * 0.07)); b += at(ATPG, lerp(250, 392, k), lerp(170, y, k), ` ${fade(span(t, 0.42 + i * 0.07, 0.48 + i * 0.07))}`); });
  b += `<g ${fade(span(t, 0.82, 0.95))}>${text(240, 316, 'net gain: 2 ATP per glucose', 'sm b')}</g>`;
  return b;
}

/* ---------- NAD+ runs out unless it is handed back (step 4) ---------- */
const NAD_L = [[96, 176], [156, 176], [96, 216], [156, 216], [96, 256], [156, 256]];
const NAD_R = [[324, 176], [384, 176], [324, 216], [384, 216], [324, 256], [384, 256]];
function nadPicture(t) {
  let b = at(GLU, 96, 84) + flow([116, 84], [356, 84], 5, P.glucose.line) + at(PYRG, 374, 84) + at(PYRG, 410, 84);
  b += text(236, 70, 'glycolysis', 'xs b');
  b += text(126, 140, 'NAD+: empty', 'xs b') + text(354, 140, 'NADH: loaded', 'xs b');
  NAD_L.forEach(([x, y], i) => {
    const turn = Math.floor(i / 2), k = ease.inOut(span(t, 0.1 + turn * 0.26, 0.32 + turn * 0.26)), [x1, y1] = NAD_R[i];
    // over the arrow and back down: a quadratic path through (240, 112)
    const u = 1 - k, px = u * u * x + 2 * u * k * 240 + k * k * x1, py = u * u * y + 2 * u * k * 104 + k * k * y1;
    b += at(carrier(k > 0.5, 1.5), px, py);
  });
  b += `<g ${fade(span(t, 0.9, 0.97))}>${text(240, 316, 'no NAD+ left: glycolysis stalls', 'sm b red')}</g>`;
  return b;
}

/* ---------- Red blood cells: no mitochondria, so always lactate (step 7) ---------- */
function redcellPicture(t) {
  let b = rbc({ x: 82, y: 170, r: 7, s: 7 }).svg;
  b += text(82, 246, 'red blood cell', 'sm b');
  const chain = [[262, 150], [330, 150], [398, 150]];
  // one molecule travels the chain: glucose, then pyruvate, then lactate, which leaves the cell to the right
  const k = t % 1, leg = Math.min(2, Math.floor(k * 3)), u = ease.inOut(k * 3 - leg), y = 100;
  const traveller = [at(GLU, lerp(262, 318, u), y), at(PYRG, lerp(330, 386, u), y), at(LACG, lerp(398, 470, u), y)][leg];
  const body = at(GLU, ...chain[0]) + flow([278, 150], [314, 150], 4, P.glucose.line) + at(PYRG, ...chain[1]) + `<g data-part="anaerobic">${flow([344, 150], [382, 150], 6, LAC.line)}</g>` + at(LACG, ...chain[2])
    + `<g ${fade(Math.min(1, (1 - k) * 12, k * 12))}>${traveller}</g>`
    + text(262, 134, 'glucose', 'xs b on-white') + text(330, 186, 'pyruvate', 'xs b on-white') + text(398, 134, 'lactate', 'xs b on-white')
    + text(330, 236, 'no mitochondria', 'sm b red on-white');
  b += magnifier({ from: { x: 98, y: 162, r: 20 }, to: { x: 330, y: 170, r: 132 }, body }).svg;
  return b;
}

/* ---------- The Cori cycle (step 9) ---------- */
function muscleArt(x, y, w, h) {
  let s = `<path d="${rrect(x, y, w, h, 16)}" fill="${P.skeletal.base}"/><path d="${rrect(x + 6, y + 6, w * 0.55, h - 12, 12)}" fill="${P.skeletal.hi}" fill-opacity=".45"/>`;
  for (let k = 1; k < 9; k++) s += `<path class="ax-d2" d="M${f(x + 8)} ${f(y + k * h / 9)} H${f(x + w - 8)}" stroke="${P.skeletal.lo}" stroke-opacity=".35" stroke-width="1"/>`;
  return `<g data-part="muscle">${s}<path d="${rrect(x, y, w, h, 16)}" fill="none" stroke="${P.skeletal.line}" stroke-width="1.75"/></g>`;
}
function coriPicture(t) {
  let b = '';
  // two vessels run from the muscle's side into the liver's left lobe: lactate out along the top, glucose back below
  const top = { x: 132, y: 163, w: 244, h: 26 }, bot = { x: 132, y: 219, w: 244, h: 26 };
  b += `<g data-part="cori">${capillaryArt(top).replace('data-part="plasma"', '')}${capillaryArt(bot).replace('data-part="plasma"', '')}</g>`;
  for (let i = 0; i < 4; i++) {
    const k = (t + i / 4) % 1, op = ` ${fade(Math.min(1, k * 8, (1 - k) * 8))}`;
    b += at(LACG, lerp(160, 300, k), 176, op);
    b += at(GLU, lerp(318, 196, k), 232, op);
  }
  b += muscleArt(24, 104, 116, 196);
  b += liverArt(394, 204, 1.6);
  b += `<g data-part="cori">${flow([306, 176], [356, 176], 4, LAC.line)}${flow([188, 232], [146, 232], 4, P.glucose.line)}</g>`;
  b += flow([82, 268], [82, 140], 5, INK);
  b += flow([408, 172], [408, 236], 5, P.ui.white);
  b += text(82, 86, 'working muscle', 'sm b') + text(400, 130, 'liver', 'sm b');
  b += text(247, 152, 'lactate', 'xs b') + text(247, 272, 'glucose', 'xs b');
  b += text(82, 328, 'glucose to lactate', 'xs muted') + text(396, 290, 'lactate to glucose', 'xs muted');
  return b;
}

/* ---------- Blood lactate as a sink: tap and drain (step 10) ---------- */
const SINK = { L: 140, R: 340, top: 120, bottom: 320, steady: 196 };
const SINK_POOL = (() => { const out = []; for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) out.push({ x: SINK.L + 22 + c * 26 + (r % 2) * 10, y: SINK.bottom - 14 - r * 26 }); return out; })();
function balancePicture(t) {
  const { L, R, top, bottom, steady } = SINK;
  const fill = 1 - Math.exp(-4.2 * span(t, 0.05, 1)), level = lerp(bottom, steady, fill / (1 - Math.exp(-4.2)));
  let b = `<rect x="${L}" y="${f(level)}" width="${R - L}" height="${f(bottom - level)}" fill="${P.plasma.base}"/>`;
  for (const p of SINK_POOL) if (p.y > level + 8) b += at(LACG, p.x, p.y);
  b += `<path d="M${L} ${top} V${bottom} H${R} V${top}" fill="none" stroke="${INK}" stroke-width="3"/>`;
  // the tap: production, a steady stream
  b += `<g data-part="made"><path d="M40 82 H196" stroke="${LAC.line}" stroke-width="8" stroke-linecap="round"/>${flow([196, 82], [196, 140], 8, LAC.line)}</g>`;
  b += text(40, 66, 'made by cells', 'xs b', 'start');
  // the drain: clearance, faster the fuller the sink
  const k = (bottom - level) / (bottom - steady);
  b += `<g data-part="cleared">${flow([R, bottom - 12], [452, bottom - 12], 1.5 + 6.5 * k, LAC.line)}</g>`;
  b += text(352, bottom - 50, 'cleared', 'xs b', 'start') + text(352, bottom - 30, 'by the liver', 'xs b', 'start');
  b += `<g ${fade(span(t, 0.75, 0.92))}>${artGhost(`M${L} ${steady} H${R}`)}${text(R + 8, steady + 6, 'holds: in = out', 'xs b', 'start')}</g>`;
  b += text((L + R) / 2, bottom + 34, 'level: blood lactate', 'xs b');
  return b;
}

/* ---------- Lactic acid uses up bicarbonate (step 11) ---------- */
const ACID_Y = [96, 146, 196, 246];
function phGauge(pH, x = 432, y0 = 80, y1 = 280) {
  const lo = 7.0, hi = 7.6, py = v => y1 - clamp((v - lo) / (hi - lo), 0, 1) * (y1 - y0);
  let s = `<g data-part="ph">${text(x, y0 - 18, 'pH', 'sm b')}<path d="M${x} ${y0} V${y1}" stroke="${P.ui.rule}" stroke-width="10" stroke-linecap="round"/>`;
  const band = phBand();
  if (band) s += `<rect x="${x - 7}" y="${f(py(band[1]))}" width="14" height="${f(py(band[0]) - py(band[1]))}" fill="${P.ui.blueWash}" stroke="${INK}" stroke-width="1.2"/>`;
  s += `<path d="M${x - 14} ${f(py(pH))} H${x + 14}" stroke="${BLUE}" stroke-width="4" stroke-linecap="round"/>${text(x - 20, py(pH) + 6, num(pH, 2), 'xs b blue', 'end')}</g>`;
  return s;
}
function acidPicture(t) {
  let b = text(70, 62, 'lactic acid', 'xs b') + text(256, 62, 'bicarbonate', 'xs b');
  ACID_Y.forEach((y, i) => {
    const k = ease.inOut(span(t, 0.08 + i * 0.16, 0.3 + i * 0.16)), used = span(t, 0.28 + i * 0.16, 0.36 + i * 0.16);
    b += at(LACG, 60, y);
    b += at(H_ION, lerp(84, 234, k), y, ` data-part="h" ${fade(1 - used)}`);
    b += `<g data-part="bicarbonate" ${fade(1 - used)}>${at(HCO3, 250, y)}</g>`;
    const up = ease.out(span(t, 0.32 + i * 0.16, 0.6 + i * 0.16));
    b += at(CO2G, 250 + up * 20, y - up * 22, ` ${fade(used * (1 - span(t, 0.55 + i * 0.16, 0.66 + i * 0.16)))}`);
  });
  ACID_Y.forEach(y => { b += `<g data-part="bicarbonate">${at(HCO3, 318, y)}</g>`; });
  const L = lerp(base.lactate, 6, ease.inOut(span(t, 0.08, 0.92)));
  b += phGauge(acid(base, L).pH);
  b += `<g ${fade(span(t, 0.8, 0.95))}>${text(200, 314, 'bicarbonate used up: pH falls', 'sm b')}</g>`;
  return { b, L };
}

/* ---------- Hyperlactatemia and lactic acidosis (step 12) ---------- */
function thresholdPicture(L) {
  const x0 = 40, x1 = 440, y = 126, lx = v => x0 + clamp(v, 0, 8) / 8 * (x1 - x0);
  let b = text(x0, 26, 'blood lactate, mmol/L', 'sm b', 'start');
  b += `<path d="M${x0} ${y} H${x1}" stroke="${P.ui.rule}" stroke-width="12" stroke-linecap="round"/>`;
  // only the scale's ends: the threshold numbers come from the data file, on their own lines below
  [0, 8].forEach(v => { b += text(lx(v), y + 32, String(v), 'xs muted'); });
  const th = Object.fromEntries(thresholds().map(x => [x.id, x.v]));
  if (th.lactateHyper != null) b += `<g data-part="hyper"><path d="M${f(lx(th.lactateHyper))} 70 V${y + 12}" stroke="${INK}" stroke-width="2"/>${text(lx(th.lactateHyper) + 6, 64, `above ${num(th.lactateHyper)}: hyperlactatemia`, 'xs b', 'start')}</g>`;
  if (th.lactateAcidosis != null) b += `<g data-part="acidosis"><path d="M${f(lx(th.lactateAcidosis))} 96 V${y + 12}" stroke="${RED}" stroke-width="2"/>${text(lx(th.lactateAcidosis) + 6, 90, `above ${num(th.lactateAcidosis)}: lactic acidosis`, 'xs b red', 'start')}</g>`;
  b += `<path d="M${f(lx(L))} ${y - 16} V${y + 16}" stroke="${BLUE}" stroke-width="4" stroke-linecap="round"/>${text(lx(L), y + 58, `model ${(+L).toFixed(1)}`, 'xs b blue')}`;
  // pH below
  const { pH, hco3 } = acid(base, L), p0 = 40, p1 = 440, py = 262, px = v => p0 + clamp((v - 7.0) / 0.6, 0, 1) * (p1 - p0);
  b += `<g data-part="ph">${text(p0, 222, 'blood pH', 'sm b', 'start')}<path d="M${p0} ${py} H${p1}" stroke="${P.ui.rule}" stroke-width="12" stroke-linecap="round"/>`;
  const band = phBand();
  if (band) b += `<rect x="${f(px(band[0]))}" y="${py - 6}" width="${f(px(band[1]) - px(band[0]))}" height="12" fill="${P.ui.blueWash}" stroke="${INK}" stroke-width="1.2"/>${text(px(band[0]) - 4, py + 32, num(band[0], 2), 'xs muted', 'end')}${text(px(band[1]) + 4, py + 32, num(band[1], 2), 'xs muted', 'start')}`;
  b += `<path d="M${f(px(pH))} ${py - 16} V${py + 16}" stroke="${BLUE}" stroke-width="4" stroke-linecap="round"/>${text(px(pH), py - 22, `model ${num(pH, 2)}`, 'xs b blue')}</g>`;
  return { b, pH, hco3 };
}
const levelWords = L => {
  const th = Object.fromEntries(thresholds().map(x => [x.id, x.v]));
  if (th.lactateAcidosis != null && L > th.lactateAcidosis) return 'above the lactic acidosis threshold';
  if (th.lactateHyper != null && L > th.lactateHyper) return 'above the hyperlactatemia threshold';
  return th.lactateHyper != null ? 'below both thresholds' : 'thresholds not loaded';
};

/* ---------- What changes it (steps 13 to 17) ---------- */
const CH = {
  anaerobic: { title: 'A hard sprint', stage: 'demand outruns oxygen', words: [['↑ the extra pyruvate becomes lactate', 'sm b blue'], ['model: blood lactate passes the lactic acidosis line', 'xs b']] },
  pdh: { title: 'A pyruvate dehydrogenase block, in the teaching model', stage: 'the enzyme slows', words: [['↓ PDH slowed: more pyruvate to lactate', 'sm b blue'], ['model: oxygen is there, yet lactate rises', 'xs b']] },
  shock: { title: 'Shock', stage: 'less oxygen arrives', words: [['↓ less oxygen: more pyruvate to lactate', 'sm b blue'], ['model: blood lactate passes the lactic acidosis line', 'xs b']] },
  liver: { title: 'Impaired hepatic clearance', stage: 'the liver slows', words: [['↓ the liver clears lactate slowly', 'sm b blue'], ['model: lactate settles above the hyperlactatemia line', 'xs b']] },
  metformin: { title: 'Metformin when lactate cannot be cleared', stage: 'metformin on a slow liver', words: [['↓ clears even less, makes a little more', 'sm b blue'], ['metformin (purple): lactate passes both lines', 'xs b']] },
};
const pctOf = x => `${Math.round(x * 100)}%`;
function compareRows(fr, nf) {
  const dir = (v, v0, tol) => v > v0 + tol ? 'up' : v < v0 - tol ? 'down' : 'same';
  return [
    ['Pyruvate to lactate', dir(fr.lacShare, nf.lacShare, 0.005), pctOf(fr.lacShare)],
    ['Blood lactate', dir(fr.lactate, nf.lactate, 0.05), `${num(fr.lactate, 1)} mmol/L`],
    ['Bicarbonate', dir(fr.hco3, nf.hco3, 0.05), `${num(fr.hco3, 1)} mM`],
    ['pH', dir(fr.pH, nf.pH, 0.004), num(fr.pH, 2)],
  ];
}
const describe = fr => `about ${pctOf(fr.lacShare)} of pyruvate becomes lactate; blood lactate ${num(fr.lactate, 1)} mmol/L (${levelWords(fr.lactate)}); bicarbonate ${num(fr.hco3, 1)} mM; pH ${num(fr.pH, 2)}`;
// Settings morph first (0.08 to 0.45); then blood lactate climbs to where clearing matches making (0.5 to 0.92).
function changeFrame(kind, t) {
  const nf = solve(base, NORMAL), fin = solve(base, PRESETS[kind]);
  const s = lerpSettings(NORMAL, PRESETS[kind], ease.inOut(span(t, 0.08, 0.45)));
  const fr = solve(base, s), L = lerp(nf.lactate, fin.lactate, ease.inOut(span(t, 0.5, 0.92)));
  return { nf, fin, fr: { ...fr, lactate: L, ...acid(base, L) } };
}
function changeScene(kind) {
  const c = CH[kind];
  return {
    duration: 4400,
    stages: [[0, 'normal'], [0.08, c.stage], [0.5, 'blood lactate settles']],
    render(t) {
      const { nf, fin, fr } = changeFrame(kind, t);
      const label = `${c.title}, drawn over a dashed ghost of the normal arrows and gauge marker: a tissue cell turning glucose into pyruvate, which enters the mitochondrion or becomes lactate; lactate leaves in the blood for the liver. At the end, ${describe(fin)}.`;
      return { svg: svg(label, mapPicture(fr, { ghost: nf, words: c.words, wordsOp: span(t, 0.45, 0.75), phase: t }), { h: MAP_H }), readout: readout(compareRows(fr, nf)) };
    },
  };
}

/* ---------- Scenes, one per step kind ---------- */
const NF = () => solve(base, NORMAL);
// Steps 1 and 5 have no words across the top: lift the map into the space they would take.
const raise = body => `<g transform="translate(0 -64)">${body}</g>`;
const scenes = {
  glucose: { duration: 3200, loop: true, rest: 0.25, render: t => svg('A tissue cell with its nucleus and one mitochondrion, over a capillary carrying glucose, the yellow hexagons. One glucose crosses the cell membrane into the cytoplasm, where another already sits.', mapPicture(NF(), { stage: 'glucose', phase: t, words: [['glucose: from the blood into the cell', 'sm b']] }), { h: 340 }) },
  split: { duration: 3400, render: t => svg('One large glucose hexagon, six carbons, splits along two arrows labelled glycolysis into two orange half-hexagons: two pyruvate of three carbons each, made in the cytoplasm without oxygen.', splitPicture(t), { h: 312 }) },
  atp: { duration: 4200, render: t => svg('Glucose becomes two pyruvate down a central arrow. Two ATP molecules on the left are spent to start it; four ATP molecules come out on the right. Net gain: two ATP per glucose.', atpPicture(t), { h: 326 }) },
  nad: { duration: 5200, render: t => svg('Glucose becomes pyruvate along the top. Below, six empty NAD+ carriers move across in pairs, one pair per glucose, and become loaded NADH carriers, until no NAD+ is left and glycolysis stalls.', nadPicture(t), { h: 326 }) },
  mito: { duration: 3200, loop: true, rest: 0.2, render: t => svg('The tissue cell: glucose becomes pyruvate by glycolysis, and a thick arrow carries most pyruvate into the mitochondrion, where the enzyme pyruvate dehydrogenase, PDH, inside it converts it and a small loop stands for the Krebs cycle. Oxygen molecules sit by the mitochondrion.', raise(mapPicture(NF(), { stage: 'mito', phase: t })), { h: 276 }) },
  lactate: {
    duration: 3800,
    stages: [[0, 'oxygen supplied'], [0.15, 'oxygen runs short']],
    render(t) {
      const e = ease.inOut(span(t, 0.15, 0.7)), fr = solve(base, lerpSettings(NORMAL, PRESETS.noOxygen, e));
      const words = [['↓ little oxygen: pyruvate becomes lactate', 'sm b blue'], ['that step hands NAD+ back to glycolysis', 'xs b']];
      return svg('The tissue cell as oxygen runs short: the oxygen molecules fade, the arrow of pyruvate into the mitochondrion thins, and the arrow from pyruvate to coral lactate, anaerobic glycolysis, thickens, drawn over dashed outlines of the normal arrows.', mapPicture(fr, { stage: 'lactate', ghost: NF(), words, wordsOp: span(t, 0.5, 0.8) }), { h: 340 });
    },
  },
  redcell: { duration: 3200, loop: true, rest: 0.4, render: t => svg('A red blood cell, with a lens showing inside it: glucose becomes pyruvate and every pyruvate becomes lactate, because the cell has no mitochondria. Lactate leaves the cell.', redcellPicture(t), { h: 332 }) },
  blood: { duration: 3600, loop: true, rest: 0.3, render: t => svg('The tissue cell sends a thin stream of lactate into the capillary, where coral lactate molecules drift toward the liver. The gauge along the bottom shows blood lactate, low at rest, with ticks at the two thresholds.', mapPicture(NF(), { stage: 'blood', phase: t }), { h: MAP_H }) },
  cori: { duration: 4000, loop: true, rest: 0.3, render: t => svg('The Cori cycle: a working muscle on the left turns glucose into lactate; lactate travels in the upper vessel to the liver on the right, which turns it back into glucose; glucose returns in the lower vessel to the muscle.', coriPicture(t), { h: 340 }) },
  balance: { duration: 4400, render: t => svg('A sink stands for blood lactate. A steady stream pours in from the top left, made by cells; a drain at the bottom right, cleared by the liver, runs faster as the sink fills. The level rises, then holds where in equals out.', balancePicture(t), { h: 364 }) },
  acid: {
    duration: 4600,
    render(t) {
      const { b, L } = acidPicture(t), { pH } = acid(base, L);
      return { svg: svg('Four lactic acids each let go of a pink hydrogen ion, which crosses to a blue bicarbonate; each pair becomes carbon dioxide and the bicarbonate is gone. Four bicarbonates remain. A pH bar on the right falls from inside its normal band to below it.', b, { h: 326 }), readout: readout([['Bicarbonate', 'down', 'used up'], ['pH', pH < solve(base, NORMAL).pH - 0.004 ? 'down' : 'same', num(pH, 2)]], 'In the picture') };
    },
  },
  thresholds: {
    duration: 5200,
    stages: [[0, 'at rest'], [0.1, 'past the first line'], [0.55, 'past the second']],
    render(t) {
      const L = t < 0.5 ? lerp(base.lactate, 3, ease.inOut(span(t, 0.1, 0.4))) : lerp(3, 6, ease.inOut(span(t, 0.55, 0.85)));
      const { b, pH, hco3 } = thresholdPicture(L);
      const th = Object.fromEntries(thresholds().map(x => [x.id, x.v]));
      const lines = th.lactateHyper != null ? ` with a black line at ${num(th.lactateHyper)}, hyperlactatemia, and a red line at ${num(th.lactateAcidosis)}, lactic acidosis, both from the cited source` : ' (the cited thresholds did not load)';
      return { svg: svg(`A blood lactate bar from 0 to 8 mmol/L${lines}. The model marker rises past the first line with the pH marker below still inside its normal band, then past the second, where pH falls below the band.`, b, { h: 318 }), readout: readout([['Blood lactate', '', `${(+L).toFixed(1)} mmol/L, ${levelWords(L)}`], ['pH', '', num(pH, 2)], ['Bicarbonate', '', `${num(hco3, 1)} mM`]], 'The model now') };
    },
  },
  anaerobic: changeScene('anaerobic'),
  pdh: changeScene('pdh'),
  shock: changeScene('shock'),
  liver: changeScene('liver'),
  metformin: changeScene('metformin'),
};

/* ---------- Explore freely ---------- */
const ui = () => ({ demand: $('#demand'), oxygen: $('#oxygen'), pdh: $('#pdh'), liver: $('#liver'), metformin: $('#metformin') });
function settingsFromUi() {
  const u = ui();
  return { demand: +u.demand.value / 100, oxygen: +u.oxygen.value / 100, pdh: +u.pdh.value / 100, liver: +u.liver.value / 100, metformin: u.metformin.value === '1' };
}
function setUi(s) {
  const u = ui();
  u.demand.value = Math.round(s.demand * 100); u.oxygen.value = Math.round(s.oxygen * 100); u.pdh.value = Math.round(s.pdh * 100); u.liver.value = Math.round(s.liver * 100);
  u.metformin.value = s.metformin ? '1' : '0';
}
const sameSettings = (a, b) => ['demand', 'oxygen', 'pdh', 'liver'].every(k => Math.abs(a[k] - b[k]) < 0.001) && !!a.metformin === !!b.metformin;
const model = () => solve(base, settingsFromUi());
function renderExplore() {
  const u = ui(), m = model(), nf = solve(base, NORMAL);
  $('#explore-visual').innerHTML = svg(`The teaching model now, over a dashed ghost of normal: ${describe(m)}.`, mapPicture(m, { ghost: nf }), { h: MAP_H }) + readout(compareRows(m, nf));
  $('#demand-out').textContent = `${u.demand.value}% of rest`;
  $('#oxygen-out').textContent = `${u.oxygen.value}%`;
  $('#pdh-out').textContent = `${u.pdh.value}%`;
  $('#liver-out').textContent = `${u.liver.value}%`;
  const rows = [['Pyruvate to lactate', pctOf(m.lacShare)], ['Lactate made', `${num(m.made / 0.1, 2)} × rest`], ['Clearance', `${num(m.k, 2)} × normal`], ['Blood lactate', `${num(m.lactate, 1)} mmol/L (${levelWords(m.lactate)})`], ['Bicarbonate', `${num(m.hco3, 1)} mM`], ['pH', num(m.pH, 2)]];
  $('#model-results').innerHTML = rows.map(([k, v]) => `${esc(k)}: <b>${esc(v)}</b>`).join(' · ') + '.' + (m.capped ? ` The model stops at ${num(base.lactateCap)} mmol/L: past that it no longer means anything.` : '');
}

/* ---------- Clinical values ---------- */
const DIRECTION = { up: '↑ Expected to rise', down: '↓ Expected to fall', none: '↔ Expected to stay the same', variable: '↕ Can go either way' };
const isThreshold = v => v.threshold === 'above';
const fmtV = (v, x) => (+x).toFixed(v.decimals ?? 0);
const rangeText = v => `${v.display} ${v.unit}`;
function scaleFor(v) {
  if (Array.isArray(v.scale)) return v.scale;
  const lo = v.low ?? v.typical, hi = v.high ?? v.typical, sp = hi - lo || Math.abs(hi) * 0.4;
  const pad = v.low != null && v.high != null ? sp * 1.1 : sp * 0.6;
  return [lo - pad, hi + pad];
}
const posOf = v => { const [lo, hi] = scaleFor(v); return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
function statusFor(v, x) {
  const shown = +fmtV(v, x);
  if (isThreshold(v)) return shown > v.typical ? 'above the cited threshold' : 'at or below the cited threshold';
  if (v.low != null && v.high != null) return shown < v.low ? 'below the typical range' : shown > v.high ? 'above the typical range' : 'inside the typical range';
  const rel = (x - v.typical) / v.typical;
  return Math.abs(rel) < 0.02 ? 'close to the typical value' : rel > 0 ? 'above the typical value' : 'below the typical value';
}
let selectedState = 'baseline';
const presetOf = st => PRESETS[st?.model] || null;
function syncState() {
  if (!cv) return;
  const s = settingsFromUi(), hit = cv.states.find(st => presetOf(st) && sameSettings(presetOf(st), s));
  selectedState = hit ? hit.id : 'custom';
  $('#clinical-state').value = selectedState;
}
function applyState(id) {
  const st = cv.states.find(s => s.id === id);
  if (!st || !presetOf(st)) return;
  setUi(presetOf(st));
  selectedState = id;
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
    right.querySelector('svg').setAttribute('aria-label', `${v.label}: ${range ? 'the cited range as a shaded band' : isThreshold(v) ? 'the cited threshold as a tick' : 'the cited typical value as a tick'}, and a blue marker for the teaching model`);
    const [lo, hi] = scaleFor(v);
    right.querySelector('.key').textContent = `${range ? `Cited range ${rangeText(v)} (shaded)` : isThreshold(v) ? `Cited threshold: ${rangeText(v)} (tick; the sources give no normal range)` : `Cited typical value ${rangeText(v)} (tick)`} · bar runs ${fmtV(v, lo)} to ${fmtV(v, hi)} · blue line: model`;
    const cite = document.createElement('div');
    cite.className = 'citation';
    cite.textContent = `"${v.excerpt}" ${v.where} [${v.source}; ${v.file}]${v.note ? ' · ' + v.note : ''}`;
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
  const m = model(), nf = solve(base, NORMAL);
  $('#clinical-visual').innerHTML = svg(`The teaching model now: ${describe(m)}.`, mapPicture(m, { ghost: nf }), { h: MAP_H });
  const st = cv.states.find(s => s.id === selectedState);
  $('#state-summary').textContent = st ? `${st.label}. ${st.summary}` : 'Custom settings from Explore freely: no cited state matches, so no directions are shown.';
  $('#state-evidence').innerHTML = st ? st.evidence.map(q => `<p>"${esc(q.excerpt)}" <span>${esc(q.where)} [${esc(q.source)}; ${esc(q.file)}]</span></p>`).join('') + (st.unstatedNote ? `<p>${esc(st.unstatedNote)}</p>` : '') : '<p>Custom settings: no cited state matches, so no directions are shown.</p>';
  for (const v of cv.values) {
    const row = document.querySelector(`[data-cv="${v.id}"]`);
    if (!row) continue;
    const x = m[v.modelKey];
    row.querySelector('.reading').textContent = `${fmtV(v, x)} ${v.unit}`;
    row.querySelector('.status').textContent = `Model: ${statusFor(v, x)}`;
    const mk = row.querySelector('.marker'), px = posOf(v)(x);
    mk.setAttribute('x1', px); mk.setAttribute('x2', px);
    const dir = row.querySelector('.direction'), d = st?.shifts?.[v.id];
    dir.textContent = !st ? '' : st.id === 'baseline' ? 'Starting point: every other state is compared with this one' : d ? `${DIRECTION[d]} (${st.label.toLowerCase()})` : 'No direction stated by the cited sources';
    dir.classList.toggle('quiet', !d);
  }
}
function update() { renderExplore(); renderClinical(); }
function wireExplore() {
  const u = ui();
  for (const el of [u.demand, u.oxygen, u.pdh, u.liver]) el.addEventListener('input', () => { syncState(); update(); });
  u.metformin.addEventListener('change', () => { syncState(); update(); });
  $('#reset').addEventListener('click', () => { setUi(NORMAL); syncState(); update(); });
}

// Captions name cited numbers only through <span data-cv-ref="valueId"> (the threshold) or "valueId.key" (a
// number its excerpt gives alongside, in "accompanies"). The HTML holds words; the numbers come from the data
// file, so it stays the one source of clinical numbers. If it fails to load, the words stay.
function fillCaptionNumbers() {
  for (const el of $$('[data-cv-ref]')) {
    const [id, key] = el.dataset.cvRef.split('.'), v = valueOf(id);
    if (!v) continue;
    if (!key && v.typical != null) el.textContent = `${num(v.typical)} ${v.unit}`;
    else if (key === 'ph' && v.accompanies?.ph != null) el.textContent = num(v.accompanies.ph, 2);
    else if (key === 'hco3' && v.accompanies?.hco3 != null) el.textContent = `${num(v.accompanies.hco3)} ${v.unit}`;
  }
  // the model's own ceiling (not a clinical value), also from the data file
  for (const el of $$('[data-model-ref="lactateCap"]')) if (typeof cv?.modelBaseline?.lactateCap === 'number') el.textContent = `${num(cv.modelBaseline.lactateCap)} mmol/L`;
}

/* ---------- Start ---------- */
async function load() {
  $$('#clinical select, #clinical button').forEach(el => { el.disabled = true; });
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    for (const id of ['lactate', 'hco3', 'pco2', 'pK', 'solubility', 'lactateCap']) if (typeof data.modelBaseline?.[id] !== 'number') throw new Error(`no ${id}`);
    for (const id of ['ph', 'hco3', 'lactateHyper', 'lactateAcidosis']) if (!data.values?.some(v => v.id === id)) throw new Error(`no ${id}`);
    cv = data;
    const { lactate, hco3, pco2, pK, solubility, lactateCap } = data.modelBaseline;
    base = { lactate, hco3, pco2, pK, solubility, lactateCap };
    fillCaptionNumbers();
    buildClinical();
  } catch (err) {
    cv = null;
    base = { ...STAND_IN };
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = `The reference file did not load (${err.message}). Reload the page to try again; the lesson and Explore freely run on an illustrative stand-in baseline meanwhile, and the gauges show no thresholds.`;
  }
  wireExplore();
  syncState();
  update();
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
