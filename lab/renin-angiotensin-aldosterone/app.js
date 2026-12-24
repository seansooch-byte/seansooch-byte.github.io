// Lesson 5: The renin-angiotensin-aldosterone system. The kit (/lab/kit/kit.js) runs the page; this file
// is the teaching model, the pictures, and the Clinical values and Explore freely tabs.
import { lesson } from '/lab/kit/kit.js';
import { C, f, clamp, lerp, ease as EASE, span, svg, text, lines, circle, rect, path, arrow, arrowTo, part, readout } from '/lab/kit/draw.js';
import { P, SW, D2, mix as pmix, uid, smooth, sampleAlong, blob, leader, magnifier, artGhost, textWidth } from '/lab/kit/art/core.js';
import { kidneySection, walledTubule, tubuleCellRow } from '/lab/kit/art/kidney.js';
import { gpcr, bilayer, enzyme, nuclearReceptor } from '/lab/kit/art/cell.js';
import { peptide, steroid, ion, water as waterGlyph } from '/lab/kit/art/molecules.js';
import { vessel, vesselSection } from '/lab/kit/art/vessels.js';
import { rbcMark } from '/lab/kit/art/blood.js';
import { alveolus, lungsFrontal } from '/lab/kit/art/lung.js';
import { liver } from '/lab/kit/art/body.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const ease = EASE.out, easeIO = EASE.inOut;
const frac = x => x - Math.floor(x);

/* ---------- Teaching model ----------
   Every quantity is relative: 1 means the normal resting state. No clinical numbers live here;
   the Clinical values tab multiplies these ratios by the textbook values in clinical-values.json. */
const NORMAL = { salt: 1, dri: 1, ace: 1, arb: 1, mra: 1, tumor: 0, feedback: true };
const CHANGES = {
  ace: { ace: .2 },        // ACE converts only a fifth as much angiotensin I
  arb: { arb: .2 },        // only a fifth of angiotensin II receptors are free
  mra: { mra: .25 },       // aldosterone's receptors are mostly blocked
  dri: { dri: .2 }         // renin cuts only a fifth as much angiotensinogen
};
const FEEDBACK_GAIN = 8;

// The chain for a given pressure as the kidney senses it.
function chain(p, sensed) {
  const S = p.feedback ? clamp(Math.exp(FEEDBACK_GAIN * (1 - sensed)), .05, 12) : 1; // renin released
  const Ract = S * p.dri;              // renin at work
  const A1 = Ract;                     // angiotensinogen never runs out, so angiotensin I follows working renin
  const A2 = A1 * p.ace;               // ACE converts angiotensin I to angiotensin II
  const E = A2 * p.arb;                // angiotensin II signal reaching cells through free receptors
  const aldo = .3 + .7 * E + p.tumor;  // aldosterone released: a resting floor, angiotensin II's call, and any tumor
  const act = aldo * p.mra;            // aldosterone's effect through free receptors
  const R = .5 * act + .5 * E;         // salt kept: aldosterone, plus angiotensin II acting on the kidney directly
  const V = (.9 + .1 * p.salt) * Math.pow(R, .2);
  const T = .75 + .25 * Math.sqrt(E);  // arteriole resistance
  const P = V * V * T;
  const K = clamp(1 - .1 * Math.log(act), .6, 1.6);
  const Na = 1 + .008 * Math.log(act); // water follows salt, so sodium concentration barely moves
  return { S, Ract, A1, A2, E, aldo, act, R, V, T, P, K, Na };
}
// Steady state: the pressure the chain produces equals the pressure the kidney senses.
// Produced pressure never rises as sensed pressure rises, so bisection finds the single crossing.
function steady(p) {
  let lo = .2, hi = 3;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (chain(p, mid).P > mid) lo = mid; else hi = mid; }
  return chain(p, (lo + hi) / 2);
}
const BASE = steady(NORMAL);
const mix = (a, b, t) => { const out = { ...a }; for (const k in b) if (typeof b[k] === 'number') out[k] = a[k] + (b[k] - a[k]) * t; return out; };

/* ---------- Drawing vocabulary ----------
   The pictures are drawn from the shared illustration library (/lab/kit/art/, lab/FORMAT.md and the art
   direction): the kidney section, nephron close-up and tube-cell row (kidney.js), receptor, enzyme,
   membrane and intracellular receptor (cell.js), count-accurate peptides (angiotensin I has ten building
   blocks, angiotensin II eight), the aldosterone steroid and the ion glyphs (molecules.js), the arteriole and
   its cross-section (vessels.js), red cells (blood.js) and air sacs (lung.js). The liver, the adrenal
   cross-section, the lung capillary wall, the pressure dial and the relay's bars are drawn here from core.js
   helpers and the palette, because this lesson is their only user. Every colour is a palette entry (P). */
const INK = P.ui.ink, BLUE = P.ui.blue, MUTED = P.ui.muted;
const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;
// Art that never changes from frame to frame is drawn once and kept (a kidney costs about 15 ms to draw).
const kept = {}, keep = (k, make) => kept[k] ?? (kept[k] = make());
// A lens's own group would dim the parts inside it when a caption term is lit, so it gives up its part.
const lensSvg = lens => lens.svg.replace(' data-part="inset"', '');
const ghostArt = d => `<g class="ghost" data-ghost="normal">${artGhost(d)}</g>`;
// One bead in the library's peptide style, for the folded body of angiotensinogen (a long protein the
// library has no primitive for).
const AGEN = { base: P.valve.base, line: pmix(P.valve.base, P.ui.ink, .55) };
const bead = (x, y, c, r = 4.2) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${c.base}" stroke="${c.line}" stroke-width="1.25"/><circle cx="${f(x - 1.2)}" cy="${f(y - 1.3)}" r="1.1" fill="${P.ui.white}" fill-opacity=".7"/>`;
// A short label with a leader to a point on the structure.
// The leader leaves the side of the words that faces its target.
function tag(x, y, words, cls, anchor, to) {
  const w = textWidth(words, cls), x0 = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x, x1 = x0 + w;
  const from = to[0] < x0 - 4 ? [x0 - 5, y - 6] : to[0] > x1 + 4 ? [x1 + 5, y - 6] : [clamp(to[0], x0 + 4, x1 - 4), to[1] < y ? y - 19 : y + 5];
  return leader(from, to, { elbow: false }) + text(x, y, words, cls, anchor);
}

// A pressure dial; value is relative pressure (1 normal); ghost draws the normal needle as the art ghost.
const needleAngle = P => clamp((P - 1) * 4, -1, 1) * 70;
const needleD = (cx, cy, r, v) => { const a = needleAngle(v) * Math.PI / 180; return `M${cx} ${cy} L${f(cx + (r - 7) * Math.sin(a))} ${f(cy - (r - 7) * Math.cos(a))}`; };
function dial(cx, cy, r, v, { ghost = null, labels = true } = {}) {
  let s = `<path d="M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy} Z" fill="${P.space.paper}" stroke="${MUTED}" stroke-width="${SW.outline}" stroke-linejoin="round"/>`;
  s += `<path d="M${f(cx - r + 6)} ${cy} A${r - 6} ${r - 6} 0 0 1 ${cx} ${cy - r + 6}" fill="none" stroke="${P.ui.blueWash}" stroke-width="5"/>`
    + `<path d="M${cx} ${cy - r + 6} A${r - 6} ${r - 6} 0 0 1 ${f(cx + r - 6)} ${cy}" fill="none" stroke="${P.ui.redWash}" stroke-width="5"/>`;
  s += [-60, -30, 0, 30, 60].map(a => { const t = a * Math.PI / 180; return path(`M${f(cx + (r - 11) * Math.sin(t))} ${f(cy - (r - 11) * Math.cos(t))} L${f(cx + (r - 3) * Math.sin(t))} ${f(cy - (r - 3) * Math.cos(t))}`, MUTED, 1.5); }).join('');
  if (ghost !== null) s += ghostArt(needleD(cx, cy, r, ghost));
  s += path(needleD(cx, cy, r, v), BLUE, 4) + circle(cx, cy, 4.5, INK);
  if (labels) s += text(cx - r, cy + 20, 'low', 'xs muted', 'middle') + text(cx + r, cy + 20, 'high', 'xs muted', 'middle');
  return s;
}
// A level bar in a molecule's colour, with the normal amount as a dashed outline.
function bar(x, y, w, level, ghostLevel = null, col = BLUE, h = 14) {
  let s = rect(x, y, w, h, P.space.paper, P.ui.rule, 1, 'rx="3"') + rect(x, y, f(w * clamp(level, .02, 1)), h, col, pmix(col, INK, .35), 1, 'rx="3"');
  if (ghostLevel !== null) s += `<g class="ghost" data-ghost="normal">${rect(x - 1, y - 3, f(w * clamp(ghostLevel, .02, 1) + 2), h + 6, 'none', MUTED, 2, 'rx="4" stroke-dasharray="5 4"')}</g>`;
  return s;
}
// Bar lengths: the old mapping (0.4 at normal), eased into a ceiling at 0.92 so a big rise stays visible.
const soft = v => .92 * Math.tanh(1.071 * v / .92);
const lvl = L => soft(clamp(.4 * Math.pow(Math.max(L, 0), .7), .02, 4));
// A red cross where a drug cuts the chain, centred on the arrow it blocks.
const block = (x, y, a = 1) => `<g data-block data-part="block" ${fade(a)}>${circle(x, y, 11, P.ui.paper, P.ui.red, 3)}${path(`M${x - 5.5} ${y - 5.5} L${x + 5.5} ${y + 5.5} M${x + 5.5} ${y - 5.5} L${x - 5.5} ${y + 5.5}`, P.ui.red, 3)}</g>`;
// Points spread along a polyline, for particles riding a path.
function rider(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return s => {
    const d = clamp(s, 0, 1) * cum.at(-1);
    let j = 0;
    while (j < cum.length - 2 && cum[j + 1] < d) j++;
    const k = (d - cum[j]) / ((cum[j + 1] - cum[j]) || 1);
    return [lerp(pts[j][0], pts[j + 1][0], k), lerp(pts[j][1], pts[j + 1][1], k)];
  };
}
const ANG1 = { angiotensin: 'ang1' }, ANG2 = { angiotensin: 'ang2' };

