// Lesson 15's concept pictures, steps 1 to 5, drawn from the shared art library (lab/kit/art/) and this
// lesson's pictures.js. Each is a pure function of t (and of the levels the lesson passes in).
//
// Expected behaviour:
//   - glands (still): the head and trunk from the front with both kidneys (hila to the midline, the right one lower)
//     and both adrenals; a lens opens on the right gland, cut open on its kidney's upper pole: a golden cortex wrapped
//     all the way round a thin red-brown medulla.
//   - cortisol (loop): one cortex cell; cholesterol leaves a lipid droplet, passes a mitochondrion and comes out as
//     cortisol, which crosses the membrane into the blood and drifts away.
//   - fuel (once): cortisol arrives at the liver in the blood; muscle protein runs to the liver; new glucose
//     leaves the liver into the blood; the blood sugar bar follows. Counts follow the cortisol level E.
//   - inflam (once): skin and its capillary in section; the swelling, redness and immune cells follow the
//     model's inflammation (more cortisol, calmer), over a dashed ghost of the usual swelling drawn from the same
//     function and origin, so they coincide when cortisol is usual.
//   - aldo (loop): the adrenal sends aldosterone to the kidney; in the tubule cells it acts on, sodium is kept
//     (urine side to blood) and potassium passed out (blood to urine side), on fixed lanes.
import { P, f, mix, clamp, lerp, textWidth, leader, magnifier, artGhost, uid } from '/lab/kit/art/core.js';
import { flowArrow } from '/lab/kit/art/vessels.js';
import { tubuleCellRow, kidneySection } from '/lab/kit/art/kidney.js';
import { ion } from '/lab/kit/art/molecules.js';
import { bodyBack, bloodVessel, mouth, adrenalGland, kidneyPole, cortexCell, CELL, liver, muscleBundle, skinSection, skinSurface, SWELL, neutrophil,
  steroidAt, glucoseAt, along, meter } from './pictures.js';

const UI = P.ui;
const text = (x, y, s, cls = '', anchor = 'middle', extra = '') => `<text x="${f(x)}" y="${f(y)}" text-anchor="${anchor}" class="${cls}"${extra ? ' ' + extra : ''}>${s}</text>`;
const frac = x => ((x % 1) + 1) % 1;
const strip = svg => svg.replace(/data-part="[^"]*"/g, '');
// A point at fraction u along a polyline (by length).
function walk(pts, u) {
  const seg = []; let L = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); L += l; }
  let d = clamp(u, 0, 1) * L;
  for (let i = 0; i < seg.length; i++) { if (d <= seg[i] || i === seg.length - 1) { const k = seg[i] ? Math.min(1, d / seg[i]) : 0; return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]; } d -= seg[i]; }
  return pts[pts.length - 1];
}

/* ---------- Step 1: the glands ---------- */
export const GLANDS_H = 366;
export function glandsPicture() {
  const T = bodyBack({ x: 402, y: 40, s: 0.42, key: 's1t' });
  // the lens: the right gland (the reader's left) cut open, on its kidney's upper pole
  const L = { x: 218, y: 222, r: 108 }, g = adrenalGland({ x: 218, y: 132, s: 2.25, key: 's1g', parts: { adrenal: '' } });
  const body = kidneyPole({ x: 218, y: 216, w: 206, h: 150, key: 's1p' }) + g.svg;
  const lens = magnifier({ from: { x: T.at.rightAdrenal[0], y: T.at.rightAdrenal[1], r: 9 }, to: L, body, id: uid('hpa-lens', 's1') });
  let b = text(8, 24, 'adrenal gland: one on each kidney', 'sm b', 'start') + T.svg + lens.svg;
  b += `<g data-part="cortex">${text(98, 134, 'cortex', 'sm b', 'end')}${text(98, 155, 'outer layer', 'xs muted', 'end')}${leader([104, 128], [g.at.cortexL[0] - 4, g.at.cortexL[1] - 10])}</g>`;
  b += `<g data-part="medulla">${text(98, 208, 'medulla', 'sm b', 'end')}${text(98, 229, 'inner core', 'xs muted', 'end')}${leader([104, 202], g.at.medulla)}</g>`;
  b += text(98, 300, 'kidney', 'sm b', 'end') + leader([104, 294], [150, 282]);
  return b;
}

