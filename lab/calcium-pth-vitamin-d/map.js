// Lesson 23: the body map. One picture, the same in every use (the loop, Explore freely, Clinical values): the thyroid seen
// from behind with its four parathyroid glands at the top, the blood as one vessel across the middle with its calcium gauge,
// and bone, kidney and small intestine below, each joined to the blood by its own vessel. Hormones leave a gland into the
// blood and reach their target through it; calcium comes back the same way.
//
// Expected behaviour:
//   - mapPicture(state, label) is a pure function. state.f holds the traffic on each road (1 is usual): it sets how many
//     tokens ride there and how wide the lane under them is drawn. state.ca sets the gauge and the calcium in the blood,
//     state.po4 the phosphate, state.gland and state.kidney the organs' health, state.brake the red bar on the glands.
//   - mapOf(solved) turns the small model's answer into a state, with a word in blue for each thing that moved.
//   - Parts are leaves: no data-part inside another. No group that is scaled holds text.
import { P, f, pt, mix, smooth, tube, cutFace, offsetPath, samplePath, volumeGradient, cutGradient, rim, clamp, lerp, D2, SW, leader, inhibit } from '/lab/kit/art/core.js';
import { kidneySection } from '/lab/kit/art/kidney.js';
import { rbcMark } from '/lab/kit/art/blood.js';
import { svg, text } from '/lab/kit/draw.js';
import { ca, po4, pth, vitD, part, neck } from './pictures.js';
import { USUAL } from './model.js';

const frac = x => x - Math.floor(x), seed = i => frac(Math.sin(i * 127.1 + 311.7) * 43758.5453);
const BAND = { x0: 8, x1: 374, y: 170, w: 48, lumen: 36 };
const BT = BAND.y - BAND.lumen / 2, BB = BAND.y + BAND.lumen / 2; // lumen top and bottom
const GAUGE = { x: 448, y: 156, w: 18, h: 78 };
// Bone: a long bone cut lengthwise, standing at the lower left.
const BONE_X = 54;
const BONE_PROFILE = [[232, 17], [236, 25], [246, 30], [258, 29], [270, 22], [284, 15.5], [300, 14], [330, 13.5], [356, 14], [370, 16.5], [384, 25], [396, 31], [405, 29], [410, 21], [412, 11]];
const boneOutline = (() => {
  const L = BONE_PROFILE.map(([y, r]) => [BONE_X - r, y]), R = BONE_PROFILE.map(([y, r]) => [BONE_X + r * 1.04, y]).reverse();
  return smooth([[BONE_X + 1, 230.5], ...L.slice(1, -1), [BONE_X, 413.5], ...R.slice(1, -1)], { closed: true });
})();
const BONE_VESSEL = 'M100 192 C100 236 88 268 70 300';

// Kidney: the library's coronal section of the right kidney (hilum toward the viewer's right).
const KID = { x: 274, y: 312, s: 0.6 };
const kidAt = kidneySection({ ...KID, side: 'right' }).at;
const KA_END = kidAt['renal-artery'], KV_END = kidAt['renal-vein'], URE = kidAt.ureter;
const K_ART = `M312 192 C312 232 ${f(KA_END[0] + 18)} ${f(KA_END[1] - 6)} ${pt(KA_END)}`;
const K_VEIN = `M${pt(KV_END)} C${f(KV_END[0] + 24)} ${f(KV_END[1] - 2)} 330 236 330 192`;
// the ureter, redrawn a little wider over the library's own so the urine lanes fit: from the pelvis exit
// (native [97, 124], mapped by KID) down past the box edge
const kmap = ([u, v]) => [KID.x + (u - 94) * KID.s, KID.y + (v - 104) * KID.s];
const URETER = smooth([kmap([97, 123]), kmap([106, 131]), kmap([113, 148]), kmap([114, 176]), kmap([113, 214]), [kmap([113, 214])[0], 416]]);

// Small intestine: serpentine loops on a mesentery, fed by a vessel from the blood.
const GUT = 'M468 304 C432 296 392 296 376 304 C354 314 358 334 382 338 C410 342 440 334 455 344 C472 356 468 376 446 380 C418 386 396 380 380 386';
const GUT_VESSEL = 'M352 192 C352 232 350 268 358 300';
const MESENTERY = smooth([[356, 296], [392, 306], [444, 314], [452, 346], [436, 372], [392, 374], [372, 382], [362, 360], [360, 330], [358, 306]], { closed: true });

