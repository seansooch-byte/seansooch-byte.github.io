// Lesson 48: every picture. One clot, followed downstream.
//   the artery     the kit's own plaque and clot (/lab/kit/plaque.js), large (steps 2, 3, 12)
//   the wall       a block of the left ventricle's wall under that artery, its muscle drawn cell by cell (steps 4, 5)
//   the board      that block, small, over the two things a hospital can read: the ECG and troponin (steps 9 to 11, 13, and
//                  every clinical state and setting of Explore)
//   on their own   the ECG over the wall it reads (step 6), one dying cell over the troponin curve (step 7), and four causes
//                  that injure one heart (step 8)
//
// Expected behaviour:
//   - model.js says what each hour looks like. The clot, the cells, the ECG and the curve of one picture are all read from
//     the same event, so they cannot disagree.
//   - A cell is alive (its nucleus shows), short of blood (dusky) or dead (pale, its nucleus gone). Both spread from the inner
//     layer outward, as far as the model says. So the outermost row is dusky or dead only while the ST segment is raised,
//     which is the rule step 6 teaches, and "short of blood" always points at a dusky cell.
//   - Troponin leaves heart muscle and nothing else: whatever the cause in step 8, the beads start from the heart.
//   - Teal is troponin. Blue is only what this step changed.
import { svg, text, ease, span, clamp, lerp, readout } from '/lab/kit/draw.js';
import { P, f, mix, leader, arrowFixed, artGhost, sampleAlong } from '/lab/kit/art/core.js';
import { heartExterior, heartIcon } from '/lab/kit/art/heart.js';
import { lungsFrontal } from '/lab/kit/art/lung.js';
import { kidneySection } from '/lab/kit/art/kidney.js';
import { rbcMark } from '/lab/kit/art/blood.js';
import { TEAR, ALONG, HEALTHY, alongFrame, ringAt, along, across, surface, clotSize, coreTop, room, roomBar, plateletAt, frac, hash, part, op, poly, range } from '/lab/kit/plaque.js';
import { EVENTS, SPAN, SHOWS, eventAt, blockAt, shortAt, reachOf } from './model.js';

const INK = P.ui.ink, BLUE = P.ui.blue, WHITE = P.ui.white, MUTED = P.ui.muted, TEAL = P.ui.teal, PURPLE = P.ui.purple;
const tag = (x, y, words, to, { anchor = 'middle', cls = 'sm b', from } = {}) => leader(from || [x, y + (to[1] > y ? 7 : -17)], to, { elbow: false }) + text(x, y, words, cls, anchor);
const blue = (x, y, words, a = 1, anchor = 'middle') => op(a, `<g data-delta>${text(x, y, words, 'sm b blue', anchor)}</g>`);
const two = (x, y, a, b, cls = 'sm b', anchor = 'start') => text(x, y, a, cls, anchor) + text(x, y + 21, b, cls, anchor);
const via = (pts, t) => { const n = pts.length - 1, q = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(q)), k = q - i; return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]; };

// The plaque of lesson 47's step 11, torn. clot: how much of the passage it fills.
const torn = clot => ({ size: 0.6, core: 0.9, cap: 0.06, tear: 1, clot, ldl: 1 }), WHOLE = { ...torn(0), tear: 0 }, wall = clot => ({ ...torn(clot), tear: clamp(clot * 9, 0, 1) });

/* ---------- heart muscle, cell by cell ---------- */
const LIVE = P.myo.cut, DUSKY = mix(P.myo.lo, P.deoxy.base, 0.42), DEAD = mix(P.myelin.lo, P.myo.hi, 0.2);
// A sheet of cells from y0 (the outer layer) to y1 (the inner), as the event e leaves it: each row as short of blood as the model
// says its depth is. edge: where the starved part begins, or null for all of it.
function cells({ x0, x1, y0, y1, rows, gap, edge = null, e }) {
  const th = (y1 - y0) / rows, { dead } = e, short = Array.from({ length: rows }, (_, r) => Math.min(1, 2.4 * shortAt(e, 1 - (r + 0.5) / rows))); let body = '', nuclei = '';
  for (let r = 0; r < rows; r++) for (let c = -1; c * gap < x1 - x0 + gap; c++) {
    const x = x0 + c * gap + (r % 2) * gap / 2, y = y0 + (r + 0.5) * th, lean = lerp(-5, 5, (r + 0.5) / rows), mid = x + gap / 2, deep = 1 - (r + 0.5) / rows;
    const inside = edge === null ? 1 : clamp((mid - edge - 34 * (1 - deep)) / 26, 0, 1), reach = dead * (edge === null ? 1 : clamp((mid - edge) / 74, 0, 1)) * (1 + 0.1 * (hash(r * 17 + c) - 0.5));
    const gone = clamp((reach - deep) * rows * 0.9 + 0.5, 0, 1) * (dead > 0.01 ? 1 : 0), low = short[r] * inside * (1 - gone);
    const fill = mix(mix(LIVE, DUSKY, 0.85 * low), DEAD, gone), line = mix(mix(P.myo.line, P.deoxy.line, 0.6 * low), P.ui.ghost, gone);
    body += `<path transform="translate(${f(mid)} ${f(y)}) rotate(${f(lean)})" d="M${f(-gap / 2 + 1.5)} 0 q2 ${f(-th * 0.44)} 9 ${f(-th * 0.44)} H${f(gap / 2 - 10.5)} q7 0 9 ${f(th * 0.44)} q-2 ${f(th * 0.44)} -9 ${f(th * 0.44)} H${f(-gap / 2 + 10.5)} q-7 0 -9 ${f(-th * 0.44)} Z" fill="${fill}" stroke="${line}" stroke-width="1.2"${gone > 0.5 ? ' stroke-dasharray="3.4 2.6"' : ''}/>`;
    if (gone < 0.98) nuclei += `<ellipse cx="${f(mid)}" cy="${f(y)}" rx="${f(Math.min(6.4, th * 0.42))}" ry="${f(Math.min(3.4, th * 0.24))}" fill="${mix(P.nucleus.base, fill, gone)}"/>`;
  }
  return `<rect x="${x0}" y="${f(y0 - 2)}" width="${x1 - x0}" height="${f(y1 - y0 + 4)}" fill="${mix(P.myo.hi, P.myo.lo, 0.12)}"/>` + body + nuclei;
}