/* ---------- Step 2: a cortex cell makes cortisol ---------- */
export const CORTISOL_H = 334;
const CAP_Y = 244;
export function cortisolPicture(t) {
  const cell = cortexCell({ key: 's2c' });
  let b = `<g data-part="cortex adrenal">${cell.svg}</g>` + bloodVessel(`M6 ${CAP_Y} L474 ${CAP_Y}`, { kind: 'capillary', lumen: 32, phase: t });
  // three molecules on their way: droplet, mitochondrion (cholesterol becomes cortisol), out through the membrane,
  // into the blood, away to the right
  const routes = [[0, 0, 140], [3, 2, 196], [5, 1, 250]], z = 0.62;
  let chol = '', cort = '';
  routes.forEach(([di, mi, xOut], i) => {
    const u = frac(t + i / 3), [dx, dy] = CELL.droplets[di], [mx, my] = CELL.mito[mi];
    const out = [xOut, 204], inV = [xOut + 14, CAP_Y], end = [470, CAP_Y];
    if (u < 0.34) { const [x, y] = walk([[dx, dy], [mx, my - 18]], u / 0.34); chol += `<g opacity="${f(Math.min(1, u * 12))}">${steroidAt('cholesterol', x, y, z)}</g>`; }
    else if (u < 0.4) { const k = (u - 0.34) / 0.06; chol += `<g opacity="${f(1 - k)}">${steroidAt('cholesterol', mx, my - 18, z)}</g>`; cort += `<g opacity="${f(k)}">${steroidAt('cortisol', mx, my - 18, z)}</g>`; }
    else { const [x, y] = walk([[mx, my - 18], out, inV, end], (u - 0.4) / 0.6); cort += `<g opacity="${f(Math.min(1, (1 - u) * 10))}">${steroidAt('cortisol', x, y, z)}</g>`; }
  });
  // cortisol already in the blood, drifting right
  for (let i = 0; i < 6; i++) { const u = frac(t * 0.5 + i / 6), x = lerp(20, 466, u); cort += `<g opacity="${f(Math.min(1, u * 8, (1 - u) * 8))}">${steroidAt('cortisol', x, CAP_Y + (i % 2 ? 8 : -8), 0.56)}</g>`; }
  b += `<g data-part="cholesterol">${cell.drops}${chol}</g><g data-part="cortisol">${cort}</g>`;
  b += `<g data-part="cortex adrenal">${text(328, 40, 'a cortex cell', 'sm b', 'start')}${leader([322, 34], [298, 52])}</g>`;
  b += `<g data-part="cholesterol">${text(328, 104, 'cholesterol', 'sm b', 'start')}${text(328, 125, 'a fatty substance', 'xs muted', 'start')}${leader([322, 98], [CELL.droplets[5][0], CELL.droplets[5][1]])}</g>`;
  b += `<g data-part="blood">${text(8, 290, 'blood', 'sm b red', 'start')}</g><g data-part="cortisol">${text(474, 290, 'cortisol, a steroid', 'sm b amber', 'end')}</g>`;
  b += text(240, 324, 'carried to cells all over the body', 'xs muted');
  return b;
}

