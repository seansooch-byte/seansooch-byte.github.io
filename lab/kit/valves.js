// What the three valve lessons share (43 mitral regurgitation, 44 mitral stenosis, 45 aortic regurgitation):
// their one heart, their one set of tracings, and the Clinical values and Explore freely tabs. Every picture is
// read off one beat of lab/kit/leftbeat.js, so the valve that leaks, the stream through it, the pressures and the
// sound always describe the same moment.
//
// Expected behaviour (lab-check, lab-walk and tools/lab-leftbeat-test.mjs are its tests):
//   - heart(beat, phi): the library's left heart at the moment phi of the beat (0 to 1, starting as the ventricle
//     begins to squeeze). closeUp() is the same drawing, enlarged round one valve inside a frame. A "left ventricle"
//     label points to blood(): open blood, clear of the papillary muscles (tools/lab-leftbeat-test.mjs).
//   - graph(): pressures against time. Aorta red, ventricle ink, atrium amber (Lesson 40's colours); a normal beat
//     is a dashed grey ghost; a blue line marks the moment the heart above it shows.
//   - sound(): the same beat as a stethoscope hears it, in Lesson 41's drawing: heart sounds in ink, a murmur as an
//     amber band. Its height follows the speed of the stream through the gap; when it starts and stops is what a listener
//     hears against the two heart sounds (loudness(); tools/lab-leftbeat-test.mjs holds the timing and the shape).
//     A mitral leak's jet is drawn from the same speed as its murmur (backSpeed), so the two begin and end together.
//   - The player's "systole" and "diastole" are read off the beat being drawn (phaseAt), as the bracket under a tracing is
//     (phaseBracket), so the two never name different phases (tools/lab-walk.mjs drags every scrubber to see).
//   - volumes(): where one squeeze's blood goes, as bars with the normal beat's outlined behind them.
//   - valveTabs(): loads the lesson's clinical-values.json, runs the two tabs from the controls it finds ([data-set]
//     inputs) and hands the pictures their settings: lesson({ scenes, ...valveTabs({ ... }) }). If the file does not
//     load, the pictures say so.
import { svg, text, f, clamp, lerp, ease, span, readout, esc } from './draw.js';
import { P, artGhost, arrowFixed, leader, textWidth } from './art/core.js';
import { leftHeart } from './art/heart.js';
import { SETTINGS, leftBeat, sweep, chain } from './leftbeat.js';

export { svg, text, f, clamp, lerp, ease, span, readout, leader, arrowFixed, artGhost, P, leftBeat, sweep, chain };
const INK = P.ui.ink, BLUE = P.ui.blue, AMBER = P.ui.amber, GHOST = P.ui.ghost;
export const CURVE = { ao: P.ui.red, lv: INK, la: AMBER, pv: P.ui.teal, v: P.ui.green, qm: P.ui.teal, qa: P.ui.red };
const NAME = { ao: 'aorta', lv: 'left ventricle', la: 'left atrium', pv: 'lung veins', v: 'blood in the ventricle', qm: 'flow through the mitral valve', qa: 'flow through the aortic valve' };
export const START = -0.12;                 // where a drawn beat begins: just before the ventricle squeezes
export const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;
const HEAD = { l: 9, w: 5.5 };
export const blueArrow = (a, b) => arrowFixed(a, b, { col: P.ui.panel, w: 7, head: { l: 12, w: 8.5 } }) + arrowFixed(a, b, { col: BLUE, w: 3, head: HEAD });

/* ---------- The heart ---------- */
// How fast blood leaks back through the mitral valve at the moment m of a beat with settings S, m/s.
const backSpeed = (S, m) => S.mitralLeak < 0.01 ? 0 : Math.max(0, -m.qm) / S.mitralLeak / 100;
/** How strongly that jet is drawn, 0 to 1: nothing below the speed at which its murmur is silent. */
export const jetSeen = (S, m) => clamp((backSpeed(S, m) - LOUD.mitralLeak[0]) / 0.8, 0, 1);
const DRAWN = 150;                          // mL in a ventricle drawn at full size: leaves room to show a stretched one
/** The left heart at the moment phi of a beat. o: { x, y, s, key, how (the kind of mitral leak), turns (how many
 *  dash cycles the streams run per beat), drift (0 to 1, moves them while phi stands still), state (overrides) }. */
