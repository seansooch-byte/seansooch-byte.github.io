// Lesson 3: Frank-Starling and cardiac output. The kit (/lab/kit/kit.js) runs the page: tabs, steps, the
// picture player, predictions, quiz and summary. This file holds the lesson's teaching model, one picture
// (scene) per step, and the code behind the Clinical values and Explore freely tabs.
import { lesson } from '/lab/kit/kit.js';
import { C, svg, text, line, circle, rect, path, arrow, part, readout, f, clamp, lerp, ease, span } from '/lab/kit/draw.js';
import { P, D2, artContext, textWidth, leaderPoints, leader, artGhost, arrowFixed, samplePath, smooth, magnifier } from '/lab/kit/art/core.js';
import { leftHeart, mountLeftHeart, heartIcon, lvGeometry } from '/lab/kit/art/heart.js';
import { axes as chartAxes, curve as chartCurve, areaFill, betweenFill } from '/lab/kit/art/chart.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

/* ---------- Teaching model ----------
   A heart is three dials, each relative to a normal resting heart (1 means normal):
     filling   how much blood returns to fill the ventricle before each beat (preload),
     strength  how hard the muscle squeezes from a given stretch (contractility),
     rate      how many beats a minute (heart rate).
   Blood per beat comes from one Frank-Starling curve, and cardiac output is blood per beat times rate.
   No clinical number lives here: the Clinical values tab scales these ratios by clinical-values.json. */
const NORMAL = { filling: 1, strength: 1, rate: 1 };

// How long each beat has to fill, relative to normal. A slower heart fills a little longer (up to half as
// long again as the rate falls toward zero); a faster heart fills less, and far less at very fast rates.
// This is why a beta-blocker's gentler squeeze barely changes blood per beat: its slower beats fill longer.
// (Added 2026-10-10, so this lesson agrees with the ventricle model of Lesson 1, the pressure-volume loop.)
const fillTime = rate => rate > 1 ? 1 / (1 + 1.8 * Math.pow(rate - 1, 2)) : 1 + .5 * (1 - rate);

// A smooth minimum of two positive numbers: close to the smaller, with no corner where they cross.
const blend = (a, b) => a > 0 && b > 0 ? 1 / Math.pow(Math.pow(a, -8) + Math.pow(b, -8), 1 / 8) : 0;

// A squeeze never empties the chamber: blood per beat stays under 95% of the filled volume. Relative to
// normal blood per beat, that ceiling is 0.95 × (normal filled volume ÷ normal blood per beat). load() sets
// it from the data file; until then, or if the file cannot load, an illustrative stand-in is used.
let CAP = 1.5;

// Blood per beat, relative to normal, at filling x and strength s: a rise that levels off (the Frank-Starling
// curve), scaled by strength and kept under the ceiling. Dividing by blend(1, CAP) keeps normal at exactly 1.
function perBeat(x, s = 1) {
  const rise = (1 - Math.exp(-1.35 * x)) / (1 - Math.exp(-1.35)) * s;
  return Math.min(CAP * x, blend(rise, CAP * x) / blend(1, CAP));
}
// The heart's state from its three dials. filling is what is in the chamber when the beat starts.
function model(p) {
  const filling = p.filling * fillTime(p.rate);
  const sv = perBeat(filling, p.strength);
  return { p, filling, sv, rate: p.rate, co: sv * p.rate };
}
let BASE = model(NORMAL);

// The lesson's changes, each in stages: a stage moves some dials between two moments of the picture's
// timeline (t from 0 to 1). Two-stage changes show two mechanisms one after the other.
const CHANGES = {
  fluids: [{ from: .12, to: .88, set: { filling: 1.4 } }],                 // more blood returns
  diuretics: [{ from: .12, to: .88, set: { filling: .7 } }],               // salt and water removed: less returns
  inotropes: [{ from: .12, to: .88, set: { strength: 1.35 } }],            // a stronger squeeze at the same stretch
  // A gentler squeeze first, then the slower rate (the same slowing as Lesson 1's beta-blocker), which fills longer.
  beta: [{ from: .06, to: .42, set: { strength: .94 } }, { from: .56, to: .92, set: { rate: .78 } }],
  nitrates: [{ from: .12, to: .88, set: { filling: .7 } }],                // veins hold more blood away from the heart
  // A weak squeeze first; then the kidneys hold on to salt and water, so filling rises (compensation).
  failure: [{ from: .06, to: .42, set: { strength: .65 } }, { from: .56, to: .92, set: { filling: 1.3 } }],
};
function stateAt(kind, t) {
  const p = { ...NORMAL };
  for (const s of CHANGES[kind]) {
    const u = ease.inOut(span(t, s.from, s.to));
    for (const k in s.set) p[k] = lerp(p[k], s.set[k], u);
  }
  return p;
}
const finalState = kind => stateAt(kind, 1);

/* ---------- Drawing ----------
   Every picture is 480 wide and at most 420 tall; type uses the kit's classes (20, .sm 18, .xs 17).
   The heart is the shared left heart of the art library (lab/kit/art/heart.js, as in Lesson 1): a long-axis
   cutaway with the left atrium and its pulmonary veins, the mitral valve with its cords and papillary
   muscles, the left ventricle (apex down and to the viewer's right), the aortic valve and the aorta. Its
   cavity is drawn in proportion to the volume this lesson's beat() asks for. Colours come from the
   library palette P only; graph marks from art/chart.js.
   Expected behaviour:
     - Steps 1, 2, 3, 5 and 9 mount the heart once and only move it (mountLeftHeart set()); the words,
       columns and lenses over it are redrawn per frame as a small overlay.
     - The volume a heart is drawn at is beat()'s v times one reference filled volume, so the lesson's
       EMPTY (0.4) is the end-systolic share of the end-diastolic volume that clinical-values.json implies
       (45 of 115 mL): the drawn stroke volume is never more than 0.6 of the full chamber.
     - Change steps morph from normal at t = 0 to changed at t = 1 over a dashed grey ghost of the
       normal curve, name what moved in words with an arrow, and show the ventricle full and emptied,
       each over a dashed outline of the normal ventricle at the same moment. */
const INK = P.ui.ink, BLUE = P.ui.blue, RED = P.ui.red, MUTED = P.ui.muted, PANEL = P.ui.panel, WHITE = P.ui.white;
const NS = 'http://www.w3.org/2000/svg';
const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;
const EDV_ML = 115;   // the volume the heart drawing calls full (the middle of the textbook range); a drawing scale only

// One heartbeat for the moving ventricle pictures: how full the chamber is at moment u (0 to 1) of a beat.
// It relaxes and fills, holds with both valves shut, squeezes blood out, then holds again.
const EMPTY = .4;   // how full the chamber still is at the end of a squeeze, relative to a normal fill
function beat(u) {
  if (u < .5) return { v: lerp(EMPTY, 1, ease.inOut(span(u, 0, .5))), phase: 'fill', k: span(u, 0, .5) };
  if (u < .6) return { v: 1, phase: 'shut', k: 0 };
  if (u < .88) return { v: lerp(1, EMPTY, ease.inOut(span(u, .6, .88))), phase: 'squeeze', k: span(u, .6, .88) };
  return { v: EMPTY, phase: 'shut', k: 0 };
}
// The heart drawing's state at moment u of a beat: its volume, each valve (0 shut, 1 open), how hard the
// wall squeezes, and the flow streaks (phase loops every whole number, so a looping picture is seamless).
function heartAt(u, flowLaps = 2) {
  const B = beat(u);
  const mitral = span(u, 0, .04) * (1 - span(u, .46, .5)), aortic = span(u, .6, .64) * (1 - span(u, .84, .88));
  const squeeze = ease.inOut(span(u, .5, .6)) * (1 - ease.inOut(span(u, .88, 1)));
  return { B, st: { volume: B.v * EDV_ML, mitral, aortic, squeeze, inflow: mitral, outflow: aortic, phase: u * flowLaps } };
}

// A mounted picture: the SVG is built once; hearts are mounted once and moved by set(); an overlay of words
// and marks above them (and an optional layer under them) is re-parsed only when its markup changes.
// draw(t, hearts) returns { states: [one per heart], over, under }.
function heartScene({ h, label, hearts, draw, ...timing }) {
  return {
    ...timing,
    mount(host) {
      const s = document.createElementNS(NS, 'svg');
      for (const [k, v] of Object.entries({ viewBox: `0 0 480 ${h}`, role: 'img', 'aria-label': label, class: 'fs-pic' })) s.setAttribute(k, v);
      host.append(s);
      const ctx = artContext(s), layer = () => s.appendChild(document.createElementNS(NS, 'g'));
      const under = layer(), hs = hearts.map(o => mountLeftHeart(layer(), ctx, { edv: EDV_ML, ...o })), over = layer();
      // A lit caption term: the kit marks the lit parts (is-lit); each heart dims its other pieces in place
      // (heart.js light()), so overlapping pieces show no seams.
      const vis = host.closest('.visual') || host;
      new MutationObserver(() => {
        const on = vis.classList.contains('has-lit');
        for (const hh of hs) hh.light(on ? n => n.classList.contains('is-lit') : null);
      }).observe(vis, { attributes: true, attributeFilter: ['class'], subtree: true });
      let lastU, lastO;
      return {
        render(t) {
          const r = draw(t, hs);
          (r.states || []).forEach((st, i) => hs[i].set(st));
          if (r.under !== undefined && r.under !== lastU) { under.replaceChildren(); ctx.html(under, r.under); lastU = r.under; }
          if (r.over !== lastO) { over.replaceChildren(); ctx.html(over, r.over || ''); lastO = r.over; }
        },
      };
    },
  };
}
// A point of the heart drawing's own (native) frame, in picture coordinates for a heart placed at x, y, s.
const LH0 = [58, 17];
const native = (o, [x, y]) => [o.x + (x - LH0[0]) * o.s, o.y + (y - LH0[1]) * o.s];
const VEINS = [[[246, 89], [180, 91]], [[246, 112], [178, 106]]];   // the two pulmonary veins (heart.js), outer end first
const ARCH_CUT = [161, 58];                                         // where the arch is cut end-on, turning back