/* ---------- Step 3: cortisol frees fuel ---------- */
export const FUEL_H = 392;
const FUEL_V = 252;
export function fuelPicture(t, { E, gl, sugarPos, sugarBand }) {
  const lv = liver({ x: 326, y: 42, s: 1.36, key: 's3l' }), mus = muscleBundle({ x: 24, y: 116, w: 128, h: 54, key: 's3m' });
  // cortisol arrives in the blood; more cortisol, more glyphs
  const art = 'M6 52 C80 52 150 58 252 84';
  let b = bloodVessel(art, { kind: 'artery', lumen: 17, cells: 4, phase: t * 2, part: 'cortisol' }) + lv.svg;
  b += `<g data-part="cortisol">${along('M6 52 C80 52 140 56 196 68', clamp(Math.round(1 + 3 * E), 2, 8), t * 3, (x, y, a) => steroidAt('cortisol', x, y, 0.5, a))}${text(8, 28, 'cortisol', 'sm b amber', 'start')}${E > 1.2 ? text(8 + textWidth('cortisol', 'sm b') + 8, 28, '↑ more', 'sm b blue', 'start') : ''}</g>`;
  b += text(424, 74, 'liver', 'sm b', 'start') + mus.svg + text(88, 196, 'muscle', 'sm b');
  // muscle protein: amino acids run from the muscle to the liver, faster with more cortisol
  const aaD = 'M162 144 C186 146 206 138 226 122';
  b += along(aaD, clamp(Math.round(2 + 2.5 * E), 3, 8), t * (1 + E), (x, y, a) => `<circle cx="${f(x)}" cy="${f(y)}" r="4" fill="${mix(P.skeletal.hi, UI.white, 0.35)}" stroke="${P.skeletal.line}" stroke-width="1.25" opacity="${f(a)}"/>`);
  b += text(176, 176, 'muscle protein', 'xs muted', 'start');
  // new glucose leaves the liver in the vein that drains it and drifts away in the blood; more cortisol, more glucose
  const vein = `M312 104 C316 150 318 190 318 ${FUEL_V - 10}`;
  let su = along(vein, clamp(Math.round(1 + 4 * gl), 2, 9), t * 2.4, (x, y, a) => glucoseAt(x, y, 0.95, a));
  b = bloodVessel(vein, { kind: 'vein', lumen: 20, cells: 2, phase: t * 2, part: 'sugar' }) + b;
  const main = bloodVessel(`M6 ${FUEL_V} L474 ${FUEL_V}`, { kind: 'vein', lumen: 30, phase: t * 2 });
  b += main + mouth(318, FUEL_V - 15, 20);
  const n = clamp(Math.round(10 * gl), 3, 22);
  for (let i = 0; i < n; i++) { const u = frac(i / n + t * 0.6), x = lerp(18, 462, u); su += glucoseAt(x, FUEL_V + ((i * 0.381966) % 1 - 0.5) * 16, 0.95, Math.min(1, u * 10, (1 - u) * 10)); }
  b += `<g data-part="sugar">${su}${text(342, 190, 'new glucose', 'sm b', 'start')}</g><g data-part="blood">${text(474, FUEL_V + 38, 'blood', 'sm b red', 'end')}</g>`;
  b += `<g data-part="sugar">${meter({ key: 'glucose', x0: 60, x1: 420, y: 332, rel: gl, pos: sugarPos, band: sugarBand, name: 'blood sugar', nameCls: 'sm b', col: 'glucose' })}</g>`;
  b += E > 1.2 ? text(240, 382, 'more cortisol: blood sugar rises', 'sm b blue') : text(240, 382, 'usual cortisol: usual blood sugar', 'sm b');
  return b;
}