export function heart(b, phi, { x = 0, y = 0, s = 1, key = 'lh', how = 'gap', drift = null, turns = 5, state = {}, mark, emphasis, parts, cords } = {}) {
  const m = b.at(phi * b.T), S = b.set, wide = (leak, full) => leak > 0.002 ? clamp(0.15 + 0.85 * leak / full, 0, 1) : 0;
  const st = {
    volume: m.v, mitral: m.om, aortic: m.oa, squeeze: m.sq,
    inflow: clamp(m.qm / 70, 0, 1), outflow: clamp(m.qa / 110, 0, 1), mitralBack: jetSeen(S, m), aorticBack: clamp(-m.qa / 22, 0, 1),
    mitralGap: wide(S.mitralLeak, 0.4), mitralHow: how, aorticGap: wide(S.aorticLeak, 0.3), mitralStiff: clamp((4.6 - S.mitralArea) / 3.4, 0, 1),
    phase: drift ?? (phi - START) * turns, ...state,
  };
  const h = leftHeart({ x, y, s, edv: DRAWN, key, jets: true, atrium: S.laRemodel, muscle: 1 + 0.4 * S.lvRemodel, mark, emphasis, parts, cords });
  const a = h.still(st);
  return { svg: a.svg, at: a.at, m, st, outline: v => h.outline({ volume: v }), atrium: (v, big) => h.atriumOutline({ volume: v }, big), blood: () => h.bloodAt(st), pic: ([px, py]) => [x + (px - 58) * s, y + (py - 17) * s] };
}
const FOCUS = { mitral: [137, 118], aortic: [101, 116], inflow: [142, 112] };
/** The heart enlarged round a valve: a band the full width of the picture, y to y + h. */
export function closeUp(b, phi, { y = 0, h = 226, s = 2.5, focus = 'mitral', x0 = 0, x1 = 480, key = 'cu', shift = [0, 0], ...o } = {}) {
  const [fx, fy] = FOCUS[focus], cx = (x0 + x1) / 2 + shift[0], cy = y + h / 2 + shift[1];
  const a = heart(b, phi, { x: cx - (fx - 58) * s, y: cy - (fy - 17) * s, s, key, ...o }), id = `ax-frame-${key}`;
  return { ...a, svg: `<clipPath id="${id}"><rect x="${x0}" y="${y}" width="${x1 - x0}" height="${h}"/></clipPath><g clip-path="url(#${id})">${a.svg}</g><path d="M${x0} ${y + h} H${x1}" stroke="${P.ui.rule}" stroke-width="1.5"/>` };
}
/** Words beside a drawing with a line to what they name. side: 'start' (words right of x) or 'end'. */
export const tag = (words, x, y, at, { side = 'start', cls = 'sm b', elbow = true, part = '' } = {}) => {
  const rows = [].concat(words), gx = side === 'start' ? -6 : 6;
  const s = rows.map((r, i) => text(x, y + i * 22, r, cls, side)).join('') + leader([x + gx, y - 6], at, { elbow });
  return part ? `<g data-part="${part}">${s}</g>` : s;
};
// Words on the drawing itself, on a small plate so they read over blood and muscle.
export const plate = (words, x, y, cls = 'sm b') => { const w = textWidth(words, cls) + 14; return `<rect x="${f(x - w / 2)}" y="${f(y - 18)}" width="${f(w)}" height="25" rx="4" fill="${P.ui.panel}" opacity=".94"/>${text(x, y, words, cls)}`; };

/* ---------- A valve seen face on ---------- */
const oval = (cx, cy, rx, ry) => `M${f(cx - rx)} ${f(cy)} A${f(rx)} ${f(ry)} 0 1 0 ${f(cx + rx)} ${f(cy)} A${f(rx)} ${f(ry)} 0 1 0 ${f(cx - rx)} ${f(cy)} Z`;
/** The mitral valve from the atrium's side: the anterior leaflet above, the posterior a crescent below. open: how far its
 *  leaflets have swung, 0 to 1; fused: how much of each corner is stuck together, 0 to 1. at.corner: the two corners. */
export function mitralFace(cx, cy, R, { open = 1, fused = 0 } = {}) {
  const V = P.valve, X = u => cx + u * R, Y = v => cy + v * R, end = 0.86 - 0.5 * fused, lift = open * (1 - 0.8 * fused);
  // the seam sags toward the posterior side; the opening is a lens along the part of it that is still free
  const seam = u => 0.34 - 0.36 * (u / 0.86) ** 2, lens = k => { let d = ''; for (let i = 0; i <= 24; i++) { const u = -end + 2 * end * i / 24, w = Math.pow(Math.max(0, 1 - (u / end) ** 2), 0.6); d += `${i ? 'L' : 'M'}${f(X(u))} ${f(Y(seam(u) + k * w))} `; } return d; };
  const up = lens(-0.66 * lift - 0.012), lo = lens(0.2 * lift + 0.012), hole = `${up} L${lo.trim().split(' L').map((p, i) => i ? p : p.slice(1)).reverse().join(' L')} Z`, w = 1.6 + 3.2 * fused;
  const tail = s => { let d = ''; for (let i = 0; i <= 8; i++) { const u = s * (end + (0.86 - end) * i / 8); d += `${i ? 'L' : 'M'}${f(X(u))} ${f(Y(seam(u)))} `; } return d; };
  const svg_ = `<path d="${oval(cx, cy, R * 1.17, R * 0.95)}" fill="${P.myo.cut}" stroke="${P.myo.line}" stroke-width="1.6"/><path d="${oval(cx, cy, R, R * 0.78)}" fill="${V.base}" stroke="${V.line}" stroke-width="1.6"/>`
    + `<path d="M${f(X(-0.5))} ${f(Y(0.42))} L${f(X(-0.43))} ${f(Y(0.6))} M${f(X(0.5))} ${f(Y(0.42))} L${f(X(0.43))} ${f(Y(0.6))}" stroke="${V.line}" stroke-opacity=".5" stroke-width="1.4" fill="none"/>`
    + `<path d="${hole}" fill="${P.oxy.cut}" stroke="${V.line}" stroke-width="${f(w)}" stroke-linejoin="round"/>`
    + (fused > 0.05 ? [-1, 1].map(s => `<path d="${tail(s)}" stroke="${V.line}" stroke-width="${f(3 + 5 * fused)}" stroke-linecap="round" fill="none"/><path d="${tail(s)}" stroke="${V.hi}" stroke-width="${f(1 + 3 * fused)}" stroke-linecap="round" fill="none"/>`).join('') : '');
  return { svg: svg_, at: { left: [X(-(end + 0.86) / 2), Y(seam((end + 0.86) / 2))], right: [X((end + 0.86) / 2), Y(seam((end + 0.86) / 2))], hole: [X(0), Y(seam(0) - 0.3 * lift)], anterior: [X(-0.3), Y(-0.45)], posterior: [X(0.05), Y(0.62)] } };
}
/** The aortic valve from the aorta's side: three cusps meeting in a star. open 0 to 1; gap: the hole left when it is shut, 0
 *  to 1; ring: how far the root has widened, 1 as it was; cusps: 3, or 2 for a bicuspid valve; torn: one cusp eaten through. */
