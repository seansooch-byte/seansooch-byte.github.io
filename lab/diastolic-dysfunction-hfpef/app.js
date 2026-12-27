// Lesson 50: Diastolic dysfunction and HFpEF. The kit (/lab/kit/kit.js) runs the page; this file holds the
// pictures, drawn with the shared art library (/lab/kit/art/), and the Clinical values and Explore freely tabs.
//
// Expected behaviour (a single lesson has no test runner: lab-check and lab-walk are its tests):
//   - Every picture is 480 wide and at most 420 tall, set in the kit's text classes, with no two labels
//     overlapping at any moment.
//   - The heart is the library's left heart. A stiff ventricle is drawn with a thicker wall and a larger left
//     atrium; its cavity fills to the same volume as a healthy one, because the model holds that volume.
//   - The graphs and bars are drawn from model.js: the filling curve, filling over time, the filling pressure
//     against the model's flood line, how full it gets, the share ejected, the atrial kick's share and the filling
//     time. The model gives the filling pressure a ventricle needs, not a blood volume. Kit blue is only ever a change: an arrow, or the words that name it.
//   - Every "What changes it" step starts on a healthy heart (dashed bars mark it). The drug steps run in two
//     phases, healthy to stiff, then stiff to the change. The kick and rate steps run in three: the wall stiffens,
//     the change acts at once at the same filling pressure (the ventricle fills less), then, later, held fluid
//     refills it and the pressure climbs. A diamond pins the stiff ventricle alone, and the blue words and arrows
//     name the current phase's change.
//   - No reference number lives in this file. The model's settings come from clinical-values.json; if it
//     cannot load, the pictures say so instead of drawing.
import { lesson } from '/lab/kit/kit.js';
import { nameSources, sourceName } from '/lab/kit/sources.js';
import { svg, text, f, clamp, lerp, ease, span, readout, esc } from '/lab/kit/draw.js';
import { P, artGhost, arrowFixed, leader, flatten } from '/lab/kit/art/core.js';
import { leftHeart } from '/lab/kit/art/heart.js';
import { alveolus } from '/lab/kit/art/lung.js';
import { axes, curve, marker } from '/lab/kit/art/chart.js';
import { RELIEF, solve, pressureAt, volumeAt, systoleAt, fillTime, tauOf } from './model.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const BLUE = P.ui.blue, INK = P.ui.ink, MUTED = P.ui.muted, AMBER = P.ui.amber, GREEN = P.ui.green, RED = P.ui.red, GHOST = P.ui.ghost;
const HEAD = { l: 10, w: 6 };
// a blue change arrow with a panel halo, so it reads over a bar or a curve
const arrowB = (a, b, w = 3) => arrowFixed(a, b, { col: P.ui.panel, w: w + 4, head: { l: HEAD.l + 3, w: HEAD.w + 2.5 } }) + arrowFixed(a, b, { col: BLUE, w, head: HEAD });
const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;
const add = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k];
const unit = d => { const l = Math.hypot(d[0], d[1]) || 1; return [d[0] / l, d[1] / l]; };

let B = null, cv = null, SC = {};
// A named scenario's settings (from clinical-values.json), with the drug's relief as a number so it can morph.
const scen = id => { const s = { stiff: 0, atrial: 1, hr: B.hr, drug: 'none', ...(SC[id]?.settings || {}) }; return { ...s, relief: RELIEF[s.drug] || 0, mra: s.drug === 'mra' || s.drug === 'both' ? 1 : 0 }; };
const mix = (a, b, k) => ({ stiff: lerp(a.stiff, b.stiff, k), atrial: lerp(a.atrial, b.atrial, k), hr: lerp(a.hr, b.hr, k), relief: lerp(a.relief, b.relief, k), mra: lerp(a.mra, b.mra, k), drug: k < 0.5 ? a.drug : b.drug });

/* ---------- The heart: the library's left heart ---------- */
const OUT = 0.6;                                 // the share of a full ventricle a drawn squeeze empties (the model's ejection fraction)
const muscleOf = stiff => 1 + 0.9 * stiff;       // a stiff wall is drawn thicker
/** o: { stiff (0..1: wall thickness and atrial size), full (how full, 1 at the end of filling), open (aortic 0..1),
 *  mitral (0..1), sq (squeeze 0..1), flow, inflow, phase, x, y, s, key }. */
function heart({ stiff = 0, full = 1, open = 0, mitral = 0, sq = 0, flow = 0, inflow = 0, phase = 0, x = 204, y = 8, s = 1.36, key = 'h' } = {}) {
  const h = leftHeart({ x, y, s, edv: 1, key, atrium: 0.7 * stiff, muscle: muscleOf(stiff), parts: { atrium: 'la', 'pulmonary-veins': 'la', ventricle: 'lv' } });
  const st = { volume: full, mitral, aortic: open, squeeze: sq, inflow, outflow: flow, phase }, a = h.still(st);
  return { svg: a.svg, at: a.at, outline: h.outline(st), epicardium: h.epicardium(st), atrium: h.atriumOutline(st, 0.7 * stiff), blood: h.bloodAt(st), pic: ([px, py]) => [x + (px - 58) * s, y + (py - 17) * s] };
}
// A place on an outline, k of the way along it, with the outward direction there.
function onWall(d, k) {
  const pts = flatten(d, 24), i = clamp(Math.round(k * (pts.length - 1)), 1, pts.length - 2), a = pts[i - 1], b = pts[i + 1], u = unit([b[0] - a[0], b[1] - a[1]]);
  return { at: pts[i], out: [-u[1], u[0]] };
}
// One beat: squeeze (systole) then relax and fill (diastole). Returns the heart's pose at moment t.
function beatPose(t, sysEnd = 0.42) {
  const sys = t < sysEnd, k = clamp(t / sysEnd, 0, 1), open = sys ? clamp(Math.sin(Math.PI * k) * 1.6, 0, 1) : 0, fill = span(t, sysEnd + 0.07, 0.94);
  const mitral = sys ? 0 : clamp((t - sysEnd - 0.05) / 0.08, 0, 1) * (1 - span(t, 0.95, 1));
  return { sys, open, mitral, full: sys ? 1 - OUT * ease.inOut(k) : 1 - OUT * (1 - fill) ** 2, sq: sys ? Math.min(1, 2.4 * Math.sin(Math.PI * k)) : 0, flow: open, inflow: mitral * (1 - span(t, 0.8, 0.95)) };
}
const HEART_H = 362;

