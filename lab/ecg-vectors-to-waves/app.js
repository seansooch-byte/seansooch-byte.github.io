// Lesson 53: The ECG: vectors to waves. The kit (/lab/kit/kit.js) runs the page; this file holds the pictures,
// drawn with the shared art library (/lab/kit/art/), and the Clinical values and Explore freely tabs.
//
// Expected behaviour (a single lesson has no test runner: lab-check and lab-walk are its tests):
//   - Every picture is 480 wide and at most 420 tall, set in the kit's text classes, with no two labels
//     overlapping at any moment.
//   - The heart's electrical arrow and every tracing come from model.js: one vector through one beat, and a
//     lead's tracing is that vector's part along the lead. A wave in a picture is never drawn by hand.
//   - Ink is the arrow and the tracing; kit blue is only ever a change, or the moving part a step is about
//     (the shadow on a lead, the turning viewpoint), with its words. The normal beat is a dashed grey ghost.
//   - "What changes it" steps morph one model setting from normal (t = 0) to changed (t = 1).
//   - No reference number lives in this file. Seconds and degrees come from clinical-values.json
//     (modelBaseline); the pictures run on the model's own shares of a beat. If the file cannot load, the
//     pictures draw the arrow along lead II, and the reference tabs say they could not load.
import { lesson } from '/lab/kit/kit.js';
import { svg, text, f, clamp, lerp, ease, span, esc } from '/lab/kit/draw.js';
import { P, behind, arrowFixed, leader, textWidth } from '/lab/kit/art/core.js';
import { heartSection, heartIcon } from '/lab/kit/art/heart.js';
import { nameSources } from '/lab/kit/sources.js';
import { LIMB, CHEST, NORMAL, LOW_ATRIA, beat, leadAt, leadDir, netQRS, measures } from './model.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const INK = P.ui.ink, BLUE = P.ui.blue, MUTED = P.ui.muted, GHOST = P.ui.ghost;
const T = text;
const rad = d => d * Math.PI / 180;
const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;
const arrowInk = (a, b, w = 4) => arrowFixed(a, b, { col: INK, w, head: { l: 12, w: 7 } });
const arrowBlue = (a, b, w = 3.5) => arrowFixed(a, b, { col: BLUE, w, head: { l: 11, w: 6.5 } });

let anchors = null, cv = null;
// The axis the lesson's pictures draw: the model's normal (from the data file), else along lead II.
const AX = () => anchors ? anchors.axis : LIMB.II;
const normalBeat = (over = {}) => beat({ ...NORMAL, axis: AX(), ...over });

/* ---------- Tracings ---------- */
// A frame maps time u (the beat's window) and the lead's value v onto the picture.
const frame = (u0, u1, x0, x1, y0, gain) => ({ u0, u1, x0, x1, y0, x: u => x0 + (u - u0) / (u1 - u0) * (x1 - x0), y: v => y0 - v * gain });
function traceD(b, lead, fr, from = fr.u0, to = fr.u1, n = 220) {
  const pts = [], a = Math.max(fr.u0, from), z = Math.min(fr.u1, to);
  if (z <= a) return '';
  const k = Math.max(2, Math.round(n * (z - a) / (fr.u1 - fr.u0)));
  for (let i = 0; i <= k; i++) { const u = a + (z - a) * i / k; pts.push(`${f(fr.x(u))} ${f(fr.y(leadAt(b, lead, u)))}`); }
  return `M${pts.join(' L')}`;
}
const inkTrace = (d, w = 3) => d ? `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>` : '';
const ghostTrace = d => d ? `<g class="ghost" data-ghost="normal"><path d="${d}" fill="none" stroke="${GHOST}" stroke-width="3" stroke-dasharray="6 5" stroke-linejoin="round"/></g>` : '';
const baseLine = fr => `<path d="M${f(fr.x0)} ${f(fr.y0)} H${f(fr.x1)}" stroke="${P.ui.rule}" stroke-width="1.25"/>`;
const pen = (b, lead, fr, u) => `<circle cx="${f(fr.x(u))}" cy="${f(fr.y(leadAt(b, lead, u)))}" r="5" fill="${BLUE}"/>`;
// A bracket under a stretch of the tracing.
const bracket = (x0, x1, y, col = INK) => `<path d="M${f(x0)} ${f(y - 7)} V${f(y)} H${f(x1)} V${f(y - 7)}" fill="none" stroke="${col}" stroke-width="2"/>`;

/* ---------- Arrows on the front of the body ---------- */
const frontal = v => [v[0], v[1]];
const tip = (o, v, k) => [o[0] + v[0] * k, o[1] + v[1] * k];
function vecArrow(o, v, k, { col = INK, w = 4, min = 6 } = {}) {
  const e = tip(o, v, k);
  if (Math.hypot(e[0] - o[0], e[1] - o[1]) < min) return `<circle cx="${f(o[0])}" cy="${f(o[1])}" r="4" fill="${col}"/>`;
  return col === INK ? arrowInk(o, e, w) : arrowBlue(o, e, w);
}
const lineAt = (o, deg, r0, r1) => { const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)); return [[o[0] + c * r0, o[1] + s * r0], [o[0] + c * r1, o[1] + s * r1]]; };
// The limb-lead wheel: each lead a line through the centre, its positive end labelled.
function wheel(o, R, { only = null, labels = true, cls = 'xs b', pad = 18, emph = null } = {}) {
  let s = '';
  for (const [name, deg] of Object.entries(LIMB)) {
    if (only && !only.includes(name)) continue;
    const [a, z] = lineAt(o, deg, -R, R), on = emph === name;
    s += `<path d="M${f(a[0])} ${f(a[1])} L${f(o[0])} ${f(o[1])}" stroke="${MUTED}" stroke-width="1.25" stroke-dasharray="3 4"/>`;
    s += `<path d="M${f(o[0])} ${f(o[1])} L${f(z[0])} ${f(z[1])}" stroke="${on ? INK : MUTED}" stroke-width="${on ? 2.5 : 1.5}"/>`;
    if (labels) { const [, l] = lineAt(o, deg, 0, R + pad); s += T(l[0], l[1] + 6, name, cls); }
  }
  return s;
}

/* ---------- The heart behind the arrows ---------- */
const HS = { x: 8, y: 52, s: 0.8 };
const ORIGIN = [HS.x + 130 * HS.s, HS.y + 168 * HS.s];
const heartParts = { ra: 'atria', la: 'atria', lv: 'ventricles', rv: 'ventricles' };
const faintHeart = (conduction = false, k = 0.42, key = 'bg') => { const r = behind(heartSection({ x: HS.x, y: HS.y, s: HS.s, conduction, parts: heartParts, key }), k); return typeof r === 'string' ? r : r.svg; };

