// Lesson 52: Tamponade and pulsus paradoxus. The kit (/lab/kit/kit.js) runs the page; this file holds the
// pictures, drawn with the shared art library (/lab/kit/art/), and the Clinical values and Explore freely tabs.
//
// Expected behaviour (a single lesson has no test runner: lab-check and lab-walk are its tests):
//   - Every picture is 480 wide and at most 420 tall, set in the kit's text classes, with no two labels
//     overlapping at any moment.
//   - Colour means one thing: oxygen-rich blood (the left ventricle) is red, oxygen-poor blood (the right
//     ventricle) the muted venous blue, the sac is fibrous cream around pale fluid. Kit blue is only ever a
//     change: an arrow, or the words that name it.
//   - The slice pictures (steps 3, 7, 9, 11, 13 and both reference tabs) cut across both ventricles inside the
//     sac. Their sizes come from model.js: each ventricle's filling, how far the septum bows, how much fluid
//     lies between heart and sac. A change step draws the normal slice as a dashed ghost.
//   - The pressure pictures (steps 6 and 10) and the arterial tracing (steps 8 and 12) are drawn from the
//     same model, as shares of its anchors, so a picture never prints a clinical number.
//   - No reference number lives in this file. The model's anchors come from clinical-values.json; if it
//     cannot load, the pictures run on a stated stand-in of plain ratios and the reference tabs say so.
import { lesson } from '/lab/kit/kit.js';
import { svg, text, clamp, lerp, ease, span, esc } from '/lab/kit/draw.js';
import { P, mix, f, smooth, offsetPath, artGhost, arrowFixed, leader } from '/lab/kit/art/core.js';
import { heartSection, sectionGeometry } from '/lab/kit/art/heart.js';
import { axes, curve, marker, bar } from '/lab/kit/art/chart.js';
import { nameSources } from '/lab/kit/sources.js';
import { anchorsFrom, solve, sacPressure, settingsFor } from './model.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const BLUE = P.ui.blue, INK = P.ui.ink, MUTED = P.ui.muted;
// pericardial fluid: a pale, clear tint, set apart from the cream of the fibrous sac
const FLUID = mix(P.space.ecf, P.water.base, 0.3);
const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;
const arrowB = (a, b, w = 3.5) => arrowFixed(a, b, { col: BLUE, w, head: { l: 11, w: 6.5 } });
const arrowK = (a, b, w = 2.5) => arrowFixed(a, b, { col: INK, w, head: { l: 9, w: 5.5 } });
const poly = pts => `M${pts.map(p => `${f(p[0])} ${f(p[1])}`).join(' L')} Z`;

/* ---------- The model's anchors ---------- */
// If clinical-values.json cannot load, the pictures run on plain ratios (the left side's filling pressure,
// stroke volume and heart rate each 1), said so on the page. They are shapes for the pictures, not values.
const STAND_IN = { sv: 1, hr: 1, sbp: 1, dbp: 0.65, ra: 0.45, rv: 0.55, la: 0.9, lv: 1, room: 1, alv: 0, alvDip: 0, fluidMax: 12, rest: 0 };
let anchors = { ...STAND_IN }, cv = null;
const run = (name, extra = {}) => solve(anchors, settingsFor(anchors, name, extra));

