// Lesson 13: Insulin and glucose. The kit (/lab/kit/kit.js) runs the page; this file draws the pictures from the
// illustrative meal model in model.js (window.GlucoseModel) and runs the Clinical values and Explore freely tabs.
//
// Expected behaviour:
//   - Every picture is 480 wide and at most 420 tall, set in the kit's type (20 / .sm 18 / .xs 17).
//   - Build steps show one mechanism each, close up, and most of them move: glucose flowing to cells, a meal
//     raising blood sugar, beta cells answering with insulin, incretins and DPP-4, insulin opening doors, the
//     liver storing glycogen, glucagon between meals, the kidney carrying glucose back. Step 7 plays the meal:
//     glucose rises, insulin follows, glucose falls back into the band and insulin eases off.
//   - Each "What changes it" step pairs the site where the disease or drug acts (top) with the meal chart from the
//     model (bottom: blood sugar and insulin over four hours), and morphs from where it starts (normal, or the
//     untreated diabetes a drug treats) at t = 0 to the changed state at t = 1, over a dashed curve for normal.
//   - The model's own flows (liver output and so on) are not drawn: in a steady-state model they can point the
//     wrong way in untreated diabetes. Only its blood sugar and insulin curves are drawn and compared.
import { lesson } from '/lab/kit/kit.js';
import { C, f, lerp, ease, span, svg, text, readout as readoutList } from '/lab/kit/draw.js';
// core's clamp defaults to 0..1 (draw.js's needs both bounds); many calls below clamp a fraction.
import { P, clamp, mix, artGhost, leader, placeLabels, samplePath, chevron, arrowFixed, magnifier, inhibit } from '/lab/kit/art/core.js';
import { curveAttrs } from '/lab/kit/art/chart.js';
import { channel, enzyme, nucleus, vesicle } from '/lab/kit/art/cell.js';
import { peptide } from '/lab/kit/art/molecules.js';
import { tubuleCellRow } from '/lab/kit/art/kidney.js';
import * as PX from './pictures.js';

const GM = window.GlucoseModel;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const UNTIL = 240;
const run = p => GM.simulate(p, UNTIL);
const NORMAL_P = GM.build('normal');
const NR = run(NORMAL_P);

/* ---------- Drawing pieces ---------- */
// Colours come from the art palette P (lab/kit/art/core.js): glucose amber hexagons, insulin a teal-green
// two-chain glyph (never kit blue, which means "change"), glucagon red-brown, GLP-1 olive, drugs purple.
const SUGAR = P.glucose.line, INSULIN = P.insulin.base, BAND = mix(P.ui.green, P.ui.paper, 0.8);
const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;
// A model-width flow band with a fixed head (glucose or hormone leaving or entering an organ).
function flow(x1, y1, x2, y2, w, col, extra = '') {
  if (w < 0.5) return '';
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  const hl = Math.min(L * .5, w * 1.05 + 8), hw = w * .85 + 6, bx = x2 - ux * hl, by = y2 - uy * hl;
  return `<g ${extra}><path d="M${f(x1)} ${f(y1)} L${f(bx)} ${f(by)}" stroke="${col}" stroke-width="${f(w)}" fill="none"/>`
    + `<path d="M${f(x2)} ${f(y2)} L${f(bx - uy * hw)} ${f(by + ux * hw)} L${f(bx + uy * hw)} ${f(by - ux * hw)} Z" fill="${col}"/></g>`;
}
// The same band's outline at the normal width, as the art ghost (panel underlay, muted dash), drawn above.
function flowGhost(x1, y1, x2, y2, w) {
  if (w < 0.5) return '';
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  const hl = Math.min(L * .5, w * 1.05 + 8), hw = w * .85 + 6, bx = x2 - ux * hl, by = y2 - uy * hl, h = w / 2;
  const pts = [[x1 - uy * h, y1 + ux * h], [bx - uy * h, by + ux * h], [bx - uy * hw, by + ux * hw], [x2, y2], [bx + uy * hw, by - ux * hw], [bx + uy * h, by - ux * h], [x1 + uy * h, y1 - ux * h]];
  return `<g class="ghost" data-ghost="normal">${artGhost(`M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L')} Z`)}</g>`;
}
const lead = (from, to) => leader(from, to, { elbow: false });

/* ---------- The meal chart: blood sugar and insulin over four hours ---------- */
let REFBAND = null;                              // the healthy band from clinical-values.json (mg/dL)
const band = () => REFBAND || [70, 100];
const X = t => 60 + (t + 40) / (UNTIL + 40) * 404;
const curvePts = (r, until, key, Y, Xf = X) => {
  const pts = [[-40, key === 'G' ? r.fasting.G : r.fasting.I], [0, key === 'G' ? r.fasting.G : r.fasting.I]];
  for (let t = 3; t <= until; t += 3) pts.push([t, r.at(t)[key]]);
  if (until > 0 && until % 3) pts.push([until, r.at(until)[key]]);
  return 'M' + pts.map(([t, v]) => `${f(Xf(t))} ${f(Y(v))}`).join(' L');
};
// The area between a curve path and a horizontal line y0 (closed back along the line).
const areaTo = (d, y0) => { const m = d.match(/-?[\d.]+/g).map(Number); return `${d} L${f(m[m.length - 2])} ${f(y0)} L${f(m[0])} ${f(y0)} Z`; };
// The shaded change between two curves of the same run (what a treatment removed or a disease added).
const between = (a, b) => { const q = d => d.match(/-?[\d.]+/g).map(Number), A = q(a), B = q(b), pb = []; for (let i = B.length - 2; i >= 0; i -= 2) pb.push(`${f(B[i])} ${f(B[i + 1])}`); return `${a} L${pb.join(' L')} Z`; };
// Two plots on the plate, no frame: a baseline, hour ticks, the band labelled inside itself (or just
// below it when it is too narrow), glucose above the band shaded amber and insulin's area shaded teal.
// Options as before, plus xMax (minutes: fit the x axis to a shorter run), shade (fill the areas), hours
// (label the hour ticks), legend (dash, dot and solid swatches, for the change steps).
function mealChart(cur, o) {
  const { y, gH = 104, iH = 40, scale = [20, 300], iMax = 8, ghost = null, before = null, until = UNTIL, words = {}, insulin = true, mark = null, xMax = UNTIL, shade = false, hours = true, legend = false } = o;
  const Xf = xMax === UNTIL ? X : t => 60 + (t + 40) / (xMax + 40) * 404;
  const gy0 = y + 22, gy1 = gy0 + gH, iy0 = gy1 + 30, iy1 = iy0 + iH;
  const G = g => gy1 - clamp((g - scale[0]) / (scale[1] - scale[0]), -.02, 1.04) * gH, I = i => iy1 - clamp(i / iMax, 0, 1.05) * iH;
  const [b0, b1] = band();
  let s = text(60, y + 14, 'blood sugar', 'xs b', 'start') + (words.g ? text(464, y + 14, words.g[0], words.g[1] || 'xs b blue', 'end') : '');
  s += `<rect data-part="band" x="60" y="${f(G(b1))}" width="404" height="${f(G(b0) - G(b1))}" fill="${BAND}"/>`;
  const bh = G(b0) - G(b1);
  s += bh >= 22 ? text(Xf(0) + 8, G(b0) - 7, 'healthy band', 'xs b green', 'start') : text(Xf(0) + 8, Math.min(gy1 - 4, G(b0) + 16), 'healthy band', 'xs b green', 'start');
  const live = curvePts(cur, until, 'G', G, Xf);
  if (shade) s += `<clipPath id="ax-ig-above"><rect x="60" y="${gy0}" width="404" height="${f(G(b1) - gy0)}"/></clipPath><path d="${areaTo(live, G(b1))}" fill="${P.glucose.base}" fill-opacity=".22" clip-path="url(#ax-ig-above)"/>`;
  if (before) s += `<path d="${between(live, curvePts(before, until, 'G', G, Xf))}" fill="${P.ui.blue}" fill-opacity=".12"/>`;
  s += `<path d="M60 ${gy1} H464" stroke="${P.ui.ink}" stroke-width="1.5"/>`;
  s += `<path d="M${f(Xf(0))} ${gy0} V${insulin ? iy1 : gy1}" stroke="${P.ui.muted}" stroke-width="1.2" stroke-dasharray="2 3"/>`;
  const ga = curveAttrs('ghost'), gattr = `stroke="${ga.stroke}" stroke-width="${ga['stroke-width']}" stroke-dasharray="${ga['stroke-dasharray']}"`;
  if (ghost) s += `<g class="ghost"><path d="${curvePts(ghost, UNTIL, 'G', G, Xf)}" fill="none" ${gattr}/></g>`;
  if (before) s += `<path d="${curvePts(before, UNTIL, 'G', G, Xf)}" fill="none" stroke="${P.ui.muted}" stroke-width="2.5" stroke-dasharray="1.5 4" stroke-linecap="round"/>`;
  s += `<g data-part="curve"><path d="${live}" fill="none" stroke="${P.ui.panel}" stroke-width="7" stroke-linejoin="round"/><path data-curve d="${live}" fill="none" stroke="${SUGAR}" stroke-width="4" stroke-linejoin="round"/>`;
  if (mark !== null) { const g = mark < 0 ? cur.fasting.G : cur.at(mark).G; s += `<circle cx="${f(Xf(mark))}" cy="${f(G(g))}" r="6" fill="${P.glucose.base}" stroke="${SUGAR}" stroke-width="2"/>`; }
  s += '</g>';
  let base = gy1;
  if (insulin) {
    base = iy1;
    s += text(60, iy0 - 8, 'insulin', 'xs b teal', 'start') + (words.i ? text(464, iy0 - 8, words.i[0], words.i[1] || 'xs b blue', 'end') : '');
    const ilive = curvePts(cur, until, 'I', I, Xf);
    if (shade) s += `<path d="${areaTo(ilive, iy1)}" fill="${INSULIN}" fill-opacity=".16"/>`;
    s += `<path d="M60 ${iy1} H464" stroke="${P.ui.ink}" stroke-width="1.5"/>`;
    if (ghost) s += `<g class="ghost"><path d="${curvePts(ghost, UNTIL, 'I', I, Xf)}" fill="none" ${gattr}/></g>`;
    if (before) s += `<path d="${curvePts(before, UNTIL, 'I', I, Xf)}" fill="none" stroke="${P.ui.muted}" stroke-width="2.5" stroke-dasharray="1.5 4" stroke-linecap="round"/>`;
    s += `<g data-part="icurve"><path d="${ilive}" fill="none" stroke="${P.ui.panel}" stroke-width="6" stroke-linejoin="round"/><path d="${ilive}" fill="none" stroke="${INSULIN}" stroke-width="3.4" stroke-linejoin="round"/>`;
    if (mark !== null) { const i = mark < 0 ? cur.fasting.I : cur.at(mark).I; s += `<circle cx="${f(Xf(mark))}" cy="${f(I(i))}" r="5.5" fill="${INSULIN}" stroke="${P.insulin.line}" stroke-width="2"/>`; }
    s += '</g>';
  }
  // hour ticks on the shared time axis; the meal at 0
  const by = base + 20;
  for (let h = 1; h * 60 <= xMax; h++) s += `<path d="M${f(Xf(h * 60))} ${base} V${base + 5}" stroke="${P.ui.ink}" stroke-width="1.5"/>` + (hours ? (Xf(h * 60) > 440 ? text(Xf(h * 60) + 2, by, `${h} h`, 'xs muted', 'end') : text(Xf(h * 60), by, `${h} h`, 'xs muted')) : '');
  s += `<path d="M${f(Xf(0))} ${base} V${base + 5}" stroke="${P.ui.ink}" stroke-width="1.5"/>` + text(Xf(0), by, 'meal', 'xs b');
  if (legend) {
    const sw = (x, attr, w) => `<path d="M${x} ${by - 6} h26" fill="none" ${attr}/>` + text(x + 32, by, w, 'xs muted', 'start');
    s += sw(186, gattr, 'normal') + sw(280, `stroke="${P.ui.muted}" stroke-width="2.5" stroke-dasharray="1.5 4" stroke-linecap="round"`, 'untreated') + sw(402, `stroke="${SUGAR}" stroke-width="4"`, 'now');
  }
  return s;
}
const CHART_H = (gH = 104, iH = 40, insulin = true) => 22 + gH + (insulin ? 30 + iH : 0) + 26;