/* ---------- the block of wall under its artery ---------- */
const SMALL = { frame: alongFrame({ cx: 110, iel: 102, k: 0.3, x0: 0, x1: 330 }), deep: 227, foot: 243, rows: 9, gap: 47, up: 24, down: [206, 286], edge: 104 };
const LARGE = { frame: alongFrame({ cx: 112, iel: 128, k: 0.36, x0: 0, x1: 330 }), deep: 322, foot: 344, rows: 12, gap: 47, up: 22, down: [214, 290], edge: 110 };
function block(G, e, { flow = 0, id = 'w' } = {}) {
  const F = G.frame, y0 = F.coat[1], H = G.deep - y0, at = k => y0 + k * H, s = e.plaque ? wall(e.block) : HEALTHY, clip = `ax-${id}-block`;
  const tint = mix(P.oxy.base, P.deoxy.base, 0.75 * e.short), wide = 1 - 0.35 * e.short;
  // one branch: a trunk through the wall with a twig on each side at three depths
  const branch = (x, col, w) => {
    const trunk = `M${x} ${f(F.iel - 1)} C${x} ${f(at(0.3))} ${x + 7} ${f(at(0.5))} ${x + 3} ${f(at(0.92))}`, spots = sampleAlong(trunk, 21), pt = k => spots[Math.round(k * (spots.length - 1))];
    const twigs = [[0.34, -1], [0.48, 1], [0.64, -1], [0.78, 1], [0.93, -1], [0.99, 1]].map(([k, d]) => { const [a, b] = pt(k); return `M${f(a)} ${f(b)} q${d * 12} 3 ${d * 32} ${f(H * 0.05)}`; }).join(' ');
    return [[P.artery.line, 4.6], [P.artery.hi, 3.2], [col, 0]].map(([c, g]) => `<path d="${twigs}" stroke="${c}" stroke-width="${f(2.2 * w + g * 0.55)}"/><path d="${trunk}" stroke="${c}" stroke-width="${f(6.4 * w + g)}"/>`).join('');
  };
  return `<defs><clipPath id="${clip}"><rect x="0" y="${f(y0 - 1)}" width="330" height="${f(G.foot - y0 + 1)}"/></clipPath></defs>`
    + `<g clip-path="url(#${clip})">` + part('muscle dead short', cells({ x0: 0, x1: 330, y0, y1: G.deep, rows: G.rows, gap: G.gap, edge: G.edge, e }))
    + part('chamber', `<rect x="0" y="${G.deep}" width="330" height="${G.foot - G.deep}" fill="${P.oxy.base}"/><path d="M0 ${G.deep} H330" stroke="${P.myo.line}" stroke-width="1.75"/>`) + '</g>'
    + along(s, { frame: F, flow, id })
    + part('branches', `<g fill="none" stroke-linecap="round">${branch(G.up, P.oxy.base, 1)}${G.down.map(x => branch(x, tint, wide)).join('')}</g>`)
    + `<path d="M0 ${f(F.top)} H330 V${G.foot} H0 Z" fill="none" stroke="${P.myo.line}" stroke-width="1.5"/>`;
}
// The blood that gets past the clot: an arrow as thick as the flow is large.
const past = (y, flow) => part('flow', flow < 0.005 ? `<path d="M340 ${y - 9} V${y + 9}" stroke="${P.ui.red}" stroke-width="4" stroke-linecap="round"/>` : arrowFixed([338 + 11 * flow, y], [394, y], { col: P.oxy.base, w: 1.6 + 22 * flow, head: { l: 14, w: 10 + 26 * flow } }));
const flowWord = flow => flow > 0.8 ? 'full flow' : flow > 0.13 ? 'less flow' : flow > 0.005 ? 'a trickle' : 'no flow';
// Where the words "short of blood" point: the middle of what is dusky, between the dead cells and the ones that have enough.
const duskyAt = (G, x, e) => [x, lerp(G.deep, G.frame.coat[1], (e.dead + Math.max(e.dead, reachOf(e, 0.05))) / 2)];
const clotTag = (F, e, y) => { const [x, yy] = F.at(TEAR, surface(TEAR, torn(e.block)) + clotSize(torn(e.block)).tall * 0.6); return op(span(e.block, 0.02, 0.1), tag(x + 4, y, 'clot', [x, yy])); };

/* ---------- the ECG ---------- */
// One heartbeat, u from 0 to 1. st lifts or lowers the stretch between the spike and the T wave.
const bell = (u, m, w) => Math.exp(-(((u - m) / w) ** 2)), ST = [0.36, 0.52];
const ecgAt = (u, st = 0) => 0.13 * bell(u, 0.15, 0.03) - 0.12 * bell(u, 0.275, 0.011) + bell(u, 0.3, 0.013) * (1 + 0.1 * Math.max(0, st)) - 0.24 * bell(u, 0.327, 0.012) + 0.24 * bell(u, 0.6, 0.055)
  + 0.42 * st * ease.inOut(span(u, 0.318, 0.37)) * (1 - ease.inOut(span(u, 0.52, 0.74)));
function ecg({ x0, x1, y, h, st = 0, was = null, beats = 1, w = 2.6 }) {
  const X = q => lerp(x0, x1, q / beats), Y = v => y - v * h, trace = (s, a, b) => range(a, b, Math.round((b - a) * 170)).map(q => [X(q), Y(ecgAt(frac(q), s))]);
  const seg = Array.from({ length: Math.ceil(beats) }, (_, i) => [i + ST[0] - 0.03, Math.min(beats, i + ST[1])]).filter(([a, b]) => b > a + 0.05), moved = Math.abs(st) > 0.04, off = was !== null && Math.abs(st - was) > 0.04;
  return part('ecg', `<path d="${poly(trace(st, 0, beats - 0.0001))}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`)
    + (off ? artGhost(poly(trace(was, 0.33, Math.min(beats, 0.74)))) : '')
    + part('st', seg.map(([a, b]) => `<path d="${poly(trace(st, a, b))}" fill="none" stroke="${moved ? BLUE : INK}" stroke-width="${f(w + 2.2)}" stroke-linejoin="round" stroke-linecap="round"/>`).join(''));
}
const ruled = (x, y, w, h, step) => { let d = ''; for (let i = 0; i * step <= w + 0.1; i++) d += `M${f(x + i * step)} ${y} V${y + h} `; for (let i = 0; i * step <= h + 0.1; i++) d += `M${x} ${f(y + i * step)} H${x + w} `; return `<path d="${d}" stroke="${mix(P.oxy.hi, WHITE, 0.74)}" stroke-width="1" fill="none"/>`; };

