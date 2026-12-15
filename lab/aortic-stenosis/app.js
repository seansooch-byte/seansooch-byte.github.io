// Lesson 42: Aortic stenosis. The kit (/lab/kit/kit.js) runs the page; this file holds the pictures, drawn
// with the shared art library (/lab/kit/art/), and the Clinical values and Explore freely tabs.
//
// Expected behaviour (a single lesson has no test runner: lab-check and lab-walk are its tests):
//   - Every picture is 480 wide and at most 420 tall, set in the kit's text classes, with no two labels
//     overlapping at any moment.
//   - The heart pictures are one lesson-local drawing: a long-axis slice of the left ventricle (apex down
//     and to the right, septum darker), the aortic valve's two cusps seen in this slice, the aorta rising
//     from it and the left atrium behind, above the mitral valve. The valve's opening, the wall's thickness
//     and the cavity's size come from model.js (the wall at the model's own relative wall thickness).
//   - The graphs (pressures, pulse, filling, bars) are drawn from model.js too, so every curve, bar and
//     arrow agrees with the captions and the Explore numbers.
//   - Colour means one thing: the ventricle's pressure is red, the aorta's amber, the atrial kick teal; kit
//     blue is only ever a change or the thing being taught: an arrow, or the words that name it.
//   - No reference number lives in this file: the model's starting point comes from clinical-values.json;
//     if it cannot load, the pictures say so instead of drawing.
import { lesson } from '/lab/kit/kit.js';
import { svg, text, f, clamp, lerp, ease, span, readout, esc } from '/lab/kit/draw.js';
import { P, smooth, artGhost, arrowFixed, leader, tube, textWidth } from '/lab/kit/art/core.js';
import { axes, curve, betweenFill } from '/lab/kit/art/chart.js';
import { K, NORMAL, solve, beatAt, fillAt, areaOf } from './model.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const BLUE = P.ui.blue, INK = P.ui.ink, RED = P.ui.red, AMBER = P.ui.amber, TEAL = P.ui.teal, MUTED = P.ui.muted;
const HEAD = { l: 11, w: 6.5 };
const arrowB = (a, b, w = 3.5) => arrowFixed(a, b, { col: BLUE, w, head: HEAD });
const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;
const pt = p => `${f(p[0])} ${f(p[1])}`;
const poly = (pts, close = false) => `M${pts.map(pt).join(' L')}${close ? ' Z' : ''}`;
const add = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k];
const unit = d => { const l = Math.hypot(d[0], d[1]) || 1; return [d[0] / l, d[1] / l]; };
const smoothstep = (x, a, b) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

let B = null, cv = null, SC = {};
const scen = id => ({ ...NORMAL, hr: B.hr, ...(SC[id]?.settings || {}) });
const mixSettings = (a, b, k) => Object.fromEntries(Object.keys({ ...a, ...b }).map(key => [key, lerp(a[key] ?? 0, b[key] ?? 0, k)]));

/* ---------- The heart: a long-axis slice of the left ventricle, the aortic valve and the aorta ---------- */
// Local frame: a runs from the base (the valve ring) toward the apex, c across it (negative = septum).
const HG = { ox: 318, oy: 170, phi: 26 * Math.PI / 180, L: 170, b: 50, ra: 24 };
const U = [Math.sin(HG.phi), Math.cos(HG.phi)], V = [Math.cos(HG.phi), -Math.sin(HG.phi)], UP = [-U[0], -U[1]];
const at2 = (a, c) => [HG.ox + a * U[0] + c * V[0], HG.oy + a * U[1] + c * V[1]];
const H1 = at2(0, -HG.b), H2 = at2(0, -HG.b + 2 * HG.ra), VC = at2(0, -HG.b + HG.ra);   // the aortic ring and its centre
const M1 = at2(0, -HG.b + 2 * HG.ra + 6), M2 = at2(0, HG.b - 2);                          // the mitral ring
// The ventricle's outlines for a thickening (hyp) and a squeeze (sq), each 0..1. The wall's thickness is the
// model's relative wall thickness times the cavity's half-width; the ring at the base stays put.
function lvShape(hyp = 0, sq = 0) {
  const cav = 1 - K.cavity * hyp, thick = 1 + K.thick * hyp;
  const b = HG.b * cav * (1 - 0.2 * sq), L = HG.L * (1 - 0.04 * hyp) * (1 - 0.07 * sq);
  const t = HG.b * B.rwt * thick + (HG.b * cav - b) * 0.55;
  const endo = [], epi = [];
  for (let d = -90; d <= 90; d += 5) {
    const th = d * Math.PI / 180, near = smoothstep(Math.abs(d), 62, 90), bb = lerp(b, HG.b, near);
    // the wall tapers where it meets the valve rings at the base
    const tt = t * (1 - 0.45 * smoothstep(Math.abs(d), 72, 90));
    endo.push(at2(L * Math.cos(th), bb * Math.sin(th)));
    epi.push(at2((L + 0.8 * tt) * Math.cos(th), (bb + tt) * Math.sin(th)));
  }
  return { endo, epi, t, b, L };
}
const MID = 18;   // index of the apex in the outline arrays (-90..90 in steps of 5)
const smoothOpen = pts => smooth(pts);
function lvPaths(sh) {
  const { endo, epi } = sh;
  const septum = smoothOpen(epi.slice(0, MID + 1)) + ' L' + pt(endo[MID]) + ' ' + smoothOpen(endo.slice(0, MID + 1).reverse()).replace(/^M/, 'L') + ' Z';
  const free = smoothOpen(epi.slice(MID)) + ' L' + pt(endo[endo.length - 1]) + ' ' + smoothOpen(endo.slice(MID).reverse()).replace(/^M/, 'L') + ' Z';
  const cavity = smoothOpen(endo) + ' Z';
  return { septum, free, cavity, endoD: smoothOpen(endo), epiD: smoothOpen(epi) };
}
// A cusp or leaflet: a tapered sail from its hinge along dir.
function sail(h, dir, len, w0, w1) {
  const tip = add(h, dir, len), n = [-dir[1], dir[0]], mid = add(h, dir, len * 0.55);
  return `M${pt(add(h, n, w0 / 2))} Q${pt(add(mid, n, w0 * 0.45))} ${pt(add(tip, n, w1 / 2))} L${pt(add(tip, n, -w1 / 2))} Q${pt(add(mid, n, -w0 * 0.45))} ${pt(add(h, n, -w0 / 2))} Z`;
}
const angOf = d => Math.atan2(d[1], d[0]), dirOf = a => [Math.cos(a), Math.sin(a)];
// The two aortic cusps seen in this slice: hinged on the ring, swinging from shut (meeting in the middle) to
// open (lying back against the aortic wall). A narrowed valve swings only part way: the opening's width is
// the square root of the model's opening area, since the area of a round hole goes with its width squared.
function cusps(sev, open) {
  const k = clamp(open, 0, 1) * Math.sqrt(areaOf(sev)), len = HG.ra + 2;
  const w0 = 4 + 6 * sev, w1 = 2.4 + 3.5 * sev;
  const out = [];
  for (const [h, s] of [[H1, 1], [H2, -1]]) {
    const shut = angOf(unit(add([V[0] * s, V[1] * s], UP, 0.25))), wide = angOf(unit(add(UP, V, 0.18 * s)));
    const dir = dirOf(lerp(shut, wide, k));
    out.push({ d: sail(h, dir, len, w0, w1), tip: add(h, dir, len), h, dir, len, w0 });
  }
  return out;
}
function cuspArt(sev, open) {
  const cs = cusps(sev, open), calc = span(sev, 0.25, 0.7);
  let s = cs.map(c => `<path d="${c.d}" fill="${P.valve.base}" stroke="${P.valve.line}" stroke-width="1.3" stroke-linejoin="round"/>`).join('');
  if (calc > 0) s += `<g ${fade(calc)}>${cs.map((c, i) => [0.45, 0.78].map(k => { const n = [-c.dir[1], c.dir[0]], p = add(add(c.h, c.dir, c.len * k), n, (i ? -1 : 1) * c.w0 * 0.25); return `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(2 + 2.4 * sev)}" fill="${P.boneCortical.base}" stroke="${P.boneCortical.line}" stroke-width="1.1"/>`; }).join('')).join('')}</g>`;
  return { svg: s, cs };
}
// The mitral leaflets: shut in systole, open (pointing into the ventricle) while it fills.
function mitralArt(open) {
  const mid = at2(10, (-HG.b + 2 * HG.ra + 6 + HG.b - 2) / 2), out = [];
  for (const [h, s] of [[M1, 1], [M2, -1]]) {
    const shut = angOf(unit([mid[0] - h[0], mid[1] - h[1]])), wide = angOf(unit(add(U, V, 0.12 * s)));
    const len = Math.hypot(mid[0] - h[0], mid[1] - h[1]) + 2;
    out.push(`<path d="${sail(h, dirOf(lerp(shut, wide, clamp(open, 0, 1))), len, 3.4, 2)}" fill="${P.valve.base}" stroke="${P.valve.line}" stroke-width="1.1" stroke-linejoin="round"/>`);
  }
  return out.join('');
}
const AORTA_D = (() => { const c1 = add(VC, UP, 46); return `M${pt(VC)} C${pt(c1)} ${pt([VC[0] - 14, VC[1] - 96])} ${pt([VC[0] - 16, 40])}`; })();
const LA_PTS = [[0, -HG.b + 2 * HG.ra + 6], [-30, -2], [-74, 10], [-94, 36], [-84, 64], [-46, 72], [0, HG.b - 2]].map(([a, c]) => at2(a, c));
const LA_FILL = smooth(LA_PTS) + ' Z', LA_WALL = smooth(LA_PTS);
const VEIN_D = `M${pt(at2(-66, 70))} L${pt(at2(-86, 108))}`;
// The left coronary artery: from the aortic sinus over the septal side of the ventricle's surface.
function coronaryD(sh) {
  const pts = [at2(-12, -HG.b - 6), at2(2, -HG.b - sh.t - 6)];
  for (let d = -80; d <= -10; d += 10) { const th = d * Math.PI / 180; pts.push(at2((HG.L + 0.8 * sh.t + 6) * Math.cos(th), (sh.b + sh.t + 6) * Math.sin(th))); }
  return smooth(pts);
}
// Flow through the aortic valve: streamlines that pass the opening; a narrowed valve squeezes them into a
// thin, fast jet with swirls beyond it.
function outflow(sev, op, phase) {
  if (op <= 0.01) return '';
  const w = Math.sqrt(areaOf(sev)), speed = 1 / (w * w);
  const line = (k, width, o) => {
    const d = smooth([at2(100, -18 + k * 14), at2(46, -26 + k * 12), add(VC, V, k * 15 * w), add(add(VC, UP, 46), V, k * 13 * w * (sev > 0.4 ? 1 : 1)), [VC[0] - 15 + k * 12 * w, 64]]);
    return `<path d="${d}" fill="none" stroke="#ffffff" stroke-opacity="${f(o)}" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="10 14" stroke-dashoffset="${f(-24 * ((phase * Math.min(speed, 4)) % 1))}"/>`;
  };
  let s = line(-1, 3, 0.55) + line(0, 3, 0.7) + line(1, 3, 0.55);
  if (sev > 0.3) {
    const k = span(sev, 0.3, 0.8), y0 = VC[1] - 78;
    for (const side of [-1, 1]) {
      const cx = VC[0] - 12 + side * 13, d = `M${f(cx)} ${f(y0 + 16)} a9 9 0 1 ${side > 0 ? 1 : 0} ${f(side * 2)} -18`;
      s += `<path d="${d}" fill="none" stroke="#ffffff" stroke-opacity="${f(0.75 * k)}" stroke-width="2.4" stroke-linecap="round"/>`;
    }
  }
  return `<g ${fade(op)}>${s}</g>`;
}
function inflow(op, phase) {
  if (op <= 0.01) return '';
  const d = smooth([at2(-60, 30), at2(-20, 24), at2(30, 22), at2(90, 4)]);
  return `<g ${fade(op)}><path d="${d}" fill="none" stroke="#ffffff" stroke-opacity=".6" stroke-width="3" stroke-linecap="round" stroke-dasharray="10 14" stroke-dashoffset="${f(-24 * (phase % 1))}"/></g>`;
}
/** The whole drawing. o: { hyp, sev, open (aortic 0..1), mitral (0..1), sq (squeeze 0..1), flow, inflow,
 *  phase, coronary (false or { flow, squeeze }), wallParts, ghost (settings of the normal outline) }. */
