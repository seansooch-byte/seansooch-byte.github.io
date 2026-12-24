// Lesson 22: what each step draws. One idea to a picture; t (0 to 1) is the only clock.
//   Steps 1 to 10 build the loop. Steps 11 to 16 change one thing: the usual state at t = 0, kept on as a dashed
//   ghost, the changed state at t = 1, and the change named in blue. In those six the urine jar and the sodium line
//   keep their places, so any two can be compared.
import { C, svg, text, lines, path, ease, span, lerp, clamp, arrowFixed } from '/lab/kit/draw.js';
import { P, leader, magnifier, inhibit, smooth, mix, samplePath } from '/lab/kit/art/core.js';
import { kidneySection } from '/lab/kit/art/kidney.js';
import { head, gland, wall, jar, glass, sodiumScale, BAND, urineTint, drop, adhBead, adhDot, sodium, along } from './pictures.js';

// The healthy sodium band comes from clinical-values.json, so this lesson has one copy of that number.
export function setBands(cv) { const na = cv?.values?.find(v => v.id === 'na'); if (na) Object.assign(BAND, { lo: na.low, hi: na.high }); }

const up = (t, a, b) => ease.inOut(span(t, a, b));
const start = (x, y, s, cls) => text(x, y, s, cls, 'start');
// a name with a plain gloss under it
const name = (x, y, a, b, anchor = 'start', cls = 'sm b') => text(x, y, a, cls, anchor) + (b ? text(x, y + 21, b, 'xs muted', anchor) : '');
const fade = (k, s) => k <= 0.02 ? '' : k >= 0.99 ? s : `<g opacity="${k.toFixed(2)}">${s}</g>`;

/* ---------- 1: how concentrated the blood is ---------- */
const osmo = { duration: 5, stages: [[0, 'healthy blood'], [0.2, 'water leaves'], [0.75, 'more concentrated']], render(t) {
  const k = up(t, 0.2, 0.75), j = jar({ x: 26, y: 40, w: 214, h: 330, level: lerp(0.9, 0.5, k), ghost: k > 0.02 ? 0.9 : null, bits: 21, r: 8.5, key: 'osmo' });
  let b = j.svg;
  if (t > 0.16 && t < 0.82) for (let i = 0; i < 9; i++) { const u = clamp((t - 0.16 - i * 0.045) / 0.24, 0, 1); if (u > 0 && u < 1) b += drop(52 + (i * 73) % 164, lerp(j.at.top - 6, 8, u), 1.7, Math.min(1, u * 5, (1 - u) * 4)); }
  const dot = j.at.spots[10];
  b += name(262, 262, 'plasma', 'the watery part') + start(262, 304, 'of blood', 'xs muted') + leader([256, 256], [226, 256], { elbow: false });
  b += name(262, 338, 'solutes', 'dissolved particles') + leader([256, 332], [dot[0] + 6, dot[1] + 3], { elbow: false });
  b += fade(k, start(262, 92, '↓ less water', 'sm b blue') + start(262, 120, 'same particles', 'sm b') + start(262, 148, '↑ more concentrated', 'sm b blue'));
  return svg('A jar of plasma, the watery part of blood, with twenty-one dissolved particles in it. As water leaves, the level drops below a dashed line and the same particles crowd together, so the blood is more concentrated.', b, { h: 392 });
} };

