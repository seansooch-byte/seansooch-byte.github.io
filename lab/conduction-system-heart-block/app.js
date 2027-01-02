// Lesson 54: The conduction system and heart block. The kit (/lab/kit/kit.js) runs the page; this file holds the
// pictures, drawn with the shared art library (/lab/kit/art/), and the Clinical values and Explore freely tabs.
//
// Expected behaviour (a single lesson has no test runner: lab-check and lab-walk are its tests):
//   - Every picture is 480 wide and at most 420 tall, set in the kit's text classes, with no two labels
//     overlapping at any moment.
//   - The wiring steps (1 to 6, and 12) draw the four-chamber heart with its conduction system; the signal
//     lights each part in turn in blue, the one colour that means "the thing taught, or what changed".
//   - The rhythm pictures (steps 7 to 11, every "What changes it" step and both reference tabs) are drawn from
//     model.js, beat by beat: a rhythm strip (P wave, QRS complex, T wave) and under it a ladder diagram with
//     one row each for the atria, the AV node and the ventricles. A change is drawn over a dashed strip of
//     normal and morphs from normal (t = 0) to the changed rhythm (t = 1); a stopped signal ends in a red bar,
//     and a backup pacemaker's escape beat starts at an ink dot.
//   - No reference number lives in this file. The model's anchors come from clinical-values.json; if it cannot
//     load, the pictures run on the model's unit-free shape and no number in clinical units is shown.
import { lesson } from '/lab/kit/kit.js';
import { svg, text, f, clamp, lerp, ease, span, readout, esc } from '/lab/kit/draw.js';
import { P, arrowFixed, leader, textWidth, sampleAlong, inhibit } from '/lab/kit/art/core.js';
import { heartSection } from '/lab/kit/art/heart.js';
import { acetylcholine, noradrenaline } from '/lab/kit/art/molecules.js';
import { nameSources } from '/lab/kit/sources.js';
import { RHYTHMS, BACKUPS, NORMAL, anchorsFrom, rel, solve, beats } from './model.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const BLUE = P.ui.blue, INK = P.ui.ink, MUTED = P.ui.muted, GHOST = P.ui.ghost, RULE = P.ui.rule;
const T = text;
const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;
const arrowB = (a, b, w = 3, op = 1) => arrowFixed(a, b, { col: BLUE, w, head: { l: 10, w: 6 }, attrs: op < 1 ? ` opacity="${f(clamp(op, 0, 1))}"` : '' });
let anchors = null, cv = null;

/* ---------- The heart and its wiring (steps 1 to 6) ---------- */
const HS = { x: 112, y: 34, s: 1.2 };
const heartParts = { ra: 'atria', la: 'atria', lv: 'ventricles', rv: 'ventricles' };
const heartAt = (stage, key, g = HS) => heartSection({ ...g, conduction: stage, parts: heartParts, key });
// A label in a side column with a straight leader to its target.
const name = (words, x, y, side, at, part = '', cls = 'xs b') => `<g${part ? ` data-part="${part}"` : ''}>${T(x, y, words, cls, side)}${leader([x + (side === 'start' ? 1 : -1) * (textWidth(words, cls) + 6), y - 5], at, { elbow: false })}</g>`;
const OFF = { sa: 0, atria: 0, av: 0, his: 0, bundles: 0, purkinje: 0, ventricles: 0 };
const scaleStage = (st, k) => Object.fromEntries(Object.entries({ ...OFF, ...st }).map(([n, v]) => [n, v * k]));
// One whole beat: node, atria, the pause in the AV node, the fast wiring, the ventricles.
const beatStage = t => ({ sa: span(t, 0, 0.05), atria: span(t, 0.05, 0.28), av: span(t, 0.26, 0.34), his: span(t, 0.48, 0.53), bundles: span(t, 0.52, 0.6), purkinje: span(t, 0.58, 0.68), ventricles: span(t, 0.6, 0.82) });

function pathPicture(t) {
  const h = heartAt(scaleStage(beatStage(t), 1 - span(t, 0.88, 0.98)), 'path');
  // A plain line of text first, so the picture's first text sits at the top level (the walk's control clones it there).
  let b = T(240, 398, 'node, atria, pause, fast wiring, ventricles', 'xs muted') + h.svg;
  b += name('sinoatrial node', 8, 96, 'start', h.at.sa, 'sa') + name('AV node', 8, 262, 'start', h.at.av, 'av');
  b += name('bundle branches', 472, 214, 'end', h.at.lbb, 'bundle-branches') + name('Purkinje fibres', 472, 340, 'end', h.at.purkinje, 'purkinje');
  return b;
}
const pulse = (t, at, w = 0.14) => clamp(1 - Math.abs(t - at) / w, 0, 1);
function saPicture(t) {
  const k = Math.max(pulse(t, 0.12), pulse(t, 0.62));
  const h = heartAt({ ...OFF, sa: k }, 'sa');
  let b = T(240, 398, 'it fires on its own, again and again', 'xs muted') + h.svg;
  b += name('sinoatrial (SA) node', 8, 96, 'start', h.at.sa, 'sa', `xs b${k > 0.3 ? ' blue' : ''}`);
  b += name('right atrium', 8, 262, 'start', h.at.ra, 'atria');
  return b;
}
function atriaPicture(t) {
  const off = 1 - span(t, 0.88, 0.98);
  const h = heartAt(scaleStage({ sa: span(t, 0, 0.08), atria: span(t, 0.08, 0.62) }, off), 'atria');
  let b = T(240, 398, 'the ring between the chambers stops the signal', 'xs muted') + h.svg;
  b += name('right atrium', 8, 262, 'start', h.at.ra, 'atria') + name('left atrium', 472, 150, 'end', h.at.la, 'atria');
  b += name('ventricles: not yet', 472, 340, 'end', h.at.lv, 'ventricles');
  return b;
}
function avPicture(t) {
  const off = 1 - span(t, 0.9, 0.98), held = span(t, 0.3, 0.36) * (1 - span(t, 0.72, 0.78));
  const h = heartAt(scaleStage({ sa: span(t, 0, 0.04), atria: span(t, 0.04, 0.24), av: span(t, 0.24, 0.32), his: span(t, 0.72, 0.78), bundles: span(t, 0.77, 0.88) }, off), 'av');
  let b = T(240, 398, 'the pause lets the atria finish emptying', 'xs muted') + h.svg;
  b += `<g data-part="av">${T(472, 60, 'AV node:', 'xs b', 'end')}${T(472, 84, 'holds the signal', `xs b${held > 0.3 ? ' blue' : ''}`, 'end')}${leader([402, 56], h.at.av, { elbow: false })}</g>`;
  b += name('atria', 8, 150, 'start', h.at.ra, 'atria');
  return b;
}
function fastPicture(t) {
  const off = 1 - span(t, 0.9, 0.98);
  const h = heartAt(scaleStage({ sa: 1, atria: 1, av: 1, his: span(t, 0.12, 0.28), bundles: span(t, 0.26, 0.7) }, off), 'fast');
  let b = T(240, 398, 'fast cables down each side of the septum', 'xs muted') + h.svg;
  b += name('bundle of His', 472, 110, 'end', h.at.his, 'his') + name('left bundle branch', 472, 214, 'end', h.at.lbb, 'bundle-branches');
  b += name('right bundle branch', 8, 340, 'start', h.at.rbb, 'bundle-branches') + name('septum', 472, 360, 'end', h.at.septum, 'septum');
  return b;
}
function purkinjePicture(t) {
  const off = 1 - span(t, 0.9, 0.98);
  const h = heartAt(scaleStage({ sa: 1, atria: 1, av: 1, his: 1, bundles: span(t, 0, 0.12), purkinje: span(t, 0.12, 0.38), ventricles: span(t, 0.22, 0.78) }, off), 'purkinje');
  let b = T(240, 398, 'septum first, then the tip, then the base', 'xs muted') + h.svg;
  b += name('Purkinje fibres', 472, 340, 'end', h.at.purkinje, 'purkinje') + name('left ventricle', 472, 214, 'end', h.at.lv, 'ventricles');
  b += name('right ventricle', 8, 340, 'start', h.at.rv, 'ventricles');
  return b;
}