/* ---------- Step 1: the heart's signal ---------- */
function heartPicture(t) {
  const off = 1 - span(t, 0.88, 0.98);
  const stage = { sa: span(t, 0, 0.05), atria: span(t, 0.05, 0.28), av: span(t, 0.26, 0.34), his: span(t, 0.48, 0.53), bundles: span(t, 0.52, 0.6), purkinje: span(t, 0.58, 0.68), ventricles: span(t, 0.6, 0.82) };
  const g = { x: 112, y: 30, s: 1.2 };
  const h = heartSection({ ...g, conduction: Object.fromEntries(Object.entries(stage).map(([k, v]) => [k, v * off])), parts: heartParts, key: 'beat' });
  const name = (words, x, y, side, at, part) => `<g data-part="${part}">${T(x, y, words, 'xs b', side)}${leader([x + (side === 'start' ? 1 : -1) * (textWidth(words, 'xs b') + 6), y - 5], at, { elbow: false })}</g>`;
  // A plain line of text first, so the picture's first text sits at the top level (the walk's control clones it there).
  let b = T(240, 400, 'the signal: node, atria, pause, wiring, ventricles', 'xs muted') + h.svg;
  b += name('sinoatrial node', 8, 74, 'start', h.at.sa, 'sa') + name('atria', 8, 178, 'start', h.at.ra, 'atria');
  b += name('conduction system', 472, 22, 'end', h.at.his, 'conduction') + name('ventricles', 472, 300, 'end', h.at.lv, 'ventricles');
  return b;
}

/* ---------- Steps 2 to 4: a strip of muscle ---------- */
const STRIP = { x0: 40, x1: 440 };
function strip(y, h, front, { signs = true, part = true } = {}) {
  const { x0, x1 } = STRIP, fx = clamp(front, x0, x1);
  let s = `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="${h}" rx="8" fill="${P.myo.base}" stroke="${P.myo.line}" stroke-width="1.75"/>`;
  if (fx > x0 + 1) s += `<g${part ? ' data-part="depolarized"' : ''}><path d="M${x0 + 8} ${y} H${f(fx)} V${y + h} H${x0 + 8} A8 8 0 0 1 ${x0} ${y + h - 8} V${y + 8} A8 8 0 0 1 ${x0 + 8} ${y} Z" fill="${P.myo.lo}" fill-opacity=".75"/></g>`;
  if (fx > x0 + 1 && fx < x1 - 1) s += `<g${part ? ' data-part="front"' : ''}><path d="M${f(fx)} ${y - 6} V${y + h + 6}" stroke="${INK}" stroke-width="2.5"/></g>`;
  if (signs) for (let x = x0 + 20; x < x1; x += 40) { const neg = x < fx; s += T(x, y - 10, neg ? '−' : '+', `b${neg ? ' blue' : ''}`) + T(x, y + h + 26, neg ? '−' : '+', `b${neg ? ' blue' : ''}`); }
  return s;
}
const frontAt = t => lerp(STRIP.x0, STRIP.x1, ease.inOut(span(t, 0.12, 0.82)));
function chargePicture(t) {
  const fx = frontAt(t);
  let b = T(16, 34, 'a strip of heart muscle, seen from the side', 'xs muted', 'start');
  b += strip(150, 70, fx);
  b += arrowInk([4, 185], [34, 185], 3);
  b += `<g ${fade(span(t, 0.2, 0.3))}>${T(STRIP.x0, 88, 'flipped: outside negative', 'xs b blue', 'start')}</g>`;
  b += `<g ${fade(1 - span(t, 0.6, 0.7))}>${T(STRIP.x1, 114, 'resting: outside positive', 'xs b', 'end')}</g>`;
  if (fx > STRIP.x0 + 1 && fx < STRIP.x1 - 1) b += `<g data-part="front">${T(clamp(fx, 110, 370), 300, 'wavefront', 'sm b blue')}${arrowBlue([clamp(fx, 110, 370) - 44, 318], [clamp(fx, 110, 370) + 44, 318], 3)}</g>`;
  b += `<g ${fade(span(t, 0.84, 0.92))}>${T(240, 360, 'every cell flipped: no front left', 'sm b')}</g>`;
  return b;
}
function vectorPicture(t) {
  const fx = frontAt(t), live = fx > STRIP.x0 + 1 && fx < STRIP.x1 - 1, grow = Math.sin(Math.PI * span(t, 0.12, 0.82)) ** 0.25;
  let b = strip(100, 76, fx, { signs: false });
  b += strip(290, 26, fx, { signs: false, part: false });
  b += T(STRIP.x0, 206, 'thick strip', 'xs b', 'start') + T(STRIP.x0, 346, 'thin strip', 'xs b', 'start');
  if (live) {
    const L1 = 96 * grow, L2 = 34 * grow, xa = clamp(fx, 70, 410);
    b += `<g data-part="vector">${arrowInk([xa - L1 / 2, 72], [xa + L1 / 2, 72], 5)}${arrowInk([xa - L2 / 2, 266], [xa + L2 / 2, 266], 4)}</g>`;
    b += T(clamp(xa, 110, 370), 44, 'longer arrow', 'xs b') + T(clamp(xa, 110, 370), 244, 'shorter arrow', 'xs b');
  }
  b += `<g ${fade(span(t, 0.84, 0.92))}>${T(240, 400, 'all flipped: no front, no arrow', 'sm b')}</g>`;
  return b;
}
// What each electrode writes as the wave travels: up toward, down away, flat once it is over.
function electrodePicture(t) {
  const fx = frontAt(t);
  let b = strip(96, 46, fx, { signs: false, part: false });
  const el = (x, words, anchor) => `<g data-part="electrode"><circle cx="${x}" cy="119" r="13" fill="${P.ui.white}" stroke="${INK}" stroke-width="2.5"/>${T(x, 126, '+', 'sm b')}</g>${T(x, 66, words, 'xs b', anchor)}`;
  b += el(458, 'electrode it comes toward', 'end') + el(22, 'electrode it leaves', 'start');
  if (fx > STRIP.x0 + 1 && fx < STRIP.x1 - 1) b += `<g data-part="front">${arrowInk([clamp(fx, 70, 410) - 30, 172], [clamp(fx, 70, 410) + 30, 172], 4)}</g>`;
  // the signal each sees over time: the arrow's size along its line (toward +, away -)
  const size = u => Math.sin(Math.PI * span(u, 0.12, 0.82)) ** 0.25 * (u > 0.12 && u < 0.82 ? 1 : 0);
  const row = (y0, sign, words) => {
    const fr = frame(0, 1, 60, 440, y0, 46), pts = [];
    for (let i = 0; i <= 160; i++) { const u = i / 160; if (u > t) break; pts.push(`${f(fr.x(u))} ${f(fr.y(sign * size(u)))}`); }
    let s = baseLine(fr) + (words ? T(60, y0 - 54, words, 'xs b', 'start') : '');
    if (pts.length > 1) s += `<g data-part="deflection">${inkTrace(`M${pts.join(' L')}`)}</g><circle cx="${f(fr.x(t))}" cy="${f(fr.y(sign * size(t)))}" r="5" fill="${BLUE}"/>`;
    return s;
  };
  b += row(270, 1, 'toward it: the tracing goes up');
  b += row(334, -1, '');
  b += T(60, 404, 'away from it: the tracing goes down', 'xs b', 'start');
  return b;
}