// The roads: where each kind of token runs. lane is the stretch drawn as a stroke inside a vessel.
const HY = BAND.y - 7, CY = BAND.y + 6, VX = [204, 276];
const laneD = (d, off) => off ? offsetPath(d, off, 32) : d;
const ROADS = {
  pthBone: { kind: 'pth', pts: [[VX[0], 128], [VX[0], HY], [120, HY], [110, 196], ...samplePath(BONE_VESSEL, 8).slice(1), [80, 312]], lane: [BONE_VESSEL, -4] },
  pthKidney: { kind: 'pth', pts: [[VX[1], 128], [VX[1], HY], [312, HY], ...samplePath(K_ART, 8), [KA_END[0] - 18, KA_END[1]]], lane: [K_ART, -3] },
  caBone: { kind: 'ca', pts: [[84, 312], ...samplePath(BONE_VESSEL, 8).reverse(), [118, CY], [150, CY]], lane: [BONE_VESSEL, 4.5] },
  caKidney: { kind: 'ca', pts: [[KV_END[0] - 14, KV_END[1]], ...samplePath(K_VEIN, 8), [330, CY], [262, CY]], lane: [K_VEIN, 3.5] },
  caUrine: { kind: 'ca', pts: samplePath(URETER, 10), lane: [URETER, -1.6] },
  phUrine: { kind: 'po4', pts: samplePath(URETER, 10), lane: [URETER, 1.6] },
  calcitriol: { kind: 'ctr', pts: [[KV_END[0] - 10, KV_END[1]], ...samplePath(K_VEIN, 8), [330, HY], [352, HY], ...samplePath(GUT_VESSEL, 6), [392, 318], [418, 340]], lane: [K_VEIN, -3.5] },
  caGut: { kind: 'ca', pts: [[414, 342], [388, 316], ...samplePath(GUT_VESSEL, 6).reverse(), [352, CY], [236, CY + 3]], lane: [GUT_VESSEL, 4] },
  diet: { kind: 'ca', pts: [[476, 305], ...samplePath(GUT, 30).slice(0, 12)] },
};
for (const r of Object.values(ROADS)) { let s = 0; r.cum = r.pts.map((p, i) => i ? (s += Math.hypot(p[0] - r.pts[i - 1][0], p[1] - r.pts[i - 1][1])) : 0); r.len = s; }
function along({ pts, cum, len }, u) { const L = u * len; let i = 1; while (i < cum.length - 1 && cum[i] < L) i++; const k = (L - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return [lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k)]; }
const TOKEN = { ca: (x, y, op) => ca(x, y, 0.92, op), po4: (x, y, op) => po4(x, y, 0.92, op), pth: (x, y, op) => pth(x, y, 0.92, op), ctr: (x, y, op) => vitD(x, y, 0.92, 2, op) };
const COL = { ca: P.ca, po4: P.po4, pth: P.pth, ctr: P.calcitriol }, NAME = { ca: 'calcium', po4: 'phosphate', pth: 'pth', ctr: 'calcitriol' };
function bandSVG() {
  const d = `M${BAND.x0} ${BAND.y} L${BAND.x1} ${BAND.y}`;
  const t = tube(d, { wall: 'artery', lumen: 'plasma', w: BAND.w, lumenW: BAND.lumen, cut: 'both', highlight: false });
  // the wall in two layers: media under a thin pale intima at the lumen edge
  const edge = y => `<path d="M${BAND.x0 + 6} ${y} L${BAND.x1 - 6} ${y}" stroke="${P.intima.line}" stroke-opacity=".7" stroke-width="${SW.internal}"/>`;
  return `<g data-part="blood">${t.svg}${edge(BT)}${edge(BB)}<path d="M${BAND.x0 + 8} ${BAND.y - BAND.w / 2 + 3} L${BAND.x1 - 8} ${BAND.y - BAND.w / 2 + 3}" stroke="${P.ui.white}" stroke-opacity=".45" stroke-width="2"/></g>`;
}