/* ---------- Two nerves on the nodes (step 12) ---------- */
const HN = { x: 118, y: 66, s: 1.1 };
const VAGUS = ['M52 64 C70 110 120 142 162 172', 'M112 134 C150 162 196 204 219 235'];
const SYMP = ['M428 64 C404 112 252 132 173 172', 'M300 120 C270 152 248 200 229 236'];
const nerve = ds => ds.map(d => `<path d="${d}" fill="none" stroke="${P.nerve.line}" stroke-width="5.5" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${P.nerve.base}" stroke-width="3.2" stroke-linecap="round"/>`).join('');
const ALONG = { vagus: VAGUS.map(d => sampleAlong(d, 40)), symp: SYMP.map(d => sampleAlong(d, 40)) };
function nervesPicture(t) {
  const k = Math.max(pulse(t, 0.2, 0.12), pulse(t, 0.7, 0.12));
  const h = heartAt({ ...OFF, sa: k }, 'nerves', HN);
  let b = T(240, 398, 'rose: acetylcholine; bronze: noradrenaline', 'xs muted') + h.svg;
  b += `<g data-part="vagus">${nerve(VAGUS)}${T(8, 24, 'vagus nerve', 'xs b', 'start')}${T(8, 46, 'slows the nodes', 'xs muted', 'start')}</g>`;
  b += `<g data-part="sympathetic">${nerve(SYMP)}${T(472, 24, 'sympathetic nerves', 'xs b', 'end')}${T(472, 46, 'speed them up', 'xs muted', 'end')}</g>`;
  // messengers travel down each nerve toward the nodes
  const glyphs = (set, draw) => set.map(q => [0, 1, 2].map(j => { const u = (t + j / 3) % 1, i = Math.min(q.length - 1, Math.round(u * (q.length - 1))); return draw(q[i][0], q[i][1]); }).join('')).join('');
  b += glyphs(ALONG.vagus, (x, y) => acetylcholine({ x, y, s: 0.9, part: false }).svg);
  b += glyphs(ALONG.symp, (x, y) => noradrenaline({ x, y, s: 0.9, part: false }).svg);
  b += name('SA node', 8, 196, 'start', h.at.sa, 'sa') + name('AV node', 8, 300, 'start', h.at.av, 'av');
  return b;
}

/* ---------- The rhythm strip and its ladder diagram (steps 7 to 11, 13 to 19, both tabs) ---------- */
// Time runs in normal cycles across the window; the strip's baseline is SB; the ladder's rows lie between A0 and V1.
const R = { X0: 108, X1: 470, WIN: 4.6, SB: 136, AMP: 60, CY: 174, A0: 196, A1: 222, V0: 270, V1: 296 };
const xOf = t => R.X0 + t / R.WIN * (R.X1 - R.X0);
const gauss = (t, c, s) => Math.exp(-0.5 * ((t - c) / s) ** 2);
// The tracing at time t: a small P wave per atrial beat; per ventricular beat a QRS complex (wide ones are
// slower and notched) and its T wave, which turns over when the complex is wide.
function ecgAt(t, bt) {
  let y = 0;
  for (const p of bt.P) { const d = t - p.t; if (d > -0.1 && d < 0.2) y += 0.16 * gauss(t, p.t + 0.06, 0.026); }
  for (const q of bt.Q) {
    const d = t - q.t;
    if (q.amp <= 0.001 || d < -0.06 || d > 0.8) continue;
    // a wide complex: two broad, overlapping peaks (a notched top), the small q and the S wave fading out
    const w = q.wide;
    y += q.amp * (-0.08 * (1 - w) * gauss(t, q.t + 0.012, 0.007) + (1 - 0.3 * w) * gauss(t, q.t + 0.04 + 0.012 * w, 0.011 + 0.014 * w)
      + 0.78 * w * gauss(t, q.t + 0.04 + 0.085 * w, 0.011 + 0.018 * w) - 0.22 * (1 - w) * gauss(t, q.t + 0.07, 0.009)
      + 0.26 * (1 - 1.8 * w) * gauss(t, q.t + 0.42 + 0.08 * w, 0.06));
  }
  return y;
}
const qrsLen = q => 0.1 + 0.1 * q.wide;
// Sample finely round each QRS complex, coarsely elsewhere.
function traceD(bt, { from = 0, to = R.WIN, x = xOf, sb = R.SB, amp = R.AMP } = {}) {
  const ts = [];
  for (let t = from; t <= to; t += 0.01) ts.push(t);
  for (const q of bt.Q) if (q.amp > 0.001) for (let t = q.t - 0.02; t < q.t + 0.22; t += 0.0025) if (t > from && t < to) ts.push(t);
  ts.sort((a, c) => a - c);
  if (ts[ts.length - 1] < to) ts.push(to);
  return ts.length < 2 ? '' : 'M' + ts.map(t => `${f(x(t))} ${f(sb - amp * ecgAt(t, bt))}`).join(' L');
}
const inWin = (t, to = R.WIN) => t >= 0 && t <= to;
let normalCache = null;
const normalBeats = () => (normalCache && normalCache.a === anchors ? normalCache : (normalCache = { a: anchors, bt: beats(anchors, {}) })).bt;