/* ---------- Step 5: a lead reads the arrow's shadow ---------- */
function leadPicture(t) {
  const o = [180, 210], R = 150, k = 120, ax = AX(), v = [Math.cos(rad(ax)), Math.sin(rad(ax))];
  const deg = ax - 200 + 360 * t, d = [Math.cos(rad(deg)), Math.sin(rad(deg))];
  const along = v[0] * d[0] + v[1] * d[1];
  const [a, z] = lineAt(o, deg, -R, R);
  let b = T(16, 30, 'the arrow stays still; the lead turns', 'xs muted', 'start');
  b += `<g data-part="lead"><path d="M${f(a[0])} ${f(a[1])} L${f(z[0])} ${f(z[1])}" stroke="${MUTED}" stroke-width="2"/><circle cx="${f(z[0])}" cy="${f(z[1])}" r="12" fill="${P.ui.white}" stroke="${INK}" stroke-width="2"/>${T(z[0], z[1] + 6, '+', 'sm b')}</g>`;
  // the shadow: the arrow's foot to the point on the line under its tip
  const sh = [o[0] + d[0] * along * k, o[1] + d[1] * along * k], e = tip(o, v, k);
  b += `<path d="M${f(e[0])} ${f(e[1])} L${f(sh[0])} ${f(sh[1])}" stroke="${MUTED}" stroke-width="1.25" stroke-dasharray="3 4"/>`;
  b += `<g data-part="shadow"><path d="M${f(o[0])} ${f(o[1])} L${f(sh[0])} ${f(sh[1])}" stroke="${BLUE}" stroke-width="7" stroke-linecap="round"/></g>`;
  b += arrowInk(o, e, 5);
  // the reading: a bar up for a shadow on the positive side, down for the negative side
  const gx = 410, gy = 210, hgt = 90 * along;
  b += `<path d="M${gx - 34} ${gy} H${gx + 34}" stroke="${INK}" stroke-width="1.5"/><rect x="${gx - 16}" y="${f(Math.min(gy, gy - hgt))}" width="32" height="${f(Math.max(1.5, Math.abs(hgt)))}" fill="${BLUE}"/>`;
  b += T(gx, 80, 'the lead', 'xs b') + T(gx, 100, 'records', 'xs b');
  const say = along > 0.25 ? 'up' : along < -0.25 ? 'down' : 'about flat';
  b += T(gx, 350, say, 'sm b blue');
  b += T(240, 400, 'shadow on the + side: up; at right angles: flat', 'xs muted');
  return b;
}

/* ---------- Steps 6 and 7: the leads ---------- */
function limbPicture() {
  const o = [240, 214], R = 140;
  let b = T(16, 30, "patient's right", 'xs muted', 'start') + T(464, 30, "patient's left", 'xs muted', 'end');
  b += heartIcon({ x: o[0] + 8, y: o[1] + 6, s: 1.3 }).svg;
  b += `<g data-part="limb-leads">${wheel(o, R, { cls: 'sm b', pad: 22 })}</g>`;
  return b;
}
// A small QRS (with P and T) for one lead, from the normal beat.
function miniBeat(lead, x0, x1, y0, gain, { b = normalBeat(), part = '' } = {}) {
  const fr = frame(0.02, 0.94, x0, x1, y0, gain);
  return `<g${part ? ` data-part="${part}"` : ''}>${baseLine(fr)}${inkTrace(traceD(b, lead, fr), 2.5)}</g>`;
}
function chestPicture() {
  const o = [240, 196], rx = 188, ry = 116;
  const at = deg => [o[0] + rx * Math.cos(rad(deg)), o[1] - ry * Math.sin(rad(deg))];
  let b = `<g data-part="slice"><ellipse cx="${o[0]}" cy="${o[1]}" rx="${rx}" ry="${ry}" fill="${P.space.paper}" stroke="${MUTED}" stroke-width="1.75"/></g>`;
  b += heartIcon({ x: o[0] - 6, y: o[1] - 4, s: 1.1 }).svg;
  let lines = '';
  for (const [name, deg] of Object.entries(CHEST)) {
    const e = at(deg);
    lines += `<path d="M${f(o[0])} ${f(o[1])} L${f(e[0])} ${f(e[1])}" stroke="${MUTED}" stroke-width="1.5" stroke-dasharray="4 4"/><circle cx="${f(e[0])}" cy="${f(e[1])}" r="7" fill="${P.ui.white}" stroke="${INK}" stroke-width="2"/>`;
    const l = [o[0] + (rx + 22) * Math.cos(rad(deg)), o[1] - (ry + 20) * Math.sin(rad(deg))];
    lines += T(l[0], l[1] + 6, name, 'sm b');
  }
  b += `<g data-part="chest-leads">${lines}</g>`;
  // the big ventricular arrow, seen from below: left (screen right) and toward the back (screen down)
  const v = normalBeat().dirs.main, len = Math.hypot(v[0], v[2]);
  b += arrowInk([o[0], o[1]], [o[0] + v[0] / len * 92, o[1] - v[2] / len * 92], 5);
  b += T(o[0] - 24, o[1] + 72, 'ventricles’ arrow', 'xs b', 'end');
  b += T(240, 296, 'back', 'xs muted') + T(240, 112, 'front', 'xs muted');
  b += T(16, 378, 'V1', 'sm b', 'start') + miniBeat('V1', 52, 222, 372, 30);
  b += T(250, 378, 'V6', 'sm b', 'start') + miniBeat('V6', 286, 464, 372, 30);
  return b;
}

