// Lesson 51: Cardiomyopathies. The kit (/lab/kit/kit.js) runs the page; this file holds the pictures, drawn with the
// shared art library (/lab/kit/art/), and the Clinical values and Explore freely tabs.
//
// Expected behaviour (a single lesson has no test runner: lab-check and lab-walk are its tests):
//   - Every picture is 480 wide and at most 420 tall, set in the kit's text classes, with no two labels overlapping.
//   - The heart is the left heart cut along its length: left atrium above and to the right, the mitral valve, the left
//     ventricle with its apex down and to the right, the septum on its left with the right ventricle beyond it, and the
//     aortic valve and aorta above the septum. The ventricle's size, wall and outflow come from model.js: the chamber
//     follows the model's volume, the wall keeps its muscle as the chamber changes size (so it thickens as it empties),
//     and with a thickened septum the front mitral leaflet swings toward it in the squeeze, leaving the model's
//     outflow opening.
//   - Kit blue is only ever a change: an arrow and the words that name it. Blood is oxygenated red; the right
//     ventricle's blood is the muted venous blue.
//   - No reference number lives in this file. The healthy heart's volumes, rate and heart weight come from
//     clinical-values.json (modelBaseline); if it cannot load, the pictures run on an illustrative stand-in share and
//     no clinical number is printed.
import { lesson } from '/lab/kit/kit.js';
import { svg, text, f, clamp, lerp, ease, span, readout, esc } from '/lab/kit/draw.js';
import { P, smooth, tube, artGhost, arrowFixed, leader, textWidth } from '/lab/kit/art/core.js';
import { nameSources } from '/lab/kit/sources.js';
import { HEALTHY, KEYS, solve, withUnits, ejectFrom } from './model.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const BLUE = P.ui.blue, INK = P.ui.ink, WHITE = P.ui.white;
const smoothstep = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;
const pt = p => `${f(p[0])} ${f(p[1])}`;
const arrowB = (a, b, w = 3.5) => arrowFixed(a, b, { col: P.ui.panel, w: w + 4, head: { l: 13, w: 8.5 } }) + arrowFixed(a, b, { col: BLUE, w, head: { l: 11, w: 6.5 } });

/* ---------- The model, anchored on the data file ---------- */
let cv = null, base = null, eject = 0.6;   // 0.6: the illustrative stand-in share, used only if the data file fails
const SCEN = () => cv?.modelBaseline?.scenarios || STAND_IN_SCEN;
// If the data file cannot load, the pictures still need the scenario settings. These repeat clinical-values.json's
// model settings (multiples of healthy, no clinical units), so the lesson's steps still play.
const STAND_IN_SCEN = {
  healthy: { settings: { ...HEALTHY, atrium: 0 } },
  dcm: { settings: { squeeze: 0.5, stiff: 1, size: 1.35, muscle: 1.3, septum: 0, fill: 1.5, atrium: 0.4 } },
  hcm: { settings: { squeeze: 1.35, stiff: 1.8, size: 0.7, muscle: 1.6, septum: 1, fill: 1.6, atrium: 0.5 } },
  rcm: { settings: { squeeze: 1, stiff: 3.5, size: 0.95, muscle: 1, septum: 0, fill: 2.6, atrium: 1 } },
  morepreload: { settings: { squeeze: 1.35, stiff: 1.8, size: 0.7, muscle: 1.6, septum: 1, fill: 2.6, atrium: 0.5 } },
  lesspreload: { settings: { squeeze: 1.35, stiff: 1.8, size: 0.7, muscle: 1.6, septum: 1, fill: 0.8, atrium: 0.5 } },
};
const settingsOf = id => SCEN()[id].settings;
const run = s => withUnits(solve(s, eject), base);