/* ---------- Build the idea: the step pictures ---------- */
// Labels beside a drawing: a name, an optional quieter second line, and a leader to the thing named. One call places a
// column so that no leader crosses another (lab/kit/art/core.js).
const labels = (items, o) => placeLabels(items, o).map(l => l.leader + l.svg).join('');
// Glucose spread along a level vessel, drifting with the flow.
const sugarIn = (x0, x1, y, n, phase, spread = 6, s = .74) => { let g = ''; for (let i = 0; i < n; i++) { const u = ((phase + (i * .618)) % 1 + 1) % 1; g += PX.glu(lerp(x0, x1, u), y + ((i * 5) % 3 - 1) * spread, Math.min(1, u * 10, (1 - u) * 10), s); } return g; };

// Moving: an artery carries glucose along; a branch takes it to the brain, to muscle and to fat, where it passes out
// into the tissue. Below, a gauge: blood sugar sits inside its narrow healthy band.
function fuelPicture(t) {
  const y = 42, tissues = [[82, 'brain', PX.brain({ x: 82, y: 184, s: 1.2, key: 'fub' })], [246, 'muscle', PX.muscleBundle({ x: 246, y: 184, s: 1.28, key: 'fum' })], [402, 'fat', PX.fatCluster({ x: 398, y: 186, s: 1.36 })]];
  const ways = tissues.map(([x, , art]) => `M${x} ${y} C${x} 74 ${x} 92 ${x} ${f(art.at.top[1] + 16)}`), br = ways.map(d => PX.branch(d, { kind: 'artery', lumen: 10, cells: 2, phase: t * 2, rx: 3.4, reach: 24 }));
  let b = br.map(v => v.under).join('') + PX.bloodVessel(`M6 ${y} H474`, { lumen: 30, phase: t * 2 }) + br.map(v => v.mouth).join('');
  b += tissues.map(([, , art]) => art.svg).join('');
  let r = sugarIn(14, 466, y, 11, t * 2, 8);
  tissues.forEach(([x, , art], k) => { const y1 = art.at.centre[1]; r += PX.ride(`${ways[k]} L${x + 4} ${f(y1 + 8)}`, 4, t * 2 + k * .3, (xx, yy, a) => PX.glu(xx, yy, a, .66)); });
  b += `<g data-part="glucose">${r}</g>`;
  b += text(474, 86, 'blood', 'sm b', 'end') + tissues.map(([x, w]) => text(x === 402 ? 398 : x, 266, w, 'sm b')).join('');
  const [b0, b1] = band(), mid = 60 + (((b0 + b1) / 2) - 40) / 120 * 360;
  b += `<g data-part="meter">${text(60, 312, 'blood sugar', 'sm b', 'start')}${PX.gauge({ x: 60, y: 336, w: 360, value: 88, band: [b0, b1], range: [40, 160] })}${text(mid, 376, 'a narrow healthy band', 'xs b green')}</g>`;
  return b;
}
// Moving: a meal. Sugars in the gut cross the lining of the villi into their capillary loops, which drain into the
// blood; the chart (its time axis fitted to the first two hours) climbs from inside the band to above it.
function mealPicture(t) {
  const until = Math.round(lerp(-40, 110, ease.inOut(span(t, .05, .95)))), ra = until > 0 ? NR.at(until).ra : 0, on = span(t, .02, .2);
  const wall = PX.villusWall({ x: 8, y: 22, w: 262, h: 146, n: 3, phase: t * 2, key: 'me', venW: 14 }), vy = wall.at.venY;
  let b = PX.bloodVessel(`M258 ${f(vy)} H474`, { kind: 'venule', lumen: 14, ox: .55, phase: t * 2 }) + wall.svg;
  let r = '';
  // through the covering cells of each villus into its capillary, and down to the vein
  wall.at.cxs.forEach((cx, k) => {
    const [ex, ey] = wall.at.epi(k), lp = cx - wall.at.loop;
    r += PX.ride(`M${f(ex - 24)} 8 C${f(ex - 22)} ${f(ey - 26)} ${f(ex - 12)} ${f(ey)} ${f(ex)} ${f(ey)} L${f(lp)} ${f(ey + 5)} L${f(lp)} ${f(vy)}`, 4, t * 2 + k * .22, (x, y, a) => PX.glu(x, y, a * (.25 + .75 * on), .62));
  });
  r += PX.ride(`M150 ${f(vy)} H466`, clamp(Math.round(2 + 5 * ra), 2, 9), t * 2, (x, y, a, i) => PX.glu(x, y + (i % 2 ? 3 : -3), a * on, .7));
  b += `<g data-part="gut">${r}</g>`;
  b += labels([{ text: 'small intestine', sub: 'its lining, close up', at: [wall.at.cxs[2] + 27, 62] }], { column: 312, side: 'right', top: 34 });
  b += text(474, vy - 16, 'glucose enters the blood', 'xs b', 'end');
  b += mealChart(NR, { y: 184, gH: 138, scale: [60, 150], until: Math.max(0, until), insulin: false, xMax: 150, words: until > 15 ? { g: ['↑ above the band', 'xs b blue'] } : {} });
  b += `<g ${fade(span(t, .85, 1))}>${text(262, 404, 'something has to clear it', 'sm b blue')}</g>`;
  return b;
}
// Moving: the pancreas with one islet enlarged. As glucose rises in the islet's blood the beta cells answer, and insulin
// leaves by the islet's capillary into the blood below.
function pancreasPicture(t) {
  const g = ease.inOut(span(t, .05, .6)), y = 372;
  const pan = PX.pancreasOrgan({ x: 2, y: 26, s: 1.2, key: 'p3' }), tail = pan.at.tail;
  const isl = PX.isletLens({ x: 356, y: 196, r: 84, R: 108, from: { x: tail[0], y: tail[1], r: 9 }, glowBeta: g, phase: t * 2, key: 'p3i' });
  const br = PX.branch(`M356 ${y} V300`, { kind: 'venule', lumen: 10, cells: 0, reach: 22 });
  let b = pan.svg + br.under + isl.svg + PX.bloodVessel(`M6 ${y} H474`, { kind: 'vein', lumen: 30, ox: .6, phase: t * 2 }) + br.mouth;
  b += text(8, 20, 'pancreas', 'sm b', 'start');
  b += labels([{ text: 'beta cells', sub: 'sense the sugar', at: isl.at.pick('beta', [-1, .1]) }, { text: 'alpha cells', at: isl.at.pick('alpha', [-1, .15]) }], { column: 206, side: 'left', top: 190 });
  b += text(206, 324, 'one islet, enlarged', 'xs muted', 'end');
  b += `<g data-part="blood">${sugarIn(14, 330, y, Math.round(3 + 8 * g), t * 2, 7)}</g>`;
  let ri = PX.ride(`M356 298 V${y}`, 3, t * 3, (x, yy, a) => PX.ins(x, yy, a * g, .5, 90));
  ri += PX.ride(`M362 ${y} H468`, Math.round(1 + 3 * g), t * 2, (x, yy, a, i) => PX.ins(x, yy + (i % 2 ? 6 : -6), a * g, .5));
  b += `<g data-part="insulin">${ri}${text(376, 336, 'insulin', 'sm b teal', 'start')}</g>`;
  b += text(8, 412, 'blood', 'sm b', 'start') + (g > .5 ? text(474, 412, 'more sugar, more insulin', 'sm b blue', 'end') : text(474, 412, 'blood sugar rising', 'sm b', 'end'));
  return b;
}
// Moving: an L cell in the gut lining releases GLP-1 into its villus's capillary; the blood carries it to an islet.
// DPP-4 on the vessel lining cuts most of it on the way; what arrives makes the beta cells release more insulin.
// site: the shorter form for the DPP-4 inhibitor step. blocked 0..1: the inhibitor in DPP-4's cleft.
function incretinPicture(t, { blocked = 0, site = false } = {}) {
  const L = site ? { wx: 6, wy: 4, ww: 128, wh: 118, r: 46, R: 58, ix: 314, lum: 20, dx: 192, es: .3 } : { wx: 6, wy: 28, ww: 176, wh: 184, r: 72, R: 92, ix: 378, lum: 28, dx: 236, es: .42 };
  const wall = PX.villusWall({ x: L.wx, y: L.wy, w: L.ww, h: L.wh, n: 2, lCell: 1, lit: .55, phase: t, key: site ? 'ins' : 'in', venW: L.lum }), vy = wall.at.venY, iy = vy + .66 * L.r;
  const isl = PX.isletLens({ x: L.ix, y: iy, r: L.r, R: L.R, glowBeta: .45 + .55 * blocked, phase: t, key: site ? 'inis' : 'ini' }), x1 = L.ix - Math.sqrt(Math.max(0, L.R ** 2 - (iy - vy) ** 2)) + 3;
  let b = PX.bloodVessel(`M${f(L.wx + L.ww - 14)} ${f(vy)} H${f(x1)}`, { kind: 'venule', lumen: L.lum, ox: .55, cells: site ? 2 : 3, phase: t }) + wall.svg;
  // DPP-4 stands on the lining and faces into the blood
  const ey = vy - L.lum / 2 + 2;
  let enz = enzyme({ shape: 'bilobed', anchor: 'membrane', state: blocked > .5 ? 'blocked' : 'active', plug: blocked > .5 ? 'reversible' : null, x: L.dx, y: ey + 40 * L.es, s: L.es, rot: 180, part: false }).svg;
  if (blocked > 0) enz += `<circle cx="${L.dx}" cy="${f(ey + 38 * L.es)}" r="${site ? 17 : 24}" fill="none" stroke="${P.ui.blue}" stroke-width="2.5" ${fade(blocked)}/>`;
  const lc = wall.at.lcell, loopX = wall.at.cxs[1] + wall.at.loop, way = `M${f(lc[0])} ${f(lc[1])} L${f(loopX)} ${f(lc[1] + 6)} L${f(loopX)} ${f(vy - 4)} C${f(loopX)} ${f(vy)} ${f(loopX + 10)} ${f(vy + 3)} ${f(loopX + 24)} ${f(vy + 4)} H${f(L.ix - L.r * .8)}`;
  const pts = samplePath(way, 140), cutU = pts.findIndex(p => p[0] > L.dx - 4) / 139, n = site ? 6 : 8;
  let s = '';
  for (let i = 0; i < n; i++) {
    const u = (t * 2 + i / n) % 1, p = pts[Math.round(u * 139)], hit = i % 4 !== 0 && blocked < .5, a = Math.min(1, u * 9, (1 - u) * 7), sc = site ? .5 : .62;
    if (hit && u > cutU) { const k = clamp((u - cutU) / .22); s += k < 1 ? `<g ${fade((1 - k) * a)}>${peptide({ kind: 'glp1', n: 6, x: p[0], y: p[1], s: sc, cleave: { at: 2, gap: Math.min(1, k * 3) }, part: false }).svg}</g>` : ''; } else s += PX.glp(p[0], p[1], a, sc);
  }
  const oy = iy + L.R;
  if (site) {
    b += isl.svg + `<g data-part="dpp4">${enz}</g><g data-part="glp1">${s}</g>`;
    return { svg: b, at: { isl, vy, dpp4: [L.dx, ey], lcell: lc, wall, x1 } };
  }
  const outD = `M378 ${f(oy - 6)} C378 ${f(oy + 26)} 392 336 420 336 H474`;
  b += PX.bloodVessel(outD, { kind: 'venule', lumen: 14, ox: .55, cells: 2, phase: t }) + isl.svg + `<g data-part="dpp4">${enz}</g><g data-part="glp1">${s}</g>`;
  b += `<g data-part="insulin">${PX.ride(outD, 4, t * 2, (x, y, a) => PX.ins(x, y, a, .5))}${text(366, 342, 'more insulin', 'sm b teal', 'end')}</g>`;
  b += text(94, 20, 'gut lining', 'sm b');
  b += lead([200, 62], [lc[0] + 3, lc[1]]) + text(206, 68, 'GLP-1', 'sm b', 'start') + text(206, 90, 'from a gut cell', 'xs muted', 'start');
  b += lead([L.dx, 154], [L.dx, ey + 30 * L.es]) + text(206, 126, 'DPP-4', 'sm b', 'start') + text(206, 148, 'cuts most of it', 'xs muted', 'start');
  const bc = isl.at.pick('beta', [.55, -1]);
  b += lead([bc[0] + 12, 128], bc) + text(474, 122, 'beta cells', 'sm b', 'end');
  return b;
}
// Moving: the top of a muscle cell under a capillary. (1) insulin settles into its receptors, whose inner ends gain
// phosphates; (2) the signal sends GLUT4 vesicles up to fuse with the membrane; (3) glucose passes through the
// transporters they leave there, into the cell.
const MEM_Y = 142;
function doorsPicture(t) {
  const dock = ease.inOut(span(t, .05, .3)), up = ease.inOut(span(t, .3, .54)), fuse = span(t, .52, .68), inflow = span(t, .66, .8), bot = 312, y = 32;
  let b = `<path d="M6 ${MEM_Y} H474 V${bot - 12} Q474 ${bot} 462 ${bot} H18 Q6 ${bot} 6 ${bot - 12} Z" fill="${mix(P.cytoplasm.hi, P.cytoplasm.base, .5)}" stroke="${P.cytoplasm.line}" stroke-width="1.25"/>`;
  b += PX.bloodVessel(`M6 ${y} H474`, { kind: 'capillary', lumen: 32, phase: t });
  b += sugarIn(14, 466, y, 10, t, 9) + PX.membrane(6, 474, MEM_Y, 14);
  const RX = [66, 166];
  b += RX.map((x, i) => PX.receptor({ x, y: MEM_Y, s: 1.22, mw: 12, bound: dock, phospho: span(t, .24, .34), insulinFrom: 44, lit: 0, key: i }).svg).join('');
  let ves = '', gt = '';
  const VX = [270, 324, 378, 432], r = 16, w = 7;
  VX.forEach((x, i) => {
    const y0 = 246 + (i % 2) * 30, yy = lerp(y0, MEM_Y + r + w, up);
    if (fuse < .97) ves += `<g transform="translate(${x} ${f(yy)})">${vesicle({ r, w, n: 0, proteins: [], fuse: fuse * .97, key: `do${i}`, part: false }).svg}</g>` + PX.glut({ x, y: lerp(yy - r - 1, MEM_Y, fuse), s: lerp(.62, 1.06, fuse), mw: 12 });
    else gt += PX.glut({ x, y: MEM_Y, s: 1.06, mw: 12, lit: 1 - span(t, .8, .95) });
  });
  b += `<g data-part="doors">${ves}${gt}</g>`;
  const sig = Math.min(span(t, .24, .32), 1 - span(t, .5, .58));
  if (sig > 0) b += `<g ${fade(sig)}><path d="M194 206 C214 222 226 236 240 244" fill="none" stroke="${P.ui.blue}" stroke-width="2.5" stroke-dasharray="6 4"/>${chevron(242, 245, 30, 8, P.ui.blue, 1)}</g>`;
  if (inflow > 0) VX.forEach((x, i) => { b += PX.ride(`M${x} ${y + 6} V236`, 3, t * 3 + i * .27, (xx, yy, a) => PX.glu(xx, yy, a * inflow, .72)); });
  b += dock < .02 ? `<g data-part="insulin">${RX.map((x, i) => PX.ins(x, y + (i ? 4 : -4), 1, .5, 90)).join('')}</g>` : '';
  b += lead([84, 228], [RX[0] + 12, MEM_Y + 40]) + text(20, 246, 'insulin receptor', 'xs b', 'start');
  b += text(20, 300, 'inside a muscle or fat cell', 'xs b muted', 'start');
  const say = (k, i, w) => `<g ${fade(k)}>${text(10, 340 + i * 27, w, 'sm b blue', 'start')}</g>`;
  b += say(span(t, .05, .15), 0, '1 insulin docks on its receptor') + say(span(t, .3, .4), 1, '2 glucose transporters rise to the surface') + say(span(t, .64, .74), 2, '3 glucose flows in');
  return b;
}
// The liver-cell lens of steps 6, 8 and 15: glucose going in from the blood (store) and coming out to it (release), each
// a band whose width is the amount; ghost: the release before.
function liverFlows(pl, { store = 0, release = 0, ghost = 0 }) {
  const { k } = pl.at, y0 = pl.at.blood + 6 * k, y1 = pl.at.top[1] + 26 * k, x = pl.at.top[0];
  let b = store > .5 ? flow(x + 8 * k, y0, x + 8 * k, y1, store * k, SUGAR, 'data-part="glucose"') : '';
  if (ghost) b += flowGhost(x - 40 * k, y1 + 2, x - 40 * k, y0 - 4, ghost * k);
  if (release > .5) b += flow(x - 40 * k, y1 + 2, x - 40 * k, y0 - 4, release * k, SUGAR, 'data-part="glucose"');
  return b;
}
// Moving: with insulin on its receptor, a liver cell takes glucose in and links it into a growing glycogen granule, while
// the glucose it releases thins inside its dashed outline: release turned down.
function liverPicture(t) {
  const k = ease.inOut(span(t, .05, .9)), cx = 222, cy = 222, R = 140, z = R / 100;
  const liv = PX.liverOrgan({ x: 106, y: 20, s: .92, key: 'lio' }), pl = PX.liverPlate({ x: cx, y: cy, R, glyco: lerp(.25, 1, k), phase: t, key: 'lih' });
  let body = pl.svg + sugarIn(cx - R, cx + R, pl.at.blood, 7, t, 9, .78);
  body += PX.receptor({ x: cx + 56 * z, y: pl.at.top[1], s: .74, mw: 6, bound: 1, phospho: 1 }).svg;
  body += liverFlows(pl, { store: 4 + 9 * k, release: lerp(13, 2.5, k), ghost: 13 });
  body += PX.ride(`M${f(cx + 8 * z)} ${f(pl.at.top[1] + 20)} L${f(pl.at.glycogen[0])} ${f(pl.at.glycogen[1])}`, 2, t * 3, (x, y, a) => PX.glu(x, y, a * k, .66));
  let b = liv.svg + magnifier({ from: { x: 74, y: 52, r: 9 }, to: { x: cx, y: cy, r: R }, body, id: 'ax-ig-liv' }).svg;
  b += text(178, 26, 'liver', 'sm b', 'start');
  b += labels([{ text: 'blood', at: [cx + 46 * z, pl.at.blood - 16] }, { text: 'insulin', cls: 'sm b teal', at: [cx + 58 * z, pl.at.top[1] - 26] }, { text: 'glycogen', sub: 'stored', at: [pl.at.glycogen[0] + 24, pl.at.glycogen[1] + 14] }], { column: 386, side: 'right', top: 120, bottom: 330 });
  b += `<g ${fade(span(t, .15, .4))}>${text(214, 392, 'more stored,', 'sm b blue', 'end')}</g><g ${fade(span(t, .5, .8))}>${text(221, 392, 'less released', 'sm b blue', 'start')}</g>`;
  return b;
}