function heart(o = {}) {
  const { hyp = 0, sev = 0, open = 0, mitral = 0, sq = 0, flow = 0, inflowOp = 0, phase = 0, coronary = false, wallParts = 'lv wall stress', ghost = null } = o;
  const sh = lvShape(hyp, sq), p = lvPaths(sh);
  let s = '';
  // the left atrium, behind the aorta, above the mitral valve
  s += `<g data-part="la">${tube(VEIN_D, { wall: 'vein', lumen: 'oxy', w: 16, lumenW: 10, highlight: false, cut: 'end' }).svg}`
    + `<path d="${LA_FILL}" fill="${P.oxy.base}"/><path d="${LA_WALL}" fill="none" stroke="${P.myo.line}" stroke-width="7" stroke-linecap="round"/><path d="${LA_WALL}" fill="none" stroke="${P.myo.base}" stroke-width="4.4" stroke-linecap="round"/></g>`;
  // the aorta, in front of the atrium
  s += `<g data-part="aorta">${tube(AORTA_D, { wall: 'artery', lumen: 'oxy', w: 2 * HG.ra + 10, lumenW: 2 * HG.ra, cut: 'end' }).svg}</g>`;
  // the ventricle: cavity, then its wall (septum one step darker)
  s += `<g data-part="lv"><path d="${p.cavity}" fill="${P.oxy.base}"/></g>`;
  s += `<g data-part="${wallParts}"><path d="${p.septum}" fill="${P.septum.base}" stroke="${P.myo.line}" stroke-width="1.75" stroke-linejoin="round"/><path d="${p.free}" fill="${P.myo.cut}" stroke="${P.myo.line}" stroke-width="1.75" stroke-linejoin="round"/></g>`;
  if (coronary) {
    const squeeze = coronary.squeeze || 0, cd = coronaryD(sh);
    s += `<g data-part="coronary">${tube(cd, { wall: 'artery', lumen: 'oxy', w: 10, lumenW: 6.5 - 3.5 * squeeze, highlight: false })}`
      + (coronary.flow > 0.02 ? `<path d="${cd}" fill="none" stroke="#ffffff" stroke-opacity="${f(0.8 * coronary.flow)}" stroke-width="2" stroke-dasharray="5 9" stroke-dashoffset="${f(-14 * (phase % 1) * 3)}"/>` : '') + '</g>';
  }
  s += mitralArt(mitral);
  const ca = cuspArt(sev, open);
  s += `<g data-part="valve">${ca.svg}</g>`;
  s += outflow(sev, flow, phase) + inflow(inflowOp, phase);
  if (ghost) {
    const g = lvPaths(lvShape(ghost.hyp || 0, ghost.sq || 0));
    s += `<g data-ghost="normal">${artGhost(g.epiD)}${artGhost(g.endoD)}</g>`;
  }
  return { svg: s, sh, cusps: ca.cs };
}
const HEART_H = 362;

/* ---------- Step pictures: the healthy outflow ---------- */
function heartStill() {
  const h = heart({ open: 0, mitral: 1, sq: 0 });
  let b = h.svg;
  const col = 210;
  b += text(col, 76, 'aorta', 'sm b', 'end') + leader([col + 6, 70], [262, 78]);
  b += text(col, 170, 'aortic valve', 'sm b', 'end') + leader([col + 6, 164], add(H1, h.cusps[0].dir, 10));
  b += text(col, 270, 'left ventricle', 'sm b', 'end') + leader([col + 6, 264], at2(110, -14));
  b += text(472, 112, 'left atrium', 'sm b', 'end') + leader([370, 106], at2(-50, 50));
  return b;
}
// Systole and diastole of a healthy heart: the valve opens wide, blood streams out, the valve shuts.
function ejectPicture(t) {
  const sysEnd = 0.42, sq = t < sysEnd ? Math.sin(Math.PI * t / sysEnd) : 0;
  const open = t < sysEnd ? clamp(Math.sin(Math.PI * clamp(t / sysEnd, 0, 1)) * 1.6, 0, 1) : 0;
  const mit = t < sysEnd + 0.05 ? 0 : clamp((t - sysEnd - 0.05) / 0.08, 0, 1);
  const h = heart({ open, mitral: mit, sq, flow: open, inflowOp: t > sysEnd + 0.08 ? 0.9 : 0, phase: t * 3 });
  let b = h.svg;
  const sys = t < sysEnd;
  b += text(16, 34, sys ? 'systole: it squeezes' : 'diastole: it relaxes', 'sm b', 'start');
  b += text(16, 58, sys ? 'cusps swing wide open' : 'cusps shut; it fills', `sm b${sys ? ' blue' : ''}`, 'start');
  b += text(200, 150, 'cusps', 'sm b', 'end') + leader([206, 144], add(H1, h.cusps[0].dir, 12));
  return b;
}