/* ---------- Steps 1 and 2: the kidney watches pressure, and releases renin ----------
   Left, a coronal section of the kidney (renal artery and vein at the hilum). A lens opens one spot of the
   cortex: a filter (glomerulus) with the small vessel that feeds it, the afferent arteriole, whose wall
   holds the sensor (juxtaglomerular) cells. The dial reads the pressure in that vessel. */
const LOW = .85;   // step 2: the kidney senses a fall in pressure
const KID = { x: 150, y: 218, s: 1.2 }, LENS = { x: 360, y: 258, r: 104 }, ZS = 2.5, JG = [81.36, 45.43];
const ZOOM = { x: LENS.x - ZS * (JG[0] - 6), y: LENS.y - ZS * (JG[1] + 10) };
const DIAL1 = { x: 250, y: 104, r: 32 };
// The lens opens a spot in the cortex near the upper pole, where the filters are (never the hilum).
const LENS_FROM = { x: 145, y: 150, r: 9 };
function kidneyCloseUp(t, { P: Pv = 1, ghost = null, renin = null, reninLevel = null, reninGhost = null, beat = 0 } = {}) {
  const rel = renin ?? 0;
  const k = keep('kid', () => kidneySection({ ...KID, key: 'kid' }));
  const z = walledTubule({ ...ZOOM, s: ZS, jg: .35 + .65 * Math.min(1, rel * 2), afferentW: 10 * (1 + .1 * beat), phase: t * 3, parts: { jg: 'sensor' }, key: 'zoom' });
  // Renin granules leave the sensor cells into the blood of the arteriole (step 2).
  let gran = '';
  if (renin !== null) {
    const a = z.at.jg, b = z.at['vascular-pole'];
    for (let i = 0; i < 6; i++) { const q = rel * 2.2 - i / 6; if (q > 0) { const u = frac(q); gran += `<g ${fade(Math.min(1, (1 - u) * 3))}>${circle(lerp(a[0] - 8, b[0] + 4, u), lerp(a[1] + 4, b[1] + 10, u) + 4 * Math.sin(i * 2.3), 3.4, P.renin.base, P.renin.line, 1.1)}</g>`; }
    }
  }
  const lens = magnifier({ from: LENS_FROM, to: LENS, body: z.svg + (gran ? part('renin', gran) : ''), id: uid('lens1', 'k') });
  let b = k.svg + lensSvg(lens);
  // Renin rides out of the kidney in the renal vein.
  if (renin !== null) {
    const v = k.at['renal-vein'];
    let r = '';
    for (let i = 0; i < 5; i++) { const q = rel * 1.6 - i / 5 - .25; if (q > 0) { const u = frac(q); r += `<g ${fade(Math.min(1, (1 - u) * 4, u * 6))}>${circle(lerp(v[0] - 30, v[0] + 32, u), v[1] + .5, 3, P.renin.base, P.renin.line, 1.1)}</g>`; } }
    b += part('renin', r);
  }
  b += part('kidney', text(22, 58, 'kidney', 'lg b', 'start'));
  b += part('pressure', dial(DIAL1.x, DIAL1.y, DIAL1.r, Pv, { ghost }) + text(DIAL1.x, 50, 'blood pressure', 'sm b'));
  b += part('sensor', text(472, 100, 'sensor cells', 'sm b', 'end') + text(472, 120, 'in the arteriole wall', 'xs muted', 'end') + leader([404, 128], z.at.jg, { elbow: false }));
  b += text(LENS.x + 34, LENS.y + LENS.r + 26, 'filter', 'xs muted', 'start') + leader([LENS.x + 30, LENS.y + LENS.r + 20], z.at.glomerulus, { elbow: false });
  if (reninLevel !== null) b += part('renin', text(22, 384, 'renin released', 'sm b', 'start') + bar(22, 394, 196, reninLevel, reninGhost, P.renin.base));
  return b;
}
const watchScene = t => svg('A kidney cut lengthwise: cortex, darker pyramids and the pelvis draining into the ureter, with the renal artery and vein at its inner edge. A lens opens one spot of the cortex: a filter, a tuft of capillary loops, with the small artery that feeds it. Sensor cells sit in that small artery\'s wall, just before the filter. A dial reads the blood pressure there; its needle twitches with each heartbeat as the vessel wall pulses.',
  kidneyCloseUp(t, { P: 1 + .03 * Math.max(0, Math.sin(t * Math.PI * 8)), beat: Math.max(0, Math.sin(t * Math.PI * 8)) }), { h: 412 });
function reninScene(t) {
  const fall = easeIO(span(t, .05, .35)), Pv = lerp(1, LOW, fall), S = chain(NORMAL, Pv).S;
  let b = kidneyCloseUp(t * .6, { P: Pv, ghost: 1, renin: span(t, .35, 1), reninLevel: lvl(lerp(1, S, ease(span(t, .35, .8)))), reninGhost: lvl(1) });
  b += `<g data-delta ${fade(span(t, .2, .35))}>${arrow(`M${DIAL1.x - 10} ${DIAL1.y - DIAL1.r - 6} Q${DIAL1.x - DIAL1.r - 10} ${DIAL1.y - DIAL1.r} ${DIAL1.x - DIAL1.r - 14} ${DIAL1.y - 12}`, C.blue, 2.5)}${text(DIAL1.x - DIAL1.r - 18, DIAL1.y - 20, 'falls', 'sm b blue', 'end')}</g>`;
  b += `<g data-delta ${fade(span(t, .7, .9))}>${arrowTo(226, 401, 252, 401, C.blue, 3)}${text(260, 407, 'more', 'sm b blue', 'start')}</g>`;
  return svg('The same kidney and lens. The pressure needle falls below its dashed normal position. The sensor cells in the arteriole wall fill with renin and release it into the blood, and renin leaves the kidney in the renal vein. The renin bar grows past its dashed normal length: more renin.', b, { h: 412 });
}

/* ---------- Step 3: renin cuts angiotensinogen ----------
   The liver (right lobe larger, the falciform notch on top) releases angiotensinogen into the blood: a long
   protein, folded, with a free tail of ten building blocks. Renin clamps the tail where the tenth meets the
   eleventh and cuts; the tail drifts away as angiotensin I. */
const CH = { top: 150, bot: 300 };   // the blood channel's lumen
// The folded body of angiotensinogen: one chain folding back on itself, beads spaced evenly along it.
const COIL_D = smooth([[96, 262], [72, 248], [66, 224], [80, 202], [106, 192], [134, 196], [150, 212], [140, 230], [116, 234], [96, 226], [100, 210], [122, 212], [126, 252], [108, 266], [140, 266], [158, 246], [160, 228]]);
const COIL = sampleAlong(COIL_D, 30).map(([x, y]) => [x, y]);
function cutScene(t) {
  const reach = easeIO(span(t, .05, .4)), snip = span(t, .4, .5), away = easeIO(span(t, .5, .85));
  let b = vessel({ d: `M100 70 L100 ${CH.top - 3}`, kind: 'vein', lumen: 9, blood: 'deoxy', key: 'hv' }).svg;
  b += liver({ x: 130, y: 18, s: 1.12, key: 'cut' }).svg;
  b += text(226, 40, 'liver', 'sm b', 'start');
  // The blood channel: a vessel wall above and below, plasma between, a few red cells.
  b += rect(0, CH.top - 6, 480, 6, P.intima.base, P.intima.line, 1.1) + rect(0, CH.bot, 480, 6, P.intima.base, P.intima.line, 1.1);
  b += rect(0, CH.top, 480, CH.bot - CH.top, P.plasma.base);
  for (const [x, y, a] of [[30, 172, 20], [330, 176, 60], [452, 178, -30], [36, 284, 10]]) b += rbcMark(x, y, { angle: a, rx: 7, opacity: .9 });
  b += text(12, CH.bot + 26, 'blood', 'xs muted', 'start');
  // Angiotensinogen: the folded body, then the ten-block tail.
  const joint = [COIL.at(-1)[0] + 9, COIL.at(-1)[1]];
  let body = '';
  for (let i = 1; i < COIL.length; i++) body += path(`M${f(COIL[i - 1][0])} ${f(COIL[i - 1][1])} L${f(COIL[i][0])} ${f(COIL[i][1])}`, AGEN.line, 1.4);
  body += COIL.map(([x, y]) => bead(x, y, AGEN)).join('');
  const tailOpts = { kind: 'angI', s: 1.45, layout: 'line' };
  const tailW = 65 * 1.45, cutColour = away > .02 ? 'angiotensin' : AGEN.base;
  const tail = peptide({ ...tailOpts, col: cutColour, x: joint[0] + tailW / 2 + 2 + away * 150, y: joint[1] + away * 10, parts: away > .02 ? ANG1 : { angiotensin: 'angiotensinogen' } });
  b += part('angiotensinogen', path(`M${f(COIL.at(-1)[0])} ${f(COIL.at(-1)[1])} L${f(joint[0] + 4)} ${f(joint[1])}`, AGEN.line, 1.4) + body) + tail.svg;
  // Renin glides in along the blood and clamps the joint.
  const e0 = enzyme({ x: 0, y: 0, s: 1.4, flip: true, mat: 'renin' }), mouth = e0.at.mouth;
  const ex = lerp(430, joint[0] - mouth[0] + 2, reach) + away * 30, ey = lerp(244, joint[1] - mouth[1] + 4, reach);
  b += enzyme({ x: ex, y: ey, s: 1.4, flip: true, mat: 'renin', glow: Math.sin(snip * Math.PI), parts: { enzyme: 'renin' } }).svg;
  if (snip > .2 && away < 1) b += `<g ${fade(1 - away)}>${path(`M${f(joint[0] + 2)} ${f(joint[1] - 16)} V${f(joint[1] + 2)}`, BLUE, 2.5, 'stroke-dasharray="3 3"')}</g>`;
  b += part('renin', text(ex + 10, ey - 50, 'renin', 'sm b', 'middle'));
  b += part('angiotensinogen', text(226, 90, 'angiotensinogen', 'sm b', 'start') + text(226, 110, 'a long protein from the liver', 'xs muted', 'start') + leader([220, 104], [150, 196], { elbow: false }));
  b += `<g ${fade(span(t, .7, .95))}>${part('ang1', text(468, CH.bot + 26, 'angiotensin I', 'sm b', 'end'))}${text(468, CH.bot + 46, 'does little by itself', 'xs muted', 'end')}</g>`;
  return svg('The liver, its large right lobe on the left, releases angiotensinogen into the blood: a long protein drawn as a folded chain of beads with a free tail of ten. Renin, an enzyme with a cleft, glides in, clamps the tail where the tenth bead meets the eleventh and cuts it. The ten-bead piece, angiotensin I, drifts away; it does little by itself.', b, { h: 360 });
}