// Moving: the meal, start to finish. Glucose rises, insulin follows, glucose falls back, insulin eases.
function feedbackPicture(t) {
  const until = Math.round(lerp(-40, UNTIL, span(t, .02, .96)));
  let b = mealChart(NR, { y: 6, gH: 150, iH: 96, scale: [60, 150], iMax: 4.4, until: Math.max(0, until), mark: until, shade: true });
  const steps = [[20, '1 glucose rises'], [45, '2 insulin follows'], [120, '3 glucose falls back into the band'], [180, '4 insulin eases off']];
  b += steps.map(([at, w], i) => `<g ${fade(clamp((until - at) / 15, 0, 1))}>${text(i % 2 ? 470 : 12, 356 + Math.floor(i / 2) * 24, w, i > 1 ? 'xs b blue' : 'xs b', i % 2 ? 'end' : 'start')}</g>`).join('');
  return b;
}
// Moving: blood sugar dips; alpha cells release glucagon, which the blood carries to the liver; in a liver cell the
// glycogen granule is broken down from the outside in and new glucose is made from small building blocks; glucose leaves
// into the blood and the gauge needle climbs back into the band.
function glucagonPicture(t) {
  const k = ease.inOut(span(t, .15, .85)), cx = 366, cy = 218, R = 106, z = R / 100;
  const isl = PX.isletLens({ x: 92, y: 112, r: 66, R: 84, glowAlpha: k, dimBeta: .7, phase: t, key: 'gl' });
  const vd = 'M92 192 C92 232 124 238 160 220 C214 194 236 130 292 92 C300 86 306 78 310 68';
  const liv = PX.liverOrgan({ x: 366, y: 26, s: .92, key: 'gll' }), pl = PX.liverPlate({ x: cx, y: cy, R, glyco: lerp(1, .22, k), phase: t, key: 'glh' });
  let body = pl.svg + sugarIn(cx - R, cx + R, pl.at.blood, Math.round(2 + 7 * k), t, 8, .7);
  // making new glucose: three small building blocks join into one ring, which drifts off
  const made = span(t, .3, .95), q = (made * 3) % 1, src = pl.at.src;
  if (made > 0) {
    body += [[-11, -4], [0, 9], [11, -4]].map(([dx, dy]) => `<circle cx="${f(src[0] + dx * (1 - q))}" cy="${f(src[1] + dy * (1 - q))}" r="3" fill="${P.glucose.base}" stroke="${P.glucose.line}" stroke-width="1"/>`).join('') + PX.glu(src[0], src[1] - q * 12, clamp(q * 3) * (1 - clamp((q - .8) * 5)), .74);
  }
  body += liverFlows(pl, { release: lerp(1.5, 13, k), ghost: 0 });
  let b = PX.bloodVessel(vd, { kind: 'vein', lumen: 15, ox: .55, phase: t }) + isl.svg + liv.svg + magnifier({ from: { x: 306, y: 58, r: 8 }, to: { x: cx, y: cy, r: R }, body, id: 'ax-ig-gcl' }).svg;
  b += `<g data-part="glucagon">${PX.ride(vd, Math.round(2 + 4 * k), t * 2, (x, y, a) => PX.gcg(x, y, a, .5))}${text(150, 254, 'glucagon', 'sm b', 'start')}</g>`;
  b += text(8, 20, 'islet', 'sm b', 'start') + labels([{ text: 'alpha cells', at: isl.at.pick('alpha', [.9, -.6]) }], { column: 176, side: 'right', top: 44, elbow: false });
  b += text(474, 24, 'liver', 'sm b', 'end');
  b += labels([{ text: 'glycogen', sub: 'broken down', at: [pl.at.glycogen[0] - 20, pl.at.glycogen[1] + 8] }, { text: 'made new', at: [src[0] - 12, src[1]] }], { column: 236, side: 'left', top: 270, bottom: 336 });
  const [b0, b1] = band();
  b += text(8, 368, 'blood sugar', 'sm b', 'start') + PX.gauge({ x: 126, y: 362, w: 344, value: lerp(62, 88, k), band: [b0, b1], range: [40, 160] });
  b += k < .5 ? text(240, 410, 'between meals: sugar dips', 'sm b') : text(240, 410, 'glucagon tops it back up', 'sm b blue');
  return b;
}
// Moving: a strip of proximal tubule: filtered fluid in the lumen (bottom), the tubule cells, a capillary (top). SGLT2 on
// the fluid side takes glucose up with sodium; GLUT2 on the blood side lets it out; the fluid runs on toward the urine
// with no glucose left. blocked: the SGLT2 inhibitor (step 17).
const KROW = { segment: 'pct', facing: 'down', apical: [{ kind: 'sglt', at: .24 }], basolateral: [{ kind: 'glut2', at: .24 }, { kind: 'nak', at: .74 }], repeat: true, parts: { sglt: 'sglt2', lumen: 'tubule', epithelium: 'tubule', capillary: 'blood' } };
const kidneyRow = (t, { y = 30, h = 180, n = 3, blocked = 0, key = 'kr', glyphScale = 1.3 } = {}) => tubuleCellRow({ ...KROW, x: 6, y, w: 468, h, n, phase: t, glyphScale, flux: blocked ? { sglt: 1 - blocked, glut2: 1 - blocked } : {}, block: blocked ? { sglt: blocked } : {}, key });
function kidneyPicture(t, blocked = 0) {
  const row = kidneyRow(t * 2, { y: 34, h: 286, n: 2, blocked, key: 'kp', glyphScale: 1.9 }), ly = row.at.lumen[1], S = row.slots.filter(s => s.kind === 'sglt').map(s => s.at), G = row.slots.filter(s => s.kind === 'glut2').map(s => s.at);
  let b = row.svg, r = '';
  // glucose in the fluid, taken up at the first cell and then the second: none is left at the right
  S.forEach(([x, y], i) => { r += PX.ride(`M${i ? 120 : 10} ${f(ly + 8)} H${f(x - 16)} L${f(x)} ${f(y + 24)}`, i ? 1 : 3, t * 2 + i * .4, (xx, yy, a) => PX.glu(xx, yy, a, .8)); });
  b += `<g data-part="tubule">${r}</g><g data-part="glucose">${S.map(([x, y], i) => G[i] ? PX.ride(`M${f(x)} ${f(y - 26)} L${f(G[i][0])} ${f(G[i][1] + 30)}`, 3, t * 2, (xx, yy, a) => PX.glu(xx, yy, a, .8)) : '').join('')}</g>`;
  b += arrowFixed([414, ly + 8], [468, ly + 8], { col: P.ui.muted, w: 2.5 });
  b += text(8, 24, 'blood', 'sm b', 'start') + text(474, 24, 'kidney tubule cells', 'sm b', 'end');
  b += text(8, 346, 'filtered fluid', 'sm b', 'start') + text(474, 346, 'on to urine: no glucose', 'sm b', 'end');
  return { b, S, G, row };
}
function kidneyScene(t) {
  const { b, S, G } = kidneyPicture(t);
  return b + labels([{ text: 'SGLT2', at: [S[0][0] + 12, S[0][1] - 4] }], { column: S[0][0] + 46, side: 'right', elbow: false });
}
// The loop, four pictures round a circle: blood sugar rises, beta cells release insulin, cells take in glucose, blood
// sugar falls. Red marks show the two ways it fails.
function diabetesPicture() {
  const [b0, b1] = band(), mini = (x, y, v) => PX.gauge({ x: x - 62, y, w: 124, value: v, band: [b0, b1], range: [40, 220] });
  let b = mini(240, 34, 186) + text(240, 78, 'blood sugar rises', 'sm b');
  b += mini(74, 160, 90) + text(74, 204, 'blood sugar', 'sm b') + text(74, 226, 'falls', 'sm b');
  const isl = PX.isletLens({ x: 404, y: 158, r: 48, R: 62, key: 'dbi' });
  b += isl.svg + text(404, 246, 'beta cells', 'sm b') + text(404, 268, 'release insulin', 'sm b');
  const my = 320, x0 = 150, x1 = 330;
  b += `<path d="M${x0} ${my} H${x1} V352 Q${x1} 362 ${x1 - 10} 362 H${x0 + 10} Q${x0} 362 ${x0} 352 Z" fill="${mix(P.cytoplasm.hi, P.cytoplasm.base, .5)}" stroke="${P.cytoplasm.line}" stroke-width="1.25"/>` + PX.membrane(x0, x1, my, 12);
  b += PX.receptor({ x: 190, y: my, s: .8, mw: 12, bound: 1, phospho: 1 }).svg + [250, 296].map(x => PX.glut({ x, y: my, s: .95, mw: 12 })).join('') + PX.glu(250, 292, 1, .72) + PX.glu(296, 284, 1, .72) + PX.glu(250, 348, 1, .72) + PX.glu(296, 350, 1, .72);
  b += text(240, 384, 'cells take in glucose', 'sm b');
  const arc = (d, end, ang) => `<path d="${d}" fill="none" stroke="${P.ui.ink}" stroke-width="2.5" stroke-linecap="round"/>${chevron(end[0], end[1], ang, 9, P.ui.ink, 1)}`;
  b += arc('M318 34 C360 40 386 60 396 84', [397, 87], 68);
  b += arc('M404 280 C400 304 376 320 346 324', [343, 324.500], 175);
  b += arc('M138 332 C84 328 56 296 56 244', [56, 241], -90);
  b += arc('M78 124 C86 84 118 54 162 40', [165, 39], -18);
  const fail = (x, y) => `<circle cx="${x}" cy="${y}" r="14" fill="${P.ui.panel}" stroke="${P.ui.red}" stroke-width="3"/><path d="M${x - 5.500} ${y - 5.500} l11 11 m0 -11 l-11 11" stroke="${P.ui.red}" stroke-width="3" stroke-linecap="round"/>`;
  b += `<g data-part="high">${fail(392, 308)}${text(474, 340, 'too little', 'sm b red', 'end')}${text(474, 362, 'insulin', 'sm b red', 'end')}`;
  b += `${fail(190, 262)}${text(170, 260, 'cells answer', 'sm b red', 'end')}${text(170, 282, 'weakly', 'sm b red', 'end')}</g>`;
  return b;
}
// The whole picture: the organs in their places in the body, what each does to blood sugar, and a drop of fasting blood.
function wholePicture() {
  const W = PX.wholeBody({ x: 240, y: 6, s: .53, height: 762 }), A = W.at;
  let b = W.svg;
  b += labels([{ text: 'muscle', sub: 'with insulin', at: A.muscle }, { text: 'liver', sub: 'between meals', at: A.liver }, { text: 'kidneys', sub: 'if very high', at: A.kidneyR }, { text: 'fat', sub: 'with insulin', at: A.fat }], { column: 132, side: 'left', minGap: 12, top: 120, bottom: 400 });
  const right = placeLabels([{ text: 'brain', sub: 'all the time', at: A.brain }, { text: 'pancreas', at: A.pancreas }, { text: 'gut', sub: 'after meals', at: A.gut }], { column: 350, side: 'right', minGap: 54, top: 14, bottom: 330 });
  b += right.map(l => l.leader + l.svg).join('');
  const py = right.find(l => l.text === 'pancreas').y;
  b += text(350, py + 22, 'insulin lowers', 'xs b teal', 'start') + text(350, py + 43, 'glucagon raises', 'xs b', 'start');
  b += `<g data-part="fasting">${PX.bloodTube({ x: 341, y: 338, h: 66 })}${text(372, 360, 'fasting', 'sm b blue', 'start')}${text(372, 381, 'blood sugar', 'sm b blue', 'start')}${text(372, 402, 'key measure', 'xs muted', 'start')}</g>`;
  return b;
}