// The strip: its name, an optional dashed normal under it, and the live trace.
function stripArt(bt, { ghost = false, upTo = R.WIN } = {}) {
  let s = T(8, R.SB + 6, 'rhythm strip', 'xs b', 'start');
  if (ghost) s += `<path d="${traceD(normalBeats())}" fill="none" stroke="${GHOST}" stroke-width="3" stroke-dasharray="6 5" stroke-linejoin="round"/>`;
  const to = Math.min(upTo, R.WIN);
  if (to > 0.01) s += `<g data-part="trace"><path d="${traceD(bt, { to })}" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/></g>`;
  return s;
}
// The PR interval of each linked beat, as a bracket under the strip.
function prBrackets(bt, { col = BLUE, upTo = R.WIN, part = '' } = {}) {
  let s = '';
  for (const p of bt.P) {
    const q = p.q != null ? bt.Q[p.q] : null;
    if (!q || p.cross < 0.5 || q.amp < 0.5 || !inWin(q.t) || q.t > upTo) continue;
    const a = xOf(p.t), z = xOf(q.t);
    s += `<path d="M${f(a)} ${R.CY - 6} V${R.CY} H${f(z)} V${R.CY - 6}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round"/>`;
  }
  return s && part ? `<g data-part="${part}">${s}</g>` : s;
}
// How long each QRS complex lasts, as a bracket under the strip.
function qrsBrackets(bt, { col = BLUE } = {}) {
  let s = '';
  for (const q of bt.Q) {
    if (q.amp < 0.5 || !inWin(q.t) || q.t + qrsLen(q) > R.WIN) continue;
    const a = xOf(q.t - 0.01), z = xOf(q.t + qrsLen(q));
    s += `<path d="M${f(a)} ${R.CY - 6} V${R.CY} H${f(z)} V${R.CY - 6}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round"/>`;
  }
  return s;
}
// Where a backup's beat starts on the ladder.
const originY = site => site === 'avNode' ? R.A1 + 0.72 * (R.V0 - R.A1) : site === 'bundle' ? R.V0 : (R.V0 + R.V1) / 2;
function ladderArt(bt, { ghost = false, upTo = R.WIN, labels = true } = {}) {
  const { A0, A1, V0, V1, X0, X1 } = R;
  let s = `<path d="M${X0} ${A0} H${X1} M${X0} ${A1} H${X1} M${X0} ${V0} H${X1} M${X0} ${V1} H${X1}" stroke="${RULE}" stroke-width="1.5"/>`;
  if (labels) s += T(8, A0 + 19, 'atria', 'xs b', 'start') + T(8, (A1 + V0) / 2 + 6, 'AV node', 'xs b', 'start') + T(8, V0 + 19, 'ventricles', 'xs b', 'start');
  if (ghost) {
    const n = normalBeats();
    let g = '';
    for (const p of n.P) { const q = n.Q[p.q]; if (q && inWin(q.t)) g += `M${f(xOf(p.t + 0.09))} ${A1} L${f(xOf(q.t))} ${V0} `; }
    s += `<path d="${g}" fill="none" stroke="${GHOST}" stroke-width="2" stroke-dasharray="4 4"/>`;
  }
  let lines = '', stops = '', backups = '';
  const L = (a, b, op = 1, w = 2.5) => op > 0.02 ? `<path d="M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])}" stroke="${INK}" stroke-width="${w}" stroke-linecap="round"${op < 1 ? ` opacity="${f(op)}"` : ''}/>` : '';
  for (const p of bt.P) {
    if (!inWin(p.t) || p.t > upTo) continue;
    const a = [xOf(p.t), A0], b = [xOf(p.t + 0.09), A1];
    lines += L(a, b);
    const q = p.q != null ? bt.Q[p.q] : null;
    if (q && p.cross > 0.02) lines += L(b, [xOf(Math.min(q.t, R.WIN)), V0], p.cross);
    if (p.cross < 0.98) {
      const op = 1 - p.cross, e = [b[0] + 12, (A1 + V0) / 2];
      stops += `<g ${fade(op)}>${inhibit(`M${f(b[0])} ${A1} L${f(e[0])} ${f(e[1])}`, { w: 2.5, bar: 12 })}</g>`;
    }
  }
  for (const q of bt.Q) {
    if (q.amp <= 0.02 || !inWin(q.t) || q.t > upTo) continue;
    const x = xOf(q.t), end = [xOf(q.t + 0.05 + 0.1 * q.wide), V1];
    if (q.escape > 0.02) {
      const y0 = originY(q.site), op = q.escape * q.amp;
      backups += `<g ${fade(op)}><circle cx="${f(x)}" cy="${f(y0)}" r="5" fill="${INK}"/>${y0 < V0 ? L([x, y0], [x, V0]) : ''}${y0 > V0 ? L([x, y0], [x + 4, V0]) : ''}</g>`;
    }
    lines += L([x, V0], end, q.amp);
  }
  return `${s}<g data-part="ladder">${lines}</g>${stops ? `<g data-part="blocked">${stops}</g>` : ''}${backups ? `<g data-part="escape">${backups}</g>` : ''}`;
}
function legendRow(y, { escape = false, stopped = false, ghost = true } = {}) {
  let s = '';
  if (ghost) s += `<path d="M16 ${y - 6} H46" stroke="${GHOST}" stroke-width="3" stroke-dasharray="6 5"/>${T(54, y, 'normal', 'xs', 'start')}`;
  if (escape) s += `<circle cx="146" cy="${y - 6}" r="5" fill="${INK}"/>${T(158, y, 'a backup fires', 'xs', 'start')}`;
  if (stopped) s += `${inhibit(`M298 ${y - 6} L314 ${y - 6}`, { w: 2.5, bar: 12 })}${T(324, y, 'signal stopped', 'xs', 'start')}`;
  return s;
}
const anyEscape = bt => bt.Q.some(q => q.escape > 0.5 && q.amp > 0.5 && inWin(q.t));
const anyStop = bt => bt.P.some(p => p.cross < 0.5 && inWin(p.t));
const RH = 344;
// The whole rhythm picture for a set of beats.
function rhythmArt(bt, { ghost = true, upTo = R.WIN, pr = false, prCol = BLUE, qrs = false, legend = true } = {}) {
  let b = stripArt(bt, { ghost, upTo });
  if (pr) b += prBrackets(bt, { col: prCol, upTo });
  else if (qrs) b += qrsBrackets(bt);
  b += ladderArt(bt, { ghost, upTo });
  if (legend) b += legendRow(334, { escape: anyEscape(bt), stopped: anyStop(bt), ghost });
  return b;
}