/* ---------- The left heart, cut along its length ---------- */
// Native frame: the base (valve plane) at y = BASE, the long axis tilting a little to the right from base to apex.
const HX = 236, BASE = 150, WB = 52, WN = 66, LN = 168, HN = 15;
const XM0 = HX + 2, XM1 = HX + WB, XA0 = HX - WB, XA1 = HX - 2, XA = (XA0 + XA1) / 2;
// The chamber at a volume (share of the healthy full ventricle), muscle (x healthy) and septal bulge (0 to 1).
function chamber({ vol, muscle = 1, septum = 0 }) {
  const W = WN * vol ** 0.4, L = LN * vol ** 0.2;
  // the wall keeps its muscle: thinner over a bigger chamber, thicker over a small one
  const h = Math.min(44, HN * muscle * ((WN * LN) / (W * L)) ** 0.7), hs = h * (1 + 0.3 * septum);
  const ax = s => HX + 16 * s, y = s => BASE + L * s;
  const w = s => lerp(WB, W * Math.max(0, 1 - s * s) ** 0.75, smoothstep(s / 0.3));
  const bul = s => septum * 30 * Math.exp(-(((L * s - 24) / 18) ** 2));   // the bulge sits just below the aortic valve
  const ss = Array.from({ length: 19 }, (_, i) => i / 18);
  const endoS = s => [ax(s) - w(s) + bul(s), y(s)], endoF = s => [ax(s) + w(s), y(s)];
  const yo = s => BASE - 4 + (L + 0.8 * h + 4) * s, ro = s => Math.sqrt(Math.max(0, 1 - s ** 4));
  const outS = s => [ax(s) - (w(s) + hs) * ro(s), yo(s)], outF = s => [ax(s) + (w(s) + h) * ro(s), yo(s)];
  const side = (fn, list) => list.map(fn);
  const cav = `${smooth([...side(endoS, ss), ...side(endoF, ss.slice(0, -1).reverse())])} Z`;
  const outer = `${smooth([...side(outS, ss), ...side(outF, ss.slice(0, -1).reverse())])} Z`;
  const sk = ss.filter(s => s <= 0.78);
  const sept = `${smooth(side(outS, sk))} L${pt(endoS(sk[sk.length - 1]))} ${smooth(side(endoS, sk.slice().reverse())).replace(/^M/, 'L')} Z`;
  // the right ventricle: a crescent of venous blood beyond the septum, with its thin free wall
  const rk = ss.filter(s => s >= 0.04 && s <= 0.8), rvOut = rk.map(s => { const [x, yy] = outS(s); return [x - 30 * Math.sin(Math.PI * (s - 0.04) / 0.76) - 2, yy]; });
  const rv = `${smooth(side(outS, rk))} ${smooth(rvOut.slice().reverse()).replace(/^M/, 'L')} Z`;
  const rvWall = smooth(rvOut);
  return { W, L, h, hs, ax, y, w, endoS, endoF, outS, outF, cav, outer, sept, rv, rvWall, sAt: yy => clamp((yy - BASE) / L, 0, 1) };
}
// The mitral leaflets. open: 0 shut to 1 open; sam: 0 to 1, how far the front leaflet's tip swings to target.
function mitral(c, open, sam, target) {
  const A = [XM0, BASE], Pp = [XM1, BASE], co = [XM0 + 26, BASE + 15];
  const aOpen = [XM0 - 4, BASE + 38], pOpen = [XM1 - 6, BASE + 24];
  let aTip = [lerp(co[0], aOpen[0], open), lerp(co[1], aOpen[1], open)];
  if (target && sam > 0) aTip = [lerp(aTip[0], target[0], sam), lerp(aTip[1], target[1], sam)];
  const pTip = [lerp(co[0] + 5, pOpen[0], open), lerp(co[1] + 1, pOpen[1], open)];
  const leaf = (h, tip, bow) => { const m = [(h[0] + tip[0]) / 2 + bow, (h[1] + tip[1]) / 2 + Math.abs(bow) * 0.4]; return `M${pt(h)} Q${pt(m)} ${pt(tip)}`; };
  const d = leaf(A, aTip, 5) + ' ' + leaf(Pp, pTip, -3);
  return { d, aTip, pTip };
}
// The aortic valve's two cusps (as cut), open 0 to 1.
function aortic(open) {
  const tipL = [lerp(XA - 3, XA0 + 6, open), lerp(BASE - 10, BASE - 30, open)], tipR = [lerp(XA + 3, XA1 - 6, open), lerp(BASE - 10, BASE - 30, open)];
  return `M${XA0 + 2} ${BASE} Q${pt([lerp(XA0 + 14, XA0 + 3, open), BASE - 4])} ${pt(tipL)} M${XA1 - 2} ${BASE} Q${pt([lerp(XA1 - 14, XA1 - 3, open), BASE - 4])} ${pt(tipR)}`;
}
const valveStroke = (d, part) => `<g data-part="${part}"><path d="${d}" fill="none" stroke="${P.valve.line}" stroke-width="6" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${P.valve.base}" stroke-width="3.6" stroke-linecap="round"/></g>`;
const AORTA_D = `M${XA} ${BASE + 2} L${XA} 104 C${XA} 64 ${XA - 22} 46 ${XA - 64} 42 L${XA - 92} 42`;
const AORTA = tube(AORTA_D, { wall: 'artery', lumen: 'oxy', w: 50, lumenW: 42, cut: 'end' }).svg;
// The left atrium, a little larger as it enlarges (atrium 0 to 1), with two pulmonary veins entering its roof.
function atrium(a) {
  const cx = 286 + 6 * a, cy = BASE - 44 - 8 * a, rx = 48 + 14 * a, ry = 38 + 12 * a;
  const d = `M${f(cx - rx)} ${f(cy)} A${f(rx)} ${f(ry)} 0 1 1 ${f(cx + rx)} ${f(cy)} A${f(rx)} ${f(ry)} 0 1 1 ${f(cx - rx)} ${f(cy)} Z`;
  const veins = [0.35, 0.7].map(k => tube(`M${f(cx + rx * (k - 0.1))} ${f(cy - ry * 0.7)} L${f(cx + rx * (k + 0.15))} ${f(cy - ry - 22)}`, { wall: 'vein', lumen: 'oxy', w: 14, lumenW: 9, cut: 'end', highlight: false }).svg).join('');
  return { svg: `<g data-part="la">${veins}<path d="${d}" fill="${P.oxy.base}" stroke="${P.myo.line}" stroke-width="7"/><path d="${d}" fill="none" stroke="${P.myo.base}" stroke-width="4.2"/><path d="M${XM0 + 6} ${BASE - 10} H${XM1 - 6} V${BASE + 3} H${XM0 + 6} Z" fill="${P.oxy.base}"/></g>`, c: [cx, cy], rx, ry, d };
}
// Streams of blood: white dashes along a path, moving with phase.
const stream = (pts, op, phase, part = '') => op <= 0.01 ? '' : `<g ${part ? `data-part="${part}" ` : ''}${fade(op)}><path d="${smooth(pts)}" fill="none" stroke="${WHITE}" stroke-opacity=".85" stroke-width="3" stroke-linecap="round" stroke-dasharray="10 12" stroke-dashoffset="${f(-44 * phase)}"/></g>`;

// st: { vol, muscle, septum, gap, atrium, open (mitral 0..1), aorticOpen, inflow, outflow, phase, ghost: { vol } or null }
function heart(st) {
  const c = chamber(st);
  const yGap = BASE + 20, xs = c.endoS(c.sAt(yGap))[0];
  // with a thickened septum, the front leaflet swings toward it in the squeeze and stops the model's gap away
  const D = 58 * (st.gap ?? 1), sam = (st.septum || 0) > 0 ? clamp((1 - (st.gap ?? 1)) / 0.62, 0, 1) * (1 - (st.open ?? 1)) : 0;
  const mv = mitral(c, st.open ?? 1, sam, [xs + D, yGap]);
  const la = atrium(st.atrium || 0);
  let b = '';
  b += `<g data-part="rv"><path d="${c.rv}" fill="${P.deoxy.base}" opacity=".55"/><path d="${c.rvWall}" fill="none" stroke="${P.myo.line}" stroke-width="7" stroke-linecap="round"/><path d="${c.rvWall}" fill="none" stroke="${P.myo.base}" stroke-width="4.5" stroke-linecap="round"/></g>`;
  b += `<g data-part="aorta">${AORTA}</g>`;
  b += la.svg;
  b += `<g data-part="wall"><path d="${c.outer}" fill="${P.myo.cut}" stroke="${P.myo.line}" stroke-width="1.75"/></g>`;
  b += `<g data-part="septum"><path d="${c.sept}" fill="${P.septum.base}" stroke="${P.myo.line}" stroke-width="1.1"/></g>`;
  b += `<g data-part="lv"><path d="${c.cav}" fill="${P.oxy.base}" stroke="${P.oxy.lo}" stroke-width="2.5"/></g>`;
  // the base: the aortic root's floor and the mitral opening, in blood, so the chamber runs into both
  b += `<path d="M${XA0 + 2} ${BASE - 6} H${XA1 - 1} V${BASE + 4} H${XA0 + 2} Z" fill="${P.oxy.base}"/>`;
  b += `<path d="M${XA1 - 1} ${BASE - 6} H${XM0 + 1} V${BASE + 2} H${XA1 - 1} Z" fill="${P.myo.cut}" stroke="${P.myo.line}" stroke-width="1.1"/>`;
  b += valveStroke(aortic(st.aorticOpen ?? 0), 'aortic');
  b += valveStroke(mv.d, 'mitral');
  const ph = st.phase || 0;
  b += stream([[la.c[0] + 6, la.c[1] + 4], [(XM0 + XM1) / 2 + 4, BASE + 6], [c.ax(0.55) + 8, c.y(0.55)]], st.inflow || 0, ph);
  const lane = Math.max(4, D / 2);
  b += stream([[c.ax(0.55) - 6, c.y(0.55)], [xs + lane, yGap + 22], [xs + lane - 2, yGap - 6], [XA, BASE - 24], [XA, BASE - 70]], st.outflow || 0, ph, 'outflow');
  if (st.ghost) {
    const g = chamber({ vol: st.ghost.vol });
    b += `<g data-ghost="normal">${artGhost(g.cav)}${artGhost(g.outer)}</g>`;
  }
  return { body: b, c, mv, xs, yGap, D, la };
}
// One beat of a ventricle: systole (emptying) from 0 to 0.38, diastole (filling) after.
const SYS = 0.38;
function beatAt(m, phi) {
  phi = ((phi % 1) + 1) % 1;
  if (phi < SYS) { const k = ease.inOut(phi / SYS); return { vol: lerp(m.edv, m.esv, k), open: 0, aorticOpen: Math.sin(Math.PI * clamp(phi / SYS, 0, 1)) > 0.12 ? 1 : 0, outflow: Math.sin(Math.PI * phi / SYS), inflow: 0, phase: phi, sys: true }; }
  const k = ease.out((phi - SYS) / (1 - SYS));
  return { vol: lerp(m.esv, m.edv, k), open: clamp((phi - SYS) / 0.06, 0, 1), aorticOpen: 0, outflow: 0, inflow: Math.sin(Math.PI * clamp((phi - SYS) / (1 - SYS), 0, 1)), phase: phi, sys: false };
}