/* ---------- 2: the sensor in the brain ---------- */
const spikes = (x, y, w, n) => { let d = `M${x} ${y}`; for (let i = 0; i < n; i++) { const px = x + (i + 0.5) * w / n; d += ` H${(px - 2.5).toFixed(1)} L${px.toFixed(1)} ${y - 26} L${(px + 2.5).toFixed(1)} ${y + 5} L${(px + 4).toFixed(1)} ${y}`; } return d + ` H${x + w}`; };
const sensor = { duration: 5, stages: [[0, 'healthy blood'], [0.3, 'blood concentrates'], [0.7, 'the sensor fires']], render(t) {
  const k = up(t, 0.25, 0.75), H = head({ x: -8, y: 22, s: 0.98, lit: 1, key: 'sensor' }), at = H.at.hypothalamus;
  const L = { x: 386, y: 116, r: 84 }, n = Math.round(lerp(7, 17, k));
  let cell = `<rect x="296" y="26" width="184" height="184" fill="${P.space.ecf}"/>`;
  const SPOTS = [[330, 80], [350, 52], [386, 44], [424, 58], [452, 92], [446, 150], [334, 146], [358, 172], [398, 178], [318, 112], [406, 34], [456, 122], [372, 190], [434, 176], [340, 160], [440, 72], [366, 62]];
  SPOTS.forEach(([px, py], i) => { if (i < n) cell += sodium(px, py, 6.5); });
  cell += `<path d="M386 128 C388 160 396 190 402 214" fill="none" stroke="${P.nerve.line}" stroke-width="13"/><path d="M386 128 C388 160 396 190 402 214" fill="none" stroke="${P.nerve.base}" stroke-width="9.500"/>`
    + `<path d="${smooth([[352, 112], [344, 96], [362, 92], [374, 78], [392, 84], [410, 80], [420, 96], [430, 112], [412, 124], [404, 140], [384, 142], [364, 134]], { closed: true })}" fill="${P.nerve.base}" stroke="${P.nerve.line}" stroke-width="1.750"/><circle cx="386" cy="108" r="13" fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width="1.100"/>`;
  let b = H.svg + `<g data-part="osmoreceptor">${magnifier({ from: { x: at[0], y: at[1], r: 21 }, to: L, body: cell, id: 'ax-adh-sensor-lens' }).svg}</g>`;
  b += name(386, 228, 'osmoreceptor', 'a sensor cell', 'middle');
  b += `<g data-part="signal">${path(spikes(306, 312, 160, Math.round(lerp(2, 11, k))), k > 0.4 ? C.blue : C.ink, 2.4)}</g>` + text(386, 342, k > 0.55 ? '↑ fires faster' : 'its signals', `sm b ${k > 0.55 ? 'blue' : ''}`);
  b += name(104, 372, 'hypothalamus', '', 'middle', 'sm b blue') + leader([104, 356], [at[0] - 4, at[1] + 14], { elbow: false });
  return svg('A head cut down the middle, facing left. The hypothalamus, at the base of the brain above the pituitary, is blue. A lens shows one osmoreceptor in it: as sodium particles crowd around the cell, the trace of its signals goes from two spikes to eleven.', b, { h: 384 });
} };

/* ---------- 3: made above, released below ---------- */
const release = { duration: 6, stages: [[0, 'made in the brain'], [0.35, 'down the nerves'], [0.65, 'into the blood']], render(t) {
  const G = gland({ x: 138, y: 2, s: 1.04, key: 'release', phase: t * 1.6, out: up(t, 0.45, 0.8) }), a = G.at;
  const b = G.svg + name(8, 40, 'hypothalamus', 'makes ADH') + leader([132, 34], [a.cell[0] - 22, a.cell[1] - 2], { elbow: false })
    + name(8, 186, 'nerve stalk', '') + leader([104, 180], [a.stalk[0] - 2, a.stalk[1] + 6], { elbow: false })
    + name(196, 366, 'back lobe', 'stores and releases it') + leader([284, 354], [a.back[0] - 8, a.back[1] + 34], { elbow: false })
    + text(466, 378, 'blood', 'sm b', 'end') + name(8, 262, 'pituitary,', 'front lobe') + leader([90, 256], [a.front[0] - 34, a.front[1] - 14], { elbow: false });
  return svg('The hypothalamus and the pituitary under it, close up, with the front of the head to the left. Three nerve cells in the hypothalamus hold blue beads of ADH. The beads ride down the nerve stalk to the back lobe of the pituitary, wait there, then pass into a blood vessel beside it.', b, { h: 398 });
} };