/* ---------- What a set of beats shows, compared with normal ---------- */
const NORMAL_PR = () => normalBeats().m.pr[0];
function compareRows(m, { omit = [] } = {}) {
  const rows = [];
  const d = m.vent > 1.005 ? 'up' : m.vent < 0.995 ? 'down' : 'same';
  rows.push(['Ventricular rate', d, d === 'up' ? 'faster' : d === 'down' ? 'slower' : 'no change']);
  if (!omit.includes('pr')) {
    if (!m.pr.length) rows.push(['PR interval', '', 'none: no signal crosses']);
    else {
      const hi = Math.max(...m.pr), lo = Math.min(...m.pr), n = NORMAL_PR();
      rows.push(['PR interval', hi > n * 1.01 ? 'up' : 'same', hi > n * 1.01 ? (hi - lo > 0.005 ? 'longer, growing beat by beat' : 'longer') : 'no change']);
    }
  }
  rows.push(['P waves with a QRS after them', m.link === 'all' ? 'same' : 'down', m.link === 'all' ? 'every one' : m.link === 'some' ? 'some are stopped' : 'none: no link']);
  rows.push(['QRS complex', m.wide > 0.5 ? 'up' : 'same', m.wide > 0.5 ? 'wider' : 'narrow, as normal']);
  return rows;
}
const describe = (m, opts) => compareRows(m, opts).map(([k, , w]) => `${k.toLowerCase()}: ${w}`).join('; ');

