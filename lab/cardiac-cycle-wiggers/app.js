// Lesson 40: The cardiac cycle in time. The kit (/lab/kit/kit.js) runs the page; this file holds the
// pictures, drawn with the shared art library (/lab/kit/art/), and the Clinical values and Explore freely tabs.
//
// Expected behaviour (a single lesson has no test runner: lab-check and lab-walk are its tests):
//   - Every picture is 480 wide and at most 420 tall, set in the kit's text classes, with no two labels
//     overlapping at any moment.
//   - The graphs are drawn from model.js, one beat of the left heart against time, in up to three stacked
//     panels that share one time axis: pressure (aorta and ventricle), a close-up of the low pressures
//     (atrium and ventricle) and the ventricle's volume.
//   - Colour means one thing: the aorta's pressure is red, the ventricle's ink, the atrium's amber and the
//     ventricle's volume green. A ring marks a valve opening and a filled dot a valve shutting. Kit blue is
//     only ever a change (an arrow and its words) or the moving "now" line; pale blue shades a phase.
//   - A "What changes it" step draws the normal beat as a dashed grey ghost and morphs the model from
//     normal (t = 0) to the changed state (t = 1); the change is named on the picture in blue.
//   - No reference number lives in this file. The model's settings come from clinical-values.json; if it
//     cannot load, the pictures say so instead of drawing on made-up numbers.
import { lesson } from '/lab/kit/kit.js';
import { svg, text, f, clamp, lerp, ease, span, readout, esc } from '/lab/kit/draw.js';
import { P, placeLabels, arrowFixed } from '/lab/kit/art/core.js';
import { leftHeart } from '/lab/kit/art/heart.js';
import { valveEvent } from '/lab/kit/art/chart.js';
import { NORMAL, beat } from './model.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const { ink: INK, blue: BLUE, red: RED, amber: AMBER, green: GREEN, ghost: GHOST, rule: RULE, panel: PANEL, blueWash: WASH, paper: PAPER, muted: MUTED } = P.ui;

/* ---------- The model, anchored by the data file ---------- */
let cv = null, base = null, NORM = null;
// The states a reader can apply in Clinical values: only model scenarios that a cited state in the data file
// matches, so every choice shows sourced directions. (Every scenario still drives its lesson step.)
let CHOICES = [];
function buildChoices() {
  CHOICES = Object.entries(base.scenarios).filter(([k]) => k !== "about" && cv.states.some(st => st.scenario === k)).map(([k, v]) => {
    const state = cv.states.find(st => st.scenario === k) || null;
    return { id: k, label: state ? state.label : v.label, settings: v.settings, state, note: v.note || "" };
  });
}
const choiceById = id => CHOICES.find(c => c.id === id) || null;
const scenarioOf = kind => base.scenarios[kind].settings;
const settingsOf = model => ({ ...NORMAL, ...(model || {}) });
// a state part of the way from normal (e = 0) to its full setting (e = 1)
const mixed = (model, e) => Object.fromEntries(Object.entries(settingsOf(model)).map(([k, v]) => [k, lerp(NORMAL[k], v, e)]));

/* ---------- Graph geometry ---------- */
const X0 = 52, X1 = 386, LX = 394;
const SPEC = {
  hi: { unit: 'mmHg', min: 0, max: 180, step: 40 },
  lo: { unit: 'mmHg', min: 0, max: 20, step: 5, name: 'close-up of the low pressures' },
  vol: { unit: 'mL', min: 20, max: 140, step: 40, name: 'blood in the ventricle' },
};
const COL = { ao: RED, lv: INK, la: AMBER, v: GREEN };
const NAME = { ao: 'aorta', lv: 'ventricle', la: 'atrium' };
const CLS = { ao: 'xs b red', lv: 'xs b', la: 'xs b amber' };
// the part each curve lights, per panel
const PART = { hi: { ao: 'ao', lv: 'lv' }, lo: { la: 'la', lv: 'lv' }, vol: { v: 'volume' } };
const SHOW = { hi: ['lv', 'ao'], lo: ['lv', 'la'], vol: ['v'] };

// list: [[panel key, height], ...] stacked from the top; each panel has a title row above it and a gap
// below it, so a tick label never meets the next panel's title (text boxes are about 22 tall).
const LINE = 22;
function layout(list) {
  let y = 8;
  const p = {};
  for (const [k, h] of list) {
    const s = SPEC[k], top = y + 26, bottom = top + h, yOf = v => bottom - (clamp(v, s.min, s.max) - s.min) / (s.max - s.min) * h;
    const st = s.step / (s.max - s.min) * h < 24 ? s.step * 2 : s.step, ticks = [];
    // no tick label right under the title row
    for (let v = Math.ceil(s.min / st) * st; v <= s.max + 1e-9; v += st) if (yOf(v) >= top + 16) ticks.push(v);
    p[k] = { ...s, key: k, h, row: y + 18, top, bottom, ticks, y: yOf };
    y = bottom + 12;
  }
  const keys = list.map(l => l[0]), last = p[keys[keys.length - 1]];
  return { p, keys, top: p[keys[0]].top, bottom: last.bottom, h: last.bottom + 32 };
}
// Points of a beat across a time window (the beat repeats if the window is longer).
function trace(b, win, upto = win, n = 240) {
  const end = clamp(upto, 0, win), k = Math.max(2, Math.round(n * end / win)), pts = [];
  for (let i = 0; i <= k; i++) { const t = end * i / k, q = b.at(t % b.T); q.t = t; pts.push(q); }
  return pts;
}
// A curve as path data. Values past the panel are clamped, except the ventricle in the close-up, which
// simply leaves the panel's top during systole (the line breaks there).
function pathOf(pts, key, pan, X, breakOut = false) {
  let d = '', pen = false;
  for (const q of pts) {
    const v = q[key];
    if (breakOut && v > pan.max) { pen = false; continue; }
    d += `${pen ? 'L' : 'M'}${f(X(q.t))} ${f(pan.y(v))}`;
    pen = true;
  }
  return d;
}
const live = d => `<path d="${d}" fill="none" stroke="${PANEL}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>`;
const stroke = (d, col, w = 3.25) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const ghostLine = d => `<path d="${d}" fill="none" stroke="${GHOST}" stroke-width="3" stroke-dasharray="6 5" stroke-linejoin="round"/>`;
const dot = (x, y, col, r = 4.5) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${col}" stroke="${P.ui.white}" stroke-width="2"/>`;

