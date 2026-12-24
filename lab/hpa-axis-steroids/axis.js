// Lesson 15's axis picture (steps 6 to 17, Clinical values, Explore freely): the hypothalamus and the pituitary in a
// lens on the middle of the head, the right adrenal gland cut open, the blood, the brake and the blood tests. Drawn from
// the shared art library (lab/kit/art/) and this lesson's pictures.js.
//
// Expected behaviour:
//   - 480 wide, AXIS_H tall, kit text classes only; no label sits on a moving arrow at any width the model gives.
//   - Arrow widths come from the model (widthOf); the brake's width from E; glyph counts in the blood from the
//     cortisol level and the drug dose; meter positions from the log of each level against its usual band.
//   - CRH starts in the hypothalamus and runs down the portal vessels on the front of the pituitary stalk to the anterior
//     lobe; ACTH leaves the anterior lobe; cortisol and aldosterone are made in the cortex and leave the gland by its
//     central vein, never from the medulla and never through the capsule.
//   - A tablet is drawn outside the blood, with an arrow into it (it is swallowed).
//   - Change steps draw the normal state as dashed ghosts above the art (class="ghost" data-ghost="normal"), each only
//     where the state now differs from it, so a dashed outline always means "this moved".
//   - Blue is kept for what changed. Each hormone keeps its own colour: CRH pale blue-grey, ACTH pink, cortisol amber,
//     aldosterone green.
import { P, f, mix, clamp, textWidth, leader, artGhost } from '/lab/kit/art/core.js';
import { flowArrow } from '/lab/kit/art/vessels.js';
import { brainBase, adrenalGland, bloodVessel, steroidAt, peptideAt, along, cross, tablet, meter } from './pictures.js';

const UI = P.ui;
const text = (x, y, s, cls = '', anchor = 'middle', extra = '') => `<text x="${f(x)}" y="${f(y)}" text-anchor="${anchor}" class="${cls}"${extra ? ' ' + extra : ''}>${s}</text>`;
const fade = a => `opacity="${f(clamp(a, 0, 1))}"`;
export const widthOf = rel => clamp(7 + 4.4 * Math.log2(Math.max(rel, 1e-3)), 2, 16);

// Unmoved: where a level sits. Moved: the way it went and where it ended ("↑ high", "↓ to usual", "↑ still low").
// A level that moved but never left its usual zone says so: "↑ a little". Every form fits the narrowest row.
export function moved(rel, from, band, words = ['high', 'low', 'usual']) {
  const [hiW, loW, usW] = words;
  const where = rel > band[1] ? 'hi' : rel < band[0] ? 'lo' : 'in', was = from > band[1] ? 'hi' : from < band[0] ? 'lo' : 'in';
  const lvl = { hi: hiW, lo: loW, in: usW }[where];
  const r = Math.log(Math.max(rel, 1e-6) / Math.max(from, 1e-6));
  if (Math.abs(r) < 0.068) return { word: lvl, short: lvl, cls: 'xs muted' };
  const up = r > 0, a = up ? '↑' : '↓';
  const end = where === 'in' ? (was === 'in' ? 'a little' : `to ${usW}`) : (up && where === 'lo') || (!up && where === 'hi') ? `still ${lvl}` : lvl;
  return { word: `${a} ${end}`, short: `${a} ${where === 'in' ? end : lvl}`, cls: 'xs b blue' };
}