function boneSVG(st, pre) {
  const thin = st.thin || 0, gid = `ax-${pre}bone`, cid = `ax-${pre}bonecut`;
  const box = [38, 230, 66, 184];
  let s = `<defs>${volumeGradient(gid, 'boneCortical', box)}${cutGradient(cid, [BONE_X, 320], 60, P.boneCortical.base, P.boneCortical.lo)}</defs>`;
  s += rim(boneOutline, 'boneCortical', gid, { w: 2.4 }) + `<path d="${boneOutline}" fill="url(#${cid})"/>`;
  // spongy (trabecular) bone in both ends: red marrow in the spaces of a lattice
  const spongy = (y0, y1, rr) => smooth([[BONE_X - rr(y0), y0], ...[0.25, 0.5, 0.75].map(k => { const y = lerp(y0, y1, k); return [BONE_X - rr(y), y]; }), [BONE_X, y1 + 4], ...[0.75, 0.5, 0.25].map(k => { const y = lerp(y0, y1, k); return [BONE_X + rr(y), y]; }), [BONE_X + rr(y0), y0], [BONE_X, y0 - 4]], { closed: true });
  const prof = y => { const p = BONE_PROFILE; for (let i = 1; i < p.length; i++) if (p[i][0] >= y) { const k = (y - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); return lerp(p[i - 1][1], p[i][1], k); } return 12; };
  const top = spongy(242, 292, y => prof(y) - 4), bot = spongy(402, 352, y => prof(y) - 4);
  // each end: red marrow filling the spaces of a lattice of thin bony plates (trabeculae); when the stores
  // are drawn out (thin) the plates thin and some break, so the spaces widen
  const sid = `ax-${pre}spongy`;
  s += `<clipPath id="${sid}"><path d="${top}"/><path d="${bot}"/></clipPath>`;
  s += `<path d="${top}" fill="${P.marrow.hi}"/><path d="${bot}" fill="${P.marrow.hi}"/>`;
  let net = '';
  for (const [y0, y1] of [[236, 296], [350, 410]]) {
    const rows = 6, cols = 7, node = [];
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
      const i = node.length;
      node.push([BONE_X - 33 + c * 66 / cols + (seed(i + y0) - 0.5) * 6, y0 + r * (y1 - y0) / rows + (seed(i + y0 + 90) - 0.5) * 5]);
    }
    const at = (r, c) => node[r * (cols + 1) + c];
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
      const i = r * (cols + 1) + c, gone = thin * 0.3 > seed(i * 3 + y0);
      if (c < cols && !gone) net += `M${pt(at(r, c))} L${pt(at(r, c + 1))} `;
      if (r < rows && !(thin * 0.3 > seed(i * 7 + y0 + 5))) net += `M${pt(at(r, c))} L${pt(at(r + 1, c + (r + c) % 2))} `;
    }
  }
  const tw = 2.6 - 1.1 * thin;
  s += `<g clip-path="url(#${sid})" fill="none" stroke-linecap="round"><path d="${net}" stroke="${P.boneTrabecular.line}" stroke-opacity=".45" stroke-width="${f(tw + 1.3)}"/><path d="${net}" stroke="${P.boneTrabecular.base}" stroke-width="${f(tw)}"/></g>`;
  // medullary cavity: yellow (fatty) marrow; the cortex around it thins with thin
  const cw = 8.5 + 4 * thin, cav = d => smooth([[BONE_X - cw + 2, 288], [BONE_X - cw, 310], [BONE_X - cw, 340], [BONE_X - cw + 2, 360], [BONE_X, 368], [BONE_X + cw - 1, 360], [BONE_X + cw + 1, 340], [BONE_X + cw + 1, 310], [BONE_X + cw - 1, 288], [BONE_X, 280]], { closed: true });
  s += `<path d="${cav()}" fill="${P.lipid.base}" stroke="${P.lipid.line}" stroke-opacity=".5" stroke-width="${SW.internal}"/>`;
  // lamellar lines in the cortex (detail)
  s += `<path class="${D2}" d="M${BONE_X - 13.5} 290 L${BONE_X - 13.5} 358 M${BONE_X + 14} 290 L${BONE_X + 14} 358" stroke="${P.boneCortical.lo}" stroke-width="${SW.detail}" stroke-opacity=".8"/>`;
  // articular cartilage caps
  s += `<path d="${smooth([[BONE_X - 24, 240], [BONE_X - 12, 232.5], [BONE_X + 4, 231.5], [BONE_X + 20, 236], [BONE_X + 28, 244]])}" fill="none" stroke="${P.cartilage.base}" stroke-width="3.5" stroke-linecap="round"/>`
    + `<path d="${smooth([[BONE_X - 30, 404], [BONE_X - 12, 411], [BONE_X + 12, 411], [BONE_X + 30, 405]])}" fill="none" stroke="${P.cartilage.base}" stroke-width="3.5" stroke-linecap="round"/>`;
  s += `<path d="${boneOutline}" fill="none" stroke="${P.boneCortical.line}" stroke-width="${SW.outline}"/>`;
  return part('bone', s);
}
function connectorsSVG() {
  const v = d => tube(d, { wall: 'artery', lumen: 'plasma', w: 20, lumenW: 15, highlight: false }).svg;
  const vein = d => tube(d, { wall: 'vein', lumen: 'plasma', w: 20, lumenW: 15, highlight: false }).svg;
  return `<g data-part="vessels">${v(BONE_VESSEL)}${v(K_ART)}${vein(K_VEIN)}${v(GUT_VESSEL)}</g>`;
}