/* ---------- Graphs ---------- */
const G = { x0: 70, x1: 458, y0: 322, top: 66, pMax: 220 };
const gY = p => G.y0 - p / G.pMax * (G.y0 - G.top);
// One beat's curve (key 'lv' or 'ao') sampled over [0, upto] of its own length, laid on an axis of length spanT.
function beatPts(m, key, spanT, upto = 1, n = 150) {
  const T = 60 / m.settings.hr, X = t => G.x0 + 14 + t / spanT * (G.x1 - G.x0 - 34), pts = [];
  for (let i = 0; i <= Math.round(n * upto); i++) { const t = T * i / n; pts.push([X(t), gY(beatAt(B, m, t)[key])]); }
  return pts;
}
const gAxes = (xLabel = 'time, one beat', yLabel = 'pressure', ticks = {}) => axes({ x0: G.x0, y0: G.y0, x1: G.x1, y1: G.top - 18, xLabel, yLabel, ticks });
// Step 3: the ventricle's and the aorta's pressure through one healthy beat, traced as time runs.
function pressuresPicture(t) {
  const m = solve(B, NORMAL), T = 60 / B.hr, k = clamp(t * 1.08, 0, 1), X = s => G.x0 + 14 + s / T * (G.x1 - G.x0 - 34);
  const lv = beatPts(m, 'lv', T, k), ao = beatPts(m, 'ao', T, k);
  const e0 = B.ivc, e1 = B.ivc + m.eject;
  let b = gAxes();
  // the open valve's span
  const yb = G.top + 44;
  b += `<path d="M${f(X(e0))} ${f(yb)} H${f(X(e1))}" stroke="${INK}" stroke-width="1.5"/><path d="M${f(X(e0))} ${f(yb - 6)} V${f(yb + 6)} M${f(X(e1))} ${f(yb - 6)} V${f(yb + 6)}" stroke="${INK}" stroke-width="1.5"/>`;
  b += text((X(e0) + X(e1)) / 2, yb - 10, 'valve open', 'xs b');
  // the small difference between them while the valve is open
  const n = 150, a = Math.round(n * e0 / T), z = Math.min(Math.round(n * e1 / T), lv.length - 1);
  if (z > a) b += `<g data-part="gap">${betweenFill(lv.slice(a, z + 1), ao.slice(a, z + 1), BLUE, 0.55)}</g>`;
  b += `<g data-part="aop">${curve(ao, { col: AMBER, extra: 'stroke-width="3.5"' })}</g>`;
  b += `<g data-part="lvp">${curve(lv, { col: RED })}</g>`;
  const pk = X(e0 + m.eject * 0.42);
  b += `<g ${fade(span(k, 0.25, 0.35))}>${text(pk - 50, gY(m.ps) - 22, 'ventricle', 'sm b red', 'end')}${leader([pk - 44, gY(m.ps) - 28], [pk - 8, gY(m.ps) - 1])}</g>`;
  b += `<g ${fade(span(k, 0.45, 0.55))}>${text(X(T * 0.62), gY(m.pd) - 32, 'aorta', 'sm b amber')}</g>`;
  b += `<g ${fade(span(k, 0.45, 0.55))}>${text(X(e1) + 18, gY(m.ps) - 30, 'tiny difference', 'xs b blue', 'start')}${leader([X(e1) + 12, gY(m.ps) - 36], [X(e0 + m.eject * 0.5), gY(m.ps) - 1])}</g>`;
  b += `<g ${fade(span(k, 0.62, 0.72))}>${text(X(T * 0.78), gY(14) - 10, 'ventricle falls away', 'xs b red')}</g>`;
  return b;
}
// Step 4: a pipe whose middle narrows; the same flow speeds up through it, and needs more push.
function narrowPicture(t) {
  const e = ease.inOut(span(t, 0.1, 0.75)), w = lerp(1, 0.45, e);   // width of the narrowing, share of the pipe
  const y = 128, R = 40, x0 = 24, x1 = 456, cx = 240, len = 90;
  const r = x => { const k = Math.abs(x - cx) < len ? (1 + Math.cos(Math.PI * (x - cx) / len)) / 2 : 0; return R * (1 - (1 - w) * k); };
  const top = [], bot = [];
  for (let x = x0; x <= x1; x += 8) { top.push([x, y - r(x)]); bot.push([x, y + r(x)]); }
  let b = `<path d="${poly([...top, ...bot.reverse()], true)}" fill="${P.oxy.base}"/>`;
  b += `<path d="${poly(top)}" fill="none" stroke="${P.artery.line}" stroke-width="7"/><path d="${poly(top)}" fill="none" stroke="${P.artery.base}" stroke-width="4"/>`;
  b += `<path d="${poly(bot.slice().reverse())}" fill="none" stroke="${P.artery.line}" stroke-width="7"/><path d="${poly(bot.slice().reverse())}" fill="none" stroke="${P.artery.base}" stroke-width="4"/>`;
  // blood moving: dashes whose speed goes with 1 / area (area ~ width squared)
  const ph = t * 6;
  for (const k of [-0.5, 0, 0.5]) {
    const pts = [];
    for (let x = x0 + 6; x <= x1 - 6; x += 8) pts.push([x, y + k * r(x) * 0.9]);
    b += `<path d="${poly(pts)}" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="2.5" stroke-dasharray="8 12" stroke-dashoffset="${f(-20 * (ph % 1))}"/>`;
  }
  const jet = [];
  for (let x = cx - 30; x <= x1 - 10; x += 8) jet.push([x, y]);
  b += `<g data-part="jet" ${fade(span(e, 0.2, 0.6))}><path d="${poly(jet)}" fill="none" stroke="#ffffff" stroke-opacity=".9" stroke-width="3.5" stroke-dasharray="14 8" stroke-dashoffset="${f(-22 * ((ph / (w * w)) % 1))}"/></g>`;
  b += text(x0, 54, 'the same flow every second', 'sm b', 'start');
  b += `<g ${fade(span(e, 0.4, 0.8))}>${text(cx + 20, y + R + 34, 'narrow: a fast jet', 'sm b blue', 'start')}</g>`;
  // two bars: speed in the narrowing and the push needed across it, against a wide pipe (ghost)
  const speed = 1 / (w * w), push = speed * speed;
  // both bars on one scale, as multiples of a wide pipe's, so the push visibly outgrows the speed
  const bar = (yy, v, max, words, part) => {
    const W = 300, x = 150, wv = W * Math.min(v, max) / max, w1 = Math.max(6, W / max);
    return `<g data-part="${part}"><rect x="${x}" y="${yy}" width="${f(wv)}" height="22" rx="4" fill="${BLUE}" fill-opacity=".85"/></g><rect x="${x + 1}" y="${yy + 1}" width="${f(w1 - 2)}" height="20" rx="4" fill="none" stroke="${P.ui.ghost}" stroke-width="2" stroke-dasharray="5 3"/>`
      + text(x - 10, yy + 17, words, 'xs b', 'end');
  };
  b += bar(258, speed, 25, 'jet speed', 'jet');
  b += bar(306, push, 25, 'push needed', 'push');
  b += text(150, 360, 'dashed: a wide pipe', 'xs muted', 'start');
  return b;
}
// The pulse: the aorta's pressure over two beats.
function pulsePts(m, upto = 1, n = 220) {
  const T = 60 / m.settings.hr, T0 = 60 / B.hr, X = s => G.x0 + 14 + s / (2 * T0) * (G.x1 - G.x0 - 34), pts = [];
  for (let i = 0; i <= Math.round(n * upto); i++) { const s = 2 * T * i / n; pts.push([X(s), gY2(beatAt(B, m, s % T).ao)]); }
  return { pts, X };
}
// The pulse graphs zoom in on the arterial pressure range.
const P2 = { lo: 40, hi: 140 };
const gY2 = p => G.y0 - (p - P2.lo) / (P2.hi - P2.lo) * (G.y0 - G.top);
function pulsePicture(t) {
  const m = solve(B, NORMAL), k = clamp(t * 1.05, 0, 1), { pts, X } = pulsePts(m, k);
  let b = axes({ x0: G.x0, y0: G.y0, x1: G.x1, y1: G.top - 18, xLabel: 'time, two beats', yLabel: 'pressure in an artery' });
  b += `<g data-part="pulse">${curve(pts, { col: AMBER })}</g>`;
  const e0 = B.ivc, tp = Math.min(m.upstroke, m.eject * 0.8), up = [];
  for (let s = e0; s <= e0 + tp + 1e-9; s += tp / 12) up.push([X(s), gY2(beatAt(B, m, s).ao)]);
  b += `<g data-part="upstroke" ${fade(span(k, 0.08, 0.14))}>${curve(up, { col: BLUE, extra: 'stroke-width="5"' })}</g>`;
  b += `<g ${fade(span(k, 0.12, 0.2))}>${text(X(e0 + tp) + 16, gY2(m.ps) + 2, 'steep upstroke', 'sm b blue', 'start')}</g>`;
  // the pulse pressure, between the peak and the low point
  const xb = X(60 / B.hr * 2) - 6;
  b += `<g data-part="pp" ${fade(span(k, 0.85, 0.95))}><path d="M${f(xb - 8)} ${f(gY2(m.ps))} H${f(xb + 4)} M${f(xb - 8)} ${f(gY2(m.pd))} H${f(xb + 4)} M${f(xb)} ${f(gY2(m.ps))} V${f(gY2(m.pd))}" stroke="${INK}" stroke-width="1.5" fill="none"/>${text(xb - 12, (gY2(m.ps) + gY2(m.pd)) / 2 - 4, 'pulse', 'xs b', 'end')}${text(xb - 12, (gY2(m.ps) + gY2(m.pd)) / 2 + 18, 'pressure', 'xs b', 'end')}</g>`;
  return b;
}