/* ---------- 4: the kidney's last tubes ---------- */
function ductRing({ cx, cy, r = 54, arrive = 1, phase = 0 }) {
  const n = 9, T = P.tubuleCd, inner = r * 0.46;
  let o = `<circle cx="${cx}" cy="${cy}" r="${r + 60}" fill="${P.space.renalInner}" fill-opacity=".45"/>`;
  const cap = `M${cx - 96} ${cy + r + 24} C${cx - 40} ${cy + r + 6} ${cx + 30} ${cy + r + 40} ${cx + 100} ${cy + r + 14}`;
  o += `<path d="${cap}" fill="none" stroke="${P.capillary.line}" stroke-width="27"/><path d="${cap}" fill="none" stroke="${P.capillary.base}" stroke-width="24"/><path d="${cap}" fill="none" stroke="${P.plasma.base}" stroke-width="20"/>`;
  for (let i = 0; i < n; i++) {
    const a0 = i / n * 2 * Math.PI, a1 = (i + 1) / n * 2 * Math.PI, p = (q, rr) => [cx + rr * Math.cos(q), cy + rr * Math.sin(q)], [A, B, D, E] = [p(a0, r), p(a1, r), p(a1, inner), p(a0, inner)], m = p((a0 + a1) / 2, r * 0.74);
    o += `<path d="M${A.map(v => v.toFixed(1)).join(' ')} A${r} ${r} 0 0 1 ${B.map(v => v.toFixed(1)).join(' ')} L${D.map(v => v.toFixed(1)).join(' ')} A${inner} ${inner} 0 0 0 ${E.map(v => v.toFixed(1)).join(' ')} Z" fill="${mix(T.hi, T.base, 0.3)}" stroke="${T.line}" stroke-width="1.300"/><circle cx="${m[0].toFixed(1)}" cy="${m[1].toFixed(1)}" r="6" fill="${P.nucleus.base}" stroke="${P.nucleus.line}" stroke-width="1"/>`;
  }
  o += `<circle cx="${cx}" cy="${cy}" r="${inner}" fill="${P.space.filtrate}" stroke="${P.bilayerCore.line}" stroke-width="2"/>`;
  [0.32, 0.5, 0.68].forEach((q, i) => { const a = q * Math.PI, k = clamp(arrive * 3 - i * 0.7, 0, 1), fx = cx + (r + 5) * Math.cos(a), fy = cy + (r + 5) * Math.sin(a), sx = cx - 60 + i * 46, sy = cy + r + 22; o += adhBead(lerp(sx, fx, k), lerp(sy, fy, k), 0.72, clamp(arrive * 4 - i, 0, 1), i * 40); });
  o += along(cap, 5, phase, (px, py, op) => adhBead(px, py, 0.66, op * clamp(arrive * 3, 0, 1)));
  return o;
}
const duct = { duration: 5.5, stages: [[0, 'ADH arrives in the blood'], [0.55, 'and docks on the duct']], render(t) {
  const K = kidneySection({ x: 176, y: 190, s: 1.62, key: 'duct' }), pap = K.at.papilla, k = up(t, 0.4, 0.9);
  const D = `M58 118 C78 128 92 140 ${(pap[0] - 8).toFixed(1)} ${(pap[1] - 6).toFixed(1)}`;
  const spot = samplePath(D, 10)[5];
  let b = K.svg + `<g data-part="collecting-duct"><path d="${D} M50 146 C68 146 84 146 98 150 M76 98 C84 112 92 128 100 146" fill="none" stroke="${P.ui.white}" stroke-width="9" stroke-linecap="round"/><path d="${D} M50 146 C68 146 84 146 98 150 M76 98 C84 112 92 128 100 146" fill="none" stroke="${P.ui.blue}" stroke-width="5" stroke-linecap="round"/></g>`;
  b += `<g data-part="adh">${along('M250 160 C232 160 214 166 192 182', 4, t * 1.8, (px, py, op) => adhBead(px, py, 0.72, op))}</g>`;
  b += magnifier({ from: { x: spot[0], y: spot[1], r: 13 }, to: { x: 374, y: 264, r: 98 }, body: ductRing({ cx: 374, cy: 236, arrive: k, phase: t * 0.8 }), id: 'ax-adh-duct-lens' }).svg;
  b += text(466, 128, 'ADH in the blood', 'sm b amber', 'end') + leader([318, 122], [246, 156], { elbow: false }) + name(20, 380, 'collecting ducts', '', 'start', 'sm b blue') + leader([66, 364], [62, 148], { elbow: false }) + text(374, 386, 'one duct, cut across', 'sm b') + text(374, 242, 'urine', 'xs');
  return svg('A kidney cut open. ADH arrives in the artery. Three collecting ducts, the last tubes before the urine leaves, are drawn in blue. A lens shows one duct cut across: a ring of cells around urine, a blood vessel beside it, and ADH settling on the side of the cells that faces the blood.', b, { h: 396 });
} };

/* ---------- 5 and 6: one stretch of the duct's wall ---------- */
const WALL = { x: 12, y: 34, w: 456, h: 318, s: 1.7 };
const channels = { duration: 6, stages: [[0, 'channels wait inside'], [0.25, 'ADH docks'], [0.5, 'channels move up'], [0.9, 'the wall lets water through']], render(t) {
  const w = wall({ ...WALL, key: 'ch', adh: lerp(0.12, 0.95, up(t, 0.05, 0.4)), dock: up(t, 0.2, 0.5), ins: lerp(0.17, 1, up(t, 0.42, 0.96)), flow: 0, phase: t }), a = w.at, k = span(t, 0.6, 0.9);
  const b = w.svg + start(14, 22, 'urine side', 'sm b') + start(14, 376, 'blood side', 'sm b')
    + text(466, 22, k > 0.5 ? '↑ water channels in the wall' : 'water channel', `sm b ${k > 0.5 ? 'blue' : ''}`, 'end') + leader([418, 28], [a.channelR[0], a.channelR[1] + (k > 0.3 ? -14 : 52)], { elbow: false })
    + text(466, 376, t > 0.36 ? 'ADH on its receptor' : 'a receptor for ADH', `sm b ${t > 0.36 ? 'amber' : ''}`, 'end') + leader([336, 364], [a.receptorR[0] + 6, a.receptorR[1] + 22], { elbow: false });
  return svg(`Two cells of the collecting duct's wall, urine above and blood below. ADH arrives in the blood and settles on receptors on the blood side. Water channels that were waiting in bubbles inside the cells rise into the membrane facing the urine: ${Math.round(lerp(1, 6, up(t, 0.42, 0.96)))} of 6 are in place.`, b, { h: 388 });
} };
const waterBack = { duration: 7, stages: [[0, 'channels are open'], [0.2, 'water crosses the cell'], [0.6, 'and joins the blood']], render(t) {
  const w = wall({ ...WALL, key: 'wa', adh: 0.7, dock: 1, ins: 1, flow: up(t, 0.02, 0.3), phase: t * 2.4 });
  const k = up(t, 0.1, 0.6), y1 = lerp(96, 336, k), xs = [0.393, 0.893].map(q => WALL.x + WALL.w * q);
  const arrows = k > 0.04 ? `<g data-part="reabsorption">${xs.map(X => { const d = `M${X.toFixed(1)} 58 L${(X - 6 * k).toFixed(1)} ${y1.toFixed(1)}`; return `<path d="${d}" stroke="${P.ui.white}" stroke-width="10" stroke-linecap="round"/>${arrowFixed(d, C.blue, 5)}`; }).join('')}</g>` : '';
  const b = w.svg + arrows + start(14, 22, 'urine side', 'sm b') + start(14, 376, 'blood side', 'sm b')
    + fade(span(t, 0.5, 0.7), text(466, 376, '↓ water goes back to the blood', 'sm b blue', 'end')) + text(466, 22, 'water channels', 'sm b', 'end');
  return svg('The same two cells with all six water channels in place. Drops of water pass from the urine through the channels, across the cells and out into the blood below, along a blue arrow through each cell.', b, { h: 388 });
} };