/* ---------- troponin in the blood ---------- */
// Drawn on a stretched scale so that the limit stands clear of the floor. ev is followed to the hour now.
function curve({ x0, x1, y, h, ev, now, was = null }) {
  const X = q => lerp(x0, x1, q / SPAN), Y = v => y - h * (Math.max(0, v) / 7) ** 0.72, pts = (e, to) => range(0, to, Math.max(2, Math.round(to * 1.5))).map(q => [X(q), Y(eventAt(e, q).troponin)]), here = [X(now), Y(eventAt(ev, now).troponin)];
  return `<path d="M${x0} ${y - h} V${y} H${x1}" fill="none" stroke="${INK}" stroke-width="1.5"/>${[1, 2, 3].map(d => `<path d="M${f(X(d * 24))} ${y} v5" stroke="${INK}" stroke-width="1.5"/>` + text(X(d * 24) - (d === 3 ? 5 : 0), y + 21, d, 'xs')).join('')}${text(x0 - 6, y + 21, 'day', 'xs muted', 'end')}`
    + part('limit', `<path d="M${x0} ${f(Y(1))} H${x1}" stroke="${MUTED}" stroke-width="1.8" stroke-dasharray="2 4"/>`)
    + (was ? artGhost(poly(pts(was, SPAN))) : '')
    + part('troponin', `<path d="${poly(pts(ev, now))}" fill="none" stroke="${TEAL}" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${f(here[0])}" cy="${f(here[1])}" r="5" fill="${TEAL}" stroke="${WHITE}" stroke-width="1.5"/>`);
}
const limitWord = (x, y, h) => text(x, y - h * (1 / 7) ** 0.72 + 6, 'limit', 'xs muted', 'end');

/* ---------- the board ---------- */
// The two readings under the block: the ECG at this hour, and troponin up to it. was: the event drawn dashed beside it.
const readings = (e, ev, hours, was) => `<path d="M0 253 H480 M228 253 V414" stroke="${P.ui.rule}" stroke-width="1"/>` + text(4, 274, 'ECG', 'xs b', 'start') + text(240, 274, 'troponin', 'xs b teal', 'start')
  + ecg({ x0: 4, x1: 216, y: 376, h: 72, st: e.st, was: was ? eventAt(was, hours).st : null }) + curve({ x0: 292, x1: 474, y: 388, h: 92, ev, now: hours, was }) + limitWord(286, 388, 92);
const deadTag = [306, 219];
// said: what changed, in blue: about the muscle (what died can depend on the hour), the ST segment and troponin.
function board(label, ev, hours, { was = null, flow = 0, id = 'b', said = {}, a = 1 } = {}) {
  const e = eventAt(ev, hours), starved = span(e.short, SHOWS, SHOWS + 0.04) * (1 - span(e.dead, 0.72, 0.86)), dies = clamp(e.dead * 14, 0, 1);
  return svg(label, block(SMALL, e, { flow, id }) + clotTag(SMALL.frame, e, 17) + past(72, e.flow) + text(402, 78, flowWord(e.flow), e.flow > 0.8 ? 'xs' : 'xs b blue', 'start')
    + op(starved, tag(342, 136, 'short of blood', duskyAt(SMALL, 300, e), { anchor: 'start', from: [338, 131] }) + (said.alive ? blue(342, 158, said.alive, a, 'start') : ''))
    + (said.back && hours > 0 ? op(1 - starved, blue(342, 136, said.back, 1, 'start')) : '')
    + op(dies, tag(342, 200, 'dead muscle', deadTag, { anchor: 'start', from: [338, 195] }) + (said.dead ? blue(342, 222, typeof said.dead === 'function' ? said.dead(e) : said.dead, 1, 'start') : ''))
    + readings(e, ev, hours, was) + (said.st ? blue(216, 294, said.st, a, 'end') : '') + (said.troponin ? blue(474, 274, said.troponin, said.dead ? span(hours, 1.5, 8) : a, 'end') : ''), { h: 414 });
}
// A change step on the board: before the clot, then the clot, then the hours after it. hoursAt: the step's own clock.
const GROWS = [0.06, 0.3], onAndOn = t => SPAN * span(t, 0.32, 1) ** 1.7, HOURS_ON = [[0.32, 'the first hours'], [0.62, 'days later']];
const during = (ev, t) => t < GROWS[1] ? { block: ev.block * ease.inOut(span(t, ...GROWS)) } : ev;
// How far the blood has moved by t: the flow of every moment before it, added up.
const moved = (ev, t, hoursAt) => { const n = 40, k = Math.floor(t * n), flow = q => 1 - blockAt(during(ev, q), hoursAt(q)); let sum = (t - k / n) * flow(t); for (let i = 0; i < k; i++) sum += flow((i + 0.5) / n) / n; return 1.1 * sum; };
const change = (label, ev, said, rows, { hoursAt = onAndOn, then = HOURS_ON } = {}) => ({ duration: ev.spells ? 8200 : 6400, stages: [[0, 'before the clot'], [GROWS[0], 'the clot grows'], ...then],
  render: t => ({ svg: board(label, during(ev, t), hoursAt(t), { was: EVENTS.none, flow: moved(ev, t, hoursAt), said, a: span(t, 0.28, 0.4) }), readout: readout(rows, 'Compared with before the clot') }) });