/* ---------- How a ventricle fills (steps 1 to 6) ---------- */
function heartStill() {
  const h = heart({ mitral: 1, x: 14, y: 4, s: 1.5, key: 'way' }), X = 330;
  const name = (words, y, at, part) => `<g data-part="${part}">${text(X, y, words, 'sm b', 'start')}${leader([X - 6, y - 6], at)}</g>`;
  return h.svg + name('aorta', 56, h.pic([132, 48]), 'aorta') + name('left atrium', 150, h.pic([174, 104]), 'la')
    + name('mitral valve', 222, h.at.mitral, 'mitral') + name('left ventricle', 306, h.blood, 'lv');
}
function beatPicture(t) {
  const p = beatPose(t), h = heart({ ...p, phase: t * 3, key: 'bt' });
  const b = h.svg + text(16, 34, p.sys ? 'systole:' : 'diastole:', 'sm b', 'start') + text(16, 58, p.sys ? 'it squeezes' : 'it relaxes', 'sm b', 'start')
    + text(16, 82, p.sys ? 'and empties' : 'and fills', `sm b${p.sys ? '' : ' blue'}`, 'start');
  return { b, stage: p.sys ? 'systole' : 'diastole' };
}
// Step 3: one squeeze, with the full volume as a bar split into the share ejected and the share kept.
function efPicture(t) {
  const k = ease.inOut(span(t, 0.3, 0.75)), open = t > 0.3 && t < 0.78 ? clamp(Math.sin(Math.PI * span(t, 0.3, 0.78)) * 1.6, 0, 1) : 0;
  const h = heart({ full: 1 - OUT * k, open, sq: open > 0 ? Math.min(1, 2 * open) : 0, flow: open, phase: t * 3, key: 'ef' });
  const x = 24, w = 40, top = 92, H = 230, kept = H * (1 - OUT), out = H * OUT * (1 - k);
  let b = h.svg;
  b += `<rect x="${x}" y="${f(top + H - kept)}" width="${w}" height="${f(kept)}" fill="${P.oxy.base}"/>`;
  b += `<g data-part="sv"><rect x="${x}" y="${f(top + H - kept - out)}" width="${w}" height="${f(Math.max(0, out))}" fill="${P.oxy.base}"/>`;
  b += `<path d="M${x + w + 6} ${top} H${x + w + 12} V${f(top + H - kept)} H${x + w + 6}" fill="none" stroke="${BLUE}" stroke-width="2"/>`;
  b += text(x + w + 18, top + 60, 'stroke', 'xs b blue', 'start') + text(x + w + 18, top + 82, 'volume', 'xs b blue', 'start') + '</g>';
  b += `<rect x="${x}" y="${top}" width="${w}" height="${H}" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
  b += `<path d="M${x - 4} ${f(top + H - kept)} H${x + w + 4}" stroke="${INK}" stroke-width="1.5" stroke-dasharray="4 3"/>`;
  b += text(x + w + 18, top + H - kept + 40, 'kept', 'xs muted', 'start');
  b += text(x, top - 14, 'full', 'xs b', 'start');
  b += `<g data-part="ef" ${fade(span(t, 0.7, 0.85))}>${text(16, 362, 'ejection fraction: about three fifths', 'sm b blue', 'start')}</g>`;
  return b;
}
// Filling through diastole: blood taken in, as a share of a full ventricle.
const FG = { x0: 70, x1: 456, y0: 318, top: 70, vMax: 1.12 };
const fY = v => FG.y0 - v / FG.vMax * (FG.y0 - FG.top);
function fillAt(m, sec) {
  const Td = m.fillTime, TK = B.atrialDur, Tp = Td - TK, tau = tauOf(B, m.settings.stiff);
  return sec <= Tp ? m.before * (1 - Math.exp(-sec / tau)) / (1 - Math.exp(-Tp / tau)) : m.before + m.kickShare * ease.inOut((sec - Tp) / TK);
}
function fillPts(m, fX, from, to, n = 100) {
  const pts = [];
  for (let i = Math.round(n * from); i <= Math.round(n * to); i++) { const s = m.fillTime * i / n; pts.push([fX(s), fY(fillAt(m, s))]); }
  return pts;
}
function fillingPicture(t, withKick) {
  const m = solve(B, scen('healthy')), fX = s => FG.x0 + 14 + s / m.fillTime0 * (FG.x1 - FG.x0 - 34);
  const cut = (m.fillTime - B.atrialDur) / m.fillTime, early = 0.12 / m.fillTime;
  const k = withKick ? clamp(t * 1.06, 0, 1) : clamp(t * 1.06, 0, 1) * cut;
  let b = axes({ x0: FG.x0, y0: FG.y0, x1: FG.x1, y1: FG.top - 18, xLabel: 'time in diastole', yLabel: 'blood taken in' });
  b += curve(fillPts(m, fX, 0, Math.min(k, cut)), { col: GREEN });
  b += `<g data-part="early">${curve(fillPts(m, fX, 0, Math.min(k, early)), { col: GREEN, extra: 'stroke-width="6.5"' })}</g>`;
  b += `<g ${fade(span(k, 0.12, 0.2))}>${text(fX(0.1) + 20, fY(0.45), 'fast, early filling', 'sm b green', 'start')}</g>`;
  b += `<g ${fade(span(k, 0.55, 0.65))}>${text(fX(m.fillTime * 0.55), fY(m.before) + 34, 'then it slows', 'xs b', 'middle')}</g>`;
  if (withKick && k > cut) {
    b += `<g data-part="kick">${curve(fillPts(m, fX, cut, k), { col: AMBER, extra: 'stroke-width="6"' })}</g>`;
    const xe = fX(m.fillTime), end = fY(m.before + m.kickShare), start = fY(m.before);
    b += `<g ${fade(span(k, 0.93, 1))}><path d="M${f(xe + 8)} ${f(end)} H${f(xe + 16)} V${f(start)} H${f(xe + 8)}" stroke="${AMBER}" stroke-width="2" fill="none"/>${text(xe - 4, end - 40, 'atrial kick:', 'sm b amber', 'end')}${text(xe - 4, end - 18, 'the last fifth', 'sm b amber', 'end')}</g>`;
  }
  b += `<path d="M${f(fX(0))} ${FG.y0} V${FG.y0 + 6}" stroke="${INK}" stroke-width="1.5"/>${text(fX(0) - 6, FG.y0 + 24, 'mitral valve opens', 'xs muted', 'start')}`;
  return b;
}
// Step 6: one beat as a bar, the squeeze then the filling time, as the rate rises from rest.
function timePicture(t) {
  const e = ease.inOut(span(t, 0.15, 0.8)), hr = lerp(B.hr, 120, e);
  const px = 400 / (60 / B.hr), x0 = 40, y = 170, hh = 40;
  const ts0 = systoleAt(B, B.hr), td0 = fillTime(B, B.hr), ts = systoleAt(B, hr), td = fillTime(B, hr);
  let b = text(16, 60, e < 0.5 ? 'one beat at a resting rate' : 'one beat at a faster rate', 'sm b', 'start');
  b += `<rect x="${x0}" y="${y}" width="${f(ts * px)}" height="${hh}" rx="4" fill="${P.myo.base}" stroke="${P.myo.line}" stroke-width="1.5"/>`;
  b += `<g data-part="filltime"><rect x="${f(x0 + ts * px)}" y="${y}" width="${f(td * px)}" height="${hh}" rx="4" fill="${GREEN}" fill-opacity=".28" stroke="${GREEN}" stroke-width="1.5"/></g>`;
  b += `<g data-ghost="normal"><rect x="${x0}" y="${y - 6}" width="${f(ts0 * px)}" height="${hh + 12}" rx="4" fill="none" stroke="${GHOST}" stroke-width="2" stroke-dasharray="6 5"/><rect x="${f(x0 + ts0 * px)}" y="${y - 6}" width="${f(td0 * px)}" height="${hh + 12}" rx="4" fill="none" stroke="${GHOST}" stroke-width="2" stroke-dasharray="6 5"/></g>`;
  b += text(x0 + ts * px / 2, y - 18, 'systole', 'xs b');
  b += text(x0 + ts * px + td * px / 2, y - 18, 'diastole', 'xs b green');
  const a = [x0 + (ts0 + td0) * px, y + hh + 22], z = [x0 + (ts + td) * px, y + hh + 22];
  if (a[0] - z[0] > 16) b += `<g ${fade(span(t, 0.5, 0.7))}>${arrowB(a, z)}</g>`;
  b += `<g ${fade(span(t, 0.6, 0.85))}>${text(240, y + hh + 64, 'filling time shrinks the most', 'sm b blue')}</g>`;
  b += text(16, 330, 'dashed: a beat at a resting rate', 'xs muted', 'start');
  return b;
}

/* ---------- When the wall is stiff (steps 7 to 12) ---------- */
// The filling curve: pressure inside the relaxed ventricle against the volume in it (a share of normal full).
// the graph's top pressure comes from modelBaseline.scales.curve (clinical-unit settings live only in the data file)
const CG = { x0: 70, x1: 456, y0: 318, top: 66, vMax: 1.2, get pMax() { return B.scales.curve; } };
const cX = v => CG.x0 + v / CG.vMax * (CG.x1 - CG.x0 - 20), cY = p => CG.y0 - p / CG.pMax * (CG.y0 - CG.top);
function curvePts(stiff, vTo = 1.15) {
  const pts = [];
  for (let v = 0; v <= vTo + 1e-9; v += 0.02) { const p = pressureAt(B, v, stiff); if (p > CG.pMax) break; pts.push([cX(v), cY(p)]); }
  return pts;
}
const cAxes = () => axes({ x0: CG.x0, y0: CG.y0, x1: CG.x1, y1: CG.top - 18, xLabel: 'volume in the ventricle', yLabel: 'pressure inside' })
  + `<path d="M${f(cX(1))} ${CG.y0} V${CG.top + 40}" stroke="${MUTED}" stroke-width="1.5" stroke-dasharray="4 4"/>` + text(cX(1) + 6, CG.y0 - 10, 'full', 'xs muted', 'start');
function compliancePicture(t) {
  const v = lerp(0.15, 1, ease.inOut(span(t, 0.05, 0.85)));
  let b = cAxes();
  b += `<g data-part="curve">${curve(curvePts(0, v), { col: INK })}</g>`;
  b += marker(cX(v), cY(pressureAt(B, v, 0)), { col: INK, r: 6 });
  b += `<g ${fade(span(t, 0.75, 0.92))}>${text(90, 150, 'a stretchy wall:', 'sm b', 'start')}${text(90, 174, 'the pressure stays low', 'sm b', 'start')}</g>`;
  return b;
}
function stiffCurvePicture(t) {
  const e = ease.inOut(span(t, 0.08, 0.8));
  let b = cAxes();
  b += curve(curvePts(0), { role: 'ghost' });
  b += `<g data-part="stiffcurve">${curve(curvePts(e), { col: INK })}</g>`;
  const a = [cX(1), cY(pressureAt(B, 1, 0))], z = [cX(1), cY(pressureAt(B, 1, e))];
  b += marker(a[0], a[1], { col: GHOST, r: 5 }) + marker(z[0], z[1], { col: INK, r: 6 });
  if (a[1] - z[1] > 18) b += `<g ${fade(span(t, 0.4, 0.6))}>${arrowB([a[0] - 14, a[1] - 4], [z[0] - 14, z[1] + 8])}</g>`;
  b += `<g ${fade(span(t, 0.55, 0.8))}>${text(90, 96, 'same volume,', 'sm b blue', 'start')}${text(90, 120, 'far more pressure', 'sm b blue', 'start')}</g>`;
  b += text(CG.x1, 30, 'dashed: a healthy ventricle', 'xs muted', 'end');
  return b;
}
// Step 8: the wall thickens and the atrium enlarges.
function stiffWallPicture(t) {
  const e = ease.inOut(span(t, 0.08, 0.85)), h = heart({ stiff: e, mitral: 1, key: 'sw' }), n = heart({ mitral: 1, key: 'sw0' });
  let b = h.svg.split('data-part="lv"').join('data-part="lv wall"') +`<g data-ghost="normal">${artGhost(n.epicardium)}${artGhost(n.atrium)}</g>`;
  for (const k of [0.45, 0.7]) {
    const g = onWall(n.epicardium, k), z = onWall(h.epicardium, k).at;
    if (Math.hypot(z[0] - g.at[0], z[1] - g.at[1]) > 6) b += `<g ${fade(span(t, 0.45, 0.65))}>${arrowB(add(g.at, g.out, 4), add(z, g.out, 2))}</g>`;
  }
  b += `<g ${fade(span(t, 0.55, 0.8))}>${text(16, 300, 'wall thickens', 'sm b blue', 'start')}${text(16, 324, 'and stiffens', 'sm b blue', 'start')}${text(16, 60, 'atrium enlarges', 'xs b blue', 'start')}</g>`;
  b += text(16, 352, 'dashed: a healthy heart', 'xs muted', 'start');
  return b;
}
// Bars against dashed healthy bars, one row each: { y, label, len, ghost, ref (diamond), word, part, flood }.
function rows(list, { x0 = 196, x1 = 466 } = {}) {
  let b = '';
  for (const r of list) {
    const y = r.y, len = clamp(r.len, 0, x1 - x0), cls = r.cls || 'xs b';
    b += text(x0, y, r.label, cls, 'start');
    b += `<g${r.part ? ` data-part="${r.part}"` : ''}><rect x="${x0}" y="${y + 8}" width="${f(Math.max(1.5, len))}" height="20" rx="3" fill="${r.col || MUTED}" fill-opacity=".42" stroke="${r.col || MUTED}" stroke-width="1.25"/></g>`;
    if (r.ghost != null) b += `<rect x="${x0 + 1}" y="${y + 6}" width="${f(Math.max(2, Math.min(r.ghost, x1 - x0) - 2))}" height="24" rx="3" fill="none" stroke="${GHOST}" stroke-width="2" stroke-dasharray="5 3"/>`;
    if (r.flood != null) { const fx = x0 + r.flood; b += `<path d="M${f(fx)} ${y + 2} V${y + 34}" stroke="${RED}" stroke-width="2" stroke-dasharray="4 3"/>${text(fx, y + 52, 'flood line', 'xs b red')}`; }
    if (r.over) b += text(x1, y + 24, '›', 'sm b', 'end');
    if (r.word) {
      const from = x0 + clamp(r.from ?? r.ghost, 0, x1 - x0), to = x0 + len;
      if (Math.abs(to - from) > 10) b += `<g ${fade(r.op ?? 1)}>${arrowB([from + Math.sign(to - from) * 2, y + 18], [to - Math.sign(to - from) * 2, y + 18])}</g>`;
      b += `<g ${fade(r.op ?? 1)}>${text(x1, y, r.word, r.wordCls || 'sm b blue', 'end')}</g>`;
    }
    // the diamond goes on top, so an arrow that starts from it never hides it
    if (r.ref != null) { const rx = x0 + clamp(r.ref, 0, x1 - x0), ry = y + 18; b += `<path d="M${f(rx)} ${ry - 8} L${f(rx + 7)} ${ry} L${f(rx)} ${ry + 8} L${f(rx - 7)} ${ry} Z" fill="${INK}" stroke="${P.ui.panel}" stroke-width="1.5"/>`; }
  }
  return b;
}
// The filling pressure as a bar length, on one scale for every picture.
const P_W = 270;
const pLen = p => p / B.scales.bar * P_W;
function lungsPicture(t) {
  const e = ease.inOut(span(t, 0.08, 0.85)), p = lerp(B.pla, B.lungsTo, e), fl = clamp((p - B.floodAt) / B.floodSpan, 0, 1) * 0.85;
  const alv = alveolus({ x: 150, y: 196, r: 92, fluid: fl, key: 'lu' });
  const gx = 356, base = 330, gY = q => base - q / B.scales.gauge * 234;
  let b = alv.svg;
  if (fl > 0.03) b += `<g ${fade(span(fl, 0.03, 0.15))}>${[200, 340].map(deg => { const a = deg * Math.PI / 180, o = [150 + Math.cos(a) * 122, 196 - Math.sin(a) * 122], i = [150 + Math.cos(a) * 78, 196 - Math.sin(a) * 78]; return arrowB(o, i); }).join('')}</g>`;
  b += text(gx, 50, 'pressure in the', 'sm b') + text(gx, 72, 'left atrium', 'sm b');
  b += `<rect x="${gx - 15}" y="${f(gY(p))}" width="30" height="${f(base - gY(p))}" rx="3" fill="${MUTED}" fill-opacity=".42" stroke="${MUTED}" stroke-width="1.25"/>`;
  b += `<rect x="${gx - 18}" y="${f(gY(B.pla) - 3)}" width="36" height="${f(base - gY(B.pla) + 3)}" rx="3" fill="none" stroke="${GHOST}" stroke-width="2" stroke-dasharray="5 3"/>`;
  b += `<path d="M${gx - 28} ${f(gY(B.floodAt))} H${gx + 28}" stroke="${RED}" stroke-width="2" stroke-dasharray="4 3"/>${text(gx - 34, gY(B.floodAt) + 6, 'flood line', 'xs b red', 'end')}`;
  b += `<path d="M${gx - 40} ${base} H${gx + 40}" stroke="${INK}" stroke-width="1.5"/>`;
  if (gY(B.pla) - gY(p) > 16) b += arrowB([gx + 30, gY(B.pla)], [gx + 30, gY(p) + 2]) + text(gx + 22, gY(p) - 14, '↑ climbs', 'sm b blue', 'start');
  b += text(150, 324, 'an air sac in the lung', 'xs muted');
  b += `<g ${fade(span(fl, 0.05, 0.2))}>${text(150, 356, 'fluid seeps into the air sac', 'sm b blue')}</g>`;
  return b;
}
// Step 11: at a healthy filling pressure a stiffened ventricle fills short; only a high pressure fills it fully.
function shortPicture(t) {
  const e1 = ease.inOut(span(t, 0.05, 0.38)), e2 = ease.inOut(span(t, 0.5, 0.9));
  const st = solve(B, scen('stiff')), short = solve(B, { ...scen('stiff'), fixPla: B.pla }).full;
  const full = e2 > 0 ? lerp(short, 1, e2) : lerp(1, short, e1), p = lerp(B.pla, st.values.pla, e2);
  const h = heart({ stiff: e1, full, mitral: 1, key: 'sh' });
  const L0 = 110, SC = 0.6;
  let b = h.svg;
  b += rows([
    { y: 60, label: 'how full it gets', len: full * L0, ghost: L0, part: 'short' },
    { y: 160, label: 'filling pressure', len: pLen(p) * SC, ghost: pLen(B.pla) * SC, flood: pLen(B.floodAt) * SC },
  ], { x0: 16, x1: 186 });
  b += `<g ${fade(span(t, 0.28, 0.4) * (1 - span(t, 0.5, 0.58)))}>${text(16, 270, '↓ fills short', 'sm b blue', 'start')}</g>`;
  b += `<g ${fade(span(t, 0.8, 0.92))}>${text(16, 270, 'full again, but', 'sm b blue', 'start')}${text(16, 294, 'only at high pressure', 'sm b blue', 'start')}</g>`;
  b += text(16, 352, 'dashed: a healthy heart', 'xs muted', 'start');
  return b;
}
// Step 12: the stiff ventricle beats; it ejects the same share, from a high filling pressure.
function preservedPicture(t) {
  const p = beatPose(t), h = heart({ ...p, stiff: 1, phase: t * 3, key: 'pr' }), m = solve(B, scen('stiff')), m0 = solve(B, scen('healthy'));
  let b = h.svg;
  b += rows([
    { y: 60, label: 'share ejected', len: m.values.lvef / m0.values.lvef * 110, ghost: 110, word: null },
    { y: 150, label: 'filling pressure', len: pLen(m.values.pla) * 0.6, ghost: pLen(m0.values.pla) * 0.6 },
  ], { x0: 16, x1: 186 });
  b += text(16, 112, 'same as healthy', 'xs b blue', 'start');
  b += text(16, 202, 'far above healthy', 'xs b blue', 'start');
  b += text(16, 300, p.sys ? 'systole: it' : 'diastole: it', 'sm b', 'start') + text(16, 324, p.sys ? 'empties as usual' : 'fills, stiffly', 'sm b', 'start');
  b += text(16, 352, 'dashed: a healthy heart', 'xs muted', 'start');
  return { b, stage: p.sys ? 'systole' : 'diastole' };
}

/* ---------- What changes it: one dashboard ---------- */
const DASH_L0 = 120;
const dashLen = {
  pla: m => pLen(m.values.pla),
  lvef: m => m.values.lvef / BASE().values.lvef * DASH_L0,
  kick: m => m.values.kick / BASE().values.kick * DASH_L0,
  time: m => m.fillTime / m.fillTime0 * DASH_L0,
  fill: m => m.full * DASH_L0,
};
let base0 = null;
const BASE = () => base0 || (base0 = solve(B, scen('healthy')));
const DIR = (a, b, tol = 0.02) => b > a * (1 + tol) ? 'up' : b < a * (1 - tol) ? 'down' : 'same';
const TOL = { pla: 0.02, fill: 0.02, lvef: 0.02, kick: 0.02, time: 0.02 };
const WORDS = {
  pla: { up: '↑ climbs', down: '↓ falls' },
  fill: { up: '↑ fills more', down: '↓ fills less', again: '↑ full again' },
  lvef: { up: '↑ rises', down: '↓ falls', same: 'holds' },
  kick: { up: '↑ larger share', down: '↓ smaller share', lost: '↓ lost' },
  time: { up: '↑ longer', down: '↓ shorter' },
};
/** m: the model now; ref: the stiff ventricle alone (a diamond) or null; from: what the words compare with; op: how far the
 *  words show; named: the rows whose change is named in words (default all); keep: named rows whose words still compare
 *  with a healthy heart (a change made in an earlier phase). */
function dashboard(m, { ref = null, from = BASE(), op = 1, named = null, keep = [] } = {}) {
  const m0 = BASE(), spec = [['pla', 'filling pressure', 40], ['fill', 'how full it gets', 116], ['lvef', 'share ejected', 170], ['kick', 'atrial kick', 224], ['time', 'time to fill', 278]];
  const val = (mm, k) => k === 'time' ? mm.fillTime : k === 'fill' ? mm.full : mm.values[k];
  const list = spec.map(([k, label, y]) => {
    const fr = keep.includes(k) ? m0 : from, d = DIR(val(fr, k), val(m, k), TOL[k]), len = dashLen[k](m);
    let word = k === 'kick' && m.values.kick < 0.5 ? WORDS.kick.lost : d === 'same' ? (k === 'lvef' && named ? WORDS.lvef.same : null) : WORDS[k][d];
    if (k === 'fill' && d === 'up' && val(m, k) > 0.99) word = WORDS.fill.again;
    if (named && !named.includes(k)) word = null;
    return { y, label, len, ghost: dashLen[k](m0), ref: ref ? dashLen[k](ref) : null, from: dashLen[k](fr), word, op, wordCls: word === WORDS.lvef.same ? 'sm b' : 'sm b blue', flood: k === 'pla' ? pLen(B.floodAt) : null, over: len > 270, part: k === 'pla' ? 'pressure' : null };
  });
  let b = alveolus({ x: 96, y: 150, r: 54, fluid: m.flood * 0.85, key: 'dash' }).svg;
  b += text(96, 70, 'the lungs', 'sm b');
  b += text(96, 244, 'an air sac', 'xs muted') + text(96, 266, 'in the lung', 'xs muted');
  const fl0 = from.flood, fl = m.flood, lw = fl > fl0 + 0.04 ? (fl > 0.4 ? 'the lungs flood' : 'fluid seeps in') : fl < fl0 - 0.04 && fl < 0.02 ? 'the lungs clear' : null;
  if (lw) b += `<g ${fade(op)}>${text(96, 304, lw, 'sm b blue')}</g>`;
  b += rows(list);
  b += text(16, 344, 'dashed: a healthy heart', 'xs muted', 'start');
  if (ref) b += `<path d="M250 336 L256 342 L250 348 L244 342 Z" fill="${INK}"/>` + text(264, 348, 'the stiff ventricle alone', 'xs muted', 'start');
  return b;
}
const DASH_H = 358;
const cmpRow = (a, b, up, down, same, tol = 0.02) => { const d = DIR(a, b, tol); return [d, d === 'up' ? up : d === 'down' ? down : same]; };
function compareRows(m, m0 = BASE()) {
  return [
    ['Filling pressure', ...cmpRow(m0.values.pla, m.values.pla, 'higher', 'lower', 'normal')],
    ['How full it gets', ...cmpRow(m0.full, m.full, 'fuller', 'less full', 'as full')],
    ['Ejection fraction', ...cmpRow(m0.values.lvef, m.values.lvef, 'higher', 'lower', 'about the same')],
    ['Atrial kick', ...(m.values.kick < 0.5 ? ['down', 'lost'] : cmpRow(m0.values.kick, m.values.kick, 'a larger share', 'a smaller share', 'the usual share'))],
    ['Filling time', ...cmpRow(m0.fillTime, m.fillTime, 'longer', 'shorter', 'the same')],
    ['Lungs', m.flood > 0.01 ? 'up' : 'same', m.flood > 0.4 ? 'flooding' : m.flood > 0.01 ? 'fluid seeping in' : 'dry'],
  ];
}
const describe = m => compareRows(m).map(([k, , w]) => `${k.toLowerCase()} ${w}`).join('; ');
// later: the change runs in three phases. The wall stiffens; then the change acts at once, with the filling pressure
// held where it was, so the ventricle simply fills less; then, later, if the pressure behind it rises until the
// ventricle fills again (as when the body holds on to fluid), the filling pressure climbs. The model gives that
// pressure, not the amount of fluid.
const CHANGES = {
  stiff: { to: 'stiff', named: ['pla', 'lvef', 'kick'], stages: [[0, 'healthy'], [0.08, 'the wall stiffens']], what: 'The wall stiffens' },
  nokick: { from: 'stiff', to: 'nokick', later: true, now: ['fill', 'lvef', 'kick'], then: ['pla', 'fill', 'lvef', 'kick'], keep: ['kick'],
    stages: [[0, 'the wall stiffens'], [0.33, 'at once: the kick is lost'], [0.63, 'later, if fluid is held']],
    what: 'The wall stiffens, then the atrium stops squeezing: at once, at the same filling pressure, the ventricle fills less; later, if the body holds on to fluid until it fills again (an illustrative assumption), the filling pressure climbs' },
  fast: { from: 'stiff', to: 'fast', later: true, now: ['fill', 'lvef', 'time'], then: ['pla', 'fill', 'lvef', 'time'], keep: ['time'],
    stages: [[0, 'the wall stiffens'], [0.33, 'at once: the rate rises'], [0.63, 'later, if fluid is held']],
    what: 'The wall stiffens, then the heart rate rises: at once, at the same filling pressure, the ventricle fills less; later, if the body holds on to fluid until it fills again (an illustrative assumption), the filling pressure climbs' },
  sglt2: { from: 'stiff', to: 'sglt2', named: ['pla', 'fill', 'lvef'], stages: [[0, 'the wall stiffens'], [0.46, 'the drug acts']], what: 'The wall stiffens, then an SGLT2 inhibitor sheds some salt and water' },
  mra: { from: 'stiff', to: 'mra', named: ['pla', 'fill', 'lvef'], stages: [[0, 'the wall stiffens'], [0.46, 'the drug acts']], what: 'The wall stiffens, then a mineralocorticoid receptor antagonist sheds some salt and water' },
};
function changeScene(kind) {
  const c = CHANGES[kind];
  return {
    duration: c.later ? 7200 : c.from ? 5200 : 3800,
    stages: c.stages,
    render(t) {
      if (!B) return noModel();
      const H = scen('healthy'), T = scen(c.to);
      let s, ref = null, from = BASE(), op, named = c.named || null, keep = [];
      if (!c.from) { s = mix(H, T, ease.inOut(span(t, 0.08, 0.8))); op = span(t, 0.6, 0.85); }
      else if (c.later) {
        const F = scen(c.from), pF = solve(B, F).values.pla, pT = solve(B, T).values.pla;
        const e1 = ease.inOut(span(t, 0.03, 0.28)), e2 = ease.inOut(span(t, 0.36, 0.56)), e3 = ease.inOut(span(t, 0.66, 0.9));
        if (e3 >= 1) s = T;
        else if (e3 > 0) s = { ...T, fixPla: lerp(pF, pT, e3) };
        else if (e2 > 0) s = { ...mix(F, T, e2), fixPla: pF };
        else s = mix(H, F, e1);
        if (t >= 0.33) ref = solve(B, F);
        if (t < 0.63) { from = ref || BASE(); named = c.now; op = span(t, 0.46, 0.56); }
        else { from = solve(B, { ...T, fixPla: pF }); named = c.then; keep = c.keep; op = span(t, 0.8, 0.92); }
      } else {
        const F = scen(c.from), e1 = ease.inOut(span(t, 0.04, 0.4)), e2 = ease.inOut(span(t, 0.5, 0.9));
        s = e2 > 0 ? mix(F, T, e2) : mix(H, F, e1);
        if (t >= 0.46) { ref = solve(B, F); from = ref; }
        op = span(t, 0.72, 0.92);
      }
      const m = solve(B, s), fin = solve(B, T);
      const label = `${c.what}, drawn over dashed bars for a healthy heart. Left, an air sac in the lung; right, bars for the filling pressure against a red flood line, how full the ventricle gets, the share ejected, the atrial kick's share and the time to fill. At the end, compared with a healthy heart: ${describe(fin)}.`;
      return { svg: svg(label, dashboard(m, { ref, from, op, named, keep }), { h: DASH_H }), readout: readout(compareRows(m)) };
    },
  };
}