// A fixed-size arrowhead at (x, y) pointing along angle a (radians), and arrows built from it (mounted
// pictures have no marker defs).
const headD = (x, y, a, size = 11) => `M${f(x)} ${f(y)} L${f(x - size * Math.cos(a - .42))} ${f(y - size * Math.sin(a - .42))} L${f(x - size * Math.cos(a + .42))} ${f(y - size * Math.sin(a + .42))} Z`;
const head = (x, y, a, col, size = 11) => `<path d="${headD(x, y, a, size)}" fill="${col}"/>`;
const curvedArrow = (a, c, b, col = MUTED, w = 2, extra = '') => {
  const ang = Math.atan2(b[1] - c[1], b[0] - c[0]), end = [b[0] - 8 * Math.cos(ang), b[1] - 8 * Math.sin(ang)];
  return `<g ${extra}><path d="M${f(a[0])} ${f(a[1])} Q${f(c[0])} ${f(c[1])} ${f(end[0])} ${f(end[1])}" fill="none" stroke="${col}" stroke-width="${w}" stroke-dasharray="6 5" stroke-linecap="round"/>${head(b[0], b[1], ang, col, 10)}</g>`;
};
// A leader from a label to a dot on its target (core.js style), as one string.
const lead = (from, to, angle = 45) => leader(from, to, { angle });

/* ---------- Step 1: the left heart, its parts named ---------- */
// The labels sit in two columns beside the heart, each name with a plain descriptor under it and a leader
// from the name to a dot on its part (the layout of Lesson 1's step 1, which this heart shares). The phase
// words sit below the heart.
const S1 = { s: 1.42, x: 126, y: .9, h: 392 };
const s1pt = ([x, y]) => [S1.x + (x - 58) * S1.s, S1.y + (y - 17) * S1.s];
const S1_LABELS = [
  // [name, descriptor lines, side, the art's target name or a fixed point in the art's own frame, options]
  ['aorta', ['to the body'], 'left', [71, 64]],
  ['aortic valve', ['the way out'], 'left', 'aortic-valve'],
  ['left atrium', ['from the lungs'], 'right', [160, 90], { top: 40 }],
  ['mitral valve', ['the way in'], 'right', 'mitral-hinge', { via: [173.5, 118.5] }],
  ['left ventricle', ['the main pump'], 'right', 'apex'],
];
function s1Labels(h) {
  const colL = S1.x - 14, colR = s1pt([214, 0])[0], veinBottom = s1pt([0, 120])[1];
  const target = (t, at) => (typeof t === 'string' ? at[t] : s1pt(t));
  const rest = h.atFor(heartAt(.3).st);
  const blocks = S1_LABELS.map(([name, sub, side, t, o = {}]) => ({ name, sub, side, t, at: target(t, rest), ...o, via: o.via && s1pt(o.via) }));
  for (const b of blocks) if (b.top) b.y = b.top;
  for (const side of ['left', 'right']) {
    let y = side === 'right' ? veinBottom + 14 : 22;
    for (const b of blocks.filter(q => q.side === side && !q.top).sort((p, q) => p.at[1] - q.at[1])) {
      b.y = Math.max(y, b.at[1] + 6);
      y = b.y + 21 * b.sub.length + 28;
    }
  }
  let still = '';
  for (const b of blocks) {
    const x = b.side === 'left' ? colL : colR, anchor = b.side === 'left' ? 'end' : 'start';
    still += text(x, b.y, b.name, 'sm b', anchor) + b.sub.map((s, i) => text(x, b.y + 21 * (i + 1), s, 'xs muted', anchor)).join('');
    b.from = [b.side === 'left' ? x + 6 : x - 6, b.y - 6];
  }
  return at => still + blocks.map(b => {
    const to = typeof b.t === 'string' ? at[b.t] : b.at;
    // a leader that must bend round a structure is two lines: to the bend, then to its dot
    const runs = b.via ? [leaderPoints(b.from, b.via, { angle: 45 }), [b.via, to]] : [leaderPoints(b.from, to, { angle: 45 })];
    return `${runs.map(pts => `<path d="M${pts.map(p => `${f(p[0])} ${f(p[1])}`).join(' L')}" fill="none" stroke="${INK}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}${circle(to[0], to[1], 2.5, INK)}`;
  }).join('');
}
const heartScene1 = heartScene({
  h: S1.h, duration: 2600, loop: true, rest: .55,
  label: 'A cutaway of the left side of the heart, seen from the front, with the apex down and to the viewer\'s right. Blood from the lungs comes in through two pulmonary veins to the left atrium, the thin-walled chamber at the top right, passes down through the mitral valve into the left ventricle, the thick-walled cone below, and leaves up through the aortic valve into the aorta, which arches over the top. Labels name the aorta, the aortic valve, the left atrium, the mitral valve and the left ventricle. It beats over and over: the ventricle relaxes and fills with the mitral valve open, both valves shut, then it squeezes blood out through the open aortic valve, its wall thickening as it empties. Words under the heart name each phase. The descending aorta and the right pulmonary veins are not drawn.',
  hearts: [{ x: S1.x, y: S1.y, s: S1.s, key: 'fs1' }],
  draw(t, [h]) {
    if (!h.names) h.names = s1Labels(h);
    const { B, st } = heartAt(t);
    const word = B.phase === 'fill' ? ['relaxes and fills', 'mitral valve open'] : B.phase === 'squeeze' ? ['squeezes blood out', 'aortic valve open'] : ['valves shut', 'between the two'];
    return { states: [st], over: h.names(h.atFor(st)) + text(16, 354, word[0], 'sm b blue', 'start') + text(16, 377, word[1], 'xs muted', 'start') };
  },
});

/* ---------- Step 2: blood returns ---------- */
// Two hearts fill over the same time. The pulmonary veins are the same size in both: what differs is how
// much blood runs down them (fewer, slower drops on the left). Each ventricle fills over a dashed outline
// of a normal fill, so "less" and "more" read against normal.
const FILL2 = [{ x: 8, y: 40, s: 1.16, key: 'fs2a', target: .74, n: 1, speed: 1, top: 'less blood returns', bottom: '↓ fills less' },
  { x: 250, y: 40, s: 1.16, key: 'fs2b', target: 1.14, n: 4, speed: 1.8, top: 'more blood returns', bottom: '↑ fills more' }];
// Drops of blood running along a vein's lumen toward the atrium; phase loops every 1.
function veinDrops(o, n, phase, a = 1) {
  let s = '';
  for (const [p, q] of VEINS) {
    const A = native(o, p), Bq = native(o, q);
    for (let j = 0; j < n; j++) {
      const k = ((phase + j / n) % 1 + 1) % 1, op = a * Math.min(1, k / .15, (1 - k) / .15);
      s += `<ellipse cx="${f(lerp(A[0], Bq[0], k))}" cy="${f(lerp(A[1], Bq[1], k))}" rx="4.4" ry="3" fill="${WHITE}" fill-opacity="${f(.92 * op)}"/>`;
    }
  }
  return s;
}
const fillScene = heartScene({
  h: 384, duration: 3200,
  label: 'Two left hearts, side by side, fill over the same time. Their pulmonary veins are the same size; on the left a few drops of blood run slowly down them, less blood returning, and on the right many drops run fast, more blood returning. Each ventricle swells as it fills, against a dashed outline of a normal fill: the left one stops short of it and fills less; the right one fills past it and starts the next beat fuller.',
  hearts: FILL2.map(o => ({ x: o.x, y: o.y, s: o.s, key: o.key, refs: [EDV_ML], flow: false, parts: { 'pulmonary-veins': 'return' } })),
  draw(t) {
    const u = ease.inOut(span(t, .1, .85)), shut = span(t, .85, .92), flowing = 1 - span(t, .8, .9);
    let over = '';
    const states = FILL2.map(o => {
      const cx = o.x + 98 * o.s;
      over += part('return', veinDrops(o, o.n, t * 3 * o.speed, flowing));
      over += text(cx, 24, o.top, 'sm b', 'middle');
      over += text(cx, 340, o.bottom, 'sm b blue', 'middle', fade(span(t, .7, .9)));
      return { volume: lerp(EMPTY, o.target, u) * EDV_ML, mitral: 1 - shut, aortic: 0, squeeze: 0 };
    });
    const kw = 36 + textWidth('dashed: a normal fill', 'xs muted'), k0 = 240 - kw / 2;
    over += artGhost(`M${f(k0)} 366 H${f(k0 + 28)}`) + text(k0 + 36, 372, 'dashed: a normal fill', 'xs muted', 'start');
    return { states, over };
  },
});