/* ---------- What changes it: the site (top) and the meal (bottom) ---------- */
const SITE_H = 194, CH_Y = 197;
// The muscle-cell membrane of step 5, smaller (type 2, insulin). bound: insulin in the receptors (0..1); extra: insulin
// molecules waiting outside; fusedN: how many of the four vesicles have reached the membrane (a fraction is one partway
// up; the narrow form draws three); signal: the strength of the arrow from receptor to vesicle; ghostN: how many transporters normal would show
// (dashed outlines where they are missing).
function miniMembrane(x0, x1, { bound = 1, extra = 0, fusedN = 4, signal = 1, ghostN = 0, bot = 168, my = 76, key = 'mm' }) {
  const w = x1 - x0, cy = mix(P.cytoplasm.hi, P.cytoplasm.base, .5);
  let b = `<path d="M${x0} ${my} H${x1} V${bot - 10} Q${x1} ${bot} ${x1 - 10} ${bot} H${x0 + 10} Q${x0} ${bot} ${x0} ${bot - 10} Z" fill="${cy}" stroke="${P.cytoplasm.line}" stroke-width="1.25"/>` + PX.membrane(x0, x1, my, 11);
  const rx = w > 220 ? [x0 + 30, x0 + 84] : [x0 + 30], v0 = rx[rx.length - 1] + 46, N = w > 220 ? 4 : 3, VX = Array.from({ length: N }, (_, i) => v0 + i * (x1 - 20 - v0) / (N - 1)), small = w > 220 ? 1 : .9;
  b += rx.map(x => PX.receptor({ x, y: my, s: .74, mw: 11, bound, phospho: bound * signal, insulinFrom: 34 }).svg).join('');
  let more = '';
  for (let i = 0; i < Math.round(extra); i++) more += PX.ins(x0 + 24 + i * 34, 16 + (i % 2) * 10, 1, .46);
  b += `<g data-part="insulin">${more}</g>`;
  let ves = '', gt = '', gh = '';
  VX.forEach((x, i) => {
    const u = clamp(fusedN - i), r = 11 * small, z = 6;
    if (u < .97) { const fu = clamp((u - .75) * 4) * .97, yy = lerp(my + 50 + (i % 2) * 8, my + r + z, clamp(u / .75)); ves += `<g transform="translate(${f(x)} ${f(yy)})">${vesicle({ r, w: z, n: 0, proteins: [], fuse: fu, key: `${key}${i}`, part: false }).svg}</g>` + PX.glut({ x, y: lerp(yy - r, my, fu), s: lerp(.5, .8, fu) * small, mw: 12 }); } else gt += PX.glut({ x, y: my, s: .8 * small, mw: 12 });
    if (i < ghostN && u < .5) gh += artGhost(`M${f(x - 10 * small)} ${my - 11} h${8 * small} v22 h${-8 * small} Z M${f(x + 2 * small)} ${my - 11} h${8 * small} v22 h${-8 * small} Z`, { dash: '3 2' });
  });
  b += `<g data-part="doors">${ves}${gt}</g>${gh ? `<g class="ghost" data-ghost="normal">${gh}</g>` : ''}`;
  const sx = rx[rx.length - 1] + 6, sy = my + 46, ex = VX[1] - 20;
  if (signal > .02) b += `<g opacity="${f(clamp(signal))}"><path d="M${sx} ${sy} C${sx + 12} ${sy + 26} ${f(ex - 26)} ${sy + 30} ${f(ex)} ${sy + 20}" fill="none" stroke="${P.ui.blue}" stroke-width="2.5" stroke-dasharray="6 4"/>${chevron(ex + 2, sy + 19, -24, 8, P.ui.blue, 1)}</g>`;
  return { svg: b, VX, my, rx };
}
const lines = (x, y, cls, ...w) => w.map((q, i) => text(x, y + i * 22, q, cls, 'start')).join('');
function site(kind, k) {
  let b = '';
  if (kind === 'type1') {
    // the islet under immune attack; its insulin arrow shrinks inside the outline of normal
    const isl = PX.isletLens({ x: 92, y: 98, r: 66, R: 86, lost: k, tcells: k, key: 's1' });
    b += isl.svg + flow(188, 118, 312, 118, lerp(12, .8, k), INSULIN) + flowGhost(188, 118, 312, 118, 12) + text(240, 98, 'insulin', 'sm b teal');
    b += `<g ${fade(k)}>${lines(196, 32, 'sm b red', 'immune cells attack:', 'beta cells are lost')}${lines(326, 113, 'xs b red', 'almost no', 'insulin')}</g>`;
  }
  if (kind === 'type2') {
    const m = miniMembrane(6, 306, { bound: 1, extra: lerp(1, 5, k), fusedN: lerp(4, 1, k), signal: lerp(1, .25, k), ghostN: 4 });
    b += m.svg + text(156, 187, 'muscle or fat cell', 'xs b');
    b += `<g ${fade(k)}>${lines(320, 38, 'xs b red', 'insulin docks,', 'the signal is weak,', 'few transporters', 'rise: cells answer', 'weakly')}</g>`;
  }
  if (kind === 'insulin') {
    // the needle's tip lies in the fat under the skin; insulin spreads into a capillary there and rides to a muscle cell
    const sk = PX.skinCorner({ x: 6, y: 58, w: 150, h: 112, key: 'si' });
    b += sk.svg + `<g data-part="syringe">${PX.pen({ x: 62, y: 128, rot: 32, s: .96, col: INSULIN, level: lerp(1, .4, k) })}</g>`;
    b += `<g data-part="insulin">${[0, 1, 2].map(j => PX.ride(`M62 130 C${66 + j * 8} ${134 + j * 3} ${74 + j * 10} 142 ${84 + j * 14} ${f(sk.at.capY(84 + j * 14))} L156 ${f(sk.at.capY(156))}`, 2, k * 2 + j * .33, (x, y, a) => PX.ins(x, y, a * k, .42))).join('')}</g>`;
    const m = miniMembrane(176, 346, { bound: k, fusedN: lerp(0, 3, k), signal: k, key: 'mi' });
    b += m.svg + text(81, 188, 'under the skin', 'xs b') + text(261, 188, 'muscle cell', 'xs b');
    b += `<g ${fade(k)}>${lines(358, 72, 'xs b blue', 'insulin from', 'outside docks:', 'transporters', 'rise again')}</g>`;
  }
  if (kind === 'metformin') {
    const cx = 222, cy = 97, R = 92, liv = PX.liverOrgan({ x: 72, y: 16, s: .62, key: 'sm' }), pl = PX.liverPlate({ x: cx, y: cy, R, glyco: .5, phase: k, key: 'smh' }), src = pl.at.src;
    let body = pl.svg + sugarIn(cx - R, cx + R, pl.at.blood, Math.round(lerp(8, 5, k)), k * .5, 8, .7) + [[-11, -4], [0, 9], [11, -4]].map(([dx, dy]) => `<circle cx="${f(src[0] + dx)}" cy="${f(src[1] + dy)}" r="3.4" fill="${P.glucose.base}" stroke="${P.glucose.line}" stroke-width="1" opacity="${f(1 - .7 * k)}"/>`).join('');
    body += liverFlows(pl, { release: lerp(14, 6, k), ghost: 14 });
    b += liv.svg + magnifier({ from: { x: 52, y: 36, r: 7 }, to: { x: cx, y: cy, r: R }, body, id: 'ax-ig-met' }).svg + text(8, 96, 'liver', 'sm b', 'start');
    b += `<g data-part="drug">${PX.tablet(28, 140, 1.25, .25 + .75 * k)}${text(8, 178, 'metformin', 'sm b purple', 'start')}<g ${fade(k)}>${inhibit(`M50 142 C100 150 150 150 ${f(src[0] - 22)} ${f(src[1] + 4)}`, { w: 2.5, bar: 15 })}</g></g>`;
    b += `<g ${fade(k)}>${lines(326, 60, 'xs b blue', 'less new glucose', 'made, less let out;')}${lines(326, 116, 'xs muted', 'no push on', 'the pancreas')}</g>`;
  }
  if (kind === 'sulfonylurea') {
    // A beta cell close up, outside up: the cell membrane, cytoplasm below. In the membrane the ATP-sensitive potassium
    // channel (its pore, with SUR1 around it, where the drug docks) and a voltage-gated calcium channel. As the drug shuts
    // the potassium channel, potassium stops leaving, the cell depolarises (a pale wash), the calcium channel opens and
    // calcium enters, and insulin granules move up to the membrane, fuse and release insulin into the fluid outside.
    const my = 86, x1 = 350, kx = 50, cx = 196, bot = 186, cell = `M6 ${my} H${x1} V${bot - 12} Q${x1} ${bot} ${x1 - 12} ${bot} H18 Q6 ${bot} 6 ${bot - 12} Z`;
    b += `<g data-part="beta"><path d="${cell}" fill="${mix(mix(P.cytoplasm.hi, P.cytoplasm.base, .5), P.ui.blueWash, .5 * span(k, .2, .6))}" stroke="${P.cytoplasm.line}" stroke-width="1.5"/>${nucleus({ x: 122, y: 146, r: 25, key: 'ssn' }).svg.replace(/data-part="[^"]*"/g, '')}</g>`;
    b += PX.membrane(6, x1, my, 13);
    b += `<g data-part="channel">${channel({ kind: 'katp', open: 1 - k, plug: k, x: kx, y: my, s: .64, part: false }).svg}</g>` + channel({ kind: 'cav', open: span(k, .3, .6), ion: k > .3 ? 'ca' : null, x: cx, y: my, s: .64, part: false }).svg;
    if (k < .7) b += PX.ride(`M${kx} ${my + 30} L${kx} ${my - 18} C${kx} 62 84 62 120 56`, 2, k * 3, (x, y, a) => PX.ionG('k', x, y, a * (1 - k / .7), .85));
    if (k > .35) b += PX.ride(`M${cx - 38} 46 C${cx - 14} 46 ${cx} 54 ${cx} ${my - 14} L${cx} ${my + 54}`, 3, k * 3, (x, y, a) => PX.ionG('ca', x, y, a * clamp((k - .35) * 3), .85));
    const GR = [[326, 122], [296, 146], [264, 128], [240, 156], [326, 164], [286, 170], [172, 164], [76, 140]];
    let gr = '';
    GR.forEach(([gx, gy], i) => {
      if (i > 3) { gr += PX.granule(gx, gy, 7); return; }
      const u = clamp(k * 1.5 - i * .14), tx = 322 - i * 26;
      gr += PX.granule(lerp(gx, tx, u), lerp(gy, my + 12, u), 7, 1 - clamp((u - .85) * 6));
    });
    b += `<g data-part="beta">${gr}</g><g data-part="insulin">${[0, 1, 2, 3].map(i => PX.ride(`M${322 - i * 26} ${my - 10} C${324 - i * 22} 52 ${330 - i * 14} 38 ${346 - i * 6} 32`, 1, k * 2 + i * .29, (x, y, a) => PX.ins(x, y, a * clamp(k * 3 - i * .4), .45))).join('')}`;
    b += flow(362, 34, 470, 34, lerp(6, 14, k), INSULIN) + flowGhost(362, 34, 470, 34, 6) + '</g>';
    // each channel's name stands over its own channel; the ions pass beside the words
    b += lines(6, 20, k > .5 ? 'xs b purple' : 'xs b', 'potassium', k > .5 ? 'channel shut' : 'channel') + lead([cx + 18, 30], [cx + 10, my - 14]) + text(cx, 24, 'calcium channel', 'xs b');
    b += text(18, 180, 'beta cell', 'xs b', 'start');
    b += `<g ${fade(k)}>${lines(362, 82, 'xs b blue', 'insulin out,', 'even when', 'sugar is low')}</g>`;
  }
  if (kind === 'sglt2') {
    const row = kidneyRow(k * 2, { y: 6, h: 158, n: 2, blocked: k, key: 's2', glyphScale: 1.5 }), ly = row.at.lumen[1];
    b += row.svg + `<g data-part="sglt2">${row.slots.filter(q => q.kind === 'sglt').map(q => PX.drugG('plug', q.at[0], q.at[1] + 6, .95, k)).join('')}</g>`;
    b += `<g data-part="tubule">${PX.ride(`M14 ${f(ly + 4)} H466`, Math.round(2 + 7 * k), k * 3, (x, y, a) => PX.glu(x, y, a * lerp(.4, 1, k), .74))}</g>`;
    b += `<g ${fade(k)}>${text(6, 184, 'SGLT2 blocked: sugar stays in the fluid', 'xs b blue', 'start')}</g>` + text(474, 184, 'to urine →', 'xs b', 'end');
  }
  if (kind === 'glp1') {
    // the injected drug acts like GLP-1 at both places: the stomach's outlet and the islet
    const sto = PX.stomachOrgan({ x: 92, y: 34, s: 1, key: 'sg' }), isl = PX.isletLens({ x: 272, y: 104, r: 58, R: 73, glowBeta: k, dimAlpha: k * .85, key: 'sgi' }), [ox, oy] = [sto.at.out[0] - 26, sto.at.out[1] + 28];
    b += sto.svg + flow(ox, oy, ox, oy + 42, lerp(12, 4, k), P.ui.muted) + flowGhost(ox, oy, ox, oy + 42, 12) + isl.svg;
    b += `<g data-part="glp1">${PX.pen({ x: 174, y: 104, rot: 0, s: .9, col: P.glp1.base, level: lerp(1, .5, k) })}${PX.ride('M174 108 C172 124 154 126 136 118', 3, k * 2, (x, y, a) => PX.glp(x, y, a, .52))}${PX.ride('M174 108 C178 124 190 126 208 118', 3, k * 2 + .3, (x, y, a) => PX.glp(x, y, a, .52))}</g>`;
    b += text(186, 22, 'drug', 'xs b purple', 'start') + text(66, 154, 'stomach', 'xs b', 'start') + `<g ${fade(span(k, .2, .6))}>${text(44, 182, '↓ empties slower', 'xs b blue', 'start')}</g>`;
    const bc = isl.at.pick('beta', [.8, -.5]), ac = isl.at.pick('alpha', [.4, 1]);
    b += `<g ${fade(span(k, .2, .6))}>${lead([348, 48], bc)}${lines(354, 42, 'xs b blue', '↑ insulin, while', 'sugar is high')}${lead([348, 146], ac)}${lines(354, 152, 'xs b blue', '↓ glucagon')}</g>`;
  }
  if (kind === 'dpp4') {
    const q = incretinPicture(.3 + k * .5, { blocked: k, site: true }), A = q.at;
    b += q.svg + lead([A.dpp4[0], 70], [A.dpp4[0], A.dpp4[1] + 8]);
    b += `<g ${fade(1 - span(k, .3, .5))}>${text(150, 40, 'DPP-4', 'sm b', 'start')}${text(150, 62, 'cuts most GLP-1', 'xs muted', 'start')}</g>`;
    b += `<g ${fade(span(k, .5, .8))}>${PX.tablet(166, 16, .9, 1)}${text(186, 22, 'DPP-4 blocked:', 'sm b purple', 'start')}${text(150, 62, 'own GLP-1 lasts longer', 'sm b blue', 'start')}</g>`;
    b += flow(384, 130, 440, 130, lerp(6, 11, k), INSULIN, 'data-part="insulin"') + flowGhost(384, 130, 440, 130, 6) + text(386, 108, 'insulin', 'xs b teal', 'start') + `<g ${fade(span(k, .5, .8))}>${text(386, 164, '↑ more', 'xs b blue', 'start')}</g>`;
  }
  return b;
}