/* ---------- Step 4: cortisol calms inflammation ---------- */
export const INFLAM_H = 384;
const SK = { x0: 6, x1: 334, top: 112, bot: 334, cx: 170, capY: 284 };
// The swelling's height from the model's inflammation (1 = usual): one function, so the ghost at inf = 1 sits
// exactly where the live surface sits when cortisol is usual.
export const bumpOf = inf => clamp(0.12 + 0.4 * inf, 0.1, 1);
export function inflamPicture(t, { E, inf }) {
  const bump = bumpOf(inf), k = clamp((inf - 0.3) / 1.9, 0, 1), skin = skinSection({ x0: SK.x0, x1: SK.x1, yTop: SK.top, yBot: SK.bot, bump, cx: SK.cx, key: 's4s' });
  const id = uid('hpa-red', 's4'), peak = SK.top - SWELL * bump;
  // redness: the dermis under the swelling flushes with blood
  const red = `<defs><radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${SK.cx}" cy="${SK.top + 50}" r="${f(90 + 60 * k)}"><stop offset="0" stop-color="${P.oxy.base}" stop-opacity="${f(0.6 * k)}"/><stop offset="1" stop-color="${P.oxy.base}" stop-opacity="0"/></radialGradient></defs><path d="${skin.surfaceD} L${SK.x1} ${SK.bot} L${SK.x0} ${SK.bot} Z" fill="url(#${id})"/>`;
  let b = `<g data-part="flame">${skin.svg}${red}</g>`;
  // fluid that has leaked into the swollen tissue, and white blood cells that have left the capillary
  let fl = '';
  const nf = Math.round(3 + 17 * k), nw = Math.round(1 + 5 * k), cells = [[SK.cx - 24, SK.capY - 30], [SK.cx + 46, SK.top + 78], [SK.cx - 62, SK.top + 70], [SK.cx + 4, SK.top + 46], [SK.cx + 92, SK.top + 110], [SK.cx - 96, SK.top + 116]];
  for (let i = 0; i < nf; i++) { const x = SK.cx + ((i * 0.6180339) % 1 - 0.5) * 220, y = SK.top + 34 + ((i * 0.7548777 + 0.31) % 1) * 104; fl += `<circle cx="${f(x)}" cy="${f(y)}" r="3.2" fill="${P.water.base}" fill-opacity=".8" stroke="${P.water.line}" stroke-width=".9"/>`; }
  for (let i = 0; i < nw; i++) fl += neutrophil(cells[i][0], cells[i][1], 14, 1, i === 0 ? 0.6 : 0);
  // the capillary across the dermis, wider when inflamed, carrying cortisol
  b += `<g data-part="flame">${fl}</g>` + bloodVessel(`M${SK.x0} ${SK.capY} L${SK.x1} ${SK.capY}`, { kind: 'capillary', lumen: 20 + 9 * k, cells: 5, phase: t * 2, ox: 1, rx: 7.5 });
  b += `<g data-part="cortisol">${along(`M${SK.x0 + 6} ${SK.capY} L${SK.x1 - 6} ${SK.capY}`, clamp(Math.round(1 + 4 * E), 1, 9), t * 2, (x, y, a) => steroidAt('cortisol', x, y, 0.52, a))}</g>`;
  // heat: wavy lines over the swelling
  const hk = clamp((inf - 0.8) / 1.2, 0, 1);
  if (hk > 0.02) b += `<g data-part="flame" opacity="${f(hk)}"><path d="M${SK.cx - 30} ${f(peak - 8)} q5 -6 0 -12 t0 -12 M${SK.cx} ${f(peak - 11)} q5 -6 0 -12 t0 -12 M${SK.cx + 30} ${f(peak - 8)} q5 -6 0 -12 t0 -12" fill="none" stroke="${UI.red}" stroke-width="2.4" stroke-linecap="round"/></g>`;
  // the ghost: the usual swelling, same function, same origin; hidden while the swelling is the usual one
  if (Math.abs(bump - bumpOf(1)) > 0.03) b += `<g class="ghost" data-ghost="normal">${artGhost(`M${skinSurface(SK.x0, SK.x1, SK.top, bumpOf(1), SK.cx).map(p => `${f(p[0])} ${f(p[1])}`).join(' L')}`)}</g>`;
  const at = u => { const q = skinSurface(SK.x0, SK.x1, SK.top, bump, SK.cx); return q[Math.round(u * 40)]; }, side = at(0.66), im = nw > 1 ? cells[1] : cells[0];
  b += `<g data-part="flame">${text(346, 92, 'swelling', 'sm b', 'start')}${leader([340, 86], [side[0], side[1] + 4])}${text(346, 142, 'redness', 'sm b', 'start')}${leader([340, 136], [SK.cx + 76, SK.top + 38])}${text(346, 192, 'immune cells', 'sm b', 'start')}${leader([340, 186], [im[0] + 8, im[1] + 2])}</g>`;
  b += `<g data-part="cortisol">${text(346, SK.capY + 4, 'cortisol', 'sm b amber', 'start')}${text(346, SK.capY + 25, 'in the blood', 'xs muted', 'start')}</g>`;
  b += text(8, 24, 'skin, cut across', 'xs muted', 'start') + text(474, 24, 'dashed: usual swelling', 'xs muted', 'end');
  b += text(170, 370, E > 1.25 ? 'more cortisol: calmer' : E < 0.8 ? 'less cortisol: fiercer' : 'usual cortisol: usual swelling', E > 1.25 || E < 0.8 ? 'sm b blue' : 'sm b');
  return b;
}

