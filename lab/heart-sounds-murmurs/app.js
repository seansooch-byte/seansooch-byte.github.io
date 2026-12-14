// Lesson 41: Heart sounds and murmurs. The kit (/lab/kit/kit.js) runs the page; this file holds the
// pictures, drawn with the shared art library (/lab/kit/art/), and the Clinical values and Explore freely tabs.
//
// Expected behaviour (a single lesson has no test runner: lab-check and lab-walk are its tests):
//   - Every picture is 480 wide and at most 420 tall, set in the kit's text classes, with no two labels
//     overlapping at any moment.
//   - The heart pictures (steps 1 to 3) are the shared four-chamber section, its valves opening and shutting.
//   - Every sound trace comes from model.js: S1 and S2 as ink bursts, a murmur as an amber band whose height
//     is the model's loudness at each moment. A change is drawn over a dashed grey ghost of the trace
//     before it, and named in blue words with a blue arrow.
//   - The valve pictures (steps 5, 10 to 12) open by the model's own opening; swirls appear as the model's
//     murmur from that valve grows.
//   - No reference number lives in this file. The beat's timing comes from clinical-values.json; if it
//     cannot load, the pictures say so instead of drawing.
import { lesson } from '/lab/kit/kit.js';
import { svg, text, f, clamp, lerp, ease, span, readout, esc } from '/lab/kit/draw.js';
import { P, mix, artGhost, arrowFixed, leader, textWidth } from '/lab/kit/art/core.js';
import { heartSection, heartExterior } from '/lab/kit/art/heart.js';
import { LOUDEST, NORMAL, anchorsFrom, solve, timing, opening } from './model.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const INK = P.ui.ink, BLUE = P.ui.blue, AMBER = P.ui.amber, GHOST = P.ui.ghost, WHITE = P.ui.white;

let cv = null, A = null, NORM = null, SCEN = {};
const errorPic = () => svg('The picture could not be drawn, because the lesson\'s data file did not load.', text(240, 54, 'The lesson data did not load.', 'sm b') + text(240, 84, 'Reload the page to try again.', 'xs muted'), { h: 110 });
const need = fn => (...a) => (A ? fn(...a) : errorPic());
const hash = i => { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };
const pathOf = pts => 'M' + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L');
const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;

/* ---------- The model: one beat, sampled across the trace's window ---------- */
const N_SAMPLES = 220;
// The window: a little before S1, the whole beat, and the next S1.
function beat(set = {}) {
  const s = { ...NORMAL, hr: A.hr, ...set };
  const tm = timing(A, s.hr), tA = -0.05, tB = tm.T + 0.17;
  return { ...solve(A, s, { t0: tA, t1: tB, dt: (tB - tA) / N_SAMPLES }), tA, tB };
}
function burstAt(t, tm) {
  const one = (t0, d) => (t > t0 && t < t0 + d ? Math.pow(Math.sin(Math.PI * (t - t0) / d), 0.8) : 0);
  return Math.max(one(0, A.s1Dur), one(tm.sys, A.s2Dur), one(tm.T, A.s1Dur));
}
const scen = id => ({ ...NORMAL, hr: A.hr, ...(SCEN[id]?.settings || {}) });
// Settings between a (t = 0) and b (t = 1).
function between(a, b, e) {
  const o = { ...a };
  for (const k of ['severity', 'flow', 'preload', 'afterload', 'breath', 'hr']) o[k] = lerp(a[k], b[k], e);
  return o;
}

/* ---------- The sound trace ---------- */
const MAXM = 1.15;
// r: a beat. base: the trace's centre line; amp: the height of S1. ghost: a beat drawn dashed underneath.
function trace(r, { x0 = 16, x1 = 464, base, amp, ghost = null, part = 'murmur', labels = true, hi = null, play = null, brackets = false }) {
  const X = t => x0 + (t - r.tA) / (r.tB - r.tA) * (x1 - x0), tm = r.tm;
  let s = '';
  if (ghost) {
    const pts = ghost.samples.filter(([t]) => t >= r.tA && t <= r.tB).map(([t, m]) => [X(t), Math.min(MAXM, Math.max(m, burstAt(t, ghost.tm)))]);
    const up = pts.map(([x, e]) => [x, base - amp * e]), lo = pts.map(([x, e]) => [x, base + amp * e]).reverse();
    s += `<path data-ghost="normal" d="${pathOf(up)} L${pathOf(lo).slice(1)} Z" fill="none" stroke="${GHOST}" stroke-width="2" stroke-dasharray="6 5" stroke-linejoin="round"/>`;
  }
  s += `<path data-part="trace" d="M${f(x0)} ${f(base)} H${f(x1)}" stroke="${INK}" stroke-width="1.25" fill="none"/>`;
  // the murmur, drawn over the heart sounds and only where it can be heard
  let mur = '';
  const runs = [];
  r.samples.forEach(([, m], i) => {
    if (m <= 0.004) return;
    const last = runs[runs.length - 1];
    if (last && last[1] >= i - 2) last[1] = i; else runs.push([i, i]);
  });
  const h = m => amp * Math.min(MAXM, m);
  for (const [i0, i1] of runs) {
    const seg = r.samples.slice(Math.max(0, i0 - 1), Math.min(r.samples.length, i1 + 2)), k0 = Math.max(0, i0 - 1);
    const up = seg.map(([t, m]) => [X(t), base - h(m)]), lo = seg.map(([t, m]) => [X(t), base + h(m)]).reverse();
    const zig = seg.map(([t, m], j) => [X(t), base + ((k0 + j) % 2 ? 1 : -1) * h(m) * (0.55 + 0.45 * hash(k0 + j))]);
    mur += `<path d="${pathOf(up)} L${pathOf(lo).slice(1)} Z" fill="${AMBER}" fill-opacity=".2"/><path d="${pathOf(zig)}" fill="none" stroke="${AMBER}" stroke-width="1.4" stroke-linejoin="round"/>`;
  }
  // the heart sounds: a short burst of vibration each, S2 shorter and finer than S1
  for (const [name, t0, d, step, seed] of [['s1', 0, A.s1Dur, 2.1, 0], ['s2', tm.sys, A.s2Dur, 1.6, 50], ['s1', tm.T, A.s1Dur, 2.1, 100]]) {
    const xa = X(t0), xb = X(t0 + d), n = Math.max(4, Math.round((xb - xa) / step)), pts = [];
    for (let i = 0; i <= n; i++) { const u = i / n; pts.push([lerp(xa, xb, u), base + (i % 2 ? 1 : -1) * amp * Math.pow(Math.sin(Math.PI * u), 0.8) * (0.5 + 0.5 * hash(i + seed))]); }
    const dim = hi && hi !== name;
    s += `<g data-part="${name} trace"><path d="${pathOf(pts)}" fill="none" stroke="${dim ? GHOST : INK}" stroke-width="1.7" stroke-linejoin="round"/></g>`;
    if (labels) s += text((xa + xb) / 2, base - amp - 8, name.toUpperCase(), `sm b${dim ? ' muted' : ''}`);
  }
  if (mur) s += `<g data-part="${part}">${mur}</g>`;
  if (brackets) {
    const y = base + amp + 12;
    const br = (a, b, word, name) => `<g data-part="${name}"><path d="M${f(a)} ${f(y - 6)} V${f(y)} H${f(b)} V${f(y - 6)}" fill="none" stroke="${INK}" stroke-width="1.5"/>${text((a + b) / 2, y + 24, word, 'xs b')}</g>`;
    s += br(X(0), X(tm.sys) - 3, 'systole', 'systole') + br(X(tm.sys) + 3, X(tm.T), 'diastole', 'diastole');
  }
  if (play != null && play >= r.tA && play <= r.tB) s += `<path d="M${f(X(play))} ${f(base - amp - 2)} V${f(base + amp + 2)}" stroke="${BLUE}" stroke-width="2"/>`;
  return s;
}
// A blue arrow at the ghost's loudest moment, from its height to the live trace's height.
function peakArrow(r, g, base, amp, x0 = 16, x1 = 464) {
  let k = 0;
  g.samples.forEach((p, i) => { if (p[1] > g.samples[k][1]) k = i; });
  const [tp, gm] = g.samples[k], lm = r.samples[k]?.[1] ?? 0;
  if (Math.abs(gm - lm) * amp < 9) return '';
  const x = x0 + (tp - r.tA) / (r.tB - r.tA) * (x1 - x0);
  return arrowFixed([x, base - amp * Math.min(MAXM, gm) - 3], [x, base - amp * Math.min(MAXM, lm) - 3], { col: BLUE, w: 3, head: { l: 9, w: 5.5 } });
}
// A trace with its S labels above and a row of words under it. Returns the markup and where it ends.
function block(r, { y, amp = 30, ghost = null, part = 'murmur', title = '', words = '', wordsCls = 'sm b blue', wordsOp = 1, arrow = false, wordsAt = 'end' }) {
  const base = y + 26 + amp, ty = base + amp + 26;
  let s = trace(r, { base, amp, ghost, part });
  if (arrow && ghost) s += `<g ${fade(wordsOp)}>${peakArrow(r, ghost, base, amp)}</g>`;
  if (title) s += text(16, ty, title, 'xs b', 'start');
  if (words) s += `<g ${fade(wordsOp)}>${wordsAt === 'middle' ? text(240, ty, words, wordsCls) : text(464, ty, words, wordsCls, 'end')}</g>`;
  return { s, base, bottom: ty + 8 };
}

