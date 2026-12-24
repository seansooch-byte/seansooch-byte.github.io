// The pictures of Lesson 46: the heart's own arteries, the wall they feed, and what that wall needs.
//   the heart      its arteries seen from the front (step 1), and the left heart cut open, beating (steps 2, 9, 11, 13, 14)
//   the wall       a block of the left ventricle's wall: an artery on its surface, branches diving to the inner layer
//                  beside the chamber (steps 3 to 5, 12)
//   closer still   one capillary along a muscle fiber (steps 7, 18) and one small artery, whole and cut across (step 8)
//
// Expected behaviour:
//   - Blood on its way to the muscle is red, blood coming back from it is dark blue, as in every lesson. Bright blue
//     marks only what a step has changed.
//   - The squeeze of the wall, the flow in its arteries, the tracings and the meter's two bars are read from model.js,
//     so what moves on one part of a picture agrees with the rest.
//   - The meter: the upper bar is the oxygen the muscle needs, the lower bar the most its arteries can bring, in units
//     of what it needs at rest. Where the lower bar is shorter, the shortfall is drawn in red.
//   - Every loop is seamless.
import { svg, text, f, clamp, lerp, ease, span, path } from '/lab/kit/draw.js';
import { P, fill, mix, blob, smooth, sampleAlong, artGhost, arrowFixed, leader } from '/lab/kit/art/core.js';
import { vessel, vesselSection } from '/lab/kit/art/vessels.js';
import { heartExterior, leftHeart } from '/lab/kit/art/heart.js';
import { rbcMark } from '/lab/kit/art/blood.js';

const INK = P.ui.ink, BLUE = P.ui.blue, AMBER = P.ui.amber, TEAL = P.ui.teal, RED = P.ui.red, WHITE = P.ui.white, MUTED = P.ui.muted;
const frac = x => x - Math.floor(x), hash = i => frac(Math.sin(i * 12.9898 + 4.1) * 43758.5453);
const part = (name, body) => `<g data-part="${name}">${body}</g>`;
const op = (a, body) => a <= 0.02 || !body ? '' : a >= 1 ? body : `<g opacity="${f(a)}">${body}</g>`;
const smoothstep = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const poly = pts => 'M' + pts.map(p => `${f(p[0])} ${f(p[1])}`).join(' L');
const wavy = (y, amp, seed, x0 = -8, x1 = 488, n = 9) => Array.from({ length: n + 1 }, (_, i) => [lerp(x0, x1, i / n), y + (hash(seed + i) - 0.5) * 2 * amp]);
const force = (a, b, col = INK, w = 5) => { const l = Math.max(12, w * 1.5), hw = Math.max(8, w * 1.15); return Math.hypot(b[0] - a[0], b[1] - a[1]) < 9 ? '' : arrowFixed(a, b, { col: WHITE, w: w + 4, head: { l: l + 3, w: hw + 3 } }) + arrowFixed(a, b, { col, w, head: { l, w: hw } }); };
const tag = (x, y, words, to, { anchor = 'middle', cls = 'sm b', from } = {}) => leader(from || [x, y + (to[1] > y ? 6 : -17)], to, { elbow: false }) + text(x, y, words, cls, anchor);
const blueWord = (x, y, words, a = 1, anchor = 'middle') => op(a, `<g data-delta>${text(x, y, words, 'sm b blue', anchor)}</g>`);
const lift = (dx, dy, body) => `<g transform="translate(${f(dx)} ${f(dy)})">${body}</g>`;
const o2 = (x, y, r = 3.2, a = 1) => a <= 0.03 ? '' : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${WHITE}" stroke="${P.oxygen.line}" stroke-width="1.6"${a < 1 ? ` opacity="${a.toFixed(2)}"` : ''}/>`;