/* ---------- Step 4: ACE in the lungs makes angiotensin II (a cycle) ----------
   A lung capillary in long section under three air sacs: both walls are thin endothelial cells, each with a
   flat nucleus, and ACE is anchored in the lining, reaching into the blood. */
const CAP = { top: 108, bot: 228, wall: 9 };
const ACE_X = [{ x: 96, top: true }, { x: 300, top: true }, { x: 190, top: false }, { x: 392, top: false }];
function capWall(y0, top) {
  const y1 = y0 + CAP.wall, C = P.capillary;
  let s = rect(0, y0, 480, CAP.wall, C.base, 'none', 0);
  s += path(`M0 ${top ? y1 : y0} H480`, C.line, SW.internal);
  for (let x = top ? 60 : 10; x < 480; x += 120) {
    s += path(`M${x} ${y0} V${y1}`, C.line, 1, 'stroke-opacity=".6"');
    s += `<ellipse cx="${x + 58}" cy="${f(y0 + CAP.wall / 2)}" rx="16" ry="3.2" fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width="1"/>`;
  }
  return s;
}
function aceScene(t) {
  let b = '';
  for (const [x, y] of [[118, 66], [240, 62], [362, 66]]) b += alveolus({ x, y, r: 36, cells: false, key: `alv${x}` }).svg;
  b += text(476, 44, 'air sacs', 'xs muted', 'end');
  b += rect(0, CAP.top, 480, CAP.bot - CAP.top, P.plasma.base) + capWall(CAP.top - CAP.wall, true) + capWall(CAP.bot, false);
  for (let i = 0; i < 6; i++) { const u = frac(t + i / 6); b += rbcMark(lerp(-20, 500, u), 132 + (i % 3) * 36, { angle: i * 30, rx: 7, opacity: .55 }); }
  // ACE, anchored in the lining of both walls.
  let ace = '';
  for (const a of ACE_X) ace += enzyme({ x: a.x, y: a.top ? CAP.top + 25 : CAP.bot - 25, s: .62, rot: a.top ? 180 : 0, anchor: 'membrane', mat: 'renin', parts: { enzyme: 'ace' }, key: `ace${a.x}` }).svg;
  b += ace;
  // Two chains in flight; each meets the ACE on the lower wall at x 190 or 392 and loses its last two blocks.
  let one = '', two = '', bits = '';
  const meet = [190, 392, 190];
  for (const [j, off] of [[0, 0], [1, 1 / 3], [2, 2 / 3]]) {
    const u = frac(t + off), at = meet[j], lead = lerp(-40, 580, u), y0 = 168;
    const dip = Math.exp(-Math.pow((lead - at) / 50, 2)), y = y0 + 22 * dip;
    if (lead < at) { one += peptide({ kind: 'angI', s: 1.3, x: lead - 42, y, parts: ANG1, key: `a1${j}` }).svg; continue; }
    const q = clamp((lead - at) / 120, 0, 1);
    two += peptide({ kind: 'angII', s: 1.3, x: lead - 34 - 18, y, parts: ANG2, key: `a2${j}` }).svg;
    bits += `<g ${fade(1 - q)}>${peptide({ kind: 'angI', n: 2, s: 1.3, x: at - 8 + 40 * q, y: y0 + 22 + 14 * q, parts: { angiotensin: 'ace' }, key: `b${j}` }).svg}</g>`;
  }
  b += one + two + bits;
  b += text(12, 152, 'blood', 'xs muted', 'start');
  b += part('ang1', text(14, 266, 'angiotensin I', 'sm b', 'start')) + text(14, 286, 'flows in', 'xs muted', 'start');
  b += part('ace', tag(196, 292, 'ACE on the lining', 'sm b', 'middle', [190, CAP.bot + 4])) + text(196, 312, 'snips off two blocks', 'xs muted', 'middle');
  b += part('ang2', text(468, 266, 'angiotensin II', 'sm b', 'end')) + text(468, 286, 'the active hormone', 'xs muted', 'end');
  return svg('A blood vessel in the lungs, drawn lengthwise under three air sacs. Its lining cells carry ACE, an enzyme anchored in the wall that reaches into the blood. Chains of ten beads, angiotensin I, flow in from the left; each touches ACE, its last two beads are snipped off and float away, and chains of eight, angiotensin II, the active hormone, flow on to the right.', b, { h: 324 });
}

/* ---------- Step 5: a messenger needs a receptor ----------
   Two cells, each a lipid bilayer over cytoplasm. Left: a receptor with seven helices through the membrane
   and a pocket at the top; angiotensin II settles into it, the G protein under it lights and a signal
   spreads into the cell. Right: no receptor, and the messenger drifts off. */
const MEM_Y = 196, RS = 1.6;
function cellPanel(x0, x1, key) {
  let s = rect(x0, 70, x1 - x0, MEM_Y - 70, P.space.ecf) + rect(x0, MEM_Y, x1 - x0, 364 - MEM_Y, P.cytoplasm.base);
  s += `<path d="M${x0 + 40} 364 C${x0 + 50} 336 ${x1 - 50} 336 ${x1 - 40} 364 Z" fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width="${SW.internal}" fill-opacity=".85"/>`;
  return s;
}
function receptorScene(t) {
  const dock = easeIO(span(t, .05, .45)), answer = span(t, .45, .8);
  let b = cellPanel(10, 232) + cellPanel(248, 470);
  b += bilayer({ x: 10, y: MEM_Y, s: RS, x1: 0, y1: 0, x2: 222 / RS, y2: 0, clear: [[111 / RS, 30]], key: 'm1' }).svg + bilayer({ x: 248, y: MEM_Y, s: RS, x1: 0, y1: 0, x2: 222 / RS, y2: 0, key: 'm2' }).svg;
  const R = gpcr({ x: 121, y: MEM_Y, s: RS, gprotein: answer, key: 'r' });
  b += R.svg;
  // angiotensin II settles into the pocket (left) or drifts down, finds nothing and drifts away (right)
  const pk = R.at.pocket, chainL = peptide({ kind: 'angII', s: RS * .95, rot: lerp(140, 90, dock), x: lerp(66, pk[0], dock), y: lerp(104, pk[1] - 47, dock), parts: ANG2, key: 'l' });
  const bounce = t < .45 ? dock : 1, rx = lerp(300, 359, bounce) + 70 * span(t, .45, 1), ry = lerp(104, 140, bounce) - 34 * easeIO(span(t, .45, 1));
  const chainR = peptide({ kind: 'angII', s: RS * .95, rot: lerp(40, 90, bounce) + 60 * span(t, .45, 1), x: rx, y: ry, parts: ANG2, key: 'rr' });
  b += chainL.svg + chainR.svg;
  // the answer: a blue signal spreading from the G protein into the cytoplasm
  const g = R.at.alpha;
  if (answer > 0) b += `<g data-delta>${[0, .33, .66].map(o => { const k = frac(answer * 1.5 + o); return `<path d="M${f(g[0] - 22 - 40 * k)} ${f(g[1] + 8 + 20 * k)} A${f(28 + 46 * k)} ${f(18 + 30 * k)} 0 0 0 ${f(g[0] + 22 + 40 * k)} ${f(g[1] + 8 + 20 * k)}" fill="none" stroke="${BLUE}" stroke-width="2.5" stroke-opacity="${f(answer * (1 - k))}"/>`; }).join('')}${text(121, 326, 'the cell answers', 'sm b blue', 'middle', fade(answer))}</g>`;
  b += text(121, 30, 'with the receptor', 'sm b') + text(359, 30, 'without it', 'sm b');
  b += part('receptor', tag(18, 296, 'receptor', 'sm b', 'start', [R.at.top[0] - 38, R.at.top[1] + 54]));
  b += tag(262, 256, 'cell membrane', 'sm b', 'start', [290, MEM_Y + 10]);
  b += part('ang2', text(227, 95, 'angiotensin II', 'xs b', 'end'));
  b += `<g ${fade(span(t, .55, .8))}>${text(359, 296, 'no receptor:', 'sm b')}${text(359, 322, 'nothing happens', 'sm b')}</g>`;
  return svg('Two cells side by side, each with a two-layer membrane of lipids over its cytoplasm. On the left, a receptor with seven helices crosses the membrane; a chain of eight beads, angiotensin II, settles into the pocket at its top, the G protein under it lights up and a blue signal spreads into the cell: the cell answers. On the right, a cell with no receptor: the same messenger drifts down, finds nothing to dock on, and drifts away.', b, { h: 372 });
}