/* ---------- Steps 1 to 3: the heart and its valves ---------- */
// The section's valve leaflets are small, so the valve parts are lifted out of the detail tier.
const EMPH = ['mitral', 'tricuspid'];
function valvesStill() {
  const h = heartSection({ x: 224, y: 34, s: 1, emphasis: EMPH });
  let b = h.svg;
  const lab = (words, y, at) => text(212, y, words, 'sm b', 'end') + leader([218, y - 6], at);
  b += lab('pulmonary valve', 112, h.at['pulmonary-valve']) + lab('aortic valve', 178, h.at['aortic-valve']) + lab('tricuspid valve', 252, h.at.tricuspid);
  b += text(464, 352, 'mitral valve', 'sm b', 'end') + leader([h.at.mitral[0], 334], h.at.mitral, { elbow: false });
  b += text(16, 24, 'the heart, cut open, seen from the front', 'xs muted', 'start');
  b += text(276, 404, "heart's right", 'xs muted') + text(410, 404, "heart's left", 'xs muted');
  return { s: b, h: 412 };
}
// One valve pair shutting while the trace's playhead crosses its sound. which: 's1' | 's2'.
function soundPicture(which, t) {
  const tm = NORM.tm, at0 = which === 's1' ? 0 : tm.sys;
  const tb = lerp(at0 - 0.06, at0 + 0.2, span(t, 0.12, 0.95));
  const k = clamp((tb - (at0 - 0.03)) / 0.03, 0, 1);             // 0 open .. 1 shut
  const valves = which === 's1' ? { tricuspid: 1 - k, mitral: 1 - k, aortic: 0, pulmonary: 0 } : { tricuspid: 0, mitral: 0, aortic: 1 - k, pulmonary: 1 - k };
  const squeeze = which === 's1' ? 0.55 * k : 0.55 * (1 - k);
  const h = heartSection({ x: 236, y: 6, s: 0.9, valves, squeeze, emphasis: EMPH });
  let b = h.svg;
  // the vibration after the valves shut: rings round each one
  const pts = which === 's1' ? [h.at.mitral, h.at.tricuspid] : [h.at['aortic-valve'], h.at['pulmonary-valve']];
  if (k >= 1) b += `<g data-part="${which}">${pts.map(([x, y]) => [9, 15, 21].map((r, i) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-opacity="${f(0.75 - i * 0.2)}"/>`).join('')).join('')}</g>`;
  const lab = (words, y, p) => text(224, y, words, 'sm b', 'end') + leader([230, y - 6], p);
  if (which === 's1') b += lab('mitral valve', 112, h.at.mitral) + lab('tricuspid valve', 190, h.at.tricuspid);
  else b += lab('pulmonary valve', 112, h.at['pulmonary-valve']) + lab('aortic valve', 172, h.at['aortic-valve']);
  const words = which === 's1' ? (k < 1 ? ['ventricles filling,', 'these valves open'] : ['ventricles squeeze:', 'valves pushed shut']) : (k < 1 ? ['ventricles squeezing,', 'these valves open'] : ['ventricles relax:', 'valves snap shut']);
  b += text(16, 30, words[0], 'xs b', 'start') + text(16, 54, words[1], 'xs b', 'start');
  b += trace(NORM, { base: 322, amp: 30, hi: which, play: tb });
  return b;
}

/* ---------- Step 4: one beat on a sound trace ---------- */
function beatPicture(t) {
  const tb = lerp(NORM.tA, NORM.tB, t), base = 176, amp = 56;
  let b = text(16, 26, 'one beat at rest, as a stethoscope picks it up', 'xs muted', 'start');
  b += trace(NORM, { base, amp, play: tb, brackets: true });
  const X = u => 16 + (u - NORM.tA) / (NORM.tB - NORM.tA) * 448, tm = NORM.tm;
  b += text(X(A.s1Dur / 2), base - amp - 32, 'lub', 'xs muted') + text(X(tm.sys + A.s2Dur / 2), base - amp - 32, 'dub', 'xs muted');
  b += text(X((tm.sys + A.s2Dur + tm.T) / 2), base - 16, 'pause', 'xs muted');
  return b;
}

/* ---------- Flowing blood: channels, streamlines and swirls ---------- */
const dashes = phase => `stroke-dasharray="9 11" stroke-dashoffset="${f(-phase * 40)}"`;
const lanePath = (d, phase, op = 1) => op > 0.01 ? `<path d="${d}" fill="none" stroke="${WHITE}" stroke-opacity="${f(0.8 * op)}" stroke-width="2.2" stroke-linecap="round" ${dashes(phase)}/>` : '';
function swirl(x, y, r, a) {
  const a1 = a + 5.2;
  return `<path d="M${f(x + r * Math.cos(a))} ${f(y + r * Math.sin(a))} A${f(r)} ${f(r)} 0 1 1 ${f(x + r * Math.cos(a1))} ${f(y + r * Math.sin(a1))}" fill="none" stroke="${WHITE}" stroke-opacity=".9" stroke-width="2.2" stroke-linecap="round"/>`;
}
// Swirl spots behind a narrowing, as offsets [dx, dy] from it; the first n are shown.
const SWIRLS = [[44, -12], [78, 14], [108, -18], [134, 8], [166, -8], [62, 24], [194, 16], [96, -2], [150, -24], [182, 26]];
function swirls(x, cy, dir, turb, phase, H, [xmin, xmax] = [24, 456]) {
  const n = Math.round(SWIRLS.length * clamp(turb, 0, 1)), r = 5 + 4 * turb;
  return SWIRLS.slice(0, n).map(([dx, dy], i) => [x + dir * dx, cy + clamp(dy, -H + r + 3, H - r - 3), i])
    .filter(([sx]) => sx - r > xmin && sx + r < xmax)
    .map(([sx, sy, i]) => swirl(sx, sy, r, phase * 2 * Math.PI * (i % 2 ? 1 : -1) + i)).join('');
}
function channel(x0, x1, cy, H, blood, wallMat) {
  const B = P[blood], W = P[wallMat];
  return `<rect x="${x0}" y="${f(cy - H)}" width="${x1 - x0}" height="${f(2 * H)}" fill="${B.base}"/>`
    + [cy - H - 9, cy + H].map(y => `<rect x="${x0}" y="${f(y)}" width="${x1 - x0}" height="9" fill="${W.base}" stroke="${W.line}" stroke-width="1.25"/>`).join('');
}

// Step 5: smooth flow above, flow through a narrow gap below.
function turbulencePicture(t) {
  const phase = t % 1, H = 30;
  let b = '';
  // smooth layers
  const cy1 = 96;
  b += channel(16, 464, cy1, H, 'oxy', 'artery');
  b += `<g data-part="laminar">${[-2, -1, 0, 1, 2].map(k => lanePath(`M20 ${cy1 + k * 11} H460`, phase)).join('')}</g>`;
  b += text(16, 36, 'smooth layers: silent', 'sm b', 'start');
  // a narrowing: the layers squeeze through, then break into swirls
  const cy2 = 262, nx = 180;
  b += channel(16, 464, cy2, H, 'oxy', 'artery');
  const lump = s => `<path d="M${nx - 40} ${f(cy2 - s * H)} C${nx - 16} ${f(cy2 - s * H)} ${nx - 10} ${f(cy2 - s * 9)} ${nx} ${f(cy2 - s * 9)} C${nx + 10} ${f(cy2 - s * 9)} ${nx + 16} ${f(cy2 - s * H)} ${nx + 40} ${f(cy2 - s * H)} Z" fill="${P.valve.base}" stroke="${P.valve.line}" stroke-width="1.4"/>`;
  b += [-2, -1, 0, 1, 2].map(k => lanePath(`M20 ${cy2 + k * 11} H${nx - 50} C${nx - 24} ${cy2 + k * 11} ${nx - 20} ${f(cy2 + k * 2.6)} ${nx} ${f(cy2 + k * 2.6)} L${nx + 34} ${f(cy2 + k * 2.6)}`, phase)).join('');
  b += lump(1) + lump(-1);
  b += `<g data-part="turbulent">${swirls(nx + 30, cy2, 1, 1, phase, H)}</g>`;
  b += text(16, 202, 'forced through a narrow gap: swirls', 'sm b', 'start');
  b += text(16, 336, 'heard as a murmur', 'sm b amber', 'start');
  // sound rings off the swirling stretch
  b += [12, 20, 28].map((r, i) => `<path d="M${f(300 - r)} ${f(cy2 + H + 14)} A${r} ${r} 0 0 0 ${f(300 + r)} ${f(cy2 + H + 14)}" fill="none" stroke="${AMBER}" stroke-width="1.8" stroke-opacity="${f(0.8 - i * 0.22)}"/>`).join('');
  return b;
}

/* ---------- Steps 6, 7, 9: murmurs on traces ---------- */
function timingStill() {
  const sys = beat(scen('stenosis')), dia = beat({ valve: 'aortic', lesion: 'regurgitation', severity: 0.65 });
  const a = block(sys, { y: 4, amp: 34, part: 'sysm', title: 'a systolic murmur: from S1 to S2' });
  const c = block(dia, { y: a.bottom + 10, amp: 34, part: 'diam', title: 'a diastolic murmur: from S2 to the next S1' });
  return { s: a.s + c.s, h: c.bottom };
}
function shapeStill() {
  const rows = [
    [beat(scen('stenosis')), 'diamond', 'crescendo-decrescendo', 'push builds, then fades'],
    [beat(scen('regurgitation')), 'plateau', 'holosystolic', 'push high all systole'],
    [beat({ valve: 'aortic', lesion: 'regurgitation', severity: 0.65 }), 'fade', 'decrescendo', 'push dwindles after S2'],
  ];
  let s = '', y = 2;
  for (const [r, part, name, why] of rows) {
    const bl = block(r, { y, amp: 26, part, title: name, words: why, wordsCls: 'xs muted' });
    s += bl.s; y = bl.bottom + 4;
  }
  return { s, h: y };
}
function describeStill() {
  const r = beat(scen('stenosis')), base = 108, amp = 52;
  let b = trace(r, { base, amp });
  const X = u => 16 + (u - r.tA) / (r.tB - r.tA) * 448, tm = r.tm;
  // timing: a bracket over systole; grade: a double arrow at the murmur's loudest moment
  const y = base + amp + 12;
  b += `<g data-part="timing"><path d="M${f(X(0))} ${f(y - 6)} V${f(y)} H${f(X(tm.sys) - 3)} V${f(y - 6)}" fill="none" stroke="${INK}" stroke-width="1.5"/></g>`;
  let k = 0;
  r.samples.forEach((p, i) => { if (p[1] > r.samples[k][1]) k = i; });
  const xp = X(r.samples[k][0]), top = base - amp * r.samples[k][1];
  b += `<g data-part="grade">${arrowFixed([xp, base - 2], [xp, top], { col: INK, w: 2, head: { l: 7, w: 4.5 } })}${arrowFixed([xp, top + 2], [xp, base], { col: INK, w: 2, head: { l: 7, w: 4.5 } })}</g>`;
  const card = (x, yy, head, value) => text(x, yy, head, 'xs muted', 'start') + text(x, yy + 24, value, 'sm b', 'start');
  b += card(16, 222, '1. timing', 'systolic') + card(250, 222, '2. shape', 'crescendo-decrescendo');
  b += card(16, 290, '3. loudest at', 'the aortic area') + card(250, 290, '4. grade', 'how loud it is');
  return { s: b, h: 330 };
}

/* ---------- Step 8: the chest and its four listening areas ---------- */
const RIB_Y = [80, 114, 148, 182, 216, 250, 284];
// A rib's height at x on the heart's left (the viewer's right), from the breastbone's edge out.
const ribY = (i, x) => { const u = clamp((x - 254) / 130, 0, 1); return RIB_Y[i] + 12 * u * (1 - u) + 34 * u * u; };
const mirrorX = x => 480 - x;
// A listening spot: midway between two ribs at x (the viewer's left uses the mirror image).
const spot = (i, x) => { const xr = x < 240 ? mirrorX(x) : x; return [x, (ribY(i, xr) + ribY(i + 1, xr)) / 2]; };
const AREA_AT = { aortic: spot(1, 214), pulmonary: spot(1, 266), tricuspid: spot(3, 264), mitral: spot(4, 320) };
function chestArt({ glow = [] } = {}) {
  const skin = mix(P.epidermis.hi, P.ui.panel, 0.25);
  let b = `<path d="M206 8 C206 30 200 42 178 50 C140 60 96 64 74 84 C60 98 58 130 66 170 C76 230 84 300 88 380 L392 380 C396 300 404 230 414 170 C422 130 420 98 406 84 C384 64 340 60 302 50 C280 42 274 30 274 8 Z" fill="${skin}" stroke="${P.epidermis.line}" stroke-width="1.75"/>`;
  // the heart lies behind the ribs: its apex at the mitral area
  b += `<g opacity=".55">${heartExterior({ x: 187.2, y: 72.6, s: 0.8, coronaries: false, sa: false }).svg}</g>`;
  const B = P.boneCortical;
  const rib = i => { const y = RIB_Y[i], d = `M254 ${y} Q320 ${y + 6} 384 ${y + 34}`, m = `M226 ${y} Q160 ${y + 6} 96 ${y + 34}`; return [d, m].map(dd => `<path d="${dd}" fill="none" stroke="${B.line}" stroke-opacity=".55" stroke-width="4.5" stroke-linecap="round"/><path d="${dd}" fill="none" stroke="${B.base}" stroke-width="2.6" stroke-linecap="round"/>`).join(''); };
  b += RIB_Y.map((_, i) => rib(i)).join('');
  b += `<path d="M226 66 H254 L251 296 L240 314 L229 296 Z" fill="${B.base}" stroke="${B.line}" stroke-width="1.5"/>`;
  b += ['M232 64 C200 56 170 68 118 60', 'M248 64 C280 56 310 68 362 60'].map(d => `<path d="${d}" fill="none" stroke="${B.line}" stroke-width="7.5" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${B.base}" stroke-width="5" stroke-linecap="round"/>`).join('');
  for (const [v, [x, y]] of Object.entries(AREA_AT)) {
    b += `<g data-part="area-${v}">${glow.includes(v) ? `<circle cx="${f(x)}" cy="${f(y)}" r="14" fill="none" stroke="${BLUE}" stroke-width="3.5"/>` : ''}<circle cx="${f(x)}" cy="${f(y)}" r="8" fill="${P.ui.paper}" stroke="${INK}" stroke-width="2"/><circle cx="${f(x)}" cy="${f(y)}" r="3" fill="${INK}"/></g>`;
  }
  return b;
}
function areasStill() {
  let b = chestArt();
  const A_ = AREA_AT;
  b += text(180, 122, 'aortic area', 'sm b', 'end') + leader([186, 116], [A_.aortic[0] - 8, A_.aortic[1]]);
  b += text(292, 120, 'pulmonary area', 'sm b', 'start') + leader([286, 114], [A_.pulmonary[0] + 8, A_.pulmonary[1]]);
  b += text(292, 196, 'tricuspid area', 'sm b', 'start') + leader([286, 190], [A_.tricuspid[0] + 8, A_.tricuspid[1]]);
  b += text(348, 278, 'mitral area', 'sm b', 'start') + leader([342, 272], [A_.mitral[0] + 6, A_.mitral[1] + 5]);
  b += text(180, 92, 'second rib', 'xs muted', 'end') + leader([186, 86], [mirrorX(282), ribY(1, 282)], { elbow: false });
  b += text(240, 336, 'breastbone', 'xs muted');
  return { s: b, h: 388 };
}