function gutSVG() {
  const M = P.muscularis;
  let s = `<path d="${MESENTERY}" fill="${mix(P.adventitia.hi, P.ui.panel, 0.2)}" stroke="${P.adventitia.line}" stroke-opacity=".6" stroke-width="${SW.internal}"/>`;
  // mesenteric vessels fanning to the loops (detail)
  s += `<path class="${D2}" d="M358 300 Q384 312 410 314 M358 302 Q366 330 414 340 M358 304 Q360 352 430 370" fill="none" stroke="${P.oxy.lo}" stroke-opacity=".45" stroke-width="${SW.detail}"/>`;
  s += `<path d="${GUT}" fill="none" stroke="${M.line}" stroke-width="25" stroke-linecap="butt" stroke-linejoin="round"/>`
    + `<path d="${GUT}" fill="none" stroke="${M.base}" stroke-width="21.5" stroke-linecap="butt" stroke-linejoin="round"/>`
    + `<path d="${offsetPath(GUT, 5.5, 90)}" fill="none" stroke="${M.lo}" stroke-opacity=".55" stroke-width="5" stroke-linejoin="round"/>`
    + `<path d="${offsetPath(GUT, -5, 90)}" fill="none" stroke="${M.hi}" stroke-width="4" stroke-linejoin="round"/>`
    + `<path d="${offsetPath(GUT, -6.5, 90)}" fill="none" stroke="${P.ui.white}" stroke-opacity=".35" stroke-width="1.8" stroke-linejoin="round"/>`;
  // circular folds seen through the wall (detail)
  const q = samplePath(GUT, 44);
  let folds = '';
  for (let i = 2; i < q.length - 1; i += 2) { const [x, y] = q[i], [x2, y2] = q[i + 1], a = Math.atan2(y2 - y, x2 - x) + Math.PI / 2; folds += `M${f(x + 8 * Math.cos(a))} ${f(y + 8 * Math.sin(a))} L${f(x - 8 * Math.cos(a))} ${f(y - 8 * Math.sin(a))} `; }
  s += `<path class="${D2}" d="${folds}" stroke="${M.lo}" stroke-opacity=".35" stroke-width="${SW.detail}"/>`;
  // cut ends: the food end (top right) and the onward end (bottom)
  s += cutFace(468, 304, 4, 12, { wall: M, lumen: { base: P.mucosa.base, lo: P.mucosa.lo, cut: P.space.gutLumen } }).svg
    + cutFace(380, 386, 4, 12, { wall: M, lumen: { base: P.mucosa.base, lo: P.mucosa.lo, cut: P.space.gutLumen } }).svg;
  return part('gut', s);
}

function ureterSVG() {
  return part('ureter', `<path d="${URETER}" fill="none" stroke="${P.pelvis.line}" stroke-width="9.5"/><path d="${URETER}" fill="none" stroke="${P.pelvis.base}" stroke-width="7"/><path d="${URETER}" fill="none" stroke="${P.space.filtrate}" stroke-width="3.6"/>`);
}