/** The graph. opts: panels [[key, h]], b (the live beat), ghost (the normal beat or null), win (seconds
 *  across), show { panel: [curve keys] }, upto { curve key: time drawn to }, bands [{ from, to, part, fill }],
 *  events (valve markers), lines (event lines), cursor (time), names (panel names), labels (curve names). */
function graph(o) {
  const L = layout(o.panels), win = o.win, X = t => X0 + t / win * (X1 - X0);
  const show = { ...SHOW, ...(o.show || {}) }, b = o.b, g = o.ghost, ref = g || b;
  let s = '';
  // phase bands, behind everything
  for (const bd of o.bands || []) s += `<rect data-part="${bd.part}" x="${f(X(bd.from))}" y="${f(L.top - 2)}" width="${f(X(bd.to) - X(bd.from))}" height="${f(L.bottom - L.top + 2)}" fill="${bd.fill || WASH}" fill-opacity="${bd.op ?? 0.6}"/>`;
  // valve event lines, through every panel
  if (o.lines) for (let k = 0; k * b.T < win; k++) for (const t of Object.values(b.ev)) { const tt = t + k * b.T; if (tt <= win) s += `<path d="M${f(X(tt))} ${f(L.top - 2)} V${f(L.bottom)}" stroke="${RULE}" stroke-width="1.25" stroke-dasharray="3 3"/>`; }
  // axes
  for (const k of L.keys) {
    const pan = L.p[k];
    s += `<path d="M${X0} ${f(pan.top - 4)} V${f(pan.bottom)} H${X1 + 2}" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
    for (const v of pan.ticks) s += `<path d="M${X0 - 5} ${f(pan.y(v))} H${X0}" stroke="${INK}" stroke-width="1.5"/>` + text(X0 - 9, pan.y(v) + 6, v, 'xs', 'end');
    s += text(8, pan.row, pan.unit, 'xs muted', 'start');
    if (pan.name && o.names !== false) s += text(X0 + 16, pan.row, pan.name, 'xs muted', 'start');
  }
  const tStep = win > 1.05 ? 0.4 : 0.2;
  for (let t = 0; t <= win + 1e-9; t += tStep) s += `<path d="M${f(X(t))} ${f(L.bottom)} V${f(L.bottom + 5)}" stroke="${INK}" stroke-width="1.5"/>` + text(X(t), L.bottom + 21, f(t), 'xs');
  s += text(LX, L.bottom + 21, 'seconds', 'xs muted', 'start');
  // curves: the ghost under the live beat
  const gPts = g ? trace(g, win) : null, bPts = trace(b, win);
  for (const k of L.keys) {
    const pan = L.p[k];
    for (const key of show[k]) {
      const brk = k === 'lo' && key === 'lv';
      if (gPts) s += `<g data-ghost="normal">${ghostLine(pathOf(gPts, key, pan, X, brk))}</g>`;
      const pts = o.upto?.[key] != null ? trace(b, win, o.upto[key]) : bPts, d = pathOf(pts, key, pan, X, brk);
      s += `<g data-part="${PART[k][key]}">${live(d)}${stroke(d, COL[key])}</g>`;
    }
  }
  // valve events: aortic on the aorta's curve, mitral on the atrium's (or the ventricle's, without the close-up)
  if (o.events) {
    let ao = '', mi = '';
    for (let k = 0; k * b.T < win; k++) {
      const at = t => t + k * b.T, ok = t => at(t) <= win + 1e-9;
      if (L.p.hi && show.hi.includes('ao')) {
        if (ok(b.ev.ao)) ao += valveEvent(X(at(b.ev.ao)), L.p.hi.y(b.at(b.ev.ao).ao), true, { col: RED });
        if (ok(b.ev.ac)) ao += valveEvent(X(at(b.ev.ac)), L.p.hi.y(b.at(b.ev.ac).ao), false, { col: RED });
      }
      const mp = L.p.lo || L.p.hi, mk = L.p.lo ? 'la' : 'lv', mc = L.p.lo ? AMBER : INK;
      if (mp) {
        if (ok(b.ev.mc)) mi += valveEvent(X(at(b.ev.mc)), mp.y(b.at(b.ev.mc)[mk]), false, { col: mc });
        if (ok(b.ev.mo)) mi += valveEvent(X(at(b.ev.mo)), mp.y(b.at(b.ev.mo)[mk]), true, { col: mc });
      }
    }
    if (ao) s += `<g data-part="aortic-events">${ao}</g>`;
    if (mi) s += `<g data-part="mitral-events">${mi}</g>`;
  }
  // curve names, in the column right of the plot, at the height the reference curve ends
  if (o.labels !== false) {
    const end = ref.at(win % ref.T);
    if (L.p.hi) {
      if (show.hi.includes('ao')) s += text(LX, L.p.hi.y(end.ao) + 6, NAME.ao, CLS.ao, 'start');
      if (show.hi.includes('lv')) s += text(LX, L.p.hi.y(end.lv) + 2, NAME.lv, CLS.lv, 'start');
    }
    if (L.p.lo) {
      if (show.lo.includes('la')) s += text(LX, L.p.lo.y(end.la) - 7, NAME.la, CLS.la, 'start');
      if (show.lo.includes('lv')) s += text(LX, L.p.lo.y(end.lv) + 15, NAME.lv, CLS.lv, 'start');
    }
  }
  // the moving "now" line, with a dot on every live curve
  if (o.cursor != null) {
    const x = X(o.cursor), q = b.at(o.cursor % b.T);
    s += `<path d="M${f(x)} ${f(L.top - 4)} V${f(L.bottom)}" stroke="${BLUE}" stroke-width="2"/>`;
    for (const k of L.keys) for (const key of show[k]) { const v = q[key]; if (!(k === 'lo' && key === 'lv' && v > L.p.lo.max)) s += dot(x, L.p[k].y(v), COL[key]); }
  }
  return { s, L, X };
}
// The key to the valve markers, right-aligned in a title row.
function valveKey(y) {
  return valveEvent(332, y - 6, true) + text(342, y, 'opens', 'xs', 'start') + valveEvent(406, y - 6, false) + text(416, y, 'shuts', 'xs', 'start');
}
// A change of level named in the column right of the plot: dashed grey guide at the normal level, blue
// guide at the new one, a blue arrow between them and the words beside it.
function levelChange(pan, from, to, x, words, op = 1) {
  const y0 = pan.y(from), y1 = pan.y(to), dir = Math.sign(y1 - y0) || 1;
  const start = Math.abs(y1 - y0) < 16 ? y1 - dir * 16 : y0;
  let s = `<path d="M${f(x)} ${f(y0)} H${LX + 6}" stroke="${GHOST}" stroke-width="1.5" stroke-dasharray="4 4"/><path d="M${f(x)} ${f(y1)} H${LX + 6}" stroke="${BLUE}" stroke-width="1.5"/>`;
  s += arrowFixed([LX + 4, start], [LX + 4, y1], { col: BLUE, w: 3, head: { l: 9, w: 5.5 } });
  // the words sit above the higher of the two lines, beside the arrow
  const ty = Math.min(y0, y1) - 6 - (words.length - 1) * LINE;
  words.forEach((w, i) => { s += text(LX + 14, ty + i * LINE, w, 'xs b blue', 'start'); });
  return `<g data-delta opacity="${f(op)}">${s}</g>`;
}
const errorPic = () => svg('The model settings did not load, so this picture cannot be drawn. Reload the page to try again.', text(240, 60, 'The model did not load: reload the page.', 'sm b red'), { h: 100 });
const need = fn => (...a) => (base ? fn(...a) : errorPic());

/* ---------- Step 1: the left heart ---------- */
const LH = leftHeart({ x: 16, y: 54, s: 1.12, rv: false });
const VOL_K = 120;   // the drawing's own full size: model volumes are drawn as a share of the normal beat's fullest
const heartVol = v => VOL_K * v / NORM.edv;
function heartStill() {
  const h = LH.still({ volume: VOL_K * 0.92, mitral: 1, aortic: 0 });
  const labels = placeLabels([
    { text: 'left atrium', at: h.at.atrium }, { text: 'mitral valve', at: h.at.mitral },
    { text: 'left ventricle', at: LH.bloodAt({ volume: VOL_K * 0.92, mitral: 1, aortic: 0 }) }, { text: 'aortic valve', at: h.at.aortic }, { text: 'aorta', at: h.at.aorta },
  ], { column: 284, top: 56, bottom: 330 });
  return text(240, 32, 'the left side of the heart', 'sm b') + h.svg + labels.map(l => l.leader + l.svg).join('');
}

/* ---------- Step 2: valves move with the pressures ---------- */
const PHASE_WORDS = {
  atrial: 'the atrium squeezes: a last top-up', ivc: 'the ventricle squeezes: both valves shut', ejection: 'blood is pushed into the aorta',
  ivr: 'the ventricle relaxes: both valves shut', filling: 'the ventricle fills from the atrium',
};
const phaseAt = (b, t) => t < b.ev.mc ? 'atrial' : t < b.ev.ao ? 'ivc' : t < b.ev.ac ? 'ejection' : t < b.ev.mo ? 'ivr' : 'filling';
// how open a valve is at time t, easing over a fiftieth of a second at each end
// the easing edge is a share of isovolumic contraction, so the valve has moved by the time the phase ends
const EDGE = () => NORM.ivc * 0.6;
const openness = (t, from, to, edge = 0.02) => clamp(Math.min((t - from) / edge, (to - t) / edge, 1), 0, 1);
let valveLabels = null;
function valvesPicture(t) {
  const b = NORM, tb = t * b.T, q = b.at(tb), ph = phaseAt(b, tb);
  const mitral = Math.max(openness(tb, b.ev.mo, b.T + EDGE(), EDGE()), openness(tb, -EDGE(), b.ev.mc, EDGE())), aortic = openness(tb, b.ev.ao, b.ev.ac, EDGE());
  const squeeze = ph === 'ivc' || ph === 'ejection' ? clamp((tb - b.ev.mc) / (b.ivc + EDGE()), 0, 1) : ph === 'ivr' ? clamp(1 - (tb - b.ev.ac) / b.ivr, 0, 1) : 0;
  const h = LH.still({ volume: heartVol(q.v), mitral, aortic, squeeze, inflow: mitral, outflow: aortic, phase: (t * 3) % 1 });
  if (!valveLabels) valveLabels = placeLabels([{ text: 'mitral valve', at: LH.at.mitral, sub: 'shut' }, { text: 'aortic valve', at: LH.at.aortic, sub: 'shut' }], { column: 284, top: 56, bottom: 330 });
  let s = text(240, 32, PHASE_WORDS[ph], 'xs b') + h.svg;
  valveLabels.forEach((l, i) => {
    const open = (i === 0 ? mitral : aortic) > 0.5;
    s += l.leader + text(l.x, l.y, l.text, 'sm b', 'start') + text(l.x, l.y + LINE, open ? 'open' : 'shut', `xs b${open ? ' blue' : ' muted'}`, 'start');
  });
  return s;
}

/* ---------- Building the graph (steps 3 to 7) ---------- */
const W1 = () => NORM.T;
function sysDiaBands(b) {
  return [{ from: 0, to: b.ev.mc, part: 'diastole', fill: PAPER, op: 1 }, { from: b.ev.mc, to: b.ev.ac, part: 'systole' }, { from: b.ev.ac, to: b.T, part: 'diastole', fill: PAPER, op: 1 }];
}
function lvpPicture(t) {
  const b = NORM, upto = t * b.T;
  const g = graph({ panels: [['hi', 200]], b, win: W1(), show: { hi: ['lv'] }, upto: { lv: upto }, bands: sysDiaBands(b), cursor: t < 1 ? upto : null, labels: t >= 1 });
  const X = g.X, row = g.L.p.hi.row;
  return { s: g.s + text(X((b.ev.mc + b.ev.ac) / 2), row, 'systole', 'xs b', 'middle') + text(X((b.ev.ac + b.T) / 2), row, 'diastole', 'xs b', 'middle'), h: g.L.h };
}
function aortaPicture(t) {
  const b = NORM, upto = t * b.T;
  const g = graph({ panels: [['hi', 200]], b, win: W1(), upto: { ao: upto }, cursor: t < 1 ? upto : null, labels: t >= 1 });
  const pan = g.L.p.hi, X = g.X;
  let s = g.s;
  // the aorta's highest and lowest points, once its curve has been drawn past them
  let peak = { t: 0, ao: 0 };
  for (let i = 0; i <= 200; i++) { const q = b.at(b.ev.ao + b.ej * i / 200); if (q.ao > peak.ao) peak = { t: q.t, ao: q.ao }; }
  const low = b.at(b.ev.ao);
  if (upto >= peak.t) s += `<g data-part="aosys">${dot(X(peak.t), pan.y(peak.ao), RED, 5)}${text(X(peak.t), pan.y(peak.ao) - 26, 'systolic', 'xs b red')}</g>`;
  if (upto >= b.ev.ao) s += `<g data-part="aodia">${dot(X(b.ev.ao), pan.y(low.ao), RED, 5)}${text(X(b.ev.ao) + 10, pan.y(low.ao) + 30, 'diastolic', 'xs b red', 'start')}</g>`;
  return { s, h: g.L.h };
}
function aorticValveStill() {
  const b = NORM, g = graph({ panels: [['hi', 200]], b, win: W1(), events: true }), pan = g.L.p.hi, X = g.X;
  // the notch's lowest point, found on the curve
  let nt = b.ev.ac;
  for (let i = 0; i <= 60; i++) { const t = b.ev.ac + 0.05 * i / 60; if (b.at(t).ao < b.at(nt).ao) nt = t; }
  const nx = X(nt), ny = pan.y(b.at(nt).ao), tx = 296, ty = pan.y(150);
  let s = g.s + valveKey(pan.row);
  s += `<g data-part="notch"><path d="M${tx - 4} ${f(ty + 6)} L${f(nx + 2)} ${f(ny - 4)}" stroke="${INK}" stroke-width="1.25"/><circle cx="${f(nx)}" cy="${f(ny)}" r="3" fill="${INK}"/>${text(tx, ty, 'dicrotic notch', 'xs b', 'start')}</g>`;
  return { s, h: g.L.h };
}
function atrialStill() {
  const g = graph({ panels: [['hi', 150], ['lo', 130]], b: NORM, win: W1(), events: true });
  return { s: g.s + valveKey(g.L.p.hi.row), h: g.L.h };
}
function volumeStill() {
  const b = NORM, g = graph({ panels: [['hi', 150], ['vol', 150]], b, win: W1() }), v = g.L.p.vol, X = g.X;
  const ye = v.y(b.edv), ys = v.y(b.esv);
  let s = g.s;
  s += `<path d="M${X0} ${f(ye)} H${LX + 4} M${X0} ${f(ys)} H${LX + 4}" stroke="${MUTED}" stroke-width="1.25" stroke-dasharray="3 4"/>`;
  s += `<g data-part="edv">${dot(X(b.ev.mc), ye, GREEN, 5)}${text(X(b.ev.mc) + 10, ye - 9, 'end-diastolic volume', 'xs b green', 'start')}</g>`;
  s += `<g data-part="esv">${dot(X(b.ev.ac), ys, GREEN, 5)}${text(X(b.ev.ac) - 20, ys + 24, 'end-systolic volume', 'xs b green', 'middle')}</g>`;
  s += `<g data-part="sv"><path d="M${LX + 4} ${f(ye)} H${LX + 12} V${f(ys)} H${LX + 4}" fill="none" stroke="${INK}" stroke-width="1.75"/>${text(LX + 18, (ye + ys) / 2 - 5, 'stroke', 'xs b', 'start')}${text(LX + 18, (ye + ys) / 2 - 5 + LINE, 'volume', 'xs b', 'start')}</g>`;
  return { s, h: g.L.h };
}

/* ---------- Phase by phase (steps 8 to 11) ---------- */
function phaseStill(kind) {
  const b = NORM, ev = b.ev;
  if (kind === 'filling') {
    const rapidEnd = b.rapidEnd;
    const g = graph({ panels: [['lo', 130], ['vol', 150]], b, win: W1(), events: true, names: false, bands: [{ from: 0, to: ev.mc, part: 'kick' }, { from: ev.mo, to: rapidEnd, part: 'rapid' }, { from: rapidEnd, to: b.T, part: 'slow', fill: PAPER, op: 1 }] });
    const lo = g.L.p.lo, X = g.X, y1 = lo.top + 20;
    let s = g.s + text(X0 + 16, lo.row, 'atrial contraction', 'xs b', 'start');
    s += text(X((ev.mo + rapidEnd) / 2), y1, 'rapid', 'xs b', 'middle') + text(X((ev.mo + rapidEnd) / 2), y1 + LINE, 'filling', 'xs b', 'middle');
    s += text(X((rapidEnd + b.T) / 2), y1, 'slow', 'xs b', 'middle') + text(X((rapidEnd + b.T) / 2), y1 + LINE, 'filling', 'xs b', 'middle');
    return { s, h: g.L.h };
  }
  const band = { ivc: [ev.mc, ev.ao], ejection: [ev.ao, ev.ac], ivr: [ev.ac, ev.mo] }[kind];
  const bands = [{ from: band[0], to: band[1], part: kind }];
  if (kind === 'ejection') bands.push({ from: ev.ao, to: ev.ao + b.ej / 3, part: 'early', fill: BLUE, op: 0.16 });
  const g = graph({ panels: [['hi', 160], ['vol', 150]], b, win: W1(), events: true, bands });
  const hi = g.L.p.hi, X = g.X;
  const words = { ivc: 'isovolumic contraction', ejection: 'ejection', ivr: 'isovolumic relaxation' }[kind];
  let s = g.s + (kind === 'ejection' ? text(X((band[0] + band[1]) / 2), hi.row, words, 'xs b', 'middle') : text(X(band[0]) - 2, hi.row, words, 'xs b', 'start'));
  if (kind === 'ejection') {
    const v = g.L.p.vol, xe = X(ev.ao + b.ej / 3);
    s += `<g data-part="early">${text(xe + 8, v.y(b.edv) - 8, 'nearly 2/3 of the', 'xs b', 'start')}${text(xe + 8, v.y(b.edv) - 8 + LINE, 'stroke volume is out', 'xs b', 'start')}</g>`;
  }
  return { s, h: g.L.h };
}

/* ---------- The whole beat (step 12) ---------- */
const WHOLE = [['hi', 140], ['lo', 60], ['vol', 78]];
const PHASE_NAME = { atrial: 'atrial contraction', ivc: 'isovolumic contraction', ejection: 'ejection', ivr: 'isovolumic relaxation', filling: 'filling' };
function wholePicture(t) {
  const b = NORM, tb = t * b.T;
  const g = graph({ panels: WHOLE, b, win: W1(), events: true, lines: true, names: false, cursor: tb });
  return { s: g.s + text(212, g.L.p.hi.row, PHASE_NAME[phaseAt(b, tb)], 'xs b blue', 'middle') + valveKey(g.L.p.hi.row), h: g.L.h };
}

/* ---------- What changes it (steps 13 to 16) ---------- */
const dirOf = (a, b, tol = 0.01) => a > b * (1 + tol) ? 'up' : a < b * (1 - tol) ? 'down' : 'same';
const said = (d, up, down, same = 'no change') => [d, d === 'up' ? up : d === 'down' ? down : same];
function compareRows(kind, b, n) {
  const same = Math.abs(b.ev.ao - n.ev.ao) < 0.004 && Math.abs(b.ev.mo - n.ev.mo) < 0.004;
  const row = {
    beat: ['Beat length', ...said(dirOf(b.T, n.T), 'longer', 'shorter')],
    dia: ['Diastole', ...said(dirOf(b.dia, n.dia), 'longer', 'shorter')],
    sys: ['Systole', ...said(dirOf(b.sys, n.sys), 'longer', 'shorter')],
    edv: ['Volume at the end of filling', ...said(dirOf(b.edv, n.edv), 'more', 'less')],
    esv: ['Volume left after ejection', ...said(dirOf(b.esv, n.esv), 'more', 'less')],
    sv: ['Pumped per beat', ...said(dirOf(b.sv, n.sv), 'more', 'less')],
    co: ['Pumped per minute', ...said(dirOf(b.co, n.co), 'more', 'less')],
    ao: ['Aortic pressure', ...said(dirOf(b.ps, n.ps), 'higher', 'lower')],
    lvp: ['Ventricle\'s peak pressure', ...said(dirOf(b.values.lvsp, n.values.lvsp), 'higher', 'lower')],
    ivc: ['Isovolumic contraction', ...said(dirOf(b.ivc, n.ivc, 0.03), 'longer', 'shorter')],
    la: ['Atrial pressure', ...said(dirOf(b.pv, n.pv), 'higher', 'lower')],
    kick: ['Atrial top-up', ...said(dirOf(b.kick + 1e-6, n.kick), 'more', b.kick < 0.5 ? 'lost' : 'less')],
    timing: ['Valve timing', same ? 'same' : 'up', same ? 'about the same' : 'moves'],
  };
  const pick = { fast: ['beat', 'dia', 'sys', 'edv', 'sv', 'co'], afterload: ['ao', 'lvp', 'ivc', 'esv', 'sv'], preload: ['la', 'edv', 'sv', 'ao', 'timing'], noatrial: ['kick', 'edv', 'sv', 'timing'] }[kind];
  return pick.map(k => row[k]);
}
const CHANGE = {
  fast: { panels: [['hi', 160], ['vol', 150]], title: 'A faster heart rate' },
  afterload: { panels: [['hi', 160], ['vol', 150]], title: 'A higher afterload' },
  preload: { panels: [['lo', 130], ['vol', 150]], title: 'A lower preload' },
  noatrial: { panels: [['lo', 130], ['vol', 150]], title: 'Atrial contraction lost' },
};
function changePicture(kind, t) {
  const e = ease.inOut(span(t, 0.1, 0.85)), op = span(t, 0.55, 0.85);
  const b = beat(base, mixed(scenarioOf(kind), e)), n = NORM;
  const g = graph({ panels: CHANGE[kind].panels, b, ghost: n, win: W1(), names: false });
  const X = g.X;
  let s = g.s;
  if (kind === 'fast') {
    const hi = g.L.p.hi, y = hi.top + 14;
    if (X(n.T) - X(b.T) > 14) s += `<g data-delta opacity="${f(op)}">${arrowFixed([X(n.T), y], [X(b.T), y], { col: BLUE, w: 3.5, head: { l: 11, w: 6.5 } })}${text(X(b.T) - 8, y + 6, 'each beat shorter', 'sm b blue', 'end')}</g>`;
    s += levelChange(g.L.p.vol, n.edv, b.edv, X(n.ev.mc), ['fills', 'less'], op);
  } else if (kind === 'afterload') {
    s += levelChange(g.L.p.hi, n.ps, b.ps, X(n.ev.ao + n.ej * 0.35), ['higher'], op);
    s += levelChange(g.L.p.vol, n.esv, b.esv, X(n.ev.ac), ['more', 'left'], op);
  } else if (kind === 'preload') {
    // the atrium's pressure just before the mitral valve opens: an arrow at that moment, its words above the panel
    const lo = g.L.p.lo, y0 = lo.y(n.pv), y1 = lo.y(b.pv), x = X(n.ev.mo) + 14;
    if (y1 - y0 > 6) s += `<g data-delta opacity="${f(op)}">${arrowFixed([x, y0 - 14], [x, y1 - 3], { col: BLUE, w: 3, head: { l: 9, w: 5.5 } })}${text(X0 + 16, lo.row, 'atrial pressure lower', 'sm b blue', 'start')}</g>`;
    s += levelChange(g.L.p.vol, n.edv, b.edv, X(n.ev.mc), ['fills', 'less'], op);
  } else if (kind === 'noatrial') {
    const lo = g.L.p.lo, ta = n.tA / 2, y0 = lo.y(n.at(ta).la), y1 = lo.y(b.at(ta).la);
    if (y1 - y0 > 14) s += `<g data-delta opacity="${f(op)}">${arrowFixed([X(ta), y0 - 6], [X(ta), y1 - 4], { col: BLUE, w: 3, head: { l: 9, w: 5.5 } })}${text(X0 + 16, lo.row, 'atrial bump gone', 'sm b blue', 'start')}</g>`;
    s += levelChange(g.L.p.vol, n.edv, b.edv, X(n.ev.mc), ['fills', 'less'], op);
  }
  return { s, h: g.L.h, b };
}
const CHANGE_LABEL = {
  fast: 'One beat at a faster heart rate, drawn over a dashed grey ghost of the normal beat, on the same time axis. Pressure above, ventricular volume below. The beat is shorter, mostly because diastole is cut short, so the next beat starts sooner and the ventricle fills less before each squeeze. Blue words name the changes.',
  afterload: 'One beat with a higher afterload, drawn over a dashed grey ghost of the normal beat. Aortic and ventricular pressures run higher, the aortic valve opens a little later, and the volume curve stops falling at a higher level: more blood is left behind. Blue words name the changes.',
  preload: 'One beat with a lower preload, drawn over a dashed grey ghost of the normal beat. In the close-up of low pressures the atrial and ventricular curves sit lower; below, the volume curve fills to a lower level and falls less. The valve events stay at about the same times. Blue words name the changes.',
  noatrial: 'One beat with atrial contraction lost, drawn over a dashed grey ghost of the normal beat. In the close-up of low pressures the bump in atrial pressure at the start of the beat is gone; below, the last rise of the volume curve before the squeeze is missing, so the ventricle starts its squeeze less full. Blue words name the changes.',
};
function changeScene(kind) {
  return {
    duration: 3600,
    stages: [[0, 'normal'], [0.1, CHANGE[kind].title.toLowerCase()]],
    render: need(t => {
      const c = changePicture(kind, t);
      return { svg: svg(CHANGE_LABEL[kind], c.s, { h: c.h }), readout: readout(compareRows(kind, c.b, NORM)) };
    }),
  };
}

/* ---------- Scenes, one per step kind ---------- */
const pic = (label, draw) => need(t => { const d = draw(t); return svg(label, d.s, { h: d.h }); });
const scenes = {
  heart: need(() => svg('The left side of the heart in cut-away. Blood from the lungs enters the left atrium at the top right, passes the mitral valve into the thick-walled left ventricle below, and leaves through the aortic valve into the aorta, which arches up at the top left. Labels name each part.', heartStill(), { h: 340 })),
  valves: { duration: 5000, loop: true, rest: 0.4, render: need(t => svg('The left heart through one beat. The mitral valve between atrium and ventricle is open while the ventricle fills and shut while it squeezes; the aortic valve opens only while blood is pushed into the aorta. For two short moments both valves are shut. Words beside each valve say whether it is open or shut.', valvesPicture(t), { h: 340 })) },
  lvp: { duration: 3600, render: pic('A graph of pressure against time over one beat. The ventricle\'s pressure, in black, sits near zero, climbs steeply to a peak, then falls back near zero. A pale blue band marks systole, the squeezing part, in the first half; the longer remainder is diastole.', lvpPicture) },
  aorta: { duration: 3600, render: pic('The same graph with the aorta\'s pressure added in red. It sags gently between beats and never drops near zero; its peak is marked systolic and its lowest point, just before the ventricle overtakes it, diastolic. The ventricle\'s black curve rises above the red one while blood is pushed out and falls far below it afterwards.', aortaPicture) },
  aorticvalve: pic('The ventricle\'s and aorta\'s pressures over one beat. A red ring where the ventricle\'s curve rises above the aorta\'s marks the aortic valve opening; a red dot where it drops back below marks it shutting, followed by a small dip in the aorta\'s curve labelled dicrotic notch.', aorticValveStill),
  atrial: pic('Two panels. Above, the ventricle\'s and aorta\'s pressures with the aortic valve marks. Below, a close-up of low pressures shows the atrium\'s pressure in amber with the ventricle\'s in black: an amber ring where the ventricle falls below the atrium marks the mitral valve opening, and an amber dot where it rises above marks it shutting.', atrialStill),
  volume: pic('Pressure above, and below it the volume of blood in the ventricle in green. Volume is highest at the end of filling, marked end-diastolic volume, falls as blood is pushed out, to its lowest point, marked end-systolic volume, then refills. A bracket at the right shows the stroke volume: the difference between the two.', volumeStill),
  ivc: pic('Pressure above and volume below, with a pale blue band over the short time between the mitral valve shutting and the aortic valve opening. Inside the band the ventricle\'s pressure shoots up while its volume stays flat.', () => phaseStill('ivc')),
  ejection: pic('Pressure above and volume below, with a pale blue band over ejection, from the aortic valve opening to it shutting. A darker strip marks the first third of ejection: the volume curve starts to fall gently, steepens quickly and is steepest inside the strip, where nearly two thirds of the stroke volume leaves.', () => phaseStill('ejection')),
  ivr: pic('Pressure above and volume below, with a pale blue band from the aortic valve shutting to the mitral valve opening. Inside the band the ventricle\'s pressure falls steeply while its volume stays flat at its lowest.', () => phaseStill('ivr')),
  filling: pic('The close-up of low pressures above and volume below, with three bands. After the mitral valve opens, volume rises fast (rapid filling), then barely rises (slow filling). At the start of the beat, the atrium\'s squeeze makes a bump in atrial pressure and a last small rise in volume (atrial contraction).', () => phaseStill('filling')),
  whole: { duration: 6000, loop: true, rest: 0.3, render: pic('The whole beat in three stacked panels: pressures of the aorta and ventricle, a close-up of atrial and ventricular pressures, and ventricular volume, with dashed lines at the four valve events. A blue line sweeps through time and the name of the current phase shows at the top.', wholePicture) },
  fast: changeScene('fast'),
  afterload: changeScene('afterload'),
  preload: changeScene('preload'),
  noatrial: changeScene('noatrial'),
};

/* ---------- Explore freely ---------- */
const ui = () => ({ hr: $('#hr'), preload: $('#preload'), afterload: $('#afterload'), atrial: $('#atrial') });
function settings() {
  const u = ui();
  return { hr: +u.hr.value, preload: +u.preload.value / 100, afterload: +u.afterload.value / 100, atrial: u.atrial.checked ? 1 : 0 };
}
function setControls(s) {
  const u = ui();
  u.hr.value = s.hr; u.preload.value = Math.round(s.preload * 100); u.afterload.value = Math.round(s.afterload * 100); u.atrial.checked = s.atrial > 0.5;
}
const fx = (x, d = 0) => x.toFixed(d);
function explorePicture(b) {
  const win = Math.max(NORM.T, b.T);
  const g = graph({ panels: WHOLE, b, ghost: NORM, win, events: true, names: false });
  return svg(`One beat of the teaching model at ${fx(b.set.hr)} beats a minute, drawn over a dashed grey ghost of the normal beat: aortic and ventricular pressure, a close-up of atrial and ventricular pressure, and ventricular volume. Compared with normal: ${compareRows('fast', b, NORM).concat(compareRows('afterload', b, NORM).slice(0, 1)).map(([k, , w]) => `${k.toLowerCase()}: ${w}`).join('; ')}.`, g.s, { h: g.L.h });
}
function renderExplore() {
  if (!base) return;
  const u = ui(), b = beat(base, settings());
  $('#hr-out').textContent = `${u.hr.value} beats/min`;
  $('#preload-out').textContent = `${u.preload.value}% of normal`;
  $('#afterload-out').textContent = `${u.afterload.value}% of normal`;
  $('#explore-visual').innerHTML = explorePicture(b) + readout([...compareRows('fast', b, NORM), ...compareRows('afterload', b, NORM).filter(r => /pressure|left/i.test(r[0]))]);
  const v = b.values, rows = [
    ['Beat', `${fx(b.T, 3)} s`], ['Systole', `${fx(b.sys, 3)} s (${fx(v.systoleShare)}% of the beat)`], ['Diastole', `${fx(b.dia, 3)} s`],
    ['Isovolumic contraction', `${fx(b.ivc * 1000)} ms`], ['Ejection', `${fx(b.ej * 1000)} ms`], ['Isovolumic relaxation', `${fx(b.ivr * 1000)} ms`],
    ['End-diastolic volume', `${fx(v.edv)} mL`], ['End-systolic volume', `${fx(v.esv)} mL`], ['Stroke volume', `${fx(v.sv)} mL`],
    ['Atrial top-up', `${fx(v.atrialShare)}% of filling`], ['Pumped per minute', `${fx(b.co, 2)} L`],
    ['Aortic pressure', `${fx(v.aosys)}/${fx(v.aodia)} mmHg`], ['Ventricle\'s peak', `${fx(v.lvsp)} mmHg`], ['End-diastolic pressure', `${fx(v.lvedp, 1)} mmHg`],
  ];
  $('#model-results').innerHTML = `<b>${esc(fx(b.set.hr))} beats a minute.</b> ` + rows.map(([k, x]) => `${esc(k)}: <span data-out="${esc(k)}">${esc(x)}</span>`).join(' · ') + '.';
}
function wireExplore() {
  const u = ui();
  for (const el of [u.hr, u.preload, u.afterload]) el.addEventListener('input', () => { syncState(); update(); });
  u.atrial.addEventListener('change', () => { syncState(); update(); });
  $('#reset').addEventListener('click', () => { setControls(NORMAL); syncState(); update(); });
}

/* ---------- Clinical values ---------- */
const DIRECTION = { up: '↑ Expected to rise', down: '↓ Expected to fall', none: '↔ Expected to stay the same', variable: '↕ Can go either way' };
const MODEL_DIR = { up: '↑', down: '↓', same: '↔' };
const fmtV = (v, x) => x.toFixed(v.decimals ?? 0);
const scaleFor = v => v.scale;
const posOf = v => { const [lo, hi] = scaleFor(v); return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
function statusFor(v, x) {
  const shown = +fmtV(v, x);
  if (v.low != null && v.high != null) return shown < v.low ? 'below the typical range' : shown > v.high ? 'above the typical range' : 'inside the typical range';
  const rel = (x - v.typical) / v.typical;
  return Math.abs(rel) < 0.02 ? 'close to the typical value' : rel > 0 ? 'above the typical value' : 'below the typical value';
}
let selectedState = 'normal';
const sameSettings = (a, b) => Object.keys(NORMAL).every(k => Math.abs(a[k] - b[k]) < 1e-6);
function syncState() {
  if (!cv) return;
  const s = settings();
  selectedState = sameSettings(s, NORMAL) ? 'normal' : CHOICES.find(c => sameSettings(s, settingsOf(c.settings)))?.id || 'custom';
  const sel = $('#clinical-state');
  if (sel) sel.value = selectedState;
}
function applyState(id) {
  const c = choiceById(id);
  setControls(settingsOf(c?.settings));
  selectedState = c ? id : 'normal';
  update();
}
function buildClinical() {
  $('#disclaimer').textContent = cv.disclaimer;
  const sel = $('#clinical-state');
  sel.innerHTML = '<option value="normal">Normal resting beat</option>' + CHOICES.map(c => `<option value="${esc(c.id)}">${esc(c.label)}</option>`).join('') + '<option value="custom">Custom settings from Explore freely</option>';
  sel.addEventListener('change', e => { if (e.target.value !== 'custom') applyState(e.target.value); else syncState(); });
  $('#clinical-hr').addEventListener('input', e => { ui().hr.value = e.target.value; syncState(); update(); });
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
    right.querySelector('.key').textContent = `${range ? `Cited range ${v.display} ${v.unit} (shaded)` : `Cited typical value ${v.display} ${v.unit} (tick; no range given)`} · bar runs ${fmtV(v, lo)} to ${fmtV(v, hi)} · blue line: model`;
    const cite = document.createElement('div');
    cite.className = 'citation';
    cite.textContent = `${v.where} [${v.source}]${v.note ? ' · ' + v.note : ''}`;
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
  if (!cv || !base) return;
  const b = beat(base, settings()), ch = choiceById(selectedState), st = ch?.state || null;
  $('#clinical-visual').innerHTML = explorePicture(b);
  $('#clinical-hr').value = ui().hr.value;
  $('#clinical-hr-label').textContent = `${ui().hr.value} beats/min`;
  $('#state-summary').textContent = selectedState === 'normal' ? 'Normal resting beat: the teaching model at its starting settings.'
    : ch ? `${ch.label}.${st ? ` ${st.summary}` : ''} ${ch.note}`.trim() : 'Custom settings from Explore freely (illustrative). No cited state matches, so no expected directions are shown.';
  $('#state-evidence').innerHTML = st ? `<p>${esc(st.context)}</p><p><span>${esc(st.where)} [${esc(st.source)}]</span></p>` : ch ? '<p>This choice applies the teaching model only. No checked reference location gives directions for the reference values, so each row shows the model\'s own direction instead.</p>' : '<p>No cited state is selected.</p>';
  for (const v of cv.values) {
    const row = document.querySelector(`[data-cv="${v.id}"]`);
    if (!row) continue;
    const x = b.values[v.modelKey];
    row.querySelector('.reading').textContent = `${fmtV(v, x)} ${v.unit}`;
    row.querySelector('.status').textContent = `Model: ${statusFor(v, x)}`;
    const mk = row.querySelector('.marker'), px = posOf(v)(x);
    mk.setAttribute('x1', px); mk.setAttribute('x2', px);
    const dir = row.querySelector('.direction'), d = st?.shifts?.[v.id];
    const md = dirOf(x, NORM.values[v.modelKey] || 1e-9, 0.005);
    dir.textContent = !ch ? '' : d ? `${DIRECTION[d]} (${st.label.toLowerCase()})` : `No direction stated by the cited sources · the model's own direction: ${MODEL_DIR[md]} ${md === 'same' ? 'no change' : md === 'up' ? 'higher' : 'lower'}`;
    dir.classList.toggle('quiet', !d);
  }
}
function update() { renderExplore(); renderClinical(); }