/* ---------- Steps 8 to 11: one beat, wave by wave ---------- */
const BEAT_FR = () => frame(0, 1, 236, 468, 232, 112);
// The arrow on the heart, the lead II line, and the tracing drawn up to u.
function wavePicture(u, { conduction = false, loop = null, notes = '', parts = '', arrowPart = '' } = {}) {
  const b0 = normalBeat(), fr = BEAT_FR(), o = ORIGIN;
  let s = faintHeart(conduction);
  const [, z] = lineAt(o, LIMB.II, 0, 120);
  s += `<path d="M${f(o[0])} ${f(o[1])} L${f(z[0])} ${f(z[1])}" stroke="${MUTED}" stroke-width="1.5" stroke-dasharray="4 4"/>${T(z[0] + 8, z[1] + 8, 'lead II +', 'xs b', 'start')}`;
  if (loop) s += `<path d="${loop}" fill="none" stroke="${MUTED}" stroke-width="1.5"/>`;
  const arr = vecArrow(o, frontal(b0.vec(u)), 110);
  s += arrowPart ? `<g data-part="${arrowPart}">${arr}</g>` : arr;
  s += baseLine(fr) + T(fr.x0, 266, 'lead II', 'xs b', 'start');
  s += parts + inkTrace(traceD(b0, 'II', fr, fr.u0, u)) + pen(b0, 'II', fr, u);
  return s + notes;
}
// The path the arrow's tip traces from a to z.
function loopD(b, a, z, k = 110, n = 90) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const v = b.vec(a + (z - a) * i / n), e = tip(ORIGIN, v, k); pts.push(`${f(e[0])} ${f(e[1])}`); }
  return `M${pts.join(' L')}`;
}
// Highlighted copies of one wave of the tracing, so a term can light it.
const waveHi = (b, fr, a, z, part, upTo) => upTo > a ? `<g data-part="${part}">${`<path d="${traceD(b, 'II', fr, a, Math.min(z, upTo))}" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`}</g>` : '';
function pwavePicture(t) {
  const b0 = normalBeat(), fr = BEAT_FR(), u = lerp(0.02, b0.pEnd + 0.04, t);
  const notes = T(16, 32, 'atrial arrow: small, down and left', 'xs b', 'start') + `<g ${fade(span(t, 0.75, 0.9))}>${T(fr.x(0.13), 200, 'P', 'sm b')}</g>`;
  return wavePicture(u, { conduction: { sa: span(t, 0, 0.1), atria: span(t, 0.08, 0.9) }, parts: waveHi(b0, fr, b0.p0, b0.pEnd, 'p-wave', u), notes });
}
function pausePicture(t) {
  const b0 = normalBeat(), fr = BEAT_FR(), u = lerp(b0.pEnd - 0.01, b0.q0 + 0.005, t);
  const flat = u > b0.pEnd ? `<g data-part="baseline"><path d="M${f(fr.x(b0.pEnd))} ${f(fr.y0)} H${f(fr.x(Math.min(u, b0.q0)))}" stroke="${INK}" stroke-width="5"/></g>` : '';
  const notes = T(16, 32, 'only the AV node is active: no arrow', 'xs b', 'start') + T(fr.x(0.13), 200, 'P', 'sm b') + `<g ${fade(span(t, 0.3, 0.5))}>${T(fr.x((b0.pEnd + b0.q0) / 2), 270, 'flat', 'xs b blue')}</g>`;
  return wavePicture(u, { conduction: { sa: 1, atria: 1, av: span(t, 0.05, 0.9) }, parts: flat, notes });
}
function qrsPicture(t) {
  const b0 = normalBeat(), fr = BEAT_FR(), u = lerp(b0.q0 - 0.005, b0.q1 + 0.01, t), k = span(u, b0.q0, b0.q1);
  const step = k < 0.3 ? 0 : k < 0.68 ? 1 : 2;
  const rows = [['1', 'septum: small, to the right'], ['2', 'bulk: big, down and to the left'], ['3', 'top: small, up']];
  let notes = '';
  rows.forEach(([n, w], i) => { if (k > [0.02, 0.3, 0.68][i]) notes += T(16, 342 + i * 26, `${n}  ${w}`, `xs b${i === step && k < 1 ? ' blue' : ''}`, 'start'); });
  const conduction = { sa: 1, atria: 1, av: 1, his: span(k, 0, 0.1), bundles: span(k, 0, 0.25), purkinje: span(k, 0.1, 0.5), ventricles: span(k, 0.05, 0.95) };
  if (u > b0.q1) notes += T(fr.x(b0.q0 + 0.055), 98, 'QRS', 'sm b');
  return wavePicture(u, { conduction, loop: u > b0.q0 ? loopD(b0, b0.q0, Math.min(u, b0.q1)) : null, parts: waveHi(b0, fr, b0.q0, b0.q1, 'qrs', u), notes: notes + T(fr.x(0.13), 200, 'P', 'sm b') });
}
function twavePicture(t) {
  const b0 = normalBeat(), fr = BEAT_FR(), u = lerp(b0.q1, b0.t1 + 0.02, t);
  const rec = span(u, b0.t0, b0.t1);
  let notes = T(fr.x(0.13), 200, 'P', 'sm b') + T(fr.x(b0.q0 + 0.055), 98, 'QRS', 'sm b');
  notes += T(16, 340, 'recovery: opposite charge, running the', 'xs b', 'start') + T(16, 364, 'opposite way, so the T points like the QRS', 'xs b', 'start');
  if (u > b0.t0 + 0.12) notes += T(fr.x(0.78), 180, 'T', 'sm b');
  const conduction = { sa: 1, atria: 1, av: 1, his: 1, bundles: 1, purkinje: 1, ventricles: 1 - rec };
  return wavePicture(u, { conduction, arrowPart: 'recovery', parts: waveHi(b0, fr, b0.t0, b0.t1, 't-wave', u), notes });
}

/* ---------- Step 12: one beat with its intervals ---------- */
function beatPicture(t) {
  const b0 = normalBeat(), fr = frame(0, 1, 20, 460, 200, 140), u = lerp(0, 1, t);
  let b = T(20, 36, 'lead II, one beat', 'xs b', 'start') + baseLine(fr) + inkTrace(traceD(b0, 'II', fr, 0, u)) + pen(b0, 'II', fr, u);
  if (u > b0.pEnd) b += T(fr.x(0.13), 168, 'P', 'sm b');
  if (u > b0.q1) b += T(fr.x(b0.q0 + 0.055), 52, 'QRS', 'sm b');
  if (u > b0.t1 - 0.05) b += T(fr.x(0.78), 140, 'T', 'sm b');
  const Y = [272, 318, 364];
  if (u > b0.q0) b += `<g data-part="pr">${bracket(fr.x(b0.p0), fr.x(b0.q0), Y[0])}${T(fr.x(b0.p0), Y[0] + 24, 'PR interval', 'xs b', 'start')}</g>`;
  if (u > b0.q1) b += `<g data-part="qrs-width">${bracket(fr.x(b0.q0), fr.x(b0.q1), Y[1])}${T(fr.x(b0.q1) + 8, Y[1] - 2, 'QRS duration', 'xs b', 'start')}</g>`;
  if (u > b0.t1) b += `<g data-part="qt">${bracket(fr.x(b0.q0), fr.x(b0.t1), Y[2])}${T(fr.x(b0.q0), Y[2] + 24, 'QT interval', 'xs b', 'start')}</g>`;
  return b;
}

/* ---------- Step 13: the mean QRS axis ---------- */
function meanPicture(t) {
  const b0 = normalBeat(), o = [150, 200], R = 130, k = 126;
  let b = `<g opacity=".8">${wheel(o, R, { cls: 'xs b', pad: 16, labels: false })}${['II', 'aVL'].map(n => { const [, l] = lineAt(o, LIMB[n], 0, R + 18); return T(l[0], l[1] + 6, n, 'xs b'); }).join('')}</g>`;
  const u = lerp(b0.q0, b0.q1, span(t, 0, 0.7));
  const pts = [];
  for (let i = 0; i <= 90; i++) { const e = tip(o, b0.vec(b0.q0 + (u - b0.q0) * i / 90), k); pts.push(`${f(e[0])} ${f(e[1])}`); }
  b += `<path d="M${pts.join(' L')}" fill="none" stroke="${INK}" stroke-width="2"/>`;
  if (t < 0.72) b += vecArrow(o, frontal(b0.vec(u)), k, { w: 3 });
  const ax = AX(), m = [Math.cos(rad(ax)), Math.sin(rad(ax))];
  b += `<g data-part="axis" ${fade(span(t, 0.7, 0.85))}>${arrowBlue(o, tip(o, m, 112), 6)}${T(16, 396, 'mean QRS axis', 'sm b blue', 'start')}</g>`;
  b += T(472, 52, 'II, along it: tallest', 'xs b', 'end') + miniBeat('II', 336, 472, 150, 54);
  b += T(472, 252, 'aVL, at right angles: small', 'xs b', 'end') + miniBeat('aVL', 336, 472, 320, 54);
  return b;
}