export function aorticFace(cx, cy, R, { open = 0, gap = 0, ring = 1, cusps = 3, torn = false } = {}) {
  const V = P.valve, Ro = R * ring, at_ = (a, r) => [cx + r * Math.cos(a), cy + r * Math.sin(a)], step = 2 * Math.PI / cusps, first = cusps === 3 ? Math.PI / 6 : 0;
  const tip = i => first + i * step, rv = Math.max(open * 0.94 * Ro, gap * 0.42 * Ro), rm = Math.max(open * 0.86 * Ro, gap * 0.13 * Ro);
  const p2 = p => `${f(p[0])} ${f(p[1])}`; let hole = '', seams = '', bellies = '';
  for (let i = 0; i < cusps; i++) {
    const a = tip(i), b = tip(i + 1), m = (a + b) / 2, k = 2 * rm - rv * Math.cos(step / 2);
    hole += `${i ? '' : `M${p2(at_(a, rv))} `}Q${p2(at_(m, k))} ${p2(at_(b, rv))} `;
    if (rv < 0.9 * Ro) seams += `M${p2(at_(a, rv))} L${p2(at_(a, Ro))} `;
    if (open < 0.5) bellies += `M${p2(at_(a + 0.35 * step / 2, 0.8 * Ro))} Q${p2(at_(m, 0.42 * Ro))} ${p2(at_(b - 0.35 * step / 2, 0.8 * Ro))} `;
  }
  const mid = at_(first + step / 2, 0.52 * Ro), rag = torn ? `<path d="M${[0.2, 0.13, 0.22, 0.14, 0.19, 0.12, 0.21].map((r, i) => { const q = i / 7 * 2 * Math.PI; return `${f(mid[0] + r * R * 1.25 * Math.cos(q))} ${f(mid[1] + r * R * Math.sin(q))}`; }).join(' L')} Z" fill="${P.oxy.cut}" stroke="${V.line}" stroke-width="1.8" stroke-linejoin="round"/>` : '';
  return { svg: `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(Ro + R * 0.13)}" fill="${P.artery.base}" stroke="${P.artery.line}" stroke-width="1.6"/><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(Ro)}" fill="${V.base}" stroke="${V.line}" stroke-width="1.6"/>`
    + `<path d="${bellies}" fill="none" stroke="${V.line}" stroke-opacity=".28" stroke-width="2"/><path d="${seams}" stroke="${V.line}" stroke-width="2.4" stroke-linecap="round" fill="none"/>` + (rv > 0.5 ? `<path d="${hole}Z" fill="${P.oxy.cut}" stroke="${V.line}" stroke-width="1.8" stroke-linejoin="round"/>` : '') + rag, at: { hole: [cx, cy], cusp: at_(-Math.PI / 2, 0.6 * Ro), wall: at_(-Math.PI / 4, Ro + R * 0.06) } };
}

/* ---------- The two phases of a beat ---------- */
/** When systole starts and ends in a beat, as phi: the mitral valve shuts, then the aortic. */
export const systoleOf = b => [Math.max(0, b.ev.mc || 0) / b.T, b.ev.ac / b.T];
/** What the moment phi is called. The player says this word and the bracket below draws it, from the same two valves.
 *  before: the words for the last of the beat before, until the mitral valve shuts. */
export function phaseAt(b, phi, before) { const [from, to] = systoleOf(b); return phi < from ? before : phi < to ? 'systole' : 'diastole'; }
/** Is the mitral valve shut at the moment phi? From the moment it shuts to the moment it opens, and at no other: between
 *  early filling and the atrial squeeze its leaflets drift half closed, and blood can still pass. */
export const mitralShut = (b, phi) => { const t = ((phi % 1) + 1) % 1 * b.T; return t >= Math.max(0, b.ev.mc || 0) && t < b.ev.mo; };
/** The bracket that names them under a tracing. X: the tracing's own time scale (seconds to x), x1 its right edge, y the
 *  bracket's line. o: cls (type), parts (the parts its two words light), mid (where the word "diastole" stands). */
export function phaseBracket(b, X, x1, y, { cls = 'xs', parts = ['systole', 'diastole'], mid = null } = {}) {
  const [from, to] = systoleOf(b).map(p => X(p * b.T));
  return [['systole', from, to - 2, (from + to) / 2], ['diastole', to + 2, x1, mid ?? (to + x1) / 2]].map(([name, a, z, at], i) =>
    `<path data-phase="${name}" d="M${f(a)} ${f(y - 6)} v6 H${f(z)} v-6" fill="none" stroke="${INK}" stroke-width="1.4"/><g data-part="${parts[i]}">${text(at, y + 20, name, cls)}</g>`).join('');
}