/* ---------- Labels ---------- */
// A label in a margin column with a leader to its target. side 'left' starts at x = 12, 'right' ends at x = 468.
function tag(words, y, target, side = 'right', cls = 'sm b', sub = '') {
  const x = side === 'right' ? 468 : 12, anchor = side === 'right' ? 'end' : 'start';
  const w = Math.max(textWidth(words, cls), sub ? textWidth(sub, 'xs muted') : 0);
  const from = side === 'right' ? [x - w - 6, y - 6] : [x + w + 6, y - 6];
  return text(x, y, words, cls, anchor) + (sub ? text(x, y + 21, sub, 'xs muted', anchor) : '') + (target ? leader(from, target) : '');
}
const H = 404;   // the heart pictures' height

/* ---------- Steps 1 to 3: the healthy heart, still ---------- */
const NORMAL_M = () => run(HEALTHY);
function heartStill() {
  const m = NORMAL_M(), hh = heart({ vol: m.edv, open: 1 });
  let b = hh.body;
  b += tag('left atrium', 66, [hh.la.c[0] + 20, hh.la.c[1] + 4]);
  b += tag('mitral valve', 186, [XM1 - 6, BASE + 22]);
  b += tag('left ventricle', 262, [hh.c.ax(0.55) + 10, hh.c.y(0.55)]);
  b += tag('aorta', 66, [XA - 40, 50], 'left');
  return b;
}
function muscleStill() {
  const m = NORMAL_M(), hh = heart({ vol: m.edv, open: 1 });
  let b = hh.body;
  const s = 0.5, [ox] = hh.c.outF(s), [ix] = hh.c.endoF(s);
  b += tag('myocardium', 250, [(ox + ix) / 2, hh.c.y(s)], 'right', 'sm b', 'heart muscle');
  b += tag('the wall', 340, [(hh.c.outS(0.6)[0] + hh.c.endoS(0.6)[0]) / 2, hh.c.y(0.6)], 'left', 'sm b', 'one muscle');
  return b;
}
function outflowStill() {
  const m = NORMAL_M(), hh = heart({ vol: m.esv + 0.15, open: 0, aorticOpen: 1, outflow: 1, phase: 0.2 });
  let b = hh.body;
  const s = 0.45, sx = (hh.c.outS(s)[0] + hh.c.endoS(s)[0]) / 2;
  b += tag('aortic valve', 100, [XA0 + 8, BASE - 18], 'left');
  b += tag('outflow tract', 196, [hh.xs + 14, hh.yGap + 10], 'left');
  b += tag('septum', 270, [sx, hh.c.y(s)], 'left');
  b += tag('right ventricle', 336, [hh.c.outS(0.5)[0] - 14, hh.c.y(0.5)], 'left', 'xs b');
  b += tag('mitral valve', 186, [hh.mv.aTip[0], hh.mv.aTip[1] - 2]);
  return b;
}

/* ---------- Step 4: the beat; step 5: what one beat pushes out ---------- */
function beatScene() {
  return {
    duration: 3600, loop: true, rest: 0.2,
    render(t) {
      const m = NORMAL_M(), bt = beatAt(m, t), hh = heart({ ...bt });
      let b = hh.body;
      b += text(468, 66, bt.sys ? 'systole' : 'diastole', 'lg b', 'end');
      b += text(468, 94, bt.sys ? 'squeezes and empties' : 'relaxes and fills', 'xs muted', 'end');
      b += tag('mitral valve', 196, [XM1 - 6, BASE + 20]);
      return { svg: svg('The left heart through one beat. In diastole the muscle relaxes, the mitral valve opens and blood streams in from the left atrium. In systole the mitral valve shuts, the aortic valve opens and blood streams out into the aorta while the wall thickens.', b, { h: H }), stage: bt.sys ? 'systole' : 'diastole' };
    },
  };
}
// Two bars on the right: how much the full ventricle holds, and how much one beat pushes out of it.
function volBars(m, { ghost = null, y = 250, k = 1 } = {}) {
  const S = 100 / 1.2, x0 = 356;
  const full = m.edv * S, out = m.sv * S * k;
  let s = '';
  s += text(x0, y - 22, 'filled', 'xs b', 'start');
  s += `<rect x="${x0}" y="${y - 12}" width="${f(full)}" height="16" fill="${P.oxy.base}" stroke="${P.oxy.line}" stroke-width="1.2"/>`;
  s += `<g data-part="sv">${text(x0, y + 30, 'pushed out', 'xs b', 'start')}<rect x="${x0}" y="${y + 40}" width="${f(Math.max(1, out))}" height="16" fill="${P.oxy.lo}" stroke="${P.oxy.line}" stroke-width="1.2"/></g>`;
  if (ghost) s += `<g data-ghost="normal">${artGhost(`M${x0 + ghost.edv * S} ${y - 16} V${y + 8}`)}${artGhost(`M${x0 + ghost.sv * S} ${y + 36} V${y + 60}`)}</g>`;
  return s;
}
function ejectionScene() {
  return {
    duration: 3600, loop: true, rest: 0.38,
    render(t) {
      const m = NORMAL_M(), bt = beatAt(m, t), hh = heart({ ...bt });
      const pushed = bt.sys ? ease.inOut(t / SYS) : 1 - ease.out((t - SYS) / (1 - SYS));
      let b = hh.body + volBars(m, { k: clamp(pushed, 0, 1) });
      b += `<g data-part="ef">${text(356, 340, 'a little under', 'xs b', 'start')}${text(356, 362, 'three fifths out', 'xs b', 'start')}</g>`;
      b += text(468, 66, bt.sys ? 'systole' : 'diastole', 'lg b', 'end');
      return { svg: svg('The left heart beating, with two bars beside it: how much blood the filled ventricle holds, and how much one beat pushes out. The second bar fills during the squeeze to a little under three fifths of the first; the rest stays behind.', b, { h: H }), stage: bt.sys ? 'systole' : 'diastole' };
    },
  };
}