/* ---------- Step 3: filling stretches the muscle ---------- */
// The ventricle fills; a muscle fibre in its free wall (blue) is looked at through a lens: one heart muscle
// cell, branched, striped across, with one central nucleus and an intercalated disc at each end where it
// joins its neighbours. As the chamber fills the cell lengthens and its stripes spread apart.
const H3 = { x: 4, y: 58, s: 1.12 };
const LENS3 = { x: 368, y: 136, r: 100 };
// The cell's outline: a body from x0 that splits into two arms (a Y) at its right end.
function cellD(cx, cy, L) {
  const x0 = cx - L / 2, x1 = cx + L / 2, xb = x1 - .3 * L, hh = CELL.hh, ao = CELL.armOut, ai = CELL.armIn;
  return `M${f(x0)} ${f(cy - hh)} L${f(xb)} ${f(cy - hh)} C${f(xb + .15 * L)} ${f(cy - hh)} ${f(x1 - .08 * L)} ${f(cy - ao)} ${f(x1)} ${f(cy - ao)}`
    + ` L${f(x1)} ${f(cy - ai)} C${f(x1 - .1 * L)} ${f(cy - ai)} ${f(xb + .2 * L)} ${f(cy - 7)} ${f(xb + .14 * L)} ${f(cy)}`
    + ` C${f(xb + .2 * L)} ${f(cy + 7)} ${f(x1 - .1 * L)} ${f(cy + ai)} ${f(x1)} ${f(cy + ai)} L${f(x1)} ${f(cy + ao)}`
    + ` C${f(x1 - .08 * L)} ${f(cy + ao)} ${f(xb + .15 * L)} ${f(cy + hh)} ${f(xb)} ${f(cy + hh)} L${f(x0)} ${f(cy + hh)} Z`;
}
const CELL = { hh: 23, armOut: 45, armIn: 17, L0: 106, L1: 150 };
// An intercalated disc: a stepped line across a cell end, from y0 to y1 at x.
const discD = (x, y0, y1) => { const m = (y0 + y1) / 2, q = (y1 - y0) / 4; return `M${f(x)} ${f(y0)} V${f(m - q)} H${f(x + 4)} V${f(m + q)} H${f(x)} V${f(y1)}`; };
function cardiomyocyte(cx, cy, L, k) {
  const x0 = cx - L / 2, x1 = cx + L / 2, N = 11, per = L / N, d = cellD(cx, cy, L), { hh, armOut: ao, armIn: ai } = CELL;
  // the stripes: in each repeating unit a dark band (where the thick filaments lie) and a thin Z line
  let bands = '';
  for (let x = x0 - 6 * per; x < x1 + 6 * per; x += per) bands += `<rect x="${f(x + per * .3)}" y="${f(cy - 60)}" width="${f(per * .4)}" height="120" fill="${P.myo.lo}" fill-opacity=".5"/><path d="M${f(x)} ${f(cy - 60)} V${f(cy + 60)}" stroke="${P.myo.line}" stroke-opacity=".45" stroke-width=".9" class="${D2}"/>`;
  const nb = `M${f(x0 - 90)} ${f(cy - hh)} H${f(x0)} V${f(cy + hh)} H${f(x0 - 90)} Z M${f(x1)} ${f(cy - ao)} H${f(x1 + 90)} V${f(cy - ai)} H${f(x1)} Z M${f(x1)} ${f(cy + ai)} H${f(x1 + 90)} V${f(cy + ao)} H${f(x1)} Z`;
  return `<clipPath id="ax-fs-nb"><path d="${nb}"/></clipPath><clipPath id="ax-fs-cell"><path d="${d}"/></clipPath>`
    // the neighbouring cells (cut off by the lens), lighter, behind
    + `<path d="${nb}" fill="${P.myo.hi}" stroke="${P.myo.line}" stroke-opacity=".6" stroke-width="1.1"/><g clip-path="url(#ax-fs-nb)" opacity=".5">${bands}</g>`
    + `<path d="${d}" fill="url(#ax-myo)"/><g clip-path="url(#ax-fs-cell)">${bands}</g>`
    + `<path d="${d}" fill="none" stroke="${P.myo.line}" stroke-width="1.75" stroke-linejoin="round"/>`
    + `<ellipse cx="${f(cx - .12 * L)}" cy="${f(cy)}" rx="${f(14 + 4 * k)}" ry="9" fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width="1.1"/>`
    + [discD(x0, cy - hh, cy + hh), discD(x1, cy - ao, cy - ai), discD(x1, cy + ai, cy + ao)].map(dd => `<path d="${dd}" fill="none" stroke="${P.myo.line}" stroke-width="2.6" stroke-linejoin="round"/>`).join('');
}
// The fibre in the wall: a short run of the cavity's outline on the free wall, pushed out to the middle of
// the muscle (half the free wall's thickness at this fill, from the heart's own geometry).
function wallFibre(h, st) {
  const mid = .5 * lvGeometry.walls({ edv: EDV_ML, ...st }).free * H3.s;
  const pts = samplePath(h.outline(st), 90);
  const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
  let i = 0, best = -Infinity;
  pts.forEach((p, j) => { const sc = p[0] + .25 * p[1]; if (sc > best) { best = sc; i = j; } });
  const run = [];
  for (let j = -3; j <= 3; j++) {
    const p = pts[(i + j + pts.length) % pts.length], dx = p[0] - c[0], dy = p[1] - c[1], l = Math.hypot(dx, dy) || 1;
    run.push([p[0] + dx / l * mid, p[1] + dy / l * mid]);
  }
  return { d: smooth(run), mid: run[3] };
}
const stretchScene = heartScene({
  h: 356, duration: 3200,
  label: 'A left heart fills and its wall stretches. A blue muscle fibre in the ventricle\'s outer wall is magnified in a round lens on the right: one heart muscle cell, branched at one end into a Y, striped across, with one oval nucleus in the middle and a stepped intercalated disc at each end where it joins the next cells. As the chamber fills, the cell lengthens past a dashed outline of its starting length and its stripes spread apart: that stretch before the beat is the preload.',
  hearts: [{ ...H3, key: 'fs3', flow: true }],
  draw(t, [h]) {
    const u = ease.inOut(span(t, .1, .8)), v = lerp(EMPTY, 1.05, u), shut = span(t, .8, .86);
    const st = { volume: v * EDV_ML, mitral: 1 - shut, aortic: 0, squeeze: 0, inflow: 1 - shut, outflow: 0, phase: t * 3 };
    const fib = wallFibre(h, st), L = lerp(CELL.L0, CELL.L1, u);
    const lens = magnifier({ from: { x: fib.mid[0], y: fib.mid[1], r: 19 }, to: { x: LENS3.x, y: LENS3.y, r: LENS3.r }, id: 'ax-fs-lens',
      body: cardiomyocyte(LENS3.x, LENS3.y, L, u) + artGhost(cellD(LENS3.x, LENS3.y, CELL.L0)) });
    // the lens is the fibre, close up: it lights with the fibre (preload)
    let over = lens.svg.replace('data-part="inset"', 'data-part="preload"') + part('preload', `<path d="${fib.d}" fill="none" stroke="${PANEL}" stroke-opacity=".6" stroke-width="6" stroke-linecap="round"/><path d="${fib.d}" fill="none" stroke="${BLUE}" stroke-width="3.5" stroke-linecap="round"/>`);
    over += text(LENS3.x, 24, 'one muscle cell, close up', 'xs b muted', 'middle');
    over += text(LENS3.x, 276, 'stretched by filling', 'xs', 'middle', fade(span(t, .35, .55)));
    over += text(LENS3.x, 304, 'preload:', 'sm b blue', 'middle', fade(span(t, .75, .92)));
    over += text(LENS3.x, 326, 'the stretch before', 'xs b', 'middle', fade(span(t, .75, .92)));
    over += text(LENS3.x, 347, 'the beat begins', 'xs b', 'middle', fade(span(t, .75, .92)));
    return { states: [st], over };
  },
});