// Unstable angina's clock: it runs through a spell slowly, through the days after it fast, and stops inside the next spell.
const [FIRST, NEXT] = EVENTS.angina.spells, SPELLS = [[0.3, 0], [0.46, FIRST[1]], [0.6, FIRST[1] + 0.4], [0.66, FIRST[1] + 0.6], [0.82, NEXT[0] - 0.2], [0.9, NEXT[0]], [1, SPAN]];
const spellClock = t => { const i = SPELLS.findIndex(([at]) => t <= at); if (i < 1) return i ? SPAN : 0; const [[a, x], [b, y]] = [SPELLS[i - 1], SPELLS[i]]; return lerp(x, y, (t - a) / (b - a)); };

/* ---------- the steps ---------- */
const FEEDS = 'M143 100 C158 92 180 104 188 130 C194 156 186 188 168 208 C152 202 141 178 138 152 C135 130 134 112 143 100 Z';
const flow = { duration: 3200, loop: true, rest: 0.3, render: t => {
  const x = 84, y = 22, k = 1.5, h = heartExterior({ x, y, s: k, beat: 0.7 * Math.sin(Math.PI * clamp(frac(t * 2) / 0.42, 0, 1)) ** 2, sa: false, key: 'ext' }), pic = p => [x + p[0] * k, y + p[1] * k], { lad } = h.geometry.coronary;
  return svg('The heart from the front, beating. The left anterior descending artery runs down its front, with blood moving along it toward the tip. A dashed line marks the area of muscle that this one artery feeds.',
    h.svg + `<g transform="translate(${x} ${y}) scale(${k})">` + part('territory', `<path d="${FEEDS}" fill="${WHITE}" fill-opacity=".26" stroke="${INK}" stroke-width="1.5" stroke-dasharray="4 3.4"/>`) + part('coronary', `<path d="${lad}" fill="none" stroke="${P.artery.line}" stroke-width="7" stroke-linecap="round"/><path d="${lad}" fill="none" stroke="${P.oxy.base}" stroke-width="4.8" stroke-linecap="round"/><path d="${lad}" fill="none" stroke="${WHITE}" stroke-width="1.9" stroke-linecap="round" stroke-dasharray="4 8" stroke-dashoffset="${f(-24 * t)}"/>`) + '</g>'
    + tag(196, 22, 'aorta', [h.at.aorta[0] - 4, h.at.aorta[1] + 8], { from: [222, 24] })
    + two(8, 344, 'left anterior', 'descending artery') + leader([112, 326], pic([155, 160]), { elbow: false }) + two(474, 344, 'the muscle', 'it feeds', 'sm b', 'end') + leader([428, 326], pic([184, 160]), { elbow: false }), { h: 376 });
} };
const plaque = { duration: 4400, render: t => {
  const s = { ...WHOLE, tear: ease.inOut(span(t, 0.4, 0.75)) }, [tx, ty] = ALONG.at(TEAR, surface(TEAR, s));
  return svg('The coronary artery cut lengthwise. A plaque with a large yellow core bulges from its lower wall under a thin pale cap. The cap splits, and blood reaches the core.',
    along(s, { flow: t * 0.6, id: 'pl' }) + text(14, 24, 'blood flows →', 'sm b', 'start') + blue(466, 24, 'the cap tears', span(t, 0.5, 0.7), 'end') + tag(108, 352, 'plaque', [ALONG.at(-0.62, 0)[0], ALONG.at(0, 16)[1]]) + tag(254, 352, 'fatty core', [240, ALONG.at(0, 18)[1]]) + tag(396, 352, 'thin cap', [ALONG.at(0.42, 0)[0], ALONG.at(0.42, lerp(coreTop(0.42, s), surface(0.42, s), 0.6))[1]]), { h: 364 });
} };
const clot = { duration: 5200, render: t => {
  const s = torn(0.9 * ease.inOut(span(t, 0.16, 1))), [tx, ty] = ALONG.at(TEAR, surface(TEAR, s)), r = room(s); let fly = '';
  for (let i = 0; i < 18; i++) { const k = span(t, 0.03 * i, 0.26 + 0.03 * i), y0 = 112 + 70 * hash(i + 3); if (k <= 0 || k >= 1) continue; const [x, y] = via([[-16 - 20 * hash(i), y0], [tx - 92, lerp(y0, ty - 30, 0.5)], [tx + 14 * (hash(i + 8) - 0.5), ty + 4]], ease.inOut(k)); fly += plateletAt(x, y, 6, k > 0.8 ? 1 : 0, i); }
  return svg('The coronary artery cut lengthwise, its cap torn. Platelets drift in, stick at the tear and pile up, threads of fibrin bind them and trap red cells, and the clot grows until it nearly closes the passage. A bar for the room left for blood shrinks.',
    along(s, { flow: 0.8 * (t - 0.4 * t * t), id: 'cl', extra: part('platelets', fly) }) + text(14, 24, 'blood flows →', 'sm b', 'start') + blue(466, 24, 'the clot closes in', span(t, 0.45, 0.65), 'end') + roomBar(336, r, { was: room(WHOLE) }), { h: 366 });
} };