/* ---------- Steps 14 to 18: what changes it ---------- */
const SAY = (x, y, words, anchor = 'start') => T(x, y, words, 'sm b blue', anchor);
// 14: the atria set off from below: the atrial arrow turns up, the P wave flips in lead II.
function atrialPicture(t) {
  const e = ease.inOut(span(t, 0.1, 0.85)), ang = lerp(LIMB.II, LOW_ATRIA, e);
  const live = normalBeat({ pAngle: ang }), b0 = normalBeat(), fr = frame(0, 0.5, 200, 468, 220, 120);
  const o = [96, 200], lead = lineAt(o, LIMB.II, 0, 120)[1], normal = lineAt(o, LIMB.II, 0, 84)[1];
  let b = `<path d="M${o[0]} ${o[1]} L${f(lead[0])} ${f(lead[1])}" stroke="${MUTED}" stroke-width="1.5" stroke-dasharray="4 4"/>${T(lead[0] + 8, lead[1] + 8, 'lead II +', 'xs b', 'start')}`;
  b += `<g class="ghost" data-ghost="normal"><path d="M${o[0]} ${o[1]} L${f(normal[0])} ${f(normal[1])}" stroke="${GHOST}" stroke-width="3" stroke-dasharray="6 5"/></g>`;
  b += `<g data-part="p-wave">${vecArrow(o, [Math.cos(rad(ang)), Math.sin(rad(ang))], 84, { w: 5 })}</g>`;
  b += T(16, 34, 'the atrial arrow', 'xs b', 'start');
  b += baseLine(fr) + ghostTrace(traceD(b0, 'II', fr)) + inkTrace(traceD(live, 'II', fr));
  b += T(fr.x(0.13), 176, 'P', 'sm b') + T(fr.x(0.37), 80, 'QRS', 'sm b');
  b += `<g ${fade(span(t, 0.55, 0.85))}>${arrowBlue([fr.x(0.13), 252], [fr.x(0.13), 284], 3)}${SAY(fr.x(0.13) + 14, 290, 'P wave flips')}${SAY(16, 370, '↑ arrow turns up')}</g>`;
  b += T(240, 396, 'dashed: the normal arrow and beat', 'xs muted');
  return b;
}
// 15: a slower spread: the QRS widens.
function widePicture(t) {
  const e = ease.inOut(span(t, 0.1, 0.85)), sp = lerp(1, 0.6, e);
  const live = normalBeat({ spread: sp }), b0 = normalBeat(), fr = frame(0, 0.62, 16, 464, 230, 160);
  let b = T(16, 34, 'lead II', 'xs b', 'start') + baseLine(fr) + ghostTrace(traceD(b0, 'II', fr)) + inkTrace(traceD(live, 'II', fr));
  b += `<g data-part="qrs-width">${bracket(fr.x(live.q0), fr.x(live.q1), 300)}</g>`;
  b += `<g ${fade(span(t, 0.45, 0.8))}>${arrowBlue([fr.x(b0.q1), 318], [fr.x(live.q1) + 12, 318], 3)}${SAY(fr.x(live.q0), 352, '↔ QRS widens')}</g>`;
  b += T(fr.x(live.q0), 290, 'QRS', 'xs b', 'end');
  b += T(240, 396, 'dashed: the normal beat', 'xs muted');
  return b;
}
// 16: slower recovery: the T wave comes later, the QT interval lengthens.
function longPicture(t) {
  const e = ease.inOut(span(t, 0.1, 0.85)), rc = lerp(1, 1.3, e);
  const live = normalBeat({ recovery: rc }), b0 = normalBeat(), fr = frame(0, 1.1, 16, 464, 200, 140);
  let b = T(16, 34, 'lead II', 'xs b', 'start') + baseLine(fr) + ghostTrace(traceD(b0, 'II', fr)) + inkTrace(traceD(live, 'II', fr));
  b += T(fr.x(0.13), 160, 'P', 'sm b') + T(fr.x(b0.q0 + 0.05), 52, 'QRS', 'sm b');
  b += `<g data-part="qt">${bracket(fr.x(live.q0), fr.x(live.t1), 300)}${T(fr.x(live.q0), 326, 'QT interval', 'xs b', 'start')}</g>`;
  b += `<g ${fade(span(t, 0.45, 0.8))}>${arrowBlue([fr.x(b0.t1), 270], [fr.x(live.t1) + 10, 270], 3)}${SAY(fr.x(live.t1), 360, 'T comes later: QT longer', 'end')}</g>`;
  b += T(240, 396, 'dashed: the normal beat', 'xs muted');
  return b;
}
// 17: the viewpoint turns from lead II to aVR; the heart is the same.
function viewDeg(t) { return lerp(LIMB.II, LIMB.aVR, ease.inOut(span(t, 0.1, 0.85))); }
function viewPicture(t) {
  const deg = viewDeg(t), b0 = normalBeat(), o = [140, 196], R = 96;
  // a lead at any angle: the beat's arrow along that direction
  const d = [Math.cos(rad(deg)), Math.sin(rad(deg)), 0], fr = frame(0.02, 0.94, 236, 468, 210, 110);
  const pts = [];
  for (let i = 0; i <= 220; i++) { const u = fr.u0 + (fr.u1 - fr.u0) * i / 220, v = b0.vec(u); pts.push(`${f(fr.x(u))} ${f(fr.y(v[0] * d[0] + v[1] * d[1]))}`); }
  let b = `<g opacity=".75">${wheel(o, R, { only: ['II', 'aVR'], cls: 'xs b', pad: 32 })}</g>`;
  b += vecArrow(o, frontal(b0.dirs.main), 78, { w: 5 });
  const [, z] = lineAt(o, deg, 0, R);
  b += `<g data-part="lead"><path d="M${o[0]} ${o[1]} L${f(z[0])} ${f(z[1])}" stroke="${BLUE}" stroke-width="3.5"/><circle cx="${f(z[0])}" cy="${f(z[1])}" r="11" fill="${P.ui.white}" stroke="${BLUE}" stroke-width="2.5"/>${T(z[0], z[1] + 6, '+', 'xs b blue')}</g>`;
  b += T(16, 34, 'the same arrow; the viewpoint turns', 'xs b', 'start');
  b += baseLine(fr) + ghostTrace(traceD(b0, 'II', fr)) + inkTrace(`M${pts.join(' L')}`);
  b += T(fr.x0, 72, deg > -40 && deg < 10 ? 'near right angles: small' : deg >= 10 ? 'from below, left' : 'from up, right', 'xs b', 'start');
  b += `<g ${fade(span(t, 0.7, 0.9))}>${SAY(16, 360, '↓ in aVR every wave points down')}</g>`;
  b += T(240, 396, 'dashed: the beat in lead II', 'xs muted');
  return b;
}
// 18: the mean QRS axis swings up and to the left: lead I stays up, aVF turns down.
const AXIS_SWUNG = -45;
function axisPicture(t) {
  const e = ease.inOut(span(t, 0.1, 0.85)), ax = lerp(AX(), AXIS_SWUNG, e);
  const live = normalBeat({ axis: ax }), b0 = normalBeat(), o = [112, 200], R = 100;
  let b = `<g opacity=".75">${wheel(o, R, { only: ['I', 'aVF'], cls: 'xs b', pad: 16 })}</g>`;
  b += `<g class="ghost" data-ghost="normal"><path d="M${o[0]} ${o[1]} L${f(tip(o, [Math.cos(rad(AX())), Math.sin(rad(AX()))], 84)[0])} ${f(tip(o, [Math.cos(rad(AX())), Math.sin(rad(AX()))], 84)[1])}" stroke="${GHOST}" stroke-width="3" stroke-dasharray="6 5"/></g>`;
  b += `<g data-part="axis">${vecArrow(o, [Math.cos(rad(ax)), Math.sin(rad(ax))], 84, { w: 5 })}</g>`;
  b += T(16, 34, 'the mean QRS axis', 'xs b', 'start');
  const rowAt = (lead, y0, word) => {
    const fr = frame(live.q0 - 0.06, live.q1 + 0.06, 270, 468, y0, 60);
    return T(270, y0 - 80, lead === 'I' ? 'lead I' : 'aVF', 'xs b', 'start') + baseLine(fr) + ghostTrace(traceD(b0, lead, fr)) + inkTrace(traceD(live, lead, fr)) + `<g ${fade(span(t, 0.6, 0.85))}>${T(468, y0 - 80, word, 'xs b blue', 'end')}</g>`;
  };
  b += rowAt('I', 150, 'stays up') + rowAt('aVF', 326, '↓ turns down');
  b += `<g ${fade(span(t, 0.5, 0.8))}>${SAY(16, 360, '↑ swings up and left')}</g>`;
  b += T(16, 396, 'dashed: normal', 'xs muted', 'start');
  return b;
}