/* ---------- Step 6: it squeezes the smallest arteries ----------
   An arteriole twice: cut open lengthwise (lining, a sleeve of smooth muscle, outer coat, red cells in the
   lumen) and, at the right, cut across. Angiotensin II lands on the outside; the muscle tightens, both lumens
   narrow inside their dashed normal width and the dial rises. */
const ART = { x0: 12, x1: 316, y: 196, rest: 78, tight: 34 }, ACROSS = { x: 400, y: 286, k: .34 };
function squeezeScene(t) {
  const k = easeIO(span(t, .25, .7)), L = lerp(ART.rest, ART.tight, k), Pv = lerp(1, 1.14, k), yc = ART.y;
  const v = vessel({ d: `M${ART.x0} ${yc} L${ART.x1} ${yc}`, kind: 'arteriole', lumen: L, restLumen: ART.rest, tone: k, cells: { n: 7, phase: t * (1.2 - .7 * k) }, parts: { lumen: 'resistance' }, key: 'art' });
  const half = v.outerW / 2, r0 = ART.rest / 2;
  // the dashed ghost marks the lumen's normal width (the wall keeps its area, so it is the lumen that shrinks)
  let b = v.svg + ghostArt(`M${ART.x0} ${yc - r0} H${ART.x1} M${ART.x0} ${yc + r0} H${ART.x1}`);
  // the same arteriole cut across
  const rA = ART.rest * ACROSS.k, cut = vesselSection({ x: ACROSS.x, y: ACROSS.y, r: L * ACROSS.k, restR: rA, kind: 'arteriole', tone: k, parts: { vessel: 'arteriole', lumen: 'resistance' }, key: 'across' });
  b += cut.svg + ghostArt(`M${ACROSS.x - rA} ${ACROSS.y} a${f(rA)} ${f(rA)} 0 1 0 ${f(2 * rA)} 0 a${f(rA)} ${f(rA)} 0 1 0 ${f(-2 * rA)} 0 Z`) + text(ACROSS.x, ACROSS.y + 66, 'cut across', 'xs muted', 'middle');
  const land = easeIO(span(t, 0, .25)), cy = lerp(64, yc - half - 10, land);
  let chains = '';
  for (const x of [66, 156]) chains += peptide({ kind: 'angII', s: 1.35, x, y: cy, parts: ANG2, key: `s${x}` }).svg;
  b += chains + part('ang2', tag(12, 30, 'angiotensin II', 'sm b', 'start', [66, cy - 9]));
  b += tag(316, 84, 'smooth muscle', 'xs b', 'end', [286, yc - L / 2 - v.wallT * .5]);
  const pinch = span(t, .45, .75);
  b += `<g data-delta ${fade(pinch)}>${arrowTo(236, yc - r0 - 14, 236, yc - L / 2 - 2, C.blue, 3)}${arrowTo(236, yc + r0 + 14, 236, yc + L / 2 + 2, C.blue, 3)}${text(236, yc + half + 26, '→ narrower ←', 'sm b blue', 'middle')}</g>`;
  b += part('arteriole', tag(12, yc + half + 26, 'arteriole', 'sm b', 'start', [50, yc + half - 3]));
  b += `<g ${fade(span(t, .4, .7))}>${part('resistance', text(12, 330, 'harder to get through', 'sm b', 'start'))}</g>`;
  b += part('pressure', dial(400, 122, 46, Pv, { ghost: 1 }) + text(400, 54, 'blood pressure', 'sm b'));
  b += `<g data-delta ${fade(span(t, .55, .8))}>${arrowTo(392, 186, 392, 164, C.blue, 3)}${text(404, 184, 'rises', 'sm b blue', 'start')}</g>`;
  return svg('An arteriole cut open lengthwise: a thin lining, a sleeve of smooth muscle and an outer coat, with red cells moving through; beside it the same arteriole cut across. Chains of angiotensin II land on its outside; the muscle tightens and the open channel narrows inside the dashed lines that mark its normal width, so blood finds it harder to get through and the red cells slow. A blood pressure dial rises above its dashed normal position.', b, { h: 366 });
}

/* ---------- Step 7: it calls out aldosterone ----------
   The kidney with its adrenal gland on the upper pole. A lens cuts the gland across: capsule, the thin outer
   layer that makes aldosterone, the deeper cortex and the medulla with the central vein. Angiotensin II
   docks on the outer layer; aldosterone leaves by the vein, and the blood carries it back to the kidney. */
const KID7 = { x: 132, y: 246, s: 1.1 }, LENS7 = { x: 352, y: 124, r: 96 };
const ADR = (() => {
  const c = [LENS7.x, LENS7.y + 4], ring = (r, wob, seed) => blob(c[0], c[1], r, { wobble: wob, seed, n: 14 });
  return { c, outer: ring(72, .05, 3), zg: ring(69, .05, 3), zf: ring(56, .06, 3), zr: ring(38, .07, 5), med: ring(27, .08, 7) };
})();
const ALDO_PATH = rider([[LENS7.x, LENS7.y + 4], [LENS7.x - 6, LENS7.y + 70], [262, 236], [214, 236], [KID7.x + 30, KID7.y - 18]]);
function adrenalScene(t) {
  const land = easeIO(span(t, .02, .3)), out = span(t, .32, 1);
  const k = keep('k7', () => kidneySection({ ...KID7, adrenal: true, hilum: true, key: 'k7' }));
  // the adrenal cross-section inside the lens
  const AC = P.adrenalCortex, AM = P.adrenalMedulla;
  let sec = `<path d="${ADR.outer}" fill="${AC.line}"/><path d="${ADR.zg}" fill="${AC.hi}"/>`
    + `<path d="${ADR.zf}" fill="${AC.base}"/>` + Array.from({ length: 22 }, (_, i) => { const a = i / 22 * 2 * Math.PI; return path(`M${f(ADR.c[0] + 40 * Math.cos(a))} ${f(ADR.c[1] + 40 * Math.sin(a))} L${f(ADR.c[0] + 54 * Math.cos(a))} ${f(ADR.c[1] + 54 * Math.sin(a))}`, AC.lo, .9, `class="${D2}"`); }).join('')
    + `<path d="${ADR.zr}" fill="${AC.lo}"/><path d="${ADR.med}" fill="${AM.base}" stroke="${AM.line}" stroke-width="${SW.internal}"/>`
    + circle(ADR.c[0], ADR.c[1], 9, P.deoxy.base, P.vein.line, 1.5);
  let docked = '', ald = '';
  for (const [i, a] of [[0, -50], [1, -10], [2, 30]]) {
    const r0 = 150, r1 = 66, q = clamp(land * 1.3 - i * .15, 0, 1), rr = lerp(r0, r1 + 8, q), ang = a * Math.PI / 180;
    docked += peptide({ kind: 'angII', s: 1, rot: a + 90, x: ADR.c[0] + rr * Math.cos(ang), y: ADR.c[1] + rr * Math.sin(ang), parts: ANG2, key: `d${i}` }).svg;
  }
  for (let i = 0; i < 6; i++) {
    const q = out * 2 - i / 6; if (q <= 0) continue;
    const u = frac(q), ang = (i * 60 + 20) * Math.PI / 180, rr = lerp(64, 6, Math.min(1, u * 1.4));
    ald += `<g ${fade(Math.min(1, (1 - u) * 5))}>${steroid({ kind: 'aldosterone', s: .55, x: ADR.c[0] + rr * Math.cos(ang), y: ADR.c[1] + rr * Math.sin(ang), key: `ai${i}` }).svg}</g>`;
  }
  const lens = magnifier({ from: { x: k.at.adrenal[0], y: k.at.adrenal[1], r: 14 }, to: LENS7, body: `<g data-part="adrenal">${sec}</g>` + docked + ald, id: uid('lens7', 'k') });
  let b = k.svg + lensSvg(lens);
  // aldosterone in the blood, carried back to the kidney
  b += path('M352 214 C346 236 300 240 262 238 C222 236 190 232 166 230', MUTED, 1.5, 'stroke-dasharray="2 5"');
  let h = '';
  for (let i = 0; i < 4; i++) { const q = out * 1.4 - .2 - i / 4; if (q > 0) { const u = frac(q), [x, y] = ALDO_PATH(.42 + .58 * u); h += `<g ${fade(Math.min(1, (1 - u) * 6))}>${steroid({ kind: 'aldosterone', s: .7, x, y, key: `ab${i}` }).svg}</g>`; } }
  b += h;
  b += part('adrenal', tag(18, 40, 'adrenal gland', 'sm b', 'start', [k.at.adrenal[0] - 6, k.at.adrenal[1] - 4]));
  b += part('kidney', text(18, 380, 'kidney', 'lg b', 'start'));
  b += tag(472, 250, 'outer layer', 'sm b', 'end', [ADR.c[0] + 49, ADR.c[1] + 40]) + text(472, 270, 'makes aldosterone', 'xs muted', 'end');
  b += `<g ${fade(land * 3)}>` + part('ang2', tag(472, 20, 'angiotensin II', 'xs b', 'end', [ADR.c[0] + 82 * Math.cos(-50 * Math.PI / 180), ADR.c[1] + 82 * Math.sin(-50 * Math.PI / 180) - 4])) + '</g>';
  b += `<g ${fade(span(t, .4, .6))}>${part('aldosterone', text(472, 312, 'aldosterone', 'sm b', 'end'))}${text(472, 332, 'in the blood,', 'xs muted', 'end')}${text(472, 352, 'back to the kidney', 'xs muted', 'end')}</g>`;
  return svg('A kidney with its adrenal gland capping the upper pole. A lens cuts the gland across: a thin capsule, a pale outer layer, the deeper cortex and the dark medulla around a central vein. Chains of angiotensin II dock on the outer layer, which then makes aldosterone, a four-ring steroid. Aldosterone leaves through the central vein, and the blood carries it back to the kidney.', b, { h: 392 });
}