/* ---------- Layout (picture units) ---------- */
export const AXIS_H = 420, CHAIN_H = 348;           // with and without the body's row below the blood
const BX = 25;                                       // the brake's vertical run
const VES = { x0: 8, x1: 286, y: 316, lumen: 24 };   // the blood
const MX0 = 300, MX1 = 475;                          // the blood tests column
const ROW_Y = [242, 286, 330];
const BODY = { y: 388, sugar: [8, 183], potassium: [300, 475] };
const GL = { x: 152, y: 200, s: 1.16 };              // the adrenal gland's ridge and scale
const HYP_Y = 75, PIT_Y = 137;                       // where the brake reaches the hypothalamus and the anterior lobe
// Arrow paths: ACTH from the anterior lobe's lower edge to the gland's ridge; aldosterone and cortisol from the gland's
// central vein down into the blood.
const PATH = { acth: 'M158 155 C158 172 156 182 154 197', ald: 'M163 262 C160 276 154 288 150 304', cortisol: 'M174 262 C178 276 184 288 189 304' };
// The dashed ghost of a flow at its normal width, above the live arrow; none where the width has not moved.
const flowGhost = (d, w, gw) => gw == null || Math.abs(gw - w) < 1.2 ? '' : flowArrow({ d, w: 0, ghostW: gw, head: { l: 11, w: 17 } }).svg;
function flowLive(key, d, w, col, phase) {
  return flowArrow({ d, w, col, phase, head: { l: 11, w: 17 }, attrs: `data-part="${key}" data-flow="${key}"` }).svg;
}
// The inhibition badge: a small panel disc with a minus, the standard sign for a brake.
const badge = (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="8.5" fill="${UI.white}" stroke="${UI.amber}" stroke-width="2"/><path d="M${f(x - 4)} ${f(y)} H${f(x + 4)}" stroke="${UI.amber}" stroke-width="2.4" stroke-linecap="round"/>`;
const bolt = (x, y) => `<path d="M${x + 4} ${y} L${x - 8} ${y + 20} L${x} ${y + 20} L${x - 5} ${y + 36} L${x + 11} ${y + 13} L${x + 3} ${y + 13} L${x + 9} ${y} Z" fill="${mix(UI.red, UI.white, 0.62)}" stroke="${UI.red}" stroke-width="1.6" stroke-linejoin="round"/>`;
// A red block sign: a ring with a bar, set on the cortex where the cortisol is made.
const blockSign = (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="9" fill="${UI.white}" fill-opacity=".75" stroke="${UI.red}" stroke-width="2.6"/><path d="M${f(x - 5.5)} ${f(y + 5.5)} L${f(x + 5.5)} ${f(y - 5.5)}" stroke="${UI.red}" stroke-width="2.6"/>`;

/* axis(v, o): the axis at state v (the settled model with ald). Options:
   show      which parts to draw (all by default)
   rows      the three blood tests in the column (ACTH, cortisol and aldosterone by default)
   ghost     the state drawn as dashed marks (normal), or null
   from      the state the step started from, for the words beside each level bar
   marks     { tumor, damage, pitfail, block, drugG, drugM, stress }: 0 to 1, how far each has appeared
   crhWord, acthWord, brakeWord: words naming what moved (or '')
   pitCause, cortexCause [words, alpha]: words beside the pituitary or the cortex
   note      one line along the bottom
   flowT     when set, glyphs flow along the chain, the brake and the blood (the phase of a loop)
   tests     box the ACTH and cortisol bars, and the body bars, as the key measures
   meterPos(key, rel) -> x in [0, 1] of the bar; bandOf(key) -> [lo, hi] (relative levels) */
export const ALL = ['hyp', 'crh', 'pit', 'acth', 'gland', 'out', 'blood', 'brake', 'meters', 'body'];
export function axis(v, o = {}) {
  const show = new Set(o.show || ALL), has = k => show.has(k), g = o.ghost, mk = o.marks || {}, from = o.from || v;
  const ph = o.flowT ?? 0, moving = o.flowT !== undefined;
  let back = '', s = '', ghosts = '', labels = '';
  // The base of the brain and the pituitary; on step 6 the brain is greyed (only the pituitary is the subject)
  const crhW = widthOf(v.crh);
  const brain = brainBase({ key: 'ax', dim: has('hyp') ? 0 : 1, tumor: mk.tumor || 0, fail: mk.pitfail || 0, crh: has('crh') ? { w: crhW, n: moving ? clamp(Math.round(3 * v.crh), 1, 7) : 0, phase: ph } : null });
  back += brain.svg;
  if (has('crh') && g) ghosts += flowGhost(brain.crhD, crhW, widthOf(g.crh));
  const word = (x, y, name, extra) => extra ? text(x + textWidth(name, 'xs b') + 8, y, extra, 'xs b blue', 'start') : '';
  if (has('hyp')) {
    labels += text(MX0, 34, 'hypothalamus', 'sm b', 'start') + leader([MX0 - 6, 28], [201, 88]);
    if (mk.stress > 0) labels += `<g data-part="stress" ${fade(mk.stress)}>${bolt(MX0 + 12, 44)}${text(MX0 + 32, 70, 'stress', 'sm b red', 'start')}</g>`;
  }
  if (has('crh')) labels += text(MX0, 116, 'CRH', 'xs b', 'start') + leader([MX0 - 6, 110], [175, 110]) + word(MX0, 116, 'CRH', o.crhWord);
  if (has('pit')) {
    // the lobe that makes ACTH is the front one: the line crosses the back lobe and ends on it
    labels += text(MX0, 146, 'front pituitary', 'sm b', 'start') + leader([MX0 - 6, 140], [166, 143], { elbow: false });
    if (o.pitCause) { const [words, al] = o.pitCause; labels += `<g ${fade(al)}>${text(MX0, 167, words, 'xs b red', 'start')}</g>`; }
  }
  // The adrenal gland: cortex all round, medulla inside, the central vein out at the hilum
  if (has('gland')) {
    const dmg = clamp(mk.damage || 0, 0, 1), gl = adrenalGland({ x: GL.x, y: GL.y, s: GL.s, key: 'axg', cortex: 1 - 0.5 * dmg, pale: dmg });
    s += gl.svg;
    if (dmg > 0) s += `<g data-part="damage" ${fade(Math.min(1, dmg * 1.6))}>${[gl.at.cortexL, gl.at.cortexTop, gl.at.cortexR].map(([x, y]) => cross(x, y + 1, 4.5, 2.6)).join('')}</g>`;
    if (mk.block > 0) s += `<g data-part="block" ${fade(mk.block)}>${[gl.at.cortexL, gl.at.cortexR].map(([x, y]) => blockSign(x, y - 1)).join('')}</g>`;
    labels += text(98, 224, 'adrenal', 'sm b', 'end') + text(98, 245, 'cortex', 'sm b', 'end') + leader([102, 239], [gl.at.cortexL[0] - 6 - 3 * (1 - dmg), gl.at.cortexL[1] + 7]);
    if (o.cortexCause) { const [a, al] = o.cortexCause; labels += `<g ${fade(al)}>${text(212, 232, a, 'xs b red', 'start')}</g>`; }
  }
  // The chain's arrows (model widths), with their ghosts above them
  const links = [];
  if (has('acth')) links.push(['acth', PATH.acth, widthOf(v.acth), 'acth', g && widthOf(g.acth)]);
  if (has('out')) {
    links.push(['aldo', PATH.ald, widthOf(v.ald), 'aldosterone', g && widthOf(g.ald)]);
    links.push(['cortisol', PATH.cortisol, widthOf(v.release ?? v.cortisol), 'cortisol', g && widthOf(g.cortisol)]);
  }
  for (const [k, d, w, col, gw] of links) { s += flowLive(k, d, w, col, moving ? ph : null); if (g) ghosts += flowGhost(d, w, gw); }
  if (moving && has('acth')) s += `<g data-part="acth">${along(PATH.acth, clamp(Math.round(2 * v.acth), 1, 6), ph, (x, y, a) => peptideAt('acth', x, y, 3.2, a))}</g>`;
  if (has('acth')) labels += text(174, 194, 'ACTH', 'xs b', 'start') + word(174, 194, 'ACTH', o.acthWord);
  if (has('out')) labels += `<g data-part="aldo">${text(140, 275, 'aldosterone', 'xs b green', 'end')}</g><g data-part="cortisol">${text(202, 286, 'cortisol', 'xs b amber', 'start')}</g>`;
  // The blood: red cells drifting, the cortisol made by the body, any drug, and a little aldosterone
  if (has('blood')) {
    const L = VES.x1 - VES.x0 - 24, x0 = VES.x0 + 12;
    const n = clamp(Math.round(9 * v.cortisol), 1, 24), nd = clamp(Math.round(5 * (v.p?.exoG || 0)), 0, 12), na = clamp(Math.round(3 * v.ald), 0, 6);
    const lane = (i, n0, off) => x0 + ((((i + 0.5) / n0 + off + ph * 0.25) % 1) + 1) % 1 * L;
    let cg = '', dg = '', ag = '';
    for (let i = 0; i < n; i++) cg += steroidAt('cortisol', lane(i, n, 0), VES.y - 8 + (i % 2) * 6, 0.44);
    for (let i = 0; i < nd; i++) dg += steroidAt('drug', lane(i, nd, 0), VES.y + 1 + (i % 2) * 6.5, 0.44);
    for (let i = 0; i < na; i++) ag += steroidAt('aldosterone', lane(i, na, 0.088), VES.y + 7, 0.44);
    s += `<g data-part="blood">${bloodVessel(`M${VES.x0} ${VES.y} L${VES.x1} ${VES.y}`, { lumen: VES.lumen, cells: 5, phase: ph * 0.5, part: '' })}${ag}</g><g data-part="cortisol">${cg}</g>${dg ? `<g data-part="tablet">${dg}</g>` : ''}`;
    labels += `<g data-part="blood">${text(40, 299, 'blood', 'xs b red', 'start')}</g>`;
    // a steroid tablet is swallowed: it is drawn below the blood, outside it, with an arrow up into it
    const taken = [['drugG', 'glucocorticoid'], ['drugM', 'mineralocorticoid']].filter(([key]) => mk[key] > 0), two = taken.length > 1;
    taken.forEach(([key, kind], i) => {
      const x = two ? 212 + 50 * i : 262;
      s += `<g data-part="tablet" ${fade(mk[key])}>${tablet(x, 364, { kind, key: `ax${key}` })}<path d="M${x} 353 V338 M${x - 5.5} 343 L${x} 336 L${x + 5.5} 343" fill="none" stroke="${UI.purple}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`
        + `${i ? '' : two ? text(237, 394, 'tablets', 'xs b purple') : text(238, 364, 'tablet', 'xs b purple', 'end')}</g>`;
    });
  }
  // The brake: the glucocorticoid in the blood (the body's own cortisol plus any drug) tells the hypothalamus and the
  // anterior pituitary to release less. A T-bar at each, with a minus sign on the line.
  if (has('brake')) {
    const w = clamp(2 + 3 * v.E, 2, 10), r = 14, run = `M${BX} ${VES.y - 14} V${HYP_Y + r} Q${BX} ${HYP_Y} ${BX + r} ${HYP_Y} H146 M${BX} ${PIT_Y + r} Q${BX} ${PIT_Y} ${BX + r} ${PIT_Y} H132`;
    const gw = g ? clamp(2 + 3 * g.E, 2, 10) : w;
    if (Math.abs(gw - w) > 0.8) ghosts += artGhost(`M${f(BX - gw / 2)} ${VES.y - 16} V${HYP_Y + r} M${f(BX + gw / 2)} ${VES.y - 16} V${PIT_Y + r} M${BX + r} ${f(HYP_Y - gw / 2)} H104 M${BX + r} ${f(HYP_Y + gw / 2)} H104 M${BX + r} ${f(PIT_Y - gw / 2)} H100 M${BX + r} ${f(PIT_Y + gw / 2)} H100`);
    let b = `<path d="${run}" fill="none" stroke="${UI.panel}" stroke-opacity=".8" stroke-width="${f(w + 3)}" stroke-linejoin="round"/><path d="${run}" fill="none" stroke="${UI.amber}" stroke-width="${f(w)}" stroke-linejoin="round"/><path d="M147 ${HYP_Y - 11} v22 M134 ${PIT_Y - 11} v22" stroke="${UI.amber}" stroke-width="4.5" stroke-linecap="round"/>`;
    b += badge(118, HYP_Y) + badge(112, PIT_Y);
    if (moving) b += along(`M${BX} ${VES.y - 18} V${HYP_Y + 10}`, clamp(Math.round(4 * v.E), 1, 8), ph, (x, y, a) => steroidAt('cortisol', x, y, 0.4, a));
    s += `<g data-part="brake" data-flow="brake" data-w="${f(w)}">${b}</g>`;
    labels += `<g data-part="brake">${text(40, 174, 'brake', 'xs b amber', 'start')}${o.brakeWord ? text(40, 194, o.brakeWord, 'xs b blue', 'start') : ''}</g>`;
  }
  // The blood tests
  const pos = (key, x0, x1) => r => x0 + 6 + o.meterPos(key, r) * (x1 - x0 - 12);
  const band = (key, x0, x1) => o.bandOf(key).map(pos(key, x0, x1));
  const m = (key, x0, x1, y, name, nameCls, col, part) => {
    const w = moved(v[key], from[key], o.bandOf(key));
    return meter({ key, x0, x1, y, rel: v[key], pos: pos(key, x0, x1), band: band(key, x0, x1), ghost: g ? pos(key, x0, x1)(g[key]) : null, name, nameCls, word: w.word, short: w.short, wordCls: w.cls, col, part: part || key });
  };
  const NAMES = { acth: ['ACTH', 'xs b', 'acth'], cortisol: ['cortisol', 'xs b amber', 'cortisol'], ald: ['aldosterone', 'xs b green', 'aldosterone'], glucose: ['blood sugar', 'xs b', 'glucose', 'sugar'] };
  if (has('meters')) {
    labels += text(MX0, 206, 'blood tests', 'xs b muted', 'start');
    (o.rows || ['acth', 'cortisol', 'ald']).forEach((k, i) => { const [name, cls, col, part] = NAMES[k]; labels += m(k, MX0, MX1, ROW_Y[i], name, cls, col, part); });
    if (o.tests) labels += `<g data-part="tests"><rect x="${MX0 - 9}" y="${ROW_Y[0] - 31}" width="${MX1 - MX0 + 13}" height="${ROW_Y[1] - ROW_Y[0] + 45}" rx="6" fill="none" stroke="${UI.blue}" stroke-width="2.5"/></g>`;
  }
  // The body: blood sugar (from cortisol) and potassium (from aldosterone)
  if (has('body')) {
    labels += `<g data-part="effects sugar">${m('glucose', BODY.sugar[0], BODY.sugar[1], BODY.y, 'blood sugar', 'xs b', 'glucose', 'glucose')}</g>`;
    labels += `<g data-part="effects potassium">${m('potassium', BODY.potassium[0], BODY.potassium[1], BODY.y, 'potassium', 'xs b', 'k', 'potassium')}</g>`;
    if (o.tests) labels += `<path d="M3 398 V406 H477 V398" fill="none" stroke="${UI.blue}" stroke-width="2.5" stroke-linejoin="round"/>`;
  }
  if (o.note) labels += text(8, 414, o.note, 'xs b blue', 'start');
  return back + s + (g ? `<g class="ghost" data-ghost="normal">${ghosts}</g>` : '') + labels;
}