/* ---------- Scenes, one per step kind ---------- */
const scenes = {
  heart: { duration: 3200, loop: true, rest: 0.8, render: t => svg('A cut-open heart from the front. A signal starts in the sinoatrial node high in the right atrium, spreads over both atria, pauses at the AV node, then runs down the fast conduction system into both ventricles, lighting each region as it arrives. Labels mark the sinoatrial node, the atria, the conduction system and the ventricles.', heartPicture(t), { h: 412 }) },
  charge: { duration: 3600, rest: 0.5, render: t => svg('A strip of heart muscle seen from the side, with plus signs along its outside at rest. A wave enters from the left: behind its moving edge, the wavefront, the muscle darkens and the signs on the outside turn to minus. At the end every cell has flipped and no front is left.', chargePicture(t), { h: 376 }) },
  vector: { duration: 3600, rest: 0.5, render: t => svg('Two strips of heart muscle, one thick and one thin, with the same wave sweeping along each. Above each wavefront an arrow points the way the wave travels: the thick strip makes a long arrow, the thin strip a short one. When the wave reaches the end, both arrows vanish.', vectorPicture(t), { h: 412 }) },
  electrode: { duration: 3600, rest: 0.6, render: t => svg('A strip of heart muscle with an electrode at each end. A wave travels from left to right. Below, the tracing of the electrode it travels toward rises and stays up while the wave moves, and the tracing of the electrode it leaves dips down; both fall back to flat when the wave has finished.', electrodePicture(t), { h: 412 }) },
  lead: { duration: 6000, loop: true, rest: 0.5, render: t => svg('A fixed arrow pointing down and to the left, and a lead line with a positive end turning slowly around it. The part of the arrow along the line, its shadow, is drawn in blue. A bar at the right shows what the lead records: up when the shadow falls on the positive side, about flat at right angles, and down when it falls on the other side.', leadPicture(t), { h: 412 }) },
  limb: () => svg("The six limb leads drawn as spokes through a small heart: lead I points to the patient's left, aVL up and to the left, II down and to the left, aVF straight down, III down and to the right, and aVR up and to the right. Each lead is labelled at the end it looks from.", limbPicture(), { h: 412 }),
  chest: () => svg('A slice across the chest seen from below, with the front at the top. Six chest electrodes, V1 to V6, sit from just right of the breastbone round to the left side, each joined by a dashed line to the heart in the middle. A thick arrow shows the ventricles running left and toward the back. Small tracings show the beat mostly downward in V1 and mostly upward in V6.', chestPicture(), { h: 412 }),
  pwave: { duration: 3000, rest: 0.55, render: t => svg('A faint cut-open heart with the signal spreading from the sinoatrial node over the atria. A small arrow from the middle of the heart points down and to the left, along the dashed line of lead II. Beside it, the lead II tracing draws a small, rounded upward bump: the P wave.', pwavePicture(t), { h: 400 }) },
  pause: { duration: 2600, render: t => svg('The faint heart with the atria finished and the AV node lit. No arrow, only a dot, sits at the middle of the heart. The lead II tracing, after the P wave, runs flat along its baseline.', pausePicture(t), { h: 400 }) },
  qrs: { duration: 4200, rest: 0.55, render: t => svg('The faint heart as the signal spreads through the ventricles. The arrow first points a little to the right (the septum), then swings to a large arrow down and to the left (the bulk of the ventricles), then a small arrow up (their top), leaving the loop its tip traced. The lead II tracing writes a small dip, a tall spike and a small dip: the QRS complex.', qrsPicture(t), { h: 412 }) },
  twave: { duration: 4000, rest: 0.75, render: t => svg('The faint heart as the ventricles recover. After a flat stretch, a broad arrow pointing down and to the left grows and fades, and the lead II tracing draws a broad, rounded upward T wave after the QRS.', twavePicture(t), { h: 412 }) },
  beat: { duration: 4400, render: t => svg('One beat in lead II drawn across the picture: a small P wave, a tall QRS complex and a broad T wave. Brackets beneath it mark the PR interval from the start of the P wave to the start of the QRS, the QRS duration, and the QT interval from the start of the QRS to the end of the T wave.', beatPicture(t), { h: 400 }) },
  mean: { duration: 3600, render: t => svg('The limb-lead wheel with the loop traced by the ventricles’ arrow during the QRS. A blue arrow, the mean QRS axis, points down and to the left. Beside it, the beat in lead II, which looks along the axis, has the tallest upward QRS, and the beat in aVL, at right angles, has a small one.', meanPicture(t), { h: 412 }) },
  atrial: { duration: 3600, render: t => svg('Drawn over a dashed copy of normal: the atrial arrow turns from down and to the left to pointing up, as when the atria are set off from below. In the lead II tracing beside it, the P wave turns from an upward bump to a downward one, while the QRS stays the same.', atrialPicture(t), { h: 404 }) },
  wide: { duration: 3600, render: t => svg('Lead II drawn over a dashed copy of the normal beat. As the spread through the ventricles slows, the QRS complex stretches out: its bracket widens, with a blue arrow marking how much longer it lasts. The P wave does not change.', widePicture(t), { h: 404 }) },
  long: { duration: 3600, render: t => svg('Lead II drawn over a dashed copy of the normal beat. As recovery slows, the T wave starts later and stretches out, and the QT interval bracket lengthens, marked with a blue arrow. The P wave and the QRS stay where they were.', longPicture(t), { h: 404 }) },
  view: { duration: 4200, render: t => svg('A fixed arrow pointing down and to the left, and a blue lead line turning from lead II, below on the left, to aVR, above on the right. Beside it, the tracing from the turning lead shrinks, passes through a small complex at right angles, and ends with the P, the QRS and the T all pointing down, over a dashed copy of the beat in lead II.', viewPicture(t), { h: 404 }) },
  axisshift: { duration: 3800, render: t => svg('Over a dashed copy of normal, the mean QRS axis arrow swings from down and to the left to up and to the left. Beside it, the QRS in lead I stays mostly upward, while the QRS in aVF turns from mostly upward to mostly downward.', axisPicture(t), { h: 404 }) },
};