/* ---------- 7: what the urine looks like ---------- */
const output = { duration: 6, stages: [[0, 'two empty jars'], [0.15, 'the same hour'], [0.85, 'same waste, different water']], render(t) {
  const k = span(t, 0.08, 0.88), bits = 15;
  const pair = [[34, 0.9, 0, 1, 'little ADH', ['more urine,', 'pale and dilute']], [266, 0.26, 1, 6, 'plenty of ADH', ['less urine, dark', 'and concentrated']]];
  let b = '';
  pair.forEach(([x, lv, dark, n, title, words], i) => {
    b += text(x + 90, 22, title, 'sm b amber');
    b += `<g data-part="adh">${Array.from({ length: n }, (_, j) => adhBead(x + 90 + (j - (n - 1) / 2) * 27, 46 + (j % 2) * 8, 0.8, 1, j * 31)).join('')}</g>`;
    const lvl = Math.max(0.03, lv * k), seen = Math.round(bits * clamp(k * 1.05, 0, 1));
    const J = jar({ x: x + 14, y: 78, w: 152, h: 246, level: lvl, tint: urineTint(dark), edge: P.fibrin.line, bits: k > 0.15 ? seen : 0, kind: 'waste', part: 'urine', bitsPart: 'waste', r: 8, key: `out${i}` });
    b += J.svg;
    if (t > 0.04 && t < 0.9) for (let q = 0; q < (i ? 1 : 3); q++) { const u = (t * 6 + q / 3) % 1; b += drop(x + 90 + (q - (i ? 0 : 1)) * 16, lerp(82, J.at.top - 8, u), 1.3, Math.min(1, u * 5, (1 - u) * 5)); }
    b += fade(span(t, 0.6, 0.85), text(x + 90, 354, words[0], 'sm b') + text(x + 90, 377, words[1], 'sm b'));
  });
  return svg('Two jars of urine filling over the same time. With little ADH the jar is nearly full of pale, dilute urine. With plenty of ADH there is about a quarter as much, dark and concentrated. Both hold the same fifteen specks of waste.', b, { h: 390 });
} };