const CUT = { block: 0.94 };
const wallWords = e => text(342, 62, flowWord(e.flow), e.flow > 0.8 ? 'xs' : 'xs b blue', 'start');
const ischemia = { duration: 5000, stages: [[0, 'before the clot'], [0.1, 'the clot grows'], [0.62, 'short of blood']], render: t => {
  const e = eventAt({ block: CUT.block * ease.inOut(span(t, 0.1, 0.62)) }, 0), F = LARGE.frame, bar = Math.min(1, e.flow / 0.35);
  return svg('A block cut from the wall of the left ventricle, with a coronary artery along its outside and branches diving into the muscle. As a clot fills the artery, the branches beyond it lose their color and the muscle they feed turns dusky, the inner layers most. A thin outer layer stays pink, and so does the muscle fed from before the clot.',
    block(LARGE, e, { flow: 0.9 * t * (1 - 0.5 * t), id: 'is' }) + clotTag(F, e, 20) + past(90, e.flow) + wallWords(e)
    + two(342, 166, 'heart muscle', 'cells', 'sm b') + leader([338, 162], [312, 176], { elbow: false }) + op(clamp(e.short * 2, 0, 1), blue(342, 238, '↓ less oxygen', 1, 'start')) + text(342, 339, 'heart’s chamber', 'xs muted', 'start')
    + part('oxygen', text(4, 376, 'oxygen arriving', 'sm b', 'start') + `<rect x="160" y="361" width="${f(310 * bar)}" height="18" fill="${P.oxy.base}"/>`) + `<rect x="160" y="361" width="310" height="18" fill="none" stroke="${MUTED}" stroke-width="1.6" stroke-dasharray="5 4"/>` + text(470, 400, 'dashes: what resting muscle needs', 'xs muted', 'end'), { h: 408 });
} };
const injury = { duration: 5600, stages: [[0, 'the clot has just formed'], [0.12, 'time passes']], render: t => {
  const h = 12 * span(t, 0.12, 1), e = eventAt(CUT, h), F = LARGE.frame;
  return svg('The same block of wall, its artery still nearly closed. With time, muscle cells die: first the innermost layer, next to the chamber, then the layers outside it. Dead cells turn pale and lose their nuclei. A few layers over them are dusky, short of blood and still alive, and the outermost stay pink.',
    block(LARGE, e, { flow: 0.1 * t, id: 'in' }) + clotTag(F, e, 20) + past(90, e.flow) + wallWords(e)
    + tag(342, 192, 'short of blood,', duskyAt(LARGE, 306, e), { anchor: 'start', from: [338, 187] }) + text(342, 213, 'still alive', 'sm b', 'start') + op(span(t, 0.2, 0.34), blue(342, 278, '↑ dead muscle', 1, 'start') + leader([338, 273], [306, lerp(312, 288, span(t, 0.3, 0.8))], { elbow: false })) + text(342, 339, 'heart’s chamber', 'xs muted', 'start')
    + text(4, 376, 'time blocked', 'sm b', 'start') + part('time', `<rect x="160" y="361" width="${f(310 * h / 12)}" height="18" fill="${mix(P.ui.ink, WHITE, 0.25)}"/>`) + `<rect x="160" y="361" width="310" height="18" fill="none" stroke="${MUTED}" stroke-width="1.2"/>` + text(160, 400, 'minutes', 'xs muted', 'start') + text(470, 400, 'hours', 'xs muted', 'end'), { h: 408 });
} };
// The rule the change steps rest on, shown both ways: first only the inner layers run short, then the whole wall does.
const ecgStep = { duration: 6800, stages: [[0, 'a healthy heartbeat'], [0.16, 'the inner layers run short'], [0.56, 'the whole wall runs short']], render: t => {
  const e = eventAt({ block: lerp(EVENTS.nstemi.block * ease.inOut(span(t, 0.16, 0.4)), 1, ease.inOut(span(t, 0.56, 0.86))) }, 0), y = 214, h = 150, x0 = 12, x1 = 468, X = u => lerp(x0, x1, u), up = Math.max(0, e.st), inner = span(-e.st, 0.2, 0.33), all = span(e.st, 0.5, 0.85);
  return svg('One heartbeat as an ECG draws it: a small bump, a tall narrow spike, a flat stretch called the ST segment and a rounded wave. Below it, a strip of the heart’s wall. First only its inner layers turn dusky, and the ST segment sinks a little below its old level, dashed. Then the whole thickness turns dusky, and the ST segment lifts well above it.',
    ruled(0, 32, 480, 224, 16) + ecg({ x0, x1, y, h, st: e.st, was: 0, w: 3.4 })
    + tag(X(0.15), 120, 'atria fire', [X(0.15), y - 24]) + text(X(0.3) - 14, 66, 'ventricles fire', 'sm b', 'end') + leader([X(0.3) - 10, 60], [X(0.3) - 3, 74], { elbow: false }) + tag(X(0.6) + 44, 246, 'ventricles recover', [X(0.6) + 6, y - 24 - 26 * e.st], { from: [X(0.6) + 30, 229] })
    + tag(X(0.44), 128 - 26 * up, 'ST segment', [X(0.44), y - 7 - 63 * e.st]) + blue(468, 24, '↓ it sinks a little', inner, 'end') + blue(468, 24, '↑ the ST segment is raised', all, 'end') + text(4, 24, 'one heartbeat', 'sm b', 'start')
    + `<clipPath id="ax-ecgwall"><rect x="0" y="272" width="480" height="78"/></clipPath><g clip-path="url(#ax-ecgwall)">${part('muscle', cells({ x0: 0, x1: 480, y0: 272, y1: 350, rows: 6, gap: 54, e }))}</g><rect x="0" y="272" width="480" height="78" fill="none" stroke="${P.myo.line}" stroke-width="1.5"/>`
    + text(4, 374, 'the heart’s wall', 'sm b', 'start') + blue(476, 374, 'inner layers short of blood', inner, 'end') + blue(476, 374, 'short of blood right through', all, 'end'), { h: 384 });
} };