const CHANGES = {
  type1: { from: 'normal', to: () => GM.build('type1'), words: { g: ['↑ high, even fasting'], i: ['↓ almost none'] } },
  type2: { from: 'normal', to: () => GM.build('type2'), words: { g: ['↑ high'], i: ['↑ more, yet sugar stays high'] } },
  insulin: { from: 'type1', to: () => GM.build('type1', ['insulin']), words: { g: ['↓ back toward normal'], i: ['↑ from the injection'] } },
  metformin: { from: 'type2', to: () => GM.build('type2', ['metformin']), words: { g: ['↓ lower, fasting too'], i: ['↓ a little less'] } },
  sulfonylurea: { from: 'type2', to: () => GM.build('type2', ['sulfonylurea']), words: { g: ['↓ lower'], i: ['↑ more, even before the meal'] } },
  sglt2: { from: 'type2', to: () => GM.build('type2', ['sglt2']), words: { g: ['↓ lower'], i: ['↓ less needed'] } },
  glp1: { from: 'type2', to: () => GM.build('type2', ['glp1']), words: { g: ['↓ rises less'], i: ['↑ more after the meal'] } },
  dpp4: { from: 'type2', to: () => GM.build('type2', ['dpp4']), words: { g: ['↓ a little lower'], i: ['↑ a little more'] } },
};
const TITLE = { type1: 'Type 1 diabetes', type2: 'Type 2 diabetes', insulin: 'Insulin injections in type 1 diabetes', metformin: 'Metformin in type 2 diabetes', sulfonylurea: 'A sulfonylurea in type 2 diabetes', sglt2: 'An SGLT2 inhibitor in type 2 diabetes', glp1: 'A GLP-1 receptor agonist in type 2 diabetes', dpp4: 'A DPP-4 inhibitor in type 2 diabetes' };
const WHERE = {
  type1: 'Top: an islet in a lens; round immune cells, ringed in red, move in among its cells, the beta cells lose their granules and fade to empty dashed outlines while the alpha cells stay, and the insulin arrow shrinks to almost nothing inside its dashed outline. Bottom: the blood sugar curve lifts far above the healthy band, even before the meal, while the insulin curve stays flat near zero.',
  type2: 'Top: the membrane of a muscle or fat cell: insulin sits in both receptors with more of it waiting outside, but the signal arrow fades and only one of four vesicles puts its glucose transporter in the membrane; dashed outlines mark where the others would be. Bottom: blood sugar sits above the band before the meal and climbs much higher after it, while the insulin curve rises higher and later than normal.',
  insulin: 'Top: skin in section, an insulin pen’s needle passing through it into the fat below; insulin spreads into a capillary there. Beside it a muscle cell: insulin fills its receptor and glucose transporters rise into its membrane again. Bottom: the blood sugar curve falls from far above the band back toward the dashed normal curve, as insulin from the injection fills the insulin curve.',
  metformin: 'Top: the liver with one liver cell enlarged in a lens; a red bar runs from a metformin tablet to the small building blocks the cell makes new glucose from, which fade, and the arrow of glucose the cell lets out into the blood thins inside its dashed outline. Bottom: the blood sugar curve comes down, before the meal as well as after it, and the insulin curve falls a little.',
  sulfonylurea: 'Top: the membrane of a beta cell with a potassium channel and a calcium channel in it. The drug docks beside the potassium channel’s pore and shuts it, so potassium stops leaving; calcium enters through the other channel, insulin granules move up to the membrane and empty, and a thicker insulin arrow leaves over its dashed outline. Bottom: insulin rises, already before the meal, and the blood sugar curve comes down.',
  sglt2: 'Top: two kidney tubule cells between the blood above and the filtered fluid below; the drug sits in the SGLT2 carrier on the fluid side of each, struck through in red, so glucose stays in the fluid and runs on toward the urine. Bottom: the blood sugar curve comes down while the insulin curve falls a little: no extra insulin is needed.',
  glp1: 'Top: an injection pen releases GLP-1-like drug molecules toward the stomach and toward an islet in a lens. The stomach empties slower: the arrow at its outlet thins inside its dashed outline. In the islet the beta cells turn blue, more insulin while sugar is high, and the alpha cells dim, less glucagon. Bottom: the blood sugar curve rises less after the meal and the insulin curve rises higher.',
  dpp4: 'Top: two villi of the gut lining, one with the gut cell that releases GLP-1, and a vein leading to an islet in a lens. The drug, marked by a tablet, sits in the DPP-4 enzyme on the vessel lining, ringed in blue, so more of the body’s own GLP-1 travels on to the islet, whose beta cells turn blue and release more insulin. Bottom: blood sugar comes down a little and insulin rises a little.',
};
const AGAINST = { insulin: 'untreated type 1 diabetes' };
// A change of less than 4% reads as "about the same"; tools/lab-insulin-test.mjs holds every direction the lesson's sources
// give to more than that. A fall of less than 6% is "a little lower".
function rows(cur, ref) {
  const tr = (a, b, up = 'higher', down = 'lower') => { const r = (a + 1e-6) / (b + 1e-6); return r > 1.04 ? ['up', up] : r < .96 ? ['down', r > .94 ? `a little ${down}` : down] : ['same', 'about the same']; };
  const urine = r => r.series.reduce((a, s) => a + s.kidney, 0), peakI = r => Math.max(...r.series.map(s => s.I));
  const u1 = urine(cur), u0 = urine(ref);
  return [
    ['Blood sugar after the meal', ...tr(cur.peak.G, ref.peak.G)],
    ['Fasting blood sugar', ...tr(cur.fasting.G, ref.fasting.G)],
    ['Insulin after the meal', ...tr(peakI(cur), peakI(ref), 'more', 'less')],
    ['Glucose lost in urine', ...(u1 < .5 && u0 < .5 ? ['same', 'none'] : tr(u1, u0, 'more', 'less'))],
  ];
}
const describe = (cur, ref) => rows(cur, ref).map(([k, , w]) => `${k.toLowerCase()} ${w}`).join('; ');
function change(kind) {
  const c = CHANGES[kind];
  const p0 = () => GM.build(c.from);
  return {
    duration: 3000,
    render(t) {
      const k = ease.inOut(t), cur = run(GM.mix(p0(), c.to(), k)), start = run(p0()), a = span(t, .55, .9);
      const words = a > 0 ? { g: [c.words.g[0], 'xs b blue'], i: [c.words.i[0], 'xs b blue'] } : {};
      let b = site(kind, Math.min(1, k * 1.5));
      b += `<path d="M6 ${SITE_H} H474" stroke="${P.ui.rule}" stroke-width="1.25"/>`;
      b += mealChart(cur, { y: CH_Y, gH: 92, iH: 50, scale: [0, 300], ghost: NR, before: c.from === 'normal' ? null : start, words, hours: false, legend: c.from !== 'normal' });
      const ref = c.from === 'normal' ? NR : start;
      const label = `${TITLE[kind]}, drawn over a dashed curve for normal${c.from === 'normal' ? '' : ' and a dotted curve for the untreated disease'}. ${WHERE[kind]}`;
      return { svg: svg(label, b, { h: 420 }), readout: readoutList(rows(cur, ref), `Compared with ${c.from === 'normal' ? 'normal' : AGAINST[kind] || 'untreated type 2 diabetes'}`) };
    }
  };
}