/* ---------- Pressures against time ---------- */
/** o: { y (top of the plot), h, max, min, ticks, keys (curves), ghost (a beat drawn dashed), ghostKeys, now (phi), win ([from, to]
 *  in seconds; default one beat), wash ('gradient' | 'aortic' shades the push across that valve in diastole, 'held' what a shut aortic valve holds back, 'mitral' the push
 *  back in systole), key (a row naming the curves), note (words at the right of that row), phases (systole and diastole under it), id }. */
export function graph(b, { x0 = 50, x1 = 466, y = 40, h = 130, max = 150, min = 0, ticks = [0, 60, 120], keys = ['ao', 'lv', 'la'], ghost = null, ghostKeys = keys, now = null, win = null, wash = null, key = true, phases = true, id = 'g', dim = [], unit = 'mmHg', note = '' } = {}) {
  const T = b.T, [ta, tb] = win || [START * T, (1 + START) * T], X = t => x0 + (t - ta) / (tb - ta) * (x1 - x0), Y = p => y + h - (p - min) / (max - min) * h, N = win ? 260 : 170;
  const run = (beat, k, stretch = 1) => { let d = ''; for (let i = 0; i <= N; i++) { const t = ta + (tb - ta) * i / N; d += `${i ? 'L' : 'M'}${f(X(t))} ${f(Y(beat.at(t * stretch)[k]))}`; } return d; };
  const clip = `ax-plot-${id}`;
  let s = `<clipPath id="${clip}"><rect x="${x0}" y="${y - 4}" width="${x1 - x0}" height="${h + 6}"/></clipPath>`;
  s += ticks.map(p => `<path d="M${x0} ${f(Y(p))} H${x1}" stroke="${p ? P.ui.rule : INK}" stroke-width="${p ? 1 : 1.5}"/>` + text(x0 - 7, Y(p) + 6, p, 'xs muted', 'end')).join('');
  s += text(6, y - 14, unit, 'xs muted', 'start');
  let in_ = '';
  if (wash) {
    // the push across a valve, shaded while blood is driven through it
    const [hi, lo, live] = wash === 'aortic' ? ['ao', 'lv', m => m.qa < -1] : wash === 'held' ? ['ao', 'lv', m => m.oa < 0.1 && m.ao > m.lv] : wash === 'mitral' ? ['lv', 'la', m => m.qm < -1] : ['la', 'lv', m => m.qm > 1 && m.la > m.lv];
    let up = [], out = [];
    const flush = () => { if (up.length > 1) out.push(`M${up.map(p => `${f(p[0])} ${f(p[1])}`).join(' L')} L${up.slice().reverse().map(p => `${f(p[0])} ${f(p[2])}`).join(' L')} Z`); up = []; };
    for (let i = 0; i <= N; i++) { const t = ta + (tb - ta) * i / N, m = b.at(t); if (live(m)) up.push([X(t), Y(m[hi]), Y(m[lo])]); else flush(); }
    flush();
    in_ += `<path data-part="push" d="${out.join(' ') || 'M0 0'}" fill="${P.ui.blueWash}"/>`;
  }
  if (ghost) in_ += ghostKeys.map(k => `<path data-ghost="normal" d="${run(ghost, k, win ? 1 : ghost.T / T)}" fill="none" stroke="${GHOST}" stroke-width="2" stroke-dasharray="6 5" stroke-linejoin="round"/>`).join('');
  in_ += keys.map(k => `<path data-part="p-${k}" d="${run(b, k)}" fill="none" stroke="${CURVE[k]}" stroke-width="${dim.includes(k) ? 1.6 : 2.8}" ${dim.includes(k) ? 'opacity=".45"' : ''} stroke-linejoin="round"/>`).join('');
  s += `<g clip-path="url(#${clip})">${in_}</g>`;
  if (key) { let x = x0 + (ticks.length ? 14 : 0); for (const k of keys) { s += `<path d="M${x} ${y - 20} h20" stroke="${CURVE[k]}" stroke-width="4" stroke-linecap="round"/>` + text(x + 27, y - 14, NAME[k], `xs b${k === 'ao' ? ' red' : k === 'la' ? ' amber' : k === 'v' ? ' green' : k === 'qm' ? ' teal' : ''}`, 'start'); x += { ao: 92, lv: 158, la: 130, pv: 120, v: 200, qm: 260, qa: 260 }[k]; } }
  if (note) s += text(x1, y - 14, note, 'xs muted', 'end');
  if (phases) s += phaseBracket(b, X, x1, y + h + 12);
  if (now != null) { const t = now * T, m = b.at(t), xn = X(t); s += `<path data-now d="M${f(xn)} ${y - 4} V${y + h}" stroke="${BLUE}" stroke-width="2"/>` + keys.filter(k => m[k] <= max).map(k => `<circle cx="${f(xn)}" cy="${f(Y(m[k]))}" r="4" fill="${CURVE[k]}" stroke="${P.ui.panel}" stroke-width="1.5"/>`).join(''); }
  return { svg: s, X, Y, bottom: y + h + (phases ? 40 : 6), x0, x1 };
}