/* ---------- Step 4: more stretch, more force ---------- */
// One sarcomere, the repeating unit of a fibre, close up. Thin filaments (actin, two strands of beads) are
// anchored to the zig-zag Z discs at each end; a thick filament (myosin) in the middle has heads that pull
// on them; titin springs run from each Z disc to the thick filament's tip. Stretched within the working
// range, the thin filaments stop crowding into each other in the middle, more heads can reach and pull,
// and the force bar rises. sarcomere(L) is the force model: force is the share of heads that can pull.
function sarcomere(L, cx = 196, cy = 160) {
  const z1 = cx - L / 2, z2 = cx + L / 2, thin = 118, thick = 82;
  const heads = [];
  for (const yy of [cy - 17, cy + 17]) {
    for (let x = cx - thick + 6; x <= cx + thick - 6; x += 10) {
      if (Math.abs(x - cx) < 12) continue;             // the bare middle has no heads
      const left = x < cx;
      const own = left ? x >= z1 && x <= z1 + thin : x <= z2 && x >= z2 - thin;
      const crowded = left ? x >= z2 - thin : x <= z1 + thin;   // the other side's filament gets in the way
      for (const up of [-1, 1]) heads.push({ x, y: yy, up, left, pulls: own && !crowded });
    }
  }
  const force = heads.filter(q => q.pulls).length / heads.length;
  return { z1, z2, thin, thick, cx, cy, heads, force };
}
const zigzag = (x, y0, y1, a = 4) => { let d = `M${f(x)} ${f(y0)}`; for (let y = y0, i = 0; y < y1; y += 8, i++) d += ` L${f(x + (i % 2 ? -a : a))} ${f(Math.min(y + 4, y1))} L${f(x)} ${f(Math.min(y + 8, y1))}`; return d; };
const spring = (x0, x1, y, n = 7, a = 2.4) => { let d = `M${f(x0)} ${f(y)}`; const k = 16; for (let i = 1; i <= n * k; i++) { const x = lerp(x0, x1, i / (n * k)); d += ` L${f(x)} ${f(y + a * Math.sin(i / k * Math.PI * 2))}`; } return d; };
// A myosin head: a neck from the filament and an oval head; a pulling head leans 45 degrees toward the M
// line and reaches the thin filament, an idle one stands square and short of it.
function myosinHead(q, cx) {
  const dir = q.left ? 1 : -1, ang = q.pulls ? 45 : 0, a = ang * Math.PI / 180, len = q.pulls ? 10 : 7;
  const bx = q.x, by = q.y + q.up * 3.5, tx = bx + dir * Math.sin(a) * len, ty = by + q.up * Math.cos(a) * len;
  const col = q.pulls ? BLUE : P.ui.rule, line = q.pulls ? BLUE : MUTED;
  const rot = Math.atan2(ty - by, tx - bx) * 180 / Math.PI;
  return `<path d="M${f(bx)} ${f(by)} L${f(tx)} ${f(ty)}" stroke="${line}" stroke-width="1.5" stroke-linecap="round"/><ellipse cx="${f(tx)}" cy="${f(ty)}" rx="3.4" ry="2.1" transform="rotate(${f(rot)} ${f(tx)} ${f(ty)})" fill="${col}" stroke="${line}" stroke-width=".9"/>`;
}
function sarcomereArt(sc, ghostL) {
  const { z1, z2, thin, thick, cx, cy } = sc;
  let s = '';
  // titin: a spring from each Z disc to the thick filament's tip
  for (const yy of [cy - 17, cy + 17]) s += `<path d="${spring(z1, cx - thick, yy)} M${f(cx + thick)} ${f(yy)} ${spring(cx + thick, z2, yy).slice(1)}" fill="none" stroke="${P.valve.line}" stroke-width=".9" class="${D2}"/>`;
  // thin filaments: two twisted strands of beads, from each Z disc toward the middle
  for (const yy of [cy - 34, cy, cy + 34]) for (const [x0, dir] of [[z1, 1], [z2, -1]]) {
    for (let i = 0; i * 5.2 < thin; i++) {
      const x = x0 + dir * (3 + i * 5.2), off = i % 2 ? 1.7 : -1.7;
      s += `<circle cx="${f(x)}" cy="${f(yy + off)}" r="2.5" fill="${P.ui.ghost}" stroke="${MUTED}" stroke-width=".75"/>`;
    }
  }
  // thick filaments with a bare zone in the middle, then the heads, then the M line
  for (const yy of [cy - 17, cy + 17]) s += `<rect x="${f(cx - thick)}" y="${f(yy - 3.5)}" width="${f(2 * thick)}" height="7" rx="3.5" fill="${P.myo.lo}" stroke="${P.myo.line}" stroke-width="1.1"/>`;
  s += sc.heads.map(q => myosinHead(q, cx)).join('');
  s += `<path d="M${f(cx)} ${f(cy - 26)} V${f(cy + 26)}" stroke="${P.myo.line}" stroke-width="1.5"/>`;
  // Z discs, and dashed where they started
  s += `<path d="${zigzag(z1, cy - 52, cy + 52)} ${zigzag(z2, cy - 52, cy + 52)}" fill="none" stroke="${P.myo.line}" stroke-width="3" stroke-linejoin="round"/>`;
  s += path(`M${f(cx - ghostL / 2)} ${cy - 66} V${cy + 56} M${f(cx + ghostL / 2)} ${cy - 66} V${cy + 56}`, P.ui.ghost, 2, 'stroke-dasharray="5 4" class="ghost"');
  return s;
}
// The sarcomere is computed in its own frame (the force model's units) and drawn SC.k times larger.
const SC = { k: 1.26, x: 182, y: 192 };
const scPt = (sc, x, y) => [SC.x + (x - sc.cx) * SC.k, SC.y + (y - sc.cy) * SC.k];
function stretchMorePicture(t) {
  const u = ease.inOut(span(t, .12, .8)), L = lerp(176, 252, u);
  const sc = sarcomere(L), start = sarcomere(176), half = L / 2 * SC.k;
  let s = text(464, 24, 'inside one fibre, close up', 'xs b muted', 'end');
  s += `<g transform="translate(${f(SC.x - sc.cx * SC.k)} ${f(SC.y - sc.cy * SC.k)}) scale(${SC.k})">${sarcomereArt(sc, 176)}</g>`;
  // names, each with a leader to its part
  s += text(16, 56, 'Z disc', 'sm b', 'start') + lead([42, 62], scPt(sc, sc.z1 - 3, 112));
  s += text(98, 66, 'thin filament (actin)', 'sm b', 'start') + lead([110, 72], scPt(sc, sc.z1 + 32, sc.cy - 36), 60);
  s += text(150, 98, 'thick filament (myosin)', 'sm b', 'start') + lead([168, 104], scPt(sc, sc.cx - 34, sc.cy - 17), 60);
  // the stretch, and the key to the heads
  s += arrow(`M${f(SC.x - half)} 284 H${f(SC.x + half)}`, C.blue, 3, 'marker-start="url(#ah-b)"');
  s += text(SC.x, 312, u > .5 ? 'stretched more' : 'stretched', 'sm b blue', 'middle');
  s += `<g transform="translate(20 350) scale(1.5)">${myosinHead({ x: 0, y: 0, up: -1, left: true, pulls: true }, 0)}</g>` + text(46, 348, 'heads that can pull', 'xs', 'start');
  // the force bar: a base tick, the starting level dashed, the bar rising with the share of heads pulling
  const BASE_Y = 284, MAXH = 190, top = BASE_Y - MAXH * sc.force, was = BASE_Y - MAXH * start.force;
  s += part('force', `<rect x="420" y="${f(top)}" width="40" height="${f(BASE_Y - top)}" rx="3" fill="${BLUE}"/>`);
  s += line(412, was, 468, was, P.ui.ghost, 2, 'stroke-dasharray="5 4" class="ghost"') + text(407, was + 6, 'before', 'xs muted', 'end');
  s += line(410, BASE_Y, 470, BASE_Y, INK, 2);
  s += text(440, 312, 'force', 'sm b', 'middle');
  s += text(440, 336, u > .5 ? '↑ more' : '', 'sm b blue', 'middle');
  return s;
}

/* ---------- Step 5: blood in one beat ---------- */
// The heart beats; beside it two columns on one scale: the blood in the ventricle (rising as it fills, the
// bottom part left behind after the squeeze) and the blood sent out in one beat. The squeeze moves the top
// part of the chamber's contents into the second column: the stroke volume.
const H5 = { x: 4, y: 44, s: 1.14 };
const COL = { yb: 326, full: 206, A: 250, B: 384, w: 52 };
const glass = (x, top, yb, w) => `<path d="M${f(x)} ${f(top)} V${f(yb - 6)} Q${f(x)} ${f(yb)} ${f(x + 6)} ${f(yb)} H${f(x + w - 6)} Q${f(x + w)} ${f(yb)} ${f(x + w)} ${f(yb - 6)} V${f(top)}" fill="none" stroke="${MUTED}" stroke-width="1.75" stroke-linejoin="round"/>`
  + `<path d="M${f(x - 4)} ${f(top)} H${f(x + w + 4)}" stroke="${MUTED}" stroke-width="1.75" stroke-linecap="round"/>`;
const fillCol = (x, w, y0, y1, col) => y1 - y0 > .5 ? `<rect x="${f(x + 2)}" y="${f(y0)}" width="${f(w - 4)}" height="${f(y1 - y0)}" fill="${col}"/>` : '';
const ejectScene = heartScene({
  h: 380, duration: 2800, loop: true, rest: .96,
  label: 'A left heart beats beside two columns drawn on one scale. The first is the blood in the ventricle: it rises to a line marked full as the chamber fills. When the ventricle squeezes, the top part of that blood leaves through the aortic valve and fills the second column: one stroke volume. The bottom part, darker and marked stays behind, never leaves: a squeeze never empties the chamber. The stroke volume is a little more than half of the full chamber.',
  hearts: [{ ...H5, key: 'fs5' }],
  draw(t) {
    const { B, st } = heartAt(t), { yb, full, A, B: Bx, w } = COL, esvY = yb - full * EMPTY;
    const out = t < .12 ? (1 - EMPTY) * (1 - span(t, 0, .12)) : B.phase === 'squeeze' ? 1 - B.v : t >= .88 ? 1 - EMPTY : 0;
    let over = glass(A, yb - full - 14, yb, w) + glass(Bx, yb - full * (1 - EMPTY) - 14, yb, w);
    over += fillCol(A, w, esvY, yb, P.oxy.lo) + fillCol(A, w, yb - full * B.v, esvY, P.oxy.base);
    over += part('sv', fillCol(Bx, w, yb - full * out, yb, P.oxy.base));
    over += path(`M${A - 6} ${yb - full} H${A + w + 6}`, MUTED, 1.5, 'stroke-dasharray="4 4"') + text(A + w + 10, yb - full + 6, 'full', 'xs muted', 'start');
    over += text(A + w + 10, esvY + 24, 'stays', 'xs b', 'start') + text(A + w + 10, esvY + 45, 'behind', 'xs b', 'start');
    over += curvedArrow(native(H5, [170, 50]), [320, 4], [Bx + w / 2, yb - full * (1 - EMPTY) - 22], B.phase === 'squeeze' ? BLUE : MUTED, 2);
    over += text(A + w / 2, 350, 'in the chamber', 'xs b', 'middle');
    over += text(Bx + w / 2, 350, 'stroke volume', 'sm b', 'middle') + text(Bx + w / 2, 371, 'out in one beat', 'xs muted', 'middle');
    return { states: [st], over };
  },
});

/* ---------- Steps 6 and 7: the Frank-Starling curve ---------- */
// The chart: filling across, blood per beat up. It comes in two frames: a tall one where the curve is the
// lesson, and a lower one over the hearts of the "What changes it" steps.
function chartFrame(F) {
  const px = x => f(F.x0 + (F.x1 - F.x0) * clamp(x / F.xMax, 0, 1.03));
  const py = y => f(F.y0 - (F.y0 - F.top) * clamp(y / F.yMax, 0, 1.06));
  const curvePts = (s, upTo = F.xMax) => {
    const n = Math.max(2, Math.round(80 * upTo / F.xMax)), pts = [];
    for (let i = 0; i <= n; i++) { const x = upTo * i / n; pts.push([+px(x), +py(perBeat(x, s))]); }
    return pts;
  };
  const axes = ({ ticks } = {}) => chartAxes({ x0: F.x0, y0: F.y0, x1: F.x1 + 12, y1: F.top - 16, xLabel: 'filling →', yLabel: 'blood per beat ↑', ticks });
  return { ...F, px, py, curvePts, axes };
}
const CH = chartFrame({ x0: 62, x1: 452, y0: 238, top: 42, xMax: 1.8, yMax: 1.75 });
const CHANGE = chartFrame({ x0: 38, x1: 452, y0: 184, top: 30, xMax: 1.8, yMax: 1.8 });
const { px, py, curvePts, axes } = CH;
const dot = (x, y, col = BLUE, r = 9) => circle(x, y, r, col, WHITE, 2.5);
const ghostDot = (x, y) => circle(x, y, 8, 'none', P.ui.ghost, 2, 'stroke-dasharray="3 3"');
// A slope triangle on a curve: the same step across, and how far the curve rises over it.
function slopeTri(a, b, s = 1) {
  const x0 = +px(a), x1 = +px(b), y0 = +py(perBeat(a, s)), y1 = +py(perBeat(b, s));
  return { svg: `<path d="M${x0} ${y0} H${x1} V${f(y1)}" fill="${P.ui.blueWash}" fill-opacity=".8" stroke="${BLUE}" stroke-width="1.5" stroke-linejoin="round"/>`, x0, x1, y0, y1 };
}
// Data attributes on a drawn state, so tests (and curious readers) can read what the picture shows.
const attrs = o => `data-filling="${(o.filling / BASE.filling).toFixed(4)}" data-sv="${(o.sv / BASE.sv).toFixed(4)}" data-rate="${(o.rate / BASE.rate).toFixed(4)}" data-co="${(o.co / BASE.co).toFixed(4)}"`;