/* ---------- Reading the rhythm (steps 7 to 11) ---------- */
// Fewer beats, drawn wider than on the other strips, so each wave can carry its name.
const S7 = { WIN: 2.7, x: tt => 16 + tt / 2.7 * 448 };
function stripPicture(t) {
  const bt = normalBeats(), upTo = t * S7.WIN, x = S7.x;
  const seg = (a, z, part) => z > a && a < upTo ? `<g data-part="${part}"><path d="${traceD(bt, { from: a, to: Math.min(z, upTo), x })}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></g>` : '';
  let b = T(16, 30, 'time runs left to right', 'xs muted', 'start') + arrowFixed([204, 24], [264, 24], { col: MUTED, w: 2 });
  if (upTo > 0.01) b += `<g data-part="trace"><path d="${traceD(bt, { to: Math.min(upTo, S7.WIN), x })}" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/></g>`;
  for (const p of bt.P) if (p.t < S7.WIN) b += seg(Math.max(0, p.t - 0.01), p.t + 0.13, 'p');
  for (const q of bt.Q) if (q.t < S7.WIN) b += seg(q.t - 0.015, q.t + qrsLen(q) + 0.01, 'qrs') + seg(q.t + 0.26, Math.min(q.t + 0.62, S7.WIN), 'twave');
  const p = bt.P[1], q = bt.Q[p.q];
  if (upTo > p.t + 0.08) b += `<g data-part="p">${T(x(p.t + 0.06), R.SB - 24, 'P', 'sm b')}</g>`;
  if (upTo > q.t + 0.05) b += `<g data-part="qrs">${T(x(q.t + 0.04) + 12, R.SB - R.AMP + 10, 'QRS', 'sm b', 'start')}</g>`;
  if (upTo > q.t + 0.45) b += `<g data-part="twave">${T(x(q.t + 0.42), R.SB - 32, 'T', 'sm b')}</g>`;
  b += T(240, 204, 'P: the atria fire · QRS: the ventricles fire · T: they recover', 'xs muted');
  return b;
}
// One beat, drawn wide, with the PR interval split into its parts (shares from the model).
function prPicture(t) {
  const bt = normalBeats(), r = rel(anchors), p = bt.P[0], q = bt.Q[p.q], x = tt => 60 + (tt - p.t + 0.04) * 520, sb = 160, amp = 100;
  const upTo = p.t - 0.04 + t * 0.78;
  let b = T(240, 398, 'in this model most of the PR interval is the AV node\'s hold', 'xs muted');
  b += `<g data-part="trace"><path d="${traceD(bt, { from: p.t - 0.04, to: Math.min(upTo, p.t + 0.74), x, sb, amp })}" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/></g>`;
  const a0 = x(p.t), a1 = x(p.t + 0.6 * r.prRest), a2 = x(p.t + 0.6 * r.prRest + r.av), a3 = x(q.t), by = 222;
  if (upTo > q.t) {
    b += `<g data-part="pr"><path d="M${f(a0)} ${by - 30} V${by - 20} H${f(a3)} V${by - 30}" fill="none" stroke="${BLUE}" stroke-width="2.5"/>${T((a0 + a3) / 2, by - 36, 'PR interval', 'sm b blue')}</g>`;
  }
  const seg = (xa, xb, col, line) => `<rect x="${f(xa)}" y="${by}" width="${f(Math.max(0, xb - xa))}" height="18" fill="${col}" stroke="${line}" stroke-width="1.25"/>`;
  const k = span(upTo, p.t, q.t), cur = lerp(a0, a3, k);
  b += seg(a0, Math.min(cur, a1), P.myo.base, P.myo.line);
  if (cur > a1) b += `<g data-part="av">${seg(a1, Math.min(cur, a2), P.conduction.base, P.conduction.line)}</g>`;
  if (cur > a2) b += seg(a2, cur, P.conduction.lo, P.conduction.line);
  b += `<path d="M${f(a0)} ${by - 4} V${by + 22} M${f(a3)} ${by - 4} V${by + 22}" stroke="${INK}" stroke-width="1.5"/>`;
  b += name('atria spread', 8, 286, 'start', [(a0 + a1) / 2, by + 18]);
  b += `<g data-part="av">${T((a1 + a2) / 2 + 24, 318, 'the AV node holds it', 'xs b blue', 'start')}${leader([(a1 + a2) / 2 + 18, 313], [(a1 + a2) / 2, by + 18], { elbow: false })}</g>`;
  b += name('fast wiring', 470, 286, 'end', [(a2 + a3) / 2, by + 18]);
  b += T(x(p.t + 0.06), sb - 26, 'P', 'sm b') + (upTo > q.t + 0.05 ? T(x(q.t + 0.04) + 10, sb - amp + 6, 'QRS', 'sm b', 'start') : '');
  return b;
}
function ladderPicture(t) {
  const bt = normalBeats(), upTo = t * R.WIN;
  let b = T(240, 374, 'one line per signal, from the atria down to the ventricles', 'xs muted');
  b += rhythmArt(bt, { ghost: false, upTo, legend: false });
  b += `<path d="M${f(xOf(Math.min(upTo, R.WIN)))} 64 V${R.V1 + 8}" stroke="${MUTED}" stroke-width="1.5" stroke-dasharray="3 4"/>`;
  b += T(8, 30, 'each slant across the AV node row is its hold', 'xs b', 'start');
  return b;
}
const BK = [['sa', 'SA node'], ['avNode', 'AV node'], ['bundle', 'bundle of His'], ['branches', 'bundle branches'], ['purkinje', 'Purkinje fibres']];
function backupPicture(t) {
  const r = rel(anchors), x0 = 180, x1 = 466, win = 4.6, xs = tt => x0 + tt / win * (x1 - x0), now = t * win;
  let b = T(240, 398, 'the lower it sits, the slower it fires', 'xs muted');
  b += T(16, 30, 'each pacemaker firing on its own', 'sm b', 'start');
  BK.forEach(([key, words], i) => {
    const y = 90 + i * 62, rate = i === 0 ? 1 : r[key];
    let row = T(16, y + 6, words, 'xs b', 'start') + `<path d="M${x0} ${y} H${x1}" stroke="${RULE}" stroke-width="1.5"/>`;
    for (let j = 0, tt = 0.3; tt < win; j++, tt = 0.3 + j / rate) {
      const lit = now >= tt && now - tt < 0.35;
      row += `<circle cx="${f(xs(tt))}" cy="${y}" r="7" fill="${lit ? BLUE : P.conduction.base}" stroke="${lit ? BLUE : P.conduction.line}" stroke-width="1.4"/>`;
    }
    b += `<g data-part="${i ? 'backups' : 'sa'}">${row}</g>`;
  });
  b += T(x1, 66, 'fastest: sets the rate', 'xs b blue', 'end');
  b += `<path d="M${f(xs(now))} 58 V362" stroke="${MUTED}" stroke-width="1.5" stroke-dasharray="3 4"/>`;
  return b;
}
const ESCAPE_STOP = 1.6;
function escapePicture(t) {
  const bt = beats(anchors, { stopAt: ESCAPE_STOP }), upTo = 0.2 + t * (R.WIN - 0.2);
  const firstEsc = bt.Q.find(q => q.escape > 0.5);
  let b = rhythmArt(bt, { upTo });
  b += `<g ${fade(span(upTo, ESCAPE_STOP + 0.2, ESCAPE_STOP + 0.5))}>${T(16, 24, 'in this example the SA node falls silent', 'xs b red', 'start')}</g>`;
  if (firstEsc) b += `<g ${fade(span(upTo, firstEsc.t + 0.05, firstEsc.t + 0.3))}>${T(16, 48, 'after a pause the AV node fires: an escape beat', 'xs b blue', 'start')}</g>`;
  return b;
}