/* ---------- The sound of the same beat ---------- */
const rough = i => { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };
// What the ear gets, in seconds: how long the drawn sounds last (s1, s2, and an opening snap that starts snapAt after the
// mitral valve opens), and how long a murmur takes to come or go beside one of them (edge).
export const HEARD = { s1: 0.05, s2: 0.036, snapAt: 0.025, snap: 0.026, edge: 0.05 };
// How loud a stream is: silent below one speed (m/s), at full height by another.
const LOUD = { mitralLeak: [2, 4.4], aorticLeak: [3, 4.8], mitralFlow: [0.75, 2.4] };
// The moment after the aortic valve shuts when the ventricle's pressure is lowest.
const RELAXED = new WeakMap();
const relaxed = b => { if (!RELAXED.has(b)) { let low = null; for (let i = 0; i <= 24; i++) { const t = b.ev.mo + 0.12 * i / 24, { lv } = b.at(t); if (!low || lv < low.lv) low = { t, lv }; } RELAXED.set(b, low); } return RELAXED.get(b); };
/** How loud the stream is at t, 0 to about 1. Its strength is the beat's own: the speed blood reaches under the push
 *  across the hole. When it starts and stops is what a listener hears, set by the valves (the clinical sources of
 *  Lessons 43 to 45): a mitral leak from the first sound to the second, and just past it while the ventricle lets go,
 *  as long as its jet is drawn (jetSeen); an aortic leak from the second sound, loudest there and only fading; the
 *  rumble of a narrow mitral valve once its opening snap is over. */
export function loudness(b, kind, t) {
  const S = b.set, { ac, mo } = b.ev, p = ((t % b.T) + b.T) % b.T, m = b.at(p), up = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const area = kind === 'mitralLeak' ? S.mitralLeak : kind === 'aorticLeak' ? S.aorticLeak : S.mitralArea;
  if (area < 0.01) return 0;
  let v = 0, gate = 1;
  if (kind === 'mitralLeak') v = backSpeed(S, m);
  else if (kind === 'mitralFlow') { v = m.qm / area / 100; if (p > ac) gate = up((p - mo - HEARD.snapAt - HEARD.snap) / HEARD.edge); }
  else if (p > ac) {
    // The ventricle lets go within the second sound. From then on the push is the aorta's pressure less that of the
    // relaxed ventricle, which only falls; the few hundredths while it relaxes are not heard as a swell.
    if (p < ac + HEARD.s2 * 0.7) return 0;
    const rest = relaxed(b);
    v = Math.sqrt(Math.max(0, m.ao - (p < rest.t ? rest.lv : m.lv)) / 4);
  } else v = -m.qa / area / 100;
  if (v <= 0 || gate <= 0) return 0;
  const [lo, hi] = LOUD[kind], k = clamp((v - lo) / (hi - lo), 0, 1.1);
  // a wider hole passes more blood, so the same speed is heard louder
  return gate * Math.pow(k, 1.4) * (kind === 'mitralFlow' ? 0.62 : clamp(0.45 + area / 0.55, 0, 1.05));
}
/** o: { y (centre line), amp, kind (as in LOUD), snap (an opening snap), now, win, part, labels }. */
export function sound(b, { x0 = 50, x1 = 466, y = 40, amp = 24, kind = null, snap = false, now = null, win = null, part = 'murmur', labels = true, ghost = null } = {}) {
  const T = b.T, [ta, tb] = win || [START * T, (1 + START) * T], X = t => x0 + (t - ta) / (tb - ta) * (x1 - x0), N = Math.round((x1 - x0) / 2);
  let s = `<path d="M${x0} ${y} H${x1}" stroke="${INK}" stroke-width="1.25"/>`;
  const band = (beat, stretch) => { const runs = []; let cur = null; for (let i = 0; i <= N; i++) { const t = ta + (tb - ta) * i / N, l = loudness(beat, kind, t * stretch); if (l > 0.02) { (cur || (cur = [])).push([X(t), l * amp, i]); } else if (cur) { runs.push(cur); cur = null; } } if (cur) runs.push(cur); return runs.filter(r => r.length > 2); };
  const shape = r => `M${r.map(([x, h]) => `${f(x)} ${f(y - h)}`).join(' L')} L${r.slice().reverse().map(([x, h]) => `${f(x)} ${f(y + h)}`).join(' L')} Z`;
  if (ghost && kind) s += band(ghost, win ? 1 : ghost.T / T).map(r => `<path data-ghost="normal" d="${shape(r)}" fill="none" stroke="${GHOST}" stroke-width="2" stroke-dasharray="6 5"/>`).join('');
  if (kind) s += `<g data-part="${part}">${band(b, 1).map(r => `<path d="${shape(r)}" fill="${AMBER}" fill-opacity=".2"/><path d="M${r.map(([x, h, i]) => `${f(x)} ${f(y + (i % 2 ? 1 : -1) * h * (0.55 + 0.45 * rough(i)))}`).join(' L')}" fill="none" stroke="${AMBER}" stroke-width="1.4" stroke-linejoin="round"/>`).join('')}</g>`;
  const burst = (t, dur, k, seed) => { const pts = [], n = 9; for (let i = 0; i <= n; i++) pts.push(`${f(X(t + dur * i / n))} ${f(y + (i % 2 ? 1 : -1) * amp * k * Math.pow(Math.sin(Math.PI * i / n), 0.8) * (0.6 + 0.4 * rough(i + seed)))}`); return `<path d="M${pts.join(' L')}" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`; };
  const first = Math.floor(ta / T), last = Math.ceil(tb / T), inside = t => t >= ta - 0.004 && t + 0.05 <= tb;
  for (let n = first; n <= last; n++) {
    const s1 = n * T + (b.ev.mc || 0), s2 = n * T + b.ev.ac, os = n * T + b.ev.mo + HEARD.snapAt;
    if (inside(s1)) s += `<g data-part="s1">${burst(s1, HEARD.s1, 1, 3)}</g>` + (labels ? text(X(s1 + 0.02), y - amp - 6, 'S1', 'xs b') : '');
    if (inside(s2)) s += `<g data-part="s2">${burst(s2, HEARD.s2, 0.85, 40)}</g>` + (labels ? text(X(s2 + 0.018), y - amp - 6, 'S2', 'xs b') : '');
    if (snap && inside(os)) s += `<g data-part="snap">${burst(os, HEARD.snap, 0.7, 70)}</g>`;
  }
  if (now != null) s += `<path data-now d="M${f(X(now * T))} ${y - amp} V${y + amp}" stroke="${BLUE}" stroke-width="2"/>`;
  return { svg: s, X, bottom: y + amp + 4 };
}