// Step 6: the Frank-Starling curve draws itself; then the normal resting point appears.
function curvePicture(t) {
  const reveal = Math.max(.02, ease.inOut(span(t, .04, .72))) * CH.xMax, pts = curvePts(1, reveal);
  let s = axes({ ticks: { x: [[1, 'normal', +px(1)]] } });
  s += text(CH.x0 + 14 + textWidth('blood per beat ↑', 'sm b') + 10, CH.top - 10, '(stroke volume)', 'xs muted', 'start') + text(CH.x1 + 12, CH.y0 + 50, '(end-diastolic volume)', 'xs muted', 'end');
  s += areaFill(pts, CH.y0, BLUE, .1);
  s += part('fscurve', chartCurve(pts, { col: BLUE }));
  // the slope triangles, one step across each: a big rise on the steep part, a tiny one on the flat top
  const steep = slopeTri(.2, .5), flat = slopeTri(1.3, 1.6), aS = span(reveal / CH.xMax, .28, .4), aF = span(reveal / CH.xMax, .9, .98);
  s += `<g ${fade(aS)}>${steep.svg}${text(78, 72, 'steep: a little more filling,', 'xs b', 'start')}${text(78, 94, 'a lot more per beat', 'xs b', 'start')}${lead([100, 102], [steep.x1 - 6, (steep.y0 + steep.y1) / 2 + 4], 60)}</g>`;
  s += `<g ${fade(aF)}>${flat.svg}${text(CH.x1, flat.y1 - 22, 'then it levels off', 'xs b', 'end')}</g>`;
  const x = reveal, y = perBeat(x);
  s += path(`M${px(x)} ${CH.y0} V${py(y)} H${CH.x0}`, MUTED, 1.5, `stroke-dasharray="4 5" ${fade(1 - span(t, .74, .8))}`);
  s += `<g ${fade(1 - span(t, .74, .8))}>${dot(px(x), py(y), INK, 7)}</g>`;
  const a = span(t, .8, .94);
  s += `<g ${fade(a)}>${path(`M${px(1)} ${CH.y0} V${py(1)} H${CH.x0}`, MUTED, 1.5, 'stroke-dasharray="4 5"')}${dot(px(1), py(1))}${text(+px(1) + 16, +py(1) + 34, 'a resting heart', 'xs b', 'start')}${text(+px(1) + 16, +py(1) + 56, 'sits on the rise', 'xs', 'start')}</g>`;
  return s;
}
// Step 7: three hearts at the same filling. The stronger one's whole curve sits higher; the weaker one's lower.
function strengthPicture() {
  const n = curvePts(1), hi = curvePts(1.35), lo = curvePts(.65);
  let s = axes();
  s += betweenFill(n, hi, BLUE, .14) + betweenFill(lo, n, RED, .14);
  s += path(`M${px(1)} ${CH.top} V${CH.y0}`, MUTED, 1.5, 'stroke-dasharray="4 5"');
  s += text(+px(1) + 8, CH.y0 - 10, 'same filling', 'xs muted', 'start');
  s += chartCurve(n, { role: 'ghost' });
  s += part('contractility', chartCurve(hi, { col: BLUE }) + chartCurve(lo, { col: RED }));
  const x = +px(1), y1 = +py(1), yh = +py(perBeat(1, 1.35)), yl = +py(perBeat(1, .65));
  s += arrowFixed([x - 18, y1 - 6], [x - 18, yh + 6], { col: BLUE, w: 3, head: { l: 9, w: 5.5 } }) + arrowFixed([x - 18, y1 + 6], [x - 18, yl - 6], { col: RED, w: 3, head: { l: 9, w: 5.5 } });
  s += part('contractility', dot(x, yh) + dot(x, yl, RED));
  s += dot(x, y1, INK, 7);
  s += text(CH.x1, +py(perBeat(1.8, 1.35)) - 14, 'stronger', 'sm b blue', 'end');
  s += text(CH.x1, +py(perBeat(1.8)) - 14, 'normal', 'sm b', 'end');
  s += text(CH.x1, +py(perBeat(1.8, .65)) - 14, 'weaker', 'sm b red', 'end');
  s += text(x - 30, yh - 12, 'more per beat', 'xs b blue', 'end');
  s += text(x + 14, yl + 32, 'less per beat', 'xs b red', 'start');
  return s;
}

/* ---------- Step 8: count the beats ---------- */
// A slower and a faster heart over the same stretch of time. Each row is an ECG (P wave, QRS, T wave) over
// a band of its cycles: the squeeze (systole, rose) is about as long in both; the fill (diastole, blue
// wash) is the rest of each cycle, and that is what shrinks in the faster heart. A line sweeps across;
// every beat it passes is counted and coloured.
const SYS = 36;   // the squeeze's width in each cycle, the same in both rows
function ecgD(beats, y, x0 = 20, x1 = 460) {
  let d = `M${x0} ${y}`;
  for (const x of beats) {
    d += ` L${f(x - 24)} ${y} Q${f(x - 19)} ${y - 9} ${f(x - 14)} ${y}`;              // P wave
    d += ` L${f(x - 5)} ${y} L${f(x - 2)} ${y + 5} L${f(x + 2)} ${y - 34} L${f(x + 6)} ${y + 9} L${f(x + 9)} ${y}`;  // Q, R, S
    d += ` L${f(x + 13)} ${y} Q${f(x + 22)} ${y - 15} ${f(x + 31)} ${y}`;            // T wave
  }
  return d + ` L${x1} ${y}`;
}
function rhythmPicture(t) {
  const sweep = lerp(20, 462, t);
  let s = '';
  const row = (y, label, gap, key) => {
    const beats = [];
    for (let x = 20 + gap * .55; x < 440; x += gap) beats.push(x);
    const d = ecgD(beats, y), by = y + 22, bh = 16;
    let band = '';
    beats.forEach((x, i) => {
      const s0 = x - 2, s1 = s0 + SYS, next = i + 1 < beats.length ? beats[i + 1] - 2 : 460;
      band += `<rect x="${f(s0)}" y="${by}" width="${f(Math.min(SYS, 460 - s0))}" height="${bh}" fill="${P.ui.redWash}" stroke="${RED}" stroke-width="1.25"/>`;
      if (next - s1 < 1) return;
      const fillRect = `<rect x="${f(s1)}" y="${by}" width="${f(next - s1)}" height="${bh}" fill="${P.ui.blueWash}" stroke="${BLUE}" stroke-width="1.25"/>`;
      band += i === 1 && key ? part('fillgap', fillRect) : fillRect;
    });
    if (beats[0] > 22) band = `<rect x="20" y="${by}" width="${f(beats[0] - 22)}" height="${bh}" fill="${P.ui.blueWash}" stroke="${BLUE}" stroke-width="1.25"/>` + band;
    let r = text(16, y - 46, label, 'sm b', 'start');
    r += `<g opacity=".35">${path(d, MUTED, 2.5)}${band}</g>`;
    r += `<clipPath id="fs-sweep-${y}"><rect x="0" y="${y - 50}" width="${f(sweep)}" height="100"/></clipPath>`;
    r += `<g clip-path="url(#fs-sweep-${y})">${path(d, INK, 2.5)}${band}</g>`;
    const n = beats.filter(x => x + 2 < sweep).length;
    r += part('rate', text(448, y - 46, `${n} ${n === 1 ? 'beat' : 'beats'}`, 'sm b blue', 'end'));
    return r;
  };
  s += row(92, 'slower heart', 104, true);
  s += row(232, 'faster heart', 62, false);
  s += line(sweep, 34, sweep, 274, INK, 2);
  // the key
  s += rect(16, 296, 26, 16, P.ui.redWash, RED, 1.25) + text(50, 310, 'squeeze', 'xs b', 'start');
  s += rect(150, 296, 26, 16, P.ui.blueWash, BLUE, 1.25) + text(184, 310, 'fill: the time to fill', 'xs b', 'start');
  return s;
}

/* ---------- Step 9: the flow over a minute ---------- */
// Beat by beat, each stroke volume leaves the aorta and drops into a graduated cylinder marked in stroke
// volumes; small hearts under the beating heart count the beats. A minute of beats is the cardiac output.
const H9 = { x: 4, y: 34, s: 1.06 };
const CYL = { x: 366, w: 64, top: 62, yb: 306, N: 6 };
const outputScene = heartScene({
  h: 402, duration: 5400,
  label: 'A small left heart beats six times. With each squeeze one stroke volume, a round dose of blood, leaves the aorta and drops into a graduated cylinder on the right whose marks are one stroke volume apart, so the cylinder fills a mark at a time; six small hearts under the heart count the beats. The full cylinder stands for the cardiac output: stroke volume times heart rate. Six beats are shown; a resting heart beats about 72 times a minute.',
  hearts: [{ ...H9, key: 'fs9', parts: { aorta: 'aorta sv' } }],
  draw(t) {
    const { N, x, w, top, yb } = CYL, run = span(t, .04, .9), done = Math.min(N, Math.floor(run * N + 1e-9)), within = run * N - done;
    const u = done >= N ? .95 : within;
    const { B, st } = heartAt(u, 1);
    const tick = (yb - top - 10) / N;
    let over = '';
    // the dose: one stroke volume travelling to the cylinder during the squeeze
    const from = native(H9, ARCH_CUT), to = [x + w / 2, top - 6];
    if (done < N && B.phase === 'squeeze') {
      const k = ease.inOut(B.k), bx = lerp(from[0], to[0], k), by = lerp(from[1], to[1], k) - Math.sin(k * Math.PI) * 44, r = Math.sqrt((w - 4) * tick / Math.PI) * .85;
      over += part('sv', `<circle cx="${f(bx)}" cy="${f(by)}" r="${f(r)}" fill="${P.oxy.base}" stroke="${P.oxy.line}" stroke-width="1.25"/><ellipse cx="${f(bx - r * .35)}" cy="${f(by - r * .4)}" rx="${f(r * .3)}" ry="${f(r * .18)}" fill="${WHITE}" fill-opacity=".3"/>`);
    }
    over += curvedArrow([from[0] + 14, from[1] - 8], [lerp(from[0], to[0], .5), top - 54], [to[0], to[1] - 6], MUTED, 2);
    const filled = (done + (B.phase === 'squeeze' || B.phase === 'shut' && u > .8 ? Math.min(1, span(u, .6, .88)) : 0)) / N;
    const level = yb - (yb - top - 10) * Math.min(1, filled);
    over += part('co', fillCol(x, w, level, yb, P.oxy.base));
    over += glass(x, top, yb, w);
    for (let i = 1; i < N; i++) over += line(x, yb - tick * i, x + 14, yb - tick * i, MUTED, 1.5);
    over += text(x + w / 2, 330, 'cardiac output', 'sm b', 'middle');
    over += text(274, 196, 'one stroke volume', 'xs b', 'middle') + text(274, 217, 'each beat', 'xs', 'middle');
    // the beats, counted
    for (let i = 0; i < N; i++) {
      const ic = heartIcon({ x: 82 + i * 28, y: 318, s: .52, beat: 0, parts: { heart: 'rate' } });
      over += i < done ? ic.svg : `<g opacity=".3">${ic.svg}</g>`;
    }
    over += text(16, 324, 'beats', 'xs b', 'start');
    over += text(240, 366, 'stroke volume × heart rate = cardiac output', 'xs b', 'middle');
    const hr = data ? reference('hr') : null;
    over += text(240, 390, hr ? `${N} beats shown; at rest, about ${hr} a minute` : `${N} beats shown, not a whole minute`, 'xs muted', 'middle');
    return { states: [st], over };
  },
});