/* ---------- 8: negative feedback ---------- */
const feedback = { duration: 6, stages: [[0, 'ADH is high'], [0.25, 'water comes back'], [0.6, 'the sensor calms, ADH falls']], render(t) {
  const back = up(t, 0.12, 0.6), calm = up(t, 0.5, 0.95), H = head({ x: 104, y: 4, s: 0.52, lit: 1 - 0.6 * calm, key: 'fb' }), at = H.at.hypothalamus;
  const K = kidneySection({ x: 236, y: 302, s: 0.92, key: 'fb' });
  const down = 'M112 126 C40 160 34 262 124 300', rise = 'M304 316 C420 300 436 176 280 130';
  let b = H.svg + K.svg + `<g data-part="adh"><path d="${down}" fill="none" stroke="${P.adh.base}" stroke-opacity=".28" stroke-width="${lerp(28, 9, calm).toFixed(1)}" stroke-linecap="round"/>${along(down, 7, t * 1.6, (px, py, op, i) => adhBead(px, py, 0.85, op * clamp(lerp(7, 1.4, calm) - i, 0, 1)))}</g>`;
  b += `<g data-part="water"><path d="${rise}" fill="none" stroke="${P.water.base}" stroke-opacity=".32" stroke-width="28" stroke-linecap="round"/>${along(rise, 8, t * 1.4, (px, py, op) => drop(px, py, 1.8, op * back))}</g>`;
  b += name(92, 214, 'ADH', '', 'start', 'sm b amber') + fade(calm, start(92, 238, '↓ falls', 'sm b blue'));
  b += text(368, 214, 'water', 'sm b', 'end') + text(368, 236, 'comes back', 'xs muted', 'end');
  if (calm > 0.02) b += fade(calm, `<g data-part="brake">${inhibit(`M352 66 C312 ${(at[1] - 12).toFixed(1)} 262 ${at[1].toFixed(1)} ${(at[0] + 17).toFixed(1)} ${at[1].toFixed(1)}`, { w: 3.5, bar: 24 })}</g>` + text(472, 30, 'dilute blood', 'sm b red', 'end') + text(472, 52, 'calms the sensor', 'xs muted', 'end'));
  return svg('The brain above and a kidney below, joined in a ring. ADH runs down the left side to the kidney; water comes back up the right side to the blood. As the blood grows less concentrated, a red stop bar presses on the sensor in the brain and the stream of ADH thins from seven beads to one.', b, { h: 404 });
} };

/* ---------- 9: sodium tells you about water ---------- */
const sodiumStep = () => {
  const trio = [[30, 0.92, 'too much water', 126], [185, 0.6, 'healthy', 141], [340, 0.34, 'too little water', 155]];
  let b = '';
  trio.forEach(([x, lv], i) => { b += jar({ x, y: 14, w: 110, h: 212, level: lv, bits: 12, r: 7.5, key: `na${i}` }).svg; });
  b += lines(85, 254, ['more water,', 'sodium reads low'], 'sm b', 'middle', 21) + text(240, 254, 'healthy', 'sm b') + lines(395, 254, ['less water,', 'sodium reads high'], 'sm b', 'middle', 21);
  b += [85, 240, 395].map((x, i) => arrowFixed(`M${x} ${i === 1 ? 266 : 286} V326`, C.muted, 2)).join('');
  b += sodiumScale({ x: 40, y: 344, w: 400, v: 141, label: '' }) + sodium(85, 344, 10) + sodium(395, 344, 10);
  return svg('Three jars of plasma with the same twelve sodium particles in each. The fullest jar sits over the low end of the blood sodium line, the middle jar over the healthy band, and the jar with the least water over the high end.', b, { h: 382 });
};

/* ---------- 10: the whole loop ---------- */
const whole = { duration: 9, stages: [[0, 'water is lost'], [0.18, 'the sensor fires'], [0.36, 'ADH is released'], [0.54, 'channels let water back'], [0.78, 'less urine, healthy blood']], render(t) {
  const lost = up(t, 0.02, 0.16) * (1 - up(t, 0.66, 0.92)), fire = up(t, 0.18, 0.32) * (1 - 0.75 * up(t, 0.82, 0.96)), horm = up(t, 0.34, 0.5) * (1 - 0.6 * up(t, 0.86, 0.98)), ins = lerp(0.25, 1, up(t, 0.5, 0.68)), flow = up(t, 0.56, 0.7);
  const J = jar({ x: 18, y: 232, w: 112, h: 146, level: lerp(0.86, 0.5, lost), ghost: lost > 0.05 ? 0.86 : null, bits: 8, r: 7, key: 'loopblood' });
  const H = head({ x: 4, y: 2, s: 0.52, lit: 0.15 + 0.85 * fire, key: 'loop' });
  const w = wall({ x: 226, y: 96, w: 246, h: 178, s: 0.98, n: 4, key: 'loop', adh: 0.1 + 0.8 * horm, dock: horm, ins, flow, phase: t * 3 });
  const u = up(t, 0.6, 0.96), U = jar({ x: 336, y: 300, w: 96, h: 82, level: lerp(0.62, 0.3, u), ghost: u > 0.05 ? 0.62 : null, tint: urineTint(lerp(0.3, 1, u)), edge: P.fibrin.line, bits: 6, kind: 'waste', part: 'urine', bitsPart: 'waste', r: 6, key: 'loopurine' });
  const toBrain = 'M70 226 C66 210 66 196 74 178', toKidney = 'M88 110 C150 118 192 146 198 204 C200 238 206 256 236 258', toBlood = 'M262 280 C250 314 200 322 138 316';
  let b = H.svg + J.svg + w.svg + U.svg;
  b += arrowFixed(toBrain, fire > 0.1 && t < 0.4 ? C.blue : C.muted, 4);
  b += `<g data-part="adh"><path d="${toKidney}" fill="none" stroke="${P.adh.base}" stroke-opacity="${(0.12 + 0.2 * horm).toFixed(2)}" stroke-width="18" stroke-linecap="round"/>${along(toKidney, 7, t * 3, (px, py, op) => adhBead(px, py, 0.72, op * horm))}</g>`;
  b += arrowFixed(toBlood, flow > 0.1 ? C.blue : C.muted, 4) + arrowFixed('M384 276 V294', C.muted, 3);
  b += text(74, 400, 'blood', 'sm b') + text(384, 404, 'urine', 'sm b') + text(178, 210, 'ADH', 'sm b amber', 'end') + start(158, 348, 'water', 'sm b blue') + start(158, 369, 'comes back', 'xs muted') + text(470, 88, 'duct wall', 'sm b', 'end') + text(196, 26, 'sensor', 'sm b', 'start') + leader([190, 20], [96, 80], { elbow: false });
  return svg('The whole loop. A jar of blood loses water and its sodium crowds together; an arrow leads to the sensor in the brain, which lights blue; ADH runs down to the blood side of the duct wall; water channels rise into the wall; an arrow carries water back to the blood, and less, darker urine is left in the last jar.', b, { h: 412 });
} };