// One muscle cell over a capillary. Troponin sits along its thin filaments until the cell dies.
// The clock runs slowly at first, so that the hours before the limit can be watched; the player's word turns when the curve does.
const clock = t => SPAN * t ** 2.6, crossed = range(0, 1, 500).find(t => eventAt(EVENTS.nstemi, clock(t)).troponin > 1);
const troponin = { duration: 7200, stages: [[0, 'the artery has just closed'], [0.08, 'the first hours'], [crossed, 'over the limit'], [0.7, 'days later']], render: t => {
  const now = clock(t), e = eventAt(EVENTS.nstemi, now), gone = span(t, 0.04, 0.4), LINES = [54, 74, 94, 114]; let held = '', loose = '';
  for (const [r, y] of LINES.entries()) for (let i = 0; i < 17; i++) {
    const n = r * 17 + i, x = 64 + i * 19, t0 = 0.04 + 0.6 * hash(n + 5), k = (t - t0) / 0.12;
    if (k <= 0) { held += `<circle cx="${x}" cy="${y}" r="3.3"/>`; continue; }
    const gate = 100 + 65 * Math.round(hash(n + 60) * 4), [a, b] = via([[x, y], [gate + 6 * (hash(n) - 0.5), 128], [gate, 150], [gate + 40, 172], [520, 176]], k / 2.4);
    if (k < 2.4) loose += `<circle cx="${f(a)}" cy="${f(b)}" r="3.3"/>`;
  }
  const col = mix(P.myo.hi, DEAD, 0.8 * gone), gates = [100, 165, 230, 295, 360], wall = y => { let d = `M66 ${y}`; for (const g of gates) d += ` H${f(g - 9 * gone)} M${f(g + 9 * gone)} ${y}`; return `${d} H394`; };
  const filaments = LINES.map(y => `M58 ${y} H402`).join(' ');
  return svg('Above, one heart muscle cell with small teal beads of troponin along its filaments, lying over a capillary. As the cell dies its membrane opens and the beads leak out into the blood. Below, a curve of troponin in the blood: flat under a dotted limit for the first hours, then over it, then slowly falling for days.',
    `<rect x="36" y="36" width="388" height="96" rx="30" fill="${col}"/>` + part('filaments', `<path d="${filaments}" stroke="${mix(P.myo.lo, col, 0.5 * gone)}" stroke-width="2.2"/>`) + `<ellipse cx="230" cy="84" rx="26" ry="13" fill="${mix(P.nucleus.base, col, 0.85 * gone)}" stroke="${mix(P.nucleus.line, col, 0.6 * gone)}" stroke-width="1.2"/>`
    + part('membrane', `<path d="M66 36 H394 A30 30 0 0 1 424 66 V102 A30 30 0 0 1 394 132 M66 36 A30 30 0 0 0 36 66 V102 A30 30 0 0 0 66 132" fill="none" stroke="${P.myo.line}" stroke-width="2.4"/><path d="${wall(132)}" fill="none" stroke="${P.myo.line}" stroke-width="2.4"/>`)
    + part('blood', `<rect x="0" y="156" width="480" height="34" fill="${mix(P.oxy.base, P.plasma.base, 0.42)}"/><path d="M0 155 H480 M0 191 H480" stroke="${P.capillary.line}" stroke-width="2.4" stroke-dasharray="22 4"/>${range(0, 6, 6).map(i => rbcMark(frac(i / 7 + 0.3 * t) * 520 - 20, 173 + 6 * (hash(i) - 0.5), { rx: 11, ry: 7.4, angle: hash(i + 9) * 40 - 20 })).join('')}`)
    + part('troponin', `<g fill="${TEAL}" stroke="${WHITE}" stroke-width=".9">${held}${loose}</g>`)
    + text(4, 22, gone < 0.95 ? 'one heart muscle cell' : 'the cell is dead', 'sm b', 'start') + op(1 - span(t, 0.5, 0.6), tag(420, 22, 'troponin', [368, 51], { cls: 'sm b teal', from: [398, 27] })) + text(4, 214, 'blood', 'sm b', 'start') + blue(474, 214, 'troponin leaks into the blood', span(t, 0.2, 0.26) * (1 - span(t, 0.7, 0.78)), 'end')
    + curve({ x0: 60, x1: 470, y: 378, h: 126, ev: EVENTS.nstemi, now }) + limitWord(54, 378, 126) + text(4, 244, 'troponin in blood', 'xs b teal', 'start')
    + op(1 - span(t, 0.62, 0.72), text(98, 372, 'too early to show', 'xs', 'start') + leader([94, 366], [68, 356], { elbow: false })) + blue(470, 258, '↑ over the limit for days', span(t, 0.5, 0.66), 'end'), { h: 404 });
} };