/* ---------- Step 10: the whole picture ---------- */
// Every input named where it acts on the heart: filling at the full chamber's outline, strength in the
// squeezing wall, afterload in the aorta. One beat's blood leaves by the aortic valve and drops into the sum
// under the heart: blood per beat × heart rate = cardiac output.
const H10 = { x: 128, y: 4, s: 1.2 };
const SUM = { y: 306, sv: 66, rate: 226, co: 398 };   // the sum's row, and the middle of each term
const dose = (x, y) => `<path d="M${x} ${y - 19} C${x + 7} ${y - 6} ${x + 15} ${y} ${x + 15} ${y + 7} A15 14 0 0 1 ${x - 15} ${y + 7} C${x - 15} ${y} ${x - 7} ${y - 6} ${x} ${y - 19} Z" fill="${P.oxy.base}" stroke="${P.oxy.line}" stroke-width="1.5"/><ellipse cx="${x - 6}" cy="${y + 7}" rx="3" ry="5" fill="${WHITE}" fill-opacity=".3"/>`;
function wholePicture() {
  const h = leftHeart({ ...H10, edv: EDV_ML, refs: [EDV_ML], mark: 'contractility', flow: false, key: 'fs10', parts: { aorta: 'afterload', ventricle: 'contractility' } });
  const st = { volume: .8 * EDV_ML, mitral: 0, aortic: 1, squeeze: .7 }, at = h.atFor(st), colR = 374, colL = 112;
  const full = native(H10, [178.5, 149]);
  let s = h.still(st).svg;
  const name = (x, y, words, sub, anchor, to, angle = 45, cls = 'sm b') => text(x, y, words, cls, anchor) + sub.map((w, k) => text(x, y + 21 * (k + 1), w, 'xs muted', anchor)).join('')
    + lead([anchor === 'end' ? x + 6 : x - 6, y - 6], to, angle);
  s += part('afterload', name(colL, 34, 'afterload', ['push-back,', 'held steady'], 'end', native(H10, [71, 64])));
  s += part('preload', name(colR, 158, 'filling', ['preload'], 'start', full));
  s += part('contractility', name(colR, 222, 'strength', ['contractility'], 'start', native(H10, [189, 189])));
  // one beat's blood, out by the aortic valve and down into the sum
  s += part('sv', name(colL, 150, 'one beat', ['goes out here'], 'end', at['aortic-valve']) + arrowFixed([SUM.sv, 184], [SUM.sv, SUM.y - 24], { col: BLUE, w: 3, head: { l: 10, w: 6 } }));
  // the sum
  const { y, sv, rate, co } = SUM, base = y + 40;
  s += part('sv', dose(sv, y + 4) + text(sv, base, 'blood per beat', 'sm b', 'middle') + text(sv, base + 21, 'stroke volume', 'xs muted', 'middle'));
  s += part('rate', path(ecgD([rate - 24, rate + 34], y + 10, rate - 54, rate + 70).replace(/ L[-\d.]+ [-\d.]+$/, ''), INK, 2.25) + text(rate + 6, base, 'heart rate', 'sm b', 'middle') + text(rate + 6, base + 21, 'beats a minute', 'xs muted', 'middle'));
  s += part('co', `<rect x="${co - 68}" y="${y - 24}" width="136" height="${base + 34 - y + 24}" rx="10" fill="${P.ui.blueWash}" stroke="${BLUE}" stroke-width="2"/>` + fillCol(co - 17, 34, y - 6, y + 20, P.oxy.base) + glass(co - 17, y - 14, y + 20, 34)
    + [y - 4, y + 4, y + 12].map(yy => line(co - 17, yy, co - 9, yy, MUTED, 1.5)).join('') + text(co, base, 'cardiac output', 'sm b on-blue', 'middle') + text(co, base + 21, 'blood a minute', 'xs on-blue', 'middle'));
  s += text(145, y + 12, '×', 'lg b', 'middle') + text(313, y + 12, '=', 'lg b', 'middle');
  return s;
}