/* ---------- 11 to 16: what changes it ---------- */
export const USUAL = { adh: 0.5, ins: 0.5, level: 0.52, tint: 0.45, na: 141 };
// The two answers every change is judged by: how much urine of what kind, and the blood sodium.
function results({ k, to, urine, blood, key }) {
  const lv = lerp(USUAL.level, to.level, k), J = jar({ x: 356, y: 36, w: 102, h: 196, level: lv, ghost: USUAL.level, tint: urineTint(lerp(USUAL.tint, to.tint, k)), edge: P.fibrin.line, bits: 9, kind: 'waste', part: 'urine', bitsPart: 'waste', r: 7, key });
  return text(407, 22, 'urine', 'sm b') + J.svg + fade(span(k, 0.35, 0.8), lines(407, 256, urine, 'sm b blue', 'middle', 21))
    + sodiumScale({ x: 24, y: 348, w: 432, v: lerp(USUAL.na, to.na, k), ghost: USUAL.na, words: k > 0.5 ? blood : '' });
}
const PANE = { x: 12, y: 32, w: 316, h: 232, s: 1.24, n: 4 };
const pane = (o, top, bottom, cls = '') => wall({ ...PANE, ...o }).svg + start(14, 22, 'urine side', 'xs muted') + (top ? text(328, 22, top, 'sm b blue', 'end') : '') + start(14, 284, 'blood side', 'xs muted') + (bottom ? text(328, 285, bottom, `sm b ${cls || 'amber'}`, 'end') : '');