// The calcium gauge: three equal zones, healthy in the middle (a third either side of usual), and a blue pointer.
function gauge(st, id) {
  const { x, y, w, h } = GAUGE, z = h / 3, r = w / 2, d = `M${x} ${y + r} a${r} ${r} 0 0 1 ${w} 0 L${x + w} ${y + h - r} a${r} ${r} 0 0 1 ${-w} 0 Z`, ly = y + h / 2 - clamp(st.ca, -0.97, 0.97) * h / 2, grey = mix(P.ui.rule, P.ui.panel, 0.45);
  const names = [['high', 0.5, 'xs muted'], ...(st.banded === false ? [] : [['healthy', 1.5, 'xs green']]), ['low', 2.5, 'xs muted']];
  return part('gauge', `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${grey}"/>${st.banded === false ? '' : `<rect x="${x}" y="${f(y + z)}" width="${w}" height="${f(z)}" fill="${mix(P.ui.green, P.ui.panel, 0.7)}"/>`}<rect x="${x}" y="${f(ly)}" width="${w}" height="${f(y + h - ly)}" fill="${P.ca.base}" fill-opacity=".5"/></g><path d="${d}" fill="none" stroke="${P.ui.muted}" stroke-width="1.5"/><path d="M${x + w + 11} ${f(ly - 6)} L${x + w + 3} ${f(ly)} L${x + w + 11} ${f(ly + 6)}" fill="none" stroke="${P.ui.blue}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`)
    + names.map(([s, k, c]) => text(x - 6, y + z * k + 6, s, c, 'end')).join('');
}
// What is dissolved in the blood: calcium with the gauge, phosphate with its own level, a few red cells.
function pool(st) {
  const x0 = 74, x1 = 368, sp = x1 - x0, seat = (i, o, k) => [x0 + frac(seed(i + o) + st.clock * (0.012 + seed(i + o + 40) * 0.02)) * sp, BT + 7 + seed(i + o + 80) * (BAND.lumen - 14) + 2 * Math.sin(st.clock * k + i)], edge = x => Math.min(1, (x - x0) / 12, (x1 - x) / 12);
  let s = '', c = '', p = '';
  for (let i = 0; i < 5; i++) s += rbcMark(x0 + frac(seed(i + 400) + st.clock * 0.03) * sp, BT + 6 + seed(i + 420) * (BAND.lumen - 12), { rx: 5.5, angle: seed(i + 430) * 60 - 30, opacity: 0.4 });
  for (let i = 0; i < 17; i++) { const [x, y] = seat(i, 0, 1.4); c += TOKEN.ca(x, y, clamp(9 + 8 * st.ca - i, 0, 1) * edge(x)); }
  for (let i = 0; i < 12; i++) { const [x, y] = seat(i, 200, 1.2); p += TOKEN.po4(x, y, clamp((st.po4 - 0.4) * 5.5 - i, 0, 1) * edge(x)); }
  return part('red-cells', s) + part('calcium', c) + part('phosphate', p);
}
const SPOT = { pt: [330, 96, 'start'], blood: [472, 252, 'end'], bone: [112, 268, 'start'], kidney: [240, 350, 'end'], gut: [470, 412, 'end'], po4: [472, 274, 'end'] };