/* ---------- Step 8: aldosterone holds on to salt ----------
   Tube cells near the end of a nephron, drawn the textbook way: the inside of the tube (it becomes urine) on
   top, the cells below it, and a capillary carrying blood under them. Each cell has a sodium channel and a
   potassium channel on the tube side and a sodium-potassium pump on the blood side; the channels and pump
   stay unlabelled because the caption does not name them, and the ions moving through them tell them apart.
   Aldosterone leaves the blood, crosses into the right-hand cell between its pumps, binds its receptor in
   the cytoplasm, and the pair moves into the nucleus; then more channels and pumps appear (ringed in blue)
   and more sodium passes into the blood, more potassium out into the urine. */
const ROW = { x: 8, y: 66, w: 300, h: 260 };
const CELL_W = ROW.w / 2;   // two cells
const AL = { start: [282, 312], gate: [282, 252], rc: [233, 228], nuc: [233, 186] };   // aldosterone's route
const AL_ROUTE = rider([AL.start, AL.gate, AL.rc]);
function saltScene(t) {
  const inA = easeIO(span(t, .02, .24)), bind = easeIO(span(t, .22, .34)), toNuc = easeIO(span(t, .34, .48)), more = span(t, .5, .62), go = span(t, .55, 1);
  const flux = .25 + .75 * more;
  const ap = c => [{ kind: 'enac', cell: c, at: .2 }, { kind: 'romk', cell: c, at: .8 }, ...(more > 0 ? [{ kind: 'enac', cell: c, at: .5 }] : [])];
  const bl = c => [{ kind: 'nak', cell: c, at: .2 }, ...(more > 0 ? [{ kind: 'nak', cell: c, at: .62 }] : [])];
  const row = tubuleCellRow({ ...ROW, n: 2, glyphScale: 1.15, segment: 'principal', facing: 'up', apical: [0, 1].flatMap(ap), basolateral: [0, 1].flatMap(bl), phase: go * 2.4, flux: { enac: flux, romk: flux, nak: flux }, parts: { lumen: 'nephron', enac: 'sodium', romk: 'potassium', nak: 'pump' }, key: 'row' });
  // the tube's inside continues above the row, so its words sit in the fluid they name
  let b = part('nephron', rect(ROW.x, 8, ROW.w, ROW.y - 8 + 2, P.space.filtrate));
  b += row.svg;
  if (more > 0 && more < 1) b += `<g ${fade(1 - more)}>${row.slots.filter(s => (s.kind === 'enac' || s.kind === 'nak') && (s.at[0] - ROW.x) / CELL_W - s.cell > .4).map(s => circle(s.at[0], s.at[1], 17, 'none', BLUE, 2.5)).join('')}</g>`;
  // aldosterone: out of the blood, into the right-hand cell, onto its receptor, into the nucleus
  let al, alAt;
  if (t < .22) { const [x, y] = AL_ROUTE(inA); al = steroid({ kind: 'aldosterone', s: .8, x, y, key: 'al' }).svg; alAt = [x + 12, y - 2]; }
  else {
    const x = lerp(AL.rc[0], AL.nuc[0], toNuc), y = lerp(AL.rc[1], AL.nuc[1], toNuc);
    al = nuclearReceptor({ x, y, s: .82, where: toNuc > .9 ? 'nucleus' : 'cytoplasm', ligand: 'aldosterone', bound: bind, parts: { ligand: 'aldosterone' }, key: 'nr' }).svg;
    alAt = [x + 16, y - 2];
  }
  b += al;
  // words: the tube in its own fluid, the cells in place, a column on the right for aldosterone and blood
  b += part('nephron', text(16, 36, 'inside the tube', 'sm b', 'start') + text(16, 56, 'becomes urine', 'xs muted', 'start'));
  b += tag(318, 146, 'tube cells', 'sm b', 'start', [296, 142]);
  b += part('aldosterone', tag(318, 236, 'aldosterone', 'sm b', 'start', alAt));
  b += tag(318, 322, 'blood', 'sm b', 'start', [ROW.x + ROW.w - 4, 318]);
  b += `<g ${fade(span(t, .62, .8))}>${ion('na', { x: 20, y: 352, s: 1.1 }).svg}${text(32, 358, 'sodium kept,', 'sm b amber', 'start')}${ion('k', { x: 162, y: 350, s: 1.1 }).svg}${text(174, 358, 'potassium sent out', 'sm b green', 'start')}</g>`;
  return svg('Tube cells near the end of a nephron: the inside of the tube, where fluid becomes urine, along the top, and a small blood vessel along the bottom. Each cell has a sodium channel and a potassium channel on its tube side and a sodium-potassium pump on its blood side. Aldosterone, a four-ring steroid, leaves the blood, enters a cell, binds its receptor, and the pair moves into the nucleus. More channels and pumps appear, ringed in blue; then more sodium (orange circles) passes from the tube into the blood and more potassium (green triangles) passes out into the urine.', b, { h: 372 });
}

/* ---------- Step 9: water follows the salt ----------
   The kidney returns sodium, and water follows it into the blood; the artery in cross-section swells past
   its dashed normal outline and pushes harder on its wall; the dial rises. */
const VS = { x: 262, y: 212, r: 54 };
function volumeScene(t) {
  const fill = easeIO(span(t, .3, .85)), Pv = lerp(1, 1.12, fill), r = lerp(VS.r, VS.r * 1.2, fill);
  const k = keep('k9', () => kidneySection({ x: 92, y: 212, s: .92, key: 'k9' }));
  const vs = vesselSection({ x: VS.x, y: VS.y, r, restR: VS.r, kind: 'artery', parts: { vessel: 'blood-volume' }, key: 'vs' });
  let b = k.svg + vs.svg + ghostArt(vs.outline({ r: VS.r }));
  // salt and water stream from the kidney into the blood
  const from = [k.at.hilum[0] + 18, k.at.hilum[1]], to = [VS.x - 6, VS.y];
  for (let i = 0; i < 10; i++) {
    const q = t * 1.4 - i * .07; if (q <= 0) continue;
    const u = frac(q), x = lerp(from[0], to[0], u), y = lerp(from[1], to[1], u) - 26 * Math.sin(u * Math.PI) + (i % 3 - 1) * 6;
    const op = fade(Math.min(1, u * 6, (1 - u) * 5));
    b += `<g ${op}>${i % 3 === 0 ? ion('na', { x, y, s: 1.1, part: false }).svg : waterGlyph({ x, y, s: 1.1, part: false }).svg}</g>`;
  }
  b += ion('na', { x: 22, y: 28, s: 1.2, part: false }).svg + text(36, 34, 'salt kept', 'sm b amber', 'start');
  b += waterGlyph({ x: 22, y: 58, s: 1.2, part: false }).svg + text(36, 64, 'water follows', 'sm b', 'start');
  b += part('blood-volume', text(VS.x, 96, 'blood volume', 'sm b'));
  const R = vs.outerR;
  b += `<g data-delta ${fade(span(t, .6, .85))}>${[-45, 45, 135, 225].map(a => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); return arrowTo(VS.x + c * (R + 4), VS.y + s * (R + 4), VS.x + c * (R + 22), VS.y + s * (R + 22), C.blue, 3); }).join('')}${text(VS.x, 340, 'fuller, pushes harder', 'sm b blue')}</g>`;
  b += part('pressure', dial(414, 236, 42, Pv, { ghost: 1 }) + text(414, 162, 'blood', 'sm b') + text(414, 183, 'pressure', 'sm b'));
  b += `<g data-delta ${fade(span(t, .65, .9))}>${arrowTo(404, 302, 404, 280, C.blue, 3)}${text(416, 300, 'rises', 'sm b blue', 'start')}</g>`;
  return svg('A kidney on the left returns sodium, drawn as orange circles, to the blood, and water drops follow it. They flow into an artery drawn in cross-section, which swells past its dashed normal outline: blood volume grows, and blue arrows show the fuller vessel pushing harder on its wall. A blood pressure dial on the right rises above its dashed normal position.', b, { h: 356 });
}