const deficit = { duration: 7, stages: [[0, 'usual'], [0.12, 'water is lost'], [0.35, 'ADH rises'], [0.55, 'more channels'], [0.75, 'less urine']], render(t) {
  const na = up(t, 0.1, 0.3), h = up(t, 0.3, 0.5), c = up(t, 0.45, 0.72), u = up(t, 0.62, 0.94);
  const J = jar({ x: 356, y: 36, w: 102, h: 196, level: lerp(USUAL.level, 0.26, u), ghost: USUAL.level, tint: urineTint(lerp(USUAL.tint, 1, u)), edge: P.fibrin.line, bits: 9, kind: 'waste', part: 'urine', bitsPart: 'waste', r: 7, key: 'def' });
  const b = pane({ key: 'def', adh: lerp(0.5, 1.25, h), dock: 0.6 + 0.4 * h, ins: lerp(0.5, 1, c), flow: c, phase: t * 1.6 }, c > 0.5 ? '↑ channels in' : '', h > 0.5 ? '↑ ADH' : 'ADH', h > 0.5 ? 'blue' : 'amber')
    + text(407, 22, 'urine', 'sm b') + J.svg + fade(span(u, 0.4, 0.8), lines(407, 256, ['↓ less,', 'darker'], 'sm b blue', 'middle', 21))
    + sodiumScale({ x: 24, y: 348, w: 432, v: lerp(141, 149, na), ghost: 141, words: na > 0.5 ? '↑ water lost' : '' });
  return svg('After water is lost, blood sodium moves from the healthy band to the high side. More ADH fills the blood under two duct cells, all four water channels move into the wall, and the urine drops below its dashed usual level and turns dark.', b, { h: 384 });
} };
const excess = { duration: 7, stages: [[0, 'usual'], [0.12, 'a lot of water drunk'], [0.35, 'ADH falls'], [0.55, 'channels pulled out'], [0.75, 'more urine']], render(t) {
  const na = up(t, 0.1, 0.3), h = up(t, 0.3, 0.5), c = up(t, 0.45, 0.72), u = up(t, 0.62, 0.94);
  const J = jar({ x: 356, y: 36, w: 102, h: 196, level: lerp(USUAL.level, 0.94, u), ghost: USUAL.level, tint: urineTint(lerp(USUAL.tint, 0, u)), edge: P.fibrin.line, bits: 9, kind: 'waste', part: 'urine', bitsPart: 'waste', r: 7, key: 'exc' });
  const b = pane({ key: 'exc', adh: lerp(0.5, 0.1, h), dock: 0.6 * (1 - h), ins: lerp(0.5, 0, c), ghostIns: 0.5, flow: 0.5 * (1 - c), phase: t * 1.6 }, c > 0.5 ? '↓ channels out' : '', h > 0.5 ? '↓ ADH' : 'ADH', h > 0.5 ? 'blue' : 'amber')
    + text(407, 22, 'urine', 'sm b') + J.svg + fade(span(u, 0.4, 0.8), lines(407, 256, ['↑ more,', 'paler'], 'sm b blue', 'middle', 21))
    + sodiumScale({ x: 24, y: 348, w: 432, v: lerp(141, 136.6, na), ghost: 141, words: na > 0.5 ? '↓ water drunk' : '' });
  return svg('After a lot of water is drunk, blood sodium slides to the low side of the healthy band. Little ADH is left in the blood, the water channels are pulled back inside the duct cells leaving dashed gaps in the wall, and the urine rises above its dashed usual level and turns pale.', b, { h: 384 });
} };
const glandPane = o => gland({ x: 36, y: 22, s: 0.79, ...o });
const avpd = { duration: 7, stages: [[0, 'usual'], [0.2, 'too little ADH'], [0.6, 'more urine, dilute']], render(t) {
  const h = up(t, 0.12, 0.45), u = up(t, 0.45, 0.9), G = glandPane({ key: 'avpd', made: lerp(1, 0.12, h), out: lerp(0.75, 0, h), ghost: h, phase: t * 1.6 });
  const b = G.svg + start(14, 22, 'hypothalamus', 'xs muted') + start(14, 285, 'pituitary', 'xs muted') + (h > 0.5 ? text(246, 285, '↓ little ADH', 'sm b blue', 'end') : text(246, 285, 'ADH', 'sm b amber', 'end'))
    + results({ k: u, to: { level: 0.96, tint: 0, na: 145.5 }, urine: ['↑ far more,', 'dilute'], blood: '↑ high side of healthy', key: 'avpd' });
  return svg('The hypothalamus and pituitary run out of ADH: only a few beads are left and none reach the blood vessel. The urine jar fills far above its dashed usual level with pale, dilute urine, and blood sodium moves to the high side of the healthy band.', b, { h: 384 });
} };
const avpr = { duration: 7, stages: [[0, 'usual'], [0.2, 'the cell stops answering'], [0.6, 'more urine, dilute']], render(t) {
  const h = up(t, 0.12, 0.42), c = up(t, 0.35, 0.6), u = up(t, 0.55, 0.94);
  const b = pane({ key: 'avpr', adh: lerp(0.5, 1, c), dock: 1, ins: lerp(0.5, 0, c), ghostIns: 0.5, flow: 0.5 * (1 - c), block: h, phase: t * 1.6 }, c > 0.5 ? '↓ channels stay inside' : '', h > 0.5 ? 'ADH is there, no answer' : 'ADH', h > 0.5 ? 'red' : 'amber')
    + results({ k: u, to: { level: 0.96, tint: 0, na: 145.5 }, urine: ['↑ far more,', 'dilute'], blood: '↑ if drinking falls behind', key: 'avpr' });
  return svg('Two duct cells with plenty of ADH on their receptors, but a red cross inside each cell stops the message. The water channels stay in their bubbles, leaving dashed gaps in the wall. The urine jar fills far above its usual level with pale, dilute urine, and blood sodium moves toward the high side.', b, { h: 384 });
} };
const siadh = { duration: 7, stages: [[0, 'usual'], [0.2, 'ADH will not switch off'], [0.55, 'water is held back']], render(t) {
  const h = up(t, 0.1, 0.4), u = up(t, 0.45, 0.92), G = glandPane({ key: 'siadh', out: lerp(0.5, 1, h), phase: t * 3 });
  const extra = h > 0.02 ? along('M303 128 C300 170 306 214 304 240 C302 276 292 300 292 332', 9, t * 1.4 + 0.05, (px, py, op, i) => adhDot(36 + px * 0.79 + (i % 2 ? 4 : -4), 22 + py * 0.79, 3.6, op * h)) : '';
  const b = G.svg + `<g data-part="adh">${extra}</g>` + start(14, 22, 'hypothalamus', 'xs muted') + start(14, 285, 'pituitary', 'xs muted') + (h > 0.5 ? text(262, 285, '↑ ADH keeps coming', 'sm b blue', 'end') : text(262, 285, 'ADH', 'sm b amber', 'end'))
    + results({ k: u, to: { level: 0.28, tint: 0.95, na: 126 }, urine: ['stays', 'concentrated'], blood: '↓ sodium diluted', key: 'siadh' });
  return svg('The pituitary keeps sending ADH into the blood vessel beside it. The urine jar holds a little dark, concentrated urine, below its dashed usual level, and blood sodium slides out of the healthy band to the low end of its line.', b, { h: 384 });
} };
const pp = { duration: 7, stages: [[0, 'usual'], [0.12, 'glass after glass'], [0.5, 'ADH falls, urine pours out'], [0.8, 'sodium drops']], render(t) {
  const d = up(t, 0.06, 0.5), h = up(t, 0.3, 0.6), u = up(t, 0.4, 0.92), H = head({ x: 94, y: 24, s: 0.73, lit: 1 - 0.8 * h, key: 'pp' });
  const lip = [116, 180], gullet = `M${lip[0]} ${lip[1] + 2} C142 176 178 178 192 196 C203 212 202 236 201 263`;
  let b = H.svg + `<g data-part="gullet"><path d="${gullet}" fill="none" stroke="${P.mucosa.line}" stroke-width="15"/><path d="${gullet}" fill="none" stroke="${mix(P.mucosa.hi, P.ui.white, 0.35)}" stroke-width="12.500"/></g>` + glass({ x: lip[0], y: lip[1], s: 1.16, tilt: lerp(20, 62, d), level: lerp(0.8, 0.4, d), key: 'pp' });
  b += along(gullet, 6, t * 4, (px, py, op) => drop(px, py, 1.15, op * span(d, 0.05, 0.3)));
  b += text(328, 285, h > 0.5 ? '↓ ADH switched off' : 'ADH', `sm b ${h > 0.5 ? 'blue' : 'amber'}`, 'end');
  b += results({ k: u, to: { level: 0.99, tint: 0, na: 129 }, urine: ['↑ far more,', 'dilute'], blood: '↓ sodium diluted', key: 'pp' });
  return svg('A head cut down the middle, drinking from a tilted glass, water running down the throat. The hypothalamus fades from blue as ADH switches off. The urine jar fills to the top with pale, dilute urine, and blood sodium slides below the healthy band.', b, { h: 384 });
} };