/* ---------- The lesson's scenes, one per step kind ---------- */
const scenes = {
  fuel: { duration: 4000, loop: true, render: t => svg('An artery opened along its length, red cells and amber glucose rings drifting through it. Three branches carry glucose down into the brain, seen from its left side, a bundle of striped muscle fibres and a cluster of fat cells. Below, a gauge: its amber needle sits inside a narrow green healthy band.', fuelPicture(t), { h: 384 }) },
  meal: { duration: 5200, render: t => svg('The lining of the small intestine in section: three finger-shaped villi covered by a single layer of tall cells, a capillary loop inside each. Glucose from the meal passes through the covering cells into the loops, drains into the vein under them and rides away to the right, more and more of it. Below, a chart of the first two hours: blood sugar climbs from inside the healthy band to above it. Words say something has to clear it.', mealPicture(t), { h: 414 }) },
  pancreas: { duration: 5000, render: t => svg('The pancreas from the front, its head in the curve of the duodenum and its tail rising to the right. A lens on the tail enlarges one islet: packed beta cells holding insulin granules, alpha cells scattered among them, a capillary winding through, and the enzyme-making tissue of the pancreas all round. As glucose builds up in the blood below, the beta cells turn blue and insulin, drawn as two joined chains, leaves the islet into the blood.', pancreasPicture(t), { h: 418 }) },
  incretin: { duration: 4000, loop: true, render: t => svg('Two villi of the gut lining; among the covering cells of one sits a gut cell that releases GLP-1 into the capillary beside it. A vein carries GLP-1 to the right toward an islet in a lens. DPP-4, an enzyme standing on the vessel lining, cuts most of the GLP-1 molecules in two; those that get past it reach the islet, whose beta cells answer with more insulin, which leaves by a small vein.', incretinPicture(t), { h: 356 }) },
  doors: { duration: 5200, render: t => svg('The top of a muscle cell under a capillary full of glucose. Insulin settles into two insulin receptors in the cell membrane, whose inner ends gain phosphate marks; a dashed signal arrow runs to vesicles inside the cell, which rise and fuse with the membrane and leave their glucose transporters in it; glucose then passes through the transporters into the cell. Three numbered lines name the steps.', doorsPicture(t), { h: 404 }) },
  liver: { duration: 5000, render: t => svg('The liver from the front, its large right lobe on the left of the picture. A lens enlarges a liver cell under one of the liver’s own capillaries, which carries glucose and red cells; insulin sits on a receptor in the cell’s upper membrane. An amber arrow of glucose going into the cell widens and a branched glycogen granule grows from it, while the arrow of glucose the cell releases thins inside its dashed outline.', liverPicture(t), { h: 402 }) },
  feedback: { duration: 7000, render: t => svg('A chart of the hours after a meal draws itself from left to right over hour ticks. The blood sugar curve rises above the healthy band, the part above shaded amber; the insulin curve below rises a little later, its area shaded; blood sugar falls back into the band, and insulin eases off. Four numbered lines name the steps.', feedbackPicture(t), { h: 400 }) },
  glucagon: { duration: 5200, render: t => svg('Between meals. In an islet the alpha cells turn blue and release glucagon, which a vein carries into the liver. A lens enlarges a liver cell: its glycogen granule is broken down from the outside in, and new glucose is put together from three small building blocks. An amber arrow of glucose leaving the cell for the blood above it widens, and below, a gauge needle climbs from under the healthy band back into it.', glucagonPicture(t), { h: 418 }) },
  kidney: { duration: 4000, loop: true, render: t => svg('Two cells of a kidney tubule between a capillary above and the filtered fluid below. On the fluid side, among the fine folds of each cell’s brush border, an SGLT2 carrier takes glucose up together with sodium. On the blood side a second carrier lets glucose out toward the capillary and a pump moves sodium out. The fluid runs on to the right toward the urine with no glucose left in it.', kidneyScene(t), { h: 356 }) },
  diabetes: () => svg('The loop drawn round a circle with curved arrows, each step a small picture: a gauge with its needle high, blood sugar rises; an islet, beta cells release insulin; a cell membrane with an insulin receptor and glucose transporters, cells take in glucose; a gauge with its needle back in the band, blood sugar falls. Two red crosses mark where it fails: on the arrow from the islet, too little insulin, and at the insulin receptor, cells answer weakly.', diabetesPicture(), { h: 396 }),
  whole: () => svg('The body from the front with the organs in place. The brain uses glucose all the time; the gut adds it after meals and the liver between meals; muscle and fat take it in with insulin; the kidneys lose it only if blood sugar is very high; the pancreas sits behind the stomach and sends insulin, which lowers blood sugar, and glucagon, which raises it. A tube of blood is marked in blue as the key measure: fasting blood sugar.', wholePicture(), { h: 416 }),
  type1: change('type1'),
  type2: change('type2'),
  insulin: change('insulin'),
  metformin: change('metformin'),
  sulfonylurea: change('sulfonylurea'),
  sglt2: change('sglt2'),
  glp1: change('glp1'),
  dpp4: change('dpp4'),
};