/* ---------- Where one squeeze's blood goes ---------- */
/** One squeeze counted out in 10 mL blocks: where they went. n blocks, two to a row. */
export function blocks(x, y, n, words, sub, part, op = 1) {
  let s = `<g data-part="${part}">` + text(x, y, words, 'sm b', 'start') + text(x, y + 23, sub, 'xs muted', 'start');
  for (let i = 0; i < n; i++) s += `<rect x="${x + (i % 2) * 62}" y="${y + 35 + Math.floor(i / 2) * 25}" width="58" height="21" rx="4" fill="${P.oxy.base}" fill-opacity="${op}" stroke="${P.oxy.line}" stroke-width="1.2"/>`;
  return s + '</g>';
}
/** rows: [{ words, now, was, part, back, delta }] in mL (bars only, no numbers); was draws a dashed outline of the
 *  bar before the change, delta names the change at the bar's end, at strength `op`. */
export function volumes(rows, { x = 236, y = 40, w = 232, max = 150, gap = 56, op = 1 } = {}) {
  return rows.map((r, i) => {
    const yy = y + i * gap, k = w / max;
    return `<g${r.part ? ` data-part="${r.part}"` : ''}>${text(x, yy, r.words, 'xs b', 'start')}<rect x="${x}" y="${yy + 8}" width="${f(Math.max(0, Math.min(max, r.now)) * k)}" height="17" rx="2" fill="${P.oxy.base}"${r.back ? ' fill-opacity=".55"' : ''}/>`
      + (r.was != null ? `<rect x="${x}" y="${yy + 8}" width="${f(Math.max(1, Math.min(max, r.was) * k))}" height="17" rx="2" fill="none" stroke="${P.ui.muted}" stroke-width="1.8" stroke-dasharray="5 4"/>` : '')
      + (r.delta ? `<g ${fade(op)}>${text(x + Math.min(max, Math.max(r.now, r.was || 0)) * k + 8, yy + 22, r.delta, 'xs b blue', 'start')}</g>` : '') + '</g>';
  }).join('');
}

/* ---------- The lesson's data and its two tabs ---------- */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const store = { cv: null, scen: {} };
/** A scenario's settings by name, from clinical-values.json; or settings as given. */
export const scen = x => ({ ...SETTINGS, ...(typeof x === 'string' ? store.scen[x]?.settings || {} : x || {}) });
/** A cited reference value by its id, from the same file: a picture that marks a reference number reads it here. */
export const cited = id => store.cv?.referenceValues?.find(v => v.id === id);
const errorPic = () => svg('The picture could not be drawn, because the lesson\'s data file did not load.', text(240, 54, 'The lesson data did not load.', 'sm b') + text(240, 84, 'Reload the page to try again.', 'xs muted'), { h: 110 });
export const need = fn => (...a) => store.cv ? fn(...a) : errorPic();
/** A picture that stands still. draw() returns { s, h }. */
export const still = (label, draw) => need(() => { const d = draw(); return svg(label, d.s, { h: d.h }); });
/** One beat, played slowly and round again; draw(phi, t) returns { s, h }, and the beat it drew if the player is to name the
 *  phases: before is then what the player says until systole. rest: the moment shown at rest. */
export const beating = (label, draw, { before, rest = 0.3, duration = 6000 } = {}) => ({ duration, loop: true, rest, render: need(t => { const phi = t + START, d = draw(phi, t); return { svg: svg(label, d.s, { h: d.h }), ...(d.readout ? { readout: d.readout } : {}), ...(before ? { stage: phaseAt(d.beat, phi, before) } : {}) }; }) });
/** A change: draw(e, words, t) with e from 0 (before) to 1 (after) and words the strength of the blue words; it returns
 *  { s, h, rows, head }: rows for the list under the picture, and what they are compared with ("Compared with normal"). */