// Four causes, one heart, one result. Whatever the cause, the beads leave from the patch of heart muscle it has injured.
const CAUSES = [['a clot in a', 'heart artery'], ['inflamed', 'heart muscle'], ['a clot in', 'the lungs'], ['failing', 'kidneys']], CAUSE_AT = [60, 180, 300, 420];
const HEART = { x: 240, y: 214, s: 1.75 }, HURT = [246, 222];
const causes = { duration: 7600, stages: [[0, 'a clot in a heart artery'], [0.25, 'inflamed heart muscle'], [0.5, 'a clot in the lungs'], [0.75, 'failing kidneys']], render: t => {
  const now = Math.min(3, Math.floor(t * 4)), lit = i => i === now ? 1 : 0.34, k = clamp(t * 4 - now, 0, 1), ends = t >= 1 ? 1 : 1 - span(k, 0.92, 1), hurt = ease.inOut(span(k, 0.06, 0.24)) * ends, fill = ease.inOut(span(k, 0.3, 0.72)) * ends;
  const lungs = lungsFrontal({ x: 300, y: 4, s: 0.34, key: 'lu' }), lens = 'ax-inflamed';
  const art = [across(ringAt(60, 52, 0.31), torn(0.9), { id: 'ca', reds: 12 }),
    `<clipPath id="${lens}"><circle cx="180" cy="52" r="42"/></clipPath><g clip-path="url(#${lens})">${cells({ x0: 134, x1: 226, y0: 8, y1: 96, rows: 6, gap: 44, e: eventAt(EVENTS.none, 0) })}<g fill="${P.neutrophil.base}" stroke="${P.ui.red}" stroke-width="2">${[[160, 34], [186, 48], [168, 66], [203, 30], [206, 68], [184, 82], [150, 54]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.4"/>`).join('')}</g></g><circle cx="180" cy="52" r="42" fill="none" stroke="${P.myo.line}" stroke-width="1.75"/>`,
    lungs.svg + `<circle cx="${f(lungs.at['right-lung'][0])}" cy="${f(lungs.at['right-lung'][1])}" r="7" fill="${P.oxy.lo}" stroke="${WHITE}" stroke-width="1.5"/>`, kidneySection({ x: 406, y: 52, s: 0.37, side: 'left', key: 'k1' }).svg];
  // out of the injured patch, down into the blood, and away with it
  let dots = ''; for (let i = 0; i < 11; i++) { const born = 0.24 + 0.05 * i, q = (k - born) / 0.42; if (q <= 0 || q >= 1) continue; const [x, y] = via([HURT, [HURT[0] + 8, 262], [HURT[0] + 40, 296], [380, 298], [505, 297]], q); dots += `<circle cx="${f(x + 5 * (hash(i + 20) - 0.5))}" cy="${f(y + 6 * (hash(i) - 0.5))}" r="3.6" opacity="${f(Math.min(1, 8 * q, 10 * (1 - q)))}"/>`; }
  const X = v => 60 + 380 * v, way = i => arrowFixed([CAUSE_AT[i], 146], [HEART.x + [-46, -20, 24, 50][i], [196, 176, 176, 196][i]], { col: i === now ? INK : P.ui.ghost, w: i === now ? 3 : 1.6, head: { l: 11, w: 9 } });
  return svg('Four things that can injure the heart, side by side: a clot in a coronary artery, inflamed heart muscle, a clot in the lungs and failing kidneys. An arrow runs from each to one heart below them. Each in turn injures heart muscle, which leaks troponin into the bloodstream under the heart, and each time the bar at the foot passes the same limit.',
    `<g data-heart="${HURT.join(' ')}"></g>` + art.map((a, i) => `<g opacity="${lit(i)}">${part(['heart-artery', 'inflamed', 'lungs', 'kidneys'][i], a.replace(/ data-part="[^"]*"/g, ''))}</g>`).join('') + CAUSES.map(([a, b], i) => op(i === now ? 1 : 0.62, two(CAUSE_AT[i], 116, a, b, 'xs b', 'middle'))).join('')
    + [0, 1, 2, 3].filter(i => i !== now).map(way).join('') + way(now)
    + part('heart', heartIcon({ ...HEART, key: 'hi' }).svg.replace(/ data-part="[^"]*"/g, '') + op(hurt, `<path d="M${HURT[0] - 17} ${HURT[1] - 6} q8 -11 22 -7 q14 5 10 16 q-7 12 -20 8 q-15 -5 -12 -17 Z" fill="${DEAD}" stroke="${INK}" stroke-width="1.3" stroke-dasharray="3.4 2.6"/>`))
    + op(hurt, text(318, 226, 'injured', 'sm b', 'start') + text(318, 247, 'heart muscle', 'sm b', 'start') + leader([314, 221], [HURT[0] + 13, HURT[1]], { elbow: false }))
    + part('blood', `<rect x="0" y="282" width="480" height="30" fill="${mix(P.oxy.base, P.plasma.base, 0.42)}"/><path d="M0 281 H480 M0 313 H480" stroke="${P.capillary.line}" stroke-width="2.4" stroke-dasharray="22 4"/>${range(0, 6, 6).map(i => rbcMark(frac(i / 7 + 0.5 * t) * 520 - 20, 297 + 6 * (hash(i) - 0.5), { rx: 9.5, ry: 6.4, angle: hash(i + 9) * 40 - 20 })).join('')}`) + text(4, 274, 'blood', 'xs muted', 'start')
    + part('troponin', `<g fill="${TEAL}" stroke="${WHITE}" stroke-width=".9">${dots}</g><rect x="60" y="352" width="${f(lerp(38, 304, fill))}" height="24" fill="${TEAL}"/>`)
    + `<rect x="60" y="352" width="380" height="24" fill="none" stroke="${INK}" stroke-width="1.5"/>` + text(240, 341, 'troponin in the blood', 'sm b teal') + part('limit', `<path d="M${X(0.24)} 345 V385" stroke="${INK}" stroke-width="2.2" stroke-dasharray="3 4"/>`) + text(X(0.24), 403, 'limit', 'xs muted') + (now ? blue(440, 403, 'the same result', span(fill, 0.8, 1), 'end') : ''), { h: 414 });
} };

const angina = change('On the left ventricle’s wall a clot grows until it leaves only a narrow stream. The inner layers of the muscle beyond it turn dusky, the outer ones stay pink, and the ECG’s ST segment sinks a little. Then the clot partly clears, blood returns, the muscle turns pink and the ST segment settles. Days later another spell begins. No cell dies, the ST segment is never raised, and troponin stays under its limit throughout.', EVENTS.angina, { alive: 'no cell dies', back: 'enough blood', st: 'not raised', troponin: 'under its limit' },
  [['Dead muscle', 'same', 'none'], ['ST segment', 'same', 'not raised'], ['Troponin', 'same', 'under its limit']],
  { hoursAt: spellClock, then: [[0.3, 'a spell: short of blood'], [0.46, 'the clot partly clears'], [0.66, 'days pass'], [0.83, 'another spell']] });
const nstemi = change('On the left ventricle’s wall a clot grows until only a trickle passes. The muscle beyond it turns dusky, and there the shortage goes on: its inner layers die, dusky ones lie over them, and the outermost stay pink. The ECG’s ST segment sinks and is not raised, but troponin climbs over its limit and stays there for days.', EVENTS.nstemi, { dead: 'inner layers', st: 'not raised', troponin: '↑ over its limit' },
  [['Dead muscle', 'up', 'the inner layers'], ['ST segment', 'same', 'not raised'], ['Troponin', 'up', 'over its limit within hours']]);
const stemi = change('On the left ventricle’s wall a clot closes the artery and nothing passes. The muscle beyond it turns dusky through its whole thickness, and the ST segment of the ECG rises at once. Over hours the dead zone spreads from the inside to the outer layer, and troponin climbs high over its limit.', EVENTS.stemi, { dead: e => e.dead > 0.86 ? 'the whole wall' : 'spreading', st: '↑ ST raised', troponin: '↑ over its limit' },
  [['Dead muscle', 'up', 'the whole thickness, in time'], ['ST segment', 'up', 'raised at once'], ['Troponin', 'up', 'over its limit within hours']]);

const NO_DRUG = torn(0.9), HELD = torn(0.5);
const drugs = { duration: 5200, render: t => {
  const g = ease.inOut(span(t, 0.05, 0.9)), s = { ...HELD, clot: HELD.clot * g }, full = { ...NO_DRUG, clot: NO_DRUG.clot * g }, c = clotSize(full), [x, y] = ALONG.at(TEAR, surface(TEAR, full) - 5), now = clotSize(s).tall * ALONG.k;
  const old = c.tall ? artGhost(poly(range(-1, 1, 24).map(v => [x + v * c.wide * ALONG.k, y - (1 - v * v) ** 0.55 * c.tall * ALONG.k]))) : ''; let fly = '', pills = '';
  // platelets with a drug molecule on them drift past the clot; the other drug sits on the fibrin
  for (let i = 0; i < 9; i++) { const q = frac(i / 9 + t * 0.7), px = q * 540 - 30, py = 112 + 30 * hash(i + 4) + 8 * Math.sin(q * 9); fly += plateletAt(px, py, 6.4, 0, i); pills += `<circle cx="${f(px + 6)}" cy="${f(py - 5)}" r="4.2"/>`; }
  for (let i = 0; i < 6; i++) { const a = lerp(-0.7, 0.7, i / 5), r = now * (1 - a * a) ** 0.55 * (0.4 + 0.4 * hash(i)); pills += now > 20 ? `<rect x="${f(x + a * clotSize(s).wide * ALONG.k - 4)}" y="${f(y - r - 4)}" width="8" height="8" rx="1.5"/>` : ''; }
  return { svg: svg('The coronary artery cut lengthwise, with the same torn plaque. Platelets carrying a purple drug drift past without sticking, and small purple squares sit on the fibrin. The clot stays a low mound; a dashed outline shows the clot that would nearly have closed the artery without the drugs.',
    along(s, { flow: t * 0.6, id: 'dr', extra: old + part('platelets', fly) + part('drug', `<g fill="${PURPLE}" stroke="${WHITE}" stroke-width="1">${pills}</g>`) }) + text(14, 24, 'blood flows →', 'sm b', 'start') + blue(466, 24, '↓ the clot grows less', span(t, 0.4, 0.7), 'end')
    + `<circle cx="10" cy="346" r="5" fill="${PURPLE}"/>` + text(22, 352, 'antiplatelet: platelets stick less', 'xs b purple', 'start') + `<rect x="5" y="367" width="10" height="10" rx="2" fill="${PURPLE}"/>` + text(22, 378, 'anticoagulant: less fibrin is made', 'xs b purple', 'start') + roomBar(392, room(s), { was: Math.max(0.015, room(full)) }), { h: 418 }),
    readout: readout([['Clot', 'down', 'grows less'], ['Room for blood', 'up', 'more is left'], ['Muscle already dead', 'same', 'stays dead']], 'Compared with the same tear, no drugs') };
} };
const OPEN = EVENTS.reopened, SHUT = EVENTS.stemi, SAVED = duskyAt(SMALL, 300, eventAt(OPEN, OPEN.open));
const reperfusion = { duration: 6400, stages: [[0, 'blocked for hours'], [0.16, 'the artery is reopened'], [0.4, 'hours later'], [0.66, 'days later']], render: t => {
  const back = ease.inOut(span(t, 0.16, 0.36)), hours = OPEN.open + (SPAN - OPEN.open) * span(t, 0.36, 1) ** 1.6, open = lerp(1, eventAt(OPEN, SPAN).block, back), now = eventAt({ block: open }, 0), e = { ...now, dead: eventAt(OPEN, OPEN.open).dead };
  return { svg: svg('The same block of wall after a complete blockage: the inner muscle is dead and the rest is dusky. The clot is cleared and blood runs through. The dusky muscle turns pink again; the dead cells stay pale. The ST segment sinks back to its old level, and troponin rises sooner than it would have, then falls slowly.',
    block(SMALL, e, { flow: 1.2 * Math.max(0, t - 0.2), id: 'rp' }) + op(1 - back, clotTag(SMALL.frame, e, 17)) + past(72, e.flow) + text(402, 78, flowWord(e.flow), 'xs b blue', 'start')
    + op(1 - span(back, 0, 0.5), tag(342, 136, 'short of blood', SAVED, { anchor: 'start', from: [338, 131] })) + op(span(back, 0.5, 1), leader([338, 131], SAVED, { elbow: false }) + blue(342, 136, 'saved', 1, 'start')) + tag(342, 200, back < 0.5 ? 'dead muscle' : 'still dead', deadTag, { anchor: 'start', from: [338, 195] })
    + readings(e, OPEN, hours, SHUT) + blue(216, 294, '↓ ST settles', span(back, 0.6, 1), 'end') + blue(474, 274, 'peaks sooner', span(t, 0.5, 0.62), 'end'), { h: 414 }),
  readout: readout([['Blood flow', 'up', 'returns'], ['Dead muscle', 'down', 'spreads no farther; none comes back'], ['Time until troponin peaks', 'down', 'sooner, and the level stays over its limit for days']], 'Compared with an artery that stays blocked') };
} };
export const scenes = { flow, plaque, clot, ischemia, injury, ecg: ecgStep, troponin, causes, angina, nstemi, stemi, drugs, reperfusion };

/* ---------- Explore freely and Clinical values ---------- */
export function exploreOf(ev, hours) {
  const e = eventAt(ev, hours), clot = ev.plaque === false ? 'a healthy artery' : `an artery with ${ev.block < 0.05 ? 'a plaque and no clot' : `a clot filling about ${Math.round(ev.block * 100)}% of it`}${ev.open <= hours ? ', since reopened' : ''}`;
  const starved = e.short <= SHOWS ? 'no muscle is short of blood' : e.st > 0 ? 'the muscle beyond it is short of blood right through' : 'the inner layers of the muscle beyond it are short of blood', gone = e.dead > 0.86 ? 'the whole thickness is dead' : e.dead > 0.02 ? 'the innermost layers are dead' : 'none is dead';
  return board(`A block of the heart’s wall under ${clot}: ${starved}, and ${gone}. Below, the ECG and the troponin curve of the same moment.`, ev, hours, { id: 'ex', flow: 0.3 });
}
// Unstable angina is shown inside a spell, three days on.
const STATES = { '': [EVENTS.healthy, 24], angina: [EVENTS.angina, SPAN], infarction: [EVENTS.nstemi, 24], stemi: [EVENTS.stemi, 24], drugs: [EVENTS.treated, 24], reperfusion: [EVENTS.reopened, 24] };
export const stateOf = id => { const [ev, h] = STATES[id] || STATES['']; return exploreOf(ev, h); };