/* ---------- Steps 10 to 12: a valve, then the trace ---------- */
const VV = { x0: 40, x1: 440, vx: 240, cy: 88, H: 40 };
// mode 'open': blood flows forward through the valve (left to right) and gap is its opening (1 = normal);
// mode 'shut': the valve holds back the chamber on the right, and leak (0..1) leaves a gap between its leaflets.
function valveView({ blood = 'oxy', wall = 'artery', from, to, name, mode = 'open', gap = 1, thick = 0, leak = 0, turb = 0, flowK = 1, phase = 0, lanePart = '', swirlPart = '' }) {
  const { x0, x1, vx, cy, H } = VV, L = H - 1, open0 = 78 * Math.PI / 180, G0 = 2 * (H - L * Math.cos(open0));
  const tipOpen = g => { const th = Math.acos(clamp((H - g * G0 / 2) / L, -1, 1)); return [L * Math.sin(th), L * Math.cos(th)]; };
  const tipShut = lk => { const Le = L - (2 + 18 * lk) / 2, th = -8 * Math.PI / 180; return [Le * Math.sin(th), Le * Math.cos(th)]; };
  const tips = mode === 'open' ? tipOpen(gap) : tipShut(leak), ghostTips = mode === 'open' ? tipOpen(1) : tipShut(0);
  const tipAt = ([dx, dy], sgn) => [vx + dx, cy - sgn * (H - dy)];
  const leafD = (tp, sgn) => `M${vx} ${cy - sgn * H} L${pathOf([tipAt(tp, sgn)]).slice(1)}`;
  const w = 5 + 6 * thick;
  let b = channel(x0, x1, cy, H, blood, wall);
  const nL = mode === 'open' ? (flowK > 1.05 ? 7 : 5) : 0, lane = k => nL > 1 ? (k - (nL - 1) / 2) / ((nL - 1) / 2) : 0;
  if (mode === 'open') {
    const half = Math.max(3, (H - tips[1]) - w / 2 - 2), xt = vx + tips[0], sp = phase * Math.max(1, Math.round(flowK + 0.4));
    let up = '', down = '';
    for (let k = 0; k < nL; k++) {
      const yin = cy + lane(k) * (H - 9), yv = cy + lane(k) * half * 0.8;
      up += lanePath(`M${x0 + 4} ${f(yin)} H${vx - 70} C${vx - 32} ${f(yin)} ${vx - 26} ${f(yv)} ${vx} ${f(yv)} L${f(xt + 26)} ${f(yv)}`, sp);
      down += lanePath(`M${f(xt + 26)} ${f(yv)} C${f(xt + 76)} ${f(yv)} ${f(xt + 86)} ${f(yin)} ${f(xt + 136)} ${f(yin)} H${x1 - 4}`, sp, 1 - turb);
    }
    b += `<g${lanePart ? ` data-part="${lanePart}"` : ''}>${up}${down}</g>`;
    b += `<g${swirlPart ? ` data-part="${swirlPart}"` : ''}>${swirls(xt + 20, cy, 1, turb, phase, H)}</g>`;
  } else if (leak > 0.01) {
    const op = clamp(leak * 4, 0, 1);
    let jet = '';
    for (const k of [-1, 0, 1]) jet += lanePath(`M${vx + 60} ${f(cy + k * 6)} L${vx + 4} ${f(cy + k * 1.5)} C${vx - 30} ${f(cy + k * 2)} ${vx - 50} ${f(cy + k * 12)} ${vx - 96} ${f(cy + k * 16)}`, phase, op);
    b += `<g data-part="${lanePart || 'jet'}">${jet}${swirls(vx - 76, cy, -1, turb, phase, H)}</g>`;
  }
  const leaf = d => `<path d="${d}" stroke="${P.valve.line}" stroke-width="${f(w + 2.5)}" stroke-linecap="round" fill="none"/><path d="${d}" stroke="${P.valve.base}" stroke-width="${f(w)}" stroke-linecap="round" fill="none"/>`;
  b += `<g data-part="leaflets">${leaf(leafD(tips, 1))}${leaf(leafD(tips, -1))}</g>`;
  b += artGhost(leafD(ghostTips, 1)) + artGhost(leafD(ghostTips, -1));
  b += text(x0, 26, from, 'xs b', 'start') + text(x1, 26, to, 'xs b', 'end');
  b += text(vx, cy + H + 30, name, 'xs muted');
  return { s: b, tips: [tipAt(tips, 1), tipAt(tips, -1)], ghostTips: [tipAt(ghostTips, 1), tipAt(ghostTips, -1)] };
}
const BLUE_HEAD = { l: 9, w: 5.5 };
const CHANGE = {
  stenosis: {
    from: { valve: 'aortic', lesion: 'stenosis', severity: 0 }, to: 'stenosis', valve: 'aortic',
    view: { from: 'left ventricle', to: 'aorta', name: 'aortic valve, open in systole', mode: 'open' },
    viewWords: 'opening narrows', words: '↑ murmur in systole, louder then softer',
    label: 'A stiff, thickened aortic valve drawn over a dashed outline of its normal leaflets: it opens only part of the way, blood jets through the smaller opening and breaks into swirls in the aorta. Below, a sound trace over a dashed ghost of the normal beat now has a diamond-shaped murmur between S1 and S2.',
    stages: [[0, 'normal valve'], [0.1, 'the valve stiffens'], [0.85, 'murmur in systole']],
  },
  regurgitation: {
    from: { valve: 'mitral', lesion: 'regurgitation', severity: 0 }, to: 'regurgitation', valve: 'mitral',
    view: { blood: 'oxy', wall: 'myo', from: 'left atrium', to: 'left ventricle', name: 'mitral valve, shut in systole', mode: 'shut' },
    viewWords: 'blood leaks back', words: '↑ murmur from S1 right through S2',
    label: 'A shut mitral valve whose leaflets no longer meet, drawn over a dashed outline of its normal closed position: a jet of blood leaks back from the left ventricle into the left atrium and swirls there. Below, a sound trace over a dashed ghost of the normal beat now has a murmur lasting from S1 to S2, about level.',
    stages: [[0, 'normal valve'], [0.1, 'the valve stops sealing'], [0.85, 'murmur all through systole']],
  },
  highflow: {
    from: { valve: 'aortic', lesion: 'none', flow: 1 }, to: 'highflow', valve: 'aortic',
    view: { from: 'left ventricle', to: 'aorta', name: 'a normal aortic valve, open in systole', mode: 'open' },
    viewWords: 'more blood, faster', words: '↑ soft, short murmur early in systole',
    label: 'A normal aortic valve, fully open, with more and faster streams of blood crossing it; a few swirls form past the valve. Below, a sound trace over a dashed ghost of the normal beat now has a small, short diamond-shaped murmur early in systole, just after S1.',
    stages: [[0, 'normal flow'], [0.1, 'more flow'], [0.85, 'a soft flow murmur']],
  },
};
function changePicture(kind, t) {
  const c = CHANGE[kind], e = ease.inOut(span(t, 0.1, 0.85)), wordsOp = span(t, 0.55, 0.85);
  const a = { ...NORMAL, hr: A.hr, ...c.from }, z = scen(c.to), set = between(a, z, e);
  const r = beat(set), g = beat(a);
  const turb = clamp(r.peaks[c.valve] / 0.5, 0, 1), phase = (t * 3) % 1;
  const gap = set.lesion === 'stenosis' ? opening(set.severity) : 1;
  const leak = set.lesion === 'regurgitation' ? set.severity : 0;
  const v = valveView({ ...c.view, gap, thick: set.lesion === 'stenosis' ? set.severity : 0, leak, turb, flowK: set.flow, phase, lanePart: kind === 'regurgitation' ? 'jet' : '', swirlPart: kind === 'regurgitation' ? '' : 'swirls' });
  let s = v.s;
  // what moved, named on the picture
  let arrows = '';
  if (kind === 'stenosis') v.tips.forEach((p, i) => { const q = v.ghostTips[i]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 10) arrows += arrowFixed(q, p, { col: BLUE, w: 3, head: BLUE_HEAD }); });
  if (kind === 'regurgitation') arrows += arrowFixed([VV.vx - 8, VV.cy + VV.H - 12], [VV.vx - 92, VV.cy + VV.H - 12], { col: BLUE, w: 3, head: BLUE_HEAD });
  if (kind === 'highflow') arrows += arrowFixed([VV.x0 + 16, VV.cy + VV.H - 12], [VV.vx - 76, VV.cy + VV.H - 12], { col: BLUE, w: 3, head: BLUE_HEAD });
  s += `<g ${fade(wordsOp)}>${arrows}${text(VV.vx, 26, c.viewWords, 'sm b blue')}</g>`;
  const bl = block(r, { y: 168, amp: 34, ghost: g, part: kind === 'highflow' ? 'flowm' : 'murmur', words: c.words, wordsOp, wordsAt: 'middle' });
  s += bl.s;
  return { s, h: bl.bottom, r, g };
}
const murmurWords = r => heard(r).map(m => `${m.timing}, ${m.shape}`).join('; ') || 'none';
function changeScene(kind) {
  const c = CHANGE[kind];
  return {
    duration: 4200,
    stages: c.stages,
    render: need(t => {
      const d = changePicture(kind, t);
      return { svg: svg(c.label, d.s, { h: d.h }), readout: readout([['Murmur', d.r.peak > d.g.peak + 0.01 ? 'up' : 'same', murmurWords(d.r)]]) };
    }),
  };
}