/* ---------- Load, muscle and filling ---------- */
function stressStill() {
  const h = heart({ open: 1, sq: 0.5, mitral: 0, flow: 0, wallParts: 'lv wall stress' });
  let b = h.svg;
  const sh = lvShape(0, 0.5), arrows = [];
  for (const i of [8, 13, 18, 24, 30]) {
    const e = sh.endo[i], c = at2(HG.L * 0.45, 0), dir = unit([e[0] - c[0], e[1] - c[1]]);
    arrows.push(arrowB(add(e, dir, -32), add(e, dir, -3), 3.2));
  }
  b += `<g data-part="stress">${arrows.join('')}</g>`;
  b += text(16, 34, 'pressure inside pushes out', 'sm b blue', 'start');
  b += text(16, 58, 'on the wall', 'sm b blue', 'start');
  b += text(200, 252, 'wall: each bit', 'sm b', 'end') + text(200, 274, 'holds the load', 'sm b', 'end') + leader([206, 258], sh.epi[8].map((v, i) => v + (sh.endo[8][i] - v) * 0.5));
  b += text(16, 340, 'thicker wall: more muscle shares it', 'xs muted', 'start');
  return b;
}
// Filling through diastole: blood taken in, as a share of a normal beat's filling.
const FG = { x0: 70, x1: 458, y0: 322, top: 70, spanS: 0.56, vMax: 1.1 };
const fX = s => FG.x0 + 14 + s / FG.spanS * (FG.x1 - FG.x0 - 34), fY = v => FG.y0 - v / FG.vMax * (FG.y0 - FG.top);
function fillPts(m, upto = 1, n = 120, from = 0, to = 1) {
  const pts = [];
  for (let i = Math.round(n * from); i <= Math.round(n * Math.min(upto, to)); i++) { const s = m.dia * i / n; pts.push([fX(s), fY(fillAt(B, m, s))]); }
  return pts;
}
const fAxes = () => axes({ x0: FG.x0, y0: FG.y0, x1: FG.x1, y1: FG.top - 18, xLabel: 'time in diastole', yLabel: 'blood taken in' });
function fillingPicture(t) {
  const m = solve(B, NORMAL), k = clamp(t * 1.06, 0, 1), cut = (m.dia - B.atrialDur) / m.dia;
  let b = fAxes();
  b += curve(fillPts(m, k, 120, 0, cut), { col: RED });
  if (k > cut) b += `<g data-part="kick">${curve(fillPts(m, k, 120, cut, 1), { col: TEAL, extra: 'stroke-width="5"' })}</g>`;
  b += `<g ${fade(span(k, 0.15, 0.25))}>${text(fX(0.07) + 12, fY(0.62), 'flows in on its own', 'sm b red', 'start')}</g>`;
  const end = fillAt(B, m, m.dia), before = fillAt(B, m, m.dia - B.atrialDur), xe = fX(m.dia);
  b += `<g ${fade(span(k, 0.92, 1))}><path d="M${f(xe + 8)} ${f(fY(end))} H${f(xe + 18)} M${f(xe + 8)} ${f(fY(before))} H${f(xe + 18)} M${f(xe + 13)} ${f(fY(end))} V${f(fY(before))}" stroke="${TEAL}" stroke-width="2" fill="none"/>${text(xe - 4, fY(end) - 40, 'atrial kick:', 'sm b teal', 'end')}${text(xe - 4, fY(end) - 18, 'the last fifth', 'sm b teal', 'end')}</g>`;
  b += `<path d="M${f(fX(0))} ${FG.y0} V${FG.y0 + 6}" stroke="${INK}" stroke-width="1.5"/>${text(fX(0) - 6, FG.y0 + 24, 'mitral valve opens', 'xs muted', 'start')}`;
  return b;
}
// The coronary arteries: squeezed in systole, filling in diastole; the push is the aorta's diastolic
// pressure minus the pressure inside the ventricle.
function coronaryPicture(t) {
  const sysEnd = 0.38, sys = t < sysEnd, sq = sys ? Math.sin(Math.PI * t / sysEnd) : 0;
  const open = sys ? clamp(Math.sin(Math.PI * t / sysEnd) * 1.6, 0, 1) : 0;
  const h = heart({ open, mitral: sys ? 0 : clamp((t - sysEnd - 0.04) / 0.08, 0, 1), sq, flow: open * 0.8, phase: t * 3, coronary: { squeeze: sq, flow: sys ? 0.1 : 1 } });
  let b = h.svg;
  b += text(16, 34, sys ? 'systole: the wall' : 'diastole: it relaxes,', 'sm b', 'start');
  b += text(16, 58, sys ? 'squeezes its vessels' : 'blood feeds the wall', `sm b${sys ? '' : ' blue'}`, 'start');
  b += text(214, 132, 'coronary', 'sm b', 'end') + text(214, 154, 'artery', 'sm b', 'end') + leader([220, 138], at2(-10, -HG.b - 6));
  // the driving pressure, as two levels and the gap between them
  // in diastole: the aorta's pressure (amber) against the pressure inside the ventricle (red)
  const m = solve(B, NORMAL), base = 318, sc = 1.15, xa = 26, xv = 108, w = 44;
  const hA = m.pd * sc, hV = m.edp * sc;
  b += `<rect x="${xa}" y="${f(base - hA)}" width="${w}" height="${f(hA)}" rx="3" fill="${AMBER}" fill-opacity=".8"/>`;
  b += `<rect x="${xv}" y="${f(base - hV)}" width="${w}" height="${f(hV)}" rx="3" fill="${RED}" fill-opacity=".8"/>`;
  b += `<path d="M${xa + w + 4} ${f(base - hA)} H${xv + w}" stroke="${BLUE}" stroke-width="2" stroke-dasharray="4 3"/>`;
  b += `<g data-part="cpp"><path d="M${xv + w / 2} ${f(base - hV - 3)} V${f(base - hA + 3)}" stroke="${BLUE}" stroke-width="3.5"/></g>`;
  b += text(xv + w / 2 + 10, base - hA + 40, 'driving', 'xs b blue', 'start') + text(xv + w / 2 + 10, base - hA + 62, 'pressure', 'xs b blue', 'start');
  b += text(xa + w / 2, base + 24, 'aorta', 'xs b amber') + text(xv + w / 2, base + 24, 'ventricle', 'xs b red');
  return b;
}
// Bars against a dashed ghost: [{ v (ratio), g (ghost ratio), words: [line1, line2], part, tick, tickWords }].
function barsPanel(rows, { base = 330, unitH = 150, xs = [90, 240, 390], w = 64, words = [] } = {}) {
  let b = '';
  rows.forEach((r, i) => {
    const x = xs[i] - w / 2, h = r.v * unitH;
    b += `<g data-part="${r.part}"><rect x="${f(x)}" y="${f(base - h)}" width="${w}" height="${f(Math.max(1, h))}" rx="4" fill="${r.col || BLUE}" fill-opacity=".85"/></g>`;
    if (r.g != null) b += `<rect x="${f(x + 2)}" y="${f(base - r.g * unitH + 2)}" width="${w - 4}" height="${f(Math.max(0, r.g * unitH - 2))}" rx="4" fill="none" stroke="${P.ui.ghost}" stroke-width="2" stroke-dasharray="5 3"/>`;
    if (r.tick != null) b += `<path d="M${f(x - 8)} ${f(base - r.tick * unitH)} H${f(x + w + 8)}" stroke="${MUTED}" stroke-width="2"/>`;
    r.words.forEach((wd, j) => { b += text(xs[i], base + 24 + j * 22, wd, 'xs b'); });
  });
  b += `<path d="M24 ${base} H456" stroke="${INK}" stroke-width="1.5"/>`;
  return b + words.join('');
}
// Step 9: a healthy heart answers widened arteries by pumping more, so pressure holds.
function reflexPicture(t) {
  const r1 = ease.inOut(span(t, 0.05, 0.3)), up = ease.inOut(span(t, 0.4, 0.85));
  const m = solve(B, { ...NORMAL, dil: 1 }), res = lerp(1, m.res, r1), co = lerp(1, m.co / (B.hr * B.sv / 1000), up);
  const press = res * co;
  let b = barsPanel([
    { v: res, g: 1, part: 'res', words: ['resistance'], col: MUTED },
    { v: co, g: 1, part: 'co', words: ['cardiac output'] },
    { v: press, g: 1, part: 'map', words: ['blood pressure'], col: AMBER },
  ], { unitH: 150 });
  b += text(16, 34, 'arteries widen', 'sm b', 'start');
  b += `<g ${fade(span(t, 0.12, 0.2))}>${text(90, 330 - res * 150 - 14, '↓ falls', 'sm b blue')}</g>`;
  b += `<g ${fade(span(t, 0.55, 0.7))}>${text(240, 330 - co * 150 - 14, '↑ pumps more', 'sm b blue')}</g>`;
  b += `<g ${fade(span(t, 0.2, 0.3) * (1 - span(t, 0.62, 0.7)))}>${text(390, 330 - press * 150 - 14, '↓ starts to drop', 'xs b blue')}</g>`;
  b += `<g ${fade(span(t, 0.8, 0.9))}>${text(390, 330 - press * 150 - 14, 'holds', 'sm b blue')}</g>`;
  return b;
}