/* ---------- What changes it (steps 13 to 19) ---------- */
// Each change: the model settings at k (0 normal, 1 changed), its words, and where its arrow points.
const peakX = q => xOf(q.t + 0.04);
const linked = bt => bt.P.filter(p => p.q != null && p.cross >= 0.5 && bt.Q[p.q].amp >= 0.5 && inWin(bt.Q[p.q].t));
const spreadArrow = (bt, i = 2) => { const g = normalBeats().Q.filter(q => q.amp > 0.5)[i], q = bt.Q.filter(x => x.amp > 0.5)[i]; return g && q && Math.abs(peakX(q) - peakX(g)) > 8 ? [[peakX(g), 64], [Math.min(peakX(q), R.X1 - 4), 64]] : null; };
const CHANGE = {
  first: {
    title: 'First-degree AV block', at: k => ({ rhythm: 'first', block: k }), pr: true,
    words: ['↑ the PR interval stretches', 'every P wave still has its QRS complex'],
    arrow: bt => { const p = linked(bt)[1]; if (!p) return null; const x = (xOf(p.t) + xOf(bt.Q[p.q].t)) / 2; return [[x, 56], [x, R.CY - 10]]; },
    label: 'every signal crosses late: the PR interval stretches beyond the dashed normal and each line slants further across the AV node row, while every P wave is still followed by a QRS complex and the rate stays the same',
  },
  second: {
    title: 'Second-degree AV block, type I', at: k => ({ rhythm: 'wenck', block: k }), pr: true,
    words: ['↓ one beat in four drops', 'the hold grows, then one signal is stopped'],
    arrow: bt => { const p = bt.P.find(x => x.cross < 0.5 && inWin(x.t)); if (!p) return null; const x = xOf(p.t + 0.06); return [[x, 56], [x, R.SB - 16]]; },
    label: 'the PR interval grows over three beats, then the fourth P wave stands alone with no QRS complex after it, its ladder line ending at a red bar in the AV node row',
  },
  third: {
    title: 'Third-degree AV block', at: k => ({ rhythm: 'third', block: k, escape: 'bundle' }),
    words: ['↓ the ventricles beat slower, unlinked', 'no signal crosses; a backup fires below'],
    arrow: bt => spreadArrow(bt, 1),
    label: 'no signal crosses: every ladder line stops at a red bar in the AV node row, the P waves keep their pace, and slower QRS complexes start at ink dots in the bundle of His, out of step with the P waves',
  },
  bbb: {
    title: 'Left bundle branch block', at: k => ({ rhythm: 'lbbb', block: k }), qrs: true,
    words: ['↑ the QRS complex widens', 'the left ventricle fires late; PR interval unchanged'],
    arrow: bt => { const p = linked(bt)[1]; if (!p) return null; const x = xOf(bt.Q[p.q].t) - 6; return [[x, 56], [x, R.SB - 10]]; },
    label: 'every QRS complex widens and notches as the ventricles fire one after the other, a blue bracket under each marking how long it lasts, and each ladder line slants further across the ventricles row, while the PR interval and the rate stay as the dashed normal',
  },
  beta: {
    title: 'A beta-blocker', at: k => ({ beta: k }), omit: ['pr'],
    words: ['↓ the rate falls: the beats spread out', 'every signal still crosses'],
    arrow: bt => spreadArrow(bt),
    label: 'the SA node fires less often, so the P waves and QRS complexes spread further apart than the dashed normal and fewer beats fit in the strip, with every signal still crossing',
  },
  ccb: {
    title: 'A non-dihydropyridine calcium channel blocker', at: k => ({ ccb: k }), pr: true,
    words: ['↓ the rate falls: the beats spread out', '↑ and the PR interval lengthens'],
    arrow: bt => spreadArrow(bt),
    label: 'the SA node fires less often, so the beats spread further apart than the dashed normal, and the AV node holds each signal longer, so the PR interval lengthens; every signal still crosses',
  },
  vagal: {
    title: 'Raised vagal tone', at: k => ({ vagal: k }), pr: true,
    words: ['↓ the rate falls: the beats spread out', '↑ and the PR interval lengthens'],
    arrow: bt => spreadArrow(bt),
    label: 'the SA node fires less often, so the beats spread further apart than the dashed normal, and the AV node holds each signal longer, so the PR interval lengthens; every signal still crosses',
  },
};
function changeScene(kind) {
  const c = CHANGE[kind];
  return {
    duration: 3800,
    stages: [[0, 'normal'], [0.12, 'the change sets in'], [0.78, 'changed']],
    render(t) {
      const k = ease.inOut(span(t, 0.12, 0.78)), wk = span(t, 0.6, 0.9);
      const bt = beats(anchors, c.at(k));
      let b = rhythmArt(bt, { pr: c.pr && k > 0.02, qrs: c.qrs && k > 0.02 });
      b += `<g ${fade(wk)}>${T(16, 24, c.words[0], 'sm b blue', 'start')}${T(16, 46, c.words[1], 'xs b', 'start')}`;
      const a = c.arrow(bt);
      if (a) b += arrowB(a[0], a[1], 3);
      b += '</g>';
      const label = `${c.title}, drawn over a dashed rhythm strip and ladder diagram of normal: ${c.label}.`;
      return { svg: svg(label, b, { h: RH }), readout: readout(compareRows(bt.m, { omit: c.omit })) };
    },
  };
}

/* ---------- Scenes, one per step kind ---------- */
const moving = (duration, label, draw, h, extra = {}) => ({ duration, loop: true, ...extra, render: t => svg(label, draw(t), { h }) });
const scenes = {
  path: moving(3600, 'A four-chamber heart cut open from the front, with its conduction system. The signal lights in blue in turn: the sinoatrial node, a wave through both atria, a pause at the AV node, the bundle branches down the septum, the Purkinje fibres and a wave through both ventricles.', pathPicture, 404, { rest: 0.7 }),
  sa: moving(2400, 'The four-chamber heart with the sinoatrial node, high in the wall of the right atrium, glowing blue twice as it fires on its own, again and again.', saPicture, 404, { rest: 0.12 }),
  atria: moving(2600, 'The four-chamber heart: from the sinoatrial node a blue wave spreads through the muscle of both atria, while the ventricles below stay unlit.', atriaPicture, 404, { rest: 0.7 }),
  av: moving(3600, 'The four-chamber heart: the atria are lit blue and the AV node, low in the wall between them, glows and holds the signal for a moment before it passes on into the fast wiring below.', avPicture, 404, { rest: 0.5 }),
  fast: moving(3000, 'The four-chamber heart: the signal leaves the AV node down the bundle of His into the septum, then runs in blue along the left and the right bundle branches, one down each side of the septum.', fastPicture, 404, { rest: 0.7 }),
  purkinje: moving(3000, 'The four-chamber heart: the blue signal runs out along the Purkinje fibres under the inner lining of the ventricles, and a wave lights the muscle of both ventricles, the septum first, then the tip, then the base.', purkinjePicture, 404, { rest: 0.7 }),
  strip: moving(4600, 'A rhythm strip drawn from left to right: each heartbeat makes a small P wave, a tall narrow QRS complex and a gentle T wave, labelled on the second beat.', stripPicture, 214, { rest: 1 }),
  pr: moving(3000, 'One heartbeat on a rhythm strip, drawn wide. A blue bracket marks the PR interval from the start of the P wave to the start of the QRS complex, and a bar under it splits that time into the spread through the atria, the AV node\'s hold, the longest part, and the fast wiring.', prPicture, 404, { rest: 1 }),
  ladder: moving(4600, 'A normal rhythm strip with a ladder diagram under it: rows for the atria, the AV node and the ventricles. Each P wave\'s signal is a line drawn down through the rows to its QRS complex, all slanting the same short way across the AV node row.', ladderPicture, 384, { rest: 1 }),
  backup: moving(4600, 'Five rows, one per pacemaker, from the SA node at the top to the Purkinje fibres at the bottom. Each row shows when that pacemaker would fire on its own: the SA node most often, each lower one less often.', backupPicture, 404, { rest: 1 }),
  escape: { duration: 5200, rest: 1, render: t => svg('A rhythm strip and ladder diagram over a dashed normal, in the lesson\'s example: after two normal beats the SA node falls silent and, with nothing else firing the atria, no more P waves appear; after a pause an escape beat starts at an ink dot in the AV node row, with a narrow QRS complex, and the beats come more slowly.', escapePicture(t), { h: RH }) },
  nerves: moving(3200, 'The four-chamber heart with two nerves reaching the SA node and the AV node: the vagus nerve from the upper left carrying rose acetylcholine, and the sympathetic nerves from the upper right carrying bronze noradrenaline.', nervesPicture, 404, { rest: 0.2 }),
  first: changeScene('first'),
  second: changeScene('second'),
  third: changeScene('third'),
  bbb: changeScene('bbb'),
  beta: changeScene('beta'),
  ccb: changeScene('ccb'),
  vagal: changeScene('vagal'),
};