/* ---------- Step 6: more filling, a stronger squeeze ---------- */
function stretchScene() {
  const more = { ...HEALTHY, fill: 1.8 };
  return {
    duration: 5200, stages: [[0, 'it fills more'], [0.5, 'it squeezes']],
    render(t) {
      const m0 = NORMAL_M(), m1 = run(more), e = ease.inOut(span(t, 0.05, 0.42)), q = ease.inOut(span(t, 0.52, 0.92));
      const edv = lerp(m0.edv, m1.edv, e), sv = lerp(m0.sv, m1.sv, e);
      const vol = lerp(edv, edv - sv, q), gvol = lerp(m0.edv, m0.esv, q);
      const hh = heart({ vol, open: q > 0 ? 0 : 1, aorticOpen: q > 0.02 && q < 0.98 ? 1 : 0, outflow: Math.sin(Math.PI * q), inflow: t < 0.45 ? 0.8 : 0, phase: t * 2, ghost: { vol: gvol } });
      let b = hh.body + volBars({ edv, sv }, { ghost: m0, k: q });
      const s = 0.45, gx = chamber({ vol: m0.edv }).endoF(s)[0], nx = chamber({ vol: edv }).endoF(s)[0];
      b += `<g ${fade(span(t, 0.12, 0.3))}>${arrowB([gx + 2, hh.c.y(s)], [Math.max(gx + 16, nx + 4), hh.c.y(s)])}${text(12, 366, 'fills more', 'sm b blue', 'start')}</g>`;
      b += `<g ${fade(span(t, 0.7, 0.9))}>${text(12, 392, 'pushes out more', 'sm b blue', 'start')}</g>`;
      return svg('The left ventricle drawn over a dashed outline of a normal filling. It fills more, so its wall is stretched further; then it squeezes and pushes out more blood than the normal beat, shown by the second bar passing the dashed mark of the normal amount.', b, { h: H });
    },
  };
}

/* ---------- Step 7: a stiff wall fills poorly ---------- */
// A pressure bar on the right: how hard the blood in the atrium pushes in (filling pressure, x normal).
function fillBar(fill, { ghost = true, y = 250 } = {}) {
  const x0 = 356, S = 40;
  let s = `<g data-part="la">${text(x0, y - 22, 'filling pressure', 'xs b', 'start')}<rect x="${x0}" y="${y - 12}" width="${f(S * fill)}" height="16" fill="${P.myo.cutEdge}" stroke="${P.myo.line}" stroke-width="1.2"/></g>`;
  if (ghost) s += `<g data-ghost="normal">${artGhost(`M${x0 + S} ${y - 16} V${y + 8}`)}</g>`;
  return s;
}
function stiffScene() {
  const st = { ...HEALTHY, stiff: 3.5 };
  return {
    duration: 5200, stages: [[0, 'the wall stiffens'], [0.5, 'the pressure rises']],
    render(t) {
      const e = ease.inOut(span(t, 0.05, 0.42)), q = ease.inOut(span(t, 0.52, 0.92));
      const m0 = NORMAL_M(), fill = lerp(1, 2.6, q), m = run({ ...st, stiff: lerp(1, 3.5, e), fill });
      const hh = heart({ vol: m.edv, open: 1, inflow: 0.7, phase: t * 2, atrium: 0.6 * q, ghost: { vol: m0.edv } });
      let b = hh.body + fillBar(fill);
      b += `<g data-part="wall">${text(356, 312, 'stiff wall:', 'xs b', 'start')}${text(356, 334, 'fills less', 'xs b', 'start')}</g>`;
      const s = 0.45, gx = chamber({ vol: m0.edv }).endoF(s)[0], nx = hh.c.endoF(s)[0];
      b += `<g ${fade(span(t, 0.2, 0.4))}>${arrowB([gx - 2, hh.c.y(s) + 30], [Math.min(gx - 14, nx - 4), hh.c.y(s) + 30])}${text(12, 366, 'fills less', 'sm b blue', 'start')}</g>`;
      b += `<g ${fade(span(t, 0.7, 0.9))}>${text(12, 392, 'pressure must rise', 'sm b blue', 'start')}</g>`;
      return svg('The left ventricle at the end of filling, over a dashed outline of a normal one. As its wall stiffens it fills less at the same pressure. Then the filling pressure bar rises well past its dashed normal mark, the atrium enlarges, and the ventricle fills back only part of the way.', b, { h: H });
    },
  };
}

/* ---------- Step 8: a narrow way out needs a pressure difference ---------- */
function narrowScene() {
  return {
    duration: 4600, loop: false, stages: [[0, 'the way out narrows'], [0.55, 'the pressure difference grows']],
    render(t) {
      const e = ease.inOut(span(t, 0.05, 0.55)), gap = lerp(1, 0.35, e), top = 86, bot = 214, mid = (top + bot) / 2, half = (bot - top) / 2;
      const pinch = half * (1 - gap), wallD = sign => { const y0 = sign < 0 ? top : bot; return `M40 ${y0} L170 ${y0} C205 ${y0} 215 ${f(y0 - sign * pinch)} 240 ${f(y0 - sign * pinch)} C265 ${f(y0 - sign * pinch)} 275 ${y0} 310 ${y0} L440 ${y0}`; };
      let b = `<path d="M40 ${top} L440 ${top} L440 ${bot} L40 ${bot} Z" fill="${P.oxy.base}"/>`;
      // the narrowing muscle, as a bulge into the passage from each side
      const bump = sign => { const y0 = sign < 0 ? top : bot, y1 = sign < 0 ? top - 16 : bot + 16; return `${wallD(sign)} L440 ${y1} L40 ${y1} Z`; };
      b += `<g data-part="outflow"><path d="${bump(-1)}" fill="${P.myo.cut}" stroke="${P.myo.line}" stroke-width="1.75"/><path d="${bump(1)}" fill="${P.septum.base}" stroke="${P.myo.line}" stroke-width="1.75"/></g>`;
      b += `<g data-ghost="normal">${artGhost(`M170 ${top} L310 ${top} M170 ${bot} L310 ${bot}`)}</g>`;
      // the stream: wide and slow before the narrowing, a fast jet through it
      const ph = (t * 3) % 1, lanes = [-0.6, 0, 0.6];
      b += lanes.map(k => `<path d="M50 ${f(mid + k * half * 0.8)} C170 ${f(mid + k * half * 0.8)} 200 ${f(mid + k * (half - pinch) * 0.8)} 240 ${f(mid + k * (half - pinch) * 0.8)} C280 ${f(mid + k * (half - pinch) * 0.8)} 310 ${f(mid + k * half * 0.8)} 430 ${f(mid + k * half * 0.8)}" fill="none" stroke="${WHITE}" stroke-opacity=".8" stroke-width="2.6" stroke-dasharray="10 12" stroke-dashoffset="${f(-44 * ph)}"/>`).join('');
      b += `<g data-part="jet" ${fade(e)}><path d="M222 ${mid} H262" stroke="${WHITE}" stroke-width="4" stroke-linecap="round"/></g>`;
      b += text(40, 60, 'from the ventricle', 'xs b', 'start') + text(440, 60, 'into the aorta', 'xs b', 'end');
      // two pressure bars: before and after the narrowing
      const yb = 362, S = 42, before = 1 + 1.6 * (1 / (gap * gap) - 1) / 7.2, after = 1;
      b += `<g data-part="gradient"><rect x="70" y="${f(yb - S * before)}" width="40" height="${f(S * before)}" fill="${P.myo.cutEdge}" stroke="${P.myo.line}" stroke-width="1.2"/><rect x="370" y="${yb - S * after}" width="40" height="${S * after}" fill="${P.myo.cutEdge}" stroke="${P.myo.line}" stroke-width="1.2"/>`;
      b += `<path d="M40 ${yb + 0.5} H440" stroke="${INK}" stroke-width="1.25"/>${text(90, yb + 24, 'pressure before', 'xs muted')}${text(390, yb + 24, 'after', 'xs muted')}</g>`;
      b += `<g data-ghost="normal">${artGhost(`M64 ${yb - S} H116`)}</g>`;
      b += `<g ${fade(span(t, 0.6, 0.85))}>${arrowB([90, yb - S - 4], [90, yb - S * before + 6])}${text(150, 330, 'the gradient grows', 'sm b blue', 'start')}</g>`;
      return svg('A passage from the ventricle to the aorta, with muscle bulging into it from both sides until it is narrow. White streams speed up through the narrowing. Below, a pressure bar before the narrowing rises well above its dashed normal mark while the bar after it stays the same: the pressure gradient grows.', b, { h: 396 });
    },
  };
}