/* ---------- What changes it ---------- */
// Step 10: the cusps stiffen and the opening narrows; the jet speeds up and the ventricle's peak climbs.
function obstructionPicture(t) {
  const e = ease.inOut(span(t, 0.08, 0.8)), s = mixSettings(scen('normal'), scen('obstruction'), e), m = solve(B, s), m0 = solve(B, NORMAL);
  const h = heart({ sev: s.sev, open: 1, sq: 0.55, flow: 1, phase: t * 4 });
  let b = h.svg;
  // ghost: the healthy cusps, wide open
  b += `<g data-ghost="normal">${cusps(0, 1).map(c => artGhost(c.d)).join('')}</g>`;
  const tipG = cusps(0, 1)[1].tip, tipN = h.cusps[1].tip;
  if (Math.hypot(tipN[0] - tipG[0], tipN[1] - tipG[1]) > 8) b += `<g ${fade(span(t, 0.4, 0.6))}>${arrowB(add(tipG, [8, -2]), add(tipN, [6, -1]), 3)}</g>`;
  b += `<g ${fade(span(t, 0.5, 0.75))}>${text(16, 130, 'opening narrows:', 'sm b blue', 'start')}${text(16, 154, 'a fast jet', 'sm b blue', 'start')}${leader([112, 148], [VC[0] - 12, VC[1] - 64])}</g>`;
  // peak pressures in systole, against a healthy heart (dashed)
  const x = 16, W = 190, sc = W / 220, row = (y, v, v0, words, cls, col) => `${text(x, y - 8, words, `xs b ${cls}`, 'start')}<rect x="${x}" y="${y}" width="${f(v * sc)}" height="18" rx="3" fill="${col}" fill-opacity=".85"/><rect x="${x + 1}" y="${y + 1}" width="${f(v0 * sc - 2)}" height="16" rx="3" fill="none" stroke="${P.ui.ghost}" stroke-width="2" stroke-dasharray="5 3"/>`;
  b += text(x, 238, 'peak pressure in systole', 'xs muted', 'start');
  b += row(272, m.lvsp, m0.lvsp, 'inside the ventricle', 'red', RED);
  b += row(326, m.ps, m0.ps, 'in the aorta', 'amber', AMBER);
  b += `<g ${fade(span(t, 0.55, 0.8))}>${text(x + m.lvsp * sc + 8, 287, '↑', 'sm b blue', 'start')}</g>`;
  return { body: b, m, m0, h };
}
const cmp = (v, v0, up, down, same, tol = 0.02) => { const d = v > v0 * (1 + tol) ? 'up' : v < v0 * (1 - tol) ? 'down' : 'same'; return [d, d === 'up' ? up : d === 'down' ? down : same]; };
// Step 11: the wall thickens inward; wall stress comes back toward normal.
function hypertrophyPicture(t) {
  const e = ease.inOut(span(t, 0.08, 0.85)), s = mixSettings(scen('obstruction'), scen('hypertrophy'), e), m = solve(B, s);
  const h = heart({ sev: s.sev, hyp: s.hyp, open: 0, sq: 0, mitral: 1, wallParts: 'lv wall', ghost: { hyp: 0 } });
  let b = h.svg;
  const g = lvShape(0, 0), n = lvShape(s.hyp, 0);
  for (const i of [9, 26]) {
    const a = g.endo[i], z = n.endo[i];
    if (Math.hypot(z[0] - a[0], z[1] - a[1]) > 5) b += `<g ${fade(span(t, 0.45, 0.65))}>${arrowFixed(add(a, unit([a[0] - z[0], a[1] - z[1]]), 18), add(z, unit([z[0] - a[0], z[1] - a[1]]), 4), { col: BLUE, w: 3, head: { l: 9, w: 5.5 } })}</g>`;
  }
  b += `<g ${fade(span(t, 0.55, 0.8))}>${text(16, 300, 'wall thickens inward', 'sm b blue', 'start')}${text(16, 324, 'cavity a little smaller', 'xs b', 'start')}</g>`;
  b += text(16, 34, 'dashed: a healthy ventricle', 'xs muted', 'start');
  return { body: b, m };
}
// Step 12: the pulse rises slowly, peaks late and stays small.
function slowPulsePicture(t) {
  const e = ease.inOut(span(t, 0.08, 0.8)), s = mixSettings(scen('normal'), scen('hypertrophy'), e), m = solve(B, s), m0 = solve(B, NORMAL);
  let b = axes({ x0: G.x0, y0: G.y0, x1: G.x1, y1: G.top - 18, xLabel: 'time, two beats', yLabel: 'pressure in an artery' });
  const g = pulsePts(m0), l = pulsePts(m);
  b += curve(g.pts, { role: 'ghost' });
  b += `<g data-part="pulse">${curve(l.pts, { col: AMBER })}</g>`;
  const pk = mm => { const tp = Math.min(mm.upstroke, mm.eject * 0.8); return [g.X(B.ivc + tp), gY2(mm.ps)]; };
  const a = pk(m0), z = pk(m);
  if (Math.hypot(z[0] - a[0], z[1] - a[1]) > 10) b += `<g ${fade(span(t, 0.45, 0.65))}>${arrowFixed(add(a, [4, 2]), add(z, [-3, -6]), { col: BLUE, w: 3, head: { l: 9, w: 5.5 } })}</g>`;
  b += `<g ${fade(span(t, 0.55, 0.8))}>${text(z[0] + 18, gY2(P2.hi) + 22, 'rises slowly, peaks late', 'sm b blue', 'start')}${text(z[0] + 18, gY2(P2.hi) + 44, 'and is smaller', 'sm b blue', 'start')}</g>`;
  b += text(G.x1, G.y0 - 12, 'dashed: a healthy pulse', 'xs muted', 'end');
  return { body: b, m, m0 };
}
// Step 13: widened arteries: output cannot follow, pressure and the coronary push fall.
function vasoPicture(t) {
  const e = ease.inOut(span(t, 0.08, 0.8)), s0 = scen('hypertrophy'), s = mixSettings(s0, scen('vasodilation'), e), m = solve(B, s), m0 = solve(B, s0);
  const co0 = m0.co, need = solve(B, { ...NORMAL, dil: 1 }).co / (B.hr * B.sv / 1000);
  let b = barsPanel([
    { v: m.co / co0, g: 1, part: 'co', words: ['cardiac output'], tick: need },
    { v: m.map / m0.map, g: 1, part: 'map', words: ['blood pressure'], col: AMBER },
    { v: m.cpp / m0.cpp, g: 1, part: 'cpp', words: ['coronary', 'driving pressure'], col: RED },
  ], { unitH: 150, base: 316 });
  b += text(16, 34, 'arteries widen; dashed: before', 'xs muted', 'start');
  b += text(90 + 48, 316 - need * 150 + 6, 'a healthy heart', 'xs muted', 'start');
  b += `<g ${fade(span(t, 0.55, 0.8))}>${text(90, 316 - 150 - 14, 'barely rises', 'sm b blue')}${text(240, 316 - m.map / m0.map * 150 - 14, '↓ falls', 'sm b blue')}${text(390, 316 - m.cpp / m0.cpp * 150 - 14, '↓ falls', 'sm b blue')}</g>`;
  return { body: b, m, m0 };
}
// Step 14: the atrial kick is lost and the rate rises: the stiff ventricle fills less.
function afibPicture(t) {
  const e = ease.inOut(span(t, 0.08, 0.8)), s0 = scen('hypertrophy'), s = mixSettings(s0, scen('afib'), e), m = solve(B, s), m0 = solve(B, s0);
  let b = fAxes();
  const cut0 = (m0.dia - B.atrialDur) / m0.dia;
  b += curve(fillPts(m0), { role: 'ghost' });
  // the lost kick: the end of the dashed curve, in teal
  b += `<g data-part="kick">${curve(fillPts(m0, 1, 120, cut0, 1), { role: 'ghost', col: TEAL })}</g>`;
  b += curve(fillPts(m), { col: RED });
  const a = [fX(m0.dia), fY(fillAt(B, m0, m0.dia))], z = [fX(m.dia), fY(fillAt(B, m, m.dia))];
  if (Math.hypot(z[0] - a[0], z[1] - a[1]) > 12) b += `<g ${fade(span(t, 0.45, 0.65))}>${arrowFixed(add(a, [-4, 6]), add(z, [3, -6]), { col: BLUE, w: 3, head: { l: 9, w: 5.5 } })}</g>`;
  b += `<g ${fade(span(t, 0.55, 0.8))}>${text(fX(0.07) + 12, fY(1.02), 'kick lost, less time:', 'sm b blue', 'start')}${text(fX(0.07) + 12, fY(1.02) + 22, 'it fills less', 'sm b blue', 'start')}</g>`;
  b += text(FG.x1, FG.y0 - 12, 'dashed: before, with the kick', 'xs muted', 'end');
  return { body: b, m, m0 };
}