export const changing = (label, draw, { stages, duration = 4600 } = {}) => ({ duration, stages, render: need(t => { const d = draw(ease.inOut(span(t, 0.08, 0.8)), span(t, 0.5, 0.8), t); return { svg: svg(label, d.s, { h: d.h }), readout: readout(d.rows.map(([k, dir, words]) => [k, dir, dir === 'same' ? 'no change' : words]), d.head) }; }) });
/** The words of a readout row that counts blood: how much one beat of the model moves now, and how much it did before. */
export const mL = (now, was) => `${Math.round(now)} mL in this model, was ${Math.round(was)}`;
/** 'up', 'down' or 'same', for a readout row, from two numbers. */
export const way = (now, was, tol = 0.04) => now > was * (1 + tol) + 1e-6 ? 'up' : now < was * (1 - tol) - 1e-6 ? 'down' : 'same';

const DIRECTION = { up: '↑ Expected to rise', down: '↓ Expected to fall', none: '↔ Expected to stay the same', variable: '↕ Can go either way' };
const MODEL_DIR = { up: '↑ higher', down: '↓ lower', same: '↔ no change' };
const near = (a, b) => Object.keys(SETTINGS).every(k => Math.abs(a[k] - b[k]) < 1e-6);
/** What a lesson passes to the kit beside its scenes: { before, onTab }. moment: the phi the tabs open on. picture(beat, normal, phi): { s, h, label }.
 *  results(beat): rows of [name, words]. needs: the scenarios the pictures use. extra(beat): more model values by name. */