/* ---------- The change pictures ---------- */
// The chart on top (the lower CHANGE frame); under it, on the right, the ventricle full and emptied, each
// over a dashed outline of the normal ventricle at that moment, with what changed named under it; on the
// left, the per-minute bars (heart rate and cardiac output over dashed normal bars).
const G = CHANGE, CHANGE_H = 420;
const BAR = { x: 16, len: 82, max: 176, h: 18 };
function minuteBars(o, y, words = {}) {
  const row = (yy, label, val, w, dpart) => {
    const L = Math.min(BAR.max, BAR.len * val);
    let s = text(BAR.x, yy, label, 'xs b', 'start');
    if (w) s += text(BAR.x + textWidth(label, 'xs b') + 10, yy, w[0], `xs b ${w[1] || 'blue'}`, 'start');
    s += part(dpart, rect(BAR.x, yy + 8, L, BAR.h, P.ui.blueWash, BLUE, 2, 'rx="3"'));
    s += rect(BAR.x + 1, yy + 9, BAR.len - 2, BAR.h - 2, 'none', P.ui.ghost, 2, 'rx="3" stroke-dasharray="5 4" class="ghost"');
    return s;
  };
  return row(y, 'heart rate', o.rate, words.rate, 'rate') + row(y + 62, 'cardiac output', o.co, words.co, 'co');
}
// How a measure moved, in words for the picture: an arrow and a short phrase.
const moved = (v, b, up, down, same = 'about the same') => { const r = v / b; return r > 1.015 ? ['↑ ' + up] : r < .985 ? ['↓ ' + down] : ['↔ ' + same, 'muted']; };
// The two small ventricles. Built on first use (the shared heart solves a table once, about 150 ms).
const MINI = { s: .66, y: 216, full: 208, empty: 344 };
let minis = null;
const svShare = () => (data ? reference('sv') / reference('edv') : 1 - EMPTY);
function miniHearts(o) {
  if (!minis) minis = {
    full: leftHeart({ x: MINI.full, y: MINI.y, s: MINI.s, edv: EDV_ML, refs: [EDV_ML], flow: false, key: 'fsmf' }),
    empty: leftHeart({ x: MINI.empty, y: MINI.y, s: MINI.s, edv: EDV_ML, refs: [EDV_ML * (1 - svShare())], flow: false, key: 'fsme' }),
  };
  const edv = o.filling / BASE.filling, esv = edv - o.sv / BASE.sv * svShare();
  const cx = k => MINI[k] + 98 * MINI.s;
  // the change named under each heart; what is left behind is named only when the squeeze itself changed
  const under = (k, name, r, up, down) => {
    const [w, cls] = r === null ? ['', 'muted'] : r > 1.02 ? [`↑ ${up}`, 'blue'] : r < .98 ? [`↓ ${down}`, 'blue'] : ['as normal', 'muted'];
    return text(cx(k), 393, name, 'xs b', 'middle') + text(cx(k), 413, w, `xs ${cls}`, 'middle');
  };
  return minis.full.still({ volume: edv * EDV_ML, mitral: 0, aortic: 0, squeeze: 0 }).svg + minis.empty.still({ volume: Math.max(.25, esv) * EDV_ML, mitral: 0, aortic: 0, squeeze: 1 }).svg
    + under('full', 'full', edv, 'fuller', 'less full') + under('empty', 'emptied', Math.abs(o.p.strength - 1) > .02 ? esv / (1 - svShare()) : null, 'more left', 'less left');
}
// What each change moved, named on the picture: [words, class] rows placed in empty space beside the curve.
function namedWords(kind, o, t) {
  const st = CHANGES[kind], a1 = span(t, st[0].to - .06, st[0].to + .06), a2 = st[1] ? span(t, st[1].to - .06, st[1].to + .06) : 0;
  const W = {
    fluids: [[['→ fills more', 'xs b blue'], ['↑ more per beat', 'xs b'], ['along the same curve', 'xs muted']], []],
    diuretics: [[['← fills less', 'xs b blue'], ['↓ less per beat', 'xs b'], ['along the same curve', 'xs muted']], []],
    inotropes: [[['↑ whole curve lifts', 'xs b blue'], ['more per beat', 'xs b'], ['from the same filling', 'xs muted']], []],
    beta: [[['↓ curve dips a little', 'xs b blue'], ['gentler squeeze', 'xs muted']], [['→ slower beats fill longer', 'xs b blue'], ['per beat: about the same', 'xs b']]],
    nitrates: [[['← fills less', 'xs b blue'], ['↓ less per beat', 'xs b'], ['veins hold more blood', 'xs muted']], []],
    failure: [[['↓ curve drops: weaker squeeze', 'xs b red']], [['→ kidneys raise filling:', 'xs b blue'], ['it wins back little', 'xs b']]],
  }[kind];
  // Words go in empty space: under the flat top on the right; when the curve drops, above it on the left;
  // a second stage, above the curve on the left.
  const at = (stage, i) => kind === 'failure' ? [G.x0 + 16, 46 + (stage ? 4 : 0) + i * 20, 'start']
    : stage ? [G.x0 + 16, 46 + i * 20, 'start'] : [G.x1, 130 + i * 20, 'end'];
  let s = '', i0 = 0;
  W.forEach((rows, stage) => rows.forEach(([w, cls], i) => {
    const [x, y, anchor] = at(stage, kind === 'failure' ? i0++ : i);
    s += text(x, y, w, cls, anchor, fade(stage ? a2 : a1));
  }));
  return s;
}
// The arrow that shows what moved, between the normal dot and the changed one (or between stages).
function namedArrows(kind, o, t) {
  const g = BASE;
  let s = '';
  const a = span(t, .3, .6);
  if (kind === 'fluids' || kind === 'diuretics' || kind === 'nitrates') {
    const x1 = +G.px(g.filling), x2 = +G.px(o.filling), y1 = +G.py(g.sv), y2 = +G.py(o.sv);
    if (Math.abs(x2 - x1) > 24) s += `<g ${fade(a)}>${arrow(`M${f(x1 + (x2 > x1 ? 10 : -10))} ${f(y1 + 18)} L${f(x2 + (x2 > x1 ? -8 : 8))} ${f(y2 + 18)}`, C.blue, 3.5)}</g>`;
  }
  if (kind === 'inotropes') {
    const x = +G.px(1) - 18, y1 = +G.py(g.sv) + 2, y2 = +G.py(o.sv) + 2;
    if (y1 - y2 > 16) s += `<g ${fade(a)}>${arrow(`M${x} ${f(y1)} V${f(y2)}`, C.blue, 3.5)}</g>`;
  }
  if (kind === 'beta' || kind === 'failure') {
    // stage 1: from the normal dot to the first stage's dot, beside them; stage 2: from there to the dot now
    const mid = model({ ...NORMAL, ...CHANGES[kind][0].set }), col = kind === 'failure' ? C.red : C.blue;
    const x = +G.px(1) - (kind === 'beta' ? 0 : 18), y1 = +G.py(g.sv), y2 = +G.py(mid.sv);
    if (y2 - y1 > 2) s += `<g ${fade(span(t, .2, .4))}>${arrow(kind === 'beta' ? `M${x} ${f(y1 - 40)} V${f(y1 - 11)}` : `M${x} ${f(y1 + 3)} V${f(y2 - 3)}`, col, 3.5)}</g>`;
    if (o.filling - mid.filling > .04) {
      const xe = +G.px(o.filling) - 8, ye = +G.py(o.sv) + 20, xs = Math.min(+G.px(mid.filling) + 6, xe - 28), ys = +G.py(mid.sv) + 20;
      s += `<g ${fade(span(t, .62, .8))}>${arrow(`M${f(xs)} ${f(ys)} L${f(xe)} ${f(ye)}`, C.blue, 3.5)}</g>`;
    }
  }
  return s;
}
// The chart for a changed heart, drawn over a dashed ghost of normal, with the per-minute bars and the
// small ventricles beneath.
function changeBody(o, { kind = '', t = 1, ghost = true, mid = null } = {}) {
  const ghostPts = G.curvePts(1), live = G.curvePts(o.p.strength), weaker = o.p.strength < .9;
  let s = G.axes();
  if (Math.abs(o.p.strength - 1) > .02) s += betweenFill(ghostPts, live, o.p.strength > 1 ? BLUE : RED, .16);
  if (ghost) s += `<g class="ghost" data-ghost="normal" ${attrs(BASE)}>${chartCurve(ghostPts, { role: 'ghost' })}${ghostDot(G.px(BASE.filling), G.py(BASE.sv))}</g>`;
  s += `<g data-new-state="${kind || 'these settings'}" ${attrs(o)}>`;
  s += chartCurve(live, { col: weaker ? RED : BLUE });
  if (mid) s += ghostDot(G.px(mid.filling), G.py(mid.sv));
  s += dot(G.px(o.filling), G.py(o.sv));
  s += '</g>';
  if (['fluids', 'diuretics', 'nitrates'].includes(kind)) s += text(G.x1, +G.py(perBeat(G.xMax)) - 16, 'same curve as normal', 'xs muted', 'end');
  if (kind) s += namedArrows(kind, o, t) + namedWords(kind, o, t);
  s += minuteBars(o, 276, { rate: moved(o.rate, 1, 'faster', 'slower', 'same'), co: moved(o.co, 1, 'more', 'less', 'same') });
  s += miniHearts(o);
  return { body: s };
}
function compare(o) {
  const dir = (v, up, down) => { const r = v; return r > 1.015 ? ['up', up] : r < .985 ? ['down', down] : ['same', 'about the same']; };
  return [
    ['Filling before the beat', ...dir(o.filling / BASE.filling, 'more', 'less')],
    ['Blood per beat', ...dir(o.sv / BASE.sv, 'more', 'less')],
    ['Heart rate', ...dir(o.rate / BASE.rate, 'faster', 'slower')],
    ['Cardiac output', ...dir(o.co / BASE.co, 'more', 'less')],
  ];
}
const describe = o => compare(o).map(([k, , w]) => `${k.toLowerCase()} ${w}`).join(', ');
const MINI_WORDS = 'Below the graph, two left hearts show the ventricle full and emptied, each over a dashed outline of the normal ventricle at that moment.';
const CHANGE_LABEL = {
  fluids: 'IV fluids. The blue dot slides right and up along the same curve as the dashed normal one: the ventricle fills more and pumps more per beat. The cardiac output bar grows; the heart rate bar is unchanged. The full ventricle grows past its normal outline.',
  diuretics: 'Diuretics. The blue dot slides left and down along the same curve: less filling, less per beat. The cardiac output bar shrinks; the heart rate bar is unchanged. The full ventricle stays inside its normal outline.',
  inotropes: 'Positive inotropes. The whole blue curve lifts above the dashed normal curve, with the gap between them shaded, and at the same filling the dot sits higher: more per beat. The cardiac output bar grows. The full ventricle matches its normal outline; the emptied one is smaller than normal, a harder squeeze.',
  beta: 'Beta-blockers. First the curve dips a little below normal and a short arrow points down; then a second arrow shows the dot sliding a little right as slower beats fill longer, ending at about the normal height. The heart rate bar shrinks, and so does the cardiac output bar.',
  nitrates: 'Venodilators. The blue dot slides left and down along the same curve: veins hold more blood, the heart fills less and pumps less per beat. The cardiac output bar shrinks. The full ventricle stays inside its normal outline.',
  failure: 'Heart failure. First the whole curve drops well below normal and turns red, the gap shaded red, and a red arrow shows the dot falling; then a blue arrow shows the dot sliding right as the kidneys raise filling, but on the low flat curve it climbs only a little. The cardiac output bar stays short. The full ventricle grows past its normal outline and more blood is left after the squeeze.',
};
function change(kind) {
  const twoStage = CHANGES[kind].length > 1;
  return {
    duration: twoStage ? 4600 : 3000,
    render(t) {
      const o = model(stateAt(kind, t));
      const mid = twoStage && t > CHANGES[kind][0].to ? model({ ...NORMAL, ...CHANGES[kind][0].set }) : null;
      const { body } = changeBody(o, { kind, t, mid });
      const label = `${CHANGE_LABEL[kind]} ${MINI_WORDS} Compared with normal: ${describe(o)}.`;
      return { svg: svg(label, body, { h: CHANGE_H }), readout: readout(compare(o).map(([k, d, w]) => [k, d, w])) };
    }
  };
}

/* ---------- The lesson's scenes, one per step kind ---------- */
const scenes = {
  heart: heartScene1,
  fill: fillScene,
  stretch: stretchScene,
  stretchmore: { duration: 3400, render: t => svg('One sarcomere, the repeating unit of a muscle fibre, close up. Zig-zag Z discs stand at each end; thin filaments of actin, drawn as two strands of beads, reach in from them; a thick filament of myosin in the middle has small heads on short necks, and thin titin springs run from each Z disc to its tips. As the sarcomere is stretched past dashed lines where its Z discs began, more heads lean over to grip the thin filaments and turn blue, able to pull, and the force bar rises above its dashed starting level.', stretchMorePicture(t), { h: 364 }) },
  eject: ejectScene,
  curve: { duration: 4400, render: t => svg('A graph of blood per beat, the stroke volume, against filling, the end-diastolic volume. The blue Frank-Starling curve draws itself from left to right over a pale shaded area: steep at first, where a small shaded triangle shows a little more filling giving a lot more per beat, then levelling off, where the same step across gives a tiny rise. A dot marks where a resting heart sits, at the filling marked normal, on the rising part.', curvePicture(t), { h: 300 }) },
  strength: () => svg('Three Frank-Starling curves on one graph. The normal curve is grey and dashed; a stronger heart\'s blue curve sits above it, the gap shaded blue, and a weaker heart\'s red curve below it, the gap shaded red. At the same filling, marked by a dashed line, arrows go up from the normal dot to the blue one and down to the red one: the stronger heart pumps more per beat and the weaker heart less.', strengthPicture(), { h: 290 }),
  rhythm: { duration: 4200, loop: true, render: t => svg('Two rows over the same stretch of time, a slower heart above and a faster heart below. Each row is an ECG trace, a P wave, a sharp QRS and a T wave per beat, over a band that splits every cycle into a rose squeeze block and a blue fill block. The squeeze blocks are the same width in both rows; the fill blocks, the time to fill, are long in the slower heart and short in the faster one. A line sweeps across, colouring each beat and counting them: 4 beats in the slower heart, 7 in the faster.', rhythmPicture(t), { h: 318 }) },
  output: outputScene,
  whole: () => svg('The left heart in the middle of a beat, with each input named where it acts. Filling, the preload, points to a dashed outline: the size of the full ventricle before the squeeze. Strength, the contractility, points to the wall, where blue chevrons push inward. Afterload, the push-back, held steady here, points to the aorta. One beat of blood goes out through the aortic valve and an arrow carries it down to a sum: blood per beat, the stroke volume, drawn as a drop, times heart rate, drawn as two ECG beats, equals cardiac output, the blood a minute, drawn as a measuring cylinder.', wholePicture(), { h: 392 }),
  fluids: change('fluids'),
  diuretics: change('diuretics'),
  inotropes: change('inotropes'),
  beta: change('beta'),
  nitrates: change('nitrates'),
  failure: change('failure'),
};