/* ---------- Scenes ---------- */
const noModel = () => svg('The teaching model could not load, so this picture cannot be drawn.', text(240, 60, 'The model did not load. Reload the page.', 'sm b'), { h: 100 });
const guard = fn => (...a) => (B ? fn(...a) : noModel());
const still = (label, draw, h) => guard(() => svg(label, draw(), { h }));
const moving = (o, label, draw, h) => ({ ...o, render: guard(t => { const r = draw(t); return typeof r === 'string' ? svg(label, r, { h }) : { svg: svg(label, r.b, { h }), stage: r.stage }; }) });

const scenes = {
  heart: still('The left side of the heart, cut open. The thick-walled left ventricle, its tip pointing down and to the right, opens at its top through the aortic valve into the aorta, which rises and arches over. Veins from the lungs bring blood to the left atrium above the ventricle, and the open mitral valve lets it into the ventricle. Labels name the aorta, the left atrium, the mitral valve and the left ventricle.', heartStill, HEART_H),
  beat: moving({ duration: 3600, loop: true, rest: 0.2 }, 'The left ventricle squeezes: its cavity narrows, the aortic valve swings open and blood streams up into the aorta. Then it relaxes: the aortic valve shuts, the mitral valve opens and the ventricle refills from the left atrium.', beatPicture, HEART_H),
  ef: moving({ duration: 3600, stages: [[0, 'full'], [0.3, 'the squeeze']] }, 'The left ventricle, full, squeezes once and pushes blood into the aorta. A bar at the left stands for the full ventricle: the top three fifths, bracketed in blue as the stroke volume, drains away as the ventricle empties, and the bottom two fifths stay behind. Words name the ejection fraction: about three fifths.', efPicture, 380),
  filling: moving({ duration: 4000 }, 'A graph of blood taken into a healthy ventricle against time in diastole. After the mitral valve opens, the green curve rises steeply at first, the fast early filling, drawn thicker, and then flattens as the ventricle nears full on its own.', t => fillingPicture(t, false), 360),
  kick: moving({ duration: 4400 }, 'The same graph of filling through diastole. Blood flows in fast and then more slowly, in green; at the end a final amber rise, the atrial kick, adds the last fifth.', t => fillingPicture(t, true), 360),
  time: moving({ duration: 4200, stages: [[0, 'a resting rate'], [0.15, 'the rate rises']] }, 'One beat drawn as a bar: the squeeze, systole, then the filling time, diastole, in green, over dashed outlines of a beat at a resting rate. As the rate rises the whole bar shortens, the squeeze only a little and diastole much more; a blue arrow and words say the filling time shrinks the most.', timePicture, 340),
  compliance: moving({ duration: 3800 }, 'A graph of pressure inside a healthy ventricle against the volume in it: the filling curve. A dot climbs along it as the ventricle fills up to a dashed line marking full, and the curve stays low: a stretchy wall fills at a low pressure.', compliancePicture, 360),
  stiffwall: moving({ duration: 3800 }, 'The left heart, drawn over dashed outlines of a healthy one. The left ventricle\'s wall thickens outward all round and the left atrium above it enlarges; blue arrows and words name the thickening wall and the enlarging atrium.', stiffWallPicture, HEART_H + 4),
  stiffcurve: moving({ duration: 3800 }, 'The filling curve of a healthy ventricle, dashed, and the live curve, which steepens as the wall stiffens. At the same full volume the live dot sits far higher than the healthy one; a blue arrow and words say: same volume, far more pressure.', stiffCurvePicture, 360),
  lungs: moving({ duration: 4200 }, 'An air sac in the lung, and a bar for the pressure in the left atrium beside a dashed healthy bar and a red flood line. As the pressure climbs past the flood line, blue arrows push fluid into the air sac and a fluid level rises in it.', lungsPicture, 372),
  short: moving({ duration: 5200, stages: [[0, 'the wall stiffens'], [0.5, 'the pressure climbs']] }, 'The left heart, its ventricle wall thickening, beside two bars against dashed healthy bars. First the wall stiffens at a healthy filling pressure: the ventricle fills short and the bar for how full it gets falls. Then the filling pressure climbs past a red flood line, and only then does the ventricle fill back to full.', shortPicture, HEART_H),
  preserved: moving({ duration: 3600, loop: true, rest: 0.2 }, 'A thick-walled, stiff left ventricle with an enlarged atrium beats: it squeezes and empties as usual, then fills. Two bars at the left: the share ejected matches the dashed healthy bar, while the filling pressure runs far above its dashed healthy bar.', preservedPicture, HEART_H),
  stiff: changeScene('stiff'),
  nokick: changeScene('nokick'),
  fast: changeScene('fast'),
  sglt2: changeScene('sglt2'),
  mra: changeScene('mra'),
};