/* ---------- Explore freely ---------- */
const ui = () => ({ rhythm: $('#rhythm'), block: $('#block'), escape: $('#escape'), beta: $('#beta'), ccb: $('#ccb'), vagal: $('#vagal') });
function exploreSettings() {
  const u = ui();
  return { rhythm: u.rhythm.value, block: +u.block.value / 100, escape: u.escape.value, beta: +u.beta.value / 100, ccb: +u.ccb.value / 100, vagal: +u.vagal.value / 100 };
}
const model = () => solve(anchors, exploreSettings());
const round = x => Math.round(x);
const DRIVER = m => m.driver === 'sinus' ? 'the SA node' : m.driver === 'mixed' ? `the SA node, with escape beats from the ${BACKUPS[m.backup]}` : m.driver ? `the ${BACKUPS[m.driver]} (escape beats)` : 'nothing';
function effectsText(s) {
  const e = [['beta', 'beta-blocker'], ['ccb', 'calcium channel blocker'], ['vagal', 'raised vagal tone']].filter(([k]) => s[k] > 0).map(([k, w]) => `${w} ${round(s[k] * 100)}%`);
  return e.length ? `, with ${e.join(', ')}` : '';
}
function resultsHtml(m, s) {
  const head = `<b>${esc(RHYTHMS[s.rhythm])}${s.rhythm !== 'normal' && s.rhythm !== 'stop' ? ` (${round(s.block * 100)}% set in)` : ''}${esc(effectsText(s))}.</b> `;
  const v = m.values, rows = [];
  if (v) {
    rows.push(['Ventricular rate', `${round(v.hr)} beats per minute`]);
    rows.push(['Atrial rate', m.atrial ? `${round(v.atrialRate)} beats per minute` : 'none: the atria are silent']);
    rows.push(['PR interval', v.prMin == null ? 'none: no signal crosses' : round(v.prMin) === round(v.prMax) ? `${round(v.prMin)} ms` : `${round(v.prMin)} to ${round(v.prMax)} ms, growing beat by beat`]);
    rows.push(['AV node hold', v.avDelay == null ? 'none' : `${round(v.avDelay)} ms${m.holds.length > 1 ? ' at its longest' : ''}`]);
  } else {
    rows.push(['Ventricular rate', `${m.vent.toFixed(2)} × normal`]);
    rows.push(['PR interval', m.pr.length ? `${(Math.max(...m.pr) / NORMAL_PR()).toFixed(2)} × normal at its longest` : 'none: no signal crosses']);
  }
  rows.push(['P waves with a QRS after them', m.link === 'all' ? 'every one' : m.link === 'some' ? 'some are stopped' : m.atrial ? 'none: no link' : 'no P waves']);
  rows.push(['QRS complex', m.wide > 0.5 ? 'wide' : 'narrow']);
  rows.push(['Pace set by', DRIVER(m)]);
  return head + rows.map(([k, x]) => `${k}: ${esc(x)}`).join(' · ') + '.' + (v ? '' : ' The reference file did not load, so the model shows shares of normal only.');
}
function renderExplore() {
  const u = ui(), s = exploreSettings(), bt = beats(anchors, s), m = bt.m;
  const label = `The model's rhythm strip and ladder diagram for ${RHYTHMS[s.rhythm].toLowerCase()}${effectsText(s)}, drawn over a dashed normal. Compared with normal: ${describe(m)}.`;
  $('#explore-visual').innerHTML = svg(label, rhythmArt(bt, { pr: true, prCol: INK }), { h: RH }) + readout(compareRows(m));
  $('#block-out').textContent = `${u.block.value}%`;
  for (const k of ['beta', 'ccb', 'vagal']) $(`#${k}-out`).textContent = +u[k].value ? `${u[k].value}%` : 'none';
  u.block.disabled = s.rhythm === 'normal' || s.rhythm === 'stop';
  u.escape.disabled = s.rhythm !== 'third';
  $('#model-results').innerHTML = resultsHtml(m, s);
}
function setControls(st) {
  const u = ui(), s = { ...NORMAL, ...st };
  u.rhythm.value = s.rhythm; u.block.value = round(s.block * 100); u.escape.value = s.escape;
  for (const k of ['beta', 'ccb', 'vagal']) u[k].value = round(s[k] * 100);
}
function wireExplore() {
  const u = ui();
  for (const el of [u.rhythm, u.escape]) el.addEventListener('change', update);
  for (const el of [u.block, u.beta, u.ccb, u.vagal]) el.addEventListener('input', update);
  $('#reset').addEventListener('click', () => { setControls({}); update(); });
}