/* ---------- Steps 13 and 14: two murmurs, before and after ---------- */
const PAIRS = {
  loading: {
    rows: [
      { from: 'stenosis', to: 'lowPreload', part: 'pre', key: 'Stenosis murmur', title: 'narrowed aortic valve, less preload', words: '↓ much softer' },
      { from: 'regurgitation', to: 'highAfterload', part: 'aft', key: 'Mitral leak', title: 'leaky mitral valve, more afterload', words: '↑ louder' },
    ],
    label: 'Two sound traces, each over a dashed ghost of its murmur before the change. Top: the diamond-shaped murmur of a narrowed aortic valve shrinks as preload falls. Bottom: the holosystolic murmur of a leaky mitral valve grows as afterload rises.',
    stages: [[0, 'before'], [0.1, 'preload falls, afterload rises']],
  },
  inspiration: {
    rows: [
      { from: { valve: 'tricuspid', lesion: 'regurgitation', severity: 0.65, breath: 0 }, to: 'inspiration', part: 'right', key: 'Tricuspid leak', title: 'leaky tricuspid valve (right side)', words: '↑ louder' },
      { from: { valve: 'mitral', lesion: 'regurgitation', severity: 0.65, breath: 0 }, to: { valve: 'mitral', lesion: 'regurgitation', severity: 0.65, breath: 1 }, part: 'left', key: 'Mitral leak', title: 'leaky mitral valve (left side)', words: '↔ about the same', wordsCls: 'sm b' },
    ],
    label: 'Two sound traces during a breath in, each over a dashed ghost of its murmur while breathing out. Top: the holosystolic murmur of a leaky tricuspid valve, on the right side, grows. Bottom: the holosystolic murmur of a leaky mitral valve, on the left side, stays about the same.',
    stages: [[0, 'breathing out'], [0.1, 'breathing in']],
  },
};
const setOf = x => typeof x === 'string' ? scen(x) : { ...NORMAL, hr: A.hr, ...x };
function pairPicture(kind, t) {
  const e = ease.inOut(span(t, 0.1, 0.85)), wordsOp = span(t, 0.55, 0.85);
  let s = '', y = 0;
  const peaks = [];
  for (const row of PAIRS[kind].rows) {
    const a = setOf(row.from), r = beat(between(a, setOf(row.to), e)), g = beat(a);
    const bl = block(r, { y, amp: 44, ghost: g, part: row.part, title: row.title, words: row.words, wordsCls: row.wordsCls || 'sm b blue', wordsOp, arrow: true });
    s += bl.s; y = bl.bottom + 6; peaks.push([row.key, r.peak, g.peak]);
  }
  return { s, h: y - 6, peaks };
}
function pairScene(kind) {
  const p = PAIRS[kind];
  return {
    duration: 4000,
    stages: p.stages,
    render: need(t => {
      const d = pairPicture(kind, t);
      const rows = d.peaks.map(([k, now, was]) => { const dir = now > was * 1.08 ? 'up' : now < was * 0.92 ? 'down' : 'same'; return [k, dir, dir === 'up' ? 'louder' : dir === 'down' ? 'softer' : 'about the same']; });
      return { svg: svg(p.label, d.s, { h: d.h }), readout: readout(rows) };
    }),
  };
}