/* ---------- Shared model state (Clinical values + Explore freely) ---------- */
let params = { ...NORMAL }, data = null;
const SLIDERS = ['filling', 'strength', 'rate'];
// The Clinical values states: each lesson change at its end, except heart failure, whose cited direction is
// the weaker squeeze alone (the lesson's second stage, the kidneys raising filling, is not in that source).
const STATE_PARAMS = {
  fluids: finalState('fluids'), diuretics: finalState('diuretics'), inotropes: finalState('inotropes'),
  beta: finalState('beta'), nitrates: finalState('nitrates'), failure: { ...NORMAL, ...CHANGES.failure[0].set },
};
const LESSON_NOTE = { failure: 'The lesson’s step then adds a second stage the cited source does not cover: the kidneys hold on to salt and water, so filling rises, and on the lower curve blood per beat recovers only a little.' };
const level = v => v < .95 ? 'lower' : v > 1.05 ? 'higher' : 'normal';
const valueOf = id => data.values.find(v => v.id === id);
const reference = id => { const v = valueOf(id); return v.typical ?? (v.low + v.high) / 2; };
// Model results in the textbook's units.
function measures(o) {
  return { edv: reference('edv') * o.filling, sv: reference('sv') * o.sv, hr: reference('hr') * o.rate, co: reference('sv') * o.sv * reference('hr') * o.rate / 1000 };
}
const DECIMALS = { co: 2 };
const fmt = (id, n) => n.toFixed(DECIMALS[id] ?? 0);
const DIRECTION = { up: '↑ Expected increase', down: '↓ Expected decrease', none: '↔ No direct change', variable: '↕ Variable' };
const scaleMax = v => (v.high ?? v.typical) * 2.2;
const posOf = v => n => f(20 + clamp(n / scaleMax(v), 0, 1) * 360);
function syncControls() {
  for (const k of SLIDERS) { $('#' + k).value = params[k]; $(`#${k}-label`).textContent = level(params[k]); }
  $('#clinical-fill').value = params.filling;
  $('#clinical-fill-label').textContent = level(params.filling);
}
function update() {
  syncControls();
  const o = model(params);
  const label = `Illustrative model with these settings, drawn over a faint dashed picture of normal. Compared with normal: ${describe(o)}.`;
  $('#explore-visual').innerHTML = svg(label, changeBody(o).body, { h: CHANGE_H }) + readout(compare(o));
  $('#clinical-visual').innerHTML = svg(label, changeBody(o).body, { h: CHANGE_H });
  if (!data) {
    $('#model-results').textContent = `Illustrative model, relative to normal: blood per beat ×${(o.sv / BASE.sv).toFixed(2)} · heart rate ×${o.rate.toFixed(2)} · cardiac output ×${(o.co / BASE.co).toFixed(2)}.`;
    return;
  }
  const m = measures(o), unit = id => valueOf(id).unit;
  $('#model-results').textContent = `Illustrative model: filled volume ${fmt('edv', m.edv)} ${unit('edv')} · ${m.sv.toFixed(1)} ${unit('sv')} per beat · ${m.hr.toFixed(0)} ${unit('hr')} · cardiac output ${fmt('co', m.co)} ${unit('co')}.`;
  const state = data.states.find(s => s.id === $('#clinical-state').value);
  for (const v of data.values) {
    const row = document.querySelector(`[data-cv="${v.id}"]`);
    if (!row) continue;
    const val = m[v.modelKey];
    row.querySelector('.reading').textContent = `${fmt(v.id, val)} ${v.unit}`;
    const x = posOf(v)(val), marker = row.querySelector('.marker');
    marker.setAttribute('x1', x); marker.setAttribute('x2', x);
    let status;
    if (v.low !== null && v.high !== null) status = val < v.low ? 'below the typical range' : val > v.high ? 'above the typical range' : 'inside the typical range';
    else { const r = val / v.typical; status = Math.abs(r - 1) <= .1 ? 'close to the typical value' : r > 1 ? 'above the typical value' : 'below the typical value'; }
    row.querySelector('.status').textContent = `Model: ${status}`;
    const d = state?.shifts[v.id], dir = row.querySelector('.direction');
    dir.textContent = state ? (d ? DIRECTION[d] : 'No direction given by the cited source for this row') : '';
    dir.classList.toggle('quiet', !d);
  }
}
const custom = () => { $('#clinical-state').value = 'normal'; $('#state-summary').textContent = 'Custom model settings.'; $('#state-source').textContent = ''; };
for (const k of SLIDERS) $('#' + k).addEventListener('input', e => { params[k] = Number(e.target.value); custom(); update(); });
$('#clinical-fill').addEventListener('input', e => {
  params.filling = Number(e.target.value);
  const s = data?.states.find(x => x.id === $('#clinical-state').value);
  $('#state-summary').textContent = s ? `Custom settings: ${s.label} with filling adjusted by hand. The arrows still describe ${s.label} alone.` : 'Custom settings: filling adjusted by hand.';
  update();
});
const resetAll = () => { params = { ...NORMAL }; $('#clinical-state').value = 'normal'; $('#state-summary').textContent = 'Normal teaching baseline.'; $('#state-source').textContent = ''; update(); };
$('#reset').addEventListener('click', resetAll);
$('#clinical-reset').addEventListener('click', resetAll);
$('#clinical-state').addEventListener('change', e => {
  const id = e.target.value;
  params = { ...NORMAL, ...(STATE_PARAMS[id] || {}) };
  const s = data?.states.find(x => x.id === id);
  $('#state-summary').textContent = s ? `${s.label}: ${s.summary} The model now shows this change.${LESSON_NOTE[id] ? ' ' + LESSON_NOTE[id] : ''}` : 'Normal teaching baseline.';
  $('#state-source').textContent = s ? `Directions: ${s.where} [${s.source}]` : '';
  update();
});

/* ---------- Reference data ---------- */
const modelControls = $$('#clinical select, #clinical input, #clinical button');
modelControls.forEach(el => { el.disabled = true; });
async function load() {
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error('Reference file unavailable');
    const loaded = await res.json();
    for (const id of ['edv', 'sv', 'hr', 'co']) {
      const v = loaded.values?.find(x => x.id === id);
      const ok = v && (Number.isFinite(v.typical) && v.typical > 0 || Number.isFinite(v.low) && Number.isFinite(v.high) && v.low > 0 && v.high >= v.low);
      if (!ok) throw new Error('Invalid reference data');
    }
    data = loaded;
    CAP = .95 * reference('edv') / reference('sv');
    BASE = model(NORMAL);
    $('#disclaimer').textContent = data.disclaimer;
    for (const s of data.states) { const opt = document.createElement('option'); opt.value = s.id; opt.textContent = s.label; $('#clinical-state').append(opt); }
    for (const v of data.values) {
      const pos = posOf(v), range = v.low !== null && v.high !== null;
      const row = document.createElement('div');
      row.className = 'value-row'; row.dataset.cv = v.id;
      const left = document.createElement('div');
      left.innerHTML = '<h3></h3><div class="reading"></div><div class="status"></div><div class="direction"></div>';
      left.querySelector('h3').textContent = v.label;
      const right = document.createElement('div');
      const band = range ? `<rect class="band" x="${pos(v.low)}" y="12" width="${f(pos(v.high) - pos(v.low))}" height="22"/><path class="limit" d="M${pos(v.low)} 6 V40 M${pos(v.high)} 6 V40"/>` : '';
      const typ = v.typical !== null ? `<path class="typical" d="M${pos(v.typical)} 8 V38"/>` : '';
      right.innerHTML = `<svg class="gauge" viewBox="0 0 400 46" role="img"><path class="track" d="M20 23 H380"/>${band}${typ}<line class="marker" x1="20" x2="20" y1="4" y2="42"/></svg><div class="key"></div>`;
      right.querySelector('svg').setAttribute('aria-label', `${v.label}: ${range ? 'the textbook range as a shaded band' : 'the textbook typical value as a tick'}, and a marker for the current illustrative model`);
      right.querySelector('.key').textContent = `${range ? `Textbook range ${v.low} to ${v.high} ${v.unit} (shaded)` : `Textbook typical value about ${v.typical} ${v.unit} (tick; no range given)`} · blue line: model`;
      const cite = document.createElement('div'); cite.className = 'citation';
      cite.textContent = `${v.where} [${v.source}]${v.note ? ' · ' + v.note : ''}`;
      row.append(left, right, cite);
      $('#value-rows').append(row);
    }
    for (const [id, citation] of Object.entries(data.sources)) {
      const li = document.createElement('li'); li.textContent = `[${id}] ${citation}`;
      if (data.sourceLinks?.[id]) { const a = document.createElement('a'); a.href = data.sourceLinks[id]; a.textContent = 'DOI'; li.append(' · ', a); }
      $('#sources').append(li);
    }
    const li = document.createElement('li');
    li.textContent = 'Directions for each change: ' + data.states.map(s => `${s.label}: ${s.where} [${s.source}]`).join(' ');
    $('#sources').append(li);
    modelControls.forEach(el => { el.disabled = false; });
  } catch (err) {
    data = null;
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = 'The reference file did not load. Reload the page to try again; the lesson and Explore freely still work on an illustrative curve.';
  }
  BASE = model(NORMAL);
  update();
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