/* ---------- Gradient meter, for the hypertrophic hearts ---------- */
const DROP_MAX = 14;
function gradMeter(drop, { ref = null, y = 300 } = {}) {
  const x0 = 356, S = 110, X = d => x0 + S * clamp(d / DROP_MAX, 0, 1);
  let s = `<g data-part="gradient">${text(x0 + S, y - 22, 'outflow gradient', 'xs b', 'end')}<path d="M${x0} ${y - 4} H${x0 + S}" stroke="${P.ui.rule}" stroke-width="10" stroke-linecap="butt"/><rect x="${x0}" y="${y - 9}" width="${f(Math.max(1, X(drop) - x0))}" height="10" fill="${P.myo.line}"/></g>`;
  if (ref != null) s += `<path d="M${f(X(ref))} ${y - 15} V${y + 7}" stroke="${INK}" stroke-width="2" stroke-dasharray="2 3"/>`;
  return s;
}

/* ---------- What changes it: each disease or preload state ---------- */
// Each morphs from the healthy heart (t = 0) to the changed one, then squeezes once, over a dashed healthy outline.
// Preload steps first become the hypertrophic heart, then change its filling.
const CHANGE = {
  dcm: { title: 'Dilated cardiomyopathy', to: 'dcm' },
  hcm: { title: 'Hypertrophic cardiomyopathy with outflow obstruction', to: 'hcm' },
  rcm: { title: 'Restrictive cardiomyopathy', to: 'rcm' },
  morepreload: { title: 'More preload in hypertrophic cardiomyopathy', from: 'hcm', to: 'morepreload' },
  lesspreload: { title: 'Less preload in hypertrophic cardiomyopathy', from: 'hcm', to: 'lesspreload' },
};
const mix = (a, b, k) => Object.fromEntries([...KEYS, 'atrium'].map(key => [key, lerp(a[key] ?? 0, b[key] ?? 0, k)]));
function compareRows(m, ref) {
  const w = (a, b, up, down, tol = 0.03) => { const d = a > b * (1 + tol) ? 'up' : a < b * (1 - tol) ? 'down' : 'same'; return [d, d === 'up' ? up : d === 'down' ? down : 'about the same']; };
  return [
    ['Filled volume', ...w(m.edv, ref.edv, 'larger', 'smaller')],
    ['Stroke volume', ...w(m.sv, ref.sv, 'larger', 'smaller')],
    ['Ejection fraction', ...w(m.ef, ref.ef, 'higher', 'lower')],
    ['Outflow opening', ...w(m.gap, ref.gap, 'wider', 'narrower')],
  ];
}
function changeScene(kind) {
  const c = CHANGE[kind];
  const two = !!c.from;
  return {
    duration: two ? 6400 : 5600,
    stages: two ? [[0, 'the wall thickens'], [0.3, kind === 'morepreload' ? 'it fills more' : 'it fills less'], [0.6, 'it squeezes']] : [[0, 'the muscle changes'], [0.55, 'it squeezes']],
    render(t) {
      const healthy = { ...HEALTHY, atrium: 0 }, A = settingsOf(c.from || c.to), Z = settingsOf(c.to);
      const e1 = ease.inOut(span(t, 0.04, two ? 0.28 : 0.48)), e2 = two ? ease.inOut(span(t, 0.32, 0.56)) : 1;
      const q = ease.inOut(span(t, two ? 0.62 : 0.56, 0.94));
      const s = two ? mix(mix(healthy, A, e1), Z, e2) : mix(healthy, Z, e1);
      const m = run(s), m0 = NORMAL_M(), ref = c.from ? run(A) : m0;
      const vol = lerp(m.edv, m.esv, q), gvol = lerp(m0.edv, m0.esv, q);
      // more preload: no eligible source at hand states what it does to the obstruction, so the outflow is drawn as
      // the usual hypertrophic heart's and no gradient bar or outflow arrow is shown
      const held = kind === 'morepreload';
      const hh = heart({ vol, muscle: s.muscle, septum: s.septum, gap: lerp(1, held ? ref.gap : m.gap, q), atrium: s.atrium, open: q > 0 ? 0 : 1, aorticOpen: q > 0.02 && q < 0.98 ? 1 : 0, outflow: Math.sin(Math.PI * q), inflow: q > 0 ? 0 : 0.6, phase: t * 2, ghost: { vol: gvol } });
      let b = hh.body;
      const words = [];
      const sy = 0.45, g = chamber({ vol: gvol }), gx = g.endoF(sy)[0], nx = hh.c.endoF(sy)[0], yy = hh.c.y(sy);
      if (kind === 'dcm') {
        b += `<g ${fade(span(t, 0.2, 0.45))}>${arrowB([gx + 2, yy], [Math.max(gx + 18, nx + 2), yy])}</g>`;
        words.push(['chamber enlarges', span(t, 0.2, 0.45)], ['squeeze weakens: little empties', span(t, 0.75, 0.94)]);
      }
      if (kind === 'hcm' || two) {
        const wx = hh.c.outF(0.4)[0];
        if (kind === 'hcm') b += `<g ${fade(span(t, 0.2, 0.45))}>${arrowB([wx + 26, hh.c.y(0.4) - 18], [wx + 6, hh.c.y(0.4) - 4])}</g>`;
        // the dotted mark on the gradient bar: the usual hypertrophic heart's gradient at this moment of the squeeze
        if (!held) b += gradMeter(lerp(0, m.drop, q), { ref: two ? run(A).drop * q : null });
        if (kind === 'hcm') words.push(['wall thickens', span(t, 0.2, 0.45)], ['outflow narrows', span(t, 0.78, 0.94)]);
        // the outflow, named with an arrow into the gap between the septum and the front mitral leaflet
        if (!held) b += `<g ${fade(span(t, 0.78, 0.94))}>${arrowB([hh.xs - 64, hh.yGap + 66], [hh.xs + hh.D / 2, hh.yGap + 6])}</g>`;
      }
      if (kind === 'morepreload') words.push(['fills more', span(t, 0.36, 0.56)], ['stroke volume rises', span(t, 0.8, 0.95)]);
      if (kind === 'lesspreload') words.push(['fills less', span(t, 0.36, 0.56)], ['in the model: outflow narrows', span(t, 0.8, 0.95)]);
      if (kind === 'rcm') {
        b += `<g ${fade(span(t, 0.25, 0.48))}>${arrowB([hh.la.c[0] + hh.la.rx + 28, hh.la.c[1] + 26], [hh.la.c[0] + hh.la.rx + 4, hh.la.c[1] + 10])}</g>`;
        words.push(['stiff: fills a little less', span(t, 0.2, 0.45)], ['the atrium enlarges', span(t, 0.25, 0.48)]);
      }
      if (two) {
        const gy = hh.c.y(0.5), ax = run(A), gA = chamber({ vol: ax.edv, muscle: A.muscle, septum: A.septum }).endoF(0.5)[0], gZ = chamber({ vol: run(Z).edv, muscle: Z.muscle, septum: Z.septum }).endoF(0.5)[0];
        b += `<g ${fade(span(t, 0.36, 0.56) * (1 - span(t, 0.6, 0.66)))}>${arrowB([gA, gy], [kind === 'morepreload' ? Math.max(gA + 16, gZ + 2) : Math.min(gA - 16, gZ - 2), gy])}</g>`;
      }
      words.forEach(([w, op], i) => { b += `<g ${fade(op)}>${text(12, 370 + i * 26, w, 'sm b blue', 'start')}</g>`; });
      const fin = run(Z);
      const label = `${c.title}, drawn over a dashed outline of a healthy left ventricle. ${{
        dcm: 'The chamber enlarges while its wall stays about as thick as normal; when it squeezes, only a small share of its blood is pushed out.',
        hcm: 'The wall thickens, most of all at the septum, and the chamber shrinks; as it squeezes, the front mitral leaflet swings toward the bulging septum and the outflow tract narrows, and the outflow gradient bar grows.',
        rcm: 'The wall stays about as thick but stiffens; the chamber fills a little less even though the left atrium, enlarged, pushes harder; the squeeze still pushes out about the normal share.',
        morepreload: 'The heart first becomes the thick-walled hypertrophic heart, then fills more; the more stretched muscle squeezes harder and pushes out more blood. The outflow is drawn as the usual hypertrophic heart\'s, with no claim about how more filling changes it.',
        lesspreload: 'The heart first becomes the thick-walled hypertrophic heart, then fills less; as it squeezes, the septum and the mitral leaflet come closer, so the outflow narrows further and the gradient bar passes the dotted mark of the usual hypertrophic heart.',
      }[kind]}`;
      // no model readout here: the picture names only the changes the state's quoted sources state
      return svg(label, b, { h: 420 });
    },
  };
}