// settingsOf(id): the model's settings for one of the states in clinical-values.json. most: how many times its resting flow
// a healthy artery can bring. extraction: the share of the arriving oxygen that the muscle takes.
export function makeScenes(m, { settingsOf, most, extraction }) {
  const REST = m.fillIn({}), RATE = REST.rate, EFFORT = settingsOf('effort'), NARROW = settingsOf('narrow'), SYSTOLIC = m.pressures(m.times(RATE).sys * 0.5, REST).lv;
  const between = (a, b, e) => Object.fromEntries(Object.keys(REST).map(k => [k, lerp(m.fillIn(a)[k], m.fillIn(b)[k], e)]));
  // How far blood has moved by the fraction u of a beat: the flow so far, as a share of the beat's whole flow.
  const RUNS = new Map();
  function run(s) {
    const key = JSON.stringify(s);
    if (!RUNS.has(key)) { const T = m.times(s.rate).T, N = 120, c = [0]; for (let i = 0; i < N; i++) c.push(c[i] + m.flowAt((i + 0.5) / N * T, s)); if (RUNS.size > 200) RUNS.clear(); RUNS.set(key, c.map(q => q / c[N])); }
    const c = RUNS.get(key);
    return u => { const x = frac(u) * 120, i = Math.min(119, Math.floor(x)); return Math.floor(u) + lerp(c[i], c[i + 1], x - i); };
  }
  // How hard the wall is squeezing, 0 to 1, at the fraction u of a beat.
  const squeezeAt = (u, s = REST) => { const { T } = m.times(s.rate), p = m.pressures(frac(u) * T, s); return clamp((p.lv - 10) / (SYSTOLIC * s.load - 24), 0, 1); };

  // The same for the veins, which empty while the wall squeezes.
  const drained = u => { const x = frac(u), { T, sys } = m.times(RATE), k = sys / T; return Math.floor(u) + (x < k ? 0.8 * smoothstep(x / k) : 0.8 + 0.2 * (x - k) / (1 - k)); };

  /* ---------- the wall ---------- */
  const BX = [150, 282, 414], VX = [84, 216, 348], ART = 94, VEIN = 61, FAT = 42, SKIN = 119, BORE = 22;
  const LOBES = [[26, 0], [54, 1], [118, 0], [172, 1], [236, 0], [308, 1], [378, 0], [440, 1], [470, 0]];
  const along = pts => { let d = 0; const c = [0]; for (let i = 1; i < pts.length; i++) c.push(d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return u => { const w = u * d; let q = 1; while (q < pts.length - 1 && c[q] < w) q++; const k = (w - c[q - 1]) / (c[q] - c[q - 1] || 1); return { x: lerp(pts[q - 1][0], pts[q][0], k), y: lerp(pts[q - 1][1], pts[q][1], k), a: Math.atan2(pts[q][1] - pts[q - 1][1], pts[q][0] - pts[q - 1][0]) * 57.3, d }; }; };
  // A set of joined small vessels: every outline first, then every wall, then every bore, so the junctions are open. A tube
  // is a path and its bore, or for a trunk that narrows a list of [x, y, bore].
  const sleeve = (pts, grow) => { const side = k => pts.map(([x, y, w], i) => { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, r = (w + grow) / 2 * k; return [x - dy / l * r, y + dx / l * r]; }); return poly([...side(1), ...side(-1).reverse()]) + ' Z'; };
  const tubes = (list, mat, blood, ticks) => {
    const lay = (col, grow, o = '') => list.map(t => typeof t[0] === 'string' ? `<path d="${t[0]}" fill="none" stroke="${col}" stroke-width="${f(t[1] + grow)}"${o}/>` : `<path d="${sleeve(t, grow)}" fill="${col}"${o}/>`).join(''), w = ticks ? 3.4 : 1.8;
    const across = t => t.map(([x, y, bore], i) => { const p = t[Math.max(0, i - 1)], q = t[Math.min(t.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, r = bore / 2 + w - 0.3, nx = (p[1] - q[1]) / l * r, ny = (q[0] - p[0]) / l * r; return `M${f(x - nx)} ${f(y - ny)} L${f(x + nx)} ${f(y + ny)}`; }).join(' ');
    const rings = ticks ? `<g fill="none" stroke="${P.artery.lo}" stroke-opacity=".5">${list.map(t => typeof t[0] === 'string' ? `<path d="${t[0]}" stroke-width="${f(t[1] + 2 * w - 0.6)}" stroke-dasharray="1.2 3.4"/>` : `<path d="${across(t)}" stroke-width="1.2"/>`).join('')}</g>` : '';
    return lay(P[mat].line, 2 * w + 3) + lay(ticks ? P.artery.hi : P[mat].base, 2 * w) + rings + lay(P[mat].line, 1.4, ' opacity=".7"') + lay(P[blood].base, 0);
  };
  // sq: the squeeze. turn, out: how far blood has moved in the arteries and in the veins. open: how relaxed the small
  // arteries are. narrow: a plaque, 0 to 1. short: 0 to 1, how badly the inner layer lacks oxygen. deep: the inner
  // edge of the muscle at rest. foot: the bottom of the picture.
  function wall({ sq = 0, turn = 0, out = 0, open = 0, narrow = 0, short = 0, deep = 292, foot = 356 }) {
    const yb = deep + 26 * sq, y0 = SKIN, at = k => lerp(y0, yb, k), dark = mix(P.myo.cut, P.myo.lo, 0.42 * sq);
    let s = `<path d="M-8 ${f(yb - 4)} H488 V${foot} H-8 Z" fill="${P.oxy.base}"/><path d="M-8 ${f(yb + 3)} H488" stroke="${P.oxy.lo}" stroke-opacity=".4" stroke-width="9" fill="none"/>`;
    // fat, under the thin outer skin of the heart
    s += part('fat', `<path d="${smooth(wavy(FAT, 3, 3))} L488 ${y0 + 8} L-8 ${y0 + 8} Z" fill="${P.lipid.base}" stroke="${P.lipid.line}" stroke-width="1.5"/>${LOBES.map(([x, r], i) => `<path d="${blob(x, 62 + 44 * r + 3 * hash(i), 14, { lobes: 0, wobble: 0.09, seed: i + 3 })}" fill="${P.lipid.hi}" fill-opacity=".75" stroke="${P.lipid.lo}" stroke-width="1.1"/>`).join('')}`);
    // the muscle: fibers lean one way in the outer layers, level in the middle and the other way inside
    const top = smooth(wavy(y0, 2, 21)), low = wavy(yb, 2.5, 31), body = `${top} L488 ${f(yb)} ${smooth(low.slice().reverse()).replace(/^M/, 'L')} Z`;
    let fib = '', nuc = '';
    for (let r = 0; r < 9; r++) {
      const k = (r + 0.5) / 9, y = at(k), lean = lerp(-15, 15, k), gap = lerp(64, 52, sq);
      for (let c = -1; c < 10; c++) { const x = c * gap + (r % 2) * gap / 2 - 10; fib += `M${f(x)} ${f(y - lean / 2)} L${f(x + gap * 0.86)} ${f(y + lean / 2)} `; if ((c + r) % 3 === 0) nuc += `<ellipse cx="${f(x + gap * 0.43)}" cy="${f(y)}" rx="7" ry="2.8" transform="rotate(${f(Math.atan2(lean, gap * 0.86) * 57.3)} ${f(x + gap * 0.43)} ${f(y)})"/>`; }
    }
    const th = (yb - y0) / 9;
    s += `<clipPath id="ax-wallclip"><path d="${body}"/></clipPath>` + part('muscle', `<path d="${body}" fill="${dark}" stroke="${P.myo.line}" stroke-width="1.75"/><g clip-path="url(#ax-wallclip)"><path d="${fib}" fill="none" stroke="${mix(P.myo.base, P.myo.lo, 0.3 + 0.35 * sq)}" stroke-width="${f(th * 0.72)}" stroke-linecap="round"/><path d="${fib}" fill="none" stroke="${P.myo.hi}" stroke-opacity=".38" stroke-width="${f(th * 0.26)}" stroke-linecap="round" transform="translate(0 ${f(-th * 0.14)})"/><g fill="${mix(P.nucleus.base, P.myo.lo, 0.25)}">${nuc}</g></g>`);
    if (short > 0.02) { const edge = smooth(wavy(lerp(yb, at(0.52), short), 6, 41)); s += part('short', `<g clip-path="url(#ax-wallclip)"><path d="${edge} L488 ${f(yb + 6)} L-8 ${f(yb + 6)} Z" fill="#5c4a6e" fill-opacity="${f(0.62 * short)}"/><path d="${edge}" fill="none" stroke="${RED}" stroke-width="2" stroke-dasharray="5 4" opacity="${f(short)}"/></g>`); }
    // The deeper a vessel lies, the harder the squeeze pinches it.
    const wide = 1 + 0.5 * open, bore = y => { const k = clamp((y - y0) / (yb - y0), 0, 1); return Math.max(0.9, lerp(9.8, 7, k) * wide * (1 - lerp(0.12, 0.9, smoothstep(k / 0.7)) * sq)); };
    // A trunk and its side branches. Level 1 of every artery reaches left to a vein, level 2 right, and the ends both ways.
    const LEVEL = [0, 0.32, 0.64, 0.9], END = [0, 0.38, 0.7, 0.95], REACH = [0, 39.5, 38, 33];
    const tree = (xs, y1, sway, dir) => xs.map(x => {
      const p = LEVEL.map((k, j) => [[x, x + sway[0], x + sway[1], x + 2 * dir][j], j ? at(k) : y1]);
      const seg = j => `M${f(p[j][0])} ${f(p[j][1])} C${f(p[j][0])} ${f(lerp(p[j][1], p[j + 1][1], 0.45))} ${f(p[j + 1][0])} ${f(lerp(p[j][1], p[j + 1][1], 0.55))} ${f(p[j + 1][0])} ${f(p[j + 1][1])}`;
      const twig = (j, side) => `M${f(p[j][0])} ${f(p[j][1] - 2)} C${f(p[j][0] + side * REACH[j] * 0.3)} ${f(p[j][1])} ${f(p[j][0] + side * REACH[j] * 0.6)} ${f(at(END[j]))} ${f(p[j][0] + side * REACH[j])} ${f(at(END[j]))}`;
      const main = [0, 1, 2].flatMap(j => sampleAlong(seg(j), 12).slice(j ? 1 : 0).map(q => q.slice(0, 2)));
      return { main, end: sampleAlong(twig(3, dir), 8).map(q => q.slice(0, 2)), tubes: [...[[3, -1], [3, 1], [2, dir], [1, -dir]].map(([j, side]) => [twig(j, side), Math.max(0.8, bore(at(END[j])) * 0.62)]), main.map(([x2, y2]) => [x2, y2, bore(y2)])], tips: [[1, -dir], [2, dir], [3, -1], [3, 1]].map(([j, side]) => [p[j][0] + side * REACH[j], at(END[j])]) };
    });
    const veins = tree(VX, VEIN, [-6, 5], -1), arts = tree(BX, ART + BORE / 2 - 1, [7, -5], 1);
    // the capillaries, where an artery's last branch meets a vein's first
    const caps = arts.flatMap(q => q.tips).filter(([x]) => x < 440).map(([x, y]) => [`M${f(x - 8)} ${f(y)} h16`, Math.max(0.7, bore(y) * 0.42)]), capCol = mix(P.oxy.base, P.deoxy.base, 0.5);
    const flowCells = (pts, moved, ox, width, lane) => {
      const pos = along(pts), n = Math.round(pos(0).d / 30); let c = '';
      for (let j = 0; j < n; j++) {
        const u = frac(moved * 4 / n + (j + lane * 0.36) / n), q = pos(u), inside = q.y > y0 - 10 || (ox < 0.5 && q.y > VEIN + 6), rx = Math.min(5.2, inside ? bore(q.y) * 0.44 : 5.2);
        if (rx < 1.5) continue;
        c += rbcMark(q.x, q.y + (inside ? 0 : lane * width * 0.27 * (narrow ? lerp(1 - narrow, 1, clamp(Math.abs(q.x - 78) / 44, 0, 1)) : 1)), { ox, rx, ry: rx * 0.72, angle: q.a, opacity: clamp(Math.min(u, 1 - u) / 0.05, 0, 1) });
      }
      return c;
    };
    const red = arts.map((q, i) => flowCells([[-20, ART], [BX[i] - 12, ART], ...q.main, ...q.end], turn, 1, BORE, 1 - i)).join('');
    const blue = veins.map((v, i) => flowCells([...v.end.slice().reverse(), ...v.main.slice().reverse(), [VX[i] + 14, VEIN], [500, VEIN]], out, 0.15, 13, i - 1)).join('');
    s += part('vein', tubes([...veins.flatMap(v => v.tubes), [`M-20 ${VEIN} H500`, 13]], 'vein', 'deoxy', false) + blue);
    // the artery on the surface, its branches opening from its floor, and the capillaries they end in
    s += part('coronary', vessel({ d: `M-20 ${ART} L500 ${ART}`, kind: 'artery', lumen: BORE, blood: 'oxy', key: 'epi' }).svg) + part('branches', tubes(arts.flatMap(q => q.tubes), 'artery', 'oxy', true) + caps.map(([d, w]) => `<path d="${d}" stroke="${P.artery.line}" stroke-width="${f(w + 4)}"/><path d="${d}" stroke="${capCol}" stroke-width="${f(w + 1)}"/>`).join(''));
    if (narrow > 0.02) {
      const h = BORE * narrow, up = h * 0.62, dn = h - up, a = ART - BORE / 2, b = ART + BORE / 2;
      s += part('plaque', `<path d="M40 ${a} C58 ${a} 60 ${f(a + up)} 78 ${f(a + up)} S100 ${a} 118 ${a} Z" fill="${P.lipid.base}" stroke="${P.artery.line}" stroke-width="1.5"/><path d="M44 ${b} C60 ${b} 62 ${f(b - dn)} 78 ${f(b - dn)} S98 ${b} 114 ${b} Z" fill="${P.lipid.base}" stroke="${P.artery.line}" stroke-width="1.5"/><path d="M54 ${f(a + 2)} C65 ${f(a + 3)} 67 ${f(a + up * 0.6)} 78 ${f(a + up * 0.62)} S93 ${f(a + 3)} 104 ${f(a + 2)}" fill="none" stroke="${P.lipid.lo}" stroke-width="2"/>`);
    }
    return { svg: s + part('coronary', red), yb, at };
  }

  /* ---------- the meter ---------- */
  const MX = 188, UNIT = 112, MAXU = 2.42;
  function meter(b, y, { was = null, a = 1 } = {}) {
    const bar = (yy, v, col, name, words) => { const w = Math.min(v, MAXU) * UNIT, off = v > MAXU; return text(12, yy + 14, words, 'sm b', 'start') + part(name, off ? `<path d="M${MX} ${yy} H${f(MX + w)} l10 8.5 l-10 8.5 H${MX} Z" fill="${col}"/>` : `<rect x="${MX}" y="${yy}" width="${f(w)}" height="17" rx="2" fill="${col}"/>`); };
    const short = b.need - b.reach, gx = MX + b.reach * UNIT, gw = Math.min(short, MAXU - b.reach) * UNIT;
    let s = bar(y, b.need, AMBER, 'needed', 'oxygen needed') + bar(y + 26, b.reach, TEAL, 'reach', 'can be delivered');
    if (short > 0.02) s += part('shortfall', `<rect x="${f(gx + 1.5)}" y="${y + 27}" width="${f(Math.max(0, gw - 2))}" height="15" fill="${P.ui.redWash}" stroke="${RED}" stroke-width="2" stroke-dasharray="5 3"/>`) + (gw > 46 ? text(gx + gw / 2, y + 61, 'short', 'xs b red') : '');
    if (was && a > 0.02) s += op(a, artGhost(`M${MX} ${y - 3} H${f(MX + Math.min(was.need, MAXU) * UNIT)} V${y + 20}`) + artGhost(`M${f(MX + Math.min(was.reach, MAXU) * UNIT)} ${y + 23} V${y + 46} H${MX}`)
      + `<g data-delta>${[[b.need, was.need, y + 8.5], [Math.max(b.reach, Math.min(b.need, MAXU)), was.reach, y + 34.5]].map(([now, then, yy]) => (Math.min(then, MAXU) - now) * UNIT > 34 ? force([MX + Math.min(then, MAXU) * UNIT - 5, yy], [MX + now * UNIT + 7, yy], BLUE, 4) : '').join('')}</g>`);
    return s;
  }
  /* ---------- the left heart, cut open ---------- */
  const DRAWN = 150;
  function heart(u, s, { x = 0, y = 0, k = 1, key = 'lh', mark, turns = 4 } = {}) {
    const { T, sys } = m.times(s.rate), t = frac(u) * T, v = m.volume(t, s), sq = squeezeAt(u, s), out = t > 0.05 && t < sys, fil = t > sys + 0.075;
    const h = leftHeart({ x, y, s: k, edv: DRAWN, key, mark }), st = { volume: v, mitral: fil ? clamp((t - sys - 0.075) / 0.04, 0, 1) : clamp(1 - t / 0.03, 0, 1) * (t < 0.03 ? 1 : 0), aortic: out ? clamp((t - 0.05) / 0.03, 0, 1) * clamp((sys - t) / 0.02, 0, 1) : 0, squeeze: sq, outflow: out ? Math.sin(Math.PI * clamp((t - 0.05) / (sys - 0.05), 0, 1)) : 0, inflow: fil ? clamp((T - t) / 0.05, 0, 1) * clamp((t - sys - 0.075) / 0.05, 0, 1) : 0, phase: frac(u * turns) };
    const a = h.still(st);
    return { svg: part('ventricle', a.svg), at: a.at, outline: vol => h.outline({ volume: vol }), systole: t < sys, sq };
  }
  // A strip of beats over a fixed stretch of time: the squeezes as solid blocks, and flow in the left coronary artery.
  function strip(s, { x0 = 16, x1 = 464, y, h = 50, secs = 2.4, flow = true }) {
    const X = t => lerp(x0, x1, t / secs), { T, sys } = m.times(s.rate), pts = [], Q = v => y + h - 4 - v / 2.6 * (h - 8);
    let b = `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="${h}" fill="${P.ui.redWash}" fill-opacity=".55"/>`, sq = '';
    for (let i = 0; i * T < secs; i++) sq += `<rect x="${f(X(i * T))}" y="${y}" width="${f(Math.min(X(i * T + sys), x1) - X(i * T))}" height="${h}" fill="${P.myo.base}"/>`;
    b += part('systole', sq);
    if (flow) { for (let i = 0; i <= 220; i++) { const t = i / 220 * secs; pts.push([X(t), Q(m.flowAt(t, s))]); } b += part('flow', `<path d="${poly(pts)}" fill="none" stroke="${WHITE}" stroke-width="6" stroke-linejoin="round"/><path d="${poly(pts)}" fill="none" stroke="${P.oxy.base}" stroke-width="2.8" stroke-linejoin="round"/>`); }
    return b;
  }

  /* ==================== the scenes ==================== */
  const loop = (duration, draw, o = {}) => ({ duration, loop: true, rest: 0.3, render: draw, ...o });

  /* ---- the heart's own arteries ---- */
  const supply = loop(3200, t => {
    const s = REST, sq = squeezeAt(t * 2), go = run(s)(t * 2), x = 105, y = 44, k = 1.35, h = heartExterior({ x, y, s: k, beat: sq * 0.8, sa: false, key: 'ext' });
    const pic = p => [x + p[0] * k, y + p[1] * k], { rca, lad } = h.geometry.coronary;
    const dash = d => `<path d="${d}" fill="none" stroke="${WHITE}" stroke-opacity=".85" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="4 8" stroke-dashoffset="${f(-12 * 3 * go)}"/>`;
    return svg('The heart from the front, beating. The right coronary artery curves down the groove beside the right atrium. The left anterior descending artery runs down the front between the two ventricles toward the tip of the heart, with branches over the left ventricle. Both start from the aorta, just above its valve.', h.svg + part('coronary', `<g transform="translate(${x} ${y}) scale(${k})">${dash(rca)}${dash(lad)}</g>`)
      + tag(196, 28, 'aorta', [h.at.aorta[0] - 4, h.at.aorta[1] + 6], { from: [222, 30] })
      + tag(12, 382, 'right coronary artery', pic([63, 164]), { anchor: 'start', from: [110, 365] }) + tag(468, 382, 'left anterior descending', pic([158, 173]), { anchor: 'end', from: [372, 365] })
      + text(12, 226, 'right', 'xs muted', 'start') + text(12, 246, 'ventricle', 'xs muted', 'start') + leader([84, 236], pic([92, 150]), { elbow: false }) + text(468, 226, 'left', 'xs muted', 'end') + text(468, 246, 'ventricle', 'xs muted', 'end') + leader([396, 236], pic([178, 158]), { elbow: false }), { h: 394 });
  });
  const cycle = loop(3400, t => {
    const u = t, s = REST, h = heart(u, s, { x: 16, y: 12, k: 1.22, key: 'cyc' }), { T, sys } = m.times(s.rate), X = q => lerp(16, 464, q), x = X(u), k = h.systole;
    return svg('The left side of the heart cut open, beating, above a bar for the length of one beat. The ventricle squeezes for about two fifths of the beat, sending blood up the aorta, and relaxes and refills for the rest.', h.svg
      + text(290, 96, k ? 'systole' : 'diastole', 'b', 'start') + text(290, 122, k ? 'the muscle squeezes' : 'the muscle relaxes', 'sm', 'start') + text(290, 144, k ? 'and blood leaves' : 'and the chamber fills', 'sm', 'start')
      + part('systole', `<rect x="16" y="326" width="${f(X(sys / T) - 16)}" height="26" fill="${P.myo.base}"/>`) + part('diastole', `<rect x="${f(X(sys / T))}" y="326" width="${f(464 - X(sys / T))}" height="26" fill="${P.ui.redWash}"/>`)
      + `<path d="M${f(x)} 318 V360" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` + text((16 + X(sys / T)) / 2, 382, 'squeezing', 'sm b') + text((X(sys / T) + 464) / 2, 382, 'relaxing and filling', 'sm b'), { h: 394 });
  });
  const wallScene = loop(5200, t => {
    const w = wall({ turn: t * 2, out: t * 2, deep: 300, foot: 352 });
    return svg('A block cut from the wall of the left ventricle. A coronary artery and a vein run along the outside, in fat. Branches of the artery dive through the muscle to the inner layer, next to the blood in the chamber.', w.svg
      + tag(12, 24, 'coronary artery', [40, ART], { anchor: 'start', from: [48, 30] }) + tag(236, 24, 'vein', [262, VEIN], { from: [242, 30] }) + tag(330, 24, 'fat', [310, 50], { from: [324, 30] }) + tag(468, 24, 'branch', [418, 156], { anchor: 'end', from: [440, 30] })
      + tag(12, 392, 'inner layer', [54, 284], { anchor: 'start', from: [52, 375] }) + tag(468, 392, 'blood in the chamber', [350, 332], { anchor: 'end', from: [362, 375] }), { h: 402 });
  });
  const squeezePress = (yb, k) => [66, 240, 414].map(x => force([x, yb + 48], [x, yb + 48 - 36 * k], INK)).join('');
  // What the wall is doing, said twice: [from t, the player's word, the headline in the picture]. One list, so they change together.
  const headline = (parts, t) => text(240, 26, parts.findLast(([from]) => t >= from)[2], 'sm b');
  const SQUEEZE = [[0, 'relaxed', 'relaxed: the branches are open'], [0.26, 'the squeeze', 'squeezing: the branches are pinched'], [0.62, 'flow almost stops', 'squeezed: the deep branches are pinched almost shut']];
  const compression = { duration: 5200, loop: false, stages: SQUEEZE,
    render(t) {
      const sq = ease.inOut(span(t, 0.26, 0.58)), k = span(t, 0.26, 0.58), turn = t < 0.26 ? t * 3.4 : 0.884 + 0.16 * (1 - (1 - k) ** 2), out = t < 0.26 ? t * 0.8 : 0.208 + 1.5 * ease.inOut(span(t, 0.26, 0.72)), w = wall({ sq, turn, out, deep: 284, foot: 362 });
      return svg('The same block of wall as it squeezes. The muscle thickens and darkens, pressure from the chamber presses on its inner side, and the branches are pinched almost shut, the inner ones most. The red cells in the arteries almost stop, while blood is pressed out into the vein.', w.svg + part('pressure', squeezePress(w.yb, sq))
        + headline(SQUEEZE, t) + op(sq, text(240, 388, 'pressure in the chamber', 'sm b')), { h: 400 });
    } };
  // Step 5 holds the squeeze, then runs from its last moment to the end of the beat. Its parts begin where the model's do: the
  // muscle lets go as systole ends; flow surges while it is above FAST, a share of the bar, and eases once it is past its peak and below.
  const HELD = 0.14, FAST = 0.72, beatAt = t => { const { T, sys } = m.times(RATE); return lerp(sys - 0.04, T - 0.01, span(t, HELD, 1)); }, barAt = t => m.flowAt(beatAt(t), REST) / 2.3;
  const firstAt = (ok, from = HELD) => { for (let i = Math.ceil(from * 1000); i < 1000; i++) if (ok(i / 1000)) return i / 1000; return 1; };
  const surge = firstAt(t => barAt(t) > FAST), LETGO = [[0, 'squeezed', 'squeezed: almost no flow'], [firstAt(t => beatAt(t) > m.times(RATE).sys), 'letting go', 'let go: blood rushes in'], [surge, 'flow surges', 'let go: blood rushes in'], [firstAt(t => barAt(t) <= FAST, surge), 'flow eases', 'flow eases as aortic pressure falls']];
  const diastole = { duration: 6400, loop: false, stages: LETGO,
    render(t) {
      const { T } = m.times(RATE), tm = beatAt(t), sq = t < HELD ? 1 : squeezeAt(tm / T), w = wall({ sq, turn: run(REST)(tm / T) * 3.2, out: t * 0.5, deep: 284, foot: 362, open: 0.12 });
      return svg('The same block of wall as the muscle relaxes. The branches spring open and blood rushes in, fastest at first, then more slowly as the pressure in the aorta falls.', w.svg
        + headline(LETGO, t)
        + text(12, 388, 'flow', 'sm b', 'start') + part('flow', `<rect x="66" y="374" width="${f(396 * barAt(t))}" height="16" rx="2" fill="${P.oxy.base}"/>`), { h: 400 });
    } };
  const trace = loop(5000, t => {
    const s = REST, { T, sys } = m.times(RATE), X = q => lerp(92, 464, q), n = 160, P1 = p => 168 - p * 1.08, Q = v => 366 - v * 58, us = Array.from({ length: n + 1 }, (_, i) => i / n), now = t * T, p = m.pressures(now, s), qn = m.flowAt(now, s);
    const ln = (fn, col, name, w = 3) => part(name, `<path d="${poly(us.map(u => [X(u), fn(Math.min(u, 0.9999) * T)]))}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round"/>`);
    const x = X(t);
    return svg('One beat in two charts. Above, pressure in the aorta and in the left ventricle: they rise together during the squeeze, then the ventricle falls away. Below, flow into the left coronary artery: almost none during the squeeze, a surge as the muscle lets go, then a slow fall.', `<rect x="${X(0)}" y="30" width="${f(X(sys / T) - X(0))}" height="344" fill="${P.myo.base}" fill-opacity=".32"/>`
      + `<path d="M92 34 V172 H464 M92 232 V370 H464" fill="none" stroke="${INK}" stroke-width="1.5"/>` + ln(q => P1(m.pressures(q, s).ao), P.oxy.base, 'aortic') + ln(q => P1(m.pressures(q, s).lv), INK, 'ventricular')
      + part('flow', `<path d="${poly(us.map(u => [X(u), Q(m.flowAt(Math.min(u, 0.9999) * T, s))]))} L464 370 L92 370 Z" fill="${P.oxy.base}" fill-opacity=".16"/>`) + ln(q => Q(m.flowAt(q, s)), P.oxy.base, 'flow', 3.4)
      + `<path d="M${f(x)} 34 V370" stroke="${MUTED}" stroke-width="1.5" stroke-dasharray="4 4"/><circle cx="${f(x)}" cy="${f(P1(p.ao))}" r="6" fill="${P.oxy.base}" stroke="${WHITE}" stroke-width="2"/><circle cx="${f(x)}" cy="${f(P1(p.lv))}" r="6" fill="${INK}" stroke="${WHITE}" stroke-width="2"/><circle cx="${f(x)}" cy="${f(Q(qn))}" r="6.500" fill="${P.oxy.base}" stroke="${WHITE}" stroke-width="2"/>`
      + text((X(0) + X(sys / T)) / 2, 22, 'squeezing', 'sm b') + text((X(sys / T) + 464) / 2, 22, 'relaxing', 'sm b') + text(464, P1(96) - 6, 'aorta', 'sm b red', 'end') + text(464, P1(14) - 4, 'left ventricle', 'sm b', 'end')
      + text(84, 108, 'pressure', 'xs b', 'end') + text(84, 306, 'flow', 'xs b', 'end') + text(100, 222, 'flow into the left coronary artery', 'sm b', 'start') + text(464, 394, 'one beat', 'xs muted', 'end'), { h: 404 });
  });

  /* ---- what the muscle takes and needs ---- */
  // One capillary along a muscle fiber. have: the share of each cell's oxygen on arrival; missing: cells not there.
  const FIBER = (y, h, key) => { const n = 5, w = 112; let s = ''; for (let i = -1; i < n; i++) { const x = i * w - 20 + (key % 2) * 40; s += `<rect x="${x}" y="${y}" width="${w - 3}" height="${h}" rx="7" fill="${mix(P.myo.base, P.myo.lo, 0.12)}" stroke="${P.myo.line}" stroke-width="1.5"/><path d="M${x + 6} ${y + h / 2} H${x + w - 9}" stroke="${P.myo.lo}" stroke-opacity=".5" stroke-width="${h - 10}" stroke-dasharray="1.6 5.2"/><ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="15" ry="7" fill="${fill('nucleus')}" stroke="${P.nucleus.line}" stroke-width="1"/>${[-34, -22, 26, 38].map((d, j) => `<ellipse cx="${x + w / 2 + d}" cy="${y + h / 2 + (j % 2 ? 7 : -7)}" rx="8" ry="4.2" fill="${P.mito.base}" stroke="${P.mito.line}" stroke-width="1.1"/>`).join('')}`; } return part('fiber', s); };
  const SEATS = [[-9, -5], [2, -7], [11, -2], [-5, 5], [7, 6]];
  function exchange(t, { y = 60, have = 1, gone = 0, take = extraction } = {}) {
    const cy = y + 100, n = 5, turns = 2;
    let s = FIBER(y, 58, 1) + FIBER(y + 142, 58, 2) + `<rect x="-4" y="${y + 60}" width="488" height="80" fill="${P.space.ecf}"/>` + part('capillary', vessel({ d: `M-20 ${cy} L500 ${cy}`, kind: 'capillary', lumen: 56, blood: [0.96 * have, 0.22 * have], key: 'ex' }).svg);
    let cells = '', dots = '';
    for (let j = 0; j < n; j++) {
      const u = frac(t * turns / n + j / n), x = lerp(-40, 520, u), out = [1, 3].indexOf(j), miss = out >= 0 ? clamp(gone * 2 - out, 0, 1) : 0;
      if (miss > 0) cells += op(miss, artGhost(`M${f(x - 27)} ${cy} a27 19 0 1 0 54 0 a27 19 0 1 0 -54 0 Z`));
      cells += op(1 - miss, rbcMark(x, cy, { ox: lerp(have, 0.2 * have, clamp(u * 1.15 - 0.08, 0, 1)), rx: 27, ry: 19 }));
      SEATS.forEach(([dx, dy], k) => {
        const leave = 0.2 + 0.17 * k + 0.03 * hash(k), carried = have >= (k + 0.6) / 5;
        if (!carried) return;
        if (k >= Math.ceil(take * 5) || u < leave) dots += o2(x + dx * 1.5, cy + dy, 3.6, (1 - miss) * clamp(Math.min(u, 1 - u) / 0.04, 0, 1));
        else { const w = clamp((u - leave) / 0.16, 0, 1), up = k % 2 ? 1 : -1; dots += o2(lerp(lerp(-40, 520, leave) + dx * 1.5, lerp(-40, 520, leave) + dx * 1.5 + 34, w), lerp(cy + dy, cy + up * 72, ease(w)), 3.6, (1 - miss) * clamp((1 - w) / 0.3, 0, 1)); }
      });
    }
    return s + part('rbc', cells) + part('oxygen', dots);
  }
  const delivery = loop(9000, t => svg('A capillary between two heart muscle fibers. Red cells arrive on the left carrying five oxygen molecules each. Most cross into the fibers on the way. The cells leave on the right, darker, with one or two left.', exchange(t, { y: 52 })
    + text(12, 30, 'arriving: full', 'sm b', 'start') + text(468, 30, 'leaving: mostly empty', 'sm b', 'end') + tag(12, 286, 'muscle fiber', [70, 240], { anchor: 'start', from: [62, 269] }) + o2(396, 280, 4.2) + text(468, 286, 'oxygen', 'sm b', 'end'), { h: 298 }), { rest: 0 });
  const demand = { duration: 6000, loop: true, loopFrom: 0.6, stages: [[0, 'at rest'], [0.2, 'working harder'], [0.6, 'flow up']],
    render(t) {
      const e = ease.inOut(span(t, 0.16, 0.56)), L = lerp(26, 44, e), ph = t < 0.6 ? t / 0.6 * (1 + e) : (t - 0.6) * 5, cy = 128, flow = lerp(1, most, e), tone = 1 - e;
      const v = vessel({ d: `M-20 ${cy} L300 ${cy}`, kind: 'arteriole', lumen: L, restLumen: 26, blood: 'oxy', tone, cells: { n: 9, phase: frac(ph) }, key: 'art' }), c = vesselSection({ x: 392, y: cy, r: L / 2 * 1.5, restR: 19.5, kind: 'arteriole', tone, blood: 'oxy', key: 'artx' });
      const X = 78, K = 76;
      return svg('A small artery inside the heart muscle, seen along its length and cut across. As the muscle works harder the ring of smooth muscle relaxes, the artery widens, and a bar of flow below it grows from one to between four and five times its resting length.', `<clipPath id="ax-artclip"><rect x="0" y="40" width="292" height="190"/></clipPath><g clip-path="url(#ax-artclip)">${v.svg}</g>` + c.svg + op(e, artGhost(`M${392 - 19.5} ${cy} a19.5 19.5 0 1 0 39 0 a19.5 19.5 0 1 0 -39 0 Z`))
        + text(146, 30, 'small artery', 'sm b') + text(392, 30, 'cut across', 'sm') + tag(392, 232, 'smooth muscle', [392, cy + L / 2 * 1.5 + 9], { from: [392, 214] })
        + text(12, 279, 'flow', 'sm b', 'start') + part('flow', `<rect x="${X}" y="264" width="${f(flow * K)}" height="20" rx="2" fill="${P.oxy.base}"/>`) + [1, 2, 3, 4, 5].map(i => `<path d="M${X + i * K} 288 v6" stroke="${INK}" stroke-width="1.5"/>` + text(X + i * K, 312, `${i}×`, 'xs')).join('') + text(X, 336, 'times the flow at rest', 'xs muted', 'start'), { h: 348 });
    } };
  // Beats in three seconds, each with its cost in oxygen under it.
  const rateScene = { duration: 9000, loop: false, stages: [[0, 'at rest'], [0.35, 'the rate climbs'], [0.72, 'fast']],
    render(t) {
      const e = ease.inOut(span(t, 0.32, 0.74)), rate = lerp(RATE, settingsOf('fast').rate, e), s = m.fillIn({ rate }), { T, sys } = m.times(rate), secs = 3, X = q => lerp(16, 464, q / secs), y = 222, h = 40;
      // the drawn heart keeps the strip's own time: its phase is the integral of the rate
      const ph = t < 0.32 ? 9 * t * 1.25 : 9 * 0.32 * 1.25 + 9 * (t - 0.32) * lerp(1.25, rate / 60, 0.62), H = heart(ph / 1.6, s, { x: 24, y: 6, k: 0.84, key: 'rt' });
      let b = '', dots = '';
      for (let i = 0; i * T < secs; i++) { const a = X(i * T), z = Math.min(464, X(i * T + sys)); b += `<rect x="${f(a)}" y="${y}" width="${f(z - a)}" height="${h}" rx="2" fill="${P.myo.base}" stroke="${P.myo.line}" stroke-width="1.2"/>`; for (let j = 0; j < 4; j++) { const dx = a + 7 + (j % 2) * 12, dy = y + 60 + Math.floor(j / 2) * 12; if (dx < 464) dots += o2(dx, dy, 4.2); } }
      return svg('The left heart above a strip of three seconds, each squeeze a block with four oxygen molecules under it. As the rate climbs from 75 to 130 beats a minute, more blocks and more oxygen fit in the strip, and the relaxed gaps between them shrink.', H.svg
        + text(232, 84, `${Math.round(rate / 5) * 5} beats a minute`, 'b', 'start') + op(e, text(232, 112, 'more squeezes to pay for,', 'sm', 'start') + text(232, 134, 'less time to be fed', 'sm', 'start'))
        + `<rect x="16" y="${y}" width="448" height="${h}" fill="${P.ui.redWash}" fill-opacity=".6"/>` + part('systole', b) + part('needed', dots) + text(16, 330, 'each block is one squeeze, over three seconds', 'xs muted', 'start'), { h: 342 });
    } };
  // The ventricle cut across: a thick ring of muscle, the right ventricle against its side.
  function ring(cx, cy, r, t, { key = 'ring' } = {}) {
    const R = r + t, papA = [0.62, 2.35];
    const lay = [0.2, 0.42, 0.64, 0.86].map((k, j) => { const q = r + t * k, n = 26; return Array.from({ length: n }, (_, i) => { const a = (i + (j % 2) / 2) / n * 2 * Math.PI, a2 = a + 0.17; return `M${f(cx + q * Math.cos(a))} ${f(cy + q * Math.sin(a))} A${f(q)} ${f(q)} 0 0 1 ${f(cx + q * Math.cos(a2))} ${f(cy + q * Math.sin(a2))}`; }).join(' '); }).join(' ');
    return part('rv', `<path d="M${f(cx - R * 0.62)} ${f(cy - R * 0.78)} C${f(cx - R * 1.75)} ${f(cy - R * 0.95)} ${f(cx - R * 1.95)} ${f(cy + R * 0.5)} ${f(cx - R * 0.5)} ${f(cy + R * 0.86)} C${f(cx - R * 1.05)} ${f(cy + R * 0.3)} ${f(cx - R * 1.05)} ${f(cy - R * 0.3)} ${f(cx - R * 0.62)} ${f(cy - R * 0.78)} Z" fill="${P.deoxy.base}" stroke="${P.myo.line}" stroke-width="1.75"/><path d="M${f(cx - R * 0.62)} ${f(cy - R * 0.78)} C${f(cx - R * 1.75)} ${f(cy - R * 0.95)} ${f(cx - R * 1.95)} ${f(cy + R * 0.5)} ${f(cx - R * 0.5)} ${f(cy + R * 0.86)}" fill="none" stroke="${P.myo.line}" stroke-width="11"/><path d="M${f(cx - R * 0.62)} ${f(cy - R * 0.78)} C${f(cx - R * 1.75)} ${f(cy - R * 0.95)} ${f(cx - R * 1.95)} ${f(cy + R * 0.5)} ${f(cx - R * 0.5)} ${f(cy + R * 0.86)}" fill="none" stroke="${P.myo.base}" stroke-width="7.500"/>`)
      + part('muscle', `<circle cx="${cx}" cy="${cy}" r="${f(R)}" fill="${P.myo.cut}" stroke="${P.myo.line}" stroke-width="1.75"/><path d="${lay}" fill="none" stroke="${P.myo.lo}" stroke-opacity=".5" stroke-width="${f(t * 0.09)}" stroke-linecap="round"/>`)
      + part('chamber', `<circle cx="${cx}" cy="${cy}" r="${f(r)}" fill="${P.oxy.base}" stroke="${P.myo.line}" stroke-width="1.4"/>${papA.map(a => `<ellipse cx="${f(cx + (r - 6) * Math.cos(a))}" cy="${f(cy + (r - 6) * Math.sin(a))}" rx="12" ry="9" transform="rotate(${f(a * 57.3)} ${f(cx + (r - 6) * Math.cos(a))} ${f(cy + (r - 6) * Math.sin(a))})" fill="${P.myo.cut}" stroke="${P.myo.line}" stroke-width="1.2"/>`).join('')}`);
  }
  const tension = { duration: 7000, loop: false, stages: [[0, 'at rest'], [0.18, 'more pressure'], [0.52, 'and a bigger chamber']],
    render(t) {
      const p = ease.inOut(span(t, 0.16, 0.42)), g = ease.inOut(span(t, 0.54, 0.86)), r0 = 58, t0 = 38, r = lerp(r0, 80, g), w = Math.sqrt(r * r + (r0 + t0) ** 2 - r0 * r0) - r, cx = 266, cy = 184, R = r + w, pull = (0.55 + 0.45 * p) * (r / r0), len = 50 * pull;
      const out = [-0.25, -1.1, -2.05, 1.5].map(a => { const q = 14, z = r * (0.6 + 0.24 * p); return force([cx + q * Math.cos(a), cy + q * Math.sin(a)], [cx + (z + 6) * Math.cos(a), cy + (z + 6) * Math.sin(a)], INK); }).join('');
      const pl = [-Math.PI / 2, 0.18].map(a => { const q = r + w / 2, px = cx + q * Math.cos(a), py = cy + q * Math.sin(a), tx = -Math.sin(a), ty = Math.cos(a); return force([px + tx * 5, py + ty * 5], [px + tx * len, py + ty * len], AMBER, 6) + force([px - tx * 5, py - ty * 5], [px - tx * len, py - ty * len], AMBER, 6); }).join('');
      // the words' line ends half way along the top arrow: on the arrow and on the wall, whatever the ring's size
      return svg('The two ventricles cut across. The left is a thick ring of muscle round its blood. Dark arrows push outward from the blood; amber arrows along the ring show the pull in the muscle. Raising the pressure lengthens the amber arrows, and stretching the ring to a larger size lengthens them again.', ring(cx, cy, r, w) + op(g, artGhost(`M${cx - r0} ${cy} a${r0} ${r0} 0 1 0 ${2 * r0} 0 a${r0} ${r0} 0 1 0 ${-2 * r0} 0 Z`)) + part('pressure', out) + part('tension', pl)
        + tag(12, 30, 'right ventricle', [cx - R * 1.32, cy - 12], { anchor: 'start', from: [72, 36] }) + text(468, 30, 'pull in the wall', 'sm b amber', 'end') + leader([404, 36], [cx + 2.5 + len / 2, cy - r - w / 2 - 1], { elbow: false, col: AMBER })
        + text(12, 348, 'pressure', 'sm b', 'start') + part('pressure', `<rect x="104" y="334" width="${f(110 * (0.62 + 0.38 * p))}" height="16" rx="2" fill="${INK}"/>`) + text(252, 348, 'pull', 'sm b amber', 'start') + part('tension', `<rect x="296" y="334" width="${f(94 * pull)}" height="16" rx="2" fill="${AMBER}"/>`), { h: 364 });
    } };
  const strengthScene = loop(5200, t => {
    const hard = t >= 0.5, u = frac(t * 2), s = hard ? m.fillIn({ grip: 1.45 }) : REST, H = heart(u, s, { x: 16, y: 12, k: 1.22, key: 'str' }), { sys } = m.times(RATE), esv = m.volume(sys, REST), b = m.beat(s), y = 322;
    return svg('The left heart beating, first normally and then with a stronger squeeze. A dashed line marks how small the chamber gets at the end of a normal squeeze; the stronger beat empties past it. A bar of oxygen needed grows.', H.svg + (H.sq > 0.3 || hard ? op(hard ? 1 : H.sq, artGhost(H.outline(esv))) : '')
      + text(290, 96, hard ? 'a stronger squeeze' : 'a normal squeeze', 'b', 'start') + text(290, 122, hard ? 'empties further,' : 'stops at the', 'sm', 'start') + text(290, 144, hard ? 'and costs more' : 'dashed line', 'sm', 'start')
      + text(12, y + 14, 'oxygen needed', 'sm b', 'start') + part('needed', `<rect x="${MX}" y="${y}" width="${f(b.need * 150)}" height="17" rx="2" fill="${AMBER}"/>`), { h: 352 });
  }, { stages: [[0, 'normal'], [0.5, 'stronger']], rest: 0.6 });
  const balance = { duration: 10000, loop: true, loopFrom: 0.6, stages: [[0, 'at rest'], [0.2, 'effort'], [0.6, 'runs short']],
    render(t) {
      const e = ease.inOut(span(t, 0.16, 0.56)), s = between(NARROW, EFFORT, e), b = m.beat(s), u = t < 0.6 ? t / 0.6 * 4 : (t - 0.6) / 0.4 * 4, short = clamp(b.short / 0.65, 0, 1), sq = squeezeAt(u, s), w = wall({ sq: sq * 0.9, turn: run(s)(u) * lerp(0.5, 0.75, e), out: drained(u) * lerp(0.5, 0.75, e), open: 0.7, narrow: NARROW.narrow, short, deep: 250, foot: 290 });
      return svg('The wall again, with a plaque narrowing the artery on its surface, above two bars. At rest the oxygen that can be brought is more than the oxygen needed. With effort the need grows past what the narrowed artery can bring, and the inner layer of muscle turns dusky first.', w.svg + meter(b, 306)
        + tag(12, 24, 'plaque', [77, ART - 5], { anchor: 'start', from: [50, 30] }) + text(468, 24, e < 0.15 ? 'at rest: enough' : short > 0.5 ? 'inner layer runs short' : 'effort: the need climbs', short > 0.5 ? 'sm b red' : 'sm b', 'end'), { h: 378 });
    } };

  /* ---- what changes it ---- */
  const morph = (draw, duration = 9000) => ({ duration, loop: true, loopFrom: 0.5, stages: [[0, 'before'], [0.12, 'the change'], [0.5, 'afterwards']], render: t => draw(ease.inOut(span(t, 0.08, 0.48)), t < 0.5 ? t * 2 : (t - 0.5) * 2, t) });
  const said = e => clamp(e * 2 - 0.6, 0, 1);
  // Beats so far in each half of a loop: a whole number by its end, so it repeats without a jump, slowing in the first half to
  // the pace of the second when a drug lowers the rate.
  const beats = (ph, t, slow = 1) => { if (t >= 0.5) return ph * 4 * slow; let a = 0, all = 0; for (let i = 0; i < 48; i++) { const q = (i + 0.5) / 48, v = lerp(1, slow, ease.inOut(span(q / 2, 0.08, 0.48))); all += v; a += v * clamp(ph * 48 - i, 0, 1); } return 4 * a / all; };
  const artery = (x0, x1, cy, L, narrow, ph, key, name = 'coronary') => { const v = vessel({ d: `M${x0 - 20} ${cy} L${x1 + 20} ${cy}`, kind: 'artery', lumen: L, restLumen: 30, blood: 'oxy', cells: { n: 7, phase: frac(ph) }, key }), h = L * narrow, a = cy - L / 2, b = cy + L / 2, c = (x0 + x1) / 2; return `<clipPath id="ax-${key}"><rect x="${x0}" y="0" width="${x1 - x0}" height="420"/></clipPath><g clip-path="url(#ax-${key})">${part(name, v.svg)}${narrow > 0.02 ? part('plaque', `<path d="M${c - 50} ${f(a)} C${c - 24} ${f(a)} ${c - 22} ${f(a + h * 0.6)} ${c} ${f(a + h * 0.6)} S${c + 24} ${f(a)} ${c + 50} ${f(a)} Z M${c - 44} ${f(b)} C${c - 22} ${f(b)} ${c - 20} ${f(b - h * 0.4)} ${c} ${f(b - h * 0.4)} S${c + 22} ${f(b)} ${c + 44} ${f(b)} Z" fill="${P.lipid.base}" stroke="${P.artery.line}" stroke-width="1.5"/>`) : ''}</g>`; };
  const nitrates = morph((e, ph, t) => {
    const s = between(EFFORT, settingsOf('nitrates'), e), b = m.beat(s), H = heart(beats(ph, t), s, { x: 262, y: 34, k: 1.0, key: 'nit' }), L = lerp(34, 62, e), cy = 120, d = `M-20 ${cy} L250 ${cy}`;
    const v = vessel({ d, kind: 'vein', lumen: L, blood: 'deoxy', cells: { n: 9, phase: frac(ph * 1) }, key: 'vein' });
    return svg('On the left a vein, wider than its dashed outline of before, holding more blood. On the right the left ventricle, now filling less than its dashed outline. Below, the bar of oxygen needed has shrunk from its dashed length until it is close to what the narrowed artery can bring.', `<clipPath id="ax-nitclip"><rect x="0" y="40" width="238" height="190"/></clipPath><g clip-path="url(#ax-nitclip)">${part('vein', v.svg)}${op(e, artGhost(`M-10 ${cy - 21} H250 M-10 ${cy + 21} H250`))}</g>` + H.svg + op(e, artGhost(H.outline(m.volume(0, EFFORT))))
      + blueWord(12, 30, 'veins widen, hold more', said(e), 'start') + op(said(e), `<g data-delta>${force([110, cy - L / 2 - 8], [110, cy - L / 2 - 40], BLUE)}${force([110, cy + L / 2 + 8], [110, cy + L / 2 + 40], BLUE)}${force([452, 184], [420, 184], BLUE)}</g>`) + blueWord(468, 212, 'fills', said(e), 'end') + blueWord(468, 232, 'less', said(e), 'end')
      + meter(b, 298, { was: m.beat(EFFORT), a: e }), { h: 370 });
  });
  // A blue bracket over the last whole gap between squeezes in a strip.
  const bracket = (s, y, secs = 2.4) => { const { T, sys } = m.times(s.rate), n = Math.floor(secs / T) - 1, X = q => lerp(16, 464, q / secs); return `<path d="M${f(X(n * T + sys) + 1)} ${y + 6} v-6 H${f(X(n * T + T) - 1)} v6" fill="none" stroke="${BLUE}" stroke-width="2.2"/>`; };
  const strips = (now, was, e, y) => strip(now, { y, h: 48, secs: 2.4 }) + op(e, strip(was, { y: y + 58, h: 20, secs: 2.4, flow: false }) + `<rect x="16" y="${y + 58}" width="448" height="20" fill="none" stroke="${MUTED}" stroke-width="1.4" stroke-dasharray="5 4"/>`);
  const beta = morph((e, ph, t) => {
    const s = between(EFFORT, settingsOf('beta'), e), b = m.beat(s), H = heart(beats(ph, t, 0.75), s, { x: 20, y: 4, k: 0.76, key: 'bet' });
    return svg('The left heart above a strip of beats. The squeezes are fewer and farther apart than in the dashed strip of before, and the pink gaps, when the muscle is fed, are longer. Below, the oxygen needed has fallen to less than what can be brought.', H.svg
      + text(204, 52, `${Math.round(s.rate / 5) * 5} beats a minute`, 'sm b', 'start') + blueWord(204, 76, 'slower', said(e), 'start') + blueWord(204, 136, 'gentler squeeze', said(e), 'start') + op(said(e), `<g data-delta>${force([194, 130], [142, 130], BLUE)}</g>`)
      + strips(s, EFFORT, e, 208) + op(said(e), `<g data-delta>${bracket(s, 202)}</g>` + blueWord(464, 190, 'longer to be fed', 1, 'end')) + op(e, text(16, 304, 'dashed: the beats before', 'xs muted', 'start'))
      + meter(b, 318, { was: m.beat(EFFORT), a: e }), { h: 382 });
  });
  const dhp = morph((e, ph) => {
    const s = between(EFFORT, settingsOf('dhp'), e), b = m.beat(s), r0 = 19, r = lerp(r0, 34, e), c = vesselSection({ x: 116, y: 132, r, restR: r0, kind: 'arteriole', tone: 1 - e, blood: 'oxy', key: 'per' }), n = NARROW.narrow * (1 - 0.1 * e), L = lerp(30, 35, e);
    return svg('On the left a small artery of the body cut across, now much wider than its dashed outline. On the right the narrowed coronary artery, slightly wider. Below, the oxygen needed has fallen and the oxygen that can be brought has risen, so the shortfall is smaller.', part('arteriole', c.svg) + op(e, artGhost(`M${116 - r0} 132 a${r0} ${r0} 0 1 0 ${2 * r0} 0 a${r0} ${r0} 0 1 0 ${-2 * r0} 0 Z`)) + artery(236, 480, 132, L, n, ph * 2, 'dcor') + op(e, artGhost('M236 117 H480 M236 147 H480'))
      + text(116, 226, 'small artery of the body', 'xs b') + text(358, 226, 'coronary artery', 'xs b') + blueWord(116, 40, 'opens wide', said(e)) + blueWord(358, 40, 'opens a little', said(e)) + op(said(e), [0, Math.PI].map(a => force([116 + (r + 12) * Math.cos(a), 132], [116 + (r + 38) * Math.cos(a), 132], BLUE)).join('') + force([358, 110 - (L - 30) / 2], [358, 82], BLUE))
      + meter(b, 262, { was: m.beat(EFFORT), a: e }), { h: 334 });
  });
  const nondhp = morph((e, ph, t) => {
    const s = between(EFFORT, settingsOf('nondhp'), e), b = m.beat(s), u = beats(ph, t, 0.75), sq = squeezeAt(u, s), glow = clamp(1 - Math.abs(frac(u + 0.12) - 0.06) / 0.09, 0, 1), k = 0.8, x = 24, y = 8, h = heartExterior({ x, y, s: k, beat: sq * lerp(1, 0.7, e), sa: true, saGlow: 0, key: 'non' }), [sx, sy] = h.at.sa;
    return svg('The heart from the front with its pacemaker, the sinus node, marked at the top of the right atrium. It fires less often, so the squeezes in the strip below are fewer than in the dashed strip of before. The oxygen needed has fallen to less than what can be brought.', h.svg + part('sa', `<circle cx="${f(sx)}" cy="${f(sy)}" r="${f(9 + 9 * glow)}" fill="none" stroke="${P.conduction.line}" stroke-width="2.5" opacity="${f(glow)}"/>`)
      + tag(214, 50, 'sinus node', [sx + 3, sy], { anchor: 'start', from: [208, 44] }) + blueWord(214, 74, 'fires less often', said(e), 'start') + text(214, 100, `${Math.round(s.rate / 5) * 5} beats a minute`, 'sm', 'start') + op(said(e), `<g data-delta>${force([204, 150], [156, 150], BLUE)}</g>`) + blueWord(214, 156, 'gentler squeeze', said(e), 'start')
      + strips(s, EFFORT, e, 198) + op(e, text(16, 294, 'dashed: the beats before', 'xs muted', 'start')) + meter(b, 310, { was: m.beat(EFFORT), a: e }), { h: 382 });
  });
  const fast = morph((e, ph) => {
    const from = NARROW, to = settingsOf('fast'), s = between(from, to, e), b = m.beat(s), secs = 2.4, X = q => lerp(16, 464, q / secs), { T, sys } = m.times(s.rate);
    return svg('Flow into the left coronary artery over a few seconds. The solid blocks are squeezes and the pink gaps are when blood gets in. At the faster rate the gaps are much shorter than in the dashed strip of before. Below, the oxygen needed has grown past what the narrowed artery can bring.', strip(s, { y: 62, h: 104, secs }) + op(said(e), `<g data-delta><path d="M${f(X(sys) + 1)} 174 v6 H${f(X(T) - 1)} v-6" fill="none" stroke="${BLUE}" stroke-width="2.2"/></g>`)
      + text(16, 34, `${Math.round(s.rate / 5) * 5} beats a minute`, 'sm b', 'start') + text(464, 34, 'flow into the artery', 'xs b red', 'end') + blueWord(X(T) + 10, 194, 'less time to be fed', said(e), 'start')
      + op(e, strip(from, { y: 216, h: 20, secs, flow: false }) + `<rect x="16" y="216" width="448" height="20" fill="none" stroke="${MUTED}" stroke-width="1.4" stroke-dasharray="5 4"/>` + text(16, 256, 'dashed: the beats before', 'xs muted', 'start')) + `<path d="M${f(X(ph * secs))} 56 V172" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" opacity="${f(clamp(Math.min(ph, 1 - ph) * 14, 0, 1))}"/>`
      + meter(b, 278, { was: m.beat(from), a: e }), { h: 350 });
  });
  const oxygen = morph((e, ph) => {
    const to = settingsOf('oxygen'), s = between(NARROW, to, e), b = m.beat(s);
    return svg('The capillary between two muscle fibers, with two of every five red cells missing, their places dashed. Fewer oxygen molecules reach the fibers. Below, the oxygen needed is unchanged, but what can be brought has shrunk to less than it.', lift(0, -8, exchange(ph * 2.5, { y: 52, gone: e }))
      + blueWord(240, 30, 'fewer red cells, less oxygen in each drop', said(e)) + meter(b, 282, { was: m.beat(NARROW), a: e }), { h: 354 });
  });

  // Clinical values and Explore freely: the strip, a cut across the narrowed artery and the meter, for any settings.
  function summaryPicture(s0) {
    const s = m.fillIn(s0), b = m.beat(s), was = m.beat(REST), moved = Object.keys(REST).some(k => Math.abs(s[k] - REST[k]) > 1e-6), secs = 2.4, r = 40;
    const lumenR = r * (1 - s.narrow), sec = vesselSection({ x: 92, y: 96, r, kind: 'artery', blood: 'oxy', key: 'sumv' });
    const pl = s.narrow > 0.01 ? `<path fill-rule="evenodd" d="M${92 - r} 96 a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z M${f(92 - lumenR + (r - lumenR) * 0.45)} ${f(96 + (r - lumenR) * 0.25)} a${f(lumenR)} ${f(lumenR)} 0 1 0 ${f(2 * lumenR)} 0 a${f(lumenR)} ${f(lumenR)} 0 1 0 ${f(-2 * lumenR)} 0 Z" fill="${P.lipid.base}" stroke="${P.artery.line}" stroke-width="1.4"/>` : '';
    return svg(`The coronary artery cut across, a strip of beats with the flow into it, and two bars: the muscle needs ${b.need.toFixed(1)} and the artery can bring ${b.reach.toFixed(1)} times the resting need in this model.`, part('coronary', sec.svg) + part('plaque', pl)
      + text(184, 60, `${Math.round(s.rate)} beats a minute`, 'sm b', 'start') + text(184, 88, b.short > 0.02 ? 'the muscle runs short' : 'the muscle gets what it needs', b.short > 0.02 ? 'sm b red' : 'sm b', 'start') + text(184, 114, `in diastole ${Math.round(b.diaPerMin)} s of each minute`, 'sm', 'start')
      + strip(s, { y: 184, h: 72, secs }) + text(16, 276, 'squeezes, and flow into the artery between them', 'xs muted', 'start') + meter(b, 304, { was: moved ? was : null, a: moved ? 1 : 0 }), { h: 376 });
  }
  return { summaryPicture, scenes: { supply, cycle, wall: wallScene, compression, diastole, trace, delivery, demand, rate: rateScene, tension, strength: strengthScene, balance, nitrates, beta, dhp, nondhp, fast, oxygen } };
}