/* ---------- Explore freely (and the Clinical values picture) ---------- */
const ui = () => ({ lead: $('#lead'), axis: $('#axis'), atria: $('#atria'), pause: $('#pause'), spread: $('#spread'), recovery: $('#recovery') });
function settings() {
  const u = ui();
  return { axis: +u.axis.value, atria: u.atria.value, pause: +u.pause.value / 100, spread: +u.spread.value / 100, recovery: +u.recovery.value / 100 };
}
function explorePicture(s, lead) {
  const live = beat({ ...NORMAL, ...s }), b0 = normalBeat(), o = [132, 170], R = 92;
  let b = `<g opacity=".75">${wheel(o, R, { cls: 'xs b', pad: 16, emph: lead in LIMB ? lead : null })}</g>`;
  if (lead in LIMB) {
    const [, z] = lineAt(o, LIMB[lead], 0, R);
    b += `<path d="M${o[0]} ${o[1]} L${f(z[0])} ${f(z[1])}" stroke="${BLUE}" stroke-width="3.5"/>`;
  }
  b += `<g class="ghost" data-ghost="normal"><path d="M${o[0]} ${o[1]} L${f(tip(o, frontal(b0.dirs.main), 80)[0])} ${f(tip(o, frontal(b0.dirs.main), 80)[1])}" stroke="${GHOST}" stroke-width="3" stroke-dasharray="6 5"/></g>`;
  b += vecArrow(o, frontal(live.dirs.main), 80, { w: 5 }) + arrowFixed(o, tip(o, frontal(live.dirs.p), 50), { col: MUTED, w: 3, head: { l: 10, w: 6 } });
  b += T(16, 316, 'thick arrow: mean QRS axis', 'xs b', 'start') + T(16, 340, 'thin grey arrow: the atria', 'xs b', 'start');
  if (!(lead in LIMB)) b += T(16, 364, `${lead} is a chest lead: it looks across the chest`, 'xs muted', 'start');
  // The window always holds the whole live beat (and the normal one): a long pause and recovery end the T wave late.
  const fr = frame(0, Math.max(1.1, live.t1 + 0.04, b0.t1 + 0.04), 250, 468, 200, 92);
  b += T(250, 40, lead === 'II' || lead === 'I' || lead === 'III' ? `lead ${lead}` : lead, 'sm b', 'start');
  b += baseLine(fr) + ghostTrace(traceD(b0, lead, fr)) + `<g data-part="trace">${inkTrace(traceD(live, lead, fr))}</g>`;
  b += T(468, 396, 'dashed: normal, same lead', 'xs muted', 'end');
  return b;
}
const pct = x => `${Math.round(x * 100)}% of normal`;
const leadName = l => l in LIMB && !l.startsWith('a') ? `lead ${l}` : l;
function describeBeat(s, lead) {
  const live = beat({ ...NORMAL, ...s }), n = netQRS(live, lead), p = leadAt(live, lead, (live.p0 + live.pEnd) / 2);
  const qrs = n > 0.12 ? 'mostly upward' : n < -0.12 ? 'mostly downward' : 'small, about as much up as down';
  const pw = p > 0.03 ? 'upward' : p < -0.03 ? 'downward' : 'nearly flat';
  return { qrs, pw, n };
}
function renderExplore() {
  const u = ui(), s = settings(), lead = u.lead.value, d = describeBeat(s, lead);
  $('#explore-visual').innerHTML = svg(`The limb-lead wheel with the mean QRS axis arrow and the atrial arrow, and the beat as ${leadName(lead)} records it, drawn over a dashed copy of the normal beat in the same lead. In ${leadName(lead)} the P wave is ${d.pw} and the QRS is ${d.qrs}.`, explorePicture(s, lead), { h: 404 });
  $('#axis-out').textContent = `${s.axis} degrees`;
  $('#pause-out').textContent = pct(s.pause);
  $('#spread-out').textContent = pct(s.spread);
  $('#recovery-out').textContent = pct(s.recovery);
  let html = `<b>${esc(leadName(lead))}.</b> P wave ${d.pw}; QRS ${d.qrs} (net ${d.n >= 0 ? '+' : '-'}${Math.abs(d.n).toFixed(2)} of the largest possible).`;
  if (anchors) {
    const m = measures(anchors, s).values;
    html += ` Model intervals: PR ${m.pr.toFixed(2)} s · QRS ${m.qrs.toFixed(3)} s · QT ${m.qt.toFixed(2)} s · mean QRS axis ${Math.round(m.axis)} degrees.`;
  } else html += ' The reference file did not load, so the model’s intervals in seconds cannot be shown.';
  $('#model-results').innerHTML = html;
}
function wireExplore() {
  const u = ui();
  for (const el of [u.lead, u.atria]) el.addEventListener('change', update);
  for (const el of [u.axis, u.pause, u.spread, u.recovery]) el.addEventListener('input', update);
  $('#reset').addEventListener('click', () => { setModel({ spread: 100, pause: 100, recovery: 100, atria: 'top', axis: 'baseline' }); u.lead.value = 'II'; update(); });
}
function setModel(m) {
  const u = ui();
  u.spread.value = m.spread; u.pause.value = m.pause; u.recovery.value = m.recovery; u.atria.value = m.atria;
  u.axis.value = m.axis === 'baseline' ? Math.round(AX()) : m.axis;
}