/* ---------- Scenes, one per step kind ---------- */
const still = (label, draw) => need(() => { const d = draw(); return svg(label, d.s, { h: d.h }); });
const scenes = {
  valves: still('The heart cut open and seen from the front, so its right side is on the viewer\'s left. Labels with leader lines mark the pulmonary valve, the aortic valve and the tricuspid valve, and below, the mitral valve.', valvesStill),
  s1: {
    duration: 3600, stages: [[0, 'filling'], [0.4, 'the valves shut']],
    render: need(t => svg('The heart from the front as the ventricles begin to squeeze: the mitral and tricuspid valves are pushed shut, with rings of vibration round each. Below, a sound trace of one beat with S1 drawn dark and a blue line passing through it.', soundPicture('s1', t), { h: 366 })),
  },
  s2: {
    duration: 3600, stages: [[0, 'squeezing'], [0.4, 'the valves shut']],
    render: need(t => svg('The heart from the front as the ventricles relax: the aortic and pulmonary valves snap shut, with rings of vibration round each. Below, a sound trace of one beat with S2 drawn dark and a blue line passing through it.', soundPicture('s2', t), { h: 366 })),
  },
  beat: { duration: 3000, loop: true, rest: 0.5, render: need(t => svg('A sound trace of one beat at rest. S1, the lub, and S2, the dub, are short bursts; a bracket marks systole from S1 to S2 and a longer one marks diastole from S2 to the next S1, a quiet pause. A blue line sweeps through the beat.', beatPicture(t), { h: 300 })) },
  turbulence: { duration: 3000, loop: true, render: need(t => svg('Two blood vessels cut open. Above, blood slides along in straight, smooth layers, silent. Below, a narrowing squeezes the layers into a fast jet that breaks into white swirls; amber rings beneath mark the sound, heard as a murmur.', turbulencePicture(t), { h: 350 })) },
  timing: still('Two sound traces of one beat. Above, an amber murmur fills the gap between S1 and S2: a systolic murmur. Below, an amber murmur fills the gap between S2 and the next S1: a diastolic murmur.', timingStill),
  shape: still('Three sound traces. The first murmur grows then fades between S1 and S2, a diamond: crescendo-decrescendo. The second lasts from S1 to S2, about level here: holosystolic. The third starts loud at S2 and fades through diastole: decrescendo.', shapeStill),
  areas: still('A front view of the chest with the ribs, the breastbone and the heart faintly behind them. Four marked spots: the aortic area right of the breastbone and the pulmonary area left of it, both in the gap below the second rib; the tricuspid area low on the breastbone\'s left edge; the mitral area at the heart\'s apex.', areasStill),
  describe: still('A sound trace with a diamond-shaped murmur between S1 and S2. A bracket under it marks systole and a double arrow marks how tall the murmur is. Below, four labelled descriptions: timing, systolic; shape, crescendo-decrescendo; loudest at the aortic area; grade, how loud it is.', describeStill),
  stenosis: changeScene('stenosis'),
  regurgitation: changeScene('regurgitation'),
  highflow: changeScene('highflow'),
  loading: pairScene('loading'),
  inspiration: pairScene('inspiration'),
};