/* ---------- one still of the loop, for Explore and Clinical values ---------- */
const amount = k => k > 0.75 ? 'a lot of' : k > 0.35 ? 'some' : k > 0.12 ? 'a little' : 'almost no';
export function loopPicture(r) {
  const broken = r.mode === 'avpr', n = Math.round(r.channels * PANE.n), more = r.volume > USUAL.level + 0.06, fewer = r.volume < USUAL.level - 0.06;
  const J = jar({ x: 356, y: 36, w: 102, h: 196, level: r.volume, ghost: USUAL.level, tint: urineTint(r.conc), edge: P.fibrin.line, bits: 9, kind: 'waste', part: 'urine', bitsPart: 'waste', r: 7, key: 'live' });
  const ch = r.channels > 0.62 ? '↑ channels in' : r.channels < 0.38 ? '↓ channels out' : '', h = broken ? 'ADH is there, no answer' : r.adh > 0.62 ? '↑ ADH' : r.adh < 0.38 ? '↓ ADH' : 'ADH';
  const b = pane({ key: 'live', adh: r.adh * 1.2, dock: r.adh > 0.12 ? Math.min(1, r.adh + 0.3) : 0, ins: r.channels, ghostIns: r.channels < 0.45 ? 0.5 : null, flow: r.channels, block: broken ? 1 : 0, phase: 0.37 }, ch, h, broken ? 'red' : h === 'ADH' ? 'amber' : 'blue')
    + text(407, 22, 'urine', 'sm b') + J.svg + (more || fewer ? lines(407, 256, more ? ['↑ more,', 'paler'] : ['↓ less,', 'darker'], 'sm b blue', 'middle', 21) : text(407, 256, 'usual', 'sm b muted'))
    + sodiumScale({ x: 24, y: 348, w: 432, v: r.na, ghost: USUAL.na, words: r.na > BAND.hi ? '↑ too high' : r.na < BAND.lo ? '↓ too low' : r.na > 144 ? '↑ high side of healthy' : r.na < 138 ? '↓ low side of healthy' : '' });
  return svg(`The loop as it stands: ${amount(r.adh)} ADH in the blood under two duct cells${broken ? ' that do not answer it' : ''}, ${n} of ${PANE.n} water channels in the wall, a urine jar ${more ? 'above' : fewer ? 'below' : 'at'} its dashed usual level, and blood sodium ${r.na > BAND.hi ? 'above' : r.na < BAND.lo ? 'below' : 'inside'} the healthy band.`, b, { h: 384 });
}

export const scenes = { osmo, sensor, release, duct, channels, water: waterBack, output, feedback, sodium: sodiumStep, whole, deficit, excess, avpd, avpr, siadh, pp };