/* ---------- Scenes ---------- */
const noModel = () => svg('The teaching model could not load, so this picture cannot be drawn.', text(240, 60, 'The model did not load. Reload the page.', 'sm b'), { h: 100 });
const guard = fn => (...a) => (B ? fn(...a) : noModel());
const still = (label, draw, h) => guard(() => svg(label, draw(), { h }));
const moving = (o, label, draw, h) => ({ ...o, render: guard(t => svg(typeof label === 'function' ? label(t) : label, draw(t), { h })) });
const change = (o, labelOf, draw, rows, h) => ({ ...o, render: t => { if (!B) return noModel(); const r = draw(t); return { svg: svg(labelOf(r), r.body, { h }), readout: readout(rows(r)) }; } });

const scenes = {
  heart: still('A long-axis slice of the left heart. The thick-walled left ventricle, its apex pointing down and to the right, opens at its top through the aortic valve into the aorta, which rises upward. The left atrium sits above the ventricle, behind the aorta. Labels name the aorta, the aortic valve, the left ventricle and the left atrium.', heartStill, HEART_H),
  eject: moving({ duration: 3600, loop: true, rest: 0.2, stages: [[0, 'systole'], [0.42, 'diastole']] }, 'The left ventricle squeezes: its cavity narrows, the two thin cusps of the aortic valve swing wide open, and blood streams up into the aorta. Then it relaxes: the cusps fall shut, the mitral valve opens and the ventricle refills from the left atrium.', ejectPicture, HEART_H),
  pressures: moving({ duration: 4200, stages: [[0, 'the valve opens'], [0.45, 'the valve shuts']] }, 'A graph of pressure against time through one healthy beat. The ventricle\'s pressure, in red, rises steeply, runs only just above the aorta\'s pressure, in amber, while the valve is open, with a thin blue sliver between them, then falls away to near zero after the valve shuts, while the aorta\'s pressure stays high and falls only slowly.', pressuresPicture, 360),
  narrow: moving({ duration: 4200, rest: 1 }, 'A blood-filled pipe whose middle narrows. The same flow passes every second, so the blood speeds up into a fast jet through the narrowing. Two bars below, against dashed bars for a wide pipe, show the jet\'s speed rising and the push needed rising much more.', narrowPicture, 372),
  pulse: moving({ duration: 4200 }, 'A graph of pressure in an artery over two beats. Each beat the pressure climbs steeply, marked in blue as the upstroke, to a peak, then falls slowly to its lowest point before the next beat. A bracket marks the pulse pressure, between the peak and the lowest point.', pulsePicture, 360),
  stress: still('The left ventricle with the aortic valve open. Blue arrows inside the cavity point outward at the wall: the pressure inside pushes on it. A label marks the wall, each bit of which holds that load.', stressStill, HEART_H),
  filling: moving({ duration: 4000 }, 'A graph of blood taken into the ventricle through diastole. After the mitral valve opens, blood flows in fast and then more slowly, in red. At the end a final teal rise, the atrial kick, adds the last fifth.', fillingPicture, 360),
  coronary: moving({ duration: 4400, loop: true, rest: 0.75, stages: [[0, 'systole'], [0.38, 'diastole']] }, 'The left heart with the left coronary artery leaving the aorta just above the aortic valve and running down over the ventricle\'s surface. In systole the left ventricle\'s squeezing wall narrows it and little blood flows; in diastole blood flows along it into the muscle. Bars at the lower left: the aorta\'s pressure in diastole, in amber, is far above the pressure inside the ventricle, in red; a blue line marks the gap, the lesson\'s simplified driving pressure for the left ventricle\'s muscle.', coronaryPicture, HEART_H),
  reflex: moving({ duration: 4800, stages: [[0, 'arteries widen'], [0.4, 'the heart pumps more']] }, 'Three bars against dashed bars for before. The arteries widen: resistance falls. Blood pressure starts to drop, then a healthy heart pumps more: cardiac output rises, and blood pressure comes back to where it was.', reflexPicture, 390),
  obstruction: change({ duration: 4200, stages: [[0, 'the cusps stiffen'], [0.5, 'the jet and the push']] },
    r => `The left ventricle ejecting through its aortic valve, drawn over dashed outlines of healthy, wide-open cusps. The cusps thicken, collect calcium and open only part way, so the opening narrows and the outflow becomes a thin, fast jet with swirls beyond it. Bars for peak pressure in systole: inside the ventricle it rises far above a healthy heart's, about ${Math.round(r.m.lvsp / r.m0.lvsp * 100 - 100)} percent higher in this model, while the aorta's peak does not rise.`,
    obstructionPicture,
    r => [['Valve opening', ...cmp(areaOf(r.m.settings.sev), 1, 'wider', 'narrower', 'normal')], ['Jet speed', ...cmp(r.m.v, r.m0.v, 'faster', 'slower', 'normal')], ['Ventricle\'s peak pressure', ...cmp(r.m.lvsp, r.m0.lvsp, 'higher', 'lower', 'normal')], ['Aorta\'s peak pressure', ...cmp(r.m.ps, r.m0.ps, 'higher', 'a little lower', 'about the same')]], HEART_H),
  hypertrophy: change({ duration: 4200, stages: [[0, 'high pressure'], [0.4, 'the wall thickens']] },
    () => 'The left ventricle at the end of filling, drawn over the dashed outline of a healthy ventricle. Its wall thickens inward, all round, and the cavity becomes a little smaller; a blue arrow and words name the thickening.',
    hypertrophyPicture,
    r => { const m0 = solve(B, NORMAL); return [['Wall thickness', ...cmp(r.m.thick, 1, 'thicker', 'thinner', 'normal')], ['Wall stress', ...cmp(r.m.stress, 1, 'high', 'below normal', 'back near normal', 0.1)], ['Filling pressure', ...cmp(r.m.edp, m0.edp, 'higher', 'lower', 'normal')], ['Muscle mass', ...cmp(r.m.mass, 1, 'more', 'less', 'normal')]]; }, HEART_H),
  slowpulse: change({ duration: 4200 },
    () => 'A graph of pressure in an artery over two beats, drawn over a dashed healthy pulse. The pulse now climbs slowly, peaks later and lower, and its swing from low point to peak is smaller; a blue arrow runs from the healthy peak to the new one.',
    slowPulsePicture,
    r => [['Upstroke', ...cmp(r.m.upstroke, r.m0.upstroke, 'slower', 'faster', 'normal')], ['Peak', ...cmp(r.m.upstroke, r.m0.upstroke, 'later', 'earlier', 'on time')], ['Pulse pressure', ...cmp(r.m.pp, r.m0.pp, 'larger', 'smaller', 'normal')]], 360),
  vasodilation: change({ duration: 4200 },
    () => 'Three bars against dashed bars for severe aortic stenosis before the arteries widen. Cardiac output barely rises, far short of a grey tick showing what a healthy heart would pump; blood pressure falls; and the coronary driving pressure falls.',
    vasoPicture,
    r => [['Cardiac output', ...cmp(r.m.co, r.m0.co, 'higher', 'lower', 'barely rises')], ['Blood pressure', ...cmp(r.m.map, r.m0.map, 'higher', 'lower', 'held')], ['Coronary driving pressure', ...cmp(r.m.cpp, r.m0.cpp, 'higher', 'lower', 'held')]], 380),
  afib: change({ duration: 4200 },
    () => 'A graph of blood taken into a thickened ventricle through diastole, drawn over a dashed curve for before, with its atrial kick. With atrial fibrillation and a faster rate, the curve stops sooner and has no final kick, so it ends well below the dashed one; a blue arrow and words name the loss.',
    afibPicture,
    r => [['Filling', ...cmp(r.m.filling, r.m0.filling, 'more', 'less', 'same')], ['Blood per beat', ...cmp(r.m.sv, r.m0.sv, 'more', 'less', 'same')], ['Cardiac output', ...cmp(r.m.co, r.m0.co, 'higher', 'lower', 'same')], ['Blood pressure', ...cmp(r.m.map, r.m0.map, 'higher', 'lower', 'same')]], 360),
};