/* ---------- Explore freely ---------- */
const ui = () => ({ stiff: $('#stiff'), atrial: $('#atrial'), hr: $('#hr'), drug: $('#drug') });
const settingsNow = () => { const u = ui(); return { stiff: +u.stiff.value / 100, atrial: u.atrial.checked ? 1 : 0, hr: +u.hr.value, drug: u.drug.value }; };
const model = () => solve(B, settingsNow());
const unitOf = id => cv?.values.find(v => v.id === id)?.unit || '';
// the units of the model's own pressures, volumes and times (no reference row carries them)
let MU = { pressure: '', volume: '', time: '' };
function renderExplore() {
  if (!B) return;
  const u = ui(), m = model();
  $('#explore-visual').innerHTML = svg(`The teaching model now, drawn over dashed bars for a healthy heart: ${describe(m)}.`, dashboard(m), { h: DASH_H });
  $('#stiff-out').textContent = +u.stiff.value ? `${u.stiff.value}% of fully stiff` : 'healthy';
  $('#hr-out').textContent = `${u.hr.value} ${unitOf('hr')}`;
  const v = m.values, r = (x, d) => x.toFixed(d);
  const list = [
    ['Filling pressure (left atrium)', `${r(v.pla, 1)} ${MU.pressure}`], ['Pressure in the ventricle at the end of filling', `${r(v.edp, 1)} ${MU.pressure}`],
    ['Ejection fraction', `${r(v.lvef, 0)}%`], ['Atrial kick', `${r(v.kick, 0)}% of filling`], ['Filling time', `${r(m.fillTime, 2)} ${MU.time}`],
    ['Plasma potassium', `${r(v.k, 1)} ${unitOf('k')}`], ['Stroke volume', `${r(m.sv, 0)} ${MU.volume}`],
  ];
  let html = list.map(([k, x]) => `${esc(k)}: ${esc(x)}`).join(' · ') + '.';
  html += v.pla > B.floodAt ? ' The filling pressure is above the model\'s flood line, so fluid seeps into the air sacs.' : ' The filling pressure is below the model\'s flood line, so the air sacs stay dry.';
  // what the chosen drug actually does here: compare with the same settings and no drug
  const nd = u.drug.value === 'none' ? m : solve(B, { ...settingsNow(), drug: 'none' }), lowered = nd.values.pla - v.pla > 0.05;
  if (u.drug.value === 'none') html += ' These are the model\'s settled numbers: the filling pressure it takes to fill the ventricle fully, assuming the body has held on to the fluid that takes.';
  else if (lowered) html += ` The drug takes away part of the extra filling pressure (from ${r(nd.values.pla, 1)} to ${r(v.pla, 1)} ${MU.pressure} here), so the stiff ventricle fills less than fully; it still ejects the same share of what it holds, so its ejection fraction holds while its stroke volume is a little smaller.`;
  else html += ' Here the filling pressure is already at a healthy level, so the drug has no extra pressure to take away: the filling pressure and how full the ventricle gets stay the same.';
  // a mineralocorticoid receptor antagonist also moves the model's potassium, whatever the pressure does
  if (v.k - nd.values.k > 0.05) html += ` Separately, the model's plasma potassium rises from ${r(nd.values.k, 1)} to ${r(v.k, 1)} ${unitOf('k')} on the mineralocorticoid receptor antagonist (one illustrative amount; in people it varies).`;
  html += ' At the first moment of a change the pressure would not yet have moved, and the ventricle would simply fill less. The model does not track blood volume.';
  if (!u.atrial.checked) html += ' The model removes the atrial kick only; it does not draw the irregular rhythm of atrial fibrillation.';
  $('#model-results').innerHTML = html;
}
function applySettings(s, id) {
  const u = ui();
  u.stiff.value = Math.round(s.stiff * 100); u.atrial.checked = !!s.atrial; u.hr.value = s.hr; u.drug.value = s.drug;
  selectedState = id;
  update();
}
function wireExplore() {
  const u = ui();
  for (const el of [u.stiff, u.hr]) el.addEventListener('input', () => { syncState(); update(); });
  for (const el of [u.atrial, u.drug]) el.addEventListener('change', () => { syncState(); update(); });
  $('#reset').addEventListener('click', () => applySettings(scen('healthy'), 'healthy'));
}