export function mapPicture(st, label) {
  st = { ca: 0, po4: 1, f: {}, brake: 0, clock: 0, key: 'map', words: [], gland: 'healthy', kidney: 1, thin: 0, ...st };
  const { key } = st, sick = 1 - st.kidney, K = kidneySection({ ...KID, side: 'right', shrink: 0.62 * sick, scar: 0.85 * sick, key: `${key}k` });
  const N = neck({ x: 240 - 240 * 0.98, y: 0, s: 0.98, key: `${key}n`, out: 0, size: st.gland === 'gone' ? [0, 0, 0, 0] : st.gland === 'runs' ? [1, 1, 1, 2] : [1, 1, 1, 1], ghost: st.gland === 'gone' ? 1 : 0, lit: st.gland === 'runs' ? [3] : [] });
  let lanes = '', tokens = '';
  Object.entries(ROADS).forEach(([k, r], n) => {
    const rate = Math.max(0, st.f[k] || 0);
    if (rate < 0.05) return;
    if (r.lane) lanes += `<path d="${laneD(...r.lane)}" fill="none" stroke="${COL[r.kind].base}" stroke-width="${f((1.2 + 1.9 * Math.min(rate, 2.2)) * 0.62)}" stroke-linecap="round" opacity="${f(Math.min(0.9, rate))}"/>`;
    const many = Math.min(6, 0.4 + 2.2 * rate), all = Math.ceil(many); let g = '';
    for (let j = 0; j < all; j++) { const u = frac(st.clock * 0.24 + j / all + n * 0.137), [x, y] = along(r, u); g += TOKEN[r.kind](x, y, clamp(many - j, 0, 1) * Math.min(1, u * 8, (1 - u) * 8)); }
    tokens += part(NAME[r.kind], g);
  });
  const b = connectorsSVG() + ureterSVG() + part('kidney', K.svg.replace(/ data-part="[^"]*"/g, ''))
    + (sick > 0.05 ? `<path d="${kidneySection({ ...KID, side: 'right', key: `${key}g` }).outline({ shrink: 0, scar: 0 })}" fill="none" stroke="${P.ui.muted}" stroke-width="1.8" stroke-dasharray="5 4"/>` : '')
    + boneSVG(st, key) + gutSVG() + N.svg + bandSVG() + lanes + pool(st) + tokens + gauge(st, `ax-${key}-gauge`)
    + (st.brake > 0.03 ? part('brake', `<g opacity="${f(st.brake)}">${inhibit('M456 148 C440 100 366 100 318 106', { w: 3.2, bar: 18 })}</g>`) : '')
    + text(16, 176, 'blood', 'sm b', 'start') + text(150, 40, 'thyroid', 'xs b', 'end') + text(150, 60, 'from behind', 'xs muted', 'end') + text(150, 96, 'parathyroid', 'xs b', 'end') + text(150, 116, 'glands', 'xs b', 'end') + leader([155, 98], [N.at.gland[2][0] - 9, N.at.gland[2][1]], { elbow: false })
    + text(94, 410, 'bone', 'sm b', 'start') + text(262, 410, 'kidney', 'sm b', 'end') + (st.words.some(w => w[0] === 'gut') ? '' : text(470, 412, 'small intestine', 'xs b', 'end')) + (st.words.some(w => w[0] === 'blood') ? '' : text(472, 252, 'calcium', 'xs b', 'end'))
    + st.words.map(([at, s, cls]) => text(SPOT[at][0], SPOT[at][1], s, `xs b ${cls}`, SPOT[at][2])).join('');
  return svg(label, b, { h: 420 });
}

// From the small model's answer to a picture, with its words and its label.
export function mapOf(r, { key = 'live', banded = true, clock = 2.3 } = {}) {
  const w = [], way = (x, hi, lo) => x > hi ? 'up' : x < lo ? 'down' : '', put = (at, name, d) => d && w.push([at, `${d === 'up' ? '↑' : '↓'} ${name}`, 'blue']);
  const caWay = way(r.ca, 1 / 3, -1 / 3), pthWay = way(r.pth, 1.15, 0.85), ctrWay = way(r.ctr, 1.15, 0.85), poWay = way(r.po4, 1.12, 0.88), gutWay = way(r.f.caGut, 1.15, 0.85), boneWay = way(r.f.caBone, 1.15, 0.85);
  put('pt', 'PTH', pthWay); put('blood', 'calcium', caWay); put('bone', 'calcium out', boneWay); put('kidney', 'calcitriol', ctrWay); put('gut', 'taken in', gutWay);
  put('po4', 'phosphate', poWay);
  const say = (d, a, b, c) => d === 'up' ? a : d === 'down' ? b : c;
  return mapPicture({ ca: r.ca, po4: r.po4, f: r.f, clock, key, banded, gland: r.gland, kidney: r.kidney, thin: boneWay === 'up' ? 0.5 : 0, words: w },
    `The body map as it stands: blood calcium is ${say(caWay, 'above', 'below', 'inside')} its healthy band, PTH is ${say(pthWay, 'high', 'low', 'at its usual level')}, calcitriol from the kidney is ${say(ctrWay, 'high', 'low', 'usual')}, phosphate in the blood is ${say(poWay, 'high', 'low', 'usual')}${r.gland === 'gone' ? ', and the parathyroid glands are missing' : r.gland === 'runs' ? ', and one parathyroid gland is swollen' : ''}${r.kidney < USUAL.kidney ? ', and the kidney is shrunken' : ''}.`);
}