/* ---------- Explore freely ---------- */
const ui = () => ({ preset: $('#preset'), valve: $('#valve'), lesion: $('#lesion'), severity: $('#severity'), flow: $('#flow'), preload: $('#preload'), afterload: $('#afterload'), breath: $('#breath'), hr: $('#hr') });
function settings() {
  const u = ui();
  return { hr: +u.hr.value, valve: u.valve.value, lesion: u.lesion.value, severity: u.lesion.value === 'none' ? 0 : +u.severity.value / 100, flow: +u.flow.value / 100, preload: +u.preload.value / 100, afterload: +u.afterload.value / 100, breath: +u.breath.value / 100 };
}
function setControls(s) {
  const u = ui();
  u.hr.value = s.hr; u.valve.value = s.valve; u.lesion.value = s.lesion;
  if (s.lesion !== 'none') u.severity.value = Math.round(s.severity * 100);
  u.flow.value = Math.round(s.flow * 100); u.preload.value = Math.round(s.preload * 100); u.afterload.value = Math.round(s.afterload * 100); u.breath.value = Math.round(s.breath * 100);
}
const same = (a, b) => ['hr', 'severity', 'flow', 'preload', 'afterload', 'breath'].every(k => Math.abs(a[k] - b[k]) < 1e-6) && (a.lesion === 'none' && b.lesion === 'none' ? true : a.valve === b.valve && a.lesion === b.lesion);
const fx = (x, d = 0) => x.toFixed(d);
function wrapWords(words, cls, max) {
  const out = [];
  let line = '';
  for (const w of words.split(' ')) { const next = line ? `${line} ${w}` : w; if (line && textWidth(next, cls) > max) { out.push(line); line = w; } else line = next; }
  return [...out, line];
}
// Every murmur the model makes, loudest first; sources that sound alike (same timing and shape, as from the
// aortic and pulmonary valves with extra flow) are one murmur heard at several areas.
function heard(r) {
  const out = [];
  for (const m of r.murmurs) {
    const [spot, words] = LOUDEST[`${m.valve}:${m.kind}`];
    const twin = out.find(o => o.timing === m.timing && o.shape === m.shape);
    if (twin) { if (!twin.spots.includes(spot)) { twin.spots.push(spot); twin.words.push(words); } } else out.push({ timing: m.timing, shape: m.shape, spots: [spot], words: [words], peak: m.peak });
  }
  return out;
}
const SPOT_ORDER = ['aortic', 'pulmonary', 'tricuspid', 'mitral'];
// "the aortic area" and "the pulmonary area" read as "the aortic and pulmonary areas"
function areasText(m) {
  const w = m.spots.map((s, i) => [s, m.words[i]]).sort((p, q) => SPOT_ORDER.indexOf(p[0]) - SPOT_ORDER.indexOf(q[0])).map(p => p[1]);
  const areas = w.filter(x => /^the \w+ area$/.test(x)), rest = w.filter(x => !/^the \w+ area$/.test(x));
  const joined = areas.length > 1 ? `the ${areas.map(x => x.slice(4, -5)).join(' and ')} areas` : areas[0];
  return [joined, ...rest].filter(Boolean).join(' and ');
}
const murmurName = m => /systolic|diastolic/.test(m.shape) ? m.shape : `${m.timing}, ${m.shape}`;
const SHOWN = 2;   // murmurs listed on the picture; the rest are in the text under it
function explorePicture(r) {
  const g = beat({ hr: r.settings.hr }), list = heard(r);
  const bl = block(r, { y: 0, amp: 44, ghost: g });
  let b = bl.s + `<g transform="translate(8 ${f(bl.bottom + 4)}) scale(.46)">${chestArt({ glow: list.flatMap(m => m.spots) })}</g>`;
  let y = bl.bottom + 30;
  const X0 = 206, MAXW = 264;
  const line = (words, cls) => { for (const ln of wrapWords(words, cls, MAXW)) { b += text(X0, y, ln, cls, 'start'); y += 22; } };
  if (!list.length) { line('no murmur', 'sm b'); line('only S1 and S2', 'xs muted'); }
  list.slice(0, SHOWN).forEach((m, i) => {
    line(`${list.length > 1 ? `${i + 1}. ` : ''}${murmurName(m)}`, 'xs b');
    line(`loudest at ${areasText(m)}`, 'xs muted');
    y += 8;
  });
  if (list.length > SHOWN) line(`and ${list.length - SHOWN} more, listed below`, 'xs muted');
  const h = Math.max(bl.bottom + 4 + 176, y - 8);
  const said = list.length ? list.map(m => `a ${murmurName(m)} murmur loudest at ${areasText(m)}`).join('; and ') : 'no murmur';
  const label = `A sound trace of one beat of the teaching model at ${fx(r.settings.hr)} beats a minute, over a dashed grey ghost of a normal beat at the same rate, with ${said}. Below, a front view of the chest with the four listening areas${list.length ? ', the areas where a murmur is loudest ringed in blue' : ''}.`;
  return svg(label, b, { h });
}
function renderExplore() {
  if (!A) return;
  const u = ui(), s = settings(), r = beat(s);
  u.severity.disabled = s.lesion === 'none';
  $('#severity-out').textContent = s.lesion === 'none' ? 'no damage' : `${u.severity.value}%`;
  $('#flow-out').textContent = `${u.flow.value}% of normal`;
  $('#preload-out').textContent = `${u.preload.value}% of normal`;
  $('#afterload-out').textContent = `${u.afterload.value}% of normal`;
  $('#breath-out').textContent = +u.breath.value === 0 ? 'breathing out' : `${u.breath.value}% of a full breath`;
  $('#hr-out').textContent = `${u.hr.value} beats/min`;
  $('#explore-visual').innerHTML = explorePicture(r);
  const tm = r.tm, list = heard(r), rows = [
    ['Beat', `${fx(tm.T, 3)} s`], ['Systole, S1 to S2', `${fx(tm.sys, 3)} s (${fx(r.values.systoleShare)}% of the beat)`], ['Diastole, S2 to S1', `${fx(tm.dia, 3)} s`],
    ['Murmurs', list.length ? list.map(m => `${murmurName(m)}, loudest at ${areasText(m)}, peak ${fx(m.peak, 2)} × S1`).join('; ') : 'none'],
    ['Peak loudness', `${fx(r.peak, 2)} × S1 (model units)`],
  ];
  $('#model-results').innerHTML = `<b>${esc(fx(s.hr))} beats a minute.</b> ` + rows.map(([k, x]) => `${esc(k)}: <span data-out="${esc(k)}">${esc(x)}</span>`).join(' · ') + '.';
}
function syncPreset() {
  const s = settings(), sel = $('#preset');
  const norm = { ...NORMAL, hr: A.hr };
  sel.value = same(s, norm) ? 'normal' : Object.keys(SCEN).find(id => same(s, scen(id))) || 'custom';
}
function wireExplore() {
  const u = ui();
  u.preset.innerHTML = '<option value="normal">Normal heart</option>' + Object.entries(SCEN).map(([id, c]) => `<option value="${esc(id)}">${esc(c.label)}</option>`).join('') + '<option value="custom">Custom settings</option>';
  u.preset.addEventListener('change', e => { if (e.target.value !== 'custom') { setControls(e.target.value === 'normal' ? { ...NORMAL, hr: A.hr } : scen(e.target.value)); } changed(); });
  for (const el of [u.valve, u.lesion]) el.addEventListener('change', changed);
  for (const el of [u.severity, u.flow, u.preload, u.afterload, u.breath, u.hr]) el.addEventListener('input', changed);
  $('#reset').addEventListener('click', () => { setControls({ ...NORMAL, hr: A.hr }); changed(); });
}
function changed() { syncPreset(); syncState(); update(); }