/* ---------- The chain: steps 10 to 15, Clinical values and Explore freely ----------
   The relay as the organs that run it. Down the left: the kidney releases renin; renin cuts the liver's
   protein into angiotensin I; ACE in the lungs makes angiotensin II; it narrows arterioles, which raises blood
   pressure. To the right: angiotensin II calls out aldosterone from the adrenal gland; aldosterone makes the
   nephron keep salt and water, which also raises blood pressure, and send potassium out. The kidney feels the
   pressure: the feedback line up the left side. Each organ has a bar for how much there is (dashed: normal) in
   its molecule's colour; the arteriole's opening, the dial and the potassium in the vessel follow the model
   too. */
const ROW_Y = i => 34 + i * 70, COL = [94, 320], ORG = [60, 291], BAR_W = 84, ORG_R = 25;
const node = (col, row, name, mat, lv) => ({ x: COL[col], y: ROW_Y(row), cx: ORG[col], cy: ROW_Y(row) + 3, name, col: mat, level: lv });
const NODE = {
  renin: node(0, 0, 'renin', P.renin.base, o => lvl(o.S)),
  ang1: node(0, 1, 'angiotensin I', P.angiotensin.base, o => lvl(o.A1)),
  ang2: node(0, 2, 'angiotensin II', P.angiotensin.base, o => lvl(o.A2)),
  arteriole: node(0, 3, 'arterioles narrow', P.smooth.lo, o => soft(clamp(.4 * Math.pow(o.T, 6), .03, 4))),
  pressure: node(0, 4, 'blood pressure', P.oxy.base, o => soft(clamp(.4 * Math.pow(o.P, 4), .03, 4))),
  aldosterone: node(1, 2, 'aldosterone', P.aldosterone.base, o => lvl(o.aldo)),
  salt: node(1, 3, 'salt, water kept', P.na.base, o => soft(clamp(.4 * Math.pow(o.R, 1.6), .03, 4))),
  potassium: node(1, 4, 'blood potassium', P.k.base, o => soft(clamp(.4 * Math.pow(o.K, 6), .03, 4))),
};
// A round window on one spot of the body, for the links that are too small to draw as a whole organ.
const porthole = (cx, cy, body, id) => `<clipPath id="ax-ra-${id}"><circle cx="${cx}" cy="${cy}" r="${ORG_R}"/></clipPath><circle cx="${cx}" cy="${cy}" r="${ORG_R}" fill="${P.space.paper}"/><g clip-path="url(#ax-ra-${id})">${body}</g><circle cx="${cx}" cy="${cy}" r="${ORG_R}" fill="none" stroke="${MUTED}" stroke-width="1.5"/>`;
const bare = s => s.replace(/ data-part="[^"]*"/g, '');   // the node's own part is the only one
const once = (k, make) => keep(k, () => bare(make()));
// The organs. Those that never change are drawn once and kept; the rest are redrawn from the state o.
const K_SEATS = [[-9, -9], [8, -11], [-2, 2], [11, 3], [-12, 8], [3, 13], [-1, -16], [14, -4]];
const ORGAN = {
  renin: n => once('renin', () => kidneySection({ x: n.cx + 5, y: n.cy, s: .245, key: 'rk' }).svg),
  ang1: n => once('ang1', () => liver({ x: n.cx + 6, y: n.cy - 11, s: .31, key: 'rl' }).svg),
  ang2: n => once('ang2', () => lungsFrontal({ x: n.cx, y: n.cy - 26, s: .195, key: 'ru' }).svg),
  arteriole(n, o, g) {
    const r = clamp(12.5 - 22 * (o.T - 1), 5, 19), r0 = 12.5;
    return bare(vesselSection({ x: n.cx, y: n.cy, r, restR: r0, kind: 'arteriole', cells: false, key: 'ra' }).svg)
      + (g ? ghostArt(`M${n.cx - r0} ${n.cy} a${r0} ${r0} 0 1 0 ${2 * r0} 0 a${r0} ${r0} 0 1 0 ${-2 * r0} 0 Z`) : '');
  },
  pressure: (n, o, g) => dial(n.cx, n.cy + 12, 25, o.P, { ghost: g ? g.P : null, labels: false }),
  aldosterone: n => once('aldo', () => porthole(n.cx, n.cy, kidneySection({ x: n.cx + 36, y: n.cy + 76, s: .78, adrenal: true, hilum: false, key: 'rd' }).svg, 'adr')),
  salt: n => once('salt', () => porthole(n.cx, n.cy, tubeWindow(n), 'tube')),
  potassium(n, o) {
    const m = clamp(Math.round(5 * Math.pow(o.K, 1.6)), 2, K_SEATS.length);
    return once('kv', () => vesselSection({ x: n.cx, y: n.cy, r: 19, kind: 'vein', blood: 'deoxy', cells: false, key: 'rv' }).svg)
      + K_SEATS.slice(0, m).map(([dx, dy]) => ion('k', { x: n.cx + dx, y: n.cy + dy, s: .62, part: false }).svg).join('');
  },
};
// The nephron's window: the tube's fluid above, two of its cells, and the blood below; salt and a drop of
// water cross into the blood.
function tubeWindow({ cx, cy }) {
  const T = P.tubuleCd || P.tubulePt, top = cy - 8, bot = cy + 9;
  let s = rect(cx - 26, cy - 26, 52, 18, P.space.filtrate) + rect(cx - 26, bot, 52, 18, P.plasma.base);
  for (const x of [cx - 26, cx]) s += rect(x, top, 26, bot - top, T.base, T.line, 1.1) + `<ellipse cx="${x + 19}" cy="${cy + 1}" rx="4.5" ry="4.5" fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width=".9"/>`;
  s += path(`M${cx - 26} ${bot + 3} H${cx + 26}`, P.capillary.line, 1.2);
  for (const [x, glyph] of [[cx - 16, ion('na', { x: cx - 16, y: cy - 15, s: .72, part: false }).svg], [cx + 8, waterGlyph({ x: cx + 8, y: cy - 15, s: .72, part: false }).svg]]) s += glyph + arrowTo(x, cy - 7, x, cy + 16, INK, 1.8);
  return s;
}
const VALUE = { renin: o => o.S, ang1: o => o.A1, ang2: o => o.A2, arteriole: o => o.T, pressure: o => o.P, aldosterone: o => o.aldo, salt: o => o.R, potassium: o => o.K };
// The links between organs: down each column from one organ to the next, and across the middle.
const gap = (a, b) => [[NODE[a].cx, NODE[a].cy + ORG_R + 1], [NODE[b].cx, NODE[b].cy - ORG_R - 1]];
const midOf = ([a, b]) => [Math.round((a[0] + b[0]) / 2), Math.round((a[1] + b[1]) / 2)];
const ACROSS_A2 = [[Math.ceil(COL[0] + textWidth('angiotensin II', 'sm b') * 1.1 + 6), ROW_Y(2) - 6], [ORG[1] - ORG_R - 3, ROW_Y(2) - 6]];
const TO_PRESSURE = [[ORG[1] - ORG_R - 1, NODE.salt.cy + 10], [ORG[1] - ORG_R - 44, NODE.pressure.cy - 12]];
// Each cross sits on the arrow it cuts.
const BLOCKS = { dri: [midOf(gap('renin', 'ang1'))], ace: [midOf(gap('ang1', 'ang2'))], arb: [midOf(gap('ang2', 'arteriole')), midOf(ACROSS_A2)], mra: [midOf(gap('aldosterone', 'salt'))] };
const trend = (v, b) => v / b > 1.015 ? 'up' : v / b < .985 ? 'down' : 'same';   // the original lesson's threshold
const FB_X = 26, FEEDBACK = [[ORG[0] - ORG_R - 2, NODE.pressure.cy + 4], [FB_X, NODE.pressure.cy + 4], [FB_X, NODE.renin.cy], [ORG[0] - ORG_R, NODE.renin.cy]];
// The whole-chain signal travels the links in this order.
const LEGS = [gap('renin', 'ang1'), gap('ang1', 'ang2'), ACROSS_A2, gap('aldosterone', 'salt'), TO_PRESSURE, FEEDBACK];
const LEG_TO = ['ang1', 'ang2', 'aldosterone', 'salt', 'pressure', 'renin'];
// blockA: how far the red crosses have faded in; changeA: the same for the "more" and "less" words.
function chainMap(o, { ghost = null, blocks = [], words = '', blockA = 1, changeA = 1, signal = null, feedback = false, changes = false, key = 'with the drug' } = {}) {
  let s = '';
  const link = ([a, b], w = 2.5) => arrowTo(a[0], a[1], b[0], b[1], C.ink, w), say = (col, row, w) => text(COL[col], ROW_Y(row) + 45, w, 'xs muted', 'start');
  s += link(gap('renin', 'ang1')) + say(0, 0, 'cuts angiotensinogen') + link(gap('ang1', 'ang2')) + say(0, 1, 'ACE, in the lungs');
  s += link(gap('ang2', 'arteriole')) + link(gap('arteriole', 'pressure')) + link(ACROSS_A2) + link(gap('aldosterone', 'salt')) + link(TO_PRESSURE);
  s += say(1, 2, 'in the nephron');
  // the same tube cells send potassium out: a line that ends in a bar
  const [k0, k1] = gap('salt', 'potassium');
  s += path(`M${k0[0]} ${k0[1]} V${k1[1] - 1}`, C.ink, 2.5) + path(`M${k1[0] - 8} ${k1[1] - 1} H${k1[0] + 8}`, C.ink, 3) + say(1, 3, 'sent out in urine');
  // The feedback line: pressure felt by the kidney turns renin up or down.
  s += part('feedback', `<path d="M${FEEDBACK.map(q => q.join(' ')).join(' L')}" fill="none" stroke="${feedback ? C.blue : C.ink}" stroke-width="${feedback ? 4 : 2}" stroke-dasharray="${feedback ? '2 8' : '2 6'}" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#ah-${feedback ? 'b' : 'k'})"/>`
    + `<text transform="translate(18 ${NODE.ang2.cy}) rotate(-90)" text-anchor="middle" class="xs b${feedback ? ' blue' : ''}">felt by the kidney</text>`);
  // The whole-chain pulse: a travelling dot, and each node lit as the pulse reaches it.
  let lit = null, dot = '';
  if (signal !== null) {
    const leg = Math.floor(signal * LEGS.length) % LEGS.length, q = frac(signal * LEGS.length), [x, y] = LEG_RIDE[leg](q);
    dot = circle(x, y, 7, C.blue, P.ui.paper, 2);
    lit = [LEG_TO[(leg + LEGS.length - 1) % LEGS.length], q < .5 ? 1 - q * 2 : 0];
  }
  // The organs, each with its name and its bar.
  for (const [k, n] of Object.entries(NODE)) {
    let nd = '';
    if (lit && lit[0] === k && lit[1] > 0) nd += rect(n.cx - ORG_R - 3, n.cy - ORG_R - 3, n.x + 126 - n.cx + ORG_R, 2 * ORG_R + 6, P.ui.blueWash, 'none', 0, `rx="10" ${fade(lit[1])}`);
    nd += ORGAN[k](n, o, ghost) + text(n.x, n.y, n.name, 'sm b', 'start') + bar(n.x, n.y + 9, BAR_W, n.level(o), ghost ? n.level(ghost) : null, n.col);
    if (changes && ghost) {
      const d = trend(VALUE[k](o), VALUE[k](ghost));
      if (d !== 'same') nd += text(n.x + BAR_W + 8, n.y + 22, d === 'up' ? '↑ more' : '↓ less', 'xs b blue', 'start', fade(changeA));
    }
    s += part(k, nd);
  }
  s += dot;
  for (const [x, y] of blocks) s += block(x, y, blockA);
  if (ghost) s += `<g data-key>${rect(94, 363, 30, 14, 'none', MUTED, 2, 'rx="3" stroke-dasharray="5 4"')}${text(132, 376, 'normal', 'xs', 'start')}${rect(210, 363, 30, 14, P.angiotensin.base, pmix(P.angiotensin.base, INK, .35), 1, 'rx="3"')}${text(248, 376, key, 'xs', 'start')}</g>`;
  return s + words;
}
const LEG_RIDE = LEGS.map(rider);
const CHAIN_H = 388;
const NAMES = { ace: 'ACE inhibitor', arb: 'Angiotensin receptor blocker', mra: 'Aldosterone antagonist', dri: 'Direct renin inhibitor' };
const CHANGE_WORDS = {
  ace: [['ACE blocked:', 'sm b red'], ['after it: less;', 'xs b'], ['before it: more,', 'xs b'], ['as the kidney', 'xs'], ['feels the drop', 'xs']],
  arb: [['dock blocked:', 'sm b red'], ['after it: less;', 'xs b'], ['before it: more,', 'xs b'], ['as the kidney', 'xs'], ['feels the drop', 'xs']],
  mra: [['its dock blocked:', 'sm b red'], ['after it: less;', 'xs b'], ['before it: more,', 'xs b'], ['as the kidney', 'xs'], ['feels the drop', 'xs']],
  dri: [['renin blocked:', 'sm b red'], ['after it: less;', 'xs b'], ['renin made: more,', 'xs b'], ['as the kidney', 'xs'], ['feels the drop', 'xs']],
};
const wordsAt = (rows, a) => `<g data-named ${fade(a)}>${rows.map(([w, cls], i) => text(COL[1] - 6, 30 + i * 21 + (i ? 2 : 0), w, cls, 'start')).join('')}</g>`;
function compare(o, kind = '') {
  const t = (v, b, up, down) => { const d = trend(v, b); return [d === 'up' ? up : d === 'down' ? down : 'about the same', d]; };
  const rows = [['Renin released', t(o.S, BASE.S, 'more', 'less')]];
  if (kind === 'dri' || kind === 'explore') rows.push(['Renin at work', t(o.Ract, BASE.Ract, 'more', 'less')]);
  rows.push(['Angiotensin I', t(o.A1, BASE.A1, 'more', 'less')], ['Angiotensin II', t(o.A2, BASE.A2, 'more', 'less')]);
  if (kind === 'arb' || kind === 'explore') rows.push(['Angiotensin II signal', t(o.E, BASE.E, 'stronger', 'weaker')]);
  rows.push(['Aldosterone', t(o.aldo, BASE.aldo, 'more', 'less')]);
  rows.push(['Salt and water kept', t(o.R, BASE.R, 'more', 'less')], ['Blood volume', t(o.V, BASE.V, 'more', 'less')], ['Blood pressure', t(o.P, BASE.P, 'higher', 'lower')], ['Potassium', t(o.K, BASE.K, 'higher', 'lower')]);
  return rows;
}
const readoutOf = (o, kind) => readout(compare(o, kind).map(([k, [w, d]]) => [k, d, w]));
const describe = (o, kind) => compare(o, kind).map(([k, [w]]) => `${k.toLowerCase()} ${w}`).join(', ');