/* ---------- Explore freely ---------- */
const ui = () => ({ sev: $('#sev'), hyp: $('#hyp'), dil: $('#dil'), fail: $('#fail'), hr: $('#hr'), af: $('#af') });
const settingsNow = () => { const u = ui(); return { sev: +u.sev.value / 100, hyp: +u.hyp.value / 100, dil: +u.dil.value / 100, fail: +u.fail.value / 100, hr: +u.hr.value, af: u.af.checked ? 1 : 0 }; };
const model = () => solve(B, settingsNow());
const r0 = (x, d = 0) => x.toFixed(d);
function explorePicture(m) {
  const m0 = solve(B, NORMAL), T = 60 / m.settings.hr, T0 = 60 / B.hr, spanT = Math.max(T, T0);
  const ticks = { y: [0, 100, 200].map(p => [p, String(p), gY(p)]) };
  let b = axes({ x0: G.x0, y0: G.y0, x1: G.x1, y1: G.top - 18, xLabel: 'time, one beat', yLabel: 'pressure, mmHg', ticks });
  b += curve(beatPts(m0, 'lv', spanT), { role: 'ghost' }) + curve(beatPts(m0, 'ao', spanT), { role: 'ghost' });
  b += curve(beatPts(m, 'ao', spanT), { col: AMBER, extra: 'stroke-width="3.5"' }) + curve(beatPts(m, 'lv', spanT), { col: RED });
  b += text(G.x1, 30, 'ventricle', 'sm b red', 'end') + text(G.x1, 52, 'aorta', 'sm b amber', 'end');
  b += text(G.x1, G.y0 - 12, 'dashed: a healthy heart', 'xs muted', 'end');
  return b;
}
function describe(m) {
  return `valve opening ${r0(areaOf(m.settings.sev) * 100)}% of normal, ventricle's peak ${r0(m.lvsp)} and aorta ${r0(m.ps)} over ${r0(m.pd)} mmHg`;
}
function renderExplore() {
  if (!B) return;
  const u = ui(), m = model();
  $('#explore-visual').innerHTML = svg(`Pressure against time through one beat of the teaching model: ${describe(m)}, drawn over dashed curves for a healthy heart.`, explorePicture(m), { h: 360 });
  $('#sev-out').textContent = +u.sev.value ? `${u.sev.value}% (opening ${r0(areaOf(m.settings.sev) * 100)}% of normal)` : 'none';
  $('#hyp-out').textContent = +u.hyp.value ? `${u.hyp.value}%` : 'none';
  $('#fail-out').textContent = +u.fail.value ? `${u.fail.value}%` : 'none';
  $('#dil-out').textContent = +u.dil.value ? `${u.dil.value}%` : 'none';
  $('#hr-out').textContent = `${u.hr.value} beats/min`;
  const rows = [
    ['Jet speed', `${r0(m.v, 1)} m/s`], ['Ventricle\'s peak pressure', `${r0(m.lvsp)} mmHg`], ['Aortic pressure', `${r0(m.ps)}/${r0(m.pd)} mmHg`],
    ['Mean push across the valve', `${r0(m.meanGrad)} mmHg`], ['Pulse pressure', `${r0(m.pp)} mmHg`], ['Blood per beat', `${r0(m.sv)} mL`],
    ['Cardiac output', `${r0(m.co, 1)} L/min`], ['Wall stress', `${r0(m.stress, 2)} × normal`], ['Filling pressure', `${r0(m.edp)} mmHg`],
    ['Coronary driving pressure', `${r0(m.cpp)} mmHg`], ['Atrial kick', `${r0(m.values.kick)}% of filling`],
  ];
  let html = rows.map(([k, v]) => `${esc(k)}: <span data-out="${esc(k)}">${esc(v)}</span>`).join(' · ') + '.';
  if (m.settings.dil > 0 && m.co < m.need * 0.98) html += ' The arteries need more output to hold the pressure than this valve lets through, so blood pressure falls.';
  if (m.settings.fail > 0 && m.settings.sev > 0.3) html += ' A weakening muscle ejects less, so the jet slows and the push across the valve shrinks even though the valve is no wider.';
  $('#model-results').innerHTML = html;
}
function wireExplore() {
  const u = ui();
  for (const el of [u.sev, u.hyp, u.dil, u.fail, u.hr]) el.addEventListener('input', () => { syncState(); update(); });
  u.af.addEventListener('change', () => { syncState(); update(); });
  $('#reset').addEventListener('click', () => applySettings(scen('normal'), 'normal'));
}
function applySettings(s, id) {
  const u = ui();
  u.sev.value = Math.round(s.sev * 100); u.hyp.value = Math.round(s.hyp * 100); u.dil.value = Math.round(s.dil * 100);
  u.fail.value = Math.round(s.fail * 100); u.hr.value = s.hr; u.af.checked = !!s.af;
  selectedState = id;
  const sel = $('#clinical-state');
  if (sel) sel.value = id;
  update();
}