/* ---------- Clinical values ---------- */
const DIRECTION = { up: '↑ Expected to rise', down: '↓ Expected to fall', none: '↔ Expected to stay the same', variable: '↕ Can go either way' };
const MODEL_DIR = { up: '↑ higher', down: '↓ lower', same: '↔ no change' };
const fmtV = (v, x) => x.toFixed(v.decimals ?? 0);
const posOf = v => { const [lo, hi] = v.scale; return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
function statusFor(v, x) {
  const shown = +fmtV(v, x);
  if (v.low != null && v.high != null) return shown < v.low ? 'below the typical range' : shown > v.high ? 'above the typical range' : 'inside the typical range';
  const rel = (x - v.typical) / v.typical;
  return Math.abs(rel) < 0.02 ? 'close to the typical value' : rel > 0 ? 'above the typical value' : 'below the typical value';
}
const dirOf = (x, x0, tol = 0.005) => x > x0 * (1 + tol) ? 'up' : x < x0 * (1 - tol) ? 'down' : 'same';
let selectedState = 'normal';
const stateById = id => cv?.states.find(s => s.id === id) || null;
const stateSettings = st => ({ ...NORMAL, hr: A.hr, ...(st?.scenario || {}) });
function syncState() {
  if (!cv) return;
  const s = settings();
  selectedState = same(s, { ...NORMAL, hr: A.hr }) ? 'normal' : cv.states.find(st => same(s, stateSettings(st)))?.id || 'custom';
  $('#clinical-state').value = selectedState;
}
function applyState(id) {
  setControls(id === 'normal' ? { ...NORMAL, hr: A.hr } : stateSettings(stateById(id)));
  syncPreset(); syncState(); update();
}
function buildClinical() {
  $('#disclaimer').textContent = cv.disclaimer;
  const sel = $('#clinical-state');
  sel.innerHTML = '<option value="normal">Normal resting beat</option>' + cv.states.map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('') + '<option value="custom">Custom settings from Explore freely</option>';
  sel.addEventListener('change', e => { if (e.target.value !== 'custom') applyState(e.target.value); else syncState(); });
  $('#clinical-hr').addEventListener('input', e => { ui().hr.value = e.target.value; changed(); });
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
    const [lo, hi] = v.scale;
    right.querySelector('.key').textContent = `${range ? `Cited range ${v.display} ${v.unit} (shaded)` : `Cited typical value ${v.display} ${v.unit} (tick; no range given)`} · bar runs ${fmtV(v, lo)} to ${fmtV(v, hi)} · blue line: model`;
    const cite = document.createElement('div');
    cite.className = 'citation';
    cite.textContent = `${v.excerpt ? `"${v.excerpt}" ` : ''}${v.where} [${v.source}]${v.excerptNote ? ' · ' + v.excerptNote : ''}${v.note ? ' · ' + v.note : ''}`;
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
  if (!cv || !A) return;
  const r = beat(settings()), st = stateById(selectedState);
  $('#clinical-visual').innerHTML = explorePicture(r);
  $('#clinical-hr').value = ui().hr.value;
  $('#clinical-hr-label').textContent = `${ui().hr.value} beats/min`;
  $('#state-summary').textContent = selectedState === 'normal' ? 'Normal resting beat: the teaching model at its starting settings.'
    : st ? `${st.label}. ${st.summary}` : 'Custom settings from Explore freely (illustrative). No cited state matches, so no expected directions are shown.';
  $('#state-evidence').innerHTML = st ? `<p>${esc(st.context)}</p><p><span>${esc(st.where)} [${esc(st.source)}]</span></p>` : '<p>No cited state is selected.</p>';
  for (const v of cv.values) {
    const row = document.querySelector(`[data-cv="${v.id}"]`);
    if (!row) continue;
    const x = r.values[v.modelKey];
    row.querySelector('.reading').textContent = `${fmtV(v, x)} ${v.unit}`;
    row.querySelector('.status').textContent = `Model: ${statusFor(v, x)}`;
    const mk = row.querySelector('.marker'), px = posOf(v)(x);
    mk.setAttribute('x1', px); mk.setAttribute('x2', px);
    const dir = row.querySelector('.direction'), d = st?.shifts?.[v.id];
    dir.textContent = selectedState === 'normal' ? '' : d ? `${DIRECTION[d]} (${st.label.toLowerCase()})` : `No direction stated by the cited sources · the model's own direction: ${MODEL_DIR[dirOf(x, NORM.values[v.modelKey])]}`;
    dir.classList.toggle('quiet', !d);
  }
}
function update() { renderExplore(); renderClinical(); }

/* ---------- Start ---------- */
async function load() {
  $$('#clinical select, #clinical input, #clinical button, #explore select, #explore input, #explore button').forEach(el => { el.disabled = true; });
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = await res.json();
    for (const k of ['hr', 'systole', 'ivc', 'ivr', 'atrialDur', 's1Dur', 's2Dur']) if (typeof data.modelBaseline?.[k] !== 'number') throw new Error(`no model setting ${k}`);
    for (const k of ['stenosis', 'regurgitation', 'highflow', 'lowPreload', 'highAfterload', 'inspiration']) if (!data.modelBaseline?.scenarios?.[k]?.settings) throw new Error(`no scenario ${k}`);
    for (const v of data.values || []) if (!Array.isArray(v.scale)) throw new Error(`no bar scale for ${v.id}`);
    cv = data;
    A = anchorsFrom(cv);
    SCEN = Object.fromEntries(Object.entries(cv.modelBaseline.scenarios).filter(([k]) => k !== 'about'));
    NORM = beat({});
    buildClinical();
    $$('#explore select, #explore input, #explore button').forEach(el => { el.disabled = false; });
    setControls({ ...NORMAL, hr: A.hr });
    wireExplore();
    syncPreset();
    syncState();
    update();
  } catch (err) {
    cv = null; A = null;
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = `The reference file did not load (${err.message}). Reload the page to try again; the pictures and Explore freely need its model settings.`;
  }
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