/* ---------- Words for the sliders ---------- */
const timeWords = m => m === 0 ? 'at the meal' : m < 60 ? `${m} minutes after` : `${Math.floor(m / 60)} hour${m >= 120 ? 's' : ''}${m % 60 ? ` ${m % 60} minutes` : ''} after`;
const betaWords = v => v < 0.08 ? 'almost none' : v < 0.45 ? 'much less than normal' : v < 0.9 ? 'less than normal' : v <= 1.1 ? 'normal' : 'more than normal';
const sensWords = v => v < 0.35 ? 'very weakly' : v < 0.9 ? 'weakly' : v <= 1.1 ? 'normally' : 'more strongly than normal';
const mealWords = v => v < 0.05 ? 'no meal' : v < 0.7 ? 'small' : v <= 1.3 ? 'ordinary' : 'large';
const mgdl = g => `${Math.round(g)} mg/dL`;
const inBand = g => g >= band()[0] - .5 && g <= band()[1] + .5;
const bandWords = (r, t) => { const g = t < 0 ? r.fasting.G : r.at(t).G; return inBand(g) ? 'The marked moment sits inside the healthy band.' : `The marked moment sits ${g > band()[1] ? 'above' : 'below'} the healthy band.`; };
const chartSvg = (label, cur, o) => svg(label, mealChart(cur, { y: 6, gH: 150, iH: 70, ...o }), { h: 6 + CHART_H(150, 70) + 4 });

/* ---------- Clinical values ---------- */
let data = null;
const DIRECTION = { up: '↑ Expected increase', down: '↓ Expected decrease', none: '↔ Little or no change', variable: '↕ Variable' };
const hasRange = v => Number.isFinite(v.low) && Number.isFinite(v.high);
const domain = v => { const [lo, hi] = v.scale; return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
function statusFor(v, shown) {
  if (hasRange(v)) return shown < v.low ? 'below typical range' : shown > v.high ? 'above typical range' : 'inside typical range';
  const r = shown / v.typical;
  return Math.abs(r - 1) <= .1 ? 'close to the typical value' : r > 1 ? 'above the typical value' : 'below the typical value';
}
// How each cited state is applied to the model, and what its directions are compared with.
const BASE_OF = { insulin: 'type1', metformin: 'type2', sulfonylurea: 'type2', sglt2: 'type2', glp1: 'type2', dpp4: 'type2' };
function stateParams(id) {
  if (id === 'type1' || id === 'type2') return GM.build(id);
  if (BASE_OF[id]) return GM.build(BASE_OF[id], [id]);
  return GM.build('normal');
}
const againstParams = id => BASE_OF[id] ? GM.build(BASE_OF[id]) : GM.build('normal');
const cv = { state: 'normal', p: GM.build('normal'), time: 180, custom: false };
const cvValues = (r, t) => ({ glucoseAt: t < 0 ? r.fasting.G : r.at(t).G, fasting: r.fasting.G });
function updateClinical() {
  $('#clinical-time').value = cv.time; $('#clinical-time-label').textContent = timeWords(cv.time);
  $('#clinical-beta').value = cv.p.beta; $('#clinical-beta-label').textContent = betaWords(cv.p.beta);
  $('#clinical-sens').value = cv.p.sens; $('#clinical-sens-label').textContent = sensWords(cv.p.sens);
  const cur = run(cv.p), st = data?.states.find(s => s.id === cv.state), meal = cv.state === 'meal';
  const before = st && cv.state !== 'normal' && !meal && BASE_OF[cv.state] ? run(againstParams(cv.state)) : null;
  const label = `Illustrative model of blood sugar and insulin over the hours after a meal${st ? `, set to ${st.label}` : ''}${cv.custom ? ' and adjusted by hand' : ''}, over a dashed curve for normal${before ? ' and a dotted curve for the untreated disease' : ''}; a dot marks ${timeWords(cv.time)} the meal. ${bandWords(cur, cv.time)} Compared with normal: ${describe(cur, NR)}.`;
  $('#clinical-visual').innerHTML = chartSvg(label, cur, { ghost: NR, before, mark: cv.time });
  if (!data) return;
  const m = cvValues(cur, cv.time);
  const ref = meal ? { glucoseAt: cur.fasting.G, fasting: cur.fasting.G } : st && cv.state !== 'normal' ? cvValues(run(againstParams(cv.state)), cv.time) : null;
  const refWord = meal ? 'before the meal' : st && BASE_OF[cv.state] ? `untreated ${BASE_OF[cv.state] === 'type1' ? 'type 1' : 'type 2'} diabetes` : 'normal';
  for (const v of data.values) {
    const row = document.querySelector(`[data-cv="${v.id}"]`);
    if (!row) continue;
    const d = st?.shifts[v.id], dir = row.querySelector('.direction');
    const note = d && st.shiftNotes?.[v.id] ? `: ${st.shiftNotes[v.id]}` : '';
    dir.textContent = st ? (d ? `${DIRECTION[d]}, compared with ${st.comparedWith}${note}` : 'No direction given by the cited source for this row') : '';
    dir.classList.toggle('quiet', !d);
    row.querySelector('.evidence').textContent = st && st.evidence?.[v.id] ? `Why: ${st.evidence[v.id]}` : '';
    if (!v.modelKey) continue;
    const val = m[v.modelKey], shown = Math.round(val);
    row.querySelector('.reading').textContent = mgdl(val);
    const x = domain(v)(val), marker = row.querySelector('.marker');
    marker.setAttribute('x1', x); marker.setAttribute('x2', x);
    row.querySelector('.status').textContent = `Model: ${statusFor(v, shown)}`;
    const cmp = row.querySelector('.compare'), cm = row.querySelector('.cmp-marker');
    if (ref && !cv.custom) {
      const rv = ref[v.modelKey], rx = domain(v)(rv);
      cmp.textContent = `Model, ${refWord}: ${mgdl(rv)} (dashed line)`;
      cm.setAttribute('x1', rx); cm.setAttribute('x2', rx); cm.removeAttribute('visibility');
    } else { cmp.textContent = ''; cm.setAttribute('visibility', 'hidden'); }
  }
}
function setState(id) {
  cv.state = id; cv.custom = false; cv.p = stateParams(id);
  if (id === 'meal') cv.time = 45;
  $('#clinical-state').value = id;
  const s = data?.states.find(x => x.id === id);
  $('#state-summary').textContent = s ? `${s.label}: ${s.summary} The model now shows this${BASE_OF[id] ? `, applied to untreated ${BASE_OF[id] === 'type1' ? 'type 1' : 'type 2'} diabetes` : ''}.${s.modelNote ? ' ' + s.modelNote : ''}` : 'Normal teaching baseline.';
  $('#state-source').textContent = s ? `Source: ${s.where} [${s.source}]` : '';
  updateClinical(); announce();
}
$('#clinical-state').addEventListener('change', e => setState(e.target.value));
$('#clinical-reset').addEventListener('click', () => { cv.time = 180; setState('normal'); });
$('#clinical-time').addEventListener('input', e => { cv.time = Number(e.target.value); updateClinical(); announce(); });
for (const k of ['beta', 'sens']) {
  $('#clinical-' + k).addEventListener('input', e => {
    cv.p = { ...cv.p, [k]: Number(e.target.value) }; cv.custom = true;
    const s = data?.states.find(x => x.id === cv.state);
    $('#state-summary').textContent = s ? `Custom settings: ${s.label} with the model adjusted by hand. The arrows still describe ${s.label} alone.` : 'Custom model settings.';
    updateClinical(); announce();
  });
}
let announceTimer = 0;
function announce() {
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    if (!data) return;
    const r = run(cv.p), m = cvValues(r, cv.time);
    $('#cv-live').textContent = `Model: blood glucose ${timeWords(cv.time)} the meal ${mgdl(m.glucoseAt)}, fasting ${mgdl(m.fasting)}.`;
  }, 400);
}