/* ---------- Clinical values ---------- */
// A cited source, named in words and linked to its entry in the list (the kit's nameSources handles the click).
const srcEntry = id => `source-${id.replace(/[^\w-]/g, '-')}`;
const citeLink = id => cv?.sources?.[id] ? `<a class="lx-cite" href="#${srcEntry(id)}" data-cite="${esc(id)}">${esc(sourceName(cv.sources[id]))}</a>` : '';
const DIRECTION = { up: '↑ Expected to rise', down: '↓ Expected to fall', none: '↔ Expected to stay the same', variable: '↕ Varies' };
const fmtV = (v, x) => x.toFixed(v.decimals ?? 0);
const posOf = v => { const [lo, hi] = v.scale; return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
function statusFor(v, x) {
  const shown = +fmtV(v, x);
  if (v.low != null && v.high != null) return shown < v.low ? 'below the typical range' : shown > v.high ? 'above the typical range' : 'inside the typical range';
  const rel = (x - v.typical) / v.typical;
  return Math.abs(rel) < 0.03 ? 'close to the typical value' : rel > 0 ? 'above the typical value' : 'below the typical value';
}
let selectedState = 'healthy';
// Which named scenario the settings match, if any.
function scenarioFor(s) {
  for (const id of Object.keys(SC)) {
    if (id === 'about') continue;
    const t = scen(id);
    if (Math.abs(t.stiff - s.stiff) < 0.004 && Math.abs(t.atrial - s.atrial) < 0.004 && Math.abs(t.hr - s.hr) < 0.5 && t.drug === s.drug) return id;
  }
  return null;
}
function syncState() {
  const sc = scenarioFor(settingsNow()), st = cv?.states.find(x => x.scenario === sc);
  selectedState = st ? st.id : 'custom';
}
function buildClinical() {
  $('#disclaimer').textContent = cv.disclaimer;
  const sel = $('#clinical-state');
  sel.innerHTML = cv.states.map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('') + '<option value="custom" disabled>Custom settings (set in Explore freely)</option>';
  sel.addEventListener('change', e => { const st = cv.states.find(s => s.id === e.target.value); if (st) applySettings(scen(st.scenario), st.id); });
  $('#clinical-stiff').addEventListener('input', e => { ui().stiff.value = e.target.value; syncState(); update(); });
  $('#clinical-reset').addEventListener('click', () => applySettings(scen('healthy'), 'healthy'));
  for (const v of cv.values) {
    const pos = posOf(v), both = v.low != null && v.high != null;
    const row = document.createElement('div');
    row.className = 'value-row'; row.dataset.cv = v.id;
    const left = document.createElement('div');
    left.innerHTML = '<h3></h3><div class="reading"></div><div class="status"></div><div class="direction"></div>';
    left.querySelector('h3').textContent = v.label;
    const right = document.createElement('div');
    const band = both ? `<rect class="band" x="${pos(v.low)}" y="12" width="${f(pos(v.high) - pos(v.low))}" height="22"/><path class="limit" d="M${pos(v.low)} 6 V40 M${pos(v.high)} 6 V40"/>` : `<path class="typical" d="M${pos(v.typical)} 8 V38"/>`;
    right.innerHTML = `<svg class="gauge" viewBox="0 0 400 46" role="img"><path class="track" d="M20 23 H380"/>${band}<line class="marker" x1="20" x2="20" y1="4" y2="42"/></svg><div class="key"></div>`;
    right.querySelector('svg').setAttribute('aria-label', `${v.label}: ${both ? 'the cited range as a shaded band' : 'the cited typical value as a tick'}, and a blue marker for the teaching model`);
    const [lo, hi] = v.scale;
    right.querySelector('.key').textContent = `${both ? `Cited range ${v.display} ${v.unit} (shaded)` : `Cited typical value ${v.display} ${v.unit} (tick; no range given)`} · bar runs ${fmtV(v, lo)} to ${fmtV(v, hi)} · blue line: model`;
    const cite = document.createElement('div');
    cite.className = 'citation';
    cite.innerHTML = `${v.excerpt ? `"${esc(v.excerpt)}" ` : ''}${esc(v.where)}, in ${citeLink(v.source)}${v.note ? ' · ' + esc(v.note) : ''}`;
    row.append(left, right, cite);
    $('#value-rows').append(row);
  }
  // The source list opens each entry with the source's readable name (the kit's sourceName); the page never shows an id.
  for (const [id, citation] of Object.entries(cv.sources)) {
    const li = document.createElement('li'), b = document.createElement('b');
    li.dataset.source = id; li.id = srcEntry(id); li.tabIndex = -1;
    b.textContent = `${sourceName(citation)}. `;
    li.append(b, citation);
    $('#sources').append(li);
  }
  const note = document.createElement('p');
  note.className = 'model-note';
  note.textContent = cv.statesNote;
  $('#state-summary').after(note);
  $$('#clinical select, #clinical input, #clinical button').forEach(el => { el.disabled = false; });
}
function renderClinical() {
  if (!cv || !B) return;
  const m = model(), u = ui();
  $('#clinical-visual').innerHTML = svg(`The teaching model now, drawn over dashed bars for a healthy heart: ${describe(m)}.`, dashboard(m), { h: DASH_H });
  $('#clinical-stiff').value = u.stiff.value;
  $('#clinical-stiff-label').textContent = +u.stiff.value ? `${u.stiff.value}% of fully stiff` : 'healthy';
  const st = cv.states.find(s => s.id === selectedState), sc = scenarioFor(settingsNow());
  $('#clinical-state').value = st ? st.id : 'custom';
  $('#state-summary').textContent = st ? `${st.label}. ${st.summary}` : `Custom settings${sc ? ` (the lesson's "${SC[sc].label}")` : ''}: no cited state matches, so no directions are shown; the markers show the model.`;
  $('#state-evidence').innerHTML = st ? (st.evidence || []).map(q => `<p>"${esc(q.excerpt)}" <span>${esc(q.where)}, in ${citeLink(q.source)}</span></p>`).join('')
    + `<p>${esc(st.where)}, in ${citeLink(st.source)}</p>` + (st.basis ? `<p>${esc(st.basis)}</p>` : '') + (st.contextNote ? `<p>${esc(st.contextNote)}</p>` : '') + (st.unstatedNote ? `<p>${esc(st.unstatedNote)}</p>` : '')
    : '<p>Custom settings: no cited state matches, so no directions are shown.</p>';
  // cited findings that have no reference row here (left ventricular mass)
  const fl = $('#state-findings'), finds = st?.findings || [];
  fl.hidden = !finds.length;
  fl.innerHTML = finds.map(x => `<li><b>Cited finding: ${esc(x.label)}, ${esc({ up: '↑ increases', down: '↓ decreases' }[x.direction] || x.direction)}.</b> "${esc(x.excerpt)}" <span>${esc(x.where)}, in ${citeLink(x.source)}</span>${x.note ? ` ${esc(x.note)}` : ''}</li>`).join('');
  // rows with a cited direction for this state come first
  const covered = v => !!st?.shifts?.[v.id], box = $('#value-rows');
  for (const v of [...cv.values.filter(covered), ...cv.values.filter(v => !covered(v))]) {
    const row = document.querySelector(`[data-cv="${v.id}"]`);
    if (!row) continue;
    box.append(row);
    const x = m.values[v.modelKey];
    row.querySelector('.reading').textContent = `${fmtV(v, x)} ${v.unit}`;
    row.querySelector('.status').textContent = `Model: ${statusFor(v, x)}`;
    const mk = row.querySelector('.marker'), px = posOf(v)(x);
    mk.setAttribute('x1', px); mk.setAttribute('x2', px);
    const dir = row.querySelector('.direction'), d = st?.shifts?.[v.id], note = st?.shiftNotes?.[v.id];
    dir.textContent = !st ? '' : d ? `${DIRECTION[d]}${note ? `, ${note}` : ''} (cited; compared with ${st.compareLabel || 'a healthy heart'})`
      : st.reference ? 'The reference state: no change to show' : 'Not covered by this state\'s cited passages: no direction claimed';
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
    for (const k of ['edv', 'esv', 'hr', 'systole', 'tauNormal', 'tauStiff', 'atrialDur', 'kick', 'kickStiff', 'pla', 'plaStiff', 'floodAt', 'floodSpan', 'lungsTo', 'k', 'kMra']) if (typeof data.modelBaseline?.[k] !== 'number') throw new Error(`no ${k}`);
    const sc = data.modelBaseline.scales;
    if (!sc || !['bar', 'curve', 'gauge'].every(k => typeof sc[k] === 'number' && sc[k] > 0)) throw new Error('no picture pressure scales');
    const mu = data.modelBaseline.units;
    if (!mu || !['pressure', 'volume', 'time'].every(k => typeof mu[k] === 'string' && mu[k])) throw new Error('no model units');
    const hrc = data.modelBaseline.controls?.hr;
    if (!hrc || !['min', 'max', 'step'].every(k => typeof hrc[k] === 'number')) throw new Error('no heart-rate control settings');
    cv = data;
    B = cv.modelBaseline;
    MU = { ...B.units };
    SC = B.scenarios || {};
    // the heart-rate slider's range and its resting setting come from the data file
    Object.assign($('#hr'), { min: hrc.min, max: hrc.max, step: hrc.step });
    $('#hr').value = B.hr;
    buildClinical();
    nameSources($('#clinical'), $('#explore'));
  } catch (err) {
    cv = null; B = null;
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = `The reference file did not load (${err.message}). Reload the page to try again; the pictures and Explore freely need the model's settings from it.`;
    return;
  }
  wireExplore();
  applySettings(scen('healthy'), 'healthy');
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