// Step 10: pressure climbs back to normal, and the kidney turns renin down.
function feedbackScene(t) {
  const k = easeIO(span(t, .08, .85)), sensed = lerp(LOW, 1, k), o = { ...chain(NORMAL, sensed), P: sensed };
  const words = `<g ${fade(span(t, .45, .8))}>${lines(COL[1] - 6, 30, ['pressure climbs', 'back, so the', 'kidney releases', 'less renin:', 'negative', 'feedback'], 'xs b', 'start', 21)}</g>`;
  return svg('The whole chain as the organs that run it, each with a bar in the colour of its molecule: kidney, liver, lungs, arteriole and pressure dial down the left; adrenal gland, nephron and blood potassium on the right; with a blue dotted feedback line running from blood pressure at the bottom back up to renin at the top. Pressure starts low and climbs back to normal; as it does, the renin bar shrinks, and every later link shrinks with it, back to its dashed normal length.',
    chainMap(o, { ghost: BASE, feedback: true, words, key: 'now' }), { h: CHAIN_H });
}
function wholeScene(t) {
  const words = lines(COL[1] - 6, 30, ['each link makes', 'the next; the', 'result is felt', 'back at the', 'kidney'], 'xs', 'start', 21);
  return svg('The whole chain as the organs that run it, each with a bar. The kidney releases renin. Renin cuts angiotensinogen, from the liver, into angiotensin I; ACE in the lungs makes angiotensin II; it narrows arterioles and calls out aldosterone from the adrenal gland; aldosterone makes the nephron keep salt and water and send potassium out; both raise blood pressure, which is felt back at the kidney. A blue pulse travels the relay link by link, lighting each link as it arrives.',
    chainMap(BASE, { signal: t, words }), { h: CHAIN_H });
}
function changeScene(kind) {
  return {
    duration: 3000,
    render(t) {
      const o = steady(mix(NORMAL, { ...NORMAL, ...CHANGES[kind] }, easeIO(t)));
      const a = span(t, .55, .9);
      const label = `${NAMES[kind]}, the relay of organs drawn over dashed bars for normal. A red cross marks where the drug cuts the chain. Compared with normal: ${describe(o, kind)}.`;
      const pic = chainMap(o, { ghost: BASE, blocks: BLOCKS[kind], words: wordsAt(CHANGE_WORDS[kind], a), blockA: span(t, 0, .15), changeA: a, changes: true });
      return { svg: svg(label, pic, { h: CHAIN_H }), readout: readoutOf(o, kind) };
    },
  };
}

const scenes = {
  watch: { duration: 4000, loop: true, render: watchScene },
  renin: { duration: 4200, render: reninScene },
  cut: { duration: 4200, render: cutScene },
  'ace-step': { duration: 4200, loop: true, render: aceScene },
  receptor: { duration: 3600, render: receptorScene },
  squeeze: { duration: 3800, render: squeezeScene },
  adrenal: { duration: 4200, render: adrenalScene },
  salt: { duration: 4600, render: saltScene },
  volume: { duration: 4200, render: volumeScene },
  feedback: { duration: 4400, render: feedbackScene },
  whole: { duration: 6000, loop: true, render: wholeScene },
  ace: changeScene('ace'),
  arb: changeScene('arb'),
  mra: changeScene('mra'),
  dri: changeScene('dri'),
};

/* ---------- Shared model state (Clinical values + Explore freely) ---------- */
let params = { ...NORMAL }, data = null;
const SLIDERS = ['salt', 'dri', 'ace', 'arb', 'mra', 'tumor'];
const level = (k, v) => k === 'tumor' ? (v < .05 ? 'none' : v < 1.2 ? 'some' : 'a lot')
  : k === 'salt' ? (v < .97 ? 'less' : v > 1.03 ? 'more' : 'normal')
  : (v > .97 ? 'normal' : v > .55 ? 'partly blocked' : 'mostly blocked');