/* ---------- Explore freely ---------- */
const ex = { preset: 'normal', drugs: new Set(), beta: 1, sens: 1, meal: 1, time: 45 };
function exploreParams() {
  let p = { ...GM.NORMAL, beta: ex.beta, sens: ex.sens, meal: ex.meal };
  for (const d of ['insulin', 'metformin', 'sulfonylurea', 'sglt2', 'glp1', 'dpp4']) if (ex.drugs.has(d)) p = GM.DRUGS[d](p);
  return p;
}
function bigChart(cur, ghost) {
  const L = 64, R = 462, T = 24, B = 250, Xb = t => L + t / UNTIL * (R - L), Y = g => B - clamp((g - 40) / 300, -0.02, 1.03) * (B - T);
  let b = `<rect x="${L}" y="${T}" width="${R - L}" height="${B - T}" fill="${P.ui.white}" stroke="${C.rule}"/>`;
  if (REFBAND) b += `<rect data-ref-band x="${L}" y="${f(Y(REFBAND[1]))}" width="${R - L}" height="${f(Y(REFBAND[0]) - Y(REFBAND[1]))}" fill="${BAND}"/>` + text(R - 6, Y(REFBAND[0]) + 17, `reference ${REFBAND[0]} to ${REFBAND[1]} mg/dL`, 'xs b green', 'end');
  for (let g = 50; g <= 340; g += 50) b += `<path d="M${L - 5} ${f(Y(g))} H${L}" stroke="${C.ink}"/>` + text(L - 9, Y(g) + 6, String(g), 'xs', 'end');
  for (let h = 0; h <= 4; h++) b += `<path d="M${f(Xb(h * 60))} ${B} V${B + 5}" stroke="${C.ink}"/>` + text(Xb(h * 60), B + 24, `${h} h`, 'xs');
  const pathOf = r => 'M' + r.series.filter((_, i) => i % 3 === 0 || i === UNTIL).map(s => `${f(Xb(s.t))} ${f(Y(s.G))}`).join(' L');
  b += `<path d="${pathOf(ghost)}" fill="none" stroke="${C.ink}" stroke-width="2" stroke-dasharray="6 5" opacity=".6"/>`;
  b += `<path data-explore-curve d="${pathOf(cur)}" fill="none" stroke="${SUGAR}" stroke-width="3.4"/>`;
  b += `<path d="M${f(Xb(ex.time))} ${T} V${B}" stroke="${C.muted}" stroke-dasharray="2 3"/><circle cx="${f(Xb(ex.time))}" cy="${f(Y(cur.at(ex.time).G))}" r="6" fill="${SUGAR}" stroke="${P.ui.white}" stroke-width="2"/>`;
  b += text(L, 16, 'blood glucose (mg/dL) ↑', 'xs b', 'start') + text(R, B + 48, 'hours after the meal →', 'xs b', 'end');
  return b;
}
function updateExplore() {
  for (const [id, words] of [['beta', betaWords], ['sens', sensWords], ['meal', mealWords]]) { $('#' + id).value = ex[id]; $(`#${id}-label`).textContent = words(ex[id]); }
  $('#time').value = ex.time; $('#time-label').textContent = timeWords(ex.time);
  const p = exploreParams(), cur = run(p), ghost = run({ ...NORMAL_P, meal: ex.meal });
  const drugs = [...ex.drugs].map(d => ({ insulin: 'insulin', metformin: 'metformin', sulfonylurea: 'a sulfonylurea', sglt2: 'an SGLT2 inhibitor', glp1: 'a GLP-1 receptor agonist', dpp4: 'a DPP-4 inhibitor' })[d]);
  const who = `${{ normal: 'a normal body', type1: 'type 1 diabetes', type2: 'type 2 diabetes' }[ex.preset]}${drugs.length ? ` with ${drugs.join(', ')}` : ''}`;
  const label = `Illustrative model of ${who}: blood sugar and insulin over the hours after the meal, over a dashed curve for normal; a dot marks ${timeWords(ex.time)} the meal. ${bandWords(cur, ex.time)} Compared with normal: ${describe(cur, ghost)}.`;
  $('#explore-visual').innerHTML = chartSvg(label, cur, { ghost, mark: ex.time }) + readoutList(rows(cur, ghost), 'Compared with normal');
  const lowest = Math.min(cur.fasting.G, ...cur.series.map(s => s.G));
  const urine = cur.series.reduce((a, s) => a + s.kidney, 0);
  const pt = cur.peak.t, when = pt === 0 ? 'at the meal' : `${timeWords(pt)} the meal`;
  $('#model-results').textContent = `Illustrative model output for ${who}: fasting ${mgdl(cur.fasting.G)} · peak ${mgdl(cur.peak.G)} ${when} · ${timeWords(ex.time)}${ex.time ? ' the meal' : ''}: ${mgdl(cur.at(ex.time).G)} · lowest ${mgdl(lowest)} · glucose lost in urine over four hours: ${urine < 0.5 ? 'none' : `${Math.round(urine)} mg/dL worth`}.`;
  $('#explore-chart').innerHTML = svg(`Illustrative chart of blood glucose over four hours after the meal, in mg/dL. Dashed: normal, fasting ${mgdl(ghost.fasting.G)}, peak ${mgdl(ghost.peak.G)}. Solid: ${who}, fasting ${mgdl(cur.fasting.G)}, peak ${mgdl(cur.peak.G)}.${REFBAND ? ` The shaded band is the quoted reference range, ${REFBAND[0]} to ${REFBAND[1]} mg/dL.` : ''}`, bigChart(cur, ghost), { h: 310 });
}
$$('#preset input').forEach(r => r.addEventListener('change', () => {
  ex.preset = r.value; const d = GM.build(r.value); ex.beta = d.beta; ex.sens = d.sens; updateExplore();
}));
$$('#drugs input').forEach(c => c.addEventListener('change', () => { if (c.checked) ex.drugs.add(c.value); else ex.drugs.delete(c.value); updateExplore(); }));
for (const id of ['beta', 'sens', 'meal', 'time']) $('#' + id).addEventListener('input', e => { ex[id] = Number(e.target.value); updateExplore(); });
$('#reset').addEventListener('click', () => {
  Object.assign(ex, { preset: 'normal', beta: 1, sens: 1, meal: 1, time: 45 }); ex.drugs.clear();
  $$('#drugs input').forEach(c => { c.checked = false; }); $('#preset input[value="normal"]').checked = true;
  updateExplore();
});

/* ---------- Reference data ---------- */
const clinicalControls = $$('#clinical select, #clinical input, #clinical button');
clinicalControls.forEach(el => { el.disabled = true; });
async function load() {
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error('Reference file unavailable');
    const loaded = await res.json();
    const g = loaded.values?.find(v => v.id === 'glucose');
    if (!g || !Number.isFinite(g.low) || !Number.isFinite(g.high) || !loaded.values.every(v => Array.isArray(v.scale))) throw new Error('Invalid reference data');
    data = loaded;
    REFBAND = [g.low, g.high];
    $('#disclaimer').textContent = data.disclaimer;
    const base = run(NORMAL_P);
    $('#baseline-note').textContent = `How the numbers are made: the teaching model settles overnight to a fasting level of ${mgdl(base.fasting.G)}, inside both quoted ranges, then eats one ordinary meal. Its blood glucose rises above the band for a while after eating, peaking near ${mgdl(base.peak.G)}, as the Figure 17.19 caption describes, and is back inside the band by ${timeWords(cv.time)}. The sizes of the disease and drug effects are illustrative; only their directions are meant to teach.`;
    for (const st of data.states) { const opt = document.createElement('option'); opt.value = st.id; opt.textContent = st.label; $('#clinical-state').append(opt); }
    for (const v of data.values) {
      const pos = domain(v), range = hasRange(v), typical = Number.isFinite(v.typical) && !range;
      const row = document.createElement('div');
      row.className = 'value-row'; row.dataset.cv = v.id;
      const left = document.createElement('div');
      left.innerHTML = '<h3></h3><div class="reading"></div><div class="status"></div><div class="compare"></div><div class="direction"></div>';
      left.querySelector('h3').textContent = `${v.label} (${v.unit})`;
      const right = document.createElement('div');
      const bandR = range ? `<rect class="band" x="${pos(v.low)}" y="12" width="${f(pos(v.high) - pos(v.low))}" height="22"/><path class="limit" d="M${pos(v.low)} 6 V40 M${pos(v.high)} 6 V40"/>` : '';
      const typ = typical ? `<path class="typical" d="M${pos(v.typical)} 8 V38"/>` : '';
      const marker = v.modelKey ? '<line class="cmp-marker" x1="20" x2="20" y1="2" y2="44" visibility="hidden"/><line class="marker" x1="20" x2="20" y1="4" y2="42"/>' : '';
      right.innerHTML = `<svg class="gauge" viewBox="0 0 400 46" role="img"><path class="track" d="M20 23 H380"/>${bandR}${typ}${marker}</svg><div class="key"></div>`;
      right.querySelector('svg').setAttribute('aria-label', `${v.label}: the source range as a shaded band${v.modelKey ? ', a solid marker for the current illustrative model and, when a state is compared, a dashed marker for what it is compared with' : ''}`);
      const [lo, hi] = v.scale;
      right.querySelector('.key').textContent = `${range ? `Source range ${v.low} to ${v.high} ${v.unit} (shaded)` : `Source typical value ${v.typical} ${v.unit} (tick; no range given)`} · bar runs ${lo} to ${hi} ${v.unit} · blue line: model`;
      const ev = document.createElement('div'); ev.className = 'evidence';
      const cite = document.createElement('div'); cite.className = 'citation';
      cite.textContent = `${v.where} [${v.source}]${v.note ? ' · ' + v.note : ''}`;
      row.append(left, right, ev, cite);
      $('#value-rows').append(row);
    }
    for (const [id, citation] of Object.entries(data.sources)) {
      const li = document.createElement('li'); li.textContent = `[${id}] ${citation}`;
      $('#sources').append(li);
    }
    clinicalControls.forEach(el => { el.disabled = false; });
  } catch (err) {
    data = null;
    REFBAND = null;
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = 'The reference file did not load. Reload the page to try again; the lesson and Explore freely still work on an illustrative model.';
  }
  updateClinical();
  updateExplore();
}

lesson({ scenes, before: load, onTab: { clinical: updateClinical, explore: updateExplore } });