/* ---------- Clinical values ---------- */
const DIRECTION = { up: '↑ Expected to rise', down: '↓ Expected to fall', none: '↔ Expected to stay the same', variable: '↕ Can go either way' };
const fmtV = (v, x) => x.toFixed(v.decimals ?? 2);
const scaleFor = v => Array.isArray(v.scale) ? v.scale : [v.low ?? v.typical, v.high ?? v.typical];
const posOf = v => { const [lo, hi] = scaleFor(v); return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
function statusFor(v, x) {
  const shown = +fmtV(v, x);
  if (v.low != null && v.high != null) return shown < v.low ? 'below the typical range' : shown > v.high ? 'above the typical range' : 'inside the typical range';
  const rel = (x - v.typical) / Math.abs(v.typical);
  return Math.abs(rel) < 0.03 ? 'close to the typical value' : rel > 0 ? 'above the typical value' : 'below the typical value';
}
// The state whose model settings match the controls now, or null (a custom setting shows no arrows).
function matchingState() {
  if (!cv) return null;
  const u = ui();
  return cv.states.find(st => { const m = st.model; return +u.spread.value === m.spread && +u.pause.value === m.pause && +u.recovery.value === m.recovery && u.atria.value === m.atria && +u.axis.value === (m.axis === 'baseline' ? Math.round(AX()) : m.axis); }) || null;
}
function buildClinical() {
  $('#disclaimer').textContent = cv.disclaimer;
  const sel = $('#clinical-state');
  sel.innerHTML = cv.states.map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('') + '<option value="custom">Custom settings from Explore freely</option>';
  sel.addEventListener('change', e => { const st = cv.states.find(s => s.id === e.target.value); if (st) { setModel(st.model); update(); } });
  $('#clinical-reset').addEventListener('click', () => { setModel(cv.states[0].model); update(); });
  for (const v of cv.values) {
    const pos = posOf(v), range = v.low != null && v.high != null;
    const row = document.createElement('div');
    row.className = 'value-row'; row.dataset.cv = v.id;
    const left = document.createElement('div');
    left.innerHTML = '<h3></h3><div class="reading"></div><div class="status"></div><div class="direction"></div>';
    left.querySelector('h3').textContent = v.label;
    const right = document.createElement('div');
    const band = range ? `<rect class="band" x="${pos(v.low)}" y="12" width="${f(pos(v.high) - pos(v.low))}" height="22"/><path class="limit" d="M${pos(v.low)} 6 V40 M${pos(v.high)} 6 V40"/>` : '';
    const tick = v.typical != null ? `<path class="typical" d="M${pos(v.typical)} 8 V38"/>` : '';
    right.innerHTML = `<svg class="gauge" viewBox="0 0 400 46" role="img"><path class="track" d="M20 23 H380"/>${band}${tick}<line class="marker" x1="20" x2="20" y1="4" y2="42"/></svg><div class="key"></div>`;
    right.querySelector('svg').setAttribute('aria-label', `${v.label}: ${range ? 'the cited range as a shaded band' : 'the cited typical value as a tick'}, and a blue marker for the teaching model`);
    const [lo, hi] = scaleFor(v);
    right.querySelector('.key').textContent = `${range ? `Cited range ${v.display} ${v.unit} (shaded)${v.typical != null ? `, typical value ${v.typicalDisplay} (tick)` : ''}` : `Cited typical value ${v.display} ${v.unit} (tick; no range given)`} · bar runs ${fmtV(v, lo)} to ${fmtV(v, hi)} · blue line: model`;
    const cite = document.createElement('div');
    cite.className = 'citation';
    cite.textContent = `${v.where} [${v.source}]${v.definition ? ` · What it measures: "${v.definition.excerpt}" ${v.definition.where} [${v.definition.source}]` : ''}${v.note ? ' · ' + v.note : ''}`;
    row.append(left, right, cite);
    $('#value-rows').append(row);
  }
  $('#states-note').textContent = cv.statesNote || '';
  for (const [id, citation] of Object.entries(cv.sources)) {
    const li = document.createElement('li');
    li.textContent = `[${id}] ${citation}`;
    $('#sources').append(li);
  }
  $$('#clinical select, #clinical button').forEach(el => { el.disabled = false; });
}
function renderClinical() {
  if (!cv || !anchors) return;
  const s = settings(), m = measures(anchors, s).values, st = matchingState();
  $('#clinical-visual').innerHTML = svg(`The teaching model now, as lead II records it: P-R interval ${m.pr.toFixed(2)} seconds, QRS ${m.qrs.toFixed(3)} seconds, Q-T interval ${m.qt.toFixed(2)} seconds, mean QRS axis ${Math.round(m.axis)} degrees, drawn over a dashed copy of the normal beat.`, explorePicture(s, 'II'), { h: 404 });
  $('#clinical-state').value = st ? st.id : 'custom';
  $('#state-summary').textContent = st ? `${st.label}. ${st.summary}` : 'Custom settings from Explore freely: no cited state matches them, so no directions are shown.';
  $('#state-evidence').innerHTML = st
    ? `<p>${esc(st.where)} [${esc(st.source)}]</p>${st.mechanismWhere ? `<p>Mechanism: ${esc(st.mechanismWhere)} [${esc(st.mechanismSource)}]</p>` : ''}${st.modelNote ? `<p>${esc(st.modelNote)}</p>` : ''}`
    : '<p>Custom settings: no cited state matches, so no directions are shown.</p>';
  for (const v of cv.values) {
    const row = document.querySelector(`[data-cv="${v.id}"]`), x = m[v.modelKey];
    if (!row) continue;
    row.querySelector('.reading').textContent = `${fmtV(v, x)} ${v.unit}`;
    row.querySelector('.status').textContent = `Model: ${statusFor(v, x)}`;
    const mk = row.querySelector('.marker'), px = posOf(v)(x);
    mk.setAttribute('x1', px); mk.setAttribute('x2', px);
    const dir = row.querySelector('.direction'), d = st?.shifts?.[v.id];
    dir.textContent = !st ? '' : st.reference ? 'Reference state: no change claimed' : d ? `${DIRECTION[d]} (${st.label.toLowerCase()})` : 'No direction stated by the cited sources';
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
    for (const id of ['pr', 'qrs', 'qt', 'axis']) if (typeof data.modelBaseline?.[id] !== 'number' || !data.values?.some(v => v.id === id)) throw new Error(`no ${id}`);
    cv = data;
    anchors = { ...cv.modelBaseline };
    buildClinical();
    nameSources($('#clinical'), $('#explore'));
  } catch (err) {
    cv = null; anchors = null;
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = `The reference file did not load (${err.message}). Reload the page to try again; the lesson and Explore freely still run, without times in seconds.`;
  }
  setModel({ spread: 100, pause: 100, recovery: 100, atria: 'top', axis: 'baseline' });
  wireExplore();
  update();
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