/* ---------- Scenes, one per step kind ---------- */
const still = (label, draw) => () => svg(label, draw(), { h: H });
const scenes = {
  heart: still('The left side of the heart cut along its length: the left atrium above and to the right, the mitral valve below it opening into the thick-walled left ventricle, and the aorta rising from the ventricle to the upper left.', heartStill),
  muscle: still('The same left heart, with the thick wall around the left ventricle labelled as myocardium, heart muscle, all one muscle from the septum round the tip to the outer wall.', muscleStill),
  outflow: still('The left heart during the squeeze. A white stream of blood runs up along the septum, through the outflow tract between the septum and the front mitral leaflet, and out through the open aortic valve. The right ventricle lies beyond the septum.', outflowStill),
  beat: beatScene(),
  ejection: ejectionScene(),
  stretch: stretchScene(),
  stiff: stiffScene(),
  narrow: narrowScene(),
  dcm: changeScene('dcm'),
  hcm: changeScene('hcm'),
  rcm: changeScene('rcm'),
  morepreload: changeScene('morepreload'),
  lesspreload: changeScene('lesspreload'),
};

/* ---------- Explore freely ---------- */
const SLIDERS = ['squeeze', 'stiff', 'septum', 'fill'];
let shape = { size: 1, muscle: 1, atrium: 0 };   // from the chosen preset; the sliders do not move these
const ui = () => Object.fromEntries(['preset', ...SLIDERS].map(k => [k, $(`#${k}`)]));
function exploreSettings() {
  const u = ui();
  return { ...HEALTHY, ...shape, ...Object.fromEntries(SLIDERS.map(k => [k, +u[k].value])) };
}
function setPreset(id) {
  const u = ui(), s = settingsOf(id);
  shape = { size: s.size, muscle: s.muscle, atrium: s.atrium };
  for (const k of SLIDERS) u[k].value = s[k];
  u.preset.value = id;
}
const same = (a, b) => [...KEYS, 'atrium'].every(k => Math.abs((a[k] ?? 0) - (b[k] ?? 0)) < 1e-6);
const matchedState = () => Object.keys(SCEN()).find(id => same(exploreSettings(), settingsOf(id))) || null;
const x = (v, d = 2) => `${v.toFixed(d)} × healthy`;
// No eligible source at hand states what more preload does to the hypertrophic obstruction, so above the filling of
// the state it is compared with (the usual hypertrophic heart), with a bulging septum, the outflow is withheld
// everywhere: drawn at the opening it has at that usual filling, with no gradient bar, no opening or gradient
// number and no obstruction marker. heldGap gives that opening, or null when nothing is withheld.
const WITHHOLD = () => cv?.states?.find(x => (x.withheldMeasures || []).includes('obstruction')) || null;
function heldGap(s) {
  const from = WITHHOLD()?.withheldFrom || 'hcm', f0 = settingsOf(from).fill;
  return s.septum > 0 && s.fill > f0 + 1e-6 ? run({ ...s, fill: f0 }).gap : null;
}
const WITHHELD_NOTE = () => WITHHOLD()?.withheldNote || 'Not shown: no direction is claimed for the obstruction with more preload';
// hold: a gap to draw instead of the model's, with no gradient bar
function explorePicture(s, m, t, { hold = null } = {}) {
  const bt = beatAt(m, t), m0 = NORMAL_M(), gap = hold ?? m.gap;
  const hh = heart({ ...bt, muscle: s.muscle, septum: s.septum, gap: bt.sys ? lerp(1, gap, Math.sin(Math.PI / 2 * clamp(t / SYS, 0, 1))) : 1, atrium: s.atrium, ghost: { vol: beatAt(m0, t).vol } });
  let b = hh.body + (s.septum > 0 && hold == null ? gradMeter(bt.sys ? m.drop * Math.sin(Math.PI / 2 * clamp(t / SYS, 0, 1)) : 0, { y: 330 }) : '');
  b += text(468, 66, bt.sys ? 'systole' : 'diastole', 'lg b', 'end');
  return b;
}
let exploreT = 0.3;
function renderExplore() {
  const s = exploreSettings(), m = run(s), u = ui();
  for (const k of SLIDERS) $(`#${k}-out`).textContent = k === 'septum' ? `${Math.round(+u[k].value * 100)}%` : x(+u[k].value);
  const id = matchedState();
  u.preset.value = id || 'custom';
  const hold = heldGap(s);
  const cmp = compareRows(m, NORMAL_M()).filter(([k]) => hold == null || k !== 'Outflow opening');
  $('#explore-visual').innerHTML = svg(`The model's left ventricle at ${esc(id ? SCEN()[id].label.toLowerCase() : 'custom settings')}, at one moment of its beat, over a dashed outline of a healthy one. Compared with healthy: ${cmp.map(([k, , w]) => `${k.toLowerCase()} ${w}`).join('; ')}.${hold != null ? ' The outflow is drawn as at the usual hypertrophic filling, with no gradient bar: no direction is claimed for it.' : ''}`, explorePicture(s, m, exploreT, { hold }), { h: H }) + readout(cmp);
  const v = m.values;
  const rows = v ? [['Filled volume', `${Math.round(v.edv)} mL`], ['Left after the squeeze', `${Math.round(v.esv)} mL`], ['Stroke volume', `${Math.round(v.sv)} mL`], ['Ejection fraction', `${Math.round(v.lvef)}%`], ['Cardiac output', `${v.co.toFixed(2)} L/min`]]
    : [['Filled volume', x(m.edv)], ['Stroke volume', x(m.sv / NORMAL_M().sv)], ['Ejection fraction', `${Math.round(m.ef * 100)}% (stand-in)`]];
  if (hold != null) rows.push(['Outflow opening and gradient', 'not shown above the usual hypertrophic filling (no cited direction)']);
  else rows.push(['Outflow opening', `${Math.round(m.gap * 100)}% of healthy`], ['Outflow gradient', `${m.drop.toFixed(1)} (model units; 0 = wide open)`]);
  rows.push(['Filling pressure', x(s.fill, 1)]);
  $('#model-results').innerHTML = `<b>${esc(id ? SCEN()[id].label : 'Custom settings')}.</b> ` + rows.map(([k, val]) => `${k}: ${val}`).join(' · ') + '.' + (v ? '' : ' The reference file did not load, so the model runs on an illustrative stand-in and shows no clinical units.');
}
function wireExplore() {
  const u = ui();
  u.preset.innerHTML = Object.entries(SCEN()).map(([id, sc]) => `<option value="${esc(id)}">${esc(sc.label || id)}</option>`).join('') + '<option value="custom" disabled>Custom settings</option>';
  const ctl = cv?.modelBaseline?.controls;
  if (ctl) for (const k of SLIDERS) if (ctl[k]) Object.assign(u[k], { min: ctl[k].min, max: ctl[k].max, step: ctl[k].step });
  u.preset.addEventListener('change', () => { if (u.preset.value !== 'custom') { setPreset(u.preset.value); update(); } });
  for (const k of SLIDERS) u[k].addEventListener('input', update);
  $('#moment').addEventListener('input', e => { exploreT = +e.target.value / 100; renderExplore(); });
  $('#reset').addEventListener('click', () => { setPreset('healthy'); update(); });
}