export function valveTabs({ moment = 0.2, picture, results, needs = [], extra = () => ({}) }) {
  const inputs = () => $$('#explore [data-set]'), fmt = { hr: v => `${v} beats/min`, mitralArea: v => `${v} cm²`, mitralLeak: v => +v ? `${v} cm²` : 'none', aorticLeak: v => +v ? `${v} cm²` : 'none', arteries: v => `${Math.round(v * 100)}% of normal`, veins: v => `${Math.round(v * 100)}% of normal`, atrial: v => +v ? `${Math.round(v * 100)}% of normal` : 'none: it quivers', grip: v => `${Math.round(v * 100)}% of normal`, lvRemodel: v => +v ? `${Math.round(v * 100)}% of the model's most` : 'not stretched', laRemodel: v => +v ? `${Math.round(v * 100)}% of the model's most` : 'not stretched' };
  const settings = () => ({ ...SETTINGS, ...Object.fromEntries(inputs().map(i => [i.dataset.set, +i.value])) });
  const setAll = s => inputs().forEach(i => { i.value = s[i.dataset.set]; });
  const snap = s => { const o = { ...s }; for (const i of inputs()) { const st = +i.step || 1, lo = +i.min || 0; if (i.type === 'range') o[i.dataset.set] = +(lo + Math.round((s[i.dataset.set] - lo) / st) * st).toFixed(4); } return o; };
  let state = 'normal';
  const stateOf = id => store.cv.states.find(s => s.id === id), settingsOf = id => id === 'normal' ? scen({}) : scen(stateOf(id)?.scenario);
  function sync() {
    const s = settings(), is = x => near(s, snap(x));
    $('#preset').value = is(scen({})) ? 'normal' : Object.keys(store.scen).find(id => is(scen(id))) || 'custom';
    state = is(scen({})) ? 'normal' : store.cv.states.find(st => st.scenario && is(settingsOf(st.id)))?.id || 'custom';
    $('#clinical-state').value = state;
  }
  function update() {
    if (!store.cv) return;
    const s = settings(), b = leftBeat(s), g = leftBeat({ hr: s.hr }), phi = +$('#moment').value / 100 + START, d = picture(b, g, phi), pic = () => svg(d.label, d.s, { h: d.h });   // drawn once for each tab: a picture's ids are its own
    for (const i of inputs()) { const o = $(`output[for="${i.id}"]`); if (o) o.textContent = (fmt[i.dataset.set] || String)(i.value); }
    const m = b.at(phi * b.T);
    $('#moment-out').textContent = m.qa > 1 ? 'blood leaving for the aorta' : m.qm > 1 ? 'the ventricle filling' : phi < 0 ? 'just before the squeeze' : m.sq > 0.02 ? 'the ventricle squeezing or relaxing' : 'between flows';
    $('#explore-visual').innerHTML = pic();
    $('#model-results').innerHTML = `<b>${esc(s.hr)} beats a minute.</b> ${results(b).map(([k, x]) => `${esc(k)}: <span data-out="${esc(k)}">${esc(x)}</span>`).join(' · ')}.`;
    clinical(b, pic);
  }
  const shown = (v, x) => x.toFixed(v.decimals ?? 0), pos = v => { const [lo, hi] = v.scale; return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
  function clinical(b, pic) {
    const st = stateOf(state), vals = { ...b.values, ...extra(b) }, base = leftBeat({}), norm = { ...base.values, ...extra(base) };
    $('#clinical-visual').innerHTML = pic();
    $('#state-summary').textContent = state === 'normal' ? 'Normal valve: the teaching model at its starting settings.' : st ? `${st.label}. ${st.summary}` : 'Custom settings from Explore freely (illustrative). No cited state matches, so no expected directions are shown.';
    $('#state-evidence').innerHTML = st ? `<p>${esc(st.context || '')}</p><p>${esc(st.where)} [${esc(st.source)}]</p>` : '<p>No cited state is selected.</p>';
    for (const v of store.cv.values) {
      const row = document.querySelector(`[data-cv="${v.id}"]`), x = vals[v.modelKey], y = +shown(v, x), px = pos(v)(x);
      const cat = v.categories?.find(c => (c.lower == null || y >= c.lower) && (c.upper == null || y < c.upper));
      row.querySelector('.reading').textContent = `${shown(v, x)} ${v.unit}`;
      row.querySelector('.status').textContent = v.categories ? `Model: ${cat ? `in the ${cat.label} category` : 'no leak'}` : `Model: ${y < v.low ? 'below' : y > v.high ? 'above' : 'inside'} the cited range`;
      const mk = row.querySelector('.marker'); mk.setAttribute('x1', px); mk.setAttribute('x2', px);
      const dir = row.querySelector('.direction'), d = st?.shifts?.[v.id];
      dir.textContent = state === 'normal' ? '' : d ? `${DIRECTION[d]} (${st.label.toLowerCase()})` : `No direction stated by the cited sources · the model's own direction: ${MODEL_DIR[way(x, norm[v.modelKey], 0.005)]}`;
      dir.classList.toggle('quiet', !d);
    }
  }
  function build() {
    const cv = store.cv, sel = $('#clinical-state');
    $('#disclaimer').textContent = cv.disclaimer;
    sel.innerHTML = '<option value="normal">Normal valve</option>' + cv.states.filter(s => s.scenario).map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('') + '<option value="custom">Custom settings from Explore freely</option>';
    const go = id => { setAll(snap(settingsOf(id))); sync(); state = id; sel.value = id; update(); };
    sel.addEventListener('change', e => e.target.value === 'custom' ? sync() : go(e.target.value));
    $('#clinical-reset').addEventListener('click', () => go('normal'));
    for (const v of cv.values) {
      const p = pos(v), row = document.createElement('div'), left = document.createElement('div'), right = document.createElement('div'), cite = document.createElement('div');
      row.className = 'value-row'; row.dataset.cv = v.id; cite.className = 'citation';
      left.innerHTML = '<h3></h3><div class="reading"></div><div class="status"></div><div class="direction"></div>';
      left.querySelector('h3').textContent = v.label;
      right.innerHTML = `<svg class="gauge" viewBox="0 0 400 46" role="img"><path class="track" d="M20 23 H380"/><rect class="band" x="${p(v.low)}" y="12" width="${f(p(v.high) - p(v.low))}" height="22"/><path class="limit" d="M${p(v.low)} 6 V40 M${p(v.high)} 6 V40"/><line class="marker" x1="20" x2="20" y1="4" y2="42"/></svg><div class="key"></div>`;
      right.querySelector('svg').setAttribute('aria-label', `${v.label}: ${v.bandName || 'the cited range'} as a shaded band, and a blue marker for the teaching model`);
      right.querySelector('.key').textContent = `${v.bandName ? v.bandName[0].toUpperCase() + v.bandName.slice(1) : 'Cited range'} ${v.display || `${v.low} to ${v.high}`} ${v.unit} (shaded) · bar runs ${shown(v, v.scale[0])} to ${shown(v, v.scale[1])} · blue line: model`;
      cite.textContent = `${v.excerpt ? `"${v.excerpt}" ` : ''}${v.where} [${v.source}]${v.note ? ` · ${v.note}` : ''}`;
      row.append(left, right, cite); $('#value-rows').append(row);
    }
    if (cv.referenceValues?.length) $('#more-values').innerHTML = cv.referenceValues.map(v => `<li><b>${esc(v.label)}</b>: ${esc(v.display || `${v.low} to ${v.high}`)} ${esc(v.unit)}. ${esc(v.where)} [${esc(v.source)}]</li>`).join('');
    for (const [id, c] of Object.entries(cv.sources)) { const li = document.createElement('li'); li.textContent = `[${id}] ${c}`; $('#sources').append(li); }
    const pre = $('#preset');
    pre.innerHTML = '<option value="normal">Normal valve</option>' + Object.entries(store.scen).map(([id, c]) => `<option value="${esc(id)}">${esc(c.label)}</option>`).join('') + '<option value="custom">Custom settings</option>';
    pre.addEventListener('change', e => { if (e.target.value !== 'custom') setAll(snap(scen(e.target.value === 'normal' ? {} : e.target.value))); sync(); update(); });
    inputs().forEach(i => i.addEventListener('input', () => { sync(); update(); }));
    $('#moment').addEventListener('input', update);
    $('#reset').addEventListener('click', () => { setAll(snap(scen({}))); sync(); update(); });
    $('#moment').value = Math.round((moment - START) * 100);
    setAll(snap(scen({}))); sync(); update();
  }
  async function load() {
    const all = $$('#clinical select, #clinical button, #explore select, #explore input, #explore button');
    all.forEach(el => { el.disabled = true; });
    try {
      const res = await fetch('./clinical-values.json');
      if (!res.ok) throw new Error(`status ${res.status}`);
      const cv = await res.json();
      for (const k of needs) if (!cv.modelBaseline?.scenarios?.[k]?.settings) throw new Error(`no scenario ${k}`);
      store.cv = cv; store.scen = cv.modelBaseline.scenarios;
      build();
      all.forEach(el => { el.disabled = false; });
    } catch (err) {
      store.cv = null;
      $('#disclaimer').textContent = 'Reference values could not be loaded.';
      $('#load-error').hidden = false;
      $('#load-error').textContent = `The reference file did not load (${err.message}). Reload the page to try again; the pictures and Explore freely need its model settings.`;
    }
  }
  return { before: load, onTab: { clinical: update, explore: update } };
}