/* ---------- Clinical values ---------- */
const DIRECTION = { up: '↑ Expected to rise', down: '↓ Expected to fall', none: '↔ Expected to stay the same', variable: '↕ Can go either way' };
const fmtV = (v, x) => x.toFixed(v.decimals ?? 0);
function scaleFor(v) {
  if (Array.isArray(v.scale)) return v.scale;
  const lo = v.low ?? v.typical, hi = v.high ?? v.typical, sp = hi - lo || Math.abs(hi) * 0.4;
  const pad = v.low != null && v.high != null ? sp * 1.1 : sp * 0.6;
  return [lo - pad, hi + pad];
}
const posOf = v => { const [lo, hi] = scaleFor(v); return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
function statusFor(v, x) {
  const shown = +fmtV(v, x);
  if (v.low != null && v.high != null) return shown < v.low ? 'below the typical range' : shown > v.high ? 'above the typical range' : 'inside the typical range';
  const r = (x - v.typical) / v.typical;
  return Math.abs(r) < 0.02 ? 'close to the typical value' : r > 0 ? 'above the typical value' : 'below the typical value';
}
// The cited state the Explore settings match exactly, or null (then no cited arrows are shown).
function citedStateId() {
  if (!cv) return null;
  const s = exploreSettings(), same = (a, b) => Math.abs(a - b) < 1e-6;
  for (const st of cv.states) {
    const w = { ...NORMAL, ...st.model };
    if (w.rhythm === s.rhythm && same(w.block, s.block) && same(w.beta, s.beta) && same(w.ccb, s.ccb) && same(w.vagal, s.vagal) && (s.rhythm !== 'third' || w.escape === s.escape)) return st.id;
  }
  return null;
}
function applyState(id) {
  const st = cv.states.find(x => x.id === id);
  if (!st) return;
  setControls(st.model || {});
  update();
}
const citeText = q => `“${q.excerpt}” ${q.where} [${q.source}]`;
const pageLink = url => { const a = document.createElement('a'); a.href = url; a.textContent = 'open the section page'; a.rel = 'noopener'; return a; };
function buildClinical() {
  $('#disclaimer').textContent = cv.disclaimer;
  $('#states-note').textContent = cv.statesNote || '';
  const sel = $('#clinical-state');
  sel.innerHTML = cv.states.map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('') + '<option value="custom">Custom settings from Explore freely</option>';
  sel.addEventListener('change', e => { if (e.target.value !== 'custom') applyState(e.target.value); });
  $('#clinical-reset').addEventListener('click', () => applyState('normal'));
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
    right.querySelector('.key').textContent = `${range ? `Cited range ${v.display} ${v.unit} (shaded)` : `Cited typical value ${v.display} ${v.unit} (tick; no range given)`} · bar runs ${fmtV(v, lo)} to ${fmtV(v, hi)} · blue line: model`;
    const cite = document.createElement('div');
    cite.className = 'citation';
    cite.append(`${citeText(v)}${v.note ? ' · ' + v.note : ''} · `, pageLink(v.url));
    row.append(left, right, cite);
    $('#value-rows').append(row);
  }
  for (const [id, citation] of Object.entries(cv.sources)) {
    const li = document.createElement('li');
    li.textContent = `[${id}] ${citation}`;
    $('#sources').append(li);
  }
  const pages = [...new Set(cv.values.map(v => v.url))];
  const sp = $('#source-pages');
  sp.append('Every excerpt can be checked on its section page: ');
  pages.forEach((u, i) => { const a = document.createElement('a'); a.href = u; a.rel = 'noopener'; a.textContent = u.includes('19-2') ? 'Section 19.2, Cardiac Muscle and Electrical Activity' : 'Section 19.4, Cardiac Physiology'; sp.append(i ? '; ' : '', a); });
  sp.append('.');
  $$('#clinical select, #clinical button').forEach(el => { el.disabled = false; });
}
function renderClinical() {
  if (!cv) return;
  const s = exploreSettings(), bt = beats(anchors, s), m = bt.m, id = citedStateId(), st = id ? cv.states.find(x => x.id === id) : null;
  $('#clinical-visual').innerHTML = svg(`The teaching model now, as a rhythm strip and ladder diagram over a dashed normal. Compared with normal: ${describe(m)}.`, rhythmArt(bt, { pr: true, prCol: INK }), { h: RH });
  $('#clinical-state').value = st ? st.id : 'custom';
  $('#state-summary').textContent = st ? `${st.label}: ${st.summary}${st.locationNote ? ' The quoted wording places the delay between the SA and AV nodes; it can lie anywhere from the atria to the His-Purkinje system (see the evidence).' : ''}` :'Custom settings from Explore freely: no cited state matches them, so no directions are shown. The markers are the model\'s own.';
  const ev = $('#state-evidence');
  ev.replaceChildren();
  if (st) {
    for (const q of st.evidence) { const p = document.createElement('p'); p.append(`${citeText(q)} · `, pageLink(q.url)); ev.append(p); }
    for (const note of [st.locationNote, st.unstatedNote]) if (note) { const p = document.createElement('p'); p.textContent = note; ev.append(p); }
  } else { const p = document.createElement('p'); p.textContent = 'No cited state matches these settings.'; ev.append(p); }
  for (const v of cv.values) {
    const row = document.querySelector(`[data-cv="${v.id}"]`);
    if (!row) continue;
    const x = m.values ? m.values[v.modelKey] : null, mk = row.querySelector('.marker');
    if (x == null) {
      row.querySelector('.reading').textContent = 'Model: none (no signal crosses)';
      row.querySelector('.status').textContent = '';
      mk.setAttribute('opacity', '0');
    } else {
      row.querySelector('.reading').textContent = `${fmtV(v, x)} ${v.unit}`;
      row.querySelector('.status').textContent = `Model: ${statusFor(v, x)}`;
      const px = posOf(v)(x);
      mk.setAttribute('x1', px); mk.setAttribute('x2', px); mk.setAttribute('opacity', '1');
    }
    const dir = row.querySelector('.direction'), d = st?.shifts?.[v.id];
    dir.textContent = !st ? 'Custom settings: no cited direction' : st.reference ? 'Reference state: the others are compared with it' : d ? `${DIRECTION[d]} (${st.label.toLowerCase()})` : 'No direction stated by the cited sentences';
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
    for (const k of ['sinusRate', 'avDelay', 'prRest', 'avNodeRate', 'bundleRate', 'branchRate', 'purkinjeRate']) if (typeof data.modelBaseline?.[k] !== 'number') throw new Error(`no ${k}`);
    cv = data;
    anchors = anchorsFrom(cv);
    buildClinical();
    nameSources($('#clinical'), $('#explore'));
  } catch (err) {
    cv = null;
    anchors = null;
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = `The reference file did not load (${err.message}). Reload the page to try again; the lesson and Explore freely run on the model's unit-free shape meanwhile.`;
  }
  wireExplore();
  update();
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