/* ---------- Start ---------- */
async function load() {
  $$('#clinical select, #clinical input, #clinical button, #explore input, #explore button').forEach(el => { el.disabled = true; });
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    for (const k of ['hr', 'edv', 'esv', 'ps', 'pd', 'edp', 'systole', 'ivc', 'ivr', 'atrialDur', 'kickShare']) if (typeof data.modelBaseline?.[k] !== 'number') throw new Error(`no model setting ${k}`);
    for (const k of ['tauFill', 'notchFall', 'notchRecover', 'lvFall', 'laFall', 'laGap', 'aWave', 'cWave', 'vWave', 'xDescent', 'notchDip', 'notchRise', 'lateGap', 'esvSlope', 'diaStiff']) if (typeof data.modelBaseline?.curve?.[k] !== 'number') throw new Error(`no curve setting ${k}`);
    for (const k of ['fast', 'afterload', 'preload', 'noatrial']) if (!data.modelBaseline?.scenarios?.[k]?.settings) throw new Error(`no scenario ${k}`);
    cv = data;
    base = cv.modelBaseline;
    NORMAL.hr = base.hr;
    NORM = beat(base, NORMAL);
    buildChoices();
    buildClinical();
    $$('#explore input, #explore button').forEach(el => { el.disabled = false; });
    setControls(NORMAL);
    wireExplore();
    syncState();
    update();
  } catch (err) {
    cv = null; base = null;
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = `The reference file did not load (${err.message}). Reload the page to try again; the pictures and Explore freely need its model settings.`;
  }
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