/* ---------- Step 5: a second steroid keeps salt ---------- */
export const ALDO_H = 414;
export function aldoPicture(t) {
  // top left: the adrenal on its kidney's upper pole; aldosterone leaves by the gland's central vein
  const clip = uid('hpa-s5clip', 'a'), pole = kidneyPole({ x: 78, y: 70, w: 118, h: 80, key: 's5p' }), g = adrenalGland({ x: 78, y: 20, s: 1.3, key: 's5g', parts: { adrenal: 'aldo', cortex: 'adrenal' } });
  let b = `<g clip-path="url(#${clip})"><clipPath id="${clip}"><rect x="0" y="0" width="160" height="136"/></clipPath>${pole}</g>${g.svg}`;
  // top right: the kidney cut in half, a small square where the row of cells below comes from
  const k = kidneySection({ x: 350, y: 78, s: 0.58, side: 'left', key: 's5k' }), sq = k.at.pyramid;
  b += strip(k.svg) + text(420, 60, 'kidney', 'sm b', 'start');
  const ad = `M${f(g.at.hilum[0] + 4)} ${f(g.at.hilum[1] + 3)} C140 96 220 78 ${f(sq[0] - 42)} ${f(sq[1] - 4)}`;
  b += `<g data-part="aldo">${flowArrow({ d: ad, w: 9, col: 'aldosterone', head: { l: 13, w: 20 } }).svg}${along(ad, 3, t, (x, y, a) => steroidAt('aldosterone', x, y, 0.5, a))}${text(226, 62, 'aldosterone', 'sm b green')}</g>`;
  // the row: the tubule cells aldosterone acts on, urine above, blood below
  const Z = { x: 8, y: 178, w: 366, h: 178 };
  b += `<rect x="${f(sq[0] - 7)}" y="${f(sq[1] - 7)}" width="14" height="14" fill="none" stroke="${P.space.lensRim}" stroke-width="1.5"/><path d="M${f(sq[0] - 7)} ${f(sq[1] + 7)} L${Z.x} ${Z.y} M${f(sq[0] + 7)} ${f(sq[1] + 7)} L${Z.x + Z.w} ${Z.y}" fill="none" stroke="${P.space.lensRim}" stroke-width="1.25"/>`;
  const row = tubuleCellRow({ x: Z.x, y: Z.y, w: Z.w, h: Z.h, n: 2, segment: 'principal', repeat: true, apical: [{ kind: 'enac', at: 0.24 }, { kind: 'romk', at: 0.72 }], basolateral: [{ kind: 'nak', at: 0.5 }], phase: t, key: 's5r', glyphScale: 1.35 });
  b += row.svg.replace(/data-part="(enac|romk|nak|lumen|interstitium|capillary|epithelium)"/g, 'data-part="tubule-$1"') + `<rect x="${Z.x}" y="${Z.y}" width="${Z.w}" height="${Z.h}" fill="none" stroke="${P.space.lensRim}" stroke-width="1.5"/>`;
  // aldosterone arriving from the blood into the cells, to the nucleus
  let ag = '';
  [0.25, 0.75].forEach((q, i) => { const cx = Z.x + Z.w * q; ag += along(`M${f(cx - 46)} ${Z.y + Z.h - 12} C${f(cx - 48)} ${Z.y + Z.h * 0.66} ${f(cx - 36)} ${Z.y + Z.h * 0.5} ${f(cx - 14)} ${Z.y + Z.h * 0.48}`, 2, t + i / 3, (x, y, a) => steroidAt('aldosterone', x, y, 0.5, a)); });
  b += `<g data-part="aldo">${ag}</g>`;
  b += text(386, Z.y + 22, 'urine', 'sm b', 'start') + text(386, Z.y + 88, 'kidney', 'sm b', 'start') + text(386, Z.y + 109, 'tubule cells', 'xs muted', 'start') + text(386, Z.y + Z.h - 8, 'blood', 'sm b red', 'start');
  b += `<g data-part="sodium">${ion('na', { x: 16, y: Z.y + Z.h + 18, s: 1.2, part: false }).svg}${text(30, Z.y + Z.h + 24, 'sodium kept', 'sm b', 'start')}</g>`;
  b += `<g data-part="potassium">${ion('k', { x: 176, y: Z.y + Z.h + 18, s: 1.2, part: false }).svg}${text(190, Z.y + Z.h + 24, 'potassium passed out', 'sm b', 'start')}</g>`;
  b += text(8, ALDO_H - 8, 'set mainly by the kidney’s renin system, not the brain', 'xs muted', 'start');
  return b;
}