/* ---------- The slice across both ventricles, inside the sac ---------- */
// Seen from below, as in a scan: the left ventricle is the round chamber, the right ventricle the crescent on
// the viewer's left, the septum the wall they share. st: { lv, rvOut (how far the right free wall stands out,
// 1 = normal), septum (0 to 1, how far it bows into the left ventricle), grow (how far the sac has filled
// its spare room, 0 to 1), slow (0 to 1, a sac stretched over weeks) }.
const SL = { cx: 252, cy: 206, r0: 50, M: 89 ** 2 - 50 ** 2, depth: 40, rvWall: 8, span: 76, bow: 30, gap: 7, room: 14 };
const NA = 120, ANG = Array.from({ length: NA }, (_, i) => i / NA * 2 * Math.PI);
const offLeft = th => Math.abs(((th * 180 / Math.PI) % 360) - 180);
const taper = th => { const d = offLeft(th); return d < SL.span ? Math.cos(d / SL.span * Math.PI / 2) ** 0.8 : 0; };
const toward = th => Math.max(0, -Math.cos(th)) ** 3;
const ptAt = (r, th) => [SL.cx + r * Math.cos(th), SL.cy + r * Math.sin(th)];
function radii(st, th) {
  const r = SL.r0 * Math.sqrt(Math.max(0.12, st.lv)), ron = Math.sqrt(r * r + SL.M), dl = SL.bow * (st.septum || 0) * toward(th);
  const s = taper(th), rin = ron + SL.depth * st.rvOut * s;
  return { rc: r - dl, ro: ron - dl, ron, rin, s, rh: s > 0.02 ? Math.max(ron, rin + SL.rvWall * Math.min(1, s * 4)) : ron };
}
const NORMAL_ST = { lv: 1, rvOut: 1, septum: 0, grow: 0, slow: 0 };
const RV_ANG = Array.from({ length: 41 }, (_, i) => Math.PI + (i / 40 - 0.5) * 2 * SL.span * Math.PI / 180);
function sliceGeom(st) {
  const R = ANG.map(th => radii(st, th)), N0 = ANG.map(th => radii(NORMAL_ST, th));
  const extra = SL.gap + SL.room * clamp(st.grow || 0, 0, 1) * (1 + 1.6 * (st.slow || 0));
  const sac = smooth(ANG.map((th, i) => ptAt(Math.max(N0[i].rh + extra, R[i].rh + 3), th)), { closed: true });
  const lv = smooth(ANG.map((th, i) => ptAt(R[i].rc, th)), { closed: true });
  const heart = smooth(ANG.map((th, i) => ptAt(R[i].rh, th)), { closed: true });
  const RR = RV_ANG.map(th => radii(st, th));
  const rv = poly([...RV_ANG.map((th, i) => ptAt(RR[i].rin, th)), ...RV_ANG.map((th, i) => ptAt(RR[i].ro + 0.5, th)).reverse()]);
  const sep = RV_ANG.slice(6, 35), SR = sep.map(th => radii(st, th));
  const septum = poly([...sep.map((th, i) => ptAt(SR[i].ro, th)), ...sep.map((th, i) => ptAt(SR[i].rc, th)).reverse()]);
  const mid = radii(st, Math.PI), low = radii(st, Math.PI * 0.86);
  const sacAt = th => { const i = Math.round(((th % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) / (2 * Math.PI) * NA) % NA; return ptAt(Math.max(N0[i].rh + extra, R[i].rh + 3), ANG[i]); };
  return {
    sac, lv, heart, rv, septum,
    at: {
      lv: [SL.cx + 6, SL.cy], rv: ptAt((mid.rin + mid.ro) / 2, Math.PI * 1.1), septum: ptAt((low.rc + low.ro) / 2, Math.PI * 0.86),
      sac: sacAt(-Math.PI / 3), sacLow: sacAt(Math.PI * 0.42), fluid: ptAt((R[0].rh + Math.max(N0[0].rh + extra, R[0].rh + 3)) / 2, 0),
      lvEdge: ptAt(R[NA / 4].rc, Math.PI / 2), septumFace: ptAt(mid.rc, Math.PI), rvWall: ptAt(mid.rin, Math.PI),
    },
  };
}
const GEO_N = sliceGeom(NORMAL_ST);
function slice(st, { ghost = false, tube = 0 } = {}) {
  const g = sliceGeom(st);
  let b = `<g data-part="fluid"><path d="${g.sac}" fill="${FLUID}" stroke="none"/></g>`;
  b += `<path d="${g.heart}" fill="${P.myo.base}" stroke="${P.myo.line}" stroke-width="1.75"/>`;
  b += `<g data-part="septum"><path d="${g.septum}" fill="${P.septum.base}" stroke="none"/></g>`;
  b += `<g data-part="rv"><path d="${g.rv}" fill="${P.deoxy.base}" stroke="${P.deoxy.line}" stroke-width="1.1"/></g>`;
  b += `<g data-part="lv"><path d="${g.lv}" fill="${P.oxy.base}" stroke="${P.oxy.line}" stroke-width="1.1"/></g>`;
  b += `<g data-part="pericardium"><path d="${g.sac}" fill="none" stroke="${P.valve.line}" stroke-width="7"/><path d="${g.sac}" fill="none" stroke="${P.valve.base}" stroke-width="4.5"/></g>`;
  if (tube > 0) {
    // a drainage tube through the chest wall into the sac, low on the right
    const tip = g.at.sacLow, a = [tip[0] + 86, tip[1] + 64];
    b += `<g ${fade(tube)}><path d="M${f(a[0])} ${f(a[1])} L${f(tip[0] - 4)} ${f(tip[1] - 4)}" stroke="${P.valve.line}" stroke-width="7" stroke-linecap="round"/><path d="M${f(a[0])} ${f(a[1])} L${f(tip[0] - 4)} ${f(tip[1] - 4)}" stroke="${P.ui.white}" stroke-width="4" stroke-linecap="round"/></g>`;
  }
  if (ghost) b += `<g data-ghost="normal">${artGhost(GEO_N.lv)}${artGhost(GEO_N.rv)}${artGhost(GEO_N.sac)}</g>`;
  return { svg: b, at: g.at };
}
// The slice for a model result at a moment of the breath (0 out, 1 in).
const stOf = (m, phase = 0, a = anchors) => {
  const p = phase > 0.5 ? m.inn : m.out, k = phase > 0 && phase < 1 ? phase : null;
  const pick = key => k == null ? p[key] : lerp(m.out[key], m.inn[key], k);
  return { lv: pick('lv'), rvOut: pick('rvOut'), septum: pick('septum'), grow: clamp(m.values.fluid / a.room, 0, 1), slow: 0 };
};
// A small gauge of the sac's pressure, at the picture's right edge.
function sacGauge(level, { ghost = true, x = 430, y0 = 312, h = 150, words = true } = {}) {
  const k = clamp(level, 0, 1), top = y0 - h * k;
  let b = `<g data-part="sac-pressure"><rect x="${x - 10}" y="${y0 - h}" width="20" height="${h}" rx="4" fill="${P.ui.white}" stroke="${INK}" stroke-width="1.5"/>`;
  if (h * k > 4) b += `<rect x="${x - 7}" y="${f(top)}" width="14" height="${f(y0 - top - 2)}" rx="2" fill="${mix(P.valve.line, P.ui.white, 0.25)}"/>`;
  b += '</g>';
  if (ghost) b += artGhost(`M${x - 16} ${y0 - 2} H${x + 16}`);
  if (words) b += text(x, y0 + 28, 'sac', 'xs b') + text(x, y0 + 50, 'pressure', 'xs b');
  return b;
}
const gaugeLevel = m => (m.sac - anchors.rest) / (3.2 * anchors.lv);

/* ---------- Pressures while the heart fills: four chambers and the sac ---------- */
const BARS = [['ra', ['right', 'atrium'], 'deoxy'], ['rv', ['right', 'ventricle'], 'deoxy'], ['la', ['left', 'atrium'], 'oxy'], ['lv', ['left', 'ventricle'], 'oxy']];
const BX = [92, 188, 284, 380], BY = 318, BW = 58;
const bpx = v => 81 * v / anchors.lv;   // bar height: the left ventricle's normal filling pressure stands 81 tall
function barsPicture(pr, { ghost = null, words = [], wordsOp = 1 } = {}) {
  let b = text(16, 30, 'pressure while the heart fills', 'sm b', 'start');
  BARS.forEach(([k, name, mat], i) => {
    const x = BX[i] - BW / 2;
    b += `<g data-part="${k} pressures">${bar({ x, y: BY, w: BW, h: bpx(pr[k]), ghostH: ghost ? bpx(ghost[k]) : null, col: P[mat].base })}</g>`;
    b += text(BX[i], BY + 26, name[0], 'xs b') + text(BX[i], BY + 50, name[1], 'xs b');
  });
  b += `<path d="M40 ${BY} H418" stroke="${INK}" stroke-width="1.5"/>`;
  // the sac's own pressure, as a line across all four, named beyond the last bar
  const ys = BY - bpx(Math.max(0, pr.sac));
  b += `<g data-part="sac-pressure"><path d="M40 ${f(ys)} H418" stroke="${P.valve.line}" stroke-width="3" stroke-dasharray="2 5" stroke-linecap="round"/></g>`;
  b += text(420, f(ys - 6), 'the sac', 'xs b', 'start');
  words.forEach(([w, cls], i) => { b += `<g ${fade(wordsOp)}>${text(16, 58 + i * 24, w, cls, 'start')}</g>`; });
  return b;
}

/* ---------- The arterial pressure tracing over one breath ---------- */
const TR = { x0: 40, x1: 456, beats: 6, top: 112, low: 0.35, k: 300, base: 330 };
const py = p => TR.base - (p / anchors.sbp - TR.low) * TR.k;
const breathAt = tau => (1 - Math.cos(2 * Math.PI * tau)) / 2;   // 0 breathed out, 1 at the top of a breath in
const beatShape = u => u < 0.16 ? Math.sin(Math.PI * u / 0.32) : (Math.exp(-3.5 * (u - 0.16)) - Math.exp(-3.5 * 0.84)) / (1 - Math.exp(-3.5 * 0.84));
// m: { sOut, sIn, dOut, dIn } in the anchors' units. Returns the points and each beat's peak.
function tracePts(m, upTo = 1) {
  const pts = [], peaks = [], n = TR.beats * 24;
  for (let i = 0; i <= n * upTo; i++) {
    const tau = i / n, beat = Math.min(TR.beats - 1, Math.floor(tau * TR.beats)), u = tau * TR.beats - beat;
    const ph = breathAt((beat + 0.25) / TR.beats);
    const s = lerp(m.sOut, m.sIn, ph), d = lerp(m.dOut, m.dIn, ph);
    pts.push([lerp(TR.x0, TR.x1, tau), py(d + (s - d) * beatShape(u))]);
  }
  for (let j = 0; j < TR.beats; j++) { const tau = (j + 0.16) / TR.beats, ph = breathAt((j + 0.25) / TR.beats); peaks.push([lerp(TR.x0, TR.x1, tau), py(lerp(m.sOut, m.sIn, ph))]); }
  return { pts, peaks };
}
const traceOf = m => ({ sOut: m.out.sbp, sIn: m.inn.sbp, dOut: m.out.dbp, dIn: m.inn.dbp });
function tracePicture(m, { ghost = null, upTo = 1, cursor = null, words = [], wordsOp = 1, fall = false } = {}) {
  let b = `<rect x="${f(lerp(TR.x0, TR.x1, 0.25))}" y="52" width="${f((TR.x1 - TR.x0) / 2)}" height="${TR.base - 52}" fill="${P.ui.blueWash}" fill-opacity=".45"/>`;
  b += text(lerp(TR.x0, TR.x1, 0.5), 76, 'breathing in', 'xs b');
  b += text(TR.x0 + 4, 76, 'out', 'xs muted', 'start') + text(TR.x1 - 4, 76, 'out', 'xs muted', 'end');
  b += axes({ x0: TR.x0 - 16, y0: TR.base, x1: TR.x1 + 14, y1: 40, xLabel: '', yLabel: '', arrows: true });
  b += text(TR.x0 - 6, 30, 'pressure in an artery', 'sm b', 'start');
  b += text(TR.x1, TR.base + 28, 'time: one breath', 'xs muted', 'end');
  if (ghost) b += curve(tracePts(traceOf(ghost)).pts, { role: 'ghost' });
  const tr = tracePts(traceOf(m), upTo);
  b += curve(tr.pts, { role: 'live' });
  b += `<g data-part="systolic">${tr.peaks.filter(p => p[0] <= lerp(TR.x0, TR.x1, upTo) + 1).map(([x, y]) => marker(x, y, { col: P.ui.red, r: 4.5 })).join('')}</g>`;
  if (cursor != null) b += `<path d="M${f(lerp(TR.x0, TR.x1, cursor))} 86 V${TR.base}" stroke="${MUTED}" stroke-width="1.25" stroke-dasharray="3 3"/>`;
  if (fall) {
    // the fall in systolic pressure from the pause after breathing out to the top of a breath in, at the right margin
    const pOut = py(m.out.sbp), pIn = py(m.inn.sbp), x = TR.x1 - 6;
    b += `<path d="M${f(lerp(TR.x0, TR.x1, 0.06))} ${f(pOut)} H${x + 4}" stroke="${MUTED}" stroke-width="1.25" stroke-dasharray="3 3"/>`;
    b += `<path d="M${f(lerp(TR.x0, TR.x1, 0.45))} ${f(pIn)} H${x + 4}" stroke="${MUTED}" stroke-width="1.25" stroke-dasharray="3 3"/>`;
    if (pIn - pOut > 14) b += `<g ${fade(wordsOp)}>${arrowB([x, pOut + 2], [x, pIn - 2], 3)}</g>`;
  }
  words.forEach(([w, cls], i) => { b += `<g ${fade(wordsOp)}>${text(TR.x1, TR.base + 54 + i * 24, w, cls, 'end')}</g>`; });
  return b;
}
const TRACE_H = 396;

/* ---------- Step 1 and 2: the heart in its sac, in a four-chamber section ---------- */
const HS = { x: 122, y: 56, s: 1 };
const SIL_PIC = sectionGeometry.landmarks.silhouette.replace(/-?\d*\.?\d+\s+-?\d*\.?\d+/g, m => { const [a, c] = m.split(/\s+/).map(Number); return `${f(HS.x + a * HS.s)} ${f(HS.y + c * HS.s)}`; });
const SAC_SECTION = offsetPath(SIL_PIC, 11, 72), FILM_SECTION = offsetPath(SIL_PIC, 5, 72);
function sectionSac() {
  return `<g data-part="fluid"><path d="${SAC_SECTION}" fill="${FLUID}" stroke="none"/></g>`;
}
const sacBand = `<g data-part="pericardium"><path d="${SAC_SECTION}" fill="none" stroke="${P.valve.line}" stroke-width="7"/><path d="${SAC_SECTION}" fill="none" stroke="${P.valve.base}" stroke-width="4.5"/></g>`;
function sacStill() {
  let b = sectionSac();
  b += heartSection({ x: HS.x, y: HS.y, s: HS.s, parts: { heart: 'muscle' } }).svg;
  b += sacBand;
  b += text(16, 120, 'pericardium', 'sm b', 'start') + text(16, 142, 'the tough sac', 'xs muted', 'start') + leader([112, 128], [150, 148]);
  b += text(464, 44, 'pericardial fluid', 'sm b', 'end') + text(464, 66, 'a slippery film', 'xs muted', 'end') + leader([432, 80], [352, 236], { elbow: false });
  b += text(16, 372, 'heart muscle, cut open', 'sm b', 'start') + leader([120, 356], [176, 290]);
  return b;
}
function fillPicture(t) {
  // one beat: relax and fill (0 to 0.6), then squeeze and empty (0.6 to 1)
  const fillK = t < 0.6 ? ease.inOut(t / 0.6) : 1 - ease.inOut((t - 0.6) / 0.4), relax = t < 0.6;
  const vol = lerp(0.55, 1, fillK);
  let b = sectionSac();
  b += heartSection({ x: HS.x, y: HS.y, s: HS.s, volume: { lv: vol, rv: vol }, squeeze: relax ? 0 : Math.sin(Math.PI * (t - 0.6) / 0.4), valves: relax ? { tricuspid: 1, mitral: 1, aortic: 0, pulmonary: 0 } : { tricuspid: 0, mitral: 0, aortic: 1, pulmonary: 1 }, parts: { heart: 'muscle' } }).svg;
  b += sacBand;
  b += text(16, 36, 'relaxes and fills', relax ? 'sm b blue' : 'sm muted', 'start');
  b += text(464, 36, 'squeezes and empties', relax ? 'sm muted' : 'sm b blue', 'end');
  return { svg: b, stage: relax ? 'diastole: fills' : 'systole: empties' };
}

/* ---------- Step 3: the slice ---------- */
function sliceStill() {
  const s = slice(NORMAL_ST), a = s.at;
  let b = s.svg;
  b += text(16, 40, 'right ventricle', 'sm b', 'start') + leader([92, 48], a.rv, { elbow: true });
  b += text(464, 40, 'pericardium', 'sm b', 'end') + leader([400, 48], a.sac);
  b += text(16, 384, 'septum', 'sm b', 'start') + leader([78, 376], a.septum);
  b += text(464, 384, 'left ventricle', 'sm b', 'end') + leader([392, 370], a.lv);
  b += text(464, 200, 'fluid', 'xs b', 'end') + text(464, 222, 'a thin film', 'xs muted', 'end') + leader([416, 196], a.fluid, { elbow: false });
  return b;
}

/* ---------- Step 4: the sac stretches only so far ---------- */
const PV = { x0: 78, y0: 330, x1: 452, y1: 70, fmax: 1.5 };
const pvX = k => lerp(PV.x0, PV.x1 - 20, k / PV.fmax), pvY = p => PV.y0 - (p - anchors.rest) / (3.2 * anchors.lv) * (PV.y0 - PV.y1 - 20);
function stretchPicture(t) {
  const k = PV.fmax * ease.inOut(span(t, 0.05, 0.95));
  const pts = n => Array.from({ length: 61 }, (_, i) => { const x = PV.fmax * i / 60; return [pvX(x), pvY(sacPressure(anchors, x * anchors.room, n))]; });
  let b = axes({ x0: PV.x0, y0: PV.y0, x1: PV.x1, y1: PV.y1, xLabel: 'fluid added', yLabel: 'pressure in the sac', cls: 'sm b' });
  b += `<g data-part="slow">${curve(pts(1), { role: 'ref', col: MUTED })}</g>`;
  b += text(452, f(pvY(sacPressure(anchors, PV.fmax * anchors.room, 1)) - 14), 'stretched over weeks', 'xs muted', 'end');
  b += `<g data-part="sac-pressure">${curve(pts(0), { role: 'live' })}</g>`;
  const p = sacPressure(anchors, k * anchors.room, 0);
  b += marker(pvX(k), pvY(p), { col: P.ui.red });
  b += `<g ${fade(span(t, 0.1, 0.3))}>${text(100, 270, 'spare room: little rise', 'xs b', 'start')}</g>`;
  b += `<g ${fade(span(t, 0.62, 0.8))}>${text(344, 172, 'full: a steep rise', 'xs b', 'end')}</g>`;
  return b;
}

/* ---------- Step 5: the push that fills a chamber ---------- */
function pushStill() {
  const cx = 128, cy = 206, r = 44, R = 76;
  let b = `<circle cx="${cx}" cy="${cy}" r="${R + 14}" fill="${FLUID}"/>`;
  b += `<g data-part="pericardium"><circle cx="${cx}" cy="${cy}" r="${R + 14}" fill="none" stroke="${P.valve.line}" stroke-width="7"/><circle cx="${cx}" cy="${cy}" r="${R + 14}" fill="none" stroke="${P.valve.base}" stroke-width="4.5"/></g>`;
  b += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${P.myo.base}" stroke="${P.myo.line}" stroke-width="1.75"/>`;
  b += `<g data-part="lv"><circle cx="${cx}" cy="${cy}" r="${r}" fill="${P.oxy.base}" stroke="${P.oxy.line}" stroke-width="1.1"/></g>`;
  // blood pressing out from inside; almost nothing pressing in from the sac
  b += `<g data-part="inside">${[0, 90, 180, 270].map(d => { const a = d * Math.PI / 180; return arrowFixed([cx + 10 * Math.cos(a), cy + 10 * Math.sin(a)], [cx + (r - 4) * Math.cos(a), cy + (r - 4) * Math.sin(a)], { col: P.ui.white, w: 3, head: { l: 9, w: 5.5 } }); }).join('')}</g>`;
  b += text(cx, cy - R - 32, 'one ventricle, relaxing', 'xs b');
  // the three bars: inside, outside, and the difference that widens the chamber
  const x0 = 250, y0 = 318, h = 150, cols = [[P.oxy.base, 'inside'], [mix(P.valve.line, P.ui.white, 0.25), 'outside'], [BLUE, 'the push']];
  const hs = [h, 3, h - 3];
  hs.forEach((hh, i) => {
    const x = x0 + i * 80, part = i === 0 ? 'inside' : i === 1 ? 'sac-pressure' : 'push';
    b += `<g data-part="${part}"><rect x="${x}" y="${f(y0 - hh)}" width="40" height="${f(hh)}" rx="4" fill="${cols[i][0]}"/></g>`;
    b += text(x + 20, y0 + 26, cols[i][1], i === 2 ? 'xs b blue' : 'xs b');
  });
  b += `<path d="M238 ${y0} H466" stroke="${INK}" stroke-width="1.5"/>`;
  // the difference in plain words: what the inside pressure keeps once the outside presses back
  b += text(350, 96, 'the inside pressure, less', 'xs muted') + text(350, 120, 'what presses from outside,', 'xs muted') + text(350, 144, 'leaves the push', 'xs b blue');
  return b;
}

/* ---------- Step 7: breathing in, with a slack sac ---------- */
function breathPicture(t) {
  const ph = breathAt(t), m = run('normal', { phase: ph }), s = slice(stOf(m, ph)), a = s.at;
  let b = s.svg;
  b += text(16, 40, 'breathing in', ph > 0.5 ? 'sm b blue' : 'sm muted', 'start') + text(16, 64, 'breathing out', ph > 0.5 ? 'sm muted' : 'sm b', 'start');
  b += `<g data-part="return">${arrowK([50, 136], [a.rv[0] - 10, a.rv[1] - 14], 2.5 + 2 * ph)}</g>`;
  b += text(16, 100, 'blood back', 'xs b', 'start') + text(16, 122, 'from the body', 'xs b', 'start');
  b += `<g ${fade(span(ph, 0.4, 0.9))}>${text(16, 384, 'outer wall moves out', 'xs b blue', 'start')}${arrowB([a.rvWall[0] + 10, a.rvWall[1] + 30], [a.rvWall[0] - 10, a.rvWall[1] + 30], 3)}</g>`;
  b += `<g data-part="chest">${text(464, 40, 'chest pressure', 'xs b', 'end')}<rect x="414" y="60" width="32" height="18" rx="3" fill="${P.ui.white}" stroke="${INK}" stroke-width="1.5"/><rect x="417" y="63" width="${f(26 * (1 - 0.6 * ph))}" height="12" rx="2" fill="${MUTED}"/></g>`;
  b += text(464, 100, ph > 0.5 ? 'falls' : 'resting', ph > 0.5 ? 'xs b blue' : 'xs muted', 'end');
  return b;
}

/* ---------- Scenes ---------- */
const still = (label, draw, h) => () => svg(label, draw(), { h });
const SLICE_H = 400;
const normalPressures = () => run('normal').pressures;

function effusionScene() {
  return {
    duration: 4200,
    stages: [[0, 'fluid fills the spare room'], [0.45, 'pressure climbs: the chambers fill less']],
    render(t) {
      const e = ease.inOut(span(t, 0.05, 0.95)), m = solve(anchors, { fluid: 1.3 * e * anchors.room });
      const s = slice(stOf(m, 0), { ghost: true });
      let b = s.svg + sacGauge(gaugeLevel(m));
      const op = span(t, 0.55, 0.85);
      b += `<g ${fade(op)}>${text(16, 40, 'fluid presses in from outside', 'sm b blue', 'start')}${text(16, 64, 'the heart cannot relax fully', 'xs b', 'start')}</g>`;
      b += `<g ${fade(op)}>${text(16, 384, 'both ventricles fill less', 'sm b blue', 'start')}${arrowB([GEO_N.at.lvEdge[0], GEO_N.at.lvEdge[1] + 4], [s.at.lvEdge[0], s.at.lvEdge[1] + 4], 3)}</g>`;
      return svg('The slice across both ventricles inside the pericardium, drawn over a dashed outline of normal. Fluid gathers between the heart and the sac, first filling the sac\'s spare room, then raising the pressure in it, shown by the gauge at the right. Pressed from outside, the left ventricle and above all the thin right ventricle fill less than their dashed normal outlines.', b, { h: SLICE_H });
    },
  };
}
function equalizeScene() {
  return {
    duration: 3800,
    render(t) {
      const e = ease.inOut(span(t, 0.05, 0.9)), m = solve(anchors, { fluid: 1.3 * e * anchors.room });
      const b = barsPicture(m.pressures, { ghost: normalPressures(), words: [['all four rise and come together', 'sm b blue'], ['just above the sac\'s pressure', 'xs b']], wordsOp: span(t, 0.6, 0.9) });
      return svg('Bars for the pressure in each of the four chambers while the heart fills, over dashed outlines of their normal heights, with a dotted line for the pressure in the sac. As fluid gathers, the sac\'s line climbs from near zero and every bar rises with it, until all four stand at almost the same height, just above the sac\'s pressure.', b, { h: 384 });
    },
  };
}
function inspirationScene() {
  return {
    duration: 4600,
    stages: [[0, 'fluid gathers'], [0.42, 'a breath in']],
    render(t) {
      const e = ease.inOut(span(t, 0.02, 0.4)), ph = ease.inOut(span(t, 0.45, 0.92));
      const m = solve(anchors, { fluid: 1.3 * e * anchors.room, phase: ph }), s = slice(stOf(m, ph), { ghost: true }), a = s.at;
      let b = s.svg;
      b += `<g data-part="return">${arrowK([50, 136], [a.rv[0] - 10, a.rv[1] - 14], 2.5 + 2 * ph)}</g>`;
      b += text(16, 100, 'more blood back', 'xs b', 'start') + text(16, 122, 'on a breath in', 'xs b', 'start');
      const op = span(t, 0.6, 0.9);
      b += `<g ${fade(op)}>${text(16, 40, 'the septum bows into', 'sm b blue', 'start')}${text(16, 64, 'the left ventricle', 'sm b blue', 'start')}</g>`;
      b += `<g ${fade(op)}>${arrowB([GEO_N.at.septumFace[0] - 2, GEO_N.at.septumFace[1] - 46], [a.septumFace[0] + 2, a.septumFace[1] - 46], 3)}</g>`;
      b += `<g ${fade(op)}>${text(464, 384, 'the left ventricle fills less', 'sm b blue', 'end')}</g>`;
      return { svg: svg('The slice across both ventricles inside the pericardium, over a dashed outline of normal. First fluid gathers and squeezes both ventricles. Then, on a breath in, more blood reaches the right ventricle; its outer wall is held by the tight sac, so the septum bows into the left ventricle, which fills less.', b, { h: SLICE_H }), stage: t < 0.42 ? 'fluid gathers' : 'a breath in' };
    },
  };
}
function paradoxScene() {
  return {
    duration: 3800,
    render(t) {
      const e = ease.inOut(span(t, 0.05, 0.9)), m = solve(anchors, { fluid: 1.3 * e * anchors.room });
      const b = tracePicture(m, { ghost: run('normal'), fall: true, words: [['systolic pressure falls far more on a breath in', 'xs b blue']], wordsOp: span(t, 0.6, 0.9) });
      return svg('A tracing of the pressure in an artery over one breath, six beats, drawn over a dashed tracing of normal. As fluid gathers in the sac, the whole tracing sinks, and the beats during the breath in sink far lower than those while breathing out: a blue arrow at the right marks the larger fall in systolic pressure.', b, { h: TRACE_H });
    },
  };
}
function drainageScene() {
  return {
    duration: 5200,
    stages: [[0, 'fluid gathers'], [0.4, 'the tube drains it'], [0.8, 'the heart fills again']],
    render(t) {
      const up = ease.inOut(span(t, 0.02, 0.36)), down = ease.inOut(span(t, 0.46, 0.85));
      const fluid = lerp(0, 1.3, up) - lerp(0, 1.25, down);
      const m = solve(anchors, { fluid: fluid * anchors.room }), s = slice(stOf(m, 0), { ghost: true, tube: span(t, 0.38, 0.46) });
      let b = s.svg + sacGauge(gaugeLevel(m));
      if (t > 0.44 && t < 0.88) { const tip = s.at.sacLow; b += arrowK([tip[0] + 40, tip[1] + 18], [tip[0] + 84, tip[1] + 48], 3); }
      b += `<g ${fade(span(t, 0.4, 0.5))}>${text(16, 40, 'a tube lets the fluid out', 'sm b', 'start')}</g>`;
      b += `<g ${fade(span(t, 0.78, 0.95))}>${text(16, 384, 'the chambers fill again', 'sm b blue', 'start')}</g>`;
      return { svg: svg('The slice across both ventricles inside the pericardium, over a dashed outline of normal. Fluid gathers and squeezes both ventricles while the sac\'s pressure gauge rises. Then a drainage tube enters the sac from below right, the fluid runs out, the gauge falls back and both ventricles fill out to their dashed normal outlines.', b, { h: SLICE_H }), stage: t < 0.4 ? 'fluid gathers' : t < 0.8 ? 'the tube drains it' : 'the heart fills again' };
    },
  };
}

const scenes = {
  sac: still('A four-chamber cut through the heart, inside a cream-coloured sac that wraps it closely. A thin pale film of fluid lies between the sac and the heart\'s surface. Labels name the sac, the film of fluid and the cut heart muscle.', sacStill, 396),
  fill: { duration: 3000, loop: true, rest: 0.55, render: t => { const o = fillPicture(t); return { svg: svg('The same cut heart inside its sac, beating. First the muscle relaxes: the inlet valves open and the chambers widen and fill. Then it squeezes: the outlet valves open, the chambers shrink and the muscle darkens.', o.svg, { h: 396 }), stage: o.stage }; } },
  slice: still('A slice straight across both ventricles, seen from below. The round, thick-walled left ventricle full of red blood sits at the right; the thin crescent of the right ventricle, full of darker blood, wraps its left side; the septum is the wall between them. A cream sac with a thin film of fluid encloses both.', sliceStill, SLICE_H),
  stretch: { duration: 3600, render: t => svg('A graph of pressure in the sac against fluid added. The red curve stays nearly flat while the sac has spare room, then turns steeply upward once it is full; a dot climbs along it. A thinner grey curve, for a sac stretched over weeks, stays flat far longer.', stretchPicture(t), { h: 384 }) },
  push: still('A ring of heart muscle around one relaxing ventricle inside a sac with a thin film of fluid. White arrows show the blood pressing outward. Beside it, three bars: the pressure inside, tall; the pressure outside from the sac, almost none; and the blue difference between them, tall, which is the push that widens the chamber.', pushStill, 372),
  pressures: () => svg('Bars for the pressure in each of the four chambers while the heart fills: the right atrium and right ventricle are low, the left atrium and left ventricle higher. A dotted line for the pressure in the sac lies along the bottom, near zero.', barsPicture(normalPressures()), { h: 384 }),
  breath: { duration: 4000, loop: true, rest: 0.5, render: t => svg('The slice across both ventricles inside a slack sac, through one breath. On the breath in, the chest pressure gauge falls, a thicker arrow brings more blood back from the body to the right ventricle, and its outer wall moves outward; the left ventricle barely changes.', breathPicture(t), { h: SLICE_H }) },
  pulse: { duration: 4800, loop: true, rest: 1, render: t => svg('A tracing of the pressure in an artery over one breath: six beats, each rising to a peak, the systolic pressure, marked with a dot. The middle of the tracing, shaded, is the breath in, where the peaks dip a little lower than while breathing out.', tracePicture(run('normal'), { upTo: Math.max(0.02, t), cursor: t < 1 ? t : null }), { h: TRACE_H }) },
  effusion: effusionScene(),
  equalize: equalizeScene(),
  inspiration: inspirationScene(),
  paradox: paradoxScene(),
  drainage: drainageScene(),
};

/* ---------- Explore freely ---------- */
// The moments of a breath the slice can show: the pause after breathing out (no air flowing), partway in (air flowing in), the top of the breath in.
const PHASE = { out: 0, mid: 0.5, in: 1 };
const momentWords = ph => ph >= 1 ? 'at the top of a breath in' : ph > 0 ? 'partway through a breath in' : 'in the pause after breathing out';
const ui = () => ({ fluid: $('#fluid'), speed: $('#speed'), depth: $('#depth'), moment: $('#moment') });
const fluidAmount = () => anchors.fluidMax * (+ui().fluid.value / 100) ** 2;
function exploreSettings() {
  const u = ui();
  return { fluid: fluidAmount(), slow: u.speed.value === 'slow' ? 1 : 0, depth: +u.depth.value / 100, phase: PHASE[u.moment.value] ?? 0 };
}
const model = () => solve(anchors, exploreSettings());
const n0 = (x, d = 0) => (+x).toFixed(d);
const mmHg = x => `${n0(x, 1)} mmHg`;
function exploreSt(m, s) {
  const st = stOf(m, s.phase);
  st.grow = clamp(s.fluid / (anchors.room * (1 + 5 * s.slow)), 0, 1);
  st.slow = s.slow;
  return st;
}
function renderExplore() {
  const s = exploreSettings(), m = solve(anchors, s), u = ui();
  const g = slice(exploreSt(m, s), { ghost: true });
  const moment = momentWords(s.phase);
  $('#explore-visual').innerHTML = svg(`The slice across both ventricles inside the pericardium, ${moment}, over a dashed outline of normal: the left ventricle fills to ${n0(100 * m.now.lv)} percent of normal and the septum bows ${m.now.septum > 0.15 ? 'into it' : 'barely at all'}. A gauge at the right shows the pressure in the sac.`, g.svg + sacGauge(gaugeLevel(m)), { h: SLICE_H });
  $('#explore-trace').innerHTML = svg(`A tracing of the pressure in an artery over one breath with these settings, over a dashed tracing of normal. Systolic pressure falls by ${cv ? mmHg(m.fall) : n0(100 * m.fall / anchors.sbp, 1) + ' percent of normal systolic'} from the pause after breathing out to the top of a breath in.`, tracePicture(m, { ghost: run('normal'), fall: true }), { h: TRACE_H });
  $('#fluid-out').textContent = cv ? `${n0(s.fluid)} mL (model)` : `${n0(100 * s.fluid / anchors.fluidMax)}% of the slider`;
  $('#depth-out').textContent = `${u.depth.value}% of the lesson's breath`;
  if (!cv) { $('#model-results').textContent = 'The reference file did not load, so the pictures run on plain ratios and no model numbers are printed.'; return; }
  const p = m.pressures, normal = run('normal', { depth: s.depth });
  const rows = [
    ['Pressure in the sac', mmHg(p.sac)],
    ['Filling pressures (right atrium, right ventricle, left atrium, left ventricle)', `${mmHg(p.ra)}, ${mmHg(p.rv)}, ${mmHg(p.la)}, ${mmHg(p.lv)}`],
    ['Left ventricle filling, pause after breathing out / top of breath in', `${n0(100 * m.out.lv)}% / ${n0(100 * m.inn.lv)}% of normal`],
    ['Stroke volume, pause after breathing out / top of breath in', `${n0(m.out.sv)} / ${n0(m.inn.sv)} mL`],
    ['Systolic pressure, pause after breathing out / top of breath in', `${n0(m.out.sbp)} / ${n0(m.inn.sbp)} mmHg`],
    ['Fall in systolic pressure on the breath in', `${mmHg(m.fall)} (normal sac at this breath: ${mmHg(normal.fall)})`],
    ['Heart rate', `${n0(m.hr)} beats per minute`],
    ['Cardiac output', `${n0(m.values.co, 2)} L/min`],
  ];
  $('#model-results').innerHTML = `<b>${esc(s.slow ? 'Fluid gathered slowly' : 'Fluid gathered fast')}, ${esc(n0(s.fluid))} mL extra.</b> ` + rows.map(([k, v]) => `${esc(k)}: ${esc(v)}`).join(' · ') + '.';
}
function wireExplore() {
  const u = ui();
  for (const el of [u.fluid, u.depth]) el.addEventListener('input', update);
  for (const el of [u.speed, u.moment]) el.addEventListener('change', update);
  $('#drain').addEventListener('click', () => { u.fluid.value = 0; update(); });
  $('#reset').addEventListener('click', () => { u.fluid.value = 0; u.speed.value = 'fast'; u.depth.value = 100; u.moment.value = 'out'; update(); });
}
// Set the fluid slider for an amount (its scale is squared, for fine control of small amounts).
const setFluid = amount => { ui().fluid.value = f(100 * Math.sqrt(clamp(amount / anchors.fluidMax, 0, 1))); };

/* ---------- Clinical values ---------- */
const DIRECTION = { up: '↑ Expected to rise', down: '↓ Expected to fall', none: '↔ Expected to stay the same', variable: '↕ Can go either way' };
const fmtV = (v, x) => (+x).toFixed(v.decimals ?? 0);
const scaleFor = v => v.scale;
const posOf = v => { const [lo, hi] = scaleFor(v); return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
function statusFor(v, x) {
  const shown = +fmtV(v, x);
  if (v.kind === 'trigger') return shown < v.typical ? 'less than the amount that may trigger tamponade if it gathers fast' : 'at or above the amount that may trigger tamponade if it gathers fast';
  if (v.low != null && v.high != null) return shown < v.low ? 'below the typical range' : shown > v.high ? 'above the typical range' : 'inside the typical range';
  // close: how near counts as on the cited value (the row's own, else 2 percent of it)
  const close = v.close ?? Math.abs(v.typical) * 0.02;
  return Math.abs(x - v.typical) <= close ? 'close to the typical value' : x > v.typical ? 'above the typical value' : 'below the typical value';
}
// The state whose settings the controls now hold, or null (custom settings).
// Two states can share settings (tamponade and its equalized pressures): the one last chosen wins.
let selectedId = 'healthy';
function citedState() {
  if (!cv) return null;
  const s = exploreSettings();
  const fits = cv.states.filter(st => {
    const want = settingsFor(anchors, st.model.setting);
    // the slider moves in half steps of its squared scale, so a preset lands within about a mL of its setting
    return Math.abs(s.fluid - want.fluid) < 1.5 * anchors.room / 100 && s.slow === 0 && Math.abs(s.depth - 1) < 1e-9 && s.phase === st.model.phase;
  });
  return fits.find(st => st.id === selectedId) || fits[0] || null;
}
function applyState(id) {
  const st = cv.states.find(s => s.id === id), u = ui();
  if (!st) return;
  setFluid(settingsFor(anchors, st.model.setting).fluid);
  u.speed.value = 'fast'; u.depth.value = 100; u.moment.value = Object.keys(PHASE).find(k => PHASE[k] === st.model.phase) || 'out';
  selectedId = id;
  update();
}
function buildClinical() {
  $('#disclaimer').textContent = cv.disclaimer;
  const sel = $('#clinical-state');
  sel.innerHTML = cv.states.map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('') + '<option value="custom">Custom settings from Explore freely</option>';
  sel.addEventListener('change', e => { if (e.target.value !== 'custom') applyState(e.target.value); });
  $('#clinical-reset').addEventListener('click', () => applyState('healthy'));
  $('#states-note').textContent = cv.statesNote || '';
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
    right.querySelector('svg').setAttribute('aria-label', `${v.label}: ${range ? 'the cited range as a shaded band' : 'the cited value as a tick'}, and a blue marker for the teaching model`);
    const [lo, hi] = scaleFor(v);
    right.querySelector('.key').textContent = `${range ? `Cited range ${v.display} ${v.unit} (shaded)` : `Cited value ${v.display} ${v.unit} (tick; no range given)`} · bar runs ${fmtV(v, lo)} to ${fmtV(v, hi)} · blue line: model`;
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
  const s = exploreSettings(), m = solve(anchors, s), st = citedState();
  const sel = $('#clinical-state');
  sel.value = st ? st.id : 'custom';
  const moment = momentWords(s.phase);
  $('#clinical-visual').innerHTML = svg(`The teaching model now, ${moment}: the slice across both ventricles inside the pericardium, over a dashed outline of normal, with the sac's pressure gauge at the right.`, slice(exploreSt(m, s), { ghost: true }).svg + sacGauge(gaugeLevel(m)), { h: SLICE_H });
  $('#state-summary').textContent = st ? `${st.label}. ${st.summary}` : `Custom settings from Explore freely: ${n0(s.fluid)} mL of extra fluid, gathered ${s.slow ? 'slowly' : 'fast'}, ${moment}. No cited state matches, so no directions are shown.`;
  $('#state-evidence').innerHTML = st ? st.evidence.map(q => `<p>"${esc(q.excerpt)}" <span>${esc(q.where)} [${esc(q.source)}]</span></p>`).join('') + (st.basis ? `<p>${esc(st.basis)}</p>` : '') + (st.unstatedNote ? `<p>${esc(st.unstatedNote)}</p>` : '') : '<p>Custom settings: no cited state matches, so no directions are shown.</p>';
  for (const v of cv.values) {
    const row = document.querySelector(`[data-cv="${v.id}"]`);
    if (!row) continue;
    const x = m.values[v.modelKey];
    row.querySelector('.reading').textContent = `${fmtV(v, x)} ${v.unit}`;
    row.querySelector('.status').textContent = `Model: ${statusFor(v, x)}`;
    const mk = row.querySelector('.marker'), px = posOf(v)(x);
    mk.setAttribute('x1', px); mk.setAttribute('x2', px);
    const dir = row.querySelector('.direction'), d = st?.shifts?.[v.id];
    dir.textContent = !st ? '' : d ? `${DIRECTION[d]}: ${st.label.toLowerCase()}${st.against ? `, compared with ${st.against}` : ''}${st.shiftNotes?.[v.id] ? `. ${st.shiftNotes[v.id]}` : ''}` : st.reference ? 'The reference state: no direction' : 'No direction stated by the cited sources';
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
    for (const id of ['sv', 'hr', 'sbp', 'dbp', 'ra', 'rv', 'la', 'lv', 'room', 'alv', 'alvDip', 'sacRest']) if (typeof data.modelBaseline?.[id] !== 'number') throw new Error(`no ${id}`);
    if (typeof data.modelBaseline.controls?.fluidMax !== 'number') throw new Error('no fluidMax');
    cv = data;
    anchors = anchorsFrom(cv);
    buildClinical();
    nameSources($('#clinical'), $('#explore'));
  } catch (err) {
    cv = null;
    anchors = { ...STAND_IN };
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = `The reference file did not load (${err.message}). Reload the page to try again; the lesson and Explore freely run on plain ratios meanwhile.`;
  }
  wireExplore();
  update();
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