function syncControls() {
  for (const k of SLIDERS) { $('#' + k).value = params[k]; $(`#${k}-label`).textContent = level(k, params[k]); }
  $('#clinical-salt').value = params.salt;
  $('#clinical-salt-label').textContent = level('salt', params.salt);
  $('#feedback').checked = params.feedback;
}
const reference = id => { const v = data.values.find(x => x.id === id); return v.typical ?? (v.low + v.high) / 2; };
const measures = o => ({ map: o.P * reference('map'), na: o.Na * reference('na'), k: o.K * reference('k') });
const DECIMALS = { k: 1 };
const fmt = (id, n) => n.toFixed(DECIMALS[id] ?? 0);
const DIRECTION = { up: '↑ Expected increase', down: '↓ Expected decrease', none: '↔ Little or no change', variable: '↕ Variable' };
const domain = v => { const lo = (v.low ?? v.typical) * .8, hi = (v.high ?? v.typical) * 1.2; return n => f(20 + clamp((n - lo) / (hi - lo), 0, 1) * 360); };
// Where a drug is set below full strength in Explore freely, mark the cut on the chain.
const BLOCK_PARAM = { dri: 'dri', ace: 'ace', arb: 'arb', mra: 'mra' };
function update() {
  syncControls();
  const o = steady(params);
  const blocks = Object.entries(BLOCK_PARAM).filter(([, p]) => params[p] < .97).flatMap(([k]) => BLOCKS[k]);
  const label = `Illustrative model with these settings, drawn over dashed bars for normal. Compared with normal: ${describe(o, 'explore')}.`;
  // Two separate pictures: each needs its own arrowhead ids, or the hidden tab's copy would hide them.
  const pic = () => svg(label, chainMap(o, { ghost: BASE, blocks, changes: true, key: 'these settings' }), { h: CHAIN_H });
  $('#explore-visual').innerHTML = pic() + readoutOf(o, 'explore');
  $('#clinical-visual').innerHTML = pic();
  const rel = `renin released ×${o.S.toFixed(2)} · angiotensin II ×${o.A2.toFixed(2)} · aldosterone ×${o.aldo.toFixed(2)} · blood volume ×${o.V.toFixed(2)} · pressure ×${o.P.toFixed(2)} · potassium ×${o.K.toFixed(2)}`;
  if (!data) { $('#model-results').textContent = `Illustrative model, relative to normal: ${rel}`; return; }
  const m = measures(o), unit = id => data.values.find(v => v.id === id).unit;
  $('#model-results').textContent = `Illustrative model, relative to normal: ${rel}. Scaled by the textbook values: mean pressure ${fmt('map', m.map)} ${unit('map')} · sodium ${fmt('na', m.na)} ${unit('na')} · potassium ${fmt('k', m.k)} ${unit('k')}`;
  const state = data.states.find(s => s.id === $('#clinical-state').value);
  for (const v of data.values) {
    const row = document.querySelector(`[data-cv="${v.id}"]`), val = m[v.modelKey];
    if (!row || val === undefined) continue;
    const pos = domain(v);
    row.querySelector('.reading').textContent = `${fmt(v.id, val)} ${v.unit}`;
    const marker = row.querySelector('.marker'); marker.setAttribute('x1', pos(val)); marker.setAttribute('x2', pos(val));
    let status;
    if (v.low !== null && v.high !== null) status = val < v.low ? 'below typical range' : val > v.high ? 'above typical range' : 'within typical range';
    else { const r = val / v.typical; status = r > 1.015 ? 'above the textbook typical value' : r < .985 ? 'below the textbook typical value' : 'near the textbook typical value'; }
    row.querySelector('.status').textContent = `Model: ${status}`;
    const d = state?.shifts[v.id], dir = row.querySelector('.direction');
    dir.textContent = state ? (d ? DIRECTION[d] : 'Not listed for this state') : '';
    dir.classList.toggle('quiet', !d);
  }
}
const markCustom = () => {
  const s = data?.states.find(x => x.id === $('#clinical-state').value);
  $('#state-summary').textContent = s
    ? `Custom settings: ${s.label} with the model adjusted by hand. The arrows still describe ${s.label} alone.`
    : 'Custom model settings.';
};
for (const k of SLIDERS) $('#' + k).addEventListener('input', e => { params[k] = Number(e.target.value); $('#clinical-state').value = 'normal'; $('#state-summary').textContent = 'Custom model settings.'; $('#state-source').textContent = ''; update(); });
$('#feedback').addEventListener('change', e => { params.feedback = e.target.checked; $('#clinical-state').value = 'normal'; $('#state-summary').textContent = 'Custom model settings.'; $('#state-source').textContent = ''; update(); });
$('#clinical-salt').addEventListener('input', e => { params.salt = Number(e.target.value); markCustom(); update(); announce(); });
const resetAll = () => { params = { ...NORMAL }; $('#clinical-state').value = 'normal'; $('#state-summary').textContent = 'Normal teaching baseline.'; $('#state-source').textContent = ''; update(); announce(); };
$('#reset').addEventListener('click', resetAll);
$('#clinical-reset').addEventListener('click', resetAll);
$('#clinical-state').addEventListener('change', e => {
  const id = e.target.value;
  params = { ...NORMAL, ...(CHANGES[id] || {}) };
  const s = data?.states.find(x => x.id === id);
  $('#state-summary').textContent = s ? `${s.label}: ${s.summary} The model now shows this change.${s.modelNote ? ' ' + s.modelNote : ''}` : 'Normal teaching baseline.';
  $('#state-source').textContent = s ? `Directions: ${s.where} [${s.source}]` : '';
  update(); announce();
});
let announceTimer = 0;
function announce() {
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    if (!data) return;
    const m = measures(steady(params)), u = id => data.values.find(v => v.id === id).unit;
    $('#cv-live').textContent = `Model mean arterial pressure ${fmt('map', m.map)} ${u('map')}, sodium ${fmt('na', m.na)} ${u('na')}, potassium ${fmt('k', m.k)} ${u('k')}.`;
  }, 400);
}

/* ---------- Reference data ---------- */
const clinicalControls = $$('#clinical select, #clinical input, #clinical button');
clinicalControls.forEach(el => { el.disabled = true; });
async function load() {
  try {
    const res = await fetch('./clinical-values.json');
    if (!res.ok) throw new Error('Reference file unavailable');
    const loaded = await res.json();
    for (const id of ['map', 'na', 'k']) {
      const v = loaded.values?.find(x => x.id === id);
      if (!(v && Number.isFinite(v.typical) && v.typical > 0)) throw new Error('Invalid reference data');
    }
    data = loaded;
    $('#disclaimer').textContent = data.disclaimer;
    const u = id => data.values.find(v => v.id === id).unit;
    $('#baseline-note').textContent = `The model’s normal state is set to the textbook typical values (mean pressure ${reference('map')} ${u('map')}, sodium ${reference('na')} ${u('na')}, potassium ${reference('k')} ${u('k')}), so every marker starts on its typical value. Each number shown is a relative model result multiplied by that typical value. The model’s drug strengths are arbitrary, so the size of each change is illustrative; only its direction is meant to teach. Blood volume is part of the model but has no reference value here; Explore freely shows it relative to normal.`;
    for (const s of data.states) { const opt = document.createElement('option'); opt.value = s.id; opt.textContent = `${s.label} (${s.kind})`; $('#clinical-state').append(opt); }
    for (const v of data.values) {
      const pos = domain(v), hasRange = v.low !== null && v.high !== null;
      const row = document.createElement('div');
      row.className = 'value-row'; row.dataset.cv = v.id;
      const left = document.createElement('div');
      left.innerHTML = '<h3></h3><div class="reading"></div><div class="status"></div><div class="direction quiet"></div>';
      left.querySelector('h3').textContent = v.label;
      const right = document.createElement('div');
      const band = hasRange ? `<rect class="band" x="${pos(v.low)}" y="12" width="${f(pos(v.high) - pos(v.low))}" height="22"/><path class="limit" d="M${pos(v.low)} 6 V40 M${pos(v.high)} 6 V40"/>` : '';
      const typ = v.typical !== null ? `<path class="typical" d="M${pos(v.typical)} 8 V38"/>` : '';
      right.innerHTML = `<svg class="gauge" viewBox="0 0 400 46" role="img"><path class="track" d="M20 23 H380"/>${band}${typ}<line class="marker" x1="20" x2="20" y1="4" y2="42"/></svg><div class="key"></div>`;
      right.querySelector('svg').setAttribute('aria-label', `${v.label}: textbook ${hasRange ? 'range' : 'typical value'} and the current illustrative model marker`);
      right.querySelector('.key').textContent = hasRange
        ? `Textbook range ${v.low} to ${v.high} ${v.unit} (shaded band), typical ${v.typical} (black line) · blue line: model`
        : `Textbook typical value about ${v.typical} ${v.unit} (black line) · blue line: model`;
      const cite = document.createElement('div'); cite.className = 'citation';
      cite.textContent = `${v.where} [${v.source}]${v.note ? ' · ' + v.note : ''}`;
      row.append(left, right, cite);
      $('#value-rows').append(row);
    }
    for (const [id, citation] of Object.entries(data.sources)) {
      const li = document.createElement('li'); li.textContent = `[${id}] ${citation}`;
      if (data.sourceLinks?.[id]) { const a = document.createElement('a'); a.href = data.sourceLinks[id]; a.textContent = 'Source'; li.append(' · ', a); }
      $('#sources').append(li);
    }
    for (const s of data.states) {
      const li = document.createElement('li'); li.textContent = `Directions for ${s.label}: ${s.where} [${s.source}]`;
      $('#sources').append(li);
    }
    clinicalControls.forEach(el => { el.disabled = false; });
  } catch (err) {
    data = null;
    $('#disclaimer').textContent = 'Reference values could not be loaded.';
    $('#load-error').hidden = false;
    $('#load-error').textContent = 'The reference file did not load. Reload the page to try again; the lesson and Explore freely still work.';
  }
  update();
}

lesson({ scenes, before: load, onTab: { clinical: update, explore: update } });