/* ---------- Clinical values ---------- */
const DIRECTION = { up: '↑ Expected to rise', down: '↓ Expected to fall', none: '↔ Not changed', variable: '↕ Can go either way' };
const SIGN = { up: '↑', down: '↓', none: '↔', variable: '↕' };
const fmtV = (v, n) => n.toFixed(v.decimals ?? 0);
const posOf = v => { const [lo, hi] = v.scale; return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
function statusFor(v, n) {
  const shown = +fmtV(v, n);
  if (v.low != null && v.high != null) return shown < v.low ? 'below the typical range' : shown > v.high ? 'above the typical range' : 'inside the typical range';
  // a row measured against the healthy heart (no cited number) may sit at 0, so compare by difference there
  const rel = v.typical ? (n - v.typical) / v.typical : n - v.typical, ref = v.relative ? "the model's healthy heart" : 'the typical value';
  return Math.abs(rel) < 0.03 ? `close to ${ref}` : rel > 0 ? `above ${ref}` : `below ${ref}`;
}
const quote = q => `<p>“${esc(q.excerpt)}” <span>${esc(q.where)} [${esc(q.source)}]</span></p>${q.note ? `<p>${esc(q.note)}</p>` : ''}`;
// Rows are of two kinds: cited reference values (data-cv, from cv.values) and teaching-model measures (data-measure,
// from cv.modelMeasures), which have no cited number and are drawn against the model's own healthy heart.
const MEASURES = () => (cv.modelMeasures || []).map(mm => ({ ...mm, relative: true, typical: mm.healthy, low: null, high: null }));
function buildRow(v, attr, host) {
  const pos = posOf(v), range = v.low != null && v.high != null;
  const row = document.createElement('div');
  row.className = 'value-row'; row.setAttribute(attr, v.id);
  const left = document.createElement('div');
  left.innerHTML = '<h3></h3><div class="reading"></div><div class="status"></div><div class="direction"></div>';
  left.querySelector('h3').textContent = v.label;
  const right = document.createElement('div');
  const band = range ? `<rect class="band" x="${pos(v.low)}" y="12" width="${f(pos(v.high) - pos(v.low))}" height="22"/><path class="limit" d="M${pos(v.low)} 6 V40 M${pos(v.high)} 6 V40"/>` : `<path class="typical" d="M${pos(v.typical)} 8 V38"/>`;
  right.innerHTML = `<svg class="gauge" viewBox="0 0 400 46" role="img"><path class="track" d="M20 23 H380"/>${band}<line class="marker" x1="20" x2="20" y1="4" y2="42"/></svg><div class="key"></div>`;
  right.querySelector('svg').setAttribute('aria-label', `${v.label}: ${range ? 'the cited range as a shaded band' : v.relative ? "the model's healthy heart as a tick, with no cited reference number" : 'the cited typical value as a tick'}, and a blue marker for the teaching model`);
  right.querySelector('.key').textContent = `${range ? `Cited range ${v.display} ${v.unit} (shaded)` : v.relative ? `Tick: model healthy, ${fmtV(v, v.typical)} (set by the model, not a cited number)` : `Cited typical value ${v.display} ${v.unit} (tick; no range given)`} · bar runs ${fmtV(v, v.scale[0])} to ${fmtV(v, v.scale[1])} · blue line: model`;
  const cite = document.createElement('div');
  cite.className = 'citation';
  cite.textContent = `${v.relative ? 'Named in: ' : ''}“${v.excerpt}” ${v.where} [${v.source}]${v.note ? ' · ' + v.note : ''}`;
  row.append(left, right, cite);
  host.append(row);
}
function buildClinical() {
  $('#disclaimer').textContent = cv.disclaimer;
  $('#states-note').textContent = cv.statesNote || '';
  $('#measures-note').textContent = cv.measuresNote || '';
  const sel = $('#clinical-state');
  sel.innerHTML = cv.states.map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('') + '<option value="custom" disabled>Custom settings from Explore freely</option>';
  sel.addEventListener('change', () => { const st = cv.states.find(s => s.id === sel.value); if (st) { setPreset(st.scenario); update(); } });
  $('#clinical-reset').addEventListener('click', () => { setPreset('healthy'); update(); });
  for (const v of cv.values) buildRow(v, 'data-cv', $('#value-rows'));
  for (const v of MEASURES()) buildRow(v, 'data-measure', $('#measure-rows'));
  // other sources: openly readable supporting passages outside the reference-value source list (no values)
  for (const [id, citation] of Object.entries({ ...cv.sources, ...(cv.otherSources || {}) })) {
    const li = document.createElement('li');
    li.textContent = `[${id}] ${citation}`;
    $('#sources').append(li);
  }
  if (cv.otherSourcesNote) { const li = document.createElement('li'); li.className = 'note'; li.textContent = cv.otherSourcesNote; $('#sources').append(li); }
  $$('#clinical select, #clinical button').forEach(el => { el.disabled = false; });
}
function paintRow(row, v, n, d, st) {
  row.querySelector('.reading').textContent = `${fmtV(v, n)} ${v.unit}`;
  row.querySelector('.status').textContent = `Model: ${statusFor(v, n)}`;
  const mk = row.querySelector('.marker'), px = posOf(v)(n);
  mk.setAttribute('x1', px); mk.setAttribute('x2', px); mk.removeAttribute('visibility');
  const dir = row.querySelector('.direction');
  dir.textContent = !st ? '' : d ? `${DIRECTION[d]} (cited, compared with ${st.compareLabel || 'a healthy heart'})` : st.reference ? 'The reference: no direction' : 'No direction stated by the cited passages';
  dir.classList.toggle('quiet', !d);
}
// A measure the chosen state withholds: no marker, no number, so nothing reads as a direction.
function paintWithheld(row, note) {
  row.querySelector('.reading').textContent = 'Not shown';
  row.querySelector('.status').textContent = 'Model: not shown for this state';
  row.querySelector('.marker').setAttribute('visibility', 'hidden');
  const dir = row.querySelector('.direction');
  dir.textContent = note || 'No direction is claimed for this state';
  dir.classList.add('quiet');
}
function renderClinical() {
  if (!cv || !base) return;
  const s = exploreSettings(), m = run(s), id = matchedState(), st = id ? cv.states.find(x => x.scenario === id) : null;
  $('#clinical-state').value = st ? st.id : 'custom';
  // a state may withhold measures it has no cited direction for (more preload: the obstruction), and any setting
  // filled above the usual hypertrophic heart withholds the obstruction too (heldGap): markers hidden, outflow held
  const withheld = new Set(st?.withheldMeasures || []);
  const hold = heldGap(s);
  if (hold != null) withheld.add('obstruction');
  $('#clinical-visual').innerHTML = svg(`The teaching model's left ventricle now, at the end of its squeeze, over a dashed outline of a healthy one: ${st ? st.label.toLowerCase() : 'custom settings from Explore freely'}.${hold != null ? ' The outflow is drawn as in the usual hypertrophic heart, with no gradient bar: no direction is claimed for it.' : ''}`, explorePicture(s, m, 0.36, { hold }), { h: H });
  $('#state-summary').textContent = st ? st.summary : 'Custom settings from Explore freely: no cited state matches, so no directions are shown. The markers show the model.';
  const cited = [
    ...Object.entries(st?.shifts || {}).map(([k, d]) => ({ label: cv.values.find(v => v.id === k).label, direction: d, directionText: st.shiftNotes?.[k] || '', ev: st.shiftEvidence?.[k] })),
    ...Object.entries(st?.measureShifts || {}).map(([k, d]) => ({ label: MEASURES().find(v => v.id === k).label, direction: d, directionText: st.measureNotes?.[k] || '', ev: st.measureEvidence?.[k] })),
  ];
  $('#state-moves').innerHTML = st && cited.length ? `<ul class="readout" aria-label="Cited directions"><li class="head">Cited directions, compared with ${esc(st.compareLabel || 'a healthy heart')}</li>${cited.map(c => `<li><b>${esc(c.label)}</b> <span class="${c.direction === 'none' ? 'same' : c.direction}">${SIGN[c.direction] || ''} ${esc(c.directionText)}</span></li>`).join('')}</ul>` : '';
  $('#state-evidence').innerHTML = st ? [
    ...cited.filter(c => c.ev).map(c => `<p><b>${esc(c.label)} ${SIGN[c.direction] || ''}</b></p>${quote(c.ev)}${c.ev.also ? `<p>Also:</p>${quote(c.ev.also)}` : ''}${c.ev.basis ? `<p>${esc(c.ev.basis)}</p>` : ''}`),
    `<p><b>All the passages this state rests on</b></p>`, ...st.evidence.map(quote),
    st.unstatedNote ? `<p>${esc(st.unstatedNote)}</p>` : '', st.modelNote ? `<p>${esc(st.modelNote)}</p>` : '',
  ].join('') : '<p>Custom settings: no cited state matches, so no directions are shown.</p>';
  for (const v of cv.values) paintRow(document.querySelector(`[data-cv="${v.id}"]`), v, m.values[v.modelKey], st?.shifts?.[v.id], st);
  for (const v of MEASURES()) {
    const row = document.querySelector(`[data-measure="${v.id}"]`);
    if (withheld.has(v.id)) paintWithheld(row, st?.withheldNote || WITHHELD_NOTE());
    else paintRow(row, v, m.values[v.modelKey], st?.measureShifts?.[v.id], st);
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
    const mb = data.modelBaseline || {};
    for (const k of ['edv', 'esv', 'hr', 'heartWeight']) if (typeof mb[k] !== 'number') throw new Error(`no ${k}`);
    if (!mb.scenarios?.healthy) throw new Error('no scenarios');
    cv = data;
    base = { edv: mb.edv, esv: mb.esv, hr: mb.hr, heartWeight: mb.heartWeight };
    eject = ejectFrom(base);
    buildClinical();
    nameSources($('#clinical'), $('#explore'));
  } catch (err) {
    cv = null; base = null;
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = `The reference file did not load (${err.message}). Reload the page to try again; the lesson and Explore freely run on an illustrative stand-in meanwhile, with no clinical numbers.`;
  }
  wireExplore();
  setPreset('healthy');
  update();
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