/* ---------- Clinical values ---------- */
const DIRECTION = { up: '↑ Expected to rise', down: '↓ Expected to fall', none: '↔ Expected to stay the same', variable: '↕ Can go either way' };
const fmtV = (v, x) => x.toFixed(v.decimals ?? 0);
const posOf = v => { const [lo, hi] = v.scale; return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
function statusFor(v, x) {
  const shown = +fmtV(v, x);
  if (v.low != null && v.high != null) return shown < v.low ? 'below the typical range' : shown > v.high ? 'above the typical range' : 'inside the typical range';
  if (v.high != null) return shown > v.high ? 'above the cited limit' : 'within the cited limit';
  const rel = (x - v.typical) / v.typical;
  return Math.abs(rel) < 0.03 ? 'close to the typical value' : rel > 0 ? 'above the typical value' : 'below the typical value';
}
let selectedState = 'normal';
function stateFor(s) {
  for (const id of Object.keys(SC)) {
    if (id === 'about') continue;
    const t = scen(id);
    if (['sev', 'hyp', 'dil', 'fail', 'af', 'hr'].every(k => Math.abs((t[k] ?? 0) - (s[k] ?? 0)) < 0.004)) return id;
  }
  return 'custom';
}
function syncState() {
  const sc = stateFor(settingsNow());
  const st = cv?.states.find(x => x.scenario === sc);
  selectedState = sc === 'normal' ? 'normal' : st ? st.id : 'custom';
  const sel = $('#clinical-state');
  if (sel) sel.value = [...sel.options].some(o => o.value === selectedState) ? selectedState : 'custom';
}
function buildClinical() {
  $('#disclaimer').textContent = cv.disclaimer;
  const sel = $('#clinical-state');
  sel.innerHTML = '<option value="normal">Healthy valve</option>' + cv.states.map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('') + '<option value="custom">Custom settings from Explore freely</option>';
  sel.addEventListener('change', e => {
    const id = e.target.value;
    if (id === 'normal') applySettings(scen('normal'), 'normal');
    else { const st = cv.states.find(s => s.id === id); if (st) applySettings(scen(st.scenario), id); }
  });
  $('#clinical-sev').addEventListener('input', e => { ui().sev.value = e.target.value; syncState(); update(); });
  $('#clinical-reset').addEventListener('click', () => applySettings(scen('normal'), 'normal'));
  for (const v of cv.values) {
    const pos = posOf(v), both = v.low != null && v.high != null, upper = v.low == null && v.high != null;
    const row = document.createElement('div');
    row.className = 'value-row'; row.dataset.cv = v.id;
    const left = document.createElement('div');
    left.innerHTML = '<h3></h3><div class="reading"></div><div class="status"></div><div class="direction"></div>';
    left.querySelector('h3').textContent = v.label;
    const right = document.createElement('div');
    const band = both ? `<rect class="band" x="${pos(v.low)}" y="12" width="${f(pos(v.high) - pos(v.low))}" height="22"/><path class="limit" d="M${pos(v.low)} 6 V40 M${pos(v.high)} 6 V40"/>`
      : upper ? `<rect class="band" x="20" y="12" width="${f(pos(v.high) - 20)}" height="22"/><path class="limit" d="M${pos(v.high)} 6 V40"/>`
      : `<path class="typical" d="M${pos(v.typical)} 8 V38"/>`;
    const marks = (v.marks || []).map(mk => `<path class="limit" d="M${pos(mk.at)} 4 V42" stroke-dasharray="4 3"/>`).join('');
    right.innerHTML = `<svg class="gauge" viewBox="0 0 400 46" role="img"><path class="track" d="M20 23 H380"/>${band}${marks}<line class="marker" x1="20" x2="20" y1="4" y2="42"/></svg><div class="key"></div>`;
    right.querySelector('svg').setAttribute('aria-label', `${v.label}: ${both ? 'the cited range as a shaded band' : upper ? 'the cited upper limit, with a shaded band below it' : 'the cited typical value as a tick'}${v.marks ? ', a dashed tick for the cited severe threshold' : ''}, and a blue marker for the teaching model`);
    const [lo, hi] = v.scale;
    right.querySelector('.key').textContent = `${both ? `Cited range ${v.display} ${v.unit} (shaded)` : upper ? `Cited: ${v.display} ${v.unit} (shaded)` : `Cited typical value ${v.display} ${v.unit} (tick; no range given)`}${(v.marks || []).map(mk => ` · dashed tick: ${mk.label} ${v.unit}`).join('')} · bar runs ${fmtV(v, lo)} to ${fmtV(v, hi)} · blue line: model`;
    const cite = document.createElement('div');
    cite.className = 'citation';
    cite.textContent = `${v.excerpt ? `"${v.excerpt}" ` : ''}${v.where} [${v.source}]${v.excerptNote ? ' · ' + v.excerptNote : ''}${v.note ? ' · ' + v.note : ''}`;
    row.append(left, right, cite);
    $('#value-rows').append(row);
  }
  for (const [id, citation] of Object.entries(cv.sources)) {
    const li = document.createElement('li');
    li.textContent = `[${id}] ${citation}${cv.sourceLinks?.[id] ? ` ${cv.sourceLinks[id]}` : ''}`;
    $('#sources').append(li);
  }
  $$('#clinical select, #clinical input, #clinical button').forEach(el => { el.disabled = false; });
}
function renderClinical() {
  if (!cv || !B) return;
  const m = model(), s = m.settings;
  const h = heart({ sev: s.sev, hyp: s.hyp, open: 1, sq: 0.55, flow: 1, phase: 0.3 });
  $('#clinical-visual').innerHTML = svg(`The teaching model's left ventricle and aortic valve now, ejecting: ${describe(m)}.`, h.svg + text(16, 300, 'valve opening:', 'xs b', 'start') + text(16, 324, `${r0(areaOf(s.sev) * 100)}% of normal`, 'xs b', 'start'), { h: HEART_H });
  $('#clinical-sev').value = ui().sev.value;
  $('#clinical-sev-label').textContent = +ui().sev.value ? `${ui().sev.value}%` : 'none';
  const st = cv.states.find(x => x.id === selectedState);
  $('#state-summary').textContent = selectedState === 'normal' ? 'A healthy valve: the teaching model sits at its starting point.' : st ? `${st.label}. ${st.summary}` : 'Custom settings from Explore freely (illustrative): the markers show the model; no quoted source states these values\' directions, so no arrows are shown.';
  const ev = st || cv.context;
  // a state may carry quoted evidence, or only its source and location (the schema requires those, not evidence)
  const quotes = ev ? (Array.isArray(ev.evidence) && ev.evidence.length ? ev.evidence : ev.where ? [{ source: ev.source, where: ev.where }] : []) : [];
  $('#state-evidence').innerHTML = quotes.map(q => `<p>${q.excerpt ? `"${esc(q.excerpt)}" ` : ''}<span>${esc(q.where)} [${esc(q.source)}]</span></p>`).join('')
    + (ev?.basis ? `<p>${esc(ev.basis)}</p>` : '') + (ev?.unstatedNote || ev?.note ? `<p>${esc(ev.unstatedNote || ev.note)}</p>` : '')
    + (cv.statesNote ? `<p>${esc(cv.statesNote)}</p>` : '');
  for (const v of cv.values) {
    const row = document.querySelector(`[data-cv="${v.id}"]`);
    if (!row) continue;
    const x = m.values[v.modelKey];
    row.querySelector('.reading').textContent = `${fmtV(v, x)} ${v.unit}`;
    row.querySelector('.status').textContent = `Model: ${statusFor(v, x)}`;
    const mk = row.querySelector('.marker'), px = posOf(v)(x);
    mk.setAttribute('x1', px); mk.setAttribute('x2', px);
    const dir = row.querySelector('.direction'), d = st?.shifts?.[v.id];
    dir.textContent = !st ? '' : d ? `${DIRECTION[d]} (${st.label.toLowerCase()}${st.basis ? ', through left ventricular mass' : ''})` : 'No direction stated by the cited sources';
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
    const need = ['hr', 'sv', 'ps', 'pd', 'edp', 'vNormal', 'bernoulli', 'systole', 'ivc', 'ivr', 'eject', 'upstroke', 'tauFill', 'tauAorta', 'atrialDur', 'atrialRise', 'notchDip', 'pushGap', 'rwt', 'kick', 'heartWeight'];
    for (const id of need) if (typeof data.modelBaseline?.[id] !== 'number') throw new Error(`no ${id}`);
    for (const id of ['normal', 'obstruction', 'hypertrophy', 'vasodilation', 'afib']) if (!data.modelBaseline.scenarios?.[id]?.settings) throw new Error(`no scenario ${id}`);
    cv = data; B = data.modelBaseline; SC = data.modelBaseline.scenarios;
    buildClinical();
  } catch (err) {
    cv = null; B = null;
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = `The reference file did not load (${err.message}). Reload the page to try again; the pictures and Explore freely need its model settings.`;
    return;
  }
  wireExplore();
  syncState();
  update();
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
